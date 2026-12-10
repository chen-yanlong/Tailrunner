// Deterministic demo data (dataMode "demo"). Market numbers are illustrative, NOT live prices.
// Memecoin mints/pools below are synthetic addresses (sha256("tailrunner-demo-<NAME>") in base58);
// they do not correspond to real tokens. Pool ages are relative to "now" so flags stay stable.
import { BONK_MINT, SKR_MINT, USDC_MINT, WSOL_MINT } from "../constants";
import type { SkrResponse, TokenFacts, TopPool } from "../types";

export const DEMO_WALLET_ADDRESS = "5dHFq4qURU3TohUrJ1LxrphnN27Ys22tGnQF3T261Pe5";

const DAY = 86_400_000;
function pool(address: string, name: string, dex: string, ageDays: number, now: Date): TopPool {
  return { address, name, dex, createdAt: new Date(now.getTime() - ageDays * DAY).toISOString(), ageDays };
}

export type DemoToken = { facts: TokenFacts; amount: number; slug: string };

export function demoTokens(now: Date): DemoToken[] {
  return [
    {
      slug: "sol",
      amount: 12.4,
      facts: {
        mint: WSOL_MINT, symbol: "SOL", name: "Solana",
        imageUrl: "https://coin-images.coingecko.com/coins/images/4128/large/solana.png",
        usdPrice: 59.13, change24hPct: -4.03, marketCapUsd: 32_900_000_000, fdvUsd: 36_100_000_000,
        liquidityUsd: 612_000_000, volume24hUsd: 1_840_000_000,
        topPool: pool("AV3r3iyWVDSTpw8ew5Cpf8KrEedHZw173yJHqLhJUwH9", "SOL / USDC", "raydium-clmm", 1012, now),
        holders: { count: null, top10Pct: null },
        authorities: { mint: null, freeze: null, known: true },
        gtScore: 92.1,
      },
    },
    {
      slug: "usdc",
      amount: 850.25,
      facts: {
        mint: USDC_MINT, symbol: "USDC", name: "USD Coin",
        imageUrl: "https://coin-images.coingecko.com/coins/images/6319/large/usdc.png",
        usdPrice: 1.0, change24hPct: 0.01, marketCapUsd: 9_120_000_000, fdvUsd: 9_120_000_000,
        liquidityUsd: 488_000_000, volume24hUsd: 2_310_000_000,
        topPool: pool("GnxiVboVxVHqjbgAgJXHZXB7AkhBRs4uNGvqAX8sUpfw", "USDC / USDT", "orca", 1150, now),
        holders: { count: 9_645_873, top10Pct: 37.07 },
        authorities: { mint: "BJE5MMbqXjVwjAF7oxwPYXnTXDyspzZyt4vwenNw5ruG", freeze: "7dGbd2QZcCKcTndnHcTL8q7SMVXAkp688NTQYwrRCrar", known: true },
        gtScore: 95.4,
      },
    },
    {
      slug: "skr",
      amount: 15_000,
      facts: {
        mint: SKR_MINT, symbol: "SKR", name: "Seeker",
        imageUrl: "https://coin-images.coingecko.com/coins/images/70974/large/seeker-logo.jpg",
        usdPrice: 0.00837, change24hPct: -3.55, marketCapUsd: 62_590_000, fdvUsd: 90_220_000,
        liquidityUsd: 489_900, volume24hUsd: 65_560,
        topPool: pool("BTkPb28hKR18D5PB9dvMLC5g5Bsu4rHu6LQ717T1iUQz", "SKR / USDC", "orca", 324, now),
        holders: { count: 46_215, top10Pct: 61.45 },
        authorities: { mint: "FMNn5sorEBbEoGQGrh7y3xSbYGt116F12FpL2VTsohiw", freeze: null, known: true },
        gtScore: 68.0, gtVerified: true, isHoneypot: null,
      },
    },
    {
      slug: "bonk",
      amount: 250_000_000,
      facts: {
        mint: BONK_MINT, symbol: "BONK", name: "Bonk",
        imageUrl: "https://coin-images.coingecko.com/coins/images/28600/large/bonk.jpg",
        usdPrice: 0.00000188, change24hPct: -6.2, marketCapUsd: 165_580_000, fdvUsd: 165_580_000,
        liquidityUsd: 1_308_000, volume24hUsd: 343_800,
        topPool: pool("4XyqTo5rRGQVXtZgaZFF4633cMLWU1qF3iTKXq39qMh6", "BONK / SOL", "orca", 700, now),
        holders: { count: 952_000, top10Pct: 33.1 },
        authorities: { mint: null, freeze: null, known: true },
        gtScore: 88.3,
      },
    },
    {
      // danger: honeypot, mint + freeze active, $3,200 liquidity, top10 78%, pool 10h old, +184% (score 0)
      slug: "rugcat",
      amount: 4_200_000,
      facts: {
        mint: "24oK2NURAu1um94aowGNKn3581xZkYQCRiX5HpQbSmfT", symbol: "RUGCAT", name: "Rug Cat", imageUrl: null,
        usdPrice: 0.00031, change24hPct: 184.2, marketCapUsd: null, fdvUsd: 310_000,
        liquidityUsd: 3_200, volume24hUsd: 48_900,
        topPool: pool("CUbeWH78reULvLaXN6TRmY2JUJe3ftWkRjSRnNRf88so", "RUGCAT / SOL", "pumpswap", 10 / 24, now),
        holders: { count: 412, top10Pct: 78.4 },
        authorities: { mint: "EuwJSWeSUNsFsnRvvUPEV8tGMTTuREjV2mCiX8hfE1wX", freeze: "EuwJSWeSUNsFsnRvvUPEV8tGMTTuREjV2mCiX8hfE1wX", known: true },
        gtScore: 12.5, isHoneypot: true,
      },
    },
    {
      // danger: price but no pool, $120 volume, mint authority active (score 35)
      slug: "moonpepe",
      amount: 90_000_000,
      facts: {
        mint: "25UTobMNxw73paA8ZxgzDiom9t8kqVMxarYY2NcbonBL", symbol: "MOONPEPE", name: "Moon Pepe Inu", imageUrl: null,
        usdPrice: 0.0000041, change24hPct: -12.5, marketCapUsd: null, fdvUsd: 41_000,
        liquidityUsd: 0, volume24hUsd: 120,
        topPool: null,
        holders: { count: 96, top10Pct: 22.0 },
        authorities: { mint: "5wXnDVkG8zePVmujqVg9vN63bzgF2MZfjWEWmkTz66C4", freeze: null, known: true },
        gtScore: null,
      },
    },
    {
      // caution: $24,500 liquidity, top10 41%, pool 3.5 days (score 70)
      slug: "gigawif",
      amount: 52_000,
      facts: {
        mint: "AZwi2fGcnW3f67RjDKUxUjvAzBrwuqWAA1F7hToTrCdH", symbol: "GIGAWIF", name: "Giga Wif Hat", imageUrl: null,
        usdPrice: 0.0123, change24hPct: 18.6, marketCapUsd: 1_230_000, fdvUsd: 1_230_000,
        liquidityUsd: 24_500, volume24hUsd: 87_300,
        topPool: pool("63sdaBoCVAcFuzmEbbfnVvvjyeVaMwk5H6uc8Q2DwhK9", "GIGAWIF / SOL", "raydium", 3.5, now),
        holders: { count: 2_870, top10Pct: 41.3 },
        authorities: { mint: null, freeze: null, known: true },
        gtScore: 54.0,
      },
    },
    {
      // caution: freeze authority active, GT score 22 (score 65)
      slug: "slrp",
      amount: 3_100,
      facts: {
        mint: "xVo8ikJToo7hy7zp2Kd2JbuNWaeBvoL2ytGfZTdRY4T", symbol: "SLRP", name: "Solarpunk", imageUrl: null,
        usdPrice: 0.088, change24hPct: 4.1, marketCapUsd: 8_800_000, fdvUsd: 8_800_000,
        liquidityUsd: 182_000, volume24hUsd: 64_000,
        topPool: pool("HNmVys7bkLmafxGRdaPxbeS5TrrETLDqZYB3iELhTUGZ", "SLRP / USDC", "meteora", 46, now),
        holders: { count: 5_410, top10Pct: 26.9 },
        authorities: { mint: null, freeze: "5cHMgdBvfQqfuYc1VT6q6DEAR4nu4x3orRzUvt5CNKQb", known: true },
        gtScore: 22.0,
      },
    },
    {
      // caution: $640 volume, -63% in 24h, $11,800 liquidity (score 70)
      slug: "dusty",
      amount: 1_250_000,
      facts: {
        mint: "HhXwrcu5UcsazAMtbi8BU55xnuQd9Bt8TWWLM7oDZPLE", symbol: "DUSTY", name: "Dusty Coin", imageUrl: null,
        usdPrice: 0.00005, change24hPct: -63.4, marketCapUsd: null, fdvUsd: 50_000,
        liquidityUsd: 11_800, volume24hUsd: 640,
        topPool: pool("EEsh36UcEYwtACXEkC9JCyVXT4rLUnR7a72muxYNwnLQ", "DUSTY / SOL", "raydium", 210, now),
        holders: { count: 1_130, top10Pct: 29.5 },
        authorities: { mint: null, freeze: null, known: true },
        gtScore: 38.0,
      },
    },
    {
      // unknown: Coingecko has nothing; authorities from RPC
      slug: "ghost",
      amount: 777_777,
      facts: {
        mint: "DpL54nNTR5QBaZuMdPXF21CVAbdrpCwCUDiKpQj8xSzM", symbol: null, name: null, imageUrl: null,
        usdPrice: null, change24hPct: null, marketCapUsd: null, fdvUsd: null,
        liquidityUsd: null, volume24hUsd: null, topPool: null, holders: null,
        authorities: { mint: "DpL54nNTR5QBaZuMdPXF21CVAbdrpCwCUDiKpQj8xSzM", freeze: null, known: true },
        gtScore: null,
      },
    },
  ];
}

