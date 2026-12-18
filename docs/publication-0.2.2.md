# 啟動器0.2.2：修正ASAR下載完成後中斷

玩家回報下載完成後反覆顯示下載中斷，錯誤為 staging/2.9.0/resources/app.asar ENOENT。在真正Electron、有效ASAR及封裝內下載器模組下重現相同錯誤：Electron將app.asar當成虛擬目錄，copyFile在最後搬移步驟失敗。之前以一般Node執行的完整下載驗證沒有涵蓋這個Electron差異。

遊戲套件下載、搬移、雜湊及簽章驗證使用original-fs存取真實檔案；啟動器自身的封裝公鑰仍使用正常ASAR讀取。沒有全域關閉ASAR、略過簽章或降低檔案驗證。更新啟動器後再下載／重試，會沿用通過大小與SHA-256檢查的既有staging檔，不必先刪除遊戲目錄。保留1920×1080與16:9布局，遊戲維持2.9.0，未重建遊戲或變更玩家資料。

GitHub [v0.2.2](https://github.com/ythsc0529/StudioLauncher/releases/tag/v0.2.2) 於臺北2026-12-19 00:56:24公開，來源63c01f17ab53cf76b0769ab330213a2b513ce68e。草稿EXE、blockmap及latest.yml均完整下載逐位元組核對。安裝檔103084716bytes，SHA-256 8f2536323b5c6059d6deb2e0536324a3d298730cbb07f58b675371f5738ce074，Windows Authenticode為NotSigned；34個啟動器來源、3個runtime、保護開關及latest.yml SHA-512一致，無私密材料。

60項啟動器測試、3項官網測試、建置、語法及diff通過。新增真正Electron回歸涵蓋封裝內模組、有效ASAR、HTTP首次下載／續傳、搬移、簽章驗證、額外檔案及竄改攔截、乾淨修復與staging重用。另在真正Electron從正式來源全新下載76檔／480092474bytes，安裝ready、全檔簽章驗證、修改ASAR／刪EXE／加DLL攔截與修復全部通過；原設定書籤測試資料保留。這是隔離資料測試，沒有操作正式玩家帳號或進度。

真正Electron updater從正式GitHub下載0.2.1→0.2.2，完整位元組一致，必要更新阻擋及靜默安裝／重開派送通過，0.2.2判定current。實際安裝被測試攔截，未覆寫使用者現有安裝。

官網 [下載入口](https://neoncardweb.netlify.app/#download) 於臺北2026-12-19 00:57:11正式更新，production/ready 6b2565e63b3cf1c769090390，官網應用提交bad1b85。草稿及正式完整安裝檔大小／SHA-256／attachment與私密路徑404通過；原23檔保留22檔，只替換首頁並新增安裝檔，舊版下載保留，現24檔。4175內建瀏覽器1280桌面與390手機下載資訊及正式版本連結確認正常。未變更遊戲feed、Web或Android。

後續凡修改遊戲ASAR的下載、安裝或完整性檢查，都必須通過此真正Electron回歸；不能只用Node或無效ASAR假資料宣稱桌面安裝正常。機器證據保存在遊戲倉庫忽略的artifacts/release-launcher-0.2.2，沒有提交或部署到公開下載。
