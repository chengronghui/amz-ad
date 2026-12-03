import type { Trend } from './types.js';

export type BudgetBand = 'too_fast' | 'tight' | 'sufficient' | 'unknown';

export function budgetHours(percentTimeInBudget: number | null): number | null {
  if (percentTimeInBudget === null || !Number.isFinite(percentTimeInBudget)) return null;
  return percentTimeInBudget * 24;
}

export function budgetBand(hours: number | null): BudgetBand {
  if (hours === null || !Number.isFinite(hours)) return 'unknown';
  if (hours < 6) return 'too_fast';
  if (hours < 12) return 'tight';
  return 'sufficient';
}

export interface BudgetIncreaseInput {
  hours: number | null;
  cpa7: number | null;
  cpa14: number | null;
  scaleLine: number | null;
}

export function shouldIncreaseBudget(input: BudgetIncreaseInput): boolean {
  if (input.hours === null || input.scaleLine === null) return false;
  if (input.hours < 6 || input.hours >= 12) return false;
  if (input.cpa7 === null || input.cpa14 === null) return false;
  return input.cpa7 <= input.scaleLine && input.cpa14 <= input.scaleLine;
}

export function increaseBudget(current: number): number {
  return Math.ceil(current * 1.2);
}

export interface ScaleBidInput {
  clicks7: number;
  orders7: number;
  cpa7: number | null;
  orders14: number;
  cpa14: number | null;
  scaleLine: number | null;
}

export function shouldIncreaseBidForScale(input: ScaleBidInput): boolean {
  if (input.scaleLine === null) return false;
  if (input.clicks7 < 15) return false;
  if (input.orders7 < 2 || input.orders14 < 2) return false;
  if (input.cpa7 === null || input.cpa14 === null) return false;
  return input.cpa7 <= input.scaleLine && input.cpa14 <= input.scaleLine;
}

export interface ChaseBidInput {
  trend: Trend;
  orders7: number;
  cpa7: number | null;
  affordableCpa: number | null;
}

export function shouldIncreaseBidForChase(input: ChaseBidInput): boolean {
  if (input.trend !== 'chasing') return false;
  if (input.orders7 < 1) return false;
  if (input.cpa7 === null || input.affordableCpa === null) return false;
  return input.cpa7 <= input.affordableCpa;
}

export interface PlacementPerformance {
  placement: string;
  clicks7: number;
  orders7: number;
  cpa7: number | null;
}

export function pickMainPlacement(
  placements: readonly PlacementPerformance[],
  affordableCpa: number | null,
): PlacementPerformance | null {
  if (affordableCpa === null) return null;
  const totalOrders = placements.reduce((total, item) => total + item.orders7, 0);
  if (totalOrders <= 0) return null;
  const eligible = placements.filter(
    (item) =>
      item.orders7 >= 2 &&
      item.orders7 / totalOrders >= 0.2 &&
      item.cpa7 !== null &&
      item.cpa7 <= affordableCpa,
  );
  if (eligible.length === 0) return null;
  return eligible.reduce((best, item) => (item.orders7 > best.orders7 ? item : best));
}

/**
 * 新加成 = (1 + 旧加成) × 1.15 − 1；单次最多 +30 个点，最少 +5 个点。
 */
export function increasePlacementPct(oldPct: number): number {
  const target = (1 + oldPct) * 1.15 - 1;
  const points = Math.min(30, Math.max(5, (target - oldPct) * 100));
  return oldPct + points / 100;
}

export function increaseBaseBid(current: number, pct = 0.2): number {
  return round2(current * (1 + pct));
}

export function recoverBid(current: number, beforeReduction: number, afterReduction: number): number {
  const proposed = current + (beforeReduction - afterReduction) / 2;
  return round2(Math.min(proposed, current * 1.3));
}

export type BidProtection =
  | 'promotion'
  | 'organic_rising'
  | 'organic_drop'
  | 'injured'
  | 'low_exposure'
  | 'cooldown'
  | 'already_falling'
  | 'better_than_campaign'
  | 'min_spend';

