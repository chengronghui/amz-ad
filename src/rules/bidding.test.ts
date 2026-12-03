import { describe, expect, it } from 'vitest';
import {
  budgetBand,
  budgetHours,
  decideReduceBid,
  increaseBaseBid,
  increaseBudget,
  increasePlacementPct,
  pickMainPlacement,
  recoverBid,
  reduceBid,
  shouldIncreaseBidForChase,
  shouldIncreaseBidForScale,
  shouldIncreaseBudget,
  shouldPauseTarget,
  type ReduceBidInput,
} from './bidding.js';

const reduceBase: ReduceBidInput = {
  cpa7: 15,
  cpa14: 15,
  affordableCpa: 12,
  trend: 'rising',
  hasAdSpend: true,
  isCoreTerm: false,
  clicks7: 30,
  orders7: 2,
  clicks14: 30,
  orders14: 2,
  budgetHours: 10,
  placementPercentages: [0.3, 0.2, 0.1],
  clicks60: 200,
  organicRising: false,
  injured: false,
  inCooldown: false,
  avgClicks3: 4,
  avgClicks7: 4,
  termOrders7: 2,
  termAcos7: 0.3,
  campaignAcos7: 0.4,
  termSpend7: 20,
  campaignSpend7: 100,
};

describe('budget hours', () => {
  it('converts percentTimeInBudget to hours', () => {
    expect(budgetHours(0.46)).toBeCloseTo(11.04);
    expect(budgetHours(null)).toBeNull();
  });

  it('classifies budget bands', () => {
    expect(budgetBand(5.9)).toBe('too_fast');
    expect(budgetBand(6)).toBe('tight');
    expect(budgetBand(11.9)).toBe('tight');
    expect(budgetBand(12)).toBe('sufficient');
    expect(budgetBand(null)).toBe('unknown');
  });
});

describe('increase budget', () => {
  it('increases by 20% and rounds up to whole dollars', () => {
    expect(increaseBudget(30)).toBe(36);
    expect(increaseBudget(31)).toBe(38);
  });

  it('requires 6 to 12 hours and both windows under the scale line', () => {
    expect(shouldIncreaseBudget({ hours: 10, cpa7: 8, cpa14: 9, scaleLine: 10 })).toBe(true);
    expect(shouldIncreaseBudget({ hours: 5, cpa7: 8, cpa14: 9, scaleLine: 10 })).toBe(false);
    expect(shouldIncreaseBudget({ hours: 12, cpa7: 8, cpa14: 9, scaleLine: 10 })).toBe(false);
    expect(shouldIncreaseBudget({ hours: 10, cpa7: 8, cpa14: 11, scaleLine: 10 })).toBe(false);
  });
});

