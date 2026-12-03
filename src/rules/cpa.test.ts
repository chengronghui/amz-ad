import { describe, expect, it } from 'vitest';
import {
  DEFAULT_CPA_CONFIG,
  classifyCpa,
  computeCpaLines,
  computeGrossProfit,
  type CpaLinesInput,
} from './cpa.js';

const validProfit = {
  price: 40,
  purchaseCost: 12,
  firstLegFreight: 6,
  fbaFee: 7,
  commission: 5,
};

describe('computeGrossProfit', () => {
  it('subtracts all cost terms from price', () => {
    expect(computeGrossProfit(validProfit)).toBe(10);
  });

  it('returns null when any cost is missing', () => {
    expect(computeGrossProfit({ ...validProfit, purchaseCost: null })).toBeNull();
    expect(computeGrossProfit({ ...validProfit, fbaFee: Number.NaN })).toBeNull();
  });
});

describe('computeCpaLines', () => {
  const base: CpaLinesInput = {
    price: 40,
    grossProfit: 10,
    adOrderShare: 0.5,
  };

  it('uses default target rates', () => {
    expect(DEFAULT_CPA_CONFIG).toEqual({
      adOrderTargetProfitRate: 0,
      overallTargetNetProfitRate: 0.1,
    });
  });

  it('computes scale line 10 and affordable CPA 12 for the documented example', () => {
    const lines = computeCpaLines(base);
    expect(lines.scaleLine).toBeCloseTo(10);
    expect(lines.rawAffordableCpa).toBeCloseTo(12);
    expect(lines.affordableCpa).toBeCloseTo(12);
    expect(lines.cap).toBe(40);
    expect(lines.capped).toBe(false);
    expect(lines.inverted).toBe(false);
    expect(lines.anomalies).toEqual([]);
  });

  it('caps affordable CPA at the selling price', () => {
    const lines = computeCpaLines({ ...base, adOrderShare: 0.1 });
    expect(lines.rawAffordableCpa).toBeCloseTo(60);
    expect(lines.affordableCpa).toBeCloseTo(40);
    expect(lines.capped).toBe(true);
    expect(lines.anomalies).toContain('affordable_cpa_capped');
  });

  it('marks inversion when ad order share is very high', () => {
    const lines = computeCpaLines({ ...base, adOrderShare: 0.9 });
    expect(lines.affordableCpa).toBeCloseTo(6.6667, 3);
    expect(lines.inverted).toBe(true);
    expect(lines.anomalies).toContain('affordable_cpa_inverted');
  });

  it('returns only the scale line when ad order share is missing', () => {
    const lines = computeCpaLines({ ...base, adOrderShare: 0 });
    expect(lines.scaleLine).toBeCloseTo(10);
    expect(lines.affordableCpa).toBeNull();
    expect(lines.anomalies).toContain('missing_ad_order_share');
  });

  it('returns null lines when gross profit is missing', () => {
    const lines = computeCpaLines({ ...base, grossProfit: null });
    expect(lines.scaleLine).toBeNull();
    expect(lines.affordableCpa).toBeNull();
    expect(lines.anomalies).toContain('missing_gross_profit');
  });

  it('flags invalid price', () => {
    const lines = computeCpaLines({ ...base, price: 0 });
    expect(lines.scaleLine).toBeNull();
    expect(lines.anomalies).toContain('invalid_price');
  });
});

describe('classifyCpa', () => {
  const lines = computeCpaLines({ price: 40, grossProfit: 10, adOrderShare: 0.5 });

  it('classifies the documented example boundaries', () => {
    expect(classifyCpa(7, lines)).toBe('scale');
    expect(classifyCpa(10, lines)).toBe('scale');
    expect(classifyCpa(11, lines)).toBe('hold');
    expect(classifyCpa(12, lines)).toBe('hold');
    expect(classifyCpa(12.01, lines)).toBe('reduce');
    expect(classifyCpa(14, lines)).toBe('reduce');
  });

  it('returns unknown when actual CPA is missing', () => {
    expect(classifyCpa(null, lines)).toBe('unknown');
  });

  it('returns unknown when gross profit is missing', () => {
    const missing = computeCpaLines({ price: 40, grossProfit: null, adOrderShare: 0.5 });
    expect(classifyCpa(10, missing)).toBe('unknown');
  });

  it('returns manual when the two lines are inverted', () => {
    const inverted = computeCpaLines({ price: 40, grossProfit: 10, adOrderShare: 0.9 });
    expect(classifyCpa(7, inverted)).toBe('manual');
  });

  it('uses only the scale line when ad order share is missing', () => {
    const scaleOnly = computeCpaLines({ price: 40, grossProfit: 10, adOrderShare: 0 });
    expect(classifyCpa(9, scaleOnly)).toBe('scale');
    expect(classifyCpa(11, scaleOnly)).toBe('reduce');
  });
});
