import { useRef, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  Loader2,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { validateImageUpload } from '../lib/botanicalEngine';
import { PLANT_IMAGE_CALATHEA, PLANT_IMAGE_MONSTERA, PLANT_IMAGE_POTHOS, SPECIES_PRESETS } from '../lib/seedData';
import { analyzePlantImage, identifyWithPlantNet } from '../services/apiClient';
import type { StructuredPlantAnalysis } from '../types/verdant';

function buildDemoPreviewAnalysis(hintName: string, scientificHint?: string): StructuredPlantAnalysis {
  const isCalathea = /calathea/i.test(hintName);
  return {
    plant_name: hintName || 'Golden Pothos (Money Plant)',
    scientific_name: scientificHint || (isCalathea ? 'Goeppertia orbifolia' : 'Epipremnum aureum'),
    possible_conditions: isCalathea
      ? [
          {
            label: 'Dry ambient air margin stress',
            likelihood: 'moderate',
            reasoning: 'Tan crispy outer leaf rims frequently align with humidity below 50% RH.',
            evidence_type: 'hypothesis',
          },
          {
            label: 'Mineral buildup from tap water',
            likelihood: 'low',
            reasoning: 'Salts and fluoride commonly accumulate near outer margins in prayer plants.',
            evidence_type: 'hypothesis',
          },
        ]
      : [
          {
            label: 'Minor light acclimation',
            likelihood: 'low',
            reasoning: 'Foliage exhibits balanced chlorophyll without acute necrotic patches.',
            evidence_type: 'hypothesis',
          },
        ],
    visible_symptoms: isCalathea
      ? ['Crispy tan leaf margin along lower outer blade', 'Minor yellowing beside dry edge']
      : [],
    health_score: isCalathea ? 63 : 87,
    confidence: isCalathea ? 0.84 : 0.89,
    observations: isCalathea
      ? [
          'Central leaf striping appears intact and upright.',
          'Outer-left leaf edge shows a dried pale-tan border.',
          'Emerging central shoot suggests active root uptake.',
        ]
      : [
          'Leaves appear turgid with even green pigmentation.',
          'No visible spots, webbing, or curling margins in this frame.',
        ],
    hypotheses: isCalathea
      ? ['Low indoor humidity hypothesis — thin leaf edges dry out below ~55% RH.']
      : ['Balanced indoor lighting and hydration cadence.'],
    uncertainty_notes:
      'Demo mode sample analysis — not generated from a live AI API call. A single photograph cannot confirm root condition or diagnose internal plant disease.',
    follow_up_questions: [
      'What is the approximate humidity in this room?',
      'Are you watering with tap water or filtered water?',
    ],
    recommended_actions: isCalathea
      ? [
          'Group with nearby plants or run a cool-mist humidifier.',
          'Use filtered or rainwater when the topsoil begins to dry.',
          'Inspect leaf undersides for fine webbing within 7 days.',
        ]
      : [
          'Continue watering only when the top 3 cm of potting mix dries.',
          'Rotate the planter slightly each week for even light distribution.',
        ],
    watering_guidance: isCalathea
      ? 'Keep lightly damp (never soggy) with filtered water roughly every 5 days.'
      : 'Water thoroughly every 7–8 days once upper soil feels dry.',
    light_guidance: 'Bright to medium indirect light; shield from harsh direct midday sun.',
    risk_level: isCalathea ? 'moderate' : 'low',
    source_mode: 'demo_mode',
  };
}

export function PlantScannerPage() {
  const { plants, integrations, navigate, attachObservation, addPlant, pushToast } = useWorkspace();
  const params = new URLSearchParams(window.location.search);
  const preselectedPlantId = params.get('plantId') ?? '';

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null);
  const [imageLabel, setImageLabel] = useState<string>('');
  const [userNotes, setUserNotes] = useState('');
  const [selectedPlantId, setSelectedPlantId] = useState(preselectedPlantId);
  const [dragActive, setDragActive] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);

  const [progressLabel, setProgressLabel] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<StructuredPlantAnalysis | null>(null);
  const [plantNetSummary, setPlantNetSummary] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const loadFile = (file: File) => {
    setErrorMsg(null);
    setAnalysis(null);
    setPlantNetSummary(null);
    const check = validateImageUpload(file);
    if (!check.valid) {
      setErrorMsg(check.error || 'Invalid file.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setImageDataUrl(reader.result);
        setImageLabel(file.name);
      }
    };
    reader.readAsDataURL(file);
  };

  const loadSamplePhoto = async (url: string, label: string) => {
    setErrorMsg(null);
    setAnalysis(null);
    setPlantNetSummary(null);
    try {
      const resp = await fetch(url);
      const blob = await resp.blob();
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          setImageDataUrl(reader.result);
          setImageLabel(label);
        }
      };
      reader.readAsDataURL(blob);
    } catch {
      setImageDataUrl(url);
      setImageLabel(label);
    }
  };

  const openCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
      streamRef.current = stream;
      setCameraOpen(true);
      requestAnimationFrame(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play().catch(() => {});
        }
      });
    } catch {
      setCameraError('Camera access was unavailable or denied. You can upload a photo instead.');
    }
  };

  const closeCamera = () => {
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setCameraOpen(false);
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video) return;
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 800;
    canvas.height = video.videoHeight || 600;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    setImageDataUrl(dataUrl);
    setImageLabel('Camera capture');
    setAnalysis(null);
    closeCamera();
  };

  const runLiveAnalysis = async () => {
    if (!imageDataUrl) {
      setErrorMsg('Please upload, capture, or pick a sample photograph first.');
      return;
    }
    setAnalyzing(true);
    setErrorMsg(null);
    setAnalysis(null);
    setPlantNetSummary(null);

    try {
      let scientificHint: string | undefined;
      let commonHint: string | undefined;

      const targetPlant = plants.find((p) => p.id === selectedPlantId);
      if (targetPlant) {
        scientificHint = targetPlant.scientificName;
        commonHint = targetPlant.species;
      }

      if (imageDataUrl.startsWith('data:')) {
        setProgressLabel('Step 1/2 · Checking species via PlantNet...');
        try {
          const idRes = await identifyWithPlantNet(imageDataUrl);
          if (idRes.configured && idRes.matches.length > 0) {
            const top = idRes.matches[0];
            scientificHint = scientificHint || top.scientificName;
            commonHint = commonHint || top.commonName;
            setPlantNetSummary(`PlantNet top match: ${top.commonName} (${top.scientificName}, ${Math.round(top.confidence * 100)}%)`);
          } else if (idRes.message) {
            setPlantNetSummary(idRes.message);
          }
        } catch {
          setPlantNetSummary('PlantNet unavailable; continuing with Gemini Vision.');
        }
      }

      setProgressLabel('Step 2/2 · Generating structured visual analysis with Gemini...');
      const result = await analyzePlantImage({
        imageDataUrl,
        plantNameHint: commonHint,
        scientificNameHint: scientificHint,
        userNotes: userNotes.trim() || undefined,
        previousSymptoms: targetPlant?.currentTwinState.dominantSymptoms,
      });
      setAnalysis(result);
      pushToast('success', 'Plant analysis ready', `Estimated health: ${result.health_score}/100`);
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      if (code === 'GEMINI_UNCONFIGURED') {
        setErrorMsg('Live Gemini Vision is not configured on this server (GEMINI_API_KEY missing). Use "Preview demo analysis" below to inspect the full workflow with sample output.');
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to analyze photograph.');
      }
    } finally {
      setAnalyzing(false);
      setProgressLabel(null);
    }
  };

  const runDemoPreview = () => {
    const target = plants.find((p) => p.id === selectedPlantId);
    const label = target?.species || imageLabel || 'Calathea orbifolia';
    setErrorMsg(null);
    setAnalysis(buildDemoPreviewAnalysis(label, target?.scientificName));
    pushToast('info', 'Demo preview generated', 'Clearly labeled sample output — not a live API response.');
  };

  const handleAttachToExisting = async () => {
    if (!analysis || !selectedPlantId || !imageDataUrl) return;
    setSaving(true);
    try {
      await attachObservation(selectedPlantId, imageDataUrl, analysis);
      navigate(`/plants/${selectedPlantId}`);
    } finally {
      setSaving(false);
    }
  };

  const handleSaveAsNew = async () => {
    if (!analysis || !imageDataUrl) return;
    setSaving(true);
    try {
      const preset = SPECIES_PRESETS.find((p) =>
        p.species.toLowerCase().includes(analysis.plant_name.split(' ')[0].toLowerCase()),
      ) ?? SPECIES_PRESETS[0];

      const created = await addPlant({
        name: analysis.plant_name,
        species: analysis.plant_name,
        scientificName: analysis.scientific_name || analysis.plant_name,
        imageUrl: preset.imageUrl,
        location: 'Scanned Indoor Zone',
        notes: 'Created from Plant Scanner observation.',
        environmentalPreferences: preset.preferences,
      });
      await attachObservation(created.id, imageDataUrl, analysis);
      navigate(`/plants/${created.id}`);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="AI Plant Scanner"
      breadcrumb={`Structured visual inspection · ${integrations.geminiConfigured ? 'Gemini Vision connected' : 'Gemini key missing (demo preview available)'}`}
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Upload & controls column */}
        <div className="space-y-5 lg:col-span-5">
          <div
            onDragOver={(e) => {
              e.preventDefault();
              setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDragActive(false);
              const file = e.dataTransfer.files?.[0];
              if (file) loadFile(file);
            }}
            className={`relative rounded-2xl border-2 border-dashed p-5 text-center transition-colors ${
              dragActive
                ? 'border-[#9BE564] bg-[#16A36A]/10'
                : 'border-white/15 bg-[#0D261C]'
            }`}
          >
            {imageDataUrl ? (
              <div className="relative overflow-hidden rounded-xl">
                <img src={imageDataUrl} alt="Uploaded plant preview" className="h-64 w-full object-cover" />
                <button
                  type="button"
                  aria-label="Remove image"
                  onClick={() => {
                    setImageDataUrl(null);
                    setImageLabel('');
                    setAnalysis(null);
                  }}
                  className="absolute right-2 top-2 flex h-8 w-8 items-center justify-center rounded-full bg-black/70 text-[#F4F8F3] hover:bg-black"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            ) : (
              <div className="py-10">
                <Upload className="mx-auto h-7 w-7 text-[#9BE564]" aria-hidden="true" />
                <p className="mt-3 text-sm font-medium text-[#F4F8F3]">Drop a plant photograph here</p>
                <p className="mt-1 text-xs text-[#9BAE9F]">JPEG, PNG, or WebP · Max 5 MB</p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="rounded-lg bg-[#16A36A] px-4 py-2 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564]"
                  >
                    Choose photo
                  </button>
                  <button
                    type="button"
                    onClick={openCamera}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-4 py-2 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    Use camera
                  </button>
                </div>
              </div>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) loadFile(file);
              }}
            />
          </div>

          {cameraError && <p className="text-xs text-[#F5B942]">{cameraError}</p>}

          {/* Quick sample images for testing */}
          <div>
            <p className="text-xs text-[#9BAE9F]">Or test with a botanical sample:</p>
            <div className="mt-2 grid grid-cols-3 gap-2">
              {[
                { url: PLANT_IMAGE_MONSTERA, label: 'Monstera deliciosa' },
                { url: PLANT_IMAGE_POTHOS, label: 'Golden Pothos' },
                { url: PLANT_IMAGE_CALATHEA, label: 'Calathea orbifolia' },
              ].map((s) => (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => loadSamplePhoto(s.url, s.label)}
                  className="overflow-hidden rounded-lg border border-white/10 bg-[#0D261C] text-left transition-colors hover:border-[#9BE564]/50"
                >
                  <BotanicalImage src={s.url} alt={s.label} className="h-16 w-full" />
                  <p className="truncate px-2 py-1 text-[10.5px] text-[#9BAE9F]">{s.label.split(' ')[0]}</p>
                </button>
              ))}
            </div>
          </div>

          {/* Optional target twin + notes */}
          <div className="space-y-3 rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
            <div>
              <label htmlFor="scanner-plant" className="block text-xs text-[#9BAE9F]">
                Attach to existing digital twin (optional)
              </label>
              <select
                id="scanner-plant"
                value={selectedPlantId}
                onChange={(e) => setSelectedPlantId(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
              >
                <option value="">Create new plant or choose later</option>
                {plants.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.species})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="scanner-notes" className="block text-xs text-[#9BAE9F]">
                Context notes for vision analysis
              </label>
              <textarea
                id="scanner-notes"
                rows={2}
                value={userNotes}
                onChange={(e) => setUserNotes(e.target.value)}
                placeholder="Example: Lower leaf edge turned dry over 4 days near heater vent..."
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
              />
            </div>

            <div className="flex flex-col gap-2 sm:flex-row">
              <button
                type="button"
                disabled={analyzing || !imageDataUrl}
                onClick={runLiveAnalysis}
                className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
              >
                {analyzing && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
                {analyzing ? 'Analyzing...' : 'Analyze Plant'}
              </button>
              <button
                type="button"
                disabled={analyzing}
                onClick={runDemoPreview}
                className="rounded-lg border border-white/15 px-3.5 py-2.5 text-xs font-medium text-[#9BAE9F] hover:bg-white/[0.05] hover:text-[#F4F8F3]"
              >
                Demo preview
              </button>
            </div>

            {progressLabel && <p className="text-xs text-[#9BE564]">{progressLabel}</p>}
            {plantNetSummary && <p className="text-xs text-[#9BAE9F]">{plantNetSummary}</p>}
            {errorMsg && (
              <div role="alert" className="rounded-lg border border-[#F16C6C]/35 bg-[#F16C6C]/10 p-3 text-xs leading-relaxed text-[#F16C6C]">
                {errorMsg}
              </div>
            )}
          </div>
        </div>

        {/* Results column */}
        <div className="lg:col-span-7">
          {!analysis ? (
            <div className="flex h-full min-h-[380px] flex-col items-center justify-center rounded-2xl border border-white/[0.08] bg-[#0D261C]/60 p-8 text-center">
              <Camera className="h-8 w-8 text-[#9BAE9F]/60" aria-hidden="true" />
              <h2 className="mt-4 font-display text-xl font-medium text-[#F4F8F3]">
                Structured botanical inspection
              </h2>
              <p className="mt-2 max-w-md text-xs leading-relaxed text-[#9BAE9F]">
                Upload a clear daylight photograph of leaves and stems. Analysis distinguishes visible symptoms from possible causes, explains uncertainty, and never claims a definitive disease diagnosis from an image alone.
              </p>
            </div>
          ) : (
            <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
              {analysis.source_mode === 'demo_mode' && (
                <div className="rounded-lg border border-[#F5B942]/35 bg-[#F5B942]/[0.07] px-3.5 py-2 text-xs text-[#F5B942]">
                  Demo preview output — sample structured analysis, not a live AI response.
                </div>
              )}

              <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.07] pb-4">
                <div>
                  <p className="text-xs text-[#9BE564]">
                    {analysis.source_mode === 'live_gemini_plus_plantnet'
                      ? 'Live Gemini + PlantNet'
                      : analysis.source_mode === 'live_gemini'
                        ? 'Live Gemini Vision'
                        : 'Demo Mode Preview'} · Risk: {analysis.risk_level}
                  </p>
                  <h2 className="mt-1 font-display text-2xl font-medium text-[#F4F8F3]">{analysis.plant_name}</h2>
                  <p className="text-xs italic text-[#9BAE9F]">{analysis.scientific_name}</p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <p className="text-3xl font-medium text-[#9BE564]">{analysis.health_score}</p>
                  <p className="text-[11px] text-[#9BAE9F]">Confidence {Math.round(analysis.confidence * 100)}%</p>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#F4F8F3]">Direct visible observations</h3>
                  <ul className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#9BAE9F]">
                    {analysis.observations.map((o, i) => (
                      <li key={i} className="flex gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#9BE564]" aria-hidden="true" />
                        <span>{o}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div>
                  <h3 className="text-xs font-semibold text-[#F5B942]">Possible conditions (hypotheses only)</h3>
                  <ul className="mt-2 space-y-2 text-xs leading-relaxed text-[#9BAE9F]">
                    {analysis.possible_conditions.length === 0 ? (
                      <li>No abnormal condition hypotheses raised.</li>
                    ) : (
                      analysis.possible_conditions.map((c, i) => (
                        <li key={i} className="rounded-lg border border-white/[0.06] bg-white/[0.02] p-2.5">
                          <p className="font-medium text-[#F4F8F3]">
                            {c.label} · <span className="text-[#F5B942]">{c.likelihood} likelihood</span>
                          </p>
                          <p className="mt-0.5">{c.reasoning}</p>
                        </li>
                      ))
                    )}
                  </ul>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-4 sm:grid-cols-2">
                <div>
                  <h3 className="text-xs font-semibold text-[#F4F8F3]">Watering guidance</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9BAE9F]">{analysis.watering_guidance}</p>
                </div>
                <div>
                  <h3 className="text-xs font-semibold text-[#F4F8F3]">Light guidance</h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#9BAE9F]">{analysis.light_guidance}</p>
                </div>
              </div>

              <div className="border-t border-white/[0.07] pt-4">
                <h3 className="text-xs font-semibold text-[#F4F8F3]">Recommended next steps</h3>
                <ol className="mt-2 space-y-1.5 text-xs leading-relaxed text-[#9BAE9F]">
                  {analysis.recommended_actions.map((act, i) => (
                    <li key={i} className="flex gap-2.5">
                      <span className="font-mono text-[#9BE564]">0{i + 1}</span>
                      <span className="text-[#F4F8F3]">{act}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-3.5 text-xs leading-relaxed text-[#9BAE9F]">
                <p className="font-medium text-[#F4F8F3]">Uncertainty & limitations</p>
                <p className="mt-1">{analysis.uncertainty_notes}</p>
                {analysis.follow_up_questions.length > 0 && (
                  <p className="mt-2 text-[#F5B942]">
                    Follow-up: {analysis.follow_up_questions.join(' ')}
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                {selectedPlantId && (
                  <button
                    type="button"
                    disabled={saving}
                    onClick={handleAttachToExisting}
                    className="inline-flex items-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2.5 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
                  >
                    <Save className="h-3.5 w-3.5" aria-hidden="true" />
                    Update selected twin
                  </button>
                )}
                <button
                  type="button"
                  disabled={saving}
                  onClick={handleSaveAsNew}
                  className="inline-flex items-center gap-2 rounded-lg border border-[#9BE564]/40 bg-[#9BE564]/[0.08] px-4 py-2.5 text-xs font-semibold text-[#9BE564] hover:bg-[#9BE564]/[0.16] disabled:opacity-50"
                >
                  Save as new plant twin
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Camera Modal */}
      {cameraOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button type="button" aria-label="Close camera" onClick={closeCamera} className="fixed inset-0 bg-black/80" />
          <div className="relative z-10 w-full max-w-md overflow-hidden rounded-2xl border border-white/15 bg-[#0D261C] p-4">
            <video ref={videoRef} playsInline muted className="w-full rounded-xl bg-black" />
            <div className="mt-4 flex justify-between gap-3">
              <button type="button" onClick={closeCamera} className="rounded-lg border border-white/15 px-4 py-2 text-xs text-[#F4F8F3]">
                Cancel
              </button>
              <button type="button" onClick={capturePhoto} className="rounded-lg bg-[#16A36A] px-5 py-2 text-xs font-semibold text-[#071A13]">
                Capture photo
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
