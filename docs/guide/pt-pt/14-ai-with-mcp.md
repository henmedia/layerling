---
title: Construir com uma IA (MCP)
summary: Como um assistente de IA como o Antigravity, o Claude ou o Codex cria e altera formas, agrupa-as e tira imagens da vista no teu editor aberto.
---

O layerling inclui um servidor MCP. O MCP é uma norma através da qual um assistente de IA pode utilizar ferramentas noutros programas. Com ele, um cliente de IA como o Antigravity, o Claude ou o Codex vê um separador do editor aberto e trabalha nele: cria formas, altera dimensões, agrupa, corta, arredonda arestas, lê a cena e tira imagens da vista. Tu descreves a peça, a IA constrói-a, acompanhas o processo e podes intervir a qualquer momento.

A ponte entre o cliente de IA e o editor corre **localmente no teu computador**. Tem em atenção, contudo, que aquilo que a IA lê — ou seja, a cena e as imagens da vista — é enviado para o fornecedor do teu cliente de IA, tal como qualquer outra entrada que lá introduzas.

> **Importante:** A ponte MCP existe no servidor de desenvolvimento que inicias tu próprio no teu computador. Em layerling.com e em instalações com alojamento estático está desativada. Uma cópia alojada por ti, como a imagem Docker num NAS, pode ativá-la com um token de acesso; vê "Uma cópia num NAS ou servidor" abaixo.

> **A forma mais fácil: pede à tua IA.** Dá ao teu assistente de IA o endereço deste projeto, `https://github.com/henmedia/layerling`, e escreve: "Quero construir modelos 3D contigo no layerling através do seu servidor MCP. Por favor, configura tudo no meu computador." Ele descarrega e instala o layerling, liga-se ao servidor MCP e avisa-te quando estiver pronto. Isto requer uma IA que consiga trabalhar no teu computador, como o separador Code da aplicação Claude, o Claude Code, o Codex, o Antigravity ou o Grok Build; um chat no navegador não consegue instalar nada. Se não funcionar, segue os passos abaixo.

## Passo a passo para principiantes

Não precisas de saber nada de programação para isto.

**Ou faz tu mesmo, no Windows com a aplicação Claude, em cinco passos:**

**1. Instala o layerling.** Abre o menu Iniciar, escreve `PowerShell` e abre o Windows PowerShell. Copia esta linha, cola-a na janela com um clique do botão direito do rato e prime Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Isto instala o que o layerling precisa, descarrega o layerling para a pasta `layerling` na tua pasta de utilizador (`C:\Users\<o teu nome>\layerling`) e abre-o no teu navegador. Da primeira vez demora alguns minutos.

![Windows PowerShell com a linha colada. Prime Enter e ele começa.](still:ai-quickstart-powershell)

**2. Mantém o layerling em execução.** O layerling funciona enquanto a janela do PowerShell permanecer aberta, e a IA só consegue construir enquanto ele estiver em execução. Da próxima vez, faz duplo clique em "Start layerling" no teu ambiente de trabalho.

**3. Instala a aplicação Claude.** Instala a aplicação Claude para Windows e inicia sessão. O separador Code utilizado no passo seguinte faz parte dos planos pagos do Claude.

**4. Abre a pasta layerling no separador Code.** Na aplicação Claude, muda para Code na parte superior e escolhe a pasta `layerling` na tua pasta de utilizador como pasta de trabalho. O layerling já traz tudo o que o Claude precisa para encontrar as suas ferramentas. Se o Claude perguntar se pode utilizar o servidor MCP "layerling" desta pasta, permite-o.

**5. Diz ao Claude o que construir.** Por exemplo: "Usa as ferramentas do layerling e constrói-me uma caixa redonda, com 60 mm de diâmetro e 40 mm de altura, com uma parede de 2,5 mm." Se não houver nenhum editor aberto, o Claude abre um no teu navegador, constrói a caixa lá passo a passo e tira imagens para verificar o seu trabalho. Tu observas e podes alterar qualquer coisa tu próprio a qualquer momento.

**Num Mac** funciona da mesma forma, com estas alterações. No passo 1, abre a aplicação Terminal (prime Cmd+Espaço, escreve `Terminal` e prime Enter), cola esta linha e prime Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Se faltar o Git ou o Node.js, o script indica-te o que instalar (o macOS oferece o Git numa janela; o Node.js vem como instalador em nodejs.org); depois volta a executar a mesma linha. No passo 2, o atalho no teu ambiente de trabalho também se chama "Start layerling". No passo 3, instala a aplicação Claude para Mac.

> **Dica:** Se algo não funcionar, diz ao Claude o que vês. Ele consegue ler o erro e normalmente resolve-o sozinho. Se nada acontecer no editor, verifica primeiro se o layerling ainda está em execução (passo 2).

