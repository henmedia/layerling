---
title: Texto e letras curvas
summary: Letras em relevo ou gravadas em oito tipos de letra ou num tipo de letra próprio, e se quiseres ao longo de uma curva tua ou de um arco circular, como numa moeda, numa tampa ou num anel.
---

## Adicionar texto

Escolhe {{ui:shape.text}} na biblioteca de formas e coloca-o. No campo {{ui:prop.text}} à direita, escreve o que deve dizer. As definições abaixo:

- **{{ui:prop.font}}:** Estão disponíveis oito tipos de letra: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (letras feitas de linhas retas) e japonês (Zen Maru Gothic). Um novo texto começa em Sans. Letras acentuadas como ä, ö, ü, é e o símbolo € existem em todos os tipos de letra, bem como os kana, os kanji comuns e muitos dos raros usados em nomes como 澤, 槇 e 檜: um nome japonês funciona em todos os tipos de letra e numa etiqueta de nome. As letras japonesas são descarregadas na primeira vez que um texto precisa delas (os kanji raros num segundo ficheiro, apenas quando um texto contém algum), pelo que esse texto mostra pontos de interrogação por um instante. Depois ficam guardadas no computador, passando o japonês a funcionar também offline a partir daí. O chinês também funciona: os carateres simplificados e tradicionais como 说明书 e 說明書 vêm da Resource Han Rounded, noutros ficheiros que são descarregados da mesma forma, apenas os que o texto necessita. Além disso, podes usar os teus próprios tipos de letra, vê [Os teus próprios tipos de letra](#your-own-fonts) abaixo. Para que cada texto novo comece com outro tipo de letra, mesmo um teu, escolhe-o num texto e clica em {{ui:inspector.saveDefaults}}.
Se o tipo de letra escolhido não tiver algum caráter e desenhar um ponto de interrogação no lugar, um aviso por baixo de {{ui:prop.font}} indica os carateres em falta.
- **{{ui:nameTag.letterSize}}:** O tamanho das letras na plataforma, em X e Y, vistas de cima; medido da base ao topo de uma letra maiúscula. Também aparece junto ao texto selecionado: clica nele para escreveres outro. O cursor vai até 60 mm; letras maiores, até 400 mm, podem ser digitadas.
- **{{ui:prop.height}}:** A espessura das letras, em Z: quanto sobressaem da superfície.
- **{{ui:prop.bevel}}:** Arredonda as arestas das letras para ficarem mais suaves. Com {{ui:prop.segments}} decides em quantos passos.
- **{{ui:nameTag.letterEdge}}:** arredonda ou chanfra a aresta superior das letras, como numa etiqueta de nome: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, com {{ui:nameTag.letterEdgeSize}} (0,4 mm inicialmente, no máximo tão alto quanto o texto, até 5 mm). Vai mais longe do que {{ui:prop.bevel}}, mas apenas até onde a largura dos traços permite: onde um traço é mais fino do que o dobro do tamanho, a aresta termina num topo mais estreito. A parte inferior mantém-se plana, para que letras individuais possam ser coladas depois. Num ficheiro STEP, uma aresta destas é feita de pequenas faces planas. Enquanto estiver escolhida uma aresta, esta substitui {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** aparece assim que é escolhida uma aresta: {{ui:prop.textEdgeSide.top}} (a predefinição, com a parte inferior plana como acima), {{ui:prop.textEdgeSide.bottom}} ou {{ui:prop.textEdgeSide.both}}. A parte inferior destina-se a um texto que usas como furo para cortar letras embutidas noutro corpo: um {{ui:nameTag.edge.chamfer}} tão grande quanto a profundidade do corte dá a cada letra um sulco em V, que imprime sem pontes mesmo numa parede lateral. Onde um traço é mais fino do que o dobro do tamanho, o corte fica simplesmente menos fundo, como com uma fresa em V; num texto sólido assente na base de impressão, esse traço começaria no ar, e o campo indica isso mesmo. Com {{ui:prop.textEdgeSide.both}}, cada aresta tem no máximo metade da altura do texto (ainda até 5 mm). Um arredondamento na parte inferior cria uma saliência junto à base, pelo que um {{ui:nameTag.edge.chamfer}} imprime aí de forma mais limpa. As camadas de uma etiqueta de nome mantêm a aresta no topo.
- **Comprimento:** Um texto aceita até 250 carateres. As letras mantêm o seu tamanho e a linha fica tão comprida quanto necessário; para a encurtar, diminui as letras. A opção {{ui:nameTag.letterEdge}} funciona num texto até 40 carateres, pois num texto mais longo demoraria minutos a construir.
- **Tamanho:** Defines o comprimento e a largura da linha como em qualquer forma. Arrasta as pegas ou escreve as dimensões.
- **{{ui:prop.textSpacing}}:** O espaço adicional entre as letras face ao definido pelo tipo de letra, em percentagem do tamanho da letra: 0 mantém-no tal como o tipo de letra o definiu, acima disso as letras ficam mais afastadas, abaixo (até -50) mais juntas, o que um tipo de letra próprio precisa muitas vezes. As letras mantêm o seu tamanho e a caixa acompanha a linha, tanto em texto reto como em texto curvo. O espaçamento não é aplicado a árabe e hebraico, cujas letras se ligam entre si.
- **{{ui:prop.textStretch}}:** Desativado inicialmente: as letras mantêm as suas proporções e ficam no centro da moldura, pelo que uma moldura puxada para ficar mais larga ou mais funda do que a palavra precisa permanece maior do que as letras. Se o ativares, as letras são esticadas para preencher toda a moldura em ambas as direções: uma maiúscula pode ficar mais baixa ou mais estreita, tal como no Tinkercad. Destina-se a texto reto; o texto curvo tem o seu próprio tamanho de letra.
- **{{ui:prop.textKerning}}:** Aproxima pares de letras que deixam demasiado espaço entre si, como AY, AV, LT ou To, medido a partir das formas das letras, em todos os tipos de letra, incluindo os teus. Os novos textos começam com esta opção ativada; os textos criados antes de existir têm-na desativada, para que nada se mova num projeto guardado. As letras mantêm o seu tamanho e a caixa acompanha. Funciona em texto reto e curvo, mas não em texto vertical, árabe, hebraico, japonês, chinês ou coreano.
- **{{ui:prop.textVertical}}:** Empilha as letras de cima para baixo, cada uma centrada numa linha vertical, para uma placa na ombreira de uma porta ou um nome ao longo de uma caneta. A caixa fica na vertical e as letras mantêm o seu tamanho; {{ui:prop.textSpacing}} define o intervalo entre elas. Em texto curvo, as letras formam uma coluna ao longo do lado esquerdo do círculo, cada uma direita; {{ui:prop.textInwardColumn}} coloca a coluna no lado direito.

![As definições de um texto: o próprio texto, o tipo de letra, o tamanho e a altura das letras, com mais campos abaixo.](shot:text-settings)

O texto é inicialmente um único corpo. Se quiseres tratar as letras individualmente, clica em {{ui:inspector.separateParts}}. Cada letra passa então a ser uma forma própria.

**Letras soltas numa linha:** {{ui:nameTag.letterSize}} é a altura de uma maiúscula, ao passo que as medidas no plano de trabalho são as da moldura à volta das letras. Com o mesmo tamanho, um «a» tem por isso uma moldura mais baixa do que um «b» ou um «g». Se letras que são textos separados devem condizer, seleciona-as todas e define {{ui:nameTag.letterSize}} no painel à direita, em vez de dares a mesma medida às molduras. {{ui:inspector.alignBaseline}}, no mesmo painel, coloca depois os textos selecionados na mesma linha de escrita, com a cauda do «g» por baixo. Um texto bloqueado fica onde está; se não houver, o primeiro selecionado. Faz uma fila de cada vez.

**Várias linhas:** Um texto contém uma linha. Para uma placa ou tabuleta com várias linhas, abre o cartão {{ui:textBlock.title}} abaixo das definições: escreve as linhas em {{ui:textBlock.lines}}, escolhe {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} ou {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} e {{ui:textBlock.step}} - a 80 %, cada linha é um quinto mais pequena do que a de cima. O botão transforma cada linha num texto próprio por baixo da anterior, com o tipo de letra, a altura e o preenchimento deste texto; a primeira ocupa o lugar deste texto. Depois, cada linha pode ter o seu próprio tamanho, tipo de letra ou cor. Mais rápido: [[Alt]]+[[Enter]] no campo {{ui:prop.text}} abre o cartão, com uma nova linha onde está o cursor. Uma única linha no cartão altera o próprio texto, com {{ui:textBlock.changeText}}.

As arestas do texto também podem ser chanfradas ou arredondadas, retas ou curvas, vê [Suavizar arestas e ocar corpos](chapter:edges-and-hollowing). Usa tamanhos pequenos, como 0,2 a 0,5 mm, porque os traços das letras são estreitos.

## Os teus próprios tipos de letra

A lista em {{ui:prop.font}} desenha cada tipo de letra com as suas próprias letras, usando as palavras do teu texto, para que vejas como ficará antes de escolher. Na janela abaixo, os tipos de letra mostram os seus nomes com as suas próprias letras. As teclas de setas e [[Enter]] funcionam na lista, e premir uma letra salta para o tipo de letra seguinte que começa por essa letra.

Além dos oito tipos de letra integrados, podes usar qualquer tipo de letra próprio: um ficheiro de tipo de letra do teu computador ou, no Chrome e no Edge, um tipo de letra instalado no teu computador. Escolhe {{ui:font.manage}} na parte inferior de {{ui:prop.font}}. Abre-se a janela {{ui:font.title}}.

- **{{ui:font.addFile}}** aceita um ficheiro TrueType (`.ttf`), um ficheiro OpenType (`.otf`) ou um ficheiro WOFF (`.woff`). Também podes simplesmente arrastar o ficheiro para a janela.
- **No Windows**, os tipos de letra instalados ficam na pasta Tipos de letra (`C:\Windows\Fonts`). A janela de ficheiros do navegador oculta-a. Em vez disso, abre-a no Explorador e arrasta o tipo de letra para a janela {{ui:font.title}}. Os tipos de letra instalados apenas para ti ficam em `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, que a janela de ficheiros também mostra. Num Mac, os tipos de letra ficam em `/Library/Fonts` e `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** lista os tipos de letra instalados no teu computador. Na primeira vez, o navegador pergunta se layerling os pode ler. O campo de pesquisa encontra rapidamente um tipo de letra, e um clique seleciona-o.

Se um texto estiver selecionado, recebe logo o novo tipo de letra. Caso contrário, o tipo de letra aparece em {{ui:prop.font}} no grupo {{ui:font.customGroup}}, e {{ui:font.use}} na janela aplica-o aos textos selecionados. Os tipos de letra próprios funcionam como os integrados: texto num arco circular, chanfros e arredondamentos nas arestas e a exportação STEP funcionam todos da mesma forma. As letras que faltam num tipo de letra são obtidas da Sans.

### Árabe e hebraico

O árabe, o persa, o urdu e o hebraico escrevem-se da direita para a esquerda: a primeira letra fica à direita e, num texto misto como "Name عربي", apenas a palavra árabe corre ao contrário, mantendo-se os algarismos como de costume. As letras árabes ligam-se às vizinhas como a escrita exige, e lam-alef forma uma ligadura. Isto requer um tipo de letra que contenha estas letras; os integrados não as têm. Adiciona um tipo de letra próprio, como Arial, Tahoma ou Segoe UI no Windows, ou um gratuito como Noto Naskh Arabic, Noto Sans Arabic ou Amiri. Os sinais vocálicos assentam na letra a que pertencem. Texto num arco circular, contorno, silhueta, camadas e etiquetas de nome funcionam com ele como com qualquer outro texto.

### O que funciona em cada navegador

| Navegador | Escolher um ficheiro de tipo de letra | Tipo de letra do computador |
| --- | --- | --- |
| Chrome e Edge num computador, e também a aplicação layerling instalada | sim | sim, depois de o navegador perguntar |
| Firefox | sim | não |
| Safari num Mac | sim | não |
| Tablet e telemóvel | sim, a partir dos ficheiros do dispositivo | não |

As páginas web não podem simplesmente ler os tipos de letra instalados. Apenas o Chrome e o Edge têm permissão para isso, e apenas em páginas seguras, através de `https` como em layerling.com. Quando layerling corre através de `http`, por exemplo no teu próprio servidor ou como instalação Docker na tua rede doméstica, {{ui:font.fromSystem}} não está disponível; nesse caso, arrasta o tipo de letra a partir do Explorador. Nos outros navegadores, escolhes o ficheiro de tipo de letra na pasta de tipos de letra, com o mesmo resultado. Se recusaste a pergunta no Chrome ou no Edge, volta a permiti-la nas definições do site, por trás do cadeado à esquerda do endereço.

layerling não consegue ler ficheiros WOFF2 (existe quase sempre uma versão TTF ou OTF), coleções de tipos de letra (`.ttc`, vários tipos de letra num único ficheiro) nem tipos de letra de emojis a cores. De tipos de letra muito grandes, layerling extrai 8000 carateres, primeiro os mais comuns do idioma do tipo de letra: os carateres de GB2312 de um tipo de letra chinês simplificado, os de Big5 de um tradicional e os kanji de um japonês. Um tipo de letra feito para ambos os tipos de chinês segue o idioma do navegador. Um tipo de letra variável é lido com a sua definição predefinida, normalmente o peso regular.

Alguns tipos de letra, sobretudo manuscritos e variáveis, desenham uma letra com traços que se sobrepõem. layerling une-os num único contorno limpo quando lê o tipo de letra, para que o corpo continue a ser imprimível. Essas letras passam então a ser feitas de segmentos retos muito curtos em vez de curvas; não se nota.

### Onde são guardados os tipos de letra

Um tipo de letra próprio fica guardado **neste navegador, neste computador**. Outro navegador ou outro computador não o conhece até que o adiciones lá também. Limpar os dados de sites do navegador apaga também os tipos de letra. Na janela {{ui:font.title}}, o caixote do lixo remove um tipo de letra do navegador. Os teus projetos não perdem nada com isso, como mostra a secção seguinte.

### Partilhar projetos com um tipo de letra próprio

Um projeto **não guarda o ficheiro do tipo de letra**, mas apenas os contornos de A a Z e de a a z, com base nos quais as letras são dimensionadas e espaçadas, bem como dos restantes carateres usados nos teus textos, incluindo os de passos anteriores do histórico. Se um texto disser "Café 2", as letras latinas, o é e o 2 acompanham o projeto. Isto aplica-se a todas as formas de guardar um projeto: no navegador, no teu próprio servidor, como ficheiro `.lyl` e em {{ui:myShapes.title}}.

Assim:

- **O projeto abre corretamente em qualquer lugar**, mesmo num computador sem o tipo de letra. Os textos têm o mesmo aspeto e podem ser movidos, rodados, escalados e arredondados.
- **Letras novas precisam do tipo de letra.** Se alguém sem o tipo de letra escrever uma letra que o projeto não trouxe consigo, layerling desenha-a a partir da Sans. Em {{ui:prop.font}}, o tipo de letra fica então marcado como {{ui:font.fromDesign}}. Adicionar o ficheiro do tipo de letra recupera todas as letras.
- **As exportações contêm apenas geometria.** STL, 3MF, OBJ, STEP e SVG contêm corpos e contornos, nenhum tipo de letra.
- **Versões mais antigas de layerling** ainda não suportam tipos de letra próprios e desenham esses textos em Multilanguage.

**Licenças:** Os tipos de letra estão protegidos por direitos de autor, e a respetiva licença indica o que podes fazer com eles. Os contornos das letras incorporados são aquilo que os ficheiros PDF levam consigo de um tipo de letra, e a maioria das licenças permite-o. Um projeto transporta sempre de A a Z e de a a z; um PDF costuma guardar apenas as letras que utiliza. Alguns tipos de letra comerciais, porém, proíbem partilhar sequer letras individuais. Antes de partilhares ou publicares um projeto com um tipo de letra próprio, verifica a licença desse tipo de letra. Tipos de letra gratuitos como os da Google Fonts (na maioria sob a SIL Open Font License) podem ser partilhados sem preocupações. Para uma peça impressa ou um STL exportado isso não importa: já não contêm nenhum tipo de letra, apenas geometria.

## Em relevo ou gravado

- **Em relevo:** Coloca o texto sobre a superfície e agrupa-o com o corpo. Sobressai como um relevo.
- **Gravado:** Muda o texto para {{ui:inspector.hole}}, deixa-o entrar um pouco na superfície e agrupa-o com o corpo. As letras ficam então gravadas.

Para letras numa face lateral, coloca primeiro o plano de trabalho nessa face, vê [Vista e plano de trabalho](chapter:view-and-workplane).

## Estênceis: pontes para o centro das letras

Quando cortadas através de uma placa, letras como O, A e B perdem o centro: este fica solto dentro da letra e cai. {{ui:stencilBridges.title}} segura-o à placa com pequenas pontes, como num estêncil.

![Um estêncil: pequenas pontes seguram o centro das letras B, O e A.](shot:stencil)

1. Muda o texto para {{ui:inspector.hole}}, deixa-o atravessar a placa e seleciona ambos, agrupados ou não.
2. Clica em {{ui:stencilBridges.title}} no grupo {{ui:editor.section.splitShape}} do friso, clica com o botão direito na seleção ou encontra-o com [[Ctrl]]+[[K]]. As pontes aparecem a laranja no local onde vão ficar.
3. Define {{ui:stencilBridges.width}} e {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} começa com a espessura da placa; pontes mais baixas ficam alinhadas à face inferior, a meio ou alinhadas à face superior da placa, conforme indica {{ui:stencilBridges.position}}. Num estêncil de spray, pontes no topo deixam espaço por baixo para a tinta.
4. {{ui:stencilBridges.apply}} agrupa as pontes com a placa.

Cada ponte é uma caixa normal: abre o grupo para mover uma, apagar uma ou adicionar uma tua. Se alterares o texto mais tarde, seleciona o grupo e clica novamente em {{ui:stencilBridges.title}}; novas pontes substituem as antigas. Um texto gravado que não atravesse a placa não recebe pontes, pois aí nada cai. Para um laser ou uma plotter, a exportação DXF e SVG adiciona as mesmas pontes, vê [Ficheiros, guardar e partilhar](chapter:files-and-saving).

## Contorno, silhueta e mais largo

Um texto não tem de ser construído com letras preenchidas. {{ui:prop.textFill}} nas propriedades oferece as mesmas opções que o Tinkercad:

- **{{ui:prop.textFill.filled}}:** as letras tal como são.
- **{{ui:prop.textFill.outline}}:** uma linha ao longo do contorno das letras, metade por dentro e metade por fora.
- **{{ui:prop.textFill.outer}}:** uma linha em volta do exterior das letras.
- **{{ui:prop.textFill.inner}}:** uma linha no interior das letras.
- **{{ui:prop.sketchFill.grow}}:** as letras preenchidas, mais grossas em toda a volta pela largura da linha; as letras que se tocam fundem-se numa única peça.
- **{{ui:prop.sketchFill.shrink}}:** as letras preenchidas, mais finas em toda a volta pela largura da linha, por exemplo como folga para um embutido.

Com qualquer opção que não seja {{ui:prop.textFill.filled}}, aparecem duas definições logo abaixo da lista: {{ui:prop.sketchLineWidth}} define a espessura da linha, ou quanto as letras alargam ou estreitam, e {{ui:sketch.strokeJoin}} a forma como contorna os cantos ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} ou {{ui:sketch.strokeJoin.miter}}). Por baixo, {{ui:prop.sketchSilhouette}} omite os furos em O, A ou e.

