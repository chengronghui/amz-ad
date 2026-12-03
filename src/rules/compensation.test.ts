import { describe, expect, it } from 'vitest';
import {
  canCompensate,
  compensationPct,
  decideCompensation,
  isGoodPlacement,
  median,
  shouldCompensate,
} from './compensation.js';

describe('compensation formula', () => {
  it('keeps effective bid unchanged when raising placement percentage', () => {
    expect(compensationPct(0.5, 0.9)).toBeCloseTo(0.6667, 3);
  });

  it('leaves the percentage unchanged for an invalid ratio', () => {
    expect(compensationPct(0.5, 0)).toBe(0.5);
  });

  it('computes median for odd and even samples', () => {
    expect(median([0.9, 0.8, 0.95])).toBe(0.9);
    expect(median([0.9, 0.95, 0.8, 1])).toBe(0.925);
    expect(median([])).toBeNull();
  });

  it('skips compensation when median ratio is at least 0.97', () => {
    expect(shouldCompensate(0.96)).toBe(true);
    expect(shouldCompensate(0.97)).toBe(false);
    expect(shouldCompensate(null)).toBe(false);
  });

  it('does not compensate campaigns burning budget in under 6 hours', () => {
    expect(canCompensate(5.9)).toBe(false);
    expect(canCompensate(6)).toBe(true);
    expect(canCompensate(null)).toBe(true);
  });
});

describe('good placement for compensation', () => {
  it('always compensates the best placement', () => {
    expect(
      isGoodPlacement({ isBest: true, orders7: 0, clicks7: 0, acos7: null, campaignAcos7: null }),
    ).toBe(true);
  });

  it('requires 2 orders, 5 clicks and ACoS at most 80% of campaign', () => {
    expect(
      isGoodPlacement({ isBest: false, orders7: 2, clicks7: 5, acos7: 0.2, campaignAcos7: 0.4 }),
    ).toBe(true);
    expect(
      isGoodPlacement({ isBest: false, orders7: 1, clicks7: 5, acos7: 0.2, campaignAcos7: 0.4 }),
    ).toBe(false);
    expect(
      isGoodPlacement({ isBest: false, orders7: 2, clicks7: 4, acos7: 0.2, campaignAcos7: 0.4 }),
    ).toBe(false);
    expect(
      isGoodPlacement({ isBest: false, orders7: 2, clicks7: 5, acos7: 0.4, campaignAcos7: 0.4 }),
    ).toBe(false);
  });
});

describe('compensation decision', () => {
  it('uses the median reduction ratio and returns the new percentage', () => {
    const decision = decideCompensation({
      oldPct: 0.5,
      reductionRatios: [0.9, 0.9, 0.95],
      budgetHours: 10,
    });
    expect(decision.compensate).toBe(true);
    expect(decision.medianRatio).toBe(0.9);
    expect(decision.newPct).toBeCloseTo(0.6667, 3);
  });

  it('skips compensation when the budget burns too fast', () => {
    const decision = decideCompensation({ oldPct: 0.5, reductionRatios: [0.9], budgetHours: 5 });
    expect(decision.compensate).toBe(false);
    expect(decision.reason).toContain('6 小时');
  });

  it('skips compensation when the median drop is under 3%', () => {
    const decision = decideCompensation({ oldPct: 0.5, reductionRatios: [0.98, 0.99], budgetHours: 10 });
    expect(decision.compensate).toBe(false);
  });
});
