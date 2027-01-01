---
title: 快速上手
summary: 五分钟从一张空白页面做出第一个 3D 打印零件，无需账号，无需安装。
---

layerling 是一款直接在浏览器里运行的 3D 打印设计程序。你用简单的形状搭出零件，在它上面挖孔，把边缘变圆，然后交给切片软件。无需安装，也无需注册。你做的设计只保存在你自己的电脑上。

![layerling 的起始页：顶部是“新建 3D 设计”，下面是你的设计，以及快速指南。](shot:start-page)

## 创建设计

打开 [layerling.com](https://layerling.com/)。在起始页点击 {{ui:dashboard.createDesign}}。编辑器会带着一个空的工作平面打开，所有东西都在这个网格上成形。

如果你已经有文件想接着做，用 {{ui:dashboard.importGeometry}}。它支持 layerling 设计（`.lyl`），也支持 STL、OBJ、3MF、STEP、SVG、DXF、PNG 或 JPG 文件。也可以把文件从文件管理器拖到起始页上。

你所有的设计随后都会出现在起始页上，并带有预览图。它们保存在浏览器的存储空间里，每次更改后自动保存，所以没有保存按钮。**layerling 不对保存在浏览器里的设计承担责任。** 浏览器可能出故障，浏览器更新也可能带来问题，所以要不时用起始页上的 {{ui:dashboard.backupAll}} 备份你的设计，或者把它们保存为文件。备份可以通过 {{ui:dashboard.restoreBackup}} 恢复。如何把设计打包成文件并转交他人，见[文件与保存](chapter:files-and-saving)。 如果想要一个提醒，请在设置（标题行中的齿轮）里打开{{ui:workspace.confirmTabClose}}：之后在关闭或刷新带有已打开设计的标签页之前，浏览器会先询问。这项设置对此浏览器中的每个设计都有效。

## 编辑器一览

![标注了各区域的编辑器：上方是功能区，左侧是视图立方体，其下是视图栏，旁边是状态消息和对象列表，右侧是所选形状的属性。](shot:editor-areas)

- **上方**是**功能区**。它按任务分类：{{ui:editor.group.clipboard}}、{{ui:editor.group.history}}、{{ui:editor.group.shapes}}、{{ui:editor.group.visibility}}、{{ui:editor.group.combine}}、{{ui:editor.section.mirrorPattern}}、{{ui:editor.section.splitShape}}、{{ui:editor.section.edgesWalls}}、{{ui:editor.section.surface}}、{{ui:editor.group.arrange}}、{{ui:editor.group.print}} 和 {{ui:editor.group.file}}；{{ui:editor.group.help}} 位于其上方的标题行，选项卡旁的小房子图标可回到起始页，旁边的加号按钮（{{ui:dashboard.createDesign}}）可直接开始一个新设计。窗口太窄、放不下所有组时，最少用的组会收进一个写着组名的按钮，下方挂着一个组颜色的小箭头：指向或点按它，它的工具就在下方展开。收起的 {{ui:editor.group.history}} 是例外：它的按钮就是 {{ui:editor.tool.undo}} 本身，只有下方的箭头才会打开 {{ui:editor.tool.redo}} 和其余工具。{{ui:editor.group.shapes}} 按钮下也挂着同样的箭头：鼠标在箭头上停一下，形状库就会打开；鼠标离开后不久它会再关上，除非你点击了按钮、在库里操作过或把它固定住。右上角放大镜左边的图钉则让所有组保持展开。把鼠标停在图标上就能看到名称，灰色的也一样；{{ui:interactiveHelp.title}}（{{ui:editor.group.help}} 下的问号，或 Shift+F1）点一下就能解释任何图标，并带你到本指南中对应的小节。凡是看到小问号的地方，比如形状的设置里、形状库中或工具窗口里，它都会直接带你到本指南对应的章节。灰色的图标还会说明它在等什么，例如 {{ui:editor.needs.oneBody}} 或 {{ui:editor.needs.locked}}。找不到某个工具？按 [[Ctrl]]+[[K]] 并输入它的名称；空白设计会在视图底部提醒你。
- **中间**是工作平面。你在这里放置形状、把它们拉成想要的形状，并看到结果。
- **右侧**显示所选形状的**属性**：颜色、尺寸、位置以及组成该形状的其他内容。输入数字比拖动更精确。
- **左侧**是视图栏，上方是视图立方体。它们带你在这个场景中移动，详见[视图与工作平面](chapter:view-and-workplane)。
- **视图栏旁边**会打开**对象列表**（[[Ctrl]]+[[Shift]]+[[O]]），列出设计中的所有形状。详见[选择与排列](chapter:select-and-arrange)。
- **视图左上角**会出现**状态消息**，在 layerling 有话要告诉你时显示，比如某个工具正等着你做什么。没有要说的，它就不出现。 在合并等步骤之后，它会简要说明刚才做了什么，并提供{{ui:shortcuts.undo}}；在设置中关闭{{ui:workspace.showStepNotices}}即可不再显示这些提示。
- 启动圆角、阵列或抽壳等工具时，**工具窗口**会在工作平面上方打开。挡住内容时，拖动标题栏把它移开。
- **最上方**可以在 {{ui:editor.modeGeometry}} 与 {{ui:editor.modeSketch}} 之间切换、重命名设计，以及选择语言和配色方案。

## 工作区周围的按钮

把鼠标停在按钮上就能看到名称。如果不确定某个按钮的作用，点击 {{ui:interactiveHelp.title}}（位于 {{ui:editor.group.help}} 区域，快捷键 [[Shift]]+[[F1]]），再点那个按钮。下面是被问得最多的几个。

### 粘贴

{{ui:editor.tool.paste}}（[[Ctrl]]+[[V]]）会把用 {{ui:editor.tool.copy}} 复制的内容加入设计。{{ui:common.duplicate}} 则一步完成复制和粘贴。 粘贴时，每个零件会放在原位置稍旁边一点。来自其他程序的零件可能落在离平台很远的地方，为此设置中 {{ui:workspace.controls}} 下有 {{ui:workspace.pasteCentered}}：粘贴时，这些零件会一起放到工作平面中央并落在上面。要粘贴到某个位置，在那里右键单击并选择 {{ui:contextMenu.pasteHere}}，或把指针指向那里并按 [[Ctrl]]+[[Shift]]+[[V]]。各部件会一起以中心对准该位置，并立在工作平面上。启用{{ui:inspector.snapGrid}}时，两种方式都按网格步长放置：位于网格上的零件，其副本也位于网格上。

### 删除

{{ui:common.delete}}（[[Delete]]）移除所选形状。{{ui:editor.tool.undo}} 可以把它们找回来。

### 取消分组

{{ui:editor.tool.ungroup}}（[[Ctrl]]+[[Shift]]+[[G]]）把所选分组重新拆成组成它的那些形状。由包含多个独立轮廓的草图生成的实体也能这样拆开，每个轮廓变成一个独立实体，各自保留自己的草图。

### 工作区设置

{{ui:editor.workspaceSettings}} 打开工作区的设置：单位、平台大小、打印机、网格、颜色、光照等。详见[视图与工作平面](chapter:view-and-workplane)。

### 主题

最上方的 {{ui:common.theme}} 决定 layerling 的外观：跟随系统、浅色、银灰、深色或石墨色。

### 重命名设计

= {{ui:dashboard.nameAndDescription}}打开一个窗口，同时编辑设计的名称和说明。

{{ui:editor.renameProject}}：最上方名称旁边的铅笔图标。输入新名称并按 [[Enter]]。旁边的{{ui:dashboard.nameAndDescription}}按钮会打开一个窗口，名称和说明都在其中。

### 设计名称

设计的名称（{{ui:confirm.projectName}}）位于最上方。点击它，输入，按 [[Enter]] 即保留该名称。

### 显示选项

{{ui:editor.visibilityOptions}}，即眼睛图标旁的箭头，里面是你可显示或隐藏的内容：对象列表、你隐藏的所有东西、选中项以外的所有东西（{{ui:contextMenu.hideOthers}}）、备注以及打印的悬垂。详见[选择与排列](chapter:select-and-arrange)。

### 隐藏所选

{{ui:editor.tool.hideSelected}}（[[Ctrl]]+[[H]]）隐藏所选形状。它们仍留在设计和对象列表中；{{ui:editor.visibilityOptions}} 可以让它们重新显示。

### 搜索命令

{{ui:palette.open}}：输入你要找的东西——一个工具、一个形状或一项设置——然后点击结果。

### 隐藏视图栏

{{ui:camera.hide}} 收起左侧的视图栏，给工作区腾出更多空间；{{ui:camera.show}} 会把它们调回来。

### 吸附网格

属性面板底部的 {{ui:inspector.snapGrid}} 是移动和调整尺寸时吸附的步距。它旁边的小开关 **mm | in** 用来切换单位。详见[视图与工作平面](chapter:view-and-workplane)。

### 单位和比例

{{ui:inspector.snapGrid}} 旁的开关 **mm | in** 会为本设计更改单位、平台网格和吸附步距。当设计中包含积木或正在使用 **stud** 单位时，旁边还会出现第三个按钮 {{icon:BrickUnitIcon}}。当前单位的按钮会显示你在设置中选择的比例（用 cm、m 或 ft 代替 mm 或 in），其悬停提示会给出完整比例，例如 1:10（厘米）。

### 页脚

在窗口底部：{{ui:dashboard.sponsor}} 通往可以支持本项目的页面；{{ui:dashboard.userGuide}} 打开本指南；{{ui:dashboard.faq}} 打开其中的常见问题页面；{{ui:dashboard.forum}} 通往提问、提想法和报告错误的地方（GitHub 上的讨论区，德语用户则为 drucktipps3d 论坛）；**Facebook** 通往那里的用户群组；{{ui:editor.bugReport}} 生成一个用于问题报告的 ZIP 文件；**GitHub** 通往 GitHub 上的项目，版本号则打开发行说明。法律声明和隐私政策的链接属于你所使用的那份 layerling 的运营者。在开始页面，{{ui:dashboard.shortcutsLink}}会打开键盘快捷键列表，版权信息和隐私政策位于下方的小行中，在商标说明旁边。开始页面上 **Facebook** 旁边的 **Logos** 可打开标志、个人主页横幅和徽章的下载页面。

### 专注模式

= 隐藏标题栏和页脚以腾出更多工作空间；点击紧凑专注栏中的退出按钮或按 [[Ctrl]]+[[Shift]]+[[F]] 即可恢复。

在小屏幕上，{{ui:focusMode.enter}}把标题栏和页脚让给工作区：右上角带两个向外箭头的按钮、[[Ctrl]]+[[Shift]]+[[F]] 或命令搜索都可以开启它。功能区上移，视图一直延伸到窗口边缘。功能区下方的小工具条保留了返回起始页的房子图标、用于{{ui:dashboard.createDesign}}的加号按钮、{{ui:editor.modeGeometry}} 和 {{ui:editor.modeSketch}} 选项卡、放大镜、设置以及带两个向内箭头的按钮（用于退出专注模式）；拖动小工具条的手柄可以把它移到别处，双击手柄可放回原位。layerling 会在此浏览器中记住这个选择；当浏览器占满整个屏幕（F11）时，会自动进入专注模式。
该栏还显示设计的名称；点击它即可在不退出专注模式的情况下重命名设计。
将鼠标指针在窗口底边稍作停留，页脚就会浮现于视图上方；移开后片刻又会隐藏。

### 预览与演示

想不受编辑器干扰地查看模型时，按 [[Ctrl]]+[[Alt]]+[[P]] 打开{{ui:viewMode.preview}}：功能区、标题行、页脚、对象列表、属性和相机栏都会隐藏，带网格的工作平面和视图立方体保留。按 [[Ctrl]]+[[Alt]]+[[F]] 打开{{ui:viewMode.presentation}}：只留下模型，没有工作平面和选择，浏览器全屏显示，适合展示设计或截取干净的屏幕截图。再按同一键、[[Esc]] 或右上角的按钮即可恢复原样；两者也都在命令搜索中。在打开的草图中也可使用：预览中可以继续绘制，[[Esc]] 先结束线条、工具和选择，然后才结束视图；演示只显示图形，可以移动和缩放，没有转盘。 在演示中，按 [[T]] 或点击 {{ui:viewMode.turntable}} 按钮，视图会绕模型缓慢旋转，适合展示或录制简短的屏幕视频；用鼠标拖动可暂停。有多个打印板时，转盘绕当前打印板上的部件旋转；退出演示时，会恢复之前的视角和缩放。旁边的 {{ui:viewMode.save}} 会把完整的一圈做成可以发送的文件，例如发给客户：12 秒的视频，或在许多邮件和论坛中自动播放的动态 GIF。它从当前看到的角度和缩放开始，只显示模型，并以设计的名称命名；按 [[Esc]] 取消。{{ui:viewMode.background}} 为演示设置单独的颜色，让白色或很浅的零件更醒目：可选现成的颜色、颜色区域中的任意颜色，或输入十六进制值。所选颜色会保留到下次，也用于保存的文件，而编辑器的背景不变；{{ui:viewMode.backgroundEditor}} 可恢复原样。草图则显示在其图纸的颜色上。{{ui:viewMode.text}} 可在模型旁的角落放几行文字，例如名称、客户和日期，颜色可自选，背后可带或不带底框。保存的文件中也会包含这些文字。它们属于该设计，会随 `.lyl` 文件一起传递，收到文件的人都能看到。{{ui:viewMode.explode}} 用滑块把零件拉开，显示它们如何组装：选择 {{ui:viewMode.explodeAll}} 时从中心向外，否则沿 X、Y 或 Z 移动。沿一个轴时，第一个零件留在原处，其他零件按叠放的顺序依次离开；对外壳来说就是 Z，上方依次是电路板、盖子和螺丝。捆绑中的零件分别移动，分组作为一个零件移动。保存的文件按滑块的位置显示零件。设计不会改变，每次演示都从 0 % 开始。

![预览模式：只剩下带网格的工作平面、视图立方体和模型，右上角有“退出预览”按钮。](shot:preview-mode)

## 你的第一个零件

举个例子，我们做一个带孔的立方体。

1. 点击功能区中的 {{ui:editor.addShape}}，选择 {{ui:shape.box}}。这个形状现在挂在鼠标指针上。在工作平面上点一下即可放下。
2. 在右侧设置尺寸，比如长 40 mm、宽 40 mm、高 20 mm。
3. 用同样的方式在中间放一个 {{ui:shape.cylinder}}，直径 14 mm、高 30 mm。它应该比立方体高，这样才能贯穿整个立方体。
4. 选中圆柱体，点击右侧的 {{ui:inspector.hole}}。它会变为半透明：这个实体变成了一个从材料中去除东西的工具。
5. 同时选中两个形状，点击 {{ui:editor.tool.group}}。立方体现在有了一个孔。

![圆柱体是孔，并从立方体顶部伸出来。](shot:hole-before)

![分组之后，立方体上有了一个孔。](shot:hole-after)

孔、槽和凹坑就是这样做的。[实体与孔](chapter:solids-and-holes)一章有详细说明。

## 上次访问之后的新内容

= 按最新版本优先的顺序打开各版本的新增功能列表。

更新之后再次打开 layerling 时，起始页上的一张卡片会列出你上次离开之后新增的内容：从那时起的每个版本，最新的在最上面。隔了很久没来，就在卡片里向下滚动。在它们下面，{{ui:whatsNew.earlier}} 会把上次访问之前的版本也加进来。用 {{ui:whatsNew.dismiss}} 关掉它，它就会一直消失到下一次更新。起始页页脚的 {{ui:whatsNew.footerLink}} 随时可以再次显示最新的新增内容。在编辑器中，右上角 {{ui:editor.guide}} 旁边的 {{ui:whatsNew.footerLink}} 按钮或命令搜索会打开同一份列表；你试用新功能时，它一直开在设计旁边。浏览器会记住你上次看到的版本，关于你的任何信息都不会离开它。

有时上方还会出现第二张卡片：layerling 作者的通知，例如关于回复会变慢的休息期。它只在指定的日子里显示，{{ui:announcement.hide}} 可将其隐藏。有些通知（例如节日问候）在最初几天会一直显示，之后才能隐藏。

在你自己电脑或服务器上的 layerling 副本中，有可用更新时会出现一个按钮 {{ui:update.previewShow}}，可以在安装前列出这次更新带来的内容。只有你按下按钮时，列表才会从 GitHub 获取。

## 从设计到打印

零件做好后，点击 {{ui:editor.export}}，选择 STL 或 3MF 并下载文件。在你的切片软件中打开它，例如 Bambu Studio、PrusaSlicer、OrcaSlicer 或 Cura。如果在设置中选好了打印机，你在建模时就能看出零件是否能放进打印平台。详见[打印](chapter:printing)。

> **提示：** 如果你来自 Tinkercad，会很快上手：平台、形状、实体与孔、分组、对齐和镜像的用法几乎一样。新东西主要是倒角与圆角、抽壳、螺纹和草图。 你自己的 Tinkercad 设计也可以带过来，见 [文件、保存与分享](chapter:files-and-saving)。
