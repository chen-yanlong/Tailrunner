// Demo-mode responses built from deterministic fixtures through the real risk engine.
import { demoSkr, demoTokenFacts, demoTokens } from "./fixtures/demo";
import { buildTokenReport, buildWallet } from "./report";
import type { SkrResponse, TokenReport, WalletResponse } from "./types";

export function demoWallet(address: string, now: Date, seeker = { hasSGT: false, sgtMint: null as string | null }): WalletResponse {
  const toks = demoTokens(now);
  return buildWallet({
    address,
    dataMode: "demo",
    now,
    analyzed: toks.map((t) => ({ facts: t.facts, amount: t.amount })),
    tokenCount: toks.length,
    skippedCount: 0,
    seeker,
  });
}

export function demoTokenReport(mint: string, now: Date): TokenReport | null {
  const t = demoTokenFacts(mint, now);
  return t ? buildTokenReport(t.facts, "demo", now) : null;
}

export { demoSkr };
