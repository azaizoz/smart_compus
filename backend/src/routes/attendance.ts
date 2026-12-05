import { Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { CAMPUS_TIMEZONE, env } from '../config/env.js';
import { adminDb } from '../config/firebase.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';
import {
  QR_WINDOW_SECONDS,
  displayCode,
  generateCode6,
  parseQrToken,
  secondsLeftInWindow,
  signQrToken,
  verifyQrSignature,
  windowExpiresAtMs,
  windowIndexFor,
} from '../services/attendanceQr.js';

/**
 * QR attendance (Phase 4, first Amine integration batch).
 *
 * Implements the endpoints already reserved in `docs/api_contracts.md`:
 *   POST /api/attendance/sessions
 *   GET  /api/attendance/sessions
 *   GET  /api/attendance/sessions/:id
 *   GET  /api/attendance/sessions/:id/qr
 *   POST /api/attendance/scan
 *   POST /api/attendance/sessions/:id/close
 *
 * Storage (collections already reserved in `firebase/firestore.rules` and
 * `firebase/firestore.indexes.json` — no rules change was needed):
 * - `attendance_sessions/{id}` — one open session per timetable entry + date.
 *   Clients may read it only via the backend (professor owner / admin).
 * - `attendance_session_secrets/{sessionId}` — current + previous 60 s code.
 *   Server-only: Firestore rules deny ALL client read/write here.
 * - `attendance_records/{sessionId}_{studentUid}` — one record per student
 *   per session. The deterministic doc id makes a duplicate scan a single
 *   Firestore transaction read (`deja`), not a race.
 *
 * Scan outcomes mirror Amine's `marquerPresence` (`ok` / `deja` / `expire` /
 * `invalide`), but the checks run on the trusted backend against signed
 * tokens and persisted records — not against an in-memory list.
 * - `ok`: signed token valid for the currently issued window, first scan.
 * - `deja`: the student already has a record for this session.
 * - `expire`: the code belongs to a rotated (previous) window, or the
 *   session was closed.
 * - `invalide`: unknown session, bad signature, future window, or a code
 *   that was never issued for the student's group.
 *
 * Amine's manual-entry fallback is kept: a student may type the 6-digit
 * `FACNA-XXXXXX` code shown under the QR. It is resolved server-side
 * against the open sessions of the student's own group only.
 */

export const attendanceRouter = Router();

attendanceRouter.use(requireAuth);

const SessionDateSchema = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'sessionDate must be YYYY-MM-DD')
  .optional();

function todayInTunis(): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: CAMPUS_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
}

type FirestoreData = FirebaseFirestore.DocumentData;

function toIso(value: unknown): string | null {
  if (value == null) return null;
  if (typeof value === 'string') return value;
  if (value instanceof Date) return value.toISOString();
  if (typeof (value as { toDate?: unknown }).toDate === 'function') {
    return (value as { toDate: () => Date }).toDate().toISOString();
  }
  return null;
}

function publicSession(id: string, data: FirestoreData): Record<string, unknown> {
  return {
    id,
    timetableEntryId: data.timetableEntryId,
    courseId: data.courseId,
    courseCode: data.courseCode,
    courseTitleFr: data.courseTitleFr,
    courseTitleAr: data.courseTitleAr,
    professorId: data.professorId,
    professorNameFr: data.professorNameFr,
    professorNameAr: data.professorNameAr,
    groupId: data.groupId,
    roomLabel: data.roomLabel,
    sessionType: data.sessionType,
    sessionDate: data.sessionDate,
    dayOfWeek: data.dayOfWeek,
    startMinute: data.startMinute,
    endMinute: data.endMinute,
    status: data.status,
    presentCount: data.presentCount ?? 0,
    startedAt: toIso(data.startedAt),
    closedAt: toIso(data.closedAt),
  };
}

function publicRecord(data: FirestoreData): Record<string, unknown> {
  return {
    sessionId: data.sessionId,
    studentId: data.studentId,
    studentCode: data.studentCode,
    studentFullNameFr: data.studentFullNameFr,
    studentFullNameAr: data.studentFullNameAr,
    scannedAt: toIso(data.scannedAt),
    scannedAtMs: data.scannedAtMs,
    status: data.status,
  };
}

