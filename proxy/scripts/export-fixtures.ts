// Writes demo responses to ../docs/fixtures/ for the app's mock mode.
// Usage: npm run fixtures
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { VERSION } from "../src/constants";
import { demoSkr, demoTokenReport, demoWallet } from "../src/demo";
import { DEMO_WALLET_ADDRESS, demoTokens } from "../src/fixtures/demo";

const out = join(dirname(fileURLToPath(import.meta.url)), "..", "..", "docs", "fixtures");
mkdirSync(out, { recursive: true });
const now = new Date("2026-12-10T12:00:00.000Z");
const w = (name: string, v: unknown) => writeFileSync(join(out, name), JSON.stringify(v, null, 2) + "\n");

w("health.json", { ok: true, dataMode: "demo", version: VERSION });
w("wallet.json", demoWallet(DEMO_WALLET_ADDRESS, now));
for (const t of demoTokens(now)) w(`token-${t.slug}.json`, demoTokenReport(t.facts.mint, now));
w("skr.json", demoSkr(now));
w("seeker.json", { address: DEMO_WALLET_ADDRESS, hasSGT: false, sgtMint: null });
w("seeker-has-sgt.json", { address: DEMO_WALLET_ADDRESS, hasSGT: true, sgtMint: "SGTdemo1111111111111111111111111111111111111" });
w("error-invalid-address.json", { error: { code: "INVALID_ADDRESS", message: "Not a valid Solana address (base58, 32–44 chars)." } });
console.log("wrote fixtures to", out);
