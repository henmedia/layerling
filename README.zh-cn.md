<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="layerling 标志">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">面向 3D 打印的简易 3D CAD</h3>
        <p align="right">
          看得见的 CAD：无需任何基础，直接用实体搭建，结果依然精确。在浏览器里完成，无需账号。
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="GNU AGPLv3 许可证" src="https://img.shields.io/badge/license-AGPLv3-663399"></a>
    <img alt="无需账号" src="https://img.shields.io/badge/no%20account-nothing%20to%20sign%20up%20for-dd7906">
    <img alt="专为 3D 打印打造" src="https://img.shields.io/badge/made%20for-3D%20printing-ff9e2c">
    <a href="#layerling-mcp-skill"><img alt="可由 AI 驱动" src="https://img.shields.io/badge/AI--drivable-MCP%20server-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.cs.md">Čeština</a> · <a href="README.da.md">Dansk</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.hu.md">Magyar</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.nb.md">Norsk</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-br.md">Português (Brasil)</a> · <a href="README.pt-pt.md">Português (Portugal)</a> · <a href="README.ro.md">Română</a> · <a href="README.sl.md">Slovenščina</a> · <a href="README.fi.md">Suomi</a> · <a href="README.sv.md">Svenska</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.he.md">עברית</a> · <a href="README.ar.md">العربية</a> · <a href="README.th.md">ไทย</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <strong>简体中文</strong> · <a href="README.zh-tw.md">繁體中文</a></p>
</div>

<p align="center">
  <img src="docs/media/ready-to-use.webp" width="800" alt="用 layerling 制作的六样东西：Gridfinity 盒子、带盖的 Raspberry Pi 外壳、齿轮与螺丝和弹簧、积木与人偶、砖房、两个花瓶">
</p>

<p align="center"><em>这些全都是在 layerling 中制作的</em></p>

<p align="center"><a href="https://layerling.com/guide/zh-cn/index.html"><strong>用户指南</strong></a>，一步步说明并配有图片</p>

## 适合谁用

你有一台 3D 打印机。你想要的是一个能装上去的零件，而不是一份 CAD 职业。即使你从没用过 CAD 软件，layerling 也很容易学会。你不必从平面图纸和一串约束开始：把实体放到平台上，拼在一起，挖出孔，看着零件在眼前成形。

<p align="center">
  <img src="docs/media/four-steps.webp" width="800" alt="四步从方块到盒子：方块、圆角、抽壳并分格、带文字的盖子">
</p>

你很少需要从零开始：螺纹、盖子、外壳零件、Gridfinity 盒子、积木等许多东西都已备好，只需设成你的尺寸。其他的一切，有草图、圆角和抽壳。几何体始终保持精确，并可导出为 STEP。它不是完整的 CAD 套件：没有参数化时间线，也没有装配体。正因如此，它才简单。

免费，无需账号，无需安装：打开 **https://layerling.com/** 就能开始建模。你的设计留在自己的浏览器里——如果你自己运行副本，则留在你自己的服务器上。

你也可以**自己运行它**：把它安装成应用（之后没有网络也能启动），或者在 Windows、NAS 或家用服务器上托管自己的副本——见[快速上手](#快速上手)。

## 它能做什么

- **现成可用** – 一百多种形状和工具，都可以按你的尺寸来做：
  - **收纳**：Gridfinity 盒子和底板，用于长孔洞洞板的挂钩、盒子和杯子，openGrid，法式挂条，根据照片制作的工具内衬。
  - **外壳与电子**：Raspberry Pi 等各种开发板，USB、HDMI 和网络接口开孔，风扇，步进电机，螺丝柱，卡扣，盖子，孔阵列。
  - **机械**：螺纹、螺钉和螺母，齿轮，带轮，轴承，弹簧，铰链，拖链，工字梁和带槽型材。
  - **玩具与手工**：与你已有积木相配的积木和人偶，弹珠轨道，柔性人偶，拼图，饼干模具和浇铸模具。
  - **模型制作**：门、窗、屋顶、楼梯和砖墙。
  - **装饰与标牌**：花瓶、灯罩、相框、宝石、表面纹理、名牌、二维码、盲文。
- **从简单的形状开始** – 把形状拖到平台上，变成孔，分组、对齐、吸附到其他零件，按住 Alt 拖动复制。需要时输入精确的尺寸和位置，可以在任意面上设置工作平面，也能把形状放到斜面上。对象很多时，可以用文件夹整理对象列表。
- **处理边缘** – 对任意边倒角或圆角，也可以做凹圆角、两面不同尺寸的圆角，或沿边添加装饰线条，之后还能修改或移除。几何体始终保持精确。
- **绘制与造型** – 带有精确长度和角度的草图，可拉伸、旋转、扫掠或放样成实体；照片可以描成线条。把实体抽壳成均匀的壁厚，在平面处分割或拉长，还有偏移、冲孔、凸包、融合、转接件、布尔交集。
- **严丝合缝的零件** – 螺纹（公制、UNC/UNF/UNEF/8-UN、G 和 NPT）、螺钉、螺母和螺纹孔，用于热熔嵌件和磁铁的孔，卡扣式、锁扣式或带密封圈的盖子，原位打印铰链和拖链，齿轮（包括蜗杆和喉形蜗轮传动），GT2/HTD/T5/AT5、V 型槽和绳轮（可选止推环或滚珠轴承座），以及打印前的间隙检查，还可先打印一个小的配合试件。
- **把打印做好** – 230 多种打印机的打印板，一个设计可用多块打印板，悬垂会被标出，打印检查能发现薄壁和悬空零件，支撑肋，以及用于多色打印的上色。
- **导入与导出** – 导入 STL、OBJ、3MF、STEP、SVG 和 DXF，并把下载的网格转成精确实体。导出带颜色的 STL、3MF 和 OBJ，以及 STEP、SVG、DXF 和 1:1 的 PDF 图纸。还可以把模型旋转一圈保存为视频或 GIF 动图，方便展示，也可以让各零件分开展示。
- **按你的方式工作** – 28 种语言，毫米或英寸，鼠标按键与切片软件一致，3D 鼠标，平板和手写笔，命令搜索（Ctrl+K），自定义按键和功能区，以及适合课堂的简易模式。

**[layerling 的全部功能](https://layerling.com/guide/zh-cn/features.html)** – 完整的列表和每一个选项，都在用户指南里。

**[全部形状及其设置（PDF）](https://layerling.com/downloads/layerling-shapes-zh-cn.pdf)** – 形状库中的每个形状及其全部设置、取值范围和作用。

> **AI 可以和你一起建模。** layerling 自带 MCP 服务器。Claude、Codex、Antigravity 之类的 AI 客户端能看到打开的
> 编辑器并在其中操作，你看着它完成：添加形状、修改尺寸、倒圆角、读回场景。它在你自己运行的副本上使用；
> 在 layerling.com 上，AI 连接是关闭的。设置方法见 [layerling MCP Skill](#layerling-mcp-skill)。最简单的
> 方法：把这个项目的链接发给你的 AI 助手，请它把一切都设置好。

### 从 Tinkercad 过来？

你会认出所有东西：平台、实体与孔、分组与取消分组、捆绑（Ctrl+B）、按住 Alt 拖动复制、像 Cruise 那样把形状放到面上——在设置里点一下，工作区看起来也和 Tinkercad 一样。layerling 新增的功能列在上面。

### 视频

由他人制作，不是本项目出品：

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) – HL ModTech（英语）。一位 Tinkercad 用户的播放列表，目前包含约 23 分钟的 layerling 概览（在浏览器中免费使用、对 Tinkercad 加以扩展的 CAD）、对其功能的深入介绍，以及关于打印螺纹的简短更新。
- [Layerling – Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) – Making Layers（英语）。一个关于 layerling 的系列，目前包含“Tinkercad alternative / upgrade? Introducing Layerling!”——面向从 Tinkercad 转来的用户的概览，以及讲解草图工具的“Layerling Sketch Tools!”。
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) – TECHNOBENTO（英语）。一个关于 layerling 的播放列表，目前包含“A new way to sketch in Layerling”。
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) – Printology（英语）。一个关于 layerling 的播放列表，目前包含“I'm 100% In on Layerling - The Next Big Free CAD”和“Layerling Features That Blow Tinkercad Out Of The Water”。
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) – Maker Mates Studio 3D Printing（英语）。一位 Tinkercad 用户试用 layerling，并对两者进行比较。
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) – Print N Repeat（英语）。一个关于 layerling 的播放列表，目前包含“The EASIEST Way to Design Hinges in Layerling”和“The EASIEST Way to 3D Model Threads!”。
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) – 3D BOE（德语）。一个德语播放列表，适合入门和练习：基础操作与抽壳，以及分步讲解的项目，例如带盖、铰链和卡扣的盒子、带旋盖的瓶子、钥匙扣、国际象棋棋子和饼干模具。
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) – Oficina 3D Maker（葡萄牙语）。一个葡萄牙语入门播放列表，目前有五个视频：3D 建模的第一步、在浏览器中认识 layerling、制作花瓶、空心壁、盖子和倒角，以及分组与孔阵列。
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) – Random Maker（西班牙语）。一个西班牙语播放列表，从初次接触 layerling 到完整项目：它与 Tinkercad 有何不同、逐项对比，以及如何在两者之间迁移项目。
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) – Fulcro 1900（西班牙语）。一个 layerling 项目播放列表，目前包括把 layerling 介绍为比 Tinkercad 更完整的免费工具、桌面配件（三个模型）、手机壳，以及螺杆、螺母和螺钉。
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) – Werkplaats Marc（荷兰语）。一个关于 layerling 的播放列表，目前包含面向 Tinkercad 用户的初探（“Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360”）和草图教程：描摹照片、旋转和沿路径扫掠（“Schetsen Uitgelegd”）。
<!-- videos:end -->

