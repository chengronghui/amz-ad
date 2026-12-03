import { spawnSync } from 'node:child_process';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { generateQaReport } from './generate-report.js';

interface QaMetadata {
  date: string;
  typecheck: string;
  build: string;
  smoke: string;
  smokeUrl: string;
  browser: string;
  notes: string[];
}

const root = process.cwd();
const outputDir = resolve(root, 'test-results');
await mkdir(outputDir, { recursive: true });
const metadata: QaMetadata = {
  date: new Date().toISOString(),
  typecheck: '未执行',
  build: '未执行',
  smoke: '未执行',
  smokeUrl: 'http://127.0.0.1:3000',
  browser: 'Playwright Chromium',
  notes: [],
};

async function saveMetadata(): Promise<void> {
  await writeFile(resolve(outputDir, 'qa-run.json'), `${JSON.stringify(metadata, null, 2)}\n`, 'utf8');
}

function runPnpm(args: string[]): number {
  const command = process.platform === 'win32' ? 'pnpm.cmd' : 'pnpm';
  const result = spawnSync(command, args, { cwd: root, env: process.env, stdio: 'inherit', shell: process.platform === 'win32' });
  if (result.error) {
    console.error(result.error);
    return 1;
  }
  return result.status ?? 1;
}

async function writeEarlyReport(): Promise<void> {
  await saveMetadata();
  const report = await generateQaReport(root);
  console.log(`QA report: ${report.htmlPath}`);
}

console.log('QA step 1/5: typecheck');
const typecheckExit = runPnpm(['typecheck']);
metadata.typecheck = typecheckExit === 0 ? '通过' : `失败（exit ${typecheckExit}）`;
await saveMetadata();
if (typecheckExit !== 0) {
  metadata.build = '跳过（类型检查失败）';
  metadata.smoke = '跳过（类型检查失败）';
  metadata.notes.push('编译/类型检查失败，后续测试按门禁跳过。');
  await writeEarlyReport();
  process.exitCode = typecheckExit;
} else {
  console.log('QA step 2/5: build');
  const buildExit = runPnpm(['build']);
  metadata.build = buildExit === 0 ? '通过' : `失败（exit ${buildExit}）`;
  await saveMetadata();
  if (buildExit !== 0) {
    metadata.smoke = '跳过（构建失败）';
    metadata.notes.push('构建失败，后续测试按门禁跳过。');
    await writeEarlyReport();
    process.exitCode = buildExit;
  } else {
    console.log('QA step 3/5: smoke test deployed entry points');
    try {
      const [health, home] = await Promise.all([
        fetch(`${metadata.smokeUrl}/health`, { signal: AbortSignal.timeout(8_000) }),
        fetch(metadata.smokeUrl, { signal: AbortSignal.timeout(8_000) }),
      ]);
      const html = await home.text();
      if (!health.ok || !home.ok || !html.includes('Ads Copilot')) {
        throw new Error(`health=${health.status}, home=${home.status}, titleFound=${html.includes('Ads Copilot')}`);
      }
      metadata.smoke = '通过：/health 与首页可达且首页包含 Ads Copilot 标题';
    } catch (error) {
      metadata.smoke = `失败：${error instanceof Error ? error.message : String(error)}`;
      metadata.notes.push('冒烟测试失败，后续测试按门禁跳过。');
    }
    await saveMetadata();

    if (!metadata.smoke.startsWith('通过')) {
      await writeEarlyReport();
      process.exitCode = 1;
    } else {
      console.log('QA step 4/5: unit and integration tests');
      const unitExit = runPnpm(['exec', 'vitest', 'run', '--reporter=json', '--outputFile=test-results/unit-results.json']);
      const integrationExit = runPnpm([
        'exec', 'vitest', 'run',
        '--config', 'vitest.integration.config.ts',
        '--reporter=json', '--outputFile=test-results/integration-results.json',
      ]);
      console.log('QA step 5/5: browser E2E and API connectivity');
      const e2eExit = runPnpm(['test:e2e']);
      await saveMetadata();
      const report = await generateQaReport(root);
      console.log(`HTML report: ${report.htmlPath}`);
      console.log(`Markdown report: ${report.markdownPath}`);
      if (unitExit !== 0 || integrationExit !== 0 || e2eExit !== 0) process.exitCode = 1;
    }
  }
}
