import { NextFunction, Request, Response, Router } from 'express';
import { FieldValue } from 'firebase-admin/firestore';
import { z } from 'zod';
import { adminAuth, adminDb } from '../config/firebase.js';
import { env } from '../config/env.js';
import { requireAuth, requireRole } from '../middleware/auth.js';
import { writeAuditLog } from '../services/audit.js';

export const signupRouter = Router();

// ---------------------------------------------------------------------------
// Face ID signup (port of Amine's Facna UC1, rebuilt with real server-side
// verification). Flow:
//  1. Student creates a Firebase Auth account client-side, then calls
//     verify-card / verify-face with the ID token (uid must match the body).
//  2. POST /signup-requests submits the request (pending). The server
//     re-runs the face comparison itself and enforces the threshold —
//     the client's reported score is never trusted for the decision.
//  3. Admin reviews the request (photos + OCR + score) in the dashboard
//     and approves (account activated) or rejects (account + photos deleted).
// Photos are stored as compressed base64 in the request doc (no Firebase
// Storage dependency) and deleted on approve/reject. Never store face
// embeddings. Roles allowed here: student, professor, vendeur, cantine —
// never admin (admin accounts are created by an admin, never self-service).
// ---------------------------------------------------------------------------

const FACE_SCORE_THRESHOLD = 70;
const MAX_IMAGE_B64 = 700_000; // ~500 KB decoded per photo (client compresses first)

const CARD_OCR_PROMPT =
  'Lis cette carte d’étudiant tunisienne et extrais : nom complet, numéro d’inscription (matricule), faculté, niveau ou année d’étude. Réponds uniquement en JSON, sans autre texte : {"nom": "...", "numero": "...", "faculte": "...", "niveau": "..."}. Si un champ est illisible, mets une chaîne vide.';

const FACE_COMPARE_PROMPT =
  'Voici deux photos : la première est un visage (selfie), la deuxième est une carte d’étudiant ou d’identité. Dis-moi si les deux photos montrent la même personne. Réponds uniquement en JSON, sans autre texte : {"meme_personne": true, "score": 87, "remarque": "..."}. Le score va de 0 à 100.';

const ImageB64Schema = z.string().trim().min(100).max(MAX_IMAGE_B64);
const MimeSchema = z.enum(['image/jpeg', 'image/png']).optional().default('image/jpeg');
const SignupRoleSchema = z.enum(['student', 'professor', 'vendeur', 'cantine']);

const VerifyCardSchema = z.object({
  uid: z.string().trim().min(1),
  imageBase64: ImageB64Schema,
  mimeType: MimeSchema,
});

const VerifyFaceSchema = z.object({
  uid: z.string().trim().min(1),
  selfieBase64: ImageB64Schema,
  cardBase64: ImageB64Schema,
  mimeType: MimeSchema,
});

const OcrSchema = z.object({
  nom: z.string().max(200).default(''),
  numero: z.string().max(100).default(''),
  faculte: z.string().max(200).default(''),
  niveau: z.string().max(200).default(''),
});

const SubmitSchema = z.object({
  uid: z.string().trim().min(1),
  email: z.string().trim().email().max(200),
  fullNameFr: z.string().trim().min(1).max(200),
  fullNameAr: z.string().trim().min(1).max(200),
  role: SignupRoleSchema,
  departmentId: z.string().trim().min(1),
  groupId: z.string().trim().min(1).nullable(),
  studentCode: z.string().trim().min(1).nullable(),
  preferredLocale: z.enum(['fr', 'ar']).default('ar'),
  ocr: OcrSchema,
  faceScore: z.number().min(0).max(100),
  faceVerified: z.boolean(),
  cardPhoto: ImageB64Schema,
  faceFront: ImageB64Schema,
  faceRight: ImageB64Schema,
  faceLeft: ImageB64Schema,
  faceUp: ImageB64Schema,
  mimeType: MimeSchema,
});

