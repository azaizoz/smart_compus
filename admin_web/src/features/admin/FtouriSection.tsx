import { useCallback, useEffect, useState } from 'react';
import { RefreshCw, UtensilsCrossed } from 'lucide-react';
import { Locale } from '../../i18n/translations';
import { apiRequest } from '../../services/apiClient';

interface PendingTicket {
  code: string;
  ownerUid: string;
  ownerFullNameFr: string;
  status: string;
  createdAt: string | null;
}

interface FtouriTx {
  id: string;
  type: 'purchase' | 'gift' | 'use' | 'validate';
  quantity: number;
  amountDt: number | null;
  fromUid: string | null;
  fromName: string | null;
  toUid: string | null;
  toName: string | null;
  code: string | null;
  status: string;
  createdAt: string | null;
}

const TYPE_LABEL: Record<FtouriTx['type'], [string, string]> = {
  purchase: ['شراء', 'Achat'],
  gift: ['إهداء', 'Don'],
  use: ['استعمال', 'Utilisation'],
  validate: ['تفاليد', 'Validation'],
};

export function FtouriSection({ locale }: { locale: Locale }) {
  const [pending, setPending] = useState<PendingTicket[]>([]);
  const [txs, setTxs] = useState<FtouriTx[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const isAr = locale === 'ar';

  const loadAll = useCallback(async () => {
    const [p, t] = await Promise.all([
      apiRequest<{ tickets: PendingTicket[] }>('/ftouri/pending'),
      apiRequest<{ transactions: FtouriTx[] }>('/ftouri/transactions'),
    ]);
    setPending(p.tickets);
    setTxs(t.transactions);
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

  async function validate(codeToValidate: string) {
    const clean = codeToValidate.trim().toUpperCase();
    if (!clean) return;
    setBusy(true);
    try {
      const res = await apiRequest<{ ok: boolean; ownerFullNameFr: string }>('/ftouri/validate', {
        method: 'POST',
        body: JSON.stringify({ code: clean }),
      });
      setMsg(`تم التفاليد — ${res.ownerFullNameFr} — وجبة واحدة`);
      setError(null);
      setCode('');
      await loadAll();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error');
      setMsg(null);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <UtensilsCrossed className="h-5 w-5 text-indigo-600" />
            <h3 className="text-lg font-semibold text-slate-900">
              {isAr ? 'تفاليد تذاكر Ftouri' : 'Valider les tickets Ftouri'}
            </h3>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={async () => {
              setLoading(true);
              try {
                await loadAll();
                setError(null);
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Error');
              } finally {
                setLoading(false);
              }
            }}
            className="rounded-lg bg-white border border-slate-300 p-2 text-slate-600"
            title={isAr ? 'تحديث' : 'Actualiser'}
          >
            <RefreshCw className="h-4 w-4" />
          </button>
        </div>

        {error && <p className="text-sm text-red-600 mb-3">{error}</p>}
        {msg && <p className="text-sm text-green-700 mb-3">{msg}</p>}

        <div className="flex gap-2">
          <input
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="TKT-XXXXXX"
            className="flex-1 rounded-md border border-slate-300 px-3 py-2 text-sm tracking-widest"
          />
          <button
            type="button"
            disabled={busy || !code.trim()}
            onClick={() => validate(code)}
            className="rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-medium"
          >
            {isAr ? 'تفاليد' : 'Valider'}
          </button>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          {isAr ? 'تذكرة واحدة = وجبة واحدة.' : '1 ticket = 1 repas.'}
        </p>

        <div className="mt-4">
          <h4 className="text-sm font-semibold text-slate-800 mb-2">
            {isAr ? 'تذاكر في الانتظار' : 'Tickets en attente'} ({pending.length})
          </h4>
          {loading && <p className="text-sm text-slate-500">...</p>}
          {!loading && pending.length === 0 && (
            <p className="text-sm text-slate-500">لا توجد تذاكر في الانتظار.</p>
          )}
          <div className="divide-y divide-slate-100">
            {pending.map((t) => (
              <div key={t.code} className="py-2 flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-sm font-bold text-slate-900" dir="ltr">
                    {t.code}
                  </span>
                  <span className="ml-2 text-sm text-slate-600">{t.ownerFullNameFr}</span>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => validate(t.code)}
                  className="rounded-lg bg-green-600 text-white px-3 py-1 text-xs font-medium"
                >
                  {isAr ? 'تفاليد' : 'Valider'}
                </button>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="rounded-2xl bg-white border border-slate-200 p-6 shadow-sm">
        <h3 className="text-lg font-semibold text-slate-900 mb-3">
          {isAr ? 'سجل العمليات' : 'Historique'}
        </h3>
        {txs.length === 0 && <p className="text-sm text-slate-500">لا توجد عمليات بعد.</p>}
        <div className="divide-y divide-slate-100">
          {txs.slice(0, 20).map((tx) => (
            <div key={tx.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="text-sm font-medium text-slate-900">
                  {isAr ? TYPE_LABEL[tx.type][0] : TYPE_LABEL[tx.type][1]}
                </span>
                <span className="ml-2 text-xs text-slate-600">
                  {tx.fromName ?? ''} {tx.toName ? `→ ${tx.toName}` : ''}
                  {tx.code ? ` · ${tx.code}` : ''}
                </span>
              </div>
              <div className="text-right text-xs text-slate-600">
                <span dir="ltr">
                  {tx.quantity} ticket{tx.quantity > 1 ? 's' : ''}
                  {tx.amountDt != null ? ` · ${tx.amountDt} DT` : ''}
                </span>
                <div>{tx.createdAt ? new Date(tx.createdAt).toLocaleString() : ''}</div>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
