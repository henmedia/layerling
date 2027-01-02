---
title: 常見問題
summary: 針對大家最常問的問題提供簡短回答，涵蓋儲存、大型模型、圓角、AI 與列印，每個回答都指向完整說明。
contents: questions
---

每個回答都很簡短，結尾指出本指南中完整說明它的地方。頂端的搜尋框可以用問題裡的任何一個詞找到它。

## 儲存與備份

### 我的設計存放在哪裡？有雲端嗎？

存放在你自己電腦的瀏覽器裡。沒有帳號，也沒有雲端，不會上傳任何東西；每項變更都會自動儲存。在自己的伺服器上執行 layerling 的人，還可以把設計存放在伺服器上的共用資料夾裡。

更多：[設計存放在哪裡](chapter:files-and-saving#where-your-designs-live)

### 我的設計不見了。怎麼回事？

設計只存在於一台電腦上的一個瀏覽器裡。如果瀏覽器中該頁面的資料被清除，設計就沒了；在另一個瀏覽器或另一台電腦上也看不到它們。如果 Chrome 設定為關閉時刪除網站資料，那麼每次關閉所有視窗時（包括已安裝的應用程式）都會這樣；可以在 `chrome://settings/content/siteData` 中關閉該設定。此時主題和其他設定也會恢復為預設值。Mac、iPhone 和 iPad 上的 Safari 會在七天沒有造訪頁面後刪除它的資料，除非 layerling 已安裝為應用程式。如果你有備份，起始頁上的 {{ui:dashboard.restoreBackup}} 可以把設計連同資料夾和圖片一起找回來。 如果設計的卡片還在，但內容已經不見了，layerling 不會把它當成空白設計開啟，這樣就不會有空白內容覆蓋儲存；請用 {{ui:dashboard.restoreBackup}} 或 {{ui:backups.title}} 找回。如果有設計遺失了內容，{{ui:dashboard.backupAll}} 會在備份前列出它們，備份資料夾保持不變，這樣仍包含它們的較早備份不會被覆寫。

更多：[你的設計，你的備份](chapter:files-and-saving#your-designs-your-backup)

### 怎樣備份全部內容，還能自動備份到資料夾？

起始頁上的 {{ui:dashboard.backupAll}} 會把所有設計打包成一個 ZIP 檔案。此外，layerling 會自動保留每個設計的早期版本；在 Chrome 和 Edge 中，它還能把每個版本以 .lyl 檔案寫入你選擇的資料夾。保留在瀏覽器裡的版本會隨瀏覽器資料一起消失，所以它們不能取代 ZIP 或資料夾。

更多：[早期版本](chapter:files-and-saving#earlier-versions)

### 為什麼瀏覽器提示我的備份資料夾包含系統檔案？

這則訊息來自瀏覽器，而不是 layerling，也不代表你的檔案有問題。無論裡面有什麼內容，Chrome 與 Edge 都不會向任何網頁直接開放「下載」、「文件」和「桌面」資料夾本身。請在其中建立一個資料夾，例如在「下載」中建立「layerling backups」，然後在 {{ui:backups.folder}} 下選擇它。放在另一個磁碟或與雲端同步的資料夾更加安全，因為即使磁碟故障也能保存下來。

更多：[早期版本](chapter:files-and-saving#earlier-versions)

### 在 iPhone 或 iPad 上如何把備份存到資料夾？

在 iPhone 和 iPad 上，{{ui:dashboard.backupAll}} 會把 ZIP 檔交給分享選單。在那裡選擇「儲存到『檔案』」和一個資料夾，例如 iPad 上或 iCloud 雲碟中。如果打包時間較長，需要點一下訊息中的 {{ui:status.backupShareNow}} 才會打開選單，因為 Safari 要求一次新的點按。如果沒有儲存就關閉了選單，訊息會提供 {{ui:status.saveAsDownload}}。作為下載時，Safari 會問是否「在 layerling.com 上」下載該檔案，意思是從 layerling.com 下載。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 在 iPad 上，layerling 裡看不到 Dropbox 的檔案，怎麼辦？

layerling 只能看到「檔案」App 顯示的內容，因為 iPad 上的檔案視窗是系統的視窗。如果 Dropbox App 裡有，而「檔案」裡缺少資料夾或檔案，請在 iPad 上開啟 Dropbox，進入 Account → Settings → Files，選擇「Convert all to classic integration」。然後開啟「檔案」，再看一次 Dropbox。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 備份 ZIP 需要保留哪些？

{{ui:dashboard.backupAll}} 產生的每個 ZIP 都包含此瀏覽器當時的全部設計，連同資料夾和你的自訂形狀，所以只用最新的一個就能還原一切。較舊的 ZIP 只在需要找回之後刪除的設計或某個設計的較早狀態時才用得上。保留最近幾個，再每月留一個，就足夠了。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 怎樣把設計帶到另一台電腦或另一個瀏覽器？

在匯出視窗中把它存成 .lyl 檔案，再到另一台電腦的起始頁開啟該檔案。要一次帶走所有設計，在這邊使用 {{ui:dashboard.backupAll}}，在那邊使用 {{ui:dashboard.restoreBackup}}；已經存在的設計不會重複加入。如果備份中有某個現有設計的較新版本，會詢問你：{{ui:backupDiffers.replace}}或{{ui:backupDiffers.copy}}。這樣兩台電腦可以保持一致：在一台上{{ui:dashboard.backupAll}}，在另一台上{{ui:dashboard.restoreBackup}}。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 清除瀏覽器資料會怎樣？

存在該瀏覽器裡的設計會被刪除，layerling 保留在那裡的早期版本也一樣。用 {{ui:dashboard.backupAll}} 產生的 ZIP、你的 .lyl 檔案以及硬碟上的備份資料夾不受影響。請先備份，再清除。

更多：[你的設計，你的備份](chapter:files-and-saving#your-designs-your-backup)

### 我的設定在新設計中沒有保留，怎麼辦？

設定視窗中的變更只作用於目前開啟的設計。要讓每個新設計以及你開啟的每個 STL 或 3MF 檔案都以這些設定開始，請按設定視窗底部的{{ui:workspace.makeDefault}}，按鈕隨後會顯示{{ui:workspace.defaultSaved}}。形狀屬性中的{{ui:inspector.saveDefaults}}只保存該類形狀的尺寸、設定和顏色。.lyl 檔案帶有自己的設定；{{ui:workspace.useMyDefault}}可把你的設定套用到這樣的設計上。在 layerling.com 上，預設值保存在瀏覽器儲存空間中，因此清除瀏覽器資料（包括關閉時自動清除）會將其刪除。

更多：[設定視窗](chapter:view-and-workplane#the-settings-window)

### 如何在其他設計中重複使用零件？

需要放進很多設計裡的零件，請儲存到{{ui:myShapes.title}}：選取它，打開形狀圖庫，按一下{{ui:myShapes.saveSelection}}。之後在任何設計中按一下或拖曳即可放入。如果想讓所選零件成為獨立的設計，以它為起點做新的東西，請使用{{ui:newFromSelection.command}}（或在加號按鈕上按 [[Shift]]/[[Ctrl]]+點擊）；你可以讓目前開啟的設計維持不變、從中移除已複製的零件，或立即開啟新設計。

更多：[自訂形狀](chapter:shapes#custom-shapes), [從所選內容新增設計](chapter:shapes#new-design-from-selection)

### 怎樣回到先前的狀態？

復原會一步一步往回走。歷史記錄檢視用滑桿顯示每一步，不會更動設計，還能從任一步建立新設計。如果想要今天稍早或上週的狀態，可以從早期版本清單把舊版本當成新設計開啟，目前的設計保持原樣。

更多：[回看：歷史記錄檢視](chapter:select-and-arrange#looking-back-the-history-view)和[早期版本](chapter:files-and-saving#earlier-versions)

### STL 和 3MF 能直接存進我的專案資料夾嗎？又怎樣改回下載？

在 Chrome 和 Edge 中，一個設計第一次匯出時會詢問儲存位置，之後的匯出會直接寫入同一個檔案，不再詢問。設計本身（LYL）也是如此，按 [[Ctrl]]+[[S]] 會再次儲存到它的檔案。Firefox 和 Safari 一律下載，不過你可以在瀏覽器設定中讓它每個檔案都詢問儲存位置。如果你希望每次都下載，請在設定中為 STL 和 3MF 開啟 {{ui:workspace.stlAsDownload}}，為設計開啟 {{ui:workspace.lylAsDownload}}。

更多：[匯出](chapter:files-and-saving#exporting) 和 [備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 儲存對話方塊關掉了，卻沒有檔案。為什麼？

對於無法使用的對話方塊，瀏覽器回報的結果和你取消它時一樣；被防毒軟體擋下的檔案同樣寫不進去。這時頂端的訊息會提供 {{ui:status.saveAsDownload}}，它會把檔案放進你的下載項目。要完全略過對話方塊，請在設定中開啟 {{ui:workspace.lylAsDownload}} 和 {{ui:workspace.stlAsDownload}}。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

## 安裝與更新

### 有可以下載的應用程式嗎？

layerling 是從瀏覽器安裝的：安裝後它有自己的圖示和視窗，沒有網路也能啟動。沒有需要下載的安裝程式，也不會有適用於 Windows、macOS、iOS、iPadOS、Linux 或其他任何系統的安裝程式：瀏覽器版本已經幾乎能在所有平台上執行，為每個系統製作的版本每次更新都要重新建置，還要花錢，而且 Apple 裝置的應用程式只能在 Apple 裝置上建置。這樣的版本在效能、安全或其他方面都不會帶來任何好處，反而恰恰相反：它們只會帶來額外的負擔，因為每個版本都得自帶一個網頁伺服器。正版只在 layerling.com。**不要從任何其他網站下載或執行任何系統的「layerling」安裝程式：** 它並非來自 layerling，可能含有惡意軟體。為了安全，請一律只從 layerling.com 取得 layerling。如果要執行自己的副本，有 Windows 快速上手、Mac 快速上手和 Docker 映像。

更多：[安裝為應用程式](chapter:offline-and-install#installing-as-an-app)和[自行執行](chapter:offline-and-install#running-it-yourself)

### layerling 沒有網路能用嗎？

可以。第一次造訪之後，沒有網路也能啟動，最好安裝為應用程式——離線副本在背景儲存完畢後，CAD 核心也會保留在你的電腦上。只有日文與中文字元集以及指南中的圖片會依需求下載。介面語言中，離線副本包含英文和你在這裡使用的語言；其他語言只要在連線時選擇一次，之後離線也能使用。

更多：[安裝為應用程式](chapter:offline-and-install#installing-as-an-app)

### 怎樣取得更新？

更新會自動送到。開著的頁面會察覺新版本，並顯示一張列出新內容的卡片；{{ui:newVersion.reload}} 會先儲存目前開啟的設計，再載入新版本。起始頁也會顯示有較新的版本。

更多：[更新](chapter:offline-and-install#updates)

### 如何在自己的電腦或伺服器上執行 layerling？

layerling 提供適用於 Windows 與 Mac 的一行快速啟動、現成的 Docker 映像（Docker Hub 的 `henmedia/layerling` 與 `ghcr.io/henmedia/layerling`，支援 amd64 與 arm64），以及適用於任何網頁伺服器的靜態匯出。靜態匯出必須部署在網址根路徑下（不可放在子資料夾，也不可直接從磁碟開啟）；搭配可寫入的 `store` 資料夾與 PHP 亦可提供共享專案儲存空間。在 Docker 或 Node 中設定 `LAYERLING_SHARED_PROJECTS_DIR` 可啟用伺服器共享儲存，本機複本同時提供給 AI 工具使用的 MCP 橋接。

更多：[自行執行](chapter:offline-and-install#running-it-yourself)

### 我自己的副本因「JavaScript heap out of memory」而停止。怎麼辦？

您電腦上的小型伺服器在準備 layerling 時記憶體不足。這曾發生在記憶體約 8 GB 的電腦上；新版本需要的記憶體少得多。請關閉「layerling server」視窗，然後用捷徑「Start layerling」啟動 layerling：它會先取得更新。如果您是以 ZIP 檔案下載 layerling，請下載最新的檔案。在您的副本恢復運作之前，可以使用 layerling.com，它不需要在您的電腦上執行伺服器。您自己副本中的設計不會出現在那裡，因為瀏覽器會依網址分別保存；它們並沒有遺失。

更多：[自行執行](chapter:offline-and-install#running-it-yourself)

### 支援哪些瀏覽器和平板電腦？

電腦、平板電腦或手機上的 Chrome、Edge、Firefox 和 Safari；3D 檢視需要 WebGL。有幾件事只有 Chrome 和 Edge 做得到：寫入你自己的檔案和資料夾、備份資料夾，以及雙擊開啟 .lyl 檔案。在平板電腦上，手指的作用等同滑鼠左鍵。 Brave 也可以寫入你自己的檔案和備份資料夾：開啟 `brave://flags`，把 **File System Access API** 設為 Enabled，然後重新啟動 Brave；它在 Brave 中預設是關閉的。在平板上長按可開啟右鍵選單與 {{ui:contextMenu.selectMultiple}}，雙指可縮放與平移視角，檢視列中的 {{ui:camera.touchRotate}} 與觸控控制點按鈕可避免誤移動；Apple Pencil 或 S Pen 比手指更精準。在 iPad 或 iPhone 上，請透過分享 →「加入主畫面」安裝 layerling，以免 Safari 的七天清除規則刪除你的設計。

更多：[手指與觸控筆](chapter:tablet-and-touch#fingers-and-a-stylus)

### 為什麼我的檢視列排成兩欄？

因為 3D 檢視的高度放不下一欄；排成兩欄後，沒有按鈕會落到下緣之外。控制項越大（{{ui:workspace.toolbarSize}}）需要的高度越多：排成一欄時，中型控制項需要約 1030 px 高的瀏覽器視窗，大型控制項約 1430 px。開啟 {{ui:workspace.measureBar}} 後，檢視列少三個按鈕，中型從約 920 px、大型從約 1270 px 起就維持一欄。

更多：[檢視列](chapter:view-and-workplane#the-view-bar)

### 我的 3D 滑鼠無法辨識，或轉動方向相反，怎麼辦？

在 Chrome 或 Edge 中開啟設定，在 {{ui:workspace.controls}} 下點擊 {{ui:workspace.spaceMouseConnect}} 並選擇裝置；只需做一次。有些 3D 滑鼠瀏覽器也會當作遊戲控制器找到：這時只要一動球帽，layerling 就會使用它，不必按該按鈕。方向相反時，在按鈕下方勾選；兩種方式的勾選分開儲存。滑鼠上的額外按鍵不會被使用。在 Firefox 和 Safari 中，或使用 3Dconnexion 的驅動程式 3DxWare 時，請改為勾選 {{ui:workspace.spaceMouse3dx}}：這樣 3DxWare 會在所有瀏覽器中移動視圖，滑鼠按鍵也可以執行在 3DxWare 設定中指定的 layerling 命令。視圖始終保持水平，因此左右傾斜球帽不會移動視圖。

更多：[移動檢視](chapter:view-and-workplane#moving-around)

### 移動檢視時設計被關閉並出現起始頁，為什麼？

帶可傾斜滾輪的滑鼠，在滾輪稍微偏向一側按下時，可能會向瀏覽器傳送「上一頁」。按住中鍵時，layerling 會忽略上一頁。如果傾斜滾輪或側鍵仍然讓你離開，請開啟設定，在{{ui:workspace.controls}}中關閉{{ui:workspace.browserBackLeaves}}。

更多：[移動檢視](chapter:view-and-workplane#moving-around)

### 點擊視圖立方體的頂面，整個設計都轉了一圈，為什麼？

頂面總是把檢視轉到列印板正面朝下的方向。如果你之前是從後面或側面看的，設計就會為此轉過來。要讓檢視保持目前的旋轉，請開啟設定，在{{ui:workspace.appearance}}下開啟{{ui:workspace.viewCubeKeepsTurn}}：之後頂面和底面以及 [[5]] 和 [[6]] 鍵會正對下方或上方，並保留旋轉，取整到最近的四分之一圈。

更多： [外觀：檢視](chapter:view-and-workplane#appearance-the-view)

### 點擊視圖立方體的側面後會鎖定檢視，如何自由旋轉？

開啟 {{ui:workspace.viewCubeLocksSideView}} 後（預設關閉），點擊視圖立方體的側面或按 [[1]] 到 [[6]] 鍵會將檢視以平面鎖定在該側面，直到按 [[Esc]]、點擊立方體上的鎖圖示或再次點擊同一側面解除。如果希望轉向後立即自由旋轉，請開啟設定，在 {{ui:workspace.appearance}} 下關閉 {{ui:workspace.viewCubeLocksSideView}}。適用於此瀏覽器中的所有設計。

更多： [外觀：檢視](chapter:view-and-workplane#appearance-the-view)

### 為什麼兩個共面表面會閃爍，或者如何看出兩個面位於同一平面？

開啟設定，在 {{ui:workspace.appearance}} 下找到 {{ui:workspace.flushFaces}}。預設為 {{ui:workspace.flushFacesHatch}}，既可防止共面表面閃爍，又會以平穩的斜向剖面線標示所選實體與所有其他可見實體重疊的平面（超過 20,000 個三角形的非常精細的網格會被略過）。若希望畫面穩定且不顯示任何標記，請選擇 {{ui:workspace.flushFacesCalm}}；選擇 {{ui:workspace.flushFacesFlicker}} 則恢復先前的閃爍效果（因顯示卡與瀏覽器而異）。

更多： [外觀：座標軸箭頭與邊線](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### 尺寸或控制點擋住了我的小零件，要怎麼隱藏？

按 [[Q]] 隱藏尺寸，按 [[Shift+Q]] 隱藏選取項目周圍的控制點；再按一次即可恢復。此時方向鍵與拖曳仍可使用，按住 [[V]] 可暫時顯示全部內容。若要隱藏更多內容（例如格線或參考線），請使用檢視列中的{{ui:detail.title}}。

更多：[細節等級](chapter:view-and-workplane#detail-level)

### 要怎麼用方向鍵把形狀垂直向上或向下移動？

選取形狀後，按 [[Ctrl]]+[[↑]] 或 [[Ctrl]]+[[↓]]（Mac 上為 [[Cmd]]）即可升高或降低它，不受目前檢視影響。在底板上它會筆直向上與向下移動；在你放置的工作平面上，則會沿垂直於該工作平面的方向移動。不按 [[Ctrl]] 時，方向鍵會在工作平面上移動形狀並跟隨檢視：[[↑]] 永遠遠離你。從正上方看（左上角視圖立方體的「頂面」）時，方向鍵正好對應螢幕方向。

更多：[用鍵盤移動](chapter:shapes#moving-with-the-keyboard)

### 我可以把工具面板或選單移到第二個螢幕上嗎？

不行。因為 layerling 在瀏覽器中執行，而不是原生桌面應用程式，瀏覽器不允許將面板拖出瀏覽器視窗放到另一個螢幕上，而且由於彈出視窗與獨立視窗常被濫用，瀏覽器會加以限制，各瀏覽器的處理方式也不盡相同。將互動式選單放到獨立的瀏覽器視窗中，還會導致無法把形狀拖到工作平面上、搶走快速鍵的鍵盤焦點，並帶來各瀏覽器不同的錯誤。雙螢幕使用時，可以點擊檢視列中的 {{ui:camera.secondView}}，在獨立視窗中開啟設計的第二個 3D 檢視；在主視窗內，工具面板也可以自由移動或收合，為工作平面留出空間。

更多：[在獨立視窗中顯示第二檢視](chapter:view-and-workplane#a-second-view-in-its-own-window)

## AI

### 設定 AI 最簡單的方法是什麼？

把網址 `https://github.com/henmedia/layerling` 交給能在你電腦上工作的 AI，請它幫你設定好 layerling 和它的 MCP 伺服器。它需要這類程式：Claude 應用程式的 Code 分頁、Claude Code、Codex、Antigravity 或 Grok Build。針對 Windows 和 Mac，指南裡也有逐步說明。

更多：[新手逐步指南](chapter:ai-with-mcp#step-by-step-for-beginners)

### 為什麼 AI 連不上 layerling.com？

AI 和編輯器之間的橋接只存在於在你自己電腦上執行的 layerling 副本中。在 layerling.com 上它永遠是關閉的，而瀏覽器裡的聊天無法安裝任何東西。所以 AI 需要一個在本機啟動的 layerling，以及一個支援 MCP 的程式。

更多：[設定](chapter:ai-with-mcp#setting-up)

### 安裝好的應用程式算是本機副本嗎？

如果是從 layerling.com 安裝的，就不算：它仍然是在獨立視窗中執行的 layerling.com，即使沒有網路也能啟動。本機副本會在你的電腦上執行一個小型伺服器，AI 透過它以 MCP 與編輯器溝通；網頁應用程式沒有這樣的伺服器。快速安裝完成後，你自己的副本位於 `http://127.0.0.1:3000/`。

更多：[設定](chapter:ai-with-mcp#setting-up)

### 哪種 AI 可以用？要花多少錢？

任何支援 MCP 的程式都可以；指南介紹了 Claude、Codex、Antigravity 和 Grok Build。網頁或手機應用程式裡的聊天無法連上 layerling，因為它無法在你的電腦上啟動任何程式。layerling 本身不收費。AI 收多少錢由它的供應商決定：例如，Claude 應用程式的 Code 分頁屬於 Claude 的付費方案。

更多：[設定](chapter:ai-with-mcp#setting-up)

### Gemini CLI 不能用了，怎麼辦？

自 2026 年 6 月起，Google 不再允許個人帳號使用 Gemini CLI。請改用 Google Antigravity，也就是它的應用程式或命令列工具 `agy`：它會在專案資料夾裡自動找到 layerling 技能，MCP 伺服器則寫入它的全域設定。

更多：[Antigravity](chapter:ai-with-mcp#antigravity)

### 我自己的副本怎麼更新？

如果你用捷徑「Start layerling」啟動它，它每次啟動時都會先取得最新版本，MCP 伺服器也一併更新。如果它是以別的方式啟動的，例如由 AI 用 `npm run dev` 啟動，它就維持原樣：之後改用捷徑啟動，或請 AI 更新 layerling（`git pull` 和 `npm install`）並重新啟動。之後也請重新啟動 AI 用戶端，讓它看到新工具。 如果 layerling 仍在執行，捷徑只會再次開啟它：請先關閉「layerling server」視窗。捷徑開啟的視窗會說明是否已更新，或為何跳過了更新，例如因為資料夾中的檔案被改動過。若想保持目前版本、不再更新，請在 layerling 資料夾中新增一個名為 no-update.txt 的空檔案；刪除它即可恢復更新。 你不需要版本說明裡的 zip 檔。

更多：[設定](chapter:ai-with-mcp#setting-up)

### 哪些資料會傳給 AI 供應商？

AI 讀取的內容：目前開啟的設計中的實體，以及它拍下的檢視圖片。這些會像你在 AI 程式裡輸入的其他內容一樣，傳給該程式的供應商。橋接本身在你的電腦上執行，沒有使用 AI 時，不會有任何東西離開你的電腦。

更多：[AI 能做什麼](chapter:ai-with-mcp#what-the-ai-can-do)

## 記憶體、速度與歷史記錄

### 為什麼 layerling 處理我的 STL 時變慢？

STL 是由三角形組成的網格，非常大的網格會讓編輯器變慢、佔用大量記憶體，儲存也會變慢。匯入後，如果單一網格達到 400,000 個三角形，或整個設計達到 100 萬個，layerling 會告訴你。請先簡化網格、只匯入需要的零件，或用 layerling 自己的形狀來做出這個零件。

更多：[大型網格](chapter:files-and-saving#large-meshes)

### 為什麼表面紋理計算很慢，或會讓設計變卡？

{{ui:inspector.surfaceTexture}} 會將實體細分為密集的三角網格（最多 600,000 個三角形），且每一步復原紀錄都會在記憶體中保留一份網格複本。請用 {{ui:inspector.surfaceFacesPick}} 只在可見面上套用紋理（其餘面保持較少三角形），適度調大 {{ui:inspector.surfaceSpacing}} 或降低 {{ui:inspector.surfaceDetail}}，並在切割與導圓完成後最後套用紋理。若要保持 3D 檢視流暢，請在設定中開啟 {{ui:workspace.fastMode}}。

更多：[表面紋理](chapter:shapes#a-surface-texture)

### 為什麼我的歷史記錄少了一些步驟？

有兩件事會讓它變短。設定 {{ui:workspace.savedHistory}} 在你沒有更改時，每個設計保留 100 步，更早的步驟會被捨棄。另外，當設計太大、無法連同完整歷史記錄一起儲存時，layerling 會只帶一半的步驟儲存，還不行就再減半，並告訴你。設計本身一定完整儲存。

更多：[儲存的歷史記錄](chapter:view-and-workplane#saved-history)

### 瀏覽器的儲存空間滿了怎麼辦？

不要關閉或重新載入分頁：你最新的變更只存在那裡。先用匯出為 .lyl 的方式留一份副本。編輯器中的紅色提示為此提供了按鈕 {{ui:notice.designNotSavedSaveCopy}}：它會下載設計目前的樣子，不含歷史記錄，即使儲存空間已滿也能使用。接著騰出空間：在歷史記錄檢視中刪除步驟、移除不再需要的設計，或先備份再刪除它們。

更多：[你的設計，你的備份](chapter:files-and-saving#your-designs-your-backup)

### 儲存空間幾乎是空的，設計卻存不了，怎麼辦？

瀏覽器常常設定為關閉時刪除網站資料：即使它回報還有大量可用空間，也只會給 layerling.com 大約 300 MB，用滿後就會拒絕儲存，而且在關閉所有視窗時還可能把你的設計一起刪掉。先保住你的設計：目前這個用匯出為 .lyl 的方式，其他的用開始頁上的 {{ui:dashboard.backupAll}}。接著允許網站在你的裝置上儲存資料（Chrome 中在 `chrome://settings/content/siteData`；已安裝的應用程式也包含在內）。只有在不是這個原因時，才在瀏覽器設定中刪除 layerling.com 的網站資料（Chrome 中在 `chrome://settings/content/all`），重新開啟 layerling，再用 {{ui:dashboard.restoreBackup}} 把一切找回來。如果訊息再次出現，請檢查磁碟上還剩多少可用空間。 紅色提示可用右上角的箭頭收合成一條小窄帶，並可拖曳標題列移動。

更多：[你的設計，你的備份](chapter:files-and-saving#your-designs-your-backup)

### 一個設計最大能有多大？

沒有統一的數字，取決於設計存放在哪裡。在瀏覽器中，上限由瀏覽器決定，而不是 layerling：Chrome 和 Edge 允許一個網站使用最多 60 % 的磁碟空間，通常所有設計加起來有好幾個 GB。單一設計（.lyl 或整體儲存）壓縮後最大 512 MB，解壓後最大 1 GB，單一匯入網格最多約 330 萬個三角形。在自己的伺服器上使用伺服器儲存時，每個設計同樣為 512 MB。設計變大的主要原因通常是歷史紀錄，因為每一步都保留自己的網格。視窗底部中間的小條顯示設計離這個上限還有多遠：它從綠色經黃色、橘色填到紅色，指向它會顯示歷史記錄的大小和瀏覽器儲存空間的佔用情況，點擊則開啟帶大小的歷史步驟列表。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### 我的設計太大，存不進去。怎麼辦？

它的歷史記錄和網格加起來佔用太多空間。上限是未壓縮前純文字專案資料的 64 MB，而不是磁碟上的檔案大小（壓縮後最大可達 512 MB）。這些文字必須整份讀入瀏覽器分頁並轉換成物件，在記憶體中會佔用其大小的數倍，而無論電腦有多少 RAM，單一分頁最多只能取得幾 GB。在出現這個訊息之前，layerling 已經試過用較少的歷史步驟儲存。請在歷史記錄檢視中刪除歷史記錄、簡化佔用最大的匯入網格，或儲存一個只含目前狀態的 .lyl。編輯器裡的紅色提示帶有 {{ui:historyView.delete}} 按鈕，因此不必為此開啟歷史記錄視圖。如果訊息說某一個物件太大，那就是單一網格或一個匯入的檔案超出了專案檔所能容納的大小：這時礙事的不是歷史記錄，只有簡化該網格或移除該物件才有用。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)和[簡化匯入的網格](chapter:files-and-saving#simplifying-an-imported-mesh)

### 瀏覽器記憶體不足。有什麼辦法？

這種情況發生在有數百萬個三角形的網格上，其中某一步需要的記憶體超過一個瀏覽器分頁能取得的量。用 {{ui:editor.tool.simplify}} 減少匯入網格的三角形、關閉其他分頁，然後再試一次。如果是在儲存時發生，縮短歷史記錄也有幫助。編輯器裡的紅色提示為此提供了 {{ui:historyView.delete}}。

更多：[大型網格](chapter:files-and-saving#large-meshes)

### 某個設計開啟得很慢或根本打不開。我能做什麼？

多半是它的復原步驟歷史記錄變得非常大。起始頁上該設計選單中的 {{ui:dashboard.openWithoutHistory}} 只讀取目前狀態；它會永久刪除較早的步驟，所以如果你想保留它們，請先備份該設計。備份中的早期版本會以新設計開啟。

更多：[備份與轉交](chapter:files-and-saving#backing-up-and-passing-on)

### layerling 會卡頓。哪些設定有幫助？

設定中的 {{ui:workspace.fastMode}} 會關閉陰影、所有實體上的邊線和相機慣性，並且只以螢幕解析度繪製檢視。檢查瀏覽器是否使用顯示卡：在 `chrome://gpu` 或 `edge://gpu` 頁面上，WebGL 旁應顯示「Hardware accelerated」。大型匯入網格是另一個常見原因。

更多：[layerling 感覺很慢的時候](chapter:view-and-workplane#when-layerling-feels-slow)

### 編輯器停住不動或計算很久。要等還是重新載入？

先等一下。切割、群組和邊緣處理在背景計算，執行期間會顯示 {{ui:status.computing}}；抽殼之類的耗時工作會自行停止並顯示訊息，不做任何變更。如果 CAD 核心必須重新啟動，訊息會說明這一點，不需要重新載入。重新載入是安全的，因為每項變更都會自動儲存，只有一個例外：當紅色通知 {{ui:notice.designNotSavedTitle}} 顯示時，請先匯出一個 .lyl。

更多：[layerling 感覺很慢的時候](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling 提示它的一部分無法載入。怎麼辦？

程式的某個檔案沒有送達，或者它在你電腦上的副本已損壞。你儲存的設計不受影響。在連上網路的情況下回到起始頁，再次開啟設計：layerling 會自己從伺服器重新取得損壞的檔案。如果訊息仍然出現，請完全關閉 layerling，幾分鐘後再啟動。不要為此清除瀏覽器資料：你的設計也會一併被刪除。

更多：[更新](chapter:offline-and-install#updates)

### 3D 檢視一直空白，或訊息說它無法啟動。怎麼辦？

瀏覽器無法啟動負責繪製 3D 檢視的 WebGL。原因出在瀏覽器或顯示卡驅動程式，不在你的設計，你儲存的設計也不會被刪除。關閉其他含有 3D 內容的分頁並重新啟動瀏覽器、開啟硬體加速；如果某項隱私設定或擴充功能擋住了 WebGL，請允許它；並更新瀏覽器和顯示卡驅動程式。換一個瀏覽器是快速的測試方法。

更多：[layerling 感覺很慢的時候](chapter:view-and-workplane#when-layerling-feels-slow)

## 匯入的模型

### 從其他 CAD 軟體轉過來：可以匯入哪些檔案格式，會保留哪些內容？

只要原 CAD 軟體能匯出，請優先匯入 STEP：STEP 會帶入精確的 CAD 幾何（導圓、倒角與曲面可直接編輯）、零件名稱、顏色與巢狀組合形式的組件。STL、OBJ 與 3MF 會以三角網格匯入（3MF 與附帶 `.mtl` 或 ZIP 的 OBJ 會保留顏色，切片軟體中塗色的 3MF 面也會保留塗色）；對機械類網格可執行 {{ui:editor.tool.makeExact}} 重建精確表面。對於 2D 輪廓，DXF 會以 4 mm 高度匯入封閉形狀並保留獨立孔洞與真實圓弧，SVG 會成為可編輯的 4 mm 草圖實體，PNG/JPG 圖片則會描邊轉為草圖。

更多：[匯入](chapter:files-and-saving#importing)

### 「簡化網格」還是「轉為精確實體」：該選哪一個？

{{ui:editor.tool.simplify}} 保留一部分三角形，讓笨重的模型變輕；它仍然是網格。{{ui:editor.tool.makeExact}} 把由平面、圓柱、圓錐和球面組成的模型重建為真正的 CAD 實體，讓圓角和倒角能沿著乾淨的邊走，匯出的 STEP 也帶有真正的面。它最多處理 400,000 個三角形；公仔或掃描件仍然是網格。對於大型技術零件：先開啟 {{ui:simplify.keepEdges}} 進行簡化，再轉為精確實體。

更多：[簡化匯入的網格](chapter:files-and-saving#simplifying-an-imported-mesh)和[將匯入的網格轉為精確實體](chapter:files-and-saving#making-an-imported-mesh-exact)

### 我的網格三角形太多，無法切割。這是固定上限嗎？

不是。250,000 個三角形只是切割匯入網格時的預設值，以免較慢的電腦卡住。先儲存設計，再點選訊息中提高上限的按鈕；如果剛才是在建立群組，它會立即重新建立群組。你也可以在設定的{{ui:workspace.appearance}}中自行調整{{ui:workspace.booleanTriangleLimit}}，最高 500 萬。在較快的電腦上，在 600,000 個三角形的網格上開一個孔只需幾秒；200 萬個三角形可能需要 20 秒或更久，並占用數 GB 記憶體。如果你的電腦負荷不了，請先用{{ui:editor.tool.simplify}}減少網格的三角形。

很多時候根本不需要群組：沒有群組的孔在匯出時會從每個實體上分別挖除。這樣更快，而且像透光浮雕這樣的多色模型會保留各個顏色層，群組則會把它們合併成一個實體。如果匯出仍然很慢，而各實體只是互相接觸，請在匯出視窗中勾選{{ui:export.keepOverlaps}}。

更多：[簡化匯入的網格](chapter:files-and-saving#simplifying-an-imported-mesh)

### 為什麼切割失敗？為什麼說我的網格「不是水密的」？

只有表面封閉的實體才能切割。如果匯入的網格有缺口，layerling 會指出是哪個零件以及開放邊的數量，並把它排除在外。小洞它會自己補上；較大的洞必須在製作該模型的程式或網格修復工具中修復。列印檢查會顯示哪個實體是開放的。

更多：[檢查列印](chapter:printing#checking-the-print)

### 怎樣正確匯入 SVG？

SVG 匯入後是一個高 4 mm 的草圖實體，它的點可以在草圖模式中修改。匯入前請在匯入視窗中輸入以公釐為單位的寬度；不填數字就保留它原本的大小。自我交叉的輪廓也會匯入，但與自身重疊的地方會留空，就像一筆畫成的五角星的中間；無法構成實體的形狀會被略過並計數。這時請在繪圖程式中合併各部分並封閉輪廓，然後重新匯入。如果輪廓無法建成精確實體，SVG 會以網格形式匯入，編輯器會提示：網格沒有填充設定，也沒有 {{ui:nameTag.makeLayers}}。請先在繪圖軟體中把文字轉換為路徑：仍是文字物件的字母不會被讀取。

更多：[匯入](chapter:files-and-saving#importing)

### 如何取得多色 SVG 的輪廓或剪影？

多色 SVG 匯入後每種顏色是一個實體，所以無法一次為所有實體設定填充。選取它的所有部分，點擊檢視列中的 {{ui:camera.sketchFromOutline}}：從上方看到的整體輪廓會成為一個新草圖，{{ui:sketch.finishSketch}} 將它變成實體。在它的屬性中，{{ui:prop.sketchSilhouette}} 去掉孔，{{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} 把它變成外輪廓線。彩色部分保持不變。

更多：[填色與剪影](chapter:sketches#fill-and-silhouette)

### 怎樣把匯入的空心模型變成實心？

帶壁厚、內部為空匯出的模型由兩層表面組成：外殼和內殼。兩者同屬一體，所以 {{ui:inspector.separateParts}} 不會把它們拆開。把一個簡單的形狀（例如盒子或球體）放進模型，讓它蓋滿整個內部空腔，又不從壁上伸出來，然後選取兩者並按一下 {{ui:editor.tool.group}}：模型就會變成實心的。

更多：[群組](chapter:solids-and-holes#grouping)

### 可以平滑網格或移動單一個點嗎？

不可以。layerling 是為精確實體設計的，所以沒有用來平滑或雕刻表面、拖曳單一個點的工具。掃描檔或公仔請先在 MeshLab 或 Blender 中平滑，再匯入。零件上的某個局部仍然可以在這裡修補：「{{ui:editor.tool.deleteFace}}」可以從帶有精確面的實體上去掉凸起或圓角；「{{ui:faceTool.title}}」可以把平面推出或推入；在台階兩側各放一個小盒子並使用「{{ui:editor.tool.hull}}」，可以把台階填平。突出來的部分，用設為「{{ui:inspector.hole}}」的形狀切掉。

更多：[刪除面](chapter:edges-and-hollowing#deleting-faces)和[將面推出或推入](chapter:select-and-arrange#pushing-a-face-out-or-in)

## 圓角與倒角

### 如何把盒子或平板的角做成圓角？

做新零件時，從{{ui:library.section.basic}}中選{{ui:shape.roundedBox}}，或選{{ui:shape.box}}——一經倒圓它就會變成圓角長方體。在屬性裡用{{ui:prop.cornerFillet}}，或拖動模型上的圓點，設定四個垂直角的半徑；改變尺寸時它們仍保持圓形。{{ui:prop.topBottomFillet}}還會把頂部和底部的邊做成圓角；做平板時保持為 0。對於已有的實體，選取它，點擊{{ui:editor.tool.fillet}}，再點{{ui:edge.verticalEdges}}，設定大小後點擊{{ui:edge.apply}}。

更多：[為邊做倒角與圓角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 為什麼圓角套用不上去？

多半是對那個位置來說圓角太大：它會延伸到相鄰的面上，或者邊彎得比圓角半徑還急。通常少一兩公釐就行；在尖角處，圓角需要的空間比半徑看起來的更多。如果這些邊無法一起做圓角，請一次少選幾條；擋路的那條邊會畫成紅色。{{ui:edge.findLargest}} 會幫你找出合適的尺寸。

外側的邊還有一個變通辦法：做一個輪廓和尺寸相同的簡單形狀，例如長方體或膠囊體，對它倒角或圓角，把它正好疊在零件上，選取兩者並點選{{ui:editor.tool.intersect}}。只留下兩者共有的部分，零件就得到了同樣的邊。這種方法只能去除材料。

更多：[為邊做倒角與圓角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 為什麼修改草圖後我的圓角不見了？

用 {{ui:inspector.editSketch}} 變更草圖之後，實體會重新建立，邊也是新的。只要實體的邊數和之前一樣，layerling 就會把圓角和倒角重新套到位置與舊邊相同的邊上。如果多了或少了一個角，它們就會被略去，訊息會說明略去了多少。復原可以把一切找回來。

更多：[用它生成實體](chapter:sketches#making-a-body-from-it)

### 為什麼匯入模型的某些邊選不到？

STL、OBJ 和 3MF 只帶來三角形，而邊緣工具只能處理最多 4,000 個三角形的網格。{{ui:editor.tool.makeExact}} 會把技術零件變成真正的 CAD 實體，其上的鑽孔有一圈完整的圓形邊緣，圓角可以沿著它走。STEP 檔案從一開始就帶有精確幾何。

更多：[將匯入的網格轉為精確實體](chapter:files-and-saving#making-an-imported-mesh-exact)

### 如何為帶有表面紋理或高密度網格的實體上的開口做倒角或圓角？

{{ui:inspector.surfaceTexture}} 會將形狀變成超過 {{ui:editor.tool.chamfer}} 與 {{ui:editor.tool.fillet}} 4,000 個三角形上限的密集網格，而用 {{ui:editor.tool.simplify}} 減到 4,000 個三角形又會破壞精細凹槽或紋樣。請改為最後再加紋理：先取消群組，點擊 {{ui:inspector.surfaceRemove}}（[[Alt+X]]）恢復光滑的精確實體，將其與孔群組後對開口邊緣執行 {{ui:editor.tool.chamfer}} 或 {{ui:editor.tool.fillet}}，最後再重新套用 {{ui:inspector.surfaceTexture}}（關閉 {{ui:inspector.surfaceInside}}，或用 {{ui:inspector.surfaceFacesPick}} 僅選擇外壁）。對於匯入的 STL 網格，可將設為孔的 {{ui:shape.cylinder}} 與開口頂面齊平放置並將高度設為倒角尺寸，在 {{ui:inspector.taper}} 下開啟 {{ui:inspector.keepProportions}}，讓 {{ui:prop.topWidth}} 比 {{ui:prop.bottomWidth}} 大兩倍倒角值後再群組，即可直接在網格上切出 45° 倒角。

更多：[表面紋理](chapter:shapes#a-surface-texture)和[為邊做倒角與圓角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## 群組、孔與尺寸

### 為什麼拉長群組時孔會變成橢圓？

調整群組大小時，裡面的所有東西都會被拉伸，就像畫在橡皮上一樣。在群組設定的 {{ui:inspector.groupResize}} 下選擇 {{ui:inspector.groupResizeKeepParts}}：橫跨整個群組的零件會被拉伸，孔和小零件則保持原本的大小，以及它們到較近一側的距離。

更多：[調整群組大小：保留孔與小零件](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 為什麼把燕尾改為孔後會變大？

這樣另一半才能滑進去：{{ui:shape.dovetail}}作為孔時，每邊會依{{ui:prop.dovetailClearance}}增大，起始值為 0.2 mm。顯示的寬度和長度仍是實體的尺寸。{{ui:shape.profileBar}}也是如此。如果只需要一個梯形，請把{{ui:prop.dovetailClearance}}設為 0，孔就與實體完全一樣大。如果零件在群組中，請用{{ui:group.edit}}開啟群組，再選取該零件進行修改。

更多：[燕尾](chapter:threads-and-mechanics#dovetail)

### 分割零件時如何改變鳩尾榫的方向？

在鳩尾榫設定裡改，而不是轉動平面：選擇{{ui:split.connectors.dovetail}}後，關閉{{ui:split.dovetailAutoTurn}}，再設定{{ui:split.dovetailTurn}}。0 讓榫舌沿長度方向，90 沿橫向，中間的角度則轉動相應的量。{{ui:split.connectorCount}}決定並排放幾條榫舌。旋轉整個設計沒有用，因為自動方向跟隨切割面。

更多：[分割](chapter:solids-and-holes#splitting)

### 為什麼把群組調大時，我的螺紋尺寸保持不變？

位於平板中或周圍沒有圓壁的螺紋會保持原尺寸，讓螺絲依然合適。貼在圓形物體（例如罐子或蓋子）壁面上的螺紋，當你把群組在垂直於軸線的兩個方向等比例調大時，直徑會隨它一起變大。螺距保持不變。把兩半（罐子和蓋子）按同樣方式調整大小，它們就能繼續旋合。如果想自己設定直徑，請開啟群組或取消群組，選取螺紋後輸入直徑。直接切在薄圓環上、沒有單獨內孔的螺紋孔，也會隨圓環一起變大。

更多：[調整群組大小：保留孔與小零件](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 為什麼我的螺紋孔量起來比輸入的尺寸小？

檢視中螺紋孔上顯示的寬度包含孔口的倒角，而倒角比螺紋本身更寬。如果在那裡輸入 97.5 mm，螺距為 2 mm 的螺紋實際約為 95.3 mm，螺距也會略有變化。請改為在屬性面板的{{ui:prop.diameter}}中輸入尺寸，孔和與之配合的螺栓都要輸入，並讓兩者的{{ui:prop.pitch}}相同。這樣{{ui:prop.clearance}}會加到孔上，使孔變寬，絕不會變窄。如果在螺紋牙尖之間測量，任何螺紋孔都比它的直徑窄。如果孔的一端比另一端窄，表示螺紋是錐形的，通常是選過 NPT 管尺寸、之後又改了尺寸而留下的。請在屬性中點擊{{ui:inspector.threadMakeStraight}}，孔和螺栓都要改。{{ui:prop.clearance}}只對{{ui:thread.bore}}有效：用作孔的{{ui:thread.rod}}沒有間隙。{{ui:prop.diameter}}下方的一行顯示這兩個寬度，{{ui:thread.counterpart}}會加入一個已含間隙的配合零件。

更多：[3D 列印用的螺紋](chapter:threads-and-mechanics#threads-for-3d-printing)

### 為什麼拉一側時圓柱仍然是圓的？

圓柱只有一個直徑，所以每個控點都會同時改變兩側，無論 {{ui:inspector.keepProportions}} 是否開啟。要得到橢圓，選取圓柱，在它的屬性中點選 {{ui:inspector.makeEllipse}}：它會變成 {{ui:shape.ellipse}}，仍是同一個實體，之後可以分別設定長度和寬度。帶倒角、圓角或壁厚的圓柱，經過包覆、切塊或群組的圓柱，以及已經轉成網格的圓柱，無法這樣轉換；這些情況請一開始就使用 {{ui:shape.ellipse}}。

更多：[形狀的設定](chapter:shapes#the-shape-s-settings)

### 轉動滑鼠滾輪時，零件的尺寸會改變。如何避免？

點擊數字欄位後，只要指標停在該欄位上，滑鼠滾輪就會改變其中的數字；按住 [[Ctrl]] 時步進更小。輸入後點擊空白處，該欄位就不再回應。若要長期保護尺寸，請選取零件並點擊設定頂端的盾牌圖示（{{ui:contextMenu.lockShape}}），或按 [[Ctrl]]+[[Shift]]+[[L]]：零件仍可移動、旋轉和群組，但尺寸保持不變。再次點擊或按同一快速鍵即可解鎖。在編輯器中的任何位置按住 [[Ctrl]]（Mac 上為 [[Cmd]]）並滾動滑鼠滾輪都不會縮放瀏覽器頁面；若要縮放頁面本身，請使用 [[Ctrl]]+[[+]]、[[Ctrl]]+[[−]] 與 [[Ctrl]]+[[0]]。

更多：[選取](chapter:select-and-arrange#selecting)

### 為什麼群組失敗？為什麼結果有缺口？

不是某個零件沒有封閉（訊息會指出它），就是兩個零件幾乎相接卻沒有真正碰到。請取消群組、把零件精確對齊，或稍微改一下尺寸或位置，然後重新群組。超過匯入網格切割上限的非常密集的網格根本不會被合併。

更多：[群組](chapter:solids-and-holes#grouping)

### 為什麼組成群組後有個零件不見了？

在一個群組裡，孔會切掉群組內它接觸到的每一個實體。本該放在孔裡的零件（例如鏜孔裡的襯套），如果一步把所有東西組在一起，也會被切掉。用 [[Ctrl]]+[[Shift]]+[[G]] 重新取消群組，先把實體和它的孔組成群組，再把這個群組和那個零件一起選取，再組一次。這樣第一個群組裡的孔只切它群組內的東西。

更多：[群組](chapter:solids-and-holes#grouping)

### 為什麼我無法取消群組？

該群組或綁定已鎖定，或其形狀已鎖定（設定頂端的鎖頭或盾牌圖示亮起，控點旁也會顯示鎖頭）。按 [[Ctrl]]+[[L]]（形狀鎖定則按 [[Ctrl]]+[[Shift]]+[[L]]）解鎖，或在設定或物件清單中點擊鎖頭或盾牌圖示；之後 {{ui:editor.tool.ungroup}}（[[Ctrl]]+[[Shift]]+[[G]]）和 {{ui:inspector.separateParts}} 就會恢復可用。

如果分割、縮放或編輯群組時被拒絕，且提示中提到群組內某個零件的名稱，表示該零件已鎖定形狀（在物件清單中展開群組即可看到它的盾牌圖示）。選取該群組並按 [[Ctrl]]+[[Shift]]+[[L]] 或點擊其盾牌圖示，即可一次解鎖該群組及其內部所有鎖定形狀的零件。

更多：[群組](chapter:solids-and-holes#grouping)

### 怎樣修改群組裡的某一個零件？

選取群組並按 [[E]]，或雙擊它。這時各零件會分開放置，可以修改；完成編輯時群組會重新建立。套在整個群組上的圓角和倒角在重新建立時會遺失。

更多：[編輯群組](chapter:solids-and-holes#editing-a-group)

### 能否把副本連結起來，改一個就全部跟著改？

不能，這是刻意的設計。在 layerling 裡，你直接操作實體：所見即所得，修改一個零件絕不會在你不知情時改動另一個。layerling 不是參數化 CAD 軟體，也不打算成為。零件之間的連結幾乎會在每個工具中帶來問題（群組中的孔、鏡像、只替一個副本倒圓角、匯出），會讓 layerling 更難用，尤其是對初學者，而且開發和維護的工作量非常大。要一次修改多個副本，請全部選取：在設定中輸入的尺寸會套用到每一個，而且每個都留在原位。

更多：[同時修改多個零件](chapter:select-and-arrange#changing-several-parts-at-once)

### 用控點調整零件大小時，為什麼保護區域不起作用？

保護區域只對圍繞它縮放或變形零件的命令起作用：{{ui:scalePercent.title}}（右鍵點擊零件）、拉伸，以及用於錐化、扭轉或傾斜的{{ui:inspector.deformKeepingZones}}。如果你拖動控點或輸入尺寸，layerling 會像往常一樣縮放整個零件，區域不起任何作用。另外請檢查區域是否與零件重疊，以及區域的屬性中是否勾選了{{ui:inspector.keepShapeZone}}。

更多：[依百分比縮放](chapter:select-and-arrange#scaling-by-percent)

### 怎樣從先前的狀態取回某一個零件？

開啟歷史記錄檢視，把滑桿移到還有該零件的狀態，點擊該零件並選擇 {{ui:historyView.bringBack}}。一個副本會放進目前的設計，模樣和位置與當時相同，名稱中帶有時間。

更多：[回看：歷史記錄檢視](chapter:select-and-arrange#looking-back-the-history-view)

### 怎樣填平不再需要的孔？

如果這個孔仍是群組的一部分，先用 {{ui:editor.tool.ungroup}} 拆開群組，刪除形成孔的實體，再把其餘部分重新群組。如果它屬於實體本身，選取該實體並點擊 {{ui:editor.tool.deleteFace}}，按住 [[Shift]] 點擊孔內以選取整個孔壁，再按 [[Del]]：周圍的面會自動補上空隙。有稜角的孔要逐一點擊每面孔壁，有底的孔還要點擊孔底。匯入的 STL、OBJ 或 3MF 需要先執行 {{ui:editor.tool.makeExact}}。如果 layerling 提示無法補上空隙，就放一個自己的實體到孔裡，再將兩者群組起來。

更多：[刪除面](chapter:edges-and-hollowing#deleting-faces)

### 怎樣在三角形正中間開孔？

{{ui:editor.tool.align}}已經會按三邊{{ui:shape.polygon}}自身的自然幾何中心（即到三個角距離相等、軸或螺絲正應該放置的那一點）來置中。只需用{{ui:editor.tool.align}}讓孔在左右和前後方向置中，孔就會正好落在正中間，無需額外移動。當{{ui:prop.length}}等於{{ui:prop.width}}乘以 0.866 時，{{ui:shape.polygon}}的三條邊相等：寬 30 mm 時長為 25.98 mm。

更多：[放置與調整形狀](chapter:shapes#adding-a-shape)

### 為什麼我的草圖線條又細又是虛線，而且產生不出實體？

{{ui:sketch.group.draw}}群組中的{{ui:sketch.construction}}處於開啟狀態：此時新畫的線是建構線，以細虛線顯示，永遠不會成為實體的一部分。用它的按鈕或按 [[6]]（沒有正在畫線時）將其關閉。已經畫好的線，點一下並選擇{{ui:sketch.makeSolid}}即可變回一般線；多條線請先用{{ui:sketch.select}}框選。然後封閉輪廓，點選{{ui:sketch.finishSketch}}。

更多：[建構線](chapter:sketches#construction-lines)

### 由草圖產生的實體有多高，要怎麼修改？

點擊{{ui:sketch.finishSketch}}之前，可以直接在草圖頂部列設定{{ui:sketch.extrudeHeight}}（預設 10 mm）。之後也可以隨時選取實體，像其他形狀一樣在屬性中修改{{ui:prop.height}}。

更多：[用它生成實體](chapter:sketches#making-a-body-from-it)

### 怎樣像 LightBurn 的偏移那樣，在名字周圍加一圈邊？

選取文字，點選其設定頂端的{{ui:nameTag.makeLayers}}：字母保持在最上面，下面是各有顏色、更寬的分層。設定每一層超出字母多遠，用 **–** 刪去分層，勾選{{ui:nameTag.noHoles}}可得到沒有孔洞的底板，需要時再加入{{ui:nameTag.keyring}}。對其他實體，使用{{ui:editor.tool.offset}}並勾選{{ui:offset.sideways}}，只擴大輪廓，高度不變。

更多：[分層與名牌](chapter:text#layers-and-name-tags)

### 怎樣讓零件之間的間距相等？

選取三個或更多零件，按 [[L]]（{{ui:editor.tool.align}}），然後點擊某條線上中間點旁邊那個兩側帶短線的較寬的點。這樣相鄰邊緣之間的距離處處相等，即使零件大小不同也一樣；第一個和最後一個保持不動。如果同時選取了它們下面的扁平長方體，並且它在該方向上比所有零件都長，那麼到它兩端邊緣的距離也相等。如果要按自己輸入的間距重複一個零件，請使用{{ui:editor.tool.array}}。

更多：[等間距 (Equal gaps)](chapter:select-and-arrange#equal-gaps)

### 如何讓抽殼物件的底部比側壁更厚？

在 {{ui:editor.tool.hollow}} 視窗中開啟 {{ui:shell.floorOwn}} 並設定 {{ui:shell.floorThickness}}，例如 2 mm 的側壁配 4 mm 的底部。如果物件已經抽殼，就選取它，在 {{ui:editor.section.mirrorPattern}} 群組中開啟 {{ui:faceTool.title}}，點擊底部內側，選擇 {{ui:faceTool.direction.out}}，將 {{ui:faceTool.inset}} 保持為 0，並把 {{ui:faceTool.depth}} 設為額外增加的厚度，例如在 2 mm 的側壁下做 4 mm 厚的底部，就設為 2 mm。然後點擊 {{ui:faceTool.apply}}。外形尺寸保持不變。

更多：[將面推出或推入 (Pushing a face out or in)](chapter:select-and-arrange#pushing-a-face-out-or-in)

### 怎樣替抽屜做一個分格內盒？

加入一個比抽屜內部略小的盒子，點選 {{ui:editor.tool.hollow}}，只讓 {{ui:shell.side.top}} 敞開。展開 {{ui:shell.extras}} 並開啟 {{ui:shell.dividers}}：用 {{ui:shell.dividersGrid}} 設定橫向與縱向各有幾片，用 {{ui:shell.dividersManual}} 自己放置每一道壁，格子大小就可以不同。然後點選 {{ui:shell.apply}}。之後想改隔板，在這個盒子上再次開啟 {{ui:editor.tool.hollow}} 即可。

如果從外盒開始，請勾選 {{ui:shell.insert}}：隔板會變成可放入內部的獨立托盤。一側敞開的抽屜只能做不帶隔板的活動托盤，因此要做分格抽屜，請把內盒單獨列印成一個零件再放進去。

更多：[實體抽殼](chapter:edges-and-hollowing#hollowing-bodies)

### 為什麼圓形陣列的副本離得這麼遠？

圓形陣列讓副本圍繞一個中心旋轉，零件到這個中心的距離就是半徑。如果沒有設定旋轉中心，中心就是工作板的中央，所以離中央較遠的零件會得到很大的圓。要得到緊湊的圓環，請把陣列裡的 {{ui:array.centerX}} 和 {{ui:array.centerY}} 設為零件旁邊的一點，它到零件的距離等於圓環應有的半徑；或者在開啟陣列之前用 {{ui:editor.tool.rotationPivot}} 點擊該點附近的一個面。

更多： [陣列：直線與圓周](chapter:select-and-arrange#patterns-row-and-circle)

### 如何把零件分割成超過兩塊？

選取零件，開啟 {{ui:split.title}}，保持在 {{ui:split.modeSplit}}，並將 {{ui:split.pieces}} 設為 2 到 10 之間的數字。所有切面會一次性均勻切出，每個切面都會加上你設定的連接件。如果零件太大、印表機放不下，請改選 {{ui:split.modeFit}}：它會同時沿 X、Y 和 Z 方向切割，分成能放上工作板的最少塊數。

分成超過兩塊時，無法手動指定每個切面的位置。若要在自己選定的位置切割，請將 {{ui:split.pieces}} 保持為 2 並先分割，然後選取想繼續切的那一塊，在下一個位置再次分割。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何只分割模型的一部分，例如只切房子的牆而不切屋頂？

{{ui:split.title}} 只切割選取的物件，而且切面總是貫穿整個選取範圍。如果屋頂是單獨的物件，只選取牆體進行分割即可，屋頂會保持完整。如果兩者在同一個群組裡，請先點擊 {{ui:editor.tool.ungroup}}。

如果整棟房子是一個實體，請先把屋頂切下來：將 {{ui:split.orientation}} 設為 **Z**，把切面移到屋頂正下方並分割。然後只選取下面的部分，在需要的位置分割。若要再切一刀與第一刀交叉，請同時選取兩半。

如果只想切一處，例如切掉人偶的一根手指，可以用{{ui:shape.box}}當刀具。新增它，設為{{ui:inspector.hole}}，再移動和旋轉，讓它蓋住切口以外的全部部分而不碰到別處：它的面就是切割面。選取模型和{{ui:shape.box}}，按一下{{ui:editor.tool.group}}。若要把切下的部分保留為單獨的零件，讓{{ui:shape.box}}保持{{ui:inspector.solid}}，同時選取兩者，按一下{{ui:editor.tool.cutOut}}，將模型設為{{ui:cutOut.host}}，開啟{{ui:cutOut.keepBoth}}，並把{{ui:cutOut.clearance}}設為 0。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何選擇分割時哪一半帶凸銷？

使用 {{ui:split.connectors.plugs}}、{{ui:split.connectors.lip}}、{{ui:split.connectors.dovetail}} 和 {{ui:split.connectors.snaps}} 時，凸銷、止口、榫舌或夾持片始終位於切割平面箭頭後方的一半（負側），孔、凹槽、榫槽或插槽則位於箭頭指向的一半（正側）。點擊 {{ui:split.title}} 視窗中的 {{ui:split.swapSides}}，即可原地將平面翻轉 180°——在不移動切面的情況下互換兩半的角色。燕尾榫在某一刀中，如果帶減號的那一半比帶加號的那一半能容納更多凹槽（例如零件只在切口一側加厚），會自動互換兩半的角色，這樣每一刀都能保留它的榫舌。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何製作漏斗或空心圓錐？

從形狀庫（{{ui:library.section.vessels}}）中選取{{ui:shape.loft}}。將兩個輪廓都設為{{ui:loft.round}}，給底部和頂部各自設定寬度和長度（即你的兩個直徑），再設定高度和{{ui:prop.loftWall}}（例如 3 mm）：實體就變成兩端開口的管。{{ui:prop.loftTopWall}}可給頂部單獨的壁厚，頂部的偏移和傾斜可使其向一側傾斜（如倒料嘴），{{ui:prop.loftSegments}}決定它有多圓。

更多：[放樣](chapter:threads-and-mechanics#loft)

### 如何為任意實體加上沃羅諾伊圖案？

選取實體，點擊 {{ui:editor.tool.hollow}}，方向保持為 {{ui:shell.direction.inward}}，然後開啟 {{ui:shell.openWall}}：沃羅諾伊單元會貫穿整個壁。{{ui:shell.openWallCell}} 和 {{ui:shell.openWallWeb}} 決定圖案的疏密。如果無法切出單元，例如實體很小或很扁，請把單元調小。{{ui:shape.vase}} 和可開啟的 {{ui:shape.egg}} 在各自的設定中有同樣的開關。

如果圖案只需留在表面，請使用 {{ui:inspector.surfaceTexture}} 並選擇圖案 {{ui:surfaceTexture.cells}}。需要帶單元的平板時，使用 {{ui:shape.patties}} 並選擇圖案 {{ui:patties.pattern.cells}}；把 {{ui:prop.pattiesMode}} 設為 {{ui:patties.mode.pieces}} 並將其變為 {{ui:inspector.hole}}，與另一個實體建立群組後，就會在該實體上切出這些單元。

更多：[實體抽殼](chapter:edges-and-hollowing#hollowing-bodies)

### 如何為可開啟的蛋形加上沃羅諾伊鏤空圖案？

放置一個 {{ui:shape.egg}}，在 {{ui:prop.eggParts}} 中選擇鉸鏈、旋緊、插接、卡合或破殼兩半，然後直接在蛋形設定中開啟 {{ui:shell.openWall}} 即可——不需要使用 {{ui:editor.tool.hollow}}，因為兩半本身已是空心的。接縫環、接口、鉸鏈節、開啟撥片、平底與穿繩孔都會保持實體，{{ui:shell.openWallSupportFree}} 預設開啟，可直接免支撐列印。

更多：[蛋形](chapter:shapes#egg)

### 把文字包覆到圓柱上之後，要怎麼再修改它？

包覆會把文字烘焙成網格，文字設定隨之消失，也就無法再編輯。用 {{ui:editor.tool.undo}}（[[Ctrl]]+[[Z]]）復原包覆，修改平面文字，再以相同的直徑重新包覆；歷程檢視可以回看更早的步驟。為求保險，包覆前先複製一份平面文字並隱藏副本，這樣隨時都能回到它。

更多：[包覆到圓柱](chapter:shapes#wrapping-around-a-cylinder)

### 我找不到某個零件了，它在哪裡？

它很可能在離平台很遠的地方。開啟物件清單（{{ui:editor.tool.showOutliner}} 或 [[Ctrl]]+[[Shift]]+[[O]]），點擊該零件並按 [[F]]：無論多遠，視圖都會移到它那裡。要把它移回平台，請在其設定的 {{ui:inspector.position}} 中將 {{ui:prop.positionX}} 和 {{ui:prop.positionY}} 填為 0。如果名稱旁的眼睛有斜線，表示該零件只是被隱藏了；點擊眼睛即可重新顯示。

更多：[物件清單](chapter:select-and-arrange#the-object-list)

### 如何在尺寸輸入欄中輸入單位或百分比？

任何長度欄位都支援在數字後加上單位（`mm`、`cm`、`m`、`in` 或 `"`、`ft` 或 `'`、`stud`）並自動換算為該欄位的單位，也支援英吋分數（`1 5/8 in`）、多單位組合（`1 ft 2 in`）與加減算式（`1 in + 3 mm`）。在寬度、長度、高度和直徑中，百分比會套用在目前數值上：`50%` 減半、`110%` 增加十分之一，`(40+10)%` 也可以。像 `10+10%` 這樣含百分比符號的加法不會被套用，因為它可能代表 10.1 或 11——請改輸入 `110%` 或 `10*1.1`。

更多：[形狀](chapter:shapes#the-shape-s-settings)

### 如何把文字或零件放到另一個零件上？

選取它並按 [[C]]，或在它上面按右鍵並選擇 {{ui:contextMenu.carry}}。它會像 Tinkercad 中的 Cruise 一樣跟隨滑鼠指標，並平放在指標下方的面上，盒子的底面或斜面也可以。點擊即可放下，[[Esc]] 則讓它留在原處。{{ui:editor.tool.layFlat}} 的作用不同：它會轉動零件，讓你點擊的面貼在工作平面上。

更多：[平放在某個面上](chapter:select-and-arrange#laying-flat-on-a-face)

### 如何把文字平齊地嵌入另一個零件?

放好文字,讓它伸入零件的深度等於你想要的嵌入深度,並使它的頂面與表面齊平。選取文字和零件,按一下{{ui:editor.tool.cutOut}},讓{{ui:cutOut.clearance}}維持為 0,再按一下{{ui:cutOut.apply}}:零件上會出現一個字形的凹槽,文字作為獨立的實體平齊地留在其中,你可以為它換一種顏色,或用另一種線材列印。標誌或任何其他實心體也是同樣的做法。

更多：[從一個實體中挖出另一個實體](chapter:solids-and-holes#cutting-one-body-out-of-another)

### 有沒有列出所有形狀及其設定的清單？

有。[形狀目錄（PDF）](https://layerling.com/downloads/layerling-shapes-zh-tw.pdf)列出形狀庫中的每個形狀及其全部設定：初始值、範圍與作用。每次發布時都會重新產生。

更多：[全部形狀一覽](chapter:shapes#all-shapes-at-a-glance)

### 如何在零件上將標誌凹陷到指定深度？

將標誌（例如草圖或匯入的 SVG）放在要切入的面前面，例如蓋子上方；兩者不必接觸。先選取標誌，再選取零件，點擊 {{ui:editor.tool.punch}}。選擇 {{ui:punch.depthLimit}}，設定 {{ui:punch.depth}}（例如 1 公釐），再點擊 {{ui:punch.apply}}：零件上就會出現一個標誌形狀的平底凹槽。標誌留在原處；不再需要時可以刪除或隱藏。如果凹槽裡要嵌入第二種顏色的零件，請設定 {{ui:punch.clearance}} 以便裝入。

更多：[將輪廓沖穿實體](chapter:solids-and-holes#punching-an-outline-through-a-body)

### 如何根據橫截面建造船體或飛機機身？

將每個橫截面（肋骨）分別繪製成獨立草圖或作為 SVG 匯入，每個包含一個輪廓。將它們平放堆疊，每個放在沿船體對應的高度上，全部選取（最多十二個），然後點擊 {{ui:editor.tool.loftSketches}}。設定中的 {{ui:inspector.loftSmooth}} 會讓側壁以一條平滑曲線穿過所有截面。完成後旋轉實體，將船體放平。之後若要修改某個橫截面，請用 {{ui:group.edit}} 開啟該實體。

更多：[{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersection)

### 怎樣把一張圖片做成拼圖？

把圖片作為參考圖片放在一塊平板上方，點擊其卡片上的 {{ui:referenceImage.paint}}。然後選取平板，點擊 {{ui:editor.tool.jigsaw}}。顏色會留在拼圖片上；需要多種顏色時，請匯出為 3MF。

更多：[{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#jigsaw-puzzle)

### 可以列印形狀圖庫嗎？

可以。[全部形狀一覽](chapter:shapes#all-shapes-at-a-glance) 依分類列出了形狀圖庫中的全部形狀，附有圖片與名稱。上方的按鈕可單獨列印此頁或儲存為 PDF，每個形狀下方皆留有空白橫線方便記錄筆記。

更多：[全部形狀一覽](chapter:shapes#all-shapes-at-a-glance)

### 如何讓兩個旋合的零件在鎖緊後對齊？

先將兩個零件在工作平面上擺放在鎖緊後的準確位置，使標記對齊、端面貼合。同時選取兩個零件並從屬性面板、右鍵選單或命令搜尋中執行 {{ui:inspector.matchThreads}}：layerling 會調整其中一個螺紋的 {{ui:prop.threadStartAngle}}，使消除間隙後的受力牙側準確貼合。短時間試印後，如果列印端面或象腳效應讓止位略有偏差，再按相差的角度微調 {{ui:prop.threadStartAngle}} 即可。

更多：[3D 列印用的螺紋](chapter:threads-and-mechanics#threads-for-3d-printing)

## 列印與匯出

### STL、3MF、OBJ 還是 STEP：該選哪一個？

給印表機用 3MF 或 STL。3MF 把每個實體保留為一個帶名稱和顏色的零件；STL 是單一顏色的一個網格。OBJ 也能攜帶顏色。STEP 用於其他 CAD 程式：它包含帶有圓角和倒角的精確幾何。

更多：[匯出](chapter:files-and-saving#exporting)

### 為什麼我的 STL 大了或小了十倍？

STL 檔案不帶單位，只有數字。layerling 以公釐寫入。若某個程式把這些數字當成公分讀取，模型就會大十倍。在該程式匯入時選擇公釐，或匯出會註明單位的 3MF。如果 3MF 也太大，請檢查 layerling 中的單位：在{{ui:workspace.title}}選擇{{ui:scale.centimeters}}時，10 表示 100 公釐。 如果程式把這些數字當作英吋讀取,模型會顯得大 25.4 倍:一個高 3.5 英吋(88.9 公釐)的零件會以約 90 英吋匯入。請在那裡同樣選擇公釐。

更多：[匯出](chapter:files-and-saving#exporting)

### 3MF 在切片軟體裡只開在一塊板上。怎樣讓每個零件各占一塊板？

layerling 的 3MF 不帶自己的板：Bambu Studio 和 OrcaSlicer 只會連同專案設定一起讀取 3MF 裡的板，而這些設定會取代你自己的印表機、線材和製程設定檔，所以匯出時不寫入。開啟檔案後在切片軟體裡按 **Arrange**（A）：占滿大部分列印平台的零件會一板放一個。或者在匯出的{{ui:export.plates}}下選擇{{ui:export.platesEach}}：得到一個 ZIP，每塊板一個 3MF；使用{{ui:export.saveToShared}}時則在伺服器資料夾中產生各個單獨檔案。

更多：[匯出](chapter:files-and-saving#exporting)

### 我能設計比印表機熱床更大的東西嗎？

可以。在{{ui:workspace.title}}的{{ui:workspace.workplane}}中，{{ui:workspace.size}}清單最大可選 2000 × 2000 公釐，{{ui:workspace.width}}和{{ui:workspace.length}}各可輸入最多 5000 公釐。要列印時，請先在開始頁面該設計的選單中用{{ui:dashboard.openCopy}}建立副本，因為接下來的步驟會把零件彼此移開。在副本中，於同一位置的{{ui:workspace.printer}}裡選擇你的印表機：每個列印板就會與它的熱床一樣大。零件太大時，選取它，用{{ui:editor.tool.split}}中的{{ui:split.modeFit}}切開。然後在不選取任何東西的情況下，按一下{{ui:editor.tool.buildPlates}}，再按一下列中的{{ui:plates.arrange}}；列印板放不下的會留在原處，懸在空中的零件選取後按 [[D]] 即可落下。

更多：[列印板](chapter:view-and-workplane#build-plates)

### 怎樣把我的顏色帶進切片軟體？

匯出 3MF。每個實體都保留自己的顏色，上了多種顏色的實體，其面上帶有上色資訊。Bambu Studio 和 OrcaSlicer 在開啟時會詢問這些顏色如何對應到你的線材。每個實體都會以其顏色對應的線材匯入，你可以在切片軟體中更改；有多種顏色的實體還會用對應的線材為其面塗色，這樣 OrcaSlicer 以及基於它的切片軟體也能帶上這些顏色。匯出視窗在 {{ui:export.colors.title}} 下列出各顏色，編號順序就是切片軟體把它們設為線材 1、2、3 … 的順序：如果印出來顏色對調了，請檢查每個編號對應的線材。兩種幾乎一樣的顏色仍會成為兩種線材；{{ui:export.colors.merge}} 會把它們合併為一種。
任意另外兩種顏色可在 {{ui:export.colors.combine}} 下合併：選擇要去掉的顏色和它變成的顏色。這樣也能去掉一種幾乎處處都被塗蓋、最後一點殘留卻仍成為單獨線材的顏色。
要把 3MF 匯入已經開啟的 Bambu Studio 專案嗎？這時 Bambu Studio 會保留專案的線材，並依檔案中的編號替上色的面上色：檔案中為線材 2 的粉紅色，會落在專案的線材 2 上。所以請在匯出視窗中為每種顏色選擇它在印表機中所在線材的編號。設計會記住這些編號；沒有顏色使用的編號在檔案中成為未使用的線材，{{ui:export.colors.renumber}} 會把顏色恢復為原本的順序。

如果您的切片軟體（例如 Creality Print）沒有讀取各個獨立實體的顏色，請選取所有零件，點選{{ui:editor.tool.group}}，開啟{{ui:inspector.multicolor}}（[[Shift+M]]），然後重新匯出 3MF。如果扁平的彩色層上下疊放，最好保持為獨立實體或綁定：群組後，切片軟體中的顏色可能滲到下面的層。STL 從不攜帶顏色；PrusaSlicer 2.9 可讀取 3MF 塗色（最多 15 色），而 Cura 會忽略 3MF 顏色，需依層高換色或依顏色分別匯出檔案。

更多：[多色上色](chapter:shapes#painting-in-several-colours)

### 怎樣列印 TPU 和 PETG 這樣的兩種材料，讓它們牢固地連在一起？

在切片軟體中開啟 **beam interlocking**（樑互鎖）：在兩種線材接觸的地方，它會把各自的樑列印進對方，並每隔幾層改變方向。OrcaSlicer、Bambu Studio 和 PrusaSlicer 2.9 都有這個功能，預設關閉。layerling 這邊需要兩個無間隙接觸的實體：用{{ui:editor.tool.split}}切開零件，把{{ui:split.connectors}}設為{{ui:split.connectors.none}}，給每一半設定各自的顏色，然後匯出 3MF。在切片軟體中，讓兩者保持為同一個物件的零件。如果希望模型本身也能把它們扣住，請改選{{ui:split.connectors.dovetail}}，把{{ui:split.connectorClearance}}設為 0，並關閉{{ui:split.dovetailChamfers}}。請先列印一個小測試件，因為並非每對材料都結合得一樣好。

更多：[分割](chapter:solids-and-holes#splitting)

### 我的零件裝不進彼此。需要多少間隙？

通常是 0.2 到 0.4 mm，視印表機而定。配合測試可以量出它：列印有七個孔的小板，找出銷釘在裡面還轉得動的最緊的孔，把這個值填為你的印表機間隙。之後新建的蓋子、鳩尾榫和螺紋都會以它為起點。如果零件在設計中已經套在一起，請在 {{ui:editor.tool.clearance}} 的清單中選取這一對，再點擊 {{ui:fitPiece.make}}：只會切出需要配合的部位，成為兩個可以先列印的小零件。

更多：[印表機間隙：配合測試](chapter:printing#your-printer-s-play-the-fit-test)

### 我的積木太緊或太鬆。怎樣找到合適的配合？

選取一塊積木，在它的設定中點擊 {{ui:workspace.fitTestMake}}。列印板上會放置十二塊小積木，每塊的配合不同，數值標在正面。列印後在你已有的積木上試一試。把咬合最好的那塊的數值填到任意一塊積木的 {{ui:brick.play}} 中，再點擊 {{ui:brick.playForAll}}：設計中的所有積木都會使用此配合，新積木也以它開始。已鎖定的積木和群組中的積木保持各自的數值。如果底部用另一個數值咬合得更好，就開啟 {{ui:brick.playUnderOwn}}，並把它填到 {{ui:brick.playTubes}} / {{ui:brick.playPins}}。如果積木在只有邊緣壓在凸點上的位置容易脫落，就調大 {{ui:brick.wall}}。

更多：[積木](chapter:shapes#building-bricks)

### 螺栓能鎖進列印的螺帽，卻鎖不進螺紋孔，為什麼？

{{ui:thread.bore}}和{{ui:thread.nut}}的切削方式相同，但它有自己的設定，不會沿用螺帽的設定。最簡單的做法：複製能配合的螺帽，把{{ui:inspector.threadRole}}改為{{ui:thread.bore}}，這樣會保留{{ui:prop.clearance}}和軸向間隙，然後設定長度。接著對零件執行{{ui:editor.tool.ungroup}}，用這個螺紋換掉舊的，再重新{{ui:editor.tool.group}}。穿過厚零件的螺紋比螺帽裡的長，轉起來較緊；如果仍然卡住，把{{ui:prop.clearance}}再增加 0.1 mm。

更多：[3D 列印用的螺紋](chapter:threads-and-mechanics#threads-for-3d-printing)

### 列印前可以檢查活動零件嗎？

layerling 不模擬運動、關節或流動，但您可以逐一位置檢查零件。{{ui:editor.tool.clearance}} 會顯示每一對零件是否重疊、接觸或過緊。對於會轉動的零件，請用 {{ui:editor.tool.rotationPivot}} 把旋轉中心放到軸線上，在 {{ui:inspector.rotation}} 中輸入角度，然後再次檢查。這樣只能發現您試過的位置上的碰撞。

更多：[檢查間隙](chapter:measuring-and-notes#checking-clearance), [旋轉與設定旋轉中心](chapter:select-and-arrange#rotating-and-setting-the-pivot)

### 列印前如何檢查蓋子是否與盒子密合？

選取蓋子或它的盒子，然後點擊 {{ui:editor.tool.clearance}}。用 {{ui:editor.tool.lid}} 製作的蓋子即使放在盒子旁邊也會有自己的一列：檢查會設想蓋子已蓋在盒子上，並顯示側面最窄的間隙。如果蓋子蓋不上，擋住的部分會顯示為紅色。如果間隙太緊，請用更大的 {{ui:lid.gap}} 重新製作蓋子。旋蓋、卡口蓋、滑蓋，帶鉸鏈、鎖扣或繫帶的蓋子以及分割的蓋子會在清單中標為 {{ui:clearance.kind.unchecked}}；對於這類蓋子，請列印一小對測試件。

更多：[檢查間隙](chapter:measuring-and-notes#checking-clearance)


### 修改盒子之後，要怎麼再修改蓋子？

選取盒子或它所在的群組，再次開啟 {{ui:editor.tool.lid}}：面板會從現有蓋子的設定開始。調整想要的項目，例如 {{ui:lid.slideSide}}，再按下 {{ui:lid.apply}}：蓋子會在原位更新，孔洞和其他部件都保持原樣，不會多出第二個蓋子。只有把盒子本身的群組也取消群組時，才會重新做成一個新蓋子。

更多：[為開口的物體做蓋子](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### 蓋子的鉸鏈與扣具應該選哪一種？

{{ui:lid.hingeStyle}} 下的鉸鏈中，{{ui:lid.hingeStyle.outside}} 開啟角度最大並支援免銷軸 {{ui:lid.hingeSnap}} 卡扣與分割蓋，{{ui:lid.hingeStyle.flush}} 將鉸鏈隱藏於壁內（開啟約 140°），{{ui:lid.hingeStyle.pivot}} 讓內嵌蓋繞兩側銷軸翻轉（約 95°）。小盒子可以用{{ui:lid.hingeDots}}，不需要會斷的銷釘：兩個凸點喀一聲卡進蓋子。{{ui:lid.latchStyle}} 下的扣具中，{{ui:lid.latchStyle.draw}} 拉緊力最強（最適合搭配 {{ui:lid.gasket}}），{{ui:lid.latchStyle.snap}} 直接印於蓋上無散件，卡扣也可用 {{ui:lid.latchInPlace}} 原位一體列印。若以 PLA 列印且經常開合，請選擇不彎折塑膠的 {{ui:lid.latchStyle.turn}}、{{ui:lid.latchStyle.bolt}}、{{ui:lid.latchStyle.slider}} 或 {{ui:lid.latchStyle.hook}}。

更多：[為開口的物體做蓋子](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### 為什麼 layerling 說某個零件放不進印表機？

該零件超出列印板邊緣，或高度超過你所選印表機能列印的高度。這只是提示，可以關閉。請在設定中選擇你的印表機，或用 {{ui:editor.tool.split}} 切開過大的零件。如果不想看到該提示，請點擊其中的 {{ui:status.bedOverhangOff}}。

更多：[零件放不下時](chapter:printing#when-something-does-not-fit)

### 如何依抽屜與印表機尺寸調整並拆分 Gridfinity 底板？

先在 {{ui:workspace.title}} 中選擇你的印表機，開啟 {{ui:prop.gridfinityLargePlate}}（最多 16 × 16 格），再於 {{ui:prop.gridfinityDrawerWidth}} 與 {{ui:prop.gridfinityDrawerDepth}} 輸入抽屜內徑：layerling 會以整格 42 mm 單位與實心邊框填滿抽屜並預留 0.5 mm 間隙。接著點擊 {{ui:inspector.gridfinitySplit}}，沿格線切成可放入列印平台的最少塊數，並以 {{ui:prop.gridfinitySwallowtail}} 燕尾鍵、{{ui:prop.gridfinityClipNotches}} 卡扣或無散件的 {{ui:prop.gridfinityPuzzle}} 拼接口連接。勾選 {{ui:inspector.gridfinitySplitOwnPlates}} 可將每塊置於獨立列印板上，有提供時亦可開啟 {{ui:inspector.gridfinitySplitStaggered}} 或 {{ui:inspector.gridfinitySplitStrips}}。

更多：[Gridfinity](chapter:threads-and-mechanics#gridfinity)

### 為什麼列印件側面的孔頂部會下垂？

水平的孔在頂部需要架橋，線材會在那裡下垂。頂部帶尖角的孔可以避免這點，因為每一層都落在下面一層上。單一個孔：加入{{ui:shape.teardrop}}形狀，設為孔並與零件組成群組。多個孔：開啟{{ui:holePattern.title}}，在{{ui:holePattern.form}}中選擇{{ui:holePattern.form.teardrop}}。

更多：[淚滴孔](chapter:threads-and-mechanics#teardrop-hole)

### 如何讓細銷釘或螺絲孔更結實？

細銷釘常在與零件相接的地方斷裂，因為切片軟體的外壁到那裡就結束了，後面只剩下填充。在零件內部加入極窄的縫隙就能改善：切片軟體會在縫隙周圍產生額外的壁，從外面完全看不出來。針對銷釘，新增兩個厚 0.3 mm 的 {{ui:shape.box}}，在銷釘中央十字交叉，讓它們向上伸入銷釘約 10 mm、向下伸入零件同樣深度。將兩者都設為孔，並與銷釘和零件群組。針對螺絲孔，在周圍套上一個壁厚 0.3 mm 的 {{ui:shape.tube}}，同樣設為孔並群組。縫隙與外表面或螺絲孔之間要留出約 0.8 mm 的材料，也就是 0.4 mm 噴嘴的兩條線寬。縫隙必須在內部保持封閉：在到達任何表面前至少保留 1 mm，因為貫穿的管會從零件中切出一個鬆動的套筒。縫隙需要多寬取決於切片軟體與噴嘴，因此先查看分層預覽。如果那裡沒有出現額外的壁，就把縫隙稍微加寬一點。

更多：[群組](chapter:solids-and-holes#grouping)

### 為什麼模具工具會警告倒扣（undercut），該如何處理？

倒扣是指母模在分模線上方比下方更寬的位置，會導致硬質鑄件無法從硬質模具中脫模。{{ui:editor.tool.mold}} 會在母模上以紅色標出倒扣，並由 {{ui:mold.direction.auto}} 選擇倒扣最少的開模方向（也可用 {{ui:mold.direction.free}} 自由傾斜）。若 {{ui:mold.kind.twoPart}} 仍會卡住，可將 {{ui:mold.parting}} 移至最寬處、旋轉母模、在四周皆有凹陷時改用 {{ui:mold.pieces.four}}，或改選柔性矽膠模（{{ui:mold.kind.box}} 或 {{ui:mold.kind.skin}}）。

更多：[模具與沖模](chapter:edges-and-hollowing#molds-and-dies)

## 關於 layerling

### layerling 是怎麼做出來的？費用是多少？

layerling 由開發者每天全職投入，並與 AI 代理一起開發。一個代理完成一項改動，其他代理獨立地審查它、設法找出錯誤並測試，然後再交回第一個代理去修正。這樣來回要經過很多輪，每一輪都要花很長時間，因為在任何內容發布之前，每一步都要認真檢查。別人為 layerling 貢獻的模組要經過完全相同的檢查，使用者的回報和 pull requests 也一樣：這一切都由 AI 來處理。

layerling 免費、不需要帳號，並且會一直免費。但做出它並不免費：它背後的 AI 代理每個月都要花很多錢，而且 layerling 是一份全職工作，也得養活做它的人。一筆[小額捐款](support:)可以幫忙支付這一切：AI 的工作、伺服器和開發者的時間。

更多：[自行執行](chapter:offline-and-install#running-it-yourself)

### layerling 免費嗎？我可以販售用它設計的東西嗎？

layerling 是採用 AGPL-3.0 授權的自由軟體，不需要帳號。這項授權針對的是程式本身：任何人修改 layerling 並透過網路提供給他人使用，也必須提供原始碼。它對你製作的模型不設任何條件。你匯入的字型和模型保留各自的授權。

如果你想支持這個專案，一筆[小額捐款](support:)可以幫忙分擔伺服器和開發費用。捐款完全自願，layerling 裡的任何功能都不取決於它。

更多：[自行執行](chapter:offline-and-install#running-it-yourself)

### 我可以在學校班級中使用 layerling 嗎？

可以。在 layerling.com 上或安裝為離線應用程式後，班級不需帳號或登入即可開始；{{ui:workspace.simpleMode}}（`?mode=simple`）會為低年級學生精簡工具列，{{ui:workspace.classicLook}} 與 Tinkercad 的格線及打光一致，而起始 `.lyl` 檔案可以攜帶逐步[備註](chapter:measuring-and-notes#notes)與[{{ui:editor.attachments}}](chapter:files-and-saving#attachments)。若你在校園網路或雲端伺服器上自行架設 layerling，`LAYERLING_SHARED_PROJECTS_DIR` 搭配 `LAYERLING_NEW_DESIGNS_ON_SERVER=always` 會把所有設計儲存在伺服器上，學生可透過 {{ui:dashboard.openCopy}} 開啟範本，而位於 Basic Auth 或學校 SSO 後方的 `LAYERLING_USER_HEADER` 則會把每位學生隔離到伺服器上的 `.users/<user>/` 資料夾中。
設定 `LAYERLING_TEACHERS` 後，其中列出的教師還會看到 {{ui:shared.studentsFolder}} 資料夾，並能以副本方式開啟每位學生的設計，不會改動學生的檔案。

更多：[在學校與課堂中使用 layerling](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### 怎樣回報錯誤或提出需求？

頁尾的 {{ui:editor.bugReport}} 會儲存一個 ZIP，裡面有該設計和一段關於版本、網址與瀏覽器的簡短文字；其中沒有個人資料，但如果你使用的是自己的副本，報告中會包含其網址。請把它附在論壇或 GitHub 的討論區裡。兩處都歡迎提問和許願。

更多：[回報問題](chapter:files-and-saving#reporting-a-bug)和[說明與回饋](chapter:offline-and-install#help-and-feedback)

### 在哪裡可以下載 layerling 的標誌？

圖形標誌、適用於淺色與深色背景的文字標誌，以及應用程式圖示，都可以在[標誌頁面](/logos.html?lang=zh-tw)下載，提供 SVG、透明背景 PNG 和一個完整的 ZIP 壓縮檔。歡迎在介紹 layerling 的影片、教學、文章或論壇貼文中使用。同一頁面還提供個人檔案橫幅（例如用於 MakerWorld），以及可放在模型照片角落的「Made in layerling.com」徽章。

更多：[說明與回饋](chapter:offline-and-install#help-and-feedback)
