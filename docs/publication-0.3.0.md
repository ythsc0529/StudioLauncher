# Windows 啟動器 0.3.0 發布紀錄

啟動器 0.3.0 採用液態玻璃導覽、封面式遊戲庫與可拖曳的遊戲圖庫。下載管理整合進度環、速度歷史和檔案驗證，設定頁依用途分組並重繪圖示。

[GitHub v0.3.0](https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.3.0) 於臺北 2026-12-28 22:59:29 公開，版本標籤指向 e77b0d581e381ead249e65b3631b7f99e8e25dfe。草稿中的 EXE、blockmap 和 latest.yml 皆完整下載並比對原檔與 GitHub SHA-256。從安裝檔抽出的 36 個來源、3 個 runtime 檔及主程式均與建置內容相符。更新來源、latest.yml SHA-512、Electron 保護設定與私密檔案排除檢查均通過。

Windows x64 安裝檔共 103083706 bytes，SHA-256 為 0739386ca8bf3f3bf0852b7fdf34e4fd5a907ad89064e7fd23ccde3144dc2952。Authenticode 狀態為 NotSigned。

在隔離環境使用 Electron 由 0.2.3 透過正式來源完整下載 0.3.0，核對內容及必要更新阻擋、靜默安裝與重新啟動派送。0.3.0 確認已是最新版。測試攔截了安裝呼叫，沒有覆寫玩家安裝或測試正式帳號登入。

[官網下載](https://neoncardweb.netlify.app/#download) 於臺北 2026-12-28 23:02:25 更新。官網來源 b6a2bed85e8bbc35427cedb3d3ce10409d38eafd，Netlify 草稿 6b3279658538a365b101b120，正式部署 6b327a0048b22da7ac8134f6，狀態 ready。草稿和正式安裝檔都完整下載並核對大小、SHA-256 與附件標頭。保留 24 個舊資源，僅更新首頁及新增安裝檔，共 26 個檔案。18 個公開網頁資源核對通過，6 個私密路徑回傳 404。

啟動器 64 項及官網 3 項測試通過。4175 內建瀏覽器已檢查桌面啟動器與官網桌面及 390px 手機下載資訊。遊戲仍為 2.10.0，未變更 Windows 遊戲下載來源、Android、遊戲網頁或登入服務。
