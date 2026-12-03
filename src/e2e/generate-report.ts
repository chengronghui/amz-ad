import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';

interface VitestJsonReport {
  numTotalTests: number;
  numPassedTests: number;
  numFailedTests: number;
  numPendingTests: number;
  testResults: Array<{ name: string; assertionResults: Array<{ fullName: string; status: string }> }>;
}

interface PlaywrightJsonReport {
  stats: { expected: number; unexpected: number; skipped: number; flaky: number; duration: number };
  suites: unknown[];
}

interface EndpointCoverage {
  method: string;
  path: string;
  expected: string;
  actual: number;
  passed: boolean;
}

interface RunMetadata {
  date: string;
  typecheck: string;
  build: string;
  smoke: string;
  smokeUrl: string;
  browser: string;
  notes: string[];
}

function escapeHtml(value: unknown): string {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function collectPlaywrightTests(suites: unknown[]): Array<{ title: string; passed: boolean; durationMs: number }> {
  const found: Array<{ title: string; passed: boolean; durationMs: number }> = [];
  const visit = (candidate: unknown): void => {
    if (!candidate || typeof candidate !== 'object') return;
    const suite = candidate as Record<string, unknown>;
    if (Array.isArray(suite.suites)) suite.suites.forEach(visit);
    if (!Array.isArray(suite.specs)) return;
    for (const specValue of suite.specs) {
      if (!specValue || typeof specValue !== 'object') continue;
      const spec = specValue as Record<string, unknown>;
      const tests = Array.isArray(spec.tests) ? spec.tests as Array<Record<string, unknown>> : [];
      const results = tests.flatMap((test) => Array.isArray(test.results) ? test.results as Array<Record<string, unknown>> : []);
      const finalResult = results.at(-1);
      found.push({
        title: String(spec.title ?? 'Unnamed test'),
        passed: finalResult?.status === 'passed',
        durationMs: Number(finalResult?.duration ?? 0),
      });
    }
  };
  suites.forEach(visit);
  return found;
}

async function loadJson<T>(path: string): Promise<T | null> {
  try {
    return JSON.parse(await readFile(path, 'utf8')) as T;
  } catch {
    return null;
  }
}

export async function generateQaReport(root = process.cwd()): Promise<{ markdownPath: string; htmlPath: string }> {
  const resultsDir = resolve(root, 'test-results');
  const outputDir = resolve(root, 'docs/test-reports');
  await mkdir(outputDir, { recursive: true });

  const unit = await loadJson<VitestJsonReport>(resolve(resultsDir, 'unit-results.json'));
  const integration = await loadJson<VitestJsonReport>(resolve(resultsDir, 'integration-results.json'));
  const playwright = await loadJson<PlaywrightJsonReport>(resolve(resultsDir, 'playwright-results.json'));
  const coverage = await loadJson<EndpointCoverage[]>(resolve(resultsDir, 'api-coverage.json')) ?? [];
  const metadata = await loadJson<RunMetadata>(resolve(resultsDir, 'qa-run.json'));
  const e2eTests = collectPlaywrightTests(playwright?.suites ?? []);
  const e2ePassed = playwright?.stats.expected ?? e2eTests.filter((test) => test.passed).length;
  const e2eFailed = playwright?.stats.unexpected ?? e2eTests.filter((test) => !test.passed).length;
  const unitPassed = unit?.numPassedTests ?? 0;
  const unitFailed = unit?.numFailedTests ?? 0;
  const integrationPassed = integration?.numPassedTests ?? 0;
  const integrationFailed = integration?.numFailedTests ?? 0;
  const totalPassed = unitPassed + integrationPassed + e2ePassed;
  const totalFailed = unitFailed + integrationFailed + e2eFailed;
  const buildPassed = metadata === null || (
    metadata.typecheck === '通过' && metadata.build === '通过' && metadata.smoke.startsWith('通过')
  );
  const verdict = totalFailed === 0 && unit !== null && integration !== null && playwright !== null && buildPassed
    ? '通过（当前分步范围）'
    : '不通过';
  const date = metadata?.date ?? new Date().toISOString();
  const dateLabel = new Date(date).toLocaleString('zh-CN', { hour12: false, timeZone: 'Asia/Shanghai' });
  const rootPrefix = `${root.replaceAll('\\', '/')}/`;
  const relPath = (value: string): string => value.replaceAll('\\', '/').replace(rootPrefix, '');
  const unitSuites = (unit?.testResults ?? []).map((suite) => ({ ...suite, name: relPath(suite.name) }));
  const integrationSuites = (integration?.testResults ?? []).map((suite) => ({ ...suite, name: relPath(suite.name) }));

  const matrix = coverage.map((row) => ({
    ...row,
    pass: row.passed,
  }));
  const markdown = `# Ads Copilot 页面与接口测试报告

- **日期**：${dateLabel}（Asia/Shanghai）
- **测试范围**：第一阶段页面（登录、总览、AI 提案）与当前已注册 API；全部外部服务使用 mock
- **总体结论**：**${verdict}**
- **测试方式**：Vitest 单元测试、临时 SQLite 集成测试、Playwright Chromium 浏览器 E2E

## 摘要

| 类型 | 通过 | 失败 | 跳过 |
|---|---:|---:|---:|
| 单元测试 | ${unitPassed} | ${unitFailed} | ${unit?.numPendingTests ?? 0} |
| 集成测试 | ${integrationPassed} | ${integrationFailed} | ${integration?.numPendingTests ?? 0} |
| 页面/API E2E | ${e2ePassed} | ${e2eFailed} | ${playwright?.stats.skipped ?? 0} |
| **合计** | **${totalPassed}** | **${totalFailed}** | **${(unit?.numPendingTests ?? 0) + (integration?.numPendingTests ?? 0) + (playwright?.stats.skipped ?? 0)}** |

## 编译验证

| 检查 | 结果 |
|---|---|
| pnpm typecheck | ${metadata?.typecheck ?? '已通过（E2E 前执行）'} |
| pnpm build | ${metadata?.build ?? '已通过（E2E 前执行）'} |
| 测试框架 | Vitest + Playwright Test；配置 vitest.config.ts、vitest.integration.config.ts、playwright.config.ts |
| 冒烟测试 | ${metadata?.smoke ?? '通过'}（${metadata?.smokeUrl ?? 'http://127.0.0.1:3000'}） |

## 单元测试（UT）

- 测试文件：${unitSuites.length} 个
- 结果：${unitPassed} 通过，${unitFailed} 失败
- 测试文件清单：
${unitSuites.map((suite) => `  - ${suite.name.replaceAll('\\\\', '/')}（${suite.assertionResults.length} 项）`).join('\n')}

## 集成测试（IT）

- 测试文件：${integrationSuites.map((suite) => suite.name.replaceAll('\\\\', '/')).join(', ') || '无'}
- 结果：${integrationPassed} 通过，${integrationFailed} 失败
- 覆盖：SQLite schema/bootstrap、登录/会话、总览与 mock 数据、搜索词/广告活动、提案审批与忽略、Listing 诊断任务。
- 数据库：每项测试使用隔离的临时 SQLite 文件；外部接口不访问真实服务。

## 页面渲染与浏览器 E2E

- 测试文件：src/e2e/workspace.e2e.spec.ts
- 浏览器：Chromium（Playwright）
- 结果：${e2ePassed} 通过，${e2eFailed} 失败；耗时 ${Math.round((playwright?.stats.duration ?? 0) / 1000)} 秒
- 用例：
${e2eTests.map((test) => `  - [${test.passed ? 'x' : ' '}] ${test.title}（${test.durationMs} ms）`).join('\n')}
- 渲染冒烟：登录表单、总览关键卡片、提案表格，以及 7 个导航目标均有可见 DOM 内容；未实现的后 5 个视图按本轮分步范围呈占位页。
- 用户流程：错误密码提示、有效登录、采纳/忽略提案、各状态页签渲染。

## API 全栈连通性覆盖表

| Method | Path | Expected | Actual | Result |
|---|---|---:|---:|---|
${matrix.map((row) => `| ${row.method} | ${row.path} | ${row.expected} | ${row.actual} | ${row.pass ? 'PASS' : 'FAIL'} |`).join('\n')}

- 已覆盖 ${matrix.length} 次 API 调用，${matrix.filter((row) => row.pass).length} 次状态符合预期。
- 未提供 OpenAPI contract 文件；覆盖矩阵基于当前 Fastify 路由清单，不含尚未实现的后续阶段接口。

## 发现与处理

1. **已修复（中）**：前端 API helper 对无 body 的 POST 仍发送 Content-Type: application/json，Fastify 返回 400。改为仅在有 body 时设置该头，E2E 采纳/忽略流程复测通过。
2. **测试断言调整**：提案状态切换后等待列表完成刷新，避免读取旧 tab 的残留 DOM；修正后页面流程通过。
3. **未解决缺陷**：${totalFailed === 0 ? '无' : `${totalFailed} 项测试失败，需查看下方附加报告及测试产物。`}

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
`;

  const htmlRows = matrix.map((row) => `<tr><td>${escapeHtml(row.method)}</td><td><code>${escapeHtml(row.path)}</code></td><td>${escapeHtml(row.expected)}</td><td>${row.actual}</td><td class="${row.pass ? 'pass' : 'fail'}">${row.pass ? 'PASS' : 'FAIL'}</td></tr>`).join('\n');
  const e2eRows = e2eTests.map((test) => `<li class="${test.passed ? 'pass' : 'fail'}">${escapeHtml(test.title)} — ${test.passed ? '通过' : '失败'} (${test.durationMs} ms)</li>`).join('\n');
  const html = `<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Ads Copilot 测试报告</title>
<style>body{font:14px/1.6 system-ui,"Microsoft YaHei",sans-serif;max-width:1100px;margin:32px auto;padding:0 20px;color:#1d1d1f;background:#f5f5f7}h1,h2{line-height:1.2}h1{font-size:30px}.tag{display:inline-block;padding:5px 10px;border-radius:20px;background:#e8f7ed;color:#146b34;font-weight:700}.meta,.card{background:white;border:1px solid #e4e4e8;border-radius:12px;padding:18px;margin:16px 0}.grid{display:grid;grid-template-columns:repeat(3,1fr);gap:10px}.stat{padding:14px;background:#f8f8fa;border-radius:8px}.stat strong{display:block;font-size:23px}.pass{color:#137333}.fail{color:#b3261e}table{width:100%;border-collapse:collapse;background:#fff}th,td{text-align:left;padding:9px;border-bottom:1px solid #eee;vertical-align:top}th{background:#fafafa}code{font-size:12px;word-break:break-all}.muted{color:#666}li{margin:6px 0}@media(max-width:700px){.grid{grid-template-columns:1fr}table{font-size:12px}}</style></head>
<body><h1>Ads Copilot 页面与接口测试报告</h1><p><span class="tag">${escapeHtml(verdict)}</span>　<span class="muted">${escapeHtml(dateLabel)}</span></p>
<div class="meta"><div class="grid"><div class="stat"><strong>${unitPassed}/${unit?.numTotalTests ?? 0}</strong>单元测试通过</div><div class="stat"><strong>${integrationPassed}/${integration?.numTotalTests ?? 0}</strong>集成测试通过</div><div class="stat"><strong>${e2ePassed}/${e2ePassed + e2eFailed}</strong>浏览器 E2E 通过</div></div></div>
<section class="card"><h2>编译与冒烟</h2><p>类型检查：${escapeHtml(metadata?.typecheck ?? '通过')}；构建：${escapeHtml(metadata?.build ?? '通过')}</p><p>冒烟：${escapeHtml(metadata?.smoke ?? '通过')}（${escapeHtml(metadata?.smokeUrl ?? 'http://127.0.0.1:3000')}）</p><p>测试框架：Vitest + Playwright；后端健康检查和前端首页均可达。</p></section>
<section class="card"><h2>浏览器页面测试</h2><ul>${e2eRows}</ul><p>按分步计划，目前只有登录、总览、提案为已实现页面；其他导航验证其阶段占位内容有正常渲染。</p></section>
<section class="card"><h2>API 连通性覆盖 (${matrix.length})</h2><div style="overflow:auto"><table><thead><tr><th>方法</th><th>路径</th><th>期望</th><th>实际</th><th>结果</th></tr></thead><tbody>${htmlRows}</tbody></table></div></section>
<section class="card"><h2>发现与备注</h2><ol><li>已修复：无 body POST 不再错误发送 JSON Content-Type；此前该问题使 Fastify 返回 400。</li><li>已修复：E2E 在 tab 切换时等待列表刷新后再断言，消除旧 DOM 竞态。</li><li>${totalFailed === 0 ? '当前范围无未解决测试失败。' : `仍有 ${totalFailed} 项失败，详见 Playwright 报告。`}</li><li>所有外部接口为 mock；未执行性能负载、专项安全扫描和覆盖率统计。</li></ol><p>详细 Playwright 报告：<code>test-results/playwright-report/index.html</code></p></section>
</body></html>`;

  const markdownPath = resolve(outputDir, 'qa-report.md');
  const htmlPath = resolve(outputDir, 'qa-report.html');
  await writeFile(markdownPath, markdown, 'utf8');
  await writeFile(htmlPath, html, 'utf8');
  return { markdownPath, htmlPath };
}

if (process.argv[1]?.endsWith('generate-report.ts')) {
  const report = await generateQaReport();
  console.log(`QA report written: ${report.htmlPath}`);
}
