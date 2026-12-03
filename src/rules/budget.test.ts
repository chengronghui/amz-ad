import { describe, expect, it } from 'vitest';
import {
  hasGoodPlacement,
  reduceBudget,
  shouldCloseCampaign,
  shouldReduceBudget,
  type BudgetReduceInput,
  type CloseCampaignInput,
} from './budget.js';

const reduceBase: BudgetReduceInput = {
  clicks7: 40,
  acos7: 0.7,
  acos14: 0.65,
  cpa7: 20,
  affordableCpa: 12,
  orders7: 4,
  spend7: 80,
  dailyBudget: 20,
  clicks14: 80,
  orders14: 8,
  closeCampaignOption: false,
};

describe('reduce budget', () => {
  it('reduces 20% and floors at 5 dollars', () => {
    expect(reduceBudget(30)).toBe(24);
    expect(reduceBudget(6)).toBe(5);
    expect(reduceBudget(5)).toBe(5);
  });

  it('requires both ACoS windows above 60% and CPA above affordable', () => {
    expect(shouldReduceBudget(reduceBase).reduce).toBe(true);
    expect(shouldReduceBudget({ ...reduceBase, acos14: 0.5 }).reduce).toBe(false);
    expect(shouldReduceBudget({ ...reduceBase, cpa7: 10 }).reduce).toBe(false);
  });

  it('reduces when the close-campaign option is present', () => {
    const decision = shouldReduceBudget({ ...reduceBase, closeCampaignOption: true });
    expect(decision.reduce).toBe(true);
    expect(decision.closeOption).toBe(true);
    expect(decision.reasons).toContain('关闭活动选项成立');
  });

  it('reduces zero-conversion campaigns that burned at least 3 days of budget', () => {
    const decision = shouldReduceBudget({
      ...reduceBase,
      clicks7: 50,
      orders7: 0,
      spend7: 60,
      dailyBudget: 20,
      clicks14: 100,
      orders14: 0,
      acos7: 0,
      acos14: 0,
      cpa7: null,
    });
    expect(decision.reduce).toBe(true);
    expect(decision.reasons.join()).toContain('零转化烧预算');
  });

  it('does not reduce a zero-conversion campaign below 3 days of spend', () => {
    const decision = shouldReduceBudget({
      ...reduceBase,
      clicks7: 50,
      orders7: 0,
      spend7: 59,
      dailyBudget: 20,
      clicks14: 100,
      orders14: 0,
      acos7: 0,
      acos14: 0,
      cpa7: null,
    });
    expect(decision.reduce).toBe(false);
  });
});

describe('good placement', () => {
  it('requires at least one placement with orders and CPA under the line', () => {
    expect(
      hasGoodPlacement(
        [
          { placement: 'TOS', clicks7: 20, orders7: 2, cpa7: 8 },
          { placement: 'ROS', clicks7: 20, orders7: 3, cpa7: 20 },
        ],
        10,
      ),
    ).toBe(true);
    expect(
      hasGoodPlacement([{ placement: 'ROS', clicks7: 20, orders7: 3, cpa7: 20 }], 10),
    ).toBe(false);
    expect(hasGoodPlacement([{ placement: 'TOS', clicks7: 20, orders7: 2, cpa7: 8 }], null)).toBe(false);
  });
});

describe('close campaign option', () => {
  const base: CloseCampaignInput = {
    clicks7: 40,
    cvr7: 0.03,
    cpa7: 20,
    affordableCpa: 12,
    goodPlacementExists7: false,
    clicks14: 80,
    cvr14: 0.03,
    cpa14: 20,
    goodPlacementExists14: false,
  };

  it('offers close when conversion is under 5%, CPA is over the line and no placement is good', () => {
    expect(shouldCloseCampaign(base)).toBe(true);
  });

  it('does not close when there is a good placement', () => {
    expect(shouldCloseCampaign({ ...base, goodPlacementExists7: true })).toBe(false);
    expect(shouldCloseCampaign({ ...base, goodPlacementExists14: true })).toBe(false);
  });

  it('does not close when CPA is affordable', () => {
    expect(shouldCloseCampaign({ ...base, cpa7: 10, cpa14: 10 })).toBe(false);
  });

  it('does not close below the 30-click sample', () => {
    expect(shouldCloseCampaign({ ...base, clicks7: 29 })).toBe(false);
    expect(shouldCloseCampaign({ ...base, clicks14: 29 })).toBe(false);
  });
});
