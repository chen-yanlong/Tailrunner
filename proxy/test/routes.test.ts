import { beforeEach, describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { _resetState, handle, isSolanaAddress } from "../src/index";
import { _cgCache } from "../src/coingecko";
import { _rpcCache } from "../src/rpc";
import { _resetHealth } from "../src/service";
import { BONK_MINT, JUP_MINT, SKR_MINT, USDC_MINT, WSOL_MINT } from "../src/constants";
import { DEMO_WALLET_ADDRESS } from "../src/fixtures/demo";

const cg = (f: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", "cg", f), "utf8"));
const rpcFx = (f: string) => JSON.parse(readFileSync(join(__dirname, "fixtures", "rpc", f), "utf8"));

const OWNER = "8AxmDchpeDoYqjGGWpMMxyH3S59gujRSUi223AeVL1HU";
const NOT_MINT = "11111111111111111111111111111111";
const SGT = "CzQH8LyBR7SuUPGx2nnWgn1e54HZtpWyDqHXhu9qmC2q";

type Opts = { cgStatus?: number; rpcDown?: boolean };
function fakeNet(o: Opts = {}) {
  const calls: string[] = [];
  const f = (async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input instanceof Request ? input.url : input);
    if (init?.method === "POST") {
      const body = JSON.parse(String(init.body));
      calls.push(`rpc:${body.method}`);
      if (o.rpcDown) return new Response("down", { status: 503 });
      const ok = (result: unknown) => new Response(JSON.stringify({ jsonrpc: "2.0", id: 1, result }));
      switch (body.method) {
        case "getBalance":
          return ok({ value: 1_500_000_000 });
        case "getTokenAccountsByOwner": {
          const prog = body.params[1].programId;
          if (prog.startsWith("Tokenz")) return ok(rpcFx("t22-accounts-sgt-holder.json").result);
          const acct = (mint: string, amount: string, decimals: number, ui: number) => ({
            account: { data: { parsed: { info: { mint, tokenAmount: { amount, decimals, uiAmount: ui, uiAmountString: String(ui) } } } } },
          });
          return ok({ value: [acct(SKR_MINT, "15000000000", 6, 15000), acct(BONK_MINT, "100000000000", 5, 1000000), acct(USDC_MINT, "0", 6, 0)] });
        }
        case "getMultipleAccounts":
          return ok({ value: body.params[0].map((m: string) => (m === SGT ? rpcFx("sgt-member-mint.json").result.value : null)) });
        case "getAccountInfo": {
          const m = body.params[0];
          if (m === NOT_MINT) return ok({ value: { data: ["", "base64"] } });
          return ok({ value: { data: { parsed: { type: "mint", info: { decimals: 6, mintAuthority: "MA1", freezeAuthority: null } }, program: "spl-token" } } });
        }
      }
      return new Response("{}", { status: 400 });
    }
    calls.push(`cg:${new URL(url).pathname}`);
    if (o.cgStatus) return new Response("{}", { status: o.cgStatus });
    if (url.includes("/tokens/multi/")) return new Response(JSON.stringify(cg("multi.json")));
    if (url.endsWith("/info")) {
      if (url.includes(SKR_MINT)) return new Response(JSON.stringify(cg("info-skr.json")));
      if (url.includes(USDC_MINT)) return new Response(JSON.stringify(cg("info-usdc.json")));
      return new Response("{}", { status: 404 });
    }
    if (url.includes("/pools")) return new Response(JSON.stringify(cg("pools-skr.json")));
    return new Response("{}", { status: 404 });
  }) as unknown as typeof fetch;
  return { f, calls };
}

const LIVE = { CG_API_KEY: "test-key", CG_API_PLAN: "pro", SOLANA_RPC_URL: "https://rpc.test" };
const NOKEY = { SOLANA_RPC_URL: "https://rpc.test" };

async function get(path: string, env: object, net = fakeNet(), ip = "1.2.3.4") {
  const r = await handle(new Request("https://w.test" + path, { headers: { "cf-connecting-ip": ip } }), env, net.f);
  return { r, body: (await r.json().catch(() => null)) as any };
}

beforeEach(() => {
  _resetState();
  _cgCache.clear();
  _rpcCache.clear();
  _resetHealth();
});

