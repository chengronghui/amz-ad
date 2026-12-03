# 亚马逊 AI 广告运营工作台 · 数据模型与接口

**文档版本**：v1.0  
**配套文档**：
- 产品需求：[`prd.md`](./prd.md)
- 业务规则与阈值：[`rules.md`](./rules.md)

**说明**：本文给出逻辑数据模型与接口清单，字段类型可按实际数据库调整；所有亚马逊编号一律使用文本。

---

## 1. 设计约定

### 1.1 多租户与多店铺

所有业务表必须带以下三列（平台级表除外）：

| 列 | 说明 |
|---|---|
| `tenant_id` | 租户/团队 |
| `store_authorization_id` | 店铺授权记录 |
| `marketplace` | 站点，如 `US`、`CA`、`DE` |

查询必须同时带三条件；缺一不可。跨租户、跨店铺返回 0 行或 403。

> **首期**：使用系统自建用户名密码登录，不做角色/RLS；三条件隔离由后端强制，是数据边界而非角色权限。

### 1.2 编号与金额

- 亚马逊编号（campaign/ad group/keyword/target/negative/product）一律 `TEXT`。
- 金额 `NUMERIC(18, 4)`，按站点币种；不混币种合计。
- 比率不入库，查询时计算；需要落库时用 `NUMERIC(18, 6)`。
- 百分比统一存整数点（如 50 表示 50%），或按接口要求转换；对外展示带 `%`。

### 1.3 时间

- 业务日期 `DATE`，按站点当地日期。
- 时间戳 `TIMESTAMPTZ`。
- 所有统计截止站点当地昨天；周版本用周一日期。
- 北京时间只用于定时任务调度。

### 1.4 软删除与历史

- 亚马逊已删除/归档对象不删行：标 `is_missing = true`、`missing_at`。
- 知识库反查快照、作战总表结果按周追加，不覆盖。
- 变更单历史轮次不删除。
- 审计日志只追加，不更新。

### 1.5 命名

- 表名小写下划线；模块前缀：`ads_`、`kb_`、`co_`（change order）、`voc_`、`diag_`、`erp_`。
- 外键统一 `xxx_id`；亚马逊编号用 `amazon_xxx_id`。

---

## 2. 关系概览

```
tenants ─┬─ users ── sessions
         ├─ members ── departments        （后续权限，首期不建）
         ├─ products ── skus
         ├─ access_grants                  （后续权限，首期不建）
         ├─ store_routes
         └─ store_authorizations ── marketplaces
                                   │
                                   ├─ ads_report_tasks ── ads_sync_logs
                                   ├─ ads_entities
                                   ├─ ads_search_term_daily
                                   ├─ ads_campaign_daily
                                   ├─ ads_placement_daily
                                   ├─ ads_target_daily
                                   ├─ ads_product_daily
                                   ├─ ads_group_asin_map
                                   ├─ ads_non_sp_sku_cost_daily
                                   ├─ erp_total_orders_daily
                                   ├─ kb_knowledge_bases ─┬─ kb_reverse_snapshots
                                   │                      ├─ kb_battle_results
                                   │                      ├─ kb_gross_profit
                                   │                      ├─ kb_tacos
                                   │                      └─ kb_weekly_logs
                                   ├─ change_orders ── execution_logs
                                   ├─ negative_keyword_library
                                   ├─ product_understanding
                                   ├─ setting_snapshots
                                   ├─ inspection_deferrals
                                   ├─ voc_tasks ── voc_reviews ── voc_annotations
                                   └─ diagnosis_tasks ── diagnosis_artifacts
```

**核心链路**：

```
授权 → 报表/设置入库 → 搜索词/广告管理 → 知识库周更
   → 否词/竞价/广告位/预算变更单 → 审批 → 执行 → 回读 → 台账/回滚
```

---

## 3. 平台与登录表

> **首期约定**：使用系统自建用户名密码登录，建 `users` / `sessions`；**首期不建 `members` / `departments` / `access_grants` / `erp_owner_map`**，也不做角色与 RLS。以下角色相关表保留为后续权限演进设计，不纳入首期验收。首期保留 `tenants`、`users`、`sessions`、`store_routes`、`store_authorizations`、`marketplaces`、`auth_states`、`audit_logs`。

### 3.1 `tenants`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 租户编号 |
| name | TEXT | 公司/团队名 |
| created_at | TIMESTAMPTZ | 创建时间 |

### 3.1a `users`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 用户编号 |
| tenant_id | UUID FK | 租户 |
| username | TEXT UNIQUE | 登录用户名 |
| password_hash | TEXT | scrypt 加盐哈希 |
| display_name | TEXT | 显示名 |
| status | TEXT | `active` / `disabled` |
| created_at | TIMESTAMPTZ | 创建时间 |

### 3.1b `sessions`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 会话编号 |
| user_id | UUID FK | 用户 |
| token_hash | TEXT UNIQUE | 会话 token 的 SHA-256，不存原 token |
| expires_at | TIMESTAMPTZ | 到期时间 |
| created_at | TIMESTAMPTZ | 创建时间 |

### 3.2 `members`（后续扩展，首期不建）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 成员编号 |
| tenant_id | UUID FK | 租户 |
| username | TEXT UNIQUE | 登录用户名 |
| display_name | TEXT | 显示名 |
| role | TEXT | `super_admin` / `dept_admin` / `member` / `viewer`（后续） |
| department_id | UUID FK | 部门（后续） |
| status | TEXT | `active` / `disabled`（后续） |
| created_at | TIMESTAMPTZ | 创建时间 |

**说明**：首期用 `users` 表登录，不建角色表；后续引入角色权限时再建，并与 `users` 映射。

### 3.3 `departments`（后续扩展，首期不建）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 部门 |
| tenant_id | UUID FK | 租户 |
| name | TEXT | 部门名 |
| parent_id | UUID NULL | 上级部门（多级时） |

