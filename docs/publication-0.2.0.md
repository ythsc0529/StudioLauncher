# 啟動器 0.2.0 與 Windows 霓虹牌 2.9.0 發布

User 已驗收漫畫商店、收藏庫、文章閱讀器及 Steam 式下載頁，並明確授權啟動器與 EXE 遊戲一起正式發布。網站遊戲／Android 維持 2.8.29／308；本輪未同步 www、打包 Android、變更後端權限或操作玩家資料。

- 啟動器應用提交 0937999de0c51783ade695f2d9094009e5b9fd0d，GitHub [v0.2.0](https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.2.0) 於臺北 2026-12-18 20:51:11 公開；EXE、blockmap 及 latest.yml 在草稿階段完整下載逐位元組核對後才發布。
- 安裝檔 103083351 bytes，SHA-256 64c97cbe79a864874327aa50d816742404fb79d5c144dd58bfc054f76404cece；Windows Authenticode 為 NotSigned，套件 Ed25519 發行簽章屬於另一套機制。32 個啟動器封裝來源、3 個登入 runtime、兩個 EXE 保護開關及 latest.yml SHA-512 全部核對一致。遊戲封裝的262個來源亦與乾淨建置目錄一致。
- Windows 遊戲包 76 檔、480092474 bytes，來源為正式2.8.29提交aba6de4ff39df8bfb28d5dd590f2d79345a44863，搭配本倉庫 game-runtime。首次 EXE feed 於12/18 15:35公開，補齊真實日期及完整文章後，正式 production/ready 6b252992e7e47b3464c6cbb6，臺北 2026-12-18 20:39:48。
- 新版啟動器使用 catalog-v2.json；原 catalog.json 及全部 3482 份先前資源雜湊保留，舊啟動器繼續使用2.8.29網頁包，避免誤載無法開啟的EXE。現在總清單 3559 檔。
- 官網應用提交1d3e45d412adc0959d7ea98581ca2e6243bc98be，production/ready 6b252c7145102a724fba0451，臺北 2026-12-18 20:52:01。正式[下載入口](https://neoncardweb.netlify.app/#download)及完整安裝檔下載雜湊正確，Content-Type／attachment、私密路徑404通過；19個舊資源保留，僅替換首頁並加入新版安裝檔，舊安裝檔仍可下載。

55項啟動器測試、3項官網測試與建置、JS語法及diff通過。大型EXE實測曾遇原本120秒總時間限制，本次已改為60秒無資料逾時；持續傳輸不被總時間中斷，另測慢速傳輸、停滯及手動暫停。正式站真正InstallManager完成76檔安裝與簽章驗證，續傳通過；改ASAR、刪EXE、加DLL及竄改receipt雜湊皆被偵測，修復後切換乾淨目錄且全數驗證通過，設定／書籤測試資料保留。

原生Electron／electron-updater從正式GitHub完整下載0.1.6→0.2.0，核對全部位元組，必要更新阻擋及靜默安裝／重開派送通過；0.2.0判定current。真正安裝被測試攔截，沒有覆寫使用者既有安裝。隔離真實Firebase SDK的EXE登入交接、沙箱、音訊Range及兩次書籤恢復沿用發布前實測；不宣稱正式玩家Google帳號／雲端進度或真人雙端對戰已完成端到端驗證。

官網4175內建瀏覽器1280桌面及390手機確認0.2.0下載版本、大小與URL；啟動器各頁及下載狀態沿用已驗收的1600／1280／1000px測試。發布紀錄與機器證據在遊戲倉庫忽略的artifacts/release-windows-2.9.0。私鑰、AI_GUIDE、玩家資料及忽略的機器測試報告均未進Git、下載站或安裝檔。
