import { describe, expect, it } from 'vitest';
import {
  canTransition,
  changeOrderKey,
  daysBetween,
  isExpired,
  planNextOrder,
  type LastOrderState,
} from './change-orders.js';

describe('change order key', () => {
  const base = {
    storeAuthorizationId: 'store-1',
    marketplace: 'US',
    type: 'bid',
    asin: 'B0ABC12345',
    scope: 'target',
    value: 'kw-1',
    round: 1,
  };

  it('includes every scoping field and the round', () => {
    const key = changeOrderKey(base);
    expect(key).toContain('store-1');
    expect(key).toContain('US');
    expect(key).toContain('bid');
    expect(key).toContain('B0ABC12345');
    expect(key).toContain('target');
    expect(key).toContain('kw-1');
    expect(key.endsWith('\u00011')).toBe(true);
  });

  it('separates round 1 and round 2 orders', () => {
    expect(changeOrderKey(base)).not.toBe(changeOrderKey({ ...base, round: 2 }));
  });
});

describe('plan next order', () => {
  const now = new Date('2026-11-30T00:00:00.000Z');
  const daysAgo = (days: number): Date => new Date(now.getTime() - days * 86_400_000);
  const state = (status: LastOrderState['status'], handledAt: Date | null): LastOrderState => ({
    status,
    handledAt,
  });

  it('creates when there is no previous order', () => {
    expect(planNextOrder(null, now)).toBe('create');
  });

  it('updates pending and expired orders', () => {
    expect(planNextOrder(state('pending', null), now)).toBe('update');
    expect(planNextOrder(state('expired', null), now)).toBe('update');
  });

  it('skips orders that have not finished the previous round', () => {
    for (const status of ['approved', 'executing', 'failed', 'rolling_back'] as const) {
      expect(planNextOrder(state(status, daysAgo(99)), now)).toBe('skip');
    }
  });

  it('requires cooldown before creating the next round after a handled order', () => {
    for (const status of ['effective', 'manual_adopted', 'rolled_back'] as const) {
      expect(planNextOrder(state(status, daysAgo(2)), now)).toBe('skip');
      expect(planNextOrder(state(status, daysAgo(3)), now)).toBe('create');
    }
  });

  it('holds ignored orders for the freshness window', () => {
    expect(planNextOrder(state('ignored', daysAgo(6)), now)).toBe('skip');
    expect(planNextOrder(state('ignored', daysAgo(7)), now)).toBe('create');
  });

  it('skips handled orders without a handled timestamp', () => {
    expect(planNextOrder(state('effective', null), now)).toBe('skip');
    expect(planNextOrder(state('ignored', null), now)).toBe('skip');
  });

  it('accepts custom cooldown and freshness windows', () => {
    expect(planNextOrder(state('effective', daysAgo(4)), now, { cooldownDays: 5 })).toBe('skip');
    expect(planNextOrder(state('ignored', daysAgo(4)), now, { freshnessDays: 3 })).toBe('create');
  });
});

describe('expiry and transitions', () => {
  it('treats expires_at at or before now as expired', () => {
    const now = new Date('2026-11-30T00:00:00.000Z');
    expect(isExpired(new Date('2026-11-30T00:00:00.000Z'), now)).toBe(true);
    expect(isExpired(new Date('2026-11-30T00:00:01.000Z'), now)).toBe(false);
    expect(isExpired(null, now)).toBe(false);
  });

  it('allows the documented state transitions', () => {
    expect(canTransition('pending', 'approved')).toBe(true);
    expect(canTransition('pending', 'manual_adopted')).toBe(true);
    expect(canTransition('pending', 'ignored')).toBe(true);
    expect(canTransition('ignored', 'pending')).toBe(true);
    expect(canTransition('approved', 'executing')).toBe(true);
    expect(canTransition('executing', 'effective')).toBe(true);
    expect(canTransition('executing', 'failed')).toBe(true);
    expect(canTransition('failed', 'approved')).toBe(true);
    expect(canTransition('effective', 'rolling_back')).toBe(true);
    expect(canTransition('rolling_back', 'rolled_back')).toBe(true);
  });

  it('forbids skipping approval or undoing final states', () => {
    expect(canTransition('pending', 'executing')).toBe(false);
    expect(canTransition('effective', 'pending')).toBe(false);
    expect(canTransition('rolled_back', 'pending')).toBe(false);
  });

  it('computes whole-day differences', () => {
    expect(daysBetween(new Date('2026-11-27T00:00:00Z'), new Date('2026-11-30T00:00:00Z'))).toBe(3);
  });
});
