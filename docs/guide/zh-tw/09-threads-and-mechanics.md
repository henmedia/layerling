---
title: 螺紋、齒輪與其他零件
summary: 能相互配合的螺絲、螺帽與螺紋孔，以及齒輪、彈簧、彎管、燕尾、淚滴孔、沉頭孔與錐形沉頭孔。
---

除了基本形狀，形狀庫裡還有一些自己拼起來會很麻煩的零件。這些零件之後都可以在設定中修改。

## 螺紋

在形狀庫中選擇 {{ui:shape.thread}}。在 {{ui:inspector.threadRole}} 下決定它的類型：

- **{{ui:thread.rod}}：** 帶螺紋的圓柱，例如沒有頭的螺絲。
- **{{ui:thread.screw}}：** 帶頭部。頭部形狀在 {{ui:inspector.threadHead}} 選擇：{{ui:thread.headCylinder}}、{{ui:thread.headCountersunk}} 或 {{ui:thread.headHex}}。另有{{ui:thread.headSquare}}、{{ui:thread.headFlange}}（六角下帶一個圓盤）、{{ui:thread.headWing}}和{{ui:thread.headKnob}}：後兩種用手轉，初始寬度為螺紋直徑的五倍，可平放列印、不需支撐；其{{ui:prop.headDiameter}}（蝶形頭為{{ui:prop.headSpan}}）為螺紋直徑的兩倍（蝶形頭為 2.4 倍）到八倍。
  再往下可以設定{{ui:prop.headDiameter}}(六角頭為{{ui:prop.headAcrossFlats}};沉頭的直徑隨高度而定)以及頭部端面的{{ui:inspector.threadDrive}}:{{ui:thread.driveHex}}、{{ui:thread.driveTorx}}、{{ui:thread.drivePhillips}}、{{ui:thread.driveSlot}}、{{ui:thread.driveRobertson}},或用手或扳手轉的螺絲選{{ui:thread.driveNone}}。{{ui:prop.driveSize}}是內六角的對邊寬度、星型的外徑或十字的跨度;{{ui:prop.driveDepth}}是它的深度,最多為頭部的十分之九,0 表示不要。只要不改動,這些值就隨尺寸變化;六角頭預設沒有驅動。驅動屬於精確實體,因此也會出現在 STEP 匯出中。選擇{{ui:thread.driveSlot}}時，{{ui:prop.driveSize}}是槽的長度，寬度為長度的五分之一，一字起子或硬幣都能轉；初始長度為頭部允許的最大值。 {{ui:thread.driveRobertson}}是加拿大常見的方頭驅動：{{ui:prop.driveSize}}是方孔的對邊寬度，預設取與規格相配的起子頭，M4 和 M5 為 2 號（2.84 公釐）。
  {{ui:prop.collarHeight}} 在頭部與螺紋之間加一個圓形軸肩，例如作為星形旋鈕下的墊塊，或讓頭部離開零件的台階；0 表示不加。{{ui:prop.collarDiameter}} 起始為螺紋直徑的兩倍，並始終在頭部之內，因此軸肩無需支撐就能列印在頭部上；螺紋保持原長。沉頭沒有軸肩。螺帽有相同的兩個欄位：它的軸肩立在上表面上，比螺帽窄，螺紋從中穿過，高度只計算主體。
- **{{ui:thread.nut}}：** 對應的螺帽。配套的墊圈是一個{{ui:shape.tube}}：在{{ui:prop.washerSize}}中選擇螺絲規格，外徑、內徑和厚度即依 ISO 7089 設定。在{{ui:inspector.threadNutShape}}中還可選{{ui:thread.nutSquare}}、{{ui:thread.nutFlange}}（六角下帶圓盤）、{{ui:thread.nutWing}}或用手轉的{{ui:thread.nutKnob}}；蝶翼平放，所以蝶形螺帽不需支撐即可列印。調整握持部分時螺紋保持不變：蝶形螺母有{{ui:prop.headSpan}}和{{ui:prop.wingWidth}}，星形旋鈕螺母有{{ui:prop.knobDiameter}}、{{ui:prop.knobLobes}}（3 到 12）和{{ui:prop.knobNotch}}；蝶形頭和星形頭螺絲同樣可以設定寬度、角數和缺口。
- **{{ui:thread.bore}}：** 螺紋孔。它是一個孔。把它拖進零件、將兩者群組，零件就有內螺紋。 要做鎖螺栓的孔，請一律使用{{ui:thread.bore}}：{{ui:thread.rod}}或{{ui:thread.screw}}作為孔時是螺栓的完整尺寸，沒有間隙，會太緊。如果仍把它設為孔，layerling 會提示你，點選{{ui:inspector.threadMakeTappedHole}}即可改為{{ui:thread.bore}}。

![帶圓柱頭的螺絲。右側：類型與頭部形狀，往下是規格、螺距與牙型。](shot:thread-screw)

在 {{ui:prop.threadSize}} 下從清單選擇規格：公制 M2 到 M24，英吋規格 UNC 與 UNF 從 No. 4 到 1 英吋，以及管螺紋 G1/16 到 G4。若選擇 {{ui:thread.customSize}}，則自行設定 {{ui:prop.diameter}} 與 {{ui:prop.pitch}}。英吋或 G 規格時，欄位要求的是 {{ui:prop.threadsPerInch}}，而不是以公釐計的螺距。

清單依系列分組，欄位下方會標出所選規格所屬的系列，並附上日常生活中熟悉的例子：

- **M，公制粗牙：** 符合 ISO 261 的 ISO 公制粗牙螺紋，標準螺絲與螺帽即採用此規格。
- **UNC，美制英吋粗牙：** 相機與三腳架螺絲為 1/4"-20 UNC（ISO 1222），較大的三腳架雲台使用 3/8"-16 UNC。
- **UNF，美制英吋細牙：** 與 UNC 相同直徑，但螺距更細（ASME B1.1）。
- **G，管螺紋：** 淋浴軟管以 G1/2 連接，洗衣機進水管為 G3/4。花園水龍頭末端為 G3/4，較小的水龍頭為 G1/2；快接軟管系統的水龍頭接頭就鎖在這裡。
- **{{ui:thread.group.NPT}}：** 美制錐管螺紋，符合 ASME B1.20.1，從 1/16" 到 4"，用於管件、閥門、壓力錶和氣動工具。它靠錐度密封，通常搭配止洩帶或密封膠。規格指的是管子：直徑是管子的外徑，也就是螺紋在大端的直徑。選擇 NPT 規格會開啟{{ui:prop.threadTaper}}，並把牙型設為{{ui:thread.profileCustom}}，牙側角 60°；之後再選其他規格，螺紋又變回直的。

G 規格是符合 ISO 228-1 的平行惠氏管螺紋，常見於水、瓦斯、液壓與氣動接頭。規格指的是管子，不是螺紋：G1 在螺紋處量得 33.249 mm。選擇 G 規格會把牙型設為 {{ui:thread.profileWhitworth}}，選擇公制或英吋規格則設回 {{ui:thread.profileV}}。自己選的 {{ui:thread.profileTrapezoidal}} 或 {{ui:thread.profileRound}} 牙型會保留。標準只定義螺紋，因此 G 規格的螺絲頭與螺帽，比例和自行設定直徑時相同。錐形管螺紋 R、Rc 與 Rp 未包含在內。

清單中的最後一個系列 {{ui:thread.group.bottle}} 包含 PCO 1881：大多數水瓶和汽水瓶的 28 mm 瓶口，螺紋外徑 27.4 mm，螺距 2.7 mm。它的螺紋牙頂寬而平，所以選擇它時牙型會切換為 {{ui:thread.profileCustom}}，{{ui:prop.threadDepth}} 為 1.6 mm，{{ui:prop.threadFlankAngle}} 為 30°；之後選擇的其他規格會恢復各自的牙型。瓶口用 {{ui:thread.rod}} 製作，瓶蓋用 {{ui:thread.nut}}，或者從圓柱體中減去一個 {{ui:thread.bore}}。尺寸依照 OpenSCAD 函式庫 BOSL2 所載的標準圖面；列印整個瓶蓋之前先列印一個試件。油桶和洗碗精瓶沒有統一標準：請測量你手上的瓶口，並在 {{ui:thread.customSize}} 中輸入數值。

更多設定：

- **{{ui:prop.threadHand}}：** {{ui:thread.right}} 或 {{ui:thread.left}}。
- **{{ui:prop.threadStarts}}：** 多條螺紋並排，如導螺桿：T8x8 有 4 頭，每頭 2 mm，每條每轉升高 8 mm。此時螺距欄位顯示為{{ui:prop.threadDivision}}：相鄰兩條螺紋之間的距離，決定牙型深度，下方的提示給出導程。清單中的規格和錐螺紋只有一頭。
- **{{ui:prop.threadProfile}}：** {{ui:thread.profileV}} 是公制與英吋螺紋的標準牙型，{{ui:thread.profileWhitworth}} 則是 G 管螺紋的牙型：55°，牙頂與牙底為圓角。{{ui:thread.profileTrapezoidal}} 與 {{ui:thread.profileRound}} 的牙頂與牙底是平的。這種牙型通常列印更可靠，因為不會留下細薄的牙尖。
- **{{ui:prop.threadTaper}}：** 螺紋直徑按 1:16 收窄，就像錐管螺紋一樣；此時{{ui:prop.diameter}}是大端的直徑。{{ui:thread.rod}}或{{ui:thread.screw}}朝頂部的末端變細，{{ui:thread.nut}}或{{ui:thread.bore}}朝頂部的入口變寬，所以把錐形螺桿倒過來就能鎖進去。任何牙型都可以做成錐形，錐形螺紋也是精確實體，可用於邊緣工具和 STEP 匯出。
- **{{ui:thread.profileCustom}}：** 自行塑造的梯形，牙頂與牙底同寬且平整。{{ui:prop.threadFlankAngle}} 是一顆螺牙兩側牙面之間的夾角：60° 是尖銳的 V 形螺紋，30° 是梯形螺紋；90° 以下時，牙面都不會比 45° 更平，因此螺紋不需支撐即可列印。{{ui:prop.threadDepth}} 與 {{ui:prop.threadCoreDiameter}} 是同一個尺寸的兩種說法：芯徑等於直徑減去兩倍深度，改動其中一個就會改變另一個。新的自訂牙型從 60° 的 V 形螺紋深度開始。深度受角度與螺距限制：不得淺於螺距的十分之一、不得深於直徑的 40%，也不能深到兩側牙面佔去超過十分之九的螺距。改變螺距時，深度按比例跟著變；縮放螺紋時，深度也一樣。間隙與倒角的作用與其他牙型相同。透過 MCP 橋接時，牙型為 `custom`，並帶 `threadFlankAngle` 與 `threadDepth`。
- **{{ui:prop.clearance}}：** 對螺帽與螺紋孔而言，是確保列印出來的成對零件真的能轉動的餘裕。印表機越粗，這對零件需要的間隙越大。它是整個直徑上的額外空間，而 V 形螺紋牙面之間的縫隙大約只有它的一半，所以列印件需要比你想像更大的值：新螺帽從 0.4 mm 起，0.3 偏緊、0.5 偏鬆。先列印一對測試件。螺桿與螺絲在這裡有自己的間隙，會讓螺栓的直徑相應變細。它預設為 0。多出來的空間給哪一側，取決於你怎麼配對：
  - **列印螺絲配列印螺帽：** 螺絲保持 0，把空間給螺帽（它一開始的 0.4 mm）。
  - **真實螺絲配列印螺帽或螺紋孔：** 列印的一側承擔全部，所以螺帽保留 0.4 mm。如果螺絲會晃，值得試試更緊的 0.3 mm。
  - **列印螺絲配真實螺帽：** 真實螺帽沒有間隙，所以螺絲必須更細：這裡用 0.3 到 0.4 mm，相當於列印螺帽原本會有的量。
- **{{ui:prop.axialClearance}}：** 對螺帽與螺紋孔而言，是在 {{ui:prop.clearance}} 之外沿軸向的間隙。螺帽的每顆螺牙都會變薄這麼多，直徑維持不變。原因在於：{{ui:prop.clearance}} 只作用在直徑上，會把 V 形螺紋的牙面撐開到其數值的約 0.58 倍。想在牙面之間留出空隙，就得把直徑開得更大，代價是左右晃動。沿軸向的間隙把兩者分開。它預設為 0，所以已儲存的螺紋不會改變；最大可到螺距的五分之一，因為再大螺帽的螺牙就不剩什麼了。這個欄位只存在於螺帽與螺紋孔；螺桿與螺絲保有自己的間隙。更多內容見下文「3D 列印用的螺紋」。
- **{{ui:prop.threadChamferTop}}、{{ui:prop.threadChamferBottom}}、{{ui:prop.headChamfer}} 與 {{ui:prop.rimChamfer}}：** 兩端的倒角，讓螺紋起牙乾淨、頭部沒有銳邊。螺桿、螺帽或螺紋孔的每一端都有自己的倒角，所以頂端可以長、底端可以短或不做。螺絲只在尖端有一個，標示為 {{ui:prop.chamfer}}。在螺帽或螺紋孔上，倒角是孔口超出外徑的擴口量；錐面以 45 度一路延伸到螺紋芯部，因此外徑處不會留下台階。

在 {{ui:thread.rod}} 與 {{ui:thread.bore}} 之間切換螺紋會保留其長度。螺帽與螺絲則從各自的標準尺寸開始。
- **{{ui:prop.quality}}：** 螺紋計算的精細程度。越高越精確，但越慢。

列印螺紋是另一個主題。列印大零件之前，先做一對螺絲與螺帽當測試，並依你的印表機調整間隙。

## 3D 列印用的螺紋

列印出來的螺紋需要在兩處留出空間，而兩者的作用不同：

- **直徑上的間隙（{{ui:prop.clearance}}）：** 讓螺帽變寬。螺絲兩側各有該值一半的空間，0.4 mm 時每側 0.2 mm。螺紋轉起來輕鬆，但螺絲會左右晃動。
- **沿軸向的間隙（{{ui:prop.axialClearance}}）：** 讓螺帽的螺牙變薄。螺絲未鎖緊時可以沿軸向前後移動這個量。它不會增加側向的空間。

兩者合起來形成牙面之間的縫隙：約為直徑間隙的 0.58 倍加上沿軸向的間隙。以 0.3 mm 的縫隙為例：以前得在直徑上留 0.5 mm，也就是每側 0.25 mm 的空間。現在直徑 0.2 mm（每側 0.1 mm）加上軸向 0.2 mm 就夠了，縫隙為 0.32 mm。

**需要知道的影響**

- **螺絲沿軸向有間隙。** 沒有負載時可以前後移動這個量。對扣件、蓋子與外殼無所謂；對需要精確定位的導螺桿就有影響，那裡要留小或設為 0。
- **螺帽的螺牙會變薄。** 螺距 1.75 mm 下取 0.3 mm，每顆螺牙在中段幾乎薄了三分之一，強度明顯下降。重載零件請改用較粗的螺紋。
- **計算量更大。** 螺牙形狀會多出額外的點，螺紋的三角形更多，計算稍久。
- **惠氏牙型在 STEP 匯出中沒有真正的圓弧。** 帶軸向間隙的 {{ui:thread.profileWhitworth}} 螺紋，在邊緣工具與 STEP 匯出中會變成由直線段拼成的螺牙形狀，而不是真正的圓弧。設為 0 時一切維持原樣。

**提示**

1. **先做一對測試件。** 一個螺絲加一個螺帽，各只有 4 到 6 mm 高，幾分鐘就能印完。並排列印三對間隙不同的零件，挑出轉得順又不晃的那一對。
2. **從常用數值開始。** 直徑間隙 0.2 到 0.3 mm、軸向間隙 0.2 mm。螺絲左右晃就降低直徑間隙；卡住就加大軸向間隙。如果不想用軸向間隙，就照舊在直徑上取 0.4 mm。
3. **軸向間隙至少應為一個層高。** 低於一層的量，印表機無法解析。層高 0.2 mm 時，0.2 mm 是不錯的起點；層高 0.1 mm 時，少一些就夠。
4. **螺絲與螺帽直立列印。** 軸線朝上，每一圈都落在完整的層裡，牙面才會漂亮。平放時牙面會下垂。
5. **細螺距很難印。** 螺距低於約 1 mm 時，螺紋圈常常黏在一起。較粗的螺紋，或牙頂平整的 {{ui:thread.profileTrapezoidal}} 牙型，比細 V 形螺紋更可靠。
6. **避開細薄牙尖。** V 形螺紋的牙尖很窄，印表機的噴嘴寬度幾乎蓋不到。{{ui:thread.profileTrapezoidal}} 與 {{ui:thread.profileRound}} 牙型的螺牙較平。
7. **去毛邊並磨合。** 最初幾圈常常很澀，因為列印殘留的小凸起卡在牙面上。來回轉幾次就會順。起牙處的倒角有助於鎖入。
8. **換印表機或線材。** 間隙取決於印表機、材料與噴嘴。更換任一項後請重新列印測試件。

邊緣工具會把螺紋當作精確實體。你可以在螺紋已就位的情況下，對承載它的零件倒角或倒圓，也可以處理螺絲頭的邊緣，參見[邊的修整與實體抽殼](chapter:edges-and-hollowing)。計算螺紋的邊需要一些時間：M6 幾秒鐘，G1/2 管螺紋約半分鐘。要斷開螺絲頭邊緣，最快的方法仍然是屬性裡的頭部倒角。

