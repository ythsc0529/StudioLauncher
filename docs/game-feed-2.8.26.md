# 霓虹牌遊戲內容 2.8.26

2026-12-12 發布創房與加入房間的登入還原等待，以及 TURN 憑證刷新／公鑰服務錯誤處理修復。

- 固定來源：477dbac5274eda5a892160cf5562ee29f6690114（neoncard/main）。
- 網站 production/ready：6b1c3c1fa9d848a9972da8cd；Windows feed production/ready：6b1c3ceaf29704c035aafaa0。
- 新版 231 檔、116928177 bytes；完整白名單 2743 檔，保留 2.8.13–2.8.23、2.8.25 與原登入資源。獨立 TEMP 部署、pretty_urls=false，TLS 驗證維持開啟。
- 客戶端在 Firebase 完成還原後才取得 TURN；401 強制刷新並重試一次。真正撤銷登入仍阻擋，後端公鑰服務故障回 503，既有中繼／直連架構保留。
- 隔離正式來源 249 項測試通過，手機／桌面沿用本輪 4175 內建瀏覽器隔離驗證。Android 305／2.8.26 的簽名、六個插件／DEX 與 233 個資源一致性已驗證；Play 狀態見遊戲本機 publication-2.8.26.json。
- runtime 維持 0.1.6，未重打啟動器安裝程式或改官網下載。沒有操作玩家資料或宣稱實機／真人雙端驗證。
- 完整正式下載／verify 與後續發布狀態記錄於 neoncard-main 的 artifacts/relay-auth-fix/online-verification-2.8.26.json、publication-2.8.26.json。
