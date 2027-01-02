---
title: Preparar para impressão 3D
summary: Escolher a tua própria impressora, receber avisos quando algo não cabe e orientar a peça da forma correta.
---

## Escolher a impressora

Abre as definições (a roda dentada na barra de título, {{ui:editor.workspaceSettings}}) e muda para a área {{ui:workspace.workplane}}. Em {{ui:workspace.printer}} escolhes a tua impressora a partir de uma lista com mais de 230 modelos comuns, incluindo Bambu Lab, Prusa, Creality, Anycubic, Elegoo e muitos mais.

![As definições do plano de trabalho com uma impressora selecionada. A base de impressão e a altura máxima de impressão vêm do perfil do slicer.](shot:settings-workplane)

Acontecem três coisas:

- O plano de trabalho assume o tamanho da base de impressão.
- No canto do plano de trabalho aparecem o nome da impressora e o respetivo volume de impressão. Se o texto atrapalhar, desativa-o com {{ui:workspace.showPlateLabels}} em {{ui:workspace.workplane}}; o mesmo se aplica ao nome do projeto à frente, à esquerda. Com uma Bambu Lab H2D, H2D Pro, H2C ou X2D, a base também sombreia as faixas a que só um dos dois bicos chega.
- O layerling **avisa** quando algo não cabe. Para deixar peças ao lado da mesa sem o aviso, desative {{ui:workspace.warnBedOverhang}} em {{ui:workspace.workplane}}; a exportação continua a avisar. {{ui:status.bedOverhangOff}} no próprio aviso faz o mesmo.

A maioria dos perfis de impressoras vem do OrcaSlicer. Se preferires trabalhar sem impressora, escolhe {{ui:workspace.printerNone}}. Também podes definir o tamanho do plano de trabalho manualmente.

As impressoras delta, como as da FLSun ou da SeeMeCNC, ou a Anycubic Predator, imprimem numa placa redonda. Com uma destas, o plano de trabalho também é redondo, com a largura da placa, e um corpo é grande demais assim que ultrapassa o rebordo. Um corpo redondo é medido pelo seu próprio contorno, e não pela caixa à sua volta, pelo que um cilindro quase tão largo como a placa continua a caber.

## Quando algo não cabe

Um corpo que sobressaia para além da borda da placa de impressão fica assinalado. Uma mensagem indica que lados sobressaem e em quanto. O mesmo acontece se a peça for **demasiado alta**: a altura conta a partir do corpo mais baixo, tal como o slicer assenta o modelo.

![A caixa é mais larga do que a base de impressão da Bambu Lab A1 mini. A mensagem em baixo indica em quanto.](shot:printer-overhang)

O aviso não te impede de continuar a trabalhar. Serve de indicação para não descobrires apenas no slicer que a peça é grande demais. Muitas vezes, uma peça demasiado grande pode ser dividida: corta-a em duas com {{ui:editor.tool.split}} e imprime ambas as metades separadamente.

O botão {{ui:status.bedOverhangMove}} na mensagem volta a colocar na base os corpos que ultrapassam o lado, à volta de tudo o resto; [[Ctrl+Z]] anula.

Se deixares peças estacionadas ao lado da placa de propósito, clica na pequena cruz na mensagem. O aviso desaparece então exatamente para esses corpos. Assim que um deles voltar a caber e o moveres para fora mais tarde, ou outro corpo sobressair, a mensagem regressa. Os corpos ocultos nunca contam, por isso ocultar as peças estacionadas também funciona.

## Orientar a peça corretamente

A forma como uma peça assenta na placa determina a sua resistência e aspeto. Duas ferramentas na área {{ui:editor.group.arrange}} ajudam:

- {{ui:editor.tool.layFlat}}: clica numa face e a peça fica assente com esse lado para baixo. A melhor direção de impressão num só clique.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): pousa a peça no plano de trabalho quando está a flutuar no ar.

Algumas regras práticas para a orientação:

- Faces planas grandes para baixo. São as que aderem melhor.
- Pousa peças compridas sujeitas a carga de modo a que as camadas não fiquem perpendiculares à carga. As camadas são a direção mais fraca.
- Evita saliências mais íngremes do que 45°, ou coloca-lhes suportes no fatiador.

## Encontrar saliências

