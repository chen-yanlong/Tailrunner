// Endpoint logic (I/O orchestration). Pure parts live in risk.ts / coingecko.ts / rpc.ts.
import {
  cgConfig,
  changeForMint,
  fetchInfo,
  fetchMulti,
  fetchPools,
  toTopPool,
  UpstreamError,
  type CgInfo,
  type CgMarket,
  type CgPool,
} from "./coingecko";
import { MAX_ANALYZED_TOKENS, MAX_PRICED_TOKENS, SKR_MINT, VERIFIED_MINTS, WSOL_MINT, isVerified } from "./constants";
import { demoSkr, demoTokenReport, demoWallet } from "./demo";
import { buildTokenReport, buildWallet } from "./report";
import { getHoldings, getMint, getMints, makeRpc, RpcError, type MintInfo, type Rpc } from "./rpc";
import { findSgt } from "./seeker";
import type { DataMode, Env, SeekerResponse, SkrResponse, TokenFacts, TokenReport, WalletResponse } from "./types";

export class HttpError extends Error {
  constructor(
    public status: number,
    public code: "INVALID_ADDRESS" | "NOT_FOUND" | "RATE_LIMITED" | "UPSTREAM" | "INTERNAL",
    message: string,
  ) {
    super(message);
  }
}

export type Ctx = { env: Env; fetch: typeof fetch; now: () => Date };

// ---- health state: remember a recent Coingecko failure so /v1/health reports demo honestly ----
let lastCgFailureAt = 0;
export function _resetHealth() {
  lastCgFailureAt = 0;
}
function noteCgFailure(e: unknown) {
  if (e instanceof UpstreamError && e.fallbackToDemo) lastCgFailureAt = Date.now();
}
export function currentDataMode(env: Env): DataMode {
  if (!cgConfig(env)) return "demo";
  return Date.now() - lastCgFailureAt < 60_000 ? "demo" : "live";
}

// ---- facts merge ----
/**
 * The token's "main" pool for age/name: highest-reserve pool where the token is the BASE token;
 * else a pool against an allowlisted base (e.g. SOL / USDC for USDC); else none.
 * GeckoTerminal's top_pools for quote assets (SOL, USDC) are often brand-new spam pools with
 * absurd reserves (e.g. "MONERO / USDC"), which must not drive POOL_NEW flags.
 */
export function pickMainPool(mint: string, pools: CgPool[]): CgPool | null {
  const byReserve = (a: CgPool, b: CgPool) => (b.reserveUsd ?? -1) - (a.reserveUsd ?? -1);
  const base = pools.filter((p) => p.baseMint === mint || p.baseMint == null).sort(byReserve);
  if (base.length) return base[0];
  const vetted = pools.filter((p) => p.baseMint != null && isVerified(p.baseMint)).sort(byReserve);
  return vetted[0] ?? null;
}

export function buildFacts(mint: string, now: Date, m?: CgMarket | null, info?: CgInfo | null, chain?: MintInfo | null): TokenFacts {
  const vm = VERIFIED_MINTS[mint];
  let authorities: TokenFacts["authorities"];
  if (chain) authorities = { mint: chain.mintAuthority, freeze: chain.freezeAuthority, known: true };
  else if (info && (info.mintAuthority != null || info.freezeAuthority != null))
    authorities = {
      mint: info.mintAuthority ? "active" : null,
      freeze: info.freezeAuthority ? "active" : null,
      known: info.mintAuthority != null && info.freezeAuthority != null,
    };
  else authorities = { mint: null, freeze: null, known: false };

  // Token-2022 tokenMetadata extension (on-chain name/symbol) as a last-resort label.
  const tm = chain?.extensions.find((e) => e?.extension === "tokenMetadata")?.state;
  const onchainMeta = tm ? { name: typeof tm.name === "string" && tm.name ? tm.name : null, symbol: typeof tm.symbol === "string" && tm.symbol ? tm.symbol : null } : null;
  const pools: CgPool[] = m?.topPools ?? [];
  const top = pickMainPool(mint, pools);
  let change: number | null = top ? changeForMint(top, mint) : null;
  if (change == null)
    for (const p of pools) {
      change = changeForMint(p, mint);
      if (change != null) break;
    }
  return {
    mint,
    symbol: m?.symbol ?? info?.symbol ?? vm?.symbol ?? onchainMeta?.symbol ?? null,
    name: m?.name ?? info?.name ?? vm?.name ?? onchainMeta?.name ?? null,
    imageUrl: info?.imageUrl ?? m?.imageUrl ?? null,
    usdPrice: m?.usdPrice ?? null,
    change24hPct: change,
    marketCapUsd: m?.marketCapUsd ?? null,
    fdvUsd: m?.fdvUsd ?? null,
    liquidityUsd: m?.liquidityUsd ?? null,
    volume24hUsd: m?.volume24hUsd ?? null,
    topPool: top ? toTopPool(top, now) : null,
    // wSOL holder stats describe wrapped-SOL token accounts (mostly DEX vaults), not SOL holders → omit.
    holders: info && mint !== WSOL_MINT ? { count: info.holdersCount, top10Pct: info.top10Pct } : null,
    authorities,
    gtScore: info?.gtScore ?? null,
    gtVerified: info?.gtVerified ?? false,
    isHoneypot: info?.isHoneypot ?? null,
  };
}

