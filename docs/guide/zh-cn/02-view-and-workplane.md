---
title: 视图与工作平面
summary: 在场景中移动、正对着观察，以及把新形状放到任意你喜欢的表面上。
---

## 移动视图

使用鼠标：

| 操作 | 效果 |
| --- | --- |
| 按住右键拖动 | 旋转视图 |
| 单击右键 | 在实体上打开常用命令菜单：复制、设为孔或实体、分组、隐藏、锁定、删除等；在空白处为“粘贴”和“全选” |
| 按住中键拖动 | 平移视图 |
| 滚轮 | 放大和缩小 |
| 按住 [[Ctrl]] / [[Cmd]] 并用左键拖动 | 也可平移视图（在 MacBook 触控板上：按住 [[Cmd]]，按下并拖动）；在 Mac 上，按住 Control 拖动则会旋转视图，因为 Control+单击是 Mac 的右键单击 |
| 双击工作平面上的空白处或平台旁边 | 平移视图，使该处位于中央；之后视图绕该处旋转 |
| 右键单击，然后选 {{ui:contextMenu.centreView}} | 平移视图，使指针下的位置（实体上或工作平面上）来到中央；之后视图绕它旋转 |

以上是 layerling 自己的鼠标按键；在设置的 {{ui:workspace.mouseScheme}} 中可以切换为 Fusion、SolidWorks 或你的切片软件的方式（见下文）。

滚轮缩放的速度在设置的 {{ui:workspace.controls}} 下用 {{ui:workspace.zoomSpeed}} 设定：滑块范围 1 到 14，初始为 5。它作用于滚轮、触控板、触摸屏上的双指缩放以及拖动缩放；按钮以及 [[+]] 和 [[−]] 键始终按同样的小步距缩放。鼠标滚轮的一格在任何浏览器里缩放幅度都相同，触控板则按你滑过的距离缩放。其下方的 {{ui:workspace.panSpeed}} 设定平移时视图跟随鼠标的速度：滑块范围 1 到 9，初始为 5，此时你抓住的点会一直停在光标下。

**与切片软件一致的鼠标按键。** 如果你习惯了 Bambu Studio 或 OrcaSlicer，在设置的 {{ui:workspace.controls}} 下把 {{ui:workspace.mouseScheme}} 设为 {{ui:workspace.mouseSchemeSlicer}}。这样在空白处左键拖动会旋转视图，右键像中键一样平移视图，Shift 加左键拖动会画出选择框。拖动实体仍会移动它，短按右键仍会打开菜单。在草图中右键同样平移视图。

**像你的 CAD 软件一样的鼠标按键。** layerling 自己的方案与 Tinkercad 和 Onshape 相同：右键旋转视图，中键平移。选择{{ui:workspace.mouseSchemeFusion}}时，中键平移视图，按住 Shift 时旋转，按住 Ctrl 和 Shift 时缩放。选择{{ui:workspace.mouseSchemeSolidWorks}}时，中键旋转视图，按住 Ctrl 时平移，按住 Shift 时缩放。向上拖动靠近，向下拖动远离。两种方案中右键都旋转视图，滚轮照常缩放，左键用于选择和移动。草图是平面的，所以在草图中中键始终平移视图。

**3D 鼠标。** SpaceMouse 或其他 3D 鼠标可以旋转、平移和缩放 3D 视图：把帽往前推即可放大，滑动它平移视图，前后倾斜它来倾斜视图，扭转它旋转视图。视图始终保持水平，因此左右倾斜帽不会移动视图。在设置的 {{ui:workspace.controls}} 下点击 {{ui:workspace.spaceMouseConnect}}，并在浏览器打开的窗口中选择设备；浏览器会记住这个选择，所以只需做一次。这在能访问此类设备的 Chrome 和 Edge 中可用；Firefox 和 Safari 不行。如果某个方向的操作反了，请在按钮下方勾选它：左右平移、上下平移、缩放、倾斜或扭转。有些 3D 鼠标浏览器也会当作游戏手柄找到；这时只要你一动球帽，layerling 就会自动使用它，重启后无需再点击{{ui:workspace.spaceMouseConnect}}。当作游戏手柄使用的鼠标，其勾选的方向与点击{{ui:workspace.spaceMouseConnect}}后使用的方向分开保存，因为有些设备在这种方式下方向相反；复选框下方会有一行文字说明鼠标正以这种方式读取。它移动视图的速度用复选框下方的滑块 {{ui:workspace.spaceMouseSpeed}} 设置；{{ui:workspace.zoomSpeed}} 和 {{ui:workspace.panSpeed}} 只用于普通鼠标。

**通过 3DxWare 使用 3D 鼠标。** 有了 3Dconnexion 的驱动程序 3DxWare，3D 鼠标可在所有浏览器中使用，包括 Firefox 和 Safari。在 {{ui:workspace.controls}} 下勾选 {{ui:workspace.spaceMouse3dx}}；在 Firefox 和 Safari 中它一开始就已勾选。下面一行会显示是否找到了 3DxWare；如果它正在运行却找不到，请打开该行给出的页面一次并接受其证书。3DxWare 连接期间由它移动视图，不会再通过其他方式重复读取鼠标。反转的方向和 {{ui:workspace.spaceMouseSpeed}} 叠加在 3DxWare 自己的设置之上；其中反转的方向会为这种方式单独保存。鼠标按键可以运行 layerling 的命令：在 3DxWare 设置中的 Layerling 下设置，那里提供工具栏的命令和视图，例如顶视图。3DxWare 自带的视图按键会像视图立方体一样转动视图。如果移动有问题，同一位置的{{ui:workspace.spaceMouseReport}}会有帮助：按{{ui:workspace.spaceMouseReportRecord}}，移动鼠标10秒，然后按{{ui:workspace.spaceMouseReportSave}}，把文件附到问题报告中；勾选{{ui:workspace.spaceMouse3dx}}时录制一次，不勾选时再录制一次。在 3DxWare 中 Layerling 的设置里，适合处理零件的导航模式是 Object Mode：其他模式会让相机在场景中飞行，可能快得多。如果 3DxWare 移动视图太快，会有提示说明。倾斜会越过最高点继续；勾选{{ui:workspace.spaceMouseStopAtTop}}后，会像鼠标一样停在正上方和正下方。

![设置的“操作”页面，已滚动到 3D 鼠标：“问题报告”说明文件中会包含什么，下方是“录制”按钮。](shot:space-mouse-report)

平板或手机上，两根手指缩放（张开和捏合）并平移视图（并拢滑动）。一根手指在空白处会转动视图，在那里轻点会清除选择；落在形状或控制柄上时，则像鼠标左键那样操作设计。要让从形状上开始的手指也能转动视图，请打开视图栏中的 {{ui:camera.touchRotate}}。这个开关只在带触摸屏的设备上显示。

带笔的绘图板用起来像鼠标：笔尖是左键，笔杆上的按键是右键，用于转动视图和打开菜单。绘图板的热键可以在其驱动中设为 layerling 的[键盘快捷键](chapter:shortcuts)。

**在平板上，尽量使用触控笔。** 它的笔尖比指尖细得多，也不会挡住你要对准的地方，因此草图中的小点、细线和控制柄、测量点与边都能精确点中，长时间工作也更省力。layerling 已经让手指比鼠标指针更容易够到点、线、控制柄和边，但触控笔仍然是更精确的方式。这适用于绘图板能识别为笔的笔（S Pen、Apple Pencil 等）。普通橡胶笔尖的触控笔在屏幕上等同于手指，并不会更细。这样的笔只在选区控点所在的位置才会抓住它，和鼠标一样，而不是像手指那样隔一段距离就抓住。用手指或笔时，只有按住滑块的圆钮并横向拖动，滑块才会移动：从滑条其他位置开始的滑动会滚动面板，数值保持不变。

平板没有鼠标右键：把一根手指在形状或空白处按住半秒，就会打开右键所打开的菜单，空白处还有**全选**。同一菜单里的**多选**在平板上代替 Shift：之后每次点按实体都会把它加入或移出选择，直到你点按空白处或按 [[Esc]]；手指落在空白处仍然会转动视图。选中形状周围的控制柄，手指从旁边一点的位置也能抓住。

### 视图立方体

