---
title: 文字與弧形文字
summary: 以八種字型或自訂字型製作凸起或凹刻的文字，還可以沿圓弧排列，例如硬幣、蓋子或戒指上的文字。
---

## 新增文字

在形狀庫中選擇 {{ui:shape.text}} 並放置。在右側的 {{ui:prop.text}} 欄位輸入要顯示的文字。以下是各項設定：

- **{{ui:prop.font}}：** 提供八種字型：Multilanguage、Sans、Serif、Script、Monospace、Rounded、Stencil（以直線構成的字母）與 Japanese（Zen Maru Gothic）。新文字預設為 Sans。ä、ö、ü、é 等帶重音的字母與 € 符號在每種字型中都有，假名、常用漢字，以及 澤、槇、檜 等姓名中許多罕用漢字也一樣：日文姓名在每種字型與名牌上都能正常顯示。日文字元會在文字第一次用到時才下載（罕用漢字放在第二個檔案，只有文字用到時才下載），因此這類文字會暫時顯示為問號。之後它們會留在電腦上，從此日文也能離線使用。中文也能使用：簡體和繁體漢字（例如 说明书 和 說明書）來自 Resource Han Rounded 字型，存放在另外幾個檔案中，下載方式相同，只下載文字用到的那些。自訂字型會排在最上方，見後面的[自訂字型](#your-own-fonts)。
- **{{ui:nameTag.letterSize}}：** 從上方看字母的大小；{{ui:prop.height}} 決定字母的厚度。
- **{{ui:prop.height}}：** 文字高出表面的距離。
- **{{ui:prop.bevel}}：** 把字母邊緣做成圓角，看起來更柔和。以 {{ui:prop.segments}} 決定分成幾段。
- **{{ui:nameTag.letterEdge}}：** 對字母頂邊做圓角或倒角，就像名牌那樣：{{ui:nameTag.edge.none}}、{{ui:nameTag.edge.round}} 或 {{ui:nameTag.edge.chamfer}}，並設定 {{ui:nameTag.letterEdgeSize}}（初始 0.4 mm，最大不超過文字高度）。它的作用範圍比 {{ui:prop.bevel}} 更廣，但只到筆畫寬度允許的地方：筆畫若比該尺寸的兩倍還窄，邊緣會收成較窄的頂面。底面保持平整，因此單一字母之後還能黏上去。選擇邊緣處理後，它會取代 {{ui:prop.bevel}}。
- **{{ui:prop.textEdgeSide}}：** 選擇邊緣處理後出現：{{ui:prop.textEdgeSide.top}}（預設，底面如上所述保持平整）、{{ui:prop.textEdgeSide.bottom}} 或 {{ui:prop.textEdgeSide.both}}。底部適用於把文字當作孔，從另一個物體中切出凹陷字母：{{ui:nameTag.edge.chamfer}} 與切入深度一樣大時，每個字母會得到一條 V 形槽，即使在側壁上也無需橋接即可列印。筆畫比尺寸的兩倍還窄時，它的切口只是更淺，就像 V 形銑刀那樣；對於立在列印平台上的實心文字，這樣的筆畫會從空中開始，欄位會提示這一點。選擇 {{ui:prop.textEdgeSide.both}} 時，每個邊最多為文字高度的一半。底部的圓角會在列印平台處懸空，所以那裡用 {{ui:nameTag.edge.chamfer}} 列印更乾淨。名牌的各層仍把邊放在頂部。
- **長度：** 一段文字最多可有 250 個字元。字母保持大小，行會依需要變長；要縮短它，就把字母調小。{{ui:nameTag.letterEdge}} 僅適用於不超過 40 個字元的文字，因為更長的文字需要幾分鐘才能算出。
- **尺寸：** 與其他形狀一樣設定這一行的長度與寬度。拖曳控制點或輸入尺寸。
- **{{ui:prop.textSpacing}}：** 在字型原有間距之上再加的字母間距，以字母大小的百分比表示：0 表示維持字型的原始間距，大於 0 時字母分得更開，小於 0 時（最低 -50）更緊密，自訂字型經常需要這樣。字母大小不變，外框會跟著這一行調整，直線文字與弧形文字都一樣。阿拉伯文與希伯來文的字母會相連，不套用此間距。
- **{{ui:prop.textStretch}}：** 初始為關閉：字母維持原有比例並置於外框中央，因此外框拉得比文字所需更寬或更深時，外框仍會大於字母。開啟後，字母會在兩個方向拉伸以填滿整個外框：大寫字母可以變矮或變窄，與 Tinkercad 相同。這適用於直線文字；弧形文字有自己的字母大小。
- **{{ui:prop.textKerning}}：** 根據字母本身的形狀，把彼此間留有過多空隙的字母對（如 AY、AV、LT 或 To）靠得更近，適用於所有字型，包括你自己的字型。新文字預設開啟；在此功能出現之前建立的文字預設關閉，因此已儲存設計中的內容不會移動。字母保持大小，框隨之調整。適用於直排和彎曲文字，不適用於直書文字、阿拉伯文、希伯來文或日文。
- **{{ui:prop.textVertical}}：** 把字母從上到下堆疊，每個字母位於一條直線的中間，用於門框上的標牌或沿筆桿寫的名字。外框變為直立，字母保持大小；{{ui:prop.textSpacing}} 設定它們之間的間距。在弧形文字上，字母沿圓的左側排成一列，每個都直立；{{ui:prop.textInwardColumn}} 把這一列放到右側。

文字一開始是單一實體。若想個別處理每個字母，點擊 {{ui:inspector.separateParts}}。之後每個字母都會成為獨立形狀。

**多行文字：** 一段文字只有一行。要做多行的招牌或銘牌，請打開設定下方的 {{ui:textBlock.title}} 卡片：在 {{ui:textBlock.lines}} 中輸入各行，選擇 {{ui:textBlock.align}}（{{ui:textBlock.align.left}}、{{ui:textBlock.align.center}} 或 {{ui:textBlock.align.right}}）、{{ui:textBlock.gap}} 和 {{ui:textBlock.step}}——設為 80 % 時每行比上一行小五分之一。按鈕會把每行做成上一行下方的獨立文字，使用此文字的字型、高度和填充；第一行佔據此文字的位置。之後每行都可以有自己的大小、字型或顏色。

文字的邊也能倒角或加圓角，直線或弧形文字皆可，見[邊緣倒角與抽殼實體](chapter:edges-and-hollowing)。請使用 0.2 至 0.5 mm 這類小尺寸，因為字母的筆畫很窄。

## 自訂字型

除了八種內建字型，還可以使用任何自訂字型：電腦上的字型檔案，或在 Chrome 與 Edge 中直接使用電腦已安裝的字型。在 {{ui:prop.font}} 底部選擇 {{ui:font.manage}}，會開啟 {{ui:font.title}} 視窗。

- **{{ui:font.addFile}}** 接受 TrueType 檔案（`.ttf`）、OpenType 檔案（`.otf`）或 WOFF 檔案（`.woff`）。也可以直接把檔案拖進視窗。
- **在 Windows 上**，已安裝的字型位於 Fonts 資料夾（`C:\Windows\Fonts`），瀏覽器的檔案對話方塊會隱藏這個資料夾。請改用檔案總管開啟該資料夾，再把字型拖到 {{ui:font.title}} 視窗。僅為你安裝的字型位於 `%LOCALAPPDATA%\Microsoft\Windows\Fonts`，檔案對話方塊也會顯示這個位置。在 Mac 上，字型位於 `/Library/Fonts` 與 `~/Library/Fonts`。
- **{{ui:font.fromSystem}}** 會列出電腦上已安裝的字型。第一次使用時，瀏覽器會詢問是否允許 layerling 讀取這些字型。用搜尋欄位可快速找到字型，點擊即可選用。

若已選取文字，它會立即換成新字型。否則字型會出現在 {{ui:prop.font}} 下的 {{ui:font.customGroup}} 群組中，視窗中的 {{ui:font.use}} 可將它套用到選取的文字。自訂字型的運作方式與內建字型相同：弧形文字、邊緣倒角與圓角，以及 STEP 匯出都照常運作。字型缺少的字母會從 Sans 取用。

### 阿拉伯文與希伯來文

阿拉伯文、波斯文、烏爾都文與希伯來文由右往左書寫：第一個字母在最右邊，在「Name عربي」這類混合文字中，只有阿拉伯文單字會反向排列，數字維持正常方向。阿拉伯字母會依書寫規則與相鄰字母相連，lam-alef 會形成連字。這需要含有這些字母的字型；內建字型並沒有。請新增自訂字型，例如 Windows 上的 Arial、Tahoma 或 Segoe UI，或 Noto Naskh Arabic、Noto Sans Arabic、Amiri 等免費字型。母音符號會附在所屬的字母上。弧形文字、輪廓、剪影、分層與名牌的處理方式都與其他文字相同。

### 各瀏覽器支援的功能

| 瀏覽器 | 選擇字型檔案 | 使用電腦上的字型 |
| --- | --- | --- |
| 電腦上的 Chrome 與 Edge，以及已安裝的 layerling 應用程式 | 可以 | 可以，瀏覽器詢問後即可 |
| Firefox | 可以 | 不行 |
| Mac 上的 Safari | 可以 | 不行 |
| 平板與手機 | 可以，從裝置的檔案選擇 | 不行 |

網頁無法任意讀取已安裝的字型。只有 Chrome 與 Edge 具有這項權限，而且僅限於安全頁面，也就是像 layerling.com 那樣透過 `https` 存取。當 layerling 透過 `http` 執行時，例如架在你自己的伺服器上，或作為家庭網路中的 Docker 安裝，{{ui:font.fromSystem}} 不會出現；這時請從檔案總管把字型拖曳過來。在其他瀏覽器中，請從字型資料夾選擇字型檔案，結果相同。若你在 Chrome 或 Edge 中拒絕了詢問，可以在網站設定中重新允許，入口在位址列左側的鎖頭圖示後方。

layerling 無法讀取 WOFF2 檔案（幾乎總是有 TTF 或 OTF 版本）、字型集合（`.ttc`，一個檔案含多種字型）或彩色 emoji 字型。對於非常大的字型，layerling 取 8000 個字元，先取該字型所對應語言的常用字：簡體中文字型取 GB2312 的字元，繁體中文字型取 Big5 的字元，日文字型取日文漢字。同時適用於簡繁兩種中文的字型則依瀏覽器的語言而定。可變字型會以其預設設定讀取，通常是標準字重。

有些字型（尤其是手寫體與可變字型）會用互相重疊的筆畫繪製字母。layerling 在讀取字型時會把它們合併成單一乾淨的輪廓，讓實體保持可列印。這類字母因此由許多很短的直線段構成，而不是曲線；外觀上看不出來。

### 字型存放位置

自訂字型只存放在**這台電腦的這個瀏覽器**中。其他瀏覽器或其他電腦要等你也在該處新增字型後，才會知道它。清除瀏覽器的網站資料也會一併清除字型。在 {{ui:font.title}} 視窗中，垃圾桶會把字型從瀏覽器移除。你的設計不會因此少掉任何東西，下一節會說明原因。

### 傳遞含有自訂字型的設計

設計**不會儲存字型檔案**，只儲存 A 到 Z、a 到 z 這些用來決定字母大小與間距的字母輪廓，以及其文字所用其他字元的輪廓，也包括歷史記錄較早步驟中的文字。如果文字是「你好 2」，跟著設計走的有拉丁字母、你、好與 2。設計以任何方式儲存都一樣：在瀏覽器中、在你自己的伺服器上、存成 `.lyl` 檔案，以及存到 {{ui:myShapes.title}} 中。

因此：

- **設計在任何地方都能正確開啟**，包括沒有該字型的電腦。文字看起來相同，也能移動、旋轉、縮放與加圓角。
- **新字母需要字型。** 如果沒有該字型的人輸入了設計未帶上的字母，layerling 會用 Sans 繪製。此時 {{ui:prop.font}} 下會把該字型標示為 {{ui:font.fromDesign}}。新增字型檔案後，每個字母都會回來。
- **匯出內容只有幾何。** STL、3MF、OBJ、STEP 與 SVG 只包含實體與輪廓，不含字型。
- **較舊的 layerling 版本**還不認得自訂字型，會以 Multilanguage 繪製這類文字。

**授權：** 字型受著作權保護，其授權條款規定你能如何使用。PDF 檔案從字型帶走的正是內嵌的字母輪廓，大多數授權允許這麼做。設計一律會帶上 A 到 Z 和 a 到 z，而 PDF 通常只保留用到的字母。但有些商業字型連傳遞單一字母都禁止。在把含有自訂字型的設計傳給他人或公開發布之前，請先確認字型的授權。Google Fonts 等免費字型（大多採用 SIL Open Font License）可以放心傳遞。列印零件或匯出的 STL 則無妨：它們已不含字型，只有幾何。

## 凸起或凹刻

- **凸起：** 把文字放在表面上，再與實體群組。文字會從表面凸出形成浮雕。
- **凹刻：** 把文字切換為 {{ui:inspector.hole}}，讓它稍微伸入表面，再與實體群組。字母就會被刻進去。

要在側面加上文字，先把工作平面放到該面上，見[檢視與工作平面](chapter:view-and-workplane)。

## 鏤空模板：字母中間部分的連接橋

文字穿透板時，O、A、B 等字母會失去中間部分：它鬆散地留在字母裡並掉出。{{ui:stencilBridges.title}} 用小連接橋把它固定在板上，就像鏤空模板一樣。

1. 把文字切換為{{ui:inspector.hole}}，讓它穿透板，然後選取兩者，組合與否皆可。
2. 點擊功能區 {{ui:editor.section.splitShape}} 群組中的 {{ui:stencilBridges.title}}，或在選取範圍上按右鍵，或用 [[Ctrl]]+[[K]] 搜尋。連接橋會以橘色顯示在將要放置的位置。
3. 設定 {{ui:stencilBridges.width}} 和 {{ui:stencilBridges.count}}。{{ui:stencilBridges.height}} 從板的厚度開始；較矮的連接橋依 {{ui:stencilBridges.position}} 與板底齊平、位於中間或與板頂齊平。用於噴漆的模板，頂部的連接橋下方會給油漆留出空間。
4. {{ui:stencilBridges.apply}} 把連接橋與板組合在一起。

每個連接橋都是普通的長方體：打開組合即可移動、刪除或自行加入。之後修改文字時，選取組合並再次點擊 {{ui:stencilBridges.title}}；新的連接橋會取代舊的。只是凹刻、沒有穿透的文字不會得到連接橋，因為那裡沒有東西會掉出。對於雷射切割機或繪圖機，DXF 和 SVG 匯出會加入同樣的連接橋，參見[檔案、儲存與分享](chapter:files-and-saving)。

## 輪廓、剪影與加寬

文字不一定要做成實心字母。屬性中的 {{ui:prop.textFill}} 提供與 Tinkercad 相同的選項：

- **{{ui:prop.textFill.filled}}：** 字母維持原樣。
- **{{ui:prop.textFill.outline}}：** 沿字母輪廓畫一條線，一半在輪廓內、一半在外。
- **{{ui:prop.textFill.outer}}：** 沿字母外側畫一條線。
- **{{ui:prop.textFill.inner}}：** 沿字母內側畫一條線。

選擇線條後，清單正下方會出現兩項設定：{{ui:prop.sketchLineWidth}} 設定線條粗細，{{ui:sketch.strokeJoin}} 設定線條如何繞過轉角（{{ui:sketch.strokeJoin.round}}、{{ui:sketch.strokeJoin.bevel}} 或 {{ui:sketch.strokeJoin.miter}}）。較少用的設定在 {{ui:inspector.more}} 之下：{{ui:prop.sketchSilhouette}} 會略去 O、A 或 e 中的孔，{{ui:prop.textWider}} 則讓字母保持實心，並沿四周以線寬加粗；相觸的字母會連成一體。

使用外側線、置中線條或「加寬」時，文字外框會變大，而字母大小維持不變。{{ui:prop.bevel}} 與 {{ui:prop.segments}} 僅適用於實心字母。

## 分層與名牌

多色列印用的名牌是分層的文字：最上層是字母，下面是用第二種顏色、稍微加寬的相同文字，最底層則是第三種顏色、沒有孔的底板。layerling 一鍵就能完成：

- **新名牌：** 在形狀庫中選擇 {{ui:shape.nameTag}} 並放置。它會顯示白色「Name」字母，搭配紅色邊框與深色底板。
- **從文字製作：** 選取文字，點擊其設定最上方的 {{ui:nameTag.makeLayers}}。

名牌的所有設定都在設定最上方的 {{ui:nameTag.title}} 卡片中：

- **{{ui:prop.text}}** 與 **{{ui:prop.font}}**，也包含自訂字型。名牌會隨文字增長。
- **{{ui:nameTag.letterSize}}：** 大寫字母的高度，單位為 mm。所有分層都會跟著調整並保持對齊。
- **{{ui:iconTag.iconWidth}}：** 成品牌子最寬處的寬度（不含鑰匙圈掛耳），單位為 mm。字母會隨之變大或變小；某一層的額外寬度不會改變字母。弧形、拉伸和直排文字沒有此欄位。卡片下方的一行會顯示{{ui:iconTag.finishedSize}}（含掛耳）。
- **{{ui:nameTag.logo}}:** 放在字母旁的公司或社團標誌，例如用於胸牌。點擊 {{ui:nameTag.logoAdd}} 並選擇 SVG、PNG 或 JPG 檔案；圖片會像圖示牌那樣被描摹。{{ui:nameTag.logoPlace}} 把它放在字母的 {{ui:nameTag.logoPlace.left}}、{{ui:nameTag.logoPlace.right}} 或 {{ui:nameTag.logoPlace.top}}，{{ui:nameTag.logoSize}} 以毫米設定它較長的一邊。標誌以單一顏色列印，在 {{ui:nameTag.layers}} 中字母下方有自己的一行，高度與字母相同；下面的各層把字母和標誌一起包住，成品寬度也算上標誌。僅限直排文字，不適用於直書或彎曲文字。
- **{{ui:prop.textVertical}}：** 把名牌立起來，字母上下排列，所有層一起跟隨。
- **{{ui:nameTag.layers}}：** 每個分層一列，由上往下排列。每列包含顏色（點擊色塊）、該層比字母寬出多少、高度，以及 {{ui:nameTag.noHoles}}，用來填平 O、A 等字母中的孔。{{ui:nameTag.corners}} 設定加寬的分層如何繞過字母轉角：{{ui:nameTag.corner.round}}、{{ui:nameTag.corner.bevel}} 或 {{ui:nameTag.corner.miter}}。最上面一列就是字母本身。**+** 會在底部新增一層，**–** 會移除最底層。名牌可有二到六層。點擊色塊會在該列下方開啟基本顏色；其中的 {{ui:inspector.custom}} 是瀏覽器內建的選色器。
- **{{ui:nameTag.keyring}}：** 在底層加上一個末端為圓形的直舌片，並開一個鑰匙圈孔；舌片會隨孔一起變大。預設的 3 mm 孔會做出寬 6.5 mm、外伸 6.75 mm 的舌片，孔緣距底層邊緣 2 mm。選擇 {{ui:nameTag.keyringDiameter}} 與 {{ui:nameTag.keyringSide}}：{{ui:nameTag.side.left}}、{{ui:nameTag.side.right}} 或 {{ui:nameTag.side.top}}。{{ui:nameTag.side.free}} 會把孔從名牌上拿開，並在旁邊放一個獨立的 {{ui:nameTag.keyringTab}}，顏色和高度都與底層相同：這是一般形狀，你可以用控制點把它移到名牌需要的任何位置並旋轉。放好後，其屬性中的 {{ui:nameTag.keyringTabFix}} 會把它併入最近的名牌，就固定在目前位置：孔會穿過它到達的每一層，耳片併入底層，而文字或尺寸改變時，兩者都會留在字母的該轉角處。{{ui:nameTag.side.free}} 會把舌片放回原位，讓你再次移動它。孔會穿過它接觸的每一層；改變文字、字母大小或字型時，舌片也會跟著移動。{{ui:nameTag.keyringAlong}} 會讓舌片沿所在邊上下移動（在頂邊上則是左右移動），直到即將離開該邊為止；0 表示中央。當邊的中央正好遇到空隙時（例如 J 旁邊），可以用它把舌片移到字母伸出的部位。
- **{{ui:nameTag.letterEdge}}：** 對頂層字母的頂邊做圓角或倒角，就像列印出的名牌那樣收邊：{{ui:nameTag.edge.none}}、{{ui:nameTag.edge.round}} 或 {{ui:nameTag.edge.chamfer}}，並設定 {{ui:nameTag.letterEdgeSize}}（初始 0.4 mm，最大不超過層高）。它適用於所有字型與文字。這個邊是字母網格的一部分，因此邊工具會把這類文字當作網格處理，對如此精細的文字負擔很重；請改在這裡選擇邊緣處理。
- **{{ui:nameTag.flush}}：** 把字母和邊框嵌入最底層，使所有顏色終止於同一個平面；列印時讓這一面朝下貼在列印板上。最底層是承載層：它的高度就是整個標牌的厚度。{{ui:nameTag.flushDepth}} 決定上面各層嵌入多深，所有層一起，初始為 0.8 公釐，對大多數 PLA 足夠；更透光的線材（PETG、部分白色）需要更深，請先列印一個試件。開啟時，上面各層的高度顯示為灰色。在 STEP 匯出中，這些層是網格。
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}：** 卡片頂端的切換開關。{{ui:tagBack.back}} 在底面加上文字，例如鑰匙遺失時用的電話號碼或電子郵件：按 Enter 換行，各行置中，{{ui:tagBack.size}}、{{ui:tagBack.depth}} 和 {{ui:tagBack.fill}} 決定外觀。字母嵌入最底層並做鏡像處理，把牌子左右翻面時讀起來是正的；選擇 {{ui:tagBack.back}} 時牌子會在原位翻面顯示，列印板和視角保持不變。開啟 {{ui:tagBack.fill}} 後，一個同色的獨立零件把字母填平；在 3MF 中它是單獨的零件和顏色。單獨一行一律保持在正中；兩行或更多行在中間放不下時，會向上或向下移動。仍放不下時，字母會縮小，最小到 2.5 mm，卡片會標示實際高度；此時 {{ui:tagBack.size}} 是上限。只有縮到 2.5 mm 仍放不下的部分，才會在距邊緣 1 mm 處被截掉，卡片會提示。在 {{ui:tagBack.font}} 中可以替背面另選字型；名牌背面在沒有另選時沿用名牌的字型（第一個選項是 {{ui:tagBack.fontSame}}）。當手寫字型讓電子郵件地址太寬時，背面改用簡潔的字型會有幫助。弧形文字沒有背面。

