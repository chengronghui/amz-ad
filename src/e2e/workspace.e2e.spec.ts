import { mkdirSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, test, type APIRequestContext, type Page } from '@playwright/test';

const username = process.env.E2E_USERNAME ?? 'e2e-admin';
const password = process.env.E2E_PASSWORD ?? 'E2E-only-secure-123!';
const coverage: Array<{ method: string; path: string; expected: string; actual: number; passed: boolean }> = [];

async function loginThroughPage(page: Page): Promise<void> {
  await page.getByLabel('用户名').fill(username);
  await page.getByLabel('密码').fill(password);
  await page.getByRole('button', { name: '登录' }).click();
  await expect(page.getByRole('heading', { name: '早上好。' })).toBeVisible();
}

async function capture(
  request: APIRequestContext,
  method: 'get' | 'post' | 'put',
  path: string,
  expectedStatus: number,
  data?: unknown,
) {
  const response = await request[method](path, data === undefined ? undefined : { data });
  const passed = response.status() === expectedStatus;
  coverage.push({ method: method.toUpperCase(), path, expected: String(expectedStatus), actual: response.status(), passed });
  expect(response.status(), `${method.toUpperCase()} ${path}`).toBe(expectedStatus);
  return response;
}

test.describe('Ads Copilot UI and API end-to-end', () => {
  test('render smoke: login form is visible and invalid credentials show an error', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (error) => pageErrors.push(error.message));
    await page.goto('/');
    await expect(page.locator('body')).not.toBeEmpty();
    await expect(page.getByRole('heading', { name: '登录工作台' })).toBeVisible();
    await expect(page.getByLabel('用户名')).toBeVisible();
    await expect(page.getByLabel('密码')).toBeVisible();

    await page.getByLabel('用户名').fill(username);
    await page.getByLabel('密码').fill('incorrect-e2e-password');
    await page.getByRole('button', { name: '登录' }).click();
    await expect(page.getByRole('alert')).toHaveText('用户名或密码不正确。');

    await page.getByLabel('密码').fill(password);
    await page.getByRole('button', { name: '登录' }).click();
    await expect(page.getByRole('heading', { name: '早上好。' })).toBeVisible();
    await expect(page.locator('.kpi-card')).toHaveCount(4);
    await expect(page.getByText('今日需要决策')).toBeVisible();
    expect(pageErrors).toEqual([]);
  });

  test('proposal workflow: pending row is approved manually and another is ignored', async ({ page }) => {
    await page.goto('/');
    await loginThroughPage(page);
    await page.getByRole('button', { name: 'AI 提案' }).click();
    await expect(page.getByRole('heading', { name: 'AI 提案工作台' })).toBeVisible();

    const rows = page.locator('.proposal-row');
    await expect(rows.first()).toBeVisible();
    const approvedTerm = (await rows.nth(0).locator('.term-cell strong').textContent())?.trim() ?? '';
    const approvedId = await rows.nth(0).getAttribute('data-proposal-id');
    const approveResponsePromise = page.waitForResponse((response) =>
      response.url().endsWith(`/api/proposals/${approvedId}/approve`),
    );
    await rows.nth(0).getByRole('button', { name: '采纳' }).click();
    const approveResponse = await approveResponsePromise;
    expect(approveResponse.status()).toBe(200);
    await page.getByRole('tab', { name: /已处理/ }).click();
    await expect(page.locator('.proposal-row').filter({ hasText: approvedTerm })).toBeVisible();

    await page.getByRole('tab', { name: /待处理/ }).click();
    await expect(page.locator('.proposal-row').filter({ hasText: approvedTerm })).toHaveCount(0);
    const pendingRows = page.locator('.proposal-row');
    const ignoredTerm = (await pendingRows.nth(0).locator('.term-cell strong').textContent())?.trim() ?? '';
    await pendingRows.nth(0).getByRole('button', { name: '忽略' }).click();
    await page.getByRole('tab', { name: /已忽略/ }).click();
    await expect(page.locator('.proposal-row').filter({ hasText: ignoredTerm })).toBeVisible();
  });

  test('all seven navigation views render visible content', async ({ page }) => {
    await page.goto('/');
    await loginThroughPage(page);
    const pages = [
      { nav: '总览', heading: '早上好。', implemented: true },
      { nav: 'AI 提案', heading: 'AI 提案工作台', implemented: true },
      { nav: '搜索词分析', heading: '搜索词分析', implemented: false },
      { nav: '广告管理', heading: '广告管理', implemented: false },
      { nav: '知识库', heading: 'AI 广告知识库', implemented: false },
      { nav: 'Listing & VOC', heading: 'Listing & VOC', implemented: false },
      { nav: '阈值与配置', heading: '阈值与配置', implemented: false },
    ];
    for (const item of pages) {
      await page.getByRole('button', { name: new RegExp(item.nav) }).click();
      await expect(page.getByRole('heading', { name: item.heading })).toBeVisible();
      if (!item.implemented) await expect(page.locator('.future-card')).toBeVisible();
    }
  });

  test('all registered API routes connect and preserve response formats', async ({ request }) => {
    await capture(request, 'get', '/health', 200);
    const unauth = await capture(request, 'get', '/api/dashboard', 401);
    expect((await unauth.json()).error).toBe('unauthenticated');

    const login = await capture(request, 'post', '/api/auth/login', 200, { username, password });
    expect((await login.json()).user.username).toBe(username);
    const me = await capture(request, 'get', '/api/auth/me', 200);
    expect((await me.json()).user.id).toBeTruthy();

    const dashboard = await capture(request, 'get', '/api/dashboard', 200);
    expect((await dashboard.json()).mock).toBe(true);

    const pendingResponse = await capture(request, 'get', '/api/proposals?status=pending', 200);
    const pending = (await pendingResponse.json()).items as Array<{ id: string }>;
    expect(pending.length).toBeGreaterThanOrEqual(3);
    await capture(request, 'get', '/api/proposals?status=processed', 200);
    await capture(request, 'get', '/api/proposals?status=ignored', 200);

    const approved = await capture(request, 'post', `/api/proposals/${pending[0]!.id}/approve`, 200);
    expect((await approved.json()).status).toBe('manual_adopted');
    await capture(request, 'post', `/api/proposals/${pending[1]!.id}/ignore`, 200);
    const batch = await capture(request, 'post', '/api/proposals/batch', 200, {
      action: 'approve',
      ids: [pending[2]!.id],
    });
    expect((await batch.json()).changedCount).toBe(1);

    const search = await capture(request, 'get', '/api/search-terms?days=7', 200);
    expect((await search.json()).items.length).toBeGreaterThan(0);
    expect((await capture(request, 'get', '/api/ads/tabs', 200)).ok()).toBe(true);
    expect((await (await capture(request, 'get', '/api/ads/campaigns', 200)).json()).items.length).toBe(4);
    expect((await (await capture(request, 'get', '/api/knowledge', 200)).json()).items.length).toBe(4);
    expect((await (await capture(request, 'get', '/api/listing', 200)).json()).modules).toBeTruthy();

    const diagnosis = await capture(request, 'post', '/api/listing/diagnostics', 202, {
      asin: 'B0F2K8M1Q7',
      marketplace: 'US',
    });
    expect((await diagnosis.json()).status).toBe('pending');

    const settings = await capture(request, 'get', '/api/settings', 200);
    expect((await settings.json()).executorEnabled).toBe(false);
    await capture(request, 'put', '/api/settings/threshold', 200, { key: 'e2e.threshold', value: 7 });
    await capture(request, 'post', '/api/settings/executor', 200, { enabled: false, confirm: true });
    await capture(request, 'post', '/api/sync/mock', 200, {});

    const logout = await capture(request, 'post', '/api/auth/logout', 204);
    expect(logout.status()).toBe(204);
    const afterLogout = await capture(request, 'get', '/api/auth/me', 401);
    expect((await afterLogout.json()).error).toBe('unauthenticated');

    const output = resolve(process.cwd(), 'test-results/api-coverage.json');
    mkdirSync(resolve(process.cwd(), 'test-results'), { recursive: true });
    writeFileSync(output, `${JSON.stringify(coverage, null, 2)}\n`, 'utf8');
  });
});
