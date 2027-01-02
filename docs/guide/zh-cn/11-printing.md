---
title: 为 3D 打印做准备
summary: 选择自己的打印机，在部件放不下时收到警告，并正确摆放部件。
---

## 选择打印机

打开设置（标题行里的齿轮图标，{{ui:editor.workspaceSettings}}），切换到 {{ui:workspace.workplane}} 区域。在 {{ui:workspace.printer}} 下，可以从 230 多种常见型号的列表中选择自己的打印机，包括 Bambu Lab、Prusa、Creality、Anycubic、Elegoo 等众多品牌。

![已选择打印机的工作平面设置。打印平台尺寸和最大打印高度来自切片软件配置。](shot:settings-workplane)

会有三件事发生：

- 工作平面采用打印平台的尺寸。
- 工作平面的角落会显示打印机名称及其构建体积。如果这些文字碍事，可以用 {{ui:workspace.showPlateLabels}} 将其关闭，该开关在 {{ui:workspace.workplane}} 下；位于左前方的设计名称也一样。使用 Bambu Lab H2D、H2D Pro、H2C 或 X2D 时，打印板上还会以阴影标出两个喷嘴中只有一个能到达的条带。
- 部件放不下时，layerling 会**警告**。想把零件放在平台旁而不出现提示，请在{{ui:workspace.workplane}}中关闭{{ui:workspace.warnBedOverhang}}；导出时仍会警告。点击提示中的 {{ui:status.bedOverhangOff}} 效果相同。

大多数打印机配置来自 OrcaSlicer。如果不想使用打印机，选择 {{ui:workspace.printerNone}}。也可以手动设置工作平面的尺寸。

FLSun、SeeMeCNC 等品牌的三角洲（Delta）打印机以及 Anycubic Predator 使用圆形打印平台。选择这类打印机后，工作平面也变成圆形，宽度与平台相同；实体一旦超出边缘就算太大。圆形实体按自身轮廓测量，而不是按包围它的方框，所以几乎和平台一样宽的圆柱体也能放下。

## 部件放不下时

伸出打印平台边缘的实体会被标记。消息会说明是哪几侧超出、超出多少。部件**过高**时同样如此：高度从最低的实体算起，与切片软件放下模型的方式一致。

![长方体比 Bambu Lab A1 mini 的打印平台更宽。底部的消息给出了超出多少。](shot:printer-overhang)

警告不会阻止你继续工作。它只是一个提示，免得你到了切片软件里才发现部件太大。太大的部件通常可以分割：用 {{ui:editor.tool.split}} 切成两半，分别打印。

点击提示中的{{ui:status.bedOverhangMove}}按钮，超出侧边的实体会放回打印板上，避开板上的其他东西；按 [[Ctrl+Z]] 撤销。

如果有意把部件停在平台旁边，点击消息中的小叉。警告随即对这些实体消失。一旦其中一个重新放得下、之后又被你移出去，或者有别的实体伸出，消息就会再次出现。隐藏的实体从不计入，所以把停放的部件隐藏起来同样有效。

## 正确摆放部件

部件在平台上的摆放方式决定其强度和外观。{{ui:editor.group.arrange}} 区域中的两个工具可以帮忙：

- {{ui:editor.tool.layFlat}}：点击一个面，部件就以该面朝下摆放。一键找到最佳打印方向。
- {{ui:editor.tool.dropToWorkplane}}（[[D]]）：当部件悬在空中时，将其放到工作平面上。

关于方向，有几条经验法则：

- 大平面朝下。这样粘得最牢。
- 细长且受力的部件，摆放时不要让层纹与受力方向垂直。层间结合是最弱的方向。
- 避免超过 45° 的悬垂，或者在切片软件中为其添加支撑。

## 查找悬垂

