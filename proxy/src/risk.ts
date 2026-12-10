// Pure risk engine — implements docs/RISK-RULES.md v1. No I/O.
import { isVerified } from "./constants";
import type { Flag, FlagCode, Grade, L10n, Level, Severity, TokenFacts, TokenSummary } from "./types";

export const PENALTY: Record<FlagCode, number> = {
  MINT_AUTHORITY_ACTIVE: 25,
  FREEZE_AUTHORITY_ACTIVE: 25,
  NO_POOL: 30,
  LOW_LIQUIDITY: 25,
  THIN_LIQUIDITY: 10,
  TOP10_CONCENTRATION_HIGH: 20,
  TOP10_CONCENTRATION_MED: 10,
  POOL_VERY_NEW: 20,
  POOL_NEW: 10,
  HIGH_VOLATILITY: 10,
  LOW_VOLUME: 10,
  LOW_GT_SCORE: 10,
  NO_MARKET_DATA: 0,
  VERIFIED_ASSET: 0,
  HONEYPOT: 50,
};

const SEVERITY_RANK: Record<Severity, number> = { high: 3, medium: 2, low: 1, info: 0 };

// ---------- formatting ----------
export function formatUsd(n: number): string {
  const abs = Math.abs(n);
  let s: string;
  if (abs >= 1) s = Math.round(abs).toLocaleString("en-US");
  else if (abs === 0) s = "0";
  else s = abs.toPrecision(2).replace(/0+$/, "").replace(/\.$/, "");
  return (n < 0 ? "-$" : "$") + s;
}

export function formatPct(n: number): string {
  const r = Math.round(n * 10) / 10;
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)}%`;
}

function formatDaysEn(d: number): string {
  if (d < 1) {
    const h = Math.max(1, Math.round(d * 24));
    return `${h} hour${h === 1 ? "" : "s"}`;
  }
  const r = Math.round(d * 10) / 10;
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)} day${r === 1 ? "" : "s"}`;
}
function formatDaysZh(d: number): string {
  if (d < 1) return `${Math.max(1, Math.round(d * 24))} 小時`;
  const r = Math.round(d * 10) / 10;
  return `${Number.isInteger(r) ? r.toFixed(0) : r.toFixed(1)} 天`;
}
const short = (a: string) => (a.length > 10 ? `${a.slice(0, 4)}…${a.slice(-4)}` : a);

// ---------- flag texts ----------
type TextArgs = { verified: boolean; value?: number | string | null };