左上角的立方体显示你正看向哪里。点击它的某一面，就会跳到从上、下、前、后、左或右看的正视图。点击立方体的角，会从那个角斜着看向模型；点击边附近，则从那条边看过去，位于两个面之间；指针停在上面时该处会亮起。数字键 [[1]] 到 [[6]] 也能给出正视图。同时按住 [[Shift]]，视图还会缩放到选中项，就像 [[Shift]]+[[F]] 那样。

拖动立方体可以转动视图，和按住右键拖动一样。没有选中任何东西时，方向键也会转动视图：每按一次 15°，配合 [[Shift]] 为 90°，配合 [[Alt]] 为 1°。它们按所指的方向转动模型——[[→]] 把模型的正面转向右，[[↑]] 把它的正面向上仰。按住 [[Ctrl]] 时，方向键改为让视图在屏幕上平移：每按一次移动画面的十分之一，同时按 [[Shift]] 则为一半。模型按所指的方向移动。如果选中了东西，方向键会移动它；先点击空白处再转动视图。在触摸屏上，用一根手指即可，无需打开 {{ui:camera.touchRotate}}。

以下内容适用于在设置中的 {{ui:workspace.appearance}} 下开启 {{ui:workspace.viewCubeLocksSideView}} 时；默认是关闭的。点击立方体的某一面，或按 [[1]] 到 [[6]] 中的一个键，还会把视图锁定在这一面，便于对齐零件：该面以无透视的平面方式显示，视图不再旋转；平移和缩放照常可用。立方体角上的锁形图标表示锁定。[[Esc]]、点击锁形图标或再次选择同一面，会回到之前的视图。{{ui:camera.home}}、点击立方体的角或棱、拖动立方体以及方向键也会解除锁定，但不会回到之前的视图。

### 视图栏

左边缘有一条窄栏。下面一眼列出它从上到下的全部按钮；表格上方的按钮可把表格打印在一张纸上放在电脑旁，或保存为 PDF：

{{print-table}}

| | 按钮 | 作用 | 按键 |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | 整个场景进入画面 | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | 缩放到选中对象；未选中时为整个场景 | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | 放大一步 | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | 缩小一步 | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | 单指旋转视图，在形状上也可以（仅触摸屏） |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | 手指能触到哪些手柄：全部、移动、尺寸、旋转或无（仅触摸屏） |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | 无透视的平面视图，或切回 | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | 在单独窗口中打开第二个视图 |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | 用于平移视图的滚动条 |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | 隐藏底板及其网格，以便从下方查看 |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | 模型周围绘制多少内容：备注、尺寸、网格等 | [[V]] 按住显示全部 |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | 把工作平面放到一个面上 | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | 从点击的面的轮廓生成草图 |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | 从选中对象的轮廓生成草图 |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | 把视图正对工作平面 | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | 隐藏面上的工作平面（仅当它不在底板上的正常位置时） |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | 把工作平面放回底板（仅当它不在底板上的正常位置时） | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | 剖开视图查看内部 |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | 测量点和边之间的距离 |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | 在角上放置带刻度的直角尺 |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | 测量点或面之间的角度，或线相对于坐标轴的角度 |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | 在设计上放置备注 | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | 显示或隐藏备注和参考点 | [[Shift]]+[[N]] |

有些按钮只在能用的地方出现：触摸屏上那两个手指按钮、电脑上的第二视图，以及工作平面不在底板上的正常位置时它的眼睛和箭头。打开 {{ui:workspace.measureBar}} 后，卷尺、直角尺和量角器会放在单独的一栏中（剖面视图只有在视图栏隐藏时才会移到那里）。

详细说明：

- {{ui:camera.home}} 把整个场景重新装回画面。快捷键是 [[Home]]；没有选中任何东西时，[[F]] 也可以。
- {{ui:camera.focusSelection}} 缩放到选中项（[[F]] 或 [[Shift]]+[[F]]）；没有选中任何东西时，它会像 [[F]] 一样把整个场景重新装回画面。
- {{ui:camera.zoomIn}} 和 {{ui:camera.zoomOut}} 按步缩放，[[+]] 和 [[−]] 键也是如此。
- {{ui:camera.orthographic}} 切换到平面视图，平行边保持平行。对于测量和对齐边，这通常比透视视图更舒服。[[O]] 来回切换，再点一次也会返回。
- {{ui:camera.secondView}} 在单独的窗口中打开设计的第二视图，详见下文。再点一次将其关闭。
- {{ui:camera.showScrollbars}} 会在视图底部和右边缘各显示一条滚动条。每条滚动条仅在平台或零件沿其方向超出视图时才会出现。拖动滚动条可平滑地移动视图，点击两端的箭头可小幅移动（按住会持续移动），点击滑块旁边则移动几乎整个视图。视图不会旋转，而且与方向键不同，选中零件时滚动条照样可用——在近处处理小细节时很方便。再次点击可隐藏它们；设置中的 {{ui:workspace.startWithScrollbars}} 决定设计打开时是否显示它们。此浏览器也会记住这一选择。
- {{ui:camera.hideWorkplane}}（网格上方的眼睛）连同网格一起隐藏平台，让你可以从下方查看设计的底面。改变的只是视图：新形状仍然落在工作平面上。再点一次会重新显示。当工作平面放在某个面上时，它叫做{{ui:camera.hideBuildPlate}}，只隐藏打印平台：面上的工作平面保留，它有自己的眼睛{{ui:camera.hideFaceWorkplane}}。它也是命令搜索中的一个命令，所以可以用你自己设定的按键来切换。
- {{ui:camera.placeWorkplane}}、卷尺和直角尺是各自的工具，下文以及[测量与备注](chapter:measuring-and-notes)中会介绍。

栏最顶部的小箭头会在它挡路时把它收起。拖动同一个按钮，可以把栏移到编辑器中的任意位置，在草图中也可以；双击可让它回到原位。旋转草图的 3D 预览也可以这样拖动其标题来移动。

设置中的{{ui:workspace.viewBarButtons}}可以把你从不使用的按钮从栏中移除：每个按钮一个勾选框，{{ui:workspace.ribbonShowAll}}会把它们全部恢复。快捷键和命令搜索仍然可以运行被移除的按钮。

当视图的高度放不下一列视图栏时，它会排成两列，这样没有按钮会落到下边缘之外。控件越大（{{ui:workspace.toolbarSize}}）需要的高度越多；打开 {{ui:workspace.measureBar}} 后，视图栏少三个按钮，在较矮的视图中也能保持一列。

设计会按你离开时的样子打开：视图的角度、缩放和位置会随设计保存在这个浏览器中，所以你可以从停下的地方继续，即使回过起始页或关闭过页面也一样。保存的文件（.lyl）会带上视图，因此在别处打开时也是这个视角。视图不属于撤销历史。

每个设计中还可以保存四个自己的视图。[[Shift]]+[[7]]、[[Shift]]+[[8]]、[[Shift]]+[[9]] 或 [[Shift]]+[[0]] 把当前视图原样保存到该键下——包括角度、位置、缩放以及平面或透视——只按该键（[[7]]、[[8]]、[[9]] 或 [[0]]）即可恢复。左上角会有消息确认保存；在同一键下再次保存会替换该视图。和上面的视图一样，保存的视图会随设计留在这个浏览器中，并随保存的文件（.lyl）一起带走，它们也不属于撤销历史。

### 细节级别

视图栏中的{{ui:detail.title}}会打开一个滑块，用于设置模型周围显示多少内容，从{{ui:detail.level5}}到{{ui:detail.level1}}。{{ui:detail.level4}}不显示备注和平台标签；{{ui:detail.level3}}还不显示参考点、移动时和到原点的距离以及离平台的高度；{{ui:detail.level2}}还不显示所选对象的尺寸、吸附参考线和坐标轴箭头；{{ui:detail.level1}}还不显示网格。{{ui:detail.distances}}包括移动时的距离、到原点的距离和离平台的高度，而{{ui:detail.dimensions}}包括所选对象的尺寸框（宽、深、高）和角度。

![细节级别窗口：上面是滑块，下面是模型周围所绘各项内容的开关。](shot:detail-level)

滑块下方每一项都有自己的开关；更改其中一个后，级别名称变为{{ui:detail.own}}。{{ui:detail.handles}}，即所选对象处的方块和箭头，在每个级别都保留，直到在此关闭。在设置中关闭的内容在每个级别都保持关闭。按住 [[V]] 可暂时显示全部，包括用 [[Q]] 和 [[Shift+Q]] 隐藏的内容。此时点击的输入框在松开后仍保持打开。仅视图会改变：吸附和测量继续有效，卷尺的测量始终显示，设计和导出都不会改变。草图有自己的滑块，用于备注、其他部件的边、尺寸和网格，此浏览器会记住两者。

