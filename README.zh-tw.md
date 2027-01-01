<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="layerling 標誌">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">簡單易用的 3D 列印 CAD</h3>
        <p align="right">
          看得見的 CAD：不需要任何基礎，直接用實體建模，結果依然精確。在瀏覽器裡就能完成，不需要帳號。
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="GNU AGPLv3 授權條款" src="https://img.shields.io/badge/license-AGPLv3-663399"></a>
    <img alt="無需帳號" src="https://img.shields.io/badge/no%20account-nothing%20to%20sign%20up%20for-dd7906">
    <img alt="專為 3D 列印打造" src="https://img.shields.io/badge/made%20for-3D%20printing-ff9e2c">
    <a href="#layerling-mcp-skill"><img alt="可由 AI 驅動" src="https://img.shields.io/badge/AI--drivable-MCP%20server-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.cs.md">Čeština</a> · <a href="README.da.md">Dansk</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.hu.md">Magyar</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.nb.md">Norsk</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-br.md">Português (Brasil)</a> · <a href="README.pt-pt.md">Português (Portugal)</a> · <a href="README.ro.md">Română</a> · <a href="README.sl.md">Slovenščina</a> · <a href="README.fi.md">Suomi</a> · <a href="README.sv.md">Svenska</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.he.md">עברית</a> · <a href="README.ar.md">العربية</a> · <a href="README.th.md">ไทย</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-cn.md">简体中文</a> · <strong>繁體中文</strong></p>
</div>

<p align="center">
  <img src="docs/media/ready-to-use.webp" width="800" alt="用 layerling 製作的六樣東西：Gridfinity 盒子、附蓋的 Raspberry Pi 外殼、齒輪與螺絲和彈簧、積木與人偶、磚屋、兩個花瓶">
</p>

<p align="center"><em>這些全都是在 layerling 中製作的</em></p>

<p align="center"><a href="https://layerling.com/guide/zh-tw/index.html"><strong>使用者指南</strong></a>，一步一步說明並附有圖片</p>

## 適合誰用

你有一台 3D 印表機。你想要的是剛好能裝上某個東西的零件，而不是一份 CAD 職業。即使你從沒用過 CAD 軟體，layerling 也很容易學會。你不必從平面圖面和一串約束開始：把實體放到平台上，組合在一起，挖出孔，看著零件在眼前成形。

<p align="center">
  <img src="docs/media/four-steps.webp" width="800" alt="四步從方塊到盒子：方塊、圓角、抽殼並分格、帶文字的蓋子">
</p>

你很少需要從零開始：螺紋、蓋子、外殼零件、Gridfinity 盒子、積木等許多東西都已備妥，只需設成你的尺寸。其他的一切，有草圖、圓角與抽殼。幾何始終保持精確，並可匯出為 STEP。它不是完整的 CAD 套件：沒有參數式時間軸，也沒有組合件。正因如此，它才簡單。

免費，不需帳號，不需安裝：打開 **https://layerling.com/** 就能開始建模。你的設計留在自己的瀏覽器裡——如果你自行執行副本，則留在你自己的伺服器上。

你也可以**自己執行它**：安裝成應用程式（之後沒有網路也能啟動），或在 Windows、NAS 或家用伺服器上架設自己的副本——見[快速上手](#快速上手)。

## 它能做什麼

- **現成可用** – 一百多種形狀與工具，都可以照你的尺寸來做：
  - **收納**：Gridfinity 盒子與底板，用於長孔洞洞板的掛鉤、盒子與杯子，openGrid，法式掛條，依照片製作的工具內襯。
  - **外殼與電子**：Raspberry Pi 等各種開發板，USB、HDMI 與網路接頭開孔，風扇，步進馬達，螺絲柱，卡扣，蓋子，孔陣列。
  - **機械**：螺紋、螺絲與螺帽，齒輪，皮帶輪，軸承，彈簧，鉸鏈，拖鏈，工字樑與帶槽型材。
  - **玩具與手作**：與你現有積木相合的積木與人偶，彈珠軌道，可撓人偶，拼圖，餅乾壓模與澆鑄模具。
  - **模型製作**：門、窗、屋頂、樓梯與磚牆。
  - **裝飾與標牌**：花瓶、燈罩、相框、寶石、表面紋理、名牌、QR 碼、點字。
- **從簡單的形狀開始** – 把形狀拖到平台上，變成孔，群組、對齊、吸附到其他零件，按住 Alt 拖曳複製。需要時輸入精確的尺寸與位置，可以在任何面上設定工作平面，也能把形狀放到斜面上。物件很多時，可以用資料夾整理物件清單。
- **修整邊緣** – 對任何邊倒角或圓角，也可以做凹圓角、兩面不同尺寸的圓角，或沿邊加上線板，之後還能修改或移除。幾何始終保持精確。
- **繪製與造型** – 具備精確長度與角度的草圖，可擠出、旋轉、掃掠或放樣成實體；照片可以描成線條。把實體抽殼成均勻的壁厚，在平面處分割或拉長，還有偏移、沖孔、凸包、融合、轉接件、布林交集。
- **嚴絲合縫的零件** – 螺紋（公制、UNC/UNF/UNEF/8-UN、G 與 NPT）、螺絲、螺帽與攻牙孔，用於熱熔嵌件與磁鐵的孔，卡扣式、鎖扣式或帶密封圈的蓋子，原位列印鉸鏈與拖鏈，齒輪（包括蝸桿與包絡蝸輪傳動），GT2/HTD/T5/AT5、V 型槽與繩索滑輪（可選止推環或滾珠軸承座），以及列印前的間隙檢查，還可先列印一個小的配合試件。
- **把列印做好** – 230 多款印表機的列印板，一個設計可用多塊列印板，懸垂會被標出，列印檢查能找出薄壁與懸空零件，支撐肋，以及用於多色列印的上色。
- **匯入與匯出** – 匯入 STL、OBJ、3MF、STEP、SVG 與 DXF，並把下載的網格轉成精確實體。匯出帶顏色的 STL、3MF 與 OBJ，以及 STEP、SVG、DXF 和 1:1 的 PDF 圖面。還可以把模型旋轉一圈儲存為影片或 GIF 動畫，方便展示，也可以讓各零件分開展示。
- **照你的方式工作** – 28 種語言，公釐或英寸，滑鼠按鍵與切片軟體一致，3D 滑鼠，平板與手寫筆，命令搜尋（Ctrl+K），自訂按鍵與功能區，以及適合課堂的簡易模式。

**[layerling 的全部功能](https://layerling.com/guide/zh-tw/features.html)** – 完整的清單和每一個選項，都在使用者指南裡。

**[全部形狀及其設定（PDF）](https://layerling.com/downloads/layerling-shapes-zh-tw.pdf)** – 形狀庫中的每個形狀及其全部設定、範圍與作用。

> **AI 可以陪你一起建模。** layerling 內建 MCP 伺服器。Claude、Codex、Antigravity 之類的 AI 用戶端能看到開啟的
> 編輯器並在其中操作，你看著它完成：新增形狀、修改尺寸、倒圓角、讀回場景。它在你自行執行的副本上使用；
> 在 layerling.com 上，AI 連線是關閉的。設定方式見 [layerling MCP Skill](#layerling-mcp-skill)。最簡單的
> 方法：把這個專案的連結交給你的 AI 助理，請它把一切都設定好。

### 從 Tinkercad 過來？

你會認得所有東西：平台、實體與孔、群組與取消群組、綁定（Ctrl+B）、按住 Alt 拖曳複製、像 Cruise 那樣把形狀放到面上——在設定裡點一下，工作區看起來也和 Tinkercad 一樣。layerling 新增的功能列在上面。

### 影片

由其他人製作，不是本專案出品：

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) – HL ModTech（英語）。一位 Tinkercad 使用者的播放清單，目前包含約 23 分鐘的 layerling 概觀（免費、以瀏覽器執行、延伸 Tinkercad 能力的 CAD）、對其功能的深入介紹，以及關於列印螺紋的簡短更新。
- [Layerling – Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) – Making Layers（英語）。一個關於 layerling 的系列，目前收錄「Tinkercad alternative / upgrade? Introducing Layerling!」——寫給從 Tinkercad 轉來的人的概觀，以及講解草圖工具的「Layerling Sketch Tools!」。
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) – TECHNOBENTO（英語）。一個關於 layerling 的播放清單，目前收錄「A new way to sketch in Layerling」。
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) – Printology（英語）。一個關於 layerling 的播放清單，目前收錄「I'm 100% In on Layerling - The Next Big Free CAD」和「Layerling Features That Blow Tinkercad Out Of The Water」。
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) – Maker Mates Studio 3D Printing（英語）。一位 Tinkercad 使用者試用 layerling，並比較兩者。
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) – Print N Repeat（英語）。一個關於 layerling 的播放清單，目前收錄「The EASIEST Way to Design Hinges in Layerling」和「The EASIEST Way to 3D Model Threads!」。
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) – 3D BOE（德語）。一個德語播放清單，適合入門和練習：基礎操作與抽殼，以及逐步講解的專案，例如附蓋子、鉸鏈和卡扣的盒子、附旋蓋的瓶子、鑰匙圈、西洋棋棋子和餅乾模具。
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) – Oficina 3D Maker（葡萄牙語）。一個葡萄牙語入門播放清單，目前有五部影片：3D 建模的第一步、在瀏覽器中認識 layerling、製作花瓶、中空壁、蓋子和倒角，以及群組與孔陣列。
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) – Random Maker（西班牙語）。一個西班牙語播放清單，從初次接觸 layerling 到完整專案：它與 Tinkercad 有何不同、逐項比較，以及如何在兩者之間遷移專案。
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) – Fulcro 1900（西班牙語）。一個 layerling 專案播放清單，目前包括把 layerling 介紹為比 Tinkercad 更完整的免費工具、桌面配件（三個模型）、手機殼，以及螺桿、螺帽和螺絲。
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) – Werkplaats Marc（荷蘭語）。一個關於 layerling 的播放清單，目前收錄給 Tinkercad 使用者的初探（「Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360」）和草圖教學：描繪照片、旋轉與沿路徑掃掠（「Schetsen Uitgelegd」）。
<!-- videos:end -->

