import { describe, expect, it } from 'vitest';
import { createMockAdapters } from './index.js';

describe('mock adapter set', () => {
  it('uses mock implementations for every external boundary', async () => {
    const adapters = createMockAdapters();
    expect(Object.values(adapters).every((adapter) => adapter.mode === 'mock')).toBe(true);
    expect(Object.keys(adapters).sort()).toEqual([
      'ads',
      'competitors',
      'erp',
      'keywordResearch',
      'llm',
      'objectStorage',
      'reviews',
      'spApi',
    ]);
  });

  it('returns mock-only data from Ads, SP-API, Lingxing, keyword and review adapters', async () => {
    const adapters = createMockAdapters();
    const ads = await adapters.ads.getSearchTermRows('store', 'US', '2026-12-01');
    expect(ads.length).toBeGreaterThan(0);
    expect(ads[0]?.date).toBe('2026-12-01');
    expect((await adapters.spApi.getListing('B0F2K8M1Q7', 'US')).title).toContain('Mock');
    expect((await adapters.erp.getDailySummary('store', 'US', '2026-12-01')).totalOrders).toBeGreaterThan(0);
    expect((await adapters.keywordResearch.reverseAsin('B0F2K8M1Q7', 'US')).length).toBeGreaterThan(0);
    expect((await adapters.reviews.getReviews('B0F2K8M1Q7', 'US', 10)).length).toBe(3);
    expect((await adapters.competitors.getCompetitors('B0F2K8M1Q7', 'US')).length).toBe(2);
    expect(await adapters.llm.explainProposal('mock keyword', { clicks: 20, spend: 10, orders: 0 })).toContain('mock keyword');
  });

  it('stores object data in a private mock adapter only', async () => {
    const storage = createMockAdapters().objectStorage;
    const path = await storage.put('reports/private.html', new TextEncoder().encode('<p>mock</p>'), 'text/html');
    expect(path).toBe('mock-private://reports/private.html');
    expect(new TextDecoder().decode(await storage.get('reports/private.html'))).toBe('<p>mock</p>');
    expect(await storage.get('missing')).toBeNull();
  });
});
