---
title: Vista e plano de trabalho
summary: Como se mover pela cena, olhar de frente e posicionar novas formas em qualquer superfície.
---

## Movendo-se pela cena

Com o mouse:

| O que você faz | O que acontece |
| --- | --- |
| arrastar com o botão direito | gira a vista |
| clicar com o botão direito | sobre um corpo, abre um menu com os comandos mais usados: duplicar, buraco ou sólido, agrupar, ocultar, bloquear, excluir e outros; no espaço vazio, Colar e Selecionar tudo |
| arrastar com o botão do meio | desloca a vista |
| roda do mouse | aproxima e afasta o zoom |
| segurar [[Ctrl]] / [[Cmd]] e arrastar com o botão esquerdo | também desloca a vista (no trackpad do MacBook: segure [[Cmd]], pressione e arraste); no Mac, segurar Control gira a vista, porque Control-clique equivale ao clique direito no Mac |
| clique duplo no plano de trabalho vazio ou ao lado da mesa | move a vista para que esse ponto vá para o centro; a vista passa então a girar em torno dele |
| clique direito e depois {{ui:contextMenu.centreView}} | move a vista para que o ponto sob o ponteiro, em um corpo ou no plano de trabalho, vá para o centro; a vista passa então a girar em torno dele |

Esses são os botões próprios do layerling; com {{ui:workspace.mouseScheme}} nas configurações você os muda para o jeito do Fusion, do SolidWorks ou do seu fatiador (veja abaixo).

A rapidez com que a roda do mouse dá zoom é definida em {{ui:workspace.zoomSpeed}} nas configurações, em {{ui:workspace.controls}}: um controle deslizante de 1 a 14, começando em 5. Ele vale para a roda do mouse, o trackpad, o zoom com dois dedos em uma tela sensível ao toque e o zoom ao arrastar; os botões e as teclas [[+]] e [[−]] sempre dão zoom nos mesmos pequenos passos. Cada giro da roda do mouse dá o mesmo zoom em qualquer navegador; o trackpad dá zoom conforme a distância que você desliza os dedos. Logo abaixo, {{ui:workspace.panSpeed}} define a rapidez com que a vista acompanha o mouse ao deslocá-la, um controle de 1 a 9: em 5, onde começa, o ponto que você agarra fica sob o cursor.

**Botões do mouse como no seu fatiador.** Se você está acostumado ao Bambu Studio ou ao OrcaSlicer, defina {{ui:workspace.mouseScheme}} nas configurações, em {{ui:workspace.controls}}, como {{ui:workspace.mouseSchemeSlicer}}. Arrastar com o botão esquerdo no espaço vazio gira a vista, o botão direito a desloca como o do meio faz, e Shift com arraste esquerdo desenha a caixa de seleção. Arrastar sobre um corpo continua movendo-o, e um clique direito curto continua abrindo o menu. Em um esboço, o botão direito também desloca a vista.

**Botões do mouse como no seu programa de CAD.** O esquema próprio do layerling é o do Tinkercad e do Onshape: o botão direito gira a vista e o do meio a desloca. Com {{ui:workspace.mouseSchemeFusion}}, o botão do meio desloca a vista, gira com Shift e dá zoom com Ctrl e Shift. Com {{ui:workspace.mouseSchemeSolidWorks}}, o botão do meio gira a vista, desloca com Ctrl e dá zoom com Shift. Arraste para cima para se aproximar e para baixo para se afastar. O botão direito gira a vista nos dois, a roda dá zoom como sempre e o botão esquerdo seleciona e move. Um esboço é plano, então ali o botão do meio sempre o desloca.

**Mouse 3D.** Um SpaceMouse ou outro mouse 3D gira, desloca e dá zoom na vista 3D: empurre a tampa para longe para aproximar, deslize-a para deslocar a vista, incline-a para a frente ou para trás para inclinar a vista e torça-a para girar a vista em torno do modelo. A vista permanece sempre nivelada, por isso inclinar a tampa para a esquerda ou para a direita não a move. Nas configurações, em {{ui:workspace.controls}}, clique em {{ui:workspace.spaceMouseConnect}} e escolha o dispositivo na janela que o navegador abrir; ele se lembra da escolha, então você só precisa fazer isso uma vez. Isso funciona no Chrome e no Edge, que conseguem acessar esses dispositivos; o Firefox e o Safari não conseguem. Se alguma direção parecer invertida, marque-a abaixo do botão: deslocar para os lados, deslocar para cima e para baixo, zoom, inclinar ou girar. Alguns mouses 3D também são reconhecidos pelo navegador como controle de jogo; nesse caso, o layerling passa a usar o mouse sozinho assim que você mexe na tampa, sem precisar clicar em {{ui:workspace.spaceMouseConnect}} depois de reiniciar. Um mouse reconhecido como controle de jogo guarda as direções marcadas separadamente daquelas definidas depois de {{ui:workspace.spaceMouseConnect}}, porque alguns dispositivos funcionam ao contrário nesse modo; uma linha abaixo das caixas avisa quando o mouse é lido assim. A rapidez com que ele move a vista é ajustada no controle deslizante {{ui:workspace.spaceMouseSpeed}} abaixo das caixas; {{ui:workspace.zoomSpeed}} e {{ui:workspace.panSpeed}} valem apenas para o mouse comum.

**Mouse 3D pelo 3DxWare.** Com o 3DxWare, o driver da 3Dconnexion, o mouse 3D funciona em qualquer navegador, inclusive no Firefox e no Safari. Marque {{ui:workspace.spaceMouse3dx}} em {{ui:workspace.controls}}; no Firefox e no Safari, a opção já vem marcada. A linha logo abaixo diz se o 3DxWare foi encontrado; se ele estiver aberto e mesmo assim não for encontrado, abra uma vez a página indicada nessa linha e aceite o certificado dela. Enquanto o 3DxWare está conectado, é ele que move a vista, e o mouse não é lido também pelos outros caminhos. As direções invertidas e {{ui:workspace.spaceMouseSpeed}} atuam além das configurações do próprio 3DxWare; as direções invertidas ficam guardadas à parte para este caminho. Os botões do mouse podem executar comandos do layerling: configure-os nas configurações do 3DxWare, em Layerling, onde aparecem os comandos da barra de opções e as vistas, como a vista de cima. Os botões de vista do próprio 3DxWare giram a vista como o cubo de visualização. Se algo estiver errado no movimento, {{ui:workspace.spaceMouseReport}} no mesmo lugar ajuda: pressione {{ui:workspace.spaceMouseReportRecord}}, mova o mouse por 10 segundos, depois {{ui:workspace.spaceMouseReportSave}} e anexe o arquivo ao seu relato de erro, gravado uma vez com {{ui:workspace.spaceMouse3dx}} marcado e outra sem. Nas configurações do 3DxWare para o Layerling, Object Mode é o modo de navegação certo para trabalhar com peças: os outros modos fazem a câmera voar pela cena e podem ser rápidos demais. Se o 3DxWare mover a vista rápido demais, um aviso informa isso. A inclinação continua além do ponto mais alto; com {{ui:workspace.spaceMouseStopAtTop}} marcado, ela termina na vertical, por cima e por baixo, como com o mouse.

![A página Controles das configurações, rolada até o mouse 3D: "Relatório de um problema" diz o que o arquivo vai conter, com o botão Gravar logo abaixo.](shot:space-mouse-report)

Em um tablet ou celular, dois dedos dão zoom (afastando e juntando) e deslocam a vista (deslizando juntos). Um dedo no espaço vazio gira a vista, e um toque ali limpa a seleção; sobre uma forma ou uma alça, ele atua no projeto, exatamente como o botão esquerdo do mouse. Para girar a vista com um dedo também quando o gesto começa sobre uma forma, ative {{ui:camera.touchRotate}} na barra de visualização. Esse botão aparece em dispositivos com tela sensível ao toque.

Uma mesa digitalizadora com caneta se comporta como um mouse: a ponta funciona como o botão esquerdo e o botão lateral da caneta como o direito, para girar a vista e abrir o menu. Os botões de atalho da mesa podem ser configurados no driver dela para os [atalhos de teclado](chapter:shortcuts) do layerling.

**Em um tablet, trabalhe com uma caneta se puder.** A ponta dela é muito mais fina que a ponta do dedo e não cobre o que você está mirando, então pontos pequenos, linhas finas, alças no esboço, pontos de medição e arestas são acertados com precisão, e trabalhar por mais tempo cansa menos. O layerling já deixa o dedo alcançar pontos, linhas, alças e arestas um pouco mais de longe do que o ponteiro do mouse, mas uma caneta continua sendo o jeito mais preciso. Isso vale para uma caneta que o tablet reconhece como caneta (uma S Pen, um Apple Pencil e semelhantes). Uma caneta comum com ponta de borracha conta como um dedo para a tela e não é mais fina que um dedo. Uma caneta assim só pega as alças de uma seleção onde elas estão, como um mouse, não à distância de um dedo. Com o dedo ou com uma caneta, um controle deslizante só se move quando você pega o botão dele e o arrasta para os lados: um deslize que começa em outro lugar da barra rola o painel e deixa o valor como está.

Não há botão direito do mouse em um tablet: mantenha um dedo parado sobre uma forma ou no espaço vazio por meio segundo e abre o menu que um clique direito abre, com **Selecionar tudo** no espaço vazio. **Selecionar vários** no mesmo menu substitui a tecla Shift em um tablet: cada toque em um corpo o adiciona à seleção ou o tira de novo, até você tocar no espaço vazio ou pressionar [[Esc]]; um dedo no espaço vazio continua girando a vista. As alças em volta de uma forma selecionada podem ser alcançadas com o dedo um pouco ao lado delas.

