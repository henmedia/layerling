---
title: 安装为应用、离线使用与自托管
summary: 像普通程序一样启动 layerling，即使没有网络也可以，以及在自家电脑上运行它的方法。
---

## 安装为应用

layerling 可以像普通程序一样安装。安装后它会有自己的图标和窗口，没有地址栏。首次访问之后，即使**没有网络**也能启动。你的设计保存在自己的电脑上。值得安装：应用启动更快，因为不必每次都重新加载；它无需联网即可使用，还能减轻服务器负担。你不会有任何损失，layerling 仍会在有新版本时通知你。 这也能保护你的设计：Mac、iPhone 和 iPad 上的 Safari 会清除七天未访问的网站所存储的数据，但不会清除已安装应用的数据。

第一次使用时，layerling 会在后台保存离线副本（约 100 MB）。保存完成后，右下角的卡片会显示 {{ui:offlineReady.title}}。第一次断开网络前请等它出现。界面语言中，离线副本包含英语和你在这里使用的语言；其他语言只要在联网时选择一次，之后离线也能使用。

如果你的浏览器支持，起始页上会出现带 {{ui:installHint.install}} 的提示。否则：

- **Chrome 和 Edge：** 点击地址栏右侧的安装图标，或在浏览器菜单中选择“安装为应用”。
- **Mac 上的 Safari：** “文件”菜单 →“添加到程序坞”。
- **iPhone 和 iPad 上的 Safari：** 分享图标 →“添加到主屏幕”。
- **Firefox：** 在 Windows 上，从版本 143 起，点击地址栏右侧的“将标签页添加到任务栏”图标；隐私窗口中没有该图标。你的设计保持不变。在其他系统上，layerling 仍可在标签页中离线启动。

起始页上的提示可用 {{ui:installHint.dismiss}} 关闭。在 Chrome 或 Edge 中再次启动已安装的应用时，会把已打开的窗口带到前台，而不是再开一个。

在电脑上，Chrome 或 Edge 中安装的 layerling 还会注册为 `.lyl` 文件的程序：在文件管理器中双击设计，即可在 layerling 中打开，[[Ctrl]]+[[S]] 会保存回该文件。对 `.stl` 和 `.3mf` 文件也是如此，它们会像起始页的 {{ui:dashboard.importGeometry}} 一样作为新设计打开。要将 layerling 设为它们的默认程序，请在“打开方式”中选择它并让系统始终使用。在 Android 上这行不通，那里的浏览器不为已安装的 Web 应用提供文件关联；请在起始页用 {{ui:dashboard.importGeometry}} 打开设计。

## 更新

当有新版本时，layerling 会在起始页显示。通过 {{ui:dashboard.updateBannerLink}} 可以查看变更内容。版本号位于右下角。在 layerling.com 上，重新加载页面后便使用新版本。运行在你自己电脑上的副本则会改为显示 {{ui:dashboard.updateBannerLocalLink}}：关闭“layerling server”窗口，再通过“Start layerling”重新启动 layerling，它就会自动获取更新。

在 layerling.com 和其他 Web 服务器上，已打开的页面会自行发现更新。它会不时向服务器询问版本，当你回到该标签页时也会询问；如果它需要的某个程序文件消失了，则立即询问。若期间安装了新内容，右下角的卡片会提示并列出新内容。{{ui:newVersion.reload}} 会先把当前打开的设计写入浏览器，然后重新加载页面；设计会按你离开时的样子恢复。{{ui:newVersion.later}} 会让卡片推迟 15 分钟。请尽快重新加载：停留在旧版本的页面可能加载新版本中不匹配的部分。这种情况已经发生时也会出现同一张卡片：CAD 工作进程只在首次需要时加载，它们会说明自己来自哪个构建；如果不是页面自身的构建——更新之后，或使用了旧版本的存储副本——卡片会要求重新加载，以免两者互相误解。

layerling 在多个标签页中打开时，它们会互相照应：如果另一个标签页已在运行较新版本，旧标签页底部会出现提示，请你重新加载它。如果同一个设计在两个标签页中打开，两者都会警告，因为它们会自动保存并相互覆盖。如果已有一个标签页打开，你又在另一个标签页中打开 layerling，新标签页会建议在旧标签页中继续，并主动提出关闭自己。如果你确实想要两个标签页，比如并排查看两个设计，请在那里点击 {{ui:tabs.keepHere}}。本指南也会在单独的标签页中打开：当 layerling 在旁边打开时，其右上角的按钮显示为“返回编辑器”，点击会关闭指南，而不是再开一个编辑器。

## 语言与外观

在右上角从语言列表中选择语言。旁边的配色方案提供 {{ui:theme.short.system}}（跟随操作系统）、{{ui:theme.short.light}}、{{ui:theme.short.silver}}、{{ui:theme.short.dark}} 和 {{ui:theme.short.graphite}}，一种中性的深灰色。

如果只需要几种语言，列表末尾的{{ui:common.languageChoose}}只保留你勾选的语言；{{ui:common.languageShowAll}}可恢复全部。

## 自行运行

