# Ads Copilot 页面与接口测试报告

- **日期**：2026/12/1 10:11:05（Asia/Shanghai）
- **测试范围**：第一阶段页面（登录、总览、AI 提案）与当前已注册 API；全部外部服务使用 mock
- **总体结论**：**通过（当前分步范围）**
- **测试方式**：Vitest 单元测试、临时 SQLite 集成测试、Playwright Chromium 浏览器 E2E

## 摘要

| 类型 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|
| 单元测试 | 162 | 0 | 0 |
| 集成测试 | 6 | 0 | 0 |
| 页面/API E2E | 4 | 0 | 0 |
| **合计** | **172** | **0** | **0** |

## 编译验证

| 检查 | 结果 |
|---|---|
| pnpm typecheck | 通过 |
| pnpm build | 通过 |
| 测试框架 | Vitest + Playwright Test；配置 vitest.config.ts、vitest.integration.config.ts、playwright.config.ts |
| 冒烟测试 | 通过：/health 与首页可达且首页包含 Ads Copilot 标题（http://127.0.0.1:3000） |

## 单元测试（UT）

- 测试文件：16 个
- 结果：162 通过，0 失败
- 测试文件清单：
  - src/config.test.ts（3 项）
  - src/auth/password.test.ts（6 项）
  - src/auth/service.test.ts（12 项）
  - src/auth/session.test.ts（5 项）
  - src/rules/bidding.test.ts（23 项）
  - src/rules/budget.test.ts（10 项）
  - src/rules/change-orders.test.ts（13 项）
  - src/rules/compensation.test.ts（10 项）
  - src/rules/cpa.test.ts（14 项）
  - src/rules/executor.test.ts（10 项）
  - src/rules/metrics.test.ts（9 项）
  - src/rules/negative-keywords.test.ts（24 项）
  - src/rules/placement.test.ts（13 项）
  - src/rules/tacos.test.ts（5 项）
  - src/adapters/mock/external.test.ts（3 项）
  - src/db/sqlite/migration-converter.test.ts（2 项）

## 集成测试（IT）

- 测试文件：src/integration/workspace.int.test.ts
- 结果：6 通过，0 失败
- 覆盖：SQLite schema/bootstrap、登录/会话、总览与 mock 数据、搜索词/广告活动、提案审批与忽略、Listing 诊断任务。
- 数据库：每项测试使用隔离的临时 SQLite 文件；外部接口不访问真实服务。

## 页面渲染与浏览器 E2E

- 测试文件：src/e2e/workspace.e2e.spec.ts
- 浏览器：Chromium（Playwright）
- 结果：4 通过，0 失败；耗时 5 秒
- 用例：
  - [x] render smoke: login form is visible and invalid credentials show an error（597 ms）
  - [x] proposal workflow: pending row is approved manually and another is ignored（1655 ms）
  - [x] all seven navigation views render visible content（737 ms）
  - [x] all registered API routes connect and preserve response formats（125 ms）
- 渲染冒烟：登录表单、总览关键卡片、提案表格，以及 7 个导航目标均有可见 DOM 内容；未实现的后 5 个视图按本轮分步范围呈占位页。
- 用户流程：错误密码提示、有效登录、采纳/忽略提案、各状态页签渲染。

## API 全栈连通性覆盖表

| Method | Path | Expected | Actual | Result |
|---|---|---:|---:|---|
| GET | /health | 200 | 200 | PASS |
| GET | /api/dashboard | 401 | 401 | PASS |
| POST | /api/auth/login | 200 | 200 | PASS |
| GET | /api/auth/me | 200 | 200 | PASS |
| GET | /api/dashboard | 200 | 200 | PASS |
| GET | /api/proposals?status=pending | 200 | 200 | PASS |
| GET | /api/proposals?status=processed | 200 | 200 | PASS |
| GET | /api/proposals?status=ignored | 200 | 200 | PASS |
| POST | /api/proposals/p3/approve | 200 | 200 | PASS |
| POST | /api/proposals/p4/ignore | 200 | 200 | PASS |
| POST | /api/proposals/batch | 200 | 200 | PASS |
| GET | /api/search-terms?days=7 | 200 | 200 | PASS |
| GET | /api/ads/tabs | 200 | 200 | PASS |
| GET | /api/ads/campaigns | 200 | 200 | PASS |
| GET | /api/knowledge | 200 | 200 | PASS |
| GET | /api/listing | 200 | 200 | PASS |
| POST | /api/listing/diagnostics | 202 | 202 | PASS |
| GET | /api/settings | 200 | 200 | PASS |
| PUT | /api/settings/threshold | 200 | 200 | PASS |
| POST | /api/settings/executor | 200 | 200 | PASS |
| POST | /api/sync/mock | 200 | 200 | PASS |
| POST | /api/auth/logout | 204 | 204 | PASS |
| GET | /api/auth/me | 401 | 401 | PASS |

- 已覆盖 23 次 API 调用，23 次状态符合预期。
- 未提供 OpenAPI contract 文件；覆盖矩阵基于当前 Fastify 路由清单，不含尚未实现的后续阶段接口。

## 发现与处理

1. **已修复（中）**：前端 API helper 对无 body 的 POST 仍发送 Content-Type: application/json，Fastify 返回 400。改为仅在有 body 时设置该头，E2E 采纳/忽略流程复测通过。
2. **测试断言调整**：提案状态切换后等待列表完成刷新，避免读取旧 tab 的残留 DOM；修正后页面流程通过。
3. **未解决缺陷**：无

## 未执行范围

- 性能/负载测试：本次未执行。
- 专项安全扫描/越权角色测试：单用户无角色设计，本次未执行；未登录保护由 E2E 覆盖。
- 代码覆盖率：本次未采集。
- 后 5 个导航视图目前是阶段占位页，未按完整业务功能验收。

## 产物

- Playwright HTML 报告：test-results/playwright-report/index.html
- Playwright JSON：test-results/playwright-results.json
- API 覆盖数据：test-results/api-coverage.json
- 本报告 HTML：docs/test-reports/qa-report.html
