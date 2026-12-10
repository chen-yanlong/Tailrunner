// Coingecko onchain (GeckoTerminal) API client + defensive parsers.
// Schema verified against real responses in docs/coingecko-samples/ (2026-12-10).
import { CG_MULTI_CHUNK, UPSTREAM_TIMEOUT_MS } from "./constants";
import { TtlCache } from "./cache";
import type { Env, TopPool } from "./types";

export class UpstreamError extends Error {
  constructor(
    message: string,
    public status: number,
    /** true when this failure should switch the response to demo fixtures (auth / 5xx / 429 / timeout / network). */
    public fallbackToDemo: boolean,
  ) {
    super(message);
  }
}

export type CgConfig = { baseUrl: string; header: string; key: string };

export function cgConfig(env: Env): CgConfig | null {
  const key = env.CG_API_KEY?.trim();
  if (!key) return null;
  const pro = (env.CG_API_PLAN ?? "demo").toLowerCase() === "pro";
  const base = env.CG_BASE_URL?.trim() || (pro ? "https://pro-api.coingecko.com/api/v3" : "https://api.coingecko.com/api/v3");
  return { baseUrl: base.replace(/\/$/, ""), header: pro ? "x-cg-pro-api-key" : "x-cg-demo-api-key", key };
}

const cgCache = new TtlCache<unknown>();
export const _cgCache = cgCache;

/** GET a Coingecko path. Returns null on 404. Throws UpstreamError otherwise. Cached ≤60 s per URL. */
export async function cgGet<T = any>(cfg: CgConfig, path: string, fetchImpl: typeof fetch = fetch): Promise<T | null> {
  const url = cfg.baseUrl + path;
  const hit = cgCache.get(url);
  if (hit !== undefined) return hit as T | null;
  let res: Response;
  try {
    res = await fetchImpl(url, {
      headers: { accept: "application/json", [cfg.header]: cfg.key },
      signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
    });
  } catch (e) {
    throw new UpstreamError(`coingecko network/timeout: ${(e as Error).name}`, 0, true);
  }
  if (res.status === 404) {
    cgCache.set(url, null);
    return null;
  }
  if (!res.ok) {
    const fb = res.status === 401 || res.status === 403 || res.status === 429 || res.status >= 500;
    throw new UpstreamError(`coingecko HTTP ${res.status}`, res.status, fb);
  }
  let body: T;
  try {
    body = (await res.json()) as T;
  } catch {
    throw new UpstreamError("coingecko invalid JSON", res.status, true);
  }
  cgCache.set(url, body);
  return body;
}

// ---------- parsing helpers ----------
export function num(v: unknown): number | null {
  if (v == null || v === "") return null;
  const n = typeof v === "number" ? v : parseFloat(String(v));
  return Number.isFinite(n) ? n : null;
}
const str = (v: unknown): string | null => (typeof v === "string" && v.length ? v : null);
const idToAddr = (id: unknown): string | null => {
  const s = str(id);
  if (!s) return null;
  const i = s.indexOf("_");
  return i >= 0 ? s.slice(i + 1) : s;
};

export type CgPool = {
  address: string;
  name: string | null;
  dex: string | null;
  createdAt: string | null;
  reserveUsd: number | null;
  change24hPct: number | null; // base token's 24h price change
  baseMint: string | null;
  quoteMint: string | null;
};

export function parsePool(p: any): CgPool | null {
  const a = p?.attributes;
  const address = str(a?.address) ?? idToAddr(p?.id);
  if (!address) return null;
  return {
    address,
    name: str(a?.name),
    dex: idToAddr(p?.relationships?.dex?.data?.id),
    createdAt: str(a?.pool_created_at),
    reserveUsd: num(a?.reserve_in_usd),
    change24hPct: num(a?.price_change_percentage?.h24),
    baseMint: idToAddr(p?.relationships?.base_token?.data?.id),
    quoteMint: idToAddr(p?.relationships?.quote_token?.data?.id),
  };
}

/**
 * 24h USD change of `mint` from a pool: only when it is the pool's base token (GeckoTerminal's
 * price_change_percentage tracks the base token). For the quote side the figure is a cross rate
 * (e.g. USDC priced in SOL), so we return null rather than mislead.
 */
export function changeForMint(pool: CgPool, mint: string): number | null {
  if (pool.change24hPct == null) return null;
  if (pool.baseMint === mint || pool.baseMint == null) return pool.change24hPct;
  return null;
}

export function toTopPool(p: CgPool, now: Date): TopPool {
  let ageDays: number | null = null;
  if (p.createdAt) {
    const t = Date.parse(p.createdAt);
    if (Number.isFinite(t)) ageDays = Math.max(0, (now.getTime() - t) / 86_400_000);
  }
  return { address: p.address, name: p.name, dex: p.dex, createdAt: p.createdAt, ageDays };
}

