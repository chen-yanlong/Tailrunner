// Node harness: calls the Worker fetch handler directly (no wrangler needed).
// Usage: CG_API_KEY=... CG_API_PLAN=pro npx tsx scripts/smoke.ts /v1/health /v1/token/<mint> ...
import { handle } from "../src/index";
const env = { CG_API_KEY: process.env.CG_API_KEY, CG_API_PLAN: process.env.CG_API_PLAN ?? "demo", SOLANA_RPC_URL: process.env.SOLANA_RPC_URL };
for (const p of process.argv.slice(2)) {
  const t = Date.now();
  const r = await handle(new Request("http://local" + p), env);
  console.log(`# ${p} -> ${r.status} (${Date.now() - t} ms)`);
  console.log(await r.text());
}