describe("address validation", () => {
  it("accepts real keys, rejects junk", () => {
    expect(isSolanaAddress(USDC_MINT)).toBe(true);
    expect(isSolanaAddress(WSOL_MINT)).toBe(true);
    expect(isSolanaAddress(NOT_MINT)).toBe(true);
    expect(isSolanaAddress("0xdeadbeef")).toBe(false);
    expect(isSolanaAddress("abc")).toBe(false);
    expect(isSolanaAddress("O".repeat(44))).toBe(false); // 'O' not in base58
    expect(isSolanaAddress("z".repeat(44))).toBe(false); // decodes to > 32 bytes
  });
  it.each(["/v1/wallet/notanaddress", "/v1/token/0x123", "/v1/seeker/%E0%A4%A", "/v1/wallet/" + "1".repeat(45)])("%s → 400 INVALID_ADDRESS", async (p) => {
    const { r, body } = await get(p, NOKEY);
    expect(r.status).toBe(400);
    expect(body.error.code).toBe("INVALID_ADDRESS");
    expect(typeof body.error.message).toBe("string");
  });
});

describe("routing / CORS", () => {
  it("unknown route → 404 NOT_FOUND with CORS", async () => {
    const { r, body } = await get("/v1/proxy?url=https://evil", NOKEY);
    expect(r.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
  });
  it("OPTIONS preflight", async () => {
    const r = await handle(new Request("https://w.test/v1/health", { method: "OPTIONS" }), NOKEY);
    expect(r.status).toBe(204);
    expect(r.headers.get("access-control-allow-origin")).toBe("*");
  });
  it("POST is not allowed", async () => {
    const r = await handle(new Request("https://w.test/v1/health", { method: "POST" }), NOKEY);
    expect(r.status).toBe(404);
  });
  it("rate limit: 61st request/min → 429 RATE_LIMITED", async () => {
    for (let i = 0; i < 60; i++) expect((await get("/v1/health", NOKEY, fakeNet(), "9.9.9.9")).r.status).toBe(200);
    const { r, body } = await get("/v1/health", NOKEY, fakeNet(), "9.9.9.9");
    expect(r.status).toBe(429);
    expect(body.error.code).toBe("RATE_LIMITED");
    expect((await get("/v1/health", NOKEY, fakeNet(), "8.8.8.8")).r.status).toBe(200);
  });
});

describe("health", () => {
  it("demo without key, live with key", async () => {
    expect((await get("/v1/health", NOKEY)).body).toEqual({ ok: true, dataMode: "demo", version: "1.0.0" });
    expect((await get("/v1/health", LIVE)).body).toEqual({ ok: true, dataMode: "live", version: "1.0.0" });
  });
  it("reports demo after a recent Coingecko auth failure", async () => {
    await get("/v1/skr", LIVE, fakeNet({ cgStatus: 401 }));
    expect((await get("/v1/health", LIVE)).body.dataMode).toBe("demo");
  });
});

describe("demo mode (no key)", () => {
  it("wallet: demo fixture for any address, address echoed, real SGT check, no Coingecko calls", async () => {
    const net = fakeNet();
    const { r, body } = await get(`/v1/wallet/${OWNER}`, NOKEY, net);
    expect(r.status).toBe(200);
    expect(body.dataMode).toBe("demo");
    expect(body.address).toBe(OWNER);
    expect(body.source).toBe("coingecko");
    expect(body.summary.dangerCount).toBeGreaterThanOrEqual(2);
    expect(body.summary.cautionCount).toBeGreaterThanOrEqual(2);
    expect(body.seeker).toEqual({ hasSGT: true, sgtMint: SGT });
    expect(net.calls.some((c) => c.startsWith("cg:"))).toBe(false);
    const levels = body.tokens.map((t: any) => t.level);
    expect(levels.indexOf("danger")).toBeLessThan(levels.indexOf("safe"));
  });
  it("wallet: demo still works when RPC is down", async () => {
    const { r, body } = await get(`/v1/wallet/${OWNER}`, NOKEY, fakeNet({ rpcDown: true }));
    expect(r.status).toBe(200);
    expect(body.seeker).toEqual({ hasSGT: false, sgtMint: null });
  });
  it("demo fixtures cover every FlagCode", async () => {
    const { body } = await get(`/v1/wallet/${DEMO_WALLET_ADDRESS}`, NOKEY);
    const all = new Set<string>();
    for (const t of body.tokens) {
      const rep = (await get(`/v1/token/${t.mint}`, NOKEY)).body;
      rep.flags.forEach((f: any) => all.add(f.code));
    }
    for (const c of [
      "MINT_AUTHORITY_ACTIVE", "FREEZE_AUTHORITY_ACTIVE", "NO_POOL", "LOW_LIQUIDITY", "THIN_LIQUIDITY", "TOP10_CONCENTRATION_HIGH",
      "TOP10_CONCENTRATION_MED", "POOL_VERY_NEW", "POOL_NEW", "HIGH_VOLATILITY", "LOW_VOLUME", "LOW_GT_SCORE", "NO_MARKET_DATA",
      "VERIFIED_ASSET", "HONEYPOT",
    ])
      expect(all.has(c), c).toBe(true);
  });
  it("token: fixture for USDC", async () => {
    const { body } = await get(`/v1/token/${USDC_MINT}`, NOKEY);
    expect(body).toMatchObject({ dataMode: "demo", symbol: "USDC", verified: true, level: "safe", source: "coingecko" });
  });
  it("token: unknown real mint → demo unknown report from RPC authorities", async () => {
    const { body } = await get(`/v1/token/${JUP_MINT}`, NOKEY); // JUP is not in the demo fixtures
    expect(body).toMatchObject({ dataMode: "demo", level: "unknown", score: null, authorities: { mint: "MA1", freeze: null, known: true } });
  });
  it("token: not a mint → 404 NOT_FOUND", async () => {
    const { r, body } = await get(`/v1/token/${NOT_MINT}`, NOKEY);
    expect(r.status).toBe(404);
    expect(body.error.code).toBe("NOT_FOUND");
  });
  it("skr: demo card", async () => {
    const { body } = await get("/v1/skr", NOKEY);
    expect(body).toMatchObject({ dataMode: "demo", symbol: "SKR", mint: SKR_MINT });
    expect(body.pools).toHaveLength(3);
  });
});

describe("live mode (mocked upstreams with real sample payloads)", () => {
  it("wallet: RPC holdings + CG market data", async () => {
    const net = fakeNet();
    const { r, body } = await get(`/v1/wallet/${OWNER}`, LIVE, net);
    expect(r.status).toBe(200);
    expect(body.dataMode).toBe("live");
    expect(body.address).toBe(OWNER);
    expect(body.summary.tokenCount).toBe(3); // SOL + SKR + BONK (USDC zero balance dropped; SGT NFT dropped)
    const skr = body.tokens.find((t: any) => t.mint === SKR_MINT);
    expect(skr.usdValue).toBeCloseTo(15000 * 0.008371773932, 2);
    expect(skr.level).toBe("safe");
    const sol = body.tokens.find((t: any) => t.mint === WSOL_MINT);
    expect(sol.level).toBe("unknown"); // not in the mocked multi payload
    expect(body.seeker).toEqual({ hasSGT: true, sgtMint: SGT });
    expect(["A", "B", "C", "D", "F"]).toContain(body.grade);
    expect(JSON.stringify(body)).not.toContain("test-key");
  });
  it("token: live report for SKR with samples", async () => {
    const { body } = await get(`/v1/token/${SKR_MINT}`, LIVE);
    expect(body).toMatchObject({ dataMode: "live", symbol: "SKR", verified: true, gtScore: 68, holders: { count: 46215 } });
    expect(body.authorities).toEqual({ mint: "MA1", freeze: null, known: true }); // RPC address preferred
  });
  it("skr: live card with top-3 pools by liquidity", async () => {
    const { body } = await get("/v1/skr", LIVE);
    expect(body.dataMode).toBe("live");
    expect(body.holders).toBe(46215);
    expect(body.pools).toHaveLength(3);
    expect(body.pools[0].liquidityUsd).toBeGreaterThanOrEqual(body.pools[1].liquidityUsd);
  });
  it.each([401, 403, 500, 503])("CG %i → demo fallback (wallet, token, skr)", async (s) => {
    for (const p of [`/v1/wallet/${OWNER}`, `/v1/token/${SKR_MINT}`, "/v1/skr"]) {
      _resetState();
      _cgCache.clear();
      const { r, body } = await get(p, LIVE, fakeNet({ cgStatus: s }));
      expect(r.status).toBe(200);
      expect(body.dataMode).toBe("demo");
    }
  });
  it("wallet: RPC down → 502 UPSTREAM", async () => {
    const { r, body } = await get(`/v1/wallet/${OWNER}`, LIVE, fakeNet({ rpcDown: true }));
    expect(r.status).toBe(502);
    expect(body.error.code).toBe("UPSTREAM");
  });
  it("seeker endpoint", async () => {
    const { body } = await get(`/v1/seeker/${OWNER}`, LIVE);
    expect(body).toEqual({ address: OWNER, hasSGT: true, sgtMint: SGT });
    _resetState();
    _rpcCache.clear();
    expect((await get(`/v1/seeker/${OWNER}`, NOKEY, fakeNet({ rpcDown: true }))).r.status).toBe(502);
  });
  it("responses are cached ≤60 s (second call hits cache, no upstream)", async () => {
    const net = fakeNet();
    await get(`/v1/token/${SKR_MINT}`, LIVE, net);
    const n = net.calls.length;
    const { r } = await get(`/v1/token/${SKR_MINT}`, LIVE, net);
    expect(r.headers.get("x-cache")).toBe("HIT");
    expect(net.calls.length).toBe(n);
  });
});