**要受力的螺絲：剖開後平躺列印。** 直立列印的螺絲在第一次真正受力時就會沿層斷裂。選取螺絲或螺桿，在屬性中點選 {{ui:inspector.boltSplit}}：它會沿軸線剖成兩半，兩半都以剖切面貼床，放在螺絲原本的位置。平躺時每一圈螺紋都由長線條列印，螺絲強度高出許多倍；牙側從列印床升起，不需支撐。承載靠黏合面：每一半把自己那份力從頭部經自己的螺紋傳到螺帽，牙側還會把兩半壓在一起。關鍵是兩半要精確對齊，包括軸向，否則螺紋圈對不上，螺帽會卡住。{{ui:inspector.boltSplitPins}} 就負責這個：頭部一根銷，螺紋部分依長度一到三根，裝在垂直於剖切面的孔中，孔以 45° 錐面收尾，因此任何孔都不需要搭橋；銷直立列印。裝上銷後黏合兩半，例如用瞬間膠，壓緊一分鐘。復原會還原帶有全部設定的螺絲。M6 以下的螺絲太細，螺紋裡放不下列印銷釘：打開 {{ui:inspector.boltSplitFilament}}，改用 1.75 mm 線材剪成銷釘。一段放進沿螺紋的槽裡，兩半各嵌一半，讓兩半在橫向對準；螺絲頭有位置時，另一段橫穿螺絲頭，讓兩半在軸向也對準，否則在膠水固化前把兩半的端面推齊。提示訊息會告訴你剪多長。M4 起可用。

## 齒輪

{{ui:shape.gear}} 有 {{ui:gear.spur}}、{{ui:gear.helical}}、{{ui:gear.herringbone}} 與 {{ui:gear.bevel}}，以及 {{ui:gear.internal}} 與 {{ui:gear.rack}}（見下文）。新齒輪在 {{ui:prop.gearProfile}} 下為 {{ui:gear.profileInvolute}}：齒面為漸開線的齒，與齒輪產生器及工程上的用法一致。這種齒能平順地互相滾動。你設定 {{ui:prop.teeth}} 的齒數（6 到 500）與 {{ui:prop.gearModule}}，尺寸隨之決定：外徑為模數 ×（齒數 + 2），節圓為模數 × 齒數。新齒輪從模數 2 開始。兩個齒輪要嚙合，必須模數相同、{{ui:prop.gearPressureAngle}} 相同（通常為 20°），且中心距為（齒數 + 齒數）× 模數 / 2。同時選取兩個齒輪，屬性面板會給出該中心距以及目前實際的中心距。如果齒輪應該留在原位，它也會給出讓它們在該處嚙合的模數，{{ui:inspector.gearPairFitApply}} 一步就能讓兩個齒輪都採用該模數；各自的齒數、高度與中心孔維持不變。如果有兩個以上的齒輪，這樣做會破壞前一對：中間齒輪的模數又會改變。這時改用 {{ui:inspector.gearPairKeep}}，對兩個齒輪各用一次：該齒輪保持原樣，另一個齒輪採用它的模數，並沿兩個中心的連線移到兩者嚙合的距離。齒輪鏈要一對一對地調整，每次都保留已經就位的那個齒輪。如果此時齒對齒而不是齒對齒槽，就把其中一個齒輪轉半個齒，也就是 180° 除以它的齒數。{{ui:prop.gearBacklash}} 會從齒上削去一點，避免列印出來的成對齒輪卡死。這個值針對整對齒輪，每個齒輪承擔一半；0.2 mm 是不錯的起點，0 則是精確的齒輪。基圓以下，齒面筆直向下延伸到齒根，不像刀具加工那樣有根切。這適合列印，但齒數低於約 17 的極小齒輪可能會在齒根處輕微摩擦。

斜齒輪多了 {{ui:prop.helixAngle}}。使用漸開線齒時，它是節圓上的真實螺旋角：兩個斜齒輪要嚙合，必須模數相同、角度相同，一個為正、一個為負。{{ui:gear.herringbone}} 是兩半旋向相反的斜齒輪：齒以同一方向上升到一半高度，再折返回來，像箭頭一樣。這對 3D 列印有兩個好處：齒輪會在軸上自行對正，而且沒有軸向推力，因為兩半的力相互抵消。相對地，斜齒輪會沿軸線向側面推。你像設定斜齒輪那樣設定 {{ui:prop.helixAngle}} 與 {{ui:prop.helixQuality}}；角度對每一半都適用。兩個人字齒輪要嚙合，必須模數相同、角度相同但符號相反，一個為正、一個為負。中間沒有銑削人字齒輪那樣的退刀槽：兩半無階差地相接。

傘齒輪採用漸開線齒，並讓齒往頂端逐漸變小。這是近似做法，不是精確計算出的傘齒輪對。

{{ui:gear.profileRound}} 是由圓弧構成的圓齒，類似 Tinkercad 的 Useful gear：齒頂與齒槽無稜角地相接。小齒輪這樣列印更寬容、轉動也更輕鬆，裝在旋鈕上時齒還帶來舒適的握感。圓齒同樣由 {{ui:prop.teeth}}、{{ui:prop.gearModule}} 與 {{ui:prop.gearBacklash}} 設定；它們沒有壓力角。圓齒比漸開線齒矮，所以外徑為模數 ×（齒數 + 1.2）。相同模數的圓齒輪可以嚙合，中心距與漸開線齒輪相同；但與漸開線齒輪配不起來。

{{ui:gear.profileSimple}} 是目前所有齒輪都用的直齒。在那裡手動設定 {{ui:prop.toothSize}} 與 {{ui:prop.toothWidth}}。舊設計會一直保留直齒，直到你更改齒形。三種齒形都有 {{ui:prop.centerHole}}。

{{ui:gear.internal}} 的齒朝內：一個讓較小齒輪在裡面運轉的齒圈，就像行星齒輪組的外環。它像漸開線或圓齒輪那樣，用 {{ui:prop.teeth}}、{{ui:prop.gearModule}} 與 {{ui:prop.gearBacklash}} 設定，另外還有 {{ui:prop.gearRim}}，即齒外側的輪緣。外徑為模數 ×（齒數 + 2.5）加上兩倍輪緣；圓齒則為模數 ×（齒數 + 1.7）。相同模數的齒輪要在其中運轉，中心必須位於距齒圈中心（齒圈齒數 − 其齒數）× 模數 / 2 處；同時選取兩者，屬性面板會給出該距離。行星齒輪組中，齒圈齒數 = 太陽齒輪齒數 + 2 × 行星齒輪齒數，例如 30 = 12 + 2 × 9。齒圈沒有中心孔，它本身就是環。齒數介於 26 到 33 時，齒頂最多短四分之一模數，因為否則基圓處會形成極小的邊；嚙合不受影響。

{{ui:shape.hirth}} 是一個圓盤，頂面是一圈從中心向外放射的 V 形齒。把它的副本翻過來，就能在一個齒的任意整數倍角度上與它嚙合：可用於可調角度的鉸鏈、三腳架雲台或會喀噠定位的旋鈕。每條齒頂線與齒根線都是穿過軸上同一點的直線，因此齒從中心的零高度增長到邊緣的全高，兩半會彼此自動對中。你設定 {{ui:prop.teeth}} 的數量（6 到 90）、邊緣處的 {{ui:prop.hirthToothHeight}}、{{ui:prop.centerHole}}（0 表示無）與 {{ui:prop.diameter}}；齒頂達到全高。齒高最多可達接頭的整個高度：此時齒根在邊緣處一直到達底面，適合放在另一個實體上面的齒。新接頭的齒為直角，改變齒數或尺寸時會保持齒面之間的夾角，屬性面板會顯示該角度；只有齒高會改變它。{{ui:prop.hirthProfile}} 可以從 {{ui:hirth.profileSymmetric}} 切換為 {{ui:hirth.profileSaw}}：此時每個齒的一個齒面在邊緣處以 {{ui:prop.hirthSteepFlank}} 中設定的角度立於端面（45° 到 90°，90° 即直角台階），另一個齒面佔據齒的其餘部分，因此接頭朝一個方向可沿平緩齒面轉過，朝另一個方向則卡住。{{ui:prop.hirthReverse}} 會交換兩者。此時屬性面板顯示平緩齒面的角度。翻轉的副本同樣能與鋸齒嚙合。接頭像圓柱一樣保持圓形，因為拉伸後齒就無法在整圈上嚙合：工作平面上的每個控制點都只改變它唯一的直徑。要做配對件，複製接頭，繞 X（前後方向）轉 180°，放到第一個上面，中心對中心，抬高其高度減去齒高：這樣每個齒頂都落在齒根裡。繞其他軸旋轉可能對不上，因為那樣會齒頂對齒頂。Hirth 接頭對邊緣工具與 STEP 匯出來說是精確實體。

{{ui:shape.pulley}} 是用於節距 2 mm 的 GT2 同步帶的帶輪，多數 3D 印表機都用這種皮帶；齒槽為由圓弧構成的 GT2 形狀。節距固定，因此由 {{ui:prop.teeth}}（10 到 200）決定大小：外徑 = 齒數 × 2 mm / π 減 0.51 mm，20 齒為 12.22 mm。由下而上依序為：擋邊、寬度為 {{ui:prop.pulleyBeltWidth}} 的齒部（6 mm 皮帶約 7 mm）、第二個擋邊和輪轂；{{ui:prop.pulleyFlange}}（0 表示沒有）、{{ui:prop.pulleyFlangeRise}}、{{ui:prop.pulleyHubHeight}}（0 表示沒有）、{{ui:prop.pulleyHubDiameter}} 和 {{ui:prop.centerHole}} 在屬性中設定。側邊控點改變齒數，頂部控點改變皮帶寬度；如需止付螺絲，用一個孔圓柱穿過輪轂。帶輪是精確實體，可用於邊工具和 STEP 匯出。

齒輪、Hirth 聯軸器和帶輪可以裝在帶平面的馬達軸上：在 {{ui:prop.centerHole}} 下方，{{ui:prop.boreShaft}} 可填入 NEMA 17、14 或 11（5 mm D 形）、NEMA 23（6.35 mm D 形）或 28BYJ-48（5 mm 雙 D 形）的軸孔。其他軸請把 {{ui:prop.boreForm}} 設為 {{ui:prop.boreFormD}} 或 {{ui:prop.boreFormDoubleD}}，並依規格書輸入 {{ui:prop.boreFlatD}} 或 {{ui:prop.boreFlatDoubleD}}。平面位於形狀建立時的右側（+X）。{{ui:prop.boreClearance}} 在每一側（包括平面）加上餘量：為 0 時孔與軸一樣大，印出來通常太緊；0.1 到 0.2 mm 可以推入。

![馬達軸設為 NEMA 17 的 GT2 同步輪：孔形狀 D 與平面到對側的尺寸已自動填好。](shot:motor-shaft-bore)

{{ui:gear.rack}} 是半徑無窮大的齒輪：一根單側帶齒的條，使用漸開線齒時齒面是壓力角下的直線。寬度（沿 X）為齒數 × 齒距，齒距為 π × 模數，所以同模數的齒條可以首尾相接，每一端都落在齒槽中。長度（沿 Y）是齒條的厚度，可自由設定，只要齒與半公釐的條身放得下。齒朝前，即朝向主視圖的觀察者；視需要轉動齒條。相同模數的齒輪要在其上滾動，中心必須位於節線前方齒數 × 模數 / 2 處；節線在齒頂後方一個模數處，圓齒則為 0.6 個模數。齒圈與齒條有漸開線齒與圓齒兩種，沒有簡單齒；切換齒輪類型會保留模數。

{{ui:gear.internal}} 和 {{ui:gear.rack}} 也有 {{ui:prop.helixAngle}}（起初為 0，即直齒），這樣就能與斜齒輪或人字齒輪配合運轉。給它們與該齒輪相同的角度，正負號也相同，而不是像兩個斜齒輪之間那樣取相反的角度。{{ui:prop.ringRackHerringbone}} 讓它們的齒在一半高度處折回，用於相同角度的人字齒輪。齒條保持原來的長度：傾斜的齒在兩端被切平。對於內齒圈，{{ui:prop.helixQuality}} 與斜齒輪一樣，決定扭轉畫得多細。邊緣工具和 STEP 匯出都把兩者作為精確實體處理，內齒圈的限制與下文的斜齒輪相同。

邊緣工具與 STEP 匯出會把每個齒輪當作精確實體，漸開線齒面為平滑曲線。橢圓形輪廓上的斜齒輪仍是三角形網格，從約 31 齒起的漸開線斜齒輪也一樣。人字齒輪在這兩種情況下同樣仍是三角形網格。從約 31 齒起，這只適用於邊緣工具：STEP 匯出在任何齒數下都以精確實體寫出這種齒輪，非常大的齒輪最多需要約一分鐘。小齒限制了邊能倒圓的程度：簡單齒的齒輪直徑 30 mm、12 齒時，兩齒之間齒根處的平面只有約 0.65 mm 寬，所以全邊倒圓最多約 0.5 mm；傘齒輪頂端更小，最多約 0.4 mm。斜齒輪和人字齒輪的齒是傾斜的，會讓那個平面在斜邊上變窄：螺旋角相對齒輪高度越大，能容納的圓角越小。兩個平端面的邊可以倒圓，但只對這些邊倒角會在 CAD 核心中失敗；請改為倒圓，或以較小尺寸（例如 0.2 mm）對所有邊一起倒角。漸開線齒、螺旋角約 15 度以上（預設即如此）的人字齒輪不能一次對所有邊倒圓或倒角；請分別對兩端或兩半相接處的邊倒圓。

## 彈簧

{{ui:shape.spring}} 有 {{ui:prop.turns}} 與 {{ui:prop.wire}}。它們連同高度一起決定彈簧的軟硬。{{ui:prop.springHand}} 決定線材的旋向：{{ui:spring.right}} 就像常見的壓縮彈簧，或 {{ui:spring.left}}。

邊緣工具與 STEP 匯出會把彈簧當作精確實體：沿螺旋線的圓線材，兩端切平。例如你可以對這兩個線材端頭倒圓或倒角。

在{{ui:prop.springForm}}中可把彈簧改為{{ui:spring.flat}}：一條在底板上呈波浪延伸、在自身平面內彈性變形的帶子，平放列印。{{ui:prop.springPattern}}可選{{ui:spring.round}}、{{ui:spring.zigzag}}或{{ui:spring.square}}，{{ui:prop.springEnds}}可選帶孔的{{ui:spring.eye}}、橫跨帶子的{{ui:spring.tab}}或{{ui:spring.none}}。{{ui:prop.bends}}和{{ui:prop.band}}決定它有多軟；長度是彈簧的長度，寬度是波浪的幅度，高度是列印厚度。扁平彈簧同樣是精確實體。

{{ui:spring.spiral}}把帶子平繞在中心周圍，就像鐘錶裡的發條。{{ui:prop.turns}}、{{ui:prop.band}}和{{ui:prop.innerDiameter}}（內部空間）決定它，{{ui:prop.springHand}}決定繞向；各圈的間隙由此得出，顯示在{{ui:prop.band}}處。{{ui:prop.springEnds}}對內外兩端都有效：供軸穿過的圓環、穿過中心的橫條，或開放的端頭。螺旋同樣是精確實體。

## 彎管

一個 {{ui:shape.bentTube}} 最多由十二段組成：一段直管，接著一個彎。每一段你設定 {{ui:prop.bentTubeSegmentLength}}、{{ui:prop.bentTubeBendAngle}}、{{ui:prop.bentTubeBendRadius}} 與 {{ui:prop.bentTubeRoll}}。正在編輯的那一段會以橘色亮起，方便你掌握順序。滾轉角為 0° 時在工作平面內彎曲，90° 時管子向上彎。輪廓可以是圓形、方形、六邊形或八邊形，內部同樣如此，也可以完全實心。如果管子撞到自己，layerling 會警告你。

圓形截面設定{{ui:prop.outerDiameter}}，方形、六邊形或八邊形截面設定{{ui:prop.bentTubeAcrossFlats}}。內部截面相同時，還會顯示{{ui:prop.innerDiameter}}或{{ui:prop.bentTubeInnerAcrossFlats}}；輸入它，{{ui:prop.bentTubeWall}}會隨之調整。{{ui:prop.quality}}排在最前，位於普通管子顯示邊數的位置：它決定圓形截面有幾個角，以及彎曲部分分得多細。{{ui:prop.bentTubeBendAngle}}為 0° 的彎管就是直管，因此也可以用它做出方管、六角管或八角管。

## 放樣

{{ui:shape.loft}} 把底部的一個輪廓接到頂部的另一個輪廓，就像 Fusion 的放樣：從一種直徑接到另一種直徑的軟管接頭、把方形風扇接到圓管上、向上逐漸變圓的支架。每一端你選擇 {{ui:prop.loftBottomOutline}} 與 {{ui:prop.loftTopOutline}}：{{ui:loft.round}}、帶 {{ui:prop.loftBottomCorner}} 的 {{ui:loft.rectangle}}，或帶角數的 {{ui:loft.polygon}}，再加上每一端的寬度、長度與高度。{{ui:prop.loftOffsetX}} 與 {{ui:prop.loftOffsetZ}} 把頂端向側面移動，做出傾斜過渡；底端留在原處。

{{ui:prop.loftWall}} 把實體變成上下開口的管。兩端開口的橫向尺寸都比外形小一個壁厚；壁面傾斜處會略薄一些。把框架拖大，兩端也跟著變大，而圓角半徑與壁厚維持不變。

{{ui:prop.loftTopWall}} 在有壁厚時為頂端設定單獨的壁厚：例如一個噴嘴，底部矩形處厚 3 公釐，頂部圓形處以 1 公釐結束。在你輸入自己的數值之前，它跟隨底部的壁厚。兩端之間壁厚均勻變化；在經過多個截面的過渡中，每個截面取與其高度相應的壁厚。

{{ui:prop.loftSmooth}} 讓過渡變得平滑。為 0 時，側面從底部到頂部筆直延伸，像圓錐一樣。為 100 時，兩端先筆直向上，再以 S 曲線在中間改變尺寸：軟管接頭從窄管平滑地擴張到寬管，而不是像漏斗那樣斜張。中間的數值在兩者之間混合。平滑過渡可與 {{ui:prop.loftWall}}、扭轉、傾斜及側向偏移一起使用；帶壁的管兩端仍保持開口。它和直邊放樣一樣是精確實體，因此邊可以倒角與倒圓，但它由多個斷面構成，計算會稍久。

