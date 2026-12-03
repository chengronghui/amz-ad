import { mkdir, readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { DatabaseSync, type SQLInputValue, type SQLOutputValue } from 'node:sqlite';

export type SqliteRow = Record<string, SQLOutputValue>;
export type SqliteValue = SQLInputValue;

export interface SqliteDatabase {
  raw: DatabaseSync;
  close(): void;
}

export async function openSqliteDatabase(
  databasePath: string,
  migrationPath = resolve(process.cwd(), 'drizzle-sqlite/0000_initial.sql'),
): Promise<SqliteDatabase> {
  const resolvedPath = databasePath === ':memory:' ? databasePath : resolve(databasePath);
  if (resolvedPath !== ':memory:') await mkdir(dirname(resolvedPath), { recursive: true });

  const raw = new DatabaseSync(resolvedPath);
  raw.exec('PRAGMA foreign_keys = ON;');
  raw.exec('PRAGMA busy_timeout = 5000;');
  if (resolvedPath !== ':memory:') raw.exec('PRAGMA journal_mode = WAL;');
  await applySqliteMigration(raw, migrationPath);

  return { raw, close: () => raw.close() };
}

export async function applySqliteMigration(
  db: DatabaseSync,
  migrationPath = resolve(process.cwd(), 'drizzle-sqlite/0000_initial.sql'),
): Promise<void> {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id TEXT PRIMARY KEY NOT NULL,
      applied_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
    );
  `);
  const migrationId = '0000_initial';
  const applied = db
    .prepare('SELECT id FROM schema_migrations WHERE id = ?')
    .get(migrationId) as { id: string } | undefined;
  if (applied) return;

  const migrationSql = await readFile(migrationPath, 'utf8');
  db.exec('BEGIN IMMEDIATE;');
  try {
    db.exec(migrationSql);
    db.prepare('INSERT INTO schema_migrations (id) VALUES (?)').run(migrationId);
    db.exec('COMMIT;');
  } catch (error) {
    db.exec('ROLLBACK;');
    throw error;
  }
}

export function getOne<T extends SqliteRow>(
  db: DatabaseSync,
  sql: string,
  ...params: SqliteValue[]
): T | undefined {
  return db.prepare(sql).get(...params) as T | undefined;
}

export function getMany<T extends SqliteRow>(
  db: DatabaseSync,
  sql: string,
  ...params: SqliteValue[]
): T[] {
  return db.prepare(sql).all(...params) as T[];
}

export function nowIso(): string {
  return new Date().toISOString();
}
