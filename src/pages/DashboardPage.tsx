import { useMemo } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Camera, Droplets, Plus, ShieldAlert } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeGreenImpact, DAY_MS, formatTemp } from '../lib/botanicalEngine';

export function DashboardPage() {
  const {
    session,
    plants,
    observations,
    careLogs,
    environmentLogs,
    alerts,
    settings,
    isDemoMode,
    loadingData,
    navigate,
    logCareActivity,
    seedSamplePlantsIntoLiveAccount,
  } = useWorkspace();

  const impact = useMemo(
    () => computeGreenImpact(plants, careLogs, observations),
    [plants, careLogs, observations],
  );

  const activeAlerts = useMemo(
    () => alerts.filter((a) => a.status === 'active').slice(0, 4),
    [alerts],
  );

  // Average plant health trend across recorded observation dates
  const healthTrendData = useMemo(() => {
    const byDate = new Map<string, number[]>();
    [...observations]
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime())
      .forEach((obs) => {
        const label = new Date(obs.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
        const list = byDate.get(label) ?? [];
        list.push(obs.healthEstimate);
        byDate.set(label, list);
      });
    return Array.from(byDate.entries()).map(([date, scores]) => ({
      date,
      avgScore: Math.round(scores.reduce((a, b) => a + b, 0) / scores.length),
      checks: scores.length,
    }));
  }, [observations]);

  // Watering activity last 14 days grouped into 7 two-day buckets
  const wateringActivityData = useMemo(() => {
    const now = Date.now();
    const buckets: { label: string; volumeMl: number; events: number }[] = [];
    for (let i = 6; i >= 0; i--) {
      const start = now - (i * 2 + 2) * DAY_MS;
      const end = now - i * 2 * DAY_MS;
      const label = i === 0 ? 'Now' : `${i * 2}d ago`;
      const logs = careLogs.filter((l) => {
        if (l.activityType !== 'watering') return false;
        const t = new Date(l.createdAt).getTime();
        return t >= start && t <= end;
      });
      buckets.push({
        label,
        volumeMl: logs.reduce((acc, l) => acc + (l.quantityMl ?? 0), 0),
        events: logs.length,
      });
    }
    return buckets;
  }, [careLogs]);

  // Upcoming care reminders computed strictly from watering interval vs last log
  const reminders = useMemo(() => {
    const now = Date.now();
    return plants
      .map((plant) => {
        const lastWater = careLogs
          .filter((c) => c.plantId === plant.id && c.activityType === 'watering')
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
        const daysSince = lastWater ? (now - new Date(lastWater.createdAt).getTime()) / DAY_MS : plant.environmentalPreferences.wateringIntervalDays + 1;
        const daysUntil = Math.round((plant.environmentalPreferences.wateringIntervalDays - daysSince) * 10) / 10;
        return { plant, daysUntil, lastWaterAt: lastWater?.createdAt ?? null };
      })
      .sort((a, b) => a.daysUntil - b.daysUntil)
      .slice(0, 4);
  }, [plants, careLogs]);

  const recentFeed = useMemo(() => {
    const items = [
      ...observations.map((o) => ({
        id: o.id,
        plantId: o.plantId,
        type: 'Observation',
        detail: `${plants.find((p) => p.id === o.plantId)?.name ?? 'Plant'} checked · ${o.healthEstimate}/100`,
        createdAt: o.createdAt,
      })),
      ...careLogs.map((c) => ({
        id: c.id,
        plantId: c.plantId,
        type: c.activityType[0].toUpperCase() + c.activityType.slice(1),
        detail: `${plants.find((p) => p.id === c.plantId)?.name ?? 'Plant'} · ${c.notes}`,
        createdAt: c.createdAt,
      })),
    ];
    return items.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 6);
  }, [observations, careLogs, plants]);

  const todayFormatted = new Date().toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });

  const latestEnv = [...environmentLogs].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  )[0];

  return (
    <AppShell
      title={`Welcome, ${(session?.displayName || 'Grower').split(' ')[0]}`}
      breadcrumb={`${todayFormatted}${isDemoMode ? ' · Demo' : ''}`}
      actions={
        <>
          <button
            type="button"
            onClick={() => navigate('/scanner')}
            aria-label="Scan plant"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 bg-white/[0.03] px-2.5 sm:px-3.5 text-xs font-medium text-[#F4F8F3] transition-colors hover:bg-white/[0.08] whitespace-nowrap shrink-0"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Scan plant</span>
          </button>
          <button
            type="button"
            onClick={() => navigate('/plants')}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A36A] px-3 sm:px-3.5 text-xs font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Add<span className="hidden sm:inline"> plant</span></span>
          </button>
        </>
      }
    >
      {loadingData ? (
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-xl border border-white/[0.06] bg-[#0D261C]" />
          ))}
        </div>
      ) : plants.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center">
          <h2 className="font-display text-2xl font-medium text-[#F4F8F3]">
            Register your first plant digital twin
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm text-[#9BAE9F]">
            Add a plant manually, run the AI Plant Scanner on a photo, or populate 3 starter twins to explore the dashboard.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => navigate('/plants')}
              className="rounded-lg bg-[#16A36A] px-5 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564]"
            >
              Add my first plant
            </button>
            <button
              type="button"
              onClick={() => navigate('/scanner')}
              className="rounded-lg border border-white/15 px-5 py-2.5 text-sm font-medium text-[#F4F8F3] hover:bg-white/[0.06]"
            >
              Scan a photo
            </button>
            {!isDemoMode && (
              <button
                type="button"
                onClick={seedSamplePlantsIntoLiveAccount}
                className="rounded-lg border border-[#9BE564]/30 px-5 py-2.5 text-sm font-medium text-[#9BE564] hover:bg-[#9BE564]/10"
              >
                Load 3 starter plants
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-8">
          {/* Metric cards */}
          <section aria-label="Collection summary metrics" className="grid grid-cols-2 gap-4 lg:grid-cols-4">
            {[
              { label: 'Total Plants', value: impact.totalPlantsMaintained, note: 'Active digital twins', accent: 'text-[#F4F8F3]' },
              { label: 'Healthy Plants', value: impact.healthyPlantsCount, note: 'Health index ≥ 75', accent: 'text-[#9BE564]' },
              { label: 'Needs Attention', value: impact.plantsNeedingAttentionCount, note: 'Health index < 65', accent: impact.plantsNeedingAttentionCount > 0 ? 'text-[#F5B942]' : 'text-[#F4F8F3]' },
              { label: 'Plants Rescued', value: impact.plantsRecoveredCount, note: 'Verified +12 pt recovery', accent: 'text-[#16A36A]' },
            ].map((m) => (
              <div key={m.label} className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
                <p className="text-xs text-[#9BAE9F]">{m.label}</p>
                <p className={`mt-2 font-mono text-3xl font-medium tabular-nums ${m.accent}`}>{m.value}</p>
                <p className="mt-1 text-[11.5px] text-[#9BAE9F]/80">{m.note}</p>
              </div>
            ))}
          </section>

          {/* Charts row */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 lg:col-span-7">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F8F3]">Plant health trend</h2>
                  <p className="text-xs text-[#9BAE9F]">Mean visual observation score over recorded checks</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#9BAE9F] whitespace-nowrap shrink-0">{observations.length} checks</span>
              </div>
              {healthTrendData.length > 0 ? (
                <div className="h-[220px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={healthTrendData} margin={{ top: 6, right: 8, left: -18, bottom: 0 }}>
                      <defs>
                        <linearGradient id="verdantHealthFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#9BE564" stopOpacity={0.28} />
                          <stop offset="95%" stopColor="#16A36A" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="rgba(244,248,243,0.06)" vertical={false} />
                      <XAxis dataKey="date" stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                      <YAxis domain={[30, 100]} stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: '#06150F',
                          borderColor: 'rgba(155,229,100,0.22)',
                          borderRadius: '10px',
                          fontSize: '12px',
                          color: '#F4F8F3',
                        }}
                      />
                      <Area
                        type="monotone"
                        dataKey="avgScore"
                        name="Mean health"
                        stroke="#9BE564"
                        strokeWidth={2}
                        fill="url(#verdantHealthFill)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <p className="py-16 text-center text-xs text-[#9BAE9F]">Log plant observations to plot trend history.</p>
              )}
            </div>

            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 lg:col-span-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F8F3]">Watering activity</h2>
                  <p className="text-xs text-[#9BAE9F]">Volume logged across the past 14 days</p>
                </div>
                <span className="font-mono text-xs tabular-nums text-[#9BAE9F]">mL</span>
              </div>
              <div className="h-[220px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={wateringActivityData} margin={{ top: 6, right: 6, left: -16, bottom: 0 }}>
                    <CartesianGrid stroke="rgba(244,248,243,0.06)" vertical={false} />
                    <XAxis dataKey="label" stroke="#9BAE9F" fontSize={10} tickLine={false} axisLine={false} />
                    <YAxis stroke="#9BAE9F" fontSize={11} tickLine={false} axisLine={false} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#06150F',
                        borderColor: 'rgba(155,229,100,0.22)',
                        borderRadius: '10px',
                        fontSize: '12px',
                        color: '#F4F8F3',
                      }}
                    />
                    <Bar dataKey="volumeMl" name="Water (mL)" fill="#16A36A" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>
          </section>

          {/* My Plants preview */}
          <section>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-display text-xl font-medium text-[#F4F8F3]">My Plants</h2>
              <button
                type="button"
                onClick={() => navigate('/plants')}
                className="inline-flex items-center gap-1 text-xs font-medium text-[#9BE564] hover:underline"
              >
                View all
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {plants.slice(0, 3).map((plant) => {
                const statusLabel =
                  plant.currentTwinState.healthScore >= 82
                    ? 'Thriving'
                    : plant.currentTwinState.healthScore >= 65
                      ? 'Stable'
                      : 'Needs attention';
                const statusColor =
                  plant.currentTwinState.healthScore >= 65 ? 'text-[#9BE564]' : 'text-[#F5B942]';

                return (
                  <button
                    key={plant.id}
                    type="button"
                    onClick={() => navigate(`/plants/${plant.id}`)}
                    className="group flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D261C] text-left transition-colors hover:border-[#9BE564]/35"
                  >
                    <div className="relative h-44 w-full overflow-hidden">
                      <BotanicalImage
                        src={plant.imageUrl}
                        alt={plant.name}
                        className="h-full w-full transition-transform duration-300 group-hover:scale-[1.02]"
                      />
                    </div>
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <p className={`text-xs ${statusColor}`}>
                          {statusLabel} · Confidence {Math.round(plant.currentTwinState.confidence * 100)}%
                        </p>
                        <h3 className="mt-1 font-display text-lg font-medium text-[#F4F8F3]">{plant.name}</h3>
                        <p className="text-xs text-[#9BAE9F]">
                          {settings.showScientificNames ? plant.scientificName : plant.species} · {plant.location}
                        </p>
                      </div>
                      <div className="mt-4 flex items-center justify-between border-t border-white/[0.07] pt-3">
                        <span className="text-xs text-[#9BAE9F]">Health index</span>
                        <span className="font-mono text-base font-medium tabular-nums text-[#F4F8F3]">
                          {plant.currentTwinState.healthScore}/100
                        </span>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Bottom operational grid: Care reminders, Guardian insights, Activity */}
          <section className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Care Reminders */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 lg:col-span-4">
              <h2 className="text-sm font-semibold text-[#F4F8F3]">Upcoming care reminders</h2>
              <p className="mt-0.5 text-xs text-[#9BAE9F]">Computed from watering intervals</p>
              <div className="mt-4 divide-y divide-white/[0.06]">
                {reminders.map(({ plant, daysUntil }) => {
                  const overdue = daysUntil <= 0;
                  return (
                    <div key={plant.id} className="flex items-center justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <button
                          type="button"
                          onClick={() => navigate(`/plants/${plant.id}`)}
                          className="truncate text-left text-sm font-medium text-[#F4F8F3] hover:text-[#9BE564]"
                        >
                          {plant.name}
                        </button>
                        <p className={`text-xs ${overdue ? 'text-[#F5B942]' : 'text-[#9BAE9F]'}`}>
                          {overdue
                            ? `Overdue by ${Math.abs(daysUntil).toFixed(1)}d`
                            : `Due in ${daysUntil.toFixed(1)}d`}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          logCareActivity(
                            plant.id,
                            'watering',
                            'Quick dashboard watering log',
                            plant.environmentalPreferences.typicalWaterMl,
                          )
                        }
                        className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-white/12 px-2.5 text-xs font-medium text-[#F4F8F3] transition-colors hover:border-[#9BE564]/45 hover:text-[#9BE564]"
                      >
                        <Droplets className="h-3 w-3" aria-hidden="true" />
                        Water
                      </button>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Environmental & Guardian Insights */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 lg:col-span-4">
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F8F3]">Environmental insights</h2>
                  <p className="mt-0.5 text-xs text-[#9BAE9F]">
                    {latestEnv
                      ? `${formatTemp(latestEnv.temperatureC, settings.temperatureUnit)} · ${latestEnv.humidityPct}% RH (${latestEnv.source === 'sensor' ? 'sensor' : latestEnv.source === 'weather_api' ? 'outdoor weather' : 'manual'})`
                      : 'No room reading logged'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => navigate('/guardian')}
                  className="text-xs text-[#9BE564] hover:underline"
                >
                  Open
                </button>
              </div>
              <div className="mt-4 space-y-3">
                {activeAlerts.length === 0 ? (
                  <p className="py-6 text-xs text-[#9BAE9F]">No active risk alerts right now.</p>
                ) : (
                  activeAlerts.map((alert) => {
                    const plant = plants.find((p) => p.id === alert.plantId);
                    const tone =
                      alert.severity === 'high'
                        ? 'text-[#F16C6C]'
                        : alert.severity === 'moderate'
                          ? 'text-[#F5B942]'
                          : 'text-[#9BE564]';
                    return (
                      <button
                        key={alert.id}
                        type="button"
                        onClick={() => navigate('/guardian')}
                        className="block w-full rounded-lg border border-white/[0.06] bg-white/[0.02] p-3 text-left transition-colors hover:bg-white/[0.05]"
                      >
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className={`inline-flex items-center gap-1 font-medium ${tone}`}>
                            <ShieldAlert className="h-3.5 w-3.5" aria-hidden="true" />
                            {alert.severity}
                          </span>
                          <span className="truncate text-[#9BAE9F]">{plant?.name}</span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-[#F4F8F3]">{alert.title}</p>
                      </button>
                    );
                  })
                )}
              </div>
            </div>

            {/* Recent activity feed */}
            <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 lg:col-span-4">
              <h2 className="text-sm font-semibold text-[#F4F8F3]">Recent activity</h2>
              <p className="mt-0.5 text-xs text-[#9BAE9F]">Observations and logged care events</p>
              <div className="mt-4 divide-y divide-white/[0.06]">
                {recentFeed.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(`/plants/${item.plantId}`)}
                    className="block w-full py-2.5 text-left transition-colors hover:opacity-85"
                  >
                    <p className="text-[11.5px] text-[#9BE564]">
                      {item.type} · {new Date(item.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                    </p>
                    <p className="mt-0.5 truncate text-xs text-[#F4F8F3]">{item.detail}</p>
                  </button>
                ))}
              </div>
            </div>
          </section>
        </div>
      )}
    </AppShell>
  );
}
