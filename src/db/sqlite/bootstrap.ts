import { randomUUID } from 'node:crypto';
import type { DatabaseSync } from 'node:sqlite';
import { hashPassword } from '../../auth/password.js';
import type { AppConfig } from '../../config.js';

export async function bootstrapSqliteUser(db: DatabaseSync, config: AppConfig): Promise<void> {
  const tenant = db.prepare('SELECT id FROM tenants ORDER BY created_at LIMIT 1').get() as
    | { id: string }
    | undefined;
  const tenantId = tenant?.id ?? randomUUID();
  if (!tenant) {
    db.prepare('INSERT INTO tenants (id, name) VALUES (?, ?)').run(tenantId, '默认租户');
  }

  const existing = db
    .prepare('SELECT id FROM users WHERE username = ? LIMIT 1')
    .get(config.BOOTSTRAP_USERNAME);
  if (existing) return;

  const passwordHash = await hashPassword(config.BOOTSTRAP_PASSWORD);
  db.prepare(
    'INSERT INTO users (id, tenant_id, username, password_hash, display_name, status) VALUES (?, ?, ?, ?, ?, ?)',
  ).run(randomUUID(), tenantId, config.BOOTSTRAP_USERNAME, passwordHash, config.BOOTSTRAP_USERNAME, 'active');
}
