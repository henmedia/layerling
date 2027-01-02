---
title: 放置与调整形状
summary: 形状库、用数字和手柄设置尺寸、颜色、旋转、锥度与扭曲。
---

layerling 里的每个零件都从一个形状开始。用这些形状，你可以搭建其他一切：形状彼此互补、相互挖空，或合并成一个新形状。

## 添加形状

单击功能区中的 {{ui:editor.addShape}}。形状库随即打开。

![形状库。每一张小图都是由形状的真实几何体渲染出来的。](shot:shape-menu)

形状库是一份分成若干部分的列表，从 {{ui:library.section.basic}} 到 {{ui:library.section.bricksAdapter}}，每部分旁边标有其中形状的数量。点击某部分的名称会把它折叠起来，浏览器会记住你折叠了哪些；第一次时全部展开。最上方的 {{ui:library.recent}} 保存你最近放入的四个形状。搜索框可以按名称和其他相关词查找形状，英文和德文也可以：输入 "USB" 会找到 {{ui:shape.port}}。输入时只显示有匹配结果的部分；清空搜索框后，你折叠的部分会恢复原样。顶部的 {{ui:myShapes.title}} 在你保存形状之前只占一行。搜索框下方的 {{ui:library.foldAll}} 会一次折叠所有部分，并变成 {{ui:library.openAll}}；{{ui:library.chooseSections}} 让你勾选形状库要显示哪些部分，给那些你从不使用的部分。被隐藏的部分仍然参与搜索，所以其中的形状依然很容易找到；底部的一行会说明有多少部分被隐藏，并可以调出这个选择。 标记为收藏的形状也会紧接在 {{ui:library.recent}} 之后显示在 {{ui:library.favorites}} 中；{{ui:myShapes.title}}、{{ui:library.recent}} 和 {{ui:library.favorites}} 同样可以折叠并在 {{ui:library.chooseSections}} 中隐藏，手动折叠 {{ui:myShapes.title}} 时其按钮行也会一并隐藏。 如需带笔记栏的可打印全部形状总览，请参阅 [全部形状一览](#all-shapes-at-a-glance)。

每选一个形状，形状库都会关闭。拖动它的标题栏可以移动它，这样你就能把它放到不遮挡目标位置的地方，例如属性面板上方；双击标题栏可让它回到按钮下方，你上次留下的位置会保存在浏览器中。标题栏中的图钉可让形状库保持打开，方便你连续放置多个形状。拖动它的左、右、下边缘以及底部两个角可以调整它的大小，最大可到屏幕允许的宽高；尺寸也会保存在浏览器中，双击边缘可恢复。拉窄后，形状库会隐藏名称，只显示图片；指向某个形状时才出现名称。

选择一个形状。它会跟随鼠标指针，并在你单击的位置落下。把它移到某个实体上方，它会贴到指针下的面上，斜面也一样，就像 Tinkercad 的 Cruise；在空白平台上方，它会落在工作平面上。[[Esc]] 取消放置。等待单击的工具（例如卷尺、直角尺、备注、{{ui:camera.placeWorkplane}}、{{ui:editor.tool.layFlat}} 或边缘工具）在你选择形状时会被关闭，因此单击会放置形状。反过来，开启其中某个工具会把形状放下。如果你更希望形状直接出现在平台中央，可以在设置中关闭单击放置（{{ui:workspace.controls}} 区域，{{ui:workspace.cruise}} 开关）。

在一个面上,指针靠近面中心时形状会吸附到该面的中心,就像吸附到角或边一样;按住 [[Alt]] 可放在任意位置。如果从形状库把它拖到一个面上,它总是落在面的中心,按住 [[Alt]] 则落在松开的位置。它也会以同样的方式吸附到孔的中心。

形状库提供：

- **{{ui:library.section.basic}}：** {{ui:shape.box}}、{{ui:shape.roundedBox}}、{{ui:shape.cylinder}}、{{ui:shape.shapedCylinder}}、{{ui:shape.slot}}、{{ui:shape.ellipse}}、{{ui:shape.polygon}}（三到二十四条边）、{{ui:shape.wedge}}、{{ui:shape.cove}}、{{ui:shape.profileBar}}、{{ui:shape.roof}}、{{ui:shape.sphere}}、{{ui:shape.cone}}、{{ui:shape.curvedCone}}（侧面向内弯成像伪球面那样的喇叭形，或向外鼓成圆顶；由 {{ui:prop.curvedConeTop}} 和 {{ui:prop.curvedConeBend}} 设置，并且像所有精确实体一样可以抽壳和倒圆角）、{{ui:shape.pyramid}}（三到二十四条边，因此也有三棱锥）、{{ui:shape.trapezohedron}}（3 至 24 边，拥有两倍数量的平面鸢形面；默认 5 边为十面骰子，设为 3 边且高度约为宽度的 1.0607 倍时即为角尖立起的立方体；{{ui:prop.trapezohedronTopFlat}} 和 {{ui:prop.trapezohedronBottomFlat}} 可将一端或两端切平，做出钻石或宝石形状）、{{ui:shape.gemstone}}, {{ui:shape.roundRoof}}、{{ui:shape.halfSphere}}、{{ui:shape.paraboloid}}（收窄成圆头的穹顶，高度随离轴距离的平方下降）、{{ui:shape.head}}（没有脸、面罩和眼洞的光滑头部或头盔毛坯，可用来做角色扮演头盔或人台；{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}} 和 {{ui:prop.headTop}} 能把它从蛋形经钟形调成笔直的管，长度随你定，也能像任何精确实体一样被掏空、偏移和用来切割）、{{ui:shape.egg}}（实心的蛋，或用 {{ui:prop.eggParts}} 做成可装糖果的两个空心半边，可旋紧、插接或卡合，并排放置，可直接打印；{{ui:prop.eggWidest}}、{{ui:prop.eggBase}} 和 {{ui:prop.eggHole}} 可进一步调整形状；{{ui:eggParts.crack}} 和 {{ui:eggParts.broken}} 为它加上锯齿状裂纹，可以是环绕一周的槽，也可以是两片蛋壳）、{{ui:shape.torus}}、{{ui:shape.sector}} 和 {{ui:shape.arrow}}。
- **{{ui:library.section.vessels}}：** 从一个轮廓过渡到另一个轮廓的 {{ui:shape.loft}}，比如从方形到圆形，{{ui:shape.tube}}，由最多十二段直管及之间的弯头组成的 {{ui:shape.bentTube}}，以及 {{ui:shape.vase}}、{{ui:vase.purposePot}} 和 {{ui:prop.vaseLamp}}。
- **{{ui:library.section.holes}}：** 用于螺钉头的 {{ui:shape.counterbore}} 和 {{ui:shape.countersink}}、用于水平孔的 {{ui:shape.teardrop}}，以及用于 USB、HDMI、DisplayPort 和 RJ45 插座的 {{ui:shape.port}}。{{ui:threadInsert.title}} 和 {{ui:magnetPocket.title}} 直接在你选中的实体上打出孔；它们不能拖入设计。用{{ui:shape.keyhole}}可以把零件挂在墙上的钉子或螺丝上。{{ui:drillJig.title}}不切除任何东西：它在实体旁边生成一块给钻头导向的板，用来在木头或金属上钻出同样的孔。
- **{{ui:library.section.connections}}：** {{ui:shape.thread}}（螺杆、螺钉、螺母和螺纹孔）、沉头螺钉下的 {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}}、{{ui:shape.turningKnob}}（适配市售螺栓、螺母、热熔螺母或轴的星形、蝶形、指针形与直纹握柄）、一体打印的 {{ui:shape.hinge}}、{{ui:shape.foldingHandle}}（可折平的提手，一体打印）、{{ui:shape.dovetail}} 和 {{ui:shape.pipeClamp}}。更多见[螺纹与机械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.enclosure}}：** 用于热熔螺母和自攻螺钉的 {{ui:shape.screwBoss}}、带卡座的 {{ui:shape.snapFit}}、{{ui:shape.latch}}，以及 {{ui:shape.rib}} 或角撑板。更多见[螺纹与机械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.mechanics}}：** {{ui:shape.spring}}、{{ui:shape.gear}}、{{ui:shape.wormGearSet}}、{{ui:shape.hirth}}、{{ui:shape.pulley}}、{{ui:shape.ropePulley}}、用于握持的 {{ui:shape.knurl}} 和 {{ui:shape.bearing}}。
- **{{ui:library.section.machineParts}}：** {{ui:shape.stepperMotor}} 是按实际尺寸制作的 NEMA 17 电机，可围绕它设计支架或外壳。{{ui:shape.linearRail}} 是按实际尺寸制作的 MGN9 或 MGN12 导轨，带有滑块。
- **{{ui:library.section.systems}}：** {{ui:shape.gridfinity}} 收纳盒和底板、{{ui:shape.toolInsert}}、{{ui:shape.sbcBoard}}（一块按实际尺寸做的单板计算机，用来围绕它设计外壳）、{{ui:shape.fan}}（离心和轴流风扇，其螺丝孔和风口可以穿过墙壁）、{{ui:shape.vesaPlate75}}、{{ui:shape.energyChain}}、{{ui:shape.drawerCabinet}}，以及用来拼搭弹珠滑道的 {{ui:shape.marbleTrack}}。
- **{{ui:library.section.wallSystem}}：** {{ui:shape.skadis}}、{{ui:shape.skadisBin}}、{{ui:shape.skadisCup}} 和 {{ui:shape.skadisBoard}}，用于槽为 5 × 15 mm、间距 40 mm 的洞洞板，以及 {{ui:shape.skadisRail}}、{{ui:shape.skadisRailPeg}}、{{ui:shape.skadisOpenGrid}}、{{ui:shape.skadisOpenGridSnap}}、{{ui:shape.skadisOpenGridConnector}}、{{ui:shape.skadisTClip}}、{{ui:shape.skadisTClipSeat}}、{{ui:shape.skadisJoiner}}、{{ui:shape.skadisEdgeJoiner}} 和 {{ui:shape.skadisSnapPeg}}，还有适用于任何墙面的 {{ui:shape.frenchCleat}}和{{ui:shape.shelfConnector}}。更多见[螺纹与机械件](chapter:threads-and-mechanics)。
- **{{ui:library.section.lettering}}：** {{ui:shape.text}}，也可沿圆弧或自绘曲线排列，以及 {{ui:shape.braille}}、{{ui:shape.nameTag}}、{{ui:shape.iconTag}}、{{ui:shape.qrCode}}、{{ui:shape.tubeHolder}} 和用来制作发光招牌零件的 {{ui:shape.lightLetters}}。更多见[文字](chapter:text)。
- **{{ui:library.section.decorative}}：** {{ui:shape.star}}、{{ui:shape.heart}}、{{ui:shape.crescent}}、{{ui:shape.patties}}（一块用于镂空模板和印章的图案板），以及 {{ui:shape.pictureFrame}}。{{ui:shape.lithophane}} 在光线透过时显出照片，{{ui:shape.lithophaneStand}} 让它稳稳立住。
- **{{ui:library.section.helpers}}：** {{ui:shape.ruler}}，它只是测量工具，永远不会出现在导出文件中。
- **{{ui:library.section.architecture}}：** {{ui:shape.archPart}}（提供九种风格，用于窗户、门、屋顶和招牌）、{{ui:shape.houseRoof}}、{{ui:shape.corrugatedSheet}}、{{ui:shape.windowFrame}}、{{ui:shape.cagedLadder}}、{{ui:shape.latticeTower}}、{{ui:shape.entryStairs}} 和 {{ui:shape.gratingPlatform}}。
- **{{ui:library.section.bricks}}：** 采用常见凸点间距的扣合积木，各种尺寸都有： {{ui:brick.entry.plate}}、{{ui:brick.entry.tile}}、{{ui:brick.entry.jumper}}、{{ui:brick.entry.corner}}、{{ui:brick.entry.baseplate}}、{{ui:shape.brick}}、斜坡、{{ui:brick.entry.ridge}}、{{ui:brick.entry.round}}、{{ui:brick.entry.cone}}、{{ui:brick.entry.arch}}、{{ui:brick.entry.steps}}、{{ui:brick.entry.gutter}}、{{ui:brick.type.figure}}、{{ui:brick.type.movingFigure}}、{{ui:brick.entry.pinHole}}，以及大号和迷你积木。

有两种方式可以得到三角形：三边的 {{ui:shape.polygon}} 是等腰三角形，也就是 Tinkercad 的“Roof”；{{ui:shape.wedge}} 是直角三角形。两者都是真正的三棱柱。要挖出三角形孔，复制该形状，把副本缩小，标记为孔，然后用 {{ui:editor.tool.centerOnWorkplane}} 或 {{ui:editor.tool.align}} 对齐。{{ui:editor.tool.align}} 会按三边 {{ui:shape.polygon}} 自身的几何中心而不是边界框来居中，而 {{ui:editor.tool.centerOnWorkplane}} 和 {{ui:shape.wedge}} 则使用边界框，也就是包围形状的最小方框，所以被切掉一半的正方形仍按完整正方形计算。命令搜索（[[Ctrl]]+[[K]]）在“triangle”下也能找到这两种形状，在“roof”下则能找到多边形。楔形的属性里还有{{ui:prop.wedgeAngle}}，即其斜面与平台的夹角。输入一个角度，高度会在宽度不变的情况下随之改变，便于把面上的工作平面设成一定的倾角。

{{ui:shape.cove}}是用于内角的条：两个平面贴在两面壁上，它们之间的一面是凹的。当{{ui:prop.width}}和{{ui:prop.height}}相等时，凹面是四分之一圆，平滑地过渡到两面壁，就像倒圆的内棱；{{ui:prop.coveRadius}}让它更平。凹面本身在两端收尖到零；{{ui:prop.coveLand}}把两个薄端切成平口，这样才能打印，圆角也有边可用。它像{{ui:shape.wedge}}一样沿长度方向平放，并且是精确实体，因此倒角、圆角和 STEP 导出都可以用在它上面。

形状库中的{{ui:shape.roof}}正是这个三边的多边形，插入时已平躺在一个平面上，像屋顶一样尖角朝上。顶部的控制点改变三角形的高度，底边保持在平台上；底部的控制点改变宽度和长度。它的三条边固定不变；需要其他边数时请用{{ui:shape.polygon}}。

更改{{ui:shape.pyramid}}的{{ui:prop.sides}}时，{{ui:prop.length}}和{{ui:prop.width}}会随之调整，因此各边相等的底面仍保持各边相等：三条边、宽 20 mm 时，三角形的每条边都是 20 mm。尖顶或顶面位于底面中心的正上方。旧设计中边数为奇数的棱锥会保持原样，直到你更改一次{{ui:prop.sides}}。

{{ui:shape.slot}} 可以一端比另一端窄，例如用于两个带轮之间的皮带护罩。在 {{ui:inspector.properties}} 下设置 {{ui:prop.slotSmallEnd}}；大端与胶囊一样宽，两侧从一段圆弧直通另一段圆弧。{{ui:prop.slotCentreDistance}} 是两段圆弧圆心之间的距离，也就是两个带轮的间距。改变小端时圆心距保持不变，胶囊会变长或变短。锥形胶囊同样是精确实体，可用于圆角和 STEP。

{{ui:shape.sector}} 是一个圆盘，你可以用 {{ui:prop.sectorAngle}}（1 到 360°）像时钟指针一样把它切掉一部分，从十二点钟方向起顺时针计算。{{ui:prop.innerDiameter}} 可以把它变成圆环或圆环段（为 0 时零件保持实心），{{ui:prop.sectorEndRadius}} 则把两端倒成半圆：得到一条弯曲的槽，例如用于显示器支架和其他需要转动并夹紧的零件。关闭{{ui:prop.sectorRound}}后，圆会变成按所设{{ui:prop.sides}}（3 到 64，一个角在十二点钟方向）的多边形，例如六边形的一块。直径和高度的设置方法与圆柱相同。外框仍是完整的圆，所以形状绕圆心旋转。

{{ui:shape.cylinder}}也可以用同样的方式切掉一部分：{{ui:prop.cylinderAngle}}小于 360° 时，会从十二点钟方向顺时针留下一块，像一块蛋糕。此时对这一块不起作用的设置（例如边数）会隐藏。切出的这一块仍是精确实体。

{{ui:prop.boxFrame}}一步就把{{ui:shape.box}}变成镂空框架：只留下沿十二条棱的杆。{{ui:prop.boxFrameX}}、{{ui:prop.boxFrameY}}和{{ui:prop.boxFrameZ}}设定开口，开口在三个方向上都贯通；宽度、长度和高度减去开口后剩下的部分就是杆，初始为 2 mm 粗。带倾斜、收窄或锥度的长方体不能做成框架，因此那时开关为灰色。框架仍是精确实体，可用于圆角和 STEP。 开口为 0 时，需要它的切口会被省去：{{ui:prop.boxFrameZ}}为 0 时，长方体变成方管。 {{ui:shape.roundedBox}}也可以做成框架：它的圆角把框架竖直的外棱倒圆，顶部和底部的圆角把顶面和底面四周的外棱倒圆，每个开口至少与侧面、顶面和底面保持这段距离。除了角上的点，前面还有一个点用来设定顶边圆角；普通{{ui:shape.box}}第一次拖动就会变成{{ui:shape.roundedBox}}。在普通{{ui:shape.box}}的属性中，{{ui:prop.cornerFillet}}和{{ui:prop.topBottomFillet}}与这两个点的作用相同，只是直接输入数值。 三个开口的角在全部六个面上同时倒圆：{{ui:prop.boxFrameInnerLinked}}开启时与外侧角相同；关闭后由{{ui:prop.boxFrameInnerRadius}}单独设定，每个开口最大为其较窄一边的一半。 开启{{ui:prop.boxFrameInnerEach}}后，每个开口都有自己的滑块：上/下、前/后、左/右。做成方管时，即{{ui:prop.boxFrameZ}}为 0 且拐角为圆角，{{ui:prop.boxFrameEven}}使拐角处的壁与各边一样厚，此时壁厚可以小于{{ui:prop.cornerFillet}}；关闭后壁厚不会小于它。

{{ui:shape.polygon}} 在 {{ui:prop.sides}} 下方有 {{ui:prop.cornerFillet}} 滑块，模型上还有一个拖动点，与 {{ui:shape.roundedBox}} 一样。无论有多少条边，一个半径适用于所有角。它以毫米为单位，所以拉伸后的多边形仍保持圆角；最大值是相邻圆角恰好相接的位置，0 则是普通多边形。

{{ui:prop.polygonFlat}}将多边形转过半条边，使朝前的是一条平边而不是一个角。长度和宽度是在多边形外围的框上测量的：八边形通常以四个角接触这个框，因此两个尺寸都是对角之间的距离；打开此开关后，它以四条平边接触这个框，两个尺寸都是对边之间的距离，也就是扳手的对边宽度。六边形的平边这时在前后，而不是在左右。切换开关时，形体保持不变，两个数值随之改变。

## 全部形状一览

按分类列出形状库中的全部形状，并附图片和名称。列表上方的按钮可单独打印此总览或保存为 PDF；打印页中每个形状下方都有一条空白横线，方便手写笔记。

每个形状的全部设置、取值范围和作用也收录在[形状目录（PDF）](https://layerling.com/downloads/layerling-shapes-zh-cn.pdf)中。

{{shape-sheet}}

**{{ui:library.section.basic}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.box}} | 用于制作墙体、底板和外壳的矩形方块。开启{{ui:prop.boxFrame}}选项可生成由12根杆件组成的镂空框架，或使用{{ui:prop.cornerFillet}}将边角倒圆。 |
| {{ui:shape.roundedBox}} | 侧面、顶面和底面边缘都已做圆角处理的方块。可通过{{ui:prop.cornerFillet}}和{{ui:prop.topBottomFillet}}调整圆润度，或开启{{ui:prop.boxFrame}}变成圆角框架。 |
| {{ui:shape.cylinder}} | 圆柱、圆盘或销钉。将{{ui:prop.cylinderAngle}}调到360°以下，即可像切蛋糕一样切出扇形缺口。 |
| {{ui:shape.shapedCylinder}} | 顶面和底面可向外鼓起或向内凹陷的圆柱，用来做出穹顶、碗状或透镜效果。设置{{ui:prop.shapedOpening}}参数后可变成圆环。 |
| {{ui:shape.slot}} | 两端为半圆形的圆角条或长圆孔，也很适合用来做皮带护罩。通过{{ui:prop.slotSmallEnd}}可在保持{{ui:prop.slotCentreDistance}}不变的同时把一端收窄。 |
| {{ui:shape.ellipse}} | 可单独设定长和宽的椭圆柱或椭圆盘。 |
| {{ui:shape.polygon}} | 可设为3到24条边的正多棱柱，适合制作三角形、六角螺母槽和多边形立柱。开启{{ui:prop.polygonFlat}}可让一条平边朝向正前方。 |
| {{ui:shape.wedge}} | 用于斜坡、加强筋和倾斜支架的直角三角形楔块。输入{{ui:prop.wedgeAngle}}后，宽度保持不变，高度会自动随之调整。 |
| {{ui:shape.cove}} | 用来圆滑两面墙相交内角的凹面弧形压条。开启{{ui:prop.coveLand}}可把薄边切平，打印时更干净利落。 |
| {{ui:shape.profileBar}} | 截面为工字、T、U、C、Z、L形、DIN导轨、开槽铝型材或槽内嵌条的型材棒，截面形状在{{ui:prop.profileBarType}}中选择。 |
| {{ui:shape.sphere}} | 用于旋钮、球形关节和圆头盖帽的完整球体。 |
| {{ui:shape.cone}} | 用于漏斗、支脚和喷嘴的尖顶或平顶圆锥体。将{{ui:prop.topRadius}}设为0就是尖顶，调大数值则变为平顶。 |
| {{ui:shape.curvedCone}} | 侧面可像喇叭一样向内收弧或像穹顶一样向外鼓起的圆锥体，弧度由{{ui:prop.curvedConeBend}}控制。 |
| {{ui:shape.pyramid}} | 3到24条边的棱锥，更改{{ui:prop.sides}}时底面仍会保持正多边形。将{{ui:prop.topWidth}}调到大于0即可做出平顶棱锥。 |
| {{ui:shape.trapezohedron}} | 由3到24对菱形面组成的宝石或骰子造型，默认为十面骰。通过{{ui:prop.trapezohedronTopFlat}}和{{ui:prop.trapezohedronBottomFlat}}可将上下两端切平。 |
| {{ui:shape.gemstone}} | 提供圆形、祖母绿形、公主方形、水滴形、马眼形和素面弧形切割的装饰宝石。开启{{ui:prop.gemFlatBack}}可把背面切平，方便免支撑打印和粘贴。 |
| {{ui:shape.roof}} | 底面平放的人字坡屋顶模块。拖动顶部手柄即可调整屋脊高度，同时底面保持紧贴打印平台。 |
| {{ui:shape.roundRoof}} | 平底朝下横放的半圆柱体，适合做拱门、隧道和圆弧盖子。 |
| {{ui:shape.halfSphere}} | 平底放置的半圆穹顶，适合做设备支脚、按钮和圆顶盖帽。 |
| {{ui:shape.paraboloid}} | 向上平滑收窄至圆润顶端的抛物面穹顶，适合制作反光杯、整流罩和垫脚。 |
| {{ui:shape.head}} | 不带五官的光滑头部和头盔素坯，适合制作Cosplay头盔或头模支架。通过{{ui:prop.headCrown}}、{{ui:prop.headJaw}}、{{ui:prop.headNeck}}和{{ui:prop.headTop}}可从蛋形微调到圆筒形。 |
| {{ui:shape.egg}} | 实心蛋，或按{{ui:prop.eggParts}}拆成螺纹、插接、卡扣、铰链或锯齿咬合的两半空心可打印蛋壳。开启{{ui:prop.eggBase}}可让它稳稳立住。 |
| {{ui:shape.torus}} | 用于把手、密封圈和吊环的圆环（甜甜圈造型）。{{ui:prop.torusTube}}设置环管粗细，{{ui:prop.torusHollow}}可把它变成空心管环。 |
| {{ui:shape.sector}} | 按{{ui:prop.sectorAngle}}切出的平面扇形、圆环弧或弯槽。加上{{ui:prop.innerDiameter}}就是圆环片段，调整{{ui:prop.sectorEndRadius}}可把两端倒圆。 |
| {{ui:shape.arrow}} | 用于在旋钮、盖子和外壳上标记方向的平面箭头。可在{{ui:prop.arrowStyle}}中切换{{ui:arrow.straight}}或{{ui:arrow.curved}}，或加上{{ui:prop.arrowDouble}}双向箭头。 |

