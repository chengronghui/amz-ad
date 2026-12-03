CREATE TABLE "audit_logs" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"actor" text NOT NULL,
	"action" text NOT NULL,
	"target" text,
	"before" TEXT DEFAULT '{}',
	"after" TEXT DEFAULT '{}',
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "global_thresholds" (
	"key" text PRIMARY KEY NOT NULL,
	"value" TEXT NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_by" text
);

CREATE TABLE "marketplaces" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace_id" text NOT NULL,
	"country" text NOT NULL,
	"currency" text NOT NULL,
	"timezone" text NOT NULL,
	"sync_enabled" INTEGER DEFAULT false NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "products" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"name" text NOT NULL,
	"department_id" TEXT,
	"owner_member_id" TEXT,
	"erp_owner_code" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "sessions" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"user_id" TEXT NOT NULL,
	"token_hash" text NOT NULL,
	"expires_at" TEXT NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "skus" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"product_id" TEXT NOT NULL,
	"sku" text NOT NULL,
	"asin" text NOT NULL
);

CREATE TABLE "store_authorizations" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_alias" text NOT NULL,
	"auth_type" text NOT NULL,
	"region" text NOT NULL,
	"seller_id" text NOT NULL,
	"lingxing_sid" text,
	"encrypted_refresh_token" text NOT NULL,
	"authorized_at" TEXT,
	"expires_at" TEXT,
	"status" text DEFAULT 'active' NOT NULL,
	"server_ip" text,
	"created_by" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "store_routes" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"label" text NOT NULL,
	"ip" text NOT NULL,
	"api_base" text NOT NULL,
	"status" text DEFAULT 'inactive' NOT NULL,
	"notes" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "tenants" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "users" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"username" text NOT NULL,
	"password_hash" text NOT NULL,
	"display_name" text NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_campaign_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"campaign_name" text,
	"impressions" INTEGER DEFAULT 0 NOT NULL,
	"clicks" INTEGER DEFAULT 0 NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"orders" REAL DEFAULT '0' NOT NULL,
	"sales" REAL DEFAULT '0' NOT NULL,
	"source_task_id" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_entities" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"entity_type" text NOT NULL,
	"amazon_id" text NOT NULL,
	"parent_id" text,
	"name" text,
	"status" text,
	"daily_budget" REAL,
	"bidding_strategy" text,
	"default_bid" REAL,
	"bid" REAL,
	"match_type" text,
	"placement_top" integer,
	"placement_ros" integer,
	"placement_pp" integer,
	"asin" text,
	"sku" text,
	"ad_type" text DEFAULT 'SP' NOT NULL,
	"is_missing" INTEGER DEFAULT false NOT NULL,
	"missing_at" TEXT,
	"synced_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"raw_json" TEXT DEFAULT '{}'
);

CREATE TABLE "ads_group_asin_map" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"asin" text NOT NULL,
	"sku" text,
	"last_seen_date" date NOT NULL
);

CREATE TABLE "ads_non_sp_sku_cost_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"asin" text,
	"sku" text NOT NULL,
	"ad_type" text NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"source" text DEFAULT 'ads_api' NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_placement_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"placement" text NOT NULL,
	"impressions" INTEGER DEFAULT 0 NOT NULL,
	"clicks" INTEGER DEFAULT 0 NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"orders" REAL DEFAULT '0' NOT NULL,
	"sales" REAL DEFAULT '0' NOT NULL,
	"source_task_id" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_product_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"asin" text NOT NULL,
	"sku" text,
	"impressions" INTEGER DEFAULT 0 NOT NULL,
	"clicks" INTEGER DEFAULT 0 NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"orders" REAL DEFAULT '0' NOT NULL,
	"sales" REAL DEFAULT '0' NOT NULL,
	"source_task_id" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_report_tasks" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"report_type" text NOT NULL,
	"start_date" date NOT NULL,
	"end_date" date NOT NULL,
	"report_id" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"storage_path" text,
	"row_count" integer DEFAULT 0 NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_retry_at" TEXT,
	"error" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_search_term_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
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
	"is_asin_traffic" INTEGER DEFAULT false NOT NULL,
	"impressions" INTEGER DEFAULT 0 NOT NULL,
	"clicks" INTEGER DEFAULT 0 NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"orders" REAL DEFAULT '0' NOT NULL,
	"sales" REAL DEFAULT '0' NOT NULL,
	"source_task_id" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "ads_sync_logs" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"worker" text NOT NULL,
	"action" text NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"started_at" TEXT NOT NULL,
	"finished_at" TEXT,
	"report_count" integer DEFAULT 0 NOT NULL,
	"row_count" integer DEFAULT 0 NOT NULL,
	"success" INTEGER DEFAULT false NOT NULL,
	"error" text
);

