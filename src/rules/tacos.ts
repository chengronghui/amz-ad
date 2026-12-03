export interface AdSpend {
  sp: number;
  sb: number;
  sd: number;
}

export interface TacosResult {
  spSpend: number;
  sbSpend: number;
  sdSpend: number;
  adSpendTotal: number;
  totalSales: number;
  tacos: number | null;
}

export function totalAdSpend(spend: AdSpend): number {
  return spend.sp + spend.sb + spend.sd;
}

/**
 * TACOS = (SP + SB + SD) / 总销售额
 * 分母为 0 返回 null，不写 0。
 */
export function computeTacos(spend: AdSpend, totalSales: number): number | null {
  const adSpendTotal = totalAdSpend(spend);
  if (!Number.isFinite(totalSales) || totalSales <= 0) return null;
  return adSpendTotal / totalSales;
}

export function computeTacosDetail(spend: AdSpend, totalSales: number): TacosResult {
  return {
    spSpend: spend.sp,
    sbSpend: spend.sb,
    sdSpend: spend.sd,
    adSpendTotal: totalAdSpend(spend),
    totalSales,
    tacos: computeTacos(spend, totalSales),
  };
}
