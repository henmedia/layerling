---
title: 放置與調整形狀
summary: 形狀庫、以數字與控制點設定尺寸、顏色、旋轉、錐度與扭曲。
---

layerling 的每個零件都從一個形狀開始。其餘一切都是由形狀搭建而成：形狀彼此互補、互相挖空，或合併成一個新形狀。

## 新增形狀

點擊功能區的 {{ui:editor.addShape}}。形狀庫隨即開啟。

![形狀庫。每一張小圖都是由形狀的真實幾何渲染而成。](shot:shape-menu)

形狀庫是一份分成若干部分的清單，從 {{ui:library.section.basic}} 到 {{ui:library.section.bricksAdapter}}，每部分旁邊標有其中形狀的數量。點擊某部分的名稱會把它摺疊起來，瀏覽器會記住你摺疊了哪些；第一次時全部展開。最上方的 {{ui:library.recent}} 保存你最近放入的四個形狀。搜尋框可以依名稱與其他相關詞尋找形狀，英文與德文也可以：輸入 "USB" 會找到 {{ui:shape.port}}。輸入時只顯示有符合結果的部分；清空搜尋框後，你摺疊的部分會恢復原樣。頂部的 {{ui:myShapes.title}} 在你保存形狀之前只占一行。搜尋框下方的 {{ui:library.foldAll}} 會一次摺疊所有部分，並變成 {{ui:library.openAll}}；{{ui:library.chooseSections}} 讓你勾選形狀庫要顯示哪些部分，給那些你從不使用的部分。被隱藏的部分仍然參與搜尋，所以其中的形狀依然很容易找到；底部的一行會說明有多少部分被隱藏，並可以叫出這個選擇。 標記為收藏的形狀也會緊接在 {{ui:library.recent}} 之後顯示在 {{ui:library.favorites}} 中；{{ui:myShapes.title}}、{{ui:library.recent}} 與 {{ui:library.favorites}} 同樣可以摺疊並在 {{ui:library.chooseSections}} 中隱藏，手動摺疊 {{ui:myShapes.title}} 時其按鈕列也會一併隱藏。 若需要附筆記欄的可列印全部形狀總覽，請參閱 [全部形狀一覽](#all-shapes-at-a-glance)。

每選取一個形狀，形狀庫就會關閉。拖曳它的標題列可以移動它，讓你把它放到不會擋住目標位置的地方，例如屬性面板上方；按兩下標題列會讓它回到按鈕下方，你上次留下的位置會儲存在瀏覽器中。標題列的圖釘可讓形狀庫保持開啟，方便你連續放置多個形狀。拖曳它的左、右、下邊緣與底部兩個角落可調整大小，最大到螢幕允許的寬高；尺寸同樣儲存在瀏覽器中，按兩下邊緣即可還原。拉窄之後，形狀庫會省略名稱、只顯示圖片；把指標移到形狀上時才會出現名稱。

選一個形狀。它會跟著滑鼠指標，並在你點擊的位置落下。把它移到實體上方，它會貼在指標底下的面上，斜面也一樣，就像 Tinkercad 的 Cruise；移到空白平台上方，則落在工作平面。[[Esc]] 取消放置。等待點擊的工具（例如捲尺、角尺、備註、{{ui:camera.placeWorkplane}}、{{ui:editor.tool.layFlat}} 或邊緣工具）在你選取形狀時會被關掉，因此那一下點擊就是放置形狀。反過來，開啟其中一個工具也會把形狀放下。如果你希望形狀直接出現在平台中央，可以在設定中關閉點擊放置（{{ui:workspace.controls}} 區域的 {{ui:workspace.cruise}} 開關）。

在一個面上,指標靠近面中心時形狀會吸附到該面的中心,就像吸附到角或邊一樣;按住 [[Alt]] 可放在任意位置。如果從形狀庫把它拖到一個面上,它總是落在面的中心,按住 [[Alt]] 則落在放開的位置。它也會以同樣的方式吸附到孔的中心。

形狀庫提供：

- **{{ui:library.section.basic}}：** {{ui:shape.box}}、{{ui:shape.roundedBox}}、{{ui:shape.cylinder}}、{{ui:shape.shapedCylinder}}、{{ui:shape.slot}}、{{ui:shape.ellipse}}、{{ui:shape.polygon}}（三到二十四邊）、{{ui:shape.wedge}}、{{ui:shape.cove}}、{{ui:shape.profileBar}}、{{ui:shape.roof}}、{{ui:shape.sphere}}、{{ui:shape.cone}}、{{ui:shape.curvedCone}}（側面向內彎成像偽球面那樣的喇叭形，或向外鼓成圓頂；由 {{ui:prop.curvedConeTop}} 與 {{ui:prop.curvedConeBend}} 設定，並且像所有精確實體一樣可以薄殼與導圓角）、{{ui:shape.pyramid}}（三到二十四邊，因此也有三角錐）、{{ui:shape.trapezohedron}}（3 至 24 邊，擁有兩倍數量的平面鳶形面；預設 5 邊為十面骰子，設為 3 邊且高度約為寬度的 1.0607 倍時即為頂點直立的立方體；{{ui:prop.trapezohedronTopFlat}} 和 {{ui:prop.trapezohedronBottomFlat}} 可將一端或兩端切平，做出鑽石或寶石形狀）、{{ui:shape.gemstone}}, {{ui:shape.roundRoof}}、{{ui:shape.halfSphere}}、{{ui:shape.paraboloid}}（收窄成圓頭的穹頂，高度隨離軸距離的平方下降）、{{ui:shape.head}}（沒有臉、面罩與眼洞的光滑頭部或頭盔毛坯，可用來做角色扮演頭盔或人台；{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}} 與 {{ui:prop.headTop}} 能把它從蛋形經鐘形調成筆直的管，長度隨你定，也能像任何精確實體一樣被抽殼、偏移與用來切割）、{{ui:shape.egg}}（實心的蛋，或用 {{ui:prop.eggParts}} 做成可裝糖果的兩個空心半邊，可旋緊、插接或卡合，並排放置，可直接列印；{{ui:prop.eggWidest}}、{{ui:prop.eggBase}} 與 {{ui:prop.eggHole}} 可進一步調整形狀；{{ui:eggParts.crack}} 與 {{ui:eggParts.broken}} 為它加上鋸齒狀裂紋，可以是環繞一周的槽，也可以是兩片蛋殼）、{{ui:shape.torus}}、{{ui:shape.sector}} 和 {{ui:shape.arrow}}。
- **{{ui:library.section.vessels}}：** 從一個輪廓過渡到另一個輪廓的 {{ui:shape.loft}}，例如從方形到圓形，{{ui:shape.tube}}，由最多十二段直管與其間的彎角組成的 {{ui:shape.bentTube}}，以及 {{ui:shape.vase}}、{{ui:vase.purposePot}} 和 {{ui:prop.vaseLamp}}。
- **{{ui:library.section.holes}}：** 用於螺絲頭的 {{ui:shape.counterbore}} 與 {{ui:shape.countersink}}、用於水平孔的 {{ui:shape.teardrop}}，以及用於 USB、HDMI、DisplayPort 與 RJ45 插座的 {{ui:shape.port}}。{{ui:threadInsert.title}} 和 {{ui:magnetPocket.title}} 直接在你選取的實體上開出孔；它們不能拖入設計。用{{ui:shape.keyhole}}可以把零件掛在牆上的釘子或螺絲上。{{ui:drillJig.title}}不會切除任何東西：它在實體旁邊產生一塊引導鑽頭的板子，用來在木頭或金屬上鑽出同樣的孔。
- **{{ui:library.section.connections}}：** {{ui:shape.thread}}（螺桿、螺絲、螺帽與螺紋孔）、沉頭螺絲下的 {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}}、{{ui:shape.turningKnob}}（適配市售螺栓、螺帽、熱熔螺帽或軸的星形、蝶形、指針形與直紋握柄）、可一體列印的 {{ui:shape.hinge}}、{{ui:shape.foldingHandle}}（可摺平的提把，一體列印）、{{ui:shape.dovetail}} 與 {{ui:shape.pipeClamp}}。更多內容見[螺紋與機械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.enclosure}}：** 用於熱熔螺母與自攻螺絲的 {{ui:shape.screwBoss}}、附卡座的 {{ui:shape.snapFit}}、{{ui:shape.latch}}，以及 {{ui:shape.rib}} 或角撐板。更多內容見[螺紋與機械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.mechanics}}：** {{ui:shape.spring}}、{{ui:shape.gear}}、{{ui:shape.wormGearSet}}、{{ui:shape.hirth}}、{{ui:shape.pulley}}、{{ui:shape.ropePulley}}、用於握持的 {{ui:shape.knurl}} 與 {{ui:shape.bearing}}。
- **{{ui:library.section.machineParts}}：** {{ui:shape.stepperMotor}} 是依實際尺寸製作的 NEMA 17 馬達，可圍繞它設計支架或外殼。{{ui:shape.linearRail}} 是依實際尺寸製作的 MGN9 或 MGN12 滑軌，附有滑塊。
- **{{ui:library.section.systems}}：** {{ui:shape.gridfinity}} 收納盒與底板、{{ui:shape.toolInsert}}、{{ui:shape.sbcBoard}}（一塊依實際尺寸製作的單板電腦，用來圍繞它設計外殼）、{{ui:shape.fan}}（離心與軸流風扇，其螺絲孔和風口可以穿過壁）、{{ui:shape.vesaPlate75}}、{{ui:shape.energyChain}}、{{ui:shape.drawerCabinet}}，以及用來拼搭彈珠滑道的 {{ui:shape.marbleTrack}}。
- **{{ui:library.section.wallSystem}}：** {{ui:shape.skadis}}、{{ui:shape.skadisBin}}、{{ui:shape.skadisCup}} 和 {{ui:shape.skadisBoard}}，用於槽為 5 × 15 mm、間距 40 mm 的洞洞板，以及 {{ui:shape.skadisRail}}、{{ui:shape.skadisRailPeg}}、{{ui:shape.skadisOpenGrid}}、{{ui:shape.skadisOpenGridSnap}}、{{ui:shape.skadisOpenGridConnector}}、{{ui:shape.skadisTClip}}、{{ui:shape.skadisTClipSeat}}、{{ui:shape.skadisJoiner}}、{{ui:shape.skadisEdgeJoiner}} 和 {{ui:shape.skadisSnapPeg}}，還有適用於任何牆面的 {{ui:shape.frenchCleat}}和{{ui:shape.shelfConnector}}。更多內容見[螺紋與機械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.lettering}}：** {{ui:shape.text}}，也可沿圓弧或自繪曲線排列，以及 {{ui:shape.braille}}、{{ui:shape.nameTag}}、{{ui:shape.iconTag}}、{{ui:shape.qrCode}}、{{ui:shape.tubeHolder}} 與用來製作發光招牌零件的 {{ui:shape.lightLetters}}。更多內容見[文字](chapter:text)。
- **{{ui:library.section.decorative}}：** {{ui:shape.star}}、{{ui:shape.heart}}、{{ui:shape.crescent}}、{{ui:shape.patties}}（一塊用於鏤空模板和印章的圖案板），以及 {{ui:shape.pictureFrame}}。{{ui:shape.lithophane}} 在光線透過時顯出照片，{{ui:shape.lithophaneStand}} 讓它穩穩立住。
- **{{ui:library.section.helpers}}：** {{ui:shape.ruler}}，它只是量測工具，永遠不會出現在匯出檔案中。
- **{{ui:library.section.architecture}}：** {{ui:shape.archPart}}（提供九種風格，用於窗戶、門、屋頂和招牌）、{{ui:shape.houseRoof}}、{{ui:shape.corrugatedSheet}}、{{ui:shape.windowFrame}}、{{ui:shape.cagedLadder}}、{{ui:shape.latticeTower}}、{{ui:shape.entryStairs}} 和 {{ui:shape.gratingPlatform}}。
- **{{ui:library.section.bricks}}：** 採用常見凸點間距的扣合積木，各種尺寸都有： {{ui:brick.entry.plate}}、{{ui:brick.entry.tile}}、{{ui:brick.entry.jumper}}、{{ui:brick.entry.corner}}、{{ui:brick.entry.baseplate}}、{{ui:shape.brick}}、斜坡、{{ui:brick.entry.ridge}}、{{ui:brick.entry.round}}、{{ui:brick.entry.cone}}、{{ui:brick.entry.arch}}、{{ui:brick.entry.steps}}、{{ui:brick.entry.gutter}}、{{ui:brick.type.figure}}、{{ui:brick.type.movingFigure}}、{{ui:brick.entry.pinHole}}，以及大號與迷你積木。

要得到三角形有兩種方式：三邊的 {{ui:shape.polygon}} 是等腰三角形，也就是 Tinkercad 的「Roof」；{{ui:shape.wedge}} 則是直角三角形。兩者都是真正的三角柱。想挖出三角形孔，可複製該形狀、把副本縮小、標記為孔，再用 {{ui:editor.tool.centerOnWorkplane}} 或 {{ui:editor.tool.align}} 對齊。{{ui:editor.tool.align}} 會按三邊 {{ui:shape.polygon}} 自身的幾何中心而非邊界框來置中，而 {{ui:editor.tool.centerOnWorkplane}} 和 {{ui:shape.wedge}} 則使用邊界框，也就是包住形狀的最小方框，所以切掉一半的正方形仍算作完整正方形。命令搜尋（[[Ctrl]]+[[K]]）在「triangle」下也找得到這兩種形狀，在「roof」下則找得到多邊形。楔形的屬性裡還有{{ui:prop.wedgeAngle}}，即其斜面與平台的夾角。輸入一個角度，高度會在寬度不變的情況下隨之改變，便於把面上的工作平面設成一定的傾角。

{{ui:shape.cove}}是用於內角的條：兩個平面貼在兩面壁上，它們之間的一面是凹的。當{{ui:prop.width}}和{{ui:prop.height}}相等時，凹面是四分之一圓，平滑地過渡到兩面壁，就像倒圓的內稜；{{ui:prop.coveRadius}}讓它更平。凹面本身在兩端收尖到零；{{ui:prop.coveLand}}把兩個薄端切成平口，這樣才能列印，圓角也有邊可用。它像{{ui:shape.wedge}}一樣沿長度方向平放，並且是精確實體，因此倒角、圓角和 STEP 匯出都可以用在它上面。

形狀庫中的{{ui:shape.roof}}正是這個三邊的多邊形，插入時已平躺在一個平面上，像屋頂一樣尖角朝上。頂部的控制點改變三角形的高度，底邊保持在平台上；底部的控制點改變寬度和長度。它的三條邊固定不變；需要其他邊數時請用{{ui:shape.polygon}}。

變更{{ui:shape.pyramid}}的{{ui:prop.sides}}時，{{ui:prop.length}}和{{ui:prop.width}}會隨之調整，因此各邊相等的底面仍保持各邊相等：三個邊、寬 20 mm 時，三角形的每個邊都是 20 mm。尖頂或頂面位於底面中心的正上方。舊設計中邊數為奇數的角錐會保持原樣，直到你變更一次{{ui:prop.sides}}。

{{ui:shape.slot}} 可以一端比另一端窄，例如用在兩顆皮帶輪之間的皮帶護罩。在 {{ui:inspector.properties}} 下設定 {{ui:prop.slotSmallEnd}}；大端與膠囊同寬，兩側從一段圓弧直通到另一段圓弧。{{ui:prop.slotCentreDistance}} 是兩段圓弧圓心之間的距離，也就是兩顆皮帶輪的間距。改變小端時圓心距保持不變，膠囊會變長或變短。錐形膠囊同樣是精確實體，可套用圓角並匯出 STEP。

{{ui:shape.sector}} 是一個圓盤，你可以用 {{ui:prop.sectorAngle}}（1 到 360°）像時鐘指針一樣把它切掉一部分，從十二點鐘方向起順時針計算。{{ui:prop.innerDiameter}} 可以把它變成圓環或圓環段（為 0 時零件保持實心），{{ui:prop.sectorEndRadius}} 則把兩端倒成半圓：得到一條彎曲的槽，例如用於螢幕支架和其他需要轉動並夾緊的零件。關閉{{ui:prop.sectorRound}}後，圓會變成按所設{{ui:prop.sides}}（3 到 64，一個角在十二點鐘方向）的多邊形，例如六邊形的一塊。直徑和高度的設定方法與圓柱相同。外框仍是完整的圓，所以形狀繞圓心旋轉。

{{ui:shape.cylinder}}也可以用同樣的方式切掉一部分：{{ui:prop.cylinderAngle}}小於 360° 時，會從十二點鐘方向順時針留下一塊，像一塊蛋糕。此時對這一塊不起作用的設定（例如邊數）會隱藏。切出的這一塊仍是精確實體。

{{ui:prop.boxFrame}}一步就把{{ui:shape.box}}變成鏤空框架：只留下沿十二條稜的桿。{{ui:prop.boxFrameX}}、{{ui:prop.boxFrameY}}和{{ui:prop.boxFrameZ}}設定開口，開口在三個方向上都貫通；寬度、長度和高度減去開口後剩下的部分就是桿，初始為 2 mm 粗。帶傾斜、收窄或錐度的長方體不能做成框架，因此那時開關為灰色。框架仍是精確實體，可用於圓角和 STEP。 開口為 0 時，需要它的切口會被省去：{{ui:prop.boxFrameZ}}為 0 時，長方體變成方管。 {{ui:shape.roundedBox}}也可以做成框架：它的圓角把框架垂直的外稜倒圓，頂部和底部的圓角把頂面和底面四周的外稜倒圓，每個開口至少與側面、頂面和底面保持這段距離。除了角上的點，前面還有一個點用來設定頂邊圓角；普通{{ui:shape.box}}第一次拖動就會變成{{ui:shape.roundedBox}}。在普通{{ui:shape.box}}的屬性中，{{ui:prop.cornerFillet}}和{{ui:prop.topBottomFillet}}與這兩個點的作用相同，只是直接輸入數值。 三個開口的角在全部六個面上同時倒圓：{{ui:prop.boxFrameInnerLinked}}開啟時與外側角相同；關閉後由{{ui:prop.boxFrameInnerRadius}}單獨設定，每個開口最大為其較窄一邊的一半。 開啟{{ui:prop.boxFrameInnerEach}}後，每個開口都有自己的滑桿：上/下、前/後、左/右。做成方管時，即{{ui:prop.boxFrameZ}}為 0 且拐角為圓角，{{ui:prop.boxFrameEven}}使拐角處的壁與各邊一樣厚，此時壁厚可以小於{{ui:prop.cornerFillet}}；關閉後壁厚不會小於它。

{{ui:shape.polygon}} 在 {{ui:prop.sides}} 下方有 {{ui:prop.cornerFillet}} 滑桿，模型上還有一個拖曳點，與 {{ui:shape.roundedBox}} 一樣。無論有多少條邊，一個半徑適用於所有角。它以公釐為單位，所以拉伸後的多邊形仍保持圓角；最大值是相鄰圓角恰好相接的位置，0 則是普通多邊形。

{{ui:prop.polygonFlat}}將多邊形轉過半條邊，使朝前的是一條平邊而不是一個角。長度和寬度是在多邊形外圍的框上量測的：八邊形通常以四個角接觸這個框，因此兩個尺寸都是對角之間的距離；打開此開關後，它以四條平邊接觸這個框，兩個尺寸都是對邊之間的距離，也就是扳手的對邊寬度。六邊形的平邊這時在前後，而不是在左右。切換開關時，形體保持不變，兩個數值隨之改變。

## 全部形狀一覽

依分類列出形狀圖庫中的全部形狀，並附圖片與名稱。清單上方的按鈕可單獨列印這份總覽或儲存為 PDF；列印頁面中每個形狀下方都有一條空白橫線，方便手寫筆記。

每個形狀的全部設定、範圍與作用也收錄在[形狀目錄（PDF）](https://layerling.com/downloads/layerling-shapes-zh-tw.pdf)中。

{{shape-sheet}}

**{{ui:library.section.basic}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.box}} | 用來製作牆面、底板和外殼的長方體方塊。開啟{{ui:prop.boxFrame}}會變成12根支架組成的鏤空框架，或用{{ui:prop.cornerFillet}}把邊角修圓。 |
| {{ui:shape.roundedBox}} | 側面、頂面和底面邊緣都已倒圓的方盒。可透過{{ui:prop.cornerFillet}}與{{ui:prop.topBottomFillet}}調整圓滑度，或開啟{{ui:prop.boxFrame}}做出圓角外框。 |
| {{ui:shape.cylinder}} | 圓柱、圓盤或銷釘。將{{ui:prop.cylinderAngle}}設在360°以下，就能像切派一樣切出扇形缺口。 |
| {{ui:shape.shapedCylinder}} | 頂面與底面可向外凸起或向內凹陷的圓柱，能做出穹頂、碗狀或透鏡造型。設定{{ui:prop.shapedOpening}}即可變成圓環。 |
| {{ui:shape.slot}} | 兩端為半圓形的圓角長條或長圓孔，也很適合做皮帶護蓋。調整{{ui:prop.slotSmallEnd}}可在維持{{ui:prop.slotCentreDistance}}不變的情況下將一端收窄。 |
| {{ui:shape.ellipse}} | 可分別設定長度與寬度的橢圓柱或橢圓盤。 |
| {{ui:shape.polygon}} | 可選3到24條邊的正多角柱，適合製作三角形、六角螺母槽和多邊形立柱。開啟{{ui:prop.polygonFlat}}可讓平邊朝向正前方。 |
| {{ui:shape.wedge}} | 用於斜坡、支撐肋和斜角固定座的直角三角形塊。輸入{{ui:prop.wedgeAngle}}後，寬度不變，高度會自動跟著調整。 |
| {{ui:shape.cove}} | 用來修飾兩面牆相接內角的弧形凹面飾條。設定{{ui:prop.coveLand}}能把薄邊切平，讓列印更整齊乾淨。 |
| {{ui:shape.profileBar}} | 截面為工字、T、U、C、Z、L型、DIN導軌、鋁擠型或滑槽嵌條的型材棒，款式在{{ui:prop.profileBarType}}中挑選。 |
| {{ui:shape.sphere}} | 用於旋鈕、球形關節與圓頭蓋帽的完整球體。 |
| {{ui:shape.cone}} | 用於漏斗、腳墊與噴嘴的尖頂或平頂圓錐。{{ui:prop.topRadius}}設為0會收成尖頂，調大數值就會變成平頂。 |
| {{ui:shape.curvedCone}} | 側面像喇叭般向內弧曲或像穹頂般向外鼓起的圓錐，彎曲程度用{{ui:prop.curvedConeBend}}調整。 |
| {{ui:shape.pyramid}} | 3到24邊的金字塔角錐，變更{{ui:prop.sides}}時底面仍維持正多邊形。將{{ui:prop.topWidth}}調至大於0可做出平頂角錐。 |
| {{ui:shape.trapezohedron}} | 由3到24對菱形面構成的寶石或骰子造型，預設為十面骰。透過{{ui:prop.trapezohedronTopFlat}}與{{ui:prop.trapezohedronBottomFlat}}可把上下兩端切平。 |
| {{ui:shape.gemstone}} | 提供圓形、祖母綠、公主方、梨形、馬眼形與蛋面切割的裝飾寶石。開啟{{ui:prop.gemFlatBack}}可把底部切平，方便黏貼與免支撐列印。 |
| {{ui:shape.roof}} | 平放在工作盤上的雙坡屋頂塊。拖曳頂部控制點就能在底面貼齊平台的情況下調整屋脊高度。 |
| {{ui:shape.roundRoof}} | 平面朝下橫放的半圓柱，適合製作拱門、隧道和圓弧上蓋。 |
| {{ui:shape.halfSphere}} | 平底放置的半圓穹頂，適合做設備腳墊、按鈕和圓蓋。 |
| {{ui:shape.paraboloid}} | 向上平滑收窄成圓潤頂端的拋物面穹頂，適合反光罩、鼻錐和支腳。 |
| {{ui:shape.head}} | 沒有五官的光滑頭部與頭盔素體，適合製作Cosplay頭盔或假人頭架。透過{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}}與{{ui:prop.headTop}}可從蛋形微調成圓筒形。 |
| {{ui:shape.egg}} | 實心蛋，或依{{ui:prop.eggParts}}拆成螺紋、插接、卡扣、鉸鏈或鋸齒咬合的兩半空心可列印蛋殼。開啟{{ui:prop.eggBase}}可讓它穩穩站立。 |
| {{ui:shape.torus}} | 用於提把、密封圈與吊環的圓環（甜甜圈形）。{{ui:prop.torusTube}}設定管徑粗細，{{ui:prop.torusHollow}}可將它做成空心管環。 |
| {{ui:shape.sector}} | 依{{ui:prop.sectorAngle}}切出的平面扇形、圓弧環或弧形長槽。加入{{ui:prop.innerDiameter}}就是環形片段，調整{{ui:prop.sectorEndRadius}}可圓化兩端。 |
| {{ui:shape.arrow}} | 用來在旋鈕、蓋子或外殼上標示方向的平面箭頭。在{{ui:prop.arrowStyle}}中可切換{{ui:arrow.straight}}或{{ui:arrow.curved}}，也能加上{{ui:prop.arrowDouble}}變為雙向箭頭。 |

