import { useState } from 'react';
import {
  BookOpen,
  Camera,
  FlaskConical,
  LayoutDashboard,
  Leaf,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldAlert,
  Sprout,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../context/WorkspaceContext';

const NAV_ITEMS = [
  { label: 'Overview', path: '/dashboard', icon: LayoutDashboard },
  { label: 'My Plants', path: '/plants', icon: Sprout },
  { label: 'Plant Scanner', path: '/scanner', icon: Camera },
  { label: 'AI Copilot', path: '/copilot', icon: MessageSquare },
  { label: 'Predictive Guardian', path: '/guardian', icon: ShieldAlert },
  { label: 'Future Simulator', path: '/simulator', icon: FlaskConical },
  { label: 'Growth Journal', path: '/journal', icon: BookOpen },
  { label: 'Green Impact', path: '/impact', icon: Leaf },
  { label: 'Settings', path: '/settings', icon: Settings },
];

export function AppShell({
  title,
  breadcrumb,
  actions,
  children,
}: {
  title: string;
  breadcrumb?: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  const { route, navigate, session, isDemoMode, alerts, logout } = useWorkspace();
  const [mobileOpen, setMobileOpen] = useState(false);

  const activeAlertsCount = alerts.filter((a) => a.status === 'active').length;

  const isActive = (path: string) =>
    route === path || (path === '/plants' && route.startsWith('/plants/'));

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-[#071A13] text-[#F4F8F3]">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[244px] flex-col border-r border-white/[0.07] bg-[#06150F] lg:flex">
        <div className="flex h-16 items-center px-6">
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="font-display text-xl font-medium tracking-tight text-[#F4F8F3] whitespace-nowrap shrink-0 transition-opacity hover:opacity-85"
          >
            Verdant
          </button>
        </div>

        <nav aria-label="Primary workspace navigation" className="flex-1 space-y-0.5 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = isActive(item.path);
            return (
              <button
                key={item.path}
                type="button"
                onClick={() => handleNav(item.path)}
                aria-current={active ? 'page' : undefined}
                className={`flex w-full items-center justify-between gap-2.5 rounded-lg px-3 py-2.5 text-left text-[13.5px] font-medium transition-colors whitespace-nowrap ${
                  active
                    ? 'bg-[#16A36A]/18 text-[#9BE564]'
                    : 'text-[#9BAE9F] hover:bg-white/[0.04] hover:text-[#F4F8F3]'
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </span>
                {item.path === '/guardian' && activeAlertsCount > 0 && (
                  <span className="font-mono text-[11px] tabular-nums text-[#F5B942]">
                    {activeAlertsCount}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-white/[0.07] p-4">
          {isDemoMode && (
            <div className="mb-3 rounded-lg border border-[#F5B942]/25 bg-[#F5B942]/[0.06] px-3 py-2 text-[11.5px] leading-snug text-[#F5B942]">
              Demo mode · local sample data
            </div>
          )}
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-[#F4F8F3]">
                {session?.displayName || 'Grower'}
              </p>
              <p className="truncate text-[11px] text-[#9BAE9F]">
                {isDemoMode ? 'Guest preview' : session?.email || 'Signed in'}
              </p>
            </div>
            <button
              type="button"
              onClick={logout}
              aria-label="Sign out"
              title="Sign out"
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#9BAE9F] transition-colors hover:bg-white/[0.06] hover:text-[#F4F8F3]"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>

      {/* Mobile slide-over drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <button
            type="button"
            aria-label="Close navigation menu"
            onClick={() => setMobileOpen(false)}
            className="fixed inset-0 bg-black/65 backdrop-blur-xs"
          />
          <aside className="relative z-10 flex w-[268px] flex-col border-r border-white/[0.08] bg-[#06150F]">
            <div className="flex h-14 items-center justify-between px-5 border-b border-white/[0.07]">
              <span className="font-display text-lg font-medium text-[#F4F8F3]">Verdant</span>
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setMobileOpen(false)}
                className="flex h-10 w-10 items-center justify-center rounded-lg text-[#9BAE9F] hover:text-[#F4F8F3]"
              >
                <X className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-3">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = isActive(item.path);
                return (
                  <button
                    key={item.path}
                    type="button"
                    onClick={() => handleNav(item.path)}
                    className={`flex min-h-[44px] w-full items-center justify-between gap-2.5 rounded-lg px-3 text-left text-sm font-medium ${
                      active
                        ? 'bg-[#16A36A]/18 text-[#9BE564]'
                        : 'text-[#9BAE9F] hover:bg-white/[0.05] hover:text-[#F4F8F3]'
                    }`}
                  >
                    <span className="flex items-center gap-3">
                      <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
                      <span>{item.label}</span>
                    </span>
                    {item.path === '/guardian' && activeAlertsCount > 0 && (
                      <span className="font-mono text-xs tabular-nums text-[#F5B942]">
                        {activeAlertsCount}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
            <div className="border-t border-white/[0.07] p-4">
              <button
                type="button"
                onClick={logout}
                className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg border border-white/10 px-4 text-sm text-[#F4F8F3] hover:bg-white/[0.05]"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                {isDemoMode ? 'Exit demo' : 'Sign out'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main viewport */}
      <div className="flex min-h-screen flex-col lg:pl-[244px]">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#071A13]/90 px-4 backdrop-blur-md sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              aria-label="Open navigation menu"
              onClick={() => setMobileOpen(true)}
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg text-[#9BAE9F] hover:bg-white/[0.05] hover:text-[#F4F8F3] lg:hidden"
            >
              <Menu className="h-5 w-5" aria-hidden="true" />
            </button>
            <div className="min-w-0">
              {breadcrumb && (
                <p className="truncate text-[11.5px] text-[#9BAE9F]">{breadcrumb}</p>
              )}
              <h1 className="truncate font-display text-lg font-medium tracking-tight text-[#F4F8F3] sm:text-xl">
                {title}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2.5">
            {actions}
          </div>
        </header>

        <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-[1200px]">{children}</div>
        </main>
      </div>
    </div>
  );
}
