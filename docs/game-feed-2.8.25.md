# 霓虹牌遊戲內容 2.8.25

2026-12-11 已發布免費 ExpressTURN 中繼與連線復原。原 PeerJS/WebRTC 直接連線保留，無法直連時可透過免費 UDP/TCP 3478 中繼。未綁卡或啟用付費方案。

- 固定遊戲來源：342ada859050a190c8374b2396d5911273977173，已推送 neoncard/main；distribution.json 同步此提交。
- 網站 production/ready：6b1c1363f76e0d8858fdd684；Windows feed production/ready：6b1c13cbc9ac284cd6dc5894。
- 新版231檔、116925379 bytes；完整白名單2512檔，保留2.8.13–2.8.23與原登入頁。獨立TEMP部署、pretty_urls=false，TLS驗證維持啟用。
- 真正 loadCatalog / InstallManager 從正式站完整下載、啟用並驗證，231檔損壞0；登入資源及舊版index雜湊不變。網站五個新版執行資源核對來源；Netlify自動HTML註解與pretty URL重寫另做語義正規化。
- 使用實際 NetworkManager / PeerJS 強制 relay，UDP與TCP都雙向傳輸成功、兩端candidateType=relay。使用隔離房間與測試身分，沒有讀寫玩家資料，不代表真人原失敗網路或實機測試完成。
- 正式Firebase驗證憑證Function要求登入、限定來源、no-store並限流。臨時測試頁／Function已移除；TURN固定帳密只在原遊戲Netlify production secret，不存於啟動器或下載包。
- 隔離遊戲來源241項、原工作區244項、啟動器35項測試通過。runtime維持0.1.6，未重打安裝程式或改官網下載。
- Android304 / 2.8.25簽名包已驗證六個插件與DEX、233執行資源及原上傳憑證。已上傳原封閉測試並確認送審，總覽顯示審查中的變更；尚未觀察Google核准。
- 證據位於 neoncard-main/artifacts/publication-2.8.25.json 與相關驗證報告。玩家雙方須更新2.8.25再複測原網路。
