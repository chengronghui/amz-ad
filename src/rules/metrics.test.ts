import { describe, expect, it } from 'vitest';
import {
  acos,
  aggregateBy,
  computeMetrics,
  cpa,
  cpc,
  ctr,
  cvr,
  formatPercent,
  formatRatio,
  roas,
  safeDiv,
  sumMetrics,
} from './metrics.js';
import type { RawMetrics } from './types.js';

const metrics = (overrides: Partial<RawMetrics> = {}): RawMetrics => ({
  impressions: 1000,
  clicks: 50,
  spend: 100,
  orders: 5,
  sales: 400,
  ...overrides,
});

describe('safeDiv', () => {
  it('returns null when denominator is zero', () => {
    expect(safeDiv(10, 0)).toBeNull();
  });

  it('returns null for non-finite inputs', () => {
    expect(safeDiv(Number.NaN, 10)).toBeNull();
    expect(safeDiv(10, Number.POSITIVE_INFINITY)).toBeNull();
  });
});

describe('metric formulas', () => {
  it('computes ratios from raw quantities', () => {
    const row = metrics();
    expect(ctr(row)).toBeCloseTo(0.05);
    expect(cvr(row)).toBeCloseTo(0.1);
    expect(cpc(row)).toBeCloseTo(2);
    expect(cpa(row)).toBeCloseTo(20);
    expect(acos(row)).toBeCloseTo(0.25);
    expect(roas(row)).toBeCloseTo(4);
  });

  it('returns null instead of zero for empty denominators', () => {
    const empty = metrics({ impressions: 0, clicks: 0, orders: 0, sales: 0, spend: 0 });
    expect(ctr(empty)).toBeNull();
    expect(cvr(empty)).toBeNull();
    expect(cpc(empty)).toBeNull();
    expect(cpa(empty)).toBeNull();
    expect(acos(empty)).toBeNull();
    expect(roas(empty)).toBeNull();
  });

  it('recomputes ratios from totals, not by averaging daily ratios', () => {
    const day1 = metrics({ impressions: 100, clicks: 5, spend: 10, orders: 1, sales: 50 });
    const day2 = metrics({ impressions: 1000, clicks: 150, spend: 100, orders: 10, sales: 500 });
    const total = sumMetrics([day1, day2]);
    const computed = computeMetrics(total);

    const averageCtr = ((ctr(day1) ?? 0) + (ctr(day2) ?? 0)) / 2;
    expect(computed.ctr).toBeCloseTo(155 / 1100);
    expect(computed.ctr).not.toBeCloseTo(averageCtr);
    expect(computed.cpa).toBeCloseTo(110 / 11);
  });
});

describe('sumMetrics and aggregateBy', () => {
  it('sums each raw quantity', () => {
    const total = sumMetrics([
      metrics({ impressions: 1, clicks: 2, spend: 3, orders: 4, sales: 5 }),
      metrics({ impressions: 10, clicks: 20, spend: 30, orders: 40, sales: 50 }),
    ]);
    expect(total).toEqual({ impressions: 11, clicks: 22, spend: 33, orders: 44, sales: 55 });
  });

  it('groups rows by key without touching ratio fields', () => {
    const rows = [
      { term: 'a', impressions: 100, clicks: 10, spend: 10, orders: 1, sales: 20 },
      { term: 'a', impressions: 200, clicks: 20, spend: 20, orders: 2, sales: 40 },
      { term: 'b', impressions: 50, clicks: 5, spend: 5, orders: 0, sales: 0 },
    ];
    const grouped = aggregateBy(
      rows,
      (row) => row.term,
      (row) => row,
    );
    expect(grouped.get('a')).toEqual({ impressions: 300, clicks: 30, spend: 30, orders: 3, sales: 60 });
    expect(grouped.get('b')).toEqual({ impressions: 50, clicks: 5, spend: 5, orders: 0, sales: 0 });
  });
});

describe('formatting', () => {
  it('renders null as an em dash', () => {
    expect(formatRatio(null)).toBe('—');
    expect(formatPercent(null)).toBe('—');
  });

  it('formats ratios and percentages', () => {
    expect(formatRatio(1.2345, 2)).toBe('1.23');
    expect(formatPercent(0.1234, 1)).toBe('12.3%');
  });
});
