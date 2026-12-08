import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ConversationState } from '../../types';
import { VoiceCenterpiece } from '../motion/VoiceCenterpiece';

interface LiveVoiceSectionProps {
  modeLabel: string;
  voiceState?: ConversationState;
  children: ReactNode;
}

export function LiveVoiceSection({
  modeLabel,
  voiceState = 'IDLE',
  children,
}: LiveVoiceSectionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <section
      id="live-voice"
      className="border-b border-black/10 bg-white/60 px-4 py-24 sm:px-8 lg:px-12 dark:border-white/10 dark:bg-white/[0.02]"
    >
      <div className="mx-auto w-full max-w-6xl">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 18 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.25 }}
          transition={{ duration: 0.6 }}
          className="mb-12 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-800 dark:text-teal-300">
              04 — Live Voice Experience ({modeLabel})
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl dark:text-[#f4f2ec]">
              Speak naturally,{' '}
              <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
                in real time.
              </span>
            </h2>
          </div>
          <div className="hidden lg:block">
            <VoiceCenterpiece state={voiceState} size="compact" />
          </div>
        </motion.div>

        {children}
      </div>
    </section>
  );
}
