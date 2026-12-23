export type DataSourceType = 'sensor' | 'user_input' | 'ai_estimate' | 'weather_api' | 'demo_seed';

export type RiskLevel = 'low' | 'moderate' | 'high';

export type AlertStatus = 'active' | 'acknowledged' | 'resolved';

export type LightLevel = 'low' | 'medium_indirect' | 'bright_indirect' | 'direct_sun';

export type CareActivityType = 'watering' | 'misting' | 'fertilizing' | 'pruning' | 'repotting' | 'relocation' | 'inspection';

export type SimulationScenario =
  | 'reduce_watering'
  | 'increase_watering'
  | 'direct_sunlight'
  | 'reduce_sunlight'
  | 'increase_humidity'
  | 'change_temperature';

export type RoutePath =
  | '/'
  | '/login'
  | '/register'
  | '/dashboard'
  | '/plants'
  | '/scanner'
  | '/copilot'
  | '/guardian'
  | '/simulator'
  | '/journal'
  | '/impact'
  | '/settings'
  | `/plants/${string}`;

export interface EnvironmentalPreferences {
  tempMinC: number;
  tempMaxC: number;
  humidityMin: number;
  humidityMax: number;
  lightPreference: LightLevel;
  wateringIntervalDays: number;
  typicalWaterMl: number;
  soilMoistureMin: number;
  soilMoistureMax: number;
}

export interface HealthScoreFactor {
  id: string;
  label: string;
  delta: number;
  maxImpact: number;
  source: DataSourceType;
  explanation: string;
}

export interface HealthScoreResult {
  score: number;
  status: 'thriving' | 'stable' | 'attention' | 'at_risk';
  confidence: number;
  uncertaintyNote: string;
  factors: HealthScoreFactor[];
  formulaSummary: string;
  computedAt: string;
}

export interface PlantTwinState {
  healthScore: number;
  status: 'thriving' | 'stable' | 'attention' | 'at_risk';
  confidence: number;
  riskLevel: RiskLevel;
  lastObservationAt: string | null;
  lastWateredAt: string | null;
  lastHealthUpdatedAt: string;
  dominantSymptoms: string[];
  activeRecommendations: string[];
  uncertaintyNote: string;
  scoreBreakdown: HealthScoreFactor[];
  dataOrigin: DataSourceType;
}

export interface PlantProfile {
  id: string;
  ownerId: string;
  name: string;
  species: string;
  scientificName: string;
  imageUrl: string;
  dateAdded: string;
  location: string;
  estimatedAgeMonths?: number;
  notes?: string;
  environmentalPreferences: EnvironmentalPreferences;
  currentTwinState: PlantTwinState;
  createdAt: string;
  updatedAt: string;
  isDemo?: boolean;
}

export interface StructuredPlantAnalysis {
  plant_name: string;
  scientific_name: string;
  possible_conditions: {
    label: string;
    likelihood: 'low' | 'moderate' | 'high';
    reasoning: string;
    evidence_type: 'hypothesis';
  }[];
  visible_symptoms: string[];
  health_score: number;
  confidence: number;
  observations: string[];
  hypotheses: string[];
  uncertainty_notes: string;
  follow_up_questions: string[];
  recommended_actions: string[];
  watering_guidance: string;
  light_guidance: string;
  risk_level: RiskLevel;
  source_mode: 'live_gemini' | 'live_gemini_plus_plantnet' | 'demo_mode';
}

export interface PlantObservation {
  id: string;
  ownerId: string;
  plantId: string;
  imageUrl: string;
  visibleSymptoms: string[];
  observations: string[];
  hypotheses: string[];
  uncertaintyNotes: string;
  aiAnalysis: StructuredPlantAnalysis;
  healthEstimate: number;
  confidence: number;
  riskLevel: RiskLevel;
  source: 'live_gemini' | 'live_gemini_plus_plantnet' | 'demo_mode' | 'user_input';
  createdAt: string;
}

