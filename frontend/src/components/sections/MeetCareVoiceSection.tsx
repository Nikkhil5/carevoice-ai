import { motion, useReducedMotion } from 'framer-motion';

const DEMO_EXCHANGE = [
  {
    speaker: 'Patient',
    text: 'I need a Dental Checkup tomorrow. Is 11 AM available?',
  },
  {
    speaker: 'CareVoice AI',
    text: '11:00 AM is marked booked in our simulated demo schedule. Would 10:30 AM or 3:30 PM work for you?',
  },
  {
    speaker: 'Patient',
    text: 'Let’s do 10:30 AM. My name is Nikhil Dey.',
  },
];

export function MeetCareVoiceSection() {
  const prefersReduced = useReducedMotion();

  return (
    <section className="border-b border-black/10 bg-[#111315] px-4 py-24 text-[#f4f2ec] sm:px-8 lg:px-12 dark:border-white/10">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-center gap-14 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-400">
            01 — Meet CareVoice
          </p>
          <h2 className="mt-4 text-3xl font-semibold leading-tight tracking-tight sm:text-5xl">
            Human warmth,{' '}
            <span className="font-editorial italic font-normal text-teal-300">
              zero friction.
            </span>
          </h2>
          <p className="mt-5 text-sm leading-relaxed text-slate-300 sm:text-base">
            Patients speak naturally—correcting names, switching services mid-sentence,
            or asking about open timings—without navigating rigid phone trees.
          </p>
        </div>

        <div className="space-y-4 lg:col-span-7">
          {DEMO_EXCHANGE.map((item, idx) => {
            const isPatient = item.speaker === 'Patient';
            return (
              <motion.div
                key={item.text}
                initial={prefersReduced ? false : { opacity: 0, y: 20 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.4 }}
                transition={{ duration: 0.55, delay: idx * 0.14 }}
                className={`flex flex-col ${isPatient ? 'items-end' : 'items-start'}`}
              >
                <span className="mb-1.5 text-[11px] font-medium uppercase tracking-wider text-slate-400">
                  {item.speaker}
                </span>
                <div
                  className={`max-w-lg rounded-2xl px-5 py-3.5 text-sm leading-relaxed ${
                    isPatient
                      ? 'bg-teal-700/90 text-white'
                      : 'border border-white/10 bg-white/5 text-slate-100'
                  }`}
                >
                  {item.text}
                </div>
              </motion.div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