### 3.4 `products`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 产品 |
| tenant_id | UUID FK | 租户 |
| name | TEXT | 产品名 |
| department_id | UUID NULL | 部门（后续，首期留空） |
| owner_member_id | UUID NULL | 负责人（后续，首期留空） |
| erp_owner_code | TEXT NULL | ERP 销售负责人工号（后续） |
| created_at | TIMESTAMPTZ | 创建时间 |

**索引**：`(tenant_id)`；`(owner_member_id)`、`(department_id)` 为后续权限预留。

### 3.5 `skus`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | SKU |
| product_id | UUID FK | 产品 |
| sku | TEXT | SKU |
| asin | TEXT | ASIN |

**索引**：`(product_id)`、`(asin)`。

### 3.6 `access_grants`（后续扩展，首期不建）

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 授权 |
| member_id | UUID FK | 成员（后续） |
| product_id | UUID FK | 产品 |
| can_write | BOOLEAN DEFAULT false | 是否可写 |
| created_at | TIMESTAMPTZ | 创建时间 |

**唯一键**：`(member_id, product_id)`。首期无角色权限，不建此表。

### 3.7 `erp_owner_map`（后续扩展，首期不建）

| 字段 | 类型 | 说明 |
|---|---|---|
| erp_owner_code | TEXT PK | ERP 工号 |
| user_id | UUID FK | 登录用户 |
| updated_at | TIMESTAMPTZ | 更新时间 |

### 3.8 `store_routes`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 路由 |
| label | TEXT UNIQUE | 机器名 |
| ip | TEXT | 公网 IP |
| api_base | TEXT UNIQUE | HTTPS 子域名 |
| status | TEXT | `active` / `inactive` |
| notes | TEXT | 备注 |
| created_at | TIMESTAMPTZ | 创建时间 |
| updated_at | TIMESTAMPTZ | 更新时间 |

**约束**：`api_base` 禁止写 IP；只显示 `active` 机器；授权下拉框隐藏影子账户。

### 3.9 `store_authorizations`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 店铺授权 |
| tenant_id | UUID FK | 租户 |
| store_alias | TEXT | 店铺别名 |
| auth_type | TEXT | `ads` / `sp` |
| region | TEXT | `NA` / `EU` / `FE` |
| seller_id | TEXT | 卖家编号 |
| lingxing_sid | TEXT NULL | 领星 ERP 店铺 sid（与领星店铺列表映射；首期 mock 可空） |
| encrypted_refresh_token | TEXT | AES-256-GCM 加密 |
| authorized_at | TIMESTAMPTZ | 授权时间 |
| expires_at | TIMESTAMPTZ | 到期时间（365 天） |
| status | TEXT | `active` / `expiring` / `expired` / `failed` / `disabled` |
| server_ip | TEXT | 店机 IP |
| created_by | UUID FK | 创建人 |
| created_at | TIMESTAMPTZ | 创建时间 |

**唯一键**：`(tenant_id, auth_type, seller_id, region)`；重复授权更新不新增。

### 3.10 `marketplaces`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 站点 |
| store_authorization_id | UUID FK | 店铺授权 |
| marketplace_id | TEXT | 亚马逊站点编号 |
| country | TEXT | 国家 |
| currency | TEXT | 币种 |
| timezone | TEXT | 时区 |
| sync_enabled | BOOLEAN DEFAULT false | 同步开关，默认关 |
| created_at | TIMESTAMPTZ | 创建时间 |

**唯一键**：`(store_authorization_id, marketplace_id)`。

### 3.11 `auth_states`

| 字段 | 类型 | 说明 |
|---|---|---|
| state | TEXT PK | 一次性暗号 |
| tenant_id | UUID FK | 租户 |
| store_alias | TEXT | 店铺别名 |
| region | TEXT | 区域 |
| created_by | UUID FK | 创建人 |
| expires_at | TIMESTAMPTZ | 30 分钟有效 |
| used | BOOLEAN DEFAULT false | 是否已使用 |
| result | TEXT | 授权结果 |

### 3.12 `audit_logs`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 日志 |
| tenant_id | UUID FK | 租户 |
| actor | TEXT | 操作人（用户 ID） |
| action | TEXT | 登录/授权/停用店铺/改阈值/审批/回滚等 |
| target | TEXT | 目标对象 |
| before | JSONB | 变更前 |
| after | JSONB | 变更后 |
| created_at | TIMESTAMPTZ | 时间 |

---

## 4. 广告数据表

### 4.1 `ads_report_tasks`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 任务 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺授权 |
| marketplace | TEXT | 站点 |
| report_type | TEXT | 搜索词/活动/广告位/投放/推广商品/商品 |
| start_date | DATE | 起始 |
| end_date | DATE | 结束 |
| report_id | TEXT NULL | 亚马逊取餐号 |
| status | TEXT | `pending` / `ordered` / `generated` / `downloaded` / `ingested` / `failed` |
| storage_path | TEXT | 原始文件路径（MinIO 对象键；首期 mock 本地路径） |
| row_count | INTEGER | 行数 |
| attempts | INTEGER | 尝试次数 |
| next_retry_at | TIMESTAMPTZ NULL | 下次重试 |
| error | TEXT NULL | 失败原因 |
| created_at | TIMESTAMPTZ | 创建 |
| updated_at | TIMESTAMPTZ | 更新 |

**索引**：`(store_authorization_id, marketplace, report_type, start_date)`；`(status, next_retry_at)`。

### 4.2 `ads_sync_logs`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 日志 |
| worker | TEXT | 工人名 |
| action | TEXT | 拉报表/同步设置/解析/补拉 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| started_at | TIMESTAMPTZ | 开始 |
| finished_at | TIMESTAMPTZ | 结束 |
| report_count | INTEGER | 报表份数 |
| row_count | INTEGER | 行数 |
| success | BOOLEAN | 成功否 |
| error | TEXT NULL | 错误 |

