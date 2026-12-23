import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updateProfile,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import { computeExplainableHealthScore, evaluateEnvironmentalRisks } from '../lib/botanicalEngine';
import { buildDemoWorkspace, type WorkspaceDataset } from '../lib/seedData';
import { fetchIntegrationStatus } from '../services/apiClient';
import type {
  AlertStatus,
  CareActivityType,
  CareLog,
  ConversationThread,
  CopilotMessage,
  EnvironmentLog,
  GrowthJournalEntry,
  GuardianAlert,
  IntegrationStatus,
  PlantObservation,
  PlantProfile,
  SimulationResult,
  StructuredPlantAnalysis,
  UserSession,
  UserSettings,
} from '../types/verdant';

const DEMO_STORAGE_KEY = 'verdant_ai_demo_workspace_v1';
const DEMO_SETTINGS_KEY = 'verdant_ai_demo_settings_v1';
const DEMO_SIMS_KEY = 'verdant_ai_demo_sims_v1';
const DEMO_ACTIVE_KEY = 'verdant_ai_demo_active';

export interface ToastItem {
  id: string;
  tone: 'success' | 'error' | 'info' | 'warning';
  title: string;
  message?: string;
}

const DEFAULT_SETTINGS: UserSettings = {
  displayName: 'Botanical Grower',
  defaultLocation: 'Portland, OR',
  temperatureUnit: 'C',
  reminderLeadHours: 12,
  showScientificNames: true,
};

interface WorkspaceContextValue {
  route: string;
  navigate: (to: string) => void;
  authReady: boolean;
  session: UserSession | null;
  isDemoMode: boolean;
  loadingData: boolean;
  dataError: string | null;
  integrations: IntegrationStatus;
  settings: UserSettings;

  plants: PlantProfile[];
  observations: PlantObservation[];
  careLogs: CareLog[];
  environmentLogs: EnvironmentLog[];
  alerts: GuardianAlert[];
  simulations: SimulationResult[];
  journal: GrowthJournalEntry[];
  conversations: ConversationThread[];

  toasts: ToastItem[];
  pushToast: (tone: ToastItem['tone'], title: string, message?: string) => void;
  dismissToast: (id: string) => void;

  enterDemoMode: () => void;
  resetDemoData: () => void;
  signInGoogle: () => Promise<void>;
  signInEmail: (email: string, password: string) => Promise<void>;
  registerEmail: (name: string, email: string, password: string) => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  logout: () => Promise<void>;

  addPlant: (input: Omit<PlantProfile, 'id' | 'ownerId' | 'createdAt' | 'updatedAt' | 'currentTwinState' | 'dateAdded'>) => Promise<PlantProfile>;
  updatePlant: (plantId: string, patch: Partial<Pick<PlantProfile, 'name' | 'species' | 'scientificName' | 'location' | 'notes' | 'estimatedAgeMonths' | 'imageUrl' | 'environmentalPreferences'>>) => Promise<void>;
  deletePlant: (plantId: string) => Promise<void>;
  attachObservation: (plantId: string, imageUrl: string, analysis: StructuredPlantAnalysis) => Promise<PlantObservation>;
  logCareActivity: (plantId: string, activityType: CareActivityType, notes: string, quantityMl?: number) => Promise<CareLog>;
  logEnvironmentReading: (plantId: string, reading: Omit<EnvironmentLog, 'id' | 'ownerId' | 'plantId' | 'createdAt'>) => Promise<EnvironmentLog>;
  refreshAlertsForPlant: (plantId: string) => Promise<GuardianAlert[]>;
  updateAlertStatus: (alertId: string, status: AlertStatus) => Promise<void>;
  saveSimulation: (sim: SimulationResult) => Promise<void>;
  saveConversationThread: (plantId: string | null, messages: CopilotMessage[], threadId?: string) => Promise<ConversationThread>;
  addJournalEntry: (entry: Omit<GrowthJournalEntry, 'id' | 'ownerId' | 'createdAt'>) => Promise<GrowthJournalEntry>;
  deleteJournalEntry: (entryId: string) => Promise<void>;
  updateSettings: (patch: Partial<UserSettings>) => Promise<void>;
  seedSamplePlantsIntoLiveAccount: () => Promise<void>;
}

const WorkspaceContext = createContext<WorkspaceContextValue | null>(null);