## 快速上手

最省事的方式是使用代管版本。無需安裝，無需註冊——打開就能開始做：

**https://layerling.com/**

本節其餘內容說明如何執行你自己的副本：在自己的電腦上，或在工作室裡一台大家用瀏覽器存取的機器上。無論應用程式從哪裡提供，都不會傳送任何內容給其他人：設計留在建立它的瀏覽器裡（或你自己設定的伺服器資料夾裡），匯出檔會直接下載到使用者自己的電腦。

### Windows 快速上手

從沒用過終端機？在還沒安裝任何東西的 Windows 11（或目前版本的 Windows 10）電腦上，開啟
**PowerShell**（在開始功能表搜尋即可，不需要系統管理員權限），貼上下面這一行：

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

如果缺少 Git 和 Node.js，它會先裝好；接著把 layerling 下載到 `%USERPROFILE%\layerling`，並在瀏覽器中開啟
`http://127.0.0.1:3000/`。使用 layerling 時請讓 PowerShell 視窗保持開啟；在該視窗按 `Ctrl+C` 即可停止。

想**更新** layerling 時，再執行同一行指令——它會發現資料夾已存在，改為取得最新版本，而不是重新下載一次。指令碼本身位於
[`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1)，執行前你可以先讀清楚它到底做什麼，也可以把它下載下來
在本機執行，而不是用管線交給 PowerShell。

#### 之後再次開啟

上面的一行指令還會在桌面留下一個名為 **「Start layerling」** 的捷徑。以後想再次開啟 layerling，雙擊它即可——
不用 PowerShell、不用重新安裝、不用重新下載，伺服器會啟動，瀏覽器會自動開啟。它還會**先更新 layerling**
（當資料夾裡沒有你自己的變更時），並且只在伺服器真正就緒後才開啟瀏覽器。它的視窗會說明更新檢查的結果，例如「layerling is up to date - version 1.183.0」。如果 layerling 已經在執行，它不會啟動
第二個伺服器，也不會在執行中的副本背後更新——只會開啟頁面。想把 layerling 放在別處，例如另一個磁碟機？以你要的資料夾執行指令碼：

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

如果你的捷徑是由舊版指令碼建立的，再執行一次一行指令；它會用新的捷徑替換舊的。

想手動操作？開啟 PowerShell 並執行：

```powershell
cd -LiteralPath "$env:USERPROFILE\layerling"
npm.cmd run dev
```

然後自己開啟 `http://127.0.0.1:3000/`。無論哪種方式，在該視窗按 `Ctrl+C` 都能停止。

### macOS 快速上手

在 Mac 上開啟 **終端機**（Terminal）App（按 Cmd+空白鍵，輸入 `Terminal`，按 Return），然後貼上這一行：

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

它需要 Git 與 Node.js 22.18 或更新版本。如果缺少其中之一，指令碼會說明需要安裝什麼（macOS 會在視窗中提供附 Git 的開發者工具，Node.js 可從 [nodejs.org](https://nodejs.org) 下載安裝程式；裝有 Homebrew 時指令碼會自行安裝），然後停止，你可以再次執行同一行。之後它會把 layerling 下載到 `~/layerling`，在桌面上放一個 **"Start layerling"**，並在瀏覽器中開啟 `http://127.0.0.1:3000/` 上的 layerling。使用 layerling 時請保持終端機視窗開啟；在該視窗按 `Ctrl+C` 即可停止。

想要**更新**時再次執行同一行即可：現有資料夾會保留，啟動 layerling 時會先取得最新版本。指令碼位於 [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh)，執行前可以先看看它做了什麼。換一個資料夾：`LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh`（先下載指令碼）。它還沒有在真正的 Mac 上試過；如果出了問題，請在討論區告訴我們。

### Docker

想在電腦、NAS（Synology、Unraid 等）或家用伺服器上執行 layerling 又不想安裝 Node.js，可以使用 Docker Hub 上現成的映像
**`henmedia/layerling`**（**`ghcr.io/henmedia/layerling`** 也是同一個映像）。每個版本都會以版本號和 `latest` 發行
amd64 與 arm64（樹莓派、ARM NAS）映像。應用程式監聽 **3000** 連接埠。

第一次用 Docker？[一步步在 Docker 中執行 layerling（英文）](docs/docker/en/docker-step-by-step.md) 從零開始，適用於 Windows、macOS 和 Linux：安裝 Docker、啟動 layerling，並把設計作為檔案儲存在電腦上的一個資料夾裡。

最快的方式是一行指令：

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`-v` 選項會把起始頁的預覽圖片儲存在名為 `layerling-thumbnails` 的 Docker 磁碟區裡，讓它們在更新後仍然存在；不加這個選項，
圖片就在容器內部，每次重新建立容器都會遺失（設計本身不受影響：它們儲存在瀏覽器裡或伺服器資料夾中）。在有容器管理員的 NAS 上
（Synology Container Manager、Unraid、Portainer），在其映像登錄（Docker Hub）中搜尋 `henmedia/layerling`，
或輸入 `henmedia/layerling:latest`，把 3000 連接埠對應進去，並為 `/app/.codex/project-thumbnails` 新增一個磁碟區。要更新，
重新提取映像並重新建立容器（或讓 Watchtower 代勞）。
在 **Unraid** 上，layerling 也已上架應用程式商店（Community Applications）：搜尋 “Layerling”，點幾下即可安裝；
由 [jbat66](https://github.com/jbat66/unraid-templates) 維護的範本會直接把伺服器儲存設在 Unraid 共用資料夾上。

映像標籤是純版本號，**不帶「v」**：`ghcr.io/henmedia/layerling:1.42.0`，而 GitHub 發行版本叫 `v1.42.0`。
提取只會取得新映像；已經存在的容器仍會執行舊映像，直到它被刪除並重新建立：

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' layerling` 會顯示容器實際執行的版本。如果你為伺服器儲存區掛載了資料夾，請再加上同樣的 `-v` 選項。

想自己建置映像，可以使用儲存庫裡的 [`Dockerfile`](docker/Dockerfile) 和 [`compose.yml`](docker/compose.yml)：

1. **安裝 Docker。** 在 Windows 或 macOS 上，安裝並啟動 [Docker Desktop](https://www.docker.com/products/docker-desktop/)。在 Linux 或 NAS 上，你需要帶 Compose 的 Docker（`docker compose` 或獨立的 `docker-compose`）。
2. **取得檔案。** 可以下載儲存庫 ZIP（[Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)）並解壓縮，或複製它：
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **啟動它。** 在專案資料夾中開啟終端機（例如 Windows 上的 PowerShell）並執行：
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   使用較舊的獨立版程式時，把 `docker compose` 寫成 `docker-compose`。Docker 會建置映像並在背景執行容器（`-d`）；首次建置大約需要 2–3 分鐘。不加 `--build` 時，同一條指令會改為提取現成的映像。
4. **開啟它。** 在同一台電腦上前往 **`http://localhost:3000/`**；從網路中的其他裝置前往 **`http://<YOUR-SERVER-IP>:3000/`**。

日常指令：

- **停止：** `docker compose -f docker/compose.yml down`
- **重新啟動：** `docker compose -f docker/compose.yml up -d`
- **更新**（取得新程式碼或解壓縮新 ZIP 之後）：`docker compose -f docker/compose.yml up -d --build`；使用現成映像時，先 `docker compose -f docker/compose.yml pull`，再 `up -d`

**安裝為應用程式與離線使用都需要 https，而且需要靜態匯出。** 瀏覽器只會在 `https://` 或 `localhost` 上安裝應用程式並保留供離線使用；
在普通的 `http://192.168.x.x:3000` 位址上兩者都不提供（layerling 會在那裡隱藏安裝提示）。即使有 https，離線檔案
（`sw.js`）也只寫入靜態匯出（見[靜態託管](#靜態託管web-伺服器上的純檔案)），不會寫入這個在伺服器上執行的映像。
要在網路上安裝並離線使用，請透過 https 提供靜態匯出；要在容器前面加上一個 https 位址，可使用 Caddy 或帶憑證
（例如來自 mkcert）的 nginx 之類反向代理。

該映像在正式模式下執行 `node apps/web/server.js`，所以除非你開啟它，MCP 橋接在那裡是關閉的（見[讓 AI 用戶端存取 NAS 或伺服器上的副本](#讓-ai-用戶端存取-nas-或伺服器上的副本)）。要提供共用專案資料夾，請綁定一個可寫入的目錄，
並在 `compose.yml` 中把 `LAYERLING_SHARED_PROJECTS_DIR` 設為它在容器內的掛載路徑，例如 `./shared-projects:/shared-projects`
搭配 `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"`（`docker/compose.yml` 中的相對路徑會以 `compose.yml` 所在目錄解析，因此在複製下來的儲存庫中 `./shared-projects` 指的是 `docker/shared-projects`；見[網路上的共用設計](#網路上的共用設計)）。容器以 UID 999 的身分執行，所以必須允許該使用者寫入這個資料夾：`sudo chown 999:999 docker/shared-projects`，或給服務加上
`user: "1000:1000"`（換成你自己的使用者和群組編號，`id -u` 和 `id -g` 可查看），讓容器以你的身分執行。不加的話，
資料夾會顯示在起始頁上，但什麼都存不進去。修改後執行 `docker compose -f docker/compose.yml up -d`：`docker compose -f docker/compose.yml restart` 會保留舊設定。
`docker exec <container> printenv LAYERLING_SHARED_PROJECTS_DIR` 會顯示正在使用的值。

如果要把所有設計都放在這個資料夾裡、一個也不留在瀏覽器中，有一份完整的英文與德文指南，附帶自己的 compose 檔案和一個更新指令碼：它會檢查設定、備份資料夾，並復原失敗的更新：[docs/docker](docs/docker/README.md)，作者 Jürgen Keller。設定 `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"` 後，所有新增設計的操作都會進入伺服器資料夾：磁貼、開啟或匯入檔案、還原備份（連同其資料夾）、複製以及從歷史中取出的狀態；起始頁上的「新增資料夾」會建立伺服器資料夾。

要選擇人們首次存取時看到的配色主題，把 `LAYERLING_DEFAULT_THEME` 設為 `system`、`light`、`dark`、`graphite` 或 `silver`
（同樣在 `compose.yml` 中或 `npm run start` 的環境變數裡設定）。之前開過 layerling 的人會保留瀏覽器已有的主題，
任何人仍可用主題開關更改。不設定時主題跟隨系統。以純檔案方式提供的副本沒有可讀取該設定的伺服器，所以在那裡不生效。

給有兒童的班級或工作坊用的話，`LAYERLING_SIMPLE_MODE` 會讓 layerling 以簡易模式啟動：功能區只保留工作坊會用到的工具，
形狀庫只顯示簡短清單，按鈕更大，起始頁只顯示設計，沒有新聞、沒有歡迎文字，也沒有離開 layerling 的連結。`true`
是尚未選擇的人採用的初始值（設定裡有開關，在該模式下退出需要按住兩秒），`always` 對所有人固定生效並移除開關。以
`?mode=simple` 結尾的連結會為開啟它的裝置開啟該模式，`?mode=full` 則關閉。它的設定方式與其他變數相同，
以純檔案方式提供的副本沒有可讀取它的伺服器（連結和設定在那裡仍然有效）。

開啟共用資料夾後，`LAYERLING_NEW_DESIGNS_ON_SERVER` 會讓新增設計預設放在伺服器上：`true` 是尚未選擇的人採用的初始值
（他們可以在起始頁取消勾選 **在伺服器上新增設計**），`always` 對所有人固定生效並鎖定該核取方塊。設定方式相同，
以純檔案方式提供的副本沒有可讀取它的伺服器。

在搭配網域的反向代理後面，代理必須傳遞原始的 `Host` 和 `X-Forwarded-Proto`（nginx：`proxy_set_header Host $host;`
和 `proxy_set_header X-Forwarded-Proto $scheme;`），否則儲存到伺服器會被拒絕，並提示
「Shared projects only accept requests from this site.」。如果代理改寫了主機名稱而你又無法更改，請把人們使用的位址列入
`LAYERLING_ALLOWED_ORIGINS`（逗號分隔，例如 `https://layerling.example.com`）。

### 靜態託管：Web 伺服器上的純檔案

任何 Web 伺服器都能以純檔案方式提供 layerling；伺服器上不執行 Node.js。在一台裝有 Node.js 的電腦上建置一次檔案
（見[你需要什麼](#你需要什麼)）：

```bash
npm install
npm run export
```

完成的網站位於 **`apps/web/.next-export/`**。把該資料夾的**內容**（不是資料夾本身）複製到 Web 伺服器的網站根目錄，
讓 `index.html` 直接位於其中。

有四件事要知道：

- **layerling 需要自己的位址。** 檔案之間以根路徑開頭的位址互相引用（`/_next/...`），所以 layerling 必須從某個位址的根路徑提供，例如 `https://layerling.example.com/` 或 `http://192.168.0.5:8080/`。它不能放在子資料夾裡（`https://example.com/layerling/`），也不能從磁碟開啟（`file://`）。如果你只看到一大段沒有任何樣式的純文字，表示指令碼和樣式檔沒有載入：開啟瀏覽器的開發者工具（F12），在「網路」分頁查看紅色的 `/_next/...` 項目，並比較它們的位址與你放置檔案的位置。
- **以底線開頭的資料夾也必須能存取。** 有些伺服器會隱藏它們（例如 GitHub Pages 在沒有 `.nojekyll` 檔案時會這樣），而 `_next` 裡裝著整個程式。
- **在自己的電腦上快速測試：** `npx serve apps/web/.next-export`，然後開啟它印出的位址。
- **安裝為應用程式與離線使用都需要 https。** 匯出中包含離線檔案（`sw.js`），但瀏覽器只會在 `https://` 位址或 `localhost` 上使用它們，不會在你網路中的普通 `http://` 位址上使用。

### 編輯器設定檔

選用的編輯器設定檔會變更此頁面的 3D 功能區和部分工具選項。要在本機簽出的程式碼中試用[範例設定檔](docs/examples/editor-profile.json)：

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

開啟編輯器，加入一個長方體並選取它。簡易功能區使用一般的圖示大小。**列印檢查** 可見，**蓋子** 和 **可撓關節** 被隱藏。開啟 **圓角**，在夠大的長方體上可以看到起始半徑為 2 mm。**只顯示可見邊** 選項被隱藏並處於開啟狀態。

- `version` 必須為 `1`。選用的 `base` 設為 `simple` 或 `full` 時，會為此頁面選擇該版面配置，優先於瀏覽器中的選擇和 Node 伺服器的預設值。省略它則保留一般的模式切換。
- 設定 `enlargeInSimpleMode: false`，工具列、形狀選單和控制項的大小就與完整模式相同。瀏覽器中選擇的工具列大小仍然有效。
- 在 `tools` 下，`visible: true` 或 `false` 會覆寫 3D 功能區中剪貼簿、歷史記錄、組合、修改、排列和列印各部分工具的版面配置，`import` 也一樣。請使用工具的 ID（一般功能區按鈕上的 `data-layerling-tool` 屬性）。功能區設定仍然可以隱藏或重新排列目前設定檔中可用的工具。可見的工具仍然需要一般的選取。未知項目不會有作用。
- 在 `tools.fillet.options` 下，`amount.default` 是以公釐為單位的半徑。有效的已記住半徑優先；兩者都不適合實體時，使用工具自己的起始值。`onlyVisibleEdges` 接受 `visible`、布林值 `default` 和 `locked`。鎖定需要一個預設值，並優先於已記住的值。
- 設定檔影響功能區及相關的對話框選項。右鍵選單、鍵盤快速鍵、形狀和相機保持一般行為。存取專案請使用主機的授權機制。

`LAYERLING_EDITOR_PROFILE` 由版面配置在產生 HTML 時讀取。請在啟動開發伺服器或建置正式版 HTML（包括靜態匯出）之前設定它。自行產生 HTML 的主機也可以改為在文件 head 中、layerling 的指令碼之前放入一個 `<script type="application/json" id="layerling-editor-profile">…</script>`。序列化 JSON 中的字面 `<` 要寫成 `\u003c`。設定檔與專案檔和瀏覽器設定無關，每次載入頁面時讀取一次。如需按帳戶區分的設定檔，請從靜態 service worker 離線快取之外的私有、不快取的頁面（例如 PHP 進入點）提供個人化的 HTML。

### 網路上的共用設計

layerling 本身只是檔案，所以共用資料夾需要伺服器上有能寫入的程式。有兩種方式，只需要其中一種：**Node 或 Docker**
（本節，搭配 `LAYERLING_SHARED_PROJECTS_DIR`），或者**帶 PHP 的普通 Web 伺服器**（`store` 資料夾，見下文）。
如果一個 Web 伺服器這兩種方式都沒有，只提供這些檔案——`npx serve`、nginx 或沒有 PHP 的 Apache——layerling 能正常顯示，
但沒有伺服器資料夾。

如果你在一台別人會用瀏覽器存取的機器上用 `npm run dev` 或 `npm run start` 執行 layerling，它可以為 `.lyl` 設計提供一個
共用資料夾。`npm run start` 提供的是 `npm run build` 產生的內容，所以先執行一次建置。把 `LAYERLING_SHARED_PROJECTS_DIR`
指向啟動 layerling 的使用者可寫入的目錄（`/srv` 下的資料夾通常屬於 root，可以自己建一個或更改擁有者）並啟動：

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

起始頁隨後會以兩個分頁顯示設計：**伺服器** 對應共用資料夾，**瀏覽器** 對應這個瀏覽器中的設計。在「伺服器」分頁開啟時，**建立新的 3D 設計** 會在你所在的伺服器資料夾中開始新設計，**新增資料夾** 會建立子資料夾，分頁下方的路徑列會顯示你目前的位置並帶你回到上一層。把設計拖曳到資料夾或路徑列的某一層，或使用其選單裡的 **移至……**，就能移動設計。要把瀏覽器中的設計放到伺服器上，把它的卡片拖曳到「伺服器」分頁，或使用其選單中的 **放到伺服器上**；資料夾也可以用同樣方式連同裡面的所有內容一起放上去，在伺服器上仍是資料夾。要搬回來，在伺服器設計的選單中選擇 **放進此瀏覽器**，或把它的卡片拖曳到「瀏覽器」分頁：之後該設計只存在於此瀏覽器中，並會從伺服器資料夾移除，其他人也看不到了。

起始頁上的兩個按鈕省去了逐一移動設計的麻煩：**全部放到伺服器** 會一次把此瀏覽器的所有設計移入伺服器資料夾，並沿用原本的資料夾；而 **在伺服器上新增設計** 核取方塊會讓每個新設計都從伺服器資料夾開始，因此從第一次修改起就儲存在那裡。使用 **全部放到伺服器** 時，名稱在伺服器上已被佔用的設計會留在瀏覽器裡；新設計則會取得一個尚未被佔用的名稱。

頂端的搜尋框會搜尋整個伺服器資料夾，而不只是你目前所在的資料夾。每個結果都會說明它在哪個資料夾裡，
而那個資料夾本身就是一個按鈕：點擊就能過去，搜尋會被清空。資料夾也能按名稱找到。搜尋期間，
起始頁上的伺服器圖磚會顯示那邊有多少個相符項目。

設計選單裡的 **複製** 會建立它的副本。在伺服器上，檔案本身會被複製到原檔案旁邊，使用一個未佔用的名稱，連圖片一起複製——
不會重新打包，所以副本與原件的幾何完全一致。在瀏覽器裡，副本會成為獨立的設計，擁有相同的形狀、相同的歷史記錄和
自己的預覽圖片，並且在伺服器上不屬於任何人。

同一個選單裡的 **開啟副本** 會做同樣的事並立即開啟副本，方便嘗試新想法：無論你在副本中做什麼，原設計都保持原樣。

伺服器上的設計會自動存回伺服器，時間點是最後一次修改後五秒，以及你離開編輯器時。縮圖會放在檔案旁邊的
`.thumbnails` 中，設計的說明也放在那裡。只存在於瀏覽器裡的設計會留在那裡，不受影響。

儲存到伺服器的自訂形狀會放進儲存區頂端的 `Custom shapes` 資料夾，每個形狀一個 `.lyl` 及對應圖片。layerling 會在第一個
這樣的形狀出現時建立它；它是個普通資料夾，所以會顯示在起始頁上，裡面的形狀也能像任何設計一樣開啟和儲存。
無論走 Node 方式還是 `store.php`，都不需要額外設定。

在工作區設定中透過「儲存為新設計的預設值」儲存的設定也會保存在儲存區中，檔案為 `.settings/default.json`
（起始頁不會列出的隱藏資料夾）。如果瀏覽器因為資料被清除而遺失自己的設定，或是換了另一個瀏覽器，載入起始頁時會自動讀取這份設定，讓新設計再次以這些設定開始。整個儲存區共用一份預設值；以任何瀏覽器中最後一次儲存的為準。刪除該檔案即可恢復為各瀏覽器各自的預設值。

從伺服器開啟設計會得到一份私有的本機工作副本。存回時會先檢查伺服器上的修訂版本；如果期間有人改過該檔案，
layerling 會拒絕覆寫，並讓你重新載入或另存新檔。這是共用檔案儲存，不是同時協作編輯。

在具身分驗證的反向代理後面（例如 Authelia、oauth2-proxy、Cloudflare Access 或 HTTP Basic Auth），將 `LAYERLING_USER_HEADER` 設為代理所設定的標頭（例如 `LAYERLING_USER_HEADER=X-Forwarded-Email`，或在 Apache 中 `SetEnv LAYERLING_USER_HEADER Remote-User`），即可將每位使用者的設計隔離到 `.users/<user>/`。這只有在 layerling 僅能透過該代理存取、沒有人能直接對伺服器傳送任意標頭時才安全。

普通的登入名稱（`a-z`、`0-9`、`_.-`，最多 80 個字元）與一般電子郵件地址（`<local>@<domain>`，存為 `<local>_at_<domain>`）會維持原有資料夾名稱不變。含其他字元（例如變音字母、非拉丁文字、`+` 或結尾句點）的名稱、Windows 裝置名稱，以及超過 80 個字元的名稱，會使用 `<readable>~<checksum>`（若未留下任何 ASCII 字元則為 `user~<checksum>`），確保不同名稱不會共用同一資料夾；`LAYERLING_TEACHERS` 也會以完整登入名稱比對。更新後，原有的舊短名稱資料夾絕不會自動移動或刪除；該使用者首次登入時，伺服器會建立新資料夾，並在伺服器日誌中記錄一行提示，同時列出 `.users/<old>` 與 `.users/<new>`。請先確認舊資料夾屬於哪位使用者，再刪除空的 `.users/<new>` 並將 `.users/<old>` 重新命名為 `.users/<new>`（或將檔案移入 `.users/<new>`）。

#### 不用 Node：`store` 資料夾

以靜態匯出方式提供（Web 伺服器上的純檔案）的安裝無法自行寫入任何東西。針對這種情況，匯出中附帶了 `store.php`。
在 `index.html` 旁建立一個名為 `store` 且 Web 伺服器可寫入的資料夾，layerling 就會提供與上面相同的共用儲存，
包括資料夾等全部功能。沒有這個資料夾時該功能不會出現，編輯器裡的簡短指南會說明如何開啟。Web 伺服器需要 PHP。

PHP 預設會限制上傳大小（`upload_max_filesize` 與 `post_max_size`，僅幾 MB），而大型設計或包含多個設計的備份可能會更大。此時 `store.php` 會說明觸及了哪一項限制以及目前的數值；請在 `php.ini` 中調高兩者，或在 Docker 映像中於 `/usr/local/etc/php/conf.d/` 放入例如 `uploads.ini` 的設定檔（`upload_max_filesize = 512M`，`post_max_size = 512M`）。

該資料夾**沒有登入保護**：任何能存取該頁面的人都能讀取、寫入和刪除其中的內容。在家庭網路或工作坊裡這正是想要的；
在可公開存取的網站上，請保護它或乾脆不要使用。

資料夾中的任何內容都不應透過網址直接開啟：layerling 只透過 `store.php` 讀取與寫入它。在 Apache 上，`store.php` 會在資料夾中寫入一份 `.htaccess` 以拒絕所有直接請求。Apache 只在 `AllowOverride` 允許的地方讀取它（Debian 對 `/var/www` 的預設值是 `None`，會忽略它），而 nginx 與其他伺服器從不讀取它，因此請在那裡自行拒絕存取 `store/`（在 Apache 中：`<Directory /var/www/html/store> Require all denied </Directory>`，在 nginx 中：`location /store/ { deny all; }`）。`store.php` 也會檢查它儲存的每一份匯出檔，因此無論如何都會拒絕可能在瀏覽器中執行的檔案。

該資料夾也可以放在 Web 根目錄之外，那裡沒有任何位址能存取到它，無論有沒有 `.htaccess`：把
`LAYERLING_SHARED_PROJECTS_DIR`（Node 伺服器讀取的同一個設定）設為它的路徑——Apache 中用
`SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`，nginx 中用
`fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;`，Docker 中作為容器的環境變數。
這個資料夾隨後取代 `store`；它同樣必須存在，並且 Web 伺服器可以寫入。

部署時有一件事要記住：如果用會刪除多餘內容的選項來鏡像匯出檔案——`rsync --delete`、`robocopy /MIR`、WinSCP `-delete`——
請明確排除 `store`，否則每次更新都會清空專案。

### 學校與課堂

針對課堂、工作坊與自造者空間（makerspace），結合上述選項即可組成一套完整的自架教學環境（另見使用者指南中的[在學校與課堂中使用 layerling](https://layerling.com/guide/zh-tw/offline-and-install.html#using-layerling-in-schools-and-classes)）：

- **精簡介面與 Tinkercad 風格檢視：** 設定 `LAYERLING_SIMPLE_MODE=always`（或開啟 `?mode=simple`）即可使用按鈕更大且無外部連結的精簡工具列，也可使用 `LAYERLING_EDITOR_PROFILE`（[編輯器設定檔](#編輯器設定檔)）依班級挑選功能區工具與預設值。在設定中，**經典外觀** 提供與 Tinkercad 一致的網格、邊線與頂部打光，而 **先選取再移動** 則能防止誤拖曳。
- **集中儲存取代本機瀏覽器資料：** 掛載 `LAYERLING_SHARED_PROJECTS_DIR` 並設定 `LAYERLING_NEW_DESIGNS_ON_SERVER=always`（[`docs/docker`](docs/docker/README.md)），讓每個設計都以 `.lyl` 檔案儲存在學校或雲端伺服器上，而非留在電腦教室個別瀏覽器裡。
- **起始課程與半成品設計：** 將附有釘選在工作平面或實體上的 **備註** 以及學習單 **附件**（`.md`、`.txt`、圖片或 PDF）的半成品 `.lyl` 檔案放進共用資料夾，讓學生選擇 **開啟副本**，或直接把 `.lyl` 檔案發給學生。
- **每位學生獨立資料夾與教師存取：** 在受信任的教室區域網路中，依班級或學生建立子資料夾後，教師就能從起始頁開啟任何設計。若需個別學生登入，可在 layerling 前方架設具身分驗證的反向代理（HTTP Basic Auth 或學校 SSO，例如 Authelia、oauth2-proxy 或 Cloudflare Access）並設定 `LAYERLING_USER_HEADER`：每位學生只會看到自己的 `.users/<user>/` 資料夾，而教師則可在伺服器上檢視、預先放入起始檔案或開啟任何 `.users/<user>/*.lyl` 檔案。layerling 本身不包含內建班級代碼、內部學生帳號及 LMS 教學完成清單。
- **教師存取：** 在 `LAYERLING_TEACHERS` 中填入教師的登入名稱，以逗號分隔（例如 `LAYERLING_TEACHERS=teacher@school.org`）。之後他們的伺服器分頁會顯示一個 **學生** 資料夾，裡面是所有學生的資料夾，唯讀：開啟學生的設計會在教師自己的資料夾中建立副本，學生的檔案保持不變。
- **圍繞 layerling 的課堂工具：** 在 `<iframe>` 中嵌入你的副本的頁面，只要將其來源位址列入 `LAYERLING_EMBED_HOST_ORIGINS`（例如 `LAYERLING_EMBED_HOST_ORIGINS=https://class.example.org`，多個位址以逗號分隔），就能開啟已登入使用者的設計並在儲存時收到通知。留空時關閉；參見 [`docs/EMBEDDING.md`](docs/EMBEDDING.md)。

## 開發 layerling

想修改程式碼，就走這條路。

### 你需要什麼

- Node.js 22.18 或更新版本（指南和字型指令碼會直接載入 TypeScript 檔案，舊版本做不到）；24 也可以，Docker 映像用的就是它
- npm，隨 Node.js 一起提供

用 `node -v` 和 `npm -v` 檢查版本。如果這些指令沒有作用，請從 Node.js 官網安裝 Node.js，然後重新開啟終端機。

### 安裝與執行

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

沒有 Git？在 GitHub 頁面上點綠色的 **Code** 按鈕，選擇 **Download ZIP**，解壓縮後在解開的資料夾裡開啟終端機，
從 `npm install` 開始。

然後開啟 `http://127.0.0.1:3000/`。使用應用程式時讓終端機保持開啟；`Ctrl+C` 會停止開發伺服器。

想從另一台電腦透過名稱存取開發伺服器，例如 `http://myhost.local:3000/`，請在啟動前把該名稱列入環境變數
`LAYERLING_ALLOWED_DEV_ORIGINS`（多個名稱用逗號分隔，`*.local` 表示所有以 `.local` 結尾的名稱）。不設定時，
開發伺服器只回應 `localhost` 和 `127.0.0.1`。靜態匯出和 `npm run start` 不需要它。

在 Linux 和 macOS 上，`scripts/start-layerling.sh` 會替你完成每天的啟動：先更新程式碼工作目錄（如果你改過裡面的檔案就跳過），
啟動伺服器，等它回應後開啟瀏覽器。可以從任何位置執行，例如 `~/layerling/scripts/start-layerling.sh`。它需要 Git 和
Node.js，如上所述。如果 layerling 已經在該連接埠執行，它只會開啟瀏覽器，不會再啟動一個伺服器。3000 連接埠被別的程式佔用了？
用 `PORT=3100 scripts/start-layerling.sh` 啟動。它已在 Debian Linux（沒有桌面，所以瀏覽器這一步只印出位址）和
Windows shell 中測試過；macOS 尚未測試——如果在你的系統上表現異常，請在討論區告訴我們。

### 在容器中開發

不想安裝 Node.js？那就改用容器開發。你需要帶 Compose 的容器引擎——`docker compose` 或 `podman compose`
（SELinux 上的 Rootless Podman 也可以；compose 檔案裡的 `:z` 標誌會處理檔案標籤）：

```bash
docker compose -f docker/compose.dev.yml up
```

開啟 `http://127.0.0.1:3000/`。首次啟動會安裝相依套件；之後的啟動會直接進入支援熱重載的開發伺服器。按 `Ctrl+C` 停止。
如果更新了相依套件後發現有些東西還是舊的，刪除專案資料夾裡的 `node_modules/` 再重新啟動。

同時還在執行 `docker/compose.yml` 裡的正式環境容器？它也使用 3000 連接埠——把其中一個的主機連接埠改掉
（例如 `"3100:3000"`）。

### 常用指令

| 指令 | 用途 |
| --- | --- |
| `npm run typecheck` | TypeScript 檢查 |
| `npm run test` | 單元測試 |
| `npm run test:e2e` | 端對端測試 |
| `npm run build` | 正式版建置（由 `npm run start` 提供） |
| `npm run export` | 用於純 Web 代管的靜態匯出 |
| `npm run guide` | 從 `docs/guide` 建置使用者指南頁面（匯出和 `npm run dev` 也會這樣做） |
| `npm run guide:images` | 從執行中的程式重新拍攝指南圖片（需要 `npm run dev -- -p 3010`；見 `docs/guide/README.md`） |
| `npm run printers:update` | 從 OrcaSlicer 的設定重新整理印表機預設 |
| `npm run mcp:layerling` | 為 AI 用戶端啟動 MCP 伺服器（見下文） |

## layerling MCP Skill

layerling 內建一個本機 MCP 伺服器，供支援 MCP 工具的 AI 用戶端使用。它讓 AI 代理能夠檢查和操作一個執行中的
編輯器分頁：列出開啟的編輯器、讀取場景、建立、更新和選取物件、群組、切割和分離零件、列出 CAD 邊 ID、
套用倒角或圓角、抽殼實體、檢查錯誤並擷取視埠畫面。

**最簡單的方法：讓你的 AI 來做。**把這個專案的網址 `https://github.com/henmedia/layerling` 交給你的 AI 助理，然後寫：「我想透過 layerling 的 MCP 伺服器和你一起建立 3D 模型。請在我的電腦上把一切設定好。」它會下載並安裝 layerling，自己連上 MCP 伺服器，準備好後告訴你。這需要一個能在你電腦上工作的 AI，例如 Claude 應用程式的 Code 分頁、Claude Code、Codex、Antigravity 或 Grok Build；瀏覽器裡的聊天無法安裝任何東西。如果不成功，請依照下面的步驟操作。

它針對本機開發伺服器運作。在正式版建置和靜態託管中，MCP 路由是停用的，除非伺服器用存取權杖開啟它
（[見下文](#讓-ai-用戶端存取-nas-或伺服器上的副本)）；在 layerling.com 上它一律關閉。

1. 在專案資料夾中用 `npm run dev` 啟動 layerling（見[安裝與執行](#安裝與執行)）。
2. 開啟一個編輯器分頁，例如 `http://127.0.0.1:3000/?editor=1`——也可以不開：當沒有編輯器開啟時，第一個需要它的工具會幫你開啟瀏覽器並進入編輯器（NAS 或伺服器上的副本不適用；`LAYERLING_MCP_OPEN_EDITOR=0` 可關閉此行為）。
3. 按下面的說明連線你的 AI 用戶端。它會自行用
   `node scripts/layerling-mcp-server.mjs` 啟動 MCP 伺服器。

主要工具名稱包括 `layerling_list_editors`、`layerling_read_scene`、`layerling_list_objects`、
`layerling_shape_settings`、`layerling_create_shape`、`layerling_update_object`、`layerling_list_edges`、`layerling_apply_edge_treatment`、
`layerling_hollow_object`、`layerling_make_lid`、`layerling_make_mold`、`layerling_offset_object`、`layerling_cut_out`、`layerling_punch`、`layerling_array_objects`、`layerling_set_section_view` 和 `layerling_capture_image`。

### Claude Code

無需安裝：儲存庫已經包含 `.mcp.json`，它會為本專案註冊 MCP 伺服器；還包含一份位於 `.claude/skills/layerling-mcp-skill`
的技能副本，這正是 Claude Code 尋找技能的位置。在 Claude Code 中開啟 layerling 資料夾並提問：

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Claude Desktop

Claude Desktop 不會讀取專案的 `.mcp.json` 或技能檔案，但可以透過自己的設定使用同一個 MCP 伺服器。在那裡新增伺服器，
以 [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json) 為範本，並把指令碼路徑替換成
你電腦上的絕對路徑。重新啟動 Claude Desktop 後，提問：

```text
Use the layerling MCP tools to list open editors, inspect the scene, and modify the selected object.
```

### Codex

把 `docs/skills/layerling-mcp-skill` 中的技能複製到你的 Codex 技能資料夾。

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

然後在 Codex 設定中新增一個 MCP 伺服器項目，以 [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)
為範本，並把指令碼路徑替換成你電腦上的絕對路徑。重新啟動 Codex 並提問：

```text
Use $layerling-mcp-skill to list my open layerling editors and inspect the current scene.
```

### Antigravity

Google Antigravity（應用程式，以及命令列工具 `agy`）在 layerling 資料夾中工作時，會自動找到儲存庫裡 `.agents/skills/layerling-mcp-skill` 的技能副本。若想在任何資料夾中都能使用，請把技能複製到 Antigravity 的全域技能資料夾。自 2026 年 6 月 18 日起，Gemini CLI 已無法再用於個人 Google 帳號（免費、AI Pro 和 Ultra），由 Antigravity 取代。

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

然後把這台伺服器新增到 Antigravity 的全域設定 `~/.gemini/config/mcp_config.json`（在應用程式中：Customizations › Installed › MCP Servers），以 [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json) 為範本，並把指令碼路徑替換成你電腦上的絕對路徑。Antigravity 不會讀取專案資料夾裡的伺服器檔案。開始新的對話（如果工具沒有出現，請重新啟動 Antigravity）並提問：

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Grok Build

Grok Build 是 xAI 的命令列工具（`grok`），它也會讀取專案裡的 `.mcp.json`：在 layerling 資料夾中啟動它，伺服器就已接好。在其他位置，用 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` 加入，並換成你電腦上的完整路徑。網頁上、其應用程式裡或 X 上的 Grok 聊天做不到這一點，因為它無法在你的電腦上啟動任何程式。我們自己還沒有試過 Grok Build。

### For AI assistants setting this up

If a user gave you this repository and asked you to set up layerling so that they can build with you through MCP:

1. Get layerling into a folder `layerling` in the user's home folder: clone `https://github.com/henmedia/layerling` and run `npm install` there. It needs Git and Node.js 22.18 or newer. On Windows, `powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart` installs both if they are missing, clones, installs and puts a "Start layerling" shortcut on the desktop; on a Mac, `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh` clones and installs, and names what is missing.
2. Start layerling with `npm run dev` in that folder, as a process that keeps running in the background. It serves `http://127.0.0.1:3000/`, and you can only build while it runs.
3. Register the MCP server in your own client: command `node`, argument the absolute path to `scripts/layerling-mcp-server.mjs`. Claude Code and Grok Build pick up the repo's `.mcp.json` when they work in the layerling folder; for Claude Desktop, Codex and Antigravity use the templates in `docs/mcp/` and the sections above. Antigravity reads MCP servers only from its global `~/.gemini/config/mcp_config.json`, so the path there must be absolute.
4. Install the skill from `docs/skills/layerling-mcp-skill` where your client looks for skills. Claude Code (`.claude/skills`) and Antigravity (`.agents/skills`) find the copies in the repo by themselves.
5. Restart your client if it loads MCP servers only at start, then call `layerling_list_editors`. When no editor is open, the first tool that needs one opens it in the browser.
6. Tell the user that layerling is ready, that layerling has to be running whenever they want to build with you (the desktop shortcut or `npm run dev` starts it), and suggest a first part to build.

### 讓 AI 用戶端存取 NAS 或伺服器上的副本

你自己代管的副本（NAS 上的 Docker 映像、家用伺服器）可以讓 AI 用戶端透過網路操作其開啟的編輯器。它**預設關閉**，
因為任何能操作這個橋接的人都能讀取和修改開啟的設計。用伺服器上的兩個設定開啟它，這些設定會在啟動時讀取——現成映像無需重新建置：

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "a-long-random-secret-of-at-least-16-characters"
```

沒有至少 16 個字元的權杖，橋接就會保持關閉。然後：

1. 在瀏覽器中開啟該副本的一個編輯器分頁，例如 `http://nas:3000/?editor=1`，並保持開啟。
2. 把位址和同一個權杖交給 MCP 用戶端：在它的設定中設定 `LAYERLING_URL=http://nas:3000` 和
   `LAYERLING_MCP_TOKEN=<the token>`（參見 `docs/mcp` 中的範例）。

權杖保護這些指令：只有傳送它的用戶端才能列出或操作編輯器。編輯器頁面不需要權杖，但只有當它們是該副本的頁面，
並且是透過只有你自己網路中的人才能使用的位址或名稱（IP 位址、不帶點的名稱，或以 `.local` 或 `.lan` 結尾的名稱）開啟時，
才會計入。這樣可以防止網際網路上的網頁透過你的瀏覽器存取你的 NAS。如果你透過真實網域開啟副本，例如在反向代理後面，
請把它列入 `LAYERLING_MCP_ALLOWED_HOSTS`（逗號分隔）。在你信任的網路上使用它，超出該範圍的任何情況都使用 HTTPS：
權杖是在請求標頭中傳輸的。

## 參與貢獻

歡迎貢獻，你不需要是 3D 列印專業人士也能幫忙——把這份 README 裡的一句話寫得更清楚也算。適合入手的地方：

- 編輯器錯誤修正
- 幾何與布林測試案例
- 匯入和匯出的邊界情況（STL、OBJ、3MF、STEP、SVG、DXF）
- 介面細節調整
- 說明文件截圖和影片
- 無障礙與效能改進

提交提取要求前請閱讀 [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md)。每個版本的變更見
[版本說明](docs/CHANGELOG.md)。

## 安全性

安全敏感的問題請不要公開提交。回報流程見 [.github/SECURITY.md](.github/SECURITY.md)。

## 來源

layerling 是 Formsmith746 和 SketchForge 貢獻者所開發的 [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D)
的分支。該分支於 2026 年 9 月 16 日從 SketchForge 1.0.9 開始。SketchForge 仍是一個出色的專案，
也是本專案存在的原因。

## 商標

Tinkercad 是 Autodesk, Inc. 的商標。layerling 是一個獨立專案，與 Autodesk 沒有關聯，也未獲其認可或贊助。

### layerling 這個名稱與官方網站

程式碼是依 AGPL 授權的自由軟體：只要遵守授權條款，你就可以複製、修改和執行它。但授權條款並未賦予你將「layerling」
這個名稱、它的標誌或外觀用於其他產品的權利（參見授權條款第 7e 條，該條允許此一保留）。如果你發布分支（fork）或副本，
請為它取一個自己的名稱、使用自己的標誌，並清楚說明這是一個獨立版本，而不是官方版本。

唯一的官方網站是 **https://layerling.com**。其他使用這個名稱或嵌入編輯器的網站並非由本專案營運，我們無法為它們的
行為擔保。layerling 不需要帳號，也沒有任何社群媒體帳號：自稱「layerling official」的帳號不是我們。

## 授權條款

著作權所有 (C) 2026 layerling 貢獻者。
著作權所有 (C) 2026 SketchForge 貢獻者。

layerling 是 SketchForge-3D 的修改版本，依 **GNU Affero 通用公共授權條款第 3.0 版（僅此版本）**
（`AGPL-3.0-only`）授權——與原專案相同。見 [LICENSE](LICENSE)。

如果你修改了 layerling 並讓其他人透過網路使用修改後的版本，授權條款第 13 條要求你向他們提供對應的原始碼。
起始頁正是為此提供了一個 **GitHub** 連結：在建置時把 `NEXT_PUBLIC_SOURCE_CODE_URL` 設為你的建置所依據之原始碼的公開 URL。

二級英語點字（UEB）轉換使用 [liblouis](https://github.com/liblouis/liblouis) 3.40.0（未經修改地編譯為 WebAssembly，位於 `apps/web/public/liblouis/`），採用 **GNU Lesser General Public License v2.1 or later**（`LGPL-2.1-or-later`；見 `apps/web/public/liblouis/COPYING.LESSER`）授權。
