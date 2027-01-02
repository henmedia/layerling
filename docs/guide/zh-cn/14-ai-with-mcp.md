---
title: 用 AI 搭建（MCP）
summary: Antigravity、Claude 或 Codex 等 AI 助手如何在已打开的编辑器中创建和修改形状、对它们分组，并为视图拍照。
---

layerling 自带一个 MCP 服务器。MCP 是一项标准，AI 助手可通过它使用其他程序中的工具。借助它，Antigravity、Claude 或 Codex 等 AI 客户端能看到一个已打开的编辑器标签页并在其中工作：创建形状、修改尺寸、分组、切割、给边做圆角、读取场景并为视图拍照。你描述零件，AI 负责搭建，你在旁边观看，随时可以接手。

AI 客户端与编辑器之间的桥梁**在你的电脑上本地运行**。但要注意：AI 读取的内容，也就是场景和视图图片，会像其他任何输入一样发送给你的 AI 服务商。

> **重要：** MCP 桥梁只存在于你在自己电脑上启动的开发服务器中。在 layerling.com 以及使用静态托管的安装中，它是关闭的。你自己托管的副本（例如 NAS 上的 Docker 镜像）可以用访问令牌开启它；参见下文“NAS 或服务器上的副本”。

> **最简单的方法：让你的 AI 来做。**把这个项目的地址 `https://github.com/henmedia/layerling` 发给你的 AI 助手，然后写：“我想通过 layerling 的 MCP 服务器和你一起搭建 3D 模型。请在我的电脑上把一切设置好。”它会下载并安装 layerling，自己连接到 MCP 服务器，准备好后告诉你。这需要一个能在你电脑上工作的 AI，例如 Claude 应用的 Code 标签页、Claude Code、Codex、Antigravity 或 Grok Build；浏览器里的聊天无法安装任何东西。如果不成功，请按照下面的步骤操作。

## 新手分步指南

你不需要懂任何编程知识。

**或者自己动手，在 Windows 上用 Claude 应用，分五步：**

**1. 安装 layerling。**打开开始菜单，输入 `PowerShell`，然后打开 Windows PowerShell。复制下面这一行，在窗口中单击右键粘贴，然后按 Enter：

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

它会安装 layerling 所需的一切，把 layerling 下载到你用户文件夹中的 `layerling` 文件夹（`C:\Users\<你的用户名>\layerling`），并在浏览器中打开。第一次需要几分钟。

![已粘贴这一行的 Windows PowerShell。按 Enter 就开始了。](still:ai-quickstart-powershell)

**2. 让 layerling 保持运行。**只要 PowerShell 窗口开着，layerling 就在运行，而 AI 只能在它运行时搭建。下次改为双击桌面上的“Start layerling”。

**3. 安装 Claude 应用。**安装 Windows 版 Claude 应用并登录。下一步用到的 Code 标签页属于 Claude 的付费套餐。

**4. 在 Code 标签页中打开 layerling 文件夹。**在 Claude 应用顶部切换到 Code，选择你用户文件夹中的 `layerling` 文件夹作为工作文件夹。layerling 已自带 Claude 找到其工具所需的一切。如果 Claude 询问是否可以使用此文件夹的 MCP 服务器“layerling”，请允许。

**5. 告诉 Claude 要搭建什么。**例如：“使用 layerling 工具，给我搭建一个直径 60 mm、高 40 mm、壁厚 2.5 mm 的圆盒。”如果没有打开编辑器，Claude 会在你的浏览器中打开一个，在其中一步步搭建盒子，并拍图检查自己的工作。你在一旁观看，随时可以自己修改任何内容。

**在 Mac 上**步骤相同，只有以下不同。第 1 步：打开“终端”应用（按 Cmd+空格，输入 `Terminal`，按回车），粘贴下面这一行并按回车：

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

如果缺少 Git 或 Node.js，它会告诉你需要安装什么（macOS 会在弹窗中提供 Git，Node.js 可从 nodejs.org 下载安装程序）；装好后再运行同一行。第 2 步：桌面上的快捷方式同样叫“Start layerling”。第 3 步：安装适用于 Mac 的 Claude 应用。

> **提示：**如果有什么不正常，把你看到的情况告诉 Claude。它能读取错误，通常会自己修复。如果编辑器里没有任何动静，先检查 layerling 是否仍在运行（第 2 步）。

