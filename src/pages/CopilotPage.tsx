import { useEffect, useMemo, useRef, useState } from 'react';
import { Loader2, MessageSquarePlus, Send } from 'lucide-react';
import { AppShell } from '../components/layout/AppShell';
import { useWorkspace } from '../context/WorkspaceContext';
import { DAY_MS, LIGHT_LABELS } from '../lib/botanicalEngine';
import { sendCopilotChat } from '../services/apiClient';
import type { CopilotMessage } from '../types/verdant';

const SUGGESTED_QUESTIONS = [
  'Why are my plant leaves turning yellow?',
  'Should I water this plant today?',
  'What is causing crispy brown leaf edges?',
  'How can I improve steady new leaf growth?',
];

export function CopilotPage() {
  const {
    plants,
    observations,
    careLogs,
    environmentLogs,
    conversations,
    integrations,
    saveConversationThread,
  } = useWorkspace();

  const params = new URLSearchParams(window.location.search);
  const initialPlantId = params.get('plantId') || '';

  const [selectedPlantId, setSelectedPlantId] = useState<string>(initialPlantId);
  const [threadId, setThreadId] = useState<string | undefined>(undefined);
  const [messages, setMessages] = useState<CopilotMessage[]>([]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);

  const selectedPlant = plants.find((p) => p.id === selectedPlantId) ?? null;

  const scopedContext = useMemo(() => {
    if (!selectedPlant) return null;
    const latestEnv = environmentLogs
      .filter((e) => e.plantId === selectedPlant.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const recentObs = observations
      .filter((o) => o.plantId === selectedPlant.id)
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
      .slice(0, 2);

    return {
      name: selectedPlant.name,
      species: selectedPlant.species,
      scientificName: selectedPlant.scientificName,
      location: selectedPlant.location,
      healthScore: selectedPlant.currentTwinState.healthScore,
      confidence: selectedPlant.currentTwinState.confidence,
      wateringIntervalDays: selectedPlant.environmentalPreferences.wateringIntervalDays,
      humidityMin: selectedPlant.environmentalPreferences.humidityMin,
      humidityMax: selectedPlant.environmentalPreferences.humidityMax,
      tempMinC: selectedPlant.environmentalPreferences.tempMinC,
      tempMaxC: selectedPlant.environmentalPreferences.tempMaxC,
      lightPreference: LIGHT_LABELS[selectedPlant.environmentalPreferences.lightPreference],
      lastWateredAt: selectedPlant.currentTwinState.lastWateredAt,
      recentSymptoms: selectedPlant.currentTwinState.dominantSymptoms,
      recentObservations: recentObs.flatMap((o) => o.observations).slice(0, 4),
      latestEnvSummary: latestEnv
        ? `${latestEnv.temperatureC}°C, ${latestEnv.humidityPct}% RH (${latestEnv.source})${latestEnv.soilMoisturePct !== undefined ? `, ${latestEnv.soilMoisturePct}% soil` : ''}`
        : null,
    };
  }, [selectedPlant, environmentLogs, observations]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, sending]);

  const loadThread = (id: string) => {
    const t = conversations.find((c) => c.id === id);
    if (!t) return;
    setThreadId(t.id);
    setSelectedPlantId(t.plantId ?? '');
    setMessages(t.messages);
    setErrorMsg(null);
  };

  const startNewThread = () => {
    setThreadId(undefined);
    setMessages([]);
    setErrorMsg(null);
  };

  const buildLocalContextAnswer = (q: string): string => {
    if (!selectedPlant || !scopedContext) {
      return `Demo mode guidance (Gemini API key not configured): Inspect soil 2–3 cm below the surface before watering, match light exposure to species foliage thickness, and track symptoms over 5–7 days before making dramatic changes. Select a registered plant on the left for tailored twin metrics.`;
    }
    const lastWater = careLogs
      .filter((c) => c.plantId === selectedPlant.id && c.activityType === 'watering')
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
    const daysSince = lastWater
      ? ((Date.now() - new Date(lastWater.createdAt).getTime()) / DAY_MS).toFixed(1)
      : null;

    if (/water/i.test(q)) {
      return `Demo guidance from ${selectedPlant.name}'s stored record (live Gemini key not configured):\n\nLast watered: ${daysSince !== null ? `${daysSince} day(s) ago` : 'not logged yet'} vs. a ${scopedContext.wateringIntervalDays}-day guideline.\n${
        daysSince !== null && Number(daysSince) >= scopedContext.wateringIntervalDays
          ? 'The watering window is due — check the top 2–3 cm of soil first and water thoroughly if dry.'
          : 'You are likely still within the normal dry-out cycle. Verify topsoil moisture before adding water.'
      }`;
    }

    return `Demo guidance from ${selectedPlant.name}'s stored record (live Gemini key not configured):\n\nCurrent health index: ${scopedContext.healthScore}/100 (${Math.round(scopedContext.confidence * 100)}% confidence).\nLatest environment: ${scopedContext.latestEnvSummary ?? 'none recorded'}.\nVisible symptoms: ${scopedContext.recentSymptoms.length > 0 ? scopedContext.recentSymptoms.join(', ') : 'none currently flagged'}.\n\nPractical next step: verify humidity (${scopedContext.humidityMin}–${scopedContext.humidityMax}% target) and check potting drainage before attributing leaf changes to disease.`;
  };

  const handleSend = async (promptText?: string) => {
    const question = (promptText ?? input).trim();
    if (!question || sending) return;

    setInput('');
    setErrorMsg(null);
    const userMsg: CopilotMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      content: question,
      plantId: selectedPlantId || null,
      createdAt: new Date().toISOString(),
    };
    const nextMessages = [...messages, userMsg];
    setMessages(nextMessages);
    setSending(true);

    try {
      const res = await sendCopilotChat({
        question,
        history: messages.slice(-8).map((m) => ({ role: m.role, content: m.content })),
        plantContext: scopedContext,
      });

      const assistantMsg: CopilotMessage = {
        id: `a_${Date.now()}`,
        role: 'assistant',
        content: res.answer,
        plantId: selectedPlantId || null,
        contextUsed: res.contextUsed,
        mode: 'live_gemini',
        createdAt: new Date().toISOString(),
      };
      const updated = [...nextMessages, assistantMsg];
      setMessages(updated);
      const saved = await saveConversationThread(selectedPlantId || null, updated, threadId);
      setThreadId(saved.id);
    } catch (err) {
      const code = (err as Error & { code?: string }).code;
      if (code === 'GEMINI_UNCONFIGURED') {
        const assistantMsg: CopilotMessage = {
          id: `a_${Date.now()}`,
          role: 'assistant',
          content: buildLocalContextAnswer(question),
          plantId: selectedPlantId || null,
          contextUsed: scopedContext ? [`Demo fallback · Twin: ${scopedContext.name}`] : ['Demo fallback'],
          mode: 'demo_mode',
          createdAt: new Date().toISOString(),
        };
        const updated = [...nextMessages, assistantMsg];
        setMessages(updated);
        const saved = await saveConversationThread(selectedPlantId || null, updated, threadId);
        setThreadId(saved.id);
      } else {
        setErrorMsg(err instanceof Error ? err.message : 'Unable to reach AI Copilot.');
      }
    } finally {
      setSending(false);
    }
  };

  return (
    <AppShell
      title="AI Plant Care Copilot"
      breadcrumb={`Scoped context assistant · ${integrations.geminiConfigured ? 'Gemini connected' : 'Demo context fallback active'}`}
      actions={
        <button
          type="button"
          onClick={startNewThread}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-white/12 px-3 text-xs font-medium text-[#F4F8F3] hover:bg-white/[0.06]"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" aria-hidden="true" />
          New chat
        </button>
      }
    >
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Sidebar: plant selector & threads */}
        <div className="space-y-4 lg:col-span-4">
          <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
            <label htmlFor="copilot-plant" className="block text-xs font-semibold text-[#F4F8F3]">
              Active plant context
            </label>
            <p className="mt-1 text-[11.5px] text-[#9BAE9F]">
              Only this plant&apos;s twin profile, latest observations, and care cadence are shared.
            </p>
            <select
              id="copilot-plant"
              value={selectedPlantId}
              onChange={(e) => setSelectedPlantId(e.target.value)}
              className="mt-3 w-full rounded-lg border border-white/12 bg-[#071A13] px-3 py-2 text-sm text-[#F4F8F3]"
            >
              <option value="">General indoor plant advice</option>
              {plants.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.currentTwinState.healthScore}/100)
                </option>
              ))}
            </select>

            {scopedContext && (
              <dl className="mt-4 space-y-1.5 border-t border-white/[0.07] pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-[#9BAE9F]">Health index</dt>
                  <dd className="font-mono tabular-nums text-[#9BE564]">{scopedContext.healthScore}/100</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#9BAE9F]">Water cadence</dt>
                  <dd className="font-mono tabular-nums text-[#F4F8F3]">Every {scopedContext.wateringIntervalDays}d</dd>
                </div>
                <div className="flex justify-between gap-2">
                  <dt className="text-[#9BAE9F]">Humidity target</dt>
                  <dd className="font-mono tabular-nums text-[#F4F8F3]">{scopedContext.humidityMin}–{scopedContext.humidityMax}%</dd>
                </div>
              </dl>
            )}
          </div>

          <div className="rounded-xl border border-white/[0.08] bg-[#0D261C] p-5">
            <h2 className="text-xs font-semibold text-[#F4F8F3]">Saved conversations</h2>
            <div className="mt-3 space-y-1.5">
              {conversations.length === 0 ? (
                <p className="text-xs text-[#9BAE9F]">No saved threads yet.</p>
              ) : (
                conversations.slice(0, 8).map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => loadThread(c.id)}
                    className={`block w-full truncate rounded-lg px-3 py-2 text-left text-xs transition-colors ${
                      threadId === c.id
                        ? 'bg-[#16A36A]/20 text-[#9BE564]'
                        : 'text-[#9BAE9F] hover:bg-white/[0.04] hover:text-[#F4F8F3]'
                    }`}
                  >
                    {c.title}
                  </button>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Chat window */}
        <div className="flex min-h-[540px] flex-col rounded-2xl border border-white/[0.08] bg-[#0D261C] lg:col-span-8">
          <div className="flex-1 space-y-4 overflow-y-auto p-5">
            {messages.length === 0 ? (
              <div className="py-10 text-center">
                <h2 className="font-display text-xl font-medium text-[#F4F8F3]">
                  Ask anything about {selectedPlant ? selectedPlant.name : 'your plants'}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs leading-relaxed text-[#9BAE9F]">
                  Responses distinguish known twin measurements from hypotheses and avoid diagnosing diseases with certainty.
                </p>
                <div className="mx-auto mt-6 grid max-w-lg grid-cols-1 gap-2 sm:grid-cols-2">
                  {SUGGESTED_QUESTIONS.map((q) => (
                    <button
                      key={q}
                      type="button"
                      onClick={() => handleSend(q)}
                      className="rounded-lg border border-white/10 bg-white/[0.02] px-3 py-2.5 text-left text-xs text-[#F4F8F3] transition-colors hover:border-[#9BE564]/40 hover:bg-white/[0.05]"
                    >
                      {q}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((m) => (
                <div
                  key={m.id}
                  className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
                >
                  <div
                    className={`max-w-[85%] rounded-2xl px-4 py-3 text-sm leading-relaxed ${
                      m.role === 'user'
                        ? 'bg-[#16A36A] text-[#071A13]'
                        : 'border border-white/[0.08] bg-[#071A13] text-[#F4F8F3]'
                    }`}
                  >
                    <p className="whitespace-pre-wrap">{m.content}</p>
                    {m.role === 'assistant' && m.contextUsed && m.contextUsed.length > 0 && (
                      <p className="mt-2 border-t border-white/[0.07] pt-2 text-[11px] text-[#9BAE9F]">
                        {m.mode === 'demo_mode' ? 'Demo fallback · ' : ''}Context: {m.contextUsed.join(' · ')}
                      </p>
                    )}
                  </div>
                </div>
              ))
            )}
            {sending && (
              <div className="flex items-center gap-2 text-xs text-[#9BAE9F]">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#9BE564]" aria-hidden="true" />
                Reviewing plant twin context...
              </div>
            )}
            {errorMsg && (
              <p role="alert" className="rounded-lg border border-[#F16C6C]/35 bg-[#F16C6C]/10 px-3 py-2 text-xs text-[#F16C6C]">
                {errorMsg}
              </p>
            )}
            <div ref={bottomRef} />
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex items-center gap-2 border-t border-white/[0.08] p-4"
          >
            <label htmlFor="copilot-input" className="sr-only">Ask a plant care question</label>
            <input
              id="copilot-input"
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={`Ask about ${selectedPlant ? selectedPlant.name : 'indoor plant care'}...`}
              className="flex-1 rounded-lg border border-white/12 bg-[#071A13] px-3.5 py-2.5 text-sm text-[#F4F8F3] placeholder:text-[#9BAE9F]/55 focus:border-[#9BE564] focus:outline-none"
            />
            <button
              type="submit"
              disabled={sending || !input.trim()}
              aria-label="Send message"
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#16A36A] px-4 text-xs font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" aria-hidden="true" />
              Send
            </button>
          </form>
        </div>
      </div>
    </AppShell>
  );
}
