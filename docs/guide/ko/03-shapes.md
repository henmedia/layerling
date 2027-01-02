---
title: 도형 배치 및 조정
summary: 도형 라이브러리, 수치와 핸들을 이용한 치수 조절, 색상, 회전, 테이퍼 및 비틀기 기능입니다.
---

layerling의 모든 파트는 도형에서 시작합니다. 도형을 조합하거나 서로 빼고 결합하여 원하는 모든 3D 모델을 만들 수 있습니다.

## 도형 추가하기

리본 메뉴에서 {{ui:editor.addShape}} 버튼을 클릭하면 도형 라이브러리가 열립니다.

![도형 라이브러리. 모든 미리보기 그림은 도형의 실제 형상을 기반으로 렌더링됩니다.](shot:shape-menu)

라이브러리는 {{ui:library.section.basic}} 섹션부터 {{ui:library.section.bricksAdapter}} 섹션까지 나뉘어 있으며, 각 섹션에 포함된 도형 수가 표시됩니다. 섹션 이름을 클릭하면 해당 섹션이 접히며 브라우저는 접은 상태를 기억합니다. 처음 열 때는 모든 섹션이 펼쳐져 있습니다. 맨 위 {{ui:library.recent}} 섹션에는 최근에 추가한 도형 4개가 표시됩니다. 검색창에서는 도형 이름뿐만 아니라 관련 단어로도 검색할 수 있으며 영어와 독일어도 지원합니다(예: "USB"를 입력하면 {{ui:shape.port}} 도형이 검색됩니다). 검색어를 입력하는 동안에는 일치하는 항목이 있는 섹션만 표시되며, 검색창을 비우면 이전에 접어 둔 섹션 상태가 그대로 복원됩니다. 맨 위의 {{ui:myShapes.title}} 섹션은 저장한 도형이 생기기 전까지는 한 줄로만 표시됩니다. 검색창 아래의 {{ui:library.foldAll}}은 모든 섹션을 한 번에 접으며 {{ui:library.openAll}}로 바뀝니다. {{ui:library.chooseSections}}에서는 라이브러리에 표시할 섹션을 체크해 고를 수 있어, 쓰지 않는 섹션은 숨겨 둘 수 있습니다. 숨긴 섹션도 검색에는 그대로 포함되므로 그 안의 도형을 여전히 쉽게 찾을 수 있으며, 맨 아래 줄에는 숨긴 섹션이 몇 개인지 표시되고 이 줄에서 선택 화면을 다시 불러올 수 있습니다. 즐겨찾기로 표시한 도형은 {{ui:library.recent}} 바로 뒤의 {{ui:library.favorites}}에도 나타납니다. {{ui:myShapes.title}}, {{ui:library.recent}}, {{ui:library.favorites}}도 접거나 {{ui:library.chooseSections}}에서 숨길 수 있으며, {{ui:myShapes.title}}을 직접 접으면 버튼 줄도 함께 숨겨집니다. 메모 공간이 있는 전체 도형 인쇄용 목록은 [모든 도형 한눈에 보기](#all-shapes-at-a-glance)에서 볼 수 있습니다.

도형을 하나 선택하면 라이브러리는 자동으로 닫힙니다. 제목 표시줄을 드래그하여 속성 패널 위 등 작업하려는 위치를 가리지 않는 곳으로 이동할 수 있으며, 제목 표시줄을 두 번 클릭하면 원래 버튼 아래 위치로 돌아갑니다. 이동한 위치는 브라우저에 저장됩니다. 제목 표시줄의 핀 아이콘을 누르면 여러 도형을 연속으로 배치하는 동안 라이브러리가 닫히지 않고 유지됩니다. 라이브러리의 왼쪽·오른쪽·아래쪽 가장자리와 아래쪽 두 꼭짓점을 끌어 화면이 허용하는 범위 내에서 가로세로 크기를 조절할 수 있으며, 이 크기 역시 브라우저에 저장됩니다. 가장자리를 두 번 클릭하면 기본 크기로 돌아갑니다. 너비를 좁게 줄이면 도형 이름이 숨겨지고 아이콘 그림만 표시되며, 마우스 포인터를 올리면 이름이 나타납니다.

도형을 선택하면 마우스 포인터에 도형이 따라다니며 클릭하는 위치에 배치됩니다. 기존 바디 위로 포인터를 움직이면 Tinkercad의 크루즈(Cruise) 기능처럼 경사진 면을 포함해 포인터 아래의 면 위에 도형이 놓이며, 빈 빌드 플레이트 위에서는 작업 평면 위에 놓입니다. [[Esc]]를 누르면 배치가 취소됩니다. 줄자, 직각자, 메모, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} 또는 모서리 도구처럼 클릭을 기다리는 도구가 켜져 있을 때 도형을 선택하면 해당 도구가 꺼지고 클릭 시 도형이 배치됩니다. 반대로 배치 중에 이러한 도구를 켜면 들고 있던 도형이 내려놓아집니다. 클릭으로 배치하는 대신 항상 빌드 플레이트 중앙에 도형이 나타나게 하려면 설정({{ui:workspace.controls}} 영역의 {{ui:workspace.cruise}} 스위치)에서 끌 수 있습니다.

바디의 면 위에서는 포인터가 면의 중앙에 가까워지면 모서리나 가장자리에 스냅되듯이 중앙에 스냅됩니다. [[Alt]]를 누른 상태에서는 원하는 어느 위치에나 자유롭게 놓을 수 있습니다. 라이브러리에서 면 위로 직접 드래그하여 놓으면 항상 면의 중앙에 배치되며, [[Alt]]를 누른 채 놓으면 손을 뗀 위치에 배치됩니다. 구멍의 중심에도 같은 방식으로 맞춰집니다.

라이브러리에서 제공하는 도형은 다음과 같습니다.

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}}(3~24각형), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}}(측면이 의구(pseudosphere)처럼 나팔 모양으로 안으로 휘거나 돔처럼 바깥으로 휘며, {{ui:prop.curvedConeTop}} 및 {{ui:prop.curvedConeBend}} 속성으로 형태를 조절하고 정밀 바디처럼 속 비우기와 모깎기가 가능합니다), {{ui:shape.pyramid}}(3~24각형 지원, 삼각뿔 포함), {{ui:shape.trapezohedron}}(3~24면이며 두 배 수의 평평한 연꼴 면으로 이루어집니다. 기본값 5는 십면체 주사위 모양이고, 3면에서 높이를 너비의 약 1.0607배로 하면 꼭짓점으로 선 정육면체가 됩니다; {{ui:prop.trapezohedronTopFlat}} 및 {{ui:prop.trapezohedronBottomFlat}}로 한쪽 또는 양쪽 끝을 평평하게 잘라 다이아몬드나 보석 모양을 만들 수 있습니다), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}}(축에서의 거리의 제곱에 비례하여 높이가 낮아지며 둥근 끝으로 좁아지는 포물면 돔), {{ui:shape.head}}(얼굴, 바이저, 눈구멍이 없는 매끈한 머리 또는 헬멧 소재로, 코스프레 헬멧이나 마네킹을 만들 수 있습니다. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}}, {{ui:prop.headTop}}로 달걀형에서 종 모양을 거쳐 곧은 관까지 바꿀 수 있고, 길이는 원하는 대로 정할 수 있으며, 다른 정밀 바디처럼 속을 비우거나 오프셋하거나 자르는 데 쓸 수 있습니다), {{ui:shape.egg}}(속이 찬 달걀, 또는 {{ui:prop.eggParts}}로 사탕을 채울 수 있는 속 빈 두 반쪽. 돌려 잠그거나 끼우거나 딸깍 맞추며 바로 출력할 수 있게 나란히 놓이고, {{ui:prop.eggWidest}}, {{ui:prop.eggBase}}, {{ui:prop.eggHole}}로 모양을 더 다듬습니다. {{ui:eggParts.crack}}, {{ui:eggParts.broken}}은 들쭉날쭉한 금을 넣어 둘레의 홈이나 두 개의 껍데기로 만듭니다), {{ui:shape.torus}}, {{ui:shape.sector}}, {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** 사각형에서 원형 등으로 윤곽선을 잇는 {{ui:shape.loft}}, {{ui:shape.tube}}, 최대 12개의 직선 구간과 굽은 연결부로 이루어진 {{ui:shape.bentTube}}, {{ui:shape.vase}}, {{ui:vase.purposePot}} 및 {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** 나사 머리를 위한 {{ui:shape.counterbore}} 및 {{ui:shape.countersink}}, 수평 출력 시 처짐을 방지하는 {{ui:shape.teardrop}}, USB·HDMI·DisplayPort·RJ45 단자용 {{ui:shape.port}}. {{ui:threadInsert.title}} 및 {{ui:magnetPocket.title}} 도구는 디자인으로 드래그해 넣는 방식이 아니라 선택한 바디에 구멍을 직접 뚫습니다. {{ui:shape.keyhole}}를 쓰면 부품을 벽의 못이나 나사에 걸 수 있습니다. {{ui:drillJig.title}}는 아무것도 깎지 않습니다. 나무나 금속에 같은 구멍을 뚫을 수 있도록 드릴을 잡아 주는 판을 바디 옆에 만듭니다.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}}(나사봉, 나사, 너트 및 탭 구멍), 접시머리 나사 아래에 쓰는 {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}}, {{ui:shape.turningKnob}}(시판 볼트·너트·인서트·샤프트용 별형·날개형·포인터형·홈형 그립), 조립 없이 한 번에 출력되는(print-in-place) {{ui:shape.hinge}}, 한 번에 출력되어 평평하게 접히는 운반용 손잡이인 {{ui:shape.foldingHandle}}, {{ui:shape.dovetail}} 및 {{ui:shape.pipeClamp}}. 자세한 내용은 [나사산과 기구 설계](chapter:threads-and-mechanics)를 참고하세요.
- **{{ui:library.section.enclosure}}:** 열삽입 인서트 및 셀프 태핑 나사용 {{ui:shape.screwBoss}}, 걸쇠가 포함된 {{ui:shape.snapFit}}, {{ui:shape.latch}}, 보강용 {{ui:shape.rib}}. 자세한 내용은 [나사산과 기구 설계](chapter:threads-and-mechanics)를 참고하세요.
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}}, 손잡이 미끄럼 방지용 {{ui:shape.knurl}} 및 {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} 도형은 마운트나 케이스를 설계할 때 사용할 수 있는 실제 치수의 NEMA 17 모터입니다. {{ui:shape.linearRail}}은 캐리지가 함께 있는 실제 치수의 MGN9 또는 MGN12 레일입니다.
- **{{ui:library.section.systems}}:** {{ui:shape.gridfinity}} 수납함 및 베이스플레이트, {{ui:shape.toolInsert}}, 케이스 제작을 위해 실제 크기로 구현된 싱글 보드 컴퓨터 모델인 {{ui:shape.sbcBoard}}, 나사 구멍과 통풍구가 벽을 관통하도록 구성할 수 있는 {{ui:shape.fan}}(블로워 팬 및 축류 팬), {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}}, {{ui:shape.drawerCabinet}}, 그리고 구슬 굴리기용 {{ui:shape.marbleTrack}}.
- **{{ui:library.section.wallSystem}}:** 5 × 15 mm 슬롯이 40 mm 격자로 배치된 타공판용 {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}}, {{ui:shape.skadisBoard}}, 그리고 {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} 및 {{ui:shape.skadisSnapPeg}}, 그리고 어느 벽에나 쓸 수 있는 {{ui:shape.frenchCleat}} 및 {{ui:shape.shelfConnector}}. 자세한 내용은 [나사산과 기구 설계](chapter:threads-and-mechanics)를 참고하세요.
- **{{ui:library.section.lettering}}:** 원형 호나 직접 그린 곡선을 따라 배치할 수도 있는 {{ui:shape.text}}, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}}, {{ui:shape.qrCode}}, {{ui:shape.tubeHolder}} 및 빛나는 간판의 부품인 {{ui:shape.lightLetters}}. 자세한 내용은 [텍스트](chapter:text)를 참고하세요.
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, 스텐실과 스탬프용 패턴 판인 {{ui:shape.patties}}, {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}}은 빛을 비추면 사진이 나타나는 판이고, {{ui:shape.lithophaneStand}}는 그 판을 세워 줍니다.
- **{{ui:library.section.helpers}}:** 내보내기 파일에는 포함되지 않는 순수 측정 도구인 {{ui:shape.ruler}}.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}}(창문, 문, 지붕, 간판용 9가지 양식), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} 및 {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** 일반적인 돌기 간격의 끼움 블록을 모든 크기로: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, 경사 블록, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} 그리고 대형 블록과 미니 블록.

삼각형 기둥을 만드는 방법은 두 가지입니다. 3각형으로 설정한 {{ui:shape.polygon}} 도형은 이등변삼각형(Tinkercad의 "Roof"에 해당)이고, {{ui:shape.wedge}} 도형은 직각삼각형입니다. 두 도형 모두 정밀한 삼각기둥 바디입니다. 삼각형 구멍을 만들려면 도형을 복사해 크기를 줄인 뒤 구멍으로 전환하고 {{ui:editor.tool.centerOnWorkplane}} 또는 {{ui:editor.tool.align}} 도구로 정렬하세요. {{ui:editor.tool.align}} 도구는 3각형 {{ui:shape.polygon}}을 바운딩 박스가 아니라 자체 기하학적 중심에 맞추며, {{ui:editor.tool.centerOnWorkplane}} 도구와 {{ui:shape.wedge}}는 도형을 감싸는 가장 작은 상자인 바운딩 박스를 기준으로 작동하므로 반으로 잘린 정사각형도 기준상 전체 정사각형 크기로 계산됩니다. 명령 검색([[Ctrl]]+[[K]])에서 "triangle"을 검색하면 두 도형을 모두 찾을 수 있고, "roof"를 검색하면 다각형을 찾을 수 있습니다. 쐐기 도형의 속성에는 빌드 플레이트에 대한 경사각인 {{ui:prop.wedgeAngle}} 항목도 표시됩니다. 각도를 입력하면 동일한 너비를 유지한 채 높이가 자동으로 바뀌므로, 특정 각도의 면 작업 평면을 세울 때 유용합니다.

{{ui:shape.cove}} 도형은 안쪽 모서리를 메우는 몰딩 스트립입니다. 두 평평한 면이 벽에 맞닿고 그 사이의 면이 오목하게 파여 있습니다. {{ui:prop.width}}와 {{ui:prop.height}} 값이 같으면 오목한 면이 두 벽으로 매끄럽게 이어지는 사분원이 되며(안쪽 모서리를 둥글게 모깎기한 것과 같은 형태), {{ui:prop.coveRadius}} 값을 조절하면 더 완만해집니다. 기본 상태에서는 오목한 부분이 양 끝에서 얇게 뾰족해지지만, {{ui:prop.coveLand}} 옵션을 사용하면 양쪽 얇은 끝단을 직각으로 깎아 출력이 가능하고 모깎기가 적용될 모서리를 만들어 줍니다. {{ui:shape.wedge}}처럼 길이 방향으로 놓여 있으며 정밀 바디이므로 모따기, 모깎기 및 STEP 내보내기가 모두 지원됩니다.

라이브러리의 {{ui:shape.roof}} 도형은 삼각형 {{ui:shape.polygon}}이 꼭짓점을 위로 향한 채 한 평평한 면으로 이미 눕혀져 있는 형태입니다. 상단 핸들은 밑면을 플레이트에 고정한 채 삼각형의 높이를 조절하고, 하단 핸들은 너비와 길이를 조절합니다. 변의 개수는 3개로 고정되어 있으므로 다른 다각형이 필요하면 {{ui:shape.polygon}}을 사용하세요.

{{ui:shape.pyramid}}에서 {{ui:prop.sides}} 값을 바꾸면 {{ui:prop.length}} 및 {{ui:prop.width}} 값도 함께 맞춰지므로 변의 길이가 같은 밑면은 그대로 같은 길이를 유지합니다. 변이 3개이고 너비가 20mm이면 삼각형의 각 변은 20mm입니다. 꼭짓점 또는 윗면은 밑면의 중심 위에 놓입니다. 이전 디자인에 있는 변의 수가 홀수인 피라미드는 {{ui:prop.sides}} 값을 한 번 바꿀 때까지 원래 모양을 유지합니다.

{{ui:shape.slot}} 도형은 두 풀리 사이의 벨트 덮개처럼 한쪽 끝을 다른 쪽보다 좁게 만들 수 있습니다. {{ui:inspector.properties}} 카드에서 {{ui:prop.slotSmallEnd}} 값을 설정하세요. 큰 쪽 끝은 캡슐의 전체 너비와 같고, 양쪽 측면은 두 원호 사이를 직선으로 연결합니다. {{ui:prop.slotCentreDistance}} 값은 두 원호의 중심 간 거리, 즉 풀리 사이의 간격입니다. 작은 쪽 끝의 크기를 변경해도 중심 거리는 그대로 유지되며 캡슐의 전체 길이만 늘어나거나 줄어듭니다. 이렇게 테이퍼진 슬롯도 정밀 바디로 유지되므로 모깎기와 STEP 내보내기가 가능합니다.

{{ui:shape.sector}} 도형은 시침이 12시 방향에서 시계 방향으로 움직이듯 {{ui:prop.sectorAngle}}(1~360°)만큼 잘라낸 원반입니다. {{ui:prop.innerDiameter}} 값을 주면 링이나 부채꼴 고리 모양이 되며(0이면 속이 찬 상태 유지), {{ui:prop.sectorEndRadius}} 값은 양 끝단을 반원까지 둥글게 만듭니다. 이를 통해 모니터 거치대처럼 회전하며 고정되는 부품의 곡선형 장공을 만들 수 있습니다. {{ui:prop.sectorRound}}를 끄면 원이 설정한 {{ui:prop.sides}}(3~64, 12시 방향에 꼭짓점)의 다각형이 되어, 예를 들어 육각형 조각을 만들 수 있습니다. 지름과 높이는 원기둥과 같은 방식으로 설정합니다. 외곽 프레임은 항상 전체 원을 기준으로 유지되므로 원의 중심을 축으로 회전합니다.

{{ui:shape.cylinder}}도 같은 방식으로 잘라낼 수 있습니다. {{ui:prop.cylinderAngle}}를 360°보다 작게 하면 12시 방향에서 시계 방향으로 케이크 조각 같은 부분이 남습니다. 이때 면 수처럼 조각에는 효과가 없는 설정은 숨겨집니다. 조각도 정확한 솔리드로 남습니다.

{{ui:prop.boxFrame}}를 켜면 {{ui:shape.box}}가 한 번에 열린 프레임이 되어 12개 모서리를 따라 있는 막대만 남습니다. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}}, {{ui:prop.boxFrameZ}}로 개구부 크기를 정하며, 개구부는 세 방향 모두로 관통합니다. 너비, 길이, 높이에서 남는 부분이 막대가 되고 처음에는 2 mm 두께입니다. 경사, 좁아짐, 테이퍼가 있는 상자는 프레임이 될 수 없으므로 그때는 스위치가 회색입니다. 프레임도 정확한 솔리드로 남아 모깎기와 STEP에 쓸 수 있습니다. 개구부를 0으로 하면 그 개구부가 필요한 절단이 빠집니다. {{ui:prop.boxFrameZ}}를 0으로 하면 상자가 사각 파이프가 됩니다. {{ui:shape.roundedBox}}도 프레임이 될 수 있습니다. 모서리 둥글기는 프레임의 세로 바깥 모서리를, 위아래 둥글기는 윗면과 아랫면 둘레의 바깥 모서리를 둥글게 하고, 모든 개구부는 적어도 그만큼 측면, 윗면, 아랫면에서 떨어집니다. 모서리 점 외에 앞면의 점이 윗모서리 둥글기를 정합니다. 일반 {{ui:shape.box}}는 처음 끌면 {{ui:shape.roundedBox}}가 됩니다. 일반 {{ui:shape.box}}의 속성에서는 {{ui:prop.cornerFillet}} 및 {{ui:prop.topBottomFillet}} 값으로 두 점과 같은 작업을 숫자로 할 수 있습니다. 세 개구부의 모서리가 여섯 면 모두에서 한꺼번에 둥글어집니다. {{ui:prop.boxFrameInnerLinked}}가 켜져 있으면 바깥 모서리처럼, 끄면 {{ui:prop.boxFrameInnerRadius}}로 따로 둥글게 하며, 각 개구부의 좁은 변의 절반까지입니다. {{ui:prop.boxFrameInnerEach}}를 켜면 개구부마다 위/아래, 앞/뒤, 왼쪽/오른쪽 슬라이더가 따로 생깁니다. 사각 튜브, 즉 {{ui:prop.boxFrameZ}}가 0이고 모서리가 둥글 때 {{ui:prop.boxFrameEven}}을 켜면 벽이 모서리에서도 옆면과 같은 두께로 유지되며, 벽을 {{ui:prop.cornerFillet}}보다 얇게 할 수 있습니다. 끄면 그보다 얇아지지 않습니다.

{{ui:shape.polygon}} 도형에는 {{ui:prop.sides}} 아래에 {{ui:prop.cornerFillet}} 슬라이더와 모델 위의 드래그 점이 있어 {{ui:shape.roundedBox}}처럼 사용할 수 있습니다. 변의 수에 상관없이 모든 모서리에 동일한 반지름이 적용됩니다. 단위가 밀리미터이므로 다각형을 한쪽으로 늘려도 모서리의 둥근 정도가 균일하게 유지됩니다. 최대값은 인접한 두 모깎기가 만나는 지점이며, 0으로 설정하면 일반 다각형이 됩니다.

{{ui:prop.polygonFlat}} 스위치를 켜면 다각형이 변 하나 길이의 절반만큼 회전하여 꼭짓점 대신 평평한 변이 정면을 향하게 됩니다. 길이와 너비는 다각형을 감싸는 외곽 프레임을 기준으로 측정됩니다. 예를 들어 팔각형은 보통 네 꼭짓점이 프레임에 닿아 꼭짓점 간 거리를 측정하지만, 이 스위치를 켜면 네 평평한 면이 프레임에 닿아 스패너 치수처럼 평면 간 거리를 측정하게 됩니다. 육각형의 경우 평평한 면이 좌우 대신 앞뒤에 놓입니다. 스위치를 전환해도 바디의 실제 모양은 그대로 유지되며 치수 수치만 기준에 맞춰 바뀝니다.

## 모든 도형 한눈에 보기

라이브러리의 모든 도형을 섹션별로 그림과 이름과 함께 모았습니다. 목록 위의 버튼을 누르면 이 개요만 따로 인쇄하거나 PDF로 저장할 수 있으며, 인쇄물에는 각 도형 아래에 메모를 적을 수 있는 줄이 들어갑니다.

모든 도형의 모든 설정과 범위, 기능은 [도형 카탈로그(PDF)](https://layerling.com/downloads/layerling-shapes-ko.pdf)에서도 볼 수 있습니다.

{{shape-sheet}}

**{{ui:library.section.basic}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.box}} | 벽면, 판, 케이스 등에 쓰는 직육면체 블록입니다. {{ui:prop.boxFrame}} 설정을 켜면 12개 막대로 된 열린 프레임이 되고, {{ui:prop.cornerFillet}} 값으로 모서리를 둥글게 다듬습니다. |
| {{ui:shape.roundedBox}} | 옆면과 위아래 모서리가 이미 둥글게 처리된 상자입니다. {{ui:prop.cornerFillet}} 및 {{ui:prop.topBottomFillet}} 설정으로 둥근 정도를 조절하거나, {{ui:prop.boxFrame}} 옵션으로 둥근 프레임을 만들 수 있습니다. |
| {{ui:shape.cylinder}} | 둥근 기둥, 원반, 핀을 만들 수 있습니다. {{ui:prop.cylinderAngle}} 값을 360°보다 낮추면 파이 조각처럼 잘라낼 수 있습니다. |
| {{ui:shape.shapedCylinder}} | 윗면과 아랫면이 바깥으로 볼록하거나 안으로 오목해져 돔, 그릇, 렌즈 모양이 되는 원기둥입니다. {{ui:prop.shapedOpening}} 설정을 조절하면 고리 모양이 됩니다. |
| {{ui:shape.slot}} | 양 끝이 반원인 둥근 막대나 긴 구멍으로, 벨트 가드 등에도 유용합니다. {{ui:prop.slotSmallEnd}} 값으로 {{ui:prop.slotCentreDistance}} 간격은 유지한 채 한쪽 끝만 좁힐 수 있습니다. |
| {{ui:shape.ellipse}} | 길이와 너비를 따로 정할 수 있는 타원형 기둥 또는 원반입니다. |
| {{ui:shape.polygon}} | 삼각형, 육각 너트 홈, 다각 기둥 등에 쓰는 3~24면 정다각 기둥입니다. {{ui:prop.polygonFlat}} 옵션을 켜면 평평한 면이 정면을 향합니다. |
| {{ui:shape.wedge}} | 경사로, 보강재, 경사 마운트에 쓰는 직각삼각형 블록입니다. {{ui:prop.wedgeAngle}} 값을 입력하면 같은 너비에 맞춰 높이가 자동으로 조정됩니다. |
| {{ui:shape.cove}} | 두 벽이 만나는 안쪽 모서리를 둥글게 메워 주는 오목한 곡선 몰딩입니다. {{ui:prop.coveLand}} 설정으로 얇은 가장자리를 직각으로 다듬어 깔끔하게 출력할 수 있습니다. |
| {{ui:shape.profileBar}} | I, T, U, C, Z, L형, DIN 레일, 프로파일 압출재, 슬롯 인서트 단면을 가진 막대입니다. 단면 형태는 {{ui:prop.profileBarType}} 항목에서 고릅니다. |
| {{ui:shape.sphere}} | 손잡이, 볼 조인트, 둥근 마개 등에 쓰는 완전한 구 형태입니다. |
| {{ui:shape.cone}} | 깔때기, 다리, 노즐에 쓰는 끝이 뾰족하거나 윗면이 평평한 원뿔입니다. {{ui:prop.topRadius}} 값을 0으로 두면 뾰족해지고, 높이면 윗면이 평평해집니다. |
| {{ui:shape.curvedCone}} | 옆면이 나팔처럼 안으로 휘거나 돔처럼 밖으로 볼록하게 휘어진 원뿔입니다. 휨 정도는 {{ui:prop.curvedConeBend}} 값으로 조절합니다. |
| {{ui:shape.pyramid}} | {{ui:prop.sides}} 값을 바꿔도 밑면이 정다각형으로 유지되는 3~24면 피라미드입니다. {{ui:prop.topWidth}} 값을 0보다 크게 하면 꼭대기가 평평해집니다. |
| {{ui:shape.trapezohedron}} | 마름모꼴 면으로 이루어진 6~48면 보석이나 주사위 모양으로, 기본값은 10면 주사위입니다. {{ui:prop.trapezohedronTopFlat}} 및 {{ui:prop.trapezohedronBottomFlat}} 설정으로 위아래 끝을 평평하게 깎습니다. |
| {{ui:shape.gemstone}} | 라운드, 에메랄드, 프린세스, 페어, 마키즈, 카보숑 컷의 장식용 보석입니다. {{ui:prop.gemFlatBack}} 옵션을 켜면 바닥이 평평해져 접착용으로 서포트 없이 출력하기 좋습니다. |
| {{ui:shape.roof}} | 바닥에 평평하게 놓인 박공지붕 블록입니다. 위쪽 핸들을 드래그하면 바닥이 출력판에 붙은 채로 지붕 꼭대기 높이를 바꿀 수 있습니다. |
| {{ui:shape.roundRoof}} | 평평한 면을 아래로 두고 눕힌 반원기둥으로, 아치, 터널, 둥근 뚜껑 등에 씁니다. |
| {{ui:shape.halfSphere}} | 평평한 바닥 위에 놓인 반구 돔으로, 받침대, 버튼, 둥근 덮개에 알맞습니다. |
| {{ui:shape.paraboloid}} | 끝으로 갈수록 둥글고 매끄럽게 좁아지는 포물면 돔으로, 반사경, 노즈콘, 받침 발에 유용합니다. |
| {{ui:shape.head}} | 코스프레 헬멧이나 거치대 제작을 위한 이목구비 없는 매끈한 머리·헬멧 기본형입니다. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}}, {{ui:prop.headTop}} 값으로 달걀형부터 원통형까지 다듬을 수 있습니다. |
| {{ui:shape.egg}} | 속이 찬 달걀 또는 {{ui:prop.eggParts}} 옵션에 따라 나사식, 끼움식, 클릭식, 경첩식, 톱니식으로 갈라져 출력되는 속 빈 두 조각 달걀입니다. {{ui:prop.eggBase}} 설정을 켜면 세워 둘 수 있습니다. |
| {{ui:shape.torus}} | 손잡이, 패킹, 고리에 쓰는 둥근 링(도넛) 모양입니다. {{ui:prop.torusTube}} 값으로 링 두께를 정하고, {{ui:prop.torusHollow}} 옵션을 켜면 속이 빈 파이프 링이 됩니다. |
| {{ui:shape.sector}} | {{ui:prop.sectorAngle}} 값만큼 잘라낸 납작한 부채꼴, 고리 호, 또는 휘어진 장공입니다. {{ui:prop.innerDiameter}} 값을 넣으면 고리 조각이 되고 {{ui:prop.sectorEndRadius}} 설정으로 끝을 둥글립니다. |
| {{ui:shape.arrow}} | 노브, 뚜껑, 케이스에 방향을 표시할 때 쓰는 납작한 화살표입니다. {{ui:prop.arrowStyle}} 항목에서 {{ui:arrow.straight}} 또는 {{ui:arrow.curved}} 모양을 고르거나 {{ui:prop.arrowDouble}} 옵션을 추가합니다. |

**{{ui:library.section.vessels}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.loft}} | 호스 어댑터처럼 사각형에서 원형 등 서로 다른 두 단면을 부드럽게 이어 주는 형태입니다. {{ui:prop.loftWall}} 값으로 속이 빈 덕트를 만들고 {{ui:prop.loftSmooth}} 옵션으로 S자 곡선을 줍니다. |
| {{ui:shape.tube}} | 원형, 사각, 육각, 팔각 단면을 가진 곧은 속 빈 파이프나 슬리브입니다. {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}}, {{ui:prop.bentTubeWall}} 중 두 가지를 입력하면 나머지 하나가 자동으로 정해집니다. |
| {{ui:shape.bentTube}} | 배관이나 케이블 통로용으로 직선 구간과 굽힘 구간을 최대 12개까지 이어 만든 파이프 또는 U자 채널입니다. U자 채널에는 {{ui:prop.uChannelLid}} 덮개도 추가할 수 있습니다. |
| {{ui:shape.channelTee}} | 옆 가지와 다른 채널에 끼워지는 도브테일 끝이 있는 U 채널입니다. 곧은 U 채널에서 {{ui:prop.channelBranch}}을(를) 켜도 같은 조각이 됩니다. |
| {{ui:shape.pipeFitting}} | 배기·집진·호스 어댑터용 엘보(15°~180°), 커플러, 티, 와이(30°~60°), 크로스, 더블 와이, 더블 엘보. 각 끝을 소켓({{ui:pipeFitting.connection.socket}})이나 스피곳({{ui:pipeFitting.connection.spigot}})으로 원하는 크기로 조합할 수 있습니다. |
| {{ui:shape.vase}} | 꽃병이나 바구니용으로 윤곽, 리브, 비틀림, 표면 무늬를 자유롭게 넣을 수 있는 용기입니다. {{ui:prop.vaseVaseMode}} 옵션을 켜면 한 겹 나선형(꽃병 모드)으로 출력됩니다. |
| {{ui:vase.purposePot}} | 바닥에 {{ui:prop.vaseDrainHoles}} 물구멍이 있는 화분으로, 필요하면 딱 맞는 {{ui:prop.vaseSaucer}}, 속화분, 벽걸이 거치대도 함께 만듭니다. |
| {{ui:prop.vaseLamp}} | 원뿔, 종, 돔, 랜턴, 드럼 형태 중 선택하고 소켓 홀더나 스탠드를 갖춘 서포트 없는 전등갓입니다. {{ui:prop.vaseLampBulb}} 설정으로 전구가 안에 들어가는지 확인할 수 있습니다. |

**{{ui:library.section.holes}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.counterbore}} | 육각 렌치 볼트(DIN 912) 머리를 표면 아래로 묻히게 하는 계단형 {{ui:inspector.hole}} 도형입니다. {{ui:prop.screwHoleSize}} 항목에서 규격을 고르거나 위치 조절 여유를 위해 {{ui:prop.screwHoleSlot}} 옵션을 켜세요. |
| {{ui:shape.countersink}} | 접시머리 나사(DIN 7991)를 표면과 평평하게 맞추는 원뿔형 {{ui:inspector.hole}} 도형입니다. {{ui:prop.screwHoleBothSides}} 설정을 켜면 판의 양쪽 모두 접시 파기를 적용합니다. |
| {{ui:shape.teardrop}} | 수평 방향 나사 구멍이 처지거나 서포트 없이 깔끔하게 출력되도록 위쪽을 45°로 뾰족하게 만든 측면 {{ui:inspector.hole}} 도형입니다. |
| {{ui:shape.port}} | USB, HDMI, DisplayPort, RJ45, 오디오, 패널 버튼, XT60, D-Sub 단자용 패널 컷아웃 {{ui:inspector.hole}} 도형입니다. {{ui:prop.portPreset}} 목록에서 규격을 고르고 출력 벽면에 맞게 {{ui:prop.portClearance}} 여유를 더하세요. |
| {{ui:shape.keyhole}} | 부품 뒷면에 배치해 벽의 나사나 못에 걸어 벽면에 밀착해 매달 수 있게 하는 열쇠구멍 모양 {{ui:inspector.hole}} 도형입니다. |
| {{ui:threadInsert.title}} | 선택한 본체에 열압입 황동 인서트용 막힌 구멍을 바로 파냅니다. {{ui:threadInsert.size}} 항목을 고른 뒤 배치할 면을 클릭하세요. |
| {{ui:magnetPocket.title}} | 선택한 본체에 원형 자석이 들어갈 홈과 바닥의 작은 본드 홈을 바로 파냅니다. {{ui:magnetPocket.size}} 항목을 고른 뒤 배치할 면을 클릭하세요. |
| {{ui:drillJig.title}} | 면에 있는 구멍을 나무나 금속에도 뚫을 수 있도록, 가이드 구멍이 있는 판을 출력용으로 만듭니다. 면을 클릭하고 {{ui:drillJig.size}}를 고르세요. 본체 자체는 바뀌지 않습니다. |

