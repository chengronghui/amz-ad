import type { ChangeOrderStatus } from './types.js';

export interface ChangeOrderKeyInput {
  storeAuthorizationId: string;
  marketplace: string;
  type: string;
  asin: string;
  scope: string;
  value: string;
  round: number;
}

/**
 * 唯一键：店铺授权 + 站点 + 类型 + ASIN + 范围 + 值 + 轮次。
 * 轮次必须参与，否则第二轮降价单会撞上第一张已生效单。
 */
export function changeOrderKey(input: ChangeOrderKeyInput): string {
  return [
    input.storeAuthorizationId,
    input.marketplace,
    input.type,
    input.asin,
    input.scope,
    input.value,
    String(input.round),
  ].join('\u0001');
}

export type NextOrderAction = 'create' | 'update' | 'skip';

export interface LastOrderState {
  status: ChangeOrderStatus;
  handledAt: Date | null;
}

export interface NextOrderOptions {
  cooldownDays: number;
  freshnessDays: number;
}

export const DEFAULT_NEXT_ORDER_OPTIONS: NextOrderOptions = {
  cooldownDays: 3,
  freshnessDays: 7,
};

export function daysBetween(from: Date, to: Date): number {
  return (to.getTime() - from.getTime()) / 86_400_000;
}

export function planNextOrder(
  last: LastOrderState | null,
  now: Date,
  options: Partial<NextOrderOptions> = {},
): NextOrderAction {
  if (last === null) return 'create';
  const config = { ...DEFAULT_NEXT_ORDER_OPTIONS, ...options };

  switch (last.status) {
    case 'pending':
    case 'expired':
      return 'update';
    case 'approved':
    case 'executing':
    case 'failed':
    case 'rolling_back':
      return 'skip';
    case 'effective':
    case 'manual_adopted':
    case 'rolled_back': {
      if (last.handledAt === null) return 'skip';
      return daysBetween(last.handledAt, now) >= config.cooldownDays ? 'create' : 'skip';
    }
    case 'ignored': {
      if (last.handledAt === null) return 'skip';
      return daysBetween(last.handledAt, now) >= config.freshnessDays ? 'create' : 'skip';
    }
    default:
      return 'skip';
  }
}

export function isExpired(expiresAt: Date | null, now: Date): boolean {
  if (expiresAt === null) return false;
  return expiresAt.getTime() <= now.getTime();
}

const ALLOWED_TRANSITIONS: ReadonlySet<string> = new Set([
  'pending->approved',
  'pending->manual_adopted',
  'pending->ignored',
  'pending->expired',
  'ignored->pending',
  'expired->pending',
  'approved->pending',
  'approved->executing',
  'manual_adopted->pending',
  'executing->effective',
  'executing->failed',
  'failed->approved',
  'executing->rolling_back',
  'effective->rolling_back',
  'failed->rolling_back',
  'rolling_back->rolled_back',
  'rolling_back->failed',
]);

export function canTransition(from: ChangeOrderStatus, to: ChangeOrderStatus): boolean {
  return ALLOWED_TRANSITIONS.has(`${from}->${to}`);
}