### O cubo de visualização

O cubo no canto superior esquerdo mostra de onde você está olhando. Um clique em um dos lados dele pula para a vista reta de cima, de baixo, da frente, de trás, da esquerda ou da direita. Um clique em um canto do cubo olha o modelo na diagonal a partir daquele canto, e um clique perto de uma aresta olha a partir daquela aresta, entre dois lados; o ponto se ilumina enquanto o ponteiro estiver sobre ele. As teclas numéricas [[1]] a [[6]] também dão as vistas retas. Segure [[Shift]] com elas e a vista também dá zoom na seleção, como faz [[Shift]]+[[F]].

Arraste o cubo para girar a vista, exatamente como arrastando com o botão direito do mouse. Sem nada selecionado, as setas do teclado também giram a vista: 15° por toque, 90° com [[Shift]], 1° com [[Alt]]. Elas giram o modelo na direção para onde apontam — [[→]] gira a frente dele para a direita, [[↑]] inclina a frente para cima. Com [[Ctrl]] segurado, as setas deslizam a vista pela tela: um décimo da imagem por toque, metade dela com [[Shift]] também. O modelo se move na direção para onde apontam. Se houver algo selecionado, as setas movem a seleção; clique no espaço vazio primeiro para girar a vista. Em uma tela sensível ao toque, isso funciona com um dedo, sem precisar ativar {{ui:camera.touchRotate}}.

O que segue vale com {{ui:workspace.viewCubeLocksSideView}} ativado nas configurações em {{ui:workspace.appearance}}; no início fica desativado. Um clique em um lado do cubo, ou uma das teclas [[1]] a [[6]], também trava a vista nesse lado, para alinhar peças: o lado aparece plano, sem perspectiva, e a vista não gira mais; deslocar e dar zoom continuam funcionando. Um cadeado no canto do cubo indica isso. [[Esc]], um clique no cadeado ou o mesmo lado de novo voltam à vista que você tinha antes. {{ui:camera.home}}, um canto ou uma aresta do cubo, arrastar o cubo e as teclas de seta também encerram a trava, sem voltar.

### A barra de visualização

Na borda esquerda fica uma barra estreita. Cada botão, de cima para baixo, em resumo; o botão acima da tabela imprime a tabela em uma folha para deixar ao lado do computador, ou a salva em PDF:

{{print-table}}

| | Botão | O que faz | Tecla |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Mostra a cena inteira | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Dá zoom na seleção; sem nada selecionado, mostra a cena inteira | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Aproxima um passo | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Afasta um passo | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Um dedo gira a vista, mesmo começando sobre uma forma (apenas telas sensíveis ao toque) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Quais alças um dedo alcança: todas, mover, tamanho, girar ou nenhuma (apenas telas sensíveis ao toque) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vista plana sem perspectiva, ou de volta | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Uma segunda vista em uma janela própria |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Barras de rolagem que deslocam a vista |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Oculta a mesa e sua grade, para olhar por baixo |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Quanto é desenhado ao redor do modelo: anotações, dimensões, grade e mais | [[V]] segurado mostra tudo |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Coloca o plano de trabalho em uma face | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Um esboço a partir do contorno de uma face em que você clica |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Um esboço a partir do contorno da seleção |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Gira a vista de frente para o plano de trabalho | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Oculta o plano de trabalho em uma face (apenas enquanto ele não estiver no lugar normal sobre a base) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Devolve o plano de trabalho à base (apenas enquanto ele não estiver no lugar normal sobre ela) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Abre a vista em corte para olhar por dentro |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mede entre pontos e arestas |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Coloca um esquadro graduado em um canto |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mede o ângulo entre pontos ou faces, ou de uma linha em relação aos eixos |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Coloca uma anotação no projeto | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Mostra ou oculta as anotações e os pontos de referência | [[Shift]]+[[N]] |

Alguns botões só aparecem onde podem ser usados: os dois para dedos em uma tela sensível ao toque, a segunda vista em um computador, e o olho e a seta do plano de trabalho enquanto ele não estiver no lugar normal sobre a base. Com {{ui:workspace.measureBar}} ativado, a trena, o esquadro e o transferidor ficam em uma barra própria (a vista em corte também vai para lá apenas quando a barra de visualização está oculta).

Em mais detalhes:

- {{ui:camera.home}} traz a cena inteira de volta à vista. A tecla é [[Home]]; [[F]] também faz isso quando nada está selecionado.
- {{ui:camera.focusSelection}} dá zoom na seleção ([[F]] ou [[Shift]]+[[F]]); sem nada selecionado, traz a cena inteira de volta à vista, como faz [[F]].
- {{ui:camera.zoomIn}} e {{ui:camera.zoomOut}} dão zoom passo a passo, assim como as teclas [[+]] e [[−]].
- {{ui:camera.orthographic}} alterna para uma vista plana em que arestas paralelas permanecem paralelas. Para medir e alinhar arestas, isso costuma ser mais confortável do que a vista em perspectiva. [[O]] alterna entre as duas, e um segundo clique retorna.
- {{ui:camera.secondView}} abre uma segunda vista do projeto em uma janela própria, descrita abaixo. Um segundo clique a fecha.
- {{ui:camera.showScrollbars}} coloca uma barra de rolagem na parte inferior da vista e outra na borda direita. Cada barra aparece apenas quando a mesa ou uma peça ultrapassa a vista na sua direção. Arraste uma barra para deslizar a vista suavemente, clique em uma seta na ponta dela para movê-la um pouco (segure para continuar) ou clique ao lado da barra para deslocar quase uma vista inteira. Nada gira, e ao contrário das setas do teclado as barras funcionam enquanto uma peça está selecionada — prático bem de perto em pequenos detalhes. Um segundo clique as oculta; {{ui:workspace.startWithScrollbars}} nas configurações decide se um projeto já abre com elas. Este navegador também se lembra da escolha.
- {{ui:camera.hideWorkplane}} (o olho sobre uma grade) oculta a mesa com sua grade, para que você possa olhar o lado de baixo de um projeto. Apenas a vista muda: novas formas continuam caindo no plano de trabalho. Um segundo clique a mostra de novo. Com um plano de trabalho em uma face, o botão se chama {{ui:camera.hideBuildPlate}} e oculta apenas a mesa de impressão: o plano de trabalho na face continua lá e tem seu próprio olho, {{ui:camera.hideFaceWorkplane}}. Também é um comando da busca de comandos, então uma tecla sua pode alterná-lo.
- {{ui:camera.placeWorkplane}}, a trena e o esquadro são ferramentas próprias, explicadas abaixo e em [Medição e anotações](chapter:measuring-and-notes).

A pequena seta bem no topo da barra a recolhe se ela estiver no caminho. Esse mesmo botão, arrastado, move a barra para qualquer lugar do editor, também no esboço; um clique duplo a devolve ao lugar. A prévia 3D de um esboço revolucionado também se move pelo título do mesmo jeito.

{{ui:workspace.viewBarButtons}} nas configurações tira da barra os botões que você nunca usa: uma marcação para cada botão, e {{ui:workspace.ribbonShowAll}} traz todos de volta. As teclas e a pesquisa de comandos continuam executando o que você tirou.

Quando a vista não tem altura suficiente para a barra em uma coluna, ela fica em duas, para que nenhum botão termine abaixo da borda inferior. Controles maiores ({{ui:workspace.toolbarSize}}) precisam de mais altura; com {{ui:workspace.measureBar}} ativado, a barra tem três botões a menos e fica em uma coluna em uma vista mais baixa.

Um projeto abre do jeito que você o deixou: o ângulo, o zoom e a posição da vista ficam guardados com ele neste navegador, então você continua de onde parou, inclusive depois de voltar à página inicial ou fechar a página. Um arquivo salvo (.lyl) leva a vista junto, então ele abre nela em outro lugar também. A vista não faz parte do histórico de desfazer.

Você também pode guardar quatro vistas próprias em cada projeto. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] ou [[Shift]]+[[0]] salva a vista exatamente como está — ângulo, posição, zoom e plana ou em perspectiva — nessa tecla, e a tecla sozinha ([[7]], [[8]], [[9]] ou [[0]]) a traz de volta. Uma mensagem no canto superior esquerdo confirma o salvamento; salvar de novo na mesma tecla substitui a vista. Assim como a vista acima, as vistas salvas ficam com o projeto neste navegador e viajam em um arquivo salvo (.lyl), e não fazem parte do histórico de desfazer.

### Nível de detalhe

{{ui:detail.title}} na barra de visualização abre um controle deslizante para quanto é desenhado ao redor do seu modelo, de {{ui:detail.level5}} até {{ui:detail.level1}}. {{ui:detail.level4}} deixa de fora as anotações e os textos na mesa, {{ui:detail.level3}} também os pontos de referência, as distâncias ao mover e até a origem e a altura acima da mesa, {{ui:detail.level2}} também as dimensões na seleção, as linhas-guia de encaixe e as setas dos eixos, e {{ui:detail.level1}} também a grade. {{ui:detail.distances}} abrange as distâncias ao mover, até a origem e a altura acima da mesa, enquanto {{ui:detail.dimensions}} abrange as caixas de tamanho da seleção (largura, profundidade, altura) e os ângulos.

