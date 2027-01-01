<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="layerling 로고">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">3D 프린팅을 위한 간편한 3D CAD</h3>
        <p align="right">
          눈으로 보는 CAD: 사전 지식 없이 입체를 직접 다루며 만들고, 결과는 정밀합니다. 브라우저에서, 계정 없이.
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="GNU AGPLv3 라이선스" src="https://img.shields.io/badge/license-AGPLv3-663399"></a>
    <img alt="계정 불필요" src="https://img.shields.io/badge/no%20account-nothing%20to%20sign%20up%20for-dd7906">
    <img alt="3D 프린팅용으로 제작됨" src="https://img.shields.io/badge/made%20for-3D%20printing-ff9e2c">
    <a href="#layerling-mcp-스킬"><img alt="AI로 제어 가능" src="https://img.shields.io/badge/AI--drivable-MCP%20server-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.cs.md">Čeština</a> · <a href="README.da.md">Dansk</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.hu.md">Magyar</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.nb.md">Norsk</a> · <a href="README.pl.md">Polski</a> · <a href="README.pt-br.md">Português (Brasil)</a> · <a href="README.pt-pt.md">Português (Portugal)</a> · <a href="README.ro.md">Română</a> · <a href="README.sl.md">Slovenščina</a> · <a href="README.fi.md">Suomi</a> · <a href="README.sv.md">Svenska</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.he.md">עברית</a> · <a href="README.ar.md">العربية</a> · <a href="README.th.md">ไทย</a> · <strong>한국어</strong> · <a href="README.ja.md">日本語</a> · <a href="README.zh-cn.md">简体中文</a> · <a href="README.zh-tw.md">繁體中文</a></p>
</div>

<p align="center">
  <img src="docs/media/ready-to-use.webp" width="800" alt="layerling으로 만든 여섯 가지: Gridfinity 수납함, 뚜껑이 있는 Raspberry Pi 케이스, 기어·나사·스프링, 피규어가 있는 조립 블록, 벽돌집, 꽃병 두 개">
</p>

<p align="center"><em>모두 layerling에서 만들었습니다</em></p>

<p align="center"><a href="https://layerling.com/guide/ko/index.html"><strong>사용자 가이드</strong></a> — 사진과 함께 단계별로 안내합니다</p>

## 누구를 위한 도구인가

3D 프린터를 가지고 계시고, 전문적인 CAD 경력보다는 어딘가에 꼭 맞는 부품이 필요하신 분들을 위한 도구입니다. layerling은 CAD 프로그램을 한 번도 써 보지 않았더라도 배우기 쉽습니다. 평면 도면과 구속 조건 목록에서 시작하지 않습니다. 플레이트 위에 입체를 놓고, 합치고, 구멍을 뚫으면서 부품이 눈앞에서 만들어지는 것을 볼 수 있습니다.

<p align="center">
  <img src="docs/media/four-steps.webp" width="800" alt="네 단계로 블록에서 상자까지: 블록, 둥근 모서리, 칸막이가 있는 속 비우기, 글자가 있는 뚜껑">
</p>

처음부터 전부 만들 일은 드뭅니다. 나사산, 뚜껑, 케이스 부품, Gridfinity 수납함, 조립 블록 등 많은 것이 준비되어 있어 원하는 치수만 정하면 됩니다. 그 밖의 것은 스케치, 모깎기, 속 비우기로 만듭니다. 지오메트리는 정밀하게 유지되며 STEP으로 내보낼 수 있습니다. 완전한 전문가용 CAD 패키지는 아니므로 파라메트릭 타임라인이나 어셈블리 기능은 없습니다. 그래서 쉽습니다.

무료이며 계정도 설치도 필요 없습니다. **https://layerling.com/** 을 열고 바로 만드시면 됩니다. 디자인은 사용자의 브라우저에 보관되며, 직접 사본을 운영한다면 자신의 서버에 보관됩니다.

**직접 설치해 실행할 수도 있습니다**: 앱으로 설치하면 인터넷 없이도 실행되며, Windows, NAS 또는 홈 서버에서 직접 호스팅할 수도 있습니다 — [시작하기](#시작하기)를 참고하세요.

## 할 수 있는 일

- **바로 사용할 수 있는 것들** – 100가지가 넘는 도형과 도구를 원하는 치수로:
  - **정리와 수납:** Gridfinity 수납함과 베이스플레이트, 긴 구멍 타공판용 후크·상자·컵, openGrid, 프렌치 클리트, 사진으로 만드는 공구 트레이.
  - **케이스와 전자 부품:** Raspberry Pi를 비롯한 여러 보드, USB·HDMI·네트워크 포트 구멍, 팬, 스테핑 모터, 스크류 보스, 스냅핏, 뚜껑, 구멍 패턴.
  - **기계 요소:** 나사산, 나사와 너트, 기어, 풀리, 베어링, 스프링, 경첩, 케이블 체인, 빔과 홈 프로파일.
  - **놀이와 만들기:** 가지고 있는 블록과 맞는 조립 블록과 피규어, 구슬 트랙, 플렉시 피규어, 직소 퍼즐, 쿠키 커터, 몰드.
  - **모형 제작:** 문, 창문, 지붕, 계단, 벽돌 벽.
  - **장식과 표지판:** 꽃병, 전등갓, 액자, 보석, 표면 텍스처, 네임택, QR 코드, 점자.
- **간단한 도형으로 시작하기** – 도형을 플레이트에 끌어다 놓고, 구멍으로 바꾸고, 그룹화하고, 정렬하고, 다른 부품에 스냅하고, Alt를 누른 채 드래그하여 복사합니다. 필요하면 정확한 크기와 위치를 입력하고, 어떤 면에든 작업 평면을 놓고, 경사진 면에도 도형을 놓을 수 있습니다. 긴 객체 목록은 폴더로 깔끔하게 정리합니다.
- **모서리 다듬기** – 어떤 모서리든 모따기나 모깎기를 할 수 있고, 오목하게 파내거나 서로 다른 두 크기로 모깎기하고 모서리를 따라 몰딩을 붙일 수도 있으며, 나중에 바꾸거나 없앨 수 있습니다. 지오메트리는 정밀하게 유지됩니다.
- **그리고 형태 만들기** – 정확한 길이와 각도의 스케치를 돌출, 회전, 스윕, 로프트로 바디로 만들고, 사진을 선으로 따라 그릴 수도 있습니다. 바디를 균일한 벽 두께로 속 비우기, 평면에서 분할하거나 늘리기, 오프셋, 펀치, 볼록 껍질, 블렌드, 어댑터, 교집합도 가능합니다.
- **서로 딱 맞는 부품** – 나사산(미터법, UNC/UNF/UNEF/8-UN, G, NPT), 나사, 너트, 탭 구멍, 열삽입 인서트와 자석용 구멍, 끼워 맞춤식, 걸쇠식 또는 패킹이 있는 뚜껑, 출력하자마자 움직이는 경첩과 케이블 체인, 기어(웜 및 오목 웜 휠 구동 포함), GT2/HTD/T5/AT5·V홈·로프 풀리(선택적 스러스트 링 또는 볼 베어링 시트 포함), 출력 전 유격 확인, 먼저 출력해 보는 작은 맞춤 시험편.
- **출력 잘하기** – 230종이 넘는 프린터 빌드 플레이트, 디자인 하나에 여러 플레이트, 표시되는 오버행, 얇은 벽과 떠 있는 부품을 찾아 주는 출력 점검, 서포트 리브, 다색 출력을 위한 페인트.
- **가져오기와 내보내기** – STL, OBJ, 3MF, STEP, SVG, DXF를 가져오고, 내려받은 메시를 정밀한 바디로 바꿉니다. STL, 3MF, OBJ는 색상과 함께, 그 밖에 STEP, SVG, DXF와 1:1 도면(PDF)을 내보낼 수 있습니다. 모델이 한 바퀴 도는 모습을 동영상이나 움직이는 GIF로 저장해 보여 줄 수도 있습니다. 원하면 부품을 서로 떨어뜨려 보여 줄 수도 있습니다.
- **나에게 맞는 작업 방식** – 28개 언어, 밀리미터 또는 인치, 슬라이서와 같은 마우스 버튼, 3D 마우스, 태블릿과 펜, 명령 검색(Ctrl+K), 직접 정하는 단축키와 리본, 수업용 간편 모드.

**[layerling이 할 수 있는 모든 것](https://layerling.com/guide/ko/features.html)** – 모든 옵션이 담긴 전체 목록은 사용자 가이드에 있습니다.

**[모든 도형과 설정(PDF)](https://layerling.com/downloads/layerling-shapes-ko.pdf)** – 라이브러리의 모든 도형과 각 설정, 범위, 기능을 담았습니다.

> **AI가 함께 제작을 도와줄 수 있습니다.** layerling은 MCP 서버를 기본 제공합니다. Claude, Codex, Antigravity 같은 AI 클라이언트가 열려 있는
> 에디터를 보고, 사용자가 지켜보는 동안 그 안에서 작업합니다. 도형을 추가하고, 치수를 바꾸고, 모서리를 둥글게 다듬고, 장면을 다시 읽어 옵니다.
> 직접 실행하는 사본에서 쓸 수 있으며, layerling.com에서는 AI 연결이 꺼져 있습니다. 설정 방법은 [layerling MCP 스킬](#layerling-mcp-스킬)을 참고하세요. 가장
> 쉬운 방법: AI 어시스턴트에게 이 프로젝트 링크를 전달하고 모든 설정을 대신 해 달라고 요청하세요.

### Tinkercad에서 넘어오셨나요?

모두 익숙하실 것입니다. 플레이트, 솔리드와 구멍, 그룹화 및 그룹 해제, 묶기(Ctrl+B), Alt+드래그로 복제, Cruise처럼 도형을 면 위에 내려놓기까지. 설정에서 클릭 한 번이면 작업 영역도 Tinkercad처럼 보입니다. layerling이 더하는 기능은 위에 나열되어 있습니다.

### 동영상

다른 크리에이터들이 제작한 영상입니다 (본 프로젝트 공식 제작이 아닙니다):

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) – HL ModTech (영어). Tinkercad 사용자가 만든 재생목록으로, 현재까지 약 23분 분량의 layerling 살펴보기(Tinkercad를 확장한 무료 브라우저 기반 CAD), 기능 심층 탐구, 그리고 3D 출력 나사산에 관한 짧은 업데이트 영상이 포함되어 있습니다.
- [Layerling – Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) – Making Layers (영어). layerling에 관한 시리즈로, 현재까지 Tinkercad에서 넘어오는 사용자를 위한 개요 영상인 “Tinkercad alternative / upgrade? Introducing Layerling!”과 스케치 도구를 다루는 “Layerling Sketch Tools!”가 올라와 있습니다.
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) – TECHNOBENTO (영어). layerling 관련 재생목록으로, 현재까지 “A new way to sketch in Layerling” 영상이 올라와 있습니다.
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) – Printology (영어). layerling 관련 재생목록으로, 현재까지 “I'm 100% In on Layerling - The Next Big Free CAD”와 “Layerling Features That Blow Tinkercad Out Of The Water” 영상이 포함되어 있습니다.
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) – Maker Mates Studio 3D Printing (영어). Tinkercad 사용자가 직접 layerling을 사용해 보고 두 도구를 비교하는 영상입니다.
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) – Print N Repeat (영어). layerling 관련 재생목록으로, 현재까지 “The EASIEST Way to Design Hinges in Layerling”과 “The EASIEST Way to 3D Model Threads!” 영상이 올라와 있습니다.
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) – 3D BOE (독일어). 입문 및 실습을 위한 독일어 재생목록으로, 기본 조작과 속 비우기를 비롯해 뚜껑·경첩·걸쇠가 달린 상자, 나사형 뚜껑이 있는 병, 열쇠고리, 체스 말, 쿠키 커터 등 단계별 프로젝트를 다룹니다.
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) – Oficina 3D Maker (포르투갈어). 입문자를 위한 포르투갈어 재생목록으로, 현재까지 3D 모델링 첫걸음, 브라우저에서 layerling 알아보기, 꽃병 만들기, 속이 빈 벽·뚜껑·모따기, 그리고 결합 및 구멍 패턴까지 총 5개의 영상이 있습니다.
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) – Random Maker (스페인어). layerling 첫인상부터 완성 프로젝트까지 다루는 스페인어 재생목록으로, Tinkercad와의 차이점, 항목별 상세 비교, 프로젝트 이전 방법 등을 소개합니다.
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) – Fulcro 1900 (스페인어). layerling 프로젝트 재생목록으로, 현재까지 Tinkercad보다 더 완성도 높은 무료 도구로서의 layerling 소개, 책상용 소품(모델 3종), 휴대폰 케이스, 나사봉·너트·볼트 제작 영상이 포함되어 있습니다.
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) – Werkplaats Marc (네덜란드어). layerling 관련 재생목록으로, 현재까지 Tinkercad 사용자를 위한 첫 살펴보기(“Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360”)와 사진 따라 그리기, 회전 조형, 경로를 따라 스윕하기를 다루는 스케치 튜토리얼(“Schetsen Uitgelegd”)이 올라와 있습니다.
<!-- videos:end -->

