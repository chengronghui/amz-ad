export interface RawMetrics {
  impressions: number;
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
}

export interface ComputedMetrics {
  ctr: number | null;
  cvr: number | null;
  cpc: number | null;
  cpa: number | null;
  acos: number | null;
  roas: number | null;
}

export type Trend = 'drop' | 'stable' | 'rising' | 'chasing' | 'leading';

export type Urgency = 'observe' | 'warning' | 'urgent';

export type CpaZone = 'scale' | 'hold' | 'reduce' | 'manual' | 'unknown';

export type ChangeOrderStatus =
  | 'pending'
  | 'approved'
  | 'manual_adopted'
  | 'ignored'
  | 'expired'
  | 'executing'
  | 'effective'
  | 'failed'
  | 'rolling_back'
  | 'rolled_back';

export const ZERO_METRICS: RawMetrics = {
  impressions: 0,
  clicks: 0,
  spend: 0,
  orders: 0,
  sales: 0,
};
