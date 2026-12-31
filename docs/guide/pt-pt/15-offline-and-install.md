---
title: Instalar como aplicação, trabalhar offline e alojar por conta própria
summary: Inicia o layerling como um programa normal, mesmo sem rede, e descobre como executá-lo no teu próprio computador.
---

## Instalar como aplicação

O layerling pode ser instalado como um programa normal. Passa então a ter um ícone e uma janela própria, sem barra de endereço. Após a primeira visita, inicia mesmo **sem internet**. Os teus projetos ficam guardados no teu computador. Vale a pena instalar: a aplicação arranca mais depressa, porque não tem de ser carregada de novo de cada vez, funciona sem internet e poupa o servidor. Não perdes nada, pois o layerling continua a avisar-te quando sai uma nova versão. Isto também protege os teus projetos: o Safari no Mac, no iPhone e no iPad apaga os dados armazenados de um site que não seja visitado durante sete dias, mas não os de uma aplicação instalada.

Na primeira vez, o layerling guarda a sua cópia offline (cerca de 100 MB) em segundo plano. Assim que estiver concluída, aparece um cartão no canto inferior direito com {{ui:offlineReady.title}}. Aguarda por ele antes de te desligares pela primeira vez. Dos idiomas da interface, a cópia offline contém o inglês e os que usas aqui; escolhe outro uma vez enquanto tiveres ligação, e também funciona offline.

Na página inicial, surge uma sugestão com {{ui:installHint.install}} se o teu navegador suportar esta opção. Caso contrário:

- **Chrome e Edge:** Clica no ícone de instalação à direita da barra de endereço ou escolhe «Instalar como aplicação» no menu do navegador.
- **Safari no Mac:** Menu «Ficheiro» e depois «Adicionar à Dock».
- **Safari no iPhone e iPad:** Ícone de partilha e depois «Adicionar ao ecrã principal».
- **Firefox:** No Windows, a partir da versão 143, clica no ícone «Adicionar separador à barra de tarefas» à direita da barra de endereço; uma janela privada não dispõe desta opção. Os teus projetos mantêm-se intactos. Noutros sistemas, o layerling continua a iniciar offline num separador.

Podes fechar a sugestão na página inicial com {{ui:installHint.dismiss}}. Ao iniciares a aplicação instalada uma segunda vez no Chrome ou no Edge, a janela aberta passa para a frente em vez de abrir outra.

Num computador, o layerling instalado no Chrome ou no Edge também se regista como programa para ficheiros `.lyl`: um duplo clique num projeto no gestor de ficheiros abre-o no layerling e [[Ctrl]]+[[S]] guarda novamente nesse ficheiro. Faz o mesmo para ficheiros `.stl` e `.3mf`, que abrem como um novo projeto, tal como com {{ui:dashboard.importGeometry}} na página inicial. Para tornar o layerling a aplicação predefinida para estes ficheiros, escolhe-o em Abrir com e indica ao sistema para o usar sempre. No Android isto não funciona, pois o navegador não oferece associação de ficheiros para aplicações web instaladas; abre um projeto com {{ui:dashboard.importGeometry}} na página inicial.

## Atualizações

Quando existe uma versão mais recente, o layerling mostra-a na página inicial. Através de {{ui:dashboard.updateBannerLink}} podes ler o que mudou. O número da versão encontra-se no canto inferior direito. Em layerling.com ficas com a nova versão depois de recarregares a página. Uma cópia a correr no teu próprio computador mostra em vez disso {{ui:dashboard.updateBannerLocalLink}}: fecha a janela "layerling server" e inicia novamente o layerling com "Start layerling", e ela transfere a atualização por si só.

Em layerling.com e noutros servidores web, uma página aberta deteta uma atualização por si só. Pergunta ao servidor pela sua versão de tempos a tempos, quando regressas ao separador, e de imediato se um ficheiro do programa de que precisa tiver desaparecido. Quando algo novo foi instalado entretanto, um cartão no canto inferior direito informa-te e lista as novidades. {{ui:newVersion.reload}} grava primeiro no navegador o projeto que tens aberto e depois volta a carregar a página; o projeto regressa tal como o deixaste. {{ui:newVersion.later}} oculta o cartão durante 15 minutos. Recarrega em breve: uma página que permaneça na versão antiga pode carregar partes da nova que não encaixam. O mesmo cartão aparece quando isso já aconteceu: os workers CAD, que só são carregados quando precisas deles pela primeira vez, indicam de que compilação são e, se não for a da página - após uma atualização, ou com uma cópia armazenada de uma versão mais antiga - o cartão pede um recarregamento antes que ambos deixem de se entender.

