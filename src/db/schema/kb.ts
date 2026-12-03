import { sql } from 'drizzle-orm';
import {
  bigint,
  bigserial,
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core';

const money = (name: string) => numeric(name, { precision: 18, scale: 4 });

export const kbKnowledgeBases = pgTable(
  'kb_knowledge_bases',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    name: text('name').notNull(),
    ownAsins: text('own_asins').array().notNull().default(sql`'{}'::text[]`),
    primaryAsins: text('primary_asins').array().notNull().default(sql`'{}'::text[]`),
    competitorAsins: text('competitor_asins').array().notNull().default(sql`'{}'::text[]`),
    thresholdOverrides: jsonb('threshold_overrides').notNull().default(sql`'{}'::jsonb`),
    manualCoreWords: text('manual_core_words').array().notNull().default(sql`'{}'::text[]`),
    allowlist: text('allowlist').array().notNull().default(sql`'{}'::text[]`),
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('kb_knowledge_bases_tenant_idx').on(table.tenantId)],
);

export const kbReverseSnapshots = pgTable(
  'kb_reverse_snapshots',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    kbId: uuid('kb_id').notNull(),
    asin: text('asin').notNull(),
    source: text('source').notNull(),
    week: date('week').notNull(),
    keyword: text('keyword').notNull(),
    organicRank: integer('organic_rank'),
    adRank: integer('ad_rank'),
    totalTraffic: bigint('total_traffic', { mode: 'number' }),
    organicTraffic: bigint('organic_traffic', { mode: 'number' }),
    adTraffic: bigint('ad_traffic', { mode: 'number' }),
    trafficRatio: numeric('traffic_ratio', { precision: 10, scale: 4 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('kb_reverse_snapshots_uq').on(table.kbId, table.asin, table.keyword, table.week),
    index('kb_reverse_snapshots_week_idx').on(table.kbId, table.week),
  ],
);

export const kbBattleResults = pgTable(
  'kb_battle_results',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    kbId: uuid('kb_id').notNull(),
    week: date('week').notNull(),
    keyword: text('keyword').notNull(),
    traffic: bigint('traffic', { mode: 'number' }),
    ownRankThisWeek: integer('own_rank_this_week'),
    ownRankLastWeek: integer('own_rank_last_week'),
    rankChange: integer('rank_change'),
    competitorRanks: jsonb('competitor_ranks').notNull().default(sql`'{}'::jsonb`),
    top10CompetitorCount: integer('top10_competitor_count').default(0).notNull(),
    clicks30d: bigint('clicks_30d', { mode: 'number' }).default(0).notNull(),
    spend30d: money('spend_30d').default('0').notNull(),
    orders30d: money('orders_30d').default('0').notNull(),
    sales30d: money('sales_30d').default('0').notNull(),
    tags: text('tags').array().notNull().default(sql`'{}'::text[]`),
    trend: text('trend'),
    ruleJudgment: text('rule_judgment'),
    aiSuggestion: text('ai_suggestion'),
    aiModified: boolean('ai_modified').default(false).notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('kb_battle_results_uq').on(table.kbId, table.week, table.keyword),
    index('kb_battle_results_week_idx').on(table.kbId, table.week),
  ],
);

export const kbGrossProfit = pgTable(
  'kb_gross_profit',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    asin: text('asin').notNull(),
    parentAsin: text('parent_asin'),
    price: money('price').notNull(),
    purchaseCost: money('purchase_cost').notNull(),
    firstLegFreight: money('first_leg_freight').notNull(),
    fbaFee: money('fba_fee').notNull(),
    commission: money('commission').notNull(),
    grossProfit: money('gross_profit').notNull(),
    totalOrders30d: money('total_orders_30d'),
    source: text('source').notNull().default('manual'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).defaultNow().notNull(),
    updatedBy: text('updated_by'),
  },
  (table) => [uniqueIndex('kb_gross_profit_uq').on(table.storeAuthorizationId, table.marketplace, table.asin)],
);

export const kbTacos = pgTable(
  'kb_tacos',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    tenantId: uuid('tenant_id').notNull(),
    storeAuthorizationId: uuid('store_authorization_id').notNull(),
    marketplace: text('marketplace').notNull(),
    kbId: uuid('kb_id').notNull(),
    week: date('week'),
    asin: text('asin'),
    sku: text('sku'),
    spSpend: money('sp_spend').default('0').notNull(),
    sbSpend: money('sb_spend').default('0').notNull(),
    sdSpend: money('sd_spend').default('0').notNull(),
    adSpendTotal: money('ad_spend_total').default('0').notNull(),
    totalSales: money('total_sales').default('0').notNull(),
    tacos: numeric('tacos', { precision: 18, scale: 6 }),
    createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('kb_tacos_uq').on(table.kbId, table.week, table.asin, table.sku),
    index('kb_tacos_week_idx').on(table.kbId, table.week),
  ],
);

export const kbWeeklyLogs = pgTable(
  'kb_weekly_logs',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    kbId: uuid('kb_id').notNull(),
    week: date('week').notNull(),
    reverseAsinCount: integer('reverse_asin_count').default(0).notNull(),
    creditsPerAsin: integer('credits_per_asin').default(0).notNull(),
    reused: boolean('reused').default(false).notNull(),
    success: boolean('success').default(false).notNull(),
    error: text('error'),
    startedAt: timestamp('started_at', { withTimezone: true }).notNull(),
    finishedAt: timestamp('finished_at', { withTimezone: true }),
  },
  (table) => [index('kb_weekly_logs_kb_week_idx').on(table.kbId, table.week)],
);