**{{ui:library.section.connections}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.thread}} | {{ui:inspector.threadRole}} 설정에 따라 미터법, 인치, 파이프, 병뚜껑 규격의 나사봉, 볼트, 너트 또는 암나사 {{ui:inspector.hole}} 도형을 만듭니다. 출력된 나사가 부드럽게 돌도록 {{ui:prop.clearance}} 여유를 추가하세요. |
| {{ui:shape.washer}} | 볼트 하중을 분산하거나 부품 간 간격을 띄우는 ISO 7089 규격의 납작한 원형 와셔로, {{ui:prop.washerSize}} 항목에서 크기를 정합니다. |
| {{ui:shape.finishingWasher}} | 목재나 패널 위에서 접시머리 나사가 깔끔하게 자리 잡도록 돕는 돔형 마감 와셔입니다. {{ui:prop.screwHoleSize}} 항목으로 크기를 맞춥니다. |
| {{ui:shape.turningKnob}} | 기성 볼트, 너트, 인서트 또는 축에 끼워 손으로 돌리는 손잡이입니다. {{ui:prop.turningKnobGrip}} 항목에서 바깥 손잡이 모양을, {{ui:prop.turningKnobCenter}} 항목에서 체결 홈을 고릅니다. |
| {{ui:shape.hinge}} | 핀형, 무핀형, 원뿔형, 분리형, 스냅형 다섯 가지 방식과 선택형 나사 구멍을 갖춘 일체형 출력 경첩입니다. {{ui:prop.hingeClearance}} 값으로 부드러운 움직임을 확보하고 {{ui:prop.hingeAngle}} 설정으로 접히는 모습을 미리 봅니다. |
| {{ui:shape.foldingHandle}} | {{ui:foldingHandle.mount}} 설정에 따라 벽면에 납작하게 접히거나 오목한 홈 안으로 들어가는 일체형 출력 운반 손잡이입니다. {{ui:foldingHandle.play}} 값으로 경첩이 쉽게 풀리도록 유격을 맞춥니다. |
| {{ui:shape.dovetail}} | 두 부품을 한 방향으로 밀어 끼워 단단히 고정하는 도브테일 쐐기 이음입니다. {{ui:prop.dovetailClearance}} 값을 주어 {{ui:inspector.hole}} 형태로 복제하면 맞물리는 홈을 파낼 수 있습니다. |
| {{ui:shape.pipeClamp}} | 파이프나 케이블 1~2개를 고정하는 클램프입니다. {{ui:pipeClamp.parts}} 항목에서 {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}}, {{ui:pipeClamp.pClip}} 형태를 전환합니다. |

**{{ui:library.section.enclosure}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.screwBoss}} | 케이스 내부에서 열압입 인서트나 셀프태핑 나사를 고정하는 모따기 나사 구멍이 있는 둥근 보스 기둥입니다. {{ui:prop.screwBossFastener}} 항목에서 체결 방식을 고르고, 높은 기둥에는 {{ui:prop.screwBossGussets}} 보강대를 추가하세요. |
| {{ui:shape.snapFit}} | 나사 없이 뚜껑이 딸깍 닫히도록 만드는 탄성 스냅 후크와 걸쇠 세트입니다. {{ui:prop.snapFitPart}} 항목에서 양쪽 모두 또는 한쪽만 배치하고, {{ui:prop.snapFitRetainAngle}} 값으로 영구 고정과 분리 가능 여부를 정합니다. |
| {{ui:shape.latch}} | 벽면 핀 두 개와 딸깍 끼우는 클립으로 구성된 외장형 상자 걸쇠입니다. {{ui:prop.snapFitPart}} 항목에서 일체 또는 개별 배치를 고르고 {{ui:prop.latchSpacing}} 값으로 뚜껑 틈새에 맞춥니다. |
| {{ui:shape.rib}} | 얇은 벽면과 바닥을 보강하는 직선 보강 리브 또는 삼각형 모서리 브래킷입니다. {{ui:prop.ribFoot}} 옵션을 켜면 뒤틀림을 막는 넓은 바닥판이 붙습니다. |
| {{ui:shape.panelScale}} | 전면 패널용 눈금과 정방향 숫자를 {{ui:panelScale.type}}에서 {{ui:panelScale.type.dial}} 또는 {{ui:panelScale.type.linear}}로 만듭니다. {{ui:inspector.hole}}로 음각을 만들고 {{ui:panelScale.addShaftHole}} 또는 {{ui:panelScale.addSliderSlot}}로 맞춤 구멍을 추가합니다. |
| {{ui:shape.tyre}} | 모형 자동차, 트럭, 트랙터용 타이어입니다. {{ui:wheel.preset}}에서 하나를 고르거나 실제 {{ui:wheel.designation}}과 {{ui:wheel.scale}}을 입력한 다음 단면, {{ui:tyre.tread}}, {{ui:tyre.text}}를 정하세요. {{ui:wheel.addRim}} 버튼은 이 타이어에 맞는 휠을 안에 놓아 줍니다. |
| {{ui:shape.rim}} | 같은 치수의 타이어에 맞는 휠입니다. {{ui:rim.style}}에서 스포크나 디스크를 고르고, 허브에는 {{ui:rim.bolts}}와 {{ui:rim.cap}}을 정할 수 있습니다. {{ui:rim.axle}}는 원형, D컷, 사각형, 육각형 차축에 맞출 수 있습니다. {{ui:wheel.addTyre}} 버튼은 이 휠에 맞는 타이어를 끼워 놓아 줍니다. |

**{{ui:library.section.mechanics}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.spring}} | 휘어지는 출력 부품용 코일 스프링, 판형 웨이브 스프링, 태엽식 나선 스프링입니다. 형태는 {{ui:prop.springForm}} 항목에서 고릅니다. |
| {{ui:shape.gear}} | {{ui:inspector.gearType}} 설정으로 평기어, 헬리컬 기어, 헤링본 기어, 베벨 기어, 내접 기어, 랙, 웜, 웜휠, 래칫 기어를 만듭니다. 맞물리는 기어는 {{ui:prop.gearModule}} 값이 같아야 합니다. |
| {{ui:shape.wormGearSet}} | 높은 감속비의 소형 직각 구동을 바로 만들 수 있도록 웜과 곡면 웜휠을 맞물린 상태로 나란히 배치합니다. |
| {{ui:shape.hirth}} | 뒤집은 복제본과 정해진 각도마다 맞물려 잠기는 톱니형 커플링 원반입니다. {{ui:prop.hirthProfile}} 항목을 {{ui:hirth.profileSaw}} 값으로 바꾸면 한 방향 래칫이 됩니다. |
| {{ui:shape.pulley}} | 플랜지, 허브, 모터 축 또는 베어링 구멍을 갖춘 GT2/HTD/T5/AT5 타이밍 벨트 및 V-벨트 풀리입니다. {{ui:prop.pulleyGroove}} 항목에서 벨트 종류를 고르고 {{ui:prop.pulleyBearing}} 설정으로 베어링 자리를 추가하세요. |
| {{ui:shape.ropePulley}} | 줄, 끈, 케이블용 둥근 홈과 양옆 플랜지가 있는 도르래 휠이며, 선택적으로 {{ui:prop.pulleyBearing}} 자리도 넣을 수 있습니다. |
| {{ui:shape.knurl}} | 손잡이와 공구 그립용으로 직선, 격자 또는 부드러운 원형 홈이 새겨진 둥근 손잡이 원기둥입니다. 무늬는 {{ui:prop.knurlPattern}} 항목에서 고릅니다. |
| {{ui:shape.bearing}} | 서포트 없이 한 번에 출력되어 돌아가는 두 개의 결합 링 구조 일체형 평베어링입니다. 608 같은 {{ui:prop.bearingPreset}} 규격을 고르고 프린터에 맞춰 {{ui:prop.bearingClearance}} 유격을 조절하세요. |

**{{ui:library.section.machineParts}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.stepperMotor}} | 마운트와 케이스 설계를 위한 실물 크기 NEMA 17 스테퍼 모터 템플릿입니다. {{ui:stepperMotor.clearance}} 및 {{ui:stepperMotor.pilotReach}} 값을 지정해 {{ui:inspector.hole}} 상태로 바꾸면 모터 구멍을 자동으로 뚫어 줍니다. |
| {{ui:shape.linearRail}} | 프린터와 그 밖의 기계를 설계하기 위한 실제 치수의 MGN9 또는 MGN12 레일과 캐리지입니다. 캐리지를 레일을 따라 드래그하고, 둘 중 하나를 {{ui:inspector.hole}}(으)로 전환하면 들어갈 자리와 나사 구멍을 잘라냅니다. |

**{{ui:library.section.systems}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.gridfinity}} | 42 mm 그리드 규격의 모듈형 Gridfinity 수납함, 트레이, 베이스플레이트를 {{ui:prop.gridfinityType}} 항목에서 골라 만듭니다. 칸막이, 라벨, 꺼내기 홈, 적층 테두리도 넣을 수 있습니다. |
| {{ui:shape.toolInsert}} | 사진이나 SVG에서 공구 윤곽을 따와 홈을 판 맞춤형 정리 트레이로, 서랍용이나 {{ui:toolInsert.base.gridfinity}} 바닥 규격에 바로 맞습니다. |
| {{ui:shape.sbcBoard}} | Raspberry Pi, ESP32, Arduino 등의 보드 케이스를 제작할 때 쓰는 실물 크기 템플릿입니다. {{ui:sbcBoard.reach}} 값을 설정해 {{ui:inspector.hole}} 상태로 바꾸면 커넥터들이 케이스 벽을 바로 뚫어 줍니다. |
| {{ui:shape.fan}} | 덕트와 거치대용 5015 블로워나 4010 축류 팬 등의 실물 크기 템플릿입니다. {{ui:fan.inletReach}} 및 {{ui:fan.outletReach}} 값을 주어 {{ui:inspector.hole}} 상태로 설정하면 공기 구멍과 나사 구멍을 파냅니다. |
| {{ui:shape.vesaPlate}} | 모니터와 미니 PC용 75 × 75 mm 또는 100 × 100 mm VESA 4홀 규격을 갖춘 평판 마운트입니다. 배열은 {{ui:vesaPlate.pattern}} 항목에서 고릅니다. |
| {{ui:shape.energyChain}} | 움직이는 케이블을 안내하는 나선형 말림 구조의 일체형 출력 케이블 체인이며, 양 끝 마운트도 붙일 수 있습니다. {{ui:energyChain.size}} 항목을 고르고 마디가 잘 움직이도록 {{ui:energyChain.pinPlay}} 유격을 조절하세요. |
| {{ui:shape.drawerCabinet}} | 눕혀서 출력해 서로 끼우는 벽과 꼭 맞는 서랍으로 이루어진 작은 부품용 서랍장입니다. 바깥 크기와 서랍 수를 고르고, {{ui:drawerCabinet.part}}에서 출력할 항목을 고르세요. |
| {{ui:shape.marbleTrack}} | 구슬 굴리기나 작은 장난감 자동차용 직선, 곡선, 나선형 트랙 조각으로, 필라멘트 규격의 정렬 핀 구멍이 있습니다. |

**{{ui:library.section.wallSystem}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.skadis}} | 40 mm 간격 5 × 15 mm 슬롯용 타공판 후크 플레이트입니다. 기본 판 외에 {{ui:prop.skadisHookStyle}} 항목에서 J후크, 이중 암, 포크, 선반, 핀을 고를 수 있고 {{ui:prop.skadisSnapLock}} 옵션으로 들려 빠지는 것을 막습니다. |
| {{ui:shape.skadisBin}} | 뒤쪽 고리와 선택형 라벨 홀더, 손잡이 홈, 칸막이를 갖춘 상단 개방형 타공판 수납함입니다. {{ui:prop.skadisSnapLock}} 옵션을 켜면 손을 넣어도 움직이지 않고 고정됩니다. |
| {{ui:shape.skadisCup}} | 펜, 공구, 스프레이 캔용 뒤쪽 고리가 달린 원형 또는 타원형 타공판 컵입니다. {{ui:prop.skadisFloor}} 값을 0으로 두면 바닥이 뚫린 고리 홀더가 됩니다. |
| {{ui:shape.skadisBoard}} | 40 mm 간격 5 × 15 mm 슬롯과 벽면 스페이서, 경량화 패턴을 갖춘 출력용 타공판입니다. 프린터 베드보다 클 때는 {{ui:prop.skadisSplit}} 설정으로 분할하세요. |
| {{ui:shape.skadisRail}} | 둥근형 또는 팔각형 벽 페그에 끼우도록 25 mm 간격의 세로 열쇠구멍 슬롯이 있는 뒷판입니다. 형태는 {{ui:prop.skadisRailSlot}} 항목에서 고릅니다. |
| {{ui:shape.skadisRailPeg}} | {{ui:shape.skadisRail}} 판과 맞물리는 접시 나사 구멍이 뚫린 20 mm 원형 벽 페그 낱개입니다. 벽이나 보드에 나사로 고정해 액세서리를 겁니다. |
| {{ui:shape.skadisOpenGrid}} | 28 mm 셀 격자와 가장자리 연결 홈을 갖춘 모듈형 openGrid 벽면 타일입니다. {{ui:prop.skadisOpenGridType}} 항목에서 {{ui:skadis.openGridFull}} 또는 {{ui:skadis.openGridLite}} 규격을 고르세요. |
| {{ui:shape.skadisOpenGridSnap}} | 자신만의 홀더를 그룹으로 묶어 붙일 수 있도록 28 mm openGrid 칸에 앞면이 평평하게 딱 끼는 클립입니다. {{ui:prop.skadisOpenGridType}} 항목에서 보드에 맞춰 {{ui:skadis.openGridSnapFull}} 또는 {{ui:skadis.openGridSnapLite}} 규격을 선택하세요. |
| {{ui:shape.skadisOpenGridConnector}} | 이웃한 두 openGrid 보드의 가장자리 홈에 딸깍 끼워 판과 판을 나란히 연결하는 양방향 클립입니다. |
| {{ui:shape.skadisTClip}} | 서포트 없이 {{ui:shape.skadisTClipSeat}} 홈을 통과해 5 × 15 mm 슬롯에 90° 돌려 잠그는 타공판 고정 클립입니다. {{ui:skadis.tClipStandard}} 또는 {{ui:skadis.tClipFlush}} 중 선택하세요. |
| {{ui:shape.skadisTClipSeat}} | 자작 부품에 {{ui:shape.skadisTClip}} 클립을 끼우기 위한 오목한 자리입니다. {{ui:prop.tClipSeatHole}} 옵션을 켜고 {{ui:prop.tClipSeatWall}} 두께를 정하면 그룹화 시 원형 장착 구멍을 자동으로 파냅니다. |
| {{ui:shape.skadisJoiner}} | 두 타공판의 이음새 뒤쪽에 대어 40 mm 슬롯 격자 줄을 맞춰 주는 핀 달린 납작한 연결판입니다. |
| {{ui:shape.skadisEdgeJoiner}} | 두 타공판이 만나는 바깥 테두리에 끼워 슬롯을 가리지 않고 고정해 주는 슬림한 C형 클립입니다. |
| {{ui:shape.skadisSnapPeg}} | 상단에 스프링 구조가 일체화되어 5 × 15 mm 슬롯 하나에 딸깍 고정되며 물건을 들어 올려도 빠지지 않는 낱개 타공판 페그입니다. |
| {{ui:shape.frenchCleat}} | 무거운 물건도 안전하게 걸고 위로 들어 올려 바로 뺄 수 있는 경사 맞물림 벽면 레일 한 쌍입니다. {{ui:frenchCleat.part}} 항목에서 양쪽 모두 또는 한쪽만 고르세요. |
| {{ui:shape.shelfConnector}} | 나무 판재나 출력한 판재를 끼워 선반을 조립하는 U자 채널 브래킷입니다. {{ui:prop.shelfConnectorType}} 항목에서 코너, T자, 십자, 직선, 3D 코너 모양을 고릅니다. |

**{{ui:library.section.lettering}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.text}} | 내장 글꼴이나 사용자 글꼴로 입체 글자를 만듭니다. {{ui:prop.textCurved}} 옵션을 켜면 원호 모양으로, {{ui:prop.textPath}} 기능을 쓰면 자유 곡선을 따라 글자를 감쌉니다. |
| {{ui:shape.braille}} | 라벨과 안내판용 ISO 17049 규격의 볼록 점자입니다. 문구를 입력하고 {{ui:braille.grade}} 항목에서 변환 등급을 선택하세요. |
| {{ui:shape.nameTag}} | 입체 글자, 테두리, 고리 구멍을 색상별 레이어로 출력할 수 있는 완성형 열쇠고리·수하물 이름표입니다. {{ui:nameTag.flush}} 옵션을 켜면 모든 색상이 바닥면으로 평평하게 출력됩니다. |
| {{ui:shape.iconTag}} | 가지고 있는 SVG, PNG, JPG 아이콘을 색상 레이어로 변환해 만드는 출력용 배지·태그이며, 출력판을 채울 수량도 지정할 수 있습니다. |
| {{ui:shape.qrCode}} | 링크, Wi-Fi 접속, 명함 정보용 2색 출력 지원 입체 QR 코드입니다. {{ui:qrCode.style}} 항목에서 코드만, 양각, 음각 형태를 고르세요. |
| {{ui:shape.lightLetters}} | 텍스트, 평평한 바디 또는 SVG로 만드는 빛나는 간판의 부품입니다. 글자마다 LED 스트립이 들어가는 케이스와 빛이 비치는 커버가 생깁니다. {{ui:lightLetters.cover}} 항목에서 커버를 벽 위에 얹을지 벽 안에 끼울지 고르고, 막대나 판으로 글자를 이을 수 있습니다. |
| {{ui:shape.tubeHolder}} | 네온 플렉스라고도 하는 잘 휘는 실리콘 LED 튜브를 끼우는 열린 홈입니다. 물체나 SVG의 윤곽선, 열린 선, 단어의 글자를 따라갑니다. 튜브의 크기와 튀어나오는 정도, 얼마나 휘는지를 정하면 어떤 길이로 자를지 창에서 알려 줍니다. |

**{{ui:library.section.decorative}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.star}} | 장식, 도장, 컷아웃에 쓰는 다각 별 모양입니다. {{ui:prop.starPoints}} 및 {{ui:prop.starInnerSize}} 값을 조절해 뾰족한 별부터 묵직한 배지 형태까지 바꿀 수 있습니다. |
| {{ui:shape.heart}} | 선물, 펜던트, 상감 장식용 입체 하트입니다. {{ui:prop.heartTipFillet}} 값으로 아래쪽 뾰족한 끝을 부드럽게 다듬고, {{ui:editor.tool.cookieCutter}} 도구를 적용해 쿠키 커터로도 바꿀 수 있습니다. |
| {{ui:shape.crescent}} | 장신구, 펜던트, 상감 장식용 초승달입니다. {{ui:prop.crescentThickness}} 값으로 굵기를 조절하고 {{ui:prop.crescentTipFillet}} 설정으로 양 끝 뾰족한 부분을 둥글게 만듭니다. |
| {{ui:shape.patties}} | 스텐실, 그릴, 도장용으로 벌집, 격자, 줄무늬, 하트 등의 반복 구멍이나 양각 무늬를 채운 판입니다. {{ui:prop.pattiesPattern}} 및 {{ui:prop.pattiesMode}} 항목을 선택하세요. |
| {{ui:shape.pictureFrame}} | 사진과 리소페인용 뒷면 단차 홈, 뒷판, 받침대, 벽걸이 고리를 갖춘 출력형 액자입니다. |
| {{ui:shape.lithophane}} | 빛을 비추면 사진이 나타나는 얇은 판입니다. 평면, 곡면, 원형 램프 또는 네 면으로 된 랜턴으로 만들 수 있습니다. {{ui:lithophane.load}} 버튼으로 내 사진을 불러오면 불을 켰을 때의 모습이 카드에 바로 표시됩니다. |
| {{ui:shape.lithophaneStand}} | 평면 리소페인을 꽂는 슬롯이 있는 바, 또는 램프용 원형이나 사각 받침대입니다. 받침대에는 LED 티라이트나 E27, E14 소켓이 들어갈 자리가 있습니다. |

**{{ui:library.section.helpers}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:shape.ruler}} | 맞닿은 도형의 크기를 화면에서 바로 보여 주고 편집할 수 있는 실시간 자이며, 내보내기에는 포함되지 않습니다. 세워 두면 높이를 잽니다. |

**{{ui:library.section.architecture}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:archPart.cat.cottage}} | 모형 철도 스케일에 맞춘 영국식 코티지 문, 마름모 격자 창문, 상하 분리형 마구간 문, 눈썹형 다락창, 돌 굴뚝 모형 부품입니다. |
| {{ui:archPart.cat.klinker_stadthaus}} | 모형 디오라마용 벽돌 타운하우스 창문, 마차 대문, 상가 정면, 벽돌 아치, 담장 두겁석입니다. {{ui:archPart.addCutout}} 옵션을 쓰면 벽체 절개 구멍도 함께 만듭니다. |
| {{ui:archPart.cat.viktorianisch}} | 역사 건축 모형용 빅토리아 양식 쌍아치 창, 오르내리 창, 영국식 상점 외관, 아케이드, 돌출형 창틀 부품입니다. |
| {{ui:archPart.cat.industrie}} | 산업 모형용 주철 공장 창문, 공장 대문, 미닫이문, 톱니형 지붕 천창, 속이 빈 굴뚝입니다. {{ui:archPart.addCutout}} 옵션으로 벽면 개구부를 함께 추가할 수 있습니다. |
| {{ui:archPart.cat.western}} | 서부극 디오라마용 살룬 스윙 도어, 가짜 정면 파사드, 차양이 달린 베란다 문, 박공 창문 부품입니다. |
| {{ui:archPart.cat.gotik}} | 성곽과 성당 모형용 고딕 첨두 트레이서리 창, 쌍랜싯 창, 장미창, 박공 출입구, 화살구멍, 가고일 조각입니다. |
| {{ui:archPart.cat.schilder}} | 원하는 글자를 넣을 수 있는 고전적인 매달림 선술집 간판 브래킷, 문장 방패, 서부극 교수대형 간판, 상점 간판입니다. 매달림 간판에는 {{ui:archPart.textBothSides}} 옵션을 켜서 양면 글자를 표시하세요. |
| {{ui:archPart.cat.klassisch}} | 고전 유럽식 아치 창, 덧문과 화분대 창, 둥근 황소눈 창, 패널 문, 헛간 문, 돌출 창 부품입니다. {{ui:archPart.addCutout}} 옵션으로 벽체 구멍도 함께 추가합니다. |
| {{ui:archPart.cat.dach}} | 경사 지붕 위에 바로 올리는 박공·삼각·아치·외쪽 지붕 다락창과 속이 빈 굴뚝입니다. {{ui:archPart.roofAngle}} 값으로 지붕 경사에 맞추세요. |
| {{ui:shape.houseRoof}} | 박공, 모임지붕, 반모임지붕, 꺾인지붕, 만사르, 외쪽지붕 중 {{ui:houseRoof.type}} 항목에서 고르는 모형 집 지붕 세트로, 서포트 없이 바닥에 평평하게 출력되도록 설계되었습니다. |
| {{ui:shape.corrugatedSheet}} | 물결, 사다리꼴, 리브, R패널, Ag패널, 징크 입체접기 형태의 골함석 지붕재 및 외장재입니다. 형태는 {{ui:prop.corrugatedType}} 항목에서 고릅니다. |
| {{ui:shape.windowFrame}} | 건축 모형용으로 밀리미터 단위에 맞춰 칸이 고르게 나뉜 납작한 격자 창틀입니다. |
| {{ui:shape.cagedLadder}} | 모형 사일로, 탱크, 공장 벽면용 직립 고정 사다리로, 선택적으로 {{ui:cagedLadder.cage}} 안전망을 추가할 수 있습니다. |
| {{ui:shape.entryStairs}} | 위쪽 계단참과 선택형 난간이 있는 짧은 모형 건물 입구 계단으로, {{ui:entryStairs.style}} 항목에서 튼튼한 콘크리트형 또는 개방형 목재형을 고릅니다. |
| {{ui:shape.gratingPlatform}} | 각 변마다 난간을 켜고 끄며 사다리 구멍도 넣을 수 있는 산업용 통로 발판입니다. {{ui:gratingPlatform.grating}} 항목에서 양각 무늬형 또는 관통 격자형을 선택하세요. |
| {{ui:shape.latticeTower}} | 서로 쌓을 수 있는 안테나 탑 부품: 격자 중간 구간, 파이프용 슬리브가 있는 상단 구간, 바닥판, 상판. |

**{{ui:library.section.bricks}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:brick.entry.plate}} | 바닥과 얇은 층을 쌓을 때 쓰는, 위에 스터드가 있고 아래에 결합 튜브가 있는 납작한 1플레이트 높이(3.2 mm) 블록 판입니다. |
| {{ui:brick.entry.tile}} | 깔끔한 바닥, 상판 마감, 테두리에 쓰는 윗면 스터드가 없는 매끈한 1플레이트 높이 블록 타일입니다. |
| {{ui:brick.entry.jumper}} | 윗면 스터드가 격자 칸 한가운데에 자리해 위쪽 브릭을 반 칸 어긋나게 쌓을 수 있는 납작한 오프셋 플레이트입니다. |
| {{ui:brick.entry.corner}} | 벽과 마감 테두리를 90° 모서리에 맞춰 깔끔하게 이어 주는 L자형 코너 플레이트입니다. |
| {{ui:brick.entry.baseplate}} | 바닥면이 막혀 있어 책상 위에 바로 올려놓고 기초를 잡는 커다란 16 × 16 스터드 밑판입니다. |
| {{ui:shape.brick}} | 8 mm 스터드 간격을 따르는 기본 3플레이트 높이(9.6 mm) 조립 브릭입니다. 프린터에 딱 맞는 결합력을 얻으려면 {{ui:brick.play}} 값을 조절하세요. |
| {{ui:brick.entry.slope}} | 경사 지붕과 빗면 마감용으로 위쪽에 스터드 한 줄이 있는 기본 45° 경사 브릭입니다. |
| {{ui:brick.entry.slopeFlat}} | 완만한 지붕, 경사로, 자동차 보닛에 어울리는 완경사 브릭입니다. |
| {{ui:brick.entry.slopeSteep}} | 뾰족한 박공, 탑, 가파른 벽면에 쓰는 6플레이트 높이의 급경사 브릭입니다. |
| {{ui:brick.entry.slopeInverted}} | 처마 돌출부, 아치, 선체 아래쪽에 쓰도록 아래쪽 경사면이 안으로 파고드는 역경사 브릭입니다. |
| {{ui:brick.entry.ridge}} | 두 경사 지붕이 만나는 꼭대기를 덮는 양쪽 경사 마룻대 브릭입니다. |
| {{ui:brick.entry.round}} | 기둥, 탑, 탱크 제작에 쓰는 3플레이트 높이의 원통형 브릭입니다. |
| {{ui:brick.entry.roundPlate}} | 조명, 버튼, 둥근 층 표현에 쓰는 1플레이트 두께의 얇은 원형 플레이트입니다. |
| {{ui:brick.entry.cone}} | 첨탑, 로켓, 굴뚝, 기수용으로 꼭대기에 스터드가 하나 달린 원뿔형 브릭입니다. |
| {{ui:brick.entry.arch}} | 다리, 성문, 아케이드에 쓰도록 아래쪽이 아치형으로 뚫린 연결 브릭입니다. |
| {{ui:brick.entry.steps}} | 미니어처 계단을 만들 때 쓰도록 뒤쪽으로 갈수록 한 스터드 줄씩 높아지는 계단형 브릭입니다. |
| {{ui:brick.entry.gutter}} | 지붕 물받이, 트랙, 케이블 가이드용으로 윗면을 따라 홈이 패어 있고 스터드가 없는 수로형 브릭입니다. |
| {{ui:brick.type.figure}} | 두 개의 스터드 위에 서 있으며 앞면을 알려 주는 코가 달린 일체형 미니 브릭 피규어입니다. {{ui:brick.plates}} 값을 조절해 어린이나 어른 키로 바꿀 수 있습니다. |
| {{ui:brick.type.movingFigure}} | 바닥에 펼쳐서 출력한 뒤 끼워 맞추면 머리가 돌아가고 팔이 흔들리는 4부품 가동 브릭 피규어입니다. {{ui:brick.play}} 값으로 관절의 빡빡하거나 헐거운 정도를 맞춥니다. |
| {{ui:brick.entry.pinHole}} | 축과 연결 핀을 꽂을 수 있도록 측면에 둥근 가로 구멍이 뚫린 빔 브릭입니다. |
| {{ui:brick.entry.large}} | 크고 쥐기 쉬운 블록과 튼튼한 조립물을 위한 2배 크기(16 mm 스터드 간격) 대형 브릭입니다. |
| {{ui:brick.entry.mini}} | 아담한 마이크로 모델과 섬세한 디테일 표현을 위한 절반 크기(4 mm 스터드 간격) 미니 브릭입니다. |

**{{ui:library.section.bricksBuild}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:brick.entry.window}} | 브릭 벽면에 바로 끼워 넣는 4스터드 폭, 9플레이트 높이의 세로로 긴 창틀입니다. |
| {{ui:brick.entry.windowWide}} | 넓은 집 정면과 상점 진열창용 6스터드 폭, 6플레이트 높이의 가로로 넓은 창틀입니다. |
| {{ui:brick.entry.door}} | 브릭 피규어가 드나들 수 있는 크기의 4스터드 폭, 18플레이트 높이 문틀입니다. |
| {{ui:brick.entry.fence}} | 난간, 마당, 발코니에 쓰는 4스터드 폭, 3플레이트 높이의 살대 울타리입니다. |

**{{ui:library.section.bricksMotion}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:brick.entry.gear}} | 스터드 격자 위에서 맞물리며 십자 축 구멍이 있는 작은 2스터드 크기 브릭 기어(톱니 16개)입니다. {{ui:prop.boreRotation}} 값으로 축에 맞춰 톱니 각도를 정렬하세요. |
| {{ui:brick.entry.gearMedium}} | 십자 축 구멍이 있는 중간 3스터드 크기 브릭 기어(톱니 24개)로, 두 개를 3스터드 간격으로 두면 깔끔하게 맞물립니다. |
| {{ui:brick.entry.gearLarge}} | 저속·고토크 브릭 구동 장치용 십자 축 구멍이 있는 큰 5스터드 크기 브릭 기어(톱니 40개)입니다. |
| {{ui:brick.entry.wheel}} | 바닥에 평평하게 출력되도록 다듬은, 차량과 도르래용 십자 축 구멍이 있는 3스터드 크기 브릭 바퀴입니다. |
| {{ui:brick.entry.axleHole}} | 축이 아래로 곧바로 통과하도록 네 스터드 정중앙에 수직 축 구멍이 있는 2 × 2 조립 판입니다. |

**{{ui:library.section.bricksHinge}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:brick.entry.hinge}} | 작은 1 × 2 경첩 플레이트입니다. 두 개를 출력해 하나를 돌린 뒤 1.75 mm 필라멘트를 핀으로 끼워 연결하세요. |
| {{ui:brick.entry.hingeWide}} | 무거운 뚜껑, 경사로, 접이식 벽면용으로 1.75 mm 필라멘트 핀으로 연결하는 넓은 2 × 4 경첩 플레이트입니다. |

**{{ui:library.section.bricksAdapter}}**

| 모양 | 용도 |
| --- | --- |
| {{ui:brick.type.studHoles}} | 평평한 바닥면과 그룹화해 직접 만든 도형이 브릭 위에 끼워지도록 만드는 스터드 구멍 배열입니다. |
| {{ui:brick.type.undersideHole}} | 브릭 판의 결합 튜브가 포함된 속 빈 바닥 구조를 직접 만든 도형에 한 번에 파냅니다. |
| {{ui:brick.type.looseStuds}} | 밑판 없이 스터드만 격자로 배치한 도형으로, 평평한 윗면에 배치하고 그룹화하면 다른 브릭을 위에 꽂을 수 있습니다. |

## 도형 설정

도형을 선택하면 오른쪽에 해당 도형의 설정 패널이 나타납니다. 맨 위에는 도형 이름이 있으며, 옆의 연필 아이콘({{ui:outliner.rename}})을 클릭해 새 이름을 입력할 수 있습니다. [[Enter]]를 누르면 적용되고 [[Esc]]를 누르면 취소되며, 이름을 비워 두면 기본 도형 이름으로 돌아갑니다. 더 오른쪽에는 실수로 움직이는 것을 방지하는 자물쇠 아이콘과 도형을 숨기는 눈 아이콘이 있습니다. 맨 왼쪽의 화살표는 설정 패널을 제목 표시줄만 남기고 접습니다. 아래에 있는 각 카드({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} 및 특수 도형 카드)는 제목을 클릭해 접고 펼칠 수 있으며, layerling은 어떤 카드를 열어 두었는지 기억해 다음 도형이나 다음 접속 시에도 유지합니다.

설정 패널은 기본적으로 오른쪽 가장자리에 고정되어 있습니다. 보고 싶은 영역을 가린다면 제목 표시줄을 드래그해 원하는 곳으로 띄워 놓을 수 있으며, 다른 도형을 선택해도 그 위치에 머무릅니다. 오른쪽 상단에 다시 놓거나 제목 표시줄을 두 번 클릭하면 다시 고정됩니다. 패널이 떠 있거나 접혀 있는 동안에는 스냅 간격 표시가 설정 패널 하단에서 작업 평면 오른쪽 하단으로 이동합니다.

![원기둥의 설정: 솔리드 또는 구멍 전환, 지름과 높이의 숫자 입력 및 슬라이더.](shot:editor-overview)