CREATE TABLE "ads_target_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"ad_group_id" text NOT NULL,
	"target_id" text NOT NULL,
	"target_text" text,
	"match_type" text,
	"impressions" INTEGER DEFAULT 0 NOT NULL,
	"clicks" INTEGER DEFAULT 0 NOT NULL,
	"spend" REAL DEFAULT '0' NOT NULL,
	"orders" REAL DEFAULT '0' NOT NULL,
	"sales" REAL DEFAULT '0' NOT NULL,
	"source_task_id" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "erp_total_orders_daily" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"asin" text,
	"sku" text,
	"msku" text,
	"total_orders" REAL DEFAULT '0' NOT NULL,
	"total_units" REAL DEFAULT '0' NOT NULL,
	"total_sales" REAL DEFAULT '0' NOT NULL,
	"allocated" INTEGER DEFAULT false NOT NULL,
	"currency" text NOT NULL,
	"source" text DEFAULT 'lingxing' NOT NULL,
	"synced_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "kb_battle_results" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"kb_id" TEXT NOT NULL,
	"week" date NOT NULL,
	"keyword" text NOT NULL,
	"traffic" INTEGER,
	"own_rank_this_week" integer,
	"own_rank_last_week" integer,
	"rank_change" integer,
	"competitor_ranks" TEXT DEFAULT '{}' NOT NULL,
	"top10_competitor_count" integer DEFAULT 0 NOT NULL,
	"clicks_30d" INTEGER DEFAULT 0 NOT NULL,
	"spend_30d" REAL DEFAULT '0' NOT NULL,
	"orders_30d" REAL DEFAULT '0' NOT NULL,
	"sales_30d" REAL DEFAULT '0' NOT NULL,
	"tags" TEXT DEFAULT '{}' NOT NULL,
	"trend" text,
	"rule_judgment" text,
	"ai_suggestion" text,
	"ai_modified" INTEGER DEFAULT false NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "kb_gross_profit" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"parent_asin" text,
	"price" REAL NOT NULL,
	"purchase_cost" REAL NOT NULL,
	"first_leg_freight" REAL NOT NULL,
	"fba_fee" REAL NOT NULL,
	"commission" REAL NOT NULL,
	"gross_profit" REAL NOT NULL,
	"total_orders_30d" REAL,
	"source" text DEFAULT 'manual' NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_by" text
);

CREATE TABLE "kb_knowledge_bases" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"name" text NOT NULL,
	"own_asins" TEXT DEFAULT '{}' NOT NULL,
	"primary_asins" TEXT DEFAULT '{}' NOT NULL,
	"competitor_asins" TEXT DEFAULT '{}' NOT NULL,
	"threshold_overrides" TEXT DEFAULT '{}' NOT NULL,
	"manual_core_words" TEXT DEFAULT '{}' NOT NULL,
	"allowlist" TEXT DEFAULT '{}' NOT NULL,
	"created_by" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "kb_reverse_snapshots" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"kb_id" TEXT NOT NULL,
	"asin" text NOT NULL,
	"source" text NOT NULL,
	"week" date NOT NULL,
	"keyword" text NOT NULL,
	"organic_rank" integer,
	"ad_rank" integer,
	"total_traffic" INTEGER,
	"organic_traffic" INTEGER,
	"ad_traffic" INTEGER,
	"traffic_ratio" REAL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "kb_tacos" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"kb_id" TEXT NOT NULL,
	"week" date,
	"asin" text,
	"sku" text,
	"sp_spend" REAL DEFAULT '0' NOT NULL,
	"sb_spend" REAL DEFAULT '0' NOT NULL,
	"sd_spend" REAL DEFAULT '0' NOT NULL,
	"ad_spend_total" REAL DEFAULT '0' NOT NULL,
	"total_sales" REAL DEFAULT '0' NOT NULL,
	"tacos" REAL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "kb_weekly_logs" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"kb_id" TEXT NOT NULL,
	"week" date NOT NULL,
	"reverse_asin_count" integer DEFAULT 0 NOT NULL,
	"credits_per_asin" integer DEFAULT 0 NOT NULL,
	"reused" INTEGER DEFAULT false NOT NULL,
	"success" INTEGER DEFAULT false NOT NULL,
	"error" text,
	"started_at" TEXT NOT NULL,
	"finished_at" TEXT
);