### 4.3 `ads_search_term_daily`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| date | DATE | 业务日期 |
| campaign_id | TEXT | 活动编号 |
| campaign_name | TEXT | 活动名 |
| ad_group_id | TEXT | 广告组编号 |
| ad_group_name | TEXT | 广告组名 |
| target_id | TEXT | 投放编号 |
| target_text | TEXT | 投放词/定向表达式 |
| match_type | TEXT | 匹配方式 |
| search_term | TEXT | 搜索词 |
| is_asin_traffic | BOOLEAN | 是否 ASIN 流量 |
| impressions | BIGINT | 曝光 |
| clicks | BIGINT | 点击 |
| spend | NUMERIC(18,4) | 花费 |
| orders | NUMERIC(18,4) | 订单（7 天归因） |
| sales | NUMERIC(18,4) | 销售额 |
| source_task_id | UUID | 来源报表任务 |
| created_at | TIMESTAMPTZ | 入库时间 |

**唯一键**：`(store_authorization_id, marketplace, date, campaign_id, ad_group_id, target_id, search_term, match_type)`。

**索引**：`(marketplace, date)`、`(search_term)`、`(campaign_id)`、`(ad_group_id)`。

### 4.4 `ads_campaign_daily`

粒度：活动 × 日期。

字段：`tenant_id`、`store_authorization_id`、`marketplace`、`date`、`campaign_id`、`campaign_name`、`impressions`、`clicks`、`spend`、`orders`、`sales`、`source_task_id`。

**唯一键**：`(store_authorization_id, marketplace, date, campaign_id)`。

### 4.5 `ads_placement_daily`

粒度：活动 × 广告位 × 日期。

字段：同上 + `placement`（`PLACEMENT_TOP` / `PLACEMENT_REST_OF_SEARCH` / `PLACEMENT_PRODUCT_PAGE` / `OFF_AMAZON`）。

**唯一键**：`(store_authorization_id, marketplace, date, campaign_id, placement)`。

### 4.6 `ads_target_daily`

粒度：投放 × 匹配方式 × 日期。

字段：同上 + `ad_group_id`、`target_id`、`target_text`、`match_type`。

**唯一键**：`(store_authorization_id, marketplace, date, ad_group_id, target_id, match_type)`。

### 4.7 `ads_product_daily`

粒度：ASIN/SKU × 活动/广告组 × 日期。

字段：同上 + `ad_group_id`、`asin`、`sku`。

**唯一键**：`(store_authorization_id, marketplace, date, campaign_id, ad_group_id, asin, sku)`。

### 4.8 `ads_entities`

七类实体共用一张表或分表；推荐分表 + 统一视图。

公共字段：

| 字段 | 类型 | 说明 |
|---|---|---|
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| entity_type | TEXT | `portfolio` / `campaign` / `ad_group` / `keyword` / `target` / `negative` / `product` |
| amazon_id | TEXT | 亚马逊编号 |
| parent_id | TEXT NULL | 上级编号 |
| name | TEXT | 名称 |
| status | TEXT | `ENABLED` / `PAUSED` / `ARCHIVED` |
| daily_budget | NUMERIC(18,4) NULL | 每日预算 |
| bidding_strategy | TEXT NULL | 竞价策略 |
| default_bid | NUMERIC(18,4) NULL | 广告组默认竞价 |
| bid | NUMERIC(18,4) NULL | 投放竞价 |
| match_type | TEXT NULL | 匹配方式 |
| placement_top | INTEGER NULL | TOS 加成 |
| placement_ros | INTEGER NULL | ROS 加成 |
| placement_pp | INTEGER NULL | PP 加成 |
| asin | TEXT NULL | ASIN |
| sku | TEXT NULL | SKU |
| ad_type | TEXT | `SP` / `SB` / `SD` |
| is_missing | BOOLEAN DEFAULT false | 后台已不存在 |
| missing_at | TIMESTAMPTZ NULL | 标记时间 |
| synced_at | TIMESTAMPTZ | 同步于 |
| raw_json | JSONB | 原始返回 |

**唯一键**：`(store_authorization_id, marketplace, entity_type, amazon_id)`。

**索引**：`(campaign_id)` 建议单独建映射表或在子表加 `campaign_id`；`(status)`、`(synced_at)`。

### 4.9 `ads_group_asin_map`

| 字段 | 类型 | 说明 |
|---|---|---|
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| campaign_id | TEXT | 活动 |
| ad_group_id | TEXT | 广告组 |
| asin | TEXT | ASIN |
| sku | TEXT | SKU |
| last_seen_date | DATE | 最近出现 |

**唯一键**：`(store_authorization_id, marketplace, campaign_id, ad_group_id, asin, sku)`。

### 4.10 `ads_non_sp_sku_cost_daily`

SB/SD 只取 SKU 级总费用，用于 TACOS，不做活动级管理。

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| date | DATE | 业务日期 |
| asin | TEXT NULL | ASIN |
| sku | TEXT | SKU |
| ad_type | TEXT | `SB` / `SD` |
| spend | NUMERIC(18,4) | 当日总费用 |
| source | TEXT | `ads_api` / `mock`（SB/SD 费用来自 Ads API） |
| created_at | TIMESTAMPTZ | 入库 |

**唯一键**：`(store_authorization_id, marketplace, date, sku, ad_type)`。

**说明**：首期只落 SKU 总费用，不落活动/广告组/投放维度；不参与竞价、广告位、预算、否词执行。

### 4.11 `erp_total_orders_daily`（领星 ERP 总订单/总销售额）

