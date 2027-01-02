---
title: 檢視與工作平面
summary: 在場景中移動、正對著觀察，以及把新形狀放到任何你喜歡的表面上。
---

## 移動檢視

使用滑鼠：

| 操作 | 效果 |
| --- | --- |
| 按住右鍵拖曳 | 旋轉檢視 |
| 點擊右鍵 | 在實體上開啟常用命令選單：複製、設為孔或實體、群組、隱藏、鎖定、刪除等；在空白處則為「貼上」與「全選」 |
| 按住中鍵拖曳 | 平移檢視 |
| 滑鼠滾輪 | 放大與縮小 |
| 按住 [[Ctrl]] / [[Cmd]] 並以左鍵拖曳 | 也可平移檢視（在 MacBook 觸控式軌跡板上：按住 [[Cmd]]，按下並拖曳）；在 Mac 上，按住 Control 拖曳則會旋轉檢視，因為 Control+點擊是 Mac 的右鍵點擊 |
| 按兩下工作平面上的空白處或平台旁邊 | 平移檢視，使該處位於中央；之後檢視繞該處旋轉 |
| 按右鍵，然後選 {{ui:contextMenu.centreView}} | 平移檢視，使指標下的位置（實體上或工作平面上）來到中央；之後檢視繞著它旋轉 |

以上是 layerling 自己的滑鼠按鍵；在設定的 {{ui:workspace.mouseScheme}} 中可以切換為 Fusion、SolidWorks 或你的切片軟體的方式（見下文）。

滾輪縮放的速度在設定的 {{ui:workspace.controls}} 下用 {{ui:workspace.zoomSpeed}} 設定：滑桿範圍 1 到 14，初始值為 5。它會影響滾輪、觸控式軌跡板、觸控螢幕上的雙指縮放以及拖曳縮放；按鈕與 [[+]]、[[−]] 鍵一律以相同的小步距縮放。滑鼠滾輪的一格在任何瀏覽器中的縮放幅度都相同，觸控式軌跡板則依你滑過的距離縮放。其下方的 {{ui:workspace.panSpeed}} 設定平移時檢視跟隨滑鼠的速度：滑桿範圍 1 到 9，初始值為 5，此時你抓住的點會一直停在游標下。

**與切片軟體一致的滑鼠按鍵。** 如果你習慣了 Bambu Studio 或 OrcaSlicer，在設定的 {{ui:workspace.controls}} 下把 {{ui:workspace.mouseScheme}} 設為 {{ui:workspace.mouseSchemeSlicer}}。這樣在空白處左鍵拖曳會轉動檢視，右鍵像中鍵一樣平移檢視，Shift 加左鍵拖曳會畫出選取框。拖曳實體仍會移動它，短按右鍵仍會開啟選單。在草圖中右鍵同樣平移檢視。

**像你的 CAD 軟體一樣的滑鼠按鍵。** layerling 自己的方案與 Tinkercad 和 Onshape 相同：右鍵旋轉視圖，中鍵平移。選擇{{ui:workspace.mouseSchemeFusion}}時，中鍵平移視圖，按住 Shift 時旋轉，按住 Ctrl 和 Shift 時縮放。選擇{{ui:workspace.mouseSchemeSolidWorks}}時，中鍵旋轉視圖，按住 Ctrl 時平移，按住 Shift 時縮放。向上拖曳靠近，向下拖曳遠離。兩種方案中右鍵都旋轉視圖，滾輪照常縮放，左鍵用於選取和移動。草圖是平面的，所以在草圖中中鍵始終平移視圖。

**3D 滑鼠。** SpaceMouse 或其他 3D 滑鼠可以轉動、平移和縮放 3D 檢視：把帽往前推即可放大，滑動它平移檢視，前後傾斜它來傾斜檢視，扭轉它轉動檢視。檢視始終保持水平，因此左右傾斜帽不會移動檢視。在設定的 {{ui:workspace.controls}} 下點擊 {{ui:workspace.spaceMouseConnect}}，並在瀏覽器開啟的視窗中選擇裝置；瀏覽器會記住這個選擇，所以只需做一次。這在能存取此類裝置的 Chrome 與 Edge 中可用；Firefox 與 Safari 不行。如果某個方向的操作反了，請在按鈕下方勾選它：左右平移、上下平移、縮放、傾斜或扭轉。有些 3D 滑鼠瀏覽器也會當作遊戲控制器找到；這時只要你一動球帽，layerling 就會自動使用它，重新啟動後不必再按{{ui:workspace.spaceMouseConnect}}。當作遊戲控制器使用的滑鼠，其勾選的方向與按下{{ui:workspace.spaceMouseConnect}}後使用的方向分開儲存，因為有些裝置在這種方式下方向相反；核取方塊下方會有一行文字說明滑鼠正以這種方式讀取。它移動視圖的速度用核取方塊下方的滑桿 {{ui:workspace.spaceMouseSpeed}} 設定；{{ui:workspace.zoomSpeed}} 和 {{ui:workspace.panSpeed}} 只用於一般滑鼠。

**透過 3DxWare 使用 3D 滑鼠。** 有了 3Dconnexion 的驅動程式 3DxWare，3D 滑鼠可在所有瀏覽器中使用，包括 Firefox 和 Safari。在 {{ui:workspace.controls}} 下勾選 {{ui:workspace.spaceMouse3dx}}；在 Firefox 和 Safari 中它一開始就已勾選。下面一行會顯示是否找到了 3DxWare；如果它正在執行卻找不到，請開啟該行提供的頁面一次並接受其憑證。3DxWare 連線期間由它移動視圖，不會再透過其他方式重複讀取滑鼠。反轉的方向和 {{ui:workspace.spaceMouseSpeed}} 疊加在 3DxWare 自己的設定之上；其中反轉的方向會為這種方式另外儲存。滑鼠按鍵可以執行 layerling 的命令：在 3DxWare 設定中的 Layerling 下設定，那裡提供工具列的命令和視圖，例如頂視圖。3DxWare 內建的視圖按鍵會像視圖方塊一樣轉動視圖。如果移動有問題，同一位置的{{ui:workspace.spaceMouseReport}}會有幫助：按{{ui:workspace.spaceMouseReportRecord}}，移動滑鼠10秒，然後按{{ui:workspace.spaceMouseReportSave}}，把檔案附到錯誤回報中；勾選{{ui:workspace.spaceMouse3dx}}時錄製一次，不勾選時再錄製一次。在 3DxWare 中 Layerling 的設定裡，適合處理零件的導覽模式是 Object Mode：其他模式會讓相機在場景中飛行，可能快得多。如果 3DxWare 移動視圖太快，會有提示說明。傾斜會越過最高點繼續；勾選{{ui:workspace.spaceMouseStopAtTop}}後，會像滑鼠一樣停在正上方和正下方。

![設定的「操作」頁面，已捲動到 3D 滑鼠：「問題報告」說明檔案中會包含什麼，下方是「錄製」按鈕。](shot:space-mouse-report)

在平板或手機上，兩根手指可縮放（張開與捏合）並平移檢視（併攏滑動）。一根手指在空白處會轉動檢視，在那裡輕點則清除選取；落在形狀或控制點上時，則如同滑鼠左鍵般操作設計。若要讓從形狀上開始的手指也能轉動檢視，請開啟檢視列中的 {{ui:camera.touchRotate}}。這個開關只會在具有觸控螢幕的裝置上顯示。

搭配筆的繪圖板用起來像滑鼠：筆尖是左鍵，筆身側鍵是右鍵，可用來轉動檢視與開啟選單。繪圖板的快速鍵可在其驅動程式中設為 layerling 的[鍵盤快速鍵](chapter:shortcuts)。

**在平板上，盡可能使用觸控筆。** 它的筆尖比指尖細得多，也不會遮住你要對準的地方，因此草圖中的小點、細線與控制點，以及量測點與邊，都能精確點中，長時間操作也比較不累。layerling 已經讓手指比滑鼠指標更容易搆到點、線、控制點與邊，但觸控筆仍是更精確的方式。這適用於繪圖板能辨識為筆的觸控筆（S Pen、Apple Pencil 等）。一般橡膠筆尖的觸控筆在螢幕上等同於手指，並不會更細。這樣的筆只在選取控點所在的位置才會抓住它，和滑鼠一樣，而不是像手指那樣隔一段距離就抓住。用手指或筆時，只有按住滑桿的圓鈕並橫向拖曳，滑桿才會移動：從滑桿其他位置開始的滑動會捲動面板，數值保持不變。

平板沒有滑鼠右鍵：將手指在形狀或空白處按住半秒，就會開啟與按右鍵相同的選單，在空白處還會有**全選**。同一選單中的**多選**在平板上代替 Shift：之後每次點按實體，都會將它加入或移出選取，直到你點按空白處或按 [[Esc]]；手指在空白處仍會轉動檢視。選取形狀周圍的控制點時，手指從旁邊一點的位置也能抓住。

