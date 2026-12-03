import type { Urgency } from './types.js';

export interface SearchTermRow {
  searchTerm: string;
  campaignId: string;
  campaignName?: string;
  adGroupId: string;
  adGroupName?: string;
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
}

export interface NegativeTarget {
  campaignId: string;
  campaignName?: string;
  adGroupId?: string;
  adGroupName?: string;
}

export type NegativeKind = 'exact' | 'phrase2' | 'phrase3' | 'same_term';

export type NegativeMatchType = 'negative_exact' | 'negative_phrase';

export interface NegativeCandidate {
  kind: NegativeKind;
  term: string;
  matchType: NegativeMatchType;
  targets: NegativeTarget[];
  campaigns: string[];
  clicks: number;
  spend: number;
  orders: number;
  cvr: number | null;
  urgency: Urgency;
  allowlisted: boolean;
  relevance: 'unknown' | 'allowlisted';
  reason: string;
}

export interface NegativeConfig {
  exactMinClicks: number;
  exactLowCvr: number;
  exactMaxOrders: number;
  phraseMinClicks: number;
  phraseLowCvr: number;
  phraseMinDistinctTerms: number;
  phraseMinCampaigns: number;
  phraseMaxOrders: number;
  sameTermMinClicks: number;
  sameTermMinTotalOrders: number;
  sameTermMinTotalCvr: number;
  maxExact: number;
  maxPhrase2: number;
  maxPhrase3: number;
  maxSameTerm: number;
  stopWords: readonly string[];
}

export const STOP_WORDS = [
  'for',
  'with',
  'the',
  'and',
  'of',
  'to',
  'in',
  'on',
  'or',
  'by',
  'at',
  'an',
  'as',
  'from',
  'your',
  'my',
  'is',
  'are',
] as const;

export const DEFAULT_NEGATIVE_CONFIG: NegativeConfig = {
  exactMinClicks: 20,
  exactLowCvr: 0.02,
  exactMaxOrders: 2,
  phraseMinClicks: 100,
  phraseLowCvr: 0.02,
  phraseMinDistinctTerms: 3,
  phraseMinCampaigns: 2,
  phraseMaxOrders: 2,
  sameTermMinClicks: 20,
  sameTermMinTotalOrders: 1,
  sameTermMinTotalCvr: 0.02,
  maxExact: 50,
  maxPhrase2: 30,
  maxPhrase3: 30,
  maxSameTerm: 40,
  stopWords: STOP_WORDS,
};

export interface CandidateOptions {
  coreTerms?: readonly string[];
  allowlist?: readonly string[];
  negativeDisabled?: boolean;
  config?: Partial<NegativeConfig>;
}

interface Metrics {
  clicks: number;
  spend: number;
  orders: number;
  sales: number;
}

interface TermAgg {
  term: string;
  normalized: string;
  metrics: Metrics;
  targets: NegativeTarget[];
  targetKeys: Set<string>;
}

interface PhraseAgg {
  phrase: string;
  metrics: Metrics;
  terms: Set<string>;
  campaigns: Map<string, NegativeTarget>;
}

const ASIN_PATTERN = /^b0[a-z0-9]{8}$/i;

export function normalizeTerm(term: string): string {
  return term.trim().toLowerCase().replace(/\s+/g, ' ');
}

export function isAsinTerm(term: string): boolean {
  return ASIN_PATTERN.test(term.trim());
}

export function tokenize(term: string, stopWords: readonly string[] = STOP_WORDS): string[] {
  const stop = new Set(stopWords.map((word) => word.toLowerCase()));
  return normalizeTerm(term)
    .split(/[^a-z0-9]+/)
    .filter((token) => token.length >= 2 && !stop.has(token));
}

export function ngrams(tokens: readonly string[], size: number): string[] {
  if (size <= 0 || tokens.length < size) return [];
  const result: string[] = [];
  for (let index = 0; index <= tokens.length - size; index += 1) {
    result.push(tokens.slice(index, index + size).join(' '));
  }
  return result;
}

