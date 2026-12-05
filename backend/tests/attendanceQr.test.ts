import { describe, expect, it } from 'vitest';
import {
  displayCode,
  generateCode6,
  parseQrToken,
  secondsLeftInWindow,
  signQrToken,
  verifyQrSignature,
  windowExpiresAtMs,
  windowIndexFor,
} from '../src/services/attendanceQr.js';

const SECRET = 'test-only-master-secret-at-least-32-chars!!';
const SESSION_ID = 'sess-demo-123';

describe('QR attendance tokens (signed, 60 s windows)', () => {
  it('aligns 60 s windows to the wall clock', () => {
    expect(windowIndexFor(0)).toBe(0);
    expect(windowIndexFor(59_999)).toBe(0);
    expect(windowIndexFor(60_000)).toBe(1);
    expect(windowIndexFor(119_999)).toBe(1);
    expect(windowExpiresAtMs(0)).toBe(60_000);
    expect(secondsLeftInWindow(0)).toBe(60);
    expect(secondsLeftInWindow(59_000)).toBe(1);
    expect(secondsLeftInWindow(60_000)).toBe(60);
  });

  it('generates unpredictable 6-digit codes in range', () => {
    for (let i = 0; i < 20; i += 1) {
      const code = generateCode6();
      expect(code).toMatch(/^\d{6}$/);
      expect(Number(code)).toBeGreaterThanOrEqual(100000);
      expect(Number(code)).toBeLessThanOrEqual(999999);
    }
    expect(displayCode('482913')).toBe('FACNA-482913');
  });

  it('signs and verifies a token, and rejects tampering', () => {
    const token = signQrToken({ secret: SECRET, sessionId: SESSION_ID, windowIndex: 42, code6: '482913' });
    const parsed = parseQrToken(token);
    expect(parsed.kind).toBe('signed');
    if (parsed.kind !== 'signed') return;
    expect(parsed.sessionId).toBe(SESSION_ID);
    expect(parsed.windowIndex).toBe(42);
    expect(parsed.code6).toBe('482913');
    expect(
      verifyQrSignature({ secret: SECRET, sessionId: parsed.sessionId, windowIndex: parsed.windowIndex, code6: parsed.code6, signature: parsed.signature }),
    ).toBe(true);
    // Tampered code / signature / secret must fail.
    expect(
      verifyQrSignature({ secret: SECRET, sessionId: parsed.sessionId, windowIndex: parsed.windowIndex, code6: '000000', signature: parsed.signature }),
    ).toBe(false);
    expect(
      verifyQrSignature({ secret: SECRET, sessionId: parsed.sessionId, windowIndex: parsed.windowIndex, code6: parsed.code6, signature: '0000000000000000' }),
    ).toBe(false);
    expect(
      verifyQrSignature({ secret: 'a-different-secret-at-least-32-chars!!', sessionId: parsed.sessionId, windowIndex: parsed.windowIndex, code6: parsed.code6, signature: parsed.signature }),
    ).toBe(false);
    // Same inputs are deterministic; a different window signs differently.
    expect(signQrToken({ secret: SECRET, sessionId: SESSION_ID, windowIndex: 42, code6: '482913' })).toBe(token);
    expect(signQrToken({ secret: SECRET, sessionId: SESSION_ID, windowIndex: 43, code6: '482913' })).not.toBe(token);
  });

  it('parses manual entry codes and rejects anything else', () => {
    expect(parseQrToken('FACNA-482913')).toEqual({ kind: 'manual', code6: '482913' });
    expect(parseQrToken('482913')).toEqual({ kind: 'manual', code6: '482913' });
    expect(parseQrToken('  facna-482913  ')).toEqual({ kind: 'manual', code6: '482913' });
    expect(parseQrToken('FACNA-12345')).toEqual({ kind: 'unknown' });
    expect(parseQrToken('hello')).toEqual({ kind: 'unknown' });
    expect(parseQrToken('')).toEqual({ kind: 'unknown' });
  });
});
