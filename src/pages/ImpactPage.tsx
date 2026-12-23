import { useMemo } from 'react';
import { Award, CheckCircle2, Droplets, Leaf, Sprout } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useWorkspace } from '../context/WorkspaceContext';
import { computeGreenImpact } from '../lib/botanicalEngine';

export function ImpactPage() {
  const { plants, careLogs, observations, isDemoMode, navigate } = useWorkspace();

  const summary = useMemo(
    () => computeGreenImpact(plants, careLogs, observations),
    [plants, careLogs, observations],
  );

  return (
    <AppShell
      title="Green Impact"
      breadcrumb={`Transparent sustainability ledger${isDemoMode ? ' · Demo workspace data' : ''}`}
    >
      {/* Top KPI Grid */}
      <section className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
          <Sprout className="h-4 w-4 text-[#9BE564]" aria-hidden="true" />
          <p className="mt-3 text-xs text-[#9BAE9F]">Plants maintained</p>
          <p className="mt-1 font-mono text-3xl font-medium tabular-nums text-[#F4F8F3]">
            {summary.totalPlantsMaintained}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
          <Leaf className="h-4 w-4 text-[#9BE564]" aria-hidden="true" />
          <p className="mt-3 text-xs text-[#9BAE9F]">Verified recoveries</p>
          <p className="mt-1 font-mono text-3xl font-medium tabular-nums text-[#9BE564]">
            {summary.plantsRecoveredCount}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
          <Droplets className="h-4 w-4 text-[#9BE564]" aria-hidden="true" />
          <p className="mt-3 text-xs text-[#9BAE9F]">Est. water saved</p>
          <p className="mt-1 font-mono text-3xl font-medium tabular-nums text-[#F4F8F3]">
            {summary.waterSavedEstimateMl !== null ? `${summary.waterSavedEstimateMl} mL` : '—'}
          </p>
        </div>

        <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
          <Award className="h-4 w-4 text-[#9BE564]" aria-hidden="true" />
          <p className="mt-3 text-xs text-[#9BAE9F]">Active care streak</p>
          <p className="mt-1 font-mono text-3xl font-medium tabular-nums text-[#F4F8F3]">
            {summary.careStreakDays}d
          </p>
        </div>
      </section>

      {/* Transparent Methodology */}
      <section className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[#F4F8F3]">Water-saving estimate methodology</h2>
          <p className="mt-2 text-xs leading-relaxed text-[#9BAE9F]">{summary.waterSavingsFormula}</p>
          <p className="mt-3 text-xs text-[#F5B942]">
            Always labeled as an estimate — never claimed as metered municipal water conservation.
          </p>
        </div>

        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-6">
          <h2 className="text-sm font-semibold text-[#F4F8F3]">Verified plant recoveries</h2>
          {summary.recoveryEvidence.length === 0 ? (
            <p className="mt-2 text-xs leading-relaxed text-[#9BAE9F]">
              No plants currently meet the strict recovery criterion (observation lifting from below 70 to 72+ with at least a +12-point improvement).
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {summary.recoveryEvidence.map((rec) => (
                <li key={rec.plantId} className="flex items-center justify-between gap-3 rounded-lg border border-white/[0.07] bg-white/[0.02] px-4 py-2.5 text-xs">
                  <button
                    type="button"
                    onClick={() => navigate(`/plants/${rec.plantId}`)}
                    className="font-medium text-[#F4F8F3] hover:text-[#9BE564]"
                  >
                    {rec.plantName}
                  </button>
                  <span className="font-mono tabular-nums text-[#9BE564]">
                    {rec.fromScore} → {rec.toScore} (+{rec.toScore - rec.fromScore})
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* Achievement Badges */}
      <section className="mt-8">
        <h2 className="font-display text-xl font-medium text-[#F4F8F3]">Achievement milestones</h2>
        <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {summary.badges.map((badge) => {
            const pct = Math.min(100, Math.round((badge.progressCurrent / Math.max(1, badge.progressTarget)) * 100));
            return (
              <div
                key={badge.id}
                className={`rounded-xl border p-5 ${
                  badge.earned
                    ? 'border-[#16A36A]/45 bg-[#0D261C]'
                    : 'border-white/[0.08] bg-[#0D261C]/55'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-[#F4F8F3]">{badge.title}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#9BAE9F]">{badge.description}</p>
                  </div>
                  {badge.earned && (
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-[#9BE564]" aria-label="Earned" />
                  )}
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-[#9BAE9F]">
                    <span>{badge.criteria}</span>
                    <span className="font-mono tabular-nums">
                      {badge.progressCurrent}/{badge.progressTarget}
                    </span>
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/[0.08]">
                    <div
                      className={`h-full rounded-full transition-all ${badge.earned ? 'bg-[#9BE564]' : 'bg-[#16A36A]/60'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>
    </AppShell>
  );
}
