import { describe, expect, it } from "vitest";
import { BONK_MINT, JITOSOL_MINT, JUP_MINT, MSOL_MINT, PYTH_MINT, SKR_MINT, USDC_MINT, USDT_MINT, WSOL_MINT } from "../src/constants";
import {
  assessToken,
  formatPct,
  formatUsd,
  gradeForScore,
  levelForScore,
  sortTokens,
  summarize,
  topFlags,
  walletScore,
} from "../src/risk";
import type { FlagCode, TokenFacts, TokenSummary } from "../src/types";

const MEME = "24oK2NURAu1um94aowGNKn3581xZkYQCRiX5HpQbSmfT";

/** A clean, liquid, non-allowlisted token that triggers no rule. */
function clean(over: Partial<TokenFacts> = {}): TokenFacts {
  return {
    mint: MEME,
    symbol: "MEME",
    name: "Meme",
    imageUrl: null,
    usdPrice: 0.5,
    change24hPct: 5,
    marketCapUsd: 1e7,
    fdvUsd: 1e7,
    liquidityUsd: 1_000_000,
    volume24hUsd: 500_000,
    topPool: { address: "p", name: "MEME / SOL", dex: "raydium", createdAt: null, ageDays: 100 },
    holders: { count: 1000, top10Pct: 20 },
    authorities: { mint: null, freeze: null, known: true },
    gtScore: 80,
    ...over,
  };
}
const codes = (f: TokenFacts) => assessToken(f).flags.map((x) => x.code);
const has = (f: TokenFacts, c: FlagCode) => codes(f).includes(c);