function texts(code: FlagCode, a: TextArgs): { title: L10n; detail: L10n } {
  const v = a.value;
  switch (code) {
    case "MINT_AUTHORITY_ACTIVE":
      return a.verified
        ? {
            title: { en: "Mint authority held by issuer", zh: "增發權限由發行方持有" },
            detail: {
              en: "The issuer can still mint new tokens; normal for this well-known asset.",
              zh: "發行方仍可增發新代幣，這對這種知名資產來說是正常的。",
            },
          }
        : {
            title: { en: "Mint authority active", zh: "增發權限仍在" },
            detail: {
              en: `Someone (${short(String(v ?? "unknown"))}) can still mint unlimited new tokens and dilute your holdings.`,
              zh: `有人（${short(String(v ?? "未知"))}）仍可無限增發新幣，稀釋你手上的持幣價值。`,
            },
          };
    case "FREEZE_AUTHORITY_ACTIVE":
      return a.verified
        ? {
            title: { en: "Freeze authority held by issuer", zh: "凍結權限由發行方持有" },
            detail: {
              en: "The issuer can freeze accounts for compliance; normal for regulated assets like USDC.",
              zh: "發行方可因合規需要凍結帳戶，對 USDC 這類受監管資產來說是正常的。",
            },
          }
        : {
            title: { en: "Freeze authority active", zh: "凍結權限仍在" },
            detail: {
              en: `Someone (${short(String(v ?? "unknown"))}) can freeze your tokens so you can never sell them.`,
              zh: `有人（${short(String(v ?? "未知"))}）可以凍結你的代幣，讓你永遠賣不掉。`,
            },
          };
    case "NO_POOL":
      return {
        title: { en: "No trading pool", zh: "沒有交易池子" },
        detail: {
          en: "There is a price but no liquidity pool — you may not be able to sell at all.",
          zh: "雖然有報價，但沒有任何有流動性的池子，你可能完全賣不掉。",
        },
      };
    case "LOW_LIQUIDITY":
      return {
        title: { en: "Very low liquidity", zh: "流動性極低" },
        detail: {
          en: `Only ${formatUsd(Number(v))} of liquidity — even a small sell can crash the price.`,
          zh: `流動性只有 ${formatUsd(Number(v))}，賣出一點就可能讓價格大跌。`,
        },
      };
    case "THIN_LIQUIDITY":
      return {
        title: { en: "Thin liquidity", zh: "流動性偏薄" },
        detail: {
          en: `Liquidity is ${formatUsd(Number(v))} — selling a larger amount will move the price noticeably.`,
          zh: `流動性只有 ${formatUsd(Number(v))}，賣比較多時價格會明顯滑落。`,
        },
      };
    case "TOP10_CONCENTRATION_HIGH":
      return {
        title: { en: "Top 10 holders own most supply", zh: "前十大持有者握有過半籌碼" },
        detail: {
          en: `The top 10 wallets hold ${formatPct(Number(v))} of the supply — a few sellers can dump the price.`,
          zh: `前十大持有者握有 ${formatPct(Number(v))} 的供應量，少數人一賣價格就可能崩。`,
        },
      };
    case "TOP10_CONCENTRATION_MED":
      return {
        title: { en: "Concentrated holders", zh: "籌碼偏集中" },
        detail: {
          en: `The top 10 wallets hold ${formatPct(Number(v))} of the supply.`,
          zh: `前十大持有者握有 ${formatPct(Number(v))} 的供應量，籌碼偏集中。`,
        },
      };
    case "POOL_VERY_NEW":
      return {
        title: { en: "Brand-new pool", zh: "池子剛建立" },
        detail: {
          en: `The main pool was created only ${formatDaysEn(Number(v))} ago — rug pulls often happen in the first day.`,
          zh: `主要池子在 ${formatDaysZh(Number(v))}前才建立，跑路常發生在第一天。`,
        },
      };
    case "POOL_NEW":
      return {
        title: { en: "New pool", zh: "池子很新" },
        detail: {
          en: `The main pool is only ${formatDaysEn(Number(v))} old, so there is little track record.`,
          zh: `主要池子才建立 ${formatDaysZh(Number(v))}，歷史紀錄很少。`,
        },
      };
    case "HIGH_VOLATILITY":
      return {
        title: { en: "Extreme price swings", zh: "價格波動劇烈" },
        detail: {
          en: `The price moved ${formatPct(Number(v))} in 24 hours.`,
          zh: `過去 24 小時價格波動達 ${formatPct(Number(v))}。`,
        },
      };
    case "LOW_VOLUME":
      return {
        title: { en: "Almost no trading", zh: "幾乎沒有交易量" },
        detail: {
          en: `Only ${formatUsd(Number(v))} traded in 24 hours — buyers may be hard to find.`,
          zh: `過去 24 小時只成交 ${formatUsd(Number(v))}，可能很難找到買家。`,
        },
      };
    case "LOW_GT_SCORE":
      return {
        title: { en: "Low GeckoTerminal score", zh: "GeckoTerminal 評分偏低" },
        detail: {
          en: `GeckoTerminal rates this token ${Math.round(Number(v))}/100 based on its pools, trading and info.`,
          zh: `GeckoTerminal 根據池子、交易與資訊完整度給這個代幣 ${Math.round(Number(v))}/100 分。`,
        },
      };
    case "NO_MARKET_DATA":
      return {
        title: { en: "No market data", zh: "查無市場資料" },
        detail: {
          en: "Coingecko has no price or pool for this token — treat it as unsellable until proven otherwise.",
          zh: "Coingecko 查不到這個代幣的價格或池子，在確認之前請當作賣不掉。",
        },
      };
    case "HONEYPOT":
      return {
        title: { en: "Honeypot detected", zh: "疑似貔貅盤" },
        detail: {
          en: "GeckoTerminal flags this token as a honeypot — buying works but selling may be blocked.",
          zh: "GeckoTerminal 將這個代幣標記為貔貅盤：買得進去，但可能賣不出來。",
        },
      };
    case "VERIFIED_ASSET":
      return {
        title: { en: "Verified asset", zh: "已驗證資產" },
        detail: {
          en: "This is a well-known asset on TAILRUNNER's built-in allowlist.",
          zh: "這是 TAILRUNNER 內建白名單上的知名資產。",
        },
      };
  }
}

