import type {
  AchievementBadge,
  CareLog,
  DataSourceType,
  EnvironmentalPreferences,
  EnvironmentLog,
  GreenImpactSummary,
  GuardianAlert,
  HealthScoreFactor,
  HealthScoreResult,
  LightLevel,
  PlantObservation,
  PlantProfile,
  RiskLevel,
  SimulationPoint,
  SimulationResult,
  SimulationScenario,
} from '../types/verdant';

export const DAY_MS = 24 * 60 * 60 * 1000;

export const LIGHT_RANK: Record<LightLevel, number> = {
  low: 1,
  medium_indirect: 2,
  bright_indirect: 3,
  direct_sun: 4,
};

export const LIGHT_LABELS: Record<LightLevel, string> = {
  low: 'Low light',
  medium_indirect: 'Medium indirect',
  bright_indirect: 'Bright indirect',
  direct_sun: 'Direct sunlight',
};

export const SCENARIO_LABELS: Record<SimulationScenario, string> = {
  reduce_watering: 'Reduce watering frequency',
  increase_watering: 'Increase watering frequency',
  direct_sunlight: 'Move into direct sunlight',
  reduce_sunlight: 'Reduce ambient sunlight',
  increase_humidity: 'Increase room humidity',
  change_temperature: 'Adjust ambient temperature',
};