No menu junto ao olho ({{ui:editor.visibilityOptions}}), **Mostrar zonas em balanço** ativa as saliências. Todas as faces que apontem para baixo com uma inclinação superior a 45° ficam então tracejadas a vermelho e branco — é aí que a impressora precisaria de suportes. O que assenta na placa mantém-se limpo. Assim vês enquanto desenhas se uma esfera, um arco ou um furo horizontal imprime sem suportes; o [furo em gota](chapter:threads-and-mechanics) foi feito exatamente para isso. Roda a peça ou pousa-a noutra face com {{ui:editor.tool.layFlat}}, e o tracejado acompanha de imediato.

A inclinação máxima que a tua impressora aguenta define-se nas definições em {{ui:workspace.appearance}}: de 30° (prudente) a 70° (para impressoras com boa refrigeração da peça). Uma face que esteja dentro de outro corpo ou assente num outro pode continuar tracejada, mas não conta nos valores por baixo da vista nem na verificação de impressão: imprime como o interior desse corpo.

## Nervuras de suporte para uma peça inclinada

Uma peça impressa inclinada sobre uma aresta, a 45° por exemplo, muitas vezes não precisa de suportes: as suas faces são suficientemente inclinadas. Mas assenta numa aresta fina e pode tombar. A {{ui:supportRib.title}} segura-a: uma nervura fina ergue-se sob a sua face inferior a uma pequena folga de distância, sobre uma base oval, e minúsculas pontes seguram a peça a ela. Roda primeiro a peça sobre a sua aresta e deixa-a assentar na placa.

![Uma placa impressa inclinada a 45°, segura por uma nervura de suporte sob a sua face inferior.](shot:support-rib)

1. Seleciona a peça e clica em {{ui:supportRib.title}} no grupo {{ui:editor.section.splitShape}} do friso, clica com o botão direito na peça ou encontra-a com [[Ctrl]]+[[K]].
2. Clica na face inferior onde a nervura deve ficar. A face tem de apontar para baixo, ter uma inclinação entre 15° e 75° e chegar até à placa; a nervura desce a direito pela face a partir do ponto onde clicaste. Se a aresta inferior da peça for arredondada ou chanfrada, a face pode parar até 3 mm acima da placa: clica na face plana acima do arredondamento.
3. Define {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} e {{ui:supportRib.firstLayer}} como no teu slicer. A nervura tem a espessura de duas linhas do bico e a folga até à peça é de meia linha; cada ponte tem uma linha de largura e exatamente uma camada de altura e assenta numa camada da impressão, para que o slicer a imprima como uma linha fina que se parte de forma limpa. {{ui:supportRib.height}} define até que altura a nervura sobe pela face (a meio caminho, por defeito), e {{ui:supportRib.bridgeSpacing}} a distância entre as pontes, em camadas inteiras.
4. Em {{ui:supportRib.more}}, a espessura, a folga, a largura das pontes e a espessura da base podem ser definidas manualmente (até lá seguem o bico e as camadas), tal como a largura da base e os arredondamentos onde a nervura encontra a base e no topo. Com {{ui:supportRib.bridgeGap}} acima de 0, as pontes deixam de entrar na peça e param a essa distância antes dela, medida na camada: o slicer imprime então cada uma como um percurso próprio, que segura a peça pelo esmagamento da sua linha e sai sem deixar marca (meia linha, 0,2 mm para um bico de 0,4 mm, é um bom ponto de partida). Aumenta {{ui:supportRib.gap}} em conjunto, para que as pontes continuem a atravessar parte dessa folga.
5. {{ui:supportRib.apply}} adiciona a nervura. Com {{ui:supportRib.bundle}} (ativo por defeito), a nervura e a peça formam um conjunto: movem-se juntas e vão para o slicer como dois corpos lado a lado, unidos pelas pontes durante a impressão.

A nervura é um corpo de malha: para a alterar, apaga-a e volta a criá-la. Cada utilização cria uma nervura; para escolher outra face antes de a criar, clica em {{ui:supportRib.repick}}, e para mais nervuras abre novamente a ferramenta ou repete a nervura com {{ui:editor.tool.array}}. A nervura não pode entrar na peça em lado nenhum, e a peça tem de assentar na placa — caso contrário, a janela indica o motivo. As tuas definições ficam guardadas neste navegador para a próxima nervura.

{{ui:clearance.title}} e {{ui:printCheck.title}} reconhecem a nervura: o facto de as suas pontes entrarem na peça, e de a nervura e as pontes serem finas e atravessarem a folga com uma camada de altura, é intencional e não é reportado. Uma nervura criada com o layerling 1.148.0 ainda não traz esta marca; volta a criá-la e as verificações deixam-na de fora.

