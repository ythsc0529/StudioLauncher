# 霓虹牌遊戲內容2.8.27

來源提交：a8d6fe205bdbd1234d06683b47d2f90710dcc67a，基於正式2.8.26，保留既有角色、動畫、登入與TURN。新增每日一次賭場、十二道具及永久獎勵交易。

下載包243檔、117085811 bytes；部署計畫2986檔，保留2742個原檔（僅替換catalog），已發布production/ready 6b1e8553bb497111518b06b2，243個新版檔案已由草稿站逐檔下載驗證。啟動器runtime維持0.1.6，未重打安裝程式或改官網下載。35項啟動器測試通過；真正loadCatalog／InstallManager已從正式站完整下載、啟用並逐檔verify，243檔損壞0，使用隔離資料。

網站production/ready 6b1e853aa96761a0a509d200。正式網站237個舊檔完整保留，僅index／sw／version更新，25個執行資源下載及8個私密路徑404通過。來源／公開候選檔523份已比對不含私鑰；Firestore既有預設拒絕規則未更動。實際InstallManager驗證及Android送審結果另記遊戲來源忽略的artifacts/release-2.8.27。私鑰不進Git或feed。
