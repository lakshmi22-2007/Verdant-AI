import express from 'express';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { GoogleGenAI } from '@google/genai';
import { z } from 'zod';
import { createServer as createViteServer } from 'vite';
import {
  evaluateEnvironmentalRisks,
  simulateScenario,
} from './src/lib/botanicalEngine';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

// Trust reverse proxy headers cleanly for rate limiting in hosted containers
app.set('trust proxy', 1);

// Basic security headers (no X-Frame-Options to remain compatible with preview iframe)
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
  next();
});

// Strict CORS allowlist matching same-origin / APP_URL
app.use((req, res, next) => {
  const origin = req.headers.origin;
  const appUrl = process.env.APP_URL;
  if (origin && (origin === appUrl || origin.endsWith('.run.app') || origin.startsWith('http://localhost:') || origin.startsWith('http://127.0.0.1:'))) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization,X-Requested-With');
  }
  if (req.method === 'OPTIONS') {
    res.sendStatus(204);
    return;
  }
  next();
});

app.use(express.json({ limit: '8mb' }));

// Rate limiting on expensive AI & external API routes
const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Too many AI requests. Please wait a minute and try again.' },
});

const weatherLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: 'Rate limit exceeded for weather lookups.' },
});

// Shared Gemini client utility (server-only)
function getGeminiClient(): GoogleGenAI | null {
  const key = process.env.GEMINI_API_KEY?.trim();
  if (!key) return null;
  return new GoogleGenAI({
    apiKey: key,
    httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
  });
}

// Validate real base64 image MIME + magic bytes
function parseAndValidateImageDataUrl(dataUrl: string): { mimeType: 'image/jpeg' | 'image/png' | 'image/webp'; base64Data: string } | null {
  const match = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl.trim());
  if (!match) return null;
  const mimeType = match[1] as 'image/jpeg' | 'image/png' | 'image/webp';
  const base64Data = match[2];
  // Max ~5MB decoded
  const approxBytes = Math.floor((base64Data.length * 3) / 4);
  if (approxBytes <= 0 || approxBytes > 5 * 1024 * 1024) return null;

  const header = Buffer.from(base64Data.slice(0, 24), 'base64');
  const isJpeg = header[0] === 0xff && header[1] === 0xd8 && header[2] === 0xff;
  const isPng = header[0] === 0x89 && header[1] === 0x50 && header[2] === 0x4e && header[3] === 0x47;
  const isWebp =
    header.subarray(0, 4).toString('ascii') === 'RIFF' &&
    header.subarray(8, 12).toString('ascii') === 'WEBP';

  if (
    (mimeType === 'image/jpeg' && !isJpeg) ||
    (mimeType === 'image/png' && !isPng) ||
    (mimeType === 'image/webp' && !isWebp)
  ) {
    return null;
  }

  return { mimeType, base64Data };
}

// --- Health & config availability ---
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'verdant-ai' });
});

app.get('/api/config/status', (_req, res) => {
  const hasFirebaseConfig = fs.existsSync(path.resolve(process.cwd(), 'firebase-applet-config.json'));
  res.json({
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY?.trim()),
    plantNetConfigured: Boolean(process.env.PLANTNET_API_KEY?.trim()),
    openWeatherConfigured: Boolean(process.env.OPENWEATHER_API_KEY?.trim()),
    firebaseConfigured: hasFirebaseConfig,
  });
});

// --- PlantNet species identification proxy ---
const identifySchema = z.object({
  imageDataUrl: z.string().min(40).max(7_500_000),
});