{{ui:prop.loftSegments}} 設定圓與圓角繪製得有多精細：一個整圓在檢視以及 STL、OBJ 與 3MF 中由多少段直線組成。初始值為 96，對大多數零件已足夠平滑；對於想看起來沒有小平面的大圓端，可調高到 360。段數越多檔案越大。多邊形保持你設定的 {{ui:prop.loftBottomSides}}。當某端是圓形或帶圓角時會顯示該欄位。

{{ui:prop.loftTwist}} 在上升過程中讓斷面繞垂直軸均勻旋轉，任一方向最多 360°；側面於是盤旋而上。{{ui:prop.loftTiltX}} 與 {{ui:prop.loftTiltZ}} 讓頂端傾斜，最多 45°：正值會抬高其前緣或右側。中間的斷面依比例傾斜，所以壁面平順地接到斜面上。最高點維持在設定高度。如果之後高度變得太小，傾斜端會伸到平台下方，傾斜就會退讓到剛好放得下。沿路徑彎曲（例如管彎頭）不是放樣能做到的。

{{ui:prop.loftSectionCount}} 在底部與頂部之間最多加入十二個截面，用於不只是從一個輪廓過渡到另一個輪廓的實體：機身、帶瓶頸的瓶子、有腰身的花瓶。每個截面都有自己的輪廓、寬度與長度、圓角半徑或角數、離底部的高度，以及相對底端中心的側向偏移；{{ui:prop.loftSection}} 選擇下方欄位所針對的截面，和彎管的各段一樣。新截面放在最大的間隙中，尺寸介於相鄰截面之間，並成為接下來顯示的那個。{{ui:prop.loftThrough}} 設定實體如何穿過它們：{{ui:loft.throughSmooth}} 讓一個曲面穿過每個截面，並且在兩個截面之間保持在它們的尺寸之內，不會鼓出去；{{ui:loft.throughStraight}} 在截面之間用平直的壁連接。{{ui:prop.loftWall}} 在這裡也適用。扭轉、傾斜與 {{ui:prop.loftSmooth}} 只用於只有兩端的放樣，在中間有截面時隱藏。沒有截面的放樣保持原樣。

放樣是精確實體，扭轉與傾斜後也是：邊可以倒角與倒圓，STEP 匯出也會保留。照常加上帶螺絲孔的法蘭再群組。

## Gridfinity

{{ui:shape.gridfinity}} 形狀用來製作 Gridfinity（Zack Freedman 的開放式收納系統）的零件：42 mm 網格上的收納盒，可放在底板裡，也能彼此堆疊。尺寸遵循公開的 Gridfinity 規格，所以 layerling 做的收納盒能裝進其他產生器做的底板，反之亦然。layerling 不屬於 Gridfinity 專案，該專案以 MIT 授權條款釋出。在 {{ui:prop.gridfinityType}} 下選擇：

- **{{ui:gridfinity.bin}}：** 每個網格單元下方都有支腳的收納盒。{{ui:prop.gridfinityUnitsX}} 與 {{ui:prop.gridfinityUnitsZ}} 以 42 mm 的網格單元計數（收納盒小 0.5 mm，一個單元為 41.5 mm）；{{ui:prop.gridfinityUnitsY}} 以 7 mm 的高度單元計數，最多 20。壁頂的 {{ui:prop.gridfinityLip}} 托住下一個收納盒的支腳，並使收納盒增高 4.4 mm：3 單元帶唇緣的收納盒高 25.4 mm。啟用 {{ui:prop.gridfinityMagnets}} 後，每個支腳的每個角都會有一個 6 × 2 mm 磁鐵孔。
- **{{ui:gridfinity.baseplate}}：** 收納盒所站的底板，高 5 mm，每個網格單元有一個插槽。它是沒有底面的開放框架；開啟 {{ui:prop.gridfinityMagnets}} 或 {{ui:prop.gridfinitySwallowtail}} 後，它立在底面上（見下文）。
- **{{ui:gridfinity.tray}}：** 任意尺寸的平底托盤，用於桌遊收納與不需要網格的零件。{{ui:prop.length}}、{{ui:prop.width}} 與 {{ui:prop.height}} 可以自由設定（mm）：長寬 10 到 252 mm，高 3 到 140 mm。它沒有底腳、堆疊唇緣與磁鐵孔，因此不能放進底板，也不能堆疊；它的四角與收納盒一樣，按 3.75 mm 半徑倒圓。下文關於收納盒內部的內容同樣適用於托盤：底面厚 1.2 mm，可以設定；隔板與標籤台一直延伸到頂端；它們與取物口在任何留有空間的高度都可以使用；隔間數量以每個至少 6 mm 寬為限，每邊最多 24 個，總共最多 40 個。收納盒改為托盤時保持尺寸，底板改為托盤時高 20 mm，托盤改回收納盒或底板時取整到整網格單元；在 {{ui:workspace.title}} 的 {{ui:workspace.shapeDefaults}} 中把類型設為 {{ui:gridfinity.tray}} 時，新托盤起始為寬 80 mm、長 40 mm、高 20 mm。開啟高度下方的 {{ui:prop.gridfinityTrayRim}} 後，托盤也能堆疊：它獲得收納盒的堆疊唇緣（計入高度，此時高度至少 11.4 mm）與空心底腳，同尺寸的托盤或收納盒能卡進它的唇緣，它也能卡進對方的唇緣；只有一個單元大小（41.5 × 41.5 mm）時才能放進底板。壁厚最多 1.4 mm，內側沿底腳一直延伸到底面，因此在 1.2 mm 的底面上、壁厚 0.95 mm 時，內部每側比底腳上方窄 2.15 mm。隔板與標籤台像收納盒一樣止於唇緣下方，並會出現 {{ui:prop.gridfinityLipChamfer}}；底腳的斜面代替取物口。底腳在敞開的一側下方照常延續；四面都設為打開時無法開啟 {{ui:prop.gridfinityTrayRim}}。

收納盒與底板的尺寸一律是整數網格單元（或下文半尺寸網格的 21 mm 格），最大 6 × 6（252 mm，可放進 256 mm 的列印平台）；拖曳把手會吸附到最近的單元。列印平台較大時，可以開啟 {{ui:prop.gridfinityLargePlate}}，底板最多 12 × 12 個單元（504 mm）；在 {{ui:workspace.title}} 中選好印表機後，比列印平台大的底板會被標出。關閉後，較大的底板會回到 6 個單元並保留留邊；12 × 12 時，計算它的邊或匯出 STEP 大約需要半分鐘。壁厚（0.95 mm）、底面（1.2 mm）與磁鐵孔深度（2.4 mm）不在規格內；孔深固定，壁厚可以設定，底面則可以抬高（見下文）。規格中的 M3 螺絲孔不會做出。唇緣頂端是尖的，與規格的畫法一致；如果你的印表機打出來有毛邊，用邊緣工具倒圓或倒角。收納盒、底板與托盤是精確實體，所以倒圓、倒角與 STEP 匯出都能用。要分隔收納盒，可把薄長方體當作隔牆群組進去：讓它們立在底面上，即高 5.95 mm 處（或抬高的底面上）；帶唇緣的收納盒，頂端至少保持在每個高度單元 7 mm 下方 0.5 mm，從收納盒底面量起（3 單元為 20.5 mm），因為下一個收納盒的支腳會向下伸入收納盒 0.35 mm。列印收納盒與底板時不需支撐，依它們在列印平台上的姿態直立列印。

在 {{ui:workspace.title}} 中選了印表機後，收納盒和托盤可以更大，最大到列印平台的範圍：在 320 × 330 mm 的平台上，收納盒最多 7 個單元（293.5 mm），托盤最多 330 mm。未選印表機時仍為 6 個單元和 252 mm。底板保持 6 個單元（開啟 {{ui:prop.gridfinityLargePlate}} 時為 12 個）。

不是矩形的抽屜（切掉一角、後壁是圓的或呈 L 形）可以用貼合其輪廓的底板。把抽屜內部畫成草圖，或使用任何站在工作平面上的形狀，把它和一塊底板一起選取，然後在屬性中點選 {{ui:inspector.gridfinityOutlineFit}}。底板會填滿該形狀所在的底面區域，向內縮進 0.25 mm：42 mm 整格排在同一網格上，網格移到能放下最多格的位置（橫向和縱向各最多 6 格，開啟 {{ui:prop.gridfinityLargePlate}} 時各 12 格），其餘全部為實心，因此每個插槽仍能放一般收納盒。底板會移到那裡；形狀保持不動。之後底板的尺寸以 mm 計，{{ui:prop.length}} 和 {{ui:prop.width}} 會拉伸它的輪廓；{{ui:prop.width}} 下方的提示會說明它有多少格。關閉 {{ui:prop.gridfinityOutline}} 後，它會變回帶留邊的整單元底板。輪廓最大可以和一塊底板一樣大：每邊 334 mm，開啟 {{ui:prop.gridfinityLargePlate}} 時為 586 mm，只要輪廓需要，它就保持開啟；抽屜是斜的話，請在貼合前先把底板隨它轉過去。輪廓每邊至少 10 mm，最多 1000 個點。抽屜的照片也可以提供輪廓：先在兩個已量好距離的點上使用 {{ui:sketch.calibrateImage}}，再使用 {{ui:sketch.traceImage}}。斜著拍的照片尺寸並不準確，所以請把描出的輪廓當作起點，並檢查它的尺寸。

底板也可以裝磁鐵：在底板上開啟 {{ui:prop.gridfinityMagnets}}，它就立在 3.6 mm 厚的底面上，高度從 5 mm 變為 8.6 mm。插槽止於底面，所以收納盒會高出 3.6 mm。每個插槽的每個角落，在兩個方向上距其網格單元中心各 13 mm 處，底面上有一個向上開口的孔，寬 6.5 mm、深 2.4 mm，正好位於收納盒本身的孔下方，孔下還有 1.2 mm 的底面。從上方把一塊 6 × 2 mm 磁鐵壓入每個孔，或者用膠黏住；磁鐵比插槽底部低 0.4 mm，底板不需支撐即可列印。所有磁鐵都要以同一面朝上壓入，讓每塊都吸住上方收納盒的磁鐵：先拿一塊貼在收納盒支腳下的磁鐵上，並標出與它接觸的一面：這一面朝上。襯邊裡的半格（見上文）有一個孔，位置就是網格延伸到襯邊時整格的孔所在之處：距半格中心 2.5 mm，在垂直於這一排的方向上朝向網格，在沿這一排的方向上朝向它所屬網格單元的角落。半尺寸網格收納盒的孔只在某些位置正好落在那裡，所以壓入磁鐵前請先檢查它的孔落在哪裡。同時開啟 {{ui:prop.gridfinitySwallowtail}} 時，底板仍只有一層 3.6 mm 的底面，凹槽（見下文）照舊從下方切入其中。並排連接的底板需要把 {{ui:prop.gridfinityMagnets}} 設成一樣：開啟它的底板比沒開啟的高 3.6 mm，比只開啟 {{ui:prop.gridfinitySwallowtail}} 的高 1.2 mm，所以它們的頂面不會齊平。貼合輪廓的底板沒有 {{ui:prop.gridfinityMagnets}} 開關。底板上的磁鐵孔同樣不屬於規格。

分幾塊列印的底板可以用 {{ui:prop.gridfinitySwallowtail}} 連接，它得名於古埃及神廟中把石塊固定在一起的燕尾形扣件。開啟後，底板立在 2.4 mm 厚的底面上，高度從 5 mm 變為 7.4 mm：插槽止於底面，所以收納盒會高出 2.4 mm。每條沒有留邊的側邊和半格到達的側邊（見上文）下方，在每個格子的中間有半個蝴蝶結形凹槽，深 2 mm，兩塊底板並排且格子對齊時，就在接縫處合成完整的凹槽。{{ui:prop.gridfinitySwallowtailCorners}} 是 {{ui:prop.gridfinitySwallowtail}} 下方的第二個開關：開啟後，只有每條邊的第一個和最後一個格子下方有凹槽，每條邊兩個，而不是每個格子一個，只有一格長的邊保留它的那一個，因此大型底板需要的連接件少得多。兩塊長度不同的底板沿接縫拼在一起時，最多只在兩者角落對齊的那一端共用一個凹槽。{{ui:inspector.gridfinityKeys}} 會把連接件平放在底板前方，可以直接列印：後側和右側的每個凹槽各一個，這樣跨越與下一塊底板接縫的每個凹槽都有一個。再次點選會重新放置連接件，之前為這塊底板放置的連接件會被取代。從下方把一個連接件壓入每個跨越接縫的凹槽：它開槽的兩端會擠過凹槽底部的凸台，然後在其後方彈開，於是卡入定位，把底板連在一起。凸台只在連接件兩端開槽的位置，所以連接件中間可以自由跨過接縫。{{ui:prop.gridfinitySwallowtailClearance}} 設定每個連接件比它的凹槽小多少，不更改時每側 0.05 mm：如果連接件在你的印表機上卡住或折斷，就調大它；如果裝得鬆，就調小它，然後再次點選 {{ui:inspector.gridfinityKeys}}；底板保持不變。有留邊的側邊朝向抽屜的一面內壁，沒有凹槽，除非它的半格到達底板側邊；貼合輪廓的底板對其抽屜來說是一整塊，沒有 {{ui:prop.gridfinitySwallowtail}} 開關。在 {{ui:workspace.title}} 中選好印表機後，{{ui:inspector.gridfinitySplit}} 會沿格子邊界把比列印平台大的底板切成盡可能少、能放上列印平台的底板，每塊都開啟 {{ui:prop.gridfinitySwallowtail}}，外側保留留邊，並在前方為每對跨越接縫的凹槽擺一個連接件；這些底板留在原本格子所在的位置，因此超出列印平台的底板會被標出，直到移到列印平台上（必要時旋轉四分之一圈）。旋轉四分之一圈就能放上列印平台的底板不會被分割：旋轉它即可。開啟了 {{ui:prop.gridfinitySwallowtailCorners}} 的底板會把這個設定帶到切開後的每塊上，每塊的凹槽只在自己的角落，連接件也只為這些凹槽擺放。在四塊底板會交於一點的地方，還可以選擇 {{ui:inspector.gridfinitySplitStaggered}}：這時每隔一欄會這樣切開：將該欄前後分開的接縫都不與相鄰各欄的接縫對齊，像砌磚一樣，因此不會有四塊底板交於一點，也不會有接縫橫貫整個寬度。這樣的一欄如果按原塊數切開後各塊仍能放上列印平台，塊數不變，否則多一塊；按鈕上方的那一行會顯示塊數。開啟 {{ui:prop.gridfinitySwallowtailCorners}} 時不提供此選項，因為跨過接縫後部分凹槽將沒有對應的凹槽；沒有這樣的切法能放上列印平台時也不提供。{{ui:inspector.gridfinitySplitStrips}} 在有一側留邊至少 14.2 mm 時提供，會把留邊作為單獨的條切下來。每個這樣的側邊都會變成留邊條，左右兩側的條貫穿抽屜的整個深度，後側和前側的條位於它們之間，或在沒有留邊條的一側一直延伸到抽屜邊緣；比列印平台長的條會沿格子邊界切開，開啟 {{ui:inspector.gridfinitySplitStaggered}} 時，如果多切一段能讓切口避開底板的接縫，條就會多分一段。更窄的留邊仍留在底板上。這些條與底板及彼此之間用同樣的連接件或卡扣連接，和其餘零件一起擺放，名稱為 {{ui:gridfinity.paddingStrip}} 加編號；留邊條沒有自己的單元、留邊或抽屜。留邊全部切下時，底板只含整格，因此尺寸相同的底板可以放在抽屜裡的任何位置；此時如果整個網格能放上列印平台，它就保持為一塊底板。開啟 {{ui:prop.gridfinityPuzzle}}、留邊內有半格，或同時開啟 {{ui:prop.gridfinitySwallowtailCorners}} 和 {{ui:prop.gridfinityClipNotches}} 時，此選項顯示為灰色。開啟 {{ui:inspector.gridfinitySplitOwnPlates}} 後，每塊不再留在原本格子所在的位置，而是端正地放在一個單獨列印板的中間，只有旋轉四分之一圈才能放上列印平台的塊會被旋轉：先用空的列印板，再用新的列印板，連接件、卡扣和留邊條在列印平台上擺在各塊周圍，那裡放不下的部件則放到另一個空的或新的列印板上，有幫助時旋轉四分之一圈。設計中空閒的列印板（包括設計還能新增、總數最多到 12 個的列印板）少於分割得到的塊數時，此選項顯示為灰色；分割後底板仍為一整塊時、分割得到的塊數多於設計能容納的 12 個列印板時、有開啟的群組時，或列印板（與 {{ui:workspace.title}} 中的工作平面一樣大）比印表機的列印平台小時，不提供此選項。即使 12 個列印板也放不下所有部件時，不進行分割。復原會恢復整塊底板，而分割新增的列印板會留下，保持為空。Swallowtail 同樣不屬於規格。

{{ui:prop.gridfinityClipNotches}} 用另一種方式連接它們：使用 Gridfinity Extended 底板的小卡扣（卡扣尺寸 10），因此在這裡做的底板也能與那裡做的底板相連。在每個沒有留邊的一側和每個半格到達的一側，每個單元的中間把邊緣切低成一道 10.2 mm 寬的矮壁；兩塊底板並排時在那裡留下一道 2 mm 的壁，卡扣從上方壓在上面。底板保持 5 mm 的高度和原有尺寸。{{ui:inspector.gridfinityClips}} 是它下方的第二個開關：開啟時在底板前方擺放一個卡扣，腳朝下立著，可直接列印，接著由 {{ui:prop.gridfinityClipCount}} 設定數量，每次變更都會重新擺放；關閉時把它們移除。它們就是 Gridfinity Extended 為直壁產生的卡扣，所以兩種卡扣都適用於兩種底板。貼合輪廓的底板沒有缺口。用 {{ui:inspector.gridfinitySplit}} 分割帶 {{ui:prop.gridfinityClipNotches}} 的底板時，{{ui:prop.gridfinitySwallowtail}} 保持原樣：各塊切開的邊上也有缺口，並在前方為接縫處的每對缺口擺放一個卡扣，取代連接件；若同時開啟 {{ui:prop.gridfinitySwallowtail}}，卡扣排在連接件後面。如果底板每一側都有留邊，也沒有半格伸到任何一側，就不會有缺口：此時 {{ui:prop.gridfinityClipNotches}} 下方會有一行文字說明原因和解決辦法，{{ui:inspector.gridfinityClips}} 則呈灰色無法使用。