function makeId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}_${rand}`;
}

function loadLocalDemo(): WorkspaceDataset {
  try {
    const raw = window.localStorage.getItem(DEMO_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as WorkspaceDataset;
      if (Array.isArray(parsed.plants) && Array.isArray(parsed.careLogs)) {
        return parsed;
      }
    }
  } catch {
    // Ignore corrupt localStorage and recreate clean seed
  }
  const fresh = buildDemoWorkspace('demo-user');
  try {
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
  } catch {
    // Storage full or unavailable
  }
  return fresh;
}

function loadLocalSims(): SimulationResult[] {
  try {
    const raw = window.localStorage.getItem(DEMO_SIMS_KEY);
    if (raw) return JSON.parse(raw) as SimulationResult[];
  } catch {
    // Ignore
  }
  return [];
}

function loadLocalSettings(): UserSettings {
  try {
    const raw = window.localStorage.getItem(DEMO_SETTINGS_KEY);
    if (raw) return { ...DEFAULT_SETTINGS, ...(JSON.parse(raw) as Partial<UserSettings>) };
  } catch {
    // Ignore
  }
  return DEFAULT_SETTINGS;
}

export function WorkspaceProvider({ children }: { children: React.ReactNode }) {
  const [route, setRoute] = useState<string>(() => window.location.pathname || '/');
  const [authReady, setAuthReady] = useState(false);
  const [session, setSession] = useState<UserSession | null>(null);
  const [loadingData, setLoadingData] = useState(false);
  const [dataError, setDataError] = useState<string | null>(null);
  const [integrations, setIntegrations] = useState<IntegrationStatus>({
    geminiConfigured: false,
    plantNetConfigured: false,
    openWeatherConfigured: false,
    firebaseConfigured: true,
  });

  const [plants, setPlants] = useState<PlantProfile[]>([]);
  const [observations, setObservations] = useState<PlantObservation[]>([]);
  const [careLogs, setCareLogs] = useState<CareLog[]>([]);
  const [environmentLogs, setEnvironmentLogs] = useState<EnvironmentLog[]>([]);
  const [alerts, setAlerts] = useState<GuardianAlert[]>([]);
  const [simulations, setSimulations] = useState<SimulationResult[]>([]);
  const [journal, setJournal] = useState<GrowthJournalEntry[]>([]);
  const [conversations, setConversations] = useState<ConversationThread[]>([]);
  const [settings, setSettings] = useState<UserSettings>(DEFAULT_SETTINGS);
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const isDemoMode = Boolean(session?.isDemo);

  const pushToast = useCallback((tone: ToastItem['tone'], title: string, message?: string) => {
    const id = makeId('toast');
    setToasts((prev) => [...prev.slice(-3), { id, tone, title, message }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 4200);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const navigate = useCallback((to: string) => {
    const target = to.startsWith('/') ? to : `/${to}`;
    const fullCurrent = window.location.pathname + window.location.search;
    if (fullCurrent !== target) {
      window.history.pushState({}, '', target);
    }
    const pathnameOnly = target.split('?')[0] || '/';
    setRoute(pathnameOnly);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, []);

  useEffect(() => {
    const onPop = () => setRoute(window.location.pathname || '/');
    window.addEventListener('popstate', onPop);
    return () => window.removeEventListener('popstate', onPop);
  }, []);

  // Load server integration status
  useEffect(() => {
    fetchIntegrationStatus().then(setIntegrations).catch(() => {});
  }, []);

  // Persist demo dataset whenever it changes in demo mode
  useEffect(() => {
    if (!isDemoMode) return;
    try {
      const payload: WorkspaceDataset = {
        plants,
        observations,
        careLogs,
        environmentLogs,
        alerts,
        journal,
        conversations,
      };
      window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // Ignore quota exceeded
    }
  }, [isDemoMode, plants, observations, careLogs, environmentLogs, alerts, journal, conversations]);

  useEffect(() => {
    if (!isDemoMode) return;
    try {
      window.localStorage.setItem(DEMO_SIMS_KEY, JSON.stringify(simulations.slice(0, 20)));
    } catch {
      // Ignore
    }
  }, [isDemoMode, simulations]);

  const hydrateDemoWorkspace = useCallback(() => {
    const ds = loadLocalDemo();
    setPlants(ds.plants);
    setObservations(ds.observations);
    setCareLogs(ds.careLogs);
    setEnvironmentLogs(ds.environmentLogs);
    setAlerts(ds.alerts);
    setJournal(ds.journal);
    setConversations(ds.conversations);
    setSimulations(loadLocalSims());
    setSettings(loadLocalSettings());
    setDataError(null);
  }, []);

  const enterDemoMode = useCallback(() => {
    window.localStorage.setItem(DEMO_ACTIVE_KEY, '1');
    setSession({
      uid: 'demo-user',
      email: 'demo@verdant-ai.local',
      displayName: 'Demo Grower',
      photoURL: null,
      isDemo: true,
      emailVerified: true,
    });
    hydrateDemoWorkspace();
    navigate('/dashboard');
    pushToast('info', 'Demo workspace active', 'Using sample botanical records stored locally in this browser.');
  }, [hydrateDemoWorkspace, navigate, pushToast]);

  const resetDemoData = useCallback(() => {
    const fresh = buildDemoWorkspace('demo-user');
    window.localStorage.setItem(DEMO_STORAGE_KEY, JSON.stringify(fresh));
    window.localStorage.removeItem(DEMO_SIMS_KEY);
    setPlants(fresh.plants);
    setObservations(fresh.observations);
    setCareLogs(fresh.careLogs);
    setEnvironmentLogs(fresh.environmentLogs);
    setAlerts(fresh.alerts);
    setJournal(fresh.journal);
    setConversations(fresh.conversations);
    setSimulations([]);
    pushToast('success', 'Demo data reset', 'Restored the default 5 sample plant twins.');
  }, [pushToast]);

  // Fetch authenticated user data from Firestore (bounded queries)
  const loadLiveFirestoreData = useCallback(async (uid: string) => {
    setLoadingData(true);
    setDataError(null);
    try {
      const [
        userSnap,
        plantsSnap,
        obsSnap,
        careSnap,
        envSnap,
        alertsSnap,
        simsSnap,
        journalSnap,
        convSnap,
      ] = await Promise.all([
        getDoc(doc(db, 'users', uid)).catch((err) => handleFirestoreError(err, OperationType.GET, `users/${uid}`)),
        getDocs(query(collection(db, 'plants'), where('ownerId', '==', uid), limit(50))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'plants'),
        ),
        getDocs(query(collection(db, 'observations'), where('ownerId', '==', uid), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'observations'),
        ),
        getDocs(query(collection(db, 'careLogs'), where('ownerId', '==', uid), limit(150))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'careLogs'),
        ),
        getDocs(query(collection(db, 'environmentLogs'), where('ownerId', '==', uid), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'environmentLogs'),
        ),
        getDocs(query(collection(db, 'alerts'), where('ownerId', '==', uid), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'alerts'),
        ),
        getDocs(query(collection(db, 'simulations'), where('ownerId', '==', uid), limit(50))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'simulations'),
        ),
        getDocs(query(collection(db, 'growthJournal'), where('ownerId', '==', uid), limit(100))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'growthJournal'),
        ),
        getDocs(query(collection(db, 'conversations'), where('ownerId', '==', uid), limit(30))).catch((err) =>
          handleFirestoreError(err, OperationType.LIST, 'conversations'),
        ),
      ]);

      if (userSnap.exists()) {
        const d = userSnap.data() as Partial<UserSettings>;
        setSettings({ ...DEFAULT_SETTINGS, ...d });
      }
      setPlants(plantsSnap.docs.map((d) => ({ ...(d.data() as PlantProfile), id: d.id })));
      setObservations(obsSnap.docs.map((d) => ({ ...(d.data() as PlantObservation), id: d.id })));
      setCareLogs(careSnap.docs.map((d) => ({ ...(d.data() as CareLog), id: d.id })));
      setEnvironmentLogs(envSnap.docs.map((d) => ({ ...(d.data() as EnvironmentLog), id: d.id })));
      setAlerts(alertsSnap.docs.map((d) => ({ ...(d.data() as GuardianAlert), id: d.id })));
      setSimulations(simsSnap.docs.map((d) => ({ ...(d.data() as SimulationResult), id: d.id })));
      setJournal(journalSnap.docs.map((d) => ({ ...(d.data() as GrowthJournalEntry), id: d.id })));
      setConversations(convSnap.docs.map((d) => ({ ...(d.data() as ConversationThread), id: d.id })));
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load workspace from Firestore.';
      setDataError(msg);
    } finally {
      setLoadingData(false);
    }
  }, []);

  // Auth listener & ?autostart=1 support for quick testable entry
  useEffect(() => {
    testFirestoreConnection();
    const params = new URLSearchParams(window.location.search);
    const wantsAutostart = params.get('autostart') === '1';

    const unsubscribe = onAuthStateChanged(auth, async (user) => {
      if (user) {
        window.localStorage.removeItem(DEMO_ACTIVE_KEY);
        const userSession: UserSession = {
          uid: user.uid,
          email: user.email,
          displayName: user.displayName || user.email?.split('@')[0] || 'Grower',
          photoURL: user.photoURL,
          isDemo: false,
          emailVerified: user.emailVerified,
        };
        setSession(userSession);
        setAuthReady(true);
        await loadLiveFirestoreData(user.uid);
        if (window.location.pathname === '/login' || window.location.pathname === '/register') {
          navigate('/dashboard');
        }
      } else {
        const hadDemo = window.localStorage.getItem(DEMO_ACTIVE_KEY) === '1';
        if (hadDemo || wantsAutostart) {
          window.localStorage.setItem(DEMO_ACTIVE_KEY, '1');
          setSession({
            uid: 'demo-user',
            email: 'demo@verdant-ai.local',
            displayName: 'Demo Grower',
            photoURL: null,
            isDemo: true,
            emailVerified: true,
          });
          hydrateDemoWorkspace();
          if (wantsAutostart && window.location.pathname === '/') {
            navigate('/dashboard');
          }
        } else {
          setSession(null);
          setPlants([]);
          setObservations([]);
          setCareLogs([]);
          setEnvironmentLogs([]);
          setAlerts([]);
          setSimulations([]);
          setJournal([]);
          setConversations([]);
        }
        setAuthReady(true);
      }
    });

    return () => unsubscribe();
  }, [hydrateDemoWorkspace, loadLiveFirestoreData, navigate]);

  const ensureUserDoc = async (uid: string, displayName: string, email: string | null) => {
    const now = new Date().toISOString();
    const ref = doc(db, 'users', uid);
    try {
      const snap = await getDoc(ref);
      if (!snap.exists()) {
        await setDoc(ref, {
          ownerId: uid,
          displayName: displayName.slice(0, 100),
          email: (email ?? '').slice(0, 180),
          defaultLocation: DEFAULT_SETTINGS.defaultLocation,
          temperatureUnit: DEFAULT_SETTINGS.temperatureUnit,
          reminderLeadHours: DEFAULT_SETTINGS.reminderLeadHours,
          showScientificNames: DEFAULT_SETTINGS.showScientificNames,
          createdAt: now,
          updatedAt: now,
        });
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${uid}`);
    }
  };

  const signInGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    await ensureUserDoc(
      cred.user.uid,
      cred.user.displayName || 'Grower',
      cred.user.email,
    );
    navigate('/dashboard');
    pushToast('success', 'Signed in with Google', `Welcome back, ${cred.user.displayName || 'Grower'}.`);
  };

  const signInEmail = async (email: string, password: string) => {
    const cred = await signInWithEmailAndPassword(auth, email.trim(), password);
    await ensureUserDoc(
      cred.user.uid,
      cred.user.displayName || email.split('@')[0] || 'Grower',
      cred.user.email,
    );
    navigate('/dashboard');
    pushToast('success', 'Signed in', 'Your plant digital twins are ready.');
  };

  const registerEmail = async (name: string, email: string, password: string) => {
    const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
    await updateProfile(cred.user, { displayName: name.trim() });
    await ensureUserDoc(cred.user.uid, name.trim(), cred.user.email);
    navigate('/dashboard');
    pushToast('success', 'Account created', 'Welcome to VERDANT AI.');
  };

  const resetPassword = async (email: string) => {
    await sendPasswordResetEmail(auth, email.trim());
    pushToast('success', 'Reset link sent', `Check ${email.trim()} for instructions.`);
  };

  const logout = async () => {
    if (isDemoMode) {
      window.localStorage.removeItem(DEMO_ACTIVE_KEY);
      setSession(null);
      setPlants([]);
      setObservations([]);
      setCareLogs([]);
      setEnvironmentLogs([]);
      setAlerts([]);
      setSimulations([]);
      setJournal([]);
      setConversations([]);
      navigate('/');
      pushToast('info', 'Exited demo workspace');
      return;
    }
    await signOut(auth);
    navigate('/');
    pushToast('info', 'Signed out');
  };

  // Recompute twin health helper
  const recomputeAndSaveTwin = useCallback(
    async (
      plantId: string,
      overrideObs?: PlantObservation[],
      overrideCare?: CareLog[],
      overrideEnv?: EnvironmentLog[],
      plantOverride?: PlantProfile,
    ) => {
      const target = plantOverride ?? plants.find((p) => p.id === plantId);
      if (!target) return null;

      const pObs = (overrideObs ?? observations)
        .filter((o) => o.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const pCare = (overrideCare ?? careLogs)
        .filter((c) => c.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
      const pEnv = (overrideEnv ?? environmentLogs)
        .filter((e) => e.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null;

      const scoreRes = computeExplainableHealthScore({
        preferences: target.environmentalPreferences,
        latestObservation: pObs[0] ?? null,
        recentObservations: pObs,
        latestEnvironment: pEnv,
        careLogs: pCare,
      });

      const lastWater = pCare.find((c) => c.activityType === 'watering')?.createdAt ?? null;
      const now = new Date().toISOString();
      const nextTwinState: PlantProfile['currentTwinState'] = {
        healthScore: scoreRes.score,
        status: scoreRes.status,
        confidence: scoreRes.confidence,
        riskLevel: scoreRes.score >= 78 ? 'low' : scoreRes.score >= 58 ? 'moderate' : 'high',
        lastObservationAt: pObs[0]?.createdAt ?? null,
        lastWateredAt: lastWater,
        lastHealthUpdatedAt: now,
        dominantSymptoms: pObs[0]?.visibleSymptoms ?? [],
        activeRecommendations: pObs[0]?.aiAnalysis.recommended_actions ?? [],
        uncertaintyNote: scoreRes.uncertaintyNote,
        scoreBreakdown: scoreRes.factors,
        dataOrigin: pObs[0] ? 'ai_estimate' : pEnv?.source ?? 'user_input',
      };

      setPlants((prev) =>
        prev.map((p) => (p.id === plantId ? { ...p, currentTwinState: nextTwinState, updatedAt: now } : p)),
      );

      if (!isDemoMode && session) {
        try {
          await updateDoc(doc(db, 'plants', plantId), {
            currentTwinState: nextTwinState,
            updatedAt: now,
          });
        } catch (err) {
          handleFirestoreError(err, OperationType.UPDATE, `plants/${plantId}`);
        }
      }
      return nextTwinState;
    },
    [careLogs, environmentLogs, isDemoMode, observations, plants, session],
  );

  const addPlant: WorkspaceContextValue['addPlant'] = async (input) => {
    if (!session) throw new Error('Please sign in or enter demo mode first.');
    const now = new Date().toISOString();
    const id = makeId('plant');
    const scoreRes = computeExplainableHealthScore({
      preferences: input.environmentalPreferences,
      latestObservation: null,
      recentObservations: [],
      latestEnvironment: null,
      careLogs: [],
    });

    const newPlant: PlantProfile = {
      ...input,
      id,
      ownerId: session.uid,
      dateAdded: now,
      currentTwinState: {
        healthScore: scoreRes.score,
        status: scoreRes.status,
        confidence: scoreRes.confidence,
        riskLevel: 'low',
        lastObservationAt: null,
        lastWateredAt: null,
        lastHealthUpdatedAt: now,
        dominantSymptoms: [],
        activeRecommendations: ['Upload a clear first photograph to calibrate the visual health baseline.'],
        uncertaintyNote: scoreRes.uncertaintyNote,
        scoreBreakdown: scoreRes.factors,
        dataOrigin: 'user_input',
      },
      createdAt: now,
      updatedAt: now,
      isDemo: isDemoMode,
    };

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'plants', id), {
          ownerId: newPlant.ownerId,
          name: newPlant.name.slice(0, 120),
          species: newPlant.species.slice(0, 120),
          scientificName: newPlant.scientificName.slice(0, 140),
          imageUrl: newPlant.imageUrl.slice(0, 500),
          dateAdded: newPlant.dateAdded,
          location: newPlant.location.slice(0, 160),
          ...(newPlant.estimatedAgeMonths !== undefined ? { estimatedAgeMonths: newPlant.estimatedAgeMonths } : {}),
          ...(newPlant.notes ? { notes: newPlant.notes.slice(0, 1000) } : {}),
          environmentalPreferences: newPlant.environmentalPreferences,
          currentTwinState: newPlant.currentTwinState,
          createdAt: newPlant.createdAt,
          updatedAt: newPlant.updatedAt,
        });
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `plants/${id}`);
      }
    }

    setPlants((prev) => [newPlant, ...prev]);
    pushToast('success', 'Plant twin created', `${newPlant.name} is now tracked in your workspace.`);
    return newPlant;
  };

  const updatePlant: WorkspaceContextValue['updatePlant'] = async (plantId, patch) => {
    const now = new Date().toISOString();
    const updatedPlants = plants.map((p) => (p.id === plantId ? { ...p, ...patch, updatedAt: now } : p));
    setPlants(updatedPlants);
    if (!isDemoMode && session) {
      try {
        await updateDoc(doc(db, 'plants', plantId), { ...patch, updatedAt: now });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `plants/${plantId}`);
      }
    }
    const target = updatedPlants.find((p) => p.id === plantId);
    if (target) {
      await recomputeAndSaveTwin(plantId, undefined, undefined, undefined, target);
    }
    pushToast('success', 'Plant profile updated');
  };

  const deletePlant = async (plantId: string) => {
    if (!session) return;
    if (!isDemoMode) {
      try {
        const batch = writeBatch(db);
        batch.delete(doc(db, 'plants', plantId));
        observations.filter((o) => o.plantId === plantId).forEach((o) => batch.delete(doc(db, 'observations', o.id)));
        careLogs.filter((c) => c.plantId === plantId).forEach((c) => batch.delete(doc(db, 'careLogs', c.id)));
        environmentLogs.filter((e) => e.plantId === plantId).forEach((e) => batch.delete(doc(db, 'environmentLogs', e.id)));
        alerts.filter((a) => a.plantId === plantId).forEach((a) => batch.delete(doc(db, 'alerts', a.id)));
        journal.filter((j) => j.plantId === plantId).forEach((j) => batch.delete(doc(db, 'growthJournal', j.id)));
        simulations.filter((s) => s.plantId === plantId).forEach((s) => batch.delete(doc(db, 'simulations', s.id)));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `plants/${plantId}`);
      }
    }
    setPlants((prev) => prev.filter((p) => p.id !== plantId));
    setObservations((prev) => prev.filter((o) => o.plantId !== plantId));
    setCareLogs((prev) => prev.filter((c) => c.plantId !== plantId));
    setEnvironmentLogs((prev) => prev.filter((e) => e.plantId !== plantId));
    setAlerts((prev) => prev.filter((a) => a.plantId !== plantId));
    setJournal((prev) => prev.filter((j) => j.plantId !== plantId));
    setSimulations((prev) => prev.filter((s) => s.plantId !== plantId));
    pushToast('info', 'Plant deleted', 'Removed the plant twin and its linked records.');
  };

  const attachObservation: WorkspaceContextValue['attachObservation'] = async (plantId, imageUrl, analysis) => {
    if (!session) throw new Error('Sign in required.');
    const now = new Date().toISOString();
    const id = makeId('obs');
    // Note: Keep Firestore imageUrl bounded (do not store huge base64 strings directly inside Firestore docs)
    const safeUrl = imageUrl.startsWith('data:') && imageUrl.length > 480 ? '' : imageUrl.slice(0, 500);
    const obs: PlantObservation = {
      id,
      ownerId: session.uid,
      plantId,
      imageUrl: isDemoMode ? (imageUrl.length < 350_000 ? imageUrl : '') : safeUrl,
      visibleSymptoms: analysis.visible_symptoms.slice(0, 20),
      observations: analysis.observations.slice(0, 20),
      hypotheses: analysis.hypotheses.slice(0, 20),
      uncertaintyNotes: analysis.uncertainty_notes.slice(0, 1200),
      aiAnalysis: analysis,
      healthEstimate: analysis.health_score,
      confidence: analysis.confidence,
      riskLevel: analysis.risk_level,
      source: analysis.source_mode,
      createdAt: now,
    };

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'observations', id), obs);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `observations/${id}`);
      }
    }

    const nextObs = [obs, ...observations];
    setObservations(nextObs);
    await recomputeAndSaveTwin(plantId, nextObs);
    pushToast('success', 'Observation saved to Digital Twin', `Health baseline refreshed (${obs.healthEstimate}/100).`);
    return obs;
  };

  const logCareActivity: WorkspaceContextValue['logCareActivity'] = async (plantId, activityType, notes, quantityMl) => {
    if (!session) throw new Error('Sign in required.');
    const now = new Date().toISOString();
    const id = makeId('care');
    const entry: CareLog = {
      id,
      ownerId: session.uid,
      plantId,
      activityType,
      notes: notes.trim().slice(0, 600) || `Logged ${activityType}`,
      ...(typeof quantityMl === 'number' && quantityMl > 0 ? { quantityMl: Math.round(quantityMl) } : {}),
      createdAt: now,
    };

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'careLogs', id), entry);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `careLogs/${id}`);
      }
    }

    const nextCare = [entry, ...careLogs];
    setCareLogs(nextCare);
    await recomputeAndSaveTwin(plantId, undefined, nextCare);
    pushToast('success', `Logged ${activityType}`, entry.quantityMl ? `${entry.quantityMl} mL recorded.` : entry.notes);
    return entry;
  };

  const logEnvironmentReading: WorkspaceContextValue['logEnvironmentReading'] = async (plantId, reading) => {
    if (!session) throw new Error('Sign in required.');
    const now = new Date().toISOString();
    const id = makeId('env');
    const entry: EnvironmentLog = {
      ...reading,
      id,
      ownerId: session.uid,
      plantId,
      createdAt: now,
    };

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'environmentLogs', id), entry);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `environmentLogs/${id}`);
      }
    }

    const nextEnv = [entry, ...environmentLogs];
    setEnvironmentLogs(nextEnv);
    await recomputeAndSaveTwin(plantId, undefined, undefined, nextEnv);
    pushToast('success', 'Environment reading logged', `${entry.temperatureC}°C · ${entry.humidityPct}% RH`);
    return entry;
  };

  const refreshAlertsForPlant = async (plantId: string): Promise<GuardianAlert[]> => {
    const plant = plants.find((p) => p.id === plantId);
    if (!plant || !session) return [];
    const latestEnv = environmentLogs
      .filter((e) => e.plantId === plantId)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null;
    const pCare = careLogs.filter((c) => c.plantId === plantId);
    const pObs = observations.filter((o) => o.plantId === plantId);
    const computed = evaluateEnvironmentalRisks(plant, latestEnv, pCare, pObs);

    const newAlerts: GuardianAlert[] = computed.map((a, idx) => ({
      ...a,
      id: `alert_${plantId}_${a.category}_${Date.now().toString(36)}_${idx}`,
    }));

    const existingOther = alerts.filter((a) => a.plantId !== plantId || a.status === 'resolved');
    const merged = [...newAlerts, ...existingOther];
    setAlerts(merged);

    if (!isDemoMode) {
      try {
        const batch = writeBatch(db);
        alerts
          .filter((a) => a.plantId === plantId && a.status !== 'resolved')
          .forEach((old) => batch.delete(doc(db, 'alerts', old.id)));
        newAlerts.forEach((na) => batch.set(doc(db, 'alerts', na.id), na));
        await batch.commit();
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, 'alerts');
      }
    }
    return newAlerts;
  };

  const updateAlertStatus = async (alertId: string, status: AlertStatus) => {
    const now = new Date().toISOString();
    setAlerts((prev) => prev.map((a) => (a.id === alertId ? { ...a, status, updatedAt: now } : a)));
    if (!isDemoMode && session) {
      try {
        await updateDoc(doc(db, 'alerts', alertId), { status, updatedAt: now });
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `alerts/${alertId}`);
      }
    }
    pushToast('info', `Alert marked ${status}`);
  };

  const saveSimulation = async (sim: SimulationResult) => {
    if (!session) return;
    const record = { ...sim, ownerId: session.uid };
    setSimulations((prev) => [record, ...prev.slice(0, 19)]);
    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'simulations', record.id), record);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `simulations/${record.id}`);
      }
    }
    pushToast('success', 'Simulation saved', record.scenarioLabel);
  };

  const saveConversationThread = async (
    plantId: string | null,
    messages: CopilotMessage[],
    threadId?: string,
  ): Promise<ConversationThread> => {
    if (!session) throw new Error('Sign in required.');
    const id = threadId || makeId('conv');
    const now = new Date().toISOString();
    const firstUser = messages.find((m) => m.role === 'user')?.content ?? 'Plant care chat';
    const thread: ConversationThread = {
      id,
      ownerId: session.uid,
      plantId,
      title: firstUser.slice(0, 64),
      messages: messages.slice(-40),
      updatedAt: now,
    };

    setConversations((prev) => {
      const rest = prev.filter((c) => c.id !== id);
      return [thread, ...rest];
    });

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'conversations', id), thread);
      } catch (err) {
        handleFirestoreError(err, OperationType.WRITE, `conversations/${id}`);
      }
    }
    return thread;
  };

  const addJournalEntry: WorkspaceContextValue['addJournalEntry'] = async (entry) => {
    if (!session) throw new Error('Sign in required.');
    const id = makeId('jr');
    const now = new Date().toISOString();
    const safeUrl = entry.imageUrl
      ? isDemoMode
        ? entry.imageUrl.length < 350_000
          ? entry.imageUrl
          : undefined
        : entry.imageUrl.startsWith('data:') && entry.imageUrl.length > 480
          ? undefined
          : entry.imageUrl.slice(0, 500)
      : undefined;

    const full: GrowthJournalEntry = {
      id,
      ownerId: session.uid,
      plantId: entry.plantId,
      ...(safeUrl ? { imageUrl: safeUrl } : {}),
      notes: entry.notes.trim().slice(0, 1200),
      activityType: entry.activityType,
      ...(entry.leafCountEstimate !== undefined ? { leafCountEstimate: entry.leafCountEstimate } : {}),
      ...(entry.heightCm !== undefined ? { heightCm: entry.heightCm } : {}),
      createdAt: now,
    };

    if (!isDemoMode) {
      try {
        await setDoc(doc(db, 'growthJournal', id), full);
      } catch (err) {
        handleFirestoreError(err, OperationType.CREATE, `growthJournal/${id}`);
      }
    }

    setJournal((prev) => [full, ...prev]);
    pushToast('success', 'Journal entry added');
    return full;
  };

  const deleteJournalEntry = async (entryId: string) => {
    setJournal((prev) => prev.filter((j) => j.id !== entryId));
    if (!isDemoMode && session) {
      try {
        await deleteDoc(doc(db, 'growthJournal', entryId));
      } catch (err) {
        handleFirestoreError(err, OperationType.DELETE, `growthJournal/${entryId}`);
      }
    }
    pushToast('info', 'Journal entry removed');
  };

  const updateSettings = async (patch: Partial<UserSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    if (isDemoMode) {
      window.localStorage.setItem(DEMO_SETTINGS_KEY, JSON.stringify(next));
    } else if (session) {
      const now = new Date().toISOString();
      try {
        await setDoc(
          doc(db, 'users', session.uid),
          {
            ownerId: session.uid,
            displayName: next.displayName.slice(0, 100),
            email: (session.email ?? '').slice(0, 180),
            defaultLocation: next.defaultLocation.slice(0, 100),
            temperatureUnit: next.temperatureUnit,
            reminderLeadHours: next.reminderLeadHours,
            showScientificNames: next.showScientificNames,
            updatedAt: now,
          },
          { merge: true },
        );
      } catch (err) {
        handleFirestoreError(err, OperationType.UPDATE, `users/${session.uid}`);
      }
    }
    pushToast('success', 'Preferences saved');
  };

  const seedSamplePlantsIntoLiveAccount = async () => {
    if (!session || isDemoMode) return;
    const sample = buildDemoWorkspace(session.uid);
    const batch = writeBatch(db);
    sample.plants.slice(0, 3).forEach((p) => {
      batch.set(doc(db, 'plants', p.id), { ...p, isDemo: true });
    });
    try {
      await batch.commit();
      await loadLiveFirestoreData(session.uid);
      pushToast('success', 'Sample twins added', '3 starter plants added to your account.');
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, 'plants');
    }
  };

  const value = useMemo<WorkspaceContextValue>(
    () => ({
      route,
      navigate,
      authReady,
      session,
      isDemoMode,
      loadingData,
      dataError,
      integrations,
      settings,
      plants,
      observations,
      careLogs,
      environmentLogs,
      alerts,
      simulations,
      journal,
      conversations,
      toasts,
      pushToast,
      dismissToast,
      enterDemoMode,
      resetDemoData,
      signInGoogle,
      signInEmail,
      registerEmail,
      resetPassword,
      logout,
      addPlant,
      updatePlant,
      deletePlant,
      attachObservation,
      logCareActivity,
      logEnvironmentReading,
      refreshAlertsForPlant,
      updateAlertStatus,
      saveSimulation,
      saveConversationThread,
      addJournalEntry,
      deleteJournalEntry,
      updateSettings,
      seedSamplePlantsIntoLiveAccount,
    }),
    [
      route,
      navigate,
      authReady,
      session,
      isDemoMode,
      loadingData,
      dataError,
      integrations,
      settings,
      plants,
      observations,
      careLogs,
      environmentLogs,
      alerts,
      simulations,
      journal,
      conversations,
      toasts,
      pushToast,
      dismissToast,
      enterDemoMode,
      resetDemoData,
      refreshAlertsForPlant,
    ],
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace(): WorkspaceContextValue {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) throw new Error('useWorkspace must be used inside WorkspaceProvider');
  return ctx;
}
