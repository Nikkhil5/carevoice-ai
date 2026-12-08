import { motion, useReducedMotion } from 'framer-motion';
import type { BookingSummary, LatencyMetrics } from '../../types';
import { BookingSummaryCard } from '../BookingSummaryCard';
import { BookingsListCard } from '../BookingsListCard';
import { PerformancePanel } from '../PerformancePanel';

interface AppointmentSectionProps {
  booking: BookingSummary;
  metrics: LatencyMetrics;
  nativeMode?: boolean;
}

export function AppointmentSection({
  booking,
  metrics,
  nativeMode = false,
}: AppointmentSectionProps) {
  const prefersReduced = useReducedMotion();

  return (
    <section className="border-b border-black/10 px-4 py-24 sm:px-8 lg:px-12 dark:border-white/10">
      <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-12 lg:grid-cols-12">
        <motion.div
          initial={prefersReduced ? false : { opacity: 0, y: 16 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.3 }}
          transition={{ duration: 0.6 }}
          className="lg:col-span-5"
        >
          <p className="text-xs font-semibold uppercase tracking-[0.22em] text-teal-800 dark:text-teal-300">
            05 — Appointment Experience
          </p>
          <h2 className="mt-4 text-3xl font-semibold tracking-tight text-slate-950 sm:text-5xl dark:text-[#f4f2ec]">
            Transparent state &amp;{' '}
            <span className="font-editorial italic font-normal text-teal-800 dark:text-teal-300">
              diagnostics.
            </span>
          </h2>
          <p className="mt-4 text-sm leading-relaxed text-slate-600 dark:text-slate-400">
            Every captured detail and stage-by-stage timing is surfaced cleanly—without
            fabricated availability or placeholder latency numbers.
          </p>
        </motion.div>

        <div className="space-y-6 lg:col-span-7">
          <BookingSummaryCard booking={booking} nativeMode={nativeMode} />
          <BookingsListCard
            refreshKey={`${booking.confirmationStatus}-${booking.service}-${booking.patientName}-${booking.preferredTime}`}
          />
          <PerformancePanel metrics={metrics} nativeMode={nativeMode} />
        </div>
      </div>
    </section>
  );
}
