export interface ExternalAdapter {
  readonly mode: 'mock' | 'live';
}

export interface AdDailyRow {
  date: string;
  campaignId: string;
  campaignName: string;
  adGroupId: string;
  adGroupName: string;
  targetId: string;
  targetText: string;
  matchType: string;
  searchTerm: string;
  impressions: number;
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
}

export interface AdsAdapter extends ExternalAdapter {
  getSearchTermRows(storeId: string, marketplace: string, date: string): Promise<AdDailyRow[]>;
  getCampaigns(storeId: string, marketplace: string): Promise<MockCampaign[]>;
}

export interface MockCampaign {
  campaignId: string;
  name: string;
  status: string;
  dailyBudget: number;
  spend: number;
  orders: number;
  cpa: number | null;
  acos: number | null;
}

export interface ErpDailySummary extends ExternalAdapter {
  getDailySummary(storeId: string, marketplace: string, date: string): Promise<{
    totalOrders: number;
    totalSales: number;
    currency: string;
  }>;
}

export interface SpApiAdapter extends ExternalAdapter {
  getListing(asin: string, marketplace: string): Promise<{ asin: string; title: string; bullets: string[] }>;
}

export interface KeywordResearchAdapter extends ExternalAdapter {
  reverseAsin(asin: string, marketplace: string): Promise<Array<{ keyword: string; searchVolume: number; organicRank: number | null }>>;
}

export interface ReviewAdapter extends ExternalAdapter {
  getReviews(asin: string, marketplace: string, limit: number): Promise<Array<{ rating: number; title: string; body: string }>>;
}

export interface CompetitorAdapter extends ExternalAdapter {
  getCompetitors(asin: string, marketplace: string): Promise<Array<{ asin: string; price: number; rating: number }>>;
}

export interface LlmAdapter extends ExternalAdapter {
  explainProposal(term: string, evidence: { clicks: number; spend: number; orders: number }): Promise<string>;
}

export interface ObjectStorageAdapter extends ExternalAdapter {
  put(key: string, data: Uint8Array, contentType: string): Promise<string>;
  get(key: string): Promise<Uint8Array | null>;
}