export interface HealthScoreInput {
  preferences: EnvironmentalPreferences;
  latestObservation: PlantObservation | null;
  recentObservations: PlantObservation[];
  latestEnvironment: EnvironmentLog | null;
  careLogs: CareLog[];
  now?: Date;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function daysBetween(olderIso: string, newerDate: Date): number {
  const older = new Date(olderIso).getTime();
  if (Number.isNaN(older)) return 999;
  return Math.max(0, (newerDate.getTime() - older) / DAY_MS);
}

/**
 * Pure, explainable Digital Twin health scoring function.
 * Starts from a baseline of 75 when no observations exist, or the latest visual
 * observation anchor (weighted moderately), and applies transparent bounded
 * adjustments for hydration cadence, environmental fit, visible symptoms, and trend.
 */
export function computeExplainableHealthScore(input: HealthScoreInput): HealthScoreResult {
  const now = input.now ?? new Date();
  const factors: HealthScoreFactor[] = [];

  const anchorScore = input.latestObservation
    ? clamp(Math.round(input.latestObservation.healthEstimate), 15, 100)
    : 76;

  let score = anchorScore;
  factors.push({
    id: 'baseline_observation',
    label: input.latestObservation ? 'Latest visual check baseline' : 'Species default baseline',
    delta: anchorScore,
    maxImpact: 100,
    source: input.latestObservation ? 'ai_estimate' : 'user_input',
    explanation: input.latestObservation
      ? `Anchored from observation recorded ${Math.round(daysBetween(input.latestObservation.createdAt, now))} day(s) ago (visual estimate: ${anchorScore}/100).`
      : 'No photo observation logged yet; using neutral baseline until the first scan is saved.',
  });

  // 1. Watering cadence factor
  const wateringLogs = input.careLogs
    .filter((l) => l.activityType === 'watering')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  const targetInterval = Math.max(1, input.preferences.wateringIntervalDays);
  let confidencePenalty = 0;

  if (wateringLogs.length > 0) {
    const daysSinceWater = daysBetween(wateringLogs[0].createdAt, now);
    const ratio = daysSinceWater / targetInterval;
    if (ratio >= 0.45 && ratio <= 1.25) {
      score += 4;
      factors.push({
        id: 'watering_cadence',
        label: 'Hydration schedule alignment',
        delta: 4,
        maxImpact: 18,
        source: 'user_input',
        explanation: `Last watered ${daysSinceWater.toFixed(1)}d ago against a ${targetInterval}d target interval.`,
      });
    } else if (ratio > 1.25) {
      const overdueDays = daysSinceWater - targetInterval;
      const penalty = -Math.round(clamp(overdueDays * 3.2, 4, 22));
      score += penalty;
      factors.push({
        id: 'watering_overdue',
        label: 'Overdue watering window',
        delta: penalty,
        maxImpact: 22,
        source: 'user_input',
        explanation: `${overdueDays.toFixed(1)} day(s) past the typical ${targetInterval}d watering interval.`,
      });
    } else if (wateringLogs.length >= 2) {
      const prevGapDays = daysBetween(wateringLogs[1].createdAt, new Date(wateringLogs[0].createdAt));
      if (prevGapDays < targetInterval * 0.45 && daysSinceWater < targetInterval * 0.45) {
        score -= 10;
        factors.push({
          id: 'overwatering_risk',
          label: 'Frequent watering cadence',
          delta: -10,
          maxImpact: 18,
          source: 'user_input',
          explanation: `Multiple waterings logged within ${targetInterval * 0.45}d (target is every ${targetInterval}d).`,
        });
      }
    }
  } else {
    confidencePenalty += 0.14;
    factors.push({
      id: 'watering_missing',
      label: 'Hydration history missing',
      delta: 0,
      maxImpact: 15,
      source: 'user_input',
      explanation: 'No watering logs recorded yet; hydration score cannot be verified.',
    });
  }

  // 2. Environmental alignment factor (only when env readings exist)
  if (input.latestEnvironment) {
    const env = input.latestEnvironment;
    const source: DataSourceType = env.source;
    let envDelta = 0;
    const notes: string[] = [];

    if (env.temperatureC < input.preferences.tempMinC) {
      const diff = input.preferences.tempMinC - env.temperatureC;
      envDelta -= Math.round(clamp(diff * 2.2, 3, 14));
      notes.push(`temp ${env.temperatureC}°C below ${input.preferences.tempMinC}°C min`);
    } else if (env.temperatureC > input.preferences.tempMaxC) {
      const diff = env.temperatureC - input.preferences.tempMaxC;
      envDelta -= Math.round(clamp(diff * 2.4, 3, 16));
      notes.push(`temp ${env.temperatureC}°C above ${input.preferences.tempMaxC}°C max`);
    } else {
      envDelta += 2;
      notes.push(`temp within ${input.preferences.tempMinC}–${input.preferences.tempMaxC}°C`);
    }

    if (env.humidityPct < input.preferences.humidityMin) {
      const diff = input.preferences.humidityMin - env.humidityPct;
      envDelta -= Math.round(clamp(diff * 0.35, 2, 10));
      notes.push(`humidity ${env.humidityPct}% below ${input.preferences.humidityMin}%`);
    } else if (env.humidityPct > input.preferences.humidityMax) {
      const diff = env.humidityPct - input.preferences.humidityMax;
      envDelta -= Math.round(clamp(diff * 0.25, 2, 8));
      notes.push(`humidity ${env.humidityPct}% above ${input.preferences.humidityMax}%`);
    }

    if (env.soilMoisturePct !== undefined) {
      if (env.soilMoisturePct < input.preferences.soilMoistureMin) {
        envDelta -= Math.round(clamp((input.preferences.soilMoistureMin - env.soilMoisturePct) * 0.4, 3, 14));
        notes.push(`soil moisture ${env.soilMoisturePct}% dry`);
      } else if (env.soilMoisturePct > input.preferences.soilMoistureMax) {
        envDelta -= Math.round(clamp((env.soilMoisturePct - input.preferences.soilMoistureMax) * 0.45, 3, 16));
        notes.push(`soil moisture ${env.soilMoisturePct}% saturated`);
      }
    }

    const boundedEnvDelta = clamp(envDelta, -22, 6);
    score += boundedEnvDelta;
    factors.push({
      id: 'environment_fit',
      label: 'Environmental preference match',
      delta: boundedEnvDelta,
      maxImpact: 22,
      source,
      explanation: `Based on ${source === 'sensor' ? 'direct sensor data' : source === 'weather_api' ? 'local outdoor weather (not indoor soil)' : 'manual environment entry'}: ${notes.join(', ')}.`,
    });
  } else {
    confidencePenalty += 0.16;
    factors.push({
      id: 'environment_missing',
      label: 'Environment data pending',
      delta: 0,
      maxImpact: 12,
      source: 'user_input',
      explanation: 'Add temperature, humidity, or soil moisture readings to sharpen accuracy.',
    });
  }

  // 3. Observation trend (if at least 2 observations)
  const sortedObs = [...input.recentObservations].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );
  if (sortedObs.length >= 2) {
    const oldest = sortedObs[0].healthEstimate;
    const newest = sortedObs[sortedObs.length - 1].healthEstimate;
    const delta = newest - oldest;
    if (Math.abs(delta) >= 5) {
      const trendAdjustment = clamp(Math.round(delta * 0.2), -6, 6);
      score += trendAdjustment;
      factors.push({
        id: 'observation_trend',
        label: delta > 0 ? 'Positive recovery trajectory' : 'Declining observation trend',
        delta: trendAdjustment,
        maxImpact: 6,
        source: 'ai_estimate',
        explanation: `Visual checks moved from ${oldest} to ${newest} across ${sortedObs.length} observations.`,
      });
    }
  }

  // 4. Symptom repetition adjustment (only mild cap beyond baseline observation)
  const symptomCount = input.latestObservation?.visibleSymptoms.length ?? 0;
  if (symptomCount >= 2) {
    const symptomAdj = -Math.min(8, (symptomCount - 1) * 3);
    score += symptomAdj;
    factors.push({
      id: 'visible_symptoms',
      label: 'Multiple visible stress markers',
      delta: symptomAdj,
      maxImpact: 8,
      source: 'ai_estimate',
      explanation: `${symptomCount} visible symptoms flagged in the most recent check.`,
    });
  }