### 在单独的窗口中显示第二视图

{{ui:camera.secondView}} 会打开一个窗口，用它自己的相机显示同一个设计，让你同时从两个方向观察——比如你从上方操作时，从前方看它。你在编辑器里做的每处更改都会立即显示在那里；设计只在主窗口中修改，手柄也只留在主窗口。在第二窗口中，鼠标和视图立方体像这里一样旋转它的视图，按键也一样：[[1]] 到 [[6]]、[[F]]、[[Home]]、[[O]]、[[+]] 和 [[−]]，方向键旋转（[[Alt]]：1°），[[Ctrl]] 加方向键平移。在那里 [[F]] 会缩放到编辑器中选中的对象。设计的四个已保存视图在那里也可用：[[7]]、[[8]]、[[9]] 和 [[0]] 调出它们，[[Shift]] 加其中一个键会把该窗口的视图保存到这个键下——两个窗口共用。它自己的视图栏有 {{ui:camera.home}}、{{ui:camera.focusSelection}}、{{ui:camera.zoomIn}}、{{ui:camera.zoomOut}}、{{ui:camera.orthographic}} 和 {{ui:camera.hideWorkplane}}，只作用于该窗口。窗口会在你上次离开的位置以相同大小打开，并随编辑器一起关闭。在手机和平板上不显示此按钮。

## 查看内部：剖视图

{{ui:camera.sectionView}}，工作平面按钮下方的切割工具，沿一个平面把视图切开，以便检查壁、空腔以及互相嵌套的零件。不会真的切掉任何东西：设计、它的文件和所有导出都保持完整。平面穿过实体的地方，切面会以该实体稍暗的颜色填充，内部的孔则保持空白，这样就能区分实心与空心；平面停止移动片刻后，填充面才会出现。在{{ui:camera.sectionCutFace}}中选择剖切面的样子：{{ui:camera.sectionCutFaceHatch}}（默认）像工程图一样画剖面线，位于另一实体内部的实体剖面线方向相反，两者因此分得清；{{ui:camera.sectionCutFaceFill}}以单色填充；{{ui:camera.sectionCutFaceOpen}}保持开放，你会看到实体外壳的内部。这个选择对所有设计都有效。

![剖面视图工具窗口，旁边是沿 X 轴切开的实体：剖面显示内部的孔。](shot:section-view)

- 选择平面横跨的轴：X（宽度）、Y（深度）或 Z（高度），与位置字段中的相同。平面从设计的中间开始。
- {{ui:camera.sectionOrientation}} 设定这些轴跟随什么。{{ui:camera.sectionOrientationWorld}} 采用设计的坐标轴。{{ui:camera.sectionOrientationWorkplane}} 采用工作平面的坐标轴：此时 Z 平行于它切割，X 和 Y 与它垂直，位置从它的原点算起。工作平面位于斜面时，你就平行于该面切割，移动工作平面时切口也会跟着移动。{{ui:camera.sectionOrientationView}} 把平面转向屏幕：它去掉前方遮挡的部分，滑块则沿视线把平面推入设计更深处，例如为了够到被埋住的零件并点击它。转动视图时，切口随之转动；缩放和平移视图不会移动它。关闭 {{ui:camera.sectionFollowView}} 可让切口保持不动，从侧面查看剖切面。
- 位于{{ui:camera.sectionFollowView}}下方的{{ui:camera.sectionMoveWithCamera}}（起初关闭）像 Blender 那样移动剖切：剖切与相机保持距离，所以放大时切得更深，位置就是这个距离。剖切开启时，按 `[` / `]` 键可将它后退或深入 1 毫米（[[Shift]] / `{` `}`：10 毫米），按住 [[Alt]] 滚动鼠标滚轮效果相同，面板打开或关闭都可以；使用油漆刷时，这些按键归刷子使用。
- {{ui:camera.sectionCoarse}} 让平面横跨整个设计移动，{{ui:camera.sectionFine}} 让它在当前位置两侧小幅移动，以十分之一毫米为单位。也可以直接输入位置。
- 位置旁的 {{ui:camera.sectionTop}} 和 {{ui:camera.sectionBottom}} 会把剖切面放在所选对象顶部或底部的稍内侧（未选择时为整个设计），例如用来正好在边沿处测量。在 X 和 Y 上以及使用视图的轴时，它们显示为 {{ui:camera.sectionMax}} 和 {{ui:camera.sectionMin}}。
- 坐标轴旁的按钮显示切口的另一侧，{{ui:camera.sectionReset}} 把平面放回中间，{{ui:camera.sectionShowPlane}} 隐藏蓝色平面。
- 你可以点击并选中切口露出的内容，包括内壁。
- {{ui:camera.sectionWorkplane}} 把工作平面放到切口上。它位于剖面上，朝向保留下来的实体外侧，就像切割留下的面。如果你随后切换到草图，草图会正好从那里开始，淡淡的轮廓显示切口，你可以沿着它绘制并吸附。例如，这就是给用剖视图打开的空腔配一个盖子的画法。坐标轴旁的按钮选择保留哪一侧，也就决定了工作平面朝哪个方向。像平常一样，可以把工作平面放回底板。
- {{ui:camera.sectionSketch}} 直接在切口上开始一个新草图，切口的轮廓已经作为线条放在里面：孔是真正的圆，圆角是圆弧。修改它们，删掉不需要的，继续绘制，然后完成：实体从切口向被切掉的那一侧长出，因此必须与另一个零件配合的零件，例如盖子、嵌件或密封垫，正是从那个零件自己的轮廓开始。坐标轴旁边的按钮选择这一侧。与 SVG 一样，只计入可见实体，孔已经扣除。
- {{ui:camera.sketchFromFace}}，即 {{ui:camera.placeWorkplane}} 旁边的按钮，一次点击就能做到同样的事，无需剖面视图：点击它，然后点击零件的一个平面。该面上会开始一个新草图，带有它的轮廓和其中的每个孔，孔为真正的圆；只计算你点击的那个零件。完成后实体从该面向外生长，因此必须与另一零件螺丝孔对齐的板或盖子就从这些孔开始。[[Esc]] 或再次点击按钮可取消。所谓面，是指通过边相连的部分：同一平面内的其他内容（例如只在一个角上与它相接的第二个面，或该平面在部件更深处切出的截面）不会包含在内。
- 旁边的 {{ui:camera.sketchFromOutline}} 使用整个对象而不是一个面：选择一个或多个对象，然后点击它。它们垂直投影到工作平面上的轮廓会成为工作平面上的新草图，贯穿的孔也包括在内。工作平面在底板上时，就是从上方看的轮廓；要得到侧面的视图，请先把工作平面放到侧面上。隐藏的对象不计入，选中的孔会像导出时一样切掉其他对象。
- {{ui:camera.sectionMeasure}} 直接在切口上测量：轮廓以蓝色显示，在它上面点击两次即可得到距离，以及沿平面两个轴的分量。两个点都会吸附到轮廓上，优先吸附角点。当第二次点击落在对侧壁上任意位置时，它会与第一个点垂直对齐——因此不用精确瞄准，就能读出壁厚、间隙和公差。第三次点击开始下一次测量，[[Esc]] 结束测量。这样测量点也会清除，下次不会再出现；数字旁带垃圾桶的按钮可清除测量点而不结束测量。移动平面会清除测量。在圆形轮廓上，例如穿过圆柱或孔的切口，小十字会标出圆心，圆心也会吸附。点击圆上一点，再靠近它正对面的点：第二次点击会正好落在圆心另一侧，读数显示 Ø，即直径。从圆心到圆上一点则得到 R，即半径。第一个点位于圆上时，虚线圆环会标出对面的点，而且稍远一些也能吸附。
- {{ui:camera.sectionExportSvg}} 把切割平面上的轮廓按 1:1 保存为 SVG，供激光切割机、绘图仪、模板或垫片使用。X 切口从右侧看，Y 切口从前面看，Z 切口从上方看。与导出时一样，只有可见实体才会写入，孔已经扣除，同色的实体会合并成一个轮廓。每种颜色保持为独立的无填充路径，这样激光软件会把它们当作不同图层分开。