![翻過來的名牌：卡片的「背面」一側，有電話號碼和電子郵件地址，文字凹入底面。](shot:name-tag-back)

每次變更都會立即顯示。名牌是一個綁定：它會整體移動，而每一層仍是各自獨立、各有顏色的實體，切片軟體進行多色列印正需要如此。要對某一層的邊做圓角或倒角，點擊 {{ui:group.editBundle}} 並選擇該層，見[邊緣倒角與抽殼實體](chapter:edges-and-hollowing)。

### 一次製作多個名牌

在 {{ui:textLayers.names}} 中輸入姓名，每行一個，最多一百個。下方按鈕會顯示將製作多少個名牌，例如「製作 12 個名牌」。每個名牌都有相同的分層、字母大小與鑰匙圈孔，而且各自是獨立物件；它們會在第一個名牌下方分成數列排列，間距 5 mm。一般文字的設定較下方也有姓名清單。

## 圖示牌

圖示牌是相同的名牌，只是以 SVG 圖示取代字母：一顆心、一朵雲、社團標誌。最上層是圖示，下面是用第二種顏色、稍微加寬的相同輪廓，最底層則是沒有孔的底板。

- **新圖示牌：** 在形狀庫中選擇 {{ui:shape.iconTag}}。會開啟一個小視窗：點擊 {{ui:iconTag.browse}}，選擇 SVG、PNG 或 JPG 檔案，確認圖片，輸入圖示牌的 {{ui:iconTag.width}}（最寬處，不含鑰匙圈耳片），再點擊 {{ui:iconTag.ok}}。圖示牌會立在平台中央，分層與新名牌相同。
- **從草圖實體：** 匯入的 SVG，或你自己畫的草圖，其設定最上方有 {{ui:nameTag.makeLayers}}。