Com uma linha por fora, uma linha centrada ou {{ui:prop.sketchFill.grow}}, a caixa do texto cresce, enquanto as letras mantêm o seu tamanho. Se {{ui:prop.sketchFill.shrink}} não deixar nada das letras, um aviso abaixo de {{ui:prop.textFill}} indica-o; um texto vazio não corta nada e fica de fora da exportação. {{ui:prop.bevel}} e {{ui:prop.segments}} existem apenas para letras preenchidas.

## Camadas e placas de identificação

Uma placa de identificação para impressão multicor é um texto em camadas: as letras em cima, por baixo o mesmo texto um pouco mais largo numa segunda cor e, no fundo, uma placa sem furos numa terceira cor. O layerling cria-a num único clique:

- **Uma nova placa de identificação:** escolhe {{ui:shape.nameTag}} na biblioteca de formas e coloca-a. Mostra "Nome" em letras brancas sobre um rebordo vermelho e uma placa escura.
- **A partir de um texto:** seleciona o texto e clica em {{ui:nameTag.makeLayers}} no topo das respetivas definições.

Todas as definições da placa encontram-se no cartão {{ui:nameTag.title}}, no topo das definições:

- **{{ui:prop.text}}** e **{{ui:prop.font}}**, incluindo tipos de letra teus. A placa cresce com as palavras.
- **{{ui:nameTag.letterSize}}:** a altura das letras maiúsculas, em mm. Todas as camadas acompanham e mantêm-se alinhadas. O cursor vai até 60 mm; letras maiores, até 400 mm, podem ser digitadas.
- **{{ui:iconTag.iconWidth}}:** a largura da placa acabada no seu ponto mais largo, sem o ressalto da argola, em mm. As letras aumentam ou diminuem para corresponder; a largura extra de uma camada deixa as letras como estão. Textos em arco, esticados ou de cima para baixo não têm este campo. Uma linha mais abaixo no cartão mostra o {{ui:iconTag.finishedSize}}, já com o ressalto.
- **{{ui:nameTag.logo}}:** um logótipo de empresa ou clube ao lado das letras, por exemplo para um crachá. Clica em {{ui:nameTag.logoAdd}} e escolhe um ficheiro SVG, PNG ou JPG; uma imagem é vetorizada como na etiqueta com ícone. {{ui:nameTag.logoPlace}} coloca-o {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} ou {{ui:nameTag.logoPlace.top}} das letras, e {{ui:nameTag.logoSize}} define o seu lado mais comprido em mm. O logótipo é impresso numa só cor, tem uma linha própria sob as letras em {{ui:nameTag.layers}} e a mesma altura delas; as camadas de baixo contornam letras e logótipo juntos, e a largura final conta o logótipo. Só texto reto, não vertical nem curvo.
- **{{ui:prop.textVertical}}:** coloca a placa na vertical, com as letras umas por baixo das outras, acompanhadas por todas as camadas.
- **{{ui:nameTag.twoLines}}:** parte o nome no primeiro espaço e coloca as palavras uma por baixo da outra, cada linha centrada. As letras mantêm o tamanho; um nome de uma palavra fica numa linha. Não serve para texto em pé ou curvo.
- **{{ui:nameTag.plate}}:** transforma cada camada por baixo das letras num retângulo à volta de todo o texto e do logótipo, em vez de seguir o contorno das letras. A largura extra de uma camada define a margem e arredonda os cantos. Só texto reto.
- **{{ui:nameTag.cable}}:** um canal na parte de baixo, para encaixar a placa num cabo (USB, de rede) e ela ficar como etiqueta de cabo (Discussion #2887). {{ui:nameTag.cableDiameter}} é o do cabo, medido com paquímetro; a folga da impressora é somada. {{ui:nameTag.cableGrip}} é quanto a abertura em baixo é mais estreita que o cabo: mais segura melhor, mas é mais difícil de encaixar. O canal percorre todo o comprimento sob o meio das letras, com uma ponta de 45° em cima, por isso a placa imprime com as letras para cima sem suportes; a camada de baixo fica tão espessa quanto o canal precisa, e a linha sob o diâmetro indica a espessura e a largura da abertura. Só texto direito e não junto com texto no verso.
- **{{ui:nameTag.layers}}:** uma linha por camada, de cima para baixo. Cada linha tem a cor (clica no quadrado colorido), o quanto a camada é mais larga do que as letras, a sua altura e {{ui:nameTag.noHoles}}, que preenche os furos em letras como o O e o A. {{ui:nameTag.corners}} define como uma camada mais larga contorna os cantos das letras: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} ou {{ui:nameTag.corner.miter}}. A linha superior corresponde às próprias letras. **+** adiciona uma camada por baixo, **–** remove a camada inferior. Uma placa tem entre duas e seis camadas. O quadrado colorido abre as cores básicas por baixo da respetiva linha; {{ui:inspector.custom}} abre aí o seletor de cores do próprio navegador.
- **{{ui:nameTag.keyring}}:** acrescenta à camada inferior um ressalto reto com extremidade arredondada e um furo para a argola de porta-chaves; o ressalto cresce com o furo. Um furo de 3 mm, o valor predefinido, cria um ressalto com 6,5 mm de largura que sobressai 6,75 mm, ficando o rebordo do furo a 2 mm do rebordo da camada inferior. Escolhe o {{ui:nameTag.keyringDiameter}} e o {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} ou {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} retira o furo da placa e coloca um {{ui:nameTag.keyringTab}} próprio ao lado dela, com a cor e a altura da camada inferior: uma forma normal que moves e rodas com as respetivas pegas para onde a placa precisar. Quando estiver no sítio certo, {{ui:nameTag.keyringTabFix}} nas suas propriedades integra-o na placa mais próxima, exatamente onde está: o furo atravessa todas as camadas que alcançar, o ressalto une-se à camada inferior e ambos acompanham esse canto das letras quando as palavras ou o tamanho mudam. {{ui:nameTag.side.free}} volta a separar o ressalto no sítio onde estava, para o poderes mover de novo. O furo atravessa todas as camadas em que toca e o ressalto acompanha as alterações quando mudas as palavras, o tamanho das letras ou o tipo de letra. {{ui:nameTag.keyringAlong}} move o ressalto para cima ou para baixo ao longo do respetivo lado (no topo: para a esquerda ou para a direita), até ao limite desse lado; 0 é o meio. Usa-o quando o meio do lado coincidir com um espaço vazio, como junto a um J, e move o ressalto para a parte da letra que se projeta para fora. {{ui:nameTag.keyring2}} adiciona uma segunda patilha com furo noutro lado para pendurar a placa pelas duas extremidades; começa no lado oposto e tem o seu próprio {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} e {{ui:nameTag.keyringAlong}}. As duas patilhas também podem ficar no mesmo lado, por exemplo em cima: escolhe o mesmo {{ui:nameTag.keyringSide}} para o segundo furo, e a primeira patilha vai para o início do lado e a segunda para o fim, ficando a placa pendurada direita; os controlos {{ui:nameTag.keyringAlong}} param onde as duas patilhas se tocariam.
- **{{ui:nameTag.letterEdge}}:** arredonda ou chanfra a aresta superior das letras na camada superior, para dar acabamento à placa impressa: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, com a {{ui:nameTag.letterEdgeSize}} (0,4 mm de início, no máximo igual à altura da camada, até 5 mm). Funciona com qualquer tipo de letra, num texto até 40 carateres. A aresta faz parte da malha das letras, pelo que a ferramenta de arestas trata esse texto como uma malha, o que é pesado para letras tão finas; escolhe antes a aresta aqui. Num ficheiro STEP, é feita de pequenas faces planas.
- **{{ui:nameTag.flush}}:** embute as letras e o rebordo na camada inferior, para que todas as cores terminem numa única face plana; imprime a placa com a face voltada para baixo na plataforma. A camada inferior funciona como suporte: a sua altura é a espessura de toda a placa. {{ui:nameTag.flushDepth}} define a profundidade a que descem as camadas acima dela, no conjunto, 0,8 mm de início, o que chega para a maioria dos PLA; um filamento mais translúcido (PETG, alguns brancos) precisa de mais, por isso imprime um teste. Enquanto esta opção estiver ativa, as alturas das camadas superiores ficam a cinzento.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** o seletor no topo do cartão. {{ui:tagBack.back}} coloca texto na face inferior, como um número de telefone ou um endereço de e-mail para um porta-chaves perdido: Enter inicia uma nova linha, as linhas ficam centradas e {{ui:tagBack.size}}, {{ui:tagBack.depth}} e {{ui:tagBack.fill}} definem o seu aspeto. As letras ficam rebaixadas na camada inferior, espelhadas para se lerem no sentido correto quando virares a placa lateralmente, e ao escolher {{ui:tagBack.back}} a placa é mostrada virada ao contrário no seu lugar, enquanto a plataforma e a vista se mantêm como estão. Com {{ui:tagBack.fill}}, uma peça própria nessa cor preenche-as até ficarem ao nível da face; num ficheiro 3MF é uma peça e cor próprias. Uma única linha mantém-se exatamente no meio; duas ou mais linhas que não caibam aí são deslocadas para cima ou para baixo. Se mesmo assim não couber, as letras são reduzidas, até 2,5 mm, e o cartão indica com que altura; {{ui:tagBack.size}} passa então a ser a altura máxima. Só o que não couber mesmo a 2,5 mm é cortado a 1 mm da margem, e o cartão avisa disso. Em {{ui:tagBack.font}}, o verso pode ter um tipo de letra próprio; o verso de uma placa de identificação usa o tipo de letra da placa, a menos que escolhas outro ({{ui:tagBack.fontSame}} é a primeira opção). Um tipo de letra simples no verso ajuda quando um tipo de letra manuscrito torna um endereço de e-mail demasiado largo. O texto em arco não tem verso.

