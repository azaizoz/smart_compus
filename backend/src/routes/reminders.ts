import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';

export const remindersRouter = Router();

remindersRouter.use(requireAuth);

const CreateReminderSchema = z.object({
  title: z.string().trim().min(1).max(200),
  notes: z.string().trim().max(1000).optional(),
  dueDate: z.string().trim().min(1).optional(),
});

const UpdateReminderSchema = z.object({
  title: z.string().trim().min(1).max(200).optional(),
  notes: z.string().trim().max(1000).nullable().optional(),
  dueDate: z.string().trim().min(1).nullable().optional(),
  done: z.boolean().optional(),
});

function toJson(id: string, d: FirebaseFirestore.DocumentData) {
  const createdAt = d.createdAt?.toDate?.() ?? null;
  const updatedAt = d.updatedAt?.toDate?.() ?? null;
  return {
    id,
    userId: d.userId as string,
    title: d.title as string,
    notes: (d.notes as string | null) ?? null,
    dueDate: (d.dueDate as string | null) ?? null,
    done: d.done as boolean,
    createdAt: createdAt ? createdAt.toISOString() : null,
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}

async function ownReminderOrNull(id: string, uid: string) {
  const ref = adminDb.collection('student_reminders').doc(id);
  const snap = await ref.get();
  if (!snap.exists) return null;
  if (snap.data()!.userId !== uid) return null;
  return { ref, snap };
}

// POST /api/reminders
remindersRouter.post('/reminders', requireRole('student'), async (req, res, next) => {
  try {
    const parsed = CreateReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const actor = req.actor!;
    const ref = adminDb.collection('student_reminders').doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({
      userId: actor.uid,
      title: parsed.data.title,
      notes: parsed.data.notes ?? null,
      dueDate: parsed.data.dueDate ?? null,
      done: false,
      createdAt: now,
      updatedAt: now,
    });
    const snap = await ref.get();
    res.status(201).json({ reminder: toJson(ref.id, snap.data()!) });
  } catch (err) {
    next(err);
  }
});

// GET /api/reminders — own only
remindersRouter.get('/reminders', requireRole('student'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    const snap = await adminDb
      .collection('student_reminders')
      .where('userId', '==', actor.uid)
      .orderBy('createdAt', 'desc')
      .limit(100)
      .get();
    res.json({ reminders: snap.docs.map((d) => toJson(d.id, d.data())) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/reminders/:id — own only
remindersRouter.patch('/reminders/:id', requireRole('student'), async (req, res, next) => {
  try {
    const parsed = UpdateReminderSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const actor = req.actor!;
    const found = await ownReminderOrNull(req.params.id as string, actor.uid);
    if (!found) {
      res.status(404).json({ error: 'REMINDER_NOT_FOUND' });
      return;
    }
    await found.ref.update({ ...parsed.data, updatedAt: FieldValue.serverTimestamp() });
    const updated = await found.ref.get();
    res.json({ reminder: toJson(found.ref.id, updated.data()!) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/reminders/:id — own only
remindersRouter.delete('/reminders/:id', requireRole('student'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    const found = await ownReminderOrNull(req.params.id as string, actor.uid);
    if (!found) {
      res.status(404).json({ error: 'REMINDER_NOT_FOUND' });
      return;
    }
    await found.ref.delete();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});
