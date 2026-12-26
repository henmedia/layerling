---
title: Installation en tant qu'application, travail hors ligne et auto-hébergement
summary: Commencez à superposer comme un programme normal, même sans réseau, et comment l'exécuter sur votre propre ordinateur.
---

## Installation en tant qu'application

layerling peut être installé comme un programme normal. Il obtient alors une icône et une fenêtre qui lui est propre, sans barre d'adresse. Après la première visite, cela commence même **sans Internet**. Vos designs restent sur votre ordinateur. L'installation vaut la peine : l'application démarre plus vite, car elle n'a pas à être rechargée à chaque fois, elle fonctionne sans internet et décharge le serveur. Vous ne perdez rien, car layerling vous indique toujours quand une nouvelle version est disponible. Cela protège aussi vos designs : Safari sur Mac, iPhone et iPad efface les données enregistrées d'un site qui n'a pas été visité depuis sept jours, mais pas celles d'une application installée.

La première fois, layerling enregistre sa copie hors ligne (environ 100 Mo) en arrière-plan. Dès qu'elle est complète, une carte en bas à droite indique {{ui:offlineReady.title}}. Attendez-la avant de vous déconnecter pour la première fois.

Sur la page d'accueil, un indice {{ui:installHint.install}} apparaît si votre navigateur peut le faire. Sinon:

- **Chrome et Edge :** Cliquez sur l'icône d'installation à droite de la barre d'adresse ou choisissez « Installer en tant qu'application » dans le menu du navigateur.
- **Safari sur Mac :** Menu "Fichier", puis "Ajouter au Dock".
- **Safari sur iPhone et iPad :** Icône Partager, puis « Ajouter à l'écran d'accueil ».
- **Firefox :** sous Windows, à partir de la version 143, cliquez sur l’icône « Ajouter l’onglet à la barre des tâches » à droite de la barre d’adresse ; elle n’existe pas en navigation privée. Vos designs restent tels quels. Ailleurs, layerling démarre hors ligne dans un onglet.

Vous pouvez fermer l'indice sur la page d'accueil avec {{ui:installHint.dismiss}}. Le fait de démarrer une deuxième fois l'application installée dans Chrome ou Edge amène la fenêtre ouverte au premier plan au lieu d'en ouvrir une autre.

Sur un ordinateur, un layerling installé dans Chrome ou Edge s'enregistre aussi comme programme pour les fichiers `.lyl` : un double-clic sur un design dans le gestionnaire de fichiers l'ouvre dans layerling, et [[Ctrl]]+[[S]] enregistre de nouveau dans ce fichier. Il fait de même pour les fichiers `.stl` et `.3mf`, qui s'ouvrent comme un nouveau design, comme avec {{ui:dashboard.importGeometry}} sur la page d'accueil. Pour définir layerling par défaut pour eux, choisissez-le sous Ouvrir avec et laissez le système l'utiliser toujours. Sur Android, cela ne fonctionne pas, le navigateur n'y propose pas d'association de fichiers pour les applications web installées ; ouvrez un design avec {{ui:dashboard.importGeometry}} sur la page d'accueil.

## Mises à jour

Lorsqu'une version plus récente existe, layerling l'affiche sur la page d'accueil. Grâce à {{ui:dashboard.updateBannerLink}}, vous lisez ce qui a changé. Le numéro de version est en bas à droite. Sur layerling.com, vous disposez de la nouvelle version après avoir rechargé la page. Une copie qui tourne sur votre propre ordinateur affiche à la place {{ui:dashboard.updateBannerLocalLink}} : fermez la fenêtre « layerling server » et relancez layerling avec « Start layerling », et elle télécharge la mise à jour d'elle-même.

Sur layerling.com et sur d'autres serveurs Web, une page ouverte remarque d'elle-même une mise à jour. Il demande sa version au serveur de temps en temps, lorsque vous revenez à l'onglet, et immédiatement si un fichier programme dont il avait besoin a disparu. Lorsqu'une nouveauté a été installée entre-temps, une carte en bas à droite l'indique et répertorie les nouveautés. {{ui:newVersion.reload}} écrit d'abord le design que vous avez ouvert dans le navigateur, puis charge à nouveau la page ; le design revient tel que vous l'avez laissé. {{ui:newVersion.later}} retient la carte pendant 15 minutes. Recharger bientôt : une page qui reste sur l'ancienne version peut charger des parties de la nouvelle qui ne correspondent pas. La même carte apparaît lorsque cela s'est déjà produit : les travailleurs de CAO, qui se chargent uniquement lorsque vous en avez besoin pour la première fois, indiquent de quelle version ils proviennent, et si ce n'est pas la propre de la page - après une mise à jour ou avec une copie stockée d'une ancienne version - la carte demande un rechargement avant que les deux ne se comprennent mal.

