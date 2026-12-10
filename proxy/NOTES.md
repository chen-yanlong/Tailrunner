# tailrunner-proxy — engineering notes

Cloudflare Worker (TypeScript, no framework) implementing `docs/API.md` v1 and `docs/RISK-RULES.md`.

| File | Role |
|---|---|
| `src/index.ts` | Router, CORS `*`, base58 validation (must decode to 32 bytes), error shape, 60 s response cache, 60 req/min/IP limit |
| `src/service.ts` | Endpoint orchestration (RPC + Coingecko → facts → risk), demo fallback |
| `src/coingecko.ts` | Onchain (GeckoTerminal) client + parsers; 60 s per-URL cache |
| `src/rpc.ts` | Solana JSON-RPC: balance, token accounts (Token + Token-2022), mint accounts |
| `src/seeker.ts` | Seeker Genesis Token check |
| `src/risk.ts` | Pure risk engine + bilingual texts |
| `src/fixtures/demo.ts` | Deterministic demo wallet (exported to `docs/fixtures/` via `npm run fixtures`) |

## Commands
```
npm test            # vitest (96 tests)
npm run typecheck   # tsc --noEmit
npm run dev         # wrangler dev (copy .dev.vars.example → .dev.vars)
npm run fixtures    # regenerate ../docs/fixtures/*.json
NODE_USE_ENV_PROXY=1 CG_API_KEY=... CG_API_PLAN=pro npx tsx scripts/smoke.ts /v1/health /v1/wallet/<addr>
```
In this cloud container, `wrangler dev` starts and serves routes, but workerd's outbound fetches do not go through
the egress proxy, so RPC/Coingecko calls fail there (→ demo / 502). The node harness `scripts/smoke.ts` calls the
same `handle()` with Node fetch (`NODE_USE_ENV_PROXY=1`) and was used for the live smoke tests. On a normal machine
or on Cloudflare this does not apply.

## Deploy
```
cd proxy
npx wrangler login                      # or CLOUDFLARE_API_TOKEN=... in env
npx wrangler secret put CG_API_KEY      # Coingecko key (never commit)
# set CG_API_PLAN in wrangler.toml [vars]: "pro" (pro-api.coingecko.com, x-cg-pro-api-key) or "demo"
# optional: SOLANA_RPC_URL (e.g. a Helius URL) — use `wrangler secret put SOLANA_RPC_URL` if it embeds a key
npx wrangler deploy                     # → https://tailrunner-proxy.<account>.workers.dev
```
Optional vars: `CG_INFO_LIMIT` (max `/info` calls per wallet scan, default 25). `CG_BASE_URL` is test-only.

## Coingecko schema (verified against real responses in `docs/coingecko-samples/`)
- `tokens/multi/{≤30 addrs}?include=top_pools`: `attributes.price_usd`, `total_reserve_in_usd`, `fdv_usd`,
  `market_cap_usd`, `volume_usd.h24` — all numeric strings; `relationships.top_pools.data[].id` → `included[]` pools.
- Pools: `attributes.name/address/pool_created_at/reserve_in_usd/price_change_percentage.h24`,
  `relationships.base_token|quote_token|dex.data.id` (ids are `solana_<addr>`; dex id like `orca`).
- `tokens/{addr}/info`: `gt_score` (number), `gt_verified` (bool), `holders.count` (number),
  `holders.distribution_percentage.top_10` (numeric string), `mint_authority`/`freeze_authority` = `"yes"|"no"`,
  `is_honeypot` = `"yes"|"no"|"unknown"`, `image_url`.
- Tokens have no 24h change field; it is taken from the main pool's `price_change_percentage.h24`.

## Decisions / deviations (please review)
1. **Demo mode** (no key, or Coingecko 401/403/429/5xx/timeout/bad JSON): `/v1/wallet/:addr` returns the fixture
   wallet for ANY valid address (address echoed) — richest, deterministic judge demo. Its `seeker` field is a real
   best-effort SGT check via RPC (false if RPC fails). `/v1/token/:mint` returns the fixture report if the mint is
   in the fixtures, else an `unknown` report with real RPC authorities (404 if RPC says it's not a mint).
   Coingecko 429 is also treated as "fall back to demo" (not in the brief's list) — better than an error for judges.
2. **Main pool**: GeckoTerminal's `top_pools` for quote assets (SOL, USDC) are frequently brand-new spam pools with
   absurd reserves (observed: "MONERO / USDC", $882M reserve, 2 days old). We use the highest-reserve pool where the
   token is the **base** token; else one whose base is allowlisted (e.g. SOL/USDC for USDC); else `topPool: null`.
   `/v1/token` fetches `/tokens/{addr}/pools` when `top_pools` has no base-side pool. Quote-side `h24` change is a
   cross rate, so `change24hPct` is null in that case.
3. **wSOL holders** are omitted (`holders: null` for SOL): holder stats of the wSOL token are DEX vaults, not SOL holders.
4. **Authorities**: RPC `getMultipleAccounts`/`getAccountInfo` jsonParsed addresses preferred; Coingecko `"yes"` →
   `"active"`, `"no"` → null; `known:false` when neither source is available.
5. **Verified** = built-in allowlist OR Coingecko `gt_verified` (orchestrator-approved).
6. **HONEYPOT** flag (high, 50) when `is_honeypot = "yes"` (orchestrator-approved contract addition).
7. **Unknown tokens** (`level: "unknown"`) still carry authority flags (for information) plus `NO_MARKET_DATA`
   (severity `medium`, penalty 0); score stays null.
8. **topFlags** skip `info` flags unless there is nothing else (then `["VERIFIED_ASSET"]`).
9. **Wallet pricing cap**: at most 120 mints (allowlisted first) are priced via `tokens/multi` before ranking; the top
   40 by USD value (then amount) are analysed; `/info` is fetched for at most `CG_INFO_LIMIT` (25) of them,
   concurrency 5. Tokens beyond 40 count in `skippedCount`.
10. Labels for tokens unknown to Coingecko fall back to Token-2022 `tokenMetadata` (Metaplex metadata for classic
    SPL tokens is not decoded → `symbol: null`).
11. HTTP methods other than GET/HEAD/OPTIONS and unknown paths → 404 `NOT_FOUND`.
12. Wallet `score` is rounded to an integer.

## Caching / limits
In-memory per isolate (Workers may run several isolates, so limits are approximate): response cache 60 s by path,
Coingecko per-URL cache 60 s, RPC per-call cache 60 s, fixed-window 60 req/min per `CF-Connecting-IP`. Nothing is
persisted; the key is never logged or returned.

## SGT (Seeker Genesis Token)
Per Solana Mobile's SGT verification guide (constants + sources in `src/constants.ts`): owner's Token-2022 accounts
with non-zero balance → mint accounts (jsonParsed, batches of 100) → require mintAuthority ==
`GT2zuHVaZQYZSyQMgJPLzvkmyztfyXg2NJunqFp4p3A4`, metadataPointer.authority == same, metadataPointer.metadataAddress ==
`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`, tokenGroupMember.group == `GT22s89n…99Te`. Verified on mainnet
against real holders. Token-2022 program id is `TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb`.
