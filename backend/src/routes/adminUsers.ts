import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminAuth, adminDb } from '../config/firebase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

export const adminUsersRouter = Router();

adminUsersRouter.use(requireAuth, requireRole('admin'));

adminUsersRouter.get('/', async (req, res, next) => {
  try {
    let query: FirebaseFirestore.Query = adminDb.collection('users');
    const { role, groupId } = req.query;

    if (typeof role === 'string' && ['student', 'professor', 'admin'].includes(role)) {
      query = query.where('role', '==', role);
    }
    if (typeof groupId === 'string' && groupId.length > 0) {
      query = query.where('groupId', '==', groupId);
    }

    const snap = await query.limit(200).get();
    const users = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

const CreateUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8).max(128),
  fullNameFr: z.string().trim().min(2).max(120),
  fullNameAr: z.string().trim().min(2).max(120),
  role: z.enum(['student', 'professor', 'admin']),
  departmentId: z.string().trim().min(1),
  groupId: z.string().trim().min(1).nullable().optional(),
  studentCode: z.string().trim().min(2).max(40).nullable().optional(),
  preferredLocale: z.enum(['fr', 'ar']).default('fr'),
});

adminUsersRouter.post('/', async (req, res, next) => {
  try {
    const parsed = CreateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }

    const data = parsed.data;
    if (data.role === 'student' && !data.groupId) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'Students must be assigned a groupId.' });
      return;
    }

    const userRecord = await adminAuth.createUser({
      email: data.email,
      password: data.password,
      displayName: data.fullNameFr,
      disabled: false,
    });

    // Minimal authoritative custom claims only
    await adminAuth.setCustomUserClaims(userRecord.uid, {
      role: data.role,
      isActive: true,
    });

    const profile = {
      uid: userRecord.uid,
      email: data.email.toLowerCase(),
      fullNameFr: data.fullNameFr,
      fullNameAr: data.fullNameAr,
      role: data.role,
      isActive: true,
      departmentId: data.departmentId,
      groupId: data.role === 'student' ? data.groupId ?? null : null,
      studentCode: data.role === 'student' ? data.studentCode ?? null : null,
      preferredLocale: data.preferredLocale,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };

    await adminDb.collection('users').doc(userRecord.uid).set(profile);

    await writeAuditLog({
      action: 'USER_CREATED',
      actorId: req.actor!.uid,
      actorRole: req.actor!.role,
      targetCollection: 'users',
      targetId: userRecord.uid,
      summary: `Created ${data.role} account for ${data.email}`,
      metadata: { role: data.role, departmentId: data.departmentId, groupId: profile.groupId },
    });

    res.status(201).json({ user: profile });
  } catch (err) {
    next(err);
  }
});

const UpdateUserSchema = z.object({
  fullNameFr: z.string().trim().min(2).max(120).optional(),
  fullNameAr: z.string().trim().min(2).max(120).optional(),
  role: z.enum(['student', 'professor', 'admin']).optional(),
  isActive: z.boolean().optional(),
  departmentId: z.string().trim().min(1).optional(),
  groupId: z.string().trim().min(1).nullable().optional(),
  studentCode: z.string().trim().min(2).max(40).nullable().optional(),
});

adminUsersRouter.patch('/:uid', async (req, res, next) => {
  try {
    const parsed = UpdateUserSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }

    const { uid } = req.params;
    const userRef = adminDb.collection('users').doc(uid);
    const snap = await userRef.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'User not found.' });
      return;
    }

    const existing = snap.data()!;
    const nextRole = parsed.data.role ?? existing.role;
    const nextActive = parsed.data.isActive ?? existing.isActive;

    await adminAuth.updateUser(uid, {
      disabled: !nextActive,
      ...(parsed.data.fullNameFr ? { displayName: parsed.data.fullNameFr } : {}),
    });
    await adminAuth.setCustomUserClaims(uid, {
      role: nextRole,
      isActive: nextActive,
    });

    const updates: Record<string, unknown> = {
      ...parsed.data,
      updatedAt: FieldValue.serverTimestamp(),
    };
    await userRef.update(updates);

    await writeAuditLog({
      action: 'USER_UPDATED',
      actorId: req.actor!.uid,
      actorRole: req.actor!.role,
      targetCollection: 'users',
      targetId: uid,
      summary: `Updated user ${uid}`,
      metadata: parsed.data,
    });

    const refreshed = await userRef.get();
    res.json({ user: { id: refreshed.id, ...refreshed.data() } });
  } catch (err) {
    next(err);
  }
});
