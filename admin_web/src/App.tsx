import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Bell, Globe, GraduationCap, LayoutDashboard, LogOut, Menu, Search, Settings, ShieldCheck, Users, X } from 'lucide-react';
import { UserProfile } from './contracts/types';
import { AdminDashboard } from './features/admin/AdminDashboard';
import { LoginView } from './features/auth/LoginView';
import { ProfessorDashboard } from './features/professor/ProfessorDashboard';
import { Locale, T } from './i18n/translations';
import { apiRequest } from './services/apiClient';
import { auth } from './services/firebase';

export function App() {
  const [locale, setLocale] = useState<Locale>('fr');
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setProfile(null);
      setLoginError(null);
      if (!user) { setAuthReady(true); return; }
      try {
        const res = await apiRequest<{ user: UserProfile }>('/me');
        if (res.user.role === 'student') {
          await signOut(auth);
          setLoginError(T[locale].studentBlocked);
          setAuthReady(true);
          return;
        }
        setProfile(res.user);
      } catch (err) {
        await signOut(auth);
        setLoginError(err instanceof Error ? err.message : T[locale].authError);
      } finally { setAuthReady(true); }
    });
    return () => unsub();
  }, [locale]);

  const toggleLocale = () => setLocale((prev) => (prev === 'fr' ? 'ar' : 'fr'));
  const t = T[locale];
  if (!authReady) return <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">{t.loading}</div>;
  if (!firebaseUser || !profile) return <LoginView locale={locale} onToggleLocale={toggleLocale} externalError={loginError} />;

  const displayName = locale === 'ar' ? profile.fullNameAr : profile.fullNameFr;
  const isAdmin = profile.role === 'admin';
  const navItems = isAdmin
    ? [{ label: locale === 'ar' ? 'نظرة عامة وإدارة' : 'Vue d’ensemble', icon: LayoutDashboard }, { label: locale === 'ar' ? 'المستخدمون' : 'Utilisateurs', icon: Users }, { label: locale === 'ar' ? 'الإعدادات' : 'Paramètres', icon: Settings }]
    : [{ label: locale === 'ar' ? 'مساحة الأستاذ' : 'Espace professeur', icon: LayoutDashboard }, { label: locale === 'ar' ? 'الحصص والطلبة' : 'Cours & étudiants', icon: GraduationCap }, { label: locale === 'ar' ? 'الحضور' : 'Présences', icon: ShieldCheck }];

  return (
    <div className="mc-app-shell">
      {sidebarOpen && <button aria-label="Close menu" className="fixed inset-0 z-30 bg-slate-950/40 lg:hidden" onClick={() => setSidebarOpen(false)} />}
      <aside className={`mc-sidebar fixed inset-y-0 start-0 z-40 flex w-[264px] flex-col px-5 py-6 transition-transform lg:translate-x-0 ${sidebarOpen ? 'translate-x-0' : ' -translate-x-full'}`}>
        <div className="flex items-center gap-3 px-2">
          <div className="mc-brand-mark flex h-11 w-11 items-center justify-center rounded-2xl text-white"><GraduationCap size={24}/></div>
          <div><p className="text-[15px] font-extrabold tracking-tight text-white">Mon Campus</p><p className="mc-eyebrow mt-1">FST · SIDI BOUZID</p></div>
          <button className="ms-auto rounded-lg p-2 text-slate-300 lg:hidden" onClick={() => setSidebarOpen(false)}><X size={18}/></button>
        </div>
        <div className="mt-10 px-3"><p className="mc-eyebrow">{locale === 'ar' ? 'مساحة العمل' : 'WORKSPACE'}</p></div>
        <nav className="mt-3 space-y-1">
          {navItems.map((item, index) => <div key={item.label} className={`flex items-center gap-3 rounded-xl px-3 py-3 text-sm ${index === 0 ? 'bg-white/10 font-semibold text-white ring-1 ring-white/10' : 'text-slate-300'}`}><item.icon size={17}/><span>{item.label}</span>{index === 0 && <span className="ms-auto h-1.5 w-1.5 rounded-full bg-emerald-300"/>}</div>)}
        </nav>
        <div className="mt-auto rounded-2xl border border-white/10 bg-white/[.06] p-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-emerald-200"><ShieldCheck size={15}/> {locale === 'ar' ? 'بيئة جامعية آمنة' : 'Campus sécurisé'}</div>
          <p className="mt-2 text-xs leading-5 text-slate-300">{locale === 'ar' ? 'إدارة أكاديمية موحدة لطلبة وأساتذة الكلية.' : 'Un espace académique unifié pour votre faculté.'}</p>
        </div>
        <p className="mt-5 px-2 text-[10px] text-slate-500">MON CAMPUS · 2026</p>
      </aside>

      <div className="min-h-screen lg:ms-[264px]">
        <header className="sticky top-0 z-20 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
          <div className="flex h-[76px] items-center justify-between gap-4 px-4 sm:px-7">
            <div className="flex items-center gap-3">
              <button className="rounded-xl border border-slate-200 p-2.5 text-slate-600 lg:hidden" onClick={() => setSidebarOpen(true)}><Menu size={18}/></button>
              <div><p className="text-[11px] font-bold uppercase tracking-[.17em] text-emerald-700">{isAdmin ? 'ADMINISTRATION' : 'FACULTY PORTAL'}</p><h1 className="mt-1 text-lg font-extrabold tracking-tight text-slate-900">{isAdmin ? (locale === 'ar' ? 'مركز الإدارة' : 'Centre de gestion') : (locale === 'ar' ? 'فضاء الأستاذ' : 'Espace professeur')}</h1></div>
            </div>
            <div className="hidden max-w-xs flex-1 items-center rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 md:flex"><Search size={16} className="text-slate-400"/><span className="ms-2 text-xs text-slate-400">{locale === 'ar' ? 'بحث سريع...' : 'Recherche rapide...'}</span><span className="ms-auto rounded-md border border-slate-200 bg-white px-1.5 py-0.5 text-[10px] text-slate-400">⌘ K</span></div>
            <div className="flex items-center gap-2">
              <button type="button" onClick={toggleLocale} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-700 hover:bg-slate-50"><Globe size={15}/>{locale === 'fr' ? 'العربية' : 'FR'}</button>
              <button type="button" aria-label="Notifications" className="relative rounded-xl border border-slate-200 p-2.5 text-slate-600 hover:bg-slate-50"><Bell size={17}/><span className="absolute end-2 top-2 h-1.5 w-1.5 rounded-full bg-emerald-500"/></button>
              <div className="hidden h-9 w-px bg-slate-200 sm:block"/>
              <div className="hidden items-center gap-2 sm:flex"><div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#e6f1ec] text-xs font-extrabold text-[#176b5a]">{displayName.slice(0,1)}</div><div className="max-w-[145px]"><p className="truncate text-xs font-bold text-slate-800">{displayName}</p><p className="text-[10px] font-medium text-slate-400">{isAdmin ? 'Administrator' : 'Professor'}</p></div></div>
              <button type="button" onClick={() => signOut(auth)} className="rounded-xl p-2.5 text-slate-500 hover:bg-rose-50 hover:text-rose-600" title={t.signOut}><LogOut size={17}/></button>
            </div>
          </div>
        </header>
        <main className="mx-auto max-w-[1500px] px-4 py-7 sm:px-7 sm:py-9">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-[.15em] text-emerald-700">{locale === 'ar' ? 'المنصة الأكاديمية الرقمية' : 'PLATEFORME ACADÉMIQUE'}</p><h2 className="mt-2 text-2xl font-extrabold tracking-tight text-[#152943] sm:text-3xl">{locale === 'ar' ? `مرحباً، ${displayName}` : `Bonjour, ${displayName}`}</h2><p className="mt-1.5 text-sm text-slate-500">{locale === 'ar' ? 'كل ما تحتاجه لإدارة الحياة الجامعية في مكان واحد.' : 'Tout votre environnement académique, au même endroit.'}</p></div><div className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-xs font-semibold text-slate-600">{new Intl.DateTimeFormat(locale === 'ar' ? 'ar-TN' : 'fr-FR', { dateStyle: 'full' }).format(new Date())}</div></div>
          {isAdmin ? <AdminDashboard locale={locale}/> : <ProfessorDashboard locale={locale} profile={profile}/>}
        </main>
      </div>
    </div>
  );
}