CREATE TABLE "change_orders" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"type" text NOT NULL,
	"asin" text NOT NULL,
	"scope" text NOT NULL,
	"value" text NOT NULL,
	"action" text NOT NULL,
	"object_level" text NOT NULL,
	"execution_objects" TEXT DEFAULT '[]' NOT NULL,
	"current_value" TEXT DEFAULT '{}' NOT NULL,
	"proposed_value" TEXT DEFAULT '{}' NOT NULL,
	"evidence" TEXT DEFAULT '{}' NOT NULL,
	"ai_reason" text,
	"relevance" text,
	"relevance_source" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"expires_at" TEXT,
	"handler" text,
	"handled_at" TEXT,
	"execution_record" TEXT DEFAULT '{}' NOT NULL,
	"round" integer DEFAULT 1 NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL,
	"updated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "execution_logs" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"change_order_id" TEXT NOT NULL,
	"phase" text NOT NULL,
	"action" text NOT NULL,
	"objects" TEXT DEFAULT '[]' NOT NULL,
	"request_payload" TEXT DEFAULT '{}' NOT NULL,
	"response_payload" TEXT DEFAULT '{}' NOT NULL,
	"success" INTEGER DEFAULT false NOT NULL,
	"error" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "inspection_deferrals" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"campaign_id" text NOT NULL,
	"object_type" text NOT NULL,
	"object_id" text NOT NULL,
	"object_text" text,
	"would_do" text,
	"reason" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "negative_keyword_library" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"keyword" text NOT NULL,
	"match_type" text NOT NULL,
	"level" text NOT NULL,
	"reason" text,
	"change_order_id" TEXT,
	"approved_by" text,
	"approved_at" TEXT,
	"execution_status" text DEFAULT 'queued' NOT NULL
);

CREATE TABLE "product_understanding" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"asin" text NOT NULL,
	"listing_json" TEXT DEFAULT '{}' NOT NULL,
	"auto_summary" TEXT DEFAULT '{}' NOT NULL,
	"manual_note" text,
	"generated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "setting_snapshots" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"tenant_id" TEXT NOT NULL,
	"store_authorization_id" TEXT NOT NULL,
	"marketplace" text NOT NULL,
	"date" date NOT NULL,
	"object_type" text NOT NULL,
	"object_id" text NOT NULL,
	"settings_json" TEXT DEFAULT '{}' NOT NULL,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "diagnosis_artifacts" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"task_id" TEXT NOT NULL,
	"module" text NOT NULL,
	"json_path" text,
	"generated_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "diagnosis_tasks" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"asin" text NOT NULL,
	"marketplace" text NOT NULL,
	"report_path" text,
	"status" text DEFAULT 'pending' NOT NULL,
	"error" text,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE TABLE "voc_annotations" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"task_id" TEXT NOT NULL,
	"review_id" text NOT NULL,
	"dimensions" TEXT DEFAULT '{}' NOT NULL
);

CREATE TABLE "voc_journey" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"task_id" TEXT NOT NULL,
	"personas" TEXT DEFAULT '[]' NOT NULL,
	"jtbd" TEXT DEFAULT '[]' NOT NULL,
	"emotion_points" TEXT DEFAULT '[]' NOT NULL,
	"stages" TEXT DEFAULT '[]' NOT NULL,
	"product_actions" TEXT DEFAULT '{}' NOT NULL,
	"visual_actions" TEXT DEFAULT '{}' NOT NULL
);