export interface ReduceBidInput {
  cpa7: number | null;
  cpa14: number | null;
  affordableCpa: number | null;
  trend: Trend;
  hasAdSpend: boolean;
  isCoreTerm: boolean;
  clicks7: number;
  orders7: number;
  clicks14: number;
  orders14: number;
  budgetHours: number | null;
  placementPercentages: readonly number[];
  clicks60: number;
  organicRising: boolean;
  injured: boolean;
  inCooldown: boolean;
  avgClicks3: number;
  avgClicks7: number;
  termOrders7: number;
  termAcos7: number | null;
  campaignAcos7: number | null;
  termSpend7: number;
  campaignSpend7: number;
}

export interface ReduceBidDecision {
  wantReduce: boolean;
  reduce: boolean;
  reasons: string[];
  protections: BidProtection[];
}

export function biddingProtections(input: ReduceBidInput): BidProtection[] {
  const protections: BidProtection[] = [];

  if (input.clicks60 < 100 && input.orders7 >= 1) protections.push('promotion');
  if (input.organicRising) protections.push('organic_rising');
  if (input.trend === 'drop') protections.push('organic_drop');
  if (input.injured) protections.push('injured');
  if (input.avgClicks7 < 2) protections.push('low_exposure');
  if (input.inCooldown) protections.push('cooldown');
  if (input.avgClicks7 > 0 && input.avgClicks3 < input.avgClicks7 * 0.4) {
    protections.push('already_falling');
  }
  if (
    input.termOrders7 >= 3 &&
    input.termAcos7 !== null &&
    input.campaignAcos7 !== null &&
    input.termAcos7 < input.campaignAcos7 * 0.9 &&
    input.termSpend7 < input.campaignSpend7 * 0.8
  ) {
    protections.push('better_than_campaign');
  }
  if (input.campaignSpend7 / 7 < 5) protections.push('min_spend');

  return protections;
}

export function wantReduceBid(input: ReduceBidInput): { want: boolean; reasons: string[] } {
  const reasons: string[] = [];

  if (
    input.orders7 > 0 &&
    input.cpa7 !== null &&
    input.affordableCpa !== null &&
    input.cpa7 > input.affordableCpa &&
    input.cpa14 !== null &&
    input.cpa14 > input.affordableCpa
  ) {
    reasons.push('CPA 超过可承受线（7/14 天同向）');
  }

  if (input.trend === 'stable' && input.hasAdSpend) {
    reasons.push('自然位稳定在前 10 且有广告花费');
  }

  if (
    input.isCoreTerm &&
    input.clicks7 >= 30 &&
    input.orders7 === 0 &&
    input.clicks14 >= 30 &&
    input.orders14 === 0
  ) {
    reasons.push('核心词零转化但不能关闭');
  }

  if (
    input.budgetHours !== null &&
    input.budgetHours < 6 &&
    input.placementPercentages.length > 0 &&
    input.placementPercentages.every((value) => value === 0)
  ) {
    reasons.push('预算不到 6 小时花光且三个广告位加成均为 0');
  }

  return { want: reasons.length > 0, reasons };
}

export function decideReduceBid(input: ReduceBidInput): ReduceBidDecision {
  const want = wantReduceBid(input);
  const protections = biddingProtections(input);
  return {
    wantReduce: want.want,
    reduce: want.want && protections.length === 0,
    reasons: want.reasons,
    protections,
  };
}

export function reduceBid(
  current: number,
  options: { floor?: number; coreFloor?: number | null } = {},
): number {
  const floor = options.floor ?? 0.15;
  const steps = [current * 0.9, floor];
  if (options.coreFloor !== null && options.coreFloor !== undefined) {
    steps.push(options.coreFloor);
  }
  return round2(Math.max(...steps));
}

export function shouldPauseTarget(input: {
  clicks7: number;
  orders7: number;
  clicks14: number;
  orders14: number;
  isCoreTerm: boolean;
}): boolean {
  return (
    !input.isCoreTerm &&
    input.clicks7 >= 20 &&
    input.orders7 === 0 &&
    input.clicks14 >= 20 &&
    input.orders14 === 0
  );
}

export function round2(value: number): number {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}