layerling 是自由软件（AGPL-3.0），可以运行在你自己的电脑或服务器上，例如工坊、俱乐部或学校。有几种方式，见 [GitHub 上的 README](https://github.com/henmedia/layerling/blob/main/README.zh-cn.md#快速上手)：

- **Windows 快速开始：** 在 PowerShell 中输入一行命令即可安装全部内容，并在桌面放置快捷方式。当 layerling 已在运行时，再次双击不会启动第二个服务器，只会打开页面。
- **Docker：** 适用于 NAS 设备和家用服务器，无需安装 Node.js。每个版本都提供现成镜像 `henmedia/layerling`（Docker Hub，也在 `ghcr.io/henmedia/layerling`），支持 amd64 和 arm64；`docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` 可启动它，在 NAS 上可在容器管理器的镜像仓库中搜索。卷 `layerling-thumbnails` 能让起始页的预览图在更新后保留；没有它，每次重新创建容器后预览图都会缺失，直到你打开相应设计。
- **静态导出：** 结果是普通文件，任何 Web 服务器都能提供。它们应位于地址根目录（`https://layerling.example.com/` 或 `http://192.168.0.5:8080/`），不能放在子文件夹中，也不能从磁盘直接打开；具体步骤见 README。如果 `index.html` 旁边有可写文件夹 `store`，并且服务器装有 PHP，它还会成为设计的共享存储。

用于 AI 助手的 MCP 桥接只存在于开发服务器中，或存在于你自己托管并开启了它的副本中，见[用 AI 构建](chapter:ai-with-mcp)。

## 在学校和课堂中使用 layerling

layerling 无需账户，也无需注册，班级可以直接在浏览器或已安装的离线应用中立刻开始上课。内置班级代码、学生登录或教程完成清单并非 layerling 的设计目标，但它的设置和服务器选项足以覆盖常见的课堂环境：

- **熟悉的操作与精简的工具栏：** {{ui:workspace.classicLook}} 会设置与 Tinkercad 相同的白色工作平面、毫米网格、边线和顶部光照，{{ui:workspace.selectBeforeMoving}} 则能防止误拖动。对于低年级班级，{{ui:workspace.simpleMode}}（以 `?mode=simple` 结尾的链接，或在服务器上设置 `LAYERLING_SIMPLE_MODE=always`）会把功能区和形状库精简为核心工具、放大按钮，并移除起始页上的外部链接。在自托管服务器上，`LAYERLING_EDITOR_PROFILE` 还能按班级定制功能区中的具体工具和默认值。
- **起步设计与课堂说明：** `.lyl` 文件不仅包含 3D 实体及其历史记录，还能携带固定在工作平面或零件上的[备注](chapter:measuring-and-notes)，以及[{{ui:editor.attachments}}](chapter:files-and-saving)（`.md`、`.txt`、图片或 PDF 格式的练习单）。你可以把做到一半的起步 `.lyl` 文件发给学生打开，或者放进共享服务器文件夹，让学生选择 {{ui:dashboard.openCopy}}，这样每个人都在自己的副本中操作而不会改动模板。
- **校园网或服务器上的集中存储：** 在浏览器存储会重置或学生经常换座位的机房公用电脑上，使用 `LAYERLING_SHARED_PROJECTS_DIR` 和 `LAYERLING_NEW_DESIGNS_ON_SERVER=always` 运行 layerling（见 [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)），让 {{ui:dashboard.newOnServer}} 保持锁定开启，使每个设计都作为 `.lyl` 文件保存在服务器上。
- **按学生分设文件夹与教师审阅：** 在受信任的教室局域网中，共享服务器文件夹下按班级或学生建立子文件夹后，有人需要帮助时，教师可以直接从起始页打开任意设计。如果希望学生登录并只看到自己的文件，可在 layerling 前面部署带身份验证的反向代理（HTTP Basic Auth 或学校单点登录，如 Authelia、oauth2-proxy 或 Cloudflare Access）并设置 `LAYERLING_USER_HEADER`：每位学生都会拥有隔离的 `.users/<user>/` 文件夹，而教师可以在服务器目录中查看、拷入或打开任意 `.users/<user>/*.lyl` 文件。
- **教师访问：** 在 `LAYERLING_TEACHERS` 中填写教师的登录名，用逗号分隔（例如 `LAYERLING_TEACHERS=teacher@school.org`）。之后他们的服务器标签页会显示一个 {{ui:shared.studentsFolder}} 文件夹，里面是所有学生的文件夹，只读：打开学生的设计会在教师自己的文件夹中创建副本，学生的文件保持不变。
- **现成的班级工具：** [classling](https://github.com/ProggroP/classling) 是一个独立项目（AGPL-3.0），不属于 layerling，我们也没有测试过。教师用代码创建班级，学生用班级代码和昵称登录，无需电子邮件，教师可以分发起始设计并查看所有人的作品。它运行在普通 PHP 主机上，位于未修改的 layerling 导出之前，并使用 `LAYERLING_USER_HEADER` 和 `LAYERLING_TEACHERS`。

## 帮助与反馈

- 在编辑器中，{{ui:editor.group.help}} 区域包含 {{ui:editor.guide}}，其中有最重要的操作和[键盘快捷键](chapter:shortcuts)总览。快速指南的每一节都有一个问号，点击可跳转到此处对应的章节。快速指南顶部的 {{ui:guide.fullGuide}} 会打开本指南；命令搜索（[[Ctrl]]+[[K]]）也能找到它。

![编辑器中的快速指南。顶部列出他人的视频，每一节都带有问号。](shot:quick-guide)

- 欢迎在[论坛](https://forum.drucktipps3d.de/forum/board/127-layerling/)和 [GitHub](https://github.com/henmedia/layerling/discussions) 上提出问题、愿望和问题报告。
- 哪个版本有哪些变化，见发行说明，位于起始页和编辑器的底部。
