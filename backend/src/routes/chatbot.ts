import { Router } from 'express';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { CAMPUS_TIMEZONE, env } from '../config/env.js';
import { requireAuth } from '../middleware/auth.js';

export const chatbotRouter = Router();

chatbotRouter.use(requireAuth);

const AskSchema = z.object({
  message: z.string().trim().min(1).max(500),
  locale: z.enum(['ar', 'fr']).optional().default('ar'),
});

type Locale = 'ar' | 'fr';

function fmtMinutes(m: number): string {
  const h = Math.floor(m / 60);
  const min = m % 60;
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

function tunisWeekday(): number {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: CAMPUS_TIMEZONE,
    weekday: 'short',
  }).format(new Date());
  const map: Record<string, number> = { Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6, Sun: 7 };
  return map[day] ?? 1;
}

const DAY_AR = ['', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت', 'الأحد'];
const DAY_FR = ['', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];

function detectIntent(msg: string): string {
  const m = msg.toLowerCase();
  const has = (...words: string[]) => words.some((w) => m.includes(w));
  if (has('سلام', 'مرحبا', 'عسلامة', 'salut', 'bonjour', 'hello', 'hi', 'ahla', 'salam', 'saha', 'أهلا', 'اهلا')) return 'greeting';
  if (has('غدوة', 'ghodwa', 'demain', 'tomorrow') && has('3andi', 'عندي', 'cours', 'حصص', 'جدول', 'jadwal', 'na9ra', 'n9ra', 'نقرا', 'emploi')) return 'timetable_tomorrow';
  if (has('اليوم', "aujourd'hui", 'today', 'lyoum', 'lyom', 'جدول') && has('3andi', 'عندي', 'cours', 'حصص', 'جدول', 'jadwal', 'na9ra', 'n9ra', 'نقرا', 'emploi')) return 'timetable_today';
  if (has('نتائج', 'معدل', 'notes', 'moyenne', 'résultat', 'resultat')) return 'grades';
  if (has('ftouri', 'فطوري', 'رصيد', 'solde', 'ticket', 'تيكي')) return 'ftouri';
  if (has('إعلان', 'اعلان', 'annonce', 'أخبار', 'اخبار', 'news')) return 'announcements';
  if (has('امتحان', 'examen', 'devoir')) return 'exams';
  if (has('مساعدة', 'aide', 'help', 'شنوة تنجم', 'شنو تنجم', 'شنوة تعرف')) return 'help';
  return 'unknown';
}

function classLine(e: FirebaseFirestore.DocumentData, locale: Locale): string {
  const title =
    locale === 'fr'
      ? (e.courseTitleFr ?? e.courseCode ?? '')
      : (e.courseTitleAr ?? e.courseTitleFr ?? e.courseCode ?? '');
  const type = e.sessionType ? ` (${e.sessionType})` : '';
  const room = e.roomLabel ? ` | ${e.roomLabel}` : '';
  return `${fmtMinutes(e.startMinute as number)} - ${fmtMinutes(e.endMinute as number)} | ${title}${type}${room}`;
}

async function getClassesForDay(
  actor: NonNullable<import('express').Request['actor']>,
  dayOfWeek: number,
): Promise<FirebaseFirestore.DocumentData[] | null> {
  const col = adminDb.collection('timetable_entries');
  let snap: FirebaseFirestore.QuerySnapshot;
  if (actor.role === 'student' && actor.groupId) {
    snap = await col.where('groupId', '==', actor.groupId).limit(100).get();
  } else if (actor.role === 'professor') {
    snap = await col.where('professorId', '==', actor.uid).limit(100).get();
  } else {
    return null;
  }
  const day = snap.docs.map((d) => d.data()).filter((e) => e.dayOfWeek === dayOfWeek);
  day.sort((a, b) => (a.startMinute as number) - (b.startMinute as number));
  return day;
}

async function getGrades(
  actor: NonNullable<import('express').Request['actor']>,
): Promise<{ title: string; average: number | null }[] | null> {
  if (actor.role !== 'student') return null;
  const snap = await adminDb
    .collection('grades')
    .where('studentId', '==', actor.uid)
    .limit(50)
    .get();
  const rows = snap.docs.map((d) => d.data()).filter((g) => g.published === true);
  const out: { title: string; average: number | null }[] = [];
  for (const g of rows) {
    let title = String(g.courseId ?? '');
    try {
      const c = await adminDb.collection('courses').doc(String(g.courseId)).get();
      if (c.exists) {
        const cd = c.data()!;
        title = (cd.titleFr as string) || title;
      }
    } catch {
      // keep courseId as title
    }
    out.push({ title, average: (g.average as number | null) ?? null });
  }
  return out;
}

async function getFtouriBalance(
  actor: NonNullable<import('express').Request['actor']>,
): Promise<number> {
  const snap = await adminDb.collection('ftouri_balances').doc(actor.uid).get();
  if (!snap.exists) return 0;
  return (snap.data()!.balance as number) ?? 0;
}

async function getAnnouncements(
  actor: NonNullable<import('express').Request['actor']>,
): Promise<FirebaseFirestore.DocumentData[]> {
  const snap = await adminDb
    .collection('announcements')
    .where('published', '==', true)
    .orderBy('createdAt', 'desc')
    .limit(20)
    .get();
  return snap.docs
    .map((d) => d.data())
    .filter((a) => {
      if (a.targetScope === 'all') return true;
      if (a.targetScope === 'department')
        return actor.departmentId != null && ((a.targetIds as string[]) ?? []).includes(actor.departmentId);
      if (a.targetScope === 'group')
        return actor.groupId != null && ((a.targetIds as string[]) ?? []).includes(actor.groupId);
      return false;
    })
    .slice(0, 5);
}

async function askGemini(prompt: string): Promise<string | null> {
  const key = env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 30000);
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/${env.GEMINI_MODEL}:generateContent`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { maxOutputTokens: 400, temperature: 0.3 },
        }),
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) { console.error('[chatbot] gemini HTTP', res.status); return null; }
    const data = (await res.json()) as any;
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('').trim() ?? '';
    return text || null;
  } catch (err) {
    console.error('[chatbot] gemini error:', err instanceof Error ? err.message : err);
    return null;
  }
}

// POST /api/chatbot/ask — any logged-in user
chatbotRouter.post('/chatbot/ask', async (req, res, next) => {
  try {
    const parsed = AskSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const actor = req.actor!;
    const locale: Locale = parsed.data.locale;
    const message = parsed.data.message;
    const intent = detectIntent(message);
    const t = (ar: string, fr: string) => (locale === 'fr' ? fr : ar);
    const suggestions =
      locale === 'fr'
        ? ['Quels cours ai-je aujourd’hui ?', 'Mes notes ?', 'Solde Ftouri ?', 'Dernières annonces ?']
        : ['شنوة عندي اليوم؟', 'شنوة نتائجي؟', 'قداش رصيد Ftouri؟', 'شنوة آخر الإعلانات؟'];

    let reply: string | null = null;
    let source: 'local' | 'gemini' | 'fallback' = 'local';

    switch (intent) {
      case 'greeting':
      case 'help':
        reply = t(
          `أهلا ${actor.fullNameFr}! أنا مساعد Mon Campus. تنجم تسألني على: جدول اليوم ولا غدوة، النتائج والمعدل، رصيد Ftouri، وآخر الإعلانات.`,
          `Bonjour ${actor.fullNameFr} ! Je suis l'assistant Mon Campus. Tu peux me demander : tes cours du jour ou de demain, tes notes et ta moyenne, ton solde Ftouri, et les dernières annonces.`,
        );
        break;

      case 'timetable_today':
      case 'timetable_tomorrow': {
        const day = intent === 'timetable_today' ? tunisWeekday() : (tunisWeekday() % 7) + 1;
        const classes = await getClassesForDay(actor, day);
        if (classes === null) {
          reply = t(
            'الجدول يتشاف من الـ dashboard متاع الأدمن.',
            'L’emploi du temps se consulte depuis le dashboard admin.',
          );
        } else if (classes.length === 0) {
          reply = t(
            `ما عندكش حصص يوم ${DAY_AR[day]}.`,
            `Tu n’as pas de cours le ${DAY_FR[day]}.`,
          );
        } else {
          const lines = classes.map((c) => `• ${classLine(c, locale)}`).join('\n');
          reply = t(
            `حصص يوم ${DAY_AR[day]}:\n${lines}`,
            `Cours du ${DAY_FR[day]} :\n${lines}`,
          );
        }
        break;
      }

      case 'grades': {
        const grades = await getGrades(actor);
        if (grades === null) {
          reply = t('النتائج خاصة بالطلبة.', 'Les notes concernent les étudiants.');
        } else if (grades.length === 0) {
          reply = t('مازال ما عندكش نتائج منشورة.', 'Tu n’as pas encore de notes publiées.');
        } else {
          const lines = grades
            .map((g) => `• ${g.title}: ${g.average ?? '—'}/20`)
            .join('\n');
          const avgs = grades.map((g) => g.average).filter((a): a is number => a !== null);
          const general = avgs.length
            ? (avgs.reduce((s, a) => s + a, 0) / avgs.length).toFixed(2)
            : '—';
          reply = t(
            `نتائجك المنشورة:\n${lines}\nالمعدل العام: ${general}/20`,
            `Tes notes publiées :\n${lines}\nMoyenne générale : ${general}/20`,
          );
        }
        break;
      }

      case 'ftouri': {
        const balance = await getFtouriBalance(actor);
        reply = t(
          `رصيد Ftouri متاعك: ${balance} tickets. (5 tickets = 1 DT للطالب — تنجم تشري pack من شاشة Ftouri.)`,
          `Ton solde Ftouri : ${balance} tickets. (5 tickets = 1 DT pour un étudiant — tu peux acheter un pack depuis l’écran Ftouri.)`,
        );
        break;
      }

      case 'announcements': {
        const list = await getAnnouncements(actor);
        if (list.length === 0) {
          reply = t('ما فماش إعلانات جديدة.', 'Aucune nouvelle annonce.');
        } else {
          const lines = list
            .map((a) => `• ${locale === 'fr' ? a.titleFr : a.titleAr ?? a.titleFr}`)
            .join('\n');
          reply = t(`آخر الإعلانات:\n${lines}`, `Dernières annonces :\n${lines}`);
        }
        break;
      }

      case 'exams':
        reply = t(
          'مازال ما فماش امتحانات مبرمجة. ميزة Rappel examen جاية قريب.',
          'Aucun examen programmé pour le moment. La fonction Rappel examen arrive bientôt.',
        );
        break;

      default:
        break;
    }

    if (reply === null) {
      // Gemini fallback, grounded in the student's real data
      const classes = await getClassesForDay(actor, tunisWeekday());
      const grades = await getGrades(actor);
      const balance = await getFtouriBalance(actor);
      const general =
        grades && grades.length
          ? (
              grades
                .map((g) => g.average)
                .filter((a): a is number => a !== null)
                .reduce((s, a, _, arr) => s + a / arr.length, 0)
            ).toFixed(2)
          : '—';
      const context = [
        `Étudiant: ${actor.fullNameFr} (${actor.groupId ?? 'sans groupe'})`,
        `Cours aujourd'hui: ${
          classes && classes.length
            ? classes.map((c) => classLine(c, 'fr')).join(' ; ')
            : 'aucun'
        }`,
        `Moyenne générale: ${general}`,
        `Solde Ftouri: ${balance} tickets`,
      ].join('\n');
      const prompt = `Tu es l'assistant de l'application Mon Campus (Faculté des Sciences et Techniques de Sidi Bouzid).\nRéponds dans la même langue que la question (arabe ou français), en 3 phrases maximum, de façon simple et directe.\nNe jamais inventer des horaires, des notes ou des dates : utilise uniquement le contexte ci-dessous. Si l'info n'est pas dans le contexte, dis que tu ne sais pas.\n${context}\nQuestion: ${message}`;
      const gem = await askGemini(prompt);
      if (gem) {
        reply = gem;
        source = 'gemini';
      } else {
        reply = t(
          'ما لقيتش جواب دقيق على سؤالك. جرب تسأل على: جدول اليوم، النتائج، رصيد Ftouri، ولا الإعلانات.',
          'Je n’ai pas trouvé de réponse précise. Essaie : emploi du temps, notes, solde Ftouri ou annonces.',
        );
        source = 'fallback';
      }
    }

    res.json({ reply, source, suggestions });
  } catch (err) {
    next(err);
  }
});
