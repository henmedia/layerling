---
title: 常见问题
summary: 对大家问得最多的问题给出简短回答，涉及保存、大型模型、圆角、AI 和打印，每个回答都指向详细说明。
contents: questions
---

每个回答都很简短，末尾指出本指南中详细说明它的位置。顶部的搜索框可以用问题中的任意词找到它。

## 保存与备份

### 我的设计保存在哪里？有云端吗？

保存在你自己电脑的浏览器里。没有账户，也没有云端，不会上传任何内容；每次更改都会自动保存。在自己的服务器上运行 layerling 的人，还可以把设计保存在服务器上的共享文件夹里。

更多：[设计保存在哪里](chapter:files-and-saving#where-your-designs-live)

### 我的设计不见了。怎么回事？

设计只存在于一台电脑上的一个浏览器里。如果浏览器中该页面的数据被清除，设计就没有了；在另一个浏览器或另一台电脑上也看不到它们。如果 Chrome 设置为关闭时删除网站数据，那么每次关闭所有窗口时（包括已安装的应用）都会这样；可以在 `chrome://settings/content/siteData` 中关闭该设置。此时主题和其他设置也会恢复为默认值。Mac、iPhone 和 iPad 上的 Safari 会在七天未访问页面后删除其数据，除非 layerling 已安装为应用。如果你有备份，起始页上的 {{ui:dashboard.restoreBackup}} 可以把设计连同文件夹和图片一起找回来。 如果设计的卡片还在，但内容已经不见了，layerling 不会把它作为空白设计打开，这样就不会有空白内容覆盖保存；请用 {{ui:dashboard.restoreBackup}} 或 {{ui:backups.title}} 找回。如果有设计丢失了内容，{{ui:dashboard.backupAll}} 会在备份前列出它们，备份文件夹保持不变，这样仍包含它们的较早备份不会被覆盖。

更多：[你的设计，你的备份](chapter:files-and-saving#your-designs-your-backup)

### 怎样备份所有内容，还能自动备份到文件夹？

起始页上的 {{ui:dashboard.backupAll}} 会把所有设计打包成一个 ZIP 文件。此外，layerling 会自动保留每个设计的早期版本；在 Chrome 和 Edge 中，它还能把每个版本作为 .lyl 文件写入你选择的文件夹。保留在浏览器里的版本会随浏览器数据一起消失，所以它们不能代替 ZIP 或文件夹。

更多：[早期版本](chapter:files-and-saving#earlier-versions)

### 为什么浏览器提示我的备份文件夹包含系统文件？

这条提示来自浏览器，而不是 layerling，也不表示你的文件出了问题。无论里面有什么内容，Chrome 和 Edge 都不会向任何网页直接开放“下载”、“文档”和“桌面”文件夹本身。请在其中新建一个文件夹，例如在“下载”里新建“layerling backups”，然后在 {{ui:backups.folder}} 中选择它。放在另一块磁盘上或与云端同步的文件夹会更安全，因为即使磁盘故障也能保留下来。

更多：[早期版本](chapter:files-and-saving#earlier-versions)

### 在 iPhone 或 iPad 上如何把备份存到文件夹？

在 iPhone 和 iPad 上，{{ui:dashboard.backupAll}} 会把 ZIP 文件交给共享菜单。在那里选择“存储到‘文件’”和一个文件夹，例如 iPad 上或 iCloud 云盘中。如果打包时间较长，需要轻点消息中的 {{ui:status.backupShareNow}} 才会打开菜单，因为 Safari 要求一次新的轻点。如果没有存储就关闭了菜单，消息会提供 {{ui:status.saveAsDownload}}。作为下载时，Safari 会问是否“在 layerling.com 上”下载该文件，意思是从 layerling.com 下载。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 在 iPad 上，layerling 里看不到 Dropbox 的文件，怎么办？

layerling 只能看到“文件”App 显示的内容，因为 iPad 上的文件窗口是系统的窗口。如果 Dropbox App 里有，而“文件”里缺少文件夹或文件，请在 iPad 上打开 Dropbox，进入 Account → Settings → Files，选择“Convert all to classic integration”。然后打开“文件”，再看一次 Dropbox。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 备份 ZIP 需要保留哪些？

{{ui:dashboard.backupAll}} 生成的每个 ZIP 都包含此浏览器当时的全部设计，连同文件夹和你的自定义形状，所以只用最新的一个就能恢复一切。较旧的 ZIP 只在需要找回之后删除的设计或某个设计的较早状态时才用得上。保留最近几个，再每月留一个，就足够了。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 怎样把设计带到另一台电脑或另一个浏览器？

在导出窗口中把它保存为 .lyl 文件，然后在另一台电脑的起始页打开该文件。要一次带走所有设计，在这边使用 {{ui:dashboard.backupAll}}，在那边使用 {{ui:dashboard.restoreBackup}}；已经存在的设计不会重复添加。如果备份中有某个已有设计的更新版本，会询问你：{{ui:backupDiffers.replace}}或{{ui:backupDiffers.copy}}。这样两台电脑可以保持一致：在一台上{{ui:dashboard.backupAll}}，在另一台上{{ui:dashboard.restoreBackup}}。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 清除浏览器数据会怎样？

保存在该浏览器里的设计会被删除，layerling 保存在那里的早期版本也一样。用 {{ui:dashboard.backupAll}} 生成的 ZIP、你的 .lyl 文件以及硬盘上的备份文件夹不受影响。请先备份，再清除。

更多：[你的设计，你的备份](chapter:files-and-saving#your-designs-your-backup)

### 我的设置在新设计中没有保留，怎么办？

设置窗口中的更改只作用于当前打开的设计。要让每个新设计以及你打开的每个 STL 或 3MF 文件都以这些设置开始，请点击设置窗口底部的{{ui:workspace.makeDefault}}，按钮随后会显示{{ui:workspace.defaultSaved}}。形状属性中的{{ui:inspector.saveDefaults}}只保存该类形状的尺寸、设置和颜色。.lyl 文件带有自己的设置；{{ui:workspace.useMyDefault}}可把你的设置应用到这样的设计上。在 layerling.com 上，默认设置保存在浏览器存储中，因此清除浏览器数据（包括关闭时自动清除）会将其删除。

更多：[设置窗口](chapter:view-and-workplane#the-settings-window)

### 怎样在其他设计中重复使用零件？

需要放进很多设计里的零件，请保存到{{ui:myShapes.title}}：选中它，打开形状库，点击{{ui:myShapes.saveSelection}}。之后在任何设计中点击或拖动即可放入。如果想让所选零件成为一个独立的设计，以它为起点做新的东西，请使用{{ui:newFromSelection.command}}（或在加号按钮上按 [[Shift]]/[[Ctrl]]+点击）；你可以让当前打开的设计保持不变、从中移除已复制的零件，或立即打开新设计。

更多：[自定义形状](chapter:shapes#custom-shapes), [从所选内容新建设计](chapter:shapes#new-design-from-selection)

### 怎样回到之前的状态？

撤销会一步一步地后退。历史记录视图用滑块显示每一步，不会改动设计，还能从任意一步生成一个新设计。如果想要今天早些时候或上周的状态，可以在早期版本列表中把旧版本作为新设计打开，当前设计保持原样。

更多：[回看：历史记录视图](chapter:select-and-arrange#looking-back-the-history-view)和[早期版本](chapter:files-and-saving#earlier-versions)

### STL 和 3MF 能直接存进我的项目文件夹吗？又怎样改回下载？

在 Chrome 和 Edge 中，一个设计第一次导出时会询问保存位置，之后的导出会直接写入同一个文件，不再询问。设计本身（LYL）也是如此，按 [[Ctrl]]+[[S]] 会再次保存到它的文件。Firefox 和 Safari 总是下载，不过你可以在浏览器设置中让它每个文件都询问保存位置。如果你希望每次都下载，请在设置中为 STL 和 3MF 打开 {{ui:workspace.stlAsDownload}}，为设计打开 {{ui:workspace.lylAsDownload}}。

更多：[导出](chapter:files-and-saving#exporting) 和 [备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 保存对话框关掉了，却没有文件。为什么？

对于无法使用的对话框，浏览器报告的结果和你取消对话框时一样；被杀毒软件拦截的文件同样无法写入。这时顶部的提示会提供 {{ui:status.saveAsDownload}}，它把文件放进你的下载内容。要彻底跳过对话框，请在设置中打开 {{ui:workspace.lylAsDownload}} 和 {{ui:workspace.stlAsDownload}}。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

## 安装与更新

### 有可以下载的应用吗？

layerling 从浏览器中安装：安装后它有自己的图标和窗口，没有网络也能启动。没有需要下载的安装程序，也不会有适用于 Windows、macOS、iOS、iPadOS、Linux 或其他任何系统的安装程序：浏览器版本已经几乎能在所有平台上运行，为每个系统制作的版本每次更新都要重新构建，还要花钱，而且 Apple 设备的应用只能在 Apple 设备上构建。这样的版本在性能、安全或其他方面都不会带来任何好处，反而恰恰相反：它们只会带来额外的负担，因为每个版本都得自带一个网页服务器。正版只在 layerling.com。**不要从任何其他网站下载或运行任何系统的“layerling”安装程序：** 它并非来自 layerling，可能含有恶意软件。为了安全，请始终只从 layerling.com 获取 layerling。如果要运行自己的副本，有 Windows 快速上手、Mac 快速上手和 Docker 映像。

更多：[安装为应用](chapter:offline-and-install#installing-as-an-app)和[自行运行](chapter:offline-and-install#running-it-yourself)

### layerling 没有网络能用吗？

能。首次访问之后，没有网络也能启动，最好安装为应用——离线副本在后台保存完毕后，CAD 内核也会保留在你的电脑上。只有日文和中文字符集以及指南中的图片会按需获取。界面语言中，离线副本包含英语和你在这里使用的语言；其他语言只要在联网时选择一次，之后离线也能使用。

更多：[安装为应用](chapter:offline-and-install#installing-as-an-app)

### 怎样获得更新？

更新会自动到来。打开着的页面会发现新版本，并显示一张列出新内容的卡片；{{ui:newVersion.reload}} 会先保存当前打开的设计，然后加载新版本。起始页也会显示有更新的版本。

更多：[更新](chapter:offline-and-install#updates)

### 如何在自己的电脑或服务器上运行 layerling？

layerling 提供适用于 Windows 和 Mac 的一行快速启动、现成的 Docker 镜像（Docker Hub 的 `henmedia/layerling` 与 `ghcr.io/henmedia/layerling`，支持 amd64 和 arm64），以及适用于任意 Web 服务器的静态导出。静态导出必须部署在地址根路径下（不能放在子目录，也不能直接从磁盘打开）；配合可写的 `store` 文件夹与 PHP 还可提供共享项目存储。在 Docker 或 Node 中设置 `LAYERLING_SHARED_PROJECTS_DIR` 可启用服务器共享存储，本地副本同时提供面向 AI 工具的 MCP 桥接。

更多：[自行运行](chapter:offline-and-install#running-it-yourself)

### 我自己的副本因“JavaScript heap out of memory”而停止。怎么办？

您电脑上的小型服务器在准备 layerling 时内存不足。这曾发生在内存约 8 GB 的电脑上；新版本需要的内存少得多。请关闭“layerling server”窗口，然后用快捷方式“Start layerling”启动 layerling：它会先获取更新。如果您是以 ZIP 文件下载的 layerling，请下载最新的文件。在您的副本恢复运行之前，可以使用 layerling.com，它不需要在您的电脑上运行服务器。您自己副本中的设计不会出现在那里，因为浏览器按地址分别保存；它们并没有丢失。

更多：[自行运行](chapter:offline-and-install#running-it-yourself)

### 支持哪些浏览器和平板电脑？

电脑、平板电脑或手机上的 Chrome、Edge、Firefox 和 Safari；3D 视图需要 WebGL。有几件事只有 Chrome 和 Edge 能做：写入你自己的文件和文件夹、备份文件夹，以及双击打开 .lyl 文件。在平板电脑上，手指的作用相当于鼠标左键。 Brave 也可以写入你自己的文件和备份文件夹：打开 `brave://flags`，把 **File System Access API** 设为 Enabled，然后重启 Brave；它在 Brave 中默认是关闭的。在平板上长按可打开右键菜单及 {{ui:contextMenu.selectMultiple}}，双指可缩放和平移视图，视图栏中的 {{ui:camera.touchRotate}} 与触控手柄按钮可避免误移动；Apple Pencil 或 S Pen 比手指更精准。在 iPad 或 iPhone 上，请通过共享 →「添加到主屏幕」安装 layerling，以免 Safari 的七天清理规则删除你的设计。

更多：[手指与触控笔](chapter:tablet-and-touch#fingers-and-a-stylus)

### 为什么我的视图栏排成两列？

因为 3D 视图的高度放不下一列；排成两列后，没有按钮会落到下边缘之外。控件越大（{{ui:workspace.toolbarSize}}）需要的高度越多：排成一列时，中号控件需要约 1030 px 高的浏览器窗口，大号控件约 1430 px。打开 {{ui:workspace.measureBar}} 后，视图栏少三个按钮，中号控件从约 920 px、大号控件从约 1270 px 起就保持一列。

更多：[视图栏](chapter:view-and-workplane#the-view-bar)

### 我的 3D 鼠标无法识别，或者旋转方向反了，怎么办？

在 Chrome 或 Edge 中打开设置，在 {{ui:workspace.controls}} 下点击 {{ui:workspace.spaceMouseConnect}} 并选择设备；只需做一次。有些 3D 鼠标浏览器也会当作游戏手柄找到：这时只要一动球帽，layerling 就会使用它，无需点击该按钮。方向反了，就在按钮下方勾选；两种方式的勾选分开保存。鼠标上的附加按键不会被使用。在 Firefox 和 Safari 中，或使用 3Dconnexion 的驱动程序 3DxWare 时，请改为勾选 {{ui:workspace.spaceMouse3dx}}：这样 3DxWare 会在所有浏览器中移动视图，鼠标按键也可以运行在 3DxWare 设置中指定的 layerling 命令。视图始终保持水平，因此左右倾斜球帽不会移动视图。

更多：[移动视图](chapter:view-and-workplane#moving-around)

### 移动视图时设计被关闭并出现起始页，为什么？

带可倾斜滚轮的鼠标，在滚轮稍微偏向一侧按下时，可能会向浏览器发送“后退”。按住中键时，layerling 会忽略后退。如果倾斜滚轮或侧键仍然让你退出，请打开设置，在{{ui:workspace.controls}}中关闭{{ui:workspace.browserBackLeaves}}。

更多：[移动视图](chapter:view-and-workplane#moving-around)

### 点击视图立方体的顶面，整个设计都转了一圈，为什么？

顶面总是把视图转到打印板正面朝下的方向。如果你之前是从后面或侧面看的，设计就会为此转过来。要让视图保持当前的旋转，请打开设置，在{{ui:workspace.appearance}}下开启{{ui:workspace.viewCubeKeepsTurn}}：之后顶面和底面以及 [[5]] 和 [[6]] 键会正对下方或上方，并保留旋转，取整到最近的四分之一圈。

更多： [外观：视图](chapter:view-and-workplane#appearance-the-view)

### 点击视图立方体的侧面后会锁定视图，如何自由旋转？

开启 {{ui:workspace.viewCubeLocksSideView}} 后（默认关闭），点击视图立方体的侧面或按 [[1]] 到 [[6]] 键会将视图以平面锁定在该侧面，直到按 [[Esc]]、点击立方体上的锁图标或再次点击同一侧面解除。如果希望转向后立即自由旋转，请打开设置，在 {{ui:workspace.appearance}} 下关闭 {{ui:workspace.viewCubeLocksSideView}}。适用于此浏览器中的所有设计。

更多： [外观：视图](chapter:view-and-workplane#appearance-the-view)

### 为什么两个共面表面会闪烁，或者如何看出两个面处于同一平面？

打开设置，在 {{ui:workspace.appearance}} 下找到 {{ui:workspace.flushFaces}}。默认设置为 {{ui:workspace.flushFacesHatch}}，既可防止共面表面闪烁，又会用平稳的斜向剖面线标出所选实体与所有其他可见实体重叠的平面（超过 20,000 个三角形的非常精细的网格会被跳过）。如果希望画面稳定且不显示任何标记，请选择 {{ui:workspace.flushFacesCalm}}；选择 {{ui:workspace.flushFacesFlicker}} 则恢复之前的闪烁效果（因显卡和浏览器而异）。

更多： [外观：坐标轴箭头与边线](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### 尺寸或手柄挡住了我的小零件，怎样隐藏？

按 [[Q]] 隐藏尺寸，按 [[Shift+Q]] 隐藏选中项周围的手柄；再按一次即可恢复。此时方向键和拖动仍然可用，按住 [[V]] 可暂时显示全部内容。如需隐藏更多内容（如网格或参考线），请使用视图栏中的{{ui:detail.title}}。

更多：[细节级别](chapter:view-and-workplane#detail-level)

### 怎样用方向键把形状垂直向上或向下移动？

选中形状后，按 [[Ctrl]]+[[↑]] 或 [[Ctrl]]+[[↓]]（Mac 上为 [[Cmd]]）即可升高或降低它，不受当前视图影响。在底板上它会笔直向上和向下移动；在你放置的工作平面上，则会沿垂直于该工作平面的方向移动。不按 [[Ctrl]] 时，方向键会在工作平面上移动形状并跟随视图：[[↑]] 始终远离你。从正上方看（左上角视图立方体的“顶面”）时，方向键正好对应屏幕方向。

更多：[用键盘移动](chapter:shapes#moving-with-the-keyboard)

### 我可以把工具面板或菜单移到第二个显示器上吗？

不行。因为 layerling 运行在浏览器中，而不是原生桌面应用，浏览器不允许将面板拖出浏览器窗口放到另一块屏幕上，并且由于弹窗和独立窗口常被滥用，浏览器会对它们加以限制，而且各浏览器的处理方式也不同。将交互式菜单放到独立的浏览器窗口中，还会导致无法把形状拖到工作平面上、抢走快捷键的键盘焦点，并引入因浏览器而异的错误。双屏使用时，可以点击视图栏中的 {{ui:camera.secondView}}，在单独的窗口中打开设计的第二个 3D 视图；在主窗口内，工具面板也可以自由移动或折叠，为工作平面留出空间。

更多：[在单独的窗口中显示第二视图](chapter:view-and-workplane#a-second-view-in-its-own-window)

## AI

### 设置 AI 最简单的方法是什么？

把地址 `https://github.com/henmedia/layerling` 交给一个能在你电脑上工作的 AI，请它帮你设置 layerling 及其 MCP 服务器。它需要这样的程序：Claude 应用的 Code 标签页、Claude Code、Codex、Antigravity 或 Grok Build。针对 Windows 和 Mac，指南里还有逐步说明。

更多：[新手分步指南](chapter:ai-with-mcp#step-by-step-for-beginners)

### 为什么 AI 连不上 layerling.com？

AI 与编辑器之间的桥接只存在于运行在你自己电脑上的 layerling 副本中。在 layerling.com 上它始终是关闭的，而浏览器里的聊天无法安装任何东西。所以 AI 需要一个在本地启动的 layerling，以及一个支持 MCP 的程序。

更多：[设置](chapter:ai-with-mcp#setting-up)

### 安装好的应用算是本地副本吗？

如果是从 layerling.com 安装的，就不算：它仍然是在独立窗口里运行的 layerling.com，即使没有网络也能启动。本地副本会在你的电脑上运行一个小型服务器，AI 通过它用 MCP 与编辑器通信；网页应用没有这样的服务器。快速安装完成后，你自己的副本运行在 `http://127.0.0.1:3000/`。

更多：[设置](chapter:ai-with-mcp#setting-up)

### 哪种 AI 可以用？要花多少钱？

任何支持 MCP 的程序都可以；指南介绍了 Claude、Codex、Antigravity 和 Grok Build。网页或手机应用里的聊天无法连接 layerling，因为它无法在你的电脑上启动任何程序。layerling 本身不收费。AI 收多少钱由它的提供商决定：例如，Claude 应用的 Code 标签页属于 Claude 的付费套餐。

更多：[设置](chapter:ai-with-mcp#setting-up)

### Gemini CLI 不能用了，怎么办？

自 2026 年 6 月起，Google 不再允许个人账号使用 Gemini CLI。请改用 Google Antigravity，即它的应用程序或命令行工具 `agy`：它会在项目文件夹里自动找到 layerling 技能，MCP 服务器则写入它的全局配置。

更多：[Antigravity](chapter:ai-with-mcp#antigravity)

### 我自己的副本怎么更新？

如果你用快捷方式“Start layerling”启动它，它每次启动时都会先获取最新版本，MCP 服务器也一并更新。如果它是以别的方式启动的，例如由 AI 用 `npm run dev` 启动，它就保持原样：以后改用快捷方式启动，或者请 AI 更新 layerling（`git pull` 和 `npm install`）并重新启动。之后也请重启 AI 客户端，让它看到新工具。 如果 layerling 仍在运行，快捷方式只会再次打开它：请先关闭“layerling server”窗口。快捷方式打开的窗口会说明是否已更新，或为何跳过了更新，例如因为文件夹中的文件被改动过。如果想保持当前版本、不再更新，请在 layerling 文件夹中新建一个名为 no-update.txt 的空文件；删除它即可恢复更新。 你不需要发布说明里的 zip 文件。

更多：[设置](chapter:ai-with-mcp#setting-up)

### 哪些数据会发给 AI 提供商？

AI 读取的内容：当前打开的设计中的实体，以及它拍摄的视图图片。这些会像你在 AI 程序里输入的其他内容一样发给该程序的提供商。桥接本身运行在你的电脑上，不使用 AI 时，没有任何内容离开你的电脑。

更多：[AI 能做什么](chapter:ai-with-mcp#what-the-ai-can-do)

## 内存、速度与历史记录

### 为什么 layerling 处理我的 STL 时变慢？

STL 是由三角形组成的网格，非常大的网格会让编辑器变慢、占用大量内存，保存也会变慢。导入后，如果单个网格达到 400,000 个三角形，或整个设计达到 100 万个，layerling 会提示你。请先简化网格，只导入需要的部件，或者用 layerling 自带的形状来搭建部件。

更多：[大型网格](chapter:files-and-saving#large-meshes)

### 为什么表面纹理计算很慢，或会让设计变卡？

{{ui:inspector.surfaceTexture}} 会将实体细分为密集的三角网格（最多 600,000 个三角形），且每一步撤销历史都会在内存中保留一份网格副本。请用 {{ui:inspector.surfaceFacesPick}} 只在可见面上添加纹理（其余面保持较少三角形），适当加大 {{ui:inspector.surfaceSpacing}} 或降低 {{ui:inspector.surfaceDetail}}，并在切割和倒圆完成后最后施加纹理。若要保持 3D 视图流畅，可在设置中开启 {{ui:workspace.fastMode}}。

更多：[表面纹理](chapter:shapes#a-surface-texture)

### 为什么我的历史记录里少了一些步骤？

有两件事会缩短它。设置 {{ui:workspace.savedHistory}} 在你不更改时为每个设计保留 100 步，更早的步骤会被丢弃。另外，当设计太大、无法连同全部历史记录一起保存时，layerling 会只带一半步骤保存，再不行就再减一半，并告诉你。设计本身总是完整保存。

更多：[保存的历史记录](chapter:view-and-workplane#saved-history)

### 浏览器的存储空间满了怎么办？

不要关闭或重新加载标签页：最新的更改只存在于那里。先通过导出为 .lyl 保留一份副本。编辑器中的红色提示为此提供了按钮 {{ui:notice.designNotSavedSaveCopy}}：它会下载设计当前的样子，不含历史记录，即使存储空间已满也能使用。然后腾出空间：在历史记录视图中删除步骤，移除不再需要的设计，或者先备份再删除它们。

更多：[你的设计，你的备份](chapter:files-and-saving#your-designs-your-backup)

### 存储空间几乎是空的，设计却保存不了，怎么办？

浏览器常常设置为关闭时删除网站数据：即使它报告还有大量空闲空间，也只会给 layerling.com 大约 300 MB，用满后就会拒绝保存，而且在关闭所有窗口时还可能把你的设计一起删掉。先保住你的设计：当前这个通过导出为 .lyl，其他的用开始页上的 {{ui:dashboard.backupAll}}。然后允许网站在你的设备上保存数据（Chrome 中在 `chrome://settings/content/siteData`；已安装的应用也包括在内）。只有在不是这个原因时，才在浏览器设置中删除 layerling.com 的网站数据（Chrome 中在 `chrome://settings/content/all`），重新打开 layerling，再用 {{ui:dashboard.restoreBackup}} 把一切找回来。如果提示再次出现，请检查磁盘上还剩多少可用空间。 红色提示可以用右上角的箭头收起为一条小窄带，并可拖动标题栏移动。

更多：[你的设计，你的备份](chapter:files-and-saving#your-designs-your-backup)

### 一个设计最大能有多大？

没有统一的数字，取决于设计存放在哪里。在浏览器中，上限由浏览器决定，而不是 layerling：Chrome 和 Edge 允许一个网站使用最多 60 % 的磁盘空间，通常所有设计加起来有好几个 GB。单个设计（.lyl 或整体保存）压缩后最大 512 MB，解压后最大 1 GB，单个导入网格最多约 330 万个三角形。在自己的服务器上使用服务器存储时，每个设计同样为 512 MB。设计变大的主要原因通常是历史记录，因为每一步都保留自己的网格。窗口底部中间的小条显示设计离这个上限还有多远：它从绿色经黄色、橙色填到红色，指向它会显示历史记录的大小和浏览器存储的占用情况，点击则打开带大小的历史步骤列表。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### 我的设计太大，无法保存。怎么办？

它的历史记录和网格加起来占用的空间太大。项目数据在打包前的纯文本上限为 64 MB；这并不是磁盘上的文件大小，打包后的文件最大可达 512 MB。纯文本必须一次性读入浏览器标签页并转换为对象，这会占用其大小数倍的内存，而无论电脑有多少内存，单个标签页最多只能分到几个 GB。在这样提示之前，layerling 已经尝试过用更少的历史步骤保存。请在历史记录视图中删除历史记录，简化占用最大的导入网格，或者保存一个只含当前状态的 .lyl。编辑器里的红色提示带有 {{ui:historyView.delete}} 按钮，因此不必为此打开历史记录视图。如果消息说某一个对象太大，那就是单个网格或一个导入的文件超出了项目文件所能容纳的大小：这时碍事的不是历史记录，只有简化该网格或移除该对象才有用。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)和[简化导入的网格](chapter:files-and-saving#simplifying-an-imported-mesh)

### 浏览器内存不足。有什么办法？

这种情况出现在含数百万个三角形的网格上，其中某一步需要的内存超过了一个浏览器标签页所能分到的量。用 {{ui:editor.tool.simplify}} 减少导入网格的三角形，关闭其他标签页，然后再试一次。如果问题发生在保存时，缩短历史记录也有帮助。编辑器里的红色提示为此提供了 {{ui:historyView.delete}}。

更多：[大型网格](chapter:files-and-saving#large-meshes)

### 某个设计打开得很慢或根本打不开。我能做什么？

多半是它的撤销步骤历史记录变得非常大了。起始页上该设计菜单中的 {{ui:dashboard.openWithoutHistory}} 只读取当前状态；它会永久删除较早的步骤，所以如果你想保留它们，请先备份该设计。备份中的早期版本会作为新设计打开。

更多：[备份与转交](chapter:files-and-saving#backing-up-and-passing-on)

### layerling 卡顿。哪些设置有帮助？

设置中的 {{ui:workspace.fastMode}} 会关闭阴影、所有实体上的边线和相机惯性，并且只按屏幕分辨率绘制视图。检查浏览器是否使用了显卡：`chrome://gpu` 或 `edge://gpu` 页面上，WebGL 旁边应显示“Hardware accelerated”。大型导入网格是另一个常见原因。

更多：[layerling 卡顿的时候](chapter:view-and-workplane#when-layerling-feels-slow)

### 编辑器停住不动或计算很久。是等待还是重新加载？

先等一等。切割、分组和边缘处理在后台计算，运行期间会显示 {{ui:status.computing}}；抽壳之类的耗时任务会自行停止并给出提示，不做任何更改。如果 CAD 内核不得不重新启动，提示会说明这一点，无需重新加载。重新加载是安全的，因为每次更改都会自动保存，只有一个例外：当红色提示 {{ui:notice.designNotSavedTitle}} 显示时，请先导出一个 .lyl。

更多：[layerling 卡顿的时候](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling 提示它的一部分无法加载。怎么办？

程序的某个文件没有送达，或者它在你电脑上的副本已损坏。你保存的设计不受影响。在联网的情况下回到起始页，再次打开设计：layerling 会自己从服务器重新获取损坏的文件。如果提示仍然出现，请完全关闭 layerling，几分钟后再启动。不要为此清除浏览器数据：你的设计也会被一并删除。

更多：[更新](chapter:offline-and-install#updates)

### 3D 视图一直空白，或提示它无法启动。怎么办？

浏览器无法启动负责绘制 3D 视图的 WebGL。原因在浏览器或显卡驱动，而不在你的设计，你保存的设计也不会被删除。关闭其他含有 3D 内容的标签页并重启浏览器，开启硬件加速；如果某项隐私设置或扩展阻止了 WebGL，请允许它；并更新浏览器和显卡驱动。换一个浏览器试试是一种快速的检验方法。

更多：[layerling 卡顿的时候](chapter:view-and-workplane#when-layerling-feels-slow)

## 导入的模型

### 从其他 CAD 软件转过来：可以导入哪些文件格式，会保留哪些内容？

只要原 CAD 软件能导出，请优先导入 STEP：STEP 会带入精确的 CAD 几何（倒圆、倒角和曲面可直接编辑）、零件名称、颜色以及嵌套组合形式的装配体。STL、OBJ 和 3MF 会作为三角网格导入（3MF 与带 `.mtl` 或 ZIP 的 OBJ 会保留颜色，切片软件中涂色的 3MF 面也会保留涂色）；对机械类网格可运行 {{ui:editor.tool.makeExact}} 重建精确表面。对于 2D 轮廓，DXF 会按 4 mm 高度导入封闭图形并保留独立孔洞与真实圆弧，SVG 会成为可编辑的 4 mm 草图实体，PNG/JPG 图片则会描边转为草图。

更多：[导入](chapter:files-and-saving#importing)

### “简化网格”还是“转为精确实体”：该选哪个？

{{ui:editor.tool.simplify}} 保留一部分三角形，让沉重的模型变轻；它仍然是网格。{{ui:editor.tool.makeExact}} 把由平面、圆柱、圆锥和球面组成的模型重建为真正的 CAD 实体，这样圆角和倒角能沿着干净的边走，导出的 STEP 也带有真正的面。它最多处理 400,000 个三角形；人偶或扫描件仍然是网格。对于大型技术零件：先打开 {{ui:simplify.keepEdges}} 进行简化，再转为精确实体。

更多：[简化导入的网格](chapter:files-and-saving#simplifying-an-imported-mesh)和[将导入的网格转为精确实体](chapter:files-and-saving#making-an-imported-mesh-exact)

### 我的网格三角形太多，无法切割。这是固定上限吗？

不是。250,000 个三角形只是切割导入网格时的默认值，以免较慢的电脑卡住。先保存设计，再点击消息中提高上限的按钮；如果刚才是在分组，它会立即重新分组。你也可以在设置的{{ui:workspace.appearance}}中自行调整{{ui:workspace.booleanTriangleLimit}}，最高 500 万。在较快的电脑上，在 600,000 个三角形的网格上开一个孔只需几秒；200 万个三角形可能需要 20 秒或更久，并占用数 GB 内存。如果你的电脑吃不消，请先用{{ui:editor.tool.simplify}}减少网格的三角形。

很多时候根本不需要分组：没有分组的孔在导出时会从每个实体上分别挖掉。这样更快，而且像透光浮雕这样的多色模型会保留各个颜色层，分组则会把它们合并成一个实体。如果导出仍然很慢，而各实体只是相互接触，请在导出窗口中勾选{{ui:export.keepOverlaps}}。

更多：[简化导入的网格](chapter:files-and-saving#simplifying-an-imported-mesh)

### 为什么切割会失败？为什么提示我的网格“不是封闭的”？

只有表面封闭的实体才能被切割。如果导入的网格有缝隙，layerling 会指出是哪个部件以及开放边的数量，并将它排除在外。小孔它会自行补上；较大的孔必须在制作该模型的程序或网格修复工具中修复。打印检查会显示哪个实体是开放的。

更多：[检查打印](chapter:printing#checking-the-print)

### 怎样正确导入 SVG？

SVG 导入后是一个高 4 mm 的草图实体，它的点可以在草图模式中修改。导入前请在导入窗口中输入以毫米为单位的宽度；不填数字则保持它自身的尺寸。自相交的轮廓也会导入，但与自身重叠的地方会留空，就像一笔画成的五角星的中间；无法构成实体的形状会被略过并计数。这时请在绘图程序中合并各部分并闭合轮廓，然后重新导入。如果轮廓无法构建成精确实体，SVG 会以网格形式导入，编辑器会提示：网格没有填充设置，也没有 {{ui:nameTag.makeLayers}}。请先在绘图软件中把文字转换为路径：仍是文本的字母不会被读取。

更多：[导入](chapter:files-and-saving#importing)

### 如何获得多色 SVG 的轮廓或剪影？

多色 SVG 导入后每种颜色是一个实体，所以无法一次为所有实体设置填充。选中它的所有部分，点击视图栏中的 {{ui:camera.sketchFromOutline}}：从上方看到的整体轮廓会成为一个新草图，{{ui:sketch.finishSketch}} 将它变成实体。在它的属性中，{{ui:prop.sketchSilhouette}} 去掉孔，{{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} 把它变成外轮廓线。彩色部分保持不变。

更多：[填充与剪影](chapter:sketches#fill-and-silhouette)

### 怎样把导入的空心模型变成实心？

带壁厚、内部为空导出的模型由两层表面组成：外壳和内壳。两者同属一体，所以 {{ui:inspector.separateParts}} 不会把它们拆开。把一个简单的形状（例如盒子或球体）放进模型，让它盖满整个内部空腔，又不从壁上伸出来，然后选中两者并点击 {{ui:editor.tool.group}}：模型就成为实心的了。

更多：[分组](chapter:solids-and-holes#grouping)

### 可以平滑网格或移动单个点吗？

不可以。layerling 是为精确实体设计的，所以没有用来平滑或雕刻表面、拖动单个点的工具。扫描件或人偶请先在 MeshLab 或 Blender 中平滑，再导入。零件上的某个局部仍然可以在这里修补：{{ui:editor.tool.deleteFace}}可以从带有精确面的实体上去掉凸起或圆角；{{ui:faceTool.title}}可以把平面推出或推入；在台阶两侧各放一个小盒子并使用{{ui:editor.tool.hull}}，可以把台阶填平。突出来的部分，用设为{{ui:inspector.hole}}的形状切掉。

更多：[删除面](chapter:edges-and-hollowing#deleting-faces)和[将面推出或推入](chapter:select-and-arrange#pushing-a-face-out-or-in)

## 圆角与倒角

### 如何把盒子或平板的角做成圆角？

做新零件时，从{{ui:library.section.basic}}中选{{ui:shape.roundedBox}}，或选{{ui:shape.box}}——一经倒圆它就会变成圆角长方体。在属性里用{{ui:prop.cornerFillet}}，或拖动模型上的圆点，设定四个竖直角的半径；改变尺寸时它们仍保持圆形。{{ui:prop.topBottomFillet}}还会把顶部和底部的边做成圆角；做平板时保持为 0。对于已有的实体，选中它，点击{{ui:editor.tool.fillet}}，再点{{ui:edge.verticalEdges}}，设定大小后点击{{ui:edge.apply}}。

更多：[为边做倒角与圆角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 为什么圆角加不上去？

多半是对那个位置来说圆角太大了：它会延伸到相邻的面上，或者边的弯曲比圆角半径还急。通常少一两毫米就够了；在尖角处，圆角需要的空间比半径看上去的要多。如果这些边无法一起倒圆角，请一次少选几条；碍事的那条边会画成红色。{{ui:edge.findLargest}} 会替你找出合适的尺寸。

外侧的边还有一个变通办法：做一个轮廓和尺寸相同的简单形状，例如长方体或胶囊体，对它倒角或圆角，把它正好叠在零件上，选中两者并点击{{ui:editor.tool.intersect}}。只留下两者共有的部分，零件就得到了同样的边。这种方法只能去除材料。

更多：[为边做倒角与圆角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 为什么修改草图后我的圆角不见了？

用 {{ui:inspector.editSketch}} 更改草图之后，实体会重新生成，边也是新的。只要实体的边数和之前一样，layerling 就会把圆角和倒角重新加到位置与原来的边相同的边上。如果多了或少了一个角，它们就会被略去，提示信息会说明略去了多少。撤销可以恢复一切。

更多：[用它生成实体](chapter:sketches#making-a-body-from-it)

### 为什么导入模型的某些边无法选中？

STL、OBJ 和 3MF 只带来三角形，而边缘工具只能处理最多 4,000 个三角形的网格。{{ui:editor.tool.makeExact}} 会把技术零件变成真正的 CAD 实体，其上的钻孔有一条圆圆的完整边缘，圆角可以沿着它走。STEP 文件从一开始就带有精确几何。

更多：[将导入的网格转为精确实体](chapter:files-and-saving#making-an-imported-mesh-exact)

### 如何为带有表面纹理或高密度网格的实体上的开口做倒角或圆角？

{{ui:inspector.surfaceTexture}} 会将形状变成超过 {{ui:editor.tool.chamfer}} 与 {{ui:editor.tool.fillet}} 4,000 个三角形上限的密集网格，而用 {{ui:editor.tool.simplify}} 减到 4,000 个三角形又会破坏精细凹槽或纹样。请改为最后再加纹理：先取消分组，点击 {{ui:inspector.surfaceRemove}}（[[Alt+X]]）恢复光滑的精确实体，将其与孔分组后对开口边缘执行 {{ui:editor.tool.chamfer}} 或 {{ui:editor.tool.fillet}}，最后再重新应用 {{ui:inspector.surfaceTexture}}（关闭 {{ui:inspector.surfaceInside}}，或用 {{ui:inspector.surfaceFacesPick}} 仅选择外壁）。对于导入的 STL 网格，可将设为孔的 {{ui:shape.cylinder}} 与开口顶面齐平放置并将高度设为倒角尺寸，在 {{ui:inspector.taper}} 下开启 {{ui:inspector.keepProportions}}，让 {{ui:prop.topWidth}} 比 {{ui:prop.bottomWidth}} 大两倍倒角值后再分组，即可直接在网格上切出 45° 倒角。

更多：[表面纹理](chapter:shapes#a-surface-texture)和[为边做倒角与圆角](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## 分组、孔与尺寸

### 为什么拉伸分组时孔会变成椭圆？

调整分组大小时，里面的所有内容都会被拉伸，就像画在橡皮上一样。在分组设置的 {{ui:inspector.groupResize}} 下选择 {{ui:inspector.groupResizeKeepParts}}：横跨整个分组的部件会被拉伸，孔和小零件则保持原来的大小，以及它们到较近一侧的距离。

更多：[调整分组大小：保持孔和小零件](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 为什么把燕尾改为孔后会变大？

这样另一半才能滑进去：{{ui:shape.dovetail}}作为孔时，每边会按{{ui:prop.dovetailClearance}}增大，初始为 0.2 mm。显示的宽度和长度仍是实体的尺寸。{{ui:shape.profileBar}}也是如此。如果只需要一个梯形，请把{{ui:prop.dovetailClearance}}设为 0，孔就与实体完全一样大。如果零件在分组中，请用{{ui:group.edit}}打开分组，再选中该零件进行修改。

更多：[燕尾](chapter:threads-and-mechanics#dovetail)

### 分割零件时怎样改变燕尾榫的方向？

在燕尾榫设置里改，而不是转动平面：选择{{ui:split.connectors.dovetail}}后，关闭{{ui:split.dovetailAutoTurn}}，再设置{{ui:split.dovetailTurn}}。0 让榫舌沿长度方向，90 沿横向，中间的角度则转动相应的量。{{ui:split.connectorCount}}决定并排放几条榫舌。旋转整个设计没有用，因为自动方向跟随切割面。

更多：[分割](chapter:solids-and-holes#splitting)

### 为什么把群组调大时，我的螺纹尺寸保持不变？

位于平板中或周围没有圆壁的螺纹会保持原尺寸，让螺丝依然合适。贴在圆形物体（例如罐子或盖子）壁面上的螺纹，当你把群组在垂直于轴线的两个方向等比例调大时，直径会随它一起变大。螺距保持不变。把两半（罐子和盖子）按同样方式调整大小，它们就能继续旋合。如果想自己设定直径，请打开群组或取消编组，选中螺纹后输入直径。直接切在薄圆环上、没有单独内孔的螺纹孔，也会随圆环一起变大。

更多：[调整分组大小：保持孔和小零件](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 为什么我的螺纹孔量出来比输入的尺寸小？

视图中螺纹孔上显示的宽度包含孔口的倒角，而倒角比螺纹本身更宽。如果在那里输入 97.5 mm，螺距为 2 mm 的螺纹实际约为 95.3 mm，螺距也会略有变化。请改为在属性面板的{{ui:prop.diameter}}中输入尺寸，孔和与之配合的螺栓都要输入，并让两者的{{ui:prop.pitch}}相同。这样{{ui:prop.clearance}}会加到孔上，使孔变宽，绝不会变窄。如果在螺纹牙尖之间测量，任何螺纹孔都比它的直径窄。如果孔的一端比另一端窄，说明螺纹是锥形的，通常是选过 NPT 管尺寸、之后又改了尺寸而留下的。请在属性中点击{{ui:inspector.threadMakeStraight}}，孔和螺栓都要改。{{ui:prop.clearance}}只对{{ui:thread.bore}}有效：用作孔的{{ui:thread.rod}}没有间隙。{{ui:prop.diameter}}下方的一行显示这两个宽度，{{ui:thread.counterpart}}会添加一个已含间隙的配合零件。

更多：[3D 打印用的螺纹](chapter:threads-and-mechanics#threads-for-3d-printing)

### 为什么拉一侧时圆柱仍然是圆的？

圆柱只有一个直径，所以每个手柄都会同时改变两侧，无论 {{ui:inspector.keepProportions}} 是否开启。要得到椭圆，选中圆柱，在它的属性中点击 {{ui:inspector.makeEllipse}}：它会变成 {{ui:shape.ellipse}}，仍是同一个实体，之后可以分别设置长度和宽度。带倒角、圆角或壁厚的圆柱，经过包裹、切块或分组的圆柱，以及已经转为网格的圆柱，不能这样转换；这些情况请一开始就使用 {{ui:shape.ellipse}}。

更多：[形状的设置](chapter:shapes#the-shape-s-settings)

### 转动鼠标滚轮时，零件的尺寸会改变。如何避免？

点击数字框后，只要指针停在该框上，鼠标滚轮就会改变其中的数字；按住 [[Ctrl]] 时步进更小。输入后点击空白处，该框就不再响应。若要长期保护尺寸，请选中零件并点击设置顶部的盾牌图标（{{ui:contextMenu.lockShape}}），或按 [[Ctrl]]+[[Shift]]+[[L]]：零件仍可移动、旋转和分组，但尺寸保持不变。再次点击或按同一快捷键即可解锁。在编辑器中的任何位置按住 [[Ctrl]]（Mac 上为 [[Cmd]]）并滚动鼠标滚轮都不会缩放浏览器页面；如需缩放页面本身，请使用 [[Ctrl]]+[[+]]、[[Ctrl]]+[[−]] 和 [[Ctrl]]+[[0]]。

更多：[选择](chapter:select-and-arrange#selecting)

### 为什么分组失败？为什么结果有缝隙？

要么某个部件不是封闭的，提示信息会指出它；要么两个部件几乎相接，却没有真正接触。请取消分组，把部件精确对齐，或稍微改动一下尺寸或位置，然后重新分组。超过导入网格切割上限的非常密集的网格根本不会被合并。

更多：[分组](chapter:solids-and-holes#grouping)

### 为什么编组后有个零件不见了？

在一个组里，孔会切掉组内它接触到的每一个实体。本该放在孔里的零件（比如镗孔里的衬套），如果一步把所有东西编在一起，也会被切掉。用 [[Ctrl]]+[[Shift]]+[[G]] 重新解组，先把实体和它的孔编成组，再把这个组和那个零件一起选中，再编一次组。这样第一个组里的孔只切它组内的东西。

更多：[分组](chapter:solids-and-holes#grouping)

### 为什么我无法取消分组？

该分组或捆绑已锁定，或其形状已锁定（设置顶部的锁或盾牌图标亮起，控制柄旁也会显示一把锁）。按 [[Ctrl]]+[[L]]（形状锁定则按 [[Ctrl]]+[[Shift]]+[[L]]）解锁，或在设置或对象列表中点击锁或盾牌图标；之后 {{ui:editor.tool.ungroup}}（[[Ctrl]]+[[Shift]]+[[G]]）和 {{ui:inspector.separateParts}} 就会恢复可用。

如果拆分、缩放或编辑分组时被拒绝，且提示中提到了分组内某个零件的名称，说明该零件锁定了形状（在对象列表中展开分组即可看到它的盾牌图标）。选中该分组并按 [[Ctrl]]+[[Shift]]+[[L]] 或点击其盾牌图标，即可一次性解锁该分组及其内部所有锁定形状的零件。

更多：[分组](chapter:solids-and-holes#grouping)

### 怎样修改分组里的某一个部件？

选中分组并按 [[E]]，或者双击它。这时各部件会分开放置，可以修改；完成编辑时分组会重新生成。加在整个分组上的圆角和倒角在重新生成时会丢失。

更多：[编辑分组](chapter:solids-and-holes#editing-a-group)

### 能否把副本链接起来，改一个就全部跟着改？

不能，这是有意为之。在 layerling 里，你直接操作实体：所见即所得，修改一个零件绝不会在你不知情时改动另一个。layerling 不是参数化 CAD 软件，也不打算成为。零件之间的链接几乎会在每个工具中带来问题（分组中的孔、镜像、只给一个副本倒圆角、导出），会让 layerling 更难用，尤其是对初学者，而且开发和维护的工作量非常大。要一次修改多个副本，请全部选中：在设置中输入的尺寸会应用到每一个，并且每个都留在原位。

更多：[同时修改多个零件](chapter:select-and-arrange#changing-several-parts-at-once)

### 用手柄调整零件大小时，为什么保护区域不起作用？

保护区域只对围绕它缩放或变形零件的命令起作用：{{ui:scalePercent.title}}（右键点击零件）、拉伸，以及用于锥化、扭转或倾斜的{{ui:inspector.deformKeepingZones}}。如果你拖动手柄或输入尺寸，layerling 会像往常一样缩放整个零件，区域不起任何作用。另外请检查区域是否与零件重叠，以及区域的属性中是否勾选了{{ui:inspector.keepShapeZone}}。

更多：[按百分比缩放](chapter:select-and-arrange#scaling-by-percent)

### 怎样从之前的状态中取回某一个部件？

打开历史记录视图，把滑块移到仍含有该部件的状态，点击该部件并选择 {{ui:historyView.bringBack}}。一个副本会放进当前设计，样子和位置与当时相同，名称中带有时间。

更多：[回看：历史记录视图](chapter:select-and-arrange#looking-back-the-history-view)

### 怎样填平不再需要的孔？

如果这个孔仍是组的一部分，先用 {{ui:editor.tool.ungroup}} 拆开组，删除形成孔的实体，再把其余部分重新分组。如果它属于实体本身，选中该实体并点击 {{ui:editor.tool.deleteFace}}，按住 [[Shift]] 点击孔内以选中整个孔壁，再按 [[Delete]]：周围的面会自动补上缺口。有棱角的孔要逐个点击每面孔壁，有底的孔还要点击孔底。导入的 STL、OBJ 或 3MF 需要先执行 {{ui:editor.tool.makeExact}}。如果 layerling 提示无法补上缺口，就放一个自己的实体到孔里，再将两者分组。

更多：[删除面](chapter:edges-and-hollowing#deleting-faces)

### 怎样在三角形正中间开孔？

{{ui:editor.tool.align}}已经会按三边{{ui:shape.polygon}}自身的自然几何中心（即到三个角距离相等、轴或螺丝正应该放置的那一点）来居中。只需用{{ui:editor.tool.align}}让孔在左右和前后方向居中，孔就会正好落在正中间，无需额外移动。当{{ui:prop.length}}等于{{ui:prop.width}}乘以 0.866 时，{{ui:shape.polygon}}的三条边相等：宽 30 mm 时长为 25.98 mm。

更多：[放置与调整形状](chapter:shapes#adding-a-shape)

### 为什么我的草图线条又细又是虚线，而且生成不出实体？

{{ui:sketch.group.draw}}组里的{{ui:sketch.construction}}处于开启状态：此时新画的线是构造线，以细虚线显示，永远不会成为实体的一部分。用它的按钮或按 [[6]]（没有正在画线时）将其关闭。已经画好的线，单击它并选择{{ui:sketch.makeSolid}}即可变回普通线；多条线请先用{{ui:sketch.select}}框选。然后闭合轮廓，单击{{ui:sketch.finishSketch}}。

更多：[构造线](chapter:sketches#construction-lines)

### 由草图生成的实体有多高，怎样修改？

点击{{ui:sketch.finishSketch}}之前，可以直接在草图顶部栏设置{{ui:sketch.extrudeHeight}}（默认 10 mm）。之后也可以随时选中实体，像其他形状一样在属性中修改{{ui:prop.height}}。

更多：[用它生成实体](chapter:sketches#making-a-body-from-it)

### 怎样像 LightBurn 的偏移那样，在名字周围加一圈边？

选中文字，点击其设置顶部的{{ui:nameTag.makeLayers}}：字母保持在最上面，下面是各自颜色、更宽的分层。设置每一层超出字母多远，用 **–** 删去分层，勾选{{ui:nameTag.noHoles}}可得到没有孔洞的底板，需要时再添加{{ui:nameTag.keyring}}。对其他实体，使用{{ui:editor.tool.offset}}并勾选{{ui:offset.sideways}}，只扩大轮廓，高度不变。

更多：[分层与名牌](chapter:text#layers-and-name-tags)

### 怎样让零件之间的间距相等？

选中三个或更多零件，按 [[L]]（{{ui:editor.tool.align}}），然后点击某条线上中间点旁边那个两侧带短线的较宽的点。这样相邻边缘之间的距离处处相等，即使零件大小不同也一样；第一个和最后一个保持不动。如果同时选中了它们下面的扁平长方体，并且它在该方向上比所有零件都长，那么到它两端边缘的距离也相等。如果要按自己输入的间距重复一个零件，请使用{{ui:editor.tool.array}}。

更多：[等间距 (Equal gaps)](chapter:select-and-arrange#equal-gaps)

### 如何让掏空物体的底部比侧壁更厚？

在 {{ui:editor.tool.hollow}} 窗口中开启 {{ui:shell.floorOwn}} 并设置 {{ui:shell.floorThickness}}，例如 2 mm 的侧壁配 4 mm 的底部。如果实体已经掏空，就选中它，在 {{ui:editor.section.mirrorPattern}} 组中打开 {{ui:faceTool.title}}，点击底部内侧，选择 {{ui:faceTool.direction.out}}，将 {{ui:faceTool.inset}} 保持为 0，并把 {{ui:faceTool.depth}} 设为额外增加的厚度，例如在 2 mm 的侧壁下做 4 mm 厚的底部，就设为 2 mm。然后点击 {{ui:faceTool.apply}}。外形尺寸保持不变。

更多：[将面推出或推入 (Pushing a face out or in)](chapter:select-and-arrange#pushing-a-face-out-or-in)

### 怎样给抽屉做一个分格内胆？

添加一个比抽屉内部略小的盒子，点击 {{ui:editor.tool.hollow}}，只让 {{ui:shell.side.top}} 敞开。展开 {{ui:shell.extras}} 并打开 {{ui:shell.dividers}}：用 {{ui:shell.dividersGrid}} 设置横向和纵向各有几块，用 {{ui:shell.dividersManual}} 自己放置每一道壁，这样格子大小可以不同。然后点击 {{ui:shell.apply}}。以后想改隔板，在这个盒子上再次打开 {{ui:editor.tool.hollow}} 即可。

如果从外盒开始，请勾选 {{ui:shell.insert}}：隔板会变成可放入内部的独立托盘。一侧敞开的抽屉只能做不带隔板的活动托盘，因此要做分格抽屉，请把内胆单独打印成一个零件再放进去。

更多：[抽壳实体](chapter:edges-and-hollowing#hollowing-bodies)

### 为什么圆形阵列的副本离得这么远？

圆形阵列让副本围绕一个中心旋转，零件到这个中心的距离就是半径。如果没有设置旋转中心，中心就是打印平台的中央，所以离中央较远的零件会得到一个很大的圆。要得到紧凑的圆环，请把阵列里的 {{ui:array.centerX}} 和 {{ui:array.centerY}} 设为零件旁边的一点，它到零件的距离等于圆环应有的半径；或者在打开阵列之前用 {{ui:editor.tool.rotationPivot}} 点击该点附近的一个面。

更多： [阵列：直线与圆周](chapter:select-and-arrange#patterns-row-and-circle)

### 如何把零件分割成超过两块？

选中零件，打开 {{ui:split.title}}，保持在 {{ui:split.modeSplit}}，并将 {{ui:split.pieces}} 设为 2 到 10 之间的数字。所有切面会一次性均匀切出，每个切面都会带上你设置的连接件。如果零件太大、打印机放不下，请改选 {{ui:split.modeFit}}：它会同时沿 X、Y 和 Z 方向切割，分成能放上打印平台的最少块数。

分成超过两块时，无法手动指定每个切面的位置。若要在自己选定的位置切割，请将 {{ui:split.pieces}} 保持为 2 并先分割，然后选中想继续切的那一块，在下一个位置再次分割。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何只分割模型的一部分，例如只切房子的墙而不切屋顶？

{{ui:split.title}} 只切割选中的对象，而且切面总是贯穿整个选区。如果屋顶是单独的对象，只选中墙体进行分割即可，屋顶会保持完整。如果两者在同一个组里，请先点击 {{ui:editor.tool.ungroup}}。

如果整座房子是一个实体，请先把屋顶切下来：将 {{ui:split.orientation}} 设为 **Z**，把切面移到屋顶正下方并分割。然后只选中下面的部分，在需要的位置分割。若要再切一刀与第一刀交叉，请同时选中两半。

如果只想切一处，例如切掉人偶的一根手指，可以用{{ui:shape.box}}当刀具。添加它，设为{{ui:inspector.hole}}，再移动和旋转，让它盖住切口以外的全部部分而不碰到别处：它的面就是切割面。选中模型和{{ui:shape.box}}，点击{{ui:editor.tool.group}}。若要把切下的部分保留为单独的零件，让{{ui:shape.box}}保持{{ui:inspector.solid}}，同时选中两者，点击{{ui:editor.tool.cutOut}}，将模型设为{{ui:cutOut.host}}，打开{{ui:cutOut.keepBoth}}，并把{{ui:cutOut.clearance}}设为 0。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何选择分割时哪一半带凸销？

使用 {{ui:split.connectors.plugs}}、{{ui:split.connectors.lip}}、{{ui:split.connectors.dovetail}} 和 {{ui:split.connectors.snaps}} 时，凸销、止口、榫舌或夹持片始终位于切割平面箭头后方的一半（负侧），孔、凹槽、榫槽或插槽则位于箭头指向的一半（正侧）。点击 {{ui:split.title}} 窗口中的 {{ui:split.swapSides}}，即可原地将平面翻转 180°——在不移动切面的情况下互换两半的角色。燕尾榫在某一刀中，如果带减号的那一半比带加号的那一半能容纳更多凹槽（例如零件只在切口一侧加厚），会自动互换两半的角色，这样每一刀都能保留它的榫舌。

更多：[分割](chapter:solids-and-holes#splitting)

### 如何制作漏斗或空心圆锥？

从形状库（{{ui:library.section.vessels}}）中选取{{ui:shape.loft}}。将两个轮廓都设为{{ui:loft.round}}，给底部和顶部各自设定宽度和长度（即你的两个直径），再设定高度和{{ui:prop.loftWall}}（例如 3 mm）：实体就变成两端开口的管。{{ui:prop.loftTopWall}}可给顶部单独的壁厚，顶部的偏移和倾斜可使其向一侧倾斜（如倒料嘴），{{ui:prop.loftSegments}}决定它有多圆。

更多：[放样](chapter:threads-and-mechanics#loft)

### 怎样给任意实体加上沃罗诺伊图案？

选中实体，点击 {{ui:editor.tool.hollow}}，方向保持为 {{ui:shell.direction.inward}}，然后开启 {{ui:shell.openWall}}：沃罗诺伊单元会贯穿整个壁。{{ui:shell.openWallCell}} 和 {{ui:shell.openWallWeb}} 决定图案的疏密。如果无法切出单元，例如实体很小或很扁，请把单元调小。{{ui:shape.vase}} 和可打开的 {{ui:shape.egg}} 在各自的设置中有同样的开关。

如果图案只需留在表面，请使用 {{ui:inspector.surfaceTexture}} 并选择图案 {{ui:surfaceTexture.cells}}。需要带单元的平板时，使用 {{ui:shape.patties}} 并选择图案 {{ui:patties.pattern.cells}}；把 {{ui:prop.pattiesMode}} 设为 {{ui:patties.mode.pieces}} 并将其变为 {{ui:inspector.hole}}，与另一个实体编组后，就会在该实体上切出这些单元。

更多：[抽壳实体](chapter:edges-and-hollowing#hollowing-bodies)

### 怎样给可打开的蛋形加上沃罗诺伊镂空图案？

放置一个 {{ui:shape.egg}}，在 {{ui:prop.eggParts}} 中选择铰链、旋紧、插接、卡合或破壳两半，然后直接在蛋形设置中开启 {{ui:shell.openWall}} 即可——无需使用 {{ui:editor.tool.hollow}}，因为两半本身已是空心的。接缝环、接口、铰链节、开启拨片、平底和穿绳孔都会保持实体，{{ui:shell.openWallSupportFree}} 默认开启，可直接免支撑打印。

更多：[蛋形](chapter:shapes#egg)

### 把文字包裹到圆柱上之后，怎样再修改它？

包裹会把文字烘焙成网格，文字设置随之消失，也就不能再编辑。用 {{ui:editor.tool.undo}}（[[Ctrl]]+[[Z]]）撤销包裹，修改平面文字，再用相同的直径重新包裹；历史视图可以回看更早的步骤。为保险起见，包裹前先复制一份平面文字并隐藏副本，这样随时都能回到它。

更多：[包裹到圆柱](chapter:shapes#wrapping-around-a-cylinder)

### 我找不到某个零件了，它在哪里？

它很可能在离平台很远的地方。打开对象列表（{{ui:editor.tool.showOutliner}} 或 [[Ctrl]]+[[Shift]]+[[O]]），点击该零件并按 [[F]]：无论多远，视图都会转到它那里。要把它移回平台，请在其设置的 {{ui:inspector.position}} 中将 {{ui:prop.positionX}} 和 {{ui:prop.positionY}} 填为 0。如果名称旁的眼睛带有斜线，说明该零件只是被隐藏了；点击眼睛即可重新显示。

更多：[对象列表](chapter:select-and-arrange#the-object-list)

### 如何在尺寸输入框中输入单位或百分比？

任意长度字段都支持在数字后加单位（`mm`、`cm`、`m`、`in` 或 `"`、`ft` 或 `'`、`stud`）并自动换算为当前字段的单位，也支持英寸分数（`1 5/8 in`）、多单位组合（`1 ft 2 in`）以及加减运算（`1 in + 3 mm`）。在宽度、长度、高度和直径中，百分比按当前值计算：`50%` 减半，`110%` 增加十分之一，`(40+10)%` 也可以。像 `10+10%` 这样带百分号的加法不会被读取，因为它既可能表示 10.1 也可能表示 11——请改输入 `110%` 或 `10*1.1`。

更多：[形状](chapter:shapes#the-shape-s-settings)

### 如何把文字或零件放到另一个零件上？

选中它并按 [[C]]，或右键单击它并选择 {{ui:contextMenu.carry}}。它会像 Tinkercad 中的 Cruise 一样跟随鼠标指针，并平放在指针下方的面上，盒子的底面或斜面也可以。单击即可放下，[[Esc]] 则让它留在原处。{{ui:editor.tool.layFlat}} 的作用不同：它会转动零件，让你单击的面贴在工作平面上。

更多：[平放在某个面上](chapter:select-and-arrange#laying-flat-on-a-face)

### 如何把文字平齐地嵌入另一个零件?

放好文字,让它伸入零件的深度等于你想要的嵌入深度,并使它的顶面与表面齐平。选中文字和零件,点击{{ui:editor.tool.cutOut}},让{{ui:cutOut.clearance}}保持为 0,再点击{{ui:cutOut.apply}}:零件上会出现一个字形的凹槽,文字作为独立的实体平齐地留在其中,你可以给它换一种颜色,或用另一种耗材打印。徽标或任何其他实心体也是同样的做法。

更多：[从一个实体中挖出另一个实体](chapter:solids-and-holes#cutting-one-body-out-of-another)

### 有没有列出全部形状及其设置的清单？

有。[形状目录（PDF）](https://layerling.com/downloads/layerling-shapes-zh-cn.pdf)列出了形状库中的每个形状及其全部设置：初始值、取值范围和作用。它会在每次发布时重新生成。

更多：[全部形状一览](chapter:shapes#all-shapes-at-a-glance)

### 如何在零件上将徽标凹陷到指定深度？

将徽标（例如草图或导入的 SVG）放在要切入的面前面，比如盖子上方；两者不必接触。先选中徽标，再选中零件，点击 {{ui:editor.tool.punch}}。选择 {{ui:punch.depthLimit}}，设置 {{ui:punch.depth}}（例如 1 毫米），然后点击 {{ui:punch.apply}}：零件上就会出现一个徽标形状的平底凹槽。徽标留在原处；不再需要时可以删除或隐藏。如果凹槽里要嵌入第二种颜色的嵌件，请设置 {{ui:punch.clearance}} 以便装入。

更多：[将轮廓冲穿实体](chapter:solids-and-holes#punching-an-outline-through-a-body)

### 如何根据横截面建造船体或飞机机身？

将每个横截面（肋骨）分别绘制成独立草图或作为 SVG 导入，每个包含一个轮廓。将它们平放堆叠，每个放在沿船体对应的高度上，全部选中（最多十二个），然后点击 {{ui:editor.tool.loftSketches}}。设置中的 {{ui:inspector.loftSmooth}} 会让侧壁以一条平滑曲线穿过所有截面。完成后旋转实体，将船体放平。以后若要修改某个横截面，请用 {{ui:group.edit}} 打开该实体。

更多：[{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersection)

### 怎样把一张图片做成拼图？

把图片作为参考图片放在一块平板上方，点击其卡片上的 {{ui:referenceImage.paint}}。然后选中平板，点击 {{ui:editor.tool.jigsaw}}。颜色会留在拼图块上；需要多种颜色时，请导出为 3MF。

更多：[{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#jigsaw-puzzle)

### 可以打印形状库吗？

可以。[全部形状一览](chapter:shapes#all-shapes-at-a-glance) 按分类列出了形状库中的全部形状，附有图片和名称。上方的按钮可单独打印此页或保存为 PDF，每个形状下方都留有空白横线供您记录笔记。

更多：[全部形状一览](chapter:shapes#all-shapes-at-a-glance)

### 如何让两个旋合的零件在拧紧后对齐？

先将两个零件在工作平面上摆放在拧紧后的准确位置，使标记对齐、端面贴合。同时选中两个零件并从属性面板、右键菜单或命令搜索中运行 {{ui:inspector.matchThreads}}：layerling 会调整其中一个螺纹的 {{ui:prop.threadStartAngle}}，使消除间隙后的受力牙侧准确贴合。短时间试打后，如果打印端面或象脚效应让止位略有偏差，再按相差的角度微调 {{ui:prop.threadStartAngle}} 即可。

更多：[3D 打印用的螺纹](chapter:threads-and-mechanics#threads-for-3d-printing)

## 打印与导出

### STL、3MF、OBJ 还是 STEP：该选哪个？

给打印机用 3MF 或 STL。3MF 把每个实体保留为一个带名称和颜色的部件；STL 是单一颜色的一个网格。OBJ 也能携带颜色。STEP 用于其他 CAD 程序：它包含带圆角和倒角的精确几何。

更多：[导出](chapter:files-and-saving#exporting)

### 为什么我的 STL 大了或小了十倍？

STL 文件不带单位，只有数字。layerling 按毫米写入。若某个程序把这些数字当作厘米读取，模型就会大十倍。在该程序导入时选择毫米，或导出会写明单位的 3MF。如果 3MF 也偏大，请检查 layerling 中的单位：在{{ui:workspace.title}}中选择{{ui:scale.centimeters}}时，10 表示 100 毫米。 如果程序把这些数字当作英寸读取,模型会显得大 25.4 倍:一个高 3.5 英寸(88.9 毫米)的零件会以约 90 英寸导入。请在那里同样选择毫米。

更多：[导出](chapter:files-and-saving#exporting)

### 3MF 在切片软件里只打开在一块盘上。怎样让每个零件各占一块盘？

layerling 的 3MF 不带自己的盘：Bambu Studio 和 OrcaSlicer 只会连同项目设置一起读取 3MF 里的盘，而这些设置会替换你自己的打印机、耗材和工艺配置，所以导出时不写入。打开文件后在切片软件里按 **Arrange**（A）：占满大部分打印平台的零件会一盘放一个。或者在导出的{{ui:export.plates}}下选择{{ui:export.platesEach}}：得到一个 ZIP，每块盘一个 3MF；使用{{ui:export.saveToShared}}时则在服务器文件夹中生成各个单独文件。

更多：[导出](chapter:files-and-saving#exporting)

### 我能设计比打印机热床更大的东西吗？

可以。在{{ui:workspace.title}}的{{ui:workspace.workplane}}中，{{ui:workspace.size}}列表最大可选 2000 × 2000 毫米，{{ui:workspace.width}}和{{ui:workspace.length}}各可输入最多 5000 毫米。要打印时，请先在开始页面该设计的菜单中用{{ui:dashboard.openCopy}}建立副本，因为接下来的步骤会把零件彼此移开。在副本中，于同一位置的{{ui:workspace.printer}}里选择你的打印机：每个打印板就会与它的热床一样大。零件太大时，选中它，用{{ui:editor.tool.split}}中的{{ui:split.modeFit}}切开。然后在不选中任何东西的情况下，点击{{ui:editor.tool.buildPlates}}，再点击栏中的{{ui:plates.arrange}}；打印板放不下的会留在原处，悬在空中的零件选中后按 [[D]] 即可落下。

更多：[打印板](chapter:view-and-workplane#build-plates)

### 怎样把我的颜色带进切片软件？

导出 3MF。每个实体都保留自己的颜色，涂了多种颜色的实体，其面上带有上色信息。Bambu Studio 和 OrcaSlicer 在打开时会询问这些颜色如何对应到你的耗材。每个实体都以其颜色对应的耗材导入，你可以在切片软件中更改；有多种颜色的实体还会用对应的耗材为其面涂色，这样 OrcaSlicer 以及基于它的切片软件也能带上这些颜色。导出窗口在 {{ui:export.colors.title}} 下列出各颜色，编号顺序就是切片软件把它们设为耗材 1、2、3 … 的顺序：如果打印出来颜色对调了，请检查每个编号对应的耗材。两种几乎一样的颜色仍会成为两种耗材；{{ui:export.colors.merge}} 会把它们合并为一种。
任意另外两种颜色可在 {{ui:export.colors.combine}} 下合并：选择要去掉的颜色和它变成的颜色。这样也能去掉一种几乎处处都被涂盖、最后一点残留却仍成为单独耗材的颜色。
要把 3MF 导入已经打开的 Bambu Studio 项目吗？这时 Bambu Studio 会保留项目的耗材，并按文件中的编号给上色的面上色：文件中为耗材 2 的粉色，会落在项目的耗材 2 上。所以请在导出窗口中为每种颜色选择它在打印机中所在耗材的编号。设计会记住这些编号；没有颜色使用的编号在文件中成为未使用的耗材，{{ui:export.colors.renumber}} 会把颜色恢复为原来的顺序。

如果您的切片软件（例如 Creality Print）没有读取各个独立实体的颜色，请选中所有零件，点击{{ui:editor.tool.group}}，打开{{ui:inspector.multicolor}}（[[Shift+M]]），然后重新导出 3MF。如果扁平的彩色层上下叠放，最好保持为独立实体或捆绑：分组后，切片软件中的颜色可能渗到下面的层。STL 从不携带颜色；PrusaSlicer 2.9 可读取 3MF 涂色（最多 15 色），而 Cura 会忽略 3MF 颜色，需要按层高换色或按颜色分别导出文件。

更多：[多色上色](chapter:shapes#painting-in-several-colours)

### 怎样打印 TPU 和 PETG 这样的两种材料，让它们牢固地连在一起？

在切片软件中打开 **beam interlocking**（梁互锁）：在两种耗材接触的地方，它会把各自的梁打印进对方，并每隔几层改变方向。OrcaSlicer、Bambu Studio 和 PrusaSlicer 2.9 都有这个功能，默认关闭。layerling 这边需要两个无间隙接触的实体：用{{ui:editor.tool.split}}切开零件，把{{ui:split.connectors}}设为{{ui:split.connectors.none}}，给每一半设置各自的颜色，然后导出 3MF。在切片软件中，让两者保持为同一个对象的零件。如果希望模型本身也能把它们扣住，请改选{{ui:split.connectors.dovetail}}，把{{ui:split.connectorClearance}}设为 0，并关闭{{ui:split.dovetailChamfers}}。请先打印一个小测试件，因为并非每对材料都结合得一样好。

更多：[分割](chapter:solids-and-holes#splitting)

### 我的零件装不到一起。需要多大间隙？

通常是 0.2 到 0.4 mm，取决于打印机。配合测试可以测出它：打印带七个孔的小板，找出销子还能在其中转动的最紧的孔，把这个值填为你的打印机间隙。之后新建的盖子、燕尾榫和螺纹都会以它为起点。如果零件在设计中已经套在一起，请在 {{ui:editor.tool.clearance}} 的列表中选中这一对，再点击 {{ui:fitPiece.make}}：只会切出需要配合的部位，成为两个可以先打印的小零件。

更多：[打印机间隙：配合测试](chapter:printing#your-printer-s-play-the-fit-test)

### 我的积木太紧或太松。怎样找到合适的配合？

选中一块积木，在它的设置中点击 {{ui:workspace.fitTestMake}}。打印板上会放置十二块小积木，每块的配合不同，数值标在正面。打印后在你已有的积木上试一试。把咬合最好的那块的数值填到任意一块积木的 {{ui:brick.play}} 中，再点击 {{ui:brick.playForAll}}：设计中的所有积木都会使用此配合，新积木也以它开始。已锁定的积木和组中的积木保持各自的数值。如果底部用另一个数值咬合得更好，就打开 {{ui:brick.playUnderOwn}}，并把它填到 {{ui:brick.playTubes}} / {{ui:brick.playPins}}。如果积木在只有边缘压在凸点上的位置容易脱落，就调大 {{ui:brick.wall}}。

更多：[积木](chapter:shapes#building-bricks)

### 螺栓能拧进打印的螺母，却拧不进螺纹孔，为什么？

{{ui:thread.bore}}和{{ui:thread.nut}}的切削方式相同，但它有自己的设置，不会沿用螺母的设置。最简单的办法：复制能配合的螺母，把{{ui:inspector.threadRole}}改为{{ui:thread.bore}}，这样会保留{{ui:prop.clearance}}和轴向间隙，然后设置长度。接着对零件执行{{ui:editor.tool.ungroup}}，用这个螺纹换掉旧的，再重新{{ui:editor.tool.group}}。穿过厚零件的螺纹比螺母里的长，转起来更紧；如果仍然卡住，把{{ui:prop.clearance}}再增加 0.1 mm。

更多：[3D 打印用的螺纹](chapter:threads-and-mechanics#threads-for-3d-printing)

### 打印前可以检查活动零件吗？

layerling 不模拟运动、关节或流动，但您可以逐个位置检查零件。{{ui:editor.tool.clearance}} 会显示每一对零件是否重叠、接触或过紧。对于会转动的零件，请用 {{ui:editor.tool.rotationPivot}} 把旋转中心放到轴线上，在 {{ui:inspector.rotation}} 中输入角度，然后再次检查。这样只能发现您试过的位置上的碰撞。

更多：[检查间隙](chapter:measuring-and-notes#checking-clearance), [旋转与设置旋转中心](chapter:select-and-arrange#rotating-and-setting-the-pivot)

### 打印前如何检查盖子是否与盒子匹配？

选中盖子或它的盒子，然后点击 {{ui:editor.tool.clearance}}。用 {{ui:editor.tool.lid}} 制作的盖子即使放在盒子旁边也会有自己的一行：检查会设想盖子已盖在盒子上，并显示侧面最窄的间隙。如果盖子盖不上，挡住的部分会显示为红色。如果间隙太紧，请用更大的 {{ui:lid.gap}} 重新制作盖子。旋盖、卡口盖、滑盖，带铰链、锁扣或系带的盖子以及分割的盖子会在列表中标为 {{ui:clearance.kind.unchecked}}；对于这类盖子，请打印一小对测试件。

更多：[检查间隙](chapter:measuring-and-notes#checking-clearance)


### 修改盒子之后，怎样再修改盖子？

选中盒子或它所在的组，再次打开 {{ui:editor.tool.lid}}：面板会从现有盖子的设置开始。修改需要的项，例如 {{ui:lid.slideSide}}，再点击 {{ui:lid.apply}}：盖子会在原位更新，孔洞和其他部件都保持原样，不会多出一个盖子。只有把盒子自身的组也取消分组时，才会重新做成一个新盖子。

更多：[为开口的物体做盖子](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### 盖子的铰链和卡扣应该选哪一种？

{{ui:lid.hingeStyle}} 下的铰链中，{{ui:lid.hingeStyle.outside}} 开启角度最大并支持免销钉 {{ui:lid.hingeSnap}} 卡扣和分体盖，{{ui:lid.hingeStyle.flush}} 将铰链隐藏在壁内（开启约 140°），{{ui:lid.hingeStyle.pivot}} 让内嵌盖绕两侧销轴翻转（约 95°）。小盒子可以用{{ui:lid.hingeDots}}，不需要会断的销钉：两个凸点咔嗒卡进盖子。{{ui:lid.latchStyle}} 下的锁扣中，{{ui:lid.latchStyle.draw}} 拉紧力最强（最适合配合 {{ui:lid.gasket}}），{{ui:lid.latchStyle.snap}} 直接印在盖子上无散件，卡扣也可用 {{ui:lid.latchInPlace}} 原位一体打印。若用 PLA 打印且频繁开合，请选择不弯折塑料的 {{ui:lid.latchStyle.turn}}、{{ui:lid.latchStyle.bolt}}、{{ui:lid.latchStyle.slider}} 或 {{ui:lid.latchStyle.hook}}。

更多：[为开口的物体做盖子](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### 为什么 layerling 说某个部件放不进打印机？

该部件超出了打印板边缘，或者高度超过了你所选打印机能打印的高度。这只是一条提示，可以关闭。请在设置中选择你的打印机，或用 {{ui:editor.tool.split}} 切开过大的部件。如果不想看到该提示，请点击其中的 {{ui:status.bedOverhangOff}}。

更多：[部件放不下时](chapter:printing#when-something-does-not-fit)

### 如何按抽屉和打印机尺寸调整并拆分 Gridfinity 底板？

先在 {{ui:workspace.title}} 中选择你的打印机，开启 {{ui:prop.gridfinityLargePlate}}（最多 16 × 16 格），再在 {{ui:prop.gridfinityDrawerWidth}} 和 {{ui:prop.gridfinityDrawerDepth}} 中输入抽屉内径：layerling 会用整格 42 mm 单元和实心边框填满抽屉并预留 0.5 mm 间隙。然后点击 {{ui:inspector.gridfinitySplit}}，按网格线将其切分为可放入打印热床的最少块数，并通过 {{ui:prop.gridfinitySwallowtail}} 燕尾键、{{ui:prop.gridfinityClipNotches}} 卡扣或无散件的 {{ui:prop.gridfinityPuzzle}} 拼接口连接。勾选 {{ui:inspector.gridfinitySplitOwnPlates}} 可将每块放到独立打印板上，有提供时还可开启 {{ui:inspector.gridfinitySplitStaggered}} 或 {{ui:inspector.gridfinitySplitStrips}}。

更多：[Gridfinity](chapter:threads-and-mechanics#gridfinity)

### 为什么打印件侧面的孔顶部会下垂？

水平的孔在顶部需要桥接，耗材会在那里下垂。顶部带尖角的孔可以避免这一点，因为每一层都落在下一层上。单个孔：添加{{ui:shape.teardrop}}形状，设为孔并与零件分组。多个孔：打开{{ui:holePattern.title}}，在{{ui:holePattern.form}}中选择{{ui:holePattern.form.teardrop}}。

更多：[泪滴孔](chapter:threads-and-mechanics#teardrop-hole)

### 如何让细销钉或螺丝孔更结实？

细销钉常常在与零件相接的地方断裂，因为切片软件的外壁在那里就结束了，后面只剩下填充。在零件内部加入极窄的缝隙就能改善：切片软件会在缝隙周围生成额外的壁，从外面完全看不出来。对于销钉，添加两个厚 0.3 mm 的 {{ui:shape.box}}，在销钉中心十字交叉，让它们向上伸入销钉约 10 mm、向下伸入零件同样深度。把两者都设为孔，并与销钉和零件分组。对于螺丝孔，在周围套一个壁厚 0.3 mm 的 {{ui:shape.tube}}，同样设为孔并分组。缝隙与外表面或螺丝孔之间应留出约 0.8 mm 的材料，也就是 0.4 mm 喷嘴的两条线宽。缝隙必须在内部保持封闭：在到达任何表面前至少留出 1 mm，因为贯通的管会从零件中切出一个松动的套筒。缝隙需要多宽取决于切片软件和喷嘴，所以先查看分层预览。如果那里没有出现额外的壁，就把缝隙稍微加宽一点。

更多：[分组](chapter:solids-and-holes#grouping)

### 为什么模具工具会提示倒扣（undercut），该如何处理？

倒扣是指母模在分型线上方比下方更宽的位置，会导致硬质铸件无法从硬质模具中脱模。{{ui:editor.tool.mold}} 会在母模上用红色标出倒扣，并通过 {{ui:mold.direction.auto}} 选择倒扣最少的开模方向（也可用 {{ui:mold.direction.free}} 自由倾斜）。若 {{ui:mold.kind.twoPart}} 仍会卡住，可将 {{ui:mold.parting}} 移至最宽处、旋转母模、在四周均有凹陷时改用 {{ui:mold.pieces.four}}，或改选柔性硅胶模（{{ui:mold.kind.box}} 或 {{ui:mold.kind.skin}}）。

更多：[模具与冲模](chapter:edges-and-hollowing#molds-and-dies)

## 关于 layerling

### layerling 是怎么做出来的？费用是多少？

layerling 由开发者每天全职投入，并与 AI 代理一起开发。一个代理完成一项改动，其他代理独立地审查它、设法找出错误并测试，然后再交回第一个代理去修正。这样来回要经过很多轮，每一轮都要花很长时间，因为在任何内容发布之前，每一步都要认真检查。别人为 layerling 贡献的模块要经过完全相同的检查，用户的反馈和 pull requests 也一样：这一切都由 AI 来处理。

layerling 免费、无需账户，并且会一直免费。但做出它并不免费：它背后的 AI 代理每个月都要花很多钱，而且 layerling 是一份全职工作，也得养活做它的人。一笔[小额捐款](support:)可以帮助支付这一切：AI 的工作、服务器和开发者的时间。

更多：[自行运行](chapter:offline-and-install#running-it-yourself)

### layerling 免费吗？我可以出售用它设计的东西吗？

layerling 是采用 AGPL-3.0 许可证的自由软件，无需账户。该许可证针对的是程序本身：任何人修改 layerling 并通过网络提供给他人使用，也必须提供源代码。它对你制作的模型不设任何条件。你导入的字体和模型保留它们各自的许可证。

如果你想支持这个项目，一笔[小额捐款](support:)可以帮助分担服务器和开发费用。捐款完全自愿，layerling 中的任何功能都不取决于它。

更多：[自行运行](chapter:offline-and-install#running-it-yourself)

### 我可以在学校班级中使用 layerling 吗？

可以。在 layerling.com 上或安装为离线应用后，班级无需账户或登录即可开始；{{ui:workspace.simpleMode}}（`?mode=simple`）会为低年级学生精简工具栏，{{ui:workspace.classicLook}} 与 Tinkercad 的网格和光照一致，而起步 `.lyl` 文件可以附带分步[备注](chapter:measuring-and-notes#notes)和[{{ui:editor.attachments}}](chapter:files-and-saving#attachments)。如果你在校园网或云服务器上自托管 layerling，`LAYERLING_SHARED_PROJECTS_DIR` 配合 `LAYERLING_NEW_DESIGNS_ON_SERVER=always` 会把所有设计保存在服务器上，学生可通过 {{ui:dashboard.openCopy}} 打开模板，而位于 Basic Auth 或学校单点登录之后的 `LAYERLING_USER_HEADER` 会将每位学生隔离到服务器上的 `.users/<user>/` 目录中。
设置 `LAYERLING_TEACHERS` 后，其中列出的教师还会看到 {{ui:shared.studentsFolder}} 文件夹，并能以副本方式打开每位学生的设计，不会改动学生的文件。

更多：[在学校和课堂中使用 layerling](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### 怎样报告错误或提出需求？

页脚中的 {{ui:editor.bugReport}} 会保存一个 ZIP，里面有该设计和一段关于版本、网址与浏览器的简短文字；其中不含个人信息，但如果你运行的是自己的副本，报告中会包含其网址。请把它附在论坛或 GitHub 的讨论区里。两处都欢迎提问和提出愿望。

更多：[报告问题](chapter:files-and-saving#reporting-a-bug)和[帮助与反馈](chapter:offline-and-install#help-and-feedback)

### 在哪里可以下载 layerling 的标志？

图形标志、适用于浅色和深色背景的文字标志以及应用图标，都可以在[标志页面](/logos.html?lang=zh-cn)下载，提供 SVG、透明背景 PNG 和一个完整的 ZIP 压缩包。欢迎在介绍 layerling 的视频、教程、文章或论坛帖子中使用。同一页面还提供个人主页横幅（例如用于 MakerWorld），以及可放在模型照片角落的“Made in layerling.com”徽章。

更多：[帮助与反馈](chapter:offline-and-install#help-and-feedback)
