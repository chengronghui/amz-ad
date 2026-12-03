/**
 * 补偿加成：新加成 = (1 + 旧加成) ÷ 降价比例 − 1
 * 例：旧 50%，比例 0.9 → 1.5 / 0.9 - 1 ≈ 66.7%
 */
export function compensationPct(oldPct: number, ratio: number): number {
  if (!Number.isFinite(ratio) || ratio <= 0) return oldPct;
  return (1 + oldPct) / ratio - 1;
}

export function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) return sorted[middle] ?? null;
  const left = sorted[middle - 1];
  const right = sorted[middle];
  if (left === undefined || right === undefined) return null;
  return (left + right) / 2;
}

/**
 * 中位数 >= 0.97（平均降幅 <=3%）不补偿。
 */
export function shouldCompensate(medianRatio: number | null): boolean {
  if (medianRatio === null || !Number.isFinite(medianRatio)) return false;
  return medianRatio < 0.97;
}

/**
 * 预算不到 6 小时花光的活动不补偿。
 */
export function canCompensate(budgetHours: number | null): boolean {
  if (budgetHours === null) return true;
  return budgetHours >= 6;
}

export interface GoodPlacementInput {
  isBest: boolean;
  orders7: number;
  clicks7: number;
  acos7: number | null;
  campaignAcos7: number | null;
}

export function isGoodPlacement(input: GoodPlacementInput): boolean {
  if (input.isBest) return true;
  if (input.orders7 < 2 || input.clicks7 < 5) return false;
  if (input.acos7 === null || input.campaignAcos7 === null) return false;
  return input.acos7 <= input.campaignAcos7 * 0.8;
}

export interface CompensationInput {
  oldPct: number;
  reductionRatios: readonly number[];
  budgetHours: number | null;
}

export interface CompensationDecision {
  compensate: boolean;
  medianRatio: number | null;
  newPct: number | null;
  reason: string;
}

export function decideCompensation(input: CompensationInput): CompensationDecision {
  const medianRatio = median(input.reductionRatios);
  if (!canCompensate(input.budgetHours)) {
    return {
      compensate: false,
      medianRatio,
      newPct: null,
      reason: '预算不到 6 小时花光，本轮不补偿',
    };
  }
  if (!shouldCompensate(medianRatio)) {
    return {
      compensate: false,
      medianRatio,
      newPct: null,
      reason: '中位数 >=0.97，平均降幅不足 3%，不补偿',
    };
  }
  const newPct = compensationPct(input.oldPct, medianRatio as number);
  return {
    compensate: true,
    medianRatio,
    newPct,
    reason: `旧加成 ${(input.oldPct * 100).toFixed(0)}% → ${(newPct * 100).toFixed(0)}%，有效出价保持不变`,
  };
}
