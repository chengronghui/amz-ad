import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createSqliteAuthRepository } from '../auth/sqlite-repository.js';
import { AuthService } from '../auth/service.js';
import { loadConfig } from '../config.js';
import { bootstrapSqliteUser } from '../db/sqlite/bootstrap.js';
import { openSqliteDatabase, type SqliteDatabase } from '../db/sqlite/database.js';
import { buildApp } from '../http/app.js';
import { WorkspaceService } from '../services/workspace.js';
import type { FastifyInstance } from 'fastify';

describe('SQLite mock workspace integration', () => {
  let directory: string;
  let sqlite: SqliteDatabase;
  let app: FastifyInstance;

  beforeEach(async () => {
    directory = await mkdtemp(join(tmpdir(), 'amz-workspace-it-'));
    sqlite = await openSqliteDatabase(join(directory, 'workspace.sqlite'));
    const config = loadConfig({
      NODE_ENV: 'test',
      DATABASE_URL: 'postgres://unused/test',
      SQLITE_PATH: join(directory, 'workspace.sqlite'),
      BOOTSTRAP_USERNAME: 'test-admin',
      BOOTSTRAP_PASSWORD: 'integration-password',
    });
    await bootstrapSqliteUser(sqlite.raw, config);
    const workspace = new WorkspaceService(sqlite.raw);
    await workspace.initialize();
    const auth = new AuthService(createSqliteAuthRepository(sqlite.raw), {
      sessionTtlDays: config.sessionTtlDays,
    });
    app = await buildApp({ config, authService: auth, workspace });
  });

  afterEach(async () => {
    await app?.close();
    sqlite?.close();
    if (directory) await rm(directory, { recursive: true, force: true });
  });

  async function login(): Promise<string> {
    const response = await app.inject({
      method: 'POST',
      url: '/api/auth/login',
      payload: { username: 'test-admin', password: 'integration-password' },
    });
    expect(response.statusCode).toBe(200);
    const cookie = response.headers['set-cookie'];
    expect(cookie).toBeTruthy();
    return Array.isArray(cookie) ? cookie[0]!.split(';')[0]! : String(cookie).split(';')[0]!;
  }

  it('creates the schema and bootstrap account, then authenticates through HTTP', async () => {
    const health = await app.inject({ method: 'GET', url: '/health' });
    expect(health.statusCode).toBe(200);
    expect(health.json()).toEqual({ ok: true });

    const unauthorized = await app.inject({ method: 'GET', url: '/api/dashboard' });
    expect(unauthorized.statusCode).toBe(401);

    const cookie = await login();
    const me = await app.inject({ method: 'GET', url: '/api/auth/me', headers: { cookie } });
    expect(me.statusCode).toBe(200);
    expect(me.json().user.username).toBe('test-admin');
  });

  it('returns dashboard and prototype-seeded proposal rows using mock data', async () => {
    const cookie = await login();
    const dashboard = await app.inject({ method: 'GET', url: '/api/dashboard', headers: { cookie } });
    expect(dashboard.statusCode).toBe(200);
    expect(dashboard.json()).toMatchObject({ mock: true, store: { marketplace: 'US' } });
    expect(dashboard.json().spend).toBeGreaterThan(0);

    const proposals = await app.inject({ method: 'GET', url: '/api/proposals', headers: { cookie } });
    expect(proposals.statusCode).toBe(200);
    expect(proposals.json().items.length).toBeGreaterThanOrEqual(12);
    expect(proposals.json().items[0]).toHaveProperty('term');
  });

  it('aggregates search terms and provides mocked campaign data', async () => {
    const cookie = await login();
    const search = await app.inject({ method: 'GET', url: '/api/search-terms?days=7', headers: { cookie } });
    expect(search.statusCode).toBe(200);
    expect(search.json().items.length).toBeGreaterThan(0);
    expect(search.json().items[0]).toHaveProperty('children');
    expect(search.json().items[0]).toHaveProperty('cpa');

    const campaigns = await app.inject({ method: 'GET', url: '/api/ads/campaigns', headers: { cookie } });
    expect(campaigns.statusCode).toBe(200);
    expect(campaigns.json().items.length).toBe(4);
  });

  it('approves as manual while execution remains gated off, and supports ignore', async () => {
    const cookie = await login();
    const proposals = await app.inject({ method: 'GET', url: '/api/proposals', headers: { cookie } });
    const firstId = proposals.json().items[0].id as string;
    const approve = await app.inject({
      method: 'POST',
      url: `/api/proposals/${firstId}/approve`,
      headers: { cookie },
    });
    expect(approve.statusCode).toBe(200);
    expect(approve.json().status).toBe('manual_adopted');

    const afterApprove = await app.inject({ method: 'GET', url: '/api/proposals?status=processed', headers: { cookie } });
    expect(afterApprove.json().items.some((item: { id: string }) => item.id === firstId)).toBe(true);

    const secondId = proposals.json().items[1].id as string;
    const ignore = await app.inject({ method: 'POST', url: `/api/proposals/${secondId}/ignore`, headers: { cookie } });
    expect(ignore.statusCode).toBe(200);
    const ignored = await app.inject({ method: 'GET', url: '/api/proposals?status=ignored', headers: { cookie } });
    expect(ignored.json().items.some((item: { id: string }) => item.id === secondId)).toBe(true);
  });

  it('requires explicit confirmation to toggle the execution gate', async () => {
    const cookie = await login();
    const rejected = await app.inject({
      method: 'POST',
      url: '/api/settings/executor',
      headers: { cookie },
      payload: { enabled: true },
    });
    expect(rejected.statusCode).toBe(400);

    const allowed = await app.inject({
      method: 'POST',
      url: '/api/settings/executor',
      headers: { cookie },
      payload: { enabled: true, confirm: true },
    });
    expect(allowed.statusCode).toBe(200);
    expect(allowed.json()).toEqual({ enabled: true, externalExecution: false });
  });

  it('creates a Listing diagnosis task and lists the prototype reports', async () => {
    const cookie = await login();
    const created = await app.inject({
      method: 'POST',
      url: '/api/listing/diagnostics',
      headers: { cookie },
      payload: { asin: 'B0F2K8M1Q7', marketplace: 'US' },
    });
    expect(created.statusCode).toBe(202);
    expect(created.json().status).toBe('pending');
    const listing = await app.inject({ method: 'GET', url: '/api/listing', headers: { cookie } });
    expect(Object.keys(listing.json().modules)).toHaveLength(6);
    expect(listing.json().tasks).toHaveLength(1);
  });
});
