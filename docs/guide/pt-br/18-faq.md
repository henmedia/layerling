---
title: Perguntas frequentes
summary: Respostas curtas para o que mais se pergunta, sobre salvamento, modelos grandes, arredondamentos, IA e impressão, cada uma com o caminho até a explicação completa.
contents: questions
---

Cada resposta é curta e termina indicando o lugar deste guia que explica tudo por completo. A caixa de busca no topo encontra uma pergunta por qualquer palavra dela.

## Salvamento e backups

### Onde ficam guardados os meus projetos? Existe uma nuvem?

No navegador do seu próprio computador. Não há conta nem nuvem, e nada é enviado; cada alteração é salva sozinha. Quem roda o layerling no próprio servidor também pode guardar lá os projetos em uma pasta compartilhada.

Saiba mais: [Onde ficam os seus projetos](chapter:files-and-saving#where-your-designs-live)

### Meus projetos sumiram. O que aconteceu?

Os projetos ficam em um único navegador de um único computador. Eles somem quando os dados que o navegador guardava da página são apagados, e não aparecem em outro navegador nem em outro computador. O Chrome faz isso sempre que todas as janelas fecham, inclusive no app instalado, se estiver configurado para apagar os dados dos sites ao fechar; desative isso em `chrome://settings/content/siteData`. Aí o tema e as demais configurações também voltam ao padrão. O Safari no Mac, no iPhone e no iPad apaga os dados de uma página depois de sete dias sem visita, a menos que o layerling esteja instalado como app. Se você tiver um backup, {{ui:dashboard.restoreBackup}} na página inicial traz os projetos de volta, com as pastas e as imagens. Se o cartão de um projeto continua lá, mas o conteúdo sumiu, o layerling não o abre vazio, para que nada seja salvo por cima; recupere-o com {{ui:dashboard.restoreBackup}} ou {{ui:backups.title}}. Se projetos perderam o conteúdo, {{ui:dashboard.backupAll}} os lista antes do backup, e a pasta de backup fica como está, para que um backup mais antigo que ainda os tem não seja sobrescrito.

Saiba mais: [Seus projetos, seu backup](chapter:files-and-saving#your-designs-your-backup)

### Como faço backup de tudo, inclusive automaticamente em uma pasta?

{{ui:dashboard.backupAll}} na página inicial junta todos os projetos em um único arquivo ZIP. Além disso, o layerling guarda sozinho versões anteriores de cada projeto e, no Chrome e no Edge, pode gravar cada uma delas como arquivo .lyl em uma pasta que você escolher. As versões guardadas no navegador se perdem quando os dados do navegador se perdem, então elas não substituem o ZIP nem a pasta.

Saiba mais: [Versões anteriores](chapter:files-and-saving#earlier-versions)

### Por que o navegador diz que minha pasta de backup contém arquivos do sistema?

A mensagem vem do navegador, não do layerling, e não significa que há algo errado com seus arquivos. O Chrome e o Edge não abrem as próprias pastas Downloads, Documentos e Área de Trabalho para nenhuma página da web, seja o que for que esteja nelas. Crie uma pasta dentro, por exemplo "layerling backups" em Downloads, e escolha essa pasta em {{ui:backups.folder}}. Uma pasta em outro disco ou sincronizada com a nuvem é ainda mais segura, pois sobrevive a uma falha no disco.

Saiba mais: [Versões anteriores](chapter:files-and-saving#earlier-versions)

### Como faço backup em uma pasta no iPhone ou iPad?

No iPhone e no iPad, {{ui:dashboard.backupAll}} entrega o arquivo ZIP ao menu de compartilhamento. Escolha "Salvar em Arquivos" e uma pasta, por exemplo no iPad ou no iCloud Drive. Se o empacotamento demorar mais, um toque em {{ui:status.backupShareNow}} na mensagem abre o menu, porque o Safari exige um toque recente. Se você fechar o menu sem salvar, a mensagem oferece {{ui:status.saveAsDownload}}. Como download, o Safari pergunta se deseja baixar o arquivo "em layerling.com"; significa: de layerling.com.

Saiba mais: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Arquivos do Dropbox faltam no layerling em um iPad. O que fazer?

O layerling só vê o que o app Arquivos mostra, porque a janela de arquivos no iPad é a do sistema. Se lá faltarem pastas ou arquivos embora o app Dropbox os mostre, abra o Dropbox no iPad, vá em Account → Settings → Files e escolha “Convert all to classic integration”. Depois abra o Arquivos e olhe o Dropbox de novo.

Saiba mais: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Quais ZIPs de backup preciso guardar?

Cada ZIP de {{ui:dashboard.backupAll}} contém todos os projetos deste navegador naquele momento, com suas pastas e suas formas próprias, então o mais recente sozinho traz tudo de volta. ZIPs mais antigos só são necessários para um projeto que você apagou depois ou para um estado anterior de um projeto. Guardar os últimos e um por mês é mais do que suficiente.

Saiba mais: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Como levo um projeto para outro computador ou navegador?

Salve-o como arquivo .lyl pela janela de exportação e abra esse arquivo no outro computador pela página inicial. Para todos os projetos de uma vez, use {{ui:dashboard.backupAll}} aqui e {{ui:dashboard.restoreBackup}} lá; os projetos que já existem não são adicionados duas vezes. Se o backup tem uma versão mais nova de um projeto que já existe, você é perguntado: {{ui:backupDiffers.replace}} ou {{ui:backupDiffers.copy}}. Assim dois computadores ficam iguais: {{ui:dashboard.backupAll}} em um, {{ui:dashboard.restoreBackup}} no outro.

Saiba mais: [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on)

### O que acontece quando limpo os dados do navegador?

Os projetos guardados naquele navegador são excluídos, assim como as versões anteriores que o layerling guardava lá. Um ZIP feito com {{ui:dashboard.backupAll}}, os seus arquivos .lyl e uma pasta de backup no seu disco não são afetados. Primeiro faça o backup, depois limpe.

Saiba mais: [Seus projetos, seu backup](chapter:files-and-saving#your-designs-your-backup)

### Minhas configurações não ficam para novos projetos. O que faço?

As mudanças na janela de configurações valem para o projeto aberto. Para que cada novo projeto, e cada arquivo STL ou 3MF que você abrir, comece com elas, pressione {{ui:workspace.makeDefault}} na parte de baixo da janela de configurações; o botão passa a mostrar {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} nas propriedades de uma forma guarda só o tamanho, as configurações e a cor desse tipo de forma. Um arquivo .lyl traz suas próprias configurações; {{ui:workspace.useMyDefault}} dá as suas a esse projeto. No layerling.com o padrão fica no armazenamento do navegador, então limpar os dados do navegador, também ao fechá-lo, o apaga.

Saiba mais: [A janela de configurações](chapter:view-and-workplane#a-janela-de-configuracoes)

### Como reaproveito peças em outros projetos?

Uma peça que vai entrar em muitos projetos fica em {{ui:myShapes.title}}: selecione-a, abra a biblioteca de formas e clique em {{ui:myShapes.saveSelection}}. Depois é só inseri-la em qualquer projeto com um clique ou arrastando. Se as peças selecionadas devem virar um projeto próprio, para começar algo novo a partir delas, use {{ui:newFromSelection.command}} (ou [[Shift]]/[[Ctrl]]+clique no botão de mais); você pode deixar o projeto aberto inalterado, remover as peças copiadas dele ou abrir o novo projeto imediatamente.

Saiba mais: [Formas personalizadas](chapter:shapes#formas-personalizadas), [Novo projeto da seleção](chapter:shapes#novo-projeto-da-selecao)

### Como volto a um estado anterior?

Desfazer volta passo a passo. A vista do histórico mostra cada passo com um controle deslizante sem alterar o projeto, e pode criar um projeto novo a partir de qualquer um deles. Para um estado de mais cedo no mesmo dia ou da semana passada, a lista de versões anteriores abre uma versão antiga como projeto novo e deixa o atual como está.

Saiba mais: [Olhando para trás: a vista do histórico](chapter:select-and-arrange#looking-back-the-history-view) e [Versões anteriores](chapter:files-and-saving#earlier-versions)

### O STL e o 3MF podem ir direto para a pasta do meu projeto? E como volto a ter um download?

No Chrome e no Edge, a primeira exportação de um projeto pergunta onde salvar, e as exportações seguintes gravam no mesmo arquivo sem perguntar. O próprio projeto (LYL) funciona do mesmo jeito, e [[Ctrl]]+[[S]] salva de novo no arquivo dele. O Firefox e o Safari sempre fazem download; nas configurações do navegador, você pode fazer com que ele pergunte onde salvar cada arquivo. Se você quiser um download toda vez, ative nas configurações {{ui:workspace.stlAsDownload}} para STL e 3MF, e {{ui:workspace.lylAsDownload}} para o projeto.

Saiba mais: [Exportando](chapter:files-and-saving#exporting) e [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on)

### A janela de salvamento fechou e não há arquivo nenhum. Por quê?

O navegador informa uma janela que não conseguiu usar do mesmo jeito que uma que você cancelou, e um arquivo que um antivírus bloqueia também não pode ser gravado. A mensagem no topo então oferece {{ui:status.saveAsDownload}}, que coloca o arquivo nos seus downloads. Para pular a janela de vez, ative {{ui:workspace.lylAsDownload}} e {{ui:workspace.stlAsDownload}} nas configurações.

Saiba mais: [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on)

## Instalação e atualizações

### Existe um app para baixar?

O layerling se instala pelo navegador: ele passa a ter ícone e janela próprios e abre sem rede. Não há instalador para baixar, e também não haverá um para Windows, macOS, iOS, iPadOS, Linux ou qualquer outro sistema: a versão do navegador já roda em quase todas as plataformas, uma versão para cada sistema teria de ser compilada de novo a cada atualização, isso custa dinheiro, e apps para dispositivos Apple só podem ser compilados em equipamentos Apple. Essas versões não trariam vantagem alguma em desempenho, segurança ou qualquer outra coisa; antes o contrário: trariam lastro extra, porque cada uma precisaria incluir o seu próprio servidor web. O original fica somente em layerling.com. **Não baixe nem execute um instalador "layerling" para qualquer sistema vindo de outro site:** ele não vem do layerling e pode conter malware. Para ficar do lado seguro, obtenha o layerling sempre e somente em layerling.com. Para rodar a sua própria cópia, há um início rápido para Windows, um para Mac e uma imagem Docker.

Saiba mais: [Instalando como app](chapter:offline-and-install#instalando-como-app) e [Rodando por conta própria](chapter:offline-and-install#rodando-por-conta-propria)

### O layerling funciona sem internet?

Sim, depois da primeira visita ele abre sem rede, de preferência instalado como app — assim que a cópia offline é guardada em segundo plano, o núcleo CAD também fica no seu computador. Só os conjuntos de caracteres japoneses e chineses e as imagens do guia são baixados quando necessários. Dos idiomas da interface, a cópia offline contém o inglês e os que você usa aqui; escolha outro uma vez enquanto estiver conectado, e ele também funciona offline.

Saiba mais: [Instalando como app](chapter:offline-and-install#instalando-como-app)

### Como recebo uma atualização?

Ela chega sozinha. Uma página aberta percebe uma versão nova e mostra um cartão com as novidades; {{ui:newVersion.reload}} primeiro salva o projeto aberto e depois carrega a versão nova. A página inicial também mostra quando há uma versão mais nova.

Saiba mais: [Atualizações](chapter:offline-and-install#atualizacoes)

### Como executo o layerling no meu próprio computador ou servidor?

Há um início rápido de uma linha para Windows e Mac, uma imagem Docker pronta (`henmedia/layerling` no Docker Hub e `ghcr.io/henmedia/layerling` para amd64 e arm64) e uma exportação estática para qualquer servidor web. Sirva a exportação estática na raiz de um endereço (não em uma subpasta nem aberta direto do disco); com uma pasta `store` gravável e PHP ela também oferece armazenamento compartilhado. No Docker ou Node, `LAYERLING_SHARED_PROJECTS_DIR` ativa o armazenamento compartilhado no servidor, e uma cópia local também fornece a ponte MCP para ferramentas de IA.

Saiba mais: [Rodando por conta própria](chapter:offline-and-install#rodando-por-conta-propria)

### Minha própria cópia para com "JavaScript heap out of memory". E agora?

O pequeno servidor no seu computador ficou sem memória enquanto preparava o layerling. Isso acontecia em computadores com cerca de 8 GB de memória; as versões mais novas precisam de bem menos. Feche a janela "layerling server" e inicie o layerling pelo atalho "Start layerling": ele baixa a atualização primeiro. Se você baixou o layerling como arquivo ZIP, baixe o atual. Até a sua cópia voltar a funcionar, você pode usar layerling.com, que não precisa de servidor no seu computador. Os projetos da sua própria cópia não aparecem lá, porque o navegador os guarda separadamente para cada endereço; eles não foram perdidos.

Saiba mais: [Rodando por conta própria](chapter:offline-and-install#rodando-por-conta-propria)

### Quais navegadores e tablets funcionam?

Chrome, Edge, Firefox e Safari, em um computador, um tablet ou um celular; a vista 3D precisa de WebGL. Algumas coisas só o Chrome e o Edge conseguem fazer: gravar nos seus próprios arquivos e pastas, usar a pasta de backup e abrir arquivos .lyl com um clique duplo. Em um tablet, um dedo faz o que o botão esquerdo do mouse faz. O Brave também consegue gravar nos seus arquivos e na pasta de backup, se você abrir `brave://flags`, colocar **File System Access API** em Enabled e reiniciar o Brave; lá isso vem desligado. Em um tablet, um toque longo abre o menu de clique direito com {{ui:contextMenu.selectMultiple}}, dois dedos fazem zoom e movem a vista, e {{ui:camera.touchRotate}} junto ao botão de alças táteis na barra de visualização evitam movimentos acidentais; um Apple Pencil ou S Pen trabalha com mais precisão que o dedo. No iPad ou iPhone, instale o layerling via Compartilhar → “Adicionar à Tela de Início” para que a regra dos sete dias do Safari não apague seus projetos.

Saiba mais: [Dedos e caneta](chapter:tablet-and-touch#fingers-and-a-stylus)

### Por que minha barra de visualização está em duas colunas?

Porque a vista 3D não é alta o bastante para uma coluna só; em duas, nenhum botão fica abaixo da borda inferior. Controles maiores ({{ui:workspace.toolbarSize}}) precisam de mais altura: em uma coluna, a barra pede uma janela do navegador com cerca de 1030 px de altura com controles médios e cerca de 1430 px com grandes. Com {{ui:workspace.measureBar}} ligado, a barra tem três botões a menos e fica em uma coluna já a partir de cerca de 920 px (médios) ou 1270 px (grandes).

Saiba mais: [The view bar](chapter:view-and-workplane#the-view-bar)

### Meu mouse 3D não é reconhecido ou gira ao contrário. O que posso fazer?

No Chrome ou no Edge, abra as configurações, clique em {{ui:workspace.spaceMouseConnect}} em {{ui:workspace.controls}} e escolha o dispositivo; isso só é necessário uma vez. O navegador também reconhece alguns mouses 3D como controle de jogo: nesse caso, o layerling passa a usar o mouse assim que você mexe na tampa, sem esse clique. Uma direção invertida é marcada abaixo do botão; cada uma das duas formas guarda suas marcações separadamente. Os botões extras do mouse não são usados. No Firefox e no Safari, ou com o 3DxWare, o driver da 3Dconnexion, marque em vez disso {{ui:workspace.spaceMouse3dx}}: o 3DxWare passa a mover a vista em qualquer navegador, e os botões do mouse podem executar comandos do layerling, configurados nas configurações do 3DxWare. A vista permanece sempre nivelada, por isso inclinar a tampa para a esquerda ou para a direita não a move.

Saiba mais: [Moving around](chapter:view-and-workplane#moving-around)

### Meu projeto fecha e a página inicial aparece enquanto movo a vista. Por quê?

Um mouse com roda inclinável pode enviar “Voltar” ao navegador quando você aperta a roda um pouco de lado. Enquanto você segura o botão do meio, o layerling ignora o Voltar. Se uma inclinação ou um botão lateral ainda tirar você, abra as configurações e, em {{ui:workspace.controls}}, desative {{ui:workspace.browserBackLeaves}}.

Saiba mais: [Moving around](chapter:view-and-workplane#moving-around)

### Clicar em Cima no cubo de visualização gira todo o meu projeto. Por quê?

Cima sempre gira a vista para que a frente da mesa fique embaixo. Se você estava olhando de trás ou de lado, o projeto dá a volta para chegar lá. Para manter a vista girada como está, abra as configurações e em {{ui:workspace.appearance}} ative {{ui:workspace.viewCubeKeepsTurn}}: Cima e Baixo, e as teclas [[5]] e [[6]], passam a olhar direto para baixo ou para cima e mantêm o giro, arredondado para o quarto de volta mais próximo.

Saiba mais: [Appearance: the view](chapter:view-and-workplane#appearance-the-view)

### Clicar em um lado do cubo de visualização trava a vista. Como girar livremente?

Com {{ui:workspace.viewCubeLocksSideView}} ativado (por padrão fica desativado), clicar em um lado do cubo de visualização ou pressionar [[1]] a [[6]] mantém a vista plana naquele lado até você soltar com [[Esc]], no cadeado do cubo ou no mesmo lado novamente. Se preferir girar a vista livremente na hora, abra as configurações e em {{ui:workspace.appearance}} desative {{ui:workspace.viewCubeLocksSideView}}. Vale para todos os projetos neste navegador.

Saiba mais: [Aparência: a vista](chapter:view-and-workplane#appearance-the-view)

### Por que duas faces niveladas cintilam, ou como vejo se duas faces estão niveladas?

Abra as configurações e procure {{ui:workspace.flushFaces}} em {{ui:workspace.appearance}}. Por padrão ela fica em {{ui:workspace.flushFacesHatch}}, que evita a cintilação em faces niveladas e destaca com hachura diagonal calma as faces planas sobrepostas de corpos selecionados em relação aos outros corpos visíveis (malhas muito finas acima de 20.000 triângulos são ignoradas). Escolha {{ui:workspace.flushFacesCalm}} se preferir uma visualização estável sem nenhuma marca, ou {{ui:workspace.flushFacesFlicker}} para voltar à cintilação anterior (que varia conforme a placa de vídeo e o navegador).

Saiba mais: [Appearance: axis arrows and edge lines](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### As medidas ou as alças cobrem minha peça pequena. Como ocultá-las?

[[Q]] oculta as medidas e [[Shift+Q]] as alças em volta da seleção; a mesma tecla as traz de volta. As setas e o arrastar continuam funcionando, e segurando [[V]] tudo aparece por um momento. Para esconder mais, como a grade ou as linhas-guia, use {{ui:detail.title}} na barra de visualização.

Saiba mais: [Nível de detalhe](chapter:view-and-workplane#nivel-de-detalhe)

### Como mover uma forma na vertical para cima ou para baixo com as setas?

Selecione a forma e pressione [[Ctrl]]+[[↑]] ou [[Ctrl]]+[[↓]] ([[Cmd]] no Mac) para levantá-la ou abaixá-la, independentemente da vista. Na mesa base, isso é reto para cima e para baixo; em um plano de trabalho que você colocou, o movimento é perpendicular a esse plano de trabalho. Sem [[Ctrl]], as setas movem a forma no plano de trabalho e acompanham a vista: [[↑]] sempre move para longe de você. Vista de cima (cubo de visualização no canto superior esquerdo, “Cima”), elas correspondem exatamente às direções da tela.

Saiba mais: [Mover com o teclado](chapter:shapes#mover-com-o-teclado)

### Posso mover painéis de ferramentas ou menus para um segundo monitor?

Não. Como o layerling roda no navegador em vez de ser um aplicativo nativo de desktop, os navegadores não permitem arrastar painéis para fora da janela do navegador para outra tela e restringem pop-ups e janelas separadas porque esses recursos costumam ser abusados — além de cada navegador tratá-los de forma diferente. Colocar menus interativos em janelas separadas também quebraria o arrastar formas para o plano de trabalho, tiraria o foco do teclado dos atalhos e traria erros específicos de cada navegador. Para dois monitores, use {{ui:camera.secondView}} na barra de visualização para abrir uma segunda vista 3D do seu projeto em janela própria; na janela principal, os painéis de ferramentas podem ser movidos livremente ou recolhidos para deixar espaço para o plano de trabalho.

Saiba mais: [Uma segunda vista em janela própria](chapter:view-and-workplane#uma-segunda-vista-em-janela-propria)

## IA

### Qual é o jeito mais fácil de configurar uma IA?

Dê a uma IA que possa trabalhar no seu computador o endereço `https://github.com/henmedia/layerling` e peça para ela configurar para você o layerling com o servidor MCP dele. Ela precisa de um programa como a aba Code do app Claude, o Claude Code, o Codex, o Antigravity ou o Grok Build. Para Windows e Mac, o guia também traz os passos um por um.

Saiba mais: [Passo a passo para iniciantes](chapter:ai-with-mcp#step-by-step-for-beginners)

### Por que a IA não consegue acessar layerling.com?

A ponte entre a IA e o editor só existe em uma cópia do layerling que roda no seu próprio computador. Em layerling.com ela está sempre desligada, e um chat no navegador não consegue instalar nada. Por isso a IA precisa de um layerling iniciado localmente e de um programa que fale MCP.

Saiba mais: [Configuração](chapter:ai-with-mcp#setting-up)

### O aplicativo instalado é uma cópia local?

Não, se você o instalou a partir de layerling.com: ele continua sendo o layerling.com em uma janela própria, mesmo que também abra sem internet. Em uma cópia local roda no seu computador um pequeno servidor, e é por ele que a IA conversa com o editor via MCP; o aplicativo web não tem esse servidor. Depois do início rápido, a sua própria cópia roda em `http://127.0.0.1:3000/`.

Saiba mais: [Configuração](chapter:ai-with-mcp#setting-up)

### Qual IA funciona, e quanto custa?

Qualquer programa que fale MCP; o guia descreve Claude, Codex, Antigravity e Grok Build. Um chat em um site ou em um app de celular não alcança o layerling, porque não consegue iniciar nada no seu computador. O layerling em si não custa nada. O custo da IA depende do fornecedor dela: a aba Code do app Claude, por exemplo, faz parte dos planos pagos do Claude.

Saiba mais: [Configuração](chapter:ai-with-mcp#setting-up)

### O Gemini CLI parou de funcionar. E agora?

Desde junho de 2026, o Google não deixa mais contas pessoais usarem o Gemini CLI. Use no lugar dele o Google Antigravity, o app ou a ferramenta de linha de comando `agy`: ele encontra sozinho a skill do layerling na pasta do projeto, e o servidor MCP vai na configuração global dele.

Saiba mais: [Antigravity](chapter:ai-with-mcp#antigravity)

### Como minha própria cópia recebe atualizações?

Se você a inicia pelo atalho "Start layerling", ela baixa a versão mais recente toda vez que inicia, incluindo o servidor MCP. Se ela foi iniciada de outro jeito, por exemplo pela IA com `npm run dev`, ela continua como está: a partir daí, inicie pelo atalho ou peça para a IA atualizar o layerling (`git pull` e `npm install`) e iniciá-lo de novo. Depois, reinicie também o cliente de IA para ele ver as ferramentas novas. Enquanto o layerling ainda estiver rodando, o atalho só o abre de novo: feche primeiro a janela "layerling server". A janela que o atalho abre diz se atualizou ou por que pulou a atualização, por exemplo porque arquivos da pasta foram alterados. Para manter a versão como está e pular a atualização, crie um arquivo vazio chamado no-update.txt na pasta do layerling; apague-o para voltar a receber atualizações. Você não precisa do zip das notas de versão.

Saiba mais: [Configuração](chapter:ai-with-mcp#setting-up)

### Que dados vão para o fornecedor da IA?

O que a IA lê: os objetos do projeto aberto e as imagens que ela captura da vista. Isso vai para o fornecedor do seu programa de IA como qualquer outra coisa que você digita nele. A ponte em si roda no seu computador, e sem uma IA nada sai dele.

Saiba mais: [O que a IA pode fazer](chapter:ai-with-mcp#what-the-ai-can-do)

## Memória, velocidade e histórico

### Por que o layerling fica lento com o meu STL?

Um STL é uma malha de triângulos, e uma malha muito grande deixa o editor mais lento, ocupa muita memória e torna o salvamento demorado. O layerling avisa depois da importação a partir de 400.000 triângulos em uma malha, ou um milhão no projeto inteiro. Simplifique a malha primeiro, importe só as partes de que precisa ou construa a peça com as formas do próprio layerling.

Saiba mais: [Malhas grandes](chapter:files-and-saving#large-meshes)

### Por que texturas de superfície demoram ou deixam meu projeto lento?

{{ui:inspector.surfaceTexture}} subdivide o corpo em uma malha fina de triângulos (até 600.000 triângulos), e cada passo do histórico mantém uma cópia dessa malha na memória. Aplique a textura apenas nas faces visíveis com {{ui:inspector.surfaceFacesPick}} (as demais mantêm poucos triângulos), use um {{ui:inspector.surfaceSpacing}} maior ou um {{ui:inspector.surfaceDetail}} menor, e aplique a textura por último após cortes e arredondamentos. Para manter a vista 3D fluida, ative {{ui:workspace.fastMode}} nas configurações.

Saiba mais: [Textura de superfície](chapter:shapes#textura-de-superficie)

### Por que faltam passos no meu histórico?

Duas coisas o encurtam. A configuração {{ui:workspace.savedHistory}} mantém 100 passos por projeto, a menos que você a altere, e os mais antigos são descartados. E quando um projeto é grande demais para ser salvo com o histórico inteiro, o layerling o salva com metade dos passos, depois com metade de novo, e avisa você. O projeto em si é sempre salvo por inteiro.

Saiba mais: [Histórico salvo](chapter:view-and-workplane#saved-history)

### O que faço quando o armazenamento do navegador está cheio?

Não feche nem recarregue a aba: as suas alterações mais recentes só estão ali. Primeiro guarde uma cópia exportando como .lyl. O aviso vermelho no editor tem para isso o botão {{ui:notice.designNotSavedSaveCopy}}: ele baixa o projeto como está agora, sem o histórico, e funciona mesmo quando o armazenamento está cheio. Depois libere espaço: exclua passos na vista do histórico, remova projetos de que não precisa mais, ou faça backup deles e exclua.

Saiba mais: [Seus projetos, seu backup](chapter:files-and-saving#your-designs-your-backup)

### O projeto não é salvo, embora o armazenamento esteja quase vazio. E agora?

Muitas vezes o navegador está configurado para apagar os dados dos sites ao fechar: nesse caso ele dá ao layerling.com apenas cerca de 300 MB mesmo informando muito mais espaço livre, recusa salvar quando esse limite enche e também pode apagar seus projetos quando todas as janelas fecham. Primeiro guarde os seus projetos: este exportando como .lyl, os outros com {{ui:dashboard.backupAll}} na página inicial. Depois permita que os sites salvem dados no seu dispositivo (no Chrome em `chrome://settings/content/siteData`; isso vale também para o app instalado). Só se não for essa a causa, exclua os dados do site layerling.com nas configurações do navegador (no Chrome em `chrome://settings/content/all`), abra o layerling de novo e recupere tudo com {{ui:dashboard.restoreBackup}}. Se a mensagem voltar, veja quanto espaço livre resta no disco. O aviso vermelho pode ser recolhido em uma pequena faixa com a seta no canto superior direito e movido pela barra de título.

Saiba mais: [Seus projetos, seu backup](chapter:files-and-saving#your-designs-your-backup)

### Qual o tamanho máximo de um projeto?

Não há um único número; depende de onde o projeto fica. No navegador, quem define o limite é o navegador, não o layerling: Chrome e Edge deixam um site usar até 60 % do disco, normalmente muitos gigabytes para todos os seus projetos juntos. Um projeto, como .lyl ou salvo em uma peça só, pode ter até 512 MB compactado e 1 GB descompactado, e uma malha importada até cerca de 3,3 milhões de triângulos. Com armazenamento no seu próprio servidor, também 512 MB por projeto. O que mais aumenta um projeto costuma ser o histórico, porque cada passo guarda suas malhas. A pequena barra embaixo, no centro da janela, mostra o quanto o projeto está perto disso: ela enche do verde ao vermelho passando pelo amarelo e laranja; ao apontar para ela, mostra o tamanho do histórico e o quanto o armazenamento do navegador está cheio, e um clique abre as etapas do histórico com seus tamanhos.

Saiba mais: [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on)

### Meu projeto está grande demais para salvar. E agora?

O histórico e as malhas dele ocupam juntos espaço demais. O limite é de 64 MB para os dados do projeto em texto puro, antes de compactar; não é o tamanho do arquivo no disco, que pode chegar a 512 MB compactado. O texto precisa ser lido inteiro na aba do navegador e convertido em objetos, o que consome várias vezes o tamanho dele em memória, e uma aba recebe apenas alguns GB, não importa quanta RAM o computador tenha. Antes de avisar, o layerling já tentou com menos passos no histórico. Exclua o histórico na vista do histórico, simplifique as malhas importadas mais pesadas ou salve um .lyl só com o estado atual. O aviso vermelho no editor tem o botão {{ui:historyView.delete}}, então não é preciso abrir a vista do histórico para isso. Se a mensagem diz que um objeto é grande demais, uma única malha ou um arquivo importado ultrapassa o que um arquivo de projeto comporta: aí não é o histórico que atrapalha, e só ajuda simplificar essa malha ou retirar o objeto.

Saiba mais: [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on) e [Simplificando uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh)

### O navegador ficou sem memória. O que ajuda?

Isso acontece com malhas de milhões de triângulos, em que um único passo precisa de mais memória do que uma aba do navegador recebe. Reduza os triângulos das malhas importadas com {{ui:editor.tool.simplify}}, feche outras abas e tente de novo. Quando acontece ao salvar, um histórico mais curto também ajuda. O aviso vermelho no editor oferece {{ui:historyView.delete}} para isso.

Saiba mais: [Malhas grandes](chapter:files-and-saving#large-meshes)

### Um projeto abre muito devagar ou não abre. O que posso fazer?

Quase sempre o histórico de passos para desfazer ficou muito grande. {{ui:dashboard.openWithoutHistory}}, no menu do projeto na página inicial, lê apenas o estado atual; os passos anteriores são excluídos para sempre, então faça antes um backup do projeto se quiser mantê-los. Uma versão anterior vinda dos backups abre como um projeto novo.

Saiba mais: [Fazer backup e compartilhar](chapter:files-and-saving#backing-up-and-passing-on)

### O layerling está engasgando. Que configurações ajudam?

{{ui:workspace.fastMode}}, nas configurações, desliga as sombras, as linhas de aresta em todos os sólidos e a inércia da câmera, e desenha a vista apenas na resolução da tela. Verifique se o navegador usa a placa de vídeo: em `chrome://gpu` ou `edge://gpu`, ao lado de WebGL deve aparecer "Hardware accelerated". A outra causa comum são malhas importadas grandes.

Saiba mais: [Quando o layerling parece lento](chapter:view-and-workplane#when-layerling-feels-slow)

### O editor fica parado ou calcula por muito tempo. Espero ou recarrego?

Primeiro espere. Cortes, grupos e o trabalho nas arestas são calculados em segundo plano, e enquanto isso aparece {{ui:status.computing}}; tarefas longas, como a de vazar um sólido, param sozinhas com uma mensagem e não mudam nada. Se o núcleo CAD precisou ser reiniciado, a mensagem informa isso e não é preciso recarregar. Recarregar é seguro, porque cada alteração é salva sozinha, com uma exceção: enquanto o aviso vermelho {{ui:notice.designNotSavedTitle}} estiver visível, exporte antes um .lyl.

Saiba mais: [Quando o layerling parece lento](chapter:view-and-workplane#when-layerling-feels-slow)

### O layerling diz que uma parte dele não pôde ser carregada. E agora?

Um arquivo do programa não chegou, ou a cópia dele no seu computador está danificada. Os seus projetos guardados não são afetados. Com conexão à internet, volte à página inicial e abra o projeto de novo: o layerling então busca sozinho o arquivo danificado no servidor. Se a mensagem continuar, feche o layerling por completo e abra-o de novo alguns minutos depois. Não limpe os dados do navegador por causa disso: os seus projetos também seriam excluídos.

Saiba mais: [Atualizações](chapter:offline-and-install#atualizacoes)

### A vista 3D fica vazia, ou uma mensagem diz que ela não pôde ser iniciada. E agora?

O navegador não conseguiu iniciar o WebGL, que desenha a vista 3D. A causa está no navegador ou no driver de vídeo, não no seu projeto, e os seus projetos guardados não são excluídos. Feche outras abas com conteúdo 3D e reinicie o navegador, ative a aceleração de hardware, permita o WebGL se uma configuração de privacidade ou uma extensão o bloquear, e atualize o navegador e o driver de vídeo. Testar outro navegador é um teste rápido.

Saiba mais: [Quando o layerling parece lento](chapter:view-and-workplane#when-layerling-feels-slow)

## Modelos importados

### Vindo de outro programa CAD: quais formatos posso importar e o que vem junto?

Importe STEP sempre que seu programa CAD exportar: o STEP traz geometria CAD exata (arredondamentos, chanfros e faces curvas funcionam direto), nomes de peças, cores e montagens como conjuntos aninhados. STL, OBJ e 3MF entram como malhas de triângulos (3MF e OBJ com `.mtl` ou ZIP mantêm as cores, e faces pintadas no fatiador mantêm a pintura); use {{ui:editor.tool.makeExact}} em malhas técnicas para reconstruir faces exatas. Para contornos 2D, DXF importa formas fechadas com 4 mm de altura, furos separados e arcos reais, SVG entra como corpo de esboço editável de 4 mm e imagens PNG/JPG são traçadas em esboços.

Saiba mais: [Importando](chapter:files-and-saving#importando)

### "Simplificar malha" ou "Tornar exato": qual usar?

{{ui:editor.tool.simplify}} mantém uma parte dos triângulos, então um modelo pesado fica mais leve; ele continua sendo uma malha. {{ui:editor.tool.makeExact}} reconstrói um modelo feito de planos, cilindros, cones e esferas como um sólido CAD de verdade, para que arredondamentos e chanfros sigam arestas limpas e uma exportação STEP leve faces reais. Aceita até 400.000 triângulos; uma figura ou um escaneamento continua sendo uma malha. Para uma peça técnica grande: primeiro simplifique, com {{ui:simplify.keepEdges}} ativado, e depois torne-a exata.

Saiba mais: [Simplificando uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh) e [Tornando exata uma malha importada](chapter:files-and-saving#making-an-imported-mesh-exact)

### Minha malha tem triângulos demais para cortar. Esse limite é fixo?

Não. Os 250.000 triângulos são apenas o padrão para cortar malhas importadas, para que computadores mais lentos não travem. Salve o projeto e clique, na mensagem, no botão que aumenta o limite; depois de um agrupamento, ele agrupa de novo na hora. Você também pode ajustar {{ui:workspace.booleanTriangleLimit}} por conta própria, nas configurações, em {{ui:workspace.appearance}}, até 5 milhões. Em um computador rápido, um furo em uma malha de 600.000 triângulos leva alguns segundos; com 2 milhões, podem ser 20 segundos ou mais e vários GB de memória. Se for demais para o seu computador, reduza antes a malha com {{ui:editor.tool.simplify}}.

Muitas vezes nem é preciso agrupar: um buraco que você deixa sem agrupar é retirado de cada corpo separadamente na exportação. É mais rápido, e um modelo de várias cores, como uma litofania, mantém suas camadas de cor, que o agrupamento juntaria em um só corpo. Se a exportação ainda demorar e os corpos apenas se tocarem, marque {{ui:export.keepOverlaps}} na janela de exportação.

Saiba mais: [Simplificando uma malha importada](chapter:files-and-saving#simplifying-an-imported-mesh)

### Por que um corte falha, ou por que a minha malha "não é fechada"?

Um sólido só pode ser cortado quando a superfície dele é fechada. Se uma malha importada tem frestas, o layerling informa o nome da peça e o número de arestas abertas e a deixa de fora. Os buracos pequenos ele mesmo fecha; os maiores precisam ser reparados no programa de onde veio o modelo ou em uma ferramenta de reparo de malhas. A verificação de impressão mostra qual sólido está aberto.

Saiba mais: [Verificar a impressão](chapter:printing#verificar-a-impressao)

### Como importo um SVG do jeito certo?

Um SVG entra como um sólido de esboço, com 4 mm de altura, e os pontos dele podem ser alterados no modo de esboço. Digite a largura em milímetros na janela de importação antes de importar; sem um número, ele mantém o próprio tamanho. Um contorno que cruza a si mesmo entra com um vazio onde se sobrepõe, como o meio de uma estrela de cinco pontas desenhada em um traço só; uma forma que não pode virar um sólido fica de fora e é contada. Nesse caso, una os pedaços e feche os contornos no programa de desenho, depois importe de novo. Se os contornos não formam um corpo exato, o SVG entra como malha, e o editor avisa: uma malha não tem ajustes de preenchimento nem {{ui:nameTag.makeLayers}}. Converta antes o texto em caminhos no programa de desenho: letras que continuam como texto não são lidas.

Saiba mais: [Importando](chapter:files-and-saving#importing)

### Como obtenho o contorno ou a silhueta de um SVG com várias cores?

Um SVG com várias cores entra como um corpo por cor, então o preenchimento não pode ser ajustado para todos de uma vez. Selecione todas as partes e clique em {{ui:camera.sketchFromOutline}} na barra de visualização: o contorno conjunto visto de cima vira um novo esboço, e {{ui:sketch.finishSketch}} o transforma em um corpo. Nas propriedades dele, {{ui:prop.sketchSilhouette}} deixa os furos de fora e {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} o transforma em uma linha externa. As partes coloridas ficam como estão.

Saiba mais: [Preenchimento e silhueta](chapter:sketches#fill-and-silhouette)

### Como deixo maciço um modelo importado oco?

Um modelo exportado com parede e interior vazio tem duas superfícies: a casca externa e a interna. Elas formam um corpo só, então {{ui:inspector.separateParts}} não as separa. Coloque dentro do modelo uma forma simples, como uma caixa ou uma esfera, que cubra todo o interior vazio sem sair da parede, selecione os dois e clique em {{ui:editor.tool.group}}: o modelo fica então maciço.

Saiba mais: [Agrupando](chapter:solids-and-holes#agrupando)

### Posso suavizar uma malha ou mover pontos isolados?

Não. O layerling é feito para corpos exatos, por isso não há ferramenta para suavizar ou esculpir uma superfície nem para arrastar pontos isolados. Suavize um escaneamento ou uma figura no MeshLab ou no Blender antes de importar. Mesmo assim, dá para consertar um ponto de uma peça aqui: {{ui:editor.tool.deleteFace}} tira uma saliência ou um arredondamento de um corpo com faces exatas, {{ui:faceTool.title}} empurra uma face plana para fora ou para dentro, e {{ui:editor.tool.hull}} sobre duas caixas pequenas, uma de cada lado de um degrau, preenche o degrau. O que fica para fora você corta com uma forma definida como {{ui:inspector.hole}}.

Saiba mais: [Excluindo faces](chapter:edges-and-hollowing#deleting-faces) e [Empurrando uma face para fora ou para dentro](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Arredondamentos e chanfros

### Como arredondo os cantos de uma caixa ou placa?

Para uma peça nova, use {{ui:shape.roundedBox}} de {{ui:library.section.basic}}, ou uma {{ui:shape.box}}, que vira uma assim que você a arredonda. {{ui:prop.cornerFillet}} nas propriedades, ou o ponto no modelo, define o raio dos quatro cantos verticais, e eles continuam redondos quando você muda o tamanho. {{ui:prop.topBottomFillet}} arredonda também as arestas de cima e de baixo; deixe em 0 para uma placa plana. Num corpo que já existe, selecione-o, clique em {{ui:editor.tool.fillet}}, depois em {{ui:edge.verticalEdges}}, defina o tamanho e clique em {{ui:edge.apply}}.

Saiba mais: [Chanfrando e arredondando arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Por que não é possível aplicar um arredondamento?

Quase sempre ele é grande demais para o lugar: invadiria as faces vizinhas, ou a aresta faz uma curva mais fechada que o raio. Muitas vezes um ou dois milímetros a menos resolvem, e em ângulos agudos um arredondamento precisa de mais espaço do que o raio sugere. Se não for possível arredondar as arestas juntas, pegue menos de cada vez; a aresta que atrapalha é desenhada em vermelho. {{ui:edge.findLargest}} procura o tamanho para você.

Para arestas externas também há um atalho: crie uma forma simples com o mesmo contorno e as mesmas medidas, como uma caixa ou uma cápsula, faça nela o chanfro ou o arredondamento, coloque-a exatamente sobre a sua peça, selecione as duas e clique em {{ui:editor.tool.intersect}}. Sobra apenas o que as duas têm em comum, e assim a sua peça recebe as mesmas arestas. Desse modo só é possível retirar material.

Saiba mais: [Chanfrando e arredondando arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Por que os meus arredondamentos sumiram depois que alterei o esboço?

Se você alterar o esboço com {{ui:inspector.editSketch}}, o sólido é construído de novo e tem arestas novas. O layerling reaplica arredondamentos e chanfros nas arestas que ficam onde ficavam as antigas, desde que o sólido tenha a mesma quantidade de arestas de antes. Com um canto a mais ou a menos, eles ficam de fora, e a mensagem diz quantos. Desfazer traz tudo de volta.

Saiba mais: [Criando um sólido a partir dele](chapter:sketches#making-a-body-from-it)

### Por que não consigo selecionar algumas arestas de um modelo importado?

STL, OBJ e 3MF trazem apenas triângulos, e as ferramentas de aresta funcionam em malhas de até 4.000 triângulos. {{ui:editor.tool.makeExact}} transforma uma peça técnica em um sólido CAD de verdade, no qual um furo tem uma única borda redonda que um arredondamento pode seguir. Um arquivo STEP traz geometria exata desde o começo.

Saiba mais: [Tornando exata uma malha importada](chapter:files-and-saving#making-an-imported-mesh-exact)

### Como chanfrar ou arredondar aberturas em um corpo com textura de superfície ou malha densa?

{{ui:inspector.surfaceTexture}} transforma a forma em uma malha densa acima do limite de 4.000 triângulos de {{ui:editor.tool.chamfer}} e {{ui:editor.tool.fillet}}, e reduzir para 4.000 triângulos com {{ui:editor.tool.simplify}} estragaria os frisos ou padrões finos. Aplique a textura por último: desagrupe, clique em {{ui:inspector.surfaceRemove}} ([[Alt+X]]) para recuperar a forma exata lisa, agrupe-a com os furos, aplique {{ui:editor.tool.chamfer}} ou {{ui:editor.tool.fillet}} nas bordas e coloque {{ui:inspector.surfaceTexture}} novamente no final (deixe {{ui:inspector.surfaceInside}} desligado ou use {{ui:inspector.surfaceFacesPick}} para aplicar o padrão só nas paredes externas). Em uma malha STL importada, coloque um {{ui:shape.cylinder}} como furo alinhado ao topo da abertura com a altura do chanfro, ative {{ui:inspector.keepProportions}} em {{ui:inspector.taper}}, deixe {{ui:prop.topWidth}} maior que {{ui:prop.bottomWidth}} em duas vezes o chanfro e agrupe para cortar um chanfro de 45° direto na malha.

Saiba mais: [Textura de superfície](chapter:shapes#textura-de-superficie) e [Chanfrando e arredondando arestas](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Grupos, furos e medidas

### Por que os furos ficam ovais quando estico um grupo?

Um grupo redimensionado estica tudo o que está dentro dele, como se estivesse desenhado em borracha. Nas configurações do grupo, escolha {{ui:inspector.groupResizeKeepParts}} em {{ui:inspector.groupResize}}: as peças que atravessam o grupo se esticam, e os furos e as peças pequenas mantêm o tamanho e a distância até o lado mais próximo.

Saiba mais: [Redimensionando um grupo de união: mantendo furos e peças pequenas](chapter:solids-and-holes#redimensionando-um-grupo-de-uniao-mantendo-furos-e-pecas-pequenas)

### Por que o meu rabo de andorinha fica maior quando o transformo em buraco?

Para que a outra metade deslize para dentro: como buraco, um {{ui:shape.dovetail}} cresce de cada lado o valor de {{ui:prop.dovetailClearance}}, 0,2 mm no início. A largura e o comprimento mostrados continuam sendo os do sólido. O mesmo vale para a forma {{ui:shape.profileBar}}. Se você só quer um trapézio, coloque {{ui:prop.dovetailClearance}} em 0, e o buraco fica exatamente do tamanho do sólido. Se a peça estiver em um grupo, abra-o com {{ui:group.edit}} e selecione a peça para alterá-la.

Saiba mais: [Rabo de andorinha](chapter:threads-and-mechanics#rabo-de-andorinha)

### Como girar as caudas de andorinha ao dividir uma peça?

Nas configurações da cauda de andorinha, não com o plano: com {{ui:split.connectors.dovetail}} escolhido, desative {{ui:split.dovetailAutoTurn}} e ajuste {{ui:split.dovetailTurn}}. 0 coloca as linguetas no comprimento, 90 na largura, e um ângulo intermediário as gira nessa medida. {{ui:split.connectorCount}} define quantas linguetas ficam lado a lado. Girar o projeto inteiro não adianta, porque a direção automática segue a face de corte.

Mais: [Dividindo](chapter:solids-and-holes#dividindo)

### Por que minha rosca continua do mesmo tamanho quando aumento um grupo?

Uma rosca em uma placa ou sem uma parede redonda ao redor mantém o tamanho para que o parafuso continue servindo. Uma rosca na parede de um corpo redondo, como um pote ou uma tampa, cresce em diâmetro com ele quando você aumenta o grupo igualmente nas duas direções transversais ao eixo. O passo continua o mesmo. Redimensione as duas metades (pote e tampa) da mesma forma para que continuem encaixando. Para definir o diâmetro por conta própria, abra o grupo ou desagrupe, selecione a rosca e digite o diâmetro. Um furo roscado cortado direto em um anel redondo e fino, sem furo próprio, também cresce com o anel.

Saiba mais: [Redimensionando um grupo de união: mantendo furos e peças pequenas](chapter:solids-and-holes#redimensionando-um-grupo-de-uniao-mantendo-furos-e-pecas-pequenas)

### Por que meu furo roscado mede menos do que o tamanho que digitei?

A largura mostrada na vista em um furo roscado inclui o chanfro da boca, que é mais largo que a própria rosca. Se você digitar 97,5 mm ali, uma rosca com passo de 2 mm fica com cerca de 95,3 mm, e o passo também muda um pouco. Em vez disso, digite a medida em {{ui:prop.diameter}} no painel de propriedades, para o furo e para o parafuso correspondente, e dê aos dois o mesmo valor em {{ui:prop.pitch}}. O valor de {{ui:prop.clearance}} é então somado ao furo e o deixa mais largo, nunca mais estreito. Medido entre as pontas da rosca, todo furo roscado é mais estreito que o seu diâmetro. Se o furo é mais estreito em uma ponta do que na outra, a rosca é cônica, muitas vezes herdada de um tamanho de tubo NPT cujas medidas foram alteradas depois. Clique em {{ui:inspector.threadMakeStraight}} nas propriedades, no furo e no parafuso. {{ui:prop.clearance}} só vale para {{ui:thread.bore}}: uma {{ui:thread.rod}} usada como furo não tem folga. A linha abaixo de {{ui:prop.diameter}} mostra as duas larguras, e {{ui:thread.counterpart}} adiciona uma peça que serve, com a folga incluída.

Saiba mais: [Roscas para impressão 3D](chapter:threads-and-mechanics#roscas-para-impressao-3d)

### Por que meu cilindro continua redondo quando puxo um lado?

Um cilindro tem um só diâmetro, então cada alça muda os dois lados juntos, com {{ui:inspector.keepProportions}} ligado ou não. Para um oval, selecione o cilindro e clique em {{ui:inspector.makeEllipse}} nas propriedades dele: ele vira uma {{ui:shape.ellipse}}, o mesmo corpo, cujo comprimento e largura você ajusta separadamente. Um cilindro com chanfro, arredondamento ou parede, envolvido, fatiado ou agrupado, ou já transformado em malha, não pode ser mudado assim; nesses casos, use a {{ui:shape.ellipse}} desde o início.

Saiba mais: [As configurações da forma](chapter:shapes#the-shape-s-settings)

### O tamanho da minha peça muda quando giro a roda do mouse. Como evito isso?

Depois que você clica em um campo numérico, a roda do mouse muda o número enquanto o ponteiro estiver sobre o campo, com [[Ctrl]] em passos pequenos. Clique em um espaço vazio depois de digitar, e o campo não reage mais. Para proteger o tamanho de forma permanente, selecione a peça e clique no escudo no topo das configurações ({{ui:contextMenu.lockShape}}) ou pressione [[Ctrl]]+[[Shift]]+[[L]]: a peça ainda pode ser movida, girada e agrupada, mas mantém o tamanho. O mesmo clique ou atalho a desbloqueia. Segurar [[Ctrl]] (ou [[Cmd]] no Mac) ao girar a roda do mouse não altera o zoom da página do navegador em nenhum lugar do editor; use [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] e [[Ctrl]]+[[0]] se quiser dar zoom na página.

Saiba mais: [Selecionando](chapter:select-and-arrange#selecting)

### Por que o agrupamento falha, ou por que o resultado tem frestas?

Ou uma peça não está fechada, e a mensagem diz qual, ou duas peças quase se encontram sem se tocar de verdade. Desagrupe, alinhe as peças com exatidão ou mude um pouco um tamanho ou uma posição, e agrupe de novo. Malhas muito densas acima do limite para cortar malhas importadas não são unidas de forma alguma.

Saiba mais: [Agrupando](chapter:solids-and-holes#agrupando)

### Por que uma peça sumiu quando eu agrupei?

Em um grupo, os furos cortam todos os sólidos do grupo que tocam. Uma peça que vai dentro de um furo, como uma bucha em uma furação, também é cortada se você agrupar tudo de uma vez. Desfaça o grupo com [[Ctrl]]+[[Shift]]+[[G]], agrupe primeiro o corpo com os furos dele, depois selecione esse grupo junto com a peça e agrupe de novo. Assim os furos do primeiro grupo só cortam o que está dentro dele.

Saiba mais: [Agrupando](chapter:solids-and-holes#agrupando)

### Por que não consigo desagrupar um grupo?

O grupo ou pacote está bloqueado, ou sua forma está bloqueada (o cadeado ou o escudo no topo das configurações está aceso e há um cadeado ao lado das alças). Desbloqueie com [[Ctrl]]+[[L]] (ou [[Ctrl]]+[[Shift]]+[[L]] para o bloqueio de forma), ou clique no cadeado ou no escudo nas configurações ou na lista de objetos; depois disso {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) e {{ui:inspector.separateParts}} voltam a funcionar.

Se dividir, escalar ou editar um grupo for recusado com uma mensagem citando o nome de uma peça interna, essa peça está com a forma bloqueada (o escudo dela aparece ao expandir o grupo na lista de objetos). Selecione o grupo e pressione [[Ctrl]]+[[Shift]]+[[L]] ou clique no escudo dele para desbloquear o grupo e todas as peças com forma bloqueada dentro dele de uma vez.

Saiba mais: [Agrupando](chapter:solids-and-holes#agrupando)

### Como altero uma peça dentro de um grupo?

Selecione o grupo e pressione [[E]], ou dê um clique duplo nele. As peças então ficam separadas e podem ser alteradas; ao concluir, o grupo é construído de novo. Os arredondamentos e chanfros aplicados no grupo inteiro se perdem quando ele é reconstruído.

Saiba mais: [Editando um grupo de união](chapter:solids-and-holes#editando-um-grupo-de-uniao)

### Posso vincular cópias para que mudar uma mude todas?

Não, e isso é proposital. No layerling, você trabalha diretamente com os sólidos: o que você vê é o que você tem, e mudar uma peça nunca muda outra sem você saber. O layerling não é um programa CAD paramétrico e não quer se tornar um. Vínculos entre peças levantariam questões em quase todas as ferramentas (furos em grupos, espelhar, arredondar só uma cópia, exportar), deixariam o layerling mais difícil de usar, principalmente para iniciantes, e dariam muito trabalho para construir e manter. Para mudar várias cópias de uma vez, selecione todas: uma medida digitada nas configurações vale para cada uma delas, e cada uma fica onde está.

Saiba mais: [Alterando várias peças de uma vez](chapter:select-and-arrange#alterando-varias-pecas-de-uma-vez)

### Por que uma zona protegida não funciona quando redimensiono uma peça pelas alças?

Uma zona protegida só funciona com os comandos que escalam ou deformam uma peça ao redor dela: {{ui:scalePercent.title}} (clique com o botão direito na peça), o alongamento e {{ui:inspector.deformKeepingZones}} para um afunilamento, uma torção ou uma inclinação. Se você arrasta uma alça ou digita um tamanho, o layerling escala a peça inteira como sempre e a zona não tem efeito. Verifique também se a zona se sobrepõe à peça e se {{ui:inspector.keepShapeZone}} está marcada nas propriedades da zona.

Saiba mais: [Redimensionando por porcentagem](chapter:select-and-arrange#redimensionando-por-porcentagem)

### Como recupero uma peça de um estado anterior?

Abra a vista do histórico, leve o controle deslizante até o estado que ainda tinha a peça, clique nela e escolha {{ui:historyView.bringBack}}. Uma cópia entra no projeto atual, do jeito que era e onde estava, com o horário no nome.

Saiba mais: [Olhando para trás: a vista do histórico](chapter:select-and-arrange#looking-back-the-history-view)

### Como preencho um furo que não preciso mais?

Se o furo ainda faz parte de um grupo, separe o grupo com {{ui:editor.tool.ungroup}}, exclua o corpo que faz o buraco e agrupe o restante de novo. Se ele pertence ao próprio corpo, selecione o corpo, clique em {{ui:editor.tool.deleteFace}}, segure [[Shift]] e clique dentro do furo para selecionar toda a parede dele, e pressione [[Delete]]: as faces ao redor fecham o vão. Em um furo com cantos, clique em cada parede e, em um furo com fundo, também no fundo. Um STL, OBJ ou 3MF importado precisa de {{ui:editor.tool.makeExact}} primeiro. Se o layerling avisar que o vão não fecha, coloque um sólido seu dentro do furo e agrupe os dois.

Saiba mais: [Excluindo faces](chapter:edges-and-hollowing#excluindo-faces)

### Como coloco um furo no meio de um triângulo?

{{ui:editor.tool.align}} já centraliza um {{ui:shape.polygon}} de três lados no seu centro geométrico natural — o ponto à mesma distância dos três cantos, onde vai um eixo ou um parafuso. Centralize o furo com {{ui:editor.tool.align}} da esquerda para a direita e da frente para trás, e ele fica bem no meio sem precisar de nenhum deslocamento extra. Os três lados de um {{ui:shape.polygon}} são iguais quando {{ui:prop.length}} é {{ui:prop.width}} vezes 0,866: com 30 mm de largura, o comprimento é 25,98 mm.

Saiba mais: [Formas](chapter:shapes#adding-a-shape)

### Por que as linhas do meu esboço ficam finas e tracejadas, e por que não sai nenhum corpo delas?

{{ui:sketch.construction}} está ativado no grupo {{ui:sketch.group.draw}}: as linhas novas são então linhas de construção, desenhadas finas e tracejadas, e nunca fazem parte do corpo. Desative pelo botão ou com [[6]] (enquanto nenhuma linha estiver sendo desenhada). Uma linha já desenhada volta a ser normal quando você clica nela e escolhe {{ui:sketch.makeSolid}}; para várias linhas, primeiro puxe uma moldura em volta delas com {{ui:sketch.select}}. Depois feche o contorno e clique em {{ui:sketch.finishSketch}}.

Saiba mais: [Linhas de construção](chapter:sketches#construction-lines)

### Que altura tem um corpo feito de um esboço, e como mudo isso?

Defina {{ui:sketch.extrudeHeight}} diretamente na barra no topo do esboço (10 mm por padrão) antes de clicar em {{ui:sketch.finishSketch}}. Depois você também pode selecionar o corpo e alterar {{ui:prop.height}} nas propriedades dele, como em qualquer outra forma.

Saiba mais: [Esboços](chapter:sketches#making-a-body-from-it)

### Como faço uma borda em volta de um nome, como um deslocamento no LightBurn?

Selecione o texto e clique em {{ui:nameTag.makeLayers}} no topo das configurações dele: as letras ficam em cima e por baixo ficam camadas mais largas, cada uma com sua cor. Defina quanto cada camada passa das letras, remova camadas com **–**, marque {{ui:nameTag.noHoles}} para uma base sem aberturas e adicione {{ui:nameTag.keyring}} se precisar. Em outros sólidos, {{ui:editor.tool.offset}} com {{ui:offset.sideways}} marcado aumenta só o contorno e mantém a altura.

Saiba mais: [Layers and name tags](chapter:text#layers-and-name-tags)

### Como deixo o mesmo espaço entre as minhas peças?

Selecione três peças ou mais, pressione [[L]] ({{ui:editor.tool.align}}) e clique no ponto mais largo com um traço de cada lado, ao lado do ponto central de uma linha. O espaço entre bordas vizinhas fica igual em todo lugar, mesmo que as peças tenham tamanhos diferentes; a primeira e a última ficam onde estão. Se a caixa plana em que elas estão apoiadas também estiver selecionada e for mais comprida que todas nessa direção, a distância até as bordas dela também fica igual. Para repetir uma peça com um espaçamento digitado, use {{ui:editor.tool.array}}.

Saiba mais: [Equal gaps](chapter:select-and-arrange#equal-gaps)

### Como faço o fundo de um corpo vazado ficar mais grosso que suas paredes?

Na janela {{ui:editor.tool.hollow}}, ative {{ui:shell.floorOwn}} e defina {{ui:shell.floorThickness}}, por exemplo 4 mm sob paredes de 2 mm. Se o corpo já estiver vazado, selecione-o e abra {{ui:faceTool.title}} no grupo {{ui:editor.section.mirrorPattern}}, clique no lado de dentro do fundo, escolha {{ui:faceTool.direction.out}}, deixe {{ui:faceTool.inset}} em 0 e defina {{ui:faceTool.depth}} como a espessura extra, por exemplo 2 mm para um fundo de 4 mm sob paredes de 2 mm. Depois clique em {{ui:faceTool.apply}}. O tamanho externo continua como está.

Saiba mais: [Pushing a face out or in](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Como faço um organizador com compartimentos para uma gaveta?

Adicione uma caixa um pouco menor que o interior da gaveta, clique em {{ui:editor.tool.hollow}} e deixe aberta apenas a face {{ui:shell.side.top}}. Expanda {{ui:shell.extras}} e ative {{ui:shell.dividers}}: com {{ui:shell.dividersGrid}} você define quantas vão na largura e no comprimento; com {{ui:shell.dividersManual}} você posiciona cada parede, então os compartimentos podem ter tamanhos diferentes. Depois clique em {{ui:shell.apply}}. Para mudar as divisórias mais tarde, abra {{ui:editor.tool.hollow}} nessa caixa de novo.

Se começar pela caixa externa, marque {{ui:shell.insert}}: as divisórias viram uma bandeja separada que cabe dentro. Uma gaveta com um lado aberto só aceita uma bandeja solta sem divisórias; então, para uma gaveta dividida, imprima o encaixe como peça própria e coloque-o dentro.

Saiba mais: [Vazando corpos](chapter:edges-and-hollowing#vazando-corpos)

### Por que as cópias de um padrão circular ficam tão afastadas?

Um padrão circular gira as cópias em torno de um centro, e a distância da peça até esse centro é o raio. Se você não definir um ponto de rotação, o centro é o meio da mesa. Uma peça afastada do meio ganha por isso um círculo grande. Para um anel justo, coloque {{ui:array.centerX}} e {{ui:array.centerY}} do padrão na posição de um ponto ao lado da peça, tão longe dela quanto o raio que o anel deve ter, ou clique numa face perto desse ponto com {{ui:editor.tool.rotationPivot}} antes de abrir o padrão.

Mais: [Padrões: fileira e círculo](chapter:select-and-arrange#padroes-fileira-e-circulo)

### Como divido uma peça em mais de duas partes?

Selecione a peça, abra {{ui:split.title}}, fique em {{ui:split.modeSplit}} e defina {{ui:split.pieces}} para um número de 2 a 10. Todos os cortes são feitos de uma vez e com o mesmo espaçamento, e cada um recebe os conectores que você escolheu. Se a peça for grande demais para a sua impressora, escolha {{ui:split.modeFit}} em vez disso: ela corta em X, Y e Z ao mesmo tempo, no menor número de partes que cabem na mesa.

Com mais de duas partes você não pode posicionar cada corte à mão. Para cortes nas suas próprias posições, deixe {{ui:split.pieces}} em 2 e divida; depois selecione a parte que quer cortar de novo e divida no próximo lugar.

Saiba mais: [Dividindo](chapter:solids-and-holes#dividindo)

### Como divido só uma parte de um modelo, por exemplo as paredes de uma casa sem o telhado?

{{ui:split.title}} só corta o que está selecionado, e o plano sempre atravessa tudo. Se o telhado for um objeto separado, selecione só as paredes e divida-as; o telhado continua inteiro. Se os dois estiverem em um grupo, clique primeiro em {{ui:editor.tool.ungroup}}.

Se a casa for um único corpo, separe primeiro o telhado: defina {{ui:split.orientation}} como **Z**, mova o plano para logo abaixo do telhado e divida. Depois selecione só a parte de baixo e divida-a onde quiser. Para um segundo corte que cruze o primeiro, selecione as duas metades.

Para cortar em um só lugar, por exemplo um dedo de uma figura, use a forma {{ui:shape.box}} como ferramenta de corte. Adicione-a, defina-a como {{ui:inspector.hole}} e posicione e gire-a de modo que cubra tudo além do corte e nada mais: a face dela é o plano de corte. Selecione o modelo e a forma {{ui:shape.box}} e clique em {{ui:editor.tool.group}}. Para manter o pedaço cortado como uma peça própria, deixe a forma {{ui:shape.box}} como {{ui:inspector.solid}}, selecione os dois, clique em {{ui:editor.tool.cutOut}} com o modelo como {{ui:cutOut.host}}, ative {{ui:cutOut.keepBoth}} e defina {{ui:cutOut.clearance}} como 0.

Saiba mais: [Dividindo](chapter:solids-and-holes#dividindo)

### Como escolho qual metade de uma divisão recebe os pinos?

Com {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} e {{ui:split.connectors.snaps}}, os pinos, o rebordo, a lingueta ou as aletas ficam sempre na metade atrás da seta do plano de corte (a metade menos), e os furos, o rebaixo, o rasgo ou a fenda vão na metade para onde a seta aponta (a metade mais). Clique em {{ui:split.swapSides}} na janela {{ui:split.title}} para virar o plano 180° no lugar — as duas metades invertem os papéis sem mover o corte. Uma cauda de andorinha troca os papéis sozinha num corte em que a metade com o sinal de menos tem espaço para mais sulcos do que a metade com o sinal de mais, como numa peça engrossada só de um lado do corte; assim cada corte mantém suas línguas.

Saiba mais: [Dividindo](chapter:solids-and-holes#dividindo)

### Como faço um funil ou um cone oco?

Pegue {{ui:shape.loft}} na biblioteca de formas (em {{ui:library.section.vessels}}). Defina os dois contornos como {{ui:loft.round}}, dê à base e ao topo largura e comprimento próprios (seus dois diâmetros), ajuste a altura e uma {{ui:prop.loftWall}}, por exemplo 3 mm: o corpo vira um tubo aberto nas duas pontas. {{ui:prop.loftTopWall}} dá ao topo uma parede própria, o deslocamento e a inclinação do topo o inclinam para o lado, como num bico de vazamento, e {{ui:prop.loftSegments}} define o quanto fica redondo.

Saiba mais: [Transição](chapter:threads-and-mechanics#transicao)

### Como coloco um padrão Voronoi em qualquer corpo?

Selecione o corpo, clique em {{ui:editor.tool.hollow}}, deixe a direção em {{ui:shell.direction.inward}} e ative {{ui:shell.openWall}}: as células de Voronoi atravessam toda a parede. {{ui:shell.openWallCell}} e {{ui:shell.openWallWeb}} definem a finura do padrão. Se as células não puderem ser cortadas, por exemplo em um corpo pequeno ou plano, diminua o tamanho delas. {{ui:shape.vase}} e um {{ui:shape.egg}} que abre têm a mesma opção nas próprias configurações.

Se o padrão deve ficar só na superfície, use {{ui:inspector.surfaceTexture}} com o padrão {{ui:surfaceTexture.cells}}. Para uma placa plana com células, use {{ui:shape.patties}} com o padrão {{ui:patties.pattern.cells}}; com {{ui:prop.pattiesMode}} em {{ui:patties.mode.pieces}} e transformadas em {{ui:inspector.hole}}, elas cortam as células em outro corpo quando você agrupa os dois.

Saiba mais: [Vazando corpos](chapter:edges-and-hollowing#vazando-corpos)

### Como coloco um padrão Voronoi em um ovo que abre?

Coloque um {{ui:shape.egg}}, escolha metades com dobradiça, rosca, encaixe, clique ou quebradas em {{ui:prop.eggParts}} e ative {{ui:shell.openWall}} diretamente nas configurações do ovo — não é preciso usar {{ui:editor.tool.hollow}} porque as metades já são ocas. O anel de junção, o encaixe, os elos da dobradiça, a aba, a base plana e o furo para cordão ficam maciços, e {{ui:shell.openWallSupportFree}} já vem ativado para imprimir sem suportes.

Saiba mais: [Ovo](chapter:shapes#ovo)

### Como altero um texto depois de envolvê-lo em um cilindro?

Ao envolver, o texto vira uma malha: as configurações de texto somem e ele não pode mais ser editado. Desfaça o envolvimento com {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), altere o texto plano e envolva-o de novo com o mesmo diâmetro; a vista do histórico permite olhar mais para trás. Por segurança, duplique o texto plano antes de envolver e oculte a cópia: assim você sempre pode voltar a ele.

Saiba mais: [Envolvendo em um cilindro](chapter:shapes#envolvendo-em-um-cilindro)

### Não encontro mais uma peça. Onde ela está?

Provavelmente ela está muito longe da placa. Abra a lista de objetos ({{ui:editor.tool.showOutliner}} ou [[Ctrl]]+[[Shift]]+[[O]]), clique na peça e pressione [[F]]: a vista vai até ela, por mais longe que esteja. Para trazê-la de volta à placa, digite 0 em {{ui:prop.positionX}} e {{ui:prop.positionY}}, em {{ui:inspector.position}} nas configurações dela. Se o olho ao lado do nome estiver riscado, a peça está apenas oculta; um clique no olho a mostra de novo.

Saiba mais: [A lista de objetos](chapter:select-and-arrange#the-object-list)

### Como digitar uma unidade ou porcentagem em um campo de medida?

Qualquer campo de comprimento aceita uma unidade após o número (`mm`, `cm`, `m`, `in` ou `"`, `ft` ou `'`, `stud`) e a converte para a unidade do campo — incluindo frações de polegada (`1 5/8 in`), várias unidades (`1 ft 2 in`) e somas (`1 in + 3 mm`). Em largura, comprimento, altura e diâmetro, uma porcentagem se aplica ao valor atual: `50%` reduz à metade, `110%` adiciona um décimo e `(40+10)%` também funciona. Uma soma com sinal de porcentagem como `10+10%` não é aplicada porque poderia significar 10,1 ou 11 — digite `110%` ou `10*1.1`.

Saiba mais: [Formas](chapter:shapes#configuracoes-da-forma)

### Como coloco um texto ou uma peça em cima de outra peça?

Selecione-a e pressione [[C]], ou clique nela com o botão direito e escolha {{ui:contextMenu.carry}}. Ela então acompanha o ponteiro do mouse e se deita sobre a face que está embaixo, inclusive o fundo de uma caixa ou uma face inclinada, como o Cruise no Tinkercad. Um clique a assenta; [[Esc]] a deixa onde estava. {{ui:editor.tool.layFlat}} faz outra coisa: gira uma peça para que a face clicada fique sobre o plano de trabalho.

Saiba mais: [Deitando sobre uma face](chapter:select-and-arrange#deitando-sobre-uma-face)

### Como embuto um texto rente em outra peça?

Posicione o texto de modo que ele entre na peça tão fundo quanto você quer embuti-lo, com a face superior rente à superfície. Selecione o texto e a peça, clique em {{ui:editor.tool.cutOut}}, deixe {{ui:cutOut.clearance}} em 0 e clique em {{ui:cutOut.apply}}: a peça ganha um bolso no formato das letras, e o texto fica nele rente à superfície, como um corpo próprio que você pode colorir de outra cor ou imprimir em outro filamento. Um logotipo ou qualquer outro sólido funciona do mesmo jeito.

Saiba mais: [Recortando um sólido de outro](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Existe uma lista de todas as formas e seus ajustes?

Sim. O [catálogo de formas (PDF)](https://layerling.com/downloads/layerling-shapes-pt-br.pdf) lista cada forma da biblioteca com todos os ajustes: o valor inicial, até onde vai e o que faz. Ele é gerado de novo a cada versão.

Saiba mais: [Todas as formas em resumo](chapter:shapes#todas-as-formas-em-resumo)

### Como rebaixar um logotipo em uma peça até uma profundidade definida?

Posicione o logotipo, por exemplo um esboço ou um SVG importado, na frente da face onde ele deve entrar, acima de uma tampa por exemplo; os dois não precisam se tocar. Selecione primeiro o logotipo, depois a peça e clique em {{ui:editor.tool.punch}}. Escolha {{ui:punch.depthLimit}}, defina {{ui:punch.depth}}, por exemplo 1 mm, e clique em {{ui:punch.apply}}: a peça ganha uma cavidade de fundo plano no formato do logotipo. O logotipo fica onde está; apague ou oculte se não precisar mais dele. Se uma peça em uma segunda cor for encaixada na cavidade, defina uma {{ui:punch.clearance}} para que ela entre.

Saiba mais: [Puncionando um contorno através de um sólido](chapter:solids-and-holes#puncionando-um-contorno-atraves-de-um-solido)

### Como construir o casco de um barco ou a fuselagem de um avião a partir de suas seções transversais?

Desenhe cada seção transversal (caverna) como um esboço próprio ou importe-a como SVG, cada uma com um contorno. Empilhe-as deitadas na horizontal, cada uma na altura em que fica ao longo do casco, selecione todas, até doze, e clique em {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} nas configurações conduz as paredes em uma única curva através de todas elas. Depois gire o sólido pronto para deitar o casco. Para alterar uma seção transversal depois, abra o sólido com {{ui:group.edit}}.

Saiba mais: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersecao)

### Como transformo uma imagem em um quebra-cabeça?

Coloque a imagem como imagem de referência sobre uma placa plana e clique em {{ui:referenceImage.paint}} no cartão dela. Depois selecione a placa e clique em {{ui:editor.tool.jigsaw}}. As cores continuam nas peças; para várias cores, exporte como 3MF.

Saiba mais: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#quebra-cabeca)

### Posso imprimir a biblioteca de formas?

Sim. A seção [Todas as formas em resumo](chapter:shapes#todas-as-formas-em-resumo) reúne todas as formas da biblioteca em suas seções, com imagem e nome. O botão acima dela imprime a folha sozinha ou a salva em PDF, com uma linha sob cada forma para suas próprias anotações.

Saiba mais: [Todas as formas em resumo](chapter:shapes#todas-as-formas-em-resumo)

### Como fazer duas peças rosqueadas ficarem alinhadas quando apertadas?

Posicione ambas as peças no plano de trabalho exatamente como devem ficar quando apertadas, com as marcas alinhadas e as faces se tocando. Selecione ambas as peças e execute {{ui:inspector.matchThreads}} no painel de propriedades, no menu de contexto ou na busca de comandos: o layerling ajusta {{ui:prop.threadStartAngle}} em uma rosca para que os flancos de carga se encostem com a folga eliminada. Após um breve teste de impressão, faça o ajuste fino de {{ui:prop.threadStartAngle}} pelos graus restantes se as faces impressas ou o pé de elefante deslocarem um pouco o batente.

Saiba mais: [Roscas para impressão 3D](chapter:threads-and-mechanics#roscas-para-impressao-3d)

## Impressão e exportação

### STL, 3MF, OBJ ou STEP: qual usar?

Para a impressora, 3MF ou STL. O 3MF mantém cada sólido como uma peça com nome e cor; o STL é uma única malha de uma só cor. O OBJ também leva cores. O STEP é para outros programas CAD: ele contém a geometria exata, com arredondamentos e chanfros.

Saiba mais: [Exportando](chapter:files-and-saving#exporting)

### Por que meu STL fica dez vezes maior ou menor?

Um arquivo STL não tem unidade, só números. O layerling os grava em milímetros. Um programa que os leia como centímetros mostra o modelo dez vezes maior. Escolha milímetros ao importar nele, ou exporte 3MF, que informa a unidade. Se o 3MF também ficar grande, verifique a unidade no layerling: com {{ui:scale.centimeters}} em {{ui:workspace.title}}, 10 significa 100 mm. Se um programa lê os números como polegadas, o modelo aparece 25,4 vezes maior: uma peça com 3,5 polegadas (88,9 mm) de altura chega com cerca de 90 polegadas. Escolha milímetros lá também.

Saiba mais: [Exportando](chapter:files-and-saving#exporting)

### Meu 3MF abre numa só mesa no fatiador. Como consigo uma mesa por peça?

O 3MF do layerling não traz mesas próprias: o Bambu Studio e o OrcaSlicer só leem as mesas de um 3MF junto com as configurações do projeto, e elas substituiriam seus próprios perfis de impressora, filamento e processo, por isso a exportação as deixa de fora. Depois de abrir o arquivo, aperte **Arrange** (A) no fatiador: as peças que ocupam quase toda a mesa vão uma por mesa. Ou escolha {{ui:export.platesEach}} em {{ui:export.plates}} na exportação: você recebe um ZIP com um 3MF por mesa, ou com {{ui:export.saveToShared}} os arquivos separados na pasta do servidor.

Saiba mais: [Exportando](chapter:files-and-saving#exporting)

### Posso projetar algo maior que a mesa da minha impressora?

Sim: em {{ui:workspace.title}}, em {{ui:workspace.workplane}}, a lista {{ui:workspace.size}} vai até 2000 × 2000 mm, e em {{ui:workspace.width}} e {{ui:workspace.length}} você pode digitar até 5000 mm. Para imprimir, faça primeiro uma cópia com {{ui:dashboard.openCopy}} no menu do projeto na página inicial, porque os próximos passos afastam as peças umas das outras. Na cópia, escolha a sua impressora no mesmo lugar, em {{ui:workspace.printer}}: cada mesa de impressão passa a ter o tamanho da mesa dela. Selecione uma peça grande demais e corte-a com {{ui:split.modeFit}} em {{ui:editor.tool.split}}. Depois, sem nada selecionado, clique em {{ui:editor.tool.buildPlates}} e, na barra, em {{ui:plates.arrange}}; o que não cabe em uma mesa fica onde está, e [[D]] baixa as peças selecionadas que ficaram no ar.

Saiba mais: [Mesas de impressão](chapter:view-and-workplane#mesas-de-impressao)

### Como as minhas cores chegam ao fatiador?

Exporte em 3MF. Cada sólido mantém a sua cor, e um sólido pintado com várias cores leva a pintura nas faces. Ao abrir, o Bambu Studio e o OrcaSlicer perguntam como as cores correspondem aos seus filamentos. Cada sólido chega com o filamento da sua cor, que você pode trocar no fatiador; um sólido de várias cores também tem as faces pintadas com os seus filamentos, de modo que o OrcaSlicer e os fatiadores baseados nele também assumem essas cores. A janela de exportação mostra as cores em {{ui:export.colors.title}}, numeradas na ordem em que o fatiador as transforma nos filamentos 1, 2, 3 …: se as cores saírem trocadas na impressão, veja qual filamento cada número recebeu. Duas cores quase iguais continuam sendo dois filamentos; {{ui:export.colors.merge}} junta as duas em uma.
Outras duas cores quaisquer se juntam em {{ui:export.colors.combine}}: escolha a cor que sai e a cor em que ela se torna. Assim some também uma cor que você pintou por cima quase em toda parte e cujos últimos restos ainda viravam um filamento próprio.
Vai importar o 3MF para um projeto do Bambu Studio que já está aberto? Então o Bambu Studio mantém os filamentos do projeto e pinta as faces pintadas com os números do arquivo: um rosa que é o filamento 2 no arquivo chega no filamento 2 do projeto. Por isso, na janela de exportação, escolha para cada cor o número do filamento em que ela está na sua impressora. O projeto guarda esses números; um número que nenhuma cor usa vira um filamento não usado no arquivo, e {{ui:export.colors.renumber}} coloca as cores de volta na ordem.

Se o seu fatiador, por exemplo o Creality Print, não aproveitar as cores de corpos separados, selecione todas as peças, clique em {{ui:editor.tool.group}}, ative {{ui:inspector.multicolor}} ([[Shift+M]]) e exporte em 3MF novamente. Se houver camadas planas de cor uma sobre a outra, prefira mantê-las como corpos separados ou um conjunto: em um grupo, a cor pode vazar no fatiador para as camadas de baixo. STL nunca carrega cores; o PrusaSlicer 2.9 lê cores pintadas em 3MF (até 15), enquanto o Cura ignora cores 3MF e precisa de troca de cor por altura de camada ou arquivos separados por cor.

Saiba mais: [Pintando com várias cores](chapter:shapes#painting-in-several-colours)

### Como imprimo dois materiais, como TPU e PETG, para que fiquem bem presos?

Ative o **beam interlocking** (intertravamento por vigas) no fatiador: onde os dois filamentos se tocam, ele imprime vigas de um dentro do outro e muda a direção delas a cada poucas camadas. OrcaSlicer, Bambu Studio e PrusaSlicer 2.9 têm esse recurso; por padrão ele vem desativado. Do layerling ele precisa de dois sólidos que se toquem sem folga: corte a peça com {{ui:editor.tool.split}}, com {{ui:split.connectors}} em {{ui:split.connectors.none}}, dê a cada metade uma cor própria e exporte em 3MF. No fatiador, mantenha os dois como partes de um só objeto. Para que o próprio modelo também os segure, escolha {{ui:split.connectors.dovetail}}, coloque {{ui:split.connectorClearance}} em 0 e desative {{ui:split.dovetailChamfers}}. Imprima antes uma pequena peça de teste, pois nem todo par de materiais prende igualmente bem.

Saiba mais: [Dividindo](chapter:solids-and-holes#dividindo)

### Minhas peças não encaixam uma na outra. De quanta folga elas precisam?

Normalmente de 0,2 a 0,4 mm, dependendo da impressora. O teste de encaixe mede isso: imprima a plaquinha com sete furos, encontre o furo mais apertado em que o pino ainda gira e informe esse valor como a folga da sua impressora. A partir daí, novas tampas, encaixes rabo de andorinha e roscas partem dele. Se as peças já estão uma dentro da outra no seu projeto, escolha o par na lista de {{ui:editor.tool.clearance}} e clique em {{ui:fitPiece.make}}: só sai o ponto que precisa encaixar, como duas peças pequenas para imprimir primeiro.

Saiba mais: [A folga da sua impressora: o teste de encaixe](chapter:printing#a-folga-da-sua-impressora-o-teste-de-encaixe)

### Meus blocos de montar ficam apertados ou soltos demais. Como encontro o encaixe certo?

Selecione um bloco e clique em {{ui:workspace.fitTestMake}} nas configurações dele. Doze blocos pequenos vão para a mesa, cada um com um encaixe diferente e o número dele na frente. Imprima-os e teste-os em blocos que você tem. Digite o número do que segura melhor em {{ui:brick.play}} de um bloco e clique em {{ui:brick.playForAll}}: todos os blocos do projeto recebem este encaixe, e os novos começam com ele. Blocos bloqueados e blocos em grupos mantêm o seu. Se outro número segurar melhor por baixo, ative {{ui:brick.playUnderOwn}} e digite-o em {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Se os blocos se soltarem onde apenas a borda apoia nos pinos, aumente {{ui:brick.wall}}.

Saiba mais: [Blocos de montar](chapter:shapes#blocos-de-montar)

### Meu parafuso encaixa na porca impressa, mas não no furo roscado. Por quê?

Um {{ui:thread.bore}} é cortado do mesmo jeito que uma {{ui:thread.nut}}, mas tem suas próprias configurações e não assume as da porca. O mais fácil: duplique a porca que encaixa, mude {{ui:inspector.threadRole}} para {{ui:thread.bore}}, o que mantém {{ui:prop.clearance}} e a folga axial, e ajuste o comprimento. Depois use {{ui:editor.tool.ungroup}} na peça, troque a rosca antiga por esta e use {{ui:editor.tool.group}} de novo. Uma rosca através de uma peça grossa é mais longa que numa porca e gira mais dura; se ainda travar, some 0,1 mm em {{ui:prop.clearance}}.

Saiba mais: [Roscas para impressão 3D](chapter:threads-and-mechanics#roscas-para-impressao-3d)

### Posso verificar peças móveis antes de imprimir?

O layerling não simula movimentos, articulações nem escoamento, mas você pode verificar as peças uma posição por vez. {{ui:editor.tool.clearance}} mostra, para cada par, se as peças se sobrepõem, se tocam ou estão apertadas demais. Em uma peça que gira, coloque o ponto de rotação no eixo com {{ui:editor.tool.rotationPivot}}, digite um ângulo em {{ui:inspector.rotation}} e verifique de novo. Assim você só encontra colisões nas posições que testar.

Saiba mais: [Verificando a folga](chapter:measuring-and-notes#verificando-a-folga), [Girando e definindo o ponto de rotação](chapter:select-and-arrange#girando-e-definindo-o-ponto-de-rotacao)

### Como verificar antes de imprimir se uma tampa encaixa na sua caixa?

Selecione a tampa ou a caixa dela e clique em {{ui:editor.tool.clearance}}. Uma tampa criada com {{ui:editor.tool.lid}} ganha uma linha própria, mesmo estando ao lado da caixa: a verificação a coloca mentalmente fechada na caixa e mostra a folga mais estreita na lateral. Se a tampa não entra, o que atrapalha aparece em vermelho. Se a folga estiver apertada demais, crie a tampa de novo com um valor maior em {{ui:lid.gap}}. Tampas de rosca, de baioneta, deslizantes, com dobradiça, com travas, com tira ou divididas aparecem como {{ui:clearance.kind.unchecked}} na lista; para essas, imprima um pequeno par de teste.

Saiba mais: [Verificando a folga](chapter:measuring-and-notes#verificando-a-folga)


### Como altero uma tampa depois de já ter modificado a caixa?

Selecione a caixa ou o grupo em que ela está e abra {{ui:editor.tool.lid}} novamente: o painel parte das configurações da tampa. Mude o que quiser, por exemplo {{ui:lid.slideSide}}, e clique em {{ui:lid.apply}}: a tampa é alterada no lugar dela, furos e outras peças permanecem e nenhuma segunda tampa é criada. Só se você desagrupar o próprio grupo da caixa é que a tampa é feita como uma nova.

Saiba mais: [Uma tampa para um corpo aberto](chapter:edges-and-hollowing#uma-tampa-para-um-corpo-aberto)

### Dobradiças e fechos de tampa: qual escolher?

Nas dobradiças em {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} abre mais e suporta clipes sem pino {{ui:lid.hingeSnap}} e tampas divididas, {{ui:lid.hingeStyle.flush}} esconde os elos na parede (abre cerca de 140°) e {{ui:lid.hingeStyle.pivot}} faz uma tampa embutida girar em pinos laterais (cerca de 95°). Em uma caixa pequena, {{ui:lid.hingeDots}} dispensa um pino que possa quebrar: dois ressaltos encaixam na tampa. Nos fechos em {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} aperta mais forte (ideal com {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} imprime direto na tampa sem peças soltas e os clipes também imprimem no lugar com {{ui:lid.latchInPlace}}. Se você imprime em PLA e abre a caixa com frequência, escolha {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} ou {{ui:lid.latchStyle.hook}}, que travam sem flexionar plástico.

Saiba mais: [Uma tampa para um corpo aberto](chapter:edges-and-hollowing#uma-tampa-para-um-corpo-aberto)

### Por que o layerling diz que uma peça não cabe na impressora?

A peça passa da borda da mesa de impressão ou é mais alta do que a impressora escolhida consegue construir. É só uma dica e pode ser fechada. Escolha a sua impressora nas configurações, ou corte uma peça grande demais com {{ui:editor.tool.split}}. Se não quiser o aviso, clique em {{ui:status.bedOverhangOff}} nele.

Saiba mais: [Quando algo não cabe](chapter:printing#quando-algo-nao-cabe)

### Como ajusto e divido uma placa-base Gridfinity para minha gaveta e impressora?

Escolha sua impressora em {{ui:workspace.title}}, ative {{ui:prop.gridfinityLargePlate}} (até 16 × 16 unidades) e informe as medidas internas da gaveta em {{ui:prop.gridfinityDrawerWidth}} e {{ui:prop.gridfinityDrawerDepth}}: o layerling preenche a gaveta com unidades inteiras de 42 mm e borda sólida menos 0,5 mm de folga. Depois clique em {{ui:inspector.gridfinitySplit}} para cortar a placa nas linhas das células no menor número de peças que cabem na mesa, unidas por chaves {{ui:prop.gridfinitySwallowtail}}, clipes {{ui:prop.gridfinityClipNotches}} ou encaixes {{ui:prop.gridfinityPuzzle}} sem peças soltas. Marque {{ui:inspector.gridfinitySplitOwnPlates}} para colocar cada peça em sua própria mesa, e {{ui:inspector.gridfinitySplitStaggered}} ou {{ui:inspector.gridfinitySplitStrips}} quando disponíveis.

Saiba mais: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Por que os furos na lateral de uma impressão cedem em cima?

Um furo deitado precisa de uma ponte em cima, e é ali que o filamento cede. Um furo com ponta em cima evita isso, porque cada camada se apoia na de baixo. Para um único furo, adicione a forma {{ui:shape.teardrop}}, transforme-a em furo e agrupe com a peça. Para muitos furos, abra {{ui:holePattern.title}} e escolha {{ui:holePattern.form.teardrop}} em {{ui:holePattern.form}}.

Saiba mais: [Teardrop hole](chapter:threads-and-mechanics#teardrop-hole)

### Como deixo um pino fino ou um furo de parafuso mais resistente?

Um pino fino costuma quebrar onde encontra a peça, porque as paredes do slicer terminam ali e só o preenchimento continua. Ranhuras bem estreitas por dentro da peça ajudam: o slicer cria paredes extras ao redor delas e por fora nada aparece. Para um pino, adicione duas formas {{ui:shape.box}} de 0,3 mm de espessura, cruze-as no meio do pino e deixe que avancem cerca de 10 mm para cima dentro do pino e a mesma distância para baixo dentro da peça. Transforme ambas em buracos e agrupe-as com o pino e a peça. Para um furo de parafuso, coloque um {{ui:shape.tube}} com parede de 0,3 mm ao redor dele, transforme-o em buraco e agrupe também. Deixe cerca de 0,8 mm de material entre uma ranhura e o lado externo ou o furo do parafuso, o que equivale a duas linhas de um bico de 0,4 mm. As ranhuras precisam ficar fechadas por dentro: termine-as pelo menos 1 mm antes de cada face, porque um tubo que atravessa tudo recorta uma bucha solta da peça. A largura necessária da ranhura depende do slicer e do bico, portanto olhe primeiro a prévia de camadas. Se não aparecerem paredes extras ali, deixe as ranhuras um pouco mais largas.

Saiba mais: [Agrupando](chapter:solids-and-holes#agrupando)

### Por que a ferramenta de moldes avisa sobre reentrâncias (undercuts) e o que fazer?

Uma reentrância é um ponto onde o modelo é mais largo acima da linha de partição do que abaixo, impedindo que uma peça rígida saia de um molde rígido. {{ui:editor.tool.mold}} pinta as reentrâncias em vermelho no modelo e {{ui:mold.direction.auto}} escolhe a direção de abertura com menos reentrâncias (também é possível inclinar livremente com {{ui:mold.direction.free}}). Se um {{ui:mold.kind.twoPart}} ainda travar, mova {{ui:mold.parting}} para a linha mais larga, gire o modelo, mude para {{ui:mold.pieces.four}} em cavidades de todos os lados ou escolha um molde flexível de silicone ({{ui:mold.kind.box}} ou {{ui:mold.kind.skin}}).

Saiba mais: [Moldes e matrizes](chapter:edges-and-hollowing#moldes-e-matrizes)

## Sobre o layerling

### Como o layerling é construído e quanto ele custa?

O layerling é desenvolvido em tempo integral, todos os dias, junto com agentes de IA. Um agente constrói uma mudança, outros agentes a examinam de forma independente, tentam achar erros e a testam, e depois ela volta ao primeiro para ser corrigida. Isso vai e volta por muitas rodadas, e cada rodada leva bastante tempo, porque cada etapa é conferida direito antes de qualquer coisa sair. Os módulos que outras pessoas contribuíram para o layerling passam exatamente pelas mesmas verificações, e o mesmo vale para os relatos e os pull requests dos usuários: a IA trabalha em tudo isso.

O layerling é gratuito, não exige conta e vai continuar gratuito. Fazê-lo, porém, não é de graça: os agentes de IA por trás dele custam muito dinheiro todo mês, e o layerling é um trabalho em tempo integral que também precisa render o sustento. Uma [pequena contribuição](support:) ajuda a pagar tudo isso: o trabalho da IA, o servidor e o tempo do desenvolvedor.

Saiba mais: [Rodando por conta própria](chapter:offline-and-install#rodando-por-conta-propria)

### O layerling é gratuito? Posso vender o que eu projeto com ele?

O layerling é software livre sob a licença AGPL-3.0, sem conta. A licença trata do programa: quem altera o layerling e o oferece a outras pessoas por uma rede precisa oferecer também o código-fonte. Ela não impõe condições aos modelos que você cria. Fontes e modelos que você importa mantêm as próprias licenças.

Se você quiser apoiar o projeto, uma [pequena doação](support:) ajuda com os custos de servidor e de desenvolvimento. Ela é voluntária, e nada no layerling depende dela.

Saiba mais: [Rodando por conta própria](chapter:offline-and-install#rodando-por-conta-propria)

### Posso usar o layerling com uma turma escolar?

Sim. Em layerling.com ou instalado como app offline, a turma começa sem contas nem login; {{ui:workspace.simpleMode}} (`?mode=simple`) enxuga a barra de opções para alunos mais novos, {{ui:workspace.classicLook}} reproduz a grade e a iluminação do Tinkercad, e arquivos `.lyl` iniciais podem trazer [anotações](chapter:measuring-and-notes#notes) passo a passo e [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Se você hospedar o layerling por conta própria na rede da escola ou em um servidor na nuvem, `LAYERLING_SHARED_PROJECTS_DIR` com `LAYERLING_NEW_DESIGNS_ON_SERVER=always` mantém todos os projetos no servidor, os alunos podem abrir modelos com {{ui:dashboard.openCopy}}, e `LAYERLING_USER_HEADER` atrás de Basic Auth ou do SSO da escola isola cada aluno em `.users/<user>/` no servidor.
Com `LAYERLING_TEACHERS`, os professores indicados ali também veem uma pasta {{ui:shared.studentsFolder}} e abrem o projeto de cada aluno como cópia, sem alterar o arquivo do aluno.

Saiba mais: [Usando o layerling em escolas e turmas](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Como relato um erro ou peço alguma coisa?

{{ui:editor.bugReport}}, no rodapé, salva um ZIP com o projeto e um texto curto sobre a versão, o endereço web e o navegador; não há nada pessoal nele, exceto o endereço web se você usa uma cópia própria. Anexe-o no fórum ou nas discussões do GitHub. Perguntas e pedidos são bem-vindos nos dois lugares.

Saiba mais: [Relatando um erro](chapter:files-and-saving#reporting-a-bug) e [Ajuda e feedback](chapter:offline-and-install#ajuda-e-feedback)

### Onde posso baixar o logotipo do layerling?

O símbolo, o logotipo com o nome para fundos claros e escuros e o ícone do aplicativo estão disponíveis em SVG, PNG transparente e em um único arquivo ZIP na [página de logotipos](/logos.html?lang=pt-br). Fique à vontade para usá-los em vídeos, tutoriais, artigos ou posts em fóruns sobre o layerling. Na mesma página há também banners de perfil, por exemplo para o MakerWorld, e selos “Made in layerling.com” para o canto das fotos dos seus modelos.

Saiba mais: [Ajuda e feedback](chapter:offline-and-install#ajuda-e-feedback)