![Uma etiqueta com o nome em duas linhas sobre uma placa retangular, e ao lado as definições do cartão Etiqueta de nome.](shot:name-tag-plate)

![Uma placa de identificação virada ao contrário: o separador Verso do cartão com um número de telefone e um endereço de e-mail, e o texto rebaixado na face inferior.](shot:name-tag-back)

![Uma placa de identificação virada ao contrário: o canal para o cabo percorre todo o comprimento da face inferior; o interruptor Canal para cabo e o diâmetro do cabo estão no cartão à direita.](shot:name-tag-cable)

Cada alteração aparece de imediato. A placa é um conjunto: move-se como uma só peça e cada camada continua a ser um corpo independente com a sua própria cor, tal como um slicer precisa para uma impressão multicor. Para arredondar ou chanfrar as arestas de uma camada, clica em {{ui:group.editBundle}} e escolhe a camada; consulta [Quebrar arestas e esvaziar corpos](chapter:edges-and-hollowing).

### Várias placas de identificação de uma só vez

Escreve os nomes em {{ui:textLayers.names}}, um por linha, até cem. O botão por baixo indica quantas placas vai criar, por exemplo "Criar 12 placas de identificação". Cada placa recebe as mesmas camadas, tamanho das letras e furo para argola, ficando como um objeto independente; são dispostas em filas abaixo da primeira, com 5 mm de intervalo. Um texto simples também tem a lista de nomes, mais abaixo nas suas definições.

