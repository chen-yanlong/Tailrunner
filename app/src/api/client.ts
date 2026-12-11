import { API_URL, DEMO_WALLET, REQUEST_TIMEOUT_MS } from '../config';
import { mockHealth, mockSeeker, mockSkr, mockToken, mockWallet } from '../mock';
import { isValidSolanaAddress } from '../lib/address';
import type { ApiErrorCode, Health, SeekerCheck, SkrCard, TokenReport, WalletReport } from './types';

/** App-level error kinds; each maps to a localized message (errors.<kind>). */
export type ApiErrorKind = 'invalidAddress' | 'notFound' | 'rateLimited' | 'upstream' | 'server' | 'network' | 'timeout';

export class ApiError extends Error {
  readonly kind: ApiErrorKind;
  readonly status?: number;
  readonly code?: string;
  constructor(kind: ApiErrorKind, message: string, status?: number, code?: string) {
    super(message);
    this.name = 'ApiError';
    this.kind = kind;
    this.status = status;
    this.code = code;
  }
}

const CODE_TO_KIND: Record<ApiErrorCode, ApiErrorKind> = {
  INVALID_ADDRESS: 'invalidAddress',
  NOT_FOUND: 'notFound',
  RATE_LIMITED: 'rateLimited',
  UPSTREAM: 'upstream',
  INTERNAL: 'server',
};

export function kindFromStatus(status: number): ApiErrorKind {
  if (status === 400) return 'invalidAddress';
  if (status === 404) return 'notFound';
  if (status === 429) return 'rateLimited';
  if (status === 502 || status === 503 || status === 504) return 'upstream';
  return 'server';
}

/** Turns a non-2xx response (status + parsed body, if any) into an ApiError. */
export function mapHttpError(status: number, body: unknown): ApiError {
  const err = (body as { error?: { code?: string; message?: string } } | null)?.error;
  const code = err?.code;
  const kind = code && code in CODE_TO_KIND ? CODE_TO_KIND[code as ApiErrorCode] : kindFromStatus(status);
  return new ApiError(kind, err?.message ?? `HTTP ${status}`, status, code);
}

export function toApiError(e: unknown): ApiError {
  if (e instanceof ApiError) return e;
  const name = (e as { name?: string })?.name;
  if (name === 'AbortError' || name === 'TimeoutError') return new ApiError('timeout', 'Request timed out');
  return new ApiError('network', (e as Error)?.message ?? 'Network error');
}

type FetchLike = (input: string, init?: RequestInit) => Promise<Response>;

export type ApiClient = {
  readonly mode: 'mock' | 'remote';
  health(): Promise<Health>;
  wallet(address: string): Promise<WalletReport>;
  token(mint: string): Promise<TokenReport>;
  skr(): Promise<SkrCard>;
  seeker(address: string): Promise<SeekerCheck>;
};

function assertAddress(a: string) {
  if (!isValidSolanaAddress(a)) throw new ApiError('invalidAddress', 'Invalid address', 400, 'INVALID_ADDRESS');
}

export function createRemoteClient(baseUrl: string, fetchImpl: FetchLike = fetch, timeoutMs = REQUEST_TIMEOUT_MS): ApiClient {
  async function get<T>(path: string): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const res = await fetchImpl(`${baseUrl}${path}`, {
        method: 'GET',
        headers: { Accept: 'application/json' },
        signal: controller.signal,
      });
      let body: unknown = null;
      try {
        body = await res.json();
      } catch {
        body = null;
      }
      if (!res.ok) throw mapHttpError(res.status, body);
      if (body == null) throw new ApiError('server', 'Empty response', res.status);
      return body as T;
    } catch (e) {
      throw toApiError(e);
    } finally {
      clearTimeout(timer);
    }
  }
  return {
    mode: 'remote',
    health: () => get('/v1/health'),
    wallet: async (a) => (assertAddress(a), get(`/v1/wallet/${encodeURIComponent(a)}`)),
    token: async (m) => (assertAddress(m), get(`/v1/token/${encodeURIComponent(m)}`)),
    skr: () => get('/v1/skr'),
    seeker: async (a) => (assertAddress(a), get(`/v1/seeker/${encodeURIComponent(a)}`)),
  };
}

const delay = (ms: number) => new Promise((r) => setTimeout(r, ms));

export function createMockClient(latencyMs = 700): ApiClient {
  return {
    mode: 'mock',
    health: async () => (await delay(latencyMs / 4), mockHealth()),
    wallet: async (a) => (assertAddress(a), await delay(latencyMs * 1.6), mockWallet(a)),
    token: async (m) => (assertAddress(m), await delay(latencyMs), mockToken(m)),
    skr: async () => (await delay(latencyMs / 2), mockSkr()),
    seeker: async (a) => (assertAddress(a), await delay(latencyMs / 4), mockSeeker(a)),
  };
}

/** Bundled sample data behind "Try demo wallet" (and the token reports opened from it). */
export const demoApi: ApiClient = createMockClient(500);

/**
 * The demo wallet always comes from the bundled fixtures: a live proxy (CoinGecko key set) scans
 * DEMO_WALLET as a real, empty address, which would leave "Try demo wallet" with nothing to show.
 */
export function withDemoWallet(inner: ApiClient, demo: ApiClient = demoApi, demoAddress: string = DEMO_WALLET): ApiClient {
  return { ...inner, wallet: (a) => (a === demoAddress ? demo.wallet(a) : inner.wallet(a)) };
}

export const api: ApiClient = API_URL ? withDemoWallet(createRemoteClient(API_URL)) : createMockClient();