## Configuração

Experimenta primeiro a forma mais fácil no início deste capítulo: dá à tua IA o endereço do projeto e deixa-a configurar tudo. Os passos abaixo servem para o fazeres manualmente ou para quando isso não funcionar.

1. Obtém o layerling no [GitHub](https://github.com/henmedia/layerling) e inicia-o na pasta do projeto com `npm run dev`. O Node.js tem de estar instalado. No Windows, a linha de início rápido no README trata disso.
2. Abre um separador do editor, por exemplo `http://127.0.0.1:3000/?editor=1`. Podes deixar isso para a IA: quando nenhum editor está aberto, a primeira ferramenta que precisar de um inicia o teu navegador com um editor e aguarda até que este se ligue. Isso funciona para um layerling no teu próprio computador; uma cópia num NAS ou servidor exige que abras tu o editor. Define `LAYERLING_MCP_OPEN_EDITOR=0` para o servidor MCP para desativar esta opção.
3. Liga o teu cliente de IA ao servidor MCP. O próprio cliente inicia-o com `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Não há nada a instalar: o projeto traz um `.mcp.json` que regista o servidor e a skill em `.claude/skills/layerling-mcp-skill`. Abre a pasta layerling no Claude Code e pede, por exemplo: "Usa as ferramentas MCP do layerling para listar os meus editores abertos e inspecionar a cena."

### Claude Desktop

O Claude Desktop não lê ficheiros de projeto. Introduz o servidor na sua própria configuração. Como modelo, usa `docs/mcp/claude-desktop-config.example.json` no projeto, substituindo o caminho do script pelo caminho absoluto no teu computador. Depois reinicia o Claude Desktop.

### Codex

Copia a skill de `docs/skills/layerling-mcp-skill` para a tua pasta de skills do Codex, introduz o servidor na tua configuração do Codex utilizando `docs/mcp/codex-config.example.toml` e reinicia o Codex.

### Antigravity

O Google Antigravity (a aplicação e o comando `agy` na linha de comandos) encontra por si próprio a skill na pasta do projeto em `.agents/skills/layerling-mcp-skill`. Introduz o servidor na configuração global do Antigravity `~/.gemini/config/mcp_config.json` (na aplicação em Customizations › Installed › MCP Servers), utilizando `docs/mcp/antigravity-config.example.json` como modelo com o caminho absoluto para o script no teu computador; o Antigravity não lê um ficheiro de servidor a partir da pasta do projeto. Depois inicia uma nova conversa e reinicia o Antigravity se as ferramentas não aparecerem. O Gemini CLI deixou de funcionar para contas Google pessoais desde junho de 2026; o Antigravity substitui-o.

### Grok Build

O Grok Build, a ferramenta de linha de comandos da xAI (`grok`), também lê o `.mcp.json` do projeto: inicia-o na pasta layerling e o servidor fica logo disponível. Noutro local qualquer, adiciona-o com `grok mcp add layerling -- node /caminho/para/layerling/scripts/layerling-mcp-server.mjs`, utilizando o caminho absoluto no teu computador. O chat do Grok no site, na sua aplicação ou no X não consegue fazer isto, porque não pode iniciar nada no teu computador. Ainda não testámos o Grok Build nós próprios.

As instruções detalhadas para cada cliente encontram-se no [README no GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Uma cópia num NAS ou servidor

Uma cópia alojada por ti pode permitir que um cliente de IA controle os seus editores abertos através da rede. Isto está desativado por predefinição, porque quem puder controlar a ponte pode ler e alterar os projetos abertos. No servidor, define `LAYERLING_MCP_REMOTE` como `true` e `LAYERLING_MCP_TOKEN` como um segredo de pelo menos 16 carateres (para a imagem Docker em `environment:` do ficheiro compose; não é necessário reconstruir). Abre um separador do editor dessa cópia e mantém-no aberto, e fornece ao cliente MCP o endereço e o mesmo token: `LAYERLING_URL=http://nas:3000` e `LAYERLING_MCP_TOKEN=<o token>`.

Apenas um cliente com o token pode listar ou controlar os editores. As páginas do editor não precisam de token, mas só contam sob um endereço ou nome que apenas a tua própria rede consiga usar (um endereço IP, um nome sem ponto ou um que termine em `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` ou `.localhost`); um domínio real atrás de um proxy inverso vai para `LAYERLING_MCP_ALLOWED_HOSTS`. Usa-o numa rede em que confies e usa HTTPS fora dela. O README tem os detalhes.

## O que a IA pode fazer

A IA trabalha com as mesmas funções que tu, pelo mesmo caminho que a tua operação no editor. Novas funções do layerling recebem logo a sua ação MCP. As ferramentas:

| Ferramenta | O que faz |
| --- | --- |
| `layerling_list_editors` | lista os separadores do editor abertos |
| `layerling_rename_project` | dá um nome ao projeto, tal como o lápis ao lado do nome do projeto |
| `layerling_open_editor` | abre um novo separador do editor no teu navegador predefinido e aguarda até estar ligado (apenas no teu próprio computador) |
| `layerling_read_scene` | lê a cena, a seleção, as unidades e as dimensões exatas de todos os objetos |
| `layerling_list_objects` | lista todos os objetos com dimensões, posição, rotação e id |
| `layerling_select_objects` | seleciona objetos |
| `layerling_hide_others` | oculta tudo exceto a seleção ou os objetos indicados, num único passo de anulação |
| `layerling_delete_objects` | elimina objetos |
| `layerling_move_object` | move um objeto para outro lugar na lista de objetos |
| `layerling_shape_settings` | indica as definições de um ou mais tipos de forma, com unidades e limites; a IA consulta-as antes de as definir |
| `layerling_create_shape` | cria uma forma: caixa, cilindro, texto (também curvo), rosca, engrenagem, corpo de esboço e todas as outras. (com `wheelCompanion`, um pneu vem com a jante que lhe serve, ou uma jante com o seu pneu) |
| `layerling_import_file` | importa um ficheiro tal como a janela de importação faz: um OBJ ou 3MF colorido como um corpo por cor, um 3MF com vários objetos como um corpo por objeto, um corpo que só fica fechado com todas as suas cores juntas como um único corpo pintado |
| `layerling_add_font` | adiciona um tipo de letra próprio para texto a partir de um ficheiro TrueType, OpenType ou WOFF; fica no navegador e um projeto guarda apenas de A a Z, de a a z e as restantes letras que utiliza |
| `layerling_list_fonts` | lista os tipos de letra integrados e os tipos de letra próprios, com id e nome |
| `layerling_import_mesh` | traz uma malha de triângulos para o projeto |
| `layerling_update_object` | altera dimensões, posição, cor, nome, sólido ou furo e tudo o resto que compõe a forma, incluindo o rebordo das letras de um texto; a pasta na lista de objetos |
| `layerling_align_objects` | alinha objetos entre si |
| `layerling_scale_objects` | redimensiona objetos por uma percentagem, em conjunto ou cada um no seu lugar, ou para uma escala de modelo como 1:87 |
| `layerling_lay_flat` | pousa um objeto com uma face assente na base |
| `layerling_place_on_face` | pousa objetos numa face de outro objeto, também em faces inclinadas, como a tecla C |
| `layerling_perforate_face` | corta um padrão de furos numa face plana ou à volta da parede de um cilindro, tubo ou furo; os furos mantêm-se como furos agrupados com o corpo |
| `layerling_thread_insert` | faz o furo para um inserto roscado termofixado (M2 a M8, 1/4-20 ou a tua própria medida) numa face plana ou na parede exterior de um cilindro ou tubo, depois de verificar se a parede ao lado do furo e a profundidade atrás dele são suficientes; o furo mantém-se como um furo agrupado com o corpo; `spots` faz vários de uma vez, em fila, em círculo, ao longo do bordo, nos cantos ou à volta de uma parede, e o mesmo noutro lado |
| `layerling_magnet_pocket` | corta uma cavidade para um íman redondo (2 × 1 a 12 × 3 mm ou a tua própria medida) com um poço de cola mais estreito por baixo numa face plana ou na parede exterior de um cilindro ou tubo, após a mesma verificação, e a mesma cavidade virada para ela na peça que aí encontra a face; cada uma mantém-se como um furo agrupado com a respetiva peça; `spots` faz vários de uma vez, como no inserto roscado |
| `layerling_drilling_jig` | cria um gabarito de furação impresso para uma face: furos de guia nos pontos que distribuíres ou nos furos redondos que a face já tem, para M2 a M8, parafusos em polegadas e para madeira ou a tua própria broca, com batentes, um pino ou um aro que o posicionam e, se quiseres, espaço para casquilhos de aço; numa parede redonda, uma sela ou uma manga. O corpo não muda |
| `layerling_sweep_sketch` | extrude uma secção transversal retangular ou redonda ao longo de um percurso de pontos como um único corpo exato; um percurso fechado cria um anel |
| `layerling_push_face` | puxa uma face plana para fora ou corta nela uma cavidade, ou em várias faces de um corpo de uma só vez (`targetFaces`), com um recuo a partir da aresta e um raio de canto; a nova parte é um corpo de esboço agrupado com o corpo, ou um corpo livre próprio com `separate` |
| `layerling_paint` | pinta partes de um corpo em cores próprias para imprimir a várias cores (Paint): preenche uma face até às suas arestas vivas, uma mancha redonda, um traço de pincel ao longo de um caminho, uma faixa horizontal a uma altura, um laço desenhado numa vista plana ou preenche pequenos espaços soltos; apaga, limpa; guarda com o corpo e grava num 3MF como faces pintadas; substitui uma cor por outra em todo o lado; suaviza os limites entre as cores e espelha um traço no outro lado do corpo |
| `layerling_support_rib` | ergue uma nervura de suporte fina sob a face inferior de uma peça impressa inclinada sobre uma aresta, com pontes da altura de uma camada (Support rib) |
| `layerling_stencil_bridges` | segura as partes de uma placa com texto vazado que cairiam, com pontes agrupadas com a placa, com a largura e altura definidas (Stencil bridges) |
| `layerling_mate_faces` | encosta uma face de um objeto contra uma face de outro, face com face ou alinhadas ao mesmo nível, coloca duas faces redondas num mesmo eixo ou move um ponto (ou até três pares de pontos) para pontos de destino |
| `layerling_open_group` | abre um grupo para que as suas partes possam ser alteradas uma a uma, também um grupo dentro de outro já aberto |
| `layerling_close_group` | volta a fechá-lo ("Concluído") ou cancela |
| `layerling_add_to_group` | coloca objetos soltos num grupo sem o abrir |
| `layerling_take_out_of_group` | retira uma parte de um grupo sem o abrir |
| `layerling_group_objects` | agrupa objetos |
| `layerling_ungroup_objects` | desagrupa grupos |
| `layerling_boolean_cut` | corta sólidos com furos |
| `layerling_intersect_objects` | mantém apenas o que os objetos têm em comum (Intersection) |
| `layerling_hull_objects` | envolve os objetos num único corpo convexo, como se estivessem embalados a vácuo (Hull) |
| `layerling_blend_objects` | faz os objetos passarem suavemente de um para o outro, com um preenchimento arredondado (Fundir) |
| `layerling_make_adapter` | cria um adaptador entre dois corpos: um novo corpo da extremidade de um até à extremidade do outro, maciço ou com uma passagem (Adaptador) |
| `layerling_cookie_cutter` | cria um cortador de bolachas a partir dos objetos: uma parede com rebordo cortante e uma aba à volta do contorno espelhado (Cookie cutter); ou um cortador aberto com placa de carimbo separada e pega (`stamp: true`) |
| `layerling_flexi_joints` | corta um corpo plano em elos com articulações impressas no local que oscilam para os lados ou dobram para cima e para baixo (Flexi joints) |
| `layerling_jigsaw_puzzle` | corta um corpo plano com qualquer contorno em peças de puzzle, com as suas cores e partes em relevo e, se desejado, com tabuleiro e números no verso (Puzzle) |
| `layerling_make_lid` | faz uma tampa para um corpo aberto em cima: encaixada por dentro, por cima ou plana, com o ajuste que escolheres e ímanes se quiseres (Lid) |
| `layerling_make_mold` | faz um molde ou uma matriz a partir de um modelo mestre: um molde de duas partes para vazar (também em quatro partes, vazado pela junta, com furo para pavio), uma caixa de vazamento em silicone, um molde de pele em silicone com a sua concha, um molde de núcleo para um recipiente, duas caixas para vazar as metades de um molde, um molde de gesso em peças para enchimento com barbotina com caixas impressas para as vazar, um molde aberto, ou um cunho e matriz para chapa; responde com o que deves misturar (Mold & die) |
| `layerling_bar_between_points` | cria uma barra entre dois pontos, um cilindro com um diâmetro e um comprimento que passa além de cada ponto (Barra ao longo de uma medição) |
| `layerling_make_cable_channel` | abre um canal redondo para um cabo através de um corpo, de uma entrada até uma saída, encontrando o caminho por si próprio com curvas suaves (Cable channel) |
| `layerling_loft_sketches` | une de 2 a 12 sólidos de esboço numa transição, reta de um contorno ao seguinte ou suave através de todos (Loft sketches) |
| `layerling_separate_parts` | separa uma forma nas suas partes soltas, um corpo de esboço num corpo por contorno |
| `layerling_split_objects` | corta sólidos ou furos em dois com um plano |
| `layerling_list_edges` | lista as arestas CAD reais de um objeto |
| `layerling_apply_edge_treatment` | chanfra ou arredonda as arestas escolhidas |
| `layerling_change_edge_treatment` | dá outra medida a um chanfro ou arredondamento que o corpo já tem; os mais recentes voltam a ser aplicados |
| `layerling_add_moulding` | coloca uma cornija, um rodapé ou um caixilho ao longo das arestas escolhidas, como um corpo próprio |
| `layerling_hollow_object` | cria uma cavidade num corpo com uma parede uniforme |
| `layerling_cut_out` | corta um ou mais sólidos noutro para que encaixem: as peças mantêm-se (`partId` ou `partIds`), e cópias aumentadas pela folga são subtraídas do outro corpo; com `keepBoth` (para uma peça), a peça serve de forma de corte e o corpo é cortado em duas peças no local; `removeLoose` remove também peças soltas deixadas dentro de um cortador oco |
| `layerling_punch` | perfura o contorno de um sólido, visto ao longo de x, y ou z, de lado a lado noutro ou até `depth` mm; o punção mantém-se e não precisa de lhe tocar; em cortes passantes, `removeLoose` remove núcleos soltos deixados dentro de um contorno oco |
| `layerling_break_bricks` | parte uma parede de tijolos soltos onde outro sólido a cobre, até ficar em ruína |
| `layerling_offset_object` | cria a folga de um encaixe por pressão: aumenta ou reduz um sólido, ou adiciona a cópia aumentada como um furo, ou move apenas os lados |
| `layerling_list_faces` | lista as faces de um corpo exato |
| `layerling_delete_faces` | elimina faces e fecha a abertura |
| `layerling_array_objects` | multiplica em linha, em grelha ou em círculo |
| `layerling_bundle_objects` | reúne objetos como Ctrl+B: movem-se em conjunto, mantêm a cor e o tipo e saem em separado numa exportação |
| `layerling_layer_text` | transforma um texto numa pilha de camadas para impressão multicolorida (letras, rebordos mais largos, uma placa sem furos) ou volta a construir uma pilha, com furo para porta-chaves, os cantos por camada e um rebordo de letra arredondado ou chanfrado; com uma lista de nomes, uma etiqueta por nome; `flush` afunda as camadas na inferior para que todas as cores terminem numa única face plana (true, false ou uma profundidade de 0,2 a 5 mm) |
| `layerling_text_block` | cria um bloco de texto: um texto torna-se a primeira de várias linhas, cada uma um texto próprio por baixo da anterior, alinhado à esquerda, centrado ou à direita, cada linha do mesmo tamanho ou mais pequena |
| `layerling_layer_icon` | transforma um ícone SVG (o texto do ficheiro, ou um corpo de esboço extrudido) numa etiqueta com ícone em camadas para impressão multicolorida — o ícone, rebordos mais largos, uma placa sem furos — ou volta a construir uma com nova largura ou camadas; com uma contagem, preenche a base com cópias; `flush` afunda as camadas na inferior para que todas as cores terminem numa única face plana (true, false ou uma profundidade de 0,2 a 5 mm) |
| `layerling_create_qr_code` | cria um código QR a partir de um texto ou endereço web, como {{ui:shape.qrCode}} na biblioteca de formas — apenas o código, em relevo numa placa ou gravado, com correção de erros, largura, altura, zona silenciosa e como furo se pedido; avisa quando um módulo fica abaixo de 0,8 mm |
| `layerling_create_light_letters` | cria as peças de um letreiro luminoso, como {{ui:shape.lightLetters}} na biblioteca de formas — a partir de um texto em qualquer tipo de letra, de um desenho SVG ou do contorno de um sólido, com altura das letras, profundidade, tampa, fita LED, aberturas para o cabo, furos para pendurar e uma barra ou placa; diz que letras são demasiado estreitas para a fita e a partir de que altura esta cabe, e volta a criar um letreiro quando recebe o seu ID; com `form` "channel", faz em vez disso canais abertos para um tubo LED e lista os pedaços a cortar |
| `layerling_create_tool_insert` | cria um tabuleiro com cavidades ajustadas às ferramentas, como {{ui:shape.toolInsert}} na biblioteca de formas - a partir de uma fotografia das ferramentas sobre uma folha de papel (A4, Letter e outros tamanhos, ou com os cantos da folha indicados) ou de um desenho SVG, com o espaço à volta das ferramentas, a profundidade das cavidades, o fundo, os rebaixos para os dedos, e como bloco para uma caixa ou gaveta ou como caixa Gridfinity |
| `layerling_create_sbc_board` | coloca uma placa SBC nas dimensões reais, como {{ui:shape.sbcBoard}} na biblioteca de formas — 27 placas incluindo Raspberry Pi, Pico, Arduino, ESP32 e BIGTREETECH Pi, com os respetivos furos e conectores, a folga à volta dos conectores da extremidade, a posição e como furo para cortar uma caixa |
| `layerling_create_fan` | coloca uma ventoinha nas dimensões reais, como {{ui:shape.fan}} na biblioteca de formas — 16 sopradores radiais e ventoinhas axiais (como a turbina 5015 ou a ventoinha axial 30 × 10); a entrada, a saída e os furos dos parafusos podem prolongar-se para cortar através de uma parede |
| `layerling_create_stepper_motor` | coloca um motor de passo nas dimensões reais, como {{ui:shape.stepperMotor}} na biblioteca de formas — NEMA 17 com um corpo de 20, 34, 40, 48 ou 60 mm; o ressalto de centragem, os furos dos parafusos e o conector podem prolongar-se para cortar através de uma parede |
| `layerling_create_linear_rail` | coloca uma calha linear à escala real, como {{ui:shape.linearRail}} na biblioteca de formas - MGN9 ou MGN12, com 50 a 1500 mm de comprimento; como forma de corte, abre o alojamento e os furos dos parafusos |
| `layerling_create_linear_carriage` | coloca o carro de uma calha dessas - MGN9C, MGN9H, MGN12C ou MGN12H; com `rail`, fica nessa calha e desliza ao longo dela |
| `layerling_create_folding_handle` | coloca uma pega dobrável de transporte, como {{ui:shape.foldingHandle}} na biblioteca de formas: impressa no local com as suas patilhas e pinos, numa face ou embutida num tabuleiro próprio |
| `layerling_create_french_cleat` | coloca um French cleat, como {{ui:shape.frenchCleat}} na biblioteca de formas: uma ripa para a parede, uma para o objeto ou ambas, com bisel e furos de parafuso escareados |
| `layerling_create_energy_chain` | coloca uma calha porta-cabos, como {{ui:shape.energyChain}} na biblioteca de formas: os elos em espiral impressos numa só peça, 10 × 15 ou 15 × 20, com terminais e portas se pretendido |
| `layerling_create_drawer_cabinet` | coloca um armário de gavetas, como {{ui:shape.drawerCabinet}} na biblioteca de formas: paredes planas que encaixam e uma gaveta à medida, ou tudo montado para ver |
| `layerling_reference_image` | adiciona uma imagem de referência a partir de uma imagem, tal como {{ui:import.referenceImage}} faz, ou move, roda, calibra (dois pontos da imagem e a sua distância real), atenua ou bloqueia uma — um guia que nunca é exportado nem impresso; `trace` transforma a sua parte escura ou clara num corpo de esboço assente nela; com `paint` pinta a imagem nos sólidos |
| `layerling_measure_section` | mede num plano de corte entre dois pontos que se encaixam ao contorno — espessura de parede, folgas, encaixes |
| `layerling_show_overhangs` | ativa ou desativa o sombreado de saliências, define o ângulo e indica para cada corpo a área que precisaria de suportes |
| `layerling_estimate_print` | estima o volume, o peso e o filamento para a seleção ou para todo o projeto: para um corpo sólido e como estimativa aproximada com paredes e preenchimento, como a janela de exportação |
| `layerling_check_clearance` | verifica antes de imprimir quais as partes que se sobrepõem, se tocam ou ficam mais próximas do que uma folga mínima (Check clearance), incluindo as partes separadas de um mesmo objeto, e quanto espaço tem de lado uma tampa fechada |
| `layerling_fit_piece` | recorta de duas peças o sítio onde uma entra na outra, como duas peças pequenas para imprimir antes (Criar peça de teste) |
| `layerling_printer_play` | lê, define ou limpa a folga da impressora ({{ui:workspace.printerPlay}} nas definições) e coloca o teste de encaixe que a mede |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | verifica antes de imprimir o que correria mal: paredes demasiado finas para o bico, partes flutuantes, pouco contacto com a base, saliências e malhas abertas (Print check) |
| `layerling_check_layers` | corta a impressão em camadas e lista o que correria mal camada a camada: saliências, zonas sem suporte, pontes, paredes finas, pequenas ilhas, uma parte dentro da base (Print analysis) |
| `layerling_final_check` | o último passo antes de a IA dizer que um projeto está pronto: executa as três verificações (folga, impressão, camadas) em cada objeto visível, compara as medidas pedidas e indica o que está errado, o que falta decidir e o que não foi verificado |
| `layerling_split_bolt` | divide um parafuso ou haste roscada longitudinalmente pelo seu eixo e pousa ambas as metades nas respetivas faces de corte para impressão, opcionalmente com pinos de centragem |
| `layerling_add_reference_points` | marca pontos de referência — no centro, cantos ou meios das arestas dos objetos, ou em posições exatas — aos quais as formas se encaixam |
| `layerling_list_reference_points` | lista os pontos de referência com os respetivos ids e posições |
| `layerling_remove_reference_points` | elimina pontos de referência por id, ou todos eles |
| `layerling_add_guide_lines` | adiciona linhas guia tracejadas paralelas às arestas da face superior (com deslocamento em mm) ou entre coordenadas exatas |
| `layerling_list_guide_lines` | lista as linhas guia com os seus ids e extremidades |
| `layerling_remove_guide_lines` | elimina linhas guia por id ou todas de uma vez |
| `layerling_list_notes` | lê as notas do utilizador com o respetivo texto, o corpo a que cada uma está fixada e se é um pedido para a IA |
| `layerling_wait_for_notes` | aguarda até marcares {{ui:note.forAi}} numa nota e entrega o pedido de imediato |
| `layerling_add_note` | coloca uma nota no modelo, fixada a um objeto ou solta na base |
| `layerling_update_note` | altera uma nota ou responde-lhe; uma resposta fecha o pedido |
| `layerling_remove_notes` | elimina notas por id |
| `layerling_inspect_errors` | mostra a última mensagem e o último erro, bem como as mensagens e os erros da sessão |
| `layerling_wrap_around_cylinder` | envolve um corpo pousado na horizontal, um SVG ou texto por exemplo, à volta de um cilindro, para fora ou para dentro como uma gravação; com `ids`, vários corpos em conjunto à volta do mesmo eixo |
| `layerling_take_rotation_as_zero` | assume a posição atual de uma malha rodada como zero: o corpo fica onde está, os seus ângulos passam a 0; um grupo simples volta a ser agrupado onde se encontra, mantendo as suas partes as respetivas medidas; com `point` e `normal` de uma face plana, alinha a moldura por essa face sem mover o corpo (também a 0°) |
| `layerling_texture_surface` | aplica uma textura de superfície a um corpo: ranhuras, recartilhado, favo de mel ou saliências, para aderência ou aspeto, e altera-a ou remove-a mais tarde |
| `layerling_simplify_mesh` | reduz a contagem de triângulos de uma malha importada, para uma percentagem ou para um número de triângulos |
| `layerling_make_exact` | transforma uma malha importada num corpo CAD exato: planos, cilindros, cones, esferas e toros tornam-se faces reais, para que as arestas arredondem com perfeição e o formato STEP as transporte |
| `layerling_save_custom_shape` | guarda corpos como uma forma personalizada, no servidor ou no navegador, para os inserir noutros projetos |
| `layerling_new_design_from_selection` | cria um novo projeto apenas com os corpos selecionados (ou `ids`), mantendo a vista atual; o parâmetro opcional `remove: true` remove os corpos copiados do projeto aberto num passo de anulação após guardar |
| `layerling_list_custom_shapes` | lista as formas personalizadas no servidor e no navegador |
| `layerling_insert_custom_shape` | insere uma forma personalizada no projeto aberto, num ponto x/z se quiseres |
| `layerling_delete_custom_shape` | remove uma forma personalizada; os corpos já inseridos mantêm-se |
| `layerling_show_workplane` | oculta e mostra a base com a sua grelha, para uma imagem da parte inferior por exemplo (apenas a vista) |
| `layerling_focus_mode` | ativa e desativa o modo de foco: oculta a barra de título e o rodapé para dar mais espaço (apenas a moldura do editor) |
| `layerling_view_mode` | liga e desliga a pré-visualização (barras e painéis desaparecem, o plano de trabalho fica) ou a apresentação (só o modelo, ecrã inteiro); guarda uma volta como vídeo ou GIF animado; dá à apresentação um fundo próprio; mostra um texto ao lado do modelo; afasta as peças numa vista explodida |
| `layerling_detail_level` | lê ou define o nível de detalhe do editor ou do esboço: quantos auxiliares são desenhados à volta do modelo (apenas a vista) |
| `layerling_set_section_view` | corta a vista ao longo de um plano para espreitar lá para dentro (apenas a vista, nada é cortado na realidade) |
| `layerling_measurements` | mostra ou oculta as medidas da fita métrica e lista-as com os respetivos comprimentos, oculta ou mostra as medidas à volta da seleção como [[Q]] e escreve um comprimento para uma delas, o que move o corpo na sua extremidade tal como clicar no respetivo número |
| `layerling_measure_angle` | mede um ângulo como o transferidor: no vértice de três pontos, entre duas faces planas ou de uma linha em relação aos eixos, e mostra-o na vista |
| `layerling_saved_view` | guarda a vista atual na tecla 7, 8, 9 ou 0 e regressa a ela, como Shift+tecla e a tecla (apenas a vista); também define a vista inicial de novos projetos; com frame, aproxima ou afasta a vista até os objetos indicados, ou todos os visíveis, a preencherem, como F |
| `layerling_build_plates` | lista, adiciona, dá nome, ordena e remove as bases de impressão, move objetos para uma base e organiza-os nas bases, tal como a barra das bases |
| `layerling_clear_history` | elimina definitivamente todos os passos de anulação, como o botão "Eliminar histórico" da vista Histórico; requer `confirm: true` |
| `layerling_delete_history_steps` | elimina definitivamente estados individuais do histórico, nunca o atual, como o caixote do lixo ao lado de um passo na lista da vista Histórico; requer `steps` e `confirm: true` |
| `layerling_list_backups` | lista as cópias de segurança automáticas (Versões anteriores) do projeto aberto ou, com `all: true`, de todos os projetos neste navegador |
| `layerling_open_backup` | abre uma cópia de segurança pelo seu `id` como um novo projeto, nunca ligado ao ficheiro original |
| `layerling_set_history_view` | consulta um estado anterior do projeto, como a vista Histórico (o projeto real mantém-se intacto; as ferramentas de alteração devolvem um erro até ser fechada) |
| `layerling_restore_from_history` | traz objetos (também partes dentro de grupos) de um estado anterior de volta para o projeto como cópias, tal como "Trazer para o projeto" na vista Histórico — um único passo que Anular reverte |
| `layerling_export_section_svg` | devolve os contornos num plano de corte como um SVG à escala 1:1, a partir dos mesmos corpos que a exportação |
| `layerling_sketch_from_section` | cria um esboço a partir dos contornos num plano de corte, assente no corte: aberto no editor para alterar, ou transformado de imediato num corpo com uma altura indicada |
| `layerling_sketch_from_face` | cria um esboço a partir do contorno de um lado plano de um objeto, furos incluídos, assente nesse lado: aberto no editor para alterar, ou transformado de imediato num corpo com uma altura indicada |
| `layerling_sketch_from_outline` | cria um esboço a partir do contorno de objetos inteiros vistos diretamente sobre o plano de trabalho atual, assente nele: aberto no editor para alterar, ou transformado de imediato num corpo com uma altura indicada |
| `layerling_export_drawing` | cria o desenho técnico da exportação "2D": três vistas à escala 1:1 numa folha ISO com medidas gerais e uma tabela dos furos redondos, como texto SVG ou PDF |
| `layerling_export_mesh` | grava o ficheiro da janela de exportação como STL, 3MF, OBJ, STEP, SVG (vista superior, projeção na base, arestas visíveis ou a vista atual em linhas) ou DXF para corte a laser, a partir dos mesmos corpos; num caminho neste computador ou em base64; um ficheiro existente só é substituído com `overwrite` |
| `layerling_save_project` | guarda todo o projeto editável como um ficheiro .lyl num caminho do computador onde o servidor MCP corre, sem caixa de diálogo; um ficheiro existente só é substituído com `overwrite`, é gravado através de um ficheiro temporário e o destino de Ctrl+S no editor mantém-se tal como está |
| `layerling_open_project` | abre um ficheiro .lyl guardado a partir de um caminho do computador onde o servidor MCP corre como um novo projeto, tal como quando abres o ficheiro manualmente; o novo projeto não fica ligado ao ficheiro, pelo que as alterações são gravadas de volta com `layerling_save_project` para o mesmo caminho com `overwrite` |
| `layerling_list_attachments` | lista os ficheiros anexados ao projeto (nome, tipo, tamanho), tal como o painel Anexos os mostra |
| `layerling_get_attachment` | lê um ficheiro anexado, os respetivos bytes em base64, como Transferir no painel faz |
| `layerling_add_attachment` | anexa um ficheiro fornecido em base64, com as verificações do painel; um nome já anexado só é substituído com `replace` |
| `layerling_rename_attachment` | dá outro nome a um ficheiro anexado; o seu conteúdo mantém-se |
| `layerling_remove_attachment` | remove definitivamente um ficheiro anexado; requer `confirm: true` |
| `layerling_set_workplane` | coloca o plano de trabalho num lado de um corpo ou de volta na base, e oculta-o ou mostra-o |
| `layerling_capture_image` | tira uma imagem da vista: frente, cima, lado, em diagonal a partir de um canto e mais |

Isso permite que a IA se verifique a si própria: cria algo, tira uma imagem, observa e melhora.

## Um exemplo

Tu dizes: "Constrói-me uma caixa redonda com 60 mm de diâmetro, 40 mm de altura e parede de 2,5 mm, aberta em cima, mais uma tampa plana com 'Chá' escrito em arco." A IA cria os cilindros, cria uma cavidade num deles, coloca o texto curvo na tampa e tira imagens no final para ver se encaixa.

> **Dica:** Dá à IA dimensões concretas e diz-lhe para que serve a peça ("suporte para um varão de 12 mm, compatível com uma Bambu Lab A1"). Assim ela toma decisões mais sensatas. E acompanha a construção: podes intervir a qualquer momento, porque é o mesmo editor.
