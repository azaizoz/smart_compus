import { Router } from 'express';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { notifyGroupStudents } from './notifications.js';

export const examsRouter = Router();

examsRouter.use(requireAuth);

const TimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const DateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

// Weekday (1=Mon..7=Sun) for a YYYY-MM-DD date in Africa/Tunis.
function dayOfWeekFor(date: string): number {
  const d = new Date(`${date}T12:00:00+01:00`);
  const js = d.getUTCDay();
  return js === 0 ? 7 : js;
}

// Today's date in Africa/Tunis (YYYY-MM-DD). Tunis is UTC+1, no DST.
function todayStr(): string {
  return new Date(Date.now() + 60 * 60 * 1000).toISOString().slice(0, 10);
}

const CreateExamSchema = z.object({
  courseId: z.string().min(1),
  groupId: z.string().min(1),
  date: DateSchema,
  start: TimeSchema,
  end: TimeSchema,
  roomLabel: z.string().min(1).max(80),
});

// Admin creates an exam.
examsRouter.post('/exams', requireRole('admin'), async (req, res, next) => {
  try {
    const parsed = CreateExamSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const { courseId, groupId, date, start, end, roomLabel } = parsed.data;
    const startMinute = toMinutes(start);
    const endMinute = toMinutes(end);
    if (startMinute >= endMinute) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Start must be before end.' });
      return;
    }
    if (date < todayStr()) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Date must not be in the past.' });
      return;
    }

    const courseSnap = await adminDb.collection('courses').doc(courseId).get();
    if (!courseSnap.exists) {
      res.status(404).json({ error: 'COURSE_NOT_FOUND' });
      return;
    }
    const course = courseSnap.data() as any;
    const groupIds: string[] = Array.isArray(course.groupIds) ? course.groupIds : [];
    if (!groupIds.includes(groupId)) {
      res.status(400).json({ error: 'GROUP_NOT_ENROLLED' });
      return;
    }
    const groupSnap = await adminDb.collection('groups').doc(groupId).get();
    if (!groupSnap.exists) {
      res.status(404).json({ error: 'GROUP_NOT_FOUND' });
      return;
    }

    // Same course + group + date + start time already exists.
    const dupSnap = await adminDb
      .collection('exams')
      .where('isActive', '==', true)
      .where('courseId', '==', courseId)
      .where('groupId', '==', groupId)
      .where('date', '==', date)
      .where('startMinute', '==', startMinute)
      .limit(1)
      .get();
    if (!dupSnap.empty) {
      res.status(409).json({ error: 'EXAM_ALREADY_EXISTS' });
      return;
    }

    let professorNameFr = '';
    let professorNameAr = '';
    if (course.professorId) {
      const profSnap = await adminDb.collection('users').doc(course.professorId).get();
      if (profSnap.exists) {
        const prof = profSnap.data() as any;
        professorNameFr = prof.fullNameFr ?? '';
        professorNameAr = prof.fullNameAr ?? '';
      }
    }

    const ref = adminDb.collection('exams').doc();
    const exam = {
      id: ref.id,
      courseId,
      courseCode: course.code ?? '',
      courseTitleFr: course.titleFr ?? '',
      courseTitleAr: course.titleAr ?? '',
      professorId: course.professorId ?? null,
      professorNameFr,
      professorNameAr,
      groupId,
      date,
      dayOfWeek: dayOfWeekFor(date),
      startMinute,
      endMinute,
      roomLabel: roomLabel.trim(),
      createdBy: req.actor?.uid ?? null,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      isActive: true,
    };
    await ref.set(exam);

    await notifyGroupStudents(exam.groupId, {
      title: 'امتحان جديد',
      body: `امتحان ${exam.courseTitleFr} (${exam.courseCode}) يوم ${exam.date} — القاعة ${exam.roomLabel}`,
      type: 'exam_created',
      data: { examId: ref.id, courseId: exam.courseId, groupId: exam.groupId, date: exam.date },
    });
    res.status(201).json({ exam });
  } catch (err) {
    next(err);
  }
});

// List exams: student sees only their group, professor only their courses,
// admin sees all (optional ?groupId= &courseId= &from=YYYY-MM-DD).
examsRouter.get('/exams', async (req, res, next) => {
  try {
    const user = req.actor!;
    const groupId = typeof req.query.groupId === 'string' ? req.query.groupId : undefined;
    const courseId = typeof req.query.courseId === 'string' ? req.query.courseId : undefined;
    const from = typeof req.query.from === 'string' ? req.query.from : undefined;

    let q: FirebaseFirestore.Query = adminDb.collection('exams').where('isActive', '==', true);
    if (user.role === 'student') {
      q = q.where('groupId', '==', user.groupId);
    } else if (user.role === 'professor') {
      q = q.where('professorId', '==', user.uid);
    } else if (groupId) {
      q = q.where('groupId', '==', groupId);
    }
    if (courseId) q = q.where('courseId', '==', courseId);
    if (from) q = q.where('date', '>=', from);

    const snap = await q.get();
    const exams = snap.docs.map((d) => d.data());
    exams.sort((a: any, b: any) =>
      a.date === b.date ? a.startMinute - b.startMinute : a.date < b.date ? -1 : 1,
    );
    res.json({ exams });
  } catch (err) {
    next(err);
  }
});

// Admin deletes (soft) an exam.
examsRouter.delete('/exams/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const ref = adminDb.collection('exams').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'EXAM_NOT_FOUND' });
      return;
    }
    await ref.update({ isActive: false, updatedAt: new Date().toISOString() });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