- **{{ui:inspector.solid}} 또는 {{ui:inspector.hole}}:** 솔리드는 형태를 남기고 구멍은 다른 바디에서 재질을 깎아냅니다. {{ui:inspector.solid}} 버튼을 클릭하면 색상 창이 열리며, 직접 조합해 사용한 색상은 이후 {{ui:inspector.recentColors}} 아래에 최근 8개까지 보관됩니다. 자세한 내용은 [솔리드와 구멍](chapter:solids-and-holes)을 참고하세요. {{ui:inspector.keptColors}} 행의 핀 아이콘을 누르면 선택한 색상이 영구히 고정됩니다. 고정된 색상은 별도의 행에 표시되어 새 색상이 추가되어도 밀려나지 않으며, 핀을 다시 누르면 해제됩니다. 이 브라우저에 최대 21개의 색상을 고정할 수 있습니다.
- **{{ui:inspector.transparent}}:** 바디를 반투명하게 만들어 뒤에 가려진 도형을 확인할 때 유용합니다.
- **{{ui:inspector.finish}}:** 색상 창 하단에 있으며 목업 확인을 위한 재질 표현을 제공합니다. {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}}, {{ui:finish.stone}} 또는 안에서 불을 켠 것처럼 보이는 {{ui:finish.glow}} 중에서 선택할 수 있습니다. 지정한 색상은 유지되므로 회색 금속은 강철처럼, 금색 금속은 황동처럼 보이며, 나무는 길이 방향의 나이테를, 돌은 결이 있는 반점 무늬를 표현합니다. 그 아래의 {{ui:inspector.finishPresets}}({{ui:finishPreset.steel}}, {{ui:finishPreset.brass}}, {{ui:finishPreset.oak}} 등)을 누르면 재질과 어울리는 색상을 클릭 한 번으로 적용합니다. {{ui:finish.standard}} 항목은 재질 효과를 제거합니다. 이 기능은 {{ui:inspector.transparent}} 옵션과 마찬가지로 화면 보기용일 뿐이며, 실제 3D 출력물이나 파일 내 색상, 내보내기 결과에는 영향을 주지 않습니다.
- **{{ui:inspector.multicolor}}:** 그룹 또는 묶음에 사용하며 [[Shift]]+[[M]] 단축키로 전환합니다. 켜면 그룹의 각 파트가 고유한 색상으로 표시되며, 구멍으로 잘려 하나의 바디가 된 그룹에서도 적용됩니다(구멍이 깎고 남긴 내벽은 구멍이 뚫린 바디의 색상을 따릅니다). 그룹의 두 파트가 같은 높이로 맞닿아 겹치는 부분에서는 개체 목록의 더 위쪽에 있는 파트의 색상이 표시되고, 묶음에서는 그 자리에 더 작은 파트가 보입니다. 그룹에 단일 색상을 지정하면 이 스위치가 꺼지고 그룹 전체가 한 색으로 칠해지지만, 각 파트의 원래 색상은 내부적으로 유지되므로 다시 스위치를 켜면 원래 색상으로 돌아옵니다. 묶음(Bundle)은 처음부터 이 옵션이 켜져 있으며, 끄면 한 가지 색상으로 표시되고 내보내집니다. 솔리드만으로 새로 만든 그룹은 처음에 꺼진 상태로 시작해 하나의 바디처럼 보이며, 기존에 만든 그룹은 파트 색상을 계속 유지합니다. 그룹에서 이 옵션을 한 번 켜면 그 이후로 만드는 그룹도 계속 켜진 상태로 시작하며, 다시 끌 때까지 브라우저가 이 선택을 기억합니다. 3MF로 내보낼 때는 각 파트의 색상이 그대로 유지되어 슬라이서에서 필라멘트별로 매핑할 수 있으며, OBJ는 꼭짓점에 색상을 저장하므로 색상 경계가 다소 거칠게 표현될 수 있습니다. 스위치 아래의 {{ui:inspector.partColors}} 목록에는 그룹이나 묶음의 솔리드 파트가 색상 견본과 함께 표시됩니다(파트가 12개를 넘으면 목록이 나타나지 않습니다. 구멍은 제외되며 하나의 메시로 합쳐진 그룹에는 표시되지 않습니다). 견본을 클릭하면 그룹을 풀지 않고도 해당 파트만 색상을 바꿀 수 있으며, 실행 취소 시 하나의 단계로 처리됩니다. 여러 색의 {{ui:editor.tool.bundle}}을 가져온 바디나 구멍과 함께 그룹으로 묶어도 색이 유지됩니다. 그룹은 스위치가 켜진 상태로 시작합니다. 색칠된 바디가 들어 있는 그룹도 마찬가지입니다.
- **{{ui:inspector.properties}}:** 도형의 치수와 고유 속성을 설정합니다. 원기둥의 경우 지름, 높이, 면의 수 등이 여기에 있습니다. 원형 파이프나 링에서는 {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}}(정해진 크기의 축에 끼우는 부싱 제작 등에 유용) 및 벽 두께 중 두 가지를 입력하면 나머지 하나가 자동 계산됩니다. 마지막으로 입력한 값이 고정되고 세 번째 값이 따라 변합니다. 예를 들어 벽 두께를 1 mm로 입력한 뒤 바깥지름을 30 mm로 입력하면 안쪽지름이 28 mm가 됩니다. 아직 값을 직접 입력하지 않은 상태에서는 바깥지름을 바꾸면 구멍 크기를 유지한 채 벽 두께가 변하고, 안쪽지름을 바꾸면 바깥지름을 유지한 채 벽 두께가 변하며, 구멍이 파이프보다 넓어지면 벽 두께만큼 바깥지름이 함께 커집니다. 파이프의 길이는 높이 값으로 조절합니다. 측면 핸들을 끌어 정원이 아니게 된 파이프는 단일 바깥지름 대신 길이와 너비 항목이 나타나며, 이때는 너비를 바꿔도 벽 두께가 유지됩니다. {{ui:prop.bentTubeProfile}} 및 {{ui:prop.bentTubeInnerProfile}}에서는 {{ui:shape.bentTube}}와 마찬가지로 직선 파이프에도 바깥쪽이나 안쪽에 {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} 또는 {{ui:bentTube.profileOctagon}}(마주 보는 면 사이의 거리 기준)을 적용하거나 {{ui:bentTube.innerNone}}을 선택해 속이 찬 막대로 만들 수 있습니다. 이때도 튜브보다 큰 안쪽 치수를 입력하면 벽 두께는 그대로 두고 튜브가 커집니다. 기어는 톱니 수, 스프링은 감긴 횟수 등을 조절할 수 있습니다. 기본값에서 변경된 속성은 이름 옆에 작은 화살표가 생기며, 이를 클릭하면 실행 취소와 무관하게 그동안의 다른 작업은 건드리지 않고 해당 값만 기본값으로 되돌립니다. 슬라이더를 두 번 클릭해도 동일하게 초기화되며, 이는 작업 공간 설정의 슬라이더에서도 작동합니다. 마우스로 길이 슬라이더를 드래그하면 스냅 간격에 맞춰 움직이므로 높이가 정수 밀리미터 단위로 맞춰집니다(그리드가 꺼져 있거나 짧은 슬라이더에서는 예외). 키보드로 값을 직접 입력하거나 슬라이더에서 방향키를 사용할 때는 정밀한 수치 입력이 가능합니다. 하단의 {{ui:inspector.saveDefaults}} 버튼을 누르면 현재 값들이 이 도형 종류의 초기 기본값으로 저장되며(설정의 {{ui:workspace.shapeDefaults}}와 동일), {{ui:inspector.resetDefaults}} 버튼은 앱의 원래 기본값으로 되돌립니다. {{ui:prop.tubeBoreHole}} 옵션을 켜면 파이프를 그룹화할 때 파이프의 구멍이 실제 구멍(Hole) 역할을 하여, 함께 그룹화된 다른 바디의 벽도 관통해 잘라냅니다. 이를 이용해 두 파이프를 T자 모양으로 연결할 때 내부 통로가 서로 뚫리게 만들 수 있습니다. 구멍이 뚫린 굽은 파이프에도 동일한 스위치가 있습니다. 바깥과 안쪽이 모두 원형인 파이프에서는 {{ui:prop.bellEnd}}으로 한쪽 또는 양쪽 끝을 같은 바깥지름 파이프가 들어가는 소켓으로 넓힐 수 있어요. {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}}(프린터 측정 유격에서 시작)와 안쪽 45° 스토퍼 원뿔이 함께 적용돼요. 소켓을 빌드 플레이트 아래쪽으로 두고 출력하면 45° 원뿔 덕분에 서포트 없이 출력할 수 있고 위쪽 소켓도 출력돼요. 먼저 짧은 시편으로 끼워맞춤을 확인하세요. 출력된 끼워맞춤 연결은 기밀을 보장하지 않아요.
- **{{ui:inspector.makeEllipse}}:** 원기둥에만 나타나는 버튼입니다. 원기둥은 항상 정원 형태를 유지하므로 지름이 하나뿐이고 어느 핸들을 끌어도 가로세로가 함께 변합니다. 타원형으로 만들려면 이 버튼을 클릭해 {{ui:shape.ellipse}} 도형으로 변환하세요. 같은 바디를 유지하면서 길이와 너비를 각각 따로 조절할 수 있게 됩니다. 모따기나 모깎기 또는 벽이 적용된 원기둥, 감싸거나 조각으로 잘라냈거나 그룹화된 원기둥, 또는 이미 메시로 바뀐 원기둥은 이 방식으로 변환할 수 없으므로, 이런 경우에는 처음부터 {{ui:shape.ellipse}} 도형을 사용하세요.
- **{{ui:inspector.taper}}:** 윗면과 아랫면의 크기를 다르게 하여 경사면이나 깔때기 형태를 만듭니다. {{ui:inspector.keepProportions}} 옵션을 켜면 같은 끝단의 길이와 너비가 현재 비율을 유지하며 함께 변하므로 정사각형 윗면이 계속 정사각형으로 유지됩니다. 윗면과 아랫면은 별도로 조절됩니다. 그룹에서는 값이 모든 부품 전체에 적용됩니다. 개별 부품의 값은 {{ui:group.edit}}에서 볼 수 있습니다. 윗면 치수 대신 {{ui:prop.taperAngleWidth}}, {{ui:prop.taperAngleDepth}} 값으로 옆면의 각도를 지정할 수도 있습니다. 0°는 수직입니다. 플러스는 위로 갈수록 넓어지고 마이너스는 좁아집니다. 아랫면은 그대로이고 윗면이 맞춰지며, 나중에 높이를 바꿔도 마찬가지입니다. 윗면 치수를 직접 입력하면 각도가 해제됩니다. 별처럼 변이 비스듬한 윤곽에서는 가장 바깥쪽 점의 각도입니다.
- **{{ui:inspector.twist}}:** 아랫면을 기준으로 윗면을 비틀거나 옆으로 기울여 비틀린 기둥이나 기울어진 탑 형태를 만듭니다. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** 윗면을 한쪽 끝을 향해 비스듬히 내려가게 만듭니다. {{ui:prop.slopeSide}}로 내려갈 방향을 정하고, {{ui:prop.slopeEnd}} 또는 {{ui:prop.slopeAngle}}로 얼마나 낮아질지 설정하며, {{ui:prop.slopeCurve}}로 윗면이 직선(0), 위로 볼록(0보다 큼) 또는 아래로 오목(0보다 작음)하게 이어질지 정합니다. 반대쪽 끝은 바디의 원래 높이를 유지하지만, {{ui:prop.slopeFrom}}을 {{ui:slope.from.middle}}로 설정하면 양쪽 끝이 가운데에서 고르게 내려갑니다. {{ui:prop.sideDrop}}은 양쪽 긴 측면을 낮추며 가운데는 원래 높이를 유지합니다. 설정하고 나면 낮은 쪽 끝 상단에 주황색 점이 나타나며, 높이 핸들처럼 위아래로 드래그해 조절할 수 있습니다. 이를 이용해 길이 방향으로 높이가 낮아지는 지붕, 경사로 또는 비스듬히 잘린 파이프 끝단을 만들 수 있습니다.
- **{{ui:inspector.narrow}}:** 위에서 내려다보았을 때 양쪽 긴 변을 한쪽 끝을 향해 고르게 모아 끝부분이 중앙에 모이게 만듭니다. {{ui:prop.narrowSide}}로 좁아질 방향을 고르고, {{ui:prop.narrowEnd}}로 끝단 너비(0이면 뾰족한 끝이 됨)를 정하며, {{ui:prop.narrowStart}}로 길이 중 어느 지점부터 좁아지기 시작할지(0 %는 넓은 쪽 끝, 50 %는 중간) 설정합니다. {{ui:prop.slopeCurve}}는 측면이 직선(0)인지, 뱃머리처럼 바깥으로 둥글게 나오는지(0보다 큼), 안으로 오목하게 들어가는지(0보다 작음) 결정합니다. 좁아지는 쪽 측면에는 좌우로 움직일 수 있는 주황색 점이 표시됩니다. {{ui:inspector.slope}} 기능과 함께 사용하면 높이가 낮아지면서 동시에 폭이 좁아지는 뱃머리나 용마루 형태를 만들 수 있습니다.

![상자 두 개입니다. 파란 상자는 윗면이 앞쪽으로 내려가고, 주황색 상자는 양쪽 끝으로 갈수록 좁아집니다.](shot:slope-and-narrow)

![주황색 블록, 파란색 핀, 그리고 구멍을 그룹화해 하나의 바디로 자른 모습. 멀티컬러를 켜면 핀은 파란색을, 블록은 주황색을 유지하며 구멍으로 파인 벽면은 블록의 색상을 따릅니다.](shot:group-multicolor)

테이퍼와 비틀기는 대부분의 기본 도형에서 작동합니다. 기어, 나사산, 스프링, Gridfinity, 경첩, 각뿔, 굽은 파이프, 물방울 구멍, 포트 구멍, 나사 머리 구멍 도구, 꽃병, 로프트, 네임택 및 눈금자 같은 특수 도형은 제외됩니다. 이들은 고유한 규격 치수를 갖거나 각뿔처럼 이미 고유의 꼭대기 형태를 가지고 있기 때문입니다.

![윗반지름과 높이를 변경한 원뿔: 각 항목 옆의 작은 화살표로 값을 되돌릴 수 있고, 하단의 두 버튼으로 도형의 기본값을 저장하거나 초기화할 수 있습니다.](shot:property-reset)

설정 이름 옆의 작은 **i**({{ui:inspector.showExplanation}})는 그 설정의 설명을 열고 다시 닫습니다. 그래서 설명은 필요할 때까지 방해가 되지 않습니다. 이 가이드에서 설정 아래의 줄이나 안내 문구라고 하면 이 설명을 가리킵니다. Gridfinity 빈은 크기, 벽, 바닥, 손가락 홈을 위에 두고 나머지는 제목을 눌러 여는 그룹으로 접어 둡니다: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}}, {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} 버튼은 이 도형에서 바꾼 치수, 설정 및 색상을 같은 종류의 새 도형을 추가할 때의 초기값으로 저장합니다. 예를 들어 원기둥을 초록색으로 칠하고 이 버튼을 누르면, 그 이후로 추가하는 모든 원기둥은 초록색으로 나타나며 다른 종류의 도형은 각자의 색상을 유지합니다. {{ui:inspector.resetDefaults}} 버튼은 해당 도형 종류를 앱의 원래 기본 상태로 되돌립니다. 고유 기본값이 저장된 도형 종류는 설정의 {{ui:workspace.shapeDefaults}} 항목에 표시됩니다. 개요 화면에서 새 디자인을 시작할 때도 이 기본값이 적용되며, 설정 값은 이 브라우저에 저장됩니다.

테이퍼나 기울이기를 적용한 상자, 원기둥, 타원, 다각형, 파이프, 링, 캡슐, 별, 하트, 초승달, 부채꼴, 벌집, 창틀, 도브테일, 상하단 모서리가 둥글지 않은 둥근 상자, 그리고 직선 및 원형 널링(모따기된 끝단도 함께 좁아짐)은 정밀 형상을 유지합니다. 따라서 일반 도형과 마찬가지로 모따기와 모깎기를 적용할 수 있고 STEP 내보내기에도 그대로 기록됩니다. 비틀기를 적용한 도형 역시 마찬가지로 단면이 올라가면서 정밀하게 회전하며 측면이 아래에서 위로 고르게 감겨 올라갑니다.

{{ui:inspector.slope}} 기능은 상자, 둥근 상자, 원기둥, 타원, 다각형, 파이프, 링, 쐐기 및 둥근 지붕에서 사용할 수 있습니다. 쐐기와 둥근 지붕은 깊이 방향으로 놓여 있으므로 앞쪽이나 뒤쪽으로만 기울일 수 있습니다. 경사가 적용된 바디는 정밀 형상을 유지하므로 일반 도형처럼 모따기, 모깎기 및 STEP 내보내기가 가능합니다. 단, 경사를 테이퍼·비틀기·기울이기와 함께 사용한 경우, 가운데에서 시작하는 경사, 낮춘 양옆, 원기둥 조각, 또는 낮은 쪽 끝에 상하단 둥글기를 넣을 공간이 너무 적게 남는 둥근 상자는 표시용 메시 형태로 유지됩니다.

{{ui:inspector.narrow}} 기능은 좁힐 때 길이 방향과 가로 방향 벽 두께가 달라지는 파이프와 링을 제외한 동일한 도형들에서 지원됩니다. 좁히기를 적용한 상자와 좁히기나 경사(또는 둘 다)를 적용한 쐐기 및 둥근 지붕도 정밀 형상을 유지합니다. 현재 좁히기를 적용한 원기둥, 타원, 다각형, 둥근 상자와 경사 및 좁히기를 동시에 적용한 상자는 표시용 메시로 생성되므로, 이 경우에는 정밀 바디가 아닌 해당 메시를 기준으로 모따기, 모깎기 및 STEP 내보내기가 수행됩니다.

마우스로 드래그하는 것보다 숫자를 직접 입력하는 편이 더 정확합니다. 모든 숫자 입력란에는 일반 숫자를 입력할 수 있으며, 길이는 밀리미터로 읽습니다. 너비, 길이, 높이, 지름에는 백분율도 입력할 수 있어, 40 mm 너비 입력란에 "50 %"를 입력하면 20 mm가 됩니다. 백분율은 단독으로 쓰거나 괄호 뒤("(40+10) %")에 붙입니다. "10+10 %"는 10.1을 뜻하는지 11을 뜻하는지 모호하므로 인식하지 않습니다. 크기를 10분의 1만큼 키우려면 "110 %" 또는 "10*1.1"을 입력합니다. 사칙연산 계산도 가능합니다. "15*3", "120-2*4", "(40+2)/2"를 입력하면 각각 45, 112, 21로 계산되며 `*` 대신 `x`를 써도 됩니다. 길이는 단위와 함께 입력하거나 붙여 넣을 수도 있습니다. "25 mm", "2.5 cm", "5/8 in", "1 ft 2 in"는 입력란의 단위로 환산되며 "1 in + 3 mm"처럼 계산식 안에서도 쓸 수 있습니다. 단위가 없는 숫자는 입력란의 단위로 읽습니다. 입력란은 속성 패널과 선택된 바디 주위의 치수 상자 모두에서 수식을 기억합니다. 실제 값이 수식 결과와 여전히 일치한다면 나중에 다시 클릭했을 때 숫자 대신 수식이 나타나므로 "(140+2)/2"를 "(40+6)/2"처럼 제자리에서 바로 수정할 수 있습니다. 핸들로 도형을 드래그하거나 크기를 조절해 수식과 맞지 않게 되면 입력란에는 다시 숫자만 표시됩니다. 숫자 입력란을 클릭한 상태에서 마우스 휠이나 [[↑]], [[↓]] 키를 누르면 한 단계씩 값이 바뀌며, [[Shift]]를 누르면 큰 단위로, [[Alt]]를 누르면 미세 단위로 바뀝니다. 크기나 위치 입력란에서는 [[Shift]] 키가 스냅 그리드 간격만큼(그리드가 꺼진 경우 10단계) 값을 움직입니다. 입력란을 클릭하지 않고도 조절할 수 있습니다. "너비" 같은 속성 이름 위에서 마우스 버튼을 누른 채 좌우로 드래그하면 값이 변하며, 휠을 사용할 때와 동일한 보조 키가 작동합니다. 설정의 {{ui:workspace.measurement}}에서 {{ui:workspace.showFieldStepButtons}}를 켜면 속성의 숫자 입력란과 도구 창의 슬라이더 옆에 − 및 + 버튼이 표시됩니다({{ui:workspace.simpleMode}}에서는 항상 표시). 클릭 한 번으로 길이는 0.1 mm씩, 각도나 개수 같은 다른 항목은 각자의 한 단계씩 바뀝니다. 버튼을 길게 누르면 계속 바뀌며, 실행 취소 한 번으로 누르고 있던 변화가 모두 되돌아갑니다. [[Shift]], [[Ctrl]], [[Alt]]는 화살표 키와 같이 단계를 조절합니다. 도구 창에서 여러 선택지 중 하나인 버튼에 포커스가 있을 때 화살표 키를 누르면 다음 선택지가 선택되고, 바디는 제자리에 있습니다.

### 색상 선택

바디의 속성에서 {{ui:inspector.solid}} 버튼을 클릭하면 {{ui:inspector.color}} 제목의 색상 카드가 열립니다. 맨 위에는 현재 바디 색상의 16진수(HEX) 코드가 표시됩니다. 이곳을 클릭해 `#5EBDDB` 같은 색상 코드(`5ebddb`나 짧은 형식인 `#5bd`도 가능)를 입력하거나 붙여넣고 [[Enter]]를 누르면 해당 색상이 적용됩니다. 여러 바디를 선택한 상태라면 모두에게 적용됩니다. [[Esc]]를 누르면 이전 색상이 유지됩니다. 그 아래에는 기본 색상 팔레트가 있어 클릭 한 번으로 바디를 칠하고 카드를 닫을 수 있습니다. 팔레트나 저장된 색상, 최근 색상의 견본에 포인터를 올리면 클릭하기 전까지 바디를 바꾸지 않고 뷰에서 해당 색상을 미리 볼 수 있습니다.

{{ui:inspector.custom}} 버튼을 누르면 브라우저의 색상 선택기가 열려 원하는 색상을 직접 고를 수 있습니다. 제공되는 기능은 브라우저마다 다릅니다. Chrome과 Edge에서는 색상 영역, 색상(Hue) 슬라이더, 화면 어디에서나 색상을 추출할 수 있는 스포이드, 그리고 화살표로 전환할 수 있는 HEX·RGB·HSL 수치 입력란을 제공합니다. 선택기를 닫거나 바깥쪽을 클릭하면 색상이 반영됩니다.

이렇게 직접 조합한 색상은 이후 {{ui:inspector.recentColors}} 아래에 최근 8개까지 보관됩니다. {{ui:inspector.keptColors}} 행의 핀 아이콘을 누르면 고른 색상을 영구히 고정할 수 있습니다. 별도의 행에 보관되어 새 색상이 추가되어도 밀려나지 않으며, 같은 핀을 다시 누르면 해제됩니다. 이 브라우저에 최대 21개의 색상을 고정할 수 있습니다. 핀 기능은 사용자 지정 색상용이며, 기본 팔레트 색상은 항상 그 자리에 있습니다. 서로 다른 색상을 가진 여러 도형을 선택했거나 구멍을 선택한 경우에는 고정할 단일 색상이 없으므로 적용되지 않습니다.

설정의 작업 영역 색상에는 색상 영역, 기본 색상 한 줄 및 16진수 입력란으로 구성된 더 간단한 자체 색상 선택기가 있습니다. 자세한 내용은 [화면 설정](chapter:view-and-workplane)을 참고하세요.

## 원은 얼마나 둥근가요? 면의 수

원기둥, 원뿔, 파이프, 타원 또는 구멍 같은 둥근 도형에는 속성에 {{ui:prop.sidesFollowSize}} 스위치와 {{ui:prop.sides}} 슬라이더가 있습니다. {{ui:shape.torus}} 도형에는 링 둘레를 결정하는 {{ui:prop.torusSides}} 슬라이더와 파이프 단면을 결정하는 {{ui:prop.torusSteps}} 슬라이더 두 개가 있습니다. 여기서도 사용자가 직접 값을 고정하기 전까지는 크기에 맞춰 면 수가 따라 변하므로 큰 토러스에서도 각진 면이 보이지 않습니다. 이렇게 작동하는 이유는 화면 표시와 STL, 3MF, OBJ 내보내기에서 layerling이 원을 수많은 작은 직선 변으로 이루어진 다각형으로 그리기 때문입니다. 변(면)이 많을수록 매끄러워지지만 삼각형 개수도 그만큼 늘어납니다.

![두 개의 원기둥: 주황색은 8면뿐이고 파란색은 매끄럽습니다. 설정에 '면 수' 슬라이더가 있습니다.](shot:side-count)

{{ui:prop.torusTube}} 값은 위에서 보았을 때 파이프가 얼마나 굵은지 정합니다. 높이는 파이프를 위아래로 누르거나 늘릴 뿐이므로 납작한 링도 가운데 구멍이 유지되며, 파이프 두께가 전체 크기의 절반이 되면 구멍이 닫힙니다. 그보다 더 두꺼워지면 파이프가 링보다 넓어져 바깥쪽은 둥글게 유지되면서 구멍이 있던 위아래 중앙에 보조개처럼 오목한 자국이 남고, 전체 크기와 같아지면 구 모양이 됩니다. 핸들을 드래그하면 파이프 두께도 함께 비례하여 커집니다. 파이프 두께와 토러스의 높이가 정확히 같은 토러스만 모따기, 모깎기 및 STEP 내보내기가 가능한 정밀 바디로 유지됩니다.

{{ui:prop.torusAngle}}(1~360°)는 파이프의 일부만 남깁니다. 틈은 위에서 열리고 양쪽으로 똑같이 아래로 넓어지므로 180°에서는 윗면이 평평한 아래쪽 절반이 남습니다. 바닥은 항상 남으므로 토러스는 판 위에 놓입니다. {{ui:prop.torusRingAngle}}는 위에서 보았을 때 12시 방향에서 시계 방향으로 링의 일부만 남기며 양 끝은 평평합니다. 두 각도는 함께 쓸 수 있습니다. {{ui:prop.torusHollow}}를 켜면 튜브처럼 파이프 속이 비고, 벽 두께는 {{ui:prop.torusWall}}로 정합니다(처음에는 1 mm, 파이프 속이 차 있으면 회색).

**면의 수가 중요한 경우**

- **슬라이서용 파일(STL, 3MF, OBJ)로 내보낼 때:** 면의 수가 적은 원기둥은 슬라이서에서도 다각형으로 출력됩니다.
- **바디와 구멍을 결합할 때:** 면의 수가 적은 구멍으로 깎아낸 구멍은 완성된 부품에서도 각지게 남습니다. 나사 구멍도 마찬가지입니다.
- **화면 표시 성능:** 매우 세밀하게 분할된 도형이 아주 많으면 에디터 속도가 느려질 수 있습니다.

**면의 수가 중요하지 않은 경우**

- **STEP 내보내기:** 다각형이 아닌 정밀한 원형 형상 그대로 저장합니다.
- **모따기와 모깎기({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}):** 도형이 원형으로 간주되는 동안에는 면의 수가 중요하지 않습니다. 면의 수를 따로 정하지 않았거나, 도형별 기본값 이상이거나, 다각형과 실제 원의 오차가 {{value:EXACT_ROUND_TOLERANCE}} mm 이하일 때 원형으로 취급됩니다. 기본 기준값은 원기둥·타원·파이프·원뿔 {{value:ROUND_FROM_SIDES}}면, {{ui:shape.roundRoof}} {{value:ROUND_FROM_ROOF_SIDES}}면, {{ui:shape.sphere}} {{value:ROUND_FROM_SPHERE_STEPS}}단계, {{ui:shape.halfSphere}} 및 {{ui:shape.paraboloid}} {{value:ROUND_FROM_HALF_SPHERE_STEPS}}단계, {{ui:shape.torus}} {{value:ROUND_FROM_TORUS_SIDES}}면 및 {{value:ROUND_FROM_TORUS_STEPS}}단계이며, 둥근 {{ui:shape.bentTube}} 도형은 {{ui:prop.quality}} 값 {{value:ROUND_FROM_BENT_TUBE_QUALITY}}입니다.
- **나사산, 스프링, 헬리컬 또는 헤링본 기어:** 모서리 도구와 STEP 내보내기는 항상 정밀 바디를 기준으로 작동하며, {{ui:prop.quality}} 값은 화면에 얼마나 매끄럽게 그릴지만 결정합니다.

**다시 중요해지는 경우**

- **면의 수가 적은 도형에 모따기나 모깎기를 할 때:** 면의 수를 기본 기준값보다 낮게 설정하면 모서리 도구는 화면에 그려진 각진 형상을 그대로 사용합니다. 예를 들어 6면 원기둥은 육각 기둥으로 취급되어 여섯 개의 모서리를 따라 모깎기가 적용됩니다. 이를 응용해 모서리가 둥근 너트 홈 등을 쉽게 만들 수 있습니다. 매끄러운 원형을 원한다면 {{ui:prop.sidesFollowSize}} 옵션을 켜 두세요.

**사용 권장 방법**

- **{{ui:prop.sidesFollowSize}} 옵션을 켜 두세요.** 그러면 layerling이 지름에 맞춰 다각형과 실제 원의 오차가 {{value:ROUND_DEVIATION_TOLERANCE}} mm 이하가 되도록 면의 수를 자동 선택합니다. 이는 3D 프린터의 해상도보다 훨씬 정밀한 수준입니다. 작은 도형도 최소 {{value:MIN_AUTOMATIC_SIDES}}면이 적용되며 큰 도형에는 더 많은 면이 적용됩니다.
- **면의 수를 줄여야 할 때:** 의도적으로 다각형을 만들거나(물론 이를 위해 {{ui:shape.polygon}} 도형이 따로 있습니다), 아주 많은 원형 도형 때문에 에디터가 느려졌을 때 줄여서 사용하세요.
- **면의 수를 늘려야 할 때:** 거의 필요하지 않습니다. 매우 큰 원형 부품의 STL 파일에서 각진 면이 눈에 띌 때만 높여 주세요.
- **모서리 도구로만 다듬거나 STEP 파일로 내보낼 부품이라면** 면의 수는 신경 쓰지 않으셔도 됩니다.

## 핸들 조작하기

설정 패널 외에도 도형 자체에 붙어 있는 핸들로 직접 크기를 조절하고 움직일 수 있습니다.

- **모서리와 가장자리 핸들**은 도형을 키우거나 줄입니다. 반대쪽 모서리를 넘어설 때까지 계속 드래그하면 그 반대편 방향으로 도형이 자라납니다. 윗면의 핸들 역시 바닥면 아래쪽으로 내리면 아래 방향으로 자랍니다. 모서리를 드래그할 때 [[Shift]]를 누르면 가로, 세로, 높이가 비율을 유지하며 함께 변하며, [[Alt]]를 누르면 반대쪽 모서리가 아닌 중심을 기준으로 크기가 변합니다. 키보드가 없거나 키를 누르고 있기 번거롭다면 속성 맨 위의 {{ui:inspector.keepProportions}} 옵션을 켜세요. 그러면 모서리를 끌 때 항상 비율이 유지되며, 가로·세로·높이 중 하나에 숫자를 입력해도 나머지 두 치수가 같은 배율로 바뀝니다. 이 설정은 계속 기억됩니다. 켜 두면 변 가운데의 핸들과 윗면의 핸들도 다른 두 치수를 함께 바꿉니다.
- 속성에서 {{ui:inspector.growFromCenter}}를 켜 두면 슬라이더, 마우스 휠, 입력한 숫자, 핸들 어느 쪽으로 크기를 바꿔도 [[Alt]]를 누르지 않아도 모양의 중심이 제자리에 남습니다. 이 설정은 기억됩니다.
- 도형 **위의 파란색 화살표**는 도형을 위로 올리거나 아래로 내립니다. 처음부터 [[Alt]]를 누른 채 드래그하면 손을 뗀 위치에 복제본이 만들어지므로 부품을 쌓아 올릴 때 편리합니다. **윗면의 사각형 핸들**은 높이를 조절합니다. 아랫면 가운데에도 핸들이 있어, 윗면은 그대로 두고 바닥을 움직입니다. 얇은 바디이거나 바로 위에서 볼 때처럼 자리가 없으면 표시되지 않습니다. 하나의 축만 조절하는 핸들은 곡선 회전 화살표와 마찬가지로 해당 축의 색상을 띱니다. 즉 측면 중간 핸들은 너비(빨강)와 깊이(초록), 상단 핸들은 높이(파랑)이며, 두 치수를 함께 바꾸는 모서리 핸들은 흰색입니다.
- **윗면의 빨간색 및 초록색 화살표**는 도형을 X축 또는 Y축 방향으로만 이동시킵니다. 자유 드래그 시 도형이 멀리 튀어나가기 쉬운 낮은 시점에서도 마우스를 따라 지정된 축으로만 정확히 움직입니다. 일반 드래그처럼 다른 도형에 스냅되며, 이동한 후에는 이동 거리 수치를 클릭해 정확한 값을 입력할 수 있습니다. 처음부터 [[Alt]]를 누른 채 끌면 파란색 화살표와 마찬가지로 원래 도형은 제자리에 남고 복제본만 이동하며, [[Alt]]를 누르고 있는 동안에는 스냅도 해제됩니다. 이 화살표들이 거슬린다면 설정에서 {{ui:workspace.showSlideArrows}} 옵션을 끌 수 있습니다.
- 윗면의 가운데가 화면 밖으로 나갈 만큼 가까이 확대하면 이 두 화살표와 파란색 화살표가 함께 따라옵니다. 도형에서 아직 보이는 부분 위에 모여 있으므로 축소하지 않고도 도형을 옮길 수 있습니다. 크기 조절 핸들과 회전 화살표는 제자리에 그대로 있습니다.
- **곡선 화살표**는 도형을 회전시킵니다. 처음부터 [[Alt]] 키를 누른 채 돌리면 원래 도형은 그대로 남고 복사본만 회전하므로, 막대와 90° 돌린 복사본으로 십자 모양을 만들 수 있습니다.
- 도형 옆에 표시되는 **치수 숫자**를 클릭하면 원하는 값을 직접 입력할 수 있는 입력란이 열립니다. [[Enter]]를 누르면 드래그할 때와 마찬가지로 숫자 반대편 모서리를 기준으로 크기가 변하며, [[Alt]]+[[Enter]]를 누르면 중심을 기준으로 양쪽으로 커지므로 다른 도형과 맞춰 놓은 정렬이 흐트러지지 않습니다. 속성에서 {{ui:inspector.keepProportions}} 옵션을 켰거나 [[Shift]]+[[Enter]]를 누르면 나머지 두 치수도 같은 비율로 따라 변합니다. [[Alt]] 없이는 바닥면이 고정된 채 위로만 높이가 커지지만, [[Alt]]+[[Enter]]를 누르면 위아래로도 중심이 유지되므로 파이프를 관통하는 구멍처럼 옆으로 누운 도형도 중심 위치를 잃지 않습니다. 오른쪽 속성 패널의 입력란은 보조 키 없이도 가로세로 중심을 유지하며, [[Alt]]+[[Enter]] 시 높이 중심까지 유지하고 [[Shift]]+[[Enter]] 시 전체 비율을 함께 조절합니다. 바로 전에 도형 자체의 크기 핸들이나 치수 숫자를 사용했다면, 이 입력란에서도 그 반대쪽이 제자리에 고정됩니다. 옆으로 눕힌 원기둥, 파이프, 원뿔, 타원 같은 둥근 도형의 지름은 이 칸에서 키 없이도 축을 중심으로 커집니다. 플레이트 위에 놓여 있으면 그대로 플레이트 위에 남습니다. [[Tab]]을 누르면 현재 숫자를 적용하고 다음 치수(너비, 깊이, 높이 순)로 넘어가며, [[Shift]]+[[Tab]]은 이전 치수로 돌아갑니다. 속성 패널의 입력란을 클릭한 상태에서는 마우스 휠로도 값을 바꿀 수 있습니다. 한 눈금마다 기본 1단위씩 변하고, [[Shift]]를 누르면 10배(크기·위치 입력란에서는 스냅 그리드 간격), [[Ctrl]]을 누르면 1/10, [[Alt]]를 누르면 1/100 단위로 변합니다. 입력란을 클릭하지 않은 상태에서는 마우스 휠이 패널 스크롤로 작동합니다.
- 핸들을 잡고 있는 동안에는 마우스 휠이 확대/축소 대신 도형을 조금 키우거나 줄입니다. 한 눈금에 0.01 mm, [[Shift]]를 누르면 0.1 mm입니다. 곡선 화살표는 한 눈금에 0.1° 회전하고, 드래그 중인 바디는 움직이는 방향으로 한 단계 더 나아갑니다. 휠로 더한 값은 손을 뗄 때까지 유지됩니다. 이 단계는 설정의 {{ui:workspace.measurement}}에서 정할 수 있으며, 길이 입력란에 쓸 고정 단계도 그곳에서 정합니다.
- 드래그하지 않고 **모서리 핸들을 한 번 클릭**하면 너비와 깊이 입력란이 함께 열립니다. 첫 번째 값을 입력하고 [[Tab]]으로 두 번째 값으로 넘어간 뒤 [[Enter]]를 누르면 둘 다 적용됩니다. [[Esc]]는 취소입니다.
- 핸들이나 치수 숫자에 마우스를 올리거나 드래그 또는 입력하는 동안 오른쪽 속성 패널에서 그에 해당하는 입력란에 주황색 테두리가 표시되어 어떤 값을 바꾸고 있는지 바로 알 수 있습니다. 해당 입력란이 있는 카드가 접혀 있다면 카드 제목에 테두리가 표시됩니다. 핸들을 잡거나 치수 숫자를 열면 속성 패널이 해당 입력란 위치로 자동 스크롤되지만 키보드 포커스는 여전히 도형에 유지됩니다. 드래그하지 않고 상단 핸들이나 가장자리 핸들, X·Y 화살표를 클릭하면 해당 입력란으로 커서가 들어가 숫자가 선택됩니다. 이때 [[↑]] 및 [[↓]] 방향키로 값을 바꿀 수 있으며 마우스 휠과 마찬가지로 [[Shift]], [[Ctrl]], [[Alt]] 키로 조절 단위를 바꿀 수 있습니다. [[Esc]]를 누르거나 작업 화면 빈 곳을 클릭하면 키보드 제어권이 다시 도형으로 돌아옵니다. 둥글리기, 경사, 좁히기를 정하는 바디 위의 점도 같은 방식으로 해당 입력란으로 이어집니다.

