import { describe, expect, it } from 'vitest';
import {
  createSessionToken,
  hashSessionToken,
  isSessionExpired,
  sessionExpiry,
} from './session.js';

describe('session token', () => {
  it('creates a 32-byte base64url token', () => {
    const token = createSessionToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
  });

  it('creates unique tokens', () => {
    expect(createSessionToken()).not.toBe(createSessionToken());
  });

  it('hashes tokens deterministically without storing the raw token', () => {
    const token = createSessionToken();
    const hash = hashSessionToken(token);
    expect(hash).toMatch(/^[a-f0-9]{64}$/);
    expect(hashSessionToken(token)).toBe(hash);
    expect(hash).not.toContain(token);
  });
});

describe('session expiry', () => {
  it('adds the configured number of days', () => {
    const now = new Date('2026-11-30T00:00:00.000Z');
    expect(sessionExpiry(now, 30).toISOString()).toBe('2026-12-30T00:00:00.000Z');
  });

  it('treats expires_at at or before now as expired', () => {
    const now = new Date('2026-11-30T00:00:00.000Z');
    expect(isSessionExpired(new Date('2026-11-30T00:00:00.000Z'), now)).toBe(true);
    expect(isSessionExpired(new Date('2026-11-30T00:00:01.000Z'), now)).toBe(false);
  });
});
