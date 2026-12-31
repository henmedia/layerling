---
title: Primeiros passos
summary: Do plano de trabalho vazio à tua primeira peça para impressão 3D, em cinco minutos, sem conta e sem instalar nada.
---

O layerling é um programa de modelação para impressão 3D que funciona diretamente no teu navegador. Crias uma peça a partir de formas simples, abres furos, arredondas as arestas e envias o modelo para o programa de preparação da impressão (slicer). Não precisas de instalar nada nem de criar uma conta. Tudo o que criares fica no teu computador.

![A página inicial do layerling: a opção para criar um novo projeto 3D no topo, com os teus projetos e o guia rápido por baixo.](shot:start-page)

## Criar um projeto

Abre [layerling.com](https://layerling.com/). Na página inicial, clica em {{ui:dashboard.createDesign}}. O editor abre com um plano de trabalho vazio: a grelha onde tudo ganha forma.

Se já tiveres um ficheiro para continuar a trabalhar, usa {{ui:dashboard.importGeometry}}. Esta opção permite abrir projetos do layerling (`.lyl`) e ficheiros STL, OBJ, 3MF, STEP, SVG, DXF, PNG ou JPG. Também podes arrastar o ficheiro do gestor de ficheiros para a página inicial.

Todos os teus projetos aparecem depois na página inicial com uma imagem de pré-visualização. Ficam guardados no armazenamento do navegador e são gravados automaticamente após cada alteração, pelo que não existe um botão para guardar. **O layerling não se responsabiliza pelos projetos guardados no navegador.** O navegador pode falhar ou uma atualização pode causar problemas. Por isso, cria cópias de segurança regularmente através de {{ui:dashboard.backupAll}} na página inicial ou guarda os projetos como ficheiros. Para recuperar uma cópia de segurança, usa {{ui:dashboard.restoreBackup}}. O capítulo [Ficheiros e gravação](chapter:files-and-saving) explica como guardar projetos num ficheiro e partilhá-los. Se quiseres um aviso, ativa {{ui:workspace.confirmTabClose}} nas definições (a roda dentada na linha do título): o navegador passa a pedir confirmação antes de fechar ou recarregar um separador com um projeto aberto. Esta definição aplica-se a todos os projetos deste navegador.

## Visão geral do editor

![O editor com as suas áreas identificadas: o friso no topo, o cubo de vista à esquerda com a barra de vistas por baixo, ao lado a mensagem de estado e a lista de objetos, as propriedades da forma selecionada à direita.](shot:editor-areas)

- **No topo** está o **friso**, organizado por tarefa: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} e {{ui:editor.group.file}}; {{ui:editor.group.help}} fica por cima, na linha do título, e a casinha ao lado dos separadores leva de volta à página inicial, com o botão mais ({{ui:dashboard.createDesign}}) ao lado para começar de imediato um novo projeto. Quando a janela é demasiado estreita para todos os grupos, os menos usados recolhem-se num botão com o nome deles, com uma pequena seta na cor do grupo pendurada por baixo: aponta para ele ou toca-lhe, e as ferramentas do grupo abrem-se por baixo. {{ui:editor.group.history}} recolhido é a exceção: o botão é o próprio {{ui:editor.tool.undo}}, e só a seta por baixo abre {{ui:editor.tool.redo}} e o resto. O botão de {{ui:editor.group.shapes}} tem a mesma seta: deixe o rato sobre ela e a biblioteca de formas abre-se; fecha-se pouco depois de o rato sair, a não ser que clique no botão, trabalhe na biblioteca ou a fixe. O pionés no canto superior direito, à esquerda da lupa, mantém em vez disso todos os grupos abertos. Passa o ponteiro sobre um ícone, mesmo a cinzento, para veres o respetivo nome; {{ui:interactiveHelp.title}} (o ponto de interrogação em {{ui:editor.group.help}}, ou Shift+F1) explica qualquer um deles com um clique e leva à respetiva secção deste guia. Sempre que encontrares um pequeno ponto de interrogação, por exemplo nas definições de uma forma, na biblioteca de formas ou nas janelas de ferramentas, podes usá-lo para abrir diretamente o capítulo correspondente deste guia. Um ícone a cinzento diz também o que falta, por exemplo {{ui:editor.needs.oneBody}} ou {{ui:editor.needs.locked}}. Não encontras uma ferramenta? Prime [[Ctrl]]+[[K]] e escreve o nome dela; um projeto vazio lembra-te disso na parte de baixo da vista.
- **Ao centro** está o plano de trabalho. É aqui que colocas as formas, as ajustas e observas o resultado.
- **À direita** aparecem as **propriedades** da forma selecionada: cor, dimensões, posição e tudo o resto. Introduzir valores numéricos é mais preciso do que arrastar.
- **À esquerda** está a **barra de vistas**, com o **cubo de vista** por cima. Permitem navegar pela cena. Mais informações em [Vista e plano de trabalho](chapter:view-and-workplane).
- **Ao lado da barra de vistas** abre-se a **lista de objetos** ([[Ctrl]]+[[Shift]]+[[O]]), com todas as formas do projeto. Mais informações em [Selecionar e organizar](chapter:select-and-arrange).
- **No canto superior esquerdo da vista** aparece a **mensagem de estado** quando o layerling tem algo para te dizer, por exemplo o que uma ferramenta espera de ti. Quando não há nada a dizer, não aparece. Após um passo como uma união, diz brevemente o que foi feito e oferece {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} nas definições desativa estas mensagens.
- As **janelas de ferramentas** abrem-se sobre o plano de trabalho quando inicias uma ferramenta como arredondamento, padrão ou escavar. Arrasta-as pela barra de título quando taparem alguma coisa.
- **Na barra superior** podes alternar entre {{ui:editor.modeGeometry}} e {{ui:editor.modeSketch}}, mudar o nome do projeto e escolher o idioma e o esquema de cores.