### 視圖立方體

左上角的立方體顯示你正看向何處。點擊它的任一面，就會跳到從上、下、前、後、左或右觀看的正視圖。點擊立方體的角，會從該角斜向觀看模型；點擊邊附近，則從該邊觀看，位於兩個面之間；指標停在上面時，該處會亮起。數字鍵 [[1]] 到 [[6]] 也能切換到正視圖。同時按住 [[Shift]]，檢視還會縮放至選取項目，就像 [[Shift]]+[[F]] 一樣。

拖曳立方體可以轉動檢視，就像按住右鍵拖曳一樣。沒有選取任何東西時，方向鍵也會轉動檢視：每按一次 15°，搭配 [[Shift]] 則為 90°，搭配 [[Alt]] 則為 1°。它們會依所指的方向轉動模型——[[→]] 將模型正面轉向右側，[[↑]] 將正面向上抬起。按住 [[Ctrl]] 時，方向鍵改為在螢幕上平移檢視：每按一次移動畫面的十分之一，同時按 [[Shift]] 則為一半。模型會依所指的方向移動。如果選取了東西，方向鍵會移動它；請先點擊空白處再轉動檢視。在觸控螢幕上，用一根手指即可，不必開啟 {{ui:camera.touchRotate}}。

以下內容適用於在設定中的 {{ui:workspace.appearance}} 下開啟 {{ui:workspace.viewCubeLocksSideView}} 時；預設為關閉。點擊立方體的某一面，或按 [[1]] 到 [[6]] 其中一個鍵，也會把視圖鎖定在這一面，方便對齊零件：該面以無透視的平面方式顯示，視圖不再旋轉；平移與縮放照常可用。立方體角落的鎖形圖示表示已鎖定。[[Esc]]、點擊鎖形圖示或再次選擇同一面，會回到之前的視圖。{{ui:camera.home}}、點擊立方體的角或邊、拖曳立方體以及方向鍵也會解除鎖定，但不會回到之前的視圖。

### 檢視列

左邊緣有一條窄欄。下面一眼列出它從上到下的全部按鈕；表格上方的按鈕可把表格列印在一張紙上放在電腦旁，或儲存為 PDF：

{{print-table}}

| | 按鈕 | 作用 | 按鍵 |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | 整個場景進入畫面 | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | 縮放到選取的物件；未選取時為整個場景 | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | 放大一步 | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | 縮小一步 | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | 單指旋轉視圖，在形狀上也可以（僅觸控螢幕） |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | 手指能觸及哪些控點：全部、移動、尺寸、旋轉或無（僅觸控螢幕） |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | 無透視的平面視圖，或切回 | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | 在獨立視窗中開啟第二個視圖 |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | 用於平移視圖的捲軸 |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | 隱藏底板及其格線，以便從下方查看 |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | 模型周圍繪製多少內容：註解、尺寸、格線等 | [[V]] 按住顯示全部 |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | 把工作平面放到一個面上 | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | 從點擊的面的輪廓產生草圖 |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | 從選取物件的輪廓產生草圖 |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | 把視圖正對工作平面 | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | 隱藏面上的工作平面（僅當它不在底板上的正常位置時） |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | 把工作平面放回底板（僅當它不在底板上的正常位置時） | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | 剖開視圖查看內部 |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | 量測點和邊之間的距離 |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | 在角上放置帶刻度的角尺 |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | 量測點或面之間的角度，或線相對於座標軸的角度 |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | 在設計上放置註解 | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | 顯示或隱藏註解和參考點 | [[Shift]]+[[N]] |

有些按鈕只在能用的地方出現：觸控螢幕上那兩個手指按鈕、電腦上的第二視圖，以及工作平面不在底板上的正常位置時它的眼睛和箭頭。開啟 {{ui:workspace.measureBar}} 後，捲尺、角尺和量角器會放在獨立的一欄中（剖面視圖只有在檢視列隱藏時才會移到那裡）。

詳細說明：

- {{ui:camera.home}} 將整個場景重新帶回畫面。快速鍵是 [[Home]]；沒有選取任何東西時，[[F]] 也可以。
- {{ui:camera.focusSelection}} 縮放至選取項目（[[F]] 或 [[Shift]]+[[F]]）；未選取任何項目時，會像 [[F]] 一樣讓整個場景回到畫面中。
- {{ui:camera.zoomIn}} 與 {{ui:camera.zoomOut}} 逐步縮放，[[+]] 與 [[−]] 鍵也是如此。
- {{ui:camera.orthographic}} 切換到平面檢視，平行邊會保持平行。對於量測與對齊邊，這通常比透視檢視更順手。[[O]] 可來回切換，再點一次也會返回。
- {{ui:camera.secondView}} 在獨立的視窗中開啟設計的第二檢視，詳見下文。再點一次將其關閉。
- {{ui:camera.showScrollbars}} 會在視圖底部和右側邊緣各顯示一條捲動軸。每條捲動軸僅在平台或零件沿其方向超出視圖時才會出現。拖曳捲動軸可平順地移動視圖，按一下兩端的箭頭可小幅移動（按住會持續移動），按一下滑塊旁邊則移動幾乎整個視圖。視圖不會旋轉，而且與方向鍵不同，選取零件時捲動軸照樣可用——在近處處理小細節時很方便。再按一下即可隱藏；設定中的 {{ui:workspace.startWithScrollbars}} 決定設計開啟時是否顯示它們。此瀏覽器也會記住這個選擇。
- {{ui:camera.hideWorkplane}}（格線上方的眼睛）會連同格線一起隱藏平台，讓你從下方查看設計的底面。改變的只有檢視：新形狀仍會落在工作平面上。再點一次就會重新顯示。當工作平面放在某個面上時，它叫做{{ui:camera.hideBuildPlate}}，只隱藏列印平台：面上的工作平面保留，它有自己的眼睛{{ui:camera.hideFaceWorkplane}}。它也是命令搜尋中的一個命令，所以可以用你自己設定的按鍵來切換。
- {{ui:camera.placeWorkplane}}、捲尺與角尺是各自的工具，下文以及[量測與備註](chapter:measuring-and-notes)中會介紹。

列最頂端的小箭頭可在它擋住畫面時將它收起。拖曳同一個按鈕，可以把列移到編輯器中的任意位置，在草圖中也可以；按兩下可讓它回到原位。旋轉草圖的 3D 預覽也可以這樣拖曳其標題來移動。

設定中的{{ui:workspace.viewBarButtons}}可以把你從不使用的按鈕從列中移除：每個按鈕一個勾選框，{{ui:workspace.ribbonShowAll}}會將它們全部恢復。快速鍵和命令搜尋仍然可以執行被移除的按鈕。

當檢視的高度放不下一欄檢視列時，它會排成兩欄，這樣沒有按鈕會落到下緣之外。控制項越大（{{ui:workspace.toolbarSize}}）需要的高度越多；開啟 {{ui:workspace.measureBar}} 後，檢視列少三個按鈕，在較矮的檢視中也能維持一欄。

設計會以你離開時的樣子開啟：檢視的角度、縮放與位置會隨設計儲存在這個瀏覽器中，因此你可以從停下的地方繼續，即使回過起始頁或關閉過頁面也一樣。儲存的檔案（.lyl）會一併帶上檢視，所以在其他地方開啟時也是這個視角。檢視不屬於復原歷史。

每個設計中還可以儲存四個自己的檢視。[[Shift]]+[[7]]、[[Shift]]+[[8]]、[[Shift]]+[[9]] 或 [[Shift]]+[[0]] 會將目前檢視原樣儲存到該鍵下——包括角度、位置、縮放，以及平面或透視——只按該鍵（[[7]]、[[8]]、[[9]] 或 [[0]]）即可叫回。左上角會出現訊息確認儲存；在同一鍵下再次儲存會取代原本的檢視。與上述檢視一樣，儲存的檢視會隨設計留在這個瀏覽器中，並隨儲存的檔案（.lyl）一起帶走，它們同樣不屬於復原歷史。

### 細節等級

檢視列中的{{ui:detail.title}}會開啟一個滑桿，用於設定模型周圍顯示多少內容，從{{ui:detail.level5}}到{{ui:detail.level1}}。{{ui:detail.level4}}不顯示備註和平台標籤；{{ui:detail.level3}}還不顯示參考點、移動時和到原點的距離以及離平台的高度；{{ui:detail.level2}}還不顯示所選物件的尺寸、吸附參考線和座標軸箭頭；{{ui:detail.level1}}還不顯示格線。{{ui:detail.distances}}包含移動時的距離、到原點的距離與離平台的高度，而{{ui:detail.dimensions}}包含所選物件的尺寸框（寬、深、高）與角度。

![細節等級視窗：上面是滑桿，下面是模型周圍所繪各項內容的開關。](shot:detail-level)

