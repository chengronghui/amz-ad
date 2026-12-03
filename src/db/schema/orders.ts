import { sql } from 'drizzle-orm';
import {
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

export const changeOrders = pgTable(
  'change_orders',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    type: text('type').notNull(),
    asin: text('asin').notNull(),
    scope: text('scope').notNull(),
    value: text('value').notNull(),
    action: text('action').notNull(),
    objectLevel: text('object_level').notNull(),
    executionObjects: jsonb('execution_objects').notNull().default(sql`'[]'::jsonb`),
    currentValue: jsonb('current_value').notNull().default(sql`'{}'::jsonb`),
    proposedValue: jsonb('proposed_value').notNull().default(sql`'{}'::jsonb`),
    evidence: jsonb('evidence').notNull().default(sql`'{}'::jsonb`),
    aiReason: text('ai_reason'),
    relevance: text('relevance'),
    relevanceSource: text('relevance_source'),
    status: text('status').notNull().default('pending'),
    expiresAt: timestamp('expires_at', { withTimezone: true }),
    handler: text('handler'),
    handledAt: timestamp('handled_at', { withTimezone: true }),
    executionRecord: jsonb('execution_record').notNull().default(sql`'{}'::jsonb`),
    round: integer('round').notNull().default(1),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('change_orders_uq').on(
      table.storeAuthorizationId,
      table.marketplace,
      table.type,
      table.asin,
      table.scope,
      table.value,
      table.round,
    ),
    index('change_orders_status_idx').on(table.status, table.type, table.marketplace),
    index('change_orders_asin_round_idx').on(table.asin, table.type, table.round),
    index('change_orders_expires_idx').on(table.expiresAt),
  ],
);

export const executionLogs = pgTable(
  'execution_logs',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    changeOrderId: uuid('change_order_id').notNull(),
    phase: text('phase').notNull(),
    action: text('action').notNull(),
    objects: jsonb('objects').notNull().default(sql`'[]'::jsonb`),
    requestPayload: jsonb('request_payload').notNull().default(sql`'{}'::jsonb`),
    responsePayload: jsonb('response_payload').notNull().default(sql`'{}'::jsonb`),
    success: boolean('success').default(false).notNull(),
    error: text('error'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    index('execution_logs_order_idx').on(table.changeOrderId, table.createdAt),
    index('execution_logs_success_idx').on(table.success, table.createdAt),
  ],
);

export const negativeKeywordLibrary = pgTable(
  'negative_keyword_library',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    asin: text('asin').notNull(),
    keyword: text('keyword').notNull(),
    matchType: text('match_type').notNull(),
    level: text('level').notNull(),
    reason: text('reason'),
    changeOrderId: uuid('change_order_id'),
    approvedBy: text('approved_by'),
    approvedAt: timestamp('approved_at', { withTimezone: true }),
    executionStatus: text('execution_status').notNull().default('queued'),
  },
  (table) => [
    uniqueIndex('negative_keyword_library_uq').on(
      table.storeAuthorizationId,
      table.marketplace,
      table.asin,
      table.keyword,
      table.matchType,
    ),
  ],
);

export const productUnderstanding = pgTable(
  'product_understanding',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    asin: text('asin').notNull(),
    listingJson: jsonb('listing_json').notNull().default(sql`'{}'::jsonb`),
    autoSummary: jsonb('auto_summary').notNull().default(sql`'{}'::jsonb`),
    manualNote: text('manual_note'),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('product_understanding_uq').on(
      table.storeAuthorizationId,
      table.marketplace,
      table.asin,
    ),
  ],
);

export const settingSnapshots = pgTable(
  'setting_snapshots',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    date: date('date').notNull(),
    objectType: text('object_type').notNull(),
    objectId: text('object_id').notNull(),
    settingsJson: jsonb('settings_json').notNull().default(sql`'{}'::jsonb`),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('setting_snapshots_uq').on(
      table.storeAuthorizationId,
      table.marketplace,
      table.date,
      table.objectType,
      table.objectId,
    ),
  ],
);

export const inspectionDeferrals = pgTable(
  'inspection_deferrals',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    date: date('date').notNull(),
    campaignId: text('campaign_id').notNull(),
    objectType: text('object_type').notNull(),
    objectId: text('object_id').notNull(),
    objectText: text('object_text'),
    wouldDo: text('would_do'),
    reason: text('reason'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('inspection_deferrals_date_idx').on(table.marketplace, table.date)],
);
