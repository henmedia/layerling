---
title: Atalhos de teclado
summary: Todas as teclas num relance, obtidas diretamente do programa para que a lista esteja sempre certa.
---

Os atalhos funcionam enquanto o plano de trabalho tiver o foco. Enquanto escreves num campo, mantêm-se fora do caminho. No Mac, [[Cmd]] aplica-se sempre que [[Ctrl]] aparece listado aqui. As teclas têm os nomes do teclado do teu idioma. Uma letra é a letra do teu teclado; num teclado de outro sistema de escrita (cirílico, grego, árabe, hebraico), conta a tecla na posição da letra latina.

No editor, {{ui:editor.keyboardShortcuts}} na área {{ui:editor.group.help}} abre a mesma lista numa janela. O botão da impressora na janela ({{ui:shortcuts.print}}) imprime apenas a lista, a preto sobre branco, toda a lista numa face de uma folha A4 ou Letter em três colunas, para teres à mão como referência rápida; a caixa de diálogo de impressão do navegador também permite guardá-la como PDF.

A caixa no topo da janela pesquisa na lista: mantém apenas os atalhos cuja frase, grupo ou teclas contenham todas as palavras que escreves, pelo que "fillet" ou "ctrl+z" deixa só essas linhas. As maiúsculas e os acentos não importam, e uma única letra ou algarismo encontra essa tecla e as palavras que começam por ela. O X no fim da caixa limpa-a; com a caixa vazia, toda a lista volta a aparecer. O botão da impressora imprime o que a janela mostra, pelo que após uma pesquisa imprime apenas os atalhos encontrados.

![A janela de atalhos de teclado no editor.](shot:shortcuts)

## Pesquisa de comandos

Não encontras uma ferramenta? Prime [[Ctrl]]+[[K]] ou clica na lupa na área {{ui:editor.group.help}} e escreve o que procuras: uma ferramenta ("fillet", "mirror"), uma forma ("cylinder") ou um comando ("export", "undo"). Desloca-te com as teclas de setas e prime [[Enter]], ou clica na entrada.

![A pesquisa de comandos, aberta sobre o editor.](shot:command-search)

- A pesquisa compreende tanto a palavra em inglês como em alemão e ignora maiúsculas e tremas: "aushoehlen" encontra {{ui:editor.tool.hollow}}. A pesquisa funciona em qualquer escrita: um nome é encontrado tal como é mostrado no idioma da interface ("円柱" em japonês). Letras de largura total e de meia largura, katakana e hiragana, e acentos contam como iguais.
- Cada entrada mostra as teclas que fazem o mesmo e o grupo do friso onde se encontra, para que aprendas onde está.
- As entradas que estão a cinzento não podem ser executadas neste momento, sobretudo porque não há nada selecionado. Permanecem na lista para que a pesquisa te continue a indicar onde está a ferramenta.
- O nome de uma forma adiciona essa forma ao plano de trabalho, tal como clicar nela no menu de formas.
- Com o campo vazio, a pesquisa lista no topo os comandos que usaste por último.
- O nome de um corpo no teu projeto encontra esse corpo e seleciona-o, o que ajuda num projeto com muitas peças. Os corpos só aparecem depois de começares a escrever.
- Uma forma personalizada que guardaste também é encontrada pelo nome, assim que escreves, e um clique coloca-a no projeto tal como no painel de formas.
- Também funciona no modo de esboço, com as ferramentas de esboço.

O guia que estás a ler também tem uma caixa de pesquisa, no topo de cada página: escreve uma ou duas palavras e ele lista as secções que contêm todas elas, com as palavras correspondentes destacadas. Clica numa, ou prime [[Enter]] para a primeira, para saltar diretamente para lá. A página que abre destaca todos os locais onde as tuas palavras aparecem e desloca-se até ao primeiro nessa secção; [[Esc]] ou um clique numa marcação limpa-as. Palavras entre aspas são pesquisadas como uma frase exata: "circular arc" lista apenas as secções onde essas palavras aparecem juntas e por esta ordem, e uma única palavra entre aspas é encontrada apenas como palavra inteira, não como parte de uma maior. Este guia está escrito em inglês britânico; a pesquisa também aceita a grafia americana, pelo que "color" encontra "colour" e "center" encontra "centre".

