---
title: Instalação como app, uso offline e hospedagem própria
summary: Como abrir o layerling como um programa comum, mesmo sem rede, e como rodá-lo no seu próprio computador.
---

## Instalando como app

layerling pode ser instalado como um programa comum. Ele ganha então um ícone e uma janela próprios, sem barra de endereços. Depois da primeira visita, ele abre mesmo **sem internet**. Seus projetos continuam no seu computador. Vale a pena instalar: o app abre mais rápido (porque não precisa ser carregado de novo toda vez), funciona sem internet e alivia o servidor. Você não perde nada, já que o layerling continua avisando quando sai uma versão nova. Isso também protege os seus projetos: o Safari no Mac, no iPhone e no iPad apaga os dados guardados de um site que não é visitado há sete dias, mas não os de um app instalado.

Na primeira vez, o layerling salva em segundo plano sua cópia para uso offline (cerca de 100 MB). Assim que ela estiver completa, um cartão no canto inferior direito mostra {{ui:offlineReady.title}}. Espere por ele antes de desconectar pela primeira vez. Dos idiomas da interface, a cópia offline contém o inglês e os que você usa aqui; escolha outro uma vez enquanto estiver conectado, e ele também funciona offline.

Se o seu navegador permitir, aparece na página inicial uma dica com {{ui:installHint.install}}. Caso contrário:

- **Chrome e Edge:** clique no ícone de instalação à direita da barra de endereços, ou escolha "Instalar como app" no menu do navegador.
- **Safari no Mac:** menu "Arquivo", depois "Adicionar ao Dock".
- **Safari no iPhone e no iPad:** ícone de compartilhar, depois "Adicionar à Tela de Início".
- **Firefox:** no Windows, a partir da versão 143, clique no ícone “Adicionar aba à barra de tarefas” à direita da barra de endereço; em janela privativa ele não aparece. Seus projetos continuam como estão. Nos outros sistemas, o layerling abre offline numa aba.

Você pode fechar a dica na página inicial com {{ui:installHint.dismiss}}. No Chrome ou no Edge, abrir o app instalado uma segunda vez traz a janela já aberta para a frente, em vez de abrir outra.

No computador, o layerling instalado no Chrome ou no Edge também se registra como programa para arquivos `.lyl`: no gerenciador de arquivos, um clique duplo num projeto abre o projeto no layerling, e [[Ctrl]]+[[S]] salva de volta nesse arquivo. O app instalado também se registra para abrir arquivos `.stl` e `.3mf`. Cada arquivo abre como um projeto novo, assim como quando você usa {{ui:dashboard.importGeometry}} na página inicial. Para abrir esses arquivos sempre com o layerling, escolha-o em "Abrir com" e defina-o como programa padrão. No Android isso não funciona, porque lá o navegador não associa arquivos a web apps instalados; abra o projeto com {{ui:dashboard.importGeometry}} na página inicial.

## Atualizações

Quando existe uma versão mais nova, o layerling mostra isso na página inicial. Em {{ui:dashboard.updateBannerLink}} você lê o que mudou. O número da versão fica no canto inferior direito. Em layerling.com você está na versão nova depois de recarregar a página. Uma cópia que roda no seu próprio computador mostra {{ui:dashboard.updateBannerLocalLink}} em vez disso: feche a janela "layerling server" e inicie o layerling de novo com "Start layerling", e ela baixa a atualização sozinha.

No layerling.com e em outros servidores web, uma página aberta percebe sozinha que há uma atualização. De tempos em tempos, sempre que você volta para a aba e logo que a página não encontra um arquivo do programa de que precisa, ela pergunta ao servidor qual é a versão. Se algo novo foi instalado nesse meio-tempo, um cartão no canto inferior direito avisa e lista as novidades. {{ui:newVersion.reload}} primeiro grava no navegador o projeto que está aberto e depois carrega a página de novo; o projeto volta do jeito que você deixou. {{ui:newVersion.later}} adia o cartão por 15 minutos. Recarregue logo: uma página que fica na versão antiga pode carregar partes da nova que não combinam com ela. O mesmo cartão aparece quando isso já aconteceu: os módulos de cálculo de CAD, que só carregam quando você precisa deles pela primeira vez, informam de qual versão são. Se não for a da própria página (depois de uma atualização, ou com uma cópia guardada de uma versão antiga), o cartão pede que você recarregue antes que os dois deixem de se entender.