![선택한 상자의 핸들: 모서리와 가장자리, 위쪽 화살표, 윗면의 빨간색·초록색 화살표, 곡선 화살표, 모양 옆의 숫자.](shot:handles)

{{ui:editor.tool.layFlat}} 등으로 도형을 직각(90°) 단위로 회전시켜 옆으로 눕히면, 속성 패널의 입력란 이름도 현재 실제로 뻗어 있는 방향에 맞춰 바뀝니다. 즉 위로 솟은 방향이 {{ui:prop.height}}, X축 방향이 {{ui:prop.width}}, Y축 방향이 {{ui:prop.length}}가 됩니다. 다만 카운터싱크의 머리 지름처럼 고유의 명칭을 가진 항목은 원래 이름을 유지합니다. 따라서 누운 도형의 높이를 입력하면 수직 방향 치수가 바뀌며 바닥면은 빌드 플레이트 위에 그대로 붙어 있습니다. 플레이트나 수평 작업 평면 위에 눕혀진 도형의 핸들 역시 바르게 서서 작동하므로, 위쪽 핸들은 위로 끌어올리고 아래쪽 핸들은 작업 평면을 따라 놓인 치수를 도형 원래 축과 무관하게 조절합니다. 직각이 아닌 다른 각도로 기울어진 도형은 입력란에 도형 자체의 치수를 표시하며 그 아래에 안내 문구가 뜹니다. 그 밑에는 기울어진 도형이 공간에서 실제로 차지하는 전체 높이 등을 읽을 수 있도록 전체 크기(읽기 전용)도 함께 표시됩니다.

핸들로는 빌드 플레이트 크기(최소 가로세로 220 mm)까지 도형을 늘릴 수 있습니다. 속성 패널에 숫자를 직접 입력하면 그보다 더 크게 만들 수 있으며, 이렇게 커진 도형을 핸들로 다시 잡아도 원래 제한 크기로 줄어들지 않습니다. 도형별 최대 크기 제한은 설정의 {{ui:workspace.shapeDefaults}} 아래 {{ui:workspace.customLimit}}에서 직접 정할 수 있습니다.

## 키보드로 이동하기

마우스 없이 키보드로도 조작할 수 있습니다. 방향키를 누르면 선택 항목이 한 스냅 간격(그리드가 꺼져 있을 때는 0.01 mm)씩 이동하며, [[Shift]]를 누르면 5배로 이동합니다. 설정의 {{ui:workspace.workplane}} 아래에서 {{ui:workspace.gridMajorEvery}} 옵션을 {{ui:workspace.gridMajorSteps|10}}으로 설정하면 Tinkercad처럼 다음 굵은 눈금선까지의 거리인 10단계씩 이동합니다. [[Alt]]를 누르면 한 단계의 5분의 1씩 이동합니다. 이동 방향은 현재 시점을 따르므로 빌드 플레이트를 돌려 보아도 [[→]] 키는 화면 오른쪽으로, [[↑]] 키는 화면 안쪽(멀어지는 방향)으로 움직입니다. 도형을 화면 밖으로 밀어내면 시점도 함께 따라갑니다. **[[Ctrl]]+[[↑]] 및 [[Ctrl]]+[[↓]] 키는 선택한 도형을 올리고 내립니다.** 작업 평면에 수직인 방향(빌드 플레이트에서는 곧장 위아래)으로 움직이며 현재 시점의 영향을 받지 않습니다.

회전하거나 기울어진 도형도 기본적으로 이처럼 그리드 축을 따라 움직입니다. 대신 [[J]] 키를 누른 채 방향키를 누르면 도형 자체의 축을 따라 움직이므로 기울어진 도형이 경사 방향을 따라 위아래로 미끄러지듯 움직이며, [[J]]+[[Ctrl]]+[[↑]] 키를 누르면 도형 자체의 위쪽 방향으로 올라갑니다([[Ctrl]]+[[J]]는 브라우저의 다운로드 창을 열기 때문에 반드시 [[J]]를 먼저 누르세요). [[J]] 키는 마우스로 드래그하는 도중이나 빨강·초록·상하 이동 핸들을 사용할 때도 작동하며, 누르는 즉시 핸들 방향이 도형 축으로 회전합니다. 이때 분홍색 정렬 보조선은 같은 방향으로 회전된 도형 및 기준점하고만 정렬을 맞춥니다. 회전 상태가 메시에 구워져(baked) 적용된 파트는 회전되지 않은 도형으로 간주됩니다. 설정의 {{ui:workspace.controls}} 아래에서 {{ui:workspace.moveAlongShapeAxes}} 옵션을 켜면 도형 축 기준 이동이 기본값이 되고 [[J]] 키가 그리드 기준 이동으로 바뀝니다. {{ui:workspace.showShapeWorkplaneWhileMoving}} 옵션을 켜면 이렇게 이동하는 동안 도형에 맞춰진 임시 작업 평면이 안내선으로 표시됩니다.

방향키를 연속으로 누르는 동작은 작업 내역에서 하나의 단계로 묶이므로, 1.5초 이내에 다음 키를 이어서 누른 경우 실행 취소를 누르면 한 칸씩이 아니라 연속 이동 전체가 한 번에 되돌려집니다. [[R]] 키는 45° 회전, [[Shift]]+[[R]] 키는 22.5° 회전시키며, [[D]] 키는 선택한 도형을 작업 평면으로 내립니다.

스냅 간격은 에디터 오른쪽 하단에 있으며 언제든지 변경할 수 있습니다.

## 복사 및 복제

리본 메뉴({{ui:editor.group.clipboard}})에 {{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} 및 {{ui:editor.tool.duplicate}} 도구가 있습니다. [[Ctrl]]+[[D]] 단축키는 선택한 도형을 복제합니다. layerling은 복제본을 마지막으로 어떻게 이동하거나 회전시켰는지 기억했다가, 다음 복제 시에도 동일한 변환을 자동으로 반복 적용합니다. 덕분에 키를 몇 번 누르는 것만으로 일렬로 늘어선 구멍이나 계단 형태를 손쉽게 만들 수 있습니다. 여러 파트를 한 번에 선택해도 똑같이 작동하므로, 한 층 전체를 복제해 위로 올린 뒤 [[Ctrl]]+[[D]]를 계속 누르면 같은 간격으로 층이 계속 쌓입니다. 규칙적인 배열을 만들 때는 [선택 및 배치](chapter:select-and-arrange)에서 설명하는 패턴 기능도 사용할 수 있습니다. 복제본의 크기도 조절했다면 Tinkercad처럼 이후의 모든 복제본도 같은 배율로 계속 커지거나 작아집니다. 직접 이름을 지어 준 도형을 복제하면 "거치대 (복사본)", "거치대 (복사본 2)"처럼 이름이 붙어 개체 목록을 알아보기 쉽게 유지하며, layerling이 붙여 준 기본 이름("상자")만 있는 도형은 그 이름을 그대로 유지합니다. 복사본을 이동과 회전을 동시에 하면, 이후의 복사본은 각자의 회전을 기준으로 같은 방식으로 움직여 직선이 아닌 원 위에 놓입니다. [[Alt]]를 누른 채 끌어서 만든 복사본도 마찬가지입니다. 이어서 [[Ctrl]]+[[D]]를 누를 때마다 그 이동이나 회전이 반복됩니다.

> **팁:** 도형이 원하는 크기로 커지지 않는다면 대부분 새 도형 크기 제한 때문입니다. 설정의 {{ui:workspace.shapeDefaults}}에서 각 도형의 시작 크기와 최대 크기를 직접 설정할 수 있습니다.

## 사용자 지정 도형

자주 사용하는 거치대, 손잡이, 베이스 플레이트 등은 {{ui:myShapes.title}}에 저장해 둘 수 있습니다. 이 섹션은 도형 라이브러리 맨 위, {{ui:library.section.basic}} 위에 위치하며 화살표를 눌러 접을 수 있습니다.

1. 하나 이상의 바디, 구멍, 그룹 또는 가져온 모델을 선택합니다.
2. 도형 라이브러리를 열고 {{ui:myShapes.saveSelection}} 버튼을 클릭합니다. 이름을 입력한 뒤 {{ui:common.save}} 버튼을 눌러 확정합니다.
3. 이제 어떤 디자인에서든 해당 타일을 클릭하면 다른 도형처럼 삽입할 수 있습니다. 타일을 작업 평면 위로 직접 드래그해 놓을 수도 있으며, 이 경우 손을 뗀 위치에 놓입니다. 클릭으로 선택하면 다른 도형처럼 마우스 포인터를 따라다니며 다른 바디의 면 위에도 올라가고, 클릭하면 배치되며 [[Esc]]를 누르면 취소됩니다.

여러 바디를 함께 저장했다면 서로 간의 위치 관계를 유지한 채 불러와지며, 이후에도 개별적으로 선택할 수 있습니다. 저장된 바디에 고정해 둔 [메모](chapter:measuring-and-notes)도 함께 저장되어, 삽입 시 닫힌 상태로 해당 바디에 붙어 나옵니다. 빈 공간의 자유 메모나 기준점은 원래 디자인에 남습니다. 타일의 연필 아이콘으로 이름을 바꾸고 휴지통 아이콘으로 확인 후 삭제할 수 있습니다. 이미 디자인에 배치된 도형은 삭제해도 영향을 받지 않습니다.

{{ui:myShapes.title}} 항목들은 개별 디자인 파일과 별도로 이 브라우저에 저장되므로 다음 실행 시에도 그대로 남아 있습니다. 개요 화면의 {{ui:dashboard.backupAll}} 기능은 디자인과 사용자 지정 도형을 함께 백업하며, 백업을 불러오면 둘 다 복원됩니다. 도형만 다른 브라우저로 옮기려면 {{ui:myShapes.backup}}(아래쪽 화살표) 버튼으로 ZIP 파일로 저장한 뒤, 다른 브라우저에서 {{ui:myShapes.load}}(위쪽 화살표) 버튼으로 불러오세요. {{ui:myShapes.load}} 버튼은 단일 `.lyl` 디자인 파일도 가져올 수 있으며, 각 파일이 하나의 도형으로 추가됩니다. 같은 폴더에 같은 이름으로 이미 있는 도형은 중복 추가되지 않습니다.

도형 라이브러리 검색창에 이름을 입력하면 폴더 안에 들어 있는 사용자 지정 도형도 함께 검색되어 기본 라이브러리 결과보다 위쪽에 표시됩니다. 폴더 버튼 옆의 화살표와 A-Z가 그려진 버튼을 누르면 사용자 지정 도형을 저장한 날짜순 대신 이름순으로 정렬할 수 있으며, 한 번 더 클릭하면 원래 순서로 돌아갑니다. 이 정렬 선택은 브라우저에 기억됩니다.

### 폴더

저장한 도형이 많아지면 폴더로 정리하는 것이 좋습니다. {{ui:myShapes.newFolder}}({{ui:myShapes.saveSelection}} 옆의 더하기 표시가 있는 폴더 아이콘)를 누르고 이름을 입력하면 최상위에 폴더가 만들어집니다. 폴더 위에 있는 더하기 표시 폴더 아이콘인 {{ui:myShapes.newSubfolder}}를 누르면 그 폴더 안에 하위 폴더가 만들어집니다. 폴더는 3단계 깊이까지 만들 수 있으며, 3단계 폴더 안에는 도형만 넣을 수 있고 추가 하위 폴더는 만들 수 없습니다. 폴더는 폴더에 속하지 않은 도형들보다 위쪽에 이름순으로 배치되며, 화살표로 열고 닫을 수 있습니다. 폴더 옆의 숫자는 그 폴더와 하위 폴더 안에 들어 있는 전체 도형 개수입니다. 도형을 저장할 때 이름 옆의 목록에서 저장할 폴더를 고를 수 있으며, {{ui:myShapes.noFolder}}를 고르면 최상위에 저장됩니다.

타일 위의 화살표가 있는 폴더 아이콘을 누르면 도형을 다른 폴더로 옮기거나 {{ui:myShapes.noFolder}}를 선택해 바깥으로 꺼낼 수 있습니다. 폴더의 연필 아이콘은 이름 변경, 휴지통 아이콘은 확인 후 폴더와 그 안의 하위 폴더 및 도형을 모두 삭제합니다. 폴더 자체를 다른 폴더로 드래그해 옮길 수는 없으므로 새 위치에 폴더를 만든 뒤 도형들을 옮기세요. 백업 파일에는 폴더 구조도 함께 저장되며, 복원 시 도형들이 원래 폴더 위치로 돌아갑니다.

### 서버의 사용자 지정 도형

[공유 서버 저장소](chapter:files-and-saving)가 켜져 있으면 이 섹션에 {{ui:myShapes.onServer}} 및 {{ui:myShapes.inBrowser}} 두 그룹이 표시됩니다. 도형을 저장할 때 어디에 둘지 선택할 수 있으며 기본값은 서버입니다. 서버에 저장된 도형은 `Custom shapes` 폴더 안에 미리보기 그림이 포함된 개별 `.lyl` 파일로 보관되어 서버에 접속하는 모든 기기에서 바로 사용할 수 있습니다. 서버용 폴더는 `Custom shapes` 폴더 내의 하위 폴더로 생성됩니다. 서버와 브라우저는 각각 별도의 폴더 구조를 가지며, 도형은 자신이 속한 쪽의 폴더 간에만 이동할 수 있습니다. 브라우저 도형 타일의 구름 아이콘을 클릭하면 해당 도형이 서버로 옮겨지며, 이때 브라우저 쪽 사본은 지워져 중복 보관되지 않습니다.

`Custom shapes` 폴더는 개요 화면에도 나타납니다. 일반 디자인처럼 그곳에서 도형을 열어 수정하면 서버의 다른 디자인과 마찬가지로 자동 저장되며, 다음번에 삽입할 때부터 수정된 버전이 들어갑니다. 서버 저장소에는 자체 로그인이 없으므로 해당 서버에 접속하는 모든 사용자가 동일한 도형들을 보게 되지만, 앞단의 로그인 기능이 각 사용자에게 전용 폴더를 부여하는 경우는 예외입니다([오프라인 및 설치](chapter:offline-and-install) 참고).

### 선택 항목으로 새 디자인

= {{ui:dashboard.createDesign}} 현재 디자인을 저장된 상태로 두고 새 빈 디자인을 엽니다. 선택 항목이 있을 때 [[Shift]] 또는 [[Ctrl]]을 누르고 클릭하면 선택한 부품이 새 디자인으로 옮겨집니다.

선택한 부품을 사용자 정의 도형이 아니라 별도의 디자인으로 만들고 싶다면 오른쪽 클릭 메뉴, 개체 목록 제목 표시줄 또는 명령 검색([[Ctrl+K]])에서 {{ui:newFromSelection.command}}을(를) 선택하거나, [[Shift]] 또는 [[Ctrl]] 키를 누른 채 제목 줄이나 집중 모드의 플러스 버튼을 클릭하세요. 이름을 입력하고 확인하면 그룹, 폴더, 작업 공간 설정, 그리드 및 현재 시점을 포함해 선택한 바디만 그대로 담긴 새 디자인이 첨부 파일·메모·기준점 없이 새 기록으로 만들어집니다. 창의 두 옵션으로 다음 동작을 정할 수 있습니다. {{ui:newFromSelection.openRightAway}}는 현재 디자인을 저장하고 같은 탭에서 새 디자인을 열며(플러스 버튼에서 열면 미리 선택됨), {{ui:newFromSelection.removeFromCurrent}}는 새 디자인이 저장된 뒤 복사된 바디를 한 번의 실행 취소 단계로 현재 디자인에서 제거합니다. 둘 다 선택하지 않으면 열려 있는 디자인은 그대로 유지되며 새 디자인은 새 디자인 저장 위치에 생성됩니다.

## 원기둥에 감싸기

컵, 캔 또는 파이프 표면에 무늬, 로고 또는 글자를 두르고 싶으신가요? 먼저 가져온 SVG 파일이나 텍스트처럼 위에서 보았을 때 원하는 모양대로 빌드 플레이트 위에 평평하게 놓으세요. 그런 다음 도형 설정의 {{ui:inspector.wrapCylinder}} 항목에서 원기둥 형태로 감쌀 수 있습니다.

1. {{ui:inspector.wrapCylinder}} 카드를 열고 컵의 바깥지름처럼 기준이 될 원기둥 벽면의 {{ui:inspector.wrapDiameter}} 값을 입력합니다. `63.5`처럼 소수점 첫째 자리(0.1 mm) 단위로도 입력할 수 있습니다.
2. {{ui:inspector.wrapApply}} 버튼을 클릭합니다. 이제 왼쪽에서 오른쪽으로 놓여 있던 형태가 원기둥 둘레를 감싸고, 뒤쪽 가장자리가 위쪽이 되며, 두께만큼 벽면 바깥으로 돌출됩니다.
3. 감싼 도형과 원기둥을 함께 선택하고 좌우 및 앞뒤 중앙 정렬을 맞춥니다. 감싼 도형의 중심이 원기둥의 중심축에 해당하므로 벽면에 정확히 밀착됩니다.

둥근 탑 벽면에 붙일 둥근 지붕처럼 라이브러리에서 꺼낸 모든 바디도 감쌀 수 있습니다. 벽면에서 보일 방향 그대로 둥근 윗부분을 뒤쪽(Y+ 방향)으로 향하게 플레이트에 눕혀 놓기만 하면 됩니다.

음각으로 새기려면 {{ui:inspector.wrapInward}} 옵션을 켜세요. 그러면 두께가 원기둥 벽 안쪽을 향하게 됩니다. 이후 도형을 구멍으로 바꾸고 원기둥과 중앙을 맞춰 그룹화하세요.

모양이 납작한 판이 아니라 키가 큰 세로 바디인가요? {{ui:inspector.wrapStanding}}을 켜세요. 그러면 높이는 벽에서도 높이로 남고, 왼쪽에서 오른쪽은 계속 원기둥을 돌며, 깊이가 두께가 되어 앞면이 벽에서 튀어나옵니다. 끄면 layerling은 바디를 납작한 판으로 보고 높이가 두께가 됩니다.

모양이 고리나 띠처럼 정확히 한 바퀴 돌아야 하나요? {{ui:inspector.wrapFullCircle}}를 켜세요. 그러면 layerling이 모양의 길이에서 지름을 정하고, 양 끝이 이어져 닫힌 고리 하나가 됩니다. 지름을 손으로 입력하면 그 자리에 머리카락만 한 틈이 남습니다.

여러 도형을 함께 감을 수도 있습니다. 예를 들어 리소페인의 색상 층이나 간판의 글자입니다. 모두 선택하고 {{ui:inspector.wrapCylinder}}를 여세요. 공통 축 둘레에 감기며, 각 도형의 색과 위치, 벽과의 거리가 유지됩니다. 실행 취소하면 모두 다시 평평해집니다. 묶음은 먼저 해제해야 합니다.

![함께 감은 하트, 별, 육각형: 하나의 원기둥 벽에 나란히 서 있으며 각 도형의 색이 그대로입니다.](shot:wrap-together)

카드가 열려 있는 동안 투명한 파란색 원기둥이 지름과 도형이 설 자리(도형 뒤)를 보여 줍니다. 슬라이더와 스위치를 따라 움직입니다. 눈으로 보는 도움일 뿐 모델의 일부가 되지 않습니다.

이미 감싸진 도형은 감긴 상태의 메시가 되므로 그 위에 다시 감싸기를 적용할 수 없습니다. 실행 취소로 되돌리거나 평평한 원본 도형을 다른 지름으로 다시 감싸세요.

감싸기 결과물은 가져온 모델과 같은 메시 형태입니다. 따라서 원래 도형의 고유 속성 설정은 사라지므로, 모든 수치 조절을 마친 뒤 맨 마지막에 감싸기를 진행하세요. 실행 취소를 누르면 다시 평평한 상태로 돌아오므로 다른 지름을 시험하려면 실행 취소 후 다시 감싸야 합니다. 도형이 원기둥 한 바퀴를 초과하여 겹치도록 감쌀 수는 없으며, 그럴 경우 layerling이 감쌀 수 있는 최소 지름을 안내해 줍니다.

## 표면 텍스처

미끄럼 방지나 미관을 위해 바디 표면에 홈, 널링, 벌집 무늬 또는 돌기를 입히려면 도형 설정에서 {{ui:inspector.surfaceTexture}} 카드를 여세요. 상단 {{ui:editor.section.surface}} 그룹의 {{ui:inspector.surfaceTexture}} 버튼도 같은 역할을 하며, 선택한 바디의 카드를 열고 닫는 동안 불이 들어옵니다. 다른 카드와 달리 이 카드는 열림 상태가 유지되지 않아 다른 도형을 선택하거나 선택을 해제하면 자동으로 닫힙니다.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![표면 텍스처가 적용된 원기둥 두 개: 벌집과 널링.](shot:surface-texture)

Z 방향으로 층층이 쌓은 복사본(격자나 링 더미 등)은 표면 질감이 아닙니다. {{ui:editor.tool.array}}의 {{ui:array.layers}}로 만듭니다.

1. {{ui:inspector.surfacePattern}}, {{ui:inspector.surfaceSpacing}} 및 {{ui:inspector.surfaceDepth}} 값을 선택합니다. {{ui:inspector.surfaceDirection}} 옵션으로 표면 안으로 팔지 바깥으로 돌출시킬지 정합니다. {{ui:surfaceTexture.bumps}} 패턴의 경우 {{ui:inspector.surfaceBumpShape}}에서 {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}}, {{ui:surfaceTexture.bumpFlat}} 중 돌기 모양을 고를 수 있습니다. {{ui:inspector.surfaceBumpGrid}}에서는 한 줄 걸러 반 간격씩 어긋나게 배치하는 {{ui:surfaceTexture.bumpGridStaggered}} 방식과 격자로 나란히 배치하는 {{ui:surfaceTexture.bumpGridStraight}} 방식 중 선택합니다. 목록에는 패턴이 그룹별로 나뉘어 있습니다: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}}, {{ui:inspector.surfacePatternGroupOwn}}.
2. {{ui:inspector.surfaceProjection}} 아래에서 컵, 손잡이, 노브 같은 둥근 바디에는 {{ui:surfaceTexture.cylinder}} 방식을 선택하세요. 무늬가 {{ui:inspector.surfaceAxis}} 축을 따라 한 바퀴 감싸며, 이음새 없이 깔끔하게 이어지도록 홈이나 칸의 수가 정수로 딱 떨어지게 간격이 미세 조정됩니다. 둥글지 않은 바디에는 {{ui:surfaceTexture.allRound}} 방식이, 위에서 내려다보는 뚜껑이나 판에는 {{ui:surfaceTexture.flatProjection}} 방식이 알맞습니다. {{ui:surfaceTexture.auto}} 상태로 두면 layerling이 형태에 맞게 자동으로 골라 줍니다. 둥근 바디나 상자처럼 똑바로 선 각진 바디에는 {{ui:surfaceTexture.cylinder}} 방식을 적용해 무늬가 외곽선을 따라 모서리를 부드럽게 돌아가며 이음새 없이 이어지고(양각 무늬는 모서리를 감싸며 꺾입니다), 그 외 각진 바디에는 {{ui:surfaceTexture.allRound}} 방식을 적용합니다. 상자에서도 벽돌, 하프팀버, 돌담, 정사각형, 삼각형, 나무껍질, 나뭇결, 균열 무늬에는 {{ui:surfaceTexture.allRound}} 방식을 적용합니다. 구처럼 모든 방향으로 둥근 바디에서는 축을 따라 두른 무늬가 위로 갈수록 눌려 꼭대기에서 별 모양으로 모입니다. {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}}, {{ui:surfaceTexture.topographic}} 무늬에는 대신 {{ui:surfaceTexture.even}} 설정이 있으며, 구나 비슷한 돔 형태 바디에서는 {{ui:surfaceTexture.auto}} 상태에서도 이 방식이 자동으로 선택됩니다. 무늬를 표면 자체에 고르게 분포시켜 위쪽에서도 가운데와 같은 크기가 됩니다. {{ui:inspector.surfaceTopFree}} 값을 0으로 하면 맨 위까지 닿습니다.
3. {{ui:inspector.surfaceApply}} 버튼을 클릭합니다. 큰 바디는 몇 초 정도 걸릴 수 있으며, 처리되는 동안에도 다른 작업을 계속할 수 있습니다.

이 카드는 직전에 만든 텍스처 설정을 기억합니다. 따라서 다음 바디를 선택하면 동일한 패턴과 설정값이 미리 채워져 있어 {{ui:inspector.surfaceApply}} 버튼만 누르면 똑같은 텍스처를 입힐 수 있습니다. 단, 지정한 면, 그린 영역 및 마스크 보조 바디는 해당 바디에 종속된 것이므로 따라오지 않습니다. 기억된 설정은 에디터를 닫거나 새로고침할 때까지 유지되며, 다시 열면 기본 설정으로 초기화됩니다.

텍스처를 계속 쓰려면, 예를 들어 1:87 건물에 늘 쓰는 벽돌을 카드에서 설정하고 그 아래의 {{ui:inspector.saveDefaults}}을 클릭하세요. 그러면 텍스처가 없는 모든 바디가 그 패턴과 모든 설정으로 시작하며, 새 디자인에서도, 새로 고침 후에도 같습니다. 이 브라우저에 저장됩니다. 중간에 만든 텍스처는 편집기를 닫을 때까지 먼저 쓰입니다. {{ui:inspector.resetDefaults}}로 일반 설정으로 돌아갑니다.

이미 텍스처가 있는 바디에 다른 바디의 텍스처를 주려면 서식 복사처럼 하세요. 원하는 텍스처가 있는 바디를 선택하고 {{ui:inspector.surfaceCopy}}을 클릭한 다음, 다른 바디를 선택하고 {{ui:inspector.surfacePaste}}를 클릭합니다. 그 텍스처는 복사한 패턴과 모든 설정으로 바로 다시 만들어지며, 원래 텍스처가 있던 면이나 영역에 놓입니다. 그 위의 다른 텍스처 그룹은 그대로 남습니다. 텍스처가 없는 바디는 붙여넣기가 필요 없습니다. 복사한 텍스처로 시작하며 {{ui:inspector.surfaceApply}}로 만들 수 있습니다. 실행 취소하면 붙여넣은 텍스처가 되돌려집니다.

카드 없이 더 빠르게: 원하는 텍스처가 있는 바디를 선택하고 [[Alt+C]]를 누른 다음, 다른 바디를 하나 이상 선택하고 [[Alt+V]]를 누르세요. 각 바디에 복사한 텍스처가 적용됩니다. 텍스처가 있는 바디는 기존 텍스처의 위치를 유지하고, 텍스처가 없는 바디는 전체에 적용됩니다. 두 명령 모두 오른쪽 클릭 메뉴와 명령 검색에도 있으며, 명령 검색에서 원하는 키를 지정할 수 있습니다. 실행 취소 한 번으로 붙여넣기 전체가 되돌아갑니다. [[Alt+X]]는 카드의 **텍스처 제거**처럼 선택한 바디에서 텍스처를 다시 제거합니다. 오른쪽 클릭 메뉴에도 있습니다.

상자의 윗면만처럼 일부 면에만 패턴을 적용하려면 {{ui:inspector.surfaceFacesPick}} 버튼을 클릭한 뒤 화면에서 윗면, 아랫면 또는 옆면 등 원하는 면을 클릭하세요. 하나의 면은 바디의 날카로운 모서리까지를 범위로 합니다. 원기둥의 경우 옆면 전체가 하나의 면이고, 윗면과 아랫면이 각각 하나의 면입니다. 선택된 면은 강조 표시되며, 다시 클릭하면 선택이 해제되고 {{ui:inspector.surfaceFacesClear}} 버튼을 누르면 다시 바디 전체가 대상이 됩니다. 선택을 마친 뒤에도 {{ui:inspector.surfaceFacesShow}} 버튼을 누르면 설정을 바꾸지 않고 현재 표시된 텍스처 그룹에 선택된 면이 어디인지 다시 강조해 확인할 수 있어, 한 바디에 여러 패턴을 쓸 때 유용합니다. 선택된 면에만 패턴이 생성되고 나머지 면은 원래 상태를 유지하므로 삼각형 수가 불필요하게 늘어나지 않습니다. 윗면과 아랫면에는 패턴이 평평하게 놓이며, 둥근 윗면에서는 홈, 로프, 뜨개질 무늬가 나무 나이테처럼 중앙을 중심으로 동심원을 그리며 배치됩니다. {{ui:inspector.surfaceFaceTurn}} 값은 윗면과 아랫면 패턴의 각도를 돌립니다(0°는 앞쪽 모서리 방향, 90°는 옆쪽 모서리 방향). {{ui:inspector.surfaceCapStyle}} 옵션은 윗면·아랫면의 홈, 로프, 뜨개질 무늬를 직선 줄과 동심원 고리 중 선택하게 해 주며, 각진 바디에서는 고리가 바디의 외곽선 모양을 따라갑니다. {{ui:inspector.surfaceCapEdge}} 옵션은 측면과 패턴이 들어간 윗면·아랫면 사이의 모서리 처리를 정합니다. {{ui:surfaceTexture.edgeSharp}} 옵션은 양쪽 패턴이 모서리에서 각자 끝나게 하고, {{ui:surfaceTexture.edgeOver}} 옵션은 측면의 패턴이 모서리를 넘어 윗면 전체를 덮도록 이어집니다(로프, 뜨개질, 수평 홈은 고리로 이어지고 수직·사선 홈은 중앙 가까이까지 뻗는 방사형으로 이어집니다). {{ui:surfaceTexture.edgeFold}} 옵션은 테두리 부분만 감싸 넘어가게 하고 안쪽은 {{ui:inspector.surfaceCapStyle}} 설정대로 윗면 고유의 패턴을 채웁니다. {{ui:surfaceTexture.edgeBead}} 옵션은 바디 둘레를 따라 도는 다른 패턴 대부분에서도 모서리를 따라 끈, 코막음 체인 또는 둥근 구슬 테두리를 둘러 줍니다. 모깎기 같은 좁은 라운드도 면의 경계가 되므로, 입구가 둥근 컵은 바깥면, 둥근 테두리, 상단 림, 안쪽면, 바닥면이 각각 별도의 면으로 구분되어 바깥면만 클릭해 선택할 수 있습니다. 반면 바디 전체의 약 1/4 이상을 차지하는 넓은 곡면은 하나의 면으로 취급되며, 구는 전체가 하나의 면입니다. 면을 직접 선택한 경우에는 {{ui:inspector.surfaceOutside}}와 {{ui:inspector.surfaceInside}} 옵션이 무시됩니다. 선택된 면은 보통 파란색으로 빛나며, 처음 가져온 모델처럼 파란색이나 청록색 바디 위에서는 눈에 잘 띄도록 주황색으로 빛납니다.

한 바디에 여러 패턴(예: 옆면은 벽돌, 윗면은 널링)을 함께 쓰려면 텍스처 그룹을 사용하세요. 첫 번째 그룹 옆의 {{ui:inspector.surfaceLayerAddShort}} 버튼을 누르면 새 그룹이 추가되며 즉시 면 선택 모드가 켜지므로 원하는 면을 클릭하면 됩니다. 추가로 만든 텍스처 그룹은 자신이 지정한 면에만 적용되고, 첫 번째 그룹은 나머지 모든 면에 적용됩니다. 상단 탭에는 한 번에 하나의 텍스처 그룹 번호, 패턴 및 설정이 표시되며 {{ui:inspector.surfaceLayerRemove}} 버튼으로 그룹을 삭제할 수 있습니다. 모든 텍스처 그룹은 바디의 단일 텍스처 결과물로 함께 생성되므로, 수정하거나 제거할 때도 단일 패턴처럼 한 번에 처리됩니다. 텍스트 패턴은 텍스처 그룹으로 쓸 때 별도의 면 선택 없이 지정한 위치에 바로 배치됩니다.

뚜껑 위의 둥근 영역에만 널링을 넣는 것처럼 한 면의 특정 부위에만 패턴을 적용하려면 {{ui:inspector.surfaceRegionDraw}} 버튼을 클릭하고, 화면의 해당 면 위에서 마우스 버튼을 누른 채 영역을 둘러 그리세요. 그러면 그린 윤곽선 안쪽에만 패턴이 들어가고 같은 면의 나머지는 매끈하게 남습니다. 바디 바깥쪽 빈 공간을 누르면 평소처럼 화면 시점이 회전합니다. 다시 그리려면 {{ui:inspector.surfaceRegionAgain}}, 지우려면 {{ui:inspector.surfaceRegionClear}} 버튼을 누르세요. 같은 면 위에서라도 각 텍스처 그룹마다 고유한 영역을 가질 수 있습니다.

{{ui:inspector.more}} 아래에서는 바깥벽 및 안쪽벽 적용 여부, 빌드 플레이트에 평평하게 닿도록 매끈하게 남길 바닥 및 상단 여백, 특정 높이 띠 영역, 날카로운 모서리를 매끈하게 남길지 여부 등을 정할 수 있습니다. 매끈하게 남는 경계 부근에서는 패턴 깊이가 서서히 옅어지며, {{ui:inspector.surfaceFade}} 값으로 몇 밀리미터에 걸쳐 흐려질지 설정합니다. 이 값이 작을수록 패턴이 모서리 바로 앞까지 다가가며, 돌출되는 패턴은 경계까지 그대로 이어집니다. 정육면체처럼 평평한 면을 가진 각진 바디에서는 그 거리만큼 떨어진 직선 경계에서 패턴이 멈추므로 홈이나 다이아몬드 무늬는 짧은 벽면으로 깔끔하게 끊기고 돌기 무늬는 온전한 형태인 것만 남습니다. 손잡이 같은 바디 둘레에 파낸 홈과 널링도 직선 경계에서 끝나며, 널링은 위와 아래가 똑같은 모양이 됩니다. {{ui:inspector.surfaceProfile}} 옵션은 홈이나 줄눈의 단면 모양을 결정합니다. 뾰족한 모양과 평평한 모양은 정밀하게 생성되며, 둥근 모양은 {{ui:inspector.surfaceDetail}} 값에서 지정한 단계 수만큼 부드럽게 나뉩니다.

{{ui:inspector.surfaceEdgesGroup}}에는 {{ui:inspector.more}}을 열지 않아도 모서리에서 일어나는 일이 한데 보입니다: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}}, {{ui:inspector.surfaceFade}}, 그 아래 {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}}은 매끄럽게 남는 모든 곳 옆에서 무늬 둘레에 그 너비의 매끄러운 테두리를 남깁니다. 액자 속 그림처럼요. 그다음 무늬가 서서히 나타납니다. {{ui:surfaceTexture.allRound}}에 날카로운 모서리를 매끄럽게 둔 상자에서는 각 면마다 자기 테두리가 생깁니다. 경첩 달린 뚜껑을 만든 뒤 텍스처를 입힌 상자는 나중에 뚜껑을 바꿔도 둘 다 유지합니다. 뚜껑 도구가 텍스처 아래의 상자에서 뚜껑을 바꾸고 같은 설정으로 텍스처를 다시 입힙니다.

