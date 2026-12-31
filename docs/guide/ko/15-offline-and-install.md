---
title: 앱으로 설치, 오프라인 작업 및 직접 호스팅
summary: 네트워크가 없어도 일반 프로그램처럼 layerling을 실행하고, 자신의 컴퓨터에서 직접 구동하는 방법을 안내합니다.
---

## 앱으로 설치하기

layerling은 일반 프로그램처럼 설치할 수 있습니다. 설치하면 주소 표시줄이 없는 독립 창과 전용 아이콘이 생깁니다. 첫 방문 이후에는 **인터넷 없이도** 실행됩니다. 작업한 디자인은 사용자의 컴퓨터에 그대로 저장됩니다. 매번 새로 불러올 필요가 없어 실행 속도가 빠르고, 인터넷 연결 없이도 작동하며, 서버 부담도 줄어드므로 설치해 두시는 것을 권합니다. 새 버전이 출시되면 layerling이 계속 알려주므로 놓치는 부분도 없습니다. 또한 Mac, iPhone, iPad의 Safari는 7일 동안 방문하지 않은 웹사이트의 저장 데이터를 삭제하지만, 설치된 앱의 데이터는 삭제하지 않으므로 디자인을 안전하게 보호할 수 있습니다.

처음 실행할 때 layerling은 백그라운드에 약 100 MB 크기의 오프라인 사본을 저장합니다. 저장이 완료되면 오른쪽 아래에 {{ui:offlineReady.title}} 카드가 표시됩니다. 처음으로 인터넷 연결을 끊기 전에는 이 안내가 뜰 때까지 기다려 주세요. 인터페이스 언어 중에서는 영어와 여기서 사용하는 언어가 오프라인 사본에 들어 있습니다. 다른 언어는 연결된 상태에서 한 번 선택해 두면 오프라인에서도 사용할 수 있습니다.

사용 중인 브라우저가 앱 설치를 지원하면 개요 화면에 {{ui:installHint.install}} 안내가 나타납니다. 안내가 보이지 않을 때는 다음과 같이 설치하세요.

- **Chrome 및 Edge:** 주소 표시줄 오른쪽의 설치 아이콘을 클릭하거나, 브라우저 메뉴에서 “앱으로 설치”를 선택하세요.
- **Mac용 Safari:** “파일” 메뉴에서 “Dock에 추가”를 선택하세요.
- **iPhone 및 iPad용 Safari:** 공유 아이콘을 누른 뒤 “홈 화면에 추가”를 선택하세요.
- **Firefox:** Windows에서는 버전 143부터 주소 표시줄 오른쪽의 “작업 표시줄에 탭 추가” 아이콘을 클릭하세요(사생활 보호 창에는 이 아이콘이 표시되지 않습니다). 기존 디자인은 그대로 유지됩니다. 그 외 환경에서도 layerling은 브라우저 탭에서 오프라인으로 계속 실행됩니다.

개요 화면의 설치 안내는 {{ui:installHint.dismiss}} 버튼으로 닫을 수 있습니다. Chrome이나 Edge에서는 설치된 앱을 다시 실행할 때 새 창이 하나 더 열리는 대신 열려 있는 기존 창이 맨 앞으로 올라옵니다.

컴퓨터에서 Chrome 또는 Edge로 layerling을 설치하면 `.lyl` 파일의 연결 프로그램으로도 등록됩니다. 파일 관리자에서 디자인 파일을 더블클릭하면 layerling에서 바로 열리며, [[Ctrl]]+[[S]] 키를 누르면 해당 파일에 다시 저장됩니다. `.stl` 및 `.3mf` 파일도 마찬가지로 개요 화면의 {{ui:dashboard.importGeometry}} 기능처럼 새 디자인으로 열립니다. 이러한 파일의 기본 프로그램으로 layerling을 지정하려면 “연결 프로그램”에서 layerling을 선택하고 항상 이 앱을 사용하도록 설정하세요. Android에서는 브라우저가 설치된 웹 앱에 대한 파일 연결 기능을 제공하지 않으므로, 개요 화면의 {{ui:dashboard.importGeometry}} 버튼으로 디자인을 여세요.

