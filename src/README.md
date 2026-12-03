# src 代码说明

亚马逊 AI 广告运营工作台的第一阶段实现：**单个 Fastify 进程 + SQLite 文件库**。
所有外部系统（Amazon Ads、SP-API、领星 ERP、西柚、sorftime、LLM、对象存储）均为进程内 mock，
不发起任何真实网络调用。

产品范围见 `docs/sa/prd.md`，规则与阈值见 `docs/sa/rules.md`，表结构见 `docs/sa/data-model.md`。

## 技术栈

| 层 | 选型 | 说明 |
|---|---|---|
| 运行时 | Node.js 22.5+（当前 24） | TypeScript ESM，相对 import 带 `.js` 后缀 |
| HTTP | Fastify 5 | `@fastify/cookie`、`@fastify/helmet`、`@fastify/static` |
| 参数校验 | Zod | 路由内 `safeParse`，失败返回 400 |
| 数据库 | `node:sqlite` | 运行时真实持久化，参数化 SQL |
| ORM / 迁移 | drizzle-orm、drizzle-kit、pg | 仅维护 PostgreSQL schema 与迁移，运行时不经过它 |
| 前端 | React 19 + Vite 8 | 构建产物由 Fastify 托管 |
| 测试 | Vitest、Playwright | 单元、集成（inject）、浏览器 E2E |

## 运行形态

```
浏览器
  │ http://127.0.0.1:3000
  ▼
┌──────────────────────────────────────┐
│ 单个 Node 进程（Fastify）             │
│  ├─ 路由 + 会话鉴权（guard）          │
│  ├─ 规则引擎（纯函数）                │
│  ├─ WorkspaceService                  │
│  │    └─ mock adapters（进程内内存）  │
│  └─ dist/web 静态页面                 │
└──────────────────────────────────────┘
  │
  ▼
data/amz-ad.sqlite（部署时在 D:\server\data）
```

无独立 worker、无消息队列；PostgreSQL/MinIO 容器仅后续阶段使用。

## 目录职责

| 路径 | 职责 |
|---|---|
| `adapters/` | 外部系统接口契约（`contracts.ts`）与 mock 实现（`mock/`），业务层只依赖接口 |
| `auth/` | scrypt 密码哈希、会话 token 哈希、登录服务、SQLite/PG 两套仓储 |
| `config.ts` | Zod 校验环境变量，缺失或格式错误时启动即失败 |
| `db/` | `schema/` PostgreSQL 表定义，`drizzle/` 迁移，`sqlite/` 运行时与 PG→SQLite DDL 转换 |
| `http/` | Fastify 装配（`app.ts`）、路由、鉴权 guard、启动与优雅退出（`server.ts`） |
| `rules/` | 规则引擎纯函数：指标、CPA、TACOS、否词、竞价、广告位、预算、补偿、变更单、执行器 |
| `services/` | 业务编排：种子数据、mock 同步、读模型、提案状态流转、阈值与开关 |
| `web/` | React 页面（`ui/App.tsx`）与样式 |
| `integration/`、`e2e/` | 接口集成测试、浏览器 E2E、QA 报告生成 |
| `mock/` | 从 `prototype/index.html` 提取的静态数据（`data/prototype.json`）与提取脚本 |

## 真实实现 vs mock

- **真实**：HTTP 服务、登录/会话、SQLite 建表与读写、规则引擎、前端、测试链路。
- **mock**：Ads、ERP、LLM、SP-API、关键词反查、评论、竞品、对象存储（`adapters/mock/`）。
- **静态原型数据**：`GET /api/ads/tabs`、`/api/knowledge`、`/api/listing` 的 `modules`/`reports`
  直接返回 `prototype.json`，不查库。
- **执行器**：仅修改开关值，响应中 `externalExecution` 恒为 `false`，不会向 Amazon 写入。

数据流向：启动时 `WorkspaceService.initialize()` 把 mock 数据写入 SQLite，
之后看板、搜索词、广告活动等查询均读库。

## 关键约定

- 相对 import 必须带 `.js` 后缀（ESM/NodeNext）。
- SQL 一律参数化，禁止拼接外部输入；批量同步使用事务。
- 错误响应统一 `{ "error": "code" }`，常见码：`invalid_request`、`unauthenticated`、
  `invalid_credentials`、`proposal_not_pending`、`confirmation_required`。
- 时间统一存 UTC ISO 字符串；界面中文；默认市场 `US`、币种 `USD`。
- 测试命名：`*.test.ts`（单元）、`*.int.test.ts`（集成）、`*.e2e.spec.ts`（浏览器）。
- 服务只监听 `127.0.0.1`，所有外部依赖 mock，不读取生产凭证。

## 常用命令

```bash
pnpm install

pnpm dev:api          # 仅后端（3000）
pnpm dev              # Vite 前端（5173，代理 /api 到 3000）

pnpm build            # 编译服务端 + 构建前端
pnpm start            # node dist/http/server.js

pnpm test             # Vitest 单元测试
pnpm test:integration # SQLite 临时库 + Fastify inject
pnpm test:e2e         # Playwright 浏览器 E2E（需先 pnpm exec playwright install chromium）
pnpm qa               # 编译→构建→冒烟→UT→IT→E2E→生成测试报告
```

## 扩展点

- **接真实外部服务**：实现 `adapters/contracts.ts` 中的接口，在 `http/server.ts`
  按环境变量选择 mock/live 实现，业务层无需改动。
- **启用 PostgreSQL**：补齐 `createAuthRepository` 之外的 workspace 仓储，并放开
  `DATABASE_DRIVER=postgres`（当前会明确抛错）。
- **新增页面/接口**：`web/ui/App.tsx` 增加视图 → `http/routes/workspace.ts` 注册路由 →
  `services/workspace.ts` 补业务方法。

## 已知限制

- PostgreSQL 运行时不支持；`createMockAdapters()` 尚未接线（`WorkspaceService` 直接实例化 mock）。
- 搜索词、广告管理、知识库、Listing & VOC、设置仍为阶段占位页。
- 无角色/菜单/数据权限，无任务队列，无限流，无 CORS（同源部署）。
