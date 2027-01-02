---
title: Construindo com uma IA (MCP)
summary: Como um assistente de IA como o Antigravity, o Claude ou o Codex cria e altera formas, as agrupa e tira fotos da vista no seu editor aberto.
---

layerling vem com um servidor MCP. MCP é um padrão pelo qual um assistente de IA consegue usar ferramentas em outros programas. Com ele, um cliente de IA como o Antigravity, o Claude ou o Codex vê uma aba aberta do editor e trabalha nela: cria formas, altera dimensões, agrupa, corta, arredonda arestas, lê a cena e tira fotos da vista. Você descreve a peça, a IA constrói, você acompanha e pode interferir a qualquer momento.

A ponte entre o cliente de IA e o editor roda **localmente no seu computador**. Tenha em mente, porém: o que a IA lê – ou seja, a cena e as fotos da vista – vai para o fornecedor do seu cliente de IA, como qualquer outra entrada enviada lá.

> **Importante:** A ponte MCP existe no servidor de desenvolvimento que você mesmo inicia no seu computador. Em layerling.com e em instalações com hospedagem estática ela fica desligada. Uma cópia hospedada por você, como a imagem Docker em um NAS, pode ativá-la com um token de acesso; veja "Uma cópia em um NAS ou servidor" abaixo.

> **O jeito mais fácil: peça para a sua IA.** Dê ao seu assistente de IA o endereço deste projeto, `https://github.com/henmedia/layerling`, e escreva: "Quero construir modelos 3D com você no layerling pelo servidor MCP dele. Por favor, configure tudo no meu computador." Ele baixa e instala o layerling, conecta-se ao servidor MCP e avisa quando estiver pronto. Isso exige uma IA que consiga trabalhar no seu computador, como a aba Code do app Claude, o Claude Code, o Codex, o Antigravity ou o Grok Build; um chat no navegador não consegue instalar nada. Se não funcionar, siga os passos abaixo.

## Passo a passo para iniciantes

Você não precisa saber nada de programação para isso.

**Ou faça você mesmo, no Windows com o app Claude, em cinco passos:**

**1. Instale o layerling.** Abra o menu Iniciar, digite `PowerShell` e abra o Windows PowerShell. Copie esta linha, cole-a na janela com um clique direito e pressione Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Ela instala o que o layerling precisa, baixa o layerling para a pasta `layerling` dentro da sua pasta de usuário (`C:\Users\<seu nome>\layerling`) e o abre no seu navegador. Na primeira vez, isso leva alguns minutos.

![Windows PowerShell com a linha colada. Pressione Enter e ele começa.](still:ai-quickstart-powershell)

**2. Mantenha o layerling rodando.** O layerling continua rodando enquanto a janela do PowerShell ficar aberta, e a IA só consegue construir enquanto ele estiver rodando. Da próxima vez, dê um clique duplo em "Start layerling" na sua área de trabalho.

**3. Instale o app Claude.** Instale o app Claude para Windows e faça login. A aba Code usada no passo seguinte faz parte dos planos pagos do Claude.

**4. Abra a pasta layerling na aba Code.** No app Claude, mude para Code no topo e escolha a pasta `layerling` na sua pasta de usuário como a pasta de trabalho. O layerling já traz tudo de que o Claude precisa para encontrar as ferramentas dele. Se o Claude perguntar se pode usar o servidor MCP "layerling" desta pasta, permita.

**5. Diga ao Claude o que construir.** Por exemplo: "Use as ferramentas do layerling e construa para mim uma caixa redonda, com 60 mm de diâmetro e 40 mm de altura, com parede de 2,5 mm." Se nenhum editor estiver aberto, o Claude abre um no seu navegador, constrói a caixa lá passo a passo e tira fotos para conferir o resultado. Você acompanha e pode alterar qualquer coisa por conta própria a qualquer momento.

**No Mac**, funciona do mesmo jeito, com estas diferenças. No passo 1, abra o aplicativo Terminal (pressione Cmd+Espaço, digite `Terminal` e pressione Enter), cole esta linha e pressione Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Se faltar o Git ou o Node.js, ele diz o que instalar (o macOS oferece o Git em uma janela, e o Node.js vem como instalador em nodejs.org); depois, execute a mesma linha de novo. No passo 2, o atalho na sua área de trabalho também se chama "Start layerling". No passo 3, instale o app Claude para Mac.

> **Dica:** Se algo não funcionar, diga ao Claude o que você está vendo. Ele consegue ler o erro e normalmente o corrige sozinho. Se nada acontecer no editor, verifique primeiro se o layerling ainda está rodando (passo 2).

## Configuração

