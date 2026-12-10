# TAILRUNNER Proxy API — contract v1 (frozen; change only via orchestrator)

Base URL: `EXPO_PUBLIC_API_URL` in the app (e.g. `https://tailrunner-proxy.<acct>.workers.dev`). All responses JSON, UTF-8, CORS `*`.
The app NEVER talks to Coingecko directly; the Coingecko key exists only as a Worker secret.

## Common
- `dataMode`: `"live"` (real Coingecko data) or `"demo"` (no key / key expired / upstream failed → deterministic fixtures). The app must show a "DEMO DATA" badge when `demo`.
- Error body: `{ "error": { "code": "INVALID_ADDRESS" | "NOT_FOUND" | "RATE_LIMITED" | "UPSTREAM" | "INTERNAL", "message": string } }` with HTTP 400 / 404 / 429 / 502 / 500.
- Localised strings are `{ "en": string, "zh": string }` (zh = 繁體中文, Taiwan wording). The app picks the language.
- Addresses: base58 Solana public keys, 32–44 chars; anything else → 400 `INVALID_ADDRESS`.

## Types
```ts
type Level = "safe" | "caution" | "danger" | "unknown";
type Severity = "high" | "medium" | "low" | "info";
type L10n = { en: string; zh: string };

type Flag = {
  code: FlagCode;
  severity: Severity;
  penalty: number;        // points subtracted from 100
  title: L10n;            // short, e.g. "Mint authority active" / "增發權限仍在"
  detail: L10n;           // one plain-language sentence, may include numbers
  value?: number | string | null;
};
type FlagCode =
  | "MINT_AUTHORITY_ACTIVE" | "FREEZE_AUTHORITY_ACTIVE"
  | "NO_POOL" | "LOW_LIQUIDITY" | "THIN_LIQUIDITY"
  | "TOP10_CONCENTRATION_HIGH" | "TOP10_CONCENTRATION_MED"
  | "POOL_VERY_NEW" | "POOL_NEW"
  | "HIGH_VOLATILITY" | "LOW_VOLUME" | "LOW_GT_SCORE"
  | "NO_MARKET_DATA" | "VERIFIED_ASSET" | "HONEYPOT";

type TokenSummary = {
  mint: string; symbol: string | null; name: string | null; imageUrl: string | null;
  amount: number;              // UI amount (decimals applied)
  usdPrice: number | null; usdValue: number | null; change24hPct: number | null;
  score: number | null;        // 0–100, null when level = unknown
  level: Level;
  topFlags: FlagCode[];        // up to 3, worst first
};

type TokenReport = {
  dataMode: "live" | "demo"; generatedAt: string;  // ISO
  mint: string; symbol: string | null; name: string | null; imageUrl: string | null;
  usdPrice: number | null; change24hPct: number | null;
  marketCapUsd: number | null; fdvUsd: number | null;
  liquidityUsd: number | null; volume24hUsd: number | null;
  topPool: { address: string; name: string | null; dex: string | null; createdAt: string | null; ageDays: number | null } | null;
  holders: { count: number | null; top10Pct: number | null } | null;
  authorities: { mint: string | null; freeze: string | null; known: boolean };  // authority address from RPC, or "active" if only CoinGecko's "yes" is known; null = renounced; known=false if unreadable
  gtScore: number | null;
  verified: boolean;           // on the built-in allowlist (SOL, USDC, USDT, SKR, JUP, ...)
  score: number | null; level: Level; flags: Flag[];   // flags sorted by penalty desc
  source: "coingecko";
};
```

## Endpoints

### `GET /v1/health`
`{ "ok": true, "dataMode": "live" | "demo", "version": "1.0.0" }`

### `GET /v1/wallet/:address`
Holdings via Solana RPC (`getBalance` + `getTokenAccountsByOwner` for Token and Token-2022, jsonParsed). Zero balances and NFTs (decimals 0 & amount 1) are dropped. At most 40 tokens are analysed (by USD value, then amount); the rest are counted in `summary.skippedCount`.
```ts
{
  dataMode, generatedAt, address,
  score: number | null,          // value-weighted average of token scores (see RISK-RULES.md)
  grade: "A" | "B" | "C" | "D" | "F" | null,
  summary: { tokenCount: number; analyzedCount: number; skippedCount: number;
             totalUsd: number; dangerCount: number; cautionCount: number; unknownCount: number;
             riskyUsd: number },  // USD in caution+danger tokens
  tokens: TokenSummary[],        // sorted: danger first, then caution, unknown, safe; within level by usdValue desc
  seeker: { hasSGT: boolean; sgtMint: string | null },
  source: "coingecko"
}
```

### `GET /v1/token/:mint`
Returns `TokenReport`. 404 `NOT_FOUND` if Coingecko knows nothing AND RPC says it is not a mint.

### `GET /v1/skr`
Seeker token (SKR) card.
```ts
{ dataMode, generatedAt, mint: string, symbol: "SKR", name: string, imageUrl: string | null,
  usdPrice: number | null, change24hPct: number | null, marketCapUsd: number | null,
  liquidityUsd: number | null, volume24hUsd: number | null, holders: number | null,
  pools: { address: string; name: string; dex: string | null; liquidityUsd: number | null }[],  // top 3
  source: "coingecko" }
```

### `GET /v1/seeker/:address`
`{ address, hasSGT: boolean, sgtMint: string | null }` — Seeker Genesis Token check via RPC (Token-2022 accounts of the owner whose mint belongs to the SGT group). No signature required: it is public on-chain data; the app proves wallet ownership separately with MWA `signMessage`.

## Caching / limits
- Upstream responses cached ≤ 60 s (Coingecko terms); nothing persisted.
- Per-IP limit: 60 req/min → 429 `RATE_LIMITED`.
- Only the endpoints above exist; no generic pass-through.