export function makeFlag(code: FlagCode, severity: Severity, penalty: number, verified: boolean, value?: number | string | null): Flag {
  const t = texts(code, { verified, value });
  const f: Flag = { code, severity, penalty, title: t.title, detail: t.detail };
  if (value !== undefined) f.value = value;
  return f;
}

export function sortFlags(flags: Flag[]): Flag[] {
  return [...flags].sort((a, b) => b.penalty - a.penalty || SEVERITY_RANK[b.severity] - SEVERITY_RANK[a.severity]);
}

export type RiskResult = { score: number | null; level: Level; flags: Flag[]; verified: boolean };

export function levelForScore(score: number): Level {
  if (score >= 75) return "safe";
  if (score >= 50) return "caution";
  return "danger";
}

/** Apply RISK-RULES.md to one token. */
export function assessToken(f: TokenFacts): RiskResult {
  const verified = isVerified(f.mint) || f.gtVerified === true;
  const flags: Flag[] = [];
  const auth = (code: FlagCode, who: string | null) => {
    if (who == null) return;
    flags.push(verified ? makeFlag(code, "info", 0, true, who) : makeFlag(code, "high", PENALTY[code], false, who));
  };
  auth("MINT_AUTHORITY_ACTIVE", f.authorities.mint);
  auth("FREEZE_AUTHORITY_ACTIVE", f.authorities.freeze);

  if (f.isHoneypot === true) flags.push(makeFlag("HONEYPOT", "high", PENALTY.HONEYPOT, verified, "yes"));

  const hasPrice = f.usdPrice != null;
  const hasPool = f.topPool != null || (f.liquidityUsd != null && f.liquidityUsd > 0);

  if (!hasPrice && !hasPool) {
    flags.push(makeFlag("NO_MARKET_DATA", "medium", 0, verified, null));
    if (verified) flags.push(makeFlag("VERIFIED_ASSET", "info", 0, true, null));
    return { score: null, level: "unknown", flags: sortFlags(flags), verified };
  }

  const liq = f.liquidityUsd;
  if (hasPrice && (liq === 0 || (liq == null && f.topPool == null))) {
    flags.push(makeFlag("NO_POOL", "high", PENALTY.NO_POOL, verified, liq ?? 0));
  } else if (liq != null && liq < 10_000) {
    flags.push(makeFlag("LOW_LIQUIDITY", "high", PENALTY.LOW_LIQUIDITY, verified, liq));
  } else if (liq != null && liq < 50_000) {
    flags.push(makeFlag("THIN_LIQUIDITY", "medium", PENALTY.THIN_LIQUIDITY, verified, liq));
  }

  const top10 = f.holders?.top10Pct;
  if (top10 != null) {
    if (top10 > 50) flags.push(makeFlag("TOP10_CONCENTRATION_HIGH", "high", PENALTY.TOP10_CONCENTRATION_HIGH, verified, top10));
    else if (top10 > 30) flags.push(makeFlag("TOP10_CONCENTRATION_MED", "medium", PENALTY.TOP10_CONCENTRATION_MED, verified, top10));
  }

  const age = f.topPool?.ageDays;
  if (age != null) {
    if (age < 1) flags.push(makeFlag("POOL_VERY_NEW", "high", PENALTY.POOL_VERY_NEW, verified, age));
    else if (age < 7) flags.push(makeFlag("POOL_NEW", "medium", PENALTY.POOL_NEW, verified, age));
  }

  if (f.change24hPct != null && Math.abs(f.change24hPct) > 50)
    flags.push(makeFlag("HIGH_VOLATILITY", "medium", PENALTY.HIGH_VOLATILITY, verified, f.change24hPct));

  if (f.volume24hUsd != null && f.volume24hUsd < 1_000)
    flags.push(makeFlag("LOW_VOLUME", "medium", PENALTY.LOW_VOLUME, verified, f.volume24hUsd));

  if (f.gtScore != null && f.gtScore < 30) flags.push(makeFlag("LOW_GT_SCORE", "medium", PENALTY.LOW_GT_SCORE, verified, f.gtScore));

  if (verified) flags.push(makeFlag("VERIFIED_ASSET", "info", 0, true, null));

  const total = flags.reduce((s, x) => s + x.penalty, 0);
  const score = Math.max(0, Math.min(100, 100 - total));
  return { score, level: levelForScore(score), flags: sortFlags(flags), verified };
}