**{{ui:library.section.vessels}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.loft}} | 在兩個不同輪廓間平滑過渡的造型，例如方轉圓風管轉接頭。設定{{ui:prop.loftWall}}可做成空心管壁，開啟{{ui:prop.loftSmooth}}則形成柔順的S形曲線。 |
| {{ui:shape.tube}} | 圓形、方形、六角或八角截面的筆直空心管或套筒。在{{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}與{{ui:prop.bentTubeWall}}中任填兩項，第三項會自動算好。 |
| {{ui:shape.bentTube}} | 最多由12段直管與彎管組成的管路或U型線槽，適合走管與整線。U型線槽也能搭配{{ui:prop.uChannelLid}}一起使用。 |
| {{ui:shape.channelTee}} | 帶側分支和燕尾端的 U 形槽，可扣到其他槽上。在直的 U 形槽上開啟{{ui:prop.channelBranch}}可得到同樣的零件。 |
| {{ui:shape.pipeFitting}} | 用於排煙、集塵與軟管轉接的彎頭（15° 至 180°）、直通接頭、三通、Y 形三通（30° 至 60°）、四通、雙 Y 形四通或雙彎頭，各端可自由選擇承口（{{ui:pipeFitting.connection.socket}}）或插口（{{ui:pipeFitting.connection.spigot}}）與尺寸。 |
| {{ui:shape.vase}} | 可自訂輪廓、直肋、扭轉與表面花紋的花瓶或籃子。開啟{{ui:prop.vaseVaseMode}}就能以單層螺旋花瓶模式列印。 |
| {{ui:vase.purposePot}} | 底部配有{{ui:prop.vaseDrainHoles}}的花盆，並可依需求搭配合身的{{ui:prop.vaseSaucer}}、內盆或壁掛架。 |
| {{ui:prop.vaseLamp}} | 免支撐列印的燈罩，提供圓錐、鐘形、圓頂、燈籠與圓鼓造型，附帶燈座支架或底座。{{ui:prop.vaseLampBulb}}可幫忙檢查燈泡是否放得進去。 |

**{{ui:library.section.holes}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.counterbore}} | 階梯沉頭{{ui:inspector.hole}}，能將內六角圓柱頭螺絲（DIN 912）的螺帽埋進表面下方。選擇{{ui:prop.screwHoleSize}}套用規格，或開啟{{ui:prop.screwHoleSlot}}留出微調空間。 |
| {{ui:shape.countersink}} | 錐形沉頭{{ui:inspector.hole}}，讓平頭埋頭螺絲（DIN 7991）鎖緊後與表面切齊。開啟{{ui:prop.screwHoleBothSides}}可在板材正反兩面都開沉頭斜角。 |
| {{ui:shape.teardrop}} | 側面用的橫向螺絲{{ui:inspector.hole}}，頂端帶45°尖角，讓水平圓孔不需支撐也能印得圓順不塌垂。 |
| {{ui:shape.port}} | 專為USB、HDMI、DisplayPort、RJ45、音訊孔、面板按鍵、XT60或D-Sub接頭設計的面板開孔{{ui:inspector.hole}}。在{{ui:prop.portPreset}}挑好接頭種類，並加上{{ui:prop.portClearance}}配合列印壁厚與公差。 |
| {{ui:shape.keyhole}} | 放在零件背面的鑰匙孔型{{ui:inspector.hole}}，能直接套上牆壁的螺絲或釘子並貼平牆面。 |
| {{ui:threadInsert.title}} | 直接在選取的實體上切出對應熱熔銅螺母的盲孔。選好{{ui:threadInsert.size}}後，點一下要開孔的表面即可放置。 |
| {{ui:magnetPocket.title}} | 直接在選取的實體上挖出圓形磁鐵凹槽，底下還附一個較小的溢膠井。選好{{ui:magnetPocket.size}}後，點一下目標表面即可放置。 |
| {{ui:drillJig.title}} | 產生一塊帶導引孔的板子，列印出來後可以把某個面上的孔照樣鑽到木頭或金屬上。點一下該面並選好{{ui:drillJig.size}}即可；實體本身不會改變。 |

**{{ui:library.section.connections}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.thread}} | 在{{ui:inspector.threadRole}}下製作公制、英制、管牙或瓶口規格的牙條、螺絲、螺母或內螺紋{{ui:inspector.hole}}。加上{{ui:prop.clearance}}可讓列印出的螺紋轉起來更順手。 |
| {{ui:shape.washer}} | 符合ISO 7089標準的平墊片，用來分散螺栓受力或墊開零件間距，尺寸透過{{ui:prop.washerSize}}調整。 |
| {{ui:shape.finishingWasher}} | 弧面碗狀裝飾墊片，讓埋頭螺絲鎖在木板或面板上時有整齊俐落的收邊，尺寸隨{{ui:prop.screwHoleSize}}設定。 |
| {{ui:shape.turningKnob}} | 套在市售螺栓、螺母、螺母嵌件或轉軸上的手轉旋鈕。在{{ui:prop.turningKnobGrip}}挑選外圈握把造型，在{{ui:prop.turningKnobCenter}}設定對應的孔槽。 |
| {{ui:shape.hinge}} | 一體成型列印鉸鏈，有插銷、無銷、錐形、可拆式與卡扣式五種款式，並可附帶螺絲孔。{{ui:prop.hingeClearance}}確保開合順暢，{{ui:prop.hingeAngle}}可預覽折疊角度。 |
| {{ui:shape.foldingHandle}} | 一體成型列印的折疊提把，透過{{ui:foldingHandle.mount}}可選擇平貼牆面或收入凹槽盤內。調整{{ui:foldingHandle.play}}能控制關節撥開的鬆緊度。 |
| {{ui:shape.dovetail}} | 沿單一方向滑入卡緊兩個零件的鳩尾楔形接頭。將它複製成帶有{{ui:prop.dovetailClearance}}的{{ui:inspector.hole}}，就能直接切出對應的母槽。 |
| {{ui:shape.pipeClamp}} | 用來固定一條或兩條水管、電線的管夾。在{{ui:pipeClamp.parts}}可切換{{ui:pipeClamp.onePiece}}、{{ui:pipeClamp.twoHalves}}、{{ui:pipeClamp.strap}}與{{ui:pipeClamp.pClip}}。 |

**{{ui:library.section.enclosure}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.screwBoss}} | 外殼內部用來鎖熱熔銅螺母或自攻螺絲的倒角圓螺柱。在{{ui:prop.screwBossFastener}}挑選緊固件種類，較高的柱體可開啟{{ui:prop.screwBossGussets}}加上補強肋。 |
| {{ui:shape.snapFit}} | 帶有彈性的卡鉤與對應卡槽，讓盒蓋免用螺絲就能咔噠扣上。用{{ui:prop.snapFitPart}}選擇同時放置或單獨放置其中一半，並透過{{ui:prop.snapFitRetainAngle}}設定永久固定或可拆開。 |
| {{ui:shape.latch}} | 由兩支箱壁固定銷與一個扣夾組成的外掛盒扣。用{{ui:prop.snapFitPart}}決定一起放或分開擺，再用{{ui:prop.latchSpacing}}對齊盒蓋接縫。 |
| {{ui:shape.rib}} | 用來強化薄壁與底板的直條補強肋或三角形轉角支撐。開啟{{ui:prop.ribFoot}}可加上較寬的底座來減少列印翹曲。 |
| {{ui:shape.panelScale}} | 在 {{ui:panelScale.type}} 中選擇 {{ui:panelScale.type.dial}} 或 {{ui:panelScale.type.linear}}，為前面板產生刻度線與正向數字。切換為 {{ui:inspector.hole}} 可凹刻，點擊 {{ui:panelScale.addShaftHole}} 或 {{ui:panelScale.addSliderSlot}} 可新增相符開孔。 |
| {{ui:shape.tyre}} | 用於模型汽車、卡車和曳引機的輪胎。選一個 {{ui:wheel.preset}}，或輸入真實的 {{ui:wheel.designation}} 和 {{ui:wheel.scale}}，再設定截面、{{ui:tyre.tread}} 和 {{ui:tyre.text}}。點擊 {{ui:wheel.addRim}} 會在裡面放入相配的輪圈。 |
| {{ui:shape.rim}} | 與同尺寸輪胎相配的輪圈。在 {{ui:rim.style}} 中選擇輻條或圓盤，輪轂可設定 {{ui:rim.bolts}} 和 {{ui:rim.cap}}，{{ui:rim.axle}} 可配圓形、D 形、方形或六邊形車軸。點擊 {{ui:wheel.addTyre}} 會在上面套上相配的輪胎。 |

**{{ui:library.section.mechanics}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.spring}} | 用於彈性列印零件的螺旋彈簧、波浪片簧或發條式渦捲彈簧，形式在{{ui:prop.springForm}}中選擇。 |
| {{ui:shape.gear}} | 在{{ui:inspector.gearType}}下可建立正齒輪、斜齒輪、人字齒輪、傘齒輪、內齒輪、齒條、蝸桿、蝸輪與棘輪。互相咬合的齒輪必須使用相同的{{ui:prop.gearModule}}。 |
| {{ui:shape.wormGearSet}} | 直接放上一對已經對齊咬合好的蝸桿與弧面蝸輪，輕鬆做出體積小、減速比高的直角傳動機構。 |
| {{ui:shape.hirth}} | 帶有端面齒的離合器圓盤，能與翻轉後的複製件在固定角度精準鎖合。將{{ui:prop.hirthProfile}}切為{{ui:hirth.profileSaw}}就變成單向棘輪。 |
| {{ui:shape.pulley}} | 帶擋緣、輪轂與馬達軸孔或軸承孔的GT2/HTD/T5/AT5正時皮帶輪與V型皮帶輪。在{{ui:prop.pulleyGroove}}挑選皮帶槽型，並在{{ui:prop.pulleyBearing}}按需加入軸承座。 |
| {{ui:shape.ropePulley}} | 用於繩索與鋼索的圓弧槽滑輪，帶有兩側擋緣，也可選配{{ui:prop.pulleyBearing}}。 |
| {{ui:shape.knurl}} | 帶有直紋、交叉網紋或圓滑滾花溝槽的圓柱握把，適合旋鈕與工具手把，花紋在{{ui:prop.knurlPattern}}中選擇。 |
| {{ui:shape.bearing}} | 免支撐一體成型列印的平面軸承，由兩個互鎖不脫落的圓環組成。挑選像608之類的{{ui:prop.bearingPreset}}預設，再依你的印表機微調{{ui:prop.bearingClearance}}。 |

**{{ui:library.section.machineParts}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.stepperMotor}} | 設計固定座與外殼專用的1:1實寸NEMA 17步進馬達樣板。切換為帶有{{ui:stepperMotor.clearance}}和{{ui:stepperMotor.pilotReach}}的{{ui:inspector.hole}}，就能自動切出馬達開孔。 |
| {{ui:shape.linearRail}} | 依實際尺寸製作的 MGN9 或 MGN12 滑軌及其滑塊，用於設計印表機和其他機器。沿滑軌拖曳滑塊，把其中任一個切換為{{ui:inspector.hole}}，即可切出它的位置和螺絲孔。 |

**{{ui:library.section.systems}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.gridfinity}} | 符合42 mm格線的模組化Gridfinity收納盒、托盤與底板，在{{ui:prop.gridfinityType}}中挑選，並支援隔板、標籤座、好拿取弧面與堆疊凸緣。 |
| {{ui:shape.toolInsert}} | 從照片或SVG輪廓描邊建立工具凹槽的客製化收納托盤，可放進抽屜或搭配{{ui:toolInsert.base.gridfinity}}底座使用。 |
| {{ui:shape.sbcBoard}} | 用來為Raspberry Pi、ESP32、Arduino等開發板設計外殼的實寸樣板。將它設為帶有{{ui:sbcBoard.reach}}的{{ui:inspector.hole}}，連接埠就會直接貫穿外殼開孔。 |
| {{ui:shape.fan}} | 用於風道與固定架的鼓風機及軸流風扇（例如5015或4010）實寸樣板。設為帶有{{ui:fan.inletReach}}與{{ui:fan.outletReach}}的{{ui:inspector.hole}}，即可切出進排風口與螺絲孔。 |
| {{ui:shape.vesaPlate}} | 具有75 × 75 mm或100 × 100 mm VESA四孔配置的平面安裝板，適用於螢幕與迷你主機，孔距在{{ui:vesaPlate.pattern}}中選擇。 |
| {{ui:shape.energyChain}} | 盤成螺旋狀一體列印的拖鏈，用來整理並保護移動中的線材，兩端可選配固定接頭。選擇{{ui:energyChain.size}}並調整{{ui:energyChain.pinPlay}}讓鏈節靈活擺動。 |
| {{ui:shape.drawerCabinet}} | 用來放小零件的櫃子，櫃壁平放列印後互相插接，並配有合適的抽屜。選擇外部尺寸和抽屜數量，並在 {{ui:drawerCabinet.part}} 中選擇要列印的內容。 |
| {{ui:shape.marbleTrack}} | 給彈珠軌道或小玩具車使用的直線、彎道與螺旋軌道段，兩端附有適用耗材絲的對齊插銷孔。 |

**{{ui:library.section.wallSystem}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.skadis}} | 適用40 mm間距、5 × 15 mm長孔洞洞板的掛鉤背板，可選素板或在{{ui:prop.skadisHookStyle}}中挑選J型鉤、雙臂鉤、叉鉤、層板或插銷。開啟{{ui:prop.skadisSnapLock}}可防止掛件向上滑脫。 |
| {{ui:shape.skadisBin}} | 附帶背面掛鉤的敞口洞洞板收納盒，可選配標籤框、取物缺口與隔板。開啟{{ui:prop.skadisSnapLock}}後，伸手拿東西時盒子不會跟著脫落。 |
| {{ui:shape.skadisCup}} | 附背面掛鉤的圓形或橢圓形洞洞板收納杯，適合放筆、工具或噴罐。將{{ui:prop.skadisFloor}}設為0就會變成底部鏤空的圓環架。 |
| {{ui:shape.skadisBoard}} | 可自行列印的洞洞板，具備40 mm格線的5 × 15 mm長孔、靠牆墊柱與輕量化花紋。板面大於熱床時可用{{ui:prop.skadisSplit}}拆分成多塊。 |
| {{ui:shape.skadisRail}} | 背面設有25 mm間距直向鑰匙孔槽的背板，可滑掛在圓形或八角形牆面掛釘上，款式在{{ui:prop.skadisRailSlot}}中選擇。 |
| {{ui:shape.skadisRailPeg}} | 與{{ui:shape.skadisRail}}搭配使用的單顆20 mm圓形牆面掛釘，附沉頭螺絲孔，鎖在牆面或木板上就能掛置配件。 |
| {{ui:shape.skadisOpenGrid}} | 採用28 mm方格網格、邊緣附連接插槽的模組化openGrid牆面基板。在{{ui:prop.skadisOpenGridType}}中挑選{{ui:skadis.openGridFull}}或{{ui:skadis.openGridLite}}。 |
| {{ui:shape.skadisOpenGridSnap}} | 正面齊平、可卡入28 mm openGrid格位中的卡扣件，方便將自製掛架群組結合上去。在{{ui:prop.skadisOpenGridType}}中搭配基板選擇{{ui:skadis.openGridSnapFull}}或{{ui:skadis.openGridSnapLite}}。 |
| {{ui:shape.skadisOpenGridConnector}} | 雙向連接卡扣，可壓進相鄰兩塊openGrid基板的邊緣插槽中，將兩塊板邊對邊扣緊。 |
| {{ui:shape.skadisTClip}} | 免支撐列印的四分之一圈旋轉扣件，穿過{{ui:shape.skadisTClipSeat}}後鎖緊在5 × 15 mm長孔上。可挑選{{ui:skadis.tClipStandard}}或{{ui:skadis.tClipFlush}}。 |
| {{ui:shape.skadisTClipSeat}} | 用來在自製零件上固定{{ui:shape.skadisTClip}}的內凹底座。開啟{{ui:prop.tClipSeatHole}}並設定{{ui:prop.tClipSeatWall}}，群組結合時就會自動挖出圓形安裝孔。 |
| {{ui:shape.skadisJoiner}} | 帶定位銷的扁平背接片，從背後跨接兩塊洞洞板的接縫，讓40 mm長孔格線保持對齊。 |
| {{ui:shape.skadisEdgeJoiner}} | 套在兩塊相接洞洞板外緣的纖細C型夾，連接兩片板材的同時不會擋住任何孔位。 |
| {{ui:shape.skadisSnapPeg}} | 頂部內建彈簧卡榫的單支洞洞板掛銷，能穩穩卡進5 × 15 mm長孔，拿取物品時也不會跟著掉出來。 |
| {{ui:shape.frenchCleat}} | 一對斜面互鎖的法式掛條，讓重物穩固上牆且往上提起就能拆下。在{{ui:frenchCleat.part}}中可選成對或只做其中一半。 |
| {{ui:shape.shelfConnector}} | 將木板或列印板拼成層架的U型槽接頭，在{{ui:prop.shelfConnectorType}}中提供轉角、T型、十字、直線與3D轉角等款式。 |

**{{ui:library.section.lettering}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.text}} | 用內建字型或你自己的字型做出立體文字。開啟{{ui:prop.textCurved}}可排成圓弧形，使用{{ui:prop.textPath}}則能讓文字沿任意曲線貼合排列。 |
| {{ui:shape.braille}} | 符合ISO 17049規範的凸起觸覺點字，適合製作標牌與標籤。輸入文字並在{{ui:braille.grade}}選擇轉換分級。 |
| {{ui:shape.nameTag}} | 帶有立體文字、邊框與吊環孔的成品鑰匙圈或行李牌，分成可列印的色層。開啟{{ui:nameTag.flush}}即可讓所有顏色正面朝下平齊列印。 |
| {{ui:shape.iconTag}} | 使用你的SVG、PNG或JPG圖示製作分色層可列印徽章與吊牌，也能設定數量一次排滿整張列印床。 |
| {{ui:shape.qrCode}} | 支援雙色列印的立體QR碼，可用於連結、Wi-Fi密碼或聯絡名片。在{{ui:qrCode.style}}挑選純QR碼、浮凸或陰刻樣式。 |
| {{ui:shape.lightLetters}} | 用文字、扁平實體或 SVG 製作的發光字零件：每個字一個外殼，裡面留有放 LED 燈條的空間，外加一片透光蓋板。在 {{ui:lightLetters.cover}} 中選擇蓋板蓋在側壁上還是嵌在裡面；字與字可以用連接條或底板連在一起。 |
| {{ui:shape.tubeHolder}} | 用來卡住可彎曲矽膠 LED 燈管（也叫霓虹軟燈條）的開口槽：沿物體或 SVG 的輪廓、沿開放的線，或穿過一個詞的字母。你設定燈管的尺寸、露出多少以及能彎多急；視窗會告訴你要剪哪幾段。 |

**{{ui:library.section.decorative}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.star}} | 用於裝飾、印章與挖孔的多角星形。調整{{ui:prop.starPoints}}與{{ui:prop.starInnerSize}}，就能從銳利星芒變成飽滿徽章。 |
| {{ui:shape.heart}} | 適合禮品、吊墜與鑲嵌裝飾的立體愛心。{{ui:prop.heartTipFillet}}能把底部尖端修圓，搭配{{ui:editor.tool.cookieCutter}}還能轉成餅乾壓模。 |
| {{ui:shape.crescent}} | 適合飾品、吊墜與鑲嵌的彎月造型。{{ui:prop.crescentThickness}}調整弧身厚薄，{{ui:prop.crescentTipFillet}}可柔化兩端尖角。 |
| {{ui:shape.patties}} | 佈滿蜂巢、網格、條紋或愛心等重複孔洞或浮凸圖樣的板材，適合型板、通風網與印章。可搭配{{ui:prop.pattiesPattern}}與{{ui:prop.pattiesMode}}設定。 |
| {{ui:shape.pictureFrame}} | 具備背面嵌槽、背板、立架或壁掛孔的可列印相框，適合照片與立體透光浮雕（Lithophane）。 |
| {{ui:shape.lithophane}} | 把照片做成薄板，光線透過時顯出畫面：平面、弧形、圓形燈，或有四個面的燈籠。{{ui:lithophane.load}} 可載入你自己的照片，卡片會立即顯示亮燈時的樣子。 |
| {{ui:shape.lithophaneStand}} | 帶插槽的條形底座，用來立住平面的透光浮雕；或者圓形、方形的燈底座，可放入 LED 茶蠟燈，或安裝 E27、E14 燈座。 |

**{{ui:library.section.helpers}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:shape.ruler}} | 即時量測尺，可直接在畫面中顯示並修改相接觸形狀的尺寸，且匯出模型時不會包含它。立起來就能量高度。 |

**{{ui:library.section.architecture}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:archPart.cat.cottage}} | 配合鐵道模型比例的英式農舍大門、菱格鉛條窗、上下對開馬廄門、眉形老虎窗與石造煙囪零件。 |
| {{ui:archPart.cat.klinker_stadthaus}} | 用於鐵道模型與場景的磚砌連棟街屋窗戶、馬車大門、商店門面、磚砌拱門與牆頂壓簷。{{ui:archPart.addCutout}}可一併加上對應的牆面開孔。 |
| {{ui:archPart.cat.viktorianisch}} | 用於歷史建築模型的維多利亞雙拱窗、上下拉窗、英式店面櫥窗、拱廊與方凸窗元件。 |
| {{ui:archPart.cat.industrie}} | 適合工業風場景的鑄鐵工廠窗、廠房大門、拉門、鋸齒屋頂天窗與空心煙囪。{{ui:archPart.addCutout}}可同時加上相配的牆洞。 |
| {{ui:archPart.cat.western}} | 專為美國西部微縮場景設計的酒館對開擺門、高面假立面、附遮棚的陽台門與山牆窗。 |
| {{ui:archPart.cat.gotik}} | 用於城堡與教堂模型的哥德式尖拱花窗、雙聯尖窗、玫瑰窗、山牆大門、射箭狹縫與石像鬼。 |
| {{ui:archPart.cat.schilder}} | 可填上自訂文字的復古酒館懸吊招牌架、紋章盾牌、西部絞架式吊牌與店鋪招牌。做雙面吊牌時可開啟{{ui:archPart.textBothSides}}。 |
| {{ui:archPart.cat.klassisch}} | 經典歐式拱窗、百葉與花台窗、圓形牛眼窗、鑲板門、穀倉門與凸窗。{{ui:archPart.addCutout}}會自動加上對應的牆面洞口。 |
| {{ui:archPart.cat.dach}} | 可直接擺上斜屋頂的雙坡、三角、圓拱與單坡老虎窗加上空心煙囪，用{{ui:archPart.roofAngle}}對齊屋頂斜度。 |
| {{ui:shape.houseRoof}} | 在{{ui:houseRoof.type}}可選擇雙坡、四坡、半四坡、複折、法式孟莎或單坡的完整模型房屋屋頂，專為平放免支撐列印設計。 |
| {{ui:shape.corrugatedSheet}} | 波浪、梯形、肋條、R型板、Ag型板或立邊接縫造型的浪板屋頂與牆面外覆板，板型在{{ui:prop.corrugatedType}}挑選。 |
| {{ui:shape.windowFrame}} | 為建築模型設計、以毫米為單位均分窗格的平面格柵窗框。 |
| {{ui:shape.cagedLadder}} | 用於模型筒倉、儲槽與工廠牆面的直立固定爬梯，可選配{{ui:cagedLadder.cage}}。 |
| {{ui:shape.entryStairs}} | 附頂端平台與選配扶手的模型建築入口短階梯，在{{ui:entryStairs.style}}可挑選實心水泥或鏤空木梯樣式。 |
| {{ui:shape.gratingPlatform}} | 各邊可單獨開啟欄杆並附可選爬梯口的工業走道平台，在{{ui:gratingPlatform.grating}}選擇浮雕格紋或鏤空條柵。 |
| {{ui:shape.latticeTower}} | 可以互相疊裝的天線塔部件：格構標準節、附管子套管的頂節、底板和頂板。 |

**{{ui:library.section.bricks}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:brick.entry.plate}} | 1片積木板高（3.2 mm）的扁平拼插薄板，上方有凸點、底部有卡合管，適合當地板與薄層。 |
| {{ui:brick.entry.tile}} | 頂面沒有凸點的光滑1片高積木平滑磚，適合平整地面、頂面收尾與乾淨邊框。 |
| {{ui:brick.entry.jumper}} | 頂部凸點設在網格正中間的扁平錯位板，能讓上層積木偏移半個顆粒寬度。 |
| {{ui:brick.entry.corner}} | L形轉角積木薄板，能順暢地讓牆面與收邊繞過90°轉角。 |
| {{ui:brick.entry.baseplate}} | 底部實心平底、尺寸為16 × 16顆粒的大型底板，可直接平放桌上當穩固地基。 |
| {{ui:shape.brick}} | 8 mm顆粒間距的標準3片高（9.6 mm）拼插積木。調整{{ui:brick.play}}可讓列印出的積木在你的印表機上緊度剛好。 |
| {{ui:brick.entry.slope}} | 頂端附有一排凸點的經典45°斜坡磚，適合斜屋頂與斜面收邊。 |
| {{ui:brick.entry.slopeFlat}} | 緩角度斜坡積木，適合平緩屋頂、斜坡道與汽車引擎蓋。 |
| {{ui:brick.entry.slopeSteep}} | 高達6片板厚度的陡峭斜坡磚，適合尖山牆、高塔與陡斜牆面。 |
| {{ui:brick.entry.slopeInverted}} | 斜面從下方往內斜切的倒斜坡積木，適合懸挑結構、拱門與船殼。 |
| {{ui:brick.entry.ridge}} | 兩側皆有斜面的屋脊積木，用來蓋住兩片屋頂斜坡交會的頂端。 |
| {{ui:brick.entry.round}} | 3片高圓柱積木，適合製作柱子、高塔與儲槽。 |
| {{ui:brick.entry.roundPlate}} | 1片板厚的薄圓盤積木，適合做燈具、按鈕與圓形分層。 |
| {{ui:brick.entry.cone}} | 頂端帶一顆凸點的圓錐積木，適合尖塔、火箭、煙囪與機頭。 |
| {{ui:brick.entry.arch}} | 下方挖出圓弧通道的拱門積木，適合搭橋樑、城門與拱廊。 |
| {{ui:brick.entry.steps}} | 往後逐排墊高一顆凸點高度的階梯積木，用來拼出迷你樓梯。 |
| {{ui:brick.entry.gutter}} | 頂面無凸點並帶有一道貫通凹槽的槽型積木，適合做屋簷排水溝、軌道或走線槽。 |
| {{ui:brick.type.figure}} | 站立在兩個凸點上的一體式迷你積木人偶，臉上的鼻子標示正面方向。更改{{ui:brick.plates}}可調整成小孩或大人身高。 |
| {{ui:brick.type.movingFigure}} | 平放列印的四件式可動積木人偶，扣合組裝後頭部能轉動、手臂可擺動。調整{{ui:brick.play}}可讓卡扣關節更緊或更鬆。 |
| {{ui:brick.entry.pinHole}} | 側面開有一排橫向圓銷孔的科技橫樑積木，用來穿入輪軸與連接插銷。 |
| {{ui:brick.entry.large}} | 雙倍比例（16 mm顆粒間距）的大顆粒積木，適合好抓握的大塊積木與穩固作品。 |
| {{ui:brick.entry.mini}} | 一半比例（4 mm顆粒間距）的迷你積木，適合小巧微縮模型與精細細節。 |

**{{ui:library.section.bricksBuild}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:brick.entry.window}} | 直接卡入積木牆面的4顆粒寬、9片高長窗框。 |
| {{ui:brick.entry.windowWide}} | 適合寬大屋牆正面與商店櫥窗的6顆粒寬、6片高寬窗框。 |
| {{ui:brick.entry.door}} | 高度足以讓積木人偶走過的4顆粒寬、18片高完整門框。 |
| {{ui:brick.entry.fence}} | 適合欄杆、庭院與陽台的4顆粒寬、3片高柵欄積木。 |

**{{ui:library.section.bricksMotion}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:brick.entry.gear}} | 可在顆粒網格上咬合的小型2顆粒寬積木齒輪（16齒），附十字軸孔。使用{{ui:prop.boreRotation}}可對齊齒牙與十字軸的方向。 |
| {{ui:brick.entry.gearMedium}} | 附十字軸孔的中型3顆粒寬積木齒輪（24齒），兩顆相隔3顆粒就能順暢咬合。 |
| {{ui:brick.entry.gearLarge}} | 附十字軸孔的大型5顆粒寬積木齒輪（40齒），適合低速高扭力的積木傳動。 |
| {{ui:brick.entry.wheel}} | 專為平放列印設計的3顆粒積木輪，帶有十字軸孔，適合車輛與滑輪使用。 |
| {{ui:brick.entry.axleHole}} | 2 × 2積木薄板，在四顆凸點正中央開有垂直軸孔，方便轉軸直直向下穿過。 |