## Espessura de parede, folga e chanfros

- As paredes devem ter pelo menos duas linhas de extrusão de largura, ou seja, 0,8 mm com um bico de 0,4 mm. Peças robustas precisam de 1,2 a 2 mm.
- Onde duas peças encaixam uma na outra precisas de folga: normalmente 0,2 a 0,4 mm, consoante a impressora. Faz um pequeno par de teste antes de imprimires a peça grande.
- Muitas pessoas chanfram ligeiramente a aresta inferior que assenta na placa. Isso evita que a primeira camada espalhe ("pé de elefante").

## A folga da tua impressora: o teste de encaixe

Cada impressora imprime os furos um pouco mais pequenos e os pinos um pouco mais grossos do que são desenhados, cada uma na sua medida, pelo que a folga de que duas peças impressas precisam é, de início, uma estimativa. Em vez disso, mede-a uma vez. Nas definições em {{ui:workspace.workplane}}, {{ui:workspace.fitTestMake}} coloca um teste de encaixe na placa: uma placa de 60 × 20 × 4 mm com sete furos para um pino de 5 mm, cada um desenhado com 5 mm mais o dobro de 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 ou 0,40 mm, com o valor em relevo ao lado, e o próprio pino de 5 mm, de pé ao lado da placa com um pequeno chanfro no topo. É feito de formas normais, por isso imprime com o resto da placa, sem suportes.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Numa impressora cuja base se move para a frente e para trás, o pino alto e fino pode abanar e soltar-se ou sair ondulado na base, com ou sem aba (brim). Marca {{ui:workspace.fitTestBase}} antes de criares o teste de encaixe: o pino fica então sobre uma pequena placa de 10 mm que agarra bem à base. Não toca no encaixe da placa, mas assenta numa pequena saliência no fundo; depois de impresso, dobra o pino para a frente e para trás e ele parte-se.

Imprime-o tal como está e depois empurra o pino, com a extremidade chanfrada primeiro, para dentro dos furos a partir do mais apertado. **O furo mais justo em que o pino ainda roda** dá a folga da tua impressora. Escreve o respetivo número em {{ui:workspace.printerPlay}}, ou clica nele entre os valores abaixo do campo. A folga é por lado, em milímetros, e o navegador guarda-a para todos os projetos; um campo vazio significa que não foi medida.
Com várias impressoras, escolhe primeiro em {{ui:workspace.printer}} aquela em que vais imprimir: cada impressora guarda a sua própria folga, e os novos usos partem da folga da impressora selecionada para o projeto. Uma impressora sem folga definida usa a folga configurada quando nenhuma impressora estava selecionada.

A partir daí, os novos usos partem dessa folga em vez do valor integrado: {{ui:lid.gap}} e {{ui:lid.hingePinPlay}} na ferramenta {{ui:editor.tool.lid}}, a folga de um novo {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} e {{ui:shape.energyChain}} e da {{ui:prop.uChannelLid}} de um perfil em U, {{ui:prop.clearance}} de uma nova porca ou furo roscado — o dobro da folga, já que é o espaço em todo o diâmetro — e {{ui:clearance.threshold}} em {{ui:editor.tool.clearance}}. O mesmo se aplica a {{ui:split.connectorClearance}} de todos os conectores em {{ui:editor.tool.split}}. A {{ui:jigsaw.play}} em {{ui:editor.tool.jigsaw}} também parte dela. O mesmo se aplica a {{ui:adapter.joinGap}} em {{ui:editor.tool.adapter}} e {{ui:lightLetters.clearance}} em {{ui:shape.lightLetters}}. {{ui:cutOut.clearance}} em {{ui:editor.tool.hollow}} com as paredes {{ui:shell.direction.outward}} também começa com ela. Enquanto um campo mantiver esse valor, "{{ui:printerPlay.fromFitTest}}" ao lado indica de onde vem o número. Uma dobradiça impressa no local e as articulações da ferramenta {{ui:editor.tool.flexi}} mantêm os seus 0,4 mm: impressas numa só peça, os seus intervalos também têm de permanecer abertos entre as camadas, algo que um pino impresso à parte não mede. O espaço para encaixar à pressão um íman (exceto os ímanes de {{ui:editor.tool.split}}) ou uma chave Gridfinity, e o espaço para uma tomada ou placa comprada, também mantêm os seus próprios valores. Os corpos já existentes num projeto nunca mudam, nem um projeto que abras.

