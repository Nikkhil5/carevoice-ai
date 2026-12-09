import { useState } from 'react';
import { Hand, Mic, Square } from 'lucide-react';
import type {
  ConversationState,
  HealthcareService,
  MicPermissionState,
  TtsSpeaker,
} from '../types';
import { LivingOrbCanvas } from './motion/LivingOrbCanvas';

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

const SERVICES: { id: Exclude<HealthcareService, null>; short: string; specialist: string }[] = [
  { id: 'General Consultation', short: 'General', specialist: 'Dr. Meera Kapoor (Mon/Wed/Fri)' },
  { id: 'Preventive Health Consultation', short: 'Preventive', specialist: 'Dr. Meera Kapoor (Mon/Wed/Fri)' },
  { id: 'Fever, Cold & Cough Consultation', short: 'Fever/Cold', specialist: 'Dr. Meera Kapoor (Mon/Wed/Fri)' },
  { id: 'Dental Check-up', short: 'Dental', specialist: 'Dr. Arjun Malhotra (Tue/Thu/Sat)' },
  { id: 'Eye Check-up', short: 'Eye', specialist: 'Dr. Sara Thomas (Mon/Thu/Sat)' },
];

const STATE_LABELS: Record<ConversationState, { title: string; hint: string }> = {
  IDLE: { title: 'Ready', hint: 'Tap the mic and speak, or type.' },
  LISTENING: { title: 'Listening', hint: 'Say a service, day or time.' },
  PROCESSING: { title: 'Thinking...', hint: 'Checking with Luna...' },
  SPEAKING: { title: 'Luna is replying', hint: 'Tap Interrupt to speak anytime.' },
  ERROR: { title: 'Error', hint: 'Check connection or type below.' },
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
  const meta = STATE_LABELS[state];
  const isActive = state !== 'IDLE' && state !== 'ERROR';

  return (
    <section className="flex flex-col items-start rounded-2xl border border-black/10 bg-[#eef5f3] p-6 dark:border-white/10 dark:bg-[#12272b]">
      <div className="flex w-full items-start justify-between gap-3">
        <div>
          <h3 className="text-2xl font-bold tracking-tight text-[#12292e] dark:text-[#e6f1ee]">
            Luna, front desk
          </h3>
          <p className="mt-1 text-sm text-[#5b7378] dark:text-[#8aa5a8]">
            A practice run. No real appointment is made.
          </p>
        </div>
        <span className="rounded-full border border-black/10 bg-white/70 px-2.5 py-0.5 text-[11px] font-medium text-[#12292e] dark:border-white/10 dark:bg-white/10 dark:text-[#e6f1ee]">
          Mic: {micPermission}
        </span>
      </div>

      <div className="my-2 self-center sm:self-start">
        <LivingOrbCanvas state={state} />
      </div>

      <p className="text-lg font-medium text-[#12292e] dark:text-[#e6f1ee]" role="status">
        {meta.title}
      </p>
      <p className="mt-0.5 min-h-5 text-sm text-[#5b7378] dark:text-[#8aa5a8]">
        {interimTranscript ? `"${interimTranscript}"` : meta.hint}
      </p>

      {/* Underlined service tabs */}
      <div
        role="group"
        aria-label="Service"
        className="mt-5 flex w-full flex-wrap gap-x-4 gap-y-2 border-b border-[#bcd0cc] dark:border-[#244045]"
      >
        {SERVICES.map(({ id, short }) => {
          const active = selectedService === id;
          return (
            <button
              key={id}
              type="button"
              aria-pressed={active}
              onClick={() => {
                setSelectedService(id);
                onSelectService?.(id);
              }}
              className={`-mb-px border-b-2 pb-2 text-sm font-medium transition focus:outline-none ${
                active
                  ? 'border-[#f0b43c] text-[#12292e] dark:text-[#e6f1ee]'
                  : 'border-transparent text-[#5b7378] hover:text-[#12292e] dark:text-[#8aa5a8] dark:hover:text-white'
              }`}
            >
              {short}
            </button>
          );
        })}
      </div>
      <p className="mt-2 text-[11px] text-[#5b7378] dark:text-[#8aa5a8]">
        Listed specialist: {SERVICES.find((s) => s.id === selectedService)?.specialist}
      </p>

      {/* Voice selector */}
      <div className="mt-4 flex w-full items-center justify-between gap-2 text-xs text-[#5b7378] dark:text-[#8aa5a8]">
        <label htmlFor="tts-speaker">
          Voice {activeTtsProvider ? `(${activeTtsProvider})` : ''}
        </label>
        <select
          id="tts-speaker"
          value={ttsSpeaker}
          onChange={(e) => onChangeSpeaker(e.target.value as TtsSpeaker)}
          className="rounded-lg border border-[#bcd0cc] bg-white/80 px-2.5 py-1 text-xs text-[#12292e] dark:border-[#244045] dark:bg-[#0c1b1e] dark:text-[#e6f1ee]"
        >
          <option value="aparna_hi_customer">Aparna (Bulbul v4 Flash)</option>
          <option value="sanchita_en_insurance">Sanchita (Bulbul v4 Flash)</option>
          <option value="fast_browser">Instant (Browser Voice — Fastest)</option>
        </select>
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-3">
        {!isActive ? (
          <button
            type="button"
            onClick={onStart}
            disabled={!sttSupported}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#16645f] px-6 py-3 text-sm font-medium text-white transition hover:opacity-95 active:scale-[0.97] disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Mic className="h-4 w-4" />
            Start talking
          </button>
        ) : (
          <button
            type="button"
            onClick={onStop}
            className="inline-flex items-center gap-2.5 rounded-full bg-[#f0b43c] px-6 py-3 text-sm font-medium text-[#2b1d00] transition hover:opacity-95 active:scale-[0.97]"
          >
            <Square className="h-4 w-4" />
            Stop
          </button>
        )}

        {state === 'SPEAKING' && (
          <button
            type="button"
            onClick={onInterrupt}
            className="inline-flex items-center gap-2 rounded-full border border-[#12292e] px-4 py-2.5 text-sm font-medium text-[#12292e] transition hover:bg-[#12292e] hover:text-white dark:border-[#e6f1ee] dark:text-[#e6f1ee]"
          >
            <Hand className="h-4 w-4" />
            Interrupt
          </button>
        )}
      </div>
    </section>
  );
}