{{ui:prop.gridfinityPuzzle}} 用 GridFlock 的交叉拼圖把分割後的底板各塊連起來；GridFlock 是 Jonas Konrad 的 OpenSCAD 底板產生器（MIT 授權），不需要列印連接件或卡扣。開啟後對整塊底板沒有任何改變；隨後 {{ui:inspector.gridfinitySplit}} 會在每塊切開的邊上，於後方和右側的每個單元角上給出一個凸榫，在前方和左側給出與之配合的凹槽，高度貫穿整塊底板，各塊從上方壓合在一起。各塊緊鄰切開邊的角保持方正，所以拼合後那裡沒有縫隙。凸榫伸出本塊約 1.2 mm，凹槽包住榫頸的卡爪約伸出 0.5 mm：每塊的尺寸已把它們算在內，分割時也在列印平台上為它們留出空間，因此底板可能比不用拼圖時多出一塊。{{ui:prop.gridfinityPuzzleFit}} 與 GridFlock 的配合度一樣，範圍從 0（鬆）到 1（緊），不變更時為 0.7（GridFlock 本身從 1 開始）：用 PLA 和 PETG 列印的測試塊在 0.5 時就能連住，在 0.7 時更牢一些。各塊壓不到一起就調低，太鬆就調高，然後重新分割。凸榫和凹槽的卡爪都很小，所以拼好的底板適合一次放進抽屜後就留在那裡，而不是反覆拆裝。{{ui:editor.tool.printCheck}} 會把它們列在 {{ui:printCheck.thin.title}} 下，約 0.5 mm：這是 GridFlock 的形狀本身帶來的。底板保持 {{ui:prop.gridfinitySwallowtail}} 的原有設定，其連接件也照常擺放，各塊的卡扣缺口保留，但不再擺放卡扣。貼合輪廓的底板沒有拼圖。

收納盒也可以做在半尺寸網格上：開啟 {{ui:prop.gridfinityHalfGrid}}，此時 {{ui:prop.gridfinityUnitsX}} 與 {{ui:prop.gridfinityUnitsZ}} 以 21 mm 的格計數，最多 12（與 6 單元相同的 251.5 mm）。每個格都有自己的支腳，頂部寬 20.5 mm，帶有規格中的階梯，四個這樣的支腳站在普通底板的一個插槽裡，所以 1½ 或 2½ 單元的收納盒能與整數單元的並排使用。開啟 {{ui:prop.gridfinityHalfGrid}} 時，收納盒保持其輪廓（2 單元變成 4 格）；關閉時，奇數格會向上取整為整數單元。唇緣照舊跟隨收納盒的輪廓。啟用 {{ui:prop.gridfinityMagnets}} 後，每個支腳得到一個孔，從其中點朝位於 42 mm 網格上的那個格子角落，兩個方向各偏移 2.5 mm，從收納盒左後角算起：當這個角位於網格角上時，這些孔會與 layerling 或其他產生器所做、帶磁鐵的底板孔對齊；奇數格的收納盒還可以轉 180°，讓這個角位於右前方的網格角上。底板仍維持 42 mm 網格。半尺寸網格不屬於規格。

高度 3 單元以上的收納盒，可以沿內壁設定標籤架：以任意組合開啟 {{ui:prop.gridfinityLabelBack}}、{{ui:prop.gridfinityLabelFront}}、{{ui:prop.gridfinityLabelLeft}} 或 {{ui:prop.gridfinityLabelRight}}。每個開啟的標籤架都有自己的 {{ui:prop.gridfinityLabelWidth}}、{{ui:prop.gridfinityLabelLength}}，較短的標籤架還有 {{ui:prop.gridfinityLabelOffset}}；下方的角落設定套用於全部。標籤架頂面平整可貼標籤，前緣有 1.2 mm 的下垂條，底面以 36 度上升。其頂端在每個高度單元 7 mm 下方 0.85 mm，從收納盒底面量起（3 單元為 20.15 mm），所以疊在唇緣上的收納盒支腳會與它保持 0.5 mm 的間隙。低於 3 單元的收納盒不顯示標籤架；回到 3 單元時會回復。標籤架不屬於規格。

{{ui:prop.gridfinityLabelWidth}} 是標籤架伸入收納盒的深度：14 mm，3 單元的收納盒最多 17.2 mm（抬高底面時更少）；1 單元深、2 mm 圓角的收納盒中，兩個相對的標籤架為 16.8 mm。{{ui:prop.gridfinityLabelLength}} 為 0 時，標籤架從一面牆延伸到另一面牆。較短的標籤架至少 10 mm，會顯示 {{ui:prop.gridfinityLabelOffset}}，把它從所在牆的中央移開：在主視圖所示的前牆與後牆上向右移，在側牆上向前移。如果一端距牆在 1 mm 以內（帶堆疊唇緣時為 1.8 mm，因為唇緣的支撐在那裡向內傾斜），或停在該牆的標籤架上，就會繼續延伸進去；兩個在角落相遇的標籤架會合而為一。當標籤架與牆或另一個標籤架相接且空間足夠時，角落會倒圓或倒角：在 {{ui:prop.gridfinityLabelCorner}} 下選擇 {{ui:gridfinity.labelRound}} 或 {{ui:gridfinity.labelChamfer}}，並用 {{ui:prop.gridfinityLabelCornerSize}} 設定尺寸（2 mm；0 保持尖銳）。選擇 {{ui:gridfinity.labelRound}} 時，較短標籤架的自由端前角也會倒圓，尺寸相同，但最多為標籤架寬度的一半。

收納盒也可以沿任一內壁設定取物口，讓小零件能沿曲面被推出來，而不必在底面與牆相接處摳出來：以任意組合開啟 {{ui:prop.gridfinityScoopBack}}、{{ui:prop.gridfinityScoopFront}}、{{ui:prop.gridfinityScoopLeft}} 或 {{ui:prop.gridfinityScoopRight}}。底面沿四分之一圓升入牆內，從一面牆延伸到另一面牆，相鄰牆上的兩個取物口在角落相接。帶取物口的收納盒，每條底面邊也會按 2.8 mm（內角半徑）倒圓，取物口就是所在牆上這處圓角的放大。一旦開啟取物口，開關下方會出現 {{ui:prop.gridfinityScoopRadius}}，並套用於所有取物口：在你設定之前，它的值是從底面到唇緣支撐離開牆面處這段高度的一半（該處位於每個高度單元 7 mm 下方 1.65 mm，從收納盒底面量起）；沒有唇緣的收納盒則以頂部為上限（帶唇緣的 3 單元收納盒為 6.7 mm，抬高底面時更少）。它至少為 3.5 mm，並至少比該高度小 0.5 mm；在收納盒橫向至少留下 2 mm 的底面，不論是兩個相對的取物口之間，或取物口與其對面的牆之間。1 單元高的收納盒沒有空間做取物口，也不顯示相關開關；到 2 單元時會回復。取物口同樣不屬於規格。

收納盒也可以有抬高的底面，當作可切出形狀的實心坯料：{{ui:prop.gridfinityFloorHeight}} 設定底面的高度，從收納盒底面量起（在你設定之前為 5.95 mm，即支腳上的 1.2 mm 底面），收納盒到該高度為止都是實心。帶唇緣時，只要底面不高於唇緣支撐離開牆面處，即每個高度單元 7 mm 下方 1.65 mm（3 單元為 19.35 mm），收納盒上仍可堆疊，這樣唇緣保持完整，疊在其上的收納盒支腳也保有 1.3 mm 的間隙。高於該高度時唇緣也會填滿，收納盒成為實心塊，頂面平齊於唇緣頂端，即每個高度單元 7 mm 上方 4.4 mm（3 單元為 25.4 mm）：與旁邊帶唇緣的收納盒一樣高，沒有供上方收納盒堆疊的唇緣，也沒有可倒角的邊緣，所以 {{ui:prop.gridfinityLipChamfer}} 會消失；由於沒有內部空間，{{ui:prop.gridfinityWallThickness}} 也會消失。在兩者之間，該欄位不接受任何高度：向上時，無論輸入、逐步調整或拖曳，都會繼續到唇緣頂端；從已填滿的收納盒向下時，會停在仍可堆疊的最高底面。從較早版本的收納盒保留下來，或由較薄的壁厚留下的兩者之間的高度，同樣以這個最高底面建構。沒有唇緣時可升到頂部，收納盒成為實心塊。把工具形狀的孔群組進去，深度依需要而定。取物口從抬高的底面開始，標籤架伸入收納盒的深度會減少，使其底面仍止於底面之上；一旦底面讓它們沒有空間，相關開關就會消失（帶唇緣的 3 單元收納盒中，取物口高於 15.35 mm 時消失，標籤架高於 15.54 mm 時消失），降低底面後又會回復。帶唇緣、壁厚不超過 1.6 mm 的 1 單元高收納盒沒有空間容納仍可堆疊的底面：其中抬高的任何底面都會把它填到唇緣頂端，即 11.4 mm。抬高底面同樣不屬於規格。

對於收納盒，{{ui:prop.gridfinityCornerRadius}} 會讓外角的圓角小於規範的 3.75 mm，最小到 0 即直角，這樣在抽屜裡並排的收納盒在四個相交處只留下 0.5 mm 的縫隙。只有外壁採用它，從腳上方 0.5 mm 開始：腳、內部以及疊放時收納盒所靠的唇邊斜面都保持原來的圓角，因此收納盒仍能放進底板並像以前一樣疊放，單格收納盒也仍能落在其插座的斜面上。在直角處，壁以平面結束，與唇邊頂部齊平（沒有唇邊時與收納盒頂部齊平），或與其倒角的底部齊平。開放側上的角本來就是直角。

收納盒也可以分隔成隔間，而不必把隔牆群組進去：在 {{ui:inspector.gridfinityCompartments}} 下，就在 {{ui:inspector.properties}} 下方，{{ui:prop.gridfinityCompartmentsX}} 與 {{ui:prop.gridfinityCompartmentsZ}} 設定數量，每個方向每個網格單元最多 4 個（半尺寸網格的每格 2 個），總共最多 40 個。隔板貫穿整個高度，從底面（或抬高的底面）一直到每個高度單元 7 mm 下方 0.85 mm 處，標籤架也止於那裡，所以疊在唇緣上的收納盒照常安放。隔板要求收納盒至少有 2 個高度單元，且底面至少低於其頂部 3 mm；空間不足時，收納盒會在不做隔板的情況下建構，等又有空間時再回復。{{ui:prop.gridfinityDividerThickness}} 在設定前為 1.2 mm，範圍 0.8 到 3 mm。其下方的 {{ui:prop.gridfinityDividerHeight}} 可以讓隔板變矮：從底面量起，從 3 mm 到隔板的完整高度，未設定時顯示完整高度；與完整高度相差 0.1 mm 以內時，隔板仍貫穿整個高度。只有隔板變矮：牆保持不變，隔間靠牆的標籤架也一樣；靠隔板的標籤架則與隔板頂端齊平，空間較小，低於約 4.6 mm 時就放不下了。隔間裡的取物口保持在隔板頂端下方 0.5 mm，隔板低於 4 mm 時省略。隔板初始均勻分布。要移動某一塊，在 {{ui:prop.gridfinityDividerAcross}} 或 {{ui:prop.gridfinityDividerDeep}} 下選取它（從左或從後計數），並設定其 {{ui:prop.gridfinityDividerPosition}}，從左牆或後牆內側量到隔板中央；每個隔間至少保持 6 mm 寬。一旦移動過隔板，調整收納盒尺寸時，該方向的隔板會以公釐為單位保持位置；重新設定隔間數量會讓該方向的隔板再次均勻分布。每個隔間都有收納盒的內角，按 2.8 mm 倒圓，其底面邊也按 2.8 mm 倒圓，無論有沒有取物口。取物口會在每個隔間重複：後牆有取物口時，每個隔間的後側都有一個，靠著牆或隔板。在狹窄的隔間裡，半徑會縮小，以留下 2 mm 平的底面；若隔間窄到連 3.5 mm 都放不下，該方向的取物口就會消失；{{ui:prop.gridfinityScoopRadius}} 下方的說明會指出這一點。隔板同樣不屬於規格。

單一隔間還可以繼續分割，在大隔間旁放幾個小隔間：用 {{ui:prop.gridfinityCompartmentRow}} 和 {{ui:prop.gridfinityCompartmentColumn}} 選取它，再在 {{ui:prop.gridfinityCompartmentSplitX}} 和 {{ui:prop.gridfinityCompartmentSplitZ}} 中設定分成幾個等份，每個方向最多 6 份。各部分之間的隔板與其他隔板一樣厚、一樣高，每部分至少 6 mm 寬，整個收納盒最多 40 個隔間。指槽會像在任何隔間裡一樣在各部分中重複，隔間的標籤架位於其所在側最左或最靠後的部分中。把兩者都設回 1，隔間就恢復為一個整體。

選取一個有隔板的收納盒時，檢視中每塊隔板頂端都有一個控制點，在檢視中夠大的隔間會顯示尺寸，即四周牆面和隔板面之間的距離，取整方式與{{ui:editor.tool.hollow}}相同。拖曳控制點，就能以 0.5 mm 的間距移動隔板，按住 [[Alt]] 時為 0.1 mm；尺寸會隨之改變，每個隔間至少保持 6 mm 寬。拖曳時按 [[Esc]] 會把隔板放回原處，[[Ctrl]]+[[Z]] 一步復原整次拖曳。尺寸是在垂直面之間量的：堆疊唇緣和標籤台會讓頂端的開口更窄。分割隔間中各部分之間的隔板也有控制點，可在隔間內以同樣方式移動；改變部分的數量會讓該方向的隔板重新平均分布。隔間被拖得太窄、放不下所有部分時，部分會變少，等它重新夠寬時又會回復。同時選取其他物件、開著會隱藏移動控制點的工具，或收納盒被鎖定或形狀被鎖定時，不顯示控制點。

帶隔板的收納盒可以在每個隔間裡設定標籤架，而不是沿牆的標籤架：沿牆的標籤架是給沒有隔間的收納盒用的，當收納盒回到單一隔間時，那些開關會回復。在高度 3 單元以上的收納盒中，用 {{ui:prop.gridfinityCompartmentRow}} 與 {{ui:prop.gridfinityCompartmentColumn}} 選擇隔間（各在隔間數多於一個時顯示），並在 {{ui:prop.gridfinityCompartmentLabel}} 下選擇標籤架所靠的一側，即收納盒的牆或某塊隔板；只有當該側的標籤架仍能讓隔間保持開口時，才會提供這一側。{{ui:prop.gridfinityCompartmentLabelLength}} 的範圍是 10 到 100；若標籤架會短於 4 mm 就不做，並在其下方加註說明。較短的標籤架會顯示 {{ui:prop.gridfinityLabelOffset}}：在後側或前側時為 {{ui:gridfinity.alignLeft}}、{{ui:gridfinity.alignMiddle}} 或 {{ui:gridfinity.alignRight}}；在左側或右側時為 {{ui:gridfinity.alignBack}}、{{ui:gridfinity.alignMiddle}} 或 {{ui:gridfinity.alignFront}}。{{ui:prop.gridfinityLabelWidth}} 在設定前為 14 mm，狹窄隔間中更小；標籤架絕不會伸到把隔間封死：前方至少保持 6 mm 開口。這些標籤架的斷面與沿牆的標籤架相同，{{ui:inspector.properties}} 下的 {{ui:prop.gridfinityLabelCorner}} 與 {{ui:prop.gridfinityLabelCornerSize}} 也套用於它們。

每個標籤架，無論沿牆還是在隔間裡，都可以帶一行文字，作為收納盒的一部分凸出其頂面 0.4 mm：在標籤架各項設定下方的 {{ui:prop.text}} 中輸入，一行最多 24 個字元。只要有一個標籤架帶文字，角落設定下方的 {{ui:prop.font}} 就為所有標籤架選擇一種字型，內建字型或自己的字型皆可，與文字相同：{{ui:font.title}} 視窗中的 {{ui:font.use}} 也能將字型套用到選取的收納盒，設計會儲存收納盒所用字母的輪廓，因此在另一台電腦上開啟時字母保持不變。文字依字距調整排列，並在標籤架頂面允許的範圍內盡量放大。{{ui:prop.font}} 下方的 {{ui:nameTag.letterSize}} 設定大寫字母的高度，每個標籤架都相同，使長短不同的標籤彼此一致；對它而言太小的標籤架會把字母放大到它允許的程度，設為 0 時每個標籤架都把字母盡量放大。帶堆疊唇緣且壁厚 0.95 mm 時，文字離牆 1.5 mm，因為唇緣的支撐在此伸到標籤架上方；沒有唇緣或靠著隔板時離牆 0.3 mm；離前緣 0.4 mm，離自由端 0.4 mm，若其角為圓角則離開圓角的大小（未設定時為 2 mm）；並避開內角的圓角和在角落相接的另一個標籤架。後側和前側標籤架上的文字從收納盒前方閱讀，側面標籤架上的文字沿其牆、從收納盒內部看去閱讀；鏡像的收納盒文字方向仍然正確。文字頂部比疊放在唇緣上的收納盒底腳低 0.1 mm。若大寫字母會低於 3 mm，這段文字將被略過，下方會有提示說明；縮短文字，或加寬、加長標籤架即可騰出空間。托盤的標籤架一直到頂部，帶文字的標籤架會低 0.4 mm，使文字與托盤頂部齊平；沿牆的標籤架會一起降低。文字是精確實體的一部分，因此 STEP 匯出中也有它們。在鏡像的群組裡，文字會反著顯示，文字物件也是如此；取消群組後，收納盒會把它們恢復正確。邊緣工具一次最多精確處理 700 段輪廓，所選全部收納盒的文字合併計算：Multilanguage 約 35 個字母，Serif 或 Script 約 15 個；超過時，部分收納盒會以網格交給邊緣工具。若要用另一種顏色列印文字，請在切片軟體中於標籤架頂面高度加入換色，3 單元的收納盒為 20.15 mm；這也會讓上方的一切換色：牆的最上方 0.85 mm 和唇緣，共 5.25 mm。20 mm 高的托盤中，帶文字的標籤架頂面在 19.6 mm，換色還會讓牆、隔板以及隔間裡沒有文字的標籤架的最上方 0.4 mm 變色。