工具窗口附着在它的按钮上。如果它挡住了东西，可以抓住标题栏把它拖到工作平面上的任意位置；下次也会在那里打开。双击标题栏或把它拖回按钮处即可复原。

X 和 [[Esc]] 会关闭窗口；如果正在测量，[[Esc]] 会先结束测量。切口会一直保留，直到你用 {{ui:camera.sectionActive}} 将其关闭，或回到设计总览。开启时，它的按钮保持高亮。放在被切掉那一侧的任何东西，只有关闭切口后才会显示。平板没有 [[Esc]]，所以那里的窗口多两个按钮：{{ui:camera.sectionBack}} 在测量进行时结束测量，否则关闭窗口；{{ui:camera.sectionConfirm}} 一步关闭窗口。电脑上不显示这两个按钮。

## 工作平面

新形状会与工作平面对齐。起初它是带网格的底板。但你可以把它放到任何表面上，以便在侧壁或斜面上放置东西。

1. 按 [[W]] 或点击 {{ui:camera.placeWorkplane}}。
2. 把鼠标移到实体的某个面上。该面会亮起。
3. 点击一下就把工作平面放在那里。此后添加的所有东西都位于该面上。

![楔形斜面上的工作平面：网格沿着斜面，新的圆柱体垂直立在上面。](shot:workplane-on-slope)

如果改为点击空白的平台，工作平面会恢复为常规状态：整个平台连同网格，原点在中央。点击时按住 [[Alt]]，工作平面会平放在你点击的位置，并吸附到网格上。新形状和完成的草图（包括旋转生成的）会出现在那里，而不是平台中央。工作平面这样平放在平台上时，平台只显示轮廓：同一平面里的两个网格会造成闪烁的花纹。

在面上时，工作平面的原点否则会吸附到网格。点击靠近面角的位置，它就正好落在那个角上。靠近边时它落在边上，网格也与边对齐；这就是有意选择网格角度的方法。没有角或边时，平放的面上的网格与实体平行，所以在一个转过的长方体上，网格也会跟着转。

放置时，点击平台旁边或按 [[Esc]] 会把工作平面送回底板。更快的是 {{ui:camera.resetWorkplane}}：工作平面不在正常位置时，带向下箭头的按钮会出现在视图栏里眼睛的下方。[[Shift]]+[[W]] 直接把它放到所选实体的顶面上。[[Alt]]+[[W]] 随时把它放回底板，无论是否选中了东西。如果点击时按住 [[Shift]]，平面会朝向另一边。

工作平面位于面上时，{{ui:camera.placeWorkplane}} 旁边会出现一只眼睛。它会隐藏工作平面而不取消它，方便清楚地查看设计：新形状仍然落在那个面上，旋转也仍然绕它进行。点击眼睛会重新显示，设定新的工作平面也会。当工作平面立在长方体的某个侧面上时，长方体的尺寸手柄也会随之跟随：角手柄和边手柄位于该面上，各自改变沿该面方向的长方体宽、长或高；面中央的手柄则改变垂直于该面方向的尺寸。同时选中多个实体时，它们同样会跟随立在墙面、底面、斜面或在面上旋转过的工作平面：拖动尺寸手柄时会沿工作平面的轴向缩放，并保持贴在所站立的面上，直接输入尺寸时也同样适用。

要正对工作平面查看，按 [[P]] 或点击视图栏中 {{ui:camera.placeWorkplane}} 旁边的 {{ui:camera.lookOntoWorkplane}}。视图会转到正对平面的方向，从新形状生长的那一侧看过去，平面原点位于中间。在底板上，这就是俯视图。

## 打印板

当一个设计的内容超出一个打印板所能打印的范围时，例如一个盒子连同盖子和内衬，它可以有多个打印板。点击 {{ui:editor.group.arrange}} 组中的 {{ui:editor.tool.buildPlates}}，或在实体的右键菜单中选择 {{ui:plates.moveTo}}。视图底部会出现一个栏，每个打印板一个按钮；按钮上的数字表示该打印板上有多少个实体。

![并排放置的两个打印板，每个上面各有一个实体。](shot:build-plates)

- 每个打印板与工作平面一样大，打印板并排排列在第一个打印板的右侧，相距 20 毫米。实体属于其底面中心所在的打印板，因此把它拖到另一边就会放到另一个打印板上。一个设计最多有 12 个打印板。
- 在栏中点击一个打印板会显示它，之后新形状、导入的文件和粘贴的部件会放在它上面。{{ui:plates.showAll}} 显示全部。双击打印板或使用 {{ui:plates.rename}} 可以给它起一个名字，例如“盖子”，名字会写在打印板上。在 3D 视图中双击另一块打印板，或选择 {{ui:contextMenu.centreView}}，也会将其设为当前打印板。
- {{ui:plates.selectBodies}}，即 {{ui:plates.remove}} 后面的按钮，会选择当前打印板上所有可见的实体。整块打印板就这样进入另一个设计：选择它，按 [[Ctrl]]+[[C]] 复制或按 [[Ctrl]]+[[X]] 取出，打开另一个设计，点击它要去的打印板，然后按 [[Ctrl]]+[[V]]。零件会按原来的排列落在该打印板上。按 [[Delete]] 则清空该打印板。
- 在打印板上新建的草图也从当前打印板开始：草图区域显示该打印板及其上的实体，完成的实体也放在那里。
- {{ui:plates.moveLeft}} 和 {{ui:plates.moveRight}} 改变顺序，实体随其打印板一起移动。{{ui:plates.remove}} 删除当前打印板；其上的实体会移到第一个打印板的相同位置。随后下一块打印板（如果删除的是最后一块，则是前一块）会变为当前打印板，视图也会转向它。
- {{ui:plates.hide}} 在一步撤销操作（[[Ctrl]]+[[Z]]）中隐藏或显示当前打印板上的全部实体；有多块打印板时，其板面也会一并隐藏。按住 [[Shift]] 点击可隐藏或恢复所有其他打印板；隐藏的实体不会被导出。
- {{ui:plates.arrange}} 将所选实体（或全部实体）逐行排列到打印板上，先放最大的，间距 5 毫米，并在需要时添加打印板。比打印板大的实体会留在原处。
  所选实体从其所在的打印板开始排列（分布在多个打印板上时从当前打印板开始），并继续排到后面的打印板，从不回到前面的打印板；找不到空间的实体留在原处。
- 旁边的列表{{ui:plates.perRow}}设定一行放多少个打印板：八个打印板可以排成两行，每行四个。下一行在其前方，实体随所在的打印板移动；撤销会同时恢复行的设置和实体的移动。
- {{ui:plates.export}} 一键将当前打印板写成 3MF，以打印板的名称命名，与选择无关。[[Shift]] 加点击会打开导出窗口并选中该打印板，以便使用其他格式。
- 选择打印机后，每个实体都按自己的打印板检查，打印高度从该打印板上最低的实体算起。有实体放不下的打印板，其数字显示为红色。
- 在属性中，X 和 Y 都从实体所在打印板的中心算起。

导出窗口随后提供 {{ui:export.plates}}：所有打印板在一个文件中，像设计中一样并排；每个打印板一个文件（STL、3MF 和 OBJ），下载时打包成 ZIP，使用 {{ui:export.saveToShared}} 时则作为单个文件写入文件夹；或单个打印板，放到第一个打印板的位置。切片软件会把每个文件作为一个打印板打开，所以要依次打印各个打印板，请使用按打印板分开的文件。在 OrcaSlicer 中，对包含所有打印板的 3MF 使用“自动摆放”命令，会把无法一起放进一个打印板的实体各放到一个打印板上。在打印板之间移动实体、排列实体、调整打印板顺序和删除打印板可以撤销；添加空打印板和命名打印板会随设计保存，不记入撤销步骤。

## 网格与吸附

网格显示平台的大小。右下角是**吸附步距**：移动和缩放按这个步距吸附，例如 1 mm。精细作业时调小，粗略摆放时调大。功能区中的 {{ui:editor.tool.snapToGrid}} 会在之后把选中的形状移到最近的网格交叉点。移动时，形状还会吸附到其他形状，见[选择与排列](chapter:select-and-arrange)。不用鼠标也可以：[[Alt]]+[[1]] 到 [[Alt]]+[[0]] 选择菜单中对应的那一项（[[Alt]]+[[1]] 关闭吸附），[[,]] 和 [[.]] 让步距调细或调粗一档。在草图中也一样。
不移动鼠标、用鼠标中键短按一下，会在指针处直接打开吸附步长菜单，在草图中也一样；按住中键拖动仍然平移视图。在 3D 编辑器中，它的标题行还有 mm / in 开关，可以在毫米和英寸之间切换而不会关闭菜单。