設定最上方的 {{ui:iconTag.title}} 卡片包含：

- **{{ui:iconTag.replace}}：** 把另一個檔案（SVG、PNG 或 JPG）的圖示換到圖示牌上；分層與寬度維持不變。
- **{{ui:iconTag.iconWidth}}：** 成品圖示牌最寬處的寬度（不含鑰匙圈耳片），單位為 mm。圖示和最底層以上的各層會跟著調整並保持對齊；某層加寬時圖示會變小，圖示牌不會變寬。
- **{{ui:nameTag.layers}}：** 各列與名牌相同——顏色、加寬多少、{{ui:nameTag.corners}}、高度與 {{ui:nameTag.noHoles}}，以及 **+** 與 **–**，二到六層。最上面一列就是圖示本身。
- **{{ui:nameTag.flush}}** 和 **{{ui:nameTag.flushDepth}}：** 與名牌相同：圖示和邊框嵌入最底層，所有顏色終止於同一個平面。
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}：** 與名牌相同：在底面加上文字，例如電話號碼。
- **{{ui:nameTag.keyring}}：** 與名牌相同：穿過每一層的鑰匙圈孔，底層在圖示之外有一個末端為圓形的舌片。{{ui:nameTag.keyringDiameter}} 與 {{ui:nameTag.keyringSide}} 選擇大小與位置；{{ui:nameTag.side.free}} 會產生獨立舌片，與名牌相同。舌片是依圖示輪廓製作，因此輪廓很不規則的圖示請確認它與底板相接的位置。{{ui:nameTag.keyringAlong}} 會讓舌片沿所在邊移動，與名牌相同。
- **{{ui:iconTag.count}}：** 想要幾個圖示牌，1 到 100。{{ui:iconTag.fill}} 會依設定中所選印表機的列印平台計算，小標誌可以排滿一整個平台。下方按鈕會製作出來，間距 5 mm，以平台中央為中心排列；第一個就是圖示牌本身。