## Placas com ícone

Uma placa com ícone é a mesma placa, mas com um ícone SVG em vez de letras: um coração, uma nuvem, o logótipo de um clube. O ícone em cima, por baixo o mesmo contorno um pouco mais largo numa segunda cor e, no fundo, uma placa sem furos.

![Uma placa com ícone: um coração em cima, um rebordo mais largo numa segunda cor e a placa com furo para porta-chaves.](shot:icon-tag)

- **Uma nova placa com ícone:** escolhe {{ui:shape.iconTag}} na biblioteca de formas. Abre-se uma pequena janela: clica em {{ui:iconTag.browse}}, escolhe um ficheiro SVG, PNG ou JPG, verifica a imagem, escreve a {{ui:iconTag.width}} da placa (no ponto mais largo, sem o ressalto da argola: o ícone é calculado a partir daí) e clica em {{ui:iconTag.ok}}. A placa fica no meio da plataforma, com as mesmas camadas de uma nova placa de identificação.
- **A partir de um corpo de esboço:** um SVG importado, ou um esboço que desenhaste, tem {{ui:nameTag.makeLayers}} no topo das respetivas definições.

O cartão {{ui:iconTag.title}} no topo das definições contém:

- **{{ui:iconTag.replace}}:** coloca o ícone de outro ficheiro (SVG, PNG ou JPG) na placa; as camadas e a largura mantêm-se como estão.
- **{{ui:iconTag.iconWidth}}:** a largura da placa acabada no seu ponto mais largo, sem o ressalto da argola, em mm. O ícone e as camadas acima da inferior acompanham e mantêm-se alinhados; uma camada mais larga torna o ícone mais pequeno, e não a placa mais larga.
- **{{ui:nameTag.layers}}:** as linhas como numa placa de identificação — cor, alargamento, {{ui:nameTag.corners}}, altura e {{ui:nameTag.noHoles}}, **+** e **–**, entre duas e seis camadas. A linha superior é o próprio ícone.
- **{{ui:nameTag.flush}}** e **{{ui:nameTag.flushDepth}}:** como numa placa de identificação: o ícone e o rebordo ficam embutidos na camada inferior e todas as cores terminam numa única face plana.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** como numa placa de identificação: texto na face inferior, por exemplo um número de telefone.
- **{{ui:nameTag.keyring}}:** como numa placa de identificação: um furo para a argola de porta-chaves através de todas as camadas, com um ressalto de extremidade arredondada na camada inferior, para lá do ícone. {{ui:nameTag.keyringDiameter}} e {{ui:nameTag.keyringSide}} escolhem o tamanho e a posição; {{ui:nameTag.side.free}} cria um ressalto próprio, como numa placa de identificação. O ressalto é criado para o contorno do ícone, pelo que num ícone muito recortado convém verificar onde se liga à placa. {{ui:nameTag.keyringAlong}} move o ressalto ao longo do respetivo lado, como na placa de identificação.
- **{{ui:iconTag.count}}:** quantas placas queres, de 1 a 100. {{ui:iconTag.fill}} calcula o número a partir da plataforma da impressora escolhida nas definições, preenchendo a plataforma toda no caso de logótipos pequenos. O botão por baixo cria-as com 5 mm de intervalo, dispostas no centro da plataforma; a primeira é a própria placa.