async function loadSessionOr404(id: string, res: import('express').Response): Promise<FirestoreData | null> {
  const snap = await adminDb.collection('attendance_sessions').doc(id).get();
  if (!snap.exists) {
    res.status(404).json({ error: 'NOT_FOUND', message: 'Attendance session not found.' });
    return null;
  }
  return snap.data()!;
}

function assertSessionOwner(session: FirestoreData, req: import('express').Request, res: import('express').Response): boolean {
  const actor = req.actor!;
  if (actor.role === 'admin') return true;
  if (actor.role === 'professor' && session.professorId === actor.uid) return true;
  res.status(403).json({ error: 'FORBIDDEN', message: 'You do not own this attendance session.' });
  return false;
}

// --- Open a session for a timetable entry (professor) ---

const CreateSessionSchema = z.object({
  timetableEntryId: z.string().trim().min(1),
  sessionDate: SessionDateSchema,
});

attendanceRouter.post('/attendance/sessions', requireRole('professor'), async (req, res, next) => {
  try {
    const parsed = CreateSessionSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }

    const actor = req.actor!;
    const entrySnap = await adminDb.collection('timetable_entries').doc(parsed.data.timetableEntryId).get();
    if (!entrySnap.exists) {
      res.status(404).json({ error: 'NOT_FOUND', message: 'Timetable entry not found.' });
      return;
    }
    const entry = entrySnap.data()!;
    if (!entry.isActive) {
      res.status(400).json({ error: 'ENTRY_INACTIVE', message: 'Timetable entry is inactive.' });
      return;
    }
    if (entry.professorId !== actor.uid) {
      res.status(403).json({ error: 'FORBIDDEN', message: 'Only the course professor can open attendance for this entry.' });
      return;
    }

    const sessionDate = parsed.data.sessionDate ?? todayInTunis();

    const cancellationSnap = await adminDb
      .collection('class_cancellations')
      .doc(`${parsed.data.timetableEntryId}_${sessionDate}`)
      .get();
    if (cancellationSnap.exists && cancellationSnap.data()?.isActive === true) {
      res.status(409).json({ error: 'CLASS_CANCELLED', message: 'This class is cancelled on this date.' });
      return;
    }

    // One open session per entry + date: reopening returns the existing one.
    const existingSnap = await adminDb
      .collection('attendance_sessions')
      .where('timetableEntryId', '==', parsed.data.timetableEntryId)
      .where('sessionDate', '==', sessionDate)
      .where('status', '==', 'open')
      .get();
    if (!existingSnap.empty) {
      const doc = existingSnap.docs[0];
      res.json({ session: publicSession(doc.id, doc.data()), alreadyOpen: true });
      return;
    }

    const nowMs = Date.now();
    const windowIndex = windowIndexFor(nowMs);
    const code6 = generateCode6();

    const sessionRef = adminDb.collection('attendance_sessions').doc();
    const secretRef = adminDb.collection('attendance_session_secrets').doc(sessionRef.id);
    const sessionPayload = {
      timetableEntryId: parsed.data.timetableEntryId,
      courseId: entry.courseId,
      courseCode: entry.courseCode,
      courseTitleFr: entry.courseTitleFr,
      courseTitleAr: entry.courseTitleAr,
      professorId: actor.uid,
      professorNameFr: entry.professorNameFr,
      professorNameAr: entry.professorNameAr,
      groupId: entry.groupId,
      roomLabel: entry.roomLabel,
      sessionType: entry.sessionType,
      semester: entry.semester,
      sessionDate,
      dayOfWeek: entry.dayOfWeek,
      startMinute: entry.startMinute,
      endMinute: entry.endMinute,
      status: 'open',
      presentCount: 0,
      startedAt: FieldValue.serverTimestamp(),
      closedAt: null,
      createdAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    };
    const batch = adminDb.batch();
    batch.set(sessionRef, sessionPayload);
    batch.set(secretRef, {
      sessionId: sessionRef.id,
      windowIndex,
      code6,
      previousCode6: null,
      previousWindowIndex: null,
      expiresAtMs: windowExpiresAtMs(windowIndex),
      updatedAt: FieldValue.serverTimestamp(),
    });
    await batch.commit();

    await writeAuditLog({
      action: 'ATTENDANCE_SESSION_STARTED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'attendance_sessions',
      targetId: sessionRef.id,
      summary: `Opened attendance for ${entry.courseCode} on ${sessionDate}`,
    });

    res.status(201).json({ session: publicSession(sessionRef.id, { ...sessionPayload, startedAt: null, closedAt: null }), alreadyOpen: false });
  } catch (err) {
    next(err);
  }
});

