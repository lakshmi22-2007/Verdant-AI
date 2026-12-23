import type {
  CareLog,
  ConversationThread,
  EnvironmentLog,
  GrowthJournalEntry,
  GuardianAlert,
  PlantObservation,
  PlantProfile,
  StructuredPlantAnalysis,
} from '../types/verdant';
import { computeExplainableHealthScore, DAY_MS, evaluateEnvironmentalRisks } from './botanicalEngine';

// Exact generated asset paths from Phase 1 generate_image batch
export const HERO_DIGITAL_TWIN_IMAGE = '/src/assets/images/hero_digital_twin_1798011195251.jpg';
export const PLANT_IMAGE_MONSTERA = '/src/assets/images/plant_monstera_1798011199037.jpg';
export const PLANT_IMAGE_POTHOS = '/src/assets/images/plant_pothos_1798011201347.jpg';
export const PLANT_IMAGE_FIDDLE = '/src/assets/images/plant_fiddle_1798011197797.jpg';
export const PLANT_IMAGE_SNAKE = '/src/assets/images/plant_snake_1798011198055.jpg';
export const PLANT_IMAGE_CALATHEA = '/src/assets/images/plant_calathea_1798011204163.jpg';

export const SPECIES_PRESETS: Array<{
  species: string;
  scientificName: string;
  imageUrl: string;
  preferences: PlantProfile['environmentalPreferences'];
}> = [
  {
    species: 'Monstera deliciosa',
    scientificName: 'Monstera deliciosa',
    imageUrl: PLANT_IMAGE_MONSTERA,
    preferences: {
      tempMinC: 18,
      tempMaxC: 29,
      humidityMin: 50,
      humidityMax: 75,
      lightPreference: 'bright_indirect',
      wateringIntervalDays: 7,
      typicalWaterMl: 450,
      soilMoistureMin: 30,
      soilMoistureMax: 65,
    },
  },
  {
    species: 'Golden Pothos (Money Plant)',
    scientificName: 'Epipremnum aureum',
    imageUrl: PLANT_IMAGE_POTHOS,
    preferences: {
      tempMinC: 16,
      tempMaxC: 29,
      humidityMin: 40,
      humidityMax: 70,
      lightPreference: 'medium_indirect',
      wateringIntervalDays: 8,
      typicalWaterMl: 300,
      soilMoistureMin: 28,
      soilMoistureMax: 60,
    },
  },
  {
    species: 'Fiddle Leaf Fig',
    scientificName: 'Ficus lyrata',
    imageUrl: PLANT_IMAGE_FIDDLE,
    preferences: {
      tempMinC: 18,
      tempMaxC: 26,
      humidityMin: 45,
      humidityMax: 70,
      lightPreference: 'bright_indirect',
      wateringIntervalDays: 7,
      typicalWaterMl: 500,
      soilMoistureMin: 35,
      soilMoistureMax: 62,
    },
  },
  {
    species: 'Snake Plant',
    scientificName: 'Dracaena trifasciata',
    imageUrl: PLANT_IMAGE_SNAKE,
    preferences: {
      tempMinC: 15,
      tempMaxC: 30,
      humidityMin: 30,
      humidityMax: 60,
      lightPreference: 'medium_indirect',
      wateringIntervalDays: 14,
      typicalWaterMl: 220,
      soilMoistureMin: 15,
      soilMoistureMax: 42,
    },
  },
  {
    species: 'Calathea orbifolia',
    scientificName: 'Goeppertia orbifolia',
    imageUrl: PLANT_IMAGE_CALATHEA,
    preferences: {
      tempMinC: 19,
      tempMaxC: 26,
      humidityMin: 55,
      humidityMax: 80,
      lightPreference: 'medium_indirect',
      wateringIntervalDays: 5,
      typicalWaterMl: 320,
      soilMoistureMin: 42,
      soilMoistureMax: 70,
    },
  },
];