O SVG precisa de contornos fechados; um desenho composto apenas por linhas abertas não pode tornar-se uma placa. Um corpo de esboço cujo preenchimento seja uma linha mantém-na: a área dessa linha passa a ser o ícone.

**Uma imagem (PNG ou JPG)** é vetorizada num contorno, e a pré-visualização mostra esse contorno. Em {{ui:iconTag.part}} escolhes se a {{ui:iconTag.part.dark}} ou a {{ui:iconTag.part.light}} se torna o ícone; inicialmente, é a parte que não corresponde ao fundo. Com um fundo transparente há uma terceira opção, {{ui:iconTag.part.whole}}: tudo o que não é transparente, seja qual for a cor, como uma única forma sólida sem as linhas interiores. Se a imagem não tiver transparência, a opção fica a cinzento. Os píxeis transparentes nunca pertencem ao ícone. Um SVG que contenha apenas uma imagem, tal como o Inkscape guarda um bitmap importado, é vetorizado da mesma forma. O contorno segue os píxeis, pelo que uma imagem pequena dá um rebordo serrilhado: imagens com algumas centenas de píxeis ou mais funcionam melhor. {{ui:iconTag.replace}} abre a mesma janela com a imagem, onde também escolhes a parte; um SVG desenhado vai logo para a placa.