![A janela do nível de detalhe: o controle deslizante em cima e, abaixo, uma chave para cada item desenhado em volta do modelo.](shot:detail-level)

Abaixo do controle deslizante, cada um desses itens tem a própria chave; altere uma e o nível passa a se chamar {{ui:detail.own}}. {{ui:detail.handles}}, os quadrados e as setas na seleção, continuam em todos os níveis até você desligá-los aqui. O que você desliga nas configurações fica desligado em todos os níveis. Segurar [[V]] mostra tudo por um instante, inclusive o que [[Q]] e [[Shift+Q]] ocultaram. Um campo em que você clica enquanto isso permanece aberto depois que você solta a tecla. Só a vista muda: o encaixe e a medição continuam funcionando, uma medida da trena sempre permanece, e nem o projeto nem uma exportação mudam. O esboço tem seu próprio controle deslizante, para anotações, arestas de outras peças, dimensões e grade, e este navegador lembra os dois.

### Uma segunda vista em janela própria

{{ui:camera.secondView}} abre uma janela que mostra o mesmo projeto por uma câmera própria, para que você o veja de dois lados ao mesmo tempo — de frente, por exemplo, enquanto trabalha por cima. Cada alteração que você faz no editor aparece lá na hora; o projeto só é alterado na janela principal, e as alças continuam nela também. Na segunda janela, o mouse e o cubo de visualização giram a vista dela como fazem aqui, e as teclas também: [[1]] a [[6]], [[F]], [[Home]], [[O]], [[+]] e [[−]], as setas para girar ([[Alt]]: 1°) e [[Ctrl]] com as setas para deslizar. [[F]] lá dá zoom no que está selecionado no editor. As quatro vistas salvas do projeto funcionam lá também: [[7]], [[8]], [[9]] e [[0]] as trazem de volta, e [[Shift]] com uma dessas teclas salva a vista daquela janela nela — para as duas janelas. A própria barra de visualização dela tem {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} e {{ui:camera.hideWorkplane}}, e eles agem apenas naquela janela. A janela abre onde você a deixou, com o mesmo tamanho, e fecha junto com o editor. Em celulares e tablets, o botão não aparece.

## Olhando por dentro: a vista em corte

{{ui:camera.sectionView}}, a ferramenta de corte abaixo dos botões do plano de trabalho, abre a vista ao longo de um plano para você conferir paredes, cavidades e peças que se encaixam umas nas outras. Nada é cortado de verdade: o projeto, os arquivos dele e toda exportação continuam inteiros. Onde o plano atravessa um sólido, o corte é preenchido com a cor do corpo um pouco mais escura, e um buraco dentro dele fica vazio, para você distinguir sólido de oco; a face preenchida aparece um instante depois que o plano para de se mover. Em {{ui:camera.sectionCutFace}} você escolhe a aparência do corte: {{ui:camera.sectionCutFaceHatch}}, a opção inicial, hachura o corte como em um desenho técnico, e um corpo que fica dentro de outro é hachurado no sentido contrário, para que os dois se destaquem; {{ui:camera.sectionCutFaceFill}} o preenche com uma cor lisa; {{ui:camera.sectionCutFaceOpen}} o deixa aberto, e você vê o interior da casca do corpo. A escolha vale para todos os projetos.

![A janela da ferramenta Vista em corte ao lado de um corpo cortado ao longo do eixo X: o corte mostra o furo por dentro.](shot:section-view)

- Escolha o eixo que o plano atravessa: X (largura), Y (profundidade) ou Z (altura), como nos campos de posição. O plano começa no meio do seu projeto.
- {{ui:camera.sectionOrientation}} define o que esses eixos seguem. {{ui:camera.sectionOrientationWorld}} usa os eixos do projeto. {{ui:camera.sectionOrientationWorkplane}} usa os do plano de trabalho: Z então corta paralelo a ele, X e Y perpendiculares a ele, e a posição conta a partir da origem dele. Com o plano de trabalho em uma face inclinada, você corta paralelo a essa face, e o corte acompanha quando você move o plano de trabalho. {{ui:camera.sectionOrientationView}} vira o plano de frente para a tela: ele tira o que fica na frente, e o controle deslizante o empurra mais fundo no projeto na direção do seu olhar, por exemplo para alcançar e clicar em uma peça escondida lá dentro. Quando você gira a vista, o corte gira junto; dar zoom e deslocar a vista deixam o corte onde está. Desligue {{ui:camera.sectionFollowView}} para manter o corte parado e olhar a face do corte de lado.
- {{ui:camera.sectionMoveWithCamera}}, abaixo de {{ui:camera.sectionFollowView}} e desligado no início, move o corte como no Blender: ele mantém a distância à frente da câmera, então aproximar o zoom corta mais fundo, e a posição é essa distância. Enquanto um corte está ligado, as teclas `[` / `]` o movem 1 mm para trás ou mais fundo ([[Shift]] / `{` `}`: 10 mm), e [[Alt]] com a roda do mouse faz o mesmo, com o painel aberto ou fechado; enquanto o pincel de pintura está em uso, as teclas ficam com o pincel.
- {{ui:camera.sectionCoarse}} move o plano pelo projeto inteiro; {{ui:camera.sectionFine}} o move um pouco para cada lado de onde está, para décimos de milímetro. Você também pode digitar a posição.
- {{ui:camera.sectionTop}} e {{ui:camera.sectionBottom}} ao lado da posição colocam o plano logo por dentro do topo ou da base do que você selecionou, ou do projeto inteiro se nada estiver selecionado, por exemplo para medir bem na borda. Em X e Y, e com os eixos da vista, eles mostram {{ui:camera.sectionMax}} e {{ui:camera.sectionMin}}.
- O botão ao lado dos eixos mostra o outro lado do corte, {{ui:camera.sectionReset}} coloca o plano de volta no meio, e {{ui:camera.sectionShowPlane}} oculta o plano azul.
- Você pode clicar e selecionar o que o corte deixa visível, inclusive paredes internas.
- {{ui:camera.sectionWorkplane}} coloca o plano de trabalho no corte. Ele fica no plano da seção e aponta para fora do corpo que permanece, como a face que um corte deixa. Se você alternar para o esboço depois disso, ele começa exatamente ali, e o contorno suave mostra o corte, para você desenhar por cima e encaixar nele. É assim que você esboça uma tampa que encaixa na cavidade aberta pelo corte, por exemplo. O botão ao lado dos eixos escolhe qual lado permanece e, com ele, para onde o plano de trabalho aponta. Você devolve o plano de trabalho à base como de costume.
- {{ui:camera.sectionSketch}} inicia um novo esboço direto sobre o corte, com os contornos do corte já nele como linhas: um furo entra como um círculo exato, um canto arredondado como um arco. Altere-os, exclua o que não precisa, desenhe mais e conclua: o corpo cresce do corte em direção ao lado que foi cortado fora, então uma peça que precisa encaixar em outra, como uma tampa, um inserto ou uma junta, já parte do próprio contorno dela. O botão ao lado dos eixos escolhe esse lado. Assim como no SVG, apenas corpos visíveis contam e os furos já vêm descontados.
- {{ui:camera.sketchFromFace}}, o botão ao lado de {{ui:camera.placeWorkplane}}, faz o mesmo em um clique, sem a vista em corte: clique nele e depois clique em uma face plana de uma peça. Um novo esboço começa nessa face com o contorno dela e todos os furos que nela existem, os furos como círculos exatos; apenas a peça clicada conta. Conclua e o corpo cresce a partir da face, então uma placa ou uma tampa que precisa alinhar com os furos de parafuso de outra peça parte desses furos. [[Esc]] ou um segundo clique no botão cancela. A face é o que se liga continuamente pelas arestas: o que mais estiver no mesmo plano, como uma segunda face que toca apenas em um canto, ou um corte que o plano faria mais para dentro da peça, fica de fora.
- {{ui:camera.sketchFromOutline}}, ao lado dele, considera objetos inteiros em vez de uma única face: selecione um ou mais e clique nele. O contorno deles, visto de frente para o plano de trabalho, vira um novo esboço apoiado no plano de trabalho, com os furos que atravessam de ponta a ponta. Com o plano de trabalho na mesa, esse é o contorno visto de cima; coloque primeiro o plano de trabalho em uma face lateral para ver por esse lado. Objetos ocultos ficam de fora, e um buraco selecionado recorta os outros como na exportação.
- {{ui:camera.sectionMeasure}} mede direto no corte: o contorno aparece em azul, e dois cliques nele dão a distância, além das partes dela ao longo dos dois eixos do plano. Os dois pontos se encaixam no contorno, primeiro nos cantos. Quando o segundo clique cai em qualquer lugar da parede oposta, ele se encaixa perpendicularmente ao primeiro ponto — assim você lê espessura de parede, vãos e folgas sem precisar mirar com exatidão. Um terceiro clique inicia a medição seguinte; [[Esc]] encerra a medição. Isso também limpa os pontos, para que não voltem na próxima vez; o botão da lixeira ao lado do número os limpa sem encerrar a medição. Mover o plano limpa a medição. Em um contorno redondo, como o corte por um cilindro ou por um furo, uma pequena cruz marca o centro e o centro também se encaixa. Clique em um ponto do círculo e depois chegue perto do ponto do lado oposto: o segundo clique cai exatamente do outro lado do centro, e o número mostra Ø, o diâmetro. Do centro até um ponto do círculo você obtém R, o raio. Depois de um primeiro ponto em um círculo, um anel tracejado marca o ponto oposto, e ele atrai o ponteiro já de um pouco mais longe.
- {{ui:camera.sectionExportSvg}} salva os contornos no plano de corte como um SVG em escala 1:1, para um laser, uma plotter, um gabarito ou uma junta. Um corte em X é visto pela direita, um corte em Y de frente, um corte em Z de cima. Como na exportação, apenas corpos visíveis entram, os furos já vêm descontados, e corpos da mesma cor são unidos em um único contorno. Cada cor fica no seu próprio caminho sem preenchimento, para que o software do laser os mantenha separados como camadas.

