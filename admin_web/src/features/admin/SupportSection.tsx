import { useCallback, useEffect, useState } from 'react';
import { LifeBuoy } from 'lucide-react';
import { Locale } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

interface SupportTicket {
  id: string;
  studentId: string;
  studentName: string;
  subject: string;
  message: string;
  status: 'open' | 'in_progress' | 'closed';
  adminReply: string | null;
  createdAt: string | null;
  closedAt: string | null;
}

const STATUS_LABEL: Record<SupportTicket['status'], [string, string]> = {
  open: ['مفتوحة', 'Ouverte'],
  in_progress: ['قيد المعالجة', 'En cours'],
  closed: ['مغلقة', 'Fermée'],
};

const STATUS_STYLE: Record<SupportTicket['status'], string> = {
  open: 'bg-red-100 text-red-700',
  in_progress: 'bg-amber-100 text-amber-700',
  closed: 'bg-green-100 text-green-700',
};

export function SupportSection({ locale }: { locale: Locale }) {
  const [tickets, setTickets] = useState<SupportTicket[]>([]);
  const [filter, setFilter] = useState<'all' | SupportTicket['status']>('all');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const isAr = locale === 'ar';

  const loadAll = useCallback(async () => {
    const query = filter === 'all' ? '' : `?status=${filter}`;
    const res = await apiRequest<{ tickets: SupportTicket[] }>(`/support/tickets${query}`);
    setTickets(res.tickets);
  }, [filter]);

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

  async function updateTicket(t: SupportTicket, patch: { status?: SupportTicket['status']; adminReply?: string | null }) {
    setBusy(true);
    try {
      await apiRequest(`/support/tickets/${t.id}`, { method: 'PATCH', body: JSON.stringify(patch) });
      setError(null);
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
    } finally {
      setBusy(false);
    }
  }

  const openCount = tickets.filter((t) => t.status === 'open').length;

  return (
    <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <LifeBuoy className="h-5 w-5 text-indigo-600" />
          <h3 className="text-lg font-semibold text-slate-900">
            {isAr ? 'تذاكر الدعم' : 'Tickets de support'}
          </h3>
          {openCount > 0 && (
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700">
              {openCount} {isAr ? 'مفتوحة' : 'ouvertes'}
            </span>
          )}
        </div>
        <select
          value={filter}
          onChange={(e) => setFilter(e.target.value as 'all' | SupportTicket['status'])}
          className="rounded-md border border-slate-300 px-2 py-1 text-sm"
        >
          <option value="all">{isAr ? 'الكل' : 'Toutes'}</option>
          <option value="open">{isAr ? 'مفتوحة' : 'Ouvertes'}</option>
          <option value="in_progress">{isAr ? 'قيد المعالجة' : 'En cours'}</option>
          <option value="closed">{isAr ? 'مغلقة' : 'Fermées'}</option>
        </select>
      </div>

      {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
      {loading && <p className="text-sm text-slate-500">...</p>}
      {!loading && tickets.length === 0 && (
        <p className="text-sm text-slate-500">لا توجد تذاكر.</p>
      )}

      <div className="divide-y divide-slate-100">
        {tickets.map((t) => (
          <div key={t.id} className="py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-sm font-medium text-slate-900">{t.subject}</p>
              <span className={`rounded-full px-2 py-0.5 text-xs ${STATUS_STYLE[t.status]}`}>
                {isAr ? STATUS_LABEL[t.status][0] : STATUS_LABEL[t.status][1]}
              </span>
            </div>
            <p className="mt-1 text-sm text-slate-600">{t.message}</p>
            <p className="mt-1 text-xs text-slate-400">
              {t.studentName}
              {t.createdAt ? ` · ${new Date(t.createdAt).toLocaleString()}` : ''}
            </p>
            {t.adminReply && (
              <div className="mt-2 rounded-lg bg-indigo-50 border border-indigo-100 px-3 py-2 text-sm text-indigo-900">
                <span className="text-xs font-semibold">{isAr ? 'رد الأدمن: ' : 'Réponse admin : '}</span>
                {t.adminReply}
              </div>
            )}
            <div className="mt-3 flex flex-col gap-2">
              <textarea
                value={replyDrafts[t.id] ?? t.adminReply ?? ''}
                onChange={(e) => setReplyDrafts((prev) => ({ ...prev, [t.id]: e.target.value }))}
                placeholder={isAr ? 'اكتب الرد...' : 'Écris ta réponse...'}
                rows={2}
                className="w-full rounded-md border border-slate-300 px-3 py-2 text-sm"
              />
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => updateTicket(t, { adminReply: replyDrafts[t.id] ?? t.adminReply ?? '' })}
                  className="rounded-lg bg-indigo-600 text-white px-3 py-1 text-xs font-medium"
                >
                  {isAr ? 'حفظ الرد' : 'Enregistrer la réponse'}
                </button>
                {t.status !== 'in_progress' && t.status !== 'closed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateTicket(t, { status: 'in_progress' })}
                    className="rounded-lg bg-white border border-slate-300 px-3 py-1 text-xs"
                  >
                    {isAr ? 'قيد المعالجة' : 'En cours'}
                  </button>
                )}
                {t.status !== 'closed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateTicket(t, { status: 'closed' })}
                    className="rounded-lg bg-green-600 text-white px-3 py-1 text-xs font-medium"
                  >
                    {isAr ? 'إغلاق التذكرة' : 'Fermer'}
                  </button>
                )}
                {t.status === 'closed' && (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => updateTicket(t, { status: 'open' })}
                    className="rounded-lg bg-white border border-slate-300 px-3 py-1 text-xs"
                  >
                    {isAr ? 'إعادة فتح' : 'Rouvrir'}
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
