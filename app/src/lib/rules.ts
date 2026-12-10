import type { FlagCode, Severity } from '../api/types';

/** Mirrors docs/RISK-RULES.md. */
export const RULES: readonly { code: Exclude<FlagCode, 'NO_MARKET_DATA' | 'VERIFIED_ASSET'>; severity: Severity; penalty: number }[] = [
  { code: 'HONEYPOT', severity: 'high', penalty: 50 },
  { code: 'NO_POOL', severity: 'high', penalty: 30 },
  { code: 'MINT_AUTHORITY_ACTIVE', severity: 'high', penalty: 25 },
  { code: 'FREEZE_AUTHORITY_ACTIVE', severity: 'high', penalty: 25 },
  { code: 'LOW_LIQUIDITY', severity: 'high', penalty: 25 },
  { code: 'TOP10_CONCENTRATION_HIGH', severity: 'high', penalty: 20 },
  { code: 'POOL_VERY_NEW', severity: 'high', penalty: 20 },
  { code: 'THIN_LIQUIDITY', severity: 'medium', penalty: 10 },
  { code: 'TOP10_CONCENTRATION_MED', severity: 'medium', penalty: 10 },
  { code: 'POOL_NEW', severity: 'medium', penalty: 10 },
  { code: 'HIGH_VOLATILITY', severity: 'medium', penalty: 10 },
  { code: 'LOW_VOLUME', severity: 'medium', penalty: 10 },
  { code: 'LOW_GT_SCORE', severity: 'medium', penalty: 10 },
] as const;