// Auth for signup-time endpoints: the student already has a Firebase Auth
// account (created client-side) but no users doc yet, so requireAuth would
// reject with PROFILE_NOT_FOUND. Verify the ID token and require the body
// uid to match it instead.
async function requireSignupToken(req: Request, res: Response, next: NextFunction): Promise<void> {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'UNAUTHENTICATED', message: 'Missing bearer token.' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  try {
    const decoded = await adminAuth.verifyIdToken(token);
    const bodyUid = (req.body as { uid?: unknown } | undefined)?.uid;
    if (typeof bodyUid !== 'string' || bodyUid !== decoded.uid) {
      res.status(403).json({ error: 'UID_MISMATCH', message: 'Body uid must match the token.' });
      return;
    }
    next();
  } catch {
    res.status(401).json({ error: 'INVALID_TOKEN', message: 'Invalid or expired Firebase ID token.' });
  }
}

interface GeminiImage {
  mimeType: string;
  data: string;
}

async function askGeminiVision(prompt: string, images: GeminiImage[]): Promise<string | null> {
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
          contents: [
            {
              parts: [
                { text: prompt },
                ...images.map((img) => ({ inline_data: { mime_type: img.mimeType, data: img.data } })),
              ],
            },
          ],
          generationConfig: { maxOutputTokens: 400, temperature: 0.3 },
        }),
        signal: controller.signal,
      },
    );
    clearTimeout(timer);
    if (!res.ok) {
      console.error('[signup] gemini HTTP', res.status);
      return null;
    }
    const data = (await res.json()) as any;
    const text: string =
      data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('').trim() ?? '';
    return text || null;
  } catch (err) {
    console.error('[signup] gemini error:', err instanceof Error ? err.message : err);
    return null;
  }
}

function parseJsonObject(text: string): Record<string, unknown> | null {
  try {
    const clean = text.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed: unknown = JSON.parse(clean);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, unknown>;
    }
    return null;
  } catch {
    return null;
  }
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : v == null ? '' : String(v);
}

function toRequestJson(id: string, d: FirebaseFirestore.DocumentData, withPhotos: boolean) {
  const createdAt = d.createdAt?.toDate?.() ?? null;
  const updatedAt = d.updatedAt?.toDate?.() ?? null;
  const decidedAt = d.decidedAt?.toDate?.() ?? null;
  const out: Record<string, unknown> = {
    id,
    uid: d.uid as string,
    email: d.email as string,
    fullNameFr: d.fullNameFr as string,
    fullNameAr: d.fullNameAr as string,
    role: d.role as string,
    departmentId: d.departmentId as string,
    groupId: (d.groupId as string | null) ?? null,
    studentCode: (d.studentCode as string | null) ?? null,
    preferredLocale: d.preferredLocale as string,
    ocr: d.ocr as Record<string, string>,
    faceScore: d.faceScore as number,
    faceVerified: d.faceVerified as boolean,
    clientFaceScore: d.clientFaceScore as number,
    clientFaceVerified: d.clientFaceVerified as boolean,
    status: d.status as string,
    reviewedByUid: (d.reviewedByUid as string | null) ?? null,
    reviewedByName: (d.reviewedByName as string | null) ?? null,
    createdAt: createdAt ? createdAt.toISOString() : null,
    updatedAt: updatedAt ? updatedAt.toISOString() : null,
    decidedAt: decidedAt ? decidedAt.toISOString() : null,
  };
  if (withPhotos) {
    out.cardPhoto = d.cardPhoto as string | undefined;
    out.faceFront = d.faceFront as string | undefined;
    out.faceRight = d.faceRight as string | undefined;
    out.faceLeft = d.faceLeft as string | undefined;
    out.faceUp = d.faceUp as string | undefined;
    out.mimeType = d.mimeType as string | undefined;
  }
  return out;
}

