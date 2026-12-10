// Builders that turn normalised TokenFacts into API.md response shapes.
import { assessToken, sortTokens, summarize, toSummary, walletScore, gradeForScore } from "./risk";
import type { DataMode, TokenFacts, TokenReport, TokenSummary, WalletResponse } from "./types";

export function buildTokenReport(f: TokenFacts, dataMode: DataMode, now: Date): TokenReport {
  const r = assessToken(f);
  return {
    dataMode,
    generatedAt: now.toISOString(),
    mint: f.mint,
    symbol: f.symbol,
    name: f.name,
    imageUrl: f.imageUrl,
    usdPrice: f.usdPrice,
    change24hPct: f.change24hPct,
    marketCapUsd: f.marketCapUsd,
    fdvUsd: f.fdvUsd,
    liquidityUsd: f.liquidityUsd,
    volume24hUsd: f.volume24hUsd,
    topPool: f.topPool,
    holders: f.holders,
    authorities: f.authorities,
    gtScore: f.gtScore,
    verified: r.verified,
    score: r.score,
    level: r.level,
    flags: r.flags,
    source: "coingecko",
  };
}

export function buildWallet(args: {
  address: string;
  dataMode: DataMode;
  now: Date;
  analyzed: { facts: TokenFacts; amount: number }[];
  tokenCount: number;
  skippedCount: number;
  seeker: { hasSGT: boolean; sgtMint: string | null };
}): WalletResponse {
  const tokens: TokenSummary[] = sortTokens(args.analyzed.map(({ facts, amount }) => toSummary(facts, amount, assessToken(facts))));
  const score = walletScore(tokens);
  return {
    dataMode: args.dataMode,
    generatedAt: args.now.toISOString(),
    address: args.address,
    score,
    grade: gradeForScore(score),
    summary: summarize(tokens, args.tokenCount, args.skippedCount),
    tokens,
    seeker: args.seeker,
    source: "coingecko",
  };
}