## 快速上手

最省事的方式是使用托管版本。无需安装，无需注册——打开就能建模：

**https://layerling.com/**

本节其余内容讲的是运行你自己的副本：在自己的电脑上，或在工作室里一台大家用浏览器访问的机器上。无论应用从哪里提供，都不会向任何其他人发送数据：设计留在创建它的浏览器里（或你自己设置的服务器文件夹中），导出文件直接下载到使用者自己的电脑。

### Windows 快速上手

从没用过终端？在一台还没安装任何东西的 Windows 11（或当前版本的 Windows 10）电脑上，打开
**PowerShell**（在开始菜单里搜索即可，不需要管理员权限），粘贴下面这一行：

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

如果缺少 Git 和 Node.js，它会安装；然后把 layerling 下载到 `%USERPROFILE%\layerling`，并在浏览器中打开
`http://127.0.0.1:3000/`。使用 layerling 时请让 PowerShell 窗口保持打开；在该窗口按 `Ctrl+C` 即可停止。

想**更新** layerling 时，再运行同一行命令——它会发现已有文件夹，改为拉取最新版本，而不是重新下载一遍。脚本本身位于
[`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1)，运行前你可以先读清楚它到底做什么，也可以把它下载下来
在本地运行，而不是通过管道交给 PowerShell。

#### 之后再次打开

上面的一行命令还会在桌面留下一个名为 **“Start layerling”** 的快捷方式。以后想再次打开 layerling，双击它即可——
不用 PowerShell、不用重新安装、不用重新下载，服务器会启动，浏览器会自动打开。它还会**先更新 layerling**
（当文件夹里没有你自己的改动时），并且只在服务器真正就绪后才打开浏览器。它的窗口会显示更新检查的结果，例如 “layerling is up to date - version 1.183.0”。如果 layerling 已经在运行，它不会启动
第二个服务器，也不会在运行中的副本背后更新——只是打开页面。想把 layerling 放在别处，比如另一个硬盘？把想要的文件夹
传给脚本：

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

如果你的快捷方式是由旧版脚本创建的，再运行一次一行命令；它会用新的快捷方式替换旧的。

更想手动操作？打开 PowerShell 并运行：

```powershell
cd -LiteralPath "$env:USERPROFILE\layerling"
npm.cmd run dev
```

然后自己打开 `http://127.0.0.1:3000/`。无论哪种方式，在该窗口按 `Ctrl+C` 都能停止。

### macOS 快速上手

在 Mac 上打开 **终端**（Terminal）应用（按 Cmd+空格，输入 `Terminal`，按回车），然后粘贴这一行：

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

它需要 Git 和 Node.js 22.18 或更新版本。如果缺少其中之一，脚本会说明需要安装什么（macOS 会在窗口中提供带 Git 的开发者工具，Node.js 可从 [nodejs.org](https://nodejs.org) 下载安装程序；装有 Homebrew 时脚本会自行安装），然后停止，你可以再次运行同一行。之后它会把 layerling 下载到 `~/layerling`，在桌面上放一个 **"Start layerling"**，并在浏览器中打开 `http://127.0.0.1:3000/` 上的 layerling。使用 layerling 时请保持终端窗口打开；在该窗口按 `Ctrl+C` 即可停止。

想要**更新**时再次运行同一行即可：现有文件夹会保留，启动 layerling 时会先拉取最新版本。脚本位于 [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh)，运行前可以先看看它做了什么。换一个文件夹：`LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh`（先下载脚本）。它还没有在真实的 Mac 上试过；如果出了问题，请在讨论区告诉我们。

### Docker

想在电脑、NAS（Synology、Unraid 等）或家用服务器上运行 layerling 又不想安装 Node.js，可以使用 Docker Hub 上现成的镜像
**`henmedia/layerling`**（**`ghcr.io/henmedia/layerling`** 也是同一个镜像）。每个版本都会以版本号和 `latest` 发布
amd64 与 arm64（树莓派、ARM NAS）镜像。应用监听 **3000** 端口。

第一次用 Docker？[一步步在 Docker 中运行 layerling（英文）](docs/docker/en/docker-step-by-step.md) 从零开始，适用于 Windows、macOS 和 Linux：安装 Docker、启动 layerling，并把设计作为文件保存在电脑上的一个文件夹里。

最快的方式是一条命令：

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`-v` 选项会把起始页的预览图片保存在名为 `layerling-thumbnails` 的 Docker 卷里，让它们在更新后仍然存在；不加这个选项，
图片就在容器内部，每次重新创建容器都会丢失（设计本身不受影响：它们保存在浏览器或服务器文件夹中）。在有容器管理器的 NAS 上
（Synology Container Manager、Unraid、Portainer），在其注册表（Docker Hub）中搜索 `henmedia/layerling`，
或输入 `henmedia/layerling:latest`，映射 3000 端口，并为 `/app/.codex/project-thumbnails` 添加一个卷。要更新，
重新拉取镜像并重新创建容器（或让 Watchtower 代劳）。
在 **Unraid** 上，layerling 也已上架应用商店（Community Applications）：搜索 “Layerling”，点几下即可安装；
由 [jbat66](https://github.com/jbat66/unraid-templates) 维护的模板会直接把服务器存储设在 Unraid 共享文件夹上。

镜像标签是纯版本号，**不带 “v”**：`ghcr.io/henmedia/layerling:1.42.0`，而 GitHub 发布版本叫 `v1.42.0`。
拉取只会获取新镜像；已经存在的容器仍会运行旧镜像，直到它被删除并重新创建：

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' layerling` 会显示容器实际运行的版本。如果你为服务器存储挂载了文件夹，请再加上同样的 `-v` 选项。

想自己构建镜像，可以使用仓库里的 [`Dockerfile`](docker/Dockerfile) 和 [`compose.yml`](docker/compose.yml)：

1. **安装 Docker。** 在 Windows 或 macOS 上，安装并启动 [Docker Desktop](https://www.docker.com/products/docker-desktop/)。在 Linux 或 NAS 上，你需要带 Compose 的 Docker（`docker compose` 或独立的 `docker-compose`）。
2. **获取文件。** 可以下载仓库 ZIP（[Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)）并解压，或者克隆它：
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **启动它。** 在项目文件夹中打开终端（例如 Windows 上的 PowerShell）并运行：
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   使用较旧的独立程序时，把 `docker compose` 写成 `docker-compose`。Docker 会构建镜像并在后台运行容器（`-d`）；首次构建大约需要 2–3 分钟。不加 `--build` 时，同一条命令会改为拉取现成的镜像。
4. **打开它。** 在同一台电脑上访问 **`http://localhost:3000/`**；从网络中的其他设备访问 **`http://<YOUR-SERVER-IP>:3000/`**。

日常命令：

- **停止：** `docker compose -f docker/compose.yml down`
- **重启：** `docker compose -f docker/compose.yml up -d`
- **更新**（拉取新代码或解压新 ZIP 之后）：`docker compose -f docker/compose.yml up -d --build`；使用现成镜像时，先 `docker compose -f docker/compose.yml pull`，再 `up -d`

**安装为应用和离线使用需要 https，并且需要静态导出。** 浏览器只会在 `https://` 或 `localhost` 上安装应用并保留供离线使用；
在普通的 `http://192.168.x.x:3000` 地址上两者都不提供（layerling 会在那里隐藏安装提示）。即使有 https，离线文件
（`sw.js`）也只写入静态导出（见[静态托管](#静态托管web-服务器上的纯文件)），不会写入这个运行服务器版本的镜像。
要在网络上安装并离线使用，请通过 https 提供静态导出；要给容器前置一个 https 地址，可使用 Caddy 或带证书
（例如来自 mkcert）的 nginx 之类反向代理。

该镜像在生产模式下运行 `node apps/web/server.js`，所以除非你打开它，MCP 桥接在那里是关闭的（见[让 AI 客户端访问 NAS 或服务器上的副本](#让-ai-客户端访问-nas-或服务器上的副本)）。要提供共享项目文件夹，请绑定一个可写目录，
并在 `compose.yml` 中把 `LAYERLING_SHARED_PROJECTS_DIR` 设为它在容器内的挂载路径，例如 `./shared-projects:/shared-projects`
搭配 `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"`（`docker/compose.yml` 中的相对路径相对于 `compose.yml` 解析，因此在仓库目录中 `./shared-projects` 指的是 `docker/shared-projects`；见[网络上的共享设计](#网络上的共享设计)）。容器以编号 999
的用户运行，所以必须允许该用户写入这个文件夹：`sudo chown 999:999 docker/shared-projects`，或者给服务加上
`user: "1000:1000"`（换成你自己的用户和组编号，`id -u` 和 `id -g` 可查看），让容器以你的身份运行。不加的话，
文件夹会显示在起始页上，但什么都存不进去。修改后运行 `docker compose -f docker/compose.yml up -d`：`docker compose -f docker/compose.yml restart` 会保留旧设置。
`docker exec <container> printenv LAYERLING_SHARED_PROJECTS_DIR` 会显示正在使用的值。

如果要把所有设计都放在这个文件夹里、一个也不留在浏览器中，有一份完整的英文和德文指南，附带自己的 compose 文件和一个更新脚本：它会检查配置、备份文件夹，并回滚失败的更新：[docs/docker](docs/docker/README.md)，作者 Jürgen Keller。设置 `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"` 后，所有新建设计的操作都会进入服务器文件夹：磁贴、打开或导入文件、恢复备份（连同其文件夹）、复制以及从历史中取出的状态；起始页上的“新建文件夹”会建立服务器文件夹。

要选择人们首次访问时看到的配色主题，把 `LAYERLING_DEFAULT_THEME` 设为 `system`、`light`、`dark`、`graphite` 或 `silver`
（同样在 `compose.yml` 中或 `npm run start` 的环境变量里设置）。之前打开过 layerling 的人会保留浏览器已有的主题，
任何人都仍可用主题开关更改。不设置时主题跟随系统。以纯文件方式提供的副本没有可读取该设置的服务器，所以在那里不生效。

面向有儿童的班级或工作坊，`LAYERLING_SIMPLE_MODE` 会让 layerling 以简易模式启动：功能区只保留工作坊会用到的工具，
形状库只显示简短列表，按钮更大，起始页只显示设计，没有新闻、没有欢迎文字，也没有离开 layerling 的链接。`true`
是未作选择者的初始值（设置里有开关，在该模式下退出需要按住两秒），`always` 对所有人固定生效并移除开关。以
`?mode=simple` 结尾的链接会为打开它的设备开启该模式，`?mode=full` 则关闭。它的设置方式与其他变量相同，
以纯文件方式提供的副本没有可读取它的服务器（链接和设置在那仍然有效）。

开启共享文件夹后，`LAYERLING_NEW_DESIGNS_ON_SERVER` 会让新建设计默认放在服务器上：`true` 是未作选择者的初始值
（他们可以在起始页取消勾选 **在服务器上新建设计**），`always` 对所有人固定生效并锁定该勾选项。设置方式相同，
以纯文件方式提供的副本没有可读取它的服务器。

在带域名的反向代理后面，代理必须传递原始的 `Host` 和 `X-Forwarded-Proto`（nginx：`proxy_set_header Host $host;`
和 `proxy_set_header X-Forwarded-Proto $scheme;`），否则保存到服务器会被拒绝，并提示
“Shared projects only accept requests from this site.”。如果代理改写了主机名且你无法更改，请把人们使用的地址列入
`LAYERLING_ALLOWED_ORIGINS`（逗号分隔，例如 `https://layerling.example.com`）。

### 静态托管：Web 服务器上的纯文件

任何 Web 服务器都能以纯文件方式提供 layerling；服务器上不运行 Node.js。在一台装有 Node.js 的电脑上构建一次文件
（见[你需要什么](#你需要什么)）：

```bash
npm install
npm run export
```

完成的站点位于 **`apps/web/.next-export/`**。把该文件夹的**内容**（不是文件夹本身）复制到 Web 服务器的文档根目录，
让 `index.html` 直接位于其中。

有四件事需要知道：

- **layerling 需要自己的地址。** 文件之间用从根路径开始的路径互相引用（`/_next/...`），所以 layerling 必须从某个地址的根路径提供，例如 `https://layerling.example.com/` 或 `http://192.168.0.5:8080/`。它不能放在子文件夹里（`https://example.com/layerling/`），也不能从磁盘打开（`file://`）。如果你只看到一大段没有任何样式的纯文本，说明脚本和样式文件没有加载：打开浏览器的开发者工具（F12），在“网络”标签中查看红色的 `/_next/...` 条目，并比较它们的地址与你放置文件的位置。
- **以下划线开头的文件夹也必须能访问。** 有些服务器会隐藏它们（例如 GitHub Pages 在没有 `.nojekyll` 文件时会这样），而 `_next` 里装着整个程序。
- **在自己的电脑上快速测试：** `npx serve apps/web/.next-export`，然后打开它打印出的地址。
- **安装为应用和离线使用需要 https。** 导出中包含离线文件（`sw.js`），但浏览器只会在 `https://` 地址或 `localhost` 上使用它们，不会在你网络中的普通 `http://` 地址上使用。

### 编辑器配置文件

可选的编辑器配置文件会更改此页面的 3D 功能区和部分工具选项。要在本地检出的代码中试用[示例配置文件](docs/examples/editor-profile.json)：

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

打开编辑器，添加一个长方体并选中它。简易功能区使用通常的图标大小。**打印检查** 可见，**盖子** 和 **柔性关节** 被隐藏。打开 **圆角**，在足够大的长方体上可以看到起始半径为 2 mm。**仅可见边** 选项被隐藏并处于开启状态。

- `version` 必须为 `1`。可选的 `base` 设为 `simple` 或 `full` 时，会为此页面选择该布局，优先于浏览器中的选择和 Node 服务器的默认值。省略它则保留普通的模式切换。
- 设置 `enlargeInSimpleMode: false`，工具栏、形状菜单和控件的大小就与完整模式相同。浏览器中选择的工具栏大小仍然有效。
- 在 `tools` 下，`visible: true` 或 `false` 会覆盖 3D 功能区中剪贴板、历史、组合、修改、排列和打印各部分工具的布局，`import` 也一样。请使用工具的 ID（普通功能区按钮上的 `data-layerling-tool` 属性）。功能区设置仍然可以隐藏或重新排列当前配置文件中可用的工具。可见的工具仍然需要通常的选择。未知条目不起作用。
- 在 `tools.fillet.options` 下，`amount.default` 是以毫米为单位的半径。有效的已记住半径优先；两者都不适合实体时，使用工具自己的起始值。`onlyVisibleEdges` 接受 `visible`、布尔值 `default` 和 `locked`。锁定需要一个默认值，并优先于已记住的值。
- 配置文件影响功能区及相关的对话框选项。右键菜单、键盘快捷键、形状和相机保持正常行为。访问项目请使用宿主的授权机制。

`LAYERLING_EDITOR_PROFILE` 由布局在生成 HTML 时读取。请在启动开发服务器或构建生产 HTML（包括静态导出）之前设置它。自行生成 HTML 的宿主也可以改为在文档 head 中、layerling 的脚本之前放入一个 `<script type="application/json" id="layerling-editor-profile">…</script>`。序列化 JSON 中的字面 `<` 要写成 `\u003c`。配置文件与项目文件和浏览器设置无关，每次加载页面时读取一次。如需按账户区分的配置文件，请从静态 service worker 离线缓存之外的私有、不缓存的页面（例如 PHP 入口）提供个性化的 HTML。

### 网络上的共享设计

layerling 本身只是文件，所以共享文件夹需要服务器上有能写入的东西。有两种方式，只需要其中一种：**Node 或 Docker**
（本节，配合 `LAYERLING_SHARED_PROJECTS_DIR`），或者**带 PHP 的普通 Web 服务器**（`store` 文件夹，见下文）。
如果一个 Web 服务器这两种方式都没有，只提供这些文件——`npx serve`、nginx 或没有 PHP 的 Apache——layerling 能正常显示，
但没有服务器文件夹。

如果你在一台别人会用浏览器访问的机器上用 `npm run dev` 或 `npm run start` 运行 layerling，它可以为 `.lyl` 设计提供一个
共享文件夹。`npm run start` 提供的是 `npm run build` 生成的内容，所以先运行一次构建。把 `LAYERLING_SHARED_PROJECTS_DIR`
指向启动 layerling 的用户可写的目录（`/srv` 下的文件夹通常属于 root，可以自己建一个或更改属主）并启动：

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

起始页随后会用两个标签页显示设计：**服务器**对应共享文件夹，**浏览器**对应此浏览器的设计。打开“服务器”标签页时，**新建 3D 设计**会在当前所在的服务器文件夹中开始一个新设计，**新建文件夹**会创建子文件夹，标签页下方的路径会显示你当前的位置并可返回上层。把设计拖到文件夹或路径的某一级上——或者使用其菜单里的**移动到……**——就能移动设计。要把浏览器中的设计放到服务器上，可以把它的卡片拖到“服务器”标签页上，或者使用其菜单里的**放到服务器上**；文件夹也以同样方式连同其中全部内容一起移过去，并在服务器上保持为文件夹。移回的方法是在服务器设计的菜单里选择**放回此浏览器**，或把它的卡片拖到“浏览器”标签页上：设计随后只保存在此浏览器中，并从服务器文件夹移除，其他人也看不到了。

起始页上的两个按钮省去了逐个移动设计的麻烦：**全部放到服务器**会一次把此浏览器的所有设计连同原来的文件夹移入服务器文件夹，而 **在服务器上新建设计** 勾选项会让每个新设计都从服务器文件夹开始，因此从第一次修改起就保存在那里。使用**全部放到服务器**时，名称在服务器上已被占用的设计会留在浏览器里；新设计则会得到一个尚未被占用的名称。

顶部的搜索框会搜索整个服务器文件夹，而不只是你当前所在的文件夹。每个结果都会说明它在哪个文件夹里，
而那个文件夹本身就是一个按钮：点一下就能过去，搜索会被清空。文件夹也能按名称找到。搜索期间，
起始页上的服务器磁贴会显示那边有多少个匹配项。

设计菜单里的 **复制** 会创建它的副本。在服务器上，文件本身会被复制到原文件旁边，使用一个未占用的名称，连图片一起复制——
不会重新打包，所以副本与原件的几何完全一致。在浏览器里，副本会成为独立的设计，拥有相同的形状、相同的历史记录和
自己的预览图片，并且在服务器上不属于任何人。

同一菜单里的 **打开副本** 会做同样的事，并立即打开副本，方便做实验：无论你在副本里做什么，原设计都保持原样。

保存在服务器上的设计会自行存回服务器，在最后一次修改后五秒以及你离开编辑器时。缩略图会放在文件旁边的
`.thumbnails` 中，设计的说明也放在那里。只存在于浏览器里的设计会留在那里，不受影响。

保存到服务器的自定义形状会放进存储顶部的 `Custom shapes` 文件夹，每个形状一个 `.lyl` 及对应图片。layerling 会在第一个
这样的形状出现时创建它；它是个普通文件夹，所以会显示在起始页上，里面的形状也能像任何设计一样打开和保存。
无论走 Node 方式还是 `store.php`，都不需要额外配置。

在工作区设置中通过“保存为新设计的默认设置”保存的设置也会存在存储中，位于 `.settings/default.json`（起始页不会列出的隐藏文件夹）。丢失自身设置的浏览器（例如清除了数据或换了另一个浏览器）在加载起始页时会读取它，让新设计重新以这些设置开始。整个存储共用一份默认设置；任意浏览器中最后保存的那份生效。删除该文件即可恢复各浏览器各自保存。

从服务器打开设计会得到一份私有的本地工作副本。存回时会先检查服务器上的修订版本；如果期间有人改过该文件，
layerling 会拒绝覆盖，并让你重新加载或以其他名称保存。这是共享文件存储，不是同时协作编辑。

在带身份验证的反向代理（如 Authelia、oauth2-proxy、Cloudflare Access 或 HTTP Basic Auth）后面，把 `LAYERLING_USER_HEADER` 设为代理传递的请求头（例如 `LAYERLING_USER_HEADER=X-Forwarded-Email`，或在 Apache 中用 `SetEnv LAYERLING_USER_HEADER Remote-User`），即可将每位用户的设计隔离到 `.users/<user>/` 中。只有在只能通过该代理访问 layerling、无人能直接向服务器发送任意请求头时，这样做才是安全的。

普通的登录名（`a-z`、`0-9`、`_.-`，最多 80 个字符）和普通电子邮件地址（`<local>@<domain>`，保存为 `<local>_at_<domain>`）会保持原有文件夹名不变。包含其他字符（例如变音字母、非拉丁文字、`+` 或末尾句点）的名称、Windows 设备名以及超过 80 个字符的名称会使用 `<readable>~<checksum>`（若没有剩余 ASCII 字符则使用 `user~<checksum>`），避免不同名称落入同一文件夹；`LAYERLING_TEACHERS` 也会按完整登录名比对。更新后，原有旧短名称文件夹绝不会被自动移动或删除；此类用户首次登录时，服务器会创建新文件夹并在日志中输出一行提示，同时写明 `.users/<old>` 和 `.users/<new>`。请先确认旧文件夹属于哪位用户，再删除空的 `.users/<new>` 并将 `.users/<old>` 重命名为 `.users/<new>`（或将其中文件移入 `.users/<new>`）。

#### 不用 Node：`store` 文件夹

以静态导出方式提供（Web 服务器上的纯文件）的安装无法自行写入任何东西。针对这种情况，导出中附带了 `store.php`。
在 `index.html` 旁创建一个名为 `store` 且 Web 服务器可写的文件夹，layerling 就会提供与上面相同的共享存储，
包括文件夹等全部功能。没有这个文件夹时该功能不会出现，编辑器里的简短指南会说明如何开启。Web 服务器需要 PHP。

PHP 默认会限制上传大小（`upload_max_filesize` 和 `post_max_size`，通常只有几 MB），而大型设计或包含许多设计的备份可能会更大。此时 `store.php` 会说明碰到了哪项限制以及当前的值；请在 `php.ini` 中调高这两项，或在 Docker 镜像的 `/usr/local/etc/php/conf.d/` 中放入例如 `uploads.ini` 的配置文件（`upload_max_filesize = 512M`、`post_max_size = 512M`）。

该文件夹**没有登录保护**：任何能访问该页面的人都能读取、写入和删除其中的内容。在家庭网络或工作坊里这正是想要的；
在公网可访问的站点上，请保护它或干脆不要使用。

该文件夹里的任何文件都不应通过网址直接打开：layerling 只通过 `store.php` 读写它。在 Apache 上，`store.php` 会在文件夹中写入一个拒绝所有直接请求的 `.htaccess`。但 Apache 只在 `AllowOverride` 允许时才会读取它（Debian 对 `/var/www` 的默认设置是 `None`，会忽略它），nginx 和其他服务器也从不读取它，因此在这些服务器上请自行禁止访问 `store/`（Apache：`<Directory /var/www/html/store> Require all denied </Directory>`；nginx：`location /store/ { deny all; }`）。`store.php` 还会检查保存的每一个导出文件，因此无论如何都会拒绝能在浏览器中运行的文件。

该文件夹也可以放在 Web 根目录之外，那里没有任何地址能访问到它，无论有没有 `.htaccess`：把
`LAYERLING_SHARED_PROJECTS_DIR`（Node 服务器读取的同一个设置）设为它的路径——Apache 中用
`SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`，nginx 中用
`fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;`，Docker 中作为容器的环境变量。
这个文件夹随后取代 `store`；它同样必须存在，并且 Web 服务器可以写入。

部署时有一件事要记住：如果用会删除多余内容的选项来镜像导出——`rsync --delete`、`robocopy /MIR`、WinSCP `-delete`——
请明确排除 `store`，否则每次更新都会清空项目。

### 学校与课堂

面向课堂、工作坊和创客空间，上述选项可以组合成一套完整的自托管教学环境（另见用户指南中的[在学校和课堂中使用 layerling](https://layerling.com/guide/zh-cn/offline-and-install.html#using-layerling-in-schools-and-classes)）：

- **精简界面与 Tinkercad 风格视图：** 设置 `LAYERLING_SIMPLE_MODE=always`（或打开 `?mode=simple`）可获得按钮更大且无外部链接的精简工具栏，也可使用 `LAYERLING_EDITOR_PROFILE`（[编辑器配置文件](#编辑器配置文件)）按班级挑选功能区工具和默认值。在设置中，**经典外观** 提供与 Tinkercad 相同的网格、边线和顶部光照，**先选中再移动** 可防止误拖动。
- **集中存储代替本地浏览器数据：** 挂载 `LAYERLING_SHARED_PROJECTS_DIR` 并设置 `LAYERLING_NEW_DESIGNS_ON_SERVER=always`（[`docs/docker`](docs/docker/README.md)），让每个设计都作为 `.lyl` 文件保存在校园服务器或云服务器上，而不是留在机房单台电脑的浏览器里。
- **起步课程与半成品设计：** 将带有固定在工作平面或实体上的 **备注** 以及练习单 **附件**（`.md`、`.txt`、图片或 PDF）的半成品 `.lyl` 文件放入共享文件夹，供学生选择 **打开副本**，或者直接把 `.lyl` 文件发给学生。
- **按学生分设文件夹与教师访问：** 在受信任的教室局域网中，按班级或学生建立子文件夹后，教师可直接从起始页打开任意设计。若需要学生个人登录，可在 layerling 前面部署带身份验证的反向代理（HTTP Basic Auth 或学校单点登录，如 Authelia、oauth2-proxy 或 Cloudflare Access）并设置 `LAYERLING_USER_HEADER`：每位学生只能看到自己的 `.users/<user>/` 文件夹，而教师可以在服务器上查看、预先放入起步文件或打开任意 `.users/<user>/*.lyl` 文件。layerling 本身不包含内置班级代码、内部学生账户以及 LMS 教程完成清单。
- **教师访问：** 在 `LAYERLING_TEACHERS` 中填写教师的登录名，用逗号分隔（例如 `LAYERLING_TEACHERS=teacher@school.org`）。之后他们的服务器标签页会显示一个 **学生** 文件夹，里面是所有学生的文件夹，只读：打开学生的设计会在教师自己的文件夹中创建副本，学生的文件保持不变。
- **围绕 layerling 的课堂工具：** 在 `<iframe>` 中嵌入你的副本的页面，只要将其源地址列入 `LAYERLING_EMBED_HOST_ORIGINS`（例如 `LAYERLING_EMBED_HOST_ORIGINS=https://class.example.org`，多个地址用逗号分隔），就能打开已登录用户的设计并在保存时收到通知。留空时关闭；参见 [`docs/EMBEDDING.md`](docs/EMBEDDING.md)。

## 开发 layerling

想修改代码，就走这条路。

### 你需要什么

- Node.js 22.18 或更新版本（指南和字体脚本会直接加载 TypeScript 文件，旧版本做不到）；24 也可以，Docker 镜像用的就是它
- npm，随 Node.js 一起提供

用 `node -v` 和 `npm -v` 检查版本。如果这些命令不起作用，请从 Node.js 官网安装 Node.js，然后重新打开终端。

### 安装与运行

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

没有 Git？在 GitHub 页面上点击绿色的 **Code** 按钮，选择 **Download ZIP**，解压后在解压出的文件夹里打开终端，
从 `npm install` 开始。

然后打开 `http://127.0.0.1:3000/`。使用应用时让终端保持打开；`Ctrl+C` 会停止开发服务器。

想从另一台电脑通过名称访问开发服务器，例如 `http://myhost.local:3000/`，请在启动前把该名称列入环境变量
`LAYERLING_ALLOWED_DEV_ORIGINS`（多个名称用逗号分隔，`*.local` 表示所有以 `.local` 结尾的名称）。不设置时，
开发服务器只响应 `localhost` 和 `127.0.0.1`。静态导出和 `npm run start` 不需要它。

在 Linux 和 macOS 上，`scripts/start-layerling.sh` 会替你完成每天的启动：先更新代码检出（如果你改过里面的文件就跳过），
启动服务器，等它响应后打开浏览器。可以从任何位置运行，例如 `~/layerling/scripts/start-layerling.sh`。它需要 Git 和
Node.js，如上所述。如果 layerling 已经在该端口运行，它只会打开浏览器，不会再启动一个服务器。3000 端口被别的程序占了？
用 `PORT=3100 scripts/start-layerling.sh` 启动。它已在 Debian Linux（没有桌面，所以浏览器这一步只打印地址）和
Windows shell 中测试过；macOS 尚未测试——如果在你的系统上表现异常，请在讨论区告诉我们。

### 在容器中开发

不想安装 Node.js？那就改用容器开发。你需要带 Compose 的容器引擎——`docker compose` 或 `podman compose`
（SELinux 上的无根 Podman 也可以；compose 文件里的 `:z` 标志会处理文件标签）：

```bash
docker compose -f docker/compose.dev.yml up
```

打开 `http://127.0.0.1:3000/`。首次启动会安装依赖；之后的启动会直接进入带热重载的开发服务器。按 `Ctrl+C` 停止。
如果更新了依赖后发现有些东西还是旧的，删除项目文件夹里的 `node_modules/` 再重新启动。

同时还在运行 `docker/compose.yml` 里的生产容器？它也使用 3000 端口——把其中一个的宿主机端口改掉
（例如 `"3100:3000"`）。

### 常用命令

| 命令 | 作用 |
| --- | --- |
| `npm run typecheck` | TypeScript 检查 |
| `npm run test` | 单元测试 |
| `npm run test:e2e` | 端到端测试 |
| `npm run build` | 生产构建（`npm run start` 用来提供它） |
| `npm run export` | 用于纯 Web 托管的静态导出 |
| `npm run guide` | 从 `docs/guide` 构建用户指南页面（导出和 `npm run dev` 也会这样做） |
| `npm run guide:images` | 从运行中的程序重新拍摄指南图片（需要 `npm run dev -- -p 3010`；见 `docs/guide/README.md`） |
| `npm run printers:update` | 从 OrcaSlicer 的配置刷新打印机预设 |
| `npm run mcp:layerling` | 为 AI 客户端启动 MCP 服务器（见下文） |

## layerling MCP Skill

layerling 包含一个本地 MCP 服务器，供支持 MCP 工具的 AI 客户端使用。它让智能体能够检查和操作一个正在运行的
编辑器标签页：列出打开的编辑器、读取场景、创建、更新和选择对象、分组、切割和分离零件、列出 CAD 边 ID、
应用倒角或圆角、抽壳实体、检查错误并截取视口图片。

**最简单的方法：让你的 AI 来做。**把这个项目的地址 `https://github.com/henmedia/layerling` 发给你的 AI 助手，然后写：“我想通过 layerling 的 MCP 服务器和你一起搭建 3D 模型。请在我的电脑上把一切设置好。”它会下载并安装 layerling，自己连接到 MCP 服务器，准备好后告诉你。这需要一个能在你电脑上工作的 AI，例如 Claude 应用的 Code 标签页、Claude Code、Codex、Antigravity 或 Grok Build；浏览器里的聊天无法安装任何东西。如果不成功，请按照下面的步骤操作。

它针对本地开发服务器工作。在生产构建和静态托管中，MCP 路由是禁用的，除非服务器用访问令牌开启它
（[见下文](#让-ai-客户端访问-nas-或服务器上的副本)）；在 layerling.com 上它始终关闭。

1. 在项目文件夹中用 `npm run dev` 启动 layerling（见[安装与运行](#安装与运行)）。
2. 打开一个编辑器标签页，例如 `http://127.0.0.1:3000/?editor=1`——也可以不打开：当没有编辑器打开时，第一个需要它的工具会用编辑器启动你的浏览器（NAS 或服务器上的副本不适用；`LAYERLING_MCP_OPEN_EDITOR=0` 可关闭此行为）。
3. 按下面的说明连接你的 AI 客户端。它会自行用
   `node scripts/layerling-mcp-server.mjs` 启动 MCP 服务器。

主要工具名包括 `layerling_list_editors`、`layerling_read_scene`、`layerling_list_objects`、
`layerling_shape_settings`、`layerling_create_shape`、`layerling_update_object`、`layerling_list_edges`、`layerling_apply_edge_treatment`、
`layerling_hollow_object`、`layerling_make_lid`、`layerling_make_mold`、`layerling_offset_object`、`layerling_cut_out`、`layerling_punch`、`layerling_array_objects`、`layerling_set_section_view` 和 `layerling_capture_image`。

### Claude Code

无需安装：仓库已经包含 `.mcp.json`，它会为本项目注册 MCP 服务器；还包含一份位于 `.claude/skills/layerling-mcp-skill`
的技能副本，这正是 Claude Code 查找技能的位置。在 Claude Code 中打开 layerling 文件夹并提问：

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Claude Desktop

Claude Desktop 不会读取项目的 `.mcp.json` 或技能文件，但可以通过自己的配置使用同一个 MCP 服务器。在那里添加服务器，
以 [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json) 为模板，并把脚本路径替换为
你机器上的绝对路径。重启 Claude Desktop 后，提问：

```text
Use the layerling MCP tools to list open editors, inspect the scene, and modify the selected object.
```

### Codex

把 `docs/skills/layerling-mcp-skill` 中的技能复制到你的 Codex 技能文件夹。

Windows PowerShell：

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.codex\skills\layerling-mcp-skill"
```

macOS 或 Linux：

```bash
mkdir -p ~/.codex/skills
cp -R docs/skills/layerling-mcp-skill ~/.codex/skills/
```

然后向你的 Codex 配置添加一个 MCP 服务器条目，以 [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)
为模板，并把脚本路径替换为你机器上的绝对路径。重启 Codex 并提问：

```text
Use $layerling-mcp-skill to list my open layerling editors and inspect the current scene.
```

### Antigravity

Google Antigravity（应用程序，以及命令行工具 `agy`）在 layerling 文件夹中工作时，会自动发现仓库里 `.agents/skills/layerling-mcp-skill` 的技能副本。若想在任何文件夹中都能使用，请把技能复制到 Antigravity 的全局技能文件夹。自 2026 年 6 月 18 日起，Gemini CLI 已不能再用于个人 Google 账号（免费、AI Pro 和 Ultra），由 Antigravity 取代。

Windows PowerShell：

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.gemini\config\skills\layerling-mcp-skill"
```

macOS 或 Linux：

```bash
mkdir -p ~/.gemini/config/skills
cp -R docs/skills/layerling-mcp-skill ~/.gemini/config/skills/
```

然后把这台服务器添加到 Antigravity 的全局配置 `~/.gemini/config/mcp_config.json`（在应用中：Customizations › Installed › MCP Servers），以 [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json) 为模板，并把脚本路径替换为你机器上的绝对路径。Antigravity 不会读取项目文件夹里的服务器文件。开始一个新对话（如果工具没有出现，请重启 Antigravity）并提问：

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Grok Build

Grok Build 是 xAI 的命令行工具（`grok`），它也会读取项目里的 `.mcp.json`：在 layerling 文件夹中启动它，服务器就已接好。在其他位置，用 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` 添加，并换成你电脑上的完整路径。网页上、其应用里或 X 上的 Grok 聊天做不到这一点，因为它无法在你的电脑上启动任何程序。我们自己还没有试过 Grok Build。

### For AI assistants setting this up

If a user gave you this repository and asked you to set up layerling so that they can build with you through MCP:

1. Get layerling into a folder `layerling` in the user's home folder: clone `https://github.com/henmedia/layerling` and run `npm install` there. It needs Git and Node.js 22.18 or newer. On Windows, `powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart` installs both if they are missing, clones, installs and puts a "Start layerling" shortcut on the desktop; on a Mac, `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh` clones and installs, and names what is missing.
2. Start layerling with `npm run dev` in that folder, as a process that keeps running in the background. It serves `http://127.0.0.1:3000/`, and you can only build while it runs.
3. Register the MCP server in your own client: command `node`, argument the absolute path to `scripts/layerling-mcp-server.mjs`. Claude Code and Grok Build pick up the repo's `.mcp.json` when they work in the layerling folder; for Claude Desktop, Codex and Antigravity use the templates in `docs/mcp/` and the sections above. Antigravity reads MCP servers only from its global `~/.gemini/config/mcp_config.json`, so the path there must be absolute.
4. Install the skill from `docs/skills/layerling-mcp-skill` where your client looks for skills. Claude Code (`.claude/skills`) and Antigravity (`.agents/skills`) find the copies in the repo by themselves.
5. Restart your client if it loads MCP servers only at start, then call `layerling_list_editors`. When no editor is open, the first tool that needs one opens it in the browser.
6. Tell the user that layerling is ready, that layerling has to be running whenever they want to build with you (the desktop shortcut or `npm run dev` starts it), and suggest a first part to build.

### 让 AI 客户端访问 NAS 或服务器上的副本

你自己托管的副本（NAS 上的 Docker 镜像、家用服务器）可以让 AI 客户端通过网络操作其打开的编辑器。它**默认关闭**，
因为任何能操作这个桥接的人都能读取和修改打开的设计。用服务器上的两个设置开启它，启动时读取——现成镜像无需重新构建：

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "a-long-random-secret-of-at-least-16-characters"
```

没有至少 16 个字符的令牌，桥接就会保持关闭。然后：

1. 在浏览器中打开该副本的一个编辑器标签页，例如 `http://nas:3000/?editor=1`，并保持打开。
2. 把地址和同一个令牌交给 MCP 客户端：在它的配置中设置 `LAYERLING_URL=http://nas:3000` 和
   `LAYERLING_MCP_TOKEN=<the token>`（参见 `docs/mcp` 中的示例）。

令牌保护这些命令：只有发送它的客户端才能列出或操作编辑器。编辑器页面不需要令牌，但只有当它们是该副本的页面，
并且是通过只有你自己网络中的人才能使用的地址或名称（IP 地址、不带点的名称，或以 `.local` 或 `.lan` 结尾的名称）打开时，
才会计入。这样可以防止互联网上的网页通过你的浏览器访问你的 NAS。如果你通过真实域名打开副本，例如在反向代理后面，
请把它列入 `LAYERLING_MCP_ALLOWED_HOSTS`（逗号分隔）。在你信任的网络上使用它，超出该范围的任何情况都使用 HTTPS：
令牌是在请求头中传输的。

## 参与贡献

欢迎贡献，你不需要是 3D 打印从业者也能帮忙——把这份 README 里的一句话写得更清楚也算。适合入手的地方：

- 编辑器缺陷修复
- 几何与布尔测试用例
- 导入和导出的边界情况（STL、OBJ、3MF、STEP、SVG、DXF）
- 界面打磨
- 文档截图和视频
- 无障碍和性能改进

提交拉取请求前请阅读 [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md)。每个版本的变更见
[更新日志](docs/CHANGELOG.md)。

## 安全

请不要为安全敏感的问题提交公开 issue。报告流程见 [.github/SECURITY.md](.github/SECURITY.md)。

## 来源

layerling 是 Formsmith746 和 SketchForge 贡献者所开发 [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D)
的分支。该分支于 2026 年 9 月 16 日从 SketchForge 1.0.9 开始。SketchForge 仍是一个出色的项目，
也是本项目存在的原因。

## 商标

Tinkercad 是 Autodesk, Inc. 的商标。layerling 是一个独立项目，与 Autodesk 没有关联，也未获其认可或赞助。

### layerling 这个名称与官方网站

代码是基于 AGPL 的自由软件：只要遵守许可证，你就可以复制、修改和运行它。但许可证并不授予你将“layerling”这个名称、
它的标志或外观用于其他产品的权利（参见许可证第 7e 条，该条允许这一保留）。如果你发布分支（fork）或副本，请为它起
一个自己的名称、使用自己的标志，并清楚说明这是一个独立版本，而不是官方版本。

唯一的官方网站是 **https://layerling.com**。其他使用这个名称或嵌入编辑器的网站并非由本项目运营，我们无法为它们的
行为担保。layerling 不需要账户，也没有任何社交媒体账号：自称“layerling official”的账号不是我们。

## 许可证

版权所有 (C) 2026 layerling 贡献者。
版权所有 (C) 2026 SketchForge 贡献者。

layerling 是 SketchForge-3D 的修改版本，按 **GNU Affero 通用公共许可证第 3.0 版（仅此版本）**
（`AGPL-3.0-only`）授权——与原项目相同。见 [LICENSE](LICENSE)。

如果你修改了 layerling 并让其他人通过网络使用修改后的版本，许可证第 13 条要求你向他们提供相应的源代码。
起始页正好为此提供了一个 **GitHub** 链接：在构建时把 `NEXT_PUBLIC_SOURCE_CODE_URL` 设为你的构建所用源代码的公开 URL。

二级英语盲文（UEB）转换使用 [liblouis](https://github.com/liblouis/liblouis) 3.40.0（未经修改地编译为 WebAssembly，位于 `apps/web/public/liblouis/`），采用 **GNU Lesser General Public License v2.1 or later**（`LGPL-2.1-or-later`；见 `apps/web/public/liblouis/COPYING.LESSER`）授权。
