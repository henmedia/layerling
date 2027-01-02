---
title: 為 3D 列印做準備
summary: 選擇自己的印表機、在零件放不下時收到警告，以及正確擺放零件。
---

## 選擇印表機

開啟設定（標題列裡的齒輪圖示，{{ui:editor.workspaceSettings}}），切換到 {{ui:workspace.workplane}} 區段。在 {{ui:workspace.printer}} 下，可以從超過 230 種常見機型的清單中選擇自己的印表機，包括 Bambu Lab、Prusa、Creality、Anycubic、Elegoo 等眾多品牌。

![已選擇印表機的工作平面設定。列印平台與最大列印高度來自切片軟體的設定檔。](shot:settings-workplane)

會發生三件事：

- 工作平面會採用列印平台的尺寸。
- 工作平面的角落會顯示印表機名稱與其成型空間。如果這些文字擋住視線，可以用 {{ui:workspace.showPlateLabels}} 關閉（在 {{ui:workspace.workplane}} 下）；左前方的設計名稱也一樣。使用 Bambu Lab H2D、H2D Pro、H2C 或 X2D 時，列印板上也會以陰影標出兩個噴嘴中只有一個能到達的長條區域。
- 零件放不下時，layerling 會**警告**。想把零件放在平台旁而不出現提示，請在{{ui:workspace.workplane}}中關閉{{ui:workspace.warnBedOverhang}}；匯出時仍會警告。點擊提示中的 {{ui:status.bedOverhangOff}} 效果相同。

大多數印表機設定來自 OrcaSlicer。如果不想使用印表機，選擇 {{ui:workspace.printerNone}}。也可以手動設定工作平面的尺寸。

FLSun、SeeMeCNC 等品牌的三角洲（Delta）印表機以及 Anycubic Predator 使用圓形列印平台。選擇這類印表機後，工作平面也會變成圓形，寬度與平台相同；物件一旦超出邊緣就算太大。圓形物件依自身輪廓量測，而不是依包圍它的方框，所以幾乎和平台一樣寬的圓柱體也放得下。

## 零件放不下時

伸出列印平台邊緣的實體會被標示。訊息會指出是哪幾側超出、超出多少。零件**太高**時也一樣：高度從最低的實體算起，就跟切片軟體把模型放下的方式一樣。

![這個長方體比 Bambu Lab A1 mini 的列印平台還寬。底部的訊息說明了超出多少。](shot:printer-overhang)

警告不會阻止你繼續操作。它只是提示，免得你到了切片軟體裡才發現零件太大。太大的零件通常可以分割：用 {{ui:editor.tool.split}} 切成兩半，分別列印。

點一下訊息中的{{ui:status.bedOverhangMove}}按鈕，超出側邊的實體會放回列印板上，避開板上的其他東西；按 [[Ctrl+Z]] 復原。

如果刻意把零件停放在平台旁邊，點擊訊息中的小叉。警告就會對這些實體消失。一旦其中一個重新放得下、之後又被你移出去，或者有別的實體伸出，訊息就會再次出現。隱藏的實體永遠不列入計算，所以把停放的零件隱藏起來也同樣有效。

## 正確擺放零件

零件在平台上的擺放方式，決定它的強度與外觀。{{ui:editor.group.arrange}} 區段中的兩個工具可以幫上忙：

- {{ui:editor.tool.layFlat}}：點擊一個面，零件就會以該面朝下平放。一鍵找到最佳列印方向。
- {{ui:editor.tool.dropToWorkplane}}（[[D]]）：零件懸在空中時，把它放回工作平面。

關於方向，有幾條經驗法則：

- 大平面朝下。這樣黏得最牢。
- 細長且受力的零件，擺放時不要讓層紋與受力方向垂直。層與層之間是最弱的方向。
- 避免超過 45° 的懸垂，或在切片軟體中為它加上支撐。

## 尋找懸垂

