import { useState } from 'react';
import { Hand, Mic, MicOff, Square, Volume2 } from 'lucide-react';
import type {
  ConversationState,
  HealthcareService,
  MicPermissionState,
  TtsSpeaker,
} from '../types';

interface VoiceAssistantPanelProps {
  state: ConversationState;
  micPermission: MicPermissionState;
  interimTranscript: string;
  sttSupported: boolean;
  ttsSpeaker: TtsSpeaker;
  activeTtsProvider: 'sarvam' | 'browser' | null;
  onChangeSpeaker: (speaker: TtsSpeaker) => void;
  onSelectService?: (service: Exclude<HealthcareService, null>) => void;
  onStart: () => void;
  onStop: () => void;
  onInterrupt: () => void;
}

const SERVICES: Exclude<HealthcareService, null>[] = [
  'General Consultation',
  'Dental Checkup',
  'Eye Checkup',
];

const STATE_META: Record<
  ConversationState,
  { label: string; ringColor: string; orbBg: string }
> = {
  IDLE: {
    label: 'Ready',
    ringColor: 'border-slate-300 dark:border-slate-700',
    orbBg: 'bg-slate-900 dark:bg-slate-700',
  },
  LISTENING: {
    label: 'Listening...',
    ringColor: 'border-teal-400',
    orbBg: 'bg-teal-600',
  },
  PROCESSING: {
    label: 'Thinking...',
    ringColor: 'border-amber-400',
    orbBg: 'bg-amber-600',
  },
  SPEAKING: {
    label: 'Speaking...',
    ringColor: 'border-emerald-400',
    orbBg: 'bg-emerald-600',
  },
  ERROR: {
    label: 'Error',
    ringColor: 'border-rose-400',
    orbBg: 'bg-rose-600',
  },
};

export function VoiceAssistantPanel({
  state,
  micPermission,
  interimTranscript,
  sttSupported,
  ttsSpeaker,
  activeTtsProvider,
  onChangeSpeaker,
  onSelectService,
  onStart,
  onStop,
  onInterrupt,
}: VoiceAssistantPanelProps) {
  const [selectedService, setSelectedService] =
    useState<Exclude<HealthcareService, null>>('General Consultation');
  const meta = STATE_META[state];
  const isActive = state !== 'IDLE' && state !== 'ERROR';

  const handleServiceClick = (service: Exclude<HealthcareService, null>) => {
    setSelectedService(service);
    onSelectService?.(service);
  };

  return (
    <section className="flex flex-col items-center rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex w-full items-center justify-between text-xs">
        <span className="font-semibold text-slate-900 dark:text-white">
          Your AI Healthcare Receptionist
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-2.5 py-0.5 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
          {micPermission === 'granted' ? (
            <Mic className="h-3 w-3 text-emerald-500" />
          ) : (
            <MicOff className="h-3 w-3 text-slate-400" />
          )}
          Mic: {micPermission}
        </span>
      </div>

      <p className="mt-1 w-full text-xs text-slate-500 dark:text-slate-400">
        Test-only demo assistant for simulated healthcare bookings.
      </p>

      {/* Service quick-select */}
      <div className="mt-3.5 flex w-full flex-wrap gap-1.5">
        {SERVICES.map((service) => {
          const selected = selectedService === service;
          return (
            <button
              key={service}
              type="button"
              aria-pressed={selected}
              onClick={() => handleServiceClick(service)}
              className={`rounded-lg border px-2.5 py-1 text-[11px] font-medium transition focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
                selected
                  ? 'border-teal-600 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/50 dark:text-teal-300'
                  : 'border-slate-200 bg-slate-50 text-slate-600 hover:border-slate-300 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-300'
              }`}
            >
              {service}
            </button>
          );
        })}
      </div>

      {/* Animated Voice Orb */}
      <div className="relative my-5 flex h-28 w-28 items-center justify-center">
        {(state === 'LISTENING' || state === 'SPEAKING') && (
          <span
            className={`animate-pulse-ring absolute inset-0 rounded-full border-2 ${meta.ringColor}`}
          />
        )}
        <div
          className={`flex h-20 w-20 items-center justify-center rounded-full text-white shadow-md transition-colors duration-300 ${meta.orbBg}`}
        >
          {state === 'SPEAKING' ? (
            <Volume2 className="h-8 w-8" />
          ) : (
            <Mic className="h-8 w-8" />
          )}
        </div>
      </div>

      <p className="text-sm font-semibold text-slate-900 dark:text-white" role="status">
        {meta.label}
      </p>

      <div className="mt-1.5 min-h-5 text-center text-xs text-slate-500 dark:text-slate-400">
        {interimTranscript ? `"${interimTranscript}"` : 'Speak naturally or type below'}
      </div>

      <div className="mt-4 flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2 text-xs dark:border-slate-800 dark:bg-slate-800/60">
        <label htmlFor="tts-speaker" className="text-slate-500 dark:text-slate-400">
          Voice {activeTtsProvider ? `(${activeTtsProvider})` : ''}
        </label>
        <select
          id="tts-speaker"
          value={ttsSpeaker}
          onChange={(e) => onChangeSpeaker(e.target.value as TtsSpeaker)}
          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-teal-500/40 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
        >
          <option value="aparna_hi_customer">Aparna (Bulbul v4 Flash)</option>
          <option value="sanchita_en_insurance">Sanchita (Bulbul v4 Flash)</option>
        </select>
      </div>

      <div className="mt-4 flex w-full flex-wrap items-center justify-center gap-2.5">
        {!isActive ? (
          <button
            type="button"
            onClick={onStart}
            disabled={!sttSupported}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-teal-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-teal-700 focus:outline-none focus:ring-2 focus:ring-teal-500/40 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mic className="h-4 w-4" />
            Start Conversation
          </button>
        ) : (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-500/40 dark:bg-slate-700 dark:hover:bg-slate-600"
          >
            <Square className="h-4 w-4" />
            Stop Conversation
          </button>
        )}

        {state === 'SPEAKING' && (
          <button
            type="button"
            onClick={onInterrupt}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-rose-600 px-4 py-2.5 text-sm font-medium text-white shadow-xs transition hover:bg-rose-700 focus:outline-none focus:ring-2 focus:ring-rose-500/40"
          >
            <Hand className="h-4 w-4" />
            Interrupt &amp; Speak
          </button>
        )}
      </div>
    </section>
  );
}