function containsSequence(haystack: readonly string[], needle: readonly string[]): boolean {
  if (needle.length === 0 || needle.length > haystack.length) return false;
  for (let index = 0; index <= haystack.length - needle.length; index += 1) {
    let matched = true;
    for (let offset = 0; offset < needle.length; offset += 1) {
      if (haystack[index + offset] !== needle[offset]) {
        matched = false;
        break;
      }
    }
    if (matched) return true;
  }
  return false;
}

/**
 * 核心词与整词互相包含：camping lantern 保护 camping lantern rechargeable 与 lantern。
 */
export function hitsTermList(term: string, terms: readonly string[]): boolean {
  if (terms.length === 0) return false;
  const tokens = tokenize(term);
  if (tokens.length === 0) return false;
  return terms.some((candidate) => {
    const candidateTokens = tokenize(candidate);
    return (
      containsSequence(tokens, candidateTokens) || containsSequence(candidateTokens, tokens)
    );
  });
}

export function cvrOf(metrics: Metrics): number | null {
  return metrics.clicks > 0 ? metrics.orders / metrics.clicks : null;
}

export function urgencyFromClicks(
  clicks: number,
  observe: number,
  warning: number,
  urgent: number,
): Urgency {
  if (clicks >= urgent) return 'urgent';
  if (clicks >= warning) return 'warning';
  return 'observe';
}

function addMetrics(target: Metrics, source: Metrics): void {
  target.clicks += source.clicks;
  target.spend += source.spend;
  target.orders += source.orders;
  target.sales += source.sales;
}

function aggregateTerms(rows: readonly SearchTermRow[]): TermAgg[] {
  const map = new Map<string, TermAgg>();
  for (const row of rows) {
    const normalized = normalizeTerm(row.searchTerm);
    if (!normalized) continue;
    const current =
      map.get(normalized) ??
      ({
        term: row.searchTerm.trim(),
        normalized,
        metrics: { clicks: 0, spend: 0, orders: 0, sales: 0 },
        targets: [],
        targetKeys: new Set<string>(),
      } satisfies TermAgg);
    addMetrics(current.metrics, row);
    const targetKey = `${row.campaignId}::${row.adGroupId}`;
    if (!current.targetKeys.has(targetKey)) {
      current.targetKeys.add(targetKey);
      current.targets.push({
        campaignId: row.campaignId,
        campaignName: row.campaignName,
        adGroupId: row.adGroupId,
        adGroupName: row.adGroupName,
      });
    }
    map.set(normalized, current);
  }
  return [...map.values()];
}

function aggregateRows(rows: readonly SearchTermRow[]): SearchTermRow[] {
  const map = new Map<string, SearchTermRow>();
  for (const row of rows) {
    const key = `${normalizeTerm(row.searchTerm)}::${row.campaignId}::${row.adGroupId}`;
    const current = map.get(key);
    if (current) {
      current.clicks += row.clicks;
      current.spend += row.spend;
      current.orders += row.orders;
      current.sales += row.sales;
    } else {
      map.set(key, { ...row });
    }
  }
  return [...map.values()];
}

function isLowPerformance(metrics: Metrics, lowCvr: number, maxOrders: number): boolean {
  if (metrics.orders >= maxOrders) return false;
  const cvr = cvrOf(metrics);
  return metrics.orders === 0 || (cvr !== null && cvr < lowCvr);
}

function phraseReason(phrase: string, agg: PhraseAgg, config: NegativeConfig): string {
  return `词组「${phrase}」跨 ${agg.terms.size} 个搜索词、${agg.campaigns.size} 个活动，${agg.metrics.clicks} 次点击 ${agg.metrics.orders} 单，花费 $${agg.metrics.spend.toFixed(2)}；门槛 ${config.phraseMinClicks} 点击。`;
}

function exactReason(term: string, agg: TermAgg, config: NegativeConfig): string {
  return `「${term}」${agg.metrics.clicks} 次点击 ${agg.metrics.orders} 单，转化率 ${((cvrOf(agg.metrics) ?? 0) * 100).toFixed(1)}%，花费 $${agg.metrics.spend.toFixed(2)}；门槛 ${config.exactMinClicks} 点击。`;
}