滑桿下方每一項都有自己的開關；變更其中一個後，等級名稱變為{{ui:detail.own}}。{{ui:detail.handles}}，即所選物件處的方塊和箭頭，在每個等級都保留，直到在此關閉。在設定中關閉的內容在每個等級都保持關閉。按住 [[V]] 可暫時顯示全部，包括用 [[Q]] 和 [[Shift+Q]] 隱藏的內容。此時點擊的輸入框在放開後仍保持開啟。僅檢視會改變：吸附和量測繼續有效，捲尺的量測始終顯示，設計和匯出都不會改變。草圖有自己的滑桿，用於備註、其他零件的邊、尺寸和格線，此瀏覽器會記住兩者。

### 在獨立視窗中顯示第二檢視

{{ui:camera.secondView}} 會開啟一個視窗，用它自己的相機顯示同一個設計，讓你同時從兩個方向觀察——例如你從上方操作時，從前方看它。你在編輯器裡做的每處變更都會立即顯示在那裡；設計只在主視窗中修改，控制點也只留在主視窗。在第二視窗中，滑鼠與視圖立方體像這裡一樣轉動它的檢視，按鍵也一樣：[[1]] 到 [[6]]、[[F]]、[[Home]]、[[O]]、[[+]] 與 [[−]]，方向鍵轉動（[[Alt]]：1°），[[Ctrl]] 加方向鍵平移。在那裡 [[F]] 會縮放到編輯器中選取的物件。設計的四個已儲存檢視在那裡也可用：[[7]]、[[8]]、[[9]] 與 [[0]] 叫出它們，[[Shift]] 加其中一個鍵會把該視窗的檢視儲存到這個鍵下——兩個視窗共用。它自己的檢視列有 {{ui:camera.home}}、{{ui:camera.focusSelection}}、{{ui:camera.zoomIn}}、{{ui:camera.zoomOut}}、{{ui:camera.orthographic}} 與 {{ui:camera.hideWorkplane}}，只作用於該視窗。視窗會在你上次離開的位置以相同大小開啟，並隨編輯器一起關閉。在手機與平板上不顯示此按鈕。

## 查看內部：剖視圖

{{ui:camera.sectionView}}，工作平面按鈕下方的切割工具，會沿一個平面將檢視切開，讓你檢查壁面、空腔與互相嵌合的零件。不會真的切掉任何東西：設計、其檔案與所有匯出都保持完整。平面穿過實體的地方，切口會以該實體稍暗的顏色填滿，內部的孔則保持空白，因此能分辨實心與空心；平面停止移動片刻後，填滿的面才會出現。在{{ui:camera.sectionCutFace}}中選擇剖切面的樣子：{{ui:camera.sectionCutFaceHatch}}（預設）像工程圖一樣畫剖面線，位於另一實體內部的實體剖面線方向相反，兩者因此分得清；{{ui:camera.sectionCutFaceFill}}以單色填滿；{{ui:camera.sectionCutFaceOpen}}保持開放，你會看到實體外殼的內部。這個選擇對所有設計都有效。

![剖面檢視工具視窗，旁邊是沿 X 軸切開的實體：剖面顯示內部的孔。](shot:section-view)

- 選擇平面橫跨的軸：X（寬度）、Y（深度）或 Z（高度），與位置欄位中的相同。平面會從設計中央開始。
- {{ui:camera.sectionOrientation}} 設定這些軸要跟隨什麼。{{ui:camera.sectionOrientationWorld}} 採用設計的座標軸。{{ui:camera.sectionOrientationWorkplane}} 採用工作平面的座標軸：此時 Z 平行於它切割，X 與 Y 則與它垂直，位置從其原點起算。工作平面位於斜面時，你就平行於該面切割，移動工作平面時切口也會跟著移動。{{ui:camera.sectionOrientationView}} 會將平面轉向螢幕：它會移除前方遮擋的部分，滑桿則沿你的視線將平面往設計深處推，例如為了搆到埋在裡面的零件並點擊它。轉動檢視時，切口會跟著轉動；縮放和平移檢視不會移動它。關閉 {{ui:camera.sectionFollowView}} 可讓切口保持不動，從側面查看剖切面。
- 位於{{ui:camera.sectionFollowView}}下方的{{ui:camera.sectionMoveWithCamera}}（起初關閉）像 Blender 那樣移動剖切：剖切與相機保持距離，所以拉近時切得更深，位置就是這個距離。剖切開啟時，按 `[` / `]` 鍵可將它後退或深入 1 公釐（[[Shift]] / `{` `}`：10 公釐），按住 [[Alt]] 滾動滑鼠滾輪效果相同，面板開啟或關閉都可以；使用油漆刷時，這些按鍵歸刷子使用。
- {{ui:camera.sectionCoarse}} 讓平面橫跨整個設計移動，{{ui:camera.sectionFine}} 則讓它在目前位置兩側小幅移動，以十分之一公釐為單位。也可以直接輸入位置。
- 位置旁的 {{ui:camera.sectionTop}} 和 {{ui:camera.sectionBottom}} 會把剖切面放在所選物件頂部或底部的稍內側（未選取時為整個設計），例如用來正好在邊緣處量測。在 X 和 Y 上以及使用視圖的軸時，它們顯示為 {{ui:camera.sectionMax}} 和 {{ui:camera.sectionMin}}。
- 座標軸旁的按鈕會切換到切口的另一側，{{ui:camera.sectionReset}} 將平面放回中央，{{ui:camera.sectionShowPlane}} 則隱藏藍色平面。
- 你可以點擊並選取切口露出的內容，包括內壁。
- {{ui:camera.sectionWorkplane}} 會將工作平面放到切口上。它位於剖面上，朝向保留下來的實體外側，就像切割留下的面。若你接著切換到草圖，草圖會正好從那裡開始，淡淡的輪廓會顯示切口，你可以沿著它繪製並吸附。例如，這就是為你用剖視圖打開的空腔畫出合適蓋子的方法。座標軸旁的按鈕可選擇保留哪一側，也就決定工作平面朝向哪邊。你可以照平常的方式將工作平面放回底板。
- {{ui:camera.sectionSketch}} 直接在切口上開始一個新草圖，切口的輪廓已經作為線條放在裡面：孔是真正的圓，圓角是圓弧。修改它們，刪掉不需要的，繼續繪製，然後完成：實體從切口向被切掉的那一側長出，因此必須與另一個零件配合的零件，例如蓋子、嵌件或密封墊，正是從那個零件自己的輪廓開始。座標軸旁邊的按鈕選擇這一側。與 SVG 一樣，只計入可見實體，孔已經扣除。
- {{ui:camera.sketchFromFace}}，即 {{ui:camera.placeWorkplane}} 旁邊的按鈕，一次點選就能做到同樣的事，不需剖面檢視：點選它，然後點選零件的一個平面。該面上會開始一個新草圖，帶有它的輪廓和其中的每個孔，孔為真正的圓；只計算你點選的那個零件。完成後實體從該面向外生長，因此必須與另一零件螺絲孔對齊的板或蓋子就從這些孔開始。[[Esc]] 或再次點選按鈕可取消。所謂面，是指透過邊相連的部分：同一平面內的其他內容（例如只在一個角上與它相接的第二個面，或該平面在零件更深處切出的截面）不會包含在內。
- 旁邊的 {{ui:camera.sketchFromOutline}} 使用整個物件而不是一個面：選擇一個或多個物件，然後點擊它。它們垂直投影到工作平面上的輪廓會成為工作平面上的新草圖，貫穿的孔也包括在內。工作平面在底板上時，就是從上方看的輪廓；要得到側面的視圖，請先把工作平面放到側面上。隱藏的物件不計入，選取的孔會像匯出時一樣切掉其他物件。
- {{ui:camera.sectionMeasure}} 可直接在切口上量測：輪廓會以藍色顯示，在它上面點擊兩次即可得到距離，以及沿平面兩個軸的分量。兩個點都會吸附到輪廓上，並優先吸附角點。當第二次點擊落在對側壁面的任何位置時，它會與第一個點垂直對齊——因此不必精確瞄準，就能讀出壁厚、間隙與公差。第三次點擊會開始下一次量測，[[Esc]] 則結束量測。這樣量測點也會清除，下次不會再出現；數字旁帶垃圾桶的按鈕可清除量測點而不結束量測。移動平面會清除量測結果。在圓形輪廓上，例如穿過圓柱或孔的切口，小十字會標出圓心，圓心也會吸附。點擊圓上的一點，再靠近它正對面的點：第二次點擊會正好落在圓心的另一側，讀數顯示 Ø，也就是直徑。從圓心到圓上的一點則得到 R，也就是半徑。第一個點位於圓上時，虛線圓環會標出對面的點，而且稍遠一些也能吸附。
- {{ui:camera.sectionExportSvg}} 會將切割平面上的輪廓以 1:1 儲存為 SVG，供雷射切割機、繪圖機、模板或墊片使用。X 切口從右側觀看，Y 切口從前方觀看，Z 切口從上方觀看。與匯出時相同，只有可見的實體會包含在內，孔已經扣除，同色的實體會合併成一個輪廓。每種顏色各自保持為獨立的無填色路徑，讓雷射軟體能將它們當作不同圖層分開。

