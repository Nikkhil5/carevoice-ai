import { motion } from 'framer-motion';
import { Eye, HeartPulse, ShieldCheck, Smile, Stethoscope } from 'lucide-react';
import type { HealthcareService } from '../../types';

interface ServicesShowcaseSectionProps {
  selectedService: Exclude<HealthcareService, null>;
  onSelectService: (service: Exclude<HealthcareService, null>) => void;
}

const SERVICES: {
  num: string;
  id: Exclude<HealthcareService, null>;
  specialist: string;
  hours: string;
  tagline: string;
  desc: string;
  icon: typeof Stethoscope;
}[] = [
  {
    num: '01',
    id: 'General Consultation',
    specialist: 'Dr. Meera Kapoor',
    hours: 'Mon, Wed, Fri • 9 AM–1 PM',
    tagline: 'General Physician (MBBS, MD)',
    desc: 'First point of contact for a patient who wants to discuss a general health concern with a physician.',
    icon: Stethoscope,
  },
  {
    num: '02',
    id: 'Preventive Health Consultation',
    specialist: 'Dr. Meera Kapoor',
    hours: 'Mon, Wed, Fri • 9 AM–1 PM',
    tagline: 'Wellness & Preventive Care',
    desc: 'Discussion with a physician about general wellness and preventive-care questions.',
    icon: ShieldCheck,
  },
  {
    num: '03',
    id: 'Fever, Cold & Cough Consultation',
    specialist: 'Dr. Meera Kapoor',
    hours: 'Mon, Wed, Fri • 9 AM–1 PM',
    tagline: 'Common Illness Intake',
    desc: 'Physician consultation request for common illness-related concerns (demo routing only).',
    icon: HeartPulse,
  },
  {
    num: '04',
    id: 'Dental Check-up',
    specialist: 'Dr. Arjun Malhotra',
    hours: 'Tue, Thu, Sat • 10 AM–2 PM',
    tagline: 'Dental Specialist (BDS, MDS)',
    desc: 'Appointment request for a dental assessment and discussion of oral-health concerns.',
    icon: Smile,
  },
  {
    num: '05',
    id: 'Eye Check-up',
    specialist: 'Dr. Sara Thomas',
    hours: 'Mon, Thu, Sat • 2 PM–6 PM',
    tagline: 'Ophthalmologist (MBBS, MS)',
    desc: 'Appointment request for an eye-health or vision-related assessment.',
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
              03 — CareBridge Family Clinic Services
            </p>
            <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl dark:text-[#f4f2ec]">
              Five focused{' '}
              <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
                care pathways.
              </span>
            </h2>
          </div>
          <p className="max-w-sm text-xs leading-relaxed text-slate-500 dark:text-slate-400">
            Select any of the five CareBridge demonstration services below. Listed hours are sample recurring clinic hours, not live availability.
          </p>
        </div>

        <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map(({ num, id, specialist, hours, tagline, desc, icon: Icon }) => {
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
                    {specialist} • {tagline}
                  </p>
                  <p
                    className={`mt-1 text-[11px] ${
                      active ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
                    }`}
                  >
                    {hours}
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