describe('increase bid', () => {
  it('scales a term only with enough clicks and orders in both windows', () => {
    expect(
      shouldIncreaseBidForScale({ clicks7: 20, orders7: 2, cpa7: 8, orders14: 2, cpa14: 9, scaleLine: 10 }),
    ).toBe(true);
    expect(
      shouldIncreaseBidForScale({ clicks7: 14, orders7: 2, cpa7: 8, orders14: 2, cpa14: 9, scaleLine: 10 }),
    ).toBe(false);
    expect(
      shouldIncreaseBidForScale({ clicks7: 20, orders7: 1, cpa7: 8, orders14: 2, cpa14: 9, scaleLine: 10 }),
    ).toBe(false);
    expect(
      shouldIncreaseBidForScale({ clicks7: 20, orders7: 2, cpa7: 11, orders14: 2, cpa14: 9, scaleLine: 10 }),
    ).toBe(false);
  });

  it('chases only when the term is behind and CPA is affordable', () => {
    expect(shouldIncreaseBidForChase({ trend: 'chasing', orders7: 1, cpa7: 9, affordableCpa: 10 })).toBe(true);
    expect(shouldIncreaseBidForChase({ trend: 'drop', orders7: 1, cpa7: 9, affordableCpa: 10 })).toBe(false);
    expect(shouldIncreaseBidForChase({ trend: 'chasing', orders7: 0, cpa7: 9, affordableCpa: 10 })).toBe(false);
    expect(shouldIncreaseBidForChase({ trend: 'chasing', orders7: 1, cpa7: 11, affordableCpa: 10 })).toBe(false);
  });

  it('picks the main placement with at least 2 orders and 20% share', () => {
    const placements = [
      { placement: 'PLACEMENT_TOP', clicks7: 50, orders7: 20, cpa7: 5 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', clicks7: 40, orders7: 10, cpa7: 8 },
      { placement: 'PLACEMENT_PRODUCT_PAGE', clicks7: 20, orders7: 5, cpa7: 9 },
    ];
    expect(pickMainPlacement(placements, 10)?.placement).toBe('PLACEMENT_TOP');
    expect(pickMainPlacement(placements, 6)?.placement).toBe('PLACEMENT_TOP');
  });

  it('returns null when no placement meets the sample or CPA line', () => {
    const placements = [
      { placement: 'PLACEMENT_TOP', clicks7: 50, orders7: 1, cpa7: 5 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', clicks7: 40, orders7: 1, cpa7: 8 },
    ];
    expect(pickMainPlacement(placements, 10)).toBeNull();
  });

  it('raises a placement effective bid by 15%, capped at 30 points', () => {
    expect(increasePlacementPct(0.5)).toBeCloseTo(0.725);
    expect(increasePlacementPct(0.9)).toBeCloseTo(1.185);
    expect(increasePlacementPct(0)).toBeCloseTo(0.15);
    expect(increasePlacementPct(1.2)).toBeCloseTo(1.5);
  });

  it('raises base bid by 20% and caps recovery at 1.3x', () => {
    expect(increaseBaseBid(1)).toBeCloseTo(1.2);
    expect(recoverBid(0.9, 1, 0.9)).toBeCloseTo(0.95);
    expect(recoverBid(1, 2, 1)).toBeCloseTo(1.3);
  });
});

describe('reduce bid decisions', () => {
  it('reduces when CPA is above the affordable line and no protection hits', () => {
    const decision = decideReduceBid(reduceBase);
    expect(decision.wantReduce).toBe(true);
    expect(decision.reduce).toBe(true);
    expect(decision.protections).toEqual([]);
  });

  it('blocks promotion terms under 100 lifetime clicks that are still ordering', () => {
    expect(decideReduceBid({ ...reduceBase, clicks60: 99, orders7: 1 }).protections).toContain('promotion');
  });

  it('blocks rising or dropping organic rank', () => {
    expect(decideReduceBid({ ...reduceBase, organicRising: true }).protections).toContain('organic_rising');
    expect(decideReduceBid({ ...reduceBase, trend: 'drop' }).protections).toContain('organic_drop');
  });

  it('blocks injured terms and cooldown', () => {
    expect(decideReduceBid({ ...reduceBase, injured: true }).protections).toContain('injured');
    expect(decideReduceBid({ ...reduceBase, inCooldown: true }).protections).toContain('cooldown');
  });

  it('blocks low exposure and already-falling click trends', () => {
    expect(decideReduceBid({ ...reduceBase, avgClicks7: 1.9 }).protections).toContain('low_exposure');
    expect(decideReduceBid({ ...reduceBase, avgClicks7: 10, avgClicks3: 3.9 }).protections).toContain(
      'already_falling',
    );
  });

  it('blocks terms that are clearly better than the campaign', () => {
    const decision = decideReduceBid({
      ...reduceBase,
      termOrders7: 3,
      termAcos7: 0.2,
      campaignAcos7: 0.4,
      termSpend7: 20,
      campaignSpend7: 100,
    });
    expect(decision.protections).toContain('better_than_campaign');
  });

  it('blocks campaigns spending under 5 dollars per day', () => {
    expect(decideReduceBid({ ...reduceBase, campaignSpend7: 34 }).protections).toContain('min_spend');
  });

  it('wants to reduce stable top-10 terms with ad spend', () => {
    const decision = decideReduceBid({
      ...reduceBase,
      cpa7: 8,
      cpa14: 8,
      trend: 'stable',
    });
    expect(decision.wantReduce).toBe(true);
    expect(decision.reasons.join()).toContain('自然位稳定');
  });

  it('wants to reduce core terms with zero conversions but cannot close them', () => {
    const decision = decideReduceBid({
      ...reduceBase,
      isCoreTerm: true,
      cpa7: null,
      cpa14: null,
      clicks7: 30,
      orders7: 0,
      clicks14: 30,
      orders14: 0,
    });
    expect(decision.wantReduce).toBe(true);
    expect(decision.reasons.join()).toContain('核心词零转化');
  });

  it('wants to reduce when budget burns in under 6 hours and all placements are 0%', () => {
    const decision = decideReduceBid({
      ...reduceBase,
      budgetHours: 5,
      placementPercentages: [0, 0, 0],
    });
    expect(decision.wantReduce).toBe(true);
  });

  it('reduces by 10% with a 0.15 floor and a higher core floor', () => {
    expect(reduceBid(1)).toBeCloseTo(0.9);
    expect(reduceBid(0.16)).toBeCloseTo(0.15);
    expect(reduceBid(1, { coreFloor: 0.95 })).toBeCloseTo(0.95);
  });
});

describe('pause target', () => {
  it('pauses a non-core target with 20 clicks and zero orders in both windows', () => {
    expect(shouldPauseTarget({ clicks7: 20, orders7: 0, clicks14: 20, orders14: 0, isCoreTerm: false })).toBe(true);
  });

  it('never pauses core terms and requires both windows to be zero', () => {
    expect(shouldPauseTarget({ clicks7: 20, orders7: 0, clicks14: 20, orders14: 0, isCoreTerm: true })).toBe(false);
    expect(shouldPauseTarget({ clicks7: 20, orders7: 0, clicks14: 19, orders14: 0, isCoreTerm: false })).toBe(false);
    expect(shouldPauseTarget({ clicks7: 20, orders7: 1, clicks14: 20, orders14: 0, isCoreTerm: false })).toBe(false);
  });
});
