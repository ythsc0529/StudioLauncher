# 啟動器 0.1.6：背景音樂與好友房間修復

修復 Windows 版霓虹牌沒有背景音樂，以及無法建立好友對戰房間的問題。自訂協定開啟影音串流，補齊單一 bytes Range 的 206、Content-Range 與 Content-Length 回應，讓音樂能播放及跳轉。安全政策只新增既有固定 PeerJS 1.5.2 腳本 URL，保留 CSP、webSecurity、安裝資源白名單與路徑保護。

## 發布準備與驗證

- Windows x64 安裝檔 UptoyouStudio-Setup-0.1.6.exe：103027391 bytes，SHA-256 e9646d57ea159c824ecbc3579fa1f9ae6cf1a13ecae7566c1f08481f3d709801；未簽署 Windows 程式碼憑證。
- 實際 EXE 內 20 個封裝來源與 3 個 runtime 均與來源相符；latest.yml 版本、大小與 SHA-512 正確。
- 35 項啟動器測試、語法與差異檢查通過；遊戲原有 128 項測試於本批修正後通過。
- 隔離真實 Electron 實際載入三首遊戲 MP3，確認解碼、播放及跳至 30 秒，100 bytes Range 回應 206 與正確標頭。實際 PeerJS CDN 與訊號服務建立兩個 Peer，透過 NetworkManager 開房、加入並雙向傳送資料成功。
- 測試視窗保持隱藏，房間索引只使用記憶體 RTDB 替身，未操作真實帳號、正式 Firebase 或玩家資料；不宣稱正式帳號跨平台好友對戰完成端到端驗證。
- 本次只更新啟動器 runtime，遊戲 feed 維持 2.8.14，沒有遊戲來源修改、Android 打包或 www 同步。

正式發布與公開下載驗證已完成，詳見下節。內部報告留在忽略的 artifacts/package-verification-0.1.6.json、native-media-verification-0.1.6.log。
## 正式發布（2026-12-02）

- 啟動器應用來源提交 40a6e5d875b7ee7ac093ac2150df50adc0113b0a 已推送 main；GitHub Release https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.1.6 於臺北時間 22:56:59 正式公開。公開前已核對精確來源提交及 EXE／blockmap／latest.yml 三資產大小與 SHA-256。
- 隔離真實 Electron／electron-updater 從正式 GitHub 完整下載並核對 0.1.5→0.1.6，確認必要更新阻擋、靜默安裝與重開派送；0.1.6 正確判定 current。原生安裝被測試攔截，未覆寫使用者既有安裝或操作真實帳號。
- 官網應用來源提交 47cd49833d3b62855c8e6263f8dab2061e64ef6f；Netlify production／ready 部署 6b10322fbb775f7a698f96c7，臺北時間 22:59:17 公開。正式下載 https://neoncardweb.netlify.app/downloads/UptoyouStudio-Setup-0.1.6.exe 完整核對 103027391 bytes 與本文件 SHA-256 一致，application/octet-stream／attachment 正確。
- 官網 3 項測試與建置通過，1280px 桌面及 390px 下載區資訊正確；18 個公開資源符合 dist，metadata／指南／預覽／建置來源仍為 404。官網詳細紀錄在其 docs/launcher-0.1.6-publication-2026-12-02.md。
- 另有 artifacts/github-draft-verification-0.1.6.json、live-update-verification-0.1.6.log 與官網 artifacts/public-verification-launcher-0.1.6.json；均不提交或部署。後續文件提交不代表應用重新建置或部署。