import { describe, expect, it } from 'vitest';
import {
  compareDynamicBidding,
  comparePlacementBidding,
  mergeDynamicBidding,
  normalizeForCompare,
  normalizePlacementBidding,
  retryDelayMs,
  roundTo,
  toPlacementPayload,
} from './executor.js';

describe('normalization', () => {
  it('sorts object keys recursively so jsonb key order does not matter', () => {
    const left = { b: 1, a: { d: 2, c: 3 } };
    const right = { a: { c: 3, d: 2 }, b: 1 };
    expect(JSON.stringify(normalizeForCompare(left))).toBe(JSON.stringify(normalizeForCompare(right)));
  });

  it('rounds numbers to two decimals', () => {
    expect(roundTo(1.005)).toBeCloseTo(1.01);
    expect(normalizeForCompare({ bid: 1.2345 })).toEqual({ bid: 1.23 });
  });

  it('converts numeric strings only for known numeric keys', () => {
    expect(normalizeForCompare({ percentage: '50' })).toEqual({ percentage: 50 });
    expect(normalizeForCompare({ campaignId: '123' })).toEqual({ campaignId: '123' });
  });
});

describe('placement bidding', () => {
  it('drops 0% entries and sorts by placement for comparison', () => {
    const normalized = normalizePlacementBidding([
      { placement: 'PLACEMENT_PRODUCT_PAGE', percentage: '20' },
      { placement: 'PLACEMENT_TOP', percentage: 30 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
    ]);
    expect(normalized).toEqual([
      { placement: 'PLACEMENT_PRODUCT_PAGE', percentage: 20 },
      { placement: 'PLACEMENT_TOP', percentage: 30 },
    ]);
  });

  it('treats an omitted 0% entry as equal to an explicit 0% entry on readback', () => {
    expect(
      comparePlacementBidding(
        [
          { placement: 'PLACEMENT_TOP', percentage: 30 },
          { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
          { placement: 'PLACEMENT_PRODUCT_PAGE', percentage: 20 },
        ],
        [
          { placement: 'PLACEMENT_TOP', percentage: '30' },
          { placement: 'PLACEMENT_PRODUCT_PAGE', percentage: 20 },
        ],
      ),
    ).toBe(true);
  });

  it('keeps explicit 0% in the write payload', () => {
    expect(
      toPlacementPayload([
        { placement: 'PLACEMENT_TOP', percentage: 30 },
        { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
      ]),
    ).toEqual([
      { placement: 'PLACEMENT_TOP', percentage: 30 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
    ]);
  });
});

describe('dynamic bidding merge', () => {
  const remote = {
    strategy: 'AUTO_FOR_SALES',
    placementBidding: [
      { placement: 'PLACEMENT_TOP', percentage: 30 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
    ],
    audienceBidding: { enabled: true },
  };

  it('preserves fields other than strategy and placementBidding', () => {
    const merged = mergeDynamicBidding(remote, {
      strategy: 'MANUAL',
      placementBidding: [
        { placement: 'PLACEMENT_TOP', percentage: 50 },
        { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
      ],
    });
    expect(merged.strategy).toBe('MANUAL');
    expect(merged.audienceBidding).toEqual({ enabled: true });
    expect(merged.placementBidding).toEqual([
      { placement: 'PLACEMENT_TOP', percentage: 50 },
      { placement: 'PLACEMENT_REST_OF_SEARCH', percentage: 0 },
    ]);
  });

  it('compares only strategy and placement bidding', () => {
    expect(
      compareDynamicBidding(
        { strategy: 'MANUAL', placementBidding: [{ placement: 'PLACEMENT_TOP', percentage: 50 }] },
        { strategy: 'MANUAL', placementBidding: [{ placement: 'PLACEMENT_TOP', percentage: '50' }] },
      ),
    ).toBe(true);
    expect(
      compareDynamicBidding(
        { strategy: 'MANUAL', placementBidding: [{ placement: 'PLACEMENT_TOP', percentage: 50 }] },
        { strategy: 'AUTO_FOR_SALES', placementBidding: [{ placement: 'PLACEMENT_TOP', percentage: 50 }] },
      ),
    ).toBe(false);
  });
});

describe('retry delays', () => {
  it('returns 3, 6 and 9 seconds for the first three retries', () => {
    expect(retryDelayMs(1)).toBe(3000);
    expect(retryDelayMs(2)).toBe(6000);
    expect(retryDelayMs(3)).toBe(9000);
  });

  it('returns null after the third retry', () => {
    expect(retryDelayMs(4)).toBeNull();
    expect(retryDelayMs(0)).toBeNull();
  });
});
