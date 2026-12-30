---
title: "Esboços: do contorno ao corpo"
summary: Desenha um contorno plano, arredonda ou chanfra os cantos e puxa-o ou roda-o para formar um corpo.
---

Nem tudo pode ser montado a partir de formas básicas. Para peças com um contorno próprio, como um suporte, um perfil de dente ou uma jarra, desenhas primeiro o **contorno** e depois crias um corpo a partir dele. É para isso que serve o modo de esboço.

## Iniciar um esboço

No topo, muda de {{ui:editor.modeGeometry}} para {{ui:editor.modeSketch}}. No grupo {{ui:sketch.group.create}} do friso, tens três botões lado a lado para escolher o que o contorno deve tornar-se:

- **{{ui:sketch.extrude}}:** O contorno é puxado para cima, como um corta-bolachas.
- **{{ui:sketch.revolve}}:** O contorno é rodado em torno de um eixo, como num torno. Assim se obtêm jarras, copos, cones e tudo o que é redondo.
- **{{ui:sketch.sweep}}:** O contorno é puxado ao longo de um caminho: uma calha de cabos que faz uma esquina, uma conduta, um anel à volta de uma forma. Consulta Varrimento ao longo de um caminho mais abaixo.

Em seguida, o editor mostra uma folha com uma grelha. Essa é a tua superfície de desenho.

O esboço assenta no plano de trabalho. Para desenhar numa face de um corpo, por exemplo para um contorno que deva começar mais acima, coloca primeiro o plano de trabalho nessa face com [[W]] (consulta [Vista e plano de trabalho](chapter:view-and-workplane)) e depois inicia o esboço.

## Desenhar

O friso no modo de esboço está dividido em áreas. Abaixo, cada ferramenta tem o seu próprio cartão: o que fazes, um passo por linha, e depois de uma seta o que acontece a seguir. A tecla à direita de um cartão seleciona a ferramenta.

### Ferramentas de desenho