export function exactNegativeCandidates(
  rows: readonly SearchTermRow[],
  options: CandidateOptions = {},
): NegativeCandidate[] {
  if (options.negativeDisabled) return [];
  const config = { ...DEFAULT_NEGATIVE_CONFIG, ...options.config };
  const coreTerms = options.coreTerms ?? [];
  const allowlist = options.allowlist ?? [];
  const candidates: NegativeCandidate[] = [];

  for (const agg of aggregateTerms(rows)) {
    if (isAsinTerm(agg.term)) continue;
    if (agg.metrics.orders >= config.exactMaxOrders) continue;
    if (hitsTermList(agg.term, coreTerms)) continue;
    if (!isLowPerformance(agg.metrics, config.exactLowCvr, config.exactMaxOrders)) continue;
    if (agg.metrics.clicks < config.exactMinClicks) continue;

    const allowlisted = hitsTermList(agg.term, allowlist);
    candidates.push({
      kind: 'exact',
      term: agg.term,
      matchType: 'negative_exact',
      targets: agg.targets,
      campaigns: [...new Set(agg.targets.map((target) => target.campaignId))],
      clicks: agg.metrics.clicks,
      spend: agg.metrics.spend,
      orders: agg.metrics.orders,
      cvr: cvrOf(agg.metrics),
      urgency: urgencyFromClicks(agg.metrics.clicks, config.exactMinClicks, 30, 40),
      allowlisted,
      relevance: allowlisted ? 'allowlisted' : 'unknown',
      reason: exactReason(agg.term, agg, config),
    });
  }

  return candidates.sort((a, b) => b.spend - a.spend).slice(0, config.maxExact);
}

function buildPhraseAggs(rows: readonly SearchTermRow[], size: number): Map<string, PhraseAgg> {
  const map = new Map<string, PhraseAgg>();
  for (const row of aggregateRows(rows)) {
    if (isAsinTerm(row.searchTerm)) continue;
    const tokens = tokenize(row.searchTerm);
    for (const phrase of ngrams(tokens, size)) {
      const current =
        map.get(phrase) ??
        ({
          phrase,
          metrics: { clicks: 0, spend: 0, orders: 0, sales: 0 },
          terms: new Set<string>(),
          campaigns: new Map<string, NegativeTarget>(),
        } satisfies PhraseAgg);
      addMetrics(current.metrics, row);
      current.terms.add(normalizeTerm(row.searchTerm));
      current.campaigns.set(row.campaignId, {
        campaignId: row.campaignId,
        campaignName: row.campaignName,
      });
      map.set(phrase, current);
    }
  }
  return map;
}

function phraseCandidates(
  rows: readonly SearchTermRow[],
  size: 2 | 3,
  config: NegativeConfig,
  options: CandidateOptions,
  excludedPhrases: readonly string[],
): NegativeCandidate[] {
  const coreTerms = options.coreTerms ?? [];
  const allowlist = options.allowlist ?? [];
  const candidates: NegativeCandidate[] = [];

  for (const agg of buildPhraseAggs(rows, size).values()) {
    if (hitsTermList(agg.phrase, coreTerms)) continue;
    if (excludedPhrases.some((phrase) => containsSequence(
      tokenize(agg.phrase),
      tokenize(phrase),
    ))) {
      continue;
    }
    if (agg.metrics.orders >= config.phraseMaxOrders) continue;
    if (!isLowPerformance(agg.metrics, config.phraseLowCvr, config.phraseMaxOrders)) continue;
    if (agg.metrics.clicks < config.phraseMinClicks) continue;
    if (agg.terms.size < config.phraseMinDistinctTerms) continue;
    if (agg.campaigns.size < config.phraseMinCampaigns) continue;

    const allowlisted = hitsTermList(agg.phrase, allowlist);
    candidates.push({
      kind: size === 2 ? 'phrase2' : 'phrase3',
      term: agg.phrase,
      matchType: 'negative_phrase',
      targets: [...agg.campaigns.values()],
      campaigns: [...agg.campaigns.keys()],
      clicks: agg.metrics.clicks,
      spend: agg.metrics.spend,
      orders: agg.metrics.orders,
      cvr: cvrOf(agg.metrics),
      urgency: urgencyFromClicks(agg.metrics.clicks, config.phraseMinClicks, 150, 200),
      allowlisted,
      relevance: allowlisted ? 'allowlisted' : 'unknown',
      reason: phraseReason(agg.phrase, agg, config),
    });
  }

  const limit = size === 2 ? config.maxPhrase2 : config.maxPhrase3;
  return candidates.sort((a, b) => b.spend - a.spend).slice(0, limit);
}

