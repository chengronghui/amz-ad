export interface PlacementMetric {
  placement: string;
  clicks7: number;
  orders7: number;
  spend7: number;
  sales7: number;
  cpa7: number | null;
}

export function isRankEligible(placement: PlacementMetric): boolean {
  return placement.orders7 >= 3 && placement.clicks7 >= 15 && placement.cpa7 !== null;
}

export function isPoorPlacementEligible(placement: {
  orders7: number;
  clicks7: number;
  cpa7: number | null;
}): boolean {
  if (placement.cpa7 === null) return false;
  return (
    (placement.orders7 >= 3 && placement.clicks7 >= 15) ||
    (placement.orders7 >= 1 && placement.clicks7 >= 30)
  );
}

/**
 * 按 CPA 从低到高排；两个位置 CPA 相差 <=10% 算持平，单量多者排前。
 */
export function rankPlacements(placements: readonly PlacementMetric[]): PlacementMetric[] {
  const ranked = placements.filter(isRankEligible);
  return ranked.sort((a, b) => {
    const cpaA = a.cpa7 as number;
    const cpaB = b.cpa7 as number;
    const smaller = Math.min(cpaA, cpaB);
    const difference = smaller === 0 ? 0 : Math.abs(cpaA - cpaB) / smaller;
    if (difference <= 0.1) return b.orders7 - a.orders7;
    return cpaA - cpaB;
  });
}

export function bestPlacement(placements: readonly PlacementMetric[]): PlacementMetric | null {
  return rankPlacements(placements)[0] ?? null;
}

export function secondPlacement(placements: readonly PlacementMetric[]): PlacementMetric | null {
  return rankPlacements(placements)[1] ?? null;
}

/**
 * 差距 = 1 - 最好位CPA / 次好位CPA。
 * >=50% +30 点；20%-50% +20 点；10%-20% +10 点；<10% 不加。
 * 只有一个位置够格排名时 +10 点。
 */
export function bestPlacementBonusPoints(
  bestCpa: number | null,
  secondCpa: number | null,
): number {
  if (bestCpa === null) return 0;
  if (secondCpa === null) return 10;
  if (secondCpa <= 0) return 0;
  const gap = 1 - bestCpa / secondCpa;
  const epsilon = 1e-9;
  if (gap >= 0.5 - epsilon) return 30;
  if (gap >= 0.2 - epsilon) return 20;
  if (gap >= 0.1 - epsilon) return 10;
  return 0;
}

export interface PoorPlacementInput {
  placement: string;
  clicks7: number;
  orders7: number;
  cpa7: number | null;
  bestPlacement: string;
  bestCpa: number | null;
  affordableCpa: number | null;
}

export function isPoorPlacement(input: PoorPlacementInput): boolean {
  if (input.placement === input.bestPlacement) return false;
  if (!isPoorPlacementEligible(input)) return false;
  if (input.bestCpa === null || input.affordableCpa === null || input.cpa7 === null) return false;
  return input.cpa7 >= input.bestCpa * 1.5 && input.cpa7 > input.affordableCpa;
}

/**
 * 降 CPC 时先降加成：每个位置有效出价降 10%。
 */
export function reducePlacementPct(oldPct: number): number {
  return Math.max(0, (1 + oldPct) * 0.9 - 1);
}

export function isZeroUnit(clicks7: number): boolean {
  return clicks7 >= 30;
}

export function applyPlacementReduction(oldPct: number, points: number): number {
  return Math.max(0, oldPct - points / 100);
}
