---
title: Primeiros passos
summary: Da folha em branco à sua primeira peça para a impressora 3D, em cinco minutos, sem conta e sem instalar nada.
---

layerling é um programa de modelagem para impressão 3D que roda direto no seu navegador. Você monta uma peça a partir de formas simples, abre furos nela, arredonda as arestas e manda para o seu fatiador. Não há nada para instalar nem cadastro para fazer. O que você cria fica no seu computador.

![A página inicial do layerling: "Criar novo projeto 3D" no topo, seus projetos e o guia rápido abaixo.](shot:start-page)

## Criando um projeto

Abra [layerling.com](https://layerling.com/). Na página inicial, clique em {{ui:dashboard.createDesign}}. O editor abre com um plano de trabalho vazio, a grade sobre a qual tudo toma forma.

Se você já tem um arquivo para continuar, use {{ui:dashboard.importGeometry}}. Isso funciona tanto para projetos do layerling (`.lyl`) quanto para arquivos STL, OBJ, 3MF, STEP, SVG, DXF, PNG ou JPG. Você também pode arrastar o arquivo do gerenciador de arquivos para a página inicial.

Depois, todos os seus projetos aparecem na página inicial com uma miniatura. Eles ficam guardados no seu navegador e são salvos automaticamente a cada alteração, por isso não há botão de salvar. **layerling não se responsabiliza pelos projetos guardados no navegador.** Um navegador pode falhar, ou uma atualização pode causar problemas, então faça backup dos seus projetos de vez em quando com {{ui:dashboard.backupAll}} na página inicial, ou salve-os como arquivos. Para restaurar um backup, use {{ui:dashboard.restoreBackup}}. Como juntar projetos num arquivo e passá-los adiante está em [Arquivos e salvamento](chapter:files-and-saving). Se quiser um lembrete, ative {{ui:workspace.confirmTabClose}} nas configurações (a engrenagem na barra de título): o navegador pergunta antes de fechar ou recarregar uma aba com um projeto aberto. Essa configuração vale para todos os projetos deste navegador.

## Conhecendo o editor

![O editor com suas áreas nomeadas: a barra de opções no topo, o cubo de visualização à esquerda com a barra de visualização embaixo, ao lado a mensagem de status e a lista de objetos, as propriedades da forma selecionada à direita.](shot:editor-areas)

- **No topo** fica a **barra de opções**. Ela é organizada por tarefa: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} e {{ui:editor.group.file}}; {{ui:editor.group.help}} fica acima dela, na barra de título, e a casinha ao lado das abas leva de volta à página inicial, com o botão de mais ({{ui:dashboard.createDesign}}) ao lado para começar um novo projeto na hora. Quando a janela é estreita demais para todos os grupos, os menos usados se recolhem num botão com o nome deles, com uma pequena seta na cor do grupo pendurada embaixo: aponte para o botão ou toque nele, e as ferramentas do grupo se abrem logo abaixo. {{ui:editor.group.history}} recolhido é a exceção: o botão dele é o próprio {{ui:editor.tool.undo}}, e só a seta embaixo abre {{ui:editor.tool.redo}} e o resto. O botão de {{ui:editor.group.shapes}} tem a mesma seta: deixe o mouse sobre ela e a biblioteca de formas se abre; ela se fecha pouco depois de o mouse sair, a menos que você clique no botão, trabalhe na biblioteca ou a fixe. Se preferir, a tachinha no canto superior direito, à esquerda da lupa, mantém todos os grupos abertos. Passe o mouse sobre um ícone, mesmo que esteja acinzentado, para ver o nome dele. Com a {{ui:interactiveHelp.title}} (o ponto de interrogação na área {{ui:editor.group.help}}, ou Shift+F1), você pode clicar em qualquer ícone para saber o que ele faz e acessar a seção correspondente deste guia. O pequeno ponto de interrogação, por exemplo nas configurações de uma forma, na biblioteca de formas ou nas janelas de ferramentas, leva direto ao capítulo correspondente deste guia. Um ícone em cinza diz também o que falta, por exemplo {{ui:editor.needs.oneBody}} ou {{ui:editor.needs.locked}}. Não encontra uma ferramenta? Pressione [[Ctrl]]+[[K]] e digite o nome dela; um projeto vazio lembra disso na parte de baixo da vista.
- **No centro** fica o plano de trabalho. É aqui que você posiciona as formas, dá forma a elas e vê o resultado.
- **À direita** fica o **painel de propriedades**, com as configurações da forma selecionada: cor, dimensões, posição e tudo o mais que compõe a forma. Digitar números é mais exato do que arrastar.
- **À esquerda** fica a barra de visualização, com o cubo de visualização acima dela. Eles levam você pela cena; mais em [Vista e plano de trabalho](chapter:view-and-workplane).
- **Ao lado da barra de visualização** abre a **lista de objetos** ([[Ctrl]]+[[Shift]]+[[O]]), com todas as formas do projeto. Mais em [Selecionar e organizar](chapter:select-and-arrange).
- **No canto superior esquerdo da visualização** aparece a **mensagem de status** quando o layerling tem algo para te dizer, por exemplo o que uma ferramenta espera de você. Quando não há nada a dizer, ela não aparece. Após um passo como uma união, ela diz brevemente o que foi feito e oferece {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} nas configurações desativa essas mensagens.
- **Janelas de ferramentas** abrem sobre o plano de trabalho quando você inicia uma ferramenta como filete, padrão ou ocar. Arraste-as pela barra de título quando cobrirem algo.
- **Bem no topo** você alterna entre {{ui:editor.modeGeometry}} e {{ui:editor.modeSketch}}, renomeia o projeto e escolhe o idioma e o tema de cores.

