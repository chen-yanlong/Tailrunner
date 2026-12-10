# TAILRUNNER — 作戰計畫 v2（Claude 接手版，2026-12-10）

> **TAILRUNNER**：長尾幣錢包掃描器。名稱取自 *netrunner*（cyberpunk 裡潛入網路的駭客）。「Run your tail」：掃過錢包裡每個長尾代幣，抓出藏在裡面的陷阱（增發權限、凍結權限、流動性不足、籌碼集中）。
> 標語：**Jack in. Scan your tail. Know what you can actually sell.**／**接入錢包，掃描長尾，看清哪些幣真的賣得掉。**

## 0. 與 v1 的差異
- 開發由 Claude（orchestrator）＋ subagents 負責，不再依賴 edge／goon 或 Goo 寫程式。
- 範圍砍到「一定交得出去」的 P0，其餘都是可以砍的選配。
- 只用一個 Expo App 和一個 Cloudflare Worker proxy。不做 SIWS 後端驗簽：SGT 是公開鏈上資料，用 RPC 查即可；擁有權證明改用 MWA `signMessage`（App 端）。
- APK 在這個 cloud container 建置（已開通 dl.google.com），GitHub Actions 當備援與錄 demo 用。

## 1. 範圍
**P0（不做完不交）**
1. MWA 連線（Seeker／Phantom／Solflare／Fake Wallet）＋`signMessage`「Proof of scan」。
2. 錢包健診：總分（A–F）、風險金額、代幣列表（危險 → 注意 → 未知 → 安全）。
3. 代幣報告：分數、每個旗標的白話解釋（繁中／EN）、原始數據、Coingecko 標示。
4. 貼地址模式（不連錢包也能用，評審最容易試）。
5. Proxy：`/v1/wallet`、`/v1/token`、`/v1/health`，沒有 key 時用 demo 資料且 App 明確標示。
6. 簽章 release APK（arm64-v8a）、README、Terms、Privacy。

**P1（12/13 前能做就做）**：Seeker 偵測（`Platform.constants.Model`）＋SGT 徽章、SKR 卡片、報告分享（截圖＋簽名）。
**P2（可砍）**：相機掃 QR、開 App 時比較上次結果。

## 2. 架構
```
app/    Expo (SDK latest) + React Native, @solana-mobile/mobile-wallet-adapter-protocol(-web3js), dev/release build（不用 Expo Go）
proxy/  Cloudflare Worker (TypeScript) → Coingecko onchain API + Solana RPC；risk engine；vitest
docs/   API.md（契約，已凍結）、RISK-RULES.md、terms.md、privacy.md、DEMO-SCRIPT.md、SUBMISSION.md
scripts/ build-apk.sh、gen-keystore.sh
.github/workflows/  android-release.yml、proxy-test.yml、demo-video.yml（emulator＋Maestro）
```

## 3. Subagent 分工
| Agent | 範圍 | 完成條件 |
|---|---|---|
| **proxy** | Worker、Coingecko 客戶端、RPC 持倉、risk engine、SGT 檢查、demo fixtures、快取、限流 | `npm test` 全綠；`wrangler dev` 本機用真 RPC 查一個真實錢包；沒有 key 時回傳 demo |
| **app** | Expo App 全部畫面、MWA、i18n、mock 模式、cyberpunk UI | `tsc` 和 jest 全綠；`expo export --platform android` 成功 |
| **build** | JDK 17＋Android SDK/NDK、prebuild、簽章 release APK 腳本、CI workflows | 產出 `apksigner verify` 通過的 arm64 APK |
| **orchestrator（我）** | 契約、整合、QA、README／Terms／Privacy／提交文案／demo 腳本、找使用者處理阻塞 | 12/15 20:00 前交付提交包 |

## 4. 時程（台北時間）
| 日期 | 目標 |
|---|---|
| 12/11 | proxy＋app 各自完成 P0；第一個 APK（mock 資料） |
| 12/12 | 整合：APK 接上 proxy（本機或已部署）；P1 開工 |
| 12/13 07:59 | **Coingecko 表單硬截止** |
| 12/13 | 功能凍結，只修 bug；QA 清單 |
| 12/14 | v1.0 APK、demo 影片、README 截圖 |
| 12/15 20:00 | **Goo 提交**（硬截止 12/16 07:59） |

## 5. 需要 Goo／使用者處理（阻塞項）
| 項目 | 為什麼 | 期限 |
|---|---|---|
| Coingecko API key | 沒有 key 只能跑 demo 資料（container 測過：免 key 一律 401） | 越快越好；在 session 的 credential 表單輸入，不要貼在聊天 |
| GitHub repo（公開） | 存程式、放 APK Release、跑 CI | 12/11 |
| Cloudflare 帳號＋API token | 部署 proxy 取得公開網址，App 才能用 | 12/12 |
| Android 手機（如果有） | 錄真機 demo，否則用 CI emulator | 12/13 |
| Superteam 提交 | 必須用本人帳號 | 12/15 |

## 6. 風險
- **沒有 Coingecko key**：demo 模式＋fixtures 讓開發與 demo 不受阻；拿到 key 後只要設定 secret。
- **公開 RPC 限流**：`SOLANA_RPC_URL` 可替換（Helius 等免費方案）；持倉快取 60 秒。
- **USDC 等藍籌被誤判**：已有 allowlist（RISK-RULES.md）。
- **評審錢包流程失敗**：貼地址模式不需要錢包；MWA 錯誤時顯示清楚提示。
- **container 是暫時的**：每完成一個里程碑就 commit；有 repo 之後馬上 push。keystore 存在 repo 外，並請使用者另外備份。