在眼睛圖示旁的下拉選單（{{ui:editor.visibilityOptions}}）中，**顯示懸垂**會開啟懸垂標示。所有向下傾斜超過 45° 的面都會以紅白斜線標示——那裡就是印表機會需要支撐的地方。貼在平台上的面不會被標示。如此一來，在設計時就能看出球體、拱形或水平孔能否不加支撐列印；[淚滴孔](chapter:threads-and-mechanics)正是為此而設。轉動零件，或用 {{ui:editor.tool.layFlat}} 讓它以另一個面朝下，斜線會立刻跟著更新。

印表機應付得了多陡的斜面，可在設定的 {{ui:workspace.appearance}} 下調整：從 30°（保守）到 70°（適合散熱良好的印表機）。位於另一個實體內部或搭在其上的面可能仍顯示斜線，但不計入視圖下方的數字，也不計入列印檢查：它會作為那個實體的內部被列印出來。

## 傾斜零件的支撐肋

以一條稜邊傾斜列印的零件（例如 45°）往往完全不需要支撐：它的面夠陡。但它立在一條細稜上，可能會倒。{{ui:supportRib.title}} 可以撐住它：在它的下表面下方留一點間隙立起一條薄肋，站在橢圓底座上，再用細小的連接橋把零件固定住。請先把零件轉到稜邊上，讓它立在列印板上。

![以 45° 傾斜立著列印的平板，由下表面下方的支撐肋撐住。](shot:support-rib)

1. 選取零件，在功能區的 {{ui:editor.section.splitShape}} 群組中點擊 {{ui:supportRib.title}}，或在零件上按右鍵，或用 [[Ctrl]]+[[K]] 尋找。
2. 點擊下表面上要放支撐肋的位置。該面必須朝下、傾斜 15° 到 75°，並一直延伸到列印板；支撐肋從你點擊處沿該面筆直向下。如果零件的底部稜邊已倒圓或倒角，該面可以在列印板上方最多 3 mm 處結束：請點擊圓角上方的平面。
3. 依照切片軟體設定 {{ui:supportRib.nozzle}}、{{ui:supportRib.layerHeight}} 和 {{ui:supportRib.firstLayer}}。支撐肋厚度為兩條噴嘴線寬，與零件的間隙為半條線寬；每個連接橋寬一條線、高正好一層，並落在列印的某一層上，因此切片軟體會把它印成一條細線，能乾淨地折斷。{{ui:supportRib.height}} 表示支撐肋沿該面向上到達多高（開始時為一半），{{ui:supportRib.bridgeSpacing}} 表示連接橋之間的距離，以整層計。
4. 在 {{ui:supportRib.more}} 中可以手動設定厚度、間隙、連接橋寬度和底座厚度（在此之前它們跟隨噴嘴和層高），以及底座寬度、底部和頂部的圓角。當{{ui:supportRib.bridgeGap}}大於 0 時，連接橋不再伸入零件，而是在零件前這麼遠處停止（在層內量測）：切片軟體會把每座橋列印成獨立路徑，它靠線條的擠壓托住零件，取下時不留痕跡（半條線寬，即 0.4 mm 噴嘴的 0.2 mm，是不錯的起點）。同時加大{{ui:supportRib.gap}}，讓連接橋仍然跨過其中一段。
5. {{ui:supportRib.apply}} 加入支撐肋。勾選 {{ui:supportRib.bundle}}（初始為開）時，支撐肋與零件綁定在一起：它們一起移動，作為並排的兩個實體進入切片軟體，列印時由連接橋連接。

支撐肋是網格實體：要修改它，請刪除後重新建立。每次使用產生一條支撐肋；建立前要改選另一面請點擊 {{ui:supportRib.repick}}，要更多支撐肋請再次開啟此工具，或用 {{ui:editor.tool.array}} 重複該支撐肋。支撐肋不能伸入零件的任何地方，零件也必須立在列印板上，否則視窗會說明原因。你的設定會保存在這個瀏覽器中，供下一條支撐肋使用。

{{ui:clearance.title}}和{{ui:printCheck.title}}認得支撐肋：連接橋伸入零件，支撐肋和連接橋很薄、以一層的高度跨過間隙，這些都是有意為之，不會回報。用 layerling 1.148.0 製作的支撐肋還沒有這個標記；重新建立一次，檢查就會略過它。

## 壁厚、間隙與倒角