SVG 需要封閉輪廓；只有開放線條的圖形無法做成圖示牌。填充為線條的草圖實體會保留線條：該線條圍出的區域就是圖示。

**圖片（PNG 或 JPG）** 會被描摹成輪廓，預覽會顯示該輪廓。在 {{ui:iconTag.part}} 下選擇要由 {{ui:iconTag.part.dark}} 還是 {{ui:iconTag.part.light}} 成為圖示；初始是背景以外的部分。透明像素永遠不屬於圖示。只含一張圖片的 SVG（例如 Inkscape 儲存匯入的點陣圖）也會以相同方式描摹。輪廓會跟著像素走，因此小圖片的邊緣會較粗糙：幾百像素以上的圖片效果最好。{{ui:iconTag.replace}} 會取圖片中背景以外的部分。

## QR Code

QR Code 會把文字或網址變成手機相機可讀取的圖案：招牌上連到你商店的連結、杯墊上的 Wi-Fi 名稱、鑰匙牌上的電話號碼。

在形狀庫中選擇 {{ui:shape.qrCode}}。會開啟一個視窗，游標已經在文字欄位中：

- **{{ui:qrCode.text}}：** QR Code 的內容。按 Enter 建立 QR Code，Shift+Enter 換行。欄位下方會顯示已用掉多少空間；變音符號與其他特殊字母會佔用兩個位元組。文字過長時，欄位會提示。
- **{{ui:qrCode.errorCorrection}}：** L、M、Q 或 H。等級越高，QR Code 局部髒污或刮傷時仍可讀取（L 約 7 %，M 15 %，Q 25 %，H 30 %），但相同文字需要更多模組，因此每個模組會更小。初始選擇 M。
- **{{ui:qrCode.style}}：** {{ui:qrCode.style.code}} 只製作 QR Code 本身，高 4 mm。{{ui:qrCode.style.raised}} 把 QR Code 以 1 mm 高放在 3 mm 厚的白色底板上，成為雙色綁定，這樣多色列印會把 QR Code 印成深色、底板印成淺色。{{ui:qrCode.style.engraved}} 把 QR Code 刻入底板 1 mm 深。
- **{{ui:qrCode.sizeBy}}：** 輸入整個 QR Code 的 {{ui:qrCode.sizeBy.width}}（初始 40 mm）或單一模組的大小；另一個數值會顯示在下方。模組小於 0.8 mm 時會出現警告。這只是 0.4 mm 噴嘴的經驗法則，並非保證：印表機、材料、顏色與手機都會有影響。
- **{{ui:qrCode.quietZone}}：** 掃描器需要 QR Code 四周有一圈四個模組寬的空白區。在底板上，這圈空白區屬於底板；只有底板放在更大的淺色表面上時才可關閉。單獨的 QR Code 本身沒有空白區：請在四周留出空間。
- **高度：** QR Code 的高度；在底板上則是 QR Code 高度或雕刻深度，以及底板厚度。

