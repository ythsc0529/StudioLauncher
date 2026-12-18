# 啟動器 0.2.1：Full HD 與 16:9 自動縮放

User 已驗收 1920×1080 設計基準與依螢幕縮放，明確授權打包發布。GitHub [v0.2.1](https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.2.1) 已於臺北 2026-12-19 00:40:38 正式公開，來源提交 71c002033364a3dea5d9c1cc2909205bde728863。官網 [下載入口](https://neoncardweb.netlify.app/#download) 於臺北 00:41:32 更新，production/ready 6b25623bd550ed6ee8db86c1；官網下載資料提交 605ecda。

啟動器改以 1920×1080 為內容區尺寸上限，啟動時按顯示器可用工作區、Windows 縮放、標題列與邊框等比例縮小並置中；拖曳維持16:9。短視窗收緊收藏庫／下載橫幅和登入間距。像素對齊處理125%等分數縮放，實際Electron在本機125%縮放下內容區1344×756且外框位於工作區內。這是啟動器小更新，只提供文字更新說明；Windows遊戲仍為2.9.0 EXE，未重新發布遊戲、Web、Android或操作玩家資料。

安裝檔 103084566 bytes，SHA-256 9aae2087ea24c2f99055b9c2b662eb3d5ceb2b560e92d1a3c1e91f9249bb0f33，Authenticode為NotSigned。草稿三個資產（EXE、blockmap、latest.yml）完整下載逐位元組比對後才公開。33個啟動器封裝來源、3個登入runtime、EXE保護開關與latest.yml SHA-512核對通過，沒有私密材料。既有遊戲包76檔的簽章與262個封裝來源亦核對一致。

59項啟動器測試、3項官網測試、建置、語法與diff檢查通過。4175內建瀏覽器檢查Full HD與縮小布局，以及官網1280桌面／390手機下載卡片；正式官網版本與連結正確。真正Electron／electron-updater從正式GitHub完成0.2.0→0.2.1全量下載，全部103084566bytes與本機一致，必要更新阻擋及靜默安裝／重開派送通過；0.2.1判定current。測試攔截真正安裝，沒有覆寫現有安裝，這不等同於玩家端實際完成安裝。

官網先驗證Netlify草稿，再切換正式網站；完整正式下載SHA-256、大小、attachment與私密路徑404通過。原22個資源保留21個，只替換首頁並新增安裝檔，舊版下載保留，現23檔。兩個專案各自提交；官網未連Git持續部署。機器證據保存在遊戲工作區忽略的 artifacts/release-launcher-0.2.1，不隨Git或安裝檔發布。