A janela da ferramenta fica presa ao seu botão. Se ela cobrir algo, arraste-a pela barra de título para qualquer lugar do plano de trabalho; ela abrirá lá na próxima vez também. Dê um clique duplo na barra de título ou solte-a sobre o botão para colocá-la de volta.

O X e [[Esc]] fecham a janela da ferramenta; se uma medição estiver ativa, [[Esc]] a encerra primeiro. O corte permanece até você desligá-lo com {{ui:camera.sectionActive}}, clicar no botão dele na barra enquanto a janela estiver aberta ou voltar para a visão geral dos projetos. Enquanto estiver ativo, o botão fica destacado. Tudo o que você colocar do lado cortado só aparece depois que você desliga o corte. Um tablet não tem [[Esc]], então nele a janela da ferramenta tem mais dois botões: {{ui:camera.sectionBack}} encerra a medição se houver uma ativa e, caso contrário, fecha a janela, e {{ui:camera.sectionConfirm}} fecha a janela em um passo. Um computador não os mostra.

## O plano de trabalho

Novas formas se alinham ao plano de trabalho. No início, essa é a mesa base com a grade. Mas você pode colocá-lo em qualquer superfície, para posicionar algo em uma lateral ou em uma face inclinada.

1. Pressione [[W]] ou clique em {{ui:camera.placeWorkplane}}.
2. Passe o mouse sobre uma face de um corpo. Ela se ilumina.
3. Um clique coloca o plano de trabalho ali. Tudo o que você adicionar agora fica sobre essa face.

![O plano de trabalho na inclinação de uma rampa: a grade acompanha a inclinação, e o novo cilindro fica perpendicular a ela.](shot:workplane-on-slope)

Se você clicar na mesa vazia, o plano de trabalho volta a ser o normal: a mesa inteira com a grade, a origem no meio. Se segurar [[Alt]] ao clicar, o plano de trabalho fica plano no ponto clicado, sobre a grade de encaixe. Novas formas e um esboço concluído — inclusive revolucionado — passam a aparecer ali em vez de no meio da mesa. Enquanto o plano de trabalho fica plano sobre a mesa assim, a mesa mostra apenas o contorno: duas grades no mesmo plano causariam cintilação.

Em uma face, a origem do plano de trabalho normalmente se encaixa na grade. Clique perto de um canto da face e ela fica exatamente naquele canto. Perto de uma aresta, ela fica na aresta, e a grade se alinha com ela; é assim que você escolhe o ângulo da grade de propósito. Sem um canto ou uma aresta, a grade em uma face deitada corre paralela ao corpo, então em uma caixa girada ela acompanha o giro.

Ao posicionar, um clique ao lado da mesa ou [[Esc]] devolve o plano de trabalho à base. Mais rápido ainda é {{ui:camera.resetWorkplane}}: o botão com a seta para baixo fica na barra de visualização abaixo do olho enquanto o plano de trabalho não está no lugar normal. [[Shift]]+[[W]] o coloca diretamente na face superior do corpo selecionado. [[Alt]]+[[W]] o devolve à base a qualquer hora, com algo selecionado ou não. Se você segurar [[Shift]] ao clicar, o plano aponta para o outro lado.

Enquanto um plano de trabalho está em uma face, um olho aparece ao lado de {{ui:camera.placeWorkplane}}. Ele oculta o plano de trabalho sem removê-lo, para deixar a vista do projeto limpa: novas formas continuam caindo nessa face, e a rotação continua girando em torno dela. Um clique no olho o mostra de novo, assim como definir um novo plano de trabalho. As alças de tamanho de uma caixa também acompanham um plano de trabalho posicionado em uma de suas laterais: as alças de canto e de aresta ficam nessa face, e cada uma altera a largura, o comprimento ou a altura própria da caixa ao longo dela. A alça no meio da face altera o tamanho perpendicular a ela. Vários corpos selecionados também acompanham um plano de trabalho em uma parede, na parte inferior, em um plano inclinado ou girado sobre uma face: eles crescem ao longo dos eixos dele conforme você puxa a alça e permanecem na face em que estão apoiados, inclusive com medidas digitadas.

Para olhar direto para o plano de trabalho, pressione [[P]] ou clique em {{ui:camera.lookOntoWorkplane}} ao lado de {{ui:camera.placeWorkplane}} na barra de visualização. A vista gira até você ver o plano de trabalho de frente, pelo lado para onde novas formas crescem, com a origem dele no meio. Na base, essa é a vista de cima.

## Mesas de impressão

Quando um projeto tem mais peças do que cabem em uma mesa — uma caixa com a tampa e divisórias, por exemplo —, ele pode ter várias mesas de impressão. Clique em {{ui:editor.tool.buildPlates}} no grupo {{ui:editor.group.arrange}}, ou escolha {{ui:plates.moveTo}} no menu de um clique direito em um corpo. Aparece uma barra na parte inferior da vista com um botão por mesa; o número nela indica quantos corpos estão nessa mesa.

![Duas mesas de impressão lado a lado, com um corpo em cada uma.](shot:build-plates)

- Cada mesa tem o mesmo tamanho do plano de trabalho, e as mesas ficam lado a lado à direita da primeira, com 20 mm de distância entre elas. Um corpo pertence à mesa onde fica o centro da base dele, então arrastá-lo para o lado o coloca na outra mesa. Um projeto comporta até 12 mesas.
- Um clique em uma mesa na barra olha para ela, e novas formas, arquivos importados e peças coladas passam a cair nela. {{ui:plates.showAll}} mostra todas elas. Um clique duplo em uma mesa, ou {{ui:plates.rename}}, dá a ela um nome como "Tampa", que fica escrito na mesa. Dar um clique duplo em outra mesa na vista 3D, ou escolher {{ui:contextMenu.centreView}}, torna essa mesa a ativa.
- {{ui:plates.selectBodies}}, o botão depois de {{ui:plates.remove}}, seleciona todos os corpos visíveis da mesa ativa. É assim que uma mesa inteira vai para outro projeto: selecione-a, pressione [[Ctrl]]+[[C]] para copiar ou [[Ctrl]]+[[X]] para recortar, abra o outro projeto, clique na mesa onde ela deve ir e pressione [[Ctrl]]+[[V]]. As peças caem naquela mesa dispostas como estavam. Em vez disso, [[Delete]] esvazia a mesa.
- Um novo esboço na mesa também começa na mesa ativa: a área de esboço mostra aquela mesa com os corpos que estão nela, e o corpo concluído fica lá.
- {{ui:plates.moveLeft}} e {{ui:plates.moveRight}} mudam a ordem, levando os corpos junto com a mesa. {{ui:plates.remove}} remove a mesa ativa; os corpos dela vão para a primeira mesa no mesmo lugar. A próxima mesa, ou a anterior se ela era a última, fica ativa e a vista se volta para ela.
- {{ui:plates.hide}} oculta ou mostra todos os sólidos da mesa ativa junto com a superfície da mesa quando há várias mesas, em um único passo de desfazer ([[Ctrl]]+[[Z]]). [[Shift]] e clique oculta todas as outras mesas ou as traz de volta; sólidos ocultos não são exportados.
- {{ui:plates.arrange}} distribui os corpos selecionados, ou todos eles, fileira por fileira nas mesas, os maiores primeiro, com 5 mm de distância, e acrescenta mesas conforme necessário. Um corpo maior que uma mesa fica onde está.
  Uma seleção começa na mesa em que está, ou na mesa ativa quando ocupa várias, e continua nas mesas seguintes, nunca voltando às anteriores; o que não encontra espaço fica onde está.
- {{ui:plates.perRow}}, a lista ao lado, define quantas mesas ficam em uma fileira: oito mesas podem ficar em duas fileiras de quatro. A fileira seguinte fica à frente, e os corpos vão junto com as mesas; Desfazer restaura as fileiras e os corpos juntos.
- {{ui:plates.export}} grava a mesa ativa como um 3MF em um clique, com o nome da mesa e sem depender do que estiver selecionado. [[Shift]] e um clique abre a janela de exportação com aquela mesa escolhida, para outro formato.
- Com uma impressora escolhida, cada corpo é verificado em relação à sua própria mesa, e a altura de impressão conta a partir do corpo mais baixo daquela mesa. Uma mesa com um corpo que não cabe mostra seu número em vermelho.
- Nas propriedades, X e Y contam a partir do meio da própria mesa do corpo.

A janela de exportação oferece então {{ui:export.plates}}: todas as mesas em um arquivo, lado a lado como no projeto; um arquivo por mesa (STL, 3MF e OBJ), baixados empacotados em um ZIP e gravados na pasta como arquivos separados com {{ui:export.saveToShared}}; ou uma única mesa, colocada onde fica a primeira mesa. Um fatiador abre cada arquivo como uma mesa, portanto, para imprimir as mesas uma após a outra, escolha os arquivos por mesa. No OrcaSlicer, “Organizar” em um 3MF de todas as mesas coloca os corpos que não cabem juntos em uma mesa, um por mesa. Mover corpos entre mesas, organizá-los, reordenar mesas e remover uma mesa podem ser desfeitos; adicionar uma mesa vazia e renomear uma mesa ficam salvos com o projeto sem uma etapa de desfazer.