Quando o layerling está aberto em várias abas, elas cuidam umas das outras: se outra aba já roda uma versão mais nova, na parte de baixo da aba antiga, um aviso pede que você a recarregue. E se o mesmo projeto estiver aberto em duas abas, as duas avisam, porque salvam automaticamente e uma sobrescreveria a outra. Se você abrir o layerling em mais uma aba enquanto já há uma aberta, a nova aba sugere continuar na antiga e se oferece para fechar. Se você quiser duas abas de propósito, por exemplo para dois projetos lado a lado, clique em {{ui:tabs.keepHere}} na nova aba. Este guia também abre numa aba própria: enquanto o layerling estiver aberto ao lado, o botão do guia, no canto superior direito, diz "Voltar ao editor" e fecha o guia, em vez de abrir o editor uma segunda vez.

## Idioma e aparência

Você escolhe o idioma no canto superior direito, na lista de idiomas. O esquema de cores ao lado oferece {{ui:theme.short.system}} (segue o sistema operacional), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} e {{ui:theme.short.graphite}}, um cinza-escuro neutro.

Se você precisa só de alguns, {{ui:common.languageChoose}} no fim da lista mantém apenas os que você marcar; {{ui:common.languageShowAll}} traz todos de volta.

## Rodando por conta própria

layerling é software livre (AGPL-3.0) e pode rodar no seu próprio computador ou servidor, por exemplo numa oficina, num clube ou numa escola. Há várias formas, descritas no [README no GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **O início rápido no Windows:** uma única linha no PowerShell instala tudo e põe um atalho na área de trabalho. Se o layerling já estiver rodando, outro clique duplo não inicia um segundo servidor, só abre a página.
- **Docker:** para NAS (dispositivos de armazenamento em rede) e servidores domésticos, sem precisar instalar o Node.js. Cada versão sai como uma imagem pronta `henmedia/layerling` no Docker Hub (também `ghcr.io/henmedia/layerling`) para amd64 e arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` inicia o layerling, e num NAS você procura a imagem no registro do gerenciador de contêineres. O volume `layerling-thumbnails` mantém as miniaturas da página inicial quando você atualiza; sem ele, elas somem toda vez que o contêiner é criado de novo, até você abrir o projeto.
- **Exportação estática:** o resultado são arquivos simples que qualquer servidor web consegue servir. Eles precisam ficar na raiz de um endereço (`https://layerling.example.com/` ou `http://192.168.0.5:8080/`), não numa subpasta nem abertos direto do disco; o README traz o passo a passo. Se o servidor tiver PHP e houver uma pasta `store` gravável ao lado do `index.html`, a exportação também passa a ser o armazenamento compartilhado de projetos.

A ponte MCP para assistentes de IA só existe no servidor de desenvolvimento ou em uma cópia hospedada por você que a ative; veja [Construindo com uma IA](chapter:ai-with-mcp).

## Usando o layerling em escolas e turmas

O layerling não exige conta nem cadastro, então uma turma pode começar na hora pelo navegador ou pelo app instalado para uso offline. Códigos de turma, logins de alunos ou listas de conclusão de tutoriais integrados ficam propositalmente de fora do layerling, mas as configurações e opções de servidor cobrem os cenários mais comuns de sala de aula:

- **Controles familiares e barra de opções enxuta:** {{ui:workspace.classicLook}} configura o plano de trabalho branco, a grade milimétrica, as linhas de aresta e a iluminação superior conhecidos do Tinkercad, e {{ui:workspace.selectBeforeMoving}} evita arrastos acidentais. Para turmas mais novas, {{ui:workspace.simpleMode}} (um link terminado em `?mode=simple`, ou `LAYERLING_SIMPLE_MODE=always` em um servidor) reduz a barra de opções e a biblioteca de formas às ferramentas principais, amplia os botões e remove links externos da página inicial. Em um servidor próprio, `LAYERLING_EDITOR_PROFILE` pode ajustar ferramentas individuais da faixa e padrões para cada turma.
- **Projetos iniciais e instruções de aula:** um arquivo `.lyl` leva não só os sólidos 3D e o histórico deles, mas também [anotações](chapter:measuring-and-notes) fixadas no plano de trabalho ou nas peças e [{{ui:editor.attachments}}](chapter:files-and-saving) (fichas de atividades em `.md`, `.txt`, imagens ou PDF). Distribua um arquivo `.lyl` inicial parcialmente pronto para os alunos abrirem, ou coloque-o em uma pasta compartilhada no servidor onde os alunos escolhem {{ui:dashboard.openCopy}}, para que cada um trabalhe na própria cópia sem alterar o modelo.
- **Armazenamento central na rede ou servidor da escola:** em computadores compartilhados de laboratório onde os dados do navegador são apagados ou os alunos trocam de lugar, rode o layerling com `LAYERLING_SHARED_PROJECTS_DIR` e `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (veja [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) para que {{ui:dashboard.newOnServer}} fique travado como ativo e todo projeto seja salvo como arquivo `.lyl` no servidor.
- **Pastas separadas por aluno e acompanhamento do professor:** em uma rede local confiável de sala de aula, subpastas por turma ou por aluno na pasta compartilhada do servidor permitem que o professor abra qualquer projeto direto da página inicial quando alguém precisar de ajuda. Onde os alunos devam entrar com login e ver apenas os próprios arquivos, coloque um proxy reverso com autenticação (HTTP Basic Auth ou SSO escolar como Authelia, oauth2-proxy ou Cloudflare Access) na frente do layerling e defina `LAYERLING_USER_HEADER`: cada aluno recebe uma pasta isolada `.users/<user>/`, enquanto o professor pode inspecionar, copiar arquivos para dentro ou abrir qualquer arquivo `.users/<user>/*.lyl` a partir do diretório no servidor.
- **Acesso para professores:** Defina em `LAYERLING_TEACHERS` os nomes de login dos professores, separados por vírgulas (por exemplo `LAYERLING_TEACHERS=prof@escola.br`). A aba do servidor deles mostra então uma pasta {{ui:shared.studentsFolder}} com as pastas de todos os alunos, somente leitura: abrir o projeto de um aluno cria uma cópia na pasta do próprio professor, e o arquivo do aluno fica como está.
- **Uma ferramenta de turma pronta:** o [classling](https://github.com/ProggroP/classling) é um projeto independente (AGPL-3.0), não faz parte do layerling e não foi testado por nós. Os professores criam turmas com um código, os alunos entram com o código da turma e um apelido, sem e-mail, e os professores distribuem projetos iniciais e veem o trabalho de todos. Ele roda em uma hospedagem PHP comum na frente da exportação do layerling sem modificações e usa `LAYERLING_USER_HEADER` e `LAYERLING_TEACHERS`.

## Ajuda e feedback

- No editor, a área {{ui:editor.group.help}} tem o {{ui:editor.guide}}, com as principais ações, e a visão geral dos [atalhos de teclado](chapter:shortcuts). Cada seção do guia rápido tem um ponto de interrogação que leva ao capítulo correspondente deste guia. No topo do guia rápido, {{ui:guide.fullGuide}} abre este guia; a pesquisa de comandos ([[Ctrl]]+[[K]]) também o encontra.

![O guia rápido no editor. Vídeos de outras pessoas aparecem no topo, e cada seção tem um ponto de interrogação.](shot:quick-guide)

- Perguntas, sugestões e relatos de bugs são bem-vindos no [fórum](https://forum.drucktipps3d.de/forum/board/127-layerling/) e no [GitHub](https://github.com/henmedia/layerling/discussions).
- O que mudou em cada versão está nas notas da versão, que você encontra no rodapé da página inicial e do editor.