Tente primeiro o jeito mais fácil no início deste capítulo: dê à sua IA o endereço do projeto e deixe que ela configure tudo. Os passos abaixo são para fazer manualmente, ou para quando isso não funcionar.

1. Baixe o layerling no [GitHub](https://github.com/henmedia/layerling) e inicie-o na pasta do projeto com `npm run dev`. O Node.js precisa estar instalado. No Windows, a linha de início rápido no README cuida disso.
2. Abra uma aba do editor, por exemplo `http://127.0.0.1:3000/?editor=1`. Você pode deixar isso por conta da IA: quando nenhum editor está aberto, a primeira ferramenta que precisa de um abre o seu navegador com um editor e espera até ele se conectar. Isso funciona para um layerling no seu próprio computador; numa cópia em um NAS ou servidor, é você quem precisa abrir o editor. Defina `LAYERLING_MCP_OPEN_EDITOR=0` para o servidor MCP desativar essa abertura automática.
3. Conecte o seu cliente de IA ao servidor MCP. O próprio cliente o inicia com `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Não há nada para instalar: o projeto já traz um `.mcp.json` que registra o servidor, e a skill em `.claude/skills/layerling-mcp-skill`. Abra a pasta do layerling no Claude Code e peça, por exemplo: "Use as ferramentas MCP do layerling para listar meus editores abertos e inspecionar a cena."

### Claude Desktop

O Claude Desktop não lê arquivos do projeto. Registre o servidor na própria configuração dele. Como modelo, use `docs/mcp/claude-desktop-config.example.json` no projeto, substituindo o caminho do script pelo caminho absoluto no seu computador. Depois, reinicie o Claude Desktop.

### Codex

Copie a skill de `docs/skills/layerling-mcp-skill` para a sua pasta de skills do Codex, adicione o servidor na sua configuração do Codex usando `docs/mcp/codex-config.example.toml` e reinicie o Codex.

### Antigravity

O Google Antigravity (o app e o `agy` na linha de comando) encontra sozinho a skill na pasta do projeto em `.agents/skills/layerling-mcp-skill`. Registre o servidor na configuração global do Antigravity `~/.gemini/config/mcp_config.json` (no app em Customizations › Installed › MCP Servers), usando `docs/mcp/antigravity-config.example.json` como modelo com o caminho absoluto para o script no seu computador; o Antigravity não lê um arquivo de servidor da pasta do projeto. Depois, inicie uma nova conversa e reinicie o Antigravity se as ferramentas não aparecerem. O Gemini CLI não funciona mais para contas pessoais do Google desde junho de 2026; o Antigravity o substitui.

### Grok Build

O Grok Build, a ferramenta de linha de comando da xAI (`grok`), também lê o `.mcp.json` do projeto: inicie-o na pasta do layerling e o servidor já estará lá. Em qualquer outro lugar, adicione-o com `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, usando o caminho absoluto no seu computador. O chat do Grok no site, no app ou no X não consegue fazer isso, porque não pode iniciar nada no seu computador. Ainda não testamos o Grok Build nós mesmos.

As instruções detalhadas para cada cliente estão no [README no GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Uma cópia em um NAS ou servidor

Uma cópia hospedada por você pode permitir que um cliente de IA controle os editores abertos dela pela rede. Isso vem desligado por padrão, porque quem controla a ponte consegue ler e alterar os projetos abertos. No servidor, defina `LAYERLING_MCP_REMOTE` como `true` e `LAYERLING_MCP_TOKEN` como um segredo de pelo menos 16 caracteres (na imagem Docker, em `environment:` do arquivo compose; não precisa reconstruir a imagem). Abra uma aba do editor dessa cópia e mantenha-a aberta, e informe ao cliente MCP o endereço e o mesmo token: `LAYERLING_URL=http://nas:3000` e `LAYERLING_MCP_TOKEN=<o token>`.

Só um cliente com o token consegue listar ou controlar os editores. As páginas do editor não precisam do token, mas só contam sob um endereço ou nome que apenas a sua própria rede consegue usar (um endereço IP, um nome sem ponto ou um que termine em `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` ou `.localhost`); um domínio real atrás de um proxy reverso vai em `LAYERLING_MCP_ALLOWED_HOSTS`. Use-o em uma rede em que você confia, e com HTTPS fora dela. O README traz os detalhes.

## O que a IA pode fazer

A IA trabalha com as mesmas funções que você, pelo mesmo caminho da sua operação no editor. Novas funções do layerling recebem sua ação MCP na hora. As ferramentas:

| Ferramenta | O que faz |
| --- | --- |
| `layerling_list_editors` | lista as abas abertas do editor |
| `layerling_rename_project` | dá um nome ao projeto, como o lápis ao lado do nome do projeto |
| `layerling_open_editor` | abre uma nova aba do editor no seu navegador padrão e espera até ela se conectar (somente no seu próprio computador) |
| `layerling_read_scene` | lê a cena, a seleção, as unidades e as dimensões exatas de todos os objetos |
| `layerling_list_objects` | lista todos os objetos com dimensões, posição, rotação e id |
| `layerling_select_objects` | seleciona objetos |
| `layerling_hide_others` | oculta tudo exceto a seleção ou os objetos indicados, em um único passo de desfazer |
| `layerling_delete_objects` | exclui objetos |
| `layerling_move_object` | move um objeto para outro lugar na lista de objetos |
| `layerling_shape_settings` | informa as configurações de um ou mais tipos de forma, com unidades e limites; a IA as consulta antes de defini-las |
| `layerling_create_shape` | cria uma forma: caixa, cilindro, texto (também curvado), rosca, engrenagem, sólido de esboço e todas as outras. (com `wheelCompanion`, um pneu vem com a roda que serve nele, ou uma roda com o pneu dela) |
| `layerling_import_file` | importa um arquivo como faz a janela de importação: um OBJ ou 3MF colorido como um corpo por cor, um 3MF com vários objetos como um corpo por objeto, um corpo que só fica fechado com todas as suas cores juntas como um único corpo pintado |
| `layerling_add_font` | adiciona uma fonte própria para texto a partir de um arquivo TrueType, OpenType ou WOFF; ela fica no navegador, e um projeto guarda apenas as letras que usa |
| `layerling_list_fonts` | lista as fontes embutidas e as suas próprias fontes, com id e nome |
| `layerling_import_mesh` | traz uma malha de triângulos para o projeto |
| `layerling_update_object` | altera dimensões, posição, cor, nome, sólido ou buraco e tudo o mais que compõe a forma, incluindo a borda das letras de um texto; a pasta na lista de objetos |
| `layerling_align_objects` | alinha objetos entre si |
| `layerling_scale_objects` | redimensiona objetos por uma porcentagem, juntos ou cada um no lugar, ou para uma escala de modelo como 1:87 |
| `layerling_lay_flat` | deita um objeto com uma face sobre a mesa de impressão |
| `layerling_place_on_face` | apoia objetos sobre uma face de outro, inclusive faces inclinadas, como a tecla C |
| `layerling_perforate_face` | abre um padrão de furos em uma face plana ou em volta da parede de um cilindro, tubo ou furo; os furos ficam como buracos agrupados com o corpo |
| `layerling_thread_insert` | faz o furo para um inserto roscado térmico (M2 a M8, 1/4-20 ou no seu próprio tamanho) em uma face plana ou na parede externa de um cilindro ou tubo, depois de verificar se a parede ao lado do furo e a profundidade atrás dele são suficientes; o furo fica como um buraco agrupado com o corpo; `spots` faz vários de uma vez, em fileira, em círculo, ao longo da borda, nos cantos ou em volta de uma parede, e o mesmo em outro lado |
| `layerling_magnet_pocket` | abre um alojamento para um ímã redondo (2 × 1 a 12 × 3 mm ou no seu próprio tamanho) com um poço de cola mais estreito abaixo dele em uma face plana ou na parede externa de um cilindro ou tubo, depois da mesma verificação, e o mesmo alojamento voltado para ele na peça que encontra a face ali; cada um fica como um buraco agrupado com a sua peça; `spots` faz vários de uma vez, como no inserto roscado |
| `layerling_drilling_jig` | cria um gabarito de furação impresso para uma face: furos de guia nos pontos que você distribuir ou nos furos redondos que a face já tem, para M2 a M8, parafusos em polegadas e para madeira ou a sua própria broca, com batentes, um pino ou um aro que o posicionam e, se quiser, espaço para buchas de aço; numa parede redonda, uma sela ou uma luva. O corpo não muda |
| `layerling_sweep_sketch` | puxa uma seção transversal retangular ou redonda ao longo de um caminho de pontos como um único corpo exato; um caminho fechado forma um anel |
| `layerling_push_face` | empurra uma face plana para fora ou abre um rebaixo nela, ou várias faces de um corpo de uma vez (`targetFaces`), com um recuo a partir da borda e um raio dos cantos; a nova parte é um sólido de esboço agrupado com o corpo, ou um corpo próprio solto com `separate` |
| `layerling_paint` | pinta partes de um corpo em cores próprias para imprimir em várias cores (Pintar): preenche uma face até as arestas vivas, uma mancha redonda, um traço de pincel ao longo de um caminho, uma faixa horizontal em uma altura, um laço desenhado numa vista plana, ou preenche pequenos espaços soltos; apaga, limpa; fica salvo com o corpo e gravado em um 3MF como faces pintadas; substitui uma cor por outra em todo lugar; suaviza as bordas entre as cores e espelha um traço no outro lado do corpo |
| `layerling_support_rib` | coloca uma nervura de suporte fina sob a face inferior de uma peça impressa inclinada sobre uma aresta, com pontes de uma camada de altura (Nervura de suporte) |
| `layerling_stencil_bridges` | segura as partes de uma placa com texto vazado que cairiam, com pontes agrupadas com a placa, na largura e altura definidas (Pontes de estêncil) |
| `layerling_mate_faces` | leva uma face de um objeto contra uma face de outro, face com face ou rente, coloca duas faces redondas no mesmo eixo, ou move um ponto (ou até três pares de pontos) até pontos de destino |
| `layerling_open_group` | abre um grupo de união para que as suas peças possam ser alteradas uma por uma, inclusive um grupo dentro de outro já aberto |
| `layerling_close_group` | fecha-o de novo ("Concluído") ou cancela |
| `layerling_add_to_group` | coloca objetos soltos dentro de um grupo sem abri-lo |
| `layerling_take_out_of_group` | tira uma peça de dentro de um grupo sem abri-lo |
| `layerling_group_objects` | agrupa objetos |
| `layerling_ungroup_objects` | desfaz grupos |
| `layerling_boolean_cut` | corta sólidos com buracos |
| `layerling_intersect_objects` | mantém só o que os objetos têm em comum (Interseção) |
| `layerling_hull_objects` | envolve os objetos em um único corpo convexo, como se fossem embalados a vácuo (Envoltória) |
| `layerling_blend_objects` | faz os objetos passarem suavemente de um para o outro, com um preenchimento arredondado (Fundir) |
| `layerling_make_adapter` | cria um adaptador entre dois corpos: um novo corpo da ponta de um até a ponta do outro, maciço ou com uma passagem (Adaptador) |
| `layerling_cookie_cutter` | faz um cortador de biscoito a partir dos objetos: uma parede com fio de corte e uma aba em volta do contorno espelhado (Cortador de biscoito); ou um cortador aberto com placa de carimbo separada e cabo (`stamp: true`) |
| `layerling_flexi_joints` | corta um corpo plano em elos com articulações impressas no lugar que giram para os lados ou dobram para cima e para baixo (Articulações flexi) |
| `layerling_jigsaw_puzzle` | corta um corpo plano de qualquer contorno em peças de quebra-cabeça, com suas cores e partes em relevo, e, se desejado, com bandeja e números no verso (Quebra-cabeça) |
| `layerling_make_lid` | faz uma tampa para um corpo aberto em cima: encaixada por dentro, sobreposta por cima ou plana, com o ajuste que você escolher e ímãs se quiser (Tampa) |
| `layerling_make_mold` | faz um molde ou um cunho e matriz a partir de um modelo mestre: um molde bipartido para fundir nele (também em quatro partes, despejado pela junta, com furo para pavio), uma caixa para silicone, um molde de pele de silicone com sua casca, um molde interno para um recipiente, duas caixas para despejar as metades de um molde, um molde de gesso em peças para colagem com barbotina com caixas impressas para despejá-las, um molde aberto ou um cunho e matriz para chapa; responde informando o que misturar (Molde e matriz) |
| `layerling_bar_between_points` | cria uma barra entre dois pontos, um cilindro com um diâmetro e um comprimento que passa de cada ponto (Barra ao longo de uma medida) |
| `layerling_make_cable_channel` | passa um canal redondo para um cabo por dentro de um corpo, de uma entrada até uma saída, encontrando sozinho o caminho com curvas suaves (Canal para cabo) |
| `layerling_loft_sketches` | une de 2 a 12 sólidos de esboço em uma transição, reta de um contorno ao seguinte ou suave através de todos (Transição entre esboços) |
| `layerling_separate_parts` | separa uma forma em suas partes soltas, e um sólido de esboço em um corpo por contorno |
| `layerling_split_objects` | corta sólidos ou buracos ao meio com um plano |
| `layerling_list_edges` | lista as arestas CAD reais de um objeto |
| `layerling_apply_edge_treatment` | chanfra ou arredonda as arestas escolhidas |
| `layerling_change_edge_treatment` | dá outro tamanho a um chanfro ou arredondamento que o corpo já tem; os mais recentes são refeitos |
| `layerling_add_moulding` | coloca uma cornija, um rodapé ou um quadro ao longo das arestas escolhidas, como um corpo próprio |
| `layerling_hollow_object` | vaza um corpo com parede uniforme |
| `layerling_cut_out` | recorta um ou mais sólidos de outro para que se encaixem: as peças ficam (`partId` ou `partIds`), e cópias aumentadas pela folga são subtraídas do outro corpo; com `keepBoth` (para uma peça) a peça funciona como forma de corte e o corpo é cortado em duas partes no lugar; `removeLoose` também remove peças soltas deixadas dentro de um cortador oco |
| `layerling_punch` | punciona o contorno de um sólido, visto ao longo de x, y ou z, de lado a lado em outro ou até `depth` mm; o punção fica e não precisa tocar nele; em cortes passantes, `removeLoose` remove núcleos soltos deixados dentro de um contorno oco |
| `layerling_break_bricks` | quebra uma parede de tijolos soltos onde outro sólido a cobre, até virar ruína |
| `layerling_offset_object` | cria a folga de um encaixe: aumenta ou encolhe um sólido, ou adiciona a cópia aumentada como um buraco, ou move apenas os lados |
| `layerling_list_faces` | lista as faces de um corpo exato |
| `layerling_delete_faces` | exclui faces e fecha a abertura |
| `layerling_array_objects` | multiplica em fila, em grade ou em círculo |
| `layerling_bundle_objects` | junta objetos em um conjunto como Ctrl+B: eles se movem juntos, mantêm a cor e o tipo e saem separados na exportação |
| `layerling_layer_text` | transforma um texto em uma pilha de camadas para impressão multicolorida (letras, bordas mais largas, placa sem furos) ou reconstrói uma pilha, com furo para chaveiro, cantos por camada e borda das letras arredondada ou chanfrada; com uma lista de nomes, uma etiqueta por nome; `flush` afunda as camadas na de baixo para que todas as cores terminem em uma face plana (true, false ou profundidade de 0,2 a 5 mm) |
| `layerling_text_block` | cria um bloco de texto: um texto vira a primeira de várias linhas, cada uma como um texto separado abaixo da anterior, alinhada à esquerda, ao centro ou à direita, cada linha do mesmo tamanho ou menor |
| `layerling_layer_icon` | transforma um ícone SVG (o texto do arquivo ou um sólido de esboço extrudado) em uma etiqueta de ícone em camadas para impressão multicolorida – o ícone, bordas mais largas, placa sem furos – ou reconstrói uma com nova largura ou camadas; com uma quantidade, preenche a mesa de impressão com cópias; `flush` afunda as camadas na de baixo para que todas as cores terminem em uma face plana (true, false ou profundidade de 0,2 a 5 mm) |
| `layerling_create_qr_code` | cria um QR code a partir de um texto ou endereço web, como {{ui:shape.qrCode}} na biblioteca de formas – o código sozinho, em relevo sobre uma placa ou gravado, com correção de erros, largura, altura, margem silenciosa e como buraco se solicitado; avisa quando um módulo fica abaixo de 0,8 mm |
| `layerling_create_light_letters` | cria as peças de um letreiro luminoso, como {{ui:shape.lightLetters}} na biblioteca de formas - a partir de um texto em qualquer fonte, de um desenho SVG ou do contorno de um sólido, com altura das letras, profundidade, tampa, fita de LED, aberturas para o cabo, furos para pendurar e uma barra ou placa; diz quais letras são estreitas demais para a fita e a partir de que altura ela cabe, e refaz um letreiro quando recebe o ID dele; com `form` "channel", ele faz canais abertos para um tubo de LED e lista os pedaços a cortar |
| `layerling_create_tool_insert` | cria uma bandeja com cavidades ajustadas às ferramentas, como {{ui:shape.toolInsert}} na biblioteca de formas - a partir de uma foto das ferramentas sobre uma folha de papel (A4, Letter e outros tamanhos, ou com os cantos da folha informados) ou de um desenho SVG, com o espaço em volta das ferramentas, a profundidade das cavidades, o fundo, os rebaixos para os dedos, e como bloco para uma caixa ou gaveta ou como caixa Gridfinity |
| `layerling_create_sbc_board` | coloca uma placa SBC em tamanho real, como {{ui:shape.sbcBoard}} na biblioteca de formas – 27 placas incluindo Raspberry Pi, Pico, Arduino, ESP32 e BIGTREETECH Pi, com os furos e conectores, a folga ao redor dos conectores da borda, a posição e como buraco para recortar uma carcaça |
| `layerling_create_fan` | coloca um ventilador em tamanho real, como {{ui:shape.fan}} na biblioteca de formas – 16 sopradores radiais e ventiladores axiais (como o soprador 5015 ou o ventilador axial 30 × 10); a entrada, a saída e os furos de parafuso podem se estender para atravessar uma parede |
| `layerling_create_stepper_motor` | coloca um motor de passo em tamanho real, como {{ui:shape.stepperMotor}} na biblioteca de formas – NEMA 17 com corpo de 20, 34, 40, 48 ou 60 mm; o ressalto de centragem, os furos de parafuso e o conector podem se estender para atravessar uma parede |
| `layerling_create_linear_rail` | coloca um trilho linear em tamanho real, como {{ui:shape.linearRail}} na biblioteca de formas - MGN9 ou MGN12, com 50 a 1500 mm de comprimento; como buraco, recorta o alojamento e os furos dos parafusos |
| `layerling_create_linear_carriage` | coloca o carro de um trilho desses - MGN9C, MGN9H, MGN12C ou MGN12H; com `rail`, ele fica nesse trilho e desliza por ele |
| `layerling_create_folding_handle` | coloca uma alça de transporte dobrável, como {{ui:shape.foldingHandle}} na biblioteca de formas: impressa no lugar com suas orelhas e pinos, sobre uma face ou embutida em uma bandeja própria |
| `layerling_create_french_cleat` | coloca um French cleat, como {{ui:shape.frenchCleat}} na biblioteca de formas: uma ripa para a parede, uma para o objeto ou as duas, com bisel e furos de parafuso escareados |
| `layerling_create_energy_chain` | coloca uma esteira porta-cabos, como {{ui:shape.energyChain}} na biblioteca de formas: os elos em espiral impressos numa peça só, 10 × 15 ou 15 × 20, com terminais e portas se quiser |
| `layerling_create_drawer_cabinet` | coloca um gaveteiro, como {{ui:shape.drawerCabinet}} na biblioteca de formas: paredes planas que se encaixam e uma gaveta sob medida, ou tudo montado para ver |
| `layerling_reference_image` | adiciona uma imagem de referência a partir de uma figura, como faz {{ui:import.referenceImage}}, ou a move, gira, calibra (dois pontos da imagem e a distância real entre eles), esmaece ou bloqueia – um guia que nunca é exportado nem impresso; `trace` transforma a parte escura ou clara dela em um sólido de esboço apoiado nela; com `paint` ela pinta a imagem nos sólidos |
| `layerling_measure_section` | mede em um plano de corte entre dois pontos que se encaixam no contorno – espessura de parede, folgas, encaixes |
| `layerling_show_overhangs` | liga ou desliga a hachura de saliências, define o ângulo e informa para cada corpo a área que precisaria de suportes |
| `layerling_estimate_print` | estima volume, peso e filamento para a seleção ou para o projeto inteiro: para um corpo maciço e como estimativa com paredes e preenchimento, como a janela de exportação |
| `layerling_check_clearance` | verifica antes de imprimir quais peças se sobrepõem, se tocam ou ficam mais próximas que uma folga mínima (Verificar folga), inclusive as peças separadas de um objeto, e quanto espaço uma tampa fechada tem na lateral |
| `layerling_fit_piece` | recorta de duas peças o lugar onde uma entra na outra, como duas peças pequenas para imprimir antes (Criar peça de teste) |
| `layerling_printer_play` | lê, define ou limpa a folga da impressora ({{ui:workspace.printerPlay}} nas configurações) e coloca o teste de encaixe que a mede |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | verifica antes de imprimir o que daria errado: paredes finas demais para o bico, peças flutuando, pouco contato com a mesa, saliências e malhas abertas (Verificar impressão) |
| `layerling_check_layers` | corta a impressão em camadas e lista camada por camada o que daria errado: saliências, pontos sem apoio, pontes, paredes finas, pequenas ilhas, uma peça dentro da mesa (Análise de impressão) |
| `layerling_final_check` | o último passo antes de a IA dizer que um projeto está pronto: executa as três verificações (folga, impressão, camadas) em cada objeto visível, compara as medidas pedidas e lista o que está errado, o que falta decidir e o que não foi verificado |
| `layerling_split_bolt` | divide um parafuso ou barra roscada ao comprido pelo eixo e deita as duas metades sobre as faces cortadas para impressão, opcionalmente com pinos de centralização |
| `layerling_add_reference_points` | marca pontos de referência – no centro, nos cantos ou no meio das arestas dos objetos, ou em posições exatas – nos quais as formas se encaixam |
| `layerling_list_reference_points` | lista os pontos de referência com seus ids e posições |
| `layerling_remove_reference_points` | exclui pontos de referência por id, ou todos eles |
| `layerling_add_guide_lines` | adiciona linhas guia tracejadas paralelas às arestas da face superior (com deslocamento em mm) ou entre coordenadas exatas |
| `layerling_list_guide_lines` | lista as linhas guia com seus ids e extremidades |
| `layerling_remove_guide_lines` | exclui linhas guia por id ou todas de uma vez |
| `layerling_list_notes` | lê as anotações do usuário com o texto, o corpo em que cada uma está fixada e se é um pedido para a IA |
| `layerling_wait_for_notes` | espera até você marcar {{ui:note.forAi}} em uma anotação e entrega o pedido imediatamente |
| `layerling_add_note` | coloca uma anotação no modelo, fixada a um objeto ou solta na mesa |
| `layerling_update_note` | altera uma anotação ou responde a ela; uma resposta encerra o pedido |
| `layerling_remove_notes` | exclui anotações por id |
| `layerling_inspect_errors` | mostra a última mensagem e o último erro, além das mensagens e dos erros da sessão |
| `layerling_wrap_around_cylinder` | envolve um corpo deitado, um SVG ou um texto por exemplo, em volta de um cilindro, para fora ou para dentro como gravação; com `ids`, vários corpos juntos em volta de um mesmo eixo |
| `layerling_take_rotation_as_zero` | assume a posição atual de uma malha girada como zero: o corpo fica onde está, seus ângulos passam a ser 0; um grupo simples é reagrupado onde está, e suas partes mantêm as medidas; com `point` e `normal` de uma face plana, alinha a moldura a essa face sem mover o sólido (também em 0°) |
| `layerling_texture_surface` | aplica uma textura de superfície a um corpo: sulcos, recartilhado, colmeia ou relevos, para aderência ou aparência, e a altera ou remove depois |
| `layerling_simplify_mesh` | reduz a contagem de triângulos de uma malha importada, para uma porcentagem ou para um número de triângulos |
| `layerling_make_exact` | transforma uma malha importada em um corpo CAD exato: planos, cilindros, cones, esferas e toros viram faces reais, para que as arestas se arredondem de forma limpa e o STEP as leve |
| `layerling_save_custom_shape` | guarda corpos como uma forma personalizada, no servidor ou no navegador, para inseri-los em outros projetos |
| `layerling_new_design_from_selection` | cria um novo projeto apenas com os corpos selecionados (ou `ids`), mantendo a visualização atual; o parâmetro opcional `remove: true` remove os corpos copiados do projeto aberto em uma etapa de desfazer após salvar |
| `layerling_list_custom_shapes` | lista as formas personalizadas no servidor e no navegador |
| `layerling_insert_custom_shape` | insere uma forma personalizada no projeto aberto, em uma posição x/z se quiser |
| `layerling_delete_custom_shape` | remove uma forma personalizada; os corpos já inseridos permanecem |
| `layerling_show_workplane` | oculta e mostra o plano de trabalho com a grade, para uma foto do lado de baixo por exemplo (somente a vista) |
| `layerling_focus_mode` | liga e desliga o modo foco: esconde a barra de título e o rodapé para dar mais espaço (somente a moldura do editor) |
| `layerling_view_mode` | liga e desliga a pré-visualização (barras e painéis somem, o plano de trabalho fica) ou a apresentação (só o modelo, tela cheia); salva uma volta como vídeo ou GIF animado; dá à apresentação um fundo próprio; mostra um texto ao lado do modelo; afasta as peças em uma vista explodida |
| `layerling_detail_level` | lê ou define o nível de detalhe do editor ou do esboço: quantos guias visuais são desenhados ao redor do modelo (somente a vista) |
| `layerling_set_section_view` | corta a vista ao longo de um plano para olhar por dentro (somente a vista, nada é cortado de verdade) |
| `layerling_measurements` | mostra ou oculta as medidas da trena e as lista com os comprimentos, oculta ou mostra as medidas ao redor da seleção como [[Q]], e digita um comprimento para uma delas, o que move o corpo na ponta como um clique no número dela |
| `layerling_measure_angle` | mede um ângulo como o transferidor: no canto formado por três pontos, entre duas faces planas ou de uma linha em relação aos eixos, e o mostra na vista |
| `layerling_saved_view` | salva a vista atual na tecla 7, 8, 9 ou 0 e volta para ela, como Shift+tecla e a tecla (somente a vista); também define a vista inicial de novos projetos; com frame, aproxima ou afasta a vista até os objetos indicados, ou todos os visíveis, a preencherem, como F |
| `layerling_build_plates` | lista, adiciona, nomeia, ordena e remove as mesas de impressão, move objetos para uma mesa e os organiza nas mesas, como a barra de mesas |
| `layerling_clear_history` | exclui para sempre todos os passos de desfazer, como faz o botão "Excluir histórico" na vista do histórico; precisa de `confirm: true` |
| `layerling_delete_history_steps` | exclui para sempre estados isolados do histórico, nunca o atual, como faz a lixeira ao lado de um passo na lista da vista do histórico; precisa de `steps` e `confirm: true` |
| `layerling_list_backups` | lista os backups automáticos (Versões anteriores) do projeto aberto ou, com `all: true`, de todos os projetos neste navegador |
| `layerling_open_backup` | abre um backup pelo `id` como um novo projeto, nunca vinculado ao arquivo original |
| `layerling_set_history_view` | olha para um estado anterior do projeto, como a vista do histórico (o projeto real permanece intocado; ferramentas de alteração recusam com erro até ela ser fechada) |
| `layerling_restore_from_history` | traz objetos (inclusive partes dentro de grupos) de um estado anterior de volta para o projeto como cópias, como faz Trazer para o projeto na vista do histórico – um único passo que desfazer reverte |
| `layerling_export_section_svg` | retorna os contornos em um plano de corte como SVG em 1:1, a partir dos mesmos corpos da exportação |
| `layerling_sketch_from_section` | faz um esboço a partir dos contornos em um plano de corte, deitado sobre o corte: aberto no editor para alterar, ou transformado na hora em um corpo com a altura informada |
| `layerling_sketch_from_face` | faz um esboço a partir do contorno de uma face plana de um objeto, com furos incluídos, deitado sobre essa face: aberto no editor para alterar, ou transformado na hora em um corpo com a altura informada |
| `layerling_sketch_from_outline` | faz um esboço a partir do contorno de objetos inteiros vistos de frente sobre o plano de trabalho atual, deitado sobre ele: aberto no editor para alterar, ou transformado na hora em um corpo com a altura informada |
| `layerling_export_drawing` | gera o desenho técnico da exportação "2D": três vistas em 1:1 em uma folha ISO com medidas gerais e uma tabela dos furos redondos, como texto SVG ou PDF |
| `layerling_export_mesh` | grava o arquivo da janela de exportação como STL, 3MF, OBJ, STEP, SVG (vista de cima, projeção na base, arestas visíveis ou a vista atual em linhas) ou DXF para corte a laser, a partir dos mesmos corpos; em um caminho neste computador ou em base64; um arquivo existente só é substituído com `overwrite` |
| `layerling_save_project` | salva todo o projeto editável como um arquivo .lyl em um caminho no computador onde o servidor MCP roda, sem janela de diálogo; um arquivo existente só é substituído com `overwrite`, a gravação passa por um arquivo temporário, e o destino de Ctrl+S no editor continua como está |
| `layerling_open_project` | abre um arquivo .lyl salvo em um caminho no computador onde o servidor MCP roda como um novo projeto, como quando você mesmo abre o arquivo; o novo projeto não fica vinculado ao arquivo, portanto alterações são gravadas de volta com `layerling_save_project` no mesmo caminho com `overwrite` |
| `layerling_list_attachments` | lista os arquivos anexados ao projeto (nome, tipo, tamanho), como o painel Anexos os mostra |
| `layerling_get_attachment` | lê um arquivo anexado, seus bytes em base64, como faz Baixar no painel |
| `layerling_add_attachment` | anexa um arquivo informado em base64, com as verificações do painel; um nome já anexado só é sobrescrito com `replace` |
| `layerling_rename_attachment` | dá outro nome a um arquivo anexado; o conteúdo permanece |
| `layerling_remove_attachment` | remove para sempre um arquivo anexado; precisa de `confirm: true` |
| `layerling_set_workplane` | coloca o plano de trabalho em um lado de um corpo ou de volta na mesa base, e o oculta ou mostra |
| `layerling_capture_image` | tira uma foto da vista: frente, cima, lado, em diagonal a partir de um canto e mais |

Isso permite que a IA confira o próprio trabalho: ela cria algo, tira uma foto, olha e melhora.

## Um exemplo

Você diz: "Construa para mim uma caixa redonda com 60 mm de diâmetro, 40 mm de altura e parede de 2,5 mm, aberta em cima, mais uma tampa plana com 'Chá' escrito em arco." A IA cria os cilindros, vaza um deles, coloca o texto curvado na tampa e tira fotos no final para ver se tudo se encaixa.

> **Dica:** Dê à IA medidas concretas e diga para que serve a peça ("suporte para uma haste de 12 mm, cabe em uma Bambu Lab A1"). Assim ela toma decisões mais sensatas. E acompanhe a construção: você pode interferir por conta própria a qualquer momento, porque é o mesmo editor.