Quando o layerling está aberto em vários separadores, eles vigiam-se mutuamente: se outro separador já estiver a executar uma versão mais recente, uma nota na parte inferior do separador antigo pede-te que o recarregues. E se o mesmo projeto estiver aberto em dois separadores, ambos avisam-te, porque guardam automaticamente e iriam sobrepor-se um ao outro. Se abrires o layerling num novo separador enquanto outro já está aberto, o novo separador sugere continuares no antigo e oferece-se para se fechar. Se quiseres dois separadores de propósito, por exemplo para ter dois projetos lado a lado, clica aí em {{ui:tabs.keepHere}}. Este guia também abre num separador próprio: enquanto o layerling estiver aberto ao lado, o botão no canto superior direito diz «Voltar ao editor» e fecha o guia em vez de abrir o editor uma segunda vez.

## Idioma e aspeto

Escolhes o idioma no canto superior direito, na lista de idiomas. Ao lado, o esquema de cores oferece {{ui:theme.short.system}} (segue o sistema operativo), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} e {{ui:theme.short.graphite}}, um cinzento-escuro neutro.

Se precisas apenas de alguns, {{ui:common.languageChoose}} no fim da lista mantém só os que assinalares; {{ui:common.languageShowAll}} traz todos de volta.

## Executar por conta própria

