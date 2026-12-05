import { useEffect, useState } from 'react';
import { Calendar, Clock, MapPin } from 'lucide-react';
import { TimetableEntry, UserProfile } from '../../contracts/types';
import { DAYS_LABEL, formatMinute, Locale, T } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';
import { AttendanceQrView } from './AttendanceQrView';

interface ProfessorDashboardProps {
  locale: Locale;
  profile: UserProfile;
}

export function ProfessorDashboard({ locale, profile }: ProfessorDashboardProps) {
  const t = T[locale];
  const [entries, setEntries] = useState<TimetableEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await apiRequest<{ entries: TimetableEntry[] }>('/timetable');
        if (!cancelled) setEntries(res.entries);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, []);

  async function openSession(timetableEntryId: string) {
    try {
      const res = await apiRequest<{ session: { id: string } }>('/attendance/sessions', {
        method: 'POST',
        body: JSON.stringify({ timetableEntryId }),
      });
      setActiveSessionId(res.session.id);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    }
  }

  return (
    <div className="space-y-6">
      <div className="rounded-xl bg-indigo-50 border border-indigo-200 p-4 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-semibold text-indigo-950">
            {locale === 'ar' ? profile.fullNameAr : profile.fullNameFr}
          </h2>
          <p className="text-xs text-indigo-700 mt-1">{t.profUpcomingNotice}</p>
        </div>
        <span className="inline-flex items-center rounded-full bg-indigo-100 px-3 py-1 text-xs font-medium text-indigo-800">
          {t.roleProfessor}
        </span>
      </div>

      {activeSessionId && (
        <AttendanceQrView sessionId={activeSessionId} onClosed={() => setActiveSessionId(null)} />
      )}

      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="h-5 w-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-slate-900">{t.profTabSchedule}</h3>
        </div>

        {loading && <p className="text-sm text-slate-500">{t.loading}</p>}
        {error && <p className="text-sm text-red-600">{error}</p>}

        {!loading && !error && entries.length === 0 && (
          <p className="text-sm text-slate-500">{t.noEntries}</p>
        )}

        <div className="grid gap-3 md:grid-cols-2">
          {entries.map((entry) => (
            <div
              key={entry.id}
              className="rounded-xl border border-slate-200 p-4 bg-slate-50/70 flex flex-col gap-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                  {entry.courseCode} · {entry.sessionType}
                </span>
                <span className="rounded-md bg-slate-200 px-2 py-0.5 text-xs font-medium text-slate-700">
                  {entry.groupId}
                </span>
              </div>
              <h4 className="font-semibold text-slate-900">
                {locale === 'ar' ? entry.courseTitleAr : entry.courseTitleFr}
              </h4>
              <div className="flex flex-wrap items-center gap-4 text-xs text-slate-600">
                <span className="inline-flex items-center gap-1">
                  <Calendar className="h-3.5 w-3.5" />
                  {DAYS_LABEL[locale][entry.dayOfWeek]}
                </span>
                <span className="inline-flex items-center gap-1" dir="ltr">
                  <Clock className="h-3.5 w-3.5" />
                  {formatMinute(entry.startMinute)} - {formatMinute(entry.endMinute)}
                </span>
                <span className="inline-flex items-center gap-1">
                  <MapPin className="h-3.5 w-3.5" />
                  {entry.roomLabel}
                </span>
              </div>
              <button
                type="button"
                onClick={() => openSession(entry.id)}
                className="mt-2 rounded-lg bg-indigo-600 text-white px-3 py-1.5 text-xs font-medium self-start"
              >
                بدء الحضور QR
              </button>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
