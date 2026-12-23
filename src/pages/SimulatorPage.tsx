import { useEffect, useMemo, useState } from 'react';
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Bookmark, FlaskConical } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useWorkspace } from '../context/WorkspaceContext';
import { formatTemp, LIGHT_LABELS, SCENARIO_LABELS, simulateScenario } from '../lib/botanicalEngine';
import type { LightLevel, SimulationScenario } from '../types/verdant';

const SCENARIOS: SimulationScenario[] = [
  'reduce_watering',
  'increase_watering',
  'direct_sunlight',
  'reduce_sunlight',
  'increase_humidity',
  'change_temperature',
];

export function SimulatorPage() {
  const { plants, environmentLogs, simulations, settings, saveSimulation } = useWorkspace();
  const params = new URLSearchParams(window.location.search);
  const initialId = params.get('plantId') || plants[0]?.id || '';

  const [selectedPlantId, setSelectedPlantId] = useState(initialId);
  const [scenario, setScenario] = useState<SimulationScenario>('reduce_watering');

  const plant = plants.find((p) => p.id === selectedPlantId) ?? plants[0] ?? null;
  const latestEnv = useMemo(
    () =>
      plant
        ? environmentLogs
            .filter((e) => e.plantId === plant.id)
            .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0] ?? null
        : null,
    [environmentLogs, plant],
  );

  const [wateringDays, setWateringDays] = useState(12);
  const [humidityPct, setHumidityPct] = useState(55);
  const [temperatureC, setTemperatureC] = useState(23);
  const [lightLevel, setLightLevel] = useState<LightLevel>('bright_indirect');
  const [saving, setSaving] = useState(false);

  // Sync slider values whenever plant or scenario changes
  useEffect(() => {
    if (!plant) return;
    const prefs = plant.environmentalPreferences;
    const baseHum = latestEnv?.humidityPct ?? Math.round((prefs.humidityMin + prefs.humidityMax) / 2);
    const baseTemp = latestEnv?.temperatureC ?? Math.round((prefs.tempMinC + prefs.tempMaxC) / 2);
    const baseLight = latestEnv?.lightLevel ?? prefs.lightPreference;

    setWateringDays(
      scenario === 'reduce_watering'
        ? Math.round(prefs.wateringIntervalDays * 1.8)
        : scenario === 'increase_watering'
          ? Math.max(1, Math.round(prefs.wateringIntervalDays * 0.5))
          : prefs.wateringIntervalDays,
    );
    setHumidityPct(
      scenario === 'increase_humidity' ? Math.min(90, baseHum + 20) : baseHum,
    );
    setTemperatureC(
      scenario === 'change_temperature' ? Math.min(38, baseTemp + 6) : baseTemp,
    );
    setLightLevel(
      scenario === 'direct_sunlight'
        ? 'direct_sun'
        : scenario === 'reduce_sunlight'
          ? 'low'
          : baseLight,
    );
  }, [plant?.id, scenario]);

  const result = useMemo(() => {
    if (!plant) return null;
    return simulateScenario(plant, latestEnv, scenario, {
      wateringIntervalDays: wateringDays,
      humidityPct,
      temperatureC,
      lightLevel,
    });
  }, [plant, latestEnv, scenario, wateringDays, humidityPct, temperatureC, lightLevel]);

  if (!plant || !result) {
    return (
      <AppShell title="Plant Future Simulator" breadcrumb="Hypothetical rule-based scenarios">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center text-sm text-[#9BAE9F]">
          Register at least one plant digital twin to run hypothetical simulations.
        </div>
      </AppShell>
    );
  }

  const shiftTone =
    result.riskShift === 'improved'
      ? 'text-[#9BE564]'
      : result.riskShift === 'unchanged'
        ? 'text-[#F4F8F3]'
        : result.riskShift === 'elevated'
          ? 'text-[#F5B942]'
          : 'text-[#F16C6C]';

  const handleSave = async () => {
    setSaving(true);
    try {
      await saveSimulation(result);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Plant Future Simulator"
      breadcrumb="What-if care comparison · hypothetical estimates"
      actions={
        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A36A] px-3.5 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
        >
          <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
          Save scenario
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Controls */}
        <div className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-4">
          <div>
            <label htmlFor="sim-plant" className="block text-xs font-semibold text-[#F4F8F3]">
              Select plant twin
            </label>
            <select
              id="sim-plant"
              value={plant.id}
              onChange={(e) => setSelectedPlantId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            >
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.species})
                </option>
              ))}
            </select>
          </div>

          <div>
            <p className="text-xs font-semibold text-[#F4F8F3]">Choose scenario preset</p>
            <div className="mt-2 grid grid-cols-1 gap-1.5">
              {SCENARIOS.map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScenario(sc)}
                  className={`rounded-lg border px-3 py-2 text-left text-xs font-medium transition-colors ${
                    scenario === sc
                      ? 'border-[#9BE564] bg-[#16A36A]/20 text-[#9BE564]'
                      : 'border-white/[0.08] bg-white/[0.02] text-[#9BAE9F] hover:text-[#F4F8F3]'
                  }`}
                >
                  {SCENARIO_LABELS[sc]}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-4 border-t border-white/[0.07] pt-4">
            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-water" className="text-[#9BAE9F]">Watering interval</label>
                <span className="font-mono tabular-nums text-[#F4F8F3]">Every {wateringDays}d</span>
              </div>
              <input
                id="sim-water"
                type="range"
                min={2}
                max={24}
                value={wateringDays}
                onChange={(e) => setWateringDays(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#9BE564]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-humidity" className="text-[#9BAE9F]">Room humidity</label>
                <span className="font-mono tabular-nums text-[#F4F8F3]">{humidityPct}%</span>
              </div>
              <input
                id="sim-humidity"
                type="range"
                min={15}
                max={90}
                value={humidityPct}
                onChange={(e) => setHumidityPct(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#9BE564]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs">
                <label htmlFor="sim-temp" className="text-[#9BAE9F]">Ambient temperature</label>
                <span className="font-mono tabular-nums text-[#F4F8F3]">{formatTemp(temperatureC, settings.temperatureUnit)}</span>
              </div>
              <input
                id="sim-temp"
                type="range"
                min={10}
                max={38}
                value={temperatureC}
                onChange={(e) => setTemperatureC(Number(e.target.value))}
                className="mt-1.5 w-full accent-[#9BE564]"
              />
            </div>

            <div>
              <label htmlFor="sim-light" className="block text-xs text-[#9BAE9F]">Light exposure</label>
              <select
                id="sim-light"
                value={lightLevel}
                onChange={(e) => setLightLevel(e.target.value as LightLevel)}
                className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-xs text-[#F4F8F3]"
              >
                {Object.entries(LIGHT_LABELS).map(([k, v]) => (
                  <option key={k} value={k}>{v}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Chart & explanation */}
        <div className="space-y-5 lg:col-span-8">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <p className="inline-flex items-center gap-1.5 text-xs text-[#9BE564]">
                  <FlaskConical className="h-3.5 w-3.5" aria-hidden="true" />
                  Hypothetical 28-day comparison
                </p>
                <h2 className="mt-1 font-display text-2xl font-medium text-[#F4F8F3]">
                  {result.scenarioLabel}
                </h2>
              </div>
              <div className="text-right">
                <p className="text-[11px] text-[#9BAE9F]">Modeled risk shift</p>
                <p className={`text-base font-semibold capitalize ${shiftTone}`}>{result.riskShift}</p>
              </div>
            </div>

            <div className="mt-5 h-[260px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={result.trajectory} margin={{ top: 10, right: 14, left: -16, bottom: 0 }}>
                  <CartesianGrid stroke="rgba(244,248,243,0.06)" vertical={false} />
                  <XAxis dataKey="label" stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                  <YAxis
                    domain={[
                      (dataMin: number) => Math.max(10, Math.floor((dataMin - 12) / 10) * 10),
                      (dataMax: number) => Math.min(100, Math.ceil((dataMax + 6) / 10) * 10),
                    ]}
                    stroke="#9BAE9F"
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#06150F',
                      borderColor: 'rgba(155,229,100,0.22)',
                      borderRadius: '10px',
                      fontSize: '12px',
                      color: '#F4F8F3',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Line
                    type="monotone"
                    dataKey="baselineScore"
                    name="Current baseline"
                    stroke="#9BAE9F"
                    strokeWidth={2}
                    strokeDasharray="5 4"
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="scenarioScore"
                    name="Hypothetical scenario"
                    stroke={result.riskShift === 'improved' ? '#9BE564' : result.riskShift === 'critical' ? '#F16C6C' : '#F5B942'}
                    strokeWidth={2.5}
                    dot={{ r: 4 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>

            <p className="mt-4 text-sm leading-relaxed text-[#F4F8F3]/90">{result.outcomeSummary}</p>

            <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-4 text-xs md:grid-cols-2">
              <div>
                <p className="font-semibold text-[#F4F8F3]">Key risk changes</p>
                <ul className="mt-1.5 space-y-1 text-[#9BAE9F]">
                  {result.riskChanges.map((rc, i) => (
                    <li key={i}>• {rc}</li>
                  ))}
                </ul>
              </div>
              <div>
                <p className="font-semibold text-[#F4F8F3]">Recommended action</p>
                <p className="mt-1.5 leading-relaxed text-[#9BAE9F]">{result.recommendedAction}</p>
              </div>
            </div>

            <div className="mt-4 rounded-lg border border-[#F5B942]/25 bg-[#F5B942]/[0.05] px-4 py-2.5 text-[11.5px] leading-relaxed text-[#F5B942]">
              {result.uncertaintyDisclaimer}
            </div>
          </div>

          {simulations.length > 0 && (
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
              <h3 className="text-xs font-semibold text-[#F4F8F3]">Saved scenario history</h3>
              <div className="mt-3 divide-y divide-white/[0.06]">
                {simulations.slice(0, 5).map((s) => (
                  <div key={s.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs">
                    <div>
                      <span className="font-medium text-[#F4F8F3]">{s.scenarioLabel}</span>
                      <span className="text-[#9BAE9F]"> · {plants.find((p) => p.id === s.plantId)?.name ?? 'Plant'}</span>
                    </div>
                    <span className="capitalize text-[#9BE564]">{s.riskShift}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </AppShell>
  );
}
