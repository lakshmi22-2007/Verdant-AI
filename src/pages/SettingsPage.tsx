import { useState } from 'react';
import { Download, RotateCcw, Save } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useWorkspace } from '../context/WorkspaceContext';

export function SettingsPage() {
  const {
    session,
    isDemoMode,
    settings,
    integrations,
    plants,
    observations,
    careLogs,
    environmentLogs,
    alerts,
    journal,
    updateSettings,
    resetDemoData,
    logout,
    pushToast,
  } = useWorkspace();

  const [displayName, setDisplayName] = useState(settings.displayName);
  const [defaultLocation, setDefaultLocation] = useState(settings.defaultLocation);
  const [temperatureUnit, setTemperatureUnit] = useState<'C' | 'F'>(settings.temperatureUnit);
  const [showScientificNames, setShowScientificNames] = useState(settings.showScientificNames);
  const [saving, setSaving] = useState(false);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (displayName.trim().length < 2) {
      pushToast('error', 'Display name must be at least 2 characters.');
      return;
    }
    setSaving(true);
    try {
      await updateSettings({
        displayName: displayName.trim(),
        defaultLocation: defaultLocation.trim(),
        temperatureUnit,
        showScientificNames,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      mode: isDemoMode ? 'demo' : 'live',
      plants,
      observations,
      careLogs,
      environmentLogs,
      alerts,
      journal,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `verdant-ai-export-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    pushToast('success', 'Export downloaded', 'Saved your workspace records as JSON.');
  };

  return (
    <AppShell title="Settings" breadcrumb={isDemoMode ? 'Demo workspace preferences' : session?.email || 'Account preferences'}>
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form onSubmit={handleSave} className="space-y-5 rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-7">
          <h2 className="text-sm font-semibold text-[#F4F8F3]">Profile & display preferences</h2>

          <div>
            <label htmlFor="set-name" className="block text-xs text-[#9BAE9F]">Display name</label>
            <input
              id="set-name"
              type="text"
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            />
          </div>

          <div>
            <label htmlFor="set-location" className="block text-xs text-[#9BAE9F]">Default weather city</label>
            <input
              id="set-location"
              type="text"
              value={defaultLocation}
              onChange={(e) => setDefaultLocation(e.target.value)}
              placeholder="Portland, OR"
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            />
          </div>

          <div>
            <label htmlFor="set-unit" className="block text-xs text-[#9BAE9F]">Temperature unit</label>
            <select
              id="set-unit"
              value={temperatureUnit}
              onChange={(e) => setTemperatureUnit(e.target.value as 'C' | 'F')}
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            >
              <option value="C">Celsius (°C)</option>
              <option value="F">Fahrenheit (°F)</option>
            </select>
          </div>

          <label className="flex items-center gap-3 text-sm text-[#F4F8F3]">
            <input
              type="checkbox"
              checked={showScientificNames}
              onChange={(e) => setShowScientificNames(e.target.checked)}
              className="h-4 w-4 rounded accent-[#16A36A]"
            />
            Show botanical scientific names in plant lists
          </label>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-[#16A36A] px-5 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
          >
            <Save className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save preferences'}
          </button>
        </form>

        <div className="space-y-5 lg:col-span-5">
          <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
            <h2 className="text-sm font-semibold text-[#F4F8F3]">Connected services</h2>
            <p className="mt-1 text-xs text-[#9BAE9F]">
              API keys are configured server-side in environment secrets and never exposed in the browser.
            </p>
            <dl className="mt-4 space-y-2.5 text-xs">
              {[
                { name: 'Cloud Firestore & Auth', active: integrations.firebaseConfigured },
                { name: 'Gemini Vision & Copilot', active: integrations.geminiConfigured },
                { name: 'PlantNet Species API', active: integrations.plantNetConfigured },
                { name: 'OpenWeather API', active: integrations.openWeatherConfigured },
              ].map((svc) => (
                <div key={svc.name} className="flex items-center justify-between gap-2 border-b border-white/[0.06] pb-2 last:border-b-0 last:pb-0">
                  <dt className="text-[#F4F8F3]">{svc.name}</dt>
                  <dd className={svc.active ? 'text-[#9BE564]' : 'text-[#F5B942]'}>
                    {svc.active ? 'Connected' : 'Not configured'}
                  </dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="space-y-3 rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
            <h2 className="text-sm font-semibold text-[#F4F8F3]">Workspace actions</h2>
            <button
              type="button"
              onClick={handleExport}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/12 px-4 py-2.5 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export plant records (JSON)
            </button>
            {isDemoMode && (
              <button
                type="button"
                onClick={resetDemoData}
                className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#F5B942]/35 px-4 py-2.5 text-xs font-medium text-[#F5B942] hover:bg-[#F5B942]/10"
              >
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                Reset demo sample data
              </button>
            )}
            <button
              type="button"
              onClick={logout}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-[#F16C6C]/35 px-4 py-2.5 text-xs font-medium text-[#F16C6C] hover:bg-[#F16C6C]/10"
            >
              {isDemoMode ? 'Exit demo workspace' : 'Sign out'}
            </button>
          </div>
        </div>
      </div>
    </AppShell>
  );
}