## 设置

请先试试本章开头最简单的方法：把项目地址交给你的 AI，让它把一切设置好。下面的步骤用于手动设置，或在那样不成功时使用。

1. 从 [GitHub](https://github.com/henmedia/layerling) 获取 layerling，并在项目文件夹中用 `npm run dev` 启动。必须安装 Node.js。在 Windows 上，README 里的快速开始命令会帮你装好。
2. 打开一个编辑器标签页，例如 `http://127.0.0.1:3000/?editor=1`。也可以交给 AI：没有编辑器打开时，第一个需要编辑器的工具会启动你的浏览器并打开编辑器，然后等待它连接。这适用于你自己电脑上的 layerling；NAS 或服务器上的副本需要你手动打开编辑器。把 `LAYERLING_MCP_OPEN_EDITOR=0` 设给 MCP 服务器即可关闭这一行为。
3. 把你的 AI 客户端连接到 MCP 服务器。客户端会用 `node scripts/layerling-mcp-server.mjs` 自行启动它。

### Claude Code

无需安装：项目自带一个 `.mcp.json` 来注册服务器，以及 `.claude/skills/layerling-mcp-skill` 下的技能。在 Claude Code 中打开 layerling 文件夹，然后这样提问，例如：“用 layerling MCP 工具列出我打开的编辑器并检查场景。”

### Claude Desktop

Claude Desktop 不读取项目文件。要在它自己的配置中输入服务器。可以使用项目中的 `docs/mcp/claude-desktop-config.example.json` 作为模板，把脚本路径换成你电脑上的绝对路径。然后重启 Claude Desktop。

### Codex

把 `docs/skills/layerling-mcp-skill` 中的技能复制到 Codex 的技能文件夹，参照 `docs/mcp/codex-config.example.toml` 在 Codex 配置中输入服务器，然后重启 Codex。

### Antigravity

Google Antigravity（应用程序，以及命令行工具 `agy`）会自动在项目文件夹的 `.agents/skills/layerling-mcp-skill` 中找到技能。服务器要写入 Antigravity 的全局配置 `~/.gemini/config/mcp_config.json`（在应用中位于 Customizations › Installed › MCP Servers），以 `docs/mcp/antigravity-config.example.json` 为模板，并填入脚本在你电脑上的绝对路径；Antigravity 不会读取项目文件夹里的服务器文件。然后开始一个新对话；如果工具没有出现，请重启 Antigravity。自 2026 年 6 月起，Gemini CLI 已不能再用于个人 Google 账号，由 Antigravity 取代。

### Grok Build

Grok Build 是 xAI 的命令行工具（`grok`），它也会读取项目里的 `.mcp.json`：在 layerling 文件夹中启动它，服务器就已接好。在其他位置，用 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` 添加，并换成你电脑上的完整路径。网页上、其应用里或 X 上的 Grok 聊天做不到这一点，因为它无法在你的电脑上启动任何程序。我们自己还没有试过 Grok Build。

各客户端的详细说明见 [GitHub 上的 README](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill)。

## NAS 或服务器上的副本

你自己托管的副本可以让 AI 客户端通过网络驱动其已打开的编辑器。它默认关闭，因为任何能驱动桥梁的人都能读取并修改已打开的设计。在服务器上，把 `LAYERLING_MCP_REMOTE` 设为 `true`，把 `LAYERLING_MCP_TOKEN` 设为至少 16 个字符的密钥（Docker 镜像写在 compose 文件的 `environment:` 下；无需重新构建）。打开该副本的一个编辑器标签页并保持打开，然后把地址和同一个令牌交给 MCP 客户端：`LAYERLING_URL=http://nas:3000` 和 `LAYERLING_MCP_TOKEN=<the token>`。

只有持有令牌的客户端才能列出或驱动编辑器。编辑器页面不需要令牌，但只有在仅限你所在网络使用的地址或名称下才计入（IP 地址、不含点的名称，或以 `.local`、`.lan`、`.home`、`.internal`、`.localdomain`、`.home.arpa` 或 `.localhost` 结尾的名称）；反向代理后面的真实域名要写入 `LAYERLING_MCP_ALLOWED_HOSTS`。请仅在可信网络中使用，跨网络时使用 HTTPS。详情见 README。

## AI 能做什么

AI 使用与你相同的功能，走的是与你在编辑器中的操作相同的路径。layerling 的新功能会立即拥有对应的 MCP 动作。工具如下：

| 工具 | 作用 |
| --- | --- |
| `layerling_list_editors` | 列出已打开的编辑器标签页 |
| `layerling_rename_project` | 给项目命名，和项目名称旁边的铅笔一样 |
| `layerling_open_editor` | 在你的默认浏览器中打开新的编辑器标签页，并等待它连接（仅限你自己的电脑） |
| `layerling_read_scene` | 读取场景、选择、单位以及所有对象的精确尺寸 |
| `layerling_list_objects` | 列出所有对象及其尺寸、位置、旋转和 id |
| `layerling_select_objects` | 选择对象 |
| `layerling_hide_others` | 隐藏除选择或指定对象之外的所有内容，只占一步撤销 |
| `layerling_delete_objects` | 删除对象 |
| `layerling_move_object` | 把对象移到对象列表中的另一个位置 |
| `layerling_shape_settings` | 给出一种或多种形状的设置项及其单位和限制；AI 在设置之前先查询 |
| `layerling_create_shape` | 创建形状：长方体、圆柱体、文字（也支持弯曲）、螺纹、齿轮、草图实体以及其他所有形状。使用 `wheelCompanion` 时，轮胎会附带配套的轮圈，轮圈则附带它的轮胎。 |
| `layerling_import_file` | 像导入窗口一样导入文件：彩色 OBJ 或 3MF 按颜色各成一个实体，含多个对象的 3MF 按对象各成一个实体，只有所有颜色合在一起才封闭的实体成为一个上了色的实体 |
| `layerling_add_font` | 为文字添加自己的字体，支持 TrueType、OpenType 或 WOFF 文件；字体保存在浏览器中，设计只保留 A 到 Z、a 到 z 以及其他用到的字母 |
| `layerling_list_fonts` | 列出内置字体和自己的字体，含 id 和名称 |
| `layerling_import_mesh` | 把三角网格带入设计 |
| `layerling_update_object` | 修改尺寸、位置、颜色、名称、实体或孔，以及构成形状的其他一切，包括文字的字母边缘；对象列表中的文件夹 |
| `layerling_align_objects` | 让对象彼此对齐 |
| `layerling_scale_objects` | 按百分比缩放对象，可整体缩放或各自在原位缩放，或缩放到 1:87 等模型比例 |
| `layerling_lay_flat` | 让对象的一个面贴在平台上 |
| `layerling_place_on_face` | 把对象放到另一个对象的某个面上，斜面也可以，如同 C 键 |
| `layerling_perforate_face` | 在平面上或绕圆柱、圆管、孔的侧壁切出孔阵列；孔仍作为孔与实体分组在一起 |
| `layerling_thread_insert` | 在平面上或圆柱、圆管的外侧壁上做出热熔螺纹嵌件的孔（M2 至 M8、1/4-20 或自定义尺寸），事先检查孔旁的壁厚和孔后的深度是否足够；孔仍作为孔与实体分组在一起；`spots` 可一次做多个：排成一行、排成一圈、沿边缘、在四个角或绕侧壁一圈，还可在另一面做同样的孔 |
| `layerling_magnet_pocket` | 在平面或圆柱、圆管外壁上为圆形磁铁（2 × 1 到 12 × 3 毫米或自定义尺寸）挖槽，下方带较窄的胶槽，检查方式相同，并在此处贴合的零件上正对着挖同样的槽；每个槽都是与零件分组的孔；`spots` 可一次做多个，用法与螺纹嵌件相同 |
| `layerling_drilling_jig` | 为某个面制作可打印的钻孔模板：导向孔位于你排好的位置，或位于该面已有的圆孔处，适用于 M2 至 M8、英制螺丝和木螺丝，或你自己的钻头；带有用来定位的挡边、定位销或围边，需要时可留出钢制钻套的位置；在圆柱侧壁上为鞍形或套筒。实体不会改变 |
| `layerling_sweep_sketch` | 沿一条由点构成的路径拉出矩形或圆形截面，成为一个精确实体；闭合路径会形成圆环 |
| `layerling_push_face` | 把平面推出，或在其中挖出凹槽，也可同时处理同一实体的多个面（`targetFaces`），可设置距边缘的内缩和圆角半径；新部分是一个与实体分组的草图实体，使用 `separate` 时则为独立的自由实体 |
| `layerling_paint` | 为多色打印给实体的部分表面上自己的颜色（上色）：把面填充到锐利边缘、圆斑、沿路径的画笔笔触、某一高度的水平带、在平面视图中画的套索，或填补零散小缝隙；橡皮擦、全部清除；随实体保存，并在 3MF 中写成已上色的面；把一种颜色全部换成另一种; 平滑颜色之间的边界，并把一笔镜像到实体的另一侧 |
| `layerling_support_rib` | 在以一条棱边倾斜打印的零件下表面下方立一条薄支撑肋，带一层高的连接桥（支撑肋） |
| `layerling_stencil_bridges` | 用与板分组在一起、宽度和高度可设的连接桥固定文字穿透的板中会掉出的部分（模板连接桥） |
| `layerling_mate_faces` | 把一个对象的面贴到另一个对象的面，可面对面或齐平，把两个圆形面放到同一轴线上，或将一个点（或最多三对点）移动到目标点上 |
| `layerling_open_group` | 打开分组，以便逐个修改其部件，打开的分组内也可再打开分组 |
| `layerling_close_group` | 再次关闭分组（“完成”）或取消 |
| `layerling_add_to_group` | 不打开组就把单独的对象放进组里 |
| `layerling_take_out_of_group` | 不打开组就从组中取出一个部件 |
| `layerling_group_objects` | 对对象分组 |
| `layerling_ungroup_objects` | 解散分组 |
| `layerling_boolean_cut` | 用孔切割实体 |
| `layerling_intersect_objects` | 只保留对象共有的部分（交集） |
| `layerling_hull_objects` | 把对象包成一个凸体，就像用收缩膜包住一样（凸包） |
| `layerling_blend_objects` | 让对象之间以圆润的填充平滑地融为一体（融合） |
| `layerling_make_adapter` | 在两个实体之间创建转接件：从一个端面到另一个端面的新实体，实心或带通道（转接件） |
| `layerling_cookie_cutter` | 用对象制作饼干模具：沿镜像轮廓生成带刃口的壁和平边（饼干模具）; 或带分体印章板和手柄的镂空切模（`stamp: true`） |
| `layerling_flexi_joints` | 把扁平实体切成带原位打印关节的节段，可左右摆动或上下折叠（柔性关节） |
| `layerling_jigsaw_puzzle` | 把任意轮廓的扁平实体切成拼图块，保留颜色和凸起部分，需要时还可加托盘和背面编号（拼图） |
| `layerling_make_lid` | 为顶部开口的实体制作盖子：插入式、罩盖式或平盖，自选配合，需要时还可加磁铁（盖子） |
| `layerling_make_mold` | 用母模制作模具或压模：可直接浇注的两半模（也支持四件模、从分型面浇注、带灯芯孔）、硅胶浇注框、带外壳的硅胶薄壳模、用于容器的型芯模、两个用于浇注半模的盒子、带打印模盒的多块石膏注浆模、开放托盘，或用于薄材料的印章与压模；并给出配料说明（模具与压模） |
| `layerling_bar_between_points` | 在两点之间生成一根杆，即一个圆柱体，可指定直径和超出每个点的长度（沿测量生成杆） |
| `layerling_make_cable_channel` | 从入口到出口在实体内部打通一条线缆通道，自动以平缓弯曲寻找路径（线缆通道） |
| `layerling_loft_sketches` | 将 2 到 12 个草图实体连接成放样，可在轮廓之间直连，也可平滑穿过全部 （草图放样） |
| `layerling_separate_parts` | 把形状分离成松散的部件，把草图实体按轮廓分离为每个轮廓一个实体 |
| `layerling_split_objects` | 用一个平面把实体或孔切成两半 |
| `layerling_list_edges` | 列出一个对象真实的 CAD 边 |
| `layerling_apply_edge_treatment` | 对选定的边做倒角或圆角 |
| `layerling_change_edge_treatment` | 给已有的倒角或圆角换一个尺寸；较新的会重新应用 |
| `layerling_add_moulding` | 沿所选的边铺设檐口、踢脚线或边框，作为独立的实体 |
| `layerling_hollow_object` | 用均匀的壁抽壳实体 |
| `layerling_cut_out` | 从一个实体中挖出一个或多个实体使它们配合：零件保留（`partId` 或 `partIds`），按间隙放大的副本从另一个实体中减去；使用 `keepBoth`（仅限单个零件）时零件作为切割形状，实体在原位切成两部分；`removeLoose` 还会移除中空切割形状内部留下的游离块 |
| `layerling_punch` | 沿 x、y 或 z 把一个实体的轮廓完全冲穿另一个实体或切至 `depth` 毫米深；冲头保留，且不必接触它；贯穿冲切时 `removeLoose` 可移除中空轮廓内的游离芯块 |
| `layerling_break_bricks` | 在另一个实体覆盖处拆掉带独立砖块的墙，拆成废墟 |
| `layerling_offset_object` | 移动实体的所有面以得到配合间隙：放大或缩小实体，或把放大的副本作为孔添加，或只移动侧面 |
| `layerling_list_faces` | 列出精确实体的面 |
| `layerling_delete_faces` | 删除面并闭合缺口 |
| `layerling_array_objects` | 按行、按网格或沿圆周复制 |
| `layerling_bundle_objects` | 像 Ctrl+B 一样捆绑对象：它们一起移动，保留各自颜色和类型，导出时分开输出 |
| `layerling_layer_text` | 把文字变成用于多色打印的分层堆叠（字母、更宽的边沿、无孔底板），或重新构建堆叠，可加钥匙孔、设置每层圆角和圆角或倒角的字母边缘；给出名称列表时，每个名称生成一个名牌；`flush` 把各层嵌入最底层，使所有颜色终止于同一个平面（true、false 或 0.2 至 5 毫米的深度） |
| `layerling_text_block` | 生成文本块：一段文字成为多行中的第一行，每行都是上一行下方的独立文字，左对齐、居中或右对齐，每行大小相同或更小 |
| `layerling_layer_icon` | 把 SVG 图标（文件文本或拉伸的草图实体）变成用于多色打印的分层图标牌——图标、更宽的边沿、无孔底板——或用新的宽度或层数重新构建；给出数量时用副本铺满底板；`flush` 把各层嵌入最底层，使所有颜色终止于同一个平面（true、false 或 0.2 至 5 毫米的深度） |
| `layerling_create_qr_code` | 从文字或网址生成二维码，如同形状库中的 {{ui:shape.qrCode}}——可仅二维码、在底板上凸起或雕刻，可设置纠错级别、宽度、高度、静区，也可按需作为孔；模块小于 0.8 mm 时会发出警告 |
| `layerling_create_light_letters` | 制作发光字的零件，如同形状库中的 {{ui:shape.lightLetters}}——可用任意字体的文字、SVG 图形或实体的轮廓，可设置字高、深度、盖板、LED 灯带、线缆开口、挂墙孔以及连接条或底板；会指出哪些字太窄、放不下灯带，以及字高达到多少才放得下；给出已有发光字的 ID 时会重新生成它；`form` 为 "channel" 时，改为生成 LED 灯管用的开口槽，并列出要剪的各段 |
| `layerling_create_tool_insert` | 生成带有贴合工具的凹槽的托盘，如同形状库中的 {{ui:shape.toolInsert}}——依据工具放在一张纸上的照片（A4、Letter 等尺寸，或给出纸张的四个角）或 SVG 图形，可设置工具四周的余量、凹槽深度、底面、指槽，并可做成用于盒子或抽屉的方块，或做成 Gridfinity 收纳盒 |
| `layerling_create_sbc_board` | 放置按实际尺寸的 SBC 主板，如同形状库中的 {{ui:shape.sbcBoard}}——27 款主板，包括 Raspberry Pi、Pico、Arduino、ESP32 和 BIGTREETECH Pi，带孔和接口，可设置边缘接口的间隙和位置，也可作为孔来切割外壳 |
| `layerling_create_fan` | 放置按实际尺寸的风扇，如同形状库中的 {{ui:shape.fan}}——16 款离心鼓风机和轴流风扇（如 5015 鼓风机或 30 x 10 轴流风扇）；进风口、出风口和螺丝孔可以向外延伸以切穿墙壁 |
| `layerling_create_stepper_motor` | 放置按实际尺寸的步进电机，如同形状库中的 {{ui:shape.stepperMotor}}——NEMA 17，机身长 20、34、40、48 或 60 mm；止口、螺丝孔和接口可以向外延伸以切穿墙壁 |
| `layerling_create_linear_rail` | 放置按实际尺寸制作的直线导轨，与形状库中的 {{ui:shape.linearRail}} 相同 - MGN9 或 MGN12，长 50 到 1500 mm；设为孔时会切出自己的位置和螺丝孔 |
| `layerling_create_linear_carriage` | 放置这种导轨的滑块 - MGN9C、MGN9H、MGN12C 或 MGN12H；用 `rail` 指定后，它会装在该导轨上并沿其滑动 |
| `layerling_create_folding_handle` | 放置一个折叠提手，如同形状库中的 {{ui:shape.foldingHandle}}：连同支座和销轴一次打印装配完成，可放在面上或嵌入自带的托槽 |
| `layerling_create_french_cleat` | 放置法式挂条，如同形状库中的 {{ui:shape.frenchCleat}}：墙面用一根、物品用一根，或两根都要，带斜面和沉头螺丝孔 |
| `layerling_create_energy_chain` | 放置拖链,如形状库中的 {{ui:shape.energyChain}}:链环呈螺旋一体打印,10 × 15 或 15 × 20,可选带端件和门 |
| `layerling_create_drawer_cabinet` | 放置一个抽屉柜，与形状库中的 {{ui:shape.drawerCabinet}} 相同：互相插接的平板柜壁和一个合适的抽屉，或组装好供查看的整体 |
| `layerling_reference_image` | 像 {{ui:import.referenceImage}} 一样从图片添加参考图片，或移动、旋转、校准（图片上的两个点及其实际距离）、淡化或锁定参考图片——这是一种永远不会被导出或打印的辅助参考；`trace` 将其暗部或亮部变为立在其上的草图实体；使用 `paint` 可把图片绘制到实体上 |
| `layerling_measure_section` | 在吸附到轮廓的两点之间的剖切平面上测量——壁厚、间隙、配合 |
| `layerling_show_overhangs` | 开启或关闭悬垂剖面线，设置角度，并报告每个实体需要支撑的面积 |
| `layerling_estimate_print` | 估算选中项或整个设计的体积、重量和耗材：既给出实体件的数值，也按与导出窗口相同的壁和填充给出粗略估计 |
| `layerling_check_clearance` | 打印前检查哪些部件重叠、接触或间距小于最小间隙，也检查同一对象中彼此分离的部件，还会检查盖上的盖子侧面有多少间隙 |
| `layerling_fit_piece` | 把两个零件相互插入的部位从双方切出来，作为两个先行打印的小件（制作配合试件） |
| `layerling_printer_play` | 读取、设置或清除打印机间隙（设置中的{{ui:workspace.printerPlay}}），并放置用来测量它的配合测试件 |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | 打印前检查会出什么问题：对喷嘴来说过薄的壁、悬空的零件、与平台接触过少、悬垂和开放网格 |
| `layerling_check_layers` | 把打印件切成层，逐层列出会出问题的地方：悬垂、无支撑区域、桥接、薄壁、小岛、陷入打印平台的零件（打印分析） |
| `layerling_final_check` | AI 宣布设计完成之前的最后一步：对每个可见对象运行三项检查（间隙、打印、层），与要求的尺寸进行比较，并列出哪里有问题、哪些需要决定、哪些没有检查 |
| `layerling_split_bolt` | 沿轴线把螺钉或螺杆纵向剖成两半，并以剖切面朝下平放以便打印，可选加定位销 |
| `layerling_add_reference_points` | 标记参考点——可位于对象的中心、角或边中点，也可位于精确位置——形状会吸附到这些点 |
| `layerling_list_reference_points` | 列出参考点及其 id 和位置 |
| `layerling_remove_reference_points` | 按 id 删除参考点，或删除全部 |
| `layerling_add_guide_lines` | 平行于顶面各边（可设毫米偏移）或在精确坐标之间添加虚线辅助线，供形状吸附 |
| `layerling_list_guide_lines` | 列出辅助线及其 ID 和端点 |
| `layerling_remove_guide_lines` | 按 ID 或全部删除辅助线 |
| `layerling_list_notes` | 读取用户的备注，包括文字、每条所附着的实体，以及它是否是给 AI 的请求 |
| `layerling_wait_for_notes` | 等待你在备注上勾选 {{ui:note.forAi}}，并立即转交该请求 |
| `layerling_add_note` | 在模型上放一条备注，附着在对象上或自由放在打印平台上 |
| `layerling_update_note` | 修改一条备注或回复它；回复会关闭请求 |
| `layerling_remove_notes` | 按 id 删除备注 |
| `layerling_inspect_errors` | 显示最后一条消息和最后一个错误，以及本次会话的消息和错误 |
| `layerling_wrap_around_cylinder` | 把平躺的实体（例如 SVG 或文字）包裹到圆柱上，可向外，也可向内作为雕刻；用 `ids` 可把多个实体一起绕同一根轴包裹 |
| `layerling_take_rotation_as_zero` | 把旋转后的网格的当前姿态设为零：实体保持原位，角度为 0；普通的组会在原位重新分组，各部件保留尺寸；传入平面的 `point` 和 `normal` 时，则在不移动实体的情况下将边框对齐到该面（0° 时也可） |
| `layerling_texture_surface` | 给实体加上表面纹理：凹槽、滚花、蜂窝或凸点，用于防滑或美观，之后还可以修改或去除 |
| `layerling_simplify_mesh` | 减少导入网格的三角面数，可缩减到百分比比例或指定三角面数量 |
| `layerling_make_exact` | 将导入网格转为精确的 CAD 实体：平面、圆柱面、圆锥面、球面和圆环面成为真正的面，边能干净地倒圆角，STEP 也会带上它们 |
| `layerling_save_custom_shape` | 把实体保存为自定义形状，可存到服务器或浏览器，以便插入其他设计 |
| `layerling_new_design_from_selection` | 仅用所选实体（或 `ids`）新建设计并保留当前视角；可选的 `remove: true` 会在保存后以单步撤销从当前打开的设计中移除已复制的实体 |
| `layerling_list_custom_shapes` | 列出服务器和浏览器中的自定义形状 |
| `layerling_insert_custom_shape` | 把自定义形状插入当前设计，可指定 x/z 位置 |
| `layerling_delete_custom_shape` | 移除自定义形状；已插入的实体保留 |
| `layerling_show_workplane` | 隐藏和显示带网格的平台，例如为了拍摄底部图片（仅改变视图） |
| `layerling_focus_mode` | 开启或关闭专注模式：隐藏标题栏和页脚以留出更多空间（只影响编辑器框架） |
| `layerling_view_mode` | 开关预览（隐藏工具栏和面板，保留工作平面）或演示（仅显示模型，全屏）；把一圈旋转保存为视频或动态 GIF；为演示设置单独的背景；在模型旁显示文字；以爆炸图方式把零件拉开 |
| `layerling_detail_level` | 读取或设置编辑器或草图的细节级别：模型周围绘制多少辅助显示（仅改变视图） |
| `layerling_set_section_view` | 沿一个平面把视图剖开以便查看内部（仅改变视图，不会真正切开任何东西） |
| `layerling_measurements` | 显示或隐藏卷尺的测量，并列出它们及其长度，并像 [[Q]] 一样隐藏或显示所选对象周围的尺寸，并可为其中一个测量输入长度，像点击其数字一样移动其一端的实体 |
| `layerling_measure_angle` | 像量角器一样测量角度：三点的顶点处、两个平面之间或线相对于坐标轴，并在视图中显示 |
| `layerling_saved_view` | 把当前视图保存在按键 7、8、9 或 0 下，并可回到该视图，如同 Shift+按键和单独按该键（仅改变视图）；也可设置新设计的起始视图；用 frame 缩放视图，使指定对象或全部可见对象充满视图，如同 F |
| `layerling_build_plates` | 列出、添加、命名、排序和删除打印板，把对象移到某个打印板并分布到各打印板上，如同打印板栏 |
| `layerling_clear_history` | 永久删除所有撤销步骤，如同历史记录视图的“删除历史记录”按钮；需要 `confirm: true` |
| `layerling_delete_history_steps` | 永久删除历史中的单个状态（不会删除当前状态），与历史视图列表中步骤旁的垃圾桶相同；需要 `steps` 和 `confirm: true` |
| `layerling_list_backups` | 列出当前设计的自动备份（早期版本），使用 `all: true` 时列出此浏览器中所有设计的备份 |
| `layerling_open_backup` | 按 `id` 将备份作为新设计打开，绝不与原文件关联 |
| `layerling_set_history_view` | 回看项目更早的状态，如同历史记录视图（实际设计不受影响；会改动设计的工具在它关闭前会返回错误） |
| `layerling_restore_from_history` | 把对象（也包括分组内的部件）从更早的状态作为副本带回设计，如同历史记录视图的“带入设计”——撤销会一次性撤回这一步 |
| `layerling_export_section_svg` | 以 1:1 的 SVG 返回剖切平面上的轮廓，所用实体与导出相同 |
| `layerling_sketch_from_section` | 用剖切平面上的轮廓创建一个位于切口上的草图：在编辑器中打开以便修改，或立即构建为给定高度的实体 |
| `layerling_sketch_from_face` | 用对象某个平整侧面的轮廓（包括其中的孔）创建一个位于该侧面上的草图：在编辑器中打开以便修改，或立即构建为给定高度的实体 |
| `layerling_sketch_from_outline` | 用整个对象垂直投影到当前工作平面上的轮廓创建位于该平面上的草图：在编辑器中打开以便修改，或直接按给定高度生成实体 |
| `layerling_export_drawing` | 制作“2D”导出的工作图：在 ISO 图纸上以 1:1 绘制三个视图，标注总体尺寸并列出圆孔表格，可输出 SVG 文本或 PDF |
| `layerling_export_mesh` | 按导出窗口写出 STL、3MF、OBJ、STEP、SVG（顶视图、轮廓、可见边或当前视图的线条）或用于激光切割的 DXF文件，所用实体相同；可写到这台电脑上的路径，或写成 base64；只有给出 `overwrite` 才会替换已有文件 |
| `layerling_save_project` | 把整个可编辑设计保存为 .lyl 文件，写到运行 MCP 服务器的电脑上的路径，不弹出对话框；只有给出 `overwrite` 才会替换已有文件，写入会经过临时文件，编辑器中 Ctrl+S 的目标保持不变 |
| `layerling_open_project` | 从运行 MCP 服务器的电脑上的路径打开已保存的 .lyl 文件，作为一个新设计，就像你自己打开该文件一样；新设计与文件没有关联，要把修改写回去，请用 `layerling_save_project` 写到同一路径并给出 `overwrite` |
| `layerling_list_attachments` | 列出附加到设计的文件（名称、类型、大小），与“Attachments”面板显示的一致 |
| `layerling_get_attachment` | 读取一个附件，以 base64 返回其字节，与面板中的“Download”相同 |
| `layerling_add_attachment` | 附加一个以 base64 给出的文件，并经过面板的检查；已附加的同名文件只有在 `replace` 时才会被覆盖 |
| `layerling_rename_attachment` | 为附件改名；内容不变 |
| `layerling_remove_attachment` | 永久移除一个附件；需要 `confirm: true` |
| `layerling_set_workplane` | 把工作平面放到实体的某个面上或放回基板，并隐藏或显示它 |
| `layerling_capture_image` | 拍摄视图图片：正面、顶部、侧面、从角上斜看等 |

这样 AI 就能自我检查：它创建一个东西，拍张照片，看一看再改进。

## 示例

你说：“给我做一个直径 60 mm、高 40 mm、壁厚 2.5 mm、顶部开口的圆盒，再加一个平的盖子，上面用弧形排列写出‘Tea’。”AI 会创建圆柱体、把其中一个抽壳、把弯曲的文字放到盖子上，最后拍几张照片看看是否合适。

> **提示：** 给 AI 具体的尺寸，并告诉它零件的用途（“用于 12 mm 圆杆的支架，适配 Bambu Lab A1”）。这样它做出的决定更合理。还要看着它搭建：你随时可以接手，因为用的是同一个编辑器。
