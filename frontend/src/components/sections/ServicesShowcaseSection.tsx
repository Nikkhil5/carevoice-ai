import { motion } from 'framer-motion';
import { Eye, Smile, Stethoscope } from 'lucide-react';
import type { HealthcareService } from '../../types';

interface ServicesShowcaseSectionProps {
  selectedService: Exclude<HealthcareService, null>;
  onSelectService: (service: Exclude<HealthcareService, null>) => void;
}

const SERVICES: {
  num: string;
  id: Exclude<HealthcareService, null>;
  tagline: string;
  desc: string;
  icon: typeof Stethoscope;
}[] = [
  {
    num: '01',
    id: 'General Consultation',
    tagline: 'Primary care & routine checkups',
    desc: 'Comprehensive intake for everyday symptoms, follow-ups, and general physician consultations.',
    icon: Stethoscope,
  },
  {
    num: '02',
    id: 'Dental Checkup',
    tagline: 'Oral exam & preventive hygiene',
    desc: 'Routine dental examinations, cleanings, and tooth sensitivity consultations with simulated slot checks.',
    icon: Smile,
  },
  {
    num: '03',
    id: 'Eye Checkup',
    tagline: 'Vision screening & optometry',
    desc: 'Comprehensive eye exams, prescription updates, and vision health screenings.',
    icon: Eye,
  },
];

export function ServicesShowcaseSection({
  selectedService,
  onSelectService,
}: ServicesShowcaseSectionProps) {
  return (
    <section className="border-b border-black/10 px-4 py-24 sm:px-8 lg:px-12 dark:border-white/10">
      <div className="mx-auto w-full max-w-6xl">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-800 dark:text-teal-300">
              03 — Healthcare Services
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl dark:text-[#f4f2ec]">
              Three focused{' '}
              <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
                care pathways.
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Select a service below to preview its pathway before launching the voice receptionist.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 lg:grid-cols-3">
          {SERVICES.map(({ num, id, tagline, desc, icon: Icon }) => {
            const active = selectedService === id;
            return (
              <motion.button
                key={id}
                type="button"
                aria-pressed={active}
                onClick={() => onSelectService(id)}
                whileHover={{ y: -4 }}
                transition={{ duration: 0.2 }}
                className={`group flex flex-col justify-between rounded-2xl border p-7 text-left transition focus:outline-none focus:ring-2 focus:ring-teal-600/40 ${
                  active
                    ? 'border-teal-700 bg-slate-950 text-[#f4f2ec] shadow-lg dark:border-teal-400 dark:bg-teal-950/50'
                    : 'border-black/10 bg-white text-slate-900 hover:border-black/25 dark:border-white/10 dark:bg-slate-900 dark:text-white dark:hover:border-white/25'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span
                      className={`font-mono text-xs ${
                        active ? 'text-teal-300' : 'text-slate-400'
                      }`}
                    >
                      {num}
                    </span>
                    <Icon
                      className={`h-5 w-5 ${
                        active ? 'text-teal-300' : 'text-teal-700 dark:text-teal-400'
                      }`}
                    />
                  </div>
                  <h3 className="mt-6 text-xl font-semibold tracking-tight">{id}</h3>
                  <p
                    className={`mt-1 text-xs font-medium ${
                      active ? 'text-teal-300' : 'text-teal-700 dark:text-teal-400'
                    }`}
                  >
                    {tagline}
                  </p>
                  <p
                    className={`mt-4 text-sm leading-relaxed ${
                      active ? 'text-slate-300' : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {desc}
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-current/10 pt-4 text-xs font-medium">
                  <span>{active ? 'Selected pathway' : 'Select service'}</span>
                  <span aria-hidden="true">→</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