> 数据源：领星 OpenAPI `POST /erp/sc/data/mws/orders`（查询亚马逊订单列表）。首期 mock，字段与真实接口对齐。

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺（映射 `lingxing_sid`） |
| marketplace | TEXT | 站点 |
| date | DATE | 业务日期（取 `purchase_date_local` 的站点当地日期） |
| asin | TEXT NULL | ASIN（来自 `item_list[].asin`） |
| sku | TEXT NULL | 本地 SKU（`item_list[].local_sku`）；MSKU 另存 |
| msku | TEXT NULL | 亚马逊 MSKU（`item_list[].seller_sku`） |
| total_orders | NUMERIC(18,4) | 当日订单数：店铺/日期维度按 `amazon_order_id` 去重计数，剔除 `Canceled` 与退款完成；ASIN/SKU 行为“包含该 SKU 的订单数”，**不可跨行相加** |
| total_units | NUMERIC(18,4) | 当日件数（`sum(quantity_ordered)`） |
| total_sales | NUMERIC(18,4) | 当日销售额（订单级 `order_total_amount + refund_amount`，退款为负）；店铺/日期维度按订单号去重后求和，ASIN/SKU 行不重复计入 |
| allocated | BOOLEAN DEFAULT false | ASIN/SKU 行的销售额是否为按件数分摊值 |
| currency | TEXT | 币种（`order_total_currency_code`） |
| source | TEXT | `lingxing` / `mock` |
| synced_at | TIMESTAMPTZ | 同步时间 |

**唯一键**：`(store_authorization_id, marketplace, date, COALESCE(sku, ''), COALESCE(asin, ''))`；保证同一天同一 SKU/ASIN 不重复。ASIN 维度可另建聚合视图。

**聚合口径（重要）**：

- 领星 `order_total_amount` 是**订单级**金额，`item_list` 只有商品与件数、没有商品级金额；因此：
  - 店铺/日期总订单、总销售额：按 `amazon_order_id` 去重后聚合，只取订单级字段；
  - ASIN/SKU 行：`total_orders` = 包含该 SKU 的订单数，`total_sales` 若需分摊，按订单内件数比例分摊，并标记 `allocated=true`；
  - **任何维度都不允许把多行 `total_sales`/`total_orders` 直接相加**，否则一单多件会重复。
- 广告单占比、TACOS 的分母统一从“店铺/日期去重口径”取。

**领星接口关键字段与口径**：

| 领星字段 | 用途 |
|---|---|
| `sid` | 店铺 ID，对应 `store_authorizations.lingxing_sid` |
| `amazon_order_id` | 订单号，用于去重计数 |
| `order_status` | `Pending` / `Unshipped` / `PartiallyShipped` / `Shipped` / `Canceled`；剔除 `Canceled` |
| `order_total_amount` | 订单金额 |
| `order_total_currency_code` | 币种 |
| `is_return` | `0` 未退款 / `1` 退款中 / `2` 退款完成；退款完成不计入有效订单 |
| `refund_amount` | 退款金额（负数），计入总销售额 |
| `item_list[].asin` | ASIN |
| `item_list[].seller_sku` | MSKU |
| `item_list[].local_sku` | 本地 SKU |
| `item_list[].quantity_ordered` | 件数 |
| `purchase_date_local` | 订购时间（站点时间），业务日期以此为准 |

**请求参数**：

- `sid` 或 `sid_list`（最多 20 个店铺）
- `start_date` / `end_date`：左闭右开，格式 `Y-m-d` 或 `Y-m-d H:i:s`；查询范围不超过 1 年
- `date_type = 1`：按订购时间【站点时间】查询（与业务日期口径一致）
- `order_status`：按需过滤
- `offset` / `length`：分页，`length` 默认 1000、上限 5000
- 公共参数：`Authorization: Bearer <access_token>`；`app_key`、`timestamp`、`sign` 放 URL Query

**说明**：

- 来源为**领星 ERP**（官方 OpenAPI 已存在）；首期用 `source='mock'` 写入模拟数据，字段与真实接口对齐。
- 广告单占比 = 近 30 天广告订单 ÷ 本表近 30 天总订单。
- TACOS 分母 = 本表总销售额。
- **不使用 SP-API 订单作为总订单兜底**。
- 接口限流：`mwsOrders` 令牌桶容量为 1，请求间隔 ≥1 秒；超限错误码 `3001008`，指数退避。

---

## 5. 知识库表

### 5.1 `kb_knowledge_bases`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 知识库 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| name | TEXT | 名称 |
| own_asins | TEXT[] | 自家 ASIN |
| primary_asins | TEXT[] | 主推 1–2 |
| competitor_asins | TEXT[] | 竞品，默认 3 |
| threshold_overrides | JSONB | 只存改过的键 |
| manual_core_words | TEXT[] | 手动核心词 |
| allowlist | TEXT[] | 关联词放行名单 |
| created_by | UUID | 创建人 |
| created_at | TIMESTAMPTZ | 创建 |
| updated_at | TIMESTAMPTZ | 更新 |

**约束**：一个自家 ASIN 只能进一份知识库；竞品可跨库复用；名称默认主推标题前 20 字。

### 5.2 `kb_reverse_snapshots`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| kb_id | UUID FK | 知识库 |
| asin | TEXT | ASIN |
| source | TEXT | `primary` / `competitor` |
| week | DATE | 周一日期 |
| keyword | TEXT | 关键词（小写去空格） |
| organic_rank | INTEGER NULL | 自然位 |
| ad_rank | INTEGER NULL | 广告位 |
| total_traffic | BIGINT NULL | 总流量 |
| organic_traffic | BIGINT NULL | 自然流量 |
| ad_traffic | BIGINT NULL | 广告流量 |
| traffic_ratio | NUMERIC(10,4) NULL | 总流量占比 |
| created_at | TIMESTAMPTZ | 入库 |

**唯一键**：`(store_authorization_id, marketplace, asin, keyword, week)`。

**索引**：`(kb_id, week)`、`(asin, week)`。

