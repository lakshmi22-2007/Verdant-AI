import { useMemo, useState } from 'react';
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  ArrowLeft,
  Camera,
  CloudSun,
  Droplets,
  FlaskConical,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
} from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatTemp, LIGHT_LABELS } from '../lib/botanicalEngine';
import { fetchWeatherByCity } from '../services/apiClient';
import type { CareActivityType, DataSourceType, LightLevel } from '../types/verdant';

const SOURCE_LABELS: Record<DataSourceType, string> = {
  sensor: 'Direct sensor',
  user_input: 'User entered',
  ai_estimate: 'AI visual estimate',
  weather_api: 'Outdoor weather API',
  demo_seed: 'Demo baseline',
};

export function PlantTwinPage({ plantId }: { plantId: string }) {
  const {
    plants,
    observations,
    careLogs,
    environmentLogs,
    alerts,
    journal,
    settings,
    navigate,
    logCareActivity,
    logEnvironmentReading,
    refreshAlertsForPlant,
    pushToast,
  } = useWorkspace();

  const plant = plants.find((p) => p.id === plantId);

  const [tab, setTab] = useState<'overview' | 'observations' | 'care' | 'environment' | 'journal'>('overview');
  const [activityType, setActivityType] = useState<CareActivityType>('watering');
  const [careNotes, setCareNotes] = useState('');
  const [waterMl, setWaterMl] = useState<string>(String(plant?.environmentalPreferences.typicalWaterMl ?? 300));
  const [loggingCare, setLoggingCare] = useState(false);

  // Environment form state
  const [tempC, setTempC] = useState('22');
  const [humidityPct, setHumidityPct] = useState('52');
  const [soilPct, setSoilPct] = useState('');
  const [lightLevel, setLightLevel] = useState<LightLevel>(plant?.environmentalPreferences.lightPreference ?? 'bright_indirect');
  const [envSource, setEnvSource] = useState<'user_input' | 'sensor'>('user_input');
  const [cityQuery, setCityQuery] = useState(settings.defaultLocation);
  const [weatherBusy, setWeatherBusy] = useState(false);
  const [weatherCaveat, setWeatherCaveat] = useState<string | null>(null);
  const [savingEnv, setSavingEnv] = useState(false);

  const plantObs = useMemo(
    () =>
      observations
        .filter((o) => o.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [observations, plantId],
  );

  const plantCare = useMemo(
    () =>
      careLogs
        .filter((c) => c.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [careLogs, plantId],
  );

  const plantEnv = useMemo(
    () =>
      environmentLogs
        .filter((e) => e.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [environmentLogs, plantId],
  );

  const plantAlerts = useMemo(
    () => alerts.filter((a) => a.plantId === plantId && a.status === 'active'),
    [alerts, plantId],
  );

  const plantJournal = useMemo(
    () =>
      journal
        .filter((j) => j.plantId === plantId)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [journal, plantId],
  );

  const chartData = useMemo(
    () =>
      [...plantObs]
        .reverse()
        .map((o) => ({
          date: new Date(o.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          score: o.healthEstimate,
          confidence: Math.round(o.confidence * 100),
        })),
    [plantObs],
  );

  if (!plant) {
    return (
      <AppShell title="Digital Twin not found" breadcrumb="My Plants">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center">
          <p className="font-display text-xl text-[#F4F8F3]">This plant profile could not be found.</p>
          <button
            type="button"
            onClick={() => navigate('/plants')}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2 text-sm font-semibold text-[#071A13]"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to My Plants
          </button>
        </div>
      </AppShell>
    );
  }

  const state = plant.currentTwinState;
  const prefs = plant.environmentalPreferences;
  const latestEnv = plantEnv[0] ?? null;

  const handleLogCare = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoggingCare(true);
    try {
      const qty = activityType === 'watering' && waterMl ? Number(waterMl) : undefined;
      await logCareActivity(plant.id, activityType, careNotes, qty);
      setCareNotes('');
      await refreshAlertsForPlant(plant.id);
    } finally {
      setLoggingCare(false);
    }
  };

  const handleWeatherLookup = async () => {
    if (!cityQuery.trim()) return;
    setWeatherBusy(true);
    setWeatherCaveat(null);
    try {
      const res = await fetchWeatherByCity(cityQuery.trim());
      if (!res.configured) {
        pushToast('info', 'Weather API not configured', res.message || 'Enter indoor readings manually below.');
        return;
      }
      if (res.temperatureC !== undefined) setTempC(String(res.temperatureC));
      if (res.humidityPct !== undefined) setHumidityPct(String(res.humidityPct));
      setWeatherCaveat(res.caveat || 'Outdoor weather only — does not measure indoor soil moisture.');
      await logEnvironmentReading(plant.id, {
        temperatureC: res.temperatureC ?? 22,
        humidityPct: res.humidityPct ?? 50,
        weatherSummary: res.weatherSummary,
        locationLabel: res.city ?? cityQuery.trim(),
        source: 'weather_api',
      });
      await refreshAlertsForPlant(plant.id);
    } catch (err) {
      pushToast('error', 'Weather lookup failed', err instanceof Error ? err.message : 'Try manual entry.');
    } finally {
      setWeatherBusy(false);
    }
  };

  const handleLogEnv = async (e: React.FormEvent) => {
    e.preventDefault();
    const t = Number(tempC);
    const h = Number(humidityPct);
    const s = soilPct.trim() ? Number(soilPct) : undefined;
    if (Number.isNaN(t) || t < -15 || t > 60) {
      pushToast('error', 'Invalid temperature', 'Enter a value between -15°C and 60°C.');
      return;
    }
    if (Number.isNaN(h) || h < 0 || h > 100) {
      pushToast('error', 'Invalid humidity', 'Enter a percentage between 0 and 100.');
      return;
    }
    if (s !== undefined && (Number.isNaN(s) || s < 0 || s > 100)) {
      pushToast('error', 'Invalid soil moisture', 'Enter a percentage between 0 and 100.');
      return;
    }
    setSavingEnv(true);
    try {
      await logEnvironmentReading(plant.id, {
        temperatureC: t,
        humidityPct: h,
        ...(s !== undefined ? { soilMoisturePct: s } : {}),
        lightLevel,
        locationLabel: plant.location,
        source: envSource,
      });
      await refreshAlertsForPlant(plant.id);
      setSoilPct('');
    } finally {
      setSavingEnv(false);
    }
  };

  const statusTone =
    state.healthScore >= 82
      ? 'text-[#9BE564]'
      : state.healthScore >= 65
        ? 'text-[#F4F8F3]'
        : state.healthScore >= 45
          ? 'text-[#F5B942]'
          : 'text-[#F16C6C]';

  return (
    <AppShell
      title={plant.name}
      breadcrumb={`My Plants / ${plant.species} · ${plant.scientificName}`}
      actions={
        <>
          <button
            type="button"
            onClick={() => navigate(`/scanner?plantId=${plant.id}`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06] whitespace-nowrap"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Scan check</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/copilot?plantId=${plant.id}`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06] whitespace-nowrap"
          >
            <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Ask Copilot</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/simulator?plantId=${plant.id}`)}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A36A] px-3 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564] whitespace-nowrap"
          >
            <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Simulate</span>
          </button>
        </>
      }
    >
      {/* Top Twin Summary Split */}
      <div className="grid grid-cols-1 items-stretch gap-6 lg:grid-cols-12">
        <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D261C] lg:col-span-5">
          <BotanicalImage src={plant.imageUrl} alt={plant.name} className="h-64 w-full lg:h-full lg:min-h-[290px]" />
        </div>

        <div className="flex flex-col justify-between rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-7">
          <div>
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-xs text-[#9BAE9F]">
                  {plant.location} · Added {new Date(plant.dateAdded).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  {plant.estimatedAgeMonths ? ` · Est. ${plant.estimatedAgeMonths} mo old` : ''}
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-[#F4F8F3]">
                  Digital Twin Status
                </h2>
              </div>
              <div className="text-right font-mono tabular-nums">
                <p className={`text-4xl font-medium leading-none ${statusTone}`}>
                  {state.healthScore}
                </p>
                <p className="mt-1 text-[11px] text-[#9BAE9F]">
                  {state.status.replace('_', ' ')} · {Math.round(state.confidence * 100)}% conf.
                </p>
              </div>
            </div>

            <p className="mt-3 text-xs leading-relaxed text-[#9BAE9F]">{state.uncertaintyNote}</p>

            {/* Target preferences row */}
            <div className="mt-5 grid grid-cols-2 gap-4 border-t border-white/[0.07] pt-5 sm:grid-cols-4">
              <div>
                <p className="text-[11px] text-[#9BAE9F]">Water cadence</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F8F3]">Every {prefs.wateringIntervalDays}d</p>
              </div>
              <div>
                <p className="text-[11px] text-[#9BAE9F]">Temp range</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F8F3]">
                  {formatTemp(prefs.tempMinC, settings.temperatureUnit)}–{formatTemp(prefs.tempMaxC, settings.temperatureUnit)}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-[#9BAE9F]">Humidity target</p>
                <p className="mt-0.5 font-mono text-sm tabular-nums text-[#F4F8F3]">{prefs.humidityMin}–{prefs.humidityMax}%</p>
              </div>
              <div>
                <p className="text-[11px] text-[#9BAE9F]">Light target</p>
                <p className="mt-0.5 text-sm text-[#F4F8F3]">{LIGHT_LABELS[prefs.lightPreference]}</p>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.07] pt-4 text-[11.5px] text-[#9BAE9F]">
            <span>
              Last updated: {new Date(state.lastHealthUpdatedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
            </span>
            <span>Primary source: {SOURCE_LABELS[state.dataOrigin]}</span>
          </div>
        </div>
      </div>

      {/* Section tabs */}
      <div className="mt-8 flex flex-wrap items-center gap-1 rounded-xl border border-white/[0.08] bg-[#0D261C] p-1">
        {[
          { id: 'overview' as const, label: 'Health & Breakdown' },
          { id: 'observations' as const, label: `Observations (${plantObs.length})` },
          { id: 'care' as const, label: `Care Log (${plantCare.length})` },
          { id: 'environment' as const, label: `Environment (${plantEnv.length})` },
          { id: 'journal' as const, label: `Journal (${plantJournal.length})` },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`rounded-lg px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap ${
              tab === t.id ? 'bg-[#16A36A] text-[#071A13]' : 'text-[#9BAE9F] hover:text-[#F4F8F3]'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="mt-6">
        {tab === 'overview' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Explainable Health Score Breakdown */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Explainable health score breakdown</h3>
              <p className="mt-1 text-xs text-[#9BAE9F]">Transparent factors contributing to {state.healthScore}/100</p>
              <div className="mt-5 divide-y divide-white/[0.06]">
                {state.scoreBreakdown.map((factor) => (
                  <div key={factor.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-3">
                      <span className="text-sm font-medium text-[#F4F8F3]">{factor.label}</span>
                      <span
                        className={`font-mono text-sm tabular-nums ${
                          factor.id === 'baseline_observation'
                            ? 'text-[#F4F8F3]'
                            : factor.delta > 0
                              ? 'text-[#9BE564]'
                              : factor.delta < 0
                                ? 'text-[#F16C6C]'
                                : 'text-[#9BAE9F]'
                        }`}
                      >
                        {factor.id === 'baseline_observation'
                          ? factor.delta
                          : factor.delta > 0
                            ? `+${factor.delta}`
                            : factor.delta}
                      </span>
                    </div>
                    <p className="mt-1 text-xs leading-relaxed text-[#9BAE9F]">
                      {factor.explanation} · <span className="text-[#9BAE9F]/70">{SOURCE_LABELS[factor.source]}</span>
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Historical trend chart */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Historical health trend</h3>
              <p className="mt-1 text-xs text-[#9BAE9F]">Preserved across every uploaded observation</p>
              {chartData.length > 0 ? (
                <div className="mt-4 h-[240px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <LineChart data={chartData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                      <CartesianGrid stroke="rgba(244,248,243,0.06)" vertical={false} />
                      <XAxis dataKey="date" stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis domain={[20, 100]} stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#06150F',
                          borderColor: 'rgba(155,229,100,0.22)',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F4F8F3',
                        }}
                      />
                      <Line
                        type="monotone"
                        dataKey="score"
                        name="Health estimate"
                        stroke="#9BE564"
                        strokeWidth={2.5}
                        dot={{ r: 4, fill: '#071A13', stroke: '#9BE564', strokeWidth: 2 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="py-16 text-center text-xs text-[#9BAE9F]">
                  No observation history yet. Run a Plant Scanner check to begin tracking trends.
                </div>
              )}
            </div>

            {/* Active risk alerts + Recommendations */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-[#F4F8F3]">Active risk alerts</h3>
                <button
                  type="button"
                  onClick={() => refreshAlertsForPlant(plant.id)}
                  className="inline-flex items-center gap-1 text-xs text-[#9BE564] hover:underline"
                >
                  <RefreshCw className="h-3 w-3" aria-hidden="true" />
                  Re-evaluate
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {plantAlerts.length === 0 ? (
                  <p className="text-xs text-[#9BAE9F]">No active risk alerts for this twin.</p>
                ) : (
                  plantAlerts.map((alert) => (
                    <div key={alert.id} className="rounded-lg border border-white/[0.07] bg-white/[0.02] p-4">
                      <p className={`flex items-center gap-1.5 text-xs font-medium ${alert.severity === 'high' ? 'text-[#F16C6C]' : 'text-[#F5B942]'}`}>
                        <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                        {alert.severity} severity · {alert.title}
                      </p>
                      <p className="mt-1.5 text-xs leading-relaxed text-[#9BAE9F]">{alert.reason}</p>
                      <p className="mt-2 text-xs text-[#F4F8F3]">{alert.recommendedAction}</p>
                    </div>
                  ))
                )}
              </div>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Current AI recommendations</h3>
              <p className="mt-1 text-xs text-[#9BAE9F]">Guidance from latest observation & care rules</p>
              <ul className="mt-4 space-y-2.5 text-sm text-[#F4F8F3]">
                {(state.activeRecommendations.length > 0
                  ? state.activeRecommendations
                  : ['Keep logging watering volumes and upload a clear photo every 1–2 weeks.']
                ).map((rec, i) => (
                  <li key={i} className="flex gap-3 text-xs leading-relaxed">
                    <span className="font-mono text-[#9BE564]">0{i + 1}</span>
                    <span>{rec}</span>
                  </li>
                ))}
              </ul>
              {plant.notes && (
                <div className="mt-5 border-t border-white/[0.07] pt-4 text-xs text-[#9BAE9F]">
                  <span className="font-medium text-[#F4F8F3]">Grower note:</span> {plant.notes}
                </div>
              )}
            </div>
          </div>
        )}

        {tab === 'observations' && (
          <div className="space-y-4">
            {plantObs.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-8 text-center text-sm text-[#9BAE9F]">
                No observations recorded yet.
              </div>
            ) : (
              plantObs.map((obs) => (
                <article key={obs.id} className="grid grid-cols-1 gap-5 rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 sm:grid-cols-12">
                  <div className="overflow-hidden rounded-lg sm:col-span-3">
                    <BotanicalImage src={obs.imageUrl || plant.imageUrl} alt={`${plant.name} observation`} className="h-36 w-full" />
                  </div>
                  <div className="sm:col-span-9">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <p className="text-xs text-[#9BAE9F]">
                        {new Date(obs.createdAt).toLocaleString()} · {obs.source.replace(/_/g, ' ')}
                      </p>
                      <span className="font-mono text-sm tabular-nums text-[#9BE564]">
                        {obs.healthEstimate}/100 ({Math.round(obs.confidence * 100)}% conf.)
                      </span>
                    </div>
                    <p className="mt-2 text-xs font-medium text-[#F4F8F3]">Visible observations</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-[#9BAE9F]">
                      {obs.observations.join(' · ') || 'No visible markings recorded.'}
                    </p>
                    {obs.hypotheses.length > 0 && (
                      <>
                        <p className="mt-2.5 text-xs font-medium text-[#F5B942]">AI hypotheses (not confirmed diagnosis)</p>
                        <p className="mt-0.5 text-xs leading-relaxed text-[#9BAE9F]">
                          {obs.hypotheses.join(' ')}
                        </p>
                      </>
                    )}
                    <p className="mt-2.5 text-[11.5px] italic text-[#9BAE9F]/80">{obs.uncertaintyNotes}</p>
                  </div>
                </article>
              ))
            )}
          </div>
        )}

        {tab === 'care' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form onSubmit={handleLogCare} className="space-y-4 rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-5">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Record care activity</h3>
              <div>
                <label htmlFor="care-type" className="block text-xs text-[#9BAE9F]">Activity type</label>
                <select
                  id="care-type"
                  value={activityType}
                  onChange={(e) => setActivityType(e.target.value as CareActivityType)}
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
                >
                  <option value="watering">Watering</option>
                  <option value="misting">Misting</option>
                  <option value="fertilizing">Fertilizing</option>
                  <option value="pruning">Pruning</option>
                  <option value="repotting">Repotting</option>
                  <option value="relocation">Relocation</option>
                  <option value="inspection">Inspection</option>
                </select>
              </div>
              {activityType === 'watering' && (
                <div>
                  <label htmlFor="water-ml" className="block text-xs text-[#9BAE9F]">Volume (mL)</label>
                  <input
                    id="water-ml"
                    type="number"
                    min={10}
                    max={10000}
                    value={waterMl}
                    onChange={(e) => setWaterMl(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
                  />
                </div>
              )}
              <div>
                <label htmlFor="care-notes" className="block text-xs text-[#9BAE9F]">Notes</label>
                <textarea
                  id="care-notes"
                  rows={3}
                  value={careNotes}
                  onChange={(e) => setCareNotes(e.target.value)}
                  placeholder="Soil felt dry 3 cm down; drained cleanly..."
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
                />
              </div>
              <button
                type="submit"
                disabled={loggingCare}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#16A36A] px-4 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
              >
                <Droplets className="h-4 w-4" aria-hidden="true" />
                {loggingCare ? 'Saving...' : 'Save care record'}
              </button>
            </form>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-7">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Care history</h3>
              <div className="mt-4 divide-y divide-white/[0.06]">
                {plantCare.length === 0 ? (
                  <p className="py-6 text-xs text-[#9BAE9F]">No care events logged yet.</p>
                ) : (
                  plantCare.map((c) => (
                    <div key={c.id} className="flex items-start justify-between gap-4 py-3">
                      <div>
                        <p className="text-sm font-medium capitalize text-[#F4F8F3]">{c.activityType}</p>
                        <p className="mt-0.5 text-xs text-[#9BAE9F]">{c.notes}</p>
                      </div>
                      <div className="text-right text-xs text-[#9BAE9F] whitespace-nowrap">
                        {c.quantityMl ? <p className="font-mono tabular-nums text-[#9BE564]">{c.quantityMl} mL</p> : null}
                        <p>{new Date(c.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</p>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'environment' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-5 rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-5">
              <div>
                <h3 className="text-sm font-semibold text-[#F4F8F3]">Fetch local outdoor weather</h3>
                <p className="mt-1 text-xs text-[#9BAE9F]">
                  Uses OpenWeather when configured. Outdoor readings do not measure indoor pot soil moisture.
                </p>
                <div className="mt-3 flex gap-2">
                  <input
                    type="text"
                    value={cityQuery}
                    onChange={(e) => setCityQuery(e.target.value)}
                    placeholder="City name"
                    className="flex-1 rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
                  />
                  <button
                    type="button"
                    disabled={weatherBusy}
                    onClick={handleWeatherLookup}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3 py-2 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06] whitespace-nowrap"
                  >
                    <CloudSun className="h-4 w-4" aria-hidden="true" />
                    Fetch
                  </button>
                </div>
                {weatherCaveat && <p className="mt-2 text-[11.5px] text-[#F5B942]">{weatherCaveat}</p>}
              </div>

              <form onSubmit={handleLogEnv} className="space-y-4 border-t border-white/[0.07] pt-5">
                <h3 className="text-sm font-semibold text-[#F4F8F3]">Manual / sensor reading</h3>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="env-temp" className="block text-xs text-[#9BAE9F]">Temp (°C)</label>
                    <input
                      id="env-temp"
                      type="number"
                      step="0.1"
                      value={tempC}
                      onChange={(e) => setTempC(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
                    />
                  </div>
                  <div>
                    <label htmlFor="env-hum" className="block text-xs text-[#9BAE9F]">Humidity (%)</label>
                    <input
                      id="env-hum"
                      type="number"
                      min={0}
                      max={100}
                      value={humidityPct}
                      onChange={(e) => setHumidityPct(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="env-soil" className="block text-xs text-[#9BAE9F]">Soil moisture (%)</label>
                    <input
                      id="env-soil"
                      type="number"
                      min={0}
                      max={100}
                      placeholder="Optional"
                      value={soilPct}
                      onChange={(e) => setSoilPct(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
                    />
                  </div>
                  <div>
                    <label htmlFor="env-src" className="block text-xs text-[#9BAE9F]">Data source</label>
                    <select
                      id="env-src"
                      value={envSource}
                      onChange={(e) => setEnvSource(e.target.value as 'user_input' | 'sensor')}
                      className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-2.5 py-2 text-sm text-[#F4F8F3]"
                    >
                      <option value="user_input">User entered</option>
                      <option value="sensor">Direct sensor</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="env-light" className="block text-xs text-[#9BAE9F]">Light zone</label>
                  <select
                    id="env-light"
                    value={lightLevel}
                    onChange={(e) => setLightLevel(e.target.value as LightLevel)}
                    className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
                  >
                    <option value="low">Low light</option>
                    <option value="medium_indirect">Medium indirect</option>
                    <option value="bright_indirect">Bright indirect</option>
                    <option value="direct_sun">Direct sunlight</option>
                  </select>
                </div>
                <button
                  type="submit"
                  disabled={savingEnv}
                  className="w-full rounded-lg bg-[#16A36A] px-4 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
                >
                  {savingEnv ? 'Saving...' : 'Log reading & update twin'}
                </button>
              </form>
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-7">
              <h3 className="text-sm font-semibold text-[#F4F8F3]">Recorded environment logs</h3>
              {latestEnv && (
                <p className="mt-1 text-xs text-[#9BAE9F]">
                  Latest source: {SOURCE_LABELS[latestEnv.source]}
                </p>
              )}
              <div className="mt-4 divide-y divide-white/[0.06]">
                {plantEnv.length === 0 ? (
                  <p className="py-6 text-xs text-[#9BAE9F]">No environment readings yet.</p>
                ) : (
                  plantEnv.map((e) => (
                    <div key={e.id} className="flex flex-wrap items-center justify-between gap-2 py-3 text-xs">
                      <div>
                        <p className="font-mono tabular-nums text-sm text-[#F4F8F3]">
                          {formatTemp(e.temperatureC, settings.temperatureUnit)} · {e.humidityPct}% RH
                          {e.soilMoisturePct !== undefined ? ` · ${e.soilMoisturePct}% soil` : ''}
                        </p>
                        <p className="mt-0.5 text-[#9BAE9F]">
                          {SOURCE_LABELS[e.source]}
                          {e.lightLevel ? ` · ${LIGHT_LABELS[e.lightLevel]}` : ''}
                          {e.weatherSummary ? ` · ${e.weatherSummary}` : ''}
                        </p>
                      </div>
                      <span className="text-[#9BAE9F]">
                        {new Date(e.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        )}

        {tab === 'journal' && (
          <div className="space-y-4">
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => navigate(`/journal?plantId=${plant.id}`)}
                className="text-xs font-medium text-[#9BE564] hover:underline"
              >
                Add journal entry / compare photos →
              </button>
            </div>
            {plantJournal.length === 0 ? (
              <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-8 text-center text-xs text-[#9BAE9F]">
                No journal entries for this plant yet.
              </div>
            ) : (
              plantJournal.map((j) => (
                <article key={j.id} className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 sm:flex-row">
                  {j.imageUrl && (
                    <BotanicalImage src={j.imageUrl} alt={plant.name} className="h-28 w-full rounded-lg sm:w-40 shrink-0" />
                  )}
                  <div>
                    <p className="text-xs capitalize text-[#9BE564]">
                      {j.activityType} · {new Date(j.createdAt).toLocaleDateString()}
                    </p>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#F4F8F3]">{j.notes}</p>
                    {(j.leafCountEstimate || j.heightCm) && (
                      <p className="mt-2 font-mono text-xs tabular-nums text-[#9BAE9F]">
                        {j.leafCountEstimate ? `${j.leafCountEstimate} leaves` : ''}
                        {j.leafCountEstimate && j.heightCm ? ' · ' : ''}
                        {j.heightCm ? `${j.heightCm} cm` : ''}
                      </p>
                    )}
                  </div>
                </article>
              ))
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
