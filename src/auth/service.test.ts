import { beforeEach, describe, expect, it } from 'vitest';
import { hashPassword } from './password.js';
import { hashSessionToken } from './session.js';
import {
  AuthService,
  type AuthRepository,
  type AuthSession,
  type AuthUser,
  type CreateSessionInput,
} from './service.js';

class FakeAuthRepository implements AuthRepository {
  users = new Map<string, AuthUser>();
  usernames = new Map<string, string>();
  sessions = new Map<string, AuthSession>();
  private nextSessionId = 1;

  async findUserByUsername(username: string): Promise<AuthUser | null> {
    const id = this.usernames.get(username);
    return id ? (this.users.get(id) ?? null) : null;
  }

  async findUserById(id: string): Promise<AuthUser | null> {
    return this.users.get(id) ?? null;
  }

  async createSession(input: CreateSessionInput): Promise<AuthSession> {
    const session: AuthSession = { id: `s-${this.nextSessionId}`, ...input };
    this.nextSessionId += 1;
    this.sessions.set(input.tokenHash, session);
    return session;
  }

  async findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
    return this.sessions.get(tokenHash) ?? null;
  }

  async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
    this.sessions.delete(tokenHash);
  }

  addUser(user: AuthUser): void {
    this.users.set(user.id, user);
    this.usernames.set(user.username, user.id);
  }
}

const now = new Date('2026-11-30T00:00:00.000Z');
let repository: FakeAuthRepository;
let service: AuthService;

beforeEach(async () => {
  repository = new FakeAuthRepository();
  repository.addUser({
    id: 'u-1',
    username: 'reggie',
    passwordHash: await hashPassword('correct-password'),
    status: 'active',
  });
  repository.addUser({
    id: 'u-2',
    username: 'disabled',
    passwordHash: await hashPassword('correct-password'),
    status: 'disabled',
  });
  service = new AuthService(repository, { sessionTtlDays: 30 });
});

describe('login', () => {
  it('returns a token and stores only the token hash', async () => {
    const result = await service.login('reggie', 'correct-password', now);
    expect(result).not.toBeNull();
    expect(result?.user).toEqual({ id: 'u-1', username: 'reggie' });
    expect(result?.expiresAt.toISOString()).toBe('2026-12-30T00:00:00.000Z');

    const token = result?.token as string;
    const stored = repository.sessions.get(hashSessionToken(token));
    expect(stored).toBeDefined();
    expect(stored?.tokenHash).not.toBe(token);
  });

  it('rejects a wrong password', async () => {
    expect(await service.login('reggie', 'wrong-password', now)).toBeNull();
    expect(repository.sessions.size).toBe(0);
  });

  it('rejects an unknown user', async () => {
    expect(await service.login('nobody', 'correct-password', now)).toBeNull();
  });

  it('rejects a disabled user', async () => {
    expect(await service.login('disabled', 'correct-password', now)).toBeNull();
  });

  it('trims the username', async () => {
    expect(await service.login('  reggie  ', 'correct-password', now)).not.toBeNull();
  });
});

describe('authenticate', () => {
  it('returns the active user for a valid token', async () => {
    const result = await service.login('reggie', 'correct-password', now);
    const user = await service.authenticate(result?.token as string, now);
    expect(user?.id).toBe('u-1');
  });

  it('rejects an unknown token', async () => {
    expect(await service.authenticate('unknown-token', now)).toBeNull();
  });

  it('rejects an empty token', async () => {
    expect(await service.authenticate('', now)).toBeNull();
  });

  it('deletes and rejects an expired session', async () => {
    const result = await service.login('reggie', 'correct-password', now);
    const later = new Date('2027-01-01T00:00:00.000Z');
    expect(await service.authenticate(result?.token as string, later)).toBeNull();
    expect(repository.sessions.size).toBe(0);
  });

  it('rejects a session whose user was disabled after login', async () => {
    const result = await service.login('reggie', 'correct-password', now);
    const user = repository.users.get('u-1');
    if (user) user.status = 'disabled';
    expect(await service.authenticate(result?.token as string, now)).toBeNull();
  });
});

describe('logout', () => {
  it('deletes the session by token hash', async () => {
    const result = await service.login('reggie', 'correct-password', now);
    await service.logout(result?.token as string);
    expect(repository.sessions.size).toBe(0);
    expect(await service.authenticate(result?.token as string, now)).toBeNull();
  });

  it('ignores an empty token', async () => {
    await expect(service.logout('')).resolves.toBeUndefined();
  });
});