CREATE TABLE "voc_reviews" (
	"id" INTEGER PRIMARY KEY AUTOINCREMENT,
	"task_id" TEXT NOT NULL,
	"review_id" text NOT NULL,
	"rating" integer,
	"review_date" date,
	"source_asin" text,
	"title" text,
	"body" text
);

CREATE TABLE "voc_tasks" (
	"id" TEXT PRIMARY KEY NOT NULL,
	"tenant_id" TEXT NOT NULL,
	"asins" TEXT DEFAULT '{}' NOT NULL,
	"marketplace" text NOT NULL,
	"target_count" integer NOT NULL,
	"review_scope" text NOT NULL,
	"status" text DEFAULT 'queued' NOT NULL,
	"annotated_count" integer DEFAULT 0 NOT NULL,
	"error" text,
	"report_path" text,
	"collect_started_at" TEXT,
	"last_probe_at" TEXT,
	"created_at" TEXT DEFAULT CURRENT_TIMESTAMP NOT NULL
);

CREATE INDEX "audit_logs_tenant_created_idx" ON "audit_logs" ("tenant_id","created_at");

CREATE UNIQUE INDEX "marketplaces_uq" ON "marketplaces" ("store_authorization_id","marketplace_id");

CREATE INDEX "products_tenant_idx" ON "products" ("tenant_id");

CREATE UNIQUE INDEX "sessions_token_hash_uq" ON "sessions" ("token_hash");

CREATE INDEX "sessions_user_idx" ON "sessions" ("user_id");

CREATE INDEX "sessions_expires_idx" ON "sessions" ("expires_at");

CREATE UNIQUE INDEX "skus_product_sku_uq" ON "skus" ("product_id","sku");

CREATE INDEX "skus_asin_idx" ON "skus" ("asin");

CREATE UNIQUE INDEX "store_auth_uq" ON "store_authorizations" ("tenant_id","auth_type","seller_id","region");

CREATE INDEX "store_auth_tenant_idx" ON "store_authorizations" ("tenant_id");

CREATE UNIQUE INDEX "store_routes_label_uq" ON "store_routes" ("label");

CREATE UNIQUE INDEX "store_routes_api_base_uq" ON "store_routes" ("api_base");

CREATE UNIQUE INDEX "users_username_uq" ON "users" ("username");

CREATE INDEX "users_tenant_idx" ON "users" ("tenant_id");

CREATE UNIQUE INDEX "ads_campaign_daily_uq" ON "ads_campaign_daily" ("store_authorization_id","marketplace","date","campaign_id");

CREATE INDEX "ads_campaign_daily_date_idx" ON "ads_campaign_daily" ("marketplace","date");

CREATE UNIQUE INDEX "ads_entities_uq" ON "ads_entities" ("store_authorization_id","marketplace","entity_type","amazon_id");

CREATE INDEX "ads_entities_status_idx" ON "ads_entities" ("status");

CREATE INDEX "ads_entities_synced_idx" ON "ads_entities" ("synced_at");

CREATE UNIQUE INDEX "ads_group_asin_map_uq" ON "ads_group_asin_map" ("store_authorization_id","marketplace","campaign_id","ad_group_id","asin","sku");

CREATE UNIQUE INDEX "ads_non_sp_sku_cost_daily_uq" ON "ads_non_sp_sku_cost_daily" ("store_authorization_id","marketplace","date","sku","ad_type");

CREATE INDEX "ads_non_sp_sku_cost_daily_date_idx" ON "ads_non_sp_sku_cost_daily" ("marketplace","date");

CREATE UNIQUE INDEX "ads_placement_daily_uq" ON "ads_placement_daily" ("store_authorization_id","marketplace","date","campaign_id","placement");

CREATE INDEX "ads_placement_daily_date_idx" ON "ads_placement_daily" ("marketplace","date");

CREATE UNIQUE INDEX "ads_product_daily_uq" ON "ads_product_daily" ("store_authorization_id","marketplace","date","campaign_id","ad_group_id","asin","sku");

CREATE INDEX "ads_product_daily_date_idx" ON "ads_product_daily" ("marketplace","date");

CREATE INDEX "ads_product_daily_asin_idx" ON "ads_product_daily" ("asin");

CREATE INDEX "ads_report_tasks_lookup_idx" ON "ads_report_tasks" ("store_authorization_id","marketplace","report_type","start_date");

