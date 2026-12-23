import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeExplainableHealthScore,
  computeGreenImpact,
  evaluateEnvironmentalRisks,
  simulateScenario,
  validateImageUpload,
} from './botanicalEngine';
import type { CareLog, EnvironmentLog, PlantObservation, PlantProfile } from '../types/verdant';

const basePrefs = {
  tempMinC: 18,
  tempMaxC: 27,
  humidityMin: 50,
  humidityMax: 75,
  lightPreference: 'bright_indirect' as const,
  wateringIntervalDays: 7,
  typicalWaterMl: 300,
  soilMoistureMin: 35,
  soilMoistureMax: 65,
};

const basePlant: PlantProfile = {
  id: 'plant_test_1',
  ownerId: 'user_1',
  name: 'Test Calathea',
  species: 'Calathea orbifolia',
  scientificName: 'Goeppertia orbifolia',
  imageUrl: '/test.jpg',
  dateAdded: '2026-11-01T00:00:00.000Z',
  location: 'Living Room',
  environmentalPreferences: basePrefs,
  currentTwinState: {
    healthScore: 76,
    status: 'stable',
    confidence: 0.78,
    riskLevel: 'low',
    lastObservationAt: '2026-12-20T00:00:00.000Z',
    lastWateredAt: '2026-12-18T00:00:00.000Z',
    lastHealthUpdatedAt: '2026-12-20T00:00:00.000Z',
    dominantSymptoms: [],
    activeRecommendations: [],
    uncertaintyNote: '',
    scoreBreakdown: [],
    dataOrigin: 'ai_estimate',
  },
  createdAt: '2026-11-01T00:00:00.000Z',
  updatedAt: '2026-12-20T00:00:00.000Z',
};

const makeObs = (id: string, healthEstimate: number, daysAgo: number, now: Date, symptoms: string[] = []): PlantObservation => ({
  id,
  ownerId: 'user_1',
  plantId: basePlant.id,
  imageUrl: '/obs.jpg',
  visibleSymptoms: symptoms,
  observations: ['Leaf surface inspected'],
  hypotheses: [],
  uncertaintyNotes: '',
  aiAnalysis: {
    plant_name: basePlant.name,
    scientific_name: basePlant.scientificName,
    possible_conditions: [],
    visible_symptoms: symptoms,
    health_score: healthEstimate,
    confidence: 0.85,
    observations: ['Leaf surface inspected'],
    hypotheses: [],
    uncertainty_notes: '',
    follow_up_questions: [],
    recommended_actions: [],
    watering_guidance: '',
    light_guidance: '',
    risk_level: healthEstimate < 60 ? 'high' : 'low',
    source_mode: 'demo_mode',
  },
  healthEstimate,
  confidence: 0.85,
  riskLevel: healthEstimate < 60 ? 'high' : 'low',
  source: 'demo_mode',
  createdAt: new Date(now.getTime() - daysAgo * 86400000).toISOString(),
});

test('computeExplainableHealthScore rewards aligned watering and environment', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const careLogs: CareLog[] = [
    { id: 'c1', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: 'Watered', quantityMl: 300, createdAt: new Date(now.getTime() - 5 * 86400000).toISOString() },
  ];
  const env: EnvironmentLog = {
    id: 'e1',
    ownerId: 'user_1',
    plantId: basePlant.id,
    temperatureC: 22,
    humidityPct: 60,
    soilMoisturePct: 50,
    lightLevel: 'bright_indirect',
    source: 'sensor',
    createdAt: now.toISOString(),
  };
  const result = computeExplainableHealthScore({
    preferences: basePrefs,
    latestObservation: makeObs('o1', 84, 2, now),
    recentObservations: [makeObs('o0', 76, 12, now), makeObs('o1', 84, 2, now)],
    latestEnvironment: env,
    careLogs,
    now,
  });

  assert.ok(result.score >= 85 && result.score <= 100);
  assert.equal(result.status, 'thriving');
  assert.ok(result.factors.length >= 3);
  assert.ok(result.confidence > 0.75);
});