## Os botões em volta da área de trabalho

Passe o mouse sobre um botão para ver o nome dele. Se não tiver certeza do que um botão faz, clique em {{ui:interactiveHelp.title}} na área {{ui:editor.group.help}} ([[Shift]]+[[F1]]) e depois no botão. Estes são os botões que mais geram perguntas.

### Colar

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) adiciona ao projeto o que você copiou com {{ui:editor.tool.copy}}. {{ui:common.duplicate}} copia e cola num só passo. Ao colar, cada peça fica um pouco ao lado de onde estava. Peças que vêm de outro programa podem cair longe da mesa; para elas existe {{ui:workspace.pasteCentered}} nas configurações, em {{ui:workspace.controls}}: ao colar, as peças vão juntas para o meio do plano de trabalho e baixam até ele. Para colar num lugar certo, clique ali com o botão direito e escolha {{ui:contextMenu.pasteHere}}, ou aponte para o lugar e pressione [[Ctrl]]+[[Shift]]+[[V]]. As peças vão juntas, com o centro, para esse lugar e ficam apoiadas no plano de trabalho. Com a {{ui:inspector.snapGrid}} ativada, as duas formas seguem os passos dela: a cópia de uma peça que está na grade também fica na grade.

### Excluir

{{ui:common.delete}} ([[Delete]]) exclui as formas selecionadas. {{ui:editor.tool.undo}} as traz de volta.

### Desagrupar

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) desfaz o grupo de união selecionado, separando as formas que o compõem. Ele também separa um corpo feito a partir de um esboço com vários contornos distintos em um corpo por contorno, cada um com seu próprio esboço.

### Configurações da área de trabalho

{{ui:editor.workspaceSettings}} abre as configurações da área de trabalho: unidade, tamanho da mesa, impressora, grade, cores, luz e mais. Mais em [Vista e plano de trabalho](chapter:view-and-workplane).

### Tema

{{ui:common.theme}}, bem no topo, escolhe a aparência do layerling: igual ao sistema, claro, prata, escuro ou grafite.

