import { describe, expect, it } from 'vitest';
import { hashPassword, verifyPassword } from './password.js';

describe('password hashing', () => {
  it('verifies the correct password', async () => {
    const stored = await hashPassword('correct horse battery staple');
    expect(await verifyPassword('correct horse battery staple', stored)).toBe(true);
  });

  it('rejects a wrong password', async () => {
    const stored = await hashPassword('correct horse battery staple');
    expect(await verifyPassword('wrong password', stored)).toBe(false);
  });

  it('uses a random salt for each hash', async () => {
    const first = await hashPassword('same-password-123');
    const second = await hashPassword('same-password-123');
    expect(first).not.toBe(second);
    expect(first.split('$')[4]).not.toBe(second.split('$')[4]);
  });

  it('stores the algorithm and parameters in the hash', async () => {
    const stored = await hashPassword('same-password-123');
    const parts = stored.split('$');
    expect(parts[0]).toBe('scrypt');
    expect(parts[1]).toBe('16384');
    expect(parts[2]).toBe('8');
    expect(parts[3]).toBe('1');
  });

  it('rejects short passwords', async () => {
    await expect(hashPassword('short')).rejects.toThrow('至少 8 位');
  });

  it('returns false for malformed stored hashes', async () => {
    expect(await verifyPassword('anything', 'not-a-hash')).toBe(false);
    expect(await verifyPassword('anything', 'scrypt$1$2$3$4')).toBe(false);
  });
});
