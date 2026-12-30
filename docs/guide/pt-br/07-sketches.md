---
title: "Esboços: do contorno ao corpo"
summary: Desenhe um contorno plano, arredonde ou chanfre seus cantos e puxe-o ou gire-o para formar um corpo.
---

Nem tudo pode ser montado a partir de formas básicas. Para peças com um contorno próprio, como um suporte, o perfil de um dente de engrenagem ou um vaso, você primeiro desenha o **contorno** e depois cria um corpo a partir dele. É para isso que serve o modo de esboço.

## Iniciando um esboço

No topo, mude de {{ui:editor.modeGeometry}} para {{ui:editor.modeSketch}}. No grupo {{ui:sketch.group.create}} da barra de opções, três botões ficam lado a lado para escolher no que o contorno deve se transformar:

- **{{ui:sketch.extrude}}:** o contorno é puxado para cima, como um cortador de biscoito.
- **{{ui:sketch.revolve}}:** o contorno é girado em torno de um eixo, como em um torno. Assim surgem vasos, copos, cones e tudo o que é redondo.
- **{{ui:sketch.sweep}}:** o contorno é puxado ao longo de um caminho: um canal para cabos que faz curva, um conduíte, um anel em volta de uma forma. Veja "Varrendo ao longo de um caminho" abaixo.

O editor mostra então uma folha com uma grade. Essa é a sua superfície de desenho.

O esboço fica sobre o plano de trabalho. Para desenhar numa face de um corpo — por exemplo, para um contorno que deve começar mais acima —, primeiro coloque o plano de trabalho nessa face com [[W]] (veja [Vista e plano de trabalho](chapter:view-and-workplane)) e depois inicie o esboço.

## Desenhando

A barra de opções no modo de esboço é dividida em áreas. Abaixo, cada ferramenta tem seu próprio cartão: o que você faz, um passo por linha, e depois de uma seta o que acontece em seguida. A tecla à direita de um cartão escolhe a ferramenta.

### Ferramentas de desenho