app.post('/api/scanner/identify', aiLimiter, async (req, res) => {
  const parsed = identifySchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid image payload.' });
    return;
  }

  const img = parseAndValidateImageDataUrl(parsed.data.imageDataUrl);
  if (!img) {
    res.status(400).json({ error: 'Image must be a valid JPEG, PNG, or WebP under 5 MB.' });
    return;
  }

  const apiKey = process.env.PLANTNET_API_KEY?.trim();
  if (!apiKey) {
    res.json({
      configured: false,
      mode: 'unconfigured',
      matches: [],
      message: 'PlantNet API key is not configured. Species identification will be estimated by Gemini Vision instead.',
    });
    return;
  }

  try {
    const buffer = Buffer.from(img.base64Data, 'base64');
    const form = new FormData();
    const ext = img.mimeType === 'image/png' ? 'png' : img.mimeType === 'image/webp' ? 'webp' : 'jpg';
    form.append('images', new Blob([buffer], { type: img.mimeType }), `plant.${ext}`);
    form.append('organs', 'leaf');

    const url = new URL('https://my-api.plantnet.org/v2/identify/all');
    url.searchParams.set('api-key', apiKey);
    url.searchParams.set('include-related-images', 'false');

    const response = await fetch(url.toString(), { method: 'POST', body: form });
    if (!response.ok) {
      const errText = await response.text();
      res.status(502).json({ error: `PlantNet lookup failed (${response.status}): ${errText.slice(0, 160)}` });
      return;
    }

    const data = (await response.json()) as {
      results?: Array<{
        score?: number;
        species?: {
          scientificNameWithoutAuthor?: string;
          commonNames?: string[];
          family?: { scientificNameWithoutAuthor?: string };
        };
      }>;
    };

    const matches = (data.results ?? []).slice(0, 3).map((r) => ({
      scientificName: r.species?.scientificNameWithoutAuthor ?? 'Unknown species',
      commonName: r.species?.commonNames?.[0] ?? r.species?.scientificNameWithoutAuthor ?? 'Unknown plant',
      family: r.species?.family?.scientificNameWithoutAuthor ?? '',
      confidence: Number((r.score ?? 0).toFixed(3)),
    }));

    res.json({ configured: true, mode: 'live_plantnet', matches });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'PlantNet identification error.' });
  }
});

// --- Gemini Vision structured plant scanner ---
const analyzeSchema = z.object({
  imageDataUrl: z.string().min(40).max(7_500_000),
  plantNameHint: z.string().max(120).optional(),
  scientificNameHint: z.string().max(120).optional(),
  userNotes: z.string().max(800).optional(),
  previousSymptoms: z.array(z.string().max(160)).max(8).optional(),
});

app.post('/api/scanner/analyze', aiLimiter, async (req, res) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Invalid analysis request payload.' });
    return;
  }

  const img = parseAndValidateImageDataUrl(parsed.data.imageDataUrl);
  if (!img) {
    res.status(400).json({ error: 'Image must be a valid JPEG, PNG, or WebP under 5 MB.' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'GEMINI_UNCONFIGURED',
    });
    return;
  }

  try {
    const contextLines = [
      parsed.data.plantNameHint ? `Species hint: ${parsed.data.plantNameHint}` : null,
      parsed.data.scientificNameHint ? `Scientific name hint: ${parsed.data.scientificNameHint}` : null,
      parsed.data.userNotes ? `Grower notes: ${parsed.data.userNotes}` : null,
      parsed.data.previousSymptoms?.length
        ? `Previous logged visible symptoms: ${parsed.data.previousSymptoms.join('; ')}`
        : null,
    ].filter(Boolean);

    const prompt = [
      'Analyze this plant photograph as an objective botanical vision assistant.',
      'Rules:',
      '- Strictly distinguish directly visible observations (color, posture, margins, spots, turgor) from hypotheses (possible causes).',
      '- Never claim a definitive disease diagnosis from a photograph alone.',
      '- Explain uncertainty clearly (lighting, angle, hidden roots/soil, unconfirmed watering).',
      '- Ask 1–3 concise follow-up questions if information is missing.',
      '- Give practical, safe, actionable next steps.',
      '- If the image does not clearly contain a plant, note that in uncertainty_notes and set confidence below 0.3.',
      contextLines.length ? `\nContext:\n${contextLines.join('\n')}` : '',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are VERDANT AI botanical vision engine. Respond strictly with valid JSON matching the requested schema. Be precise, calm, and transparent about uncertainty.',
      input: [
        { type: 'image', mime_type: img.mimeType, data: img.base64Data },
        { type: 'text', text: prompt },
      ],
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: {
          type: 'object',
          properties: {
            plant_name: { type: 'string' },
            scientific_name: { type: 'string' },
            possible_conditions: {
              type: 'array',
              items: {
                type: 'object',
                properties: {
                  label: { type: 'string' },
                  likelihood: { type: 'string', enum: ['low', 'moderate', 'high'] },
                  reasoning: { type: 'string' },
                  evidence_type: { type: 'string', enum: ['hypothesis'] },
                },
                required: ['label', 'likelihood', 'reasoning', 'evidence_type'],
              },
            },
            visible_symptoms: { type: 'array', items: { type: 'string' } },
            health_score: { type: 'integer' },
            confidence: { type: 'number' },
            observations: { type: 'array', items: { type: 'string' } },
            hypotheses: { type: 'array', items: { type: 'string' } },
            uncertainty_notes: { type: 'string' },
            follow_up_questions: { type: 'array', items: { type: 'string' } },
            recommended_actions: { type: 'array', items: { type: 'string' } },
            watering_guidance: { type: 'string' },
            light_guidance: { type: 'string' },
            risk_level: { type: 'string', enum: ['low', 'moderate', 'high'] },
          },
          required: [
            'plant_name',
            'scientific_name',
            'possible_conditions',
            'visible_symptoms',
            'health_score',
            'confidence',
            'observations',
            'hypotheses',
            'uncertainty_notes',
            'follow_up_questions',
            'recommended_actions',
            'watering_guidance',
            'light_guidance',
            'risk_level',
          ],
        },
      },
    });

    const raw = interaction.output_text?.trim();
    if (!raw) {
      res.status(502).json({ error: 'Gemini returned an empty response.' });
      return;
    }

    const result = JSON.parse(raw);
    const boundedScore = Math.max(10, Math.min(100, Math.round(Number(result.health_score) || 70)));
    const boundedConf = Math.max(0.1, Math.min(0.98, Number(result.confidence) || 0.72));

    res.json({
      ...result,
      health_score: boundedScore,
      confidence: Number(boundedConf.toFixed(2)),
      source_mode: parsed.data.scientificNameHint ? 'live_gemini_plus_plantnet' : 'live_gemini',
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Failed to analyze image with Gemini.';
    res.status(502).json({ error: message });
  }
});

