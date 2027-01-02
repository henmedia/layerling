---
title: Texto e letras em arco
summary: Letras em relevo ou gravadas, em oito fontes ou em uma sua e, se quiser, ao longo de uma curva sua ou de um arco circular, como em uma moeda, uma tampa ou um anel.
---

## Adicionando texto

Escolha {{ui:shape.text}} na biblioteca de formas e coloque na mesa. No campo {{ui:prop.text}} à direita, digite o que deve estar escrito. As configurações abaixo:

- **{{ui:prop.font}}:** Há oito fontes disponíveis: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (letras feitas de linhas retas) e Japanese (Zen Maru Gothic). Todo texto novo começa em Sans. Letras acentuadas como ä, ö, ü, é e o símbolo € existem em todas as fontes, assim como os kana, os kanji comuns e muitos dos raros usados em nomes, como 澤, 槇 e 檜: um nome japonês funciona em qualquer fonte e em uma etiqueta de nome. As letras japonesas são baixadas na primeira vez que um texto precisa delas (os kanji raros, em um segundo arquivo, somente quando um texto traz algum), por isso esse texto mostra pontos de interrogação por um instante. Depois disso elas ficam guardadas no computador, então o japonês também passa a funcionar sem internet. O chinês também funciona: caracteres simplificados e tradicionais como 说明书 e 說明書 vêm da Resource Han Rounded, em outros arquivos que são baixados do mesmo jeito, apenas os que um texto precisa. Fontes suas aparecem no topo da lista, veja [Suas próprias fontes](#your-own-fonts) abaixo. Para que todo texto novo comece em outra fonte, inclusive uma sua, escolha-a em um texto e clique em {{ui:inspector.saveDefaults}}.
Se a fonte escolhida não tiver algum caractere e desenhar um ponto de interrogação no lugar, um aviso abaixo de {{ui:prop.font}} mostra os caracteres ausentes.
- **{{ui:nameTag.letterSize}}:** O tamanho das letras na mesa, em X e Y, vistas de cima; medido da base ao topo de uma letra maiúscula. Ele também aparece ao lado do texto selecionado: clique nele para digitar outro. O controle deslizante vai até 60 mm; letras maiores, de até 400 mm, podem ser digitadas.
- **{{ui:prop.height}}:** A espessura das letras, em Z: o quanto elas se sobressaem da superfície.
- **{{ui:prop.bevel}}:** Arredonda as arestas das letras para deixá-las mais suaves. Com {{ui:prop.segments}}, você define em quantos passos.
- **{{ui:nameTag.letterEdge}}:** arredonda ou chanfra a aresta superior das letras, como em uma etiqueta de nome: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, com {{ui:nameTag.letterEdgeSize}} (0,4 mm no início e, no máximo, a altura do texto, até 5 mm). Vai mais longe que o {{ui:prop.bevel}}, mas apenas até onde a largura dos traços permite: onde um traço é mais fino que o dobro desse tamanho, a borda termina em um topo mais estreito. O lado de baixo continua plano, para que letras avulsas possam ser coladas depois. Em um arquivo STEP, uma borda assim é feita de pequenas faces planas. Enquanto uma borda estiver escolhida, ela substitui o {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** aparece assim que uma borda é escolhida: {{ui:prop.textEdgeSide.top}} (o padrão, com o lado de baixo plano como descrito acima), {{ui:prop.textEdgeSide.bottom}} ou {{ui:prop.textEdgeSide.both}}. A opção de baixo serve para um texto usado como buraco para recortar letras rebaixadas em outro corpo: uma borda {{ui:nameTag.edge.chamfer}} tão grande quanto a profundidade do corte dá a cada letra um sulco em V, que imprime sem pontes até em uma parede lateral. Onde um traço é mais fino que o dobro desse tamanho, o corte simplesmente fica mais raso, como com uma fresa em V; em um texto sólido apoiado na mesa, um traço assim começaria no ar, e o campo avisa disso. Com {{ui:prop.textEdgeSide.both}}, cada borda tem no máximo metade da altura do texto (ainda até 5 mm). Uma borda arredondada embaixo fica em balanço junto à mesa, por isso uma borda {{ui:nameTag.edge.chamfer}} imprime mais limpa ali. As camadas de uma etiqueta de nome mantêm a borda em cima.
- **Comprimento:** Um texto aceita até 250 caracteres. As letras mantêm o tamanho e a linha fica tão comprida quanto precisar; para encurtá-la, diminua as letras. {{ui:nameTag.letterEdge}} funciona em textos de até 40 caracteres, porque em um texto mais longo levaria minutos para calcular.
- **Tamanho:** Você define o comprimento e a largura da linha de texto como em qualquer forma. Arraste as alças ou digite as medidas.
- **{{ui:prop.textSpacing}}:** O espaço extra entre as letras além do que a própria fonte traz, em porcentagem do tamanho da letra: 0 mantém como a fonte foi feita; acima de 0 as letras ficam mais afastadas; abaixo (até -50), mais juntas, algo de que uma fonte própria muitas vezes precisa. As letras mantêm o tamanho e a moldura acompanha a linha, tanto no texto reto quanto no texto em arco. O espaçamento não é aplicado ao árabe nem ao hebraico, cujas letras se ligam entre si.
- **{{ui:prop.textStretch}}:** Desligado no início: as letras mantêm suas proporções e ficam no meio da moldura, então uma moldura puxada mais larga ou mais funda do que a palavra precisa continua maior do que as letras. Ao ativar a opção, as letras são esticadas para preencher toda a moldura nas duas direções: uma maiúscula pode ficar mais baixa ou mais estreita, como no Tinkercad. Isso vale para texto reto; texto em arco tem seu próprio tamanho de letra.
- **{{ui:prop.textKerning}}:** Aproxima pares de letras que deixam espaço demais entre si, como AY, AV, LT ou To, medindo a própria forma das letras, em qualquer fonte, inclusive nas suas. Textos novos já começam com isso ativado; textos criados antes de o recurso existir vêm com ele desligado, para nada sair do lugar em um projeto salvo. As letras mantêm o tamanho e a moldura acompanha. Funciona em texto reto e em arco, mas não em texto vertical, árabe, hebraico, japonês, chinês ou coreano.
- **{{ui:prop.textVertical}}:** Empilha as letras de cima para baixo, cada uma no centro de uma linha em pé, para uma placa no batente de uma porta ou um nome ao longo de uma caneta. A moldura fica em pé e as letras mantêm o tamanho; {{ui:prop.textSpacing}} define o espaço entre elas. Em um texto em arco, as letras formam uma coluna pelo lado esquerdo do círculo, cada uma em pé; {{ui:prop.textInwardColumn}} coloca a coluna do lado direito.

![As configurações de um texto: o próprio texto, a fonte, o tamanho e a altura das letras, com mais campos abaixo.](shot:text-settings)

No início, o texto é um único corpo. Se você quiser trabalhar com cada letra em separado, clique em {{ui:inspector.separateParts}}. Então cada letra vira uma forma independente.

**Letras avulsas em uma linha:** {{ui:nameTag.letterSize}} é a altura de uma letra maiúscula, enquanto as medidas no plano de trabalho são as da moldura ao redor das letras. Com o mesmo tamanho, um “a” tem por isso uma moldura mais baixa que um “b” ou um “g”. Se letras que são textos separados precisam combinar, selecione todas e defina {{ui:nameTag.letterSize}} no painel à direita, em vez de dar a mesma medida às molduras. {{ui:inspector.alignBaseline}}, no mesmo painel, coloca então os textos selecionados em uma mesma linha de escrita, com a cauda do “g” abaixo dela. Um texto bloqueado fica onde está; se não houver, o primeiro selecionado. Faça uma fileira por vez.

**Várias linhas:** Um texto tem uma linha só. Para uma placa ou letreiro com várias linhas, abra o cartão {{ui:textBlock.title}} abaixo das configurações: digite as linhas em {{ui:textBlock.lines}}, escolha {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} ou {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} e {{ui:textBlock.step}} - com 80 %, cada linha fica um quinto menor que a de cima. O botão transforma cada linha em um texto próprio abaixo da linha anterior, com a fonte, a altura e o preenchimento deste texto; a primeira linha ocupa o lugar deste texto. Depois, cada linha pode receber seu próprio tamanho, fonte ou cor. Mais rápido: [[Alt]]+[[Enter]] no campo {{ui:prop.text}} abre o cartão, com uma nova linha onde está o cursor. Uma única linha no cartão altera o próprio texto, com {{ui:textBlock.changeText}}.

As arestas do texto também podem ser chanfradas ou arredondadas, tanto em texto reto quanto em arco, veja [Quebrando arestas e vazando corpos](chapter:edges-and-hollowing). Use medidas pequenas, como de 0,2 a 0,5 mm, porque os traços das letras são estreitos.

## Suas próprias fontes

A lista em {{ui:prop.font}} desenha cada fonte com as próprias letras dela e com as palavras do seu texto, para você ver como vai ficar antes de escolher. Na janela abaixo, as fontes mostram o próprio nome com as próprias letras. As setas do teclado e [[Enter]] funcionam na lista, e digitar uma letra pula para a próxima fonte que começa com ela.

Além das oito fontes incluídas, você pode usar qualquer fonte sua: um arquivo de fonte do computador ou, no Chrome e no Edge, uma fonte instalada no sistema. Escolha {{ui:font.manage}} no fim de {{ui:prop.font}}. A janela {{ui:font.title}} se abre.

- **{{ui:font.addFile}}** aceita um arquivo TrueType (`.ttf`), OpenType (`.otf`) ou WOFF (`.woff`). Você também pode simplesmente arrastar o arquivo para dentro da janela.
- **No Windows**, as fontes instaladas ficam na pasta Fontes (`C:\Windows\Fonts`). A janela de seleção de arquivos do navegador esconde essa pasta. Em vez disso, abra-a no Explorer e arraste a fonte para a janela {{ui:font.title}}. Fontes instaladas só para o seu usuário ficam em `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, que a janela de arquivos também mostra. No Mac, as fontes ficam em `/Library/Fonts` e `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** lista as fontes instaladas no seu computador. Na primeira vez, o navegador pergunta se o layerling pode lê-las. O campo de busca encontra uma fonte rápido, e um clique a escolhe.

Se houver um texto selecionado, ele recebe a nova fonte na hora. Caso contrário, a fonte aparece em {{ui:prop.font}}, no grupo {{ui:font.customGroup}}, e {{ui:font.use}} na janela a aplica aos textos selecionados. Suas próprias fontes funcionam como as incluídas: texto em arco, chanfros e arredondamentos nas arestas e exportação STEP funcionam do mesmo jeito. Letras que faltarem em uma fonte vêm da Sans.

### Árabe e hebraico

Árabe, persa, urdu e hebraico são escritos da direita para a esquerda: a primeira letra fica à direita e, em um texto misto como "Nome عربي", só a palavra em árabe corre ao contrário; os algarismos ficam como de costume. As letras árabes se ligam às vizinhas como a escrita pede, e lam-alif vira uma ligadura. Para isso é preciso uma fonte que tenha essas letras; as incluídas não têm. Adicione uma fonte própria, como Arial, Tahoma ou Segoe UI no Windows, ou uma gratuita como Noto Naskh Arabic, Noto Sans Arabic ou Amiri. Sinais vocálicos ficam sobre a letra a que pertencem. Texto em arco, contorno, silhueta, camadas e etiquetas de nome funcionam com essas escritas como com qualquer outro texto.

### O que funciona em cada navegador

| Navegador | Escolher um arquivo de fonte | Fonte do computador |
| --- | --- | --- |
| Chrome e Edge no computador, e também o app instalado do layerling | sim | sim, depois que o navegador perguntar |
| Firefox | sim | não |
| Safari no Mac | sim | não |
| Tablet e celular | sim, dos arquivos do aparelho | não |

Páginas web não podem simplesmente ler as fontes instaladas. Só o Chrome e o Edge têm permissão para isso, e apenas em páginas seguras, via `https`, como em layerling.com. Quando o layerling roda via `http`, por exemplo no seu próprio servidor ou como uma instalação Docker na sua rede doméstica, {{ui:font.fromSystem}} não aparece; nesse caso, arraste a fonte pelo Explorer. Nos outros navegadores, você escolhe o arquivo da fonte na pasta de fontes, com o mesmo resultado. Se você recusou a permissão no Chrome ou no Edge, permita de novo nas configurações do site, no cadeado à esquerda do endereço.

O layerling não consegue ler arquivos WOFF2 (quase sempre há uma versão TTF ou OTF), coleções de fontes (`.ttc`, várias fontes em um único arquivo) nem fontes de emoji coloridas. De fontes muito grandes, o layerling carrega 8000 caracteres, começando pelos mais comuns do idioma da fonte: os caracteres de GB2312 de uma fonte em chinês simplificado, os de Big5 de uma em chinês tradicional, os kanji de uma japonesa. Uma fonte feita para os dois tipos de chinês segue o idioma do navegador. Uma fonte variável é lida na configuração padrão, em geral o peso regular.

Algumas fontes, sobretudo fontes cursivas e variáveis, desenham uma letra a partir de traços que se sobrepõem. O layerling junta esses traços em um único contorno limpo ao ler a fonte, para que o sólido continue imprimível. Essas letras passam então a ser feitas de pequenos trechos retos bem curtos em vez de curvas; na prática não se percebe.

### Onde as fontes ficam guardadas

Uma fonte sua fica guardada **neste navegador e neste computador**. Outro navegador ou outro computador não a conhece até você adicioná-la lá também. Limpar os dados de navegação do site apaga as fontes junto. Na janela {{ui:font.title}}, a lixeira remove uma fonte do navegador. Seus projetos não perdem nada com isso, como mostra a seção a seguir.

### Compartilhando projetos com uma fonte própria

Um projeto **não guarda o arquivo da fonte**, apenas os contornos de A a Z e a a z, com base nos quais as letras recebem tamanho e espaçamento, e dos demais caracteres que seus textos usam, incluindo os de passos anteriores do histórico. Se um texto diz "Café 2", as letras latinas, é e 2 vão junto com ele. Isso vale para qualquer forma de salvar um projeto: no navegador, no seu próprio servidor, como arquivo `.lyl` e em {{ui:myShapes.title}}.

Portanto:

- **O projeto abre direito em qualquer lugar**, mesmo em um computador sem a fonte. Os textos mantêm a mesma aparência e podem ser movidos, girados, redimensionados e arredondados.
- **Letras novas precisam da fonte.** Se alguém sem a fonte digitar uma letra que o projeto não trouxe junto, o layerling a desenha usando a Sans. Em {{ui:prop.font}}, a fonte aparece marcada como {{ui:font.fromDesign}}. Adicionar o arquivo da fonte traz todas as letras de volta.
- **As exportações contêm só geometria.** STL, 3MF, OBJ, STEP e SVG trazem corpos e contornos, nenhuma fonte.
- **Versões mais antigas do layerling** ainda não conhecem fontes próprias e desenham esses textos em Multilanguage.

**Licenças:** As fontes são protegidas por direitos autorais, e a licença delas diz o que você pode fazer com elas. Os contornos de letras incorporados são a mesma coisa que arquivos PDF levam de uma fonte, e a maioria das licenças permite isso. Um projeto sempre leva de A a Z e de a a z, enquanto um PDF costuma guardar apenas as letras usadas. Algumas fontes comerciais, porém, proíbem repassar até mesmo letras isoladas. Antes de repassar ou publicar um projeto com uma fonte sua, confira a licença dela. Fontes gratuitas como as do Google Fonts (em geral sob a licença SIL Open Font License) podem ser compartilhadas sem preocupação. Para uma peça impressa ou um STL exportado, isso não importa: ali não há mais nenhuma fonte, só geometria.

## Em relevo ou gravado

- **Em relevo:** Coloque o texto sobre a superfície e agrupe-o com o corpo. Ele se projeta para fora em relevo.
- **Gravado:** Passe o texto para {{ui:inspector.hole}}, deixe-o entrar um pouco na superfície e agrupe-o com o corpo. As letras ficam então gravadas.

Para colocar texto em uma face lateral, primeiro apoie o plano de trabalho nessa face, veja [Vista e plano de trabalho](chapter:view-and-workplane).

## Estênceis: pontes para o miolo das letras

Quando atravessam uma placa de ponta a ponta, letras como O, A e B perdem o miolo: ele fica solto dentro da letra e cai. {{ui:stencilBridges.title}} prende esse miolo à placa com pequenas pontes, como em um estêncil.

![Um estêncil: pequenas pontes seguram o miolo das letras B, O e A.](shot:stencil)

1. Passe o texto para {{ui:inspector.hole}}, deixe-o atravessar a placa e selecione os dois, agrupados ou não.
2. Clique em {{ui:stencilBridges.title}} no grupo {{ui:editor.section.splitShape}} da barra de opções, clique com o botão direito na seleção ou encontre a ferramenta com [[Ctrl]]+[[K]]. As pontes aparecem em laranja onde vão ficar.
3. Defina {{ui:stencilBridges.width}} e {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} começa com a espessura da placa; pontes mais baixas ficam rentes à parte de baixo, no meio ou rentes ao topo da placa, conforme o ajuste em {{ui:stencilBridges.position}}. Em um estêncil para spray, pontes no topo deixam espaço por baixo para a tinta.
4. {{ui:stencilBridges.apply}} agrupa as pontes com a placa.

Cada ponte é uma caixa comum: abra o grupo para mover uma, apagar ou adicionar uma sua. Se você alterar o texto depois, selecione o grupo e clique em {{ui:stencilBridges.title}} de novo; novas pontes substituem as antigas. Um texto apenas gravado, que não atravessa a placa, não recebe pontes, pois ali nada cai. Para corte a laser ou plotter, a exportação em DXF e SVG adiciona as mesmas pontes, veja [Arquivos e salvamento](chapter:files-and-saving).

## Contorno, silhueta e mais largo

Um texto não precisa ser construído só com letras preenchidas. {{ui:prop.textFill}}, no painel de propriedades, oferece as mesmas opções do Tinkercad:

- **{{ui:prop.textFill.filled}}:** as letras como são.
- **{{ui:prop.textFill.outline}}:** uma linha ao longo do contorno das letras, metade para dentro e metade para fora.
- **{{ui:prop.textFill.outer}}:** uma linha por fora das letras.
- **{{ui:prop.textFill.inner}}:** uma linha por dentro das letras.
- **{{ui:prop.sketchFill.grow}}:** as letras preenchidas, mais grossas pela largura da linha em toda a volta; letras que se tocam se juntam em uma peça só.
- **{{ui:prop.sketchFill.shrink}}:** as letras preenchidas, mais finas pela largura da linha em toda a volta, por exemplo como folga para um encaixe.

Com qualquer opção que não seja {{ui:prop.textFill.filled}}, dois ajustes aparecem logo abaixo da lista: {{ui:prop.sketchLineWidth}} define a espessura da linha, ou quanto as letras se alargam ou se estreitam, e {{ui:sketch.strokeJoin}} define como ela contorna os cantos ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} ou {{ui:sketch.strokeJoin.miter}}). Abaixo deles, {{ui:prop.sketchSilhouette}} deixa de fora os furos em O, A ou e.

