# Windows 遊戲 EXE

目前公開遊戲為 **2.10.0**、啟動器為 **0.2.2**；遊戲更新內容與正式下載驗證見[2.10.0發布紀錄](game-feed-2.10.0.md)。以下2.9.0建置與驗證內容為最初EXE架構的歷史紀錄，重新建置時請明確指定本次固定來源與版號。

啟動器 0.2.0 支援下載並啟動霓虹牌 NeonCard.exe；Windows 遊戲版號為 2.9.0。這是桌面安裝與啟動架構的大更新，網站／Android 保持 2.8.29，不同步 www 或 Android。遊戲內容取自乾淨的 artifacts/release-2.8.29/source，不帶入工作區未驗收草稿。

## 本機試玩

在 StudioLauncher 根目錄執行：

```powershell
npm start -- --game-feed artifacts/game-exe/feed
```

這會開啟獨立開發資料夾的啟動器與僅供本機的下載服務，下載的是真正 2.9.0 EXE 包。從啟動器登入、安裝，再按開始遊戲；完整漫畫片頭後進遊戲。開發模式不安裝啟動器自身更新，不讀取正式啟動器的玩家資料。關閉啟動器後下載服務結束。不要單獨雙擊 NeonCard.exe，遊戲需要啟動器的一次性登入交接；EXE 也必須與 DLL／resources 等完整套件一起保留。

正式0.2.0啟動器讀取已部署的 catalog-v2.json，下載2.9.0 EXE。原 catalog.json 保留2.8.29，供尚未更新的舊啟動器使用。GitHub自身更新與官網下載皆已發布，完整證據見 publication-0.2.0.md。

## 完整性與修復

每次新啟動先驗證 Ed25519 發行簽章及所有不可變檔案的 SHA-256／大小，包括 EXE、app.asar、DLL 與其他 runtime。拒絕額外檔案、符號連結／junction、被改過的版本／入口及偽造發行清單。本機 receipt 的未簽章 files 欄位不能授權變更。未通過時停在「請先修復遊戲檔案」，不輸出登入資訊、不產生遊戲程序；按修復後進入下載頁。

修復使用清單內檔案建立新的乾淨目錄，驗證成功才切換；不把舊目錄的未知檔案複製回去。遊戲正在執行時不能修復／解除安裝；背景新版下載維持關閉遊戲後切換。使用者資料不放在不可變目錄，修復不刪除雲端進度或另外保存的本機設定／書籤。

私鑰位於忽略的 artifacts/signing/game-private.pem，必須另外安全備份，不進 Git、catalog 或安裝包。config/game-package-public.pem 只是驗證用公開金鑰，必須隨啟動器封裝。私鑰遺失或換金鑰需規劃啟動器更新，不能自動信任下載站帶來的新公鑰。Ed25519 套件簽章不等於 Windows Authenticode 簽章；目前未設定程式碼簽章憑證。

EXE 使用 ASAR 封裝與 Electron 內建 ASAR integrity，並關閉 RunAsNode、Node 環境選項及 CLI inspect。這些保護提高直接改檔門檻，不能代替雲端權威驗證或阻止所有記憶體修改。不要宣稱 EXE 讓玩家絕對不能作弊。

## 帳號與資料

登入資料經只綁定 127.0.0.1 的一次性通道傳遞，驗證隨機權杖、Host、來源及子程序 PID，不放命令列、網址、日誌或啟動 JSON。遊戲使用獨立記憶體 partition，在 Firebase 9.23 compat 初始化前寫入 sessionStorage；關閉後不保留遊戲登入憑證。設定與閱讀書籤以 UID 雜湊命名的本機 JSON 保存，排除 Firebase／token／password 等敏感鍵名，退出時把音量等設定交回啟動器。

## 建置與待發布內容