## Grade e encaixe

A grade mostra o tamanho da mesa. No canto inferior direito fica o **incremento de encaixe**: mover e redimensionar avançam em passos desse tamanho, por exemplo 1 mm. Diminua-o para trabalhos finos e aumente para organizar rapidamente. {{ui:editor.tool.snapToGrid}} na barra de opções move as formas selecionadas depois para o cruzamento da grade mais próximo. Ao mover, as formas também se encaixam em outras formas; veja [Selecionar e organizar](chapter:select-and-arrange). Sem o mouse: [[Alt]]+[[1]] a [[Alt]]+[[0]] escolhem essa opção do menu ([[Alt]]+[[1]] desliga o encaixe), e [[,]] e [[.]] deixam o incremento um nível mais fino ou mais grosso. Isso também funciona no esboço.
Um clique curto com o botão do meio do mouse, sem mover o mouse, abre o menu de incremento de encaixe bem onde está o ponteiro, também no esboço; segurar o botão do meio e arrastar continua deslocando a vista. No editor 3D, a linha de título dele também traz a chave mm / in, para você alternar entre milímetros e polegadas sem fechá-lo.

> **Dica:** Pare de girar a vista quando estiver encaixando peças com exatidão. Use as teclas numéricas para ir até a vista reta de cima ou da frente e pressione [[O]] para a exibição plana. Assim você vê na hora se duas arestas estão realmente rentes.

### A janela de configurações

A engrenagem na linha do título ({{ui:editor.workspaceSettings}}) abre as configurações. À esquerda ficam nove áreas: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} e {{ui:backups.settingsTitle}}. Qualquer mudança passa a valer na hora. {{ui:workspace.makeDefault}} na parte de baixo salva as configurações atuais como padrão, para que um novo projeto comece com elas. Um arquivo que você abre traz as próprias configurações; {{ui:workspace.useMyDefault}} ao lado aplica suas cores salvas, grade, precisão, grade de encaixe e o restante ao projeto aberto, mantendo as unidades e a escala dele (a precisão e a grade de encaixe vêm junto quando as unidades coincidem). Se o seu padrão tiver uma impressora, ela vem junto com o tamanho da mesa; sem impressora, o projeto mantém sua mesa e impressora. {{ui:workspace.close}} no canto superior direito fecha a janela. Esta parte percorre as configurações uma a uma. Na página inicial, {{ui:dashboard.settings}} no alto abre a mesma janela sem um projeto: ali cada mudança vai direto para o seu padrão para novos projetos, e os botões que levam configurações entre um projeto e o padrão não aparecem. As áreas que pertencem a este navegador, como {{ui:backups.settingsTitle}}, também estão ali; só falta o que precisa de um projeto aberto: a lista de versões anteriores, as listas de botões da barra de opções e de favoritos, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} e a gravação do mouse 3D.

{{ui:profiles.title}} acima disso guarda vários conjuntos de configurações, um para cada impressora, por exemplo. {{ui:profiles.save}} salva as configurações da janela com um nome, até doze neste navegador; {{ui:profiles.apply}} as aplica ao projeto aberto como {{ui:workspace.useMyDefault}}, incluindo a impressora com a mesa dela e o incremento de encaixe. O arquivo de configurações os leva junto.

{{ui:workspace.exportSettings}} ao lado salva as configurações da janela em um arquivo (layerling-settings-<date>.json): as cores, a grade, as sombras, a câmera e os padrões das formas, junto com o tema, o tamanho dos controles, o canto do cubo de visualização, as cores das formas e a folga de cada impressora. Em outro computador, ou depois que o navegador perder os dados, {{ui:workspace.importSettings}} lê o arquivo de novo: ele vira o seu padrão para novos projetos e é aplicado ao projeto aberto como {{ui:workspace.useMyDefault}}. As suas teclas próprias dos atalhos de teclado também vão junto.

{{ui:workspace.search}} acima das áreas encontra uma configuração sem que você precise saber a área dela. Digite **zoom**, e as configurações ligadas a isso aparecem à direita, de todas as áreas uma embaixo da outra, e podem ser alteradas ali na hora. Rótulos, dicas e opções dos menus são pesquisados, e palavras comuns também encontram uma configuração (roda do mouse, modo escuro). O número ao lado de uma área indica quantas configurações dela foram encontradas; um clique na área a abre inteira com essas configurações marcadas. [[Esc]] ou o X limpa a pesquisa.

### Aparência: tema e cubo de visualização

{{ui:workspace.theme}} define o esquema de cores do programa inteiro: {{ui:workspace.themeSystem}} acompanha o seu computador; os outros são {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} e {{ui:workspace.themeGraphite}}. Você também pode trocá-lo no canto superior direito do editor.

![O editor no esquema de cores Prata: superfícies em cinza neutro e uma área de trabalho clara.](shot:editor-silver)

{{ui:workspace.shapeColors}} coloca a cor com que uma nova forma começa nas imagens da biblioteca de formas (a cor do tipo dela, ou a que você salvou com {{ui:inspector.saveDefaults}}). Desligue se preferir imagens em cinza; o navegador se lembra da escolha.

{{ui:workspace.viewCubePosition}} coloca o cubo de visualização em outro canto do plano de trabalho: {{ui:workspace.viewCubePositionTopLeft}} (como sempre foi), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} ou {{ui:workspace.viewCubePositionBottomRight}}. Em qualquer canto que não seja o superior esquerdo, a barra de visualização sobe para o lugar que o cubo deixou. No canto inferior direito, o cubo fica logo acima do controle {{ui:inspector.snapGrid}}. Enquanto as propriedades de uma forma estiverem abertas à direita, um cubo à direita se desloca para a esquerda delas. O canto fica guardado neste navegador e vale para todo projeto. Em uma janela estreita, como num celular, a configuração fica oculta e o cubo permanece no canto superior esquerdo.

{{ui:workspace.viewCentredOnOpenArea}} (ligado desde o início) centraliza a vista 3D na parte que o painel de propriedades à direita deixa livre. Centralizada na largura toda, o modelo fica à esquerda do meio e suas linhas correm para um ponto atrás do painel, então o horizonte pode parecer torto mesmo sem a vista estar inclinada. O espaço do painel fica reservado mesmo sem nada selecionado, então a vista não se mexe ao selecionar; ela só desliza quando o painel é minimizado, solto ou encaixado de volta. A escolha vale para todos os projetos neste navegador.

### Barra de opções: tamanho e botões

{{ui:workspace.toolbarSize}} deixa os botões da barra de opções no topo, o menu de formas dela, a barra de visualização à esquerda e o painel de propriedades à direita menores ou maiores: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (como sempre foi) ou {{ui:workspace.toolbarSizeLarge}}. Pequeno deixa mais espaço para o plano de trabalho em um notebook; grande é mais fácil de acertar em uma tela grande ou com o dedo. Com botões grandes, mais grupos da barra de opções se recolhem, cada um em um só botão, quando a janela é estreita demais para eles; só quando isso não basta, ou com {{ui:editor.ribbonPin}}, eles passam para uma segunda linha. O tamanho fica na aba {{ui:workspace.ribbon}} das configurações, é guardado neste navegador e vale para todo projeto.

{{ui:workspace.ribbonButtons}} tira da barra de opções os grupos e botões que você nunca usa. Clique em um grupo para abrir a lista dele: {{ui:workspace.ribbonGroupShown}} tira o grupo inteiro, e a caixa ao lado de um botão tira apenas aquele botão. {{ui:workspace.ribbonShowAll}} traz tudo de volta. Um grupo sem nenhum botão restante desaparece e os outros chegam para o lado, para caber mais da barra de opções em uma linha.

![A página Faixa de opções das configurações da área de trabalho, com a lista de grupos e botões que podem ser retirados da faixa.](shot:settings-ribbon)

O que você remove sai apenas da barra de opções: a pesquisa de comandos ([[Ctrl]]+[[K]]) continua encontrando o comando, e a tecla de atalho dele continua funcionando. As setas ao lado de um grupo o movem para cima ou para baixo na lista e, assim, ao longo da barra de opções; {{ui:workspace.ribbonResetOrder}} devolve a ordem original. As setas ao lado de um botão o movem do mesmo jeito dentro do grupo. Ajuda sempre fica. O grupo Formas se move e pode ser removido como qualquer outro; o painel dele continua abrindo pela busca de comandos. A escolha fica guardada neste navegador e vai para o arquivo de {{ui:workspace.exportSettings}}. Ela vale para o editor 3D; o esboço tem uma barra própria. Nela, {{ui:editor.group.clipboard}} e {{ui:editor.group.history}} ficam na frente, enquanto estiverem antes de {{ui:editor.group.shapes}} na barra de opções 3D; se forem movidos para depois de {{ui:editor.group.shapes}}, ficam atrás de {{ui:sketch.group.select}}.

Um grupo do qual você removeu botões mostra uma pequena seta na borda inferior. Deixe o mouse sobre ela ou toque nela, e esses botões se abrem logo abaixo, prontos para usar. Em um grupo recolhido, a seta fica na borda da caixa aberta. {{ui:workspace.ribbonMore}}, acima da lista, desativa a seta. Um grupo removido por inteiro não tem seta, e o modo simplificado também não.

