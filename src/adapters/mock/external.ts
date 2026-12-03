import type {
  CompetitorAdapter,
  ErpDailySummary,
  KeywordResearchAdapter,
  LlmAdapter,
  ObjectStorageAdapter,
  ReviewAdapter,
  SpApiAdapter,
} from '../contracts.js';

export class MockErpAdapter implements ErpDailySummary {
  readonly mode = 'mock' as const;

  async getDailySummary(_storeId: string, marketplace: string, date: string) {
    const seed = date.split('-').reduce((sum, part) => sum + Number(part || 0), 0);
    return {
      totalOrders: 45 + (seed % 25),
      totalSales: 4_200 + (seed % 1_800),
      currency: marketplace === 'UK' ? 'GBP' : 'USD',
    };
  }
}

export class MockLlmAdapter implements LlmAdapter {
  readonly mode = 'mock' as const;

  async explainProposal(term: string, evidence: { clicks: number; spend: number; orders: number }) {
    return `搜索词“${term}”有 ${evidence.clicks} 次点击、${evidence.orders} 单，花费 $${evidence.spend.toFixed(2)}；建议先人工核对匹配场景。`;
  }
}

export class MockSpApiAdapter implements SpApiAdapter {
  readonly mode = 'mock' as const;

  async getListing(asin: string, _marketplace: string) {
    return {
      asin,
      title: 'Mock Listing · 磁吸三合一充电支架',
      bullets: ['桌面与床头场景', '兼容常见手机设备', 'Listing 内容来自 mock'],
    };
  }
}

export class MockKeywordResearchAdapter implements KeywordResearchAdapter {
  readonly mode = 'mock' as const;

  async reverseAsin(_asin: string, _marketplace: string) {
    return [
      { keyword: 'wireless charger stand', searchVolume: 184_200, organicRank: 7 },
      { keyword: 'magnetic phone charger', searchVolume: 96_000, organicRank: 5 },
      { keyword: '3 in 1 charging station', searchVolume: 54_000, organicRank: 9 },
    ];
  }
}

export class MockReviewAdapter implements ReviewAdapter {
  readonly mode = 'mock' as const;

  async getReviews(_asin: string, _marketplace: string, limit: number) {
    return Array.from({ length: Math.min(limit, 3) }, (_, index) => ({
      rating: index === 1 ? 3 : 5,
      title: `Mock review ${index + 1}`,
      body: 'Mock review body; no external review service is called.',
    }));
  }
}

export class MockCompetitorAdapter implements CompetitorAdapter {
  readonly mode = 'mock' as const;

  async getCompetitors(_asin: string, _marketplace: string) {
    return [
      { asin: 'B0MOCK00001', price: 39.99, rating: 4.5 },
      { asin: 'B0MOCK00002', price: 34.99, rating: 4.3 },
    ];
  }
}

export class MockObjectStorageAdapter implements ObjectStorageAdapter {
  readonly mode = 'mock' as const;
  private readonly objects = new Map<string, { bytes: Uint8Array; contentType: string }>();

  async put(key: string, data: Uint8Array, contentType: string): Promise<string> {
    this.objects.set(key, { bytes: new Uint8Array(data), contentType });
    return `mock-private://${key}`;
  }

  async get(key: string): Promise<Uint8Array | null> {
    const object = this.objects.get(key);
    return object ? new Uint8Array(object.bytes) : null;
  }

  getContentType(key: string): string | null {
    return this.objects.get(key)?.contentType ?? null;
  }
}
