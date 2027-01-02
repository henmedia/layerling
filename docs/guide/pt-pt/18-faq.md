---
title: Perguntas frequentes
summary: Respostas curtas ao que mais se pergunta, sobre guardar, modelos grandes, arredondamentos, IA e impressão, cada uma com o caminho para a explicação completa.
contents: questions
---

Cada resposta é curta e termina com o local deste guia que explica tudo ao pormenor. A caixa de pesquisa no topo encontra uma pergunta por qualquer palavra que contenha.

## Guardar e cópias de segurança

### Onde ficam guardados os meus projetos? Existe uma nuvem?

No navegador do teu próprio computador. Não há conta nem nuvem, e nada é carregado para a Internet; cada alteração é guardada automaticamente. Quem executa o layerling num servidor próprio também pode guardar aí os projetos numa pasta partilhada.

Mais informações: [Onde ficam os teus projetos](chapter:files-and-saving#where-your-designs-live)

### Os meus projetos desapareceram. O que aconteceu?

Os projetos ficam num único navegador de um único computador. Desaparecem quando os dados que o navegador guardava da página são apagados, e não aparecem noutro navegador nem noutro computador. O Chrome faz isso sempre que todas as janelas se fecham, incluindo a app instalada, se estiver configurado para apagar os dados dos sites ao fechar; desative isso em `chrome://settings/content/siteData`. Nesse caso, o tema e as restantes definições também voltam ao predefinido. O Safari no Mac, no iPhone e no iPad elimina os dados de uma página ao fim de sete dias sem visitas, a não ser que o layerling esteja instalado como aplicação. Se tiveres uma cópia de segurança, {{ui:dashboard.restoreBackup}} na página inicial recupera os projetos, com as respetivas pastas e imagens. Se o cartão de um projeto continua lá, mas o conteúdo desapareceu, o layerling não o abre vazio, para que nada seja guardado por cima; recupere-o com {{ui:dashboard.restoreBackup}} ou {{ui:backups.title}}. Se houver projetos que perderam o conteúdo, {{ui:dashboard.backupAll}} indica-os antes da cópia, e a pasta de cópias fica como está, para que uma cópia mais antiga que ainda os contém não seja substituída.

Mais informações: [Os teus projetos, a tua cópia de segurança](chapter:files-and-saving#your-designs-your-backup)

### Como faço uma cópia de segurança de tudo, também automaticamente para uma pasta?

{{ui:dashboard.backupAll}} na página inicial reúne todos os projetos num único ficheiro ZIP. Além disso, o layerling guarda por si próprio versões anteriores de cada projeto e, no Chrome e no Edge, pode gravar cada uma delas como ficheiro .lyl numa pasta à tua escolha. As versões guardadas no navegador perdem-se quando se perdem os dados do navegador, por isso não substituem o ZIP nem a pasta.

Mais informações: [Versões anteriores](chapter:files-and-saving#earlier-versions)

### Porque é que o navegador diz que a minha pasta de cópias de segurança contém ficheiros de sistema?

A mensagem vem do navegador, não do layerling, e não significa que haja algum problema com os teus ficheiros. O Chrome e o Edge não abrem as próprias pastas Transferências, Documentos e Ambiente de Trabalho a nenhuma página web, seja qual for o seu conteúdo. Cria uma pasta lá dentro, por exemplo «layerling backups» em Transferências, e escolhe-a em {{ui:backups.folder}}. Uma pasta noutro disco ou sincronizada com a nuvem é ainda mais segura, porque sobrevive a uma avaria do disco.

Mais informações: [Versões anteriores](chapter:files-and-saving#earlier-versions)

### Como faço uma cópia de segurança para uma pasta no iPhone ou iPad?

No iPhone e no iPad, {{ui:dashboard.backupAll}} entrega o ficheiro ZIP ao menu de partilha. Escolhe "Guardar em Ficheiros" e uma pasta, por exemplo no iPad ou no iCloud Drive. Se o empacotamento demorar mais, um toque em {{ui:status.backupShareNow}} na mensagem abre o menu, porque o Safari exige um toque recente. Se fechares o menu sem guardar, a mensagem oferece {{ui:status.saveAsDownload}}. Como transferência, o Safari pergunta se queres transferir o ficheiro "em layerling.com"; quer dizer: de layerling.com.

Mais informações: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Faltam ficheiros do Dropbox no layerling num iPad. O que fazer?

O layerling só vê o que a app Ficheiros mostra, porque a janela de ficheiros no iPad é a do sistema. Se lá faltarem pastas ou ficheiros embora a app Dropbox os mostre, abre o Dropbox no iPad, vai a Account → Settings → Files e escolhe “Convert all to classic integration”. Depois abre os Ficheiros e vê o Dropbox outra vez.

Mais informações: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Que ZIPs de cópia de segurança preciso de guardar?

Cada ZIP de {{ui:dashboard.backupAll}} contém todos os projetos deste navegador nesse momento, com as suas pastas e as suas formas próprias, por isso o mais recente sozinho recupera tudo. Os ZIPs mais antigos só são precisos para um projeto que entretanto apagaste ou para um estado anterior de um projeto. Guardar os últimos e um por mês é mais do que suficiente.

Mais informações: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Como levo um projeto para outro computador ou navegador?

Guarda-o como ficheiro .lyl a partir da janela de exportação e abre esse ficheiro no outro computador a partir da página inicial. Para todos os projetos de uma vez, usa {{ui:dashboard.backupAll}} aqui e {{ui:dashboard.restoreBackup}} lá; os projetos que já existam não são adicionados duas vezes. Se a cópia tem uma versão mais recente de um projeto que já existe, é-lhe perguntado: {{ui:backupDiffers.replace}} ou {{ui:backupDiffers.copy}}. Assim dois computadores mantêm-se iguais: {{ui:dashboard.backupAll}} num, {{ui:dashboard.restoreBackup}} no outro.

Mais informações: [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on)

### O que acontece quando limpo os dados do navegador?

Os projetos guardados nesse navegador são eliminados, tal como as versões anteriores que o layerling aí guardava. Um ZIP criado com {{ui:dashboard.backupAll}}, os teus ficheiros .lyl e uma pasta de cópias de segurança no teu disco não são afetados. Faz primeiro a cópia de segurança e só depois limpa.

Mais informações: [Os teus projetos, a tua cópia de segurança](chapter:files-and-saving#your-designs-your-backup)

### As minhas definições não ficam para novos projetos. O que faço?

As alterações na janela de definições aplicam-se ao projeto aberto. Para que cada novo projeto, e cada ficheiro STL ou 3MF que abrir, comece com elas, prima {{ui:workspace.makeDefault}} no fundo da janela de definições; o botão mostra então {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} nas propriedades de uma forma guarda apenas o tamanho, as definições e a cor desse tipo de forma. Um ficheiro .lyl traz as suas próprias definições; {{ui:workspace.useMyDefault}} dá as suas a esse projeto. No layerling.com a predefinição fica no armazenamento do navegador, por isso limpar os dados do navegador, também ao fechá-lo, apaga-a.

Mais informações: [A janela de definições](chapter:view-and-workplane#a-janela-de-definicoes)

### Como reutilizo peças noutros desenhos?

Uma peça que vai entrar em muitos projetos guarda-se em {{ui:myShapes.title}}: seleciona-a, abre a biblioteca de formas e clica em {{ui:myShapes.saveSelection}}. Depois podes inseri-la em qualquer projeto com um clique ou arrastando-a. Se as peças selecionadas devem antes passar a ser um projeto próprio, para começar algo novo a partir delas, usa {{ui:newFromSelection.command}} (ou [[Shift]]/[[Ctrl]]+clique no botão mais); podes deixar o projeto aberto inalterado, remover as peças copiadas dele ou abrir o novo projeto imediatamente.

Mais informações: [Formas personalizadas](chapter:shapes#formas-personalizadas), [Novo projeto a partir da seleção](chapter:shapes#novo-projeto-a-partir-da-selecao)

### Como volto a um estado anterior?

Anular recua passo a passo. A vista do histórico mostra cada passo com um controlo deslizante sem alterar o projeto, e pode criar um projeto novo a partir de qualquer um deles. Para um estado de há umas horas ou da semana passada, a lista de versões anteriores abre uma versão antiga como projeto novo e deixa o atual como está.

Mais informações: [Olhar para trás: a vista do histórico](chapter:select-and-arrange#looking-back-the-history-view) e [Versões anteriores](chapter:files-and-saving#earlier-versions)

### O STL e o 3MF podem ir diretamente para a pasta do meu projeto? E como volto a ter uma transferência?

No Chrome e no Edge, a primeira exportação de um projeto pergunta onde guardar, e as exportações seguintes gravam no mesmo ficheiro sem perguntar. O próprio projeto (LYL) funciona da mesma forma, e [[Ctrl]]+[[S]] volta a guardar no ficheiro dele. O Firefox e o Safari fazem sempre uma transferência; nas definições do navegador, podes fazer com que ele pergunte onde guardar cada ficheiro. Se quiseres uma transferência de cada vez, ativa nas definições {{ui:workspace.stlAsDownload}} para STL e 3MF, e {{ui:workspace.lylAsDownload}} para o projeto.

Mais informações: [Exportar](chapter:files-and-saving#exporting) e [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on)

### A janela de gravação fechou-se e não há nenhum ficheiro. Porquê?

O navegador comunica uma janela que não conseguiu usar da mesma forma que uma que cancelaste, e um ficheiro que um antivírus bloqueie também não pode ser gravado. A mensagem no topo propõe então {{ui:status.saveAsDownload}}, que coloca o ficheiro nas tuas transferências. Para dispensar a janela de vez, ativa {{ui:workspace.lylAsDownload}} e {{ui:workspace.stlAsDownload}} nas definições.

Mais informações: [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on)

## Instalação e atualizações

### Existe uma aplicação para transferir?

O layerling instala-se a partir do navegador: fica então com um ícone e uma janela próprios e arranca sem rede. Não há nenhum instalador para transferir, e também não haverá um para Windows, macOS, iOS, iPadOS, Linux ou qualquer outro sistema: a versão do navegador já funciona em quase todas as plataformas, uma versão para cada sistema teria de ser compilada de novo a cada atualização, isso custa dinheiro, e as aplicações para dispositivos Apple só podem ser compiladas em equipamento Apple. Essas versões não trariam vantagem alguma em desempenho, segurança ou qualquer outra coisa; antes pelo contrário: trariam lastro extra, porque cada uma teria de incluir o seu próprio servidor web. O original está apenas em layerling.com. **Não transfiras nem executes um instalador "layerling" para qualquer sistema vindo de outro site:** não vem do layerling e pode conter software malicioso. Para estares do lado seguro, obtém o layerling sempre e apenas em layerling.com. Para executares a tua própria cópia, há um arranque rápido para Windows, um para Mac e uma imagem Docker.

Mais informações: [Instalar como aplicação](chapter:offline-and-install#installing-as-an-app) e [Executar por conta própria](chapter:offline-and-install#running-it-yourself)

### O layerling funciona sem Internet?

Sim, depois da primeira visita arranca sem rede, de preferência instalado como aplicação — assim que a cópia offline fica guardada em segundo plano, o núcleo CAD também fica no teu computador. Apenas os conjuntos de carateres japoneses e chineses e as imagens do guia são obtidos quando necessários. Dos idiomas da interface, a cópia offline contém o inglês e os que usas aqui; escolhe outro uma vez enquanto tiveres ligação, e também funciona offline.

Mais informações: [Instalar como aplicação](chapter:offline-and-install#installing-as-an-app)

### Como obtenho uma atualização?

Chega por si. Uma página aberta deteta uma versão nova e mostra um cartão com as novidades; {{ui:newVersion.reload}} guarda primeiro o projeto aberto e depois carrega a versão nova. A página inicial também indica quando há uma versão mais recente.

Mais informações: [Atualizações](chapter:offline-and-install#updates)

### Como executo o layerling no meu próprio computador ou servidor?

Existe um arranque rápido de uma linha para Windows e Mac, uma imagem Docker pronta (`henmedia/layerling` no Docker Hub e `ghcr.io/henmedia/layerling` para amd64 e arm64) e uma exportação estática para qualquer servidor web. Sirva a exportação estática na raiz de um endereço (não numa subpasta nem aberta diretamente do disco); com uma pasta `store` gravável e PHP oferece também armazenamento partilhado. Em Docker ou Node, `LAYERLING_SHARED_PROJECTS_DIR` ativa o armazenamento partilhado no servidor, e uma cópia local disponibiliza também a ponte MCP para ferramentas de IA.

Mais informações: [Executar por conta própria](chapter:offline-and-install#executar-por-conta-propria)

### A minha própria cópia para com "JavaScript heap out of memory". E agora?

O pequeno servidor no teu computador ficou sem memória enquanto preparava o layerling. Isto acontecia em computadores com cerca de 8 GB de memória; as versões mais recentes precisam de muito menos. Fecha a janela "layerling server" e inicia o layerling com o atalho "Start layerling": primeiro transfere a atualização. Se transferiste o layerling como ficheiro ZIP, transfere o atual. Até a tua cópia voltar a funcionar, podes usar layerling.com, que não precisa de servidor no teu computador. Os projetos da tua própria cópia não aparecem lá, porque o navegador guarda-os separadamente para cada endereço; não estão perdidos.

Mais informações: [Executar por conta própria](chapter:offline-and-install#executar-por-conta-propria)

### Que navegadores e tablets funcionam?

Chrome, Edge, Firefox e Safari, num computador, num tablet ou num telemóvel; a vista 3D precisa de WebGL. Há algumas coisas que só o Chrome e o Edge conseguem fazer: gravar nos teus próprios ficheiros e pastas, usar a pasta de cópias de segurança e abrir ficheiros .lyl com um duplo clique. Num tablet, um dedo faz o que faz o botão esquerdo do rato. O Brave também consegue gravar nos teus ficheiros e na pasta de cópias, se abrires `brave://flags`, puseres **File System Access API** em Enabled e reiniciares o Brave; aí vem desligado de início. Num tablet, uma pressão longa abre o menu de clique direito com {{ui:contextMenu.selectMultiple}}, dois dedos fazem zoom e movem a vista, e {{ui:camera.touchRotate}} juntamente com o botão de pegas táteis na barra de vistas evitam movimentos acidentais; um Apple Pencil ou S Pen trabalha com maior precisão do que um dedo. No iPad ou iPhone, instala o layerling através de Partilhar → «Adicionar ao ecrã principal» para que a regra dos sete dias do Safari não apague os teus projetos.

Mais informações: [Dedos e caneta](chapter:tablet-and-touch#fingers-and-a-stylus)

### Porque é que a minha barra de vistas está em duas colunas?

Porque a vista 3D não é suficientemente alta para uma só coluna; em duas, nenhum botão fica abaixo do limite inferior. Controlos maiores ({{ui:workspace.toolbarSize}}) precisam de mais altura: numa coluna, a barra pede uma janela do navegador com cerca de 1030 px de altura com controlos médios e cerca de 1430 px com grandes. Com {{ui:workspace.measureBar}} ativado, a barra tem menos três botões e fica numa coluna logo a partir de cerca de 920 px (médios) ou 1270 px (grandes).

Mais informações: [A barra de vistas](chapter:view-and-workplane#the-view-bar)

### O meu rato 3D não é reconhecido ou roda ao contrário. O que posso fazer?

No Chrome ou no Edge, abre as definições, clica em {{ui:workspace.spaceMouseConnect}} em {{ui:workspace.controls}} e escolhe o dispositivo; só é necessário fazê-lo uma vez. Alguns ratos 3D também são reconhecidos pelo navegador como comandos de jogo: nesse caso, o layerling passa a usar o rato assim que moves o manípulo, sem esse clique. Uma direção invertida assinala-se por baixo do botão; cada uma das duas formas guarda as suas marcações à parte. Os botões adicionais do rato não são usados. No Firefox e no Safari, ou com o 3DxWare, o controlador da 3Dconnexion, assinala antes {{ui:workspace.spaceMouse3dx}}: o 3DxWare passa a mover a vista em qualquer navegador, e os botões do rato podem executar comandos do layerling, configurados nas definições do 3DxWare. A vista mantém-se sempre nivelada, pelo que inclinar o manípulo para a esquerda ou para a direita não a move.

Mais informações: [Navegar pela cena](chapter:view-and-workplane#moving-around)

### O meu projeto fecha e aparece a página inicial enquanto movo a vista. Porquê?

Um rato com roda inclinável pode enviar “Retroceder” ao navegador quando carregas na roda um pouco de lado. Enquanto manténs premido o botão do meio, o layerling ignora o Retroceder. Se uma inclinação ou um botão lateral ainda te tirar, abre as definições e, em {{ui:workspace.controls}}, desativa {{ui:workspace.browserBackLeaves}}.

Mais informações: [Navegar pela cena](chapter:view-and-workplane#moving-around)

### Um clique em Cima no cubo de vista faz rodar todo o meu projeto. Porquê?

Cima roda sempre a vista para que a frente da base fique em baixo. Se estava a olhar de trás ou de lado, o projeto dá a volta para lá chegar. Para manter a vista rodada como está, abra as definições e em {{ui:workspace.appearance}} ative {{ui:workspace.viewCubeKeepsTurn}}: Cima e Baixo, e as teclas [[5]] e [[6]], passam a olhar a direito para baixo ou para cima e mantêm a rotação, arredondada ao quarto de volta mais próximo.

Mais informações: [Aspeto: a vista](chapter:view-and-workplane#appearance-the-view)

### Clicar num lado do cubo de vista bloqueia a vista. Como rodá-la livremente?

Com {{ui:workspace.viewCubeLocksSideView}} ativo (por predefinição está desligado), clicar num lado do cubo de vista ou premir [[1]] a [[6]] mantém a vista plana desse lado até a libertares com [[Esc]], no cadeado do cubo ou no mesmo lado novamente. Se preferires rodar a vista livremente de imediato, abre as definições e em {{ui:workspace.appearance}} desativa {{ui:workspace.viewCubeLocksSideView}}. Aplica-se a todos os projetos neste navegador.

Mais informações: [Aspeto: a vista](chapter:view-and-workplane#appearance-the-view)

### Porque cintilam duas faces niveladas, ou como vejo que duas faces estão niveladas?

Abre as definições e procura {{ui:workspace.flushFaces}} em {{ui:workspace.appearance}}. Por predefinição está em {{ui:workspace.flushFacesHatch}}, evitando a cintilação nas faces niveladas e assinalando com hachura diagonal calma as faces planas sobrepostas dos corpos selecionados face aos restantes corpos visíveis (malhas muito finas com mais de 20 000 triângulos são omitidas). Escolhe {{ui:workspace.flushFacesCalm}} se preferires uma vista estável sem quaisquer marcas, ou {{ui:workspace.flushFacesFlicker}} para repor a cintilação anterior (que varia consoante a placa gráfica e o navegador).

Mais informações: [Aspeto: setas dos eixos e linhas de aresta](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### As medidas ou as pegas tapam a minha peça pequena. Como as oculto?

[[Q]] oculta as medidas e [[Shift+Q]] as pegas à volta da seleção; a mesma tecla volta a mostrá-las. As setas e o arrastar continuam a funcionar, e mantendo [[V]] premido vê-se tudo por um momento. Para esconder mais, como a grelha ou as linhas-guia, usa {{ui:detail.title}} na barra de vistas.

Mais informações: [Nível de detalhe](chapter:view-and-workplane#nivel-de-detalhe)

### Como movo uma forma na vertical para cima ou para baixo com as teclas de seta?

Seleciona a forma e prime [[Ctrl]]+[[↑]] ou [[Ctrl]]+[[↓]] ([[Cmd]] no Mac) para a subir ou descer, independentemente da vista. Na base, o movimento é a direito para cima e para baixo; num plano de trabalho que tenhas colocado, faz-se perpendicularmente a esse plano de trabalho. Sem [[Ctrl]], as teclas de seta movem a forma no plano de trabalho e seguem a vista: [[↑]] move sempre para longe de ti. Vista de cima (cubo de vista no canto superior esquerdo, «Cima»), coincidem exatamente com as direções no ecrã.

Mais informações: [Mover com o teclado](chapter:shapes#mover-com-o-teclado)

### Posso mover os painéis de ferramentas ou os menus para um segundo monitor?

Não. Como o layerling corre no navegador em vez de ser uma aplicação nativa de ambiente de trabalho, os navegadores não permitem arrastar painéis para fora da janela do navegador para outro ecrã e restringem janelas emergentes e janelas separadas porque esses mecanismos são frequentemente abusados — além de cada navegador os tratar de forma diferente. Colocar menus interativos em janelas separadas também impediria arrastar formas para o plano de trabalho, retiraria o foco do teclado aos atalhos e introduziria erros próprios de cada navegador. Para dois monitores, utiliza {{ui:camera.secondView}} na barra de vistas para abrir uma segunda vista 3D do projeto numa janela própria; na janela principal, os painéis de ferramentas podem ser movidos livremente ou recolhidos para deixar espaço para o plano de trabalho.

Mais informações: [Uma segunda vista numa janela própria](chapter:view-and-workplane#uma-segunda-vista-numa-janela-propria)

## IA

### Qual é a forma mais fácil de configurar uma IA?

Dá a uma IA que possa trabalhar no teu computador o endereço `https://github.com/henmedia/layerling` e pede-lhe que configure por ti o layerling com o respetivo servidor MCP. Precisa de um programa como o separador Code da aplicação Claude, o Claude Code, o Codex, o Antigravity ou o Grok Build. Para Windows e Mac, o guia também apresenta os passos um a um.

Mais informações: [Passo a passo para principiantes](chapter:ai-with-mcp#step-by-step-for-beginners)

### Porque é que a IA não consegue aceder a layerling.com?

A ponte entre a IA e o editor só existe numa cópia do layerling executada no teu próprio computador. Em layerling.com está sempre desligada, e uma conversa no navegador não consegue instalar nada. Por isso, a IA precisa de um layerling iniciado localmente e de um programa que fale MCP.

Mais informações: [Configuração](chapter:ai-with-mcp#setting-up)

### A aplicação instalada é uma cópia local?

Não, se a instalaste a partir de layerling.com: continua a ser o layerling.com numa janela própria, mesmo que também arranque sem internet. Numa cópia local há um pequeno servidor em execução no teu computador, e é através dele que a IA fala com o editor por MCP; a aplicação web não tem esse servidor. Depois do arranque rápido, a tua própria cópia funciona em `http://127.0.0.1:3000/`.

Mais informações: [Configuração](chapter:ai-with-mcp#setting-up)

### Que IA funciona, e quanto custa?

Qualquer programa que fale MCP; o guia descreve o Claude, o Codex, o Antigravity e o Grok Build. Um chat num site ou numa aplicação de telemóvel não chega ao layerling, porque não consegue iniciar nada no teu computador. O layerling em si não custa nada. O custo da IA depende do respetivo fornecedor: o separador Code da aplicação Claude, por exemplo, faz parte dos planos pagos do Claude.

Mais informações: [Configuração](chapter:ai-with-mcp#setting-up)

### O Gemini CLI deixou de funcionar. E agora?

Desde junho de 2026, a Google deixou de permitir que contas pessoais usem o Gemini CLI. Usa antes o Google Antigravity, a aplicação ou a ferramenta de linha de comandos `agy`: encontra sozinho a skill do layerling na pasta do projeto, e o servidor MCP vai para a configuração global dele.

Mais informações: [Antigravity](chapter:ai-with-mcp#antigravity)

### Como é que a minha própria cópia recebe atualizações?

Se a iniciares pelo atalho "Start layerling", ela descarrega a versão mais recente sempre que arranca, incluindo o servidor MCP. Se foi iniciada de outra forma, por exemplo pela IA com `npm run dev`, fica como está: a partir daí, inicia-a pelo atalho ou pede à IA que atualize o layerling (`git pull` e `npm install`) e o volte a iniciar. Depois, reinicia também o cliente de IA para que veja as novas ferramentas. Enquanto o layerling ainda estiver a correr, o atalho só o volta a abrir: fecha primeiro a janela "layerling server". A janela que o atalho abre diz se atualizou ou porque saltou a atualização, por exemplo porque foram alterados ficheiros na pasta. Não precisas do zip das notas de versão.

Mais informações: [Configuração](chapter:ai-with-mcp#setting-up)

### Que dados vão para o fornecedor da IA?

O que a IA lê: os objetos do projeto aberto e as imagens da vista que ela capta. Isso vai para o fornecedor do teu programa de IA como qualquer outra coisa que lá escrevas. A ponte em si é executada no teu computador, e sem uma IA nada sai dele.

Mais informações: [O que a IA pode fazer](chapter:ai-with-mcp#what-the-ai-can-do)

## Memória, velocidade e histórico

### Porque é que o layerling fica lento com o meu STL?

Um STL é uma malha de triângulos, e uma malha muito grande torna o editor mais lento, ocupa muita memória e torna a gravação demorada. O layerling avisa depois da importação a partir de 400 000 triângulos numa malha, ou de um milhão no projeto inteiro. Simplifica primeiro a malha, importa apenas as partes de que precisas ou constrói a peça com as formas do próprio layerling.

Mais informações: [Malhas grandes](chapter:files-and-saving#large-meshes)

### Porque é que as texturas de superfície demoram muito ou tornam o projeto lento?

{{ui:inspector.surfaceTexture}} subdivide o corpo numa malha fina de triângulos (até 600 000 triângulos) e cada passo do histórico guarda uma cópia dessa malha em memória. Aplique a textura apenas nas faces visíveis com {{ui:inspector.surfaceFacesPick}} (as outras mantêm poucos triângulos), utilize um {{ui:inspector.surfaceSpacing}} maior ou um {{ui:inspector.surfaceDetail}} menor e aplique a textura no fim, após cortes e arredondamentos. Para manter a vista 3D fluida, ative {{ui:workspace.fastMode}} nas definições.

Mais informações: [Uma textura de superfície](chapter:shapes#uma-textura-de-superficie)

### Porque faltam passos no meu histórico?

Há duas coisas que o encurtam. A definição {{ui:workspace.savedHistory}} mantém 100 passos por projeto, a não ser que a alteres, e os mais antigos são descartados. E quando um projeto é demasiado grande para ser guardado com o histórico completo, o layerling guarda-o com metade dos passos, depois novamente com metade, e avisa-te. O projeto em si é sempre guardado por inteiro.

Mais informações: [Histórico guardado](chapter:view-and-workplane#historico-guardado)

### O que faço quando o armazenamento do navegador está cheio?

Não feches nem recarregues o separador: as tuas alterações mais recentes só estão ali. Guarda primeiro uma cópia, exportando como .lyl. O aviso vermelho no editor tem para isso o botão {{ui:notice.designNotSavedSaveCopy}}: transfere o projeto tal como está agora, sem o histórico, e funciona mesmo quando o armazenamento está cheio. Depois liberta espaço: elimina passos na vista do histórico, remove projetos de que já não precises, ou faz uma cópia de segurança deles e elimina-os.

Mais informações: [Os teus projetos, a tua cópia de segurança](chapter:files-and-saving#your-designs-your-backup)

### O projeto não é guardado, embora o armazenamento esteja quase vazio. E agora?

Muitas vezes o navegador está configurado para apagar os dados dos sites ao fechar: nesse caso dá ao layerling.com apenas cerca de 300 MB mesmo indicando muito mais espaço livre, recusa guardar quando esse limite enche e também pode apagar os teus projetos quando todas as janelas fecham. Guarda primeiro os teus projetos: este exportando como .lyl, os outros com {{ui:dashboard.backupAll}} na página inicial. Depois permite que os sites guardem dados no teu dispositivo (no Chrome em `chrome://settings/content/siteData`; isto vale também para a app instalada). Só se não for essa a causa, elimina os dados do site layerling.com nas definições do navegador (no Chrome em `chrome://settings/content/all`), abre o layerling de novo e recupera tudo com {{ui:dashboard.restoreBackup}}. Se a mensagem voltar, vê quanto espaço livre resta no disco. O aviso vermelho pode ser recolhido numa pequena faixa com a seta no canto superior direito e movido pela barra de título.

Mais informações: [Os teus projetos, a tua cópia de segurança](chapter:files-and-saving#your-designs-your-backup)

### Qual o tamanho máximo de um projeto?

Não há um único número; depende de onde o projeto fica. No navegador, quem define o limite é o navegador, não o layerling: o Chrome e o Edge deixam um site usar até 60 % do disco, normalmente muitos gigabytes para todos os teus projetos juntos. Um projeto, como .lyl ou guardado numa só peça, pode ter até 512 MB comprimido e 1 GB descomprimido, e uma malha importada até cerca de 3,3 milhões de triângulos. Com armazenamento no teu próprio servidor, também 512 MB por projeto. O que mais aumenta um projeto costuma ser o histórico, porque cada passo guarda as suas malhas. A pequena barra em baixo, no centro da janela, mostra quão perto o projeto está disso: enche do verde ao vermelho passando pelo amarelo e laranja; ao apontar para ela, mostra o tamanho do histórico e quão cheio está o armazenamento do navegador, e um clique abre os passos do histórico com os seus tamanhos.

Mais informações: [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on)

### O meu projeto é demasiado grande para ser guardado. E agora?

O histórico e as malhas dele ocupam em conjunto demasiado espaço. O limite é de 64 MB para os dados do projeto em texto simples, antes de serem comprimidos; não é o tamanho do ficheiro no disco, que pode ir até 512 MB comprimido. O texto tem de ser lido de uma só vez no separador do navegador e convertido em objetos, o que ocupa várias vezes o seu tamanho em memória, e um separador recebe apenas alguns GB independentemente da RAM que o computador tiver. Antes de te avisar, o layerling já tentou com menos passos de histórico. Elimina o histórico na vista do histórico, simplifica as malhas importadas mais pesadas ou guarda um .lyl apenas com o estado atual. O aviso vermelho no editor tem o botão {{ui:historyView.delete}}, por isso não é preciso abrir a vista do histórico para isso. Se a mensagem diz que um objeto é demasiado grande, uma única malha ou um ficheiro importado ultrapassa o que um ficheiro de projeto comporta: aí não é o histórico que atrapalha, e só ajuda simplificar essa malha ou retirar o objeto.

Mais informações: [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on) e [Simplificar uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh)

### O navegador ficou sem memória. O que ajuda?

Isto acontece com malhas de milhões de triângulos, em que um único passo precisa de mais memória do que a que um separador do navegador recebe. Reduz os triângulos das malhas importadas com {{ui:editor.tool.simplify}}, fecha outros separadores e tenta novamente. Quando acontece ao guardar, um histórico mais curto também ajuda. O aviso vermelho no editor oferece {{ui:historyView.delete}} para isso.

Mais informações: [Malhas grandes](chapter:files-and-saving#large-meshes)

### Um projeto abre muito devagar ou não abre. O que posso fazer?

Na maioria dos casos, o histórico de passos para anular ficou muito grande. {{ui:dashboard.openWithoutHistory}}, no menu do projeto na página inicial, lê apenas o estado atual; os passos anteriores são eliminados definitivamente, por isso faz primeiro uma cópia de segurança do projeto se os quiseres manter. Uma versão anterior das cópias de segurança abre como um projeto novo.

Mais informações: [Fazer cópias de segurança e partilhar](chapter:files-and-saving#backing-up-and-passing-on)

### O layerling está aos soluços. Que definições ajudam?

{{ui:workspace.fastMode}}, nas definições, desativa as sombras, as linhas de aresta em todos os sólidos e a inércia da câmara, e desenha a vista apenas à resolução do ecrã. Verifica se o navegador usa a placa gráfica: em `chrome://gpu` ou `edge://gpu` deve aparecer «Hardware accelerated» junto a WebGL. A outra causa frequente são as malhas importadas grandes.

Mais informações: [Quando o layerling parece lento](chapter:view-and-workplane#quando-o-layerling-parece-lento)

### O editor fica parado ou calcula durante muito tempo. Espero ou recarrego?

Primeiro espera. Os cortes, os grupos e o trabalho nas arestas são calculados em segundo plano, e entretanto aparece {{ui:status.computing}}; as tarefas longas, como tornar um sólido oco, param por si com uma mensagem e não alteram nada. Se foi preciso reiniciar o núcleo CAD, a mensagem di-lo e não é necessário recarregar. Recarregar é seguro, porque cada alteração é guardada automaticamente, com uma exceção: enquanto o aviso vermelho {{ui:notice.designNotSavedTitle}} estiver visível, exporta primeiro um .lyl.

Mais informações: [Quando o layerling parece lento](chapter:view-and-workplane#quando-o-layerling-parece-lento)

### O layerling diz que não foi possível carregar uma parte. E agora?

Um ficheiro do programa não chegou, ou a cópia dele no teu computador está danificada. Os teus projetos guardados não são afetados. Com ligação à internet, volta à página inicial e abre o projeto outra vez: o layerling vai então buscar sozinho o ficheiro danificado ao servidor. Se a mensagem continuar, fecha o layerling por completo e abre-o de novo alguns minutos depois. Não limpes os dados do navegador por causa disto: os teus projetos também seriam eliminados.

Mais informações: [Atualizações](chapter:offline-and-install#updates)

### A vista 3D fica vazia, ou uma mensagem diz que não foi possível iniciá-la. E agora?

O navegador não conseguiu iniciar o WebGL, que desenha a vista 3D. A causa está no navegador ou no controlador gráfico, não no teu projeto, e os teus projetos guardados não são eliminados. Fecha outros separadores com conteúdo 3D e reinicia o navegador, ativa a aceleração por hardware, permite o WebGL se uma definição de privacidade ou uma extensão o bloquear, e atualiza o navegador e o controlador gráfico. Experimentar outro navegador é um teste rápido.

Mais informações: [Quando o layerling parece lento](chapter:view-and-workplane#quando-o-layerling-parece-lento)

## Modelos importados

### A vir de outro programa CAD: que tipos de ficheiros posso importar e o que é mantido?

Importe STEP sempre que o seu programa CAD o exportar: o STEP traz geometria CAD exata (arredondamentos, chanfros e faces curvas funcionam de imediato), nomes de peças, cores e montagens como conjuntos aninhados. STL, OBJ e 3MF entram como malhas de triângulos (3MF e OBJ com `.mtl` ou ZIP mantêm as cores, e faces pintadas no fatiador mantêm a pintura); execute {{ui:editor.tool.makeExact}} em malhas técnicas para reconstruir faces exatas. Para contornos 2D, DXF importa formas fechadas com 4 mm de altura, furos separados e arcos reais, SVG entra como corpo de esboço editável de 4 mm e imagens PNG/JPG são traçadas em esboços.

Mais informações: [Importar](chapter:files-and-saving#importar)

### «Simplificar malha» ou «Converter em sólido exato»: qual escolho?

{{ui:editor.tool.simplify}} mantém uma parte dos triângulos, pelo que um modelo pesado fica mais leve; continua a ser uma malha. {{ui:editor.tool.makeExact}} reconstrói um modelo feito de planos, cilindros, cones e esferas como um verdadeiro sólido CAD, para que os arredondamentos e os chanfros sigam arestas limpas e uma exportação STEP leve faces reais. Aceita até 400 000 triângulos; uma figura ou uma digitalização continua a ser uma malha. Para uma peça técnica grande: simplifica primeiro, com {{ui:simplify.keepEdges}} ativado, e depois converte-a em sólido exato.

Mais informações: [Simplificar uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh) e [Converter uma malha importada em sólido exato](chapter:files-and-saving#making-an-imported-mesh-exact)

### A minha malha tem demasiados triângulos para cortar. O limite é fixo?

Não. Os 250.000 triângulos são apenas o valor predefinido para cortar malhas importadas, para que os computadores mais lentos não bloqueiem. Guarda o projeto e clica, na mensagem, no botão que aumenta o limite; depois de um agrupamento, volta logo a agrupar. Também podes definir {{ui:workspace.booleanTriangleLimit}}, nas definições, em {{ui:workspace.appearance}}, até 5 milhões. Num computador rápido, um furo numa malha de 600.000 triângulos demora alguns segundos; com 2 milhões podem ser 20 segundos ou mais e vários GB de memória. Se for demasiado para o teu computador, reduz primeiro a malha com {{ui:editor.tool.simplify}}.

Muitas vezes nem precisas de agrupar: um furo que deixes sem agrupar é subtraído de cada corpo em separado quando exportas. É mais rápido, e um modelo de várias cores, como uma litofania, mantém as suas camadas de cor, que o agrupamento juntaria num só corpo. Se a exportação continuar a demorar e os corpos apenas se tocarem, assinala {{ui:export.keepOverlaps}} na janela de exportação.

Mais informações: [Simplificar uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh)

### Porque é que um corte falha, ou porque é que a minha malha «não é estanque»?

Um sólido só pode ser cortado quando a sua superfície é fechada. Se uma malha importada tiver falhas, o layerling indica o nome da peça e o número de arestas abertas e deixa-a de fora. Os buracos pequenos são fechados por ele próprio; os maiores têm de ser reparados no programa de onde veio o modelo ou numa ferramenta de reparação de malhas. A verificação de impressão mostra que sólido está aberto.

Mais informações: [Verificar a impressão](chapter:printing#checking-the-print)

### Como importo corretamente um SVG?

Um SVG entra como um sólido de esboço, com 4 mm de altura, e os seus pontos podem ser alterados no modo de esboço. Escreve a largura em milímetros na janela de importação antes de importar; sem um número, mantém o seu próprio tamanho. Um contorno que se cruza a si próprio entra com um vazio onde se sobrepõe, como o meio de uma estrela de cinco pontas desenhada num só traço; uma forma que não possa ser transformada num sólido fica de fora e é contada. Nesse caso, junta as partes e fecha os contornos no programa de desenho e importa novamente. Se os contornos não formam um corpo exato, o SVG entra como malha, e o editor avisa: uma malha não tem definições de preenchimento nem {{ui:nameTag.makeLayers}}. Converte primeiro o texto em caminhos no programa de desenho: as letras que continuam como texto não são lidas.

Mais informações: [Importar](chapter:files-and-saving#importing)

### Como obtenho o contorno ou a silhueta de um SVG com várias cores?

Um SVG com várias cores entra como um corpo por cor, por isso o preenchimento não pode ser definido para todos de uma vez. Seleciona todas as partes e clica em {{ui:camera.sketchFromOutline}} na barra de vistas: o contorno conjunto visto de cima passa a ser um novo esboço, e {{ui:sketch.finishSketch}} transforma-o num corpo. Nas propriedades, {{ui:prop.sketchSilhouette}} deixa os furos de fora e {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} transforma-o numa linha exterior. As partes coloridas ficam como estão.

Mais informações: [Preenchimento e silhueta](chapter:sketches#fill-and-silhouette)

### Como torno maciço um modelo importado oco?

Um modelo exportado com parede e interior vazio tem duas superfícies: a casca exterior e a interior. As duas pertencem uma à outra, por isso {{ui:inspector.separateParts}} não as separa. Coloca no modelo uma forma simples, como uma caixa ou uma esfera, de modo que cubra todo o vazio interior sem sair da parede, seleciona ambos e clica em {{ui:editor.tool.group}}: o modelo fica então maciço.

Mais informações: [Agrupamento](chapter:solids-and-holes#grouping)

### Posso suavizar uma malha ou mover pontos isolados?

Não. O layerling foi feito para corpos exatos, por isso não há uma ferramenta para suavizar ou esculpir uma superfície nem para arrastar pontos isolados. Suavize uma digitalização ou uma figura no MeshLab ou no Blender antes de a importar. Ainda assim, pode reparar aqui uma zona de uma peça: {{ui:editor.tool.deleteFace}} retira uma saliência ou um arredondamento de um corpo com faces exatas, {{ui:faceTool.title}} empurra uma face plana para fora ou para dentro, e {{ui:editor.tool.hull}} sobre duas caixas pequenas, uma de cada lado de um degrau, preenche o degrau. O que sobressai corta-se com uma forma definida como {{ui:inspector.hole}}.

Mais informações: [Eliminar faces](chapter:edges-and-hollowing#deleting-faces) e [Empurrar uma face para fora ou para dentro](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Arredondamentos e chanfros

### Como arredondo os cantos de uma caixa ou placa?

Para uma peça nova, usa {{ui:shape.roundedBox}} de {{ui:library.section.basic}}, ou um {{ui:shape.box}}, que se torna um assim que o arredondas. {{ui:prop.cornerFillet}} nas propriedades, ou o ponto no modelo, define o raio dos quatro cantos verticais, e estes continuam redondos quando mudas o tamanho. {{ui:prop.topBottomFillet}} arredonda também as arestas de cima e de baixo; deixa-o em 0 para uma placa plana. Num corpo que já existe, seleciona-o, clica em {{ui:editor.tool.fillet}}, depois em {{ui:edge.verticalEdges}}, define o tamanho e clica em {{ui:edge.apply}}.

Mais informações: [Chanfrar e arredondar arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Porque não é possível aplicar um arredondamento?

Na maioria dos casos é demasiado grande para o local: entraria nas faces vizinhas, ou a aresta curva mais apertado do que o raio. Muitas vezes bastam um ou dois milímetros a menos, e em ângulos agudos um arredondamento precisa de mais espaço do que o raio faz supor. Se não for possível arredondar as arestas em conjunto, escolhe menos de cada vez; a aresta que está a impedir é desenhada a vermelho. {{ui:edge.findLargest}} procura a medida por ti.

Para as arestas exteriores também há uma forma de contornar o problema: crie uma forma simples com o mesmo contorno e as mesmas medidas, como uma caixa ou uma cápsula, faça nela o chanfro ou o arredondamento, coloque-a exatamente sobre a sua peça, selecione as duas e clique em {{ui:editor.tool.intersect}}. Fica apenas o que as duas têm em comum, e assim a sua peça recebe as mesmas arestas. Deste modo só é possível retirar material.

Mais informações: [Chanfrar e arredondar arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Porque desapareceram os meus arredondamentos depois de alterar o esboço?

Se alterares o esboço com {{ui:inspector.editSketch}}, o sólido é construído de novo e tem arestas novas. O layerling volta a aplicar os arredondamentos e os chanfros nas arestas que ficam onde estavam as antigas, desde que o sólido tenha tantas arestas como antes. Com um canto a mais ou a menos, ficam de fora, e a mensagem diz quantos. Anular repõe tudo.

Mais informações: [Criar um sólido a partir dele](chapter:sketches#making-a-body-from-it)

### Porque não consigo selecionar algumas arestas de um modelo importado?

O STL, o OBJ e o 3MF trazem apenas triângulos, e as ferramentas de arestas funcionam em malhas com um máximo de 4000 triângulos. {{ui:editor.tool.makeExact}} transforma uma peça técnica num verdadeiro sólido CAD, no qual um furo tem um único rebordo redondo que um arredondamento pode seguir. Um ficheiro STEP traz geometria exata desde o início.

Mais informações: [Converter uma malha importada em sólido exato](chapter:files-and-saving#making-an-imported-mesh-exact)

### Como chanfrar ou arredondar aberturas num corpo com textura de superfície ou malha densa?

{{ui:inspector.surfaceTexture}} transforma a forma numa malha densa acima do limite de 4.000 triângulos de {{ui:editor.tool.chamfer}} e {{ui:editor.tool.fillet}}, e reduzir até 4.000 triângulos com {{ui:editor.tool.simplify}} estragaria as caneluras ou padrões finos. Aplica antes a textura no fim: desagrupa, clica em {{ui:inspector.surfaceRemove}} ([[Alt+X]]) para recuperar a forma exata lisa, agrupa-a com os furos, usa {{ui:editor.tool.chamfer}} ou {{ui:editor.tool.fillet}} nos rebordos e volta a aplicar {{ui:inspector.surfaceTexture}} como último passo (deixa {{ui:inspector.surfaceInside}} desligado ou usa {{ui:inspector.surfaceFacesPick}} para limitar o padrão às paredes exteriores). Numa malha STL importada, coloca um {{ui:shape.cylinder}} como furo faceado com o topo da abertura e com a altura do chanfro, ativa {{ui:inspector.keepProportions}} em {{ui:inspector.taper}}, torna {{ui:prop.topWidth}} maior do que {{ui:prop.bottomWidth}} no dobro do chanfro e agrupa para cortar um chanfro de 45° diretamente na malha.

Mais informações: [Uma textura de superfície](chapter:shapes#uma-textura-de-superficie) e [Chanfrar e arredondar arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Grupos, furos e medidas

### Porque é que os furos ficam ovais quando estico um grupo?

Um grupo redimensionado estica tudo o que contém, como se estivesse desenhado em borracha. Nas definições do grupo, escolhe {{ui:inspector.groupResizeKeepParts}} em {{ui:inspector.groupResize}}: as peças que atravessam o grupo esticam, e os furos e as peças pequenas mantêm o tamanho e a distância ao lado mais próximo.

Mais informações: [Redimensionar um grupo: manter furos e peças pequenas](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Porque é que a minha cauda de andorinha fica maior quando a transformo numa forma de corte?

Para que a outra metade deslize para dentro: como forma de corte, uma {{ui:shape.dovetail}} cresce de cada lado o valor de {{ui:prop.dovetailClearance}}, 0,2 mm no início. A largura e o comprimento mostrados continuam a ser os do sólido. O mesmo acontece com a forma {{ui:shape.profileBar}}. Se só precisas de um trapézio, põe {{ui:prop.dovetailClearance}} a 0 e o corte fica exatamente do tamanho do sólido. Se a peça estiver num grupo, abre-o com {{ui:group.edit}} e seleciona a peça para a alterar.

Mais informações: [Cauda de andorinha](chapter:threads-and-mechanics#cauda-de-andorinha)

### Como rodo as caudas de andorinha ao dividir uma peça?

Nas definições da cauda de andorinha, não com o plano: com {{ui:split.connectors.dovetail}} escolhido, desative {{ui:split.dovetailAutoTurn}} e ajuste {{ui:split.dovetailTurn}}. 0 coloca as linguetas ao comprido, 90 na transversal, e um ângulo intermédio roda-as nessa medida. {{ui:split.connectorCount}} define quantas linguetas ficam lado a lado. Rodar o projeto inteiro não ajuda, porque a direção automática segue a face de corte.

Mais: [Dividir](chapter:solids-and-holes#dividir)

### Porque é que a minha rosca mantém o mesmo tamanho quando aumento um grupo?

Uma rosca numa placa ou sem uma parede redonda à volta mantém o tamanho para que o parafuso continue a servir. Uma rosca na parede de um corpo redondo, como um frasco ou uma tampa, cresce de diâmetro com ele quando aumentas o grupo por igual em ambas as direções transversais ao eixo. O passo mantém-se igual. Redimensiona ambas as metades (frasco e tampa) por igual para continuarem a encaixar. Para definir o diâmetro por ti próprio, abre o grupo ou desagrupa-o, seleciona a rosca e escreve o diâmetro. Um furo roscado cortado diretamente num anel redondo e fino, sem furo próprio, também cresce com o anel.

Mais informações: [Redimensionar um grupo: manter furos e peças pequenas](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Porque é que o meu furo roscado mede menos do que o tamanho que escrevi?

A largura mostrada na vista num furo roscado inclui o chanfro da boca, que é mais largo do que a própria rosca. Se escreveres aí 97,5 mm, uma rosca com passo de 2 mm fica com cerca de 95,3 mm, e o passo também muda um pouco. Em vez disso, escreve a medida em {{ui:prop.diameter}} no painel de propriedades, para o furo e para o parafuso correspondente, e dá a ambos o mesmo valor em {{ui:prop.pitch}}. O valor de {{ui:prop.clearance}} é então somado ao furo e torna-o mais largo, nunca mais estreito. Medido entre as pontas da rosca, qualquer furo roscado é mais estreito do que o seu diâmetro. Se o furo for mais estreito numa ponta do que na outra, a rosca é cónica, muitas vezes por vir de um tamanho de tubo NPT cujas medidas foram alteradas depois. Clica em {{ui:inspector.threadMakeStraight}} nas propriedades, no furo e no parafuso. {{ui:prop.clearance}} só conta para {{ui:thread.bore}}: um {{ui:thread.rod}} usado como furo não tem folga. A linha por baixo de {{ui:prop.diameter}} mostra as duas larguras, e {{ui:thread.counterpart}} adiciona uma peça que serve, com a folga incluída.

Mais informações: [Roscas para impressão 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### Porque é que o meu cilindro continua redondo quando puxo um lado?

Um cilindro tem um só diâmetro, por isso cada pega muda os dois lados ao mesmo tempo, com {{ui:inspector.keepProportions}} ligado ou não. Para um oval, seleciona o cilindro e clica em {{ui:inspector.makeEllipse}} nas propriedades: passa a ser uma {{ui:shape.ellipse}}, o mesmo corpo, cujo comprimento e largura ajustas depois em separado. Um cilindro com chanfro, arredondamento ou parede, envolvido, fatiado ou agrupado, ou já transformado numa malha, não pode ser mudado assim; nesses casos, usa a {{ui:shape.ellipse}} desde o início.

Mais informações: [As definições da forma](chapter:shapes#the-shape-s-settings)

### O tamanho da minha peça muda quando rodo a roda do rato. Como evito isso?

Depois de clicar num campo numérico, a roda do rato altera o número enquanto o ponteiro estiver sobre o campo, com [[Ctrl]] em passos pequenos. Clica num espaço vazio depois de escrever e o campo deixa de reagir. Para proteger o tamanho de forma permanente, seleciona a peça e clica no escudo no topo das definições ({{ui:contextMenu.lockShape}}) ou prime [[Ctrl]]+[[Shift]]+[[L]]: a peça ainda pode ser movida, rodada e agrupada, mas mantém o tamanho. O mesmo clique ou atalho desbloqueia-a. Manter [[Ctrl]] (ou [[Cmd]] no Mac) ao rodar a roda do rato não altera o zoom da página do navegador em nenhum ponto do editor; utiliza [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] e [[Ctrl]]+[[0]] se quiseres ampliar a página.

Mais informações: [Selecionar](chapter:select-and-arrange#selecting)

### Porque é que o agrupamento falha, ou porque é que o resultado tem falhas?

Ou uma peça não está fechada, e a mensagem diz qual, ou duas peças quase se encontram sem se tocarem realmente. Desagrupa, alinha as peças com exatidão ou altera um pouco um tamanho ou uma posição, e volta a agrupar. As malhas muito densas acima do limite para cortar malhas importadas não são unidas de todo.

Mais informações: [Agrupar](chapter:solids-and-holes#grouping)

### Porque desapareceu uma peça quando agrupei?

Num grupo, os furos cortam todos os sólidos do grupo em que tocam. Uma peça que vai dentro de um furo, como um casquilho numa furação, também é cortada se agrupares tudo de uma vez. Desfaz o grupo com [[Ctrl]]+[[Shift]]+[[G]], agrupa primeiro o corpo com os seus furos, depois seleciona esse grupo juntamente com a peça e agrupa de novo. Assim os furos do primeiro grupo só cortam o que está dentro dele.

Mais informações: [Agrupar](chapter:solids-and-holes#grouping)

### Porque não consigo desagrupar um grupo?

O grupo ou conjunto está bloqueado, ou a sua forma está bloqueada (o cadeado ou o escudo no topo das definições está aceso e aparece um cadeado junto às pegas). Desbloqueie com [[Ctrl]]+[[L]] (ou [[Ctrl]]+[[Shift]]+[[L]] para o bloqueio de forma), ou clique no cadeado ou no escudo nas definições ou na lista de objetos; depois {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) e {{ui:inspector.separateParts}} voltam a funcionar.

Se dividir, escalar ou editar um grupo for recusado com uma mensagem que indica o nome de uma peça interior, essa peça tem a forma bloqueada (o seu escudo aparece ao expandir o grupo na lista de objetos). Seleciona o grupo e prime [[Ctrl]]+[[Shift]]+[[L]] ou clica no respetivo escudo para desbloquear o grupo e todas as peças com forma bloqueada no interior de uma só vez.

Mais informações: [Agrupar](chapter:solids-and-holes#grouping)

### Como altero uma peça dentro de um grupo?

Seleciona o grupo e prime [[E]], ou faz duplo clique nele. As peças ficam então separadas e podem ser alteradas; ao concluíres, o grupo é construído de novo. Os arredondamentos e os chanfros aplicados ao grupo inteiro perdem-se quando este é reconstruído.

Mais informações: [Editar um grupo](chapter:solids-and-holes#editing-a-group)

### Posso ligar cópias para que alterar uma altere todas?

Não, e é propositado. No layerling, trabalha diretamente com os sólidos: o que vê é o que tem, e alterar uma peça nunca altera outra sem que dê por isso. O layerling não é um programa CAD paramétrico e não pretende tornar-se um. Ligações entre peças levantariam questões em quase todas as ferramentas (furos em grupos, espelhar, arredondar apenas uma cópia, exportar), tornariam o layerling mais difícil de usar, sobretudo para principiantes, e dariam imenso trabalho a construir e a manter. Para alterar muitas cópias de uma vez, selecione-as todas: uma medida escrita nas definições aplica-se a cada uma delas, e cada uma fica onde está.

Mais informações: [Alterar várias peças de uma só vez](chapter:select-and-arrange#alterar-varias-pecas-de-uma-so-vez)

### Porque é que uma zona protegida não funciona quando redimensiono uma peça pelas pegas?

Uma zona protegida só funciona com os comandos que escalam ou deformam uma peça à volta dela: {{ui:scalePercent.title}} (clique com o botão direito na peça), o alongamento e {{ui:inspector.deformKeepingZones}} para um afunilamento, uma torção ou uma inclinação. Se arrastares uma pega ou escreveres um tamanho, o layerling escala a peça inteira como sempre e a zona não tem efeito. Verifica também se a zona se sobrepõe à peça e se {{ui:inspector.keepShapeZone}} está marcada nas propriedades da zona.

Mais informações: [Escalar por percentagem](chapter:select-and-arrange#escalar-por-percentagem)

### Como recupero uma peça de um estado anterior?

Abre a vista do histórico, move o controlo deslizante para o estado que ainda tinha a peça, clica na peça e escolhe {{ui:historyView.bringBack}}. É colocada no projeto atual uma cópia, tal como era e onde estava, com a hora no nome.

Mais informações: [Olhar para trás: a vista do histórico](chapter:select-and-arrange#looking-back-the-history-view)

### Como preencho um furo de que já não preciso?

Se o furo ainda faz parte de um grupo, separa o grupo com {{ui:editor.tool.ungroup}}, elimina o corpo que faz o furo e volta a agrupar o resto. Se pertence ao próprio corpo, seleciona o corpo, clica em {{ui:editor.tool.deleteFace}}, mantém premida a tecla [[Shift]] e clica dentro do furo para selecionar toda a sua parede, e depois prime [[Delete]]: as faces à volta fecham a abertura. Num furo com cantos, clica em cada parede e, num furo com fundo, também no fundo. Um ficheiro STL, OBJ ou 3MF importado precisa primeiro de {{ui:editor.tool.makeExact}}. Se o layerling avisar que a abertura não fecha, coloca um sólido teu dentro do furo e agrupa os dois.

Mais informações: [Eliminar faces](chapter:edges-and-hollowing#eliminar-faces)

### Como coloco um furo no meio de um triângulo?

{{ui:editor.tool.align}} já centra um {{ui:shape.polygon}} de três lados no seu centro geométrico natural — o ponto que está à mesma distância dos três cantos, onde fica um veio ou um parafuso. Centre o furo com {{ui:editor.tool.align}} da esquerda para a direita e da frente para trás, e ele fica exatamente no meio sem necessidade de deslocação adicional. Os três lados de um {{ui:shape.polygon}} são iguais quando {{ui:prop.length}} é {{ui:prop.width}} vezes 0,866: com 30 mm de largura, o comprimento é 25,98 mm.

Mais informações: [Formas](chapter:shapes#adding-a-shape)

### Porque é que as linhas do meu esboço ficam finas e tracejadas, e porque não sai delas nenhum corpo?

{{ui:sketch.construction}} está ativado no grupo {{ui:sketch.group.draw}}: as linhas novas são então linhas de construção, desenhadas finas e tracejadas, e nunca fazem parte do corpo. Desativa no botão ou com [[6]] (enquanto não estiveres a desenhar uma linha). Uma linha já desenhada volta a ser normal quando clicas nela e escolhes {{ui:sketch.makeSolid}}; para várias linhas, arrasta primeiro uma moldura à volta delas com {{ui:sketch.select}}. Depois fecha o contorno e clica em {{ui:sketch.finishSketch}}.

Mais informações: [Linhas de construção](chapter:sketches#construction-lines)

### Que altura tem um corpo feito a partir de um esboço, e como a altero?

Define {{ui:sketch.extrudeHeight}} diretamente na barra no topo do esboço (10 mm por predefinição) antes de clicares em {{ui:sketch.finishSketch}}. Depois também podes selecionar o corpo e alterar {{ui:prop.height}} nas suas propriedades, como em qualquer outra forma.

Mais informações: [Esboços](chapter:sketches#making-a-body-from-it)

### Como faço um rebordo à volta de um nome, como um desvio no LightBurn?

Seleciona o texto e clica em {{ui:nameTag.makeLayers}} no topo das definições: as letras ficam por cima e por baixo ficam camadas mais largas, cada uma com a sua cor. Define quanto cada camada ultrapassa as letras, retira camadas com **–**, assinala {{ui:nameTag.noHoles}} para uma base sem aberturas e acrescenta {{ui:nameTag.keyring}} se precisares. Noutros sólidos, {{ui:editor.tool.offset}} com {{ui:offset.sideways}} assinalado aumenta apenas o contorno e mantém a altura.

Mais informações: [Layers and name tags](chapter:text#layers-and-name-tags)

### Como deixo o mesmo espaço entre as minhas peças?

Seleciona três ou mais peças, prime [[L]] ({{ui:editor.tool.align}}) e clica no ponto mais largo com um traço de cada lado, junto ao ponto central de uma linha. O espaço entre arestas vizinhas fica igual em todo o lado, mesmo que as peças tenham tamanhos diferentes; a primeira e a última ficam onde estão. Se a caixa plana em que assentam também estiver selecionada e for mais comprida do que todas nessa direção, a distância até às bordas dela também fica igual. Para repetir uma peça com um espaçamento escrito por ti, usa {{ui:editor.tool.array}}.

Mais informações: [Equal gaps](chapter:select-and-arrange#equal-gaps)

### Como faço o fundo de um corpo esvaziado ficar mais grosso do que as suas paredes?

Na janela {{ui:editor.tool.hollow}}, ativa {{ui:shell.floorOwn}} e define {{ui:shell.floorThickness}}, por exemplo 4 mm sob paredes de 2 mm. Se o corpo já tiver a cavidade criada, seleciona-o e abre {{ui:faceTool.title}} no grupo {{ui:editor.section.mirrorPattern}}, clica no lado de dentro do fundo, escolhe {{ui:faceTool.direction.out}}, deixa {{ui:faceTool.inset}} em 0 e define {{ui:faceTool.depth}} como a espessura extra, por exemplo 2 mm para um fundo de 4 mm sob paredes de 2 mm. Depois clica em {{ui:faceTool.apply}}. O tamanho exterior mantém-se como está.

Mais informações: [Pushing a face out or in](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Como faço um organizador com compartimentos para uma gaveta?

Adiciona uma caixa um pouco menor do que o interior da gaveta, clica em {{ui:editor.tool.hollow}} e deixa aberta apenas a face {{ui:shell.side.top}}. Abre {{ui:shell.extras}} e ativa {{ui:shell.dividers}}: com {{ui:shell.dividersGrid}} defines quantas ficam na largura e no comprimento; com {{ui:shell.dividersManual}} colocas cada parede, pelo que os compartimentos podem ter tamanhos diferentes. Depois clica em {{ui:shell.apply}}. Para mudar as divisórias mais tarde, abre {{ui:editor.tool.hollow}} nessa caixa outra vez.

Se começares pela caixa exterior, marca {{ui:shell.insert}}: as divisórias passam a ser um tabuleiro separado que cabe dentro. Uma gaveta com um lado aberto só aceita um tabuleiro solto sem divisórias; para uma gaveta dividida, imprime o encaixe como peça própria e coloca-o dentro.

Mais informações: [Esvaziar corpos](chapter:edges-and-hollowing#esvaziar-corpos)

### Porque ficam as cópias de um padrão circular tão afastadas?

Um padrão circular roda as cópias em torno de um centro, e a distância da peça a esse centro é o raio. Se não definires um ponto de rotação, o centro é o meio da base. Uma peça afastada do meio fica por isso com um círculo grande. Para um anel justo, põe {{ui:array.centerX}} e {{ui:array.centerY}} do padrão num ponto ao lado da peça, a uma distância dela igual ao raio que o anel deve ter, ou clica numa face perto desse ponto com {{ui:editor.tool.rotationPivot}} antes de abrires o padrão.

Mais informações: [Padrões: fileira e círculo](chapter:select-and-arrange#patterns-row-and-circle)

### Como divido uma peça em mais de duas partes?

Seleciona a peça, abre {{ui:split.title}}, mantém-te em {{ui:split.modeSplit}} e define {{ui:split.pieces}} para um número de 2 a 10. Todos os cortes são feitos de uma vez e à mesma distância, e cada um recebe os conectores que definiste. Se a peça for grande demais para a tua impressora, escolhe antes {{ui:split.modeFit}}: corta em X, Y e Z ao mesmo tempo, no menor número de partes que cabem na base.

Com mais de duas partes não podes colocar cada corte à mão. Para cortes nas tuas próprias posições, deixa {{ui:split.pieces}} em 2 e divide; depois seleciona a parte que queres cortar outra vez e divide-a no sítio seguinte.

Mais informações: [Dividir](chapter:solids-and-holes#dividir)

### Como divido só uma parte de um modelo, por exemplo as paredes de uma casa sem o telhado?

{{ui:split.title}} só corta o que está selecionado, e o plano atravessa-o sempre por completo. Se o telhado for um objeto à parte, seleciona só as paredes e divide-as; o telhado fica inteiro. Se ambos estiverem num grupo, clica primeiro em {{ui:editor.tool.ungroup}}.

Se a casa for um único corpo, separa primeiro o telhado: define {{ui:split.orientation}} como **Z**, move o plano para logo abaixo do telhado e divide. Depois seleciona só a parte de baixo e divide-a onde quiseres. Para um segundo corte que cruze o primeiro, seleciona as duas metades.

Para cortar num só sítio, por exemplo um dedo de uma figura, usa a forma {{ui:shape.box}} como ferramenta de corte. Adiciona-a, define-a como {{ui:inspector.hole}} e posiciona-a e roda-a de modo a cobrir tudo para além do corte e nada mais: a sua face é o plano de corte. Seleciona o modelo e a forma {{ui:shape.box}} e clica em {{ui:editor.tool.group}}. Para manter o pedaço cortado como uma peça própria, deixa a forma {{ui:shape.box}} como {{ui:inspector.solid}}, seleciona ambos, clica em {{ui:editor.tool.cutOut}} com o modelo como {{ui:cutOut.host}}, ativa {{ui:cutOut.keepBoth}} e define {{ui:cutOut.clearance}} como 0.

Mais informações: [Dividir](chapter:solids-and-holes#dividir)

### Como escolho qual metade de uma divisão recebe os pinos?

Com {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} e {{ui:split.connectors.snaps}}, os pinos, o rebordo, a lingueta ou as aletas ficam sempre na metade atrás da seta do plano de corte (a metade menos), e os furos, o rebaixo, o rasgo ou a ranhura vão na metade para onde a seta aponta (a metade mais). Clica em {{ui:split.swapSides}} na janela {{ui:split.title}} para virar o plano 180° no lugar — as duas metades trocam os papéis sem mover o corte. Uma cauda de andorinha troca os papéis sozinha num corte em que a metade com o sinal de menos tem espaço para mais sulcos do que a metade com o sinal de mais, como numa peça engrossada só de um lado do corte; assim cada corte mantém as suas línguas.

Mais informações: [Dividir](chapter:solids-and-holes#dividir)

### Como faço um funil ou um cone oco?

Escolhe {{ui:shape.loft}} na biblioteca de formas (em {{ui:library.section.vessels}}). Define os dois contornos como {{ui:loft.round}}, dá à base e ao topo largura e comprimento próprios (os teus dois diâmetros), ajusta a altura e uma {{ui:prop.loftWall}}, por exemplo 3 mm: o corpo passa a ser um tubo aberto nas duas pontas. {{ui:prop.loftTopWall}} dá ao topo uma parede própria, o deslocamento e a inclinação do topo inclinam-no para o lado, como num bico de vazamento, e {{ui:prop.loftSegments}} define o quão redondo fica.

Mais informações: [Transição entre perfis](chapter:threads-and-mechanics#transicao-entre-perfis)

### Como coloco um padrão Voronoi em qualquer corpo?

Seleciona o corpo, clica em {{ui:editor.tool.hollow}}, deixa a direção em {{ui:shell.direction.inward}} e ativa {{ui:shell.openWall}}: as células de Voronoi atravessam toda a parede. {{ui:shell.openWallCell}} e {{ui:shell.openWallWeb}} definem a finura do padrão. Se não for possível cortar as células, por exemplo num corpo pequeno ou plano, torna-as mais pequenas. {{ui:shape.vase}} e um {{ui:shape.egg}} que abre têm a mesma opção nas próprias definições.

Se o padrão deve ficar só na superfície, usa {{ui:inspector.surfaceTexture}} com o padrão {{ui:surfaceTexture.cells}}. Para uma placa plana com células, usa {{ui:shape.patties}} com o padrão {{ui:patties.pattern.cells}}; com {{ui:prop.pattiesMode}} em {{ui:patties.mode.pieces}} e transformadas em {{ui:inspector.hole}}, cortam as células noutro corpo quando agrupas os dois.

Mais informações: [Esvaziar corpos](chapter:edges-and-hollowing#esvaziar-corpos)

### Como coloco um padrão Voronoi num ovo que abre?

Coloca um {{ui:shape.egg}}, escolhe metades com dobradiça, rosca, encaixe, clique ou partidas em {{ui:prop.eggParts}} e ativa {{ui:shell.openWall}} diretamente nas definições do ovo — não precisas de usar {{ui:editor.tool.hollow}} porque as metades já são ocas. O anel de junção, o encaixe, os elos da dobradiça, a patilha, a base plana e o furo para fio mantêm-se maciços, e {{ui:shell.openWallSupportFree}} vem ativo para imprimir sem suportes.

Mais informações: [Ovo](chapter:shapes#ovo)

### Como altero um texto depois de o envolver à volta de um cilindro?

Ao envolver, o texto passa a ser uma malha: as definições de texto desaparecem e já não pode ser editado. Anule o envolvimento com {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), altere o texto plano e envolva-o de novo com o mesmo diâmetro; a vista do histórico permite olhar mais para trás. Por segurança, duplique o texto plano antes de envolver e oculte a cópia: assim pode sempre voltar a ele.

Mais informações: [Envolver à volta de um cilindro](chapter:shapes#envolver-a-volta-de-um-cilindro)

### Já não encontro uma peça. Onde está?

Provavelmente está muito longe da placa. Abre a lista de objetos ({{ui:editor.tool.showOutliner}} ou [[Ctrl]]+[[Shift]]+[[O]]), clica na peça e prime [[F]]: a vista vai até ela, por mais longe que esteja. Para a trazer de volta à placa, escreve 0 em {{ui:prop.positionX}} e {{ui:prop.positionY}}, em {{ui:inspector.position}} nas definições da peça. Se o olho ao lado do nome estiver riscado, a peça está apenas oculta; um clique no olho volta a mostrá-la.

Mais informações: [A lista de objetos](chapter:select-and-arrange#the-object-list)

### Como introduzir uma unidade ou percentagem num campo de medida?

Qualquer campo de comprimento aceita uma unidade após o número (`mm`, `cm`, `m`, `in` ou `"`, `ft` ou `'`, `stud`) e converte-a para a unidade do campo — incluindo frações de polegada (`1 5/8 in`), várias unidades (`1 ft 2 in`) e somas (`1 in + 3 mm`). Na largura, no comprimento, na altura e no diâmetro, uma percentagem aplica-se ao valor atual: `50%` reduz para metade, `110%` acrescenta um décimo e `(40+10)%` também funciona. Uma soma com sinal de percentagem como `10+10%` é ignorada porque poderia significar 10,1 ou 11 — escreva `110%` ou `10*1.1`.

Mais informações: [Formas](chapter:shapes#as-definicoes-da-forma)

### Como coloco um texto ou uma peça em cima de outra peça?

Seleciona-a e prime [[C]], ou clica nela com o botão direito e escolhe {{ui:contextMenu.carry}}. Segue então o ponteiro do rato e assenta na face que estiver por baixo, incluindo o fundo de uma caixa ou uma face inclinada, como o modo Cruise no Tinkercad. Um clique pousa-a e [[Esc]] deixa-a onde estava. {{ui:editor.tool.layFlat}} faz outra coisa: roda uma peça para que a face em que clicas fique sobre o plano de trabalho.

Mais informações: [Assentar sobre uma face](chapter:select-and-arrange#assentar-sobre-uma-face)

### Como embuto um texto rente noutra peça?

Posiciona o texto de modo que entre na peça tão fundo quanto queres embuti-lo, com a face superior rente à superfície. Seleciona o texto e a peça, clica em {{ui:editor.tool.cutOut}}, deixa {{ui:cutOut.clearance}} em 0 e clica em {{ui:cutOut.apply}}: a peça ganha um bolso com a forma das letras, e o texto fica nele rente à superfície, como um corpo próprio a que podes dar outra cor ou que podes imprimir noutro filamento. Um logótipo ou qualquer outro sólido funciona da mesma forma.

Mais informações: [Cortar um corpo noutro](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Há uma lista de todas as formas e respetivas definições?

Sim. O [catálogo de formas (PDF)](https://layerling.com/downloads/layerling-shapes-pt-pt.pdf) lista cada forma da biblioteca com todas as definições: o valor inicial, até onde vai e o que faz. É gerado de novo em cada versão.

Mais informações: [Todas as formas num relance](chapter:shapes#todas-as-formas-num-relance)

### Como rebaixo um logótipo numa peça até uma profundidade definida?

Posiciona o logótipo, por exemplo um esboço ou um SVG importado, à frente da face onde deve entrar, por cima de uma tampa por exemplo; os dois não precisam de se tocar. Seleciona primeiro o logótipo, depois a peça e clica em {{ui:editor.tool.punch}}. Escolhe {{ui:punch.depthLimit}}, define {{ui:punch.depth}}, por exemplo 1 mm, e clica em {{ui:punch.apply}}: a peça ganha uma cavidade de fundo plano com a forma do logótipo. O logótipo mantém-se onde está; apaga-o ou oculta-o se já não precisares dele. Se uma peça de uma segunda cor tiver de ficar na cavidade, define uma {{ui:punch.clearance}} para que encaixe.

Mais informações: [Perfurar um contorno através de um corpo](chapter:solids-and-holes#perfurar-um-contorno-atraves-de-um-corpo)

### Como construo o casco de um navio ou a fuselagem de um avião a partir das suas secções transversais?

Desenha cada secção transversal (caverna) como um esboço próprio ou importa-a como SVG, cada uma com um contorno. Empilha-as deitadas na horizontal, cada uma à altura em que fica ao longo do casco, seleciona todas, até doze, e clica em {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} nas definições conduz as paredes numa só curva através de todas elas. Depois roda o corpo terminado para deitar o casco. Se mais tarde quiseres alterar uma secção transversal, abre o corpo com {{ui:group.edit}}.

Mais informações: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersecao)

### Como transformo uma imagem num puzzle?

Põe a imagem como imagem de referência sobre uma placa plana e clica em {{ui:referenceImage.paint}} no cartão dela. Depois seleciona a placa e clica em {{ui:editor.tool.jigsaw}}. As cores ficam nas peças; para várias cores, exporta como 3MF.

Mais informações: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Posso imprimir a biblioteca de formas?

Sim. A secção [Todas as formas num relance](chapter:shapes#todas-as-formas-num-relance) apresenta todas as formas da biblioteca nas suas secções, com imagem e nome. O botão por cima imprime a folha sozinha ou guarda-a como PDF, com uma linha por baixo de cada forma para as suas próprias notas.

Mais informações: [Todas as formas num relance](chapter:shapes#todas-as-formas-num-relance)

### Como alinhar duas peças roscadas quando estão apertadas?

Coloque ambas as peças no plano de trabalho exatamente como devem ficar quando apertadas, com as marcas alinhadas e as faces a tocar-se. Selecione ambas as peças e execute {{ui:inspector.matchThreads}} a partir do painel de propriedades, do menu de contexto ou da pesquisa de comandos: o layerling ajusta {{ui:prop.threadStartAngle}} numa das roscas para que os flancos de carga se toquem com a folga eliminada. Após uma breve impressão de teste, afine {{ui:prop.threadStartAngle}} pelos graus restantes se as faces impressas ou o pé de elefante deslocarem ligeiramente o batente.

Mais informações: [Roscas para impressão 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

## Impressão e exportação

### STL, 3MF, OBJ ou STEP: qual escolho?

Para a impressora, 3MF ou STL. O 3MF mantém cada sólido como uma peça com nome e cor; o STL é uma única malha de uma só cor. O OBJ também leva cores. O STEP destina-se a outros programas CAD: contém a geometria exata, com arredondamentos e chanfros.

Mais informações: [Exportar](chapter:files-and-saving#exporting)

### Porque é que o meu STL fica dez vezes maior ou menor?

Um ficheiro STL não tem unidade, apenas números. O layerling escreve-os em milímetros. Um programa que os leia como centímetros mostra o modelo dez vezes maior. Escolhe milímetros ao importar nesse programa, ou exporta 3MF, que indica a unidade. Se o 3MF também ficar grande, verifica a unidade no layerling: com {{ui:scale.centimeters}} em {{ui:workspace.title}}, 10 significa 100 mm. Se um programa lê os números como polegadas, o modelo aparece 25,4 vezes maior: uma peça com 3,5 polegadas (88,9 mm) de altura chega com cerca de 90 polegadas. Escolhe também milímetros aí.

Mais informações: [Exportar](chapter:files-and-saving#exporting)

### O meu 3MF abre numa só placa no slicer. Como obtenho uma placa por peça?

O 3MF do layerling não traz placas próprias: o Bambu Studio e o OrcaSlicer só leem as placas de um 3MF juntamente com as definições do projeto, e estas substituiriam os teus próprios perfis de impressora, filamento e processo, por isso a exportação deixa-as de fora. Depois de abrires o ficheiro, prime **Arrange** (A) no fatiador: as peças que ocupam quase toda a base ficam uma por base. Ou escolhe {{ui:export.platesEach}} em {{ui:export.plates}} na exportação: recebes um ZIP com um 3MF por base, ou com {{ui:export.saveToShared}} os ficheiros separados na pasta do servidor.

Mais informações: [Exportar](chapter:files-and-saving#exporting)

### Posso criar algo maior do que a base da minha impressora?

Sim: em {{ui:workspace.title}}, em {{ui:workspace.workplane}}, a lista {{ui:workspace.size}} vai até 2000 × 2000 mm, e em {{ui:workspace.width}} e {{ui:workspace.length}} podes escrever até 5000 mm. Para imprimir, faz primeiro uma cópia com {{ui:dashboard.openCopy}} no menu do projeto na página inicial, porque os passos seguintes afastam as peças umas das outras. Na cópia, escolhe a tua impressora no mesmo sítio, em {{ui:workspace.printer}}: cada base de impressão fica então com o tamanho da base dela. Seleciona uma peça demasiado grande e corta-a com {{ui:split.modeFit}} em {{ui:editor.tool.split}}. Depois, sem nada selecionado, clica em {{ui:editor.tool.buildPlates}} e, na barra, em {{ui:plates.arrange}}; o que não cabe numa base fica onde está, e [[D]] pousa as peças selecionadas que ficaram no ar.

Mais informações: [Bases de impressão](chapter:view-and-workplane#bases-de-impressao)

### Como passam as minhas cores para o fatiador?

Exporta em 3MF. Cada sólido mantém a sua cor, e um sólido pintado com várias cores leva a pintura nas faces. Ao abrir, o Bambu Studio e o OrcaSlicer perguntam como as cores correspondem aos teus filamentos. Cada sólido chega com o filamento da sua cor, que podes alterar no fatiador; um sólido de várias cores tem também as faces pintadas com os seus filamentos, pelo que o OrcaSlicer e os fatiadores baseados nele também assumem essas cores. A janela de exportação mostra as cores em {{ui:export.colors.title}}, numeradas pela ordem em que o fatiador as transforma nos filamentos 1, 2, 3 …: se as cores saírem trocadas na impressão, vê que filamento recebeu cada número. Duas cores quase iguais continuam a dar dois filamentos; {{ui:export.colors.merge}} junta-as numa só.
Outras duas cores quaisquer juntam-se em {{ui:export.colors.combine}}: escolhe a cor que sai e a cor em que se torna. Assim desaparece também uma cor que pintaste por cima quase em todo o lado e cujos últimos restos ainda davam um filamento próprio.
Vais importar o 3MF para um projeto do Bambu Studio que já está aberto? Então o Bambu Studio mantém os filamentos do projeto e pinta as faces pintadas com os números do ficheiro: um rosa que é o filamento 2 no ficheiro chega ao filamento 2 do projeto. Por isso, na janela de exportação, escolhe para cada cor o número do filamento em que ela está na tua impressora. O projeto guarda estes números; um número que nenhuma cor usa passa a ser um filamento não usado no ficheiro, e {{ui:export.colors.renumber}} volta a pôr as cores pela ordem.

Se o teu fatiador, por exemplo o Creality Print, não aproveitar as cores de corpos separados, seleciona todas as peças, clica em {{ui:editor.tool.group}}, ativa {{ui:inspector.multicolor}} ([[Shift+M]]) e exporta novamente em 3MF. Se houver camadas planas de cor umas sobre as outras, é melhor mantê-las como corpos separados ou um conjunto: num grupo, a cor pode passar no fatiador para as camadas de baixo. STL nunca transporta cores; o PrusaSlicer 2.9 lê cores pintadas em 3MF (até 15), enquanto o Cura ignora as cores 3MF e precisa de mudança de cor por altura de camada ou ficheiros separados por cor.

Mais informações: [Pintar com várias cores](chapter:shapes#painting-in-several-colours)

### Como imprimo dois materiais, como TPU e PETG, para que fiquem bem presos?

Ativa o **beam interlocking** (encaixe por vigas) no fatiador: onde os dois filamentos se tocam, imprime vigas de um dentro do outro e muda a direção delas a cada poucas camadas. O OrcaSlicer, o Bambu Studio e o PrusaSlicer 2.9 têm esta função; por predefinição está desativada. Do layerling precisas de dois corpos que se toquem sem folga: corta a peça com {{ui:editor.tool.split}}, com {{ui:split.connectors}} em {{ui:split.connectors.none}}, dá a cada metade uma cor própria e exporta em 3MF. No fatiador, mantém ambos como partes de um só objeto. Para que o próprio modelo também os segure, escolhe antes {{ui:split.connectors.dovetail}}, põe {{ui:split.connectorClearance}} a 0 e desativa {{ui:split.dovetailChamfers}}. Imprime primeiro uma pequena peça de teste, pois nem todos os pares de materiais prendem igualmente bem.

Mais informações: [Dividir](chapter:solids-and-holes#dividir)

### As minhas peças não encaixam umas nas outras. De quanta folga precisam?

Normalmente 0,2 a 0,4 mm, conforme a impressora. O teste de encaixe mede-a: imprime a pequena placa com sete furos, encontra o furo mais apertado em que o pino ainda roda e introduz esse valor como folga da tua impressora. As novas tampas, os encaixes em cauda de andorinha e as roscas passam então a partir dele. Se as peças já estão uma dentro da outra no teu projeto, escolhe o par na lista de {{ui:editor.tool.clearance}} e clica em {{ui:fitPiece.make}}: só sai o sítio que tem de encaixar, como duas peças pequenas para imprimires primeiro.

Mais informações: [A folga da tua impressora: o teste de encaixe](chapter:printing#your-printer-s-play-the-fit-test)

### Os meus blocos de construção ficam demasiado apertados ou demasiado soltos. Como encontro o encaixe certo?

Seleciona um bloco e clica em {{ui:workspace.fitTestMake}} nas definições dele. São colocados doze blocos pequenos na base, cada um com um encaixe diferente e o respetivo número na frente. Imprime-os e experimenta-os em blocos que já tenhas. Introduz o número do que segura melhor em {{ui:brick.play}} de um bloco e clica em {{ui:brick.playForAll}}: todos os blocos do projeto recebem este encaixe, e os novos começam com ele. Os blocos bloqueados e os que estão em grupos mantêm o seu. Se outro número segurar melhor por baixo, ativa {{ui:brick.playUnderOwn}} e introduz esse número em {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Se os blocos se soltarem onde apenas a borda assenta nos pinos, aumenta {{ui:brick.wall}}.

Mais informações: [Blocos de construção](chapter:shapes#blocos-de-construcao)

### O meu parafuso encaixa na porca impressa, mas não no furo roscado. Porquê?

Um {{ui:thread.bore}} é cortado da mesma forma que uma {{ui:thread.nut}}, mas tem definições próprias e não assume as da porca. O mais fácil: duplica a porca que encaixa, muda {{ui:inspector.threadRole}} para {{ui:thread.bore}}, o que mantém {{ui:prop.clearance}} e a folga axial, e define o comprimento. Depois usa {{ui:editor.tool.ungroup}} na peça, troca a rosca antiga por esta e volta a {{ui:editor.tool.group}}. Uma rosca através de uma peça espessa é mais comprida do que numa porca e roda mais presa; se ainda encravar, junta 0,1 mm a {{ui:prop.clearance}}.

Mais informações: [Roscas para impressão 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### Posso verificar peças móveis antes de as imprimir?

O layerling não simula movimentos, articulações nem escoamento, mas podes verificar as peças uma posição de cada vez. {{ui:editor.tool.clearance}} mostra, para cada par, se as peças se sobrepõem, se tocam ou estão demasiado justas. Numa peça que roda, coloca o ponto de rotação no eixo com {{ui:editor.tool.rotationPivot}}, escreve um ângulo em {{ui:inspector.rotation}} e verifica de novo. Assim só encontras colisões nas posições que experimentares.

Mais informações: [Verificar folgas](chapter:measuring-and-notes#verificar-folgas), [Rodar e definir o ponto de rotação](chapter:select-and-arrange#rodar-e-definir-o-ponto-de-rotacao)

### Como verifico antes de imprimir se uma tampa encaixa na sua caixa?

Seleciona a tampa ou a sua caixa e clica em {{ui:editor.tool.clearance}}. Uma tampa criada com {{ui:editor.tool.lid}} ganha uma linha própria, mesmo que esteja ao lado da caixa: a verificação coloca-a mentalmente fechada na caixa e mostra a folga mais estreita de lado. Se a tampa não entra, o que estorva aparece a vermelho. Se a folga for demasiado apertada, volta a criar a tampa com um valor maior em {{ui:lid.gap}}. Tampas de rosca, de baioneta, deslizantes, com dobradiça, com fechos, com tira ou divididas aparecem na lista como {{ui:clearance.kind.unchecked}}; para essas, imprime um pequeno par de teste.

Mais informações: [Verificar folgas](chapter:measuring-and-notes#verificar-folgas)


### Como altero uma tampa depois de já ter alterado a caixa?

Seleciona a caixa ou o grupo em que ela está e abre novamente {{ui:editor.tool.lid}}: o painel começa com as definições da tampa. Altera o que quiseres, por exemplo {{ui:lid.slideSide}}, e carrega em {{ui:lid.apply}}: a tampa é alterada no seu lugar, os furos e outras peças mantêm-se e não é criada uma segunda tampa. Apenas se desagrupares o próprio grupo da caixa é que a tampa é criada como nova.

Mais informações: [Uma tampa para um corpo aberto](chapter:edges-and-hollowing#uma-tampa-para-um-corpo-aberto)

### Dobradiças e fechos de tampa: qual devo escolher?

Nas dobradiças em {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} abre mais e suporta clipes sem pino {{ui:lid.hingeSnap}} e tampas divididas, {{ui:lid.hingeStyle.flush}} esconde os elos na parede (abre cerca de 140°) e {{ui:lid.hingeStyle.pivot}} faz rodar uma tampa embutida em pinos laterais (cerca de 95°). Numa caixa pequena, {{ui:lid.hingeDots}} dispensa um pino que possa partir: dois ressaltos encaixam na tampa. Nos fechos em {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} aperta com mais força (ideal com {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} imprime diretamente na tampa sem peças soltas e os clipes também se imprimem no lugar com {{ui:lid.latchInPlace}}. Se imprimires em PLA e abrires a caixa com frequência, escolhe {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} ou {{ui:lid.latchStyle.hook}}, que prendem sem fletir plástico.

Mais informações: [Uma tampa para um corpo aberto](chapter:edges-and-hollowing#uma-tampa-para-um-corpo-aberto)

### Porque é que o layerling diz que uma peça não cabe na impressora?

A peça ultrapassa a borda da base de impressão ou é mais alta do que a impressora escolhida consegue construir. É apenas um aviso e pode ser fechado. Escolhe a tua impressora nas definições, ou corta uma peça demasiado grande com {{ui:editor.tool.split}}. Se não quiseres o aviso, clica em {{ui:status.bedOverhangOff}} nele.

Mais informações: [Quando algo não cabe](chapter:printing#when-something-does-not-fit)

### Como ajusto e divido uma placa base Gridfinity para a minha gaveta e impressora?

Escolhe a tua impressora em {{ui:workspace.title}}, ativa {{ui:prop.gridfinityLargePlate}} (até 16 × 16 unidades) e introduz as medidas interiores da gaveta em {{ui:prop.gridfinityDrawerWidth}} e {{ui:prop.gridfinityDrawerDepth}}: o layerling preenche a gaveta com unidades inteiras de 42 mm e rebordo maciço menos 0,5 mm de folga. Depois clica em {{ui:inspector.gridfinitySplit}} para cortar a placa pelas linhas das células no menor número de peças que cabem na mesa, unidas por chaves {{ui:prop.gridfinitySwallowtail}}, clipes {{ui:prop.gridfinityClipNotches}} ou encaixes {{ui:prop.gridfinityPuzzle}} sem peças soltas. Marca {{ui:inspector.gridfinitySplitOwnPlates}} para colocar cada peça na sua própria base, bem como {{ui:inspector.gridfinitySplitStaggered}} ou {{ui:inspector.gridfinitySplitStrips}} quando disponíveis.

Mais informações: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Por que os furos na lateral de uma impressão cedem em cima?

Um furo deitado precisa de uma ponte em cima, e é ali que o filamento cede. Um furo com ponta em cima evita isso, porque cada camada se apoia na de baixo. Para um único furo, adicione a forma {{ui:shape.teardrop}}, transforme-a em furo e agrupe com a peça. Para muitos furos, abra {{ui:holePattern.title}} e escolha {{ui:holePattern.form.teardrop}} em {{ui:holePattern.form}}.

Saiba mais: [Teardrop hole](chapter:threads-and-mechanics#teardrop-hole)

### Como torno um pino fino ou um furo de parafuso mais resistente?

Um pino fino parte-se muitas vezes no ponto onde se une à peça, porque as paredes do slicer terminam aí e apenas o enchimento continua. Ranhuras muito estreitas no interior da peça ajudam: o slicer coloca paredes extra à sua volta e por fora não se vê nada. Para um pino, adiciona duas formas {{ui:shape.box}} com 0,3 mm de espessura, cruza-as no centro do pino e deixa-as entrar cerca de 10 mm para cima no pino e o mesmo para baixo na peça. Muda ambas para forma de corte e agrupa-as com o pino e a peça. Para um furo de parafuso, coloca um {{ui:shape.tube}} com parede de 0,3 mm à sua volta, muda-o para forma de corte e agrupa-o também. Deixa cerca de 0,8 mm de material entre uma ranhura e o exterior ou o furo do parafuso, o que corresponde a duas linhas de um bico de 0,4 mm. As ranhuras têm de permanecer fechadas no interior: termina-as pelo menos 1 mm antes de cada face, pois um tubo que atravesse de lado a lado recorta uma bucha solta da peça. A largura necessária para uma ranhura depende do slicer e do bico, por isso vê primeiro a pré-visualização de camadas. Se não aparecerem paredes extra aí, alarga um pouco as ranhuras.

Mais informações: [Agrupamento](chapter:solids-and-holes#grouping)

### Porque é que a ferramenta de moldes avisa sobre reentrâncias (undercuts) e o que posso fazer?

Uma reentrância é um local onde o modelo é mais largo acima da linha de partição do que abaixo, impedindo que uma peça rígida saia de um molde rígido. {{ui:editor.tool.mold}} pinta as reentrâncias a vermelho no modelo e {{ui:mold.direction.auto}} escolhe a direção de abertura com menos reentrâncias (também pode inclinar livremente com {{ui:mold.direction.free}}). Se um {{ui:mold.kind.twoPart}} continuar preso, mova {{ui:mold.parting}} para a linha mais larga, rode o modelo, mude para {{ui:mold.pieces.four}} para cavidades em todos os lados ou escolha um molde flexível de silicone ({{ui:mold.kind.box}} ou {{ui:mold.kind.skin}}).

Mais informações: [Moldes e matrizes](chapter:edges-and-hollowing#moldes-e-matrizes)

## Sobre o layerling

### Como é construído o layerling e quanto custa?

O layerling é desenvolvido a tempo inteiro, todos os dias, em conjunto com agentes de IA. Um agente constrói uma alteração, outros agentes analisam-na de forma independente, tentam encontrar erros e testam-na, e depois ela volta ao primeiro para ser corrigida. Isto repete-se ao longo de muitas rondas, e cada ronda demora muito, porque cada passo é verificado a sério antes de algo ser publicado. Os módulos que outros contribuíram para o layerling passam exatamente pelas mesmas verificações, tal como os relatos e os pull requests dos utilizadores: a IA trabalha em tudo isto.

O layerling é gratuito, não precisa de conta e vai continuar gratuito. Fazê-lo é que não é gratuito: os agentes de IA por trás dele custam muito dinheiro todos os meses, e o layerling é um trabalho a tempo inteiro que também tem de dar para viver. Um [pequeno donativo](support:) ajuda a pagar tudo isto: o trabalho da IA, o servidor e o tempo do programador.

Mais informações: [Executar por conta própria](chapter:offline-and-install#running-it-yourself)

### O layerling é gratuito? Posso vender o que desenho com ele?

O layerling é software livre sob a licença AGPL-3.0, sem conta. A licença diz respeito ao programa: quem alterar o layerling e o disponibilizar a outros através de uma rede tem de disponibilizar também o código-fonte. Não impõe condições aos modelos que crias. Os tipos de letra e os modelos que importas mantêm as suas próprias licenças.

Se quiseres apoiar o projeto, um [pequeno donativo](support:) ajuda nos custos de servidor e de desenvolvimento. É voluntário, e nada no layerling depende dele.

Mais informações: [Executar por conta própria](chapter:offline-and-install#running-it-yourself)

### Posso usar o layerling com uma turma escolar?

Sim. Em layerling.com ou instalado como aplicação offline, uma turma começa sem contas nem início de sessão; {{ui:workspace.simpleMode}} (`?mode=simple`) simplifica a barra de ferramentas para alunos mais jovens, {{ui:workspace.classicLook}} corresponde à grelha e à iluminação do Tinkercad, e os ficheiros `.lyl` iniciais podem conter [notas](chapter:measuring-and-notes#notes) passo a passo e [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Se alojares o layerling por conta própria numa rede escolar ou num servidor na nuvem, `LAYERLING_SHARED_PROJECTS_DIR` com `LAYERLING_NEW_DESIGNS_ON_SERVER=always` mantém todos os projetos no servidor, os alunos podem abrir modelos através de {{ui:dashboard.openCopy}} e `LAYERLING_USER_HEADER` atrás de Basic Auth ou SSO escolar isola cada aluno em `.users/<user>/` no servidor.
Com `LAYERLING_TEACHERS`, os professores indicados aí também veem uma pasta {{ui:shared.studentsFolder}} e abrem o projeto de cada aluno como cópia, sem alterar o ficheiro do aluno.

Mais informações: [Usar o layerling em escolas e turmas](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Como comunico um erro ou faço um pedido?

{{ui:editor.bugReport}}, no rodapé, guarda um ZIP com o projeto e um texto curto sobre a versão, o endereço web e o navegador; não contém nada de pessoal, exceto o endereço web se usares a tua própria cópia. Anexa-o no fórum ou nas discussões no GitHub. As perguntas e os pedidos são bem-vindos em ambos os locais.

Mais informações: [Comunicar um erro](chapter:files-and-saving#reporting-a-bug) e [Ajuda e feedback](chapter:offline-and-install#help-and-feedback)

### Onde posso transferir o logótipo do layerling?

O símbolo, o logótipo com o nome para fundos claros e escuros e o ícone da aplicação estão disponíveis em SVG, PNG transparente e num único arquivo ZIP na [página de logótipos](/logos.html?lang=pt-pt). Pode usá-los à vontade em vídeos, tutoriais, artigos ou mensagens de fóruns sobre o layerling. Na mesma página há também faixas de perfil, por exemplo para o MakerWorld, e selos “Made in layerling.com” para o canto das fotografias dos modelos.

Mais informações: [Ajuda e feedback](chapter:offline-and-install#help-and-feedback)
