CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target" text,
	"before" jsonb DEFAULT '{}'::jsonb,
	"after" jsonb DEFAULT '{}'::jsonb,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "global_thresholds" (
	"key" text PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "marketplaces" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace_id" text NOT NULL,
	"country" text NOT NULL,
	"currency" text NOT NULL,
	"timezone" text NOT NULL,
	"sync_enabled" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "products" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"name" text NOT NULL,
	"department_id" uuid,
	"owner_member_id" uuid,
	"erp_owner_code" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sessions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "skus" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"product_id" uuid NOT NULL,
	"sku" text NOT NULL,
	"asin" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store_authorizations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_alias" text NOT NULL,
	"auth_type" text NOT NULL,
	"region" text NOT NULL,
	"seller_id" text NOT NULL,
	"lingxing_sid" text,
	"encrypted_refresh_token" text NOT NULL,
	"authorized_at" timestamp with time zone,
	"expires_at" timestamp with time zone,
	"status" text DEFAULT 'active' NOT NULL,
	"server_ip" text,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "store_routes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"label" text NOT NULL,
	"ip" text NOT NULL,
	"api_base" text NOT NULL,
	"status" text DEFAULT 'inactive' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_campaign_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"campaign_name" text,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source_task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_entities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"entity_type" text NOT NULL,
	"amazon_id" text NOT NULL,
	"parent_id" text,
	"name" text,
	"status" text,
	"daily_budget" numeric(18, 4),
	"bidding_strategy" text,
	"default_bid" numeric(18, 4),
	"bid" numeric(18, 4),
	"match_type" text,
	"placement_top" integer,
	"placement_ros" integer,
	"placement_pp" integer,
	"asin" text,
	"sku" text,
	"ad_type" text DEFAULT 'SP' NOT NULL,
	"is_missing" boolean DEFAULT false NOT NULL,
	"missing_at" timestamp with time zone,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL,
	"raw_json" jsonb DEFAULT '{}'::jsonb
);
--> statement-breakpoint
CREATE TABLE "ads_group_asin_map" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"asin" text NOT NULL,
	"sku" text,
	"last_seen_date" date NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_non_sp_sku_cost_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"asin" text,
	"sku" text NOT NULL,
	"ad_type" text NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source" text DEFAULT 'ads_api' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_placement_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"placement" text NOT NULL,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source_task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_product_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"asin" text NOT NULL,
	"sku" text,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source_task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_report_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"report_type" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"report_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"storage_path" text,
	"row_count" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_retry_at" timestamp with time zone,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_search_term_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"campaign_name" text,
	"ad_group_id" text NOT NULL,
	"ad_group_name" text,
	"target_id" text NOT NULL,
	"target_text" text,
	"match_type" text,
	"search_term" text NOT NULL,
	"is_asin_traffic" boolean DEFAULT false NOT NULL,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source_task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "ads_sync_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"worker" text NOT NULL,
	"action" text NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone,
	"report_count" integer DEFAULT 0 NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"success" boolean DEFAULT false NOT NULL,
	"error" text
);
--> statement-breakpoint
CREATE TABLE "ads_target_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"target_id" text NOT NULL,
	"target_text" text,
	"match_type" text,
	"impressions" bigint DEFAULT 0 NOT NULL,
	"clicks" bigint DEFAULT 0 NOT NULL,
	"spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"source_task_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "erp_total_orders_daily" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"asin" text,
	"sku" text,
	"msku" text,
	"total_orders" numeric(18, 4) DEFAULT '0' NOT NULL,
	"total_units" numeric(18, 4) DEFAULT '0' NOT NULL,
	"total_sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"allocated" boolean DEFAULT false NOT NULL,
	"currency" text NOT NULL,
	"source" text DEFAULT 'lingxing' NOT NULL,
	"synced_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_battle_results" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kb_id" uuid NOT NULL,
	"week" date NOT NULL,
	"keyword" text NOT NULL,
	"traffic" bigint,
	"own_rank_this_week" integer,
	"own_rank_last_week" integer,
	"rank_change" integer,
	"competitor_ranks" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"top10_competitor_count" integer DEFAULT 0 NOT NULL,
	"clicks_30d" bigint DEFAULT 0 NOT NULL,
	"spend_30d" numeric(18, 4) DEFAULT '0' NOT NULL,
	"orders_30d" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sales_30d" numeric(18, 4) DEFAULT '0' NOT NULL,
	"tags" text[] DEFAULT '{}'::text[] NOT NULL,
	"trend" text,
	"rule_judgment" text,
	"ai_suggestion" text,
	"ai_modified" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_gross_profit" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"parent_asin" text,
	"price" numeric(18, 4) NOT NULL,
	"purchase_cost" numeric(18, 4) NOT NULL,
	"first_leg_freight" numeric(18, 4) NOT NULL,
	"fba_fee" numeric(18, 4) NOT NULL,
	"commission" numeric(18, 4) NOT NULL,
	"gross_profit" numeric(18, 4) NOT NULL,
	"total_orders_30d" numeric(18, 4),
	"source" text DEFAULT 'manual' NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_by" text
);
--> statement-breakpoint
CREATE TABLE "kb_knowledge_bases" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"name" text NOT NULL,
	"own_asins" text[] DEFAULT '{}'::text[] NOT NULL,
	"primary_asins" text[] DEFAULT '{}'::text[] NOT NULL,
	"competitor_asins" text[] DEFAULT '{}'::text[] NOT NULL,
	"threshold_overrides" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"manual_core_words" text[] DEFAULT '{}'::text[] NOT NULL,
	"allowlist" text[] DEFAULT '{}'::text[] NOT NULL,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_reverse_snapshots" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"kb_id" uuid NOT NULL,
	"asin" text NOT NULL,
	"source" text NOT NULL,
	"week" date NOT NULL,
	"keyword" text NOT NULL,
	"organic_rank" integer,
	"ad_rank" integer,
	"total_traffic" bigint,
	"organic_traffic" bigint,
	"ad_traffic" bigint,
	"traffic_ratio" numeric(10, 4),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_tacos" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"kb_id" uuid NOT NULL,
	"week" date,
	"asin" text,
	"sku" text,
	"sp_spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sb_spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"sd_spend" numeric(18, 4) DEFAULT '0' NOT NULL,
	"ad_spend_total" numeric(18, 4) DEFAULT '0' NOT NULL,
	"total_sales" numeric(18, 4) DEFAULT '0' NOT NULL,
	"tacos" numeric(18, 6),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kb_weekly_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"kb_id" uuid NOT NULL,
	"week" date NOT NULL,
	"reverse_asin_count" integer DEFAULT 0 NOT NULL,
	"credits_per_asin" integer DEFAULT 0 NOT NULL,
	"reused" boolean DEFAULT false NOT NULL,
	"success" boolean DEFAULT false NOT NULL,
	"error" text,
	"started_at" timestamp with time zone NOT NULL,
	"finished_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "change_orders" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"type" text NOT NULL,
	"asin" text NOT NULL,
	"scope" text NOT NULL,
	"value" text NOT NULL,
	"action" text NOT NULL,
	"object_level" text NOT NULL,
	"execution_objects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"current_value" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"proposed_value" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"evidence" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"ai_reason" text,
	"relevance" text,
	"relevance_source" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" timestamp with time zone,
	"handler" text,
	"handled_at" timestamp with time zone,
	"execution_record" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"round" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "execution_logs" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"change_order_id" uuid NOT NULL,
	"phase" text NOT NULL,
	"action" text NOT NULL,
	"objects" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"request_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"response_payload" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"success" boolean DEFAULT false NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "inspection_deferrals" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"object_type" text NOT NULL,
	"object_id" text NOT NULL,
	"object_text" text,
	"would_do" text,
	"reason" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "negative_keyword_library" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"keyword" text NOT NULL,
	"match_type" text NOT NULL,
	"level" text NOT NULL,
	"reason" text,
	"change_order_id" uuid,
	"approved_by" text,
	"approved_at" timestamp with time zone,
	"execution_status" text DEFAULT 'queued' NOT NULL
);
--> statement-breakpoint
CREATE TABLE "product_understanding" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"listing_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"auto_summary" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"manual_note" text,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "setting_snapshots" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"tenant_id" uuid NOT NULL,
	"store_authorization_id" uuid NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"object_type" text NOT NULL,
	"object_id" text NOT NULL,
	"settings_json" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "diagnosis_artifacts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"module" text NOT NULL,
	"json_path" text,
	"generated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "diagnosis_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"asin" text NOT NULL,
	"marketplace" text NOT NULL,
	"report_path" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voc_annotations" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"task_id" uuid NOT NULL,
	"review_id" text NOT NULL,
	"dimensions" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voc_journey" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"task_id" uuid NOT NULL,
	"personas" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"jtbd" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"emotion_points" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"stages" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"product_actions" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"visual_actions" jsonb DEFAULT '{}'::jsonb NOT NULL
);
--> statement-breakpoint
CREATE TABLE "voc_reviews" (
	"id" bigserial PRIMARY KEY NOT NULL,
	"task_id" uuid NOT NULL,
	"review_id" text NOT NULL,
	"rating" integer,
	"review_date" date,
	"source_asin" text,
	"title" text,
	"body" text
);
--> statement-breakpoint
CREATE TABLE "voc_tasks" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"asins" text[] DEFAULT '{}'::text[] NOT NULL,
	"marketplace" text NOT NULL,
	"target_count" integer NOT NULL,
	"review_scope" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"annotated_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"report_path" text,
	"collect_started_at" timestamp with time zone,
	"last_probe_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "audit_logs_tenant_created_idx" ON "audit_logs" USING btree ("tenant_id","created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "marketplaces_uq" ON "marketplaces" USING btree ("store_authorization_id","marketplace_id");--> statement-breakpoint