::: icon=line {{ui:sketch.line}} | [[1]]
= Desenha linhas retas de ponto a ponto.
Clica nos pontos um após outro.
Mantém [[Shift]] premida para alinhar a nova linha em passos de 15°, incluindo horizontal e vertical.
Um toque em [[X]] ou [[Y]] mantém antes a linha exatamente horizontal ou vertical até clicares; uma linha tracejada e um aviso no topo mostram-no, e a mesma tecla outra vez liberta-a.
A roda do rato faz zoom enquanto desenhas. Mantém [[Z]] premida enquanto a giras para tornar a linha um pouco mais comprida ou mais curta em vez disso: 0,01 mm por entalhe, 0,1 mm em conjunto com [[Shift]].
=> O comprimento e o ângulo da nova linha aparecem junto ao ponteiro.
Para escreveres o comprimento pretendido, consulta [Linhas por números](#lines-by-numbers).
> Um ponto em que clicas assenta na grelha de encaixe definida em {{ui:inspector.snapGrid}}, a não ser que encaixe num canto ou num meio próximo. Com [[Shift]] premida, o passo de 15° tem prioridade: o comprimento continua a seguir os passos da grelha, mas a extremidade pode ficar entre as linhas da grelha.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Desenha um arco circular passando por três pontos.
Clica nas duas extremidades do arco.
Clica num terceiro ponto pelo qual o arco passa.
=> Até esse terceiro clique, uma pré-visualização segue o ponteiro; depois dele, a mensagem indica o raio.
=> Uma extremidade clicada num ponto existente junta-se a ele, pelo que um arco pode fechar um contorno.
[[Esc]] descarta os pontos clicados até ao momento; um segundo [[Esc]] regressa a {{ui:sketch.select}}.
> Depois de desenhado, o arco é geometria normal composta por pontos e curvas: move-o, corta-o ou apaga-o como qualquer outra linha.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Desenha curvas Bézier com pegas que arrasta em cada ponto.
Clica num ponto e arrasta na direção em que a linha deve continuar, como na ferramenta caneta do Illustrator ou do Inkscape.
=> Quanto mais longe arrastares, mais a linha curva.
=> O troço até ao novo ponto curva ao mesmo tempo que arrastas, para veres o resultado.
=> Depois de largares, a linha tracejada até ao ponteiro também curva: mostra o troço seguinte tal como um clique o desenharia.
> Vens do Tinkercad e queres apenas clicar em pontos? Usa {{ui:sketch.smooth}}.
> O primeiro troço só curva no início se também arrastares no primeiro ponto. Se apenas clicares, a linha sai desse ponto a direito; para a curvar depois, seleciona o ponto com {{ui:sketch.select}} e arrasta a respetiva pega.
> Um ponto em que apenas clicas não puxa nada: entre dois pontos clicados a linha mantém-se reta, como no Tinkercad. As suas pegas continuam visíveis, pelo que podes curvá-la mais tarde.
> Com {{ui:sketch.bezierSplit}} ([[8]]) ativo no grupo de desenho, os novos pontos Bézier arrastados ficam logo com pegas separadas: ao arrastar ambas ainda saem simétricas, depois cada lado ajusta-se de forma independente, e o layerling memoriza o interruptor.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Traça uma curva suave e fluida pelos pontos em que clica.
Clica nos pontos um após outro.
=> Traça um caminho fluido através dos pontos em que clicas.
> Nas duas extremidades de uma linha aberta, a curva segue a direito para o ponto seguinte, pelo que o primeiro e o último troços curvam menos do que os outros. Para curvar mais um deles, seleciona o respetivo ponto final com {{ui:sketch.select}} e arrasta a sua pega. Num contorno fechado, todos os pontos curvam por igual.
:::

::: Fechar ou terminar uma linha
Para fechar o contorno, clica novamente no primeiro ponto no final.
Para terminar a cadeia de linhas sem fechar o contorno, clica com o botão direito sem mover o ponteiro ou faz duplo clique no último ponto.
[[Esc]] também termina a cadeia, e a ferramenta continua ativa para a linha seguinte; um segundo [[Esc]] regressa a {{ui:sketch.select}}.
Se mudares para {{ui:sketch.line}}, {{ui:sketch.bezier}} ou {{ui:sketch.smooth}} a meio de uma cadeia, a linha continua a partir do seu último ponto.
=> Só se obtém um corpo a partir de um contorno **fechado**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Desenha traços à mão livre que se tornam pontos e curvas editáveis.
Desenha com a caneta, um dedo ou o rato, como no papel.
=> Quando levantas, a linha transforma-se em pontos normais: um canto onde virou bruscamente e pontos suaves pelo meio, apenas os necessários para a forma, de modo que cada um possa ser arrastado depois.
Aproxima o zoom para pormenores finos: quanto mais perto olhares, com mais precisão a linha segue a tua mão.
=> Uma linha que termina onde começou fecha-se num contorno que pode tornar-se um corpo; uma linha aberta mantém-se como linha, para {{ui:sketch.stroke}} ou como caminho para varrer ao longo dele.
Começa sobre linhas ou sobre uma imagem de modelo para contornar uma imagem à mão.
Inicia ou termina um traço numa extremidade aberta para dar continuidade a essa linha, permitindo desenhar uma forma em vários traços.
> O traço não respeita a grelha de encaixe, para seguir a tua mão. Um ponto que arrastes depois encaixa na grelha, a menos que {{ui:inspector.snapGrid}} esteja desativada.
:::

> Enquanto não estiver nenhuma linha a ser desenhada, [[1]] a [[5]] escolhem uma ferramenta de desenho e [[6]] a [[8]] ligam e desligam {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; enquanto uma linha estiver a ser desenhada, os algarismos escrevem o seu comprimento (ver abaixo). Com {{ui:sketch.select}} e linhas ou pontos selecionados, [[1]] a [[3]] alteram-nos em vez disso: [[1]] torna as linhas retas e os pontos em cantos, [[2]] transforma linhas em curvas e [[3]] torna os pontos suaves. [[8]] separa os controlos dos pontos suaves selecionados. Sem nada selecionado, escolhem a ferramenta como antes.

> Enquanto uma linha, curva ou arco está em curso, as setas movem o ponto seguinte um passo de grelha ([[Shift]] para um passo maior, [[Alt]] para um passo fino), mostrando a pré-visualização, o comprimento e o ângulo como habitualmente; [[Enter]] coloca o ponto aí, e mover o rato novamente devolve o controlo ao ponteiro.

### Formas

::: {{ui:sketch.addShape}}
= Coloca um contorno pronto, como retângulo, círculo, polígono ou estrela.
Escolhe um contorno pronto: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (um disco com furos), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, um {{ui:sketch.polygon}} ou uma {{ui:sketch.star}}.
Clica nele para o levar com o ponteiro e clica onde o quiseres colocar (com {{ui:workspace.cruise}} desativado, fica na origem do esboço; [[Esc]] cancela), ou arrasta-o do menu para onde quiseres. A nova forma permanece logo selecionada.
Na parte inferior do menu, {{ui:sketch.polygonSides}} define o número de lados do polígono e de pontas da estrela, e {{ui:sketch.starInner}} a profundidade com que os reentrantes da estrela entram em direção ao centro (10 a 90 por cento do raio exterior).
=> Ambos aplicam-se à próxima forma que adicionares.
=> Tal como todas as formas de esboço, depois são pontos de canto normais, pelo que podes movê-los, arredondá-los ou chanfrá-los um a um.
> O retângulo começa com a largura e a profundidade definidas para a caixa em {{ui:workspace.shapeDefaults}} nas definições, o círculo e a elipse com a largura do cilindro aí definida; sem uma predefinição tua, e para as outras formas, começam com 20 mm de largura.
:::

::: {{ui:sketch.importSvg}}
= Importa um ficheiro SVG como linhas e curvas no esboço no tamanho real.
Traz um ficheiro SVG diretamente para o esboço como linhas e curvas de Bézier a partir do grupo {{ui:sketch.group.draw}} — funcionam tanto contornos fechados como traços abertos, no tamanho indicado no ficheiro. Se o ficheiro indicar o tamanho da página em milímetros, centímetros, polegadas ou pontos (`width="14.9906mm"`), como fazem as exportações do CorelDRAW, Illustrator ou Inkscape, é esse o tamanho que obténs, por mais fina que seja a grelha de coordenadas do próprio ficheiro; um ficheiro sem esse tamanho é lido com uma unidade como um milímetro.
Escolhe {{ui:sketch.importSvgConstruction}} para importar todas as linhas como linhas de construção num só passo, prontas para usar como trajeto de varrimento.
=> As linhas importadas ficam selecionadas para as poderes mover, escalar ou posicionar de imediato, e [[Ctrl]]+[[Z]] desfaz toda a importação num único passo.
:::

::: Contornos sobrepostos
Empurra dois contornos fechados um sobre o outro.
=> Continuam a ser dois corpos, que se fundem no editor 3D; a sobreposição não é um furo.
=> Mover não une as linhas onde se cruzam, pelo que podes voltar a separar as formas.
Em alternativa, desenha uma linha a atravessar outras e o layerling coloca um ponto em cada cruzamento.
> Um furo só resulta de um contorno situado inteiramente dentro de outro.
:::

### Selecionar e alterar

::: icon=select {{ui:sketch.select}}
= Seleciona, move, redimensiona e roda pontos, linhas e contornos.
Clica num ponto ou numa linha e arrasta-o para o mover.
Clica dentro de um contorno fechado para selecionar todo o contorno; dentro de um furo, seleciona o furo.
=> Podes arrastá-lo ou redimensioná-lo imediatamente.
Mantém [[Shift]] premida e clica para adicionar um ponto, uma linha ou um contorno fechado à seleção ou removê-lo novamente, para poderes mover vários em conjunto.
Arrasta uma caixa sobre um espaço vazio para selecionar tudo o que estiver lá dentro; mantém [[Shift]] premida para adicionar à seleção.
Arrasta uma linha para a mover pelas suas duas extremidades, ou toda a seleção se fizer parte de uma.
As teclas de setas movem a seleção um passo da grelha; com [[Shift]], um passo maior.
Mantém [[Shift]] premida enquanto arrastas para manter o movimento num único eixo.
Prime [[X]] ou [[Y]] enquanto arrastas para manter o movimento nesse eixo até largares; a mesma tecla outra vez liberta-o.
Gira a roda do rato enquanto arrastas para levar o elemento um passo mais longe no sentido do arrasto; o que a roda acrescenta fica até largares.
:::

::: A moldura em torno da seleção
Arrasta uma pega de canto para alterar a largura e a altura em conjunto; mantém [[Shift]] premida para manter as proporções e [[Alt]] para redimensionar em torno do centro (combinável com [[Shift]]).
Arrasta uma pega lateral para alterar apenas numa direção (com [[Alt]], simetricamente em torno do centro).
Clica na etiqueta da largura ou da altura para escrever um novo tamanho, também como soma ("60+12,5") ou em percentagem ("150%").
Arrasta as setas curvas para além dos cantos para rodar toda a seleção em torno do seu centro.
=> O valor sobre o ponteiro mostra o ângulo; com [[Shift]] premida, move-se em passos de 15°.
=> Enquanto rodas, aparece um anel: com o ponteiro dentro dele, a rotação encaixa de 22,5° em 22,5°; fora dele, avança em graus inteiros, seja qual for a grelha.
[[R]] roda todo um contorno fechado em 45° a cada toque.
Gira a roda do rato enquanto seguras um controlo para tornar a seleção um passo maior ou mais pequena, ou rodá-la um passo mais. Ao rodar a seleção, cada clique da roda vale 0,1°, ou 0,01° com [[Ctrl]], por isso também consegues frações de grau.
:::

::: A barra acima do esboço
{{ui:sketch.keepProportions}} mantém as proporções sem [[Shift]]: os cantos e os lados esticam então nos dois sentidos por igual, e uma largura ou altura escrita altera também a outra.
=> O layerling memoriza esta opção.
Os campos X e Y mostram onde se encontra o centro da seleção, na unidade da área de trabalho, a partir da origem do esboço. Escreve um valor para a mover para lá, por exemplo para um furo exatamente a 12 mm do centro. O Y conta para cima, tal como no editor 3D.
Com dois ou mais contornos selecionados, a barra alinha-os: à esquerda, ao centro ou à direita, e em cima, ao centro ou em baixo, pela moldura que envolve todos eles.
=> Cada contorno move-se como um todo e mantém a sua forma; centrados nos dois sentidos, dois círculos tornam-se um anel.
:::

::: Bloquear um contorno | [[Ctrl]]+[[L]]
Clica em {{ui:sketch.lockOutline}} na barra para bloquear o contorno selecionado, tal como um corpo bloqueado no editor 3D.
=> Já não pode ser movido, redimensionado, rodado nem alterado. As suas linhas ficam mais pálidas, os seus pontos cinzentos e as pegas da moldura ficam cinzentas e deixam de responder.
=> Ainda podem começar linhas nos seus cantos.
=> Quando os contornos são alinhados, o contorno bloqueado mantém-se onde está e os outros alinham-se por ele.
Para o desbloquear, clica no cadeado no seu canto enquanto estiver selecionado, ou clica em {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Adiciona pontos a uma linha ou remove pontos mantendo o contorno fechado.
Clica num segmento para adicionar um ponto.
=> A ferramenta continua selecionada, por isso podes adicionar vários pontos seguidos.
Com {{ui:sketch.select}}, um duplo clique numa linha também adiciona aí um ponto.
Clica num ponto para o remover.
=> O layerling une os dois vizinhos, pelo que o contorno se mantém fechado.
=> Num cruzamento, como onde uma linha corta um círculo, os lados que seguem em frente são unidos: arco com arco, linha com linha, e o círculo mantém-se redondo.
:::

::: icon=erase {{ui:sketch.erase}}
= Remove pontos, linhas ou troços de arco clicados ou arrastados.
Clica num ponto ou numa linha para o eliminar.
Arrasta uma janela sobre vários para eliminar tudo o que estiver lá dentro.
Com algo selecionado, o botão apaga a seleção.
Para eliminar apenas um pedaço de um círculo, por exemplo para um canto arredondado, clica exatamente nesse troço de arco entre dois pontos.
=> O resto mantém-se.
:::

::: Fechar uma abertura
Arrasta uma extremidade aberta para cima da outra, por exemplo depois de apagar um lado de um hexágono.
=> Encaixa aí e os dois tornam-se um só ponto, pelo que o contorno fica novamente fechado.
:::

::: icon=image {{ui:sketch.addImage}}
= Coloca uma imagem modelo por baixo do esboço para decalcar.
Coloca uma imagem de modelo por baixo do esboço para a contornar; consulta [Uma imagem como modelo](#a-picture-as-template).
:::

### Área de transferência e histórico

::: Copiar, colar, duplicar, eliminar
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} e {{ui:editor.tool.delete}} funcionam nos pontos, linhas e imagens selecionados, como no editor 3D; [[Ctrl]]+[[X]] corta.
=> A geometria colada e duplicada fica ao lado da original com uma folga de pelo menos 10 mm, em passos inteiros da grelha de encaixe, num espaço livre onde não toca em nenhuma linha existente, pelo que nunca fica unida ao que já lá está.
=> Mantém-se selecionada, para a poderes arrastar logo para o sítio.
=> Para colocares uma cópia onde queres, seleciona várias partes (ou uma imagem de modelo), mantém [[Alt]] ([[Option]] no Mac) premido e arrasta uma das suas linhas, o interior da moldura ou a imagem. Uma única linha selecionada é, em vez disso, curvada por esse arrastamento.
=> Se depois premires [[Ctrl]]+[[D]], a cópia seguinte avança o mesmo na mesma direção, como no editor 3D: um arrastamento e alguns toques fazem uma fila inteira. O mesmo vale para uma cópia que moveste depois de a duplicar. Estas cópias também podem tocar ou cruzar outras linhas. Assim que selecionas outra coisa, ou rodas ou redimensionas a cópia, a seguinte volta a ir para um espaço livre.
{{ui:sketch.undo}} e {{ui:sketch.redo}} recuam e avançam um passo.
:::

### Notas

::: {{ui:editor.tool.note}} | [[N]]
Clica em {{ui:editor.tool.note}} em {{ui:sketch.viewControls}} e depois clica onde a nota deve ficar: em qualquer sítio, também numa linha.
Arrasta o alfinete para o mover; um clique no alfinete recolhe o cartão.
=> As notas de um esboço pertencem ao respetivo corpo: na vista 3D ficam em cima de um corpo extrudado ou varrido e no perfil desenhado de um corpo rodado, movendo-se com ele.
=> Ao abrir novamente o esboço, são mostradas todas as notas do corpo, incluindo as colocadas em 3D.
{{ui:sketch.undo}} anula uma nota como uma linha, e {{ui:sketch.cancel}} descarta o que foi alterado nas notas.
> Mais informações no capítulo [Medição e notas](chapter:measuring-and-notes).
:::

### Vista e dimensões

::: Mover a vista
Desloca a vista com o botão do meio do rato, ou com [[Shift]] ou [[Ctrl]] mais o botão direito do rato, tal como no editor 3D. Arrastar com o botão esquerdo enquanto manténs [[Ctrl]] premida também desloca a vista.
Sem botão do meio do rato, por exemplo no painel tátil de um portátil, {{ui:camera.showScrollbars}} em {{ui:camera.controls}} dá ao esboço as mesmas duas barras de deslocamento do editor 3D: uma ao longo da parte inferior e outra na margem direita.
Sem nada selecionado, [[Ctrl]] e as teclas de setas também a deslocam: um décimo da vista por toque, metade com [[Shift]] também; o esboço move-se na direção para onde apontam.
[[Home]] volta a mostrar todo o plano de trabalho, [[F]] faz zoom para a seleção (sem nada selecionado, faz o mesmo que [[Home]]) e [[+]] e [[−]] ampliam e reduzem, tal como no editor 3D.
Sem nada selecionado, faz duplo clique num espaço vazio para o deslizar para o centro da vista.
> {{ui:workspace.doubleClickCentersView}} nas definições desativa o duplo clique.
:::

= {{ui:sketch.showMeasurements}} oculta e mostra os comprimentos das linhas, ângulos e coordenadas dos pontos no esboço.

::: Dimensões
Clica numa linha ou num ponto.
=> O esboço mostra o comprimento da linha ou, para um ponto, os comprimentos das linhas que aí se encontram.
{{ui:sketch.showMeasurements}} na barra de vistas à esquerda oculta e mostra estas dimensões quando atrapalham, por exemplo ao moldar curvas. Com o ponteiro pousado num ponto, uma pequena etiqueta ao lado mostra o X e o Y do ponto, na unidade da área de trabalho, a partir da origem do esboço, e acompanha o ponto enquanto é arrastado; o botão também oculta esta etiqueta.
A ferramenta {{ui:camera.tapeTools}} na barra de vistas à esquerda mede a distância entre dois pontos; continua a funcionar com as dimensões ocultas.
:::

![Um contorno em L. No ponto de canto selecionado, em cima à esquerda, os comprimentos das duas linhas são mostrados em milímetros e o ângulo entre elas em graus.](shot:sketch-outline)

::: Escrever um comprimento
Clica na etiqueta da dimensão de uma linha reta e escreve o comprimento.
[[Enter]] aplica-o, [[Esc]] cancela.
=> A linha mantém a sua direção, o seu ponto inicial fica onde está e as linhas na outra extremidade acompanham. Com uma extremidade selecionada, é essa que se move.
[[Alt]]+[[Enter]] faz crescer a linha para ambos os lados em torno do seu centro.
=> Nas curvas, a etiqueta mostra apenas o comprimento.
:::

## Linhas por números

Depois de marcares o primeiro ponto com {{ui:sketch.line}} ou {{ui:sketch.smooth}}, basta escreveres um número: abrem-se dois campos junto à linha, {{ui:sketch.typedLength}} na unidade da área de trabalho e {{ui:sketch.typedAngle}} em graus. [[<]] ou [[Tab]] muda para o ângulo, pelo que "50<30" cria uma linha com 50 mm de comprimento a 30°, como no AutoCAD. [[Enter]] fixa o ponto e podes escrever logo a linha seguinte; [[Esc]] fecha os campos sem terminar a cadeia de linhas.

O ângulo conta no sentido contrário ao dos ponteiros do relógio a partir da direita: 0° para a direita, 90° para cima, 180° para a esquerda, 270° para baixo. Se o deixares vazio, a linha segue o ponteiro, pelo que indicas apenas o comprimento e mostras a direção com o rato. Somas como "40+12,5" funcionam em ambos os campos. Se o ponto ficar demasiado longe da placa, o campo avisa e aguarda outro valor.

## Curvar um lado reto

Seleciona uma linha reta e clica em {{ui:sketch.curveLine}} na barra que aparece: o lado arqueia-se numa curva, como no Tinkercad, e mostra as suas duas pegas. Arrasta-as para moldar a curva; quanto mais afastada estiver uma pega, mais acentuada é a curvatura. Sob o ponteiro, uma pega fica cor de laranja e também capta um clique logo ao lado, para que uma imagem de modelo por baixo não se mova por engano. {{ui:sketch.straightenLine}} torna o lado reto novamente. Um ponto que seleciones pode ser arredondado com {{ui:sketch.smooth}}: ganha pegas próprias e as linhas junto a ele tornam-se curvas. Com três ou mais pontos selecionados, {{ui:sketch.curveThroughPoints}} na barra traça uma curva fluida do primeiro ao último, passando por todos os pontos intermédios, tal como a ferramenta {{ui:sketch.smooth}} desenha; as linhas para além das duas extremidades mantêm-se como estão. Outros programas chamam a isto "Ajustar curva" ou "Spline de ajuste por pontos". Os dois diferem: {{ui:sketch.curveLine}} curva cada lado selecionado por si só e mantém os cantos entre eles, para fazer um arco num lado; {{ui:sketch.curveThroughPoints}} passa uma única curva pelos pontos sem deixar cantos, para suavizar uma aresta contornada irregular. Clica numa pega e ela ilumina-se: as teclas de setas movem-na então um passo da grelha, com [[Shift]] um passo maior, para poderes definir uma curva com precisão. {{ui:sketch.flipCurve}} passa a curvatura de um lado curvo para o outro lado da linha entre as suas extremidades, para quando abaula para o lado errado. {{ui:sketch.splitHandles}} na barra separa as pegas de um ponto curvo selecionado ou de vários pontos e linhas selecionados de uma só vez num único passo de anular sem alterar a forma; cantos vivos sem pegas e pontos bloqueados ficam intactos.

Um ponto mostra o seu tipo pela forma: um **círculo** é um ponto suave, um **quadrado** é um ponto cujas pegas se movem separadamente (pegas divididas) e um **losango** é um canto sem pegas.

Com {{ui:sketch.select}}, [[Alt]] e um clique num ponto transformam um canto em ponto suave, e um ponto suave ou separado novamente em canto. Mantenha [[Alt]] ao agarrar um controlo: os dois controlos separam-se e só esse lado se move. [[8]] separa os controlos dos pontos suaves selecionados.

Com {{ui:sketch.select}}, mantém [[Alt]] e arrasta em qualquer ponto de uma linha para curvar diretamente um lado reto ou remodelar uma curva com pré-visualização ao vivo; as extremidades ficam fixas e os controlos ajustam-se automaticamente (pontos suaves mantêm os controlos opostos alinhados). Largar grava num único passo de anulação, [[Esc]] cancela e o arraste normal continua a mover a linha.

Também é possível escrever valores. Um ponto selecionado mostra {{ui:sketch.selectionX}} e {{ui:sketch.selectionY}} na barra: onde se encontra, na unidade da área de trabalho, a partir da origem do esboço, com o Y a contar para cima. Clica numa pega e a barra mostra {{ui:sketch.handleX}} e {{ui:sketch.handleY}} em vez disso: onde a pega se encontra em relação ao seu próprio ponto. Num ponto suave, a pega oposta roda em conjunto. Dá à pega correspondente do outro lado o mesmo Y e o X com o sinal oposto, e a curva sai exatamente espelhada; {{ui:sketch.mirror}} espelha toda uma metade de uma só vez.

Para alinhar duas linhas retas, seleciona a que deve rodar e clica em {{ui:sketch.makeParallel}} ou {{ui:sketch.makePerpendicular}} na barra e depois clica na outra linha. A linha selecionada roda em torno de uma das suas extremidades até ficar paralela ou em ângulo reto com a outra, seja qual for o ângulo, e mantém o seu comprimento; a outra linha fica onde está. Num lado reto de um contorno fechado, toda a forma roda em torno dessa extremidade mantendo o seu formato intacto, a não ser que a outra linha seja um lado da mesma forma: nesse caso, só o lado selecionado roda. Quando as duas linhas se encontram num canto, roda em torno desse canto. É um passo pontual: nada fica ligado, pelo que qualquer uma das linhas pode ser movida depois.

![O lado inferior do contorno em L curvado, com as suas duas pegas nas extremidades.](shot:sketch-curve)

## Ler e escrever ângulos

Clica num ponto de canto onde se encontram **duas linhas retas**: junto aos comprimentos, o layerling mostra o **ângulo** entre elas em graus, com um pequeno arco. Num contorno fechado é o ângulo interior da forma, pelo que uma reentrância lê acima de 180°. Clica no valor e escreve um novo ângulo. Uma das duas linhas roda então em torno do canto mantendo o seu comprimento, e a outra fica onde está. A linha que roda é desenhada a tracejado; [[Tab]] muda para a outra, [[Enter]] aplica e [[Esc]] cancela. O que estiver ligado na extremidade distante da linha rodada acompanha-a.

Um ponto bloqueado fica onde está e um valor escrito trabalha em torno dele: um comprimento move a extremidade livre da linha e um ângulo roda a linha cuja extremidade distante está livre. Também é possível bloquear um único ponto: seleciona-o e prime [[Ctrl]]+[[L]]. Desta forma, podes tornar um contorno exato canto após canto: bloqueia um canto, escreve o comprimento e o ângulo da linha seguinte, bloqueia a sua extremidade e continua.

Mover um ponto altera três ângulos: no próprio ponto e nos dois cantos vizinhos nas extremidades distantes das suas linhas. Por isso, o layerling mostra também esses dois, e cada um pode ser clicado e editado. Assim, podes definir, por exemplo, o canto inferior esquerdo para 75,5° enquanto o ponto superior esquerdo, que se move para o efeito, está selecionado. Também podes fazer cálculos aqui, p. ex. "90-14,5".

Um canto não mostra nenhum ângulo quando uma curva se encontra com ele ou quando se encontram mais de duas linhas. O botão {{ui:sketch.showMeasurements}} na barra de vistas à esquerda oculta o ângulo juntamente com os comprimentos.

## Arredondar ou chanfrar cantos

= {{ui:sketch.chamferCorner}}: corta um canto do contorno em ângulo.
= {{ui:sketch.filletCorner}}: arredonda um canto do contorno com o raio definido.

Clica num ponto de canto e escolhe {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}}. Aparece um pequeno campo para {{ui:sketch.filletRadius}} ou {{ui:sketch.chamferDistance}}. Introduz o tamanho e confirma com a marca de verificação. Isto funciona em cantos entre duas linhas retas. O campo começa com a última medida usada, separada para arredondamento e chanfro, pelo que o canto seguinte recebe o mesmo com um clique e [[Enter]].

Vários cantos ao mesmo tempo também funcionam: seleciona-os com [[Shift]] e um clique em cada, ou arrasta uma moldura à volta deles, e escolhe {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}} na barra que aparece. Todos ficam com o mesmo raio ou distância. Quando dois cantos selecionados partilham um lado, cada um ocupa no máximo 45 % do mesmo, pelo que um retângulo arredondado em toda a volta fica igual em todos os cantos. Os pontos que não forem um canto entre duas linhas retas são deixados de fora e a mensagem indica quantos são. Uma moldura à volta de uma forma inteira, ou um clique no seu interior, seleciona os seus cantos e as suas linhas em conjunto, e a barra passa a oferecer {{ui:sketch.curveLine}} e {{ui:sketch.straightenLine}} para todas as linhas selecionadas ao lado das ferramentas de canto.

![O canto superior esquerdo está arredondado com um raio de 12 mm.](shot:sketch-fillet)

## Espelhar

= Espelha uma cópia dos pontos e linhas selecionados num eixo vertical ou horizontal, ou numa linha reta.

Seleciona pontos e linhas (clica, [[Shift]] e clica, ou arrasta uma moldura à volta deles) e clica em {{ui:sketch.mirror}} na barra. Depois escolhe o eixo: {{ui:sketch.mirrorLeftRight}} espelha através do eixo vertical que passa pelo centro da placa, {{ui:sketch.mirrorTopBottom}} através do horizontal e {{ui:sketch.mirrorAcrossLine}} através de uma linha reta do esboço em que clicas a seguir. A cópia é adicionada do outro lado e o original mantém-se; nada fica ligado, pelo que podes alterar cada um por si. Os pontos situados sobre o eixo são partilhados, pelo que meio contorno cujas extremidades assentam no eixo se torna um único contorno fechado: desenha metade de um suporte, seleciona-o, espelha-o e cria o corpo. Uma linha de construção é um bom eixo. [[Esc]] cancela.

## Linhas de construção

Uma linha de construção ajuda-te a colocar pontos sem fazer parte do corpo. É desenhada a tracejado e nunca conta como contorno: podes esticá-la para além da forma tanto quanto quiseres que o corpo não cresce.

- Ativa {{ui:sketch.construction}} ([[6]]) no grupo {{ui:sketch.group.draw}}. As novas linhas, incluindo as introduzidas por medida, passam a ser linhas de construção. O botão volta a mudar para linhas normais.
- Uma linha que já desenhaste torna-se uma linha de construção quando clicas nela e escolhes {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} torna-a novamente uma linha normal. Isto também funciona com várias linhas selecionadas ou com toda uma forma selecionada (arrasta um retângulo ou prime [[Ctrl]]+[[A]]): um clique converte todas as linhas selecionadas num só passo. Desenhar uma linha normal de uma extremidade à outra de uma linha de construção substitui-a por uma linha normal.
- Os novos pontos encaixam onde uma linha de construção cruza outra linha — um anel azul mostra-o — e nas extremidades da linha de construção. É assim que colocas um canto num ponto médio, a uma distância fixa de uma aresta ou num cruzamento, sem fazer contas.
- Os novos pontos também encaixam no meio de cada linha reta do esboço, no centro de cada círculo e canto arredondado e nos meios dos lados de uma caixa mostrada por baixo. Um ponto que está a ser arrastado ignora o meio das suas próprias linhas.
- Uma seleção que arrastas encaixa pelo seu centro e pelos seus próprios pontos: assentam nas extremidades, cantos e meios das outras linhas, nos centros de círculos e outros contornos fechados, onde as linhas de construção se cruzam e nos cantos de um corpo por baixo; um anel azul mostra onde. Uma forma colocada ou arrastada a partir de {{ui:sketch.addShape}} também assenta pelo seu centro nestes pontos. Mantém [[Alt]] premido para ficar apenas na grelha.
- {{ui:sketch.fromMiddle}} ([[7]]) no grupo {{ui:sketch.group.draw}} desenha uma linha a partir do seu ponto médio: clica primeiro no meio e depois na extremidade, e a linha estende-se com o mesmo comprimento para o outro lado. O ponto médio passa a ser um ponto próprio. Clica novamente no botão para desenhar linhas normais.
- Uma linha de construção não divide o contorno onde o cruza. Numa revolução também pode ficar à direita do eixo.

## Criar um corpo a partir do esboço

Numa extrusão, podes definir antes {{ui:sketch.extrudeHeight}} na barra superior (10 mm por predefinição; ao editar um corpo existente mostra a sua altura atual). Clica em {{ui:sketch.finishSketch}}. O contorno fica como um corpo no plano de trabalho. Nas suas definições alteras a altura, a cor e tudo o resto como em qualquer outra forma. Quando o redimensionas, o layerling volta a construí-lo a partir do esboço um instante depois, e o esboço cresce com ele. Assim mantém-se um corpo exato que aceita chanfros e arredondamentos e, da próxima vez que o editares, o esboço tem o tamanho do corpo.
Um esboço sem nada é simplesmente fechado por {{ui:sketch.finishSketch}}, tal como por {{ui:sketch.cancel}}. Se abriste o esboço de um corpo e apagaste tudo o que lá estava, {{ui:sketch.finishSketch}} remove o corpo; Anular traz o corpo de volta. Se o contorno não estiver fechado, a mensagem indica-o e as extremidades abertas ficam rodeadas a vermelho até alterares o esboço.

Vários contornos num único esboço formam um só corpo; {{ui:editor.tool.ungroup}} ou {{ui:inspector.separateParts}} transforma cada contorno num corpo próprio. Convém fazê-lo antes de arredondar arestas, para que cada peça mantenha o seu próprio esboço.

Cada contorno fechado tem de ser inequívoco. Onde três ou mais linhas se encontram de forma ambígua — por exemplo, dois cantos de um retângulo ligados por um segundo caminho —, {{ui:sketch.finishSketch}} não constrói nada: esses pontos ficam rodeados a vermelho até apagares as linhas de que não precisas aí. Dois contornos que partilham apenas um ponto não têm problema. As linhas que não pertencem a nenhum contorno fechado, como uma ponta que sobressai, não fazem parte do corpo, e a mensagem indica quantas eram. Um lado sem comprimento, deixado ao arrastar um ponto para cima do seu vizinho, é eliminado.

= {{ui:sketch.showPartEdges}} alterna entre mostrar todas as arestas de outros corpos no plano do esboço, apenas contornos ténues ou ocultá-los.

Se o plano de trabalho estiver na lateral de um corpo, desenhas tal como olhas para esse lado: para cima no esboço também é para cima no corpo terminado. O contorno ténue do corpo na vista do esboço mostra onde ele está. Se o plano de trabalho cortar um corpo, a vista do esboço mostra antes o contorno desse corte, pelo que um corpo oco aparece como um anel e podes alinhar o esboço com as suas paredes. Um ponto que coloques ou arrastes perto de um canto destes contornos encaixa exatamente nele; um pequeno anel azul mostra-o. Dessa forma trazes arestas de outros corpos para o esboço, mesmo quando o plano de trabalho não assenta exatamente nelas. Para contornar trabalho existente, ativa {{ui:sketch.showPartEdges}} (o botão das camadas nos botões de vista à esquerda): todas as arestas dos corpos são então desenhadas no plano do esboço, finas e ténues, como se olhasses através delas, a qualquer altura a que estejam. Um plano vertical, colocado numa face frontal por exemplo, mostra assim a vista frontal. A escolha é guardada no navegador.
O botão com as camadas na barra de vistas tem três estados: as peças com todas as suas arestas, apenas os seus contornos pálidos, ou omitidas por completo, quando só atrapalham; as peças omitidas não servem de encaixe. Um ponto que desenhas ou arrastas perto da altura ou da lateral de outro ponto do esboço alinha-se com ele, e uma linha azul tracejada mostra-o; [[Alt]] mantém o ponto apenas na grelha. Um clique dentro da moldura de uma seleção, sem tocar em nenhuma das suas linhas, larga a seleção, para que não precises de afastar o zoom para encontrar um espaço vazio.

![O contorno tornou-se um corpo. O canto está arredondado.](shot:sketch-result)

Com {{ui:inspector.editSketch}} podes voltar ao esboço a qualquer momento para o alterar. Um duplo clique no corpo faz o mesmo, como no Tinkercad (um corpo bloqueado permanece fechado); {{ui:workspace.doubleClickOpensSketch}} nas definições desativa essa opção. Se concluíres o esboço sem alterar nada, o corpo fica como está. Caso contrário, é construído de novo, com novas arestas. Os seus arredondamentos e chanfros voltam a ser aplicados às arestas que ficam onde estavam as anteriores, desde que o novo corpo tenha tantas arestas como o antigo: um ponto movido, um lado alongado. Com um canto a mais ou a menos ficam de fora, e a mensagem indica quantos; uma cavidade, um desfasamento ou faces eliminadas desaparecem sempre, e com eles os arredondamentos e chanfros desse corpo. Anular traz tudo de volta. Um corpo que rodaste ou moveste no editor 3D abre onde se encontra na placa, rodado tal como o vês lá e na grelha da placa; apenas um corpo inclinado ou espelhado abre no seu próprio referencial.

Um esboço com vários contornos cria um único corpo, e os contornos que se sobrepõem fundem-se nele. Para ter cada contorno separado, seleciona o corpo e clica em {{ui:inspector.separateParts}}: cada contorno exterior torna-se um corpo próprio, com os furos que estão dentro dele, e mantém a altura, a cor e o lugar do corpo. Cada peça tem o seu próprio esboço para editar, com as linhas de construção, pelo que podes subir ou descer as peças uma a uma e uni-las ou cortá-las depois. Os tratamentos de arestas impedem isto: nesse caso o corpo é separado como uma malha.

**Outro tipo de corpo a partir do mesmo esboço:** o indicador no topo do esboço diz em que se transforma, {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} ou {{ui:sketch.modeBadgeSweep}}. Clica nele e escolhe outro, inclusive enquanto editas um corpo existente: um SVG importado, que entra extrudido, torna-se uma jarra ou um puxador quando o mudas para {{ui:sketch.modeBadgeRevolve}}. Um contorno que atravesse o eixo move-se para a esquerda até a sua extremidade direita assentar no eixo, pelo que a meia secção transversal de um SVG roda em torno do seu lado reto; [[Ctrl]]+[[Z]] anula o movimento. Quando terminas, o novo corpo ocupa o lugar, o nome e a cor do antigo, com a base à mesma altura. Os tratamentos de arestas desaparecem.

### Revolução

Na revolução, desenhas metade da secção transversal **à esquerda do eixo** mostrado no esboço. Ao lado vês uma pré-visualização 3D da revolução. Mostra imediatamente o aspeto que o corpo terá. Podes rodá-la, deslocá-la e fazer zoom com o rato; o pequeno botão no canto superior direito, ou um duplo clique nela, repõe a vista inicial. O contorno tem de estar fechado, ou então constróis uma linha aberta como traço, ver abaixo. No fim clica em {{ui:sketch.finishRevolve}}. Os outros corpos do projeto são mostrados de frente, na mesma vista que o perfil, com o eixo ao centro: desenha o perfil ao lado ou acima deles. O corpo fica onde o desenhaste, e a linha horizontal a meio do esboço é o chão: um perfil desenhado acima dela dá origem a um corpo mais alto, e o seu ponto mais baixo é a base do corpo. Para um raio maior, afasta o perfil do eixo, para além da borda da placa se necessário: a placa cresce com o esboço, a grelha acompanha quando largas, e o botão de menos afasta o zoom até caber tudo.

Um corpo por revolução é um corpo exato, como um corpo extrudido: aceita chanfros e arredondamentos e podes escavá-lo, para uma chávena ou uma jarra. Um corpo criado por revolução numa versão anterior do layerling é uma malha; abre {{ui:inspector.editSketch}} e volta a concluir para o tornar exato. Um perfil que atravesse o eixo não pode ser construído com exatidão e transforma-se numa malha, como antes. Se escalares um corpo por revolução no editor 3D, em toda a volta ou em altura, o esboço assume o novo tamanho: o perfil é escalado transversalmente ao eixo e em altura a partir da base, pelo que o corpo mantém o tamanho que lhe deste quando voltas a editar o esboço. Uma escala que o perfil não consegue acompanhar, por exemplo oval, perde-se quando alteras o esboço e o concluis; um aviso indica-o ao abri-lo.

**Faces arredondadas mais suaves: {{ui:prop.revolveSmoothness}}.** Um corpo exato por revolução é dividido em pequenas facetas planas para a visualização, exportação e impressão e, num vaso grande, podem notar-se na impressão. Seleciona o corpo e define {{ui:prop.revolveSmoothness}} no painel de propriedades como {{ui:prop.revolveSmoothnessFine}} ou {{ui:prop.revolveSmoothnessExtraFine}}: as faces redondas são divididas de forma mais fina, à custa de mais triângulos e de um desenho mais lento. Uma hélice ou uma revolução em malha tem {{ui:prop.sides}} para este efeito.

**Um fio contínuo: {{ui:prop.pitch}}.** Uma revolução transforma o contorno em anéis fechados. Seleciona o corpo por revolução e dá-lhe um {{ui:prop.pitch}} superior a 0 no painel de propriedades — a distância que sobe por volta — e o contorno enrola-se em hélice: um único fio contínuo, como filamento numa bobina ou numa espiral. {{ui:prop.sweep}} passa então a ser {{ui:prop.turns}}, até 200; um número negativo enrola para a esquerda. Voltas mais próximas do que a altura do contorno fundem-se num só corpo, pelo que um núcleo sólido com um passo fino também funciona. Uma hélice é construída como malha, pelo que o arredondamento, o chanfro e a criação de cavidade não funcionam nela; mantém {{ui:prop.sides}} baixo quando há muitas voltas. Um passo de 0 volta a criar anéis.

## Varrimento ao longo de um caminho

{{ui:sketch.sweep}} puxa um contorno ao longo de um caminho: uma calha de cabos que faz uma curva, uma conduta, uma proteção à volta de uma correia, um anel em torno de um hexágono. Fica junto a {{ui:sketch.extrude}} e {{ui:sketch.revolve}} no grupo {{ui:sketch.group.create}}.

Desenhas duas coisas na mesma folha:

- **A secção transversal** como um contorno fechado, como de costume. Desenha-a como a verias ao olhar ao longo do caminho a partir do início: a largura transversal ao caminho é a esquerda e a direita do esboço; para cima é para cima no corpo terminado. Uma secção oca, uma calha ou um tubo, é um contorno com outro lá dentro. Por predefinição, a secção fica centrada no caminho. O menu ao lado do indicador de modo no topo permite colocar antes a sua extremidade esquerda ou direita sobre o caminho ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, vistas ao olhar ao longo do caminho), para que uma calha possa assentar num dos lados da linha ou seguir a aresta de uma peça. O corpo assenta no plano do esboço pelo ponto mais baixo da secção.

