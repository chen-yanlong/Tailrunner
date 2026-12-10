export const VERSION = "1.0.0";

// --- Solana programs -------------------------------------------------------
// SPL Token program. https://spl.solana.com/token
export const TOKEN_PROGRAM_ID = "TokenkegQfeZyiNwAJbNbGKPFXCWuBvf9Ss623VQ5DA";
// Token-2022 program. https://spl.solana.com/token-2022 — verified on mainnet via
// getAccountInfo (executable, owner BPFLoaderUpgradeab1e...) on 2026-12-10.
// NOTE: the commonly mistyped "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCxEPSRHYuaiX" is NOT valid.
export const TOKEN_2022_PROGRAM_ID = "TokenzQdBNbLqP5VEhdkAS6EPFLC1PHnBqCXEpPxuEb";

export const DEFAULT_RPC_URL = "https://api.mainnet-beta.solana.com";

// --- Well-known mints (all verified as mints via RPC getAccountInfo, 2026-12-10) ---
export const WSOL_MINT = "So11111111111111111111111111111111111111112"; // native SOL is reported as wSOL
export const USDC_MINT = "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v"; // https://www.circle.com/multi-chain-usdc/solana
export const USDT_MINT = "Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB"; // https://tether.to/en/supported-protocols
// SKR (Seeker token). Sources: Coinbase price page (contract address),
// https://www.coinbase.com/price/seeker ; DexTools SKR/USDC pair. RPC: spl-token mint, 6 decimals,
// mint authority FMNn5sorEBbEoGQGrh7y3xSbYGt116F12FpL2VTsohiw (active), freeze authority null.
export const SKR_MINT = "SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3";
export const JUP_MINT = "JUPyiwrYJFskUPiHa7hkeR8VUtAeFoSYbKedZNsDvCN"; // https://station.jup.ag/
export const JITOSOL_MINT = "J1toso1uCk3RLmjorhTtrVwY9HJ7X8V9yYac6Y7kGCPn"; // https://www.jito.network/
export const MSOL_MINT = "mSoLzYCxHdYgdzU16g5QSh3i5K3z3KZK7ytfqcJm7So"; // https://marinade.finance/
export const BONK_MINT = "DezXAZ8z7PnrnRJjz3wXBoRgixCa6xjnB7YaB1pPB263"; // https://bonkcoin.com/
export const PYTH_MINT = "HZ1JovNiVvGrGNiiYvEozEVgZ58xaU3RKwX8eACQBCt3"; // https://pyth.network/

/** Verified allowlist (RISK-RULES.md). Authority flags become info / 0 penalty. */
export const VERIFIED_MINTS: Record<string, { symbol: string; name: string }> = {
  [WSOL_MINT]: { symbol: "SOL", name: "Solana" },
  [USDC_MINT]: { symbol: "USDC", name: "USD Coin" },
  [USDT_MINT]: { symbol: "USDT", name: "Tether USD" },
  [SKR_MINT]: { symbol: "SKR", name: "Seeker" },
  [JUP_MINT]: { symbol: "JUP", name: "Jupiter" },
  [JITOSOL_MINT]: { symbol: "JitoSOL", name: "Jito Staked SOL" },
  [MSOL_MINT]: { symbol: "mSOL", name: "Marinade staked SOL" },
  [BONK_MINT]: { symbol: "BONK", name: "Bonk" },
  [PYTH_MINT]: { symbol: "PYTH", name: "Pyth Network" },
};

export const isVerified = (mint: string): boolean => Object.prototype.hasOwnProperty.call(VERIFIED_MINTS, mint);

// --- Seeker Genesis Token (SGT) --------------------------------------------
// Source: Solana Mobile docs "Seeker Genesis Token" (docs.solanamobile.com/solana-mobile-stack/seeker-genesis-token)
// and the official skill reference
// https://github.com/solana-mobile/solana-mobile-dev-skill/blob/main/skills/seeker-genesis-token/references/sgt-verification.md
// Verification requires ALL of: mintAuthority == SGT_MINT_AUTHORITY, metadataPointer.authority ==
// SGT_MINT_AUTHORITY, metadataPointer.metadataAddress == SGT_METADATA_ADDRESS,
// tokenGroupMember.group == SGT_GROUP_MINT. Group mint verified on mainnet via RPC (name
// "Seeker Genesis Token", symbol "SeekerGT", tokenGroup.maxSize 1,000,000).
export const SGT_MINT_AUTHORITY = "GT2zuHVaZQYZSyQMgJPLzvkmyztfyXg2NJunqFp4p3A4";
export const SGT_METADATA_ADDRESS = "GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te";
export const SGT_GROUP_MINT = "GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te";

// --- Limits -----------------------------------------------------------------
export const MAX_ANALYZED_TOKENS = 40;
export const MAX_PRICED_TOKENS = 120; // mints sent to tokens/multi (4 calls of 30) before ranking
export const CG_MULTI_CHUNK = 30;
export const CACHE_TTL_MS = 60_000;
export const RATE_LIMIT_PER_MIN = 60;
export const UPSTREAM_TIMEOUT_MS = 8_000;