在眼睛图标旁的下拉菜单（{{ui:editor.visibilityOptions}}）中，**显示悬垂**会开启悬垂标记。所有向下倾斜超过 45° 的面都会显示红白斜线——这些地方打印机需要支撑。贴在平台上的面不会被标记。这样在设计时就能看出球体、拱形或水平孔能否不加支撑打印；[泪滴孔](chapter:threads-and-mechanics)正是为此而生。转动部件，或用 {{ui:editor.tool.layFlat}} 让它以另一个面朝下，斜线会立即随之更新。

打印机能够应付多陡的倾斜，在设置的 {{ui:workspace.appearance}} 下设置：从 30°（谨慎）到 70°（适合散热良好的打印机）。位于另一个实体内部或搭在其上的面可能仍显示斜线，但不计入视图下方的数字，也不计入打印检查：它会作为那个实体的内部被打印出来。

## 倾斜零件的支撑肋

以一条棱边倾斜打印的零件（例如 45°）往往完全不需要支撑：它的面足够陡。但它立在一条细棱上，可能会倒。{{ui:supportRib.title}} 可以托住它：在它的下表面下方留一点间隙立起一条薄肋，站在椭圆底座上，再用细小的连接桥把零件固定住。请先把零件转到棱边上，让它立在打印板上。

![以 45° 倾斜立着打印的平板，由下表面下方的支撑肋托住。](shot:support-rib)

1. 选中零件，在功能区的 {{ui:editor.section.splitShape}} 组中单击 {{ui:supportRib.title}}，或右键单击零件，或用 [[Ctrl]]+[[K]] 查找。
2. 单击下表面上要放支撑肋的位置。该面必须朝下、倾斜 15° 到 75°，并一直延伸到打印板；支撑肋从你单击处沿该面笔直向下。如果零件的底部棱边已倒圆或倒角，该面可以在打印板上方最多 3 mm 处结束：请单击圆角上方的平面。
3. 按照切片软件设置 {{ui:supportRib.nozzle}}、{{ui:supportRib.layerHeight}} 和 {{ui:supportRib.firstLayer}}。支撑肋厚度为两条喷嘴线宽，与零件的间隙为半条线宽；每个连接桥宽一条线、高正好一层，并落在打印的某一层上，因此切片软件会把它打印成一条细线，能干净地掰掉。{{ui:supportRib.height}} 表示支撑肋沿该面向上到达多高（开始时为一半），{{ui:supportRib.bridgeSpacing}} 表示连接桥之间的距离，以整层计。
4. 在 {{ui:supportRib.more}} 中可以手动设置厚度、间隙、连接桥宽度和底座厚度（在此之前它们跟随喷嘴和层高），以及底座宽度、底部和顶部的圆角。当{{ui:supportRib.bridgeGap}}大于 0 时，连接桥不再伸入零件，而是在零件前这么远处停止（在层内测量）：切片软件会把每座桥打印成独立路径，它靠线条的挤压托住零件，取下时不留痕迹（半条线宽，即 0.4 mm 喷嘴的 0.2 mm，是不错的起点）。同时加大{{ui:supportRib.gap}}，让连接桥仍然跨过其中一段。
5. {{ui:supportRib.apply}} 添加支撑肋。勾选 {{ui:supportRib.bundle}}（初始为开）时，支撑肋与零件捆绑在一起：它们一起移动，作为并排的两个实体进入切片软件，打印时由连接桥连接。

支撑肋是网格实体：要修改它，请删除后重新创建。每次使用生成一条支撑肋；创建前要改选另一面请单击 {{ui:supportRib.repick}}，要更多支撑肋请再次打开该工具，或用 {{ui:editor.tool.array}} 重复该支撑肋。支撑肋不能伸入零件的任何地方，零件也必须立在打印板上，否则窗口会说明原因。你的设置会保存在这个浏览器中，供下一条支撑肋使用。

{{ui:clearance.title}}和{{ui:printCheck.title}}认得支撑肋：连接桥伸入零件，支撑肋和连接桥很薄、以一层的高度跨过间隙，这些都是有意为之，不会报告。用 layerling 1.148.0 制作的支撑肋还没有这个标记；重新创建一次，检查就会略过它。

## 壁厚、间隙与倒角

