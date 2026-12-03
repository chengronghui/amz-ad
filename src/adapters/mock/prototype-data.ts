import data from '../../mock/data/prototype.json' with { type: 'json' };

export interface PrototypeProposal {
  id: string;
  term: string;
  type: string;
  scope: string;
  scopeSub: string;
  product: string;
  asin: string;
  thumb: string;
  thumbClass: string;
  clicks: number;
  orders: number;
  spend: number;
  urgency: string;
  reason: string;
  setting: string;
}

export interface PrototypeSearchTerm {
  term: string;
  type: string;
  root: string;
  impressions: number;
  clicks: number;
  spend: number;
  orders: number;
  acos: number;
  sources: number;
  children: Array<{
    campaign: string;
    adGroup: string;
    match: string;
    clicks: number;
    spend: number;
    orders: number;
    bid: number;
    status: string;
  }>;
}

export interface PrototypeCampaign {
  id: string;
  status: string;
  spend: string;
  orders: string;
  cpa: string;
  acos: string;
  budget: string;
  strategy: string;
  groups: string;
}

export interface PrototypeData {
  PROPOSAL_SEED: PrototypeProposal[];
  IGNORED_ARCHIVE: Array<Record<string, string>>;
  SEARCH_TERMS: PrototypeSearchTerm[];
  CAMPAIGNS: Record<string, PrototypeCampaign>;
  KB_PRODUCTS: Array<Record<string, unknown>>;
  LISTING_MODULES: Record<string, Record<string, unknown>>;
  REPORTS: Record<string, Record<string, unknown>>;
  VIEW_META: Record<string, Record<string, string>>;
  ADS: Record<string, Record<string, unknown>>;
}

export const prototypeData = data as unknown as PrototypeData;
