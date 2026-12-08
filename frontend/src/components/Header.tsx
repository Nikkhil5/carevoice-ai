import { Activity, Moon, Sun } from 'lucide-react';
import type { EmbedLoadState } from '../hooks/useAgentplaceEmbed';

export type AppMode = 'native' | 'custom' | 'vad';

interface HeaderProps {
  mode: AppMode;
  embedStatus?: EmbedLoadState;
  isBackendConnected?: boolean | null;
  isAgentConnected?: boolean | null;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

function StatusPill({
  label,
  connected,
}: {
  label: string;
  connected: boolean | null;
}) {
  const dotClass =
    connected === null
      ? 'bg-amber-400'
      : connected
        ? 'bg-emerald-500'
        : 'bg-rose-500';
  const statusText =
    connected === null ? 'Checking' : connected ? 'Connected' : 'Offline';

  return (
    <div className="inline-flex items-center gap-1.5 rounded-full border border-slate-200/90 bg-slate-50/80 px-2.5 py-1 text-xs font-medium text-slate-700 dark:border-slate-800 dark:bg-slate-800/80 dark:text-slate-300">
      <span className={`h-1.5 w-1.5 rounded-full ${dotClass}`} aria-hidden="true" />
      <span className="text-slate-500 dark:text-slate-400">{label}:</span>
      <span className="font-semibold text-slate-900 dark:text-slate-100">{statusText}</span>
    </div>
  );
}

const MODE_LINKS: { id: AppMode; label: string; href: string }[] = [
  { id: 'native', label: 'Native', href: '/' },
  { id: 'custom', label: 'Custom', href: '?mode=custom' },
  { id: 'vad', label: 'VAD', href: '?mode=vad' },
];

export function Header({
  mode,
  embedStatus,
  isBackendConnected = null,
  isAgentConnected = null,
  theme,
  onToggleTheme,
}: HeaderProps) {
  const embedConnected =
    embedStatus === 'loaded' ? true : embedStatus === 'error' ? false : null;

  return (
    <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-900 text-teal-400 shadow-sm ring-1 ring-slate-900/10 dark:bg-teal-500/15 dark:ring-teal-400/20">
            <Activity className="h-4.5 w-4.5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-sm font-semibold tracking-tight text-slate-900 sm:text-base dark:text-white">
                CareVoice AI
              </h1>
              <span className="hidden rounded-md bg-teal-50 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-teal-700 sm:inline-block dark:bg-teal-950/80 dark:text-teal-300">
                GPT-6 Luna
              </span>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Healthcare Voice Booking
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <nav
            aria-label="Voice mode switcher"
            className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-100/80 p-0.5 dark:border-slate-800 dark:bg-slate-900"
          >
            {MODE_LINKS.map((item) => {
              const active = item.id === mode;
              return (
                <a
                  key={item.id}
                  href={item.href}
                  aria-current={active ? 'page' : undefined}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition ${
                    active
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </a>
              );
            })}
          </nav>

          {mode === 'native' ? (
            <StatusPill label="Agentplace" connected={embedConnected} />
          ) : (
            <>
              <StatusPill label="Backend" connected={isBackendConnected} />
              <StatusPill label="Luna MCP" connected={isAgentConnected} />
            </>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300 dark:hover:bg-slate-800"
          >
            {theme === 'light' ? <Moon className="h-4 w-4" /> : <Sun className="h-4 w-4" />}
          </button>
        </div>
      </div>
    </header>
  );
}