## Verificar o tamanho em papel

Uma peça que tenha de encaixar em algo — uma ventoinha, uma placa de circuito, um padrão de furos de parafusos — verifica-se rapidamente em papel antes de a imprimires em 3D. Uma folha de papel demora segundos; uma impressão de teste custa tempo e filamento, e se uma medida estiver errada, tem de ser impressa novamente.

1. Seleciona a peça, clica em {{ui:editor.export}} e escolhe o formato **2D**, depois PDF.
2. Em {{ui:export.drawing.paper}} escolhe o papel da tua impressora, A4, A3, US Letter ou US Tabloid. Um desenho maior é dividido por várias folhas.
3. Imprime a 100 % ou em "tamanho real", nunca em "ajustar à página".
4. Mede uma dimensão total na folha com uma régua. Quando corresponder ao número ao lado, a impressão está no tamanho real: pousa a peça verdadeira em cima.

O que o papel não consegue mostrar é como a tua impressora se desvia: o plástico encolhe um pouco e os furos saem mais apertados. O teste de encaixe acima mostra isso. Mais sobre o desenho em [Ficheiros, guardar e partilhar](chapter:files-and-saving).

## Verificar a impressão

{{ui:editor.tool.printCheck}}, ao lado de {{ui:editor.tool.clearance}} em {{ui:editor.group.print}}, analisa os objetos selecionados, ou todos os objetos visíveis quando nada está selecionado, e indica numa só janela o que correria mal ao imprimir. Cada uma das suas cinco linhas fica verde quando não encontra nada, e cor de laranja com o quê e onde quando encontra:

- **{{ui:printCheck.thin.title}}**: zonas mais finas do que duas linhas do bico — 0,8 mm com um bico de 0,4 mm. O slicer ignora uma parede assim ou imprime-a como uma linha fraca. Escolhe o teu bico em {{ui:printCheck.nozzle}} no topo da janela (0,2 a 0,8 com um clique, qualquer outro no campo). As zonas finas ficam pintadas a vermelho com uma grelha ligeira sobre os corpos, e a linha indica o ponto mais fino e quanta superfície é demasiado fina. Zonas inferiores a 1 mm² e arestas vivas, como o gume de uma cunha, são ignoradas.
- **{{ui:printCheck.floating.title}}**: um corpo, ou uma parte separada de um, que não toca nem na placa nem noutra peça (a menos de 0,05 mm). Seria impresso no ar. Uma peça apoiada numa peça que assenta na placa não tem problema. Uma peça que está inteiramente abaixo do plano de trabalho também aparece aqui: nada dela é impresso.
- **{{ui:printCheck.contact.title}}**: uma peça na placa cuja primeira camada é muito pequena para a sua altura, como uma esfera ou um cone sobre a ponta. Pode soltar-se enquanto imprime. A verificação avisa abaixo de 0,5 mm² de área de contacto, medida 0,1 mm acima da placa, por cada milímetro de altura: uma esfera está sempre abaixo disso, um cubo de 10 mm tem 10.
- **{{ui:printCheck.overhang.title}}**: os mesmos valores de **Mostrar zonas em balanço**, com o ângulo aí definido.
- **{{ui:printCheck.openMesh.title}}**: uma malha importada com arestas abertas, ou arestas partilhadas por três ou mais faces. O slicer tem de adivinhar onde fica o interior dessa malha.
  Quando as aberturas são pequenas ou pequenas lacunas planas, {{ui:printCheck.openMesh.closeHoles}} fecha-as num único passo de anular e verifica se a malha ficou fechada; aberturas grandes permanecem abertas.

![Um tabuleiro cuja parede direita tem apenas 0,6 mm de espessura: Verificar impressão pinta-a a vermelho e indica-a na janela.](shot:print-check)

{{ui:printCheck.show}} numa linha leva a câmara até lá; seleciona as peças a flutuar, as que assentam em área insuficiente e as malhas abertas, e para as saliências ativa **Mostrar zonas em balanço**. Enquanto um resultado está à vista, o respetivo botão diz {{ui:printCheck.hide}} e volta a retirá-lo, para poderes ver um só resultado. As paredes finas estão à vista desde o início. Quando a janela fecha, **Mostrar zonas em balanço** volta a ficar ligado ou desligado como estava antes (se entretanto o mudares manualmente, fica assim). Os corpos que se sobrepõem são verificados unidos, tal como o slicer os une. Se alterares o projeto enquanto a janela está aberta, esta mostra {{ui:printCheck.stale}}; clica aí ou em {{ui:printCheck.checkAgain}}. [[Esc]] fecha a janela. Nada no projeto é alterado. Uma IA executa a mesma verificação com `layerling_check_print`. A janela apenas verifica, não imprime nem guarda nada: para imprimir, exporta o projeto para o teu slicer com {{ui:editor.export}} em {{ui:editor.group.file}}. {{ui:printCheck.openExport}} na janela fecha a verificação e abre a exportação.

