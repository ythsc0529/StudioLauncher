# 啟動器 0.1.3：開啟時強制更新

使用者要求每次重新開啟啟動器都檢查新版、有新版就通知與安裝，不能略過。此版保留既有 GitHub 更新來源，補齊自動檢查、必要更新 UI、主程序限制及公開發行資產。

## 來源及發布

- 啟動器來源提交：3e510105ca5b3e09f0ab6cc5b42d34f82c9281d7，已推送 ythsc0529/StudioLauncher main。
- 正式 GitHub Release：https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.1.3
- 先完整上傳草稿，再比對 target commit、EXE、blockmap、latest.yml 的大小與 GitHub asset digest（SHA-256）後公開，非 prerelease。
- 官網來源提交：b1be6aca376a827e443eccd5c1f84d63eb12e4ed，來源倉庫 ythsc0529/neoncardweb。
- 官網：https://neoncardweb.netlify.app/，下載 https://neoncardweb.netlify.app/downloads/UptoyouStudio-Setup-0.1.3.exe
- Netlify site ID：9787b30c-3ecc-4c08-8d7e-e013a8154b38；production／ready 部署 6b0fc26de80862a8646bc098，臺北時間 2026-12-02 15:02:25 發布。

## 行為

每次正式啟動先阻擋使用，明確確認已是最新後才能繼續。發現新版自動下載、驗證，通知使用者必須重新啟動並安裝。安裝呼叫使用 quitAndInstall(true, true)，以靜默安裝並重新開啟；無略過／稍後選項，Escape、背景按鈕與 IPC 不能繞過。

網路、更新資訊或下載失敗維持阻擋，可重試；使用者仍可關閉程式，再次開啟仍檢查。已知需要更新時，重試不能將它忘記。遊戲正在執行時須先關閉，遊戲下載先暫停，避免中斷對局或覆寫使用中檔案。開發版不安裝自身更新。

0.1.2 及以前未具備啟動時自動檢查程式，需手動安裝 0.1.3 一次才能啟用往後的自動強制更新。舊版設定頁的手動檢查現在也可從既有來源取得本版，但不能宣稱舊程式已被遠端改成開啟時強制更新。

## 驗證與限制

- 31 項啟動器測試通過，包含真實 main 入口自動檢查及 IPC 阻擋、失敗重試、重複請求、下載拒絕、安裝參數與開發模式；語法、差異檢查通過。
- 指定 4175／Codex 內建瀏覽器檢查 1280px 桌面及 390px 手機的進度、重試、安裝、最新版本解鎖與 Escape 防略過。
- 實際 EXE 內 18 個來源及 3 個 runtime 檔與來源符合，latest.yml SHA-512 正確。
- 真實 Electron／electron-updater 的隔離 0.1.2 已從正式 GitHub 來源取得 0.1.3，完整下載 102,654,472 bytes，SHA-256 8488bc7946bf2490bf5dc6fcfa23d0f9643958079ae2373114c3797347b1561a；更新前維持阻擋。攔截原生安裝執行，確認靜默安裝／重開與退出呼叫，不覆寫使用者現有安裝。隔離 0.1.3 從同一來源確認為 current 並解除阻擋。
- 上述真實下載不是實際執行 Windows 覆蓋安裝的證據；尚未在使用者既有安裝上完成端到端原生升級。
- 官網 3 項測試與建置通過，正式站 18 個資源符合 dist，完整安裝檔下載大小／SHA-256 相符，附件標頭正確；metadata、指南、預覽及建置來源路徑仍為 404。
- 安裝檔仍未簽署 Windows 程式碼憑證，不內含遊戲。遊戲 feed、登入服務、霓虹牌網站與 Android 不變。

啟動器驗證報告留在忽略的 artifacts/package-verification-0.1.3.json、artifacts/live-update-verification-0.1.3.log；官網報告在該倉庫忽略的 artifacts/public-verification-launcher-0.1.3.json。測試僅用隔離資料，未操作真實帳號或玩家進度。後續發布仍須建立完整新版本發行，不能覆寫同版本位元組。
