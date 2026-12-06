import { Router } from 'express';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { requireAuth } from '../middleware/auth.js';

export const roomsRouter = Router();

roomsRouter.use(requireAuth);

const FreeRoomsQuerySchema = z.object({
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
  start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
  end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
});

function dayOfWeekFor(dateStr: string): number {
  const d = new Date(`${dateStr}T12:00:00+01:00`);
  const jsDay = d.getUTCDay();
  return jsDay === 0 ? 7 : jsDay;
}

function toMinutes(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function overlaps(aStart: number, aEnd: number, bStart: number, bEnd: number): boolean {
  return aStart < bEnd && bStart < aEnd;
}

roomsRouter.get('/rooms', async (_req, res, next) => {
  try {
    const snap = await adminDb.collection('rooms').where('isActive', '==', true).get();
    const rooms = snap.docs
      .map((d) => ({ id: d.id, ...d.data() }))
      .sort((a: any, b: any) => String(a.code).localeCompare(String(b.code)));
    res.json({ rooms });
  } catch (err) {
    next(err);
  }
});

roomsRouter.get('/rooms/free', async (req, res, next) => {
  try {
    const parsed = FreeRoomsQuerySchema.safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const { date, start, end } = parsed.data;
    const startMinute = toMinutes(start);
    const endMinute = toMinutes(end);
    if (startMinute >= endMinute) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Start must be before end.' });
      return;
    }
    const dayOfWeek = dayOfWeekFor(date);
    if (!Number.isInteger(dayOfWeek) || dayOfWeek < 1 || dayOfWeek > 7) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Invalid date.' });
      return;
    }

    const [roomsSnap, entriesSnap, cancSnap] = await Promise.all([
      adminDb.collection('rooms').where('isActive', '==', true).get(),
      adminDb
        .collection('timetable_entries')
        .where('isActive', '==', true)
        .where('dayOfWeek', '==', dayOfWeek)
        .get(),
      adminDb
        .collection('class_cancellations')
        .where('occurrenceDate', '==', date)
        .where('isActive', '==', true)
        .get(),
    ]);

    const cancelledEntryIds = new Set(
      cancSnap.docs.map((d) => d.data().timetableEntryId as string),
    );
    const rooms = roomsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));

    const busyByCode = new Map<string, any>();
    for (const doc of entriesSnap.docs) {
      const e = doc.data() as any;
      if (cancelledEntryIds.has(doc.id)) continue; // cancelled class frees its room
      if (!overlaps(e.startMinute, e.endMinute, startMinute, endMinute)) continue;
      const code = String(e.roomLabel ?? '').trim().toLowerCase();
      if (!busyByCode.has(code)) {
        busyByCode.set(code, {
          roomLabel: e.roomLabel,
          courseCode: e.courseCode,
          courseTitleFr: e.courseTitleFr,
          courseTitleAr: e.courseTitleAr,
          professorNameFr: e.professorNameFr,
          professorNameAr: e.professorNameAr,
          startMinute: e.startMinute,
          endMinute: e.endMinute,
          sessionType: e.sessionType,
        });
      }
    }

    const isBusy = (r: any) => busyByCode.has(String(r.code ?? '').trim().toLowerCase());
    const freeRooms = rooms.filter((r) => !isBusy(r));
    const busyRooms = rooms
      .filter((r) => isBusy(r))
      .map((r: any) => ({
        ...r,
        occupiedBy: busyByCode.get(String(r.code ?? '').trim().toLowerCase()),
      }));

    res.json({
      date,
      dayOfWeek,
      start,
      end,
      freeRooms,
      busyRooms,
      freeCount: freeRooms.length,
      totalCount: rooms.length,
    });
  } catch (err) {
    next(err);
  }
});

roomsRouter.get('/rooms/free-weekly', async (req, res, next) => {
  try {
    const parsed = z
      .object({
        dayOfWeek: z.coerce.number().int().min(1).max(7),
        start: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        end: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })
      .safeParse(req.query);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const { dayOfWeek, start, end } = parsed.data;
    const startMinute = toMinutes(start);
    const endMinute = toMinutes(end);
    if (startMinute >= endMinute) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Start must be before end.' });
      return;
    }

    const [roomsSnap, entriesSnap] = await Promise.all([
      adminDb.collection('rooms').where('isActive', '==', true).get(),
      adminDb
        .collection('timetable_entries')
        .where('isActive', '==', true)
        .where('dayOfWeek', '==', dayOfWeek)
        .get(),
    ]);

    const rooms = roomsSnap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
    const busyByCode = new Map<string, any>();
    for (const doc of entriesSnap.docs) {
      const e = doc.data() as any;
      if (!overlaps(e.startMinute, e.endMinute, startMinute, endMinute)) continue;
      const code = String(e.roomLabel ?? '').trim().toLowerCase();
      if (!busyByCode.has(code)) {
        busyByCode.set(code, {
          roomLabel: e.roomLabel,
          courseCode: e.courseCode,
          courseTitleFr: e.courseTitleFr,
          courseTitleAr: e.courseTitleAr,
          professorNameFr: e.professorNameFr,
          professorNameAr: e.professorNameAr,
          startMinute: e.startMinute,
          endMinute: e.endMinute,
          sessionType: e.sessionType,
        });
      }
    }

    const isBusy = (r: any) => busyByCode.has(String(r.code ?? '').trim().toLowerCase());
    const freeRooms = rooms.filter((r) => !isBusy(r));
    const busyRooms = rooms
      .filter((r) => isBusy(r))
      .map((r: any) => ({
        ...r,
        occupiedBy: busyByCode.get(String(r.code ?? '').trim().toLowerCase()),
      }));

    res.json({
      dayOfWeek,
      start,
      end,
      freeRooms,
      busyRooms,
      freeCount: freeRooms.length,
      totalCount: rooms.length,
    });
  } catch (err) {
    next(err);
  }
});