### 5.3 `kb_battle_results`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| kb_id | UUID FK | 知识库 |
| week | DATE | 周一 |
| keyword | TEXT | 关键词 |
| traffic | BIGINT NULL | 估算词流量 |
| own_rank_this_week | INTEGER NULL | 本周名次 |
| own_rank_last_week | INTEGER NULL | 上周名次 |
| rank_change | INTEGER NULL | 变化 |
| competitor_ranks | JSONB | 各竞品名次 |
| top10_competitor_count | INTEGER | 首页竞品数 |
| clicks_30d | BIGINT | 近 30 天点击 |
| spend_30d | NUMERIC(18,4) | 花费 |
| orders_30d | NUMERIC(18,4) | 订单 |
| sales_30d | NUMERIC(18,4) | 销售额 |
| tags | TEXT[] | 标签 |
| trend | TEXT | 掉位/稳定/上升观察/追位/领先 |
| rule_judgment | TEXT | 规则判断 |
| ai_suggestion | TEXT NULL | AI 建议 |
| ai_modified | BOOLEAN DEFAULT false | 是否人工改过 |
| created_at | TIMESTAMPTZ | 生成 |

**唯一键**：`(kb_id, week, keyword)`。

### 5.4 `kb_gross_profit`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 记录 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| asin | TEXT | ASIN |
| parent_asin | TEXT NULL | 父 ASIN |
| price | NUMERIC(18,4) | 售价 |
| purchase_cost | NUMERIC(18,4) | 采购成本 |
| first_leg_freight | NUMERIC(18,4) | 头程运费 |
| fba_fee | NUMERIC(18,4) | FBA 配送费 |
| commission | NUMERIC(18,4) | 平台佣金 |
| gross_profit | NUMERIC(18,4) | 单件毛利（程序算） |
| total_orders_30d | NUMERIC(18,4) NULL | 近 30 天总订单（领星 ERP，先 mock） |
| source | TEXT | `manual` / `erp` / `mock` |
| updated_at | TIMESTAMPTZ | 更新 |
| updated_by | UUID | 更新人 |

**唯一键**：`(store_authorization_id, marketplace, asin)`。

### 5.4a `kb_tacos`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| kb_id | UUID FK | 知识库 |
| week | DATE NULL | 周（周一）；近 30 天口径时为空 |
| asin | TEXT NULL | ASIN |
| sku | TEXT NULL | SKU |
| sp_spend | NUMERIC(18,4) | SP 花费 |
| sb_spend | NUMERIC(18,4) | SB 花费（Ads API 按 SKU 总费用） |
| sd_spend | NUMERIC(18,4) | SD 花费（Ads API 按 SKU 总费用） |
| ad_spend_total | NUMERIC(18,4) | 广告总花费 = SP+SB+SD |
| total_sales | NUMERIC(18,4) | 总销售额（领星 ERP，先 mock） |
| tacos | NUMERIC(18,6) NULL | TACOS；分母 0 时为 NULL |
| created_at | TIMESTAMPTZ | 生成 |

**唯一键**：`(store_authorization_id, marketplace, kb_id, week, asin, sku)`。

**说明**：TACOS 只做分析，不进入两条 CPA 线三区判断；SB/SD 费用来自 Ads API、不落活动级维度。

### 5.5 `global_thresholds`

| 字段 | 类型 | 说明 |
|---|---|---|
| key | TEXT PK | 阈值键 |
| value | JSONB | 值 |
| updated_at | TIMESTAMPTZ | 更新 |
| updated_by | UUID | 更新人 |

### 5.6 `kb_weekly_logs`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 日志 |
| kb_id | UUID FK | 知识库 |
| week | DATE | 周 |
| reverse_asin_count | INTEGER | 反查 ASIN 数 |
| credits_per_asin | INTEGER | 每 ASIN 点数 |
| reused | BOOLEAN | 是否复用本周数据 |
| success | BOOLEAN | 成功否 |
| error | TEXT NULL | 失败原因 |
| started_at | TIMESTAMPTZ | 开始 |
| finished_at | TIMESTAMPTZ | 结束 |

**索引**：`(kb_id, week)`、`(success, started_at)`。

---

## 6. 提案与执行表

### 6.1 `change_orders`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 变更单 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| type | TEXT | `negative` / `bid` / `placement` / `budget` / `manual` |
| asin | TEXT | 产品 |
| scope | TEXT | 范围：具体词/词组/同词去重:活动/投放/投放暂停/活动/活动暂停/人工 |
| value | TEXT | 值：词或对象编号 |
| action | TEXT | 见枚举 |
| object_level | TEXT | `ad_group` / `campaign` / `target` |
| execution_objects | JSONB | 执行对象列表 |
| current_value | JSONB | 当前值 |
| proposed_value | JSONB | 提议值 |
| evidence | JSONB | 证据 |
| ai_reason | TEXT | AI 理由 |
| relevance | TEXT NULL | 无关/边缘/关联流量/放行名单/空 |
| relevance_source | TEXT NULL | `rule` / `ai` |
| status | TEXT | 见状态机 |
| expires_at | TIMESTAMPTZ | 保鲜截止 |
| handler | UUID NULL | 处理人 |
| handled_at | TIMESTAMPTZ NULL | 处理时间 |
| execution_record | JSONB | 执行记录/运营改动 |
| round | INTEGER DEFAULT 1 | 轮次 |
| created_at | TIMESTAMPTZ | 创建 |
| updated_at | TIMESTAMPTZ | 更新 |

**唯一键**：`(store_authorization_id, marketplace, type, asin, scope, value, round)`。

**索引**：`(status, type, marketplace)`、`(asin, type, round)`、`(expires_at)`。

### 6.2 `execution_logs`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 日志 |
| change_order_id | UUID FK | 变更单 |
| phase | TEXT | `execute` / `rollback` |
| action | TEXT | 动作 |
| objects | JSONB | 对象 |
| request_payload | JSONB | 请求原文 |
| response_payload | JSONB | 响应原文，>4000 字截断 |
| success | BOOLEAN | 成功否 |
| error | TEXT NULL | 错误 |
| created_at | TIMESTAMPTZ | 时间 |

**索引**：`(change_order_id, created_at)`、`(success, created_at)`。

### 6.3 `negative_keyword_library`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 记录 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| asin | TEXT | 产品 |
| keyword | TEXT | 否词 |
| match_type | TEXT | `negative_exact` / `negative_phrase` |
| level | TEXT | `ad_group` / `campaign` |
| reason | TEXT | 原因 |
| change_order_id | UUID NULL | 来源单 |
| approved_by | UUID NULL | 批准人 |
| approved_at | TIMESTAMPTZ NULL | 批准时间 |
| execution_status | TEXT | `queued` / `manual` / `active` / `failed` |