## 시작하기

가장 빠른 방법은 호스팅된 버전을 이용하는 것입니다. 설치할 것도, 가입할 것도 없습니다 — 열어서 바로 만드세요:

**https://layerling.com/**

이 섹션의 나머지 부분은 직접 사본을 실행하는 방법을 다룹니다. 내 컴퓨터에서 실행하거나 작업실의 컴퓨터에 띄워 모두가 브라우저로 접속할 수 있습니다. 어디에서 실행하든 외부로 전송되는 데이터는 없습니다. 디자인은 만든 브라우저 안에(또는 직접 설정한 서버 폴더에) 남으며, 내보낸 파일은 사용자의 컴퓨터로 직접 다운로드됩니다.

### Windows 빠른 시작

터미널을 써 본 적이 없으신가요? 아직 아무것도 설치되지 않은 Windows 11(또는 최신 Windows 10) PC에서 **PowerShell**(시작 메뉴에서 검색, 관리자 권한 불필요)을 열고 아래 한 줄을 붙여넣으세요:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Git과 Node.js가 없으면 자동으로 설치하고, `%USERPROFILE%\layerling` 폴더에 layerling을 내려받은 뒤 브라우저에서 `http://127.0.0.1:3000/` 주소로 열어 줍니다. layerling을 사용하는 동안 PowerShell 창은 열어 두셔야 하며, 해당 창에서 `Ctrl+C`를 누르면 종료됩니다.

