import { useCallback, useEffect, useState } from 'react';
import { CalendarClock, RefreshCw } from 'lucide-react';
import { api } from '../services/api';
import type { DemoBookingRecord } from '../types';

interface BookingsListCardProps {
  /** Incremented or changed when a new booking may have been persisted. */
  refreshKey?: string | number;
}

/**
 * Displays simulated demo appointments persisted in SQLite (`GET /api/bookings`),
 * showing department, patient name, date, and time on the home page.
 */
export function BookingsListCard({ refreshKey }: BookingsListCardProps) {
  const [bookings, setBookings] = useState<DemoBookingRecord[]>([]);
  const [loading, setLoading] = useState(false);

  const loadBookings = useCallback(async () => {
    setLoading(true);
    try {
      const res = await api.getBookings();
      setBookings(res.bookings);
    } catch {
      // Backend may be offline in standalone Native Embed mode; keep empty gracefully
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadBookings();
  }, [loadBookings, refreshKey]);

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-xs dark:border-slate-800 dark:bg-slate-900">
      <div className="mb-4 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <CalendarClock className="h-4 w-4 text-teal-600 dark:text-teal-400" />
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Scheduled Demo Appointments
          </h3>
        </div>
        <button
          type="button"
          onClick={() => void loadBookings()}
          aria-label="Refresh demo appointments"
          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-[11px] font-medium text-slate-600 transition hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <RefreshCw className={`h-3 w-3 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </button>
      </div>

      {bookings.length === 0 ? (
        <p className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          No simulated appointments recorded yet. Complete a booking in{' '}
          <a href="?mode=custom" className="font-medium text-teal-700 underline dark:text-teal-400">
            Custom
          </a>{' '}
          or{' '}
          <a href="?mode=vad" className="font-medium text-teal-700 underline dark:text-teal-400">
            VAD
          </a>{' '}
          mode to see it listed here with department and time.
        </p>
      ) : (
        <ul className="divide-y divide-slate-100 dark:divide-slate-800/80">
          {bookings.map((b) => (
            <li key={b.id} className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-xs font-semibold text-slate-900 dark:text-white">
                  {b.department}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400">
                  Patient: {b.patient_name}
                </p>
              </div>
              <div className="text-right">
                <p className="font-mono text-xs font-medium text-teal-700 dark:text-teal-300">
                  {b.slot_date} • {b.slot_time}
                </p>
                <span className="inline-block rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                  {b.status}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