::: icon=line {{ui:sketch.line}} | [[1]]
= Desenha linhas retas de ponto a ponto.
Clique nos pontos um após o outro.
Segure [[Shift]] para travar a nova linha em passos de 15°, incluindo horizontal e vertical.
Um toque em [[X]] ou [[Y]] mantém, em vez disso, a linha exatamente horizontal ou vertical até você clicar; uma linha tracejada e um aviso no topo mostram isso, e a mesma tecla de novo solta.
A roda do mouse dá zoom enquanto você desenha. Segure [[Z]] enquanto gira para deixar a linha um pouco mais longa ou mais curta em vez disso: 0,01 mm por clique, 0,1 mm junto com [[Shift]].
=> O comprimento e o ângulo da nova linha aparecem junto ao ponteiro.
Para digitar o comprimento que ela deve ter, veja [Linhas por números](#lines-by-numbers).
> Um ponto em que você clica cai na grade de encaixe definida em {{ui:inspector.snapGrid}}, a não ser que se encaixe em um canto ou em um ponto médio próximo. Com [[Shift]] pressionada, o passo de 15° vem primeiro: o comprimento continua seguindo os passos da grade, mas a extremidade pode ficar entre as linhas da grade.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Desenha um arco circular passando por três pontos.
Clique nas duas pontas do arco.
Clique em um terceiro ponto por onde o arco passa.
=> Até esse terceiro clique, uma prévia segue o ponteiro; depois, a mensagem informa o raio.
=> Uma ponta clicada sobre um ponto existente se une a ele, de modo que um arco pode fechar um contorno.
[[Esc]] descarta os pontos clicados até agora; um segundo [[Esc]] volta para {{ui:sketch.select}}.
> Depois de desenhado, o arco é geometria comum feita de pontos e curvas: mova, corte ou apague como qualquer outra linha.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Desenha curvas Bézier com alças que você arrasta em cada ponto.
Clique em um ponto e arraste na direção em que a linha deve continuar, como na ferramenta caneta do Illustrator ou do Inkscape.
=> Quanto mais longe você arrasta, mais ela se curva.
=> O trecho até o novo ponto vai se curvando enquanto você arrasta, para você ver o resultado na hora.
=> Depois que você solta, a linha tracejada até o ponteiro também se curva: ela mostra o próximo trecho como um clique o desenharia.
> Vem do Tinkercad e quer apenas clicar nos pontos? Use a {{ui:sketch.smooth}}.
> O primeiro trecho só se curva no início se você arrastar também no primeiro ponto. Se você apenas clicar, a linha sai reta desse ponto; para curvá-la depois, selecione o ponto com {{ui:sketch.select}} e arraste a alça dele.
> Um ponto em que você só clica não puxa nada: entre dois pontos apenas clicados a linha fica reta, como no Tinkercad. As alças dele continuam visíveis, então você pode curvá-la depois.
> Com {{ui:sketch.bezierSplit}} ([[8]]) ativado no grupo de desenho, novos pontos Bézier arrastados já nascem com alças separadas: ao arrastar ambas ainda saem simétricas, depois cada lado é ajustado por conta própria, e o layerling lembra essa opção.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Traça uma curva suave e fluida pelos pontos em que você clica.
Clique nos pontos um após o outro.
=> Ela traça um caminho fluido passando pelos pontos que você clica.
> Nas duas pontas de uma linha aberta, a curva vai em linha reta na direção do ponto seguinte, por isso o primeiro e o último trecho se curvam menos do que os outros. Para curvar mais um deles, selecione o ponto final com {{ui:sketch.select}} e arraste a alça dele. Em um contorno fechado, todos os pontos se curvam igualmente.
:::

::: Fechando ou encerrando uma linha
Para fechar o contorno, clique novamente no primeiro ponto ao final.
Para encerrar a sequência de linhas sem fechar o contorno, clique com o botão direito sem mover o ponteiro, ou dê um clique duplo no último ponto.
[[Esc]] também encerra a sequência, e a ferramenta continua ativa para a próxima linha; um segundo [[Esc]] volta para {{ui:sketch.select}}.
Se você trocar para {{ui:sketch.line}}, {{ui:sketch.bezier}} ou {{ui:sketch.smooth}} no meio de uma sequência, a linha continua a partir do último ponto.
=> Só um contorno **fechado** gera um corpo.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Desenha traços à mão livre que viram pontos e curvas editáveis.
Desenhe com a caneta, com o dedo ou com o mouse, como no papel.
=> Ao soltar, a linha vira pontos comuns: um canto onde ela dobrou bruscamente e pontos suaves no meio, apenas na quantidade que a forma precisa, para que cada um possa ser arrastado depois.
Aproxime o zoom para detalhes finos: quanto mais perto você olha, mais fielmente a linha acompanha a sua mão.
=> Uma linha que termina onde começou se fecha num contorno que pode virar um corpo; uma linha aberta continua sendo uma linha, para {{ui:sketch.stroke}} ou como caminho para varredura.
Comece sobre linhas ou sobre uma imagem de modelo para contornar uma figura à mão.
Comece ou termine um traço numa ponta aberta para continuar aquela linha; assim, uma forma pode ser desenhada em vários traços.
> O traço não segue a grade de encaixe, para acompanhar a sua mão. Um ponto arrastado depois se encaixa nela, a menos que {{ui:inspector.snapGrid}} esteja desativada.
:::

> Enquanto nenhuma linha está sendo desenhada, [[1]] a [[5]] escolhem uma ferramenta de desenho e [[6]] a [[8]] ligam e desligam {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; enquanto uma linha está sendo desenhada, os dígitos definem o comprimento dela (veja abaixo). Com {{ui:sketch.select}} e linhas ou pontos selecionados, [[1]] a [[3]] alteram a seleção: [[1]] deixa as linhas retas e os pontos como cantos, [[2]] transforma as linhas em curvas e [[3]] deixa os pontos suaves. [[8]] separa as alças dos pontos suaves selecionados. Sem nada selecionado, elas escolhem a ferramenta como antes.

> Enquanto uma linha, curva ou arco está em andamento, as setas movem o próximo ponto um passo da grade ([[Shift]] para um passo maior, [[Alt]] para um passo fino), mostrando a prévia, o comprimento e o ângulo como de costume; [[Enter]] coloca o ponto ali, e mover o mouse novamente devolve o controle ao ponteiro.

### Formas

::: {{ui:sketch.addShape}}
= Insere um contorno pronto, como retângulo, círculo, polígono ou estrela.
Escolha um contorno pronto: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (um disco com furos), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, um {{ui:sketch.polygon}} ou uma {{ui:sketch.star}}.
Clique nele para carregá-lo com o ponteiro e clique onde você quiser colocá-lo (com {{ui:workspace.cruise}} desativado, ele cai na origem do esboço; [[Esc]] cancela), ou arraste-o do menu para onde você quiser. A nova forma fica selecionada imediatamente.
Na parte inferior do menu, {{ui:sketch.polygonSides}} define o número de lados do polígono e de pontas da estrela, e {{ui:sketch.starInner}} define quão fundo entram os vales da estrela em direção ao centro (10 a 90 por cento do raio externo).
=> Ambos valem para a próxima forma que você adicionar.
=> Como toda forma de esboço, depois eles são pontos de canto comuns, então você pode movê-los, arredondá-los ou chanfrá-los um por um.
> O retângulo começa com a largura e a profundidade definidas para a caixa em {{ui:workspace.shapeDefaults}} nas configurações; o círculo e a elipse, com a largura do cilindro lá; sem um padrão seu, e nas demais formas, eles começam com 20 mm de largura.
:::

::: {{ui:sketch.importSvg}}
= Importa um arquivo SVG como linhas e curvas no esboço em tamanho real.
Traga um arquivo SVG direto para o esboço como linhas e curvas de Bézier pelo grupo {{ui:sketch.group.draw}} — funcionam tanto contornos fechados quanto traços abertos, no tamanho definido no arquivo. Se o arquivo informa o tamanho da página em milímetros, centímetros, polegadas ou pontos (`width="14.9906mm"`), como fazem as exportações do CorelDRAW, Illustrator ou Inkscape, é esse o tamanho que você recebe, por mais fina que seja a grade de coordenadas do próprio arquivo; um arquivo sem esse tamanho é lido com uma unidade como um milímetro.
Escolha {{ui:sketch.importSvgConstruction}} para importar todas as linhas como linhas de construção em uma única etapa, prontas para usar como caminho de varredura.
=> As linhas importadas continuam selecionadas para você mover, redimensionar ou posicionar na hora, e [[Ctrl]]+[[Z]] desfaz toda a importação em um só passo.
:::

::: Contornos sobrepostos
Empurre dois contornos fechados um sobre o outro.
=> Eles continuam sendo dois corpos, que se fundem no Editor 3D; a sobreposição não vira um furo.
=> Mover não une as linhas onde elas se cruzam, então você pode puxar as formas para separá-las de novo.
Se, em vez disso, você desenhar uma linha atravessando outras, o layerling coloca um ponto em cada cruzamento.
> Um furo só surge quando um contorno fica inteiramente dentro de outro.
:::

### Selecionar e alterar

::: icon=select {{ui:sketch.select}}
= Seleciona, move, redimensiona e gira pontos, linhas e contornos.
Clique em um ponto ou linha e arraste para movê-lo.
Clique dentro de um contorno fechado para selecionar o contorno inteiro; dentro de um furo, seleciona o furo.
=> Você pode arrastá-lo ou redimensioná-lo na hora.
Segure [[Shift]] e clique para adicionar um ponto, uma linha ou um contorno fechado à seleção ou removê-lo de novo, assim você pode mover vários juntos.
Arraste uma caixa sobre um espaço vazio para selecionar tudo o que estiver dentro dela; segure [[Shift]] enquanto arrasta para adicionar à seleção.
Arraste uma linha para movê-la pelas duas pontas, ou toda a seleção se ela fizer parte de uma.
As setas do teclado movem a seleção em um passo da grade; com [[Shift]], em um passo maior.
Segure [[Shift]] enquanto arrasta para manter o movimento em um eixo.
Toque em [[X]] ou [[Y]] enquanto arrasta para manter o movimento nesse eixo até soltar; a mesma tecla de novo libera.
Gire a roda do mouse enquanto arrasta para levar o item um passo adiante na direção do arraste; o que a roda acrescenta fica até você soltar.
:::

::: A moldura em volta da seleção
Arraste uma alça de canto para mudar largura e altura juntas; segure [[Shift]] para manter as proporções e [[Alt]] para redimensionar em torno do centro (combinável com [[Shift]]).
Arraste uma alça lateral para mudar apenas uma direção (com [[Alt]], simetricamente em torno do centro).
Clique na etiqueta de largura ou altura para digitar um novo tamanho, inclusive como soma ("60+12,5") ou em porcentagem ("150%").
Arraste as setas curvas além dos cantos para girar toda a seleção em torno do centro dela.
=> O número sobre o ponteiro mostra o ângulo; com [[Shift]] pressionada, gira em passos de 15°.
=> Enquanto você gira, aparece um anel: com o ponteiro dentro dele, o giro se ajusta a passos de 22,5°; fora dele, avança em graus inteiros, seja qual for a grade.
[[R]] gira um contorno fechado inteiro em 45° a cada toque.
Gire a roda do mouse enquanto segura uma alça para deixar a seleção um passo maior ou menor, ou girá-la um passo a mais. Ao girar a seleção, cada clique da roda vale 0,1°, ou 0,01° com [[Ctrl]], então frações de grau também são possíveis.
:::

::: A barra acima do esboço
{{ui:sketch.keepProportions}} mantém as proporções sem [[Shift]]: os cantos e os lados passam a esticar igualmente nos dois sentidos, e digitar uma largura ou altura muda a outra também.
=> O layerling lembra a escolha.
Os campos X e Y mostram onde fica o centro da seleção, na unidade da área de trabalho, a partir da origem do esboço. Digite um valor para movê-la para lá — por exemplo, para um furo a exatos 12 mm do centro. Y conta para cima, como no Editor 3D.
Com dois ou mais contornos selecionados, a barra os alinha: à esquerda, ao centro ou à direita, e em cima, ao centro ou embaixo, pela moldura em volta de todos eles.
=> Cada contorno se move inteiro e mantém sua forma; centralizados nos dois sentidos, dois círculos viram um anel.
:::

::: Bloqueando um contorno | [[Ctrl]]+[[L]]
Clique em {{ui:sketch.lockOutline}} na barra para bloquear o contorno selecionado, como um corpo bloqueado no Editor 3D.
=> Ele não pode mais ser movido, redimensionado, girado nem alterado. Suas linhas ficam mais claras, seus pontos cinzas, e as alças da moldura ficam cinzas e não respondem mais.
=> Linhas ainda podem começar nos cantos dele.
=> Quando contornos são alinhados, um contorno bloqueado fica onde está e os outros se alinham por ele.
Para liberá-lo, clique no cadeado no canto dele enquanto estiver selecionado, ou clique em {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Adiciona pontos a uma linha ou remove pontos mantendo o contorno fechado.
Clique em um trecho para adicionar um ponto.
=> A ferramenta continua selecionada, então você pode adicionar vários pontos em sequência.
Com {{ui:sketch.select}}, um clique duplo em uma linha também adiciona um ponto ali.
Clique em um ponto para removê-lo.
=> O layerling liga os dois vizinhos dele, para que o contorno continue fechado.
=> Em um cruzamento, como onde uma linha corta um círculo, os lados que seguem em linha reta são ligados: arco com arco, linha com linha, e o círculo continua redondo.
:::

::: icon=erase {{ui:sketch.erase}}
= Remove pontos, linhas ou trechos de arco clicados ou arrastados.
Clique em um ponto ou linha para removê-lo.
Arraste uma janela sobre vários para remover tudo o que estiver dentro dela.
Com algo selecionado, o botão apaga a seleção.
Para remover apenas um pedaço de um círculo — para fazer um canto arredondado, por exemplo —, clique exatamente nesse trecho de arco entre dois pontos.
=> O restante continua lá.
:::

::: Fechando uma abertura
Arraste uma ponta aberta até a outra, por exemplo depois de apagar um lado de um hexágono.
=> Ela se encaixa ali e as duas viram um único ponto, fechando o contorno novamente.
:::

::: icon=image {{ui:sketch.addImage}}
= Coloca uma imagem de modelo sob o esboço para contornar.
Coloque uma imagem de modelo sob o esboço para contorná-la, veja [Uma imagem como modelo](#a-picture-as-template).
:::

### Área de transferência e histórico

::: Copiar, colar, duplicar, excluir
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} e {{ui:editor.tool.delete}} funcionam nos pontos, linhas e imagens selecionados, como no Editor 3D; [[Ctrl]]+[[X]] recorta.
=> A geometria colada e duplicada cai ao lado da original com uma folga de pelo menos 10 mm, em passos inteiros da grade de encaixe, em um ponto livre onde não toca nenhuma linha existente, para nunca ser ligada ao que já está lá.
=> Ela continua selecionada, para você poder arrastá-la direto para o lugar.
=> Para colocar uma cópia onde quiser, selecione várias partes (ou uma imagem de modelo), segure [[Alt]] ([[Option]] no Mac) e arraste uma de suas linhas, a área dentro da moldura ou a imagem. Uma única linha selecionada, em vez disso, é curvada por esse arraste.
=> Se depois você pressionar [[Ctrl]]+[[D]], a próxima cópia avança o mesmo tanto na mesma direção, como no editor 3D: um arraste e alguns toques formam uma fileira inteira. O mesmo vale para uma cópia que você moveu depois de duplicar. Essas cópias também podem tocar ou cruzar outras linhas. Assim que você seleciona outra coisa, ou gira ou redimensiona a cópia, a próxima volta a ir para um ponto livre.
{{ui:sketch.undo}} e {{ui:sketch.redo}} voltam um passo e avançam de novo.
:::

### Anotações

::: {{ui:editor.tool.note}} | [[N]]
Clique em {{ui:editor.tool.note}} em {{ui:sketch.viewControls}} e depois clique onde a anotação deve ficar: em qualquer lugar, inclusive sobre uma linha.
Arraste o alfinete para movê-lo; um clique no alfinete recolhe o cartão.
=> As anotações de um esboço pertencem ao corpo dele: na vista 3D elas ficam em cima de um corpo extrudado ou varrido e sobre o perfil desenhado de um corpo revolucionado, e se movem junto com ele.
=> Ao abrir o esboço novamente, aparecem todas as anotações do corpo, inclusive as colocadas em 3D.
{{ui:sketch.undo}} desfaz uma anotação como uma linha, e {{ui:sketch.cancel}} descarta o que mudou nas anotações.
> Mais no capítulo [Medição e anotações](chapter:measuring-and-notes).
:::

### Vista e dimensões

::: Movendo a vista
Mova a vista com o botão do meio do mouse, ou com [[Shift]] ou [[Ctrl]] mais o botão direito do mouse, como no Editor 3D. Arrastar com o botão esquerdo segurando [[Ctrl]] também move a vista.
Sem botão do meio — no touchpad de um notebook, por exemplo —, {{ui:camera.showScrollbars}} na {{ui:camera.controls}} dá ao esboço as mesmas duas barras de rolagem do Editor 3D: uma na borda inferior e outra na borda direita.
Com nada selecionado, [[Ctrl]] mais as setas do teclado também deslizam a vista: um décimo da vista por toque, metade com [[Shift]] junto; o esboço se move para onde as setas apontam.
[[Home]] mostra de novo o plano de trabalho inteiro, [[F]] aproxima para a seleção (com nada selecionado, faz o mesmo que [[Home]]), e [[+]] e [[−]] aproximam e afastam, como no Editor 3D.
Com nada selecionado, dê um clique duplo em um ponto vazio para levá-lo para o meio da vista.
> {{ui:workspace.doubleClickCentersView}} nas configurações desativa o clique duplo.
:::

= {{ui:sketch.showMeasurements}} oculta e mostra os comprimentos das linhas, ângulos e coordenadas dos pontos no esboço.

::: Dimensões
Clique em uma linha ou em um ponto.
=> O esboço mostra o comprimento da linha ou, para um ponto, os comprimentos das linhas que se encontram ali.
O botão {{ui:sketch.showMeasurements}} na barra de visualização à esquerda oculta e exibe essas medidas quando atrapalham, por exemplo ao modelar curvas. Com o ponteiro parado sobre um ponto, uma pequena etiqueta ao lado mostra o X e o Y do ponto, na unidade da área de trabalho, a partir da origem do esboço, e acompanha o ponto enquanto ele é arrastado; o botão também oculta essa etiqueta.
A {{ui:camera.tapeTools}} na barra de visualização à esquerda mede a distância entre dois pontos; ela continua funcionando com as medidas ocultas.
:::

![Um contorno em L. No ponto de canto selecionado, no alto à esquerda, aparecem os comprimentos das duas linhas em milímetros e o ângulo entre elas em graus.](shot:sketch-outline)

::: Digitando um comprimento
Clique na etiqueta de medida de uma linha reta e digite o comprimento.
[[Enter]] aplica e [[Esc]] cancela.
=> A linha mantém a direção, o ponto inicial fica onde está e as linhas na outra ponta acompanham. Com uma ponta selecionada, é ela que se move.
[[Alt]]+[[Enter]], em vez disso, faz a linha crescer para os dois lados em torno do meio dela.
=> Nas curvas, a etiqueta mostra apenas o comprimento.
:::

## Linhas por números

Depois de definir o primeiro ponto com {{ui:sketch.line}} ou {{ui:sketch.smooth}}, basta digitar um número: dois campos se abrem ao lado da linha, {{ui:sketch.typedLength}} na unidade da área de trabalho e {{ui:sketch.typedAngle}} em graus. [[<]] ou [[Tab]] passa para o ângulo, então "50<30" cria uma linha de 50 mm de comprimento a 30°, como no AutoCAD. [[Enter]] marca o ponto, e você já pode digitar a próxima linha; [[Esc]] fecha os campos sem encerrar a sequência de linhas.

O ângulo conta no sentido anti-horário a partir da direita: 0° para a direita, 90° para cima, 180° para a esquerda, 270° para baixo. Deixe-o vazio e a linha segue o ponteiro, assim você informa só o comprimento e mostra a direção com o mouse. Somas como "40+12,5" funcionam nos dois campos. Se o ponto fosse cair longe demais da mesa, o campo avisa e aguarda outro valor.

## Curvando um lado reto

Selecione uma linha reta e clique em {{ui:sketch.curveLine}} na barra que aparece: o lado se curva para fora como no Tinkercad e mostra as duas alças. Arraste-as para moldar a curva; quanto mais afastada uma alça estiver, mais forte é a curvatura. Sob o ponteiro, uma alça fica laranja, e também captura um clique logo ao lado dela, para que uma imagem de modelo por baixo não se mova por engano. {{ui:sketch.straightenLine}} deixa o lado reto de novo. Um ponto selecionado pode ser arredondado com {{ui:sketch.smooth}}: ele ganha alças próprias e as linhas ao lado dele viram curvas. Com três ou mais pontos selecionados, {{ui:sketch.curveThroughPoints}} na barra traça uma curva fluida do primeiro ao último deles, passando por todos os pontos intermediários, do mesmo jeito que a ferramenta {{ui:sketch.smooth}} desenha; as linhas além das duas pontas ficam como estão. Outros programas chamam isso de "Fit curve" ou "Fit point spline". Os dois são diferentes: {{ui:sketch.curveLine}} curva cada lado selecionado por si só e mantém os cantos entre eles, para fazer um arco em um lado; {{ui:sketch.curveThroughPoints}} passa uma única curva pelos pontos sem deixar cantos, para suavizar uma borda contornada com serrilhado. Clique em uma alça e ela se acende: as setas do teclado a movem então em um passo da grade — com [[Shift]], em um passo maior — para você ajustar a curva com precisão. {{ui:sketch.flipCurve}} passa a curvatura de um lado curvo para o outro lado da linha entre suas extremidades, para quando ele abaula para o lado errado. {{ui:sketch.splitHandles}} na barra separa as alças de um ponto curvo selecionado ou de vários pontos e linhas selecionados de uma vez em um único passo de desfazer sem mudar a forma; cantos vivos sem alças e pontos bloqueados permanecem intactos.

Um ponto mostra seu tipo pela forma: um **círculo** é um ponto suave, um **quadrado** é um ponto cujas alças se movem separadamente (alças divididas) e um **losango** é um canto sem alças.

Com {{ui:sketch.select}}, [[Alt]] e um clique em um ponto transformam um canto em ponto suave, e um ponto suave ou separado de volta em canto. Segure [[Alt]] ao pegar uma alça: as duas alças se separam e só esse lado se move. [[8]] separa as alças dos pontos suaves selecionados.

Com {{ui:sketch.select}}, segure [[Alt]] e arraste em qualquer ponto de uma linha para curvar diretamente um lado reto ou remodelar uma curva com prévia ao vivo; as extremidades ficam no lugar e as alças se ajustam automaticamente (pontos suaves mantêm as alças opostas alinhadas). Soltar grava em um único passo de desfazer, [[Esc]] cancela e o arraste normal continua movendo a linha.

Os valores também podem ser digitados. Um ponto selecionado mostra {{ui:sketch.selectionX}} e {{ui:sketch.selectionY}} na barra: onde ele está, na unidade da área de trabalho, a partir da origem do esboço, com Y contando para cima. Clique em uma alça e a barra mostra {{ui:sketch.handleX}} e {{ui:sketch.handleY}}: onde a alça está em relação ao próprio ponto. Em um ponto suave, a alça oposta gira junto. Dê à alça correspondente do outro lado o mesmo Y e o X com o sinal oposto, e a curva sai exatamente espelhada; {{ui:sketch.mirror}} espelha uma metade inteira de uma vez.

Para alinhar duas linhas retas, selecione a que deve girar e clique em {{ui:sketch.makeParallel}} ou {{ui:sketch.makePerpendicular}} na barra; depois clique na outra linha. A linha selecionada gira em torno de uma de suas pontas até ficar paralela ou em ângulo reto com a outra, qualquer que seja o ângulo, e mantém o próprio comprimento; a outra linha fica onde está. Em um lado reto de um contorno fechado, toda a forma gira em torno dessa ponta, mantendo seu formato intacto, a não ser que a outra linha seja um lado da mesma forma: aí só o lado selecionado gira. Onde as duas linhas se encontram em um canto, ela gira em torno desse canto. É um passo único: nada fica vinculado, então qualquer uma das linhas pode ser movida depois.

![O lado de baixo do contorno em L curvado em um arco, com as duas alças nas pontas.](shot:sketch-curve)

## Lendo e digitando ângulos

Clique em um ponto de canto onde **duas linhas retas** se encontram: ao lado dos comprimentos, o layerling mostra o **ângulo** entre elas em graus, com um pequeno arco. Em um contorno fechado, é o ângulo interno da forma, então uma reentrância marca acima de 180°. Clique no valor e digite um novo ângulo. Uma das duas linhas gira então em torno do canto mantendo o comprimento, e a outra fica onde está. A linha que gira aparece tracejada; [[Tab]] troca para a outra, [[Enter]] aplica e [[Esc]] cancela. O que estiver preso na ponta distante da linha girada acompanha o movimento.

Um ponto bloqueado fica onde está, e um valor digitado trabalha ao redor dele: um comprimento move a ponta livre da linha, e um ângulo gira a linha cuja ponta distante está livre. Um único ponto também pode ser bloqueado: selecione-o e pressione [[Ctrl]]+[[L]]. Assim você deixa um contorno exato canto após canto: bloqueie um canto, digite o comprimento e o ângulo da próxima linha, bloqueie a ponta dela e continue.

Mover um ponto altera três ângulos: no próprio ponto e nos dois cantos vizinhos, nas pontas distantes das linhas dele. Por isso o layerling mostra esses dois também, e cada um pode ser clicado e digitado. Assim você define, por exemplo, o canto inferior esquerdo em 75,5° enquanto o ponto superior esquerdo, que se move para isso, está selecionado. Aqui você também pode fazer contas, por exemplo "90-14,5".

Um canto não mostra ângulo onde encontra uma curva, nem onde mais de duas linhas se juntam. O botão {{ui:sketch.showMeasurements}} na barra de visualização à esquerda oculta o ângulo junto com os comprimentos.

## Arredondando ou chanfrando cantos

= {{ui:sketch.chamferCorner}}: corta um canto do contorno em ângulo.
= {{ui:sketch.filletCorner}}: arredonda um canto do contorno com o raio definido.

Clique em um ponto de canto e escolha {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}}. Aparece um pequeno campo para o {{ui:sketch.filletRadius}} ou a {{ui:sketch.chamferDistance}}. Digite a medida e confirme com o sinal de visto. Isso funciona em cantos entre dois trechos retos. O campo começa com a última medida usada, separada para arredondamento e chanfro, então o próximo canto recebe o mesmo com um clique e [[Enter]].

Vários cantos de uma vez também funcionam: selecione-os com [[Shift]] e um clique em cada, ou puxe uma moldura em volta deles, e escolha {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}} na barra que aparece. Todos recebem o mesmo raio ou distância. Onde dois cantos selecionados compartilham um lado, cada um usa no máximo 45 % dele, para que um retângulo arredondado em toda a volta saia igual em todos os cantos. Pontos que não são um canto entre duas linhas retas ficam de fora, e a mensagem informa quantos. Uma moldura em volta de uma forma inteira, ou um clique dentro dela, seleciona os cantos e as linhas juntos, e a barra passa a oferecer {{ui:sketch.curveLine}} e {{ui:sketch.straightenLine}} para todas as linhas selecionadas ao lado das ferramentas de canto.

![O canto no alto à esquerda está arredondado com raio de 12 mm.](shot:sketch-fillet)

## Espelhando

= Espelha uma cópia dos pontos e linhas selecionados em um eixo vertical ou horizontal, ou em uma linha reta.

Selecione pontos e linhas (clique, [[Shift]] e clique, ou puxe uma moldura em volta deles) e clique em {{ui:sketch.mirror}} na barra. Depois escolha o eixo: {{ui:sketch.mirrorLeftRight}} espelha pelo eixo vertical que passa pelo meio da mesa, {{ui:sketch.mirrorTopBottom}} pelo horizontal e {{ui:sketch.mirrorAcrossLine}} por uma linha reta do esboço em que você clica em seguida. A cópia é adicionada do outro lado e o original fica; nada fica vinculado, então você pode alterar cada um por conta própria. Pontos que ficam sobre o eixo são compartilhados, de modo que meio contorno cujas pontas estejam sobre o eixo vira um único contorno fechado: desenhe metade de um suporte, selecione-a, espelhe-a e crie o corpo. Uma linha de construção é um ótimo eixo. [[Esc]] cancela.

## Linhas de construção

Uma linha de construção ajuda a posicionar pontos sem fazer parte do corpo. Ela é desenhada tracejada e nunca conta como contorno: você pode puxá-la para além da forma o quanto quiser que o corpo não cresce.

- Ative {{ui:sketch.construction}} ([[6]]) no grupo {{ui:sketch.group.draw}}. Novas linhas — inclusive as digitadas por medida — passam a ser linhas de construção. O botão volta para as linhas normais.
- Uma linha que você já desenhou vira linha de construção quando você clica nela e escolhe {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} a transforma em linha normal de novo. Isso também funciona com várias linhas selecionadas ou uma forma inteira selecionada (arraste um quadro ou aperte [[Ctrl]]+[[A]]): um clique converte todas as linhas selecionadas em uma única etapa. Desenhar uma linha normal de uma ponta à outra de uma linha de construção a transforma em linha normal.
- Novos pontos se encaixam onde uma linha de construção cruza outra linha — um anel azul mostra o ponto — e nas pontas da linha de construção. É assim que você coloca um canto num ponto médio, a uma distância fixa de uma borda ou em um cruzamento, sem fazer contas.
- Novos pontos também se encaixam no meio de cada linha reta do esboço, no centro de cada círculo e canto arredondado e nos meios dos lados de uma caixa mostrada por baixo. Um ponto enquanto está sendo arrastado ignora o meio das próprias linhas.
- Uma seleção que você arrasta se encaixa pelo centro e pelos seus próprios pontos: eles caem sobre as pontas, os cantos e os meios das outras linhas, sobre os centros de círculos e outros contornos fechados, onde linhas de construção se cruzam e sobre os cantos de um corpo por baixo; um anel azul mostra onde. Uma forma colocada ou arrastada a partir de {{ui:sketch.addShape}} também cai com o centro nesses pontos. Segure [[Alt]] para seguir apenas a grade.
- {{ui:sketch.fromMiddle}} ([[7]]) no grupo {{ui:sketch.group.draw}} desenha uma linha a partir do meio: clique primeiro no meio e depois na ponta, e a linha se estende pelo mesmo comprimento para o outro lado. O meio vira um ponto próprio. Clique no botão de novo para voltar a desenhar linhas normais.
- Uma linha de construção não divide o contorno onde o atravessa. Na revolução, ela também pode ficar à direita do eixo.

## Criando um corpo a partir dele

Em uma extrusão, você já pode definir {{ui:sketch.extrudeHeight}} antes na barra superior (10 mm por padrão; ao editar um corpo existente, aparece a altura atual dele). Clique em {{ui:sketch.finishSketch}}. O contorno fica como um corpo sobre o plano de trabalho. Nas configurações dele você muda a altura, a cor e todo o resto, como em qualquer outra forma. Quando você o redimensiona, o layerling o reconstrói a partir do esboço um instante depois, e o esboço cresce junto. Assim ele continua sendo um corpo exato que aceita chanfros e arredondamentos, e na próxima vez que você o editar o esboço terá o tamanho que o corpo tem.
Um esboço vazio é simplesmente fechado por {{ui:sketch.finishSketch}}, assim como por {{ui:sketch.cancel}}. Se você abriu o esboço de um corpo e apagou tudo dentro dele, {{ui:sketch.finishSketch}} remove o corpo; Desfazer o traz de volta. Se o contorno não estiver fechado, a mensagem avisa e as pontas abertas ficam circuladas em vermelho até você alterar o esboço.

Vários contornos em um mesmo esboço viram um único corpo; {{ui:editor.tool.ungroup}} ou {{ui:inspector.separateParts}} transforma cada contorno em um corpo próprio. É melhor fazer isso antes de arredondar arestas, para que cada peça mantenha seu próprio esboço.

Cada contorno fechado precisa estar bem definido. Onde três ou mais linhas se encontram deixando isso em aberto — por exemplo, dois cantos de um retângulo ligados por um segundo caminho —, {{ui:sketch.finishSketch}} não constrói nada: esses pontos ficam circulados em vermelho até você apagar as linhas que não precisa ali. Dois contornos que compartilham apenas um ponto funcionam sem problema. Linhas fora de qualquer contorno fechado, como uma ponta sobrando, não fazem parte do corpo, e a mensagem informa quantas eram. Um lado sem comprimento, deixado ao arrastar um ponto para cima do vizinho, é descartado.

= {{ui:sketch.showPartEdges}} alterna entre mostrar todas as arestas de outros corpos no plano do esboço, apenas contornos suaves ou ocultá-los.

Se o plano de trabalho estiver na lateral de um corpo, você desenha da forma como olha para aquela lateral: para cima no esboço também é para cima no corpo pronto. O contorno claro do corpo na vista do esboço mostra onde ele fica. Se o plano de trabalho cortar através de um corpo, a vista do esboço mostra o contorno desse corte, de modo que um corpo oco aparece como um anel e você pode alinhar o esboço às paredes dele. Um ponto que você coloca ou arrasta perto de um canto desses contornos se encaixa exatamente nele; um pequeno anel azul indica isso. Assim você traz arestas de outros corpos para o esboço, mesmo quando o plano de trabalho não está exatamente sobre elas. Para contornar um trabalho existente, ative {{ui:sketch.showPartEdges}} (o botão de camadas nos botões de vista à esquerda): todas as arestas dos corpos passam a ser desenhadas no plano do esboço, finas e claras, como se você olhasse através delas, em qualquer altura que estejam. Um plano em pé, colocado numa face frontal por exemplo, mostra a vista frontal dessa forma. A escolha fica guardada no navegador.
O botão com as camadas na barra de visualização tem três estados: as peças com todas as arestas, apenas os contornos claros delas, ou ocultas por completo, quando só atrapalham; peças ocultadas não servem de encaixe. Um ponto que você desenha ou arrasta perto da altura ou da lateral de outro ponto do esboço se alinha com ele, e uma linha azul tracejada mostra isso; [[Alt]] mantém o ponto só na grade. Um clique dentro da moldura de uma seleção, sem acertar nenhuma das linhas dela, desfaz a seleção, assim você não precisa afastar o zoom para achar um lugar vazio.

![O contorno virou um corpo. O canto está arredondado.](shot:sketch-result)

Com {{ui:inspector.editSketch}} você pode voltar ao esboço a qualquer momento para alterá-lo. Um clique duplo no corpo faz o mesmo, como no Tinkercad (um corpo bloqueado continua fechado); {{ui:workspace.doubleClickOpensSketch}} nas configurações desativa isso. Se você concluir o esboço sem mudar nada, o corpo fica como está. Caso contrário, ele é reconstruído, com novas arestas. Os arredondamentos e chanfros dele são reaplicados nas arestas que ficam onde os antigos ficavam, desde que o novo corpo tenha tantas arestas quanto o antigo: um ponto movido, um lado alongado. Com um canto a mais ou a menos eles ficam de fora, e a mensagem diz quantos; um vazado, um deslocamento ou faces excluídas sempre somem, e os arredondamentos e chanfros desse corpo somem junto. Desfazer traz tudo de volta. Um corpo que você girou ou moveu no Editor 3D abre onde está sobre a mesa, girado como você o vê lá e na grade da mesa; só um corpo inclinado ou espelhado abre na própria orientação.

Um esboço com vários contornos gera um único corpo, e contornos que se sobrepõem se fundem nele. Para ter cada contorno separado, selecione o corpo e clique em {{ui:inspector.separateParts}}: cada contorno externo vira um corpo próprio, com os furos que estão dentro dele, e mantém a altura, a cor e o lugar do corpo. Cada parte tem seu próprio esboço para editar, com as linhas de construção, para que você possa subir ou descer as partes uma a uma e uni-las ou cortá-las depois. Tratamentos de aresta impedem isso: nesse caso o corpo é separado como malha.

**Outro tipo de corpo a partir do mesmo esboço:** a etiqueta no topo do esboço diz no que ele vai se transformar, {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} ou {{ui:sketch.modeBadgeSweep}}. Clique nela e escolha outro, inclusive enquanto edita um corpo existente: um SVG importado, que entra extrudado, vira um vaso ou um puxador quando você muda para {{ui:sketch.modeBadgeRevolve}}. Um contorno que ultrapassa o eixo se move para a esquerda até a borda direita dele ficar sobre o eixo, de modo que a meia seção transversal de um SVG gira em torno do lado reto dela; [[Ctrl]]+[[Z]] desfaz o movimento. Quando você conclui, o novo corpo assume o lugar, o nome e a cor do antigo, com a base na mesma altura. Tratamentos de aresta somem.

### Revolução

Na revolução, você desenha metade da seção transversal **à esquerda do eixo** mostrado no esboço. Ao lado você vê uma prévia 3D da revolução. Ela mostra na hora como o corpo vai ficar. Você pode girá-la, deslocá-la e dar zoom com o mouse; o botão pequeno no canto superior direito dela, ou um clique duplo nela, volta à vista inicial. O contorno precisa ser fechado, ou você constrói uma linha aberta como traço, veja abaixo. Ao final clique em {{ui:sketch.finishRevolve}}. Os outros corpos do projeto aparecem de frente, na mesma vista que o perfil, com o eixo passando no meio: desenhe o perfil ao lado ou acima deles. O corpo fica onde você o desenhou, e a linha horizontal que passa pelo meio do esboço é o chão: um perfil desenhado acima dela gera um corpo mais alto, e o ponto mais baixo dele é a base do corpo. Para um raio maior, afaste o perfil ainda mais do eixo, passando da borda da mesa se precisar: a mesa cresce com o esboço, a grade dela acompanha quando você solta, e a tecla menos afasta o zoom até caber tudo.

Um corpo revolucionado é um corpo exato, como um extrudado: ele aceita chanfros e arredondamentos, e você pode vazá-lo, para fazer um copo ou um vaso. Um corpo revolucionado com uma versão mais antiga do layerling é uma malha; abra {{ui:inspector.editSketch}} e conclua de novo para torná-lo exato. Um perfil que ultrapassa o eixo não pode ser construído exatamente e vira uma malha, como antes. Se você escalar um corpo revolucionado no editor 3D, ao redor ou na altura, o esboço dele assume o novo tamanho: o perfil é escalado transversalmente ao eixo e na altura a partir do pé, então o corpo continua do tamanho que você deu a ele quando edita o esboço de novo. Uma escala que o perfil não consegue acompanhar, uma oval por exemplo, se perde quando você altera o esboço e o conclui; um aviso informa isso quando você o abre.

**Faces redondas mais suaves: {{ui:prop.revolveSmoothness}}.** Um corpo exato revolucionado é dividido em pequenas facetas planas para a vista, a exportação e a impressão, e em um vaso grande elas podem aparecer na impressão. Selecione o corpo e ajuste {{ui:prop.revolveSmoothness}} no painel de propriedades para {{ui:prop.revolveSmoothnessFine}} ou {{ui:prop.revolveSmoothnessExtraFine}}: as faces redondas ficam mais finamente divididas, ao custo de mais triângulos e um projeto mais lento. Uma hélice ou uma revolução em malha usa {{ui:prop.sides}} para isso.

**Um único fio contínuo: {{ui:prop.pitch}}.** Uma revolução transforma o contorno em anéis fechados. Selecione o corpo revolucionado e dê a ele um {{ui:prop.pitch}} acima de 0 no painel de propriedades — a distância que ele sobe por volta — e o contorno sobe em hélice: um único fio contínuo, como filamento em um carretel ou uma bobina. {{ui:prop.sweep}} então vira {{ui:prop.turns}}, até 200; um número negativo gira para a esquerda. Voltas mais próximas do que a altura do contorno se fundem em um único corpo, então um núcleo maciço com passo fino também funciona. Uma hélice é construída como malha, portanto arredondamento, chanfro e vazar não funcionam nela; mantenha {{ui:prop.sides}} baixo com muitas voltas. Um passo de 0 volta a formar anéis.

## Varrendo ao longo de um caminho

{{ui:sketch.sweep}} puxa um contorno ao longo de um caminho: um canal para cabos que faz curva, um conduíte, uma proteção em volta de uma correia, um anel ao redor de um hexágono. Ele fica ao lado de {{ui:sketch.extrude}} e {{ui:sketch.revolve}} no grupo {{ui:sketch.group.create}}.

Você desenha duas coisas na mesma folha:

- **A seção transversal** como um contorno fechado, como de costume. Desenhe-a como você a veria olhando ao longo do caminho a partir do início dele: transversalmente ao caminho ficam a esquerda e a direita do esboço, e para cima é para cima no corpo pronto. Uma seção oca — uma calha ou um tubo — é um contorno com outro dentro dele. Por padrão, a seção fica centralizada no caminho. O menu ao lado da etiqueta de modo no topo permite colocar a borda esquerda ou direita dela no caminho ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, visto olhando ao longo do caminho), para que um trilho possa ficar de um lado da linha ou acompanhar a borda de uma peça. O corpo apoia no plano do esboço pelo ponto mais baixo da seção.

