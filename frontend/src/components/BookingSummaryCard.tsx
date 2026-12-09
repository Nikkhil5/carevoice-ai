import { Calendar, CheckCircle2, Clock, Stethoscope, User } from 'lucide-react';
import type { BookingSummary } from '../types';

interface BookingSummaryCardProps {
  booking: BookingSummary;
  nativeMode?: boolean;
}

export function BookingSummaryCard({ booking, nativeMode = false }: BookingSummaryCardProps) {
  const rows = [
    { icon: Stethoscope, label: 'Service', value: booking.service },
    { icon: User, label: 'Preferred Specialist', value: booking.preferredSpecialist ?? null },
    { icon: User, label: 'Patient Name', value: booking.patientName },
    { icon: Calendar, label: 'Preferred Date', value: booking.preferredDate },
    { icon: Clock, label: 'Preferred Time', value: booking.preferredTime },
  ];

  const badgeStyle =
    booking.confirmationStatus === 'Test Booking Prepared'
      ? 'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-900/60 dark:bg-emerald-950/60 dark:text-emerald-300'
      : booking.confirmationStatus === 'In Progress'
        ? 'border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/60 dark:text-amber-300'
        : 'border-slate-200 bg-slate-100 text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300';

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Booking Summary
          </h2>
        </div>
        <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${badgeStyle}`}>
          {booking.confirmationStatus}
        </span>
      </div>

      <dl className="divide-y divide-slate-100 dark:divide-slate-800/80">
        {rows.map(({ icon: Icon, label, value }) => (
          <div key={label} className="flex items-center justify-between py-2.5 text-sm first:pt-0 last:pb-0">
            <dt className="flex items-center gap-2 text-xs font-medium text-slate-500 dark:text-slate-400">
              <Icon className="h-3.5 w-3.5" />
              <span>{label}</span>
            </dt>
            <dd
              className={`text-xs font-medium ${
                value
                  ? 'text-slate-900 dark:text-slate-100'
                  : 'text-slate-400 dark:text-slate-500'
              }`}
            >
              {value ?? 'Not provided'}
            </dd>
          </div>
        ))}
      </dl>

      {booking.confirmationStatus === 'Test Booking Prepared' && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/80 px-3.5 py-2.5 text-xs text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/40 dark:text-emerald-200">
          <p className="font-semibold">Demo Appointment Details Confirmed</p>
          <p className="mt-0.5 text-[11px]">
            {booking.service ?? 'Service'} • {booking.patientName ?? 'Patient'} •{' '}
            {booking.preferredDate ?? 'Date'} at {booking.preferredTime ?? 'Time'}
          </p>
        </div>
      )}

      <p className="mt-4 rounded-xl border border-slate-200/70 bg-slate-50 px-3 py-2.5 text-[11px] leading-relaxed text-slate-500 dark:border-slate-800 dark:bg-slate-800/50 dark:text-slate-400">
        {nativeMode
          ? 'Live booking sync is unavailable in Native Embed mode: Agentplace runs inside an isolated cross-origin iframe. All bookings are simulated demos only.'
          : 'Simulated demo booking only — no real hospital appointment is reserved.'}
      </p>
    </section>
  );
}
