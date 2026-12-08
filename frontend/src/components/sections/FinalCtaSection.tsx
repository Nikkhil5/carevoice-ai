import { ArrowRight } from 'lucide-react';
import { MagneticButton } from '../motion/MagneticButton';

interface FinalCtaSectionProps {
  onExperienceClick: () => void;
}

export function FinalCtaSection({ onExperienceClick }: FinalCtaSectionProps) {
  return (
    <footer className="sticky bottom-0 z-0 bg-[#0a0b0d] px-6 pt-20 pb-10 text-[#f4f2ec] sm:px-10 lg:px-14">
      <div className="mx-auto flex min-h-[380px] w-full max-w-6xl flex-col justify-between gap-14">
        <div className="flex flex-col items-start justify-between gap-10 lg:flex-row lg:items-end">
          <div>
            <h2 className="max-w-xl text-4xl font-semibold leading-[1.02] tracking-tight sm:text-6xl">
              Let&apos;s explore
              <br />
              <span className="font-editorial italic font-normal text-teal-300">
                what&apos;s next
              </span>
            </h2>

            <div className="mt-7">
              <MagneticButton
                onClick={onExperienceClick}
                className="inline-flex items-center gap-2.5 rounded-full bg-[#f4f2ec] px-6 py-3 font-mono text-xs font-medium uppercase tracking-wider text-slate-950 transition hover:bg-teal-300 focus:outline-none focus:ring-2 focus:ring-teal-400/50"
              >
                <span>Experience CareVoice</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </MagneticButton>
            </div>
          </div>

          <div className="max-w-sm text-xs leading-relaxed text-slate-400">
            <p className="font-mono uppercase tracking-wider text-slate-300">
              Simulated Demo Environment
            </p>
            <p className="mt-2">
              Powered by Agentplace GPT-6 Luna, deterministic SQLite slot checks,
              and optional Sarvam Bulbul v4 Flash or Silero VAD. No real hospital
              appointments are booked.
            </p>
          </div>
        </div>

        <div className="flex flex-col items-start justify-between gap-6 border-t border-white/10 pt-8 sm:flex-row sm:items-end">
          <div className="space-y-1 font-mono text-[11px] uppercase tracking-wider text-slate-400">
            <p>CareVoice AI • Healthcare Voice Booking</p>
            <p className="text-slate-500">© 2026 CareVoice AI. Demo Prototype.</p>
          </div>

          <div className="flex flex-col items-start gap-3 sm:items-end">
            <div
              className="select-none text-4xl font-bold uppercase tracking-[-0.04em] text-[#f4f2ec] sm:text-6xl lg:text-7xl"
              aria-hidden="true"
            >
              CAREVOICE
            </div>
            <div className="flex flex-wrap gap-2 font-mono text-[10px] uppercase tracking-wider">
              <a
                href="/"
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-300 transition hover:border-teal-400 hover:text-white"
              >
                Native
              </a>
              <a
                href="?mode=custom"
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-300 transition hover:border-teal-400 hover:text-white"
              >
                Custom
              </a>
              <a
                href="?mode=vad"
                className="rounded-full border border-white/15 bg-white/5 px-3 py-1 text-slate-300 transition hover:border-teal-400 hover:text-white"
              >
                VAD
              </a>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}