- **O caminho** como {{ui:sketch.construction}}: ative-a e desenhe linhas ou curvas, uma única sequência, aberta ou fechada (uma sequência fechada gera um anel). O caminho fica plano no plano do esboço.

![O esboço de uma varredura: a seção como contorno fechado, o caminho como linha de construção tracejada.](shot:sweep-sketch)

Desenhe a seção perto da ponta do caminho onde ele deve começar; o caminho começa na ponta mais próxima dela. Depois clique em {{ui:sketch.finishSweep}}. Um canto de trechos retos vira uma meia-esquadria, uma curva continua suave e a seção permanece em pé por todo o trajeto. O corpo é exato, como um extrudado: arredondamento, chanfro e a exportação STEP funcionam nele. Se faltar um contorno fechado ou um caminho, ou houver vários caminhos separados, o layerling avisa. Com {{ui:inspector.editSketch}} você pode voltar ao esboço e alterar a seção ou o caminho. Você também pode importar o caminho diretamente de um SVG com {{ui:sketch.importSvgConstruction}} (linhas abertas são permitidas) e a seção transversal com {{ui:sketch.importSvg}}, ambos no tamanho do arquivo.

![O corpo pronto: o perfil oco segue o caminho, com um corte em meia-esquadria em cada canto.](shot:sweep-body)