- 壁至少要有两条挤出线宽，即 0.4 mm 喷嘴对应 0.8 mm。结实的部件需要 1.2 至 2 mm。
- 两个部件互相配合的地方需要间隙：通常为 0.2 至 0.4 mm，视打印机而定。打印大件之前，先做一对小测试件。
- 很多人会给贴着平台的底边倒一个小角。这样可以防止首层外扩（“象脚”）。

## 打印机间隙：配合测试

每台打印机打印出的孔都比图纸略小、销钉比图纸略粗，而且各有各的偏差，所以两个打印件之间需要多少间隙，起初只能靠猜。不如测一次：在设置的{{ui:workspace.workplane}}下，{{ui:workspace.fitTestMake}}会在平台上放一个配合测试件。它是一块 60 × 20 × 4 mm 的板，上面有七个孔，都用于同一根 5 mm 销钉，每个孔按 5 mm 加两倍的 0.05、0.10、0.15、0.20、0.25、0.30 或 0.40 mm 绘制，旁边凸印着数值；另外还有这根 5 mm 销钉本身，立在板旁边，顶端有一个小倒角。它由普通形状组成，所以可以和平台上的其他部件一起打印，无需支撑。

![{{ui:fitTest.name}}](shot:tool-fit-test)

在热床前后移动的打印机上，又高又细的销钉无论加不加裙边，都可能晃动脱落，或底部打得起波纹。创建配合测试前勾选 {{ui:workspace.fitTestBase}}：销钉会立在一块粘住热床的 10 mm 小板上。它不碰底座凹槽的壁，而是立在槽底的一个小凸块上；打印后来回掰动销钉即可掰下。

按它摆放的样子打印，然后把销钉带倒角的一端朝前，从最紧的孔开始依次插入。**销钉仍能转动的最紧的那个孔**就给出你的打印机的间隙。在{{ui:workspace.printerPlay}}中输入这个数字，或在输入框下方的数值中点选它。间隙按每侧计，单位为毫米，浏览器会为所有设计保存它；输入框为空表示尚未测量。
如果有多台打印机，请先在 {{ui:workspace.printer}} 中选择要用的那台：每台打印机都保存自己的间隙，新的使用从设计所设打印机的间隙开始。没有自己间隙的打印机使用未选择打印机时设置的间隙。

从此以后，新的使用都会以这个间隙而不是内置数值为起点：{{ui:editor.tool.lid}}工具中的{{ui:lid.gap}}和{{ui:lid.hingePinPlay}}，新建{{ui:shape.dovetail}}、{{ui:shape.profileBar}}、{{ui:shape.snapFit}}、{{ui:shape.bearing}}、{{ui:shape.egg}}、{{ui:shape.foldingHandle}}、{{ui:shape.frenchCleat}}、{{ui:shape.drawerCabinet}}和{{ui:shape.energyChain}}的间隙，以及 U 形槽{{ui:prop.uChannelLid}}的间隙，新建螺母或螺纹孔的{{ui:prop.clearance}}——取间隙的两倍，因为它是整个直径上的余量——以及{{ui:editor.tool.clearance}}中的{{ui:clearance.threshold}}。{{ui:editor.tool.split}}中所有连接件的{{ui:split.connectorClearance}}也是如此。{{ui:editor.tool.jigsaw}}中的{{ui:jigsaw.play}}也从该值开始。{{ui:editor.tool.adapter}}中的{{ui:adapter.joinGap}}和{{ui:shape.lightLetters}}中的{{ui:lightLetters.clearance}}也是如此。壁{{ui:shell.direction.outward}}生长时，{{ui:editor.tool.hollow}}中的{{ui:cutOut.clearance}}也从该值开始。只要这样的字段仍保持该数值，旁边的{{ui:printerPlay.fromFitTest}}就会说明这个数字的来历。一体打印的铰链和{{ui:editor.tool.flexi}}工具的关节保持 0.4 mm：一体打印时，它们的缝隙在层与层之间也必须保持张开，而单独打印的销钉测不出这一点。压入磁铁（{{ui:editor.tool.split}}的磁铁除外）或 Gridfinity 键的余量，以及为买来的插座或电路板留的余量，也都保持各自的数值。设计中已有的实体永远不会改变，你打开的设计也不会。

