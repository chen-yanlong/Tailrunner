# TAILRUNNER risk rules v1

Score starts at 100; each triggered rule subtracts its penalty; clamp to 0–100.
Level: score ≥ 75 → `safe`; 50–74 → `caution`; < 50 → `danger`. No price AND no pool data → `unknown` (score null, flag `NO_MARKET_DATA`).

| Code | Condition | Severity | Penalty |
|---|---|---|---|
| HONEYPOT | CoinGecko `is_honeypot` = "yes" | high | 50 |
| MINT_AUTHORITY_ACTIVE | mint authority not null | high | 25 |
| FREEZE_AUTHORITY_ACTIVE | freeze authority not null | high | 25 |
| NO_POOL | price known but no pool / liquidity = 0 | high | 30 |
| LOW_LIQUIDITY | liquidity < $10,000 | high | 25 |
| THIN_LIQUIDITY | $10,000 ≤ liquidity < $50,000 | medium | 10 |
| TOP10_CONCENTRATION_HIGH | top-10 holders > 50% | high | 20 |
| TOP10_CONCENTRATION_MED | 30% < top-10 ≤ 50% | medium | 10 |
| POOL_VERY_NEW | top pool age < 1 day | high | 20 |
| POOL_NEW | 1 ≤ age < 7 days | medium | 10 |
| HIGH_VOLATILITY | abs(24h change) > 50% | medium | 10 |
| LOW_VOLUME | 24h volume < $1,000 | medium | 10 |
| LOW_GT_SCORE | GeckoTerminal score < 30 | medium | 10 |

**Verified allowlist** (CoinGecko `gt_verified` = true, or built-in list: SOL/wSOL, USDC, USDT, SKR, JUP, JitoSOL, mSOL, BONK, PYTH …): authority flags become severity `info`, penalty 0 (USDC/USDT legitimately keep freeze authority), and an `info` flag `VERIFIED_ASSET` is added.

**Wallet score** = Σ(score × weight) / Σ weight over tokens with a score, weight = max(usdValue, 1). Unknown tokens are excluded from the average but counted. Grade: A ≥ 85, B ≥ 70, C ≥ 55, D ≥ 40, else F.

Every flag must carry an EN + 繁中 one-sentence explanation with the real number, e.g.
- zh: 「流動性只有 $3,200，賣出一點就可能讓價格大跌。」
- en: "Only $3,200 of liquidity — even a small sell can crash the price."

Not investment advice; rules are published in the README and shown in-app.