CREATE INDEX "products_tenant_idx" ON "products" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "sessions_token_hash_uq" ON "sessions" USING btree ("token_hash");--> statement-breakpoint
CREATE INDEX "sessions_user_idx" ON "sessions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "sessions_expires_idx" ON "sessions" USING btree ("expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "skus_product_sku_uq" ON "skus" USING btree ("product_id","sku");--> statement-breakpoint
CREATE INDEX "skus_asin_idx" ON "skus" USING btree ("asin");--> statement-breakpoint
CREATE UNIQUE INDEX "store_auth_uq" ON "store_authorizations" USING btree ("tenant_id","auth_type","seller_id","region");--> statement-breakpoint
CREATE INDEX "store_auth_tenant_idx" ON "store_authorizations" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "store_routes_label_uq" ON "store_routes" USING btree ("label");--> statement-breakpoint
CREATE UNIQUE INDEX "store_routes_api_base_uq" ON "store_routes" USING btree ("api_base");--> statement-breakpoint
CREATE UNIQUE INDEX "users_username_uq" ON "users" USING btree ("username");--> statement-breakpoint
CREATE INDEX "users_tenant_idx" ON "users" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_campaign_daily_uq" ON "ads_campaign_daily" USING btree ("store_authorization_id","marketplace","date","campaign_id");--> statement-breakpoint
CREATE INDEX "ads_campaign_daily_date_idx" ON "ads_campaign_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_entities_uq" ON "ads_entities" USING btree ("store_authorization_id","marketplace","entity_type","amazon_id");--> statement-breakpoint
CREATE INDEX "ads_entities_status_idx" ON "ads_entities" USING btree ("status");--> statement-breakpoint
CREATE INDEX "ads_entities_synced_idx" ON "ads_entities" USING btree ("synced_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_group_asin_map_uq" ON "ads_group_asin_map" USING btree ("store_authorization_id","marketplace","campaign_id","ad_group_id","asin","sku");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_non_sp_sku_cost_daily_uq" ON "ads_non_sp_sku_cost_daily" USING btree ("store_authorization_id","marketplace","date","sku","ad_type");--> statement-breakpoint
CREATE INDEX "ads_non_sp_sku_cost_daily_date_idx" ON "ads_non_sp_sku_cost_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_placement_daily_uq" ON "ads_placement_daily" USING btree ("store_authorization_id","marketplace","date","campaign_id","placement");--> statement-breakpoint
CREATE INDEX "ads_placement_daily_date_idx" ON "ads_placement_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_product_daily_uq" ON "ads_product_daily" USING btree ("store_authorization_id","marketplace","date","campaign_id","ad_group_id","asin","sku");--> statement-breakpoint
CREATE INDEX "ads_product_daily_date_idx" ON "ads_product_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE INDEX "ads_product_daily_asin_idx" ON "ads_product_daily" USING btree ("asin");--> statement-breakpoint
CREATE INDEX "ads_report_tasks_lookup_idx" ON "ads_report_tasks" USING btree ("store_authorization_id","marketplace","report_type","start_date");--> statement-breakpoint
CREATE INDEX "ads_report_tasks_retry_idx" ON "ads_report_tasks" USING btree ("status","next_retry_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_search_term_daily_uq" ON "ads_search_term_daily" USING btree ("store_authorization_id","marketplace","date","campaign_id","ad_group_id","target_id","search_term","match_type");--> statement-breakpoint
CREATE INDEX "ads_search_term_daily_date_idx" ON "ads_search_term_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE INDEX "ads_search_term_daily_term_idx" ON "ads_search_term_daily" USING btree ("search_term");--> statement-breakpoint
CREATE INDEX "ads_search_term_daily_campaign_idx" ON "ads_search_term_daily" USING btree ("campaign_id");--> statement-breakpoint
CREATE INDEX "ads_search_term_daily_group_idx" ON "ads_search_term_daily" USING btree ("ad_group_id");--> statement-breakpoint
CREATE INDEX "ads_sync_logs_store_idx" ON "ads_sync_logs" USING btree ("store_authorization_id","started_at");--> statement-breakpoint
CREATE UNIQUE INDEX "ads_target_daily_uq" ON "ads_target_daily" USING btree ("store_authorization_id","marketplace","date","ad_group_id","target_id","match_type");--> statement-breakpoint
CREATE INDEX "ads_target_daily_date_idx" ON "ads_target_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "erp_total_orders_daily_uq" ON "erp_total_orders_daily" USING btree ("store_authorization_id","marketplace","date","sku","asin");--> statement-breakpoint
CREATE INDEX "erp_total_orders_daily_date_idx" ON "erp_total_orders_daily" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "kb_battle_results_uq" ON "kb_battle_results" USING btree ("kb_id","week","keyword");--> statement-breakpoint
CREATE INDEX "kb_battle_results_week_idx" ON "kb_battle_results" USING btree ("kb_id","week");--> statement-breakpoint
CREATE UNIQUE INDEX "kb_gross_profit_uq" ON "kb_gross_profit" USING btree ("store_authorization_id","marketplace","asin");--> statement-breakpoint
CREATE INDEX "kb_knowledge_bases_tenant_idx" ON "kb_knowledge_bases" USING btree ("tenant_id");--> statement-breakpoint
CREATE UNIQUE INDEX "kb_reverse_snapshots_uq" ON "kb_reverse_snapshots" USING btree ("kb_id","asin","keyword","week");--> statement-breakpoint
CREATE INDEX "kb_reverse_snapshots_week_idx" ON "kb_reverse_snapshots" USING btree ("kb_id","week");--> statement-breakpoint
CREATE UNIQUE INDEX "kb_tacos_uq" ON "kb_tacos" USING btree ("kb_id","week","asin","sku");--> statement-breakpoint
CREATE INDEX "kb_tacos_week_idx" ON "kb_tacos" USING btree ("kb_id","week");--> statement-breakpoint
CREATE INDEX "kb_weekly_logs_kb_week_idx" ON "kb_weekly_logs" USING btree ("kb_id","week");--> statement-breakpoint
CREATE UNIQUE INDEX "change_orders_uq" ON "change_orders" USING btree ("store_authorization_id","marketplace","type","asin","scope","value","round");--> statement-breakpoint
CREATE INDEX "change_orders_status_idx" ON "change_orders" USING btree ("status","type","marketplace");--> statement-breakpoint
CREATE INDEX "change_orders_asin_round_idx" ON "change_orders" USING btree ("asin","type","round");--> statement-breakpoint
CREATE INDEX "change_orders_expires_idx" ON "change_orders" USING btree ("expires_at");--> statement-breakpoint
CREATE INDEX "execution_logs_order_idx" ON "execution_logs" USING btree ("change_order_id","created_at");--> statement-breakpoint
CREATE INDEX "execution_logs_success_idx" ON "execution_logs" USING btree ("success","created_at");--> statement-breakpoint
CREATE INDEX "inspection_deferrals_date_idx" ON "inspection_deferrals" USING btree ("marketplace","date");--> statement-breakpoint
CREATE UNIQUE INDEX "negative_keyword_library_uq" ON "negative_keyword_library" USING btree ("store_authorization_id","marketplace","asin","keyword","match_type");--> statement-breakpoint
CREATE UNIQUE INDEX "product_understanding_uq" ON "product_understanding" USING btree ("store_authorization_id","marketplace","asin");--> statement-breakpoint
CREATE UNIQUE INDEX "setting_snapshots_uq" ON "setting_snapshots" USING btree ("store_authorization_id","marketplace","date","object_type","object_id");--> statement-breakpoint
CREATE INDEX "diagnosis_artifacts_task_idx" ON "diagnosis_artifacts" USING btree ("task_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voc_annotations_uq" ON "voc_annotations" USING btree ("task_id","review_id");--> statement-breakpoint
CREATE UNIQUE INDEX "voc_reviews_uq" ON "voc_reviews" USING btree ("task_id","review_id");