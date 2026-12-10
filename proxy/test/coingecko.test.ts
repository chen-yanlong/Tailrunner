import { describe, expect, it, beforeEach } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { _cgCache, cgConfig, cgGet, changeForMint, parseInfo, parseMulti, parsePools, UpstreamError } from "../src/coingecko";
import { BONK_MINT, SKR_MINT, USDC_MINT, WSOL_MINT } from "../src/constants";
import { buildFacts, pickMainPool } from "../src/service";
import { assessToken } from "../src/risk";

const load = (f: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", "cg", f), "utf8"));

describe("cgConfig", () => {
  it("null without key", () => {
    expect(cgConfig({})).toBeNull();
    expect(cgConfig({ CG_API_KEY: "  " })).toBeNull();
  });
  it("pro plan", () => {
    expect(cgConfig({ CG_API_KEY: "k", CG_API_PLAN: "pro" })).toEqual({ baseUrl: "https://pro-api.coingecko.com/api/v3", header: "x-cg-pro-api-key", key: "k" });
  });
  it("demo plan default", () => {
    expect(cgConfig({ CG_API_KEY: "k" })).toEqual({ baseUrl: "https://api.coingecko.com/api/v3", header: "x-cg-demo-api-key", key: "k" });
  });
});

describe("parseMulti (real sample)", () => {
  const m = parseMulti(load("multi.json"));
  it("parses SKR market fields as numbers", () => {
    const s = m.get(SKR_MINT)!;
    expect(s.symbol).toBe("SKR");
    expect(s.usdPrice).toBeCloseTo(0.008371773932);
    expect(s.liquidityUsd).toBeCloseTo(489923.65, 1);
    expect(s.volume24hUsd).toBeCloseTo(65560.8, 1);
    expect(s.marketCapUsd).toBeCloseTo(62590129.1, 0);
    expect(s.fdvUsd).toBeCloseTo(90216983.1, 0);
    expect(s.topPools).toHaveLength(1);
    expect(s.topPools[0]).toMatchObject({ address: "VY1ZQXjqBwvuWgVfTfhqanJe96GGoQrX7xZZDrWPGiT", name: "SKR / USDC", dex: "orca", baseMint: SKR_MINT, quoteMint: USDC_MINT });
    expect(s.topPools[0].change24hPct).toBeCloseTo(-3.551);
    expect(s.topPools[0].createdAt).toBe("2026-01-20T19:21:08Z");
  });
  it("parses BONK with huge reserve string", () => {
    expect(m.get(BONK_MINT)!.liquidityUsd).toBeGreaterThan(1_000_000);
  });
  it("tolerates garbage", () => {
    expect(parseMulti(null).size).toBe(0);
    expect(parseMulti({ data: [{}], included: [{ type: "pool" }] }).size).toBe(0);
  });
});

describe("parseInfo (real samples)", () => {
  it("SKR info", () => {
    const i = parseInfo(load("info-skr.json"))!;
    expect(i).toMatchObject({ mint: SKR_MINT, symbol: "SKR", gtScore: 68, gtVerified: true, holdersCount: 46215, mintAuthority: true, freezeAuthority: false, isHoneypot: null });
    expect(i.top10Pct).toBeCloseTo(61.4545);
    expect(i.imageUrl).toContain("seeker-logo");
  });
  it("USDC info yes/yes", () => {
    const i = parseInfo(load("info-usdc.json"))!;
    expect(i.mintAuthority).toBe(true);
    expect(i.freezeAuthority).toBe(true);
    expect(i.top10Pct).toBeCloseTo(37.0748);
  });
  it("honeypot yes", () => {
    const b = load("info-skr.json");
    b.data.attributes.is_honeypot = "yes";
    expect(parseInfo(b)!.isHoneypot).toBe(true);
  });
  it("missing data → null", () => {
    expect(parseInfo({})).toBeNull();
  });
});

describe("parsePools (real sample)", () => {
  const pools = parsePools(load("pools-skr.json"));
  it("parses 20 pools with dex + reserve", () => {
    expect(pools).toHaveLength(20);
    expect(pools[0]).toMatchObject({ name: "SKR / USDC", dex: "orca" });
    expect(pools[0].reserveUsd).toBeCloseTo(468977.75, 1);
  });
});

describe("pool selection & 24h change", () => {
  const base = { address: "a", name: "X / SOL", dex: "d", createdAt: "2026-01-01T00:00:00Z", reserveUsd: 100, change24hPct: 12, baseMint: "X", quoteMint: WSOL_MINT };
  it("changeForMint: base → value, quote → null", () => {
    expect(changeForMint(base, "X")).toBe(12);
    expect(changeForMint(base, WSOL_MINT)).toBeNull();
  });
  it("prefers base-token pool, then allowlisted-base pool, ignores spam pools where token is quote", () => {
    const spam = { ...base, address: "spam", name: "MONERO / USDC", reserveUsd: 9e9, baseMint: "MONERO", quoteMint: USDC_MINT };
    const solUsdc = { ...base, address: "solusdc", name: "SOL / USDC", reserveUsd: 1e7, baseMint: WSOL_MINT, quoteMint: USDC_MINT };
    expect(pickMainPool(USDC_MINT, [spam, solUsdc])!.address).toBe("solusdc");
    expect(pickMainPool(USDC_MINT, [spam])).toBeNull();
    expect(pickMainPool("X", [spam, base])!.address).toBe("a");
  });
});

describe("buildFacts merge", () => {
  const now = new Date("2026-12-10T17:30:00Z");
  it("SKR live facts from samples → verified, top10 high", () => {
    const f = buildFacts(SKR_MINT, now, parseMulti(load("multi.json")).get(SKR_MINT), parseInfo(load("info-skr.json")), null);
    expect(f.authorities).toEqual({ mint: "active", freeze: null, known: true });
    expect(f.change24hPct).toBeCloseTo(-3.551);
    expect(f.topPool!.ageDays).toBeGreaterThan(300);
    const r = assessToken(f);
    expect(r.verified).toBe(true);
    expect(r.flags.map((x) => x.code)).toEqual(["TOP10_CONCENTRATION_HIGH", "MINT_AUTHORITY_ACTIVE", "VERIFIED_ASSET"]);
    expect(r.score).toBe(80);
  });
  it("RPC addresses win over CG yes/no", () => {
    const f = buildFacts(SKR_MINT, now, null, parseInfo(load("info-skr.json")), {
      mint: SKR_MINT, program: "spl-token", decimals: 6, mintAuthority: "FMNn5sorEBbEoGQGrh7y3xSbYGt116F12FpL2VTsohiw", freezeAuthority: null, extensions: [],
    });
    expect(f.authorities).toEqual({ mint: "FMNn5sorEBbEoGQGrh7y3xSbYGt116F12FpL2VTsohiw", freeze: null, known: true });
  });
  it("nothing known → known:false", () => {
    expect(buildFacts("X", now).authorities).toEqual({ mint: null, freeze: null, known: false });
  });
});

describe("cgGet error mapping", () => {
  beforeEach(() => _cgCache.clear());
  const cfg = { baseUrl: "https://cg.test", header: "x-cg-pro-api-key", key: "secret" };
  const f = (status: number, body: unknown = {}) => (async () => new Response(JSON.stringify(body), { status })) as unknown as typeof fetch;
  it("sends key header", async () => {
    let seen: Headers | undefined;
    await cgGet(cfg, "/x", (async (_u: string, init: RequestInit) => {
      seen = new Headers(init.headers);
      return new Response("{}");
    }) as unknown as typeof fetch);
    expect(seen!.get("x-cg-pro-api-key")).toBe("secret");
  });
  it("404 → null", async () => expect(await cgGet(cfg, "/a", f(404))).toBeNull());
  it.each([401, 403, 429, 500, 503])("%i → UpstreamError fallback", async (s) => {
    await expect(cgGet(cfg, `/b${s}`, f(s))).rejects.toMatchObject({ status: s, fallbackToDemo: true });
  });
  it("400 → UpstreamError without fallback; message has no key", async () => {
    const e = await cgGet(cfg, "/c", f(400)).catch((x) => x);
    expect(e).toBeInstanceOf(UpstreamError);
    expect(e.fallbackToDemo).toBe(false);
    expect(String(e.message)).not.toContain("secret");
  });
  it("network error → fallback", async () => {
    await expect(cgGet(cfg, "/d", (async () => { throw new TypeError("fetch failed"); }) as unknown as typeof fetch)).rejects.toMatchObject({ fallbackToDemo: true });
  });
  it("caches successful responses", async () => {
    let n = 0;
    const ff = (async () => { n++; return new Response('{"x":1}'); }) as unknown as typeof fetch;
    await cgGet(cfg, "/e", ff);
    await cgGet(cfg, "/e", ff);
    expect(n).toBe(1);
  });
});