describe("risk rules", () => {
  it("clean token scores 100 / safe with no flags", () => {
    const r = assessToken(clean());
    expect(r).toMatchObject({ score: 100, level: "safe", verified: false });
    expect(r.flags).toEqual([]);
  });

  it("MINT_AUTHORITY_ACTIVE high 25", () => {
    const r = assessToken(clean({ authorities: { mint: "Auth1111", freeze: null, known: true } }));
    expect(r.flags[0]).toMatchObject({ code: "MINT_AUTHORITY_ACTIVE", severity: "high", penalty: 25, value: "Auth1111" });
    expect(r.score).toBe(75);
  });

  it("FREEZE_AUTHORITY_ACTIVE high 25", () => {
    const r = assessToken(clean({ authorities: { mint: null, freeze: "active", known: true } }));
    expect(r.flags[0]).toMatchObject({ code: "FREEZE_AUTHORITY_ACTIVE", severity: "high", penalty: 25 });
    expect(r.score).toBe(75);
  });

  it("HONEYPOT high 50 only when yes", () => {
    expect(assessToken(clean({ isHoneypot: true })).flags[0]).toMatchObject({ code: "HONEYPOT", severity: "high", penalty: 50 });
    expect(assessToken(clean({ isHoneypot: true })).score).toBe(50);
    expect(has(clean({ isHoneypot: false }), "HONEYPOT")).toBe(false);
    expect(has(clean({ isHoneypot: null }), "HONEYPOT")).toBe(false);
  });

  it("NO_POOL when price known and liquidity 0 (no LOW_LIQUIDITY double count)", () => {
    const f = clean({ liquidityUsd: 0, topPool: null });
    expect(codes(f)).toContain("NO_POOL");
    expect(codes(f)).not.toContain("LOW_LIQUIDITY");
    expect(assessToken(f).score).toBe(70);
  });

  it("NO_POOL when price known, no liquidity figure and no pool", () => {
    expect(has(clean({ liquidityUsd: null, topPool: null }), "NO_POOL")).toBe(true);
  });

  it("liquidity boundaries: 9,999 low / 10,000 thin / 49,999 thin / 50,000 none", () => {
    expect(codes(clean({ liquidityUsd: 9_999 }))).toContain("LOW_LIQUIDITY");
    expect(codes(clean({ liquidityUsd: 10_000 }))).toEqual(["THIN_LIQUIDITY"]);
    expect(codes(clean({ liquidityUsd: 49_999 }))).toEqual(["THIN_LIQUIDITY"]);
    expect(codes(clean({ liquidityUsd: 50_000 }))).toEqual([]);
    const low = assessToken(clean({ liquidityUsd: 3_200 })).flags[0];
    expect(low).toMatchObject({ severity: "high", penalty: 25 });
    expect(low.detail.en).toBe("Only $3,200 of liquidity — even a small sell can crash the price.");
    expect(low.detail.zh).toBe("流動性只有 $3,200，賣出一點就可能讓價格大跌。");
    expect(assessToken(clean({ liquidityUsd: 20_000 })).flags[0]).toMatchObject({ severity: "medium", penalty: 10 });
  });

  it("top-10 boundaries: 30 none / 30.01 med / 50 med / 50.01 high", () => {
    const t = (p: number) => codes(clean({ holders: { count: 1, top10Pct: p } }));
    expect(t(30)).toEqual([]);
    expect(t(30.01)).toEqual(["TOP10_CONCENTRATION_MED"]);
    expect(t(50)).toEqual(["TOP10_CONCENTRATION_MED"]);
    expect(t(50.01)).toEqual(["TOP10_CONCENTRATION_HIGH"]);
    expect(assessToken(clean({ holders: { count: 1, top10Pct: 78.4 } })).flags[0]).toMatchObject({ penalty: 20, severity: "high" });
    expect(codes(clean({ holders: null }))).toEqual([]);
  });

  it("pool age boundaries: <1 very new / 1 new / <7 new / 7 none; null age ignored", () => {
    const a = (d: number | null) => codes(clean({ topPool: { address: "p", name: null, dex: null, createdAt: null, ageDays: d } }));
    expect(a(0.99)).toEqual(["POOL_VERY_NEW"]);
    expect(a(1)).toEqual(["POOL_NEW"]);
    expect(a(6.99)).toEqual(["POOL_NEW"]);
    expect(a(7)).toEqual([]);
    expect(a(null)).toEqual([]);
    const vn = assessToken(clean({ topPool: { address: "p", name: null, dex: null, createdAt: null, ageDays: 10 / 24 } })).flags[0];
    expect(vn).toMatchObject({ penalty: 20, severity: "high" });
    expect(vn.detail.en).toContain("10 hours");
    expect(vn.detail.zh).toContain("10 小時");
  });

  it("volatility boundary: |50| none, 50.1 and -63 flagged", () => {
    expect(codes(clean({ change24hPct: 50 }))).toEqual([]);
    expect(codes(clean({ change24hPct: -50 }))).toEqual([]);
    expect(codes(clean({ change24hPct: 50.1 }))).toEqual(["HIGH_VOLATILITY"]);
    const f = assessToken(clean({ change24hPct: -63.4 })).flags[0];
    expect(f).toMatchObject({ code: "HIGH_VOLATILITY", penalty: 10, severity: "medium" });
    expect(f.detail.zh).toContain("-63.4%");
  });

  it("volume boundary: 999 flagged, 1000 not, null ignored", () => {
    expect(codes(clean({ volume24hUsd: 999 }))).toEqual(["LOW_VOLUME"]);
    expect(codes(clean({ volume24hUsd: 1000 }))).toEqual([]);
    expect(codes(clean({ volume24hUsd: null }))).toEqual([]);
  });

  it("GT score boundary: 29.9 flagged, 30 not", () => {
    expect(codes(clean({ gtScore: 29.9 }))).toEqual(["LOW_GT_SCORE"]);
    expect(codes(clean({ gtScore: 30 }))).toEqual([]);
  });

  it("no price AND no pool → unknown, score null, NO_MARKET_DATA", () => {
    const r = assessToken(clean({ usdPrice: null, liquidityUsd: null, topPool: null, authorities: { mint: "X", freeze: null, known: true } }));
    expect(r.score).toBeNull();
    expect(r.level).toBe("unknown");
    expect(r.flags.map((f) => f.code)).toContain("NO_MARKET_DATA");
  });

  it("price missing but pool exists is still scored", () => {
    expect(assessToken(clean({ usdPrice: null })).level).toBe("safe");
  });

  it("score clamps at 0 and flags are sorted by penalty desc", () => {
    const r = assessToken(
      clean({
        isHoneypot: true,
        authorities: { mint: "a", freeze: "b", known: true },
        liquidityUsd: 100,
        holders: { count: 1, top10Pct: 90 },
        topPool: { address: "p", name: null, dex: null, createdAt: null, ageDays: 0.1 },
        change24hPct: 300,
        volume24hUsd: 5,
        gtScore: 1,
      }),
    );
    expect(r.score).toBe(0);
    expect(r.level).toBe("danger");
    const p = r.flags.map((f) => f.penalty);
    expect(p).toEqual([...p].sort((a, b) => b - a));
    expect(r.flags[0].code).toBe("HONEYPOT");
  });

  it("levels: 75 safe, 74 caution, 50 caution, 49 danger", () => {
    expect(levelForScore(75)).toBe("safe");
    expect(levelForScore(74)).toBe("caution");
    expect(levelForScore(50)).toBe("caution");
    expect(levelForScore(49)).toBe("danger");
  });

  it("every flag has non-empty bilingual title + detail", () => {
    const r = assessToken(
      clean({
        isHoneypot: true,
        authorities: { mint: "a", freeze: "b", known: true },
        liquidityUsd: 100,
        holders: { count: 1, top10Pct: 90 },
        change24hPct: 300,
        volume24hUsd: 5,
        gtScore: 1,
      }),
    );
    for (const f of r.flags) {
      expect(f.title.en && f.title.zh && f.detail.en && f.detail.zh).toBeTruthy();
      expect(f.detail.zh).not.toMatch(/undefined|NaN/);
      expect(f.detail.en).not.toMatch(/undefined|NaN/);
    }
  });
});