**Uma seção que muda de tamanho: {{ui:sketch.sweepEndSize}}.** O campo no topo, ao lado do menu da borda no caminho, diz qual o tamanho da seção no fim do caminho, em porcentagem do início. 30 afina até a ponta, para um chifre, um gancho ou um galho; 150 alarga, para um funil ou um bico; 100 mantém o tamanho. A seção muda uniformemente ao longo do caminho e em torno do centro dela, então um tubo redondo continua centralizado no caminho; com a borda esquerda ou direita no caminho, essa borda fica lá. A parede de uma seção oca muda na mesma proporção. O caminho precisa ser aberto e é feito apenas de linhas retas, cujos cantos viram meias-esquadrias, ou de linhas e curvas que se juntam sem canto vivo. Ao longo de um arco o tamanho acompanha exatamente o comprimento; ao longo de qualquer outra curva ele pode andar um pouco adiantado ou atrasado no meio do trajeto, e volta a ficar exato no fim.

## Construindo como traço

Normalmente, a área dentro de um contorno fechado vira o corpo. Com {{ui:sketch.stroke}} na seção {{ui:sketch.group.finish}}, você constrói a própria linha, com uma largura que você define. Marque {{ui:sketch.strokeOn}} na janela do traço; o esboço mostra na hora o que sai.
O botão liga o traço assim que abre a janela, então a caixa já vem marcada; desmarque para voltar a construir a área.

