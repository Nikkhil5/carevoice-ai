import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { motion, useReducedMotion } from 'framer-motion';

gsap.registerPlugin(ScrollTrigger);

const STEPS = [
  {
    num: '01',
    title: 'Patient speaks',
    desc: 'Natural voice capture with acoustic echo cancellation and real-time speech detection.',
  },
  {
    num: '02',
    title: 'AI understands',
    desc: 'GPT-6 Luna tracks intent, handles mid-turn corrections, and clarifies ambiguous requests.',
  },
  {
    num: '03',
    title: 'Checks demo availability',
    desc: 'Deterministic SQLite slot lookup distinguishes Available vs. Booked simulated timings.',
  },
  {
    num: '04',
    title: 'Presents appointment summary',
    desc: 'Structured booking details update live with clear simulated-demo disclosure.',
  },
];

export function HowItWorksSection() {
  const prefersReduced = useReducedMotion();
  const containerRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (prefersReduced) return;
    const timer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 150);
    return () => window.clearTimeout(timer);
  }, [prefersReduced]);

  return (
    <section
      ref={containerRef}
      className="w-full border-b border-black/10 px-4 py-24 sm:px-8 lg:px-12 dark:border-white/10"
    >
      <div className="mx-auto w-full max-w-6xl">
        <div className="max-w-2xl">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-800 dark:text-teal-300">
            02 — How It Works
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl dark:text-[#f4f2ec]">
            From first word to{' '}
            <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
              verified summary.
            </span>
          </h2>
        </div>

        <div className="mt-14 grid grid-cols-1 gap-8 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map((step, idx) => (
            <motion.div
              key={step.num}
              initial={prefersReduced ? false : { opacity: 0, y: 24 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.15 }}
              transition={{ duration: 0.55, delay: idx * 0.1, ease: [0.22, 1, 0.36, 1] }}
              className="border-t border-black/15 pt-6 dark:border-white/15"
            >
              <span className="font-mono text-xs font-medium text-teal-700 dark:text-teal-300">
                {step.num}
              </span>
              <h3 className="mt-3 text-lg font-semibold text-slate-950 dark:text-white">
                {step.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
                {step.desc}
              </p>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
}