describe("verified allowlist", () => {
  it.each([WSOL_MINT, USDC_MINT, USDT_MINT, SKR_MINT, JUP_MINT, JITOSOL_MINT, MSOL_MINT, BONK_MINT, PYTH_MINT])(
    "%s: authority flags → info/0 + VERIFIED_ASSET",
    (mint) => {
      const r = assessToken(clean({ mint, authorities: { mint: "m", freeze: "f", known: true } }));
      expect(r.verified).toBe(true);
      expect(r.score).toBe(100);
      const auth = r.flags.filter((f) => f.code.endsWith("AUTHORITY_ACTIVE"));
      expect(auth).toHaveLength(2);
      for (const f of auth) expect(f).toMatchObject({ severity: "info", penalty: 0 });
      expect(r.flags.find((f) => f.code === "VERIFIED_ASSET")).toMatchObject({ severity: "info", penalty: 0 });
    },
  );

  it("other rules still apply to verified assets", () => {
    const r = assessToken(clean({ mint: USDC_MINT, holders: { count: 1, top10Pct: 40 } }));
    expect(r.score).toBe(90);
  });

  it("gt_verified counts as verified", () => {
    const r = assessToken(clean({ gtVerified: true, authorities: { mint: "active", freeze: null, known: true } }));
    expect(r.verified).toBe(true);
    expect(r.score).toBe(100);
  });

  it("topFlags: info flags only shown when nothing worse", () => {
    const r = assessToken(clean({ mint: USDC_MINT, authorities: { mint: "m", freeze: "f", known: true } }));
    expect(topFlags(r.flags)).toEqual(["VERIFIED_ASSET"]);
    const r2 = assessToken(clean({ authorities: { mint: "m", freeze: "f", known: true }, liquidityUsd: 100, gtScore: 1, volume24hUsd: 1 }));
    expect(topFlags(r2.flags)).toHaveLength(3);
    expect(topFlags(r2.flags)[0]).toMatch(/AUTHORITY|LOW_LIQUIDITY/);
  });
});

describe("wallet aggregation", () => {
  const t = (level: TokenSummary["level"], score: number | null, usdValue: number | null, amount = 1): TokenSummary => ({
    mint: `${level}${score}${usdValue}`,
    symbol: null,
    name: null,
    imageUrl: null,
    amount,
    usdPrice: null,
    usdValue,
    change24hPct: null,
    score,
    level,
    topFlags: [],
  });

  it("value-weighted score with weight = max(usd, 1); unknown excluded", () => {
    // (100*900 + 0*100 + 50*1[weight floor]) / (900+100+1)
    expect(walletScore([t("safe", 100, 900), t("danger", 0, 100), t("caution", 50, 0.2), t("unknown", null, null)])).toBe(
      Math.round((90000 + 0 + 50) / 1001),
    );
    expect(walletScore([t("unknown", null, null)])).toBeNull();
    expect(walletScore([])).toBeNull();
  });

  it("grade boundaries", () => {
    expect(gradeForScore(85)).toBe("A");
    expect(gradeForScore(84)).toBe("B");
    expect(gradeForScore(70)).toBe("B");
    expect(gradeForScore(69)).toBe("C");
    expect(gradeForScore(55)).toBe("C");
    expect(gradeForScore(54)).toBe("D");
    expect(gradeForScore(40)).toBe("D");
    expect(gradeForScore(39)).toBe("F");
    expect(gradeForScore(null)).toBeNull();
  });

  it("sorts danger → caution → unknown → safe, then usdValue desc", () => {
    const s = sortTokens([t("safe", 100, 5), t("unknown", null, null), t("danger", 0, 1), t("caution", 60, 2), t("danger", 10, 50)]);
    expect(s.map((x) => `${x.level}:${x.usdValue}`)).toEqual(["danger:50", "danger:1", "caution:2", "unknown:null", "safe:5"]);
  });

  it("summary counts and riskyUsd", () => {
    const s = summarize([t("safe", 100, 10), t("danger", 0, 5), t("caution", 60, 2.5), t("unknown", null, null)], 6, 2);
    expect(s).toEqual({ tokenCount: 6, analyzedCount: 4, skippedCount: 2, totalUsd: 17.5, dangerCount: 1, cautionCount: 1, unknownCount: 1, riskyUsd: 7.5 });
  });
});

describe("formatting", () => {
  it("usd", () => {
    expect(formatUsd(3200)).toBe("$3,200");
    expect(formatUsd(1234567.8)).toBe("$1,234,568");
    expect(formatUsd(0)).toBe("$0");
    expect(formatUsd(0.42)).toBe("$0.42");
  });
  it("pct", () => {
    expect(formatPct(61.4545)).toBe("61.5%");
    expect(formatPct(40)).toBe("40%");
  });
});
