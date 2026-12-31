---
title: Tablet e toque
summary: Trabalhando com os dedos ou uma caneta: selecionar vários corpos, girar e dar zoom na vista, o menu de toque longo e o que saber em um iPad.
---

## Dedos e caneta

layerling roda no navegador de um tablet e como app a partir da tela inicial. Um dedo faz o que o botão esquerdo do mouse faz. Três coisas que um tablet não tem — o botão direito do mouse, a tecla Shift e a roda do mouse — têm um jeito próprio:

| Você quer | No tablet |
| --- | --- |
| Selecionar um corpo | Toque nele. |
| Selecionar vários corpos | Toque em um corpo: um botão redondo aparece no canto inferior esquerdo. Toque nele, e cada novo corpo que você tocar entra na seleção; um toque em um corpo selecionado o tira de novo. Um toque no espaço vazio não muda nada; um segundo toque no botão encerra o modo e limpa a seleção. Ou mantenha um dedo parado por meio segundo, escolha {{ui:contextMenu.selectMultiple}} e toque em um corpo após o outro. |
| Selecionar todos os corpos | Mantenha um dedo parado no espaço vazio por meio segundo e escolha {{ui:contextMenu.selectAll}}. |
| Abrir o menu de clique direito | Mantenha um dedo parado sobre um corpo ou no espaço vazio por meio segundo. |
| Mover um corpo | Arraste-o. |
| Redimensionar, girar ou levantar um corpo | Arraste as alças dele, os pequenos quadrados e setas ao redor. Um dedo consegue pegá-las mesmo um pouco ao lado. |
| Girar a vista | Um dedo no espaço vazio, ou arraste o cubo de visualização. |
| Dar zoom na vista | Dois dedos: afaste-os para aproximar, junte-os em pinça para afastar. |
| Deslocar a vista | Deslize dois dedos juntos. |
| Limpar a seleção | Toque no espaço vazio. Não enquanto {{ui:camera.touchRotate}} estiver ativado, pois aí um dedo gira a vista; e, em {{ui:contextMenu.selectMultiple}}, o primeiro toque no espaço vazio apenas encerra o modo e deixa a seleção como está — o toque seguinte a limpa. Quando as propriedades estão fixadas ({{ui:inspector.keepOpen}}), tocar no espaço vazio mantém a seleção até você desafixar. |

## Selecionar vários corpos

Sem a tecla Shift, {{ui:contextMenu.selectMultiple}} no menu de toque longo faz o que Shift+clique faz no computador. Enquanto esse modo está ativo, uma mensagem avisa, e cada toque em um corpo o adiciona à seleção ou o retira dela. Um toque no espaço vazio, ou [[Esc]] em um teclado, encerra o modo e deixa a seleção como está. Enquanto isso, um dedo no espaço vazio continua girando a vista. Depois, {{ui:editor.tool.group}}, {{ui:editor.tool.align}} ou um movimento atuam sobre todos os corpos que você escolheu.

O mesmo menu traz {{ui:contextMenu.carry}}, o equivalente à tecla [[C]] para a tela sensível ao toque. A seleção passa a acompanhar o dedo sobre as faces de outros corpos; um toque a apoia na face em que você tocar, mesmo se ela for inclinada, e o primeiro toque já basta. Você também encontra esse item na pesquisa de comandos procurando por "colocar" ou "cruise" ([[Ctrl]]+[[K]] em um teclado).

## Girar e dar zoom na vista

Um dedo no espaço vazio gira a vista; dois dedos dão zoom e a deslocam. Um dedo que começa sobre um corpo atua no corpo, não na vista. Se você preferir que ele gire a vista, ligue {{ui:camera.touchRotate}} na barra de visualização: assim, um dedo gira a vista em vez de selecionar, onde quer que comece. Essa opção só aparece em dispositivos com tela sensível ao toque.

O cubo de visualização no canto superior esquerdo gira a vista quando você o arrasta, e um toque em um dos lados, cantos ou arestas dele vai direto para essa vista. Veja [Vista e plano de trabalho](chapter:view-and-workplane).

## Alças, pontos pequenos e caneta

A ponta do dedo cobre o que está mirando. layerling permite que o dedo alcance alças, pontos, linhas e arestas um pouco mais de longe do que o ponteiro do mouse, mas uma caneta é mais precisa. Isso vale para uma caneta que o tablet reconhece como caneta, como um Apple Pencil ou uma S Pen. Uma caneta simples com ponta de borracha conta como um dedo para a tela e não é mais precisa do que ele, portanto use-a como se fosse o dedo. Um Apple Pencil que paira sobre a tela de um iPad também mostra o nome de um controle após um instante, em uma pequena bolha, como o ponteiro do mouse faz com a dica de ferramenta. Uma caneta assim só pega as alças de uma seleção exatamente onde elas estão, como um mouse, e não à distância de um dedo. Com o dedo ou com a caneta, um controle deslizante só se move quando você segura o botão dele e o arrasta para os lados: um deslize que começa em outro lugar da barra rola o painel e deixa o valor como está.

