import { FormEvent, useState } from 'react';
import { signInWithEmailAndPassword } from 'firebase/auth';
import { ArrowUpRight, Globe, GraduationCap, ShieldCheck } from 'lucide-react';
import { auth } from '../../services/firebase';
import { Locale, T } from '../../i18n/translations';

interface LoginViewProps { locale: Locale; onToggleLocale: () => void; externalError?: string | null; }

export function LoginView({ locale, onToggleLocale, externalError }: LoginViewProps) {
  const t = T[locale];
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault(); setError(null); setLoading(true);
    try { await signInWithEmailAndPassword(auth, email.trim(), password); }
    catch { setError(t.authError); }
    finally { setLoading(false); }
  }
  const displayedError = externalError || error;

  return (
    <div className="min-h-screen bg-[#f3f5f0] p-4 sm:p-7">
      <div className="mx-auto flex min-h-[calc(100vh-56px)] max-w-[1240px] overflow-hidden rounded-[30px] border border-white bg-white shadow-[0_24px_90px_rgba(20,38,63,.11)]">
        <section className="relative hidden w-[52%] flex-col justify-between overflow-hidden bg-[#14263f] p-10 text-white lg:flex xl:p-14">
          <div className="absolute -end-28 -top-28 h-96 w-96 rounded-full border border-white/10"/><div className="absolute -end-8 -top-8 h-56 w-56 rounded-full border border-white/10"/><div className="absolute -bottom-36 -start-20 h-[480px] w-[480px] rounded-full bg-emerald-500/10 blur-3xl"/>
          <div className="relative flex items-center gap-3"><div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-600"><GraduationCap size={26}/></div><div><p className="font-extrabold">Mon Campus</p><p className="text-[10px] font-bold tracking-[.2em] text-slate-400">FST · SIDI BOUZID</p></div></div>
          <div className="relative max-w-lg"><p className="text-xs font-extrabold tracking-[.2em] text-emerald-300">LE CAMPUS, AUTREMENT</p><h1 className="mt-5 text-5xl font-extrabold leading-[1.12] tracking-tight xl:text-6xl">{locale === 'ar' ? 'مستقبل جامعي أكثر ذكاءً.' : 'Une vie universitaire plus simple.'}</h1><p className="mt-6 max-w-md text-base leading-7 text-slate-300">{locale === 'ar' ? 'فضاء رقمي يجمع الإدارة والأستاذ والطالب في تجربة واحدة.' : 'Un espace numérique pensé pour connecter les étudiants, les enseignants et leur faculté.'}</p><div className="mt-10 flex items-center gap-3 text-sm text-slate-300"><ShieldCheck size={18} className="text-emerald-300"/>{locale === 'ar' ? 'وصول آمن حسب الصلاحيات' : 'Accès sécurisé selon votre rôle'}</div></div>
          <p className="relative text-xs text-slate-500">© 2026 · Faculté des Sciences et Technologies</p>
        </section>
        <section className="flex flex-1 flex-col justify-center px-6 py-10 sm:px-12 xl:px-20">
          <div className="mb-12 flex items-center justify-between lg:justify-end"><div className="flex items-center gap-3 lg:hidden"><div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#147b68] text-white"><GraduationCap/></div><span className="font-extrabold text-slate-900">Mon Campus</span></div><button type="button" onClick={onToggleLocale} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600"><Globe size={15}/>{locale === 'fr' ? 'العربية' : 'FR'}</button></div>
          <div className="mx-auto w-full max-w-[420px]"><p className="text-xs font-extrabold tracking-[.18em] text-emerald-700">{locale === 'ar' ? 'مرحباً بعودتك' : 'ESPACE SÉCURISÉ'}</p><h2 className="mt-3 text-3xl font-extrabold tracking-tight text-[#162943]">{locale === 'ar' ? 'تسجيل الدخول' : 'Content de vous revoir.'}</h2><p className="mt-2 text-sm leading-6 text-slate-500">{t.portalSubtitle}</p>
            {displayedError && <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{displayedError}</div>}
            <form onSubmit={handleSubmit} className="mt-8 space-y-5"><div><label className="mb-2 block text-xs font-bold text-slate-700">{t.email}</label><input type="email" required dir="ltr" value={email} onChange={e=>setEmail(e.target.value)} placeholder="admin@moncampus.local" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:bg-white"/></div><div><label className="mb-2 block text-xs font-bold text-slate-700">{t.password}</label><input type="password" required dir="ltr" value={password} onChange={e=>setPassword(e.target.value)} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 text-sm outline-none transition focus:bg-white"/></div><button type="submit" disabled={loading} className="group flex w-full items-center justify-center gap-2 rounded-xl bg-[#147b68] px-4 py-3.5 text-sm font-extrabold text-white shadow-lg shadow-emerald-900/10 hover:bg-[#0d5f52] disabled:opacity-60">{loading ? t.signingIn : t.signIn}<ArrowUpRight size={16} className="transition group-hover:-translate-y-0.5 group-hover:translate-x-0.5"/></button></form>
            <p className="mt-8 text-center text-xs text-slate-400">{locale === 'ar' ? 'لا تملك حساباً؟ اتصل بإدارة الكلية.' : 'Besoin d’un accès ? Contactez l’administration.'}</p>
          </div>
        </section>
      </div>
    </div>
  );
}