工具視窗附著在它的按鈕上。如果它擋住東西，可以抓住標題列將它拖曳到工作平面上的任何位置；下次也會在那裡開啟。雙擊標題列或將它放回按鈕處，即可歸位。

X 與 [[Esc]] 會關閉視窗；若正在量測，[[Esc]] 會先結束量測。切口會一直保留，直到你用 {{ui:camera.sectionActive}} 關閉它，或回到設計起始頁。開啟期間，它的按鈕會保持醒目。放在被切掉那一側的任何東西，都要等你關閉切口後才會顯示。平板沒有 [[Esc]]，所以那裡的視窗多了兩個按鈕：{{ui:camera.sectionBack}} 會在量測進行中時結束量測，否則關閉視窗；{{ui:camera.sectionConfirm}} 則一步關閉視窗。電腦上不會顯示這兩個按鈕。

## 工作平面

新形狀會與工作平面對齊。起初工作平面是帶有格線的底板。但你可以將它放到任何表面上，以便把東西放在側面或斜面上。

1. 按 [[W]] 或點擊 {{ui:camera.placeWorkplane}}。
2. 將滑鼠移到實體的某個面上。該面會亮起。
3. 點擊一下，工作平面就會放在那裡。此後新增的所有東西都會位於該面上。

![楔形斜面上的工作平面：格線沿著斜面，新的圓柱體垂直立在上面。](shot:workplane-on-slope)

改為點擊空白的平台，工作平面就會恢復為一般狀態：整個平台連同格線，原點在中央。點擊時按住 [[Alt]]，工作平面就會平放在你點擊的位置，並對齊吸附格線。新形狀與完成的草圖（包括旋轉產生的草圖）接著會出現在那裡，而不是平台中央。工作平面這樣平放在平台上時，平台只會顯示輪廓：同一平面上的兩個格線會形成閃爍的花紋。

在面上時，工作平面的原點一般會吸附到格線。點擊靠近面角的位置，它就會正好落在該角上。靠近邊時，它會落在邊上，格線也與邊對齊；這就是刻意選擇格線角度的方式。若沒有角或邊，平放面上的格線會與實體平行，所以在轉過的長方體上，格線也會跟著轉。

放置時，點擊平台旁邊或按 [[Esc]]，會將工作平面送回底板。更快的方法是 {{ui:camera.resetWorkplane}}：工作平面不在正常位置時，帶有向下箭頭的按鈕會出現在檢視列中眼睛的下方。[[Shift]]+[[W]] 會直接將它放到所選實體的頂面。[[Alt]]+[[W]] 隨時將它放回底板，無論是否選取了東西。若點擊時按住 [[Shift]]，平面會朝向另一邊。

工作平面位於面上時，{{ui:camera.placeWorkplane}} 旁邊會出現一隻眼睛。它會隱藏工作平面而不取消它，方便清楚查看設計：新形狀仍會落在該面上，旋轉也仍繞著它進行。點擊眼睛會重新顯示，設定新的工作平面也會。當工作平面立在長方體的側面上時，長方體的尺寸把手也會隨之調整：角把手與邊把手位於該面上，各自改變沿該面方向的長方體寬、深或高；面中央的把手則改變垂直於該面方向的尺寸。同時選取多個實體時，它們同樣會跟隨立在牆面、底面、斜面或在面上旋轉過的工作平面：拖曳尺寸把手時會沿工作平面的軸向縮放，並保持貼在所站立的面上，直接輸入尺寸時也同樣適用。

要正對工作平面查看，按 [[P]] 或點擊檢視列中 {{ui:camera.placeWorkplane}} 旁邊的 {{ui:camera.lookOntoWorkplane}}。視圖會轉到正對平面的方向，從新形狀生長的那一側看過去，平面原點位於中間。在底板上，這就是俯視圖。

## 列印板

當一個設計的內容超出一個列印板所能列印的範圍時，例如一個盒子連同蓋子和內襯，它可以有多個列印板。按一下 {{ui:editor.group.arrange}} 群組中的 {{ui:editor.tool.buildPlates}}，或在實體的右鍵選單中選擇 {{ui:plates.moveTo}}。檢視底部會出現一列，每個列印板一個按鈕；按鈕上的數字表示該列印板上有多少個實體。

![並排放置的兩個列印板，每個上面各有一個實體。](shot:build-plates)

- 每個列印板與工作平面一樣大，列印板並排排列在第一個列印板的右側，相距 20 公釐。實體屬於其底面中心所在的列印板，因此把它拖到另一邊就會放到另一個列印板上。一個設計最多有 12 個列印板。
- 在列中按一下列印板會顯示它，之後新形狀、匯入的檔案和貼上的零件會放在它上面。{{ui:plates.showAll}} 顯示全部。按兩下列印板或使用 {{ui:plates.rename}} 可以給它取一個名字，例如「蓋子」，名字會寫在列印板上。在 3D 檢視中按兩下另一塊列印板，或選擇 {{ui:contextMenu.centreView}}，也會將它設為目前的列印板。
- {{ui:plates.selectBodies}}，即 {{ui:plates.remove}} 後面的按鈕，會選取目前列印板上所有可見的實體。整塊列印板就這樣進入另一個設計：選取它，按 [[Ctrl]]+[[C]] 複製或按 [[Ctrl]]+[[X]] 取出，開啟另一個設計，點選它要去的列印板，然後按 [[Ctrl]]+[[V]]。零件會按原來的排列落在該列印板上。按 [[Del]] 則清空該列印板。
- 在列印板上新建的草圖也從目前列印板開始：草圖區域顯示該列印板及其上的實體，完成的實體也放在那裡。
- {{ui:plates.moveLeft}} 和 {{ui:plates.moveRight}} 改變順序，實體隨其列印板一起移動。{{ui:plates.remove}} 移除目前的列印板；其上的實體會移到第一個列印板的相同位置。隨後下一塊列印板（若移除的是最後一塊，則是前一塊）會成為目前的列印板，檢視也會轉向它。
- {{ui:plates.hide}} 在一步復原操作（[[Ctrl]]+[[Z]]）中隱藏或顯示目前列印板上的所有實體；有多塊列印板時，其板面也會一併隱藏。按住 [[Shift]] 點擊可隱藏或恢復所有其他列印板；隱藏的實體不會匯出。
- {{ui:plates.arrange}} 將所選實體（或全部實體）逐行排列到列印板上，先放最大的，間距 5 公釐，並在需要時新增列印板。比列印板大的實體會留在原處。
  所選實體從其所在的列印板開始排列（分布在多個列印板上時從目前的列印板開始），並繼續排到後面的列印板，從不回到前面的列印板；找不到空間的實體留在原處。
- 旁邊的清單{{ui:plates.perRow}}設定一列放多少個列印板：八個列印板可以排成兩列，每列四個。下一列在其前方，實體隨所在的列印板移動；復原會一起恢復列的設定與實體的移動。
- {{ui:plates.export}} 一鍵將目前列印板寫成 3MF，以列印板的名稱命名，與選取無關。[[Shift]] 加點擊會開啟匯出視窗並選中該列印板，以便使用其他格式。
- 選擇印表機後，每個實體都按自己的列印板檢查，列印高度從該列印板上最低的實體算起。有實體放不下的列印板，其數字顯示為紅色。
- 在屬性中，X 和 Y 都從實體所在列印板的中心算起。

匯出視窗隨後提供 {{ui:export.plates}}：所有列印板在一個檔案中，像設計中一樣並排；每個列印板一個檔案（STL、3MF 和 OBJ），下載時打包成 ZIP，使用 {{ui:export.saveToShared}} 時則作為單一檔案寫入資料夾；或單一列印板，放到第一個列印板的位置。切片軟體會把每個檔案當作一個列印板開啟，所以要依序列印各個列印板，請使用按列印板分開的檔案。在 OrcaSlicer 中，對包含所有列印板的 3MF 使用「自動擺放」命令，會把無法一起放進一個列印板的實體各放到一個列印板上。在列印板之間移動實體、分配實體、排序列印板和移除列印板都可以復原；新增空白列印板和命名列印板會隨設計儲存，不產生復原步驟。

## 網格與吸附