// POST /api/signup/verify-card — OCR the student card (Amine's prompt, verbatim)
signupRouter.post('/signup/verify-card', requireSignupToken, async (req, res, next) => {
  try {
    const parsed = VerifyCardSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    if (!env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED', message: 'GEMINI_API_KEY is missing.' });
      return;
    }
    const text = await askGeminiVision(CARD_OCR_PROMPT, [
      { mimeType: parsed.data.mimeType, data: parsed.data.imageBase64 },
    ]);
    if (!text) {
      res.status(502).json({ error: 'GEMINI_FAILED', message: 'Gemini did not answer.' });
      return;
    }
    const obj = parseJsonObject(text);
    if (!obj) {
      res.status(502).json({ error: 'GEMINI_BAD_RESPONSE', message: 'Gemini did not return JSON.' });
      return;
    }
    res.json({
      ocr: {
        nom: str(obj.nom).slice(0, 200),
        numero: str(obj.numero).slice(0, 100),
        faculte: str(obj.faculte).slice(0, 200),
        niveau: str(obj.niveau).slice(0, 200),
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/signup/verify-face — compare front-face photo with the card photo
signupRouter.post('/signup/verify-face', requireSignupToken, async (req, res, next) => {
  try {
    const parsed = VerifyFaceSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    if (!env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED', message: 'GEMINI_API_KEY is missing.' });
      return;
    }
    const text = await askGeminiVision(FACE_COMPARE_PROMPT, [
      { mimeType: parsed.data.mimeType, data: parsed.data.selfieBase64 },
      { mimeType: parsed.data.mimeType, data: parsed.data.cardBase64 },
    ]);
    if (!text) {
      res.status(502).json({ error: 'GEMINI_FAILED', message: 'Gemini did not answer.' });
      return;
    }
    const obj = parseJsonObject(text);
    if (!obj) {
      res.status(502).json({ error: 'GEMINI_BAD_RESPONSE', message: 'Gemini did not return JSON.' });
      return;
    }
    const memePersonne = obj.meme_personne === true;
    const score = typeof obj.score === 'number' ? obj.score : Number(obj.score) || 0;
    res.json({
      meme_personne: memePersonne,
      score,
      remarque: str(obj.remarque).slice(0, 500),
      verified: memePersonne && score >= FACE_SCORE_THRESHOLD,
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/signup-requests — submit a signup request (pending). The server
// re-runs the face comparison itself and enforces the threshold.
signupRouter.post('/signup-requests', requireSignupToken, async (req, res, next) => {
  try {
    const parsed = SubmitSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ error: 'VALIDATION_ERROR', details: parsed.error.flatten() });
      return;
    }
    const d = parsed.data;
    if (d.role === 'student' && !d.groupId) {
      res.status(400).json({ error: 'GROUP_REQUIRED', message: 'groupId is required for students.' });
      return;
    }
    if (d.role === 'student' && !d.studentCode) {
      res.status(400).json({ error: 'STUDENT_CODE_REQUIRED', message: 'studentCode is required for students.' });
      return;
    }
    const userSnap = await adminDb.collection('users').doc(d.uid).get();
    if (userSnap.exists) {
      res.status(409).json({ error: 'ACCOUNT_EXISTS', message: 'This account already has a profile.' });
      return;
    }
    const prevSnap = await adminDb.collection('signup_requests').where('uid', '==', d.uid).limit(10).get();
    if (prevSnap.docs.some((doc) => doc.data().status === 'pending')) {
      res.status(409).json({ error: 'REQUEST_EXISTS', message: 'A pending signup request already exists.' });
      return;
    }
    if (!env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_NOT_CONFIGURED', message: 'GEMINI_API_KEY is missing.' });
      return;
    }
    // Authoritative face check — never trust the client's reported score.
    const text = await askGeminiVision(FACE_COMPARE_PROMPT, [
      { mimeType: d.mimeType, data: d.faceFront },
      { mimeType: d.mimeType, data: d.cardPhoto },
    ]);
    if (!text) {
      res.status(502).json({ error: 'GEMINI_FAILED', message: 'Gemini did not answer.' });
      return;
    }
    const obj = parseJsonObject(text);
    if (!obj) {
      res.status(502).json({ error: 'GEMINI_BAD_RESPONSE', message: 'Gemini did not return JSON.' });
      return;
    }
    const memePersonne = obj.meme_personne === true;
    const serverScore = typeof obj.score === 'number' ? obj.score : Number(obj.score) || 0;
    if (!memePersonne || serverScore < FACE_SCORE_THRESHOLD) {
      res.status(400).json({
        error: 'FACE_NOT_VERIFIED',
        message: 'The face does not match the card.',
        meme_personne: memePersonne,
        score: serverScore,
        remarque: str(obj.remarque).slice(0, 500),
      });
      return;
    }
    const now = FieldValue.serverTimestamp();
    await adminDb.collection('users').doc(d.uid).set({
      uid: d.uid,
      email: d.email,
      fullNameFr: d.fullNameFr,
      fullNameAr: d.fullNameAr,
      role: d.role,
      isActive: false,
      departmentId: d.departmentId,
      groupId: d.groupId,
      studentCode: d.studentCode,
      preferredLocale: d.preferredLocale,
      createdAt: now,
      updatedAt: now,
    });
    await adminAuth.setCustomUserClaims(d.uid, { role: d.role, isActive: false });
    const ref = adminDb.collection('signup_requests').doc();
    await ref.set({
      uid: d.uid,
      email: d.email,
      fullNameFr: d.fullNameFr,
      fullNameAr: d.fullNameAr,
      role: d.role,
      departmentId: d.departmentId,
      groupId: d.groupId,
      studentCode: d.studentCode,
      preferredLocale: d.preferredLocale,
      ocr: d.ocr,
      faceScore: serverScore,
      faceVerified: true,
      clientFaceScore: d.faceScore,
      clientFaceVerified: d.faceVerified,
      cardPhoto: d.cardPhoto,
      faceFront: d.faceFront,
      faceRight: d.faceRight,
      faceLeft: d.faceLeft,
      faceUp: d.faceUp,
      mimeType: d.mimeType,
      status: 'pending',
      reviewedByUid: null,
      reviewedByName: null,
      decidedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    await writeAuditLog({
      action: 'SIGNUP_REQUEST_SUBMITTED',
      actorId: d.uid,
      actorRole: d.role,
      targetCollection: 'signup_requests',
      targetId: ref.id,
      summary: `Signup request from ${d.email} (${d.role}).`,
    });
    const snap = await ref.get();
    res.status(201).json({ request: toRequestJson(ref.id, snap.data()!, false) });
  } catch (err) {
    next(err);
  }
});

// GET /api/signup-requests — admin list (metadata only, no photos)
signupRouter.get('/signup-requests', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const status = (req.query.status as string | undefined) ?? 'pending';
    if (!['pending', 'approved', 'rejected'].includes(status)) {
      res.status(400).json({ error: 'VALIDATION_ERROR', message: 'status must be pending, approved or rejected.' });
      return;
    }
    const snap = await adminDb
      .collection('signup_requests')
      .where('status', '==', status)
      .limit(50)
      .get();
    const all = snap.docs.map((doc) => toRequestJson(doc.id, doc.data(), false));
    all.sort((a, b) => {
      const ta = a.createdAt ? Date.parse(a.createdAt as string) : 0;
      const tb = b.createdAt ? Date.parse(b.createdAt as string) : 0;
      return tb - ta;
    });
    res.json({ requests: all.slice(0, 20) });
  } catch (err) {
    next(err);
  }
});

// GET /api/signup-requests/:id — admin detail (with photos, for review)
signupRouter.get('/signup-requests/:id', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const snap = await adminDb.collection('signup_requests').doc(id).get();
    if (!snap.exists) {
      res.status(404).json({ error: 'REQUEST_NOT_FOUND', message: 'Signup request not found.' });
      return;
    }
    res.json({ request: toRequestJson(snap.id, snap.data()!, true) });
  } catch (err) {
    next(err);
  }
});

const PHOTO_FIELDS = ['cardPhoto', 'faceFront', 'faceRight', 'faceLeft', 'faceUp', 'mimeType'] as const;

// POST /api/signup-requests/:id/approve — admin activates the account
signupRouter.post('/signup-requests/:id/approve', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const actor = req.actor!;
    const ref = adminDb.collection('signup_requests').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'REQUEST_NOT_FOUND', message: 'Signup request not found.' });
      return;
    }
    const data = snap.data()!;
    if (data.status !== 'pending') {
      res.status(409).json({ error: 'REQUEST_ALREADY_DECIDED', message: 'This request was already decided.' });
      return;
    }
    const uid = String(data.uid);
    const userRef = adminDb.collection('users').doc(uid);
    const userSnap = await userRef.get();
    if (!userSnap.exists) {
      res.status(404).json({ error: 'PROFILE_NOT_FOUND', message: 'User profile missing for this request.' });
      return;
    }
    const now = FieldValue.serverTimestamp();
    await userRef.update({ isActive: true, updatedAt: now });
    await adminAuth.setCustomUserClaims(uid, { role: data.role, isActive: true });
    const deletions: Record<string, unknown> = { status: 'approved', decidedAt: now, reviewedByUid: actor.uid, reviewedByName: actor.fullNameFr, updatedAt: now };
    for (const f of PHOTO_FIELDS) deletions[f] = FieldValue.delete();
    await ref.update(deletions);
    await writeAuditLog({
      action: 'SIGNUP_REQUEST_APPROVED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'signup_requests',
      targetId: id,
      summary: `Approved signup request from ${String(data.email)} (${String(data.role)}).`,
    });
    const fresh = await ref.get();
    res.json({ request: toRequestJson(fresh.id, fresh.data()!, false) });
  } catch (err) {
    next(err);
  }
});

// POST /api/signup-requests/:id/reject — admin rejects; account + photos deleted
signupRouter.post('/signup-requests/:id/reject', requireAuth, requireRole('admin'), async (req, res, next) => {
  try {
    const id = String(req.params.id);
    const actor = req.actor!;
    const ref = adminDb.collection('signup_requests').doc(id);
    const snap = await ref.get();
    if (!snap.exists) {
      res.status(404).json({ error: 'REQUEST_NOT_FOUND', message: 'Signup request not found.' });
      return;
    }
    const data = snap.data()!;
    if (data.status !== 'pending') {
      res.status(409).json({ error: 'REQUEST_ALREADY_DECIDED', message: 'This request was already decided.' });
      return;
    }
    const uid = String(data.uid);
    const now = FieldValue.serverTimestamp();
    const deletions: Record<string, unknown> = { status: 'rejected', decidedAt: now, reviewedByUid: actor.uid, reviewedByName: actor.fullNameFr, updatedAt: now };
    for (const f of PHOTO_FIELDS) deletions[f] = FieldValue.delete();
    await ref.update(deletions);
    await adminDb.collection('users').doc(uid).delete();
    try {
      await adminAuth.deleteUser(uid);
    } catch (e) {
      console.error('[signup] could not delete Auth user on reject:', e instanceof Error ? e.message : e);
    }
    await writeAuditLog({
      action: 'SIGNUP_REQUEST_REJECTED',
      actorId: actor.uid,
      actorRole: actor.role,
      targetCollection: 'signup_requests',
      targetId: id,
      summary: `Rejected signup request from ${String(data.email)} (${String(data.role)}).`,
    });
    const fresh = await ref.get();
    res.json({ request: toRequestJson(fresh.id, fresh.data()!, false) });
  } catch (err) {
    next(err);
  }
});