layerling을 **업데이트**하고 싶을 때마다 똑같은 한 줄을 다시 실행하시면 됩니다. 기존 폴더를 인식해 다시 내려받지 않고 최신 버전만 가져옵니다. 스크립트 원본은 [`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1)에 있으므로 실행 전에 내용을 직접 확인하거나, PowerShell에 파이프로 넘기지 않고 로컬에 내려받아 실행할 수도 있습니다.

#### 나중에 다시 열기

위 한 줄 명령을 실행하면 바탕 화면에 **“Start layerling”** 바로가기도 생성됩니다. 다음에 layerling을 다시 열고 싶을 때 이 바로가기를 더블 클릭하면 PowerShell 명령이나 재설치·재다운로드 없이 서버가 켜지고 브라우저가 자동으로 열립니다. 또한 (폴더에 직접 수정한 변경 사항이 없다면) **layerling을 먼저 업데이트한 뒤** 서버가 실제로 준비되었을 때 브라우저를 엽니다. 창에는 업데이트 확인 결과(예: “layerling is up to date - version 1.183.0”)가 표시됩니다. layerling이 이미 실행 중이면 두 번째 서버를 띄우거나 실행 중인 버전을 덮어쓰지 않고 페이지만 열어 줍니다. 다른 드라이브 등 다른 위치에 layerling을 두고 싶으시다면 원하는 폴더 경로를 지정해 스크립트를 실행하세요:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

이전 버전 스크립트로 만든 바로가기가 있다면 한 줄 명령을 한 번 더 실행하세요. 새 바로가기로 교체됩니다.

수동으로 실행하는 편을 선호하신다면 PowerShell을 열고 다음을 실행하세요:

```powershell
cd -LiteralPath "$env:USERPROFILE\layerling"
npm.cmd run dev
```

그다음 직접 `http://127.0.0.1:3000/`을 여시면 됩니다. 어느 쪽이든 해당 창에서 `Ctrl+C`를 누르면 중지됩니다.

### macOS 빠른 시작

Mac에서는 **터미널(Terminal)** 앱을 열고(Cmd+Space를 누른 뒤 `Terminal` 입력 후 Enter) 아래 한 줄을 붙여넣으세요:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Git과 Node.js 22.18 이상이 필요합니다. 둘 중 하나가 없으면 스크립트가 무엇을 설치해야 하는지 안내하고(macOS에서는 Git이 포함된 개발자 도구를 창으로 안내하고, Node.js는 [nodejs.org](https://nodejs.org) 설치 프로그램으로 받을 수 있으며, Homebrew가 있으면 자동으로 설치합니다) 중단되므로, 설치 후 같은 줄을 다시 실행하시면 됩니다. 그런 다음 `~/layerling` 폴더에 layerling을 내려받고 바탕 화면에 **“Start layerling”**을 생성한 뒤 브라우저에서 `http://127.0.0.1:3000/`으로 layerling을 엽니다. layerling을 사용하는 동안 터미널 창을 열어 두셔야 하며, 해당 창에서 `Ctrl+C`를 누르면 종료됩니다.

**업데이트**가 필요할 때마다 같은 줄을 다시 실행하세요. 기존 폴더는 유지되며 layerling을 시작할 때 먼저 최신 버전을 받아 옵니다. 스크립트 원본은 [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh)에 있으므로 실행 전에 동작을 읽어 보실 수 있습니다. 다른 폴더를 지정하려면(스크립트를 내려받은 뒤) `LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh`처럼 실행하세요. 아직 실제 Mac 환경에서 테스트되지 않았으므로 문제가 발생하면 GitHub Discussions에 알려 주세요.

### Docker

Node.js를 설치하지 않고 PC, NAS(Synology, Unraid 등) 또는 홈 서버에서 layerling을 실행하려면 Docker Hub의 공식 이미지 **`henmedia/layerling`**(동일한 이미지인 **`ghcr.io/henmedia/layerling`**도 사용 가능)을 사용하세요. 모든 릴리스는 amd64 및 arm64(Raspberry Pi, ARM NAS)용으로 버전 번호 태그와 `latest` 태그로 배포됩니다. 앱은 **3000**번 포트를 사용합니다.

Docker가 처음이신가요? [Docker에서 layerling 실행하기, 단계별 가이드](docs/docker/en/docker-step-by-step.md)는 Windows, macOS, Linux에서 Docker 설치부터 layerling 실행, 내 컴퓨터 폴더에 디자인 파일 저장까지 처음부터 안내합니다.

가장 빠른 실행 방법은 아래 명령 한 줄입니다:

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`-v` 옵션은 시작 페이지의 미리보기 이미지를 `layerling-thumbnails`라는 Docker 볼륨에 보관하므로 업데이트 후에도 유지됩니다. 이 옵션이 없으면 이미지가 컨테이너 내부에 저장되어 컨테이너를 다시 생성할 때마다 사라집니다(디자인 파일 자체는 브라우저나 서버 폴더에 있으므로 영향을 받지 않습니다). 컨테이너 관리자가 있는 NAS(Synology Container Manager, Unraid, Portainer)에서는 레지스트리(Docker Hub)에서 `henmedia/layerling`을 검색하거나 `henmedia/layerling:latest`를 입력하고, 포트 3000을 매핑한 뒤 `/app/.codex/project-thumbnails` 경로에 볼륨을 추가하세요. 업데이트하려면 이미지를 다시 풀(pull)한 뒤 컨테이너를 다시 생성하면 됩니다(또는 Watchtower 사용). **Unraid**의 경우 Community Applications 스토어에도 등록되어 있습니다. “Layerling”을 검색해 몇 번의 클릭으로 설치할 수 있으며, [jbat66](https://github.com/jbat66/unraid-templates)이 관리하는 템플릿에는 Unraid 공유 폴더에 서버 저장소를 설정하는 구성이 이미 포함되어 있습니다.

이미지 태그는 GitHub 릴리스 이름이 `v1.42.0`인 것과 달리 **“v”가 없는** 순수 버전 번호(`ghcr.io/henmedia/layerling:1.42.0`)를 씁니다. pull만 하면 새 이미지를 받아 올 뿐, 이미 실행 중인 컨테이너는 삭제 후 다시 생성하기 전까지 계속 이전 버전으로 실행됩니다:

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' layerling`을 실행하면 현재 컨테이너가 실제로 어떤 버전을 실행 중인지 확인할 수 있습니다. 서버 저장소용 폴더를 마운트했다면 같은 `-v` 옵션을 다시 추가하세요.

직접 이미지를 빌드해 쓰려면 저장소에 포함된 [`Dockerfile`](docker/Dockerfile)과 [`compose.yml`](docker/compose.yml)을 사용하세요:

1. **Docker 설치하기.** Windows 또는 macOS에서는 [Docker Desktop](https://www.docker.com/products/docker-desktop/)을 설치하고 실행합니다. Linux 또는 NAS에서는 Compose를 지원하는 Docker(`docker compose` 또는 단독 실행 파일 `docker-compose`)가 필요합니다.
2. **파일 내려받기.** 저장소를 ZIP으로 내려받아([Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)) 압축을 풀거나 git으로 복제합니다:
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **시작하기.** 프로젝트 폴더에서 터미널(Windows에서는 PowerShell 등)을 열고 실행합니다:
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   구형 단독 바이너리를 쓰는 경우 `docker compose` 대신 `docker-compose`를 입력하세요. Docker가 이미지를 빌드하고 백그라운드(`-d`)로 컨테이너를 실행합니다. 첫 빌드는 약 2~3분 걸립니다. `--build`를 빼면 직접 빌드하는 대신 미리 빌드된 이미지를 받아 옵니다.
4. **열기.** 같은 컴퓨터에서는 **`http://localhost:3000/`**, 같은 네트워크의 다른 기기에서는 **`http://<서버-IP>:3000/`**으로 접속합니다.

일상적인 관리 명령:

- **중지:** `docker compose -f docker/compose.yml down`
- **재시작:** `docker compose -f docker/compose.yml up -d`
- **업데이트** (새 코드를 받거나 새 ZIP 압축을 푼 후): `docker compose -f docker/compose.yml up -d --build`; 미리 빌드된 이미지를 쓰는 경우 `docker compose -f docker/compose.yml pull` 후 `up -d` 실행

**앱으로 설치하기 및 오프라인 사용에는 HTTPS와 정적 내보내기가 필요합니다.** 브라우저는 `https://` 주소나 `localhost`에서만 앱 설치와 오프라인 캐시를 허용하며, 일반 `http://192.168.x.x:3000` 주소에서는 둘 다 제공하지 않습니다(해당 환경에서는 layerling도 설치 안내를 숨깁니다). HTTPS를 적용하더라도 오프라인 파일(`sw.js`)은 정적 내보내기([정적 호스팅: 웹 서버의 일반 파일로 제공](#정적-호스팅-웹-서버의-일반-파일로-제공) 참고)에만 생성되며 서버 버전을 실행하는 이 Docker 이미지에는 포함되지 않습니다. 네트워크에서 설치 및 오프라인 사용이 필요하다면 정적 내보내기를 HTTPS로 제공하세요. 컨테이너 앞단에 HTTPS 주소를 두려면 Caddy나 nginx 같은 리버스 프록시와 인증서(예: mkcert)를 사용하면 됩니다.

이 이미지는 프로덕션 모드로 `node apps/web/server.js`를 실행하므로 별도로 켜지 않는 한 MCP 브리지가 꺼져 있습니다([AI 클라이언트가 NAS 또는 서버의 사본에 접근하도록 허용](#ai-클라이언트가-nas-또는-서버의-사본에-접근하도록-허용) 참고). 공유 프로젝트 폴더를 제공하려면 쓰기 가능한 디렉터리를 바인드 마운트하고 `compose.yml`에서 `LAYERLING_SHARED_PROJECTS_DIR`을 컨테이너 내부 마운트 경로로 지정하세요(예: `./shared-projects:/shared-projects`와 `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"`, `docker/compose.yml`의 상대 경로는 `compose.yml` 위치를 기준으로 해석되므로 체크아웃에서는 `./shared-projects`가 `docker/shared-projects`를 뜻합니다. [네트워크에서 디자인 공유하기](#네트워크에서-디자인-공유하기) 참고). 컨테이너는 사용자 번호 999로 실행되므로 해당 사용자가 폴더에 쓸 수 있도록 권한을 주어야 합니다(`sudo chown 999:999 docker/shared-projects`를 실행하거나, 서비스 설정에 본인의 사용자·그룹 번호(`id -u`, `id -g`로 확인)인 `user: "1000:1000"`을 추가해 본인 권한으로 실행). 권한이 없으면 시작 페이지에 폴더가 보이더라도 저장할 수 없습니다. 설정 변경 후에는 반드시 `docker compose -f docker/compose.yml up -d`를 실행하세요(`docker compose -f docker/compose.yml restart`는 이전 설정을 유지합니다). `docker exec <컨테이너> printenv LAYERLING_SHARED_PROJECTS_DIR`로 현재 적용된 경로를 확인할 수 있습니다.

모든 디자인을 브라우저가 아닌 서버 폴더에만 저장하고 싶다면, 전용 compose 파일과 설정을 검사하고 폴더를 백업하며 업데이트 실패 시 롤백해 주는 업데이트 스크립트를 포함한 영어/독일어 전체 가이드를 참고하세요: Jürgen Keller가 작성한 [docs/docker](docs/docker/README.md). `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"`를 설정하면 새 디자인 타일, 파일 열기/가져오기, 백업 복원(폴더 포함), 복제, 작업 내역에서 상태 꺼내기 등 디자인을 만드는 모든 작업이 서버 폴더로 들어가며 시작 페이지의 새 폴더 만들기도 서버 폴더를 생성합니다.

사용자가 처음 방문했을 때 적용할 색상 테마를 정하려면 `LAYERLING_DEFAULT_THEME`를 `system`, `light`, `dark`, `graphite`, `silver` 중 하나로 설정하세요(`compose.yml`이나 `npm run start` 환경 변수에 동일하게 지정). 이미 layerling을 열어 본 사용자는 브라우저에 저장된 테마가 유지되며 누구나 테마 전환 스위치로 바꿀 수 있습니다. 설정이 없으면 시스템 테마를 따릅니다. 일반 정적 파일로 제공하는 경우에는 이를 읽을 서버가 없으므로 적용되지 않습니다.

어린이 수업이나 워크숍을 위해 `LAYERLING_SIMPLE_MODE`를 설정하면 layerling이 단순 모드로 시작합니다. 리본에는 워크숍에서 쓰는 도구만 남고, 도형 라이브러리는 짧은 목록만 표시되며, 버튼이 커지고, 시작 페이지에는 디자인 목록만 나오고 소식, 환영 문구, 외부 링크가 숨겨집니다. `true`를 지정하면 아직 선택하지 않은 사용자에게 기본값으로 시작하며(설정 창에 전환 스위치가 있고, 해당 모드를 나가려면 2초간 길게 눌러야 함), `always`를 지정하면 모든 사용자에게 강제되며 스위치가 사라집니다. 주소 끝에 `?mode=simple`을 붙이면 해당 기기에서 단순 모드가 켜지고 `?mode=full`로 다시 끌 수 있습니다. 다른 변수와 같은 방식으로 설정하며, 정적 파일 사본에서는 서버가 읽지 못하므로 링크와 설정 스위치만 작동합니다.

공유 폴더가 켜져 있을 때 `LAYERLING_NEW_DESIGNS_ON_SERVER`를 설정하면 새 디자인이 기본적으로 서버에서 시작합니다. `true`는 아직 선택하지 않은 사용자의 초기값이며(시작 페이지에서 **새 디자인을 서버에 저장** 체크를 해제할 수 있음), `always`는 모두에게 고정 적용되며 체크를 잠급니다. 다른 변수와 같은 방식으로 설정하며 정적 파일 사본에는 적용되지 않습니다.

도메인을 연결한 리버스 프록시 뒤에서 운영할 때는 프록시가 원래의 `Host`와 `X-Forwarded-Proto` 헤더를 전달해야 합니다(nginx: `proxy_set_header Host $host;` 및 `proxy_set_header X-Forwarded-Proto $scheme;`). 그렇지 않으면 서버 저장 시 “Shared projects only accept requests from this site.” 오류가 나며 거부됩니다. 프록시가 호스트 헤더를 바꾸고 이를 수정할 수 없다면 사용자가 접속하는 주소를 `LAYERLING_ALLOWED_ORIGINS`에 쉼표로 구분해 나열하세요(예: `https://layerling.example.com`).

### 정적 호스팅: 웹 서버의 일반 파일로 제공

어떤 웹 서버에서도 Node.js 없이 일반 정적 파일로 layerling을 제공할 수 있습니다. Node.js가 설치된 컴퓨터에서 한 번만 파일을 빌드하세요([필요한 항목](#필요한-항목) 참고):

```bash
npm install
npm run export
```

완성된 사이트는 **`apps/web/.next-export/`**에 생성됩니다. 이 폴더 자체가 아니라 폴더의 **내용물**을 웹 서버의 문서 루트(document root)에 복사해 `index.html`이 루트에 바로 놓이도록 하세요.

알아 두어야 할 네 가지 사항:

- **layerling은 독립된 루트 주소가 필요합니다.** 내부 파일들이 루트에서 시작하는 경로(`/_next/...`)로 서로를 참조하므로 layerling은 `https://layerling.example.com/`이나 `http://192.168.0.5:8080/`처럼 주소의 루트 경로에서 제공되어야 합니다. 하위 폴더(`https://example.com/layerling/`)에서는 작동하지 않으며 디스크에서 직접(`file://`) 열 수도 없습니다. 스타일 없이 일반 글자 덩어리만 보인다면 스크립트와 스타일 파일이 불러와지지 않은 것입니다. 브라우저 개발자 도구(F12)를 열어 Network 탭에서 빨간색 `/_next/...` 항목을 찾고, 그 요청 주소와 실제로 파일을 둔 위치를 비교해 보세요.
- **밑줄(`_`)로 시작하는 폴더도 반드시 제공되어야 합니다.** 일부 웹 서버(예: `.nojekyll` 파일이 없는 GitHub Pages)는 `_`로 시작하는 폴더를 숨기는데, `_next` 폴더에 프로그램 전체가 들어 있습니다.
- **내 컴퓨터에서 빠르게 테스트하기:** `npx serve apps/web/.next-export`를 실행한 뒤 화면에 출력되는 주소를 열어 보세요.
- **앱 설치와 오프라인 사용에는 HTTPS가 필요합니다.** 정적 내보내기에는 오프라인 파일(`sw.js`)이 포함되지만, 브라우저는 로컬 네트워크의 일반 `http://` 주소가 아닌 `https://` 주소나 `localhost`에서만 이를 사용합니다.

### 에디터 프로필

선택 사항인 에디터 프로필을 사용하면 해당 페이지의 3D 리본 구성과 지정된 도구 옵션을 변경할 수 있습니다. 로컬 체크아웃에서 [예제 프로필](docs/examples/editor-profile.json)을 시험해 보려면 다음을 실행하세요:

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

에디터를 열고 상자를 추가한 뒤 선택해 보세요. 단순 리본이 기본 아이콘 크기를 사용하며, **출력 점검**이 표시되고 **뚜껑**과 **플렉시 관절**은 숨겨집니다. **모깎기**를 열면 이를 적용할 만큼 큰 상자에서 기본 반경이 2 mm로 시작하며, **보이는 모서리만** 옵션은 숨겨진 채 켜져 있습니다.

- `version`은 반드시 `1`이어야 합니다. 선택 사항인 `base`에 `simple` 또는 `full`을 지정하면 브라우저 선택이나 Node 서버 기본값보다 우선하여 해당 레이아웃을 선택합니다. 일반 모드 전환을 유지하려면 생략하세요.
- `enlargeInSimpleMode: false`로 설정하면 전체 모드와 동일한 도구 모음, 도형 메뉴 및 컨트롤 크기를 사용합니다. 브라우저의 도구 모음 크기 설정은 계속 적용됩니다.
- `tools` 아래에 `visible: true` 또는 `false`를 지정하면 `import`뿐만 아니라 3D 리본의 클립보드, 작업 내역, 결합, 수정, 정렬, 출력 섹션 도구 레이아웃을 재정의합니다. 도구 ID(일반 리본 버튼의 `data-layerling-tool` 속성)를 사용하세요. 리본 설정으로 활성 프로필에 남아 있는 도구를 여전히 숨기거나 순서를 바꿀 수 있습니다. 표시된 도구라도 평소처럼 선택 대상이 필요합니다. 알 수 없는 항목은 무시됩니다.
- `tools.fillet.options` 아래에서 `amount.default`는 밀리미터 단위의 반경입니다. 유효한 기억된 반경이 우선 적용되며, 둘 다 바디에 맞지 않을 때는 도구 자체의 시작 값이 사용됩니다. `onlyVisibleEdges`는 `visible`, 불리언 `default`, 그리고 `locked`를 받습니다. `locked`를 쓰려면 `default`가 필요하며 기억된 값보다 우선 적용됩니다.
- 프로필은 리본과 연결된 대화상자 옵션에만 영향을 미칩니다. 오른쪽 클릭 메뉴, 키보드 단축키, 도형, 카메라는 기존 동작을 유지합니다. 프로젝트 접근 권한 제어는 호스트 측 인증을 사용하세요.

`LAYERLING_EDITOR_PROFILE`은 HTML이 생성될 때 레이아웃에서 읽힙니다. 정적 내보내기를 포함해 개발 서버를 시작하거나 프로덕션 HTML을 빌드하기 전에 설정하세요. 직접 HTML을 생성하는 호스트라면 document head 안에서 layerling 스크립트보다 앞에 `<script type="application/json" id="layerling-editor-profile">…</script>` 하나를 넣을 수도 있습니다. 직렬화된 JSON 안의 문자 `<`는 `\u003c`로 이스케이프하세요. 프로필은 프로젝트 파일 및 브라우저 설정과 무관하며 페이지를 불러올 때마다 한 번씩 읽힙니다. 계정별 프로필을 적용하려면 PHP 진입점처럼 정적 서비스 워커의 오프라인 캐시 밖에 있는 비공개·비캐시 페이지에서 개인화된 HTML을 제공하세요.

### 네트워크에서 디자인 공유하기

layerling 자체는 정적 파일 묶음이므로, 공유 폴더를 쓰려면 서버 쪽에 파일을 쓸 수 있는 무언가가 필요합니다. 두 가지 방법 중 하나만 있으면 됩니다. **Node 또는 Docker**(이 섹션, `LAYERLING_SHARED_PROJECTS_DIR` 사용) 또는 **PHP가 설치된 일반 웹 서버**(아래의 `store` 폴더 설명 참고)입니다. 이 둘 중 어느 것도 없는 웹 서버(`npx serve`, PHP 없는 nginx 또는 Apache)는 layerling을 잘 보여 주지만 서버 폴더 기능은 없습니다.

다른 사람들도 브라우저로 접속하는 컴퓨터에서 `npm run dev` 또는 `npm run start`로 layerling을 실행하면 `.lyl` 디자인을 위한 공유 폴더를 제공할 수 있습니다. `npm run start`는 `npm run build`가 만든 결과물을 실행하므로 먼저 빌드를 한 번 실행하세요. layerling을 실행하는 사용자가 쓸 수 있는 디렉터리를 `LAYERLING_SHARED_PROJECTS_DIR`로 지정해 시작합니다(`/srv` 아래 폴더는 보통 root 소유이므로 직접 폴더를 만들거나 소유자를 변경하세요):

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

그러면 시작 페이지에 **서버** 탭(공유 폴더용)과 **브라우저** 탭(현재 브라우저 디자인용) 두 개가 나타납니다. 서버 탭을 연 상태에서 **새 3D 디자인 만들기**를 누르면 현재 보고 있는 서버 폴더 안에 새 디자인이 시작되며, **새 폴더**로 하위 폴더를 만들고, 탭 아래의 경로 표시줄로 현재 위치를 확인하고 상위 폴더로 빠져나올 수 있습니다. 디자인은 폴더나 경로 표시줄의 한 단계 위로 드래그하거나 메뉴의 **이동…**으로 옮깁니다. 브라우저에 있던 디자인 카드를 서버 탭 위로 드래그하거나 메뉴에서 **서버로 옮기기**를 누르면 서버로 올라가며, 폴더도 안에 든 모든 항목과 함께 같은 방식으로 옮겨져 서버에서도 폴더로 유지됩니다. 되돌릴 때는 서버 디자인 메뉴에서 **이 브라우저로 옮기기**를 누르거나 카드를 브라우저 탭 위로 드래그하면 서버 폴더(다른 사용자의 목록 포함)에서 지워지고 이 브라우저에만 남게 됩니다.

시작 페이지의 두 버튼을 쓰면 디자인을 하나씩 옮기는 수고를 덜 수 있습니다. **모두 서버로 옮기기**는 이 브라우저의 모든 디자인을 기존 폴더 구조 그대로 한 번에 서버 폴더로 이동하며(이미 서버에 같은 이름이 있는 디자인은 브라우저에 남음), **새 디자인을 서버에 저장** 체크박스를 켜 두면 새로 만드는 디자인이 첫 변경 시점부터 서버 폴더에서 시작되어 저장됩니다.

상단 검색 상자는 현재 보고 있는 폴더뿐 아니라 서버 폴더 전체를 검색합니다. 모든 검색 결과에는 해당 디자인이 들어 있는 폴더가 표시되며 그 폴더 자체가 버튼이므로 클릭 한 번으로 검색을 지우며 해당 폴더로 바로 이동합니다. 폴더 이름도 검색됩니다. 검색하는 동안 시작 페이지의 서버 타일에는 서버 쪽에 일치하는 항목이 몇 개 있는지 표시됩니다.

디자인 메뉴의 **복제**는 사본을 만듭니다. 서버에서는 원본 파일 옆에 겹치지 않는 새 이름으로 미리보기 이미지와 함께 파일 자체를 그대로 복사합니다 — 데이터를 다시 압축·패킹하지 않으므로 원본의 지오메트리가 100% 동일하게 보존됩니다. 브라우저에서는 같은 도형, 같은 작업 내역, 자체 미리보기 이미지를 가진 독립된 디자인으로 복제되며 서버의 누구에게도 속하지 않습니다.

같은 메뉴의 **사본 열기**는 똑같이 사본을 만든 뒤 곧바로 열어 줍니다. 원본으로 무언가를 실험해 보고 싶을 때 유용하며 사본에서 무엇을 하든 원본은 그대로 유지됩니다.

서버에 있는 디자인은 마지막 변경 후 5초 뒤 및 에디터를 떠날 때 자동으로 서버에 저장됩니다. 썸네일과 디자인 설명은 파일 옆의 `.thumbnails` 폴더에 함께 저장됩니다. 브라우저에만 있는 디자인은 그 자리에 건드리지 않고 남습니다.

서버에 저장한 사용자 지정 도형은 저장소 최상단의 `Custom shapes`라는 폴더 안에 각각 하나의 `.lyl` 파일과 미리보기 이미지로 저장됩니다. 첫 도형을 저장할 때 layerling이 이 폴더를 자동으로 만들며, 일반 폴더와 같아서 시작 페이지에 보이고 일반 디자인처럼 열고 수정·저장할 수 있습니다. Node 라우트나 `store.php` 모두 이를 위한 별도 설정이 필요하지 않습니다.

작업 공간 설정에서 “새 디자인의 기본값으로 설정”으로 저장한 설정도 저장소 안의 `.settings/default.json`(시작 페이지 목록에 나오지 않는 숨김 폴더)에 보관됩니다. 브라우저 데이터가 지워졌거나 다른 브라우저에서 접속해 자체 설정이 없는 경우 시작 페이지를 불러올 때 이 기본 설정을 가져오므로 새 디자인이 같은 환경으로 시작됩니다. 저장소 전체에 기본값 하나만 존재하며 어느 브라우저에서든 가장 마지막에 저장한 설정이 적용됩니다. 각 브라우저의 자체 설정으로 돌아가려면 이 파일을 삭제하세요.

서버에서 디자인을 열면 개인용 로컬 작업 사본이 만들어집니다. 다시 저장할 때는 먼저 서버의 리비전 번호를 확인하므로, 그동안 다른 사람이 파일을 수정했다면 layerling이 덮어쓰기를 거부하고 새로고침하거나 다른 이름으로 저장하도록 안내합니다. 이 기능은 동시 실시간 공동 편집이 아니라 공유 파일 저장소입니다.

인증 리버스 프록시(Authelia, oauth2-proxy, Cloudflare Access, HTTP Basic Auth 등) 뒤에서 사용할 때는 `LAYERLING_USER_HEADER`를 프록시가 설정하는 헤더 이름으로 지정하면(예: `LAYERLING_USER_HEADER=X-Forwarded-Email` 또는 Apache의 경우 `SetEnv LAYERLING_USER_HEADER Remote-User`) 각 사용자의 디자인을 `.users/<user>/` 경로로 격리합니다. 단, 이는 누구도 임의의 헤더를 서버에 직접 보낼 수 없도록 오직 해당 프록시를 통해서만 layerling에 접근할 수 있을 때만 안전합니다.

단순한 로그인 이름(`a-z`, `0-9`, `_.-`, 최대 80자)과 일반 이메일 주소(`<local>@<domain>`, `<local>_at_<domain>`으로 저장)은 기존 폴더 이름을 그대로 유지합니다. 그 밖의 문자(움라우트, 비라틴 문자, `+`, 끝의 점 등)가 포함된 이름, Windows 장치 이름, 80자를 넘는 이름은 서로 다른 이름이 같은 폴더를 쓰지 않도록 `<readable>~<checksum>`(남는 ASCII 문자가 없으면 `user~<checksum>`) 형식을 사용하며, `LAYERLING_TEACHERS`도 전체 로그인 이름으로 비교합니다. 업데이트 후 이전 짧은 이름으로 된 기존 폴더는 자동으로 이동하거나 삭제되지 않습니다. 해당 사용자가 처음 로그인하면 서버가 새 폴더를 만들고 `.users/<old>`와 `.users/<new>`를 함께 알리는 로그 한 줄을 남깁니다. 이전 폴더의 소유자를 확인한 뒤 빈 `.users/<new>` 폴더를 지우고 `.users/<old>`를 `.users/<new>`로 이름 변경하세요(또는 파일을 `.users/<new>`로 옮기세요).

#### Node 없이 사용하기: `store` 폴더

정적 내보내기(웹 서버 위의 일반 파일들)로 설치한 경우 자체적으로 파일을 쓸 수 없습니다. 이 경우를 위해 내보내기 결과물에 `store.php`가 함께 제공됩니다. `index.html` 옆에 웹 서버가 쓸 수 있는 `store`라는 폴더를 만들면 위에서 설명한 것과 똑같은 공유 저장소(폴더 기능 포함)를 쓸 수 있습니다. 이 폴더가 없으면 기능은 보이지 않으며, 에디터 안의 짧은 안내에서 켜는 방법을 설명합니다. 웹 서버에 PHP가 필요합니다.

PHP는 기본적으로 업로드 용량을 제한하므로(`upload_max_filesize`와 `post_max_size`, 보통 몇 메가바이트), 큰 디자인이나 디자인 여러 개를 담은 백업 파일은 용량을 초과할 수 있습니다. 이때 `store.php`는 어떤 제한에 걸렸는지와 현재 제한값을 알려 줍니다. `php.ini`에서 두 값을 모두 높이거나, Docker 이미지의 경우 `/usr/local/etc/php/conf.d/` 안에 `uploads.ini` 같은 파일을 넣어 설정하세요(`upload_max_filesize = 512M`, `post_max_size = 512M`).

이 폴더에는 **별도 로그인이 없습니다**. 페이지에 접속할 수 있는 사람은 누구나 안의 파일을 읽고 쓰고 삭제할 수 있습니다. 홈 네트워크나 작업실에서는 바로 그것이 목적이지만, 외부에 공개된 사이트라면 접근을 제한하거나 이 기능을 빼고 배포하세요.

폴더 안의 어떤 파일도 주소로 직접 열도록 되어 있지 않습니다. layerling은 오직 `store.php`를 통해서만 읽고 씁니다. Apache에서는 `store.php`가 모든 직접 요청을 거부하는 `.htaccess` 파일을 폴더 안에 생성합니다. 하지만 Apache는 `AllowOverride`가 허용된 곳에서만 이를 읽으며(Debian의 `/var/www` 기본값은 `None`이므로 무시됨), nginx와 다른 서버는 `.htaccess`를 아예 읽지 않으므로 직접 `store/` 접근을 차단하셔야 합니다(Apache: `<Directory /var/www/html/store> Require all denied </Directory>`, nginx: `location /store/ { deny all; }`). 또한 `store.php`는 저장하는 모든 내보내기 파일을 검사하므로 브라우저에서 실행될 수 있는 파일은 어느 쪽이든 거부됩니다.

`.htaccess` 여부와 관계없이 외부 주소가 전혀 닿지 않는 웹 루트 바깥에 폴더를 둘 수도 있습니다. Node 서버가 읽는 것과 같은 설정인 `LAYERLING_SHARED_PROJECTS_DIR`에 해당 경로를 지정하세요 — Apache에서는 `SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`, nginx에서는 `fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;`, Docker에서는 컨테이너 환경 변수로 설정합니다. 그러면 해당 폴더가 `store` 자리를 대신하며, 마찬가지로 폴더가 미리 존재하고 웹 서버가 쓸 수 있어야 합니다.

배포할 때 꼭 기억해야 할 한 가지: `rsync --delete`, `robocopy /MIR`, WinSCP `-delete`처럼 불필요한 파일을 지우는 옵션으로 내보내기 폴더를 미러링한다면 반드시 `store` 폴더를 명시적으로 제외하세요. 그렇지 않으면 업데이트할 때마다 모든 프로젝트가 지워집니다.

### 학교 및 교실 환경

수업, 워크숍, 메이커스페이스에서는 위에서 소개한 옵션들을 조합해 자체 호스팅 교실 환경을 완성할 수 있습니다(사용자 가이드의 [학교와 수업에서 layerling 사용하기](https://layerling.com/guide/ko/offline-and-install.html#using-layerling-in-schools-and-classes)도 함께 참고하세요):

- **집중도를 높인 인터페이스와 Tinkercad 스타일 화면:** `LAYERLING_SIMPLE_MODE=always`를 설정하면(또는 `?mode=simple` 주소로 열면) 외부 링크 없이 버튼이 커진 간소화된 도구 모음이 제공되며, `LAYERLING_EDITOR_PROFILE`([에디터 프로필](#에디터-프로필))을 사용하면 학급별로 표시할 리본 도구와 기본값을 정확히 고를 수 있습니다. 설정에서 **클래식 스타일**을 켜면 Tinkercad와 같은 그리드, 모서리 선, 상단 조명이 적용되고, **선택한 후 이동**을 켜면 실수로 개체를 끌어 옮기는 일을 막아 줍니다.
- **개별 브라우저 데이터 대신 중앙 저장소 사용:** `LAYERLING_SHARED_PROJECTS_DIR`을 마운트하고 `LAYERLING_NEW_DESIGNS_ON_SERVER=always`([`docs/docker`](docs/docker/README.md))를 설정하면 모든 디자인이 실습실의 개별 브라우저가 아니라 학교 또는 클라우드 서버에 `.lyl` 파일로 저장됩니다.
- **수업용 시작 자료와 부분 완성 디자인:** 작업 평면이나 바디에 고정된 **메모**와 활동지 **첨부 파일**(`.md`, `.txt`, 이미지 또는 PDF)을 담은 부분 완성 `.lyl` 파일을 공유 폴더에 넣어 두고 학생들이 **사본 열기**를 선택하게 하거나, `.lyl` 파일을 직접 나누어 줄 수 있습니다.
- **학생별 폴더 분리와 교사 접근:** 신뢰할 수 있는 교실 내부 LAN에서는 학급별 또는 학생별 하위 폴더를 만들어 교사가 시작 페이지에서 어떤 디자인이든 바로 열 수 있습니다. 학생 개별 로그인이 필요하면 layerling 앞단에 인증 리버스 프록시(HTTP Basic Auth 또는 Authelia, oauth2-proxy, Cloudflare Access 같은 학교 SSO)를 두고 `LAYERLING_USER_HEADER`를 설정하세요. 각 학생에게는 자신의 `.users/<user>/` 폴더만 보이며, 교사는 서버에서 모든 `.users/<user>/*.lyl` 파일을 확인하거나 시작 파일을 미리 넣어 두고 열 수 있습니다. layerling 자체 내장 학급 코드, 학생 계정 기능, LMS 튜토리얼 완료 체크리스트는 포함되어 있지 않습니다.
- **교사 접근:** `LAYERLING_TEACHERS`에 교사들의 로그인 이름을 쉼표로 구분해 넣습니다(예: `LAYERLING_TEACHERS=teacher@school.org`). 그러면 교사의 서버 탭에 모든 학생 폴더가 담긴 **학생** 폴더가 읽기 전용으로 나타납니다. 학생의 디자인을 열면 교사 자신의 폴더에 사본이 만들어지고, 학생의 파일은 그대로 남습니다.
- **layerling을 감싸는 수업 도구:** `<iframe>`으로 설치본을 감싸는 페이지의 출처(origin)를 `LAYERLING_EMBED_HOST_ORIGINS`에 지정하면(예: `LAYERLING_EMBED_HOST_ORIGINS=https://class.example.org`, 여러 개는 쉼표로 구분) 로그인한 사용자의 디자인을 열고 저장 시 알림을 받을 수 있습니다. 비워 두면 꺼집니다. [`docs/EMBEDDING.md`](docs/EMBEDDING.md)를 참고하세요.

## layerling 개발 참여하기

코드를 직접 수정하고 싶다면 이 방법을 따르세요.

### 필요한 항목

- Node.js 22.18 이상 (가이드 및 글꼴 스크립트가 TypeScript 파일을 직접 불러오므로 구버전에서는 실행되지 않습니다. Docker 이미지가 사용하는 24 버전도 정상 작동합니다)
- npm (Node.js에 기본 포함)

`node -v`와 `npm -v`로 버전을 확인하세요. 명령이 실행되지 않으면 공식 Node.js 웹사이트에서 Node.js를 설치하고 터미널을 다시 여세요.

### 설치 및 실행

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

Git이 없으신가요? GitHub 페이지의 초록색 **Code** 버튼을 누르고 **Download ZIP**을 선택해 압축을 푼 뒤, 압축 해제된 폴더에서 터미널을 열고 `npm install`부터 시작하세요.

그다음 `http://127.0.0.1:3000/`을 여세요. 앱을 사용하는 동안 터미널을 열어 두셔야 하며, `Ctrl+C`를 누르면 개발 서버가 종료됩니다.

`http://myhost.local:3000/` 같은 호스트 이름으로 다른 컴퓨터에서 개발 서버에 접속하려면 시작하기 전에 `LAYERLING_ALLOWED_DEV_ORIGINS` 환경 변수에 해당 이름을 등록하세요(여러 개는 쉼표로 구분, `.local`로 끝나는 모든 이름은 `*.local`). 이 설정이 없으면 개발 서버는 `localhost`와 `127.0.0.1` 요청에만 응답합니다. 정적 내보내기와 `npm run start`에는 이 설정이 필요하지 않습니다.

Linux와 macOS에서는 `scripts/start-layerling.sh`가 매일의 실행을 대신해 줍니다. 먼저 체크아웃을 업데이트하고(수정된 파일이 있으면 건너뜀), 서버를 시작하고, 응답할 때까지 기다린 뒤 브라우저를 엽니다. `~/layerling/scripts/start-layerling.sh`처럼 어디서든 실행할 수 있습니다. 위와 마찬가지로 Git과 Node.js가 필요합니다. 해당 포트에서 layerling이 이미 실행 중이면 두 번째 서버를 띄우지 않고 브라우저만 엽니다. 3000번 포트를 다른 프로그램이 쓰고 있다면 `PORT=3100 scripts/start-layerling.sh`로 시작하세요. Debian Linux(데스크톱 환경이 없어 주소만 출력하는 경우 포함)와 Windows 셸에서 테스트되었으며 macOS는 미테스트 상태이므로 사용 중 문제가 생기면 GitHub Discussions에 알려 주세요.

### 컨테이너에서 개발하기

Node.js를 직접 설치하고 싶지 않으신가요? 대신 컨테이너 안에서 개발할 수 있습니다. Compose를 지원하는 컨테이너 엔진(`docker compose` 또는 `podman compose`)이 필요합니다(SELinux 환경의 rootless Podman도 작동하며, compose 파일의 `:z` 플래그가 파일 레이블을 처리합니다):

```bash
docker compose -f docker/compose.dev.yml up
```

`http://127.0.0.1:3000/`을 여세요. 첫 시작 시 의존성을 설치하며, 이후 시작할 때는 핫 리로드가 켜진 개발 서버로 바로 진입합니다. `Ctrl+C`로 중지합니다. 의존성을 업데이트했는데 내용이 반영되지 않은 것 같다면 프로젝트 폴더 안의 `node_modules/`를 삭제한 뒤 다시 시작하세요.

`docker/compose.yml`의 프로덕션 컨테이너를 동시에 실행하고 계신가요? 그쪽도 3000번 포트를 사용하므로 둘 중 하나의 호스트 측 포트를 변경하세요(예: `"3100:3000"`).

### 유용한 명령어

| 명령어 | 설명 |
| --- | --- |
| `npm run typecheck` | TypeScript 타입 검사 |
| `npm run test` | 단위 테스트 |
| `npm run test:e2e` | 엔드투엔드(E2E) 테스트 |
| `npm run build` | 프로덕션 빌드 (`npm run start`로 실행) |
| `npm run export` | 일반 웹 호스팅용 정적 내보내기 |
| `npm run guide` | `docs/guide`에서 사용자 가이드 페이지 빌드 (내보내기와 `npm run dev` 시에도 자동 실행) |
| `npm run guide:images` | 실행 중인 프로그램에서 가이드 이미지 다시 촬영 (`npm run dev -- -p 3010` 필요, `docs/guide/README.md` 참고) |
| `npm run printers:update` | OrcaSlicer 프로필에서 프린터 프리셋 갱신 |
| `npm run mcp:layerling` | AI 클라이언트용 MCP 서버 시작 (아래 참고) |

## layerling MCP 스킬

layerling은 MCP 도구를 지원하는 AI 클라이언트를 위한 로컬 MCP 서버를 포함하고 있습니다. 에이전트가 실행 중인 에디터 탭을 직접 살펴보고 제어할 수 있어, 열린 에디터 목록 조회, 장면 읽기, 개체 생성·수정·선택, 그룹화·자르기·부품 분리, CAD 모서리 ID 목록 조회, 모따기·모깎기 적용, 바디 속 비우기, 오류 확인, 뷰포트 이미지 캡처를 수행합니다.

**가장 쉬운 방법: AI에게 맡기세요.** AI 어시스턴트에게 이 프로젝트 주소 `https://github.com/henmedia/layerling`을 알려 주고 “MCP 서버를 통해 layerling에서 함께 3D 모델을 만들고 싶습니다. 제 컴퓨터에 필요한 설정을 모두 해 주세요.”라고 입력하세요. 그러면 AI가 layerling을 내려받아 설치하고 스스로 MCP 서버에 연결한 뒤 준비가 끝나면 알려 줍니다. 이를 위해서는 Claude 앱의 Code 탭, Claude Code, Codex, Antigravity, Grok Build처럼 사용자의 컴퓨터에서 직접 작업할 수 있는 AI가 필요하며, 웹 브라우저의 일반 채팅창은 아무것도 설치할 수 없습니다. 만약 작동하지 않으면 아래 단계를 따라 진행하세요.

이 기능은 로컬 개발 서버를 대상으로 작동합니다. 프로덕션 빌드와 정적 호스팅에서는 서버가 액세스 토큰으로 허용하지 않는 한 MCP 라우트가 비활성화되며([아래 참고](#ai-클라이언트가-nas-또는-서버의-사본에-접근하도록-허용)), layerling.com에서는 항상 꺼져 있습니다.

1. 프로젝트 폴더에서 `npm run dev`로 layerling을 시작합니다([설치 및 실행](#설치-및-실행) 참고).
2. `http://127.0.0.1:3000/?editor=1` 같은 에디터 탭을 엽니다 — 열지 않고 건너뛰어도 됩니다. 열려 있는 에디터가 없으면 에디터를 필요로 하는 첫 번째 도구가 실행될 때 브라우저로 에디터를 자동으로 엽니다(NAS나 서버 사본에서는 동작하지 않으며, `LAYERLING_MCP_OPEN_EDITOR=0`으로 끌 수 있습니다).
3. 아래 안내에 따라 AI 클라이언트를 연결합니다. 클라이언트가 직접
   `node scripts/layerling-mcp-server.mjs` 명령으로 MCP 서버를 실행합니다.

주요 도구 이름은 `layerling_list_editors`, `layerling_read_scene`, `layerling_list_objects`,
`layerling_shape_settings`, `layerling_create_shape`, `layerling_update_object`, `layerling_list_edges`, `layerling_apply_edge_treatment`,
`layerling_hollow_object`, `layerling_make_lid`, `layerling_make_mold`, `layerling_offset_object`, `layerling_cut_out`, `layerling_punch`, `layerling_array_objects`, `layerling_set_section_view`, `layerling_capture_image`입니다.

### Claude Code

별도 설치가 필요하지 않습니다. 저장소에 이미 이 프로젝트의 MCP 서버를 등록하는 `.mcp.json`과, Claude Code가 스킬을 찾는 위치인 `.claude/skills/layerling-mcp-skill`에 스킬 사본이 함께 들어 있습니다. Claude Code에서 layerling 폴더를 열고 다음과 같이 요청하세요:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Claude Desktop

Claude Desktop은 프로젝트의 `.mcp.json`이나 스킬 파일을 읽지 않지만 자체 설정을 통해 동일한 MCP 서버를 사용할 수 있습니다. [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json)을 템플릿으로 삼아 스크립트 경로를 내 컴퓨터의 절대 경로로 바꾼 뒤 설정에 서버를 추가하세요. Claude Desktop을 재시작하고 다음과 같이 요청하세요:

```text
Use the layerling MCP tools to list open editors, inspect the scene, and modify the selected object.
```

### Codex

`docs/skills/layerling-mcp-skill`의 스킬을 Codex 스킬 폴더로 복사하세요.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.codex\skills\layerling-mcp-skill"
```

macOS 또는 Linux:

```bash
mkdir -p ~/.codex/skills
cp -R docs/skills/layerling-mcp-skill ~/.codex/skills/
```

그런 다음 [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)을 템플릿으로 삼아 스크립트 경로를 내 컴퓨터의 절대 경로로 바꾸어 Codex 설정에 MCP 서버 항목을 추가하세요. Codex를 재시작하고 다음과 같이 요청하세요:

```text
Use $layerling-mcp-skill to list my open layerling editors and inspect the current scene.
```

### Antigravity

Google Antigravity(앱 및 명령줄 도구 `agy`)는 layerling 폴더에서 작업할 때 저장소 내 `.agents/skills/layerling-mcp-skill`에 있는 스킬 사본을 자동으로 찾습니다. 모든 폴더에서 사용하려면 Antigravity의 전역 스킬 폴더로 스킬을 복사하세요. 2026년 6월 18일부터 개인 Google 계정(무료, AI Pro, Ultra)에서는 Gemini CLI가 더 이상 작동하지 않으며 Antigravity가 이를 대체합니다.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.gemini\config\skills\layerling-mcp-skill"
```

macOS 또는 Linux:

```bash
mkdir -p ~/.gemini/config/skills
cp -R docs/skills/layerling-mcp-skill ~/.gemini/config/skills/
```

그런 다음 [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json)을 템플릿으로 삼아 스크립트 경로를 내 컴퓨터의 절대 경로로 바꾼 뒤 Antigravity 전역 설정 `~/.gemini/config/mcp_config.json`(앱에서는 Customizations › Installed › MCP Servers)에 서버를 추가하세요. Antigravity는 프로젝트 폴더의 서버 설정 파일을 읽지 않습니다. 새 대화를 시작하고(도구가 보이지 않으면 Antigravity 재시작) 다음과 같이 요청하세요:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Grok Build

xAI의 명령줄 도구인 Grok Build(`grok`)도 프로젝트의 `.mcp.json`을 읽으므로 layerling 폴더에서 시작하면 서버가 바로 연결됩니다. 다른 위치에서는 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`(컴퓨터의 실제 절대 경로 사용)로 추가하세요. 웹사이트, 앱 또는 X의 Grok 채팅에서는 컴퓨터에서 아무 프로그램도 실행할 수 없으므로 이 기능을 사용할 수 없습니다. 저희는 아직 Grok Build를 직접 시험해 보지 못했습니다.

### AI 어시스턴트용 설정 안내

사용자가 이 저장소를 전달하며 MCP를 통해 함께 모델링할 수 있도록 layerling을 설정해 달라고 요청한 경우 다음 순서를 따르세요:

1. 사용자의 홈 폴더 아래 `layerling` 폴더에 layerling을 준비합니다. `https://github.com/henmedia/layerling`을 클론하고 그 안에서 `npm install`을 실행하세요. Git과 Node.js 22.18 이상이 필요합니다. Windows에서는 `powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart`를 실행하면 둘 중 없는 항목을 설치하고 클론과 패키지 설치를 마친 뒤 바탕 화면에 “Start layerling” 바로가기를 만듭니다. Mac에서는 `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh`가 클론 및 설치를 수행하고 부족한 도구를 알려 줍니다.
2. 해당 폴더에서 백그라운드 상시 실행 프로세스로 `npm run dev`를 실행해 layerling을 시작합니다. `http://127.0.0.1:3000/` 주소로 서비스되며, 서버가 실행 중일 때만 함께 모델링할 수 있습니다.
3. 사용 중인 클라이언트에 MCP 서버를 등록합니다. 명령어는 `node`, 인자는 `scripts/layerling-mcp-server.mjs`의 절대 경로입니다. Claude Code와 Grok Build는 layerling 폴더에서 작업할 때 저장소의 `.mcp.json`을 자동으로 읽으며, Claude Desktop, Codex, Antigravity는 `docs/mcp/`의 템플릿과 위 섹션을 참고하세요. Antigravity는 전역 `~/.gemini/config/mcp_config.json`에서만 MCP 서버를 읽으므로 반드시 절대 경로를 넣어야 합니다.
4. 각 클라이언트가 스킬을 찾는 위치에 `docs/skills/layerling-mcp-skill`을 설치합니다. Claude Code(`.claude/skills`)와 Antigravity(`.agents/skills`)는 저장소 안의 사본을 스스로 찾습니다.
5. 시작할 때만 MCP 서버를 불러오는 클라이언트라면 재시작한 뒤 `layerling_list_editors`를 호출하세요. 열린 에디터가 없으면 에디터를 필요로 하는 첫 도구가 브라우저에서 자동으로 에디터를 엽니다.
6. 사용자에게 layerling 준비가 끝났음을 알리고, 함께 모델링할 때마다 layerling이 실행 중이어야 한다는 점(바탕 화면 바로가기 또는 `npm run dev`로 실행)을 안내한 뒤, 처음 만들어 볼 부품을 제안하세요.

### AI 클라이언트가 NAS 또는 서버의 사본에 접근하도록 허용

직접 호스팅하는 사본(NAS의 Docker 이미지, 홈 서버 등)에서도 AI 클라이언트가 네트워크를 통해 열린 에디터를 제어하게 할 수 있습니다. 브리지에 접근할 수 있는 누구든 열린 디자인을 읽고 수정할 수 있으므로 **기본값은 꺼짐**입니다. 서버 시작 시 읽히는 두 가지 설정으로 켤 수 있으며, 기존 배포 이미지를 다시 빌드할 필요는 없습니다:

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "a-long-random-secret-of-at-least-16-characters"
```

16자 이상의 토큰이 없으면 브리지는 열리지 않습니다. 설정 후:

1. 브라우저에서 해당 사본의 에디터 탭(예: `http://nas:3000/?editor=1`)을 열어 둡니다.
2. MCP 클라이언트 설정에 주소와 동일한 토큰을 넣습니다. `LAYERLING_URL=http://nas:3000`과
   `LAYERLING_MCP_TOKEN=<토큰>`을 지정하세요(`docs/mcp`의 예제 참고).

토큰은 명령을 보호하므로 해당 토큰을 보내는 클라이언트만 에디터 목록을 보거나 제어할 수 있습니다. 에디터 페이지 자체에는 토큰이 필요하지 않지만, 사설 네트워크 내부 사람만 쓸 수 있는 주소나 이름(IP 주소, 점 없는 호스트 이름, `.local` 또는 `.lan`으로 끝나는 이름)으로 연 해당 사본의 페이지여야만 인정됩니다. 이를 통해 인터넷상의 웹 페이지가 브라우저를 거쳐 NAS에 접근하는 것을 막습니다. 리버스 프록시 뒤 등 실제 도메인으로 사본을 여는 경우에는 `LAYERLING_MCP_ALLOWED_HOSTS`에 해당 도메인을(쉼표로 구분하여) 나열하세요. 신뢰할 수 있는 네트워크에서만 사용하시고, 그 외 환경에서는 토큰이 헤더에 실려 전달되므로 반드시 HTTPS를 사용하세요.

## 기여하기

기여를 환영합니다. 3D 프린팅 전문가가 아니어도 도울 수 있습니다 — 이 README의 문장을 더 알기 쉽게 다듬는 것도 소중한 기여입니다. 시작하기 좋은 분야는 다음과 같습니다:

- 에디터 버그 수정
- 지오메트리 및 불리언(Boolean) 테스트 케이스 추가
- 가져오기 및 내보내기 엣지 케이스 처리 (STL, OBJ, 3MF, STEP, SVG, DXF)
- UI 다듬기
- 문서용 스크린샷 및 동영상 제작
- 접근성 및 성능 개선

Pull Request를 열기 전에 [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md)를 읽어 주세요. 각 버전의 변경 사항은 [변경 로그](docs/CHANGELOG.md)에서 확인할 수 있습니다.

## 보안

보안에 민감한 제보는 공개 이슈로 등록하지 마시고, 제보 절차를 안내하는 [.github/SECURITY.md](.github/SECURITY.md)를 확인해 주세요.

## 프로젝트 유래

layerling은 Formsmith746 및 SketchForge 기여자들이 만든 [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D)에서 포크(fork)한 프로젝트입니다. 2026년 9월 16일 SketchForge 1.0.9 버전을 기점으로 포크가 시작되었습니다. SketchForge는 지금도 훌륭한 프로젝트이며, 이 프로젝트가 존재할 수 있는 바탕이 되었습니다.

## 상표 안내

Tinkercad는 Autodesk, Inc.의 상표입니다. layerling은 독립적인 프로젝트이며 Autodesk와 제휴하거나 그 보증 또는 후원을 받지 않습니다.

### layerling라는 이름과 공식 사이트

코드는 AGPL에 따른 자유 소프트웨어입니다. 라이선스를 지키는 한 복사, 수정, 실행할 수 있습니다. 하지만 라이선스는
"layerling"이라는 이름, 로고, 외관을 다른 제품에 사용할 권리를 주지 않습니다(이 유보를 허용하는 라이선스 7e항
참조). 포크나 사본을 공개한다면 고유한 이름과 로고를 붙이고, 공식판이 아니라 독립된 버전이라는 점을 분명히
밝혀 주세요.

공식 사이트는 **https://layerling.com** 하나뿐입니다. 이 이름을 쓰거나 에디터를 삽입한 다른 사이트는 이 프로젝트가
운영하지 않으며, 그 사이트들이 하는 일을 보증할 수 없습니다. layerling은 계정이 필요 없고 소셜 미디어 계정도
없습니다. "layerling official"이라고 자칭하는 프로필은 저희가 아닙니다.

## 라이선스

Copyright (C) 2026 layerling contributors.
Copyright (C) 2026 SketchForge contributors.

layerling은 SketchForge-3D를 수정한 버전이며, 원저작물과 동일한 **GNU Affero General Public License v3.0 only**(`AGPL-3.0-only`) 라이선스로 배포됩니다. 자세한 내용은 [LICENSE](LICENSE)를 참고하세요.

layerling을 수정하여 네트워크를 통해 다른 사람들이 사용할 수 있게 제공하는 경우, 라이선스 제13조에 따라 해당 수정본의 소스 코드를 제공해야 합니다. 대시보드에는 바로 이 목적을 위한 **GitHub** 링크가 마련되어 있으므로, 빌드 시 `NEXT_PUBLIC_SOURCE_CODE_URL` 환경 변수에 빌드에 사용된 공개 소스 코드 URL을 설정하세요.

영어 점자 2급(UEB) 번역에는 [liblouis](https://github.com/liblouis/liblouis) 3.40.0(`apps/web/public/liblouis/`에 수정 없이 WebAssembly로 빌드됨)을 사용하며, **GNU Lesser General Public License v2.1 or later**(`LGPL-2.1-or-later`, `apps/web/public/liblouis/COPYING.LESSER` 참조) 라이선스로 배포됩니다.
