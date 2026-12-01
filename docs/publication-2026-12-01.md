# 2026-12-01 登入回傳與遊戲 feed 發布

使用者已同意公開登入頁及遊戲下載內容，安裝檔入口保留給之後的遊戲官網。

- 獨立服務：https://suibian-studio-launcher.netlify.app
- 獨立服務部署：6b0e9c68a71aad6d12f71f04
- 登入入口：https://uptocard.netlify.app/desktop-login.html（由啟動器帶入一次性回傳資訊，直接開啟網址無法登入）
- 原遊戲部署：6b0e9c86dfb42d4a30d46e9e，提交 df1c180f810f95d9a14d95f5c3d77e7c5a80c308
- 遊戲目錄：https://suibian-studio-launcher.netlify.app/desktop-releases/catalog.json
- 新服務無 Git 自動部署，原遊戲維持既有 Git 自動部署；啟動器來源保留在 StudioLauncher。

## 已驗證

- 189 個部署檔案只含三個登入資源、header 設定、catalog 與 184 個遊戲檔案。
- 由正式 feed 經啟動器 loadCatalog 與 InstallManager 下載霓虹牌 2.8.13，116,087,862 bytes，184 個檔案全部通過 SHA-256，成功啟用版本。
- 原遊戲網域三個登入資源 HTTP 200，腳本與來源完全一致，登入頁在內建瀏覽器與 Chrome 正常載入。Netlify 會在登入 HTML 插入主機註解，不影響頁面；遊戲 feed 的 HTML 以 octet-stream 提供，完整下載的雜湊已通過。
- 服務根路徑 HTTP 404，沒有公開安裝檔入口；沒有建立 GitHub Release。

## 仍需實測

- 未使用真實 Google 帳號登入、未讀寫玩家進度。
- 自動瀏覽器的隔離取消回傳測試未收到 loopback 請求，等待逾時；未將頁面顯示取消當成回傳成功。尚未確定是否因背景分頁或瀏覽器本機網路權限造成。
- 玩家從實際啟動器按登入測試；若瀏覽器詢問本機網路連線，需允許才能回傳。若仍無法回到啟動器，需繼續診斷該回傳環節。
- 啟動器自身更新未發布，仍待後續發行規劃。

## 同日登入憑證修正

User 回報選完 Google 帳號後固定出現「未取得登入憑證」。原因是登入頁載入 Firebase 9.23.0 compat SDK，signInWithPopup 回傳 credential 欄位；先前誤用 modular 的 credentialFromResult，對 compat 結果會回傳 null。已改讀 result.credential，沒有改以 Firebase 使用者 session token 充當 Google 憑證。官方說明：https://firebase.google.com/docs/auth/web/google-signin

- 新增三項實際執行登入頁腳本的回歸測試，使用真正的 compat SDK 建立虛構 Google 憑證，並送入 browserLogin 一次性 loopback 端點；另外檢查缺憑證與端點拒絕時不會假成功。修正前可重現失敗，修正後全套 17 測試通過。
- Netlify 部署 6b0ee3e4cd5de38b873a7146 已完成；兩個正式網域的 desktop-login.js 都與修正版逐位元組一致，Cache-Control: no-store。
- 只更新網頁端，現有 0.1.0／0.1.1 啟動器無須重裝；需關閉舊登入分頁，從啟動器重新發起登入。未代替 User 實際登入 Google，瀏覽器本機網路權限與實際帳號接續仍以 User 實測為準。
