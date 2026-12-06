import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminDb } from '../config/firebase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

export const clubsRouter = Router();

clubsRouter.use(requireAuth);

const CreateClubSchema = z.object({
  nameFr: z.string().trim().min(1).max(120),
  nameAr: z.string().trim().min(1).max(120),
  descriptionFr: z.string().trim().max(1000).optional(),
  descriptionAr: z.string().trim().max(1000).optional(),
  category: z.string().trim().max(60).optional(),
});

const UpdateClubSchema = z.object({
  nameFr: z.string().trim().min(1).max(120).optional(),
  nameAr: z.string().trim().min(1).max(120).optional(),
  descriptionFr: z.string().trim().max(1000).optional(),
  descriptionAr: z.string().trim().max(1000).optional(),
  category: z.string().trim().max(60).optional(),
});

function toClubJson(
  id: string,
  d: FirebaseFirestore.DocumentData,
  memberCount: number,
  isMember: boolean,
) {
  const createdAt = d.createdAt?.toDate?.() ?? null;
  const updatedAt = d.updatedAt?.toDate?.() ?? null;
  return {
    id,
    nameFr: d.nameFr as string,
    nameAr: d.nameAr as string,
    descriptionFr: (d.descriptionFr as string) ?? '',
    descriptionAr: (d.descriptionAr as string) ?? '',
    category: (d.category as string) ?? '',
    memberCount,
    isMember,
    isActive: d.isActive as boolean,
    createdByUid: d.createdByUid as string,
    createdAt: createdAt ? createdAt.toISOString() : null,
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
  };
}

function toMemberJson(
  id: string,
  d: FirebaseFirestore.DocumentData,
  user: FirebaseFirestore.DocumentData | null,
) {
  const joinedAt = d.joinedAt?.toDate?.() ?? null;
  return {
    id,
    userId: d.userId as string,
    fullNameFr: (user?.fullNameFr as string) ?? '',
    fullNameAr: (user?.fullNameAr as string) ?? '',
    studentCode: (user?.studentCode as string) ?? null,
    groupId: (user?.groupId as string) ?? null,
    joinedAt: joinedAt ? joinedAt.toISOString() : null,
  };
}

async function countMembers(clubId: string): Promise<number> {
  const snap = await adminDb.collection('club_memberships').where('clubId', '==', clubId).get();
  return snap.size;
}

// GET /api/clubs — admin: all clubs; others: active only; each club with memberCount + isMember
clubsRouter.get('/clubs', async (req, res, next) => {
  try {
    const actor = req.actor!;
    const col = adminDb.collection('clubs');
    const snap =
      actor.role === 'admin'
        ? await col.get()
        : await col.where('isActive', '==', true).get();
    const mySnap = await adminDb
      .collection('club_memberships')
      .where('userId', '==', actor.uid)
      .get();
    const myClubIds = new Set(mySnap.docs.map((d) => d.data().clubId as string));
    const clubs: ReturnType<typeof toClubJson>[] = [];
    for (const doc of snap.docs) {
      const data = doc.data();
      const memberCount = await countMembers(doc.id);
      clubs.push(toClubJson(doc.id, data, memberCount, myClubIds.has(doc.id)));
    }
    clubs.sort((a, b) => a.nameFr.localeCompare(b.nameFr));
    res.json({ clubs });
  } catch (err) {
    next(err);
  }
});

