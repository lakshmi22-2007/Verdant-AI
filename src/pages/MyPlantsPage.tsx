import { useMemo, useState } from 'react';
import { Droplets, Plus, Search, Trash2, X } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { SPECIES_PRESETS } from '../lib/seedData';
import type { LightLevel, PlantProfile } from '../types/verdant';

export function MyPlantsPage() {
  const { plants, settings, navigate, addPlant, deletePlant, logCareActivity } = useWorkspace();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<'all' | 'healthy' | 'attention'>('all');
  const [showAdd, setShowAdd] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<PlantProfile | null>(null);

  // Add plant form state
  const [presetIdx, setPresetIdx] = useState(0);
  const [name, setName] = useState('');
  const [species, setSpecies] = useState(SPECIES_PRESETS[0].species);
  const [scientificName, setScientificName] = useState(SPECIES_PRESETS[0].scientificName);
  const [location, setLocation] = useState('Living Room Window');
  const [wateringIntervalDays, setWateringIntervalDays] = useState(SPECIES_PRESETS[0].preferences.wateringIntervalDays);
  const [lightPreference, setLightPreference] = useState<LightLevel>(SPECIES_PRESETS[0].preferences.lightPreference);
  const [ageMonths, setAgeMonths] = useState('');
  const [notes, setNotes] = useState('');
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return plants.filter((p) => {
      const matchesQuery =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.species.toLowerCase().includes(q) ||
        p.scientificName.toLowerCase().includes(q) ||
        p.location.toLowerCase().includes(q);
      const matchesStatus =
        filter === 'all' ||
        (filter === 'healthy' ? p.currentTwinState.healthScore >= 70 : p.currentTwinState.healthScore < 70);
      return matchesQuery && matchesStatus;
    });
  }, [plants, search, filter]);

  const applyPreset = (idx: number) => {
    setPresetIdx(idx);
    const p = SPECIES_PRESETS[idx];
    setSpecies(p.species);
    setScientificName(p.scientificName);
    setWateringIntervalDays(p.preferences.wateringIntervalDays);
    setLightPreference(p.preferences.lightPreference);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (name.trim().length < 2) {
      setFormError('Enter a plant nickname (at least 2 characters).');
      return;
    }
    if (species.trim().length < 2) {
      setFormError('Enter a species name.');
      return;
    }
    if (wateringIntervalDays < 1 || wateringIntervalDays > 45) {
      setFormError('Watering interval must be between 1 and 45 days.');
      return;
    }

    setSubmitting(true);
    try {
      const basePrefs = SPECIES_PRESETS[presetIdx].preferences;
      const created = await addPlant({
        name: name.trim(),
        species: species.trim(),
        scientificName: scientificName.trim() || species.trim(),
        imageUrl: SPECIES_PRESETS[presetIdx].imageUrl,
        location: location.trim() || 'Indoor Zone',
        ...(ageMonths ? { estimatedAgeMonths: Math.max(0, Math.round(Number(ageMonths))) } : {}),
        notes: notes.trim(),
        environmentalPreferences: {
          ...basePrefs,
          wateringIntervalDays: Math.round(wateringIntervalDays),
          lightPreference,
        },
      });
      setShowAdd(false);
      setName('');
      setNotes('');
      setAgeMonths('');
      navigate(`/plants/${created.id}`);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to save plant.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AppShell
      title="My Plants"
      breadcrumb={`${plants.length} registered digital twin${plants.length === 1 ? '' : 's'}`}
      actions={
        <button
          type="button"
          onClick={() => setShowAdd(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#16A36A] px-3.5 text-xs font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] whitespace-nowrap"
        >
          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          Add plant
        </button>
      }
    >
      {/* Search and segmented status filter */}
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative w-full max-w-sm">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9BAE9F]" aria-hidden="true" />
          <label htmlFor="plant-search" className="sr-only">Search plants</label>
          <input
            id="plant-search"
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name, species, or room..."
            className="w-full rounded-lg border border-white/12 bg-[#0D261C] py-2 pl-9 pr-3 text-sm text-[#F4F8F3] placeholder:text-[#9BAE9F]/60 focus:border-[#9BE564] focus:outline-none"
          />
        </div>

        <div className="inline-flex items-center gap-1 self-start rounded-lg bg-[#0D261C] p-1 border border-white/[0.08]">
          {[
            { id: 'all' as const, label: `All (${plants.length})` },
            { id: 'healthy' as const, label: 'Healthy' },
            { id: 'attention' as const, label: 'Needs attention' },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                filter === tab.id ? 'bg-[#16A36A] text-[#071A13]' : 'text-[#9BAE9F] hover:text-[#F4F8F3]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center">
          <p className="font-display text-xl font-medium text-[#F4F8F3]">No matching plants</p>
          <p className="mt-2 text-sm text-[#9BAE9F]">Adjust your search filter or register a new plant twin.</p>
          <button
            type="button"
            onClick={() => {
              setSearch('');
              setFilter('all');
              setShowAdd(true);
            }}
            className="mt-5 rounded-lg bg-[#16A36A] px-4 py-2 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564]"
          >
            Add plant
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((plant) => {
            const state = plant.currentTwinState;
            const lastWater = state.lastWateredAt
              ? new Date(state.lastWateredAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
              : 'Not logged';

            return (
              <article
                key={plant.id}
                className="flex flex-col overflow-hidden rounded-xl border border-white/[0.08] bg-[#0D261C] transition-colors hover:border-[#9BE564]/30"
              >
                <button
                  type="button"
                  onClick={() => navigate(`/plants/${plant.id}`)}
                  className="block h-48 w-full overflow-hidden text-left"
                >
                  <BotanicalImage src={plant.imageUrl} alt={plant.name} className="h-full w-full" />
                </button>
                <div className="flex flex-1 flex-col p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <button
                        type="button"
                        onClick={() => navigate(`/plants/${plant.id}`)}
                        className="truncate font-display text-lg font-medium text-[#F4F8F3] hover:text-[#9BE564]"
                      >
                        {plant.name}
                      </button>
                      <p className="truncate text-xs text-[#9BAE9F]">
                        {settings.showScientificNames ? plant.scientificName : plant.species} · {plant.location}
                      </p>
                    </div>
                    <span
                      className={`font-mono text-lg font-medium tabular-nums ${
                        state.healthScore >= 75
                          ? 'text-[#9BE564]'
                          : state.healthScore >= 58
                            ? 'text-[#F5B942]'
                            : 'text-[#F16C6C]'
                      }`}
                    >
                      {state.healthScore}
                    </span>
                  </div>

                  <p className="mt-3 text-xs text-[#9BAE9F]">
                    Last watered: {lastWater} · Cycle: {plant.environmentalPreferences.wateringIntervalDays}d
                  </p>

                  <div className="mt-5 flex items-center justify-between gap-2 border-t border-white/[0.07] pt-3.5">
                    <button
                      type="button"
                      onClick={() => navigate(`/plants/${plant.id}`)}
                      className="text-xs font-medium text-[#9BE564] hover:underline"
                    >
                      Open twin
                    </button>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() =>
                          logCareActivity(
                            plant.id,
                            'watering',
                            'Watered from My Plants view',
                            plant.environmentalPreferences.typicalWaterMl,
                          )
                        }
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-white/12 px-2.5 text-xs text-[#F4F8F3] hover:border-[#9BE564]/40 hover:text-[#9BE564]"
                      >
                        <Droplets className="h-3.5 w-3.5" aria-hidden="true" />
                        Water
                      </button>
                      <button
                        type="button"
                        aria-label={`Delete ${plant.name}`}
                        onClick={() => setConfirmDelete(plant)}
                        className="flex h-8 w-8 items-center justify-center rounded-lg border border-white/10 text-[#9BAE9F] hover:border-[#F16C6C]/40 hover:text-[#F16C6C]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Add plant modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close modal"
            onClick={() => setShowAdd(false)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-plant-title"
            className="relative z-10 max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-white/12 bg-[#0D261C] p-6"
          >
            <div className="flex items-center justify-between">
              <h2 id="add-plant-title" className="font-display text-xl font-medium text-[#F4F8F3]">
                Register a plant digital twin
              </h2>
              <button
                type="button"
                aria-label="Close"
                onClick={() => setShowAdd(false)}
                className="rounded-lg p-1.5 text-[#9BAE9F] hover:text-[#F4F8F3]"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#9BAE9F]">Species template</label>
                <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {SPECIES_PRESETS.map((preset, idx) => (
                    <button
                      key={preset.species}
                      type="button"
                      onClick={() => applyPreset(idx)}
                      className={`rounded-lg border px-2.5 py-2 text-left text-xs transition-colors ${
                        presetIdx === idx
                          ? 'border-[#9BE564] bg-[#16A36A]/20 text-[#9BE564]'
                          : 'border-white/10 bg-white/[0.02] text-[#9BAE9F] hover:text-[#F4F8F3]'
                      }`}
                    >
                      {preset.species.split('(')[0].trim()}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-plant-name" className="block text-xs font-medium text-[#9BAE9F]">
                    Nickname *
                  </label>
                  <input
                    id="new-plant-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Kitchen Pothos"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-plant-location" className="block text-xs font-medium text-[#9BAE9F]">
                    Room / placement
                  </label>
                  <input
                    id="new-plant-location"
                    type="text"
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="East Window Shelf"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="new-plant-species" className="block text-xs font-medium text-[#9BAE9F]">
                    Common species
                  </label>
                  <input
                    id="new-plant-species"
                    type="text"
                    value={species}
                    onChange={(e) => setSpecies(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-plant-scientific" className="block text-xs font-medium text-[#9BAE9F]">
                    Scientific name
                  </label>
                  <input
                    id="new-plant-scientific"
                    type="text"
                    value={scientificName}
                    onChange={(e) => setScientificName(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label htmlFor="new-plant-interval" className="block text-xs font-medium text-[#9BAE9F]">
                    Water every (days)
                  </label>
                  <input
                    id="new-plant-interval"
                    type="number"
                    min={1}
                    max={45}
                    value={wateringIntervalDays}
                    onChange={(e) => setWateringIntervalDays(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
                <div>
                  <label htmlFor="new-plant-light" className="block text-xs font-medium text-[#9BAE9F]">
                    Light target
                  </label>
                  <select
                    id="new-plant-light"
                    value={lightPreference}
                    onChange={(e) => setLightPreference(e.target.value as LightLevel)}
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-2.5 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  >
                    <option value="low">Low light</option>
                    <option value="medium_indirect">Medium indirect</option>
                    <option value="bright_indirect">Bright indirect</option>
                    <option value="direct_sun">Direct sun</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="new-plant-age" className="block text-xs font-medium text-[#9BAE9F]">
                    Age (months)
                  </label>
                  <input
                    id="new-plant-age"
                    type="number"
                    min={0}
                    max={600}
                    value={ageMonths}
                    onChange={(e) => setAgeMonths(e.target.value)}
                    placeholder="Optional"
                    className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="new-plant-notes" className="block text-xs font-medium text-[#9BAE9F]">
                  Care notes (soil, pot type)
                </label>
                <textarea
                  id="new-plant-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional potting mix or location details"
                  className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3] focus:border-[#9BE564] focus:outline-none"
                />
              </div>

              {formError && (
                <p role="alert" className="text-xs text-[#F16C6C]">{formError}</p>
              )}

              <div className="flex items-center justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAdd(false)}
                  className="rounded-lg border border-white/12 px-4 py-2 text-xs font-medium text-[#9BAE9F] hover:text-[#F4F8F3]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="rounded-lg bg-[#16A36A] px-5 py-2 text-xs font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
                >
                  {submitting ? 'Saving...' : 'Create Digital Twin'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete confirmation modal */}
      {confirmDelete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Cancel deletion"
            onClick={() => setConfirmDelete(null)}
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
          />
          <div role="dialog" aria-modal="true" className="relative z-10 w-full max-w-sm rounded-2xl border border-[#F16C6C]/30 bg-[#0D261C] p-6">
            <h2 className="font-display text-lg font-medium text-[#F4F8F3]">
              Delete {confirmDelete.name}?
            </h2>
            <p className="mt-2 text-xs leading-relaxed text-[#9BAE9F]">
              This will permanently remove the digital twin and all linked observations, care logs, alerts, and journal entries.
            </p>
            <div className="mt-5 flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setConfirmDelete(null)}
                className="rounded-lg border border-white/12 px-3.5 py-2 text-xs text-[#9BAE9F] hover:text-[#F4F8F3]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={async () => {
                  const id = confirmDelete.id;
                  setConfirmDelete(null);
                  await deletePlant(id);
                }}
                className="rounded-lg bg-[#F16C6C] px-4 py-2 text-xs font-semibold text-[#071A13] hover:opacity-90"
              >
                Delete twin
              </button>
            </div>
          </div>
        </div>
      )}
    </AppShell>
  );
}
