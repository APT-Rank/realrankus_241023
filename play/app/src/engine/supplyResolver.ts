import type { SupplyPolicy } from './types.ts';

export function resolveInitialPrimarySupply(
  policy: SupplyPolicy,
  householdCount: number,
  primarySupplyRatio = 0.05
): number {
  if (policy === 'FIXED_ONE') {
    return 1;
  }
  if (policy === 'HOUSEHOLD_BASED') {
    return Math.max(1, Math.floor(Math.max(1, householdCount) * primarySupplyRatio));
  }
  throw new Error(`Unsupported supply policy: ${String(policy)}`);
}
