import { motion } from 'framer-motion';
import { ArrowRight, Camera, FlaskConical, Leaf, MessageSquare, ShieldAlert, Sprout } from 'lucide-react';
import { BotanicalImage } from '../components/ui/BotanicalImage';
import { useWorkspace } from '../context/WorkspaceContext';
import {
  HERO_DIGITAL_TWIN_IMAGE,
  PLANT_IMAGE_CALATHEA,
  PLANT_IMAGE_MONSTERA,
  PLANT_IMAGE_POTHOS,
} from '../lib/seedData';

export function LandingPage() {
  const { navigate, enterDemoMode, session } = useWorkspace();

  const handlePrimaryCta = () => {
    if (session) {
      navigate('/dashboard');
    } else {
      navigate('/login');
    }
  };

  return (
    <div className="min-h-screen bg-[#071A13] text-[#F4F8F3]">
      {/* Strict 3-zone Top Bar Contract */}
      <header className="sticky top-0 z-30 border-b border-white/[0.07] bg-[#071A13]/88 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-8 px-6">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="font-display text-xl font-medium tracking-tight text-[#F4F8F3] whitespace-nowrap shrink-0"
          >
            Verdant
          </a>

          <nav aria-label="Primary" className="hidden items-center gap-7 text-sm font-medium text-[#9BAE9F] md:flex">
            <a href="#platform" className="transition-colors hover:text-[#F4F8F3] whitespace-nowrap shrink-0">
              Platform
            </a>
            <a href="#twin-engine" className="transition-colors hover:text-[#F4F8F3] whitespace-nowrap shrink-0">
              Twin Engine
            </a>
            <a href="#impact" className="transition-colors hover:text-[#F4F8F3] whitespace-nowrap shrink-0">
              Impact
            </a>
            <a href="#technology" className="transition-colors hover:text-[#F4F8F3] whitespace-nowrap shrink-0">
              Technology
            </a>
          </nav>

          <button
            type="button"
            onClick={handlePrimaryCta}
            className="rounded-lg bg-[#16A36A] px-4 py-2 text-xs font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] whitespace-nowrap shrink-0"
          >
            {session ? 'Open Dashboard' : 'Start Growing'}
          </button>
        </div>
      </header>

      <main>
        {/* Hero Split Section */}
        <section className="mx-auto max-w-[1200px] px-6 pb-16 pt-12 lg:pb-20 lg:pt-16">
          <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45 }}
              className="flex flex-col justify-center lg:col-span-6"
            >
              <p className="text-xs font-medium tracking-wide text-[#9BE564]">
                CrackleHacks 2026 · Botanical Intelligence
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.4rem,4.5vw,3.9rem)] font-medium leading-[1.06] tracking-tight text-[#F4F8F3]">
                Your Plants Deserve Intelligence.
              </h1>
              <p className="mt-5 max-w-[52ch] text-base leading-relaxed text-[#9BAE9F] sm:text-[17px]">
                Meet the AI-powered plant guardian that understands, monitors, and predicts your plants&apos; needs. Every plant earns a living digital twin backed by visual checks, care logs, and transparent risk rules.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <button
                  type="button"
                  onClick={enterDemoMode}
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#16A36A] px-6 py-2.5 text-sm font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] whitespace-nowrap"
                >
                  Start Growing Smarter
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <a
                  href="#twin-engine"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/15 bg-white/[0.03] px-5 py-2.5 text-sm font-medium text-[#F4F8F3] transition-colors hover:border-[#9BE564]/40 hover:bg-white/[0.06] whitespace-nowrap"
                >
                  Explore the Technology
                </a>
              </div>

              <div className="mt-8 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#9BAE9F]">
                <span>Your Plant&apos;s Digital Twin</span>
                <span aria-hidden="true">·</span>
                <span>Your Garden&apos;s Intelligence</span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={() => navigate('/login')}
                  className="text-[#F4F8F3] underline underline-offset-4 transition-colors hover:text-[#9BE564]"
                >
                  Sign in with account
                </button>
              </div>
            </motion.div>

            <motion.div
              initial={{ opacity: 0, scale: 0.985 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.55 }}
              className="relative overflow-hidden rounded-2xl border border-[#9BE564]/15 bg-[#0D261C] lg:col-span-6"
            >
              <BotanicalImage
                src={HERO_DIGITAL_TWIN_IMAGE}
                alt="Monstera deliciosa digital twin specimen with botanical vein geometry"
                className="h-[320px] w-full sm:h-[380px] lg:h-full lg:min-h-[430px]"
              />
              <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#071A13]/92 via-[#071A13]/45 to-transparent p-6">
                <p className="text-xs text-[#9BE564]">Live digital twin profile</p>
                <div className="mt-1 flex items-end justify-between gap-4">
                  <div>
                    <p className="font-display text-lg font-medium text-[#F4F8F3]">Atrium Monstera</p>
                    <p className="text-xs text-[#9BAE9F]">Monstera deliciosa · Bright indirect</p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <p className="text-2xl font-medium text-[#9BE564]">91</p>
                    <p className="text-[11px] text-[#9BAE9F]">Health index</p>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>

          {/* 4-column summary capabilities strip below the hero split */}
          <div className="mt-12 grid grid-cols-2 gap-px overflow-hidden rounded-2xl border border-white/[0.08] bg-white/[0.08] lg:grid-cols-4">
            {[
              { title: 'Structured Scanner', desc: 'Separates visible observations from AI hypotheses and confidence notes.' },
              { title: 'Living Digital Twin', desc: 'Tracks historical photos, watering cadence, and explainable score shifts.' },
              { title: 'Predictive Guardian', desc: 'Rule-based stress alerts across water, heat, light, and humidity ranges.' },
              { title: 'What-If Simulator', desc: "Compare hypothetical care changes before altering a plant's routine." },
            ].map((item) => (
              <div key={item.title} className="bg-[#0A1F17] p-5 sm:p-6">
                <h2 className="text-sm font-semibold text-[#F4F8F3]">{item.title}</h2>
                <p className="mt-2 text-xs leading-relaxed text-[#9BAE9F]">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Core Platform Capabilities */}
        <section id="platform" className="border-t border-white/[0.07] py-20">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="max-w-2xl">
              <p className="text-xs font-medium text-[#9BE564]">01. Platform overview</p>
              <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#F4F8F3] sm:text-4xl">
                Built for long-term plant care, not one-off identification.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#9BAE9F]">
                Every scan, watering entry, and room reading enriches a continuous record so you spot subtle leaf changes early and understand why advice is given.
              </p>
            </div>

            <div className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-12">
              <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D261C] md:col-span-7">
                <BotanicalImage
                  src={PLANT_IMAGE_CALATHEA}
                  alt="Calathea orbifolia leaf margin inspection"
                  className="h-60 w-full sm:h-72"
                />
                <div className="p-6">
                  <div className="flex items-center gap-2 text-xs text-[#F5B942]">
                    <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                    <span>Predictive Guardian · Humidity alert</span>
                  </div>
                  <h3 className="mt-2 font-display text-xl font-medium text-[#F4F8F3]">
                    Catch environmental stress before leaves decline.
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9BAE9F]">
                    Our deterministic rule engine cross-checks species preferences, watering intervals, room humidity, and repeated visual symptoms. Outdoor weather readings are clearly marked so indoor soil moisture is never guessed as fact.
                  </p>
                </div>
              </div>

              <div className="flex flex-col justify-between gap-6 md:col-span-5">
                <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
                  <Camera className="h-5 w-5 text-[#9BE564]" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-[#F4F8F3]">Evidence-first Vision Scanner</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9BAE9F]">
                    Pairs PlantNet species matching (when configured) with Gemini Vision structured analysis. Clearly labels visible symptoms, hypotheses, and follow-up questions.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
                  <MessageSquare className="h-5 w-5 text-[#9BE564]" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-[#F4F8F3]">Scoped AI Care Copilot</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9BAE9F]">
                    Ask questions about a specific plant twin. Only that plant&apos;s profile, recent observations, environment logs, and watering cadence are sent as context.
                  </p>
                </div>
                <div className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
                  <FlaskConical className="h-5 w-5 text-[#9BE564]" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-[#F4F8F3]">What-If Future Simulator</h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#9BAE9F]">
                    Preview hypothetical 28-day stress trajectories for reduced watering, stronger light, or higher humidity before changing your routine.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* How the Digital Twin Engine works */}
        <section id="twin-engine" className="border-t border-white/[0.07] bg-[#06150F] py-20">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-medium text-[#9BE564]">02. Plant Digital Twin Engine</p>
                <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#F4F8F3]">
                  Every health score explains itself.
                </h2>
                <p className="mt-4 text-[15px] leading-relaxed text-[#9BAE9F]">
                  No random numbers or black-box percentages. Each twin computes a transparent score from weighted factors and shows whether data came from a sensor, user entry, outdoor weather, or visual AI estimate.
                </p>

                <ol className="mt-8 space-y-5 border-t border-white/[0.08] pt-6">
                  {[
                    { step: '01', title: 'Register & Baseline', text: 'Create a twin with species targets or scan an initial photograph.' },
                    { step: '02', title: 'Log Observations & Care', text: 'Every photo, watering volume, and reading updates current state while preserving history.' },
                    { step: '03', title: 'Monitor & Simulate', text: 'Run Guardian alerts and compare hypothetical care changes against your baseline.' },
                  ].map((item) => (
                    <li key={item.step} className="flex gap-4">
                      <span className="font-mono text-xs tabular-nums text-[#9BE564]">{item.step}</span>
                      <div>
                        <p className="text-sm font-semibold text-[#F4F8F3]">{item.title}</p>
                        <p className="mt-1 text-sm text-[#9BAE9F]">{item.text}</p>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D261C]">
                  <BotanicalImage src={PLANT_IMAGE_MONSTERA} alt="Monstera deliciosa twin profile" className="h-44 w-full" />
                  <div className="p-5">
                    <p className="text-xs text-[#9BAE9F]">Thriving · Confidence 91%</p>
                    <p className="mt-1 font-display text-lg font-medium text-[#F4F8F3]">Atrium Monstera</p>
                    <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3 text-xs">
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Visual baseline</span><span className="font-mono tabular-nums text-[#F4F8F3]">91</span></div>
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Hydration cadence</span><span className="font-mono tabular-nums text-[#9BE564]">+4</span></div>
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Environment match</span><span className="font-mono tabular-nums text-[#9BE564]">+2</span></div>
                    </div>
                  </div>
                </div>

                <div className="overflow-hidden rounded-2xl border border-white/[0.08] bg-[#0D261C] sm:mt-8">
                  <BotanicalImage src={PLANT_IMAGE_POTHOS} alt="Golden Pothos recovery profile" className="h-44 w-full" />
                  <div className="p-5">
                    <p className="text-xs text-[#9BE564]">Recovered · +24 pts in 23 days</p>
                    <p className="mt-1 font-display text-lg font-medium text-[#F4F8F3]">Studio Money Plant</p>
                    <div className="mt-4 space-y-2 border-t border-white/[0.07] pt-3 text-xs">
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Prior check</span><span className="font-mono tabular-nums text-[#F5B942]">62</span></div>
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Latest check</span><span className="font-mono tabular-nums text-[#9BE564]">86</span></div>
                      <div className="flex justify-between"><span className="text-[#9BAE9F]">Recovery trend</span><span className="font-mono tabular-nums text-[#9BE564]">+5</span></div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Sustainability & Stack */}
        <section id="impact" className="border-t border-white/[0.07] py-20">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6">
                <p className="text-xs font-medium text-[#9BE564]">03. Green Impact</p>
                <h2 className="mt-2 font-display text-3xl font-medium tracking-tight text-[#F4F8F3]">
                  Honest sustainability metrics, never inflated claims.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#9BAE9F]">
                  VERDANT AI only counts a plant as recovered when consecutive observation records verify improvement. Water-saving estimates are only shown after you log measured watering volumes against a transparent baseline.
                </p>
              </div>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-6">
                {[
                  { icon: Sprout, label: 'Verified Recoveries', detail: 'Requires ≥12-point improvement from under 70 to 72+ across real observations.' },
                  { icon: Leaf, label: 'Transparent Water Math', detail: 'Formula displayed directly beside every volume estimate; hidden until data exists.' },
                ].map((c) => {
                  const Icon = c.icon;
                  return (
                    <div key={c.label} className="rounded-2xl border border-white/[0.08] bg-[#0D261C] p-6">
                      <Icon className="h-5 w-5 text-[#9BE564]" aria-hidden="true" />
                      <h3 className="mt-4 text-sm font-semibold text-[#F4F8F3]">{c.label}</h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#9BAE9F]">{c.detail}</p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section id="technology" className="border-t border-white/[0.07] py-16">
          <div className="mx-auto max-w-[1200px] px-6">
            <div className="flex flex-col justify-between gap-6 md:flex-row md:items-end">
              <div>
                <p className="text-xs font-medium text-[#9BE564]">04. Architecture</p>
                <h2 className="mt-2 font-display text-2xl font-medium text-[#F4F8F3]">
                  Production-ready botanical intelligence stack
                </h2>
              </div>
              <button
                type="button"
                onClick={enterDemoMode}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#16A36A] px-5 py-2 text-sm font-semibold text-[#071A13] transition-colors hover:bg-[#9BE564] whitespace-nowrap self-start md:self-auto"
              >
                Open interactive workspace
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
              {[
                { name: 'React + TypeScript', role: 'App interface' },
                { name: 'Gemini Vision', role: 'Structured analysis' },
                { name: 'PlantNet API', role: 'Species matching' },
                { name: 'OpenWeather', role: 'Local climate' },
                { name: 'Rule Engine', role: 'Risks & simulation' },
                { name: 'Cloud Firestore', role: 'Isolated persistence' },
              ].map((tech) => (
                <div key={tech.name} className="rounded-xl border border-white/[0.07] bg-[#0D261C]/65 p-4">
                  <p className="text-sm font-medium text-[#F4F8F3]">{tech.name}</p>
                  <p className="mt-1 text-xs text-[#9BAE9F]">{tech.role}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-white/[0.07] py-10">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-4 px-6 text-xs text-[#9BAE9F] sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <span className="font-display text-base font-medium text-[#F4F8F3]">Verdant</span>
            <span aria-hidden="true">·</span>
            <span>CrackleHacks 2026</span>
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button type="button" onClick={() => navigate('/login')} className="hover:text-[#F4F8F3]">Sign in</button>
            <button type="button" onClick={() => navigate('/register')} className="hover:text-[#F4F8F3]">Create account</button>
            <button type="button" onClick={enterDemoMode} className="hover:text-[#F4F8F3]">Try demo</button>
          </div>
        </div>
      </footer>
    </div>
  );
}
