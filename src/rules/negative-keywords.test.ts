import { describe, expect, it } from 'vitest';
import {
  DEFAULT_NEGATIVE_CONFIG,
  exactNegativeCandidates,
  filterExactAgainstPhrases,
  hitsTermList,
  isAsinTerm,
  phraseNegativeCandidates,
  sameTermDedupeCandidates,
  tokenize,
  urgencyFromClicks,
  type SearchTermRow,
} from './negative-keywords.js';

const makeRow = (overrides: Partial<SearchTermRow>): SearchTermRow => ({
  searchTerm: 'red camping lantern',
  campaignId: 'c1',
  campaignName: 'Campaign 1',
  adGroupId: 'a1',
  adGroupName: 'Ad group 1',
  clicks: 20,
  spend: 10,
  orders: 0,
  sales: 0,
  ...overrides,
});

describe('tokenization and term matching', () => {
  it('drops stop words and short tokens', () => {
    expect(tokenize('Camping Lantern for the Outdoor')).toEqual(['camping', 'lantern', 'outdoor']);
  });

  it('detects ASIN traffic', () => {
    expect(isAsinTerm('B0ABC12345')).toBe(true);
    expect(isAsinTerm('b0abc12345')).toBe(true);
    expect(isAsinTerm('B0ABC1234')).toBe(false);
    expect(isAsinTerm('camping lantern')).toBe(false);
  });

  it('protects core terms by whole-word containment in both directions', () => {
    const core = ['camping lantern'];
    expect(hitsTermList('camping lantern rechargeable', core)).toBe(true);
    expect(hitsTermList('lantern', core)).toBe(true);
    expect(hitsTermList('camping stove', core)).toBe(false);
  });

  it('maps click thresholds to urgency', () => {
    expect(urgencyFromClicks(19, 20, 30, 40)).toBe('observe');
    expect(urgencyFromClicks(30, 20, 30, 40)).toBe('warning');
    expect(urgencyFromClicks(40, 20, 30, 40)).toBe('urgent');
    expect(urgencyFromClicks(149, 100, 150, 200)).toBe('observe');
    expect(urgencyFromClicks(150, 100, 150, 200)).toBe('warning');
    expect(urgencyFromClicks(200, 100, 150, 200)).toBe('urgent');
  });
});

describe('exact negative candidates', () => {
  it('creates one candidate aggregating across campaign and ad group targets', () => {
    const rows = [
      makeRow({ campaignId: 'c1', adGroupId: 'a1', clicks: 10, spend: 5 }),
      makeRow({ campaignId: 'c2', adGroupId: 'a2', clicks: 10, spend: 7 }),
    ];
    const candidates = exactNegativeCandidates(rows);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      kind: 'exact',
      term: 'red camping lantern',
      matchType: 'negative_exact',
      clicks: 20,
      spend: 12,
      orders: 0,
      urgency: 'observe',
    });
    expect(candidates[0]?.targets).toHaveLength(2);
    expect(candidates[0]?.campaigns.sort()).toEqual(['c1', 'c2']);
  });

  it('uses 30 clicks for warning and 40 for urgent', () => {
    const warning = exactNegativeCandidates([makeRow({ clicks: 30 })]);
    const urgent = exactNegativeCandidates([makeRow({ clicks: 40 })]);
    expect(warning[0]?.urgency).toBe('warning');
    expect(urgent[0]?.urgency).toBe('urgent');
  });

  it('does not draft below the click threshold', () => {
    expect(exactNegativeCandidates([makeRow({ clicks: 19 })])).toHaveLength(0);
  });

  it('does not draft when total orders reach the protection line', () => {
    const rows = [
      makeRow({ campaignId: 'c1', clicks: 10, orders: 1 }),
      makeRow({ campaignId: 'c2', clicks: 10, orders: 1 }),
    ];
    expect(exactNegativeCandidates(rows)).toHaveLength(0);
  });

  it('does not draft a low-CVR term that still has orders at or above the line', () => {
    const rows = [makeRow({ clicks: 100, orders: 2 })];
    expect(exactNegativeCandidates(rows)).toHaveLength(0);
  });

  it('excludes ASIN search terms', () => {
    expect(exactNegativeCandidates([makeRow({ searchTerm: 'B0ABC12345', clicks: 50 })])).toHaveLength(0);
  });

  it('protects core terms and their whole-word containment', () => {
    const rows = [makeRow({ searchTerm: 'camping lantern rechargeable', clicks: 50 })];
    expect(exactNegativeCandidates(rows, { coreTerms: ['camping lantern'] })).toHaveLength(0);
  });

  it('marks allowlisted terms instead of removing them', () => {
    const rows = [makeRow({ searchTerm: 'camping lantern for hurricane', clicks: 30 })];
    const candidates = exactNegativeCandidates(rows, { allowlist: ['hurricane'] });
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({ allowlisted: true, relevance: 'allowlisted' });
  });

  it('returns nothing when the product disables negative keywords', () => {
    expect(exactNegativeCandidates([makeRow({ clicks: 50 })], { negativeDisabled: true })).toHaveLength(0);
  });

  it('sorts by spend and respects the limit', () => {
    const rows = [
      makeRow({ searchTerm: 'term a', clicks: 20, spend: 5 }),
      makeRow({ searchTerm: 'term b', clicks: 20, spend: 9 }),
      makeRow({ searchTerm: 'term c', clicks: 20, spend: 7 }),
    ];
    const candidates = exactNegativeCandidates(rows, { config: { maxExact: 2 } });
    expect(candidates.map((item) => item.term)).toEqual(['term b', 'term c']);
  });
});