```powershell
$env:ELECTRON_BUILDER_CACHE=Join-Path (Get-Location) 'artifacts/build-cache'
npm run prepare:game-exe -- --source D:\專案\neoncard-main\artifacts\release-2.8.29\source --version 2.9.0
npm run dist
npm run build:site -- --game-feed artifacts/game-exe/feed
```

artifacts/game-exe/feed 是遊戲實際下載來源；catalog 包含簽章、76 筆檔案清單與完整更新文章。config/windows-game-release.json 是已記錄真實發布日期的重大更新文章，ui/update-art/2.9.0.svg 是本次原創宣傳圖。正式部署完成後才把確定的臺北發布日期加入 release-history.js；不要把建置時間當發布日。手機 2.8.29 不會收到 Windows 專用 2.9.0 的更新圖或推播。

build:site 的 --game-feed 選項保留原始已簽章檔案位元組，且只複製清單白名單。不包含私鑰、指南、來源草稿或玩家資料。正式發布新 catalog 前必須先讓所有新資源可下載，並依既有規範保留舊版本資源，避免仍在下載舊版的玩家遇到缺檔。安裝檔／latest.yml／blockmap 必須來自同一次建置。

## 本輪驗證

- 啟動器自動測試 52 項；遊戲限定 tests/*.test.js 的 367 項通過。根目錄 npm test 的自動探索會誤納 artifacts 快照及需 Firebase emulator 的 tools 測試；未啟動 emulator，不將其視為本輪通過。
- 真正封裝的隔離 EXE 以實際 Firebase compat SDK 測試兩次：帳號還原、renderer 沙箱、音訊 Range、設定交回、書籤保留及登入資料不落盤。
- 完整 76 檔／約 480 MB 的 EXE 包經本機 HTTP 真下載，修改 app.asar、刪除 EXE、加入 DLL、改 receipt hash 後均被偵測；修復後換用乾淨目錄且全數重新通過。
- 真正 main.cjs 的 launch IPC 回歸：受損、缺檔及偽造簽章時，不匯出登入資訊、不產生遊戲程序。
- 4175 內建瀏覽器在 1280／1000px 檢查攔截、返回仍要求修復、修復進下載頁、完成狀態及驗證時按鈕停用；無水平溢出。

隔離 SDK 測試不等於已用正式 Google 帳號通過遊戲雲端進度與真人對戰。本輪沒有操作玩家帳號、上線部署、上傳 Play、建立 GitHub Release 或推送。

原生隔離測試可在啟動器倉庫以 npm run test:game-exe 重跑；需要既有發行私鑰與建置工具快取，會建立只含假帳號的測試 EXE，不操作正式玩家資料。測試也檢查第二次執行確實還原書籤與本機執行次數，並掃描隔離資料夾確認測試登入 token 沒有寫入檔案。

初輪交付核對（下載頁重排前的安裝檔）：遊戲封裝262個來源、啟動器31個來源與3個登入runtime均逐位元組一致；兩個EXE保護開關及latest.yml SHA-512通過，安裝檔103,080,912 bytes。兩個EXE的Windows Authenticode狀態皆為NotSigned。機器可讀證據見artifacts/exe-delivery-verification.json及artifacts/game-exe/下的測試報告。

可雙擊本機 artifacts/Test-NeonCard-EXE.cmd 開啟完整真實下載試玩環境；這個腳本依賴本機 checkout 與已建置 feed，不能當成玩家正式安裝程式散布。

2026-12-18 下載頁依 Steam 截圖重排後，本機 0.2.0 安裝檔已再次建置，103082963 bytes；最新大小及雜湊以 artifacts/exe-delivery-verification.json 與 downloads-redesign-verification.json 為準。新版仍未發布，遊戲 2.9.0 套件位元組與既有簽章不變。

後續狀態更新：0.2.0已正式發布；上方「本機／尚未發布」驗證段落為先前建置歷史。最終安裝檔、來源、發布URL與驗證以[正式發布紀錄](publication-0.2.0.md)為準。
