---
title: Questions fréquentes
summary: Des réponses courtes aux questions les plus fréquentes, sur l'enregistrement, les grands modèles, les congés, l'IA et l'impression, chacune avec le chemin vers l'explication complète.
contents: questions
---

Chaque réponse est courte et se termine par l'endroit de ce guide qui l'explique en entier. Le champ de recherche en haut trouve une question par n'importe lequel de ses mots.

## Enregistrement et sauvegardes

### Où sont enregistrés mes designs, et y a-t-il un cloud ?

Dans le navigateur de votre propre ordinateur. Il n'y a ni compte ni cloud, et rien n'est envoyé en ligne ; chaque modification s'enregistre toute seule. La personne qui fait tourner layerling sur son propre serveur peut aussi y conserver des designs dans un dossier partagé.

Pour en savoir plus : [Où vivent vos designs](chapter:files-and-saving#ou-vivent-vos-designs)

### Mes designs ont disparu. Que s'est-il passé ?

Les designs se trouvent dans un seul navigateur, sur un seul ordinateur. Ils disparaissent quand les données que le navigateur gardait pour la page ont été effacées, et ils n'apparaissent pas dans un autre navigateur ni sur un autre ordinateur. Chrome le fait chaque fois que toutes ses fenêtres se ferment, application installée comprise, s'il est réglé pour supprimer les données des sites à la fermeture ; désactivez-le sous `chrome://settings/content/siteData`. Le thème et les autres réglages reviennent alors aussi à leurs valeurs par défaut. Safari sur Mac, iPhone et iPad supprime les données d'une page après sept jours sans visite, sauf si layerling est installé comme application. Si vous avez une sauvegarde, {{ui:dashboard.restoreBackup}} sur la page d'accueil ramène les designs, avec leurs dossiers et leurs images. Si la carte d'un design est toujours là mais que son contenu a disparu, layerling ne l'ouvre pas vide, afin que rien ne soit enregistré par-dessus ; récupérez-le avec {{ui:dashboard.restoreBackup}} ou {{ui:backups.title}}. Si des designs ont perdu leur contenu, {{ui:dashboard.backupAll}} les nomme avant de sauvegarder, et le dossier de sauvegarde reste tel quel, pour qu'une sauvegarde plus ancienne qui les contient encore ne soit pas écrasée.

Pour en savoir plus : [Vos designs, votre sauvegarde](chapter:files-and-saving#vos-designs-votre-sauvegarde)

### Comment tout sauvegarder, aussi automatiquement dans un dossier ?

{{ui:dashboard.backupAll}} sur la page d'accueil rassemble tous les designs dans un seul fichier ZIP. En plus, layerling garde de lui-même des versions précédentes de chaque design et, dans Chrome et Edge, il peut écrire chacune d'elles, sous forme de fichier .lyl, dans un dossier que vous choisissez. Les versions gardées dans le navigateur disparaissent avec les données du navigateur ; elles ne remplacent donc ni le ZIP ni le dossier.

Pour en savoir plus : [Versions précédentes](chapter:files-and-saving#versions-precedentes)

### Pourquoi le navigateur dit-il que mon dossier de sauvegarde contient des fichiers système ?

Le message vient du navigateur, pas de layerling, et ne signifie pas qu'il y a un problème avec vos fichiers. Chrome et Edge n'ouvrent les dossiers Téléchargements, Documents et Bureau eux-mêmes à aucune page web, quel que soit leur contenu. Créez un dossier à l'intérieur, par exemple « layerling backups » dans Téléchargements, et choisissez-le sous {{ui:backups.folder}}. Un dossier sur un autre disque ou synchronisé avec le cloud reste plus sûr, car il survit à une panne de disque.

Pour en savoir plus : [Versions précédentes](chapter:files-and-saving#versions-precedentes)

### Comment sauvegarder dans un dossier sur iPhone ou iPad ?

Sur iPhone et iPad, {{ui:dashboard.backupAll}} transmet le fichier ZIP au menu de partage. Choisissez-y « Enregistrer dans Fichiers » et un dossier, par exemple sur l'iPad ou dans iCloud Drive. Si l'emballage prend plus de temps, un toucher sur {{ui:status.backupShareNow}} dans le message ouvre le menu, car Safari exige pour cela un toucher récent. Si vous fermez le menu sans enregistrer, le message propose {{ui:status.saveAsDownload}}. En téléchargement, Safari demande s'il faut télécharger le fichier « sur layerling.com » ; cela signifie : depuis layerling.com.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#backing-up-and-passing-on)

### Les fichiers de Dropbox manquent dans layerling sur un iPad. Que faire ?

layerling ne voit que ce que l'app Fichiers affiche, car la fenêtre de fichiers d'un iPad est celle du système. Si des dossiers ou des fichiers y manquent alors que l'app Dropbox les montre, ouvrez Dropbox sur l'iPad, allez dans Account → Settings → Files et choisissez « Convert all to classic integration ». Ouvrez ensuite Fichiers et regardez Dropbox de nouveau.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#backing-up-and-passing-on)

### Quels ZIP de sauvegarde dois-je garder ?

Chaque ZIP de {{ui:dashboard.backupAll}} contient tous les designs de ce navigateur à ce moment-là, avec leurs dossiers et vos formes personnelles : le plus récent suffit donc à tout récupérer. Les ZIP plus anciens ne servent que pour un design supprimé depuis ou pour un état antérieur d'un design. Garder les derniers et un par mois suffit largement.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#backing-up-and-passing-on)

### Comment emmener un design sur un autre ordinateur ou dans un autre navigateur ?

Enregistrez-le comme fichier .lyl depuis la fenêtre d'export, puis ouvrez ce fichier sur l'autre ordinateur depuis la page d'accueil. Pour tous les designs à la fois, utilisez {{ui:dashboard.backupAll}} ici et {{ui:dashboard.restoreBackup}} là-bas ; les designs déjà présents ne sont pas ajoutés deux fois. Si la sauvegarde a une version plus récente d'un design déjà présent, la question vous est posée : {{ui:backupDiffers.replace}} ou {{ui:backupDiffers.copy}}. Deux ordinateurs restent ainsi identiques : {{ui:dashboard.backupAll}} sur l'un, {{ui:dashboard.restoreBackup}} sur l'autre.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission)

### Que se passe-t-il si j'efface les données du navigateur ?

Les designs enregistrés dans ce navigateur sont supprimés, tout comme les versions précédentes que layerling y gardait. Un ZIP créé avec {{ui:dashboard.backupAll}}, vos fichiers .lyl et un dossier de sauvegarde sur votre disque ne sont pas touchés. Sauvegardez d'abord, effacez ensuite.

Pour en savoir plus : [Vos designs, votre sauvegarde](chapter:files-and-saving#vos-designs-votre-sauvegarde)

### Mes réglages ne restent pas pour les nouveaux designs. Que faire ?

Les changements dans la fenêtre des réglages s'appliquent au design ouvert. Pour que chaque nouveau design, et chaque fichier STL ou 3MF que vous ouvrez, commence avec eux, appuyez sur {{ui:workspace.makeDefault}} en bas de la fenêtre des réglages ; le bouton affiche alors {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} dans les propriétés d'une forme ne garde que la taille, les réglages et la couleur de ce type de forme. Un fichier .lyl apporte ses propres réglages ; {{ui:workspace.useMyDefault}} donne les vôtres à un tel design. Sur layerling.com, la valeur par défaut est gardée dans le stockage du navigateur : effacer les données du navigateur, même à sa fermeture, la supprime.

Pour en savoir plus : [La fenêtre des réglages](chapter:view-and-workplane#la-fenetre-des-reglages)

### Comment réutiliser des pièces dans d'autres designs ?

Une pièce à placer dans de nombreux designs se range dans {{ui:myShapes.title}} : sélectionnez-la, ouvrez la bibliothèque de formes et cliquez sur {{ui:myShapes.saveSelection}}. Vous l'insérez ensuite dans n'importe quel design d'un clic ou en la faisant glisser. Si les pièces sélectionnées doivent plutôt former un design à part, point de départ d'autre chose, utilisez {{ui:newFromSelection.command}} (ou [[Maj]]/[[Ctrl]]+clic sur le bouton plus) ; vous pouvez laisser le design ouvert inchangé, en retirer les pièces copiées ou ouvrir le nouveau design tout de suite.

Pour en savoir plus : [Formes personnalisées](chapter:shapes#formes-personnalisees), [Nouveau design depuis la sélection](chapter:shapes#nouveau-design-depuis-la-selection)

### Comment revenir à un état antérieur ?

L'annulation revient en arrière étape par étape. La vue historique montre chaque étape avec un curseur sans modifier le design, et peut créer un nouveau design à partir de n'importe laquelle. Pour un état datant de plus tôt dans la journée ou de la semaine dernière, la liste des versions précédentes ouvre une ancienne version comme nouveau design et laisse le design actuel tel quel.

Pour en savoir plus : [Rétrospective : la vue historique](chapter:select-and-arrange#retrospective-la-vue-historique) et [Versions précédentes](chapter:files-and-saving#versions-precedentes)

### Les fichiers STL et 3MF peuvent-ils aller directement dans le dossier de mon projet ? Et comment retrouver un téléchargement ?

Dans Chrome et Edge, le premier export d'un design demande où enregistrer, et les exports suivants écrivent dans ce même fichier sans rien demander. Le design lui-même (LYL) fonctionne de la même façon, et [[Ctrl]]+[[S]] enregistre de nouveau dans son fichier. Firefox et Safari téléchargent toujours ; dans les réglages du navigateur, vous pouvez lui faire demander où enregistrer chaque fichier. Si vous voulez un téléchargement à chaque fois, activez dans les paramètres {{ui:workspace.stlAsDownload}} pour STL et 3MF, et {{ui:workspace.lylAsDownload}} pour le design.

Pour en savoir plus : [Exportation](chapter:files-and-saving#exportation) et [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission)

### La fenêtre d'enregistrement s'est fermée et il n'y a pas de fichier. Pourquoi ?

Le navigateur signale une fenêtre qu'il n'a pas pu utiliser de la même façon qu'une fenêtre que vous avez annulée, et un fichier bloqué par un antivirus ne peut pas non plus être écrit. Le message en haut propose alors {{ui:status.saveAsDownload}}, qui place le fichier dans vos téléchargements. Pour ne plus passer du tout par cette fenêtre, activez {{ui:workspace.lylAsDownload}} et {{ui:workspace.stlAsDownload}} dans les paramètres.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission)

## Installation et mises à jour

### Y a-t-il une application à télécharger ?

layerling s'installe depuis le navigateur : il a alors sa propre icône et sa propre fenêtre, et démarre sans réseau. Il n'y a pas de programme d'installation à télécharger, et il n'y en aura pas non plus pour Windows, macOS, iOS, iPadOS, Linux ni aucun autre système : la version du navigateur fonctionne déjà sur presque toutes les plateformes, il faudrait reconstruire une version pour chaque système à chaque mise à jour, cela coûte de l'argent, et les applications pour les appareils Apple ne peuvent être construites que sur du matériel Apple. De telles versions n'apporteraient aucun avantage en matière de performances, de sécurité ou autre, plutôt le contraire : elles apporteraient un surcroît de lest, car chacune devrait embarquer son propre serveur web. L'original se trouve uniquement sur layerling.com. **Ne téléchargez et n'exécutez aucun programme d'installation « layerling », pour quelque système que ce soit, provenant d'un autre site :** il ne vient pas de layerling et peut contenir un logiciel malveillant. Pour être sûr, procurez-vous layerling toujours et uniquement sur layerling.com. Pour faire tourner votre propre copie, il existe un démarrage rapide pour Windows, un pour le Mac et une image Docker.

Pour en savoir plus : [Installation en tant qu'application](chapter:offline-and-install#installation-en-tant-qu-application) et [Exécutez-le vous-même](chapter:offline-and-install#executez-le-vous-meme)

### layerling fonctionne-t-il sans internet ?

Oui, après la première visite il démarre sans réseau, de préférence installé comme application — une fois la copie hors ligne enregistrée en arrière-plan, le noyau CAO est lui aussi conservé sur votre ordinateur. Seuls les jeux de caractères japonais et chinois et les images du guide sont chargés à la demande. Parmi les langues de l'interface, la copie hors ligne contient l'anglais et celles que vous utilisez ici ; choisissez-en une autre une fois pendant que vous êtes connecté, et elle fonctionne aussi hors ligne.

Pour en savoir plus : [Installation en tant qu'application](chapter:offline-and-install#installation-en-tant-qu-application)

### Comment obtenir une mise à jour ?

Elle arrive toute seule. Une page ouverte remarque une nouvelle version et affiche une carte avec les nouveautés ; {{ui:newVersion.reload}} enregistre d'abord le design ouvert, puis charge la nouvelle version. La page d'accueil signale aussi une version plus récente.

Pour en savoir plus : [Mises à jour](chapter:offline-and-install#mises-a-jour)

### Comment héberger layerling sur mon propre ordinateur ou serveur ?

Il existe un démarrage rapide en une ligne pour Windows et Mac, une image Docker prête à l'emploi (`henmedia/layerling` sur Docker Hub et `ghcr.io/henmedia/layerling` pour amd64 et arm64) ainsi qu'un export statique pour tout serveur web. Servez l'export statique à la racine d'une adresse (pas dans un sous-dossier ni ouvert directement depuis le disque) ; avec un dossier `store` accessible en écriture et PHP, il offre aussi un stockage partagé. Sous Docker ou Node, `LAYERLING_SHARED_PROJECTS_DIR` active le stockage serveur partagé, et une copie locale fournit aussi le pont MCP pour les outils d'IA.

Pour en savoir plus : [Exécutez-le vous-même](chapter:offline-and-install#executez-le-vous-meme)

### Ma propre copie s'arrête avec « JavaScript heap out of memory ». Que faire ?

Le petit serveur sur votre ordinateur a manqué de mémoire pendant qu'il préparait layerling. Cela arrivait sur des ordinateurs avec environ 8 GB de mémoire ; les versions récentes en demandent beaucoup moins. Fermez la fenêtre « layerling server » et lancez layerling avec le raccourci « Start layerling » : il récupère d'abord la mise à jour. Si vous avez téléchargé layerling en fichier ZIP, téléchargez la version actuelle. En attendant que votre copie fonctionne à nouveau, vous pouvez utiliser layerling.com, qui n'a pas besoin de serveur sur votre ordinateur. Les designs de votre propre copie n'y apparaissent pas, car le navigateur les garde séparément pour chaque adresse ; ils ne sont pas perdus.

Pour en savoir plus : [Exécutez-le vous-même](chapter:offline-and-install#executez-le-vous-meme)

### Quels navigateurs et quelles tablettes conviennent ?

Chrome, Edge, Firefox et Safari, sur un ordinateur, une tablette ou un téléphone ; la vue 3D a besoin de WebGL. Seuls Chrome et Edge savent faire certaines choses : écrire dans vos propres fichiers et dossiers, utiliser le dossier de sauvegarde et ouvrir les fichiers .lyl par un double-clic. Sur une tablette, un doigt fait ce que fait le bouton gauche de la souris. Brave peut aussi écrire dans vos fichiers et le dossier de sauvegarde si vous ouvrez `brave://flags`, mettez **File System Access API** sur Enabled et relancez Brave ; c'est désactivé au départ. Sur tablette, un appui long ouvre le menu contextuel avec {{ui:contextMenu.selectMultiple}}, deux doigts zooment et déplacent la vue, et {{ui:camera.touchRotate}} ainsi que le bouton des poignées tactiles dans la barre de vue évitent les déplacements involontaires ; un Apple Pencil ou un S Pen est plus précis que le doigt. Sur iPad ou iPhone, installez layerling via Partager → « Sur l'écran d'accueil » afin que la règle des sept jours de Safari ne supprime pas vos projets.

Pour en savoir plus : [Doigts et stylet](chapter:tablet-and-touch#doigts-et-stylet)

### Pourquoi ma barre de vue est-elle sur deux colonnes ?

Parce que la vue 3D n'est pas assez haute pour une seule colonne ; sur deux, aucun bouton ne passe sous le bord inférieur. Des commandes plus grandes ({{ui:workspace.toolbarSize}}) demandent plus de hauteur : sur une colonne, la barre veut une fenêtre de navigateur d'environ 1030 px de haut avec des commandes moyennes et d'environ 1430 px avec des grandes. Avec {{ui:workspace.measureBar}} activé, la barre compte trois boutons de moins et reste sur une colonne dès environ 920 px (moyennes) ou 1270 px (grandes).

Pour en savoir plus : [La barre de vue](chapter:view-and-workplane#the-view-bar)

### Ma souris 3D n'est pas reconnue ou tourne à l'envers. Que faire ?

Dans Chrome ou Edge, ouvrez les réglages, cliquez sous {{ui:workspace.controls}} sur {{ui:workspace.spaceMouseConnect}} et choisissez l'appareil ; il ne faut le faire qu'une fois. Certaines souris 3D sont aussi reconnues par le navigateur comme une manette de jeu : layerling l'utilise alors dès que vous bougez le capuchon, sans ce clic. Une direction à l'envers se coche sous le bouton ; chacune des deux méthodes garde ses cases à part. Les boutons supplémentaires de la souris ne sont pas utilisés. Dans Firefox et Safari, ou avec 3DxWare, le pilote de 3Dconnexion, cochez plutôt {{ui:workspace.spaceMouse3dx}} : 3DxWare déplace alors la vue dans tous les navigateurs, et les boutons de la souris peuvent lancer des commandes de layerling, réglées dans les paramètres de 3DxWare. La vue reste toujours horizontale : incliner le capuchon vers la gauche ou la droite ne la déplace donc pas.

Pour en savoir plus : [Se déplacer](chapter:view-and-workplane#moving-around)

### Quand je déplace la vue, mon design se ferme et la page d’accueil apparaît. Pourquoi ?

Une souris à molette inclinable peut envoyer « Précédent » au navigateur si vous appuyez sur la molette un peu de travers. Tant que vous maintenez le bouton du milieu, layerling ignore Précédent. Si une inclinaison ou un bouton latéral vous fait encore sortir, ouvrez les réglages et désactivez {{ui:workspace.browserBackLeaves}} sous {{ui:workspace.controls}}.

Pour en savoir plus : [Se déplacer](chapter:view-and-workplane#moving-around)

### Un clic sur Haut du cube de vue fait tourner tout mon design. Pourquoi ?

Haut tourne toujours la vue pour que l'avant du plateau soit en bas. Si vous regardiez de derrière ou de côté, le design pivote pour y arriver. Pour garder la vue tournée comme elle est, ouvrez les réglages et, sous {{ui:workspace.appearance}}, activez {{ui:workspace.viewCubeKeepsTurn}} : Haut et Bas, ainsi que les touches [[5]] et [[6]], regardent alors droit vers le bas ou vers le haut et gardent la rotation, arrondie au quart de tour le plus proche.

Pour en savoir plus : [Apparence : la vue](chapter:view-and-workplane#appearance-the-view)

### Cliquer sur une face du cube de vue verrouille la vue. Comment la tourner librement ?

Avec {{ui:workspace.viewCubeLocksSideView}} activé (désactivé par défaut), un clic sur une face du cube de vue ou les touches [[1]] à [[6]] maintiennent la vue à plat sur ce côté jusqu'à ce que vous la libériez avec [[Esc]], le cadenas sur le cube ou la même face. Pour pouvoir tourner la vue librement tout de suite, ouvrez les réglages et sous {{ui:workspace.appearance}} désactivez {{ui:workspace.viewCubeLocksSideView}}. Vaut pour tous les designs de ce navigateur.

Pour en savoir plus : [Apparence : la vue](chapter:view-and-workplane#appearance-the-view)

### Pourquoi deux faces alignées scintillent-elles, ou comment voir que deux faces sont alignées ?

Ouvrez les paramètres et cherchez {{ui:workspace.flushFaces}} sous {{ui:workspace.appearance}}. Par défaut, le réglage est sur {{ui:workspace.flushFacesHatch}}, ce qui empêche le scintillement des faces alignées et met en évidence par des hachures diagonales calmes les faces planes superposées des corps sélectionnés par rapport aux autres corps visibles (les maillages très fins de plus de 20 000 triangles sont ignorés). Choisissez {{ui:workspace.flushFacesCalm}} si vous préférez une vue calme sans aucun repère, ou {{ui:workspace.flushFacesFlicker}} pour retrouver le scintillement d'avant (qui varie selon la carte graphique et le navigateur).

Pour en savoir plus : [Apparence : flèches d'axes et lignes de bord](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Les cotes ou les poignées cachent ma petite pièce. Comment les masquer ?

[[Q]] masque les cotes et [[Maj+Q]] les poignées autour de la sélection ; la même touche les fait revenir. Les flèches du clavier et le glisser fonctionnent toujours, et maintenir [[V]] montre tout un instant. Pour en masquer davantage, comme la grille ou les lignes guides, utilisez {{ui:detail.title}} dans la barre de vue.

Pour en savoir plus : [Niveau de détail](chapter:view-and-workplane#niveau-de-detail)

### Comment déplacer une forme verticalement vers le haut ou le bas avec les touches fléchées ?

Sélectionnez la forme et appuyez sur [[Ctrl]]+[[↑]] ou [[Ctrl]]+[[↓]] ([[Cmd]] sur Mac) pour la monter ou l'abaisser, quelle que soit la vue. Sur la plaque de base, c'est tout droit vers le haut et le bas ; sur un plan de travail que vous avez posé, le déplacement se fait perpendiculairement à ce plan. Sans [[Ctrl]], les touches fléchées déplacent la forme sur le plan de travail et suivent la vue : [[↑]] l'éloigne toujours de vous. Vue de dessus (cube de vue en haut à gauche, « Haut »), elles correspondent exactement aux directions de l'écran.

Pour en savoir plus : [Déplacer au clavier](chapter:shapes#deplacer-au-clavier)

### Puis-je déplacer les panneaux d'outils ou les menus sur un deuxième écran ?

Non. Comme layerling fonctionne dans le navigateur plutôt que comme une application de bureau native, les navigateurs n'autorisent pas à faire glisser des panneaux hors de la fenêtre du navigateur vers un autre écran et limitent les fenêtres contextuelles ou séparées parce qu'elles sont souvent utilisées de façon abusive — et chaque navigateur les gère différemment. Placer les menus interactifs dans des fenêtres séparées empêcherait aussi de glisser des formes sur le plan de travail, ferait perdre le focus clavier aux raccourcis et introduirait des bogues propres à chaque navigateur. Pour travailler sur deux écrans, utilisez {{ui:camera.secondView}} dans la barre de vue afin d'ouvrir une deuxième vue 3D du modèle dans sa propre fenêtre ; dans la fenêtre principale, les panneaux d'outils peuvent être déplacés librement ou repliés pour dégager le plan de travail.

Pour en savoir plus : [Une deuxième vue dans sa propre fenêtre](chapter:view-and-workplane#une-deuxieme-vue-dans-sa-propre-fenetre)

## IA

### Quelle est la façon la plus simple de mettre en place une IA ?

Donnez à une IA capable de travailler sur votre ordinateur l'adresse `https://github.com/henmedia/layerling` et demandez-lui d'installer pour vous layerling avec son serveur MCP. Il lui faut un programme tel que l'onglet Code de l'application Claude, Claude Code, Codex, Antigravity ou Grok Build. Pour Windows et Mac, le guide donne aussi les étapes une par une.

Pour en savoir plus : [Pas à pas pour débutants](chapter:ai-with-mcp#pas-a-pas-pour-debutants)

### Pourquoi l'IA n'arrive-t-elle pas à joindre layerling.com ?

Le pont entre l'IA et l'éditeur n'existe que dans une copie de layerling qui tourne sur votre propre ordinateur. Sur layerling.com, il est toujours désactivé, et un chat dans le navigateur ne peut rien installer. L'IA a donc besoin d'un layerling lancé en local et d'un programme qui parle MCP.

Pour en savoir plus : [Configuration](chapter:ai-with-mcp#configuration)

### L'application installée est-elle une copie locale ?

Non, si vous l'avez installée depuis layerling.com : c'est toujours layerling.com dans sa propre fenêtre, même si elle démarre aussi sans internet. Avec une copie locale, un petit serveur tourne sur votre ordinateur, et c'est par lui que l'IA parle à l'éditeur en MCP ; l'application web n'a pas ce serveur. Après le démarrage rapide, votre propre copie tourne à l'adresse `http://127.0.0.1:3000/`.

Pour en savoir plus : [Configuration](chapter:ai-with-mcp#configuration)

### Quelle IA convient, et combien cela coûte-t-il ?

N'importe quel programme qui parle MCP ; le guide décrit Claude, Codex, Antigravity et Grok Build. Un chat sur un site web ou dans une application mobile ne peut pas atteindre layerling, car il ne peut rien lancer sur votre ordinateur. layerling lui-même ne coûte rien. Le coût de l'IA dépend de son fournisseur : l'onglet Code de l'application Claude, par exemple, fait partie des abonnements Claude payants.

Pour en savoir plus : [Configuration](chapter:ai-with-mcp#configuration)

### Gemini CLI ne fonctionne plus : que faire ?

Depuis juin 2026, Google ne permet plus aux comptes personnels d'utiliser Gemini CLI. Prenez plutôt Google Antigravity, l'application ou son outil en ligne de commande `agy` : il trouve tout seul la skill de layerling dans le dossier du projet, et le serveur MCP s'inscrit dans sa configuration globale.

Pour en savoir plus : [Antigravity](chapter:ai-with-mcp#antigravity)

### Comment ma propre copie reçoit-elle les mises à jour ?

Si vous la lancez avec le raccourci « Start layerling », elle récupère la dernière version à chaque démarrage, serveur MCP compris. Si elle a été lancée autrement, par exemple par l'IA avec `npm run dev`, elle reste telle quelle : lancez-la désormais avec le raccourci, ou demandez à l'IA de mettre layerling à jour (`git pull` et `npm install`) et de le relancer. Relancez ensuite aussi le client IA pour qu'il voie les nouveaux outils. Tant que layerling tourne encore, le raccourci ne fait que le rouvrir : fermez d'abord la fenêtre « layerling server ». La fenêtre qu'ouvre le raccourci indique s'il a fait la mise à jour ou pourquoi il l'a sautée, par exemple parce que des fichiers du dossier ont été modifiés. Pour garder la version telle quelle et ne pas mettre à jour, créez dans le dossier layerling un fichier vide nommé no-update.txt ; supprimez-le pour retrouver les mises à jour. Vous n'avez pas besoin du zip des notes de version.

Pour en savoir plus : [Configuration](chapter:ai-with-mcp#configuration)

### Quelles données sont transmises au fournisseur de l'IA ?

Ce que l'IA lit : les objets du design ouvert et les images de la vue qu'elle prend. Cela parvient au fournisseur de votre programme d'IA comme tout ce que vous y saisissez. Le pont lui-même tourne sur votre ordinateur, et sans IA rien n'en sort.

Pour en savoir plus : [Ce que l'IA peut faire](chapter:ai-with-mcp#ce-que-l-ia-peut-faire)

## Mémoire, vitesse et historique

### Pourquoi layerling devient-il lent avec mon STL ?

Un STL est un maillage de triangles, et un très grand maillage ralentit l'éditeur, occupe beaucoup de mémoire et rend l'enregistrement lent. layerling le signale après l'import à partir de 400 000 triangles dans un maillage, ou d'un million dans l'ensemble du design. Simplifiez d'abord le maillage, importez seulement les parties dont vous avez besoin, ou construisez la pièce avec les formes de layerling.

Pour en savoir plus : [Gros maillages](chapter:files-and-saving#gros-maillages)

### Pourquoi les textures de surface sont-elles longues ou ralentissent-elles mon projet ?

{{ui:inspector.surfaceTexture}} subdivise le corps en un maillage dense (jusqu'à 600 000 triangles), et chaque étape d'historique conserve une copie de ce maillage en mémoire. Appliquez la texture uniquement sur les faces visibles avec {{ui:inspector.surfaceFacesPick}} (les autres gardent peu de triangles), choisissez un {{ui:inspector.surfaceSpacing}} plus large ou un {{ui:inspector.surfaceDetail}} moindre, et appliquez-la en dernier après les découpes et arrondis. Pour garder la vue 3D fluide, activez {{ui:workspace.fastMode}} dans les réglages.

Pour en savoir plus : [Une texture de surface](chapter:shapes#une-texture-de-surface)

### Pourquoi manque-t-il des étapes dans mon historique ?

Deux choses le raccourcissent. Le réglage {{ui:workspace.savedHistory}} garde 100 étapes par design tant que vous ne le modifiez pas, et les plus anciennes sont abandonnées. Et quand un design est trop volumineux pour être enregistré avec tout son historique, layerling l'enregistre avec la moitié des étapes, puis encore la moitié, et vous le dit. Le design lui-même est toujours enregistré en entier.

Pour en savoir plus : [Historique enregistré](chapter:view-and-workplane#historique-enregistre)

### Que faire quand le stockage du navigateur est plein ?

Ne fermez pas et ne rechargez pas l'onglet : vos dernières modifications ne se trouvent que là. Mettez d'abord une copie à l'abri avec l'export au format .lyl. La note rouge de l'éditeur a pour cela le bouton {{ui:notice.designNotSavedSaveCopy}} : il télécharge le design tel qu'il est maintenant, sans son historique, et cela fonctionne même quand le stockage est plein. Faites ensuite de la place : supprimez des étapes dans la vue historique, retirez les designs dont vous n'avez plus besoin, ou sauvegardez-les puis supprimez-les.

Pour en savoir plus : [Vos designs, votre sauvegarde](chapter:files-and-saving#vos-designs-votre-sauvegarde)

### Le design n'est pas enregistré alors que le stockage est presque vide. Que faire ?

Le navigateur est souvent réglé pour supprimer les données des sites à la fermeture : il ne laisse alors à layerling.com qu'environ 300 Mo bien qu'il annonce beaucoup plus d'espace libre, refuse d'enregistrer une fois cette limite atteinte et risque aussi de supprimer vos designs lorsque toutes les fenêtres se ferment. Mettez d'abord vos designs à l'abri : celui-ci avec l'export au format .lyl, les autres avec {{ui:dashboard.backupAll}} sur la page d'accueil. Autorisez ensuite les sites à enregistrer des données sur votre appareil (dans Chrome sous `chrome://settings/content/siteData` ; cela vaut aussi pour l'application installée). Seulement si ce n'était pas la cause, supprimez les données du site layerling.com dans les paramètres du navigateur (dans Chrome sous `chrome://settings/content/all`), rouvrez layerling et récupérez tout avec {{ui:dashboard.restoreBackup}}. Si le message revient, vérifiez l'espace libre restant sur le disque. L'avis rouge se réduit en une petite bande avec la flèche en haut à droite et se déplace par sa barre de titre.

Pour en savoir plus : [Vos designs, votre sauvegarde](chapter:files-and-saving#vos-designs-votre-sauvegarde)

### Quelle taille peut avoir un design ?

Il n'y a pas un seul chiffre ; cela dépend de l'endroit où le design est conservé. Dans le navigateur, c'est le navigateur qui fixe la limite, pas layerling : Chrome et Edge laissent un site utiliser jusqu'à 60 % du disque, en général plusieurs gigaoctets pour tous vos designs ensemble. Un design, en .lyl ou enregistré d'un seul tenant, peut faire jusqu'à 512 Mo compressé et 1 Go décompressé, et un maillage importé jusqu'à environ 3,3 millions de triangles. Avec le stockage serveur sur votre propre serveur, 512 Mo par design aussi. Ce qui grossit un design, c'est surtout son historique, car chaque étape garde ses maillages. La petite barre en bas, au milieu de la fenêtre, montre où en est votre design : elle se remplit du vert au rouge en passant par le jaune et l'orange ; en la survolant, vous voyez la taille de l'historique et le remplissage du stockage du navigateur, et un clic ouvre les étapes de l'historique avec leur taille.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission)

### Mon design est trop volumineux pour être enregistré. Que faire ?

Son historique et ses maillages prennent ensemble trop de place. La limite est de 64 Mo pour les données du projet en texte brut, avant compression ; ce n'est pas la taille du fichier sur le disque, qui peut atteindre 512 Mo compressé. Le texte doit être lu d'un seul bloc dans l'onglet du navigateur et converti en objets, ce qui prend un multiple de sa taille en mémoire, et un onglet ne dispose que de quelques gigaoctets quelle que soit la RAM de l'ordinateur. layerling a déjà essayé avec moins d'étapes d'historique avant de vous le dire. Supprimez l'historique dans la vue historique, simplifiez les maillages importés les plus lourds, ou enregistrez un .lyl avec seulement l'état actuel. La note rouge dans l'éditeur comporte le bouton {{ui:historyView.delete}} : inutile d'ouvrir la vue de l'historique pour cela. Si le message dit qu'un objet est trop grand, un seul maillage ou un fichier importé dépasse ce qu'un fichier de projet peut contenir : ce n'est alors pas l'historique qui gêne, et seul le fait de simplifier ce maillage ou de retirer l'objet aide.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission) et [Simplifier un maillage importé](chapter:files-and-saving#simplifier-un-maillage-importe)

### Le navigateur n'a plus de mémoire. Qu'est-ce qui aide ?

Cela arrive avec des maillages de plusieurs millions de triangles, quand une seule étape demande plus de mémoire que n'en reçoit un onglet du navigateur. Réduisez les triangles des maillages importés avec {{ui:editor.tool.simplify}}, fermez les autres onglets et réessayez. Si cela se produit pendant l'enregistrement, un historique plus court aide aussi. La note rouge dans l'éditeur propose {{ui:historyView.delete}} pour cela.

Pour en savoir plus : [Gros maillages](chapter:files-and-saving#gros-maillages)

### Un design s'ouvre très lentement ou pas du tout. Que puis-je faire ?

Le plus souvent, son historique d'étapes d'annulation est devenu très gros. {{ui:dashboard.openWithoutHistory}}, dans le menu du design sur la page d'accueil, lit uniquement l'état actuel ; les étapes précédentes sont alors supprimées définitivement, sauvegardez donc d'abord le design si vous voulez les garder. Une version précédente issue des sauvegardes s'ouvre comme nouveau design.

Pour en savoir plus : [Sauvegarde et transmission](chapter:files-and-saving#sauvegarde-et-transmission)

### layerling saccade. Quels réglages aident ?

{{ui:workspace.fastMode}}, dans les paramètres, désactive les ombres, les lignes d'arête de tous les corps et l'inertie de la caméra, et dessine la vue à la résolution de l'écran seulement. Vérifiez que le navigateur utilise la carte graphique : `chrome://gpu` ou `edge://gpu` doit afficher « Hardware accelerated » à côté de WebGL. Les gros maillages importés sont l'autre cause fréquente.

Pour en savoir plus : [Quand layerling semble lent](chapter:view-and-workplane#quand-layerling-semble-lent)

### L'éditeur reste figé ou calcule longtemps. Attendre ou recharger ?

Attendez d'abord. Les découpes, les groupes et le travail sur les arêtes sont calculés en arrière-plan, et {{ui:status.computing}} s'affiche pendant ce temps ; les tâches longues comme l'évidement s'arrêtent d'elles-mêmes avec un message et ne changent rien. Si le noyau CAO a dû être redémarré, le message le dit et il n'est pas nécessaire de recharger. Recharger est sans risque, car chaque modification s'enregistre toute seule, avec une exception : tant que l'avis rouge {{ui:notice.designNotSavedTitle}} est affiché, exportez d'abord un .lyl.

Pour en savoir plus : [Quand layerling semble lent](chapter:view-and-workplane#quand-layerling-semble-lent)

### layerling dit qu'une partie n'a pas pu être chargée. Que faire ?

Un fichier du programme n'est pas arrivé, ou sa copie sur votre ordinateur est endommagée. Vos designs enregistrés ne sont pas touchés. Avec une connexion internet, revenez à la page d'accueil et ouvrez de nouveau le design : layerling récupère alors lui-même le fichier endommagé sur le serveur. Si le message reste, fermez complètement layerling et relancez-le quelques minutes plus tard. N'effacez pas les données du navigateur pour cela : vos designs seraient supprimés aussi.

Pour en savoir plus : [Mises à jour](chapter:offline-and-install#mises-a-jour)

### La vue 3D reste vide, ou un message dit qu'elle n'a pas pu démarrer. Que faire ?

Le navigateur n'a pas pu démarrer WebGL, qui dessine la vue 3D. La cause se trouve dans le navigateur ou dans le pilote graphique, pas dans votre design, et vos designs enregistrés ne sont pas supprimés. Fermez les autres onglets avec du contenu 3D et redémarrez le navigateur, activez l'accélération matérielle, autorisez WebGL si un réglage de confidentialité ou une extension le bloque, et mettez à jour le navigateur et le pilote graphique. Essayer un autre navigateur est un test rapide.

Pour en savoir plus : [Quand layerling semble lent](chapter:view-and-workplane#quand-layerling-semble-lent)

## Modèles importés

### En venant d'un autre logiciel CAO : quels formats puis-je importer et qu'est-ce qui est conservé ?

Importez en STEP dès que votre logiciel CAO l'exporte : le STEP apporte une géométrie CAO exacte (congés, chanfreins et faces courbes fonctionnent directement), les noms des pièces, les couleurs et les assemblages sous forme de lots imbriqués. STL, OBJ et 3MF arrivent en maillages de triangles (3MF et OBJ avec `.mtl` ou ZIP gardent les couleurs, et les faces peintes dans le trancheur restent peintes) ; utilisez {{ui:editor.tool.makeExact}} sur les pièces techniques pour retrouver des faces exactes. Pour la 2D, DXF importe les contours fermés sur 4 mm de haut avec trous séparés et vrais arcs, SVG devient un corps d'esquisse modifiable de 4 mm, et PNG/JPG sont vectorisés en esquisses.

Pour en savoir plus : [Importation](chapter:files-and-saving#importation)

### « Simplifier le maillage » ou « Rendre exact » : lequel choisir ?

{{ui:editor.tool.simplify}} garde une partie des triangles, si bien qu'un modèle lourd devient plus léger ; il reste un maillage. {{ui:editor.tool.makeExact}} reconstruit un modèle fait de plans, de cylindres, de cônes et de sphères en un vrai corps CAO : les congés et chanfreins suivent alors des arêtes nettes et un export STEP contient de vraies faces. Il accepte jusqu'à 400 000 triangles ; une figurine ou un scan reste un maillage. Pour une grande pièce technique : simplifiez d'abord, avec {{ui:simplify.keepEdges}} activé, puis rendez-la exacte.

Pour en savoir plus : [Simplifier un maillage importé](chapter:files-and-saving#simplifier-un-maillage-importe) et [Rendre exact un maillage importé](chapter:files-and-saving#rendre-exact-un-maillage-importe)

### Mon maillage a trop de triangles pour être découpé. Est-ce une limite fixe ?

Non. Les 250 000 triangles ne sont que la valeur par défaut pour la découpe des maillages importés, afin que les ordinateurs plus lents ne se bloquent pas. Enregistrez votre design, puis cliquez dans le message sur le bouton qui relève la limite ; après un groupement, il groupe de nouveau aussitôt. Vous pouvez aussi régler {{ui:workspace.booleanTriangleLimit}} vous-même, dans les paramètres sous {{ui:workspace.appearance}}, jusqu’à 5 millions. Sur un ordinateur rapide, un trou dans un maillage de 600 000 triangles prend quelques secondes ; avec 2 millions, cela peut être 20 secondes ou plus et plusieurs Go de mémoire. Si c’est trop pour votre ordinateur, réduisez d’abord le maillage avec {{ui:editor.tool.simplify}}.

Souvent, il n’est pas nécessaire de grouper : un trou que vous laissez non groupé est retiré de chaque corps séparément lors de l’exportation. C’est plus rapide, et un modèle multicolore comme une lithophanie garde ses couches de couleur, que le groupement réunirait en un seul corps. Si l’exportation reste longue et que les corps ne font que se toucher, cochez {{ui:export.keepOverlaps}} dans la fenêtre d’exportation.

Pour en savoir plus : [Simplifier un maillage importé](chapter:files-and-saving#simplifier-un-maillage-importe)

### Pourquoi une découpe échoue-t-elle, ou pourquoi mon maillage n'est-il « pas étanche » ?

Un corps ne peut être découpé que si sa surface est fermée. Si un maillage importé a des trous, layerling nomme la pièce et le nombre d'arêtes ouvertes et la laisse de côté. Il ferme lui-même les petits trous ; les plus grands doivent être réparés dans le programme d'où vient le modèle ou dans un outil de réparation de maillage. La vérification d'impression montre quel corps est ouvert.

Pour en savoir plus : [Vérifier l'impression](chapter:printing#verifier-l-impression)

### Comment bien importer un SVG ?

Un SVG arrive sous forme de corps d'esquisse, haut de 4 mm, et ses points peuvent être modifiés en mode esquisse. Saisissez la largeur en millimètres dans la fenêtre d'import avant d'importer ; sans nombre, il garde sa propre taille. Un contour qui se croise lui-même arrive avec un vide là où il se recouvre, comme le milieu d'une étoile à cinq branches dessinée d'un seul trait ; une forme dont on ne peut pas faire un solide est laissée de côté et comptée. Dans ce cas, réunissez les morceaux et fermez les contours dans le logiciel de dessin, puis importez de nouveau. Si les contours ne forment pas un corps exact, le SVG arrive sous forme de maillage, et l'éditeur le signale : un maillage n'a ni réglages de remplissage ni {{ui:nameTag.makeLayers}}. Convertissez d'abord le texte en tracés dans le logiciel de dessin : les lettres restées du texte ne sont pas lues.

Pour en savoir plus : [Importation](chapter:files-and-saving#importation)

### Comment obtenir le contour ou la silhouette d’un SVG en plusieurs couleurs ?

Un SVG en plusieurs couleurs arrive en un corps par couleur, son remplissage ne peut donc pas être réglé pour tous à la fois. Sélectionnez toutes ses parties et cliquez sur {{ui:camera.sketchFromOutline}} dans la barre de vue : leur contour commun vu du dessus devient une nouvelle esquisse, et {{ui:sketch.finishSketch}} en fait un corps. Dans ses propriétés, {{ui:prop.sketchSilhouette}} laisse les trous de côté et {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} en fait une ligne extérieure. Les parties en couleur restent telles quelles.

Pour en savoir plus : [Remplissage et silhouette](chapter:sketches#fill-and-silhouette)

### Comment rendre plein un modèle importé creux ?

Un modèle exporté avec une paroi et un intérieur vide se compose de deux surfaces : la coque extérieure et la coque intérieure. Elles vont ensemble, {{ui:inspector.separateParts}} ne les sépare donc pas. Placez dans le modèle une forme simple, comme une boîte ou une sphère, de sorte qu'elle couvre tout le vide intérieur sans dépasser de la paroi, sélectionnez les deux et cliquez sur {{ui:editor.tool.group}} : le modèle est alors plein.

Pour en savoir plus : [Regroupement](chapter:solids-and-holes#regroupement)

### Puis-je lisser un maillage ou déplacer des points isolés ?

Non. layerling est fait pour des corps exacts : il n'y a donc pas d'outil pour lisser ou sculpter une surface, ni pour tirer des points isolés. Lissez un scan ou une figurine dans MeshLab ou Blender avant de l'importer. Vous pouvez tout de même réparer un endroit d'une pièce ici : {{ui:editor.tool.deleteFace}} enlève une bosse ou un arrondi d'un corps aux faces exactes, {{ui:faceTool.title}} tire une face plane vers l'extérieur ou l'intérieur, et {{ui:editor.tool.hull}} sur deux petites boîtes, une de chaque côté d'une marche, comble la marche. Ce qui dépasse se coupe avec une forme réglée sur {{ui:inspector.hole}}.

Pour en savoir plus : [Supprimer des faces](chapter:edges-and-hollowing#supprimer-des-faces) et [Tirer une face vers l'extérieur ou l'intérieur](chapter:select-and-arrange#tirer-une-face-vers-l-exterieur-ou-l-interieur)

## Congés et chanfreins

### Comment arrondir les coins d'une boîte ou d'une plaque ?

Pour une nouvelle pièce, prenez {{ui:shape.roundedBox}} dans {{ui:library.section.basic}}, ou une {{ui:shape.box}}, qui en devient une dès que vous l'arrondissez. {{ui:prop.cornerFillet}} dans ses propriétés, ou le point sur le modèle, règle le rayon des quatre coins verticaux, et ils restent ronds quand vous changez la taille. {{ui:prop.topBottomFillet}} arrondit aussi les bords du haut et du bas ; laissez-le à 0 pour une plaque plate. Sur un corps qui existe déjà, sélectionnez-le, cliquez sur {{ui:editor.tool.fillet}}, puis sur {{ui:edge.verticalEdges}}, réglez la taille et cliquez sur {{ui:edge.apply}}.

Pour en savoir plus : [Chanfreinage et congés des bords](chapter:edges-and-hollowing#chanfreinage-et-conges-des-bords)

### Pourquoi un congé ne peut-il pas être appliqué ?

Le plus souvent, il est trop grand pour cet endroit : il déborderait sur les faces voisines, ou l'arête se courbe plus serré que le rayon. Un ou deux millimètres de moins suffisent souvent, et dans les angles aigus un congé a besoin de plus de place que son rayon ne le laisse penser. Si les arêtes ne peuvent pas être arrondies ensemble, prenez-en moins à la fois ; l'arête qui gêne est dessinée en rouge. {{ui:edge.findLargest}} cherche la taille à votre place.

Pour les arêtes extérieures, il existe aussi un détour : créez une forme simple de même contour et de mêmes dimensions, par exemple une boîte ou une capsule, chanfreinez-la ou arrondissez-la, placez-la exactement sur votre pièce, sélectionnez les deux et cliquez sur {{ui:editor.tool.intersect}}. Il ne reste que ce que les deux ont en commun, et votre pièce reçoit ainsi les mêmes arêtes. De cette façon, on ne peut qu’enlever de la matière.

Pour en savoir plus : [Chanfreinage et congés des bords](chapter:edges-and-hollowing#chanfreinage-et-conges-des-bords)

### Pourquoi mes congés ont-ils disparu après la modification de l'esquisse ?

Si vous changez l'esquisse avec {{ui:inspector.editSketch}}, le corps est reconstruit et a de nouvelles arêtes. layerling replace les congés et chanfreins sur les arêtes situées là où se trouvaient les anciennes, tant que le corps a autant d'arêtes qu'avant. Avec un coin de plus ou de moins, ils sont laissés de côté, et le message dit combien. L'annulation ramène tout.

Pour en savoir plus : [En faire un corps](chapter:sketches#en-faire-un-corps)

### Pourquoi ne puis-je pas sélectionner certaines arêtes d'un modèle importé ?

STL, OBJ et 3MF n'apportent que des triangles, et les outils d'arêtes travaillent sur des maillages de 4 000 triangles au maximum. {{ui:editor.tool.makeExact}} transforme une pièce technique en un vrai corps CAO, sur lequel un perçage a un seul bord rond qu'un congé peut suivre. Un fichier STEP apporte une géométrie exacte dès le départ.

Pour en savoir plus : [Rendre exact un maillage importé](chapter:files-and-saving#rendre-exact-un-maillage-importe)

### Comment chanfreiner ou arrondir des ouvertures sur un corps avec une texture de surface ou un maillage dense ?

{{ui:inspector.surfaceTexture}} transforme une forme en un maillage dense dépassant la limite de 4 000 triangles de {{ui:editor.tool.chamfer}} et {{ui:editor.tool.fillet}}, et descendre à 4 000 triangles avec {{ui:editor.tool.simplify}} détruirait les rainures ou motifs fins. Appliquez plutôt la texture en dernier : dissociez, cliquez sur {{ui:inspector.surfaceRemove}} ([[Alt+X]]) pour retrouver la forme exacte lisse, groupez-la avec les trous, appliquez {{ui:editor.tool.chamfer}} ou {{ui:editor.tool.fillet}} sur les bords, puis remettez {{ui:inspector.surfaceTexture}} à la fin (laissez {{ui:inspector.surfaceInside}} désactivé ou utilisez {{ui:inspector.surfaceFacesPick}} pour ne texturer que les parois extérieures). Sur un maillage STL importé, placez un {{ui:shape.cylinder}} en trou au ras de l'ouverture avec la hauteur du chanfrein, activez {{ui:inspector.keepProportions}} sous {{ui:inspector.taper}}, rendez {{ui:prop.topWidth}} plus large que {{ui:prop.bottomWidth}} de deux fois le chanfrein et groupez pour tailler un chanfrein à 45° directement dans le maillage.

Pour en savoir plus : [Une texture de surface](chapter:shapes#une-texture-de-surface) et [Chanfreinage et congés des bords](chapter:edges-and-hollowing#chanfreinage-et-conges-des-bords)

## Groupes, trous et dimensions

### Pourquoi les trous deviennent-ils ovales quand j'étire un groupe ?

Un groupe que l'on redimensionne étire tout ce qu'il contient, comme si c'était dessiné sur du caoutchouc. Dans les réglages du groupe, choisissez {{ui:inspector.groupResizeKeepParts}} sous {{ui:inspector.groupResize}} : les pièces qui traversent le groupe s'étirent, tandis que les trous et les petites pièces gardent leur taille et leur distance au côté le plus proche.

Pour en savoir plus : [Redimensionner un groupe : garder trous et petites pièces](chapter:solids-and-holes#redimensionner-un-groupe-garder-trous-et-petites-pieces)

### Pourquoi ma queue d'aronde s'agrandit-elle quand j'en fais un trou ?

Pour que l'autre moitié puisse y glisser : en tant que trou, une {{ui:shape.dovetail}} s'agrandit de chaque côté de la valeur {{ui:prop.dovetailClearance}}, 0,2 mm au départ. La largeur et la longueur affichées restent celles du solide. Il en va de même pour la forme {{ui:shape.profileBar}}. Si vous voulez seulement un trapèze, réglez {{ui:prop.dovetailClearance}} sur 0 : le trou a alors exactement la taille du solide. Si la pièce est dans un groupe, ouvrez-le avec {{ui:group.edit}} et sélectionnez-la pour la modifier.

Pour en savoir plus : [Queue d'aronde](chapter:threads-and-mechanics#queue-d-aronde)

### Comment tourner les queues d’aronde quand je coupe une pièce ?

Dans les réglages de la queue d’aronde, pas avec le plan : avec {{ui:split.connectors.dovetail}} choisi, désactivez {{ui:split.dovetailAutoTurn}} et réglez {{ui:split.dovetailTurn}}. 0 place les languettes dans la longueur, 90 en travers, et un angle intermédiaire les tourne d’autant. {{ui:split.connectorCount}} indique combien de languettes sont côte à côte. Tourner tout le modèle ne sert à rien, car la direction automatique suit la face de coupe.

En savoir plus : [Fractionnement](chapter:solids-and-holes#fractionnement)

### Pourquoi mon filetage garde-t-il la même taille quand j'agrandis un groupe ?

Un filetage dans une plaque ou sans paroi ronde autour de lui garde sa taille pour que la vis continue d'aller. Un filetage sur la paroi d'un corps rond, comme un pot ou un couvercle, change de diamètre avec lui lorsque vous agrandissez le groupe pareillement dans les deux directions perpendiculaires à son axe. Son pas reste le même. Redimensionnez les deux moitiés (pot et couvercle) de la même façon pour qu'elles s'emboîtent encore. Pour fixer le diamètre vous-même, ouvrez le groupe ou dissociez-le, sélectionnez le filetage et saisissez le diamètre. Un trou taraudé découpé directement dans un anneau rond et mince, sans alésage propre, grandit lui aussi avec l'anneau.

Pour en savoir plus : [Redimensionner un groupe : garder trous et petites pièces](chapter:solids-and-holes#redimensionner-un-groupe-garder-trous-et-petites-pieces)

### Pourquoi mon trou taraudé mesure-t-il moins que la taille saisie ?

La largeur affichée dans la vue sur un trou taraudé comprend le chanfrein de l'entrée, qui est plus large que le filetage lui-même. Si vous y saisissez 97,5 mm, un filetage au pas de 2 mm mesure environ 95,3 mm, et le pas change un peu lui aussi. Saisissez plutôt la taille dans {{ui:prop.diameter}}, dans le panneau des propriétés, pour le trou et pour la vis correspondante, et donnez aux deux la même valeur dans {{ui:prop.pitch}}. La valeur de {{ui:prop.clearance}} s'ajoute alors au trou et l'élargit, elle ne le rétrécit jamais. Mesuré entre les pointes du filetage, tout trou taraudé est plus étroit que son diamètre. Si le trou est plus étroit à un bout qu'à l'autre, le filetage est conique, souvent parce qu'il vient d'une taille de tube NPT dont les mesures ont été modifiées ensuite. Cliquez sur {{ui:inspector.threadMakeStraight}} dans les propriétés, pour le trou et pour la vis. La valeur de {{ui:prop.clearance}} ne compte que pour {{ui:thread.bore}} : une {{ui:thread.rod}} utilisée comme trou n'a aucun jeu. La ligne sous {{ui:prop.diameter}} montre les deux largeurs, et {{ui:thread.counterpart}} ajoute une pièce qui va avec, jeu compris.

Pour en savoir plus : [Filetages pour l'impression 3D](chapter:threads-and-mechanics#filetages-pour-l-impression-3d)

### Pourquoi mon cylindre reste-t-il rond quand je tire sur un côté ?

Un cylindre n'a qu'un diamètre : chaque poignée change donc les deux côtés à la fois, que {{ui:inspector.keepProportions}} soit activé ou non. Pour un ovale, sélectionnez le cylindre et cliquez sur {{ui:inspector.makeEllipse}} dans ses propriétés : il devient une {{ui:shape.ellipse}}, le même corps, dont vous réglez ensuite la longueur et la largeur séparément. Un cylindre avec un chanfrein, un congé ou une paroi, un cylindre enroulé, coupé en part ou groupé, ou déjà converti en maillage, ne peut pas être changé ainsi ; prenez alors l'{{ui:shape.ellipse}} dès le départ.

Pour en savoir plus : [Les paramètres de la forme](chapter:shapes#les-parametres-de-la-forme)

### La taille de ma pièce change quand je tourne la molette de la souris. Comment l'éviter ?

Une fois que vous avez cliqué dans un champ numérique, la molette de la souris modifie sa valeur tant que le pointeur est sur le champ, par petits pas avec [[Ctrl]]. Cliquez dans un espace vide après la saisie, et le champ ne réagit plus. Pour protéger durablement la taille, sélectionnez la pièce et cliquez sur le bouclier en haut de ses réglages ({{ui:contextMenu.lockShape}}) ou appuyez sur [[Ctrl]]+[[Maj]]+[[L]] : la pièce peut toujours être déplacée, tournée et groupée, mais elle garde sa taille. Le même clic ou raccourci la déverrouille. [[Ctrl]] (ou [[Cmd]] sur Mac) avec la molette ne zoome jamais la page du navigateur dans l'éditeur ; utilisez [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] et [[Ctrl]]+[[0]] pour zoomer la page elle-même.

Pour en savoir plus : [Sélection](chapter:select-and-arrange#selecting)

### Pourquoi le groupement échoue-t-il, ou pourquoi le résultat a-t-il des trous ?

Soit une pièce n'est pas fermée, et le message la nomme, soit deux pièces se rejoignent presque sans vraiment se toucher. Dissociez le groupe, alignez exactement les pièces ou changez un peu une taille ou une position, puis groupez de nouveau. Les maillages très denses qui dépassent la limite de découpe des maillages importés ne sont pas réunis du tout.

Pour en savoir plus : [Regroupement](chapter:solids-and-holes#grouping)

### Pourquoi une pièce a-t-elle disparu quand j’ai groupé ?

Dans un groupe, les trous découpent tous les solides du groupe qu’ils touchent. Une pièce qui doit se loger dans un trou, par exemple une bague dans un perçage, est elle aussi découpée si vous groupez tout en une seule fois. Dissociez le groupe avec [[Ctrl]]+[[Maj]]+[[G]], groupez d’abord le corps avec ses trous, puis sélectionnez ce groupe avec la pièce et groupez à nouveau. Les trous du premier groupe ne découpent alors que ce qu’il contient.

Pour en savoir plus : [Regroupement](chapter:solids-and-holes#grouping)

### Pourquoi ne puis-je pas dégrouper un groupe ?

Le groupe ou le lot est verrouillé, ou sa forme est verrouillée (le cadenas ou le bouclier en haut de ses réglages est allumé, et un cadenas apparaît près des poignées). Déverrouillez-le avec [[Ctrl]]+[[L]] (ou [[Ctrl]]+[[Maj]]+[[L]] pour le verrouillage de la forme), ou cliquez sur le cadenas ou le bouclier dans les réglages ou dans la liste d'objets ; {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Maj]]+[[G]]) et {{ui:inspector.separateParts}} refonctionnent alors.

Si la découpe, le redimensionnement ou la modification d'un groupe est refusé avec un message citant une pièce à l'intérieur, c'est que la forme de cette pièce est verrouillée (son bouclier apparaît en dépliant le groupe dans la liste d'objets). Sélectionnez le groupe et appuyez sur [[Ctrl]]+[[Maj]]+[[L]] ou cliquez sur son bouclier pour déverrouiller d'un coup le groupe et toutes les pièces verrouillées qu'il contient.

Pour en savoir plus : [Regroupement](chapter:solids-and-holes#grouping)

### Comment modifier une pièce à l'intérieur d'un groupe ?

Sélectionnez le groupe et appuyez sur [[E]], ou double-cliquez dessus. Les pièces sont alors séparées et peuvent être modifiées ; quand vous terminez, le groupe est reconstruit. Les congés et chanfreins qui avaient été appliqués au groupe entier sont perdus lors de sa reconstruction.

Pour en savoir plus : [Modifier un groupe](chapter:solids-and-holes#modifier-un-groupe)

### Puis-je lier des copies pour qu'en modifier une les modifie toutes ?

Non, et c'est voulu. Dans layerling, vous travaillez directement avec les corps : ce que vous voyez est ce que vous avez, et modifier une pièce n'en modifie jamais une autre dans votre dos. layerling n'est pas un logiciel de CAO paramétrique et ne souhaite pas le devenir. Des liens entre pièces soulèveraient des questions dans presque chaque outil (trous dans les groupes, symétrie, arrondi d'une seule copie, export), rendraient layerling plus difficile à utiliser, surtout pour les débutants, et demanderaient énormément de travail à programmer et à maintenir. Pour modifier plusieurs copies d'un coup, sélectionnez-les toutes : une dimension saisie dans leurs réglages s'applique à chacune, et chacune reste à sa place.

Pour en savoir plus : [Changer plusieurs pièces à la fois](chapter:select-and-arrange#changer-plusieurs-pieces-a-la-fois)

### Pourquoi une zone protégée n'agit-elle pas quand je redimensionne une pièce avec ses poignées ?

Une zone protégée n'agit qu'avec les commandes qui mettent une pièce à l'échelle ou la déforment autour d'elle : {{ui:scalePercent.title}} (clic droit sur la pièce), l'étirement, et {{ui:inspector.deformKeepingZones}} pour un effilement, une torsion ou une inclinaison. Si vous tirez une poignée ou saisissez une dimension, layerling met toute la pièce à l'échelle comme d'habitude et la zone n'a aucun effet. Vérifiez aussi que la zone chevauche la pièce et que {{ui:inspector.keepShapeZone}} est coché dans les propriétés de la zone.

Pour en savoir plus : [Mise à l'échelle en pourcentage](chapter:select-and-arrange#mise-a-l-echelle-en-pourcentage)

### Comment récupérer une pièce d'un état antérieur ?

Ouvrez la vue historique, amenez le curseur sur l'état qui contenait encore la pièce, cliquez sur la pièce et choisissez {{ui:historyView.bringBack}}. Une copie arrive dans le design actuel, telle qu'elle était et là où elle était, avec l'heure dans son nom.

Pour en savoir plus : [Rétrospective : la vue historique](chapter:select-and-arrange#retrospective-la-vue-historique)

### Comment boucher un trou dont je n'ai plus besoin ?

Si le trou fait encore partie d'un groupe, séparez-le avec {{ui:editor.tool.ungroup}}, supprimez le corps qui forme le trou et regroupez le reste. S'il appartient au corps lui-même, sélectionnez le corps, cliquez sur {{ui:editor.tool.deleteFace}}, maintenez [[Maj]] et cliquez à l'intérieur du trou pour sélectionner toute sa paroi, puis appuyez sur [[Suppr]] : les faces autour referment le vide. Pour un trou à angles, cliquez sur chaque paroi et, pour un trou avec un fond, aussi sur le fond. Un fichier STL, OBJ ou 3MF importé a d'abord besoin de {{ui:editor.tool.makeExact}}. Si layerling signale que le vide ne peut pas être refermé, placez un solide à vous dans le trou et regroupez les deux.

Pour en savoir plus : [Supprimer des faces](chapter:edges-and-hollowing#supprimer-des-faces)

### Comment placer un trou au centre d'un triangle ?

{{ui:editor.tool.align}} centre déjà un {{ui:shape.polygon}} à trois côtés sur son centre géométrique naturel — le point situé à égale distance des trois sommets, là où doit passer un axe ou une vis. Centrez le trou avec {{ui:editor.tool.align}} de gauche à droite et d'avant en arrière, et il se place exactement au milieu sans décalage supplémentaire. Les trois côtés d'un {{ui:shape.polygon}} sont égaux quand {{ui:prop.length}} vaut {{ui:prop.width}} multiplié par 0,866 : pour une largeur de 30 mm, cela donne une longueur de 25,98 mm.

Pour en savoir plus : [Placer et ajuster les formes](chapter:shapes#ajouter-une-forme)

### Pourquoi les lignes de mon esquisse sont-elles fines et en pointillés, et pourquoi n’en sort-il aucun corps ?

{{ui:sketch.construction}} est activé dans le groupe {{ui:sketch.group.draw}} : les nouvelles lignes sont alors des lignes de construction, tracées fines et en pointillés, qui ne font jamais partie du corps. Désactivez-le avec son bouton ou avec [[6]] (tant qu’aucune ligne n’est en cours de tracé). Une ligne déjà tracée redevient normale si vous cliquez dessus et choisissez {{ui:sketch.makeSolid}} ; pour plusieurs lignes, entourez-les d’abord d’un cadre avec {{ui:sketch.select}}. Fermez ensuite le contour et cliquez sur {{ui:sketch.finishSketch}}.

Pour en savoir plus : [Lignes de construction](chapter:sketches#lignes-de-construction)

### Quelle est la hauteur d'un corps issu d'un croquis, et comment la changer ?

Réglez {{ui:sketch.extrudeHeight}} directement dans la barre en haut de l'esquisse (10 mm par défaut) avant de cliquer sur {{ui:sketch.finishSketch}}. Ensuite, vous pouvez aussi sélectionner le corps et modifier {{ui:prop.height}} dans ses propriétés, comme pour toute autre forme.

Pour en savoir plus : [En faire un corps](chapter:sketches#en-faire-un-corps)

### Comment obtenir une bordure autour d’un nom, comme un décalage dans LightBurn ?

Sélectionnez le texte et cliquez sur {{ui:nameTag.makeLayers}} en haut de ses réglages : les lettres restent au-dessus et des couches plus larges, chacun de sa couleur, se placent en dessous. Réglez de combien chaque couche dépasse des lettres, retirez des couches avec **–**, cochez {{ui:nameTag.noHoles}} pour un fond sans ouvertures et ajoutez {{ui:nameTag.keyring}} au besoin. Pour les autres corps, {{ui:editor.tool.offset}} avec {{ui:offset.sideways}} coché n’agrandit que le contour et garde la hauteur.

Pour en savoir plus : [Couches et badges nominatifs](chapter:text#couches-et-badges-nominatifs)

### Comment obtenir le même espace entre mes pièces ?

Sélectionnez au moins trois pièces, appuyez sur [[L]] ({{ui:editor.tool.align}}) et cliquez, à côté du point central d’une ligne, sur le point plus large avec un trait de chaque côté. L’espace entre les bords voisins est alors le même partout, même si les pièces n’ont pas la même taille ; la première et la dernière restent en place. Si le pavé plat qui les porte est aussi sélectionné et qu’il est plus long qu’elles toutes dans cette direction, l’écart avec ses bords est le même. Pour répéter une pièce avec un espacement que vous saisissez, utilisez {{ui:editor.tool.array}}.

Pour en savoir plus : [Espacement égal](chapter:select-and-arrange#espacement-egal)

### Comment rendre le fond d’un corps évidé plus épais que ses parois ?

Dans la fenêtre {{ui:editor.tool.hollow}}, activez {{ui:shell.floorOwn}} et réglez {{ui:shell.floorThickness}}, par exemple 4 mm sous des parois de 2 mm. Si le corps est déjà évidé, sélectionnez-le et ouvrez {{ui:faceTool.title}} dans le groupe {{ui:editor.section.mirrorPattern}}, cliquez sur l’intérieur du fond, choisissez {{ui:faceTool.direction.out}}, laissez {{ui:faceTool.inset}} à 0 et réglez {{ui:faceTool.depth}} sur l’épaisseur supplémentaire, par exemple 2 mm pour un fond de 4 mm sous des parois de 2 mm. Cliquez ensuite sur {{ui:faceTool.apply}}. Les dimensions extérieures restent inchangées.

Pour en savoir plus : [Tirer une face vers l'extérieur ou l'intérieur](chapter:select-and-arrange#tirer-une-face-vers-l-exterieur-ou-l-interieur)

### Comment faire un insert à compartiments pour un tiroir ?

Ajoutez une boîte un peu plus petite que l'intérieur du tiroir, cliquez sur {{ui:editor.tool.hollow}} et ne laissez ouverte que la face {{ui:shell.side.top}}. Dépliez {{ui:shell.extras}} et activez {{ui:shell.dividers}} : avec {{ui:shell.dividersGrid}}, vous réglez combien il y en a en largeur et en longueur ; avec {{ui:shell.dividersManual}}, vous placez chaque paroi vous-même, les compartiments peuvent donc différer en taille. Cliquez ensuite sur {{ui:shell.apply}}. Pour modifier les séparateurs plus tard, rouvrez {{ui:editor.tool.hollow}} sur cette boîte.

Si vous partez plutôt de la boîte extérieure, cochez {{ui:shell.insert}} : les séparateurs deviennent un plateau séparé qui tient à l'intérieur. Un tiroir ouvert sur un côté n'accepte qu'un plateau amovible sans séparateurs ; pour un tiroir divisé, imprimez donc l'insert comme pièce à part et posez-le dedans.

Pour en savoir plus : [Évider des corps](chapter:edges-and-hollowing#evider-des-corps)

### Pourquoi les copies d'un motif circulaire sont-elles si éloignées ?

Un motif circulaire fait tourner les copies autour d'un centre, et la distance entre la pièce et ce centre est le rayon. Si vous ne définissez pas de pivot de rotation, le centre est le milieu du plateau. Une pièce éloignée du milieu obtient donc un grand cercle. Pour un anneau serré, mettez {{ui:array.centerX}} et {{ui:array.centerY}} du motif sur un point à côté de la pièce, à une distance d'elle égale au rayon voulu pour l'anneau, ou cliquez sur une face près de ce point avec {{ui:editor.tool.rotationPivot}} avant d'ouvrir le motif.

Plus : [Motifs : rangée et cercle](chapter:select-and-arrange#motifs-rangee-et-cercle)

### Comment diviser une pièce en plus de deux morceaux ?

Sélectionnez la pièce, ouvrez {{ui:split.title}}, restez sur {{ui:split.modeSplit}} et réglez {{ui:split.pieces}} sur un nombre de 2 à 10. Toutes les coupes se font d'un coup à intervalles égaux, et chacune reçoit les connecteurs que vous avez définis. Si la pièce est trop grande pour votre imprimante, choisissez plutôt {{ui:split.modeFit}} : cela coupe en X, Y et Z à la fois, en aussi peu de morceaux que possible pour tenir sur le plateau.

Avec plus de deux morceaux, vous ne pouvez pas placer chaque coupe à la main. Pour des coupes aux endroits de votre choix, laissez {{ui:split.pieces}} sur 2 et divisez, puis sélectionnez le morceau à recouper et divisez-le à l'endroit suivant.

Pour en savoir plus : [Fractionnement](chapter:solids-and-holes#fractionnement)

### Comment diviser seulement une partie d'un modèle, par exemple les murs d'une maison sans le toit ?

{{ui:split.title}} ne coupe que ce qui est sélectionné, et le plan le traverse toujours entièrement. Si le toit est un objet à part, sélectionnez uniquement les murs et divisez-les ; le toit reste entier. Si les deux sont dans un groupe, cliquez d'abord sur {{ui:editor.tool.ungroup}}.

Si la maison est un seul corps, séparez d'abord le toit : réglez {{ui:split.orientation}} sur **Z**, placez le plan juste sous le toit et divisez. Sélectionnez ensuite uniquement la partie inférieure et divisez-la où vous voulez. Pour une deuxième coupe qui croise la première, sélectionnez les deux moitiés.

Pour ne couper qu’à un seul endroit, par exemple un doigt d’une figurine, utilisez la forme {{ui:shape.box}} comme outil de coupe. Ajoutez-la, réglez-la sur {{ui:inspector.hole}}, puis placez-la et tournez-la de sorte qu’elle couvre tout ce qui est au-delà de la coupe et rien d’autre : sa face est le plan de coupe. Sélectionnez le modèle et la forme {{ui:shape.box}}, puis cliquez sur {{ui:editor.tool.group}}. Pour garder le morceau coupé comme pièce à part, laissez la forme {{ui:shape.box}} sur {{ui:inspector.solid}}, sélectionnez les deux, cliquez sur {{ui:editor.tool.cutOut}} avec le modèle comme {{ui:cutOut.host}}, activez {{ui:cutOut.keepBoth}} et réglez {{ui:cutOut.clearance}} sur 0.

Pour en savoir plus : [Fractionnement](chapter:solids-and-holes#fractionnement)

### Comment choisir quelle moitié d'un fractionnement reçoit les tenons ?

Avec {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} et {{ui:split.connectors.snaps}}, les tenons, la lèvre, la languette ou les ailettes se trouvent toujours sur la moitié derrière la flèche du plan de coupe (la moitié moins), et les trous, le logement, la rainure ou la fente dans la moitié vers laquelle pointe la flèche (la moitié plus). Cliquez sur {{ui:split.swapSides}} dans la fenêtre {{ui:split.title}} pour retourner le plan de 180° sur place : les deux moitiés échangent leurs rôles sans déplacer la coupe. Une queue d’aronde les échange d’elle-même pour une coupe où la moitié marquée d’un moins a la place pour plus de rainures que la moitié marquée d’un plus, comme sur une pièce épaissie d’un seul côté de la coupe ; ainsi chaque coupe garde ses tenons.

Pour en savoir plus : [Fractionnement](chapter:solids-and-holes#fractionnement)

### Comment faire un entonnoir ou un cône creux ?

Prenez {{ui:shape.loft}} dans la bibliothèque de formes (sous {{ui:library.section.vessels}}). Réglez les deux contours sur {{ui:loft.round}}, donnez au bas et au haut leur propre largeur et longueur (vos deux diamètres), réglez la hauteur et une {{ui:prop.loftWall}}, 3 mm par exemple : le corps devient un tube ouvert aux deux bouts. {{ui:prop.loftTopWall}} donne au haut sa propre paroi, le décalage et l'inclinaison du haut le penchent de côté, comme pour un bec verseur, et {{ui:prop.loftSegments}} règle son arrondi.

Pour en savoir plus : [Transition](chapter:threads-and-mechanics#transition)

### Comment mettre un motif de Voronoï sur n'importe quel corps ?

Sélectionnez le corps, cliquez sur {{ui:editor.tool.hollow}}, laissez la direction sur {{ui:shell.direction.inward}} et activez {{ui:shell.openWall}} : des cellules de Voronoï sont découpées à travers toute la paroi. {{ui:shell.openWallCell}} et {{ui:shell.openWallWeb}} règlent la finesse du motif. Si les cellules ne peuvent pas être découpées, par exemple sur un corps petit ou plat, réduisez leur taille. La forme {{ui:shape.vase}} et la forme {{ui:shape.egg}} qui s'ouvre ont la même option dans leurs propres réglages.

Pour un motif seulement en surface, prenez {{ui:inspector.surfaceTexture}} avec le motif {{ui:surfaceTexture.cells}}. Pour une plaque plate à cellules, prenez {{ui:shape.patties}} avec le motif {{ui:patties.pattern.cells}} ; avec {{ui:prop.pattiesMode}} sur {{ui:patties.mode.pieces}} et transformées en {{ui:inspector.hole}}, elles découpent les cellules dans un autre corps une fois les deux groupés.

Pour en savoir plus : [Évider des corps](chapter:edges-and-hollowing#evider-des-corps)

### Comment mettre un motif de Voronoï sur un œuf qui s'ouvre ?

Placez un {{ui:shape.egg}}, choisissez des moitiés à charnière, à visser, à emboîter, à clipser ou cassées sous {{ui:prop.eggParts}}, puis activez {{ui:shell.openWall}} directement dans les réglages de l'œuf — inutile d'utiliser {{ui:editor.tool.hollow}}, les moitiés sont déjà creuses. L'anneau de jointure, l'assemblage, les charnons, la languette, la base plate et le trou de ficelle restent pleins, et {{ui:shell.openWallSupportFree}} est activé par défaut pour imprimer sans supports.

Pour en savoir plus : [Œuf](chapter:shapes#uf)

### Comment modifier un texte après l’avoir enroulé autour d’un cylindre ?

L’enroulement fige le texte en un maillage : ses réglages de texte disparaissent et il ne peut plus être modifié. Annulez l’enroulement avec {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), modifiez le texte à plat et enroulez-le de nouveau avec le même diamètre ; la vue de l’historique permet de remonter plus loin. Par précaution, dupliquez le texte à plat avant d’enrouler et masquez la copie : vous pourrez toujours y revenir.

Pour en savoir plus : [Enrouler autour d'un cylindre](chapter:shapes#enrouler-autour-d-un-cylindre)

### Je ne trouve plus une pièce. Où est-elle ?

Elle se trouve sans doute loin à côté du plateau. Ouvrez la liste des objets ({{ui:editor.tool.showOutliner}} ou [[Ctrl]]+[[Maj]]+[[O]]), cliquez sur la pièce et appuyez sur [[F]] : la vue va jusqu’à elle, aussi loin soit-elle. Pour la ramener sur le plateau, saisissez 0 pour {{ui:prop.positionX}} et {{ui:prop.positionY}} sous {{ui:inspector.position}} dans ses réglages. Si l’œil à côté de son nom est barré, la pièce est seulement masquée ; un clic sur l’œil l’affiche de nouveau.

Pour en savoir plus : [La liste des objets](chapter:select-and-arrange#the-object-list)

### Comment saisir une unité ou un pourcentage dans un champ de mesure ?

Tout champ de longueur accepte une unité après le nombre (`mm`, `cm`, `m`, `in` ou `"`, `ft` ou `'`, `stud`) et la convertit dans l'unité du champ, y compris les fractions de pouce (`1 5/8 in`), plusieurs unités (`1 ft 2 in`) et les sommes (`1 in + 3 mm`). Pour la largeur, la longueur, la hauteur et le diamètre, un pourcentage s'applique à la valeur actuelle : `50%` la divise par deux, `110%` ajoute un dixième et `(40+10)%` fonctionne aussi. Une somme avec un signe pour cent comme `10+10%` n'est pas interprétée car elle pourrait vouloir dire 10,1 ou 11 : saisissez `110%` ou `10*1.1` à la place.

Pour en savoir plus : [Formes](chapter:shapes#les-parametres-de-la-forme)

### Comment poser un texte ou une pièce sur une autre pièce ?

Sélectionnez-la et appuyez sur [[C]], ou faites un clic droit dessus et choisissez {{ui:contextMenu.carry}}. Elle suit alors le pointeur de la souris et se couche sur la face qui se trouve dessous, le fond d'une boîte ou une face inclinée aussi, comme Cruise dans Tinkercad. Un clic la pose, [[Esc]] la laisse où elle était. {{ui:editor.tool.layFlat}} fait autre chose : il tourne une pièce pour que la face cliquée repose sur le plan de travail.

Pour en savoir plus : [Poser à plat sur une face](chapter:select-and-arrange#poser-a-plat-sur-une-face)

### Comment encastrer un texte à fleur dans une autre pièce ?

Placez le texte de façon qu'il pénètre dans la pièce aussi profondément que vous voulez l'encastrer, sa face supérieure affleurant la surface. Sélectionnez le texte et la pièce, cliquez sur {{ui:editor.tool.cutOut}}, laissez {{ui:cutOut.clearance}} à 0 et cliquez sur {{ui:cutOut.apply}} : la pièce reçoit une poche à la forme des lettres et le texte y reste à fleur, comme un corps à part que vous pouvez colorer autrement ou imprimer dans un autre filament. Un logo ou tout autre solide fonctionne de la même façon.

Pour en savoir plus : [Découper un corps dans un autre](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Existe-t-il une liste de toutes les formes et de leurs réglages ?

Oui. Le [catalogue des formes (PDF)](https://layerling.com/downloads/layerling-shapes-fr.pdf) présente chaque forme de la bibliothèque avec tous ses réglages : valeur de départ, limites et effet. Il est régénéré à chaque version.

Pour en savoir plus : [Toutes les formes d'un coup d'œil](chapter:shapes#toutes-les-formes-d-un-coup-d-il)

### Comment encastrer un logo dans une pièce sur une profondeur donnée ?

Placez le logo, par exemple une esquisse ou un SVG importé, devant la face dans laquelle il doit entrer, au-dessus d'un couvercle par exemple ; les deux n'ont pas besoin de se toucher. Sélectionnez d'abord le logo, puis la pièce, et cliquez sur {{ui:editor.tool.punch}}. Choisissez {{ui:punch.depthLimit}}, réglez {{ui:punch.depth}}, par exemple 1 mm, et cliquez sur {{ui:punch.apply}} : la pièce reçoit une poche à fond plat en forme de logo. Le logo reste où il est ; supprimez-le ou masquez-le si vous n'en avez plus besoin. Si une pièce d'une seconde couleur doit se loger dans la poche, réglez un {{ui:punch.clearance}} pour qu'elle s'y ajuste.

Pour en savoir plus : [Poinçonner un contour à travers un corps](chapter:solids-and-holes#poinconner-un-contour-a-travers-un-corps)

### Comment construire une coque de bateau ou un fuselage à partir de ses couples ?

Dessinez chaque section (couple) comme une esquisse à part ou importez-la en SVG, avec un seul contour chacune. Empilez-les à plat, chacune à la hauteur où elle se trouve le long de la coque, sélectionnez-les toutes, jusqu'à douze, et cliquez sur {{ui:editor.tool.loftSketches}}. L'option {{ui:inspector.loftSmooth}} dans les réglages fait passer les parois en une seule courbe à travers toutes les sections. Tournez ensuite le corps terminé pour coucher la coque. Pour modifier une section plus tard, ouvrez le corps avec {{ui:group.edit}}.

Pour en savoir plus : [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersection)

### Comment transformer une image en puzzle ?

Posez l'image comme image de référence sur une plaque plate et cliquez sur {{ui:referenceImage.paint}} sur sa carte. Sélectionnez ensuite la plaque et cliquez sur {{ui:editor.tool.jigsaw}}. Les couleurs restent sur les pièces ; pour plusieurs couleurs, exportez en 3MF.

Pour en savoir plus : [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Puis-je imprimer la bibliothèque de formes ?

Oui. La section [Toutes les formes d'un coup d'œil](chapter:shapes#toutes-les-formes-d-un-coup-d-il) regroupe toutes les formes de la bibliothèque dans leurs sections avec leur image et leur nom. Le bouton au-dessus imprime la fiche seule ou l'enregistre en PDF, avec une ligne sous chaque forme pour vos propres notes.

Pour en savoir plus : [Toutes les formes d'un coup d'œil](chapter:shapes#toutes-les-formes-d-un-coup-d-il)

### Comment aligner deux pièces vissées lorsqu’elles sont serrées à fond ?

Placez les deux pièces sur le plan de travail exactement comme elles doivent se trouver une fois vissées à fond, repères alignés et faces en contact. Sélectionnez les deux pièces et lancez {{ui:inspector.matchThreads}} depuis le panneau des propriétés, le menu contextuel ou la recherche de commandes : layerling ajuste {{ui:prop.threadStartAngle}} sur l’un des filetages afin que les flancs porteurs se touchent jeu rattrapé. Après un court essai d’impression, affinez {{ui:prop.threadStartAngle}} des quelques degrés restants si les faces imprimées ou le pied d’éléphant décalent légèrement la butée.

Pour en savoir plus : [Filetages pour l'impression 3D](chapter:threads-and-mechanics#filetages-pour-l-impression-3d)

## Impression et export

### STL, 3MF, OBJ ou STEP : lequel choisir ?

Pour l'imprimante, 3MF ou STL. 3MF garde chaque corps comme une pièce avec son nom et sa couleur ; STL est un seul maillage d'une seule couleur. OBJ transporte aussi les couleurs. STEP est destiné à d'autres logiciels de CAO : il contient la géométrie exacte avec les congés et les chanfreins.

Pour en savoir plus : [Exportation](chapter:files-and-saving#exportation)

### Pourquoi mon STL est-il dix fois trop grand ou trop petit ?

Un fichier STL ne porte aucune unité, seulement des nombres. layerling les écrit en millimètres. Un programme qui les lit comme des centimètres affiche le modèle dix fois trop grand. Choisissez les millimètres à l'import dans ce programme, ou exportez en 3MF, qui indique son unité. Si le 3MF est lui aussi trop grand, vérifiez l'unité dans layerling : avec {{ui:scale.centimeters}} dans {{ui:workspace.title}}, 10 signifie 100 mm. Si un programme lit les nombres comme des pouces, le modèle apparaît 25,4 fois trop grand : une pièce haute de 3,5 pouces (88,9 mm) arrive à environ 90 pouces. Choisissez aussi les millimètres là-bas.

Pour en savoir plus : [Exportation](chapter:files-and-saving#exportation)

### Mon 3MF s'ouvre sur un seul plateau dans le trancheur. Comment obtenir un plateau par pièce ?

Le 3MF de layerling ne contient pas de plateaux propres : Bambu Studio et OrcaSlicer ne lisent les plateaux d'un 3MF qu'avec ses réglages de projet, qui remplaceraient vos propres profils d'imprimante, de filament et de procédé, c'est pourquoi l'export les omet. Une fois le fichier ouvert, appuyez sur **Arrange** (A) dans le trancheur : les pièces qui occupent presque tout le plateau passent une par plateau. Ou choisissez {{ui:export.platesEach}} sous {{ui:export.plates}} à l'export : vous obtenez un ZIP avec un 3MF par plateau, ou avec {{ui:export.saveToShared}} les fichiers séparés dans le dossier du serveur.

Pour en savoir plus : [Exportation](chapter:files-and-saving#exportation)

### Puis-je concevoir quelque chose de plus grand que le plateau de mon imprimante ?

Oui : dans {{ui:workspace.title}}, sous {{ui:workspace.workplane}}, la liste {{ui:workspace.size}} va jusqu'à 2000 × 2000 mm, et {{ui:workspace.width}} et {{ui:workspace.length}} acceptent chacune jusqu'à 5000 mm. Pour imprimer, faites d'abord une copie avec {{ui:dashboard.openCopy}} dans le menu du design sur la page d'accueil, car les étapes suivantes écartent les pièces. Dans la copie, choisissez votre imprimante au même endroit, sous {{ui:workspace.printer}} : chaque plateau d'impression a alors la taille du sien. Sélectionnez une pièce trop grande et découpez-la avec {{ui:split.modeFit}} dans {{ui:editor.tool.split}}. Ensuite, sans rien sélectionner, cliquez sur {{ui:editor.tool.buildPlates}} puis, dans la barre, sur {{ui:plates.arrange}} ; ce qui ne tient pas sur un plateau reste en place, et [[D]] pose les pièces sélectionnées qui flottent en l'air.

Pour en savoir plus : [Plateaux d'impression](chapter:view-and-workplane#plateaux-d-impression)

### Comment mes couleurs arrivent-elles dans le trancheur ?

Exportez en 3MF. Chaque corps garde sa couleur, et un corps peint en plusieurs couleurs porte la peinture sur ses faces. À l'ouverture, Bambu Studio et OrcaSlicer demandent comment faire correspondre les couleurs à vos filaments. Chaque corps arrive avec le filament de sa couleur, que vous pouvez changer dans le trancheur ; un corps de plusieurs couleurs a aussi ses faces peintes avec leurs filaments, si bien qu'OrcaSlicer et les trancheurs qui en dérivent reprennent eux aussi ces couleurs. La fenêtre d'export liste les couleurs sous {{ui:export.colors.title}}, numérotées dans l'ordre où le trancheur en fait les filaments 1, 2, 3 … : si des couleurs sortent inversées à l'impression, vérifiez quel filament chaque numéro a reçu. Deux couleurs presque identiques donnent quand même deux filaments ; {{ui:export.colors.merge}} les réunit en une seule.
Deux autres couleurs quelconques se réunissent sous {{ui:export.colors.combine}} : choisissez la couleur qui disparaît et celle qu'elle devient. Ainsi disparaît aussi une couleur repeinte presque partout dont les derniers restes faisaient encore un filament à part.
Vous importez le 3MF dans un projet Bambu Studio déjà ouvert ? Bambu Studio garde alors les filaments du projet et peint les faces peintes avec les numéros du fichier : un rose qui est le filament 2 dans le fichier arrive sur le filament 2 du projet. Dans la fenêtre d'export, choisissez donc pour chaque couleur le numéro du filament sur lequel elle se trouve dans votre imprimante. Le design garde ces numéros ; un numéro qu'aucune couleur ne prend devient un filament inutilisé dans le fichier, et {{ui:export.colors.renumber}} remet les couleurs dans leur ordre.

Si votre trancheur, par exemple Creality Print, ne reprend pas les couleurs de corps séparés, sélectionnez toutes les pièces, cliquez sur {{ui:editor.tool.group}}, activez {{ui:inspector.multicolor}} ([[Maj+M]]) et exportez de nouveau en 3MF. Si des couches de couleur plates sont superposées, gardez-les plutôt en corps séparés ou en lot : dans un groupe, la couleur peut traverser vers les couches du dessous dans le trancheur. Le format STL ne transporte jamais de couleurs ; PrusaSlicer 2.9 lit les couleurs peintes 3MF (jusqu'à 15), tandis que Cura ignore les couleurs 3MF et demande un changement de filament par hauteur de couche ou un fichier séparé par couleur.

Pour en savoir plus : [Peindre en plusieurs couleurs](chapter:shapes#peindre-en-plusieurs-couleurs)

### Comment imprimer deux matériaux, par exemple TPU et PETG, pour qu'ils tiennent ensemble ?

Activez le **beam interlocking** (imbrication par poutres) dans le trancheur : là où les deux filaments se touchent, il imprime des poutres de chacun dans l'autre et change leur direction toutes les quelques couches. OrcaSlicer, Bambu Studio et PrusaSlicer 2.9 le proposent ; il est désactivé par défaut. Il lui faut deux corps qui se touchent sans espace : coupez la pièce avec {{ui:editor.tool.split}}, {{ui:split.connectors}} réglé sur {{ui:split.connectors.none}}, donnez à chaque moitié sa propre couleur et exportez en 3MF. Dans le trancheur, gardez les deux comme parties d'un même objet. Pour que le modèle lui-même les retienne aussi, choisissez plutôt {{ui:split.connectors.dovetail}}, mettez {{ui:split.connectorClearance}} à 0 et désactivez {{ui:split.dovetailChamfers}}. Imprimez d'abord une petite pièce d'essai, car toutes les paires de matériaux ne tiennent pas aussi bien.

Pour en savoir plus : [Fractionnement](chapter:solids-and-holes#fractionnement)

### Mes pièces ne s'emboîtent pas. De quel jeu ont-elles besoin ?

En général de 0,2 à 0,4 mm, selon l'imprimante. Le test d'ajustement le mesure : imprimez la petite plaque à sept trous, trouvez le trou le plus serré dans lequel la tige tourne encore, et saisissez cette valeur comme jeu de votre imprimante. Les nouveaux couvercles, queues d'aronde et filetages partent ensuite de cette valeur. Si les pièces sont déjà emboîtées dans votre design, choisissez la paire dans la liste de {{ui:editor.tool.clearance}} et cliquez sur {{ui:fitPiece.make}} : seul l'endroit qui doit s'ajuster est découpé, en deux petites pièces à imprimer d'abord.

Pour en savoir plus : [Le jeu de votre imprimante : le test d'ajustement](chapter:printing#le-jeu-de-votre-imprimante-le-test-d-ajustement)

### Mes briques de construction tiennent trop fort ou pas assez. Comment trouver le bon ajustement ?

Sélectionnez une brique et cliquez sur {{ui:workspace.fitTestMake}} dans ses réglages. Douze petites briques se posent sur le plateau, chacune avec un ajustement différent et son nombre sur la face avant. Imprimez-les et essayez-les sur des briques que vous avez. Saisissez le nombre de celle qui tient le mieux sous {{ui:brick.play}} d'une brique et cliquez sur {{ui:brick.playForAll}} : toutes les briques du design prennent cet ajustement, et les nouvelles commencent avec lui. Les briques verrouillées et celles dans des groupes gardent le leur. Si un autre nombre tient mieux en dessous, activez {{ui:brick.playUnderOwn}} et saisissez-le sous {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Si des briques se détachent là où seul leur bord repose sur des tenons, augmentez {{ui:brick.wall}}.

Pour en savoir plus : [Briques de construction](chapter:shapes#briques-de-construction)

### Ma vis entre dans l'écrou imprimé, mais pas dans le trou taraudé. Pourquoi ?

Un {{ui:thread.bore}} est taillé comme un {{ui:thread.nut}}, mais il a ses propres réglages et ne reprend pas ceux de votre écrou. Le plus simple : dupliquez l'écrou qui convient, mettez {{ui:inspector.threadRole}} sur {{ui:thread.bore}}, ce qui conserve {{ui:prop.clearance}} et le jeu axial, puis réglez la longueur. Ensuite, utilisez {{ui:editor.tool.ungroup}} sur la pièce, remplacez l'ancien filetage par celui-ci et utilisez de nouveau {{ui:editor.tool.group}}. Un filetage à travers une pièce épaisse est plus long que dans un écrou et tourne plus dur ; s'il bloque encore, ajoutez 0,1 mm à {{ui:prop.clearance}}.

Pour en savoir plus : [Filetages pour l'impression 3D](chapter:threads-and-mechanics#filetages-pour-l-impression-3d)

### Puis-je vérifier des pièces mobiles avant de les imprimer ?

layerling ne simule ni les mouvements, ni les articulations, ni les écoulements, mais vous pouvez vérifier les pièces position par position. {{ui:editor.tool.clearance}} indique pour chaque paire si les pièces se chevauchent, se touchent ou sont trop serrées. Pour une pièce qui tourne, placez son pivot sur l'axe avec {{ui:editor.tool.rotationPivot}}, saisissez un angle sous {{ui:inspector.rotation}} et vérifiez à nouveau. Vous ne trouvez ainsi que les collisions des positions que vous essayez.

Pour en savoir plus : [Vérifier le jeu](chapter:measuring-and-notes#verifier-le-jeu), [Rotation et réglage du pivot](chapter:select-and-arrange#rotation-et-reglage-du-pivot)

### Comment vérifier avant l'impression qu'un couvercle s'ajuste sur sa boîte ?

Sélectionnez le couvercle ou sa boîte et cliquez sur {{ui:editor.tool.clearance}}. Un couvercle créé avec {{ui:editor.tool.lid}} reçoit sa propre ligne, même s'il est posé à côté de la boîte : la vérification le pose en pensée fermé sur la boîte et indique l'espace le plus étroit sur le côté. Si le couvercle ne se met pas en place, ce qui gêne apparaît en rouge. Si l'espace est trop juste, refaites le couvercle avec une valeur plus grande pour {{ui:lid.gap}}. Les couvercles vissés, à baïonnette, coulissants, à charnière, à fermetures, à attache ou divisés figurent comme {{ui:clearance.kind.unchecked}} dans la liste ; pour ceux-là, imprimez une petite paire d'essai.

Pour en savoir plus : [Vérifier le jeu](chapter:measuring-and-notes#verifier-le-jeu)


### Comment modifier un couvercle après avoir déjà modifié la boîte ?

Sélectionnez la boîte ou le groupe qui la contient et ouvrez de nouveau {{ui:editor.tool.lid}} : le panneau reprend les réglages du couvercle. Modifiez ce que vous souhaitez, par exemple {{ui:lid.slideSide}}, puis cliquez sur {{ui:lid.apply}} : le couvercle est modifié sur place, les trous et autres pièces restent en place et aucun second couvercle n'est créé. Ce n'est que si vous dissociez le propre groupe de la boîte que le couvercle est recréé comme un nouveau.

Pour en savoir plus : [Un couvercle pour un corps ouvert](chapter:edges-and-hollowing#un-couvercle-pour-un-corps-ouvert)

### Charnières et fermoirs de couvercle : lequel choisir ?

Pour les charnières sous {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} ouvre le plus largement et prend en charge les clips sans axe {{ui:lid.hingeSnap}} et les couvercles divisés, {{ui:lid.hingeStyle.flush}} dissimule les charnons dans la paroi (ouverture d'environ 140°) et {{ui:lid.hingeStyle.pivot}} fait pivoter un couvercle encastré sur deux axes latéraux (environ 95°). Sur une petite boîte, {{ui:lid.hingeDots}} se passe d'un axe qui pourrait casser : deux bossages se clipsent dans le couvercle. Pour les fermoirs sous {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} serre le plus fort (idéal avec {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} s'imprime directement sur le couvercle sans pièce détachée et les clips s'impriment aussi en place avec {{ui:lid.latchInPlace}}. Si vous imprimez en PLA et ouvrez souvent la boîte, choisissez {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} ou {{ui:lid.latchStyle.hook}}, qui tiennent sans fléchir le plastique.

Pour en savoir plus : [Un couvercle pour un corps ouvert](chapter:edges-and-hollowing#un-couvercle-pour-un-corps-ouvert)

### Pourquoi layerling dit-il qu'une pièce ne tient pas dans l'imprimante ?

La pièce dépasse du bord du plateau ou est plus haute que ce que peut construire l'imprimante choisie. Ce n'est qu'une indication, que l'on peut fermer. Choisissez votre imprimante dans les paramètres, ou découpez une pièce trop grande avec {{ui:editor.tool.split}}. Si vous ne voulez pas du message, cliquez sur {{ui:status.bedOverhangOff}} dans celui-ci.

Pour en savoir plus : [Quand quelque chose ne va pas](chapter:printing#quand-quelque-chose-ne-va-pas)

### Comment ajuster et découper une plaque de base Gridfinity pour mon tiroir et mon imprimante ?

Choisissez votre imprimante dans {{ui:workspace.title}}, activez {{ui:prop.gridfinityLargePlate}} (jusqu'à 16 × 16 unités) et saisissez les dimensions intérieures du tiroir sous {{ui:prop.gridfinityDrawerWidth}} et {{ui:prop.gridfinityDrawerDepth}} : layerling le remplit d'unités entières de 42 mm et d'une bordure pleine moins 0,5 mm de jeu. Cliquez ensuite sur {{ui:inspector.gridfinitySplit}} pour découper la plaque le long des cellules en un minimum de morceaux adaptés au plateau, assemblés par clés {{ui:prop.gridfinitySwallowtail}}, clips {{ui:prop.gridfinityClipNotches}} ou onglets {{ui:prop.gridfinityPuzzle}} sans pièce séparée. Cochez {{ui:inspector.gridfinitySplitOwnPlates}} pour placer chaque morceau sur son propre plateau, ainsi que {{ui:inspector.gridfinitySplitStaggered}} ou {{ui:inspector.gridfinitySplitStrips}} lorsqu'ils sont proposés.

Pour en savoir plus : [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Pourquoi les trous sur le côté d'une pièce s'affaissent-ils en haut ?

Un trou couché doit être ponté en haut, et le filament s'y affaisse. Un trou avec une pointe en haut l'évite, car chaque couche repose sur celle du dessous. Pour un seul trou, ajoutez la forme {{ui:shape.teardrop}}, faites-en un trou et groupez-la avec la pièce. Pour beaucoup de trous, ouvrez {{ui:holePattern.title}} et choisissez {{ui:holePattern.form.teardrop}} sous {{ui:holePattern.form}}.

En savoir plus : [Goutte d'eau](chapter:threads-and-mechanics#goutte-d-eau)

### Comment rendre une tige fine ou un trou de vis plus solide ?

Une tige fine se casse souvent à l'endroit où elle rejoint la pièce, car les parois du slicer s'y arrêtent et seul le remplissage continue. De très fines fentes à l'intérieur de la pièce aident : le slicer ajoute des parois supplémentaires autour d'elles, et rien ne se voit de l'extérieur. Pour une tige, ajoutez deux formes {{ui:shape.box}} de 0,3 mm d'épaisseur, croisez-les au centre de la tige et faites-les monter d'environ 10 mm dans la tige et descendre d'autant dans la pièce. Passez les deux en trou et groupez-les avec la tige et la pièce. Pour un trou de vis, placez autour un {{ui:shape.tube}} avec une paroi de 0,3 mm, passez-le en trou et groupez-le également. Laissez environ 0,8 mm de matière entre une fente et l'extérieur ou le trou de vis, soit deux lignes d'une buse de 0,4 mm. Les fentes doivent rester fermées à l'intérieur : arrêtez-les au moins 1 mm avant chaque face, car un tube qui traverse de part en part découpe un manchon détaché de la pièce. La largeur nécessaire pour une fente dépend du slicer et de la buse, regardez donc d'abord l'aperçu des couches. Si aucune paroi supplémentaire n'y apparaît, élargissez un peu les fentes.

Pour en savoir plus : [Regroupement](chapter:solids-and-holes#regroupement)

### Pourquoi l'outil de moule signale-t-il des contre-dépouilles, et que faire ?

Une contre-dépouille est un endroit où le modèle est plus large au-dessus du plan de joint qu'en dessous, empêchant un tirage rigide de sortir d'un moule rigide. {{ui:editor.tool.mold}} colore les contre-dépouilles en rouge et {{ui:mold.direction.auto}} choisit le sens d'ouverture qui en comporte le moins (vous pouvez aussi incliner librement avec {{ui:mold.direction.free}}). Si un {{ui:mold.kind.twoPart}} reste bloqué, déplacez {{ui:mold.parting}} sur la ligne la plus large, tournez le modèle, passez à {{ui:mold.pieces.four}} pour des creux sur tous les côtés, ou choisissez un moule souple en silicone ({{ui:mold.kind.box}} ou {{ui:mold.kind.skin}}).

Pour en savoir plus : [Moules et matrices](chapter:edges-and-hollowing#moules-et-matrices)

## À propos de layerling

### Comment layerling est-il développé, et combien cela coûte-t-il ?

layerling est développé à plein temps, chaque jour, avec des agents IA. Un agent construit une modification, d'autres agents l'examinent indépendamment, cherchent des erreurs et la testent, puis elle retourne au premier agent pour être corrigée. Cela fait des allers-retours sur de nombreux tours, et chaque tour prend beaucoup de temps, car chaque étape est vérifiée sérieusement avant que quoi que ce soit ne sorte. Les modules que d'autres ont apportés à layerling passent exactement par les mêmes contrôles, de même que les signalements et les pull requests des utilisateurs : l'IA travaille sur tout cela.

layerling est gratuit, ne demande pas de compte et le restera. Mais le fabriquer n'est pas gratuit : les agents IA qui sont derrière coûtent beaucoup d'argent chaque mois, et layerling est un travail à plein temps qui doit aussi permettre de vivre. Un [petit don](support:) aide à tout payer : le travail de l'IA, le serveur et le temps du développeur.

Pour en savoir plus : [Exécutez-le vous-même](chapter:offline-and-install#executez-le-vous-meme)

### layerling est-il gratuit, et puis-je vendre ce que je conçois avec ?

layerling est un logiciel libre sous licence AGPL-3.0, sans compte. La licence concerne le programme : qui modifie layerling et le propose à d'autres à travers un réseau doit aussi proposer le code source. Elle ne pose aucune condition sur les modèles que vous créez. Les polices et les modèles que vous importez gardent leurs propres licences.

Si vous souhaitez soutenir le projet, un [petit don](support:) aide à couvrir les frais de serveur et de développement. Il est facultatif, et rien dans layerling n'en dépend.

Pour en savoir plus : [Exécutez-le vous-même](chapter:offline-and-install#executez-le-vous-meme)

### Puis-je utiliser layerling avec une classe ?

Oui. Sur layerling.com ou installé en tant qu'application hors ligne, une classe démarre sans compte ni connexion ; {{ui:workspace.simpleMode}} (`?mode=simple`) allège la barre d'outils pour les plus jeunes élèves, {{ui:workspace.classicLook}} reprend la grille et l'éclairage de Tinkercad, et des fichiers `.lyl` de départ peuvent contenir des [notes](chapter:measuring-and-notes#notes) étape par étape ainsi que des [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Si vous hébergez vous-même layerling sur le réseau de l'établissement ou sur un serveur cloud, `LAYERLING_SHARED_PROJECTS_DIR` associé à `LAYERLING_NEW_DESIGNS_ON_SERVER=always` conserve tous les designs sur le serveur, les élèves ouvrent les modèles via {{ui:dashboard.openCopy}}, et `LAYERLING_USER_HEADER` derrière Basic Auth ou le SSO de l'école isole chaque élève dans `.users/<user>/` sur le serveur.
Avec `LAYERLING_TEACHERS`, les enseignants qui y sont nommés voient en plus un dossier {{ui:shared.studentsFolder}} et ouvrent le design de chaque élève en copie, sans modifier le fichier de l'élève.

Pour en savoir plus : [Utiliser layerling à l'école et en classe](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Comment signaler un bug ou demander quelque chose ?

{{ui:editor.bugReport}}, dans le pied de page, enregistre un ZIP contenant le design et un court texte sur la version, l'adresse web et le navigateur ; il ne contient rien de personnel, hormis l'adresse web si vous utilisez votre propre copie. Joignez-le sur le forum ou dans les discussions sur GitHub. Les questions et les souhaits sont les bienvenus aux deux endroits.

Pour en savoir plus : [Signaler un bug](chapter:files-and-saving#signaler-un-bug) et [Aide et commentaires](chapter:offline-and-install#aide-et-commentaires)

### Où puis-je télécharger le logo layerling ?

Le symbole, le logo avec le nom pour fonds clairs et sombres et l’icône de l’application sont disponibles en SVG, en PNG transparent et dans une archive ZIP sur la [page des logos](/logos.html?lang=fr). Vous pouvez les utiliser dans des vidéos, des tutoriels, des articles ou des messages de forum à propos de layerling. La même page propose aussi des bannières de profil, par exemple pour MakerWorld, et des badges « Made in layerling.com » pour le coin de vos photos de modèles.

Pour en savoir plus : [Aide et commentaires](chapter:offline-and-install#aide-et-commentaires)