describe('phrase negative candidates', () => {
  const phraseRows = (clicksPerRow: number): SearchTermRow[] => [
    makeRow({ searchTerm: 'red camping lantern', campaignId: 'c1', adGroupId: 'a1', clicks: clicksPerRow }),
    makeRow({ searchTerm: 'blue camping lantern', campaignId: 'c2', adGroupId: 'a2', clicks: clicksPerRow }),
    makeRow({ searchTerm: 'green camping lantern', campaignId: 'c1', adGroupId: 'a3', clicks: clicksPerRow }),
  ];

  it('drafts a 2-word phrase across 3 search terms and 2 campaigns', () => {
    const candidates = phraseNegativeCandidates(phraseRows(40));
    const campingLantern = candidates.find((item) => item.term === 'camping lantern');
    expect(campingLantern).toMatchObject({
      kind: 'phrase2',
      matchType: 'negative_phrase',
      clicks: 120,
      orders: 0,
    });
    expect(campingLantern?.campaigns.sort()).toEqual(['c1', 'c2']);
  });

  it('does not draft below 100 clicks', () => {
    const candidates = phraseNegativeCandidates(phraseRows(30));
    expect(candidates.find((item) => item.term === 'camping lantern')).toBeUndefined();
  });

  it('uses 150 clicks for warning and 200 for urgent', () => {
    const warning = phraseNegativeCandidates(phraseRows(50)).find((item) => item.term === 'camping lantern');
    const urgent = phraseNegativeCandidates(phraseRows(67)).find((item) => item.term === 'camping lantern');
    expect(warning?.urgency).toBe('warning');
    expect(urgent?.urgency).toBe('urgent');
  });

  it('drops a 3-word phrase that contains an already-valid 2-word phrase', () => {
    const rows = [
      makeRow({ searchTerm: 'red camping lantern', campaignId: 'c1', clicks: 40 }),
      makeRow({ searchTerm: 'red camping lantern light', campaignId: 'c2', clicks: 40 }),
      makeRow({ searchTerm: 'red camping lantern lamp', campaignId: 'c1', clicks: 40 }),
    ];
    const candidates = phraseNegativeCandidates(rows);
    expect(candidates.some((item) => item.term === 'red camping' && item.kind === 'phrase2')).toBe(true);
    expect(candidates.some((item) => item.term === 'red camping lantern' && item.kind === 'phrase3')).toBe(false);
  });

  it('marks allowlisted phrases without removing them', () => {
    const rows = [
      makeRow({ searchTerm: 'hurricane camping lantern', campaignId: 'c1', clicks: 40 }),
      makeRow({ searchTerm: 'hurricane camping light', campaignId: 'c2', clicks: 40 }),
      makeRow({ searchTerm: 'hurricane camping lamp', campaignId: 'c1', clicks: 40 }),
    ];
    const candidates = phraseNegativeCandidates(rows, { allowlist: ['hurricane camping'] });
    const candidate = candidates.find((item) => item.term === 'hurricane camping');
    expect(candidate?.allowlisted).toBe(true);
  });
});

describe('same-term deduplication candidates', () => {
  it('drafts only the zero-order campaign when the term converts elsewhere', () => {
    const rows = [
      makeRow({ searchTerm: 'wireless charger', campaignId: 'c1', adGroupId: 'a1', clicks: 25, orders: 2, spend: 30 }),
      makeRow({ searchTerm: 'wireless charger', campaignId: 'c2', adGroupId: 'a2', clicks: 25, orders: 0, spend: 20 }),
    ];
    const candidates = sameTermDedupeCandidates(rows);
    expect(candidates).toHaveLength(1);
    expect(candidates[0]).toMatchObject({
      kind: 'same_term',
      term: 'wireless charger',
      matchType: 'negative_exact',
      clicks: 25,
      orders: 0,
    });
    expect(candidates[0]?.targets).toEqual([
      expect.objectContaining({ campaignId: 'c2', adGroupId: 'a2' }),
    ]);
  });

  it('does not draft when the term has no orders anywhere', () => {
    const rows = [makeRow({ searchTerm: 'wireless charger', clicks: 30, orders: 0 })];
    expect(sameTermDedupeCandidates(rows)).toHaveLength(0);
  });

  it('does not draft when overall CVR is below 2%', () => {
    const rows = [
      makeRow({ searchTerm: 'wireless charger', campaignId: 'c1', clicks: 100, orders: 1 }),
      makeRow({ searchTerm: 'wireless charger', campaignId: 'c2', clicks: 25, orders: 0 }),
    ];
    expect(sameTermDedupeCandidates(rows)).toHaveLength(0);
  });
});

describe('exact versus phrase deduplication', () => {
  it('drops exact terms that contain an already-valid phrase', () => {
    const exact = exactNegativeCandidates([
      makeRow({ searchTerm: 'red camping lantern', clicks: 40 }),
    ]);
    const phrases = phraseNegativeCandidates([
      makeRow({ searchTerm: 'red camping lantern', campaignId: 'c1', clicks: 40 }),
      makeRow({ searchTerm: 'blue camping lantern', campaignId: 'c2', clicks: 40 }),
      makeRow({ searchTerm: 'green camping lantern', campaignId: 'c1', clicks: 40 }),
    ]);
    const filtered = filterExactAgainstPhrases(exact, phrases);
    expect(exact).toHaveLength(1);
    expect(filtered).toHaveLength(0);
  });
});

describe('defaults', () => {
  it('matches the reference thresholds', () => {
    expect(DEFAULT_NEGATIVE_CONFIG).toMatchObject({
      exactMinClicks: 20,
      exactLowCvr: 0.02,
      exactMaxOrders: 2,
      phraseMinClicks: 100,
      phraseMinDistinctTerms: 3,
      phraseMinCampaigns: 2,
      maxExact: 50,
      maxPhrase2: 30,
      maxPhrase3: 30,
      maxSameTerm: 40,
    });
  });
});