{{ui:prop.gridfinityLabelColor}}位於{{ui:prop.font}}下方，為收納盒所有標籤架上的文字設定單獨的顏色。在你選擇之前，文字使用收納盒的顏色，該列下方的提示會說明這一點；旁邊的箭頭會讓文字恢復收納盒的顏色，選擇收納盒的顏色也一樣。收納盒仍是一個實體：檢視中文字的頂面和側面顯示為它們的顏色，3MF 會在收納盒唯一的物件中給這些面賦予該顏色，並像在切片軟體中塗色那樣，用各自顏色對應的線材為它們以及檔案中的其他所有面塗色，因此 Bambu Studio、PrusaSlicer 2.9、OrcaSlicer 以及基於它的切片軟體（如 Snapmaker Orca 和 ElegooSlicer）會用單獨的線材列印文字，無需換色。切片軟體會以自己線材的顏色顯示它們：檔案中的第一種顏色（通常是收納盒的顏色）是線材 1，文字的顏色是下一個，檔案中的每個實體都一樣，因此請把這些線材設為你想要的顏色。已在 Snapmaker Orca 中試過；尚未在 Bambu Studio、ElegooSlicer 或 PrusaSlicer 2.9 中試過：歡迎回饋。Cura 既不讀取顏色也不讀取塗色；對它來說，上文所述的換色方法依然適用。OBJ 只在點上帶顏色，因此兩種顏色之間的邊界並不清晰。STL 和 STEP 匯出只有一種顏色；經過邊緣工具、{{ui:editor.tool.hollow}}、{{ui:editor.tool.split}}或{{ui:editor.tool.simplify}}之後的收納盒也是如此，這些操作留下的是不帶收納盒設定的實體，即使之後用{{ui:editor.tool.makeExact}}轉為精確實體也一樣。如果收納盒與另一個同色實體重疊，匯出時可能會把兩者合併為一個實體，這時文字會使用收納盒的顏色。在群組或綁定中，只要{{ui:inspector.multicolor}}開啟，文字就保留自己的顏色，正如各部件保留各自的顏色，群組被放入另一個群組時也是如此。新建的實體群組，以及有孔切到收納盒的群組，開始時該選項為關閉，只有一種顏色。

收納盒還可以在任意一側開放，這樣並排放置的收納盒能連成一長條：開啟 {{ui:prop.gridfinityOpenBack}}、{{ui:prop.gridfinityOpenFront}}、{{ui:prop.gridfinityOpenLeft}} 或 {{ui:prop.gridfinityOpenRight}}，可任意組合；四個全開時只剩腳上的底板。開放側在底板以上沒有壁，也沒有疊放唇邊。旁邊的壁與它們的唇邊筆直延伸到收納盒的外形並以直角結束，因此兩個相鄰的開放收納盒和任意兩個收納盒一樣相距 0.5 mm，底板也平直延伸到邊緣並在那裡以直角結束。開放側上的標籤架或指槽不會產生，其開關也會消失，該側靠隔板的指槽也一樣；該設定會保留，等你再次關閉該側時使用。旁邊壁上的標籤架與指槽，以及與之相接的隔板，都會延伸到邊緣；隔間在開放側不提供標籤架，已經在那裡選擇的會被略去，{{ui:prop.gridfinityCompartmentLabel}} 下的提示會說明。腳與磁鐵孔保持不變。疊放在開放收納盒上的收納盒只靠封閉側的唇邊支撐。底板抬到頂部（有唇邊時抬到唇邊頂部）的收納盒是實心塊，不顯示開放側的開關。開放側同樣不屬於規範。

開啟的一側也可以只部分開放，做成伸手進去的槽口或前面較低的壁。在開關下方，每個開放側都有自己的幾列，這裡以前側為例：{{ui:prop.gridfinityOpeningDepthFront}} 是開口的深度，從唇邊頂部向下量（沒有唇邊時從收納盒頂部），至少 2 mm；{{ui:prop.gridfinityOpeningWidthFront}} 是它沿該側的寬度，至少 5 mm；{{ui:prop.gridfinityOpeningPositionFront}} 是它的位置：{{ui:gridfinity.alignLeft}}、{{ui:gridfinity.alignMiddle}} 或 {{ui:gridfinity.alignRight}}；位於一端時，{{ui:prop.gridfinityOpeningDistanceFront}} 是它離該端的距離。起初開口就是向下到底板的整個側面，即上面描述的開放側。深度距底板不到 0.5 mm 時會直通到底板，寬度與整個側面相差不到 0.5 mm 時就是整個側面。小於這些的開口會保留該側的壁、圓角與唇邊，並從中切出一個平底直角端的缺口：直通到底板就是槽口，橫貫整個側面就是較低的壁。開口留在兩個角之間的直壁部分，或在完全開放的相鄰側旁延伸到邊緣（那裡的壁沒有圓角）；直段短於 5 mm 的側面會完全開放。缺口兩側的底板、隔板與唇邊都保留，因此疊放在上面的收納盒仍坐在唇邊上，而該側的標籤架、指槽與隔間標籤架和任何開放側一樣保持關閉。對於因壁而成為實心的收納盒，開啟的一側會完全開放。部分開放的一側仍有壁，因此即使四側都開啟，{{ui:prop.gridfinityWallThickness}} 也會保留。一旦某側部分開放，開放側各列下方會出現 {{ui:prop.gridfinityOpeningCorner}}（{{ui:gridfinity.labelRound}} 或 {{ui:gridfinity.labelChamfer}}）與 {{ui:prop.gridfinityOpeningCornerSize}}（在你設定之前為 0 即直角；最大 10 mm，該列提供的最大值以最大的角所能容納的為準），它們對從壁外看到的缺口角——上面兩個與下面兩個——進行倒圓或倒角，所有部分開放的側面都一樣。上面的角先取用尺寸，下面的角得到深度剩下的部分，因此尺寸超過深度一半時下面的角會更小，一旦上面的角用完全部尺寸，下面的角就保持直角。每個角取用的尺寸以缺口及其旁邊的壁所能容納的為限，因此對於放在一端的開口，那一端的上角不會大於開口到該端的距離；如果某個角會恰好結束在壁邊緣旁，它會縮小最多 0.5 mm 以避開邊緣，小於 0.5 mm 時保持直角。橫貫整個側面的開口沒有上角，在完全開放的相鄰側旁延伸到邊緣的開口在那一端也沒有。有唇邊時，上角只在外壁上完整地倒圓或倒角，在倒角唇邊下稍小一些；再往裡，唇邊向下傾斜的地方會更小。

底板可以加襯邊，用於寬度不是整數個網格單元的抽屜：{{ui:prop.gridfinityPaddingBack}}、{{ui:prop.gridfinityPaddingFront}}、{{ui:prop.gridfinityPaddingLeft}} 與 {{ui:prop.gridfinityPaddingRight}} 在網格外加上與底板 5 mm 高度（使用 {{ui:prop.gridfinityMagnets}} 時為 8.6 mm，只使用 {{ui:prop.gridfinitySwallowtail}} 時為 7.4 mm）相同的實心邊框，每側 0 到 41 mm。網格仍是整數個 42 mm 的單元，並遠離加了襯邊的一側移動，外角保持圓角，除非 {{ui:prop.gridfinityCornerRadius}} 改變它。底板尺寸是包括襯邊的整塊底板；改變襯邊會保持單元數，拖曳一側會改變單元數並保持襯邊。要填滿一個抽屜，在 {{ui:prop.gridfinityDrawerWidth}} 與 {{ui:prop.gridfinityDrawerDepth}} 中輸入它的內部尺寸：每個方向上底板取能放下的單元數，最多 6 個（使用 {{ui:prop.gridfinityLargePlate}} 時為 12 個），並把剩餘部分減去 0.5 mm（讓底板能放進去）後平均分給該方向兩側的襯邊；這兩列顯示底板所填滿的抽屜。寬 230 mm 的抽屜得到 5 個單元即 210 mm，加上 19.5 mm 的襯邊，總共 229.5 mm；請確認底板放得進你的列印床。如果想讓網格貼住抽屜的某一面牆，可以在底板設定下方點擊 {{ui:inspector.gridfinityPaddingToBack}}、{{ui:inspector.gridfinityPaddingToFront}}、{{ui:inspector.gridfinityPaddingToLeft}} 或 {{ui:inspector.gridfinityPaddingToRight}}：這個方向上的全部襯邊移到那一側，最多 41 mm，其餘留在另一側。底板保持尺寸並留在原處，所以移動的是網格；放在上面的收納盒留在原處，請把它們重新放到網格上。如果有一側沒有襯邊，開啟 {{ui:prop.gridfinitySwallowtail}} 時它會得到凹槽，開啟 {{ui:prop.gridfinityClipNotches}} 時會得到缺口（見下文）；需要連接件的話再點一次 {{ui:inspector.gridfinityKeys}}。不會改變任何東西的按鈕顯示為灰色；會給帶 {{ui:prop.gridfinityPuzzle}} 的一側加襯邊、或空出一側讓拼圖隨後佔用的按鈕也是灰色，因為那會改變底板尺寸。要在保持抽屜尺寸的同時不均勻地分配襯邊，打開襯邊那幾列下面的 {{ui:prop.gridfinityKeepDrawer}}：一側襯邊的改變量會從對側取用，或還給對側，因此 {{ui:prop.gridfinityDrawerWidth}} 和 {{ui:prop.gridfinityDrawerDepth}} 保持不變。後側 10 mm、前側 30 mm 時，在後側輸入 21 mm，前側就剩 19 mm；開著 {{ui:prop.gridfinityHalfCells}} 時，那排半格會移到後側。每側保持在 0 到 41 mm 之間，所以一側只能變到對側能讓出或接收的程度；襯邊不會移到帶 {{ui:prop.gridfinityPuzzle}} 的一側，也不會從拼圖隨後要佔用的一側移走。這個開關不隨底板儲存。一塊底板在你的列印床上填不滿的抽屜，就用幾塊底板並排，每塊只在朝向抽屜壁的那幾側加襯邊；用襯邊那幾列設定它們的襯邊，或者先用一塊底板填滿抽屜，再用 {{ui:inspector.gridfinitySplit}} 把它切開（見下文）。收納盒會保留襯邊設定，但產生時不使用；變回底板時它們會恢復。

在襯邊各列與 {{ui:prop.gridfinityCornerRadius}} 之間，{{ui:prop.gridfinityHalfCells}} 會在 21 mm 或以上的襯邊裡放入半格：緊貼網格並與之對齊的一排 21 mm 插槽，每個單元兩個，台階與整格插槽相同，因此開啟 {{ui:prop.gridfinityHalfGrid}} 的收納盒可以放在這一排裡，也可以從整格插槽延伸進來。兩排相遇處由一個格子填滿轉角；襯邊剩下的部分（最多 20 mm）在這排外側保持實心，底板尺寸不變。{{ui:prop.gridfinityDrawerWidth}} 與 {{ui:prop.gridfinityDrawerDepth}} 仍然平均分配剩餘部分。只要底板還沒有達到它能有的單元數（6 個，使用 {{ui:prop.gridfinityLargePlate}} 時 12 個），剩餘部分就不足一個單元，所以任何一側都達不到 21 mm：點擊 {{ui:inspector.gridfinityPaddingToBack}}、{{ui:inspector.gridfinityPaddingToFront}}、{{ui:inspector.gridfinityPaddingToLeft}} 或 {{ui:inspector.gridfinityPaddingToRight}}，如果那一側隨後達到 21 mm 或以上，就會得到這一排。整單元的收納盒放不進半格，半格也不屬於規格。留邊正好 21 mm 時，這排半格到達底板側邊，該側邊會在相同位置像沒有留邊的一側一樣，開啟 {{ui:prop.gridfinitySwallowtail}} 時得到凹槽，開啟 {{ui:prop.gridfinityClipNotches}} 時得到缺口，因此能與一般底板或另一條這樣的側邊拼接。

收納盒可以伸到底板的襯邊上方，這樣沿抽屜壁擺放的收納盒就能補上到壁的縫隙，旁邊不會有東西掉下去：{{ui:prop.gridfinityOverhangBack}}、{{ui:prop.gridfinityOverhangFront}}、{{ui:prop.gridfinityOverhangLeft}} 與 {{ui:prop.gridfinityOverhangRight}} 讓收納盒底腳以上的部分在該側伸出網格，0 到 41 mm，從網格線量起。底腳留在網格上，因此收納盒仍放在底板中，而且底腳維持原位：收納盒在那一側變大。在同一側輸入底板的襯邊，收納盒就會與底板切齊；角落裡的收納盒要設定兩側。收納盒的尺寸是包括外伸在內的整個收納盒，改變單元數會保持外伸。收納盒一直中空到新的壁，唇邊沿著新壁延伸，隔間、標籤架與指槽鋪滿整個內部。外伸部分的底面平貼在襯邊上，印表機無法憑空列印，所以這樣的收納盒要加支撐列印，或者設定 {{ui:prop.gridfinityOverhangChamfer}}：底面會從底腳結束處（收納盒的壁上，網格線以內 0.25 mm）筆直斜升到外壁處的該高度，斜面上方留有 1.2 mm 厚的底。每一側都升到相同的高度，因此伸出較少的一側更陡，斜面在角上整齊相接。只有四個側面都外伸的收納盒，邊緣工具才能對外伸的外側底邊倒圓角或倒角：否則這條邊會繞過角延伸到沒有外伸的一側，工具無法沿著它繼續。升高至少與伸出一樣多的一側，即 45° 或更陡，不需支撐即可列印；提示會列出可能需要支撐的較平緩側面。較矮的收納盒容不下很高的斜面；實心外伸在外壁處最高可升到其頂面下方 0.6 mm。{{ui:prop.gridfinityOverhangSolid}} 讓外伸部分變成實心，並把內部、隔間與隔板留在網格上；有唇邊時，它的平整頂面與唇邊頂部齊平，唇邊的銳邊削去 0.05 mm 與之相接。完全開啟的一側在實心外伸處同樣保持敞開，底一直延伸到外形邊緣；而部分開口只切在收納盒自身的壁上，外伸會把它封住；外伸那幾列下方的提示會說明這一點。疊放在帶外伸的收納盒上的收納盒只在沒有外伸的幾側被卡住；{{ui:prop.gridfinityOverhangLipOnGrid}} 把唇邊留在網格上，這樣一般收納盒就能像疊在其他收納盒上一樣疊在它上面，同時讓外伸部分變成實心，頂面平整，與唇邊根部齊平，因此開啟時 {{ui:prop.gridfinityOverhangSolid}} 會呈灰色。外伸不屬於 Gridfinity 規範。

## 工具內襯

形狀庫中 {{ui:shape.gridfinity}} 旁邊的 {{ui:shape.toolInsert}} 會做出一個托盤，為每件工具都留有一個貼合工具本身輪廓的凹槽——可用於工具箱、抽屜或 Gridfinity 底板。輪廓來自照片或 SVG 圖形；兩者都可以用 {{ui:toolInsert.browse}} 選取。

用照片時，把工具依它們在內襯裡應有的擺法放在一張紙上，紙放在顏色較深的桌面上，然後從正上方拍照，讓整張紙都在畫面裡。這張紙用來決定比例：在 {{ui:toolInsert.paper}} 下選擇它的尺寸——A3 到 A6 與 B5，北美的 Letter、Legal、Tabloid、Half Letter 與 Executive，或選 {{ui:toolInsert.paper.custom}} 並輸入兩邊的長度（mm）。紙張直放或橫放都沒有關係。layerling 會找到這張紙，把圖片擺正並裁切到紙張範圍，所以稍微拍歪的照片也能得到正確的尺寸。有幾點能讓結果更好：

- 盡量從高處拍照，需要時用變焦拉近。只有平放在紙上的部分才符合比例：從近處看，厚的工具看起來比實際大，還會露出側面。
- 使用均勻的光線，不要有生硬的陰影；工具會反光時不要開閃光燈。
- 桌面必須明顯比紙深，紙張的四個邊都應該看得見。工具可以伸出紙邊，但紙張以外的部分不會進入內襯。

{{ui:toolInsert.view}} 下的 {{ui:toolInsert.view.sheet}} 顯示照片，紙張四周有一個邊框。如果邊框的某個角沒對準，或沒有找到紙張，把四個角拖曳到紙張的四個角上。照片中被裁掉的角可以拖到照片周圍的灰色邊框中，放到它實際所在的位置；照片沒有拍到的紙張部分視為空白紙。{{ui:toolInsert.view.pockets}} 顯示擺正後的紙張，上面畫出了凹槽。{{ui:toolInsert.sensitivity}} 決定照片中有多少算作工具：淺色或反光的工具有一部分沒被辨識時調高，陰影被算進去時調低。小斑點會被忽略；工具上的孔（例如梅花扳手的環孔）會被填滿，這樣一件工具就放在一個凹槽裡。

