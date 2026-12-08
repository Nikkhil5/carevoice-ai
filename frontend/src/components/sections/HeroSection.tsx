import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { ArrowDownRight } from 'lucide-react';
import { motion, useReducedMotion } from 'framer-motion';
import type { ConversationState } from '../../types';
import { MagneticButton } from '../motion/MagneticButton';
import { SplitText } from '../motion/SplitText';
import { VoiceCenterpiece } from '../motion/VoiceCenterpiece';

gsap.registerPlugin(ScrollTrigger);

interface HeroSectionProps {
  voiceState?: ConversationState;
  onExperienceClick: () => void;
}

export function HeroSection({ voiceState = 'IDLE', onExperienceClick }: HeroSectionProps) {
  const prefersReduced = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const visualRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReduced || !sectionRef.current || !visualRef.current) return;
    const ctx = gsap.context(() => {
      gsap.to(visualRef.current, {
        yPercent: -14,
        ease: 'none',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top top',
          end: 'bottom top',
          scrub: true,
        },
      });
    }, sectionRef);
    return () => ctx.revert();
  }, [prefersReduced]);

  return (
    <section
      ref={sectionRef}
      className="relative flex min-h-[calc(100vh-4.25rem)] items-center overflow-hidden border-b border-black/10 px-4 py-16 sm:px-8 lg:px-12 dark:border-white/10"
    >
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-12 lg:grid-cols-12">
        <div className="lg:col-span-7">
          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="mb-5 text-xs font-semibold uppercase tracking-[0.22em] text-teal-800 dark:text-teal-300"
          >
            CareVoice AI • GPT-6 Luna
          </motion.p>

          <h2 className="text-4xl font-semibold leading-[1.03] tracking-tight text-slate-950 sm:text-6xl lg:text-[4.25rem] dark:text-[#f4f2ec]">
            <SplitText text="Healthcare conversations," />{' '}
            <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
              <SplitText text="reimagined." delay={0.28} />
            </span>
          </h2>

          <motion.p
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.35 }}
            className="mt-6 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg dark:text-slate-300"
          >
            Meet your AI-powered healthcare receptionist. Natural conversations.
            Smarter appointment experiences.
          </motion.p>

          <motion.div
            initial={prefersReduced ? false : { opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.7, delay: 0.48 }}
            className="mt-9 flex flex-wrap items-center gap-4"
          >
            <MagneticButton
              onClick={onExperienceClick}
              className="inline-flex items-center gap-2.5 rounded-full bg-slate-950 px-7 py-3.5 text-sm font-medium text-[#f6f4ef] shadow-sm transition hover:bg-teal-800 focus:outline-none focus:ring-2 focus:ring-teal-600/40 dark:bg-[#f4f2ec] dark:text-slate-950 dark:hover:bg-teal-300"
            >
              <span>Experience CareVoice</span>
              <ArrowDownRight className="h-4 w-4" />
            </MagneticButton>
            <span className="text-xs text-slate-500 dark:text-slate-400">
              Simulated demo environment • Scroll to explore
            </span>
          </motion.div>
        </div>

        <div ref={visualRef} className="flex justify-center lg:col-span-5">
          <VoiceCenterpiece state={voiceState} size="hero" />
        </div>
      </div>
    </section>
  );
}