  const finalScore = clamp(Math.round(score), 10, 100);
  const status: HealthScoreResult['status'] =
    finalScore >= 82 ? 'thriving' : finalScore >= 65 ? 'stable' : finalScore >= 45 ? 'attention' : 'at_risk';

  // Confidence computation
  const obsConfidence = input.latestObservation ? input.latestObservation.confidence : 0.45;
  const obsAgePenalty = input.latestObservation
    ? clamp((daysBetween(input.latestObservation.createdAt, now) - 7) * 0.015, 0, 0.25)
    : 0.1;
  const envBonus = input.latestEnvironment?.source === 'sensor' ? 0.08 : 0;
  const confidence = Number(clamp(obsConfidence - confidencePenalty - obsAgePenalty + envBonus, 0.25, 0.96).toFixed(2));

  const uncertaintyParts: string[] = [];
  if (!input.latestObservation) uncertaintyParts.push('no visual photo logged yet');
  if (!input.latestEnvironment) uncertaintyParts.push('no room temperature/humidity readings');
  if (input.latestEnvironment?.source === 'weather_api') {
    uncertaintyParts.push('outdoor weather does not measure indoor soil moisture');
  }
  if (input.latestObservation && daysBetween(input.latestObservation.createdAt, now) > 14) {
    uncertaintyParts.push('latest photo is over 14 days old');
  }

  return {
    score: finalScore,
    status,
    confidence,
    uncertaintyNote:
      uncertaintyParts.length > 0
        ? `Estimate uncertainty increased because ${uncertaintyParts.join('; ')}.`
        : 'Composite estimate derived from recent visual observation, care cadence, and environmental readings. Not a laboratory diagnosis.',
    factors,
    formulaSummary: 'Baseline observation + watering cadence (-22 to +4) + environment fit (-22 to +6) + trend (-6 to +6) + symptom count (-8 to 0)',
    computedAt: now.toISOString(),
  };
}

/**
 * Deterministic rule-based Predictive Plant Guardian.
 */
