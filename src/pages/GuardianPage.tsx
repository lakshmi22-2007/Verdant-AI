import { useMemo, useState } from 'react';
import { Check, RefreshCw, ShieldAlert, ShieldCheck } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useWorkspace } from '../context/WorkspaceContext';
import type { AlertStatus } from '../types/verdant';

export function GuardianPage() {
  const { plants, alerts, navigate, refreshAlertsForPlant, updateAlertStatus, pushToast } = useWorkspace();
  const [statusFilter, setStatusFilter] = useState<'all' | AlertStatus>('active');
  const [running, setRunning] = useState(false);

  const filtered = useMemo(
    () =>
      alerts
        .filter((a) => statusFilter === 'all' || a.status === statusFilter)
        .sort((a, b) => {
          const rank = { high: 0, moderate: 1, low: 2 };
          return rank[a.severity] - rank[b.severity];
        }),
    [alerts, statusFilter],
  );

  const runAllEvaluations = async () => {
    setRunning(true);
    try {
      for (const p of plants) {
        await refreshAlertsForPlant(p.id);
      }
      pushToast('success', 'Guardian scan complete', `Evaluated ${plants.length} digital twin${plants.length === 1 ? '' : 's'}.`);
    } finally {
      setRunning(false);
    }
  };

  return (
    <AppShell
      title="Predictive Guardian"
      breadcrumb="Explainable rule-based environmental risk engine"
      actions={
        <button
          type="button"
          disabled={running || plants.length === 0}
          onClick={runAllEvaluations}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A36A] px-3.5 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${running ? 'animate-spin' : ''}`} aria-hidden="true" />
          Re-evaluate all
        </button>
      }
    >
      {/* Important epistemic honesty note */}
      <div className="mb-6 rounded-xl border border-white/[0.08] bg-[#0D261C] px-5 py-3.5 text-xs leading-relaxed text-[#9BAE9F]">
        Alerts are computed from logged watering cadences, species environmental ranges, visible observation history, and recorded climate readings. Outdoor weather API values are clearly labeled and never treated as indoor soil moisture sensors.
      </div>

      {/* Filter tabs */}
      <div className="mb-6 inline-flex items-center gap-1 rounded-lg border border-white/[0.08] bg-[#0D261C] p-1">
        {(['active', 'acknowledged', 'resolved', 'all'] as const).map((s) => {
          const count = alerts.filter((a) => s === 'all' || a.status === s).length;
          return (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium capitalize transition-colors ${
                statusFilter === s ? 'bg-[#16A36A] text-[#071A13]' : 'text-[#9BAE9F] hover:text-[#F4F8F3]'
              }`}
            >
              {s} ({count})
            </button>
          );
        })}
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center">
          <ShieldCheck className="mx-auto h-8 w-8 text-[#9BE564]" aria-hidden="true" />
          <p className="mt-3 font-display text-xl font-medium text-[#F4F8F3]">
            No {statusFilter === 'all' ? '' : statusFilter} alerts
          </p>
          <p className="mt-1 text-xs text-[#9BAE9F]">
            All tracked plants are currently inside their configured comfort windows for this filter.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((alert) => {
            const plant = plants.find((p) => p.id === alert.plantId);
            const sevColor =
              alert.severity === 'high'
                ? 'text-[#F16C6C]'
                : alert.severity === 'moderate'
                  ? 'text-[#F5B942]'
                  : 'text-[#9BE564]';

            return (
              <article
                key={alert.id}
                className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 sm:p-6"
              >
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div>
                    <div className={`flex flex-wrap items-center gap-2 text-xs font-medium ${sevColor}`}>
                      <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                      <span className="capitalize">{alert.severity} severity</span>
                      <span className="text-[#9BAE9F]">· {alert.category.replace(/_/g, ' ')}</span>
                      <span className="text-[#9BAE9F]">· {alert.status}</span>
                    </div>
                    <h2 className="mt-1.5 font-display text-lg font-medium text-[#F4F8F3]">
                      {alert.title}
                    </h2>
                    {plant && (
                      <button
                        type="button"
                        onClick={() => navigate(`/plants/${plant.id}`)}
                        className="mt-0.5 text-xs text-[#9BE564] hover:underline"
                      >
                        {plant.name} ({plant.species})
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {alert.status === 'active' && (
                      <button
                        type="button"
                        onClick={() => updateAlertStatus(alert.id, 'acknowledged')}
                        className="rounded-lg border border-white/12 px-3 py-1.5 text-xs text-[#F4F8F3] hover:bg-white/[0.06]"
                      >
                        Acknowledge
                      </button>
                    )}
                    {alert.status !== 'resolved' && (
                      <button
                        type="button"
                        onClick={() => updateAlertStatus(alert.id, 'resolved')}
                        className="inline-flex items-center gap-1 rounded-lg bg-[#16A36A] px-3 py-1.5 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564]"
                      >
                        <Check className="h-3.5 w-3.5" aria-hidden="true" />
                        Resolve
                      </button>
                    )}
                  </div>
                </div>

                <p className="mt-3 text-sm leading-relaxed text-[#F4F8F3]/90">{alert.reason}</p>

                <div className="mt-4 grid grid-cols-1 gap-4 border-t border-white/[0.07] pt-4 text-xs md:grid-cols-2">
                  <div>
                    <p className="font-medium text-[#F4F8F3]">Supporting observations</p>
                    <ul className="mt-1.5 space-y-1 text-[#9BAE9F]">
                      {alert.supportingObservations.map((o, idx) => (
                        <li key={idx}>• {o}</li>
                      ))}
                    </ul>
                  </div>
                  <div>
                    <p className="font-medium text-[#F4F8F3]">Suggested preventive action</p>
                    <p className="mt-1.5 leading-relaxed text-[#9BAE9F]">{alert.recommendedAction}</p>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] pt-3 text-[11.5px] text-[#9BAE9F]">
                  <span>
                    Confidence {Math.round(alert.confidence * 100)}% · Source: {alert.dataSource.replace(/_/g, ' ')} · {alert.uncertaintyNote}
                  </span>
                  <span className="font-mono tabular-nums">
                    {new Date(alert.updatedAt).toLocaleString('en-US', { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}
                  </span>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </AppShell>
  );
}