// --- Scoped Plant AI Care Copilot ---
const copilotSchema = z.object({
  question: z.string().min(2).max(1200),
  history: z
    .array(
      z.object({
        role: z.enum(['user', 'assistant']),
        content: z.string().max(2500),
      }),
    )
    .max(12)
    .optional(),
  plantContext: z
    .object({
      name: z.string().max(120),
      species: z.string().max(120),
      scientificName: z.string().max(120),
      location: z.string().max(160),
      healthScore: z.number().min(0).max(100),
      confidence: z.number().min(0).max(1),
      wateringIntervalDays: z.number().min(1).max(60),
      humidityMin: z.number().min(0).max(100),
      humidityMax: z.number().min(0).max(100),
      tempMinC: z.number().min(-10).max(50),
      tempMaxC: z.number().min(-10).max(60),
      lightPreference: z.string().max(60),
      lastWateredAt: z.string().max(60).nullable(),
      recentSymptoms: z.array(z.string().max(160)).max(6),
      recentObservations: z.array(z.string().max(240)).max(4),
      latestEnvSummary: z.string().max(260).nullable(),
    })
    .nullable()
    .optional(),
});

app.post('/api/copilot/chat', aiLimiter, async (req, res) => {
  const parsed = copilotSchema.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: 'Please enter a valid question (2–1200 characters).' });
    return;
  }

  const ai = getGeminiClient();
  if (!ai) {
    res.status(503).json({
      error: 'GEMINI_API_KEY is not configured on the server.',
      code: 'GEMINI_UNCONFIGURED',
    });
    return;
  }

  try {
    const ctx = parsed.data.plantContext;
    const contextBlock = ctx
      ? [
          `Selected plant twin: ${ctx.name} (${ctx.species} / ${ctx.scientificName})`,
          `Location: ${ctx.location}`,
          `Estimated health score: ${ctx.healthScore}/100 (confidence ${Math.round(ctx.confidence * 100)}%)`,
          `Care targets: water every ${ctx.wateringIntervalDays}d, humidity ${ctx.humidityMin}–${ctx.humidityMax}%, temp ${ctx.tempMinC}–${ctx.tempMaxC}°C, light: ${ctx.lightPreference}`,
          `Last watered: ${ctx.lastWateredAt ?? 'Not logged yet'}`,
          `Latest environment reading: ${ctx.latestEnvSummary ?? 'None logged'}`,
          ctx.recentSymptoms.length ? `Visible symptoms: ${ctx.recentSymptoms.join('; ')}` : 'Visible symptoms: None flagged',
          ctx.recentObservations.length ? `Recent observations: ${ctx.recentObservations.join(' | ')}` : '',
        ]
          .filter(Boolean)
          .join('\n')
      : 'No specific plant selected; provide general evidence-based indoor horticulture guidance.';

    const historyText = (parsed.data.history ?? [])
      .slice(-8)
      .map((m) => `${m.role === 'user' ? 'User' : 'Assistant'}: ${m.content}`)
      .join('\n\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction:
        'You are the VERDANT AI Plant Care Copilot. Give calm, practical, concise horticultural advice tailored ONLY to the provided plant profile context. Clearly distinguish confirmed observations from hypotheses, never claim definitive disease diagnoses, and explicitly note when soil moisture or other measurements are missing.',
      input: [
        contextBlock,
        historyText ? `\nRecent conversation:\n${historyText}` : '',
        `\nUser question: ${parsed.data.question}`,
      ]
        .filter(Boolean)
        .join('\n'),
      generation_config: { thinking_level: 'low' },
      store: false,
    });

    const answer = interaction.output_text?.trim();
    if (!answer) {
      res.status(502).json({ error: 'Assistant returned an empty response.' });
      return;
    }

    res.json({
      answer,
      mode: 'live_gemini',
      contextUsed: ctx
        ? [
            `Twin: ${ctx.name} (${ctx.healthScore}/100)`,
            `Target water: ${ctx.wateringIntervalDays}d`,
            ctx.latestEnvSummary ?? 'No env log yet',
          ]
        : ['General indoor horticulture mode'],
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Copilot request failed.' });
  }
});