test('computeExplainableHealthScore penalizes overdue watering and heat stress', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const careLogs: CareLog[] = [
    { id: 'c1', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: 'Watered', createdAt: new Date(now.getTime() - 14 * 86400000).toISOString() },
  ];
  const env: EnvironmentLog = {
    id: 'e1',
    ownerId: 'user_1',
    plantId: basePlant.id,
    temperatureC: 34,
    humidityPct: 28,
    soilMoisturePct: 18,
    lightLevel: 'direct_sun',
    source: 'user_input',
    createdAt: now.toISOString(),
  };
  const result = computeExplainableHealthScore({
    preferences: basePrefs,
    latestObservation: makeObs('o1', 70, 3, now, ['Yellowing margins', 'Leaf curl']),
    recentObservations: [makeObs('o1', 70, 3, now, ['Yellowing margins', 'Leaf curl'])],
    latestEnvironment: env,
    careLogs,
    now,
  });

  assert.ok(result.score < 50, `Expected score < 50, got ${result.score}`);
  assert.ok(result.status === 'attention' || result.status === 'at_risk');
});

test('evaluateEnvironmentalRisks flags water stress, low humidity, and repeated discoloration', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const careLogs: CareLog[] = [
    { id: 'c1', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: '', createdAt: new Date(now.getTime() - 11 * 86400000).toISOString() },
  ];
  const env: EnvironmentLog = {
    id: 'e1',
    ownerId: 'user_1',
    plantId: basePlant.id,
    temperatureC: 23,
    humidityPct: 30,
    source: 'weather_api',
    createdAt: now.toISOString(),
  };
  const obs = [
    makeObs('o1', 64, 1, now, ['Crispy brown edge']),
    makeObs('o2', 66, 8, now, ['Mild yellowing on lower leaf']),
  ];
  const alerts = evaluateEnvironmentalRisks(basePlant, env, careLogs, obs, now);
  const categories = alerts.map((a) => a.category);

  assert.ok(categories.includes('water_stress'));
  assert.ok(categories.includes('low_humidity'));
  assert.ok(categories.includes('leaf_discoloration'));
  const humidityAlert = alerts.find((a) => a.category === 'low_humidity');
  assert.ok(humidityAlert?.uncertaintyNote.includes('outdoor local weather'));
});

test('simulateScenario elevates risk when reducing watering and moving to direct sun', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const env: EnvironmentLog = {
    id: 'e1',
    ownerId: 'user_1',
    plantId: basePlant.id,
    temperatureC: 23,
    humidityPct: 55,
    lightLevel: 'bright_indirect',
    source: 'user_input',
    createdAt: now.toISOString(),
  };
  const sim = simulateScenario(basePlant, env, 'reduce_watering', {}, now);
  assert.equal(sim.trajectory.length, 6);
  assert.ok(sim.trajectory[5].scenarioScore < sim.trajectory[5].baselineScore);
  assert.ok(sim.uncertaintyDisclaimer.toLowerCase().includes('hypothetical'));
});

test('computeGreenImpact detects real recoveries and computes transparent water estimate', () => {
  const now = new Date('2026-12-22T12:00:00.000Z');
  const careLogs: CareLog[] = [
    { id: 'c1', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: '', quantityMl: 280, createdAt: new Date(now.getTime() - 1 * 86400000).toISOString() },
    { id: 'c2', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: '', quantityMl: 290, createdAt: new Date(now.getTime() - 2 * 86400000).toISOString() },
    { id: 'c3', ownerId: 'user_1', plantId: basePlant.id, activityType: 'watering', notes: '', quantityMl: 275, createdAt: new Date(now.getTime() - 3 * 86400000).toISOString() },
  ];
  const obs = [
    makeObs('o1', 54, 24, now),
    makeObs('o2', 79, 2, now),
  ];
  const summary = computeGreenImpact([basePlant], careLogs, obs, now);
  assert.equal(summary.plantsRecoveredCount, 1);
  assert.equal(summary.careStreakDays, 3);
  assert.ok(summary.waterSavedEstimateMl !== null && summary.waterSavedEstimateMl > 0);
  assert.equal(summary.badges.find((b) => b.id === 'first_recovery')?.earned, true);
  assert.equal(summary.badges.find((b) => b.id === 'first_plant')?.earned, true);
});

test('validateImageUpload rejects unsupported types and oversized images', () => {
  assert.equal(validateImageUpload({ type: 'image/jpeg', size: 1024 }).valid, true);
  assert.equal(validateImageUpload({ type: 'application/pdf', size: 1024 }).valid, false);
  assert.equal(validateImageUpload({ type: 'image/png', size: 9 * 1024 * 1024 }).valid, false);
});