要做一個訪客掃一掃就能連上網路的 Wi-Fi 碼，在 {{ui:qrCode.text}} 中這樣輸入網路：`WIFI:T:WPA;S:name;P:password;;`，S: 後面是網路名稱，P: 後面是密碼。WPA 也適用於 WPA2 和 WPA3；開放網路寫 `T:nopass`，並省去 P: 部分。如果名稱或密碼中含有 `\`、`;`、`,`、`:` 或 `"`，請在該字元前加一個反斜線。

預覽會顯示 QR Code 完成後的樣子。{{ui:qrCode.ok}} 會把它放到平台中央。

QR Code 與其他實體一樣：可以移動、旋轉、縮放（保持寬度與深度相同，否則 QR Code 會被拉伸）、群組，或把它設為孔並群組進你自己的零件，在那裡刻出 QR Code。縮放會縮放整個 QR Code；每個模組始終保持正方形。

設定最上方的 {{ui:qrCode.title}} 卡片中存有文字。修改後點擊 {{ui:qrCode.regenerate}}：QR Code 會在原處重新建立，寬度維持目前值。錯誤更正、空白區與建構方式維持原本的選擇；若要其他選擇，請從形狀庫新建 QR Code。

列印前先用手機掃描一次，列印後再掃描一次。深色配淺色最易讀取；深色底板上的淺色 QR Code 並非所有手機都讀得到。