如果把不是工具的東西（污點、陰影、紙上的記號）當成了工具，就在{{ui:toolInsert.clickMode}}中選擇{{ui:toolInsert.clickMode.pocket}}，然後點按它的凹槽：凹槽會畫成虛線，不會做進內襯。再次點按可還原。圖片右上角的按鈕（{{ui:toolInsert.enlarge}}）會在編輯器上方放大顯示圖片，方便精確放置角點和指槽；同一個按鈕或 Escape 可恢復小圖。

用 SVG 檔案時，每個封閉輪廓就是一件工具。{{ui:toolInsert.drawingWidth}} 設定整個圖形的寬度，單位為 mm；初始值是 SVG 本身的尺寸。

其餘設定對兩者都一樣：

- **{{ui:toolInsert.clearance}}：** 工具與凹槽壁之間的間隙，0 到 5 mm。設為 0.5 mm 時，工具容易放入與取出，又不會滑來滑去。彼此距離小於這個間隙兩倍的工具會共用一個凹槽。
- **{{ui:toolInsert.smoothing}}：** 平滑凹槽的輪廓，0 到 5 mm。比該值兩倍更窄的凹坑和鋸齒狀階梯會被填平，因此照片中粗糙的邊緣也能得到乾淨平直的凹槽。凹槽只會變大，所以每件工具仍然放得進去；比該值兩倍更窄的縫隙（例如扳手的開口）也會被填平。0 保持找到的輪廓不變。
- **{{ui:toolInsert.pocketDepth}}：** 凹槽有多深，1 到 120 mm。所有凹槽一樣深；深度約為最厚工具厚度的一半時，工具放得穩，又容易拿起。
- **{{ui:toolInsert.floor}}：** 凹槽下方保留的厚度，最小 0.6 mm。
- **{{ui:toolInsert.chamfer}}：** 將凹槽上緣倒成 45° 斜角（0–5 mm），工具更容易放進去。設為 0 時保持直角邊。倒角以 0.2 mm 的階梯生成，每階一層列印層，絕不會切穿內襯的側面。
- **{{ui:toolInsert.gripDiameter}}：** 指槽的寬度，8 到 50 mm。在 {{ui:toolInsert.view.pockets}} 圖片上點擊，可放置一個與凹槽同深的圓形指槽，讓手指能伸到工具下面——最好橫跨在工具的柄上，一半落在柄的旁邊。拖曳指槽可移動它，再點擊一次即可移除；最多可以有 24 個。每個指槽的中心有一個點，虛線圓表示下一次點按會放置指槽的位置。
- **{{ui:toolInsert.gripShape}}：** {{ui:toolInsert.gripShape.straight}}垂直向下、底部平整；{{ui:toolInsert.gripShape.round}}把指槽像碗一樣挖到凹槽底部，手指更舒服。

在 {{ui:toolInsert.base}} 下選擇內襯的用途：

- **{{ui:toolInsert.base.box}}：** 帶圓角（{{ui:toolInsert.cornerRadius}}）的方塊。它的大小是凹槽所需的大小再加上 {{ui:toolInsert.rim}}——或者開啟 {{ui:toolInsert.fixedSize}}，寬度與深度就完全依你輸入的值，適合你量好尺寸的盒子或抽屜，凹槽位於正中央。凹槽需要的空間超出這個尺寸時，會有提示。
- **{{ui:toolInsert.base.gridfinity}}：** 不帶堆疊唇緣的實心 Gridfinity 收納盒，可以放進任何底板；寬與深依凹槽所需佔用若干個 42 mm 的網格單元（最多 6 × 6），高度依凹槽與底面所需佔用若干個 7 mm 的高度單元。

設定下方的一行顯示成品尺寸。{{ui:toolInsert.ok}} 會把內襯放到平台中央，它是由托盤和它的孔組成的群組：開啟群組，可以把某一個凹槽加深、移動指槽或修改托盤。列印大的內襯之前，先拿檢視中的一個尺寸與真實工具核對一下。

## Wall-System

適用於 IKEA Skådis 洞洞板：5 × 15 mm 的槽孔，間距 40 mm，板厚約 5 mm。與 IKEA 無關聯。

{{ui:shape.skadis}}（形狀庫，位於{{ui:library.section.wallSystem}}）用來把東西掛在洞洞板上。它按掛在牆上的樣子擺放：一塊背面帶掛鉤的板，掛鉤插入洞洞板的槽中——槽為 5 × 15 mm，間距 40 mm，板厚約 5 mm。寬度和高度就是這塊板的尺寸。頂部有一排間距 40 mm 的掛鉤，寬度能放幾個就放幾個：30 mm 一個，80 mm 兩個。板子每向下延伸 40 mm，就多一排銷，防止它傾斜。{{ui:prop.skadisPlate}} 設定板的厚度，{{ui:prop.skadisClearance}} 設定每側在槽中的間隙，預設 0.2 mm：掛鉤難以掛入時調大，晃動時調小。

{{ui:prop.skadisFillet}}把每個掛鉤和插銷從板上伸出處的上方內角做成圓角，這樣板上的負載就不會拉扯一個尖銳的缺口；新掛鉤為 1 mm。只有上側做圓角：下側靠在槽的邊緣上，鉤唇貼著洞洞板的背面，所以它們保持直角。圓角會隨掛鉤一起進入槽中，因此最大 2 mm，槽內間隙小時更小，例如間隙 0.1 mm 時為 1 mm。

{{ui:prop.skadisRound}} 只把掛鉤的外邊緣倒圓，預設 0 mm：插入槽中的掛鉤、卡舌和插銷的邊與角，以及掛鉤樣式的臂；板、盒子和杯子保留原有邊緣。它只去除材料，所以掛鉤仍能穿過槽；最大 1.5 mm，即 3 mm 厚卡舌的一半，讓每個掛鉤都保留可以貼靠的平面。兩種圓角也都適用於盒子和杯子。

{{ui:prop.skadisHookStyle}} 在同樣的掛鉤上給板前方加一個自帶的支架：{{ui:skadis.styleStandard}} 和以前一樣只有板，{{ui:skadis.styleJ}} 是向上彎起的臂（帶 {{ui:prop.skadisOpening}}，掛耳機或線材），{{ui:skadis.styleDouble}} 是兩根末端翹起的直臂，{{ui:skadis.styleFork}} 是兩根齒，中間留出 {{ui:prop.skadisForkGap}}，放鉗子或螺絲起子，{{ui:skadis.styleShelf}} 是前緣翹起的小托板，{{ui:skadis.stylePins}} 是一排帶圓頭的掛釘，掛鑰匙；{{ui:prop.skadisArm}}（計入深度，板厚不變）、{{ui:prop.skadisArmThickness}} 和 {{ui:prop.skadisTip}} 可在板的寬度和高度範圍內把它們調大，掛更占空間的東西。

把要承載的東西——杯子、小擱板、盒子——貼在板的正面，並把兩者組合成一個零件。掛上時，把掛鉤直直插入槽中，讓零件向下落；向上抬起即可取下。列印時正面朝下平放，掛鉤朝上，並為伸到洞洞板後面的鉤唇加支撐。

### 收納盒、杯子和洞洞板

在形狀庫中，緊接其後還有三個項目。{{ui:shape.skadisBin}} 是一個頂部開口的盒子，{{ui:shape.skadisCup}} 是一塊背板前的圓杯，兩者背面都帶有和 Nordic Hook 一樣的掛鉤。{{ui:shape.skadisBoard}} 就是洞洞板本身，尺寸隨意。這三個都是換了 {{ui:prop.skadisPart}} 的 Nordic Hook，因此可以在屬性中互相切換。

收納盒和杯子變大時，掛鉤也會隨之增加：拉寬時每 40 mm 多一欄掛鉤，拉高時多一排銷，而掛鉤保持洞洞板所需的尺寸，不會被拉伸。寬度下方的一行會顯示有多少個。收納盒的寬度和高度就是它本身的尺寸；{{ui:prop.skadisBinDepth}} 是從正面到貼著洞洞板的背面的距離，後面的掛鉤另外加上。{{ui:prop.skadisWall}} 和 {{ui:prop.skadisFloor}} 設定側壁和底部的厚度，{{ui:prop.skadisCornerRadius}} 把前面的兩個角倒圓；背面保持平整，貼著洞洞板。杯子沒有寬度，而是 {{ui:prop.skadisDiameter}}：在這裡輸入數值，它就保持圓形；只改 {{ui:prop.skadisCupDepth}}，或拖曳控制柄，會讓它變成橢圓。底部為 0 時，杯子底部開口，成為一個可以套住噴漆罐或一捲膠帶的圓環。列印收納盒和杯子時，按掛著的樣子立著列印，開口朝上；掛鉤在背面伸出，形成短懸垂。

{{ui:prop.skadisLabel}} 在收納盒正面加一個插袋，標籤從上方插入：約 1 mm 厚的列印標籤，或透明片後面的紙。兩條帶壓邊的導軌壓住標籤兩側，下方的擋塊托住它，使標籤頂邊與盒沿齊平。擋塊底面為 45° 斜面，因此收納盒仍可直立列印，無需支撐。{{ui:prop.skadisLabelWidth}} 在不設定時取正面能容納的寬度，{{ui:prop.skadisLabelHeight}} 為 15 mm，{{ui:prop.skadisLabelThickness}} 為 1 mm；插袋再加 0.4 mm 間隙。標籤本身是另一種 {{ui:prop.skadisPart}}：{{ui:skadis.partLabel}} 產生一塊適合新收納盒插袋的扁平板。給它與收納盒相同的標籤尺寸，用文字工具在距兩側 2 mm 處加字，然後平放列印。

{{ui:prop.skadisNotchLeft}}、{{ui:prop.skadisNotchFront}} 和 {{ui:prop.skadisNotchRight}} 在收納盒或杯子上切出取物缺口，不開啟時為關閉：從邊緣向下、底部為圓形的 U 形，位於壁的中間，方便取紙張或小零件。{{ui:prop.skadisNotchWidth}}（20 mm）和 {{ui:prop.skadisNotchDepth}}（15 mm）適用於所有缺口，並保持在壁內、底板之上。帶標籤夾的收納盒正面沒有缺口，那裡是插袋。

洞洞板上的槽為 5 × 15 mm，排成間距 20 mm 的欄，每隔一欄高出 20 mm，同一欄中的槽間距 40 mm，與常見的洞洞板相同，所以商店買的配套掛鉤和形狀庫裡的掛鉤都能掛上。寬度和高度就是洞洞板的尺寸；槽置中填滿整塊板，離邊緣至少 7.5 mm。{{ui:prop.skadisBoard}} 為 5 mm，與常見洞洞板相同。{{ui:prop.skadisScrewHoles}} 會在每個角上、欄中沒有槽的位置開一個用於 4 mm 螺絲的錐形沉頭孔，背後帶一個圓形墊柱，讓洞洞板離開牆面；{{ui:prop.skadisSpacer}} 預設為 8 mm：掛鉤會伸到洞洞板後面約 4 mm，那裡需要留出空間。{{ui:prop.skadisClearance}} 讓每側的槽加大這麼多，因為列印出來的孔會稍小一些。比印表機平台更大的洞洞板，可以用 {{ui:editor.tool.split}} 工具分割。列印洞洞板時正面朝下平放，墊柱朝上。

{{ui:prop.skadisSlotChamfer}} 在槽口正面邊緣做 45° 倒角，最大 1.5 mm，且不超過板厚的一半：正面朝下列印時，首層不會被擠進槽口，掛鉤也更容易插入。比印表機熱床更大的洞洞板也可以直接在這裡分割：打開 {{ui:prop.skadisSplit}}，在 {{ui:prop.skadisSplitBed}} 中填入你的熱床尺寸，起始為 256 mm。洞洞板會被切成每塊連同榫舌都能放上熱床的小塊；每道切口都從兩欄或兩列槽口的正中間穿過，因此不會切到槽口。各塊在板面內用燕尾榫像拼圖一樣連接，留 0.2 mm 間隙，切口上大約每 60 mm 一個，相鄰兩塊之間至少一個。下面一行顯示塊數和最大一塊的尺寸。各塊保持在原位，所以洞洞板看起來是完整的；{{ui:inspector.separateParts}} 會把它們分開擺放以便列印。平放後從正面把它們拼在一起。

### 槽背板和槽釘

{{ui:shape.skadisRail}} 和 {{ui:shape.skadisRailPeg}} 適用於另一種常見的 25 mm 網格牆面：零件不是掛進孔裡，而是從上方滑到圓形釘上。背板是一塊背面帶直槽的板，槽間距 25 mm、置中排列，寬度能容納多少就有多少；寬度下方的一行會顯示數量。每條槽頂部開口，在背面寬 15.3 mm，以 45° 擴展到 20.3 mm，深 5 mm，在距下邊緣 12.5 mm 處有圓形止位。{{ui:prop.skadisRailDepth}} 是板的厚度，至少 6.5 mm。把要承托的東西貼在正面，然後像掛鉤一樣把兩者組成群組。

{{ui:shape.skadisRailPeg}} 只有一種尺寸：直徑 20 mm、高 4.8 mm，帶一個用於 4 mm 螺絲的沉頭孔。把它鎖在牆上或木板上，或使用這類牆面的釘子。背板正面朝下、槽朝上平放列印，槽釘以頸部朝下立著列印；兩者都不需要支撐。

### openGrid

{{ui:shape.skadisOpenGrid}} 和 {{ui:shape.skadisOpenGridSnap}} 就是 openGrid，David D 的開放式牆面系統（CC BY 4.0，opengrid.world），依其公開檔案的尺寸製作，所以別處的板、卡扣和 openGrid 零件都能搭配。板是間距 28 mm 的格子網格；寬度和高度以整格計，寬度下方的一行會數出格數。{{ui:prop.skadisOpenGridType}}：完整版厚 6.8 mm，兩面都能插卡扣；Lite 厚 4 mm，平貼牆面，在每個角旁邊肋交叉處有一個沉頭螺絲孔。邊緣的凹槽用來放連接兩塊板的 openGrid 連接件。板平放列印。

{{ui:shape.skadisOpenGridSnap}} 從正面壓入格子，在肋的窄處後面卡住；它的正面與板齊平。把要固定的東西放在它的正面，並像掛鉤那樣把兩者組成群組。完整版（6.8 mm）填滿完整板的格子，Lite（3.4 mm）兩種板都適用。卡扣正面朝下列印；如果插得太緊，稍微打磨一下或以 99.5 % 列印。

### T-Clip

{{ui:shape.skadisTClip}} 和 {{ui:shape.skadisTClipSeat}} 不用掛鉤就能把零件固定在洞洞板上：零件無需支撐即可列印，轉四分之一圈就能取下。它們參照 Line Arc Line 的 Skådis T-Clip System（CC BY 4.0）和 tchoupshop 的平齊卡扣（CC BY-SA 4.0），採用其公開檔案的尺寸，因此從那裡列印的卡扣和底座也能配合。在零件要掛的位置，用圓柱作為孔在零件上開一個 28.28 mm 的圓孔，把底座放在孔底：背面貼著洞洞板，槽直立對準板上的槽。先把零件和孔組成一組，再與底座組合，否則孔也會把底座切掉。卡扣平放列印，直立穿過底座插入板上的槽，再轉四分之一圈：卡腳橫在板後，卡頭把底座拉緊。在 {{ui:prop.skadisOpenGridType}} 中，{{ui:skadis.tClipStandard}} 附有用手轉動的把手；{{ui:skadis.tClipFlush}} 止於底座內，孔外不露出任何部分。{{ui:prop.skadisBoard}} 決定卡扣長度：未上漆的 IKEA 板為 5 mm，上漆的約 5.4 mm。

## 鉸鏈

{{ui:shape.hinge}} 一次列印成型，之後可以活動（列印即組裝）：兩片葉片平攤在平台上，中間沿同一軸線交替排列鉸鏈節。銷屬於後片，並帶間隙穿過前片的鉸鏈節。你設定 {{ui:prop.hingeLength}}、{{ui:prop.hingeOpenWidth}} 與 {{ui:prop.hingeKnuckleDiameter}}，還有 {{ui:prop.hingeKnuckles}} 的數量（奇數，讓銷兩端都被固定）、{{ui:prop.hingePinDiameter}} 與 {{ui:prop.hingeLeafThickness}}。

{{ui:prop.hingeClearance}} 是活動零件之間的間隙：銷周圍、鉸鏈節之間，以及葉片前方。0.4 mm 時，調校良好的印表機通常輕輕一扭就能鬆開；如果零件黏在一起就加大，晃得太厲害就減小。依平台上呈現的姿態平放列印鉸鏈，不要支撐（下文的抬高葉片則需要在下方加支撐）。如果你偏好用自己的銷，例如一段線材或鐵絲，在小鉸鏈上它比列印的銷更光滑，就開啟 {{ui:prop.hingePinless}}：列印的銷會被略去，孔徑等於銷直徑加間隙，貫穿每個鉸鏈節，包括兩端。用 {{ui:prop.hingeAngle}} 讓第二片繞銷折起，把鉸鏈擺成設計中的姿態：0° 平躺如列印時，180° 為閉合，低於 0° 時則越過平躺繼續向下折，最多到 -180°。角度不會在兩片相碰處停下；用 {{ui:editor.tool.clearance}} 並開啟 {{ui:clearance.splitParts}} 可以看出它們是否接觸。鉸鏈節維持原位，鉸鏈仍是一體；就地列印前記得設回 0°。你可以給葉片加孔，或把它們群組進更大的零件，例如蓋子。

鉸鏈也可以做成{{ui:hinge.styleCone}}（在{{ui:prop.hingeStyle}}下）：每隔一個關節的兩端是圓錐，嵌入相鄰關節的錐形凹坑。沒有銷，也沒有可能下垂的長懸空橋，所以可以平放列印；圓錐為 45°。和其他樣式一樣，它是精確實體，因此倒角和圓角對它有效，STEP 匯出包含它真正的圓錐；關節對圓錐來說太短時，會做得更少。除了關節數量，也可以指定{{ui:prop.hingeKnuckleWidth}}：關節不會比它更寬，數量由長度決定；輸入關節數量會取消寬度。

