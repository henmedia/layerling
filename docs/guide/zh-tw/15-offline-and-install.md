---
title: 安裝為應用程式、離線使用與自架
summary: 像一般程式一樣啟動 layerling，即使沒有網路也行，以及在自己電腦上執行它的方法。
---

## 安裝為應用程式

layerling 可以像一般程式一樣安裝。安裝後它會有自己的圖示和視窗，沒有網址列。第一次造訪之後，即使**沒有網路**也能啟動。你的設計留在自己的電腦上。值得安裝：應用程式啟動更快，因為不必每次都重新載入；沒有網路也能用，還能減輕伺服器的負擔。你什麼都不會失去，layerling 仍會在新版本推出時通知你。 這也能保護你的設計：Mac、iPhone 和 iPad 上的 Safari 會清除七天未造訪的網站所儲存的資料，但不會清除已安裝 App 的資料。

第一次使用時，layerling 會在背景儲存離線副本（約 100 MB）。儲存完成後，右下角的卡片會顯示 {{ui:offlineReady.title}}。第一次中斷網路前請等它出現。介面語言中，離線副本包含英文和你在這裡使用的語言；其他語言只要在連線時選擇一次，之後離線也能使用。

如果你的瀏覽器支援，起始頁上會出現帶有 {{ui:installHint.install}} 的提示。否則：

- **Chrome 與 Edge：** 點擊網址列右側的安裝圖示，或在瀏覽器選單中選擇「安裝為應用程式」。
- **Mac 上的 Safari：** 「檔案」選單，然後「加入 Dock」。
- **iPhone 與 iPad 上的 Safari：** 分享圖示，然後「加入主畫面」。
- **Firefox：** 在 Windows 上，自版本 143 起，點擊網址列右側的「將分頁新增到工作列」圖示；隱私視窗中沒有此圖示。你的設計保持不變。在其他系統上，layerling 仍可在分頁中離線啟動。

起始頁上的提示可以用 {{ui:installHint.dismiss}} 關閉。在 Chrome 或 Edge 中第二次啟動已安裝的應用程式時，會把已開啟的視窗帶到最前面，而不是再開一個。

在電腦上，Chrome 或 Edge 中安裝的 layerling 也會註冊為 `.lyl` 檔案的程式：在檔案管理員中雙擊設計，就會在 layerling 中開啟，而 [[Ctrl]]+[[S]] 會存回該檔案。對 `.stl` 和 `.3mf` 檔案也是如此，它們會像起始頁的 {{ui:dashboard.importGeometry}} 一樣作為新設計開啟。要將 layerling 設為它們的預設程式，請在「開啟檔案」中選擇它並讓系統一律使用。在 Android 上這行不通，那裡的瀏覽器不為已安裝的網頁應用程式提供檔案關聯；請在起始頁用 {{ui:dashboard.importGeometry}} 開啟設計。

## 更新

有新版本時，layerling 會在起始頁顯示。透過 {{ui:dashboard.updateBannerLink}} 可以閱讀變更內容。版本號碼在右下角。在 layerling.com 上，重新載入頁面後就是新版本。執行在你自己電腦上的副本則會改為顯示 {{ui:dashboard.updateBannerLocalLink}}：關閉「layerling server」視窗，再透過「Start layerling」重新啟動 layerling，它就會自動取得更新。

在 layerling.com 和其他網頁伺服器上，已開啟的頁面會自行察覺更新。它會不時向伺服器詢問版本，當你回到該分頁時也會，而如果它需要的某個程式檔案消失了，就立刻詢問。若期間安裝了新東西，右下角的卡片會說明並列出新內容。{{ui:newVersion.reload}} 會先把目前開啟的設計寫入瀏覽器，然後重新載入頁面；設計會以你離開時的模樣回來。{{ui:newVersion.later}} 會把卡片延後 15 分鐘。請儘快重新載入：停留在舊版本的頁面可能會載入新版本中不相容的部分。這種情況已經發生時也會出現同一張卡片：CAD 工作執行緒只在第一次需要時載入，它們會說明自己來自哪個建置；如果不是頁面本身的建置——更新之後，或使用了舊版本的儲存副本——卡片會要求重新載入，以免兩者互相誤解。

