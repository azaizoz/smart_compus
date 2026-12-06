import { useCallback, useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { Course, Department, Group } from '../../contracts/types';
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
  createdBy?: string | null;
  createdAt?: string | null;
  isActive: boolean;
}

interface Room {
  id: string;
  code: string;
  nameFr: string;
  type: string;
}

export function ExamsSection({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<Exam[]>([]);
  const [courses, setCourses] = useState<Course[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [rooms, setRooms] = useState<Room[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isAr = locale === 'ar';

  const [courseId, setCourseId] = useState('');
  const [groupId, setGroupId] = useState('');
  const [date, setDate] = useState('');
  const [start, setStart] = useState('08:30');
  const [end, setEnd] = useState('10:00');
  const [roomLabel, setRoomLabel] = useState('');

  const todayStr = new Date().toISOString().slice(0, 10);

  const loadAll = useCallback(async () => {
    const [e, ref, roomsRes] = await Promise.all([
      apiRequest<{ exams: Exam[] }>('/exams'),
      apiRequest<{ departments: Department[]; groups: Group[]; courses: Course[] }>('/academics/reference'),
      apiRequest<{ rooms: Room[] } | Room[]>('/rooms'),
    ]);
    const roomsList = Array.isArray(roomsRes) ? roomsRes : roomsRes.rooms;
    setItems(e.exams);
    setCourses(ref.courses);
    setGroups(ref.groups);
    setRooms(roomsList);
    if (ref.courses.length > 0) {
      setCourseId((prev) => prev || ref.courses[0].id);
      setGroupId((prev) => prev || ref.courses[0].groupIds[0] || '');
    }
    if (roomsList.length > 0) {
      setRoomLabel((prev) => prev || roomsList[0].code);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        await loadAll();
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadAll]);

  const selectedCourse = courses.find((c) => c.id === courseId);
  const courseGroups = groups.filter((g) => selectedCourse?.groupIds.includes(g.id));

  async function create() {
    if (!courseId || !groupId || !date || !start || !end || !roomLabel) {
      setError(isAr ? 'عمر كل الخانات' : 'Remplis tous les champs');
      return;
    }
    if (start >= end) {
      setError(isAr ? 'وقت البداية لازم يكون قبل وقت النهاية' : "L'heure de début doit être avant l'heure de fin");
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/exams', {
        method: 'POST',
        body: JSON.stringify({ courseId, groupId, date, start, end, roomLabel }),
      });
      setMsg(isAr ? 'تم إنشاء الامتحان — الطلبة باش يجيهم notification' : 'Examen créé — les étudiants seront notifiés');
      setError(null);
      setDate('');
      await loadAll();
    } catch (err) {
      const raw = err instanceof Error ? err.message : 'Error';
      if (raw.includes('EXAM_ALREADY_EXISTS') || raw.toLowerCase().includes('already exists')) {
        setError(isAr ? 'يوجد امتحان لنفس المادة والمجموعة في هذا التاريخ والوقت' : 'Un examen existe déjà pour ce cours, ce groupe, cette date et cet horaire');
      } else {
        setError(raw);
      }
    } finally {
      setBusy(false);
    }
  }

  async function remove(ex: Exam) {
    if (!window.confirm(isAr ? 'تحذف هذا الامتحان؟' : 'Supprimer cet examen ?')) return;
    setBusy(true);
    try {
      await apiRequest(`/exams/${ex.id}`, { method: 'DELETE' });
      setError(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const sorted = [...items].sort((a, b) => a.date.localeCompare(b.date) || a.startMinute - b.startMinute);
  const isPast = (ex: Exam) => ex.date < todayStr;
  const groupCode = (id: string) => groups.find((g) => g.id === id)?.code ?? id;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <GraduationCap className="h-5 w-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-slate-900">
            {isAr ? 'امتحان جديد' : 'Nouvel examen'}
          </h3>
        </div>
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {msg && <p className="text-sm text-green-700 mb-3">{msg}</p>}
        <div className="grid gap-3 md:grid-cols-2">
          <label className="text-xs text-slate-600">
            {isAr ? 'المادة' : 'Cours'}
            <select
              value={courseId}
              onChange={(e) => {
                const nextId = e.target.value;
                setCourseId(nextId);
                const found = courses.find((c) => c.id === nextId);
                if (found?.groupIds[0]) setGroupId(found.groupIds[0]);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.code} — {isAr ? c.titleAr : c.titleFr}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600">
            {isAr ? 'المجموعة' : 'Groupe'}
            <select
              value={groupId}
              onChange={(e) => setGroupId(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
            >
              {courseGroups.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.code}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600">
            {isAr ? 'التاريخ' : 'Date'}
            <input
              type="date"
              min={todayStr}
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
              dir="ltr"
            />
          </label>
          <label className="text-xs text-slate-600">
            {isAr ? 'القاعة' : 'Salle'}
            <select
              value={roomLabel}
              onChange={(e) => setRoomLabel(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
            >
              {rooms.map((r) => (
                <option key={r.id} value={r.code}>
                  {r.code} — {r.nameFr}
                </option>
              ))}
            </select>
          </label>
          <label className="text-xs text-slate-600">
            {isAr ? 'من' : 'Début'}
            <input
              type="time"
              value={start}
              onChange={(e) => setStart(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
              dir="ltr"
            />
          </label>
          <label className="text-xs text-slate-600">
            {isAr ? 'إلى' : 'Fin'}
            <input
              type="time"
              value={end}
              onChange={(e) => setEnd(e.target.value)}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
              dir="ltr"
            />
          </label>
        </div>
        <div className="mt-4">
          <button
            type="button"
            disabled={busy}
            onClick={create}
            className="rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium"
          >
            {isAr ? 'إنشاء الامتحان' : 'Créer l’examen'}
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">
          {isAr ? 'الامتحانات' : 'Examens'} ({sorted.length})
        </h3>
        {loading && <p className="text-sm text-slate-500">...</p>}
        {!loading && sorted.length === 0 && <p className="text-sm text-slate-500">لا توجد امتحانات بعد.</p>}
        <div className="divide-y divide-slate-100">
          {sorted.map((ex) => (
            <div key={ex.id} className={`py-3 ${isPast(ex) ? 'opacity-50' : ''}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">
                  {isAr ? ex.courseTitleAr : ex.courseTitleFr} ({ex.courseCode})
                </p>
                <div className="flex items-center gap-2">
                  {isPast(ex) && (
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                      {isAr ? 'منتهي' : 'Terminé'}
                    </span>
                  )}
                  <button type="button" disabled={busy} onClick={() => remove(ex)} className="rounded-lg bg-white border border-red-300 text-red-600 px-2 py-1 text-xs">
                    {isAr ? 'حذف' : 'Supprimer'}
                  </button>
                </div>
              </div>
              <p className="mt-1 text-sm text-slate-600">
                {groupCode(ex.groupId)} · {ex.date} ·{' '}
                <span dir="ltr">
                  {ex.start}–{ex.end}
                </span>{' '}
                · {ex.roomLabel}
              </p>
              <p className="mt-1 text-xs text-slate-400">
                {isAr ? ex.professorNameAr : ex.professorNameFr}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