**{{ui:library.section.vessels}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.loft}} | 在两个不同轮廓之间平滑过渡的造型，比如方转圆气管接头。设置{{ui:prop.loftWall}}可变成空心风道，开启{{ui:prop.loftSmooth}}可得到柔和的S形曲线。 |
| {{ui:shape.tube}} | 圆形、方形、六边形或八边形截面的直空心管或轴套。在{{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}和{{ui:prop.bentTubeWall}}中任意输入两项，第三项会自动算出。 |
| {{ui:shape.bentTube}} | 最多由12段直管和弯头拼接而成的管道或U型槽，适合风道与走线。U型槽还可以配上{{ui:prop.uChannelLid}}。 |
| {{ui:shape.channelTee}} | 带侧分支和燕尾端的 U 形槽，可扣到其他槽上。在直的 U 形槽上开启{{ui:prop.channelBranch}}可得到同样的零件。 |
| {{ui:shape.pipeFitting}} | 用于排烟、集尘和软管转接的弯头（15° 至 180°）、直通接头、三通、Y 形三通（30° 至 60°）、四通、双 Y 形四通或双弯头，各端可自由选择承口（{{ui:pipeFitting.connection.socket}}）或插口（{{ui:pipeFitting.connection.spigot}}）及尺寸。 |
| {{ui:shape.vase}} | 可自定义轮廓、棱肋、扭转和表面纹理的花瓶或收纳篮器型。开启{{ui:prop.vaseVaseMode}}即可用单壁螺旋花瓶模式打印。 |
| {{ui:vase.purposePot}} | 底部带有{{ui:prop.vaseDrainHoles}}的花盆，还可根据需要配上尺寸匹配的{{ui:prop.vaseSaucer}}、内胆盆或壁挂支架。 |
| {{ui:prop.vaseLamp}} | 免支撑打印的灯罩，提供圆锥、钟形、穹顶、灯笼和圆鼓造型，并带灯座支架或底座。{{ui:prop.vaseLampBulb}}可检查灯泡能否装入内部。 |

**{{ui:library.section.holes}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.counterbore}} | 阶梯沉头{{ui:inspector.hole}}形状，可将圆柱头内六角螺钉（DIN 912）头部埋入表面之下。选择{{ui:prop.screwHoleSize}}即可定好尺寸，或开启{{ui:prop.screwHoleSlot}}留出调节余量。 |
| {{ui:shape.countersink}} | 锥形埋头{{ui:inspector.hole}}形状，让沉头螺钉（DIN 7991）拧紧后与表面齐平。开启{{ui:prop.screwHoleBothSides}}可从板材正反两面同时倒角。 |
| {{ui:shape.teardrop}} | 侧面安装的横向螺钉{{ui:inspector.hole}}，顶部带有45°尖角，使水平圆孔不用加支撑也能打印圆整不塌陷。 |
| {{ui:shape.port}} | 用于USB、HDMI、DisplayPort、RJ45、音频、面板按键、XT60或D-Sub接口的面板开孔{{ui:inspector.hole}}。在{{ui:prop.portPreset}}中选好接口类型，并加上{{ui:prop.portClearance}}以匹配打印壁的配合间隙。 |
| {{ui:shape.keyhole}} | 放在零件背面的钥匙孔型{{ui:inspector.hole}}，能直接挂在墙上的螺钉或钉子上并紧贴墙面。 |
| {{ui:threadInsert.title}} | 直接在所选实体上切出匹配热熔铜螺母的盲孔。选好{{ui:threadInsert.size}}后，点击需要开孔的表面即可放置。 |
| {{ui:magnetPocket.title}} | 直接在所选实体上切出圆磁铁沉孔，底部还带一个较小的溢胶槽。选好{{ui:magnetPocket.size}}后，点击目标表面即可放置。 |
| {{ui:drillJig.title}} | 生成一块带导向孔的板，打印出来后可以把某个面上的孔照样钻到木头或金属上。点击该面并选好{{ui:drillJig.size}}即可；实体本身不会改变。 |

**{{ui:library.section.connections}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.thread}} | 通过{{ui:inspector.threadRole}}生成公制、英制、管螺纹或瓶口规格的螺杆、螺钉、螺母或内螺纹{{ui:inspector.hole}}。增加{{ui:prop.clearance}}可让打印出的螺纹顺滑拧动。 |
| {{ui:shape.washer}} | 符合ISO 7089标准的平垫圈，用于分散螺栓压力或垫开零件间距，尺寸通过{{ui:prop.washerSize}}设置。 |
| {{ui:shape.finishingWasher}} | 弧面碗状装饰垫圈，让沉头螺钉锁在木材或面板上时更加整洁服帖，尺寸随{{ui:prop.screwHoleSize}}设定。 |
| {{ui:shape.turningKnob}} | 套在成品螺栓、螺母、螺母嵌件或光轴上的手拧旋钮。在{{ui:prop.turningKnobGrip}}中选择外圈握持外形，在{{ui:prop.turningKnobCenter}}中选对应的紧固件孔槽。 |
| {{ui:shape.hinge}} | 一体成型打印铰链，提供带销、无销、锥形、可拆式和卡扣式五种结构，并可选螺钉孔。{{ui:prop.hingeClearance}}保证活动顺畅，{{ui:prop.hingeAngle}}可预览折叠角度。 |
| {{ui:shape.foldingHandle}} | 一体成型打印的折叠提手，通过{{ui:foldingHandle.mount}}可设为贴壁平折或收入凹槽内。调整{{ui:foldingHandle.play}}可控制铰链松动掰开的难易程度。 |
| {{ui:shape.dovetail}} | 沿单一方向滑入锁紧两个零件的燕尾槽楔形接头。把它复制为带{{ui:prop.dovetailClearance}}的{{ui:inspector.hole}}，就能直接切出相配的母槽。 |
| {{ui:shape.pipeClamp}} | 固定单根或两根管道、线缆的管卡。通过{{ui:pipeClamp.parts}}可在{{ui:pipeClamp.onePiece}}、{{ui:pipeClamp.twoHalves}}、{{ui:pipeClamp.strap}}和{{ui:pipeClamp.pClip}}之间切换。 |

**{{ui:library.section.enclosure}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.screwBoss}} | 外壳内部用于安装热熔嵌件或自攻螺钉的带倒角圆螺柱。在{{ui:prop.screwBossFastener}}中选择紧固件类型，较长的螺柱可开启{{ui:prop.screwBossGussets}}增加加强肋。 |
| {{ui:shape.snapFit}} | 自带弹性的卡钩与配套卡槽，让盖子不用螺丝也能咔哒扣紧。通过{{ui:prop.snapFitPart}}可同时放置或单独放置其中一半，用{{ui:prop.snapFitRetainAngle}}决定是永久卡死还是可拆开。 |
| {{ui:shape.latch}} | 由两个箱壁定位销和一个扣环组成的外置箱扣。通过{{ui:prop.snapFitPart}}选择成套放置或分开摆放，用{{ui:prop.latchSpacing}}配合箱盖接缝位置。 |
| {{ui:shape.rib}} | 用来加固薄壁和底板的直加强筋或三角形拐角撑。开启{{ui:prop.ribFoot}}可加上更宽的底座，防止打印翘边。 |
| {{ui:shape.panelScale}} | 在 {{ui:panelScale.type}} 中选择 {{ui:panelScale.type.dial}} 或 {{ui:panelScale.type.linear}}，为前面板生成刻度线与正向数字。切换为 {{ui:inspector.hole}} 可凹刻，点击 {{ui:panelScale.addShaftHole}} 或 {{ui:panelScale.addSliderSlot}} 可添加匹配开孔。 |
| {{ui:shape.tyre}} | 用于模型汽车、卡车和拖拉机的轮胎。选一个 {{ui:wheel.preset}}，或输入真实的 {{ui:wheel.designation}} 和 {{ui:wheel.scale}}，再设置截面、{{ui:tyre.tread}} 和 {{ui:tyre.text}}。点击 {{ui:wheel.addRim}} 会在里面放入配套的轮圈。 |
| {{ui:shape.rim}} | 与同尺寸轮胎配套的轮圈。在 {{ui:rim.style}} 中选择辐条或圆盘，轮毂可设置 {{ui:rim.bolts}} 和 {{ui:rim.cap}}，{{ui:rim.axle}} 可配圆形、D 形、方形或六边形车轴。点击 {{ui:wheel.addTyre}} 会在上面套上配套的轮胎。 |

**{{ui:library.section.mechanics}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.spring}} | 适合打印弹性零件的螺旋弹簧、波浪片簧或发条式涡卷弹簧，造型在{{ui:prop.springForm}}中选择。 |
| {{ui:shape.gear}} | 在{{ui:inspector.gearType}}中可生成直齿轮、斜齿轮、人字齿轮、锥齿轮、内齿轮、齿条、蜗杆、蜗轮和棘轮。相互啮合的齿轮必须使用相同的{{ui:prop.gearModule}}。 |
| {{ui:shape.wormGearSet}} | 直接放置一对已经对齐啮合好的蜗杆和弧面蜗轮，轻松构建紧凑大减速比的直角传动机构。 |
| {{ui:shape.hirth}} | 带端面齿的联轴盘，与翻转后的复制件按固定角度咬合锁紧。将{{ui:prop.hirthProfile}}切换为{{ui:hirth.profileSaw}}可变成单向棘轮。 |
| {{ui:shape.pulley}} | 带挡边、轮毂以及电机轴孔或轴承孔的GT2/HTD/T5/AT5同步带轮和V型带轮。在{{ui:prop.pulleyGroove}}选择皮带槽型，在{{ui:prop.pulleyBearing}}按需添加轴承座。 |
| {{ui:shape.ropePulley}} | 用于绳索和拉线的圆弧槽滑轮，带两侧防脱挡边，还可按需添加{{ui:prop.pulleyBearing}}。 |
| {{ui:shape.knurl}} | 带有直纹、交叉网纹或圆滑滚花沟槽的圆柱手柄，适合做旋钮和工具握柄，纹路在{{ui:prop.knurlPattern}}中选择。 |
| {{ui:shape.bearing}} | 免支撑一体成型打印的滑动轴承，由两个互锁套环组成。选择如608等{{ui:prop.bearingPreset}}预设，并根据你的打印机微调{{ui:prop.bearingClearance}}。 |

**{{ui:library.section.machineParts}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.stepperMotor}} | 用于设计电机支架和外壳的1:1实寸NEMA 17步进电机模板。设为带{{ui:stepperMotor.clearance}}和{{ui:stepperMotor.pilotReach}}的{{ui:inspector.hole}}后，会自动切出电机安装孔位。 |
| {{ui:shape.linearRail}} | 按实际尺寸制作的 MGN9 或 MGN12 导轨及其滑块，用于设计打印机和其他机器。沿导轨拖动滑块，把其中任意一个切换为{{ui:inspector.hole}}，即可切出它的位置和螺丝孔。 |

**{{ui:library.section.systems}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.gridfinity}} | 遵循42 mm网格标准的模块化Gridfinity收纳盒、托盘和底板，可在{{ui:prop.gridfinityType}}中选择，并支持分隔板、标签、取物弧面和堆叠唇边。 |
| {{ui:shape.toolInsert}} | 从照片或SVG描边生成工具凹槽的定制收纳托盘，可直接放进抽屉或搭配{{ui:toolInsert.base.gridfinity}}底座使用。 |
| {{ui:shape.sbcBoard}} | 用于围绕Raspberry Pi、ESP32、Arduino等开发板设计外壳的实寸模板。设为带{{ui:sbcBoard.reach}}的{{ui:inspector.hole}}时，板载接口会直接穿透外壳侧壁开孔。 |
| {{ui:shape.fan}} | 用于设计风道和支架的鼓风机及轴流风扇（如5015或4010）实寸模板。设为带{{ui:fan.inletReach}}和{{ui:fan.outletReach}}的{{ui:inspector.hole}}，即可切出进出风口和螺钉孔。 |
| {{ui:shape.vesaPlate}} | 带有75 × 75 mm或100 × 100 mm VESA四孔布局的平板支架，适用于显示器和迷你主机，孔距在{{ui:vesaPlate.pattern}}中选择。 |
| {{ui:shape.energyChain}} | 盘成螺旋状一体打印的拖链，用于保护和引导移动线缆，两端可选配安装接头。选择{{ui:energyChain.size}}并微调{{ui:energyChain.pinPlay}}，让链节活动自如。 |
| {{ui:shape.drawerCabinet}} | 用来放小零件的柜子，柜壁平放打印后互相插接，并配有合适的抽屉。选择外部尺寸和抽屉数量，并在 {{ui:drawerCabinet.part}} 中选择要打印的内容。 |
| {{ui:shape.marbleTrack}} | 用于弹珠轨道或小玩具车的直道、弯道和螺旋轨道件，两端带有适配1.75 mm耗材丝的对齐插销孔。 |

**{{ui:library.section.wallSystem}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.skadis}} | 适配40 mm间距、5 × 15 mm长孔洞洞板的挂钩背板，可选光板或在{{ui:prop.skadisHookStyle}}中选择J型钩、双臂钩、叉钩、置物架或插销。开启{{ui:prop.skadisSnapLock}}可防止挂件向上滑脱。 |
| {{ui:shape.skadisBin}} | 带背挂钩的敞口洞洞板收纳盒，可选配标签槽、指扣缺口和分隔片。开启{{ui:prop.skadisSnapLock}}后，伸手拿取物品时盒子不会跟着脱落。 |
| {{ui:shape.skadisCup}} | 带背挂钩的圆形或椭圆形洞洞板笔筒，适合装笔、工具或喷雾罐。将{{ui:prop.skadisFloor}}设为0即可变成底部敞开的圆环架。 |
| {{ui:shape.skadisBoard}} | 可打印的洞洞板，带有40 mm网格的5 × 15 mm插槽、靠墙垫柱和减重镂空纹。尺寸超过打印热床时可用{{ui:prop.skadisSplit}}拆分成多块。 |
| {{ui:shape.skadisRail}} | 背面带有25 mm间距竖向钥匙孔槽的挂板，可挂在圆形或八角形墙面挂钉上，槽型在{{ui:prop.skadisRailSlot}}中选择。 |
| {{ui:shape.skadisRailPeg}} | 与{{ui:shape.skadisRail}}配套的单个20 mm圆形墙面挂钉，带沉头螺丝孔，拧在墙面或木板上即可挂置配件。 |
| {{ui:shape.skadisOpenGrid}} | 采用28 mm方格网格、边缘带连接插槽的模块化openGrid墙面基板。在{{ui:prop.skadisOpenGridType}}中选择{{ui:skadis.openGridFull}}或{{ui:skadis.openGridLite}}。 |
| {{ui:shape.skadisOpenGridSnap}} | 正面齐平、可卡入28 mm openGrid方格的卡扣件，方便把自制支架组合上去。在{{ui:prop.skadisOpenGridType}}中选用匹配基板的{{ui:skadis.openGridSnapFull}}或{{ui:skadis.openGridSnapLite}}。 |
| {{ui:shape.skadisOpenGridConnector}} | 双向连接卡扣，可按入两块相邻openGrid基板的边缘插槽，将它们边对边稳固拼在一起。 |
| {{ui:shape.skadisTClip}} | 免支撑打印的四分之一圈旋转锁扣，穿过{{ui:shape.skadisTClipSeat}}卡紧在5 × 15 mm洞洞板槽孔中。可选{{ui:skadis.tClipStandard}}或{{ui:skadis.tClipFlush}}。 |
| {{ui:shape.skadisTClipSeat}} | 用来在自制零件上安放{{ui:shape.skadisTClip}}的沉头底座。开启{{ui:prop.tClipSeatHole}}并设置{{ui:prop.tClipSeatWall}}后，组合时会自动挖出圆形安装孔。 |
| {{ui:shape.skadisJoiner}} | 带定位销的扁平背接板，跨越两块洞洞板的接缝从背面相连，让40 mm孔距对齐不断档。 |
| {{ui:shape.skadisEdgeJoiner}} | 贴合在两块洞洞板相接外缘上的纤细C型夹，不占用任何插槽孔位。 |
| {{ui:shape.skadisSnapPeg}} | 顶部自带弹性卡簧的单个洞洞板挂销，咔哒卡进5 × 15 mm槽孔后，取下挂物时不会跟着掉出。 |
| {{ui:shape.frenchCleat}} | 一对斜切咬合的法式挂条，可稳妥挂起重物并直接向上提起取下。在{{ui:frenchCleat.part}}中选择成对生成或只生成其中一半。 |
| {{ui:shape.shelfConnector}} | 将木板或打印板拼接成置物架的U型槽连接件，可在{{ui:prop.shelfConnectorType}}中选择转角、T型、十字、直连或三维角接头。 |

**{{ui:library.section.lettering}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.text}} | 使用内置或本地字体制作立体文字。开启{{ui:prop.textCurved}}可排成圆弧文字，使用{{ui:prop.textPath}}可让文字沿任意自定义曲线排列。 |
| {{ui:shape.braille}} | 符合ISO 17049标准的凸起触觉盲文点阵，适合制作标牌和标签。输入文字后在{{ui:braille.grade}}中选择对应等级。 |
| {{ui:shape.nameTag}} | 带有立体文字、边框和挂孔的成品钥匙牌或行李牌，按可打印色层分组。开启{{ui:nameTag.flush}}可将所有颜色正面朝下平齐打印。 |
| {{ui:shape.iconTag}} | 利用你的SVG、PNG或JPG图标生成分色层可打印徽章或标牌，并可设置数量直接铺满一整盘打印板。 |
| {{ui:shape.qrCode}} | 支持双色打印的立体QR码，可用于网页链接、Wi-Fi密码或名片信息。在{{ui:qrCode.style}}中选择纯码、凸起或凹刻样式。 |
| {{ui:shape.lightLetters}} | 用文字、扁平实体或 SVG 制作的发光字零件：每个字一个外壳，里面留有放 LED 灯带的空间，外加一块透光盖板。在 {{ui:lightLetters.cover}} 中选择盖板盖在侧壁上还是嵌在里面；字与字可以用连接条或底板连在一起。 |
| {{ui:shape.tubeHolder}} | 用来卡住可弯曲硅胶 LED 灯管（也叫霓虹软灯条）的开口槽：沿物体或 SVG 的轮廓、沿开放的线，或者穿过一个词的字母。你设定灯管的尺寸、露出多少以及能弯多急；窗口会告诉你要剪哪几段。 |

**{{ui:library.section.decorative}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.star}} | 用于挂饰、印章和镂空造型等多角星形。调整{{ui:prop.starPoints}}和{{ui:prop.starInnerSize}}，可从尖锐光芒变为饱满厚实的徽章。 |
| {{ui:shape.heart}} | 用于礼物、吊坠和镶嵌图案的立体爱心。{{ui:prop.heartTipFillet}}可柔化底部尖角，搭配{{ui:editor.tool.cookieCutter}}还能直接变成饼干模具。 |
| {{ui:shape.crescent}} | 用于饰品、吊坠和镶嵌的弯月造型。{{ui:prop.crescentThickness}}调节月牙的粗细，{{ui:prop.crescentTipFillet}}可把两端尖角磨圆。 |
| {{ui:shape.patties}} | 布满蜂窝、网格、条纹或爱心等重复孔洞或凸起图案的板件，适合做模板、散热栅和印章。通过{{ui:prop.pattiesPattern}}和{{ui:prop.pattiesMode}}设定图案与凹凸方式。 |
| {{ui:shape.pictureFrame}} | 带有背面卡槽、背板、桌面支架或壁挂孔的可打印相框，适用于照片和立体浮雕画（Lithophane）。 |
| {{ui:shape.lithophane}} | 把照片做成薄板，光线透过时显出画面：平面、弧形、圆形灯，或有四个面的灯笼。{{ui:lithophane.load}} 可载入你自己的照片，卡片会立即显示亮灯时的样子。 |
| {{ui:shape.lithophaneStand}} | 带插槽的条形底座，用来立住平面的透光浮雕；或者圆形、方形的灯底座，可放入 LED 茶蜡灯，或安装 E27、E14 灯座。 |

**{{ui:library.section.helpers}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:shape.ruler}} | 实时测量标尺，直接在视图中显示并修改与其接触形状的尺寸，且导出时不会包含。竖直立起即可测量高度。 |

**{{ui:library.section.architecture}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:archPart.cat.cottage}} | 按模型铁路比例缩放的英式农舍门、菱形铅条窗、上下对开马厩门、眉形老虎窗和石砌烟囱，适合搭建模型小屋。 |
| {{ui:archPart.cat.klinker_stadthaus}} | 适用于沙盘微缩场景的砖砌联排住宅窗、马车大门、商铺门面、砖拱门和墙顶压檐。{{ui:archPart.addCutout}}可一并生成匹配的墙体开洞。 |
| {{ui:archPart.cat.viktorianisch}} | 用于复古历史建筑模型的维多利亚双拱窗、上下推拉窗、英式商铺橱窗、拱廊和方凸窗组件。 |
| {{ui:archPart.cat.industrie}} | 用于工业模型场景的铸铁工厂窗、车间大门、推拉门、锯齿屋顶天窗和空心烟囱。{{ui:archPart.addCutout}}可同步添加对应的墙体洞口。 |
| {{ui:archPart.cat.western}} | 用于西部荒野场景模型的小酒馆弹簧对开门、高门面假立面、带雨棚的走廊门和山墙窗。 |
| {{ui:archPart.cat.gotik}} | 用于城堡与教堂模型的哥特尖拱花格窗、双连尖窗、玫瑰窗、山墙大门、箭垛射孔和滴水兽雕像。 |
| {{ui:archPart.cat.schilder}} | 可填上自定义文字的复古酒馆吊牌支架、纹章盾牌、西部木架挂牌和店铺招牌。制作双面吊牌时可开启{{ui:archPart.textBothSides}}。 |
| {{ui:archPart.cat.klassisch}} | 经典欧式拱形窗、带百叶窗和花箱的窗户、圆形牛眼窗、镶板门、谷仓门和飘窗。{{ui:archPart.addCutout}}可同时添加匹配的墙体开孔。 |
| {{ui:archPart.cat.dach}} | 可直接安放在斜屋顶上的双坡、三角、圆拱和单坡老虎窗以及空心烟囱，通过{{ui:archPart.roofAngle}}贴合屋面坡度。 |
| {{ui:shape.houseRoof}} | 在{{ui:houseRoof.type}}中可选双坡、四坡、半四坡、复折、孟莎或单坡样式的完整模型屋顶，专为平放免支撑打印而设计。 |
| {{ui:shape.corrugatedSheet}} | 波浪形、梯形、肋条、R型板、Ag型板或直立锁边样式的彩钢瓦屋面与墙板，板型在{{ui:prop.corrugatedType}}中选择。 |
| {{ui:shape.windowFrame}} | 按毫米精确定距划分均匀窗格的平板网格窗框，适合建筑模型使用。 |
| {{ui:shape.cagedLadder}} | 用于模型筒仓、储罐和工业厂房外墙的直立固定爬梯，可按需加上{{ui:cagedLadder.cage}}。 |
| {{ui:shape.entryStairs}} | 带顶部平台和可选扶手的建筑模型入口短台阶，在{{ui:entryStairs.style}}中可选实心水泥样式或镂空木梯样式。 |
| {{ui:shape.gratingPlatform}} | 各边栏杆可独立开关且带可选爬梯口的高架工业走道平台，在{{ui:gratingPlatform.grating}}中可选浮雕格栅或真镂空钢格栅。 |
| {{ui:shape.latticeTower}} | 可以互相叠装的天线塔部件：格构标准节、带管子套管的顶节、底板和顶板。 |

**{{ui:library.section.bricks}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.plate}} | 标准1层薄片高度（3.2 mm）的扁平颗粒积木底板，顶部带凸点、底部带咬合管，用于铺地板和薄层结构。 |
| {{ui:brick.entry.tile}} | 顶部无凸点的光滑1层薄片高度积木光面板，适合平整地面、封顶和收边。 |
| {{ui:brick.entry.jumper}} | 顶部凸点居于网格正中之间的扁平错位板，能让上层积木向旁错开半个颗粒距。 |
| {{ui:brick.entry.corner}} | L形转角积木薄板，顺畅连接90°转角处的墙体与边框。 |
| {{ui:brick.entry.baseplate}} | 平底实心、16 × 16颗粒的大块底板，可直接稳稳放在桌面上充当搭建基座。 |
| {{ui:shape.brick}} | 8 mm颗粒间距的标准3片高（9.6 mm）颗粒积木。调整{{ui:brick.play}}可让打印出的积木在你机器上松紧刚好。 |
| {{ui:brick.entry.slope}} | 带有一排顶部凸点的经典45°斜坡积木，用于拼搭斜屋顶和斜角装饰。 |
| {{ui:brick.entry.slopeFlat}} | 坡度平缓的低角度斜坡积木，适合浅坡屋顶、斜道和车头引擎盖。 |
| {{ui:brick.entry.slopeSteep}} | 高度相当于6片薄板的高陡斜坡积木，适合尖山墙、高塔和陡峭墙面。 |
| {{ui:brick.entry.slopeInverted}} | 斜面朝下向内收进的倒斜坡积木，适合拼出悬挑、拱门和船体底部。 |
| {{ui:brick.entry.ridge}} | 两侧同时带斜面的屋脊积木，用来盖住两面斜屋顶交汇的顶端。 |
| {{ui:brick.entry.round}} | 3片薄板高度的圆柱积木，适合用来搭立柱、塔楼和储罐。 |
| {{ui:brick.entry.roundPlate}} | 1片薄板厚度的扁平圆形薄片，适合做车灯、按钮和圆形叠层。 |
| {{ui:brick.entry.cone}} | 顶部带一个凸点的锥形积木，用于尖顶、火箭头、烟囱和机鼻。 |
| {{ui:brick.entry.arch}} | 下方镂空为弧形的跨接拱门积木，适合拼桥梁、城门和拱廊。 |
| {{ui:brick.entry.steps}} | 向后逐排递升一格颗粒的阶梯积木，用于拼搭微缩楼梯。 |
| {{ui:brick.entry.gutter}} | 顶面无凸点但贯穿一条凹槽的槽型积木，适合充当屋檐排水沟、轨道或走线槽。 |
| {{ui:brick.type.figure}} | 站在两个凸点上的一体式微缩积木小人，用鼻子标示正面朝向。修改{{ui:brick.plates}}可调成小孩或大人身高。 |
| {{ui:brick.type.movingFigure}} | 平铺打印的四件套可动积木小人，卡扣拼合后头部可转动、手臂能摆动。调节{{ui:brick.play}}可让关节更紧或更松。 |
| {{ui:brick.entry.pinHole}} | 侧面开有一排横向圆销孔的科技梁积木，可穿入车轴与连接插销。 |
| {{ui:brick.entry.large}} | 双倍比例（16 mm颗粒间距）的大号积木，适合大块易抓握且结实的拼搭结构。 |
| {{ui:brick.entry.mini}} | 一半比例（4 mm颗粒间距）的迷你积木，适合精致微缩模型与小巧细节。 |

**{{ui:library.section.bricksBuild}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.window}} | 直接卡进积木墙体的4颗粒宽、9片高长窗框。 |
| {{ui:brick.entry.windowWide}} | 适合宽敞建筑正面和商铺橱窗的6颗粒宽、6片高横窗框。 |
| {{ui:brick.entry.door}} | 尺寸可供积木小人通行的4颗粒宽、18片高全高门框。 |
| {{ui:brick.entry.fence}} | 用于护栏、庭院和阳台的4颗粒宽、3片高条栅围栏。 |