// --- List recent sessions (professor: own, admin: all) ---

attendanceRouter.get('/attendance/sessions', requireRole('professor', 'admin'), async (req, res, next) => {
  try {
    const actor = req.actor!;
    let query: FirebaseFirestore.Query = adminDb.collection('attendance_sessions');
    if (actor.role === 'professor') {
      query = query.where('professorId', '==', actor.uid);
    }
    // Composite index (professorId, startedAt DESC) already exists in
    // firebase/firestore.indexes.json for this exact query.
    const snap = await query.orderBy('startedAt', 'desc').limit(20).get();
    res.json({ sessions: snap.docs.map((d) => publicSession(d.id, d.data())) });
  } catch (err) {
    next(err);
  }
});

// --- One session + present students (professor owner / admin) ---

attendanceRouter.get('/attendance/sessions/:id', requireRole('professor', 'admin'), async (req, res, next) => {
  try {
    const sessionId = String(req.params.id);
    const session = await loadSessionOr404(sessionId, res);
    if (!session) return;
    if (!assertSessionOwner(session, req, res)) return;

    const recordsSnap = await adminDb
      .collection('attendance_records')
      .where('sessionId', '==', sessionId)
      .get();
    const present = recordsSnap.docs
      .map((d) => publicRecord(d.data()))
      .sort((a, b) => (Number(b.scannedAtMs) || 0) - (Number(a.scannedAtMs) || 0));

    res.json({ session: publicSession(sessionId, session), present });
  } catch (err) {
    next(err);
  }
});

// --- Current signed QR token for a session (professor owner / admin) ---
// Rotates the code when the 60 s window has elapsed, exactly like Amine's
// generator timer, but the rotation happens on the trusted backend.

attendanceRouter.get('/attendance/sessions/:id/qr', requireRole('professor', 'admin'), async (req, res, next) => {
  try {
    const sessionId = String(req.params.id);
    const session = await loadSessionOr404(sessionId, res);
    if (!session) return;
    if (!assertSessionOwner(session, req, res)) return;
    if (session.status !== 'open') {
      res.status(410).json({ error: 'SESSION_CLOSED', message: 'This attendance session is closed.' });
      return;
    }

    const secretRef = adminDb.collection('attendance_session_secrets').doc(sessionId);
    const secretSnap = await secretRef.get();
    if (!secretSnap.exists) {
      res.status(500).json({ error: 'SECRET_MISSING', message: 'Attendance session secret is missing.' });
      return;
    }

    const nowMs = Date.now();
    const currentWindow = windowIndexFor(nowMs);
    const secret = secretSnap.data()!;
    let { windowIndex, code6 } = secret as { windowIndex: number; code6: string };

    if (windowIndex !== currentWindow) {
      let nextCode = generateCode6();
      if (nextCode === code6) nextCode = generateCode6();
      await secretRef.update({
        windowIndex: currentWindow,
        code6: nextCode,
        previousCode6: code6,
        previousWindowIndex: windowIndex,
        expiresAtMs: windowExpiresAtMs(currentWindow),
        updatedAt: FieldValue.serverTimestamp(),
      });
      windowIndex = currentWindow;
      code6 = nextCode;
    }

    const token = signQrToken({ secret: env.QR_MASTER_SECRET_V1, sessionId, windowIndex, code6 });
    res.json({
      sessionId,
      token,
      code: displayCode(code6),
      windowIndex,
      expiresAtMs: windowExpiresAtMs(windowIndex),
      secondsLeft: secondsLeftInWindow(nowMs),
      presentCount: session.presentCount ?? 0,
      status: session.status,
    });
  } catch (err) {
    next(err);
  }
});

// --- Scan / mark presence (student) ---