## Os botões à volta da área de trabalho

Passa o ponteiro sobre um botão para veres o respetivo nome. Se não souberes o que faz, clica em {{ui:interactiveHelp.title}}, na área {{ui:editor.group.help}} ([[Shift]]+[[F1]]), e depois no botão. Seguem-se os que suscitam mais dúvidas.

### Colar

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) adiciona ao projeto o que copiaste com {{ui:editor.tool.copy}}. A opção {{ui:common.duplicate}} copia e cola num único passo. Ao colar, cada peça fica um pouco ao lado de onde estava. Peças vindas de outro programa podem aparecer longe da base, e para essas existe {{ui:workspace.pasteCentered}} nas definições, em {{ui:workspace.controls}}: ao colar, as peças ficam juntas no meio do plano de trabalho e assentam nele. Para colar num sítio certo, clica aí com o botão direito e escolhe {{ui:contextMenu.pasteHere}}, ou aponta para o sítio e prime [[Ctrl]]+[[Shift]]+[[V]]. As peças vão juntas, com o centro, para esse sítio e ficam assentes no plano de trabalho. Com o {{ui:inspector.snapGrid}} ativo, ambas as formas o respeitam: a cópia de uma peça que está na grelha também fica na grelha.

### Eliminar

{{ui:common.delete}} ([[Delete]]) elimina as formas selecionadas. A opção {{ui:editor.tool.undo}} recupera-as.

### Desagrupar

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) volta a separar o grupo selecionado nas formas que o constituem. Também separa um corpo criado a partir de um esboço com vários contornos distintos num corpo por contorno, cada um com o seu próprio esboço.

### Definições da área de trabalho

{{ui:editor.workspaceSettings}} abre as definições da área de trabalho: unidade, dimensões da base, impressora, grelha, cores, luz e outras opções. Mais informações em [Vista e plano de trabalho](chapter:view-and-workplane).

### Tema

{{ui:common.theme}}, na barra superior, permite escolher o aspeto do layerling: igual ao do sistema, claro, prata, escuro ou grafite.