{{ui:workspace.ribbonFold}}, abaixo de {{ui:workspace.ribbonGroupShown}} na lista de um grupo, define o que o grupo faz quando a janela não tem espaço para todos eles. {{ui:workspace.ribbonFoldAuto}} é o padrão: os grupos menos usados se recolhem primeiro. {{ui:workspace.ribbonFoldAlways}} mantém o grupo recolhido em seu único botão mesmo em uma janela larga, ocupando pouco espaço sem sair da mão. {{ui:workspace.ribbonFoldKeep}} faz com que ele só se recolha depois de todos os outros. {{ui:workspace.ribbonResetOrder}} também restaura essa escolha. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} e {{ui:editor.section.surface}} são quatro grupos independentes: cada um se move, se recolhe e pode ser removido sozinho. {{ui:workspace.ribbonFoldAll}}, no topo da lista, recolhe todos os grupos de uma vez, assim a barra de opções fica curta e cada grupo abre sob o mouse; {{ui:workspace.ribbonUnfoldAll}} desfaz isso.

O mesmo pode ser feito na própria faixa de opções: clique com o botão direito no nome de um grupo (no tablet, mantenha o dedo sobre ele). O menu define como o grupo se recolhe, move-o para a esquerda ou a direita, remove-o da faixa ou abre {{ui:ribbonMenu.settings}} Um grupo removido volta pelas configurações. O modo simples não tem esse menu.

{{ui:favorites.title}} reúne em um só lugar as ferramentas de qualquer grupo que você mais usa. Clique com o botão direito em um botão da barra de opções ou em uma forma da biblioteca e escolha {{ui:favorites.add}}; em um tablet, mantenha pressionado por um instante. A estrela ao lado de um botão na lista acima faz o mesmo. Os favoritos ficam como um grupo próprio ao lado de {{ui:editor.group.file}}. Arraste o nome dele para baixo, para dentro da vista, e eles flutuam sobre a vista como uma barra igual à barra de medição: o primeiro botão a recolhe, arrastar esse botão a move, e soltá-la sobre a barra de opções a devolve para lá. A alça no canto inferior direito define quantos botões ficam lado a lado, de uma coluna a uma linha. Arraste um favorito sobre outro para mudar a ordem (em um tablet, segure por um instante e depois mova), ou clique nele com o botão direito. Um favorito continua lá mesmo quando você tira o botão dele do próprio grupo. Tudo fica guardado neste navegador e vai para o arquivo de {{ui:workspace.exportSettings}}. Desmarcar {{ui:workspace.ribbonGroupShown}} em {{ui:favorites.title}} nas configurações tira os favoritos da barra de opções e também os oculta como barra flutuante; a biblioteca mantém seus favoritos, e o que você marcou continua na lista das configurações.

### Aparência: modo rápido

{{ui:workspace.fastMode}} é para computadores mais lentos. Ele desliga sombras, linhas de aresta em todos os sólidos e a inércia da câmera, e desenha a vista apenas na resolução da tela. As suas próprias configurações ficam guardadas para depois, e as chaves que ele substitui exibem {{ui:workspace.offInFastMode}} enquanto estiver ligado. Mais sobre o que ajuda em um computador lento está em "Quando o layerling parece lento", abaixo.

### Aparência: cores da área de trabalho e do esboço

As cores da área de trabalho são definidas em {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} e {{ui:workspace.surfaceColor}} para o tema claro (os temas escuros mantêm as próprias), ao lado da cor da grade em {{ui:workspace.workplane}}. Cada cor é um botão que mostra a cor. Um clique abre uma pequena janela com o campo de cor, uma fileira de cores prontas, um campo para o valor hexadecimal e uma seta que devolve a cor ao padrão inicial do layerling. [[Enter]] aceita um valor hexadecimal digitado, assim como um clique fora da janela.

A vista de esboço tem suas próprias cores: {{ui:workspace.sketchBackground}} para a janela em volta da folha, {{ui:workspace.sketchPlateColor}} para a folha sob a grade e {{ui:workspace.sketchGridColor}}, todas para o tema claro. {{ui:workspace.sketchGridMajorColor}} dá às linhas mais escuras da grade do esboço uma cor própria; sem ela, são desenhadas a partir da cor da grade. {{ui:workspace.sketchMatch}} assume as cores da área de trabalho em um clique, inclusive as das linhas mais escuras. A janela de configurações também abre enquanto você desenha um esboço, onde você vê as novas cores na hora.

{{ui:workspace.classicLook}} configura a área de trabalho como o Tinkercad mostra: chão branco, grade azul-clara de milímetros com uma linha mais escura a cada centímetro, linhas de aresta pretas, luz de cima com sombras suaves. Cada valor ainda pode ser alterado depois por conta própria. Todos começam como o layerling sempre foi, e o que fica melhor depende do seu monitor.

![As configurações em Aparência: cores de fundo e do plano de trabalho para o tema claro, e a chave para linhas de aresta em todos os sólidos.](shot:settings-appearance)

![O editor no esquema de cores escuro. Você define o esquema de cores no canto superior direito: Sistema, Claro, Prata, Escuro ou Grafite.](shot:editor-dark)

### Aparência: setas dos eixos e linhas de aresta

{{ui:workspace.showAxes}} (ligada por padrão) desenha três setas no canto dianteiro esquerdo da mesa: **X** em vermelho para a direita, **Y** em verde para trás e **Z** em azul para cima, no sentido em que os campos de posição contam. Essa é a regra da mão direita que o Tinkercad, programas de CAD e fatiadores também usam. Com o plano de trabalho em uma face, elas a acompanham. Desligue-as aqui se estiverem no caminho. Enquanto as setas estão ligadas, a cruz central da grade também assume as cores delas: a linha ao longo de X fica vermelha, a ao longo de Y fica verde, então em uma peça pequena você vê na hora para que lado cada eixo corre. No esboço, as duas linhas zero também assumem essas cores.

{{ui:workspace.edgeLines}} desenha um contorno em cada corpo, na cor de {{ui:workspace.edgeColor}} (preto no início, como no Tinkercad): ajuda quando cores escuras se confundem umas com as outras. Vem desligada por padrão, e malhas importadas muito grandes ficam de fora.

![Três corpos escuros com as linhas de aresta ligadas: os contornos os mantêm separados.](shot:edge-lines)

{{ui:workspace.strongHoles}} desenha os buracos em um cinza mais escuro, menos transparente e com uma linha escura em volta. Ajuda quando um buraco é difícil de enxergar entre sólidos transparentes. Ao contrário das linhas de aresta, continua ligado no modo rápido.

{{ui:workspace.holeOpacity}} logo abaixo define quão sólidos os buracos são desenhados, de 10 a 90 por cento. Valores menores deixam ver melhor onde um buraco encontra um corpo. No início é automático: 52 por cento, ou 72 com {{ui:workspace.strongHoles}}; um clique duplo no controle deslizante volta para isso.

{{ui:workspace.holeColor}} substitui o cinza dos buracos que ainda não foram agrupados. {{ui:workspace.holeColorBody}} desenha cada buraco na cor que ele tem como sólido, {{ui:workspace.holeColorCustom}} desenha todos na cor que você escolher em {{ui:workspace.holeColorOwn}}. Buracos coloridos sempre têm uma linha escura em volta, para você não confundi-los com corpos transparentes, e {{ui:workspace.strongHoles}} então só os deixa mais densos. Só a visualização muda, não os corpos nem o que você exporta.

{{ui:workspace.surfaceOpacityBelow}} deixa o plano de trabalho mais fino só enquanto você o olha de baixo: de 100 por cento (como de cima) até 0 por cento, onde fica só a grade. Um clique duplo no controle volta para 100.

{{ui:workspace.flushFaces}} controla como as faces no mesmo plano são desenhadas. {{ui:workspace.flushFacesHatch}} (padrão) mantém a visualização estável e marca as faces planas sobrepostas de corpos selecionados em relação a todos os outros corpos visíveis com hachura diagonal; faces curvas e malhas muito finas com mais de 20.000 triângulos são ignoradas. {{ui:workspace.flushFacesCalm}} usa os mesmos pequenos deslocamentos de profundidade para que faces niveladas de furos, corpos selecionados e não selecionados fiquem estáveis sem cintilar nem marcas. {{ui:workspace.flushFacesFlicker}} desativa o deslocamento de profundidade para que faces niveladas cintilem (a aparência varia conforme a placa de vídeo e o navegador). Vale para todos os projetos neste navegador. Onde as faces de dois corpos ficam niveladas, um clique nesse ponto seleciona o corpo menor; só um furo ou, se não houver um, o corpo já selecionado tem prioridade sobre ele. Esse mesmo corpo também é o desenhado ali (exceto com {{ui:workspace.flushFacesFlicker}}).

### Aparência: luz e sombras

{{ui:workspace.showShadows}} liga e desliga as sombras projetadas. Dois controles deslizantes definem como os corpos são iluminados. {{ui:workspace.shadowStrength}} diz quão escuras são as sombras projetadas, e {{ui:workspace.shadeContrast}} move a iluminação da luz ambiente uniforme para a luz principal: na direção de "marcante", os lados sombreados ficam mais escuros e as sombras aparecem mais; na direção de "suave", tudo fica mais uniforme. No extremo superior o contraste fica bem forte, então lados sombreados e sombras ficam bem escuros. {{ui:workspace.shadowSoftness}} deixa as bordas das sombras suaves em vez de nítidas. {{ui:workspace.lightAzimuth}} gira a luz principal em torno da mesa (0° pela frente, 90° pela direita), e {{ui:workspace.lightElevation}} a eleva; a 90° ela fica bem acima da mesa como no Tinkercad, e as sombras caem logo abaixo dos corpos. {{ui:workspace.softLighting}} traz a maior parte da luz de onde você olha, girando junto com a vista: nenhuma face fica escura, e uma face de cor escura apontada para cima não estoura mais para branco. A luz principal continua um pouco para as sombras, e o controle de contraste continua funcionando. Se ainda aparecer um reflexo forte com a luz baixa, suba {{ui:workspace.lightElevation}} para 90°: assim fica parecido com o Tinkercad. {{ui:workspace.lightReset}} restaura tudo.