Com uma linha externa, um contorno centralizado ou {{ui:prop.sketchFill.grow}}, a moldura do texto cresce, enquanto as letras mantêm o tamanho. Se {{ui:prop.sketchFill.shrink}} não deixar nada das letras, um aviso abaixo de {{ui:prop.textFill}} informa isso; um texto vazio não corta nada e fica de fora da exportação. {{ui:prop.bevel}} e {{ui:prop.segments}} existem apenas para letras preenchidas.

## Camadas e etiquetas de nome

Uma etiqueta de nome para impressão multicolorida é um texto em camadas: as letras em cima, por baixo delas o mesmo texto um pouco mais largo em uma segunda cor e, no fundo, uma placa sem furos em uma terceira cor. O layerling cria isso em um clique:

- **Uma nova etiqueta de nome:** escolha {{ui:shape.nameTag}} na biblioteca de formas e coloque na mesa. Ela traz "Nome" em letras brancas sobre uma borda vermelha e uma placa escura.
- **A partir de um texto:** selecione o texto e clique em {{ui:nameTag.makeLayers}} no alto das configurações dele.

Todas as configurações da etiqueta ficam no cartão {{ui:nameTag.title}}, no alto do painel:

- **{{ui:prop.text}}** e **{{ui:prop.font}}**, inclusive suas próprias fontes. A etiqueta cresce conforme as palavras.
- **{{ui:nameTag.letterSize}}:** a altura das letras maiúsculas, em mm. Todas as camadas acompanham e ficam alinhadas. O controle deslizante vai até 60 mm; letras maiores, de até 400 mm, podem ser digitadas.
- **{{ui:iconTag.iconWidth}}:** a largura da etiqueta pronta no ponto mais largo, sem a aba para chaveiro, em mm. As letras aumentam ou diminuem para acompanhar; a largura extra de uma camada deixa as letras como estão. Texto em arco, esticado ou de cima para baixo não tem esse campo. Uma linha mais abaixo no cartão mostra {{ui:iconTag.finishedSize}}, incluindo a aba.
- **{{ui:nameTag.logo}}:** um logotipo de empresa ou clube ao lado das letras, por exemplo para um crachá. Clique em {{ui:nameTag.logoAdd}} e escolha um arquivo SVG, PNG ou JPG; uma imagem é vetorizada como na etiqueta de ícone. {{ui:nameTag.logoPlace}} o coloca {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} ou {{ui:nameTag.logoPlace.top}} das letras, e {{ui:nameTag.logoSize}} define seu lado mais longo em mm. O logotipo é impresso em uma só cor, tem uma linha própria sob as letras em {{ui:nameTag.layers}} e a mesma altura delas; as camadas de baixo contornam letras e logotipo juntos, e a largura final conta o logotipo. Só texto reto, não vertical nem curvo.
- **{{ui:prop.textVertical}}:** deixa a etiqueta na vertical com as letras uma abaixo da outra, levando todas as camadas junto.
- **{{ui:nameTag.twoLines}}:** quebra o nome no primeiro espaço e coloca as palavras uma sob a outra, cada linha centralizada. As letras mantêm o tamanho; um nome de uma palavra fica em uma linha. Não vale para texto em pé ou curvo.
- **{{ui:nameTag.plate}}:** transforma cada camada sob as letras em um retângulo em volta de todo o texto e do logo, em vez de seguir o contorno das letras. A largura extra de uma camada define a margem e arredonda os cantos. Só texto reto.
- **{{ui:nameTag.cable}}:** um canal na parte de baixo, para encaixar a placa num cabo (USB, de rede) e ela ficar como etiqueta de cabo (Discussion #2887). {{ui:nameTag.cableDiameter}} é o do cabo, medido com paquímetro; a folga da impressora é somada. {{ui:nameTag.cableGrip}} é quanto a abertura embaixo é mais estreita que o cabo: mais prende melhor, mas é mais difícil de encaixar. O canal corre todo o comprimento sob o meio das letras, com uma ponta de 45° em cima, então a placa imprime com as letras para cima sem suportes; a camada de baixo fica tão grossa quanto o canal precisa, e a linha sob o diâmetro diz a espessura e a largura da abertura. Só texto reto e não junto com texto no verso.
- **{{ui:nameTag.layers}}:** uma linha por camada, de cima para baixo. Cada linha traz a cor (clique no quadrado colorido), quanto a camada passa das letras em largura, a altura dela e {{ui:nameTag.noHoles}}, que preenche os vãos internos de letras como O e A. {{ui:nameTag.corners}} define como uma camada mais larga contorna os cantos das letras: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} ou {{ui:nameTag.corner.miter}}. A linha de cima são as próprias letras. **+** adiciona uma camada embaixo e **–** remove a camada de baixo. Uma etiqueta tem de duas a seis camadas. O quadrado colorido abre as cores básicas abaixo da linha; {{ui:inspector.custom}} abre o seletor de cores do próprio navegador.
- **{{ui:nameTag.keyring}}:** acrescenta à camada de baixo uma aba reta com ponta arredondada e um furo para chaveiro; a aba cresce junto com o furo. Um furo de 3 mm, o padrão, gera uma aba de 6,5 mm de largura que avança 6,75 mm para fora, com a borda do furo a 2 mm da borda da camada de baixo. Escolha {{ui:nameTag.keyringDiameter}} e {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} ou {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} tira o furo da etiqueta e coloca uma {{ui:nameTag.keyringTab}} avulsa ao lado dela, na cor e altura da camada de baixo: uma forma comum que você move e gira pelas alças até onde a etiqueta precisar. Quando estiver no lugar, {{ui:nameTag.keyringTabFix}} nas propriedades dela a incorpora à etiqueta mais próxima, exatamente onde ela está: o furo atravessa todas as camadas que alcançar, a aba se junta à camada de baixo e ambos acompanham aquele canto das letras quando as palavras ou o tamanho mudam. {{ui:nameTag.side.free}} solta a aba de novo onde ela estava, para movê-la outra vez. O furo atravessa todas as camadas em que toca, e a aba acompanha quando você muda as palavras, o tamanho das letras ou a fonte. {{ui:nameTag.keyringAlong}} desloca a aba para cima ou para baixo ao longo do seu lado (no topo: para a esquerda ou para a direita), até o ponto em que ela sairia do lado; 0 é o meio. Use isso quando o meio do lado encontra um vão, como ao lado de um J, e leve a aba até a parte da letra que avança mais. {{ui:nameTag.keyring2}} adiciona uma segunda aba com furo em outro lado para pendurar a placa pelas duas pontas; começa no lado oposto e tem seu próprio {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} e {{ui:nameTag.keyringAlong}}. As duas abas também podem ficar no mesmo lado, por exemplo no alto: escolha o mesmo {{ui:nameTag.keyringSide}} para o segundo furo, e a primeira aba vai para o início do lado e a segunda para o fim, deixando a placa pendurada reta; os controles {{ui:nameTag.keyringAlong}} param onde as duas abas se tocariam.
- **{{ui:nameTag.letterEdge}}:** arredonda ou chanfra a aresta superior das letras da camada de cima, dando acabamento à etiqueta impressa: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, com {{ui:nameTag.letterEdgeSize}} (0,4 mm no início e, no máximo, a altura da camada, até 5 mm). Funciona com qualquer fonte, em textos de até 40 caracteres. A borda faz parte da malha das letras, então a ferramenta de arestas trata um texto assim como malha, o que para letras tão finas fica pesado; por isso, escolha a borda aqui. Em um arquivo STEP, ela é feita de pequenas faces planas.
- **{{ui:nameTag.flush}}:** afunda as letras e a borda na camada de baixo, para que todas as cores terminem em uma única face plana; imprima a etiqueta virada para baixo na mesa. A camada de baixo é a base: a altura dela é a espessura da etiqueta inteira. {{ui:nameTag.flushDepth}} define até que profundidade descem as camadas acima dela, juntas, começando em 0,8 mm, o bastante para a maioria dos PLAs; um filamento mais translúcido (PETG, alguns brancos) precisa de mais, então faça um teste impresso. Enquanto essa opção está ativa, as alturas das camadas superiores ficam desabilitadas.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** a chave no alto do cartão. {{ui:tagBack.back}} coloca um texto na parte de baixo, como um número de telefone ou um e-mail caso o chaveiro se perca: Enter começa uma nova linha, as linhas são centralizadas e {{ui:tagBack.size}}, {{ui:tagBack.depth}} e {{ui:tagBack.fill}} definem a aparência. As letras ficam afundadas na camada de baixo, espelhadas para ficarem na leitura certa quando você vira a etiqueta de lado, e selecionar {{ui:tagBack.back}} mostra a etiqueta virada no mesmo lugar, enquanto a mesa e a vista continuam como estão. Com {{ui:tagBack.fill}}, uma peça própria nessa cor preenche as letras rente à superfície; em um 3MF, ela vira uma peça e uma cor separadas. Uma única linha fica exatamente no meio; duas ou mais linhas que não cabem ali são deslocadas para cima ou para baixo. Se ainda assim não couber, as letras são reduzidas, até 2,5 mm, e o cartão informa em qual altura ficaram; {{ui:tagBack.size}} passa a ser então o limite máximo. Só o que não cabe nem com 2,5 mm é cortado a 1 mm da borda, e o cartão avisa. Em {{ui:tagBack.font}}, o verso pode ter uma fonte própria; o verso de uma etiqueta de nome usa a fonte da etiqueta, a menos que você escolha outra ({{ui:tagBack.fontSame}} é a primeira opção). Uma fonte simples no verso ajuda quando uma fonte cursiva deixa um e-mail largo demais. Texto em arco não tem verso.

