import { sql } from 'drizzle-orm';
import {
  boolean,
  index,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const tenants = pgTable('tenants', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull(),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable(
  'users',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    username: text('username').notNull(),
    passwordHash: text('password_hash').notNull(),
    displayName: text('display_name').notNull(),
    status: text('status').notNull().default('active'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('users_username_uq').on(table.username),
    index('users_tenant_idx').on(table.tenantId),
  ],
);

export const sessions = pgTable(
  'sessions',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    userId: uuid('user_id').notNull(),
    tokenHash: text('token_hash').notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('sessions_token_hash_uq').on(table.tokenHash),
    index('sessions_user_idx').on(table.userId),
    index('sessions_expires_idx').on(table.expiresAt),
  ],
);

export const storeRoutes = pgTable(
  'store_routes',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    label: text('label').notNull(),
    ip: text('ip').notNull(),
    apiBase: text('api_base').notNull(),
    status: text('status').notNull().default('inactive'),
    notes: text('notes'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('store_routes_label_uq').on(table.label),
    uniqueIndex('store_routes_api_base_uq').on(table.apiBase),
  ],
);

export const storeAuthorizations = pgTable(
  'store_authorizations',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAlias: text('store_alias').notNull(),
    authType: text('auth_type').notNull(),
    region: text('region').notNull(),
    sellerId: text('seller_id').notNull(),
    lingxingSid: text('lingxing_sid'),
    encryptedRefreshToken: text('encrypted_refresh_token').notNull(),
    authorizedAt: timestamp('authorized_at', { withTimezone: true }),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    status: text('status').notNull().default('active'),
    serverIp: text('server_ip'),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('store_auth_uq').on(table.tenantId, table.authType, table.sellerId, table.region),
    index('store_auth_tenant_idx').on(table.tenantId),
  ],
);

export const marketplaces = pgTable(
  'marketplaces',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplaceId: text('marketplace_id').notNull(),
    country: text('country').notNull(),
    currency: text('currency').notNull(),
    timezone: text('timezone').notNull(),
    syncEnabled: boolean('sync_enabled').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('marketplaces_uq').on(table.storeAuthorizationId, table.marketplaceId),
  ],
);

export const products = pgTable(
  'products',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    name: text('name').notNull(),
    departmentId: uuid('department_id'),
    ownerMemberId: uuid('owner_member_id'),
    erpOwnerCode: text('erp_owner_code'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('products_tenant_idx').on(table.tenantId)],
);

export const skus = pgTable(
  'skus',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    productId: uuid('product_id').notNull(),
    sku: text('sku').notNull(),
    asin: text('asin').notNull(),
  },
  (table) => [
    uniqueIndex('skus_product_sku_uq').on(table.productId, table.sku),
    index('skus_asin_idx').on(table.asin),
  ],
);

export const auditLogs = pgTable(
  'audit_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    actor: text('actor').notNull(),
    action: text('action').notNull(),
    target: text('target'),
    before: jsonb('before').default(sql`'{}'::jsonb`),
    after: jsonb('after').default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('audit_logs_tenant_created_idx').on(table.tenantId, table.createdAt)],
);

export const globalThresholds = pgTable('global_thresholds', {
  key: text('key').primaryKey(),
  value: jsonb('value').notNull(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  updatedBy: text('updated_by'),
});
