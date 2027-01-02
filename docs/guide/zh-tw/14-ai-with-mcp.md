---
title: 用 AI 建模（MCP）
summary: Antigravity、Claude 或 Codex 等 AI 助手如何在已開啟的編輯器中建立與修改形狀、把形狀群組起來，並為檢視畫面拍照。
---

layerling 內建 MCP 伺服器。MCP 是一種標準，讓 AI 助手能使用其他程式中的工具。透過它，Antigravity、Claude 或 Codex 等 AI 用戶端能看到已開啟的編輯器分頁並在其中工作：建立形狀、修改尺寸、群組、切割、為邊做圓角、讀取場景，以及為檢視畫面拍照。你描述零件，AI 負責建立，你在旁邊觀看，隨時都能接手。

AI 用戶端與編輯器之間的橋接**在你自己的電腦上本機執行**。但請留意：AI 讀取的內容，也就是場景與檢視畫面圖片，會像其他任何輸入一樣，傳送到你的 AI 用戶端供應商。

> **重要：** MCP 橋接只存在於你在自己電腦上啟動的開發伺服器。在 layerling.com 以及採用靜態主機代管的安裝中，它是關閉的。自行架設的副本（例如 NAS 上的 Docker 映像檔）可以用存取權杖開啟；參見下文「NAS 或伺服器上的副本」。

> **最簡單的方法：讓你的 AI 來做。**把這個專案的網址 `https://github.com/henmedia/layerling` 交給你的 AI 助理，然後寫：「我想透過 layerling 的 MCP 伺服器和你一起建立 3D 模型。請在我的電腦上把一切設定好。」它會下載並安裝 layerling，自己連上 MCP 伺服器，準備好後告訴你。這需要一個能在你電腦上工作的 AI，例如 Claude 應用程式的 Code 分頁、Claude Code、Codex、Antigravity 或 Grok Build；瀏覽器裡的聊天無法安裝任何東西。如果不成功，請依照下面的步驟操作。

## 新手逐步指南

你不需要懂任何程式設計。

**或者自己動手，在 Windows 上使用 Claude 應用程式，分五步：**

**1. 安裝 layerling。**開啟開始功能表，輸入 `PowerShell`，然後開啟 Windows PowerShell。複製下面這一行，在視窗中按右鍵貼上，然後按 Enter：

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

它會安裝 layerling 所需的一切，把 layerling 下載到你使用者資料夾中的 `layerling` 資料夾（`C:\Users\<你的使用者名稱>\layerling`），並在瀏覽器中開啟。第一次需要幾分鐘。

![已貼上這一行的 Windows PowerShell。按 Enter 就開始了。](still:ai-quickstart-powershell)

**2. 讓 layerling 保持執行。**只要 PowerShell 視窗開著，layerling 就在執行，而 AI 只能在它執行時建立模型。下次改為按兩下桌面上的「Start layerling」。

**3. 安裝 Claude 應用程式。**安裝 Windows 版 Claude 應用程式並登入。下一步用到的 Code 分頁屬於 Claude 的付費方案。

**4. 在 Code 分頁中開啟 layerling 資料夾。**在 Claude 應用程式上方切換到 Code，選擇你使用者資料夾中的 `layerling` 資料夾作為工作資料夾。layerling 已內建 Claude 找到其工具所需的一切。如果 Claude 詢問是否可以使用此資料夾的 MCP 伺服器「layerling」，請允許。

**5. 告訴 Claude 要建立什麼。**例如：「使用 layerling 工具，幫我建立一個直徑 60 mm、高 40 mm、壁厚 2.5 mm 的圓盒。」如果沒有開啟編輯器，Claude 會在你的瀏覽器中開啟一個，在其中一步步建立盒子，並拍圖檢查自己的工作。你在一旁觀看，隨時可以自己修改任何內容。

**在 Mac 上**步驟相同，只有以下不同。第 1 步：開啟「終端機」App（按 Cmd+空白鍵，輸入 `Terminal`，按 Enter），貼上下面這一行並按 Enter：

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

如果缺少 Git 或 Node.js，它會告訴你需要安裝什麼（macOS 會在視窗中提供 Git，Node.js 可從 nodejs.org 下載安裝程式）；裝好後再執行同一行。第 2 步：桌面上的捷徑同樣叫「Start layerling」。第 3 步：安裝適用於 Mac 的 Claude App。

