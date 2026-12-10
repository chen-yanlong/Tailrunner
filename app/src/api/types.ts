// Mirrors docs/API.md (contract v1, frozen).
export type Level = 'safe' | 'caution' | 'danger' | 'unknown';
export type Severity = 'high' | 'medium' | 'low' | 'info';
export type L10n = { en: string; zh: string };
export type DataMode = 'live' | 'demo';
export type Grade = 'A' | 'B' | 'C' | 'D' | 'F';

export type FlagCode =
  | 'MINT_AUTHORITY_ACTIVE'
  | 'FREEZE_AUTHORITY_ACTIVE'
  | 'NO_POOL'
  | 'LOW_LIQUIDITY'
  | 'THIN_LIQUIDITY'
  | 'TOP10_CONCENTRATION_HIGH'
  | 'TOP10_CONCENTRATION_MED'
  | 'POOL_VERY_NEW'
  | 'POOL_NEW'
  | 'HIGH_VOLATILITY'
  | 'LOW_VOLUME'
  | 'LOW_GT_SCORE'
  | 'NO_MARKET_DATA'
  | 'VERIFIED_ASSET'
  | 'HONEYPOT';

export type Flag = {
  code: FlagCode;
  severity: Severity;
  penalty: number;
  title: L10n;
  detail: L10n;
  value?: number | string | null;
};

export type TokenSummary = {
  mint: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  amount: number;
  usdPrice: number | null;
  usdValue: number | null;
  change24hPct: number | null;
  score: number | null;
  level: Level;
  topFlags: FlagCode[];
};

export type TokenReport = {
  dataMode: DataMode;
  generatedAt: string;
  mint: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  usdPrice: number | null;
  change24hPct: number | null;
  marketCapUsd: number | null;
  fdvUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  topPool: {
    address: string;
    name: string | null;
    dex: string | null;
    createdAt: string | null;
    ageDays: number | null;
  } | null;
  holders: { count: number | null; top10Pct: number | null } | null;
  authorities: { mint: string | null; freeze: string | null; known: boolean };
  gtScore: number | null;
  verified: boolean;
  score: number | null;
  level: Level;
  flags: Flag[];
  source: 'coingecko';
};

export type WalletSummary = {
  tokenCount: number;
  analyzedCount: number;
  skippedCount: number;
  totalUsd: number;
  dangerCount: number;
  cautionCount: number;
  unknownCount: number;
  riskyUsd: number;
};

export type WalletReport = {
  dataMode: DataMode;
  generatedAt: string;
  address: string;
  score: number | null;
  grade: Grade | null;
  summary: WalletSummary;
  tokens: TokenSummary[];
  seeker: { hasSGT: boolean; sgtMint: string | null };
  source: 'coingecko';
};

export type SkrCard = {
  dataMode: DataMode;
  generatedAt: string;
  mint: string;
  symbol: 'SKR';
  name: string;
  imageUrl: string | null;
  usdPrice: number | null;
  change24hPct: number | null;
  marketCapUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  holders: number | null;
  pools: { address: string; name: string; dex: string | null; liquidityUsd: number | null }[];
  source: 'coingecko';
};

export type SeekerCheck = { address: string; hasSGT: boolean; sgtMint: string | null };
export type Health = { ok: boolean; dataMode: DataMode; version: string };

export type ApiErrorCode = 'INVALID_ADDRESS' | 'NOT_FOUND' | 'RATE_LIMITED' | 'UPSTREAM' | 'INTERNAL';