### Aparência: medidas no plano de trabalho

{{ui:workspace.showMoveDimensions}} mostra quanto você move enquanto arrasta ou usa as setas do teclado, e {{ui:workspace.showOriginDimensions}} mostra as distâncias da seleção até a origem da mesa, inclusive com vários corpos selecionados. Com {{ui:workspace.dimensionsAlwaysVisible}}, essas medidas — e a altura acima da mesa quando um corpo não está apoiado nela — ficam visíveis o tempo todo, e não só enquanto você arrasta. Enquanto um corpo girado estiver selecionado, os ângulos dele aparecem abaixo dele no plano de trabalho; {{ui:workspace.showRotationAngles}} desliga isso. Mais em [Medição e anotações](chapter:measuring-and-notes).

### Controles: selecionar e mover

{{ui:workspace.selectBeforeMoving}}: um corpo precisa ser selecionado primeiro, e só o arraste seguinte o move. Isso ajuda quando crianças ou mãos apressadas tocam nos corpos, e em telas sensíveis ao toque.

{{ui:workspace.frameByDirection}}: uma moldura arrastada para a direita seleciona apenas o que está inteiramente dentro dela; uma arrastada para a esquerda seleciona tudo o que tocar (desenhada tracejada), como no SketchUp.

{{ui:workspace.doubleClickOpensSketch}} decide se um clique duplo em um esboço extrudado abre o esboço de novo, como no Tinkercad, e {{ui:workspace.doubleClickOpensGroup}} decide se um clique duplo em um grupo de união ou em um conjunto o abre para edição. {{ui:workspace.doubleClickCentersView}} decide se um clique duplo no plano de trabalho vazio move a vista para aquele ponto.

{{ui:workspace.objectSnap}} faz as arestas e o centro de uma forma se encaixarem em outras formas enquanto você a arrasta; o menu da grade no canto inferior direito tem a mesma chave. {{ui:workspace.cruise}} faz uma nova forma acompanhar o ponteiro do mouse e pousar na face que estiver sob ele, como o Cruise no Tinkercad; desligado, uma nova forma aparece no meio da mesa. Mais em [Selecionar e organizar](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (no menu da grade: {{ui:inspector.snapHighlight}}) faz surgir um painel fino e transparente sobre cada linha à qual uma forma se encaixa enquanto você a arrasta ou redimensiona, mais forte onde uma face inteira se alinha. Fica desligado até você ligar.

{{ui:workspace.pasteCentered}}: Ao colar, as peças vão para o meio do plano de trabalho e baixam até ele, juntas, em vez de ficarem onde estavam. Útil para peças copiadas de outros programas, que podem cair longe da mesa.

{{ui:workspace.moveAlongShapeAxes}}: Com uma forma girada ou inclinada selecionada, as setas do teclado, o arraste e as alças vermelha, verde e de subir/descer a movem ao longo dos seus próprios eixos em vez de ao longo da grade, e as linhas-guia rosa a alinham com formas giradas do mesmo jeito. Segure [[J]] para mover ao longo da grade em vez disso.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Enquanto uma forma girada ou inclinada se move ao longo dos seus próprios eixos ([[J]] segurado, ou com {{ui:workspace.moveAlongShapeAxes}} ligado), aparece um plano de trabalho alinhado com a forma. É só uma guia: o plano de trabalho e o lugar onde as novas formas vão ficam como estão.

### Controles: mouse e câmera

{{ui:workspace.zoomSpeed}} é um controle deslizante de lento a rápido: quão depressa a roda e o trackpad dão zoom; os botões e teclas de zoom mantêm os próprios pequenos passos. {{ui:workspace.panSpeed}} também é um controle de lento a rápido: com que rapidez a vista acompanha o mouse quando você a desloca; no meio, o ponto que você agarra fica sob o cursor. {{ui:workspace.cameraInertia}}: depois que você solta o mouse, a vista continua girando ou se deslocando por um instante e desacelera suavemente. Desligada, ela para na hora, como no Tinkercad e no Fusion 360.

### Salvamento e exportação

{{ui:workspace.stlAsDownload}}: Chrome e Edge escrevem o STL/3MF no mesmo arquivo todas as vezes. Ligue esta opção para fazer um download comum: o navegador então numera os arquivos, nome (1).stl, nome (2).stl.

{{ui:workspace.lylAsDownload}}: Em alguns PCs, a janela de salvar do Chrome e do Edge não devolve nenhum arquivo. Ligue esta opção para pulá-la: Exportar > LYL, [[Ctrl]]+[[S]] e Salvar como passam a colocar o projeto sempre na pasta Downloads.

{{ui:workspace.confirmTabClose}}: Com um projeto aberto, o navegador faz a própria pergunta "Sair do site?" ao fechar ou recarregar a aba. Seus projetos já são salvos após cada alteração, a pergunta é só um lembrete. O texto é do navegador.

### Aparência: a vista

{{ui:workspace.startInPerspective}}: o editor então abre na vista em perspectiva, não na vista plana.

{{ui:workspace.startWithScrollbars}}: um projeto então abre com as barras de rolagem da vista visíveis. Isso fica salvo com o projeto e com {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: desligada, a barra de visualização fica de fora do editor 3D; o esboço mantém a sua. As ferramentas de medição vão junto, a menos que {{ui:workspace.measureBar}} esteja ligado: aí a trena, o esquadro, o transferidor e a vista em corte ficam em uma barra própria, que é movida arrastando a seta dela e recolhida clicando nela. Ambas ficam guardadas neste navegador, não no projeto.

{{ui:workspace.viewBarOpensOnHover}}: uma barra de visualização recolhida abre enquanto o mouse estiver sobre a seta dela e se recolhe de novo pouco depois que o mouse sai dela, a menos que uma de suas ferramentas esteja em uso. Um clique na seta enquanto ela está aberta assim a mantém aberta. Funciona apenas com o mouse; em uma tela sensível ao toque, um toque abre a barra como antes.

{{ui:workspace.showStepNotices}}: depois de um passo como uma união, uma mensagem curta no canto superior esquerdo da visualização diz o que foi feito e oferece {{ui:shortcuts.undo}}. Desligada, essas mensagens não aparecem; mensagens que pedem algo de você ou relatam um problema continuam aparecendo, e {{ui:editor.tool.undo}} na barra de opções continua nomeando o passo quando você aponta para ele.

{{ui:workspace.showHoverHints}}: os pequenos rótulos que aparecem quando o mouse para sobre um botão, uma alça ou uma seta. Desligados, não aparecem em lugar nenhum; os pontos de interrogação e a pesquisa de comandos ([[Ctrl]]+[[K]]) continuam explicando as ferramentas. Com elas desligadas, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} logo abaixo mantém as dicas na barra de opções, na barra de visualização e nas janelas e as tira só sobre a vista 3D e o esboço.

{{ui:workspace.showToolCards}}: Deixe o mouse por um segundo sobre uma ferramenta, e um cartão diz o que ela faz, em muitas ferramentas com uma imagem. As formas da biblioteca e muitas configurações também têm um cartão. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) mostra o mesmo texto e a mesma imagem com um clique, também no tablet.

{{ui:workspace.viewCubeKeepsTurn}}: um clique em Superior ou Inferior do cubo de visualização, ou as teclas 5 e 6, olha direto para baixo ou para cima e mantém a vista girada como está, arredondada para o quarto de volta mais próximo. Se você estava olhando a mesa pela direita, o lado direito continua embaixo. Desligado, como começa, a frente fica sempre embaixo.

{{ui:workspace.viewCubeLocksSideView}}: desativado por padrão. Quando ativado, um clique em um lado do cubo de visualização ou as teclas [[1]] a [[6]] mantêm a vista plana naquele lado até você soltar com [[Esc]], no cadeado ou no mesmo lado novamente. Desligado, a vista gira para esse lado e fica livre para orbitar na hora. Vale para todos os projetos neste navegador.

{{ui:workspace.startView}} define o ângulo em que um novo projeto abre e ao qual {{ui:camera.home}} retorna. Gire e dê zoom na vista do jeito que preferir, depois clique em {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} traz de volta a vista comum pela frente à direita. Vale para todo projeto neste navegador. Um projeto que você reabre continua abrindo do jeito que você o deixou.

{{ui:workspace.overhangAngle}} é o ângulo a partir do qual uma face conta como saliência quando você liga Mostrar saliências no menu de visibilidade: essas faces ficam hachuradas em vermelho e branco. 30° é cuidadoso, 70° conta com boa refrigeração da peça; 45° é o padrão inicial. Enquanto são exibidas, uma linha sob a vista informa a saliência mais íngreme e quantos cm² precisam de suportes.