/** Up to 3 flag codes, worst first. Info flags only fill in when nothing worse exists. */
export function topFlags(flags: Flag[]): FlagCode[] {
  const sorted = sortFlags(flags);
  const risky = sorted.filter((f) => f.severity !== "info");
  const pick = risky.length ? risky : sorted.filter((f) => f.code === "VERIFIED_ASSET");
  return pick.slice(0, 3).map((f) => f.code);
}

const LEVEL_ORDER: Record<Level, number> = { danger: 0, caution: 1, unknown: 2, safe: 3 };

export function sortTokens(tokens: TokenSummary[]): TokenSummary[] {
  return [...tokens].sort(
    (a, b) => LEVEL_ORDER[a.level] - LEVEL_ORDER[b.level] || (b.usdValue ?? -1) - (a.usdValue ?? -1) || b.amount - a.amount,
  );
}

export function gradeForScore(score: number | null): Grade | null {
  if (score == null) return null;
  if (score >= 85) return "A";
  if (score >= 70) return "B";
  if (score >= 55) return "C";
  if (score >= 40) return "D";
  return "F";
}

/** Value-weighted wallet score: Σ(score × max(usd,1)) / Σ max(usd,1) over scored tokens. Rounded to integer. */
export function walletScore(tokens: Pick<TokenSummary, "score" | "usdValue">[]): number | null {
  let num = 0;
  let den = 0;
  for (const t of tokens) {
    if (t.score == null) continue;
    const w = Math.max(t.usdValue ?? 0, 1);
    num += t.score * w;
    den += w;
  }
  return den === 0 ? null : Math.round(num / den);
}

export function summarize(tokens: TokenSummary[], tokenCount: number, skippedCount: number) {
  let totalUsd = 0,
    riskyUsd = 0,
    dangerCount = 0,
    cautionCount = 0,
    unknownCount = 0;
  for (const t of tokens) {
    const v = t.usdValue ?? 0;
    totalUsd += v;
    if (t.level === "danger") dangerCount++;
    if (t.level === "caution") cautionCount++;
    if (t.level === "unknown") unknownCount++;
    if (t.level === "danger" || t.level === "caution") riskyUsd += v;
  }
  const r2 = (n: number) => Math.round(n * 100) / 100;
  return {
    tokenCount,
    analyzedCount: tokens.length,
    skippedCount,
    totalUsd: r2(totalUsd),
    dangerCount,
    cautionCount,
    unknownCount,
    riskyUsd: r2(riskyUsd),
  };
}

export function toSummary(f: TokenFacts, amount: number, r: RiskResult): TokenSummary {
  const usdValue = f.usdPrice != null ? Math.round(f.usdPrice * amount * 100) / 100 : null;
  return {
    mint: f.mint,
    symbol: f.symbol,
    name: f.name,
    imageUrl: f.imageUrl,
    amount,
    usdPrice: f.usdPrice,
    usdValue,
    change24hPct: f.change24hPct,
    score: r.score,
    level: r.level,
    topFlags: topFlags(r.flags),
  };
}
