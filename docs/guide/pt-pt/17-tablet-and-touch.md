---
title: Tablet e toque
summary: Trabalhar com os dedos ou com uma caneta: selecionar vários corpos, rodar e ampliar a vista, o menu de pressão longa e o que importa saber num iPad.
---

## Dedos e caneta

O layerling funciona no navegador de um tablet e também como aplicação a partir do ecrã principal. Um dedo faz o mesmo que o botão esquerdo do rato. Três elementos que um tablet não tem — o botão direito do rato, a tecla Shift e a roda — funcionam de forma própria:

| Queres | Num tablet |
| --- | --- |
| Selecionar um corpo | Toca nele. |
| Selecionar vários corpos | Toca num corpo: aparece um botão redondo no canto inferior esquerdo. Toca nele e cada corpo seguinte em que tocares junta-se à seleção; um toque num corpo já selecionado volta a retirá-lo. Um toque num espaço vazio não altera nada; um segundo toque no botão termina o modo e limpa a seleção. Ou mantém um dedo parado durante meio segundo, escolhe {{ui:contextMenu.selectMultiple}} e depois toca num corpo após o outro. |
| Selecionar todos os corpos | Mantém um dedo parado num espaço vazio durante meio segundo e escolhe {{ui:contextMenu.selectAll}}. |
| Abrir o menu do clique direito | Mantém um dedo parado num corpo ou num espaço vazio durante meio segundo. |
| Mover um corpo | Arrasta-o. |
| Redimensionar, rodar ou elevar um corpo | Arrasta as respetivas pegas, os pequenos quadrados e setas à sua volta. Um dedo alcança-as mesmo um pouco ao lado. |
| Rodar a vista | Um dedo num espaço vazio, ou arrasta o cubo de vista. |
| Ampliar ou reduzir a vista | Dois dedos: afasta-os para aproximar, junta-os para afastar. |
| Mover a vista | Desliza dois dedos em conjunto. |
| Limpar a seleção | Toca num espaço vazio. Não funciona enquanto {{ui:camera.touchRotate}} estiver ativo, pois aí um dedo roda a vista; e em {{ui:contextMenu.selectMultiple}}, o primeiro toque num espaço vazio apenas termina o modo e mantém a seleção como está, sendo o seguinte que a limpa. Quando as propriedades estão fixadas ({{ui:inspector.keepOpen}}), tocar num espaço vazio mantém a seleção até as desafixares. |

## Selecionar vários corpos

Sem tecla Shift, {{ui:contextMenu.selectMultiple}} no menu de pressão longa faz o mesmo que Shift+clique num computador. Enquanto está ativo, uma mensagem indica-o e cada toque num corpo adiciona-o à seleção ou volta a retirá-lo. Um toque num espaço vazio, ou [[Esc]] num teclado, termina o modo e deixa a seleção tal como está. Entretanto, um dedo num espaço vazio continua a rodar a vista. Depois, {{ui:editor.tool.group}}, {{ui:editor.tool.align}} ou uma deslocação aplicam-se a todos os corpos que escolheste.

O mesmo menu inclui {{ui:contextMenu.carry}}, o equivalente à tecla [[C]] para um ecrã tátil. A seleção passa a acompanhar o dedo sobre as faces de outros corpos; um toque pousa-a na face em que tocares, mesmo que seja inclinada, e basta o primeiro toque. Esta entrada do menu também pode ser encontrada procurando por "pousar" ou "percorrer" (na pesquisa de comandos, [[Ctrl]]+[[K]] num teclado).

## Rodar e ampliar a vista

Um dedo num espaço vazio roda a vista; dois dedos ampliam-na e movem-na. Um dedo que comece sobre um corpo atua sobre o corpo, e não sobre a vista. Se preferires que rode a vista, ativa {{ui:camera.touchRotate}} na barra de vistas: um dedo passa a rodar a vista em vez de selecionar, onde quer que comece. Este botão só aparece num dispositivo com ecrã tátil.

O cubo de vista no canto superior esquerdo roda a vista quando o arrastas, e um toque num dos seus lados, cantos ou arestas salta diretamente para essa vista. Consulta [Vista e plano de trabalho](chapter:view-and-workplane).

## Pegas, pontos pequenos e caneta

A ponta de um dedo tapa o ponto onde aponta. O layerling permite que um dedo alcance pegas, pontos, linhas e arestas a uma distância ligeiramente maior do que um ponteiro do rato, mas uma caneta é mais precisa. Isto aplica-se a uma caneta que o tablet reconheça como caneta, como um Apple Pencil ou uma S Pen. Uma caneta simples com ponta de borracha conta como um dedo para o ecrã e não tem mais precisão do que um dedo, pelo que deves trabalhar com ela como com um dedo. Um Apple Pencil que paire sobre o ecrã num iPad também mostra o nome de um controlo após um instante, num pequeno balão, tal como o ponteiro do rato faz com uma dica. Esse tipo de caneta só agarra as pegas de uma seleção exatamente onde estão, como um rato, e não à distância de um dedo. Com um dedo ou uma caneta, um controlo deslizante só se move quando seguras no seu manípulo e o arrastas para os lados: um deslize que comece noutro ponto da barra faz deslocar o painel e deixa o valor como está.