export interface WorkspaceDataset {
  plants: PlantProfile[];
  observations: PlantObservation[];
  careLogs: CareLog[];
  environmentLogs: EnvironmentLog[];
  alerts: GuardianAlert[];
  journal: GrowthJournalEntry[];
  conversations: ConversationThread[];
}

export function buildDemoWorkspace(ownerId = 'demo-user'): WorkspaceDataset {
  const now = new Date();
  const isoDaysAgo = (days: number) => new Date(now.getTime() - days * DAY_MS).toISOString();

  const makeAnalysis = (
    plantName: string,
    scientificName: string,
    score: number,
    confidence: number,
    symptoms: string[],
    observations: string[],
    hypotheses: string[],
    actions: string[],
    watering: string,
    light: string,
    riskLevel: 'low' | 'moderate' | 'high',
  ): StructuredPlantAnalysis => ({
    plant_name: plantName,
    scientific_name: scientificName,
    possible_conditions: hypotheses.map((h) => ({
      label: h.split('—')[0].trim(),
      likelihood: riskLevel === 'low' ? 'low' : 'moderate',
      reasoning: h,
      evidence_type: 'hypothesis',
    })),
    visible_symptoms: symptoms,
    health_score: score,
    confidence,
    observations,
    hypotheses,
    uncertainty_notes:
      'Sample demonstration observation generated without a live camera upload. Visual symptoms alone cannot establish a definitive plant disease diagnosis.',
    follow_up_questions: [
      'Has the top 3 cm of potting mix felt dry or damp before your last watering?',
      'Is this plant near a heating vent, radiator, or unfiltered midday window?',
    ],
    recommended_actions: actions,
    watering_guidance: watering,
    light_guidance: light,
    risk_level: riskLevel,
    source_mode: 'demo_mode',
  });

  const plantsBase: Array<{
    id: string;
    name: string;
    speciesIdx: number;
    location: string;
    ageMonths: number;
    addedDaysAgo: number;
    notes: string;
  }> = [
    {
      id: 'twin_monstera_01',
      name: 'Atrium Monstera',
      speciesIdx: 0,
      location: 'South Living Room Corner',
      ageMonths: 22,
      addedDaysAgo: 94,
      notes: 'Potted in chunky aroid bark mix with terracotta saucer.',
    },
    {
      id: 'twin_pothos_02',
      name: 'Studio Money Plant',
      speciesIdx: 1,
      location: 'Study Floating Shelf',
      ageMonths: 14,
      addedDaysAgo: 76,
      notes: 'Trailing nicely along east bookshelf; strong lime variegation.',
    },
    {
      id: 'twin_fiddle_03',
      name: 'Window Fiddle Fig',
      speciesIdx: 2,
      location: 'Dining Bay Window',
      ageMonths: 18,
      addedDaysAgo: 62,
      notes: 'Rotated 90° every Sunday to maintain balanced canopy.',
    },
    {
      id: 'twin_snake_04',
      name: 'Entryway Snake Plant',
      speciesIdx: 3,
      location: 'Hallway Console',
      ageMonths: 28,
      addedDaysAgo: 120,
      notes: 'Low-maintenance succulent; coarse sandy mix.',
    },
    {
      id: 'twin_calathea_05',
      name: 'Conservatory Calathea',
      speciesIdx: 4,
      location: 'East Reading Nook',
      ageMonths: 11,
      addedDaysAgo: 48,
      notes: 'Sensitive to tap-water minerals and dry indoor air.',
    },
  ];

  const observations: PlantObservation[] = [
    // Monstera (thriving, steady climb)
    {
      id: 'obs_m_1',
      ownerId,
      plantId: 'twin_monstera_01',
      imageUrl: PLANT_IMAGE_MONSTERA,
      visibleSymptoms: [],
      observations: ['Balanced leaf spacing', 'Deep emerald chlorophyll tone', 'Two emerging unfurling sheaths'],
      hypotheses: ['Well-adapted light intake — fenestrations developing evenly on newer leaves.'],
      uncertaintyNotes: 'Demo observation baseline.',
      aiAnalysis: makeAnalysis(
        'Atrium Monstera',
        'Monstera deliciosa',
        83,
        0.88,
        [],
        ['Deep green fenestrated foliage', 'Upright turgid petioles'],
        ['Healthy vigor — steady moisture and bright indirect light match species targets.'],
        ['Continue rotating weekly', 'Wipe leaf dust with damp cloth monthly'],
        'Water when top 4 cm of aroid mix feels dry (~every 7 days).',
        'Keep 1–2 meters from a bright south or east window.',
        'low',
      ),
      healthEstimate: 83,
      confidence: 0.88,
      riskLevel: 'low',
      source: 'demo_mode',
      createdAt: isoDaysAgo(21),
    },
    {
      id: 'obs_m_2',
      ownerId,
      plantId: 'twin_monstera_01',
      imageUrl: PLANT_IMAGE_MONSTERA,
      visibleSymptoms: [],
      observations: ['Glossy fenestrated blades', 'No chlorotic halos or edge necrosis', 'Firm stem base'],
      hypotheses: ['Sustained active growth — current hydration rhythm supports turgor.'],
      uncertaintyNotes: 'Visual check cannot inspect root ball depth.',
      aiAnalysis: makeAnalysis(
        'Atrium Monstera',
        'Monstera deliciosa',
        91,
        0.91,
        [],
        ['Glossy fenestrated blades', 'No visible discoloration or webbing'],
        ['Optimal indoor equilibrium — light and moisture cadence look aligned.'],
        ['Maintain current watering rhythm', 'Consider diluted organic feed next month'],
        'Target ~450 mL every 7 days, allowing excess to drain.',
        'Bright indirect daylight 6–8 hours.',
        'low',
      ),
      healthEstimate: 91,
      confidence: 0.91,
      riskLevel: 'low',
      source: 'demo_mode',
      createdAt: isoDaysAgo(2),
    },
    // Pothos (recovered from 62 -> 86!)
    {
      id: 'obs_p_1',
      ownerId,
      plantId: 'twin_pothos_02',
      imageUrl: PLANT_IMAGE_POTHOS,
      visibleSymptoms: ['Mild drooping tips', 'Slight yellowing on two older basal leaves'],
      observations: ['Lower petioles softened', 'Reduced gloss on outer vines'],
      hypotheses: ['Early dehydration stress — trailing vines showed turgor loss after a 13-day gap.'],
      uncertaintyNotes: 'Check soil moisture directly to rule out compacted root zones.',
      aiAnalysis: makeAnalysis(
        'Studio Money Plant',
        'Epipremnum aureum',
        62,
        0.84,
        ['Mild drooping tips', 'Slight yellowing on two older basal leaves'],
        ['Lower petioles softened', 'Older leaf margins turning pale gold'],
        ['Water stress hypothesis — long dry gap between waterings.'],
        ['Deeply hydrate soil until runoff appears', 'Prune spent yellow basal leaves'],
        'Resume ~300 mL every 7–8 days once top 3 cm dries.',
        'Medium to bright indirect light preserves variegation.',
        'moderate',
      ),
      healthEstimate: 62,
      confidence: 0.84,
      riskLevel: 'moderate',
      source: 'demo_mode',
      createdAt: isoDaysAgo(26),
    },
    {
      id: 'obs_p_2',
      ownerId,
      plantId: 'twin_pothos_02',
      imageUrl: PLANT_IMAGE_POTHOS,
      visibleSymptoms: [],
      observations: ['Heart-shaped leaves lifted and firm', 'Consistent lime-gold variegation', 'Fresh trailing node emerging'],
      hypotheses: ['Recovery response — consistent hydration restored turgor across main vines.'],
      uncertaintyNotes: 'Demo sample observation.',
      aiAnalysis: makeAnalysis(
        'Studio Money Plant',
        'Epipremnum aureum',
        86,
        0.9,
        [],
        ['Leaves lifted with crisp variegation', 'New apical growth visible'],
        ['Healthy recovery — hydration cadence is back on target.'],
        ['Keep weekly topsoil check', 'Trim overly long runners in spring if propagation is desired'],
        'Water ~300 mL every 8 days or when leaves feel slightly papery.',
        'Medium-bright indirect east light.',
        'low',
      ),
      healthEstimate: 86,
      confidence: 0.9,
      riskLevel: 'low',
      source: 'demo_mode',
      createdAt: isoDaysAgo(3),
    },
    // Fiddle Leaf Fig (attention needed — overdue watering & slight spot risk)
    {
      id: 'obs_f_1',
      ownerId,
      plantId: 'twin_fiddle_03',
      imageUrl: PLANT_IMAGE_FIDDLE,
      visibleSymptoms: ['Lower leaf droop'],
      observations: ['Tall upright central leader', 'Mild downward tilt on lower pair'],
      hypotheses: ['Uneven moisture or rotation delay — lower canopy leaning toward window.'],
      uncertaintyNotes: 'Single-angle photo hides stem backside.',
      aiAnalysis: makeAnalysis(
        'Window Fiddle Fig',
        'Ficus lyrata',
        72,
        0.82,
        ['Lower leaf droop'],
        ['Minor droop in oldest lower leaf pair', 'Upper canopy firm and veined'],
        ['Mild moisture fluctuation hypothesis — Ficus reacts quickly to schedule drift.'],
        ['Rotate pot 90°', 'Check soil depth moisture before next watering'],
        'Consistent ~500 mL every 7 days without soggy saucers.',
        'Bright filtered south-west light.',
        'moderate',
      ),
      healthEstimate: 72,
      confidence: 0.82,
      riskLevel: 'moderate',
      source: 'demo_mode',
      createdAt: isoDaysAgo(5),
    },
    // Snake Plant (very healthy)
    {
      id: 'obs_s_1',
      ownerId,
      plantId: 'twin_snake_04',
      imageUrl: PLANT_IMAGE_SNAKE,
      visibleSymptoms: [],
      observations: ['Rigid upright blades', 'Sharp yellow-chartreuse margins', 'No basal softening'],
      hypotheses: ['Low-stress equilibrium — minimal watering suits succulent root system.'],
      uncertaintyNotes: 'Demo sample observation.',
      aiAnalysis: makeAnalysis(
        'Entryway Snake Plant',
        'Dracaena trifasciata',
        92,
        0.92,
        [],
        ['Firm upright foliage', 'Clean variegation lines'],
        ['Thriving in low-water schedule.'],
        ['Continue dry-out cycle between waterings'],
        'Water sparingly (~220 mL) every 14 days.',
        'Tolerates low to bright indirect light.',
        'low',
      ),
      healthEstimate: 92,
      confidence: 0.92,
      riskLevel: 'low',
      source: 'demo_mode',
      createdAt: isoDaysAgo(4),
    },
    // Calathea (attention needed — repeated crispy brown margins)
    {
      id: 'obs_c_1',
      ownerId,
      plantId: 'twin_calathea_05',
      imageUrl: PLANT_IMAGE_CALATHEA,
      visibleSymptoms: ['Crispy tan leaf margin on outer frond'],
      observations: ['Striped central lamina intact', 'Outer left leaf shows dry brown rim'],
      hypotheses: ['Low ambient humidity or mineral buildup — Calathea margins desiccate quickly below 50% RH.'],
      uncertaintyNotes: 'Visual leaf edging cannot confirm tap-water fluoride vs humidity alone.',
      aiAnalysis: makeAnalysis(
        'Conservatory Calathea',
        'Goeppertia orbifolia',
        61,
        0.85,
        ['Crispy tan leaf margin on outer frond'],
        ['Distinct pale tan crisping along left leaf edge', 'Inner upright roll emerging'],
        ['Low humidity hypothesis — indoor air below 50% RH dries thin margins.', 'Water mineral sensitivity hypothesis — tap water salts accumulate at tips.'],
        ['Raise room humidity to 55–70%', 'Switch to filtered or rainwater', 'Check soil stays evenly lightly damp'],
        'Water ~320 mL every 5 days with filtered water; avoid soggy bottom.',
        'Soft medium indirect light only.',
        'moderate',
      ),
      healthEstimate: 61,
      confidence: 0.85,
      riskLevel: 'moderate',
      source: 'demo_mode',
      createdAt: isoDaysAgo(10),
    },
    {
      id: 'obs_c_2',
      ownerId,
      plantId: 'twin_calathea_05',
      imageUrl: PLANT_IMAGE_CALATHEA,
      visibleSymptoms: ['Crispy tan leaf margin persisting', 'Minor outer margin yellowing'],
      observations: ['Dry margin slightly expanded along lower left blade', 'Center leaf still uncurling nicely'],
      hypotheses: ['Persistent dry-air stress — low humidity reading continues to affect mature edges.'],
      uncertaintyNotes: 'Demo sample observation; inspect underside for spider mites during weekly wipe.',
      aiAnalysis: makeAnalysis(
        'Conservatory Calathea',
        'Goeppertia orbifolia',
        56,
        0.86,
        ['Crispy tan leaf margin persisting', 'Minor outer margin yellowing'],
        ['Dry tan edge remains visible on lower outer leaf', 'New central shoot indicates live roots'],
        ['Chronic low humidity hypothesis — ambient RH below species minimum.'],
        ['Place near cool-mist humidifier', 'Keep soil lightly moist with rainwater', 'Trim dead tan strip only if cosmetic'],
        'Keep slightly damp with filtered water every 5 days.',
        'Medium indirect eastern exposure.',
        'high',
      ),
      healthEstimate: 56,
      confidence: 0.86,
      riskLevel: 'high',
      source: 'demo_mode',
      createdAt: isoDaysAgo(1),
    },
  ];

  const careLogs: CareLog[] = [
    { id: 'cl_1', ownerId, plantId: 'twin_monstera_01', activityType: 'watering', notes: 'Thorough soak with lukewarm water', quantityMl: 410, createdAt: isoDaysAgo(2) },
    { id: 'cl_2', ownerId, plantId: 'twin_monstera_01', activityType: 'inspection', notes: 'Leaf wipe + new fenestration noted', createdAt: isoDaysAgo(5) },
    { id: 'cl_3', ownerId, plantId: 'twin_monstera_01', activityType: 'watering', notes: 'Standard cadence watering', quantityMl: 430, createdAt: isoDaysAgo(9) },
    { id: 'cl_4', ownerId, plantId: 'twin_pothos_02', activityType: 'watering', notes: 'Soil 3 cm dry; watered evenly', quantityMl: 270, createdAt: isoDaysAgo(1) },
    { id: 'cl_5', ownerId, plantId: 'twin_pothos_02', activityType: 'pruning', notes: 'Removed 2 yellowed basal leaves', createdAt: isoDaysAgo(14) },
    { id: 'cl_6', ownerId, plantId: 'twin_pothos_02', activityType: 'watering', notes: 'Measured soak after pruning', quantityMl: 280, createdAt: isoDaysAgo(8) },
    { id: 'cl_7', ownerId, plantId: 'twin_fiddle_03', activityType: 'watering', notes: 'Last logged watering before travel week', quantityMl: 460, createdAt: isoDaysAgo(10) },
    { id: 'cl_8', ownerId, plantId: 'twin_snake_04', activityType: 'watering', notes: 'Light soak around perimeter', quantityMl: 195, createdAt: isoDaysAgo(6) },
    { id: 'cl_9', ownerId, plantId: 'twin_calathea_05', activityType: 'misting', notes: 'Light ambient humidity boost', createdAt: isoDaysAgo(0) },
    { id: 'cl_10', ownerId, plantId: 'twin_calathea_05', activityType: 'watering', notes: 'Filtered water; topsoil damp', quantityMl: 290, createdAt: isoDaysAgo(3) },
    { id: 'cl_11', ownerId, plantId: 'twin_calathea_05', activityType: 'watering', notes: 'Filtered water', quantityMl: 300, createdAt: isoDaysAgo(8) },
    { id: 'cl_12', ownerId, plantId: 'twin_monstera_01', activityType: 'fertilizing', notes: 'Half-strength organic liquid feed', createdAt: isoDaysAgo(4) },
    { id: 'cl_13', ownerId, plantId: 'twin_pothos_02', activityType: 'inspection', notes: 'Turgor fully recovered on lower stems', createdAt: isoDaysAgo(3) },
  ];

  const environmentLogs: EnvironmentLog[] = [
    { id: 'env_m_1', ownerId, plantId: 'twin_monstera_01', temperatureC: 22.5, humidityPct: 58, soilMoisturePct: 48, lightLevel: 'bright_indirect', locationLabel: 'South Living Room', source: 'sensor', createdAt: isoDaysAgo(0) },
    { id: 'env_p_1', ownerId, plantId: 'twin_pothos_02', temperatureC: 21.8, humidityPct: 52, soilMoisturePct: 44, lightLevel: 'medium_indirect', locationLabel: 'Study Shelf', source: 'user_input', createdAt: isoDaysAgo(1) },
    { id: 'env_f_1', ownerId, plantId: 'twin_fiddle_03', temperatureC: 23.2, humidityPct: 47, soilMoisturePct: 26, lightLevel: 'bright_indirect', locationLabel: 'Dining Bay', source: 'user_input', createdAt: isoDaysAgo(1) },
    { id: 'env_s_1', ownerId, plantId: 'twin_snake_04', temperatureC: 21.0, humidityPct: 44, soilMoisturePct: 24, lightLevel: 'medium_indirect', locationLabel: 'Hallway Console', source: 'user_input', createdAt: isoDaysAgo(2) },
    { id: 'env_c_1', ownerId, plantId: 'twin_calathea_05', temperatureC: 24.4, humidityPct: 36, soilMoisturePct: 48, lightLevel: 'medium_indirect', locationLabel: 'East Reading Nook', source: 'user_input', createdAt: isoDaysAgo(0) },
  ];

  const plants: PlantProfile[] = plantsBase.map((item) => {
    const preset = SPECIES_PRESETS[item.speciesIdx];
    const plantObs = observations.filter((o) => o.plantId === item.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const plantCare = careLogs.filter((c) => c.plantId === item.id).sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const plantEnv = environmentLogs.find((e) => e.plantId === item.id) ?? null;

    const scoreRes = computeExplainableHealthScore({
      preferences: preset.preferences,
      latestObservation: plantObs[0] ?? null,
      recentObservations: plantObs,
      latestEnvironment: plantEnv,
      careLogs: plantCare,
      now,
    });

    const lastWater = plantCare.find((c) => c.activityType === 'watering')?.createdAt ?? null;
    const riskLevel = scoreRes.score >= 78 ? 'low' : scoreRes.score >= 58 ? 'moderate' : 'high';

    return {
      id: item.id,
      ownerId,
      name: item.name,
      species: preset.species,
      scientificName: preset.scientificName,
      imageUrl: preset.imageUrl,
      dateAdded: isoDaysAgo(item.addedDaysAgo),
      location: item.location,
      estimatedAgeMonths: item.ageMonths,
      notes: item.notes,
      environmentalPreferences: preset.preferences,
      currentTwinState: {
        healthScore: scoreRes.score,
        status: scoreRes.status,
        confidence: scoreRes.confidence,
        riskLevel,
        lastObservationAt: plantObs[0]?.createdAt ?? null,
        lastWateredAt: lastWater,
        lastHealthUpdatedAt: scoreRes.computedAt,
        dominantSymptoms: plantObs[0]?.visibleSymptoms ?? [],
        activeRecommendations: plantObs[0]?.aiAnalysis.recommended_actions ?? [],
        uncertaintyNote: scoreRes.uncertaintyNote,
        scoreBreakdown: scoreRes.factors,
        dataOrigin: 'demo_seed',
      },
      createdAt: isoDaysAgo(item.addedDaysAgo),
      updatedAt: now.toISOString(),
      isDemo: true,
    };
  });

  const alerts: GuardianAlert[] = [];
  plants.forEach((plant) => {
    const plantEnv = environmentLogs.find((e) => e.plantId === plant.id) ?? null;
    const plantCare = careLogs.filter((c) => c.plantId === plant.id);
    const plantObs = observations.filter((o) => o.plantId === plant.id);
    const computed = evaluateEnvironmentalRisks(plant, plantEnv, plantCare, plantObs, now);
    computed.forEach((a, idx) => {
      alerts.push({
        ...a,
        id: `alert_${plant.id}_${idx}`,
      });
    });
  });

  const journal: GrowthJournalEntry[] = [
    {
      id: 'jr_1',
      ownerId,
      plantId: 'twin_monstera_01',
      imageUrl: PLANT_IMAGE_MONSTERA,
      notes: 'Sixth fenestrated leaf fully unfurled after adding chunky bark mix and moving 40 cm closer to the bright south window.',
      activityType: 'milestone',
      leafCountEstimate: 11,
      heightCm: 84,
      createdAt: isoDaysAgo(2),
    },
    {
      id: 'jr_2',
      ownerId,
      plantId: 'twin_pothos_02',
      imageUrl: PLANT_IMAGE_POTHOS,
      notes: 'Noticeable rebound across outer vines after resuming regular 8-day watering rhythm.',
      activityType: 'observation',
      leafCountEstimate: 42,
      heightCm: 36,
      createdAt: isoDaysAgo(3),
    },
    {
      id: 'jr_3',
      ownerId,
      plantId: 'twin_calathea_05',
      imageUrl: PLANT_IMAGE_CALATHEA,
      notes: 'Switched to filtered rainwater and misted surrounding air. Lower-left dry rim remains visible—tracking spread.',
      activityType: 'observation',
      leafCountEstimate: 14,
      heightCm: 41,
      createdAt: isoDaysAgo(1),
    },
    {
      id: 'jr_4',
      ownerId,
      plantId: 'twin_pothos_02',
      imageUrl: PLANT_IMAGE_POTHOS,
      notes: 'Initial baseline snapshot showing softer lower stems before hydration correction.',
      activityType: 'observation',
      leafCountEstimate: 38,
      heightCm: 33,
      createdAt: isoDaysAgo(26),
    },
  ];

  const conversations: ConversationThread[] = [
    {
      id: 'conv_demo_1',
      ownerId,
      plantId: 'twin_calathea_05',
      title: 'Calathea leaf margin care',
      messages: [
        {
          id: 'm_1',
          role: 'user',
          content: 'Why is the edge of my Calathea leaf turning crispy and tan?',
          plantId: 'twin_calathea_05',
          createdAt: isoDaysAgo(1),
        },
        {
          id: 'm_2',
          role: 'assistant',
          content:
            'Based on **Conservatory Calathea**’s profile, the room humidity was last recorded at **36%**, which is 19 points below its preferred **55–80%** range. Repeated crispy tan margins most commonly indicate dry ambient air, tap-water mineral buildup, or slight edge desiccation.\n\n**Recommended next steps:**\n1. Raise nearby humidity with a cool-mist humidifier or grouped tray.\n2. Continue using filtered or rainwater for your 5-day watering schedule.\n3. Check the leaf underside once a week to rule out fine webbing from spider mites.\n\n*Note: This guidance is derived from your plant’s recorded twin data and is not a definitive disease diagnosis.*',
          plantId: 'twin_calathea_05',
          contextUsed: ['Room humidity: 36%', 'Target: 55–80% RH', '2 recent observations with crispy margin'],
          mode: 'demo_mode',
          createdAt: isoDaysAgo(1),
        },
      ],
      updatedAt: isoDaysAgo(1),
    },
  ];

  return {
    plants,
    observations,
    careLogs,
    environmentLogs,
    alerts,
    journal,
    conversations,
  };
}
