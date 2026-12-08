import { AlertCircle, Mic, MicOff, Waves } from 'lucide-react';
import { useVoiceActivity } from '../hooks/useVoiceActivity';

export interface VadStatusPanelProps {
  speechStartDebounceMs?: number;
  silenceHangoverMs?: number;
}

export function VadStatusPanel({
  speechStartDebounceMs = 250,
  silenceHangoverMs = 700,
}: VadStatusPanelProps) {
  const vad = useVoiceActivity({
    speechStartDebounceMs,
    silenceHangoverMs,
  });

  const isRunning = vad.status === 'listening' || vad.status === 'speech_detected';

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {vad.status === 'speech_detected' ? (
            <Waves className="h-5 w-5 text-teal-600" />
          ) : vad.status === 'error' ? (
            <AlertCircle className="h-5 w-5 text-rose-600" />
          ) : (
            <Mic className="h-5 w-5 text-slate-500" />
          )}
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Silero VAD Monitor
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400" role="status">
              {vad.statusLabel}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => (isRunning ? void vad.stop() : void vad.start())}
          className="inline-flex items-center gap-1.5 rounded-xl bg-teal-600 px-3.5 py-2 text-xs font-medium text-white transition hover:bg-teal-700"
        >
          {isRunning ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
          {isRunning ? 'Stop VAD' : 'Start VAD'}
        </button>
      </div>

      {vad.error && (
        <p
          role="alert"
          className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {vad.error}
        </p>
      )}
    </section>
  );
}
