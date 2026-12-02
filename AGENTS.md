# StudioLauncher 開發指令

- 這是獨立 Windows 啟動器，唯一 Git 遠端為 https://github.com/ythsc0529/StudioLauncher.git，不得推送至霓虹牌倉庫。
- 先讀 README.md，確認登入回傳頁與更新站的實際部署狀態。不要把本機測試說成已驗證正式登入。
- 遊戲原始碼位於另一個霓虹牌 checkout；只有產生遊戲下載包時透過 --source 或 NEONCARD_SOURCE 指定，不預設相對父目錄。
- 所有桌面來源維護在本倉庫。不得提交 node_modules、artifacts、.dev-data、玩家資料、環境秘密、簽章材料或存取權杖。
- 介面遵循漫畫分格、紙面、粗墨線、有限撞色與原創 SVG；槍林彈嶼依使用者指定使用寫實圖片，保留使用者提供的工作室 Logo；動畫完整播放。
- 介面改動使用 node preview/server.cjs 的 4175 本機預覽與 Codex 內建瀏覽器驗證桌面版；依使用者 2026-12-02 指示，啟動器僅供 Windows 電腦使用，後續不需測試手機，預覽只能使用隔離資料。
- 登入、下載及更新流程改動執行 npm test、語法檢查與 git diff --check；交付安裝檔時重建並比對 packaged source 與更新雜湊。