![Uma etiqueta com o nome em duas linhas sobre uma placa retangular, e ao lado as configurações do cartão Etiqueta de nome.](shot:name-tag-plate)

![Uma etiqueta de nome virada: o lado de trás no cartão com um número de telefone e um e-mail, e o texto afundado na parte de baixo.](shot:name-tag-back)

![Uma etiqueta de nome virada: o canal para o cabo percorre todo o comprimento da parte de baixo; o interruptor Canal para cabo e o diâmetro do cabo estão no cartão à direita.](shot:name-tag-cable)

Cada alteração aparece na hora. A etiqueta é um conjunto: ela se move como uma peça só, e cada camada continua sendo um corpo independente com sua própria cor, exatamente como o fatiador precisa para uma impressão multicolorida. Para arredondar ou chanfrar as arestas de uma camada, clique em {{ui:group.editBundle}} e escolha a camada, veja [Quebrando arestas e vazando corpos](chapter:edges-and-hollowing).

### Várias etiquetas de nome de uma vez

Digite os nomes em {{ui:textLayers.names}}, um por linha, até cem. O botão abaixo diz quantas etiquetas vai criar, por exemplo "Criar 12 etiquetas de nome". Cada etiqueta recebe as mesmas camadas, tamanho de letra e furo para chaveiro e vira um objeto próprio; elas são dispostas em fileiras abaixo da primeira, com 5 mm de espaço entre si. Um texto comum também tem a lista de nomes, mais abaixo nas configurações dele.