기본적인 {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}} 외에도 다양한 패턴이 있습니다. {{ui:surfaceTexture.cells}} 패턴은 보도블록이나 갈라진 점토 같은 불규칙한 세포 무늬를 만들며, 벌집 무늬처럼 경계 홈이 깔끔하게 파이고 {{ui:inspector.surfaceSeed}} 값을 바꾸면 배치가 새로 바뀝니다. {{ui:surfaceTexture.hammered}} 패턴은 손으로 두드려 만든 구리 머그컵의 망치 자국처럼 크기와 깊이가 조금씩 다른 둥근 패임을 겹쳐 표현하며, 역시 {{ui:inspector.surfaceSeed}}로 배치를 새로 바꿀 수 있습니다. {{ui:surfaceTexture.topographic}} 패턴은 구릉 지형의 지도 등고선처럼 가파른 곳일수록 촘촘하고 높게 선을 그리며, {{ui:inspector.surfaceCrackStyle}} 아래 {{ui:surfaceTexture.topoStyleTerraces}} 옵션을 선택하면 선 대신 계단식 단층 지형을 만들고 {{ui:inspector.surfaceSeed}}로 새로운 지형을 생성합니다. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}}, {{ui:surfaceTexture.weave}} 패턴은 뜨개질 코, 꼬인 밧줄, 바구니 엮기 무늬를 재현하며, 실제 모델 크기 기준으로 둥글게 양각 돌출되는 것이 기본값입니다. {{ui:surfaceTexture.grain}} 패턴은 샌드블라스팅 처리한 것처럼 표면을 미세하게 거칠게 만들며, 이음새나 늘어짐 없이 3차원 공간 기준으로 균일한 입자가 적용됩니다. {{ui:surfaceTexture.wrinkle}} 패턴은 주름 도장이 밸브 커버나 오래된 계측기에 남기는 가늘고 구불구불한 주름을 재현합니다. 입자처럼 공간에 놓이며, {{ui:inspector.surfaceCoverageWrinkle}}로 주름의 두께를 정하고, {{ui:inspector.surfaceSeed}}의 숫자를 바꾸면 새로 주름이 잡힙니다. {{ui:surfaceTexture.image}} 패턴은 흑백 이미지를 높이 맵(Height map)으로 사용합니다. 기본 제공되는 나무, 지형, 테라조 등의 이미지를 쓰거나 {{ui:inspector.surfaceImageLoad}} 버튼으로 직접 이미지를 불러올 수 있습니다. 기본 이미지 중 네 가지는 원형 패턴입니다: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}}, {{ui:surfaceTexture.imageCircles}}는 둥근 추상 형태가 겹쳐진 무늬이며, 특히 나선과 다트판 무늬는 타일 중앙의 원반을 채우고 있어 {{ui:surfaceTexture.tilingOnce}} 모드와 함께 쓰면 원하는 위치에 원형 무늬 하나만 딱 맞게 찍어 넣을 수 있습니다. {{ui:surfaceTexture.imageTreeRings}}는 자른 통나무의 단면으로, 수심을 둘러싼 나이테와 몇 개의 건조 균열, 바깥쪽 나무껍질이 있습니다. 이 무늬도 타일 중앙에 있습니다. 밝은 부분이 최대 깊이로 표현되며 {{ui:inspector.surfaceSpacingImage}}로 타일 너비를 정하고, {{ui:inspector.surfaceImageTiling}}에서 반복, 대칭 반전 또는 어긋나게 배치할지 고릅니다. {{ui:surfaceTexture.tilingKaleidoscope}} 모드는 타일을 대각선 방향으로도 접어 반전시키므로 이미지의 작은 일부분이 만화경처럼 이음새 없는 장식 무늬로 변합니다. 투명 배경 위의 어두운 선화(예: 검은 선으로 된 SVG)는 선 자체가 최대 깊이로 인식됩니다. {{ui:surfaceTexture.tilingOnce}} 모드를 쓰면 이미지를 라벨을 붙이듯 한 번만 찍어 넣을 수 있습니다. 텍스트 패턴과 마찬가지로 {{ui:inspector.surfaceTextAround}} 및 {{ui:inspector.surfaceTextHeight}}로 중심 위치를 정하고 {{ui:inspector.surfaceImageWidth}}로 너비를 설정하면 주변 표면은 매끈하게 남습니다. 면을 선택한 상태라면 위치 좌표가 해당 면을 벗어나더라도 항상 선택한 면 위에 배치됩니다. 2톤(흑백) 도면(SVG, PNG, JPEG)을 한 번만 찍기 모드로 적용하면 텍스트처럼 외곽선을 따라 정밀하게 잘리므로 사선이나 곡선도 계단 현상 없이 깔끔하게 표현됩니다.

{{ui:surfaceTexture.tufted}}은(는) 단추 달린 소파, 누빔 가방, 패딩 재킷처럼 몸체를 쿠션으로 감쌉니다. {{ui:inspector.surfaceTuftStyle}}은(는) 쿠션이 놓이는 방식을, {{ui:inspector.surfaceTuftSeam}}은(는) 꿰매는 방식을, {{ui:inspector.surfaceTuftButton}}은(는) 솔기가 만나는 곳에 어떤 단추를 달지 또는 달지 않을지를 정합니다. 쿠션과 단추는 가죽이나 리넨처럼 각자의 표면을 가지며, {{ui:inspector.surfaceTuftButtonSurface}}에서는 모든 단추에 이미지를 넣을 수도 있습니다. 둥근 몸체에는 온전한 쿠션이 이음매 없이 둘러지고, 상자에서는 각 면이 모서리를 따라 매끈한 테두리가 있는 자기 구역을 갖습니다. {{ui:inspector.surfacePatternPart}}과(와) {{ui:inspector.surfaceTuftButtonPart}}을(를) 켜면 단추만 두 번째 색을 위한 별도 부품이 됩니다. 수직 벽에서는 {{ui:inspector.surfaceDepth}}이(가) {{ui:inspector.surfaceSpacingTufted}}의 약 4분의 1까지면 서포트 없이 출력됩니다. 구, 달걀 모양, 돔에서는 {{ui:surfaceTexture.even}}을(를) 고르면 쿠션이 꼭대기까지 거의 같은 크기로 유지됩니다.

{{ui:surfaceTexture.carbon}} 패턴은 능직(Twill)으로 짠 탄소 섬유 무늬를 바디에 입힙니다. 세로 띠와 가로 띠가 서로 위아래로 교차하며 한 칸씩 어긋나 익숙한 사선 무늬를 만듭니다. {{ui:inspector.surfaceCarbonWeave}}에서 대부분의 카본 부품에 쓰이는 균등 직조인 {{ui:surfaceTexture.carbonTwill22}}, 또는 세로 띠가 길게 드러나고 가로 띠가 짧게 보이는 {{ui:surfaceTexture.carbonTwill21}}과 {{ui:surfaceTexture.carbonTwill31}} 중 고를 수 있습니다. {{ui:inspector.surfaceSpacingCarbon}}은 세로 띠의 너비를 정하고, {{ui:inspector.surfaceCarbonCross}}는 가로 띠를 더 넓거나 좁게 만들어 불균등 직조를 표현합니다(0이면 가로세로 같음). 둥근 바디 둘레에서는 무늬가 이음새 없이 닫히도록 띠 너비가 미세하게 조정됩니다. 단일 섬유 가닥은 출력하기에 너무 가늘므로 교차하는 띠와 결이 주로 표현됩니다.

{{ui:surfaceTexture.bricks}} 패턴은 모르타르 줄눈이 안으로 파인 벽돌 벽 무늬를 입힙니다. {{ui:inspector.surfaceBrickBond}}에서 쌓기 방식을 고릅니다. 일반적인 벽돌 쌓기인 {{ui:surfaceTexture.bondRunning}}, 수직 정렬 방식인 {{ui:surfaceTexture.bondStack}}, 긴 벽돌과 짧은 벽돌을 섞어 쌓는 방식({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}) 등이 있습니다. {{ui:inspector.surfaceSpacingBricks}}와 {{ui:inspector.surfaceBrickHeight}}는 줄눈에서 줄눈까지의 치수이며, 컵 둘레나 상자의 좌우 모서리, 바닥에서 꼭대기까지 온전한 벽돌이 딱 맞게 들어가도록 살짝 반올림 조정됩니다. {{ui:inspector.surfaceBrickJoint}}는 줄눈의 너비를 정합니다. {{ui:inspector.more}} 아래의 {{ui:inspector.surfaceBrickVary}} 옵션을 쓰면 오래된 벽처럼 벽돌마다 들어간 깊이가 조금씩 달라집니다.

{{ui:surfaceTexture.squares}}와 {{ui:surfaceTexture.triangles}} 패턴은 같은 크기의 타일을 격자 형태로 바디에 양각 또는 음각으로 배치하며 옆벽을 가파르고 깔끔하게 깎아냅니다. 삼각형 타일은 위아래를 번갈아 향하며 줄지어 섭니다. {{ui:inspector.surfaceSpacingSquares}} 또는 {{ui:inspector.surfaceSpacingTriangles}} 값과 {{ui:inspector.surfaceTileGap}} 간격은 입력한 수치 그대로 정확하게 유지됩니다. 예를 들어 3.2 mm 정사각형과 3.2 mm 간격은 0.4 mm 노즐의 정확히 8줄 너비에 해당하므로 깔끔하게 출력됩니다. 격자는 각 면의 중앙을 기준으로 배치되며, 둥근 바디 둘레에서는 정수 개수가 딱 맞도록 간격만 살짝 조정됩니다. {{ui:inspector.surfaceTileFromBottom}} 옵션을 켜면 첫 번째 줄이 바닥 모서리에서 바로 시작해 첫 번째 레이어까지 닿아 브림(Brim)으로 고정하기 좋습니다. 두 측면의 아래쪽 절반에만 타일을 넣고 싶다면 해당 두 면을 선택한 뒤, 위쪽 절반을 덮는 보조 바디를 두고 {{ui:inspector.surfaceMask}} 아래 {{ui:surfaceTexture.maskExclude}}를 적용하세요(아래 설명 참고). {{ui:inspector.more}} 아래의 {{ui:inspector.surfaceProfile}}에서 {{ui:surfaceTexture.pointed}} 옵션을 고르면 피라미드 모양이 되고, {{ui:surfaceTexture.round}}와 {{ui:surfaceTexture.dome}} 옵션은 쿠션 모양이 됩니다.

체커보드(장식이나 게임판)를 만들려면 {{ui:surfaceTexture.squares}}에서 {{ui:inspector.surfaceTileChecker}}를 설정하세요. 체스판의 어두운 칸처럼 한 칸 건너 하나씩 그만큼 덜 깊거나 덜 높아집니다. 100 %에서는 한 칸 건너 하나만 튀어나오며, {{ui:inspector.surfacePatternPart}}와 함께 쓰면 그 칸들이 별도 파트가 되어 두 가지 색으로 출력됩니다. 둥근 바디 둘레에는 짝수 개가 돌아서 판이 뒤쪽에서도 맞물립니다.

{{ui:surfaceTexture.bricks}}에서 {{ui:inspector.surfacePatternPart}}을(를) 켜면 {{ui:inspector.surfaceBrickLoose}}(으)로 벽돌을 하나씩 별도 바디로 만듭니다. 원래 바디는 그대로 남아 벽돌 사이에서 줄눈으로 보입니다. 묶음을 열어 벽돌을 하나씩 옮기거나 색칠하거나 둥글리거나 삭제하세요. STEP 파일에서도 정확한 형상으로 남습니다. {{ui:inspector.surfaceBrickSizes}}은(는) 거친 돌덩이처럼 벽돌과 단의 크기를 다르게 합니다. 개별 벽돌은 평평한 면에만 놓이며 최대 1500개입니다. 직접 변경한 벽돌이 있으면 편집기가 모두 다시 놓기 전에 묻습니다.

![창문이 있는 벽과 개별 벽돌: 모서리의 몇 개는 빠지고, 하나는 튀어나오고, 두 개는 색이 다릅니다.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}}을(를) 올리면 개별 벽돌 위에 오래된 회반죽 층이 생기고, 불규칙하게 떨어져 나간 곳에 벽돌이 보입니다. {{ui:inspector.surfaceBrickPlasterHole}}은(는) 그 부분의 크기를, {{ui:inspector.surfaceBrickPlasterDepth}}은(는) 회반죽이 벽돌보다 얼마나 튀어나오는지를 정합니다. 회반죽은 별도 부품이라 다른 색으로 출력할 수 있습니다.

{{ui:surfaceTexture.timber}}와 {{ui:surfaceTexture.stones}} 패턴은 철도 모형이나 디오라마용 건축 모형을 위해 만들어졌습니다. {{ui:surfaceTexture.timber}}는 회반죽 벽면 위로 목재 기둥과 들보가 돌출되게 만듭니다. {{ui:inspector.surfaceSpacingTimber}} 간격으로 수직 기둥이 서고 {{ui:inspector.surfaceTimberHeight}} 층고마다 토대와 도리가 놓이며, 그 사이를 {{ui:inspector.surfaceTimberRails}} 가로대가 가로지릅니다. {{ui:inspector.surfaceTimberBracing}}으로 칸 안의 목재 보강재를 고릅니다. {{ui:surfaceTexture.timberBraces}}는 양 끝단에서 중앙을 향해 비스듬히 기대고, {{ui:surfaceTexture.timberCross}}는 맨 아래 가로대 밑에 X자 교차재를 넣으며, {{ui:surfaceTexture.timberKnee}}는 위쪽 모서리에 버팀목을, {{ui:surfaceTexture.timberMixed}}는 많은 고택처럼 양 끝의 사선재와 중앙의 교차재·모서리 버팀목을 함께 배치합니다. {{ui:inspector.surfaceTimberBeam}}과 {{ui:inspector.surfaceDepthTimber}}로 들보의 너비와 깊이를 정하고, {{ui:inspector.surfaceTimberGrain}}으로 나뭇결을 줍니다(0 %는 민무늬, 50 % 미만은 촘촘하고 가는 선, 50 % 이상은 굵고 깊은 두 줄 홈으로 대패질한 나무부터 거친 판자까지 표현). 벽돌과 마찬가지로 바닥 모서리부터 위로 온전한 칸과 층이 딱 맞게 떨어지도록 미세 조정됩니다. {{ui:surfaceTexture.stones}} 패턴은 크기가 제각각인 돌을 거친 줄눈으로 쌓은 옛 돌담을 만들며, 모르타르 줄눈은 낮고 각 돌은 저마다 다른 정도로 볼록하게 솟아 있습니다. {{ui:inspector.surfaceStoneRound}}는 각이 선 깬 돌(0 %)부터 둥근 강돌(100 %)까지 둥근 정도를 조절하며, {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}}, {{ui:inspector.surfaceSeed}} 값으로 돌 크기의 편차, 줄눈 너비, 돌의 배치를 바꿉니다. 두 패턴 모두 단일 색상의 형상만 생성하므로, {{ui:inspector.surfacePatternPart}} 옵션을 사용하면 들보나 돌만 두 번째 색상의 별도 파트로 분리할 수 있습니다. {{ui:surfaceTexture.allRound}}로 살짝 휜 벽에 적용하면 벽돌, 목조 골조, 돌, 사각형, 삼각형이 최대 45°까지 기울어진 면에서도 줄눈을 따라 깔끔하게 잘립니다. 그런 면에서는 무늬를 정면에서 바라보므로 벽돌이 조금 더 길게 나옵니다.

{{ui:surfaceTexture.siding}} 패턴은 건축 모형의 판자 외벽(사이딩)을 만듭니다. {{ui:inspector.surfaceSidingBoards}} 아래에서 판자를 가로로 겹쳐 쌓을지({{ui:surfaceTexture.sidingLevel}}) 세로로 나란히 세울지({{ui:surfaceTexture.sidingUpright}}) 고르고, {{ui:inspector.surfaceSpacingSiding}}으로 판자 한 장의 너비를 정합니다. {{ui:inspector.surfaceSidingLap}} 값은 판자가 서로 겹쳐 기울어지는 정도를 조절합니다. 100 %일 때는 비늘판자(클랩보드)처럼 벽에서 바깥쪽으로 전체 깊이만큼 비스듬히 튀어나오며, 0 %일 때는 판자가 벽에 평평하게 붙어 {{ui:inspector.surfaceSidingGap}}에서 정한 폭의 틈만 남습니다. 가로 판자는 바닥 모서리부터 시작하므로 맨 아래 칸에 온전한 판자가 놓입니다.

{{ui:surfaceTexture.roof}} 패턴은 건축 모형용 지붕을 덮습니다. {{ui:inspector.surfaceRoofType}} 아래에서 {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} 또는 {{ui:surfaceTexture.roofMetal}} 중 선택하세요. 지붕 조각들은 각 면의 가장 낮은 모서리(처마)에서 시작해 경사를 따라 위로 겹쳐 올라가므로, 박공지붕 양쪽 면 모두 두꺼운 아랫단이 처마 쪽을 향합니다. {{ui:inspector.surfaceSpacingRoof}}는 조각 한 장이 겉으로 드러나는 노출 길이이고, {{ui:inspector.surfaceRoofWidth}}를 0으로 두면 선택한 지붕재의 고유 너비를 따르며, {{ui:inspector.surfaceRoofGap}}은 옆 조각 사이의 틈입니다. 깊이는 각 조각의 아랫단이 얼마나 돌출되는지를 정합니다. 금속 지붕({{ui:surfaceTexture.roofMetal}})은 조각 대신 {{ui:inspector.surfaceSpacingRoof}} 간격({{ui:inspector.surfaceRoofWidth}} 값을 정했다면 그 간격)으로 돌출된 이음매(입상접합)를 만듭니다. 거의 수평으로 누운 면은 매끈하게 유지되며, 원뿔형 탑 지붕 둘레에서는 정수 개수의 조각이 빈틈없이 돌아갑니다. {{ui:inspector.surfaceRoofPerCourse}}: 켜면 {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofBeaver}}의 조각이 이런 원뿔을 따라 올라가도 너비를 유지합니다. 각 단에는 그 자리에 들어가는 만큼의 조각이 놓이고, 뾰족한 끝은 매끈하게 남습니다. 타원형 원뿔도 마찬가지입니다. 돔과 아래로 휘어 벌어지는 지붕은 모든 단의 조각 수가 같습니다.

{{ui:archPart.scale}}: {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}}, {{ui:surfaceTexture.roof}} 패턴을 H0(1:87) 같은 모형 축척에 맞춰, 같은 축척의 창문과 문에 어울리게 합니다. 모든 치수가 실물을 따르며, 벽돌은 H0에서 길이가 2.6 mm입니다. 벽돌은 줄눈을 포함해 225 × 75 mm로 계산합니다. 아래에서 각 치수를 계속 바꿀 수 있고, 다른 축척이나 패턴, 지붕재를 고를 때까지 바꾼 값이 유지됩니다. 줄눈과 깊이는 출력물에서 보이지 않게 되므로 0.2 mm보다 작아지지 않습니다. {{ui:archPart.scaleOwn}}: 1:10부터 1:500까지 모든 축척을 쓸 수 있습니다.

{{ui:surfaceTexture.cracks}} 패턴은 킨츠기(Kintsugi) 도자기처럼 표면을 따라 꺾이고 가지가 뻗으며 끝으로 갈수록 가늘어지는 금 간 자국을 생성합니다. {{ui:inspector.surfaceCrackStart}} 옵션으로 균열이 시작되는 위치(꽃병이나 컵의 윗입구, 바닥, 접시의 테두리에서 중앙, 또는 임의 위치)를 정하며, {{ui:inspector.surfaceCrackStyle}} 설정으로 번개 모양 균열로 바꿀 수 있습니다. {{ui:inspector.surfaceCrackGold}} 옵션을 켜면 파인 틈을 채우는 금색의 별도 파트가 함께 생성되어 듀얼 필라멘트 출력을 할 수 있으며, 텍스처를 수정하거나 삭제할 때도 함께 따라다닙니다. {{ui:inspector.more}} 아래에서 가지 수, 지그재그 정도, 이가 나간 거친 모서리를 조절할 수 있고 {{ui:inspector.surfaceCrackSeed}} 값을 바꾸면 균열 모양이 새로 만들어집니다.

{{ui:surfaceTexture.bark}} 패턴은 통나무 둘레에 나무껍질 질감을 입힙니다. {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}}, {{ui:surfaceTexture.barkBeech}} 중에서 고를 수 있으며 각 수종에 맞는 크기와 깊이가 적용됩니다. {{ui:surfaceTexture.wood}} 패턴은 바디를 실제 나무 조각처럼 만듭니다. {{ui:inspector.surfaceWoodType}}에서 참나무(오크), 물푸레나무(애쉬), 너도밤나무(비치), 소나무(파인) 또는 호두나무(월넛) 중 고르고, {{ui:inspector.surfaceWoodCut}}에서 껍질 없는 통나무, 아치형 무늬의 판목(flat-sawn) 또는 곧은 결의 정목(quarter-sawn) 판자를 선택하세요. {{ui:inspector.surfaceRingWidth}}로 나뭇결의 굵기를 조절하고, {{ui:inspector.surfaceEndRings}}를 켜면 통나무 양 끝의 절단면에 나이테가 나타나 측면의 나뭇결과 자연스럽게 이어집니다. 즉 실제 목재처럼 나이테가 바디 전체를 관통해 형성됩니다. {{ui:inspector.more}} 아래에서 {{ui:inspector.surfaceWoodKnots}}를 추가하면 나뭇결이 옹이를 피해 휘어져 나갑니다.

{{ui:surfaceTexture.text}} 패턴을 사용하면 스티커를 붙이듯 바디 표면에 글자를 밀착시킬 수 있습니다. 지정 위치 주변의 표면을 평면으로 펼쳐 계산하므로 꽃병의 볼록한 배 부분, 경사진 벽면, 상자의 모서리 위에서도 글자 크기가 일그러지지 않고 일정하게 유지됩니다. {{ui:inspector.surfaceTextAround}}(0°가 정면, 90°가 오른쪽)와 축 방향 {{ui:inspector.surfaceTextHeight}}로 위치를 지정합니다. 축을 X 또는 Y로 설정하면 0°가 위쪽을 향하므로 평평한 판 위에 텍스트를 올릴 때 적합합니다. {{ui:inspector.surfaceDirection}} 옵션으로 음각 또는 양각을 정합니다. 날카로운 실제 모서리를 넘어가면 스티커가 찢어지듯 끊길 수 있으며, 이때 상태 메시지로 안내해 줍니다. 여기서도 {{ui:prop.textVertical}} 옵션을 써서 글자를 위에서 아래로 세로쓰기 할 수 있습니다. 면을 직접 선택한 경우에는 위치 좌표가 선택한 면을 벗어나더라도 항상 선택한 면 위에 글자가 놓입니다.

바디의 일부분만 매끈하게 남기거나 특정 부분에만 텍스처를 입히려면 보조 바디(마스크)를 활용하세요. 상자, 원기둥 또는 구를 원하는 위치에 배치해 선택한 뒤, {{ui:inspector.surfaceMask}} 아래에서 {{ui:surfaceTexture.maskExclude}} 또는 {{ui:surfaceTexture.maskOnly}} 옵션을 선택합니다. 보조 바디는 반투명으로 바뀌며, 다른 바디에 텍스처를 입힐 때 숨겨진 상태에서도 마스크로 인식되어 작동합니다. 3D 출력하기 전에는 보조 바디를 숨기거나 삭제하세요. 다른 솔리드 바디도 마스크가 될 수 있지만, 가져온 모델, 묶음, 자체 텍스처가 있는 바디, 삼각형이 20,000개를 넘는 바디는 쓸 수 없습니다. 파이프나 링도 됩니다. 그 구멍은 마스크에 속하지 않으므로, 속이 빈 원기둥 위에 씌운 파이프는 바깥 벽에만 텍스처를 주고 안쪽과 벽 두께는 그대로 둡니다.

표면 텍스처 결과물은 가져온 모델과 같은 메시 형태이지만 원래 바디의 정보를 기억하고 있습니다. 나중에, 혹은 저장했다가 다시 연 뒤에도 텍스처가 적용된 바디를 선택하면 생성 당시의 설정이 카드에 그대로 나타납니다. 값을 수정하고 {{ui:inspector.surfaceChange}} 버튼을 클릭하면 현재 바디의 위치와 크기에 맞춰 새 텍스처가 다시 생성됩니다. {{ui:inspector.surfaceRemove}} 버튼을 누르면 원래의 매끈한 바디로 돌아갑니다. 마스크용 보조 바디도 텍스처를 수정할 때 다시 계산에 사용되므로, 나중에 수정할 가능성이 있다면 삭제하지 말고 숨겨 두세요. 이 모든 작업은 실행 취소로도 되돌릴 수 있습니다. {{ui:inspector.surfaceChange}} 버튼을 누른 뒤에도 카드는 작업 중이던 텍스처 그룹 탭을 유지하며, 설정을 스크롤하는 동안에도 적용 버튼은 패널 하단에 항상 보이도록 고정됩니다. 흰색 바디에서는 패턴 음영이 잘 보이지 않으므로 {{ui:inspector.surfaceLook}} 옵션을 켜면 바디를 무채색 회색으로 미리 볼 수 있습니다. 이는 보기 전용 기능으로 바디의 실제 색상과 내보내기 파일은 변하지 않습니다.
텍스처가 있는 바디는 그 아래 바디의 경사와 좁힘을 그대로 유지합니다. {{ui:inspector.slope}} 및 {{ui:inspector.narrow}} 카드에 회색으로 표시됩니다. 바꾸려면 {{ui:inspector.surfaceRemove}}를 누르고 값을 바꾼 뒤 텍스처를 다시 적용하세요.

2색 출력을 원한다면 어떤 패턴에서든 {{ui:inspector.surfacePatternPart}} 옵션을 켜세요. 그러면 패턴이 별도의 파트로 분리되며 {{ui:inspector.surfacePatternColor}}에서 색상을 지정할 수 있습니다. 처음에는 바디와 대비되는 색상이 자동 선택되고, 다음부터는 마지막으로 고른 색상이 적용됩니다. 양각(바깥쪽) 방향일 때는 돌출된 패턴이 별도 파트가 되고 바디는 원래 모양을 유지합니다. 음각(안쪽) 방향일 때는 바디에 패턴 모양으로 홈이 파이고 별도 파트가 표면 높이까지 그 홈을 메워 주며(균열 패턴의 금색 채우기와 같은 원리), 두 파트는 하나의 묶음(Bundle)으로 합쳐집니다. 따라서 함께 이동하고 각자 색상을 유지하며, 3MF로 내보낼 때 슬라이서에서 두 개의 개별 파트로 인식됩니다. 텍스처를 수정하거나 제거해도 패턴 파트가 함께 변경·제거됩니다. 여러 텍스처 그룹을 쓸 때는 모든 그룹이 바깥쪽 또는 안쪽 중 같은 방향으로 설정되어야 별도 파트로 분리되며, 양방향이 섞여 있으면 바디와 하나로 유지됩니다.

## 여러 색상으로 칠하기

다색 3D 출력을 위해 {{ui:paint.title}} 기능으로 디자인 안에서 바디의 특정 부위(평면, 둥근 벽면, 구멍 안쪽, 원형 패치 또는 직접 그린 영역)에 직접 색상을 칠할 수 있습니다. 슬라이서의 페인트 도구와 비슷하게 작동하지만 칠한 색상 데이터가 디자인 파일에 그대로 저장됩니다. 바디 하나를 선택하고 {{ui:editor.section.surface}} 그룹에서 {{ui:inspector.surfaceTexture}} 옆의 {{ui:paint.title}} 버튼을 클릭하세요. 패널에 현재 디자인에서 사용 중인 색상들이 표시되며 {{ui:paint.customColor}} 버튼으로 새 색상을 조합할 수 있습니다. 그 아래 {{ui:paint.basicColors}}에는 도형 색상 카드의 기본 색상이 들어 있습니다. 이제 다음 여섯 가지 도구 중 하나로 3D 화면에서 직접 색칠해 보세요.

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: 페인트 프로그램의 채우기 도구처럼 클릭 한 번으로 날카로운 모서리까지 한 면 전체를 채웁니다. 상자의 윗면, 원기둥의 옆면, 포켓의 바닥면, 구멍 안쪽 등을 한 번에 칠할 수 있습니다. {{ui:paint.angle}} 값은 어느 정도 각도의 모서리에서 채우기를 멈출지 결정하며, 90°로 설정하면 상자의 모서리를 넘어 옆면까지 채워집니다. 클릭하기 전에 채워질 영역이 포인터 아래에서 밝게 표시되며, 보면서 [[Ctrl]] 키와 마우스 휠로 각도를 키우거나 줄일 수 있습니다. 버튼을 누른 채 끌면 지나가는 영역을 모두 채웁니다. 선택한 한 바디에서 다른 바디로 넘어가도 됩니다. 먼저 각도를 맞춘 다음 늘어선 면들을 죽 훑으세요. 영역은 버튼을 놓을 때까지 밝게 표시되며, 모두 합쳐 실행 취소 한 단계입니다. 놓기 전에 [[Esc]]를 누르면 아무것도 칠하지 않습니다.
- {{ui:paint.mode.circle}}: 클릭한 지점을 중심으로 {{ui:paint.diameter}} 크기만큼의 둥근 원 모양을 표면에 칠합니다. 곡면 위에서도 작동하며 날카로운 모서리에서 멈추고 얇은 벽 반대편으로 비쳐 나오지 않습니다.
- {{ui:paint.mode.brush}}: 마우스 버튼이나 펜을 누른 채 움직여 {{ui:paint.diameter}} 굵기의 선을 그립니다. 곡면과 모서리를 따라 표면에 밀착해 그려지며 벽 반대편을 뚫고 나가지 않습니다. 펜이나 드로잉 태블릿을 사용할 때 {{ui:paint.pressure}} 옵션을 켜면 약하게 누를수록 지정 지름의 1/5까지 선이 가늘어져 눈, 이빨, 세밀한 선을 그리기 좋습니다. [[Ctrl]]+마우스 휠 또는 `[` 및 `]` 키로 브러시나 원의 크기를 조절할 수 있으며, 바디 위의 반투명 구가 칠해질 범위를 미리 보여 줍니다. {{ui:paint.ball}} 옵션을 켜면 슬라이서의 구형 브러시처럼 모서리 너머와 오목한 홈 안쪽까지 구 안에 들어오는 모든 표면을 한꺼번에 칠합니다.
- {{ui:paint.mode.height}}: 클릭한 높이에서 머리띠를 두른 것처럼 바디 전체를 수평으로 한 바퀴 감싸는 {{ui:paint.band}} 높이의 띠를 칠합니다. 반투명 고리가 띠의 위치를 미리 보여 줍니다. 포인터 옆의 숫자는 바디의 가장 낮은 점에서부터 띠가 어디에서 어디까지인지 알려 줍니다. 정확한 위치에 두려면 {{ui:paint.bandFrom}}에 띠 아래쪽 가장자리의 높이를 입력하고 {{ui:paint.bandPaint}}를 클릭하세요.
- {{ui:paint.mode.lasso}}: 마우스 버튼을 누른 채 영역을 둘러 그립니다. 그려진 윤곽선 안쪽에서 현재 시야에 보이는 표면만 칠해지며, 바디의 뒷면은 칠해지지 않습니다.
- {{ui:paint.mode.magnet}}: 경계선을 따라 대략적으로 점을 찍어 클릭하면 선이 스스로 경계를 찾아 붙습니다. 표면이 꺾이는 곳, 배경과 맞닿는 바디의 외곽선, 또는 이미 칠해진 색상의 경계를 자동으로 따라갑니다. 첫 번째 점을 클릭하거나 더블클릭, 또는 [[Enter]]를 누르면 영역이 닫힙니다. [[Backspace]]는 마지막 점을 취소하고 [[Esc]]는 그리던 선을 버립니다. 올가미 도구와 마찬가지로 선 안쪽의 보이는 면이 칠해지므로, 브러시로 눈 테두리를 그린 뒤 그 테두리를 한 번 씩 돌아 클릭해 눈 안쪽을 채울 때 유용합니다. 눈구멍 가장자리처럼 조형된 표면의 완만한 굴곡도 감지합니다. {{ui:paint.smooth}} 옵션은 선을 적용하기 전에 매끄럽게 다듬어 주며(올가미에도 적용), 꼭짓점은 제자리에 유지됩니다.

![도구 중 세 가지로 색칠한 상자: 윗면은 노란색 채우기, 앞면은 흰색 원, 옆면은 초록색 별로 그려 칠한 모습과 오른쪽의 페인트 패널.](shot:paint)

브릭 벽처럼 여러 바디를 한 번에 칠할 수 있습니다. 모두 선택하고 {{ui:paint.title}} 도구를 여세요. 그러면 {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}}, {{ui:paint.mode.height}} 도구는 닿는 모든 선택 바디를 칠하고, {{ui:paint.mode.fill}} 및 {{ui:paint.mode.circle}} 도구는 클릭한 바디를 칠합니다. 각 바디는 따로 유지되며, 모두에 걸친 한 획은 실행 취소에서도 한 단계입니다. 여러 바디 위에 그린 올가미는 다른 바디에 가려진 부분, 즉 뒤에 있는 바디와 두 브릭이 맞닿는 면을 제외합니다.

{{ui:paint.eraser}} 도구는 동일한 6가지 방식으로 칠한 색을 지우며, {{ui:paint.clear}} 버튼은 바디의 모든 칠을 한 번에 지웁니다. 매 획마다 개별 작업으로 기록되므로 [[Ctrl]]+[[Z]]로 직전 획을 되돌릴 수 있습니다. 칠하는 사이사이 언제든 마우스 오른쪽 버튼으로 화면 시점을 돌릴 수 있으며, {{ui:paint.done}} 버튼이나 [[Esc]] 키로 패널을 닫습니다. {{ui:paint.gaps}} 기능은 색칠 후 정리 도구입니다. {{ui:paint.gapArea}}보다 작은 자투리 색 조각을 주변 색상으로 흡수시켜 지저분한 점들을 없애고 출력 시 필라멘트 교체 횟수를 줄여 줍니다.

{{ui:paint.pick}} 버튼은 화면에 있는 어떤 바디에서든 색상을 가져옵니다. 그 색상이 보이는 곳을 클릭하면 이어서 그 색상으로 칠할 수 있습니다. {{ui:paint.replace}} 기능은 칠하고 있는 바디에서 한 색상이 보이는 모든 곳을 바디 본래의 색상까지 포함해 다른 색상으로 바꿉니다. 없앨 색상을 고른 다음 아래 버튼을 클릭하세요. 실행 취소할 때는 한 단계입니다.