{{ui:hinge.styleLiftOff}} 做出像許多門上那樣的可拆式鉸鏈：兩個鉸節，下方的帶著銷子一直到端部，上方的是可以從銷子上拔出的套筒，所以蓋子或門可以取下再掛回去。它總是兩個鉸節。它和其他樣式一樣平放整體列印；要直立列印、銷子朝上，就用 {{ui:inspector.separateParts}} 把它拆開，把帶銷的那件立在它的鉸節上，另一件立在它的套筒上：這樣兩件都不需要支撐。另一側用鏡像。在 {{ui:prop.hingeScrewHead}} 下，所有樣式都可選 {{ui:hinge.screwNut}}：在每個孔上方開一個六角螺帽槽，位於闔上時朝向另一片的那一面，這樣從下方鎖入的螺栓能固定；{{ui:hinge.screwCountersunkNut}} 把後片（帶銷的那片）做成沉頭，前片開螺帽槽。{{ui:prop.hingeNutWidth}} 是螺帽的對邊寬度；為 0 時依孔取值（M3 5.8 mm，M4 7.3 mm，含間隙）。槽深等於螺帽高度，但下面留 0.6 mm 的葉片，所以葉片越厚，螺帽嵌得越深。

{{ui:hinge.styleSnap}} 做出兩半分開列印、再喀一聲扣合的鉸鏈。後片的鉸節照常帶著銷子；前片的鉸節是卡夾，頂部開口，開在鉸鏈闔上時面對另一片的那一側。開口比銷子窄 {{ui:prop.hingeSnapGrip}} 所設的量，預設 0.3 mm，開口邊緣的 45° 倒角把銷子引進去。用 {{ui:inspector.separateParts}} 把鉸鏈拆開，兩半都照原樣平放列印，不需支撐：卡夾正好在孔需要搭橋的地方開口，銷子只跨過它的鉸節之間的短間隙。組裝時，把帶卡夾的一半按闔上的姿態放到銷子上，按下直到喀一聲卡入；之後它可以自由轉動，銷子周圍留有間隙（{{ui:prop.hingeClearance}}）。卡緊量越大越牢，但需要的力也越大：卡夾裂了就調小，兩半太容易脫開就調大。選 {{ui:hinge.leafRaised}} 時，只有前片在開口下方仍連著它的卡夾，才會被抬高。

和蓋子的鉸鏈一樣，{{ui:prop.hingeTeardrop}} 讓孔頂部帶一個 45° 的尖角，鉸鏈平躺列印時孔不會下垂。尖角總是朝上，即使前片用 {{ui:prop.hingeAngle}} 折起也一樣，並在上方至少留 0.8 mm 的鉸節；小鉸節裡的粗銷子會讓尖角從稍低處開始。除了沒有孔的 {{ui:hinge.styleCone}} 和卡夾頂部開口的 {{ui:hinge.styleSnap}}，其他樣式都可以用。用一段線材當銷子時，選擇 {{ui:prop.hingePinless}}，把 {{ui:prop.hingePinDiameter}} 設為你的線材（1.75 mm），並開啟 {{ui:prop.hingePinTight}}：後片的孔每側只比銷子大一半的間隙（至少 0.05 mm），銷子在裡面卡緊不會滑出，前片則以完整的間隙繞它轉動，規則與蓋子的鉸鏈相同。線材插不進去時，加大 {{ui:prop.hingeClearance}}。

{{ui:prop.hingeStyle}}有五個選項：{{ui:hinge.stylePin}}、{{ui:prop.hingePinless}}（為自備銷留的孔）、{{ui:hinge.styleCone}}、{{ui:hinge.styleLiftOff}}和{{ui:hinge.styleSnap}}。選圓錐時，{{ui:prop.hingeConeSize}}決定圓錐從關節長出處的大小；圓錐越大越牢固，預設取能放下的最大值。帶圓錐的鉸鏈沒有銷也沒有孔，所以它的翼板可以和整個關節一樣厚：把{{ui:prop.hingeLeafThickness}}設為關節直徑，翼板就與關節齊平；這樣的鉸鏈最多開啟約 90°，因為厚翼板會相碰。

要用螺絲固定鉸鏈，設定 {{ui:prop.hingeScrewHoles}}：沿軸最多六個孔，孔徑為你選擇的 {{ui:prop.hingeScrewDiameter}}。在 {{ui:prop.hingeScrewHead}} 下，它們預設為 {{ui:hinge.screwCountersunk}}，90° 用於沉頭螺絲，位於鉸鏈合上時朝向另一片的那一面，因此螺絲頭齊平；{{ui:hinge.screwStraight}} 則保持直孔。不設其他數值時，孔平均分配長度並位於每片的中間；{{ui:prop.hingeScrewSpacing}} 與 {{ui:prop.hingeScrewAcross}} 依中心距設定它們，例如為了對上你要替換的購買鉸鏈。每個孔到邊緣、鉸節與下一個孔之間都至少保留半毫米的片；放不下那麼多時就少放，欄位會說明。{{ui:prop.hingeCornerRadius}} 會把兩片的四個外角倒圓。無論有無銷軸，孔與圓角在 STEP 匯出與邊緣工具中都保持精確。

在 {{ui:prop.hingeLeafStyle}} 下，{{ui:hinge.leafFingers}} 讓每個鉸節有自己的指片，寬度與鉸節相同，而不是每側一片整板；兩側的指片像兩把梳子一樣交錯。由於沒有指片位於另一側鉸節的下方，鉸鏈可以完全翻轉，使用 {{ui:hinge.styleCone}} 樣式且指片與鉸節一樣厚（{{ui:prop.hingeLeafThickness}} 達到 {{ui:prop.hingeKnuckleDiameter}}）時，它能平平地合上，一側的指片夾在另一側的指片之間。沒有板把一側的指片連起來：用列印銷軸時它們掛在銷軸上，用錐體或在裝上你自己的銷軸之前，它們是鬆散的零件。把每一側連接到你的模型上，例如一把梳子連到盒子，另一把連到盒蓋，或與模型群組。這時 {{ui:prop.hingeCornerRadius}} 會把指尖倒圓；指片不帶螺絲孔。

{{ui:hinge.leafRaised}} 把前片抬高，使鉸鏈闔上時它平貼在後片上，中間留出 {{ui:prop.hingeClearance}}：它抬高的量為 {{ui:prop.hingeKnuckleDiameter}} 減去兩倍 {{ui:prop.hingeLeafThickness}} 再減去間隙，並且起點離軸稍遠一些，以保持與其他鉸節之間的間隙。這樣的鉸鏈在兩片相碰之前能開啟到遠遠越過平躺的位置：鉸節 6 mm、葉片 1.1 mm 時，低於 0° 約 125°，也就是從閉合算起約 305°，而一般鉸鏈在 84° 左右就會停住。抬高的葉片是懸空列印的，所以要從平台開始為它加支撐。螺絲孔、沉頭與螺帽槽隨它一起移動，闔上時仍朝向另一片。使用 {{ui:hinge.styleCone}} 樣式時，兩片葉片及其間的間隙必須容納在鉸節直徑之內，因此較厚的葉片會被調薄。

## 折疊提把

{{ui:library.section.connections}} 中的 {{ui:shape.foldingHandle}} 是一種可折平的提把，一次列印即組裝完成：一根橫桿兩端各有一條臂，每條臂末端是一個圓形軸眼，繞著旁邊支座伸出的銷軸轉動。它以折疊狀態產生。支座和銷軸立在面上，提把懸在其上方 {{ui:foldingHandle.play}} 的高度，就像切片軟體在零件和支撐之間留下的縫隙：列印後向上推一次，它就會脫開並轉動。在它的卡片中可以設定 {{ui:foldingHandle.span}}（兩臂之間的空間）、{{ui:foldingHandle.reach}}（從銷軸到橫桿外側）、{{ui:foldingHandle.grip}}、{{ui:foldingHandle.armWidth}}、{{ui:foldingHandle.thickness}} 和 {{ui:foldingHandle.pin}}；銷軸會保持夠細，讓軸眼保留 1.2 mm 的環。{{ui:foldingHandle.play}} 是每根銷軸周圍、每個軸眼旁邊以及折疊提把下方的縫隙，起始為 0.3 mm；如果你已量測過印表機的間隙，提把會以它為起點。

在 {{ui:foldingHandle.mount}} 下，{{ui:foldingHandle.mount.external}} 把支座放在你拖放提把的面上：將它與主體群組，支座就會與主體連成一體，而提把保持活動。{{ui:foldingHandle.mount.recessed}} 把提把放進自帶的托槽：底板和邊框圍成一個凹槽，折疊的提把躺在其中，頂面與邊框齊平，橫桿前留有放手指的空間。卡片會顯示托槽的尺寸：把它沉入同樣厚度的壁中，或用方塊孔切出同樣大小的開口再放入托槽。每次修改都會繞著銷軸重新產生提把，所以它會留在原處。

## 彈性關節（Flexi）

{{ui:editor.tool.flexi}} 把一個扁平的實體變成可以活動的小玩偶，例如魚、蛇或龍，一次列印成型（print-in-place）。實體由你自己畫或搭建，例如用草圖或擠出的 SVG。工具沿實體長度橫向把它切成若干節，並在每個切口處加一個關節：一節帶著一根直立的軸，中間比上下兩端粗，下一節帶間隙地把它包住。這樣關節既能卡住又不會黏連，所有斜面都是 45°，不需支撐即可列印。各節之間留出一道楔形缺口，寬度對應各節向兩側擺動的角度。

選取實體（多個部件會合併，其中的孔會被減去），按下 {{ui:editor.tool.flexi}}。在視窗中設定沿哪一邊切分（{{ui:flexi.axis.auto}} 取較長的一邊）、{{ui:flexi.joints}} 的數量、{{ui:flexi.clearance}}（一般 0.4 mm 即可）以及 {{ui:flexi.swing}} 的角度。關節大小會依實體自動決定；取消 {{ui:flexi.autoSize}} 後可自己填寫 {{ui:flexi.size}}。取消 {{ui:flexi.evenLinks}} 後可以設定第一個關節離起點、最後一個離終點的距離，例如讓頭部保持為一整塊。關節所在處，實體至少應約 6 mm 高、12 mm 寬；放不下時，視窗會告訴你是哪一個。

把 {{ui:flexi.bend}} 設為 {{ui:flexi.bend.fold}} 後，各節改為上下翻折，就像柔性鑰匙圈、彩蛋或手環上的條帶。每個切口會變成一個平躺著橫穿物件、位於一半高度的鉸鏈：三個或五個並排的鉸節，輪流屬於兩側的兩節，其中一節的每個鉸節上都有一個 45° 的錐體，伸進另一節相鄰的鉸節裡。鉸節旁邊的切口從側面看是一個 V 形，張開的角度由 {{ui:flexi.fold}} 決定。鉸鏈的尺寸取自物件的高度，因此這裡不需要設定關節大小；放鉸鏈的位置物件至少應高 3.5 公釐（5 公釐以上更牢固）、寬約 12 公釐。

結果是一組關節節段（網格）的組合，照擺放的樣子直接列印。如果不滿意切分，復原後換別的數值再試。先用兩三個關節試印一次，就能看出間隙是否適合你的印表機。

## 滾花

{{ui:shape.knurl}} 是四周佈滿溝槽的圓形握持面，用於旋鈕、撥輪與工具握把。在 {{ui:prop.knurlPattern}} 下選擇 {{ui:knurl.straight}}（沿軸線的溝槽，像控制旋鈕）、{{ui:knurl.diamond}}（兩排斜向溝槽交叉成小菱形），或 {{ui:knurl.round}}（沿軸線的溝槽與凸脊形成柔和的圓弧波浪，握感舒適而沒有銳利稜線）。圓弧溝槽保持淺於半個節距，否則凸脊會在根部鼓起；深度過大會自動退讓。你設定 {{ui:prop.diameter}} 與 {{ui:prop.height}}、{{ui:prop.knurlCount}} 的數量與 {{ui:prop.knurlDepth}}；交叉滾花還要設定相對軸線的 {{ui:prop.knurlAngle}}。{{ui:prop.knurlChamfer}} 以 45 度切開兩端，像車削的旋鈕；0 則保持尖銳。

直紋與圓弧滾花是精確實體，所以邊可以斷開與倒圓。交叉滾花仍是網格，因為當作精確實體時，30 條溝槽要計算將近一分鐘。要給軸上的旋鈕用，把滾花與一個孔群組，例如設為螺紋孔的 {{ui:shape.thread}}。淺於 0.4 mm 的溝槽幾乎沒有印表機能乾淨印出，而且 layerling 不會讓它們沿握持面間隔小於 0.8 mm：細的握持面得到的溝槽更少。

## 燕尾

{{ui:shape.dovetail}} 是一種兩個零件相互扣住、只能從側面滑入的接頭。你設定寬端的寬度、{{ui:prop.dovetailNeckWidth}} 與燕尾的長度。為另一側複製燕尾，並把副本設為孔：{{ui:prop.dovetailClearance}} 就會給出一點間隙，讓接頭列印後不會卡死。

> **提示：** 群組時，螺紋孔會切入與它重疊的零件。所以把它稍微放進材料裡，而不是只貼著表面。

## 淚滴孔

側放的孔列印時頂部會形成橋接，而橋接會下垂。因此 {{ui:shape.teardrop}} 頂部有一個尖點：每一層都支撐在下一層上，孔不需支撐就能印得夠圓。把 {{ui:prop.teardropDiameter}} 設為孔的尺寸，M3 螺絲約 3.4 mm，並讓 {{ui:prop.teardropLength}} 長到足以穿透零件。{{ui:prop.teardropTipAngle}} 為 90°，所以兩側在 45° 相接。大多數印表機都能乾淨處理；尖端越平需要越多高度，越陡則越省高度。

把淚滴孔設為孔，並與零件群組。其長度沿深度方向，尖端朝上。要在另一個方向開孔，就讓它繞垂直軸旋轉 90°。要一次做出許多孔，可在{{ui:holePattern.title}}中選擇孔形{{ui:holePattern.form.teardrop}}。

側放的**螺紋孔**同樣會在頂部下垂。給它配一個自己的淚滴孔：新增一個 {{ui:shape.teardrop}} 孔，其 {{ui:prop.teardropDiameter}} 為螺紋芯部，即螺牙讓出的直徑（M10 約 8.4 mm），長度與螺紋孔相同，然後同時選取兩者。點擊 {{ui:editor.tool.align}}，讓它們在中央對齊——淚滴孔的中心是其圓部的中心，而不是含尖端外框的中心，所以兩個圓彼此重合——再把兩者與零件群組。螺紋照常切出，尖端打開孔的頂部，因此不需支撐即可列印。

## 接頭開孔

電子產品外殼需要為線材留開孔。{{ui:shape.port}} 就是這種開孔：一個橫放、帶圓角的挖空體。在 {{ui:prop.portPreset}} 中選擇接頭（{{ui:port.usbC}}、{{ui:port.microUsb}} 或 {{ui:port.usbA}}），它就會取得該接頭的尺寸，並在每邊多留約 0.25 mm 間隙。{{ui:port.usbCPlug}} 用於裝在壁後方的接頭，插頭外殼需要伸進來。寬度、高度和 {{ui:prop.portCorner}} 都可以手動修改，此時清單會顯示 {{ui:port.custom}}。{{ui:port.hdmi}}、{{ui:port.miniHdmi}}、{{ui:port.microHdmi}}、{{ui:port.displayPort}} 和 {{ui:port.miniDisplayPort}} 像接頭本身一樣把下方的角斜切掉，DisplayPort 只切左下角；{{ui:port.rj45}} 適用於網路接頭。這些尺寸來自廠商建議的面板開孔和 VESA 圖紙。 {{ui:prop.portClearance}} 會在此基礎上在每一側再加間隙，清單仍顯示該接頭：列印的盒子用 0.2 到 0.5 mm，讓電路板能滑進去。

對於航模電池和馬達，清單裡有{{ui:port.xt30}}、{{ui:port.xt60}}、{{ui:port.mt60}}和{{ui:port.mpx}}，橫放，四周比插頭大約寬 0.25 mm，讓插頭能穿過——尺寸取自 Amass 和 Multiplex 的圖紙。{{ui:port.dsub9}}是序列埠（RS-232 或 RS-485）插頭的面板開孔，兩側像插頭一樣傾斜。它的兩個螺絲孔（3.18 mm）一併帶上，相距 24.99 mm，位於開口的中間高度：開口和孔是一個群組，會一起移動和旋轉，與牆壁成組後三者一起被切開。

對於 Anderson Powerpole（PP15、PP30 和 PP45），清單裡有{{ui:port.powerpole1}}到{{ui:port.powerpole4}}：外殼並排拼插，每極 7.9 mm，留出燕尾榫凸舌的位置，四周約有 0.25 mm 餘量——尺寸來自 Anderson 的圖紙。

它預設為挖空體，朝向前方。把 {{ui:prop.portDepth}} 設得比壁厚稍大，移到電路板上接頭所在的位置，再與外殼組合。用於側壁時，繞垂直軸旋轉 90°。

### 單板電腦

