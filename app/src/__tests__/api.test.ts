import { ApiError, createMockClient, createRemoteClient, kindFromStatus, mapHttpError, toApiError, withDemoWallet } from '../api/client';
import wallet from '../mock/wallet.json';

const ADDR = '5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5';
const jsonResponse = (status: number, body: unknown) =>
  ({ ok: status >= 200 && status < 300, status, json: async () => body }) as unknown as Response;

describe('API client', () => {
  it('GETs the right URL and returns the body', async () => {
    const fetchMock = jest.fn(async () => jsonResponse(200, wallet));
    const c = createRemoteClient('https://proxy.example', fetchMock);
    const w = await c.wallet(ADDR);
    expect(fetchMock).toHaveBeenCalledWith(`https://proxy.example/v1/wallet/${ADDR}`, expect.objectContaining({ method: 'GET' }));
    expect(w.grade).toBe('C');
  });

  it('maps API error codes', async () => {
    const cases: [number, string, string][] = [
      [400, 'INVALID_ADDRESS', 'invalidAddress'],
      [404, 'NOT_FOUND', 'notFound'],
      [429, 'RATE_LIMITED', 'rateLimited'],
      [502, 'UPSTREAM', 'upstream'],
      [500, 'INTERNAL', 'server'],
    ];
    for (const [status, code, kind] of cases) {
      const c = createRemoteClient('https://p', async () => jsonResponse(status, { error: { code, message: 'x' } }));
      await expect(c.token(ADDR)).rejects.toMatchObject({ kind, status, code });
    }
  });

  it('falls back to HTTP status when the body is not JSON', async () => {
    const c = createRemoteClient('https://p', async () => ({ ok: false, status: 429, json: async () => { throw new Error('nope'); } }) as unknown as Response);
    await expect(c.skr()).rejects.toMatchObject({ kind: 'rateLimited', status: 429 });
    expect(kindFromStatus(503)).toBe('upstream');
    expect(kindFromStatus(418)).toBe('server');
    expect(mapHttpError(404, null).kind).toBe('notFound');
  });

  it('maps network failures and timeouts', async () => {
    const c = createRemoteClient('https://p', async () => {
      throw new TypeError('Network request failed');
    });
    await expect(c.health()).rejects.toMatchObject({ kind: 'network' });
    const abort = Object.assign(new Error('aborted'), { name: 'AbortError' });
    expect(toApiError(abort).kind).toBe('timeout');
    const slow = createRemoteClient(
      'https://p',
      (_url, init) =>
        new Promise((_res, rej) => {
          init?.signal?.addEventListener('abort', () => rej(Object.assign(new Error('aborted'), { name: 'AbortError' })));
        }),
      20,
    );
    await expect(slow.health()).rejects.toMatchObject({ kind: 'timeout' });
  });

  it('rejects invalid addresses before hitting the network', async () => {
    const fetchMock = jest.fn();
    const c = createRemoteClient('https://p', fetchMock);
    await expect(c.wallet('not-an-address')).rejects.toBeInstanceOf(ApiError);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('mock client serves fixtures, derives unknown reports for other mints', async () => {
    const m = createMockClient(0);
    const w = await m.wallet(ADDR);
    expect(w.dataMode).toBe('demo');
    expect(w.tokens.length).toBeGreaterThan(0);
    const rug = await m.token('24oK2NURAu1um94aowGNKn3581xZkYQCRiX5HpQbSmfT');
    expect(rug.flags[0].code).toBe('HONEYPOT');
    const other = await m.token('11111111111111111111111111111111');
    expect(other.level).toBe('unknown');
    expect(other.flags[0].code).toBe('NO_MARKET_DATA');
    expect((await m.skr()).symbol).toBe('SKR');
  });
});

describe('withDemoWallet', () => {
  it('serves the demo address from the demo client and everything else from the inner client', async () => {
    const calls: string[] = [];
    const fake = (tag: string) =>
      ({
        mode: 'remote',
        health: async () => ({}) as never,
        wallet: async (a: string) => (calls.push(`${tag}:${a}`), { address: a } as never),
        token: async () => ({}) as never,
        skr: async () => ({}) as never,
        seeker: async () => ({}) as never,
      }) as const;
    const c = withDemoWallet(fake('live'), fake('demo'), 'DEMO');
    await c.wallet('DEMO');
    await c.wallet('OTHER');
    expect(calls).toEqual(['demo:DEMO', 'live:OTHER']);
  });
});