## As tuas próprias teclas

Qualquer comando da pesquisa de comandos pode ficar numa tecla tua: uma ferramenta que usas sempre, uma forma, {{ui:editor.tool.centerOnWorkplane}} ou {{ui:palette.openShapes}}.

1. Abre {{ui:editor.keyboardShortcuts}} e clica em {{ui:customKeys.add}} em {{ui:customKeys.title}} no topo da janela.
2. Escreve algumas letras do comando e clica nele, ou prime [[Enter]] para o primeiro.
3. Prime a tecla que queres, sozinha ou com [[Ctrl]], [[Alt]] ou [[Shift]]. Letras, algarismos e F1 a F12 podem receber um comando.

Uma tecla que o editor já usa, uma que o navegador reserva para si (como [[Ctrl]]+[[W]]) ou uma das tuas próprias teclas é recusada, e a janela indica o que ela faz. Clica numa tecla da lista para a alterar, no X junto dela para a remover, ou em {{ui:customKeys.removeAll}} para recomeçar.

- A tecla executa o comando tal como a pesquisa de comandos. Se não puder ser executada neste momento, sobretudo porque não há nada selecionado, a barra de estado indica-o.
- Para um painel de controlo com botões rotativos ou para teclas de macro há passos pequenos como comandos: escreva "rodar", "mover" ou "vista". Rodam a seleção em torno de X, Y ou Z em 1° ou 45° a partir da posição atual, movem-na um passo da grelha ao longo de um eixo, ou rodam e deslocam a vista enquanto a seleção se mantém. Cada toque é um passo.
- As tuas teclas aparecem junto aos respetivos comandos na pesquisa de comandos e na lista impressa.
- Ficam guardadas neste navegador, tal como o tema. Uma tecla para uma ferramenta de esboço funciona no modo de esboço; uma tecla para o editor 3D funciona fora dele.
- Enquanto escreves num campo, as tuas teclas mantêm-se fora do caminho como todas as outras.

## Ajuda interativa

= Clique em qualquer botão, campo ou pega para ver uma breve explicação e abrir a respetiva secção do guia ([[Shift]]+[[F1]]).

Não encontras onde ler sobre um botão ou um campo? Deixa o programa levar-te até lá. Clica no ponto de interrogação na área {{ui:editor.group.help}}, ou prime [[Shift]]+[[F1]]. O ponteiro transforma-se num ponto de interrogação e tudo o que estiver por baixo fica contornado.

- Clica num botão, num campo, num interruptor, numa pega, num grupo do friso ou na barra de título de uma janela. Ele **não** faz o que faz normalmente. Em vez disso, abre-se uma pequena janela com o nome do elemento, um breve resumo da parte deste guia que trata dele, até mais dois locais que o mencionam e {{ui:interactiveHelp.open}}.
- A ajuda refere-se ao elemento para o qual apontaste, não a toda a janela em redor. Um elemento sem nome próprio usa o mais próximo à sua volta; dentro de uma janela, recorre ao ponto de interrogação dessa janela.
- {{ui:interactiveHelp.open}} abre o guia nessa secção num novo separador. Aí a secção fica contornada a cor, desde o título até ao fim, para que vejas onde começa e onde acaba.
- Se o guia não disser nada sobre o elemento, a janela informa-o e apresenta {{ui:interactiveHelp.search}}.
- [[Esc]], ou novamente o ponto de interrogação, sai do modo. Num ecrã tátil não existe passagem com o rato: um toque num elemento abre logo a janela.
- A janela {{ui:whatsNew.footerLink}} continua a funcionar como habitualmente enquanto o modo está ativo: podes deslocar-te nela, abrir as ligações e fechá-la. [[Esc]] fecha primeiro essa janela e só depois sai do modo.

A janela move-se pela barra de título como as outras janelas. O programa encontra a secção pelo nome do elemento - a legenda num botão, o nome de um campo - porque este guia escreve cada botão tal como se chama no programa. Procura-o na mesma pesquisa da caixa no topo de cada página do guia, no idioma que estás a usar, e funciona inteiramente no teu navegador.

{{shortcuts}}