- **O caminho** como {{ui:sketch.construction}}: ativa-o e desenha linhas ou curvas, uma única cadeia, aberta ou fechada (uma cadeia fechada origina um anel). O caminho fica plano no plano do esboço.

![O esboço de um varrimento: a secção como contorno fechado, o caminho como linha de construção tracejada.](shot:sweep-sketch)

Desenha a secção perto da extremidade do caminho onde deve começar; o caminho começa na extremidade mais próxima dela. Depois clica em {{ui:sketch.finishSweep}}. Um canto de troços retos torna-se numa meia-esquadria, uma curva mantém-se suave e a secção permanece direita ao longo de todo o percurso. O corpo é exato, como um corpo extrudido: o arredondamento, o chanfro e a exportação STEP funcionam nele. Se faltar um contorno fechado ou um caminho, ou se existirem vários caminhos separados, o layerling avisa. Com {{ui:inspector.editSketch}} podes voltar ao esboço e alterar a secção ou o caminho. Também podes importar o trajeto diretamente de um SVG com {{ui:sketch.importSvgConstruction}} (linhas abertas são permitidas) e a secção transversal com {{ui:sketch.importSvg}}, ambos no tamanho do ficheiro.

![O corpo pronto: o perfil oco segue o caminho, com um corte em meia-esquadria em cada canto.](shot:sweep-body)

