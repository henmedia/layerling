---
title: AI와 함께 만들기 (MCP)
summary: Antigravity, Claude 또는 Codex 같은 AI 어시스턴트가 열려 있는 에디터에서 도형을 생성·수정하고, 그룹화하며, 화면을 촬영하는 방법을 안내합니다.
---

layerling에는 MCP 서버가 포함되어 있습니다. MCP는 AI 어시스턴트가 다른 프로그램의 도구를 사용할 수 있도록 하는 표준 규격입니다. 이를 통해 Antigravity, Claude 또는 Codex 같은 AI 클라이언트가 열려 있는 에디터 탭을 인식하고 직접 작업할 수 있습니다. 도형을 만들고 치수를 바꾸며 그룹화, 잘라내기, 모서리 둥글리기, 씬 정보 읽기, 화면 촬영 등을 수행합니다. 사용자가 부품을 설명하면 AI가 모델링을 진행하며, 사용자는 과정을 지켜보면서 언제든 직접 개입할 수 있습니다.

AI 클라이언트와 에디터 사이의 브리지는 **사용자의 컴퓨터에서 로컬로** 실행됩니다. 다만 AI가 읽는 데이터(씬 구조와 화면 캡처 이미지 등)는 다른 입력과 마찬가지로 사용 중인 AI 클라이언트 제공업체로 전송된다는 점을 유의하세요.

> **중요:** MCP 브리지는 사용자의 컴퓨터에서 직접 실행하는 개발 서버에만 제공됩니다. layerling.com이나 정적 호스팅 환경에서는 비활성화되어 있습니다. NAS의 Docker 이미지처럼 직접 호스팅하는 환경에서는 액세스 토큰을 설정하여 활성화할 수 있습니다. 자세한 내용은 아래 "NAS 또는 서버에 설치한 경우"를 참고하세요.

> **가장 쉬운 방법: AI에게 직접 요청하세요.** AI 어시스턴트에게 이 프로젝트 주소 `https://github.com/henmedia/layerling`을 알려 주고 다음과 같이 입력해 보세요. "layerling의 MCP 서버를 통해 함께 3D 모델을 만들고 싶습니다. 내 컴퓨터에 모든 환경을 설정해 주세요." 그러면 AI가 layerling을 다운로드하여 설치하고 MCP 서버에 연결한 뒤 준비가 완료되면 알려 줍니다. 단, 이 방법을 사용하려면 Claude 앱의 Code 탭, Claude Code, Codex, Antigravity 또는 Grok Build처럼 사용자 컴퓨터에서 직접 작업할 수 있는 AI가 필요합니다. 웹 브라우저의 일반 채팅창에서는 설치 작업을 수행할 수 없습니다. 이 방법이 동작하지 않으면 아래 단계를 따라 진행하세요.

## 초보자를 위한 단계별 안내

프로그래밍에 대한 지식이 전혀 없어도 따라 하실 수 있습니다.

**Windows에서 Claude 앱으로 직접 설정하는 5단계 방법입니다:**

**1. layerling을 설치합니다.** 시작 메뉴를 열고 `PowerShell`을 입력하여 Windows PowerShell을 실행합니다. 아래 명령줄을 복사한 뒤 창에 마우스 오른쪽 버튼으로 붙여넣고 Enter 키를 누르세요.

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

이 명령은 layerling 실행에 필요한 환경을 설치하고 사용자 폴더 아래의 `layerling` 폴더(`C:\Users\<사용자 이름>\layerling`)에 layerling을 다운로드한 다음 브라우저에서 엽니다. 처음 실행할 때는 몇 분 정도 걸릴 수 있습니다.

![명령줄을 붙여넣은 Windows PowerShell 화면입니다. Enter 키를 누르면 시작됩니다.](still:ai-quickstart-powershell)

**2. layerling을 계속 실행 상태로 둡니다.** PowerShell 창이 열려 있는 동안에만 layerling이 실행되며, AI도 layerling이 실행 중일 때만 모델링을 할 수 있습니다. 다음번에 실행할 때는 바탕 화면의 "Start layerling" 바로가기를 더블클릭하시면 됩니다.

**3. Claude 앱을 설치합니다.** Windows용 Claude 앱을 설치하고 로그인합니다. 다음 단계에서 사용하는 Code 탭은 Claude 유료 플랜에 포함되어 있습니다.

**4. Code 탭에서 layerling 폴더를 엽니다.** Claude 앱 상단에서 Code로 전환한 뒤 작업 폴더로 사용자 폴더 안의 `layerling` 폴더를 선택합니다. layerling에는 Claude가 도구를 찾는 데 필요한 설정이 이미 포함되어 있습니다. Claude가 이 폴더의 "layerling" MCP 서버를 사용해도 되는지 물으면 허용해 주세요.

**5. Claude에게 만들 모델을 지시합니다.** 예를 들어 "layerling 도구를 사용해서 지름 60 mm, 높이 40 mm, 벽 두께 2.5 mm인 둥근 상자를 만들어 주세요."라고 입력합니다. 에디터가 열려 있지 않으면 Claude가 브라우저에서 에디터를 열고 단계별로 상자를 만든 뒤 화면을 촬영해 결과를 확인합니다. 사용자는 과정을 지켜보면서 언제든 원하는 부분을 직접 수정할 수 있습니다.

**Mac에서도** 동일한 순서로 진행하며, 아래 부분만 다릅니다. 1단계에서는 터미널 앱(Cmd+Space를 누르고 `Terminal`을 입력한 뒤 Enter)을 열고 다음 명령줄을 붙여넣어 Enter 키를 누르세요.

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Git이나 Node.js가 설치되어 있지 않으면 무엇을 설치해야 하는지 안내가 표시됩니다(macOS는 창을 통해 Git 설치를 제안하며, Node.js는 nodejs.org에서 설치 프로그램을 받을 수 있습니다). 설치를 마친 뒤 같은 명령줄을 다시 실행하세요. 2단계의 바탕 화면 바로가기 이름 역시 "Start layerling"입니다. 3단계에서는 Mac용 Claude 앱을 설치하시면 됩니다.

