# 霓虹牌遊戲內容 2.8.15

2026-12-03 發布魔眼、賈伯斯與四種摩托車的 21 段專屬漫畫動畫，含全整流罩仿賽外型、六段完整新分鏡，以及水上摩托車重複溺水判定修正。啟動器 runtime 保持 0.1.6，不需要發布新的啟動器安裝檔。

- 遊戲來源提交：4692bed4b65e09815a7fb8009615925ab833eb9d，已推送 neoncard/main。config/distribution.json 固定此提交。
- 原遊戲網站 production/ready：6b112bb2400d8e4ca98bb44c，臺北時間 2026-12-03 16:43:39。version.json 為 2.8.15，十二個新動畫／戰鬥／快取資源與提交來源一致（只正規化 CRLF/LF），入口接線正確。
- Windows feed production/ready：6b112d5137c947cd7d7afdf8，臺北時間 16:50:27。新版本 194 檔、116187594 bytes；部署白名單共 568 檔，保留 2.8.13 與 2.8.14 原位元組，登入頁及腳本保持原來源。
- 以實際 loadCatalog/InstallManager 完整取得正式下載內容，194 檔大小與 SHA-256 通過；工作區測試目錄重新命名受限後，把已驗證的 staging 複製到獨立 TEMP 目錄再由 InstallManager 正常啟用，installed.version=2.8.15、verify 損壞數 0。沒有使用真實玩家資料。
- 142 項遊戲測試、語法與差異檢查通過。動畫的 390px iframe 手機及 1280px 桌面檢查於發布前完成；未操作正式帳號或測試真人雙端戰鬥。
- Android 294/2.8.15 的簽名 AAB 已上傳原「封閉測試 - 隨便你工作室」軌道並將變更送審；發布總覽實際顯示「審查中的變更」。沒有觀察到本版審核通過，不能記為已上架。

## 下載站發布注意事項

首次 CLI 從 neoncard 倉庫的子目錄執行，讀到原網站的代理轉址，造成下載站自行代理而返回 404。改從不屬於 Git 倉庫的獨立 TEMP 發布目錄部署，確認無 redirect rules 後解決。CLI 的 netlify.toml skip_processing 未關閉站台既有 html.pretty_urls；再將站台 processing_settings.html.pretty_urls 設為 false，並重新部署相同白名單內容，解決 HTML 改寫導致的大小／雜湊不符。最後部署與完整下載已驗證通過；沒有回復舊部署、放寬驗證或改變已公開版本的來源位元組。

後續 feed 只在獨立目錄發布，使用專用 netlify.toml 與白名單產物，發布後核對「No redirect rules processed」、HTML 原位元組與完整 InstallManager 下載。不要從遊戲倉庫內執行下載站 CLI 部署。網頁原站仍沿用 Git CD。

報告保存在 neoncard-main 忽略的 artifacts/feed-verification-2.8.15.json、online-verification-2.8.15.json、aab-verification-2.8.15.json；不屬於公開遊戲資源。