**Uma secção que muda de tamanho: {{ui:sketch.sweepEndSize}}.** O campo no topo, ao lado do menu para a extremidade sobre o caminho, indica o tamanho da secção no fim do caminho, em percentagem do início. 30 afina até à ponta, para um corno, um gancho ou um ramo; 150 alarga, para um funil ou um bocal; 100 mantém o tamanho. A secção varia de forma uniforme ao longo do caminho e em torno do seu centro, pelo que um tubo redondo permanece centrado no caminho; com a extremidade esquerda ou direita no caminho, essa extremidade mantém-se lá. A parede de uma secção oca varia na mesma proporção. O caminho tem de ser aberto e composto apenas por linhas retas, cujos cantos se tornam meias-esquadrias, ou por linhas e curvas que se ligam sem cantos vivos. Ao longo de um arco o tamanho acompanha exatamente o comprimento; ao longo de qualquer outra curva pode adiantar-se ou atrasar-se ligeiramente a meio, ficando novamente exato no fim.

## Construir como traço

Normalmente, a área dentro de um contorno fechado torna-se o corpo. Com {{ui:sketch.stroke}} na secção {{ui:sketch.group.finish}} constróis antes a própria linha, com uma largura definida por ti. Marca {{ui:sketch.strokeOn}} na janela de traço; o esboço mostra logo o resultado.
O botão ativa o traço ao abrir a janela, pelo que a caixa já está marcada; desmarca-a para voltar a construir a área.

