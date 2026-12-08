# 霓虹牌遊戲內容 2.8.22

2026-12-08 已發布角色平衡與玩家版本調整頁。共181位：84增強、26削弱、54平衡調整、17名稱／文字。N卡HP10→50列增強；問號傷害上修但CD0→1列平衡。新角色暫未加入，304既有ID保留。

- 遊戲來源：4d832e554ea51d5413996cfd0dea188fafbac187，已推送neoncard/main，distribution.json固定此提交。
- 網站production/ready：6b17cfa4d44967acf484aad1，臺北17:36:43；Windows feed production/ready：6b17cfed0f808b3269800e0c，17:37:56。
- 新版223檔、116769197 bytes；完整發布白名單2050檔，保留2.8.13–21與原登入檔，逐位元組核對。獨立TEMP部署，無轉址，pretty_urls=false，使用系統CA。
- 實際loadCatalog／InstallManager正式下載啟用並verify，損壞0。網站20個執行資源與乾淨來源相符；舊版index與登入檔保持一致，私密／預覽路徑404。
- build-game.cjs白名單加入balance.html；新頁不需登入，支援版本、分類、新舊名稱與差異搜尋，大廳首次新版摘要及持續入口。啟動器仍0.1.6，未重打安裝程式。
- Android301／2.8.22簽名AAB 126673533 bytes，SHA-256 06E2A5E3E6D058240221DF3C97192300DECFF946637D8DA244F752854C922CF0；225執行資源一致且簽名有效。Chrome已提交原封閉測試軌道100%送審；總覽顯示審查中的變更，快速檢查進行中，未觀察核准。上一版300可供測試人員使用。
- 工作區216、乾淨來源213、啟動器35測試通過；文案與分類修正後6頁面測試再次通過。手機／桌面及正式玩家頁已檢查。原好友選卡等五個本機檔案SHA-256完整保留；沒有玩家雲端資料讀寫或Android實機驗證。

詳細證據：neoncard-main/artifacts/publication-2.8.22.json 與相關2.8.22報告。維護方式見遊戲docs/balance-updates.md。
