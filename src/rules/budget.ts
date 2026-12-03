export interface BudgetReduceInput {
  clicks7: number;
  acos7: number | null;
  acos14: number | null;
  cpa7: number | null;
  affordableCpa: number | null;
  orders7: number;
  spend7: number;
  dailyBudget: number;
  clicks14: number;
  orders14: number;
  closeCampaignOption: boolean;
}

export interface BudgetReduceDecision {
  reduce: boolean;
  closeOption: boolean;
  reasons: string[];
}

export function shouldReduceBudget(input: BudgetReduceInput): BudgetReduceDecision {
  const reasons: string[] = [];

  if (
    input.clicks7 >= 30 &&
    input.acos7 !== null &&
    input.acos14 !== null &&
    input.acos7 > 0.6 &&
    input.acos14 > 0.6 &&
    input.cpa7 !== null &&
    input.affordableCpa !== null &&
    input.cpa7 > input.affordableCpa
  ) {
    reasons.push('又贵又超线：ACoS>60% 且 CPA>可承受（7/14 天）');
  }

  if (input.closeCampaignOption) {
    reasons.push('关闭活动选项成立');
  }

  if (
    input.clicks7 >= 30 &&
    input.orders7 === 0 &&
    input.spend7 >= 3 * input.dailyBudget &&
    input.clicks14 >= 30 &&
    input.orders14 === 0
  ) {
    reasons.push('零转化烧预算（7/14 天）');
  }

  return {
    reduce: reasons.length > 0,
    closeOption: input.closeCampaignOption,
    reasons,
  };
}

export function reduceBudget(current: number, floor = 5): number {
  return Math.max(floor, Math.floor(current * 0.8));
}

export interface PlacementProfitability {
  placement: string;
  clicks7: number;
  orders7: number;
  cpa7: number | null;
}

export function hasGoodPlacement(
  placements: readonly PlacementProfitability[],
  affordableCpa: number | null,
): boolean {
  if (affordableCpa === null) return false;
  return placements.some(
    (item) => item.orders7 > 0 && item.cpa7 !== null && item.cpa7 <= affordableCpa,
  );
}

export interface CloseCampaignInput {
  clicks7: number;
  cvr7: number | null;
  cpa7: number | null;
  affordableCpa: number | null;
  goodPlacementExists7: boolean;
  clicks14: number;
  cvr14: number | null;
  cpa14: number | null;
  goodPlacementExists14: boolean;
}

export function shouldCloseCampaign(input: CloseCampaignInput): boolean {
  if (input.clicks7 < 30) return false;
  if (input.cvr7 === null || input.cvr7 >= 0.05) return false;
  if (input.goodPlacementExists7) return false;
  if (
    input.cpa7 !== null &&
    input.affordableCpa !== null &&
    input.cpa7 <= input.affordableCpa
  ) {
    return false;
  }
  if (input.clicks14 < 30) return false;
  if (input.cvr14 === null || input.cvr14 >= 0.05) return false;
  if (input.goodPlacementExists14) return false;
  if (
    input.cpa14 !== null &&
    input.affordableCpa !== null &&
    input.cpa14 <= input.affordableCpa
  ) {
    return false;
  }
  return true;
}
