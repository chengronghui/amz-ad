import { eq } from 'drizzle-orm';
import type { Database } from '../db/client.js';
import { sessions, users } from '../db/schema/index.js';
import type {
  AuthRepository,
  AuthSession,
  AuthUser,
  CreateSessionInput,
} from './service.js';

function toUser(row: typeof users.$inferSelect): AuthUser {
  return {
    id: row.id,
    username: row.username,
    passwordHash: row.passwordHash,
    status: row.status === 'disabled' ? 'disabled' : 'active',
  };
}

function toSession(row: typeof sessions.$inferSelect): AuthSession {
  return {
    id: row.id,
    userId: row.userId,
    tokenHash: row.tokenHash,
    expiresAt: row.expiresAt,
    createdAt: row.createdAt,
  };
}

export function createAuthRepository(db: Database): AuthRepository {
  return {
    async findUserByUsername(username: string): Promise<AuthUser | null> {
      const [row] = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
        .limit(1);
      return row ? toUser(row) : null;
    },

    async findUserById(id: string): Promise<AuthUser | null> {
      const [row] = await db.select().from(users).where(eq(users.id, id)).limit(1);
      return row ? toUser(row) : null;
    },

    async createSession(input: CreateSessionInput): Promise<AuthSession> {
      const [row] = await db.insert(sessions).values(input).returning();
      if (!row) throw new Error('failed to create session');
      return toSession(row);
    },

    async findSessionByTokenHash(tokenHash: string): Promise<AuthSession | null> {
      const [row] = await db
        .select()
        .from(sessions)
        .where(eq(sessions.tokenHash, tokenHash))
        .limit(1);
      return row ? toSession(row) : null;
    },

    async deleteSessionByTokenHash(tokenHash: string): Promise<void> {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash));
    },
  };
}