CREATE INDEX "ads_report_tasks_retry_idx" ON "ads_report_tasks" ("status","next_retry_at");

CREATE UNIQUE INDEX "ads_search_term_daily_uq" ON "ads_search_term_daily" ("store_authorization_id","marketplace","date","campaign_id","ad_group_id","target_id","search_term","match_type");

CREATE INDEX "ads_search_term_daily_date_idx" ON "ads_search_term_daily" ("marketplace","date");

CREATE INDEX "ads_search_term_daily_term_idx" ON "ads_search_term_daily" ("search_term");

CREATE INDEX "ads_search_term_daily_campaign_idx" ON "ads_search_term_daily" ("campaign_id");

CREATE INDEX "ads_search_term_daily_group_idx" ON "ads_search_term_daily" ("ad_group_id");

CREATE INDEX "ads_sync_logs_store_idx" ON "ads_sync_logs" ("store_authorization_id","started_at");

CREATE UNIQUE INDEX "ads_target_daily_uq" ON "ads_target_daily" ("store_authorization_id","marketplace","date","ad_group_id","target_id","match_type");

CREATE INDEX "ads_target_daily_date_idx" ON "ads_target_daily" ("marketplace","date");

CREATE UNIQUE INDEX "erp_total_orders_daily_uq" ON "erp_total_orders_daily" ("store_authorization_id","marketplace","date","sku","asin");

CREATE INDEX "erp_total_orders_daily_date_idx" ON "erp_total_orders_daily" ("marketplace","date");

CREATE UNIQUE INDEX "kb_battle_results_uq" ON "kb_battle_results" ("kb_id","week","keyword");

CREATE INDEX "kb_battle_results_week_idx" ON "kb_battle_results" ("kb_id","week");

CREATE UNIQUE INDEX "kb_gross_profit_uq" ON "kb_gross_profit" ("store_authorization_id","marketplace","asin");

CREATE INDEX "kb_knowledge_bases_tenant_idx" ON "kb_knowledge_bases" ("tenant_id");

CREATE UNIQUE INDEX "kb_reverse_snapshots_uq" ON "kb_reverse_snapshots" ("kb_id","asin","keyword","week");

CREATE INDEX "kb_reverse_snapshots_week_idx" ON "kb_reverse_snapshots" ("kb_id","week");

CREATE UNIQUE INDEX "kb_tacos_uq" ON "kb_tacos" ("kb_id","week","asin","sku");

CREATE INDEX "kb_tacos_week_idx" ON "kb_tacos" ("kb_id","week");

CREATE INDEX "kb_weekly_logs_kb_week_idx" ON "kb_weekly_logs" ("kb_id","week");

CREATE UNIQUE INDEX "change_orders_uq" ON "change_orders" ("store_authorization_id","marketplace","type","asin","scope","value","round");

CREATE INDEX "change_orders_status_idx" ON "change_orders" ("status","type","marketplace");

CREATE INDEX "change_orders_asin_round_idx" ON "change_orders" ("asin","type","round");

CREATE INDEX "change_orders_expires_idx" ON "change_orders" ("expires_at");

CREATE INDEX "execution_logs_order_idx" ON "execution_logs" ("change_order_id","created_at");

CREATE INDEX "execution_logs_success_idx" ON "execution_logs" ("success","created_at");

CREATE INDEX "inspection_deferrals_date_idx" ON "inspection_deferrals" ("marketplace","date");

CREATE UNIQUE INDEX "negative_keyword_library_uq" ON "negative_keyword_library" ("store_authorization_id","marketplace","asin","keyword","match_type");

CREATE UNIQUE INDEX "product_understanding_uq" ON "product_understanding" ("store_authorization_id","marketplace","asin");

CREATE UNIQUE INDEX "setting_snapshots_uq" ON "setting_snapshots" ("store_authorization_id","marketplace","date","object_type","object_id");

CREATE INDEX "diagnosis_artifacts_task_idx" ON "diagnosis_artifacts" ("task_id");

CREATE UNIQUE INDEX "voc_annotations_uq" ON "voc_annotations" ("task_id","review_id");

CREATE UNIQUE INDEX "voc_reviews_uq" ON "voc_reviews" ("task_id","review_id");