**{{ui:library.section.bricksHinge}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:brick.entry.hinge}} | 精巧的1 × 2鉸鏈薄板；列印兩片後將其中一片轉向，再穿入一段1.75 mm線材當作轉軸即可。 |
| {{ui:brick.entry.hingeWide}} | 適合較重上蓋、斜坡與折疊牆的寬版2 × 4鉸鏈薄板，同樣以1.75 mm線材作為連接軸銷。 |

**{{ui:library.section.bricksAdapter}}**

| 形狀 | 用途 |
| --- | --- |
| {{ui:brick.type.studHoles}} | 一整組凸點孔洞挖槽，與任意平坦底面群組結合後，就能讓你自建的形狀扣上積木。 |
| {{ui:brick.type.undersideHole}} | 一步就把包含卡合圓管的完整積木薄板中空底面構造，直接切進你自建的形狀中。 |
| {{ui:brick.type.looseStuds}} | 沒有底板的獨立凸點陣列，放到任何平坦頂面並群組結合，就能讓其他積木往上拼扣。 |

## 形狀的設定

選取形狀後，它的設定會立刻出現在右側。最上方是名稱，旁邊的鉛筆（{{ui:outliner.rename}}）可讓你輸入新名稱。按 [[Enter]] 保留，按 [[Esc]] 取消，名稱為空則還原形狀的預設名稱。再往右，掛鎖可鎖住形狀、避免誤移動，眼睛圖示則可隱藏它；鎖定或隱藏的形狀其按鈕會以橘色填滿，狀態一目了然。最左側的箭頭會把設定收合到只剩標題列。下方的卡片點擊標題即可展開與收起（{{ui:inspector.properties}}、{{ui:inspector.position}}、{{ui:inspector.rotation}}、{{ui:inspector.taper}}、{{ui:inspector.twist}} 以及特殊形狀的卡片）；layerling 會記住你留下哪些展開的卡片，下一個形狀與下次造訪都適用。

設定停靠在右側邊緣。如果它擋住你想看的內容，拖曳標題列就能讓它浮動到你放下的位置；下一個形狀也會留在那裡。把它拖回右上角，或按兩下標題列，它就會重新停靠。浮動或收合時，吸附步距會從設定底部移到工作平面的右下角。

![圓柱的設定：實體或孔、直徑與高度，可用數字和滑桿設定。](shot:editor-overview)