- 壁厚至少要有兩條擠出線的寬度，也就是使用 0.4 mm 噴嘴時要有 0.8 mm。結構結實的零件需要 1.2 到 2 mm。
- 兩個零件互相配合的地方需要間隙：通常為 0.2 到 0.4 mm，視印表機而定。列印大件之前，先做一組小測試件。
- 很多人會把貼在平台上的底邊稍微倒角。這樣可以避免第一層向外擴散（「象腳」）。

## 印表機間隙：配合測試

每台印表機列印出的孔都比圖面略小、銷釘比圖面略粗，而且各有各的偏差，所以兩個列印件之間需要多少間隙，起初只能靠猜。不如量一次：在設定的{{ui:workspace.workplane}}下，{{ui:workspace.fitTestMake}}會在平台上放一個配合測試件。它是一塊 60 × 20 × 4 mm 的板，上面有七個孔，都用於同一根 5 mm 銷釘，每個孔按 5 mm 加兩倍的 0.05、0.10、0.15、0.20、0.25、0.30 或 0.40 mm 繪製，旁邊凸印著數值；另外還有這根 5 mm 銷釘本身，立在板旁邊，頂端有一個小倒角。它由一般形狀組成，所以可以和平台上的其他零件一起列印，不需要支撐。

![{{ui:fitTest.name}}](shot:tool-fit-test)

在熱床前後移動的印表機上，又高又細的銷釘無論加不加裙邊，都可能晃動脫落，或底部印得起波紋。建立配合測試前勾選 {{ui:workspace.fitTestBase}}：銷釘會立在一塊黏住熱床的 10 mm 小板上。它不碰底座凹槽的壁，而是立在槽底的一個小凸塊上；列印後來回掰動銷釘即可掰下。

依它擺放的樣子列印，然後把銷釘有倒角的一端朝前，從最緊的孔開始依序插入。**銷釘仍能轉動的最緊的那個孔**就是你的印表機的間隙。在{{ui:workspace.printerPlay}}中輸入這個數字，或在輸入框下方的數值中點選它。間隙以每側計，單位為公釐，瀏覽器會為所有設計保存它；輸入框空白表示尚未量測。
如果有多台印表機，請先在 {{ui:workspace.printer}} 中選擇要用的那台：每台印表機都保存自己的間隙，新的使用從設計所設印表機的間隙開始。沒有自己間隙的印表機使用未選擇印表機時設定的間隙。

從此以後，新的使用都會以這個間隙而不是內建數值為起點：{{ui:editor.tool.lid}}工具中的{{ui:lid.gap}}和{{ui:lid.hingePinPlay}}，新建{{ui:shape.dovetail}}、{{ui:shape.profileBar}}、{{ui:shape.snapFit}}、{{ui:shape.bearing}}、{{ui:shape.egg}}、{{ui:shape.foldingHandle}}、{{ui:shape.frenchCleat}}、{{ui:shape.drawerCabinet}}和{{ui:shape.energyChain}}的間隙，以及 U 形槽{{ui:prop.uChannelLid}}的間隙，新建螺帽或螺紋孔的{{ui:prop.clearance}}——取間隙的兩倍，因為它是整個直徑上的餘量——以及{{ui:editor.tool.clearance}}中的{{ui:clearance.threshold}}。{{ui:editor.tool.split}}中所有連接件的{{ui:split.connectorClearance}}也是如此。{{ui:editor.tool.jigsaw}}中的{{ui:jigsaw.play}}也從該值開始。{{ui:editor.tool.adapter}}中的{{ui:adapter.joinGap}}和{{ui:shape.lightLetters}}中的{{ui:lightLetters.clearance}}也是如此。壁{{ui:shell.direction.outward}}生長時，{{ui:editor.tool.hollow}}中的{{ui:cutOut.clearance}}也從該值開始。只要這樣的欄位仍保持該數值，旁邊的「{{ui:printerPlay.fromFitTest}}」就會說明這個數字的來源。一體列印的鉸鏈和{{ui:editor.tool.flexi}}工具的關節保持 0.4 mm：一體列印時，它們的縫隙在層與層之間也必須保持開啟，而單獨列印的銷釘量不出這一點。壓入磁鐵（{{ui:editor.tool.split}}的磁鐵除外）或 Gridfinity 鍵的餘量，以及為買來的插座或電路板留的餘量，也都保持各自的數值。設計中已有的實體永遠不會改變，你開啟的設計也不會。

