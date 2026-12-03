export interface PlacementBiddingEntry {
  placement: string;
  percentage: number | string;
}

export interface DynamicBidding {
  strategy?: string;
  placementBidding?: PlacementBiddingEntry[];
  [key: string]: unknown;
}

const NUMERIC_KEYS = new Set([
  'percentage',
  'bid',
  'defaultBid',
  'dailyBudget',
  'budget',
  'spend',
  'sales',
  'acos',
  'cpa',
]);

export function roundTo(value: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round((value + Number.EPSILON) * factor) / factor;
}

/**
 * 深拷贝并按 key 排序；数字统一保留两位小数。
 * 仅对已知数值键把字符串转数字，避免把广告编号转成数字。
 */
export function normalizeForCompare(value: unknown, key?: string): unknown {
  if (Array.isArray(value)) {
    return value.map((item) => normalizeForCompare(item));
  }
  if (value !== null && typeof value === 'object') {
    const object = value as Record<string, unknown>;
    const sortedKeys = Object.keys(object).sort();
    const result: Record<string, unknown> = {};
    for (const objectKey of sortedKeys) {
      result[objectKey] = normalizeForCompare(object[objectKey], objectKey);
    }
    return result;
  }
  if (typeof value === 'number') return roundTo(value);
  if (typeof value === 'string' && key !== undefined && NUMERIC_KEYS.has(key)) {
    const asNumber = Number(value);
    if (Number.isFinite(asNumber)) return roundTo(asNumber);
  }
  return value;
}

export function normalizePlacementBidding(
  entries: readonly PlacementBiddingEntry[] | null | undefined,
): PlacementBiddingEntry[] {
  if (!entries) return [];
  return entries
    .map((entry) => ({
      placement: String(entry.placement),
      percentage: Number(entry.percentage),
    }))
    .filter((entry) => Number.isFinite(entry.percentage) && entry.percentage !== 0)
    .sort((a, b) => a.placement.localeCompare(b.placement));
}

/**
 * 写入时 0% 必须显式下发，不能省略。
 */
export function toPlacementPayload(
  entries: readonly PlacementBiddingEntry[],
): PlacementBiddingEntry[] {
  return entries.map((entry) => ({
    placement: String(entry.placement),
    percentage: Number(entry.percentage),
  }));
}

export function comparePlacementBidding(
  expected: readonly PlacementBiddingEntry[],
  actual: readonly PlacementBiddingEntry[],
): boolean {
  return (
    JSON.stringify(normalizePlacementBidding(expected)) ===
    JSON.stringify(normalizePlacementBidding(actual))
  );
}

/**
 * 只替换 strategy 与 placementBidding，保留 dynamicBidding 里的其他字段。
 */
export function mergeDynamicBidding(
  remote: DynamicBidding,
  patch: { strategy: string; placementBidding: readonly PlacementBiddingEntry[] },
): DynamicBidding {
  return {
    ...remote,
    strategy: patch.strategy,
    placementBidding: toPlacementPayload(patch.placementBidding),
  };
}

export function compareDynamicBidding(expected: DynamicBidding, actual: DynamicBidding): boolean {
  return (
    JSON.stringify({
      strategy: expected.strategy ?? null,
      placementBidding: normalizePlacementBidding(expected.placementBidding),
    }) ===
    JSON.stringify({
      strategy: actual.strategy ?? null,
      placementBidding: normalizePlacementBidding(actual.placementBidding),
    })
  );
}

const RETRY_DELAYS_MS = [3000, 6000, 9000] as const;

/**
 * 429 重试：3/6/9 秒各一次，三次失败后返回 null。
 * attempt 从 1 开始。
 */
export function retryDelayMs(attempt: number): number | null {
  if (!Number.isInteger(attempt) || attempt < 1 || attempt > RETRY_DELAYS_MS.length) {
    return null;
  }
  return RETRY_DELAYS_MS[attempt - 1] ?? null;
}
