// Offline mock backend built from the canonical fixtures in docs/fixtures (copied here so the app is self-contained).
import type { Health, SeekerCheck, SkrCard, TokenReport, TokenSummary, WalletReport } from '../api/types';
import health from './health.json';
import seeker from './seeker.json';
import skr from './skr.json';
import wallet from './wallet.json';
import bonk from './token-bonk.json';
import dusty from './token-dusty.json';
import ghost from './token-ghost.json';
import gigawif from './token-gigawif.json';
import moonpepe from './token-moonpepe.json';
import rugcat from './token-rugcat.json';
import skrToken from './token-skr.json';
import slrp from './token-slrp.json';
import sol from './token-sol.json';
import usdc from './token-usdc.json';

const reports = [bonk, dusty, ghost, gigawif, moonpepe, rugcat, skrToken, slrp, sol, usdc] as unknown as TokenReport[];
const byMint = new Map(reports.map((r) => [r.mint, r]));

const now = () => new Date().toISOString();

export function mockWallet(address: string): WalletReport {
  const w = wallet as unknown as WalletReport;
  return { ...w, address, generatedAt: now() };
}

/** Generic report for a mint without a fixture: derived from the wallet row if we have one, else "unknown". */
export function deriveReport(mint: string, row?: TokenSummary): TokenReport {
  return {
    dataMode: 'demo',
    generatedAt: now(),
    mint,
    symbol: row?.symbol ?? null,
    name: row?.name ?? null,
    imageUrl: row?.imageUrl ?? null,
    usdPrice: row?.usdPrice ?? null,
    change24hPct: row?.change24hPct ?? null,
    marketCapUsd: null,
    fdvUsd: null,
    liquidityUsd: null,
    volume24hUsd: null,
    topPool: null,
    holders: null,
    authorities: { mint: null, freeze: null, known: false },
    gtScore: null,
    verified: false,
    score: row?.score ?? null,
    level: row?.level ?? 'unknown',
    flags: [
      {
        code: 'NO_MARKET_DATA',
        severity: 'info',
        penalty: 0,
        title: { en: 'No market data', zh: '沒有市場資料' },
        detail: {
          en: 'CoinGecko has no price or pool for this token — treat it as unsellable until proven otherwise.',
          zh: 'CoinGecko 查不到這個代幣的價格或交易池，在證明之前請當作賣不掉。',
        },
        value: null,
      },
    ],
    source: 'coingecko',
  };
}

export function mockToken(mint: string): TokenReport {
  const fixture = byMint.get(mint);
  if (fixture) return { ...fixture, generatedAt: now() };
  const row = (wallet as unknown as WalletReport).tokens.find((t) => t.mint === mint);
  return deriveReport(mint, row);
}

export function mockSkr(): SkrCard {
  return { ...(skr as unknown as SkrCard), generatedAt: now() };
}

export function mockSeeker(address: string): SeekerCheck {
  return { ...(seeker as SeekerCheck), address };
}

export function mockHealth(): Health {
  return health as Health;
}