## 在紙上檢查尺寸

需要與其他東西配合的零件（風扇、電路板、螺絲孔配置），在 3D 列印前可以先在紙上快速檢查。印一張紙只要幾秒；試印件要花時間和線材，尺寸不對還得重印。

1. 選取零件，按一下 {{ui:editor.export}}，選擇 **2D** 格式，再選 PDF。
2. 在 {{ui:export.drawing.paper}} 中選擇印表機裡的紙張，A4、A3、US Letter 或 US Tabloid。較大的圖紙會分到多頁上。
3. 以 100 % 或「實際大小」列印，不要選「符合頁面」。
4. 用尺量一個總尺寸。如果與旁邊的數字一致，列印就是真實比例：把實物放上去比對。

紙張無法顯示 3D 印表機的偏差：塑膠會略微收縮，孔會偏緊。上面的配合測試可以看出這一點。關於圖紙的更多內容見 [檔案、儲存與分享](chapter:files-and-saving)。

## 檢查列印

{{ui:editor.tool.printCheck}} 位於 {{ui:editor.group.print}} 中 {{ui:editor.tool.clearance}} 的旁邊。它檢查選取的物件；沒有選取任何物件時，檢查所有可見物件，並在一個視窗中說明列印時會出什麼問題。五行檢查中，沒發現問題的顯示為綠色，發現問題的顯示為橘色，並說明是什麼、在哪裡：

- **{{ui:printCheck.thin.title}}**：比噴嘴兩條線更薄的地方——0.4 mm 噴嘴時為 0.8 mm。切片軟體會省略這樣的壁，或只列印成一條脆弱的線。在視窗頂部的{{ui:printCheck.nozzle}}中選擇你的噴嘴（0.2 到 0.8 點一下即可，其他尺寸填在輸入框中）。過薄的地方會在實體上塗成帶淺色網格的紅色，這一行會列出最薄處以及過薄表面的面積。小於 1 mm² 的地方和尖銳邊緣（例如楔形的稜邊）不計入。
- **{{ui:printCheck.floating.title}}**：既不接觸平台也不接觸其他零件（容差 0.05 mm）的實體或實體中分開的部分。它會被列印在半空中。放在一個立著的零件上的零件沒有問題。完全位於工作平面以下的零件也會列在這裡：它不會被列印出任何部分。
- **{{ui:printCheck.contact.title}}**：平台上第一層相對其高度很小的零件，例如球體或尖端朝下的圓錐。它在列印時可能脫落。當每公釐高度對應的立足面（在平台上方 0.1 mm 處量測）小於 0.5 mm² 時發出警告：球體總是低於這個值，10 mm 的立方體為 10。
- **{{ui:printCheck.overhang.title}}**：與**顯示懸垂**相同的數值，使用那裡設定的角度。
- **{{ui:printCheck.openMesh.title}}**：有開放邊、或有三個以上面共用的邊的匯入網格。切片軟體只能猜測這種網格的內部在哪裡。
  若開口較小或為小型平面縫隙，{{ui:printCheck.openMesh.closeHoles}} 會在一次復原步驟中將其封閉，並檢查網格是否已封閉；大型開口保持不變。

![右側壁只有 0.6 mm 厚的托盤：列印檢查把它塗成紅色，並在視窗中列出。](shot:print-check)

點選某一行的{{ui:printCheck.show}}會把相機移到那裡；它會選取懸空的零件、接觸過少的零件和開放網格，對於懸垂則會開啟**顯示懸垂**。某個發現項目正在顯示時，它的按鈕會變為{{ui:printCheck.hide}}，點選即可再次隱藏，這樣就能單獨查看一個發現項目。過薄的壁從一開始就會顯示。關閉視窗時，**顯示懸垂**會恢復為檢查之前的開啟或關閉狀態（如果期間手動切換過，則保持不變）。互相重疊的實體會合併後再檢查，就像切片軟體合併它們那樣。如果視窗開啟時修改了設計，會顯示{{ui:printCheck.stale}}；點選它或{{ui:printCheck.checkAgain}}即可。[[Esc]] 關閉視窗。設計本身不會改變。AI 可以用 `layerling_check_print` 做同樣的檢查。這個視窗只做檢查，不會列印或儲存任何內容：要列印，請用 {{ui:editor.group.file}} 群組中的 {{ui:editor.export}} 為切片軟體匯出模型。視窗中的 {{ui:printCheck.openExport}} 會關閉檢查並開啟匯出。