// POST /api/clubs — admin only
clubsRouter.post('/clubs', requireRole('admin'), async (req, res, next) => {
  try {
    const parsed = CreateClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const actor = req.actor!;
    const ref = adminDb.collection('clubs').doc();
    const now = FieldValue.serverTimestamp();
    await ref.set({
      nameFr: parsed.data.nameFr,
      nameAr: parsed.data.nameAr,
      descriptionFr: parsed.data.descriptionFr ?? '',
      descriptionAr: parsed.data.descriptionAr ?? '',
      category: parsed.data.category ?? '',
      isActive: true,
      createdByUid: actor.uid,
      createdAt: now,
      updatedAt: now,
    });
    await writeAuditLog({
      action: 'CLUB_CREATED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'clubs',
      targetId: ref.id,
      summary: `Created club "${parsed.data.nameFr}".`,
    });
    const snap = await ref.get();
    res.status(201).json({ club: toClubJson(ref.id, snap.data()!, 0, false) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/clubs/:id — admin only
clubsRouter.patch('/clubs/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const parsed = UpdateClubSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const actor = req.actor!;
    const ref = adminDb.collection('clubs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'CLUB_NOT_FOUND' });
      return;
    }
    await ref.update({ ...parsed.data, updatedAt: FieldValue.serverTimestamp() });
    await writeAuditLog({
      action: 'CLUB_UPDATED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'clubs',
      targetId: ref.id,
      summary: `Updated club ${ref.id}.`,
    });
    const updated = await ref.get();
    const memberCount = await countMembers(ref.id);
    res.json({ club: toClubJson(ref.id, updated.data()!, memberCount, false) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/clubs/:id — admin only (soft delete, memberships are kept)
clubsRouter.delete('/clubs/:id', requireRole('admin'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    const ref = adminDb.collection('clubs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'CLUB_NOT_FOUND' });
      return;
    }
    await ref.update({ isActive: false, updatedAt: FieldValue.serverTimestamp() });
    await writeAuditLog({
      action: 'CLUB_DELETED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'clubs',
      targetId: ref.id,
      summary: `Deactivated club ${ref.id}.`,
    });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

// GET /api/clubs/:id/members — admin only
clubsRouter.get('/clubs/:id/members', requireRole('admin'), async (req, res, next) => {
  try {
    const ref = adminDb.collection('clubs').doc(String(req.params.id));
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'CLUB_NOT_FOUND' });
      return;
    }
    const memSnap = await adminDb
      .collection('club_memberships')
      .where('clubId', '==', ref.id)
      .get();
    const members: ReturnType<typeof toMemberJson>[] = [];
    for (const m of memSnap.docs) {
      const data = m.data();
      const userSnap = await adminDb.collection('users').doc(data.userId as string).get();
      members.push(toMemberJson(m.id, data, userSnap.exists ? userSnap.data()! : null));
    }
    members.sort((a, b) => a.fullNameFr.localeCompare(b.fullNameFr));
    res.json({ members });
  } catch (err) {
    next(err);
  }
});

// POST /api/clubs/:id/join — student only, idempotent
clubsRouter.post('/clubs/:id/join', requireRole('student'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    const clubRef = adminDb.collection('clubs').doc(String(req.params.id));
    const clubSnap = await clubRef.get();
    if (!clubSnap.exists || clubSnap.data()!.isActive !== true) {
      res.status(404).json({ error: 'CLUB_NOT_FOUND' });
      return;
    }
    const memRef = adminDb
      .collection('club_memberships')
      .doc(`${clubRef.id}_${actor.uid}`);
    const memSnap = await memRef.get();
    if (memSnap.exists) {
      res.json({ membership: toMemberJson(memRef.id, memSnap.data()!, null), alreadyMember: true });
      return;
    }
    const now = FieldValue.serverTimestamp();
    await memRef.set({
      clubId: clubRef.id,
      userId: actor.uid,
      status: 'active',
      joinedAt: now,
      createdAt: now,
    });
    await writeAuditLog({
      action: 'CLUB_MEMBER_JOINED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'club_memberships',
      targetId: memRef.id,
      summary: `Student ${actor.uid} joined club ${clubRef.id}.`,
    });
    const created = await memRef.get();
    res.json({ membership: toMemberJson(memRef.id, created.data()!, null), alreadyMember: false });
  } catch (err) {
    next(err);
  }
});

// POST /api/clubs/:id/leave — student only, idempotent
clubsRouter.post('/clubs/:id/leave', requireRole('student'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    const clubRef = adminDb.collection('clubs').doc(String(req.params.id));
    const clubSnap = await clubRef.get();
    if (!clubSnap.exists) {
      res.status(404).json({ error: 'CLUB_NOT_FOUND' });
      return;
    }
    const memRef = adminDb
      .collection('club_memberships')
      .doc(`${clubRef.id}_${actor.uid}`);
    const memSnap = await memRef.get();
    if (!memSnap.exists) {
      res.json({ ok: true, wasMember: false });
      return;
    }
    await memRef.delete();
    await writeAuditLog({
      action: 'CLUB_MEMBER_LEFT',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'club_memberships',
      targetId: memRef.id,
      summary: `Student ${actor.uid} left club ${clubRef.id}.`,
    });
    res.json({ ok: true, wasMember: true });
  } catch (err) {
    next(err);
  }
});