### Mudar o nome do projeto

= {{ui:dashboard.nameAndDescription}} abre uma única janela para o nome e a descrição do projeto.

{{ui:editor.renameProject}}: o lápis junto do nome, na barra superior. Introduz o novo nome e prime [[Enter]]. O botão ao lado, {{ui:dashboard.nameAndDescription}}, abre uma única janela para os dois, o nome e a descrição.

### Nome do projeto

O nome do projeto ({{ui:confirm.projectName}}) aparece na barra superior. Clica nele, escreve o nome e prime [[Enter]] para o guardar.

### Opções de visibilidade

{{ui:editor.visibilityOptions}}, a seta junto do ícone do olho, reúne as opções para mostrar ou ocultar a lista de objetos, os elementos que ocultaste, tudo exceto a seleção ({{ui:contextMenu.hideOthers}}), as notas e as zonas em balanço da impressão. Mais informações em [Selecionar e organizar](chapter:select-and-arrange).

### Ocultar seleção

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) oculta as formas selecionadas. Estas mantêm-se no projeto e na lista de objetos; podes voltar a mostrá-las através de {{ui:editor.visibilityOptions}}.

### Pesquisar comandos

{{ui:palette.open}}: escreve o que procuras, seja uma ferramenta, uma forma ou uma definição, e clica no resultado.

### Ocultar controlos da câmara

{{ui:camera.hide}} recolhe os controlos da câmara à esquerda, libertando espaço na área de trabalho; {{ui:camera.show}} volta a mostrá-los.

### Grelha de ajuste

{{ui:inspector.snapGrid}}, na parte inferior das propriedades, define o incremento ao qual se ajustam os movimentos e o redimensionamento. Ao lado, o pequeno seletor **mm | in** permite mudar a unidade. Mais informações em [Vista e plano de trabalho](chapter:view-and-workplane).

### Unidade e escala

O seletor **mm | in**, junto de {{ui:inspector.snapGrid}}, altera a unidade, a grelha da base e o incremento de ajuste deste projeto. Quando o projeto inclui blocos de construção ou usa a unidade **stud**, aparece um terceiro botão {{icon:BrickUnitIcon}} ao lado. O botão da unidade em uso mostra a escala escolhida nas definições (cm, m ou ft em vez de mm ou in), e a respetiva dica indica a escala completa, por exemplo 1:10 (centímetros).

### O rodapé

No fundo da janela: {{ui:dashboard.sponsor}} abre a página onde podes apoiar o projeto; {{ui:dashboard.userGuide}} abre este guia; {{ui:dashboard.faq}} abre a página de perguntas frequentes; {{ui:dashboard.forum}} leva ao espaço para perguntas, ideias e comunicação de erros (as discussões no GitHub ou, em alemão, o fórum do drucktipps3d); **Facebook** leva ao grupo de utilizadores aí; {{ui:editor.bugReport}} cria um ZIP para comunicar um erro; **GitHub** abre o projeto no GitHub; e o número da versão abre as notas da versão. As ligações para as informações legais e a política de privacidade dizem respeito à entidade responsável pela cópia do layerling que utilizas. Na página inicial, {{ui:dashboard.shortcutsLink}} abre a lista de atalhos de teclado, e a ficha técnica e a política de privacidade ficam na linha pequena abaixo, ao lado da nota sobre a marca. **Logos**, ao lado de **Facebook** na página inicial, leva aos logótipos, faixas de perfil e selos para transferir.

### Modo foco

= Dá mais espaço ao trabalho ao ocultar a barra de título e o rodapé; clique no botão de saída na barra compacta de foco ou prima [[Ctrl]]+[[Shift]]+[[F]] para voltar.