- Um **contorno fechado** vira uma moldura. {{ui:sketch.strokeAlign}} define onde fica a parede: {{ui:sketch.strokeAlign.center}} sobre a linha desenhada, {{ui:sketch.strokeAlign.inside}} por dentro dela ou {{ui:sketch.strokeAlign.outside}} por fora dela. Por fora é ótimo para folga: desenhe o contorno de um furo — um rabo de andorinha, por exemplo — e dê a ele um traço de 0,2 mm por fora para obter o espaço que a impressão precisa.
- Uma **linha aberta** vira uma faixa, {{ui:sketch.strokeAlign.center}} sobre a linha ou inteira de um lado ({{ui:sketch.strokeSide.left}} ou {{ui:sketch.strokeSide.right}}, visto na direção em que a linha foi desenhada, de modo que a linha desenhada forma uma borda do corpo). {{ui:sketch.strokeCap}} define como ficam as pontas: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (mais comprida em metade da largura) ou {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} vale para ambos: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} ou {{ui:sketch.strokeJoin.bevel}}.

O esboço guarda a linha desenhada. Abra-o de novo para continuar alterando linha e traço; desmarque a opção e a área é construída novamente. Em um contorno fechado, as curvas normalmente continuam sendo curvas verdadeiras; em uma linha aberta, com cantos chanfrados ou em uma revolução, elas são divididas em trechos retos curtos.

