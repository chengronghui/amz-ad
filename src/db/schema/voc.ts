import { sql } from 'drizzle-orm';
import {
  bigserial,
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

export const vocTasks = pgTable('voc_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull(),
  asins: text('asins').array().notNull().default(sql`'{}'::text[]`),
  marketplace: text('marketplace').notNull(),
  targetCount: integer('target_count').notNull(),
  reviewScope: text('review_scope').notNull(),
  status: text('status').notNull().default('queued'),
  annotatedCount: integer('annotated_count').default(0).notNull(),
  error: text('error'),
  reportPath: text('report_path'),
  collectStartedAt: timestamp('collect_started_at', { withTimezone: true }),
  lastProbeAt: timestamp('last_probe_at', { withTimezone: true }),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const vocReviews = pgTable(
  'voc_reviews',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    taskId: uuid('task_id').notNull(),
    reviewId: text('review_id').notNull(),
    rating: integer('rating'),
    reviewDate: date('review_date'),
    sourceAsin: text('source_asin'),
    title: text('title'),
    body: text('body'),
  },
  (table) => [uniqueIndex('voc_reviews_uq').on(table.taskId, table.reviewId)],
);

export const vocAnnotations = pgTable(
  'voc_annotations',
  {
    id: bigserial('id', { mode: 'number' }).primaryKey(),
    taskId: uuid('task_id').notNull(),
    reviewId: text('review_id').notNull(),
    dimensions: jsonb('dimensions').notNull().default(sql`'{}'::jsonb`),
  },
  (table) => [uniqueIndex('voc_annotations_uq').on(table.taskId, table.reviewId)],
);

export const vocJourney = pgTable('voc_journey', {
  id: uuid('id').primaryKey().defaultRandom(),
  taskId: uuid('task_id').notNull(),
  personas: jsonb('personas').notNull().default(sql`'[]'::jsonb`),
  jtbd: jsonb('jtbd').notNull().default(sql`'[]'::jsonb`),
  emotionPoints: jsonb('emotion_points').notNull().default(sql`'[]'::jsonb`),
  stages: jsonb('stages').notNull().default(sql`'[]'::jsonb`),
  productActions: jsonb('product_actions').notNull().default(sql`'{}'::jsonb`),
  visualActions: jsonb('visual_actions').notNull().default(sql`'{}'::jsonb`),
});

export const diagnosisTasks = pgTable('diagnosis_tasks', {
  id: uuid('id').primaryKey().defaultRandom(),
  tenantId: uuid('tenant_id').notNull(),
  asin: text('asin').notNull(),
  marketplace: text('marketplace').notNull(),
  reportPath: text('report_path'),
  status: text('status').notNull().default('pending'),
  error: text('error'),
  createdAt: timestamp('created_at', { withTimezone: true }).defaultNow().notNull(),
});

export const diagnosisArtifacts = pgTable(
  'diagnosis_artifacts',
  {
    id: uuid('id').primaryKey().defaultRandom(),
    taskId: uuid('task_id').notNull(),
    module: text('module').notNull(),
    jsonPath: text('json_path'),
    generatedAt: timestamp('generated_at', { withTimezone: true }).defaultNow().notNull(),
  },
  (table) => [index('diagnosis_artifacts_task_idx').on(table.taskId)],
);