### Análise de impressão e vista por camadas

{{ui:editor.tool.layerCheck}}, ao lado de {{ui:editor.tool.printCheck}}, vai um passo mais além: corta os objetos selecionados (ou todos os visíveis) nas camadas que a tua impressora deposita e compara cada camada com a de baixo, tudo de uma só vez. Não tens de percorrer camadas à procura de um problema: a janela lista as suas **ocorrências**, primeiro os problemas (a vermelho), depois as sugestões (a amarelo), de baixo para cima. Cada linha indica onde e quão grave, por exemplo "Camada 83–97 (16,6–19,4 mm): Saliência 62°, 1,4 cm²", e o que ajuda. Camadas seguidas com o mesmo problema no mesmo local formam uma única ocorrência.

![A análise de impressão de uma esfera.](shot:layer-view)

Antes de olhar para as camadas, verifica o conjunto: uma peça que entra pela base de impressão ({{ui:finding.kind.inBed}}; camadas abaixo do plano de trabalho não são contadas), uma peça que flutua acima dela, uma malha que não está fechada, uma peça maior do que a impressora escolhida nas definições. Depois, camada a camada: {{ui:finding.kind.unsupported}} (uma zona que começa sem nada por baixo, como os braços de um T), {{ui:finding.kind.overhang}} (uma sugestão a partir de 45°, um problema a partir de 60° face à vertical), {{ui:finding.kind.bridge}} (uma sugestão a partir de um vão de 10 mm), {{ui:finding.kind.thinWall}} (abaixo de duas linhas do bico), {{ui:finding.kind.smallIsland}} (uma zona separada com menos de 2 mm² que continua durante 2 mm ou mais) e {{ui:finding.kind.adhesion}}. Escolhe {{ui:layerCheck.layerHeight}} e {{ui:layerCheck.nozzle}} no topo; os limites estão em {{ui:layerCheck.advanced}}. Zonas abaixo de 0,05 mm², como uma ponta ou a última camada, não são avaliadas. A verificação corre em segundo plano com uma barra; {{ui:layerCheck.stop}} interrompe-a de imediato.

Clica numa ocorrência: a **vista por camadas** abre na primeira camada a que diz respeito, a câmara vai para o local, a zona fica pintada a vermelho ou amarelo na camada e as camadas abaixo permanecem visíveis. O controlo deslizante fica na vertical ao lado de um perfil da secção transversal ao longo da altura; marcas ao lado mostram onde há ocorrências e clicar numa salta para lá. No controlo deslizante, [[↑]], [[↓]], [[←]] e [[→]] avançam ou recuam uma camada, [[Page Up]] e [[Page Down]] dez, [[Home]] e [[End]] vão para os extremos, [[Espaço]] reproduz, [[N]] vai para a ocorrência seguinte e [[Shift+N]] para a anterior. {{ui:layerCheck.view.mode}} mostra {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} ou {{ui:layerCheck.view.mode.range}}; as camadas ainda por vir podem aparecer como uma sombra ténue. Onde o layerling tiver uma ferramenta para a ocorrência, um botão abre-a: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} ou {{ui:finding.action.supportRib}}. Após uma alteração, a lista fica marcada como desatualizada até clicares em {{ui:layerCheck.checkAgain}}. Fechar a janela repõe a câmara onde estava. Isto não é uma pré-visualização do slicer: suportes, preenchimento e tempo de impressão vêm do teu slicer.

## Quando estiveres pronto

Escolhe {{ui:editor.export}} e depois **STL** ou **3MF**. STL é o formato mais simples. 3MF mantém os nomes e as cores dos corpos individuais, sendo por isso prático quando imprimes em várias cores. A janela de exportação também estima quantos gramas e metros de filamento a peça gastaria com paredes e enchimento (e mostra o peso maciço por baixo). Mais em [Ficheiros e guardar](chapter:files-and-saving).
