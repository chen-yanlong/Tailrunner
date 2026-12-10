import { CACHE_TTL_MS } from "./constants";

/** Tiny in-memory TTL cache (per Worker isolate). Nothing is persisted. */
export class TtlCache<V> {
  private m = new Map<string, { v: V; exp: number }>();
  constructor(
    private ttlMs = CACHE_TTL_MS,
    private max = 500,
  ) {}
  get(k: string, now = Date.now()): V | undefined {
    const e = this.m.get(k);
    if (!e) return undefined;
    if (e.exp <= now) {
      this.m.delete(k);
      return undefined;
    }
    return e.v;
  }
  set(k: string, v: V, now = Date.now()): void {
    if (this.m.size >= this.max) {
      for (const [key, e] of this.m) if (e.exp <= now) this.m.delete(key);
      if (this.m.size >= this.max) this.m.delete(this.m.keys().next().value as string);
    }
    this.m.set(k, { v, exp: now + this.ttlMs });
  }
  clear(): void {
    this.m.clear();
  }
}

/** Fixed-window per-key rate limiter (per isolate). */
export class RateLimiter {
  private m = new Map<string, { start: number; n: number }>();
  constructor(
    private limit: number,
    private windowMs = 60_000,
  ) {}
  hit(key: string, now = Date.now()): boolean {
    const e = this.m.get(key);
    if (!e || now - e.start >= this.windowMs) {
      if (this.m.size > 10_000) this.m.clear();
      this.m.set(key, { start: now, n: 1 });
      return true;
    }
    e.n++;
    return e.n <= this.limit;
  }
}