{{ui:paint.mode.smooth}} 도구는 색상 사이의 경계를 깔끔하게 정리합니다. 슬라이서에서 칠한 3MF처럼 메시의 삼각형을 따라 칠해진 색이나 떨리는 손으로 그은 선은 경계가 계단과 물결처럼 이어집니다. 이 도구는 그런 경계를 매끄러운 선으로 만들며, 바디의 표면은 그대로 유지됩니다. 경계 위를 문지르면 그 부분이 매끄러워지고, {{ui:paint.smoothAll}} 버튼을 누르면 모든 경계가 한 번에 매끄러워집니다. 그 전에 화면의 선이 경계가 지나가게 될 위치를 미리 보여 줍니다. {{ui:paint.smoothStrength}} 값은 계단이나 물결이 얼마나 길 때까지 없앨지 정하며, 그보다 긴 모양은 남습니다. {{ui:paint.smoothAngle}} 값은 뾰족해야 할 곳을 지켜 줍니다. 경계에서 이 각도 이상으로 꺾이는 꼭짓점은 사각형이나 별에서처럼 꼭짓점으로 남고, 그만큼 날카로운 바디 모서리를 따라가는 경계는 모서리 위에 남습니다. 작은 점이나 가는 선은 크기가 그대로 유지되며, 세 가지 색상이 만나는 곳은 틈 없이 그대로 만납니다. 매끄럽게 할 때마다 실행 취소에서는 한 단계입니다. 아주 큰 메시에서는 한 번에 늘어날 수 있는 삼각형 수에 한도가 있습니다. 거기서 멈추면 상태 표시줄이 알려 주며, 다시 매끄럽게 하면 이어서 진행됩니다.

{{ui:paint.mirror}} 기능은 획을 그을 때마다 바디의 반대편도 함께 칠합니다. {{ui:paint.mirror.x}}, {{ui:paint.mirror.y}}, {{ui:paint.mirror.z}} 중 하나만 켜거나 여러 개를 동시에 켤 수 있습니다. 두 눈, 두 귀, 네 발을 한 번에 칠할 수 있습니다. 바디 가운데를 지나는 반투명 평면이 거울이 놓인 위치를 보여 주고, 두 번째 구가 브러시가 반대편에서 칠하는 위치를 보여 줍니다. 거울은 바디에 속하며 바디와 함께 돌아갑니다. 양쪽이 똑같지 않은 바디에서는 채우기, 원, 브러시 선이 대칭된 방향을 향하는 가장 가까운 표면에 놓이며, 반대편에 닿을 만한 표면이 없으면 그곳에는 아무것도 칠해지지 않습니다. 올가미는 반대편에서 보았을 때 대칭된 윤곽선 안에 보이는 부분을 칠하고, 높이 띠는 대칭된 높이에 둘러집니다. 한 획과 그 대칭 획들은 실행 취소에서 한 단계입니다. 지우개와 {{ui:paint.mode.smooth}} 도구의 브러시에도 대칭이 적용됩니다.

원형 도구나 올가미의 경계선은 바디의 메시에 직접 분할되어 새겨지므로, 상자 면 위의 원도 몇 개의 투박한 삼각형이 아니라 매끄러운 원으로 유지되며 바디 역시 닫힌 상태(watertight)를 유지합니다. 칠해진 색상은 바디에 귀속되므로 바디를 이동하거나 회전하고 크기를 조절할 때도 함께 움직이고 늘어나며, 형태 변경으로 인해 더 이상 닿지 않는 획은 자동으로 제외됩니다. 3MF로 내보내면 칠해진 면 데이터가 그대로 저장되어 OrcaSlicer, Bambu Studio, PrusaSlicer에서 바로 다색 필라멘트로 출력할 수 있습니다(자세한 내용은 [파일 및 저장](chapter:files-and-saving) 참고). OBJ 형식도 색상을 유지하며, STL 형식은 단일 색상으로 저장됩니다. 반대로 이 슬라이서들에서 칠한 3MF는 칠한 면을 바디의 칠로 가져오며, 직접 칠한 것처럼 바꿀 수 있습니다.

상자에 구멍을 뚫어 하나로 합친 그룹처럼 단일 바디로 결합된 그룹은 하나의 바디처럼 색칠합니다. 구멍을 깎아낸 뒤에 색칠하면 나중에 그룹 편집 모드에서 그룹을 수정해도 색칠이 그대로 유지됩니다. 묶음(Bundle)에 속한 파트들은 하나씩 개별적으로 색칠합니다. 색칠된 바디는 다른 도형과 그룹화하거나 구멍을 깎아내도 색칠이 유지됩니다. 그룹은 {{ui:inspector.multicolor}} 스위치가 켜진 상태로 시작합니다. {{ui:inspector.multicolor}} 스위치를 끄면 그룹이 한 가지 색으로 표시됩니다. {{ui:inspector.multicolor}} 스위치가 켜진 그룹은 모서리를 둥글게 하거나 모따기하고, 벽을 안쪽으로 하여 속을 비우고, 면을 삭제하고, 단순화하거나 분할해도 색이 유지됩니다. {{ui:editor.tool.offset}}이나 {{ui:inspector.surfaceTexture}}를 적용하거나 벽을 바깥쪽으로 하여 속을 비운 뒤에는 색이 사라질 수 있으며, 그때는 상태 표시줄이 알려 줍니다. 닫히지 않은(open) 가져온 메시 파일의 경우에는 기존 메시의 삼각형 면 단위로 색칠됩니다.

## 꽃병

{{ui:shape.vase}} 도형은 꽃병, 화분, 전등갓 등을 만들기 위한 전용 바디입니다. 전체 치수는 {{ui:inspector.properties}}, 전체적인 외형은 {{ui:inspector.vaseForm}} 카드, 표면 무늬는 {{ui:inspector.vasePattern}} 카드에서 설정하며, 저장한 뒤에도 언제든지 모든 설정을 다시 수정할 수 있습니다.

![꽃병과 그 설정: 지름과 높이가 먼저 나오고, 아래에 형태와 패턴이 각각 별도 카드로 배치됩니다.](shot:vase)

- {{ui:prop.vaseProfile}}: 병, 배부른 항아리, 목이 있는 그릇, 통형, 원기둥, 깔때기 형태 중 선택합니다. 높이와 가장 넓은 곳의 지름이 도형의 기본 치수이므로 핸들을 드래그하거나 {{ui:prop.vaseDiameter}} 및 {{ui:prop.height}} 값을 입력하세요.
- {{ui:prop.vaseSection}}: 원형, 모서리가 둥근 다각형, 물결 무늬(부드러운 파형, 뾰족한 파형, 아치형, 날개형) 중 선택합니다. {{ui:prop.vaseTwist}}는 높이에 따라 단면을 비틀고, {{ui:prop.vaseSway}}는 중심축이 좌우로 물결치듯 휘어지게 만듭니다.
- {{ui:prop.vaseVaseMode}}: 이 옵션을 켜면 슬라이서의 꽃병 모드(Spiralize, 나선형 출력)에 맞춘 속이 꽉 찬(Solid) 바디로 생성됩니다. 슬라이서가 윗면과 내부 채움을 생략하고 외벽 한 줄만 나선형으로 출력하게 됩니다. {{ui:prop.vasePrintView}} 옵션을 켜면 실제 출력될 윗면이 열린 얇은 용기 형태로 미리 볼 수 있고, 끄면 솔리드 바디 상태로 보입니다. {{ui:prop.vaseVaseMode}} 옵션을 끄면 일반 출력을 위해 실제 두께를 가진 벽과 바닥이 생성됩니다. {{ui:prop.vaseBottom}} 값을 0 mm로 두면 바닥이 없는 속 빈 꽃병, 즉 종이나 마우스피스, 파이프처럼 양끝이 뚫린 관 형태가 됩니다. {{ui:prop.vaseRimEdge}}와 {{ui:prop.vaseBaseEdge}}는 각각 상단 입구 테두리와 바닥 바깥 모서리를 둥글게(모깎기) 하거나 각지게 깎으며(모따기), 각각의 {{ui:lid.topEdgeSize}} 값으로 크기를 정합니다. 속이 빈 꽃병의 경우 상단 입구는 안쪽과 바깥쪽 양쪽 모서리가 최대 벽 두께의 절반씩 깎이므로 완전히 둥근 입술 모양의 테두리를 만들 수 있으며, 벽면의 패턴이나 표면 텍스처도 손상되지 않고 유지됩니다.

{{ui:prop.vaseSection2}} 옵션은 바닥의 단면 모양에서 높이가 올라감에 따라 두 번째 단면 모양으로 부드럽게 변하게 만듭니다. 예를 들어 바닥은 원형이었다가 위로 갈수록 육각형으로 변하는 꽃병을 만들 수 있습니다.

새로 추가한 꽃병은 민무늬 상태입니다. {{ui:inspector.vasePattern}} 카드는 모든 패턴을 실제 꽃병에 적용되는 모양 그대로 렌더링된 미리보기 타일로 보여 줍니다. 홈, 줄무늬, 보로노이 분할선, 다면체 각면 외에도 {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}}, {{ui:vase.effectHexagons}} 같은 입체 부조 무늬, {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}}, {{ui:vase.effectHammered}}처럼 수식으로 계산되는 무늬, 다양한 잎 모양을 고르는 {{ui:vase.effectLeaves}}(이 중 {{ui:vase.leafOwn}}은 잎의 절반을 직접 그릴 수 있음) 등이 있습니다. {{ui:vase.effectPicture}} 옵션은 직접 올린 이미지나 입력한 {{ui:prop.vasePatternText}} 문구를 꽃병 표면에 부조로 새깁니다. 밝은 부분이 튀어나오고 어두운 부분이 깊게 들어가며, 전체에 반복하거나 띠 모양으로, 혹은 한 번만 배치할 수 있습니다. 부조는 꽃병 원래 외형을 기준으로 안쪽 바탕면을 {{ui:prop.vaseReliefDepth}}만큼 파내어 형성되므로 전체 외곽선 치수 밖으로 튀어나가지 않습니다. {{ui:prop.vasePatternCount}}는 둘레에 무늬가 몇 번 반복되는지, {{ui:prop.vaseZoneFrom}}과 {{ui:prop.vaseZoneTo}}는 높이 중 어느 구간에서 무늬가 시작하고 끝날지 정합니다. 꽃병 목 부분이 좁아지면 무늬 크기도 함께 줄어드는 것이 기본이지만, {{ui:prop.vaseLeafFixed}} 옵션을 켜면 무늬 크기를 고정하고 목 주변의 배치 개수를 줄여 맞춥니다. {{ui:inspector.more}} 아래에는 세부 설정과 함께 기본적으로 켜져 있는 {{ui:prop.vasePrintFriendly}} 옵션이 있습니다. 이 옵션을 켜 두면 모든 부조의 아랫부분 기울기가 최대 45° 이내로 제한되어 서포트 없이도 깔끔하게 출력됩니다. 만약 뚜껑이 끼워질 목 부분까지 무늬가 닿아 있다면 카드에서 목 부분을 매끈하게 비워 두는 옵션을 제안합니다. 슬라이더를 드래그하는 동안에는 화면에 거친 미리보기가 표시되다가 마우스를 놓으면 정밀하게 완성됩니다.

꽃병 설정 상단의 {{ui:inspector.vaseDraw}} 버튼을 누르면 작업 화면 위에 실제 밀리미터 단위로 직접 꽃병을 그릴 수 있는 큰 전용 창이 열립니다. 제목 표시줄로 창을 옮기고 모서리를 끌어 크기를 조절할 수 있으며, 그리는 모든 내용이 3D 화면의 꽃병에 실시간으로 반영됩니다. {{ui:vaseDraw.tabProfile}} 탭에서는 측면 윤곽을 그립니다. 조절점을 드래그할 수 있으며 맨 위 점이 높이를, 가장 넓은 점이 지름을 결정합니다. {{ui:vaseDraw.handle}}은 점에 곡선 기울기 핸들을 주고, {{ui:vaseDraw.corner}}는 날카롭게 꺾이는 꼭짓점을 만듭니다. {{ui:vaseDraw.tabSection}} 탭에서는 위에서 내려다본 단면 모양을 그리며 {{ui:prop.vaseDrawSymmetry}} 기능으로 대칭 복사하거나 원형으로 반복할 수 있습니다. 설정의 원형이나 다각형에는 끌 수 있는 점이 바로 표시되며, 그림 옆의 {{ui:vaseDraw.groupShapes}}에서 별, 기어, 하트 등을 골라 시작할 수 있고 그 점도 끌 수 있습니다. {{ui:vaseDraw.tabTwist}} 탭에서는 높이에 따른 비틀림 정도를 곡선으로 그립니다. 그래픽 프로그램에서 만든 SVG 파일을 불러와 단면이나 측면 몸체 윤곽으로 쓸 수 있고, 기존 모델 꽃병 메시(STL, 3MF, OBJ)에서 몸체 윤곽을 추출해 쓸 수도 있습니다. 또한 꽃병 사진을 배경에 깔고 따라 그리거나 {{ui:vaseDraw.takeOutline}} 버튼으로 사진 속 윤곽선을 바로 추출할 수 있습니다. {{ui:vaseDraw.trace}} 옵션에서는 바디가 배경과 얼마나 뚜렷이 구분되어야 하는지 정하는 {{ui:vaseDraw.traceThreshold}}, 조절점 수인 {{ui:vaseDraw.tracePoints}}(3~40개) 및 {{ui:vaseDraw.traceCorners}} 값을 조정할 수 있습니다. 추출된 새 윤곽선은 먼저 사진 위에 빨간 선으로 표시되며, {{ui:vaseDraw.traceApply}} 버튼을 누르면 꽃병에 적용됩니다. 선반이나 방 안처럼 복잡한 배경 앞에 꽃병이 놓여 있어 자동 검색이 윤곽을 찾지 못할 때는 **{{ui:vaseDraw.traceLasso}}** 도구를 쓰세요. 꽃병 주위를 따라 대략 클릭하면 두 점 사이의 선이 바디 경계를 스스로 찾아 붙으며, 첫 번째 점을 클릭하거나 더블클릭 또는 [[Enter]]를 누르면 닫히면서 올가미에서 윤곽선이 추출됩니다. {{ui:vaseDraw.traceLassoOff}}를 누르면 다시 자동 검색 모드로 돌아갑니다. 마우스 드래그 한 번이 실행 취소 한 단계로 기록되며, 드래그하는 동안에는 꽃병이 간략하게 미리보기됩니다. 몸체 형태는 회전시키는 스케치와 마찬가지로 축의 왼쪽에 그리며, 오른쪽은 거울처럼 대칭으로 표시됩니다. 다 그렸으면 아래의 **{{ui:inspector.vaseDrawDone}}** 버튼으로 창을 닫습니다. 그린 내용은 이미 꽃병에 적용되어 있습니다.

![꽃병을 그리는 창입니다. 모눈 위에 점이 있는 윤곽이 있고, 옆에 선택한 점의 입력란이 있습니다.](shot:vase-drawing)

선은 스케치에서처럼 편집합니다. [[Alt]](Mac에서는 [[Option]])를 누른 채 선의 아무 곳이나 드래그하면 선이 구부러지고 점은 제자리에 있습니다. [[Alt]]를 누른 채 점을 클릭하면 {{ui:vaseDraw.corner}}과 {{ui:vaseDraw.round}}이 서로 바뀌고, [[Alt]]를 누른 채 핸들을 잡으면 핸들이 나뉘어 그쪽만 움직입니다. 선을 더블클릭하면 점이 추가됩니다. {{ui:sketch.refine}}를 켜면 [[Esc]]를 누를 때까지 선을 한 번 클릭할 때마다 점이 추가되고, 점을 클릭할 때마다 그 점이 삭제됩니다. 보기 버튼은 스케치에서처럼 왼쪽 위에 있고, 오른쪽 아래의 {{ui:inspector.snapGrid}}에서 점이 맞춰지는 간격을 정합니다. {{ui:vaseDraw.groupPhoto}}에서는 사진 속 물체의 실제 높이와 너비를 슬라이더로 정합니다.

{{ui:inspector.vaseForm}} 카드 맨 위의 {{ui:vase.purpose}} 메뉴에서는 이 바디의 용도를 고릅니다. 일반 {{ui:shape.vase}} 외에 {{ui:vase.purposePot}}을 선택할 수 있으며, 도형 라이브러리에도 화분 전용 타일이 따로 있습니다. 화분을 선택하면 화분 전용 몸체 모양({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}})과 함께 실제 벽 두께, 배수구, 물받이 접시가 제공되며 관련 설정이 담긴 {{ui:vase.purposePot}} 카드가 나타납니다. {{ui:prop.vaseDrainHoles}} 옵션으로 바닥 배수구를 켜고 끄며, 그 아래 행에서 구멍 수와 크기를 정합니다. {{ui:prop.vaseDrainCenter}}은 가운데에 따로 크기를 정하는 구멍을 냅니다. {{ui:prop.vaseDrainAround}}은 조절 가능한 {{ui:prop.vaseDrainRing}}(0이면 바닥 크기에 맞춤) 위에 {{ui:prop.vaseDrainStartAngle}}부터 놓입니다. 들어가지 않는 구멍은 빠지고, 점검이 그 이유를 알려 줍니다. 이유는 구멍 항목 바로 아래에도 표시됩니다. {{ui:prop.vaseSaucer}}는 화분이 놓이는 접시를 추가합니다. {{ui:vase.saucerFormPlate}} 형태나 {{ui:vase.saucerFormHug}} 형태 중 선택할 수 있으며, 평평하게 하거나 화분 아랫부분을 절반쯤 감싸 올라오는 {{ui:prop.vaseSaucerRise}} 높이를 줄 수 있습니다. {{ui:vase.saucerDocked}} 옵션은 화분 아래에 틈 없이 밀착되어 외곽선이 아래로 매끄럽게 이어지는 접시를 만들며, 핀이나 자석으로 고정됩니다. {{ui:prop.vaseInnerPot}} 옵션은 물을 줄 때 꺼낼 수 있도록 바닥에 구멍이 뚫린 내통 화분을 추가하며, 화분에 날개나 아치형 단면이 있는 곳에서도 내벽과의 간격을 일정하게 유지합니다. {{ui:prop.vaseWallMount}} 옵션은 화분 뒷면을 평평하게 만들고 레일을 달아 주며, 벽에 나사로 고정한 뒤 화분을 위에서 끼워 넣어 나사를 가릴 수 있는 벽걸이 브래킷을 함께 생성합니다. {{ui:vase.partsAssemble}} 버튼은 물받이 접시, 내통 화분, 뚜껑 또는 벽걸이 홀더를 화분 주변의 실제 결합 위치로 모아 잘 맞는지 보여 주고 부품 간 간섭 여부를 검사합니다. 카드에 서로 겹치거나 부딪히는 부품 쌍이 나열되거나, 문제가 없으면 {{ui:vase.assemblyFits}} 메시지가 뜹니다. {{ui:inspector.vasePartsMake}} 버튼을 누르면 다시 출력하기 좋게 바닥에 펼쳐 놓습니다.

{{ui:vase.purpose}}의 세 번째 선택지는 {{ui:prop.vaseLamp}}입니다(이 역시 라이브러리에 전용 타일이 있습니다). 전등갓을 고르면 서포트 없이 출력 가능한 전등갓 형태({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), 얇은 벽 및 전구 소켓 거치대가 제공됩니다. {{ui:prop.vaseLampSpokes}} 옵션을 켜면 소켓 주위의 원판이 살(Spoke)로 지지되는 고리 형태로 바뀌어 빛과 뜨거운 공기가 위아래로 잘 통합니다. {{ui:vase.lampOnBase}} 옵션은 바닥이 없는 전등갓을 LED 퍽이나 나사식 소켓이 들어가는 별도의 받침대 위에 올려놓습니다({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}} 설정 가능). 전원 케이블은 받침대 뒤쪽으로 빠져나갑니다. {{ui:vase.lampWall}} 옵션은 뒷면이 평평한 전등갓 앞쪽 절반과 나사 구멍이 뚫린 별도의 벽면 고정판으로 구성된 벽등을 만듭니다. {{ui:prop.vaseLampBulb}} 옵션은 일반 전구(또는 직접 입력한 전구 치수)를 전등갓 안에 가상으로 대보아 출력 점검 시 전구가 들어갈 공간이 충분한지, 벽면과 얼마나 가까운지 알려 줍니다. 슬라이서의 꽃병 모드로 출력할 때는 바닥 레이어 없이 출력해 받침대나 LED 퍽 위에 올려놓아 사용합니다.

{{ui:vase.profileShadeEnds}}: 갓의 가운데는 곧게 두고 양끝만 좁힙니다. {{ui:prop.vaseEndTop}} 및 {{ui:prop.vaseEndBottom}} 값은 각 끝에서 얼마나 떨어진 곳에서 시작할지, {{ui:prop.vaseEndTopWidth}} 및 {{ui:prop.vaseEndBottomWidth}} 값은 끝이 얼마나 좁아질지, {{ui:prop.vaseEndForm}} 설정은 벽이 안쪽으로 휘어질지 기울어질지를 정합니다. 위와 아래는 보기에서 갓이 서 있는 방향을 뜻합니다. 짧은 높이에서 끝이 많이 좁아질수록 오버행이 커지며, 서포트가 필요하면 출력 검사가 알려 줍니다.

{{ui:shade.card}} 카드는 전등갓 벽에 사진을 넣습니다. 벽이 사진에 맞춰 얇아지고 두꺼워지므로 램프를 켜면 사진이 나타납니다. 원뿔형, 종형, 돔형, 드럼형은 물론 각진 전등갓에도 쓸 수 있습니다. {{ui:shade.start}} 버튼 하나면 충분합니다. {{ui:shade.addPhoto}} 버튼으로 서로 다른 사진을 여덟 장까지 넣을 수 있으며, {{ui:shade.count}}가 사진보다 많으면 사진이 번갈아 나옵니다. {{ui:shade.layout.frames}} 배치에서는 이미지가 모두 같은 크기이고 둘레에 민무늬 벽이 남으며, {{ui:shade.fit}} 버튼은 이미지를 전등갓에 들어가는 최대 크기로 만듭니다. {{ui:shade.layout.around}} 배치에서는 사진들이 전등갓 전체를 나누어 쓰고, 그 사이에 민무늬 띠가 남습니다. 이미지 크기는 벽을 따라 재므로 전등갓이 아무리 비스듬해도 얼굴이 찌그러지지 않습니다. 부조는 안쪽에 있어 램프를 켜기 전까지 전등갓이 매끈해 보이며, {{ui:lithophane.relief}} 설정에서 바깥쪽으로 바꿀 수 있습니다. 전등갓의 패턴은 사진이 있는 곳에서 끊깁니다. 매다는 전등갓은 위아래를 뒤집어 출력하므로 3D 보기에서는 사진이 거꾸로 서 있습니다. 사진을 넣은 전등갓은 벽 두께가 곳마다 다르므로 꽃병 모드로 출력하지 마세요.

{{ui:inspector.vaseFloor}} 카드에는 외형 외에 꽃병 바디에 필요한 구조적 요소들이 있습니다. 속이 빈 꽃병에서는 배수구 방향으로 경사가 진 배수구멍, 속이 빈 굽(발), 랜턴이나 바구니용 뚫린 벽({{ui:prop.vaseCutout}}: 보로노이, 벌집, 다이아몬드 또는 원형 구멍), 그리고 매달거나, 소켓이나 LED 퍽 위에 세우거나, 전용 받침대 위에 올리거나, 벽에 거는 {{ui:prop.vaseLamp}} 구성을 추가할 수 있습니다. 속이 찬(Solid) 꽃병에서는 {{ui:prop.vaseReinforce}} 옵션을 통해 미세한 틈을 내어 슬라이서가 꽃병 모드에서도 한 번에 내부 보강 리브나 이중 벽을 출력하도록 만들 수 있습니다. 두 방식 모두 고무 발패드용 홈을 추가할 수 있습니다. {{ui:prop.vaseRubberFootRing}}와 {{ui:prop.vaseRubberFootStartAngle}}로 위치를 정합니다. 배수 구멍의 구멍 원과 같습니다. 0이면 각 홈이 가장자리 가까이에 놓입니다. 홈과 겹치는 배수 구멍은 빠지며, 검사가 이를 알려 줍니다. {{ui:prop.vaseWatertight}} 옵션은 속이 빈 꽃병의 벽과 바닥 두께가 물이 새지 않도록 최소 1.6 mm 이상이 되게 높여 줍니다.

{{ui:inspector.vaseParts}} 카드에서는 꽃병에 어울리는 부속 파트를 추가합니다. {{ui:prop.vaseLegs}}는 꽃병과 일체형으로 성형하거나, 바닥에 소켓 홈을 파고 별도로 꽂아 조립하는 다리로 만들 수 있으며, 꽃병 아래를 받치는 받침대 형태도 가능합니다. {{ui:prop.vaseSaucer}}는 흐르는 물을 받거나 다리 아래쪽에 숨겨지게 배치합니다. 속이 빈 꽃병에는 {{ui:prop.vaseInsert}}를 넣을 수 있습니다. 화분용 내통, 저면관수(자동 급수) 물통이 있는 내통, 꽃줄기 고정대 또는 시험관 물통 홀더 등을 선택할 수 있습니다. {{ui:prop.vaseLid}}는 입구 위에 얹히거나 홈에 딸깍 끼워지거나 벽면의 나사산에 돌려 잠그는 뚜껑을 만듭니다. {{ui:vase.lidTeapot}} 방식은 주전자 뚜껑처럼 꽃병의 윗부분 자체를 잘라내 뚜껑으로 만듭니다. {{ui:prop.vaseLidHeight}}(또는 바닥 기준 {{ui:prop.vaseLidJoint}}) 값으로 분할 높이를 정하면 패턴과 비틀림이 뚜껑 경계선을 넘어 자연스럽게 이어지며, 안쪽 턱이 뚜껑을 입구에 고정하고 {{ui:prop.vaseLidKnob}} 옵션은 뚜껑 위 구멍에 접착할 손잡이를 추가합니다. {{ui:inspector.vasePartsMake}} 버튼을 누르면 부속 파트들이 출력하기 좋도록(필요시 뒤집힌 상태로) 꽃병 옆에 별도 개체로 나란히 배치됩니다. 이때 꽃병 본체에는 이미 다리 소켓, 결합 홈 또는 나사산이 생성된 상태입니다. {{ui:prop.vaseVaseMode}} 옵션이 켜져 있으면 이런 것이 생기지 않습니다. 꽂는 다리와 딸깍 끼우는 뚜껑, 나사식 뚜껑, 주전자 뚜껑에는 속이 빈 꽃병이 필요합니다. 설정을 바꾼 뒤 다시 배치 버튼을 누르면 기존 부속 파트들이 새 것으로 교체됩니다. 만약 좁은 목을 통과하지 못해 내통을 넣을 수 없는 등 꽃병과 맞지 않는 부속이 있다면 에디터가 안내해 줍니다. 다리는 최소 3개입니다. 다리가 있으면 고무발 홈이 없고, 바닥의 구멍은 끼우는 다리의 소켓입니다. {{ui:prop.vaseLegs}}에서 {{ui:vase.legsNone}}을 고르면 없어집니다.

{{ui:inspector.vasePrint}} 카드는 꽃병 출력에 필요한 정보를 알려 줍니다. 선택한 {{ui:prop.vaseMaterial}} 재질 기준의 예상 무게와 필라멘트 길이를 계산하며, 솔리드 꽃병의 경우 슬라이서의 꽃병 모드(외벽 1줄) 기준으로 계산됩니다. 그 아래에는 45°를 초과하는 오버행 여부와 위치, 너무 얇은 벽면, 뚜껑·조명·다리에 필요한 조건, 그리고 리브 및 이중 벽 출력을 위한 슬라이서 권장 설정 등 출력 주의사항이 표시됩니다. 주전자 뚜껑은 윗면을 바닥으로 뒤집어 출력하는 상태를 기준으로 검사하므로, 테두리 쪽으로 갈수록 좁아지는 어깨 부분이 있다면 오버행으로 표시됩니다. 카드 맨 위의 색상 띠가 상태를 요약해 줍니다({{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} 또는 {{ui:vase.verdictNotes}}). 부조 패턴이 있는 경우 45° 이상 오버행이 생기는 아랫단과 너무 가늘어 출력이 안 되는 패턴 부위도 함께 짚어 줍니다.

{{ui:prop.vaseQuality}} 옵션은 꽃병을 얼마나 촘촘한 삼각형으로 분할할지 정합니다. 값을 높이면 곡면이 매끄러워지지만 큰 꽃병에서는 에디터 속도가 느려질 수 있습니다.

원형 단면({{ui:prop.vaseSection}})에 패턴이 없고, 직선형 입구 및 바닥 모서리를 가지며, 어떤 컷아웃(배수구, 뚫린 벽, 뚜껑, 조명 구멍, 다리, 속이 빈 다리, 고무 발패드 홈 또는 벽걸이 레일)도 적용되지 않은 민무늬 원형 꽃병은 회전 스케치로 만든 것처럼 정밀 바디로 유지됩니다. 이 상태에서는 {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} 및 {{ui:editor.tool.deleteFace}} 도구가 작동하며 STEP 내보내기 시에도 정밀한 곡면으로 저장됩니다. 그 밖의 모든 꽃병은 삼각형 메시 상태로 생성됩니다.

## Patties: 패턴 판

{{ui:shape.patties}} 도형은 유약이나 페인트용 스텐실, 도장(스탬프), 점토에 무늬를 밀어 넣는 텍스처 매트, 냄비 받침, 통풍구 그릴 등 패턴이 담긴 평평한 판을 만드는 도형입니다. 라이브러리의 {{ui:library.section.decorative}} 섹션에 있습니다. 이 판은 설정값에 따라 매번 새로 생성되므로 저장한 뒤에도 언제든지 모든 옵션을 변경할 수 있습니다.

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}}. {{ui:patties.group.patterns}} 아래의 패턴은 모양이 서로 맞물리고, {{ui:patties.group.figures}} 아래에는 하트, 물방울, 달, 십자, 잎, 발바닥, 육각형, 별이 있으며 각각 독립된 도형입니다. 패턴을 선택하면 알맞은 기본값으로 세팅되며, 아래쪽에는 그 패턴이 사용하는 옵션 줄만 표시됩니다. 항목 아래의 한 줄 안내는 판에 몇 개의 무늬가 들어갔는지와 전체 면적 중 차지하는 비율을 알려 줍니다.
- {{ui:prop.pattiesMode}}: 무늬를 판에 관통하여 뚫거나, 판 위에 양각으로 올리거나, 판에 음각으로 파내거나, 판 없이 무늬 도형만 단독으로 생성합니다. 판 없이 생성한 무늬를 구멍(Hole)으로 바꿔 다른 바디와 그룹화하면 그 바디에 해당 패턴을 깎아낼 수 있습니다.
- {{ui:prop.pattiesGap}}: 무늬와 무늬 사이에 남는 판 살의 최소 폭(mm)입니다. 두 무늬 사이의 살은 이 폭보다 얇아지지 않으므로 스텐실이 조각나지 않고 하나로 연결된 채 출력됩니다. 꽃의 꽃잎 사이에서는 살의 폭이 절반이지만, 일반 노즐의 한 줄 폭인 0.4 mm보다 좁아지지는 않습니다. {{ui:patties.mode.raised}}에서는 살이 도형 사이의 홈일 뿐 출력되지 않으므로 0.05 mm 단위로 0.2 mm까지 좁힐 수 있습니다. 철도 모형의 벽돌 사이 가는 줄눈에 알맞습니다. {{ui:prop.pattiesFrame}} 값은 패턴 둘레의 솔리드 테두리 폭입니다.
- {{ui:prop.pattiesBulge}}: 0보다 크면 한 초점을 기준으로 무늬가 가장 크고 멀어질수록 작아지며, 0보다 작으면 그 반대로 변합니다. 아래의 두 초점 행으로 그 기준점 위치를 옮깁니다. 원형 배열에서는 {{ui:prop.pattiesFocusRing}} 행 하나만 있습니다.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} 또는 {{ui:patties.layout.polar}} 중 고릅니다. 원형 배열에서는 바깥쪽 고리로 갈수록 각 무늬가 형태를 유지한 채 커지며, 사이의 살 폭은 테두리 쪽이나 중앙 쪽이나 일정하게 유지됩니다.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} {{ui:prop.pattiesSeed}} 값을 바꾸면 무늬가 새롭게 흔들려 배치됩니다. 페그보드 패턴은 걸이 규격이 맞아야 하므로 치수 변동이 적용되지 않습니다.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

{{ui:patties.group.figures}} 패턴에서는 하트, 물방울, 달, 십자가, 나뭇잎, 발바닥, 육각형, 별 중 하나의 도안을 반복하거나 원하는 도안을 직접 올릴 수 있습니다. {{ui:inspector.pattiesMotifLoad}} 버튼으로 도면(SVG)이나 그림(PNG, JPG) 파일을 불러오면 외곽선을 추적해 도안으로 만듭니다. 스텐실 출력 시 안쪽 섬 부분이 떨어져 나가지 않도록 도안 내부의 구멍은 자동으로 채워집니다. 직접 지정 도형은 도형에 맞춰 줄 간격이 정해집니다. 평평한 변을 아래로 둔 육각형처럼 양옆이 뾰족한 도형은 조금 작아져 벌집처럼 줄이 서로 맞물립니다. 가로 개수를 줄이면 다시 커집니다. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:prop.pattiesOutline}} 아래의 {{ui:patties.outline.polygon}}과 {{ui:patties.outline.star}} 옵션은 판 자체의 외곽을 육각형, 삼각형, 별 모양 등 각진 형태로 바꿉니다. {{ui:prop.pattiesCorners}} 또는 {{ui:prop.pattiesPoints}} 항목에서 3에서 12 사이의 꼭짓점 수를 정합니다. 처음에는 모든 변의 길이가 같은 정다각형으로 시작하며, 핸들로 크기를 조절하면 그에 맞춰 늘어납니다.

{{ui:prop.pattiesOutline}} 아래의 {{ui:patties.outline.fan}} 옵션은 머그컵이나 화분처럼 위아래 지름이 다른 원통형 용기용 스텐실을 만듭니다. 용기의 상단 지름, 하단 지름 및 옆면 기울어진 길이를 재어 입력하면 판이 용기의 옆면을 평면으로 펼친 부채꼴 모양이 됩니다. 0.6~1 mm 두께로 출력하면 용기 둘레에 둥글게 말아 감쌀 수 있으며 패턴의 줄도 수평을 유지하며 감깁니다. {{ui:prop.pattiesSeamless}} 옵션을 켜면 양 끝단에 살 폭의 절반만 남겨, 둥글게 말아 양 끝이 만나는 지점에서도 패턴 간격이 끊기지 않고 자연스럽게 이어집니다.

설정 아래의 {{ui:inspector.pattiesSvg}} 버튼은 판의 외곽선과 모든 무늬를 밀리미터 단위의 도면 파일로 저장하여 레이저 커터나 커팅 플로터에서 바로 사용할 수 있게 해 줍니다.

패턴 판은 정밀한 솔리드이므로 모깎기, 모따기, 구멍을 적용할 수 있고 STEP 내보내기에도 포함됩니다. 매우 큰 패턴은 메시로 남으며, 계속 그룹화·자르기 및 STL·3MF 내보내기가 가능합니다.

## 사진 액자

{{ui:shape.pictureFrame}} 도형은 사진이나 인쇄물을 넣는 액자로, 뒤쪽에 유리, 사진, 매트, 뒤판을 넣는 턱이 있습니다. 라이브러리의 {{ui:library.section.decorative}} 섹션에 있습니다. 앞면이 위를 향하도록 뒤로 누워 있는데, 이렇게 두어야 서포트 없이 출력할 수 있기 때문입니다. 액자는 설정값에 따라 매번 새로 생성되므로 언제든지 모든 것을 바꿀 수 있습니다.