- **{{ui:inspector.solid}} 或 {{ui:inspector.hole}}：** 實體保留材料，孔則移除材料。點擊 {{ui:inspector.solid}} 會開啟顏色；你在那裡調出的自訂顏色之後會留在 {{ui:inspector.recentColors}} 下，最多最近八個。更多內容見[實體與孔](chapter:solids-and-holes)。{{ui:inspector.keptColors}} 那一列的圖釘可永久保留你選的顏色：它獨佔一列，較新的顏色永遠不會把它擠掉，再按同一枚圖釘即可取消保留；這個瀏覽器最多保留 21 種顏色。
- **{{ui:inspector.transparent}}：** 讓你能看穿實體，例如看清它後面的形狀。
- **{{ui:inspector.finish}}：** 在顏色下方，用於展示模型：{{ui:finish.matte}}、{{ui:finish.glossy}}、{{ui:finish.metal}}、{{ui:finish.brushed}}、{{ui:finish.wood}}、{{ui:finish.stone}} 或像從裡面點亮一樣的 {{ui:finish.glow}}。顏色仍由你決定：灰色金屬看起來像鋼，金色像黃銅；木材沿長度方向顯示年輪，石材顯示帶紋理的斑點。下方的 {{ui:inspector.finishPresets}}（如 {{ui:finishPreset.steel}}、{{ui:finishPreset.brass}} 或 {{ui:finishPreset.oak}}）一鍵設定外觀和合適的顏色。{{ui:finish.standard}} 取消外觀。它和 {{ui:inspector.transparent}} 一樣只影響顯示：列印、檔案中的顏色和所有匯出都不變。
- **{{ui:inspector.multicolor}}：** 適用於群組或綁定；[[Shift]]+[[M]] 可切換。開啟後，群組中的每個部件都顯示自己的顏色，被孔挖成單一實體的群組也一樣（孔留下的壁會採用被挖入實體的顏色）。群組中的兩個部件平齊疊在一起時，重疊處取物件清單中位置較高的那個部件的顏色；在綁定中，那裡顯示的是較小的部件。為群組選顏色會關閉這個選項，並為整個群組上色；各部件自己的顏色仍保留在底下，因此再次開啟時會恢復。綁定一開始就是開啟的；關閉後，綁定會以單一顏色顯示與匯出。你新建立的純實體群組一開始是關閉的，顯示為一個整體；先前建立的群組仍顯示各部件的顏色。為某個群組開啟後，之後新建立的群組也會一開始就開啟，直到你再次為某個群組關閉它；瀏覽器會記住這個選擇。匯出 3MF 時每個部件都保留顏色，切片軟體便能據此把各部件對應到線材；OBJ 把顏色記錄在頂點上，因此那裡兩種顏色的交界會稍微粗糙一些。開關下方的 {{ui:inspector.partColors}} 列出群組或綁定中的實體部件（超過 12 個時沒有此清單；孔不列出，被挖成單一網格的群組也沒有此清單），每個部件附一個色塊：選一次顏色只會為該部件重新上色，不必開啟群組，並算作一個復原步驟。將多種顏色的{{ui:editor.tool.bundle}}與匯入的實體或孔一起群組時會保留顏色：群組時開關預設開啟。含有已上色實體的群組也是如此。
- **{{ui:inspector.properties}}：** 尺寸以及屬於這個形狀的一切。圓柱有直徑、高度與邊數。圓管或圓環則有 {{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}（用於已知軸徑的襯套）與壁厚：任意兩個值可得出第三個，輸入順序不拘。最後輸入的值保持不變，第三個隨之改變：壁厚 1 公釐，再輸入外徑 30 公釐，內徑就是 28 公釐。尚未輸入任何一個時：設定外徑時內孔保持不變、壁厚隨之改變；設定內徑時外徑保持不變、壁厚隨之改變；內孔比管更寬時，外徑會按壁厚增大。管的長度就是它的高度。被拉過一邊、不再是圓形的管，會以長度與寬度兩個值取代原本的單一外徑；在那裡改變寬度時壁厚保持不變。在 {{ui:prop.bentTubeProfile}} 與 {{ui:prop.bentTubeInnerProfile}} 下，直管也能像 {{ui:shape.bentTube}} 一樣，在外部或內部採用 {{ui:bentTube.profileSquare}}、{{ui:bentTube.profileHexagon}} 或 {{ui:bentTube.profileOctagon}}（以對邊距離量測），或選擇 {{ui:bentTube.innerNone}} 做成實心棒。在那裡，輸入比管子更寬的內部尺寸時，管子同樣會依壁厚變大。齒輪有齒數，彈簧有圈數。離開預設值的數值，名稱旁會出現一個小箭頭：點擊它只還原該數值，無論你之後還做了什麼，這點與復原不同。按兩下滑桿也一樣，這裡以及工作區設定中的滑桿都是如此。用滑鼠拖曳時，長度滑桿會吸附到吸附步距，因此高度會落在整數公釐（格線關閉時與短滑桿上不會）；輸入的值與滑桿上的方向鍵仍保持精確。底部的 {{ui:inspector.saveDefaults}} 會把目前的值設為這類形狀的起始值（等同設定中的 {{ui:workspace.shapeDefaults}}），{{ui:inspector.resetDefaults}} 則還原為應用程式自己的預設值。 開啟{{ui:prop.tubeBoreHole}}後，管子群組時其孔算作空洞：它也會切開與管子群組在一起的實體的壁，於是T形相接的兩根管子彼此貫通。帶有開口的彎管也有相同的開關。 對於外圓內圓的管子，{{ui:prop.bellEnd}} 可將一端或兩端擴大為插接承口，用來接入另一根相同外徑的管子，具備 {{ui:prop.bellDepth}}、{{ui:prop.bellClearance}}（預設取印表機實測間隙）與內部 45° 止檔錐面。列印時將承口朝下放在列印板上即可免支撐（內部為 45° 錐面），承口朝上也能列印；建議先列印一小段試配，且列印的插接接頭不保證氣密。
- **{{ui:inspector.makeEllipse}}：** 僅適用於圓柱。圓柱一律是圓的：只有一個直徑，每個控制點都會同時改變兩側。想要橢圓，點擊這個選項，它就會變成 {{ui:shape.ellipse}}——同一個實體，之後你可以分別設定長度與寬度。帶有倒角、圓角或壁的圓柱，經過包覆、切塊或群組的圓柱，以及已經轉成網格的圓柱，不能這樣轉換；這些情況請一開始就選用 {{ui:shape.ellipse}}。
- **{{ui:inspector.taper}}：** 頂部與底部尺寸不同，例如做斜面或漏斗。開啟 {{ui:inspector.keepProportions}} 後，同一端的長度與寬度會依目前比例一起變化，方形頂部仍維持方形；頂部與底部互不影響。對於群組，這些數值適用於所有部件整體；{{ui:group.edit}}可顯示單個部件自己的數值。除了頂部尺寸，也可以用{{ui:prop.taperAngleWidth}}和{{ui:prop.taperAngleDepth}}為側面指定角度。0° 為垂直；正值向上變寬，負值向上變窄。底部保持不變，頂部隨之調整，之後更改高度時也一樣。手動輸入頂部尺寸會取消角度。對於星形等帶斜邊的輪廓，該角度指最外側各點處的角度。
- **{{ui:inspector.twist}}：** 讓頂部相對底部扭轉，或往側邊偏移。這樣就能做出扭轉的柱子與傾斜的高塔。{{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}：** 讓頂部朝一端傾斜下降。{{ui:prop.slopeSide}} 選擇哪一端，{{ui:prop.slopeEnd}} 或 {{ui:prop.slopeAngle}} 決定降多低，{{ui:prop.slopeCurve}} 決定頂部是直的（0）、向上鼓起（大於 0）還是下凹（小於 0）。另一端保持實體的高度，除非 {{ui:prop.slopeFrom}} 設為 {{ui:slope.from.middle}}：此時兩端會從中間均勻下降。{{ui:prop.sideDrop}} 會降低兩條較長的邊，中間則保持原有高度。設定後，低端頂部會出現一個橘色圓點，像高度一樣上下拖曳即可調整。這可以做出沿長度方向降低的屋頂、坡道或斜切的管端。
- **{{ui:inspector.narrow}}：** 從上方看，讓兩條長邊均勻地朝一端收攏，使該端留在中央。{{ui:prop.narrowSide}} 選擇哪一端，{{ui:prop.narrowEnd}} 設定該端寬度（0 為尖端），{{ui:prop.narrowStart}} 設定收窄沿長度從哪裡開始（寬端為 0 %，中間為 50 %），{{ui:prop.slopeCurve}} 決定兩側是直的（0）、像船頭一樣向外鼓（大於 0）還是向內收（小於 0）。它的橘色圓點位於窄端側面，可橫向拖曳。與 {{ui:inspector.slope}} 搭配使用，可以做出同時向下傾又向內收的船頭或屋脊。

![兩個長方體：藍色的頂面向前傾斜，橙色的向兩端逐漸變窄。](shot:slope-and-narrow)

![一個由橘色方塊、藍色銷釘和孔組成的群組，被挖成單一實體。開啟多色後，銷釘保持藍色、方塊保持橘色，孔壁則採用方塊的顏色。](shot:group-multicolor)

錐度與扭曲適用於大多數基本形狀。齒輪、螺紋、彈簧、Gridfinity、鉸鏈、角錐、彎管、淚滴孔、接口開口、螺絲頭刀具、花瓶、放樣、名牌與標尺等專用形狀不支援：它們有自己固定的尺寸，或者像角錐那樣本來就有自己的頂部。

![一個改過頂部半徑與高度的圓錐：每個數值旁的小箭頭可把該值還原，底部的兩個按鈕則儲存或重設這個形狀的預設值。](shot:property-reset)

設定名稱旁的小 **i**（{{ui:inspector.showExplanation}}）會打開該設定的說明，再按一次就關上，所以說明在你需要之前不會礙事。本指南中說到設定下方的一行或提示時，指的就是這段說明。Gridfinity 盒子把尺寸、壁、底和手指凹槽放在上面，其餘摺疊成點擊標題即可展開的群組：{{ui:gridfinity.sectionLip}}、{{ui:gridfinity.sectionLabels}}、{{ui:gridfinity.sectionOpenSides}}與{{ui:gridfinity.sectionOverhang}}。

{{ui:inspector.saveDefaults}} 會把你在這個形狀上的改動存成同類型每個新形狀的起點：尺寸、形狀的設定與顏色。把一個圓柱塗成綠色，按下按鈕，之後新增的每個圓柱都是綠色；其他類型則各自保留自己的顏色。{{ui:inspector.resetDefaults}} 會把該類型還原成應用程式最初的設定。有自己預設值的類型，會在設定中的 {{ui:workspace.shapeDefaults}} 下標出。從起始頁新建的設計也會以這些預設值開始；數值儲存在這個瀏覽器中。

錐形或傾斜的長方體、圓柱、橢圓、多邊形、管或圓環都會保持精確形狀；膠囊、星形、心形、月牙、扇形、蜂巢、窗框、燕尾、頂部與底部邊緣未倒圓的圓角長方體，以及直式或圓式滾花（其倒角端也會跟著收窄）同樣如此：倒角與圓角可以像在一般形狀上一樣套用，STEP 匯出也會寫出它。扭曲的形狀也一樣：它的斷面隨高度精確旋轉，側面從底部到頂部均勻盤繞。

{{ui:inspector.slope}} 適用於長方體、圓角長方體、圓柱、橢圓、多邊形、管、圓環、楔形與圓屋頂。楔形與圓屋頂沿深度方向擺放，因此只能往前或往後傾斜。傾斜後的實體保持精確形狀，所以倒角、圓角與 STEP 匯出都能像一般形狀一樣套用；同時搭配錐度、扭曲或傾斜的斜頂、從中間起算的斜頂、降低的兩側、切出的圓柱塊，以及低端留給頂部與底部圓角空間過小的圓角長方體，會停留在顯示網格。

{{ui:inspector.narrow}} 適用於上述相同的形狀，除了管與圓環以外（它們的壁厚橫向會比縱向變薄）。收窄的長方體，以及收窄、傾斜或兩者兼具的楔形與圓屋頂，都會以同樣方式保持精確形狀。目前顯示網格僅涵蓋其餘情況：收窄的圓柱、橢圓、多邊形或圓角長方體，以及同時傾斜與收窄的長方體。此時倒角、圓角與 STEP 匯出會作用在該網格上，而非精確實體上。

輸入比拖曳更精確。所有數字欄位都接受一般數字，長度以公釐計。寬度、長度、高度和直徑還接受百分比：在 40 mm 的寬度欄位輸入「50 %」，就會得到 20 mm。百分比只能單獨使用或接在括號後面（「(40+10) %」）；系統不會讀取「10+10 %」，因為它可能表示 10.1 或 11。若要將尺寸放大十分之一，請輸入「110 %」或「10*1.1」。它們也會計算：「15*3」、「120-2*4」或「(40+2)/2」分別得到 45、112 和 21；也可以用 x 代替 *。長度也可以連同單位一起輸入或貼上：「25 mm」、「2.5 cm」、「5/8 in」或「1 ft 2 in」會換算成該欄位的單位，在算式中也可以（「1 in + 3 mm」）；不帶單位的數字以該欄位的單位計算。欄位會記住算式，屬性面板與選取實體周圍尺寸框中的欄位都是如此：之後再次點入，只要數值仍與算式吻合，那裡顯示的就是算式而不是數字，你可以就地修改，把「(140+2)/2」改成「(40+6)/2」。用手把拖曳實體或縮放之後，算式不再吻合，欄位就只顯示數字。 在點擊過的數字欄中，滑鼠滾輪和 [[↑]]、[[↓]] 鍵會依一步改變數值，按住 [[Shift]] 步長較大，按住 [[Alt]] 步長較細。在尺寸或位置欄位中，[[Shift]] 改為依格線步長變化；格線關閉時依十個步長。 不點進輸入框也可以：在數值的名稱（例如「寬度」）上按住滑鼠，向左或向右拖曳，數值隨拖曳而變化，按鍵與滾輪相同。 在設定的{{ui:workspace.measurement}}中也可以開啟{{ui:workspace.showFieldStepButtons}}，在屬性的數值欄旁以及工具視窗的滑桿旁顯示 − 和 + 按鈕（{{ui:workspace.simpleMode}}下始終顯示）。點擊一次可將長度調整 0.1 mm，角度或數量等其他欄位則按各自的一步變化。按住按鈕會連續增減，只需復原一次即可退回整次按住的變化。[[Shift]]、[[Ctrl]] 與 [[Alt]] 和方向鍵一樣調整步長。在工具視窗中，焦點位於多個選項之一的按鈕上時，方向鍵會選擇下一個選項；實體留在原處。

### 選擇顏色

點擊實體屬性中的 {{ui:inspector.solid}} 會開啟顏色卡片，標題為 {{ui:inspector.color}}。最上方顯示實體目前顏色的十六進位值。點擊它即可輸入或貼上顏色代碼，例如 #5EBDDB（5ebddb 和簡寫 #5bd 也可以），然後按 [[Enter]]：實體就會變成這個顏色；選取多個實體時，它們全部變色。[[Esc]] 保留原本的顏色。下方是色盤中的現成顏色；點擊其中一種就會為實體上色並關閉卡片。將指標停留在色盤、已保留顏色或最近使用顏色的色塊上時，檢視中的實體會立即預覽該顏色，點擊之前不會改動模型。

{{ui:inspector.custom}} 會開啟瀏覽器的選色器，讓你選自訂顏色。它提供什麼取決於瀏覽器：在 Chrome 與 Edge 中，它有顏色欄位、色相滑桿、可從螢幕任何位置取色的滴管，以及可切換為 HEX、RGB 或 HSL 的色值（用旁邊的箭頭切換）。關閉選色器或在它外面點擊時，顏色才會生效。

你在那裡調出的自訂顏色之後會留在 {{ui:inspector.recentColors}} 下，最多最近八個。{{ui:inspector.keptColors}} 那一列的圖釘可永久保留你選的顏色：它獨佔一列，較新的顏色永遠不會把它擠掉，再按同一枚圖釘即可取消保留；這個瀏覽器最多保留 21 種顏色。圖釘是給自訂顏色用的，色盤中的顏色則一直都在。選取了多種顏色，或選取的是孔時，沒有單一顏色可保留。

設定中工作區的顏色有自己較簡單的選色器，包含顏色欄位、一排現成顏色與十六進位值欄位；見[設定](chapter:view-and-workplane)。

## 圓有多圓？邊數

圓柱、圓錐、管、橢圓或內孔等圓形形狀，屬性中有 {{ui:prop.sidesFollowSize}} 開關與 {{ui:prop.sides}} 滑桿。{{ui:shape.torus}} 有兩個滑桿：沿圓環的 {{ui:prop.torusSides}} 與沿管身的 {{ui:prop.torusSteps}}。它們在那裡也會跟著尺寸變動，直到你手動固定，因此大型圓環不會出現切面。原因在於：在檢視以及 STL、3MF 與 OBJ 中，layerling 把圓畫成由許多小邊組成的多邊形。邊越多越平滑，佔用的三角形也越多。

![兩個圓柱：橘色的只有 8 個面，藍色的很平滑，設定中有「邊數」滑桿。](shot:side-count)

{{ui:prop.torusTube}}設定從上方看時管有多粗。高度只會壓扁或拉伸管，所以扁平的圓環會保留中間的孔；當管粗達到外徑的一半時孔會閉合。管再粗時就比圓環更寬：圓環外側仍是圓的，原本孔的位置上下各留一個凹坑；管粗達到整個外徑時就成了球體。拖曳控點時，管會隨形狀一起縮放。只有管粗等於圓環高度的圓環，才會在倒角、圓角與 STEP 中保持為精確實體。

{{ui:prop.torusAngle}}（1 到 360°）只保留管的一部分：缺口從頂部打開，並在兩側同樣地向下擴大，因此 180° 時留下頂部平整的下半部分。底部始終保留，所以圓環體平放在平台上。{{ui:prop.torusRingAngle}}只保留環的一部分，從上方看從十二點鐘方向順時針，兩端為平面；兩個角度可以組合使用。{{ui:prop.torusHollow}}讓管像游泳圈一樣空心，壁厚由{{ui:prop.torusWall}}設定（初始 1 mm；管為實心時為灰色）。

**邊數在哪些地方重要**

- **匯出給切片軟體時**（STL、3MF、OBJ）。邊數少的圓柱到了那裡就是多邊形。
- **合併實體與孔時。** 由邊數少的孔挖出的內孔，在成品中會帶有稜角。螺絲孔也包括在內。
- **在檢視中。** 大量非常精細的形狀會拖慢編輯器。

**邊數在哪些地方不重要**

- **匯出 STEP 時。** 它寫出的是圓形，而不是多邊形。
- **套用倒角與圓角時**（{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}），只要形狀保持圓形。未設定邊數、邊數不少於該形狀的預設值，或多邊形與圓的偏差最多 {{value:EXACT_ROUND_TOLERANCE}} mm 時，就是這種情況。預設值為 {{value:ROUND_FROM_SIDES}} 邊（圓柱、橢圓、管與圓錐）、{{value:ROUND_FROM_ROOF_SIDES}} 邊的 {{ui:shape.roundRoof}}、{{value:ROUND_FROM_SPHERE_STEPS}} 段的 {{ui:shape.sphere}}、{{value:ROUND_FROM_HALF_SPHERE_STEPS}} 段的 {{ui:shape.halfSphere}} 與 {{ui:shape.paraboloid}}、{{value:ROUND_FROM_TORUS_SIDES}} 邊與 {{value:ROUND_FROM_TORUS_STEPS}} 段的 {{ui:shape.torus}}，以及 {{ui:prop.quality}} 為 {{value:ROUND_FROM_BENT_TUBE_QUALITY}} 的圓形 {{ui:shape.bentTube}}。
- **螺紋、彈簧、斜齒輪或人字齒輪。** 邊緣工具與 STEP 匯出採用它的精確實體；{{ui:prop.quality}} 只決定繪製得多精細。

**邊數又變得重要的情況**

- **在邊數少的形狀上套用倒角與圓角時。** 如果把邊數設得低於預設值，邊緣工具會按形狀繪製出來的樣子處理：6 邊的圓柱仍是六角柱，圓角會沿它的六條邊延伸。這樣你就能做出例如帶圓角的螺帽槽。圓形形狀請保持 {{ui:prop.sidesFollowSize}} 開啟。

**如何使用**

- **保持 {{ui:prop.sidesFollowSize}} 開啟。** 這樣 layerling 會依直徑選擇邊數，使多邊形與真實圓的偏差最多 {{value:ROUND_DEVIATION_TOLERANCE}} mm，遠低於印表機解析得到的程度。小形狀至少有 {{value:MIN_AUTOMATIC_SIDES}} 邊，大形狀則更多。
- **減少邊數**：只在你刻意想要多邊形時（不過那種情況有 {{ui:shape.polygon}}），或是編輯器因大量圓形形狀而變慢時。
- **增加邊數**：幾乎不需要。只有在非常大的圓形零件上、在 STL 中看到稜邊時才需要。
- **對於只用邊緣工具處理，或以 STEP 交付的零件，** 邊數無關緊要。

## 使用控制點

除了設定之外，形狀本身也有控制點：

- **角與邊**可把形狀放大或縮小。把其中一個拖過對面，形狀會在那條邊的另一側繼續增大。頂面上的控制點在底面下方做同樣的事。拖曳角時按住 [[Shift]] 可同時縮放寬度、深度與高度並保持比例；按住 [[Alt]] 則從中心縮放，而不是從對角縮放。沒有鍵盤，或不想一直按著鍵時，可開啟屬性面板頂端的 {{ui:inspector.keepProportions}}：此後拖曳角一律保持比例，輸入寬度、深度或高度其中之一，另外兩項會按相同比例縮放。這項設定會被記住。勾選後，各邊中間的控制點和頂面上的控制點也會一併改變另外兩個尺寸。
- 在屬性中開啟{{ui:inspector.growFromCenter}}後，無論用滑桿、滑鼠滾輪、輸入的數字還是控點改變尺寸，形狀的中心都保持不動，不必按住 [[Alt]]。此設定會被記住。
- 形狀**上方的藍色箭頭**抬高或降低形狀；從一開始按住 [[Alt]]，會在放開處產生一個副本，方便疊放。**頂面上的白色控制點**改變高度。底面中央也有一個控制點：它移動底面，頂面保持不動。沒有位置時（形狀很薄，或從正上方看）不會顯示。
- 頂部的**紅色和綠色箭頭**只沿 X 或只沿 Y 移動形狀。形狀會沿這條線跟隨滑鼠，即使從很低的角度看平台也是如此，而自由拖曳在那裡會跑得很遠。它像拖曳時一樣吸附到其他形狀，之後可以點擊移動的距離並輸入精確值。從頭按住 [[Alt]] 拖曳時，移動的是副本，原形狀留在原處，與藍色箭頭相同；按住 [[Alt]] 也會讓副本不受吸附限制。如果礙事，可在設定中關閉 {{ui:workspace.showSlideArrows}}。
- 當視圖放大到頂面中心已不在畫面內時，這兩個箭頭和藍色箭頭會跟過來：它們一起停在形狀仍然可見的部分上，不必縮小視圖就能移動形狀。尺寸控制點和旋轉箭頭仍留在原處。
- **弧形箭頭**旋轉它。從頭按住 [[Alt]] 拖曳時，原形狀保持不動，旋轉的是副本，因此一根長條與旋轉 90° 的副本就能組成十字。
- **形狀旁的數字**顯示尺寸。點擊其中一個會開啟欄位，讓你輸入想要的數字。按 [[Enter]] 時，形狀從該數字對面的邊開始增大，跟拖曳時一樣；按 [[Alt]]+[[Enter]] 則繞著自己的中心增大，因此先前與其他形狀對齊過的形狀仍保持對齊。如果在屬性中勾選了 {{ui:inspector.keepProportions}}，或按 [[Shift]]+[[Enter]]，另外兩個尺寸也會依相同比例跟著改變。不按 [[Alt]] 時，底面維持不動，高度往上增大；按 [[Alt]]+[[Enter]] 時，中心在上下方向也維持不動，因此側躺的形狀（例如管子上的橫向孔）仍保持置中。右側屬性面板中的欄位不需按鍵就會在水平方向保持中心，按 [[Alt]]+[[Enter]] 時上下方向也會保持。如果你剛用過形狀上的尺寸控制點或尺寸數字，那麼在這些欄位中，與它相對的一邊同樣維持不動。在那裡按 [[Shift]]+[[Enter]] 同樣會讓另外兩個尺寸跟著改變。側放的圓形形狀（如圓柱、管、圓錐或橢圓）的直徑，在這些欄位中無需按鍵就會圍繞其軸線變化。如果它放在平台上，則會留在平台上。[[Tab]] 保留數字並開啟下一個欄位（寬度、深度、高度）；[[Shift]]+[[Tab]] 返回上一個。在屬性面板中已點入的欄位，滑鼠滾輪也能改變數值：每一格一個單位，按住 [[Shift]] 為十倍（在尺寸或位置欄位中為吸附格線步距），[[Ctrl]] 為十分之一，[[Alt]] 為百分之一。沒點入的欄位則把滾輪留給面板捲動。
- 按住控制點時，滑鼠滾輪不再縮放，而是讓形狀稍微變大或變小：每格 0.01 mm，按住 [[Shift]] 為 0.1 mm。弧形箭頭每格旋轉 0.1°，拖曳中的物件沿移動方向再前進一步。滾輪加上的量會保留到放開為止。這些步距在設定的 {{ui:workspace.measurement}} 中設定，含有長度的數值欄位的固定步距也在那裡設定。
- **點擊一個角**（不拖曳）會同時開啟寬度與深度。輸入第一個，按 [[Tab]] 切到第二個，再按 [[Enter]] 套用兩者。[[Esc]] 取消。
- 當你指向、拖曳某個控制點或數字，或在數字中輸入時，右側屬性中對應的欄位會加上橘色邊框，讓你看清正在變更哪個值。如果該欄位所在的卡片已摺疊，則邊框加在卡片標題上。抓住控制點或開啟數字時，面板會捲動到該欄位，按鍵仍作用於形狀。點擊（不拖曳）頂部的控制點、一條邊或 X、Y 箭頭，會把游標放進對應欄位並選取其中的數字：這時方向鍵 [[↑]] 和 [[↓]] 改變數值，按住 [[Shift]]、[[Ctrl]] 或 [[Alt]] 則依其他步長變化，與滑鼠滾輪相同。[[Esc]] 或在檢視中點擊會把按鍵交還給形狀。實體上用於圓角、傾斜和收窄的點也以同樣的方式通向各自的輸入欄。

![選取的長方體及其把手：角與邊、上方的箭頭、頂面的紅色與綠色箭頭、彎曲箭頭以及形狀旁的數字。](shot:handles)

形狀一旦轉過直角，例如用 {{ui:editor.tool.layFlat}} 側放，屬性面板中的欄位就會按每項尺寸目前的方向命名：{{ui:prop.height}} 是往上的尺寸，{{ui:prop.width}} 沿 X 方向，{{ui:prop.length}} 沿 Y 方向。有專用名稱的欄位（例如沉頭孔的頭部直徑）保留其名稱。因此對躺下的形狀輸入高度，改的是垂直方向的尺寸，而它的底面仍留在平台上。側放在平台或其他水平工作平面上的形狀，其控制點也會直立顯示：頂部的控制點把它往上拉，底部的控制點改變沿工作平面方向的尺寸，不論那是形狀自身的哪一項尺寸。以其他角度傾斜的形狀，欄位中顯示的是它自己的尺寸，下方會有備註說明。 提示下方還會顯示空間中的總尺寸，因此可以讀出傾斜形狀實際有多高；它只用於查看。

控制點可把形狀拉到和你的平台一樣大，寬與深至少 220 mm。在屬性面板輸入數字則可超過，而這樣放大的形狀再次抓取時不會縮回。在設定中的 {{ui:workspace.shapeDefaults}} 下，可用 {{ui:workspace.customLimit}} 為每種形狀設定自己的上限。

## 用鍵盤移動

不用滑鼠時，可以用鍵盤：方向鍵把選取項移動一個吸附步距（格線關閉時為 0.01 mm），按住 [[Shift]] 為五個，若把 {{ui:workspace.gridMajorEvery}} 設為 {{ui:workspace.gridMajorSteps|10}}（在設定中的 {{ui:workspace.workplane}} 下），則為十個：移動到下一條較深的格線，跟 Tinkercad 一樣。按住 [[Alt]] 時移動五分之一個步距。方向鍵跟隨檢視：[[→]] 往螢幕右側，[[↑]] 遠離你，即使轉過平台也一樣。把形狀推出畫面，檢視也會跟著移動。**[[Ctrl]]+[[↑]] 與 [[Ctrl]]+[[↓]] 會沿垂直於工作平面的方向升高與降低選取項**（在底板上就是筆直向上與向下），不受目前檢視角度影響。

旋轉或傾斜的形狀這樣會沿格線移動。按住 [[J]] 可改為沿它自身的軸移動：方向鍵會沿著它的各邊移動，傾斜的形狀會沿斜面上下移動，[[J]]+[[Ctrl]]+[[↑]] 會沿它自身的向上方向移動它。要先按 [[J]] 再按 [[Ctrl]]，因為 [[Ctrl]]+[[J]] 會開啟瀏覽器的下載內容。用滑鼠拖曳時，以及使用紅色、綠色和上下控制點時，[[J]] 同樣有效，按下它後這些控制點會立即轉過來。這時粉紅色參考線只會把形狀與以相同方式旋轉的形狀以及參考點對齊。旋轉已烘焙進三角網格的零件算作未旋轉。在設定中的 {{ui:workspace.controls}} 下開啟 {{ui:workspace.moveAlongShapeAxes}} 後，沿形狀自身的軸移動就成了一般方式，[[J]] 則沿格線移動。{{ui:workspace.showShapeWorkplaneWhileMoving}} 會在這樣移動時顯示一個與形狀對齊的工作平面，僅作參考。

連續按方向鍵在歷史記錄中算一步：只要下一次按鍵在 1.5 秒內接上，復原就會收回整串操作，而不是一次一下。[[R]] 旋轉 45°，[[Shift]]+[[R]] 旋轉 22.5°。[[D]] 把選取項放到工作平面上。

吸附步距位於編輯器右下角，隨時可以更改。

## 複製與重複

{{ui:editor.tool.copy}}、{{ui:editor.tool.paste}} 與 {{ui:editor.tool.duplicate}} 位於功能區（{{ui:editor.group.clipboard}}）。[[Ctrl]]+[[D]] 會重複選取項。layerling 會記住你上次如何移動或旋轉副本，並在下次重複時再套用相同的方式。這樣幾個按鍵就能做出一排孔或一排階梯。同時選取多個零件也可以：重複整層，把副本抬高，之後每按一次 [[Ctrl]]+[[D]] 都會以相同間距疊上下一層。規則排列還可以使用陣列，說明見[選取與排列](chapter:select-and-arrange)。 如果你也調整了副本的大小，之後的每個副本都會再按相同比例縮放，和 Tinkercad 一樣。你自己命名的形狀複製後會沿用原名，例如「支架（副本）」，接著是「支架（副本 2）」等，讓物件清單保持清楚；只使用 layerling 預設名稱（如「長方體」）的形狀則保持原名。 如果同時移動並旋轉副本，之後的每個副本都會相對於自身的旋轉走同樣的路徑，因此副本排成一個圓，而不是一條直線。按住 [[Alt]] 拖出的副本也是如此：之後每按一次 [[Ctrl]]+[[D]]，都會重複這次移動或旋轉。

> **提示：** 如果某個形狀不肯接受你想要的尺寸，通常是新形狀的限制所致。在設定中的 {{ui:workspace.shapeDefaults}} 下，你可以決定每種形狀如何開始，以及最大能有多大。

## 自訂形狀

需要反覆使用的支架、握把或底板，可以放進 {{ui:myShapes.title}}。它們位於形狀庫最上方、{{ui:library.section.basic}} 之上，可用箭頭收起。

1. 選取一個或多個實體、孔、群組，也可以包含匯入的模型。
2. 開啟形狀庫並點擊 {{ui:myShapes.saveSelection}}。輸入名稱，再按 {{ui:common.save}} 確認。
3. 在任何設計中，點擊圖磚即可插入該形狀，跟其他形狀一樣。你也可以把圖磚拖到工作平面；它會在你鬆手的位置落下。接著形狀會跟著指標，和其他形狀一樣：它跟著指標移動，經過其他實體的面時也一樣，點擊即可放下；[[Esc]] 把它收走。

多個實體會一起回來，保持彼此原本的相對位置，而且仍可逐一選取。釘在已儲存實體上的[備註](chapter:measuring-and-notes)會一起存下，插入時以收合狀態回來、仍釘在插入的實體上；自由備註與參考點則留在設計中。圖磚上的鉛筆可重新命名，垃圾桶會先詢問再刪除。已插入設計中的形狀則保持原樣。

{{ui:myShapes.title}} 儲存在這個瀏覽器中，與設計分開，下次啟動時仍然存在。起始頁的 {{ui:dashboard.backupAll}} 會把它們和設計一起備份，開啟備份就會把兩者一起還原。若只想把形狀帶到另一個瀏覽器，{{ui:myShapes.backup}}（向下的箭頭）會把它們儲存成 ZIP 檔案，{{ui:myShapes.load}}（向上的箭頭）再把它們帶回那裡。{{ui:myShapes.load}} 也接受單一的 `.lyl` 設計；每一個都會變成一個形狀。同一資料夾中已存在的同名形狀不會重複新增。

形狀庫的搜尋也會依名稱找到你的自訂形狀，包括資料夾裡的形狀；它們顯示在形狀庫自己的結果上方。資料夾按鈕旁帶箭頭和字母 A 到 Z 的按鈕，會依名稱而不是依儲存日期排列自訂形狀；再按一次即恢復原本的順序，瀏覽器會記住這個選擇。

### 資料夾

自訂形狀一多，用資料夾分類會更清楚。{{ui:myShapes.newFolder}}（帶加號的資料夾，位於 {{ui:myShapes.saveSelection}} 旁）會要求輸入名稱，並在最上層建立資料夾；資料夾上的加號 {{ui:myShapes.newSubfolder}} 則會在其中建立子資料夾。資料夾最多三層：第三層的資料夾可以放形狀，但不能再放資料夾。資料夾依名稱順序排在未歸類的形狀上方，可用箭頭展開與收起；資料夾上的數字統計它本身及內部資料夾中的形狀數量。儲存時，在名稱旁的清單中選擇資料夾；{{ui:myShapes.noFolder}} 會把形狀留在最上層。

圖磚上帶箭頭的資料夾可把該形狀移到另一個資料夾，或用 {{ui:myShapes.noFolder}} 移回最上層。資料夾上的鉛筆可重新命名，垃圾桶會先詢問再刪除它連同其中的資料夾與形狀。資料夾本身不能移動：在想要的位置新建一個，再把形狀移過去。備份會保留資料夾，載入後形狀會回到相同的位置。

### 伺服器上的自訂形狀

開啟[共用伺服器儲存](chapter:files-and-saving)後，這一區會顯示兩組：{{ui:myShapes.onServer}} 與 {{ui:myShapes.inBrowser}}。儲存時你可以選擇形狀要放在哪裡；預設選取伺服器。在那裡，它以獨立的 `.lyl` 檔案（附有圖片）存放在 `Custom shapes` 資料夾中，任何能連上伺服器的裝置都能使用；它的資料夾就是 `Custom shapes` 內的資料夾。兩邊各有自己的資料夾，形狀只會在所屬那一邊的資料夾之間移動。瀏覽器圖磚上的雲端圖示會把該形狀放到伺服器；之後它就不再保留兩份。

`Custom shapes` 資料夾也會顯示在起始頁上。在那裡像設計一樣開啟形狀、修改後，它會像伺服器上的任何設計一樣自動儲存；下次插入時用的就是新版本。由於伺服器儲存本身沒有登入機制，所有能連上伺服器的人看到的都是相同的形狀，除非前置登入為每位使用者提供各自的資料夾（參見[安裝為應用程式、離線使用與自架](chapter:offline-and-install)）。

### 從所選內容新增設計

= {{ui:dashboard.createDesign}}會保留目前設計已儲存的狀態並開啟新的空白設計；選取部件時按住 [[Shift]] 或 [[Ctrl]] 點擊可將所選部件帶入新設計。

如果希望所選零件成為獨立的設計而非自訂形狀，請在右鍵選單、物件清單標題列或命令搜尋（[[Ctrl+K]]）中選擇 {{ui:newFromSelection.command}}，或按住 [[Shift]] 或 [[Ctrl]] 點擊標題列或專注模式中的加號按鈕。輸入名稱並確認：新設計僅包含這些實體及其原有位置、群組、資料夾、工作區設定、格線與目前視角，並以全新歷史紀錄開始，不含附件、備註或參考點。視窗中的兩個選項決定後續操作：{{ui:newFromSelection.openRightAway}} 會儲存目前設計並在同一分頁開啟新設計（從加號按鈕開啟時已勾選），{{ui:newFromSelection.removeFromCurrent}} 則會在新設計儲存後以單一復原步驟從目前設計移除已複製的實體。兩者都未勾選時，目前開啟的設計保持不變，新設計會存放在新設計的預設位置。

## 包覆到圓柱

想把圖案、標誌或文字放到杯子、罐子或管子上嗎？先把它平放在平台上，例如匯入的 SVG 或文字，並按照從上方看應有的樣子擺好。然後在形狀設定中的 {{ui:inspector.wrapCylinder}} 下把它包覆到圓柱：

1. 開啟 {{ui:inspector.wrapCylinder}}，輸入圓柱壁的 {{ui:inspector.wrapDiameter}}，例如杯子的外徑。也可以精確到小數一位，例如 63.5。
2. 點擊 {{ui:inspector.wrapApply}}。原本由左往右延伸的內容現在繞著圓柱延伸，後緣變成頂部，厚度則從壁面往外突出。
3. 選取包覆後的形狀與圓柱，讓兩者在左右與前後方向都置中。包覆後形狀的中線就是圓柱的軸線，因此它會正好貼在壁上。

任何實體都可以包覆，庫中的形狀也可以：例如要放在圓塔牆壁上的圓頂。把它平放在平台上，擺成它在牆上應有的樣子，圓頂朝後。

若要雕刻，請開啟 {{ui:inspector.wrapInward}}：厚度此時會陷入壁內。把形狀設為孔、置中，然後與圓柱群組。

形狀是高高立著的實體而不是平板嗎？開啟 {{ui:inspector.wrapStanding}}：高度在壁面上仍是高度，從左到右仍繞圓柱一周，深度變成厚度，所以正面凸出壁面。不開啟時，layerling 把實體當作平放的板，它的高度會變成厚度。

形狀要像環或帶子一樣剛好繞一整圈？打開 {{ui:inspector.wrapFullCircle}}：layerling 會依形狀的長度決定直徑，兩端連成一個閉合的環。手動輸入的直徑會在那裡留下一道髮絲般的細縫。

可以同時包覆多個形狀，例如透光浮雕畫的各個顏色層或招牌上的字母：全部選取，然後開啟 {{ui:inspector.wrapCylinder}}。它們圍繞同一軸線，每個形狀都保留顏色、位置以及與壁面的距離。復原會讓它們全部恢復平放。綁定需要先取消群組。

![一起包覆的心形、星形和六邊形：它們並排立在同一個圓柱體的壁面上，各自保留顏色。](shot:wrap-together)

卡片開啟時，一個透明的藍色圓柱會顯示直徑，以及形狀將站立的位置（在形狀後面）。它會跟著滑桿和開關變化。它只是視覺輔助，絕不會成為模型的一部分。

已經包覆過的形狀是包覆後物件的網格，不能再次包覆：復原這次包覆，或用另一個直徑重新包覆原來的平面形狀。

結果像匯入的模型一樣是網格。形狀本身的設定會隨之消失，因此請先設定好一切，最後再包覆。復原會把形狀重新攤平；想換直徑，先復原再重新包覆。包覆範圍不能超過圓柱一圈；超過時 layerling 會指出能夠容納的最小直徑。

## 表面紋理

在實體上加凹槽、滾花、蜂巢或凸點，讓它更好握或更好看：在形狀設定中開啟 {{ui:inspector.surfaceTexture}}。上方 {{ui:editor.section.surface}} 群組裡的 {{ui:inspector.surfaceTexture}} 按鈕作用相同：它為選取的實體開啟或關閉這張卡片，卡片開啟時按鈕保持亮起。 與其他卡片不同，layerling 不會記住它：選取其他實體或不選取任何實體時，它會重新關閉。

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![帶有表面紋理的兩個圓柱：蜂巢與滾花。](shot:surface-texture)

沿 Z 方向一層層疊起的副本（例如格柵或一疊圓環）不是表面紋理：用{{ui:editor.tool.array}}的{{ui:array.layers}}來做。

1. 選擇 {{ui:inspector.surfacePattern}}、它的 {{ui:inspector.surfaceSpacing}} 和 {{ui:inspector.surfaceDepth}}。{{ui:inspector.surfaceDirection}} 決定紋理是壓進實體還是凸出實體。對於 {{ui:surfaceTexture.bumps}}，{{ui:inspector.surfaceBumpShape}} 可在 {{ui:surfaceTexture.bumpDome}}、{{ui:surfaceTexture.bumpCone}}、{{ui:surfaceTexture.bumpSoft}} 和 {{ui:surfaceTexture.bumpFlat}} 之間選擇。在 {{ui:inspector.surfaceBumpGrid}} 下，它們可以 {{ui:surfaceTexture.bumpGridStaggered}}（每隔一列錯開半個間距），或排成 {{ui:surfaceTexture.bumpGridStraight}}。 清單依群組顯示圖樣：{{ui:inspector.surfacePatternGroupGrip}}、{{ui:inspector.surfacePatternGroupGeometric}}、{{ui:inspector.surfacePatternGroupFabric}}、{{ui:inspector.surfacePatternGroupMaterial}}、{{ui:inspector.surfacePatternGroupBuilding}}和{{ui:inspector.surfacePatternGroupOwn}}。
2. 在 {{ui:inspector.surfaceProjection}} 下，杯子、旋鈕或把手等圓形實體選 {{ui:surfaceTexture.cylinder}}。圖案繞 {{ui:inspector.surfaceAxis}} 一圈，間距會略作取整，使一圈正好是整數個凹槽或單元：圖案閉合，沒有接縫。{{ui:surfaceTexture.allRound}} 適合不是圓形的實體，{{ui:surfaceTexture.flatProjection}} 適合從上方看的蓋子或平板。保持 {{ui:surfaceTexture.auto}}，layerling 會替你選擇：圓形實體以及像盒子這樣直立的稜角實體用 {{ui:surfaceTexture.cylinder}}（圖案沿外輪廓走，無接縫地繞過稜邊，凸起的圖案會順著稜邊彎過去），其他稜角實體用 {{ui:surfaceTexture.allRound}}。在盒子上，磚紋、半木結構、天然石牆、正方形、三角形、樹皮、木紋和裂紋也依 {{ui:surfaceTexture.allRound}} 鋪設。在球體或其他各個方向都圓的實體上，繞軸鋪設的圖案越往上越被擠壓，並在頂部匯成星形。對於 {{ui:surfaceTexture.honeycomb}}、{{ui:surfaceTexture.bumps}}、{{ui:surfaceTexture.cells}}、{{ui:surfaceTexture.hammered}} 和 {{ui:surfaceTexture.topographic}}，可以改用 {{ui:surfaceTexture.even}}，在球體和類似的穹頂狀實體上 {{ui:surfaceTexture.auto}} 也會自動選用它：圖案均勻分布在表面本身，頂部與中間一樣大。將 {{ui:inspector.surfaceTopFree}} 設為 0，圖案就能一直鋪到頂端。
3. 點擊 {{ui:inspector.surfaceApply}}。大的實體需要幾秒鐘，期間可以繼續工作。

卡片會記住你最後做的紋理：下一個實體以相同的圖案和全部設定開始，點一下 {{ui:inspector.surfaceApply}} 就能得到同樣的紋理。選取的面、畫出的區域和輔助實體屬於製作它們的那個實體，不會被帶過去。這會一直保持到編輯器關閉或重新載入；之後卡片又從一般設定開始。

要長期保留一種紋理，例如你在 1:87 建築上總用的磚塊，在卡片中設定好，然後點擊下方的 {{ui:inspector.saveDefaults}}。此後每個沒有紋理的實體都以該圖案及其全部設定開始，在新設計中和重新載入後也一樣；它儲存在此瀏覽器中。期間新做的紋理在編輯器關閉前優先。{{ui:inspector.resetDefaults}} 恢復一般設定。

要把另一個實體的紋理給已經有紋理的實體，就像複製格式一樣：選擇帶有想要紋理的實體，點擊 {{ui:inspector.surfaceCopy}}，然後選擇另一個實體並點擊 {{ui:inspector.surfacePaste}}。它的紋理會立即用複製的圖案和全部設定重新產生，放在它原有紋理所在的面或區域上；它上面的其他紋理群組保留。沒有紋理的實體不需要貼上：它直接以複製的紋理開始，點擊 {{ui:inspector.surfaceApply}} 即可產生。復原可以取回貼上的紋理。

不用卡片，更快：選取帶有所需紋理的實體並按 [[Alt+C]]，接著選取一個或多個其他實體並按 [[Alt+V]]。每個實體都會得到複製的紋理：已有紋理的實體保留原紋理的位置，沒有紋理的實體整體加上紋理。這兩個命令也在右鍵選單和命令搜尋中，可以在命令搜尋中為它們設定自己的按鍵。復原一次即可撤回整個貼上。[[Alt+X]] 會像卡片中的 **移除紋理** 一樣,把所選實體的紋理去掉;右鍵選單裡也有。

如果只想給部分面加圖案，例如只給盒子的頂面，點擊 {{ui:inspector.surfaceFacesPick}}，再在檢視中點擊這些面：頂面、底面或某個側面。一個面一直延伸到實體的銳利稜邊；圓柱的側面是一個面，頂面和底面各是一個面。選取的面會亮起，再點擊一次可以取消，{{ui:inspector.surfaceFacesClear}} 讓圖案重新覆蓋整個實體。選取完成後，{{ui:inspector.surfaceFacesShow}} 會再次點亮目前顯示圖樣群組所選的面供檢查，不會改動它們；一個實體上有多個圖樣時很有用。只有選取的面得到圖案，其他面保持原樣，三角形也很少。在頂面或底面上圖案是平鋪的；在圓形頂面上，凹槽、繩紋和針織紋繞中心排成一圈圈，像樹的年輪。{{ui:inspector.surfaceFaceTurn}} 轉動頂面和底面上的圖案：0° 時各列沿前緣，90° 時沿側緣。{{ui:inspector.surfaceCapStyle}} 讓那裡的凹槽、繩紋和針織紋在列與環之間切換；在稜角實體上，環會沿外輪廓走。{{ui:inspector.surfaceCapEdge}} 決定側面與帶圖案的頂面或底面之間的稜邊怎麼處理：{{ui:surfaceTexture.edgeSharp}} 讓兩者都止於稜邊。選 {{ui:surfaceTexture.edgeOver}} 時，側面的圖案繞過稜邊鋪滿整個頂面：繩紋、針織紋和水平凹槽的各列以環的形式延續，垂直和斜向的凹槽則作為射線幾乎延伸到中心。{{ui:surfaceTexture.edgeFold}} 效果相同，但只作為一圈邊；裡面是頂面自己的圖案，依 {{ui:inspector.surfaceCapStyle}} 的設定。對大多數其他圖案，只要它們是繞實體一周鋪設的，{{ui:surfaceTexture.edgeBead}} 也會在稜邊加一圈飾邊：一條繩、一道收針鏈或一道圓珠邊。較窄的圓角也會結束一個面：杯緣有圓角的杯子，其外側、圓角、杯緣、內側和杯底各自是獨立的面，所以點擊外側只會選到外側。較寬的圓角（約占實體四分之一或更多）屬於該面，就像球是一個面。選了面時，{{ui:inspector.surfaceOutside}} 和 {{ui:inspector.surfaceInside}} 不起作用。選取的面以藍色亮起；在藍色或青綠色的實體上（例如保持初始顏色的匯入模型），則以橘色亮起，方便看清。

一個實體上的多種圖案——四周是磚牆，頂面是滾花——就是圖樣群組：第一個旁邊的 {{ui:inspector.surfaceLayerAddShort}} 會新增一組，並立即為它開啟選面；點擊它應覆蓋的面。之後的每一組只作用於它自己的面，第一組作用於其餘所有面。分頁一次顯示一個圖樣群組及其設定，{{ui:inspector.surfaceLayerRemove}} 刪除一組。所有圖樣群組都在紋理下方的實體上一起產生，因此修改其中一組或移除紋理，和單一圖案時一樣。文字作為圖樣群組不需要選面：放在哪裡就在哪裡。

如果只想給一個面上的某一處加圖案，例如蓋子上一塊圓形的滾花，點擊 {{ui:inspector.surfaceRegionDraw}}，在檢視中按住該面，並按住按鍵繞這一處畫一圈。圖案就只落在你畫的輪廓之內，面的其餘部分保持光滑；如果按在實體旁邊，檢視照常旋轉。{{ui:inspector.surfaceRegionAgain}} 重新繪製區域，{{ui:inspector.surfaceRegionClear}} 將它移除。每個圖樣群組都可以有自己的區域，也可以在同一個面上。

在 {{ui:inspector.more}} 下選擇圖案鋪在哪裡：外壁和內壁，底部和頂部各留多少光滑（光滑的底部讓實體平穩地放在列印平台上），高度上的一條帶，以及銳利稜邊是否保持光滑。在所有保持光滑的地方旁邊，圖案會柔和地過渡出現；{{ui:inspector.surfaceFade}} 設定過渡的公釐數。數值越小，圖案越靠近稜邊；凸起的圖案會一直延伸到稜邊。在立方體這類稜角實體的平面上，圖案則在這個距離處以一條直邊結束：凹槽和菱形以一小段壁收尾，只保留完整的凸點。環繞旋鈕之類的實體向內切入時，凹槽和滾花同樣在一條平直的邊界處結束，滾花的上端和下端看起來也一樣。{{ui:inspector.surfaceProfile}} 決定凹槽或接縫的截面：尖形和平形是精確的，圓形則依 {{ui:inspector.surfaceDetail}} 給出的級數分段。

{{ui:inspector.surfaceEdgesGroup}}把邊緣處的設定集中顯示，無需展開{{ui:inspector.more}}：{{ui:inspector.surfaceCapEdge}}、{{ui:inspector.surfaceKeepEdges}}、{{ui:inspector.surfaceMargin}}和{{ui:inspector.surfaceFade}}，下面是{{ui:inspector.surfaceRegionDraw}}。{{ui:inspector.surfaceMargin}}在所有保持光滑的地方旁邊，在花紋四周留出這麼寬的光滑邊框，就像畫框裡的畫；然後花紋逐漸出現。在使用{{ui:surfaceTexture.allRound}}且銳邊保持光滑的盒子上，每個側面都有自己的邊框。先做了帶鉸鏈的蓋子再加紋理的盒子，之後修改蓋子時兩者都會保留：蓋子工具在紋理下面的盒子上修改蓋子，再用相同設定重新加上紋理。

除了 {{ui:surfaceTexture.grooves}}、{{ui:surfaceTexture.knurl}}、{{ui:surfaceTexture.honeycomb}} 和 {{ui:surfaceTexture.bumps}}，還有更多圖案。{{ui:surfaceTexture.cells}} 是像鋪路石或乾裂泥土那樣的不規則單元；接縫像蜂巢一樣切得乾淨，換一個 {{ui:inspector.surfaceSeed}} 就重新排布。{{ui:surfaceTexture.hammered}} 是相互重疊的圓形凹坑，像手工鎚打銅杯上的鎚痕，每個大小和深淺略有不同；換一個 {{ui:inspector.surfaceSeed}} 也會重新排布。{{ui:surfaceTexture.topographic}} 在起伏的地形上畫出地圖的等高線，線條凸起，地勢越陡越密；在 {{ui:inspector.surfaceCrackStyle}} 中選擇 {{ui:surfaceTexture.topoStyleTerraces}}，則把地形本身做成一級級台階，換一個 {{ui:inspector.surfaceSeed}} 會得到另一片地形。{{ui:surfaceTexture.knit}}、{{ui:surfaceTexture.rope}} 和 {{ui:surfaceTexture.weave}} 模仿針織線圈、纏繞的繩子以及由立條和編條編成的籃子；它們預設凸起、圓潤，大小與原物相當。{{ui:surfaceTexture.grain}} 讓表面變得細微粗糙，像噴砂過一樣；顆粒分布在空間中，沒有接縫，也不會拉伸。{{ui:surfaceTexture.wrinkle}} 模仿皺紋漆在氣門室蓋或老式儀器上留下的細密蜿蜒的紋脊；它像顆粒一樣位於空間中，{{ui:inspector.surfaceCoverageWrinkle}} 決定紋脊的飽滿程度，換一個 {{ui:inspector.surfaceSeed}} 會重新起皺。{{ui:surfaceTexture.image}} 把一張灰階圖當作高度圖：可用現成的木紋、地形或磨石子，也可用 {{ui:inspector.surfaceImageLoad}} 載入自己的圖。其中四張是圓形的：{{ui:surfaceTexture.imageSpiral}}、{{ui:surfaceTexture.imageDartboard}} 和 {{ui:surfaceTexture.imageCircles}}（互相疊放的抽象圓形）；螺旋和飛鏢靶填滿圖塊中間的圓盤，所以選 {{ui:surfaceTexture.tilingOnce}} 時，它們只圍繞你放置的位置出現一次。{{ui:surfaceTexture.imageTreeRings}} 是鋸開的樹幹斷面：年輪圍繞髓心，帶幾道乾裂，外圈是樹皮；它也位於圖塊中間。亮處成為完整深度；{{ui:inspector.surfaceSpacingImage}} 設定一塊拼貼的寬度，在 {{ui:inspector.surfaceImageTiling}} 下，拼貼可以重複、鏡像或錯位。選擇 {{ui:surfaceTexture.tilingKaleidoscope}} 時，拼貼除了鏡像，還會沿對角線對折：圖片的一小塊就變成沒有接縫的紋飾，像萬花筒裡看到的那樣。透明背景上的深色圖畫（例如 SVG 裡的黑色線條）按其線條計算：線條變成最大深度。選擇 {{ui:surfaceTexture.tilingOnce}} 時，圖片像標籤一樣只壓印一次：{{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 像文字一樣決定它的中心，{{ui:inspector.surfaceImageWidth}} 設定它的寬度，旁邊的表面保持平滑。選了面時，它總是落在這些面上，即使 {{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 指向別處。 雙色的圖案（SVG、PNG 或 JPEG）在一次性壓上時，會像文字一樣沿著輪廓切出，因此斜線和曲線乾淨俐落，不會出現階梯。

{{ui:surfaceTexture.tufted}}讓物體像帶鈕扣的沙發、絎縫包或羽絨外套那樣鼓起軟墊。{{ui:inspector.surfaceTuftStyle}}決定軟墊如何排列，{{ui:inspector.surfaceTuftSeam}}決定如何縫製，{{ui:inspector.surfaceTuftButton}}決定縫線交會處放哪種鈕扣，或不放。軟墊和鈕扣可各有自己的表面，例如皮革或亞麻；在{{ui:inspector.surfaceTuftButtonSurface}}中甚至可以在每個鈕扣上放一張圖像。完整的軟墊繞圓形物體一圈，沒有接縫；在盒子上，每個面都有自己的區域，並沿邊緣留出光滑的邊框。使用{{ui:inspector.surfacePatternPart}}和{{ui:inspector.surfaceTuftButtonPart}}時，只有鈕扣成為用於第二種顏色的獨立零件。在直立的牆面上，{{ui:inspector.surfaceDepth}}不超過{{ui:inspector.surfaceSpacingTufted}}約四分之一時不需支撐即可列印。在球體、蛋形或穹頂上，{{ui:surfaceTexture.even}}會讓軟墊直到頂部都保持大致相同的大小。

{{ui:surfaceTexture.carbon}} 在實體上鋪斜紋編織的碳纖維：直向帶和橫向帶互相上下穿插，每條帶錯開一條帶的位置，於是出現熟悉的斜紋。{{ui:inspector.surfaceCarbonWeave}} 可選 {{ui:surfaceTexture.carbonTwill22}}（大多數碳纖維件的均勻編織），或 {{ui:surfaceTexture.carbonTwill21}} 和 {{ui:surfaceTexture.carbonTwill31}}，後兩者直向帶顯得長、橫向帶顯得短。{{ui:inspector.surfaceSpacingCarbon}} 設定直向帶的寬度；{{ui:inspector.surfaceCarbonCross}} 讓橫向帶更寬或更窄，得到不均勻的編織（0：一樣寬）。繞實體一圈時，帶寬會略作取整，使編織無接縫地閉合。單根纖維對列印來說太細了：看得見的是帶和它們的交叉。

{{ui:surfaceTexture.bricks}} 在實體上鋪一面磚牆，接縫像砂漿一樣凹下。{{ui:inspector.surfaceBrickBond}} 選擇磚的砌法：大多數牆用的 {{ui:surfaceTexture.bondRunning}}、{{ui:surfaceTexture.bondStack}}，或在長磚之間夾短磚（{{ui:surfaceTexture.bondEnglish}}、{{ui:surfaceTexture.bondEnglishCross}}、{{ui:surfaceTexture.bondFlemish}}）。{{ui:inspector.surfaceSpacingBricks}} 和 {{ui:inspector.surfaceBrickHeight}} 從接縫量到接縫，並略作取整，使整塊磚正好排下：繞杯子一圈、盒子側面從稜到稜、從底到頂；{{ui:inspector.surfaceBrickJoint}} 設定接縫寬度。在 {{ui:inspector.more}} 下，{{ui:inspector.surfaceBrickVary}} 讓每塊磚凹得深淺略有不同，像舊牆一樣。

{{ui:surfaceTexture.squares}} 和 {{ui:surfaceTexture.triangles}} 在實體上鋪出大小相同的網格磁磚，凸起或壓入，側壁陡直、切得乾淨；三角形排成列，尖角輪流朝上和朝下。{{ui:inspector.surfaceSpacingSquares}} 或 {{ui:inspector.surfaceSpacingTriangles}} 以及 {{ui:inspector.surfaceTileGap}} 嚴格保持你設定的值 – 3.2 mm 的正方形、間距 3.2 mm，各是 0.4 mm 噴嘴的八條線，列印得很乾淨。網格在每個面上置中；繞圓形實體時間距會略微取整，好讓整數個剛好繞一圈。開啟 {{ui:inspector.surfaceTileFromBottom}} 後，第一排緊貼底邊開始，一直延伸到第一層，由裙邊（Brim）固定。若只想在兩個側面的下半部分鋪磁磚，請選取這兩個面，並在上半部分放一個輔助實體，在 {{ui:inspector.surfaceMask}} 下選 {{ui:surfaceTexture.maskExclude}}（見下文）。在 {{ui:inspector.more}} 下，{{ui:inspector.surfaceProfile}} 選 {{ui:surfaceTexture.pointed}} 會做成金字塔，選 {{ui:surfaceTexture.round}} 或 {{ui:surfaceTexture.dome}} 則做成軟墊。

要做棋盤（裝飾或遊戲棋盤），在 {{ui:surfaceTexture.squares}} 上設定 {{ui:inspector.surfaceTileChecker}}：像棋盤的深色格一樣，每隔一格就淺（或低）這麼多。100 % 時只有隔一格凸出；搭配 {{ui:inspector.surfacePatternPart}}，這些格子會成為獨立零件，棋盤就能雙色列印。繞圓形實體一圈為偶數個，棋盤在背面也能接上。

使用{{ui:surfaceTexture.bricks}}並開啟{{ui:inspector.surfacePatternPart}}後，{{ui:inspector.surfaceBrickLoose}}會讓每塊磚成為單獨的實體。原實體保持不變，在磚塊之間顯示為灰縫。打開綁定即可移動、著色、倒圓或刪除單塊磚；它們始終是精確實體，在 STEP 檔案中也是。{{ui:inspector.surfaceBrickSizes}}讓磚塊和磚層大小不一，如同粗石塊。獨立磚塊只鋪在平面上，最多 1500 塊。如果有磚塊被手動更改過，編輯器會在全部重新鋪設前詢問。

![帶窗戶和獨立磚塊的牆：牆角取走了幾塊，一塊向外突出，兩塊換了顏色。](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}}會在獨立磚塊上鋪一層舊灰泥，灰泥在不規則處剝落，露出磚塊。{{ui:inspector.surfaceBrickPlasterHole}}決定剝落處的大小，{{ui:inspector.surfaceBrickPlasterDepth}}決定灰泥高出磚塊多少。灰泥是單獨的零件，因此可以用另一種顏色列印。

{{ui:surfaceTexture.timber}}和{{ui:surfaceTexture.stones}}是為模型製作準備的，例如鐵道模型或場景模型裡的房子。{{ui:surfaceTexture.timber}}讓木樑凸出牆面，樑間的灰泥較低：立柱間距為{{ui:inspector.surfaceSpacingTimber}}，每層（{{ui:inspector.surfaceTimberHeight}}）都有底樑和頂樑，中間橫穿{{ui:inspector.surfaceTimberRails}}。{{ui:inspector.surfaceTimberBracing}}決定格裡放多少木料：{{ui:surfaceTexture.timberBraces}}從兩端向中間傾斜，{{ui:surfaceTexture.timberCross}}位於最低橫檔下面，{{ui:surfaceTexture.timberKnee}}在上方兩角，{{ui:surfaceTexture.timberMixed}}則在兩端放斜撐、中間放交叉撐和角撐，就像許多老房子那樣。{{ui:inspector.surfaceTimberBeam}}和{{ui:inspector.surfaceDepthTimber}}決定樑的寬度和凸出高度，{{ui:inspector.surfaceTimberGrain}}給樑加上木紋：0 % 沒有，低於 50 % 紋線更多更細，高於 50 % 是兩道又寬又深的紋槽——從刨光的木料到粗糙的厚板。和磚紋一樣，格寬和層高會略微取整，好讓整格放得下，從底邊開始向上。{{ui:surfaceTexture.stones}}砌出一面老牆：大小不一的石塊排成粗略的層，灰縫較低，每塊石頭都略微隆起，各不相同。{{ui:inspector.surfaceStoneRound}}從稜角鋒利的碎石（0 %）到圓潤的卵石（100 %）；{{ui:inspector.surfaceStoneVary}}、{{ui:inspector.surfaceBrickJoint}}和{{ui:inspector.surfaceSeed}}決定石塊差異多大、縫有多寬以及怎樣排列。兩者都只是形狀、只有一種顏色，所以{{ui:inspector.surfacePatternPart}}可以把木樑或石塊做成單獨的部件，用第二種顏色列印。在略微彎曲的牆上使用 {{ui:surfaceTexture.allRound}} 時，磚塊、木構架、石牆、方塊和三角形在傾斜不超過 45° 的面上也會沿接縫乾淨地切出；這些面上的圖案是從正前方投影的，所以磚塊會略長一些。

{{ui:surfaceTexture.siding}}用木板包覆牆面，同樣是為模型建築準備的。在{{ui:inspector.surfaceSidingBoards}}下，木板可以一塊壓一塊地橫放（{{ui:surfaceTexture.sidingLevel}}），也可以並排直放（{{ui:surfaceTexture.sidingUpright}}）；{{ui:inspector.surfaceSpacingSiding}}決定一塊木板有多寬。{{ui:inspector.surfaceSidingLap}}讓木板斜著互相搭接：100 % 時每塊木板從牆面一直伸到完整深度，像魚鱗板那樣；0 % 時木板平放，中間只有縫，縫寬由{{ui:inspector.surfaceSidingGap}}決定。水平木板從底邊開始，因此底邊上是一整塊木板。

{{ui:surfaceTexture.roof}}為模型建築鋪設屋面。在{{ui:inspector.surfaceRoofType}}中可選{{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} 或{{ui:surfaceTexture.roofMetal}}。瓦片從最低的邊緣（簷口）開始，沿每個面的坡度逐排向上鋪設，因此雙坡屋頂兩側較厚的下邊緣都在下方。{{ui:inspector.surfaceSpacingRoof}}是每片外露的部分；{{ui:inspector.surfaceRoofWidth}}為 0 時使用該屋面自身的寬度，{{ui:inspector.surfaceRoofGap}}是兩片之間的縫。深度表示一片在下端凸出多少。金屬屋頂則是凸起的咬合縫，間距為 {{ui:inspector.surfaceSpacingRoof}}；如果設定了 {{ui:inspector.surfaceRoofWidth}}，則以它為間距。接近水平的面保持光滑；圍繞圓錐形塔頂會排布整數片。開啟{{ui:inspector.surfaceRoofPerCourse}}後，{{ui:surfaceTexture.roofShingles}}、{{ui:surfaceTexture.roofShakes}}、{{ui:surfaceTexture.roofSlate}}和{{ui:surfaceTexture.roofBeaver}}沿這樣的圓錐向上仍保持寬度：每一排有該處能容納的片數，尖端保持光滑。橢圓錐也是如此；圓頂和向下彎曲展開的屋頂每一排的片數仍然相同。

{{ui:archPart.scale}}把{{ui:surfaceTexture.bricks}}、{{ui:surfaceTexture.siding}}、{{ui:surfaceTexture.timber}}、{{ui:surfaceTexture.stones}}和{{ui:surfaceTexture.roof}}設為 H0 (1:87) 之類的模型比例，與同一比例的門窗相配：每個尺寸都取自實物，H0 中一塊磚長 2.6 公釐。一塊磚連縫以 225 × 75 公釐計算。之後仍可在下方修改每個尺寸；您的修改會一直保留，直到選擇另一種比例、圖案或屋面。縫寬和深度不會小於 0.2 公釐，否則列印後看不見。{{ui:archPart.scaleOwn}}可取 1:10 到 1:500 之間的任意比例。

{{ui:surfaceTexture.cracks}} 圖案讓裂紋像金繕那樣在表面蔓延，帶有轉折、分岔，寬度往末端逐漸變細。{{ui:inspector.surfaceCrackStart}} 決定裂紋從哪裡開始：花瓶或杯子的上緣、底部、從盤子邊緣往中心，或任意位置；在 {{ui:inspector.surfaceCrackStyle}} 下它們會變成閃電。選 {{ui:inspector.surfaceCrackGold}} 時，凹痕由一個獨立的金色零件填滿，可用第二種線材列印；更改或移除紋理時它會一起變化。在 {{ui:inspector.more}} 下設定分岔、鋸齒和崩邊，換一個 {{ui:inspector.surfaceCrackSeed}} 就重新產生裂紋。

{{ui:surfaceTexture.bark}} 在原木上包一層樹皮：{{ui:surfaceTexture.barkOak}}、{{ui:surfaceTexture.barkPine}}、{{ui:surfaceTexture.barkSpruce}}、{{ui:surfaceTexture.barkBirch}} 或 {{ui:surfaceTexture.barkBeech}}，各有自己的大小和深度。{{ui:surfaceTexture.wood}} 把實體變成一塊木頭：在 {{ui:inspector.surfaceWoodType}} 下選橡木、白蠟木、山毛櫸、松木或胡桃木，在 {{ui:inspector.surfaceWoodCut}} 下選去皮原木或木板，弦切帶拱形花紋，徑切則是直紋。{{ui:inspector.surfaceRingWidth}} 讓木紋細或粗。選 {{ui:inspector.surfaceEndRings}} 時，原木兩端顯示年輪，並與側面的木紋對得上：年輪像真木頭一樣貫穿整個實體。在 {{ui:inspector.more}} 下加入 {{ui:inspector.surfaceWoodKnots}}，年輪會繞著它們彎曲。

用 {{ui:surfaceTexture.text}} 圖案可以像壓貼標籤一樣把文字貼到實體上：表面在該位置周圍展開，所以字母在花瓶的鼓肚上、在斜壁上或跨過盒子的稜邊時都保持大小。{{ui:inspector.surfaceTextAround}}（0° 是正面，90° 是右側）和沿軸的 {{ui:inspector.surfaceTextHeight}} 決定位置；軸設在 X 或 Y 時，0° 是頂部，這樣文字就落在平板上。{{ui:inspector.surfaceDirection}} 讓文字刻入或凸起。遇到真正的尖角時，它會像貼紙一樣撕開；狀態訊息會提示。{{ui:prop.textVertical}} 在這裡同樣讓字母由上往下排列。選了面時，文字總是落在這些面上，即使 {{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 指向別處。

要讓實體的一部分保持光滑，或只給一部分加紋理，請用輔助實體：把盒子、圓柱或球放到相應位置，選取它，在 {{ui:inspector.surfaceMask}} 下選 {{ui:surfaceTexture.maskExclude}} 或 {{ui:surfaceTexture.maskOnly}}。它會變成透明，在另一個實體產生紋理時起作用，隱藏時也一樣。列印前請隱藏或刪除它。其他實體也可以作為遮罩，但匯入的模型、綁定、自帶紋理的實體以及超過 20000 個三角形的實體不行。管子或圓環也可以：它的孔不屬於遮罩，因此套在空心圓柱上的管子只給外壁加紋理，內壁和壁厚保持不變。

結果是一個網格，就像匯入的模型一樣，並保留產生它時所用的實體。之後再選取它（儲存後也可以），卡片會顯示產生時的設定：修改後點擊 {{ui:inspector.surfaceChange}}，紋理會在該實體上重新產生，位置和大小與紋理實體現在的一致。{{ui:inspector.surfaceRemove}} 恢復光滑的實體。更改紋理時遮罩實體會再次起作用：如果之後可能還要改，請隱藏而不是刪除它們。復原同樣可以撤回其中每一步。點擊 {{ui:inspector.surfaceChange}} 之後，卡片會停留在你正在處理的圖樣群組上；捲動設定時，按鈕始終顯示在面板底部。白色實體上的圖案不容易看清：{{ui:inspector.surfaceLook}} 會以素灰色顯示實體。這只改變視圖，實體、顏色和匯出都維持不變。
帶紋理的實體保留其下方實體的傾斜與收窄：{{ui:inspector.slope}} 和 {{ui:inspector.narrow}} 卡片以灰色顯示它們。要修改，請點選 {{ui:inspector.surfaceRemove}}，修改後再重新加上紋理。

要用兩種顏色列印，請開啟 {{ui:inspector.surfacePatternPart}}，適用於任何圖樣：圖樣會成為獨立零件，{{ui:inspector.surfacePatternColor}} 決定它的顏色——第一次是與實體形成對比的顏色，下一次是你上次選的顏色。凸出實體時，零件就是凸出的部分，實體保持原樣；凹入實體時，實體被刻入圖樣，零件把凹槽一直填到表面，就像裂紋裡的金色填充。兩者一起放在綁定中：它們會一起移動，各自保留顏色，3MF 檔案中它們是交給切片軟體的兩個零件。像往常一樣修改或取下紋理；圖樣零件會隨之一起變化。有多個圖樣群組時，它們必須朝同一方向，凸出或凹入實體；兩側置中的圖樣仍與實體為一體。

## 多色上色

為了多色列印，{{ui:paint.title}} 直接在設計中為實體的部分表面上色：一個面、一圈圓柱壁、孔的內壁、一個圓斑，或者你圈出的一塊區域。它和切片軟體裡的上色工具類似，但顏色會隨設計一起儲存。選取一個實體，在 {{ui:editor.section.surface}} 群組中點擊 {{ui:paint.title}}（在 {{ui:inspector.surfaceTexture}} 旁邊）。面板會列出設計中用到的顏色，{{ui:paint.customColor}} 可以調出自己的顏色。下方的 {{ui:paint.basicColors}} 中是形狀顏色卡片上的顏色。然後在檢視中用六種工具之一上色：

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}：點擊一下，把面一直填色到它的銳利邊緣，就像繪圖軟體裡的油漆桶：長方體的頂面、圓柱的側壁、凹槽的底面或孔的內壁，各點一下即可。{{ui:paint.angle}} 決定邊緣要多銳利才會讓填色停下；設為 90° 時會越過長方體的稜邊。點擊之前，會填色的區域會在指標下亮起；按住 [[Ctrl]] 滾動滑鼠滾輪，可以邊看邊調大或調小角度。按住按鍵拖曳，會填色經過的每一個區域，也可以從一個選取的實體拖到另一個：先設好角度，再劃過一整排面。放開之前這些區域一直亮著；它們合起來只算一步復原，放開前按 [[Esc]] 則什麼也不畫。
- {{ui:paint.mode.circle}}：點擊一下，在表面上放一個設定 {{ui:paint.diameter}} 的圓斑，圓心就在點擊處，曲面上也可以。它會在實體的銳利邊緣停下，也不會透到壁的背面。
- {{ui:paint.mode.brush}}：在實體上按住滑鼠鍵或筆，畫出一條寬 {{ui:paint.diameter}} 的線。線條沿表面越過曲面和邊緣，絕不會透到牆的背面。使用筆或繪圖板時，{{ui:paint.pressure}} 讓輕觸畫得更細，最細為直徑的五分之一：適合畫眼睛、牙齒和細線。按住 [[Ctrl]] 滾動滑鼠滾輪，或按 [ 與 ] 鍵，可放大或縮小筆刷與圓圈；實體上的半透明球體會顯示塗抹範圍。開啟 {{ui:paint.ball}} 後，圓形和筆刷會像切片軟體的球體一樣，塗滿球內的一切，也包括邊緣周圍和凹處。
- {{ui:paint.mode.height}}：點擊即在該高度繞整個實體畫一條高 {{ui:paint.band}} 的水平帶，像頭帶一樣；半透明的環顯示它經過的位置。指標旁的數字顯示它從哪裡到哪裡，從實體最低點算起。要精確定位，請在{{ui:paint.bandFrom}}中輸入其下邊緣的高度，然後點擊{{ui:paint.bandPaint}}。
- {{ui:paint.mode.lasso}}：按住滑鼠鍵圈出一塊區域。區域內看得見的部分會被上色，實體後面的背面不會。
- {{ui:paint.mode.magnet}}：大致沿邊緣點擊，線會自動找到邊緣：表面轉折處、實體相對背後的輪廓，或已有顏色的邊界。點擊第一個點、雙擊或按 [[Enter]] 封閉；[[Backspace]] 撤回最後一個點，[[Esc]] 放棄這條線。內部可見的部分會被上色，與套索相同：要填滿用筆刷勾過邊的眼睛，沿它的邊緣點一圈即可。它也能感知雕刻表面的柔和起伏，例如眼窩的邊緣。{{ui:paint.smooth}} 會在套用前把線條抹平，套索也一樣；角保持不變。

![用其中三種工具上色的長方體：頂面填色為黃色，正面一個白色圓，側面一個用套索圈出的綠色星形；旁邊是上色面板。](shot:paint)

可以一次為多個實體上色，例如一面積木牆：全部選取，然後開啟{{ui:paint.title}}。這時{{ui:paint.mode.lasso}}、{{ui:paint.mode.magnet}}、{{ui:paint.mode.brush}}和{{ui:paint.mode.height}}會為它們碰到的每個選取實體上色，{{ui:paint.mode.fill}}和{{ui:paint.mode.circle}}只為點擊的實體上色。每個實體仍然是獨立的，跨越全部實體的一筆在復原時也只算一步。在多個實體上畫套索時，被其他實體遮住的部分不會上色：站在後面的實體，以及兩塊積木相接觸的面。

{{ui:paint.eraser}} 用同樣的工具把顏色去掉，{{ui:paint.clear}} 一次去掉全部顏色。每一筆都是獨立的一步，所以 [[Ctrl]]+[[Z]] 會復原最後一筆。兩筆之間仍然可以像平常一樣用滑鼠右鍵旋轉檢視；{{ui:paint.done}} 或 [[Esc]] 關閉面板。{{ui:paint.gaps}} 用於收尾：小於 {{ui:paint.gapArea}} 的單色區域會變成周圍的顏色，零散斑點消失，印表機換色更少。

{{ui:paint.pick}} 可以從檢視中任意實體上取一種顏色：點擊顯示該顏色的地方，就能接著用它上色。{{ui:paint.replace}} 會把一種顏色換成另一種，凡是正在上色的實體上看得到它的地方都會換掉，實體本身的顏色也可以：先選擇要去掉的顏色，再點擊下方的按鈕。復原時這只算一步。

{{ui:paint.mode.smooth}} 用來整理顏色之間的邊界。沿著網格三角形走的顏色（例如在切片軟體裡上過色的 3MF），以及手抖著畫出的線，邊界都會呈鋸齒和波浪狀。這個工具把它們變成平滑的線；實體的表面完全不變。在邊界上塗抹，就會把那裡的邊界變平滑，或者點擊 {{ui:paint.smoothAll}} 一次處理所有邊界；在此之前，檢視中的線條會顯示邊界將會經過的位置。{{ui:paint.smoothStrength}} 決定多長以內的鋸齒或波浪會被去掉；更長的形狀會保留。{{ui:paint.smoothAngle}} 保住本該尖銳的地方：邊界上轉折達到或超過此角度的角仍然是角，就像正方形或星形上的角；沿著實體上同樣銳利的邊緣走的邊界，會留在這條邊緣上。小斑點或細線保持原來的大小，三種顏色相交的地方仍然相交，中間不留空隙。每次平滑在復原時算一步。在非常大的網格上，一次只能增加一定數量的三角形；到達上限時狀態列會說明，再平滑一次即可繼續。

{{ui:paint.mirror}} 讓每一筆同時畫到實體的另一側：{{ui:paint.mirror.x}}、{{ui:paint.mirror.y}} 或 {{ui:paint.mirror.z}}，可以只開一個，也可以同時開幾個。兩隻眼睛、兩隻耳朵或四隻爪子，一次就能畫好。穿過實體中間的半透明平面顯示鏡子的位置，第二個球體顯示筆刷在另一側上色的位置。鏡子屬於實體，隨它一起轉動。在兩側不一樣的實體上，填色、圓或筆刷畫的線會落在朝向鏡像方向的最近表面上；另一側碰得到的範圍內沒有這樣的表面時，那裡不會上色。套索會為從另一側看去、鏡像後的輪廓內看得見的部分上色，高度帶則畫在鏡像後的高度上。一筆和它的鏡像在復原時算一步。橡皮擦和 {{ui:paint.mode.smooth}} 的筆刷同樣會被鏡像。

圓和套索的邊緣會切進實體的網格：長方體面上的圓是圓的，而不是幾個三角形，實體也保持封閉。顏色屬於實體：它隨實體移動和旋轉，調整尺寸時隨之拉伸；修改後找不到位置的筆畫會被略過。匯出 3MF 時顏色會寫成已上色的面，OrcaSlicer、Bambu Studio 和 PrusaSlicer 會用各自的線材列印（見[檔案與儲存](chapter:files-and-saving)）；OBJ 也保留顏色，STL 仍是單色。反過來，在這些切片軟體中塗過色的 3MF 會把塗色的面作為實體上的顏色帶進來，你可以像自己塗的一樣修改它。

切成一個實體的群組（例如帶孔的長方體）按一個實體上色：請在切出孔之後再上色，打開群組修改後顏色仍會保留。集合中的零件要逐一上色。已上色的實體與其他實體組成群組或切出孔之後，顏色仍會保留：群組的 {{ui:inspector.multicolor}} 開關預設開啟。關閉 {{ui:inspector.multicolor}} 後，群組以一種顏色顯示。開啟 {{ui:inspector.multicolor}} 的群組在你把邊做成圓角或倒角、壁向內抽殼、刪除面、簡化或分割之後，仍保留各自的顏色；使用 {{ui:editor.tool.offset}}、{{ui:inspector.surfaceTexture}} 或壁向外抽殼之後顏色可能消失，這時狀態列會說明。不封閉的匯入網格會按它自己的三角形上色。

## 花瓶

{{ui:shape.vase}}是用於花瓶、花盆和燈罩的獨立形體。它的尺寸在{{ui:inspector.properties}}下，造型在{{ui:inspector.vaseForm}}卡片上，圖案在{{ui:inspector.vasePattern}}卡片上；所有設定隨時都能更改，儲存後也可以：

![花瓶及其設定：先是直徑與高度，下方各自的卡片上是造型與圖樣。](shot:vase)

- {{ui:prop.vaseProfile}}：瓶形、鼓肚、帶頸的碗、桶形、圓柱或漏斗。高度和最大直徑是該形狀自己的尺寸：拖曳控制點，或輸入 {{ui:prop.vaseDiameter}} 和 {{ui:prop.height}}。
- {{ui:prop.vaseSection}}：圓、圓角多邊形或波浪（柔和、尖形、拱形或鰭形）。{{ui:prop.vaseTwist}} 讓截面沿高度旋轉，{{ui:prop.vaseSway}} 讓它來回擺動。
- {{ui:prop.vaseVaseMode}}：開啟時，花瓶是供切片軟體花瓶模式（也叫螺旋化）使用的實心體：切片軟體以螺旋方式只列印一層壁，省去頂面和填充。{{ui:prop.vasePrintView}}按列印出來的樣子顯示它，即頂部開口的薄壁容器；關閉後顯示實心體。關閉{{ui:prop.vaseVaseMode}}時，花瓶有真正的瓶壁和瓶底，按一般方式列印。{{ui:prop.vaseBottom}}為 0 mm 時，空心花瓶沒有底：兩端開口的管子，可做喇叭口、吹嘴和管道。{{ui:prop.vaseRimEdge}}和{{ui:prop.vaseBaseEdge}}可將上緣和底部的外邊緣倒圓或倒角，各有自己的{{ui:lid.topEdgeSize}}。空心花瓶的上緣內外兩側都會成形，每側最多取壁厚的一半，這樣就是完全圓潤的瓶口；壁上的圖案和表面紋理保持不變。

{{ui:prop.vaseSection2}} 讓截面沿高度過渡到第二種截面，例如從底部的圓過渡到頂部的六邊形。

新花瓶是光滑的。{{ui:inspector.vasePattern}}卡片把每種圖案顯示為帶圖片的圖塊，圖片按花瓶實際得到的樣子計算。除了凹槽、條紋、Voronoi 縫和刻面，還有凸起的浮雕，例如{{ui:vase.effectPetals}}、{{ui:vase.effectTulipLeaves}}、{{ui:vase.effectScales}}或{{ui:vase.effectHexagons}}，由公式計算的圖案，例如{{ui:vase.effectBricks}}、{{ui:vase.effectKnit}}或{{ui:vase.effectHammered}}，以及帶有一排專屬葉形的{{ui:vase.effectLeaves}}；選擇{{ui:vase.leafOwn}}可以自己畫半片葉子。{{ui:vase.effectPicture}}把你自己的圖片或輸入的{{ui:prop.vasePatternText}}作為浮雕放到花瓶上：亮處凸起，暗處更深，可以鋪滿、繞瓶一圈成帶，或只放一次。浮雕貼合花瓶本身的造型，其間的底面下沉{{ui:prop.vaseReliefDepth}}，因此沒有任何部分超出輪廓；{{ui:prop.vasePatternCount}}表示圖案繞瓶幾次，{{ui:prop.vaseZoneFrom}}和{{ui:prop.vaseZoneTo}}表示從哪裡開始、到哪裡結束。花瓶變窄的地方，圖案隨之變小；{{ui:prop.vaseLeafFixed}}讓它保持同樣大小，改為在瓶頸處少排幾個。{{ui:inspector.more}}下有更細的設定和{{ui:prop.vasePrintFriendly}}，它一開始就是開啟的：浮雕的每條下邊緣最多以 45° 上升，花瓶無需支撐即可列印。如果圖案伸到放蓋子的瓶頸裡，卡片會提議讓瓶頸保持光滑。拖動滑桿時，視圖先粗略顯示花瓶，放開後再完整產生。

花瓶設定上方的 {{ui:inspector.vaseDraw}} 會在工作區上方開啟一個獨立的大視窗：在裡面以真實公釐親手繪製花瓶。拖曳標題列可移動視窗，拖曳角落可放大；檢視中的花瓶會跟隨每一次更改。{{ui:vaseDraw.tabProfile}} 從側面顯示花瓶：拖曳各點，最上面的點決定高度，最寬的點決定直徑；{{ui:vaseDraw.handle}} 給點一個角度，{{ui:vaseDraw.corner}} 讓它成為折角。{{ui:vaseDraw.tabSection}} 從上方顯示截面，{{ui:prop.vaseDrawSymmetry}} 會鏡像或重複你畫的內容。設定中的圓形或多邊形在這裡直接帶有可拖曳的點，繪圖旁邊的 {{ui:vaseDraw.groupShapes}} 提供星形、齒輪、心形等作為起點，它們的點同樣可以拖曳。{{ui:vaseDraw.tabTwist}} 把旋轉畫成一條沿高度的曲線。繪圖軟體的 SVG 檔案可以成為截面或瓶身形狀，樣品花瓶的網格（STL、3MF、OBJ）可以成為瓶身形狀。可以把花瓶照片放在繪圖後面描繪，或用 {{ui:vaseDraw.takeOutline}} 擷取它的輪廓。{{ui:vaseDraw.trace}} 用設定做同樣的事：{{ui:vaseDraw.traceThreshold}} 決定實體要多明顯地與背景區分，{{ui:vaseDraw.tracePoints}}（3 到 40）和 {{ui:vaseDraw.traceCorners}}；新的瓶身形狀先以紅色顯示在照片上，按 {{ui:vaseDraw.traceApply}} 後成為花瓶的形狀。花瓶放在雜亂背景前（書架、房間）時，搜尋找不到它；這時用 **{{ui:vaseDraw.traceLasso}}** 抓住它：圍繞花瓶大致點擊，兩次點擊之間線條會自動沿邊緣走，點擊第一個點、按兩下或按 [[Enter]] 閉合。瓶身形狀隨後來自套索；{{ui:vaseDraw.traceLassoOff}} 讓搜尋重新尋找。滑鼠拖曳一次就是一步復原；拖曳時，檢視會粗略顯示花瓶。瓶身形狀畫在軸線左側，與要旋轉的草圖一樣；右側是它的鏡像。畫完後，按底部的**{{ui:inspector.vaseDrawDone}}**關閉視窗：畫的內容已經在花瓶上了。

![繪製花瓶的視窗：毫米方格上帶有點的輪廓，旁邊是所選點的輸入欄位。](shot:vase-drawing)

線條的編輯方式與草圖相同。按住 [[Alt]]（Mac 上為 [[Option]]）拖曳線條的任意位置即可將其彎曲，各點保持不動。按住 [[Alt]] 點一下點，可在{{ui:vaseDraw.corner}}和{{ui:vaseDraw.round}}之間切換；按住 [[Alt]] 抓取控制點會將其分離，只移動那一側。在線條上按兩下可新增一個點。開啟{{ui:sketch.refine}}後，點一下線條新增點，點一下點將其移除，可以連續操作，直到按下 [[Esc]]。檢視按鈕與草圖中一樣位於左上角，右下角的{{ui:inspector.snapGrid}}設定點所吸附的間距。在{{ui:vaseDraw.groupPhoto}}中，可用滑桿設定照片中物體的實際高度和寬度。

{{ui:inspector.vaseForm}}卡片頂部的{{ui:vase.purpose}}說明這個形體的用途：{{ui:shape.vase}}或{{ui:vase.purposePot}}（形狀庫裡也有花盆自己的圖塊）。花盆有自己的造型（{{ui:vase.profilePotClassic}}、{{ui:vase.profilePotTub}}、{{ui:vase.profilePotBowl}}）、真正的盆壁、排水孔和托盤，還有一張{{ui:vase.purposePot}}卡片，放著與它相關的一切。用{{ui:prop.vaseDrainHoles}}可以開啟或關閉這些孔；它下面的各列設定孔的數量和寬度。{{ui:prop.vaseDrainCenter}}在中間開一個單獨設定大小的孔；{{ui:prop.vaseDrainAround}}排在可調的{{ui:prop.vaseDrainRing}}上（為 0 時依底部大小選擇），從{{ui:prop.vaseDrainStartAngle}}開始。放不下的孔會被省去，檢查會說明原因。原因也會直接顯示在孔的設定項下方。{{ui:prop.vaseSaucer}}提供花盆所站的托盤，可選{{ui:vase.saucerFormPlate}}或{{ui:vase.saucerFormHug}}，水平的，或帶{{ui:prop.vaseSaucerRise}}，環抱半個花盆；{{ui:vase.saucerDocked}}是齊平裝在花盆下方、向下延續其輪廓的碗，用銷釘或磁鐵固定。{{ui:prop.vaseInnerPot}}加入一個底部有孔、澆水時可取出的內盆；即使花盆有鰭片或拱形，它也與內壁保持距離。{{ui:prop.vaseWallMount}}給花盆一個帶導軌的平背，並產生一個鎖在牆上的支架；花盆從上方插入，擋住螺絲。{{ui:vase.partsAssemble}}把托盤、內盆、蓋子或支架組裝在花盆周圍，查看是否合適，並互相檢查：卡片會列出每一對相互穿插的零件，或顯示{{ui:vase.assemblyFits}}{{ui:inspector.vasePartsMake}}會把它們重新擺開以便列印。

{{ui:vase.purpose}}下的第三個選項是{{ui:prop.vaseLamp}}（形狀庫裡也有它自己的圖塊）。它有無需支撐即可列印的燈罩造型（{{ui:vase.profileShadeCone}}、{{ui:vase.profileShadeBell}}、{{ui:vase.profileShadeDome}}、{{ui:vase.profileShadeLantern}}、{{ui:vase.profileShadeDrum}}）、薄壁和燈座支架：設定{{ui:prop.vaseLampSpokes}}後，燈座周圍的板變成由輻條撐起的圓環，讓光線和熱空氣通過。{{ui:vase.lampOnBase}}把無底的燈罩放在一個單獨的底座上，底座裡裝 LED 圓片或螺口燈座（{{ui:prop.vaseLampBaseShape}}、{{ui:prop.vaseLampBaseHeight}}、{{ui:prop.vaseLampBaseRibs}}）；電線從底腳後面引出。{{ui:vase.lampWall}}做成壁燈：燈罩的前半部分帶平背，另有一塊帶螺絲孔的背板作為單獨零件。{{ui:prop.vaseLampBulb}}把常見燈泡（或你自己的尺寸）放進燈罩比對：列印檢查會說明它能否放下以及離罩壁有多近。在切片軟體的花瓶模式下，燈罩立在底座上或 LED 燈餅上方，列印時不帶底層。

{{ui:vase.profileShadeEnds}}讓燈罩中間保持筆直，只收窄兩端。{{ui:prop.vaseEndTop}}和{{ui:prop.vaseEndBottom}}設定離各端多遠開始收窄，{{ui:prop.vaseEndTopWidth}}和{{ui:prop.vaseEndBottomWidth}}設定端部有多窄，{{ui:prop.vaseEndForm}}決定壁是向內彎曲還是傾斜。頂部和底部以燈罩在檢視中的擺放為準。端部在很短的高度內收得越多，懸垂就越大；列印檢查會提示何時需要支撐。

{{ui:shade.card}} 卡片把照片做進燈罩的壁裡：壁隨照片變薄變厚，開燈後照片就會浮現。圓錐、鐘形、穹頂和鼓形的燈罩都可以，有稜角的燈罩也可以。只需點擊 {{ui:shade.start}}。{{ui:shade.addPhoto}} 最多可放入八張不同的照片；{{ui:shade.count}} 多於照片時，照片會輪流出現。選擇 {{ui:shade.layout.frames}} 時，圖片大小相同，四周是平整的壁面，{{ui:shade.fit}} 會把圖片放大到燈罩允許的最大尺寸。選擇 {{ui:shade.layout.around}} 時，照片共同占滿整個燈罩，彼此之間隔著平整的條帶。圖片沿壁面量測，所以無論燈罩多麼傾斜，人臉都不會被壓扁。浮雕在內側，因此燈罩在開燈之前看起來是光滑的；在 {{ui:lithophane.relief}} 中可以把它改到外側。燈罩的圖樣到照片處為止。懸掛式燈罩是倒過來列印的，所以照片在檢視中是倒著的。帶照片的燈罩不要用花瓶模式列印，因為它的壁並非處處一樣厚。

{{ui:inspector.vaseFloor}} 卡片收納實體在形狀之外還需要的東西。空心花瓶上：帶有朝向排水孔坡度的排水孔、空心底腳、鏤空的壁（{{ui:prop.vaseCutout}}：Voronoi、蜂巢、菱形或圓形，適合燈籠和籃子），以及 {{ui:prop.vaseLamp}}：吊掛、裝在燈座上、罩在 LED 燈片上、放在自帶底座上或裝在牆上。實心花瓶上，{{ui:prop.vaseReinforce}} 會切出細縫，切片軟體在花瓶模式下藉此一次列印出內部加強肋或雙層壁。橡膠腳墊的凹槽兩種都可用。{{ui:prop.vaseRubberFootRing}}和{{ui:prop.vaseRubberFootStartAngle}}決定凹槽的位置，與排水孔的孔圓相同；為 0 時每個凹槽靠近邊緣。會落在凹槽上的排水孔將被省略，檢查會說明。{{ui:prop.vaseWatertight}} 把空心花瓶的壁和底加厚到至少 1.6 mm。

在 {{ui:inspector.vaseParts}} 卡片上為花瓶加入配件。{{ui:prop.vaseLegs}} 可以一體成型（成為花瓶的一部分），也可以做成插接式，在底部留插孔；支架從下面托住花瓶。{{ui:prop.vaseSaucer}} 接住水，或藏在底腳裡。空心花瓶可以放 {{ui:prop.vaseInsert}}：植物內膽、帶儲水層的自動澆水內膽、花莖或試管架。{{ui:prop.vaseLid}} 可以蓋在瓶口上、卡進凹槽，或旋在壁內的螺紋上。選擇 {{ui:vase.lidTeapot}} 時，花瓶本身的頂部就成為蓋子，像茶壺那樣：{{ui:prop.vaseLidHeight}}（或從底部算起的 {{ui:prop.vaseLidJoint}}）決定多少，圖案與扭轉會延續過接縫，一圈唇邊把它固定在開口裡，{{ui:prop.vaseLidKnob}} 會加上一個黏進頂部孔裡的把手。{{ui:inspector.vasePartsMake}} 把這些零件作為獨立物件擺在花瓶旁邊，可直接列印，倒過來列印較好的會倒放。花瓶上已經有插孔、凹槽或螺紋。開啟 {{ui:prop.vaseVaseMode}} 時則沒有：插接式的腳以及卡扣蓋、螺紋蓋和茶壺蓋都需要空心花瓶。更改設定後請重新擺放：之前的零件會被取代。如果某個零件不適合這個花瓶，編輯器會提示，例如內膽穿不過窄瓶頸時。腳至少三隻；有腳時沒有橡膠腳墊凹槽，底部的孔是插接支腿的插孔——在{{ui:prop.vaseLegs}}中選{{ui:vase.legsNone}}即可去掉。

{{ui:inspector.vasePrint}} 卡片告訴你列印這個花瓶需要什麼：以所選 {{ui:prop.vaseMaterial}} 計的重量和線材長度；實心花瓶依切片軟體的花瓶模式計算，即沿壁的一條線。下方是列印提示：超過 45° 的懸垂及其位置、太薄的壁、蓋子、燈具或支腳需要什麼，以及加強肋和雙層壁的切片設定。頂部的一行彩色文字概括結果：{{ui:vase.verdictFine}}、{{ui:vase.verdictSupports}}或{{ui:vase.verdictNotes}}。對於浮雕，提示還會指出懸垂的下邊緣和過細而難以列印的圖案部分。

{{ui:prop.vaseQuality}} 決定花瓶劃分三角形的精細程度：越細看起來越平滑，但大花瓶會讓編輯器變慢。

光滑的圓形花瓶是精確實體，就像旋轉的草圖：{{ui:prop.vaseSection}}為圓形、沒有圖案、瓶口與底邊都是直邊，而且沒有任何切口（沒有排水孔、鏤空壁、蓋子、燈、腳、空心底腳、腳墊凹槽或掛牆導軌）。這時它可以使用{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}與{{ui:editor.tool.deleteFace}}，STEP 匯出也會寫出它真正的曲面壁。其他花瓶仍是三角網格。

## Patties：圖案板

{{ui:shape.patties}} 是一塊帶圖案的平板：上釉或上色用的鏤空模板、印章、在陶土上滾壓紋理的墊子、隔熱墊、通風格柵。它在資料庫的 {{ui:library.section.decorative}} 中。這塊板每次都由它的設定產生，所以一切隨時都能更改，儲存後也可以：

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}：{{ui:patties.pattern.warp}}、{{ui:patties.pattern.dots}}、{{ui:patties.pattern.petals}}、{{ui:patties.pattern.scales}}、{{ui:patties.pattern.waves}}、{{ui:patties.pattern.cells}}、{{ui:patties.pattern.bricks}}、{{ui:patties.pattern.triangles}}、{{ui:patties.pattern.diamonds}}、{{ui:patties.pattern.weave}}、{{ui:patties.pattern.herringbone}}、{{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}}在{{ui:patties.group.patterns}}下，其形狀彼此嵌合；{{ui:patties.group.figures}}下有心形、水滴、月亮、十字、葉子、爪印、六邊形或星形，每個都是獨立的圖形。選擇圖案會給它一個合適的起點；下面的各列隨後只顯示這種圖案用到的設定。欄位下方的一行說明板上有多少個圖形，以及它們佔板面的多少。
- {{ui:prop.pattiesMode}}：圖形貫穿底板、立在底板上、壓入底板，或者只有圖形、沒有底板。只有圖形時，把它設為孔並與某個實體群組，就能在該實體上切出圖案。
- {{ui:prop.pattiesGap}}：兩個圖形之間板面的最小寬度，單位為公釐。兩個圖形之間的連筋都不會更細，所以鏤空模板保持一整塊，連筋也能列印出來。花朵的花瓣之間，連筋只有一半寬，但至少 0.4 mm，也就是常見噴嘴的一條線寬。選擇 {{ui:patties.mode.raised}} 時，連筋只是圖形之間的凹槽，不會被列印，因此最小可到 0.2 mm，步長 0.05 mm：適合鐵路模型磚塊之間的細灰縫。{{ui:prop.pattiesFrame}} 是圖案四周的實心邊緣。
- {{ui:prop.pattiesBulge}}：大於 0 時，圖形在某一點最大，離它越遠越小；小於 0 時相反。兩列焦點設定用來移動這個點；成環排列時只有一列，即 {{ui:prop.pattiesFocusRing}}。
- {{ui:prop.pattiesLayout}}：{{ui:patties.layout.straight}} 或 {{ui:patties.layout.polar}}。成環排列時，每個圖形保持自己的形狀並隨所在的環變大，連筋在邊緣和在中心一樣寬。
- {{ui:patties.pattern.pegboard}}：{{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}：{{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}、{{ui:prop.pattiesShakeTurn}}、{{ui:prop.pattiesShakeSize}}：{{ui:patties.shakeHint}}換一個{{ui:prop.pattiesSeed}}就會重新打亂；洞洞板保持其尺寸，以便掛鉤能裝上。
- {{ui:prop.pattiesChamfer}}：{{ui:patties.chamferHint}}

選擇 {{ui:patties.group.figures}} 時，會重複同一個圖形：心形、水滴、月牙、十字、葉子、爪印、六邊形或星形，也可以用自己的圖形。{{ui:inspector.pattiesMotifLoad}} 從圖面（SVG）或圖片（PNG、JPG）中取出圖形，並描出它的輪廓。圖形內部的孔會被填實，這樣鏤空模板上不會有東西掉落。 自訂圖形決定各列排得多緊。若圖形兩側是尖的，例如平邊朝下放的六邊形，它會稍微變小，讓各列像蜂巢一樣互相嵌合；橫向圖形數量減少時，它又會變大。 {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:prop.pattiesOutline}}下的{{ui:patties.outline.polygon}}和{{ui:patties.outline.star}}讓板帶有角：六邊形、三角形、星形。{{ui:prop.pattiesCorners}}或{{ui:prop.pattiesPoints}}決定有多少個，從 3 到 12。板開始時各邊相等；把它拉到別的尺寸，它就被拉伸。

{{ui:prop.pattiesOutline}} 下的 {{ui:patties.outline.fan}} 可以為杯子或花盆製作鏤空模板。量出器皿上口和底部的直徑以及側面的長度並填入：這塊板就成為展開成平面的器皿側面。列印成 0.6 到 1 mm 厚，它能繞在器皿上，圖案的各排水平環繞一周。{{ui:prop.pattiesSeamless}} 在兩端各只留半條連筋，於是圖案在兩端相接處連續下去。

設定下方的 {{ui:inspector.pattiesSvg}} 會把板的邊緣和每個圖形儲存為以公釐為單位的圖面，用於雷射切割機或割字機。

圖案板是精確實體：支援圓角、倒角與開孔，並會隨 STEP 匯出。非常大的圖案會維持為網格，仍可群組、切割並匯出為 STL 或 3MF。

## 相框

{{ui:shape.pictureFrame}} 是用來裝照片或印刷畫的框，背面有裁口，用來放玻璃、圖片、卡紙和背板。它在資料庫的 {{ui:library.section.decorative}} 中。它背面朝下平躺，正面朝上，這樣列印不需要支撐。相框每次都由它的設定產生，所以一切隨時都能更改：

![依列印方式背面朝下、正面朝上平放的相框。](shot:picture-frame)

- {{ui:pictureFrame.pictures}}：{{ui:pictureFrame.pictures.single}}、{{ui:pictureFrame.pictures.joined}}或{{ui:pictureFrame.pictures.hinge}}，用於兩張同樣尺寸的照片。並排時兩張照片共用中間一根邊條，整個相框作為一體掛在牆上。帶鉸鏈時是兩個相框，像打開的書一樣立在架子上：{{ui:inspector.separateParts}}把它們分開，這樣每個都能單獨背面朝下列印。然後在每個鉸鏈裡穿入一段 1.75 mm 線材作為銷軸，長度寫在設定下方的提示裡。鉸鏈需要一條直邊，因此橢圓形會改用共用邊條。如果帶有旋轉卡扣，分開後把每個相框和它的卡扣一起選取，再使用{{ui:editor.tool.bundle}}([[Ctrl]]+[[B]])，它們就會一起移動。開啟{{ui:pictureFrame.hingeFlat}}後，兩個相框像書一樣正面相對、平整闔上，鉸鏈不會受力；為此它在正面稍微凸出。關閉後沒有凸出的部分，但相框只能闔到大約一半。
- {{ui:pictureFrame.format}}：常見尺寸，如 13 × 18 cm 或 A4，或者選 {{ui:pictureFrame.formatOwn}}，再填 {{ui:pictureFrame.artWidth}} 和 {{ui:pictureFrame.artHeight}}。{{ui:pictureFrame.overlap}} 是相框正面壓住圖片邊緣的寬度。{{ui:pictureFrame.swap}} 可把直向圖片變成橫向，或反過來；掛孔始終在上方，因此橫向圖片的掛孔在長邊上。最上方的{{ui:prop.length}}、{{ui:prop.width}}和{{ui:prop.height}}是整個相框的外部尺寸。修改它們只會拉伸做好的相框，連同邊條和掛孔一起變形；{{ui:pictureFrame.artWidth}}和{{ui:pictureFrame.artHeight}}會重新產生相框。
- {{ui:pictureFrame.glass}}、{{ui:pictureFrame.artThickness}} 和 {{ui:pictureFrame.backerThickness}} 決定裁口有多深。開啟 {{ui:pictureFrame.mat}} 後，照片前面會放一張卡紙；{{ui:pictureFrame.matBorder}} 是卡紙在照片四周露出的寬度，相框也隨之變大同樣的尺寸。
- {{ui:pictureFrame.outline}}：{{ui:pictureFrame.outline.rect}}、{{ui:pictureFrame.outline.rounded}}（搭配 {{ui:pictureFrame.cornerRadius}}）、{{ui:pictureFrame.outline.arch}} 或 {{ui:pictureFrame.outline.oval}}。
- {{ui:pictureFrame.profile}}：{{ui:pictureFrame.profile.flat}}、{{ui:pictureFrame.profile.bevel}}、{{ui:pictureFrame.profile.rising}}、{{ui:pictureFrame.profile.cove}}、{{ui:pictureFrame.profile.bead}}、{{ui:pictureFrame.profile.ogee}}、{{ui:pictureFrame.profile.steps}}、{{ui:pictureFrame.profile.astragal}} 或 {{ui:pictureFrame.profile.channel}}。{{ui:pictureFrame.profileWidth}} 和 {{ui:pictureFrame.profileHeight}} 是框條的尺寸，{{ui:pictureFrame.relief}} 是其形狀的深度，{{ui:pictureFrame.edgeBreak}} 讓兩條可見的稜邊不再鋒利。
- {{ui:pictureFrame.edge}}：{{ui:pictureFrame.edge.plain}}、{{ui:pictureFrame.edge.waves}}、{{ui:pictureFrame.edge.scallops}}、{{ui:pictureFrame.edge.pearls}} 或 {{ui:pictureFrame.edge.zigzag}}，並可設定 {{ui:pictureFrame.edgeAmplitude}} 和 {{ui:pictureFrame.edgePitch}}。花邊的間距會自動調整，使它繞相框一圈均勻閉合。
- {{ui:pictureFrame.hangers}}：選 {{ui:pictureFrame.hangers.center}} 或 {{ui:pictureFrame.hangers.two}}，會在上邊框背面開鑰匙孔形槽。在牆上釘一顆釘頭不超過 8 mm 的釘子或螺絲，把釘頭穿過圓孔，再讓相框向下滑。槽口朝向列印平台，所以相框仍然不需支撐即可列印。
- {{ui:pictureFrame.turnButtons}}：選 {{ui:pictureFrame.turnButtons.one}} 或 {{ui:pictureFrame.turnButtons.two}}，背面會有固定背板的小旋轉扣，背板不必再黏。旋轉扣與邊框在原位一起列印，各自躺在止口旁的凹槽裡。放入玻璃、照片和背板後，把每個旋轉扣轉四分之一圈，讓它壓在背板上；要取出照片時再轉回去。

設定下方的一行說明玻璃、卡紙和背板最大能有多大、圖片能露出多少，以及裁口有多深。如果裁口需要的空間比框條多，框條會做得更高或更寬，這一行也會說明。

比列印平台大的相框：相框設定下方的 {{ui:pictureFrame.split}} 會以 {{ui:split.modeFit}} 開啟 {{ui:editor.tool.split}}，把相框切成能放上平台、以連接件拼接的塊。按鈕上方的一行會說明相框能否整塊放下，或會被切成幾塊。外緣平滑的相框是精確實體：支援圓角、倒角與開孔，並會隨 STEP 匯出。帶花紋外緣的相框會維持為網格，仍可群組、切割並匯出為 STL 或 3MF。

頂邊中間只有一個掛孔時，只要列印平台還有空間，切口會稍微移到鎖孔槽旁邊，這樣兩塊都能得到連接件，鎖孔槽也保持完整。

## 透光浮雕

{{ui:shape.lithophane}} 把照片變成一塊薄板，板的厚度隨畫面的明暗變化：對著光看，照片就會浮現。它在資料庫的 {{ui:library.section.decorative}} 中。它依列印時的方向直立著，在你選擇自己的照片之前，顯示的是一張範例圖片。

- **{{ui:lithophane.photoCard}}：** {{ui:lithophane.load}} 可開啟 JPG、PNG 或 WebP 檔案；也可以把檔案拖到圖片上。這張圖片顯示列印成品亮燈時的樣子，由厚度計算得出，因此在列印之前就能判斷效果。它下方是 {{ui:lithophane.turn}}、{{ui:lithophane.mirror}} 和 {{ui:lithophane.invert}}，接著是 {{ui:lithophane.zoom}}、{{ui:lithophane.brightness}}、{{ui:lithophane.contrast}} 和 {{ui:lithophane.sharpness}}。照片被裁切時，拖曳圖片即可選擇顯示哪個部分。照片以灰階儲存在設計裡，長邊最多 1024 個點，所以之後仍可更改一切。
- **{{ui:lithophane.form}}：** {{ui:lithophane.form.flat}} 適合放在底座上、窗邊或相框裡。{{ui:lithophane.form.curved}} 能自己立住，{{ui:lithophane.angle}} 決定它彎過多少。{{ui:lithophane.form.lamp}} 繞成完整的一圈，{{ui:lithophane.form.lantern}} 有四個面，轉角是圓的。燈會重複顯示照片，次數由 {{ui:lithophane.count}} 設定。{{ui:lithophane.seam}} 把照片隔開；為 0 時，照片之間會柔和銜接。{{ui:lithophane.taper}} 讓燈的頂部更窄或更寬。
- **{{ui:lithophane.format}}：** 只要照片完整顯示，寬度和高度就會互相連動。清單裡有常見的照片尺寸，可裝進同一尺寸的 {{ui:shape.pictureFrame}}。比例不同時，照片會被裁切：{{ui:lithophane.wholePhoto}} 讓照片重新完整顯示；照片卡片上的 {{ui:lithophane.fit.whole}} 則維持尺寸不變，改為加寬邊框。
- **{{ui:lithophane.thicknessSection}}：** {{ui:lithophane.thinnest}} 對應照片中的白色，{{ui:lithophane.thickest}} 對應黑色。選擇 {{ui:lithophane.tone.light}} 時，layerling 會選用合適的厚度，讓亮燈後的畫面看起來和照片一樣。{{ui:lithophane.translucency}} 表示你的線材能透過多少光：如果列印成品的中間調比預覽暗，就把它調低一點。
- **{{ui:lithophane.glow}}** 讓透光浮雕在 3D 檢視中也顯示亮燈時的樣子。關閉它就能看到浮雕的起伏。

{{ui:lithophane.addStand}}、{{ui:lithophane.addBase}} 和 {{ui:lithophane.addFrame}} 會在旁邊放上搭配的零件，可以直接列印。平面的透光浮雕會得到一個 {{ui:shape.lithophaneStand}}，插槽略微後傾；燈會得到一個底座，上面有卡住燈壁的凹槽，中間有放 LED 茶蠟燈的凹坑。在 {{ui:lithophaneStand.light}} 中可以改選 E27 或 E14 燈座；這時底座是空心的，後面留有電線出口，並且要倒過來列印。相框用旋轉扣固定浮雕板，不用玻璃和背板。

**列印：** 透光浮雕要直立列印，不要平放：只有這樣，明暗才會細膩，而不會變成一階一階的。使用白色線材、100 % 填充和不超過 0.12 mm 的層高，慢速列印，並加裙邊。燈裡只能用 LED 光源：蠟燭或發燙的燈泡會讓塑膠熔化。

照片的表面是由許多小三角形組成的網格；{{ui:lithophane.detail}} 決定它有多精細。你可以把它群組、切割，並匯出為 STL 或 3MF。底座和相框是精確實體，可用於邊緣工具和 STEP。

{{ui:prop.vaseLamp}} 也能把照片做進自身的壁裡，任何造型都可以；做法見 {{ui:shape.vase}} 一節。

## 模型房屋的建築部件

用於模型房屋或鐵道模型的門、窗、店面、老虎窗、煙囪、滴水獸和招牌：資料庫的 {{ui:library.section.architecture}} 下有它們，每種風格一個圖塊。圖塊會放入該風格的一個部件；接著在部件卡片的 {{ui:archPart.model}} 中可選擇 62 個部件中的任何一個，可用 {{ui:archPart.style}} 或在 {{ui:archPart.search}} 中輸入詞語來縮小範圍。部件由自身的設定產生，因此隨時都能修改：

![用於模型房屋的建築零件，可調拱形窗；卡片中有零件搜尋、樣式、零件清單與開孔按鈕。](shot:arch-part)

- {{ui:archPart.width}} 和 {{ui:archPart.height}} 會依該尺寸重新產生部件，拱和磚塊保持原有形狀。拖曳控制點只會拉伸它。
- {{ui:archPart.scale}}設定製作部件所用的鐵道模型比例：O、H0、TT、N，或用{{ui:archPart.scaleOwn}}輸入其他比例，例如 1:100。目錄以 O 比例（1:45）繪製；換成其他比例時，{{ui:archPart.width}}、{{ui:archPart.height}}和{{ui:archPart.relief}}會一起變小或變大，下一個從資料庫取出的部件也從同一比例開始。開啟{{ui:inspector.keepProportions}}後，修改{{ui:archPart.width}}會帶著{{ui:archPart.height}}和{{ui:archPart.relief}}一起變化，反過來也一樣；在輸入框中按 [[Shift]]+[[Enter]] 則只對這一次修改有同樣的作用。
- 下方各列顯示這個部件具備的選項：{{ui:archPart.relief}}、它的分格（窗櫺、鑲板、木板）、{{ui:archPart.arch}}、老虎窗的 {{ui:archPart.roofAngle}}、招牌的 {{ui:archPart.text}}、用於發煙器的 {{ui:archPart.hollow}} 和 {{ui:archPart.smokeDia}}，以及從背面裝入透明膠片的 {{ui:archPart.openPanes}}。
- {{ui:archPart.bevel}}：窗台和簷口底部是斜的，因此部件不需支撐即可列印。
- {{ui:archPart.barWidth}}（有窗櫺的窗和門）：窗櫺有多寬。不單獨設定時，它隨尺寸變化，小窗戶上會變細。0.4 mm 噴嘴設為 0.8 到 1 mm，即使 12 × 8 mm 的窗戶也能列印出來。縮小窗戶請用 {{ui:archPart.width}} 和 {{ui:archPart.height}}：拖動邊框會把窗櫺一起拉伸。
- {{ui:archPart.textBothSides}}（懸掛招牌）：文字在招牌兩面，從街道兩個方向都能讀到。招牌仍然側放平躺列印，無需支撐。

圖塊角上的數字表示該風格有多少個部件；把指標停在圖塊上，可以看到它和全部 62 個的總數。

對於帶壁龕的磚牆，例如鐵道模型上的擋土牆，{{ui:archPart.cat.klinker_stadthaus}} 裡有兩個不帶窗的構件：

- **Brick Arch (Rowlock)**：由側立磚砌成的拱，在 **Brick Rings** 中可設一到三圈。{{ui:archPart.width}} 是壁龕的寬度，{{ui:archPart.height}} 是開口從拱所落的上角往上升多高，磚圈繞在它外面。高度為寬度一半時是半圓拱，更低時是扁平的弧形拱，更高時是尖拱。{{ui:archPart.addCutout}} 會把壁龕的拱形頂部作為孔放到它應在的位置，深度為 {{ui:archPart.wall}}：與牆群組後，壁龕就有了圓頂。
- **Brick Capping Course**：牆頂的壓頂，用 [[C]] 放到牆上。**Length** 沿著牆走，{{ui:archPart.height}} 是牆的厚度，{{ui:archPart.relief}} 是一皮磚的高度。**Brick Courses** 決定有幾皮：每皮錯開半塊磚，最上面一皮是側立磚。

新部件背面朝下躺著，也就是黏貼的那一面：這樣列印效果也最好。把它移到牆上方，它就會直立落在牆上，就像每個新形狀都會落在指標下方的面上一樣；已有的部件可以用 [[C]] 移過去。老虎窗同樣會落在斜屋頂上。掛式招牌和煙囪在 {{ui:archPart.pose}} 中還提供 {{ui:archPart.posePrint}}。

先放好部件，再為牆產生表面紋理：磚、石、木板和木構架會在牆上每個部件周圍整齊地結束，留出 {{ui:archPart.clearance}}，部件坐在平滑的底面上。{{ui:archPart.smoothTexture}} 可為單一部件關閉此功能。之後若移動了部件，請重新產生紋理。

{{ui:archPart.addCutout}} 會把部件背後所需的開口當作孔直接放到它應在的位置：玻璃後方放燈的開口、老虎窗下方的開口、空心煙囪穿過屋頂的煙道。{{ui:archPart.wall}} 決定它有多深。將它與牆或屋頂組成群組，它就會穿透過去。

{{ui:inspector.separateParts}} 會把建築部件依顏色拆成各自的實體：框、門扇、鑲板、玻璃、招牌與文字。每一塊都留在原位，並保持其所代表部分的顏色，因此你可以重新上色、給它獨立的紋理、為門加上鉸鏈，或用另一種線材列印玻璃與文字。各塊在原本相連處仍然重疊，所以合在一起仍是原部件。拆開後的部件會失去其設定：請先設定尺寸。

### 逐步操作：有窗戶的磚牆

1. 放入一個 {{ui:shape.box}} 當作牆，例如設為 100 × 4 × 70 mm。
2. 在資料庫中開啟 {{ui:library.section.architecture}}，把一扇窗拖到牆的正面。它會直立在牆上，背面貼著牆。
3. 如果需要，可在窗戶的卡片中從 {{ui:archPart.model}} 選擇另一個部件，並設定 {{ui:archPart.width}} 和 {{ui:archPart.height}}。
4. 若要在房屋裡裝燈，把 {{ui:archPart.wall}} 設為牆的厚度（這裡是 4 mm），然後點擊 {{ui:archPart.addCutout}}。選取牆和開孔，點擊 {{ui:editor.tool.group}}（[[Ctrl]]+[[G]]）：現在牆上就有了玻璃後方的開口。
5. 選取牆，開啟 {{ui:inspector.surfaceTexture}}，選擇 {{ui:surfaceTexture.bricks}}。磚塊會在窗戶周圍停止，窗戶保留一塊平滑的底面以便黏貼。
6. 讓窗戶背面朝下列印，就像新部件躺著的樣子，然後把它黏到底面上。也可以讓牆背面朝下，把窗戶和牆一起列印：傾斜的窗台不需支撐。

### 房屋屋頂

{{ui:shape.houseRoof}}是給模型房屋用的現成屋頂，位於{{ui:library.section.architecture}}。它以平整的底面著地，列印時不需要支撐，放到牆上即可。{{ui:houseRoof.type}}可選{{ui:houseRoof.type.gable}}、{{ui:houseRoof.type.hip}}（方形房屋上就是金字塔形）、{{ui:houseRoof.type.halfHip}}、下部較陡的{{ui:houseRoof.type.gambrel}}和{{ui:houseRoof.type.mansard}}，以及{{ui:houseRoof.type.shed}}。

![六種屋頂類型並排放置。](shot:house-roofs)

在{{ui:houseRoof.length}}和{{ui:houseRoof.width}}中輸入從牆外側量得的房屋尺寸：{{ui:houseRoof.overhang}}會加在四周，{{ui:houseRoof.pitch}}決定高度。也可以用控制點改變大小，坡度會跟著變。

屋頂是實心的。要在裡面裝燈，請使用{{ui:editor.tool.hollow}}並打開底面。{{ui:inspector.surfaceTexture}}中的{{ui:surfaceTexture.roof}}可以鋪上木瓦或瓦片，老虎窗和煙囪可以放在斜面上。

### 窗框

{{ui:shape.windowFrame}} 是帶有同樣大小開口的平板窗框，尺寸精確到公釐：N 比例的辦公室窗、一排廠房窗、帶窗櫺的窗。它在 {{ui:library.section.architecture}} 下。{{ui:prop.width}} 和 {{ui:windowFrame.windowHeight}} 是窗的外形尺寸，{{ui:windowFrame.depth}} 是厚度。它像列印時那樣背面朝下平躺。

- {{ui:windowFrame.columns}} 和 {{ui:windowFrame.rows}}：3 和 1 是並排三個開口，1 和 3 是上下三個開口，2 和 3 是六格玻璃的窗。
- {{ui:windowFrame.border}} 是開口四周的寬度，{{ui:windowFrame.divider}} 是開口之間窗櫺的寬度。

開口平分剩下的空間，大小全都一樣。{{ui:windowFrame.divider}} 下方的一行列出每個開口的淨尺寸。數字放不下時，它會說明能放幾個，窗框在放得下之前保持封閉。邊框或窗櫺細於 0.4 mm（常見噴嘴的一條線）時也會提醒。之後用輸入或控制點改變尺寸時，邊框和窗櫺的寬度保持不變。

例：18 × 8 mm，並排 3 個開口，邊框 1 mm，窗櫺 0.8 mm，得到 4.8 × 6 mm 的開口。

### 附護籠爬梯

{{ui:shape.cagedLadder}} 是用於模型筒倉、儲槽和工業建築的附護籠固定爬梯，依公釐尺寸產生。它在 {{ui:library.section.architecture}} 下。它直立放置，牆在其後，產生為一個連成一體的實體。{{ui:cagedLadder.height}} 是爬梯的高度：爬梯越高，踏棍越多；如果把 {{ui:cagedLadder.cageEnd}} 也調高，護籠的護圈也會增多。{{ui:cagedLadder.cage}} 開啟或關閉護籠；護圈位於兩端並在其間平均分布。

{{ui:cagedLadder.firstRung}} 下方的一行列出淨寬、踏棍和護圈的數量以及離牆深度，並在有部件放不下或細於 0.4 mm 時發出警告。

範例：高 45 mm、寬 4.8 mm、梯柱和踏棍 0.65 mm，從 3 mm 起每 3 mm 一根踏棍，得到 14 根踏棍和 3.5 mm 淨寬；15 至 42 mm 的護籠、護圈間距不超過 9 mm 時，護圈位於 15、24、33 和 42 mm。

### 入口階梯

{{ui:shape.entryStairs}}是放在模型建築抬高的門前、帶平台的一段短階梯,依公釐尺寸產生。在{{ui:library.section.architecture}}中可以找到。它背靠牆站立,產生一個連成一體的實體,可以單獨列印後黏在門前。{{ui:entryStairs.rise}}是平台也就是門檻的高度:{{ui:entryStairs.risers}}越多,每階越低、階梯越長,平台高度不變。

{{ui:entryStairs.style}}可選實心混凝土(封閉踏階)或鏤空木製(兩根梯樑之間的木板)。{{ui:entryStairs.railing}}依上樓方向在左側、右側或兩側加立柱和扶手,每階一根立柱。{{ui:entryStairs.landing}}下面的一行顯示每階高度、總寬度以及階梯離牆伸出多遠。

範例(N 比例):到門檻 3.6 mm 分 3 階、淨寬 6.5 mm、踏面 1.3 mm、平台 4 mm,得到三階 1.2 mm、離牆 6.6 mm;改成 4 階時平台仍在 3.6 mm。

### 格柵平台

{{ui:shape.gratingPlatform}} 是用於模型工業建築的平台或走道，台面是鋼製格柵，四周有扶手。它和附護籠爬梯、入口階梯很搭配。它在 {{ui:library.section.architecture}} 下。它像列印時那樣平躺，產生一個連成一體的實體。{{ui:gratingPlatform.length}}、{{ui:gratingPlatform.width}}、{{ui:gratingPlatform.thickness}} 和 {{ui:gratingPlatform.frame}} 決定台面；格柵會自動填滿邊框內的區域。

![三個鐵道模型零件：附護籠爬梯、入口階梯和帶扶手的格柵平台。](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} 可選板上浮雕（主條立在 {{ui:gratingPlatform.reliefDepth}} 深的實心底板上，適合很小的比例）或鏤空（條與條之間是真正的開口，全部與邊框相連）。在兩者之間切換時，外輪廓、頂面和扶手保持不變。主條平均分布，所以每個間隙至少為 {{ui:gratingPlatform.gap}}；{{ui:gratingPlatform.barsAlong}} 將圖案旋轉 90°。{{ui:gratingPlatform.minimum}} 下面的一行顯示主條數量、實際間隙和橫條間距，並在鏤空格柵的條或間隙、或者扶手比列印下限還細時發出提醒。

每條邊都有自己的扶手開關。{{ui:gratingPlatform.postSpacing}} 是立柱之間的最大距離；{{ui:gratingPlatform.midrail}} 和 {{ui:gratingPlatform.toePlate}} 加上一根半高處的橫桿和一塊底部的擋板。{{ui:gratingPlatform.opening}} 在一條邊的扶手上留出缺口，供爬梯或階梯使用，缺口兩側各有一根立柱；{{ui:gratingPlatform.openingOffset}} 在前側和後側邊上從左端算起，在左側和右側邊上從後端算起。

範例（N 比例）：12 × 8 mm，邊框 0.8 mm，四條邊都有扶手，左側邊上離角 2 mm 處有一個 4 mm 的開口，正好在短邊中間。0.3 mm 的主條、間隙至少 0.5 mm，得到 7 根主條、間隙 0.54 mm；橫條間距最多 1.5 mm，得到 6 根、間距 1.49 mm。

### 格構塔架

{{ui:shape.latticeTower}} 提供模型場景用的天線塔部件。它在 {{ui:library.section.architecture}} 下。在 {{ui:latticeTower.part}} 中選擇 {{ui:latticeTower.section}}、附天線管套管的 {{ui:latticeTower.top}}、{{ui:latticeTower.basePlate}} 或 {{ui:latticeTower.topPlate}}。真實塔架的塔腿通常相距 30 公分：按 1:10 的比例，就是把 {{ui:latticeTower.face}} 設為 30 公釐。

![建構板上由底座板、塔節與塔頂組裝成的天線桅桿與單一零件並排擺放，右側是格構塔架的設定。](shot:lattice-tower)

{{ui:latticeTower.plan}}、{{ui:latticeTower.face}}、{{ui:latticeTower.leg}} 和插銷都相同的部件可以互相疊裝。一個部件塔腿上的插銷插進下一個部件底部的孔裡。列印一塊底板、任意數量的標準節和一個頂節，然後組裝起來。把 {{ui:latticeTower.pin}} 設為 0 則沒有插銷和孔。

用於鐵道模型時，先選擇 {{ui:archPart.scale}}：塔架的所有尺寸都隨之變化，只有 {{ui:latticeTower.play}} 和 {{ui:latticeTower.bolt}} 保持不變。然後把想要的尺寸寫成實際尺寸除以比例，例如 N 比例輸入 `50ft/160`。小比例下桿件會細得無法列印，因此 {{ui:latticeTower.minRod}} 會變為 0.8 公釐。塔架會比實物略粗，塔腿裡也沒有放插銷的空間。

{{ui:latticeTower.bracing}} 決定塔腿如何連接。節間均勻分布，每個都不高於 {{ui:latticeTower.bay}}。{{ui:latticeTower.end}} 設得大，塔腿兩端就露出來，例如用來埋進基礎。

要在設計中把部件組合起來，請按中心對齊，再把每個部件抬高，直到它的底部立在下面塔腿的頂端。這時插銷正好在孔裡。

要讓塔架向上逐漸變窄，請在標準節或頂節中把 {{ui:latticeTower.faceTop}} 設得比 {{ui:latticeTower.face}} 小。上面的下一個部件再把這個值用作 {{ui:latticeTower.face}}。三條腿時，這些部件的中心並不上下對齊，所以請用 {{ui:mate.mode.point}} 把它們組合起來。

{{ui:latticeTower.part}} 中的 {{ui:latticeTower.wallBracket}} 把塔架固定在牆上。兩個圓環套住兩條塔腿，兩顆螺絲把板條固定在牆上。{{ui:latticeTower.reach}} 量到塔腿的中心。它平放列印。它裝在兩節標準節相接的地方：先從上方把圓環套到塔腿上，再裝上下一節。兩節的 {{ui:latticeTower.end}} 加起來必須大於 {{ui:latticeTower.bracketHeight}}。如果塔架向上變窄，請把支架的 {{ui:latticeTower.face}} 設為塔架在該連接處的值；如果圓環太緊，請增大 {{ui:latticeTower.play}}。

## 管夾

{{ui:shape.pipeClamp}}包住管子或圓桿，用螺絲與螺帽鎖緊，位於{{ui:library.section.connections}}中。它依列印方向平放，管軸垂直，螺絲水平。

![單片式管夾，其中一個固定耳上帶有螺帽槽。](shot:pipe-clamp)

- {{ui:pipeClamp.parts}}在{{ui:pipeClamp.onePiece}}與{{ui:pipeClamp.twoHalves}}（兩個相對的開口縫與兩顆螺絲）之間切換。{{ui:pipeClamp.strap}}會產生帶兩個平面牆面耳片、通孔和可選沉頭的半環（無螺帽槽，僅支援單管）。開啟{{ui:pipeClamp.singleEar}}可產生僅一側帶耳片的單孔管夾。開啟{{ui:pipeClamp.slots}}（僅限單根管子）後，會在孔內沿整個寬度切出窄槽，這樣把圓環套到大管子上時它會彎曲而不是受力；{{ui:pipeClamp.slotWidth}}、{{ui:pipeClamp.slotPitch}}和{{ui:pipeClamp.slotDepth}}可調整，外側壁始終至少保留 1.2 mm。 {{ui:pipeClamp.pClip}} 會生成幾乎完整環繞纜線或管子的薄帶，兩端在同一側疊放為圓角耳板並留出 {{ui:pipeClamp.gap}}，一顆牆面螺絲穿過兩片耳板固定到牆面（僅單管，無沉孔與螺母槽）。
- {{ui:pipeClamp.spacer}}（僅用於{{ui:pipeClamp.strap}}）會新增一塊放在管夾與牆面之間的獨立墊板，使管子離開牆面，距離為{{ui:pipeClamp.spacerThickness}}。它的外形和螺絲孔與管夾相同，並排放在管夾旁邊，可直接列印。請選用相應加長的螺絲。
- {{ui:pipeClamp.diameter}}、{{ui:pipeClamp.play}}與{{ui:pipeClamp.wall}}決定圓環尺寸，{{ui:pipeClamp.widthAlongPipe}}為高度。
- {{ui:pipeClamp.gap}}是鎖緊用的開口縫，{{ui:pipeClamp.screwSize}}依 M3 到 M8 設定通孔、沉頭孔與六角螺帽槽。
- {{ui:pipeClamp.earLength}}可將固定耳從環外側加長，為墊圈留出空間（不適用於{{ui:pipeClamp.pClip}}）。螺孔始終置中，且耳長不會短於螺絲與沉槽所需的最小值。
- {{ui:pipeClamp.sinkHead}}與{{ui:pipeClamp.nutPocket}}可分別關閉，讓該側成為光孔。
- {{ui:pipeClamp.diameter2}} 大於 0 時，會在第一個環旁邊加一個直徑自訂的第二個環，用來並排夾住兩根管：一體式時每個環在自己的一端有各自的縫隙和螺絲，兩半式時一條縫隙穿過兩個環，兩端各有一顆螺絲。{{ui:pipeClamp.screwRows}} 在較寬的管夾上並排放置多顆螺絲，寬度隨之增大。

{{ui:pipeClamp.parts}}下方的提示會列出應購買的螺絲（ISO 4762）與螺帽規格；牆面管夾或 P型管夾則列出所需的牆面螺絲。{{ui:pipeClamp.widthAlongPipe}}會停在能容納螺絲頭或螺帽槽的最小寬度（標示於欄位下方），以確保實體保持封閉。

## 鑰匙孔掛孔

{{ui:shape.keyhole}} 就是相框上的鑰匙孔掛槽，做成了一個獨立的孔，這樣任何零件都能掛在牆上的釘子或螺絲上。它在 {{ui:library.section.holes}} 下。它的開口朝下：把它放在平躺於列印平台上的零件背面，底面貼著平台。螺絲頭穿過圓孔，然後零件向下滑，直到螺絲頭掛在掛邊後面。

- {{ui:prop.keyholeHead}} 是放螺絲頭的圓孔；掛邊後面的空腔一樣寬。{{ui:prop.keyholeLength}} 是整個鑰匙孔，從圓孔一端到槽的另一端。
- {{ui:prop.keyholeShank}} 是放螺絲桿的窄槽，{{ui:prop.keyholeLip}} 是螺絲頭掛住的邊，{{ui:prop.keyholeDepth}} 是凹槽的深度。上方至少留 1.5 mm 的材料。

從上往下看，槽指向遠離你的方向：把形狀轉到讓槽指向零件掛起來時的上方。空腔的平頂是一段很短的橋接，不需要支撐就能列印。

![作為孔洞的鑰匙孔掛槽，屬性中顯示螺頭孔、槽長、螺桿槽與凸緣。](shot:keyhole)

## 積木

{{ui:library.section.bricks}} 裡有能扣在你已有積木凸點上的積木：薄板、磚、平滑板、底板、斜坡、圓磚、圓錐、轉角板、拱和帶孔磚。每個項目都是一個起點，在屬性中可以做出任意尺寸。零件依該系統沿用數十年的尺寸製作：凸點之間 8 mm，一塊薄板高 3.2 mm，一塊磚高三塊薄板。只產生簡單的零件，凸點上沒有文字，也沒有廠商名稱。

![帶凸點底板上的 2 × 4 積木塊及其設定：類型、常用尺寸、以凸點數計的長與寬、以板數計的高度。](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} 齒輪和車輪套在你自己的十字軸上轉動,軸穿過它們的十字孔;齒輪每顆凸點大小有 8 個齒,所以兩個齒輪的軸距等於它們大小之和的一半時,就能互相嚙合:兩個 3 顆凸點的齒輪,軸距為 3 顆凸點。齒輪和車輪平放列印。在齒輪上,{{ui:prop.boreRotation}} 可以以度為單位旋轉十字孔而不移動齒的位置,旁邊的按鈕可一鍵設定半齒偏移。

{{ui:library.section.bricksAdapter}}：三種讓自己的形狀與積木相配的部件。{{ui:brick.type.studHoles}}和{{ui:brick.type.undersideHole}}用於切除：與形狀的平整底面放在同一高度，然後一起組成群組。{{ui:brick.type.studHoles}}為每個凸點切一個孔，適合任何平整底面，也適合斜壁之間。{{ui:brick.type.undersideHole}}一次切出薄板的整個空腔，並保留其中的管；深度由{{ui:brick.plates}}決定。{{ui:brick.type.looseStuds}}用於平整的頂面：放上去，一起組成群組，積木就能扣在那裡。{{ui:brick.play}}對三者都有效。

{{ui:brick.type.axleHole}}：在四個凸點交會處，軸可以垂直穿過薄板。{{ui:brick.type.gutter}}沒有凸點，而是有一道縱向的槽；{{ui:brick.type.steps}}向後逐排升高。{{ui:brick.type.figure}}是一個整體的小人，站在兩顆凸點上。{{ui:brick.plates}}決定它是孩子還是大人，鼻子指向前方。{{ui:brick.type.movingFigure}}是同一個小人，分成四個零件：依擺放的樣子列印，再把頭和手臂壓入，直到卡住，頭就能轉動，手臂也能擺動。{{ui:brick.play}}讓關節更鬆或更緊。比正常尺寸大的小人偶，頭上的孔會自動稍寬一些，頭更容易裝上。
適用於你已有的積木的凸點。

- {{ui:brick.type}} 改變零件的種類。薄板、磚、平滑板和底板都是 {{ui:brick.type.block}}，只在高度、凸點和底面上不同。
- {{ui:brick.commonSize}} 立即選擇常用尺寸。{{ui:brick.length}} 和 {{ui:brick.width}} 數凸點，{{ui:brick.plates}} 數薄板：1 是薄板，3 是磚。下面一行給出以 mm 為單位的尺寸，斜坡還給出其角度。
- {{ui:brick.studs}}：{{ui:brick.studs.none}} 得到平滑板，{{ui:brick.studs.center}} 得到錯位板。{{ui:brick.hollow}} 產生抓住下方凸點的圓管；關閉後底面是實心的，和底板一樣。
- {{ui:brick.scale}}：{{ui:brick.scale.large}} 把一切放大一倍，{{ui:brick.scale.mini}} 縮小一半。{{ui:brick.scale.free}}：{{ui:brick.pitchHint}}
- {{ui:brick.play}} 讓配合適應你的印表機：先列印一塊 2 × 2 的磚，在你已有的積木上試一試。太緊就增加 0.05，太鬆就減小。{{ui:brick.playForAll}}：{{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}：{{ui:brick.playUnderHint}}數值在 {{ui:brick.playTubes}} / {{ui:brick.playPins}} 中設定。
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} 數值為 0 時，標準尺寸下孔寬 4.8 mm；它不隨 {{ui:brick.play}} 變化。開啟 {{ui:brick.playUnderOwn}} 即可看到此項。
- {{ui:brick.wall}}：{{ui:brick.wallHint}}標準尺寸下通常為 1.2 mm，從 1.5 mm 起壁面會接觸到下方的凸點。先拿一塊積木試試：壁越厚，積木越難拔開。{{ui:brick.playForAll}} 也會一併傳遞壁厚。
- {{ui:workspace.fitTestMake}}：{{ui:brick.fitTestHint}}

外框跟隨設定。除自由尺寸外，拖曳外框或輸入尺寸會取最接近的整顆凸點和整層薄板，因此零件永遠不會被拉伸，依然適配其他積木。列印時凸點朝上，無需支撐。

## 箭頭

{{ui:shape.arrow}}是一個扁平的箭頭，用來指示方向，例如旋鈕往哪邊轉。把它放在面上，像其他形狀一樣做成凸起或凹陷即可。

![一個直線箭頭和一個弧形箭頭。弧形箭頭為選取狀態，右側是它的設定。](shot:arrow-shape)

- 直線箭頭沿長度方向指示，{{ui:prop.arrowHeadWidth}}是它的寬度。弧形箭頭沿圓周順時針走向：{{ui:prop.diameter}}是箭頭尖端部分的外緣，{{ui:prop.arrowAngle}}決定它繞多遠。
- {{ui:prop.arrowShaft}}和{{ui:prop.arrowHead}}決定外形，{{ui:prop.arrowDouble}}增加第二個箭頭，{{ui:prop.arrowReverse}}反轉弧形箭頭的方向。

## 蛋形

{{ui:library.section.basic}}中的{{ui:shape.egg}}一開始是實心的蛋。在{{ui:prop.eggParts}}中可以改選兩個空心的半邊，例如復活節時在裡面藏糖果，也可以選鋸齒狀的裂紋。

- {{ui:prop.width}}和{{ui:prop.height}}始終是合上的蛋的尺寸；兩個部分並排放置會占更多地方。{{ui:prop.eggWidest}}設定蛋在離底部多高處最寬。{{ui:prop.eggBase}}讓它站得穩；沒有平底時，整體的蛋幾乎碰不到列印平台。{{ui:prop.eggHole}}是穿過頂端的繩孔，整體的蛋會一直貫通到底部。
- 兩半在最寬處分開。{{ui:eggParts.screw}}：由螺紋把兩半固定在一起（{{ui:prop.pitch}}決定螺紋有多粗）。{{ui:eggParts.slip}}：靠摩擦固定。{{ui:eggParts.click}}：凸稜卡入槽中。這樣的蛋至少寬 20 mm、高 30 mm；更小的會放大到這個尺寸。
- {{ui:eggParts.hinge}}：蛋可以像盒子一樣開合。按擺放的樣子列印兩半，合在一起，再將一段 1.75 mm 線材穿過鉸鏈作為銷軸；所需長度顯示在{{ui:prop.eggParts}}下方。前面有一道凸稜會卡住（鬆緊由{{ui:prop.eggBead}}設定），用它上方的小凸片即可打開。這裡頸部的長度是固定的。
- {{ui:prop.eggNeck}}是下半部伸入上半部的深度；頸部越長，固定越好。{{ui:prop.bearingClearance}}是兩者之間每側的空隙：太緊就加大，太鬆就減小。對於新建的蛋，用配合測試量出印表機的間隙後（見「列印」一章），它就從該值開始，否則從 0.2 mm 開始。插接的兩半只靠摩擦固定，因此從該值的一半開始。卡扣的鬆緊由{{ui:prop.eggBead}}決定，而不是間隙：扣不上就減小，太容易鬆開就加大。
- {{ui:eggParts.crack}}：一條槽沿鋸齒線繞蛋一周，由{{ui:prop.eggCrackWidth}}和{{ui:prop.eggCrackDepth}}設定。{{ui:eggParts.broken}}：兩片空心的蛋殼，鋸齒狀邊緣彼此吻合，但沒有固定它們的連接。在這兩種情況下，{{ui:prop.eggTeeth}}、{{ui:prop.eggToothHeight}}和{{ui:prop.eggCrackAt}}都決定裂紋的形狀。
- 蛋會依其尺寸所需的邊數繪製。關閉 {{ui:prop.sidesFollowSize}} 後，你可以自行設定 {{ui:prop.sides}}，範圍為 32 到 512，每次增減 4；此值同時用於環繞方向與由下到上的方向。互相插接的兩半不會比其尺寸所需的更粗糙，以保留兩者之間的間隙。精確實體始終是圓的。

兩半或兩片蛋殼並排放置，可直接列印；{{ui:inspector.separateParts}}會把它們變成兩個物件。它們本來就是空心的，厚度由{{ui:prop.bentTubeWall}}設定。無論哪種形式，蛋都是精確實體，STEP 匯出也會照此寫出。整體的蛋可用{{ui:editor.tool.hollow}}做成空心；如果帶有裂紋且壁{{ui:shell.direction.inward}}生長，它會隨之變成三角網格。 {{ui:prop.eggPointedCeiling}} 預設開啟，讓內部收尖，圓形兩端不需支撐即可列印；關閉後則為與外部相同的圓形空腔。又矮又寬的蛋容不下這麼陡的頂，仍可能需要支撐，較早版本的蛋也一樣。

![前面是由兩半旋合而成的蛋，後面是帶鋸齒狀裂紋的整體蛋，旁邊的設定中有寬度、高度、部分與最寬處。](shot:egg)

在空心兩半與破殼蛋形上，開啟 {{ui:shell.openWall}} 會在兩部分上切出貫通的沃羅諾伊鏤空單元，同時保留接縫環、接口、鉸鏈節、開啟撥片、平底與穿繩孔為實體。{{ui:shell.openWallCell}}、{{ui:shell.openWallWeb}} 與 {{ui:shell.openWallShuffle}} 用於調整圖案；{{ui:shell.openWallSupportFree}} 預設開啟，會在列印方向上將每個單元頂部收尖以實現免支撐列印。開啟 {{ui:shell.openWall}} 時會自動關閉 {{ui:prop.eggPointedCeiling}}，讓壁厚一直到兩端都保持均勻（隨時可手動重新開啟；開啟後靠近兩端的內壁也不需支撐即可列印）。

![帶鉸鏈與沃羅諾伊鏤空壁的蛋形，兩半並排擺放隨時可列印，右側顯示鏤空壁設定。](shot:egg-open-wall)

## 型材條

{{ui:library.section.basic}}中的{{ui:shape.profileBar}}是一根直條，截面為結構型材，適合做框架、導軌和加強件。{{ui:prop.profileBarType}}用來選擇截面：{{ui:profileBar.i}}、{{ui:profileBar.t}}、{{ui:profileBar.u}}、{{ui:profileBar.c}}、{{ui:profileBar.z}}、{{ui:profileBar.l}}、{{ui:profileBar.omega}}、{{ui:profileBar.slotted}}或{{ui:profileBar.insert}}。

- {{ui:prop.width}}和{{ui:prop.height}}是截面的外部尺寸，{{ui:prop.length}}是條的長度。{{ui:prop.profileBarWeb}}是豎立部分的厚度，{{ui:prop.profileBarFlange}}是與它相交的橫板的厚度，{{ui:prop.profileBarRadius}}把兩者之間的角變圓。寬度與高度相等的工字型材就是 H 型。在 U 型中，腹板是底，翼緣是兩側。
- {{ui:profileBar.c}}：與{{ui:profileBar.u}}相似，但兩側末端帶有向內折回的短捲邊，常用於金屬建築。{{ui:prop.profileBarLipLength}}是捲邊向內伸出的長度，從外側量起；捲邊與兩側一樣厚（{{ui:prop.profileBarFlange}}）。它以捲邊著地，因此列印時只有頂部需要橋接。
- {{ui:profileBar.omega}}：{{ui:prop.profileBarSize}}提供 35 mm 的 DIN 導軌，高 7.5 或 15 mm。它以兩側翼緣著地，{{ui:prop.profileBarHat}}是凸起部分的外側尺寸。{{ui:prop.profileBarFlange}}請保持接近原尺寸，卡扣才能裝上；如果導軌需要承重，請加大{{ui:prop.profileBarWeb}}：塑膠比鋼更容易彎曲。
- {{ui:profileBar.slotted}}：{{ui:prop.profileBarSize}}提供 20、30 和 40 mm，每一面都有一條槽。{{ui:prop.profileBarSlot}}、{{ui:prop.profileBarLip}}和{{ui:prop.profileBarBore}}都可以修改。各廠家的槽並不相同，請先量好你的螺母。20 × 40 mm 的每個長邊有兩條槽，每個短邊有一條槽。
- {{ui:profileBar.insert}}：從端頭滑入{{ui:profileBar.slotted}}的槽中，並與外表面齊平地封住它。{{ui:prop.profileBarSize}}指明它適合哪種型材，{{ui:prop.snapFitClearance}}是每側的間隙。它以寬的一面平放，因此無需支撐即可列印。用於其他槽時，請修改寬度、高度和兩個厚度。
- {{ui:profileBar.slotted}}設定中的{{ui:prop.profileBarFill}}會在旁邊放置一根實心條，把槽一直填到底。它跟隨型材的尺寸和長度，{{ui:prop.profileBarFillPlay}}是每側的間隙。它從端部滑入，無需支撐即可列印。刪除型材後填條仍然保留，因此可以單獨列印；其他槽複製即可。
- {{ui:prop.profileBarSnap}}是從外側卡入槽中的蓋條：兩條腿在兩側勾住槽唇背面。{{ui:prop.profileBarSnapGrip}}是它們伸到每側槽唇背後的距離。從一端按到另一端；取出時，把小螺絲起子推入蓋條與槽唇之間並撬起。它蓋面朝下平放列印，無需支撐，可切成任意長度。
- 要讓條在另一個零件中滑動，請複製它，把副本變成孔，再與那個零件組成群組。{{ui:prop.profileBarClearance}}讓孔的截面在每一側變大；長度不變，所以請讓孔在零件兩端稍微伸出一點。

每種型材都是精確實體：可以為它的邊倒圓和倒角，STEP 匯出也會照樣寫出。

![並排的九種型材：I、T、U、C、Z、L、DIN 導軌、帶槽型材和槽蓋條。](shot:profile-bar)

![帶槽型材及其旁邊的兩種填條：實心填條和卡入的蓋條。](shot:profile-bar-fillers)

## 浪板

{{ui:library.section.architecture}} 中的 {{ui:shape.corrugatedSheet}} 用於模型房屋、廠房和棚屋的屋頂與牆面。{{ui:prop.corrugatedType}} 選擇截面：{{ui:corrugated.wave}}、{{ui:corrugated.trapezoid}}、{{ui:corrugated.rib}}、{{ui:corrugated.rPanel}}、{{ui:corrugated.agPanel}} 或 {{ui:corrugated.seam}}。

- {{ui:prop.width}} 和 {{ui:prop.height}} 是截面的外部尺寸，{{ui:prop.length}} 沿波紋方向。{{ui:prop.corrugatedThickness}} 是板材本身的厚度。
- {{ui:prop.corrugatedPitch}} 是從一個波峰到下一個波峰的距離。寬度內總是容納整數個波，因此板材會以最接近的合適波距產生；設定下方的一行會顯示該值。兩側邊緣都以平面結束：把兩塊板並排放置，圖案就會延續。
- {{ui:corrugated.rPanel}} 和 {{ui:corrugated.agPanel}} 是北美大多數金屬建築使用的兩種板材。兩者都以真實板材的比例開始：R 型板的波距是高度的 9.6 倍（12 比 1 1/4 英吋），Ag 型板是 12 倍（9 比 3/4 英吋）。讓板寬等於波距的整數倍，比例就完全準確。
- 小波紋可以平放列印。波紋較大的板請豎立在端面上，否則波峰需要支撐。

此板是精確實體：可以在上面開孔、為邊緣倒圓角，STEP 匯出也會以精確實體寫出。

![六種浪板並排：波浪形、梯形、帶肋、R 型板、Ag 型板和立邊咬合。](shot:corrugated-sheet)

## 寶石

{{ui:library.section.basic}} 中的 {{ui:shape.gemstone}} 可建立用於飾品與裝飾的寶石。{{ui:prop.gemCut}} 提供六種切工：{{ui:gem.cut.round}}、{{ui:gem.cut.emerald}}、{{ui:gem.cut.princess}}、{{ui:gem.cut.pear}}、{{ui:gem.cut.marquise}} 以及光滑的 {{ui:gem.cut.cabochon}}。

- {{ui:prop.gemTable}} 設定頂部檯面佔寬度的比例，{{ui:prop.gemGirdle}} 設定腰圍垂直厚度（公釐），{{ui:prop.gemCrown}} 設定完整尖底寶石中冠部高度的佔比。
- {{ui:prop.gemFlatBack}} 預設開啟，方便黏貼與無支撐列印；關閉後建立帶尖底亭部的完整寶石，列印時需加支撐或將檯面朝下放置。
- 若要製作貼合的鑲座，可複製寶石並略微放大，設為挖空後與底座群組。

每種切工皆為精確 CAD 實體，支援邊緣圓角與 STEP 匯出。

![六種切工並排。](shot:gemstone)

## 可塑圓柱體

{{ui:library.section.basic}}中的{{ui:shape.shapedCylinder}}是一種頂面和底面可以各自凸起或凹陷的圓柱體。從上方看，它也可以是橢圓形、D 形或豆形。

- {{ui:prop.shapedEdge}}是側壁的高度。用{{ui:prop.shapedTop}}和{{ui:prop.shapedBottom}}移動兩面的中心時，它保持不變。也可以拖曳中心上方的圓點。
- {{ui:prop.shapedBottomMode}}：{{ui:shapedBottomMode.own}}、{{ui:shapedBottomMode.follow}}（厚度均勻的碟形）或{{ui:shapedBottomMode.mirror}}（透鏡形）。
- {{ui:prop.shapedTopRim}}和{{ui:prop.shapedBottomRim}}讓邊緣變圓。{{ui:prop.shapedOpening}}把它變成圓環或套筒，{{ui:prop.shapedWall}}四周一致。
- {{ui:prop.shapedSide}}、{{ui:prop.shapedWidest}}和{{ui:prop.shapedFullness}}決定輪廓：100、50 和 0 就是一般的圓或橢圓。

它是精確實體：可以抽殼、用作孔並為邊緣倒圓角，STEP 匯出也會如實寫出。

![四個可塑圓柱體：圓頂、碟形、圓環和豆形。](shot:shaped-cylinder)

## 彈珠軌道

{{ui:library.section.systems}}中的{{ui:shape.marbleTrack}}是用來拼搭彈珠滑道的一段軌道。{{ui:marbleTrack.type}}可選{{ui:marbleTrack.straight}}或{{ui:marbleTrack.curve}}；超過 360° 的彎軌就是螺旋。列印幾段，再把它們拼起來。

- {{ui:marbleTrack.slope}}是軌道下降的程度，全程均勻：6 % 就是每 100 mm 下降 6 mm。下面一行顯示從一端到另一端的落差。螺旋會做得夠陡，讓彈珠能從上一圈下方通過。
- {{ui:marbleTrack.floor}}：{{ui:marbleTrack.round}}適合彈珠，{{ui:marbleTrack.flat}}適合小車。用於小車時，請在{{ui:marbleTrack.marble}}中輸入車的寬度。
- {{ui:marbleTrack.marble}}、{{ui:marbleTrack.play}}和{{ui:marbleTrack.wall}}決定截面。無論坡度多大，截面在兩端都是垂直的，因此這三個值相同的軌道都能互相拼接，不論直彎，也不論圓底平底。
- {{ui:marbleTrack.pinHole}}是每端的兩個孔。插入 1.75 mm 線材的短段，就能連接兩段軌道；設定下面一行會顯示孔有多深。如果你的印表機印出的小孔偏緊，請把孔稍微調大。
- {{ui:marbleTrack.solid}}會填滿軌道下方的空間，不需支撐即可列印。角度不超過 350° 時可以開啟；螺旋需要支撐。

變更設定時，較高的一端保持不動。請用設定來改變尺寸：拖曳控制點會拉伸軌道，兩端就無法再與其他軌道對接。

要在編輯器中拼搭滑道，請把下一段較高的一端對到上一段較低的一端，高度保持一致。它是精確實體：可以為邊緣倒圓角，STEP 匯出也會如實寫出。

![彈珠軌道：一段圓槽直軌、一段平底直軌、一段彎軌和一段螺旋。](shot:marble-track)

## 輪胎與輪圈

{{ui:library.section.mechanics}} 中的 {{ui:shape.tyre}} 和 {{ui:shape.rim}} 是彼此相配的兩個形狀，用於模型汽車、卡車和曳引機，也可以用來做你自己的小輪子。兩者都平放，車軸朝上，車輪的外側在上面。

![裝入輪圈的輪胎，旁邊是輪胎的設定。](shot:tyre-rim)

- **從範本開始：** {{ui:wheel.preset}} 提供七種現成的車輪：{{ui:wheel.preset.car}}、{{ui:wheel.preset.offRoad}}、{{ui:wheel.preset.tractor}}、{{ui:wheel.preset.truck}}、{{ui:wheel.preset.balloon}}、{{ui:wheel.preset.buggy}} 和 {{ui:wheel.preset.slick}}。範本會填好所有設定，同一個範本的輪胎和輪圈彼此相配。
- **依真實輪胎決定尺寸：** 把真實輪胎上標示的規格輸入 {{ui:wheel.designation}}，例如 205/55 R16、31x10.5 R15、335/80 R20、7.50-16 或 1300x530-533，再選擇模型的 {{ui:wheel.scale}}，從 1:5 到 1:160，也可以用自己的比例。公釐尺寸由這兩項算出。你也可以把這一欄留空，自己輸入 {{ui:wheel.diameter}}、{{ui:wheel.width}}、{{ui:wheel.rim}}、{{ui:wheel.rimWidth}} 和 {{ui:wheel.flange}}。胎紋、輪轂和其他細節也會隨尺寸放大或縮小。
- **輪胎和輪圈配成一組：** 在輪胎上點擊 {{ui:wheel.addRim}}，或在輪圈上點擊 {{ui:wheel.addTyre}}，就會依相同尺寸把另一件放到位。{{ui:wheel.play}} 是兩者之間的空隙（一開始是 0.15 mm）。兩者可以分開列印，也可以群組成一個零件。做成一個零件時，把間隙設得略小於零，讓兩者重疊。
- **截面：** {{ui:tyre.treadWidth}}、{{ui:tyre.crown}}、{{ui:tyre.shoulder}} 和 {{ui:tyre.sidewall}} 能讓輪胎從扁平的轎車胎變到圓鼓的氣球胎。{{ui:tyre.hollow}} 搭配 {{ui:tyre.wall}} 可做出適合軟質線材的空心輪胎。
- **胎面：** {{ui:tyre.tread}} 提供公路胎紋、條紋、光頭、全地形胎塊、泥地與軍用胎塊、V 形胎塊、曳引機抓地齒和顆粒。設定 {{ui:tyre.treadCount}}、{{ui:tyre.treadDepth}}、{{ui:tyre.groove}}、{{ui:tyre.treadRows}}、{{ui:tyre.treadAngle}} 和 {{ui:tyre.treadWrap}}。{{ui:tyre.treadFlip}} 會把胎紋調轉方向，用於車輛另一側的車輪。
- **胎壁：** {{ui:tyre.text}} 在外側胎壁加上你自己的凸起文字。{{ui:tyre.rings}} 和 {{ui:tyre.ribs}} 加上圓環和一圈短肋條。{{ui:tyre.innerSide}} 會把這三樣也加到內側胎壁。
- **輪圈：** {{ui:rim.style}} 可選輻條或圓盤。設定 {{ui:rim.spokes}}、{{ui:rim.spokeWidth}}、{{ui:rim.spokeTaper}}、{{ui:rim.spokeTwist}} 和 {{ui:rim.spokeSplit}}；做鐵圈時則設定 {{ui:rim.holes}}。{{ui:rim.dish}} 可做出深唇輪圈，{{ui:rim.ring}} 可做出鎖胎環或卡車輪圈的鎖環。
- **輪轂與車軸：** 設定 {{ui:rim.hub}}、{{ui:rim.bore}}、{{ui:rim.bolts}}、{{ui:rim.boltCircle}}（螺栓可做成螺栓頭或孔）和 {{ui:rim.cap}}，以及配圓形、D 形、方形或六邊形車軸的 {{ui:rim.axle}}，並可加上 {{ui:rim.axlePlay}}。12 mm 的六邊形可配 1:10 RC 車的六角輪座。

**列印：** 讓輪胎平放著列印。{{ui:tyre.treadChamfer}} 會把每個胎塊的底面做成 45° 斜面，所以胎面不需要支撐；內側胎壁保持光面，輪胎就能平貼在平台上。使用光固化（樹脂）印表機時請關閉這個斜面。胎壁圓鼓的輪胎只靠一圈窄環著地，下側胎壁下面需要支撐。輪圈的邊緣同樣是 45° 斜面。盤面平的輪圈正面朝下列印，不需要支撐。輪胎或輪圈需要支撐時，設定下方的面板會給出提示。

兩者都是可用於 STEP 匯出的精確 CAD 實體。胎塊超過 600 個或文字超過 16 個字元的輪胎則會做成精細的網格。精確輪胎的 STEP 檔案很大，約 10 到 40 MB，因為每個胎塊都有自己的面。

## 面板刻度

{{ui:library.section.enclosure}} 下的 {{ui:shape.panelScale}} 為電子外殼前面板的旋鈕與滑桿產生刻度線與直立數字。形體不含底板，僅由刻度、可選連接弧與數字組成（預設高度 0.6 公釐）：保持實體可在前面板上凸起或多色列印，切換為 {{ui:inspector.hole}} 則可凹陷或雕刻。

- **{{ui:panelScale.type.dial}}：** 沿旋鈕周圍的圓弧排列刻度。可設定 {{ui:panelScale.diameter}}（預設 24 公釐）與 {{ui:panelScale.angle}}（30° 至 360°，底部留缺口；360° 時會自動省略重複的終點刻度），並可選開啟 {{ui:panelScale.arc}} 連接所有刻度的內端。
- **{{ui:panelScale.rotation}}：** （僅限{{ui:panelScale.type.dial}}）順時針旋轉圓弧，標籤保持直立。{{ui:panelScale.angle}}為 270° 時，設為 45° 便從 9 點鐘方向開始，到 6 點鐘方向結束。
- **{{ui:panelScale.type.linear}}：** 沿 {{ui:panelScale.length}}（預設 60 公釐）的垂直軌道排列水平刻度，{{ui:panelScale.numbers}} 可選左側、右側或隱藏。
- **數值與刻度：** 設定 {{ui:panelScale.from}} 與 {{ui:panelScale.to}}（支援 0 到 11 或 -20 到 3 等範圍）、{{ui:panelScale.steps}}、{{ui:panelScale.minor}}、{{ui:panelScale.tickLength}}、{{ui:panelScale.tickWidth}} 與 {{ui:panelScale.textSize}}。數字間距會依字高計算，過密的刻度或數字會自動精簡以免重疊。
- **{{ui:panelScale.labels}}：** 輸入以逗號分隔的文字來代替數字，例如輸入選擇開關可用 AUX, CD, Radio, WWW。每個文字對應一條主刻度，因此不再需要數值和步數；兩個逗號之間留空則是一條沒有文字的刻度。清空此欄即可恢復數字。兩種樣式都可使用。
- **面板開孔：** {{ui:panelScale.addShaftHole}}（預設 7 公釐圓柱）或 {{ui:panelScale.addSliderSlot}}（與刻度等長的膠囊槽，預設寬 2 公釐）會新增與刻度對齊的一般孔洞，方便與前面板群組。

這是精確的 CAD 實體，具備平面刻度面、真實圓弧面與精確字型曲線，適用於 STEP 匯出與邊緣工具。