export interface CareLog {
  id: string;
  ownerId: string;
  plantId: string;
  activityType: CareActivityType;
  notes: string;
  quantityMl?: number;
  createdAt: string;
}

export interface EnvironmentLog {
  id: string;
  ownerId: string;
  plantId: string;
  temperatureC: number;
  humidityPct: number;
  soilMoisturePct?: number;
  lightLevel?: LightLevel;
  weatherSummary?: string;
  locationLabel?: string;
  source: DataSourceType;
  createdAt: string;
}

export interface GuardianAlert {
  id: string;
  ownerId: string;
  plantId: string;
  category:
    | 'water_stress'
    | 'overwatering'
    | 'heat_stress'
    | 'cold_stress'
    | 'low_humidity'
    | 'high_humidity'
    | 'low_light'
    | 'excess_light'
    | 'leaf_discoloration';
  title: string;
  severity: RiskLevel;
  reason: string;
  supportingObservations: string[];
  recommendedAction: string;
  confidence: number;
  uncertaintyNote: string;
  dataSource: DataSourceType;
  status: AlertStatus;
  createdAt: string;
  updatedAt: string;
}

export interface SimulationPoint {
  day: number;
  label: string;
  baselineScore: number;
  scenarioScore: number;
  baselineStressIndex: number;
  scenarioStressIndex: number;
}

export interface SimulationResult {
  id: string;
  ownerId: string;
  plantId: string;
  scenario: SimulationScenario;
  scenarioLabel: string;
  inputs: {
    wateringIntervalDays: number;
    lightLevel: LightLevel;
    humidityPct: number;
    temperatureC: number;
  };
  currentConditions: {
    wateringIntervalDays: number;
    lightLevel: LightLevel;
    humidityPct: number;
    temperatureC: number;
    healthScore: number;
  };
  trajectory: SimulationPoint[];
  outcomeSummary: string;
  riskShift: 'improved' | 'unchanged' | 'elevated' | 'critical';
  riskChanges: string[];
  recommendedAction: string;
  uncertaintyDisclaimer: string;
  aiExplanation?: string;
  createdAt: string;
}

export interface CopilotMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  plantId?: string | null;
  contextUsed?: string[];
  mode?: 'live_gemini' | 'demo_mode' | 'error';
  createdAt: string;
}

export interface ConversationThread {
  id: string;
  ownerId: string;
  plantId: string | null;
  title: string;
  messages: CopilotMessage[];
  updatedAt: string;
}

export interface GrowthJournalEntry {
  id: string;
  ownerId: string;
  plantId: string;
  imageUrl?: string;
  notes: string;
  activityType: CareActivityType | 'observation' | 'milestone';
  leafCountEstimate?: number;
  heightCm?: number;
  createdAt: string;
}

export interface AchievementBadge {
  id: string;
  title: string;
  description: string;
  criteria: string;
  earned: boolean;
  progressCurrent: number;
  progressTarget: number;
  earnedDate?: string;
}

export interface GreenImpactSummary {
  totalPlantsMaintained: number;
  healthyPlantsCount: number;
  plantsNeedingAttentionCount: number;
  plantsRecoveredCount: number;
  recoveryEvidence: { plantId: string; plantName: string; fromScore: number; toScore: number }[];
  careStreakDays: number;
  totalCareActionsLogged: number;
  waterSavedEstimateMl: number | null;
  waterSavingsFormula: string;
  badges: AchievementBadge[];
}

export interface UserSettings {
  displayName: string;
  defaultLocation: string;
  temperatureUnit: 'C' | 'F';
  reminderLeadHours: number;
  showScientificNames: boolean;
}

export interface IntegrationStatus {
  geminiConfigured: boolean;
  plantNetConfigured: boolean;
  openWeatherConfigured: boolean;
  firebaseConfigured: boolean;
}

export interface UserSession {
  uid: string;
  email: string | null;
  displayName: string;
  photoURL: string | null;
  isDemo: boolean;
  emailVerified: boolean;
}