export function demoTokenFacts(mint: string, now: Date): DemoToken | undefined {
  return demoTokens(now).find((t) => t.facts.mint === mint);
}

export function demoSkr(now: Date): SkrResponse {
  const skr = demoTokens(now).find((t) => t.slug === "skr")!.facts;
  return {
    dataMode: "demo",
    generatedAt: now.toISOString(),
    mint: SKR_MINT,
    symbol: "SKR",
    name: "Seeker",
    imageUrl: skr.imageUrl,
    usdPrice: skr.usdPrice,
    change24hPct: skr.change24hPct,
    marketCapUsd: skr.marketCapUsd,
    liquidityUsd: skr.liquidityUsd,
    volume24hUsd: skr.volume24hUsd,
    holders: skr.holders?.count ?? null,
    pools: [
      { address: "BTkPb28hKR18D5PB9dvMLC5g5Bsu4rHu6LQ717T1iUQz", name: "SKR / USDC", dex: "orca", liquidityUsd: 468_980 },
      { address: "FAH4eZxjGYRjYV2y4gWExSAkta6iAwRvwbZoitvBVPyM", name: "SKR / USDC", dex: "byreal", liquidityUsd: 336_990 },
      { address: "EZwgNParAsSLqZRGnV83EMTb6wxM5wejepxmRBcbzdaQ", name: "SKR / SOL", dex: "meteora", liquidityUsd: 54_310 },
    ],
    source: "coingecko",
  };
}
