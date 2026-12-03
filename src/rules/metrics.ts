import type { ComputedMetrics, RawMetrics } from './types.js';

/**
 * 分母为 0 时返回 null，调用方负责展示为“—”，不得写 0。
 */
export function safeDiv(numerator: number, denominator: number): number | null {
  if (!Number.isFinite(numerator) || !Number.isFinite(denominator)) return null;
  if (denominator === 0) return null;
  return numerator / denominator;
}

export function ctr(metrics: RawMetrics): number | null {
  return safeDiv(metrics.clicks, metrics.impressions);
}

export function cvr(metrics: RawMetrics): number | null {
  return safeDiv(metrics.orders, metrics.clicks);
}

export function cpc(metrics: RawMetrics): number | null {
  return safeDiv(metrics.spend, metrics.clicks);
}

export function cpa(metrics: RawMetrics): number | null {
  return safeDiv(metrics.spend, metrics.orders);
}

export function acos(metrics: RawMetrics): number | null {
  return safeDiv(metrics.spend, metrics.sales);
}

export function roas(metrics: RawMetrics): number | null {
  return safeDiv(metrics.sales, metrics.spend);
}

export function computeMetrics(metrics: RawMetrics): ComputedMetrics {
  return {
    ctr: ctr(metrics),
    cvr: cvr(metrics),
    cpc: cpc(metrics),
    cpa: cpa(metrics),
    acos: acos(metrics),
    roas: roas(metrics),
  };
}

export function sumMetrics(rows: readonly RawMetrics[]): RawMetrics {
  return rows.reduce<RawMetrics>(
    (total, row) => ({
      impressions: total.impressions + row.impressions,
      clicks: total.clicks + row.clicks,
      spend: total.spend + row.spend,
      orders: total.orders + row.orders,
      sales: total.sales + row.sales,
    }),
    { impressions: 0, clicks: 0, spend: 0, orders: 0, sales: 0 },
  );
}

/**
 * 按 key 聚合原始量，再由调用方重算比率。
 * 禁止对报表自带比率求平均。
 */
export function aggregateBy<T>(
  rows: readonly T[],
  keyOf: (row: T) => string,
  metricsOf: (row: T) => RawMetrics,
): Map<string, RawMetrics> {
  const result = new Map<string, RawMetrics>();
  for (const row of rows) {
    const key = keyOf(row);
    const source = metricsOf(row);
    const next: RawMetrics = {
      impressions: source.impressions,
      clicks: source.clicks,
      spend: source.spend,
      orders: source.orders,
      sales: source.sales,
    };
    const current = result.get(key);
    result.set(
      key,
      current
        ? {
            impressions: current.impressions + next.impressions,
            clicks: current.clicks + next.clicks,
            spend: current.spend + next.spend,
            orders: current.orders + next.orders,
            sales: current.sales + next.sales,
          }
        : next,
    );
  }
  return result;
}

export function formatRatio(value: number | null, digits = 2): string {
  if (value === null) return '—';
  return value.toFixed(digits);
}

export function formatPercent(value: number | null, digits = 2): string {
  if (value === null) return '—';
  return `${(value * 100).toFixed(digits)}%`;
}