- Um **contorno fechado** torna-se uma moldura. {{ui:sketch.strokeAlign}} indica onde fica a parede: {{ui:sketch.strokeAlign.center}} sobre a linha desenhada, {{ui:sketch.strokeAlign.inside}} por dentro ou {{ui:sketch.strokeAlign.outside}} por fora. Por fora dá jeito para uma tolerância: desenha o contorno de um furo — uma cauda de andorinha, por exemplo — e aplica-lhe um traço de 0,2 mm por fora para obteres a folga de que a impressão precisa.
- Uma **linha aberta** torna-se uma tira, {{ui:sketch.strokeAlign.center}} na linha ou inteira de um lado ({{ui:sketch.strokeSide.left}} ou {{ui:sketch.strokeSide.right}}, visto na direção em que a linha foi desenhada, para que a linha desenhada forme uma aresta do corpo). {{ui:sketch.strokeCap}} define o aspeto das extremidades: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (mais comprida em metade da largura) ou {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} aplica-se a ambos: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} ou {{ui:sketch.strokeJoin.bevel}}.

O esboço mantém a linha desenhada. Abre-o novamente e continuas a alterar a linha e o traço; desmarca a caixa e a área volta a ser construída. Num contorno fechado, as curvas mantêm-se normalmente como curvas verdadeiras; numa linha aberta, com cantos chanfrados ou numa revolução são divididas em pequenos troços retos.

