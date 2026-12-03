import 'dotenv/config';
import { createAuthRepository } from '../auth/repository.js';
import { createSqliteAuthRepository } from '../auth/sqlite-repository.js';
import { AuthService } from '../auth/service.js';
import { loadConfig } from '../config.js';
import { createDb, createPool } from '../db/client.js';
import { bootstrapSqliteUser } from '../db/sqlite/bootstrap.js';
import { openSqliteDatabase } from '../db/sqlite/database.js';
import { buildApp } from './app.js';
import { WorkspaceService } from '../services/workspace.js';

const config = loadConfig();
let closeDatabase: () => Promise<void>;
let authService: AuthService;
let workspace: WorkspaceService;

if (config.DATABASE_DRIVER === 'sqlite') {
  const sqlite = await openSqliteDatabase(config.SQLITE_PATH);
  await bootstrapSqliteUser(sqlite.raw, config);
  workspace = new WorkspaceService(sqlite.raw);
  await workspace.initialize();
  authService = new AuthService(createSqliteAuthRepository(sqlite.raw), {
    sessionTtlDays: config.sessionTtlDays,
  });
  closeDatabase = async () => sqlite.close();
} else {
  const pool = createPool(config.DATABASE_URL);
  const db = createDb(pool);
  authService = new AuthService(createAuthRepository(db), {
    sessionTtlDays: config.sessionTtlDays,
  });
  throw new Error('PostgreSQL schema is retained, but this staged workspace runtime currently requires DATABASE_DRIVER=sqlite.');
}

const app = await buildApp({ config, authService, workspace });

const shutdown = async (signal: string): Promise<void> => {
  app.log.info({ signal }, 'shutting down');
  await app.close();
  await closeDatabase();
  process.exit(0);
};

process.on('SIGINT', () => void shutdown('SIGINT'));
process.on('SIGTERM', () => void shutdown('SIGTERM'));

await app.listen({ port: config.PORT, host: config.HOST });
