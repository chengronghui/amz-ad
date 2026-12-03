import { describe, expect, it } from 'vitest';
import { computeTacos, computeTacosDetail, totalAdSpend } from './tacos.js';

describe('totalAdSpend', () => {
  it('sums SP, SB and SD spend', () => {
    expect(totalAdSpend({ sp: 100, sb: 20, sd: 5 })).toBe(125);
  });
});

describe('computeTacos', () => {
  it('divides total ad spend by total sales', () => {
    expect(computeTacos({ sp: 100, sb: 20, sd: 5 }, 1000)).toBeCloseTo(0.125);
  });

  it('returns null when total sales is zero or negative', () => {
    expect(computeTacos({ sp: 100, sb: 0, sd: 0 }, 0)).toBeNull();
    expect(computeTacos({ sp: 100, sb: 0, sd: 0 }, -1)).toBeNull();
  });

  it('returns null for non-finite total sales', () => {
    expect(computeTacos({ sp: 1, sb: 1, sd: 1 }, Number.NaN)).toBeNull();
  });

  it('supports SB and SD SKU-level cost only', () => {
    const detail = computeTacosDetail({ sp: 50, sb: 30, sd: 20 }, 500);
    expect(detail.adSpendTotal).toBe(100);
    expect(detail.tacos).toBeCloseTo(0.2);
    expect(detail.sbSpend).toBe(30);
    expect(detail.sdSpend).toBe(20);
  });
});