Em volta de uma seleção, as alças de tamanho, as setas de giro e as setas para mover ficam bem próximas, então o dedo acerta fácil a errada. O botão com a mão apontando na barra de visualização escolhe o que um dedo pode fazer: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} ou {{ui:camera.touchHandles.off}}, passando de um para o próximo a cada toque. As outras alças ficam ocultas; quando está ajustado para tamanho ou para giro, um dedo sobre o corpo apenas o seleciona e não o move mais. {{ui:camera.touchHandles.off}} oculta todas elas, para que nenhuma seja tocada por acidente: um dedo sobre o corpo ainda o move, e você digita as medidas nos campos à direita. O navegador guarda a escolha. Assim como {{ui:camera.touchRotate}}, o botão só aparece em dispositivos com tela sensível ao toque.

No modo de esboço, {{ui:sketch.freehand}} desenha com a caneta ou com o dedo como no papel; ao levantar, a linha vira pontos de esboço que você pode editar, veja [Esboços](chapter:sketches).

Se os corpos saírem do lugar quando crianças ou mãos apressadas tocam neles, ative {{ui:workspace.selectBeforeMoving}} nas configurações: aí o corpo precisa ser selecionado primeiro, e só o próximo arraste o move.

## Em um iPad ou iPhone

- **Instalar como app.** No Safari, toque no ícone de compartilhar e escolha "Adicionar à Tela de Início". O app abre em uma janela própria sem a barra de endereços e funciona mesmo sem conexão, veja [Uso offline e instalação](chapter:offline-and-install).
- **Seus projetos ficam no navegador** (a menos que você hospede o layerling por conta própria e configure uma pasta no servidor). Não existe conta e nada é enviado para fora. O Safari tem uma regra própria contra rastreamento: ele apaga o que um site salvou depois de sete dias em que você não o visitou no Safari. Um web app adicionado à Tela de Início fica livre dessa regra, conforme documenta o WebKit. Esse é mais um motivo para usar o app pela Tela de Início e fazer backup dos trabalhos importantes: {{ui:dashboard.backupAll}} na página inicial reúne todos os projetos em um único arquivo.
- **Arquivos.** O Safari só deixa uma página gravar em um arquivo por meio de download, então {{ui:editor.export}} coloca o arquivo na pasta Downloads do app Arquivos, e [[Ctrl]]+[[S]] em um teclado o baixa novamente; veja [Arquivos e salvamento](chapter:files-and-saving).
- **Backups.** {{ui:dashboard.backupAll}} envia o arquivo ZIP para o menu de compartilhamento; "Salvar em Arquivos" o coloca na pasta que você escolher.
- **Não precisa de teclado.** Toda ferramenta tem um botão na barra de opções, e um campo numérico abre o teclado na tela. Um teclado conectado ao iPad acrescenta os [atalhos de teclado](chapter:shortcuts). Uma caixa de medida ao lado de um corpo abre o campo numérico só no segundo toque: o primeiro apenas a marca, para que um dedo que encoste ali por acidente não faça o teclado subir.

## Oficinas com crianças

Dedos e canetas com ponta de borracha funcionam do mesmo jeito aqui. Duas configurações facilitam uma aula: {{ui:workspace.selectBeforeMoving}}, para que um toque não tire um corpo do lugar por acidente, e {{ui:camera.touchRotate}}, para que um dedo sempre gire a vista. O botão com o ponto de interrogação no grupo Ajuda na barra de título liga a {{ui:interactiveHelp.title}}: um toque em qualquer botão, campo ou alça passa a explicá-lo, e o mesmo botão, ou [[Esc]], encerra esse modo.

Para uma turma inteira, ligue {{ui:workspace.simpleMode}} nas configurações. A barra de opções passa a manter só as ferramentas usadas em uma oficina (copiar, colar, duplicar, excluir, desfazer, refazer, agrupar, desagrupar, espelhar, chanfro, arredondamento, vazar, tampa, cortador de biscoito, articulações flexi, quebra-cabeça, alinhar, exportar, anexos), a biblioteca de formas vira uma lista curta, os botões ficam maiores e a página inicial mostra apenas os projetos e nada mais: sem novidades, sem texto de boas-vindas, sem botões de ajuda e sem links para fora do layerling. Ligar leva um toque; desligar exige segurar por dois segundos o botão que aparece no lugar. Um link terminado em `?mode=simple` ativa o modo para o dispositivo que o abrir, e `?mode=full` o desativa de novo. Quem roda o layerling em um servidor pode iniciar todo mundo nele com `LAYERLING_SIMPLE_MODE=true`, ou fixá-lo para todos com `always`, de modo que o programa não tenha botão para sair; veja o README. Cada campo numérico nas propriedades também mostra botões − e +, permitindo ajustar valores sem abrir o teclado na tela.