Lorsque layerling est ouvert dans plusieurs onglets, ils se surveillent : si un autre onglet exécute déjà une version plus récente, une note en bas de l'ancien onglet vous demande de le recharger. Et si le même design est ouvert dans deux onglets, les deux vous avertissent, car ils s'enregistrent automatiquement et s'écraseraient mutuellement. Si vous ouvrez layerling dans un onglet supplémentaire alors qu'un autre est déjà ouvert, le nouvel onglet suggère de continuer dans l'ancien et propose de se fermer. Si vous voulez exprès deux onglets, par exemple pour deux designs côte à côte, cliquez ici sur {{ui:tabs.keepHere}}. Ce guide s'ouvre également dans un onglet qui lui est propre : alors que layerling est ouvert à côté, son bouton en haut à droite indique "Retour à l'éditeur" et ferme le guide au lieu d'ouvrir l'éditeur une seconde fois.

## Langue et apparence

Vous choisissez la langue en haut à droite, dans la liste des langues. La palette de couleurs à côté propose {{ui:theme.short.system}} (suit le système d'exploitation), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} et {{ui:theme.short.graphite}}, un gris foncé neutre.

Si vous n'en avez besoin que de quelques-unes, {{ui:common.languageChoose}} en bas de la liste ne garde que celles que vous cochez ; {{ui:common.languageShowAll}} les ramène toutes.

## Exécutez-le vous-même

layerling est un logiciel libre (AGPL-3.0) et peut être exécuté sur votre propre ordinateur ou serveur, par exemple dans un atelier, un club ou une école. Il existe plusieurs manières, décrites dans le [README sur GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started) :

- **Le démarrage rapide sous Windows :** Une seule ligne dans PowerShell installe tout et met un raccourci sur le bureau. Lorsque layerling est déjà en cours d'exécution, un autre double-clic ne démarre aucun deuxième serveur et ouvre uniquement la page.
- **Docker :** Pour les appareils NAS et les serveurs domestiques, sans qu'il soit nécessaire d'installer Node.js. Chaque version se présente sous la forme d'une image prête à l'emploi `henmedia/layerling` sur Docker Hub (également `ghcr.io/henmedia/layerling`) pour amd64 et arm64 ; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` le démarre et sur un NAS, vous le recherchez dans le registre du gestionnaire de conteneurs. Le volume `layerling-thumbnails` conserve les images d'aperçu de la page d'accueil lors d'une mise à jour ; sans lui, elles manquent à chaque recréation du conteneur, jusqu'à ce que vous ouvriez le design.
- **Exportation statique :** Le résultat est des fichiers simples que n'importe quel serveur Web peut servir. Ils appartiennent à la racine d'une adresse (`https://layerling.example.com/` ou `http://192.168.0.5:8080/`), pas dans un sous-dossier et non ouverts depuis le disque ; le README contient les étapes. Avec un dossier inscriptible `store` à côté de `index.html` et PHP sur le serveur, il devient également le stockage partagé pour les designs.

Le pont MCP pour les assistants IA existe uniquement dans le serveur de développement ou dans une copie que vous hébergez vous-même et qui l’active, voir [Construire avec une IA](chapter:ai-with-mcp).

## Utiliser layerling à l'école et en classe

layerling ne demande ni compte ni inscription : une classe peut donc commencer tout de suite dans le navigateur ou dans l'application installée hors ligne. Les codes de classe intégrés, les comptes élèves ou les listes de suivi de tutoriels ne font volontairement pas partie de layerling, mais ses réglages et ses options serveur couvrent les configurations habituelles d'une salle de classe :

- **Commandes familières et barre d'outils épurée :** {{ui:workspace.classicLook}} met en place le plan de travail blanc, la grille millimétrée, les lignes d'arêtes et l'éclairage par le haut connus de Tinkercad, et {{ui:workspace.selectBeforeMoving}} évite les déplacements involontaires. Pour les plus jeunes classes, {{ui:workspace.simpleMode}} (un lien se terminant par `?mode=simple`, ou `LAYERLING_SIMPLE_MODE=always` sur un serveur) réduit le ruban et la bibliothèque de formes aux outils essentiels, agrandit les boutons et retire les liens externes de la page d'accueil. Sur un serveur auto-hébergé, `LAYERLING_EDITOR_PROFILE` permet d'adapter les outils du ruban et les valeurs par défaut pour chaque classe.
- **Modèles de départ et consignes de cours :** Un fichier `.lyl` transporte non seulement les corps 3D et leur historique, mais aussi des [notes](chapter:measuring-and-notes) épinglées sur le plan de travail ou sur des pièces ainsi que des [{{ui:editor.attachments}}](chapter:files-and-saving) (fiches d'exercices en `.md`, `.txt`, images ou PDF). Distribuez un fichier `.lyl` de départ partiel à ouvrir par les élèves, ou placez-le dans un dossier partagé du serveur où les élèves choisissent {{ui:dashboard.openCopy}} afin que chacun travaille sur sa propre copie sans modifier le modèle.
- **Stockage centralisé sur le réseau ou le serveur de l'établissement :** Sur les postes partagés d'une salle informatique où les données du navigateur sont réinitialisées ou où les élèves changent de place, lancez layerling avec `LAYERLING_SHARED_PROJECTS_DIR` et `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (voir [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) pour que {{ui:dashboard.newOnServer}} reste verrouillé activé et que chaque design soit enregistré sous forme de fichier `.lyl` sur le serveur.
- **Dossiers séparés par élève et suivi par l'enseignant :** Sur le réseau local de confiance d'une classe, des sous-dossiers par classe ou par élève dans le dossier partagé du serveur permettent à l'enseignant d'ouvrir n'importe quel design directement depuis la page d'accueil lorsqu'un élève a besoin d'aide. Lorsque les élèves doivent se connecter et ne voir que leurs propres fichiers, placez un proxy inverse d'authentification (HTTP Basic Auth ou le SSO de l'établissement tel qu'Authelia, oauth2-proxy ou Cloudflare Access) devant layerling et définissez `LAYERLING_USER_HEADER` : chaque élève dispose d'un dossier isolé `.users/<user>/`, tandis que l'enseignant peut consulter, alimenter ou ouvrir n'importe quel fichier `.users/<user>/*.lyl` depuis le répertoire du serveur.
- **Accès pour l'enseignant :** Indiquez dans `LAYERLING_TEACHERS` les noms de connexion des enseignants, séparés par des virgules (par exemple `LAYERLING_TEACHERS=prof@ecole.fr`). Leur onglet du serveur affiche alors un dossier {{ui:shared.studentsFolder}} avec les dossiers de tous les élèves, en lecture seule : ouvrir le design d'un élève en fait une copie dans le dossier de l'enseignant, et le fichier de l'élève reste tel quel.
- **Un outil de classe prêt à l'emploi :** [classling](https://github.com/ProggroP/classling) est un projet indépendant (AGPL-3.0), qui ne fait pas partie de layerling et que nous n'avons pas testé. Les enseignants créent des classes avec un code, les élèves se connectent avec le code de la classe et un pseudo, sans e-mail, et les enseignants distribuent des designs de départ et voient le travail de chacun. Il fonctionne sur un hébergement PHP ordinaire devant l'export layerling non modifié et utilise `LAYERLING_USER_HEADER` et `LAYERLING_TEACHERS`.

## Aide et commentaires

- Dans l'éditeur, la zone {{ui:editor.group.help}} contient le {{ui:editor.guide}} avec les mouvements les plus importants et l'aperçu des [raccourcis clavier](chapter:shortcuts). Chaque section du guide rapide comporte un point d'interrogation qui mène au chapitre correspondant ici. En haut du guide rapide, {{ui:guide.fullGuide}} ouvre ce guide ; la recherche de commandes ([[Ctrl]]+[[K]]) le trouve aussi.

![Le guide rapide dans l'éditeur. Les vidéos réalisées par d'autres sont répertoriées en haut et chaque section comporte un point d'interrogation.](shot:quick-guide)

- Les questions, souhaits et rapports de bogues sont les bienvenus sur le [forum](https://forum.drucktipps3d.de/forum/board/127-layerling/) et sur [GitHub](https://github.com/henmedia/layerling/discussions).
- Ce qui a changé dans quelle version se trouve dans les notes de version, que vous trouvez en bas de la page d'accueil et de l'éditeur.
