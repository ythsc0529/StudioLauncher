# 霓虹牌遊戲內容 2.8.16

2026-12-04 發布 304 張原創漫畫角色卡圖，商店單抽、十連結果與飛出卡牌均使用同一造型，保留稀有度、生命／攻擊、稱號與重複 EXP。主畫面更新戰士與伊魯帕恩插畫，並納入線上死亡換角重送去重修正。啟動器仍為 0.1.6，沒有重建安裝檔或修改自身更新來源。

- 遊戲來源提交：19aa0b018a94f5f2017430623b47fc5689fcd801，已推送 neoncard/main；distribution.json 固定此提交。
- 遊戲網站 production/ready：6b1287f5d73abf03792e31d2，臺北 17:29:36。正式版本 2.8.16、14 個更新資源及入口接線與提交來源一致。
- Windows feed production/ready：6b1288a539c68c4b5202b043，臺北 17:32:26。新版 204 檔、116474000 bytes；白名單共 772 檔，保留 2.8.13／2.8.14／2.8.15 原位元組與登入檔。
- 從獨立 TEMP 目錄及專用 netlify.toml 部署，確認 No redirect rules processed、pretty_urls=false。正式 loadCatalog／InstallManager 完整下載、正常啟用與 verify 通過，損壞數 0；不使用玩家安裝或帳號資料。
- Android 295／2.8.16 已上傳原封閉測試軌道，100% 並確認送審。總覽顯示「審查中的變更」，快速檢查當時尚待完成；未觀察核准。AAB 126574557 bytes，SHA-256 51C977C10A64F98E5A24FFC9F2D5FCBB3C08A9A3BF11184FF8B5273E7910D671，206 個資源逐檔符合來源。
- 148 項遊戲測試、語法與差異檢查通過，390px 手機及 1280px 桌面檢查單抽、十連與稱號結果。未測試正式帳號抽獎、Android 實機或真人雙端連線。

詳細報告位於 neoncard-main 忽略的 artifacts/publication-2.8.16.json、online-verification-2.8.16.json、feed-verification-2.8.16.json、aab-verification-2.8.16.json 及 gacha-art-verification-2.8.16.json。試映／試畫工具、金鑰與本機指南均未公開。
