import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { Locale } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

interface Exam {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitleFr: string;
  courseTitleAr: string;
  professorId: string;
  professorNameFr: string;
  professorNameAr: string;
  groupId: string;
  date: string;
  dayOfWeek: number;
  start: string;
  end: string;
  startMinute: number;
  endMinute: number;
  roomLabel: string;
  isActive: boolean;
}

function todayStr(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Africa/Tunis',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

function daysLeft(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [ty, tm, td] = todayStr().split('-').map(Number);
  const examDay = new Date(y, m - 1, d);
  const today = new Date(ty, tm - 1, td);
  return Math.round((examDay.getTime() - today.getTime()) / 86400000);
}

export function ProfessorExamsSection({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const isAr = locale === 'ar';

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await apiRequest<{ exams: Exam[] } | Exam[]>('/exams');
        if (!cancelled) setItems(Array.isArray(res) ? res : res.exams ?? []);
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const upcoming = items
    .filter((e) => daysLeft(e.date) >= 0)
    .sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute);

  const countdown = (d: number) =>
    d === 0
      ? isAr
        ? 'اليوم'
        : "Aujourd'hui"
      : d === 1
        ? isAr
          ? 'غدا'
          : 'Demain'
        : isAr
          ? `بعد ${d} أيام`
          : `Dans ${d} jours`;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <GraduationCap className="h-5 w-5 text-indigo-600" />
        <h3 className="text-lg font-semibold text-slate-900">
          {isAr ? 'الفروض (DS)' : 'Devoirs surveillés (DS)'}
        </h3>
      </div>
      {loading && <p className="text-sm text-slate-500">...</p>}
      {error && <p className="text-sm text-red-600">{error}</p>}
      {!loading && !error && upcoming.length === 0 && (
        <p className="text-sm text-slate-500">
          {isAr ? 'لا توجد فروض قادمة' : 'Aucun devoir à venir'}
        </p>
      )}
      <div className="divide-y divide-slate-100">
        {upcoming.map((ex) => {
          const d = daysLeft(ex.date);
          const badge =
            d === 0
              ? 'bg-red-100 text-red-700'
              : d === 1
                ? 'bg-amber-100 text-amber-800'
                : 'bg-indigo-100 text-indigo-700';
          return (
            <div key={ex.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">
                  {isAr ? ex.courseTitleAr : ex.courseTitleFr} ({ex.courseCode})
                </p>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${badge}`}>
                  {countdown(d)}
                </span>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {ex.groupId} · {ex.date} ·{' '}
                <span dir="ltr">
                  {ex.start}–{ex.end}
                </span>{' '}
                · {ex.roomLabel}
              </p>
            </div>
          );
        })}
      </div>
    </section>
  );
}