## 弧形文字

文字不一定得排成直線，也可以沿硬幣、蓋子或戒指的邊緣排列。為此提供了 {{ui:prop.textCurved}} 設定。

![文字沿圓周排列。所有字母都立在同一條基線上。](shot:curved-text)

開啟後，文字會沿圓周排列。所有字母都立在同一條基線上，與一般文字一樣均勻。共有五項設定：

- **{{ui:prop.textRadius}}**（5 至 500 mm）：字母基線所在圓的半徑。字母保持原位，只改變彎曲程度。
- **{{ui:prop.textLetterWidth}}**（25 至 400 %）：每個字母繪製的寬度，以其本身寬度的百分比表示。小於 100 字母變窄，大於 100 變寬；高度不變，所佔的弧長隨之變長或變短。例如在硬幣上做高而窄的文字。直排文字則用 {{ui:prop.textStretch}} 配合外框達成。
- **{{ui:prop.textFullCircle}}：** 讓文字繞滿整個圓：字母沿整圈平均分布，最後一個字母與第一個字母之間的間隔和其他字母之間的間隔相同。適合日期環（「1 2 3 … 31」）、錶盤或刻度。如果文字中有空格，接合處也會有一個空格。接合處位於文字中點的正對面；旋轉文字即可移動它。字母保持原有大小，只有對圓來說太長的文字才會縮小。未開啟時，文字最多佔圓周的 84 %。不適用於{{ui:prop.textVertical}}。
- **{{ui:nameTag.letterSize}}：** 字母的高度。不再取決於形狀的寬度。
- **{{ui:prop.textInward}}：** 把文字從圓的頂部移到圓的底部。字母的頭部便朝向圓心。
- **{{ui:prop.textFlipped}}：** 只把字母翻面，讓你能從另一側閱讀。文字在圓上的位置不變。

選取文字時，一個細細的藍色圓圈會顯示基線所在的圓，圓心處有一個小十字。它有助於把文字在圓形物體上置中，並找到合適的半徑。它會跟著半徑變化，只是視覺輔助，絕不會成為模型的一部分。

**邊框貼合字母。** 它的大小和中心就是文字的大小和中心，因此尺寸、控制點、對齊以及印表機成型空間的檢查都針對實際列印的內容。閉合成圓的文字（{{ui:prop.textFullCircle}}）以圓心為中心：與圓柱或圓環置中對齊時，會同心地落在上面。拖動控制點時，半徑和字母大小一起變化，文字不會變形。先前儲存的設計中的彎曲文字開啟時使用這個邊框，字母保持原位。 其他任何彎曲文字都可以用設定中的 {{ui:inspector.textCentreOnCircle}} 環繞圓盤或圓環：把文字放到物體上，點擊按鈕，文字會移動到其圓心與該物體中心對齊。

> **提示：** 在圓的頂部，字母立在基線外側；使用 {{ui:prop.textInward}} 時則立在基線內側，頭部朝向圓心。要讓文字剛好落在圓盤上，半徑加上字母大小應小於圓盤的半徑。
