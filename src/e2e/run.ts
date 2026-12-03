import { spawnSync } from 'node:child_process';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { createServer } from 'node:net';
import { generateQaReport } from './generate-report.js';

async function findFreePort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((resolveListen, reject) => {
    server.once('error', reject);
    server.listen(0, '127.0.0.1', () => resolveListen());
  });
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('Failed to allocate E2E port');
  const port = address.port;
  await new Promise<void>((resolveClose, reject) => server.close((error) => error ? reject(error) : resolveClose()));
  return port;
}

const root = process.cwd();
const tempDir = await mkdtemp(join(tmpdir(), 'amz-playwright-e2e-'));
const port = await findFreePort();
const env: NodeJS.ProcessEnv = {
  ...process.env,
  NODE_ENV: 'test',
  E2E_PORT: String(port),
  E2E_SQLITE_PATH: join(tempDir, 'e2e.sqlite'),
  E2E_USERNAME: 'e2e-admin',
  E2E_PASSWORD: 'E2E-only-secure-123!',
};

try {
  const cli = resolve(root, 'node_modules/@playwright/test/cli.js');
  const result = spawnSync(process.execPath, [cli, 'test', '--config=playwright.config.ts'], {
    cwd: root,
    env,
    stdio: 'inherit',
  });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
  const report = await generateQaReport(root);
  console.log(`HTML report: ${report.htmlPath}`);
} finally {
  await rm(tempDir, { recursive: true, force: true });
}