> **提示：** 精确拼合零件时，不要一边转着视图。用数字键转到俯视或正视，再按 [[O]] 切换到平面显示。这样一眼就能看出两条边是否真的齐平。

### 设置窗口

标题行中的齿轮（{{ui:editor.workspaceSettings}}）打开设置。左侧有九个区域：{{ui:workspace.appearance}}、{{ui:workspace.controls}}、{{ui:workspace.output}}、{{ui:workspace.ribbon}}、{{ui:workspace.measurement}}、{{ui:workspace.workplane}}、{{ui:workspace.shapeDefaults}}、{{ui:workspace.history}} 和 {{ui:backups.settingsTitle}}。改动立即生效。底部的 {{ui:workspace.makeDefault}} 把当前设置保存为默认值，让新设计从这些设置开始。打开的文件会带着它自己的设置；旁边的 {{ui:workspace.useMyDefault}} 会把你保存的颜色、网格、精度、吸附网格等应用到打开的设计上，同时保留它的单位和比例（单位相同时一并应用精度和吸附网格）。如果你的默认设置里有打印机，这台打印机连同它的平台尺寸也会一起带过来；没有的话，设计保留原有的平台和打印机。右上角的 {{ui:workspace.close}} 关闭窗口。本节逐项介绍这些设置。在开始页面，顶部的{{ui:dashboard.settings}}会在没有设计的情况下打开同一个窗口：在那里的每项更改都会直接成为新设计的默认设置，也没有在设计和默认设置之间搬运设置的按钮。属于此浏览器的部分，例如{{ui:backups.settingsTitle}}，在那里也有；只是缺少需要打开设计才能用的内容：早期版本的列表、功能区按钮和收藏的列表、{{ui:workspace.startViewUseCurrent}}、{{ui:workspace.fitTestMake}} 以及 3D 鼠标的录制。

上方的{{ui:profiles.title}}保存多套设置，例如每台打印机一套。{{ui:profiles.save}}以一个名称保存窗口的设置，此浏览器中最多十二个；{{ui:profiles.apply}}像{{ui:workspace.useMyDefault}}一样把它们用于打开的设计，包括打印机及其打印板和捕捉步距。设置文件会带上它们。

{{ui:workspace.exportSettings}} 把窗口的设置保存为文件（layerling-settings-<日期>.json）：颜色、网格、阴影、相机和形状默认值，以及主题、工具栏大小、视图立方体的角落、形状颜色和每台打印机的间隙。在另一台电脑上或浏览器数据丢失后，{{ui:workspace.importSettings}} 会再次读取该文件：它成为新设计的默认值，并像 {{ui:workspace.useMyDefault}} 一样应用到已打开的设计。你在键盘快捷键中设定的自定义按键也会一起保存。

各区域上方的 {{ui:workspace.search}} 无需知道设置在哪个区域即可找到它。输入**缩放**，右侧会依次列出所有区域中与之相关的设置，可以直接在那里修改。搜索范围包括名称、说明和菜单选项。区域旁的数字表示在该区域找到多少项设置；点击区域会完整打开它，并标出找到的设置。[[Esc]] 或叉号清除搜索。

### 外观：主题与视图立方体

{{ui:workspace.theme}} 设定整个程序的配色：{{ui:workspace.themeSystem}} 跟随电脑，其余为 {{ui:workspace.themeLight}}、{{ui:workspace.themeSilver}}、{{ui:workspace.themeDark}} 和 {{ui:workspace.themeGraphite}}。也可以在编辑器右上角更改。

![银色配色的编辑器：中性灰色表面和明亮的工作区。](shot:editor-silver)

{{ui:workspace.shapeColors}} 会把新形状的初始颜色（其类型的颜色，或你用 {{ui:inspector.saveDefaults}} 保存的颜色）显示在形状库的图片上。如果你更喜欢灰色图片，就把它关掉；浏览器会记住你的选择。

{{ui:workspace.viewCubePosition}} 把视图立方体放到工作平面的另一个角：{{ui:workspace.viewCubePositionTopLeft}}（一直以来的位置）、{{ui:workspace.viewCubePositionTopRight}}、{{ui:workspace.viewCubePositionBottomLeft}} 或 {{ui:workspace.viewCubePositionBottomRight}}。除了左上角，视图栏都会上移到立方体让出的位置。在右下角时，立方体正好位于 {{ui:inspector.snapGrid}} 控件上方。右侧打开形状属性时，右侧的立方体会让到属性面板左边。这个角保存在浏览器中，对所有设计生效。窗口很窄时（例如手机上），该设置会隐藏，立方体留在左上角。

{{ui:workspace.viewCentredOnOpenArea}}（默认开启）让 3D 视图以右侧属性面板未遮挡部分的中心为中心。若以整个宽度为中心，模型会偏在中线左侧，线条会汇向面板后方的一点，因此即使视图没有倾斜，地平线也可能看起来是歪的。未选择任何对象时也会为面板保留位置，因此选择时视图保持不动；只有面板最小化、拖离或重新停靠时，视图才会平滑移动。此选择适用于此浏览器中的所有设计。

### 功能区：大小与按钮

{{ui:workspace.toolbarSize}} 让顶部功能区的按钮、其形状菜单、左侧视图栏和右侧属性面板变小或变大：{{ui:workspace.toolbarSizeSmall}}、{{ui:workspace.toolbarSizeMedium}}（一直以来的样子）或 {{ui:workspace.toolbarSizeLarge}}。小尺寸在笔记本电脑上给工作平面留出更多空间；大尺寸在大屏幕上或用手点击时更容易命中。使用大按钮时，如果窗口太窄，功能区会有更多的组各自折叠成一个按钮；只有这样仍放不下，或开启了 {{ui:editor.ribbonPin}} 时，各组才会排到第二行。尺寸在设置的{{ui:workspace.ribbon}}标签页中，保存在这个浏览器中，对所有设计生效。

{{ui:workspace.ribbonButtons}} 把你从不使用的组和按钮从功能区中移除。点击一个组打开它的列表：{{ui:workspace.ribbonGroupShown}} 移除整个组，按钮旁的勾选框只移除这一个按钮。{{ui:workspace.ribbonShowAll}} 把一切恢复。没有按钮的组会消失，其他组随之前移，一行就能放下更多功能区。

![工作区设置的功能区页面，列出了可以从功能区中取下的分组和按钮。](shot:settings-ribbon)

移除的内容只是不在功能区中：命令搜索（[[Ctrl]]+[[K]]）仍能找到它，它的快捷键仍能运行它。组旁边的箭头把它在列表中上移或下移，也就是在功能区中移动；{{ui:workspace.ribbonResetOrder}}会恢复原来的顺序。按钮旁边的箭头以同样方式在其组内移动它。“帮助”始终保留。“形状”组可以像其他组一样移动和移除；移除后，它的面板仍可从命令搜索打开。这个浏览器会记住你的选择，它也会写入 {{ui:workspace.exportSettings}} 的文件。它适用于 3D 编辑器；草图有自己的工具栏。在那里，只要 {{ui:editor.group.clipboard}} 和 {{ui:editor.group.history}} 在 3D 功能区中位于 {{ui:editor.group.shapes}} 之前，它们就排在最前面；移到 {{ui:editor.group.shapes}} 之后，它们就留在 {{ui:sketch.group.select}} 之后。

移除过按钮的组会在下边缘显示一个小箭头。把鼠标停在上面或点按它，这些按钮就在下方打开，可以直接使用。在折叠的组中，箭头位于打开的框的边缘。列表上方的{{ui:workspace.ribbonMore}}可以关闭箭头。整个移除的组没有箭头，简易模式也没有。

