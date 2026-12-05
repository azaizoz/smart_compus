import { useCallback, useEffect, useState } from 'react';
import { Megaphone } from 'lucide-react';
import { Department, Group } from '../../contracts/types';
import { Locale } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

interface Announcement {
  id: string;
  titleFr: string;
  titleAr: string;
  bodyFr: string;
  bodyAr: string;
  targetScope: 'all' | 'department' | 'group';
  targetIds: string[];
  published: boolean;
  createdByName: string;
  createdAt: string | null;
}

const SCOPE_LABEL: Record<Announcement['targetScope'], [string, string]> = {
  all: ['الكل', 'Tous'],
  department: ['قسم', 'Département'],
  group: ['مجموعة', 'Groupe'],
};

export function AnnouncementsSection({ locale }: { locale: Locale }) {
  const [items, setItems] = useState<Announcement[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [groups, setGroups] = useState<Group[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const isAr = locale === 'ar';

  const [titleFr, setTitleFr] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [bodyFr, setBodyFr] = useState('');
  const [bodyAr, setBodyAr] = useState('');
  const [targetScope, setTargetScope] = useState<'all' | 'department' | 'group'>('all');
  const [targetIds, setTargetIds] = useState<string[]>([]);

  const loadAll = useCallback(async () => {
    const [a, ref] = await Promise.all([
      apiRequest<{ announcements: Announcement[] }>('/announcements'),
      apiRequest<{ departments: Department[]; groups: Group[]; courses: unknown }>('/academics/reference'),
    ]);
    setItems(a.announcements);
    setDepartments(ref.departments);
    setGroups(ref.groups);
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

  function toggleTarget(id: string) {
    setTargetIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  async function create() {
    if (!titleFr.trim() || !titleAr.trim() || !bodyFr.trim() || !bodyAr.trim()) {
      setError(isAr ? 'عمر كل الخانات' : 'Remplis tous les champs');
      return;
    }
    if (targetScope !== 'all' && targetIds.length === 0) {
      setError(isAr ? 'اختر قسم ولا مجموعة' : 'Choisis un département ou un groupe');
      return;
    }
    setBusy(true);
    try {
      await apiRequest('/announcements', {
        method: 'POST',
        body: JSON.stringify({ titleFr, titleAr, bodyFr, bodyAr, targetScope, targetIds, published: false }),
      });
      setTitleFr('');
      setTitleAr('');
      setBodyFr('');
      setBodyAr('');
      setTargetScope('all');
      setTargetIds([]);
      setMsg(isAr ? 'تم إنشاء الإعلان كمسودة — انشره باش يراه الطلبة' : 'Annonce créée en brouillon');
      setError(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function togglePublish(a: Announcement) {
    setBusy(true);
    try {
      await apiRequest(`/announcements/${a.id}/${a.published ? 'unpublish' : 'publish'}`, { method: 'POST' });
      setError(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  async function remove(a: Announcement) {
    if (!window.confirm(isAr ? 'تحذف هذا الإعلان؟' : 'Supprimer cette annonce ?')) return;
    setBusy(true);
    try {
      await apiRequest(`/announcements/${a.id}`, { method: 'DELETE' });
      setError(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const targets = targetScope === 'department' ? departments : groups;

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center gap-2 mb-4">
          <Megaphone className="h-5 w-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-slate-900">
            {isAr ? 'إعلان جديد' : 'Nouvelle annonce'}
          </h3>
        </div>
        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {msg && <p className="text-sm text-green-700 mb-3">{msg}</p>}
        <div className="grid gap-3 md:grid-cols-2">
          <input value={titleFr} onChange={(e) => setTitleFr(e.target.value)} placeholder="Titre (FR)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
          <input value={titleAr} onChange={(e) => setTitleAr(e.target.value)} placeholder="العنوان (عربي)" className="rounded-md border border-slate-300 px-3 py-2 text-sm" dir="rtl" />
          <textarea value={bodyFr} onChange={(e) => setBodyFr(e.target.value)} placeholder="Message (FR)" rows={3} className="rounded-md border border-slate-300 px-3 py-2 text-sm" />
          <textarea value={bodyAr} onChange={(e) => setBodyAr(e.target.value)} placeholder="النص (عربي)" rows={3} className="rounded-md border border-slate-300 px-3 py-2 text-sm" dir="rtl" />
        </div>
        <div className="mt-3">
          <label className="text-xs text-slate-600">
            {isAr ? 'الاستهداف' : 'Ciblage'}
            <select
              value={targetScope}
              onChange={(e) => {
                setTargetScope(e.target.value as 'all' | 'department' | 'group');
                setTargetIds([]);
              }}
              className="mt-1 w-full rounded-md border border-slate-300 px-2 py-2 text-sm"
            >
              <option value="all">{isAr ? 'الكل' : 'Tous'}</option>
              <option value="department">{isAr ? 'قسم' : 'Département'}</option>
              <option value="group">{isAr ? 'مجموعة' : 'Groupe'}</option>
            </select>
          </label>
        </div>
        {targetScope !== 'all' && (
          <div className="mt-3 flex flex-wrap gap-2">
            {targets.map((tg) => (
              <label key={tg.id} className="inline-flex items-center gap-1 rounded-full border border-slate-300 px-3 py-1 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={targetIds.includes(tg.id)}
                  onChange={() => toggleTarget(tg.id)}
                />
                {isAr ? tg.nameAr : tg.nameFr} ({tg.code})
              </label>
            ))}
          </div>
        )}
        <div className="mt-4">
          <button
            type="button"
            disabled={busy}
            onClick={create}
            className="rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium"
          >
            {isAr ? 'إنشاء الإعلان' : 'Créer l’annonce'}
          </button>
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">
          {isAr ? 'الإعلانات' : 'Annonces'} ({items.length})
        </h3>
        {loading && <p className="text-sm text-slate-500">...</p>}
        {!loading && items.length === 0 && <p className="text-sm text-slate-500">لا توجد إعلانات بعد.</p>}
        <div className="divide-y divide-slate-100">
          {items.map((a) => (
            <div key={a.id} className="py-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium text-slate-900">
                  {isAr ? a.titleAr : a.titleFr}
                </p>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs text-slate-600">
                    {isAr ? SCOPE_LABEL[a.targetScope][0] : SCOPE_LABEL[a.targetScope][1]}
                    {a.targetScope !== 'all' ? ` (${a.targetIds.join(', ')})` : ''}
                  </span>
                  <span className={a.published ? 'rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700' : 'rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700'}>
                    {a.published ? (isAr ? 'منشور' : 'Publiée') : (isAr ? 'مسودة' : 'Brouillon')}
                  </span>
                  <button type="button" disabled={busy} onClick={() => togglePublish(a)} className="rounded-lg bg-white border border-slate-300 px-2 py-1 text-xs">
                    {a.published ? (isAr ? 'إخفاء' : 'Masquer') : (isAr ? 'نشر' : 'Publier')}
                  </button>
                  <button type="button" disabled={busy} onClick={() => remove(a)} className="rounded-lg bg-white border border-red-300 text-red-600 px-2 py-1 text-xs">
                    {isAr ? 'حذف' : 'Supprimer'}
                  </button>
                </div>
              </div>
              <p className="mt-1 text-sm text-slate-600">{isAr ? a.bodyAr : a.bodyFr}</p>
              <p className="mt-1 text-xs text-slate-400">
                {a.createdByName}
                {a.createdAt ? ` · ${new Date(a.createdAt).toLocaleString()}` : ''}
              </p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