export function phraseNegativeCandidates(
  rows: readonly SearchTermRow[],
  options: CandidateOptions = {},
): NegativeCandidate[] {
  if (options.negativeDisabled) return [];
  const config = { ...DEFAULT_NEGATIVE_CONFIG, ...options.config };
  const phrase2 = phraseCandidates(rows, 2, config, options, []);
  const phrase3 = phraseCandidates(rows, 3, config, options, phrase2.map((item) => item.term));
  return [...phrase2, ...phrase3];
}

export function sameTermDedupeCandidates(
  rows: readonly SearchTermRow[],
  options: CandidateOptions = {},
): NegativeCandidate[] {
  if (options.negativeDisabled) return [];
  const config = { ...DEFAULT_NEGATIVE_CONFIG, ...options.config };
  const coreTerms = options.coreTerms ?? [];
  const allowlist = options.allowlist ?? [];
  const totals = new Map<string, Metrics>();

  for (const row of rows) {
    const key = normalizeTerm(row.searchTerm);
    const current = totals.get(key) ?? { clicks: 0, spend: 0, orders: 0, sales: 0 };
    addMetrics(current, row);
    totals.set(key, current);
  }

  const candidates: NegativeCandidate[] = [];
  for (const row of aggregateRows(rows)) {
    if (isAsinTerm(row.searchTerm)) continue;
    if (row.clicks < config.sameTermMinClicks || row.orders !== 0) continue;
    if (hitsTermList(row.searchTerm, coreTerms)) continue;
    const total = totals.get(normalizeTerm(row.searchTerm));
    if (!total) continue;
    const totalCvr = cvrOf(total);
    if (total.orders < config.sameTermMinTotalOrders) continue;
    if (totalCvr === null || totalCvr < config.sameTermMinTotalCvr) continue;

    const allowlisted = hitsTermList(row.searchTerm, allowlist);
    candidates.push({
      kind: 'same_term',
      term: row.searchTerm,
      matchType: 'negative_exact',
      targets: [
        {
          campaignId: row.campaignId,
          campaignName: row.campaignName,
          adGroupId: row.adGroupId,
          adGroupName: row.adGroupName,
        },
      ],
      campaigns: [row.campaignId],
      clicks: row.clicks,
      spend: row.spend,
      orders: 0,
      cvr: 0,
      urgency: urgencyFromClicks(row.clicks, config.sameTermMinClicks, 30, 40),
      allowlisted,
      relevance: allowlisted ? 'allowlisted' : 'unknown',
      reason: `该词在本活动 ${row.clicks} 次点击零转化（花费 $${row.spend.toFixed(2)}），但在其他活动合计 ${total.orders} 单、转化率 ${((totalCvr ?? 0) * 100).toFixed(1)}%——本活动否掉，预算归拢给出单活动。`,
    });
  }

  return candidates.sort((a, b) => b.spend - a.spend).slice(0, config.maxSameTerm);
}

/**
 * 精准候选如果包含已成立词组，则不再重复出单。
 */
export function filterExactAgainstPhrases(
  exact: readonly NegativeCandidate[],
  phrases: readonly NegativeCandidate[],
): NegativeCandidate[] {
  return exact.filter(
    (candidate) =>
      !phrases.some((phrase) =>
        containsSequence(tokenize(candidate.term), tokenize(phrase.term)),
      ),
  );
}