layerling 同時在好幾個分頁開啟時，它們會互相留意：如果另一個分頁已經在執行較新的版本，舊分頁底部會有提示，請你重新載入它。而如果同一個設計在兩個分頁中開啟，兩邊都會警告你，因為它們會自動儲存，會互相覆蓋。如果已經有一個分頁開著，你又在另一個分頁開啟 layerling，新分頁會建議在舊分頁中繼續，並提議關閉自己。如果你刻意要兩個分頁，比如並排放兩個設計，就在那裡點擊 {{ui:tabs.keepHere}}。本指南也會開在獨立的分頁中：當 layerling 就在旁邊開著時，它右上角的按鈕會顯示「返回編輯器」，點擊會關閉指南，而不是再開一次編輯器。

## 語言與外觀

在右上角從語言清單中選擇語言。旁邊的配色方案提供 {{ui:theme.short.system}}（跟隨作業系統）、{{ui:theme.short.light}}、{{ui:theme.short.silver}}、{{ui:theme.short.dark}} 與 {{ui:theme.short.graphite}}，一種中性的深灰色。

如果只需要幾種語言，清單末尾的{{ui:common.languageChoose}}只保留你勾選的語言；{{ui:common.languageShowAll}}可恢復全部。

## 自行執行

layerling 是自由軟體（AGPL-3.0），可以執行在自己的電腦或伺服器上，例如工作坊、社團或學校。有幾種方式，說明見 [GitHub 上的 README](https://github.com/henmedia/layerling/blob/main/README.zh-tw.md#快速上手)：

- **Windows 快速開始：** 在 PowerShell 中輸入一行命令就能安裝全部內容，並在桌面放一個捷徑。當 layerling 已經在執行時，再次雙擊不會啟動第二個伺服器，只會開啟頁面。
- **Docker：** 適合 NAS 裝置和家用伺服器，不必安裝 Node.js。每個版本都以現成映像 `henmedia/layerling` 發布在 Docker Hub（也有 `ghcr.io/henmedia/layerling`），支援 amd64 與 arm64；`docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` 就能啟動，在 NAS 上則在容器管理員的映像倉庫中搜尋。磁碟區 `layerling-thumbnails` 能讓起始頁的預覽圖片在更新後保留下來；沒有它，每次重新建立容器後預覽圖片都會不見，直到你開啟該設計。
- **靜態匯出：** 結果是一般的檔案，任何網頁伺服器都能提供。它們要放在網址的根目錄（`https://layerling.example.com/` 或 `http://192.168.0.5:8080/`），不能放在子資料夾，也不能直接從磁碟開啟；步驟見 README。若 `index.html` 旁邊有可寫的 `store` 資料夾，且伺服器裝有 PHP，它也會成為設計的共用儲存空間。

AI 助理用的 MCP 橋接只存在於開發伺服器，或你自行架設並開啟它的副本，見[用 AI 建構](chapter:ai-with-mcp)。

## 在學校與課堂中使用 layerling

layerling 不需要帳號，也不必註冊，班級可以直接在瀏覽器或已安裝的離線應用程式中馬上開始上課。內建班級代碼、學生登入或教學完成清單並非 layerling 的設計目標，但它的設定與伺服器選項足以涵蓋常見的教室環境：

- **熟悉的操作與精簡的工具列：** {{ui:workspace.classicLook}} 會設定與 Tinkercad 相同的白色工作平面、公釐格線、邊線與頂部打光，而 {{ui:workspace.selectBeforeMoving}} 則能避免誤拖曳。針對低年級班級，{{ui:workspace.simpleMode}}（以 `?mode=simple` 結尾的連結，或在伺服器上設定 `LAYERLING_SIMPLE_MODE=always`）會將功能區與形狀庫精簡為核心工具、放大按鈕，並移除起始頁上的外部連結。在自行架設的伺服器上，`LAYERLING_EDITOR_PROFILE` 還能依班級自訂功能區中的個別工具與預設值。
- **起始設計與課程說明：** `.lyl` 檔案不僅包含 3D 實體及其歷史記錄，還能攜帶釘選在工作平面或零件上的[備註](chapter:measuring-and-notes)，以及[{{ui:editor.attachments}}](chapter:files-and-saving)（`.md`、`.txt`、圖片或 PDF 格式的學習單）。你可以將完成一半的起始 `.lyl` 檔案發給學生開啟，或放進共用伺服器資料夾，讓學生選擇 {{ui:dashboard.openCopy}}，這樣每個人都在自己的副本中操作而不會改動範本。
- **校園網路或伺服器上的集中儲存：** 在瀏覽器儲存空間會重設或學生經常換座位的電腦教室公用電腦上，搭配 `LAYERLING_SHARED_PROJECTS_DIR` 與 `LAYERLING_NEW_DESIGNS_ON_SERVER=always` 執行 layerling（見 [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)），讓 {{ui:dashboard.newOnServer}} 保持鎖定開啟，使每個設計都以 `.lyl` 檔案儲存在伺服器上。
- **每位學生獨立資料夾與教師檢視：** 在受信任的教室區域網路中，共用伺服器資料夾下依班級或學生建立子資料夾後，有人需要協助時，教師就能直接從起始頁開啟任何設計。若希望學生登入後只看到自己的檔案，可在 layerling 前方架設具身分驗證的反向代理（HTTP Basic Auth 或學校單一登入 SSO，例如 Authelia、oauth2-proxy 或 Cloudflare Access）並設定 `LAYERLING_USER_HEADER`：每位學生都會擁有獨立隔離的 `.users/<user>/` 資料夾，而教師則可從伺服器目錄檢視、複製檔案進去或開啟任何 `.users/<user>/*.lyl` 檔案。
- **教師存取：** 在 `LAYERLING_TEACHERS` 中填入教師的登入名稱，以逗號分隔（例如 `LAYERLING_TEACHERS=teacher@school.org`）。之後他們的伺服器分頁會顯示一個 {{ui:shared.studentsFolder}} 資料夾，裡面是所有學生的資料夾，唯讀：開啟學生的設計會在教師自己的資料夾中建立副本，學生的檔案保持不變。
- **現成的班級工具：** [classling](https://github.com/ProggroP/classling) 是一個獨立專案（AGPL-3.0），不屬於 layerling，我們也沒有測試過。教師用代碼建立班級，學生用班級代碼和暱稱登入，不需要電子郵件，教師可以分發起始設計並查看所有人的作品。它執行在一般 PHP 主機上，位於未修改的 layerling 匯出之前，並使用 `LAYERLING_USER_HEADER` 和 `LAYERLING_TEACHERS`。

## 說明與回饋

- 在編輯器中，{{ui:editor.group.help}} 區域有 {{ui:editor.guide}}，包含最重要的操作與[鍵盤快速鍵](chapter:shortcuts)起始頁。快速指南的每一節都有一個問號，會帶你到這裡對應的章節。快速指南頂端的 {{ui:guide.fullGuide}} 會開啟本指南；命令搜尋（[[Ctrl]]+[[K]]）也能找到它。

![編輯器中的快速指南。頂部列出他人的影片，每一節都有一個問號。](shot:quick-guide)

- 問題、願望與錯誤回報都歡迎到[論壇](https://forum.drucktipps3d.de/forum/board/127-layerling/)與 [GitHub](https://github.com/henmedia/layerling/discussions) 提出。
- 哪個版本改了什麼，見版本說明，位於起始頁與編輯器的底部。