组列表中 {{ui:workspace.ribbonGroupShown}} 下方的 {{ui:workspace.ribbonFold}} 决定窗口放不下所有组时这个组怎么做。{{ui:workspace.ribbonFoldAuto}} 是默认设置：最少用到的组先折叠。{{ui:workspace.ribbonFoldAlways}} 让这个组即使在宽窗口中也折叠成一个按钮，占地很少，又随手可用。{{ui:workspace.ribbonFoldKeep}} 让它在其他所有组之后才折叠。{{ui:workspace.ribbonResetOrder}} 也会恢复这项选择。{{ui:editor.section.mirrorPattern}}、{{ui:editor.section.splitShape}}、{{ui:editor.section.edgesWalls}} 和 {{ui:editor.section.surface}} 是四个独立的组：每个都可以单独移动、折叠和移除。 列表顶部的{{ui:workspace.ribbonFoldAll}}一次折叠所有组，功能区保持简短，每个组在鼠标移上时打开；{{ui:workspace.ribbonUnfoldAll}}可撤销。

在功能区上也可以直接操作：右键单击组名（平板上长按）。菜单里可以设置该组如何折叠、向左或向右移动、从功能区移除，或打开{{ui:ribbonMenu.settings}}。移除的组可在设置中找回。简单模式没有此菜单。

{{ui:favorites.title}} 把你最常用的工具从各个分组集中到一处。右键单击功能区的按钮或形状库中的形状，选择 {{ui:favorites.add}}；在平板上则改为按住它片刻。上面列表中按钮旁的星号也能做到同样的事。收藏作为单独的分组位于 {{ui:editor.group.file}} 旁边。把它的名称向下拖入视图，收藏就会像测量栏一样作为工具栏浮动在视图上：第一个按钮将其折叠，拖动该按钮可移动它，在功能区上方松开则回到功能区。右下角的手柄决定并排放几个按钮，从一列到一行。把一个收藏拖到另一个上即可改变顺序（在平板上先按住它片刻，再移动它），也可以右键单击它。即使把按钮从它原来的分组中移除，收藏仍然保留。所有内容都保存在此浏览器中，并写入 {{ui:workspace.exportSettings}} 的文件。在设置的{{ui:favorites.title}}下取消勾选{{ui:workspace.ribbonGroupShown}}，收藏夹就会从功能区移除，浮动工具栏也会一并隐藏；形状库中的收藏仍然保留，已标记的条目也仍列在设置中。

### 外观：快速模式

{{ui:workspace.fastMode}} 用于较慢的电脑。它会关闭阴影、所有实体的边线和相机的惯性，并且只按屏幕分辨率绘制视图。你自己的设置会保留下来供以后使用，开启期间被覆盖的开关会显示 {{ui:workspace.offInFastMode}}。更多关于慢电脑的提速方法见下文“layerling 卡顿的时候”。

### 外观：工作区与草图的颜色

工作区的颜色在 {{ui:workspace.appearance}} 下设置：浅色主题的 {{ui:workspace.backgroundColor}} 和 {{ui:workspace.surfaceColor}}（深色主题保留自己的颜色），网格颜色则在 {{ui:workspace.workplane}} 下。每种颜色都是一个显示该颜色的按钮。点击后会打开一个小窗口，其中有色域、一行预设颜色、十六进制值输入框，以及一个把颜色恢复为 layerling 初始值的箭头。按 [[Enter]] 应用输入的十六进制值，点击窗口外也会应用。

草图视图有自己的颜色：{{ui:workspace.sketchBackground}} 用于纸张周围的窗口，{{ui:workspace.sketchPlateColor}} 用于网格下方的纸张，{{ui:workspace.sketchGridColor}} 用于网格，均针对浅色主题。{{ui:workspace.sketchGridMajorColor}}让草图的深色网格线使用单独的颜色；未设置时按网格颜色绘制。{{ui:workspace.sketchMatch}} 一键采用工作区的颜色，包括深色网格线的颜色。绘制草图时也可以打开设置窗口，新颜色会立即显示。

{{ui:workspace.classicLook}} 把工作区布置成 Tinkercad 的样子：白色地面、淡蓝色的毫米网格（每厘米一条较深的线）、黑色边线、来自上方的光以及柔和阴影。之后每个值仍可单独更改。这些初始值都是 layerling 一直以来的样子，哪种合适取决于你的显示器。

![外观下的设置：浅色主题的背景色和工作平面颜色，以及所有实体边线的开关。](shot:settings-appearance)

![深色配色方案下的编辑器。在右上角设置配色方案：跟随系统、浅色、银灰、深色或石墨。](shot:editor-dark)

### 外观：坐标轴箭头与边线

{{ui:workspace.showAxes}}（默认开启）在平台前左角画出三个箭头：**X** 为红色指向右，**Y** 为绿色指向后，**Z** 为蓝色指向上，与位置字段的计数方式一致。这就是 Tinkercad、CAD 程序和切片软件也采用的右手定则。工作平面位于面上时，它们会跟随该面。如果它们挡路，可以在这里关闭。只要箭头开着，网格的中心十字也会用它们的颜色：沿 X 的线是红色，沿 Y 的线是绿色，这样即使在小零件上也能一眼看出各轴的方向。草图中的两条零线也使用这些颜色。

{{ui:workspace.edgeLines}} 为每个实体绘制轮廓，颜色由 {{ui:workspace.edgeColor}} 决定（初始为黑色，与 Tinkercad 相同）：当深色彼此混在一起时会很有帮助。默认关闭，非常大的导入网格会被略过。

![三个开启了边线的深色实体：轮廓把它们区分开来。](shot:edge-lines)

{{ui:workspace.strongHoles}} 把孔画成更深的灰色、更不透明，并在周围加一条深色线。当孔在透明实体中难以找到时很有帮助。与边线不同，它在快速模式下仍然开启。

下方的{{ui:workspace.holeOpacity}}设置孔绘制得有多实，范围为 10% 到 90%。数值越低，越容易看出孔与实体相接的位置。默认为自动：52%，开启{{ui:workspace.strongHoles}}时为 72%；双击滑块即可恢复。

{{ui:workspace.holeColor}}用来替换尚未编组的孔的灰色。{{ui:workspace.holeColorBody}}用每个孔作为实体时的颜色来绘制它，{{ui:workspace.holeColorCustom}}则用你在{{ui:workspace.holeColorOwn}}中选择的颜色绘制所有孔。带颜色的孔周围始终有一条深色线，以免把它们当成透明实体，此时{{ui:workspace.strongHoles}}只会让孔更不透明。改变的只是视图，实体和导出的内容都不变。

{{ui:workspace.surfaceOpacityBelow}}只在从下方观察时让工作平面变淡：从100%（与从上方看相同）到只剩网格的0%。双击滑块可恢复为100。

{{ui:workspace.flushFaces}} 控制同一平面上表面的绘制方式。{{ui:workspace.flushFacesHatch}}（默认）在保持画面稳定的同时，用斜向剖面线标记所选实体与所有其他可见实体重叠的平面；曲面以及超过 20,000 个三角形的非常精细的网格会被跳过。{{ui:workspace.flushFacesCalm}} 使用同样细微的深度偏移，使孔洞、选中实体和未选中实体的共面表面在没有任何标记的情况下保持稳定不闪烁。{{ui:workspace.flushFacesFlicker}} 关闭深度偏移，使共面表面闪烁（具体效果因显卡和浏览器而异）。适用于此浏览器中的所有设计。当两个实体的面齐平时，点击该位置会选中较小的实体；只有孔会优先于它，没有孔时则是已选中的实体优先。那里显示的也是同一个实体（{{ui:workspace.flushFacesFlicker}}除外）。

### 外观：光照与阴影

{{ui:workspace.showShadows}} 打开或关闭投射阴影。两个滑块设定实体的受光方式。{{ui:workspace.shadowStrength}} 决定投射阴影的深浅，{{ui:workspace.shadeContrast}} 把光从均匀的环境光转向主光：偏向“强烈”时，背光面更暗、阴影更明显；偏向“柔和”时，整体更平。对比度拉到最高会非常强，背光面和阴影会变得很暗。{{ui:workspace.shadowSoftness}} 让阴影边缘变柔和而不是锐利。{{ui:workspace.lightAzimuth}} 让主光绕平台旋转（0° 从前方，90° 从右方），{{ui:workspace.lightElevation}} 把它抬高；90° 时它像 Tinkercad 那样位于平台正上方，阴影正好落在实体下方。{{ui:workspace.softLighting}} 让大部分光线来自你观察的方向，并随视图转动：没有哪个面会留在暗处，朝上的深色面也不再被照得发白。主光仍保留一点用于阴影，对比度滑块依然有效。如果光线放低后仍能看到明亮的反光，把 {{ui:workspace.lightElevation}} 抬到 90°：这时看起来就像 Tinkercad。{{ui:workspace.lightReset}} 恢复全部设置。