![출력되는 방향 그대로 앞면이 위를 향하도록 뒤로 누워 있는 사진 액자.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}}, {{ui:pictureFrame.pictures.hinge}} 중에서 고릅니다. 두 사진의 크기는 같습니다. 나란히 두면 가운데 틀 하나를 함께 쓰고, 액자 전체를 하나로 벽에 겁니다. 경첩으로 연결하면 펼친 책처럼 선반에 서는 액자 두 개가 됩니다. {{ui:inspector.separateParts}}(으)로 분리하면 각각 뒷면을 아래로 따로 출력할 수 있습니다. 그런 다음 각 경첩에 1.75 mm 필라멘트 조각을 끼워 핀으로 쓰세요. 길이는 설정 아래 줄에 나옵니다. 경첩에는 곧은 변이 필요하므로 타원형은 가운데 틀을 함께 씁니다. 회전 고리가 있으면 분리한 뒤 각 액자를 그 고리와 함께 선택하고 {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]])를 사용하세요. 그러면 함께 움직입니다. {{ui:pictureFrame.hingeFlat}} 설정을 켜면 두 액자가 책처럼 앞면끼리 맞닿아 평평하게 닫히고 경첩에 힘이 실리지 않습니다. 그래서 경첩이 앞쪽으로 조금 튀어나옵니다. 끄면 튀어나오는 부분이 없지만 액자가 절반 정도만 접힙니다.
- {{ui:pictureFrame.format}}: 13 × 18 cm나 A4 같은 일반적인 크기, 또는 {{ui:pictureFrame.artWidth}}와 {{ui:pictureFrame.artHeight}}를 입력하는 {{ui:pictureFrame.formatOwn}}. {{ui:pictureFrame.overlap}}은 앞면에서 액자가 사진 가장자리를 덮는 폭입니다. {{ui:pictureFrame.swap}}: 세로 사진을 가로로, 가로 사진을 세로로 바꿉니다. 걸이는 위쪽에 그대로 있으므로 가로 사진에서는 긴 변에 놓입니다. 맨 위의 {{ui:prop.length}}, {{ui:prop.width}}, {{ui:prop.height}}: 액자 전체의 바깥 크기입니다. 바꾸면 완성된 액자가 테두리와 걸이 구멍까지 함께 늘어나기만 합니다. 액자를 새로 만드는 항목은 {{ui:pictureFrame.artWidth}}, {{ui:pictureFrame.artHeight}}입니다.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}}, {{ui:pictureFrame.backerThickness}}로 턱의 깊이가 정해집니다. {{ui:pictureFrame.mat}}을 켜면 사진 앞에 매트가 들어가며, {{ui:pictureFrame.matBorder}}는 사진 둘레에 보이는 매트의 폭이고 액자도 그만큼 커집니다.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}}({{ui:pictureFrame.cornerRadius}} 포함), {{ui:pictureFrame.outline.arch}}, {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}}, {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}}와 {{ui:pictureFrame.profileHeight}}는 몰딩의 크기, {{ui:pictureFrame.relief}}는 그 모양의 깊이이며, {{ui:pictureFrame.edgeBreak}}는 보이는 두 모서리의 날카로움을 없앱니다.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}}, {{ui:pictureFrame.edge.zigzag}}와 함께 {{ui:pictureFrame.edgeAmplitude}}, {{ui:pictureFrame.edgePitch}}를 설정합니다. 무늬는 액자 둘레를 따라 고르게 맞물리도록 간격이 조정됩니다.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} 또는 {{ui:pictureFrame.hangers.two}}을 고르면 위쪽 틀 뒷면에 열쇠 구멍 모양 홈을 냅니다. 머리가 8 mm 이하인 못이나 나사를 벽에 박고, 머리를 둥근 구멍에 넣은 뒤 액자를 아래로 밀어 내리세요. 홈은 출력 베드 쪽으로 열려 있어 액자는 여전히 서포트 없이 출력됩니다.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} 또는 {{ui:pictureFrame.turnButtons.two}}을 고르면 뒤판을 접착하지 않고 잡아 주는 작은 회전 잠금쇠가 뒷면에 생깁니다. 잠금쇠는 틀과 함께 제자리에서 출력되며, 각각 턱 옆의 홈에 들어 있습니다. 유리, 사진, 뒤판을 넣고 각 잠금쇠를 90도 돌려 뒤판 위에 걸치세요. 사진을 꺼낼 때는 다시 돌리면 됩니다.

설정 아래 줄에는 유리, 매트, 뒤판의 최대 크기, 사진이 보이는 범위, 턱의 깊이가 표시됩니다. 턱에 몰딩보다 더 많은 공간이 필요하면 몰딩이 더 높거나 넓게 만들어지며, 이 줄에 그 내용도 표시됩니다.

출력 베드보다 큰 액자: 액자 설정 아래의 {{ui:pictureFrame.split}}을 누르면 {{ui:editor.tool.split}}가 {{ui:split.modeFit}}로 열려, 베드에 들어가는 조각으로 자르고 커넥터로 잇습니다. 버튼 위의 줄은 액자가 통째로 들어가는지, 몇 조각으로 잘리는지 알려 줍니다. 바깥 테두리가 민무늬인 사진 액자는 정밀한 솔리드이므로 모깎기, 모따기, 구멍을 적용할 수 있고 STEP 내보내기에도 포함됩니다. 바깥 테두리에 무늬가 있는 액자는 메시로 남으며, 계속 그룹화·자르기 및 STL·3MF 내보내기가 가능합니다.

윗변 가운데에 걸이가 하나 있으면, 베드에 여유가 있는 한 절단면이 열쇠 구멍 슬롯 옆으로 조금 비켜 가므로 두 조각 모두 연결 부품을 받고 슬롯도 온전히 남습니다.

## 리소페인

{{ui:shape.lithophane}} 도형은 사진을 얇은 판으로 바꿉니다. 판의 두께가 사진의 명암을 따라 달라지므로, 빛에 비추면 사진이 나타납니다. 라이브러리의 {{ui:library.section.decorative}} 섹션에 있습니다. 출력되는 방향 그대로 서 있으며, 내 사진을 선택하기 전까지는 예시 이미지를 보여 줍니다.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} 버튼으로 JPG, PNG 또는 WebP 파일을 엽니다. 파일을 이미지 위에 끌어다 놓아도 됩니다. 이 이미지는 출력물에 불을 켰을 때의 모습을 두께로 계산해 보여 주므로, 출력하기 전에 결과를 판단할 수 있습니다. 그 아래에 {{ui:lithophane.turn}}, {{ui:lithophane.mirror}}, {{ui:lithophane.invert}}이 있고, 이어서 {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}}, {{ui:lithophane.sharpness}}가 있습니다. 사진이 잘려 있으면 이미지를 드래그하여 보일 부분을 고르세요. 사진은 회색조로, 긴 변이 최대 1024개 점인 크기로 디자인에 저장되므로 나중에 모든 것을 바꿀 수 있습니다.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}}은 받침대, 창문, 사진 액자에 알맞습니다. {{ui:lithophane.form.curved}}은 받침 없이 스스로 서며, {{ui:lithophane.angle}}로 얼마나 둥글게 휘는지 정합니다. {{ui:lithophane.form.lamp}}는 한 바퀴를 모두 두르고, {{ui:lithophane.form.lantern}}은 모서리가 둥근 네 면으로 되어 있습니다. 램프에는 사진이 {{ui:lithophane.count}}에서 정한 만큼 여러 번 나타납니다. {{ui:lithophane.seam}}가 사진들을 나누며, 0이면 서로 부드럽게 이어집니다. {{ui:lithophane.taper}} 설정은 램프 위쪽을 더 좁거나 넓게 만듭니다.
- **{{ui:lithophane.format}}:** 사진 전체가 보이는 동안에는 너비와 높이가 서로를 따라갑니다. 목록에는 흔히 쓰는 사진 크기가 있으며, 같은 크기의 {{ui:shape.pictureFrame}}에 들어갑니다. 비율이 다르면 사진이 잘립니다. {{ui:lithophane.wholePhoto}} 버튼을 누르면 다시 전체가 보이고, 사진 카드에서 {{ui:lithophane.fit.whole}} 옵션을 선택하면 크기는 그대로 두고 대신 테두리가 넓어집니다.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}}은 사진의 흰색, {{ui:lithophane.thickest}}은 검은색에 해당합니다. {{ui:lithophane.tone.light}} 옵션을 선택하면 불을 켠 모습이 사진과 같아 보이도록 layerling이 두께를 정합니다. {{ui:lithophane.translucency}} 값은 필라멘트가 빛을 얼마나 통과시키는지를 나타냅니다. 출력물의 중간 톤이 미리보기보다 어둡게 나오면 이 값을 조금 낮추세요.
- **{{ui:lithophane.glow}}** 설정은 사진 카드에서처럼 3D 보기에서도 불이 켜진 리소페인을 보여 줍니다. 끄면 부조가 보입니다.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}}, {{ui:lithophane.addFrame}} 버튼은 꼭 맞는 부품을 바로 출력할 수 있는 상태로 옆에 놓습니다. 평면 리소페인에는 슬롯이 조금 뒤로 기울어진 {{ui:shape.lithophaneStand}}가 생기고, 램프에는 램프 벽이 끼워지는 홈과 LED 티라이트를 넣는 자리가 있는 받침대가 생깁니다. {{ui:lithophaneStand.light}} 항목에서 대신 E27 또는 E14 소켓을 고를 수 있습니다. 그러면 받침대 속이 비고 뒤쪽에 케이블 출구가 생기며, 뒤집어서 출력합니다. 사진 액자는 유리와 뒤판 없이 회전 걸쇠로 판을 고정합니다.

**출력:** 리소페인은 눕히지 말고 세워서 출력하세요. 그래야만 명암이 계단지지 않고 곱게 나옵니다. 흰색 필라멘트, 내부 채움 100 %, 레이어 높이 0.12 mm 이하를 사용하고, 브림을 붙여 천천히 출력하세요. 램프에는 LED 조명만 사용하세요. 촛불이나 뜨거운 전구는 플라스틱을 녹입니다.

사진의 표면은 작은 삼각형이 많이 모인 메시이며, {{ui:lithophane.detail}}으로 얼마나 촘촘한지 정합니다. 그룹화하고 자를 수 있으며 STL이나 3MF로 내보낼 수 있습니다. 받침대와 사진 액자는 모서리 도구와 STEP에 쓸 수 있는 정밀 바디입니다.

{{ui:prop.vaseLamp}}도 어떤 형태든 벽 자체에 사진을 넣을 수 있습니다. 방법은 {{ui:shape.vase}} 섹션에 나와 있습니다.

## 모형 집을 위한 건축 부품

모형 집이나 철도 모형 레이아웃에 쓸 문, 창문, 상점 전면, 지붕창, 굴뚝, 가고일, 간판은 라이브러리의 {{ui:library.section.architecture}} 섹션에 있으며, 스타일마다 타일이 하나씩 있습니다. 타일은 그 스타일의 부품을 하나 넣습니다. 그다음 부품 카드의 {{ui:archPart.model}}에서 62개 부품 중 아무거나 고를 수 있고, {{ui:archPart.style}}이나 {{ui:archPart.search}}에 입력한 단어로 범위를 좁힐 수 있습니다. 부품은 설정에서 만들어지므로 언제든지 모든 것을 바꿀 수 있습니다.

![모형 집용 건축 부품, 조절 가능한 아치 창. 카드에 부품 검색, 스타일, 부품 목록, 절단 버튼이 있습니다.](shot:arch-part)

- {{ui:archPart.width}}와 {{ui:archPart.height}}는 부품을 그 크기로 새로 만들기 때문에 아치와 벽돌의 모양이 유지됩니다. 핸들을 끌면 늘어나기만 합니다.
- {{ui:archPart.scale}}은(는) 부품을 만드는 철도 모형 축척을 정합니다. O, H0, TT, N 또는 1:100 같은 다른 축척은 {{ui:archPart.scaleOwn}}(으)로 입력합니다. 카탈로그는 O(1:45)로 그려져 있습니다. 다른 축척에서는 {{ui:archPart.width}}, {{ui:archPart.height}}, {{ui:archPart.relief}}이(가) 함께 작아지거나 커지고, 라이브러리에서 꺼내는 다음 부품도 같은 축척으로 시작합니다. {{ui:inspector.keepProportions}}을(를) 켜면 {{ui:archPart.width}}을(를) 바꿀 때 {{ui:archPart.height}}와(과) {{ui:archPart.relief}}도 함께 바뀌고, 그 반대도 같습니다. 입력란에서 [[Shift]]+[[Enter]]를 누르면 그 한 번의 변경에만 똑같이 적용됩니다.
- 그 아래 줄에는 이 부품에 있는 항목이 표시됩니다: {{ui:archPart.relief}}, 분할(창살, 판넬, 판자), {{ui:archPart.arch}}, 지붕창의 {{ui:archPart.roofAngle}}, 간판의 {{ui:archPart.text}}, 연기 발생기를 위한 {{ui:archPart.hollow}}와 {{ui:archPart.smokeDia}}, 그리고 뒤에서 투명 필름을 끼우기 위한 {{ui:archPart.openPanes}}.
- {{ui:archPart.bevel}}: 창턱과 돌림띠의 아래쪽이 경사져 있어 부품을 서포트 없이 출력할 수 있습니다.
- {{ui:archPart.barWidth}}(창살이 있는 창문과 문): 창살의 너비입니다. 따로 정하지 않으면 크기를 따라가서 작은 창에서는 가늘어집니다. 0.4 mm 노즐이면 0.8~1 mm로 하세요. 12 × 8 mm 창에서도 출력됩니다. 창을 줄일 때는 {{ui:archPart.width}}와 {{ui:archPart.height}}를 쓰세요. 상자를 끌면 창살도 함께 늘어나고 줄어듭니다.
- {{ui:archPart.textBothSides}}(돌출 간판): 글자가 간판 양면에 들어가 거리 양쪽 방향에서 읽을 수 있습니다. 간판은 여전히 옆으로 눕혀 서포트 없이 출력됩니다.

타일 모서리의 숫자는 그 스타일에 있는 부품 수입니다. 타일 위에 포인터를 올리면 전체 62개와 함께 보입니다.

철도 모형의 옹벽처럼 벽감이 있는 벽돌 벽에는 {{ui:archPart.cat.klinker_stadthaus}}에 창이 없는 부품이 두 개 있습니다.

- **Brick Arch (Rowlock)**: 세워 놓은 벽돌로 만든 아치로, **Brick Rings**에서 1~3겹으로 만들 수 있습니다. {{ui:archPart.width}}는 벽감의 너비이고 {{ui:archPart.height}}는 아치가 놓이는 위쪽 모서리에서 개구부가 얼마나 올라가는지이며, 링은 그 바깥을 돕니다. 높이가 너비의 절반이면 반원 아치, 더 낮으면 납작한 세그먼트 아치, 더 높으면 뾰족 아치가 됩니다. {{ui:archPart.addCutout}}는 벽감의 아치형 윗부분을 {{ui:archPart.wall}} 깊이의 구멍으로 제자리에 놓습니다. 벽과 그룹화하면 벽감 위가 둥글게 됩니다.
- **Brick Capping Course**: 벽 위를 덮는 갓돌로, [[C]]로 그 위에 놓습니다. **Length**는 벽을 따라가는 길이, {{ui:archPart.height}}는 벽 두께, {{ui:archPart.relief}}는 한 켜의 높이입니다. **Brick Courses**로 켜 수를 정합니다. 각 켜는 벽돌 반 장씩 어긋나고, 맨 위 켜는 세운 벽돌입니다.

새 부품은 접착하는 면을 아래로 하고 등을 대고 누워 있습니다. 이렇게 출력하는 것이 가장 좋기도 합니다. 벽 위로 움직이면 부품이 벽 위에 똑바로 서서 놓입니다. 새 도형이 언제나 포인터 아래의 면에 놓이는 것과 같습니다. 이미 있는 부품은 [[C]]로 그곳에 옮길 수 있습니다. 지붕창도 같은 방식으로 경사진 지붕 위에 놓입니다. 매달린 간판과 굴뚝은 {{ui:archPart.pose}}에서 {{ui:archPart.posePrint}}도 제공합니다.

먼저 부품을 배치한 다음 벽에 표면 텍스처를 입히세요. 벽돌, 돌, 판자, 반목조 무늬가 벽 위의 모든 부품 둘레에서 {{ui:archPart.clearance}}만큼 바깥에서 깔끔하게 끝나고, 부품은 매끄러운 바닥 위에 앉습니다. {{ui:archPart.smoothTexture}} 옵션으로 부품 하나에 대해 이 기능을 끌 수 있습니다. 나중에 부품을 옮겼다면 텍스처를 다시 만드세요.

{{ui:archPart.addCutout}}는 부품 뒤에 필요한 개구부를 구멍으로 제자리에 놓습니다. 조명을 위한 유리창 뒤의 개구부, 지붕창 아래의 개구부, 속이 빈 굴뚝이 지붕을 뚫고 내려가는 연도 등입니다. {{ui:archPart.wall}}은 그 깊이를 정합니다. 벽이나 지붕과 그룹화하면 그것을 뚫고 지나갑니다.

{{ui:inspector.separateParts}}은 건물 부품을 색마다 하나의 바디로 나눕니다: 틀, 문짝, 판넬, 유리, 간판, 글자. 각 조각은 원래 자리에 그것이 무엇인지에 맞는 색으로 남으므로, 색을 바꾸거나 고유한 텍스처를 주거나 문에 경첩을 달거나 유리와 글자를 다른 필라멘트로 출력할 수 있습니다. 조각들은 붙어 있던 곳에서 여전히 겹치므로 합치면 다시 그 부품이 됩니다. 나눈 부품은 설정을 잃으니 먼저 크기를 정하세요.

### 단계별 따라 하기: 창문이 있는 벽돌 벽

1. 벽으로 쓸 {{ui:shape.box}}를 넣고 크기를 예를 들어 100 × 4 × 70 mm로 정합니다.
2. 라이브러리에서 {{ui:library.section.architecture}}를 열고 창문을 벽 앞면으로 끌어다 놓습니다. 창문은 등을 벽에 대고 벽 위에 똑바로 섭니다.
3. 원하면 창문 카드의 {{ui:archPart.model}}에서 다른 부품을 고르고, {{ui:archPart.width}}와 {{ui:archPart.height}}를 설정합니다.
4. 집 안에 조명을 넣으려면 {{ui:archPart.wall}}을 벽 두께(여기서는 4 mm)로 설정하고 {{ui:archPart.addCutout}}를 클릭합니다. 벽과 절개부를 선택하고 {{ui:editor.tool.group}}([[Ctrl]]+[[G]])를 클릭하면 벽에 유리창 뒤의 개구부가 생깁니다.
5. 벽을 선택하고 {{ui:inspector.surfaceTexture}}를 열어 {{ui:surfaceTexture.bricks}}을 고릅니다. 벽돌은 창문 둘레에서 멈추고, 창문을 붙일 매끄러운 바닥이 남습니다.
6. 창문은 새 부품이 놓인 그대로 등을 대고 눕혀 출력한 뒤 그 바닥에 붙입니다. 또는 벽을 등을 대고 눕힌 채 창문을 벽과 함께 출력할 수도 있습니다. 경사진 창턱에는 서포트가 필요 없습니다.

### 집 지붕

{{ui:shape.houseRoof}}은 모형 집에 바로 쓰는 지붕입니다. {{ui:library.section.architecture}}에 있습니다. 평평한 밑면으로 놓여 있어 서포트 없이 출력되며, 벽 위에 올리면 됩니다. {{ui:houseRoof.type}}에서 {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}}(정사각형 집 위에서는 피라미드), {{ui:houseRoof.type.halfHip}}, 아래쪽이 가파른 {{ui:houseRoof.type.gambrel}}과 {{ui:houseRoof.type.mansard}}, {{ui:houseRoof.type.shed}}을 고를 수 있습니다.

![나란히 놓은 여섯 가지 지붕 종류입니다.](shot:house-roofs)

벽 바깥쪽에서 잰 집 크기를 {{ui:houseRoof.length}}와 {{ui:houseRoof.width}}에 입력하세요. {{ui:houseRoof.overhang}}가 사방에 더해지고 {{ui:houseRoof.pitch}}가 높이를 정합니다. 핸들로도 크기를 바꿀 수 있으며, 그때는 기울기가 따라 바뀝니다.

지붕은 속이 차 있습니다. 안에 조명을 넣으려면 밑면을 열고 {{ui:editor.tool.hollow}}를 사용하세요. {{ui:inspector.surfaceTexture}}의 {{ui:surfaceTexture.roof}}로 널이나 기와를 덮을 수 있고, 도머와 굴뚝은 경사면에 놓입니다.

### 창틀

{{ui:shape.windowFrame}}은 같은 크기의 개구부가 있는 평평한 틀로, 밀리미터 단위로 맞출 수 있습니다. N 스케일의 사무실 창, 공장 창 한 줄, 살이 있는 창에 씁니다. {{ui:library.section.architecture}}에 있습니다. {{ui:prop.width}}와 {{ui:windowFrame.windowHeight}}는 창의 바깥 치수, {{ui:windowFrame.depth}}는 두께입니다. 출력할 때처럼 등을 대고 눕습니다.

- {{ui:windowFrame.columns}}와 {{ui:windowFrame.rows}}: 3과 1은 나란히 세 개, 1과 3은 위아래로 세 개, 2와 3은 유리 여섯 장짜리 창입니다.
- {{ui:windowFrame.border}}는 개구부 둘레의 폭, {{ui:windowFrame.divider}}은 그 사이 살의 폭입니다.

개구부는 남는 공간을 나눠 모두 같은 크기가 됩니다. {{ui:windowFrame.divider}} 아래 줄에 각 개구부의 안치수가 나옵니다. 숫자에 여유가 없으면 몇 개가 들어가는지 알려 주고, 들어갈 때까지 틀은 막힌 채로 있습니다. 테두리나 살이 0.4 mm(일반 노즐의 한 줄)보다 얇아도 경고합니다. 나중에 입력이나 핸들로 크기를 바꿔도 테두리와 살의 폭은 그대로입니다.

예: 18 × 8 mm에 나란히 개구부 3개, 테두리 1 mm, 살 0.8 mm이면 개구부는 4.8 × 6 mm입니다.

### 등받이울 사다리

{{ui:shape.cagedLadder}}는 모형 사일로, 탱크, 공장 건물을 위한 등받이울 고정 사다리로, 밀리미터 치수로 만들어집니다. {{ui:library.section.architecture}}에 있습니다. 벽을 뒤에 두고 서 있으며 하나로 이어진 바디로 나옵니다. {{ui:cagedLadder.height}}는 사다리 높이이며, 높이면 가로대가 늘어나고, {{ui:cagedLadder.cageEnd}} 값도 함께 높이면 등받이울의 링도 늘어납니다. {{ui:cagedLadder.cage}}로 등받이울을 켜거나 끕니다. 링은 양 끝과 그 사이에 고르게 놓입니다.

{{ui:cagedLadder.firstRung}} 아래 줄은 안쪽 너비, 가로대와 링 개수, 벽에서의 깊이를 보여 주고, 맞지 않거나 0.4 mm보다 얇은 것이 있으면 경고합니다.

예: 높이 45 mm, 너비 4.8 mm, 옆기둥과 가로대 0.65 mm, 3 mm부터 3 mm마다 가로대를 두면 14개, 안쪽 너비 3.5 mm입니다. 링 간격을 최대 9 mm로 한 15~42 mm 등받이울은 15, 24, 33, 42 mm에 링이 있습니다.

### 출입 계단

{{ui:shape.entryStairs}}은 모형 건물의 높은 문 앞에 놓는 층계참이 있는 짧은 계단으로, 밀리미터 단위 치수로 만들어집니다. {{ui:library.section.architecture}}에 있습니다. 벽을 등지고 서며 하나로 이어진 바디가 되어, 따로 출력해 문 앞에 붙일 수 있습니다. {{ui:entryStairs.rise}}은 층계참, 곧 문턱의 높이입니다. {{ui:entryStairs.risers}}를 늘리면 한 단이 낮아지고 계단이 길어지지만 층계참은 그대로입니다.

{{ui:entryStairs.style}}은 콘크리트(막힌 단) 또는 목재(옆판 두 개 사이의 판)입니다. {{ui:entryStairs.railing}}은 올라가는 방향에서 보아 왼쪽, 오른쪽 또는 양쪽에 기둥과 손잡이를 달며, 단마다 기둥이 하나씩 섭니다. {{ui:entryStairs.landing}} 아래 줄에 챌판 높이, 전체 폭, 벽에서 나온 거리가 나옵니다.

예 (N 스케일): 문턱까지 3.6 mm를 3단, 유효 폭 6.5 mm, 디딤판 1.3 mm, 층계참 4 mm로 하면 1.2 mm 챌판 세 개와 벽에서 6.6 mm가 됩니다. 4단으로 바꿔도 층계참은 3.6 mm에 남습니다.

### 그레이팅 플랫폼

{{ui:shape.gratingPlatform}}은 모형 산업 건물을 위한 층계참이나 통로로, 바닥은 강철 그레이팅이고 둘레에 난간이 있습니다. 등받이울 사다리, 출입 계단과 잘 어울립니다. {{ui:library.section.architecture}}에 있습니다. 출력할 때처럼 평평하게 놓이며 하나로 이어진 바디가 됩니다. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}}, {{ui:gratingPlatform.frame}}로 바닥을 정합니다. 테두리 안쪽은 그레이팅이 저절로 채웁니다.

![철도 모형용 부품 세 개입니다. 등받이울 사다리, 출입 계단, 난간이 있는 그레이팅 플랫폼입니다.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}}은 판 위의 부조(바가 깊이 {{ui:gratingPlatform.reliefDepth}}의 꽉 찬 받침 위에 섭니다. 아주 작은 축척용)이거나 뚫림(바 사이에 실제 틈이 있고 모든 바가 테두리에 이어집니다)입니다. 서로 바꿔도 바닥 크기, 윗면, 난간은 그대로입니다. 메인 바는 고르게 놓이므로 틈은 모두 {{ui:gratingPlatform.gap}} 이상입니다. {{ui:gratingPlatform.barsAlong}}은 무늬를 90° 돌립니다. {{ui:gratingPlatform.minimum}} 아래 줄에 바의 개수, 실제 틈, 크로스 바 간격이 나오며, 뚫린 그레이팅의 바나 틈, 또는 난간이 출력 최소값보다 얇으면 경고합니다.

가장자리마다 난간 스위치가 따로 있습니다. {{ui:gratingPlatform.postSpacing}}은 기둥 사이의 최대 거리입니다. {{ui:gratingPlatform.midrail}}와 {{ui:gratingPlatform.toePlate}}은 중간 가로대와 바닥 쪽 판을 더합니다. {{ui:gratingPlatform.opening}}는 사다리나 계단을 위해 한 가장자리의 난간에 틈을 내고 양옆에 기둥을 세웁니다. {{ui:gratingPlatform.openingOffset}}는 앞쪽과 뒤쪽 가장자리에서는 왼쪽 끝부터, 왼쪽과 오른쪽 가장자리에서는 뒤쪽 끝부터 잽니다.

예 (N 스케일): 12 × 8 mm, 테두리 0.8 mm, 네 가장자리 모두 난간, 왼쪽 가장자리 모서리에서 2 mm 떨어진 4 mm 개구부(짧은 변의 가운데). 메인 바 0.3 mm에 틈을 0.5 mm 이상으로 하면 바 7개와 0.54 mm 틈이 되고, 크로스 바 간격을 1.5 mm 이하로 하면 6개가 1.49 mm 간격으로 놓입니다.

### 격자 철탑

{{ui:shape.latticeTower}}은 모형 풍경에 쓰는 안테나 탑의 부품입니다. {{ui:library.section.architecture}}에 있습니다. {{ui:latticeTower.part}}에서 {{ui:latticeTower.section}}, 안테나 파이프용 슬리브가 있는 {{ui:latticeTower.top}}, {{ui:latticeTower.basePlate}}, {{ui:latticeTower.topPlate}} 중 하나를 고릅니다. 실제 탑은 다리가 보통 30 cm 간격으로 서 있습니다. 1:10 축척이라면 {{ui:latticeTower.face}} 값은 30 mm입니다.

![빌드 플레이트 위에 받침판, 구간, 상단을 조립한 안테나 마스트와 개별 부품이 나란히 놓여 있고, 오른쪽에 격자 철탑 설정이 표시되어 있습니다.](shot:lattice-tower)

{{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}}, 핀이 같은 부품은 서로 쌓을 수 있습니다. 한 부품의 다리 위에 있는 핀이 다음 부품 아래의 구멍에 들어갑니다. 바닥판 하나, 원하는 만큼의 중간 구간, 상단 구간 하나를 출력해 조립하세요. {{ui:latticeTower.pin}} 값을 0으로 하면 핀과 구멍이 없어집니다.

철도 모형이라면 먼저 {{ui:archPart.scale}} 항목을 고릅니다. 탑의 모든 치수가 함께 바뀌고 {{ui:latticeTower.play}} 및 {{ui:latticeTower.bolt}} 값만 그대로입니다. 그런 다음 원하는 치수를 실제 치수 나누기 축척으로 입력합니다. N이라면 예를 들어 `50ft/160`입니다. 작은 축척에서는 막대가 너무 얇아 출력할 수 없으므로 {{ui:latticeTower.minRod}} 값이 0.8 mm로 바뀝니다. 탑은 실물보다 조금 굵어지고 다리에 핀이 들어갈 자리는 없습니다.

{{ui:latticeTower.bracing}}은 다리를 잇는 방식을 정합니다. 칸은 고르게 나뉘며 어느 칸도 {{ui:latticeTower.bay}}보다 높지 않습니다. {{ui:latticeTower.end}} 값을 크게 하면 다리 양 끝이 비어 있어, 예를 들어 기초에 심을 수 있습니다.

디자인에서 부품을 조립하려면 가운데를 맞춰 정렬한 다음, 각 부품의 바닥이 아래 다리의 윗면에 닿을 때까지 들어 올리세요. 그러면 핀이 구멍 안에 들어갑니다.

위로 갈수록 좁아지는 탑을 만들려면 중간 구간이나 상단 구간에서 {{ui:latticeTower.faceTop}} 값을 {{ui:latticeTower.face}} 값보다 작게 하세요. 그 위의 다음 부품에는 이 값을 {{ui:latticeTower.face}} 값으로 넣습니다. 다리가 세 개이면 이런 부품들의 중심이 위아래로 겹치지 않으므로 {{ui:mate.mode.point}} 기능으로 맞추세요.

{{ui:latticeTower.part}}의 {{ui:latticeTower.wallBracket}}은 탑을 벽에 고정합니다. 고리 두 개가 다리 두 개를 감싸고, 나사 두 개가 띠판을 벽에 고정합니다. {{ui:latticeTower.reach}}는 다리 가운데까지 잽니다. 눕혀서 출력합니다. 두 구간이 만나는 곳에 끼웁니다. 고리를 위에서 다리에 끼운 다음 다음 구간을 올리세요. 두 구간의 {{ui:latticeTower.end}} 값을 합한 것이 {{ui:latticeTower.bracketHeight}}보다 커야 합니다. 위로 갈수록 좁아지는 탑에서는 브래킷의 {{ui:latticeTower.face}} 값을 그 이음매에서의 탑 값과 같게 하세요. 고리가 빡빡하면 {{ui:latticeTower.play}} 값을 늘리세요.

## 파이프 클램프

{{ui:shape.pipeClamp}}는 파이프나 봉을 감싸고 나사와 너트로 조이는 클램프입니다. {{ui:library.section.connections}}에 있습니다. 출력 방향 그대로 평평하게 놓이며 파이프 축은 수직, 나사 축은 수평입니다.

![일체형 파이프 클램프, 한쪽 날개에 너트가 들어가는 홈이 파여 있습니다.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}}에서 {{ui:pipeClamp.onePiece}}과 {{ui:pipeClamp.twoHalves}}를 전환합니다. {{ui:pipeClamp.strap}}은 벽 고정용 평면 귀 2개, 관통 구멍, 선택적 머리 카운터보어가 있는 반고리를 만듭니다(너트 포켓 없음, 단일 파이프 전용). {{ui:pipeClamp.singleEar}}를 켜면 한쪽에만 귀가 있는 1홀 새들이 됩니다. {{ui:pipeClamp.slots}}(파이프 하나일 때만)을 켜면 구멍 안쪽에 전체 너비에 걸쳐 좁은 슬롯이 파여, 굵은 파이프에 끼울 때 링이 무리한 힘을 받지 않고 휘어집니다. {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}}, {{ui:pipeClamp.slotDepth}}로 조절하며, 바깥쪽 벽은 항상 1.2 mm 이상 남습니다. {{ui:pipeClamp.pClip}}은 케이블이나 파이프를 거의 한 바퀴 감싸는 얇은 밴드로, 양 끝이 같은 쪽에 둥근 탭으로 {{ui:pipeClamp.gap}}만큼 띄워 겹쳐 나오며 벽면 나사 하나로 두 탭을 함께 관통해 고정합니다(파이프 1개 전용, 머리 카운터보어 및 너트 포켓 없음).
- {{ui:pipeClamp.spacer}}({{ui:pipeClamp.strap}}일 때만)을 켜면 새들과 벽 사이에 들어가는 별도의 판이 추가되어 파이프가 {{ui:pipeClamp.spacerThickness}}만큼 벽에서 떨어집니다. 윤곽과 나사 구멍이 새들과 같고, 바로 출력할 수 있게 새들 옆에 놓입니다. 그만큼 더 긴 나사를 고르세요.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}}, {{ui:pipeClamp.wall}}이 링을 정하며 {{ui:pipeClamp.widthAlongPipe}}가 상자 높이입니다.
- {{ui:pipeClamp.gap}}은 나사가 조이는 틈이고 {{ui:pipeClamp.screwSize}}는 M3~M8 구멍, 머리 매립, 너트 홈을 정합니다.
- {{ui:pipeClamp.earLength}}는 링 바깥으로 귀를 늘려 와셔 공간을 확보합니다({{ui:pipeClamp.pClip}} 제외). 구멍은 가운데에 유지되며 나사와 홈에 필요한 길이보다 짧아지지 않습니다.
- {{ui:pipeClamp.sinkHead}}와 {{ui:pipeClamp.nutPocket}}은 각각 끌 수 있습니다.
- {{ui:pipeClamp.diameter2}}를 0보다 크게 하면 첫 번째 링 옆에 자체 지름의 두 번째 링이 붙어 두 파이프를 나란히 잡습니다. 한 조각이면 각 링이 자기 쪽 끝에 틈과 나사를 따로 갖고, 두 조각이면 틈 하나가 두 링을 관통하고 양끝에 나사가 하나씩 들어갑니다. {{ui:pipeClamp.screwRows}}는 넓은 클램프에 나사를 나란히 여러 개 넣으며, 폭이 그에 맞춰 커집니다.

{{ui:pipeClamp.parts}} 아래 줄에서 맞는 나사(ISO 4762)와 너트를, 새들이나 P-클립이라면 맞는 벽면 나사를 확인할 수 있습니다. {{ui:pipeClamp.widthAlongPipe}}는 바디가 닫힌 상태를 유지하도록 나사 머리나 너트 홈이 들어가는 최소 폭(입력란 아래에 표시됨)에서 멈춥니다.

