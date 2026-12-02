# 啟動器 0.1.6：背景音樂與好友房間修復

修復 Windows 版霓虹牌沒有背景音樂，以及無法建立好友對戰房間的問題。自訂協定開啟影音串流，補齊單一 bytes Range 的 206、Content-Range 與 Content-Length 回應，讓音樂能播放及跳轉。安全政策只新增既有固定 PeerJS 1.5.2 腳本 URL，保留 CSP、webSecurity、安裝資源白名單與路徑保護。

## 發布準備與驗證

- Windows x64 安裝檔 UptoyouStudio-Setup-0.1.6.exe：103027391 bytes，SHA-256 e9646d57ea159c824ecbc3579fa1f9ae6cf1a13ecae7566c1f08481f3d709801；未簽署 Windows 程式碼憑證。
- 實際 EXE 內 20 個封裝來源與 3 個 runtime 均與來源相符；latest.yml 版本、大小與 SHA-512 正確。
- 35 項啟動器測試、語法與差異檢查通過；遊戲原有 128 項測試於本批修正後通過。
- 隔離真實 Electron 實際載入三首遊戲 MP3，確認解碼、播放及跳至 30 秒，100 bytes Range 回應 206 與正確標頭。實際 PeerJS CDN 與訊號服務建立兩個 Peer，透過 NetworkManager 開房、加入並雙向傳送資料成功。
- 測試視窗保持隱藏，房間索引只使用記憶體 RTDB 替身，未操作真實帳號、正式 Firebase 或玩家資料；不宣稱正式帳號跨平台好友對戰完成端到端驗證。
- 本次只更新啟動器 runtime，遊戲 feed 維持 2.8.14，沒有遊戲來源修改、Android 打包或 www 同步。

正式發布資訊與公開下載驗證於發布完成後補記。內部報告留在忽略的 artifacts/package-verification-0.1.6.json、native-media-verification-0.1.6.log。