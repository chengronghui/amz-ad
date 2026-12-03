import { verifyPassword } from './password.js';
import {
  createSessionToken,
  hashSessionToken,
  isSessionExpired,
  sessionExpiry,
} from './session.js';

export interface AuthUser {
  id: string;
  username: string;
  passwordHash: string;
  status: 'active' | 'disabled';
}

export interface AuthSession {
  id: string;
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface CreateSessionInput {
  userId: string;
  tokenHash: string;
  expiresAt: Date;
  createdAt: Date;
}

export interface AuthRepository {
  findUserByUsername(username: string): Promise<AuthUser | null>;
  findUserById(id: string): Promise<AuthUser | null>;
  createSession(input: CreateSessionInput): Promise<AuthSession>;
  findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null>;
  deleteSessionByTokenHash(tokenHash: string): Promise<void>;
}

export interface AuthOptions {
  sessionTtlDays: number;
}

export interface LoginResult {
  token: string;
  expiresAt: Date;
  user: { id: string; username: string };
}

export class AuthService {
  constructor(
    private readonly repository: AuthRepository,
    private readonly options: AuthOptions,
  ) {}

  async login(username: string, password: string, now = new Date()): Promise<LoginResult | null> {
    const user = await this.repository.findUserByUsername(username.trim());
    if (!user || user.status !== 'active') return null;
    const valid = await verifyPassword(password, user.passwordHash);
    if (!valid) return null;

    const token = createSessionToken();
    const tokenHash = hashSessionToken(token);
    const expiresAt = sessionExpiry(now, this.options.sessionTtlDays);
    await this.repository.createSession({
      userId: user.id,
      tokenHash,
      expiresAt,
      createdAt: now,
    });

    return {
      token,
      expiresAt,
      user: { id: user.id, username: user.username },
    };
  }

  async authenticate(token: string, now = new Date()): Promise<AuthUser | null> {
    if (!token) return null;
    const tokenHash = hashSessionToken(token);
    const session = await this.repository.findSessionByTokenHash(tokenHash);
    if (!session) return null;

    if (isSessionExpired(session.expiresAt, now)) {
      await this.repository.deleteSessionByTokenHash(tokenHash);
      return null;
    }

    const user = await this.repository.findUserById(session.userId);
    if (!user || user.status !== 'active') return null;
    return user;
  }

  async logout(token: string): Promise<void> {
    if (!token) return;
    await this.repository.deleteSessionByTokenHash(hashSessionToken(token));
  }
}