格線顯示平台的大小。右下角是**吸附步距**：移動與縮放會依這個步距吸附，例如 1 mm。精細作業時調小，粗略擺放時調大。功能區中的 {{ui:editor.tool.snapToGrid}} 會在事後將選取的形狀移到最近的格線交叉點。移動時，形狀也會吸附到其他形狀，參見[選取與排列](chapter:select-and-arrange)。不用滑鼠時：[[Alt]]+[[1]] 到 [[Alt]]+[[0]] 會選取選單中的對應項目（[[Alt]]+[[1]] 關閉吸附），[[,]] 和 [[.]] 則將步距調細或調粗一級。這在草圖中同樣適用。
不移動滑鼠、用滑鼠中鍵短按一下，會在指標處直接開啟吸附步長選單，在草圖中也一樣；按住中鍵拖曳仍然平移視圖。在 3D 編輯器中，它的標題列還有 mm / in 開關，可以在公釐和英吋之間切換而不會關閉選單。

> **提示：** 精確拼合零件時，不要一邊轉動檢視。用數字鍵切到俯視或正視，再按 [[O]] 切換為平面顯示。這樣就能立刻看出兩條邊是否真的齊平。

### 設定視窗

標題列中的齒輪（{{ui:editor.workspaceSettings}}）會開啟設定。左側有九個區域：{{ui:workspace.appearance}}、{{ui:workspace.controls}}、{{ui:workspace.output}}、{{ui:workspace.ribbon}}、{{ui:workspace.measurement}}、{{ui:workspace.workplane}}、{{ui:workspace.shapeDefaults}}、{{ui:workspace.history}} 與 {{ui:backups.settingsTitle}}。變更會立即生效。底部的 {{ui:workspace.makeDefault}} 會將目前設定儲存為預設值，讓新設計從這些設定開始。開啟的檔案會帶著它自己的設定；旁邊的 {{ui:workspace.useMyDefault}} 會把你儲存的顏色、格線、精度、吸附格線等套用到開啟的設計上，同時保留它的單位和比例（單位相同時一併套用精度和吸附格線）。如果你的預設設定裡有印表機，這台印表機連同它的平台尺寸也會一起帶過來；沒有的話，設計保留原有的平台與印表機。右上角的 {{ui:workspace.close}} 則關閉視窗。本節會逐一說明這些設定。在開始頁面，頂部的{{ui:dashboard.settings}}會在沒有設計的情況下開啟同一個視窗：在那裡的每項變更都會直接成為新設計的預設設定，也沒有在設計與預設設定之間搬移設定的按鈕。屬於此瀏覽器的部分，例如{{ui:backups.settingsTitle}}，在那裡也有；只是缺少需要開啟設計才能用的內容：早期版本的清單、功能區按鈕和收藏的清單、{{ui:workspace.startViewUseCurrent}}、{{ui:workspace.fitTestMake}} 以及 3D 滑鼠的錄製。

上方的{{ui:profiles.title}}保存多套設定，例如每台印表機一套。{{ui:profiles.save}}以一個名稱儲存視窗的設定，此瀏覽器中最多十二個；{{ui:profiles.apply}}像{{ui:workspace.useMyDefault}}一樣把它們用於開啟的設計，包括印表機及其列印板和鎖點步距。設定檔案會帶上它們。

{{ui:workspace.exportSettings}} 把視窗的設定儲存成檔案（layerling-settings-<日期>.json）：顏色、格線、陰影、相機和形狀預設值，以及主題、工具列大小、視圖立方體的角落、形狀顏色和每台印表機的間隙。在另一台電腦上或瀏覽器資料遺失後，{{ui:workspace.importSettings}} 會再次讀取該檔案：它成為新設計的預設值，並像 {{ui:workspace.useMyDefault}} 一樣套用到已開啟的設計。你在鍵盤快速鍵中設定的自訂按鍵也會一起儲存。

各區域上方的 {{ui:workspace.search}} 不必知道設定在哪個區域就能找到它。輸入**縮放**，右側會依次列出所有區域中與之相關的設定，可以直接在那裡修改。搜尋範圍包括名稱、說明和選單選項。區域旁的數字表示在該區域找到多少項設定；點擊區域會完整開啟它，並標出找到的設定。[[Esc]] 或叉號清除搜尋。

### 外觀：主題與視圖立方體

{{ui:workspace.theme}} 設定整個程式的配色方案：{{ui:workspace.themeSystem}} 跟隨你的電腦，其餘為 {{ui:workspace.themeLight}}、{{ui:workspace.themeSilver}}、{{ui:workspace.themeDark}} 與 {{ui:workspace.themeGraphite}}。也可以在編輯器右上角變更。

![銀色配色的編輯器：中性灰色表面與明亮的工作區。](shot:editor-silver)

{{ui:workspace.shapeColors}} 會把新形狀的初始顏色（其類型的顏色，或你用 {{ui:inspector.saveDefaults}} 儲存的顏色）顯示在形狀庫的圖片上。如果你比較喜歡灰色圖片，就把它關掉；瀏覽器會記住你的選擇。

{{ui:workspace.viewCubePosition}} 會將視圖立方體放到工作平面的另一個角：{{ui:workspace.viewCubePositionTopLeft}}（一直以來的位置）、{{ui:workspace.viewCubePositionTopRight}}、{{ui:workspace.viewCubePositionBottomLeft}} 或 {{ui:workspace.viewCubePositionBottomRight}}。除了左上角以外，檢視列都會上移到立方體讓出的位置。在右下角時，立方體會正好位於 {{ui:inspector.snapGrid}} 控制項上方。右側開啟形狀屬性時，位於右側的立方體會讓到屬性面板左邊。這個角會儲存在瀏覽器中，並套用於所有設計。視窗較窄時（例如手機），此設定會隱藏，立方體則留在左上角。

{{ui:workspace.viewCentredOnOpenArea}}（預設開啟）讓 3D 視圖以右側屬性面板未遮擋部分的中心為中心。若以整個寬度為中心，模型會偏在中線左側，線條會匯向面板後方的一點，因此即使視圖沒有傾斜，地平線也可能看起來是歪的。未選取任何物件時也會為面板保留位置，因此選取時視圖保持不動；只有面板最小化、拖離或重新停靠時，視圖才會平順移動。此選擇適用於此瀏覽器中的所有設計。

### 功能區：大小與按鈕

{{ui:workspace.toolbarSize}} 會讓頂部功能區的按鈕、其形狀選單、左側的檢視列與右側的屬性面板變小或變大：{{ui:workspace.toolbarSizeSmall}}、{{ui:workspace.toolbarSizeMedium}}（一直以來的樣子）或 {{ui:workspace.toolbarSizeLarge}}。小尺寸在筆記型電腦上能為工作平面留出更多空間；大尺寸在大螢幕上或用手點按時更容易命中。使用大按鈕時，若視窗太窄，功能區會有更多群組各自摺疊成一個按鈕；只有這樣仍放不下，或開啟了 {{ui:editor.ribbonPin}} 時，各群組才會排到第二列。尺寸位於設定的「{{ui:workspace.ribbon}}」分頁，會儲存在這個瀏覽器中，並套用於所有設計。

{{ui:workspace.ribbonButtons}} 把你從不使用的群組和按鈕從功能區中移除。按一下群組開啟它的清單：{{ui:workspace.ribbonGroupShown}} 移除整個群組，按鈕旁的勾選框只移除這一個按鈕。{{ui:workspace.ribbonShowAll}} 把一切恢復。沒有按鈕的群組會消失，其他群組隨之前移，一列就能放下更多功能區。

![工作區設定的功能區頁面，列出可從功能區移除的群組與按鈕。](shot:settings-ribbon)

移除的內容只是不在功能區中：命令搜尋（[[Ctrl]]+[[K]]）仍能找到它，它的快速鍵仍能執行它。群組旁邊的箭頭會把它在清單中上移或下移，也就是在功能區中移動；{{ui:workspace.ribbonResetOrder}}會恢復原來的順序。按鈕旁邊的箭頭以同樣方式在其群組內移動它。「說明」始終保留。「形狀」群組可以像其他群組一樣移動和移除；移除後，它的面板仍可從命令搜尋開啟。這個瀏覽器會記住你的選擇，它也會寫入 {{ui:workspace.exportSettings}} 的檔案。它適用於 3D 編輯器；草圖有自己的工具列。在那裡，只要 {{ui:editor.group.clipboard}} 和 {{ui:editor.group.history}} 在 3D 功能區中位於 {{ui:editor.group.shapes}} 之前，它們就排在最前面；移到 {{ui:editor.group.shapes}} 之後，它們就留在 {{ui:sketch.group.select}} 之後。

移除過按鈕的群組會在下緣顯示一個小箭頭。把滑鼠停在上面或點按它，這些按鈕就在下方開啟，可以直接使用。在摺疊的群組中，箭頭位於開啟的框的邊緣。清單上方的{{ui:workspace.ribbonMore}}可以關閉箭頭。整個移除的群組沒有箭頭，簡易模式也沒有。