### Renomear projeto

= {{ui:dashboard.nameAndDescription}} abre uma única janela para o nome e a descrição do projeto.

{{ui:editor.renameProject}}: o lápis ao lado do nome, bem no topo. Digite o novo nome e pressione [[Enter]]. O botão ao lado, {{ui:dashboard.nameAndDescription}}, abre uma única janela para os dois, o nome e a descrição.

### Nome do projeto

O nome do projeto ({{ui:confirm.projectName}}) fica bem no topo. Clique nele, digite o novo nome e pressione [[Enter]] para confirmar.

### Opções de visibilidade

Em {{ui:editor.visibilityOptions}}, na seta ao lado do ícone de olho, você encontra o que pode mostrar ou ocultar: a lista de objetos, tudo o que você ocultou, tudo exceto a seleção ({{ui:contextMenu.hideOthers}}), as anotações e as saliências da impressão. Mais em [Selecionar e organizar](chapter:select-and-arrange).

### Ocultar selecionados

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) oculta as formas selecionadas. Elas continuam no projeto e na lista de objetos; {{ui:editor.visibilityOptions}} as mostram de novo.

### Pesquisar comandos

{{ui:palette.open}}: digite o que você procura, uma ferramenta, uma forma ou uma configuração, e clique no resultado.

### Ocultar a barra de visualização

{{ui:camera.hide}} recolhe a barra de visualização à esquerda e dá mais espaço à área de trabalho; {{ui:camera.show}} os traz de volta.

### Grade de encaixe

{{ui:inspector.snapGrid}}, no fim do painel de propriedades, define o incremento usado ao mover e redimensionar as formas. Ao lado, a pequena chave **mm | in** troca a unidade. Mais em [Vista e plano de trabalho](chapter:view-and-workplane).

### Unidade e escala

A chave **mm | in** ao lado de {{ui:inspector.snapGrid}} troca a unidade, a grade da mesa e o incremento de encaixe, para este projeto. Quando o projeto contém blocos de montar ou usa a unidade **stud**, aparece um terceiro botão {{icon:BrickUnitIcon}} ao lado. O botão da unidade em uso mostra a escala escolhida nas configurações (cm, m ou ft em vez de mm ou in), e a dica mostra a escala completa, por exemplo 1:10 (centímetros).

### Rodapé

No rodapé você encontra: {{ui:dashboard.sponsor}}, que leva à página onde você pode apoiar o projeto; {{ui:dashboard.userGuide}}, que abre este guia; {{ui:dashboard.faq}}, que abre a página de perguntas frequentes; {{ui:dashboard.forum}}, o lugar para perguntas, ideias e relatos de erros (as discussões no GitHub; em alemão, o fórum do drucktipps3d); **Facebook**, que leva ao grupo de usuários lá; {{ui:editor.bugReport}}, que cria um ZIP para um relato de erro; **GitHub**, que leva ao projeto no GitHub; e o número da versão, que abre as notas da versão. Os links para as informações legais e a política de privacidade são de quem mantém a cópia do layerling que você usa. Na página inicial, {{ui:dashboard.shortcutsLink}} abre a lista de atalhos de teclado, e o aviso legal e a política de privacidade ficam na linha pequena abaixo, ao lado da nota de marca. **Logos**, ao lado de **Facebook** na página inicial, leva aos logotipos, banners de perfil e selos para baixar.

### Modo foco

= Dá mais espaço ao trabalho ocultando a barra de título e o rodapé; clique no botão de saída na barra compacta de foco ou pressione [[Ctrl]]+[[Shift]]+[[F]] para voltar.

