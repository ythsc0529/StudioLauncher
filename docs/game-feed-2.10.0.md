# 霓虹牌遊戲 feed 2.10.0

2026-12-20（臺北時間）已發布。遊戲固定來源提交 5b5a5386eced076c20899d843a043c0bb6f6c365，來源倉庫為 ythsc0529/neoncard。包含40步實戰教學、18段角色演出、戰鬥狀態與被動修復、教學查看角色／對手技能卡住修正及Windows賭場相對路徑修正。UR卡維持無被動。重大更新完整文章、原創SVG宣傳圖與發布日期已加入catalog及更新歷史（18筆，6篇重大有圖）。

正式下載清單：<https://suibian-studio-launcher.netlify.app/desktop-releases/catalog-v2.json>。production/ready為6b26d12f249c08e86c95e296，發布時間2026-12-19T18:47:12.872Z（臺北12/20 02:47:12）；草稿6b26d0c8dcdbcc460deaf799的76個新檔已完整下載核對後才切換正式版。

新版76檔、480305787 bytes，總發布清單3635檔。原3559檔僅替換catalog-v2，另外3558個舊資源與登入檔原始雜湊不變；舊catalog.json保留2.8.29，2.9.0 EXE全部保留。下載站pretty_urls=false，沒有覆寫Git-CD網站，沒有停用TLS或完整性檢查。

真正loadCatalog／InstallManager已從正式feed完整下載、安裝及verify，損壞0；測試位於獨立TEMP，不碰既有玩家安裝。最終ASAR內273個封裝來源與建置目錄逐檔相同，其中262個遊戲檔與固定乾淨來源相同；catalog簽章、文章與歷史檢查通過。啟動器60項測試（含真正Electron與有效ASAR的安裝回歸）、遊戲乾淨來源387項與根工作區390項通過。3項工作區差異來自未發布的好友草稿，沒有帶入套件。

遊戲網站同版2.10.0已由固定提交Git-CD發布，production/ready 6b26d067d6712ac35cc1298c，臺北02:44:09。Android 309／2.10.0已簽署並上傳既有封閉測試軌道，100%推出變更已送審；觀察到審查中的變更，尚未觀察Google核准。264份網頁資源、六插件／DEX、manifest與原上傳憑證一致。未驗收好友草稿、根www及Android public未覆蓋。

啟動器安裝程式維持0.2.2；本輪不重建安裝檔、不建立新的啟動器GitHub Release、不改官網下載與登入服務。沒有操作真實玩家資料，未宣稱真人雙端、正式帳號或Android實機驗證。完整機器證據位於遊戲倉庫忽略的artifacts/release-2.10.0及artifacts/publication-2.10.0.json。