const swallow = async <T>(p: Promise<T>): Promise<T | undefined> => {
  try {
    return await p;
  } catch {
    return undefined;
  }
};

async function mapLimit<T, R>(items: T[], limit: number, fn: (t: T) => Promise<R>): Promise<R[]> {
  const out: R[] = new Array(items.length);
  let i = 0;
  await Promise.all(
    Array.from({ length: Math.min(limit, items.length) }, async () => {
      while (i < items.length) {
        const idx = i++;
        out[idx] = await fn(items[idx]);
      }
    }),
  );
  return out;
}

function rpcFail(e: unknown): never {
  if (e instanceof RpcError) throw new HttpError(502, "UPSTREAM", `Solana RPC is unavailable, please retry. (${e.message})`);
  throw e;
}

// ---- /v1/wallet/:address ----
export async function walletEndpoint(ctx: Ctx, address: string): Promise<WalletResponse> {
  const now = ctx.now();
  const rpc = makeRpc(ctx.env, ctx.fetch);
  const cfg = cgConfig(ctx.env);
  if (!cfg) return demoWallet(address, now, (await swallow(findSgt(rpc, address))) ?? { hasSGT: false, sgtMint: null });

  const { holdings, token2022Accounts } = await getHoldings(rpc, address).catch(rpcFail);
  const seekerP = swallow(findSgt(rpc, address, token2022Accounts));

  // Price at most MAX_PRICED_TOKENS mints (allowlisted first) before ranking by USD value.
  const ordered = [...holdings].sort((a, b) => Number(isVerified(b.mint)) - Number(isVerified(a.mint)));
  const priced = ordered.slice(0, MAX_PRICED_TOKENS).map((h) => h.mint);
  let markets: Map<string, CgMarket>;
  try {
    markets = priced.length ? await fetchMulti(cfg, priced, ctx.fetch) : new Map();
  } catch (e) {
    noteCgFailure(e);
    if (e instanceof UpstreamError && e.fallbackToDemo) {
      return demoWallet(address, now, (await seekerP) ?? { hasSGT: false, sgtMint: null });
    }
    throw new HttpError(502, "UPSTREAM", "Market data provider error.");
  }

  const ranked = holdings
    .map((h) => {
      const p = markets.get(h.mint)?.usdPrice;
      return { h, usd: p != null ? p * h.amount : null };
    })
    .sort((a, b) => (b.usd ?? -1) - (a.usd ?? -1) || b.h.amount - a.h.amount);
  const analyzed = ranked.slice(0, MAX_ANALYZED_TOKENS);
  const mints = analyzed.map((x) => x.h.mint);

  const infoLimit = Math.max(0, parseInt(ctx.env.CG_INFO_LIMIT ?? "25", 10) || 0);
  const infoTargets = analyzed.filter((x) => markets.has(x.h.mint)).slice(0, infoLimit).map((x) => x.h.mint);
  const [chain, infos] = await Promise.all([
    swallow(getMints(rpc, mints)),
    mapLimit(infoTargets, 5, (m) => swallow(fetchInfo(cfg, m, ctx.fetch))),
  ]);
  const infoMap = new Map(infoTargets.map((m, i) => [m, infos[i] ?? null]));

  return buildWallet({
    address,
    dataMode: "live",
    now,
    analyzed: analyzed.map((x) => ({
      facts: buildFacts(x.h.mint, now, markets.get(x.h.mint), infoMap.get(x.h.mint), chain?.get(x.h.mint)),
      amount: x.h.amount,
    })),
    tokenCount: holdings.length,
    skippedCount: Math.max(0, holdings.length - analyzed.length),
    seeker: (await seekerP) ?? { hasSGT: false, sgtMint: null },
  });
}