Em uma tela pequena, o {{ui:focusMode.enter}} deixa a linha do título e o rodapé para o trabalho: o botão com as duas setas para fora no canto superior direito, [[Ctrl]]+[[Shift]]+[[F]] ou a pesquisa de comandos o ativam. A barra de opções sobe e a vista chega até a borda da janela. Uma pequena barra abaixo da faixa mantém a casinha para a página inicial, o botão de mais para {{ui:dashboard.createDesign}}, as abas {{ui:editor.modeGeometry}} e {{ui:editor.modeSketch}}, a lupa, as configurações e o botão com as duas setas para dentro, que encerra o modo; arraste a barra pela alça para outro lugar, e um clique duplo na alça a devolve. O layerling lembra a escolha neste navegador e, enquanto o navegador ocupa a tela inteira (F11), passa sozinho para o modo foco.
A barra também mostra o nome do projeto; clique nele para renomeá-lo sem sair do modo foco.
Deixe o ponteiro do mouse na borda inferior da janela para exibir o rodapé sobre a visualização; ele desaparece novamente logo após você afastá-lo.

### Pré-visualização e apresentação

Para olhar o modelo sem o editor em volta, [[Ctrl]]+[[Alt]]+[[P]] liga a {{ui:viewMode.preview}}: a barra de opções, a linha do título, o rodapé, a lista de objetos, as propriedades e a barra da câmera somem, e o plano de trabalho com sua grade e o cubo de visualização ficam. [[Ctrl]]+[[Alt]]+[[F]] liga a {{ui:viewMode.presentation}}: só o modelo fica, sem plano de trabalho nem seleção, e o navegador ocupa a tela, para mostrar um projeto ou para uma captura de tela limpa. A mesma tecla, [[Esc]] ou o botão no canto superior direito devolve tudo como estava; os dois também estão na busca de comandos. Funcionam também em um esboço aberto: na pré-visualização você continua desenhando, e [[Esc]] encerra primeiro a linha, a ferramenta e a seleção, depois a vista; a apresentação mostra só o desenho, para mover e ampliar, sem a plataforma giratória. Na apresentação, [[T]] ou o botão {{ui:viewMode.turntable}} gira a vista devagar em volta do modelo, para mostrá-lo ou para um vídeo curto da tela; arrastar com o mouse a segura. Com várias mesas de impressão, o prato giratório gira em torno das peças da mesa atual, e ao sair da apresentação voltam a vista e o zoom de antes. {{ui:viewMode.save}}, ao lado, transforma uma volta completa em um arquivo para enviar, por exemplo a um cliente: um vídeo de 12 segundos ou um GIF animado que roda sozinho em muitos e-mails e fóruns. Ele começa com o ângulo e o zoom que você vê, mostra só o modelo e leva o nome do projeto; [[Esc]] cancela. {{ui:viewMode.background}} dá à apresentação uma cor própria, para que peças brancas ou muito claras se destaquem: uma das cores prontas, qualquer cor do campo de cores ou um valor hexadecimal. A escolha fica para a próxima vez e vale também para o arquivo salvo, enquanto o editor mantém o fundo dele; {{ui:viewMode.backgroundEditor}} a desfaz. Um esboço aparece sobre a cor da sua folha. {{ui:viewMode.text}} coloca algumas linhas em um canto ao lado do modelo, por exemplo o nome, o cliente e a data, nas cores que você quiser e com ou sem uma caixa atrás. Elas também aparecem no arquivo salvo. Pertencem ao projeto e vão junto no arquivo `.lyl`, onde qualquer pessoa que o receber pode lê-las. {{ui:viewMode.explode}} afasta as peças com um controle deslizante e mostra como elas se encaixam: com {{ui:viewMode.explodeAll}}, para longe do centro; caso contrário, ao longo de X, Y ou Z. Ao longo de um eixo, a primeira peça fica no lugar e as outras se afastam dela na ordem em que estão umas sobre as outras; em uma caixa é Z, com a placa, a tampa e os parafusos acima. As peças de um conjunto se movem separadamente; um grupo, como uma só. O arquivo salvo mostra as peças como o controle as deixa. O projeto não muda, e cada apresentação começa em 0 %.

