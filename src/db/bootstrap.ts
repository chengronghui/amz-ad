import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { hashPassword } from '../auth/password.js';
import { loadConfig } from '../config.js';
import { createDb, createPool } from './client.js';
import { tenants, users } from './schema/index.js';

const config = loadConfig();
const pool = createPool(config.DATABASE_URL);
const db = createDb(pool);

try {
  let [tenant] = await db.select().from(tenants).limit(1);
  if (!tenant) {
    [tenant] = await db.insert(tenants).values({ name: '默认租户' }).returning();
    console.log('created tenant', tenant?.id);
  }
  if (!tenant) throw new Error('failed to create tenant');

  const [existing] = await db
    .select()
    .from(users)
    .where(eq(users.username, config.BOOTSTRAP_USERNAME))
    .limit(1);

  if (existing) {
    console.log('user already exists:', existing.username);
  } else {
    const passwordHash = await hashPassword(config.BOOTSTRAP_PASSWORD);
    const [created] = await db
      .insert(users)
      .values({
        tenantId: tenant.id,
        username: config.BOOTSTRAP_USERNAME,
        passwordHash,
        displayName: config.BOOTSTRAP_USERNAME,
      })
      .returning();
    console.log('created user:', created?.username);
  }
} finally {
  await pool.end();
}
