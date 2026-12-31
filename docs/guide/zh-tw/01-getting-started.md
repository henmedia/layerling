---
title: 快速上手
summary: 五分鐘內從一張空白頁面做出第一個 3D 列印零件，不需帳號，也不必安裝任何東西。
---

layerling 是一款直接在瀏覽器中執行的 3D 列印設計程式。你用簡單的形狀搭出零件，在上面挖孔，把邊緣修圓，再交給切片軟體。不必安裝，也不必註冊。你完成的設計留在自己的電腦上。

![layerling 的起始頁：最上方是「建立新的 3D 設計」，下方是你的設計與快速指南。](shot:start-page)

## 建立設計

開啟 [layerling.com](https://layerling.com/)。在起始頁點擊 {{ui:dashboard.createDesign}}。編輯器會開啟一個空白的工作平面，也就是所有東西成形所在的格線。

如果你已經有想接著做的檔案，請用 {{ui:dashboard.importGeometry}}。它支援 layerling 設計（`.lyl`），也支援 STL、OBJ、3MF、STEP、SVG、DXF、PNG 或 JPG 檔案。也可以把檔案從檔案管理員拖到起始頁上。

你所有的設計之後都會出現在起始頁，並附有預覽圖。這些設計存放在瀏覽器的儲存空間，每次變更後自動儲存，所以沒有儲存按鈕。**layerling 不對存放在瀏覽器裡的設計負責。** 瀏覽器可能故障，瀏覽器更新也可能帶來問題，所以請不時用起始頁的 {{ui:dashboard.backupAll}} 備份設計，或把它們存成檔案。備份可以用 {{ui:dashboard.restoreBackup}} 還原。如何把設計打包成檔案並轉交他人，見[檔案與儲存](chapter:files-and-saving)。 如果想要一個提醒，請在設定（標題列中的齒輪）中開啟{{ui:workspace.confirmTabClose}}：之後在關閉或重新整理有開啟設計的分頁之前，瀏覽器會先詢問。這項設定對此瀏覽器中的每個設計都有效。

## 編輯器一覽

![標示了各區域的編輯器：上方是功能區，左側是視圖立方體，其下是檢視列，旁邊是狀態訊息與物件清單，右側是所選形狀的屬性。](shot:editor-areas)

- **上方**是**功能區**。它依任務分類：{{ui:editor.group.clipboard}}、{{ui:editor.group.history}}、{{ui:editor.group.shapes}}、{{ui:editor.group.visibility}}、{{ui:editor.group.combine}}、{{ui:editor.section.mirrorPattern}}、{{ui:editor.section.splitShape}}、{{ui:editor.section.edgesWalls}}、{{ui:editor.section.surface}}、{{ui:editor.group.arrange}}、{{ui:editor.group.print}} 與 {{ui:editor.group.file}}；{{ui:editor.group.help}} 位於其上方的標題列，分頁旁的小房子圖示可回到起始頁，旁邊的加號按鈕（{{ui:dashboard.createDesign}}）可直接開始一個新設計。視窗太窄、放不下所有群組時，最少用的群組會收進一個寫著群組名稱的按鈕，下方掛著一個群組顏色的小箭頭：指向或點按它，它的工具就在下方展開。收起的 {{ui:editor.group.history}} 是例外：它的按鈕就是 {{ui:editor.tool.undo}} 本身，只有下方的箭頭才會開啟 {{ui:editor.tool.redo}} 與其餘工具。{{ui:editor.group.shapes}} 按鈕下也掛著同樣的箭頭：滑鼠在箭頭上停一下，形狀庫就會打開；滑鼠離開後不久它會再關上，除非你點了按鈕、在庫裡操作過或把它釘住。右上角放大鏡左邊的圖釘則讓所有群組保持展開。將滑鼠移到圖示上就能看到名稱，灰色的也一樣；{{ui:interactiveHelp.title}}（{{ui:editor.group.help}} 下的問號，或 Shift+F1）點一下就能解釋任何圖示，並帶你到本指南中對應的小節。凡是看到小問號的地方，例如形狀的設定裡、形狀庫中或工具視窗裡，它都會直接帶你到本指南對應的章節。灰色的圖示還會說明它在等什麼，例如 {{ui:editor.needs.oneBody}} 或 {{ui:editor.needs.locked}}。找不到某個工具？按 [[Ctrl]]+[[K]] 並輸入它的名稱；空白設計會在檢視底部提醒你。
- **中間**是工作平面。你在這裡放置形狀、把它們拉成想要的樣子，並看到結果。
- **右側**會顯示所選形狀的**屬性**：顏色、尺寸、位置，以及構成該形狀的其他內容。輸入數字比拖曳更精確。
- **左側**是檢視列，上方是視圖立方體。它們帶你在場景中移動，詳見[視圖與工作平面](chapter:view-and-workplane)。
- **檢視列旁邊**會開啟**物件清單**（[[Ctrl]]+[[Shift]]+[[O]]），列出設計中的所有形狀。詳見[選取與排列](chapter:select-and-arrange)。
- **視圖左上角**會出現**狀態訊息**，在 layerling 有話要告訴你時顯示，例如某個工具正等著你做什麼。沒有要說的，它就不出現。 在合併等步驟之後，它會簡要說明剛才做了什麼，並提供{{ui:shortcuts.undo}}；在設定中關閉{{ui:workspace.showStepNotices}}即可不再顯示這些提示。
- **工具視窗**會在你啟動圓角、陣列或抽殼等工具時，於工作平面上方開啟。擋住內容時，拖曳標題列把它移開。
- **最上方**可以切換 {{ui:editor.modeGeometry}} 與 {{ui:editor.modeSketch}}、重新命名設計，並選擇語言與配色方案。

## 工作區周圍的按鈕

將滑鼠移到按鈕上就能看到名稱。如果不確定某個按鈕的作用，先點擊 {{ui:interactiveHelp.title}}（位於 {{ui:editor.group.help}} 區域，[[Shift]]+[[F1]]），再點那個按鈕。以下是詢問度最高的幾個。

### 貼上

{{ui:editor.tool.paste}}（[[Ctrl]]+[[V]]）會把用 {{ui:editor.tool.copy}} 複製的內容加入設計。{{ui:common.duplicate}} 則一步完成複製與貼上。 貼上時，每個零件會放在原位置稍旁邊一點。來自其他程式的零件可能落在離平台很遠的地方，為此設定中 {{ui:workspace.controls}} 下有 {{ui:workspace.pasteCentered}}：貼上時，這些零件會一起放到工作平面中央並落在上面。要貼上到某個位置，在那裡按右鍵並選擇 {{ui:contextMenu.pasteHere}}，或把指標指向那裡並按 [[Ctrl]]+[[Shift]]+[[V]]。各零件會一起以中心對準該位置，並立在工作平面上。啟用{{ui:inspector.snapGrid}}時，兩種方式都依格線間距放置：位於格線上的零件，其副本也位於格線上。

### 刪除

{{ui:common.delete}}（[[Del]]）會移除所選形狀。{{ui:editor.tool.undo}} 可以把它們找回來。

### 取消群組

{{ui:editor.tool.ungroup}}（[[Ctrl]]+[[Shift]]+[[G]]）會把所選群組重新拆成組成它的那些形狀。由包含多個獨立輪廓的草圖產生的實體也能這樣拆開，每個輪廓成為一個獨立實體，各自保留自己的草圖。

### 工作區設定

{{ui:editor.workspaceSettings}} 會開啟工作區的設定：單位、平台大小、印表機、格線、顏色、光源等。詳見[視圖與工作平面](chapter:view-and-workplane)。

### 主題

最上方的 {{ui:common.theme}} 決定 layerling 的外觀：跟隨系統、淺色、銀灰、深色或石墨色。

### 重新命名設計

= {{ui:dashboard.nameAndDescription}}開啟一個視窗，同時編輯設計的名稱與說明。

{{ui:editor.renameProject}}：最上方名稱旁邊的鉛筆圖示。輸入新名稱並按 [[Enter]]。旁邊的{{ui:dashboard.nameAndDescription}}按鈕會開啟一個視窗，名稱和說明都在其中。

### 設計名稱

設計的名稱（{{ui:confirm.projectName}}）位於最上方。點擊它、輸入，按 [[Enter]] 即可保留該名稱。

### 顯示選項

{{ui:editor.visibilityOptions}}，也就是眼睛圖示旁的箭頭，裡面是你可以顯示或隱藏的內容：物件清單、你隱藏的所有東西、選取項目以外的所有東西（{{ui:contextMenu.hideOthers}}）、備註，以及列印的懸垂。詳見[選取與排列](chapter:select-and-arrange)。

### 隱藏所選

{{ui:editor.tool.hideSelected}}（[[Ctrl]]+[[H]]）會隱藏所選形狀。它們仍留在設計與物件清單中；{{ui:editor.visibilityOptions}} 可以讓它們重新顯示。

### 搜尋命令

{{ui:palette.open}}：輸入你要找的東西，一個工具、一個形狀或一項設定，然後點擊結果。

### 隱藏檢視列

{{ui:camera.hide}} 會收起左側的檢視列，讓工作區更寬敞；{{ui:camera.show}} 會把它們叫回來。

### 吸附網格

屬性面板底部的 {{ui:inspector.snapGrid}} 是移動與調整尺寸時吸附的步距。旁邊的小開關 **mm | in** 用來切換單位。詳見[視圖與工作平面](chapter:view-and-workplane)。

### 單位與比例

{{ui:inspector.snapGrid}} 旁的開關 **mm | in** 會為這份設計更改單位、平台格線與吸附步距。當設計中包含積木或正在使用 **stud** 單位時，旁邊還會出現第三個按鈕 {{icon:BrickUnitIcon}}。目前單位的按鈕會顯示你在設定中選擇的比例（以 cm、m 或 ft 取代 mm 或 in），其提示文字會列出完整比例，例如 1:10（公分）。

### 頁尾

視窗底部：{{ui:dashboard.sponsor}} 通往可以贊助本專案的頁面；{{ui:dashboard.userGuide}} 開啟本指南；{{ui:dashboard.faq}} 開啟其中的常見問題頁面；{{ui:dashboard.forum}} 通往提問、分享想法與回報錯誤的地方（GitHub 上的討論區，德語使用者則是 drucktipps3d 論壇）；**Facebook** 通往那裡的使用者社群；{{ui:editor.bugReport}} 會產生一份回報錯誤用的 ZIP；**GitHub** 通往 GitHub 上的專案，版本號則會開啟版本說明。法律聲明與隱私權政策的連結，屬於你所使用的那份 layerling 的營運者。在開始頁面，{{ui:dashboard.shortcutsLink}}會開啟鍵盤快速鍵清單，版權資訊與隱私權政策位於下方的小行中，在商標說明旁邊。開始頁面上 **Facebook** 旁邊的 **Logos** 可開啟標誌、個人檔案橫幅和徽章的下載頁面。

### 專注模式

= 隱藏標題列與頁尾以騰出更多工作空間；點擊精簡專注列中的退出按鈕或按 [[Ctrl]]+[[Shift]]+[[F]] 即可恢復。

在小螢幕上，{{ui:focusMode.enter}}把標題列和頁尾讓給工作區：右上角帶兩個向外箭頭的按鈕、[[Ctrl]]+[[Shift]]+[[F]] 或命令搜尋都可以開啟它。功能區上移，檢視一直延伸到視窗邊緣。功能區下方的小工具列保留了返回起始頁的房子圖示、用於{{ui:dashboard.createDesign}}的加號按鈕、{{ui:editor.modeGeometry}} 和 {{ui:editor.modeSketch}} 分頁、放大鏡、設定以及帶兩個向內箭頭的按鈕（用於退出專注模式）；拖動小工具列的把手可以把它移到別處，雙擊把手可放回原位。layerling 會在此瀏覽器中記住這個選擇；當瀏覽器佔滿整個螢幕（F11）時，會自動進入專注模式。
該列也會顯示設計的名稱；點一下即可在不離開專注模式的情況下重新命名設計。
將滑鼠指標在視窗底邊稍作停留，頁尾就會浮現於檢視上方；移開後片刻又會隱藏。

### 預覽與簡報

想不受編輯器干擾地檢視模型時，按 [[Ctrl]]+[[Alt]]+[[P]] 開啟{{ui:viewMode.preview}}：功能區、標題列、頁尾、物件清單、屬性和相機列都會隱藏，帶格線的工作平面和視圖方塊保留。按 [[Ctrl]]+[[Alt]]+[[F]] 開啟{{ui:viewMode.presentation}}：只留下模型，沒有工作平面和選取，瀏覽器全螢幕顯示，適合展示設計或擷取乾淨的螢幕畫面。再按同一鍵、[[Esc]] 或右上角的按鈕即可恢復原狀；兩者也都在命令搜尋中。在開啟的草圖中也可使用：預覽中可以繼續繪製，[[Esc]] 先結束線條、工具和選取，然後才結束視圖；簡報只顯示圖形，可以移動和縮放，沒有轉盤。 在簡報中，按 [[T]] 或點選 {{ui:viewMode.turntable}} 按鈕，視圖會繞模型緩慢旋轉，適合展示或錄製簡短的螢幕影片；用滑鼠拖曳可暫停。有多個列印平台時，轉盤會繞目前平台上的零件旋轉；離開簡報時，會回到先前的視角與縮放。旁邊的 {{ui:viewMode.save}} 會把完整的一圈做成可以傳送的檔案，例如傳給客戶：12 秒的影片，或在許多郵件和論壇中自動播放的動態 GIF。它從目前看到的角度和縮放開始，只顯示模型，並以設計的名稱命名；按 [[Esc]] 取消。{{ui:viewMode.background}} 為簡報設定單獨的顏色，讓白色或很淺的零件更醒目：可選現成的顏色、色彩區域中的任意顏色，或輸入十六進位值。所選顏色會保留到下次，也用於儲存的檔案，而編輯器的背景不變；{{ui:viewMode.backgroundEditor}} 可恢復原樣。草圖則顯示在其圖紙的顏色上。{{ui:viewMode.text}} 可在模型旁的角落放幾行文字，例如名稱、客戶和日期，顏色可自選，背後可帶或不帶底框。儲存的檔案中也會包含這些文字。它們屬於該設計，會隨 `.lyl` 檔案一起傳遞，收到檔案的人都能看到。{{ui:viewMode.explode}} 用滑桿把零件拉開，顯示它們如何組裝：選擇 {{ui:viewMode.explodeAll}} 時從中心向外，否則沿 X、Y 或 Z 移動。沿一個軸時，第一個零件留在原處，其他零件依疊放的順序逐一離開；對外殼來說就是 Z，上方依序是電路板、蓋子和螺絲。綁定中的零件分別移動，群組作為一個零件移動。儲存的檔案依滑桿的位置顯示零件。設計不會改變，每次簡報都從 0 % 開始。

![預覽模式：只剩下帶格線的工作平面、視圖立方體與模型，右上角有「結束預覽」按鈕。](shot:preview-mode)

## 你的第一個零件

以下用一個帶孔的立方體作範例。

1. 點擊功能區中的 {{ui:editor.addShape}}，然後選 {{ui:shape.box}}。形狀會跟著滑鼠指標移動。在工作平面上點一下就能放下。
2. 在右側設定尺寸，例如長 40 mm、寬 40 mm、高 20 mm。
3. 用同樣的方式在中央放一個 {{ui:shape.cylinder}}，直徑 14 mm、高 30 mm。它要比立方體高，才能貫穿整個立方體。
4. 選取圓柱體，點擊右側的 {{ui:inspector.hole}}。它會變成半透明：實體變成了一個挖除材料的工具。
5. 同時選取兩個形狀，點擊 {{ui:editor.tool.group}}。立方展現了一個孔。

![圓柱體是孔，並從立方體頂部突出來。](shot:hole-before)

![群組之後，立方體上有了一個孔。](shot:hole-after)

孔、槽與凹槽就是這樣做出來的。[實體與孔](chapter:solids-and-holes)一章有詳細說明。

## 上次造訪後的新內容

= 依最新版本優先的順序開啟各版本的新增功能清單。

更新之後再次開啟 layerling 時，起始頁上會有一張卡片列出你上次造訪以來新增的內容：從那時起的每個版本，最新的排在最上面。隔了很久才回來，就在卡片裡向下捲動。在這些版本下方，{{ui:whatsNew.earlier}} 會把上次造訪之前的版本也加進來。用 {{ui:whatsNew.dismiss}} 關掉它，它就會一直消失到下次更新。起始頁頁尾的 {{ui:whatsNew.footerLink}} 隨時可以再次顯示最新的新增內容。在編輯器中，右上角 {{ui:editor.guide}} 旁邊的 {{ui:whatsNew.footerLink}} 按鈕或命令搜尋會打開同一份清單；你試用新功能時，它一直開在設計旁邊。瀏覽器會記住你上次看到的版本，關於你的任何資訊都不會離開瀏覽器。

有時上方還會出現第二張卡片：layerling 作者的通知，例如關於回覆會變慢的休息期。它只在指定的日子裡顯示，{{ui:announcement.hide}} 可將其隱藏。有些通知（例如節日問候）在最初幾天會一直顯示，之後才能隱藏。

在自己電腦或伺服器上執行的 layerling 副本中，「有可用更新」的提示會有一個按鈕 {{ui:update.previewShow}}，讓你在安裝前先看這次更新帶來什麼。只有在你按下按鈕時，清單才會從 GitHub 取得。

## 從設計到列印

零件做好後，點擊 {{ui:editor.export}}，選擇 STL 或 3MF 並下載檔案。用你的切片軟體開啟它，例如 Bambu Studio、PrusaSlicer、OrcaSlicer 或 Cura。如果在設定中選好印表機，你在建模時就能看出零件是否放得下列印平台。詳見[列印](chapter:printing)。

> **提示：** 如果你來自 Tinkercad，會很快上手：平台、形狀、實體與孔、群組、對齊與鏡像的用法幾乎相同。新的東西主要是倒角與圓角、抽殼、螺紋與草圖。 你自己的 Tinkercad 設計也可以帶過來，見 [檔案、儲存與分享](chapter:files-and-saving)。