## Códigos QR

Um código QR transforma um texto ou um endereço Web num padrão que a câmara de um telemóvel lê: uma ligação para a tua loja numa placa, o nome do Wi-Fi numa base para copos, um número de telefone num porta-chaves.

Escolhe {{ui:shape.qrCode}} na biblioteca de formas. Abre-se uma janela com o cursor já no campo de texto:

- **{{ui:qrCode.text}}:** o conteúdo do código. Enter cria o código, Shift+Enter inicia uma nova linha. Por baixo do campo vês quanto espaço está ocupado; letras acentuadas e outros carateres especiais ocupam dois bytes. Quando o texto é demasiado longo, o campo avisa.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q ou H. Um nível mais elevado continua a poder ser lido mesmo quando parte do código está suja ou riscada (L cerca de 7 %, M 15 %, Q 25 %, H 30 %), mas precisa de mais módulos para o mesmo texto, pelo que cada módulo fica mais pequeno. De início vem escolhido M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} cria apenas o código, com 4 mm de altura. {{ui:qrCode.style.raised}} coloca-o com 1 mm de altura sobre uma placa branca com 3 mm de espessura, como um conjunto de duas cores, para que uma impressão multicor imprima o código escuro e a placa clara. {{ui:qrCode.style.engraved}} grava o código com 1 mm de profundidade na placa.
- **{{ui:qrCode.sizeBy}}:** escreve a {{ui:qrCode.sizeBy.width}} de todo o código (40 mm de início) ou o tamanho de um módulo; o outro valor é mostrado por baixo. Módulos abaixo de 0,8 mm mostram um aviso. É uma regra prática para um bocal de 0,4 mm, não uma garantia: a impressora, o material, as cores e o telemóvel também influenciam.
- **{{ui:qrCode.quietZone}}:** os leitores precisam de uma margem vazia com quatro módulos de largura à volta do código. Numa placa, a margem faz parte da placa; desativa-a apenas se a placa assentar numa superfície clara maior. O código sozinho não tem margem própria: deixa esse espaço livre à volta dele.
- **Alturas:** a altura do código ou, numa placa, a altura do código ou a profundidade da gravação, bem como a espessura da placa.

![A janela Código QR: o endereço escrito, por baixo o código pronto e o nível de correção de erros.](shot:qr-code)

Para um código de Wi-Fi que permite aos convidados entrar na rede com uma leitura, escreve a rede em {{ui:qrCode.text}} assim: `WIFI:T:WPA;S:name;P:password;;`, com o nome da rede depois de S: e a palavra-passe depois de P:. WPA vale também para WPA2 e WPA3; para uma rede aberta escreve `T:nopass` e omite a parte P:. Se o nome ou a palavra-passe contiver `\`, `;`, `,`, `:` ou `"`, coloca uma barra invertida antes desse caráter.

A pré-visualização mostra o código tal como será criado. {{ui:qrCode.ok}} coloca-o no meio da plataforma.

O código é um corpo como qualquer outro: move-o, roda-o, redimensiona-o (mantém a largura e a profundidade iguais, caso contrário o código fica esticado), agrupa-o ou transforma-o em furo e agrupa-o numa peça tua para o gravar aí. Ao redimensioná-lo, todo o código muda de escala; cada módulo mantém-se quadrado.

O cartão {{ui:qrCode.title}} no topo das definições contém o texto. Altera-o e clica em {{ui:qrCode.regenerate}}: o código é criado novamente no mesmo sítio e com a largura atual. A correção de erros, a zona livre e o estilo mantêm-se como foram escolhidos; para outras opções, cria um novo código a partir da biblioteca.

Lê o código com o telemóvel antes de imprimir e mais uma vez depois de imprimir. Escuro sobre claro lê-se melhor; nem todos os telemóveis conseguem ler um código claro sobre uma placa escura.

## Letras luminosas

Com {{ui:shape.lightLetters}} crias as peças de um letreiro luminoso: o nome de uma loja, ABERTO para o café, o nome de uma criança por cima da cama. Cada letra torna-se uma caixa, oca por dentro e com espaço para uma fita LED, e uma tampa clara que fica à frente.

Escolhe {{ui:shape.lightLetters}} na biblioteca de formas, escreve as tuas palavras em {{ui:lightLetters.text}} e escolhe um tipo de letra. Os teus próprios tipos de letra também funcionam, e Enter começa uma nova linha. A imagem mostra o letreiro aceso: os pontos são os LEDs, o cabo passa pelas aberturas entre as letras, e os traços demasiado estreitos para a tua fita ficam vermelhos. Uma nota por baixo diz quais são essas letras e a partir de que altura a fita cabe em todo o lado.

![A janela das letras luminosas: a palavra escrita e o letreiro aceso na imagem, com o percurso da sua fita LED.](shot:light-letters)

Em vez de um texto, podes usar um {{ui:lightLetters.source.outline}}: seleciona primeiro um sólido plano, por exemplo um coração, um esboço ou um logótipo importado, e clica em {{ui:lightLetters.useSelection}}, ou escolhe um ficheiro SVG.