Numa revolução, o traço é uma parede fina: desenha a parede de uma jarra ou de uma chávena como **uma linha aberta** à esquerda do eixo, marca {{ui:sketch.stroke}} e define a largura, e a revolução roda essa faixa. O que ultrapassar o eixo é cortado no próprio eixo.

## Preenchimento e silhueta

Também podes definir o traço sem abrir o esboço: nas propriedades de um corpo de esboço, escolhe {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} ou {{ui:prop.sketchFill.center}} em {{ui:prop.sketchFill}}, com {{ui:prop.sketchLineWidth}} e {{ui:sketch.strokeJoin}}. O corpo é reconstruído imediatamente no sítio onde está. Estes correspondem aos modos de preenchimento da importação SVG do Tinkercad: predefinido, linha exterior e linha interior. {{ui:prop.sketchFill.grow}} mantém a área preenchida e aumenta-a pela largura da linha em toda a volta, com cantos aguçados, arredondados ou em bisel: uma camada de base por baixo de um logótipo para uma impressão multicor, que apenas o traço por fora daria só em forma de anel. {{ui:prop.sketchFill.shrink}} faz o oposto: a área continua preenchida e a sua borda recua pela largura da linha em toda a volta, incluindo furos (que crescem). Usa ambos em cópias de um mesmo esboço para um encaixe: o furo no tamanho desenhado, a peça que passa por ele com {{ui:prop.sketchFill.shrink}} de 0,5 mm, ou uma parede dentro de uma forma cortada a partir do mesmo contorno. Uma largura maior do que o contorno permite não deixa nada. Na janela de traço do esboço, as mesmas duas opções encontram-se em {{ui:sketch.strokeAlign}}. Com uma linha por fora, por dentro ou centrada, {{ui:prop.sketchCuttingEdge}} torna a parede afiada no topo: o topo estreita até essa largura com um chanfro de 45° em ambos os lados, como num cortador de bolachas. 0 deixa o topo plano; a aresta mantém-se quando alteras a largura da linha.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} omite todos os contornos que estejam dentro de outro: furos e tudo o que estiver dentro deles. Apenas fica o contorno exterior. Em conjunto com {{ui:prop.sketchFill.outside}}, cria um cortador de bolachas: importa um SVG duas vezes, uma com a silhueta como área para a base e outra com a silhueta e 1 a 2 mm de traço por fora como parede. O interruptor também está na janela {{ui:sketch.stroke}} no modo de esboço.

