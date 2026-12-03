import { describe, expect, it } from 'vitest';
import {
  applyPlacementReduction,
  bestPlacement,
  bestPlacementBonusPoints,
  isPoorPlacement,
  isPoorPlacementEligible,
  isRankEligible,
  isZeroUnit,
  rankPlacements,
  reducePlacementPct,
  secondPlacement,
  type PlacementMetric,
} from './placement.js';

const placement = (overrides: Partial<PlacementMetric>): PlacementMetric => ({
  placement: 'PLACEMENT_TOP',
  clicks7: 20,
  orders7: 5,
  spend7: 50,
  sales7: 200,
  cpa7: 10,
  ...overrides,
});

describe('placement sample eligibility', () => {
  it('requires 3 orders and 15 clicks for ranking', () => {
    expect(isRankEligible(placement({ orders7: 3, clicks7: 15 }))).toBe(true);
    expect(isRankEligible(placement({ orders7: 2, clicks7: 15 }))).toBe(false);
    expect(isRankEligible(placement({ orders7: 3, clicks7: 14 }))).toBe(false);
  });

  it('relaxes samples for poor-placement judgement', () => {
    expect(isPoorPlacementEligible(placement({ orders7: 1, clicks7: 30 }))).toBe(true);
    expect(isPoorPlacementEligible(placement({ orders7: 1, clicks7: 29 }))).toBe(false);
    expect(isPoorPlacementEligible(placement({ orders7: 3, clicks7: 15 }))).toBe(true);
  });
});

describe('ranking', () => {
  it('sorts by CPA ascending', () => {
    const ranked = rankPlacements([
      placement({ placement: 'PP', cpa7: 12 }),
      placement({ placement: 'TOS', cpa7: 5 }),
      placement({ placement: 'ROS', cpa7: 8 }),
    ]);
    expect(ranked.map((item) => item.placement)).toEqual(['TOS', 'ROS', 'PP']);
  });

  it('treats CPA within 10% as a tie and puts more orders first', () => {
    const ranked = rankPlacements([
      placement({ placement: 'TOS', cpa7: 10, orders7: 5 }),
      placement({ placement: 'ROS', cpa7: 10.8, orders7: 9 }),
    ]);
    expect(ranked[0]?.placement).toBe('ROS');
  });

  it('returns best and second best', () => {
    const list = [
      placement({ placement: 'TOS', cpa7: 5 }),
      placement({ placement: 'ROS', cpa7: 8 }),
      placement({ placement: 'PP', cpa7: 12 }),
    ];
    expect(bestPlacement(list)?.placement).toBe('TOS');
    expect(secondPlacement(list)?.placement).toBe('ROS');
  });
});

describe('best placement bonus', () => {
  it('maps CPA gaps to bonus points', () => {
    expect(bestPlacementBonusPoints(5, 10)).toBe(30);
    expect(bestPlacementBonusPoints(6, 10)).toBe(20);
    expect(bestPlacementBonusPoints(9, 10)).toBe(10);
    expect(bestPlacementBonusPoints(9.5, 10)).toBe(0);
  });

  it('adds 10 points when only one placement qualifies', () => {
    expect(bestPlacementBonusPoints(5, null)).toBe(10);
  });
});

describe('poor placement', () => {
  const base = {
    placement: 'ROS',
    clicks7: 30,
    orders7: 4,
    cpa7: 20,
    bestPlacement: 'TOS',
    bestCpa: 10,
    affordableCpa: 12,
  };

  it('is poor when CPA is 1.5x best and above affordable', () => {
    expect(isPoorPlacement(base)).toBe(true);
  });

  it('does not reduce a placement that is behind best but still profitable', () => {
    expect(isPoorPlacement({ ...base, affordableCpa: 30 })).toBe(false);
  });

  it('never treats the best placement as poor', () => {
    expect(isPoorPlacement({ ...base, placement: 'TOS' })).toBe(false);
  });
});

describe('placement CPC reduction', () => {
  it('lowers effective bid by 10% and floors at 0', () => {
    expect(reducePlacementPct(0.5)).toBeCloseTo(0.35);
    expect(reducePlacementPct(0.1)).toBe(0);
    expect(reducePlacementPct(0)).toBe(0);
  });

  it('reduces by explicit points without going below 0', () => {
    expect(applyPlacementReduction(0.5, 30)).toBeCloseTo(0.2);
    expect(applyPlacementReduction(0.2, 30)).toBe(0);
  });

  it('treats 30 clicks with zero orders as a zero unit', () => {
    expect(isZeroUnit(30)).toBe(true);
    expect(isZeroUnit(29)).toBe(false);
  });
});
