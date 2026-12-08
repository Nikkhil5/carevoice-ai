import { useState } from 'react';
import { ChevronDown, ChevronUp, Gauge } from 'lucide-react';
import type { LatencyMetrics } from '../types';

interface PerformancePanelProps {
  metrics: LatencyMetrics;
  nativeMode?: boolean;
}

function fmt(val: number | null): string {
  return val === null ? 'Not available' : `${val.toFixed(0)} ms`;
}

export function PerformancePanel({ metrics, nativeMode = false }: PerformancePanelProps) {
  const [expanded, setExpanded] = useState(!nativeMode);

  const items = [
    { label: 'Speech → Final Transcript', value: fmt(metrics.sttMs), available: metrics.sttMs !== null },
    { label: 'Final Transcript → Backend', value: fmt(metrics.backendRequestMs), available: metrics.backendRequestMs !== null },
    { label: 'Luna MCP Round-Trip', value: fmt(metrics.mcpLatencyMs), available: metrics.mcpLatencyMs !== null },
    { label: 'TTS Request → First Audio', value: fmt(metrics.ttsStartupMs), available: metrics.ttsStartupMs !== null },
    { label: 'Final Transcript → First Audio', value: fmt(metrics.endToEndMs), available: metrics.endToEndMs !== null, highlight: true },
  ];

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((prev) => !prev)}
        className="flex w-full items-center justify-between gap-2 px-5 py-4 text-left transition hover:bg-slate-50/70 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:hover:bg-slate-800/40"
      >
        <div className="flex items-center gap-2">
          <Gauge className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <span className="text-sm font-semibold text-slate-900 dark:text-white">
            Latency &amp; Diagnostics
          </span>
        </div>
        <div className="flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
          {metrics.endToEndMs !== null && (
            <span className="font-mono font-semibold text-teal-600 tabular-nums dark:text-teal-400">
              {metrics.endToEndMs.toFixed(0)} ms
            </span>
          )}
          {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </div>
      </button>

      {expanded && (
        <div className="border-t border-slate-100 px-5 py-4 dark:border-slate-800">
          <dl className="space-y-2.5">
            {items.map((item) => (
              <div key={item.label} className="flex items-center justify-between gap-3 text-xs">
                <dt className="text-slate-500 dark:text-slate-400">{item.label}</dt>
                <dd
                  className={`font-mono tabular-nums ${
                    !item.available
                      ? 'font-normal text-slate-400 dark:text-slate-500'
                      : item.highlight
                        ? 'font-semibold text-teal-600 dark:text-teal-400'
                        : 'font-medium text-slate-800 dark:text-slate-200'
                  }`}
                >
                  {item.value}
                </dd>
              </div>
            ))}
          </dl>
          {nativeMode && (
            <p className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
              Internal STT, LLM, and TTS latency stages are managed inside Agentplace
              and are not exposed to the host dashboard.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