群組清單中 {{ui:workspace.ribbonGroupShown}} 下方的 {{ui:workspace.ribbonFold}} 決定視窗放不下所有群組時這個群組怎麼做。{{ui:workspace.ribbonFoldAuto}} 是預設設定：最少用到的群組先摺疊。{{ui:workspace.ribbonFoldAlways}} 讓這個群組即使在寬視窗中也摺疊成一個按鈕，佔用空間很少，又隨手可用。{{ui:workspace.ribbonFoldKeep}} 讓它在其他所有群組之後才摺疊。{{ui:workspace.ribbonResetOrder}} 也會恢復這項選擇。{{ui:editor.section.mirrorPattern}}、{{ui:editor.section.splitShape}}、{{ui:editor.section.edgesWalls}} 與 {{ui:editor.section.surface}} 是四個獨立的群組：每個都可以單獨移動、摺疊和移除。 清單頂端的{{ui:workspace.ribbonFoldAll}}一次摺疊所有群組，功能區保持簡短，每個群組在滑鼠移上時開啟；{{ui:workspace.ribbonUnfoldAll}}可復原。

在功能區上也能直接操作：在群組名稱上按右鍵（平板上長按）。選單可以設定群組如何摺疊、向左或向右移動、從功能區移除，或開啟{{ui:ribbonMenu.settings}}。移除的群組可在設定中找回。簡單模式沒有這個選單。

{{ui:favorites.title}} 把你最常用的工具從各個分組集中到一處。右鍵點擊功能區的按鈕或形狀庫中的形狀，選擇 {{ui:favorites.add}}；在平板上則改為按住它片刻。上面清單中按鈕旁的星號也能做到同樣的事。收藏作為單獨的分組位於 {{ui:editor.group.file}} 旁邊。把它的名稱向下拖入視圖，收藏就會像量測列一樣作為工具列浮動在視圖上：第一個按鈕將其摺疊，拖動該按鈕可移動它，在功能區上方放開則回到功能區。右下角的把手決定並排放幾個按鈕，從一欄到一列。把一個收藏拖到另一個上即可改變順序（在平板上先按住它片刻，再移動它），也可以右鍵點擊它。即使把按鈕從它原來的分組中移除，收藏仍然保留。所有內容都保存在此瀏覽器中，並寫入 {{ui:workspace.exportSettings}} 的檔案。在設定的{{ui:favorites.title}}下取消勾選{{ui:workspace.ribbonGroupShown}}，收藏就會從功能區移除，浮動工具列也會一併隱藏；形狀庫中的收藏仍然保留，已標記的項目也仍列在設定中。

### 外觀：快速模式

{{ui:workspace.fastMode}} 適用於較慢的電腦。它會關閉陰影、所有實體的邊線與相機慣性，並且只以螢幕解析度繪製檢視。你自己的設定會保留供日後使用，開啟期間被它覆寫的開關會顯示 {{ui:workspace.offInFastMode}}。更多有助於慢速電腦的說明，請見下文「layerling 感覺很慢的時候」。

### 外觀：工作區與草圖的顏色

工作區的顏色在 {{ui:workspace.appearance}} 下設定：淺色主題的 {{ui:workspace.backgroundColor}} 與 {{ui:workspace.surfaceColor}}（深色主題保留自己的顏色），格線顏色則在 {{ui:workspace.workplane}} 下。每種顏色都是一個顯示該顏色的按鈕。點擊後會開啟一個小視窗，其中有色域、一排現成顏色、十六進位值欄位，以及一個將顏色還原為 layerling 初始值的箭頭。按 [[Enter]] 會套用輸入的十六進位值，點擊視窗外也會套用。

草圖檢視有自己的顏色：{{ui:workspace.sketchBackground}} 用於紙張周圍的視窗，{{ui:workspace.sketchPlateColor}} 用於格線下方的紙張，{{ui:workspace.sketchGridColor}} 用於格線，皆為淺色主題。{{ui:workspace.sketchGridMajorColor}}讓草圖的深色格線使用單獨的顏色；未設定時依格線顏色繪製。{{ui:workspace.sketchMatch}} 可一鍵套用工作區的顏色，包括深色格線的顏色。繪製草圖時也可以開啟設定視窗，新顏色會立即顯示。

{{ui:workspace.classicLook}} 會將工作區佈置成 Tinkercad 的樣子：白色地面、淡藍色的公釐格線（每隔一公分有一條較深的線）、黑色邊線、來自上方的光線與柔和陰影。之後每個數值仍可個別變更。所有初始值都是 layerling 一直以來的樣貌，哪一種適合你取決於你的螢幕。

![外觀下的設定：淺色主題的背景色與工作平面顏色，以及所有實體邊線的開關。](shot:settings-appearance)

![深色配色方案下的編輯器。配色方案在右上角設定：跟隨系統、淺色、銀灰、深色或石墨。](shot:editor-dark)

### 外觀：座標軸箭頭與邊線

{{ui:workspace.showAxes}}（預設開啟）會在平台前左角畫出三個箭頭：**X** 為紅色指向右方，**Y** 為綠色指向後方，**Z** 為藍色指向上方，與位置欄位的計算方式一致。這就是 Tinkercad、CAD 程式與切片軟體也採用的右手定則。工作平面位於面上時，它們會跟隨該面。如果它們擋路，可以在這裡關閉。只要箭頭開著，格線的中心十字也會用它們的顏色：沿 X 的線是紅色，沿 Y 的線是綠色，這樣即使在小零件上也能一眼看出各軸的方向。草圖中的兩條零線也使用這些顏色。

{{ui:workspace.edgeLines}} 會為每個實體繪製輪廓，顏色由 {{ui:workspace.edgeColor}} 決定（初始為黑色，與 Tinkercad 相同）：當深色彼此混在一起時很有幫助。它預設關閉，而非常大的匯入網格會被略過。

![三個開啟邊線的深色實體：輪廓讓它們彼此分明。](shot:edge-lines)

{{ui:workspace.strongHoles}} 會將孔畫成較深的灰色、較不透明，並在周圍加上深色線條。當孔在透明實體中難以找到時很有幫助。與邊線不同，它在快速模式下仍會保持開啟。

下方的{{ui:workspace.holeOpacity}}設定孔繪製得有多實，範圍為 10% 到 90%。數值越低，越容易看出孔與實體相接的位置。預設為自動：52%，開啟{{ui:workspace.strongHoles}}時為 72%；按兩下滑桿即可恢復。

{{ui:workspace.holeColor}}用來取代尚未組成群組的孔的灰色。{{ui:workspace.holeColorBody}}會以每個孔作為實體時的顏色來繪製，{{ui:workspace.holeColorCustom}}則以你在{{ui:workspace.holeColorOwn}}中選擇的顏色繪製所有孔。有顏色的孔周圍一律有深色線條，以免把它們當成透明實體，此時{{ui:workspace.strongHoles}}只會讓孔更不透明。改變的只有檢視，實體和匯出的內容都不變。

{{ui:workspace.surfaceOpacityBelow}}只在從下方檢視時讓工作平面變淡：從100%（與從上方看相同）到只剩格線的0%。在滑桿上按兩下可回到100。

{{ui:workspace.flushFaces}} 控制同一平面上表面的繪製方式。{{ui:workspace.flushFacesHatch}}（預設）在保持畫面穩定的同時，以斜向剖面線標記所選實體與所有其他可見實體重疊的平面；曲面以及超過 20,000 個三角形的非常精細的網格會被略過。{{ui:workspace.flushFacesCalm}} 使用同樣細微的深度偏移，讓孔洞、所選實體與未選實體的共面表面在沒有任何標記的情況下保持穩定不閃爍。{{ui:workspace.flushFacesFlicker}} 關閉深度偏移，使共面表面閃爍（效果因顯示卡與瀏覽器而異）。適用於此瀏覽器中的所有設計。當兩個實體的面齊平時，點按該位置會選取較小的實體；只有孔會優先於它，沒有孔時則是已選取的實體優先。那裡顯示的也是同一個實體（{{ui:workspace.flushFacesFlicker}}除外）。

### 外觀：光線與陰影

{{ui:workspace.showShadows}} 開啟或關閉投射陰影。兩個滑桿設定實體的受光方式。{{ui:workspace.shadowStrength}} 決定投射陰影的深淺，{{ui:workspace.shadeContrast}} 則將光線從均勻的環境光轉向主光源：偏向「強烈」時，背光面會更暗、陰影更明顯；偏向「柔和」時，整體會更平坦。對比拉到最高時會非常強烈，背光面與陰影會變得非常暗。{{ui:workspace.shadowSoftness}} 讓陰影邊緣變得柔和而不是銳利。{{ui:workspace.lightAzimuth}} 讓主光源繞著平台旋轉（0° 從前方，90° 從右方），{{ui:workspace.lightElevation}} 則將它抬高；在 90° 時它會像 Tinkercad 那樣位於平台正上方，陰影正好落在實體下方。{{ui:workspace.softLighting}} 讓大部分光線來自你觀察的方向，並隨檢視轉動：沒有哪個面會留在暗處，朝上的深色面也不再被照得發白。主光源仍保留一點用於陰影，對比度滑桿依然有效。如果光線放低後仍能看到明亮的反光，把 {{ui:workspace.lightElevation}} 抬到 90°：這時看起來就像 Tinkercad。{{ui:workspace.lightReset}} 會還原所有設定。

