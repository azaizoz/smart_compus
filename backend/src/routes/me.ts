import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { requireAuth } from '../middleware/auth.js';

export const meRouter = Router();

meRouter.use(requireAuth);

meRouter.get('/', async (req, res, next) => {
  try {
    const actor = req.actor!;
    const [deptSnap, groupSnap] = await Promise.all([
      actor.departmentId ? adminDb.collection('departments').doc(actor.departmentId).get() : null,
      actor.groupId ? adminDb.collection('groups').doc(actor.groupId).get() : null,
    ]);

    res.json({
      user: actor,
      department: deptSnap?.exists ? { id: deptSnap.id, ...deptSnap.data() } : null,
      group: groupSnap?.exists ? { id: groupSnap.id, ...groupSnap.data() } : null,
    });
  } catch (err) {
    next(err);
  }
});

const PreferencesSchema = z.object({
  preferredLocale: z.enum(['fr', 'ar']),
});

meRouter.patch('/preferences', async (req, res, next) => {
  try {
    const parsed = PreferencesSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }

    const uid = req.actor!.uid;
    await adminDb.collection('users').doc(uid).update({
      preferredLocale: parsed.data.preferredLocale,
      updatedAt: FieldValue.serverTimestamp(),
    });

    res.json({ ok: true, preferredLocale: parsed.data.preferredLocale });
  } catch (err) {
    next(err);
  }
});