Os arredondamentos e chanfros nas arestas desaparecem quando o corpo é reconstruído. {{ui:inspector.taper}} e {{ui:inspector.twist}} mantêm-se; uma conicidade cresce ou encolhe com o contorno.

## Paredes inclinadas, para carimbos

Um esboço extrudido tem paredes verticais. Um carimbo, um cunho de relevo ou um punção precisa de paredes inclinadas, por fora e por dentro, com a mesma espessura de parede em toda a volta. O layerling não tem ângulo de saída para uma extrusão, mas para contornos simples {{ui:inspector.taper}} permite chegar lá. Uma forma que funciona:

1. Desenha o contorno com o furo de que precisa e cria um corpo a partir dele. Duplica o corpo ([[Ctrl]]+[[D]]).
2. No primeiro corpo, ativa {{ui:prop.sketchSilhouette}}, para que o furo fique preenchido, e dá-lhe uma base mais larga do que o topo com {{ui:inspector.taper}}.
3. Na cópia, abre o esboço novamente e apaga o contorno exterior, para que fique apenas o contorno do furo. Termina o esboço, muda o corpo para {{ui:inspector.hole}} e dá-lhe uma base mais estreita do que o topo com {{ui:inspector.taper}}.
4. Move o furo para dentro do primeiro corpo, onde o furo estava, e agrupa os dois.

As paredes ficam agora inclinadas por fora e por dentro. A conicidade escala todo o contorno, pelo que isto é exato para formas simples, onde podes escolher os tamanhos para que as paredes fiquem paralelas, e apenas uma aproximação para detalhes finos como letras.

## Uma imagem como modelo

Com {{ui:sketch.addImage}}, colocas uma fotografia ou um desenho por baixo do esboço e traças o seu contorno, a qualquer momento, mesmo antes da primeira linha. Podes definir o tamanho, a opacidade e a posição. Quando a imagem estiver no sítio certo, bloqueia-a com [[Ctrl]]+[[L]] para não a moveres por acidente enquanto desenhas. Uma imagem bloqueada não interfere: os cliques passam através dela, para que possas escolher linhas e pontos por cima dela e arrastar uma moldura sobre eles. O cadeado no canto desbloqueia-a com um clique; [[Alt]]+clique seleciona-a sem a desbloquear. Se as respetivas definições na margem direita taparem a imagem, arrasta-as pela barra de título; um duplo clique volta a encaixá-las. Uma imagem desbloqueada selecionada com linhas ou pontos move-se com eles (ao arrastar, com as setas ou por posição escrita), e [[Alt]] ao arrastar cria uma cópia.

{{ui:sketch.imageBrightness}} e {{ui:sketch.imageContrast}} facilitam o contorno à mão de uma fotografia muito clara ou escura. Só alteram a apresentação, não a imagem em si nem o que o contorno automático lê.

Em {{ui:sketch.imageAlign}}, alinhas uma fotografia que não foi tirada a direito:

