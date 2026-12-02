# 啟動器 0.1.4：槍林彈嶼與下載進度介面

本版新增以台灣為背景的寫實 FPS「槍林彈嶼」，遊戲庫及介紹頁標示開發中、無法下載，封面採使用者提供的台灣街區第一人稱持槍圖片。霓虹牌仍是唯一可下載與執行的遊戲。

遊戲詳情、下載管理與啟動器更新視窗的進度條改採粗墨框與動態斜紋；遊戲下載分開顯示百分比、傳輸量、速度與暫停／驗證／中斷／待套用／完成狀態。依使用者要求，啟動器後續僅測桌面版。

## 發行與驗證

- Windows x64 安裝檔 UptoyouStudio-Setup-0.1.4.exe：103,027,102 bytes，SHA-256 07e89bba359eeb280f5cc51ed81ba9f11822734915beb478bddb20e44aa1b007，未簽署 Windows 程式碼憑證。
- 31 項啟動器測試、JS 語法與差異檢查通過。4175／Codex 內建瀏覽器已檢查 1280px 桌面遊戲庫、指定圖片裁切、開發中遊戲介紹與下載管理。
- 實際 EXE 內 19 個來源（含指定圖片）、3 個 runtime 與來源逐位元組相符，latest.yml 大小與 SHA-512 正確，更新來源仍是 ythsc0529/StudioLauncher。
- 發行流程：推送來源，完整上傳草稿 EXE／blockmap／latest.yml，核對三資產雜湊與來源提交後公開；官網下載另行同步。
- 僅使用隔離測試資料，未操作真實 Google 帳號、玩家進度或覆寫使用者既有安裝。未改遊戲 feed、登入服務、霓虹牌遊戲或 Android。

來源提交 75712eb3594c4f43b1c0e2c0a28a9d52ce9da9f3 已推送 main。GitHub 正式 Release https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.1.4 於臺北時間 2026-12-02 15:36:06 發布，非草稿、非 prerelease，目標提交與三資產 SHA-256 已核對一致。

真實 Electron／electron-updater 使用隔離 0.1.3 從正式 GitHub 來源完整下載並驗證 0.1.4（103,027,102 bytes，SHA-256 同上），必要更新阻擋及靜默安裝／重新開啟呼叫符合預期；原生安裝被測試攔截，沒有覆寫使用者現有安裝。隔離 0.1.4 正確判定 current 並解除阻擋。

官網來源提交 44fd99624d4c8f6338582d95bf4e4d8879edd2cd，Netlify production／ready 部署 6b0fca75309b0e8b39522fa7，臺北時間 2026-12-02 15:36:41 發布。官網下載入口 https://neoncardweb.netlify.app/downloads/UptoyouStudio-Setup-0.1.4.exe 。驗證報告位於忽略的 artifacts/package-verification-0.1.4.json、artifacts/github-draft-verification-0.1.4.json、artifacts/live-update-verification-0.1.4.log。