Num ecrã pequeno, o {{ui:focusMode.enter}} deixa a linha do título e o rodapé para o trabalho: o botão com as duas setas para fora no canto superior direito, [[Ctrl]]+[[Shift]]+[[F]] ou a pesquisa de comandos ativam-no. O friso sobe e a vista chega até ao limite da janela. Uma pequena barra por baixo do friso mantém a casinha para a página inicial, o botão mais para {{ui:dashboard.createDesign}}, os separadores {{ui:editor.modeGeometry}} e {{ui:editor.modeSketch}}, a lupa, as definições e o botão com as duas setas para dentro, que termina o modo; arraste a barra pela pega para outro sítio, e um duplo clique na pega volta a colocá-la no lugar. O layerling lembra a escolha neste navegador e, enquanto o navegador ocupa o ecrã inteiro (F11), passa sozinho para o modo foco.
A barra também mostra o nome do projeto; clica nele para lhe mudar o nome sem sair do modo foco.
Deixa o ponteiro do rato na margem inferior da janela para mostrar o rodapé sobre a vista; desaparece novamente pouco depois de o afastar.

### Pré-visualização e apresentação

Para olhar para o modelo sem o editor à volta, [[Ctrl]]+[[Alt]]+[[P]] liga a {{ui:viewMode.preview}}: o friso, a linha do título, o rodapé, a lista de objetos, as propriedades e a barra da câmara desaparecem, e o plano de trabalho com a sua grelha e o cubo de vista ficam. [[Ctrl]]+[[Alt]]+[[F]] liga a {{ui:viewMode.presentation}}: fica só o modelo, sem plano de trabalho nem seleção, e o navegador ocupa o ecrã, para mostrar um projeto ou para uma captura de ecrã limpa. A mesma tecla, [[Esc]] ou o botão no canto superior direito repõe tudo como estava; ambas estão também na pesquisa de comandos. Funcionam também num esboço aberto: na pré-visualização continua a desenhar, e [[Esc]] termina primeiro a linha, a ferramenta e a seleção, depois a vista; a apresentação mostra só o desenho, para mover e ampliar, sem a plataforma giratória. Na apresentação, [[T]] ou o botão {{ui:viewMode.turntable}} roda a vista devagar à volta do modelo, para o mostrar ou para um vídeo curto do ecrã; arrastar com o rato segura-a. Com várias placas de impressão, o prato giratório roda em torno das peças da placa atual e, ao sair da apresentação, voltam a vista e o zoom anteriores. {{ui:viewMode.save}}, ao lado, faz de uma volta completa um ficheiro para enviar, por exemplo a um cliente: um vídeo de 12 segundos ou um GIF animado que se reproduz sozinho em muitos e-mails e fóruns. Começa com o ângulo e o zoom visíveis, mostra só o modelo e tem o nome do projeto; [[Esc]] cancela. {{ui:viewMode.background}} dá à apresentação uma cor própria, para que as peças brancas ou muito claras se destaquem: uma das cores prontas, qualquer cor do campo de cores ou um valor hexadecimal. A escolha fica para a próxima vez e vale também para o ficheiro guardado, enquanto o editor mantém o seu fundo; {{ui:viewMode.backgroundEditor}} anula-a. Um esboço aparece sobre a cor da sua folha. {{ui:viewMode.text}} coloca algumas linhas num canto ao lado do modelo, por exemplo o nome, o cliente e a data, nas cores que quiser e com ou sem uma caixa por trás. Também aparecem no ficheiro guardado. Pertencem ao projeto e seguem no seu ficheiro `.lyl`, onde qualquer pessoa que o receba as pode ler. {{ui:viewMode.explode}} afasta as peças com um controlo deslizante e mostra como encaixam: com {{ui:viewMode.explodeAll}}, para longe do centro; caso contrário, ao longo de X, Y ou Z. Ao longo de um eixo, a primeira peça fica no lugar e as outras afastam-se dela pela ordem em que estão umas sobre as outras; numa caixa é Z, com a placa, a tampa e os parafusos por cima. As peças de um conjunto movem-se separadamente; um grupo, como uma só. O ficheiro guardado mostra as peças como o controlo as deixa. O projeto não muda, e cada apresentação começa em 0 %.