- **{{ui:sketch.imageRotation}}:** Roda a imagem em torno do seu centro, com as setas curvas para lá dos cantos ou introduzindo um número em graus. Com [[Shift]], as setas encaixam em passos de 15°. Dentro do anel que aparece ao rodar, encaixam a 22,5°; fora dele, em graus inteiros.
- **{{ui:sketch.centreImageX}}** e **{{ui:sketch.centreImageY}}:** colocam o centro da imagem em X = 0 ou Y = 0. Para uma revolução, X = 0 é o eixo, pelo que a imagem fica simétrica em relação a ele.
- **{{ui:sketch.calibrateImage}}:** O botão encontra-se no topo, logo abaixo da pré-visualização. Clica em dois pontos na imagem cuja distância conheces — as extremidades de uma régua ou um diâmetro conhecido — e escreve a distância real. A imagem é dimensionada uniformemente para que essa distância fique correta; o primeiro ponto mantém-se onde estava.
- **{{ui:sketch.cropImage}}:** As pegas na moldura passam a recortar a imagem em vez de a redimensionar; o que for cortado fica guardado e regressa com {{ui:sketch.uncropImage}} ou quando voltares a puxar uma pega para fora.

Todas as quatro atuam apenas sobre a referência, nunca sobre o esboço.

**{{ui:sketch.traceImage}}**, nas definições da imagem, coloca os pontos por ti: traça o contorno da forma na imagem — uma silhueta, um logótipo, uma palavra — e mostra-o a vermelho sobre a imagem, com pontos quadrados para os cantos e pontos redondos para os pontos suaves. {{ui:sketch.traceDark}} ou {{ui:sketch.traceLight}} escolhe qual a parte da imagem que constitui a forma; {{ui:sketch.traceThreshold}} define onde o escuro passa a claro; {{ui:sketch.tracePoints}} define quantos pontos os contornos recebem no total (menos pontos dão curvas mais suaves, mais pontos seguem a imagem mais de perto); {{ui:sketch.traceCorners}} define a partir de que ângulo um ponto é considerado um canto; {{ui:sketch.traceSpeck}} define o tamanho máximo de uma mancha que é ignorada; e {{ui:sketch.traceHoles}} mantém o interior de um A ou de um O. {{ui:sketch.traceApply}} coloca os contornos no esboço exatamente onde a imagem se encontra, com o seu tamanho, rotação e recorte, e seleciona-os: são pontos comuns que podes mover, curvar ou remover, e [[Ctrl]]+[[Z]] anula-os num só passo. Funciona melhor com contraste nítido; recorta primeiro uma fotografia com um fundo carregado. O que fica de fora — à volta dos contornos, nos furos, o que é cortado — é coberto pela pré-visualização na cor da placa, para que apenas se veja o que permanece da imagem. Os contornos que ficam tão próximos que curvas soltas se cruzariam recebem automaticamente mais pontos; o cartão indica-o. Para obteres uma borda por fora ou por dentro do contorno, dá ao corpo de esboço um traço exterior ou interior às suas linhas, ou faz um desfasamento do corpo terminado.

Para uma fotografia — um brinquedo sobre uma mesa branca, por exemplo — escolhe **{{ui:sketch.traceObject}}** em {{ui:sketch.tracePart}}: o fundo é a cor na margem da imagem, e tudo o que se destaca dele torna-se um único contorno, quaisquer que sejam as suas cores; {{ui:sketch.traceThreshold}} define então com que nitidez se deve destacar. Uma imagem colorida sobre um fundo uniforme começa desta forma. {{ui:sketch.tracePickAreas}} traça mais contornos: clica numa área da imagem, uma janela por exemplo, e a mancha de cor semelhante à volta desse ponto é contornada ({{ui:sketch.traceAreaTolerance}} define o grau de semelhança). Os furos e as áreas clicadas aparecem listados em {{ui:sketch.traceList}}; passar o cursor sobre um mostra-o na pré-visualização, ✕ remove-o e, com {{ui:sketch.traceCut}} desligado, é desenhado como linha de construção em vez de um furo. Uma área que atinja a margem da imagem faz parte do fundo e não é incluída. O que nenhum limiar e nenhuma cor conseguem distinguir — uma sombra tão escura como as rodas acima dela — é removido com {{ui:sketch.traceTrim}}: clica nos cantos à volta dela (um clique no primeiro canto, um duplo clique ou [[Enter]] fecha-o) e o contorno segue ao longo do corte; aparece listado como “Corte 1”.

A árvore ao lado de uma casa, uma figura diante de um fundo carregado — onde nenhuma cor distingue a forma do resto, o **{{ui:sketch.traceLasso}}** apanha-a: clica aproximadamente ao longo da sua extremidade e, entre dois cliques, a linha segue a extremidade por si só, mesmo nas curvas; enquanto moves o cursor, a pré-visualização já mostra por onde vai passar. Um clique no primeiro ponto, um duplo clique ou [[Enter]] fecha-o; [[Esc]] descarta-o. Aparece listado como “Laço 1”, com a opção {{ui:sketch.traceRegionAdd}} (a área junta-se à forma) ou {{ui:sketch.traceTrim}} (é removida); cada corte tem a mesma opção. Em {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** cria a forma apenas a partir do que apanhares desta maneira — e nada mais da imagem.

![Uma casa desenhada e traçada como objeto, com o limiar reduzido para a sua parede clara: o laço magnético cortou a árvore e os oito vidros das janelas foram selecionados como furos.](shot:trace-house)

![A casa como corpo: sem a árvore e com as janelas vazadas.](shot:trace-house-body)

## Teclas no modo de esboço

| Tecla | Efeito |
| --- | --- |
| [[Esc]] | pousa a ferramenta de notas; caso contrário, termina a linha em curso, pousa a ferramenta atual (regressa a {{ui:sketch.select}}) e depois limpa a seleção |
| [[Delete]], [[Backspace]] | elimina o elemento selecionado |
| [[Ctrl]]+[[C]] | copia a seleção |
| [[Ctrl]]+[[X]] | corta a seleção |
| [[Ctrl]]+[[V]] | cola |
| [[Ctrl]]+[[D]] | duplica a seleção |
| [[Ctrl]]+[[Z]] | desfaz |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | refaz |
| [[Ctrl]]+[[A]] | seleciona todos os pontos e linhas |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | ao desenhar: encaixa a linha em passos de 15°; ao arrastar: mantém o movimento num só eixo |
| [[X]], [[Y]] | ao desenhar ou arrastar: manter a linha ou o movimento nesse eixo; a mesma tecla outra vez liberta |
| roda do rato | ao desenhar: zoom, com [[Z]] premida um pouco mais comprido ou mais curto; ao arrastar: um pouco mais comprido ou mais curto, com [[Z]] premida zoom |
| [[Alt]] | ao colocar ou arrastar um ponto: apenas na grelha, sem encaixe nos cantos e pontos médios; com {{ui:sketch.select}}: clicar num ponto alterna entre canto e ponto suave, arrastar um controlo separa os controlos, arrastar uma linha curva-a, arrastar uma seleção de várias partes ou uma imagem arrasta uma cópia |
| dígito, [[<]], [[Tab]], [[Enter]] | ao desenhar: escreve e define o comprimento e o ângulo da linha seguinte |
| [[1]] a [[5]] | quando não está a desenhar: escolhe {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} ou {{ui:sketch.freehand}}; com {{ui:sketch.select}} e uma seleção, [[1]]–[[3]] tornam reto/canto, curva ou suave |
| [[6]], [[7]], [[8]] | quando não está a desenhar: ativa ou desativa {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; [[8]] separa os controlos dos pontos suaves selecionados |
| [[R]] | roda o esboço fechado em 45° |
| [[Ctrl]]+[[L]] | bloqueia ou desbloqueia o contorno selecionado ou a imagem de modelo |
| [[N]] | coloca uma nota: o próximo clique coloca-a no esboço |
| [[Shift]]+[[N]] | mostra ou oculta as notas |

> **Dica:** Desenha o menor número de pontos necessário. Um contorno com poucos pontos bem posicionados dá um corpo mais suave do que um emaranhado de muitos pontos.
