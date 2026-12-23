import type {
  CareLog,
  EnvironmentLog,
  GuardianAlert,
  IntegrationStatus,
  LightLevel,
  PlantObservation,
  PlantProfile,
  SimulationResult,
  SimulationScenario,
  StructuredPlantAnalysis,
} from '../types/verdant';

export interface PlantNetMatch {
  scientificName: string;
  commonName: string;
  family: string;
  confidence: number;
}

export async function fetchIntegrationStatus(): Promise<IntegrationStatus> {
  const res = await fetch('/api/config/status');
  if (!res.ok) {
    return {
      geminiConfigured: false,
      plantNetConfigured: false,
      openWeatherConfigured: false,
      firebaseConfigured: false,
    };
  }
  return res.json();
}

export async function identifyWithPlantNet(imageDataUrl: string): Promise<{
  configured: boolean;
  mode: string;
  matches: PlantNetMatch[];
  message?: string;
}> {
  const res = await fetch('/api/scanner/identify', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ imageDataUrl }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Identification failed.' }));
    throw new Error(err.error || 'Identification failed.');
  }
  return res.json();
}

export async function analyzePlantImage(payload: {
  imageDataUrl: string;
  plantNameHint?: string;
  scientificNameHint?: string;
  userNotes?: string;
  previousSymptoms?: string[];
}): Promise<StructuredPlantAnalysis> {
  const res = await fetch('/api/scanner/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Plant analysis failed.' }));
    const error = new Error(err.error || 'Plant analysis failed.') as Error & { code?: string };
    error.code = err.code;
    throw error;
  }
  return res.json();
}

export async function sendCopilotChat(payload: {
  question: string;
  history: { role: 'user' | 'assistant'; content: string }[];
  plantContext: {
    name: string;
    species: string;
    scientificName: string;
    location: string;
    healthScore: number;
    confidence: number;
    wateringIntervalDays: number;
    humidityMin: number;
    humidityMax: number;
    tempMinC: number;
    tempMaxC: number;
    lightPreference: string;
    lastWateredAt: string | null;
    recentSymptoms: string[];
    recentObservations: string[];
    latestEnvSummary: string | null;
  } | null;
}): Promise<{ answer: string; mode: 'live_gemini'; contextUsed: string[] }> {
  const res = await fetch('/api/copilot/chat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Assistant request failed.' }));
    const error = new Error(err.error || 'Assistant request failed.') as Error & { code?: string };
    error.code = err.code;
    throw error;
  }
  return res.json();
}

export async function fetchWeatherByCity(city: string): Promise<{
  configured: boolean;
  source: 'weather_api' | 'unconfigured';
  city?: string;
  temperatureC?: number;
  humidityPct?: number;
  weatherSummary?: string;
  caveat?: string;
  message?: string;
}> {
  const res = await fetch(`/api/weather?city=${encodeURIComponent(city)}`);
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Weather lookup failed.' }));
    throw new Error(err.error || 'Weather lookup failed.');
  }
  return res.json();
}

export async function runGuardianAnalysis(payload: {
  plant: PlantProfile;
  environment: EnvironmentLog | null;
  careLogs: CareLog[];
  observations: PlantObservation[];
}): Promise<{ alerts: Omit<GuardianAlert, 'id'>[]; engine: string }> {
  const res = await fetch('/api/guardian/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Risk analysis failed.' }));
    throw new Error(err.error || 'Risk analysis failed.');
  }
  return res.json();
}

export async function runFutureSimulation(payload: {
  plant: PlantProfile;
  environment: EnvironmentLog | null;
  scenario: SimulationScenario;
  overrides?: Partial<{
    wateringIntervalDays: number;
    lightLevel: LightLevel;
    humidityPct: number;
    temperatureC: number;
  }>;
}): Promise<SimulationResult> {
  const res = await fetch('/api/simulator/run', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: 'Simulation failed.' }));
    throw new Error(err.error || 'Simulation failed.');
  }
  return res.json();
}