// ---- /v1/token/:mint ----
async function rpcMintOrError(rpc: Rpc, mint: string): Promise<MintInfo | null | undefined> {
  // undefined = RPC failed (unknown), null = definitely not a mint
  try {
    return await getMint(rpc, mint);
  } catch {
    return undefined;
  }
}

async function demoToken(ctx: Ctx, rpc: Rpc, mint: string, now: Date): Promise<TokenReport> {
  const fx = demoTokenReport(mint, now);
  if (fx) return fx;
  const chain = await rpcMintOrError(rpc, mint);
  if (chain === null) throw new HttpError(404, "NOT_FOUND", "This address is not a token mint.");
  if (chain === undefined) throw new HttpError(502, "UPSTREAM", "Solana RPC is unavailable, please retry.");
  return buildTokenReport(buildFacts(mint, now, null, null, chain), "demo", now);
}

export async function tokenEndpoint(ctx: Ctx, mint: string): Promise<TokenReport> {
  const now = ctx.now();
  const rpc = makeRpc(ctx.env, ctx.fetch);
  const cfg = cgConfig(ctx.env);
  if (!cfg) return demoToken(ctx, rpc, mint, now);

  const chainP = rpcMintOrError(rpc, mint);
  let market: CgMarket | undefined;
  let info: CgInfo | null | undefined;
  try {
    const [mk, inf] = await Promise.all([fetchMulti(cfg, [mint], ctx.fetch), fetchInfo(cfg, mint, ctx.fetch).catch((e) => {
      if (e instanceof UpstreamError && e.fallbackToDemo && e.status !== 429) throw e;
      return null;
    })]);
    market = mk.get(mint);
    info = inf;
  } catch (e) {
    noteCgFailure(e);
    if (e instanceof UpstreamError && e.fallbackToDemo) return demoToken(ctx, rpc, mint, now);
    throw new HttpError(502, "UPSTREAM", "Market data provider error.");
  }
  if (market && market.topPools.every((p) => p.baseMint !== mint)) {
    // top_pools has no pool where this token is the base (typical for SOL/USDC) → look at /pools.
    const pools = await swallow(fetchPools(cfg, mint, ctx.fetch));
    if (pools?.length) market = { ...market, topPools: [...market.topPools, ...pools] };
  }
  const chain = await chainP;
  if (!market && !info && chain === null) throw new HttpError(404, "NOT_FOUND", "Unknown token: not on Coingecko and not a mint.");
  return buildTokenReport(buildFacts(mint, now, market, info, chain ?? null), "live", now);
}

// ---- /v1/skr ----
export async function skrEndpoint(ctx: Ctx): Promise<SkrResponse> {
  const now = ctx.now();
  const cfg = cgConfig(ctx.env);
  if (!cfg) return demoSkr(now);
  try {
    const [mk, info, pools] = await Promise.all([
      fetchMulti(cfg, [SKR_MINT], ctx.fetch),
      fetchInfo(cfg, SKR_MINT, ctx.fetch).catch(() => null),
      fetchPools(cfg, SKR_MINT, ctx.fetch).catch(() => [] as CgPool[]),
    ]);
    const m = mk.get(SKR_MINT);
    const f = buildFacts(SKR_MINT, now, m, info, null);
    const top3 = [...(pools.length ? pools : (m?.topPools ?? []))]
      .sort((a, b) => (b.reserveUsd ?? -1) - (a.reserveUsd ?? -1))
      .slice(0, 3)
      .map((p) => ({ address: p.address, name: p.name ?? "SKR pool", dex: p.dex, liquidityUsd: p.reserveUsd }));
    return {
      dataMode: "live",
      generatedAt: now.toISOString(),
      mint: SKR_MINT,
      symbol: "SKR",
      name: f.name ?? "Seeker",
      imageUrl: f.imageUrl,
      usdPrice: f.usdPrice,
      change24hPct: f.change24hPct,
      marketCapUsd: f.marketCapUsd,
      liquidityUsd: f.liquidityUsd,
      volume24hUsd: f.volume24hUsd,
      holders: info?.holdersCount ?? null,
      pools: top3,
      source: "coingecko",
    };
  } catch (e) {
    noteCgFailure(e);
    if (e instanceof UpstreamError && e.fallbackToDemo) return demoSkr(now);
    throw new HttpError(502, "UPSTREAM", "Market data provider error.");
  }
}

// ---- /v1/seeker/:address ----
export async function seekerEndpoint(ctx: Ctx, address: string): Promise<SeekerResponse> {
  const rpc = makeRpc(ctx.env, ctx.fetch);
  const r = await findSgt(rpc, address).catch(rpcFail);
  return { address, ...r };
}