export type CgMarket = {
  mint: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  decimals: number | null;
  usdPrice: number | null;
  fdvUsd: number | null;
  marketCapUsd: number | null;
  liquidityUsd: number | null;
  volume24hUsd: number | null;
  topPools: CgPool[]; // in Coingecko's top_pools order
};

/** Parse /tokens/multi/... (with include=top_pools) into a map keyed by mint. */
export function parseMulti(body: any): Map<string, CgMarket> {
  const out = new Map<string, CgMarket>();
  const pools = new Map<string, CgPool>();
  for (const inc of Array.isArray(body?.included) ? body.included : []) {
    if (inc?.type !== "pool") continue;
    const p = parsePool(inc);
    if (p) pools.set(String(inc.id), p);
  }
  for (const d of Array.isArray(body?.data) ? body.data : []) {
    const a = d?.attributes ?? {};
    const mint = str(a.address) ?? idToAddr(d?.id);
    if (!mint) continue;
    const rel = d?.relationships?.top_pools?.data;
    const topPools = (Array.isArray(rel) ? rel : []).map((r: any) => pools.get(String(r?.id))).filter(Boolean) as CgPool[];
    out.set(mint, {
      mint,
      symbol: str(a.symbol),
      name: str(a.name),
      imageUrl: str(a.image_url) && a.image_url !== "missing.png" ? a.image_url : null,
      decimals: num(a.decimals),
      usdPrice: num(a.price_usd),
      fdvUsd: num(a.fdv_usd),
      marketCapUsd: num(a.market_cap_usd),
      liquidityUsd: num(a.total_reserve_in_usd),
      volume24hUsd: num(a.volume_usd?.h24),
      topPools,
    });
  }
  return out;
}

export type CgInfo = {
  mint: string;
  symbol: string | null;
  name: string | null;
  imageUrl: string | null;
  gtScore: number | null;
  gtVerified: boolean;
  holdersCount: number | null;
  top10Pct: number | null;
  /** "yes" → true, "no" → false, missing/other → null */
  mintAuthority: boolean | null;
  freezeAuthority: boolean | null;
  isHoneypot: boolean | null;
};

const yesNo = (v: unknown): boolean | null => {
  if (v === true || v === "yes") return true;
  if (v === false || v === "no") return false;
  return null;
};

export function parseInfo(body: any): CgInfo | null {
  const a = body?.data?.attributes;
  if (!a) return null;
  const mint = str(a.address) ?? idToAddr(body?.data?.id);
  if (!mint) return null;
  const img = str(a.image_url) ?? str(a.image?.large) ?? str(a.image?.small);
  const hp = a.is_honeypot;
  return {
    mint,
    symbol: str(a.symbol),
    name: str(a.name),
    imageUrl: img && img !== "missing.png" ? img : null,
    gtScore: num(a.gt_score),
    gtVerified: a.gt_verified === true,
    holdersCount: num(a.holders?.count),
    top10Pct: num(a.holders?.distribution_percentage?.top_10),
    mintAuthority: yesNo(a.mint_authority),
    freezeAuthority: yesNo(a.freeze_authority),
    isHoneypot: hp === "yes" || hp === true ? true : hp === "no" || hp === false ? false : null,
  };
}

export function parsePools(body: any): CgPool[] {
  return (Array.isArray(body?.data) ? body.data : []).map(parsePool).filter(Boolean) as CgPool[];
}

// ---------- endpoint wrappers ----------
const NET = "/onchain/networks/solana";

export async function fetchMulti(cfg: CgConfig, mints: string[], fetchImpl?: typeof fetch): Promise<Map<string, CgMarket>> {
  const out = new Map<string, CgMarket>();
  const chunks: string[][] = [];
  for (let i = 0; i < mints.length; i += CG_MULTI_CHUNK) chunks.push(mints.slice(i, i + CG_MULTI_CHUNK));
  const bodies = await Promise.all(chunks.map((c) => cgGet(cfg, `${NET}/tokens/multi/${c.join(",")}?include=top_pools`, fetchImpl)));
  for (const b of bodies) for (const [k, v] of parseMulti(b)) out.set(k, v);
  return out;
}

export async function fetchInfo(cfg: CgConfig, mint: string, fetchImpl?: typeof fetch): Promise<CgInfo | null> {
  return parseInfo(await cgGet(cfg, `${NET}/tokens/${mint}/info`, fetchImpl));
}

export async function fetchPools(cfg: CgConfig, mint: string, fetchImpl?: typeof fetch): Promise<CgPool[]> {
  return parsePools(await cgGet(cfg, `${NET}/tokens/${mint}/pools?page=1`, fetchImpl));
}
