import type { CpaZone } from './types.js';

export interface ProfitInput {
  price: number | null;
  purchaseCost: number | null;
  firstLegFreight: number | null;
  fbaFee: number | null;
  commission: number | null;
}

export interface CpaConfig {
  /** 广告单目标利润，默认 0 */
  adOrderTargetProfitRate: number;
  /** 整体目标净利，默认 0.10 */
  overallTargetNetProfitRate: number;
}

export const DEFAULT_CPA_CONFIG: CpaConfig = {
  adOrderTargetProfitRate: 0,
  overallTargetNetProfitRate: 0.1,
};

export type CpaAnomaly =
  | 'missing_gross_profit'
  | 'invalid_price'
  | 'missing_ad_order_share'
  | 'affordable_cpa_capped'
  | 'affordable_cpa_inverted';

export interface CpaLinesInput {
  price: number | null;
  grossProfit: number | null;
  adOrderShare: number | null;
  config?: Partial<CpaConfig>;
}

export interface CpaLines {
  grossProfit: number | null;
  scaleLine: number | null;
  /** 公式原值，未封顶 */
  rawAffordableCpa: number | null;
  /** 与售价封顶后的可承受 CPA */
  affordableCpa: number | null;
  cap: number | null;
  adOrderShare: number | null;
  capped: boolean;
  inverted: boolean;
  anomalies: CpaAnomaly[];
}

export function computeGrossProfit(input: ProfitInput): number | null {
  const { price, purchaseCost, firstLegFreight, fbaFee, commission } = input;
  if (
    price === null ||
    purchaseCost === null ||
    firstLegFreight === null ||
    fbaFee === null ||
    commission === null ||
    ![price, purchaseCost, firstLegFreight, fbaFee, commission].every((value) =>
      Number.isFinite(value),
    )
  ) {
    return null;
  }
  return price - purchaseCost - firstLegFreight - fbaFee - commission;
}

export function computeCpaLines(input: CpaLinesInput): CpaLines {
  const config = { ...DEFAULT_CPA_CONFIG, ...input.config };
  const anomalies: CpaAnomaly[] = [];

  if (input.grossProfit === null) anomalies.push('missing_gross_profit');
  if (input.price === null || !Number.isFinite(input.price) || input.price <= 0) {
    anomalies.push('invalid_price');
  }

  if (input.grossProfit === null || input.price === null || input.price <= 0) {
    return {
      grossProfit: input.grossProfit,
      scaleLine: null,
      rawAffordableCpa: null,
      affordableCpa: null,
      cap: null,
      adOrderShare: input.adOrderShare,
      capped: false,
      inverted: false,
      anomalies,
    };
  }

  const price = input.price;
  const grossProfit = input.grossProfit;
  const scaleLine = grossProfit - price * config.adOrderTargetProfitRate;
  const cap = price * 1;

  if (input.adOrderShare === null || !Number.isFinite(input.adOrderShare) || input.adOrderShare <= 0) {
    anomalies.push('missing_ad_order_share');
    return {
      grossProfit,
      scaleLine,
      rawAffordableCpa: null,
      affordableCpa: null,
      cap,
      adOrderShare: input.adOrderShare,
      capped: false,
      inverted: false,
      anomalies,
    };
  }

  const rawAffordableCpa =
    (grossProfit - price * config.overallTargetNetProfitRate) / input.adOrderShare;
  const capped = rawAffordableCpa > cap;
  const affordableCpa = capped ? cap : rawAffordableCpa;
  const inverted = affordableCpa < scaleLine;

  if (capped) anomalies.push('affordable_cpa_capped');
  if (inverted) anomalies.push('affordable_cpa_inverted');

  return {
    grossProfit,
    scaleLine,
    rawAffordableCpa,
    affordableCpa,
    cap,
    adOrderShare: input.adOrderShare,
    capped,
    inverted,
    anomalies,
  };
}

/**
 * 三区判断：
 * - 加码区：CPA <= 两条线中较低者
 * - 保持区：较低者 < CPA <= 较高者
 * - 降价区：CPA > 两条线中较高者
 * - 倒挂时返回 manual，交人工判断
 * - 广告单占比缺失时只按加码线判断
 */
export function classifyCpa(actualCpa: number | null, lines: CpaLines): CpaZone {
  if (actualCpa === null || !Number.isFinite(actualCpa)) return 'unknown';
  if (lines.grossProfit === null || lines.scaleLine === null) return 'unknown';
  if (lines.inverted) return 'manual';

  const scaleLine = lines.scaleLine;

  if (lines.affordableCpa === null) {
    return actualCpa <= scaleLine ? 'scale' : 'reduce';
  }

  const lower = Math.min(scaleLine, lines.affordableCpa);
  const upper = Math.max(scaleLine, lines.affordableCpa);

  if (actualCpa <= lower) return 'scale';
  if (actualCpa <= upper) return 'hold';
  return 'reduce';
}