![O modo de pré-visualização: ficam só o plano de trabalho com a grelha, o cubo de vista e o modelo, e em cima à direita o botão Sair da pré-visualização.](shot:preview-mode)

## A tua primeira peça

Como exemplo, vamos criar um bloco com um furo.

1. Clica em {{ui:editor.addShape}} no friso e escolhe {{ui:shape.box}}. A forma passa a acompanhar o ponteiro do rato. Clica no plano de trabalho para a colocar.
2. À direita, define as dimensões, por exemplo 40 mm de comprimento, 40 mm de largura e 20 mm de altura.
3. Coloca um {{ui:shape.cylinder}} ao centro da mesma forma, com 14 mm de diâmetro e 30 mm de altura. Deve ser mais alto do que o bloco para o atravessar completamente.
4. Seleciona o cilindro e clica em {{ui:inspector.hole}}, à direita. Fica transparente: o sólido transformou-se numa ferramenta que remove material.
5. Seleciona as duas formas e clica em {{ui:editor.tool.group}}. O bloco passa a ter um furo.

![O cilindro é uma forma de corte e sobressai pela face superior do bloco.](shot:hole-before)

![Depois de agrupar, o bloco tem um furo.](shot:hole-after)

É assim que se criam furos, ranhuras e cavidades. O capítulo [Sólidos e formas de corte](chapter:solids-and-holes) explica o processo em detalhe.

## Novidades desde a tua última visita

= Abre a lista de novidades de cada versão, da mais recente para a mais antiga.

Quando voltas a abrir o layerling após uma atualização, um cartão na página inicial apresenta as novidades desde a tua última visita: todas as versões entretanto publicadas, começando pela mais recente. Após uma ausência prolongada, podes percorrer a lista dentro do cartão. Por baixo, {{ui:whatsNew.earlier}} acrescenta também as versões anteriores à tua última visita. Fecha o cartão com {{ui:whatsNew.dismiss}} e este só volta a aparecer na próxima atualização. A opção {{ui:whatsNew.footerLink}}, no rodapé da página inicial, permite voltar a consultar as novidades mais recentes a qualquer momento. No editor, o botão {{ui:whatsNew.footerLink}} ao lado de {{ui:editor.guide}}, no canto superior direito, ou a pesquisa de comandos abre a mesma lista; esta fica aberta ao lado do teu projeto enquanto experimentas as novidades. O navegador memoriza a última versão que viste, sem enviar para fora qualquer informação sobre ti.

De vez em quando aparece por cima um segundo cartão: um aviso do autor do layerling, por exemplo sobre uma pausa em que as respostas demoram mais. Só aparece nos dias para que foi pensado, e {{ui:announcement.hide}} esconde-o. Alguns, como uma mensagem de boas festas, ficam fixos nos primeiros dias e só depois podem ser ocultados.

Numa cópia do layerling instalada no teu computador ou servidor, o aviso de atualização disponível inclui o botão {{ui:update.previewShow}}, que apresenta as novidades antes de instalares a atualização. A lista só é obtida do GitHub quando primes o botão.

## Do projeto à impressão

Quando a peça estiver concluída, clica em {{ui:editor.export}}, escolhe STL ou 3MF e descarrega o ficheiro. Abre-o no teu programa de preparação da impressão, por exemplo Bambu Studio, PrusaSlicer, OrcaSlicer ou Cura. Se selecionares a tua impressora nas definições, podes verificar durante a modelação se a peça cabe na base de impressão. Mais informações em [Impressão](chapter:printing).

> **Dica:** Se já usas o Tinkercad, vais perceber rapidamente como funciona: a base, as formas, os sólidos e as formas de corte, o agrupamento, o alinhamento e o espelhamento funcionam de forma muito semelhante. As principais novidades são os chanfros e arredondamentos, a criação de cavidades, as roscas e os esboços. Também podes trazer os teus projetos do Tinkercad; consulta [Ficheiros, gravação e partilha](chapter:files-and-saving).