## 在纸上检查尺寸

需要与别的东西配合的零件（风扇、电路板、螺丝孔布局），在 3D 打印前可以先在纸上快速检查。打印一张纸只要几秒；试打件要花时间和耗材，尺寸不对还得重打。

1. 选择零件，单击 {{ui:editor.export}}，选择 **2D** 格式，再选 PDF。
2. 在 {{ui:export.drawing.paper}} 中选择打印机里的纸张，A4、A3、US Letter 或 US Tabloid。更大的图纸会分到多页上。
3. 以 100 % 或“实际大小”打印，不要选“适合页面”。
4. 用尺子量一个总尺寸。如果与旁边的数字一致，打印就是真实比例：把实物放上去比对。

纸张无法显示 3D 打印机的偏差：塑料会略微收缩，孔会偏紧。上面的配合测试可以看出这一点。关于图纸的更多内容见 [文件、保存与分享](chapter:files-and-saving)。

## 检查打印

{{ui:editor.tool.printCheck}} 位于 {{ui:editor.group.print}} 中 {{ui:editor.tool.clearance}} 的旁边。它检查选中的对象；没有选中任何对象时，检查所有可见对象，并在一个窗口中说明打印时会出什么问题。五行检查中，没发现问题的显示为绿色，发现问题的显示为橙色，并说明是什么、在哪里：

- **{{ui:printCheck.thin.title}}**：比喷嘴两条线更薄的地方——0.4 mm 喷嘴时为 0.8 mm。切片软件会省略这样的壁，或只打印成一条脆弱的线。在窗口顶部的{{ui:printCheck.nozzle}}中选择你的喷嘴（0.2 到 0.8 点一下即可，其他尺寸填在输入框中）。过薄的地方会在实体上涂成带浅色网格的红色，这一行会给出最薄处以及过薄表面的面积。小于 1 mm² 的地方和尖锐边缘（例如楔形的棱边）不计入。
- **{{ui:printCheck.floating.title}}**：既不接触平台也不接触其他零件（容差 0.05 mm）的实体或实体中分开的部分。它会被打印在半空中。放在一个立着的零件上的零件没有问题。完全位于工作平面以下的零件也会列在这里：它不会被打印出任何部分。
- **{{ui:printCheck.contact.title}}**：平台上第一层相对其高度很小的零件，例如球体或尖端朝下的圆锥。它在打印时可能脱落。当每毫米高度对应的立足面（在平台上方 0.1 mm 处测量）小于 0.5 mm² 时给出警告：球体总是低于这个值，10 mm 的立方体为 10。
- **{{ui:printCheck.overhang.title}}**：与**显示悬垂**相同的数值，使用那里设置的角度。
- **{{ui:printCheck.openMesh.title}}**：有开放边、或有三个及以上面共用的边的导入网格。切片软件只能猜测这种网格的内部在哪里。
  若开口较小或为小型平面缝隙，{{ui:printCheck.openMesh.closeHoles}} 会在一次撤销步骤中将其封闭，并检查网格是否已封闭；大型开口保持不变。

![右侧壁只有 0.6 mm 厚的托盘：打印检查把它涂成红色，并在窗口中列出。](shot:print-check)

点击某一行的{{ui:printCheck.show}}会把相机移到那里；它会选中悬空的零件、接触过少的零件和开放网格，对于悬垂则会打开**显示悬垂**。某个发现项正在显示时，它的按钮会变为{{ui:printCheck.hide}}，点击即可再次隐藏，这样就能单独查看一个发现项。过薄的壁从一开始就会显示。关闭窗口时，**显示悬垂**会恢复为检查之前的打开或关闭状态（如果期间手动切换过，则保持不变）。相互重叠的实体会合并后再检查，就像切片软件合并它们那样。如果窗口打开时修改了设计，会显示{{ui:printCheck.stale}}；点击它或{{ui:printCheck.checkAgain}}即可。[[Esc]] 关闭窗口。设计本身不会改变。AI 可以用 `layerling_check_print` 做同样的检查。这个窗口只做检查，不会打印或保存任何内容：要打印，请用 {{ui:editor.group.file}} 组中的 {{ui:editor.export}} 为切片软件导出模型。窗口中的 {{ui:printCheck.openExport}} 会关闭检查并打开导出。