**唯一键**：`(store_authorization_id, marketplace, asin, keyword, match_type)`。

### 6.4 `product_understanding`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 记录 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| asin | TEXT | ASIN |
| listing_json | JSONB | 标题/品牌/类目/五点/属性/价格 |
| auto_summary | JSONB | 自动提炼：定位/人群场景/兼容清单/判断规则 |
| manual_note | TEXT NULL | 人工补充，优先级最高 |
| generated_at | TIMESTAMPTZ | 生成时间 |

**唯一键**：`(store_authorization_id, marketplace, asin)`；缓存 30 天。

### 6.5 `setting_snapshots`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| date | DATE | 站点当地日期 |
| object_type | TEXT | `campaign` / `keyword` / `target` |
| object_id | TEXT | 对象编号 |
| settings_json | JSONB | 预算/竞价策略/三位置加成/状态/竞价 |
| created_at | TIMESTAMPTZ | 创建 |

**唯一键**：`(store_authorization_id, marketplace, date, object_type, object_id)`。

**保留**：90 天。

### 6.6 `inspection_deferrals`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| tenant_id | UUID | 租户 |
| store_authorization_id | UUID | 店铺 |
| marketplace | TEXT | 站点 |
| date | DATE | 站点当地日期 |
| campaign_id | TEXT | 活动 |
| object_type | TEXT | 对象类型 |
| object_id | TEXT | 对象编号 |
| object_text | TEXT | 对象文本 |
| would_do | TEXT | 本该怎样 |
| reason | TEXT | 暂缓原因 |
| created_at | TIMESTAMPTZ | 创建 |

**保留**：14 天；每日整批删当天再写。

---

## 7. VOC 与诊断表

### 7.1 `voc_tasks`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 任务 |
| tenant_id | UUID | 租户 |
| asins | TEXT[] | 1–10 个 |
| marketplace | TEXT | 站点 |
| target_count | INTEGER | 100/200/300/500 |
| review_scope | TEXT | `include_variants` / `this_asin_only` |
| status | TEXT | 排队中/抓评论/标注中/归集/旅程/生成报告/完成/失败/采集中 |
| annotated_count | INTEGER | 已标注条数 |
| error | TEXT NULL | 失败原因 |
| report_path | TEXT NULL | 报告路径 |
| collect_started_at | TIMESTAMPTZ NULL | 采集发起 |
| last_probe_at | TIMESTAMPTZ NULL | 最近探测 |
| created_at | TIMESTAMPTZ | 创建 |

### 7.2 `voc_reviews`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| task_id | UUID FK | 任务 |
| review_id | TEXT | 评论 ID |
| rating | INTEGER | 星级 |
| review_date | DATE | 日期 |
| source_asin | TEXT | 来源 ASIN |
| title | TEXT | 标题 |
| body | TEXT | 正文 |

**唯一键**：`(task_id, review_id)`。

### 7.3 `voc_annotations`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | BIGSERIAL PK | 自增 |
| task_id | UUID FK | 任务 |
| review_id | TEXT | 评论 ID |
| dimensions | JSONB | 八维标签数组 |

**唯一键**：`(task_id, review_id)`。

**八维**：功能价值（≤4）、产品使用对象（≤5）、体验价值（≤5）、场景（≤5）、保障价值（≤5）、人群（≤3）、购买动机（≤3）、未满足需求（≤3）。

### 7.4 `voc_journey`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 记录 |
| task_id | UUID FK | 任务 |
| personas | JSONB | 3–7 个 |
| jtbd | JSONB | “当…帮我…这样…” |
| emotion_points | JSONB | 12–18 个，情绪分 −10~+10 |
| stages | JSONB | 固定 5 阶段 |
| product_actions | JSONB | P0/P1/P2 |
| visual_actions | JSONB | 视觉策划 |

### 7.5 `diagnosis_tasks`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 任务 |
| tenant_id | UUID | 租户 |
| asin | TEXT | ASIN |
| marketplace | TEXT | 站点 |
| report_path | TEXT NULL | 报告 |
| status | TEXT | 待处理/进行中/已完成/失败 |
| error | TEXT NULL | 失败原因 |
| created_at | TIMESTAMPTZ | 创建 |

### 7.6 `diagnosis_artifacts`

| 字段 | 类型 | 说明 |
|---|---|---|
| id | UUID PK | 记录 |
| task_id | UUID FK | 任务 |
| module | TEXT | 01–06 |
| json_path | TEXT | 留底路径 |
| generated_at | TIMESTAMPTZ | 生成时间 |

---

## 8. 枚举字典

### 8.1 变更单类型 `change_orders.type`

| 值 | 说明 |
|---|---|
| `negative` | 否词 |
| `bid` | 竞价 |
| `placement` | 广告位加成 |
| `budget` | 预算 |
| `manual` | 人工单 |

### 8.2 动作 `change_orders.action`

| 值 | 说明 |
|---|---|
| `negative_exact` | 广告组级否定精准 |
| `negative_phrase` | 活动级否定词组 |
| `change_bid` | 改投放竞价 |
| `pause_target` | 暂停投放 |
| `change_placement` | 改广告位加成 |
| `change_budget` | 改每日预算 |
| `pause_campaign` | 暂停活动 |
| `manual` | 人工 |

### 8.3 状态 `change_orders.status`

`pending`（待处理）、`approved`（已批准）、`manual_adopted`（已采纳·手动）、`ignored`（已忽略）、`expired`（已过期）、`executing`（已执行/执行中）、`effective`（已生效）、`failed`（失败）、`rolling_back`（回滚中）、`rolled_back`（已回滚）。

### 8.4 趋势 `kb_battle_results.trend`

`掉位` / `稳定` / `上升观察` / `追位` / `领先`。