## Etiquetas de ícone

Uma etiqueta de ícone é a mesma etiqueta, mas com um ícone SVG em vez de letras: um coração, uma nuvem, o logotipo de um clube. O ícone em cima, por baixo dele o mesmo contorno um pouco mais largo em uma segunda cor e, no fundo, uma placa sem furos.

![Uma etiqueta de ícone: um coração em cima, uma borda mais larga em uma segunda cor e a placa com furo para chaveiro.](shot:icon-tag)

- **Uma nova etiqueta de ícone:** escolha {{ui:shape.iconTag}} na biblioteca de formas. Uma janelinha se abre: clique em {{ui:iconTag.browse}}, escolha um arquivo SVG, PNG ou JPG, confira a imagem, digite a {{ui:iconTag.width}} da etiqueta (no ponto mais largo, sem a aba para chaveiro: o ícone é calculado a partir dela) e clique em {{ui:iconTag.ok}}. A etiqueta aparece no meio da mesa, com as mesmas camadas de uma etiqueta de nome nova.
- **A partir de um corpo de esboço:** um SVG importado, ou um esboço que você desenhou, tem {{ui:nameTag.makeLayers}} no alto das configurações.

O cartão {{ui:iconTag.title}} no alto das configurações traz:

- **{{ui:iconTag.replace}}:** coloca o ícone de outro arquivo (SVG, PNG ou JPG) na etiqueta; as camadas e a largura continuam como estão.
- **{{ui:iconTag.iconWidth}}:** a largura da etiqueta pronta no ponto mais largo, sem a aba para chaveiro, em mm. O ícone e as camadas acima da inferior acompanham e ficam alinhados; uma camada mais larga deixa o ícone menor, sem alargar a etiqueta.
- **{{ui:nameTag.layers}}:** as linhas como em uma etiqueta de nome - cor, quanto passa em largura, {{ui:nameTag.corners}}, altura e {{ui:nameTag.noHoles}}, **+** e **–**, de duas a seis camadas. A linha de cima é o próprio ícone.
- **{{ui:nameTag.flush}}** e **{{ui:nameTag.flushDepth}}:** como em uma etiqueta de nome: o ícone e a borda afundam na camada de baixo e todas as cores terminam em uma única face plana.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** como em uma etiqueta de nome: texto na parte de baixo, por exemplo um número de telefone.
- **{{ui:nameTag.keyring}}:** como em uma etiqueta de nome: um furo para chaveiro atravessando todas as camadas, com uma aba de ponta arredondada na camada de baixo, para fora do ícone. {{ui:nameTag.keyringDiameter}} e {{ui:nameTag.keyringSide}} escolhem o tamanho e o lado; {{ui:nameTag.side.free}} cria uma aba avulsa, como na etiqueta de nome. A aba é feita para o contorno do ícone, então em um ícone muito recortado confira onde ela encontra a placa. {{ui:nameTag.keyringAlong}} move a aba ao longo do lado, como na etiqueta de nome.
- **{{ui:iconTag.count}}:** quantas etiquetas você quer, de 1 a 100. {{ui:iconTag.fill}} calcula quantas cabem na mesa da impressora escolhida nas configurações, enchendo a mesa quando o logotipo é pequeno. O botão abaixo cria todas elas, com 5 mm de espaço, dispostas no meio da mesa; a primeira é a própria etiqueta.

