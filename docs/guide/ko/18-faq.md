---
title: 자주 묻는 질문
summary: 저장, 대용량 모델, 모깎기, AI 및 출력에 대해 가장 많이 묻는 질문에 대한 짧은 답변과 자세한 설명 안내입니다.
contents: questions
---

각 답변은 간략하게 정리되어 있으며, 끝부분에는 이 안내서에서 해당 내용을 자세히 설명하는 위치로 연결되는 링크가 있습니다. 상단 검색 상자에서 질문에 포함된 단어로 원하는 내용을 찾을 수 있습니다.

## 저장 및 백업

### 내 디자인은 어디에 저장되며, 클라우드가 있나요?

사용 중인 컴퓨터의 브라우저 안에 저장됩니다. 계정이나 클라우드는 없으며, 아무것도 업로드되지 않고 모든 변경 사항이 자동으로 저장됩니다. 직접 서버에서 layerling을 실행하는 경우 서버의 공유 폴더에 디자인을 보관할 수도 있습니다.

자세히 보기: [디자인이 저장되는 위치](chapter:files-and-saving#where-your-designs-live)

### 디자인이 사라졌습니다. 어떻게 된 건가요?

디자인은 한 컴퓨터의 한 브라우저 안에 보관됩니다. 해당 페이지의 브라우저 데이터가 삭제되면 디자인도 함께 사라지며, 다른 브라우저나 다른 컴퓨터에서는 보이지 않습니다. Chrome이 닫을 때 사이트 데이터를 삭제하도록 설정되어 있으면, 설치한 앱을 포함해 모든 창을 닫을 때마다 그렇게 됩니다. `chrome://settings/content/siteData`에서 끌 수 있습니다. 이때 테마와 다른 설정도 기본값으로 돌아갑니다. Mac, iPhone, iPad의 Safari는 layerling을 앱으로 설치하지 않은 상태에서 7일 동안 방문하지 않으면 페이지 데이터를 삭제합니다. 백업 파일이 있다면 개요 화면의 {{ui:dashboard.restoreBackup}} 버튼으로 폴더 및 사진과 함께 디자인을 복원할 수 있습니다. 디자인 카드는 남아 있는데 내용이 사라졌다면, layerling은 그 위에 아무것도 저장되지 않도록 빈 상태로 열지 않습니다. {{ui:dashboard.restoreBackup}} 또는 {{ui:backups.title}}로 되돌리세요. 내용을 잃은 디자인이 있으면 {{ui:dashboard.backupAll}}가 백업 전에 그 디자인들을 알려 주고, 백업 폴더는 그대로 두어 그것들이 아직 들어 있는 이전 백업을 덮어쓰지 않습니다.

자세히 보기: [내 디자인, 직접 백업하기](chapter:files-and-saving#your-designs-your-backup)

### 모든 디자인을 한꺼번에 백업하거나 폴더에 자동 저장하려면 어떻게 하나요?

개요 화면의 {{ui:dashboard.backupAll}} 버튼은 모든 디자인을 하나의 ZIP 파일로 묶어 줍니다. 이 외에도 layerling은 각 디자인의 이전 버전을 자체적으로 보관하며, Chrome과 Edge에서는 사용자가 선택한 폴더에 각 버전을 .lyl 파일로 저장할 수도 있습니다. 브라우저에 보관되는 버전은 브라우저 데이터가 삭제될 때 함께 사라지므로 ZIP 백업이나 백업 폴더를 대신할 수는 없습니다.

자세히 보기: [이전 버전](chapter:files-and-saving#earlier-versions)

### 브라우저에서 백업 폴더에 시스템 파일이 포함되어 있다고 나오는 이유는 무엇인가요?

이 메시지는 layerling이 아니라 브라우저가 표시하는 것이며, 파일에 문제가 있다는 뜻이 아닙니다. Chrome과 Edge는 안에 무엇이 들어 있든 다운로드, 문서, 바탕 화면 폴더 자체를 어떤 웹 페이지에도 열지 않습니다. 예를 들어 다운로드 안에 "layerling backups" 같은 폴더를 만들고 {{ui:backups.folder}}에서 그 폴더를 선택하세요. 다른 드라이브나 클라우드와 동기화되는 폴더를 쓰면 드라이브가 고장 나도 안전하므로 더욱 좋습니다.

자세히 보기: [이전 버전](chapter:files-and-saving#earlier-versions)

### iPhone이나 iPad에서 폴더에 백업하려면 어떻게 하나요?

iPhone이나 iPad에서는 {{ui:dashboard.backupAll}} 버튼을 누르면 ZIP 파일이 공유 메뉴로 전달됩니다. 여기서 “파일에 저장”을 선택하고 iPad 내 위치나 iCloud Drive 등의 폴더를 지정하세요. 압축에 시간이 조금 걸리는 경우 Safari가 새로운 탭 동작을 요구하므로 안내 메시지에 나타나는 {{ui:status.backupShareNow}} 버튼을 탭해 메뉴를 여세요. 저장하지 않고 메뉴를 닫으면 안내 메시지에 {{ui:status.saveAsDownload}} 버튼이 표시됩니다. 다운로드 방식을 선택하면 Safari가 “layerling.com에서 … 파일을 다운로드하시겠습니까?”라고 묻는데, 이는 layerling.com에서 파일을 내려받는다는 뜻입니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### iPad의 layerling에서 Dropbox 파일이 보이지 않습니다. 어떻게 하나요?

layerling에는 파일 앱에 보이는 것만 보입니다. iPad의 파일 창은 시스템의 창이기 때문입니다. Dropbox 앱에는 보이는데 파일 앱에는 폴더나 파일이 빠져 있다면, iPad에서 Dropbox를 열고 Account → Settings → Files로 가서 “Convert all to classic integration”을 선택하세요. 그런 다음 파일 앱을 열어 Dropbox를 다시 확인하세요.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### 어떤 백업 ZIP 파일을 보관해야 하나요?

{{ui:dashboard.backupAll}} 버튼으로 만든 각 ZIP 파일에는 해당 시점의 이 브라우저에 있던 모든 디자인과 폴더, 사용자 지정 도형이 들어 있으므로 가장 최신 ZIP 파일 하나만 있어도 모든 것을 복원할 수 있습니다. 오래된 ZIP 파일은 그 이후에 삭제한 디자인이 필요하거나 디자인의 과거 상태가 필요할 때만 있으면 됩니다. 최근 몇 개의 파일과 한 달에 하나 정도만 보관해도 충분합니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### 다른 컴퓨터나 브라우저로 디자인을 옮기려면 어떻게 하나요?

내보내기 창에서 디자인을 .lyl 파일로 저장한 뒤 다른 컴퓨터의 개요 화면에서 해당 파일을 여세요. 모든 디자인을 한 번에 옮기려면 원래 컴퓨터에서 {{ui:dashboard.backupAll}} 버튼을 사용하고 다른 컴퓨터에서 {{ui:dashboard.restoreBackup}} 버튼을 사용하세요. 이미 있는 디자인은 중복 추가되지 않습니다. 백업 파일에 이미 있는 디자인의 더 새로운 버전이 포함된 경우에는 {{ui:backupDiffers.replace}} 또는 {{ui:backupDiffers.copy}} 중 하나를 선택하라는 메시지가 나타납니다. 이렇게 한쪽에서 {{ui:dashboard.backupAll}} 버튼으로 백업하고 다른 쪽에서 {{ui:dashboard.restoreBackup}} 버튼으로 복원하면 두 컴퓨터를 같은 상태로 유지할 수 있습니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### 브라우저 데이터를 지우면 어떻게 되나요?

해당 브라우저에 저장된 디자인과 layerling이 그 안에 보관하던 이전 버전이 모두 삭제됩니다. {{ui:dashboard.backupAll}} 버튼으로 만든 ZIP 파일, .lyl 파일, 디스크에 저장한 백업 폴더는 영향을 받지 않습니다. 데이터를 지우기 전에 먼저 백업하세요.

자세히 보기: [내 디자인, 직접 백업하기](chapter:files-and-saving#your-designs-your-backup)

### 내 설정이 새 디자인에 유지되지 않습니다. 어떻게 하나요?

설정 창의 변경 사항은 열려 있는 디자인에 적용됩니다. 모든 새 디자인과 여는 모든 STL 또는 3MF 파일이 그 설정으로 시작하게 하려면 설정 창 아래쪽의 {{ui:workspace.makeDefault}}을 누르세요. 그러면 버튼에 {{ui:workspace.defaultSaved}}이 표시됩니다. 도형 속성의 {{ui:inspector.saveDefaults}}은 그 종류 도형의 크기, 설정, 색상만 저장합니다. .lyl 파일은 자체 설정을 가져옵니다. {{ui:workspace.useMyDefault}}을 누르면 그런 디자인에 내 설정이 적용됩니다. layerling.com에서는 기본값이 브라우저 저장소에 보관되므로 브라우저 데이터를 지우면(닫을 때 지우는 경우도 포함) 사라집니다.

자세히 보기: [설정 창](chapter:view-and-workplane#the-settings-window)

### 다른 디자인에서 부품을 다시 쓰려면 어떻게 하나요?

여러 디자인에 넣을 부품은 {{ui:myShapes.title}}에 저장하세요. 부품을 선택하고 도형 라이브러리를 연 다음 {{ui:myShapes.saveSelection}}을(를) 클릭합니다. 이후에는 어느 디자인에서든 클릭하거나 끌어서 넣을 수 있습니다. 선택한 부품을 별도의 디자인으로 만들어 새 작업의 출발점으로 삼으려면 {{ui:newFromSelection.command}}(또는 플러스 버튼 [[Shift]]/[[Ctrl]]+클릭)을(를) 사용하세요. 열려 있는 디자인을 그대로 두거나 복사한 부품을 제거하거나 새 디자인을 바로 열 수 있습니다.

자세히 보기: [사용자 지정 도형](chapter:shapes#custom-shapes), [선택 항목으로 새 디자인](chapter:shapes#new-design-from-selection)

### 이전 상태로 돌아가려면 어떻게 하나요?

실행 취소 기능으로 한 단계씩 되돌릴 수 있습니다. 작업 내역 보기는 디자인을 바꾸지 않고 슬라이더로 모든 단계를 보여주며, 어느 단계에서든 새 디자인을 만들 수 있습니다. 오늘 일찍이나 지난주 상태를 불러오려면 이전 버전 목록에서 옛 버전을 새 디자인으로 열 수 있으며, 현재 디자인은 그대로 유지됩니다.

자세히 보기: [이전 상태 보기: 작업 내역 보기](chapter:select-and-arrange#looking-back-the-history-view) 및 [이전 버전](chapter:files-and-saving#earlier-versions)

### STL과 3MF를 프로젝트 폴더로 바로 저장할 수 있나요? 다시 다운로드 방식으로 바꾸려면 어떻게 하나요?

Chrome과 Edge에서는 디자인을 처음 내보낼 때 저장 위치를 묻고, 이후 내보내기에서는 묻지 않고 같은 파일에 덮어씁니다. 디자인 자체(LYL)도 마찬가지이며 [[Ctrl]]+[[S]]를 누르면 다시 그 파일에 저장됩니다. Firefox와 Safari는 항상 다운로드 방식으로 저장하지만, 브라우저 설정에서 파일마다 저장 위치를 묻도록 할 수 있습니다. 매번 다운로드로 받고 싶다면 설정에서 STL과 3MF에는 {{ui:workspace.stlAsDownload}}, 디자인에는 {{ui:workspace.lylAsDownload}} 옵션을 켜세요.

자세히 보기: [내보내기](chapter:files-and-saving#exporting) 및 [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### 저장 대화 상자가 닫혔는데 파일이 없습니다. 왜 그런가요?

브라우저가 사용할 수 없는 대화 상자를 사용자가 취소한 경우와 동일하게 처리하기 때문이며, 바이러스 백신이 차단한 파일 역시 저장할 수 없습니다. 이 경우 상단 메시지에 {{ui:status.saveAsDownload}} 버튼이 나타나며, 이를 누르면 다운로드 폴더에 파일이 저장됩니다. 저장 대화 상자를 아예 건너뛰려면 설정에서 {{ui:workspace.lylAsDownload}} 옵션과 {{ui:workspace.stlAsDownload}} 옵션을 켜세요.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

## 설치 및 업데이트

### 다운로드해서 설치하는 앱이 있나요?

layerling은 브라우저에서 바로 설치합니다. 설치하면 전용 아이콘과 창이 생기고 인터넷 연결 없이도 시작됩니다. 별도로 내려받는 설치 파일은 없으며, Windows, macOS, iOS, iPadOS, Linux 등 어떤 시스템용으로도 앞으로 만들지 않습니다. 브라우저 버전이 이미 거의 모든 플랫폼에서 실행되고, 시스템별 버전을 업데이트할 때마다 새로 만들려면 비용이 들며, Apple 기기용 앱은 Apple 기기에서만 만들 수 있기 때문입니다. 그런 버전은 성능이나 보안 등 어떤 면에서도 장점이 없고, 오히려 그 반대입니다. 각각 자체 웹 서버를 함께 제공해야 하므로 불필요한 부담만 늘어납니다. 공식 버전은 layerling.com에만 있습니다. **다른 사이트에서 어떤 시스템용이든 “layerling” 설치 파일을 절대 내려받거나 실행하지 마세요.** layerling에서 제공하는 것이 아니며 악성코드가 포함되어 있을 수 있습니다. 안전을 위해 layerling은 항상 layerling.com에서만 받으세요. 직접 서버를 띄워 실행하고 싶다면 Windows용 및 Mac용 빠른 시작과 Docker 이미지가 준비되어 있습니다.

자세히 보기: [앱으로 설치하기](chapter:offline-and-install#installing-as-an-app) 및 [직접 실행하기](chapter:offline-and-install#running-it-yourself)

### layerling은 인터넷 없이도 작동하나요?

네, 처음 한 번 방문한 뒤에는 네트워크 없이도 실행되며, 앱으로 설치해 두면 가장 편리합니다. 백그라운드에서 오프라인 사본이 저장되면 CAD 커널도 컴퓨터에 함께 보관됩니다. 필요할 때만 불러오는 것은 일본어와 중국어 문자 세트와 가이드 이미지뿐입니다. 인터페이스 언어 중에서는 영어와 여기서 사용하는 언어가 오프라인 사본에 들어 있습니다. 다른 언어는 연결된 상태에서 한 번 선택해 두면 오프라인에서도 사용할 수 있습니다.

자세히 보기: [앱으로 설치하기](chapter:offline-and-install#installing-as-an-app)

### 업데이트는 어떻게 받나요?

자동으로 진행됩니다. 열려 있는 페이지가 새 버전을 감지하면 변경 사항을 담은 카드를 띄우며, {{ui:newVersion.reload}} 버튼을 누르면 열려 있는 디자인을 먼저 저장한 뒤 새 버전을 불러옵니다. 개요 화면에도 새 버전 알림이 표시됩니다.

자세히 보기: [업데이트](chapter:offline-and-install#updates)

### 내 컴퓨터나 서버에서 layerling을 직접 실행하려면 어떻게 하나요?

Windows와 Mac용 한 줄 빠른 시작, 바로 쓸 수 있는 Docker 이미지(Docker Hub의 `henmedia/layerling` 및 `ghcr.io/henmedia/layerling`, amd64·arm64 지원), 그리고 어떤 웹 서버에서도 쓸 수 있는 정적 내보내기가 있습니다. 정적 내보내기는 주소의 루트 경로에 올려야 하며(하위 폴더나 디스크 직접 열기 불가), 쓰기 가능한 `store` 폴더와 PHP가 있으면 공유 프로젝트 저장소도 제공합니다. Docker나 Node에서는 `LAYERLING_SHARED_PROJECTS_DIR`로 서버 공유 저장소를 켜고, 로컬 복사본은 AI 도구용 MCP 브리지도 함께 제공합니다.

자세히 보기: [직접 실행하기](chapter:offline-and-install#running-it-yourself)

### 내 사본이 "JavaScript heap out of memory"로 멈춥니다. 어떻게 하나요?

컴퓨터의 작은 서버가 layerling을 준비하는 동안 메모리가 부족해졌습니다. 메모리가 약 8 GB인 컴퓨터에서 생기던 문제이며, 새 버전은 훨씬 적게 사용합니다. "layerling server" 창을 닫고 바로 가기 "Start layerling"으로 layerling을 시작하세요. 먼저 업데이트를 가져옵니다. layerling을 ZIP 파일로 내려받았다면 최신 파일을 내려받으세요. 사본이 다시 실행될 때까지는 컴퓨터에 서버가 필요 없는 layerling.com을 사용할 수 있습니다. 브라우저가 주소마다 따로 보관하므로 내 사본의 디자인은 그곳에 나타나지 않지만, 사라진 것은 아닙니다.

자세히 보기: [직접 실행하기](chapter:offline-and-install#running-it-yourself)

### 어떤 브라우저와 태블릿에서 작동하나요?

컴퓨터, 태블릿, 스마트폰의 Chrome, Edge, Firefox, Safari에서 작동하며 3D 보기에는 WebGL이 필요합니다. 사용자 파일과 폴더에 직접 쓰기, 백업 폴더, 더블클릭으로 .lyl 파일 열기 등 일부 기능은 Chrome과 Edge에서만 지원됩니다. 태블릿에서는 손가락 터치가 마우스 왼쪽 버튼과 같은 역할을 합니다. Brave에서도 `brave://flags`를 열어 **File System Access API**를 Enabled로 설정하고 다시 실행하면 파일 및 백업 폴더 쓰기 기능을 사용할 수 있습니다(기본값은 꺼져 있습니다). 태블릿에서는 길게 누르면 우클릭 메뉴와 {{ui:contextMenu.selectMultiple}}가 열리고, 두 손가락으로 확대·이동하며, 보기 막대의 {{ui:camera.touchRotate}}와 터치 핸들 버튼으로 실수 이동을 막을 수 있습니다. Apple Pencil이나 S Pen은 손가락보다 정밀하게 작동합니다. iPad나 iPhone에서는 공유 → “홈 화면에 추가”로 설치해야 Safari의 7일 데이터 삭제 규칙으로 디자인이 지워지지 않습니다.

자세히 보기: [손가락과 스타일러스](chapter:tablet-and-touch#fingers-and-a-stylus)

### 보기 막대가 왜 두 줄로 나오나요?

3D 보기 창의 높이가 한 줄로 표시하기에 충분하지 않기 때문입니다. 두 줄로 나뉘면 어떤 버튼도 화면 아래쪽으로 잘리지 않습니다. {{ui:workspace.toolbarSize}} 설정을 크게 하면 더 높은 창이 필요합니다. 한 줄로 표시하려면 보통 크기 컨트롤일 때 브라우저 창 높이가 약 1030 px 이상, 큰 컨트롤일 때는 약 1430 px 이상이어야 합니다. {{ui:workspace.measureBar}} 옵션을 켜면 보기 막대의 버튼이 3개 줄어들어 보통 크기 컨트롤에서는 약 920 px, 큰 컨트롤에서는 약 1270 px부터 한 줄로 유지됩니다.

자세히 보기: [보기 막대](chapter:view-and-workplane#the-view-bar)

### 3D 마우스가 인식되지 않거나 반대 방향으로 움직입니다. 어떻게 해야 하나요?

Chrome 또는 Edge에서 설정을 열고 {{ui:workspace.controls}} 항목 아래의 {{ui:workspace.spaceMouseConnect}} 버튼을 클릭한 뒤 장치를 선택하세요. 이 작업은 한 번만 하면 됩니다. 브라우저는 일부 3D 마우스를 게임 컨트롤러로 인식하기도 하며, 이 경우 클릭 과정 없이 캡을 움직이는 즉시 layerling이 장치를 인식합니다. 반대로 움직이는 방향이 있다면 버튼 아래에서 해당 방향을 체크하세요. 두 방식은 반전 설정이 서로 별도로 저장됩니다. 마우스의 추가 버튼은 사용되지 않습니다. Firefox와 Safari에서, 또는 3Dconnexion의 드라이버인 3DxWare가 있으면 대신 {{ui:workspace.spaceMouse3dx}} 항목을 선택하세요. 그러면 3DxWare가 모든 브라우저에서 화면을 움직이고, 마우스 버튼으로 3DxWare 설정에서 지정한 layerling 명령을 실행할 수 있습니다. 화면은 항상 수평을 유지하므로 캡을 좌우로 기울여도 움직이지 않습니다.

자세히 보기: [화면 이동하기](chapter:view-and-workplane#moving-around)

### 보기를 옮기는 중에 디자인이 닫히고 시작 페이지가 나타납니다. 왜 그런가요?

틸트 휠 마우스는 휠을 약간 비스듬히 누르면 브라우저에 ‘뒤로’를 보낼 수 있습니다. 가운데 버튼을 누르고 있는 동안 layerling은 뒤로를 무시합니다. 그래도 기울임이나 측면 버튼 때문에 나가게 되면 설정을 열고 {{ui:workspace.controls}}에서 {{ui:workspace.browserBackLeaves}} 항목을 끄세요.

자세히 보기: [화면 이동하기](chapter:view-and-workplane#moving-around)

### 뷰 큐브에서 위(Top)를 클릭하면 디자인 전체가 빙글 돌아갑니다. 왜 그런가요?

위(Top) 보기는 항상 빌드 플레이트의 앞쪽이 화면 아래로 오도록 뷰를 회전시키기 때문입니다. 뒤쪽이나 옆쪽에서 보고 있었다면 그 방향에 맞추기 위해 디자인이 돌아갑니다. 현재 회전 각도를 유지한 채 위에서 보려면 설정을 열고 {{ui:workspace.appearance}} 항목 아래에서 {{ui:workspace.viewCubeKeepsTurn}} 옵션을 켜세요. 그러면 위·아래 보기와 [[5]] 및 [[6]] 키를 눌렀을 때 가장 가까운 90도 회전 각도를 유지한 채 수직 위나 아래로 바라보게 됩니다.

자세히 보기: [모양: 보기](chapter:view-and-workplane#appearance-the-view)

### 뷰 큐브의 면을 클릭하면 보기가 고정됩니다. 바로 자유롭게 회전하려면 어떻게 하나요?

{{ui:workspace.viewCubeLocksSideView}}을 켜 둔 상태에서는(기본값은 꺼짐) 뷰 큐브의 면을 클릭하거나 [[1]]~[[6]] 키를 누르면 [[Esc]], 큐브의 자물쇠 또는 같은 면을 다시 클릭해 해제할 때까지 해당 면에 평면으로 고정됩니다. 대신 바로 자유롭게 회전하려면 설정을 열고 {{ui:workspace.appearance}}에서 {{ui:workspace.viewCubeLocksSideView}}을 끄세요. 이 브라우저의 모든 디자인에 적용됩니다.

자세히 보기: [모양: 보기](chapter:view-and-workplane#appearance-the-view)

### 맞닿은 두 면이 왜 깜빡이나요? 두 면이 같은 평면에 있는지 어떻게 확인하나요?

설정을 열고 {{ui:workspace.appearance}} 아래의 {{ui:workspace.flushFaces}}를 확인하세요. 기본값은 {{ui:workspace.flushFacesHatch}}이며 맞닿은 면의 깜빡임을 막으면서 선택한 개체와 다른 보이는 개체 사이에 겹치는 평면을 차분한 대각선 빗금으로 표시합니다(삼각형 20,000개 초과 매우 촘촘한 메시는 제외). 표시 없이 차분한 화면을 원하면 {{ui:workspace.flushFacesCalm}}을, 이전과 같은 깜빡임을 다시 보려면 {{ui:workspace.flushFacesFlicker}}(그래픽 카드와 브라우저에 따라 다름)를 선택하세요.

자세히 보기: [모양: 축 화살표와 모서리선](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### 치수나 핸들이 작은 부품을 가립니다. 어떻게 숨기나요?

[[Q]] 키는 치수를, [[Shift+Q]] 키는 선택 항목 주위의 핸들을 숨기며, 같은 키를 다시 누르면 돌아옵니다. 그동안에도 화살표 키와 끌기는 작동하고, [[V]] 키를 누르고 있으면 잠시 모두 표시됩니다. 격자나 안내선처럼 더 많이 숨기려면 보기 막대의 {{ui:detail.title}} 메뉴를 사용하세요.

자세히 보기: [상세 수준](chapter:view-and-workplane#detail-level)

### 방향키로 도형을 수직으로 위나 아래로 이동하려면 어떻게 하나요?

도형을 선택한 뒤 [[Ctrl]]+[[↑]] 또는 [[Ctrl]]+[[↓]](Mac에서는 [[Cmd]])를 누르면 현재 시점과 관계없이 올리거나 내릴 수 있습니다. 빌드 플레이트에서는 곧장 위아래로 움직이며, 직접 배치한 작업 평면 위에서는 그 작업 평면에 수직인 방향으로 움직입니다. [[Ctrl]] 없이 방향키를 누르면 도형이 작업 평면 위에서 시점을 따라 이동하므로 [[↑]]는 항상 멀어지는 방향으로 움직입니다. 위에서 내려다본 상태(왼쪽 위 뷰 큐브의 ‘위(Top)’)에서는 화면 방향과 정확히 일치합니다.

자세히 보기: [키보드로 이동하기](chapter:shapes#moving-with-the-keyboard)

### 도구 패널이나 메뉴를 보조 모니터로 옮길 수 있나요?

아니요. layerling은 네이티브 데스크톱 앱이 아니라 브라우저에서 실행되므로, 브라우저 창 밖으로 패널을 끌어 다른 화면에 놓을 수 없으며 팝업과 새 창은 악용되는 경우가 많아 제한되고 브라우저마다 처리 방식도 다릅니다. 대화형 메뉴를 별도 브라우저 창으로 분리하면 작업 평면으로 도형을 끌어다 놓는 기능이 깨지고 단축키의 키보드 포커스도 벗어나며 브라우저별 오류가 늘어납니다. 듀얼 모니터에서는 보기 막대의 {{ui:camera.secondView}}를 사용해 디자인의 두 번째 3D 보기를 별도 창으로 열 수 있으며, 기본 창 안에서는 도구 패널을 자유롭게 옮기거나 접어 작업 평면 공간을 확보할 수 있습니다.

자세히 보기: [별도 창에서 두 번째 보기 열기](chapter:view-and-workplane#a-second-view-in-its-own-window)

## AI

### AI를 설정하는 가장 쉬운 방법은 무엇인가요?

컴퓨터에서 작업할 수 있는 AI에게 `https://github.com/henmedia/layerling` 주소를 알려주고, MCP 서버와 함께 layerling을 설치해 달라고 요청하세요. 이를 위해 Claude 앱의 Code 탭, Claude Code, Codex, Antigravity 또는 Grok Build 같은 프로그램이 필요합니다. Windows와 Mac 사용자를 위해 안내서에도 단계별 방법이 나와 있습니다.

자세히 보기: [초보자를 위한 단계별 안내](chapter:ai-with-mcp#step-by-step-for-beginners)

### 왜 AI가 layerling.com에 연결할 수 없나요?

AI와 편집기 사이의 연결 다리는 내 컴퓨터에서 직접 실행되는 layerling 사본에만 존재합니다. layerling.com에서는 이 기능이 항상 꺼져 있으며, 웹 브라우저 채팅창만으로는 아무것도 설치할 수 없습니다. 따라서 로컬에서 실행한 layerling과 MCP를 지원하는 프로그램이 필요합니다.

자세히 보기: [설정하기](chapter:ai-with-mcp#setting-up)

### 브라우저에서 설치한 앱이 로컬 사본인가요?

layerling.com에서 설치했다면 아닙니다. 인터넷 없이 시작되고 전용 창에서 열리더라도 여전히 layerling.com 웹 앱입니다. 로컬 사본은 컴퓨터에서 작은 서버가 함께 실행되며 AI가 MCP를 통해 편집기와 통신하는 구조입니다. 웹 앱에는 이 서버가 없습니다. 빠른 시작으로 설치한 로컬 사본은 `http://127.0.0.1:3000/`에서 실행됩니다.

자세히 보기: [설정하기](chapter:ai-with-mcp#setting-up)

### 어떤 AI가 작동하며, 비용은 얼마인가요?

MCP를 지원하는 프로그램이라면 무엇이든 됩니다. 안내서에서는 Claude, Codex, Antigravity, Grok Build를 설명합니다. 웹사이트나 스마트폰 앱의 채팅은 내 컴퓨터에서 프로그램을 실행할 수 없으므로 layerling에 연결할 수 없습니다. layerling 자체는 무료입니다. AI 비용은 각 서비스 제공업체의 정책에 따릅니다. 예를 들어 Claude 앱의 Code 탭은 유료 Claude 요금제에 포함되어 있습니다.

자세히 보기: [설정하기](chapter:ai-with-mcp#setting-up)

### Gemini CLI가 더 이상 작동하지 않습니다 – 어떻게 해야 하나요?

2026년 6월부터 Google은 개인 계정의 Gemini CLI 사용을 더 이상 허용하지 않습니다. 대신 Google Antigravity 앱이나 명령줄 도구 `agy`를 사용하세요. 프로젝트 폴더 안의 layerling 스킬을 자동으로 찾아내며, MCP 서버는 전역 설정에 등록됩니다.

자세히 보기: [Antigravity](chapter:ai-with-mcp#antigravity)

### 직접 실행하는 사본은 어떻게 업데이트하나요?

“Start layerling” 바로가기로 실행하면 시작할 때마다 MCP 서버를 포함해 최신 버전을 자동으로 받아옵니다. AI가 `npm run dev` 등으로 다른 방식으로 실행했다면 그 상태 그대로 유지되므로, 그 이후로는 바로가기로 실행하거나 AI에게 `git pull`과 `npm install`로 layerling을 업데이트한 뒤 다시 시작해 달라고 요청하세요. 새 도구를 인식할 수 있도록 이후 AI 클라이언트도 다시 시작해야 합니다. layerling이 이미 실행 중인 상태에서 바로가기를 누르면 새 창만 다시 열리므로, 먼저 “layerling server” 창을 닫고 실행하세요. 바로가기가 여는 창에는 업데이트 여부나 폴더 내 파일이 변경되어 업데이트를 건너뛴 이유 등이 표시됩니다. 현재 버전을 그대로 유지하고 업데이트를 건너뛰려면 layerling 폴더에 `no-update.txt`라는 빈 파일을 만드세요. 파일을 삭제하면 다시 업데이트를 받습니다. 릴리스 노트의 zip 파일은 따로 필요하지 않습니다.

자세히 보기: [설정하기](chapter:ai-with-mcp#setting-up)

### 어떤 데이터가 AI 제공업체로 전송되나요?

AI가 읽는 정보, 즉 열려 있는 디자인의 개체 정보와 AI가 촬영한 화면 이미지입니다. 이 정보는 사용자가 해당 AI 프로그램에 직접 입력하는 다른 내용과 마찬가지로 AI 제공업체로 전송됩니다. 연결 브리지 자체는 사용자의 컴퓨터 안에서 실행되며, AI를 연결하지 않으면 아무것도 외부로 나가지 않습니다.

자세히 보기: [AI가 할 수 있는 작업](chapter:ai-with-mcp#what-the-ai-can-do)

## 메모리, 속도 및 작업 내역

### 내 STL 파일을 불러오면 layerling이 느려지는 이유는 무엇인가요?

STL은 삼각형들로 이루어진 메시이므로, 삼각형 수가 매우 많으면 편집기가 느려지고 메모리를 많이 차지하며 저장 속도도 느려집니다. layerling은 한 메시에 삼각형이 40만 개 이상이거나 전체 디자인에 100만 개 이상이면 가져온 직후 안내 메시지를 띄웁니다. 먼저 메시를 단순화하거나, 필요한 부품만 가져오거나, layerling의 기본 도형으로 부품을 직접 만들어 보세요.

자세히 보기: [대용량 메시](chapter:files-and-saving#large-meshes)

### 표면 텍스처가 오래 걸리거나 디자인이 느려지는 이유는 무엇인가요?

{{ui:inspector.surfaceTexture}}는 본체를 조밀한 삼각형 메시(최대 600,000개)로 세분화하며, 실행 취소 단계마다 이 메시의 사본이 메모리에 유지됩니다. {{ui:inspector.surfaceFacesPick}}로 보이는 면에만 적용하고(나머지 면은 적은 삼각형 유지), {{ui:inspector.surfaceSpacing}}을 넓히거나 {{ui:inspector.surfaceDetail}}을 낮추며, 절단과 모깎기 후에 가장 마지막에 적용하세요. 3D 화면을 부드럽게 유지하려면 설정에서 {{ui:workspace.fastMode}}를 켜세요.

자세히 보기: [표면 텍스처](chapter:shapes#a-surface-texture)

### 작업 내역에서 일부 단계가 사라진 이유는 무엇인가요?

두 가지 이유 때문입니다. 설정의 {{ui:workspace.savedHistory}} 옵션은 별도로 변경하지 않는 한 디자인당 최근 100단계만 유지하고 그보다 오래된 단계는 지웁니다. 또한 디자인이 너무 커서 전체 작업 내역을 함께 저장할 수 없으면 layerling이 단계 수를 절반으로 줄여 저장을 시도하고, 그래도 크면 다시 절반으로 줄여 저장한 뒤 사용자에게 알립니다. 디자인 자체는 항상 온전하게 저장됩니다.

자세히 보기: [저장된 작업 내역](chapter:view-and-workplane#saved-history)

### 브라우저 저장 공간이 가득 찼을 때는 어떻게 해야 하나요?

탭을 닫거나 새로고침하지 마세요. 가장 최근 변경 사항은 현재 탭에만 남아 있습니다. 먼저 .lyl 파일로 내보내 사본을 안전하게 보관하세요. 편집기의 빨간 알림에는 이를 위한 {{ui:notice.designNotSavedSaveCopy}} 버튼이 있습니다. 지금 상태의 디자인을 기록 없이 다운로드하므로 저장 공간이 가득 차 있어도 작동합니다. 그런 다음 작업 내역 보기에서 이전 단계를 삭제하거나, 더 이상 필요 없는 디자인을 지우거나, 백업 후 삭제하여 공간을 확보하세요.

자세히 보기: [내 디자인, 직접 백업하기](chapter:files-and-saving#your-designs-your-backup)

### 저장 공간이 거의 비어 있는데도 디자인이 저장되지 않습니다. 어떻게 해야 하나요?

브라우저가 닫을 때 사이트 데이터를 삭제하도록 설정된 경우가 많습니다. 이 경우 훨씬 더 많은 여유 공간이 있다고 표시하면서도 layerling.com에는 약 300 MB만 허용하고, 그 용량이 차면 저장을 거부하며 모든 창을 닫을 때 디자인도 함께 삭제할 수 있습니다. 먼저 디자인을 백업하세요. 현재 디자인은 .lyl로 내보내고, 나머지 디자인은 개요 화면의 {{ui:dashboard.backupAll}} 버튼으로 백업합니다. 그런 다음 사이트가 기기에 데이터를 저장하도록 허용하세요(Chrome에서는 `chrome://settings/content/siteData`, 설치된 앱도 포함됨). 원인이 그것이 아닐 때만 브라우저 설정에서 layerling.com의 사이트 데이터를 삭제하고(Chrome에서는 `chrome://settings/content/all`), layerling을 다시 연 뒤 {{ui:dashboard.restoreBackup}} 버튼으로 모든 디자인을 복원하세요. 그래도 같은 메시지가 나온다면 디스크의 남은 여유 공간을 확인해 보세요. 빨간 알림은 오른쪽 위의 화살표로 작은 띠로 접을 수 있고, 제목 표시줄을 끌어 옮길 수 있습니다.

자세히 보기: [내 디자인, 직접 백업하기](chapter:files-and-saving#your-designs-your-backup)

### 디자인 크기는 최대 얼마까지 가능한가요?

정해진 단일 수치는 없으며 디자인이 저장되는 위치에 따라 다릅니다. 브라우저에 저장할 때는 layerling이 아니라 브라우저가 한도를 정합니다. Chrome과 Edge는 사이트당 디스크 용량의 최대 60%까지 사용할 수 있어 보통 모든 디자인을 합쳐 수 기가바이트까지 가능합니다. .lyl 파일 하나 또는 한 번에 저장되는 단일 디자인은 압축 시 최대 512 MB, 압축 해제 시 최대 1 GB까지 가능하며, 가져오는 단일 메시는 약 330만 개의 삼각형까지 지원됩니다. 직접 구축한 서버 저장소를 사용할 경우 디자인당 최대 512 MB입니다. 작업 내역의 각 단계마다 메시 데이터가 함께 보관되므로, 디자인 용량이 커지는 주된 원인은 대부분 작업 내역입니다. 창 아래쪽 가운데의 작은 막대가 디자인이 그 한도에 얼마나 가까운지 보여 줍니다. 초록에서 노랑과 주황을 거쳐 빨강으로 차오르며, 가리키면 기록 크기와 브라우저 저장 공간이 얼마나 찼는지 알려 주고, 클릭하면 크기와 함께 기록 단계가 열립니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### 디자인이 너무 커서 저장할 수 없습니다. 어떻게 해야 하나요?

작업 내역과 메시 데이터가 합쳐져 너무 많은 공간을 차지하고 있습니다. 이 한도는 압축하기 전 일반 텍스트 상태의 프로젝트 데이터 기준 64 MB이며, 디스크에 저장되는 파일 크기(압축 시 최대 512 MB)와는 다릅니다. 이 텍스트는 브라우저 탭에서 한꺼번에 읽어 들여 개체로 변환해야 하므로 메모리를 실제 크기의 몇 배나 차지하며, 컴퓨터의 RAM이 아무리 많아도 브라우저 탭 하나에 할당되는 메모리는 수 GB에 불과합니다. layerling은 이 메시지를 띄우기 전에 이미 작업 내역 단계를 줄여 저장을 시도했습니다. 작업 내역 보기에서 기록을 지우거나, 가장 무거운 가져온 메시를 단순화하거나, 현재 상태만 .lyl 파일로 저장하세요. 편집기의 빨간색 알림에 {{ui:historyView.delete}} 버튼이 함께 표시되므로 작업 내역 보기를 따로 열지 않고도 바로 지울 수 있습니다. 만약 특정 개체 하나가 너무 크다는 메시지가 나온다면, 단일 메시나 가져온 파일 자체가 프로젝트 파일의 허용 한도를 넘긴 것입니다. 이때는 작업 내역 때문이 아니므로 해당 메시를 단순화하거나 그 개체를 빼야만 해결됩니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on) 및 [가져온 메시 단순화하기](chapter:files-and-saving#simplifying-an-imported-mesh)

### 브라우저 메모리가 부족합니다. 어떻게 해결하나요?

삼각형이 수백만 개인 메시는 한 단계만 처리해도 브라우저 탭에 할당된 것보다 더 많은 메모리를 사용하므로 이런 문제가 발생합니다. {{ui:editor.tool.simplify}} 도구로 가져온 메시의 삼각형 수를 줄이고, 다른 탭을 닫은 뒤 다시 시도하세요. 저장 중에 문제가 발생한다면 작업 내역을 줄이는 것도 도움이 됩니다. 편집기의 빨간색 알림에 있는 {{ui:historyView.delete}} 버튼을 이용할 수 있습니다.

자세히 보기: [대용량 메시](chapter:files-and-saving#large-meshes)

### 디자인이 아주 느리게 열리거나 아예 열리지 않습니다. 어떻게 해야 하나요?

대부분 실행 취소 단계가 너무 많이 쌓여 작업 내역이 거대해졌기 때문입니다. 개요 화면의 디자인 메뉴에서 {{ui:dashboard.openWithoutHistory}} 항목을 선택하면 현재 상태만 불러옵니다. 이 작업은 이전 단계를 완전히 삭제하므로, 기록을 남기고 싶다면 먼저 디자인을 백업하세요. 백업에서 꺼낸 이전 버전은 새 디자인으로 열립니다.

자세히 보기: [백업 및 전달](chapter:files-and-saving#backing-up-and-passing-on)

### layerling 화면이 버벅거립니다. 어떤 설정이 도움이 되나요?

설정에서 {{ui:workspace.fastMode}} 옵션을 켜면 그림자, 모든 바디의 모서리 선, 카메라 관성이 꺼지고 화면 해상도에 맞춰서만 렌더링합니다. 또한 브라우저가 그래픽 카드를 제대로 사용하는지 확인하세요. `chrome://gpu` 또는 `edge://gpu`에서 WebGL 옆에 “Hardware accelerated”라고 표시되어야 합니다. 크기가 큰 가져온 메시도 버벅거림의 또 다른 흔한 원인입니다.

자세히 보기: [layerling이 느리게 느껴질 때](chapter:view-and-workplane#when-layerling-feels-slow)

### 편집기가 멈춘 것 같거나 계산을 오래 합니다. 기다려야 하나요, 새로고침해야 하나요?

먼저 기다려 보세요. 자르기, 그룹화, 모서리 작업은 백그라운드에서 계산되며 실행 중에는 {{ui:status.computing}} 표시가 나타납니다. 속 비우기처럼 오래 걸리는 작업은 시간이 지나면 메시지를 띄우고 스스로 멈추며 모델에는 아무 변화도 주지 않습니다. CAD 커널을 다시 시작해야 했다면 메시지로 안내되므로 새로고침할 필요가 없습니다. 모든 변경 사항은 자동으로 저장되므로 새로고침해도 안전하지만, 빨간색 {{ui:notice.designNotSavedTitle}} 알림이 떠 있는 동안만은 먼저 .lyl 파일로 내보낸 뒤 새로고침하세요.

자세히 보기: [layerling이 느리게 느껴질 때](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling의 일부를 불러올 수 없다는 메시지가 뜹니다. 어떻게 해야 하나요?

프로그램 파일이 도착하지 않았거나 컴퓨터에 있는 사본이 손상된 것입니다. 저장된 디자인에는 영향이 없습니다. 인터넷에 연결된 상태에서 개요 화면으로 돌아가 디자인을 다시 여세요. 그러면 layerling이 손상된 파일을 서버에서 스스로 다시 가져옵니다. 메시지가 계속 나타나면 layerling을 완전히 닫고 몇 분 뒤에 다시 시작하세요. 이 때문에 브라우저 데이터를 지우지는 마세요. 디자인도 함께 삭제됩니다.

자세히 보기: [업데이트](chapter:offline-and-install#updates)

### 3D 보기가 비어 있거나 시작할 수 없다는 메시지가 뜹니다. 어떻게 해야 하나요?

브라우저가 3D 보기를 그리는 데 필요한 WebGL을 시작하지 못한 것입니다. 원인은 디자인이 아니라 브라우저나 그래픽 드라이버에 있으며, 저장된 디자인은 삭제되지 않습니다. 3D 콘텐츠가 열린 다른 탭을 닫고 브라우저를 다시 시작하거나, 하드웨어 가속을 켜거나, 개인정보 보호 설정이나 확장 프로그램이 WebGL을 차단하고 있다면 허용하고, 브라우저와 그래픽 드라이버를 최신 버전으로 업데이트하세요. 다른 브라우저에서 열어 보는 것도 빠른 확인 방법입니다.

자세히 보기: [layerling이 느리게 느껴질 때](chapter:view-and-workplane#when-layerling-feels-slow)

## 가져온 모델

### 다른 CAD 프로그램에서 넘어왔습니다. 어떤 파일 형식을 가져올 수 있고 무엇이 유지되나요?

사용하던 CAD 프로그램이 내보낼 수 있다면 STEP을 가져오세요. STEP은 정확한 CAD 형상(모깎기·모따기·곡면이 그대로 작동), 부품 이름, 색상, 중첩 묶음 형태의 어셈블리를 함께 가져옵니다. STL·OBJ·3MF는 삼각형 메시로 들어오며(3MF와 `.mtl` 또는 ZIP이 있는 OBJ는 색상을 유지하고 슬라이서에서 칠한 3MF 면도 유지됨), 기술 부품 메시에는 {{ui:editor.tool.makeExact}}로 정확한 면을 복원할 수 있습니다. 2D 윤곽은 DXF가 구멍이 분리된 4 mm 높이 형상과 실제 호로, SVG는 편집 가능한 4 mm 스케치 본체로 들어오며 PNG/JPG 이미지는 스케치로 추적됩니다.

자세히 보기: [가져오기](chapter:files-and-saving#importing)

### “메시 단순화”와 “정밀 변환” 중 어떤 것을 써야 하나요?

{{ui:editor.tool.simplify}} 도구는 삼각형의 일정 비율만 남겨 무거운 모델을 가볍게 만들며, 상태는 여전히 메시로 유지됩니다. {{ui:editor.tool.makeExact}} 도구는 평면, 원기둥, 원뿔, 구로 이루어진 모델을 실제 CAD 바디로 재구성하여 모깎기와 모따기가 깔끔한 모서리를 따라 적용되고 STEP 내보내기에서도 실제 면을 유지할 수 있게 해줍니다. 삼각형 40만 개까지 처리할 수 있으며, 피규어나 스캔 데이터는 메시 상태로 유지하는 것이 좋습니다. 크기가 큰 기계 부품이라면 먼저 {{ui:simplify.keepEdges}} 옵션을 켠 상태로 단순화한 뒤 정밀 변환을 적용하세요.

자세히 보기: [가져온 메시 단순화하기](chapter:files-and-saving#simplifying-an-imported-mesh) 및 [가져온 메시를 정밀 변환하기](chapter:files-and-saving#making-an-imported-mesh-exact)

### 메시의 삼각형이 너무 많아 잘라낼 수 없다고 합니다. 고정된 한도인가요?

아니요. 삼각형 250,000개는 느린 컴퓨터가 멈추지 않도록 정해 둔, 가져온 메시를 잘라낼 때의 기본값일 뿐입니다. 디자인을 저장한 다음 메시지에서 한도를 올리는 버튼을 누르세요. 그룹화하던 중이었다면 바로 다시 그룹화합니다. 설정의 {{ui:workspace.appearance}}에서 {{ui:workspace.booleanTriangleLimit}} 값을 직접 500만까지 정할 수도 있습니다. 빠른 컴퓨터에서는 삼각형 600,000개짜리 메시에 구멍을 내는 데 몇 초가 걸립니다. 200만 개라면 20초 이상 걸리고 메모리를 몇 GB 쓸 수 있습니다. 컴퓨터에 너무 무겁다면 먼저 {{ui:editor.tool.simplify}}(으)로 메시를 줄이세요.

그룹화가 아예 필요 없는 경우가 많습니다. 그룹화하지 않고 둔 구멍은 내보낼 때 각 바디에서 따로 깎여 나갑니다. 이 방법이 더 빠르며, 리토파인처럼 여러 색으로 된 모델은 색상 층을 그대로 유지합니다. 그룹화하면 이 층들이 하나의 바디로 합쳐집니다. 그래도 내보내기가 오래 걸리고 바디들이 서로 맞닿기만 한다면 내보내기 창에서 {{ui:export.keepOverlaps}}에 체크하세요.

자세히 보기: [가져온 메시 단순화하기](chapter:files-and-saving#simplifying-an-imported-mesh)

### 자르기가 실패하거나 메시에 “닫혀 있지 않음(not watertight)”이라고 뜨는 이유는 무엇인가요?

바디는 표면이 완전히 닫혀 있어야만 자를 수 있습니다. 가져온 메시에 빈틈이 있으면 layerling은 해당 부품의 이름과 열린 모서리 수를 알려주고 작업에서 제외합니다. 작은 구멍은 자동으로 메우지만, 큰 구멍은 모델 원본 프로그램이나 메시 복구 도구에서 수리해야 합니다. 어떤 바디가 열려 있는지는 출력 점검에서 확인할 수 있습니다.

자세히 보기: [출력 점검하기](chapter:printing#checking-the-print)

### SVG를 올바르게 가져오려면 어떻게 해야 하나요?

SVG는 높이 4 mm의 스케치 바디로 불러와지며 스케치 모드에서 각 점을 수정할 수 있습니다. 가져오기 전에 가져오기 창에서 너비를 밀리미터 단위로 입력하세요. 값을 입력하지 않으면 원래 크기를 유지합니다. 스스로 교차하는 윤곽선은 한붓그리기로 그린 별의 가운데처럼 겹치는 부분이 빈 채로 들어옵니다. 솔리드로 만들어지지 않는 도형은 제외되고 개수가 집계됩니다. 이때는 드로잉 프로그램에서 조각을 합치고 윤곽선을 닫은 뒤 다시 가져오세요. 정밀 바디로 생성되지 않는 윤곽선이 있으면 SVG를 메시로 불러오며 편집기가 이를 알려줍니다. 메시에는 채우기 설정과 {{ui:nameTag.makeLayers}} 기능이 없습니다. 글자는 먼저 그리기 프로그램에서 패스로 변환하세요. 텍스트로 남아 있는 글자는 읽히지 않습니다.

자세히 보기: [가져오기](chapter:files-and-saving#importing)

### 여러 색상으로 된 SVG의 윤곽선이나 실루엣을 얻으려면 어떻게 하나요?

여러 색상으로 된 SVG는 색상마다 별도의 바디로 불러와지므로 한 번에 전체 채우기를 설정할 수 없습니다. 모든 부품을 선택한 뒤 보기 막대의 {{ui:camera.sketchFromOutline}} 버튼을 클릭하세요. 위에서 바라본 전체 합쳐진 윤곽선이 하나의 새 스케치가 되며, {{ui:sketch.finishSketch}} 버튼을 누르면 바디가 만들어집니다. 속성에서 {{ui:prop.sketchSilhouette}} 옵션을 켜면 안쪽 구멍을 제외하고, {{ui:prop.sketchFill}} 설정을 {{ui:prop.sketchFill.outside}} 옵션으로 두면 바깥쪽 테두리 선으로 바뀝니다. 기존 색상 부품들은 그대로 남습니다.

자세히 보기: [채우기 및 실루엣](chapter:sketches#fill-and-silhouette)

### 속이 빈 가져온 모델을 꽉 찬 모델로 바꾸려면 어떻게 하나요?

벽이 있고 안쪽이 빈 채로 내보낸 모델은 바깥 셸과 안쪽 셸, 두 개의 표면으로 이루어져 있습니다. 둘은 한 몸이므로 {{ui:inspector.separateParts}} 기능으로는 나뉘지 않습니다. 상자나 구 같은 단순한 도형을 모델 안에 넣어, 벽 밖으로 튀어나오지 않으면서 빈 안쪽을 모두 덮게 하세요. 둘을 함께 선택하고 {{ui:editor.tool.group}} 버튼을 클릭하면 모델이 꽉 찬 바디가 됩니다.

자세히 보기: [그룹화](chapter:solids-and-holes#grouping)

### 메시를 매끄럽게 하거나 점을 하나씩 옮길 수 있나요?

아니요. layerling은 정밀한 바디를 위한 프로그램이라서 표면을 매끄럽게 하거나 조각하는 도구, 점을 하나씩 끄는 도구가 없습니다. 스캔이나 피규어는 가져오기 전에 MeshLab이나 Blender에서 매끄럽게 다듬으세요. 부품의 한 부분은 여기서도 고칠 수 있습니다. ‘{{ui:editor.tool.deleteFace}}’는 정밀한 면이 있는 바디에서 튀어나온 부분이나 둥근 부분을 없애고, ‘{{ui:faceTool.title}}’은 평평한 면을 밖으로 밀어내거나 안으로 파냅니다. 단차의 양쪽에 작은 상자를 하나씩 놓고 ‘{{ui:editor.tool.hull}}’을 쓰면 단차가 메워집니다. 튀어나온 부분은 ‘{{ui:inspector.hole}}’으로 설정한 도형으로 잘라 냅니다.

자세히 보기: [면 삭제](chapter:edges-and-hollowing#deleting-faces), [면 밀어내기 및 파내기](chapter:select-and-arrange#pushing-a-face-out-or-in)

## 모깎기와 모따기

### 상자나 판의 모서리를 둥글게 만들려면 어떻게 하나요?

새 부품을 만들 때는 {{ui:library.section.basic}} 섹션에서 {{ui:shape.roundedBox}} 도형을 선택하거나, 둥글게 만드는 즉시 둥근 상자로 바뀌는 {{ui:shape.box}} 도형을 선택하세요. 속성의 {{ui:prop.cornerFillet}} 항목이나 모델 위의 조절점이 세로 모서리 4개의 반지름을 정하며, 크기를 바꿔도 둥근 모양이 유지됩니다. {{ui:prop.topBottomFillet}} 속성은 위아래 모서리도 함께 둥글게 만듭니다. 평평한 판을 만들려면 이 값을 0으로 두세요. 이미 있는 바디에 적용하려면 바디를 선택한 뒤 {{ui:editor.tool.fillet}} 도구를 클릭하고 {{ui:edge.verticalEdges}} 버튼을 누른 다음, 크기를 설정하고 {{ui:edge.apply}} 버튼을 클릭하세요.

자세히 보기: [모서리 모따기와 모깎기](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 모깎기가 적용되지 않는 이유는 무엇인가요?

대부분 그 위치에 비해 반지름이 너무 크기 때문입니다. 인접한 면과 부딪히거나 모서리가 반지름보다 더 급격하게 꺾여 있는 경우입니다. 값을 1~2 mm 정도 줄이면 해결되는 경우가 많으며, 예각 모서리에서는 반지름 숫자보다 더 넓은 공간이 필요합니다. 여러 모서리를 한꺼번에 둥글게 만들 수 없다면 한 번에 선택하는 모서리 수를 줄여 보세요. 문제를 일으키는 모서리는 빨간색으로 표시됩니다. {{ui:edge.findLargest}} 버튼을 누르면 적용 가능한 최대 크기를 자동으로 찾아줍니다.

바깥쪽 모서리라면 우회 방법도 있습니다. 상자나 캡슐처럼 윤곽선과 크기가 같은 단순한 도형을 만들어 모따기나 모깎기를 적용한 뒤 부품과 정확히 겹쳐 놓고, 둘 다 선택해 {{ui:editor.tool.intersect}} 도구를 클릭하세요. 두 도형이 겹치는 부분만 남으므로 부품에도 똑같은 모서리가 만들어집니다. 단, 이 방법은 재료를 깎아내는 경우에만 쓸 수 있습니다.

자세히 보기: [모서리 모따기와 모깎기](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### 스케치를 수정했더니 모깎기가 사라졌습니다. 왜 그런가요?

{{ui:inspector.editSketch}} 버튼으로 스케치를 수정하면 바디가 새로 생성되므로 모서리도 새로 만들어집니다. 바디의 모서리 개수가 이전과 같다면 layerling이 기존 모서리와 같은 위치에 있던 모서리에 모깎기와 모따기를 다시 적용합니다. 하지만 꼭짓점이 늘어나거나 줄어들면 해당 작업은 적용되지 않고 몇 개가 빠졌는지 메시지가 표시됩니다. 실행 취소로 되돌릴 수 있습니다.

자세히 보기: [윤곽선으로 바디 만들기](chapter:sketches#making-a-body-from-it)

### 가져온 모델의 일부 모서리를 선택할 수 없는 이유는 무엇인가요?

STL, OBJ, 3MF 파일은 삼각형 정보만 담고 있으며, 모서리 도구는 삼각형 4,000개 이하의 메시에서만 작동합니다. {{ui:editor.tool.makeExact}} 도구를 사용하면 기계 부품을 실제 CAD 바디로 변환하여 원형 구멍의 테두리를 하나의 둥근 모서리로 인식하게 되므로 모깎기를 따라 적용할 수 있습니다. STEP 파일은 처음부터 정밀한 기하학 정보를 그대로 가져옵니다.

자세히 보기: [가져온 메시를 정밀 변환하기](chapter:files-and-saving#making-an-imported-mesh-exact)

### 표면 텍스처가 있거나 메시가 조밀한 바디의 구멍 가장자리를 모따기하거나 둥글게 하려면?

{{ui:inspector.surfaceTexture}}를 적용하면 형상이 {{ui:editor.tool.chamfer}} 및 {{ui:editor.tool.fillet}}의 4,000개 삼각형 한도를 넘는 조밀한 메시로 바뀌며, {{ui:editor.tool.simplify}}로 4,000개 이하로 줄이면 세밀한 홈이나 패턴이 망가집니다. 대신 텍스처를 가장 마지막에 적용하세요. 그룹을 해제하고 {{ui:inspector.surfaceRemove}}([[Alt+X]])로 매끄러운 정밀 형상을 되돌린 뒤 구멍과 먼저 그룹화하여 가장자리에 {{ui:editor.tool.chamfer}} 또는 {{ui:editor.tool.fillet}}를 적용하고, 마지막에 {{ui:inspector.surfaceTexture}}를 다시 입히면 됩니다({{ui:inspector.surfaceInside}}를 끄거나 {{ui:inspector.surfaceFacesPick}}로 외벽만 선택). 가져온 STL 메시라면 구멍으로 설정한 {{ui:shape.cylinder}}를 개구부 윗면에 맞춰 모따기 높이로 놓고, {{ui:inspector.taper}}에서 {{ui:inspector.keepProportions}}를 켠 다음 {{ui:prop.topWidth}}를 {{ui:prop.bottomWidth}}보다 모따기 값의 두 배만큼 크게 해 그룹화하면 메시에 45° 모따기를 바로 깎아낼 수 있습니다.

자세히 보기: [표면 텍스처](chapter:shapes#a-surface-texture) 및 [모서리 모따기와 모깎기](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## 그룹, 구멍 및 크기

### 그룹을 늘리면 구멍이 타원형이 되는 이유는 무엇인가요?

그룹 크기를 조절하면 고무판 위에 그린 것처럼 그룹 안의 모든 요소가 함께 늘어나기 때문입니다. 그룹 설정에서 {{ui:inspector.groupResize}} 항목 아래의 {{ui:inspector.groupResizeKeepParts}} 옵션을 선택하세요. 그러면 그룹 전체에 걸쳐 있는 부품만 늘어나고, 구멍이나 작은 부품은 원래 크기와 가까운 쪽 가장자리까지의 거리를 그대로 유지합니다.

자세히 보기: [그룹 크기 조절: 구멍과 작은 부품 유지하기](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 도브테일을 구멍으로 만들면 왜 더 커지나요?

반대쪽 부품이 미끄러져 들어갈 수 있도록 하기 위해서입니다. {{ui:shape.dovetail}} 도형은 구멍이 되면 각 면이 {{ui:prop.dovetailClearance}} 값만큼 커지며, 처음 값은 0.2 mm입니다. 표시되는 너비와 길이는 솔리드일 때의 값 그대로입니다. {{ui:shape.profileBar}} 도형도 마찬가지입니다. 사다리꼴만 필요하다면 {{ui:prop.dovetailClearance}} 값을 0으로 설정하세요. 그러면 구멍이 솔리드와 정확히 같은 크기가 됩니다. 부품이 그룹 안에 있으면 {{ui:group.edit}} 버튼으로 그룹을 열고 부품을 선택해 변경하세요.

자세히 보기: [도브테일](chapter:threads-and-mechanics#dovetail)

### 부품을 나눌 때 더브테일 방향은 어떻게 바꾸나요?

평면이 아니라 더브테일 설정에서 바꿉니다. {{ui:split.connectors.dovetail}}를 선택한 상태에서 {{ui:split.dovetailAutoTurn}}를 끄고 {{ui:split.dovetailTurn}}을 지정하세요. 0이면 혀가 길이 방향으로, 90이면 가로 방향으로 놓이며, 그 사이 각도는 그만큼 돌립니다. {{ui:split.connectorCount}}로 나란히 놓을 혀의 수를 정합니다. 자동 방향은 절단면을 따르므로 디자인 전체를 돌려도 바뀌지 않습니다.

더 보기: [분할](chapter:solids-and-holes#splitting)

### 그룹을 크게 만들었는데 나사산 크기가 그대로인 이유는 무엇인가요?

판 안에 있거나 주변에 둥근 벽이 없는 나사산은 나사가 계속 맞도록 원래 크기를 유지합니다. 용기나 뚜껑처럼 둥근 몸체의 벽에 있는 나사산은 축에 수직인 두 방향으로 그룹을 똑같이 키울 때 지름이 함께 커집니다. 피치는 그대로 유지됩니다. 두 부분(용기와 뚜껑)의 크기를 똑같이 바꾸면 계속 맞물립니다. 지름을 직접 정하려면 그룹을 열거나 그룹을 해제한 뒤 나사산을 선택해 지름을 입력하세요. 자체 구멍 없이 얇고 둥근 링에 바로 낸 탭 구멍도 링과 함께 커집니다.

자세히 보기: [그룹 크기 조절: 구멍과 작은 부품 유지하기](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### 탭 구멍이 입력한 크기보다 작게 측정되는 이유는 무엇인가요?

화면에서 탭 구멍에 표시되는 너비에는 입구의 모따기가 포함되며, 모따기는 나사산 자체보다 넓습니다. 그곳에 97.5mm를 입력하면 피치가 2mm인 나사산은 약 95.3mm가 되고 피치도 조금 바뀝니다. 대신 속성 패널의 {{ui:prop.diameter}} 항목에 크기를 입력하세요. 구멍과 여기에 맞는 볼트에 모두 입력하고 {{ui:prop.pitch}} 값도 똑같이 맞추세요. 그러면 {{ui:prop.clearance}} 값이 구멍에 더해져 구멍이 넓어지며, 좁아지는 일은 없습니다. 나사산 끝과 끝 사이를 재면 모든 탭 구멍은 지름보다 좁습니다. 구멍의 한쪽 끝이 다른 쪽보다 좁다면 나사산이 테이퍼형입니다. NPT 관 크기를 고른 뒤 치수를 바꾸면 이렇게 남는 경우가 많습니다. 구멍과 볼트 모두 속성에서 {{ui:inspector.threadMakeStraight}} 버튼을 클릭하세요. {{ui:prop.clearance}} 값은 {{ui:thread.bore}}에만 적용됩니다. 구멍으로 쓰는 {{ui:thread.rod}}에는 유격이 없습니다. {{ui:prop.diameter}} 아래 줄에 두 너비가 모두 나오고, {{ui:thread.counterpart}}는 유격을 포함해 맞는 부품을 추가합니다.

자세히 보기: [3D 프린팅용 나사산](chapter:threads-and-mechanics#threads-for-3d-printing)

### 원기둥의 한쪽 면만 당겼는데도 계속 원형을 유지하는 이유는 무엇인가요?

원기둥은 지름 값을 하나만 가지므로 {{ui:inspector.keepProportions}} 옵션이 켜져 있든 꺼져 있든 어느 핸들을 당겨도 양쪽 크기가 함께 변합니다. 타원형으로 만들려면 원기둥을 선택하고 속성에서 {{ui:inspector.makeEllipse}} 버튼을 클릭하세요. 같은 형태의 {{ui:shape.ellipse}} 도형으로 바뀌어 가로와 세로 길이를 따로 설정할 수 있습니다. 모따기, 모깎기, 벽 두께가 적용된 원기둥, 감싸거나 조각으로 잘라냈거나 그룹화된 원기둥, 또는 이미 메시로 바뀐 원기둥은 이 방식으로 바꿀 수 없으므로 처음부터 {{ui:shape.ellipse}} 도형을 사용하세요.

자세히 보기: [도형 설정](chapter:shapes#the-shape-s-settings)

### 마우스 휠을 돌리면 부품 크기가 바뀝니다. 어떻게 막을 수 있나요?

숫자 입력란을 클릭한 뒤에는 포인터가 입력란 위에 있는 동안 마우스 휠로 숫자가 바뀌며, [[Ctrl]]을 누르면 작은 단위로 바뀝니다. 입력한 뒤 빈 곳을 클릭하면 입력란이 더 이상 반응하지 않습니다. 크기를 계속 보호하려면 부품을 선택하고 설정 상단의 방패({{ui:contextMenu.lockShape}})를 클릭하거나 [[Ctrl]]+[[Shift]]+[[L]]을 누르세요. 부품은 여전히 이동, 회전, 그룹화할 수 있지만 크기는 그대로 유지됩니다. 같은 클릭이나 단축키로 잠금을 해제합니다. 편집기에서는 [[Ctrl]](Mac에서는 [[Cmd]])을 누른 채 마우스 휠을 돌려도 브라우저 페이지 자체가 확대되거나 축소되지 않습니다. 페이지를 확대하거나 축소하려면 [[Ctrl]]+[[+]], [[Ctrl]]+[[−]], [[Ctrl]]+[[0]]을 사용하세요.

자세히 보기: [선택하기](chapter:select-and-arrange#selecting)

### 그룹화가 실패하거나 결과물에 빈틈이 생기는 이유는 무엇인가요?

부품 중 하나가 닫혀 있지 않거나(이 경우 메시지에 부품 이름이 표시됩니다), 두 부품이 실제로 맞닿지 않고 아주 미세하게 떨어져 있기 때문입니다. 그룹을 해제한 뒤 부품을 정확히 정렬하거나 크기·위치를 조금 조정하고 다시 그룹화하세요. 가져온 메시의 자르기 허용 한도를 넘는 매우 조밀한 메시는 아예 합쳐지지 않습니다.

자세히 보기: [그룹화](chapter:solids-and-holes#grouping)

### 그룹화했더니 부품 하나가 사라졌습니다. 왜 그런가요?

그룹 안에서는 구멍이 자신과 맞닿은 모든 솔리드를 잘라냅니다. 예를 들어 구멍 안에 들어갈 부싱 같은 부품도 한꺼번에 그룹화하면 함께 잘려 나갑니다. [[Ctrl]]+[[Shift]]+[[G]]로 그룹을 다시 해제한 뒤, 먼저 바디와 구멍만 그룹화하고, 그 그룹과 안쪽 부품을 함께 선택해 다시 그룹화하세요. 그러면 첫 번째 그룹의 구멍은 그 그룹 안에 있는 부품만 잘라냅니다.

자세히 보기: [그룹화](chapter:solids-and-holes#grouping)

### 그룹을 해제할 수 없는 이유는 무엇인가요?

그룹이나 묶음이 잠겨 있거나 모양이 잠겨 있습니다(설정 상단의 자물쇠 또는 방패가 켜져 있고 핸들 옆에 자물쇠가 표시됩니다). [[Ctrl]]+[[L]](모양 잠금은 [[Ctrl]]+[[Shift]]+[[L]])로 잠금을 해제하거나 설정 또는 개체 목록의 자물쇠·방패를 클릭하면 {{ui:editor.tool.ungroup}}([[Ctrl]]+[[Shift]]+[[G]])와 {{ui:inspector.separateParts}}가 다시 작동합니다.

그룹의 분할, 크기 조절 또는 편집이 내부 부품 이름을 알리는 메시지와 함께 거부된다면 해당 부품의 모양이 잠겨 있는 것입니다(개체 목록에서 그룹을 펼치면 방패가 표시됩니다). 그룹을 선택하고 [[Ctrl]]+[[Shift]]+[[L]]을 누르거나 방패를 클릭하면 그룹과 안의 모든 모양 잠금이 한 번에 해제됩니다.

자세히 보기: [그룹화](chapter:solids-and-holes#grouping)

### 그룹 안의 부품 하나만 수정하려면 어떻게 하나요?

그룹을 선택하고 [[E]]를 누르거나 더블클릭하세요. 그러면 내부 부품들이 펼쳐져 개별적으로 수정할 수 있으며, 편집을 마치면 그룹이 다시 생성됩니다. 그룹 전체에 적용했던 모깎기와 모따기는 그룹이 다시 만들어질 때 사라집니다.

자세히 보기: [그룹 편집하기](chapter:solids-and-holes#editing-a-group)

### 복사본을 연결해서 하나를 바꾸면 모두 바뀌게 할 수 있나요?

아니요, 일부러 그렇게 했습니다. layerling에서는 바디를 직접 다룹니다. 보이는 것이 곧 가진 것이고, 한 부품을 바꿔도 다른 부품이 몰래 바뀌는 일은 없습니다. layerling은 파라메트릭 CAD 프로그램이 아니며 그렇게 될 생각도 없습니다. 부품 사이의 연결은 거의 모든 도구에서 문제를 일으키고(그룹 안의 구멍, 대칭, 복사본 하나만 모서리 둥글리기, 내보내기), 특히 초보자에게 layerling을 더 어렵게 만들며, 만들고 유지하는 데 아주 많은 작업이 듭니다. 여러 복사본을 한 번에 바꾸려면 모두 선택하세요. 설정에 입력한 크기가 각각에 적용되고, 각 복사본은 제자리에 그대로 있습니다.

자세히 보기: [여러 부품 한 번에 변경하기](chapter:select-and-arrange#changing-several-parts-at-once)

### 핸들로 부품 크기를 바꾸면 보호 영역이 작동하지 않는 이유는 무엇인가요?

보호 영역은 그 주위에서 부품을 확대·축소하거나 변형하는 명령에서만 작동합니다. {{ui:scalePercent.title}}(부품을 오른쪽 클릭), 늘리기, 그리고 테이퍼, 비틀기, 기울이기를 위한 {{ui:inspector.deformKeepingZones}}입니다. 핸들을 끌거나 크기를 입력하면 layerling은 평소처럼 부품 전체를 확대·축소하고, 영역은 아무 영향도 주지 않습니다. 또한 영역이 부품과 겹치는지, 영역의 속성에서 {{ui:inspector.keepShapeZone}}이(가) 체크되어 있는지 확인하세요.

자세히 보기: [백분율로 크기 조절하기](chapter:select-and-arrange#scaling-by-percent)

### 이전 상태에서 부품 하나만 되돌려 가져오려면 어떻게 하나요?

작업 내역 보기를 열고 슬라이더를 해당 부품이 있던 상태로 옮긴 뒤, 부품을 클릭하고 {{ui:historyView.bringBack}} 항목을 선택하세요. 그러면 당시의 형태와 위치 그대로 현재 디자인에 복사본이 들어오며, 이름에는 해당 시점의 시간이 붙습니다.

자세히 보기: [이전 상태 보기: 작업 내역 보기](chapter:select-and-arrange#looking-back-the-history-view)

### 더 이상 필요 없는 구멍을 메우려면 어떻게 하나요?

구멍이 아직 그룹의 일부라면 {{ui:editor.tool.ungroup}}로 그룹을 풀고 구멍을 만드는 바디를 삭제한 뒤 나머지를 다시 그룹화하세요. 바디 자체에 속한 구멍이라면 바디를 선택하고 {{ui:editor.tool.deleteFace}} 도구를 클릭한 다음, [[Shift]]를 누른 채 구멍 안쪽을 클릭해 벽면 전체를 선택하고 [[Delete]] 키를 누릅니다. 그러면 주변 면들이 빈틈을 메웁니다. 각진 구멍은 벽면을 하나씩 모두 클릭하고, 바닥이 있는 구멍은 바닥도 클릭하세요. 가져온 STL, OBJ 또는 3MF 파일은 먼저 {{ui:editor.tool.makeExact}} 도구를 실행해야 합니다. 빈틈을 닫을 수 없다고 layerling이 알리면 직접 만든 솔리드를 구멍에 넣고 둘을 그룹화하세요.

자세히 보기: [면 삭제](chapter:edges-and-hollowing#deleting-faces)

### 삼각형의 한가운데에 구멍을 뚫으려면 어떻게 하나요?

{{ui:editor.tool.align}} 도구는 3각형 {{ui:shape.polygon}}을 이미 자연스러운 기하학적 중심(축이나 나사가 들어가야 할, 세 꼭짓점에서 같은 거리에 있는 점)에 맞춰 줍니다. {{ui:editor.tool.align}} 도구로 구멍을 좌우·앞뒤 중앙에 맞추면 별도로 이동할 필요 없이 정확히 한가운데에 놓입니다. {{ui:shape.polygon}}의 세 변은 {{ui:prop.length}} 값이 {{ui:prop.width}} 값에 0.866을 곱한 값일 때 같아지며, 너비가 30 mm라면 길이는 25.98 mm입니다.

자세히 보기: [도형 추가하기](chapter:shapes#adding-a-shape)

### 스케치 선이 가늘고 점선으로 그려지고 바디가 생기지 않는 이유는 무엇인가요?

{{ui:sketch.group.draw}} 그룹의 {{ui:sketch.construction}}이(가) 켜져 있습니다. 그러면 새 선은 보조선이 되어 가는 점선으로 그려지며 바디에 포함되지 않습니다. 버튼이나 [[6]] 키(선을 그리는 중이 아닐 때)로 끄세요. 이미 그린 선은 클릭한 뒤 {{ui:sketch.makeSolid}}을(를) 선택하면 일반 선이 됩니다. 여러 선은 먼저 {{ui:sketch.select}}(으)로 테두리를 끌어 감싸세요. 그런 다음 윤곽선을 닫고 {{ui:sketch.finishSketch}}을(를) 클릭합니다.

자세히 보기: [보조선](chapter:sketches#construction-lines)

### 스케치로 만든 바디의 높이는 얼마이며, 어떻게 바꾸나요?

{{ui:sketch.finishSketch}}를 클릭하기 전에 스케치 상단 바에서 직접 {{ui:sketch.extrudeHeight}}를 설정할 수 있습니다(기본값 10 mm). 완료 후에도 다른 도형과 마찬가지로 바디를 선택해 속성에서 {{ui:prop.height}}를 바꿀 수 있습니다.

자세히 보기: [윤곽선으로 바디 만들기](chapter:sketches#making-a-body-from-it)

### LightBurn의 오프셋처럼 이름 주위에 테두리를 넣으려면 어떻게 하나요?

텍스트를 선택하고 설정 상단의 {{ui:nameTag.makeLayers}} 버튼을 클릭하세요. 글자는 위에 남고 그 아래에 고유한 색상을 가진 더 넓은 레이어들이 깔립니다. 각 레이어가 글자 밖으로 얼마나 뻗어나갈지 설정하고, **–** 버튼으로 레이어를 빼거나, {{ui:nameTag.noHoles}} 옵션을 체크해 구멍 없는 받침판을 만들고, 필요하면 {{ui:nameTag.keyring}} 옵션도 추가하세요. 다른 바디의 경우에는 {{ui:editor.tool.offset}} 도구에서 {{ui:offset.sideways}} 옵션을 체크하면 높이는 유지한 채 윤곽선만 키울 수 있습니다.

자세히 보기: [레이어와 네임택](chapter:text#layers-and-name-tags)

### 부품 사이의 간격을 똑같이 맞추려면 어떻게 하나요?

세 개 이상의 부품을 선택하고 [[L]]({{ui:editor.tool.align}})을 누른 뒤, 한 줄의 가운데 점 옆에 있는 양쪽에 막대가 달린 넓은 점을 클릭하세요. 그러면 부품들의 크기가 서로 달라도 인접한 모서리 사이의 간격이 모두 같아지며, 맨 처음과 맨 마지막 부품은 원래 자리에 남습니다. 이 부품들이 놓인 평평한 상자도 함께 선택되어 있고 그 방향의 길이가 모든 부품보다 길다면, 상자 가장자리까지의 간격 역시 같아집니다. 직접 입력한 간격으로 하나의 부품을 반복 배치하려면 {{ui:editor.tool.array}} 도구를 사용하세요.

자세히 보기: [균등 간격 배치](chapter:select-and-arrange#equal-gaps)

### 속을 비운 바디의 바닥만 벽보다 두껍게 만들려면 어떻게 하나요?

{{ui:editor.tool.hollow}} 창에서 {{ui:shell.floorOwn}} 옵션을 켜고 {{ui:shell.floorThickness}} 값을 정하세요(예: 2 mm 벽 아래에 4 mm). 바디의 속이 이미 비어 있다면 바디를 선택하고, {{ui:editor.section.mirrorPattern}} 그룹에서 {{ui:faceTool.title}} 도구를 여세요. 바닥의 안쪽 면을 클릭하고 방향을 {{ui:faceTool.direction.out}} 옵션으로 선택한 뒤, {{ui:faceTool.inset}} 값은 0으로 두고 {{ui:faceTool.depth}} 값에 추가할 두께(예: 2 mm 벽 아래에 4 mm 바닥을 만들려면 2 mm)를 입력합니다. 그런 다음 {{ui:faceTool.apply}} 버튼을 클릭하세요. 바깥쪽 크기는 그대로 유지됩니다.

자세히 보기: [면 밀어내기 및 파내기](chapter:select-and-arrange#pushing-a-face-out-or-in)

### 서랍에 넣을 칸막이 인서트는 어떻게 만드나요?

서랍 안쪽보다 약간 작은 상자를 추가하고 {{ui:editor.tool.hollow}}를 클릭한 뒤 {{ui:shell.side.top}}만 열어 둡니다. {{ui:shell.extras}}를 펼치고 {{ui:shell.dividers}}를 켭니다. {{ui:shell.dividersGrid}}에서는 가로와 세로 개수를 정하고, {{ui:shell.dividersManual}}에서는 벽을 하나씩 직접 배치하므로 칸 크기를 다르게 할 수 있습니다. 그런 다음 {{ui:shell.apply}}를 클릭합니다. 나중에 칸막이를 바꾸려면 그 상자에서 {{ui:editor.tool.hollow}}를 다시 여세요.

바깥 상자에서 시작한다면 {{ui:shell.insert}}를 선택하세요. 칸막이가 안에 들어가는 별도의 트레이가 됩니다. 한쪽이 열린 서랍에는 칸막이 없는 분리형 트레이만 만들 수 있으므로, 칸이 나뉜 서랍은 인서트를 별도의 부품으로 출력해 넣으세요.

자세히 보기: [바디 속 비우기](chapter:edges-and-hollowing#hollowing-bodies)

### 원형 패턴의 사본이 왜 이렇게 멀리 떨어지나요?

원형 패턴은 사본을 중심 둘레로 돌리며, 부품에서 그 중심까지의 거리가 반지름입니다. 회전 중심점을 설정하지 않으면 중심은 플레이트의 한가운데입니다. 그래서 한가운데에서 떨어진 부품은 큰 원이 됩니다. 작은 고리를 만들려면 패턴의 {{ui:array.centerX}}와 {{ui:array.centerY}}를 부품 옆의 한 점으로 맞추거나(그 점에서 부품까지의 거리가 고리의 반지름이 됩니다), 패턴을 열기 전에 {{ui:editor.tool.rotationPivot}} 도구로 그 점 가까이에 있는 면을 클릭하세요.

자세히: [패턴: 행과 원형](chapter:select-and-arrange#patterns-row-and-circle)

### 부품을 세 조각 이상으로 분할하려면 어떻게 하나요?

부품을 선택하고 {{ui:split.title}}을 연 다음, {{ui:split.modeSplit}}을 유지한 채 {{ui:split.pieces}}를 2에서 10 사이의 숫자로 설정하세요. 모든 절단이 일정한 간격으로 한 번에 이루어지며, 각 절단에 설정한 연결부가 적용됩니다. 부품이 프린터보다 크다면 대신 {{ui:split.modeFit}}를 선택하세요. X, Y, Z 축을 한꺼번에 잘라 플레이트에 들어가는 최소한의 조각 수로 나눕니다.

세 조각 이상일 때는 각 절단 위치를 직접 지정할 수 없습니다. 원하는 위치에서 자르려면 {{ui:split.pieces}}를 2로 두고 분할한 뒤, 다시 자를 조각을 선택해 다음 위치에서 분할하세요.

자세히 보기: [분할](chapter:solids-and-holes#splitting)

### 지붕은 두고 집의 벽만 자르는 것처럼 모델의 일부만 분할하려면 어떻게 하나요?

{{ui:split.title}} 도구는 선택한 것만 자르며, 평면은 항상 선택한 것을 끝까지 통과합니다. 지붕이 별도의 개체라면 벽만 선택해 분할하세요. 지붕은 그대로 남습니다. 둘이 한 그룹에 있다면 먼저 {{ui:editor.tool.ungroup}} 버튼을 클릭하세요.

집이 하나의 바디라면 먼저 지붕을 떼어 냅니다. {{ui:split.orientation}} 항목을 **Z**로 설정하고 평면을 지붕 바로 아래로 옮겨 분할하세요. 그런 다음 아래쪽 부분만 선택해 원하는 위치에서 분할하세요. 첫 번째 절단을 가로지르는 두 번째 절단을 하려면 양쪽 절반을 모두 선택하세요.

피규어의 손가락처럼 한 곳만 자르려면 {{ui:shape.box}}을(를) 절단 도구로 사용합니다. 추가한 뒤 {{ui:inspector.hole}}(으)로 설정하고, 자를 위치 바깥쪽 전부만 덮도록 놓고 회전합니다. 그 면이 절단면이 됩니다. 모델과 {{ui:shape.box}}을(를) 선택하고 {{ui:editor.tool.group}}을(를) 클릭합니다. 잘라낸 조각을 별도 부품으로 남기려면 {{ui:shape.box}}을(를) {{ui:inspector.solid}}(으)로 둔 채 둘을 선택하고 {{ui:editor.tool.cutOut}}을(를) 클릭해 모델을 {{ui:cutOut.host}}(으)로 정한 다음 {{ui:cutOut.keepBoth}}을(를) 켜고 {{ui:cutOut.clearance}}을(를) 0으로 설정합니다.

자세히 보기: [분할](chapter:solids-and-holes#splitting)

### 분할 시 어느 쪽 절반에 핀을 둘지 어떻게 선택하나요?

{{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}}, {{ui:split.connectors.snaps}}에서는 핀, 턱, 혀 또는 날개가 항상 절단 평면 화살표 뒤쪽 절반(마이너스 쪽)에 생기고 구멍, 홈, 장부 홈 또는 슬롯은 화살표가 가리키는 절반(플러스 쪽)에 파입니다. {{ui:split.title}} 창에서 {{ui:split.swapSides}}를 클릭하면 절단 위치를 옮기지 않고 평면만 제자리에서 180° 뒤집혀 두 절반의 역할이 바뀝니다. 도브테일은 마이너스 쪽 절반에 플러스 쪽보다 홈을 더 많이 낼 수 있는 절단에서는 스스로 역할을 바꿉니다. 절단면 한쪽만 두껍게 만든 부품이 그런 경우이며, 이렇게 해서 모든 절단이 텅을 유지합니다.

자세히 보기: [분할](chapter:solids-and-holes#splitting)

### 깔때기나 속이 빈 원뿔은 어떻게 만드나요?

셰이프 라이브러리({{ui:library.section.vessels}})에서 {{ui:shape.loft}}를 고르세요. 두 윤곽을 모두 {{ui:loft.round}}로 설정하고, 아래와 위에 각각 너비와 길이(두 지름)를 주고, 높이와 {{ui:prop.loftWall}}(예: 3 mm)를 설정하면 양 끝이 열린 관이 됩니다. {{ui:prop.loftTopWall}}은 위쪽에 따로 벽 두께를 주고, 위쪽의 이동과 기울기는 주둥이처럼 옆으로 기울이며, {{ui:prop.loftSegments}}는 얼마나 둥글게 만들지 정합니다.

자세히 보기: [로프트](chapter:threads-and-mechanics#loft)

### 아무 바디에나 보로노이 패턴을 넣으려면 어떻게 하나요?

바디를 선택하고 {{ui:editor.tool.hollow}} 도구를 클릭한 다음 방향은 {{ui:shell.direction.inward}} 그대로 두고 {{ui:shell.openWall}} 옵션을 켜세요. 보로노이 셀이 벽을 완전히 뚫고 잘립니다. 패턴이 얼마나 촘촘한지는 {{ui:shell.openWallCell}} 및 {{ui:shell.openWallWeb}} 값으로 정합니다. 작거나 납작한 바디처럼 셀을 자를 수 없을 때는 셀을 더 작게 하세요. {{ui:shape.vase}} 도형과 열리는 {{ui:shape.egg}} 도형은 자체 설정에 같은 스위치가 있습니다.

패턴이 표면에만 있어야 한다면 {{ui:inspector.surfaceTexture}} 도구에서 {{ui:surfaceTexture.cells}} 패턴을 사용하세요. 셀이 있는 평평한 판에는 {{ui:shape.patties}} 도형의 {{ui:patties.pattern.cells}} 패턴을 사용하세요. {{ui:prop.pattiesMode}} 설정을 {{ui:patties.mode.pieces}}, 도형을 {{ui:inspector.hole}} 상태로 바꾸고 다른 바디와 그룹으로 묶으면 그 바디에 셀이 잘립니다.

자세히 보기: [바디 속 비우기](chapter:edges-and-hollowing#hollowing-bodies)

### 열리는 달걀에 보로노이 패턴을 넣으려면 어떻게 하나요?

{{ui:shape.egg}}을 배치하고 {{ui:prop.eggParts}}에서 경첩, 나사, 끼우기, 클릭, 또는 깨진 반쪽을 선택한 다음 달걀 설정에서 바로 {{ui:shell.openWall}}을 켜세요. 반쪽은 이미 속이 비어 있으므로 {{ui:editor.tool.hollow}}는 필요하지 않습니다. 접합부 링, 결합부, 경첩 마디, 탭, 평평한 바닥, 끈 구멍은 그대로 유지되며 {{ui:shell.openWallSupportFree}}가 기본으로 켜져 서포트 없이 출력됩니다.

자세히 보기: [달걀](chapter:shapes#egg)

### 원기둥에 감싼 뒤에 텍스트를 바꾸려면 어떻게 하나요?

감싸면 텍스트가 메시로 구워져 텍스트 설정이 사라지고 더 이상 편집할 수 없습니다. {{ui:editor.tool.undo}}([[Ctrl]]+[[Z]])로 감싸기를 취소하고, 평평한 텍스트를 바꾼 다음 같은 지름으로 다시 감싸세요. 더 앞으로 돌아가려면 기록 보기를 쓰세요. 안전하게 하려면 감싸기 전에 평평한 텍스트를 복제해 복사본을 숨겨 두면 언제든 돌아갈 수 있습니다.

자세히 보기: [원기둥에 감싸기](chapter:shapes#wrapping-around-a-cylinder)

### 부품을 더 이상 찾을 수 없습니다. 어디에 있나요?

아마 플레이트에서 멀리 떨어진 곳에 있을 것입니다. 개체 목록({{ui:editor.tool.showOutliner}} 또는 [[Ctrl]]+[[Shift]]+[[O]])을 열고 부품을 클릭한 다음 [[F]]를 누르세요. 아무리 멀리 있어도 화면이 그 부품으로 이동합니다. 플레이트로 다시 가져오려면 설정의 {{ui:inspector.position}}에서 {{ui:prop.positionX}}와 {{ui:prop.positionY}}에 0을 입력하세요. 이름 옆의 눈 아이콘에 줄이 그어져 있으면 숨겨져 있을 뿐이며, 눈을 클릭하면 다시 나타납니다.

자세히 보기: [개체 목록](chapter:select-and-arrange#the-object-list)

### 치수 입력란에 단위나 퍼센트를 입력하려면 어떻게 하나요?

모든 길이 입력란은 숫자 뒤에 단위(`mm`, `cm`, `m`, `in` 또는 `"`, `ft` 또는 `'`, `stud`)를 입력하면 해당 입력란의 단위로 자동 변환합니다. 인치 분수(`1 5/8 in`), 여러 단위(`1 ft 2 in`), 덧셈(`1 in + 3 mm`)도 지원합니다. 너비, 길이, 높이, 지름에서는 퍼센트가 현재 값에 적용됩니다. `50%`는 절반, `110%`는 10% 증가이며 `(40+10)%`도 됩니다. `10+10%`처럼 덧셈에 퍼센트 기호가 들어간 식은 10.1인지 11인지 모호하므로 무시됩니다. 대신 `110%` 또는 `10*1.1`을 입력하세요.

자세히 보기: [도형](chapter:shapes#the-shape-s-settings)

### 글자나 부품을 다른 부품 위에 올려놓으려면 어떻게 하나요?

선택하고 [[C]] 키를 누르거나, 마우스 오른쪽 버튼으로 클릭하고 {{ui:contextMenu.carry}} 항목을 고르세요. 그러면 Tinkercad의 Cruise처럼 마우스 포인터를 따라다니며 그 아래의 면에 놓입니다. 상자의 바닥이나 경사진 면도 됩니다. 클릭하면 내려놓아지고 [[Esc]] 키를 누르면 원래 자리에 남습니다. {{ui:editor.tool.layFlat}} 도구는 다른 기능입니다. 클릭한 면이 작업 평면에 닿도록 부품을 돌립니다.

자세히 보기: [면을 바닥에 놓기](chapter:select-and-arrange#laying-flat-on-a-face)

### 글자를 다른 부품에 면이 맞게 끼워 넣으려면 어떻게 하나요?

글자를 끼워 넣고 싶은 깊이만큼 부품 안으로 들어가게, 그리고 윗면이 표면과 같은 높이가 되게 놓습니다. 글자와 부품을 선택하고 {{ui:editor.tool.cutOut}}을(를) 클릭한 뒤, {{ui:cutOut.clearance}}은(는) 0으로 두고 {{ui:cutOut.apply}}을(를) 클릭합니다. 부품에 글자 모양의 포켓이 생기고, 글자는 표면과 같은 높이로 그 안에 남습니다. 글자는 별도의 바디이므로 다른 색을 주거나 다른 필라멘트로 출력할 수 있습니다. 로고나 다른 솔리드도 같은 방법으로 됩니다.

자세히 보기: [다른 바디에서 도려내기](chapter:solids-and-holes#cutting-one-body-out-of-another)

### 모든 도형과 설정의 목록이 있나요?

네. [도형 카탈로그(PDF)](https://layerling.com/downloads/layerling-shapes-ko.pdf)에는 라이브러리의 모든 도형이 모든 설정과 함께 실려 있습니다. 시작값, 범위, 기능을 확인할 수 있으며 릴리스할 때마다 새로 만듭니다.

자세히 보기: [모든 도형 한눈에 보기](chapter:shapes#all-shapes-at-a-glance)

### 부품에 로고를 지정한 깊이만큼 파내려면 어떻게 하나요?

스케치나 가져온 SVG 같은 로고를 파낼 면 앞(예: 뚜껑 위)에 놓습니다. 두 도형이 서로 닿아 있을 필요는 없습니다. 먼저 로고를 선택하고 다음으로 부품을 선택한 뒤 {{ui:editor.tool.punch}} 도구를 클릭합니다. {{ui:punch.depthLimit}}을(를) 선택하고 {{ui:punch.depth}}를 예를 들어 1 mm로 설정한 다음 {{ui:punch.apply}} 버튼을 클릭하면 부품에 로고 모양의 바닥이 평평한 홈이 생깁니다. 로고는 제자리에 남으므로 더 이상 필요하지 않으면 삭제하거나 숨기세요. 다른 색의 조각이 홈 안에 들어가야 한다면 잘 맞도록 {{ui:punch.clearance}} 값을 설정하세요.

자세히 보기: [바디를 관통하여 윤곽 펀치하기](chapter:solids-and-holes#punching-an-outline-through-a-body)

### 단면들로 선체나 항공기 동체를 만들려면 어떻게 하나요?

각 단면(늑골)을 별도의 스케치로 그리거나 윤곽선이 하나씩 있는 SVG로 가져옵니다. 선체를 따라 놓이는 각 높이에 평평하게 쌓아 두고, 최대 12개까지 모두 선택한 뒤 {{ui:editor.tool.loftSketches}} 도구를 클릭합니다. 설정의 {{ui:inspector.loftSmooth}} 옵션을 사용하면 벽면이 모든 단면을 하나의 곡선으로 부드럽게 지나갑니다. 완성된 바디를 돌려 선체를 눕히세요. 나중에 단면을 바꾸고 싶다면 {{ui:group.edit}} 기능으로 바디를 엽니다.

자세히 보기: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersection)

### 그림을 직소 퍼즐로 만들려면 어떻게 하나요?

그림을 참조 이미지로 납작한 판 위에 놓고 그 카드에서 {{ui:referenceImage.paint}} 버튼을 클릭하세요. 그런 다음 판을 선택하고 {{ui:editor.tool.jigsaw}} 버튼을 클릭하세요. 색은 조각에 그대로 남습니다. 여러 색으로 출력하려면 3MF로 내보내세요.

자세히 보기: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#jigsaw-puzzle)

### 도형 라이브러리를 인쇄할 수 있나요?

네. [모든 도형 한눈에 보기](chapter:shapes#all-shapes-at-a-glance) 섹션에 라이브러리의 모든 도형이 섹션별로 그림과 이름과 함께 정리되어 있습니다. 위의 버튼을 누르면 이 목록만 따로 인쇄하거나 PDF로 저장할 수 있으며, 각 도형 아래에는 메모를 적을 수 있는 줄이 표시됩니다.

자세히 보기: [모든 도형 한눈에 보기](chapter:shapes#all-shapes-at-a-glance)

### 나사로 결합되는 두 부품이 조였을 때 일직선으로 맞게 하려면 어떻게 하나요?

두 부품을 단단히 조였을 때 놓여야 할 위치 그대로 작업 평면에 배치해 표시를 일직선으로 맞추고 끝면을 맞댑니다. 두 부품을 선택해 속성 패널, 컨텍스트 메뉴 또는 명령 검색에서 {{ui:inspector.matchThreads}}를 실행하면 layerling이 한쪽 나사의 {{ui:prop.threadStartAngle}}을 조정해 유격이 빠진 상태에서 하중을 받는 측면이 정확히 맞닿게 합니다. 짧은 테스트 출력 후 출력면이나 코끼리발 때문에 멈추는 지점이 약간 어긋나면 남은 각도만큼 {{ui:prop.threadStartAngle}}을 미세 조정하세요.

자세히 보기: [3D 프린팅용 나사산](chapter:threads-and-mechanics#threads-for-3d-printing)

## 출력 및 내보내기

### STL, 3MF, OBJ, STEP 중 무엇을 써야 하나요?

3D 프린터용으로는 3MF 또는 STL을 사용하세요. 3MF는 각 바디를 이름과 색상이 포함된 개별 부품으로 유지하며, STL은 단일 색상의 하나의 메시로 저장됩니다. OBJ 역시 색상 정보를 포함합니다. STEP은 다른 CAD 프로그램용으로, 모깎기와 모따기를 포함한 정밀한 기하학 형상을 그대로 보존합니다.

자세히 보기: [내보내기](chapter:files-and-saving#exporting)

### STL이 10배 크거나 작게 나오는 이유는 무엇인가요?

STL 파일에는 단위가 없고 숫자만 있습니다. layerling은 밀리미터로 기록합니다. 이를 센티미터로 읽는 프로그램에서는 모델이 10배 크게 보입니다. 그 프로그램에서 가져올 때 밀리미터를 선택하거나, 단위가 기록되는 3MF로 내보내세요. 3MF도 크다면 layerling의 단위를 확인하세요. {{ui:workspace.title}}에서 {{ui:scale.centimeters}}이면 10은 100 mm입니다. 프로그램이 숫자를 인치로 읽으면 모델이 25.4배 크게 보입니다. 높이 3.5인치(88.9 mm)인 부품이 약 90인치로 들어옵니다. 그곳에서도 밀리미터를 선택하세요.

자세히 보기: [내보내기](chapter:files-and-saving#exporting)

### 3MF를 슬라이서에서 열면 한 플레이트에 모두 올라갑니다. 부품마다 플레이트를 따로 만들려면?

layerling의 3MF에는 자체 플레이트가 들어 있지 않습니다. Bambu Studio와 OrcaSlicer는 3MF의 플레이트를 프로젝트 설정과 함께만 읽는데, 그 설정이 내 프린터·필라멘트·프로세스 프로필을 바꿔 버리므로 내보내기에서는 뺍니다. 파일을 연 뒤 슬라이서에서 **Arrange**(A)를 누르세요. 베드 대부분을 차지하는 부품은 플레이트마다 하나씩 놓입니다. 또는 내보내기의 {{ui:export.plates}}에서 {{ui:export.platesEach}}을(를) 고르면 플레이트마다 3MF 하나씩 든 ZIP을 받으며, {{ui:export.saveToShared}}을(를) 사용하면 서버 폴더에 개별 파일로 저장됩니다.

자세히 보기: [내보내기](chapter:files-and-saving#exporting)

### 프린터 베드보다 큰 것을 디자인할 수 있나요?

네. {{ui:workspace.title}}의 {{ui:workspace.workplane}}에 있는 {{ui:workspace.size}} 목록에서는 2000 × 2000 mm까지 고를 수 있고, {{ui:workspace.width}} 및 {{ui:workspace.length}} 칸에는 각각 5000 mm까지 입력할 수 있습니다. 출력하려면 먼저 시작 페이지의 디자인 메뉴에서 {{ui:dashboard.openCopy}} 항목으로 사본을 만드세요. 다음 단계에서 부품들이 서로 떨어지기 때문입니다. 사본에서는 같은 곳의 {{ui:workspace.printer}} 목록에서 사용하는 프린터를 선택하세요. 그러면 모든 빌드 플레이트가 그 베드와 같은 크기가 됩니다. 너무 큰 부품은 선택한 다음 {{ui:editor.tool.split}} 도구의 {{ui:split.modeFit}} 모드로 나누세요. 그런 다음 아무것도 선택하지 않은 상태에서 {{ui:editor.tool.buildPlates}} 버튼을 클릭하고 막대에서 {{ui:plates.arrange}} 버튼을 클릭하세요. 플레이트에 들어가지 않는 것은 제자리에 남고, 공중에 떠 있는 부품은 선택한 뒤 [[D]] 키를 누르면 내려놓습니다.

자세히 보기: [빌드 플레이트](chapter:view-and-workplane#build-plates)

### 색상을 슬라이서로 어떻게 가져가나요?

3MF로 내보내세요. 모든 바디는 자신의 색상을 유지하며, 여러 색상으로 칠한 바디는 면에 칠한 색상 정보를 함께 담고 있습니다. Bambu Studio와 OrcaSlicer는 파일을 열 때 각 색상을 어떤 필라멘트에 연결할지 묻습니다. 각 바디는 해당 색상의 필라멘트로 배정되며 슬라이서에서 변경할 수 있습니다. 여러 색상으로 칠한 바디도 각 면이 해당 필라멘트로 칠해진 상태로 열리므로 OrcaSlicer와 이를 기반으로 한 슬라이서에서 색상을 그대로 인식합니다. 내보내기 창의 {{ui:export.colors.title}} 항목에는 슬라이서가 필라멘트 1, 2, 3 … 순서로 배정할 색상 목록이 번호와 함께 표시됩니다. 출력 시 색상이 바뀌어 나왔다면 각 번호에 어떤 필라멘트가 연결되었는지 확인하세요. 거의 비슷해 보이는 두 색상도 각각 다른 필라멘트가 되므로 {{ui:export.colors.merge}} 기능으로 하나로 합칠 수 있습니다.
그 외 다른 두 색상은 {{ui:export.colors.combine}} 항목에서 합칠 수 있습니다. 사라질 색상과 대신 적용될 색상을 선택하세요. 거의 다 덮어 칠했는데 마지막으로 남은 작은 점들 때문에 별도 필라멘트로 잡히는 색상도 이 방법으로 정리할 수 있습니다.
이미 열려 있는 Bambu Studio 프로젝트로 3MF를 가져오나요? 그러면 Bambu Studio는 프로젝트의 필라멘트를 그대로 두고 칠해진 면을 파일의 번호로 칠합니다. 파일에서 필라멘트 2인 분홍색은 프로젝트의 필라멘트 2로 들어옵니다. 그러니 내보내기 창에서 각 색에 프린터에서 그 색이 들어 있는 필라멘트 번호를 고르세요. 디자인이 이 번호를 기억합니다. 어떤 색도 쓰지 않는 번호는 파일에서 사용하지 않는 필라멘트가 되고, {{ui:export.colors.renumber}}로 색을 원래 순서로 되돌립니다.

Creality Print처럼 분리된 바디의 색상을 가져오지 못하는 슬라이서를 쓴다면, 모든 부품을 선택한 뒤 {{ui:editor.tool.group}} 버튼을 클릭하고 {{ui:inspector.multicolor}} 옵션을 켠 다음([[Shift+M]]) 다시 3MF로 내보내세요. 평평한 색 층이 겹쳐 있다면 별도의 바디나 묶음으로 두는 편이 좋습니다. 그룹에서는 슬라이서에서 색이 아래 층으로 번질 수 있습니다. STL에는 색상이 전혀 저장되지 않습니다. PrusaSlicer 2.9는 3MF 페인트 색상(최대 15색)을 읽지만, Cura는 3MF 색상을 무시하므로 레이어 높이별 색상 변경이나 색상별 개별 파일이 필요합니다.

자세히 보기: [여러 색상으로 칠하기](chapter:shapes#painting-in-several-colours)

### TPU와 PETG 같은 두 재료를 서로 잘 붙어 있게 출력하려면 어떻게 하나요?

슬라이서에서 **beam interlocking**(빔 맞물림)을 켜세요. 두 필라멘트가 맞닿는 곳에서 서로의 안으로 파고드는 빔을 출력하고, 몇 레이어마다 방향을 바꿉니다. OrcaSlicer, Bambu Studio, PrusaSlicer 2.9에 있으며 기본값은 꺼짐입니다. layerling에서는 틈 없이 맞닿은 바디 두 개가 필요합니다. {{ui:editor.tool.split}} 도구로 부품을 나누고({{ui:split.connectors}}: {{ui:split.connectors.none}}), 각 절반에 다른 색을 준 다음 3MF로 내보내세요. 슬라이서에서는 둘을 한 오브젝트의 파트로 유지하세요. 모델 자체로도 고정하려면 대신 {{ui:split.connectors.dovetail}} 항목을 선택하고, {{ui:split.connectorClearance}} 값을 0으로 하고, {{ui:split.dovetailChamfers}} 옵션을 끄세요. 재료 조합마다 붙는 정도가 다르니 먼저 작은 시험 조각을 출력해 보세요.

자세히 보기: [분할](chapter:solids-and-holes#splitting)

### 부품끼리 서로 맞지 않습니다. 유격(여유 공간)을 얼마나 줘야 하나요?

프린터에 따라 보통 0.2~0.4 mm 정도입니다. 맞춤 테스트를 출력해 측정할 수 있습니다. 구멍 7개가 뚫린 작은 판을 출력한 뒤 핀이 여전히 돌아가는 가장 빡빡한 구멍을 찾아 그 값을 내 프린터의 유격 값으로 입력하세요. 이후 새로 만드는 뚜껑, 도브테일, 나사산은 이 값을 기준으로 시작합니다. 디자인에서 부품이 이미 서로 끼워져 있다면 {{ui:editor.tool.clearance}} 목록에서 그 쌍을 고르고 {{ui:fitPiece.make}} 버튼을 클릭하세요. 맞아야 하는 부분만 작은 조각 두 개로 나오므로 먼저 출력해 볼 수 있습니다.

자세히 보기: [프린터 유격 측정: 맞춤 테스트](chapter:printing#your-printer-s-play-the-fit-test)

### 블록이 너무 빡빡하거나 너무 헐겁습니다. 알맞은 맞춤은 어떻게 찾나요?

블록을 선택하고 설정에서 {{ui:workspace.fitTestMake}} 버튼을 클릭하세요. 맞춤이 서로 다른 작은 블록 열두 개가 플레이트에 놓이며, 각 블록 앞면에 값이 적혀 있습니다. 출력해서 가지고 있는 블록에 끼워 보세요. 가장 잘 고정되는 블록의 값을 블록 하나의 {{ui:brick.play}} 항목에 입력하고 {{ui:brick.playForAll}} 버튼을 클릭하면 디자인의 모든 블록에 이 맞춤이 적용되고 새 블록도 이 값으로 시작합니다. 잠긴 블록과 그룹 안의 블록은 원래 값을 유지합니다. 아랫면에는 다른 숫자가 더 잘 맞으면 {{ui:brick.playUnderOwn}} 옵션을 켜고 {{ui:brick.playTubes}} / {{ui:brick.playPins}}에 그 숫자를 입력하세요. 가장자리만 돌기에 걸린 곳에서 블록이 빠지면 {{ui:brick.wall}} 값을 높이세요.

자세히 보기: [블록](chapter:shapes#building-bricks)

### 볼트가 출력한 너트에는 맞는데 탭 구멍에는 안 맞습니다. 왜 그런가요?

{{ui:thread.bore}}은 {{ui:thread.nut}}와 같은 방식으로 깎이지만 설정이 따로 있어 너트의 설정을 가져오지 않습니다. 가장 쉬운 방법은 잘 맞는 너트를 복제한 뒤 {{ui:inspector.threadRole}}를 {{ui:thread.bore}}(으)로 바꾸는 것입니다. {{ui:prop.clearance}}와 축 방향 유격은 그대로 남으므로 길이만 정하세요. 그런 다음 부품을 {{ui:editor.tool.ungroup}}하고 기존 나사산을 이것으로 바꾼 뒤 다시 {{ui:editor.tool.group}}하세요. 두꺼운 부품을 지나는 나사산은 너트보다 길어서 더 뻑뻑합니다. 여전히 걸리면 {{ui:prop.clearance}}를 0.1 mm 늘리세요.

자세히 보기: [3D 프린팅용 나사산](chapter:threads-and-mechanics#threads-for-3d-printing)

### 움직이는 부품을 출력하기 전에 확인할 수 있나요?

layerling에는 움직임, 관절, 유동 시뮬레이션이 없지만, 부품을 한 위치씩 확인할 수 있습니다. {{ui:editor.tool.clearance}} 기능은 각 쌍마다 부품이 겹치는지, 닿는지, 간격이 너무 좁은지 보여 줍니다. 회전하는 부품은 {{ui:editor.tool.rotationPivot}} 기능으로 회전 중심점을 축에 놓고, {{ui:inspector.rotation}} 항목에 각도를 입력한 뒤 다시 확인하세요. 이 방법으로는 시험해 본 위치에서의 충돌만 찾을 수 있습니다.

자세히 보기: [유격 확인](chapter:measuring-and-notes#checking-clearance), [회전 및 회전 중심점 설정하기](chapter:select-and-arrange#rotating-and-setting-the-pivot)

### 출력하기 전에 뚜껑이 상자에 맞는지 어떻게 확인하나요?

뚜껑이나 상자를 선택하고 {{ui:editor.tool.clearance}} 도구를 클릭합니다. {{ui:editor.tool.lid}} 도구로 만든 뚜껑은 상자 옆에 놓여 있어도 별도의 행으로 표시됩니다. 검사는 뚜껑을 상자에 닫은 것으로 가정하고 옆의 가장 좁은 간격을 보여 줍니다. 뚜껑이 들어가지 않으면 걸리는 부분이 빨간색으로 표시됩니다. 간격이 너무 좁다면 {{ui:lid.gap}} 값을 더 크게 해서 뚜껑을 다시 만드세요. 나사형, 바요넷형, 슬라이드형 뚜껑과 경첩, 걸쇠, 연결 끈이 있거나 나눈 뚜껑은 목록에 {{ui:clearance.kind.unchecked}} 항목으로 표시되므로 작은 시험용 한 쌍을 출력해 확인하세요.

자세히 보기: [유격 확인](chapter:measuring-and-notes#checking-clearance)


### 상자를 이미 수정한 뒤에 뚜껑을 바꾸려면 어떻게 하나요?

상자 또는 상자가 들어 있는 그룹을 선택하고 {{ui:editor.tool.lid}} 도구를 다시 열면 기존 뚜껑 설정에서 시작합니다. {{ui:lid.slideSide}} 등 원하는 항목을 바꾸고 {{ui:lid.apply}} 버튼을 누르면 뚜껑이 그 자리에서 수정되며 구멍과 다른 부품도 그대로 유지되고 두 번째 뚜껑은 만들어지지 않습니다. 상자 자체의 그룹까지 해제한 경우에만 새 뚜껑으로 만들어집니다.

자세히 보기: [열린 바디에 뚜껑 만들기](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### 뚜껑 경첩과 걸쇠는 어떤 것을 고르는 게 좋나요?

{{ui:lid.hingeStyle}} 경첩 중 {{ui:lid.hingeStyle.outside}}는 가장 넓게 열리고 핀 없는 {{ui:lid.hingeSnap}} 클립과 분할 뚜껑을 지원하며, {{ui:lid.hingeStyle.flush}}는 벽 안으로 숨겨져 약 140°까지 열리고, {{ui:lid.hingeStyle.pivot}}은 매립 뚜껑이 측면 핀으로 약 95° 회전합니다. 작은 상자에서는 {{ui:lid.hingeDots}}로 부러질 수 있는 핀을 없앨 수 있습니다. 돌기 두 개가 뚜껑에 딸깍 끼워집니다. {{ui:lid.latchStyle}} 걸쇠 중 {{ui:lid.latchStyle.draw}}가 가장 강하게 당겨 주어 {{ui:lid.gasket}}에 적합하고, {{ui:lid.latchStyle.snap}}은 별도 부품 없이 뚜껑에 바로 출력되며, 클립 걸쇠도 {{ui:lid.latchInPlace}}로 일체 출력할 수 있습니다. PLA로 출력해 자주 여닫는다면 플라스틱이 휘지 않는 {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}}, {{ui:lid.latchStyle.hook}}을 선택하세요.

자세히 보기: [열린 바디에 뚜껑 만들기](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### layerling이 부품이 프린터에 맞지 않는다고 하는 이유는 무엇인가요?

부품이 빌드 플레이트 가장자리 밖으로 튀어나왔거나, 선택한 프린터가 출력할 수 있는 높이보다 크기 때문입니다. 이는 안내용 알림일 뿐이므로 닫고 계속 작업할 수 있습니다. 설정에서 사용 중인 프린터를 선택하거나, 너무 큰 부품은 {{ui:editor.tool.split}} 도구로 나누세요. 메시지를 원하지 않으면 메시지에서 {{ui:status.bedOverhangOff}}을(를) 클릭하세요.

자세히 보기: [출력 영역에 맞지 않을 때](chapter:printing#when-something-does-not-fit)

### 서랍과 프린터 크기에 맞춰 Gridfinity 베이스플레이트를 맞추고 분할하려면 어떻게 하나요?

{{ui:workspace.title}}에서 프린터를 선택하고 {{ui:prop.gridfinityLargePlate}}를 켠 뒤(최대 16 × 16칸) {{ui:prop.gridfinityDrawerWidth}}와 {{ui:prop.gridfinityDrawerDepth}}에 서랍 내부 치수를 입력하면 42 mm 단위와 여백 테두리(0.5 mm 여유 제외)로 채워집니다. 이어서 {{ui:inspector.gridfinitySplit}}을 클릭하면 프린터 베드에 맞는 최소 조각 수로 셀 선을 따라 분할하고, {{ui:prop.gridfinitySwallowtail}} 키, {{ui:prop.gridfinityClipNotches}} 클립 또는 별도 부품이 없는 {{ui:prop.gridfinityPuzzle}} 탭으로 연결합니다. {{ui:inspector.gridfinitySplitOwnPlates}}를 체크하면 각 조각을 별도 빌드 플레이트에 배치하며, 제공되는 경우 {{ui:inspector.gridfinitySplitStaggered}}나 {{ui:inspector.gridfinitySplitStrips}}도 켤 수 있습니다.

자세히 보기: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### 출력물 옆면의 구멍 윗부분이 처지는 이유는 무엇인가요?

수평으로 놓인 구멍은 윗부분을 브리지로 건너뛰어 출력해야 하므로 필라멘트가 아래로 처지게 됩니다. 위쪽이 뾰족한 구멍을 사용하면 모든 레이어가 바로 아래 레이어 위에 얹히므로 처짐을 피할 수 있습니다. 단일 구멍에는 {{ui:shape.teardrop}} 도형을 추가해 구멍으로 만든 뒤 부품과 그룹화하세요. 구멍이 여러 개일 때는 {{ui:holePattern.title}} 도구를 열고 {{ui:holePattern.form}} 항목에서 {{ui:holePattern.form.teardrop}} 옵션을 선택하세요.

자세히 보기: [물방울 구멍](chapter:threads-and-mechanics#teardrop-hole)

### 얇은 핀이나 나사 구멍을 더 튼튼하게 만들려면 어떻게 하나요?

얇은 핀은 부품과 만나는 부분에서 자주 부러집니다. 슬라이서의 벽이 거기서 끝나고 내부 채움만 이어지기 때문입니다. 부품 안에 아주 좁은 틈을 넣으면 도움이 됩니다. 슬라이서가 그 주위에 추가 벽을 만들고 바깥에서는 보이지 않습니다. 핀에는 두께 0.3 mm인 {{ui:shape.box}} 도형 두 개를 추가해 핀 가운데에서 교차시키고, 핀 위로 약 10 mm, 부품 아래로도 같은 길이만큼 들어가게 합니다. 둘 다 구멍으로 바꾼 뒤 핀과 부품과 함께 그룹화하세요. 나사 구멍 주위에는 벽 두께 0.3 mm인 {{ui:shape.tube}} 도형을 놓고 마찬가지로 구멍으로 바꿔 그룹화합니다. 틈과 바깥면 또는 나사 구멍 사이에는 0.4 mm 노즐의 두 줄에 해당하는 약 0.8 mm의 재료를 남기세요. 틈은 안에서 닫혀 있어야 합니다. 끝까지 뚫린 파이프는 부품에서 떨어져 나오는 슬리브를 잘라 내므로 모든 면에서 최소 1 mm 앞에서 끝나게 하세요. 틈의 적정 너비는 슬라이서와 노즐에 따라 다르므로 먼저 레이어 미리보기를 확인하세요. 추가 벽이 보이지 않으면 틈을 조금 더 넓히면 됩니다.

자세히 보기: [그룹화](chapter:solids-and-holes#grouping)

### 금형 도구에서 언더컷 경고가 뜨는 이유는 무엇이며 어떻게 해결하나요?

언더컷은 분할선 위쪽이 아래쪽보다 넓어 단단한 주물이 단단한 금형에서 빠지지 못하는 부분입니다. {{ui:editor.tool.mold}}는 언더컷을 빨간색으로 표시하고 {{ui:mold.direction.auto}}가 언더컷이 가장 적은 열림 방향을 고릅니다({{ui:mold.direction.free}}로 자유롭게 기울일 수도 있음). {{ui:mold.kind.twoPart}}가 여전히 걸린다면 {{ui:mold.parting}}을 가장 넓은 곳으로 옮기거나 모델을 회전하고, 사방에 오목부가 있으면 {{ui:mold.pieces.four}}로 바꾸거나 유연한 실리콘 금형({{ui:mold.kind.box}} 또는 {{ui:mold.kind.skin}})을 선택하세요.

자세히 보기: [몰드 및 금형](chapter:edges-and-hollowing#molds-and-dies)

## layerling 소개

### layerling은 어떻게 만들어지고, 비용은 얼마인가요?

layerling은 매일 풀타임으로 AI 에이전트와 함께 개발됩니다. 한 에이전트가 변경 사항을 만들면 다른 에이전트들이 독립적으로 살펴보고, 실수를 찾고 테스트한 다음, 처음 에이전트에게 돌려보내 고치게 합니다. 이 과정이 여러 차례 오가고 한 차례마다 시간이 많이 걸립니다. 무언가를 내보내기 전에 모든 단계를 제대로 확인하기 때문입니다. 다른 사람이 layerling에 기여한 모듈도 똑같은 확인을 거치고, 사용자의 신고와 풀 리퀘스트도 마찬가지입니다. 이 모든 일을 AI가 처리합니다.

layerling은 무료이고, 계정이 필요 없으며, 앞으로도 무료로 남습니다. 다만 만드는 데는 돈이 듭니다. 뒤에서 일하는 AI 에이전트에 매달 많은 비용이 들고, layerling은 생계도 꾸려야 하는 풀타임 일이기 때문입니다. [작은 후원](support:)이 AI 작업, 서버, 개발자의 시간까지 모든 비용을 감당하는 데 도움이 됩니다.

자세히 보기: [직접 실행하기](chapter:offline-and-install#running-it-yourself)

### layerling은 무료인가요? 이 프로그램으로 디자인한 것을 판매해도 되나요?

layerling은 계정 없이 사용할 수 있는 AGPL-3.0 라이선스 기반의 자유 소프트웨어입니다. 이 라이선스는 프로그램 자체에 관한 것으로, layerling을 수정해 네트워크를 통해 다른 사람에게 제공하는 경우에는 소스 코드도 함께 제공해야 한다는 내용입니다. 사용자가 만든 모델에는 아무런 조건을 붙이지 않습니다. 단, 직접 가져온 글꼴과 모델은 각자의 원래 라이선스를 따릅니다.

프로젝트를 응원하고 싶다면 [작은 후원](support:)으로 서버와 개발 비용에 힘을 보탤 수 있습니다. 후원은 전적으로 자발적이며, layerling의 어떤 기능도 후원 여부에 따라 달라지지 않습니다.

자세히 보기: [직접 실행하기](chapter:offline-and-install#running-it-yourself)

### 학교 수업에서 학급과 함께 layerling을 사용할 수 있나요?

네. layerling.com에서나 오프라인 앱으로 설치한 환경에서 계정이나 로그인 없이 학급 전체가 바로 시작할 수 있습니다. {{ui:workspace.simpleMode}}(`?mode=simple`)는 어린 학생들을 위해 도구 모음을 간소화하고, {{ui:workspace.classicLook}} 옵션은 Tinkercad의 그리드와 조명을 그대로 재현하며, 시작용 `.lyl` 파일에는 단계별 [메모](chapter:measuring-and-notes#notes)와 [{{ui:editor.attachments}}](chapter:files-and-saving#attachments)을 담아 전달할 수 있습니다. 학교 네트워크나 클라우드 서버에 layerling을 직접 호스팅하면 `LAYERLING_SHARED_PROJECTS_DIR`과 `LAYERLING_NEW_DESIGNS_ON_SERVER=always`로 모든 디자인을 서버에 보관하고, 학생들은 {{ui:dashboard.openCopy}}로 템플릿을 열며, Basic Auth나 학교 SSO 뒤에서 `LAYERLING_USER_HEADER`를 설정해 서버의 `.users/<user>/` 폴더에 학생별 공간을 분리할 수 있습니다.
`LAYERLING_TEACHERS`에 지정된 교사에게는 {{ui:shared.studentsFolder}} 폴더도 보이며, 학생의 파일을 바꾸지 않고 각 학생의 디자인을 사본으로 엽니다.

자세히 보기: [학교와 수업에서 layerling 사용하기](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### 버그를 신고하거나 기능을 요청하려면 어떻게 하나요?

바닥글의 {{ui:editor.bugReport}} 버튼을 누르면 현재 디자인과 버전, 웹 주소 및 브라우저에 대한 짧은 텍스트가 담긴 ZIP 파일이 저장됩니다. 개인 정보는 포함되지 않지만 직접 호스팅한 사본을 사용하는 경우 해당 웹 주소가 포함됩니다. 이 파일을 포럼이나 GitHub의 Discussions에 첨부해 올려 주세요. 질문과 요청 모두 언제든 환영합니다.

자세히 보기: [버그 리포트](chapter:files-and-saving#reporting-a-bug) 및 [도움말 및 피드백](chapter:offline-and-install#help-and-feedback)

### layerling 로고는 어디에서 내려받나요?

심볼 마크, 밝은 배경과 어두운 배경용 워드마크, 앱 아이콘은 [로고 페이지](/logos.html?lang=ko)에서 SVG, 투명 PNG, 하나의 ZIP 파일로 받을 수 있습니다. layerling을 다루는 영상, 튜토리얼, 글, 포럼 게시물에 자유롭게 사용하세요. 같은 페이지에 MakerWorld 등에 쓸 수 있는 프로필 배너와 모델 사진 모서리에 넣는 “Made in layerling.com” 배지도 있습니다.

자세히 보기: [도움말 및 피드백](chapter:offline-and-install#help-and-feedback)