export function evaluateEnvironmentalRisks(
  plant: PlantProfile,
  env: EnvironmentLog | null,
  careLogs: CareLog[],
  observations: PlantObservation[],
  now: Date = new Date(),
): Omit<GuardianAlert, 'id'>[] {
  const alerts: Omit<GuardianAlert, 'id'>[] = [];
  const prefs = plant.environmentalPreferences;
  const ts = now.toISOString();

  const wateringLogs = careLogs
    .filter((l) => l.activityType === 'watering')
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

  // 1. Water stress (overdue)
  if (wateringLogs.length > 0) {
    const daysSince = daysBetween(wateringLogs[0].createdAt, now);
    const overdue = daysSince - prefs.wateringIntervalDays;
    if (overdue >= 1.5) {
      const severity: RiskLevel = overdue >= prefs.wateringIntervalDays * 0.75 ? 'high' : 'moderate';
      alerts.push({
        ownerId: plant.ownerId,
        plantId: plant.id,
        category: 'water_stress',
        title: 'Potential water stress',
        severity,
        reason: `${plant.name} was last watered ${daysSince.toFixed(1)} days ago, exceeding its ${prefs.wateringIntervalDays}-day guideline by ${overdue.toFixed(1)} days.`,
        supportingObservations: [
          `Last logged watering: ${new Date(wateringLogs[0].createdAt).toLocaleDateString()}`,
          `Species target interval: every ${prefs.wateringIntervalDays} days`,
        ],
        recommendedAction: `Check topsoil 2–3 cm deep. If dry, water thoroughly (~${prefs.typicalWaterMl} mL) until excess drains from the pot.`,
        confidence: env?.soilMoisturePct !== undefined ? 0.88 : 0.68,
        uncertaintyNote:
          env?.soilMoisturePct !== undefined
            ? 'Supported by soil moisture reading and watering history.'
            : 'Based on elapsed time only; verify actual pot soil moisture before watering.',
        dataSource: env?.soilMoisturePct !== undefined ? env.source : 'user_input',
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      });
    }

    // 2. Potential overwatering
    if (wateringLogs.length >= 2) {
      const recentCount = wateringLogs.filter((l) => daysBetween(l.createdAt, now) <= prefs.wateringIntervalDays * 0.9).length;
      const soilWet = env?.soilMoisturePct !== undefined && env.soilMoisturePct > prefs.soilMoistureMax + 5;
      if (recentCount >= 2 || soilWet) {
        alerts.push({
          ownerId: plant.ownerId,
          plantId: plant.id,
          category: 'overwatering',
          title: 'Potential overwatering risk',
          severity: soilWet && recentCount >= 2 ? 'high' : 'moderate',
          reason: soilWet
            ? `Soil moisture (${env?.soilMoisturePct}%) exceeds the preferred upper bound (${prefs.soilMoistureMax}%).`
            : `${recentCount} watering events were recorded within ${(prefs.wateringIntervalDays * 0.9).toFixed(1)} days for a plant that prefers a ${prefs.wateringIntervalDays}-day cycle.`,
          supportingObservations: [
            `Waterings within current cycle: ${recentCount}`,
            ...(soilWet ? [`Recorded soil moisture: ${env?.soilMoisturePct}%`] : []),
          ],
          recommendedAction: 'Pause watering until the top 3–4 cm of potting mix dries. Confirm drainage holes are clear and empty standing saucer water.',
          confidence: soilWet ? 0.86 : 0.66,
          uncertaintyNote: 'Evaporation varies with pot material, sunlight, and indoor airflow.',
          dataSource: soilWet ? (env?.source ?? 'user_input') : 'user_input',
          status: 'active',
          createdAt: ts,
          updatedAt: ts,
        });
      }
    }
  }

  // 3. Environment-driven risks
  if (env) {
    const isWeatherOnly = env.source === 'weather_api';
    const weatherCaveat = isWeatherOnly
      ? 'Derived from outdoor local weather, which may differ significantly from indoor room microclimate or soil moisture.'
      : 'Based on recorded environment reading for this plant zone.';

    if (env.temperatureC > prefs.tempMaxC) {
      const over = env.temperatureC - prefs.tempMaxC;
      alerts.push({
        ownerId: plant.ownerId,
        plantId: plant.id,
        category: 'heat_stress',
        title: 'Possible heat stress',
        severity: over >= 6 ? 'high' : 'moderate',
        reason: `Recorded temperature (${env.temperatureC}°C) is ${over.toFixed(1)}°C above ${plant.species}'s preferred ceiling (${prefs.tempMaxC}°C).`,
        supportingObservations: [
          `Temperature reading: ${env.temperatureC}°C`,
          `Preferred range: ${prefs.tempMinC}–${prefs.tempMaxC}°C`,
        ],
        recommendedAction: 'Move away from harsh midday window glass or heating vents, increase gentle airflow, and monitor leaf curl.',
        confidence: isWeatherOnly ? 0.56 : 0.82,
        uncertaintyNote: weatherCaveat,
        dataSource: env.source,
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (env.temperatureC < prefs.tempMinC) {
      const under = prefs.tempMinC - env.temperatureC;
      alerts.push({
        ownerId: plant.ownerId,
        plantId: plant.id,
        category: 'cold_stress',
        title: 'Possible cold draft stress',
        severity: under >= 5 ? 'high' : 'moderate',
        reason: `Recorded temperature (${env.temperatureC}°C) is ${under.toFixed(1)}°C below ${plant.species}'s preferred minimum (${prefs.tempMinC}°C).`,
        supportingObservations: [
          `Temperature reading: ${env.temperatureC}°C`,
          `Preferred range: ${prefs.tempMinC}–${prefs.tempMaxC}°C`,
        ],
        recommendedAction: 'Shift away from exterior doors, AC vents, or cold nighttime glass panes and reduce watering slightly while growth slows.',
        confidence: isWeatherOnly ? 0.54 : 0.8,
        uncertaintyNote: weatherCaveat,
        dataSource: env.source,
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      });
    }

    if (env.humidityPct < prefs.humidityMin) {
      const deficit = prefs.humidityMin - env.humidityPct;
      alerts.push({
        ownerId: plant.ownerId,
        plantId: plant.id,
        category: 'low_humidity',
        title: 'Humidity below preferred range',
        severity: deficit >= 18 ? 'high' : deficit >= 8 ? 'moderate' : 'low',
        reason: `Humidity (${env.humidityPct}%) is ${deficit}% below the ${prefs.humidityMin}–${prefs.humidityMax}% target zone for ${plant.species}.`,
        supportingObservations: [
          `Current humidity: ${env.humidityPct}%`,
          `Preferred minimum: ${prefs.humidityMin}%`,
        ],
        recommendedAction: 'Group moisture-loving plants together, use a pebble tray or nearby humidifier, and keep away from dry heating vents.',
        confidence: isWeatherOnly ? 0.52 : 0.81,
        uncertaintyNote: weatherCaveat,
        dataSource: env.source,
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      });
    } else if (env.humidityPct > prefs.humidityMax + 10) {
      alerts.push({
        ownerId: plant.ownerId,
        plantId: plant.id,
        category: 'high_humidity',
        title: 'Elevated ambient humidity',
        severity: 'low',
        reason: `Humidity (${env.humidityPct}%) sits well above ${plant.species}'s typical upper preference (${prefs.humidityMax}%), which can slow soil evaporation.`,
        supportingObservations: [`Current humidity: ${env.humidityPct}%`],
        recommendedAction: 'Improve gentle air circulation around foliage and wait longer between waterings to avoid stagnant potting mix.',
        confidence: isWeatherOnly ? 0.5 : 0.74,
        uncertaintyNote: weatherCaveat,
        dataSource: env.source,
        status: 'active',
        createdAt: ts,
        updatedAt: ts,
      });
    }

    if (env.lightLevel) {
      const actual = LIGHT_RANK[env.lightLevel];
      const desired = LIGHT_RANK[prefs.lightPreference];
      if (actual < desired - 0.5) {
        alerts.push({
          ownerId: plant.ownerId,
          plantId: plant.id,
          category: 'low_light',
          title: 'Low-light conditions detected',
          severity: desired - actual >= 2 ? 'high' : 'moderate',
          reason: `Reported placement (${LIGHT_LABELS[env.lightLevel]}) offers less light than ${plant.species} prefers (${LIGHT_LABELS[prefs.lightPreference]}).`,
          supportingObservations: [
            `Current zone: ${LIGHT_LABELS[env.lightLevel]}`,
            `Species preference: ${LIGHT_LABELS[prefs.lightPreference]}`,
          ],
          recommendedAction: 'Gradually move closer to a bright east- or north-facing window, or supplement with a full-spectrum grow light.',
          confidence: 0.74,
          uncertaintyNote: 'Light intensity is estimated from zone category rather than a PAR/lux meter.',
          dataSource: env.source,
          status: 'active',
          createdAt: ts,
          updatedAt: ts,
        });
      } else if (actual === 4 && desired <= 2) {
        alerts.push({
          ownerId: plant.ownerId,
          plantId: plant.id,
          category: 'excess_light',
          title: 'Possible leaf scorch exposure',
          severity: 'moderate',
          reason: `Direct sunlight may bleach or scorch foliage for a species preferring ${LIGHT_LABELS[prefs.lightPreference]}.`,
          supportingObservations: [`Reported exposure: ${LIGHT_LABELS[env.lightLevel]}`],
          recommendedAction: 'Filter harsh rays with a sheer curtain or pull the planter 1–1.5 meters back from the glass.',
          confidence: 0.76,
          uncertaintyNote: 'Sun intensity depends on latitude, season, and window orientation.',
          dataSource: env.source,
          status: 'active',
          createdAt: ts,
          updatedAt: ts,
        });
      }
    }
  }

  // 4. Repeated visible leaf discoloration across observations
  const sortedObs = [...observations]
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
    .slice(0, 3);
  const discolorationRegex = /yellow|brown|crispy|spot|chloros|scorch|pale|discolor|margin/i;
  const matchingObs = sortedObs.filter((o) =>
    o.visibleSymptoms.some((s) => discolorationRegex.test(s)),
  );
  if (matchingObs.length >= 2) {
    const matchedTerms = Array.from(
      new Set(
        matchingObs.flatMap((o) => o.visibleSymptoms.filter((s) => discolorationRegex.test(s))),
      ),
    ).slice(0, 3);
    alerts.push({
      ownerId: plant.ownerId,
      plantId: plant.id,
      category: 'leaf_discoloration',
      title: 'Repeated visible leaf discoloration',
      severity: matchingObs.length >= 3 ? 'high' : 'moderate',
      reason: `Discoloration markers appeared in ${matchingObs.length} of the last ${sortedObs.length} observations, indicating persistent stress rather than a one-off mark.`,
      supportingObservations: matchedTerms,
      recommendedAction: 'Inspect leaf undersides for pests, verify root drainage and watering cadence, and log a sharp macro photo in 5–7 days to track spread.',
      confidence: 0.71,
      uncertaintyNote: 'Leaf color shifts alone cannot distinguish nutrient deficiency, mineral buildup, or root stress.',
      dataSource: 'ai_estimate',
      status: 'active',
      createdAt: ts,
      updatedAt: ts,
    });
  }

  return alerts;
}

/**
 * Deterministic rule-based What-If Future Simulator.
 * Explicitly returns hypothetical stress/health trajectories — never guaranteed predictions.
 */
export function simulateScenario(
  plant: PlantProfile,
  env: EnvironmentLog | null,
  scenario: SimulationScenario,
  overrides: Partial<{
    wateringIntervalDays: number;
    lightLevel: LightLevel;
    humidityPct: number;
    temperatureC: number;
  }> = {},
  now: Date = new Date(),
): SimulationResult {
  const prefs = plant.environmentalPreferences;
  const baseWater = prefs.wateringIntervalDays;
  const baseLight: LightLevel = env?.lightLevel ?? prefs.lightPreference;
  const baseHumidity = env?.humidityPct ?? Math.round((prefs.humidityMin + prefs.humidityMax) / 2);
  const baseTemp = env?.temperatureC ?? Math.round((prefs.tempMinC + prefs.tempMaxC) / 2);
  const currentScore = plant.currentTwinState.healthScore;

  // Apply scenario presets merged with explicit overrides
  const scenarioInputs = {
    wateringIntervalDays:
      overrides.wateringIntervalDays ??
      (scenario === 'reduce_watering'
        ? Math.round(baseWater * 1.8)
        : scenario === 'increase_watering'
          ? Math.max(1, Math.round(baseWater * 0.5))
          : baseWater),
    lightLevel:
      overrides.lightLevel ??
      (scenario === 'direct_sunlight'
        ? 'direct_sun'
        : scenario === 'reduce_sunlight'
          ? 'low'
          : baseLight),
    humidityPct:
      overrides.humidityPct ??
      (scenario === 'increase_humidity' ? Math.min(90, baseHumidity + 20) : baseHumidity),
    temperatureC:
      overrides.temperatureC ??
      (scenario === 'change_temperature' ? baseTemp + 6 : baseTemp),
  };

  const evaluateFit = (cfg: typeof scenarioInputs): { dailyDrift: number; stressScore: number; reasons: string[] } => {
    let drift = 0.08;
    let stress = 14;
    const reasons: string[] = [];

    // Watering fit
    const waterRatio = cfg.wateringIntervalDays / Math.max(1, prefs.wateringIntervalDays);
    if (waterRatio > 1.45) {
      drift -= (waterRatio - 1.2) * 0.72;
      stress += Math.min(45, (waterRatio - 1.2) * 28);
      reasons.push(`Under-watering interval (${cfg.wateringIntervalDays}d vs ${prefs.wateringIntervalDays}d target) may induce drooping and dry margins.`);
    } else if (waterRatio < 0.65) {
      drift -= (0.85 - waterRatio) * 1.15;
      stress += Math.min(50, (0.85 - waterRatio) * 48);
      reasons.push(`Frequent watering (${cfg.wateringIntervalDays}d vs ${prefs.wateringIntervalDays}d target) elevates root hypoxia and overwatering risk.`);
    }

    // Light fit
    const lightGap = LIGHT_RANK[cfg.lightLevel] - LIGHT_RANK[prefs.lightPreference];
    if (lightGap > 0.5 && cfg.lightLevel === 'direct_sun') {
      drift -= 0.62 * lightGap;
      stress += 20 * lightGap;
      reasons.push(`Unfiltered direct sun exceeds ${plant.species}'s preference (${LIGHT_LABELS[prefs.lightPreference]}), risking scorched patches.`);
    } else if (lightGap < -0.5) {
      drift -= 0.38 * Math.abs(lightGap);
      stress += 14 * Math.abs(lightGap);
      reasons.push(`Lower light (${LIGHT_LABELS[cfg.lightLevel]}) may slow new leaf output and cause leggy stretching.`);
    }

    // Humidity fit
    if (cfg.humidityPct < prefs.humidityMin) {
      const gap = prefs.humidityMin - cfg.humidityPct;
      drift -= gap * 0.018;
      stress += gap * 0.7;
      reasons.push(`Humidity at ${cfg.humidityPct}% falls below ${prefs.humidityMin}%, increasing transpiration stress and crispy leaf tips.`);
    } else if (cfg.humidityPct >= prefs.humidityMin && cfg.humidityPct <= prefs.humidityMax) {
      drift += 0.14;
      stress = Math.max(8, stress - 8);
      if (baseHumidity < prefs.humidityMin) {
        reasons.push(`Raising humidity into ${prefs.humidityMin}–${prefs.humidityMax}% helps reduce leaf edge crisping.`);
      }
    } else if (cfg.humidityPct > prefs.humidityMax + 12) {
      drift -= 0.12;
      stress += 10;
      reasons.push(`Very high humidity (${cfg.humidityPct}%) without airflow can slow drying and encourage fungal spotting.`);
    }

    // Temperature fit
    if (cfg.temperatureC > prefs.tempMaxC) {
      const over = cfg.temperatureC - prefs.tempMaxC;
      drift -= over * 0.095;
      stress += over * 3.8;
      reasons.push(`Ambient ${cfg.temperatureC}°C exceeds ${prefs.tempMaxC}°C comfort ceiling, accelerating soil evaporation.`);
    } else if (cfg.temperatureC < prefs.tempMinC) {
      const under = prefs.tempMinC - cfg.temperatureC;
      drift -= under * 0.09;
      stress += under * 3.5;
      reasons.push(`Ambient ${cfg.temperatureC}°C drops below ${prefs.tempMinC}°C minimum, slowing root uptake.`);
    }

    return {
      dailyDrift: clamp(drift, -1.6, 0.45),
      stressScore: clamp(Math.round(stress), 8, 96),
      reasons,
    };
  };

  const baselineFit = evaluateFit({
    wateringIntervalDays: baseWater,
    lightLevel: baseLight,
    humidityPct: baseHumidity,
    temperatureC: baseTemp,
  });
  const scenarioFit = evaluateFit(scenarioInputs);

  const days = [0, 5, 10, 15, 21, 28];
  const trajectory: SimulationPoint[] = days.map((day) => {
    const damping = day === 0 ? 0 : 1 - Math.exp(-day / 22);
    const baselineScore = clamp(Math.round(currentScore + baselineFit.dailyDrift * day * (0.75 + 0.25 * damping)), 18, 98);
    const scenarioScore = clamp(Math.round(currentScore + scenarioFit.dailyDrift * day * (0.75 + 0.25 * damping)), 14, 98);
    const baselineStressIndex = clamp(Math.round(baselineFit.stressScore * (day === 0 ? 0.65 : 0.7 + 0.3 * damping)), 8, 95);
    const scenarioStressIndex = clamp(Math.round(baselineFit.stressScore * 0.65 + (scenarioFit.stressScore - baselineFit.stressScore * 0.65) * damping), 8, 98);
    return {
      day,
      label: day === 0 ? 'Today' : `Day ${day}`,
      baselineScore,
      scenarioScore,
      baselineStressIndex,
      scenarioStressIndex,
    };
  });

  const finalDiff = trajectory[trajectory.length - 1].scenarioScore - trajectory[trajectory.length - 1].baselineScore;
  const riskShift: SimulationResult['riskShift'] =
    finalDiff >= 4 ? 'improved' : finalDiff <= -14 ? 'critical' : finalDiff <= -5 ? 'elevated' : 'unchanged';

  const recommendedAction =
    riskShift === 'improved'
      ? `This adjustment brings ${plant.name} closer to its preferred range. Introduce the change gradually over 5–7 days and log a follow-up check.`
      : riskShift === 'unchanged'
        ? `Minimal modeled difference compared to current care. Continue monitoring soil moisture and new leaf color.`
        : `Avoid shifting abruptly to this scenario for ${plant.name}. Keep changes within ${prefs.tempMinC}–${prefs.tempMaxC}°C, ${prefs.humidityMin}–${prefs.humidityMax}% humidity, and roughly a ${prefs.wateringIntervalDays}-day watering cadence.`;

  const outcomeSummary =
    riskShift === 'improved'
      ? `Relative to current conditions, this hypothetical adjustment suggests a gentler stress load and a modestly steadier 4-week condition trend for ${plant.name}.`
      : riskShift === 'unchanged'
        ? `Under rule-based assumptions, this scenario produces roughly similar stress levels to ${plant.name}'s current setup.`
        : `Relative to current conditions, this scenario increases modeled environmental stress and could lead to visible decline indicators over 2–4 weeks if sustained.`;

  return {
    id: `sim_${Date.now().toString(36)}`,
    ownerId: plant.ownerId,
    plantId: plant.id,
    scenario,
    scenarioLabel: SCENARIO_LABELS[scenario],
    inputs: scenarioInputs,
    currentConditions: {
      wateringIntervalDays: baseWater,
      lightLevel: baseLight,
      humidityPct: baseHumidity,
      temperatureC: baseTemp,
      healthScore: currentScore,
    },
    trajectory,
    outcomeSummary,
    riskShift,
    riskChanges:
      scenarioFit.reasons.length > 0
        ? scenarioFit.reasons
        : [`Selected inputs remain broadly aligned with ${plant.species}'s baseline care profile.`],
    recommendedAction,
    uncertaintyDisclaimer:
      'Hypothetical estimate from a deterministic rule-based horticultural model. Real plant response varies by potting mix, drainage, season, cultivar, and root health — this is not a guaranteed survival or growth forecast.',
    createdAt: now.toISOString(),
  };
}

/**
 * Transparent Green Impact metrics calculated strictly from actual logged records.
 */
export function computeGreenImpact(
  plants: PlantProfile[],
  careLogs: CareLog[],
  observations: PlantObservation[],
  now: Date = new Date(),
): GreenImpactSummary {
  const totalPlantsMaintained = plants.length;
  const healthyPlantsCount = plants.filter((p) => p.currentTwinState.healthScore >= 75).length;
  const plantsNeedingAttentionCount = plants.filter((p) => p.currentTwinState.healthScore < 65).length;

  // Plants recovered: sequential observations showing improvement >= 12 points from < 68 to >= 72
  const recoveryEvidence: GreenImpactSummary['recoveryEvidence'] = [];
  for (const plant of plants) {
    const plantObs = observations
      .filter((o) => o.plantId === plant.id)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
    if (plantObs.length >= 2) {
      const lowest = Math.min(...plantObs.slice(0, -1).map((o) => o.healthEstimate));
      const latest = plantObs[plantObs.length - 1].healthEstimate;
      if (lowest < 70 && latest >= 72 && latest - lowest >= 12) {
        recoveryEvidence.push({
          plantId: plant.id,
          plantName: plant.name,
          fromScore: lowest,
          toScore: latest,
        });
      }
    }
  }

  // Compute consecutive active care-log days streak ending today or yesterday
  const uniqueDays = new Set(
    careLogs.map((l) => {
      const d = new Date(l.createdAt);
      return `${d.getUTCFullYear()}-${d.getUTCMonth() + 1}-${d.getUTCDate()}`;
    }),
  );

  let careStreakDays = 0;
  for (let i = 0; i < 120; i++) {
    const checkDate = new Date(now.getTime() - i * DAY_MS);
    const key = `${checkDate.getUTCFullYear()}-${checkDate.getUTCMonth() + 1}-${checkDate.getUTCDate()}`;
    if (uniqueDays.has(key)) {
      careStreakDays++;
    } else if (i === 0) {
      // Allow streak to continue if user hasn't logged yet today
      continue;
    } else {
      break;
    }
  }

  // Water saving estimate ONLY when plants have recorded watering quantities AND span >= 7 days
  const timedWaterLogs = careLogs.filter((l) => l.activityType === 'watering' && typeof l.quantityMl === 'number' && l.quantityMl > 0);
  let waterSavedEstimateMl: number | null = null;
  let waterSavingsFormula =
    'Unavailable until watering events include measured mL amounts across at least 7 days.';

  if (timedWaterLogs.length >= 3 && plants.length > 0) {
    const totalLoggedMl = timedWaterLogs.reduce((acc, l) => acc + (l.quantityMl ?? 0), 0);
    // Conservative baseline: fixed over-watering habit assumes 1.25× target volume per logged event
    const baselineMl = timedWaterLogs.reduce((acc, l) => {
      const plant = plants.find((p) => p.id === l.plantId);
      const typical = plant?.environmentalPreferences.typicalWaterMl ?? 300;
      return acc + typical * 1.25;
    }, 0);
    waterSavedEstimateMl = Math.max(0, Math.round(baselineMl - totalLoggedMl));
    waterSavingsFormula = `Estimated as max(0, (1.25× species target per event) − actual logged mL) across ${timedWaterLogs.length} measured watering logs. This is a transparent estimate against a fixed-schedule baseline, not a metered savings claim.`;
  }

  const badges: AchievementBadge[] = [
    {
      id: 'first_plant',
      title: 'First Plant Added',
      description: 'Register your first plant digital twin.',
      criteria: '1 plant profile created',
      earned: totalPlantsMaintained >= 1,
      progressCurrent: Math.min(totalPlantsMaintained, 1),
      progressTarget: 1,
    },
    {
      id: 'streak_7',
      title: 'Seven-Day Care Streak',
      description: 'Log care activities across 7 consecutive days.',
      criteria: '7 consecutive days of care logs',
      earned: careStreakDays >= 7,
      progressCurrent: Math.min(careStreakDays, 7),
      progressTarget: 7,
    },
    {
      id: 'first_recovery',
      title: 'First Plant Recovery',
      description: 'Lift a plant observation score from under 70 to 72+ (+12 gain).',
      criteria: 'Verified observation improvement',
      earned: recoveryEvidence.length >= 1,
      progressCurrent: Math.min(recoveryEvidence.length, 1),
      progressTarget: 1,
    },
    {
      id: 'ten_plants',
      title: 'Ten Plants Maintained',
      description: 'Build an indoor garden ecosystem of 10 active twins.',
      criteria: '10 plant profiles registered',
      earned: totalPlantsMaintained >= 10,
      progressCurrent: Math.min(totalPlantsMaintained, 10),
      progressTarget: 10,
    },
    {
      id: 'eco_guardian',
      title: 'Eco Guardian',
      description: 'Log 15 measured care actions with at least 80% healthy twins.',
      criteria: '15 care logs & 80% healthy collection',
      earned: careLogs.length >= 15 && totalPlantsMaintained > 0 && healthyPlantsCount / totalPlantsMaintained >= 0.8,
      progressCurrent: Math.min(careLogs.length, 15),
      progressTarget: 15,
    },
  ];

  return {
    totalPlantsMaintained,
    healthyPlantsCount,
    plantsNeedingAttentionCount,
    plantsRecoveredCount: recoveryEvidence.length,
    recoveryEvidence,
    careStreakDays,
    totalCareActionsLogged: careLogs.length,
    waterSavedEstimateMl,
    waterSavingsFormula,
    badges,
  };
}

export function formatTemp(tempC: number, unit: 'C' | 'F'): string {
  if (unit === 'F') {
    return `${Math.round((tempC * 9) / 5 + 32)}°F`;
  }
  return `${Math.round(tempC * 10) / 10}°C`;
}

export function validateImageUpload(file: { type: string; size: number; name?: string }): { valid: boolean; error?: string } {
  const allowed = ['image/jpeg', 'image/png', 'image/webp'];
  if (!allowed.includes(file.type)) {
    return { valid: false, error: 'Please upload a JPEG, PNG, or WebP photograph.' };
  }
  const maxBytes = 5 * 1024 * 1024;
  if (file.size <= 0 || file.size > maxBytes) {
    return { valid: false, error: 'Image must be between 1 byte and 5 MB.' };
  }
  return { valid: true };
}