### 8.5 相关性 `change_orders.relevance`

`无关` / `边缘` / `关联流量` / `放行名单` / `空`。

### 8.6 紧急程度

`观察` / `警示` / `紧急`。

### 8.7 实体类型 `ads_entities.entity_type`

`portfolio` / `campaign` / `ad_group` / `keyword` / `target` / `negative` / `product`。

### 8.8 广告位 `placement`

`PLACEMENT_TOP` / `PLACEMENT_REST_OF_SEARCH` / `PLACEMENT_PRODUCT_PAGE` / `OFF_AMAZON`。

---

## 9. 接口清单

### 9.1 亚马逊接口

| 能力 | 接口/方式 | 关键约束 |
|---|---|---|
| Ads 授权 | LWA OAuth，scope `advertising::campaign_management` | 回调 HTTPS 正式域名，一字不差 |
| 店铺/站点 | Ads `profiles` | 区域分北美/欧洲/远东，授权与换 token 地址不同 |
| 报表 | Ads Reports API | 申请→轮询→下载 ZIP；搜索词仅留 65 天 |
| 活动/广告组/投放/否定 | Ads 实体接口 | 编号文本；否定分广告组级/活动级 |
| 预算建议 | `POST /sp/campaigns/budgetRecommendations` | `percentTimeInBudget` |
| 改活动 | `/sp/campaigns` | `budget`、`dynamicBidding`、`state`；只发要改字段 |
| 改投放 | `/sp/keywords`、`/sp/targets` | 不要用 `/sp/targetingClauses`（403） |
| 否定创建/查询/删除 | `/sp/negativeKeywords`、`/sp/campaignNegativeKeywords` | 207 多状态，按 index 对应 |
| SP-API | Reports/Catalog/Finance | 毛利、Listing、ABA（首期不做总订单来源） |

> 媒体类型、字段名以官方文档为准；**0% 加成统一显式写 `percentage: 0`**。

### 9.2 第三方接口

| 能力 | 接口 | 约束 |
|---|---|---|
| ASIN 反查关键词 | 西柚 MCP `get_asin_keywords` | 一次 200 词；`or` 才是自然位；点数记账 |
| 竞品特征 | sorftime `similar_product_feature` | 价格单位“分”，÷100；禁用 Profit |
| 评论 | sorftime CLI `ProductReviewsQuery` | 一页 100 条；起始 2000-01-01 |
| LLM | 密钥库已配置模型 | 产品理解/相关性/理由/VOC 标注；沿用密钥库既有模型与密钥，不设成本上限；401/403 立即停 |
| 领星 ERP | `POST /erp/sc/data/mws/orders`（查询亚马逊订单列表） | 域名 `https://openapi.lingxing.com`；`date_type=1` 站点时间；分页 `offset/length`（上限 5000）；令牌桶容量 1，间隔 ≥1 秒；首期 mock，字段与真实接口对齐 |
| SB/SD SKU 总费用 | Ads API SB/SD 报表按 SKU 汇总 | 首期只取 SKU 总费用，用于 TACOS；不走 ERP |
| 对象存储 | MinIO（首期 mock） | **全部私有桶，不设公共桶**；通过对象存储适配层访问，后期切换不改业务代码 |

### 9.3 内部接口

| 方法 | 路径 | 作用 | 访问 |
|---|---|---|---|
| POST | `/api/auth/login` | 用户名密码登录，签发 HttpOnly Cookie | 公开 |
| POST | `/api/auth/logout` | 删除服务端会话并清 Cookie | 登录 |
| GET | `/api/auth/me` | 校验当前会话并返回用户 | 登录 |
| GET | `/stores` | 店铺列表与授权状态 | 登录 |
| POST | `/stores/:id/authorize` | 生成一次性授权链接 | 登录 + 二次确认 |
| GET | `/stores/:id/callback` | 授权回调（靠 state 认身份） | 公开 |
| GET | `/dashboard/search-terms` | 搜索词聚合/展开/词根/导出 | 登录 + 店铺/站点隔离 |
| GET | `/ads/campaigns/:id` | 活动详情 | 登录 + 店铺/站点隔离 |
| POST | `/ads/campaigns/:id/refresh` | 单活动补拉（1 分钟限一次） | 登录 + 店铺/站点隔离 |
| GET | `/kb` | 知识库列表 | 登录 + 店铺/站点隔离 |
| POST | `/kb` | 新建/编辑知识库 | 登录 |
| POST | `/kb/:id/reverse` | 立即反查（10 分钟限一次） | 登录 |
| GET | `/proposals` | 提案列表（类型/状态） | 登录 + 店铺/站点隔离 |
| POST | `/proposals/:id/approve` | 审批（只改状态） | 登录 + 二次确认 |
| POST | `/proposals/:id/ignore` | 忽略 | 登录 |
| POST | `/proposals/:id/rollback` | 回滚 | 登录 + 二次确认 |
| GET | `/change-orders/:id/logs` | 执行日志 | 登录 + 店铺/站点隔离 |
| GET/PUT | `/thresholds` | 阈值读写 | 登录；写记录审计 |
| GET | `/audit` | 审计日志 | 登录 |

> 首期不做角色权限；上表“访问”只区分公开/登录/店铺站点隔离/二次确认。

### 9.4 内部接口通用约定

- 所有请求先校验服务端会话；失效返回未登录并跳登录页。
- 所有数据查询带 `tenant_id + store_authorization_id + marketplace`；后端自查，不信前端。
- 首期不做角色校验；写接口只校验登录会话有效 + 店铺/站点归属 + 二次确认。
- 审批接口不得调用亚马逊；执行器是唯一写亚马逊的进程。
- 跨店请求由前端按 `store_routes` 路由到对应店机；店机发现店铺不绑本机返回 409。
- 返回统一结构：`{ code, message, data }`；分页 `{ page, page_size, total }`。

---

## 10. 索引、保留与审计

### 10.1 建议索引