- **{{ui:lightLetters.depth}}:** os LEDs veem-se como pontos separados quando estão demasiado perto da tampa. Como regra prática, a tampa deve ficar pelo menos tão longe dos LEDs como eles ficam uns dos outros: cerca de 17 mm para 60 LEDs por metro, 8 mm para 120. As fitas COB não têm pontos visíveis e podem ficar mais perto. A nota por baixo da imagem faz as contas para o teu letreiro.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, para que a sua borda também se ilumine, ou à face, {{ui:lightLetters.cover.in}}, com uma moldura escura. Imprime-a em filamento branco ou translúcido, com 1 a 2 mm de espessura. {{ui:lightLetters.cover.fused}} é para impressoras com várias cores: a tampa e a parede saem como uma só peça, e o fundo com a fita encaixa à pressão por trás.
- **{{ui:lightLetters.clearance}}** e **{{ui:lightLetters.grip}}:** a folga parte da folga da tua impressora, assim que a tiveres medido com o [teste de encaixe](chapter:printing). Pequenas nervuras na tampa seguram-na sem cola. Imprime primeiro só uma letra: se a tampa ficar demasiado apertada, dá-lhe mais folga; se ficar solta, mais aperto.
- **{{ui:lightLetters.section.strip}}:** escolhe a largura; a maioria tem 8 ou 10 mm. Deitada, ilumina a tampa diretamente, mas uma fita normal não dobra para os lados, por isso corta-a pelas marcas nas curvas. {{ui:lightLetters.stripPlace.wall}}, segue cada curva e cabe em letras mais finas. Uma ranhura ou guias baixas podem mostrar por onde passa. Numa forma larga, como um coração, passa em várias filas.
- **{{ui:lightLetters.section.mounting}}:** um furo para o cabo na primeira letra ou em todas, aberturas de letra para letra, e furos de parafuso ou buracos de fechadura no fundo. Em {{ui:lightLetters.base}} unes as letras com uma barra por trás, com uma placa que segue o contorno delas ou com um retângulo; sem isso, cada letra é um sólido separado, o que é ideal para letreiros maiores do que a base de impressão.
- **Os teus próprios lugares:** os pontos azuis na imagem são o furo do cabo e os furos de fixação. Arrasta um para onde quiseres, ou seleciona-o e usa as teclas de seta. Um furo do cabo arrastado para uma parede sai através dela, por isso o cabo também pode sair pelo lado ou por baixo. {{ui:lightLetters.addCable}} e {{ui:lightLetters.addMount}} adicionam um, um duplo clique remove um, e {{ui:lightLetters.placesReset}} deixa de novo os lugares ao programa.
- **{{ui:lightLetters.section.stand}}:** para um letreiro que fica numa prateleira ou num balcão. {{ui:lightLetters.stand.each}} deixa-te dispor as letras livremente, {{ui:lightLetters.stand.linked}} encaixam pelos lados com caudas de andorinha, e {{ui:lightLetters.stand.whole}} suporta a palavra inteira. As letras deslizam por trás numa cauda de andorinha que usa a mesma folga das tampas. A base é oca: o cabo desce pelo pé da letra e sai por um entalhe no rebordo inferior. Com {{ui:lightLetters.standScrews}}, recebe furos para a fixar a uma tábua. A imagem pequena mostra-a de cima, e também aí arrastas os pontos.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} deixa cada peça deitada, pronta para o fatiador. {{ui:lightLetters.layout.assembled}} mostra o letreiro acabado.

{{ui:lightLetters.ok}} cria as peças como sólidos CAD exatos num só conjunto. Num ficheiro 3MF ou STEP são sólidos separados, as caixas escuras e as tampas claras. O letreiro mantém as suas definições: {{ui:lightLetters.edit}}, nas propriedades, volta a abrir a janela e cria o letreiro de novo no mesmo sítio.

Algumas dicas para a montagem: uma caixa escura ou preta mantém a luz lá dentro, e uma fita branca por baixo de uma tampa branca é a que mais brilha. Experimenta primeiro a fita e coloca-a antes de encaixares as tampas. Usa apenas fitas de baixa tensão (5, 12 ou 24 V) com uma fonte de alimentação adequada, nunca a tensão da rede elétrica numa caixa impressa. O PLA amolece a cerca de 55 °C; para fitas potentes, uma montra quente ou o exterior, o PETG ou o ASA é a melhor escolha.

## Suporte para tubo LED

{{ui:shape.tubeHolder}} abre a mesma janela para um letreiro sem tampas: um canal aberto onde se encaixa um tubo LED, o flexível de silicone vendido como néon flex. Em {{ui:lightLetters.form}} alternas entre os dois, por isso qualquer palavra se pode fazer das duas maneiras.

Usa um corpo plano, um SVG ou um texto. Uma linha que não esteja fechada também serve: um SVG sem preenchimento ou um esboço com {{ui:sketch.strokeOn}} ligado. {{ui:lightLetters.way}} define se o canal segue a borda da forma ou o meio dos traços.

- **{{ui:lightLetters.tubeSize}}** e **{{ui:lightLetters.proud}}:** um tubo com 12 mm de altura que fica 4 mm de fora entra 8 mm no canal.
- **{{ui:lightLetters.bend}}** e **{{ui:lightLetters.corners}}:** um tubo demasiado curvado dobra e fica escuro nesse ponto. O canal é arredondado para ele, ou o tubo é cortado no canto. Onde nada disso ajuda, a imagem está a vermelho, e a nota por baixo diz a partir de que tamanho o tubo cabe.
- **{{ui:lightLetters.endRoom}}** e **{{ui:lightLetters.cutStep}}:** a janela lista os pedaços a cortar, letra a letra. Um tubo não tem ramificações: onde os traços se encontram, um pedaço segue em frente e o outro termina ao lado.
- **{{ui:lightLetters.tubeClearance}}** e **{{ui:lightLetters.grip}}:** imprime primeiro um pedaço curto e experimenta com o teu tubo; há diferenças de alguns décimos de milímetro.

Cada pedaço precisa dos seus próprios fios. Saem pelos furos nas pontas e ligam-se atrás do letreiro. Compra primeiro o tubo: a descrição indica o tamanho, o raio de curvatura e onde se pode cortar.

## Texto num arco circular

Queres que o texto não siga a direito, mas acompanhe o rebordo de uma moeda, de uma tampa ou de um anel? Para isso existe a definição {{ui:prop.textCurved}}.

![O texto segue um círculo. Todas as letras assentam numa linha comum.](shot:curved-text)

Assim que a ativas, o texto acompanha o círculo. Todas as letras assentam na mesma linha de base, de forma tão uniforme como num texto normal. Existem cinco definições:

- **{{ui:prop.textRadius}}** (5 a 5000 mm): o raio do círculo sobre o qual assenta a linha de base das letras. As letras mantêm-se onde estão; apenas a curvatura muda. O cursor vai até 500 mm; os valores maiores escrevem-se no campo.
- **{{ui:prop.textLetterWidth}}** (25 a 400 %): a largura com que cada letra é desenhada, em percentagem da sua largura original. Abaixo de 100, as letras ficam mais estreitas; acima, mais largas; a altura mantém-se e o arco que ocupam aumenta ou diminui com elas. Útil, por exemplo, para um texto alto e estreito numa moeda. Em texto reto, {{ui:prop.textStretch}} faz isto com a moldura.
- **{{ui:prop.textFullCircle}}:** fecha o círculo: as letras ficam distribuídas uniformemente a toda a volta, de modo que o espaço entre a última letra e a primeira seja igual ao espaço entre as restantes. Para um anel de datas ("1 2 3 … 31"), um mostrador ou uma escala. Se o texto tiver espaços, também fica um espaço na junção. A junção fica do lado oposto ao centro do texto; roda o texto para a mover. As letras mantêm o seu tamanho; apenas um texto demasiado comprido para o círculo é reduzido. Sem esta opção, o texto ocupa no máximo 84 % do círculo. Não funciona com {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** passa o texto da parte superior do círculo para a parte inferior. As letras passam então a apontar com o topo para o centro.
- **{{ui:prop.textFlipped}}:** vira apenas as letras ao contrário para que possas lê-las do outro lado. O texto mantém-se no seu lugar sobre o círculo.

Enquanto o texto está selecionado, um círculo azul fino mostra a circunferência em que corre a linha de base, com uma pequena cruz no meio. Ajuda a centrar o texto num objeto redondo e a encontrar um raio adequado. Acompanha o raio e é apenas uma ajuda visual, nunca parte do modelo.

**A caixa ajusta-se às letras.** O tamanho e o centro passam a ser os do próprio texto, pelo que as medidas, as pegas, o alinhamento e a verificação face ao volume de impressão da impressora referem-se todos ao que vai ser impresso. Um texto que fecha o círculo ({{ui:prop.textFullCircle}}) mantém o centro do círculo como o seu centro: alinhado ao centro com um cilindro ou um anel, fica concêntrico com ele. Quando puxas uma pega, o raio e o tamanho das letras aumentam em conjunto, para que o texto não fique distorcido. Textos em arco de projetos guardados anteriormente abrem já com esta caixa; as letras mantêm-se onde estavam. Qualquer outro texto em arco contorna um disco ou anel com {{ui:inspector.textCentreOnCircle}} nas suas definições: pousa o texto sobre o corpo, clica na opção e o texto move-se para que o respetivo círculo fique centrado nesse corpo.

> **Dica:** Na parte superior do círculo, as letras ficam do lado de fora da linha de base; com {{ui:prop.textInward}}, ficam do lado de dentro, com o topo virado para o centro. Para que o texto caiba num disco, o raio somado ao tamanho das letras deve ser inferior ao raio do disco.

## Texto na tua própria curva

O texto deve seguir uma onda ou o contorno de uma peça em vez de um círculo? Ativa {{ui:prop.textPath}} nas definições do texto. No início, o texto segue uma onda suave. Clica em {{ui:inspector.editTextPath}} ou faz duplo clique no texto, e a linha abre na vista de esboço, com os outros corpos à volta. Desenha-a como quiseres, com retas, arcos ou curvas, e conclui o esboço.

![Um texto que segue a sua própria linha ondulada, visto de cima, com o interruptor Numa curva própria ligado nas definições.](shot:text-path)

- Tem de ser uma única linha, aberta ou fechada.
- O texto fica centrado na linha e lê-se da esquerda para a direita. Numa linha fechada, corre por fora no sentido dos ponteiros do relógio, com o meio em cima.
- **{{ui:prop.textPathUpright}}:** As letras ficam na vertical em vez de se inclinarem com a linha.
- **{{ui:prop.textPathOtherSide}}:** Coloca o texto do outro lado da linha; corre então no sentido contrário.
- Um texto demasiado longo para a linha recebe letras mais pequenas. Em curvas apertadas, as letras podem tocar-se ou sobrepor-se; uma curva mais larga ou mais {{ui:prop.textSpacing}} ajuda.

A linha fica no lugar quando mudas as palavras ou o tamanho das letras. Só se vê enquanto o texto está selecionado e nunca faz parte do modelo.

## Braille

{{ui:shape.braille}} transforma texto em pontos em relevo de braille em inglês segundo a norma ISO 17049. Escolhe {{ui:braille.grade1}} (predefinição, letra a letra) ou {{ui:braille.grade2}} (contrações do inglês UEB, carregado quando necessário) em {{ui:braille.grade}}. Escreve uma ou mais linhas em {{ui:braille.text}}: sinais de maiúscula, número, letra após algarismos e pontuação são adicionados automaticamente. Também podes colar carateres braille Unicode de 6 pontos (`U+2800`–`U+283F`, sendo `U+2800` uma célula vazia) diretamente em todas as opções, isolados ou misturados com texto normal. Padrões de 8 pontos (`U+2840`–`U+28FF`) e outros carateres não suportados são omitidos e indicados logo abaixo do campo. Um texto que já é braille em formato ASCII (BRF), tal como o escreve um programa de transcrição ou um tipo de letra braille, introduz-se com {{ui:braille.gradeAscii}}: cada caráter torna-se uma célula e nada é traduzido.

![Uma placa braille: o texto como pontos sobre uma placa de base, com texto, grau e placa de base nas definições.](shot:braille)

As medidas começam nos valores ISO 17049: 1,5 mm de {{ui:braille.dotDiameter}}, 0,5 mm de {{ui:braille.dotHeight}}, 2,5 mm de {{ui:braille.dotSpacing}}, 6,0 mm de {{ui:braille.cellSpacing}} e 10,0 mm de {{ui:braille.lineSpacing}}. Um valor fora do intervalo ISO 17049 mostra uma nota discreta sem bloquear, e {{ui:braille.resetIso}} repõe os cinco valores.

Com {{ui:braille.plate}} ativa (predefinição), os pontos assentam numa placa plana (2 mm de espessura, 3 mm de margem) pronta a aplicar num modelo no passo final. Desliga {{ui:braille.plate}} para obter apenas os pontos no plano de trabalho e agrupá-los com uma superfície.

Para proteger a norma braille, as pegas de tamanho nunca distorcem os pontos: com {{ui:braille.plate}} ativa, arrastar ou introduzir largura ou profundidade altera apenas a placa nesse eixo (nunca menor que a grelha de pontos, com os pontos centrados) e a pega de altura altera apenas {{ui:braille.plateThickness}}. Editar {{ui:braille.text}} mantém o tamanho personalizado da placa enquanto os pontos couberem e alarga-o se necessário; alterar {{ui:braille.margin}} repõe uma borda uniforme nos quatro lados. Com {{ui:braille.plate}} desativada, não são mostradas pegas de tamanho. Até 1200 pontos, o corpo é um sólido CAD exato com cúpulas esféricas, pelo que a exportação STEP e as ferramentas de arestas funcionam diretamente.

> **Dica:** Imprime com um bico de 0,4 mm e a placa pousada de plano na base com os pontos virados para cima para obter cúpulas mais suaves e legíveis.