### 外觀：工作平面上的量測

{{ui:workspace.showMoveDimensions}} 顯示拖曳時移動了多少，{{ui:workspace.showOriginDimensions}} 顯示選取範圍到平台原點的距離，選取多個實體時也會顯示。開啟 {{ui:workspace.dimensionsAlwaysVisible}} 後，這些量測以及不在平台上的實體離平台的高度都會永久可見，而不只在拖曳時顯示。選取轉過的實體時，其角度會顯示在工作平面上它的下方；{{ui:workspace.showRotationAngles}} 可關閉這項顯示。更多內容見[量測與備註](chapter:measuring-and-notes)。

### 操作：選取與移動

{{ui:workspace.selectBeforeMoving}}：實體必須先被選取，下一次拖曳才會移動它。當小孩或匆忙的手會碰到實體時，以及在觸控螢幕上，這很有幫助。

{{ui:workspace.frameByDirection}}：往右拖曳的選取框只會選取完全位於其中的物件，往左拖曳的選取框則會選取它碰到的所有物件（以虛線繪製），與 SketchUp 相同。

{{ui:workspace.doubleClickOpensSketch}} 決定雙擊擠出的草圖是否會重新開啟草圖，與 Tinkercad 相同；{{ui:workspace.doubleClickOpensGroup}} 則決定雙擊群組或綁定是否會開啟它進行編輯。{{ui:workspace.doubleClickCentersView}} 決定按兩下工作平面上的空白處是否會把檢視移到該處。

{{ui:workspace.objectSnap}} 讓形狀的邊與中心在拖曳時吸附到其他形狀；右下角的格線選單有同樣的開關。{{ui:workspace.cruise}} 讓新形狀掛在滑鼠指標上，並落在其下方的面，類似 Tinkercad 的 Cruise；關閉時，新形狀會出現在平台中央。更多內容見[選取與排列](chapter:select-and-arrange)。
{{ui:workspace.snapHighlight}}（格線選單中為{{ui:inspector.snapHighlight}}）開啟後，拖曳或調整形狀大小時，形狀吸附到的每條線上會立起一塊薄薄的透明板，整個面對齊的地方顏色更深。開啟前預設為關閉。

{{ui:workspace.pasteCentered}}：貼上時把零件放在工作平面中央並一起放到平面上，而不是放在原處。適合從其他程式複製來的零件，它們可能落在離工作平面很遠的地方。

{{ui:workspace.moveAlongShapeAxes}}：選取旋轉或傾斜的形狀時，方向鍵、拖曳以及紅色、綠色和上下控制點會沿形狀自身的軸移動它，而不是沿格線移動，粉紅色參考線會將它與以相同方式旋轉的形狀對齊。按住 [[J]] 則改為沿格線移動。

{{ui:workspace.showShapeWorkplaneWhileMoving}}：旋轉或傾斜的形狀沿自身的軸移動時（按住 [[J]]，或開啟了{{ui:workspace.moveAlongShapeAxes}}），會顯示一個與形狀對齊的工作平面。它只是參考：工作平面和新形狀放置的位置保持不變。

### 操作：滑鼠與相機

{{ui:workspace.zoomSpeed}} 是一個從慢到快的滑桿：滾輪與觸控式軌跡板的縮放速度；縮放按鈕與按鍵仍維持自己的小步距。{{ui:workspace.panSpeed}} 同樣是一個從慢到快的滑桿：平移時檢視跟隨滑鼠的速度；置中時你抓住的點會一直停在游標下。{{ui:workspace.cameraInertia}}：放開滑鼠後，檢視會繼續轉動或平移一下子並平緩減速。關閉後它會立刻停住，與 Tinkercad 和 Fusion 360 相同。

### 儲存與匯出

{{ui:workspace.stlAsDownload}}：Chrome 和 Edge 每次都會把 STL/3MF 寫入同一個檔案。開啟此選項則改為一般下載：瀏覽器會為檔案編號，name (1).stl、name (2).stl。

{{ui:workspace.lylAsDownload}}：在某些電腦上，Chrome 和 Edge 的儲存視窗不會傳回檔案。開啟此選項即可跳過它：匯出 > LYL、[[Ctrl]]+[[S]] 和另存新檔都會把設計直接放進下載資料夾。

{{ui:workspace.confirmTabClose}}：設計開啟時，關閉或重新整理分頁會彈出瀏覽器自己的「離開網站？」問題。無論哪種方式，你的設計都會在每次變更後儲存，所以這個問題只是提醒。措辭由瀏覽器決定。

### 外觀：檢視

{{ui:workspace.startInPerspective}}：編輯器接著會以透視檢視開啟，而不是平面檢視。

{{ui:workspace.startWithScrollbars}}：設計開啟時即顯示視圖的捲動軸。此設定會隨設計一起儲存，也會隨 {{ui:workspace.makeDefault}} 儲存。

{{ui:workspace.showViewBar}}：關閉後，3D 編輯器中沒有檢視列；草圖保留自己的檢視列。量測工具也隨之隱藏，除非開啟{{ui:workspace.measureBar}}：這時它們位於單獨的列中，拖動箭頭可移動，點擊箭頭可收合。兩項都儲存在此瀏覽器中，而不是設計中。

{{ui:workspace.viewBarOpensOnHover}}：收合的檢視列在滑鼠停在其箭頭上時展開，滑鼠離開後不久再次收合，除非正在使用它的某個工具。以這種方式展開時按一下箭頭，可使其保持展開。僅適用於滑鼠；在觸控螢幕上，仍像以前一樣輕觸即可開啟檢視列。

{{ui:workspace.showStepNotices}}：在合併等步驟之後，視圖左上角會出現一則簡短提示，說明剛才做了什麼，並提供{{ui:shortcuts.undo}}。關閉後不再顯示這些提示；需要你操作或回報問題的提示仍會出現，指向功能區中的{{ui:editor.tool.undo}}時仍會顯示該步驟。

{{ui:workspace.showHoverHints}}：滑鼠停在按鈕、控點或箭頭上時出現的小標籤。關閉後它們在任何地方都不再出現；問號和命令搜尋（[[Ctrl]]+[[K]]）仍會說明各個工具。 關閉後，下方的{{ui:workspace.hoverHintsOffOnWorkplaneOnly}}會保留功能區、檢視列和視窗中的提示，只在 3D 檢視和草圖上方去掉它們。

{{ui:workspace.showToolCards}}：將滑鼠停在工具上一秒，就會出現一張卡片說明它的作用，許多工具還附有圖片。形狀庫中的形狀和許多設定也有卡片。{{ui:interactiveHelp.title}}（[[Shift]]+[[F1]]）在點擊後顯示同樣的文字和圖片，平板電腦上也可以。

{{ui:workspace.viewCubeKeepsTurn}}：點擊視圖立方體的頂面或底面，或按 5 和 6 鍵，會正對下方或上方，並保留視圖目前的旋轉，取整到最近的 90°。如果你之前從右側看列印平台，右側會留在下方。關閉時（預設如此），前面總在下方。

{{ui:workspace.viewCubeLocksSideView}}：預設關閉。開啟後，點擊視圖立方體的側面或按 [[1]] 到 [[6]] 鍵會將檢視以平面鎖定在該側面，直到按 [[Esc]]、點擊鎖圖示或再次點擊同一側面解除。關閉時，轉向該側面後可立即自由旋轉。適用於此瀏覽器中的所有設計。

{{ui:workspace.startView}} 設定新設計開啟時的角度，也是 {{ui:camera.home}} 返回的角度。把檢視轉動、縮放到你喜歡的樣子，然後點擊 {{ui:workspace.startViewUseCurrent}}；{{ui:workspace.startViewStandard}} 恢復一般的右前方檢視。它對此瀏覽器中的所有設計都有效。再次開啟的設計仍依你離開時的樣子開啟。

{{ui:workspace.overhangAngle}} 是在可見度選單中開啟「顯示懸垂」時，面被視為懸垂的起始角度：這些面會以紅白斜線標示。30° 偏保守，70° 則仰賴良好的列印冷卻；45° 是常用的起點。顯示時，視圖下方的一行會寫出最陡的懸垂，以及有多少 cm² 需要支撐。

{{ui:workspace.booleanTriangleLimit}} 限制匯入網格在切割、合併或交集時可容許的三角形數量，因為這些計算是在你的瀏覽器中進行。超過上限的網格不會被處理；請先簡化網格，或者若你的電腦負荷得了，就提高上限。上限過高可能讓編輯器凍結幾秒鐘。

### 量測：單位、比例與吸附步距

