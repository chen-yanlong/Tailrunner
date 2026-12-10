# TAILRUNNER

**Jack in. Scan your tail. Know what you can actually sell.**
接入錢包，掃描長尾，看清哪些幣真的賣得掉。

TAILRUNNER is a read-only Android app for Solana Mobile (Seeker and any Android phone). It scans every token in a wallet, flags the ones you may not be able to sell, and explains each flag in one plain sentence, in English or Traditional Chinese. The flags cover mint and freeze authority still active, thin liquidity, holder concentration, brand-new pools, honeypots and similar traps. All market data comes from the **CoinGecko on-chain API**.

| Home | Wallet scan (live data) | Token report |
|---|---|---|
| ![](docs/screenshots/01-home.png) | ![](docs/screenshots/02-wallet.png) | ![](docs/screenshots/04-token-usdc.png) |

## Install
1. Download the latest `tailrunner-*.apk` from [Releases](https://github.com/chen-yanlong/tailrunner/releases).
2. Open it on an Android phone. You may need to allow "Install unknown apps".
3. Tap **Connect wallet** (Seeker wallet, Phantom, Solflare or any MWA wallet), **Scan an address**, or **Try demo wallet**.

The app never sends a transaction. When you choose **Sign proof of scan**, it asks the wallet to sign a plain-text message and nothing else.

## Features
- **Wallet health**: an A–F grade, a 0–100 score weighted by USD value, and a "$ at risk" figure. Tokens are sorted danger → caution → unknown → safe.
- **Token report**: every rule that fired, with its penalty and a plain-language explanation, plus raw metrics: price, 24h change, liquidity, volume, market cap/FDV, holders, top-10 share, pool age, GT score, and mint/freeze authority.
- **Verified allowlist**: CoinGecko `gt_verified` tokens and well-known Solana assets. USDC still has a freeze authority, but that is normal for it, so it is not marked as a danger.
- **Seeker-native**: detects a Seeker device, verifies the **Seeker Genesis Token** on-chain, and shows a live **SKR** market card (price, liquidity, holders, top pools).
- **Proof of scan**: an MWA `signMessage` signature over the scan result, verified on the device (ed25519), plus a shareable report card.
- **Paste-address mode and a demo wallet**, so the app works without a funded wallet.
- **Bilingual**: English and 繁體中文 (Taiwan).

## How CoinGecko is used
The proxy (`proxy/`) calls the CoinGecko **on-chain (GeckoTerminal) API** on the Analyst plan:

| Endpoint | Used for |
|---|---|
| `/onchain/networks/solana/tokens/multi/{addresses}?include=top_pools` | Batch price, liquidity (`total_reserve_in_usd`), 24h volume, FDV/market cap and top pools for up to 30 tokens per call |
| `/onchain/networks/solana/tokens/{address}/info` | `mint_authority`, `freeze_authority`, `is_honeypot`, `gt_score`, `gt_verified`, holder count, top-10 distribution |
| `/onchain/networks/solana/tokens/{address}/pools` | Main pool and pool age when the batch call does not include one |

The risk rules are in [`docs/RISK-RULES.md`](docs/RISK-RULES.md) and are also shown inside the app. Responses are cached for at most 60 seconds and nothing is stored. The API key exists only as a Cloudflare Worker secret; it is never in the APK or in this repo. Every screen that shows data credits CoinGecko and links to GeckoTerminal.

## How Solana Mobile is used
- **Mobile Wallet Adapter** (`@solana-mobile/mobile-wallet-adapter-protocol`): `authorize` / `reauthorize` / `deauthorize` and `signMessages`, with the auth token kept in secure storage.
- **Seeker detection** via `Platform.constants.Model`.
- **Seeker Genesis Token check** following Solana Mobile's documented method. The proxy reads the owner's Token-2022 accounts and checks that the mint authority, metadata pointer and token-group membership match the SGT group (`GT22s89nU4iWFkNXj1Bw6uYhJJWDRPpShHt4Bk8f99Te`).
- **SKR** (`SKRbvo6Gf7GondiT3BbTfuRDPqLWei4j2Qy2NPGZhW3`) market card.
- The APK is a signed arm64-v8a release build, ready for the Solana dApp Store.

## Architecture
```
app/     Expo SDK 58 / React Native 0.88 (Android), expo-router, MWA, i18n
proxy/   Cloudflare Worker (TypeScript): CoinGecko on-chain + Solana RPC → risk engine
docs/    API contract, risk rules, Terms, Privacy, demo script
scripts/ Android SDK setup, keystore, signed APK build
.github/ CI: proxy tests, signed APK release, emulator demo video (Maestro)
```
Proxy API: [`docs/API.md`](docs/API.md). Live instance: `https://tailrunner-proxy.dinoxxur.workers.dev/v1/health`.

## Develop
```bash
# proxy
cd proxy && npm ci && npm test
cp .dev.vars.example .dev.vars   # set CG_API_KEY, optional SOLANA_RPC_URL
npx wrangler dev
```
```bash
# app (offline mock data: EXPO_PUBLIC_API_URL=mock)
cd app && npm ci && npx jest && npx tsc --noEmit
```
```bash
# signed release APK (JDK 17 + Android SDK; see scripts/setup-android-sdk.sh)
source scripts/android-env.sh && scripts/build-apk.sh   # → dist/tailrunner-<version>.apk
```
Proxy secrets: `CG_API_KEY` (CoinGecko) and `SOLANA_RPC_URL` (for example a Helius endpoint). Public RPCs rate-limit Cloudflare IPs.

## Legal
[Terms](docs/terms.md) · [Privacy](docs/privacy.md). This is not financial advice: the scores are heuristics and can be wrong.

Built for the Long Tail hackathon (Solana Mobile Seeker track × CoinGecko API). Much of the code was written with AI coding assistants (Claude) and reviewed by the team.