### 外观：工作平面上的测量

{{ui:workspace.showMoveDimensions}} 显示拖动时移动了多少，{{ui:workspace.showOriginDimensions}} 显示选中项到平台原点的距离，选中多个实体时也会显示。开启 {{ui:workspace.dimensionsAlwaysVisible}} 后，这些测量以及不在平台上的实体离平台的高度会一直可见，而不只在拖动时显示。选中转过的实体时，其角度会显示在工作平面上它的下方；{{ui:workspace.showRotationAngles}} 可关闭这一显示。更多内容见[测量与备注](chapter:measuring-and-notes)。

### 操作：选择与移动

{{ui:workspace.selectBeforeMoving}}：实体必须先被选中，下一次拖动才会移动它。当小孩或匆忙的手会碰到实体时，以及在触摸屏上，这很有用。

{{ui:workspace.frameByDirection}}：向右拖出的选框只选中完全位于其中的对象，向左拖出的选框则选中它碰到的所有对象（以虚线绘制），与 SketchUp 相同。

{{ui:workspace.doubleClickOpensSketch}} 决定双击拉伸出的草图是否会重新打开草图，与 Tinkercad 相同；{{ui:workspace.doubleClickOpensGroup}} 决定双击分组或捆绑是否会打开它进行编辑。{{ui:workspace.doubleClickCentersView}} 决定双击工作平面上的空白处是否会把视图移到该处。

{{ui:workspace.objectSnap}} 让形状的边和中心在拖动时吸附到其他形状；右下角的网格菜单有同样的开关。{{ui:workspace.cruise}} 让新形状挂在鼠标指针上，并落在其下方的面上，类似 Tinkercad 的 Cruise；关闭时，新形状出现在平台中央。更多内容见[选择与排列](chapter:select-and-arrange)。
{{ui:workspace.snapHighlight}}（网格菜单中为{{ui:inspector.snapHighlight}}）开启后，拖动或调整形状大小时，形状吸附到的每条线上会立起一块薄薄的透明板，整个面对齐的地方颜色更深。开启前默认关闭。

{{ui:workspace.pasteCentered}}：粘贴时把零件放在工作平面中央并一起放到平面上，而不是放在原处。适合从其他程序复制来的零件，它们可能落在离工作平面很远的地方。

{{ui:workspace.moveAlongShapeAxes}}：选中旋转或倾斜的形状时，方向键、拖动以及红色、绿色和上下控制柄会沿形状自身的轴移动它，而不是沿网格移动，粉色参考线会将它与以同样方式旋转的形状对齐。按住 [[J]] 则改为沿网格移动。

{{ui:workspace.showShapeWorkplaneWhileMoving}}：旋转或倾斜的形状沿自身的轴移动时（按住 [[J]]，或打开了{{ui:workspace.moveAlongShapeAxes}}），会显示一个与形状对齐的工作平面。它只是参考：工作平面和新形状放置的位置保持不变。

### 操作：鼠标与相机

{{ui:workspace.zoomSpeed}} 是一个从慢到快的滑块：滚轮和触控板缩放的速度；缩放按钮和按键仍保持自己的小步距。{{ui:workspace.panSpeed}} 同样是一个从慢到快的滑块：平移时视图跟随鼠标的速度；居中时你抓住的点会一直停在光标下。{{ui:workspace.cameraInertia}}：松开鼠标后，视图会继续转动或平移一小会儿并平缓减速。关闭后它会立刻停住，与 Tinkercad 和 Fusion 360 相同。

### 保存与导出

{{ui:workspace.stlAsDownload}}：Chrome 和 Edge 每次都会把 STL/3MF 写入同一个文件。打开此选项则改为普通下载：浏览器会为文件编号，name (1).stl、name (2).stl。

{{ui:workspace.lylAsDownload}}：在某些电脑上，Chrome 和 Edge 的保存窗口不会返回文件。打开此选项即可跳过它：导出 > LYL、[[Ctrl]]+[[S]] 和另存为都会把设计直接放进下载文件夹。

{{ui:workspace.confirmTabClose}}：设计打开时，关闭或刷新标签页会弹出浏览器自己的“离开网站？”问题。无论哪种方式，你的设计都会在每次更改后保存，所以这个问题只是提醒。措辞由浏览器决定。

### 外观：视图

{{ui:workspace.startInPerspective}}：编辑器随即以透视视图打开，而不是平面视图。

{{ui:workspace.startWithScrollbars}}：设计打开时即显示视图的滚动条。此设置随设计一起保存，也会随 {{ui:workspace.makeDefault}} 保存。

{{ui:workspace.showViewBar}}：关闭后，3D 编辑器中没有视图栏；草图保留自己的视图栏。测量工具也随之隐藏，除非开启{{ui:workspace.measureBar}}：这时它们位于单独的栏中，拖动箭头可移动，点击箭头可折叠。两项都保存在此浏览器中，而不是设计中。

{{ui:workspace.viewBarOpensOnHover}}：折叠的视图栏在鼠标停在其箭头上时展开，鼠标离开后不久再次折叠，除非正在使用它的某个工具。以这种方式展开时点击箭头，可使其保持展开。仅适用于鼠标；在触摸屏上，仍像以前一样轻点即可打开视图栏。

{{ui:workspace.showStepNotices}}：在合并等步骤之后，视图左上角会出现一条简短提示，说明刚才做了什么，并提供{{ui:shortcuts.undo}}。关闭后不再显示这些提示；需要你操作或报告问题的提示仍会出现，指向功能区中的{{ui:editor.tool.undo}}时仍会显示该步骤。

{{ui:workspace.showHoverHints}}：鼠标停在按钮、手柄或箭头上时出现的小标签。关闭后它们在任何地方都不再出现；问号和命令搜索（[[Ctrl]]+[[K]]）仍会说明各个工具。 关闭后，下方的{{ui:workspace.hoverHintsOffOnWorkplaneOnly}}会保留功能区、视图栏和窗口中的提示，只在 3D 视图和草图上方去掉它们。

{{ui:workspace.showToolCards}}：将鼠标停在工具上一秒，就会出现一张卡片说明它的作用，许多工具还配有图片。形状库中的形状和许多设置也有卡片。{{ui:interactiveHelp.title}}（[[Shift]]+[[F1]]）在点击后显示同样的文字和图片，平板电脑上也可以。

{{ui:workspace.viewCubeKeepsTurn}}：点击视图立方体的顶面或底面，或按 5 和 6 键，会正对下方或上方，并保留视图当前的旋转，取整到最近的 90°。如果你之前从右侧看打印平台，右侧会留在下方。关闭时（默认如此），前面总在下方。

{{ui:workspace.viewCubeLocksSideView}}：默认关闭。开启后，点击视图立方体的侧面或按 [[1]] 到 [[6]] 键会将视图以平面锁定在该侧面，直到按 [[Esc]]、点击锁图标或再次点击同一侧面解除。关闭时，转向该侧面后可立即自由旋转。适用于此浏览器中的所有设计。

{{ui:workspace.startView}} 设定新设计打开时的角度，也是 {{ui:camera.home}} 返回的角度。把视图转动、缩放到你喜欢的样子，然后点击 {{ui:workspace.startViewUseCurrent}}；{{ui:workspace.startViewStandard}} 恢复通常的右前方视图。它对此浏览器中的所有设计都有效。再次打开的设计仍按你离开时的样子打开。

{{ui:workspace.overhangAngle}} 是在可见性菜单中打开“显示悬垂”时，一个面被视为悬垂的起始角度：这些面会以红白斜线标示。30° 偏保守，70° 依赖良好的打印冷却；45° 是常用的起点。显示时，视图下方的一行会写出最陡的悬垂，以及有多少 cm² 需要支撑。

{{ui:workspace.booleanTriangleLimit}} 限制导入网格在切割、合并或相交时允许的三角形数量，因为这些计算在你的浏览器中完成。超过上限的网格不会被处理；请先简化网格，或者如果电脑承受得住，就提高上限。上限过高可能让编辑器卡住几秒。

### 测量：单位、比例与吸附步距