Em uma revolução, o traço é uma parede fina: desenhe a parede de um vaso ou copo como **uma linha aberta** à esquerda do eixo, marque {{ui:sketch.stroke}} e defina a largura, e a revolução gira essa faixa. O que ultrapassar o eixo é cortado nele.

## Preenchimento e silhueta

Você também pode ajustar o traço sem abrir o esboço: nas propriedades de um corpo de esboço, escolha {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} ou {{ui:prop.sketchFill.center}} em {{ui:prop.sketchFill}}, junto com {{ui:prop.sketchLineWidth}} e {{ui:sketch.strokeJoin}}. O corpo é reconstruído na hora, onde está. Eles correspondem aos modos de preenchimento da importação SVG do Tinkercad: padrão, linha externa e linha interna. {{ui:prop.sketchFill.grow}} mantém a área preenchida e a alarga pela largura da linha em toda a volta, com cantos vivos, redondos ou chanfrados: uma camada de base sob um logotipo para impressão multicolorida, que o traço externo sozinho daria apenas como um anel. {{ui:prop.sketchFill.shrink}} faz o oposto: a área continua preenchida e a borda entra pela largura da linha em toda a volta, inclusive nos furos (eles crescem). Use os dois em cópias de um mesmo esboço para obter um encaixe: o furo no tamanho desenhado, a peça que passa por ele com {{ui:prop.sketchFill.shrink}} de 0,5 mm, ou uma parede dentro de uma forma cortada a partir do mesmo contorno. Uma largura maior do que o contorno comporta não deixa nada. Na janela de traço do esboço, as mesmas duas opções ficam em {{ui:sketch.strokeAlign}}. Com uma linha externa, interna ou centralizada, {{ui:prop.sketchCuttingEdge}} afia a parede no topo: o topo afina até essa largura com um chanfro de 45° dos dois lados, como num cortador de biscoito. 0 deixa o topo plano; a borda continua lá quando você muda a largura da linha.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} deixa de fora todo contorno que está dentro de outro: furos e tudo o que houver dentro deles. Só fica o contorno externo. Junto com {{ui:prop.sketchFill.outside}} isso faz um cortador de biscoito: importe um SVG duas vezes, uma com a silhueta como área para a base e outra com a silhueta e 1 a 2 mm de traço externo como parede. A opção também está na janela {{ui:sketch.stroke}} no modo de esboço.