在 {{ui:workspace.measurement}} 下，你可以設定 {{ui:workspace.units}}，也就是量測顯示所用的單位（{{ui:workspace.scale}}：公制為公釐、公分或公尺，英制為英吋或英尺）、數字顯示的小數位數（{{ui:workspace.accuracy}}）、移動與調整尺寸時吸附的 {{ui:workspace.snapGrid}}，以及 {{ui:workspace.customSnapGrids}} 下你自己的吸附步距。

在設定的 {{ui:workspace.measurement}} 下設定 {{ui:workspace.units}}。使用 {{ui:units.imperial}} 時，layerling 會將所有量測顯示為英吋——形狀上、屬性面板中、捲尺與標尺上都是如此。吸附格線接著會提供從 1/64 到 1 英吋的步距，平台的格線也會以英吋繪製（1/8 到 1 英吋，預設為 1/4 英吋），每滿一英吋就有一條較粗的線（格線為 1 英吋時，則是每滿一英呎）。在 {{ui:workspace.inchFormat}} 下，你可以選擇英吋要以像 Tinkercad 那樣的分數顯示（1 5/8，四捨五入到 1/64 英吋），或以小數顯示（1.625），小數位數則依 {{ui:workspace.accuracy}} 的設定。兩種寫法都能輸入，包括「1 5/8」。在公釐與英吋之間快速切換的方法，是屬性視窗底部 {{ui:inspector.snapGrid}} 旁的小開關 **mm | in**（當設計中包含積木或使用 **stud** 單位時，還會出現第三個按鈕 {{icon:BrickUnitIcon}}）：它會像設定一樣改變單位、平台格線與吸附步距，且只作用於目前這個設計。

在 {{ui:workspace.customSnapGrids}} 下可以新增自己的吸附步距：一個名稱與一個以公釐為單位的大小，例如「Pin pitch 2.54 mm」代表 DIP 晶片、排針與洞洞板孔的間距，或用 19.05 mm 的「MX Key Unit」代表鍵盤按鍵的間距。吸附步距選單接著會提供該尺寸的整份、一半與四分之一（1 ×、½ × 與 ¼ ×），因此形狀可以按一個間距、半個間距或四分之一個間距移動。如果你只想要該尺寸本身，取消勾選旁邊的 {{ui:workspace.customSnapGridParts}}；選單就只會有這一個步距。自訂步距會隨設計儲存，也會跟著 {{ui:workspace.makeDefault}} 一起儲存。選單會在標準步距之後依清單順序列出它們：拖曳前方的把手來移動某個步距，用把手旁的箭頭上下移動，或用 {{ui:workspace.customSnapGridSort}} 一次依從小到大排列。

{{ui:workspace.browserBackLeaves}}：瀏覽器的上一頁會從設計回到起始頁。如果可傾斜滾輪或滑鼠側鍵讓你不小心離開設計，請關閉；之後按上一頁設計仍保持開啟，主頁按鈕照樣可以離開。按住中鍵移動檢視時，不論此設定為何，上一頁都會被忽略。

{{ui:workspace.cornerRulerColor}}：角尺的臂、刻度和控點會使用這個顏色，對此瀏覽器中的每個設計都有效。如果沒有自選顏色，它們在淺色主題中為棕色，在深色主題中為橘色；顏色面板中的圓形箭頭可恢復這個狀態。

{{ui:workspace.startWithCornerRuler}}：此瀏覽器中的每個新設計都會在原點自帶一把角尺，見 [量測與備註](chapter:measuring-and-notes)。既有的設計保持不變；你從某個設計中移除的角尺也不會再出現。下方的 {{ui:workspace.startCornerRulerPlace}} 可選 {{ui:workspace.startCornerRulerPlace.origin}} 或 {{ui:workspace.startCornerRulerPlace.plateCorner}}：角尺隨後覆蓋設計的建構平台，角位於左前方。

### 工作平面：平台與印表機

{{ui:workspace.printer}} 會將工作平面調整為印表機的列印平台大小，並標出超出範圍的實體，參見[列印](chapter:printing)。{{ui:workspace.showPlateLabels}} 會在平台上寫出設計名稱；選擇印表機後，還會寫上印表機名稱與成型空間。

{{ui:workspace.printerPlay}}是在你的印表機上，列印出的銷釘要能在列印出的孔中轉動所需的每側餘量。{{ui:workspace.fitTestMake}}會把用來量測它的配合測試件放到平台上；之後新的蓋子、螺帽、螺紋孔和其他相互配合的形狀的間隙、{{ui:editor.tool.split}}的連接件以及間隙檢查都以它為起點，見[列印](chapter:printing)。它保存在這個瀏覽器中，而不是設計裡。

{{ui:workspace.size}} 可為平台設定自訂尺寸，使用 {{ui:workspace.width}} 與 {{ui:workspace.length}}，單位為公釐或你選擇的單位。格線一律穿過原點，所以無論平台多大，較粗的線都會位於座標軸上。

### 工作平面：網格

{{ui:workspace.showGrid}} 顯示或隱藏平台上的格線。{{ui:workspace.gridBlockSize}} 設定格線的間距，{{ui:workspace.gridMajorEvery}} 設定較深的線是每隔 5 個還是 10 個格線步距出現；{{ui:workspace.gridMajorColor}} 給這條線專屬的顏色，平台邊框也會採用，{{ui:workspace.showAxes}} 關閉時中心十字也會採用；{{ui:workspace.gridColor}} 則是一般格線的顏色。

放大時，格線的每條線都會變寬，與 Tinkercad 相同，縮小時也仍保持可見。如果覺得太粗，可以關閉 {{ui:workspace.gridLinesGrow}}，線條在任何縮放比例下都會維持一個像素寬，與草圖中相同。

如果格線消失了，例如因為顏色被設成與平台相同，{{ui:workspace.workplane}} 區域末尾的 {{ui:workspace.resetGrid}} 會將它的可見度、顏色、間距與線寬還原為標準值，這裡的設定以及以 {{ui:workspace.makeDefault}} 儲存的預設值都會還原。

### 形狀預設值

在 {{ui:workspace.shapeDefaults}} 下，你可以用 {{ui:workspace.shape}} 選擇形狀，並設定新增它時的初始狀態：顏色、寬度、長度與高度。顏色與形狀屬性中 {{ui:inspector.saveDefaults}} 儲存的相同。{{ui:workspace.useAppDefaults}} 會將該形狀還原為應用程式的初始值。有各自設定的形狀會在 {{ui:workspace.shapeDetails}} 下顯示這些設定。這些數值只套用於新形狀，不套用於已經在平台上的形狀。{{ui:workspace.customLimit}} 可為控制點與屬性允許將該形狀做多大設定你自己的上限；留空則維持一般限制。

### 儲存的歷史記錄

在 {{ui:workspace.history}} 下，滑桿 {{ui:workspace.savedHistory}} 設定在儲存或重新開啟設計後，有多少已完成的操作仍可供復原使用。每個設計的預設值為 100 個操作。降低上限會永久捨棄該設計較早的復原步驟。

## layerling 感覺很慢的時候

layerling 會在你的瀏覽器中計算並繪製所有內容。因此在較舊的電腦上、顯示卡較弱時，或在多個大螢幕上，檢視可能會顯得遲緩。以下方法有幫助：

- **{{ui:workspace.fastMode}}** 位於 {{ui:workspace.appearance}} 下，會立即關閉所有讓檢視負擔很大的效果：陰影、所有實體的邊線與相機慣性。它也只以螢幕本身的解析度繪製檢視，在高解析度螢幕上像素最多可減少到四分之一。你自己的設定會保留，一旦關閉它就會重新生效。
- **相機持續轉動：** 轉動後放開滑鼠時，檢視會繼續轉一下子並平緩減速。這是刻意設計，不是卡頓。如果你習慣 Tinkercad 或 Fusion 360，可在 {{ui:workspace.controls}} 下關閉 {{ui:workspace.cameraInertia}}，檢視就會立刻停住。
- **個別開關：** 不使用快速模式，也可以只關閉 {{ui:workspace.showShadows}} 或 {{ui:workspace.edgeLines}}。
- **使用顯示卡：** 在 Chrome 中開啟 `chrome://gpu`（Edge 中為 `edge://gpu`）。「WebGL」旁邊應顯示「Hardware accelerated」。若顯示「Software only」，表示瀏覽器設定中的硬體加速已關閉。在 Windows 上，還可以在「設定」→「系統」→「顯示器」→「圖形」中為瀏覽器選擇「高效能」，讓它使用真正的顯示卡，而不是處理器中較弱的顯示卡。
- **簡化大型匯入網格：** 包含數十萬個三角形的模型會拖慢任何檢視。精簡的方法見檔案一章中的「簡化匯入的網格」。
- **關閉其他分頁：** 每個開啟的 layerling 分頁與其他任何 3D 頁面都會共用同一張顯示卡。