**{{ui:library.section.bricksMotion}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.gear}} | 可在颗粒网格上咬合的小号2颗粒宽积木齿轮（16齿），带十字轴孔。用{{ui:prop.boreRotation}}调整齿位与十字轴的对齐角度。 |
| {{ui:brick.entry.gearMedium}} | 带十字轴孔的中号3颗粒宽积木齿轮（24齿），两个相距3颗粒即可顺畅啮合。 |
| {{ui:brick.entry.gearLarge}} | 带十字轴孔的大号5颗粒宽积木齿轮（40齿），适合慢速高扭矩的积木传动。 |
| {{ui:brick.entry.wheel}} | 专为平放打印造型设计的3颗粒宽积木车轮，带十字轴孔，可用于车辆和滑轮。 |
| {{ui:brick.entry.axleHole}} | 2 × 2积木薄板，四个凸点正中开有竖直轴孔，方便传动力轴垂直穿过。 |

**{{ui:library.section.bricksHinge}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.entry.hinge}} | 小巧的1 × 2铰链薄板；打印两片后将其中一片掉转，穿入一段1.75 mm耗材丝作转轴即可。 |
| {{ui:brick.entry.hingeWide}} | 用于较重盖板、斜坡和折叠墙的宽版2 × 4铰链薄板，同样用1.75 mm耗材丝作连接销。 |

**{{ui:library.section.bricksAdapter}}**

| 形状 | 用途 |
| --- | --- |
| {{ui:brick.type.studHoles}} | 一排颗粒底孔挖槽，与任意平整底面组合后，就能让你自建的零件扣在积木上。 |
| {{ui:brick.type.undersideHole}} | 一步为你自建的形状切出带有咬合圆管的完整积木薄板空心底面结构。 |
| {{ui:brick.type.looseStuds}} | 不带底板的独立凸点阵列，放在任意平整顶面并组合，就能让其他积木往上拼搭。 |

## 形状的设置

选中形状后，它的设置会立即出现在右侧。顶部是名称，旁边的铅笔（{{ui:outliner.rename}}）可输入新名称。[[Enter]] 保留，[[Esc]] 取消，名称为空则恢复形状的默认名称。再往右，挂锁可锁定形状、防止误移动，眼睛图标可隐藏它；被锁定或隐藏的形状会以橙色填充显示其按钮，让你一眼看出状态。最左侧的箭头可把设置折叠到只剩标题栏。下方的卡片可通过单击标题展开和收起（{{ui:inspector.properties}}、{{ui:inspector.position}}、{{ui:inspector.rotation}}、{{ui:inspector.taper}}、{{ui:inspector.twist}} 以及特殊形状的卡片）；layerling 会记住你保持展开的卡片，供下一个形状和下次访问使用。

设置停靠在右侧边缘。如果它挡住了你想看的内容，拖动标题栏即可让它浮动到你放下的位置；下一个形状也会保持在那里。把它拖回右上角，或双击标题栏，它就会重新停靠。浮动或折叠时，吸附步距会从设置底部移到工作平面右下角。

![圆柱体的设置：实体或孔、直径和高度，可用数字和滑块设置。](shot:editor-overview)

