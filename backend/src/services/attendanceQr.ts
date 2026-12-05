import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';

/**
 * Signed, short-lived QR attendance tokens (Phase 4, QR attendance).
 *
 * Design (replaces Amine's in-memory `FACNA-XXXXXX` random code):
 * - Amine's UX is kept: a 6-digit code, `FACNA-123456`, rotating every 60 s,
 *   with a countdown + progress bar on the teacher screen and a manual-entry
 *   fallback on the student scanner.
 * - Amine's weakness is NOT kept: his code was an unsigned `Random()` value
 *   checked against an in-memory list, so anyone who saw the code could type
 *   it in and be marked present, and nothing was persisted.
 * - Here the QR payload is a signed token:
 *   `MC1:<sessionId>:<windowIndex>:<code6>:<sig16>`
 *   where `sig16` is the first 16 hex chars of
 *   HMAC-SHA256(QR_MASTER_SECRET_V1, `qr-v1:<sessionId>:<windowIndex>:<code6>`).
 *   The master secret never leaves the backend environment.
 * - The 6-digit code is only the human-readable part, for manual entry. The
 *   server stores the current code (and the previous one, to report `expire`)
 *   in the server-only `attendance_session_secrets` collection — Firestore
 *   rules deny all client access to that collection.
 * - One window = 60 s, aligned to the wall clock, so teacher and student
 *   agree on the current window without extra round-trips.
 *
 * This module is pure: the secret is passed in by the caller (the route
 * reads it from `env.QR_MASTER_SECRET_V1`), so it can be unit-tested
 * without Firebase or environment variables.
 */

export const QR_WINDOW_SECONDS = 60;
export const QR_TOKEN_VERSION = 'MC1';
const SIGNATURE_PREFIX = 'qr-v1';

/** Wall-clock 60 s window index for `nowMs` (epoch milliseconds). */
export function windowIndexFor(nowMs: number): number {
  return Math.floor(nowMs / (QR_WINDOW_SECONDS * 1000));
}

/** Epoch ms at which `windowIndex` ends (exclusive). */
export function windowExpiresAtMs(windowIndex: number): number {
  return (windowIndex + 1) * QR_WINDOW_SECONDS * 1000;
}

/** Whole seconds left in the current window (0..60). */
export function secondsLeftInWindow(nowMs: number): number {
  const expiresAt = windowExpiresAtMs(windowIndexFor(nowMs));
  return Math.max(0, Math.ceil((expiresAt - nowMs) / 1000));
}

/** Unpredictable 6-digit code, `100000`..`999999` (crypto RNG, not Math.random). */
export function generateCode6(): string {
  return String(randomInt(100000, 1000000));
}

/** Human-readable form shown under the QR and typed in manually. */
export function displayCode(code6: string): string {
  return `FACNA-${code6}`;
}

export interface SignQrTokenInput {
  secret: string;
  sessionId: string;
  windowIndex: number;
  code6: string;
}

function fullSignature(input: SignQrTokenInput): string {
  return createHmac('sha256', input.secret)
    .update(`${SIGNATURE_PREFIX}:${input.sessionId}:${input.windowIndex}:${input.code6}`)
    .digest('hex');
}

/** Build the signed QR payload for a session window. */
export function signQrToken(input: SignQrTokenInput): string {
  const sig = fullSignature(input).slice(0, 16);
  return `${QR_TOKEN_VERSION}:${input.sessionId}:${input.windowIndex}:${input.code6}:${sig}`;
}

/** Constant-time check of a presented signature against the expected one. */
export function verifyQrSignature(input: SignQrTokenInput & { signature: string }): boolean {
  const expected = fullSignature(input).slice(0, 16);
  const expectedBuf = Buffer.from(expected, 'utf8');
  const presentedBuf = Buffer.from(input.signature, 'utf8');
  return expectedBuf.length === presentedBuf.length && timingSafeEqual(expectedBuf, presentedBuf);
}

export type ParsedQrToken =
  | { kind: 'signed'; sessionId: string; windowIndex: number; code6: string; signature: string }
  | { kind: 'manual'; code6: string }
  | { kind: 'unknown' };

/**
 * Parse a scanned/typed value.
 * - Signed QR payload: `MC1:<sessionId>:<windowIndex>:<code6>:<sig16>`.
 * - Manual entry: `FACNA-123456` or bare `123456` (Amine's manual fallback).
 * - Anything else: `unknown` (reported as `invalide` by the scan endpoint).
 */
export function parseQrToken(raw: string): ParsedQrToken {
  const token = raw.trim();
  const signed = token.match(/^MC1:([A-Za-z0-9_-]{1,64}):(\d+):(\d{6}):([0-9a-f]{16})$/);
  if (signed) {
    return {
      kind: 'signed',
      sessionId: signed[1],
      windowIndex: Number(signed[2]),
      code6: signed[3],
      signature: signed[4],
    };
  }
  const manual = token.match(/^(?:FACNA-)?(\d{6})$/i);
  if (manual) {
    return { kind: 'manual', code6: manual[1] };
  }
  return { kind: 'unknown' };
}