在 {{ui:workspace.measurement}} 下，你可以设置 {{ui:workspace.units}}，即测量显示所用的单位（{{ui:workspace.scale}}：公制为毫米、厘米或米，英制为英寸或英尺）、数字显示的小数位数（{{ui:workspace.accuracy}}）、移动和调整尺寸时吸附的 {{ui:workspace.snapGrid}}，以及 {{ui:workspace.customSnapGrids}} 下自己的吸附步距。

在设置的 {{ui:workspace.measurement}} 下设置 {{ui:workspace.units}}。使用 {{ui:units.imperial}} 时，layerling 会把所有测量显示为英寸——形状上、属性面板中、卷尺和标尺上都是如此。吸附网格随后提供从 1/64 到 1 英寸的步距，平台的网格也按英寸绘制（1/8 到 1 英寸，默认 1/4 英寸），每个整英寸处有一条更粗的线（网格为 1 英寸时，则在每个整英尺处）。在 {{ui:workspace.inchFormat}} 下，你可以选择英寸显示为像 Tinkercad 那样的分数（1 5/8，四舍五入到 1/64 英寸），还是显示为小数（1.625），小数位数由 {{ui:workspace.accuracy}} 设定。两种写法都能输入，包括“1 5/8”。在毫米和英寸之间快速切换的方法是属性窗口底部 {{ui:inspector.snapGrid}} 旁的小开关 **mm | in**（当设计中包含积木或使用 **stud** 单位时，还会出现第三个按钮 {{icon:BrickUnitIcon}}）：它会像设置一样改变单位、平台的网格和吸附步距，且只作用于当前设计。

在同一处的 {{ui:workspace.customSnapGrids}} 下，可以添加自己的吸附步距：一个名称和一个以毫米为单位的大小，例如用“Pin pitch 2.54 mm”表示 DIP 芯片、排针和洞洞板孔的间距，或用 19.05 mm 的“MX Key Unit”表示键盘按键的间距。吸附步距菜单随后会提供该尺寸的整份、一半和四分之一（1 ×、½ × 和 ¼ ×），因此形状可以按一个间距、半个间距或四分之一个间距移动。如果你只想要该尺寸本身，取消勾选旁边的 {{ui:workspace.customSnapGridParts}}；菜单就只剩这一个步距。自定义步距随设计保存，也会随 {{ui:workspace.makeDefault}} 一起保存。菜单在标准步距之后按列表顺序列出它们：拖动前面的手柄来移动某个步距，用手柄旁的箭头上下移动，或用 {{ui:workspace.customSnapGridSort}} 一次性按从小到大排列。

{{ui:workspace.browserBackLeaves}}：浏览器的后退按钮会从设计返回起始页。如果可倾斜滚轮或鼠标侧键让你意外退出设计，请关闭；之后后退会让设计保持打开，主页按钮仍可离开。按住中键移动视图时，无论此设置如何，后退都会被忽略。

{{ui:workspace.cornerRulerColor}}：直角尺的各臂、刻度和手柄会使用这种颜色，对此浏览器中的每个设计都有效。如果没有自选颜色，它们在浅色主题中为棕色，在深色主题中为橙色；颜色面板中的圆形箭头可恢复这一状态。

{{ui:workspace.startWithCornerRuler}}：此浏览器中的每个新设计都会在原点自带一把直角尺，见 [测量与备注](chapter:measuring-and-notes)。已有的设计保持不变；你从某个设计中移除的直角尺也不会再出现。下方的 {{ui:workspace.startCornerRulerPlace}} 可选 {{ui:workspace.startCornerRulerPlace.origin}} 或 {{ui:workspace.startCornerRulerPlace.plateCorner}}：直角尺随后覆盖设计的构建平台，角位于左前方。

### 工作平面：平台与打印机

{{ui:workspace.printer}} 把工作平面调整为打印机的打印平台大小，并标出超出边界的实体，见[打印](chapter:printing)。{{ui:workspace.showPlateLabels}} 在平台上写设计的名称，选择打印机后还会写上打印机名称和成型体积。

{{ui:workspace.printerPlay}}是在你的打印机上，打印出的销钉要能在打印出的孔中转动所需的每侧余量。{{ui:workspace.fitTestMake}}会把用来测量它的配合测试件放到平台上；之后新的盖子、螺母、螺纹孔和其他相互配合的形状的间隙、{{ui:editor.tool.split}}的连接件以及间隙检查都以它为起点，见[打印](chapter:printing)。它保存在这个浏览器中，而不是设计里。

{{ui:workspace.size}} 给平台设定自定义尺寸，用 {{ui:workspace.width}} 和 {{ui:workspace.length}}，单位为毫米或你选择的单位。网格始终穿过原点，所以无论平台多大，较粗的线都位于坐标轴上。

### 工作平面：网格

{{ui:workspace.showGrid}} 显示或隐藏平台上的网格。{{ui:workspace.gridBlockSize}} 设定网格线的间距，{{ui:workspace.gridMajorEvery}} 设定较深的线每隔 5 个还是 10 个网格步距出现；{{ui:workspace.gridMajorColor}} 给这条线单独的颜色，平台边框也会采用，{{ui:workspace.showAxes}} 关闭时中心十字也会采用；{{ui:workspace.gridColor}} 是普通网格线的颜色。

放大时网格的每条线都会变宽，与 Tinkercad 相同，缩小时也保持可见。如果觉得太粗，关闭 {{ui:workspace.gridLinesGrow}}，线条在任何缩放下都保持一个像素宽，与草图中一样。

如果网格消失了，比如因为颜色被设成了与平台相同，{{ui:workspace.workplane}} 区域末尾的 {{ui:workspace.resetGrid}} 会把它的可见性、颜色、间距和线宽恢复为标准值，这里的设置以及用 {{ui:workspace.makeDefault}} 保存的默认值都会恢复。

### 形状默认值

在 {{ui:workspace.shapeDefaults}} 下，用 {{ui:workspace.shape}} 选择一种形状，并设定添加它时的初始状态：颜色、宽度、长度和高度。颜色与形状属性中 {{ui:inspector.saveDefaults}} 保存的相同。{{ui:workspace.useAppDefaults}} 把该形状恢复为程序的初始值。有各自设置的形状会在 {{ui:workspace.shapeDetails}} 下显示这些设置。这些值只作用于新形状，不作用于已经在平台上的形状。{{ui:workspace.customLimit}} 为控制柄和属性可以把该形状做到多大设定你自己的上限；留空则保留通常的限制。

### 保存的历史记录

在 {{ui:workspace.history}} 下，滑块 {{ui:workspace.savedHistory}} 设定保存或重新打开设计后，有多少已完成的操作仍可用于撤销。每个设计默认保留 100 个操作。降低上限会永久丢弃该设计较早的撤销步骤。

## layerling 卡顿的时候

layerling 在你的浏览器中计算并绘制一切。因此在较旧的电脑上、显卡较弱时，或在多块大屏幕上，视图可能会显得迟缓。以下方法有帮助：

- **{{ui:workspace.fastMode}}**：{{ui:workspace.appearance}} 下的快速模式会立即关闭所有让视图开销很大的效果：阴影、所有实体的边线和相机的惯性。它还只按屏幕自身分辨率绘制视图，在高分辨率屏幕上像素最多减少到四分之一。你自己的设置会保留，一关闭快速模式就重新生效。
- **相机会继续转：** 转动后松开鼠标时，视图会继续转一小会儿并平缓减速。这是有意为之，不是卡顿。如果你习惯了 Tinkercad 或 Fusion 360，可在 {{ui:workspace.controls}} 下关闭 {{ui:workspace.cameraInertia}}，视图会立刻停住。
- **单独关闭各项：** 不用快速模式，也可以只关闭 {{ui:workspace.showShadows}} 或 {{ui:workspace.edgeLines}}。
- **使用显卡：** 在 Chrome 中打开 `chrome://gpu`（Edge 中为 `edge://gpu`）。在“WebGL”旁边应显示“Hardware accelerated”。如果显示“Software only”，说明浏览器设置中的硬件加速已关闭。在 Windows 上，还可以在“设置”→“系统”→“显示”→“图形”中为浏览器选择“高性能”，让它使用真正的显卡，而不是处理器中较弱的显卡。
- **简化大型导入网格：** 包含几十万个三角形的模型会拖慢任何视图。精简方法见文件一章中的“简化导入的网格”。
- **关闭其他标签页：** 每个打开的 layerling 标签页和其他 3D 页面都共用同一块显卡。
