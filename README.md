# 隨便你工作室 Windows 啟動器

獨立倉庫：<https://github.com/ythsc0529/StudioLauncher>。本專案與霓虹牌分開維護、提交及發布；不包含霓虹牌的遊戲原始碼、卡圖、Android 工程或玩家資料。

## 玩家流程

第一次開啟先顯示漫畫風登入引導，確認帳號狀態後才能進入遊戲庫。已登入的玩家會自動還原帳號，直接進入遊戲庫；登出後回到登入引導。登入失敗、取消或連線逾時會保留引導並提供重試，不把失敗當成登入成功。

遊戲庫列出霓虹牌與無盡RPG。霓虹牌可下載、更新、修復及啟動，進入獨立遊戲視窗前完整播放約 7.6 秒的漫畫片頭。無盡RPG目前只顯示內部測試中、無法下載。啟動器與霓虹牌使用同一個 Firebase 專案、neoncard://studio 來源及持久化 session，設計上沿用同一個 Google 帳號與遊戲進度。

## 執行與建置

需求：Windows x64、Node.js 22 以上及 npm。

```powershell
npm ci
npm start
npm test
npm run dist
```

啟動器本身不需要旁邊存在霓虹牌專案。start 與 dist 只準備本專案的登入 SDK 與介面；安裝程式不內含遊戲。產物位於 artifacts/windows/，包含對應版本的 SuibianStudio-Setup 安裝程式、latest.yml 與 blockmap。未提供 Windows 簽章憑證時為未簽章測試版，建置不會自動上傳或發布。

新版 npm 如果略過 Electron 安裝腳本，可執行 `npm install-scripts approve electron`，再執行 `npm rebuild electron`。需要 Windows 系統信任憑證的環境，可設定 `$env:NODE_USE_SYSTEM_CA='1'`，不關閉 TLS 驗證。本機有已準備的 Windows 工具快取時，可設定 `$env:ELECTRON_BUILDER_CACHE=(Join-Path (Get-Location) 'artifacts/build-cache')` 後建置，避免舊版建置工具內 macOS 符號連結在 Windows 上的權限問題。

## 遊戲來源與本機下載測試

僅在需要產生霓虹牌下載包時，明確指定另一個 checkout：

```powershell
npm run prepare:game -- --source C:\path\to\neoncard-main
npm start -- --source C:\path\to\neoncard-main
```

也可設定 NEONCARD_SOURCE。下載包位於忽略的 artifacts/feed/，只複製白名單 HTML、CSS、JS 及遊戲資源，逐檔記錄大小與 SHA-256。--source 啟動模式提供隔離 loopback 下載站；正式模式使用 config/distribution.json 的 gameCatalogUrl。遊戲來源、產物、node_modules 與 .dev-data 均不提交。

下載支援暫停續傳、檔案驗證及相同資源重用。完整版本在獨立目錄準備完成後才切換 installed.json；遊戲執行中先下載新版，關閉後套用。解除安裝只移除本機遊戲檔案，保留雲端帳號及進度。

## 登入頁與發行站

- auth/firebase-config.js 是沿用霓虹牌帳號系統的 Firebase 公開 Web 應用配置，不是 Admin SDK 金鑰；不得放入 service account、私鑰、存取權杖或簽章密碼。
- auth/manager.js 是啟動器自己的登入實作，無須讀取霓虹牌的程式。`npm run prepare:runtime` 在 artifacts/runtime/ 準備桌面 SDK，在 artifacts/web/ 準備可獨立部署的登入回傳頁。
- 將 artifacts/web/ 部署至 config/distribution.json 的 loginUrl 所在站點。預設沿用已規劃的 https://uptocard.netlify.app/desktop-login.html；若更換網域，也需在 Firebase Authentication 授權網域中登記。登入頁來源屬於這個倉庫，不提交到霓虹牌倉庫。
- Google 登入在系統瀏覽器完成，以一次性 nonce 與隨機 loopback 埠回傳憑證，再由 Firebase 驗證。憑證只留在記憶體，不放在網址、日誌或版本庫。瀏覽器若詢問本機網路存取，需要玩家允許才能回傳。
- 啟動器自身更新從 StudioLauncher 的 GitHub Releases 讀取；遊戲更新依另外的遊戲 manifest 下載。dist 使用 --publish never，不會自動建立 Release。
- 登入回傳頁與遊戲下載 feed 已於 2026-12-01 上線；公開遊戲下載已通過完整驗證。真實 Google 登入、跨視窗帳號恢復及啟動器自身更新仍須實測，不能把頁面上線當成登入成功。

## 本機視覺驗證

```powershell
node preview/server.cjs
```

固定使用 http://127.0.0.1:4175 與 Codex 內建瀏覽器：

- /preview/launcher.html：首次登入引導；按登入使用隔離測試帳號進入遊戲庫。
- ?auth=restored：已登入，直接進遊戲庫。
- ?auth=loading|error|failure|cancelled：載入、還原失敗、登入失敗、取消情境。
- ?mobile：390px 手機 iframe，可搭配上述參數。
- /preview/launcher-intro.html（可加 ?mobile）：完整片頭與逐分鏡檢查。

預覽不進行真實 Google 登入，下載為假資料，不讀寫玩家進度。preview/ 不包含在 Windows 套件。先前已檢查 1280px 桌面與 390px 排版，以及 Windows 原生開發版下載、驗證 185 個遊戲檔案並進入遊戲首次政策畫面的流程；未代替玩家接受政策或操作真實帳號。

## 0.1.1 登入與遊戲 feed 發布狀態

獨立服務 https://suibian-studio-launcher.netlify.app 已發布登入回傳資源與霓虹牌 feed；根路徑沒有安裝檔下載首頁。安裝檔將由之後的遊戲官網提供，目前沒有 GitHub Release。

本機執行 npm run build:site -- --source <霓虹牌 checkout>，會產生 artifacts/site/，只包含登入回傳頁與 manifest 白名單的遊戲檔案；不會包含指南、金鑰、node_modules 或玩家資料。遊戲檔案維持原始位元組，不進行 HTML 美化或內容轉換，以符合 SHA-256 驗證。

原霓虹牌網站只需要 _redirects 的登入頁轉送與遊戲端桌面接線，啟動器程式不放回原倉庫。新 Netlify 專案尚未連接 Git 自動部署；本次透過 CLI 上傳本機產物，.netlify/ 已加入忽略清單。

2026-12-01：最初的公開上傳遭自動核准審查擋下，使用者之後已明確同意登入頁與遊戲 feed 公開發布；本次已依該縮小範圍完成部署。

2026-12-01 使用者已同意公開發布登入回傳頁與遊戲下載 feed；安裝檔下載入口由之後的遊戲官網提供，本次不部署 web/index.html、不上傳 Windows 安裝檔，也不建立 GitHub Release。

發布編號、線上驗證結果與仍待實測的登入項目，見 docs/publication-2026-12-01.md。

2026-12-01 登入熱修已部署：修正 compat SDK 的 Google credential 讀取方式，新增使用真實 SDK 與隔離回傳端點的回歸測試（全套 17 項通過）。玩家關閉舊登入分頁後從啟動器重試即可，無須重裝。

2026-12-01 第二次登入熱修：版本化登入頁腳本並主動檢查既有遊戲 worker 更新；原遊戲 worker 排除登入回傳資源。舊快取實際瀏覽器測試通過，全套啟動器18項／原遊戲125項測試通過。