O SVG precisa de contornos fechados; um desenho feito só de linhas abertas não pode virar etiqueta. Um corpo de esboço cujo preenchimento é um traço mantém esse traço: a área da linha vira o ícone.

**Uma imagem (PNG ou JPG)** é contornada em silhueta, e a prévia mostra o contorno. Em {{ui:iconTag.part}}, você escolhe se a {{ui:iconTag.part.dark}} ou a {{ui:iconTag.part.light}} vira o ícone; no início é a parte que não é o fundo. Com fundo transparente há uma terceira opção, {{ui:iconTag.part.whole}}: tudo o que não é transparente, seja qual for a cor, como uma única forma sólida sem as linhas internas. Se a imagem não tiver transparência, a opção fica cinza. Pixels transparentes nunca fazem parte do ícone. Um SVG que contém apenas uma imagem, como o Inkscape salva um bitmap importado, é contornado do mesmo jeito. O contorno segue os pixels, então uma imagem pequena gera uma borda serrilhada: imagens com algumas centenas de pixels ou mais funcionam melhor. {{ui:iconTag.replace}} abre a mesma janela com a imagem, e ali você também escolhe a parte; um SVG desenhado vai direto para a etiqueta.

## QR codes

Um QR code transforma um texto ou um endereço web em um padrão que a câmera do celular lê: um link da sua loja em uma placa, o nome do Wi-Fi em um porta-copos, um telefone em um chaveiro.

