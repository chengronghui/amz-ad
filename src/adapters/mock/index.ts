import { MockAdsAdapter } from './ads.js';
import {
  MockCompetitorAdapter,
  MockErpAdapter,
  MockKeywordResearchAdapter,
  MockLlmAdapter,
  MockObjectStorageAdapter,
  MockReviewAdapter,
  MockSpApiAdapter,
} from './external.js';

export function createMockAdapters() {
  return {
    ads: new MockAdsAdapter(),
    spApi: new MockSpApiAdapter(),
    erp: new MockErpAdapter(),
    keywordResearch: new MockKeywordResearchAdapter(),
    reviews: new MockReviewAdapter(),
    competitors: new MockCompetitorAdapter(),
    llm: new MockLlmAdapter(),
    objectStorage: new MockObjectStorageAdapter(),
  };
}
