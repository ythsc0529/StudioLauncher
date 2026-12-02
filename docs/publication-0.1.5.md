# 啟動器 0.1.5 與 Windows 遊戲內容 2.8.14

槍林彈嶼暫時只在遊戲庫展示，保留開發中封面與說明，移除介紹頁入口。霓虹牌從漫畫片頭起自動全螢幕；遊戲主畫面的設定新增「退出遊戲」，先保存音量等本機設定，再關閉遊戲並返回啟動器，不登出帳號。

退出 IPC 只接受目前遊戲頂層視窗，版本檢查阻擋期間仍可退出。網頁版、Android 與缺少退出接線的舊啟動器不顯示此按鈕。

## 發布準備與驗證

- 遊戲來源提交：75c83baa79a690a2a79cd22e908d8e962b684646；config/distribution.json 已固定至此提交。Windows 遊戲內容 2.8.14：185 檔、116103557 bytes，逐檔 SHA-256 及固定來源比對通過；保留 2.8.13 的 184 個已公開檔案，不覆寫舊版位元組。
- 安裝檔 UptoyouStudio-Setup-0.1.5.exe：103026967 bytes，SHA-256 5f1e6e24f97f4be2158a92c61bd94203bb2a5447aa615bbd51284f27d7468923，未簽署 Windows 程式碼憑證。實際 EXE 內 19 個來源、3 個 runtime 與來源相符，latest.yml 大小與 SHA-512 通過。
- 33 項啟動器、128 項遊戲測試與語法／差異檢查通過。1280px 桌面檢查遊戲庫靜態卡片、設定內退出及錯誤重試；依使用者指示不測手機啟動器。真實 Electron 隔離測試確認片頭及遊戲導航後原生全螢幕、共用 session，退出只關閉遊戲；視窗保持隱藏、未操作真實帳號或玩家進度。
- 只發布 Windows runtime 與遊戲 feed，不打包／送審 Android，不同步 www；Android 版號保持 293／2.8.13。

## 正式發布

- 啟動器應用來源提交 3a6d36aad62b200b65163e1b4527d5e4dbf36b01 已推送 main；GitHub 正式 Release https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.1.5 於臺北時間 2026-12-02 16:56:35 公開，三資產 digest 與目標提交先驗證再公開。
- 遊戲 feed：Netlify production／ready 部署 6b0fdc8205343930f3c00ada，臺北時間 16:53:29。實際 loadCatalog／InstallManager 從正式服務完整下載並啟用 2.8.14，185 檔、116,103,557 bytes，逐檔雜湊通過、驗證損壞數 0；舊版 index 雜湊及兩個正式網域的登入腳本一致。
- 原遊戲網站由來源提交 75c83baa79a690a2a79cd22e908d8e962b684646 觸發 Git CD，production／ready 部署 6b0fdb8ff86914432d99e4dc，臺北時間 16:49:29；version.json 為 2.8.14，桌面設定 JS 與來源逐位元組相符。
- 隔離真實 Electron／electron-updater 0.1.4 從正式 GitHub 完整下載並驗證 0.1.5，確認必要更新阻擋及靜默安裝／重開呼叫；隔離 0.1.5 判定 current 解鎖。原生安裝被攔截，未覆寫使用者既有安裝。
- 官網應用來源提交 293d7774e1410d17fb499045391b46d7ba271a28；下載 https://neoncardweb.netlify.app/downloads/UptoyouStudio-Setup-0.1.5.exe ，Netlify 部署 6b0fdd55665937ffe825aeda。

本機報告在忽略的 artifacts/package-verification-0.1.5.json、github-draft-verification-0.1.5.json、feed-verification-2.8.14.json、remote-feed-verification-2.8.14.json、live-update-verification-0.1.5.log；完整官網驗證結果見官網倉庫發布紀錄。