| 表 | 索引 |
|---|---|
| `ads_search_term_daily` | `(marketplace, date)`、`(search_term)`、`(campaign_id)`、`(ad_group_id)` |
| `ads_campaign_daily` | `(marketplace, date)`、`(campaign_id)` |
| `ads_placement_daily` | `(marketplace, date)`、`(campaign_id, placement)` |
| `ads_target_daily` | `(marketplace, date)`、`(ad_group_id, target_id)` |
| `ads_product_daily` | `(marketplace, date)`、`(asin)` |
| `kb_battle_results` | `(kb_id, week)`、`(trend)` |
| `kb_reverse_snapshots` | `(kb_id, week)`、`(asin, week)` |
| `change_orders` | `(status, type, marketplace)`、`(asin, type, round)`、`(expires_at)` |
| `execution_logs` | `(change_order_id, created_at)` |
| `setting_snapshots` | `(store_authorization_id, marketplace, date, object_type)` |

### 10.2 数据保留

| 数据 | 保留 |
|---|---|
| 广告日表 | 长期；原始报表按 MinIO 生命周期 |
| 搜索词原始报表 | 65 天可拉；本地长期留存 |
| 设置快照 | 90 天 |
| 巡检暂缓 | 14 天 |
| 执行日志 | 长期/至少 1 年 |
| 审计日志 | 长期/至少 1 年 |
| 知识库历史周 | 长期 |
| VOC 报告 | 长期；原始评论按隐私政策 |
| 授权撤销后数据 | 30 天内删除 |

> 所有 MinIO 桶均为**私有桶**，不设公共桶；访问一律走后端签名或代理。

### 10.3 审计要求

- 登录/授权/停用店铺：写 `audit_logs`。
- 阈值修改：写 `global_thresholds.updated_by/updated_at` + `audit_logs`。
- 审批/忽略/改值/回滚：写 `change_orders.execution_record` + `audit_logs`。
- 执行：写 `execution_logs`，请求/响应原文保留。
- 知识库周更：写 `kb_weekly_logs`；人工改 AI 建议：`ai_modified=true`。

---

## 11. 页面与数据映射

| 页面 | 主要读表 | 主要写表 |
|---|---|---|
| 登录 | `users`、`sessions` | `sessions` |
| 店铺授权 | `store_routes`、`store_authorizations`、`marketplaces`、`auth_states` | 同左 |
| 搜索词看板 | `ads_search_term_daily`、`ads_group_asin_map` | — |
| 广告管理 | `ads_entities`、四张日表 | — |
| 活动详情 | `ads_entities`、四张日表、`execution_logs` | — |
| 知识库 | `kb_*`、`global_thresholds`、`ads_*`、`erp_total_orders_daily`、`ads_non_sp_sku_cost_daily` | `kb_*`、`global_thresholds` |
| 否词提案 | `change_orders`、`negative_keyword_library`、`product_understanding` | `change_orders`、`negative_keyword_library` |
| 活动操作卡 | `change_orders`、`setting_snapshots`、`inspection_deferrals`、`kb_*`、`ads_*` | `change_orders` |
| 执行台账 | `change_orders`、`execution_logs` | — |
| 阈值设置 | `global_thresholds`、`kb_knowledge_bases` | `global_thresholds`、`kb_knowledge_bases` |
| 成员管理（后续） | `members`、`departments`、`access_grants` | 同左 |
| VOC | `voc_tasks`、`voc_reviews`、`voc_annotations`、`voc_journey` | 同左 |
| Listing 诊断 | `diagnosis_tasks`、`diagnosis_artifacts` | 同左 |

---

## 12. 初始化与迁移

### 12.1 新租户初始化

1. 建 `tenants`。
2. 执行 `db:bootstrap` 创建默认租户与管理员账号（用户名密码来自环境变量）。
3. 建 `products`/`skus`（可后补）。
4. 建 `store_routes`（店机登记）。
5. 建 `store_authorizations`/`marketplaces`（授权后）。
6. 建 `global_thresholds`（写默认值）。
7. 建 `kb_knowledge_bases`（可后补）。
8. 配置 MinIO 适配层（**全部私有桶**，首期 mock，后期填真实地址/密钥）。

> 首期不建 `departments`、`members`、`access_grants`；后续引入角色权限时再补。

### 12.2 新店铺接入

1. 店机装主后端 + `ads-worker`，配 `.env`（`DATABASE_URL`、`SESSION_COOKIE_NAME`、`SESSION_TTL_DAYS`、`ADS_TOKEN_KEY`、`INTERNAL_SYNC_KEY`、`SERVER_LABEL`、`SERVER_IP`、MinIO 私有桶配置；首期 MinIO 可为 mock）。
2. 登记 `store_routes`（inactive）。
3. 健康检查 `/gw/api/ping`。
4. 改 `active`，等 60 秒缓存。
5. 前端授权页选择该机器，在紫鸟环境走 OAuth。
6. 回调 → 令牌转写店机 → 站点入库。
7. 开站点同步开关；先回填 60 天。
8. 建知识库、填毛利、配置领星 ERP（`lingxing_sid` + AppID/AppSecret + IP 白名单；首期 mock）、跑干跑。

### 12.3 店铺迁移

1. 新机建好、登记 inactive。
2. 健康检查通过 → active。
3. 重新授权。
4. 旧机库内店铺状态改非 active。
5. 确认旧机 `ads-worker`/`kb-worker`/执行器停手。
6. 历史数据按“回补天数”重拉；无迁移脚本。
7. 旧令牌不会因新授权自动作废，必须显式停用。

### 12.4 从旧系统迁移

- 广告历史：按日表唯一键导入，冲突覆盖。
- 否定词库：按唯一键导入，来源标“后台手动”。
- 知识库：按周导入，保留历史；人工改过的 AI 建议标 `ai_modified=true`。
- 变更单：只导入未完成单；已完成单进台账只读。
- 迁移前 `pg_dump` + 云快照；迁移后跑对账（7 天窗口，差异 ≤1%）。