const ScanSchema = z.object({
  token: z.string().trim().min(1).max(256),
});

attendanceRouter.post('/attendance/scan', requireRole('student'), async (req, res, next) => {
  try {
    const parsed = ScanSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }

    const actor = req.actor!;
    if (!actor.groupId) {
      res.status(400).json({ error: 'NO_GROUP', message: 'Student has no group assigned.' });
      return;
    }

    const nowMs = Date.now();
    const currentWindow = windowIndexFor(nowMs);
    const scanned = parseQrToken(parsed.data.token);

    // Resolve the session the token refers to.
    let sessionId: string | null = null;
    let session: FirestoreData | null = null;
    let secret: FirestoreData | null = null;
    let scanWindowIndex: number | null = null;
    let scanCode6: string | null = null;

    if (scanned.kind === 'signed') {
      sessionId = scanned.sessionId;
      scanWindowIndex = scanned.windowIndex;
      scanCode6 = scanned.code6;
      const snap = await adminDb.collection('attendance_sessions').doc(sessionId).get();
      if (snap.exists) {
        session = snap.data()!;
        const secretSnap = await adminDb.collection('attendance_session_secrets').doc(sessionId).get();
        secret = secretSnap.exists ? secretSnap.data()! : null;
      }
    } else if (scanned.kind === 'manual') {
      scanCode6 = scanned.code6;
      // Manual codes carry no session id: resolve against the open sessions
      // of the student's own group only. A code from the rotated (previous)
      // window is remembered so it reports `expire`, not `invalide`.
      let expiredSession: FirestoreData | null = null;
      let expiredSessionId: string | null = null;
      const openSnap = await adminDb
        .collection('attendance_sessions')
        .where('groupId', '==', actor.groupId)
        .where('status', '==', 'open')
        .get();
      for (const doc of openSnap.docs) {
        const candidateSecretSnap = await adminDb
          .collection('attendance_session_secrets')
          .doc(doc.id)
          .get();
        if (!candidateSecretSnap.exists) continue;
        const candidateSecret = candidateSecretSnap.data()!;
        if (candidateSecret.code6 === scanCode6) {
          sessionId = doc.id;
          session = doc.data();
          secret = candidateSecret;
          scanWindowIndex = candidateSecret.windowIndex as number;
          break;
        }
        if (candidateSecret.previousCode6 === scanCode6 && expiredSession === null) {
          expiredSession = doc.data();
          expiredSessionId = doc.id;
        }
      }
      if (!session && expiredSession && expiredSessionId) {
        res.json({
          result: 'expire',
          message: 'QR expiré. Scannez le nouveau code affiché.',
          session: {
            id: expiredSessionId,
            courseCode: expiredSession.courseCode,
            courseTitleFr: expiredSession.courseTitleFr,
            courseTitleAr: expiredSession.courseTitleAr,
            sessionDate: expiredSession.sessionDate,
          },
        });
        return;
      }
    }

    const sessionSummary = session && sessionId
      ? {
          id: sessionId,
          courseCode: session.courseCode,
          courseTitleFr: session.courseTitleFr,
          courseTitleAr: session.courseTitleAr,
          sessionDate: session.sessionDate,
        }
      : null;

    if (scanned.kind === 'unknown' || !session || !sessionId || !secret || scanCode6 === null || scanWindowIndex === null) {
      res.json({ result: 'invalide', message: 'QR non reconnu.' });
      return;
    }

    if (session.status !== 'open') {
      res.json({ result: 'expire', message: 'Séance terminée.', session: sessionSummary });
      return;
    }

    if (session.groupId !== actor.groupId) {
      res.status(403).json({ error: 'NOT_ENROLLED', message: 'You are not enrolled in this session group.' });
      return;
    }

    if (scanned.kind === 'signed') {
      if (scanWindowIndex > currentWindow) {
        res.json({ result: 'invalide', message: 'QR non reconnu.', session: sessionSummary });
        return;
      }
      const signatureOk = verifyQrSignature({
        secret: env.QR_MASTER_SECRET_V1,
        sessionId,
        windowIndex: scanWindowIndex,
        code6: scanCode6,
        signature: scanned.signature,
      });
      if (!signatureOk) {
        res.json({ result: 'invalide', message: 'QR non reconnu.', session: sessionSummary });
        return;
      }
    }

    // Window checks against the issued (stored) windows, not the wall clock
    // alone: the generator rotates lazily when its screen polls /qr.
    if (scanWindowIndex === secret.previousWindowIndex && scanCode6 === secret.previousCode6) {
      res.json({ result: 'expire', message: 'QR expiré. Scannez le nouveau code affiché.', session: sessionSummary });
      return;
    }
    if (scanWindowIndex !== secret.windowIndex || scanCode6 !== secret.code6) {
      if (scanWindowIndex < (secret.windowIndex as number)) {
        res.json({ result: 'expire', message: 'QR expiré. Scannez le nouveau code affiché.', session: sessionSummary });
      } else {
        res.json({ result: 'invalide', message: 'QR non reconnu.', session: sessionSummary });
      }
      return;
    }

    // Single-use per student, enforced by the deterministic record id
    // inside one Firestore transaction (no in-memory presence list).
    const recordRef = adminDb.collection('attendance_records').doc(`${sessionId}_${actor.uid}`);
    const sessionRef = adminDb.collection('attendance_sessions').doc(sessionId);
    const outcome = await adminDb.runTransaction(async (tx) => {
      const existing = await tx.get(recordRef);
      if (existing.exists) return 'deja' as const;
      tx.set(recordRef, {
        sessionId,
        studentId: actor.uid,
        studentCode: actor.studentCode,
        studentFullNameFr: actor.fullNameFr,
        studentFullNameAr: actor.fullNameAr,
        professorId: session!.professorId,
        courseId: session!.courseId,
        courseCode: session!.courseCode,
        groupId: session!.groupId,
        sessionDate: session!.sessionDate,
        windowIndex: scanWindowIndex,
        scannedAt: FieldValue.serverTimestamp(),
        scannedAtMs: nowMs,
        status: 'present',
      });
      tx.update(sessionRef, {
        presentCount: FieldValue.increment(1),
        updatedAt: FieldValue.serverTimestamp(),
      });
      return 'ok' as const;
    });

    if (outcome === 'deja') {
      res.json({ result: 'deja', message: 'Présence déjà enregistrée pour cette séance.', session: sessionSummary });
      return;
    }

    try {
      await writeAuditLog({
        action: 'ATTENDANCE_MARKED',
        actorId: actor.uid,
        actorRole: actor.role,
        targetCollection: 'attendance_records',
        targetId: recordRef.id,
        summary: `Marked present for ${session!.courseCode} on ${session!.sessionDate}`,
      });
    } catch (auditErr) {
      // Presence is already recorded; a logging failure must not fail the scan.
      console.error('[attendance] audit log failed after marking presence:', auditErr);
    }

    res.json({ result: 'ok', message: 'Présence enregistrée !', session: sessionSummary, scannedAtMs: nowMs });
  } catch (err) {
    next(err);
  }
});

// --- Close a session (professor owner / admin) ---

attendanceRouter.post('/attendance/sessions/:id/close', requireRole('professor', 'admin'), async (req, res, next) => {
  try {
    const sessionId = String(req.params.id);
    const session = await loadSessionOr404(sessionId, res);
    if (!session) return;
    if (!assertSessionOwner(session, req, res)) return;

    if (session.status === 'closed') {
      res.json({ session: publicSession(sessionId, session) });
      return;
    }

    const sessionRef = adminDb.collection('attendance_sessions').doc(sessionId);
    await sessionRef.update({
      status: 'closed',
      closedAt: FieldValue.serverTimestamp(),
      updatedAt: FieldValue.serverTimestamp(),
    });

    await writeAuditLog({
      action: 'ATTENDANCE_SESSION_CLOSED',
      actorId: req.actor!.uid,
      actorRole: req.actor!.role,
      targetCollection: 'attendance_sessions',
      targetId: sessionId,
      summary: `Closed attendance for ${session.courseCode} on ${session.sessionDate}`,
    });

    const updated = await sessionRef.get();
    res.json({ session: publicSession(sessionId, updated.data()!) });
  } catch (err) {
    next(err);
  }
});