O layerling é software livre (AGPL-3.0) e pode ser executado no teu próprio computador ou servidor, por exemplo numa oficina, num clube ou numa escola. Existem várias formas de o fazer, descritas no [README no GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Início rápido no Windows:** Uma única linha no PowerShell instala tudo e coloca um atalho no ambiente de trabalho. Quando o layerling já está em execução, outro duplo clique não inicia um segundo servidor e apenas abre a página.
- **Docker:** Para dispositivos NAS e servidores domésticos, sem ser necessário instalar o Node.js. Cada lançamento é disponibilizado como uma imagem pronta `henmedia/layerling` no Docker Hub (também em `ghcr.io/henmedia/layerling`) para amd64 e arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` inicia-a e, num NAS, podes procurá-la no registo do gestor de contentores. O volume `layerling-thumbnails` preserva as imagens de pré-visualização da página inicial durante uma atualização; sem ele, ficam em falta sempre que o contentor é recriado, até voltares a abrir o projeto.
- **Exportação estática:** O resultado são ficheiros simples que qualquer servidor web pode servir. Devem ficar na raiz de um endereço (`https://layerling.example.com/` ou `http://192.168.0.5:8080/`), não numa subpasta nem abertos diretamente a partir do disco; o README tem os passos. Com uma pasta `store` com permissão de escrita junto a `index.html` e PHP no servidor, esta também se torna o armazenamento partilhado para projetos.

A ponte MCP para assistentes de IA existe apenas no servidor de desenvolvimento, ou numa cópia alojada por ti que a ative, consulta [Construir com uma IA](chapter:ai-with-mcp).

## Usar o layerling em escolas e turmas

O layerling não precisa de conta nem de registo, pelo que uma turma pode começar de imediato no navegador ou na aplicação instalada para uso offline. Códigos de turma, contas de alunos ou listas de verificação de tutoriais integrados não fazem intencionalmente parte do layerling, mas as suas definições e opções de servidor cobrem as configurações habituais em sala de aula:

- **Controlos familiares e uma barra de ferramentas focada:** {{ui:workspace.classicLook}} configura o plano de trabalho branco, a grelha milimétrica, as linhas de aresta e a luz superior conhecidos do Tinkercad, e {{ui:workspace.selectBeforeMoving}} evita arrastamentos acidentais. Para turmas mais jovens, {{ui:workspace.simpleMode}} (uma ligação terminada em `?mode=simple`, ou `LAYERLING_SIMPLE_MODE=always` num servidor) reduz o friso e a biblioteca de formas às ferramentas essenciais, aumenta os botões e remove ligações externas da página inicial. Num servidor alojado por conta própria, `LAYERLING_EDITOR_PROFILE` permite adaptar ferramentas individuais do friso e predefinições por turma.
- **Projetos iniciais e instruções de aula:** Um ficheiro `.lyl` transporta não só os sólidos 3D e o respetivo histórico, mas também [notas](chapter:measuring-and-notes) afixadas no plano de trabalho ou nas peças e [{{ui:editor.attachments}}](chapter:files-and-saving) (fichas de trabalho em `.md`, `.txt`, imagens ou PDF). Distribui um ficheiro `.lyl` inicial parcial para os alunos abrirem, ou coloca-o numa pasta partilhada no servidor onde os alunos escolhem {{ui:dashboard.openCopy}}, para que cada um trabalhe na sua própria cópia sem alterar o modelo.
- **Armazenamento central numa rede ou servidor escolar:** Em computadores partilhados de laboratório onde os dados do navegador são limpos ou os alunos mudam de lugar, executa o layerling com `LAYERLING_SHARED_PROJECTS_DIR` e `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (consulta [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) para que {{ui:dashboard.newOnServer}} permaneça bloqueado como ativo e cada projeto seja guardado como ficheiro `.lyl` no servidor.
- **Pastas separadas por aluno e acompanhamento pelo professor:** Numa rede local confiável em sala de aula, subpastas por turma ou por aluno na pasta partilhada do servidor permitem ao professor abrir qualquer projeto diretamente a partir da página inicial quando alguém precisa de ajuda. Onde os alunos devam iniciar sessão e ver apenas os seus próprios ficheiros, coloca um proxy inverso com autenticação (HTTP Basic Auth ou SSO escolar como Authelia, oauth2-proxy ou Cloudflare Access) à frente do layerling e define `LAYERLING_USER_HEADER`: cada aluno recebe uma pasta isolada `.users/<user>/`, enquanto o professor pode inspecionar, copiar ficheiros ou abrir qualquer ficheiro `.users/<user>/*.lyl` a partir do diretório do servidor.
- **Acesso para professores:** Define em `LAYERLING_TEACHERS` os nomes de início de sessão dos professores, separados por vírgulas (por exemplo `LAYERLING_TEACHERS=prof@escola.pt`). O separador do servidor deles mostra então uma pasta {{ui:shared.studentsFolder}} com as pastas de todos os alunos, só de leitura: abrir o projeto de um aluno cria uma cópia na pasta do próprio professor, e o ficheiro do aluno fica como está.
- **Uma ferramenta de turma pronta:** o [classling](https://github.com/ProggroP/classling) é um projeto independente (AGPL-3.0), não faz parte do layerling e não foi testado por nós. Os professores criam turmas com um código, os alunos entram com o código da turma e uma alcunha, sem e-mail, e os professores distribuem projetos iniciais e veem o trabalho de todos. Funciona num alojamento PHP comum à frente da exportação do layerling sem alterações e usa `LAYERLING_USER_HEADER` e `LAYERLING_TEACHERS`.

## Ajuda e comentários

- No editor, a área {{ui:editor.group.help}} contém o {{ui:editor.guide}} com as ações mais importantes e o resumo dos [atalhos de teclado](chapter:shortcuts). Cada secção do guia rápido tem um ponto de interrogação que leva ao capítulo correspondente aqui. No topo do guia rápido, {{ui:guide.fullGuide}} abre este guia; a pesquisa de comandos ([[Ctrl]]+[[K]]) também o encontra.

![O guia rápido no editor. Os vídeos de outros utilizadores estão listados no topo e cada secção tem um ponto de interrogação.](shot:quick-guide)

- Dúvidas, sugestões e relatórios de erros são bem-vindos no [fórum](https://forum.drucktipps3d.de/forum/board/127-layerling/) e no [GitHub](https://github.com/henmedia/layerling/discussions).
- O que mudou em cada versão encontra-se nas notas de lançamento, que podes encontrar na parte inferior da página inicial e do editor.