Arredondamentos e chanfros nas arestas somem quando o corpo é reconstruído. {{ui:inspector.taper}} e {{ui:inspector.twist}} ficam; o afunilamento cresce ou encolhe com o contorno.

## Paredes inclinadas, para carimbos

Um esboço extrudado tem paredes verticais. Um carimbo, uma matriz de relevo ou um punção precisa de paredes inclinadas, por fora e por dentro, com a mesma espessura de parede de ponta a ponta. O layerling não tem ângulo de saída para extrusão, mas para contornos simples o {{ui:inspector.taper}} resolve. Um jeito que funciona:

1. Desenhe o contorno com o furo de que ele precisa e crie um corpo com ele. Duplique o corpo ([[Ctrl]]+[[D]]).
2. No primeiro corpo, ative {{ui:prop.sketchSilhouette}}, para o furo ficar preenchido, e deixe a base mais larga que o topo com {{ui:inspector.taper}}.
3. Na cópia, abra o esboço de novo e apague o contorno externo, deixando apenas o contorno do furo. Conclua o esboço, mude o corpo para {{ui:inspector.hole}} e deixe a base mais estreita que o topo com {{ui:inspector.taper}}.
4. Mova o buraco para dentro do primeiro corpo, onde ficava o furo, e agrupe os dois.

As paredes agora são inclinadas por fora e por dentro. O afunilamento escala o contorno inteiro, então isso é exato para formas simples, nas quais você escolhe os tamanhos para as paredes correrem paralelas, e apenas uma aproximação em detalhes finos como letras.

## Uma imagem como modelo

Com {{ui:sketch.addImage}} você coloca uma foto ou um desenho sob o esboço e o contorna, a qualquer momento, inclusive antes da primeira linha. Você pode ajustar tamanho, opacidade e posição. Assim que a imagem estiver no lugar certo, bloqueie-a com [[Ctrl]]+[[L]] para não movê-la sem querer enquanto desenha. Uma imagem bloqueada não atrapalha: os cliques passam por ela, então você seleciona linhas e pontos por cima dela e arrasta uma moldura sobre eles. O cadeado no canto dela a desbloqueia com um clique; [[Alt]]+clique a seleciona sem desbloquear. Se as configurações dela na borda direita cobrirem a imagem, arraste-as pela barra de título; um clique duplo nela as encaixa de novo. Uma imagem desbloqueada selecionada junto com linhas ou pontos se move com eles (ao arrastar, com as setas ou pela posição digitada), e [[Alt]] ao arrastar puxa uma cópia.

{{ui:sketch.imageBrightness}} e {{ui:sketch.imageContrast}} facilitam contornar à mão uma foto muito clara ou escura. Eles mudam só a exibição, não a imagem em si nem o que o contorno automático lê.

Em {{ui:sketch.imageAlign}} você alinha uma foto que não foi tirada reta:

- **{{ui:sketch.imageRotation}}:** gire a imagem em torno do centro dela, com as setas curvas além dos cantos ou digitando em graus. Com [[Shift]], as setas giram em passos de 15°. Dentro do anel que aparece ao girar elas se ajustam a 22,5°; fora dele, em graus inteiros.
- **{{ui:sketch.centreImageX}}** e **{{ui:sketch.centreImageY}}:** colocam o centro da imagem em X = 0 ou Y = 0. Para uma revolução, X = 0 é o eixo, então a imagem fica simétrica em torno dele.
- **{{ui:sketch.calibrateImage}}:** o botão fica no topo, logo abaixo da prévia. Clique em dois pontos da imagem cuja distância você conhece — as pontas de uma régua ou um diâmetro conhecido — e digite a distância real. A imagem é escalada por igual para que essa distância fique certa; o primeiro ponto continua onde estava.
- **{{ui:sketch.cropImage}}:** as alças da moldura passam a recortar a imagem em vez de escalá-la; o que é cortado continua guardado e volta com {{ui:sketch.uncropImage}} ou ao puxar uma alça para fora de novo.

Todos os quatro mexem apenas na referência, nunca no esboço.

**{{ui:sketch.traceImage}}**, nas configurações da imagem, coloca os pontos para você: ela contorna a forma na imagem — uma silhueta, um logotipo, uma palavra — e a mostra em vermelho sobre a imagem, com pontos quadrados nos cantos e redondos nos pontos suaves. {{ui:sketch.traceDark}} ou {{ui:sketch.traceLight}} escolhe qual parte da imagem é a forma, {{ui:sketch.traceThreshold}} onde o escuro vira claro, {{ui:sketch.tracePoints}} quantos pontos os contornos recebem ao todo (menos pontos dão curvas mais suaves; mais pontos acompanham a imagem mais de perto), {{ui:sketch.traceCorners}} a partir de qual mudança de direção um ponto vira canto, {{ui:sketch.traceSpeck}} quão pequena uma mancha pode ser para ficar de fora, e {{ui:sketch.traceHoles}} mantém o miolo de um A ou de um O. {{ui:sketch.traceApply}} coloca os contornos no esboço exatamente onde a imagem está, no tamanho, giro e recorte dela, e os seleciona: são pontos comuns para mover, curvar ou remover, e [[Ctrl]]+[[Z]] desfaz tudo em um só passo. Funciona melhor com contraste nítido; recorte antes uma foto com fundo carregado. O que fica de fora — ao redor dos contornos, nos furos, o que foi cortado fora — a prévia cobre com a cor da mesa, para que só apareça o que fica da imagem. Contornos que ficam tão próximos que curvas soltas se cruzariam recebem mais pontos sozinhos; o cartão avisa disso. Para uma borda por fora ou por dentro do contorno, dê ao corpo de esboço um traço externo ou interno às linhas, ou use deslocamento no corpo pronto.

Para uma foto — um brinquedo sobre uma mesa branca, por exemplo —, escolha **{{ui:sketch.traceObject}}** em {{ui:sketch.tracePart}}: o fundo é a cor na borda da imagem, e tudo o que se destaca dela vira um contorno, sejam quais forem as cores; {{ui:sketch.traceThreshold}} define então o quanto precisa se destacar. Uma foto colorida em fundo uniforme começa assim. {{ui:sketch.tracePickAreas}} contorna mais partes: clique numa área da imagem — uma janela, por exemplo — e a mancha de cor parecida ao redor do ponto é contornada ({{ui:sketch.traceAreaTolerance}} define o quão parecida). Furos e áreas clicadas são listados em {{ui:sketch.traceList}}; apontar para um item o destaca na prévia, ✕ o retira da lista, e com {{ui:sketch.traceCut}} desmarcado ele é desenhado como linha de construção em vez de um furo. Uma área que chega até a borda da imagem é o fundo e não é incluída. O que nenhum limiar e nenhuma cor conseguem separar — uma sombra tão escura quanto as rodas acima dela — {{ui:sketch.traceTrim}} tira fora: clique nos cantos ao redor dela (um clique no primeiro canto, um clique duplo ou [[Enter]] fecha), e o contorno acompanha o corte; ele aparece na lista como “Corte 1”.

A árvore ao lado de uma casa, uma figura diante de um fundo cheio de detalhes — onde nenhuma cor separa a forma do resto, o **{{ui:sketch.traceLasso}}** a captura: clique por alto ao longo da borda dela e, entre dois cliques, a linha segue a borda sozinha, inclusive nas curvas; enquanto você move o mouse, a prévia já mostra por onde ela vai passar. Um clique no primeiro ponto, um clique duplo ou [[Enter]] fecha, e [[Esc]] descarta. Ele entra na lista como “Laço 1”, com a opção {{ui:sketch.traceRegionAdd}} (a área entra na forma) ou {{ui:sketch.traceTrim}} (ela é retirada); cada corte tem a mesma opção. Em {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** cria a forma apenas com o que você pegar desse jeito — nada mais da imagem.

![Uma casa desenhada traçada como objeto, com o limiar reduzido para a parede clara: o laço magnético cortou fora a árvore, e os oito vidros das janelas foram escolhidos como furos.](shot:trace-house)

![A casa como corpo: sem a árvore, as janelas atravessam de ponta a ponta.](shot:trace-house-body)

## Teclas no modo de esboço

| Tecla | Efeito |
| --- | --- |
| [[Esc]] | soltar a ferramenta de anotação; caso contrário, encerrar a linha em andamento, soltar a ferramenta (voltar para {{ui:sketch.select}}) e depois limpar a seleção |
| [[Delete]], [[Backspace]] | excluir o elemento selecionado |
| [[Ctrl]]+[[C]] | copiar a seleção |
| [[Ctrl]]+[[X]] | recortar a seleção |
| [[Ctrl]]+[[V]] | colar |
| [[Ctrl]]+[[D]] | duplicar a seleção |
| [[Ctrl]]+[[Z]] | desfazer |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | refazer |
| [[Ctrl]]+[[A]] | selecionar todos os pontos e linhas |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | ao desenhar: travar a linha em passos de 15°; ao arrastar: manter o movimento em um eixo |
| [[X]], [[Y]] | ao desenhar ou arrastar: manter a linha ou o movimento nesse eixo; a mesma tecla de novo solta |
| roda do mouse | ao desenhar: zoom, com [[Z]] pressionada um pouco mais longo ou mais curto; ao arrastar: um pouco mais longo ou mais curto, com [[Z]] pressionada zoom |
| [[Alt]] | ao colocar ou arrastar um ponto: apenas na grade, sem encaixar em cantos e meios; com {{ui:sketch.select}}: clicar em um ponto alterna entre canto e ponto suave, arrastar uma alça separa as alças, arrastar uma linha curva-a, arrastar uma seleção de várias partes ou uma imagem arrasta uma cópia |
| dígito, [[<]], [[Tab]], [[Enter]] | ao desenhar: digitar e definir o comprimento e o ângulo da próxima linha |
| [[1]] a [[5]] | quando não estiver desenhando: escolher {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} ou {{ui:sketch.freehand}}; com {{ui:sketch.select}} e uma seleção, [[1]]–[[3]] deixam reto/canto, curva ou suave |
| [[6]], [[7]], [[8]] | quando não estiver desenhando: alternar {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} e {{ui:sketch.bezierSplit}}; [[8]] separa as alças dos pontos suaves selecionados |
| [[R]] | girar o esboço fechado em 45° |
| [[Ctrl]]+[[L]] | bloquear ou desbloquear o contorno selecionado, ou a imagem de modelo |
| [[N]] | colocar uma anotação: o próximo clique a coloca no esboço |
| [[Shift]]+[[N]] | mostrar ou ocultar as anotações |

> **Dica:** Desenhe o mínimo de pontos necessários. Um contorno com poucos pontos bem posicionados gera um corpo mais suave do que um emaranhado de muitos pontos.