{{ui:workspace.booleanTriangleLimit}} limita quantos triângulos uma malha importada pode ter ao cortar, unir ou intersectar, porque isso é calculado no seu navegador. Uma malha acima do limite não é processada; simplifique a malha primeiro, ou aumente o limite se o seu computador aguentar. Um limite maior pode travar o editor por alguns segundos.

### Medidas: unidades, escala e incrementos de encaixe

Em {{ui:workspace.measurement}}, você define {{ui:workspace.units}}, a unidade em que as medidas são mostradas ({{ui:workspace.scale}}: milímetros, centímetros ou metros no sistema métrico, polegadas ou pés no sistema imperial), quantas casas decimais um número mostra ({{ui:workspace.accuracy}}), a {{ui:workspace.snapGrid}} na qual mover e redimensionar se encaixam e seus próprios incrementos em {{ui:workspace.customSnapGrids}}.

Em {{ui:workspace.measurement}} nas configurações você define {{ui:workspace.units}}. Com {{ui:units.imperial}}, o layerling mostra todas as medidas em polegadas, na forma, no painel de propriedades, na trena e na régua. A grade de encaixe passa então a oferecer incrementos de 1/64 a 1 polegada, e a grade na mesa é desenhada em polegadas (1/8 a 1 polegada, 1/4 de polegada por padrão) com uma linha mais forte a cada polegada inteira (com a grade de 1 polegada, a cada pé). Em {{ui:workspace.inchFormat}} você escolhe se as polegadas aparecem como frações como no Tinkercad (1 5/8, arredondado para 1/64 de polegada) ou como decimais (1.625) com tantas casas decimais quanto definido em {{ui:workspace.accuracy}}. Você pode digitar de qualquer um dos jeitos, inclusive "1 5/8". Um atalho rápido entre milímetros e polegadas é a pequena chave **mm | in** (um terceiro botão {{icon:BrickUnitIcon}} aparece quando o projeto contém blocos de montar ou usa a unidade **stud**) ao lado de {{ui:inspector.snapGrid}} na parte inferior da janela de propriedades: ela altera a unidade, a grade da mesa e o incremento de encaixe como fazem as configurações, para este projeto.

Em {{ui:workspace.customSnapGrids}} no mesmo lugar você adiciona seus próprios incrementos de encaixe: um nome e um tamanho em milímetros, por exemplo "Passo dos pinos 2,54 mm" para o espaçamento de chips DIP, barras de pinos e placas perfuradas, ou "Unidade de tecla MX" com 19,05 mm para o espaçamento de teclas de teclado. O menu de incremento de encaixe oferece então essa medida inteira, pela metade e em quartos (1 ×, ½ × e ¼ ×), para que formas possam ser movidas por um passo, meio passo ou um quarto de passo. Se você quiser apenas a medida em si, desmarque {{ui:workspace.customSnapGridParts}} ao lado dela; o menu terá então somente esse incremento. Incrementos personalizados ficam guardados com o projeto e vão junto com {{ui:workspace.makeDefault}}. O menu os lista depois dos incrementos padrão, na ordem da lista: arraste um pela alça na frente dele, mova-o com as setas ao lado da alça ou coloque todos do menor para o maior de uma vez com {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: o Voltar do navegador leva do projeto à página inicial. Desative se uma roda inclinável ou um botão lateral do mouse tira você de um projeto sem querer; o Voltar então mantém o projeto aberto, e o botão de início continua saindo dele. Enquanto você segura o botão do meio para mover a vista, o Voltar é ignorado de qualquer forma.

{{ui:workspace.cornerRulerColor}}: os braços, as marcas e as alças do esquadro ficam com esta cor, em todos os projetos neste navegador. Sem uma cor escolhida por você, eles são marrons nos temas claros e laranja nos escuros; a seta redonda no campo de cor restaura isso.

{{ui:workspace.startWithCornerRuler}}: todo projeto novo neste navegador passa a começar com um esquadro na origem; veja [Medição e anotações](chapter:measuring-and-notes). Os projetos que você já tem continuam como estão, e um esquadro que você remove de um projeto continua removido. Abaixo dele, {{ui:workspace.startCornerRulerPlace}} oferece {{ui:workspace.startCornerRulerPlace.origin}} ou {{ui:workspace.startCornerRulerPlace.plateCorner}}: o esquadro então abrange a mesa do projeto, com o canto dele na frente à esquerda.

### Plano de trabalho: mesa e impressora

{{ui:workspace.printer}} ajusta o tamanho do plano de trabalho para a mesa de impressão da sua impressora e sinaliza os corpos que passam dela; veja [Impressão](chapter:printing). {{ui:workspace.showPlateLabels}} escreve o nome do projeto na mesa, além do nome da impressora e do volume de impressão quando uma impressora está escolhida.

{{ui:workspace.printerPlay}} é a folga por lado de que um pino impresso precisa para girar em um furo impresso na sua impressora. {{ui:workspace.fitTestMake}} coloca na mesa o teste de encaixe que mede isso, e a folga de novas tampas, porcas, furos roscados e outras formas que se encaixam, dos conectores de {{ui:editor.tool.split}} e da verificação de folga passa a partir desse valor; veja [Impressão](chapter:printing). Ela fica guardada neste navegador, não no projeto.

{{ui:workspace.size}} dá à mesa um tamanho próprio, com {{ui:workspace.width}} e {{ui:workspace.length}} em milímetros ou na unidade que você escolheu. A grade sempre passa pela origem, então as linhas mais fortes ficam sobre os eixos, qualquer que seja o tamanho da mesa.

### Plano de trabalho: grade

{{ui:workspace.showGrid}} mostra ou oculta a grade na mesa. {{ui:workspace.gridBlockSize}} define o espaçamento das linhas, e {{ui:workspace.gridMajorEvery}} se a linha mais escura aparece a cada 5 ou a cada 10 incrementos da grade; {{ui:workspace.gridMajorColor}} dá a essa linha uma cor própria, e a borda da mesa também a assume, assim como a cruz central enquanto as {{ui:workspace.showAxes}} estão desativadas. {{ui:workspace.gridColor}} é a cor das linhas comuns.

Cada linha da grade engrossa conforme você aproxima, como no Tinkercad, e continua visível quando você afasta. Se isso for demais para você, desligue {{ui:workspace.gridLinesGrow}} e as linhas ficam com um pixel de largura em qualquer zoom, como no esboço.

Se a grade tiver sumido — por exemplo porque recebeu a mesma cor da mesa —, {{ui:workspace.resetGrid}} no fim da área {{ui:workspace.workplane}} restaura a visibilidade, as cores, o espaçamento e a espessura das linhas para o padrão, aqui e no padrão salvo com {{ui:workspace.makeDefault}}.

### Padrões das formas

Em {{ui:workspace.shapeDefaults}} você escolhe uma forma em {{ui:workspace.shape}} e define como ela começa quando você a adiciona: cor, largura, comprimento e altura. A cor é a mesma que {{ui:inspector.saveDefaults}} nas propriedades da forma guarda. {{ui:workspace.useAppDefaults}} devolve a forma aos valores com que o app começa. Formas com ajustes próprios os exibem em {{ui:workspace.shapeDetails}}. Os valores se aplicam a novas formas, não às que já estão na mesa. {{ui:workspace.customLimit}} define um teto próprio para o tamanho que as alças e as propriedades podem dar a essa forma; deixado em branco, os limites normais permanecem.

### Histórico salvo

Em {{ui:workspace.history}}, o controle deslizante {{ui:workspace.savedHistory}} define quantas ações concluídas continuam disponíveis para Desfazer depois que você salva ou reabre um projeto. O padrão é de 100 ações por projeto. Um limite menor descarta para sempre os passos mais antigos do projeto.

## Quando o layerling parece lento

layerling calcula e desenha tudo no seu navegador. Em um computador mais antigo, com uma placa de vídeo fraca ou em vários monitores grandes, a vista pode por isso parecer pesada. Isto ajuda:

- **{{ui:workspace.fastMode}}** em {{ui:workspace.appearance}} desliga de uma vez tudo o que exige muito da vista: sombras, linhas de aresta em todos os sólidos e a inércia da câmera. Também desenha a vista apenas na resolução da própria tela, o que em telas de alta resolução significa até quatro vezes menos pixels. As suas próprias configurações ficam guardadas e voltam a valer assim que você o desliga.
- **A câmera continua girando:** Quando você solta o mouse depois de girar, a vista continua girando por um instante e desacelera suavemente. Isso é intencional, não é travamento. Se você está acostumado ao Tinkercad ou ao Fusion 360, desligue {{ui:workspace.cameraInertia}} em {{ui:workspace.controls}}, e a vista para na hora.
- **Chaves individuais:** Sem o modo rápido, você também pode desligar apenas {{ui:workspace.showShadows}} ou {{ui:workspace.edgeLines}}.
- **Use a placa de vídeo:** No Chrome, abra `chrome://gpu` (no Edge, `edge://gpu`). Ao lado de "WebGL" deve aparecer "Hardware accelerated". Se aparecer "Software only", a aceleração de hardware está desligada nas configurações do navegador. No Windows você também pode escolher "Alto desempenho" para o navegador em Configurações → Sistema → Tela → Elementos gráficos, para que ele use a placa de vídeo dedicada e não a mais fraca do processador.
- **Simplifique malhas importadas grandes:** Um modelo com muitas centenas de milhares de triângulos deixa qualquer vista lenta. Como reduzi-la está no capítulo sobre arquivos, em "Simplificando uma malha importada".
- **Feche outras abas:** Cada aba aberta do layerling e qualquer outra página 3D compartilham a mesma placa de vídeo.