![O modo de visualização: sobram só o plano de trabalho com a grade, o cubo de visualização e o modelo, e no alto à direita o botão Sair da visualização.](shot:preview-mode)

## Sua primeira peça

Por exemplo, vamos montar um cubo com um furo.

1. Clique em {{ui:editor.addShape}} na barra de opções e escolha {{ui:shape.box}}. A forma agora fica presa ao ponteiro do mouse. Um clique no plano de trabalho a coloca ali.
2. No painel de propriedades, defina as dimensões, por exemplo 40 mm de comprimento, 40 mm de largura e 20 mm de altura.
3. Coloque um {{ui:shape.cylinder}} no centro do mesmo jeito, com 14 mm de diâmetro e 30 mm de altura. Ele deve ser mais alto que o cubo, para atravessá-lo de ponta a ponta.
4. Selecione o cilindro e clique em {{ui:inspector.hole}} no painel de propriedades. Ele fica transparente: o sólido virou uma ferramenta que tira material.
5. Selecione as duas formas e clique em {{ui:editor.tool.group}}. Agora o cubo tem um furo.

![O cilindro é um buraco e sai pelo topo do cubo.](shot:hole-before)

![Depois do agrupamento, o cubo tem um furo.](shot:hole-after)

É assim que se fazem furos, rasgos e cavidades. O capítulo [Sólidos e buracos](chapter:solids-and-holes) explica isso em detalhes.

## Novidades desde a sua última visita

= Abre a lista de novidades de cada versão, da mais recente para a mais antiga.

Quando você abre o layerling de novo depois de uma atualização, um cartão na página inicial lista o que foi adicionado desde a sua última visita: cada versão desde então, a mais nova primeiro. Depois de muito tempo sem abrir o layerling, você rola a lista dentro do cartão. Abaixo da lista, {{ui:whatsNew.earlier}} acrescenta também as versões de antes da sua última visita. Feche o cartão com {{ui:whatsNew.dismiss}} e ele não aparece mais até a próxima atualização. {{ui:whatsNew.footerLink}}, no rodapé da página inicial, mostra as últimas novidades de novo a qualquer momento. No editor, o botão {{ui:whatsNew.footerLink}} ao lado de {{ui:editor.guide}}, no canto superior direito, ou a pesquisa de comandos abre a mesma lista; ela fica aberta ao lado do seu projeto enquanto você experimenta as novidades. O navegador lembra a última versão que você viu, e nada sobre você sai dele.

De vez em quando aparece acima um segundo cartão: um aviso do autor do layerling, por exemplo sobre uma pausa em que as respostas demoram mais. Ele só aparece nos dias para os quais foi pensado, e {{ui:announcement.hide}} o esconde. Alguns, como uma mensagem de boas festas, ficam fixos nos primeiros dias e só depois podem ser ocultados.

Numa cópia do layerling no seu próprio computador ou servidor, o aviso "Atualização disponível" tem um botão, {{ui:update.previewShow}}, que lista o que a atualização traz antes de você instalá-la. A lista só é buscada no GitHub quando você clica no botão.

## Do projeto à impressão

Quando a peça estiver pronta, clique em {{ui:editor.export}}, escolha STL ou 3MF e baixe o arquivo. Abra-o no seu fatiador, por exemplo Bambu Studio, PrusaSlicer, OrcaSlicer ou Cura. Se você escolher sua impressora nas configurações, dá para ver enquanto modela se a peça cabe na mesa de impressão. Mais em [Impressão](chapter:printing).

> **Dica:** Se você vem do Tinkercad, vai se achar rapidinho: a mesa, as formas, sólido e buraco, agrupar, alinhar e espelhar funcionam quase igual. As novidades são principalmente chanfro e arredondamento, vazar, roscas e esboços. Seus próprios projetos do Tinkercad também podem vir junto, veja [Arquivos e salvamento](chapter:files-and-saving).