## 열쇠 구멍 걸이

{{ui:shape.keyhole}}는 액자의 열쇠 구멍 홈을 하나의 구멍으로 만든 것으로, 어떤 부품이든 벽의 못이나 나사에 걸 수 있습니다. {{ui:library.section.holes}} 아래에 있습니다. 아래쪽이 열려 있으니 출력 베드에 누워 있는 부품의 뒷면에, 바닥을 베드에 맞춰 넣으세요. 나사 머리를 둥근 구멍에 넣은 뒤 부품을 아래로 밀면 머리가 걸림 턱 뒤에 걸립니다.

- {{ui:prop.keyholeHead}}는 머리가 들어가는 둥근 구멍이며, 턱 뒤의 공간도 같은 폭입니다. {{ui:prop.keyholeLength}}은 둥근 구멍 끝에서 홈 끝까지 열쇠 구멍 전체 길이입니다.
- {{ui:prop.keyholeShank}}는 나사 몸통이 지나가는 좁은 홈, {{ui:prop.keyholeLip}}은 머리가 걸리는 턱, {{ui:prop.keyholeDepth}}는 포켓의 깊이입니다. 그 위로 재료를 최소 1.5 mm 남기세요.

위에서 보면 홈은 사용자 반대쪽을 향합니다. 부품을 걸었을 때 위쪽을 향하도록 형태를 돌리세요. 공간의 평평한 천장은 짧은 브리지라서 서포트 없이 출력됩니다.

![구멍 형태의 열쇠구멍 걸이. 속성에 머리 구멍, 슬롯 길이, 축 슬롯, 턱이 표시됩니다.](shot:keyhole)

## 블록

{{ui:library.section.bricks}}에는 이미 가진 블록의 돌기에 끼워지는 블록이 있습니다: 플레이트, 블록, 타일, 베이스판, 경사 블록, 원형 블록, 원뿔, 코너 플레이트, 아치, 구멍 블록. 각 항목은 출발점이며, 속성에서 어떤 크기로든 만들 수 있습니다. 부품은 이 시스템이 수십 년간 써 온 치수로 만들어집니다. 돌기에서 돌기까지 8 mm, 플레이트 높이 3.2 mm, 블록 높이는 플레이트 세 장입니다. 돌기에 글자나 제조사 이름이 없는 단순한 부품만 만듭니다.

![스터드가 있는 플레이트 위의 2 × 4 블록과 그 설정: 종류, 일반 크기, 스터드 수로 센 길이와 너비, 플레이트 수로 센 높이.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} 기어와 바퀴는 십자 구멍에 끼운 가지고 있는 십자 축에서 돕니다. 기어는 크기 1스터드당 이가 8개라서, 두 기어는 축 간격이 두 크기를 더한 값의 절반일 때 맞물립니다. 3스터드 기어 두 개라면 3스터드 간격입니다. 기어와 바퀴는 눕혀서 출력하세요. 기어에서는 {{ui:prop.boreRotation}}으로 이의 위치를 바꾸지 않고 십자 구멍을 각도만큼 회전할 수 있고, 옆 버튼으로 반 치 오프셋을 한 번에 설정할 수 있습니다.

{{ui:library.section.bricksAdapter}}: 나만의 도형을 블록에 맞추는 세 가지 부품입니다. {{ui:brick.type.studHoles}}, {{ui:brick.type.undersideHole}}: 잘라 내는 부품입니다. 도형의 평평한 밑면과 같은 높이에 놓고 함께 그룹으로 묶으세요. {{ui:brick.type.studHoles}}: 돌기마다 구멍을 하나씩 내며, 비스듬한 벽 사이를 포함해 평평한 밑면이면 어디에나 맞습니다. {{ui:brick.type.undersideHole}}: 플레이트의 빈 공간 전체를 한 번에 잘라 내고 튜브는 남깁니다. 깊이는 {{ui:brick.plates}} 설정으로 정합니다. {{ui:brick.type.looseStuds}}: 평평한 윗면에 씁니다. 위에 놓고 함께 그룹으로 묶으면 그곳에 블록을 끼울 수 있습니다. {{ui:brick.play}} 설정은 세 가지 모두에 적용됩니다.

{{ui:brick.type.axleHole}}: 돌기 네 개가 만나는 곳에서 축이 플레이트를 수직으로 통과합니다. {{ui:brick.type.gutter}}은 돌기 대신 길게 홈이 있고, {{ui:brick.type.steps}}은 뒤로 갈수록 한 줄씩 높아집니다. {{ui:brick.type.figure}}은 돌기 두 개 위에 서는 한 덩어리의 작은 사람입니다. {{ui:brick.plates}}로 어린이나 어른이 되고, 코가 있는 쪽이 앞입니다. {{ui:brick.type.movingFigure}}은 같은 사람을 네 부품으로 나눈 것입니다. 놓인 그대로 출력하고 머리와 팔을 딸깍 소리가 날 때까지 끼우면 머리가 돌아가고 팔이 움직입니다. {{ui:brick.play}}로 관절을 더 헐겁게 하거나 더 빡빡하게 합니다. 보통보다 큰 인형은 머리의 구멍이 저절로 조금 더 넓어져 머리를 끼우기 쉽습니다.
이미 가지고 있는 블록의 스터드에 맞습니다.

- {{ui:brick.type}}은 부품의 종류를 바꿉니다. 플레이트, 블록, 타일, 베이스판은 모두 {{ui:brick.type.block}}이며, 높이, 돌기, 아랫면만 다릅니다.
- {{ui:brick.commonSize}}는 흔히 쓰는 크기를 바로 고릅니다. {{ui:brick.length}}와 {{ui:brick.width}}는 돌기 수를, {{ui:brick.plates}}는 플레이트 수를 셉니다. 1은 플레이트, 3은 블록입니다. 그 아래 줄에 크기가 mm로, 경사 블록이면 각도도 표시됩니다.
- {{ui:brick.studs}}: {{ui:brick.studs.none}}은 타일, {{ui:brick.studs.center}}는 어긋난 플레이트가 됩니다. {{ui:brick.hollow}}는 아래 돌기를 잡아 주는 튜브를 만듭니다. 끄면 베이스판처럼 아랫면이 꽉 찹니다.
- {{ui:brick.scale}}: {{ui:brick.scale.large}}는 모든 것을 2배로, {{ui:brick.scale.mini}}는 절반으로 만듭니다. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}}는 프린터에 맞게 맞춤을 조정합니다. 먼저 2 × 2 블록을 출력해 가지고 있는 블록에 끼워 보세요. 너무 꽉 끼면 0.05 올리고, 너무 헐거우면 내립니다. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} 값은 {{ui:brick.playTubes}} / {{ui:brick.playPins}}에서 설정합니다.
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} 0이면 구멍의 너비는 기본 크기에서 4.8 mm이며, {{ui:brick.play}} 값을 따르지 않습니다. 이 항목을 보려면 {{ui:brick.playUnderOwn}} 항목을 켜세요.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} 일반 크기에서는 1.2 mm가 보통이며, 1.5 mm부터는 벽이 아래 돌기에 닿습니다. 먼저 블록 하나로 시험해 보세요. 벽이 두꺼울수록 블록을 떼어 내기 어려워집니다. {{ui:brick.playForAll}} 기능은 벽 두께도 함께 전달합니다.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

상자는 설정을 따릅니다. 자유 크기가 아닐 때는 상자를 끌거나 크기를 입력하면 가장 가까운 정수 개의 돌기와 플레이트로 맞춰지므로 부품이 늘어나지 않고 다른 블록에도 계속 맞습니다. 블록은 돌기가 위로 오게, 서포트 없이 출력하세요.

## 화살표

{{ui:shape.arrow}}는 손잡이가 도는 방향처럼 방향을 알려 주는 납작한 화살표입니다. 면에 올려놓고 다른 도형처럼 돌출하거나 파낼 수 있습니다.

![곧은 화살표와 굽은 화살표. 굽은 화살표가 선택되어 있고 오른쪽에 그 설정이 보입니다.](shot:arrow-shape)

- 직선 화살표는 길이 방향을 가리키며 {{ui:prop.arrowHeadWidth}}가 너비입니다. 곡선 화살표는 원을 따라 시계 방향으로 돕니다. {{ui:prop.diameter}}는 머리의 바깥 가장자리, {{ui:prop.arrowAngle}}는 얼마나 도는지입니다.
- {{ui:prop.arrowShaft}}와 {{ui:prop.arrowHead}}로 모양을 정하고, {{ui:prop.arrowDouble}}로 머리를 하나 더 붙이며, {{ui:prop.arrowReverse}}로 곡선 화살표의 방향을 바꿉니다.

## 달걀

{{ui:library.section.basic}}에 있는 {{ui:shape.egg}}은 처음에는 속이 찬 달걀입니다. {{ui:prop.eggParts}}에서 그 대신 속이 빈 두 반쪽(예를 들어 부활절에 사탕을 숨길 때)이나 들쭉날쭉한 금을 고를 수 있습니다.

- {{ui:prop.width}}와 {{ui:prop.height}}는 언제나 닫힌 달걀의 크기이며, 두 부분이 나란히 놓이면 자리를 더 차지합니다. {{ui:prop.eggWidest}}은 달걀의 가장 넓은 부분이 바닥에서 얼마나 높은지 정합니다. {{ui:prop.eggBase}}이 있으면 안정되게 서고, 없으면 한 조각 달걀은 출력 베드에 거의 닿지 않습니다. {{ui:prop.eggHole}}은 달걀 끝을 지나며, 한 조각 달걀에서는 바닥까지 뚫립니다.
- 두 반쪽은 가장 넓은 곳에서 나뉩니다. {{ui:eggParts.screw}}: 나사산이 둘을 잡아 줍니다({{ui:prop.pitch}}로 나사산이 얼마나 굵은지 정합니다). {{ui:eggParts.slip}}: 마찰이 둘을 잡아 줍니다. {{ui:eggParts.click}}: 돌기가 홈에 딸깍 걸립니다. 이런 달걀은 너비가 20 mm 이상, 높이가 30 mm 이상이며, 더 작은 달걀은 이 크기로 커집니다.
- {{ui:eggParts.hinge}}: 달걀이 상자처럼 열리고 닫힙니다. 두 반쪽을 놓인 그대로 출력해 맞춘 다음, 1.75 mm 필라멘트 조각을 핀으로 경첩에 끼웁니다. 필요한 길이는 {{ui:prop.eggParts}} 아래에 표시됩니다. 앞쪽에서는 돌기가 딸깍 잠기고(세기는 {{ui:prop.eggBead}}로 정합니다), 그 위의 작은 탭으로 엽니다. 여기서는 목의 길이가 정해져 있습니다.
- {{ui:prop.eggNeck}}는 아래 반쪽이 위 반쪽에 들어가는 깊이이며, 목이 길수록 더 잘 잡아 줍니다. {{ui:prop.bearingClearance}}은 둘 사이의 한쪽 간격입니다. 너무 빡빡하면 늘리고 너무 헐거우면 줄이세요. 새 달걀에서는 (출력 장에서 설명하는) 끼워맞춤 테스트로 프린터의 유격을 측정한 적이 있으면 그 값에서 시작하고, 그렇지 않으면 0.2 mm로 시작합니다. 밀어 끼우는 두 반쪽은 마찰로만 고정되므로 그 절반 값에서 시작합니다. 딸깍식에서 얼마나 단단히 닫히는지는 간격이 아니라 {{ui:prop.eggBead}} 값이 정합니다. 끼워지지 않으면 줄이고 너무 쉽게 빠지면 늘리세요.
- {{ui:eggParts.crack}}: 홈이 달걀 둘레를 지그재그로 돕니다. {{ui:prop.eggCrackWidth}}와 {{ui:prop.eggCrackDepth}}로 정합니다. {{ui:eggParts.broken}}: 들쭉날쭉한 가장자리가 서로 맞물리는 속 빈 껍데기 두 개이며, 둘을 잡아 주는 이음은 없습니다. 두 경우 모두 {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}}, {{ui:prop.eggCrackAt}}로 금의 모양을 정합니다.
- 달걀은 크기에 맞는 변의 수로 그려집니다. {{ui:prop.sidesFollowSize}} 설정을 끄면 {{ui:prop.sides}} 값을 32에서 512까지 4 단위로 직접 정할 수 있으며, 이 값은 둘레와 아래에서 위로 가는 방향에 모두 적용됩니다. 서로 끼워지는 반쪽은 사이의 틈이 유지되도록 크기에 필요한 것보다 거칠어지지 않습니다. 정밀 바디는 항상 둥급니다.

반쪽과 껍데기는 바로 출력할 수 있게 나란히 놓이며, {{ui:inspector.separateParts}}로 두 개의 개체가 됩니다. 이미 속이 비어 있고, 두께는 {{ui:prop.bentTubeWall}}로 정합니다. 어떤 형태든 달걀은 정밀 바디이며, STEP 내보내기에서도 그대로 저장됩니다. 한 조각 달걀은 {{ui:editor.tool.hollow}}로 속을 비웁니다. 금이 있는 달걀은 벽이 {{ui:shell.direction.inward}} 두꺼워지면 삼각형 메시가 됩니다. {{ui:prop.eggPointedCeiling}}은(는) 기본으로 켜져 있어 안쪽이 끝으로 뾰족하게 좁아지며 둥근 끝부분이 서포트 없이 출력됩니다. 끄면 바깥쪽과 같은 둥근 속이 됩니다. 낮고 넓은 달걀에는 이렇게 가파른 천장이 들어갈 자리가 없어 서포트가 필요할 수 있으며, 이전 버전의 달걀도 마찬가지입니다.

![앞에는 나사로 결합되는 두 반쪽 달걀, 그 뒤에는 들쭉날쭉한 금이 간 한 조각 달걀이 있고, 옆의 설정에는 너비, 높이, 부분, 가장 넓은 곳이 있습니다.](shot:egg)

속이 빈 반쪽과 깨진 껍질에서는 {{ui:shell.openWall}}을 켜면 접합부 링, 결합부, 경첩 마디, 손잡이 탭, 평평한 바닥, 끈 구멍은 막힌 채로 두고 양쪽 반쪽에 관통 보로노이 셀을 뚫습니다. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}}, {{ui:shell.openWallShuffle}}로 패턴을 조절하며, {{ui:shell.openWallSupportFree}}는 기본으로 켜져 있어 출력 방향에서 셀 꼭대기를 뾰족하게 만들어 서포트 없이 출력할 수 있습니다. {{ui:shell.openWall}}을 켜면 끝부분까지 벽 두께가 균일하도록 {{ui:prop.eggPointedCeiling}}이 꺼집니다(원하면 다시 켤 수 있습니다; 그러면 끝부분 근처의 안쪽도 서포트 없이 출력됩니다).

![열린 보로노이 벽이 있는 경첩 달걀의 두 반쪽이 나란히 놓여 있고 옆에 설정이 표시된 모습.](shot:egg-open-wall)

## 형강 바

{{ui:library.section.basic}}에 있는 {{ui:shape.profileBar}}는 구조용 형강의 단면을 가진 곧은 막대로, 프레임, 레일, 보강재에 씁니다. {{ui:prop.profileBarType}}에서 단면을 고릅니다: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}}, {{ui:profileBar.insert}}.

- {{ui:prop.width}}와 {{ui:prop.height}}는 단면의 바깥 치수이고 {{ui:prop.length}}는 막대의 길이입니다. {{ui:prop.profileBarWeb}}는 서 있는 부분의 두께, {{ui:prop.profileBarFlange}}는 그에 가로놓인 판의 두께이며, {{ui:prop.profileBarRadius}}은 그 사이의 모서리를 둥글게 합니다. 너비와 높이가 같은 I형이 H형입니다. U형에서는 웹이 바닥이고 플랜지가 양쪽 벽입니다.
- {{ui:profileBar.c}}: {{ui:profileBar.u}}과 같지만 양쪽 끝이 짧은 립으로 다시 안쪽으로 꺾인 모양으로, 금속 건축에 쓰입니다. {{ui:prop.profileBarLipLength}}는 립이 안쪽으로 뻗은 길이이며 바깥쪽에서 잽니다. 립의 두께는 옆면과 같습니다({{ui:prop.profileBarFlange}}). 립을 바닥에 대고 서므로 출력할 때 윗면만 브리지가 됩니다.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}}에서 높이 7.5 또는 15 mm인 35 mm DIN 레일을 고를 수 있습니다. 두 플랜지를 바닥에 대고 놓이며, {{ui:prop.profileBarHat}}은 솟은 부분의 바깥 치수입니다. 클립이 계속 맞도록 {{ui:prop.profileBarFlange}}는 원래 치수에 가깝게 두고, 레일이 무게를 받아야 하면 {{ui:prop.profileBarWeb}}를 키우세요. 플라스틱은 강철보다 먼저 휩니다.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}}에서 20, 30, 40 mm를 고를 수 있고 각 면에 홈이 하나씩 있습니다. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}}, {{ui:prop.profileBarBore}}은 바꿀 수 있습니다. 홈은 제조사마다 다르니 먼저 너트를 재어 보세요. 20 × 40 mm는 긴 면마다 홈이 두 개, 짧은 면마다 하나씩 있습니다.
- {{ui:profileBar.insert}}: {{ui:profileBar.slotted}}의 홈에 끝에서 밀어 넣어 바깥면과 평평하게 홈을 막습니다. {{ui:prop.profileBarSize}}에서 맞는 프로파일을 고르고, {{ui:prop.snapFitClearance}}은 각 면의 간격입니다. 넓은 면으로 놓이므로 서포트 없이 출력됩니다. 다른 홈에는 너비, 높이와 두 두께를 바꾸세요.
- {{ui:profileBar.slotted}} 설정의 {{ui:prop.profileBarFill}}은 홈을 바닥까지 채우는 속이 찬 막대를 옆에 놓습니다. 프로파일의 크기와 길이를 따르며, {{ui:prop.profileBarFillPlay}}은 각 면의 간격입니다. 끝에서 밀어 넣고 서포트 없이 출력됩니다. 프로파일을 삭제해도 채움은 남으므로 따로 출력할 수 있고, 다른 홈에는 복사해서 쓰면 됩니다.
- {{ui:prop.profileBarSnap}}는 바깥에서 홈에 끼워지는 덮개입니다. 두 다리가 양쪽에서 턱 뒤에 걸립니다. {{ui:prop.profileBarSnapGrip}}은 다리가 각 턱 뒤로 얼마나 들어가는지입니다. 한쪽 끝에서 다른 쪽 끝으로 눌러 끼우고, 뺄 때는 덮개와 턱 사이에 작은 드라이버를 밀어 넣고 들어 올리세요. 덮개 면을 아래로 눕혀 서포트 없이 출력되며, 원하는 길이로 자를 수 있습니다.
- 막대가 다른 부품 안에서 미끄러지게 하려면 막대를 복사하고, 복사본을 구멍으로 바꾼 뒤 그 부품과 그룹으로 묶으세요. {{ui:prop.profileBarClearance}}는 구멍의 단면을 각 면에서 키웁니다. 길이는 그대로이니 구멍이 부품 양 끝에서 조금 튀어나오게 두세요.

모든 단면은 정확한 바디입니다. 모서리를 둥글게 하거나 모따기할 수 있고, STEP 내보내기도 그대로 기록합니다.

![나란히 놓인 아홉 가지 단면: I, T, U, C, Z, L, DIN 레일, 홈 프로파일과 홈 덮개.](shot:profile-bar)

![홈 프로파일과 그 옆에 놓인 두 가지 채움: 속이 찬 것과 딸깍 끼워지는 덮개.](shot:profile-bar-fillers)

## 골판

{{ui:library.section.architecture}}에 있는 {{ui:shape.corrugatedSheet}}은 모형 집, 창고, 헛간의 지붕과 외벽에 씁니다. {{ui:prop.corrugatedType}}에서 단면을 고릅니다: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}}, {{ui:corrugated.seam}}.

- {{ui:prop.width}}와 {{ui:prop.height}}는 단면의 바깥 치수이고, {{ui:prop.length}}는 골을 따라가는 길이입니다. {{ui:prop.corrugatedThickness}}는 판 자체의 두께입니다.
- {{ui:prop.corrugatedPitch}}는 한 마루에서 다음 마루까지의 거리입니다. 너비에는 항상 정수 개가 들어가므로 판은 맞는 값 중 가장 가까운 피치로 만들어지며, 설정 아래 줄에 그 값이 표시됩니다. 양쪽 가장자리는 평평하게 끝나므로 두 판을 나란히 놓으면 무늬가 이어집니다.
- {{ui:corrugated.rPanel}}과 {{ui:corrugated.agPanel}}은 북미의 금속 건물 대부분에 쓰이는 두 가지 판입니다. 둘 다 실제 판의 비율로 시작합니다. 피치는 R 패널이 높이의 9.6배(12 대 1 1/4인치), Ag 패널이 12배(9 대 3/4인치)입니다. 판의 너비를 피치의 정수배로 하면 비율이 정확히 맞습니다.
- 작은 골은 눕혀서 출력할 수 있습니다. 골이 큰 판은 끝으로 세우세요. 그러지 않으면 마루에 서포트가 필요합니다.

판은 정확한 바디입니다. 구멍을 뚫고 모서리를 둥글게 할 수 있으며, STEP 내보내기도 그대로 기록합니다.

![여섯 가지 골판을 나란히 놓은 모습: 물결형, 사다리꼴, 리브형, R 패널, Ag 패널, 돌출이음.](shot:corrugated-sheet)

## 보석

{{ui:library.section.basic}}의 {{ui:shape.gemstone}}은 장식과 주얼리용 보석을 만듭니다. {{ui:prop.gemCut}}에서 여섯 가지 컷을 고를 수 있습니다: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} 또는 매끄러운 {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}}은 너비 대비 상단 테이블 비율을, {{ui:prop.gemGirdle}}은 수직 테두리 두께(mm)를, {{ui:prop.gemCrown}}은 전체 보석에서 크라운 높이 비율을 정합니다.
- {{ui:prop.gemFlatBack}}은 기본적으로 켜져 있어 접착과 서포트 없는 출력에 알맞습니다. 끄면 뾰족한 전체 보석이 되며, 서포트를 사용하거나 테이블 면을 바닥에 두고 출력합니다.
- 딱 맞는 난집을 만들려면 보석을 복제해 약간 키운 뒤 구멍으로 바꾸어 바탕과 그룹화하세요.

모든 컷은 정확한 CAD 솔리드로 생성되어 모서리 필렛과 STEP 내보내기를 지원합니다.

![여섯 가지 컷을 나란히 놓은 모습.](shot:gemstone)

## 변형 원기둥

{{ui:library.section.basic}}에 있는 {{ui:shape.shapedCylinder}}: 윗면과 아랫면이 각각 다른 정도로 볼록하거나 오목해질 수 있는 원기둥입니다. 위에서 본 모양은 타원, D자, 콩 모양도 될 수 있습니다.

- {{ui:prop.shapedEdge}}: 벽의 높이입니다. {{ui:prop.shapedTop}} 값과 {{ui:prop.shapedBottom}} 값으로 두 면의 가운데를 움직여도 그대로입니다. 가운데 위의 점을 끌어도 됩니다.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}}(두께가 일정한 접시), {{ui:shapedBottomMode.mirror}}(렌즈) 중에서 고릅니다.
- {{ui:prop.shapedTopRim}}, {{ui:prop.shapedBottomRim}}: 가장자리를 둥글게 합니다. {{ui:prop.shapedOpening}}: 고리나 슬리브로 만들며 {{ui:prop.shapedWall}}는 둘레 전체가 같습니다.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}}, {{ui:prop.shapedFullness}}: 윤곽을 정합니다. 100, 50, 0이면 일반 원 또는 타원입니다.

정확한 바디입니다. 속을 비우고, 구멍으로 쓰고, 모서리를 둥글게 할 수 있으며, STEP 내보내기도 그대로 기록합니다.

![변형 원기둥 네 가지: 돔, 접시, 고리, 콩 모양.](shot:shaped-cylinder)

## 구슬 트랙

{{ui:library.section.systems}}에 있는 {{ui:shape.marbleTrack}}: 구슬 굴리기 코스를 만드는 트랙 조각입니다. {{ui:marbleTrack.type}}는 {{ui:marbleTrack.straight}}과 {{ui:marbleTrack.curve}} 중에서 고르며, 360°를 넘는 곡선은 나선이 됩니다. 몇 조각을 출력해 서로 이어 보세요.

- {{ui:marbleTrack.slope}}: 트랙이 내려가는 정도이며 처음부터 끝까지 일정합니다. 6 %는 100 mm에 6 mm입니다. 그 아래 줄에는 한쪽 끝에서 다른 쪽 끝까지 내려가는 높이가 나옵니다. 나선은 구슬이 위층 트랙 아래로 지나갈 수 있을 만큼 가파르게 만들어집니다.
- {{ui:marbleTrack.floor}}: 구슬에는 {{ui:marbleTrack.round}}, 작은 자동차에는 {{ui:marbleTrack.flat}} 옵션을 고르세요. 자동차라면 그 너비를 {{ui:marbleTrack.marble}}에 입력하세요.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}}, {{ui:marbleTrack.wall}}: 단면을 정합니다. 기울기와 상관없이 단면은 양 끝에서 수직으로 서므로, 이 세 값이 같은 조각은 직선이든 곡선이든, 둥글든 평평하든 모두 서로 맞습니다.
- {{ui:marbleTrack.pinHole}}: 양 끝에 두 개씩 있는 구멍입니다. 짧은 1.75 mm 필라멘트 조각을 꽂아 두 트랙을 이으세요. 구멍 깊이는 설정 아래 줄에 나옵니다. 프린터에서 작은 구멍이 빡빡하게 나오면 조금 크게 하세요.
- {{ui:marbleTrack.solid}}: 트랙 아래 공간을 채워 서포트 없이 출력할 수 있습니다. 350°까지 켤 수 있으며, 나선에는 서포트가 필요합니다.

설정을 바꿔도 위쪽 끝은 그 자리에 있습니다. 크기는 설정으로 바꾸세요. 핸들을 끌면 트랙이 늘어나 끝이 다른 조각과 맞지 않게 됩니다.

편집기에서 코스를 만들려면 다음 조각의 위쪽 끝을 앞 조각의 아래쪽 끝에 같은 높이로 맞대세요. 정확한 바디입니다. 모서리를 둥글게 할 수 있으며, STEP 내보내기도 그대로 기록합니다.

![구슬 트랙: 둥근 홈이 있는 직선, 바닥이 평평한 직선, 곡선, 나선.](shot:marble-track)

## 타이어와 휠

{{ui:library.section.mechanics}}에 있는 {{ui:shape.tyre}}와 {{ui:shape.rim}}은 서로 맞는 두 도형으로, 모형 자동차, 트럭, 트랙터와 직접 구상한 작은 바퀴에 쓸 수 있습니다. 둘 다 눕혀진 상태로 놓이며, 차축이 위를 향하고 바퀴의 바깥쪽 면이 위에 옵니다.

![림을 끼운 타이어와 그 옆의 타이어 설정.](shot:tyre-rim)

- **프리셋으로 시작하기:** {{ui:wheel.preset}}에는 완성된 바퀴 일곱 가지가 있습니다: {{ui:wheel.preset.car}}, {{ui:wheel.preset.offRoad}}, {{ui:wheel.preset.tractor}}, {{ui:wheel.preset.truck}}, {{ui:wheel.preset.balloon}}, {{ui:wheel.preset.buggy}}, {{ui:wheel.preset.slick}}. 프리셋은 모든 설정을 한 번에 맞춰 주며, 같은 프리셋의 타이어와 휠은 서로 맞습니다.
- **실제 타이어에서 크기 가져오기:** 실제 타이어에 적힌 규격을 {{ui:wheel.designation}}에 입력하세요. 예: 205/55 R16, 31x10.5 R15, 335/80 R20, 7.50-16, 1300x530-533. 그리고 모형의 {{ui:wheel.scale}}을 1:5에서 1:160 사이에서 고르거나 원하는 축척을 직접 입력하세요. 이 둘로 밀리미터 치수가 계산됩니다. 칸을 비워 두고 {{ui:wheel.diameter}}, {{ui:wheel.width}}, {{ui:wheel.rim}}, {{ui:wheel.rimWidth}}, {{ui:wheel.flange}}를 직접 입력해도 됩니다. 트레드, 허브와 그 밖의 세부도 크기에 따라 커지거나 작아집니다.
- **타이어와 휠을 세트로:** 타이어의 {{ui:wheel.addRim}} 또는 휠의 {{ui:wheel.addTyre}} 버튼은 같은 치수의 짝 부품을 제자리에 놓아 줍니다. {{ui:wheel.play}}은 둘 사이의 틈입니다(처음 값은 0.15 mm). 따로 출력하거나 그룹화해 한 부품으로 만드세요. 한 부품으로 만들 때는 유격을 0보다 조금 작게 해서 둘이 겹치게 하세요.
- **단면:** {{ui:tyre.treadWidth}}, {{ui:tyre.crown}}, {{ui:tyre.shoulder}}, {{ui:tyre.sidewall}}로 평평한 승용차 타이어부터 둥근 벌룬 타이어까지 만들 수 있습니다. {{ui:tyre.hollow}}와 {{ui:tyre.wall}}를 쓰면 부드러운 필라멘트용 속이 빈 타이어가 됩니다.
- **트레드:** {{ui:tyre.tread}}에서 로드, 리브, 슬릭, 올터레인 블록, 머드·군용 블록, V자 블록, 트랙터 러그, 돌기 중에서 고를 수 있습니다. {{ui:tyre.treadCount}}, {{ui:tyre.treadDepth}}, {{ui:tyre.groove}}, {{ui:tyre.treadRows}}, {{ui:tyre.treadAngle}}, {{ui:tyre.treadWrap}}를 설정하세요. {{ui:tyre.treadFlip}}는 차량 반대쪽 바퀴용으로 패턴 방향을 뒤집습니다.
- **사이드월:** {{ui:tyre.text}}로 바깥쪽 사이드월에 원하는 글자를 도드라지게 넣습니다. {{ui:tyre.rings}}과 {{ui:tyre.ribs}}는 링과 짧은 리브를 두른 고리를 더합니다. {{ui:tyre.innerSide}}를 켜면 이 세 가지가 안쪽 사이드월에도 들어갑니다.
- **휠:** {{ui:rim.style}}는 스포크 또는 디스크입니다. {{ui:rim.spokes}}, {{ui:rim.spokeWidth}}, {{ui:rim.spokeTaper}}, {{ui:rim.spokeTwist}}, {{ui:rim.spokeSplit}}를 설정하거나, 스틸 휠이라면 {{ui:rim.holes}}를 설정하세요. {{ui:rim.dish}}를 크게 하면 딥디시 휠이 되고, {{ui:rim.ring}}은 비드락 링이나 트럭 휠의 잠금 링이 됩니다.
- **허브와 차축:** {{ui:rim.hub}}, {{ui:rim.bore}}, {{ui:rim.bolts}}, {{ui:rim.boltCircle}}, {{ui:rim.cap}}을 설정합니다. 볼트는 볼트 머리나 구멍으로 만들 수 있습니다. {{ui:rim.axle}}는 원형, D컷, 사각형, 육각형 차축에 맞출 수 있고 {{ui:rim.axlePlay}}도 줄 수 있습니다. 12 mm 육각형은 1:10 RC 카의 휠 허브에 맞습니다.

**출력:** 타이어는 눕혀서 출력하세요. {{ui:tyre.treadChamfer}}는 트레드 블록마다 아랫면을 45°로 기울여 트레드에 서포트가 필요 없게 하고, 안쪽 사이드월은 무늬 없이 남아 타이어가 빌드 플레이트에 평평하게 놓입니다. 레진 프린터에서는 이 경사를 끄세요. 사이드월이 둥근 타이어는 좁은 고리 위에 얹히므로 아래쪽 사이드월 밑에 서포트가 필요합니다. 림 테두리도 45°로 기울어 있습니다. 페이스가 평평한 휠은 앞면을 아래로 해서 서포트 없이 출력됩니다. 타이어나 휠에 서포트가 필요하면 설정 아래에 안내가 표시됩니다.

둘 다 STEP 내보내기를 위한 정밀 CAD 바디입니다. 다만 트레드 블록이 600개를 넘거나 글자가 16자를 넘는 타이어는 촘촘한 메시로 만들어집니다. 정밀 타이어의 STEP 파일은 약 10~40 MB로 큽니다. 블록마다 면이 따로 있기 때문입니다.

## 패널 눈금

{{ui:library.section.enclosure}} 아래의 {{ui:shape.panelScale}}은 전자기기 전면 패널의 회전 노브와 슬라이더용 눈금과 정립 숫자를 만듭니다. 바닥판 없이 눈금, 선택형 연결 호, 숫자로만 구성되며(기본 높이 0.6 mm), 솔리드로 두면 양각이나 다색 출력이 되고 {{ui:inspector.hole}}로 전환하면 음각으로 파입니다.

- **{{ui:panelScale.type.dial}}:** 노브 둘레의 원호에 눈금을 배치합니다. {{ui:panelScale.diameter}}(기본 24 mm)와 {{ui:panelScale.angle}}(30°~360°, 아래쪽이 열림, 360°에서는 중복 끝 눈금 생략)을 설정하고, 필요하면 {{ui:panelScale.arc}}로 모든 눈금의 안쪽 끝을 연결합니다.
- **{{ui:panelScale.rotation}}:** ({{ui:panelScale.type.dial}} 전용) 라벨은 똑바로 둔 채 호를 시계 방향으로 돌립니다. {{ui:panelScale.angle}}가 270°일 때 45°로 하면 9시에서 시작해 6시에서 끝납니다.
- **{{ui:panelScale.type.linear}}:** {{ui:panelScale.length}}(기본 60 mm)의 세로 구간을 따라 가로 눈금을 배치하며, {{ui:panelScale.numbers}}를 왼쪽, 오른쪽 또는 숨김으로 선택할 수 있습니다.
- **값과 눈금:** {{ui:panelScale.from}}과 {{ui:panelScale.to}}(0~11이나 -20~3 같은 범위 포함), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}}, {{ui:panelScale.textSize}}를 설정합니다. 숫자 간격은 글자 높이에서 계산되며 너무 촘촘한 눈금이나 숫자는 겹치지 않도록 자동으로 줄어듭니다.
- **{{ui:panelScale.labels}}:** 숫자 대신 쉼표로 구분한 단어를 입력합니다. 예를 들어 입력 선택 스위치에는 AUX, CD, Radio, WWW를 씁니다. 단어마다 주 눈금이 하나씩 붙으므로 값과 단계는 필요 없습니다. 쉼표 사이를 비우면 단어 없는 눈금이 됩니다. 칸을 비우면 숫자로 돌아갑니다. 두 가지 스타일 모두에서 쓸 수 있습니다.
- **패널 컷아웃:** {{ui:panelScale.addShaftHole}}(기본 7 mm 원기둥) 또는 {{ui:panelScale.addSliderSlot}}(눈금 길이에 맞춘 캡슐 슬롯, 기본 너비 2 mm)은 눈금에 맞춰 정렬된 일반 구멍을 추가해 전면 패널과 그룹화할 수 있습니다.

평면 눈금 면, 실제 원호 면, 글꼴의 정확한 곡선을 갖춘 정밀 CAD 솔리드이므로 STEP 내보내기와 모서리 도구에 그대로 사용할 수 있습니다.