## 업데이트

새 버전이 나오면 layerling이 개요 화면에 이를 표시합니다. {{ui:dashboard.updateBannerLink}} 링크를 통해 변경된 내용을 읽어보실 수 있습니다. 버전 번호는 오른쪽 아래에 표시됩니다. layerling.com에서는 페이지를 새로고침하면 새 버전이 적용됩니다. 자신의 컴퓨터에서 실행 중인 사본에는 대신 {{ui:dashboard.updateBannerLocalLink}}가 표시됩니다. “layerling server” 창을 닫고 “Start layerling”으로 layerling을 다시 실행하면 업데이트를 스스로 가져옵니다.

layerling.com 및 기타 웹 서버에서는 열려 있는 페이지가 업데이트 여부를 스스로 확인합니다. 가끔씩, 사용자가 탭으로 돌아올 때, 또는 필요한 프로그램 파일이 사라졌을 때 즉시 서버에 버전을 문의합니다. 그사이에 새 버전이 설치되었다면 오른쪽 아래에 카드가 나타나 변경 사항을 알려줍니다. {{ui:newVersion.reload}} 버튼을 누르면 열려 있던 디자인을 먼저 브라우저에 저장한 뒤 페이지를 다시 불러오므로, 작업 중이던 상태 그대로 복원됩니다. {{ui:newVersion.later}} 버튼을 누르면 카드가 15분 동안 숨겨집니다. 가급적 빨리 새로고침하시기 바랍니다. 이전 버전에 머물러 있는 페이지가 새 버전의 호환되지 않는 일부 파일을 불러올 수 있기 때문입니다. 이미 이런 상황이 발생한 경우에도 같은 카드가 나타납니다. CAD 작업기는 처음 필요할 때만 불러오며 자신이 어느 빌드에 속하는지 알려주는데, 업데이트 직후이거나 구버전 사본이 저장된 상태라 페이지 버전과 맞지 않으면 서로 충돌하기 전에 카드가 새로고침을 요청합니다.

layerling을 여러 탭에 열어 둔 경우 탭끼리 서로 상태를 확인합니다. 다른 탭에서 이미 새 버전이 실행 중이면 이전 버전 탭 하단에 새로고침을 요청하는 안내가 표시됩니다. 또한 같은 디자인을 두 탭에서 동시에 열면 자동 저장으로 인해 서로 덮어쓸 수 있으므로 두 탭 모두에 경고가 나타납니다. 이미 하나가 열려 있는 상태에서 새 탭으로 layerling을 한 번 더 열면, 새 탭에서 기존 탭으로 이어서 작업하도록 권하며 현재 탭을 닫을지 제안합니다. 두 디자인을 나란히 비교하는 등 의도적으로 두 탭을 모두 열어 두려면 거기서 {{ui:tabs.keepHere}} 버튼을 클릭하세요. 이 가이드 역시 별도의 탭에서 열립니다. 옆 탭에 layerling이 열려 있는 동안에는 오른쪽 위 버튼이 “편집기로 돌아가기”로 표시되며, 클릭 시 편집기를 중복으로 열지 않고 가이드를 닫습니다.

## 언어 및 화면 스타일

오른쪽 위의 언어 목록에서 언어를 선택할 수 있습니다. 그 옆의 색상 테마에서는 {{ui:theme.short.system}}(운영체제 설정 따름), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} 및 무채색 어두운 회색인 {{ui:theme.short.graphite}} 중에서 선택할 수 있습니다.

필요한 언어가 몇 개뿐이라면 목록 끝의 {{ui:common.languageChoose}}으로 체크한 언어만 남길 수 있고, {{ui:common.languageShowAll}}로 모두 되돌립니다.

## 직접 실행하기

