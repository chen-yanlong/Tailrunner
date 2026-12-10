// Minimal Solana JSON-RPC client (fetch-based, Workers-compatible).
import { DEFAULT_RPC_URL, TOKEN_2022_PROGRAM_ID, TOKEN_PROGRAM_ID, UPSTREAM_TIMEOUT_MS, WSOL_MINT } from "./constants";
import { TtlCache } from "./cache";
import type { Env } from "./types";

export class RpcError extends Error {}

const rpcCache = new TtlCache<unknown>();
export const _rpcCache = rpcCache;

export type Rpc = { call<T = any>(method: string, params: unknown[]): Promise<T> };

/** Accepts http(s) or ws(s) endpoint URLs (e.g. Helius' wss:// URL) and returns the HTTP JSON-RPC URL. */
export function normalizeRpcUrl(raw: string | undefined): string {
  const v = (raw ?? "").trim().replace(/^["']|["']$/g, "");
  if (!v) return "";
  return v.replace(/^wss:\/\//i, "https://").replace(/^ws:\/\//i, "http://");
}

export function makeRpc(env: Env, fetchImpl: typeof fetch = fetch): Rpc {
  const url = normalizeRpcUrl(env.SOLANA_RPC_URL) || DEFAULT_RPC_URL;
  return {
    async call<T>(method: string, params: unknown[]): Promise<T> {
      const key = `${url}|${method}|${JSON.stringify(params)}`;
      const hit = rpcCache.get(key);
      if (hit !== undefined) return hit as T;
      let res: Response;
      try {
        res = await fetchImpl(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
          signal: AbortSignal.timeout(UPSTREAM_TIMEOUT_MS),
        });
      } catch (e) {
        let hint = "invalid-url";
        try { const u = new URL(url); hint = `${u.protocol}//${u.host}`; } catch { /* keep hint */ }
        throw new RpcError(`rpc ${method} network/timeout: ${(e as Error).name} [${hint}]`);
      }
      if (!res.ok) throw new RpcError(`rpc ${method} HTTP ${res.status}`);
      const j: any = await res.json().catch(() => null);
      if (!j || j.error) throw new RpcError(`rpc ${method} error: ${j?.error?.message ?? "invalid response"}`);
      rpcCache.set(key, j.result);
      return j.result as T;
    },
  };
}

export type Holding = { mint: string; amount: number; decimals: number; program: "native" | "spl-token" | "spl-token-2022" };

export type ParsedTokenAccount = { mint: string; amountRaw: string; decimals: number; uiAmount: number };

export function parseTokenAccounts(result: any): ParsedTokenAccount[] {
  const out: ParsedTokenAccount[] = [];
  for (const it of Array.isArray(result?.value) ? result.value : []) {
    const info = it?.account?.data?.parsed?.info;
    const ta = info?.tokenAmount;
    if (!info?.mint || !ta) continue;
    const decimals = Number(ta.decimals ?? 0);
    const ui = ta.uiAmountString != null ? parseFloat(ta.uiAmountString) : Number(ta.uiAmount ?? 0);
    out.push({ mint: String(info.mint), amountRaw: String(ta.amount ?? "0"), decimals, uiAmount: Number.isFinite(ui) ? ui : 0 });
  }
  return out;
}

export async function getTokenAccounts(rpc: Rpc, owner: string, programId: string): Promise<ParsedTokenAccount[]> {
  const r = await rpc.call("getTokenAccountsByOwner", [owner, { programId }, { encoding: "jsonParsed", commitment: "confirmed" }]);
  return parseTokenAccounts(r);
}

/** Merge accounts into holdings: drop zero balances and NFTs (decimals 0 & amount 1); sum duplicates per mint. */
export function toHoldings(lamports: number, spl: ParsedTokenAccount[], t22: ParsedTokenAccount[]): Holding[] {
  const m = new Map<string, Holding>();
  const add = (mint: string, amount: number, decimals: number, program: Holding["program"]) => {
    const e = m.get(mint);
    if (e) e.amount += amount;
    else m.set(mint, { mint, amount, decimals, program });
  };
  if (lamports > 0) add(WSOL_MINT, lamports / 1e9, 9, "native");
  for (const [list, prog] of [
    [spl, "spl-token"],
    [t22, "spl-token-2022"],
  ] as const) {
    for (const a of list) {
      if (a.amountRaw === "0" || a.uiAmount <= 0) continue;
      if (a.decimals === 0 && a.amountRaw === "1") continue; // NFT
      add(a.mint, a.uiAmount, a.decimals, prog);
    }
  }
  return [...m.values()];
}

export async function getHoldings(rpc: Rpc, owner: string) {
  const [bal, spl, t22] = await Promise.all([
    rpc.call<{ value: number }>("getBalance", [owner, { commitment: "confirmed" }]),
    getTokenAccounts(rpc, owner, TOKEN_PROGRAM_ID),
    getTokenAccounts(rpc, owner, TOKEN_2022_PROGRAM_ID),
  ]);
  return { holdings: toHoldings(Number(bal?.value ?? 0), spl, t22), token2022Accounts: t22 };
}

export type MintInfo = {
  mint: string;
  program: string | null;
  decimals: number | null;
  mintAuthority: string | null;
  freezeAuthority: string | null;
  extensions: { extension: string; state: any }[];
};

export function parseMintAccount(mint: string, v: any): MintInfo | null {
  const parsed = v?.data?.parsed;
  if (!parsed || parsed.type !== "mint") return null;
  const i = parsed.info ?? {};
  return {
    mint,
    program: parsed.program ?? null,
    decimals: i.decimals ?? null,
    mintAuthority: i.mintAuthority ?? null,
    freezeAuthority: i.freezeAuthority ?? null,
    extensions: Array.isArray(i.extensions) ? i.extensions : [],
  };
}

/** jsonParsed mint accounts in batches of 100. Non-mints / missing accounts map to null. */
export async function getMints(rpc: Rpc, mints: string[]): Promise<Map<string, MintInfo | null>> {
  const out = new Map<string, MintInfo | null>();
  const batches: string[][] = [];
  for (let i = 0; i < mints.length; i += 100) batches.push(mints.slice(i, i + 100));
  const results = await Promise.all(batches.map((b) => rpc.call<any>("getMultipleAccounts", [b, { encoding: "jsonParsed" }])));
  batches.forEach((b, bi) => {
    const vals = results[bi]?.value ?? [];
    b.forEach((mint, i) => out.set(mint, parseMintAccount(mint, vals[i])));
  });
  return out;
}

export async function getMint(rpc: Rpc, mint: string): Promise<MintInfo | null> {
  const r = await rpc.call<any>("getAccountInfo", [mint, { encoding: "jsonParsed" }]);
  return parseMintAccount(mint, r?.value);
}