À volta de uma seleção, as pegas de tamanho, as setas de rotação e as setas de deslocação ficam muito próximas, pelo que um dedo acerta facilmente na errada. O botão com a mão a apontar na barra de vistas escolhe o que um dedo pode fazer: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} ou {{ui:camera.touchHandles.off}}, alternando de uma opção para a seguinte a cada toque. As restantes pegas ficam ocultas; quando definido para o tamanho ou para rodar, um dedo sobre o corpo apenas o seleciona e já não o move. {{ui:camera.touchHandles.off}} oculta-as todas, para que nenhuma seja agarrada por acidente: um dedo sobre o corpo continua a movê-lo, e podes introduzir as dimensões nos campos à direita. O navegador guarda a escolha. Tal como {{ui:camera.touchRotate}}, este botão só aparece num dispositivo com ecrã tátil.

No modo de esboço, {{ui:sketch.freehand}} desenha com a caneta ou com um dedo como em papel; quando o levantas, a linha transforma-se em pontos de esboço que podes editar, consulta [Esboços](chapter:sketches).

Se os corpos deslizarem quando crianças ou mãos apressadas lhes tocam, ativa {{ui:workspace.selectBeforeMoving}} nas definições: assim, um corpo tem de ser selecionado primeiro e só um novo arrastamento o move.

## Num iPad ou iPhone

- **Instalar como aplicação.** No Safari, toca no ícone Partilhar e escolhe "Adicionar ao Ecrã principal". A aplicação abre numa janela própria, sem barra de endereço, e funciona sem ligação à internet; consulta [Modo offline e instalação](chapter:offline-and-install).
- **Os teus projetos ficam guardados no navegador** (a menos que alojes tu próprio o layerling e configures uma pasta no servidor). Não há conta e nada é enviado para fora. O Safari tem uma regra própria contra o seguimento: apaga o que um site guardou após sete dias sem que o visites no Safari. Uma aplicação web adicionada ao Ecrã principal está isenta dessa regra, conforme documentado pelo WebKit. Essa é mais uma razão para usar a aplicação a partir do Ecrã principal e fazer cópias de segurança do trabalho importante: {{ui:dashboard.backupAll}} na página inicial empacota todos os projetos num único ficheiro.
- **Ficheiros.** O Safari só permite que uma página escreva num ficheiro através de uma transferência, pelo que {{ui:editor.export}} coloca o ficheiro em Descargas na aplicação Ficheiros, e [[Ctrl]]+[[S]] num teclado volta a transferi-lo; consulta [Ficheiros e gravação](chapter:files-and-saving).
- **Cópias de segurança.** {{ui:dashboard.backupAll}} entrega o ficheiro ZIP ao menu de partilha; "Guardar em Ficheiros" coloca-o numa pasta à tua escolha.
- **Sem necessidade de teclado.** Cada ferramenta tem um botão no friso e qualquer campo numérico abre o teclado no ecrã. Um teclado no iPad acrescenta os [atalhos de teclado](chapter:shortcuts). Uma caixa de valor junto a um corpo abre o respetivo campo numérico ao segundo toque: o primeiro toque apenas a seleciona, para que um dedo que lhe toque por acidente não faça aparecer o teclado.

## Oficinas com crianças

Dedos e canetas com ponta de borracha funcionam da mesma maneira. Duas definições facilitam uma aula: {{ui:workspace.selectBeforeMoving}}, para que um toque não mova um corpo por acidente, e {{ui:camera.touchRotate}}, para que um dedo rode sempre a vista. O botão com o ponto de interrogação no grupo Ajuda na linha do título ativa {{ui:interactiveHelp.title}}: um toque em qualquer botão, campo ou pega explica o seu funcionamento, e o mesmo botão, ou [[Esc]], sai desse modo.

Para uma turma inteira, ativa {{ui:workspace.simpleMode}} nas definições. O friso passa a manter apenas as ferramentas usadas numa oficina (copiar, colar, duplicar, eliminar, anular, refazer, agrupar, desagrupar, espelhar, chanfrar, arredondar, criar cavidade, tampa, corta-bolachas, articulações flexi, puzzle, alinhar, exportar, anexos), a biblioteca de formas apresenta uma lista curta, os botões ficam maiores e a página inicial mostra apenas os projetos e nada mais: sem notícias, sem texto de boas-vindas, sem botões de ajuda e sem ligações para fora do layerling. Ativá-lo requer apenas um toque; desativá-lo requer manter premido durante dois segundos o botão que ocupa o seu lugar. Uma ligação terminada em `?mode=simple` ativa-o para o dispositivo que a abrir, e `?mode=full` volta a desativá-lo. Quem alojar o layerling num servidor pode iniciar toda a gente nesse modo com `LAYERLING_SIMPLE_MODE=true`, ou fixá-lo para todos com `always`, de modo que o programa não tenha nenhum botão para sair dele; consulta o README. Cada campo numérico nas propriedades também mostra botões − e +, permitindo ajustar valores sem abrir o teclado no ecrã.