> **팁:** 문제가 생기면 화면에 보이는 내용을 그대로 Claude에게 알려 주세요. 오류를 읽고 대부분 스스로 해결합니다. 에디터에 아무런 변화가 없다면 먼저 layerling이 계속 실행 중인지(2단계) 확인해 보세요.

## 설정 방법

먼저 이 장의 맨 앞에 있는 가장 쉬운 방법을 시도해 보세요. AI에게 프로젝트 주소를 알려 주고 모든 설정을 맡기는 방식입니다. 아래 절차는 수동으로 설정하거나 자동 설정이 동작하지 않을 때 사용하는 방법입니다.

1. [GitHub](https://github.com/henmedia/layerling)에서 layerling을 받은 뒤 프로젝트 폴더에서 `npm run dev`로 실행합니다. Node.js가 설치되어 있어야 합니다. Windows에서는 README의 빠른 시작 명령줄이 이를 자동으로 처리합니다.
2. 예를 들어 `http://127.0.0.1:3000/?editor=1`과 같이 에디터 탭을 엽니다. 이 과정은 AI에게 맡길 수도 있습니다. 열려 있는 에디터가 없으면 에디터가 필요한 첫 번째 도구가 실행될 때 기본 브라우저로 에디터를 열고 연결될 때까지 기다립니다. 이 기능은 사용자 컴퓨터에서 실행 중인 layerling에서만 동작하며, NAS나 서버에 설치한 경우에는 사용자가 직접 에디터를 열어야 합니다. MCP 서버에서 자동 열기를 끄려면 `LAYERLING_MCP_OPEN_EDITOR=0`을 설정하세요.
3. AI 클라이언트를 MCP 서버에 연결합니다. 클라이언트가 `node scripts/layerling-mcp-server.mjs` 명령으로 서버를 직접 실행합니다.

### Claude Code

별도로 설치할 것이 없습니다. 프로젝트에 서버를 등록하는 `.mcp.json` 파일과 `.claude/skills/layerling-mcp-skill` 경로의 스킬이 이미 포함되어 있습니다. Claude Code에서 layerling 폴더를 열고 예를 들어 "layerling MCP 도구를 사용해 열려 있는 에디터 목록을 확인하고 씬을 살펴봐 주세요."라고 요청해 보세요.

### Claude Desktop

Claude Desktop은 프로젝트 폴더의 설정 파일을 읽지 않습니다. Claude Desktop 자체 설정에 서버를 등록해야 합니다. 프로젝트 내 `docs/mcp/claude-desktop-config.example.json`을 템플릿으로 사용하여 스크립트 경로를 사용자 컴퓨터의 절대 경로로 바꾼 뒤 입력하고, Claude Desktop을 다시 시작하세요.

### Codex

`docs/skills/layerling-mcp-skill`의 스킬을 Codex 스킬 폴더로 복사하고, `docs/mcp/codex-config.example.toml`을 참고하여 Codex 설정에 서버를 등록한 뒤 Codex를 다시 시작하세요.

### Antigravity

Google Antigravity(앱 및 명령줄의 `agy`)는 프로젝트 폴더 안의 `.agents/skills/layerling-mcp-skill` 경로에서 스킬을 자동으로 인식합니다. Antigravity는 프로젝트 폴더의 서버 설정 파일을 읽지 않으므로, `docs/mcp/antigravity-config.example.json`을 템플릿으로 삼아 사용자 컴퓨터의 스크립트 절대 경로를 입력한 뒤 Antigravity 전역 설정 `~/.gemini/config/mcp_config.json`(앱 내 Customizations › Installed › MCP Servers)에 서버를 등록하세요. 그런 다음 새 대화를 시작하고, 도구가 나타나지 않으면 Antigravity를 다시 시작하세요. Gemini CLI는 2026년 6월부터 개인 Google 계정에서 더 이상 작동하지 않으며 Antigravity가 이를 대체합니다.

### Grok Build

xAI의 명령줄 도구인 Grok Build(`grok`) 역시 프로젝트의 `.mcp.json`을 읽습니다. layerling 폴더에서 실행하면 서버가 자동으로 연결됩니다. 다른 위치에서 사용하려면 사용자 컴퓨터의 절대 경로를 넣어 `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` 명령으로 추가하세요. 웹사이트, 앱 또는 X의 Grok 채팅에서는 컴퓨터에서 프로그램을 실행할 수 없으므로 이 기능을 사용할 수 없습니다. 참고로 Grok Build는 아직 직접 테스트해 보지 않았습니다.

각 클라이언트의 자세한 설정 안내는 [GitHub의 README](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill)에서 확인하실 수 있습니다.

## NAS 또는 서버에 설치한 경우

직접 호스팅하는 사본에서도 네트워크를 통해 AI 클라이언트가 열려 있는 에디터를 제어할 수 있습니다. 브리지를 제어할 수 있는 사람은 열려 있는 디자인을 읽고 수정할 수 있으므로 이 기능은 기본적으로 꺼져 있습니다. 서버에서 `LAYERLING_MCP_REMOTE`를 `true`로 설정하고 `LAYERLING_MCP_TOKEN`에 16자 이상의 비밀 토큰을 지정하세요(Docker 이미지는 compose 파일의 `environment:`에 설정하면 되며 다시 빌드할 필요가 없습니다). 해당 서버의 에디터 탭을 열어 계속 유지한 상태에서 MCP 클라이언트에 주소와 동일한 토큰을 지정합니다(`LAYERLING_URL=http://nas:3000`, `LAYERLING_MCP_TOKEN=<토큰>`).

토큰을 가진 클라이언트만 에디터 목록을 조회하거나 제어할 수 있습니다. 에디터 페이지 자체에는 토큰이 필요하지 않지만, IP 주소나 점(`.`)이 없는 호스트 이름, `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` 또는 `.localhost`로 끝나는 이름처럼 내부 네트워크에서만 사용할 수 있는 주소로 열린 경우에만 허용됩니다. 리버스 프록시 뒤의 실제 도메인을 사용하려면 `LAYERLING_MCP_ALLOWED_HOSTS`에 등록해야 합니다. 신뢰할 수 있는 네트워크에서 사용하고, 외부 망에서는 HTTPS를 사용하세요. 자세한 내용은 README를 참고하시기 바랍니다.

## AI가 할 수 있는 작업

AI는 사용자가 에디터에서 조작하는 것과 동일한 경로와 기능을 통해 작업합니다. layerling에 새 기능이 추가되면 해당하는 MCP 동작도 바로 제공됩니다. 지원되는 도구는 다음과 같습니다:

| 도구 | 기능 설명 |
| --- | --- |
| `layerling_list_editors` | 열려 있는 에디터 탭 목록을 조회합니다 |
| `layerling_rename_project` | 프로젝트 이름 옆 연필 아이콘처럼 프로젝트 이름을 지정합니다 |
| `layerling_open_editor` | 기본 브라우저에서 새 에디터 탭을 열고 연결될 때까지 기다립니다(로컬 컴퓨터 전용) |
| `layerling_read_scene` | 씬, 선택 상태, 단위 및 모든 개체의 정확한 치수를 읽습니다 |
| `layerling_list_objects` | 모든 개체의 치수, 위치, 회전값 및 ID 목록을 조회합니다 |
| `layerling_select_objects` | 개체를 선택합니다 |
| `layerling_hide_others` | 선택된 개체나 지정한 개체를 제외한 나머지를 한 번의 실행 취소 단계로 숨깁니다 |
| `layerling_delete_objects` | 개체를 삭제합니다 |
| `layerling_move_object` | 개체 목록에서 개체의 순서를 다른 위치로 이동합니다 |
| `layerling_shape_settings` | 하나 이상의 도형 종류에 대한 설정, 단위 및 제한 범위를 조회합니다. AI가 값을 설정하기 전에 먼저 확인하는 용도입니다 |
| `layerling_create_shape` | 상자, 원기둥, 텍스트(곡선 포함), 나사산, 기어, 스케치 바디 등 모든 도형을 생성합니다. `wheelCompanion`을 쓰면 타이어에는 맞는 휠이, 휠에는 맞는 타이어가 함께 만들어집니다. |
| `layerling_import_file` | 가져오기 창과 동일하게 파일을 가져옵니다. 색상이 포함된 OBJ 또는 3MF는 색상별 바디로, 여러 개체가 담긴 3MF는 개체별 바디로 가져옵니다. 모든 색상을 합쳐야만 닫히는 바디는 칠해진 바디 하나로 가져옵니다 |
| `layerling_add_font` | TrueType, OpenType 또는 WOFF 파일에서 텍스트용 사용자 글꼴을 추가합니다. 글꼴은 브라우저에 저장되며 디자인에는 사용된 글자만 포함됩니다 |
| `layerling_list_fonts` | 기본 제공 글꼴과 사용자 글꼴 목록을 ID 및 이름과 함께 조회합니다 |
| `layerling_import_mesh` | 삼각형 메시를 디자인으로 가져옵니다 |
| `layerling_update_object` | 치수, 위치, 색상, 이름, 솔리드/구멍 전환, 텍스트의 글자 모서리 등 도형을 구성하는 모든 속성을 변경합니다; 개체 목록의 폴더 |
| `layerling_align_objects` | 개체들을 서로 맞춥니다(정렬) |
| `layerling_scale_objects` | 개체 크기를 백분율로 한꺼번에 또는 각자 제자리에서 조절하거나 1:87 같은 모형 축척으로 맞춥니다 |
| `layerling_lay_flat` | 개체의 한 면을 빌드 플레이트에 평평하게 놓습니다 |
| `layerling_place_on_face` | C 키 기능처럼 다른 개체의 면(경사진 면 포함) 위에 개체를 올려놓습니다 |
| `layerling_perforate_face` | 평면 또는 원기둥·파이프·구멍의 벽면에 구멍 패턴을 뚫습니다. 구멍은 바디와 그룹화된 구멍 상태로 유지됩니다 |
| `layerling_thread_insert` | 평면이나 원기둥·파이프의 외벽에 열삽입 인서트(M2~M8, 1/4-20 또는 사용자 지정 크기)용 구멍을 만듭니다. 구멍 주변 벽 두께와 뒤쪽 깊이가 충분한지 확인한 뒤 생성하며, 바디와 그룹화된 구멍 상태로 유지됩니다; `spots`를 쓰면 한 줄, 원형, 가장자리 따라, 네 모서리, 벽 둘레로 여러 개를 한 번에 만들고, 다른 면에도 똑같이 만듭니다 |
| `layerling_magnet_pocket` | 평면이나 원기둥·파이프 외벽에 원형 자석(2 × 1~12 × 3 mm 또는 사용자 지정 크기)용 홈과 그 아래 더 좁은 접착제 홈을 팝니다. 동일한 두께·깊이 검사 후 맞닿는 반대편 부품의 면에도 마주 보는 홈을 함께 만들며, 각각 해당 부품과 그룹화된 구멍 상태로 유지됩니다; `spots`를 쓰면 열삽입 인서트처럼 여러 개를 한 번에 만듭니다 |
| `layerling_drilling_jig` | 면에 맞는 출력용 드릴 지그를 만듭니다. 가이드 구멍은 직접 배치한 위치나 면에 있는 둥근 구멍 자리에 놓이고, M2~M8, 인치 나사, 목재 나사 또는 원하는 드릴에 맞출 수 있습니다. 스토퍼, 핀, 테두리로 위치를 잡으며, 원하면 강철 부싱이 들어갈 자리를 둡니다. 둥근 벽에서는 안장이나 슬리브 모양이 됩니다. 바디는 바뀌지 않습니다 |
| `layerling_sweep_sketch` | 사각형 또는 원형 단면을 점 경로를 따라 당겨 하나의 정밀 바디를 만듭니다. 닫힌 경로면 링 형태가 됩니다 |
| `layerling_push_face` | 평면이나 한 바디의 여러 면(`targetFaces`)을 한 번에 밖으로 밀어내거나 안으로 홈을 팝니다. 가장자리 여백(인셋)과 모서리 반지름을 지정할 수 있으며, 새 부분은 바디와 그룹화된 스케치 바디로 남거나 `separate` 옵션으로 독립된 바디가 됩니다 |
| `layerling_paint` | 다중 색상 출력을 위해 바디의 일부를 원하는 색상으로 칠합니다(페인트). 날카로운 모서리까지 한 면을 채우거나, 원형 얼룩, 경로를 따른 브러시 스트로크, 특정 높이의 수평 띠, 평면 보기에서 올가미로 영역을 칠하고, 흩어진 작은 틈을 메우거나 지우고 초기화할 수 있습니다. 색칠 정보는 바디와 함께 저장되며 3MF 내보내기 시 색칠된 면으로 기록됩니다. 한 색상을 모두 다른 색상으로 바꿀 수도 있습니다; 색상 사이의 경계를 매끄럽게 하고 획을 바디의 반대편에도 대칭으로 칠할 수 있습니다 |
| `layerling_support_rib` | 한쪽 모서리를 기준으로 기울여 출력하는 부품의 아래쪽 면을 받치는 얇은 서포트 리브를 세우며, 1레이어 높이의 브리지를 포함합니다(서포트 리브) |
| `layerling_stencil_bridges` | 글자가 관통된 판에서 떨어져 나갈 수 있는 안쪽 조각을 설정한 너비와 높이의 브리지로 고정하고 판과 그룹화합니다(스텐실 브리지) |
| `layerling_mate_faces` | 한 개체의 면을 다른 개체의 면과 마주 보거나 나란히 맞추고, 두 원형 면을 같은 축에 맞추거나, 점 하나(또는 최대 세 쌍의 점)를 목표 점으로 이동시킵니다 |
| `layerling_open_group` | 내부 부품을 하나씩 수정할 수 있도록 그룹을 엽니다. 열려 있는 그룹 안의 하위 그룹도 열 수 있습니다 |
| `layerling_close_group` | 열린 그룹을 다시 닫거나("완료") 작업을 취소합니다 |
| `layerling_add_to_group` | 그룹을 열지 않고도 바깥의 개체를 그룹 안에 넣습니다 |
| `layerling_take_out_of_group` | 그룹을 열지 않고도 부품 하나를 그룹 밖으로 꺼냅니다 |
| `layerling_group_objects` | 개체들을 그룹화합니다 |
| `layerling_ungroup_objects` | 그룹을 해제합니다 |
| `layerling_boolean_cut` | 구멍 개체로 솔리드 개체를 잘라냅니다 |
| `layerling_intersect_objects` | 개체들이 서로 겹치는 부분만 남깁니다(교집합) |
| `layerling_hull_objects` | 개체들을 수축 포장한 것처럼 하나의 볼록한 바디로 감쌉니다(볼록 껍질) |
| `layerling_blend_objects` | 개체들을 둥근 채움으로 부드럽게 이어 줍니다(블렌드) |
| `layerling_make_adapter` | 두 바디 사이에 어댑터를 만듭니다: 한쪽 끝에서 다른 쪽 끝까지의 새 바디, 속이 찬 것 또는 통로가 있는 것(어댑터) |
| `layerling_cookie_cutter` | 개체 모양으로 쿠키 커터를 만듭니다. 반전된 윤곽선을 따라 절단 날이 있는 벽과 테두리를 생성합니다(쿠키 커터); 또는 분리형 스탬프 판과 손잡이가 포함된 커터(`stamp: true`) |
| `layerling_flexi_joints` | 납작한 바디를 좌우로 흔들리거나 위아래로 접히는 일체형 출력 관절이 달린 여러 마디로 분할합니다(플렉시 관절) |
| `layerling_jigsaw_puzzle` | 윤곽이 어떤 모양이든 납작한 바디를 칠한 색과 볼록한 부분까지 그대로 살려 직소 퍼즐 조각으로 자릅니다. 원하면 퍼즐판과 뒷면 번호를 추가할 수 있습니다(직소 퍼즐) |
| `layerling_make_lid` | 위가 열린 바디에 맞는 뚜껑을 만듭니다. 끼워 넣는 방식, 덮는 방식 또는 평평한 방식 중 선택할 수 있고, 원하는 유격과 자석 포켓을 추가할 수 있습니다(뚜껑) |
| `layerling_make_mold` | 원본 모델로부터 몰드나 금형을 제작합니다. 주조용 2분할 몰드(심지 구멍과 이음매 주입구가 있는 4분할 포함), 실리콘 주입 상자, 외피가 있는 실리콘 스킨 몰드, 용기용 코어 몰드, 몰드 절반을 붓는 2개의 케이스, 출력 상자로 붓는 여러 조각의 석고 슬립 캐스팅 몰드, 오픈 몰드, 판재용 스탬프 및 다이를 지원하며 배합 비율 안내도 함께 반환합니다(몰드 및 금형) |
| `layerling_bar_between_points` | 두 점 사이에 막대를 만듭니다. 지름과 각 점을 지나 더 나가는 길이를 정할 수 있는 원기둥입니다(측정을 따라 막대 만들기) |
| `layerling_make_cable_channel` | 입구에서 출구까지 완만한 곡선 경로를 스스로 찾아 바디 내부를 통과하는 원형 케이블 통로를 만듭니다(케이블 통로) |
| `layerling_loft_sketches` | 스케치 바디 2~12개를 로프트로 연결합니다. 윤곽선마다 곧게 또는 모두를 부드럽게 통과합니다 (스케치 로프트) |
| `layerling_separate_parts` | 도형을 서로 떨어진 부품들로 분리합니다. 스케치 바디는 윤곽선별 바디로 나눕니다 |
| `layerling_split_objects` | 솔리드 또는 구멍을 평면으로 잘라 둘로 분할합니다 |
| `layerling_list_edges` | 개체의 실제 CAD 모서리 목록을 조회합니다 |
| `layerling_apply_edge_treatment` | 선택한 모서리에 모따기 또는 모깎기를 적용합니다 |
| `layerling_change_edge_treatment` | 바디에 이미 적용된 모따기나 모깎기의 크기를 변경합니다. 이후에 적용된 모서리 처리도 자동으로 다시 적용됩니다 |
| `layerling_add_moulding` | 선택한 모서리를 따라 처마 돌림띠, 걸레받이 또는 틀을 독립된 바디로 두릅니다 |
| `layerling_hollow_object` | 바디 내부를 균일한 벽 두께로 비웁니다 |
| `layerling_cut_out` | 서로 끼워지도록 하나 이상의 솔리드를 다른 솔리드에서 도려냅니다. 기준 부품들은 유지되며(`partId` 또는 `partIds`), 유격만큼 키운 복제본을 다른 바디에서 빼냅니다. `keepBoth`(부품 하나일 때만)를 사용하면 기준 부품이 절단 형상이 되어 대상 바디가 제자리에서 두 조각으로 나뉩니다; `removeLoose`는 속이 빈 절단 형상 안에 남는 분리된 조각도 제거합니다 |
| `layerling_punch` | x, y 또는 z 방향에서 본 한 솔리드의 윤곽선으로 다른 개체를 끝까지 관통하거나 `depth` mm 깊이까지 찍어냅니다. 펀치 도형은 유지되며 대상과 닿아 있지 않아도 됩니다; 관통 절단에서는 `removeLoose`로 속이 빈 윤곽 안의 분리된 속을 제거합니다 |
| `layerling_break_bricks` | 개별 벽돌이 있는 벽을 다른 바디가 덮은 곳에서 무너뜨려 폐허로 만듭니다 |
| `layerling_offset_object` | 압입 결합을 위한 유격을 만듭니다. 솔리드를 키우거나 줄이고, 키운 복제본을 구멍으로 추가하거나, 옆면만 이동할 수 있습니다 |
| `layerling_list_faces` | 정밀 바디의 면 목록을 조회합니다 |
| `layerling_delete_faces` | 면을 삭제하고 빈 틈을 메웁니다 |
| `layerling_array_objects` | 개체를 한 줄, 격자 또는 원형 패턴으로 복제 배열합니다 |
| `layerling_bundle_objects` | Ctrl+B처럼 개체들을 묶습니다. 함께 이동하지만 각자의 색상과 종류를 유지하며 내보내기 시 개별 개체로 출력됩니다 |
| `layerling_layer_text` | 다중 색상 출력을 위해 텍스트를 층별 스택(글자, 더 넓은 테두리, 구멍 없는 바닥판)으로 변환하거나 다시 생성합니다. 열쇠고리 구멍, 층별 모서리 처리, 둥글거나 모따기된 글자 모서리를 설정할 수 있으며, 이름 목록을 넣으면 이름마다 태그를 만듭니다. `flush` 옵션은 모든 색상이 하나의 평평한 면에서 끝나도록 위층을 바닥층 안으로 가라앉힙니다(true, false 또는 0.2~5 mm 깊이 지정 가능) |
| `layerling_text_block` | 텍스트 블록을 만듭니다. 한 텍스트를 여러 줄의 첫 줄로 삼아 아래로 각 줄을 독립 텍스트로 배치하며, 왼쪽·가운데·오른쪽 정렬과 각 줄의 크기 유지 또는 축소를 지정할 수 있습니다 |
| `layerling_layer_icon` | SVG 아이콘(파일 텍스트 또는 돌출된 스케치 바디)을 다중 색상 출력용 계층형 아이콘 태그(아이콘, 더 넓은 테두리, 구멍 없는 판)로 변환하거나 새 너비 및 층 구성으로 다시 만듭니다. 개수를 지정하면 빌드 플레이트에 복제본을 채워 넣습니다. `flush` 옵션은 모든 색상이 하나의 평평한 면에서 끝나도록 위층을 바닥층 안으로 가라앉힙니다(true, false 또는 0.2~5 mm 깊이 지정 가능) |
| `layerling_create_qr_code` | 도형 라이브러리의 {{ui:shape.qrCode}} 도형처럼 텍스트나 웹 주소로 QR 코드를 만듭니다. 코드만 단독으로 만들거나 판 위에 양각 또는 음각으로 올릴 수 있으며 오류 복원 수준, 너비, 높이, 여백(quiet zone) 및 구멍 설정을 지원합니다. 모듈 크기가 0.8 mm 미만이면 경고를 표시합니다 |
| `layerling_create_light_letters` | 도형 라이브러리의 {{ui:shape.lightLetters}} 도형처럼 빛나는 간판의 부품을 만듭니다. 원하는 글꼴의 텍스트, SVG 도면 또는 바디의 윤곽선에서 만들 수 있으며 글자 높이, 깊이, 커버, LED 스트립, 케이블 통로, 벽걸이용 구멍, 막대나 판을 설정합니다. 스트립이 들어가기에 너무 좁은 글자와 어느 높이부터 들어가는지 알려 주고, 간판의 ID를 주면 그 간판을 다시 만듭니다; `form`을 "channel"로 하면 대신 LED 튜브용 열린 홈을 만들고 자를 조각을 알려 줍니다 |
| `layerling_create_tool_insert` | 도형 라이브러리의 {{ui:shape.toolInsert}} 도형처럼 공구에 맞춘 포켓이 있는 트레이를 만듭니다. 종이 한 장 위에 놓인 공구 사진(A4, Letter 등 여러 크기 또는 종이 꼭짓점 직접 지정)이나 SVG 도면에서 만들 수 있으며, 공구 둘레 여유, 포켓 깊이, 바닥, 손가락 홈을 설정하고 상자나 서랍용 블록 또는 Gridfinity 수납함으로 만듭니다 |
| `layerling_create_sbc_board` | 도형 라이브러리의 {{ui:shape.sbcBoard}} 도형처럼 실제 크기의 SBC 보드를 배치합니다. Raspberry Pi, Pico, Arduino, ESP32, BIGTREETECH Pi 등 27종의 보드를 지원하며 나사 구멍과 커넥터, 측면 커넥터 주변 유격, 위치 설정 및 케이스 절단용 구멍 변환을 제공합니다 |
| `layerling_create_fan` | 도형 라이브러리의 {{ui:shape.fan}} 도형처럼 16종의 블로워 팬과 축류 팬(예: 5015 블로워 또는 30 × 10 축류 팬)을 실제 크기로 배치합니다. 흡입구, 배출구 및 나사 구멍을 길게 빼내어 벽을 관통 절단할 수도 있습니다 |
| `layerling_create_stepper_motor` | 도형 라이브러리의 {{ui:shape.stepperMotor}} 도형처럼 스테핑 모터를 실제 크기로 배치합니다(NEMA 17, 몸체 길이 20, 34, 40, 48 또는 60 mm). 센터링 보스, 나사 구멍 및 커넥터를 길게 빼내어 벽을 관통 절단할 수도 있습니다 |
| `layerling_create_linear_rail` | 도형 라이브러리의 {{ui:shape.linearRail}}처럼 실제 치수의 리니어 레일을 배치합니다 - MGN9 또는 MGN12, 길이 50~1500 mm; 구멍으로 만들면 들어갈 자리와 나사 구멍을 잘라냅니다 |
| `layerling_create_linear_carriage` | 그런 레일의 캐리지를 배치합니다 - MGN9C, MGN9H, MGN12C 또는 MGN12H; `rail`을 지정하면 그 레일 위에 놓여 레일을 따라 미끄러집니다 |
| `layerling_create_folding_handle` | 도형 라이브러리의 {{ui:shape.foldingHandle}} 도형처럼 러그와 핀이 일체형으로 출력되는 접이식 운반 손잡이를 면 위나 전용 매립 트레이 안에 배치합니다 |
| `layerling_create_french_cleat` | 도형 라이브러리의 {{ui:shape.frenchCleat}} 도형처럼 프렌치 클리트를 배치합니다: 벽용 레일, 물건용 레일 또는 둘 다이며, 경사면과 접시머리 나사 구멍이 있습니다 |
| `layerling_create_energy_chain` | 도형 라이브러리의 {{ui:shape.energyChain}}처럼 케이블 체인을 놓습니다: 링크를 나선형으로 한 번에 출력하며, 10 × 15 또는 15 × 20, 원하면 끝 부품과 문을 포함합니다 |
| `layerling_create_drawer_cabinet` | 도형 라이브러리의 {{ui:shape.drawerCabinet}}처럼 서랍장을 배치합니다. 서로 끼우는 평평한 벽과 꼭 맞는 서랍, 또는 보기 위해 모두 조립된 모습 |
| `layerling_reference_image` | {{ui:import.referenceImage}} 기능처럼 사진에서 참조 이미지를 추가하거나, 이동, 회전, 보정(그림의 두 점과 실제 거리 지정), 투명도 조절 및 잠금을 수행합니다. 참조 이미지는 내보내기나 출력에 포함되지 않는 가이드입니다. `trace` 옵션은 이미지의 어둡거나 밝은 영역을 따라 그 위에 서 있는 스케치 바디를 생성합니다; `paint`를 쓰면 이미지를 바디에 칠합니다 |
| `layerling_measure_section` | 절단 평면 위에서 윤곽선에 스냅되는 두 점 사이의 거리(벽 두께, 틈, 결합 유격 등)를 측정합니다 |
| `layerling_show_overhangs` | 오버행 빗금 표시를 켜거나 끄고 각도를 설정하며, 각 바디별로 서포트가 필요한 면적을 보고합니다 |
| `layerling_estimate_print` | 선택된 개체 또는 전체 디자인의 부피, 무게 및 필라멘트 사용량을 추정합니다. 속이 꽉 찬 바디 기준 값과 내보내기 창처럼 벽·채우기 기준 대략적 추정치를 함께 제공합니다 |
| `layerling_check_clearance` | 출력 전에 부품들이 서로 겹치거나 닿는지, 또는 최소 간격보다 가까운지 확인합니다(유격 확인). 한 개체 내부의 분리된 부품도 함께 검사합니다. 닫힌 뚜껑의 옆 간격도 확인합니다 |
| `layerling_fit_piece` | 두 부품이 서로 끼워지는 부분을 양쪽에서 잘라 먼저 출력할 작은 조각 두 개로 만듭니다(맞춤 시험편 만들기) |
| `layerling_printer_play` | 설정의 프린터 유격 값({{ui:workspace.printerPlay}})을 읽거나 설정·초기화하고, 유격을 측정할 수 있는 맞춤 테스트 모델을 배치합니다 |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | 출력 전에 문제가 될 요소(노즐 대비 너무 얇은 벽, 공중에 뜬 부품, 플레이트와의 좁은 접촉면, 오버행, 열린 메시)를 점검합니다(출력 점검) |
| `layerling_check_layers` | 출력물을 레이어 단위로 잘라 오버행, 지지 없는 구간, 브리지, 얇은 벽, 작은 고립 영역, 플레이트를 파고든 부분 등 문제가 될 항목을 레이어별로 나열합니다(출력 분석) |
| `layerling_final_check` | AI가 디자인이 완성되었다고 말하기 전의 마지막 단계입니다. 보이는 모든 개체에 세 가지 검사(유격, 출력, 레이어)를 실행하고, 요청한 치수와 비교하여 잘못된 점, 결정해야 할 점, 검사하지 않은 점을 알려 줍니다 |
| `layerling_split_bolt` | 나사나 전산 볼트를 축을 따라 세로로 반으로 자르고 출력하기 쉽도록 절단면을 바닥에 놓습니다. 선택 사항으로 정렬용 센터링 핀을 추가할 수 있습니다 |
| `layerling_add_reference_points` | 개체의 중심, 꼭짓점, 모서리 중앙 또는 정확한 좌표에 도형이 스냅할 수 있는 기준점을 표시합니다 |
| `layerling_list_reference_points` | 기준점 목록을 ID 및 위치와 함께 조회합니다 |
| `layerling_remove_reference_points` | ID를 지정해 기준점을 삭제하거나 전체 기준점을 삭제합니다 |
| `layerling_add_guide_lines` | 윗면 모서리에 평행(mm 오프셋 포함)하거나 지정한 좌표 사이에 점선 안내선을 추가합니다 |
| `layerling_list_guide_lines` | 안내선의 ID와 끝점을 목록으로 표시합니다 |
| `layerling_remove_guide_lines` | ID로 또는 한꺼번에 안내선을 삭제합니다 |
| `layerling_list_notes` | 사용자의 메모 내용, 고정된 바디, AI 요청 여부를 함께 조회합니다 |
| `layerling_wait_for_notes` | 사용자가 메모에서 {{ui:note.forAi}} 항목을 체크할 때까지 대기했다가 요청을 즉시 전달합니다 |
| `layerling_add_note` | 모델의 특정 개체에 고정하거나 플레이트 위에 자유롭게 메모를 추가합니다 |
| `layerling_update_note` | 메모 내용을 수정하거나 답변을 남깁니다. 답변을 남기면 요청이 완료 처리됩니다 |
| `layerling_remove_notes` | ID를 지정해 메모를 삭제합니다 |
| `layerling_inspect_errors` | 마지막 메시지와 마지막 오류, 그리고 현재 세션의 메시지와 오류 목록을 확인합니다 |
| `layerling_wrap_around_cylinder` | 바닥에 평평하게 놓인 바디(예: SVG 또는 텍스트)를 원기둥 둘레에 바깥쪽 양각 또는 안쪽 음각 형태로 감쌉니다; `ids`로 여러 바디를 한 축 둘레에 함께 감쌉니다 |
| `layerling_take_rotation_as_zero` | 회전된 메시의 현재 자세를 0도로 재설정합니다. 바디 위치는 그대로 유지되고 각도만 0이 됩니다. 일반 그룹은 현재 위치 그대로 다시 그룹화되며 각 부품의 치수는 유지됩니다; 평면의 `point`와 `normal`을 함께 넘기면 바디를 움직이지 않고 프레임을 그 면에 맞춥니다(0°에서도 가능) |
| `layerling_texture_surface` | 그립감이나 외관을 위해 바디 표면에 홈, 널링, 벌집 무늬 또는 돌기 등의 표면 텍스처를 입히고, 나중에 수정하거나 제거합니다 |
| `layerling_simplify_mesh` | 가져온 메시의 삼각형 개수를 백분율 또는 지정한 삼각형 수로 줄입니다 |
| `layerling_make_exact` | 가져온 메시를 정밀 CAD 바디로 변환합니다. 평면, 원기둥, 원뿔, 구 및 토러스가 실제 CAD 면으로 변환되어 모서리 둥글리기가 깔끔하게 적용되고 STEP 파일에도 그대로 저장됩니다 |
| `layerling_save_custom_shape` | 다른 디자인에서도 불러와 사용할 수 있도록 바디를 서버 또는 브라우저에 사용자 정의 도형으로 저장합니다 |
| `layerling_new_design_from_selection` | 선택한 바디(또는 `ids`)만으로 현재 시점을 유지한 새 디자인을 만듭니다. 선택 사항인 `remove: true`를 지정하면 저장 후 복사된 바디를 한 번의 실행 취소 단계로 열려 있는 디자인에서 제거합니다 |
| `layerling_list_custom_shapes` | 서버와 브라우저에 저장된 사용자 정의 도형 목록을 조회합니다 |
| `layerling_insert_custom_shape` | 열려 있는 디자인에 사용자 정의 도형을 삽입합니다. 원하는 경우 x/z 좌표를 지정할 수 있습니다 |
| `layerling_delete_custom_shape` | 사용자 정의 도형을 삭제합니다. 이미 디자인에 삽입된 바디는 유지됩니다 |
| `layerling_show_workplane` | 예를 들어 바닥면 촬영을 위해 그리드가 포함된 플레이트를 숨기거나 표시합니다(보기 상태만 변경) |
| `layerling_focus_mode` | 제목 줄과 하단 막대를 숨겨 작업 공간을 넓히는 집중 모드를 켜고 끕니다(에디터 프레임만 변경) |
| `layerling_view_mode` | 미리보기(막대와 패널을 숨기고 작업 평면은 남김) 또는 프레젠테이션(모델만, 전체 화면)을 켜고 끕니다; 한 바퀴를 동영상이나 움직이는 GIF로 저장; 프레젠테이션에 고유한 배경을 지정; 모델 옆에 텍스트를 표시; 부품을 떨어뜨려 분해도로 보여 줍니다 |
| `layerling_detail_level` | 에디터나 스케치의 상세 수준(모델 주변에 표시할 보조 요소의 양)을 읽거나 설정합니다(보기 상태만 변경) |
| `layerling_set_section_view` | 내부를 들여다볼 수 있도록 평면을 따라 화면을 절단해 보여 줍니다(보기 상태만 변경되며 실제 모델은 잘리지 않습니다) |
| `layerling_measurements` | 줄자의 측정값을 표시하거나 숨기고 길이 목록을 조회하며, [[Q]] 키처럼 선택 영역 주변의 치수를 표시하거나 숨깁니다. 또한 치수 값을 직접 입력해 숫자를 클릭한 것처럼 끝쪽 개체를 이동할 수 있습니다 |
| `layerling_measure_angle` | 각도기처럼 세 점이 이루는 모서리, 두 평면 사이의 각도 또는 축에 대한 선의 각도를 측정해 화면에 표시합니다 |
| `layerling_saved_view` | Shift+숫자 키와 숫자 키처럼 현재 시점을 7, 8, 9 또는 0번 키에 저장하고 해당 시점으로 이동합니다(보기 상태만 변경). 새 디자인의 시작 시점도 설정할 수 있습니다. frame을 쓰면 지정한 개체나 보이는 모든 개체가 화면을 채우도록 확대/축소합니다(F 키와 같음) |
| `layerling_build_plates` | 플레이트 막대처럼 빌드 플레이트를 조회, 추가, 이름 변경, 순서 변경, 삭제하고 개체를 특정 플레이트로 옮기거나 자동 배치합니다 |
| `layerling_clear_history` | 작업 내역 보기의 "작업 내역 삭제" 버튼처럼 모든 실행 취소 단계를 영구적으로 삭제합니다. `confirm: true`가 필요합니다 |
| `layerling_delete_history_steps` | 작업 내역 목록에서 각 단계 옆 휴지통 아이콘처럼 특정 기록 상태만 영구적으로 삭제합니다(현재 상태는 제외). `steps`와 `confirm: true`가 필요합니다 |
| `layerling_list_backups` | 열려 있는 디자인의 자동 백업(이전 버전) 목록을 조회하거나, `all: true`로 이 브라우저의 모든 디자인 백업을 조회합니다 |
| `layerling_open_backup` | `id`로 백업을 새 디자인으로 엽니다. 원본 파일과는 연결되지 않습니다 |
| `layerling_set_history_view` | 작업 내역 보기처럼 프로젝트의 이전 상태를 되돌아봅니다(실제 디자인은 그대로 유지되며, 편집 도구는 보기를 닫을 때까지 오류를 반환합니다) |
| `layerling_restore_from_history` | 작업 내역 보기의 "디자인으로 가져오기"처럼 이전 상태의 개체(그룹 내부 부품 포함)를 복제본으로 현재 디자인에 가져옵니다. 실행 취소 한 번으로 되돌릴 수 있습니다 |
| `layerling_export_section_svg` | 내보내기 대상과 동일한 바디를 기준으로 절단 평면 위의 윤곽선을 1:1 축척의 SVG로 반환합니다 |
| `layerling_sketch_from_section` | 절단 평면의 윤곽선을 그 단면 위에 놓인 스케치로 만듭니다. 에디터에서 열어 수정하거나 지정한 높이의 바디로 즉시 생성할 수 있습니다 |
| `layerling_sketch_from_face` | 개체의 한 평면에 있는 구멍 포함 윤곽선을 그 면 위에 놓인 스케치로 만듭니다. 에디터에서 열어 수정하거나 지정한 높이의 바디로 즉시 생성할 수 있습니다 |
| `layerling_sketch_from_outline` | 현재 작업 평면 위로 수직 투영해 본 개체 전체의 윤곽선을 작업 평면 위의 스케치로 만듭니다. 에디터에서 열어 수정하거나 지정한 높이의 바디로 즉시 생성할 수 있습니다 |
| `layerling_export_drawing` | "2D" 내보내기의 작업 도면을 생성합니다. ISO 용지에 1:1 축척의 3면도, 전체 치수 및 원형 구멍 목록표를 SVG 텍스트 또는 PDF로 출력합니다 |
| `layerling_export_mesh` | 내보내기 창의 파일을 STL, 3MF, OBJ, STEP, SVG(평면도, 바닥 면적, 보이는 모서리 또는 현재 시점 선화) 또는 레이저 커팅용 DXF로 저장합니다. 내보내기 대상과 동일한 바디를 이 컴퓨터의 경로에 저장하거나 base64로 반환합니다. 기존 파일은 `overwrite`를 지정해야 덮어씁니다 |
| `layerling_save_project` | 대화상자 없이 MCP 서버가 실행 중인 컴퓨터의 경로에 편집 가능한 전체 디자인을 .lyl 파일로 저장합니다. 기존 파일은 `overwrite`를 지정해야 덮어쓰며 임시 파일을 거쳐 저장되고, 에디터에서 Ctrl+S를 눌렀을 때의 저장 대상은 바뀌지 않습니다 |
| `layerling_open_project` | 사용자가 직접 파일을 여는 것처럼 MCP 서버가 실행 중인 컴퓨터의 경로에서 저장된 .lyl 파일을 새 디자인으로 엽니다. 새 디자인은 파일에 연결되지 않으므로 수정 사항을 다시 저장하려면 `layerling_save_project`에 같은 경로와 `overwrite`를 지정해야 합니다 |
| `layerling_list_attachments` | 첨부 파일 패널에 표시되는 것처럼 디자인에 첨부된 파일 목록(이름, 유형, 크기)을 조회합니다 |
| `layerling_get_attachment` | 패널의 다운로드 기능처럼 첨부 파일 하나의 바이트 데이터를 base64로 읽습니다 |
| `layerling_add_attachment` | 패널의 검사를 거쳐 base64로 전달된 파일을 첨부합니다. 이미 있는 이름이면 `replace`를 지정해야 덮어씁니다 |
| `layerling_rename_attachment` | 내용은 그대로 두고 첨부 파일의 이름만 변경합니다 |
| `layerling_remove_attachment` | 첨부 파일을 영구적으로 삭제합니다. `confirm: true`가 필요합니다 |
| `layerling_set_workplane` | 작업 평면을 바디의 한 면이나 기본 플레이트로 옮기고, 표시하거나 숨깁니다 |
| `layerling_capture_image` | 정면, 평면, 측면, 대각선 모서리 등 다양한 각도에서 화면을 촬영합니다 |

이를 통해 AI가 스스로 결과를 검증할 수 있습니다. 도형을 만들고 화면을 촬영해 직접 확인한 뒤 부족한 부분을 개선합니다.

## 활용 예시

사용자가 다음과 같이 요청합니다. "지름 60 mm, 높이 40 mm, 벽 두께 2.5 mm이고 위가 열린 둥근 상자를 만들어 주세요. 여기에 호를 그리며 'Tea'라고 적힌 평평한 뚜껑도 함께 만들어 주세요." 그러면 AI가 원기둥들을 만들고 한쪽 속을 비운 뒤 뚜껑 위에 둥근 텍스트를 올리고, 마지막으로 화면을 촬영해 서로 잘 맞는지 확인합니다.

> **팁:** AI에게 구체적인 치수와 부품의 용도를 알려 주세요("12 mm 봉용 홀더, Bambu Lab A1에 장착"). 그러면 훨씬 합리적인 설계 결정을 내립니다. 또한 AI가 모델링하는 모습을 지켜보면서 언제든 직접 개입할 수 있습니다. 완전히 동일한 에디터 안에서 작업하기 때문입니다.