Escolha {{ui:shape.qrCode}} na biblioteca de formas. Uma janela se abre; o cursor já está no campo de texto:

- **{{ui:qrCode.text}}:** o que o código diz. Enter cria o código, Shift+Enter começa uma nova linha. Abaixo do campo aparece quanto do espaço já foi usado; letras acentuadas e outros caracteres especiais ocupam dois bytes. Quando o texto é longo demais, o campo avisa.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q ou H. Um nível mais alto ainda consegue ser lido quando parte do código está suja ou riscada (L cerca de 7 %, M 15 %, Q 25 %, H 30 %), mas precisa de mais módulos para o mesmo texto, então cada módulo fica menor. M vem selecionado no início.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} gera apenas o código, com 4 mm de altura. {{ui:qrCode.style.raised}} coloca o código com 1 mm de altura sobre uma placa branca de 3 mm de espessura, como um conjunto de duas cores, para que uma impressão multicolorida imprima o código escuro e a placa clara. {{ui:qrCode.style.engraved}} recorta o código 1 mm para dentro da placa.
- **{{ui:qrCode.sizeBy}}:** digite a {{ui:qrCode.sizeBy.width}} do código inteiro (40 mm no início) ou o tamanho de um módulo; o outro valor aparece abaixo. Módulos abaixo de 0,8 mm exibem um aviso. Essa é uma regra prática para um bico de 0,4 mm, não uma garantia: impressora, material, cores e o próprio celular também contam.
- **{{ui:qrCode.quietZone}}:** leitores precisam de uma borda vazia com largura de quatro módulos em volta do código. Em uma placa, essa borda faz parte da placa; só a desative se a placa for ficar apoiada sobre uma superfície clara maior. O código sozinho não tem borda própria: deixe esse espaço livre em volta dele.
- **Alturas:** a altura do código ou, em uma placa, a altura do código ou profundidade da gravação, e a espessura da placa.

![A janela Código QR: o endereço digitado, embaixo o código pronto e o nível de correção de erros.](shot:qr-code)

Para um código de Wi-Fi que deixa os convidados entrarem na rede com uma leitura, digite a rede em {{ui:qrCode.text}} assim: `WIFI:T:WPA;S:name;P:password;;`, com o nome da rede depois de S: e a senha depois de P:. WPA vale também para WPA2 e WPA3; para uma rede aberta escreva `T:nopass` e deixe de fora a parte P:. Se o nome ou a senha tiver `\`, `;`, `,`, `:` ou `"`, coloque uma barra invertida antes desse caractere.

A prévia mostra o código como será construído. {{ui:qrCode.ok}} coloca o código no meio da mesa.

O código é um corpo como qualquer outro: mova, gire, redimensione (mantenha largura e profundidade iguais, senão o código fica esticado), agrupe ou transforme em buraco e agrupe em uma peça sua para gravá-lo nela. Redimensionar altera o código inteiro; cada módulo continua quadrado.

O cartão {{ui:qrCode.title}} no alto das configurações guarda o texto. Altere o texto e clique em {{ui:qrCode.regenerate}}: o código é reconstruído no mesmo lugar e com a mesma largura atual. A correção de erros, a zona de silêncio e o formato de construção continuam como foram escolhidos; para outras opções, crie um novo código pela biblioteca.

Leia o código com a câmera do celular antes de imprimir e mais uma vez depois de impresso. Escuro sobre claro funciona melhor; nem todo celular lê um código claro sobre uma placa escura.

## Letras luminosas

Com {{ui:shape.lightLetters}}, você cria as peças de um letreiro luminoso: o nome de uma loja, ABERTO para o café, o nome de uma criança acima da cama. Cada letra vira uma caixa, oca por dentro e com espaço para uma fita de LED, e uma tampa clara que vai na frente.

Escolha {{ui:shape.lightLetters}} na biblioteca de formas, digite suas palavras em {{ui:lightLetters.text}} e escolha uma fonte. Suas próprias fontes também funcionam, e Enter começa uma nova linha. A imagem mostra o letreiro aceso: os pontos são os LEDs, o cabo passa pelas aberturas entre as letras, e os traços estreitos demais para a sua fita ficam vermelhos. Um aviso abaixo diz quais são essas letras e a partir de que altura a fita cabe em todo lugar.

![A janela das letras luminosas: a palavra digitada e o letreiro aceso na imagem, com o caminho da fita de LED.](shot:light-letters)

Em vez de um texto, você pode usar um {{ui:lightLetters.source.outline}}: selecione primeiro um sólido plano, por exemplo um coração, um esboço ou um logotipo importado, e clique em {{ui:lightLetters.useSelection}}, ou escolha um arquivo SVG.