- **{{ui:inspector.solid}} 或 {{ui:inspector.hole}}：** 实体保留材料，孔则去除材料。单击 {{ui:inspector.solid}} 会打开颜色；你在那里调出的自定义颜色之后会留在 {{ui:inspector.recentColors}} 下，最多最近八个。更多见[实体与孔](chapter:solids-and-holes)。{{ui:inspector.keptColors}} 一行中的图钉可永久保留你选的颜色：它独占一行，更新的颜色永远不会把它挤掉，再次单击同一图钉即可取消保留；此浏览器最多保留 21 种颜色。
- **{{ui:inspector.transparent}}：** 让实体变得透明，例如看清它后面的形状。
- **{{ui:inspector.finish}}：** 在颜色下方，用于展示模型：{{ui:finish.matte}}、{{ui:finish.glossy}}、{{ui:finish.metal}}、{{ui:finish.brushed}}、{{ui:finish.wood}}、{{ui:finish.stone}} 或像从里面点亮一样的 {{ui:finish.glow}}。颜色仍由你决定：灰色金属看起来像钢，金色像黄铜；木材沿长度方向显示年轮，石材显示带纹理的斑点。下方的 {{ui:inspector.finishPresets}}（如 {{ui:finishPreset.steel}}、{{ui:finishPreset.brass}} 或 {{ui:finishPreset.oak}}）一键设置外观和合适的颜色。{{ui:finish.standard}} 取消外观。它和 {{ui:inspector.transparent}} 一样只影响显示：打印、文件中的颜色和所有导出都不变。
- **{{ui:inspector.multicolor}}：** 用于分组或捆绑；[[Shift]]+[[M]] 可切换。开启后，分组中的每个部件都显示自己的颜色，被孔挖成单一实体的分组也一样（孔留下的壁采用被挖实体的颜色）。分组中的两个部件平齐叠在一起时，重叠处取对象列表中位置较高的那个部件的颜色；在捆绑中，那里显示的是较小的部件。为分组选择颜色会关闭它，并给整个分组上色；各部件自己的颜色仍保留在下面，所以再次开启时会恢复。捆绑一开始就是开启的；关闭后，捆绑会以单一颜色显示和导出。你新建的纯实体分组一开始是关闭的，显示为一个整体；之前建立的分组仍显示各部件的颜色。为某个分组开启后，之后新建的分组也会一开始就开启，直到你再次为某个分组关闭它；浏览器会记住这一选择。导出 3MF 时，每个部件都保留自己的颜色，切片软件可据此把部件映射到耗材；OBJ 把颜色记录在顶点上，所以两种颜色的交界在那里会略显粗糙。开关下方的 {{ui:inspector.partColors}} 列出分组或捆绑中的实体部件（超过 12 个时没有此列表；孔不列出，被挖成单一网格的分组也没有此列表），每个部件带一个色块：选一次颜色只给该部件重新上色，无需打开分组，并算作一个撤销步骤。将多种颜色的{{ui:editor.tool.bundle}}与导入的实体或孔一起分组时会保留颜色：分组时开关默认打开。含有已上色实体的分组也是如此。
- **{{ui:inspector.properties}}：** 尺寸以及属于这个形状的一切。圆柱体有直径、高度和边数。圆管或圆环有 {{ui:prop.outerDiameter}}、{{ui:prop.innerDiameter}}（用于已知轴径的衬套）和壁厚：任意两个值可得出第三个，输入顺序不限。最后输入的值保持不变，第三个随之改变：壁厚 1 毫米，再输入外径 30 毫米，内径就是 28 毫米。尚未输入任何一个时：设置外径时内孔保持不变，壁厚随之改变；设置内径时外径保持不变，壁厚随之改变；内孔比管更宽时，外径会按壁厚增大。管的长度就是它的高度。被拉过一条边的非圆管，会用“长度”和“宽度”两个值代替原来的外径；在那里改变宽度时壁厚保持不变。在 {{ui:prop.bentTubeProfile}} 和 {{ui:prop.bentTubeInnerProfile}} 下，直管也能像 {{ui:shape.bentTube}} 一样，在外部或内部采用 {{ui:bentTube.profileSquare}}、{{ui:bentTube.profileHexagon}} 或 {{ui:bentTube.profileOctagon}}（按对边距离测量），或选择 {{ui:bentTube.innerNone}} 做成实心棒。在那里，输入比管子更宽的内部尺寸时，管子同样会按壁厚变大。齿轮有齿数，弹簧有圈数。离开默认值的数值名称旁会出现一个小箭头：单击只恢复这个数值，无论你之后还做了什么，这一点与撤销不同。双击滑块也一样，这里以及工作区设置中的滑块都是如此。用鼠标拖动时，长度滑块会吸附到吸附步距，因此高度会得到整毫米值（网格关闭时以及短滑块上不会）；输入的值和滑块上的方向键仍保持精确。底部的 {{ui:inspector.saveDefaults}} 会把当前值设为这类形状的起始值（与设置中的 {{ui:workspace.shapeDefaults}} 相同），{{ui:inspector.resetDefaults}} 则恢复应用的默认值。 开启{{ui:prop.tubeBoreHole}}后，管子分组时其孔算作空洞：它也会切开与管子分组在一起的实体的壁，于是T形相接的两根管子彼此贯通。有开口的弯管也有同样的开关。 对于外圆内圆的管子，{{ui:prop.bellEnd}} 可将一端或两端扩大为插接承口，用来接入另一根相同外径的管子，带 {{ui:prop.bellDepth}}、{{ui:prop.bellClearance}}（默认取打印机实测间隙）以及内部 45° 止档锥面。打印时将承口朝下放在打印板上即可免支撑（内部为 45° 锥面），承口朝上也能正常打印；建议先打印一小段试配，且 3D 打印的插接接头不保证气密。
- **{{ui:inspector.makeEllipse}}：** 仅用于圆柱体。圆柱体始终是圆的：它只有一个直径，每个手柄都会同时改变两侧。要得到椭圆，单击此项，它就会变成 {{ui:shape.ellipse}}——同一个实体，之后你可以分别设置它的长度和宽度。带有倒角、圆角或壁的圆柱体，经过包裹、切块或分组的圆柱体，以及已经转为网格的圆柱体，不能这样转换；这些情况请从一开始就使用 {{ui:shape.ellipse}}。
- **{{ui:inspector.taper}}：** 顶部和底部尺寸不同，例如用于斜面或漏斗。打开 {{ui:inspector.keepProportions}} 后，同一端的长度和宽度按当前比例一起变化，方形顶部仍是方形；顶部和底部互不影响。对于分组，这些数值适用于所有部件整体；{{ui:group.edit}}可显示单个部件自己的数值。除了顶部尺寸，也可以用{{ui:prop.taperAngleWidth}}和{{ui:prop.taperAngleDepth}}为侧面指定角度。0° 为垂直；正值向上变宽，负值向上变窄。底部保持不变，顶部随之调整，之后更改高度时也一样。手动输入顶部尺寸会取消角度。对于星形等带斜边的轮廓，该角度指最外侧各点处的角度。
- **{{ui:inspector.twist}}：** 让顶部相对底部扭转或横向偏移。这样可以做出扭转的柱子和倾斜的塔。{{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}：** 让顶部朝一端倾斜下降。{{ui:prop.slopeSide}} 选择哪一端，{{ui:prop.slopeEnd}} 或 {{ui:prop.slopeAngle}} 决定降多低，{{ui:prop.slopeCurve}} 决定顶部是直的（0）、向上鼓起（大于 0）还是下凹（小于 0）。另一端保持实体的高度，除非 {{ui:prop.slopeFrom}} 设为 {{ui:slope.from.middle}}：此时两端从中间均匀下降。{{ui:prop.sideDrop}} 会降低两条较长的边，中间则保持原有高度。设定后，低端顶部会出现一个橙色圆点，可像调整高度一样上下拖动。适合沿长度方向降低的屋顶、坡道或斜切的管端。
- **{{ui:inspector.narrow}}：** 从上方看，让两条长边均匀地朝一端收拢，使该端保持在中间。{{ui:prop.narrowSide}} 选择哪一端，{{ui:prop.narrowEnd}} 设定该端宽度（0 为尖端），{{ui:prop.narrowStart}} 设定收窄从哪里开始（宽端为 0 %，中间为 50 %），{{ui:prop.slopeCurve}} 决定两侧是直的（0）、像船头一样向外鼓（大于 0）还是向内收（小于 0）。它的橙色圆点位于窄端侧面，可横向拖动。与 {{ui:inspector.slope}} 配合使用，可以做出同时向下又向内收拢的船头或脊线。

![两个长方体：蓝色的顶面向前倾斜，橙色的向两端逐渐变窄。](shot:slope-and-narrow)

![一个由橙色方块、蓝色销钉和孔组成的分组，被挖成单一实体。开启多色后，销钉保持蓝色，方块保持橙色，孔壁则采用方块的颜色。](shot:group-multicolor)

锥度和扭曲适用于大多数基本形状。齿轮、螺纹、弹簧、Gridfinity、铰链、棱锥、弯管、泪滴孔、接口开口、螺钉头沉孔切割体、花瓶、放样、名牌和标尺等专用形状不支持：它们有自己固定的尺寸，或者像棱锥那样已经有自己的顶部。

![一个改变了顶部半径和高度的圆锥：每个数值旁的小箭头可恢复该值，底部的两个按钮可保存或重置该形状的默认值。](shot:property-reset)

设置名称旁的小 **i**（{{ui:inspector.showExplanation}}）会打开该设置的说明，再按一次就关上，所以说明在你需要之前不会碍事。本指南中说到设置下方的一行或提示时，指的就是这段说明。Gridfinity 盒子把尺寸、壁、底和手指凹槽放在上面，其余折叠成点击标题即可展开的分组：{{ui:gridfinity.sectionLip}}、{{ui:gridfinity.sectionLabels}}、{{ui:gridfinity.sectionOpenSides}}和{{ui:gridfinity.sectionOverhang}}。

{{ui:inspector.saveDefaults}} 会把你在该形状上的改动保存为同类型每个新形状的起点：尺寸、形状的设置和颜色。把一个圆柱体涂成绿色，按下按钮，之后添加的每个圆柱体都是绿色；其他类型保持各自的颜色。{{ui:inspector.resetDefaults}} 把该类型恢复为应用的初始状态。有各自默认值的类型会在设置的 {{ui:workspace.shapeDefaults}} 下标出。从起始页新建的设计也会以这些默认值开始；数值保存在此浏览器中。

锥形或倾斜的长方体、圆柱体、椭圆、多边形、管或圆环保持精确形状；胶囊、星形、心形、月牙、扇形、蜂窝、窗框、燕尾、顶部和底部边缘未倒圆的圆角长方体，以及直的或圆的滚花（其倒角端也随之收窄）同样如此：倒角和圆角可以像在普通形状上一样作用于它，STEP 导出也会写出它。扭曲的形状同样如此：它的截面随高度精确旋转，侧面从底部到顶部均匀盘旋。

{{ui:inspector.slope}} 提供于长方体、圆角长方体、圆柱体、椭圆、多边形、管、圆环、楔形和圆屋顶。楔形和圆屋顶沿深度方向放置，因此只能向前或向后倾斜。倾斜后的实体保持精确形状，所以倒角、圆角和 STEP 导出都可以像在普通形状上一样使用；同时带有锥度、扭曲或倾斜的斜坡、从中间起算的斜坡、降低的两侧、切出的圆柱块，以及低端留给顶部和底部圆角空间过小的圆角长方体，会停留在显示网格上。

{{ui:inspector.narrow}} 提供于除管和圆环以外的相同形状（管和圆环的壁在横向会比纵向变薄）。收窄的长方体，以及收窄、倾斜或两者兼有的楔形和圆屋顶，同样保持精确形状。其余形状目前仅以显示网格呈现：收窄的圆柱体、椭圆、多边形或圆角长方体，以及同时倾斜又收窄的长方体。此时倒角、圆角和 STEP 导出作用于该网格，而非精确实体。

输入比拖动更精确。所有数字字段都接受普通数字，长度以毫米计。宽度、长度、高度和直径还接受百分比：在 40 mm 的宽度中输入“50 %”，得到 20 mm。百分比只能单独使用或跟在括号后面（“(40+10) %”）；“10+10 %”不会被读取，因为它既可能表示 10.1，也可能表示 11。要把尺寸增大十分之一，请输入“110 %”或“10*1.1”。它们也会计算：“15*3”“120-2*4”或“(40+2)/2”分别得到 45、112 和 21；可以用 x 代替 *。长度也可以连同单位一起输入或粘贴：“25 mm”“2.5 cm”“5/8 in”或“1 ft 2 in”会换算成该字段的单位，在算式中也可以（“1 in + 3 mm”）；不带单位的数字按该字段的单位计算。字段会记住算式，属性面板和选中实体周围尺寸框中的字段都是如此：之后再次单击它，只要数值仍然吻合，那里显示的就是算式而不是数字，你可以就地修改，把“(140+2)/2”改成“(40+6)/2”。用手柄拖动实体或缩放它之后，算式不再吻合，字段就只显示数字。 在点击过的数字框中，鼠标滚轮和 [[↑]]、[[↓]] 键会按一步改变数值，按住 [[Shift]] 步长更大，按住 [[Alt]] 步长更细。在尺寸或位置字段中，[[Shift]] 改为按网格步长变化；网格关闭时按十个步长。 不点进输入框也可以：在数值的名称（例如“宽度”）上按住鼠标，向左或向右拖动，数值随拖动而变化，按键与滚轮相同。 在设置的{{ui:workspace.measurement}}中还可以开启{{ui:workspace.showFieldStepButtons}}，在属性的数值栏旁以及工具窗口的滑块旁显示 − 和 + 按钮（{{ui:workspace.simpleMode}}下始终显示）。点击一次可将长度调整 0.1 mm，角度或数量等其他栏目则按各自的一步变化。按住按钮会连续增减，只需撤销一次即可退回整次按住的变化。[[Shift]]、[[Ctrl]] 和 [[Alt]] 与方向键一样调整步长。在工具窗口中，焦点位于多个选项之一的按钮上时，方向键会选择下一个选项；实体留在原处。

### 选择颜色

单击实体属性中的 {{ui:inspector.solid}} 会打开颜色卡片，标题为 {{ui:inspector.color}}。顶部显示实体当前颜色的十六进制值。单击它即可键入或粘贴颜色代码，例如 #5EBDDB（5ebddb 和简写 #5bd 也可以），然后按 [[Enter]]：实体就会变成这个颜色；选中多个实体时，它们全部变色。[[Esc]] 保留原来的颜色。下面是调色板中的现成颜色；单击一种即可给实体上色并关闭卡片。将指针停留在调色板、已保存颜色或最近使用颜色的色块上时，视图中的实体会立即预览该颜色，点击之前不会改动模型。

{{ui:inspector.custom}} 会打开浏览器的颜色选择器，用于自定义颜色。它提供什么取决于浏览器：在 Chrome 和 Edge 中，它有颜色字段、色相滑块、可从屏幕任意位置取色的吸管，以及以 HEX、RGB 或 HSL 表示的值，可用旁边的箭头切换。关闭选择器或单击其外部时，颜色才会生效。

你在那里调出的自定义颜色之后会留在 {{ui:inspector.recentColors}} 下，最多最近八个。{{ui:inspector.keptColors}} 一行中的图钉可永久保留你选的颜色：它独占一行，更新的颜色永远不会把它挤掉，再次单击同一图钉即可取消保留；此浏览器最多保留 21 种颜色。图钉用于自定义颜色，调色板中的颜色始终都在。选中多种颜色时，或选中孔时，没有单一颜色可保留。

设置中工作区颜色有自己更简单的选择器，包含颜色字段、一排现成颜色和十六进制值字段；见[设置](chapter:view-and-workplane)。

## 圆有多圆？边数

圆柱体、圆锥、管、椭圆或内孔等圆形形状，其属性中有 {{ui:prop.sidesFollowSize}} 开关和 {{ui:prop.sides}} 滑块。{{ui:shape.torus}} 有两个滑块：沿环的 {{ui:prop.torusSides}} 和沿管身的 {{ui:prop.torusSteps}}。它们在那里也会跟随尺寸，直到你手动固定，因此大型圆环不会显出棱面。原因在于：对于视图以及 STL、3MF 和 OBJ，layerling 把圆画成由许多小边组成的多边形。边越多越平滑，占用的三角形也越多。

![两个圆柱：橙色的只有 8 个面，蓝色的很光滑，设置中有“边数”滑块。](shot:side-count)

{{ui:prop.torusTube}}设定从上方看时管有多粗。高度只会压扁或拉伸管，所以扁平的圆环会保留中间的孔；当管粗达到外径的一半时孔会闭合。管再粗时就比圆环更宽：圆环外侧仍是圆的，原来孔的位置上下各留一个凹坑；管粗达到整个外径时就成了球体。拖动手柄时，管会随形状一起缩放。只有管粗等于圆环高度的圆环，才会在倒角、圆角和 STEP 中保持为精确实体。

{{ui:prop.torusAngle}}（1 到 360°）只保留管的一部分：缺口从顶部打开，并在两侧同样地向下扩大，因此 180° 时留下顶部平整的下半部分。底部始终保留，所以圆环体平放在平台上。{{ui:prop.torusRingAngle}}只保留环的一部分，从上方看从十二点钟方向顺时针，两端为平面；两个角度可以组合使用。{{ui:prop.torusHollow}}让管像游泳圈一样空心，壁厚由{{ui:prop.torusWall}}设定（初始 1 mm；管为实心时为灰色）。

**边数在哪些地方重要**

- **导出给切片软件时**（STL、3MF、OBJ）。边数少的圆柱体到了那里就是多边形。
- **合并实体和孔时。** 由边数少的孔挖出的内孔，在成品中会带有棱角。螺钉孔也包括在内。
- **在视图中。** 许多非常精细的形状会拖慢编辑器。

**边数在哪些地方不重要**

- **导出 STEP 时。** 它写出的是圆形形状，而不是多边形。
- **使用倒角和圆角时**（{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}），只要形状保持圆形。未设置边数、边数不少于该形状的默认值，或者多边形与圆的偏差最多 {{value:EXACT_ROUND_TOLERANCE}} mm 时，就是这种情况。默认值是：圆柱体、椭圆、管和圆锥为 {{value:ROUND_FROM_SIDES}} 条边，{{ui:shape.roundRoof}} 为 {{value:ROUND_FROM_ROOF_SIDES}}，{{ui:shape.sphere}} 为 {{value:ROUND_FROM_SPHERE_STEPS}} 段，{{ui:shape.halfSphere}} 和 {{ui:shape.paraboloid}} 为 {{value:ROUND_FROM_HALF_SPHERE_STEPS}} 段，{{ui:shape.torus}} 为 {{value:ROUND_FROM_TORUS_SIDES}} 条边和 {{value:ROUND_FROM_TORUS_STEPS}} 段，圆形 {{ui:shape.bentTube}} 的 {{ui:prop.quality}} 为 {{value:ROUND_FROM_BENT_TUBE_QUALITY}}。
- **螺纹、弹簧、斜齿轮或人字齿轮。** 边缘工具和 STEP 导出使用它的精确实体；它的 {{ui:prop.quality}} 只决定绘制得有多精细。

**边数再次重要的情况**

- **在边数少的形状上使用倒角和圆角时。** 如果把边数设得低于默认值，边缘工具会按形状绘制出来的样子处理：6 条边的圆柱体仍是六棱柱，圆角会沿它的六条边延伸。这样你就可以做出例如带圆角的螺母槽。对于圆形形状，请保持 {{ui:prop.sidesFollowSize}} 开启。

**如何使用**

- **保持 {{ui:prop.sidesFollowSize}} 开启。** 然后 layerling 会根据直径选择边数，使多边形与真实圆的偏差最多 {{value:ROUND_DEVIATION_TOLERANCE}} mm，远低于打印机能够分辨的程度。小形状至少有 {{value:MIN_AUTOMATIC_SIDES}} 条边，大形状则更多。
- **减少边数**：只有在你有意要多边形时才这样做（不过那种情况有 {{ui:shape.polygon}}），或者当编辑器因大量圆形形状而变慢时。
- **增加边数**：几乎不需要。只有在非常大的圆形零件上、在 STL 中能看到棱边时才需要。
- **对于只用边缘工具处理或以 STEP 交付的零件，** 边数无关紧要。

## 使用手柄

除了设置之外，形状本身也有手柄：

- **角和边**用于放大或缩小形状。把其中一个拖过对侧，形状会在该边的另一侧继续增大。顶面上的手柄在底面下方做同样的事。拖动角时按住 [[Shift]] 可同时缩放宽度、深度和高度并保持比例；按住 [[Alt]] 则从中心缩放，而不是从对角缩放。没有键盘，或者不想按键时，可开启属性顶部的 {{ui:inspector.keepProportions}}：此后角始终保持比例，输入宽度、深度或高度之一，另外两个会按相同比例缩放。该设置会被记住。勾选后，各边中间的手柄和顶面上的手柄也会同时改变另外两个尺寸。
- 在属性中打开{{ui:inspector.growFromCenter}}后，无论用滑块、鼠标滚轮、输入的数字还是手柄改变尺寸，形状的中心都保持不动，无需按住 [[Alt]]。该设置会被记住。
- 形状**上方的蓝色箭头**抬高或降低形状；从一开始按住 [[Alt]]，会在松开处生成一个副本，方便叠放。**顶面上的白色手柄**改变高度。底面中央也有一个手柄：它移动底面，顶面保持不动。没有位置时（形状很薄，或从正上方看）不会显示。
- 顶部的**红色和绿色箭头**只沿 X 或只沿 Y 移动形状。形状会沿这条线跟随鼠标，即使从很低的角度看平台也是如此，而自由拖动在那里会跑得很远。它像拖动时一样吸附到其他形状，之后可以点击移动的距离并输入精确值。从头按住 [[Alt]] 拖动时，移动的是副本，原形状留在原地，与蓝色箭头相同；按住 [[Alt]] 也会让副本不受吸附约束。如果碍事，可在设置中关闭 {{ui:workspace.showSlideArrows}}。
- 当视图放大到顶面中心已不在画面内时，这两个箭头和蓝色箭头会跟过来：它们一起停在形状仍然可见的部分上，无需缩小视图就能移动形状。尺寸控制点和旋转箭头仍留在原处。
- **弧形箭头**旋转它。从头按住 [[Alt]] 拖动时，原形状保持不动，旋转的是副本，因此一根长条和它旋转 90° 的副本就能组成十字。
- **形状旁的数值**显示尺寸。单击其中一个会打开字段，可输入想要的数字。按 [[Enter]] 时，形状从该数字对面的边开始增大，与拖动时相同；按 [[Alt]]+[[Enter]] 时，它围绕自己的中心增大，因此与另一个形状对齐过的形状仍保持对齐。如果在属性中勾选了 {{ui:inspector.keepProportions}}，或按 [[Shift]]+[[Enter]]，另外两个尺寸会按相同比例随之变化。不按 [[Alt]] 时，底面保持不动，高度向上增大；按 [[Alt]]+[[Enter]] 时，中心在上下方向也保持不动，所以侧躺的形状（例如管子上的横向孔）仍然居中。右侧属性中的字段不用按键就在水平方向保持中心，按 [[Alt]]+[[Enter]] 时上下方向也保持。如果你刚刚用过形状上的尺寸手柄或尺寸数值，那么在这些字段中，与它相对的一边同样保持不动。在那里按 [[Shift]]+[[Enter]] 同样会让另外两个尺寸随之变化。侧放的圆形形状（如圆柱、管、圆锥或椭圆）的直径，在这些字段中无需按键就会围绕其轴线变化。如果它放在平台上，则会留在平台上。[[Tab]] 保留数字并打开下一个（宽度、深度、高度）；[[Shift]]+[[Tab]] 返回上一个。在已单击过的属性字段中，鼠标滚轮也会改变数值：一格一个单位，按住 [[Shift]] 为十倍（在尺寸或位置字段中为吸附网格步长），[[Ctrl]] 为十分之一，[[Alt]] 为百分之一。未单击过的字段把滚轮留给面板，由面板滚动。
- 按住控制柄时，鼠标滚轮不再缩放，而是让形状稍微变大或变小：每格 0.01 mm，按住 [[Shift]] 为 0.1 mm。弧形箭头每格旋转 0.1°，拖动中的实体沿移动方向再前进一步。滚轮加上的量会保留到松开为止。这些步长在设置的 {{ui:workspace.measurement}} 中设定，含有长度的数值字段的固定步长也在那里设定。
- **单击一个角**（不拖动）会同时打开宽度和深度。输入第一个，按 [[Tab]] 切到第二个，按 [[Enter]] 应用两者。[[Esc]] 取消。
- 当你指向、拖动某个控制柄或数字，或在数字中输入时，右侧属性中对应的字段会加上橙色边框，让你看清正在更改哪个值。如果该字段所在的卡片已折叠，则边框加在卡片标题上。抓住控制柄或打开数字时，面板会滚动到该字段，按键仍作用于形状。单击（不拖动）顶部的手柄、一条边或 X、Y 箭头，会把光标放进对应字段并选中其中的数字：这时方向键 [[↑]] 和 [[↓]] 改变数值，按住 [[Shift]]、[[Ctrl]] 或 [[Alt]] 则按其他步长变化，与鼠标滚轮相同。[[Esc]] 或在视图中单击会把按键交还给形状。实体上用于圆角、倾斜和收窄的点也以同样的方式通向各自的输入框。

![选中的长方体及其手柄：角和边、上方的箭头、顶面的红色和绿色箭头、弯曲箭头以及形状旁的数字。](shot:handles)

形状一旦按直角转过，例如用 {{ui:editor.tool.layFlat}} 侧放，属性中的字段就会按每项尺寸当前的方向命名：{{ui:prop.height}} 是向上的尺寸，{{ui:prop.width}} 沿 X 方向，{{ui:prop.length}} 沿 Y 方向。有专用名称的字段（例如沉头孔的头部直径）保留其名称。因此输入躺倒形状的高度会改变垂标尺寸，它的底面仍留在平台上。侧放在平台或其他水平工作平面上的形状，其控制柄也会竖直显示：顶部的控制柄把它向上拉，底部的控制柄改变沿工作平面方向的尺寸，不论那是形状自身的哪一项尺寸。以其他角度倾斜的形状会在字段中显示自己的尺寸，下方会有说明。 提示下方还会显示空间中的总尺寸，因此可以读出倾斜形状实际有多高；它只用于查看。

手柄可把形状拉到和你的平台一样大，宽和深至少 220 mm。在属性中输入数字可以超过这个范围，而这样放大的形状再次抓取时不会缩回。在设置的 {{ui:workspace.shapeDefaults}} 下，可用 {{ui:workspace.customLimit}} 为每种形状设置自己的上限。

## 用键盘移动

不用鼠标时，可以用键盘：方向键按一个吸附步距移动选中项（网格关闭时为 0.01 mm），按住 [[Shift]] 为五步，或者在设置的 {{ui:workspace.workplane}} 下把 {{ui:workspace.gridMajorEvery}} 设为 {{ui:workspace.gridMajorSteps|10}} 时，为十步：直到下一条更深的线，与 Tinkercad 中一样。按住 [[Alt]] 时移动五分之一个步距。它们跟随视图：[[→]] 移向屏幕右侧，[[↑]] 远离你，即使转动过平台也是如此。把形状推出画面时，视图会跟着移动。**[[Ctrl]]+[[↑]] 和 [[Ctrl]]+[[↓]] 会沿垂直于工作平面的方向升高和降低选中项**（在底板上就是笔直向上和向下），不受当前视图角度影响。

旋转或倾斜的形状这样会沿网格移动。按住 [[J]] 可改为沿它自身的轴移动：方向键会沿着它的各边移动，倾斜的形状会沿斜面上下移动，[[J]]+[[Ctrl]]+[[↑]] 会沿它自身的向上方向移动它。要先按 [[J]] 再按 [[Ctrl]]，因为 [[Ctrl]]+[[J]] 会打开浏览器的下载内容。用鼠标拖动时，以及使用红色、绿色和上下控制柄时，[[J]] 同样有效，按下它后这些控制柄会立即转过来。这时粉色参考线只会把形状与以同样方式旋转的形状以及参考点对齐。旋转已烘焙进三角网格的零件算作未旋转。在设置的 {{ui:workspace.controls}} 下打开 {{ui:workspace.moveAlongShapeAxes}} 后，沿形状自身的轴移动就成了常规方式，[[J]] 则沿网格移动。{{ui:workspace.showShapeWorkplaneWhileMoving}} 会在这样移动时显示一个与形状对齐的工作平面，仅作参考。

连续按方向键在历史记录中算作一步：只要下一次按键在 1.5 秒内跟上，撤销就会收回整串操作，而不是一次一次地收回。[[R]] 旋转 45°，[[Shift]]+[[R]] 旋转 22.5°。[[D]] 把选中项放到工作平面上。

吸附步距位于编辑器右下角，随时可以更改。

## 复制与重复

{{ui:editor.tool.copy}}、{{ui:editor.tool.paste}} 和 {{ui:editor.tool.duplicate}} 位于功能区（{{ui:editor.group.clipboard}}）。[[Ctrl]]+[[D]] 复制选中项。layerling 会记住你上次如何移动或旋转副本，并在下次复制时再次应用。这样几下按键就能做出一排孔或一排台阶。同时选中多个零件也可以：复制整层，把副本抬高，之后每按一次 [[Ctrl]]+[[D]] 都会以相同间距叠上下一层。规则排列还可以使用阵列，见[选择与排列](chapter:select-and-arrange)。 如果你还调整了副本的大小，之后的每个副本都会再按同样的比例缩放，和 Tinkercad 一样。你自己命名的形状复制后会沿用原名，如“支架（副本）”，接着是“支架（副本 2）”等，以便对象列表保持清晰；只使用 layerling 默认名称（如“长方体”）的形状则保持原名。 如果同时移动并旋转副本，之后的每个副本都会相对于自身的旋转走同样的路径，因此副本排成一个圆，而不是一条直线。按住 [[Alt]] 拖出的副本也是如此：之后每按一次 [[Ctrl]]+[[D]]，都会重复这次移动或旋转。

> **提示：** 如果某个形状不肯接受你想要的尺寸，通常是新形状的限制所致。在设置的 {{ui:workspace.shapeDefaults}} 下，你可以决定每种形状如何开始，以及最大能有多大。

## 自定义形状

需要反复使用的支架、手柄或底板，可以放进 {{ui:myShapes.title}}。它们位于形状库顶部、{{ui:library.section.basic}} 上方，可用箭头收起。

1. 选择一个或多个实体、孔、分组，也可以包含导入的模型。
2. 打开形状库并单击 {{ui:myShapes.saveSelection}}。输入名称，用 {{ui:common.save}} 确认。
3. 在任何设计中，单击图块即可插入该形状，与其他形状一样。你也可以把图块拖到工作平面上；它会在你松手的位置落下。随后形状会跟随指针，和其他形状一样：它跟着指针移动，经过其他实体的表面时也是如此，单击即可放下；[[Esc]] 把它收走。

多个实体会一起回来，保持它们彼此的相对位置，并且仍可逐个选择。固定到已保存实体上的[备注](chapter:measuring-and-notes)会随之保存，并在插入时以收起状态回来，仍固定到插入的实体上；自由备注和参考点留在设计中。图块上的铅笔可重命名，垃圾桶会在询问后删除。已插入设计中的形状保持原样。

{{ui:myShapes.title}} 保存在此浏览器中，与设计分开，下次启动时仍在。起始页的 {{ui:dashboard.backupAll}} 会把它们和设计一起备份，打开备份即可恢复两者。如果只想把形状带到另一个浏览器，{{ui:myShapes.backup}}（向下的箭头）会把它们保存为 ZIP 文件，{{ui:myShapes.load}}（向上的箭头）会把它们带回来。{{ui:myShapes.load}} 也接受单个 `.lyl` 设计；每个都会变成一个形状。同一文件夹中已有的同名形状不会重复添加。

形状库的搜索也会按名称找到你的自定义形状，包括文件夹里的形状；它们显示在形状库自己的结果上方。文件夹按钮旁边带箭头和字母 A 到 Z 的按钮，会按名称而不是按保存日期排列自定义形状；再点一次恢复原来的顺序，浏览器会记住这个选择。

### 文件夹

许多自定义形状更适合分类到文件夹中。{{ui:myShapes.newFolder}}（带加号的文件夹，位于 {{ui:myShapes.saveSelection}} 旁）会要求输入名称，并在顶部创建文件夹；文件夹上的加号 {{ui:myShapes.newSubfolder}} 会在其中创建子文件夹。文件夹最多三层：第三层的文件夹可以放形状，但不能再放文件夹。文件夹按名称顺序排列在不属于任何文件夹的形状上方，可用箭头展开和收起；文件夹上的数字统计其中及内部文件夹中的形状数量。保存时，在名称旁的列表中选择文件夹；{{ui:myShapes.noFolder}} 会把形状留在顶部。

图块上带箭头的文件夹可把该形状移到另一个文件夹，或用 {{ui:myShapes.noFolder}} 移回外面。文件夹上的铅笔可重命名，垃圾桶会在询问后删除它以及其中的文件夹和形状。文件夹本身不能移动：请在合适的位置新建一个，再把形状移过去。备份会保留文件夹，载入后形状会回到原来的位置。

### 服务器上的自定义形状

开启[共享服务器存储](chapter:files-and-saving)后，该区域会显示两组：{{ui:myShapes.onServer}} 和 {{ui:myShapes.inBrowser}}。保存时你可以选择形状的去处；默认选择服务器。在那里，它存放在 `Custom shapes` 文件夹中，是一个独立的 `.lyl` 文件，带有图片，任何能访问服务器的设备上都可以使用；它的文件夹就是 `Custom shapes` 内的文件夹。两侧各有自己的文件夹，形状只会在所属一侧的文件夹之间移动。浏览器图块上的云图标会把这个形状放到服务器上；此后它就不再保存两份。

`Custom shapes` 文件夹也会显示在起始页上。在那里像设计一样打开形状，修改后它会像服务器上的任何设计一样自动保存；下次插入时使用的就是新版本。由于服务器存储本身没有登录功能，所有能访问服务器的人看到的都是相同的形状，除非前置登录为每位用户提供各自的文件夹（参见[安装为应用、离线使用与自托管](chapter:offline-and-install)）。

### 从所选内容新建设计

= {{ui:dashboard.createDesign}}会保留当前设计已保存的状态并打开一个新的空白设计；选中部件时按住 [[Shift]] 或 [[Ctrl]] 点击可将所选部件带入新设计。

如果希望所选部件成为一个独立的设计而不是自定义形状，可在右键菜单、对象列表标题栏或命令搜索（[[Ctrl+K]]）中选择 {{ui:newFromSelection.command}}，或按住 [[Shift]] 或 [[Ctrl]] 点击标题行或专注模式中的加号按钮。输入名称并确认：新设计仅包含这些实体及其原有位置、分组、文件夹、工作区设置、网格和当前视角，并以全新历史记录开始，不带附件、备注或参考点。窗口中的两个选项决定后续操作：{{ui:newFromSelection.openRightAway}} 会保存当前设计并在同一标签页中打开新设计（从加号按钮打开时已勾选），{{ui:newFromSelection.removeFromCurrent}} 会在新设计保存后以单步撤销从当前设计中移除已复制的实体。两者都未勾选时，当前打开的设计保持不变，新设计会保存到新建设计的默认位置。

## 包裹到圆柱

想让图案、标志或文字贴到杯子、罐子或管子上？先把平铺在平台上，例如作为导入的 SVG 或文字，并按从上方看应有的样子摆好。然后在形状设置的 {{ui:inspector.wrapCylinder}} 下把它包裹到圆柱：

1. 打开 {{ui:inspector.wrapCylinder}}，输入圆柱壁的 {{ui:inspector.wrapDiameter}}，例如杯子的外径。也可以精确到十分之一毫米，比如 63.5。
2. 单击 {{ui:inspector.wrapApply}}。原本从左到右延伸的内容现在绕着圆柱延伸，后边缘变成顶部，厚度从壁面向外突出。
3. 选中包裹后的形状和圆柱，让两者在左右和前后方向都居中。包裹后形状的中间就是圆柱的轴线，因此它会正好贴在壁上。

任何实体都可以包裹，库中的形状也可以：例如要放在圆塔墙壁上的圆顶。把它平放在平台上，摆成它在墙上应有的样子，圆顶朝后。

如果要雕刻，请开启 {{ui:inspector.wrapInward}}：厚度此时会陷入壁内。把形状设为孔，居中，然后与圆柱分组。

形状是高高立着的实体而不是平板吗？打开 {{ui:inspector.wrapStanding}}：高度在墙面上仍是高度，从左到右仍绕圆柱一周，深度变成厚度，所以正面凸出墙面。不打开时，layerling 把实体当作平放的板，它的高度会变成厚度。

形状要像环或带子一样恰好绕一整圈？打开 {{ui:inspector.wrapFullCircle}}：layerling 会根据形状的长度确定直径，两端连成一个闭合的环。手动输入的直径会在那里留下一道发丝般的细缝。

可以同时包裹多个形状，例如浮雕透光画的各个颜色层或招牌上的字母：全部选中，然后打开 {{ui:inspector.wrapCylinder}}。它们围绕同一轴线，每个形状都保留颜色、位置以及与壁面的距离。撤销会让它们全部恢复平放。捆绑需要先取消分组。

![一起包裹的心形、星形和六边形：它们并排立在同一个圆柱体的壁面上，各自保留颜色。](shot:wrap-together)

卡片打开时，一个透明的蓝色圆柱会显示直径，以及形状将站立的位置（在形状后面）。它跟随滑块和开关变化。它只是视觉辅助，绝不会成为模型的一部分。

已经包裹过的形状是包裹后实体的网格，不能再次包裹：撤销包裹，或者用另一个直径再次包裹原来的平面形状。

结果像导入的模型一样是网格。形状自身的设置会随之消失，因此请先设置好一切，最后再包裹。撤销会把形状重新摊平；要换直径，先撤销再重新包裹。包裹范围不能超过圆柱一圈；超过时 layerling 会给出能够容纳的最小直径。

## 表面纹理

在实体上加凹槽、滚花、蜂窝或凸点，让它更好握或更好看：在形状设置中打开 {{ui:inspector.surfaceTexture}}。顶部 {{ui:editor.section.surface}} 组里的 {{ui:inspector.surfaceTexture}} 按钮作用相同：它为选中的实体打开或关闭这张卡片，卡片打开时按钮保持高亮。 与其他卡片不同，layerling 不会记住它：选择其他实体或不选任何实体时，它会重新关闭。

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![带有表面纹理的两个圆柱体：蜂窝和滚花。](shot:surface-texture)

沿 Z 方向一层层叠起的副本（例如格栅或一叠圆环）不是表面纹理：用{{ui:editor.tool.array}}的{{ui:array.layers}}来做。

1. 选择 {{ui:inspector.surfacePattern}}、它的 {{ui:inspector.surfaceSpacing}} 和 {{ui:inspector.surfaceDepth}}。{{ui:inspector.surfaceDirection}} 决定纹理是压进实体还是凸出实体。对于 {{ui:surfaceTexture.bumps}}，{{ui:inspector.surfaceBumpShape}} 可在 {{ui:surfaceTexture.bumpDome}}、{{ui:surfaceTexture.bumpCone}}、{{ui:surfaceTexture.bumpSoft}} 和 {{ui:surfaceTexture.bumpFlat}} 之间选择。在 {{ui:inspector.surfaceBumpGrid}} 下，它们可以 {{ui:surfaceTexture.bumpGridStaggered}}（每隔一行错开半个间距），或排成 {{ui:surfaceTexture.bumpGridStraight}}。 列表按分组显示图案：{{ui:inspector.surfacePatternGroupGrip}}、{{ui:inspector.surfacePatternGroupGeometric}}、{{ui:inspector.surfacePatternGroupFabric}}、{{ui:inspector.surfacePatternGroupMaterial}}、{{ui:inspector.surfacePatternGroupBuilding}}和{{ui:inspector.surfacePatternGroupOwn}}。
2. 在 {{ui:inspector.surfaceProjection}} 下，杯子、旋钮或把手等圆形实体选 {{ui:surfaceTexture.cylinder}}。图案绕 {{ui:inspector.surfaceAxis}} 一圈，间距会略作取整，使一圈正好是整数个凹槽或单元：图案闭合，没有接缝。{{ui:surfaceTexture.allRound}} 适合不是圆形的实体，{{ui:surfaceTexture.flatProjection}} 适合从上方看的盖子或平板。保持 {{ui:surfaceTexture.auto}}，layerling 会替你选择：圆形实体以及像盒子这样直立的棱角实体用 {{ui:surfaceTexture.cylinder}}（图案随外轮廓走，无接缝地绕过棱边，凸起的图案会顺着棱边弯过去），其他棱角实体用 {{ui:surfaceTexture.allRound}}。在盒子上，砖纹、半木结构、天然石墙、正方形、三角形、树皮、木纹和裂纹也按 {{ui:surfaceTexture.allRound}} 铺设。在球体或其他各个方向都圆的实体上，绕轴铺设的图案越往上越被挤压，并在顶部汇成星形。对于 {{ui:surfaceTexture.honeycomb}}、{{ui:surfaceTexture.bumps}}、{{ui:surfaceTexture.cells}}、{{ui:surfaceTexture.hammered}} 和 {{ui:surfaceTexture.topographic}}，可以改用 {{ui:surfaceTexture.even}}，在球体和类似的穹顶状实体上 {{ui:surfaceTexture.auto}} 也会自动选用它：图案均匀分布在表面本身，顶部与中间一样大。将 {{ui:inspector.surfaceTopFree}} 设为 0，图案就能一直铺到顶端。
3. 单击 {{ui:inspector.surfaceApply}}。大的实体需要几秒钟，期间可以继续工作。

卡片会记住你最后做的纹理：下一个实体以相同的图案和全部设置开始，点一下 {{ui:inspector.surfaceApply}} 就能得到同样的纹理。选中的面、画出的区域和辅助实体属于制作它们的那个实体，不会被带过去。这会一直保持到编辑器关闭或重新加载；之后卡片又从常规设置开始。

要长期保留一种纹理，比如你在 1:87 建筑上总用的砖块，在卡片中设置好，然后点击下方的 {{ui:inspector.saveDefaults}}。此后每个没有纹理的实体都以该图案及其全部设置开始，在新设计中和重新加载后也一样；它保存在此浏览器中。期间新做的纹理在编辑器关闭前优先。{{ui:inspector.resetDefaults}} 恢复常规设置。

要把另一个实体的纹理给已经有纹理的实体，就像格式刷一样：选择带有想要纹理的实体，单击 {{ui:inspector.surfaceCopy}}，然后选择另一个实体并单击 {{ui:inspector.surfacePaste}}。它的纹理会立即用复制的图案和全部设置重新生成，放在它原有纹理所在的面或区域上；它上面的其他纹理组保留。没有纹理的实体不需要粘贴：它直接以复制的纹理开始，单击 {{ui:inspector.surfaceApply}} 即可生成。撤销可以取回粘贴的纹理。

不用卡片，更快：选中带有所需纹理的实体并按 [[Alt+C]]，然后选中一个或多个其他实体并按 [[Alt+V]]。每个实体都会得到复制的纹理：已有纹理的实体保留原纹理的位置，没有纹理的实体整体加上纹理。这两个命令也在右键菜单和命令搜索中，可以在命令搜索中为它们设置自己的按键。撤销一次即可撤回整个粘贴。[[Alt+X]] 会像卡片中的 **移除纹理** 一样,把所选实体的纹理去掉;右键菜单里也有。

如果只想给部分面加图案，比如只给盒子的顶面，单击 {{ui:inspector.surfaceFacesPick}}，再在视图中单击这些面：顶面、底面或某个侧面。一个面一直延伸到实体的锐利棱边；圆柱的侧面是一个面，顶面和底面各是一个面。选中的面会高亮，再单击一次可以取消，{{ui:inspector.surfaceFacesClear}} 让图案重新覆盖整个实体。选完之后，{{ui:inspector.surfaceFacesShow}} 会再次点亮当前显示图案组所选的面供检查，不会改动它们；一个实体上有多个图案时很有用。只有选中的面得到图案，其他面保持原样，三角形也很少。在顶面或底面上图案是平铺的；在圆形顶面上，凹槽、绳纹和针织纹绕中心排成一圈圈，像树的年轮。{{ui:inspector.surfaceFaceTurn}} 转动顶面和底面上的图案：0° 时各行沿前边缘，90° 时沿侧边缘。{{ui:inspector.surfaceCapStyle}} 让那里的凹槽、绳纹和针织纹在行与环之间切换；在棱角实体上，环会沿外轮廓走。{{ui:inspector.surfaceCapEdge}} 决定侧面与带图案的顶面或底面之间的棱边怎样处理：{{ui:surfaceTexture.edgeSharp}} 让两者都止于棱边。选 {{ui:surfaceTexture.edgeOver}} 时，侧面的图案绕过棱边铺满整个顶面：绳纹、针织纹和水平凹槽的各行以环的形式延续，竖直和斜向的凹槽则作为射线几乎延伸到中心。{{ui:surfaceTexture.edgeFold}} 效果相同，但只作为一圈边；里面是顶面自己的图案，按 {{ui:inspector.surfaceCapStyle}} 的设置。对大多数其他图案，只要它们是绕实体一周铺设的，{{ui:surfaceTexture.edgeBead}} 也会在棱边加一圈饰边：一根绳、一条收针链或一道圆珠边。较窄的圆角也会结束一个面：杯沿带圆角的杯子，其外侧、圆角、杯沿、内侧和杯底各自是独立的面，所以单击外侧只选中外侧。较宽的圆角（约占实体四分之一或更多）属于该面，就像球是一个面。选了面时，{{ui:inspector.surfaceOutside}} 和 {{ui:inspector.surfaceInside}} 不起作用。选中的面以蓝色高亮；在蓝色或青绿色的实体上（例如保持初始颜色的导入模型），则以橙色高亮，便于看清。

一个实体上的多种图案——四周是砖墙，顶面是滚花——就是图案组：第一个旁边的 {{ui:inspector.surfaceLayerAddShort}} 会添加一组，并立即为它开启选面；点击它应覆盖的面。之后的每一组只作用于它自己的面，第一组作用于其余所有面。选项卡一次显示一个图案组及其设置，{{ui:inspector.surfaceLayerRemove}} 删除一组。所有图案组都在纹理下方的实体上一起生成，因此修改其中一组或去掉纹理，和单一图案时一样。文字作为图案组不需要选面：放在哪里就在哪里。

如果只想给一个面上的某一处加图案，比如盖子上一块圆形的滚花，单击 {{ui:inspector.surfaceRegionDraw}}，在视图中按住该面，并按住按键绕这一处画一圈。图案就只落在你画的轮廓之内，面的其余部分保持光滑；如果按在实体旁边，视图照常旋转。{{ui:inspector.surfaceRegionAgain}} 重新绘制区域，{{ui:inspector.surfaceRegionClear}} 将它去掉。每个图案组都可以有自己的区域，也可以在同一个面上。

在 {{ui:inspector.more}} 下选择图案铺在哪里：外壁和内壁，底部和顶部各留多少光滑（光滑的底部让实体平稳地放在打印平台上），高度上的一条带，以及锐利棱边是否保持光滑。在所有保持光滑的地方旁边，图案会柔和地过渡出现；{{ui:inspector.surfaceFade}} 设定过渡的毫米数。数值越小，图案越靠近棱边；凸起的图案会一直延伸到棱边。在立方体这类棱角实体的平面上，图案则在这个距离处以一条直边结束：凹槽和菱形以一小段壁收尾，只保留完整的凸点。环绕旋钮之类的实体向内切入时，凹槽和滚花同样在一条平直的边界处结束，滚花的上端和下端看起来也一样。{{ui:inspector.surfaceProfile}} 决定凹槽或接缝的截面：尖形和平形是精确的，圆形则按 {{ui:inspector.surfaceDetail}} 给出的级数分段。

{{ui:inspector.surfaceEdgesGroup}}把边缘处的设置集中显示，无需展开{{ui:inspector.more}}：{{ui:inspector.surfaceCapEdge}}、{{ui:inspector.surfaceKeepEdges}}、{{ui:inspector.surfaceMargin}}和{{ui:inspector.surfaceFade}}，下面是{{ui:inspector.surfaceRegionDraw}}。{{ui:inspector.surfaceMargin}}在所有保持光滑的地方旁边，在花纹四周留出这么宽的光滑边框，就像画框里的画；然后花纹逐渐出现。在使用{{ui:surfaceTexture.allRound}}且锐边保持光滑的盒子上，每个侧面都有自己的边框。先做了带铰链的盖子再加纹理的盒子，之后修改盖子时两者都会保留：盖子工具在纹理下面的盒子上修改盖子，再用相同设置重新加上纹理。

除了 {{ui:surfaceTexture.grooves}}、{{ui:surfaceTexture.knurl}}、{{ui:surfaceTexture.honeycomb}} 和 {{ui:surfaceTexture.bumps}}，还有更多图案。{{ui:surfaceTexture.cells}} 是像铺路石或干裂泥土那样的不规则单元；接缝像蜂窝一样切得干净，换一个 {{ui:inspector.surfaceSeed}} 就重新排布。{{ui:surfaceTexture.hammered}} 是相互重叠的圆形凹坑，像手工锤打铜杯上的锤痕，每个大小和深浅略有不同；换一个 {{ui:inspector.surfaceSeed}} 也会重新排布。{{ui:surfaceTexture.topographic}} 在起伏的地形上画出地图的等高线，线条凸起，地势越陡越密；在 {{ui:inspector.surfaceCrackStyle}} 中选择 {{ui:surfaceTexture.topoStyleTerraces}}，则把地形本身做成一级级台阶，换一个 {{ui:inspector.surfaceSeed}} 会得到另一片地形。{{ui:surfaceTexture.knit}}、{{ui:surfaceTexture.rope}} 和 {{ui:surfaceTexture.weave}} 模仿针织线圈、缠绕的绳子以及由立条和编条编成的篮子；它们默认凸起、圆润，大小与原物相当。{{ui:surfaceTexture.grain}} 让表面变得细微粗糙，像喷砂过一样；颗粒分布在空间中，没有接缝，也不会拉伸。{{ui:surfaceTexture.wrinkle}} 模仿皱纹漆在气门室盖或老式仪器上留下的细密蜿蜒的纹脊；它像颗粒一样位于空间中，{{ui:inspector.surfaceCoverageWrinkle}} 决定纹脊的饱满程度，换一个 {{ui:inspector.surfaceSeed}} 会重新起皱。{{ui:surfaceTexture.image}} 把一张灰度图当作高度图：可用现成的木纹、地形或水磨石，也可用 {{ui:inspector.surfaceImageLoad}} 载入自己的图。其中四张是圆形的：{{ui:surfaceTexture.imageSpiral}}、{{ui:surfaceTexture.imageDartboard}} 和 {{ui:surfaceTexture.imageCircles}}（相互叠放的抽象圆形）；螺旋和飞镖靶填满图块中间的圆盘，所以选 {{ui:surfaceTexture.tilingOnce}} 时，它们只围绕你放置的位置出现一次。{{ui:surfaceTexture.imageTreeRings}} 是锯开的树干断面：年轮围绕髓心，带几道干裂，外圈是树皮；它也位于图块中间。亮处成为完整深度；{{ui:inspector.surfaceSpacingImage}} 设定一块拼贴的宽度，在 {{ui:inspector.surfaceImageTiling}} 下，拼贴可以重复、镜像或错位。选择 {{ui:surfaceTexture.tilingKaleidoscope}} 时，拼贴除了镜像，还会沿对角线对折：图片的一小块就变成没有接缝的纹饰，像万花筒里看到的那样。透明背景上的深色图画（例如 SVG 里的黑色线条）按其线条计算：线条变成最大深度。选择 {{ui:surfaceTexture.tilingOnce}} 时，图片像标签一样只压印一次：{{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 像文字一样确定它的中心，{{ui:inspector.surfaceImageWidth}} 设定它的宽度，旁边的表面保持平滑。选中了面时，它总是落在这些面上，即使 {{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 指向别处。 双色的图案（SVG、PNG 或 JPEG）在一次性压上时，会像文字一样沿着轮廓切出，因此斜线和曲线干净利落，不会出现台阶。

{{ui:surfaceTexture.tufted}}让物体像带纽扣的沙发、绗缝包或羽绒服那样鼓起软垫。{{ui:inspector.surfaceTuftStyle}}决定软垫如何排列，{{ui:inspector.surfaceTuftSeam}}决定如何缝制，{{ui:inspector.surfaceTuftButton}}决定缝线交汇处放哪种纽扣，或不放。软垫和纽扣可各有自己的表面，例如皮革或亚麻；在{{ui:inspector.surfaceTuftButtonSurface}}中甚至可以在每个纽扣上放一张图像。完整的软垫绕圆形物体一圈，没有接缝；在盒子上，每个面都有自己的区域，并沿边缘留出光滑的边框。使用{{ui:inspector.surfacePatternPart}}和{{ui:inspector.surfaceTuftButtonPart}}时，只有纽扣成为用于第二种颜色的独立部件。在竖直的墙面上，{{ui:inspector.surfaceDepth}}不超过{{ui:inspector.surfaceSpacingTufted}}约四分之一时无需支撑即可打印。在球体、蛋形或穹顶上，{{ui:surfaceTexture.even}}会让软垫直到顶部都保持大致相同的大小。

{{ui:surfaceTexture.carbon}} 在实体上铺斜纹编织的碳纤维：竖向带和横向带互相上下穿插，每条带错开一条带的位置，于是出现熟悉的斜纹。{{ui:inspector.surfaceCarbonWeave}} 可选 {{ui:surfaceTexture.carbonTwill22}}（大多数碳纤维件的均匀编织），或 {{ui:surfaceTexture.carbonTwill21}} 和 {{ui:surfaceTexture.carbonTwill31}}，后两者竖向带显得长、横向带显得短。{{ui:inspector.surfaceSpacingCarbon}} 设定竖向带的宽度；{{ui:inspector.surfaceCarbonCross}} 让横向带更宽或更窄，得到不均匀的编织（0：一样宽）。绕实体一圈时，带宽会略作取整，使编织无接缝地闭合。单根纤维对打印来说太细了：看得见的是带和它们的交叉。

{{ui:surfaceTexture.bricks}} 在实体上铺一面砖墙，接缝像砂浆一样凹下。{{ui:inspector.surfaceBrickBond}} 选择砖的砌法：大多数墙用的 {{ui:surfaceTexture.bondRunning}}、{{ui:surfaceTexture.bondStack}}，或在长砖之间夹短砖（{{ui:surfaceTexture.bondEnglish}}、{{ui:surfaceTexture.bondEnglishCross}}、{{ui:surfaceTexture.bondFlemish}}）。{{ui:inspector.surfaceSpacingBricks}} 和 {{ui:inspector.surfaceBrickHeight}} 从接缝量到接缝，并略作取整，使整块砖正好排下：绕杯子一圈、盒子侧面从棱到棱、从底到顶；{{ui:inspector.surfaceBrickJoint}} 设定接缝宽度。在 {{ui:inspector.more}} 下，{{ui:inspector.surfaceBrickVary}} 让每块砖凹得深浅略有不同，像旧墙一样。

{{ui:surfaceTexture.squares}} 和 {{ui:surfaceTexture.triangles}} 在实体上铺出大小相同的网格瓷砖，凸起或压入，侧壁陡直、切得干净；三角形排成行，尖角轮流朝上和朝下。{{ui:inspector.surfaceSpacingSquares}} 或 {{ui:inspector.surfaceSpacingTriangles}} 以及 {{ui:inspector.surfaceTileGap}} 严格保持你设定的值 – 3.2 mm 的正方形、间距 3.2 mm，各是 0.4 mm 喷嘴的八条线，打印得很干净。网格在每个面上居中；绕圆形实体时间距会略微取整，好让整数个正好绕一圈。打开 {{ui:inspector.surfaceTileFromBottom}} 后，第一排紧贴底边开始，一直延伸到第一层，由裙边（Brim）固定。若只想在两个侧面的下半部分铺瓷砖，请选中这两个面，并在上半部分放一个辅助实体，在 {{ui:inspector.surfaceMask}} 下选 {{ui:surfaceTexture.maskExclude}}（见下文）。在 {{ui:inspector.more}} 下，{{ui:inspector.surfaceProfile}} 选 {{ui:surfaceTexture.pointed}} 会做成金字塔，选 {{ui:surfaceTexture.round}} 或 {{ui:surfaceTexture.dome}} 则做成软垫。

要做棋盘（装饰或游戏棋盘），在 {{ui:surfaceTexture.squares}} 上设置 {{ui:inspector.surfaceTileChecker}}：像棋盘的深色格一样，每隔一格就浅（或低）这么多。100 % 时只有隔一格凸出；配合 {{ui:inspector.surfacePatternPart}}，这些格子会成为独立部件，棋盘就能双色打印。绕圆形实体一圈为偶数个，棋盘在背面也能接上。

使用{{ui:surfaceTexture.bricks}}并打开{{ui:inspector.surfacePatternPart}}后，{{ui:inspector.surfaceBrickLoose}}会让每块砖成为单独的实体。原实体保持不变，在砖块之间显示为灰缝。打开捆绑即可移动、着色、倒圆或删除单块砖；它们始终是精确实体，在 STEP 文件中也是。{{ui:inspector.surfaceBrickSizes}}让砖块和砖层大小不一，如同粗石块。独立砖块只铺在平面上，最多 1500 块。如果有砖块被手动更改过，编辑器会在全部重新铺设前询问。

![带窗户和独立砖块的墙：墙角取走了几块，一块向外突出，两块换了颜色。](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}}会在独立砖块上铺一层旧灰泥，灰泥在不规则处剥落，露出砖块。{{ui:inspector.surfaceBrickPlasterHole}}决定剥落处的大小，{{ui:inspector.surfaceBrickPlasterDepth}}决定灰泥高出砖块多少。灰泥是单独的零件，因此可以用另一种颜色打印。

{{ui:surfaceTexture.timber}}和{{ui:surfaceTexture.stones}}是为模型制作准备的，例如铁路模型或场景模型里的房子。{{ui:surfaceTexture.timber}}让木梁凸出墙面，梁间的灰泥较低：立柱间距为{{ui:inspector.surfaceSpacingTimber}}，每层（{{ui:inspector.surfaceTimberHeight}}）都有底梁和顶梁，中间横穿{{ui:inspector.surfaceTimberRails}}。{{ui:inspector.surfaceTimberBracing}}决定格里放多少木料：{{ui:surfaceTexture.timberBraces}}从两端向中间倾斜，{{ui:surfaceTexture.timberCross}}位于最低横档下面，{{ui:surfaceTexture.timberKnee}}在上方两角，{{ui:surfaceTexture.timberMixed}}则在两端放斜撑、中间放交叉撑和角撑，就像许多老房子那样。{{ui:inspector.surfaceTimberBeam}}和{{ui:inspector.surfaceDepthTimber}}决定梁的宽度和凸出高度，{{ui:inspector.surfaceTimberGrain}}给梁加上木纹：0 % 没有，低于 50 % 纹线更多更细，高于 50 % 是两道又宽又深的纹槽——从刨光的木料到粗糙的厚板。和砖纹一样，格宽和层高会略微取整，好让整格放得下，从底边开始向上。{{ui:surfaceTexture.stones}}砌出一面老墙：大小不一的石块排成粗略的层，灰缝较低，每块石头都略微隆起，各不相同。{{ui:inspector.surfaceStoneRound}}从棱角锋利的碎石（0 %）到圆润的卵石（100 %）；{{ui:inspector.surfaceStoneVary}}、{{ui:inspector.surfaceBrickJoint}}和{{ui:inspector.surfaceSeed}}决定石块差异多大、缝有多宽以及怎样排列。两者都只是形状、只有一种颜色，所以{{ui:inspector.surfacePatternPart}}可以把木梁或石块做成单独的部件，用第二种颜色打印。在略微弯曲的墙上使用 {{ui:surfaceTexture.allRound}} 时，砖块、木框架、石墙、方块和三角形在倾斜不超过 45° 的面上也会沿接缝干净地切出；这些面上的图案是从正前方投影的，所以砖块会略长一些。

{{ui:surfaceTexture.siding}}用木板包覆墙面，同样是为模型建筑准备的。在{{ui:inspector.surfaceSidingBoards}}下，木板可以一块压一块地横放（{{ui:surfaceTexture.sidingLevel}}），也可以并排竖放（{{ui:surfaceTexture.sidingUpright}}）；{{ui:inspector.surfaceSpacingSiding}}决定一块木板有多宽。{{ui:inspector.surfaceSidingLap}}让木板斜着互相搭接：100 % 时每块木板从墙面一直伸到完整深度，像鱼鳞板那样；0 % 时木板平放，中间只有缝，缝宽由{{ui:inspector.surfaceSidingGap}}决定。水平木板从底边开始，因此底边上是一整块木板。

{{ui:surfaceTexture.roof}}为模型建筑铺设屋面。在{{ui:inspector.surfaceRoofType}}中可选{{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} 或{{ui:surfaceTexture.roofMetal}}。瓦片从最低的边缘（檐口）开始，沿每个面的坡度逐排向上铺设，因此双坡屋顶两侧较厚的下边缘都在下方。{{ui:inspector.surfaceSpacingRoof}}是每片外露的部分；{{ui:inspector.surfaceRoofWidth}}为 0 时使用该屋面自身的宽度，{{ui:inspector.surfaceRoofGap}}是两片之间的缝。深度表示一片在下端凸出多少。金属屋顶则是凸起的咬合缝，间距为 {{ui:inspector.surfaceSpacingRoof}}；如果设置了 {{ui:inspector.surfaceRoofWidth}}，则以它为间距。接近水平的面保持光滑；围绕圆锥形塔顶会排布整数片。开启{{ui:inspector.surfaceRoofPerCourse}}后，{{ui:surfaceTexture.roofShingles}}、{{ui:surfaceTexture.roofShakes}}、{{ui:surfaceTexture.roofSlate}}和{{ui:surfaceTexture.roofBeaver}}沿这样的圆锥向上仍保持宽度：每一排有该处能容纳的片数，尖端保持光滑。椭圆锥也是如此；圆顶和向下弯曲展开的屋顶每一排的片数仍然相同。

{{ui:archPart.scale}}把{{ui:surfaceTexture.bricks}}、{{ui:surfaceTexture.siding}}、{{ui:surfaceTexture.timber}}、{{ui:surfaceTexture.stones}}和{{ui:surfaceTexture.roof}}设为 H0 (1:87) 之类的模型比例，与同一比例的门窗相配：每个尺寸都取自实物，H0 中一块砖长 2.6 毫米。一块砖连缝按 225 × 75 毫米计算。之后仍可在下方修改每个尺寸；您的修改会一直保留，直到选择另一种比例、图案或屋面。缝宽和深度不会小于 0.2 毫米，否则打印后看不见。{{ui:archPart.scaleOwn}}可取 1:10 到 1:500 之间的任意比例。

{{ui:surfaceTexture.cracks}} 图案让裂纹像金缮那样在表面蔓延，带有转折、分叉，宽度向末端逐渐变细。{{ui:inspector.surfaceCrackStart}} 决定裂纹从哪里开始：花瓶或杯子的上沿、底部、从盘子边缘向中心，或任意位置；在 {{ui:inspector.surfaceCrackStyle}} 下它们会变成闪电。选 {{ui:inspector.surfaceCrackGold}} 时，凹痕由一个单独的金色零件填满，可用第二种耗材打印；更改或移除纹理时它会一起变化。在 {{ui:inspector.more}} 下设置分叉、锯齿和崩边，换一个 {{ui:inspector.surfaceCrackSeed}} 就重新生成裂纹。

{{ui:surfaceTexture.bark}} 在原木上包一层树皮：{{ui:surfaceTexture.barkOak}}、{{ui:surfaceTexture.barkPine}}、{{ui:surfaceTexture.barkSpruce}}、{{ui:surfaceTexture.barkBirch}} 或 {{ui:surfaceTexture.barkBeech}}，各有自己的大小和深度。{{ui:surfaceTexture.wood}} 把实体变成一块木头：在 {{ui:inspector.surfaceWoodType}} 下选橡木、白蜡木、山毛榉、松木或胡桃木，在 {{ui:inspector.surfaceWoodCut}} 下选去皮原木或木板，弦切带拱形花纹，径切则是直纹。{{ui:inspector.surfaceRingWidth}} 让木纹细或粗。选 {{ui:inspector.surfaceEndRings}} 时，原木两端显示年轮，并与侧面的木纹对得上：年轮像真木头一样贯穿整个实体。在 {{ui:inspector.more}} 下添加 {{ui:inspector.surfaceWoodKnots}}，年轮会绕着它们弯曲。

用 {{ui:surfaceTexture.text}} 图案可以像压贴标签一样把文字贴到实体上：表面在该位置周围展开，所以字母在花瓶的鼓肚上、在斜壁上或跨过盒子的棱边时都保持大小。{{ui:inspector.surfaceTextAround}}（0° 是正面，90° 是右侧）和沿轴的 {{ui:inspector.surfaceTextHeight}} 决定位置；轴设在 X 或 Y 时，0° 是顶部，这样文字就落在平板上。{{ui:inspector.surfaceDirection}} 让文字刻入或凸起。遇到真正的尖角时，它会像贴纸一样撕开；状态消息会提示。{{ui:prop.textVertical}} 在这里同样让字母从上到下排列。选中了面时，文字总是落在这些面上，即使 {{ui:inspector.surfaceTextAround}} 和 {{ui:inspector.surfaceTextHeight}} 指向别处。

要让实体的一部分保持光滑，或只给一部分加纹理，请用辅助实体：把盒子、圆柱或球放到相应位置，选中它，在 {{ui:inspector.surfaceMask}} 下选 {{ui:surfaceTexture.maskExclude}} 或 {{ui:surfaceTexture.maskOnly}}。它会变成透明，在另一个实体生成纹理时起作用，隐藏时也一样。打印前请隐藏或删除它。其他实体也可以作为遮罩，但导入的模型、捆绑、自带纹理的实体以及超过 20000 个三角形的实体不行。管子或圆环也可以：它的孔不属于遮罩，因此套在空心圆柱上的管子只给外壁加纹理，内壁和壁厚保持不变。

结果是一个网格，就像导入的模型一样，并保留生成它时所用的实体。之后再选中它（保存后也可以），卡片会显示生成时的设置：修改后单击 {{ui:inspector.surfaceChange}}，纹理会在该实体上重新生成，位置和大小与纹理实体现在的一致。{{ui:inspector.surfaceRemove}} 恢复光滑的实体。更改纹理时遮罩实体会再次起作用：如果以后可能还要改，请隐藏而不是删除它们。撤销同样可以撤回其中每一步。点击 {{ui:inspector.surfaceChange}} 之后，卡片会停留在你正在处理的图案组上；滚动设置时，按钮始终显示在面板底部。白色实体上的图案不容易看清：{{ui:inspector.surfaceLook}} 会以素灰色显示实体。这只改变视图，实体、颜色和导出都保持不变。
带纹理的实体保留其下方实体的倾斜和收窄：{{ui:inspector.slope}} 和 {{ui:inspector.narrow}} 卡片以灰色显示它们。要修改，请点击 {{ui:inspector.surfaceRemove}}，修改后再重新添加纹理。

要用两种颜色打印，请打开 {{ui:inspector.surfacePatternPart}}，适用于任何图案：图案会成为独立零件，{{ui:inspector.surfacePatternColor}} 决定它的颜色——第一次是与实体形成对比的颜色，下一次是你上次选的颜色。凸出实体时，零件就是凸出的部分，实体保持原样；凹入实体时，实体被刻入图案，零件把凹槽一直填到表面，就像裂纹里的金色填充。两者一起放在捆绑中：它们一起移动，各自保留颜色，3MF 文件中它们是交给切片软件的两个零件。像往常一样修改或取下纹理；图案零件会随之一起变化。有多个图案组时，它们必须朝同一方向，凸出或凹入实体；两侧居中的图案仍与实体为一体。

## 多色上色

为了多色打印，{{ui:paint.title}} 直接在设计中给实体的部分表面上色：一个面、一圈圆柱壁、孔的内壁、一个圆斑，或者你圈出的一块区域。它和切片软件里的上色工具类似，但颜色随设计一起保存。选择一个实体，在 {{ui:editor.section.surface}} 组中点击 {{ui:paint.title}}（在 {{ui:inspector.surfaceTexture}} 旁边）。面板会列出设计中用到的颜色，{{ui:paint.customColor}} 可以调出自己的颜色。下方的 {{ui:paint.basicColors}} 中是形状颜色卡片上的颜色。然后在视图中用六种工具之一上色：

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}：点击一下，把面一直填充到它的锐利边缘，就像画图软件里的油漆桶：长方体的顶面、圆柱的侧壁、凹槽的底面或孔的内壁，各点一下即可。{{ui:paint.angle}} 决定边缘要多锐利才会让填充停下；设为 90° 时会越过长方体的棱边。点击之前，会填充的区域会在指针下亮起；按住 [[Ctrl]] 滚动鼠标滚轮，可以边看边调大或调小角度。按住按键拖动，会填充经过的每一个区域，也可以从一个选中的实体拖到另一个：先设好角度，再划过一整排面。松开之前这些区域一直亮着；它们合起来只算一步撤销，松开前按 [[Esc]] 则什么也不画。
- {{ui:paint.mode.circle}}：点击一下，在表面上放一个设定 {{ui:paint.diameter}} 的圆斑，圆心就在点击处，曲面上也可以。它会在实体的锐利边缘停下，也不会透到壁的背面。
- {{ui:paint.mode.brush}}：在实体上按住鼠标键或笔，画出一条宽 {{ui:paint.diameter}} 的线。线条沿表面越过曲面和边缘，绝不会透到墙的背面。使用笔或数位板时，{{ui:paint.pressure}} 让轻触画得更细，最细为直径的五分之一：适合画眼睛、牙齿和细线。按住 [[Ctrl]] 滚动鼠标滚轮，或按 [ 和 ] 键，可放大或缩小画笔和圆圈；实体上的半透明球体显示涂抹范围。开启 {{ui:paint.ball}} 后，圆形和画笔会像切片软件的球体一样，涂满球内的一切，也包括边缘周围和凹处。
- {{ui:paint.mode.height}}：点击即在该高度绕整个实体画一条高 {{ui:paint.band}} 的水平带，像头带一样；半透明的环显示它经过的位置。指针旁的数字显示它从哪里到哪里，从实体最低点算起。要精确定位，请在{{ui:paint.bandFrom}}中输入其下边缘的高度，然后点击{{ui:paint.bandPaint}}。
- {{ui:paint.mode.lasso}}：按住鼠标键圈出一块区域。区域内看得见的部分会被上色，实体背后的背面不会。
- {{ui:paint.mode.magnet}}：大致沿边缘点击，线会自动找到边缘：表面转折处、实体相对背后的轮廓，或已有颜色的边界。点击第一个点、双击或按 [[Enter]] 闭合；[[Backspace]] 撤回最后一个点，[[Esc]] 放弃这条线。内部可见的部分会被上色，与套索相同：要填满用画笔勾过边的眼睛，沿它的边缘点一圈即可。它也能感知雕刻表面的柔和起伏，例如眼窝的边缘。{{ui:paint.smooth}} 会在应用前把线条抹平，套索也一样；角保持不变。

![用其中三种工具上色的长方体：顶面填充为黄色，正面一个白色圆，侧面一个用套索圈出的绿色星形；旁边是上色面板。](shot:paint)

可以一次给多个实体上色，例如一面积木墙：全部选中，然后打开{{ui:paint.title}}。这时{{ui:paint.mode.lasso}}、{{ui:paint.mode.magnet}}、{{ui:paint.mode.brush}}和{{ui:paint.mode.height}}会给它们碰到的每个选中实体上色，{{ui:paint.mode.fill}}和{{ui:paint.mode.circle}}只给点击的实体上色。每个实体仍然是独立的，跨越全部实体的一笔在撤销时也只算一步。在多个实体上画套索时，被其他实体遮住的部分不会上色：站在后面的实体，以及两块积木相接触的面。

{{ui:paint.eraser}} 用同样的工具把颜色去掉，{{ui:paint.clear}} 一次去掉全部颜色。每一笔都是单独的一步，所以 [[Ctrl]]+[[Z]] 会撤销最后一笔。两笔之间仍然可以像平时一样用鼠标右键旋转视图；{{ui:paint.done}} 或 [[Esc]] 关闭面板。{{ui:paint.gaps}} 用于收尾：小于 {{ui:paint.gapArea}} 的单色区域会变成周围的颜色，零散斑点消失，打印机换色更少。

{{ui:paint.pick}} 可以从视图中任意实体上取一种颜色：点击显示该颜色的地方，就能接着用它上色。{{ui:paint.replace}} 会把一种颜色换成另一种，凡是正在上色的实体上看得到它的地方都会换掉，实体本身的颜色也可以：先选择要去掉的颜色，再点击下方的按钮。撤销时这只算一步。

{{ui:paint.mode.smooth}} 用来整理颜色之间的边界。沿着网格三角形走的颜色（例如在切片软件里上过色的 3MF），以及手抖着画出的线，边界都会呈锯齿和波浪状。这个工具把它们变成平滑的线；实体的表面完全不变。在边界上涂抹，就会把那里的边界变平滑，或者点击 {{ui:paint.smoothAll}} 一次处理所有边界；在此之前，视图中的线条会显示边界将会经过的位置。{{ui:paint.smoothStrength}} 决定多长以内的锯齿或波浪会被去掉；更长的形状会保留。{{ui:paint.smoothAngle}} 保住本该尖锐的地方：边界上转折达到或超过此角度的角仍然是角，就像正方形或星形上的角；沿着实体上同样锐利的边缘走的边界，会留在这条边缘上。小斑点或细线保持原来的大小，三种颜色相交的地方仍然相交，中间不留缝隙。每次平滑在撤销时算一步。在非常大的网格上，一次只能增加一定数量的三角形；到达上限时状态栏会说明，再平滑一次即可继续。

{{ui:paint.mirror}} 让每一笔同时画到实体的另一侧：{{ui:paint.mirror.x}}、{{ui:paint.mirror.y}} 或 {{ui:paint.mirror.z}}，可以只开一个，也可以同时开几个。两只眼睛、两只耳朵或四只爪子，一次就能画好。穿过实体中间的半透明平面显示镜子的位置，第二个球体显示画笔在另一侧上色的位置。镜子属于实体，随它一起转动。在两侧不一样的实体上，填充、圆或画笔画的线会落在朝向镜像方向的最近表面上；另一侧碰得到的范围内没有这样的表面时，那里不会上色。套索会给从另一侧看去、镜像后的轮廓内看得见的部分上色，高度带则画在镜像后的高度上。一笔和它的镜像在撤销时算一步。橡皮擦和 {{ui:paint.mode.smooth}} 的画笔同样会被镜像。

圆和套索的边缘会切进实体的网格：长方体面上的圆是圆的，而不是几个三角形，实体也保持封闭。颜色属于实体：它随实体移动和旋转，调整尺寸时随之拉伸；修改后找不到位置的笔画会被跳过。导出 3MF 时颜色会写成已上色的面，OrcaSlicer、Bambu Studio 和 PrusaSlicer 会用各自的耗材打印（见[文件和保存](chapter:files-and-saving)）；OBJ 也保留颜色，STL 仍是单色。反过来，在这些切片软件中涂过色的 3MF 会把涂色的面作为实体上的颜色带进来，你可以像自己涂的一样修改它。

切成一个实体的分组（例如带孔的长方体）按一个实体上色：请在切出孔之后再上色，打开分组修改后颜色仍会保留。束中的部件要逐个上色。已上色的实体与其他实体分组或切出孔之后，颜色仍会保留：分组时 {{ui:inspector.multicolor}} 开关默认打开。关闭 {{ui:inspector.multicolor}} 后，分组以一种颜色显示。打开 {{ui:inspector.multicolor}} 的分组在你把边做成圆角或倒角、壁向内抽壳、删除面、简化或分割之后，仍保留各自的颜色；使用 {{ui:editor.tool.offset}}、{{ui:inspector.surfaceTexture}} 或壁向外抽壳之后颜色可能消失，这时状态栏会说明。不封闭的导入网格会按它自己的三角形上色。

## 花瓶

{{ui:shape.vase}}是用于花瓶、花盆和灯罩的独立形体。它的尺寸在{{ui:inspector.properties}}下，造型在{{ui:inspector.vaseForm}}卡片上，图案在{{ui:inspector.vasePattern}}卡片上；所有设置随时都能更改，保存后也可以：

![花瓶及其设置：先是直径和高度，下方各自的卡片上是造型和图案。](shot:vase)

- {{ui:prop.vaseProfile}}：瓶形、鼓肚、带颈的碗、桶形、圆柱或漏斗。高度和最大直径是该形状自己的尺寸：拖动手柄，或输入 {{ui:prop.vaseDiameter}} 和 {{ui:prop.height}}。
- {{ui:prop.vaseSection}}：圆、圆角多边形或波浪（柔和、尖形、拱形或鳍形）。{{ui:prop.vaseTwist}} 让截面沿高度旋转，{{ui:prop.vaseSway}} 让它来回摆动。
- {{ui:prop.vaseVaseMode}}：打开时，花瓶是供切片软件花瓶模式（也叫螺旋化）使用的实心体：切片软件以螺旋方式只打印一层壁，省去顶面和填充。{{ui:prop.vasePrintView}}按打印出来的样子显示它，即顶部开口的薄壁容器；关闭后显示实心体。关闭{{ui:prop.vaseVaseMode}}时，花瓶有真正的瓶壁和瓶底，按普通方式打印。{{ui:prop.vaseBottom}}为 0 mm 时，空心花瓶没有底：两端开口的管子，可做喇叭口、吹嘴和管道。{{ui:prop.vaseRimEdge}}和{{ui:prop.vaseBaseEdge}}可将上沿和底部的外边缘倒圆或倒角，各有自己的{{ui:lid.topEdgeSize}}。空心花瓶的上沿内外两侧都会成形，每侧最多取壁厚的一半，这样就是完全圆润的瓶口；壁上的图案和表面纹理保持不变。

{{ui:prop.vaseSection2}} 让截面沿高度过渡到第二种截面，例如从底部的圆过渡到顶部的六边形。

新花瓶是光滑的。{{ui:inspector.vasePattern}}卡片把每种图案显示为带图片的图块，图片按花瓶实际得到的样子计算。除了凹槽、条纹、Voronoi 缝和刻面，还有凸起的浮雕，例如{{ui:vase.effectPetals}}、{{ui:vase.effectTulipLeaves}}、{{ui:vase.effectScales}}或{{ui:vase.effectHexagons}}，由公式计算的图案，例如{{ui:vase.effectBricks}}、{{ui:vase.effectKnit}}或{{ui:vase.effectHammered}}，以及带有一排专属叶形的{{ui:vase.effectLeaves}}；选择{{ui:vase.leafOwn}}可以自己画半片叶子。{{ui:vase.effectPicture}}把你自己的图片或输入的{{ui:prop.vasePatternText}}作为浮雕放到花瓶上：亮处凸起，暗处更深，可以铺满、绕瓶一圈成带，或只放一次。浮雕贴合花瓶本身的造型，其间的底面下沉{{ui:prop.vaseReliefDepth}}，因此没有任何部分超出轮廓；{{ui:prop.vasePatternCount}}表示图案绕瓶几次，{{ui:prop.vaseZoneFrom}}和{{ui:prop.vaseZoneTo}}表示从哪里开始、到哪里结束。花瓶变窄的地方，图案随之变小；{{ui:prop.vaseLeafFixed}}让它保持同样大小，改为在瓶颈处少排几个。{{ui:inspector.more}}下有更细的设置和{{ui:prop.vasePrintFriendly}}，它一开始就是打开的：浮雕的每条下边缘最多以 45° 上升，花瓶无需支撑即可打印。如果图案伸到放盖子的瓶颈里，卡片会提议让瓶颈保持光滑。拖动滑块时，视图先粗略显示花瓶，松开后再完整生成。

花瓶设置上方的 {{ui:inspector.vaseDraw}} 会在工作区上方打开一个独立的大窗口：在里面按真实毫米亲手绘制花瓶。拖动标题栏可移动窗口，拖动角可放大；视图中的花瓶会跟随每一次更改。{{ui:vaseDraw.tabProfile}} 从侧面显示花瓶：拖动各点，最上面的点决定高度，最宽的点决定直径；{{ui:vaseDraw.handle}} 给点一个角度，{{ui:vaseDraw.corner}} 让它成为折角。{{ui:vaseDraw.tabSection}} 从上方显示截面，{{ui:prop.vaseDrawSymmetry}} 会镜像或重复你画的内容。设置中的圆形或多边形在这里直接带有可拖动的点，绘图旁边的 {{ui:vaseDraw.groupShapes}} 提供星形、齿轮、心形等作为起点，它们的点同样可以拖动。{{ui:vaseDraw.tabTwist}} 把旋转画成一条沿高度的曲线。绘图软件的 SVG 文件可以成为截面或瓶身形状，样品花瓶的网格（STL、3MF、OBJ）可以成为瓶身形状。可以把花瓶照片放在绘图后面描摹，或用 {{ui:vaseDraw.takeOutline}} 提取它的轮廓。{{ui:vaseDraw.trace}} 用设置做同样的事：{{ui:vaseDraw.traceThreshold}} 决定实体要多明显地与背景区分，{{ui:vaseDraw.tracePoints}}（3 到 40）和 {{ui:vaseDraw.traceCorners}}；新的瓶身形状先以红色显示在照片上，按 {{ui:vaseDraw.traceApply}} 后成为花瓶的形状。花瓶放在杂乱背景前（书架、房间）时，搜索找不到它；这时用 **{{ui:vaseDraw.traceLasso}}** 抓住它：围绕花瓶大致点击，两次点击之间线条会自动沿边缘走，点击第一个点、双击或按 [[Enter]] 闭合。瓶身形状随后来自套索；{{ui:vaseDraw.traceLassoOff}} 让搜索重新查找。鼠标拖动一次就是一步撤销；拖动时，视图会粗略显示花瓶。瓶身形状画在轴线左侧，与要旋转的草图一样；右侧是它的镜像。画完后，点击底部的**{{ui:inspector.vaseDrawDone}}**关闭窗口：画的内容已经在花瓶上了。

![绘制花瓶的窗口：毫米方格上带有点的轮廓，旁边是所选点的输入框。](shot:vase-drawing)

线条的编辑方式与草图相同。按住 [[Alt]]（Mac 上为 [[Option]]）拖动线条的任意位置即可将其弯曲，各点保持不动。按住 [[Alt]] 单击点，可在{{ui:vaseDraw.corner}}和{{ui:vaseDraw.round}}之间切换；按住 [[Alt]] 抓取手柄会将其拆分，只移动那一侧。双击线条可添加一个点。打开{{ui:sketch.refine}}后，单击线条添加点，单击点将其移除，可以连续操作，直到按下 [[Esc]]。视图按钮与草图中一样位于左上角，右下角的{{ui:inspector.snapGrid}}设定点所吸附的步长。在{{ui:vaseDraw.groupPhoto}}中，可用滑块设定照片中物体的实际高度和宽度。

{{ui:inspector.vaseForm}}卡片顶部的{{ui:vase.purpose}}说明这个形体的用途：{{ui:shape.vase}}或{{ui:vase.purposePot}}（形状库里也有花盆自己的图块）。花盆有自己的造型（{{ui:vase.profilePotClassic}}、{{ui:vase.profilePotTub}}、{{ui:vase.profilePotBowl}}）、真正的盆壁、排水孔和托盘，还有一张{{ui:vase.purposePot}}卡片，放着与它相关的一切。用{{ui:prop.vaseDrainHoles}}可以打开或关闭这些孔；它下面的各行设定孔的数量和宽度。{{ui:prop.vaseDrainCenter}}在中间开一个单独设定大小的孔；{{ui:prop.vaseDrainAround}}排在可调的{{ui:prop.vaseDrainRing}}上（为 0 时按底部大小选择），从{{ui:prop.vaseDrainStartAngle}}开始。放不下的孔会被省去，检查会说明原因。原因也会直接显示在孔的设置项下方。{{ui:prop.vaseSaucer}}提供花盆所站的托盘，可选{{ui:vase.saucerFormPlate}}或{{ui:vase.saucerFormHug}}，水平的，或带{{ui:prop.vaseSaucerRise}}，环抱半个花盆；{{ui:vase.saucerDocked}}是齐平装在花盆下方、向下延续其轮廓的碗，用销钉或磁铁固定。{{ui:prop.vaseInnerPot}}添加一个底部有孔、浇水时可取出的内盆；即使花盆有鳍片或拱形，它也与内壁保持距离。{{ui:prop.vaseWallMount}}给花盆一个带导轨的平背，并生成一个拧在墙上的支架；花盆从上方插入，挡住螺丝。{{ui:vase.partsAssemble}}把托盘、内盆、盖子或支架组装在花盆周围，查看是否合适，并互相检查：卡片会列出每一对相互穿插的零件，或显示{{ui:vase.assemblyFits}}{{ui:inspector.vasePartsMake}}会把它们重新摆开以便打印。

{{ui:vase.purpose}}下的第三个选项是{{ui:prop.vaseLamp}}（形状库里也有它自己的图块）。它有无需支撑即可打印的灯罩造型（{{ui:vase.profileShadeCone}}、{{ui:vase.profileShadeBell}}、{{ui:vase.profileShadeDome}}、{{ui:vase.profileShadeLantern}}、{{ui:vase.profileShadeDrum}}）、薄壁和灯座支架：设置{{ui:prop.vaseLampSpokes}}后，灯座周围的板变成由辐条撑起的圆环，让光线和热空气通过。{{ui:vase.lampOnBase}}把无底的灯罩放在一个单独的底座上，底座里装 LED 圆片或螺口灯座（{{ui:prop.vaseLampBaseShape}}、{{ui:prop.vaseLampBaseHeight}}、{{ui:prop.vaseLampBaseRibs}}）；电线从底脚后面引出。{{ui:vase.lampWall}}做成壁灯：灯罩的前半部分带平背，另有一块带螺丝孔的背板作为单独零件。{{ui:prop.vaseLampBulb}}把常见灯泡（或你自己的尺寸）放进灯罩比对：打印检查会说明它能否放下以及离罩壁有多近。在切片软件的花瓶模式下，灯罩立在底座上或 LED 灯饼上方，打印时不带底层。

{{ui:vase.profileShadeEnds}}让灯罩中间保持笔直，只收窄两端。{{ui:prop.vaseEndTop}}和{{ui:prop.vaseEndBottom}}设定离各端多远开始收窄，{{ui:prop.vaseEndTopWidth}}和{{ui:prop.vaseEndBottomWidth}}设定端部有多窄，{{ui:prop.vaseEndForm}}决定壁是向内弯曲还是倾斜。顶部和底部以灯罩在视图中的摆放为准。端部在很短的高度内收得越多，悬垂就越大；打印检查会提示何时需要支撑。

{{ui:shade.card}} 卡片把照片做进灯罩的壁里：壁随照片变薄变厚，开灯后照片就会显现。圆锥、钟形、穹顶和鼓形的灯罩都可以，有棱角的灯罩也可以。只需点击 {{ui:shade.start}}。{{ui:shade.addPhoto}} 最多可放入八张不同的照片；{{ui:shade.count}} 多于照片时，照片会轮流出现。选择 {{ui:shade.layout.frames}} 时，图片大小相同，四周是平整的壁面，{{ui:shade.fit}} 会把图片放大到灯罩允许的最大尺寸。选择 {{ui:shade.layout.around}} 时，照片共同占满整个灯罩，彼此之间隔着平整的条带。图片沿壁面测量，所以无论灯罩多么倾斜，人脸都不会被压扁。浮雕在内侧，因此灯罩在开灯之前看起来是光滑的；在 {{ui:lithophane.relief}} 中可以把它改到外侧。灯罩的图案到照片处为止。悬挂式灯罩是倒过来打印的，所以照片在视图中是倒着的。带照片的灯罩不要用花瓶模式打印，因为它的壁并非处处一样厚。

{{ui:inspector.vaseFloor}} 卡片收纳实体在形状之外还需要的东西。空心花瓶上：带朝向排水孔坡度的排水孔、空心底脚、镂空的壁（{{ui:prop.vaseCutout}}：Voronoi、蜂窝、菱形或圆形，适合灯笼和篮子），以及 {{ui:prop.vaseLamp}}：吊挂、装在灯座上、罩在 LED 灯片上、放在自带底座上或装在墙上。实心花瓶上，{{ui:prop.vaseReinforce}} 会切出细缝，切片软件在花瓶模式下借此一次打印出内部加强筋或双层壁。橡胶脚垫的凹槽两种都可用。{{ui:prop.vaseRubberFootRing}}和{{ui:prop.vaseRubberFootStartAngle}}决定凹槽的位置，与排水孔的孔圆相同；为 0 时每个凹槽靠近边缘。会落在凹槽上的排水孔将被省略，检查会说明。{{ui:prop.vaseWatertight}} 把空心花瓶的壁和底加厚到至少 1.6 mm。

在 {{ui:inspector.vaseParts}} 卡片上为花瓶添加配件。{{ui:prop.vaseLegs}} 可以一体成型（成为花瓶的一部分），也可以做成插接式，在底部留插孔；支架从下面托住花瓶。{{ui:prop.vaseSaucer}} 接住水，或藏在底脚里。空心花瓶可以放 {{ui:prop.vaseInsert}}：植物内插件、带储水层的自动浇水内插件、花茎或试管架。{{ui:prop.vaseLid}} 可以盖在瓶口上、卡进凹槽，或拧在壁内的螺纹上。选择 {{ui:vase.lidTeapot}} 时，花瓶本身的顶部就成为盖子，像茶壶那样：{{ui:prop.vaseLidHeight}}（或从底部算起的 {{ui:prop.vaseLidJoint}}）决定多少，图案和扭转会延续过接缝，一圈唇边把它固定在开口里，{{ui:prop.vaseLidKnob}} 会加上一个粘进顶部孔里的把手。{{ui:inspector.vasePartsMake}} 把这些零件作为独立对象摆在花瓶旁边，可直接打印，倒过来打印更好的会倒放。花瓶上已经有插孔、凹槽或螺纹。开启 {{ui:prop.vaseVaseMode}} 时则没有：插接式的腿以及卡扣盖、螺纹盖和茶壶盖都需要空心花瓶。更改设置后请重新摆放：之前的零件会被替换。如果某个零件不适合这个花瓶，编辑器会提示，例如内插件穿不过窄瓶颈时。腿至少三条；有腿时没有橡胶脚垫凹槽，底部的孔是插接支腿的插孔——在{{ui:prop.vaseLegs}}中选{{ui:vase.legsNone}}即可去掉。

{{ui:inspector.vasePrint}} 卡片告诉你打印这个花瓶需要什么：以所选 {{ui:prop.vaseMaterial}} 计的重量和耗材长度；实心花瓶按切片软件的花瓶模式计算，即沿壁的一条线。下方是打印提示：超过 45° 的悬垂及其位置、太薄的壁、盖子、灯具或支脚需要什么，以及加强筋和双层壁的切片设置。顶部的一行彩色文字概括结果：{{ui:vase.verdictFine}}、{{ui:vase.verdictSupports}}或{{ui:vase.verdictNotes}}。对于浮雕，提示还会指出悬垂的下边缘和过细而难以打印的图案部分。

{{ui:prop.vaseQuality}} 决定花瓶划分三角形的精细程度：越细看起来越平滑，但大花瓶会让编辑器变慢。

光滑的圆形花瓶是精确实体，就像旋转的草图：{{ui:prop.vaseSection}}为圆形、没有图案、瓶口和底边都是直边，而且没有任何切口（没有排水孔、镂空壁、盖子、灯、脚、空心底脚、脚垫凹槽或挂墙导轨）。这时它可以使用{{ui:editor.tool.chamfer}}、{{ui:editor.tool.fillet}}和{{ui:editor.tool.deleteFace}}，STEP 导出也会写出它真正的曲面壁。其他花瓶仍是三角网格。

## Patties：图案板

{{ui:shape.patties}} 是一块带图案的平板：上釉或上色用的镂空模板、印章、在陶泥上滚压纹理的垫子、隔热垫、通风格栅。它在库的 {{ui:library.section.decorative}} 中。这块板每次都由它的设置生成，所以一切随时都能更改，保存后也可以：

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}：{{ui:patties.pattern.warp}}、{{ui:patties.pattern.dots}}、{{ui:patties.pattern.petals}}、{{ui:patties.pattern.scales}}、{{ui:patties.pattern.waves}}、{{ui:patties.pattern.cells}}、{{ui:patties.pattern.bricks}}、{{ui:patties.pattern.triangles}}、{{ui:patties.pattern.diamonds}}、{{ui:patties.pattern.weave}}、{{ui:patties.pattern.herringbone}}、{{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}}在{{ui:patties.group.patterns}}下，其形状彼此嵌合；{{ui:patties.group.figures}}下有心形、水滴、月亮、十字、叶子、爪印、六边形或星形，每个都是独立的图形。选择图案会给它一个合适的起点；下面的各行随后只显示这种图案用到的设置。字段下方的一行说明板上有多少个图形，以及它们占板面的多少。
- {{ui:prop.pattiesMode}}：图形贯穿底板、立在底板上、压入底板，或者只有图形、没有底板。只有图形时，把它设为孔并与某个实体分组，就能在该实体上切出图案。
- {{ui:prop.pattiesGap}}：两个图形之间板面的最小宽度，单位为毫米。两个图形之间的连筋都不会更细，所以镂空模板保持一整块，连筋也能打印出来。花朵的花瓣之间，连筋只有一半宽，但至少 0.4 mm，也就是常见喷嘴的一条线宽。选择 {{ui:patties.mode.raised}} 时，连筋只是图形之间的凹槽，不会被打印，因此最小可到 0.2 mm，步长 0.05 mm：适合铁路模型砖块之间的细灰缝。{{ui:prop.pattiesFrame}} 是图案四周的实心边缘。
- {{ui:prop.pattiesBulge}}：大于 0 时，图形在某一点最大，离它越远越小；小于 0 时相反。两行焦点设置用来移动这个点；成环排列时只有一行，即 {{ui:prop.pattiesFocusRing}}。
- {{ui:prop.pattiesLayout}}：{{ui:patties.layout.straight}} 或 {{ui:patties.layout.polar}}。成环排列时，每个图形保持自己的形状并随所在的环变大，连筋在边缘和在中心一样宽。
- {{ui:patties.pattern.pegboard}}：{{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}：{{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}、{{ui:prop.pattiesShakeTurn}}、{{ui:prop.pattiesShakeSize}}：{{ui:patties.shakeHint}}换一个{{ui:prop.pattiesSeed}}就会重新打乱；洞洞板保持其尺寸，以便挂钩能装上。
- {{ui:prop.pattiesChamfer}}：{{ui:patties.chamferHint}}

选择 {{ui:patties.group.figures}} 时，会重复同一个图形：心形、水滴、月牙、十字、叶子、爪印、六边形或星形，也可以用自己的图形。{{ui:inspector.pattiesMotifLoad}} 从图纸（SVG）或图片（PNG、JPG）中取出图形，并描出它的轮廓。图形内部的孔会被填实，这样镂空模板上不会有东西掉落。 自定义图形决定各行排得多紧。若图形两侧是尖的，比如平边朝下放的六边形，它会稍微变小，让各行像蜂巢一样互相嵌合；横向图形数量减少时，它又会变大。 {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:prop.pattiesOutline}}下的{{ui:patties.outline.polygon}}和{{ui:patties.outline.star}}让板带有角：六边形、三角形、星形。{{ui:prop.pattiesCorners}}或{{ui:prop.pattiesPoints}}决定有多少个，从 3 到 12。板开始时各边相等；把它拉到别的尺寸，它就被拉伸。

{{ui:prop.pattiesOutline}} 下的 {{ui:patties.outline.fan}} 可以为杯子或花盆制作镂空模板。量出器皿上口和底部的直径以及侧面的长度并填入：这块板就成为展开成平面的器皿侧面。打印成 0.6 到 1 mm 厚，它能绕在器皿上，图案的各行水平环绕一周。{{ui:prop.pattiesSeamless}} 在两端各只留半条连筋，于是图案在两端相接处连续下去。

设置下方的 {{ui:inspector.pattiesSvg}} 会把板的边缘和每个图形保存为以毫米为单位的图纸，用于激光切割机或刻字机。

图案板是精确实体：支持倒圆、倒角和开孔，并可随 STEP 导出。非常大的图案会保持为网格，仍可分组、切割并导出为 STL 或 3MF。

## 相框

{{ui:shape.pictureFrame}} 是用来装照片或印刷画的框，背面有裁口，用来放玻璃、图片、卡纸和背板。它在库的 {{ui:library.section.decorative}} 中。它背面朝下平躺，正面朝上，这样打印不需要支撑。相框每次都由它的设置生成，所以一切随时都能更改：

![按打印方式背面朝下、正面朝上平放的相框。](shot:picture-frame)

- {{ui:pictureFrame.pictures}}：{{ui:pictureFrame.pictures.single}}、{{ui:pictureFrame.pictures.joined}}或{{ui:pictureFrame.pictures.hinge}}，用于两张同样尺寸的照片。并排时两张照片共用中间一根边条，整个相框作为一体挂在墙上。带铰链时是两个相框，像打开的书一样立在架子上：{{ui:inspector.separateParts}}把它们分开，这样每个都能单独背面朝下打印。然后在每个铰链里穿入一段 1.75 mm 耗材丝作为销轴，长度写在设置下方的提示里。铰链需要一条直边，因此椭圆形会改用共用边条。如果带有旋转卡扣，分开后把每个相框和它的卡扣一起选中，再使用{{ui:editor.tool.bundle}}([[Ctrl]]+[[B]])，它们就会一起移动。打开{{ui:pictureFrame.hingeFlat}}后，两个相框像书一样正面相对、平整合拢，铰链不会受力；为此它在正面稍微凸出。关闭后没有凸出的部分，但相框只能合拢到大约一半。
- {{ui:pictureFrame.format}}：常见尺寸，如 13 × 18 cm 或 A4，或者选 {{ui:pictureFrame.formatOwn}}，再填 {{ui:pictureFrame.artWidth}} 和 {{ui:pictureFrame.artHeight}}。{{ui:pictureFrame.overlap}} 是相框正面压住图片边缘的宽度。{{ui:pictureFrame.swap}} 可把竖向图片变成横向，或反过来；挂孔始终在上方，因此横向图片的挂孔在长边上。最上方的{{ui:prop.length}}、{{ui:prop.width}}和{{ui:prop.height}}是整个相框的外部尺寸。修改它们只会拉伸做好的相框，连同边条和挂孔一起变形；{{ui:pictureFrame.artWidth}}和{{ui:pictureFrame.artHeight}}会重新生成相框。
- {{ui:pictureFrame.glass}}、{{ui:pictureFrame.artThickness}} 和 {{ui:pictureFrame.backerThickness}} 决定裁口有多深。打开 {{ui:pictureFrame.mat}} 后，照片前面会放一张卡纸；{{ui:pictureFrame.matBorder}} 是卡纸在照片四周露出的宽度，相框也随之变大同样的尺寸。
- {{ui:pictureFrame.outline}}：{{ui:pictureFrame.outline.rect}}、{{ui:pictureFrame.outline.rounded}}（配合 {{ui:pictureFrame.cornerRadius}}）、{{ui:pictureFrame.outline.arch}} 或 {{ui:pictureFrame.outline.oval}}。
- {{ui:pictureFrame.profile}}：{{ui:pictureFrame.profile.flat}}、{{ui:pictureFrame.profile.bevel}}、{{ui:pictureFrame.profile.rising}}、{{ui:pictureFrame.profile.cove}}、{{ui:pictureFrame.profile.bead}}、{{ui:pictureFrame.profile.ogee}}、{{ui:pictureFrame.profile.steps}}、{{ui:pictureFrame.profile.astragal}} 或 {{ui:pictureFrame.profile.channel}}。{{ui:pictureFrame.profileWidth}} 和 {{ui:pictureFrame.profileHeight}} 是框条的尺寸，{{ui:pictureFrame.relief}} 是其形状的深度，{{ui:pictureFrame.edgeBreak}} 让两条可见的棱边不再锋利。
- {{ui:pictureFrame.edge}}：{{ui:pictureFrame.edge.plain}}、{{ui:pictureFrame.edge.waves}}、{{ui:pictureFrame.edge.scallops}}、{{ui:pictureFrame.edge.pearls}} 或 {{ui:pictureFrame.edge.zigzag}}，并可设置 {{ui:pictureFrame.edgeAmplitude}} 和 {{ui:pictureFrame.edgePitch}}。花边的间距会自动调整，使它绕相框一圈均匀闭合。
- {{ui:pictureFrame.hangers}}：选 {{ui:pictureFrame.hangers.center}} 或 {{ui:pictureFrame.hangers.two}}，会在上边框背面开钥匙孔形槽。在墙上钉一颗钉头不超过 8 mm 的钉子或螺丝，把钉头穿过圆孔，再让相框向下滑。槽口朝向打印平台，所以相框仍然无需支撑即可打印。
- {{ui:pictureFrame.turnButtons}}：选 {{ui:pictureFrame.turnButtons.one}} 或 {{ui:pictureFrame.turnButtons.two}}，背面会有固定背板的小旋转扣，背板不必再粘。旋转扣与边框在原位一起打印，各自躺在止口旁的凹槽里。放入玻璃、照片和背板后，把每个旋转扣转四分之一圈，让它压在背板上；要取出照片时再转回去。

设置下方的一行说明玻璃、卡纸和背板最大能有多大、图片能露出多少，以及裁口有多深。如果裁口需要的空间比框条多，框条会做得更高或更宽，这一行也会说明。

比打印平台大的相框：相框设置下方的 {{ui:pictureFrame.split}} 会以 {{ui:split.modeFit}} 打开 {{ui:editor.tool.split}}，把相框切成能放上平台、用连接件拼接的块。按钮上方的一行会说明相框能否整块放下，或会被切成几块。外缘平滑的相框是精确实体：支持倒圆、倒角和开孔，并可随 STEP 导出。带花纹外缘的相框会保持为网格，仍可分组、切割并导出为 STL 或 3MF。

顶边中间只有一个挂孔时，只要打印平台还有余地，切口会稍微移到锁孔槽旁边，这样两块都能得到连接件，锁孔槽也保持完整。

## 透光浮雕

{{ui:shape.lithophane}} 把照片变成一块薄板，板的厚度随画面的明暗变化：对着光看，照片就会显现。它在库的 {{ui:library.section.decorative}} 中。它按打印时的方向竖直立着，在你选择自己的照片之前，显示的是一张示例图片。

- **{{ui:lithophane.photoCard}}：** {{ui:lithophane.load}} 可打开 JPG、PNG 或 WebP 文件；也可以把文件拖到图片上。这张图片显示打印件亮灯时的样子，由厚度计算得出，因此在打印之前就能判断效果。它下方是 {{ui:lithophane.turn}}、{{ui:lithophane.mirror}} 和 {{ui:lithophane.invert}}，然后是 {{ui:lithophane.zoom}}、{{ui:lithophane.brightness}}、{{ui:lithophane.contrast}} 和 {{ui:lithophane.sharpness}}。照片被裁切时，拖动图片即可选择显示哪一部分。照片以灰度保存在设计里，长边最多 1024 个点，所以之后仍可更改一切。
- **{{ui:lithophane.form}}：** {{ui:lithophane.form.flat}} 适合放在底座上、窗边或相框里。{{ui:lithophane.form.curved}} 能自己立住，{{ui:lithophane.angle}} 决定它弯过多少。{{ui:lithophane.form.lamp}} 绕成完整的一圈，{{ui:lithophane.form.lantern}} 有四个面，拐角是圆的。灯会多次显示照片，次数由 {{ui:lithophane.count}} 设定。{{ui:lithophane.seam}} 把照片隔开；为 0 时，照片之间柔和过渡。{{ui:lithophane.taper}} 让灯的顶部更窄或更宽。
- **{{ui:lithophane.format}}：** 只要照片完整显示，宽度和高度就会互相跟随。列表里有常见的照片尺寸，可装进同一尺寸的 {{ui:shape.pictureFrame}}。比例不同时，照片会被裁切：{{ui:lithophane.wholePhoto}} 让照片重新完整显示；照片卡片上的 {{ui:lithophane.fit.whole}} 则保持尺寸不变，改为加宽边框。
- **{{ui:lithophane.thicknessSection}}：** {{ui:lithophane.thinnest}} 对应照片中的白色，{{ui:lithophane.thickest}} 对应黑色。选择 {{ui:lithophane.tone.light}} 时，layerling 会选取合适的厚度，让亮灯后的画面看起来和照片一样。{{ui:lithophane.translucency}} 表示你的耗材能透过多少光：如果打印件的中间调比预览暗，就把它调低一点。
- **{{ui:lithophane.glow}}** 让透光浮雕在 3D 视图中也显示亮灯时的样子。关闭它就能看到浮雕的起伏。

{{ui:lithophane.addStand}}、{{ui:lithophane.addBase}} 和 {{ui:lithophane.addFrame}} 会在旁边放上相配的零件，可以直接打印。平面的透光浮雕会得到一个 {{ui:shape.lithophaneStand}}，插槽略微后倾；灯会得到一个底座，上面有卡住灯壁的凹槽，中间有放 LED 茶蜡灯的凹坑。在 {{ui:lithophaneStand.light}} 中可以改选 E27 或 E14 灯座；这时底座是空心的，后面留有电线出口，并且要倒过来打印。相框用旋转扣固定浮雕板，不用玻璃和背板。

**打印：** 透光浮雕要竖着打印，不要平放：只有这样，明暗才会细腻，而不是一级一级的台阶。使用白色耗材、100 % 填充和不超过 0.12 mm 的层高，慢速打印，并加裙边。灯里只能用 LED 光源：蜡烛或发热的灯泡会使塑料熔化。

照片的表面是由许多小三角形组成的网格；{{ui:lithophane.detail}} 决定它有多精细。你可以对它分组、切割，并导出为 STL 或 3MF。底座和相框是精确实体，可用于边缘工具和 STEP。

{{ui:prop.vaseLamp}} 也能把照片做进自身的壁里，任何造型都可以；做法见 {{ui:shape.vase}} 一节。

## 模型房屋的建筑部件

用于模型房屋或铁路模型的门、窗、店面、老虎窗、烟囱、滴水兽和招牌：库中的 {{ui:library.section.architecture}} 下有它们，每种风格一个图块。图块会放入该风格的一个部件；然后在部件卡片的 {{ui:archPart.model}} 中可选择 62 个部件中的任意一个，可用 {{ui:archPart.style}} 或在 {{ui:archPart.search}} 中输入词语来缩小范围。部件由自身的设置生成，因此随时都能修改：

![用于模型房屋的建筑部件，可调拱形窗；卡片中有部件搜索、样式、部件列表和开孔按钮。](shot:arch-part)

- {{ui:archPart.width}} 和 {{ui:archPart.height}} 会按该尺寸重新生成部件，拱和砖块保持原有形状。拖动手柄只会拉伸它。
- {{ui:archPart.scale}}设定制作部件所用的铁路模型比例：O、H0、TT、N，或用{{ui:archPart.scaleOwn}}输入其他比例，例如 1:100。目录按 O 比例（1:45）绘制；换成其他比例时，{{ui:archPart.width}}、{{ui:archPart.height}}和{{ui:archPart.relief}}会一起变小或变大，下一个从库中取出的部件也从同一比例开始。打开{{ui:inspector.keepProportions}}后，修改{{ui:archPart.width}}会带着{{ui:archPart.height}}和{{ui:archPart.relief}}一起变化，反过来也一样；在输入框中按 [[Shift]]+[[Enter]] 则只对这一次修改起同样的作用。
- 下面的各行显示这个部件具备的选项：{{ui:archPart.relief}}、它的分格（窗棂、镶板、木板）、{{ui:archPart.arch}}、老虎窗的 {{ui:archPart.roofAngle}}、招牌的 {{ui:archPart.text}}、用于发烟器的 {{ui:archPart.hollow}} 和 {{ui:archPart.smokeDia}}，以及从背面装入透明胶片的 {{ui:archPart.openPanes}}。
- {{ui:archPart.bevel}}：窗台和檐口底部是斜的，因此部件无需支撑即可打印。
- {{ui:archPart.barWidth}}（带窗棂的窗和门）：窗棂有多宽。不单独设置时，它随尺寸变化，小窗户上会变细。0.4 mm 喷嘴设为 0.8 到 1 mm，即使 12 × 8 mm 的窗户也能打印出来。缩小窗户请用 {{ui:archPart.width}} 和 {{ui:archPart.height}}：拖动边框会把窗棂一起拉伸。
- {{ui:archPart.textBothSides}}（悬挂招牌）：文字在招牌两面，从街道两个方向都能读到。招牌仍然侧放平躺打印，无需支撑。

图块角上的数字表示该风格有多少个部件；把指针停在图块上，可以看到它和全部 62 个的总数。

对于带壁龛的砖墙，比如铁路模型上的挡土墙，{{ui:archPart.cat.klinker_stadthaus}} 里有两个不带窗的构件：

- **Brick Arch (Rowlock)**：由侧立砖砌成的拱，在 **Brick Rings** 中可设一到三圈。{{ui:archPart.width}} 是壁龛的宽度，{{ui:archPart.height}} 是开口从拱所落的上角往上升多高，砖圈绕在它外面。高度为宽度一半时是半圆拱，更低时是扁平的弧形拱，更高时是尖拱。{{ui:archPart.addCutout}} 会把壁龛的拱形顶部作为孔放到它应在的位置，深度为 {{ui:archPart.wall}}：与墙分组后，壁龛就有了圆顶。
- **Brick Capping Course**：墙顶的压顶，用 [[C]] 放到墙上。**Length** 沿着墙走，{{ui:archPart.height}} 是墙的厚度，{{ui:archPart.relief}} 是一皮砖的高度。**Brick Courses** 决定有几皮：每皮错开半块砖，最上面一皮是侧立砖。

新部件背面朝下躺着，即粘贴的那一面：这样打印效果也最好。把它移到墙上方，它就会竖直落在墙上，就像每个新形状都会落在指针下方的面上一样；已有的部件可以用 [[C]] 移过去。老虎窗同样会落在斜屋顶上。挂式招牌和烟囱在 {{ui:archPart.pose}} 中还提供 {{ui:archPart.posePrint}}。

先放好部件，再给墙生成表面纹理：砖、石、木板和木框架会在墙上每个部件周围整齐地结束，留出 {{ui:archPart.clearance}}，部件坐在平滑的底面上。{{ui:archPart.smoothTexture}} 可为单个部件关闭此功能。之后如果移动了部件，请重新生成纹理。

{{ui:archPart.addCutout}} 会把部件背后所需的开口作为孔直接放到它应在的位置：玻璃后面放灯的开口、老虎窗下方的开口、空心烟囱穿过屋顶的烟道。{{ui:archPart.wall}} 决定它有多深。将它与墙或屋顶分组，它就会穿透过去。

{{ui:inspector.separateParts}} 将建筑部件按颜色拆成各自的实体：框、门扇、镶板、玻璃、招牌和文字。每一块都留在原位，并保持其所代表部分的颜色，因此你可以重新上色、给它单独的纹理、给门装上铰链，或用另一种耗材打印玻璃和文字。各块在原本相连处仍然重叠，所以合在一起仍是原部件。拆开后的部件会失去其设置：请先设定尺寸。

### 分步操作：带窗户的砖墙

1. 放入一个 {{ui:shape.box}} 作为墙，例如设为 100 × 4 × 70 mm。
2. 在库中打开 {{ui:library.section.architecture}}，把一扇窗拖到墙的正面。它会竖直立在墙上，背面贴着墙。
3. 如果需要，可在窗户的卡片中从 {{ui:archPart.model}} 选择另一个部件，并设置 {{ui:archPart.width}} 和 {{ui:archPart.height}}。
4. 若要在房屋里装灯，把 {{ui:archPart.wall}} 设为墙的厚度（这里是 4 mm），然后点击 {{ui:archPart.addCutout}}。选中墙和开孔，点击 {{ui:editor.tool.group}}（[[Ctrl]]+[[G]]）：现在墙上就有了玻璃后面的开口。
5. 选中墙，打开 {{ui:inspector.surfaceTexture}}，选择 {{ui:surfaceTexture.bricks}}。砖块会在窗户周围停下，窗户保留一块平滑的底面用于粘贴。
6. 让窗户背面朝下打印，就像新部件躺着的样子，然后把它粘到底面上。也可以让墙背面朝下，把窗户和墙一起打印：倾斜的窗台不需要支撑。

### 房屋屋顶

{{ui:shape.houseRoof}}是给模型房屋用的现成屋顶，位于{{ui:library.section.architecture}}。它以平整的底面着地，打印时不需要支撑，放到墙上即可。{{ui:houseRoof.type}}可选{{ui:houseRoof.type.gable}}、{{ui:houseRoof.type.hip}}（方形房屋上就是金字塔形）、{{ui:houseRoof.type.halfHip}}、下部较陡的{{ui:houseRoof.type.gambrel}}和{{ui:houseRoof.type.mansard}}，以及{{ui:houseRoof.type.shed}}。

![六种屋顶类型并排放置。](shot:house-roofs)

在{{ui:houseRoof.length}}和{{ui:houseRoof.width}}中输入从墙外侧量得的房屋尺寸：{{ui:houseRoof.overhang}}会加在四周，{{ui:houseRoof.pitch}}决定高度。也可以用控制柄改变大小，坡度会随之变化。

屋顶是实心的。要在里面装灯，请使用{{ui:editor.tool.hollow}}并打开底面。{{ui:inspector.surfaceTexture}}中的{{ui:surfaceTexture.roof}}可以铺上木瓦或瓦片，老虎窗和烟囱可以放在斜面上。

### 窗框

{{ui:shape.windowFrame}} 是带有同样大小开口的平板窗框，尺寸精确到毫米：N 比例的办公室窗、一排厂房窗、带窗棂的窗。它在 {{ui:library.section.architecture}} 下。{{ui:prop.width}} 和 {{ui:windowFrame.windowHeight}} 是窗的外形尺寸，{{ui:windowFrame.depth}} 是厚度。它像打印时那样背面朝下平躺。

- {{ui:windowFrame.columns}} 和 {{ui:windowFrame.rows}}：3 和 1 是并排三个开口，1 和 3 是上下三个开口，2 和 3 是六格玻璃的窗。
- {{ui:windowFrame.border}} 是开口四周的宽度，{{ui:windowFrame.divider}} 是开口之间窗棂的宽度。

开口平分剩下的空间，大小全都一样。{{ui:windowFrame.divider}} 下方的一行给出每个开口的净尺寸。数字放不下时，它会说明能放几个，窗框在放得下之前保持封闭。边框或窗棂细于 0.4 mm（常见喷嘴的一条线）时也会提醒。之后用输入或手柄改变尺寸时，边框和窗棂的宽度保持不变。

例：18 × 8 mm，并排 3 个开口，边框 1 mm，窗棂 0.8 mm，得到 4.8 × 6 mm 的开口。

### 带护笼爬梯

{{ui:shape.cagedLadder}} 是用于模型筒仓、储罐和工业建筑的带护笼固定爬梯，按毫米尺寸生成。它在 {{ui:library.section.architecture}} 下。它直立放置，墙在其后，生成为一个连成一体的实体。{{ui:cagedLadder.height}} 是爬梯的高度：爬梯越高，踏棍越多；如果把 {{ui:cagedLadder.cageEnd}} 也调高，护笼的护圈也会增多。{{ui:cagedLadder.cage}} 打开或关闭护笼；护圈位于两端并在其间均匀分布。

{{ui:cagedLadder.firstRung}} 下方的一行给出净宽、踏棍和护圈的数量以及离墙深度，并在有部件放不下或细于 0.4 mm 时发出警告。

示例：高 45 mm、宽 4.8 mm、梯梁和踏棍 0.65 mm，从 3 mm 起每 3 mm 一根踏棍，得到 14 根踏棍和 3.5 mm 净宽；15 至 42 mm 的护笼、护圈间距不超过 9 mm 时，护圈位于 15、24、33 和 42 mm。

### 入口台阶

{{ui:shape.entryStairs}}是放在模型建筑抬高的门前、带平台的一段短台阶,按毫米尺寸生成。在{{ui:library.section.architecture}}中可以找到。它背靠墙站立,生成一个连成一体的实体,可以单独打印后粘在门前。{{ui:entryStairs.rise}}是平台也就是门槛的高度:{{ui:entryStairs.risers}}越多,每级越低、台阶越长,平台高度不变。

{{ui:entryStairs.style}}可选实心混凝土(封闭踏步)或镂空木制(两根梯梁之间的木板)。{{ui:entryStairs.railing}}按上楼方向在左侧、右侧或两侧加立柱和扶手,每级一根立柱。{{ui:entryStairs.landing}}下面的一行显示每级高度、总宽度以及台阶离墙伸出多远。

示例(N 比例):到门槛 3.6 mm 分 3 级、净宽 6.5 mm、踏面 1.3 mm、平台 4 mm,得到三级 1.2 mm、离墙 6.6 mm;改成 4 级时平台仍在 3.6 mm。

### 格栅平台

{{ui:shape.gratingPlatform}} 是用于模型工业建筑的平台或走道，台面是钢制格栅，四周有扶手。它和带护笼爬梯、入口台阶很搭配。它在 {{ui:library.section.architecture}} 下。它像打印时那样平躺，生成一个连成一体的实体。{{ui:gratingPlatform.length}}、{{ui:gratingPlatform.width}}、{{ui:gratingPlatform.thickness}} 和 {{ui:gratingPlatform.frame}} 决定台面；格栅会自动填满边框内的区域。

![三个铁路模型零件：带护笼爬梯、入口台阶和带扶手的格栅平台。](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} 可选板上浮雕（主条立在 {{ui:gratingPlatform.reliefDepth}} 深的实心底板上，适合很小的比例）或镂空（条与条之间是真正的开口，全部与边框相连）。在两者之间切换时，外轮廓、顶面和扶手保持不变。主条均匀分布，所以每个间隙至少为 {{ui:gratingPlatform.gap}}；{{ui:gratingPlatform.barsAlong}} 将图案旋转 90°。{{ui:gratingPlatform.minimum}} 下面的一行显示主条数量、实际间隙和横条间距，并在镂空格栅的条或间隙、或者扶手比打印下限还细时发出提醒。

每条边都有自己的扶手开关。{{ui:gratingPlatform.postSpacing}} 是立柱之间的最大距离；{{ui:gratingPlatform.midrail}} 和 {{ui:gratingPlatform.toePlate}} 加上一根半高处的横杆和一块底部的挡板。{{ui:gratingPlatform.opening}} 在一条边的扶手上留出缺口，供爬梯或台阶使用，缺口两侧各有一根立柱；{{ui:gratingPlatform.openingOffset}} 在前侧和后侧边上从左端算起，在左侧和右侧边上从后端算起。

示例（N 比例）：12 × 8 mm，边框 0.8 mm，四条边都有扶手，左侧边上离角 2 mm 处有一个 4 mm 的开口，正好在短边中间。0.3 mm 的主条、间隙至少 0.5 mm，得到 7 根主条、间隙 0.54 mm；横条间距最多 1.5 mm，得到 6 根、间距 1.49 mm。

### 格构塔架

{{ui:shape.latticeTower}} 提供模型场景用的天线塔部件。它在 {{ui:library.section.architecture}} 下。在 {{ui:latticeTower.part}} 中选择 {{ui:latticeTower.section}}、带天线管套管的 {{ui:latticeTower.top}}、{{ui:latticeTower.basePlate}} 或 {{ui:latticeTower.topPlate}}。真实塔架的塔腿通常相距 30 厘米：按 1:10 的比例，就是把 {{ui:latticeTower.face}} 设为 30 毫米。

![构建板上由底座板、塔节和塔顶组装成的天线桅杆与单个零件并排摆放，右侧是格构塔架的设置。](shot:lattice-tower)

{{ui:latticeTower.plan}}、{{ui:latticeTower.face}}、{{ui:latticeTower.leg}} 和插销都相同的部件可以互相叠装。一个部件塔腿上的插销插进下一个部件底部的孔里。打印一块底板、任意数量的标准节和一个顶节，然后组装起来。把 {{ui:latticeTower.pin}} 设为 0 则没有插销和孔。

用于铁路模型时，先选择 {{ui:archPart.scale}}：塔架的所有尺寸都随之变化，只有 {{ui:latticeTower.play}} 和 {{ui:latticeTower.bolt}} 保持不变。然后把想要的尺寸写成实际尺寸除以比例，例如 N 比例输入 `50ft/160`。小比例下杆件会细得无法打印，因此 {{ui:latticeTower.minRod}} 会变为 0.8 毫米。塔架会比实物略粗，塔腿里也没有放插销的空间。

{{ui:latticeTower.bracing}} 决定塔腿如何连接。节间均匀分布，每个都不高于 {{ui:latticeTower.bay}}。{{ui:latticeTower.end}} 设得大，塔腿两端就露出来，例如用来埋进基础。

要在设计中把部件组合起来，请按中心对齐，再把每个部件抬高，直到它的底部立在下面塔腿的顶端。这时插销正好在孔里。

要让塔架向上逐渐变窄，请在标准节或顶节中把 {{ui:latticeTower.faceTop}} 设得比 {{ui:latticeTower.face}} 小。上面的下一个部件再把这个值用作 {{ui:latticeTower.face}}。三条腿时，这些部件的中心并不上下对齐，所以请用 {{ui:mate.mode.point}} 把它们组合起来。

{{ui:latticeTower.part}} 中的 {{ui:latticeTower.wallBracket}} 把塔架固定在墙上。两个圆环套住两条塔腿，两颗螺丝把板条固定在墙上。{{ui:latticeTower.reach}} 量到塔腿的中心。它平放打印。它装在两节标准节相接的地方：先从上方把圆环套到塔腿上，再装上下一节。两节的 {{ui:latticeTower.end}} 加起来必须大于 {{ui:latticeTower.bracketHeight}}。如果塔架向上变窄，请把支架的 {{ui:latticeTower.face}} 设为塔架在该连接处的值；如果圆环太紧，请增大 {{ui:latticeTower.play}}。

## 管夹

{{ui:shape.pipeClamp}}包住管子或圆杆，用螺丝和螺母拧紧，位于{{ui:library.section.connections}}中。它按打印方向平放，管轴竖直，螺丝水平。

![单片式管夹，其中一个安装耳上带有螺母槽。](shot:pipe-clamp)

- {{ui:pipeClamp.parts}}在{{ui:pipeClamp.onePiece}}与{{ui:pipeClamp.twoHalves}}（两个相对的开口缝和两颗螺丝）之间切换。{{ui:pipeClamp.strap}}会生成带两个平面墙面耳片、通孔和可选沉头的半环（无螺母槽，仅支持单管）。开启{{ui:pipeClamp.singleEar}}可生成仅一侧带耳片的单孔管卡。开启{{ui:pipeClamp.slots}}（仅限单根管子）后，会在孔内沿整个宽度切出窄槽，这样把圆环套到大管子上时它会弯曲而不是受力；{{ui:pipeClamp.slotWidth}}、{{ui:pipeClamp.slotPitch}}和{{ui:pipeClamp.slotDepth}}可调节，外侧壁始终至少保留 1.2 mm。 {{ui:pipeClamp.pClip}} 会生成几乎完整环绕线缆或管子的薄带，两端在同一侧叠放为圆角耳板并留出 {{ui:pipeClamp.gap}}，一颗墙面螺丝穿过两片耳板固定到墙面（仅单管，无沉孔与螺母槽）。
- {{ui:pipeClamp.spacer}}（仅用于{{ui:pipeClamp.strap}}）会添加一块放在管卡与墙面之间的独立垫板，使管子离开墙面，距离为{{ui:pipeClamp.spacerThickness}}。它的外形和螺丝孔与管卡相同，并排放在管卡旁边，可直接打印。请选用相应加长的螺丝。
- {{ui:pipeClamp.diameter}}、{{ui:pipeClamp.play}}和{{ui:pipeClamp.wall}}决定圆环尺寸，{{ui:pipeClamp.widthAlongPipe}}为高度。
- {{ui:pipeClamp.gap}}是拧紧的开口缝，{{ui:pipeClamp.screwSize}}按 M3 到 M8 设定通孔、沉头孔和六角螺母槽。
- {{ui:pipeClamp.earLength}}可将安装耳从环外侧加长，为垫圈留出空间（不适用于{{ui:pipeClamp.pClip}}）。螺孔始终居中，且耳长不会短于螺丝和沉槽所需的最小值。
- {{ui:pipeClamp.sinkHead}}和{{ui:pipeClamp.nutPocket}}可分别关闭，让那一侧成为普通通孔。
- {{ui:pipeClamp.diameter2}} 大于 0 时，会在第一个环旁边加一个直径自定的第二个环，用来并排夹住两根管：一体式时每个环在自己的一端有各自的缝隙和螺钉，两半式时一条缝隙穿过两个环，两端各有一颗螺钉。{{ui:pipeClamp.screwRows}} 在较宽的管夹上并排放置多颗螺钉，宽度随之增大。

{{ui:pipeClamp.parts}}下方的提示会列出应购买的螺丝（ISO 4762）和螺母规格；墙面管卡或 P型管夹则列出所需的墙面螺丝。{{ui:pipeClamp.widthAlongPipe}} 停在能容下螺钉头或螺母槽的最小宽度处（该值标在输入框下方），从而保持实体封闭。

## 钥匙孔挂孔

{{ui:shape.keyhole}} 就是相框上的钥匙孔挂槽，做成了一个独立的孔，这样任何零件都能挂在墙上的钉子或螺丝上。它在 {{ui:library.section.holes}} 下。它的开口朝下：把它放在平躺于打印平台上的零件背面，底面贴着平台。螺丝头穿过圆孔，然后零件向下滑，直到螺丝头挂在挂边后面。

- {{ui:prop.keyholeHead}} 是放螺丝头的圆孔；挂边后面的空腔一样宽。{{ui:prop.keyholeLength}} 是整个钥匙孔，从圆孔一端到槽的另一端。
- {{ui:prop.keyholeShank}} 是放螺丝杆的窄槽，{{ui:prop.keyholeLip}} 是螺丝头挂住的边，{{ui:prop.keyholeDepth}} 是凹槽的深度。上方至少留 1.5 mm 的材料。

从上往下看，槽指向远离你的方向：把形状转到让槽指向零件挂起来时的上方。空腔的平顶是一段很短的桥接，不需要支撑就能打印。

![作为孔洞的钥匙孔挂槽，属性中显示螺头孔、槽长、螺杆槽和凸缘。](shot:keyhole)

## 积木

{{ui:library.section.bricks}} 里有能扣在你已有积木凸点上的积木：薄板、砖、光面板、底板、斜坡、圆砖、圆锥、转角板、拱和带孔砖。每个条目都是一个起点，在属性中可以做出任意尺寸。零件按该系统沿用数十年的尺寸制作：凸点之间 8 mm，一块薄板高 3.2 mm，一块砖高三块薄板。只生成简单的零件，凸点上没有文字，也没有厂商名称。

![带凸点底板上的 2 × 4 积木块及其设置：类型、常用尺寸、以凸点数计的长和宽、以板数计的高度。](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} 齿轮和车轮套在你自己的十字轴上转动,轴穿过它们的十字孔;齿轮每颗凸点大小有 8 个齿,所以两个齿轮的轴距等于它们大小之和的一半时,就能互相啮合:两个 3 颗凸点的齿轮,轴距为 3 颗凸点。齿轮和车轮平放打印。在齿轮上,{{ui:prop.boreRotation}} 可以以度为单位旋转十字孔而不移动齿的位置,旁边的按钮可一键设置半齿偏移。

{{ui:library.section.bricksAdapter}}：三种让自己的形状与积木相配的部件。{{ui:brick.type.studHoles}}和{{ui:brick.type.undersideHole}}用于切除：与形状的平整底面放在同一高度，然后一起分组。{{ui:brick.type.studHoles}}为每个凸点切一个孔，适合任何平整底面，也适合斜壁之间。{{ui:brick.type.undersideHole}}一次切出薄板的整个空腔，并保留其中的管；深度由{{ui:brick.plates}}决定。{{ui:brick.type.looseStuds}}用于平整的顶面：放上去，一起分组，积木就能扣在那里。{{ui:brick.play}}对三者都有效。

{{ui:brick.type.axleHole}}：在四个凸点交汇处，轴可以垂直穿过薄板。{{ui:brick.type.gutter}}没有凸点，而是有一道纵向的槽；{{ui:brick.type.steps}}向后逐排升高。{{ui:brick.type.figure}}是一个整体的小人，站在两颗凸点上。{{ui:brick.plates}}决定它是孩子还是大人，鼻子指向前方。{{ui:brick.type.movingFigure}}是同一个小人，分成四个零件：按摆放的样子打印，再把头和手臂按入，直到卡住，头就能转动，手臂也能摆动。{{ui:brick.play}}让关节更松或更紧。比正常尺寸大的小人，头上的孔会自动稍宽一些，头更容易装上。
适配你已有的积木的凸点。

- {{ui:brick.type}} 改变零件的种类。薄板、砖、光面板和底板都是 {{ui:brick.type.block}}，只在高度、凸点和底面上不同。
- {{ui:brick.commonSize}} 立即选择常用尺寸。{{ui:brick.length}} 和 {{ui:brick.width}} 数凸点，{{ui:brick.plates}} 数薄板：1 是薄板，3 是砖。下面一行给出以 mm 为单位的尺寸，斜坡还给出其角度。
- {{ui:brick.studs}}：{{ui:brick.studs.none}} 得到光面板，{{ui:brick.studs.center}} 得到错位板。{{ui:brick.hollow}} 生成抓住下方凸点的圆管；关闭后底面是实心的，和底板一样。
- {{ui:brick.scale}}：{{ui:brick.scale.large}} 把一切放大一倍，{{ui:brick.scale.mini}} 缩小一半。{{ui:brick.scale.free}}：{{ui:brick.pitchHint}}
- {{ui:brick.play}} 让配合适应你的打印机：先打印一块 2 × 2 的砖，在你已有的积木上试一试。太紧就增加 0.05，太松就减小。{{ui:brick.playForAll}}：{{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}：{{ui:brick.playUnderHint}}数值在 {{ui:brick.playTubes}} / {{ui:brick.playPins}} 中设置。
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} 数值为 0 时，标准尺寸下孔宽 4.8 mm；它不随 {{ui:brick.play}} 变化。打开 {{ui:brick.playUnderOwn}} 即可看到此项。
- {{ui:brick.wall}}：{{ui:brick.wallHint}}标准尺寸下通常为 1.2 mm，从 1.5 mm 起壁面会接触到下方的凸点。先拿一块积木试试：壁越厚，积木越难拔开。{{ui:brick.playForAll}} 也会一并传递壁厚。
- {{ui:workspace.fitTestMake}}：{{ui:brick.fitTestHint}}

外框跟随设置。除自由尺寸外，拖动外框或输入尺寸会取最接近的整颗凸点和整层薄板，因此零件永远不会被拉伸，依然适配其他积木。打印时凸点朝上，无需支撑。

## 箭头

{{ui:shape.arrow}}是一个扁平的箭头，用来指示方向，例如旋钮朝哪边转。把它放在面上，像其他形状一样做成凸起或凹陷即可。

![一个直线箭头和一个弧形箭头。弧形箭头处于选中状态，右侧是它的设置。](shot:arrow-shape)

- 直线箭头沿长度方向指向，{{ui:prop.arrowHeadWidth}}是它的宽度。弧形箭头沿圆周顺时针走向：{{ui:prop.diameter}}是箭头尖端部分的外缘，{{ui:prop.arrowAngle}}决定它绕多远。
- {{ui:prop.arrowShaft}}和{{ui:prop.arrowHead}}决定外形，{{ui:prop.arrowDouble}}增加第二个箭头，{{ui:prop.arrowReverse}}反转弧形箭头的方向。

## 蛋形

{{ui:library.section.basic}}中的{{ui:shape.egg}}一开始是实心的蛋。在{{ui:prop.eggParts}}中可以改选两个空心的半边，例如复活节时在里面藏糖果，也可以选锯齿状的裂纹。

- {{ui:prop.width}}和{{ui:prop.height}}始终是合上的蛋的尺寸；两个部分并排放置会占更多地方。{{ui:prop.eggWidest}}设定蛋在离底部多高处最宽。{{ui:prop.eggBase}}让它站得稳；没有平底时，整体的蛋几乎碰不到打印平台。{{ui:prop.eggHole}}是穿过顶端的绳孔，整体的蛋会一直贯通到底部。
- 两半在最宽处分开。{{ui:eggParts.screw}}：由螺纹把两半固定在一起（{{ui:prop.pitch}}决定螺纹有多粗）。{{ui:eggParts.slip}}：靠摩擦固定。{{ui:eggParts.click}}：凸棱卡入槽中。这样的蛋至少宽 20 mm、高 30 mm；更小的会放大到这个尺寸。
- {{ui:eggParts.hinge}}：蛋可以像盒子一样开合。按摆放的样子打印两半，合在一起，再将一段 1.75 mm 耗材穿过铰链作为销轴；所需长度显示在{{ui:prop.eggParts}}下方。前面有一道凸棱会卡住（松紧由{{ui:prop.eggBead}}设定），用它上方的小凸片即可打开。这里颈部的长度是固定的。
- {{ui:prop.eggNeck}}是下半部伸入上半部的深度；颈部越长，固定越好。{{ui:prop.bearingClearance}}是两者之间每侧的空隙：太紧就加大，太松就减小。对于新建的蛋，用配合测试测出打印机的间隙后（见“打印”一章），它就从该值开始，否则从 0.2 mm 开始。插接的两半只靠摩擦固定，因此从该值的一半开始。卡扣的松紧由{{ui:prop.eggBead}}决定，而不是间隙：扣不上就减小，太容易松开就加大。
- {{ui:eggParts.crack}}：一条槽沿锯齿线绕蛋一周，由{{ui:prop.eggCrackWidth}}和{{ui:prop.eggCrackDepth}}设定。{{ui:eggParts.broken}}：两片空心的蛋壳，锯齿状边缘彼此吻合，但没有固定它们的连接。在这两种情况下，{{ui:prop.eggTeeth}}、{{ui:prop.eggToothHeight}}和{{ui:prop.eggCrackAt}}都决定裂纹的形状。
- 蛋会按其尺寸所需的边数绘制。关闭 {{ui:prop.sidesFollowSize}} 后，你可以自行设置 {{ui:prop.sides}}，范围为 32 到 512，每次增减 4；该值同时用于环绕方向和从下到上的方向。相互插接的两半不会比其尺寸所需的更粗糙，以保留它们之间的间隙。精确实体始终是圆的。

两半或两片蛋壳并排放置，可直接打印；{{ui:inspector.separateParts}}会把它们变成两个对象。它们本来就是空心的，厚度由{{ui:prop.bentTubeWall}}设定。无论哪种形式，蛋都是精确实体，STEP 导出也会照此写出。整体的蛋可用{{ui:editor.tool.hollow}}做成空心；如果带有裂纹且壁{{ui:shell.direction.inward}}生长，它会随之变成三角网格。 {{ui:prop.eggPointedCeiling}} 默认开启，使内部收尖，圆形两端无需支撑即可打印；关闭后则为与外部相同的圆形空腔。又矮又宽的蛋容不下这么陡的顶，仍可能需要支撑，较早版本的蛋也一样。

![前面是由两半旋合而成的蛋，后面是带锯齿状裂纹的整体蛋，旁边的设置中有宽度、高度、部分和最宽处。](shot:egg)

在空心两半和破壳蛋形上，开启 {{ui:shell.openWall}} 会在两部分上切出贯通的沃罗诺伊镂空单元，同时保留接缝环、接口、铰链节、开启拨片、平底和穿绳孔为实体。{{ui:shell.openWallCell}}、{{ui:shell.openWallWeb}} 和 {{ui:shell.openWallShuffle}} 用于调整图案；{{ui:shell.openWallSupportFree}} 默认开启，会在打印方向上将每个单元顶部收尖以实现免支撑打印。开启 {{ui:shell.openWall}} 时会自动关闭 {{ui:prop.eggPointedCeiling}}，让壁厚一直到两端都保持均匀（随时可手动重新开启；开启后靠近两端的内壁也无需支撑即可打印）。

![带铰链和沃罗诺伊镂空壁的蛋形，两半并排摆放随时可打印，右侧显示镂空壁设置。](shot:egg-open-wall)

## 型材条

{{ui:library.section.basic}}中的{{ui:shape.profileBar}}是一根直条，截面为结构型材，适合做框架、导轨和加强件。{{ui:prop.profileBarType}}用来选择截面：{{ui:profileBar.i}}、{{ui:profileBar.t}}、{{ui:profileBar.u}}、{{ui:profileBar.c}}、{{ui:profileBar.z}}、{{ui:profileBar.l}}、{{ui:profileBar.omega}}、{{ui:profileBar.slotted}}或{{ui:profileBar.insert}}。

- {{ui:prop.width}}和{{ui:prop.height}}是截面的外部尺寸，{{ui:prop.length}}是条的长度。{{ui:prop.profileBarWeb}}是竖立部分的厚度，{{ui:prop.profileBarFlange}}是与它相交的横板的厚度，{{ui:prop.profileBarRadius}}把两者之间的角变圆。宽度与高度相等的工字型材就是 H 型。在 U 型中，腹板是底，翼缘是两侧。
- {{ui:profileBar.c}}：与{{ui:profileBar.u}}相似，但两侧末端带有向内折回的短卷边，常用于金属建筑。{{ui:prop.profileBarLipLength}}是卷边向内伸出的长度，从外侧量起；卷边与两侧一样厚（{{ui:prop.profileBarFlange}}）。它以卷边着地，因此打印时只有顶部需要桥接。
- {{ui:profileBar.omega}}：{{ui:prop.profileBarSize}}提供 35 mm 的 DIN 导轨，高 7.5 或 15 mm。它以两侧翼缘着地，{{ui:prop.profileBarHat}}是凸起部分的外侧尺寸。{{ui:prop.profileBarFlange}}请保持接近原尺寸，卡扣才能装上；如果导轨需要承重，请加大{{ui:prop.profileBarWeb}}：塑料比钢更容易弯曲。
- {{ui:profileBar.slotted}}：{{ui:prop.profileBarSize}}提供 20、30 和 40 mm，每一面都有一条槽。{{ui:prop.profileBarSlot}}、{{ui:prop.profileBarLip}}和{{ui:prop.profileBarBore}}都可以修改。各厂家的槽并不相同，请先量好你的螺母。20 × 40 mm 的每个长边有两条槽，每个短边有一条槽。
- {{ui:profileBar.insert}}：从端头滑入{{ui:profileBar.slotted}}的槽中，并与外表面齐平地封住它。{{ui:prop.profileBarSize}}指明它适合哪种型材，{{ui:prop.snapFitClearance}}是每侧的间隙。它以宽的一面平放，因此无需支撑即可打印。用于其他槽时，请修改宽度、高度和两个厚度。
- {{ui:profileBar.slotted}}设置中的{{ui:prop.profileBarFill}}会在旁边放置一根实心条，把槽一直填到底。它跟随型材的尺寸和长度，{{ui:prop.profileBarFillPlay}}是每侧的间隙。它从端部滑入，无需支撑即可打印。删除型材后填条仍然保留，因此可以单独打印；其他槽复制即可。
- {{ui:prop.profileBarSnap}}是从外侧卡入槽中的盖条：两条腿在两侧勾住槽唇背面。{{ui:prop.profileBarSnapGrip}}是它们伸到每侧槽唇背后的距离。从一端按到另一端；取出时，把小螺丝刀推入盖条与槽唇之间并撬起。它盖面朝下平放打印，无需支撑，可切成任意长度。
- 要让条在另一个零件中滑动，请复制它，把副本变成孔，再与那个零件分组。{{ui:prop.profileBarClearance}}让孔的截面在每一侧变大；长度不变，所以请让孔在零件两端稍微伸出一点。

每种型材都是精确实体：可以给它的边倒圆和倒角，STEP 导出也会照样写出。

![并排的九种型材：I、T、U、C、Z、L、DIN 导轨、带槽型材和槽盖条。](shot:profile-bar)

![带槽型材及其旁边的两种填条：实心填条和卡入的盖条。](shot:profile-bar-fillers)

## 波纹板

{{ui:library.section.architecture}} 中的 {{ui:shape.corrugatedSheet}} 用于模型房屋、厂房和棚屋的屋顶与墙面。{{ui:prop.corrugatedType}} 选择截面：{{ui:corrugated.wave}}、{{ui:corrugated.trapezoid}}、{{ui:corrugated.rib}}、{{ui:corrugated.rPanel}}、{{ui:corrugated.agPanel}} 或 {{ui:corrugated.seam}}。

- {{ui:prop.width}} 和 {{ui:prop.height}} 是截面的外部尺寸，{{ui:prop.length}} 沿波纹方向。{{ui:prop.corrugatedThickness}} 是板材本身的厚度。
- {{ui:prop.corrugatedPitch}} 是从一个波峰到下一个波峰的距离。宽度内总是容纳整数个波，因此板材按最接近的合适波距生成；设置下方的一行会显示该值。两侧边缘都以平面结束：把两块板并排放置，图案就会延续。
- {{ui:corrugated.rPanel}} 和 {{ui:corrugated.agPanel}} 是北美大多数金属建筑使用的两种板材。两者都以真实板材的比例开始：R 型板的波距是高度的 9.6 倍（12 比 1 1/4 英寸），Ag 型板是 12 倍（9 比 3/4 英寸）。让板宽等于波距的整数倍，比例就完全准确。
- 小波纹可以平放打印。波纹较大的板请竖立在端面上，否则波峰需要支撑。

该板是精确实体：可以在上面开孔、给边缘倒圆，STEP 导出也会按精确实体写出。

![六种波纹板并排：波浪形、梯形、带肋、R 型板、Ag 型板和立边咬合。](shot:corrugated-sheet)

## 宝石

{{ui:library.section.basic}} 中的 {{ui:shape.gemstone}} 可生成用于饰品和装饰的宝石。{{ui:prop.gemCut}} 提供六种切工：{{ui:gem.cut.round}}、{{ui:gem.cut.emerald}}、{{ui:gem.cut.princess}}、{{ui:gem.cut.pear}}、{{ui:gem.cut.marquise}} 以及光滑的 {{ui:gem.cut.cabochon}}。

- {{ui:prop.gemTable}} 设置顶部台面占宽度的比例，{{ui:prop.gemGirdle}} 设置腰棱垂直厚度（毫米），{{ui:prop.gemCrown}} 设置完整尖底宝石中冠部高度的占比。
- {{ui:prop.gemFlatBack}} 默认开启，便于粘贴和无支撑打印；关闭后生成带尖底亭部的完整宝石，打印时需加支撑或将台面朝下放置。
- 如需制作贴合的镶座，可复制宝石并略微放大，设为镂空后与底座组合。

每种切工均为精确 CAD 实体，支持边缘倒圆角和 STEP 导出。

![六种切工并排。](shot:gemstone)

## 可塑圆柱体

{{ui:library.section.basic}}中的{{ui:shape.shapedCylinder}}是一种顶面和底面可以各自凸起或凹陷的圆柱体。从上方看，它也可以是椭圆形、D 形或豆形。

- {{ui:prop.shapedEdge}}是侧壁的高度。用{{ui:prop.shapedTop}}和{{ui:prop.shapedBottom}}移动两面的中心时，它保持不变。也可以拖动中心上方的圆点。
- {{ui:prop.shapedBottomMode}}：{{ui:shapedBottomMode.own}}、{{ui:shapedBottomMode.follow}}（厚度均匀的碟形）或{{ui:shapedBottomMode.mirror}}（透镜形）。
- {{ui:prop.shapedTopRim}}和{{ui:prop.shapedBottomRim}}让边缘变圆。{{ui:prop.shapedOpening}}把它变成圆环或套筒，{{ui:prop.shapedWall}}四周一致。
- {{ui:prop.shapedSide}}、{{ui:prop.shapedWidest}}和{{ui:prop.shapedFullness}}决定轮廓：100、50 和 0 就是普通的圆或椭圆。

它是精确实体：可以抽空、用作孔并给边缘倒圆角，STEP 导出也会如实写出。

![四个可塑圆柱体：圆顶、碟形、圆环和豆形。](shot:shaped-cylinder)

## 弹珠轨道

{{ui:library.section.systems}}中的{{ui:shape.marbleTrack}}是用来拼搭弹珠滑道的一段轨道。{{ui:marbleTrack.type}}可选{{ui:marbleTrack.straight}}或{{ui:marbleTrack.curve}}；超过 360° 的弯轨就是螺旋。打印几段，再把它们拼起来。

- {{ui:marbleTrack.slope}}是轨道下降的程度，全程均匀：6 % 就是每 100 mm 下降 6 mm。下面一行显示从一端到另一端的落差。螺旋会做得足够陡，让弹珠能从上一圈下方通过。
- {{ui:marbleTrack.floor}}：{{ui:marbleTrack.round}}适合弹珠，{{ui:marbleTrack.flat}}适合小车。用于小车时，请在{{ui:marbleTrack.marble}}中输入车的宽度。
- {{ui:marbleTrack.marble}}、{{ui:marbleTrack.play}}和{{ui:marbleTrack.wall}}决定截面。无论坡度多大，截面在两端都是竖直的，因此这三个值相同的轨道都能互相拼接，不论直弯，也不论圆底平底。
- {{ui:marbleTrack.pinHole}}是每端的两个孔。插入 1.75 mm 耗材的短段，就能连接两段轨道；设置下面一行会显示孔有多深。如果你的打印机打出的小孔偏紧，请把孔稍微调大。
- {{ui:marbleTrack.solid}}会填满轨道下方的空间，无需支撑即可打印。角度不超过 350° 时可以开启；螺旋需要支撑。

更改设置时，较高的一端保持不动。请用设置来改变尺寸：拖动控制柄会拉伸轨道，两端就无法再与其他轨道对接。

要在编辑器中拼搭滑道，请把下一段较高的一端对到上一段较低的一端，高度保持一致。它是精确实体：可以给边缘倒圆角，STEP 导出也会如实写出。

![弹珠轨道：一段圆槽直轨、一段平底直轨、一段弯轨和一段螺旋。](shot:marble-track)

## 轮胎与轮圈

{{ui:library.section.mechanics}} 中的 {{ui:shape.tyre}} 和 {{ui:shape.rim}} 是互相配套的两个形状，用于模型汽车、卡车和拖拉机，也可以用来做你自己的小轮子。两者都平放，车轴朝上，车轮的外侧在上面。

![装入轮辋的轮胎，旁边是轮胎的设置。](shot:tyre-rim)

- **从预设开始：** {{ui:wheel.preset}} 提供七种现成的车轮：{{ui:wheel.preset.car}}、{{ui:wheel.preset.offRoad}}、{{ui:wheel.preset.tractor}}、{{ui:wheel.preset.truck}}、{{ui:wheel.preset.balloon}}、{{ui:wheel.preset.buggy}} 和 {{ui:wheel.preset.slick}}。预设会填好所有设置，同一预设的轮胎和轮圈互相匹配。
- **按真实轮胎定尺寸：** 把真实轮胎上标的规格输入 {{ui:wheel.designation}}，例如 205/55 R16、31x10.5 R15、335/80 R20、7.50-16 或 1300x530-533，再选择模型的 {{ui:wheel.scale}}，从 1:5 到 1:160，也可以用自己的比例。毫米尺寸由这两项算出。你也可以把这一栏留空，自己输入 {{ui:wheel.diameter}}、{{ui:wheel.width}}、{{ui:wheel.rim}}、{{ui:wheel.rimWidth}} 和 {{ui:wheel.flange}}。胎面花纹、轮毂和其他细节也会随尺寸放大或缩小。
- **轮胎和轮圈配成一套：** 在轮胎上点击 {{ui:wheel.addRim}}，或在轮圈上点击 {{ui:wheel.addTyre}}，就会按相同尺寸把另一件放到位。{{ui:wheel.play}} 是两者之间的空隙（初始为 0.15 mm）。两者可以分开打印，也可以分组成一个零件。做成一个零件时，把间隙设得略小于零，让两者重叠。
- **截面：** {{ui:tyre.treadWidth}}、{{ui:tyre.crown}}、{{ui:tyre.shoulder}} 和 {{ui:tyre.sidewall}} 能让轮胎从扁平的轿车胎变到圆鼓的气球胎。{{ui:tyre.hollow}} 配合 {{ui:tyre.wall}} 可做出适合软质耗材的空心轮胎。
- **胎面：** {{ui:tyre.tread}} 提供公路花纹、条纹、光头、全地形花纹块、泥地与军用花纹块、V 形花纹块、拖拉机抓地齿和颗粒。设置 {{ui:tyre.treadCount}}、{{ui:tyre.treadDepth}}、{{ui:tyre.groove}}、{{ui:tyre.treadRows}}、{{ui:tyre.treadAngle}} 和 {{ui:tyre.treadWrap}}。{{ui:tyre.treadFlip}} 会把花纹调转方向，用于车辆另一侧的车轮。
- **胎侧：** {{ui:tyre.text}} 在外侧胎侧加上你自己的凸起文字。{{ui:tyre.rings}} 和 {{ui:tyre.ribs}} 加上圆环和一圈短筋条。{{ui:tyre.innerSide}} 会把这三样也加到内侧胎侧。
- **轮圈：** {{ui:rim.style}} 可选辐条或圆盘。设置 {{ui:rim.spokes}}、{{ui:rim.spokeWidth}}、{{ui:rim.spokeTaper}}、{{ui:rim.spokeTwist}} 和 {{ui:rim.spokeSplit}}；做钢圈时则设置 {{ui:rim.holes}}。{{ui:rim.dish}} 可做出深唇轮圈，{{ui:rim.ring}} 可做出锁胎环或卡车轮圈的锁圈。
- **轮毂与车轴：** 设置 {{ui:rim.hub}}、{{ui:rim.bore}}、{{ui:rim.bolts}}、{{ui:rim.boltCircle}}（螺栓可做成螺栓头或孔）和 {{ui:rim.cap}}，以及配圆形、D 形、方形或六边形车轴的 {{ui:rim.axle}}，并可加上 {{ui:rim.axlePlay}}。12 mm 的六边形可配 1:10 RC 车的六角结合器。

**打印：** 让轮胎平放着打印。{{ui:tyre.treadChamfer}} 会把每个花纹块的底面做成 45° 斜面，所以胎面不需要支撑；内侧胎侧保持光面，轮胎就能平贴在平台上。使用光固化（树脂）打印机时请关闭这个斜面。胎侧圆鼓的轮胎只靠一圈窄环着地，下侧胎侧下面需要支撑。轮圈的边缘同样是 45° 斜面。盘面平的轮圈正面朝下打印，不需要支撑。轮胎或轮圈需要支撑时，设置下方的面板会给出提示。

两者都是可用于 STEP 导出的精确 CAD 实体。花纹块超过 600 个或文字超过 16 个字符的轮胎则会做成精细的网格。精确轮胎的 STEP 文件很大，约 10 到 40 MB，因为每个花纹块都有自己的面。

## 面板刻度

{{ui:library.section.enclosure}} 下的 {{ui:shape.panelScale}} 为电子外壳前面板的旋钮和滑块生成刻度线和直立数字。形体不含底板，仅由刻度、可选连接弧和数字组成（默认高度 0.6 mm）：保持实体可在前面板上凸起或多色打印，切换为 {{ui:inspector.hole}} 则可凹陷或雕刻。

- **{{ui:panelScale.type.dial}}：** 沿旋钮周围的圆弧排列刻度。可设置 {{ui:panelScale.diameter}}（默认 24 mm）和 {{ui:panelScale.angle}}（30° 至 360°，底部留缺口；360° 时会自动省略重复的终点刻度），并可选开启 {{ui:panelScale.arc}} 连接所有刻度的内端。
- **{{ui:panelScale.rotation}}：** （仅限{{ui:panelScale.type.dial}}）顺时针旋转圆弧，标签保持直立。{{ui:panelScale.angle}}为 270° 时，设为 45° 便从 9 点钟方向开始，到 6 点钟方向结束。
- **{{ui:panelScale.type.linear}}：** 沿 {{ui:panelScale.length}}（默认 60 mm）的竖直轨道排列水平刻度，{{ui:panelScale.numbers}} 可选左侧、右侧或隐藏。
- **数值与刻度：** 设置 {{ui:panelScale.from}} 和 {{ui:panelScale.to}}（支持 0 到 11 或 -20 到 3 等范围）、{{ui:panelScale.steps}}、{{ui:panelScale.minor}}、{{ui:panelScale.tickLength}}、{{ui:panelScale.tickWidth}} 和 {{ui:panelScale.textSize}}。数字间距根据字高计算，过密的刻度或数字会自动抽稀以免重叠。
- **{{ui:panelScale.labels}}：** 输入用逗号分隔的文字来代替数字，例如输入选择开关可用 AUX, CD, Radio, WWW。每个文字对应一条主刻度，因此不再需要数值和步数；两个逗号之间留空则是一条没有文字的刻度。清空该栏即可恢复数字。两种样式都可使用。
- **面板开孔：** {{ui:panelScale.addShaftHole}}（默认 7 mm 圆柱）或 {{ui:panelScale.addSliderSlot}}（与刻度等长的胶囊槽，默认宽 2 mm）会添加与刻度对齐的普通孔洞，方便与前面板编组。

它是精确的 CAD 实体，具有平面刻度面、真实圆弧面和精确字体曲线，适用于 STEP 导出与倒角等边缘工具。
