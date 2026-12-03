import { describe, expect, it } from 'vitest';
import { convertPostgresMigrationToSqlite } from './migration-converter.js';

describe('convertPostgresMigrationToSqlite', () => {
  it('converts PostgreSQL types to SQLite-compatible storage types', () => {
    const sql = convertPostgresMigrationToSqlite(`CREATE TABLE "sample" (
      "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
      "amount" numeric(18, 4) DEFAULT '0' NOT NULL,
      "payload" jsonb DEFAULT '{}'::jsonb,
      "tags" text[] DEFAULT '{}'::text[] NOT NULL,
      "enabled" boolean DEFAULT false NOT NULL,
      "created_at" timestamp with time zone DEFAULT now() NOT NULL,
      "counter" bigserial PRIMARY KEY NOT NULL,
      "views" bigint DEFAULT 0 NOT NULL
    );
    --> statement-breakpoint
    CREATE UNIQUE INDEX "sample_uq" ON "sample" USING btree ("amount");`);

    expect(sql).toContain('"id" TEXT PRIMARY KEY NOT NULL');
    expect(sql).toContain('"amount" REAL DEFAULT \'0\' NOT NULL');
    expect(sql).toContain('"payload" TEXT DEFAULT \'{}\'');
    expect(sql).toContain('"tags" TEXT DEFAULT \'{}\' NOT NULL');
    expect(sql).toContain('"enabled" INTEGER DEFAULT false NOT NULL');
    expect(sql).toContain('"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL');
    expect(sql).toContain('"counter" INTEGER PRIMARY KEY AUTOINCREMENT');
    expect(sql).toContain('"views" INTEGER DEFAULT 0 NOT NULL');
    expect(sql).toContain('CREATE UNIQUE INDEX "sample_uq" ON "sample" ("amount")');
    expect(sql).not.toContain('gen_random_uuid');
    expect(sql).not.toContain('USING btree');
    expect(sql).not.toContain('statement-breakpoint');
  });

  it('preserves multiple DDL statements separated by Drizzle markers', () => {
    const sql = convertPostgresMigrationToSqlite(
      'CREATE TABLE "one" ("id" uuid PRIMARY KEY);\n--> statement-breakpoint\nCREATE TABLE "two" ("id" uuid PRIMARY KEY);',
    );
    expect(sql.match(/CREATE TABLE/g)).toHaveLength(2);
  });
});
