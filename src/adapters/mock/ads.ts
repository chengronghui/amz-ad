import type { AdsAdapter, AdDailyRow, MockCampaign } from '../contracts.js';
import { prototypeData } from './prototype-data.js';

const campaignEntries = Object.entries(prototypeData.CAMPAIGNS);
const campaignIds = new Map(campaignEntries.map(([name, campaign]) => [name, campaign.id]));

function parseMoney(value: string): number {
  const parsed = Number(value.replace(/[^\d.-]/g, ''));
  return Number.isFinite(parsed) ? parsed : 0;
}

function parsePercent(value: string): number | null {
  const parsed = Number(value.replace('%', ''));
  return Number.isFinite(parsed) ? parsed / 100 : null;
}

export class MockAdsAdapter implements AdsAdapter {
  readonly mode = 'mock' as const;

  async getSearchTermRows(_storeId: string, _marketplace: string, date: string): Promise<AdDailyRow[]> {
    const rows: AdDailyRow[] = [];
    for (const [termIndex, term] of prototypeData.SEARCH_TERMS.entries()) {
      const totalClicks = term.children.reduce((sum, item) => sum + item.clicks, 0) || 1;
      for (const [childIndex, child] of term.children.entries()) {
        const campaignId = campaignIds.get(child.campaign) ?? `mock-campaign-${childIndex + 1}`;
        rows.push({
          date,
          campaignId,
          campaignName: child.campaign,
          adGroupId: `${campaignId}-ag-${childIndex + 1}`,
          adGroupName: child.adGroup,
          targetId: `${campaignId}-target-${termIndex + 1}-${childIndex + 1}`,
          targetText: term.term,
          matchType: child.match,
          searchTerm: term.term,
          impressions: Math.round(term.impressions * child.clicks / totalClicks),
          clicks: child.clicks,
          spend: child.spend,
          orders: child.orders,
          sales: term.acos > 0 ? child.spend / (term.acos / 100) : 0,
        });
      }
    }
    return rows;
  }

  async getCampaigns(_storeId: string, _marketplace: string): Promise<MockCampaign[]> {
    return campaignEntries.map(([name, campaign]) => ({
      campaignId: campaign.id,
      name,
      status: campaign.status,
      dailyBudget: parseMoney(campaign.budget),
      spend: parseMoney(campaign.spend),
      orders: parseMoney(campaign.orders),
      cpa: parseMoney(campaign.cpa),
      acos: parsePercent(campaign.acos),
    }));
  }
}
