# amz-ad

亚马逊 AI 广告运营工作台。产品与规则文档见 `docs/sa/`，交互原型见 `prototype/index.html`。

## 技术栈

- Node.js 20+ / TypeScript
- Fastify（HTTP API）
- PostgreSQL 16（自建）
- Drizzle ORM（schema 与迁移）
- MinIO 私有桶（原始报表、诊断报告；首期可 mock）
- Vitest（单元测试）

## 目录结构

```
src/
├── auth/          密码哈希、会话、登录服务与仓储
├── db/
│   ├── schema/    平台、广告、知识库、变更单、VOC 表定义
│   ├── client.ts  PostgreSQL 连接
│   ├── migrate.ts 迁移执行
│   └── bootstrap.ts 初始化租户与管理员
├── http/          Fastify 应用、路由、启动入口
├── rules/         两条 CPA 线、TACOS、否词、竞价、广告位、预算、补偿、变更单、执行器
├── config.ts      环境变量校验
└── ...
drizzle/           生成的 SQL 迁移
docs/              产品与设计文档
prototype/         原型
origin-req/        原始需求
```

## 本地启动（SQLite 临时库）

```bash
pnpm install
cp .env.example .env          # Windows: copy .env.example .env
# 修改 .env 里的 DATABASE_URL / 初始管理员密码

# 默认 SQLite 运行，无需 Docker；docker-compose 是后续 PG/MinIO 验证环境

pnpm dev:api                  # 启动 API（默认 3000）
```

SQLite 模式启动时会自动执行 `drizzle-sqlite/0000_initial.sql`、创建管理员并载入 mock 种子数据。PostgreSQL 的 Drizzle schema 与 `drizzle/` 迁移保留，待 PostgreSQL 部署时使用；当前 SQLite 运行时通过 `node:sqlite`。

开发时另开终端启动 API：

```bash
pnpm dev:api                  # Fastify API，127.0.0.1:3000
pnpm dev                      # Vite 页面，127.0.0.1:5173，代理 /api 到 3000
```

## 测试与检查

```bash
pnpm test                     # 单元测试（不跑集成测试）
pnpm test:watch
pnpm test:integration        # SQLite 临时文件 + Fastify inject；外部接口全 mock
pnpm typecheck
pnpm build
```

## 当前进度

- 已完成：数据库 schema（39 张表，SQLite + PostgreSQL 两套）、迁移、用户名密码登录、会话、Fastify API、mock 适配器。
- 规则引擎已覆盖：指标聚合、两条 CPA 线、TACOS、否词三类候选与保护、竞价、广告位、预算、补偿、变更单轮次与状态机、执行器规范化比较。
- 当前页面阶段：登录、总览、AI 提案已组件化实现；搜索词、广告管理、知识库、Listing & VOC、设置显示阶段占位页。
- 单元测试：`src/**/*.test.ts`；集成测试：`src/integration/**/*.int.test.ts`。运行命令见上。
- 外部 Ads/SP-API、领星、西柚、sorftime、LLM、对象存储都通过 mock adapter；执行器不会向 Amazon 写入。

## 部署

临时本机部署目录为 `D:\server`，只监听 `127.0.0.1:3000`，使用 SQLite 文件库与 mock 对象存储。阿里云正式环境仍计划使用 PostgreSQL 16 与 MinIO 私有桶；大陆域名上线前需完成 ICP 备案。