> **提示：**如果有什麼不正常，把你看到的情況告訴 Claude。它能讀取錯誤，通常會自己修復。如果編輯器裡沒有任何動靜，先檢查 layerling 是否仍在執行（第 2 步）。

## 設定

請先試試本章開頭最簡單的方法：把專案網址交給你的 AI，讓它把一切設定好。下面的步驟用於手動設定，或在那樣不成功時使用。

1. 從 [GitHub](https://github.com/henmedia/layerling) 取得 layerling，並在專案資料夾中以 `npm run dev` 啟動。必須安裝 Node.js。在 Windows 上，README 中的快速開始命令會幫你處理。
2. 開啟一個編輯器分頁，例如 `http://127.0.0.1:3000/?editor=1`。也可以交給 AI：沒有編輯器開啟時，第一個需要編輯器的工具會啟動瀏覽器並開啟編輯器，然後等待它連線。這對你自己電腦上的 layerling 有效；NAS 或伺服器上的副本則需要你自行開啟編輯器。若要關閉這個行為，請為 MCP 伺服器設定 `LAYERLING_MCP_OPEN_EDITOR=0`。
3. 把你的 AI 用戶端連線到 MCP 伺服器。用戶端會自行以 `node scripts/layerling-mcp-server.mjs` 啟動它。

### Claude Code

無需安裝：專案自帶 `.mcp.json` 來註冊伺服器，以及 `.claude/skills/layerling-mcp-skill` 下的技能。在 Claude Code 中開啟 layerling 資料夾，然後這樣提問，例如：「用 layerling MCP 工具列出我開啟的編輯器，並檢查場景。」

### Claude Desktop

Claude Desktop 不會讀取專案檔案。要在它自己的設定中加入伺服器。可拿專案中的 `docs/mcp/claude-desktop-config.example.json` 當範本，把指令碼路徑換成你電腦上的絕對路徑，然後重新啟動 Claude Desktop。

### Codex

把 `docs/skills/layerling-mcp-skill` 的技能複製到 Codex 的技能資料夾，參考 `docs/mcp/codex-config.example.toml` 把伺服器寫進 Codex 設定，然後重新啟動 Codex。

### Antigravity

Google Antigravity（應用程式，以及命令列工具 `agy`）會自動在專案資料夾的 `.agents/skills/layerling-mcp-skill` 中找到技能。伺服器要寫入 Antigravity 的全域設定 `~/.gemini/config/mcp_config.json`（在應用程式中位於 Customizations › Installed › MCP Servers），以 `docs/mcp/antigravity-config.example.json` 為範本，並填入指令碼在你電腦上的絕對路徑；Antigravity 不會讀取專案資料夾裡的伺服器檔案。接著開始新的對話；如果工具沒有出現，請重新啟動 Antigravity。自 2026 年 6 月起，Gemini CLI 已無法再用於個人 Google 帳號，由 Antigravity 取代。

### Grok Build

Grok Build 是 xAI 的命令列工具（`grok`），它也會讀取專案裡的 `.mcp.json`：在 layerling 資料夾中啟動它，伺服器就已接好。在其他位置，用 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` 加入，並換成你電腦上的完整路徑。網頁上、其應用程式裡或 X 上的 Grok 聊天做不到這一點，因為它無法在你的電腦上啟動任何程式。我們自己還沒有試過 Grok Build。

各用戶端的詳細說明見 [GitHub 上的 README](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill)。

## NAS 或伺服器上的副本

自行架設的副本可以讓 AI 用戶端透過網路驅動它已開啟的編輯器。這項功能預設關閉，因為能驅動橋接的人就能讀取並修改已開啟的設計。在伺服器上，把 `LAYERLING_MCP_REMOTE` 設為 `true`，並把 `LAYERLING_MCP_TOKEN` 設為至少 16 個字元的密鑰（Docker 映像檔寫在 compose 檔案的 `environment:` 下；不需重新建置）。開啟該副本的一個編輯器分頁並保持開啟，然後把位址與同一個權杖交給 MCP 用戶端：`LAYERLING_URL=http://nas:3000` 和 `LAYERLING_MCP_TOKEN=<the token>`。

只有持有權杖的用戶端才能列出或驅動編輯器。編輯器頁面本身不需要權杖，但只有在僅限自家網路使用的位址或名稱下才會被認可（IP 位址、不含點的名稱，或以 `.local`、`.lan`、`.home`、`.internal`、`.localdomain`、`.home.arpa` 或 `.localhost` 結尾的名稱）；若經過反向代理使用真實網域名稱，要寫進 `LAYERLING_MCP_ALLOWED_HOSTS`。請在可信任的網路上使用，跨出該網路時改用 HTTPS。詳情見 README。

## AI 能做什麼

AI 使用的是與你相同的功能，走的也是你在編輯器中操作時的同一條路徑。layerling 新增的功能會立刻有對應的 MCP 動作。工具如下：

| 工具 | 作用 |
| --- | --- |
| `layerling_list_editors` | 列出已開啟的編輯器分頁 |
| `layerling_rename_project` | 為專案命名，和專案名稱旁邊的鉛筆一樣 |
| `layerling_open_editor` | 在你的預設瀏覽器中開啟新的編輯器分頁，並等待它連線（僅限你自己的電腦） |
| `layerling_read_scene` | 讀取場景、選取範圍、單位，以及所有物件的精確尺寸 |
| `layerling_list_objects` | 列出所有物件及其尺寸、位置、旋轉與 id |
| `layerling_select_objects` | 選取物件 |
| `layerling_hide_others` | 隱藏選取或指定物件以外的所有內容，只佔一步復原 |
| `layerling_delete_objects` | 刪除物件 |
| `layerling_move_object` | 把物件移到物件清單中的另一個位置 |
| `layerling_shape_settings` | 提供一種或多種形狀的設定項目及其單位和限制；AI 在設定之前先查詢 |
| `layerling_create_shape` | 建立形狀：方塊、圓柱、文字（也能彎曲）、螺紋、齒輪、草圖實體，以及其他所有形狀。使用 `wheelCompanion` 時，輪胎會附帶相配的輪圈，輪圈則附帶它的輪胎。 |
| `layerling_import_file` | 像匯入視窗一樣匯入檔案：彩色 OBJ 或 3MF 會依顏色各成一個實體，含多個物件的 3MF 則依物件各成一個實體，只有所有顏色合在一起才封閉的實體則成為一個上了色的實體 |
| `layerling_add_font` | 為文字新增自訂字型，支援 TrueType、OpenType 或 WOFF 檔案；字型會留在瀏覽器中，設計只保留 A 到 Z、a 到 z 以及其他用到的字母 |
| `layerling_list_fonts` | 列出內建字型與自訂字型，含 id 與名稱 |
| `layerling_import_mesh` | 把三角網格帶入設計 |
| `layerling_update_object` | 修改尺寸、位置、顏色、名稱、實體或孔，以及構成該形狀的其他所有設定，包括文字的字母邊緣；物件清單中的資料夾 |
| `layerling_align_objects` | 讓物件彼此對齊 |
| `layerling_scale_objects` | 依百分比縮放物件，可一起縮放，或各自在原位縮放，或縮放到 1:87 等模型比例 |
| `layerling_lay_flat` | 讓物件以某個面平放在平台上 |
| `layerling_place_on_face` | 把物件放到另一個物件的面上，斜面也可以，就像 C 鍵 |
| `layerling_perforate_face` | 在平面上或繞圓柱、圓管、孔的側壁切出孔陣列；孔仍會以孔的形式與實體群組在一起 |
| `layerling_thread_insert` | 在平面上或圓柱、圓管的外側壁上做出熱熔螺紋嵌件的孔（M2 至 M8、1/4-20 或自訂尺寸），事先檢查孔旁的壁厚與孔後的深度是否足夠；孔仍會以孔的形式與實體群組在一起；`spots` 可一次做多個：排成一列、排成一圈、沿邊緣、在四個角或繞側壁一圈，還可在另一面做同樣的孔 |
| `layerling_magnet_pocket` | 在平面或圓柱、圓管外壁上為圓形磁鐵（2 × 1 到 12 × 3 公釐或自訂尺寸）挖槽，下方帶較窄的膠槽，檢查方式相同，並在此處貼合的零件上正對著挖同樣的槽；每個槽都是與零件組成群組的孔；`spots` 可一次做多個，用法與螺紋嵌件相同 |
| `layerling_drilling_jig` | 為某個面製作可列印的鑽孔治具：導引孔位於你排好的位置，或位於該面已有的圓孔處，適用於 M2 至 M8、英制螺絲和木螺絲，或你自己的鑽頭；帶有用來定位的擋邊、定位銷或圍邊，需要時可留出鋼製襯套的位置；在圓柱側壁上為鞍形或套筒。實體不會改變 |
| `layerling_sweep_sketch` | 沿著由點構成的路徑，把矩形或圓形斷面掃掠成一個精確實體；封閉路徑會形成圓環 |
| `layerling_push_face` | 把平面推出，或在其中挖出凹槽，也可同時處理同一實體的多個面（`targetFaces`），可設定距邊緣的內縮與轉角半徑；新零件是與實體群組在一起的草圖實體，或搭配 `separate` 成為獨立的自由實體 |
| `layerling_paint` | 為多色列印給實體的部分表面上自己的顏色（上色）：把面填色到銳利邊緣、圓斑、沿路徑的筆刷筆畫、某高度的水平帶、在平面檢視中畫的套索，或填補零散小空隙；橡皮擦、全部清除；隨實體儲存，並在 3MF 中寫成已上色的面；把一種顏色全部換成另一種; 平滑顏色之間的邊界，並把一筆鏡像到實體的另一側 |
| `layerling_support_rib` | 在以一條稜邊傾斜列印的零件下表面下方立一條薄支撐肋，帶一層高的連接橋（支撐肋） |
| `layerling_stencil_bridges` | 用與板群組在一起、寬度和高度可設的連接橋固定文字穿透的板中會掉出的部分（模板連接橋） |
| `layerling_mate_faces` | 把一個物件的面貼到另一個物件的面（面對面或齊平）、將兩個圓面置於同一軸線，或將一個點（或最多三對點）移動到目標點 |
| `layerling_open_group` | 開啟群組，以便逐一修改其中的部件，開啟中的群組內還能再開啟群組 |
| `layerling_close_group` | 再次關閉群組（「完成」）或取消 |
| `layerling_add_to_group` | 不開啟群組就把單獨的物件放進群組 |
| `layerling_take_out_of_group` | 不開啟群組就從群組取出一個零件 |
| `layerling_group_objects` | 群組物件 |
| `layerling_ungroup_objects` | 取消群組 |
| `layerling_boolean_cut` | 用孔切割實體 |
| `layerling_intersect_objects` | 只保留物件共同的部分（交集） |
| `layerling_hull_objects` | 把物件包成一個凸體，就像用收縮膜包住一樣（凸包） |
| `layerling_blend_objects` | 讓物件之間以圓潤的填充平滑地融為一體（融合） |
| `layerling_make_adapter` | 在兩個實體之間建立轉接件：從一個端面到另一個端面的新實體，實心或帶通道（轉接件） |
| `layerling_cookie_cutter` | 用物件製作餅乾壓模：沿鏡像後的輪廓加上帶刃口的壁與平邊（餅乾壓模）; 或含分離式印章板與握把的鏤空切模（`stamp: true`） |
| `layerling_flexi_joints` | 把扁平實體切成數節，加上一體列印、可左右擺動或上下摺動的可撓關節（可撓關節） |
| `layerling_jigsaw_puzzle` | 把任何輪廓的扁平實體切成拼圖片，保留顏色和凸起部分，並可視需要加上托盤和背面編號（拼圖） |
| `layerling_make_lid` | 為頂部開口的實體製作蓋子：壓入式、外罩式或平蓋，可選配合度並視需要加上磁鐵（蓋子） |
| `layerling_make_mold` | 從原型製作模具或沖模：用於澆注的兩半式模具（也可分成四塊、從分模縫澆注並帶燭芯孔）、矽膠澆注框、帶外殼的矽膠皮模、用於容器的帶芯模具、用來澆注模具兩半的兩個外殼、帶列印模盒的多塊石膏注漿模、開放式模具，或用於薄片的壓頭與凹模；並回覆所需的調配量（模具與沖模） |
| `layerling_bar_between_points` | 在兩點之間產生一根桿，即一個圓柱體，可指定直徑和超出每個點的長度（沿量測產生桿） |
| `layerling_make_cable_channel` | 在實體中從入口到出口開出一條圓形纜線通道，自行以平緩彎角找出路徑（纜線通道） |
| `layerling_loft_sketches` | 將 2 到 12 個草圖實體連接成放樣，可在輪廓之間直連，也可平滑穿過全部 （草圖間放樣） |
| `layerling_separate_parts` | 把形狀分離成各自的鬆散部件；草圖實體則依輪廓拆成每個輪廓一個實體 |
| `layerling_split_objects` | 用平面把實體或孔切成兩半 |
| `layerling_list_edges` | 列出一個物件真實的 CAD 邊 |
| `layerling_apply_edge_treatment` | 對選定的邊倒角或圓角 |
| `layerling_change_edge_treatment` | 給已有的倒角或圓角換一個尺寸；較新的會重新套用 |
| `layerling_add_moulding` | 沿所選的邊鋪設簷口、踢腳板或邊框，作為獨立的實體 |
| `layerling_hollow_object` | 以均勻壁厚抽殼實體 |
| `layerling_cut_out` | 從一個實體中挖出一個或多個實體使它們配合：零件保留（`partId` 或 `partIds`），依間隙放大的副本從另一個實體中減去；使用 `keepBoth`（僅限單一零件）時零件作為切割形狀，實體在原位切成兩部分；`removeLoose` 還會移除中空切割形狀內部留下的游離塊 |
| `layerling_punch` | 沿 x、y 或 z 把一個實體的輪廓完全沖穿另一個實體或切至 `depth` 公釐深；沖頭保留，且不必接觸它；貫穿沖切時 `removeLoose` 可移除中空輪廓內的游離芯塊 |
| `layerling_break_bricks` | 在另一個實體覆蓋處拆掉帶獨立磚塊的牆，拆成廢墟 |
| `layerling_offset_object` | 移動實體的所有面以得到配合間隙：放大或縮小實體，或把放大的副本作為孔加入，或只移動側面 |
| `layerling_list_faces` | 列出精確實體的面 |
| `layerling_delete_faces` | 刪除面並補平缺口 |
| `layerling_array_objects` | 以直線、網格排列或環繞圓周複製 |
| `layerling_bundle_objects` | 像 Ctrl+B 一樣綁定物件：它們一起移動、保留各自的顏色與類型，匯出時分開輸出 |
| `layerling_layer_text` | 把文字變成多色列印用的分層堆疊（字母、較寬的外框、無孔底板），或再次重建這樣的堆疊，可加入鑰匙圈孔、設定每層轉角，以及圓角或倒角的字母邊緣；給出名稱清單時，每個名稱做一個名牌；`flush` 把各層嵌入最底層，使所有顏色終止於同一個平面（true、false 或 0.2 至 5 公釐的深度） |
| `layerling_text_block` | 產生文字區塊：一段文字成為多行中的第一行，每行都是上一行下方的獨立文字，靠左、置中或靠右對齊，每行大小相同或更小 |
| `layerling_layer_icon` | 把 SVG 圖示（檔案中的文字，或擠出後的草圖實體）變成多色列印用的分層圖示牌——圖示、較寬的外框、無孔底板——或以新的寬度或層數重建；給出數量時，用副本鋪滿平台；`flush` 把各層嵌入最底層，使所有顏色終止於同一個平面（true、false 或 0.2 至 5 公釐的深度） |
| `layerling_create_qr_code` | 從文字或網址產生 QR Code，就像形狀庫中的 {{ui:shape.qrCode}}——可只留 QR Code 本身、在平台上凸起或雕刻，並設定糾錯等級、寬度、高度與靜區，也能指定做成孔；模組小於 0.8 mm 時會提出警告 |
| `layerling_create_light_letters` | 製作發光字的零件，就像形狀庫中的 {{ui:shape.lightLetters}}——可用任意字型的文字、SVG 圖形或實體的輪廓，可設定字高、深度、蓋板、LED 燈條、纜線開口、掛牆孔以及連接條或底板；會指出哪些字太窄、放不下燈條，以及字高達到多少才放得下；給出既有發光字的 ID 時會重新建立它；`form` 為 "channel" 時，改為建立 LED 燈管用的開口槽，並列出要剪的各段 |
| `layerling_create_tool_insert` | 做出帶有貼合工具的凹槽的托盤，就像形狀庫中的 {{ui:shape.toolInsert}}——依據工具放在一張紙上的照片（A4、Letter 等尺寸，或指定紙張的四個角）或 SVG 圖形，可設定工具四周的餘量、凹槽深度、底面、指槽，並可做成用於盒子或抽屜的方塊，或做成 Gridfinity 收納盒 |
| `layerling_create_sbc_board` | 放置按實際尺寸的 SBC 主機板，就像形狀庫中的 {{ui:shape.sbcBoard}}——27 款主機板，包括 Raspberry Pi、Pico、Arduino、ESP32 和 BIGTREETECH Pi，帶孔和接頭，可設定邊緣接頭的間隙與位置，也可作為孔來切割外殼 |
| `layerling_create_fan` | 放置按實際尺寸的風扇，就像形狀庫中的 {{ui:shape.fan}}——16 款離心鼓風機和軸流風扇（如 5015 鼓風機或 30 x 10 軸流風扇）；進風口、出風口和螺絲孔可以向外延伸以切穿壁 |
| `layerling_create_stepper_motor` | 放置按實際尺寸的步進馬達，就像形狀庫中的 {{ui:shape.stepperMotor}}——NEMA 17，機身長 20、34、40、48 或 60 mm；止口、螺絲孔和接頭可以向外延伸以切穿壁 |
| `layerling_create_linear_rail` | 放置依實際尺寸製作的線性滑軌，與形狀庫中的 {{ui:shape.linearRail}} 相同 - MGN9 或 MGN12，長 50 到 1500 mm；設為孔時會切出自己的位置和螺絲孔 |
| `layerling_create_linear_carriage` | 放置這種滑軌的滑塊 - MGN9C、MGN9H、MGN12C 或 MGN12H；用 `rail` 指定後，它會裝在該滑軌上並沿其滑動 |
| `layerling_create_folding_handle` | 放置一個折疊提把，就像形狀庫中的 {{ui:shape.foldingHandle}}：連同支座和銷軸一次列印組裝完成，可放在面上或嵌入自帶的托槽 |
| `layerling_create_french_cleat` | 放置法式掛條，就像形狀庫中的 {{ui:shape.frenchCleat}}：牆面用一根、物品用一根，或兩根都要，帶斜面和沉頭螺絲孔 |
| `layerling_create_energy_chain` | 放置拖鏈,如形狀庫中的 {{ui:shape.energyChain}}:鏈環呈螺旋一體列印,10 × 15 或 15 × 20,可選附端件和門 |
| `layerling_create_drawer_cabinet` | 放置一個抽屜櫃，與形狀庫中的 {{ui:shape.drawerCabinet}} 相同：互相插接的平板櫃壁和一個合適的抽屜，或組裝好供查看的整體 |
| `layerling_reference_image` | 像 {{ui:import.referenceImage}} 一樣從圖片新增參考圖片，或移動、旋轉、校正（圖片上的兩個點及其實際距離）、淡化或鎖定參考圖片——這是一種永遠不會被匯出或列印的輔助參考；`trace` 將其暗部或亮部變為立在其上的草圖實體；使用 `paint` 可把圖片繪製到實體上 |
| `layerling_measure_section` | 在兩點之間的剖切平面上量測，兩點會吸附到輪廓——壁厚、間隙、配合 |
| `layerling_show_overhangs` | 開啟或關閉懸垂剖面線、設定角度，並回報每個實體需要支撐的面積 |
| `layerling_estimate_print` | 估算選取範圍或整個設計的體積、重量與線材用量：以實心實體計算，也像匯出視窗那樣以壁厚與填充做粗略估計 |
| `layerling_check_clearance` | 列印前檢查哪些零件重疊、接觸或間距小於最小間隙，也檢查同一物件中彼此分離的零件，也會檢查蓋上的蓋子側面有多少間隙 |
| `layerling_fit_piece` | 把兩個零件相互插入的部位從雙方切出來，作為兩個先行列印的小件（製作配合試件） |
| `layerling_printer_play` | 讀取、設定或清除印表機間隙（設定中的{{ui:workspace.printerPlay}}），並放置用來量測它的配合測試件 |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | 列印前檢查會出什麼問題：對噴嘴來說過薄的壁、懸空的零件、與平台接觸過少、懸垂和開放網格 |
| `layerling_check_layers` | 把列印件切成層，逐層列出會出問題的地方：懸垂、無支撐區域、橋接、薄壁、小島、陷入列印平台的零件（列印分析） |
| `layerling_final_check` | AI 宣布設計完成之前的最後一步：對每個可見物件執行三項檢查（間隙、列印、層），與要求的尺寸進行比較，並列出哪裡有問題、哪些需要決定、哪些沒有檢查 |
| `layerling_split_bolt` | 沿軸線把螺絲或螺桿縱向剖成兩半，並以剖切面朝下平放以便列印，可選加定位銷 |
| `layerling_add_reference_points` | 標記參考點——可落在物件的中心、角落或邊中點，也可指定精確位置——形狀會吸附到這些點 |
| `layerling_list_reference_points` | 列出參考點及其 id 與位置 |
| `layerling_remove_reference_points` | 依 id 刪除參考點，或全部刪除 |
| `layerling_add_guide_lines` | 平行於頂面各邊（可設公釐偏移）或在精確座標之間新增虛線輔助線，供形狀吸附 |
| `layerling_list_guide_lines` | 列出輔助線及其 ID 與端點 |
| `layerling_remove_guide_lines` | 依 ID 或全部刪除輔助線 |
| `layerling_list_notes` | 讀取使用者的備註，包括文字、每則所附著的實體，以及它是否是給 AI 的請求 |
| `layerling_wait_for_notes` | 等待你在註記上勾選 {{ui:note.forAi}}，並立即轉交該請求 |
| `layerling_add_note` | 在模型上放一則備註，附著在物件上或自由放在列印平台上 |
| `layerling_update_note` | 修改一則備註或回覆它；回覆會關閉請求 |
| `layerling_remove_notes` | 依 id 刪除備註 |
| `layerling_inspect_errors` | 顯示最後一則訊息與最後一個錯誤，以及本次工作階段的訊息與錯誤 |
| `layerling_wrap_around_cylinder` | 把平放的實體（例如 SVG 或文字）包覆到圓柱上，可向外，或向內作為雕刻；用 `ids` 可把多個實體一起繞同一根軸包覆 |
| `layerling_take_rotation_as_zero` | 把旋轉後的網格的目前姿態設為零：實體保持原位，角度為 0；普通的群組會在原位重新群組，各部件保留尺寸；傳入平面的 `point` 與 `normal` 時，則在不移動實體的情況下將邊框對齊到該面（0° 時亦可） |
| `layerling_texture_surface` | 為實體加上表面紋理：凹槽、滾花、蜂巢或凸點，用於止滑或美觀，之後仍可修改或移除 |
| `layerling_simplify_mesh` | 減少匯入網格的三角面數量，可縮減到某個百分比，或指定三角面數 |
| `layerling_make_exact` | 將匯入網格轉為精確的 CAD 實體：平面、圓柱面、圓錐面、球面和圓環面成為真正的面，邊能乾淨地倒圓角，STEP 也會帶上它們 |
| `layerling_save_custom_shape` | 把實體儲存為自訂形狀，可儲存在伺服器或瀏覽器，之後插入其他設計 |
| `layerling_new_design_from_selection` | 僅用所選實體（或 `ids`）新增設計並保留目前視角；選用的 `remove: true` 會在儲存後以單一復原步驟從目前開啟的設計移除已複製的實體 |
| `layerling_list_custom_shapes` | 列出伺服器與瀏覽器中的自訂形狀 |
| `layerling_insert_custom_shape` | 把自訂形狀插入開啟中的設計，可指定 x/z 位置 |
| `layerling_delete_custom_shape` | 移除自訂形狀；已插入的實體會保留 |
| `layerling_show_workplane` | 隱藏或顯示帶格線的平台，例如為了拍攝底面（只影響檢視） |
| `layerling_focus_mode` | 開啟或關閉專注模式：隱藏標題列和頁尾以留出更多空間（只影響編輯器框架） |
| `layerling_view_mode` | 開關預覽（隱藏工具列與面板，保留工作平面）或簡報（只顯示模型，全螢幕）；把一圈旋轉儲存為影片或動態 GIF；為簡報設定單獨的背景；在模型旁顯示文字；以爆炸圖方式把零件拉開 |
| `layerling_detail_level` | 讀取或設定編輯器或草圖的細節等級：模型周圍繪製多少輔助顯示（只影響檢視） |
| `layerling_set_section_view` | 沿平面剖開檢視以查看內部（只影響檢視，不會真的切開任何東西） |
| `layerling_measurements` | 顯示或隱藏捲尺的量測，並列出它們及其長度，並像 [[Q]] 一樣隱藏或顯示所選物件周圍的尺寸，並可為其中一個量測輸入長度，像點擊其數字一樣移動其一端的實體 |
| `layerling_measure_angle` | 像量角器一樣量測角度：三點的頂點處、兩個平面之間或線相對於座標軸，並在檢視中顯示 |
| `layerling_saved_view` | 把目前檢視儲存到按鍵 7、8、9 或 0，之後可回到該檢視，就像 Shift+按鍵與單按該鍵（只影響檢視）；也可設定新設計的起始視圖；用 frame 縮放檢視，讓指定物件或所有可見物件填滿檢視，就像 F |
| `layerling_build_plates` | 列出、新增、命名、排序和移除列印板，把物件移到某個列印板並分配到各列印板上，如同列印板列 |
| `layerling_clear_history` | 永久刪除所有復原步驟，就像歷史記錄檢視的「刪除歷史記錄」按鈕；需要 `confirm: true` |
| `layerling_delete_history_steps` | 永久刪除歷史記錄中的單一狀態（不會刪除目前狀態），與歷史記錄檢視清單中步驟旁的垃圾桶相同；需要 `steps` 和 `confirm: true` |
| `layerling_list_backups` | 列出目前設計的自動備份（早期版本），使用 `all: true` 時列出此瀏覽器中所有設計的備份 |
| `layerling_open_backup` | 依 `id` 將備份作為新設計開啟，絕不與原檔案關聯 |
| `layerling_set_history_view` | 回看專案較早的狀態，就像歷史記錄檢視（實際設計不受影響；會修改設計的工具在它關閉前會回傳錯誤） |
| `layerling_restore_from_history` | 把物件（也包括群組內的部件）從較早的狀態以副本帶回設計，就像歷史記錄檢視的「帶入設計」——復原時一步就能撤回 |
| `layerling_export_section_svg` | 以 1:1 的 SVG 回傳剖切平面上的輪廓，所用實體與匯出時相同 |
| `layerling_sketch_from_section` | 用剖切平面上的輪廓建立一個位於切口上的草圖：在編輯器中開啟以便修改，或立即建構為指定高度的實體 |
| `layerling_sketch_from_face` | 用物件某個平整側面的輪廓（包括其中的孔）建立一個位於該側面上的草圖：在編輯器中開啟以便修改，或立即建構為指定高度的實體 |
| `layerling_sketch_from_outline` | 用整個物件垂直投影到目前工作平面上的輪廓建立位於該平面上的草圖：在編輯器中開啟以便修改，或直接依給定高度產生實體 |
| `layerling_export_drawing` | 製作「2D」匯出的工程圖：在 ISO 圖紙上以 1:1 繪出三個視圖，標註整體尺寸並附圓孔表格，可輸出 SVG 文字或 PDF |
| `layerling_export_mesh` | 寫出匯出視窗的檔案，可為 STL、3MF、OBJ、STEP、SVG（俯視、底面輪廓、可見邊或目前視圖的線條）或用於雷射切割的 DXF，所用實體相同；可寫到這台電腦上的路徑，或以 base64 回傳；既有檔案只有在指定 `overwrite` 時才會被取代 |
| `layerling_save_project` | 把整個可編輯設計儲存成 .lyl 檔，寫到執行 MCP 伺服器的那台電腦上的路徑，不會跳出對話方塊；既有檔案只有在指定 `overwrite` 時才會被取代，寫入時會先經過暫存檔，而編輯器中 Ctrl+S 的目標維持不變 |
| `layerling_open_project` | 從執行 MCP 伺服器的那台電腦上的路徑開啟已儲存的 .lyl 檔，成為一個新設計，就像你自己開啟該檔案一樣；新設計與檔案沒有關聯，要把修改寫回去，請用 `layerling_save_project` 寫到同一路徑並指定 `overwrite` |
| `layerling_list_attachments` | 列出附加到設計的檔案（名稱、類型、大小），與「Attachments」面板顯示的一致 |
| `layerling_get_attachment` | 讀取一個附件，以 base64 傳回其位元組，與面板中的「Download」相同 |
| `layerling_add_attachment` | 附加一個以 base64 提供的檔案，並經過面板的檢查；已附加的同名檔案只有在 `replace` 時才會被覆寫 |
| `layerling_rename_attachment` | 為附件改名；內容不變 |
| `layerling_remove_attachment` | 永久移除一個附件；需要 `confirm: true` |
| `layerling_set_workplane` | 把工作平面放到實體的某個面，或放回底板，並可隱藏或顯示 |
| `layerling_capture_image` | 擷取檢視畫面：前視、上視、側視、從角落斜看等 |

這樣 AI 就能自我檢查：建立東西、拍張圖片、看一看再改進。

## 範例

你說：「幫我做一個直徑 60 mm、高 40 mm、壁厚 2.5 mm、頂部開口的圓盒，再加一個平的蓋子，上面用弧形排列寫出『Tea』。」AI 會建立圓柱、把其中一個抽殼、把彎曲的文字放到蓋子上，最後拍幾張圖片看看合不合。

> **提示：** 給 AI 具體的尺寸，並告訴它零件的用途（「12 mm 圓桿的固定座，適用 Bambu Lab A1」）。這樣它做的決定會更合理。也看著它建立：你隨時都能自己接手，因為用的是同一個編輯器。