layerling은 자유 소프트웨어(AGPL-3.0)이므로 공방, 동아리, 학교 등 자신의 컴퓨터나 서버에서 직접 실행할 수 있습니다. 설치 방법은 여러 가지이며 [GitHub의 README](https://github.com/henmedia/layerling/blob/main/README.md#getting-started)에 자세히 설명되어 있습니다.

- **Windows 빠른 시작:** PowerShell에서 한 줄만 입력하면 모든 항목이 설치되고 바탕화면에 바로가기가 생성됩니다. layerling이 이미 실행 중일 때 바로가기를 다시 더블클릭하면 두 번째 서버를 실행하지 않고 해당 페이지만 엽니다.
- **Docker:** Node.js를 설치하지 않고도 NAS 기기나 홈 서버에서 실행할 수 있습니다. 모든 릴리스는 amd64 및 arm64용으로 빌드된 `henmedia/layerling` 이미지로 Docker Hub(`ghcr.io/henmedia/layerling`에도 제공)에 공개됩니다. `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` 명령으로 시작할 수 있으며, NAS에서는 컨테이너 관리자의 레지스트리에서 검색하면 됩니다. `layerling-thumbnails` 볼륨은 업데이트 시 개요 화면의 미리보기 이미지를 유지해 줍니다. 이 볼륨이 없으면 컨테이너를 다시 생성할 때마다 디자인을 열어 보기 전까지 미리보기 이미지가 보이지 않습니다.
- **정적 내보내기:** 모든 웹 서버에서 제공할 수 있는 일반 파일 형태로 생성됩니다. 하위 폴더가 아니라 주소의 루트(`https://layerling.example.com/` 또는 `http://192.168.0.5:8080/`)에 배치해야 하며, 디스크에서 직접 열면 안 됩니다. 자세한 절차는 README를 참고하세요. `index.html` 옆에 쓰기 가능한 `store` 폴더를 두고 서버에 PHP가 설치되어 있으면 디자인을 위한 공유 저장소로도 사용할 수 있습니다.

AI 어시스턴트용 MCP 브리지는 개발 서버 또는 이 기능을 활성화한 자체 호스팅 사본에서만 사용할 수 있습니다. 자세한 내용은 [AI와 함께 만들기](chapter:ai-with-mcp)를 참고하세요.

## 학교와 수업에서 layerling 사용하기

layerling은 계정이나 회원 가입이 필요 없으므로, 브라우저나 설치된 오프라인 앱에서 학급 전체가 곧바로 수업을 시작할 수 있습니다. 자체 학급 코드, 학생 로그인, 튜토리얼 진도 체크리스트 같은 기능은 의도적으로 넣지 않았지만, 기본 설정과 서버 옵션을 조합하면 일반적인 교실 환경을 충분히 구성할 수 있습니다.

- **익숙한 조작과 핵심 위주의 도구 모음:** {{ui:workspace.classicLook}} 옵션은 Tinkercad에서 익숙한 흰색 작업 평면, 밀리미터 그리드, 모서리 선, 상단 조명을 설정해 주며, {{ui:workspace.selectBeforeMoving}} 옵션은 실수로 개체를 끌어 움직이는 일을 막아 줍니다. 저학년 수업에서는 {{ui:workspace.simpleMode}}(`?mode=simple`로 끝나는 링크 또는 서버의 `LAYERLING_SIMPLE_MODE=always`)를 켜면 리본과 도형 라이브러리가 핵심 도구로 줄어들고 버튼이 커지며 개요 화면에서 외부 링크가 제거됩니다. 직접 호스팅하는 서버에서는 `LAYERLING_EDITOR_PROFILE`로 학급마다 개별 리본 도구와 기본값을 맞춤 설정할 수 있습니다.
- **수업용 시작 디자인과 과제 안내:** `.lyl` 파일에는 3D 바디와 작업 내역뿐 아니라 작업 평면이나 부품에 고정된 [메모](chapter:measuring-and-notes)와 [{{ui:editor.attachments}}](chapter:files-and-saving)(`.md`, `.txt`, 이미지, PDF 형식의 활동지)도 함께 담깁니다. 일부만 완성된 시작용 `.lyl` 파일을 학생들에게 나누어 주어 열게 하거나, 공유 서버 폴더에 올려 두고 학생들이 {{ui:dashboard.openCopy}}를 선택하게 하면 원본 템플릿을 바꾸지 않고 각자의 사본에서 작업할 수 있습니다.
- **학교 네트워크 또는 서버의 중앙 저장소:** 브라우저 저장소가 초기화되거나 학생들이 자리를 옮겨 앉는 공용 실습실 컴퓨터에서는 `LAYERLING_SHARED_PROJECTS_DIR`과 `LAYERLING_NEW_DESIGNS_ON_SERVER=always`를 설정해 layerling을 실행하세요([`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md) 참고). 그러면 {{ui:dashboard.newOnServer}} 옵션이 켜진 채로 고정되어 모든 디자인이 서버에 `.lyl` 파일로 저장됩니다.
- **학생별 개별 폴더와 교사의 확인:** 신뢰할 수 있는 교실 내부 LAN에서는 공유 서버 폴더 안에 학급별 또는 학생별 하위 폴더를 만들어 두면 도움이 필요한 학생이 있을 때 교사가 개요 화면에서 어떤 디자인이든 바로 열 수 있습니다. 학생이 로그인해 자기 파일만 보게 해야 하는 환경이라면 layerling 앞단에 인증 리버스 프록시(HTTP Basic Auth 또는 Authelia, oauth2-proxy, Cloudflare Access 같은 학교 SSO)를 두고 `LAYERLING_USER_HEADER`를 설정하세요. 각 학생에게는 격리된 `.users/<user>/` 폴더가 제공되며, 교사는 서버 디렉터리에서 모든 `.users/<user>/*.lyl` 파일을 살펴보거나 자료를 복사해 넣고 직접 열 수 있습니다.
- **교사 접근:** `LAYERLING_TEACHERS`에 교사들의 로그인 이름을 쉼표로 구분해 넣습니다(예: `LAYERLING_TEACHERS=teacher@school.org`). 그러면 교사의 서버 탭에 모든 학생 폴더가 담긴 {{ui:shared.studentsFolder}} 폴더가 읽기 전용으로 나타납니다. 학생의 디자인을 열면 교사 자신의 폴더에 사본이 만들어지고, 학생의 파일은 그대로 남습니다.
- **바로 쓸 수 있는 학급 도구:** [classling](https://github.com/ProggroP/classling)은(는) 독립 프로젝트(AGPL-3.0)이며 layerling의 일부가 아니고 저희가 테스트하지 않았습니다. 교사는 코드로 학급을 만들고, 학생은 학급 코드와 닉네임으로 이메일 없이 로그인하며, 교사는 시작용 디자인을 나눠 주고 모두의 작업을 볼 수 있습니다. 일반 PHP 호스팅에서 수정하지 않은 layerling 내보내기 앞단에서 동작하며 `LAYERLING_USER_HEADER`와 `LAYERLING_TEACHERS`를 사용합니다.

## 도움말 및 피드백

- 편집기의 {{ui:editor.group.help}} 영역에는 주요 동작을 담은 {{ui:editor.guide}}와 [키보드 단축키](chapter:shortcuts) 개요가 있습니다. 빠른 가이드의 각 섹션에 있는 물음표 아이콘을 누르면 이 가이드의 해당 장으로 바로 이동합니다. 빠른 가이드 맨 위의 {{ui:guide.fullGuide}} 버튼을 누르면 전체 가이드가 열리며, 명령 검색([[Ctrl]]+[[K]])으로도 찾을 수 있습니다.

![편집기 안의 빠른 가이드입니다. 맨 위에는 다른 사용자들의 영상 목록이 있고, 각 섹션마다 물음표 아이콘이 있습니다.](shot:quick-guide)

- 질문, 기능 제안 및 버그 제보는 [포럼](https://forum.drucktipps3d.de/forum/board/127-layerling/)과 [GitHub](https://github.com/henmedia/layerling/discussions)에서 언제든 환영합니다.
- 버전별 변경 사항은 개요 화면과 편집기 맨 아래에 있는 릴리스 노트에서 확인할 수 있습니다.
