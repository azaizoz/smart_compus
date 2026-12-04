import { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import { Globe, GraduationCap, LogOut } from 'lucide-react';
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

  useEffect(() => {
    document.documentElement.lang = locale;
    document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
  }, [locale]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      setFirebaseUser(user);
      setProfile(null);
      setLoginError(null);

      if (!user) {
        setAuthReady(true);
        return;
      }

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
      } finally {
        setAuthReady(true);
      }
    });

    return () => unsub();
  }, [locale]);

  const toggleLocale = () => setLocale((prev) => (prev === 'fr' ? 'ar' : 'fr'));
  const t = T[locale];

  if (!authReady) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-500">
        {t.loading}
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return (
      <LoginView
        locale={locale}
        onToggleLocale={toggleLocale}
        externalError={loginError}
      />
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      <header className="bg-white border-b border-slate-200">
        <div className="max-w-6xl mx-auto px-4 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="h-9 w-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <GraduationCap className="h-5 w-5" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-slate-900">{t.appName}</h1>
              <p className="text-xs text-slate-500">
                {locale === 'ar' ? profile.fullNameAr : profile.fullNameFr}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={toggleLocale}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <Globe className="h-3.5 w-3.5" />
              {locale === 'fr' ? 'العربية' : 'FR'}
            </button>
            <button
              type="button"
              onClick={() => signOut(auth)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              {t.signOut}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-6">
        {profile.role === 'admin' ? (
          <AdminDashboard locale={locale} />
        ) : (
          <ProfessorDashboard locale={locale} profile={profile} />
        )}
      </main>
    </div>
  );
}
