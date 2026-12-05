import { useEffect, useState } from 'react';
import { GraduationCap } from 'lucide-react';
import { TimetableEntry } from '../../contracts/types';
import { Locale } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

interface GradeStudent {
  uid: string;
  studentCode: string | null;
  fullNameFr: string;
  fullNameAr: string;
  groupId: string;
  courseIds: string[];
}

interface Grade {
  id: string;
  courseId: string;
  courseCode: string;
  courseTitleFr: string;
  courseTitleAr: string;
  studentId: string;
  studentCode: string | null;
  studentFullNameFr: string;
  studentFullNameAr: string;
  groupId: string;
  tp: number | null;
  ds: number | null;
  examen: number | null;
  average: number | null;
  published: boolean;
}

function parseScore(v: string): number | null {
  if (v.trim() === '') return null;
  const n = Number(v.replace(',', '.'));
  return Number.isFinite(n) ? n : null;
}

export function GradesSection({ locale, entries }: { locale: Locale; entries: TimetableEntry[] }) {
  const [students, setStudents] = useState<GradeStudent[]>([]);
  const [grades, setGrades] = useState<Grade[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [courseId, setCourseId] = useState('');
  const [studentId, setStudentId] = useState('');
  const [tp, setTp] = useState('');
  const [ds, setDs] = useState('');
  const [examen, setExamen] = useState('');
  const [busy, setBusy] = useState(false);

  const courses = Array.from(
    new Map(entries.map((e) => [e.courseId, e])).values(),
  );

  useEffect(() => {
    if (courses.length > 0 && !courseId) setCourseId(courses[0].courseId);
  }, [courses, courseId]);

  async function loadAll() {
    const [s, g] = await Promise.all([
      apiRequest<{ students: GradeStudent[] }>('/grades/students'),
      apiRequest<{ grades: Grade[] }>('/grades'),
    ]);
    setStudents(s.students);
    setGrades(g.grades);
  }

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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const studentsForCourse = students.filter((s) => s.courseIds.includes(courseId));
  const courseGrades = grades.filter((g) => g.courseId === courseId);

  function selectStudent(uid: string) {
    setStudentId(uid);
    const existing = grades.find((g) => g.courseId === courseId && g.studentId === uid);
    setTp(existing?.tp != null ? String(existing.tp) : '');
    setDs(existing?.ds != null ? String(existing.ds) : '');
    setExamen(existing?.examen != null ? String(existing.examen) : '');
    setMsg(null);
  }

  async function saveGrade() {
    const tpV = parseScore(tp);
    const dsV = parseScore(ds);
    const exV = parseScore(examen);
    if (!courseId || !studentId) {
      setError('اختر المادة والطالب أولا');
      return;
    }
    if (tpV == null && dsV == null && exV == null) {
      setError('أدخل نتيجة واحدة على الأقل');
      return;
    }
    for (const v of [tpV, dsV, exV]) {
      if (v != null && (v < 0 || v > 20)) {
        setError('النتائج من 0 إلى 20');
        return;
      }
    }
    setBusy(true);
    try {
      const res = await apiRequest<{ grade: Grade }>('/grades', {
        method: 'POST',
        body: JSON.stringify({ courseId, studentId, tp: tpV, ds: dsV, examen: exV }),
      });
      await loadAll();
      setMsg(`تم الحفظ — المعدل: ${res.grade.average ?? '—'} / 20`);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(grade: Grade) {
    setBusy(true);
    try {
      await apiRequest(`/grades/${grade.id}/${grade.published ? 'unpublish' : 'publish'}`, {
        method: 'POST',
      });
      await loadAll();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function deleteGrade(grade: Grade) {
    if (!window.confirm(locale === 'ar' ? 'تحذف هذه النتيجة؟' : 'Supprimer cette note ?')) return;
    setBusy(true);
    try {
      await apiRequest(`/grades/${grade.id}`, { method: 'DELETE' });
      await loadAll();
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const course = courses.find((c) => c.courseId === courseId);

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center gap-2 mb-4">
        <GraduationCap className="h-5 w-5 text-indigo-600" />
        <h3 className="text-lg font-semibold text-slate-900">
          {locale === 'ar' ? 'النتائج' : 'Notes'}
        </h3>
      </div>

      {loading && <p className="text-sm text-slate-500">...</p>}
      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {msg && <p className="text-sm text-green-700 mb-3">{msg}</p>}

      {!loading && courses.length === 0 && (
        <p className="text-sm text-slate-500">لا توجد مواد بعد.</p>
      )}

      {courses.length > 0 && (
        <div className="flex flex-col gap-3">
          <div className="grid gap-3 md:grid-cols-2">
            <label className="text-xs text-slate-600">
              المادة
              <select
                value={courseId}
                onChange={(e) => {
                  setCourseId(e.target.value);
                  setStudentId('');
                  setTp('');
                  setDs('');
                  setExamen('');
                }}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
              >
                {courses.map((c) => (
                  <option key={c.courseId} value={c.courseId}>
                    {c.courseCode} — {locale === 'ar' ? c.courseTitleAr : c.courseTitleFr}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-xs text-slate-600">
              الطالب
              <select
                value={studentId}
                onChange={(e) => selectStudent(e.target.value)}
                className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
              >
                <option value="">—</option>
                {studentsForCourse.map((s) => (
                  <option key={s.uid} value={s.uid}>
                    {locale === 'ar' ? s.fullNameAr : s.fullNameFr} ({s.studentCode ?? s.groupId})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="grid grid-cols-3 gap-3">
            {([
              ['TP (20%)', tp, setTp],
              ['DS (30%)', ds, setDs],
              ['Examen (50%)', examen, setExamen],
            ] as const).map(([label, value, setter]) => (
              <label key={label} className="text-xs text-slate-600">
                {label}
                <input
                  type="number"
                  min={0}
                  max={20}
                  step={0.25}
                  value={value}
                  onChange={(e) => setter(e.target.value)}
                  placeholder="— / 20"
                  className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
                />
              </label>
            ))}
          </div>

          <div>
            <button
              type="button"
              disabled={busy || !studentId}
              onClick={saveGrade}
              className="rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium"
            >
              حفظ النتيجة
            </button>
            {course && (
              <span className="ml-3 text-xs text-slate-500">
                {course.courseCode} — {studentsForCourse.length} طالب
              </span>
            )}
          </div>

          <div className="mt-2 divide-y divide-slate-100">
            {courseGrades.length === 0 && (
              <p className="text-sm text-slate-500 py-2">لا توجد نتائج بعد لهذه المادة.</p>
            )}
            {courseGrades.map((g) => (
              <div key={g.id} className="py-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-medium text-slate-900">
                    {locale === 'ar' ? g.studentFullNameAr : g.studentFullNameFr}
                    <span className="ml-2 text-xs text-slate-500">{g.studentCode}</span>
                  </p>
                  <p className="text-xs text-slate-600" dir="ltr">
                    TP {g.tp ?? '—'} · DS {g.ds ?? '—'} · Ex {g.examen ?? '—'}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-indigo-50 px-3 py-1 text-sm font-bold text-indigo-700" dir="ltr">
                    {g.average ?? '—'} / 20
                  </span>
                  <span
                    className={
                      g.published
                        ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700'
                        : 'rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700'
                    }
                  >
                    {g.published ? 'منشورة' : 'مسودة'}
                  </span>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => togglePublish(g)}
                    className="rounded-lg bg-white border border-slate-300 px-2 py-1 text-xs"
                  >
                    {g.published ? 'إخفاء' : 'نشر'}
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => deleteGrade(g)}
                    className="rounded-lg bg-white border border-red-300 text-red-600 px-2 py-1 text-xs"
                  >
                    حذف
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
