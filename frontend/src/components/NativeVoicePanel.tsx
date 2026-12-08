import { useState } from 'react';
import { ArrowDownRight, Eye, ShieldCheck, Smile, Stethoscope } from 'lucide-react';
import type { EmbedLoadState } from '../hooks/useAgentplaceEmbed';
import type { HealthcareService } from '../types';

interface NativeVoicePanelProps {
  embedStatus: EmbedLoadState;
}

const SERVICES: {
  id: Exclude<HealthcareService, null>;
  subtitle: string;
  icon: typeof Stethoscope;
}[] = [
  { id: 'General Consultation', subtitle: 'Primary care & routine checkups', icon: Stethoscope },
  { id: 'Dental Checkup', subtitle: 'Oral exam & preventive hygiene', icon: Smile },
  { id: 'Eye Checkup', subtitle: 'Vision screening & optometry', icon: Eye },
];

export function NativeVoicePanel({ embedStatus }: NativeVoicePanelProps) {
  const [selectedService, setSelectedService] =
    useState<Exclude<HealthcareService, null>>('General Consultation');

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-6 shadow-xs sm:p-7 dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-teal-200 bg-teal-50 px-2.5 py-0.5 text-xs font-medium text-teal-800 dark:border-teal-900/60 dark:bg-teal-950/60 dark:text-teal-300">
          <span
            className={`h-1.5 w-1.5 rounded-full ${
              embedStatus === 'loaded'
                ? 'bg-emerald-500'
                : embedStatus === 'error'
                  ? 'bg-rose-500'
                  : 'bg-amber-400'
            }`}
          />
          {embedStatus === 'loaded'
            ? 'Agentplace Voice Ready'
            : embedStatus === 'error'
              ? 'Embed Load Error'
              : 'Loading Voice Widget'}
        </span>
        <span className="inline-flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
          <ShieldCheck className="h-3.5 w-3.5 text-teal-600 dark:text-teal-400" />
          Simulated Demo Environment
        </span>
      </div>

      <h2 className="mt-4 text-xl font-semibold tracking-tight text-slate-900 sm:text-2xl dark:text-white">
        Your AI Healthcare Receptionist
      </h2>
      <p className="mt-1.5 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
        Speak naturally with CareVoice AI to explore available demo slots, book an
        appointment, or update your details. No real hospital reservations are made.
      </p>

      <div className="mt-6">
        <p className="mb-2.5 text-xs font-medium uppercase tracking-wider text-slate-500 dark:text-slate-400">
          Supported Services
        </p>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          {SERVICES.map(({ id, subtitle, icon: Icon }) => {
            const selected = selectedService === id;
            return (
              <button
                key={id}
                type="button"
                aria-pressed={selected}
                onClick={() => setSelectedService(id)}
                className={`flex flex-col items-start rounded-xl border p-3.5 text-left transition focus:outline-none focus:ring-2 focus:ring-teal-500/40 ${
                  selected
                    ? 'border-teal-600 bg-teal-50/70 ring-1 ring-teal-600/20 dark:border-teal-500 dark:bg-teal-950/40'
                    : 'border-slate-200 bg-slate-50/50 hover:border-slate-300 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-800/40 dark:hover:border-slate-700'
                }`}
              >
                <Icon
                  className={`h-4.5 w-4.5 ${
                    selected
                      ? 'text-teal-700 dark:text-teal-400'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                />
                <span className="mt-2.5 text-sm font-semibold text-slate-900 dark:text-white">
                  {id}
                </span>
                <span className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                  {subtitle}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="mt-6 flex flex-col justify-between gap-3 rounded-xl border border-slate-200/80 bg-slate-900 p-4 text-white sm:flex-row sm:items-center dark:border-slate-700 dark:bg-slate-800/80">
        <div>
          <p className="text-sm font-semibold">
            Ready to book {selectedService === 'Eye Checkup' ? 'an' : 'a'} {selectedService}?
          </p>
          <p className="mt-0.5 text-xs text-slate-300">
            Click <strong>Talk to Care Appointment Demo</strong> in the bottom-right
            corner and allow microphone access.
          </p>
        </div>
        <span className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-teal-500/20 px-3 py-1.5 text-xs font-medium text-teal-300">
          Voice Launcher
          <ArrowDownRight className="h-3.5 w-3.5" />
        </span>
      </div>

      {embedStatus === 'error' && (
        <p
          role="alert"
          className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          Failed to load the Agentplace embed script. Check network access to agentplace.io.
        </p>
      )}
    </section>
  );
}