- **{{ui:lightLetters.depth}}:** os LEDs aparecem como pontos separados quando estão perto demais da tampa. Como regra prática, a tampa deve ficar pelo menos tão longe dos LEDs quanto eles ficam uns dos outros: cerca de 17 mm para 60 LEDs por metro, 8 mm para 120. Fitas COB não têm pontos visíveis e podem ficar mais perto. O aviso abaixo da imagem faz a conta para o seu letreiro.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, para que a borda dela também se ilumine, ou rente, {{ui:lightLetters.cover.in}}, com uma borda escura. Imprima-a em filamento branco ou translúcido, com 1 a 2 mm de espessura. {{ui:lightLetters.cover.fused}} é para impressoras com várias cores: a tampa e a parede saem como uma só peça, e o fundo com a fita é encaixado por trás.
- **{{ui:lightLetters.clearance}}** e **{{ui:lightLetters.grip}}:** a folga começa com a da sua impressora, assim que você a medir com o [teste de encaixe](chapter:printing). Pequenas nervuras na tampa a seguram sem cola. Imprima primeiro uma letra só: se a tampa ficar apertada demais, dê mais folga; se ficar solta, mais aperto.
- **{{ui:lightLetters.section.strip}}:** escolha a largura; a maioria tem 8 ou 10 mm. Deitada, ela ilumina a tampa diretamente, mas uma fita comum não dobra para os lados, então corte-a nas marcas onde houver curvas. {{ui:lightLetters.stripPlace.wall}}, ela segue cada curva e cabe em letras mais finas. Uma ranhura ou guias baixas podem mostrar por onde ela passa. Em uma forma larga, como um coração, ela passa em várias fileiras.
- **{{ui:lightLetters.section.mounting}}:** um furo para o cabo na primeira letra ou em todas, aberturas de uma letra para a outra, e furos de parafuso ou buracos de fechadura no fundo. Em {{ui:lightLetters.base}}, você une as letras com uma barra por trás, com uma placa que segue o contorno delas ou com um retângulo; sem isso, cada letra é um sólido separado, o que combina com letreiros maiores que a mesa de impressão.
- **Seus próprios lugares:** os pontos azuis na imagem são o furo do cabo e os furos de fixação. Arraste um para onde quiser, ou selecione-o e use as teclas de seta. Um furo do cabo arrastado para uma parede sai através dela, então o cabo também pode sair pelo lado ou por baixo. {{ui:lightLetters.addCable}} e {{ui:lightLetters.addMount}} adicionam um, um clique duplo remove um, e {{ui:lightLetters.placesReset}} deixa os lugares de novo por conta do programa.
- **{{ui:lightLetters.section.stand}}:** para um letreiro que fica em uma prateleira ou um balcão. {{ui:lightLetters.stand.each}} deixa você dispor as letras livremente, {{ui:lightLetters.stand.linked}} se encaixam pelos lados com rabos de andorinha, e {{ui:lightLetters.stand.whole}} sustenta a palavra inteira. As letras deslizam por trás em um rabo de andorinha que usa a mesma folga das tampas. A base é oca: o cabo desce pelo pé da letra e sai por um entalhe na borda inferior. Com {{ui:lightLetters.standScrews}}, ela recebe furos para ser fixada em uma tábua. A imagem pequena mostra a base de cima, e ali você também arrasta os pontos.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} deixa cada peça deitada, pronta para o fatiador. {{ui:lightLetters.layout.assembled}} mostra o letreiro pronto.

{{ui:lightLetters.ok}} constrói as peças como sólidos CAD exatos em um só conjunto. Em um arquivo 3MF ou STEP elas são sólidos separados, as caixas escuras e as tampas claras. O letreiro mantém as configurações dele: {{ui:lightLetters.edit}}, nas propriedades, abre a janela de novo e refaz o letreiro no mesmo lugar.

Algumas dicas para a montagem: uma caixa escura ou preta mantém a luz do lado de dentro, e uma fita branca sob uma tampa branca é a que mais brilha. Teste primeiro a fita e coloque-a antes de encaixar as tampas. Use apenas fitas de baixa tensão (5, 12 ou 24 V) com uma fonte de alimentação adequada, nunca a tensão da tomada em uma caixa impressa. O PLA amolece a cerca de 55 °C; para fitas potentes, uma vitrine quente ou o ar livre, PETG ou ASA é a melhor escolha.

## Suporte para tubo de LED

{{ui:shape.tubeHolder}} abre a mesma janela para um letreiro sem tampas: um canal aberto em que se encaixa um tubo de LED, aquele flexível de silicone vendido como neon flex. Em {{ui:lightLetters.form}} você troca entre os dois, então qualquer palavra pode ser feita dos dois jeitos.

Use um corpo plano, um SVG ou um texto. Uma linha que não está fechada também serve: um SVG sem preenchimento ou um esboço com {{ui:sketch.strokeOn}} ligado. {{ui:lightLetters.way}} define se o canal segue a borda da forma ou o meio dos traços.

- **{{ui:lightLetters.tubeSize}}** e **{{ui:lightLetters.proud}}:** um tubo de 12 mm de altura que fica 4 mm para fora entra 8 mm no canal.
- **{{ui:lightLetters.bend}}** e **{{ui:lightLetters.corners}}:** um tubo curvado demais dobra e fica escuro ali. O canal é arredondado para ele, ou o tubo é cortado no canto. Onde nada disso ajuda, a imagem fica vermelha, e a nota abaixo diz a partir de que tamanho o tubo cabe.
- **{{ui:lightLetters.endRoom}}** e **{{ui:lightLetters.cutStep}}:** a janela lista os pedaços a cortar, letra por letra. Um tubo não tem ramificações: onde os traços se encontram, um pedaço passa direto e o outro termina ao lado.
- **{{ui:lightLetters.tubeClearance}}** e **{{ui:lightLetters.grip}}:** imprima primeiro um pedaço curto e teste com o seu tubo; há diferenças de alguns décimos de milímetro.

Cada pedaço precisa dos seus próprios fios. Eles saem pelos furos nas pontas e são ligados atrás do letreiro. Compre primeiro o tubo: a descrição informa o tamanho, o raio de curva e onde ele pode ser cortado.

## Texto em arco

Quer que as letras não corram em linha reta, mas acompanhem a borda de uma moeda, uma tampa ou um anel? Para isso existe a opção {{ui:prop.textCurved}}.

![O texto acompanha um círculo. Todas as letras ficam apoiadas em uma linha comum.](shot:curved-text)

Assim que você ativa a opção, o texto segue ao longo do círculo. Todas as letras se apoiam na mesma linha de base, tão uniformes quanto no texto normal. Estes são os ajustes:

- **{{ui:prop.textRadius}}** (5 a 5000 mm): O raio do círculo por onde corre a linha de base das letras. As letras continuam onde estão; só a curvatura delas muda. O controle deslizante vai até 500 mm; digite valores maiores no campo.
- **{{ui:prop.textLetterWidth}}** (25 a 400 %): A largura com que cada letra é desenhada, em porcentagem da largura dela. Abaixo de 100 as letras ficam mais estreitas; acima, mais largas; a altura é mantida, e o arco que elas ocupam cresce ou encolhe junto. Útil para um texto alto e estreito em uma moeda, por exemplo. No texto reto, {{ui:prop.textStretch}} faz isso com a moldura.
- **{{ui:prop.textFullCircle}}:** Fecha o círculo: as letras são distribuídas por igual em toda a volta, de modo que o espaço entre a última e a primeira letra fica igual ao espaço entre as outras. Ideal para um anel de datas ("1 2 3 … 31"), um mostrador ou uma escala. Se o texto tiver espaços, um espaço fica também na emenda. A emenda fica no lado oposto ao meio do texto; gire o texto para movê-la. As letras mantêm o tamanho; só um texto comprido demais para o círculo é reduzido. Sem essa opção, um texto ocupa no máximo 84 % do círculo. Não funciona com {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Move o texto da parte de cima do círculo para a de baixo. As letras passam então a apontar com a parte de cima para o centro.
- **{{ui:prop.textFlipped}}:** Vira apenas as letras ao contrário, para que possam ser lidas pelo outro lado. O texto continua no mesmo lugar do círculo.

Enquanto o texto está selecionado, um círculo azul fino mostra a circunferência em que corre a linha de base, com uma pequena cruz no meio. Isso ajuda a centralizar o texto em um objeto redondo e a achar um raio adequado. Ele acompanha o raio e é só uma ajuda visual, nunca parte do modelo.

**A moldura se ajusta às letras.** O tamanho e o centro dela são os do próprio texto, então as medidas, as alças, o alinhamento e a verificação do volume de impressão se referem ao que de fato será impresso. Um texto que fecha o círculo ({{ui:prop.textFullCircle}}) mantém o centro do círculo como centro: ao centralizá-lo com um cilindro ou anel, ele fica concêntrico sobre a peça. Quando você puxa uma alça, o raio e o tamanho das letras crescem juntos, para que o texto não distorça. Textos em arco de projetos salvos anteriormente abrem com essa moldura; as letras continuam onde estavam. Qualquer outro texto em arco contorna um disco ou anel com {{ui:inspector.textCentreOnCircle}} nas configurações: apoie o texto sobre o corpo, clique nessa opção e o texto se move para que seu círculo fique centralizado naquele corpo.

> **Dica:** Na parte de cima do círculo, as letras ficam por fora da linha de base; com {{ui:prop.textInward}}, ficam por dentro, voltadas para o centro. Para que as letras caibam em um disco, o raio somado ao tamanho das letras precisa ser menor que o raio do disco.

## Texto na sua própria curva

O texto deve seguir uma onda ou o contorno de uma peça em vez de um círculo? Ative {{ui:prop.textPath}} nas configurações do texto. No início, o texto segue uma onda suave. Clique em {{ui:inspector.editTextPath}} ou dê um clique duplo no texto, e a linha abre na vista do esboço, com os outros corpos ao redor. Desenhe como quiser, com retas, arcos ou curvas, e conclua o esboço.

![Um texto que segue a sua própria linha ondulada, visto de cima, com a chave Em uma curva própria ligada nos ajustes.](shot:text-path)

- Precisa ser uma única linha, aberta ou fechada.
- O texto fica centralizado na linha e é lido da esquerda para a direita. Em uma linha fechada, ele corre por fora no sentido horário, com o meio em cima.
- **{{ui:prop.textPathUpright}}:** As letras ficam na vertical em vez de se inclinar com a linha.
- **{{ui:prop.textPathOtherSide}}:** Coloca o texto do outro lado da linha; ele então corre no sentido contrário.
- Um texto longo demais para a linha recebe letras menores. Em curvas fechadas, as letras podem se tocar ou se sobrepor; uma curva mais aberta ou mais {{ui:prop.textSpacing}} ajuda.

A linha fica no lugar quando você muda as palavras ou o tamanho das letras. Ela só aparece enquanto o texto está selecionado e nunca faz parte do modelo.

## Braille

{{ui:shape.braille}} transforma texto em pontos elevados de braille em inglês segundo a norma ISO 17049. Escolha {{ui:braille.grade1}} (padrão, letra por letra) ou {{ui:braille.grade2}} (contrações do inglês UEB, carregado sob demanda) em {{ui:braille.grade}}. Digite uma ou mais linhas em {{ui:braille.text}}: sinais de maiúscula, número, letra após dígitos e pontuação são adicionados automaticamente. Você também pode colar caracteres braille Unicode de 6 pontos (`U+2800`–`U+283F`, sendo `U+2800` uma célula vazia) diretamente em todas as opções, sozinhos ou misturados com texto comum. Padrões de 8 pontos (`U+2840`–`U+28FF`) e outros caracteres não suportados são omitidos e listados logo abaixo do campo. Um texto que já é braille em formato ASCII (BRF), como o escreve um programa de transcrição ou uma fonte braille, é inserido com {{ui:braille.gradeAscii}}: cada caractere vira uma cela e nada é traduzido.

![Uma placa braille: o texto como pontos sobre uma placa de base, com texto, grau e placa de base nos ajustes.](shot:braille)

Os padrões seguem a ISO 17049: 1,5 mm de {{ui:braille.dotDiameter}}, 0,5 mm de {{ui:braille.dotHeight}}, 2,5 mm de {{ui:braille.dotSpacing}}, 6,0 mm de {{ui:braille.cellSpacing}} e 10,0 mm de {{ui:braille.lineSpacing}}. Valores fora da faixa ISO 17049 exibem um aviso discreto sem bloquear, e {{ui:braille.resetIso}} restaura os cinco valores.

Com {{ui:braille.plate}} ligada (padrão), os pontos ficam sobre uma placa plana (2 mm de espessura e 3 mm de margem) para encaixar em um modelo como última etapa. Desligue {{ui:braille.plate}} para ter apenas os pontos sobre o plano de trabalho, prontos para unir a uma superfície.

Para proteger o padrão braille, as alças de tamanho nunca distorcem os pontos: com {{ui:braille.plate}} ligada, arrastar ou digitar largura ou profundidade altera apenas a placa naquele eixo (nunca menor que a grade de pontos, mantendo os pontos centralizados) e a alça de altura altera apenas {{ui:braille.plateThickness}}. Editar {{ui:braille.text}} mantém o tamanho personalizado da placa enquanto os pontos couberem e aumenta se necessário; alterar {{ui:braille.margin}} restaura uma borda uniforme nos quatro lados. Com {{ui:braille.plate}} desligada, nenhuma alça de tamanho é exibida. Até 1200 pontos, o corpo é um sólido CAD exato com cúpulas esféricas, permitindo exportação STEP e ferramentas de arestas diretamente.

> **Dica:** Imprima com bico de 0,4 mm e a placa deitada na mesa com os pontos voltados para cima para obter cúpulas mais limpas e legíveis ao tato.