### 列印分析與分層檢視

{{ui:editor.tool.layerCheck}} 位於 {{ui:editor.tool.printCheck}} 旁邊，更進一步：它把選取的物件（或所有可見物件）切成印表機逐層列印的層，並把每一層與下面一層比較，一次完成。你不必逐層翻看來尋找問題：視窗會列出它的**發現項目**，先是問題（紅色），再是提示（黃色），由下往上排列。每一行說明位置與嚴重程度，例如「第 83–97 層（16.6–19.4 mm）：懸垂 62°，1.4 cm²」，以及怎樣補救。連續多層在同一位置有相同問題時，合併為一個發現項目。

![球體的列印分析。](shot:layer-view)

在查看各層之前，它先檢查整體：伸進列印平台的零件（{{ui:finding.kind.inBed}}；工作平面以下的層不計入）、懸浮在平台上方的零件、不封閉的網格、比設定中所選印表機更大的零件。接著逐層檢查：{{ui:finding.kind.unsupported}}（下面什麼都沒有就開始的地方，例如 T 形的兩臂）、{{ui:finding.kind.overhang}}（與垂直方向夾角 45° 起為提示，60° 起為問題）、{{ui:finding.kind.bridge}}（跨距 10 mm 起為提示）、{{ui:finding.kind.thinWall}}（小於噴嘴的兩條線寬）、{{ui:finding.kind.smallIsland}}（小於 2 mm² 且延續 2 mm 或以上的獨立區域）以及 {{ui:finding.kind.adhesion}}。在頂部選擇 {{ui:layerCheck.layerHeight}} 與 {{ui:layerCheck.nozzle}}；各項界限在 {{ui:layerCheck.advanced}} 下。小於 0.05 mm² 的地方（例如尖端或最後一層）不作評估。檢查在背景執行並顯示進度列；{{ui:layerCheck.stop}} 會立即停止它。

點擊一個發現項目：**分層檢視**會在它涉及的第一層開啟，相機移到該位置，該位置在這一層上塗成紅色或黃色，下面的層仍然可見。滑桿直立在沿高度的截面輪廓旁邊；它旁邊的標記顯示發現項目所在的位置，點擊某個標記即可跳過去。在滑桿上，[[↑]]、[[↓]]、[[←]] 與 [[→]] 移動一層，[[Page Up]] 與 [[Page Down]] 移動十層，[[Home]] 與 [[End]] 跳到兩端，[[空白鍵]] 播放，[[N]] 跳到下一個發現項目，[[Shift+N]] 跳到上一個。{{ui:layerCheck.view.mode}} 可選 {{ui:layerCheck.view.mode.upTo}}、{{ui:layerCheck.view.mode.only}} 或 {{ui:layerCheck.view.mode.range}}；後面還沒列印的層可以顯示為淡淡的影子。對於 layerling 有對應工具的發現項目，會有一個按鈕開啟該工具：{{ui:finding.action.dropToPlate}}、{{ui:finding.action.layFlat}} 或 {{ui:finding.action.supportRib}}。修改設計後，清單會標為已過時，直到你點擊 {{ui:layerCheck.checkAgain}}。關閉視窗後，相機回到原來的位置。這不是切片預覽：支撐、填充與列印時間請以切片軟體為準。

## 準備就緒時

點擊 {{ui:editor.export}}，然後選擇 **STL** 或 **3MF**。STL 是最簡單的格式。3MF 會保留各個實體的名稱與顏色，因此多色列印時很方便。匯出視窗也會估算零件帶壁與填充列印時需要多少克、多少公尺線材（並在下方顯示實心重量）。更多內容見[檔案與儲存](chapter:files-and-saving)。