### 打印分析与分层视图

{{ui:editor.tool.layerCheck}} 位于 {{ui:editor.tool.printCheck}} 旁边，更进一步：它把选中的对象（或所有可见对象）切成打印机逐层打印的层，并把每一层与下面一层比较，一次完成。你不必逐层翻看来寻找问题：窗口会列出它的**发现项**，先是问题（红色），再是提示（黄色），从下往上排列。每一行说明位置和严重程度，例如“第 83–97 层（16.6–19.4 mm）：悬垂 62°，1.4 cm²”，以及怎样补救。连续多层在同一位置有相同问题时，合并为一个发现项。

![球体的打印分析。](shot:layer-view)

在查看各层之前，它先检查整体：伸进打印平台的零件（{{ui:finding.kind.inBed}}；工作平面以下的层不计入）、悬浮在平台上方的零件、不封闭的网格、比设置中所选打印机更大的零件。然后逐层检查：{{ui:finding.kind.unsupported}}（下面什么都没有就开始的地方，例如 T 形的两臂）、{{ui:finding.kind.overhang}}（与竖直方向夹角 45° 起为提示，60° 起为问题）、{{ui:finding.kind.bridge}}（跨度 10 mm 起为提示）、{{ui:finding.kind.thinWall}}（小于喷嘴的两条线宽）、{{ui:finding.kind.smallIsland}}（小于 2 mm² 且延续 2 mm 或以上的独立区域）以及 {{ui:finding.kind.adhesion}}。在顶部选择 {{ui:layerCheck.layerHeight}} 和 {{ui:layerCheck.nozzle}}；各项界限在 {{ui:layerCheck.advanced}} 下。小于 0.05 mm² 的地方（例如尖端或最后一层）不作评估。检查在后台运行并显示进度条；{{ui:layerCheck.stop}} 会立即停止它。

单击一个发现项：**分层视图**会在它涉及的第一层打开，相机移到该位置，该位置在这一层上涂成红色或黄色，下面的层仍然可见。滑块竖立在沿高度的截面轮廓旁边；它旁边的标记显示发现项所在的位置，单击某个标记即可跳过去。在滑块上，[[↑]]、[[↓]]、[[←]] 和 [[→]] 移动一层，[[Page Up]] 和 [[Page Down]] 移动十层，[[Home]] 和 [[End]] 跳到两端，[[空格键]] 播放，[[N]] 跳到下一个发现项，[[Shift+N]] 跳到上一个。{{ui:layerCheck.view.mode}} 可选 {{ui:layerCheck.view.mode.upTo}}、{{ui:layerCheck.view.mode.only}} 或 {{ui:layerCheck.view.mode.range}}；后面还没打印的层可以显示为淡淡的影子。对于 layerling 有对应工具的发现项，会有一个按钮打开该工具：{{ui:finding.action.dropToPlate}}、{{ui:finding.action.layFlat}} 或 {{ui:finding.action.supportRib}}。修改设计后，列表会标为已过时，直到你单击 {{ui:layerCheck.checkAgain}}。关闭窗口后，相机回到原来的位置。这不是切片预览：支撑、填充和打印时间请以切片软件为准。

## 准备就绪时

点击 {{ui:editor.export}}，然后选择 **STL** 或 **3MF**。STL 是最简单的格式。3MF 会保留各个实体的名称和颜色，因此在多色打印时很方便。导出窗口还会估算该部件带壁和填充打印需要多少克、多少米耗材（并在下方显示实心重量）。更多内容见[文件与保存](chapter:files-and-saving)。
