import Constants from 'expo-constants';

/** Deployed TAILRUNNER proxy (Cloudflare Worker). Used when EXPO_PUBLIC_API_URL is unset. */
export const DEFAULT_API_URL = 'https://tailrunner-proxy.dinoxxur.workers.dev';

const rawApi = (process.env.EXPO_PUBLIC_API_URL ?? '').trim() || DEFAULT_API_URL;

/** Proxy base URL without trailing slash, or null when EXPO_PUBLIC_API_URL=mock (bundled offline fixtures). */
export const API_URL: string | null = rawApi.toLowerCase() === 'mock' ? null : rawApi.replace(/\/+$/, '');
export const USE_MOCK = API_URL === null;

/** Wallet loaded by "Try demo wallet". Always served from the bundled fixtures (see withDemoWallet in api/client). */
export const DEMO_WALLET =
  (process.env.EXPO_PUBLIC_DEMO_WALLET ?? '').trim() || '5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5';

export const APP_IDENTITY = {
  name: 'TAILRUNNER',
  uri: 'https://tailrunner.xyz',
  icon: 'favicon.ico', // relative to uri
} as const;

export const SOLANA_CHAIN = 'solana:mainnet' as const;

export const LINKS = {
  terms: 'https://github.com/chen-yanlong/tailrunner/blob/main/docs/terms.md',
  privacy: 'https://github.com/chen-yanlong/tailrunner/blob/main/docs/privacy.md',
  source: 'https://github.com/tailrunner/tailrunner',
  coingecko: 'https://www.coingecko.com/en/api',
  geckoTerminalToken: (mint: string) => `https://www.geckoterminal.com/solana/tokens/${mint}`,
  solscanAccount: (addr: string) => `https://solscan.io/account/${addr}`,
};

export const APP_VERSION: string = Constants.expoConfig?.version ?? '1.0.0';

export const REQUEST_TIMEOUT_MS = 20000;
