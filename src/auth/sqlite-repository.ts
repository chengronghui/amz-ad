import type { DatabaseSync } from 'node:sqlite';
import type {
  AuthRepository,
  AuthSession,
  AuthUser,
  CreateSessionInput,
} from './service.js';

interface UserRow {
  id: string;
  username: string;
  password_hash: string;
  status: string;
}

interface SessionRow {
  id: string;
  user_id: string;
  token_hash: string;
  expires_at: string;
  created_at: string;
}

export function createSqliteAuthRepository(db: DatabaseSync): AuthRepository {
  return {
    async findUserByUsername(username: string): Promise<AuthUser | null> {
      const row = db
        .prepare('SELECT id, username, password_hash, status FROM users WHERE username = ? LIMIT 1')
        .get(username) as UserRow | undefined;
      return row
        ? {
            id: row.id,
            username: row.username,
            passwordHash: row.password_hash,
            status: row.status === 'disabled' ? 'disabled' : 'active',
          }
        : null;
    },

    async findUserById(id: string): Promise<AuthUser | null> {
      const row = db
        .prepare('SELECT id, username, password_hash, status FROM users WHERE id = ? LIMIT 1')
        .get(id) as UserRow | undefined;
      return row
        ? {
            id: row.id,
            username: row.username,
            passwordHash: row.password_hash,
            status: row.status === 'disabled' ? 'disabled' : 'active',
          }
        : null;
    },

    async createSession(input: CreateSessionInput): Promise<AuthSession> {
      const id = crypto.randomUUID();
      db.prepare(
        'INSERT INTO sessions (id, user_id, token_hash, expires_at, created_at) VALUES (?, ?, ?, ?, ?)',
      ).run(
        id,
        input.userId,
        input.tokenHash,
        input.expiresAt.toISOString(),
        input.createdAt.toISOString(),
      );
      return {
        id,
        userId: input.userId,
        tokenHash: input.tokenHash,
        expiresAt: input.expiresAt,
        createdAt: input.createdAt,
      };
    },

    async findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
      const row = db
        .prepare(
          'SELECT id, user_id, token_hash, expires_at, created_at FROM sessions WHERE token_hash = ? LIMIT 1',
        )
        .get(tokenHash) as SessionRow | undefined;
      return row
        ? {
            id: row.id,
            userId: row.user_id,
            tokenHash: row.token_hash,
            expiresAt: new Date(row.expires_at),
            createdAt: new Date(row.created_at),
          }
        : null;
    },

    async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
      db.prepare('DELETE FROM sessions WHERE token_hash = ?').run(tokenHash);
    },
  };
}