// --- OpenWeather lookup proxy (strict input validation, prevents SSRF) ---
app.get('/api/weather', weatherLimiter, async (req, res) => {
  const cityRaw = typeof req.query.city === 'string' ? req.query.city.trim() : '';
  if (!cityRaw || cityRaw.length > 80 || !/^[a-zA-Z0-9\s,.'\-]+$/.test(cityRaw)) {
    res.status(400).json({ error: 'Please enter a valid city name (letters, spaces, commas).' });
    return;
  }

  const apiKey = process.env.OPENWEATHER_API_KEY?.trim();
  if (!apiKey) {
    res.json({
      configured: false,
      source: 'unconfigured',
      message: 'OPENWEATHER_API_KEY is not configured. Enter indoor temperature and humidity manually below.',
    });
    return;
  }

  try {
    const url = new URL('https://api.openweathermap.org/data/2.5/weather');
    url.searchParams.set('q', cityRaw);
    url.searchParams.set('units', 'metric');
    url.searchParams.set('appid', apiKey);

    const response = await fetch(url.toString());
    if (!response.ok) {
      res.status(response.status === 404 ? 404 : 502).json({
        error: response.status === 404 ? `City "${cityRaw}" not found.` : 'Weather lookup failed.',
      });
      return;
    }

    const data = (await response.json()) as {
      name?: string;
      main?: { temp?: number; humidity?: number };
      weather?: Array<{ description?: string }>;
    };

    res.json({
      configured: true,
      source: 'weather_api',
      city: data.name ?? cityRaw,
      temperatureC: Number((data.main?.temp ?? 22).toFixed(1)),
      humidityPct: Math.round(data.main?.humidity ?? 50),
      weatherSummary: data.weather?.[0]?.description ?? 'Clear',
      caveat: 'Outdoor weather reading — does not measure indoor room temperature or pot soil moisture.',
    });
  } catch (err) {
    res.status(502).json({ error: err instanceof Error ? err.message : 'Weather API error.' });
  }
});

// --- Server-side rule-based Predictive Guardian & Simulator endpoints ---
app.post('/api/guardian/analyze', (req, res) => {
  const { plant, environment, careLogs, observations } = req.body ?? {};
  if (!plant || !plant.environmentalPreferences || !plant.id) {
    res.status(400).json({ error: 'Valid plant profile is required.' });
    return;
  }
  const alerts = evaluateEnvironmentalRisks(
    plant,
    environment ?? null,
    Array.isArray(careLogs) ? careLogs : [],
    Array.isArray(observations) ? observations : [],
  );
  res.json({ alerts, engine: 'deterministic_rules' });
});

app.post('/api/simulator/run', (req, res) => {
  const { plant, environment, scenario, overrides } = req.body ?? {};
  const validScenarios = new Set([
    'reduce_watering',
    'increase_watering',
    'direct_sunlight',
    'reduce_sunlight',
    'increase_humidity',
    'change_temperature',
  ]);
  if (!plant || !plant.environmentalPreferences || !validScenarios.has(scenario)) {
    res.status(400).json({ error: 'Valid plant profile and scenario are required.' });
    return;
  }
  const result = simulateScenario(plant, environment ?? null, scenario, overrides ?? {});
  res.json(result);
});

// Global JSON error handler for malformed payloads
app.use((err: Error, _req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({ error: 'Invalid JSON request body.' });
    return;
  }
  next(err);
});

async function startServer() {
  if (!isProduction) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`VERDANT AI server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
