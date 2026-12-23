import { useMemo, useRef, useState } from 'react';
import { Plus, Trash2, Upload } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import { validateImageUpload } from '../lib/botanicalEngine';
import type { GrowthJournalEntry } from '../types/verdant';

export function JournalPage() {
  const { plants, journal, addJournalEntry, deleteJournalEntry, pushToast } = useWorkspace();
  const params = new URLSearchParams(window.location.search);
  const initialPlant = params.get('plantId') || 'all';

  const [plantFilter, setPlantFilter] = useState(initialPlant);
  const [activityFilter, setActivityFilter] = useState('all');
  const [compareSplit, setCompareSplit] = useState(50);

  // New entry form
  const [newPlantId, setNewPlantId] = useState(plants[0]?.id || '');
  const [notes, setNotes] = useState('');
  const [activityType, setActivityType] = useState<GrowthJournalEntry['activityType']>('observation');
  const [leafCount, setLeafCount] = useState('');
  const [heightCm, setHeightCm] = useState('');
  const [photoDataUrl, setPhotoDataUrl] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const filtered = useMemo(
    () =>
      journal
        .filter((j) => plantFilter === 'all' || j.plantId === plantFilter)
        .filter((j) => activityFilter === 'all' || j.activityType === activityFilter)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()),
    [journal, plantFilter, activityFilter],
  );

  // Find a plant with >=2 photo entries for Before/After comparison slider
  const comparisonPair = useMemo(() => {
    const scope = plantFilter !== 'all' ? [plantFilter] : plants.map((p) => p.id);
    for (const pid of scope) {
      const photos = journal
        .filter((j) => j.plantId === pid && Boolean(j.imageUrl))
        .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
      if (photos.length >= 2) {
        return {
          plant: plants.find((p) => p.id === pid),
          before: photos[0],
          after: photos[photos.length - 1],
        };
      }
    }
    return null;
  }, [journal, plantFilter, plants]);

  const handlePhoto = (file: File) => {
    const check = validateImageUpload(file);
    if (!check.valid) {
      pushToast('error', 'Invalid photo', check.error);
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setPhotoDataUrl(reader.result);
    };
    reader.readAsDataURL(file);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const targetId = newPlantId || plants[0]?.id;
    if (!targetId) {
      pushToast('error', 'Add a plant first');
      return;
    }
    if (notes.trim().length < 4) {
      pushToast('error', 'Write a brief note', 'At least 4 characters required.');
      return;
    }
    setSaving(true);
    try {
      await addJournalEntry({
        plantId: targetId,
        notes: notes.trim(),
        activityType,
        ...(photoDataUrl ? { imageUrl: photoDataUrl } : {}),
        ...(leafCount ? { leafCountEstimate: Math.max(0, Math.round(Number(leafCount))) } : {}),
        ...(heightCm ? { heightCm: Math.max(0, Number(heightCm)) } : {}),
      });
      setNotes('');
      setLeafCount('');
      setHeightCm('');
      setPhotoDataUrl(null);
    } finally {
      setSaving(false);
    }
  };

  return (
    <AppShell
      title="Growth Journal"
      breadcrumb="Chronological photo log & visual comparisons"
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* New Entry Form */}
        <form onSubmit={handleSubmit} className="space-y-4 rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6 lg:col-span-4 h-fit">
          <h2 className="text-sm font-semibold text-[#F4F8F3]">Add journal entry</h2>

          <div>
            <label htmlFor="jr-plant" className="block text-xs text-[#9BAE9F]">Plant twin</label>
            <select
              id="jr-plant"
              value={newPlantId || plants[0]?.id || ''}
              onChange={(e) => setNewPlantId(e.target.value)}
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            >
              {plants.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="jr-type" className="block text-xs text-[#9BAE9F]">Entry type</label>
            <select
              id="jr-type"
              value={activityType}
              onChange={(e) => setActivityType(e.target.value as GrowthJournalEntry['activityType'])}
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            >
              <option value="observation">Observation</option>
              <option value="milestone">Growth milestone</option>
              <option value="watering">Watering</option>
              <option value="pruning">Pruning</option>
              <option value="repotting">Repotting</option>
              <option value="fertilizing">Fertilizing</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="jr-leaves" className="block text-xs text-[#9BAE9F]">Leaf count</label>
              <input
                id="jr-leaves"
                type="number"
                min={0}
                placeholder="Optional"
                value={leafCount}
                onChange={(e) => setLeafCount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
              />
            </div>
            <div>
              <label htmlFor="jr-height" className="block text-xs text-[#9BAE9F]">Height (cm)</label>
              <input
                id="jr-height"
                type="number"
                min={0}
                step="0.5"
                placeholder="Optional"
                value={heightCm}
                onChange={(e) => setHeightCm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 font-mono text-sm text-[#F4F8F3]"
              />
            </div>
          </div>

          <div>
            <label htmlFor="jr-notes" className="block text-xs text-[#9BAE9F]">Observations & notes *</label>
            <textarea
              id="jr-notes"
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="New leaf unfurling, firmer petioles, rotated 90°..."
              className="mt-1.5 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg border border-dashed border-white/20 px-3 py-2.5 text-xs text-[#9BAE9F] hover:border-[#9BE564]/50 hover:text-[#F4F8F3]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              {photoDataUrl ? 'Photo attached (click to replace)' : 'Attach photograph (optional)'}
            </button>
            <input
              ref={fileRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) handlePhoto(file);
              }}
            />
          </div>

          <button
            type="submit"
            disabled={saving || plants.length === 0}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-[#16A36A] px-4 py-2.5 text-sm font-semibold text-[#071A13] hover:bg-[#9BE564] disabled:opacity-50"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            {saving ? 'Saving...' : 'Save journal entry'}
          </button>
        </form>

        {/* Timeline & Before/After Comparator */}
        <div className="space-y-6 lg:col-span-8">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter journal by plant"
              value={plantFilter}
              onChange={(e) => setPlantFilter(e.target.value)}
              className="rounded-lg border border-white/12 bg-[#0D261C] px-3 py-2 text-xs text-[#F4F8F3]"
            >
              <option value="all">All plants</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>{p.name}</option>
              ))}
            </select>

            <select
              aria-label="Filter journal by activity type"
              value={activityFilter}
              onChange={(e) => setActivityFilter(e.target.value)}
              className="rounded-lg border border-white/12 bg-[#0D261C] px-3 py-2 text-xs text-[#F4F8F3]"
            >
              <option value="all">All activity types</option>
              <option value="observation">Observation</option>
              <option value="milestone">Milestone</option>
              <option value="watering">Watering</option>
              <option value="pruning">Pruning</option>
              <option value="repotting">Repotting</option>
            </select>
          </div>

          {/* Before / After Comparison Slider */}
          {comparisonPair && (
            <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-5">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm font-semibold text-[#F4F8F3]">
                    Photo comparison · {comparisonPair.plant?.name}
                  </h2>
                  <p className="text-xs text-[#9BAE9F]">
                    Drag slider to compare {new Date(comparisonPair.before.createdAt).toLocaleDateString()} vs {new Date(comparisonPair.after.createdAt).toLocaleDateString()}
                  </p>
                </div>
              </div>
              <div className="relative h-64 w-full overflow-hidden rounded-xl bg-[#071A13]">
                <BotanicalImage
                  src={comparisonPair.after.imageUrl}
                  alt="Recent plant photo"
                  className="absolute inset-0 h-full w-full"
                />
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ clipPath: `inset(0 ${100 - compareSplit}% 0 0)` }}
                >
                  <BotanicalImage
                    src={comparisonPair.before.imageUrl}
                    alt="Earlier plant photo"
                    className="h-full w-full opacity-90"
                  />
                </div>
                <div
                  className="pointer-events-none absolute inset-y-0 w-0.5 bg-[#9BE564]"
                  style={{ left: `${compareSplit}%` }}
                />
                <span className="pointer-events-none absolute bottom-3 left-3 rounded bg-black/70 px-2 py-0.5 text-[11px] text-[#F4F8F3]">
                  Before
                </span>
                <span className="pointer-events-none absolute bottom-3 right-3 rounded bg-black/70 px-2 py-0.5 text-[11px] text-[#9BE564]">
                  Latest
                </span>
              </div>
              <label htmlFor="compare-slider" className="sr-only">Compare earlier and latest photo</label>
              <input
                id="compare-slider"
                type="range"
                min={5}
                max={95}
                value={compareSplit}
                onChange={(e) => setCompareSplit(Number(e.target.value))}
                className="mt-3 w-full accent-[#9BE564]"
              />
            </div>
          )}

          {/* Chronological entries */}
          <div className="space-y-3">
            {filtered.length === 0 ? (
              <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-10 text-center text-xs text-[#9BAE9F]">
                No journal entries match these filters.
              </div>
            ) : (
              filtered.map((entry) => {
                const plant = plants.find((p) => p.id === entry.plantId);
                return (
                  <article
                    key={entry.id}
                    className="flex flex-col gap-4 rounded-xl border border-white/[0.08] bg-[#0D261C] p-5 sm:flex-row"
                  >
                    {entry.imageUrl && (
                      <BotanicalImage
                        src={entry.imageUrl}
                        alt={plant?.name || 'Journal snapshot'}
                        className="h-28 w-full shrink-0 rounded-lg sm:w-40"
                      />
                    )}
                    <div className="flex flex-1 flex-col justify-between">
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs text-[#9BE564]">
                            {plant?.name || 'Plant'} · <span className="capitalize">{entry.activityType}</span> ·{' '}
                            {new Date(entry.createdAt).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </p>
                          <button
                            type="button"
                            aria-label="Delete journal entry"
                            onClick={() => deleteJournalEntry(entry.id)}
                            className="rounded p-1 text-[#9BAE9F] hover:text-[#F16C6C]"
                          >
                            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        </div>
                        <p className="mt-2 text-sm leading-relaxed text-[#F4F8F3]">{entry.notes}</p>
                      </div>
                      {(entry.leafCountEstimate !== undefined || entry.heightCm !== undefined) && (
                        <p className="mt-3 font-mono text-xs tabular-nums text-[#9BAE9F]">
                          {entry.leafCountEstimate !== undefined ? `${entry.leafCountEstimate} leaves` : ''}
                          {entry.leafCountEstimate !== undefined && entry.heightCm !== undefined ? ' · ' : ''}
                          {entry.heightCm !== undefined ? `${entry.heightCm} cm height` : ''}
                        </p>
                      )}
                    </div>
                  </article>
                );
              })
            )}
          </div>
        </div>
      </div>
    </AppShell>
  );
}
