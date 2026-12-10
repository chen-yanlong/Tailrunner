// TAILRUNNER proxy — Cloudflare Worker. Routes per docs/API.md (contract v1).
import { RATE_LIMIT_PER_MIN, VERSION } from "./constants";
import { RateLimiter, TtlCache } from "./cache";
import { currentDataMode, HttpError, seekerEndpoint, skrEndpoint, tokenEndpoint, walletEndpoint, type Ctx } from "./service";
import type { Env } from "./types";

const CORS: Record<string, string> = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, OPTIONS",
  "access-control-allow-headers": "content-type",
  "access-control-max-age": "86400",
};

const B58 = "123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz";

/** Base58 Solana public key: 32–44 chars of the base58 alphabet that decode to exactly 32 bytes. */
export function isSolanaAddress(s: string): boolean {
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(s)) return false;
  let n = 0n;
  for (const c of s) n = n * 58n + BigInt(B58.indexOf(c));
  let bytes = 0;
  while (n > 0n) {
    n >>= 8n;
    bytes++;
  }
  let lead = 0;
  for (const c of s) {
    if (c !== "1") break;
    lead++;
  }
  return bytes + lead === 32;
}

export function json(body: unknown, status = 200, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", ...CORS, ...extra },
  });
}

function errorResponse(status: number, code: HttpError["code"], message: string): Response {
  return json({ error: { code, message } }, status);
}

const responseCache = new TtlCache<string>();
const limiter = new RateLimiter(RATE_LIMIT_PER_MIN);

export function _resetState() {
  responseCache.clear();
  (limiter as any).m.clear();
}

function requireAddress(s: string): string {
  let a: string;
  try {
    a = decodeURIComponent(s);
  } catch {
    a = s;
  }
  if (!isSolanaAddress(a)) throw new HttpError(400, "INVALID_ADDRESS", "Not a valid Solana address (base58, 32–44 chars).");
  return a;
}

export async function handle(req: Request, env: Env, fetchImpl: typeof fetch = fetch): Promise<Response> {
  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers: CORS });
  const url = new URL(req.url);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (req.method !== "GET" && req.method !== "HEAD") return errorResponse(404, "NOT_FOUND", "Not found.");

  const ip = req.headers.get("cf-connecting-ip") ?? req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  if (!limiter.hit(ip)) return json({ error: { code: "RATE_LIMITED", message: "Too many requests (60/min). Please slow down." } }, 429, { "retry-after": "60" });

  const ctx: Ctx = { env, fetch: fetchImpl, now: () => new Date() };
  try {
    if (path === "/v1/health") return json({ ok: true, dataMode: currentDataMode(env), version: VERSION });

    let m: RegExpMatchArray | null;
    let run: (() => Promise<unknown>) | null = null;
    if ((m = path.match(/^\/v1\/wallet\/([^/]+)$/))) {
      const a = requireAddress(m[1]);
      run = () => walletEndpoint(ctx, a);
    } else if ((m = path.match(/^\/v1\/token\/([^/]+)$/))) {
      const a = requireAddress(m[1]);
      run = () => tokenEndpoint(ctx, a);
    } else if (path === "/v1/skr") {
      run = () => skrEndpoint(ctx);
    } else if ((m = path.match(/^\/v1\/seeker\/([^/]+)$/))) {
      const a = requireAddress(m[1]);
      run = () => seekerEndpoint(ctx, a);
    }
    if (!run) return errorResponse(404, "NOT_FOUND", "Not found.");

    const cached = responseCache.get(path);
    if (cached) return new Response(cached, { headers: { "content-type": "application/json; charset=utf-8", "x-cache": "HIT", ...CORS } });
    const body = JSON.stringify(await run());
    responseCache.set(path, body);
    return new Response(body, { headers: { "content-type": "application/json; charset=utf-8", "x-cache": "MISS", ...CORS } });
  } catch (e) {
    if (e instanceof HttpError) return errorResponse(e.status, e.code, e.message);
    console.error("internal error", (e as Error)?.name, (e as Error)?.message);
    return errorResponse(500, "INTERNAL", "Internal error.");
  }
}

export default {
  fetch(req: Request, env: Env): Promise<Response> {
    return handle(req, env);
  },
} satisfies ExportedHandler<Env>;