{{ui:shape.sbcBoard}} 是依實際尺寸製作的單板電腦，用來圍繞它設計外殼：帶四個安裝孔的電路板，以及各自上色的元件：輪廓各異的插座——兩端圓形的 USB-C、下角切掉的 HDMI 插座——帶開口的 USB 與網路外殼、帶圓形套環的音訊插孔、每針一個圓點的排針、作為方塊的較大晶片。在 {{ui:sbcBoard.board}} 下選擇：Raspberry Pi 5、4 Model B、3 Model B+ 或 Zero 2 W、BIGTREETECH Pi V1.2，或小型 ESP32 板之一：Seeed Studio XIAO ESP32-C6、ESP32-C3 Super Mini 或 ESP32-C6 Super Mini——這些沒有安裝孔，USB-C 在右端，郵票孔接腳顯示為圓點。兩塊 Super Mini 沒有廠商圖紙；它們的尺寸來自社群發布的模型，全部是估計值。或者選擇一塊微控制器板：Adafruit ESP32-S3 Feather、Arduino UNO R3、Arduino MEGA 2560 Rev3、Arduino Nano 或 LOLIN (WEMOS) D1 mini V4.0.0——它們的 USB 插座在左端，與廠商自己的 PCB 檔案一致，UNO 與 MEGA 保留其階梯狀輪廓。Feather 的高度來自 Adafruit 的 3D 模型；Arduino 的檔案沒有給出高度，所以 UNO、MEGA 與 Nano 上的高度是估計的。D1 mini 依 Wemos 的尺寸圖製作，不含它的兩個安裝孔；其元件的尺寸與高度是估計的。Raspberry Pi Pico、Pico W、Pico 2 與 Pico 2 W 來自 Raspberry Pi 自己的 3D 模型，micro-USB 在左端；Pico 2 W 沒有自己的模型，沿用 Pico W 的元件，屬於估計。接著是兩塊相機板：ESP32-CAM（AI-Thinker）及其下方的 ESP32-CAM-MB USB 燒錄板，以及帶 USB-C 的 nulllab ESP32-S3-CAM；兩家廠商都沒有給出元件的位置與高度，所以是估計的，ESP32-CAM 上的 microSD 卡槽是邊緣的一個接頭。在這兩塊板上，「相機鏡頭向上穿過蓋子」會讓鏡頭依「向上延伸」的長度向上穿過蓋子。最後是帶 WROOM 模組的 ESP32 板：樂鑫的 ESP32-DevKitC V4（38 針），依樂鑫自己的尺寸圖製作；以及無品牌販售的 30 針 ESP32 DevKit V1，依一份公開的實際尺寸圖製作，因此全部是估計值。在每塊帶按鈕的板上，「按鈕延伸」（初始為 0，最大 100 mm）讓 RESET、BOOT 與電源按鈕沿按壓方向延伸：向上穿過蓋子；Pi 5 的電源按鈕與 D1 mini 的 RESET 從側面按壓，則穿出側壁。帶 USB-C 與 HDMI 的前邊緣朝向你。輪廓與孔來自廠商的圖紙與模型；沒有圖紙給出的高度是估計的。

電路板顯示其螺絲柱應放在哪裡，以及外殼需要多高。對於開口，在 {{ui:sbcBoard.clearance}} 下給接頭留出餘量——列印外殼用 0.2 到 0.5 mm——把電路板的副本設為孔，放到電路板在外殼中的位置並與外殼群組：邊緣的每個接頭都會在壁上切出它的開口。真實接頭只伸出電路板 1 到 3 mm，比許多壁都薄：{{ui:sbcBoard.reach}} 讓邊緣的每個接頭在其一側再向外伸出這麼多，從而完全切穿——比壁厚稍多一點。換一塊板或改變設定會在原位重新產生它。每塊板都以同樣的方式使用這兩個設定。

microSD 卡槽也是左邊緣的接頭，位於電路板下方（Zero 2 W 上在上方），因此延伸量會切出卡穿過壁的通道；這時電路板立在卡槽上，比其底面低 1.4 mm。排線也可以引出：{{ui:sbcBoard.ribbonUp}} 讓攝影機、顯示器與 PCIe 接頭向上穿過蓋子開口，{{ui:sbcBoard.ribbonSide}} 讓每個接頭的開口沿其長邊——排線離開的方向——延伸到較近的邊緣，再加上延伸量；在 Raspberry Pi 5 上，攝影機與顯示器排線從 PCIe 一端引出，三個開口上下疊放，在 Pi 4 與 3 B+ 上攝影機的開口在顯示器的上方。{{ui:sbcBoard.gpioUp}} 讓排針向上穿過蓋子，用於 HAT 或杜邦線。向上的部分會伸出其頂部 {{ui:sbcBoard.upReach}}，至少 20 mm，並在周圍留出餘量。

## 沉頭孔與錐形沉頭孔

螺絲頭常常不該凸出。{{ui:shape.counterbore}} 為內六角螺絲（DIN 912）切出圓形沉頭孔，{{ui:shape.countersink}} 為沉頭螺絲（DIN 7991）切出錐形沉頭孔。兩者都以頭部一端朝上：{{ui:prop.screwHoleHead}} 是沉頭孔或錐面的直徑，{{ui:prop.screwHoleShaft}} 是其下方的孔，{{ui:prop.screwHoleLength}} 是總長度。沉頭孔上你設定 {{ui:prop.screwHoleHeadDepth}}，錐形沉頭孔上設定 {{ui:prop.screwHoleAngle}}（90° 適合沉頭螺絲）。預設值適合 M3 螺絲。

{{ui:shape.doubleCountersink}} 是兩面都倒角的孔，用於正面與背面都要整潔的板件。它在形狀庫裡沒有獨立項目：取用 {{ui:shape.countersink}}，並在其屬性中開啟 {{ui:prop.screwHoleBothSides}}（本身就是雙面錐形沉頭孔的實體已顯示該開關開啟）：兩端各有一個錐面張開到 {{ui:prop.screwHoleHead}}，中間是 {{ui:prop.screwHoleShaft}}。你照舊設定 {{ui:prop.screwHoleAngle}} 與 {{ui:prop.screwHoleLength}}。如果孔太短，容不下兩個完整的錐面，它們會以該角度在中央相接，桿部會比你設定的更寬：10 mm 的頭部、6 mm 的桿部、90° 與 2 mm 的長度，會形成兩個從 10 mm 收窄到 8 mm 的錐面。作為孔，它像其他孔一樣被推穿零件。

把形狀設為孔，並與零件群組。讓它的頂端略高於頭部應貼合的表面，使沉頭孔開口乾淨。要為六角螺帽做沉頭孔，就用六邊的 {{ui:shape.polygon}} 當作孔。 在{{ui:prop.screwHoleSize}}中可選 M2 到 M30（錐形沉孔到 M20），軸徑（ISO 273 中等通孔）、頭部直徑以及深度或角度即依標準設定（DIN 974-1、ISO 15065），長度不變。對於六角柱，{{ui:prop.nutPocketSize}}依 ISO 4032 設定螺帽的對邊寬度和高度，並留 0.4 mm 列印餘量。 錐形沉孔也提供 ASME B18.6.1 的英制規格 #2 至 #14：它們的頭部為 82°，澳洲木螺絲販售時所用的 gauge 規格也是同樣的編號（6-gauge 就是 #6）。

鑽出的盲孔底部不是平的，而是鑽頭尖端留下的錐形（Discussion #621）。{{ui:shape.counterbore}}、{{ui:shape.countersink}}以及設為孔的{{ui:shape.cylinder}}都可以這樣收尾：在{{ui:prop.holeBottom}}中選擇 90°、118°（常見麻花鑽）或 135° 的鑽尖，或選{{ui:holeBottom.drillPointOther}}，再在{{ui:prop.drillPointAngle}}中輸入 60° 到 150° 之間的角度。與圖面相同，深度——圓柱體的{{ui:prop.height}}、螺絲孔的{{ui:prop.screwHoleLength}}——只算到錐形開始的台階處；尖端在它下方，118° 時約為直徑的 0.3 倍，角度下方的一行會寫出具體多深。錐形與孔一樣寬，螺絲孔則與桿部一樣寬。{{ui:holeBottom.flat}}讓孔底保持原樣。實體圓柱體保留平的端面，貫通的雙面錐形沉頭孔也一樣。

長孔讓零件在鎖緊螺絲前仍能稍微移動，方便對齊（Discussion #1531）。在{{ui:shape.counterbore}}、{{ui:shape.countersink}}或{{ui:shape.doubleCountersink}}上開啟{{ui:prop.screwHoleSlot}}：沉頭孔或錐面以及孔身會繞過長孔的兩端，並沿其兩側筆直延伸。{{ui:prop.screwHoleSlotLength}}決定延伸多長；起初與頭部一樣寬，沿寬度方向——要換方向就旋轉該孔。{{ui:prop.screwHoleHead}}和{{ui:prop.screwHoleSize}}只改變頭部，長孔保持不變。長孔沒有鑽尖，和圓孔一樣是精確實體。

沉頭螺絲的頭部與表面齊平。若要沉得更深，可在{{ui:shape.countersink}}上設定{{ui:prop.screwHoleRecess}}（Discussion #1531）：錐面上方會多出一段與頭部同寬的直孔，深度為所設公釐數，{{ui:prop.screwHoleLength}}也包含這一段。{{ui:shape.doubleCountersink}}兩端都有這段直孔。設為 0 時頭部仍與表面齊平；長孔同樣適用，且仍是精確實體。

要去掉沉孔邊緣的銳邊，在{{ui:shape.counterbore}}上設定{{ui:prop.screwHoleChamfer}}（Discussion #1632）：沉孔頂部隨之以 45 度向外展開這麼多毫米。倒角位於{{ui:prop.screwHoleHead}}之外，螺絲頭仍然放得下，並且它始終比{{ui:prop.screwHoleHeadDepth}}淺。設為 0 時邊緣保持原來的銳邊；長槽孔同樣可以使用，並且仍是精確實體。

內六角圓柱頭螺絲按頭部下方的長度販售，沉頭螺絲按含頭部的長度販售。因此{{ui:shape.counterbore}}有第二個欄位 {{ui:prop.screwHoleLengthBelowHead}}（Discussion #1670）：在那裡輸入螺絲長度，會加上 {{ui:prop.screwHoleHeadDepth}} 得到 {{ui:prop.screwHoleLength}}。M3 × 12 的螺絲配 3.2 mm 的沉頭孔，得到長 15.2 mm 的孔。錐形沉頭孔仍只有一個長度。

{{ui:shape.finishingWasher}}（一種裝飾墊圈，Discussion #1131）是放在沉頭或半沉頭螺絲下面的拱形墊圈，用於在木頭或蓋板上顯得整潔。它是實心件，底面平；從較低的邊緣起，拱頂升到座面，座面是承托螺絲頭的錐面，下面是孔。在 {{ui:prop.screwHoleSize}} 下選擇 M2 到 M20：孔是該規格的過孔，座面是該規格的沉頭孔，{{ui:prop.diameter}} 與 {{ui:prop.height}} 由此得出（M3：10.3 × 2.95 mm，M6：16.6 × 4.5 mm）。你也可以自己設定 {{ui:prop.diameter}}、{{ui:prop.height}}、{{ui:prop.centerHole}}、座面頂部的 {{ui:prop.screwHoleHead}} 及其 {{ui:prop.screwHoleAngle}}。它保持圓形，並且是精確實體，因此邊緣工具與 STEP 都能處理它。

## 螺絲柱

{{ui:shape.screwBoss}} 是外殼裡用來鎖固蓋子或電路板的柱子：圓形，從頂部開孔。在 {{ui:prop.screwBossFastener}} 中選擇裝入什麼。{{ui:screwBoss.insert}} 是用烙鐵壓入的黃銅螺帽：{{ui:prop.screwBossSize}} 提供 M2 到 M5 以及 #2-56 到 1/4-20，孔依常見熱熔螺帽的要求（M3：長 5.7 mm 的螺帽用 4.0 mm 孔），比螺帽深一公釐，讓被擠開的塑膠有地方去，柱子約為孔的兩倍粗。{{ui:screwBoss.selfTapping}} 自己攻出螺紋：ST2.2 到 ST4.2（DIN 7981）、2.5 到 5 mm (K25–K50) 的塑膠螺絲或 #2 到 #10，底孔約為螺絲的 0.8 倍，柱子 2.5 倍，孔深約 2.5 個螺絲直徑。{{ui:screwBoss.custom}} 使用你輸入的孔徑和孔深。

{{ui:prop.screwBossHole}}、{{ui:prop.screwBossHoleDepth}} 和 {{ui:prop.screwBossDiameter}} 都可以手動修改；直徑下方會顯示孔周壁厚，如果比固定方式要求的薄會提示。孔與柱子一樣深時為通孔。孔口有一個小倒角，方便螺帽或螺絲進入。{{ui:prop.screwBossGussets}} 從柱子到底面加上兩到六條細肋；{{ui:prop.screwBossReach}}、{{ui:prop.screwBossGussetHeight}} 和 {{ui:prop.screwBossGussetThickness}} 設定它們伸出多遠、多高、多厚。

把螺絲柱立在已薄殼的盒子底面上並與盒子群組；在蓋子上，其上方作為孔的 {{ui:shape.counterbore}} 用來容納螺絲頭。設為孔並與實心零件組合時，它只切出自己的孔——放嵌件或螺絲的孔腔及其倒角——這樣你自己的塊或立柱就得到一個用於嵌件的盲孔；孔從它的頂面開始。列印出來的孔會比圖面略小：先列印一個柱子試試，再把 {{ui:prop.screwBossHole}} 調整零點一兩公釐。

## 卡扣

能扣合的蓋子不需要螺絲。{{ui:shape.snapFit}} 是帶底座的卡鉤及其配對件卡座。{{ui:prop.snapFitPart}} 設為 {{ui:snapFit.both}} 時，兩者都位於扣合後的位置，可以一起放到蓋子和盒子上；{{ui:snapFit.hook}} 或 {{ui:snapFit.catch}} 只產生其中一個。卡齒下方是讓它滑入的斜面，即 {{ui:prop.snapFitLeadAngle}}（30° 容易插入），上方是保持面：{{ui:prop.snapFitRetainAngle}} 為 90° 時永久卡住，45° 時還能拆開。{{ui:prop.snapFitUndercut}} 是卡齒伸到卡座下方的深度，{{ui:prop.snapFitClearance}} 是兩者之間的間隙。

扣合時懸臂會彎曲一個倒扣深度。{{ui:prop.snapFitThickness}} 下方顯示根部的拉伸量：PLA 約 2 % 以上會斷，PETG 和 ABS 可承受約 4 %。懸臂更長或更薄，或倒扣更小，拉伸就更小。這一對的擺放就像在直立列印的盒子裡，蓋子在上：卡鉤掛在底座下面，卡座頂面傾斜 45°，只有與倒扣深度一樣寬的保持面平伸出來，所以在壁上列印不需支撐。

把這一對放在蓋子與盒壁相接的地方：卡鉤底座在蓋子下面，卡座背面貼在盒壁內側。然後用 {{ui:inspector.separateParts}} 把它們分成兩個實體；卡鉤與蓋子群組，卡座與盒子群組。盡量讓蓋子列印時懸臂平躺：直立的懸臂會垂直於層彎曲，更容易斷。

## 搭扣

像相機電池蓋那樣的卡夾搭扣，可以自己裝到任何盒子或蓋子上。{{ui:shape.latch}}由兩根銷釘（各夾在兩塊側板之間）和一個兩端各有卡座、能同時扣在兩根銷釘上的卡夾組成。{{ui:prop.snapFitPart}}選{{ui:latch.both}}時，它按閉合時的樣子擺放，蓋子在上：把它放到壁上，讓盒子和蓋子之間的接縫位於兩根銷釘之間，然後用{{ui:inspector.separateParts}}得到盒子的銷釘、蓋子的銷釘和卡夾。把每根銷釘與它的部件編組。{{ui:latch.pins}}不含卡夾；{{ui:latch.clip}}只有卡夾，按列印時那樣側放。

{{ui:lid.latchWidth}}和{{ui:lid.latchGrip}}與蓋子工具中相同，所以一個卡夾適合所有用這兩個值做的搭扣。{{ui:prop.latchSpacing}}是兩根銷釘之間的距離：更長的卡夾能跨過更厚的蓋子。側板以 45° 伸入壁中，因此在豎直的壁上無需支撐即可列印；蓋子上的側板是倒過來的，適合倒著列印的蓋子。

## 加強肋

{{ui:shape.rib}} 用來加強底面或側壁。作為 {{ui:rib.straight}}，長度、高度和厚度都依你的設定，{{ui:prop.ribTop}} 可以是平的、圓的或倒角的。作為 {{ui:rib.gusset}}，它是把側壁撐在底面上的三角形：{{ui:prop.ribGussetFoot}} 沿底面，{{ui:prop.ribGussetLeg}} 沿壁面向上，兩端都切短一點，方便乾淨地列印。

開啟 {{ui:prop.ribFoot}} 後，加強肋沿整條長度立在一塊薄板上，位於板的中間，板比肋寬（{{ui:rib.gusset}} 的底腳在沿底面的那條邊下方）；薄板讓肋牢牢附著在列印平台或底面上，更薄的肋也能立得住。底腳起初是肋的三倍寬、0.8 mm 厚；{{ui:prop.ribFootWidth}} 依整個寬度計算，所以形狀和底腳一樣寬，{{ui:prop.ribFootThickness}} 從底部往上算。

{{ui:prop.ribFootShape}} 可選 {{ui:rib.footSquare}} 或 {{ui:rib.footOval}}。橢圓形底腳從上面看是一個橢圓，沒有轉角，塑料冷卻收縮時不會從列印平台上翹起。它和底腳一樣寬，長度恰好讓它在肋的兩端仍有肋的兩倍寬，這樣兩端也立在底腳上（三角補強板下方則是半個橢圓，從壁面一直延伸到尖端之外）。底腳比肋的約 2.7 倍還窄時，橢圓會很長：它最長到肋長的 1.5 倍，但絕不會短到讓兩端懸空。形狀會因伸出兩端的部分而變長，肋本身的長度不變。

厚度與壁厚相當或略薄、為線寬整數倍（0.4 mm 噴嘴用 0.8 或 1.6 mm）、高度為厚度幾倍的加強肋，既能加強又不會讓壁面變形。多條排成一列用 {{ui:editor.tool.array}}；把它們與盒子群組。
