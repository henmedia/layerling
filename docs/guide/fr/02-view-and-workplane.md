---
title: Vue et plan de travail
summary: Déplacez-vous dans la scène, regardez droit devant et placez de nouvelles formes sur n'importe quelle surface de votre choix.
---

## Se déplacer

Avec la souris :

| Que faites-vous | Que se passe-t-il |
| --- | --- |
| faites glisser avec le bouton droit | faire pivoter la vue |
| cliquez sur le bouton droit | sur un corps, un menu avec les commandes les plus utilisées : dupliquer, percer ou solide, grouper, masquer, verrouiller, supprimer et plus encore ; sur un espace vide Coller et tout sélectionner |
| faites glisser avec le bouton du milieu | déplacer la vue |
| molette de la souris | zoomer et dézoomer |
| maintenez [[Ctrl]] / [[Cmd]] et faites glisser avec le bouton gauche | déplace également la vue |
| double-clic sur un endroit vide du plan de travail ou à côté de la plaque | déplace la vue pour amener cet endroit au milieu ; la vue tourne ensuite autour de lui |
| clic droit, puis {{ui:contextMenu.centreView}} | déplace la vue pour que l'endroit sous le pointeur, sur un corps ou sur le plan de travail, vienne au centre ; la vue tourne ensuite autour de lui |

La vitesse de zoom de la molette se règle avec {{ui:workspace.zoomSpeed}} dans les paramètres, sous {{ui:workspace.controls}} : un curseur de 1 à 14, réglé sur 5 au départ ; au-dessus de 10, seule la molette devient plus rapide. Juste en dessous, {{ui:workspace.panSpeed}} règle la vitesse à laquelle la vue suit la souris quand vous la décalez : un curseur de 1 à 9 ; à 5, sa valeur de départ, le point saisi reste sous le pointeur.

**Boutons de la souris comme dans votre trancheur.** Si vous êtes habitué à Bambu Studio ou OrcaSlicer, réglez {{ui:workspace.mouseScheme}} dans les réglages, sous {{ui:workspace.controls}}, sur {{ui:workspace.mouseSchemeSlicer}}. Un glissement gauche dans le vide fait alors tourner la vue, le bouton droit la décale comme le bouton du milieu, et Maj avec un glissement gauche trace le cadre de sélection. Un glissement sur un corps le déplace toujours, et un clic droit bref ouvre toujours le menu. Dans une esquisse, le bouton droit décale aussi la vue.

**Souris 3D.** Une SpaceMouse ou une autre souris 3D tourne, décale et zoome la vue 3D : poussez le capuchon vers l'avant pour zoomer, faites-le glisser pour décaler la vue, inclinez-le pour incliner la vue et tournez-le pour faire pivoter la vue. Dans les réglages, sous {{ui:workspace.controls}}, cliquez sur {{ui:workspace.spaceMouseConnect}} et choisissez l'appareil dans la fenêtre que le navigateur ouvre ; il retient le choix, il ne faut donc le faire qu'une fois. Cela fonctionne dans Chrome et Edge, qui peuvent accéder à ces appareils ; Firefox et Safari ne le peuvent pas. Si une direction paraît à l'envers, cochez-la sous le bouton : décaler sur le côté, décaler vers le haut ou le bas, zoomer, incliner ou tourner. Certaines souris 3D sont aussi reconnues par le navigateur comme une manette de jeu ; layerling l'utilise alors tout seul dès que vous bougez le capuchon, sans clic sur {{ui:workspace.spaceMouseConnect}} après un redémarrage. Une souris utilisée comme manette de jeu garde ses directions cochées à part de celles qui valent après {{ui:workspace.spaceMouseConnect}}, car certains appareils y fonctionnent dans l'autre sens ; une ligne sous les cases indique quand la souris est lue de cette façon. La vitesse à laquelle elle déplace la vue se règle avec le curseur {{ui:workspace.spaceMouseSpeed}} sous les cases ; {{ui:workspace.zoomSpeed}} et {{ui:workspace.panSpeed}} ne concernent que la souris ordinaire.

Sur une tablette ou un téléphone, deux doigts zooment (écartent et pincent) et déplacent la vue (glissent ensemble). Un doigt sur un espace vide fait tourner la vue et un appui bref efface la sélection ; sur une forme ou une poignée, il agit sur le modèle, tout comme le bouton gauche de la souris. Pour faire pivoter la vue avec un doigt même en partant d'une forme, activez {{ui:camera.touchRotate}} dans la barre de vue. Ce commutateur ne s'affiche que sur les appareils dotés d'un écran tactile.

Une tablette graphique avec stylet se comporte comme une souris : la pointe est le bouton gauche, le bouton cylindrique du stylet celui de droite, pour tourner la vue et pour le menu. Les raccourcis clavier de la tablette peuvent être définis dans son pilote sur les [raccourcis clavier de layerling](chapter:shortcuts).

**Sur une tablette, travaillez au stylet si vous le pouvez.** Sa pointe est bien plus fine que le bout du doigt et ne cache pas ce que vous visez, si bien que les petits points, les lignes fines et les poignées d'une esquisse, les points de mesure et les arêtes sont touchés avec précision, et un travail prolongé est moins fatigant. layerling laisse déjà un doigt atteindre les points, lignes, poignées et arêtes d'un peu plus loin qu'un pointeur de souris, mais un stylet reste plus précis. Cela vaut pour un stylet que la tablette reconnaît comme tel (S Pen, Apple Pencil ou équivalent). Un simple stylet à embout en caoutchouc compte comme un doigt pour l'écran et n'est pas plus fin. Un vrai stylet ne prend les poignées d'une sélection que là où elles sont, comme une souris, pas à la distance d'un doigt. Au doigt ou au stylet, un curseur ne bouge que si vous prenez son bouton et le faites glisser de côté : un glissement qui commence ailleurs sur la barre fait défiler le panneau et laisse la valeur telle quelle.

Il n'y a pas de bouton droit sur une tablette : laissez un doigt immobile une demi-seconde sur une forme ou sur un espace vide pour ouvrir le même menu qu'un clic droit, avec **Tout sélectionner** sur un espace vide. **Sélection multiple** dans ce même menu remplace Maj sur une tablette : chaque appui sur un corps l'ajoute à la sélection ou l'en retire, jusqu'à ce que vous touchiez un espace vide ou appuyiez sur [[Esc]] ; un doigt sur un espace vide continue de faire tourner la vue. Les poignées autour d'une forme sélectionnée peuvent être saisies au doigt d'un peu à côté.

### Le cube de visualisation

Le cube en haut à gauche indique où vous regardez. Un clic sur l'un de ses côtés permet d'accéder à la vue droite du haut, du bas, de l'avant, de l'arrière, de la gauche ou de la droite. Un clic sur un coin du cube regarde le modèle en diagonale depuis ce coin, et un clic près d'un bord regarde depuis ce bord, entre deux côtés ; le spot s'allume lorsque le pointeur est dessus. Les touches numériques [[1]] à [[6]] donnent également les vues droites. Maintenez [[Shift]] avec eux et la vue effectue également un zoom sur la sélection, comme le fait [[Shift]]+[[F]].

Faites glisser le cube pour inverser la vue, tout comme en le faisant glisser avec le bouton droit de la souris. Sans rien sélectionné, les touches fléchées font également pivoter la vue : 15° en appuyant, 90° avec [[Shift]]. Ils tournent le modèle dans la direction où ils pointent - [[→]] tourne son avant vers la droite, [[↑]] incline son avant vers le haut. Avec [[Ctrl]] enfoncée, les flèches font plutôt glisser la vue à travers l'écran : un dixième de l'image par appui, la moitié avec [[Shift]] en plus. Le modèle se déplace dans la direction où elles pointent. Si quelque chose est sélectionné, les flèches le déplacent ; cliquez d'abord sur un espace vide pour faire tourner la vue. Sur un écran tactile, cela fonctionne avec un seul doigt, sans activer {{ui:camera.touchRotate}}.

### La barre de vue

Sur le bord gauche se trouve une barre étroite. Tous ses boutons, de haut en bas, d'un coup d'œil ; le bouton au-dessus du tableau imprime le tableau sur une feuille à garder près de l'ordinateur, ou l'enregistre en PDF :

{{print-table}}

| | Bouton | Ce qu'il fait | Touche |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Toute la scène dans la vue | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoome sur la sélection ; sans sélection, toute la scène | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoome d'un cran | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Dézoome d'un cran | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Un doigt tourne la vue, même sur une forme (écrans tactiles seulement) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Les poignées qu'un doigt atteint : toutes, déplacer, taille, tourner ou aucune (écrans tactiles seulement) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vue plate sans perspective, ou retour | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Une deuxième vue dans sa propre fenêtre |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Des barres de défilement qui font glisser la vue |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Masque le plateau et sa grille, pour regarder par-dessous |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Ce qui est dessiné autour du modèle : notes, cotes, grille et plus | [[V]] maintenue montre tout |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Pose le plan de travail sur une face | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Une esquisse du contour d'une face cliquée |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Une esquisse du contour de la sélection |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Tourne la vue droit sur le plan de travail | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Masque le plan de travail posé sur une face (seulement s'il est sur une face) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Remet le plan de travail sur le plateau (seulement s'il est sur une face) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Ouvre la vue en coupe pour regarder à l'intérieur |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mesure entre des points et des arêtes |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Pose une équerre graduée contre un coin |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mesure un angle entre des points ou des faces, ou d'une ligne par rapport aux axes |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Place une note sur le modèle | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Affiche ou masque les notes et les points de référence | [[Shift]]+[[N]] |

Certains boutons n'apparaissent que là où ils servent : les deux pour les doigts sur un écran tactile, la deuxième vue sur un ordinateur, et l'œil et la flèche du plan de travail tant qu'il est posé sur une face. Avec {{ui:workspace.measureBar}} activé, le mètre ruban, l'équerre et le rapporteur sont dans une barre à part (la vue en coupe n'y passe aussi que lorsque la barre de vue est masquée).

Plus en détail :

- {{ui:camera.home}} ramène toute la scène en vue. La touche est [[Home]] ; [[F]] le fait aussi quand rien n'est sélectionné.
- {{ui:camera.focusSelection}} effectue un zoom sur la sélection ([[F]] ou [[Shift]]+[[F]]).
- {{ui:camera.zoomIn}} et {{ui:camera.zoomOut}} zooment pas à pas, tout comme les touches [[+]] et [[−]].
- {{ui:camera.orthographic}} passe à une vue plate dans laquelle les bords parallèles restent parallèles. Pour mesurer et aligner les bords, c'est souvent plus confortable que la vue en perspective. [[O]] bascule d'avant en arrière et un deuxième clic revient.
- {{ui:camera.secondView}} ouvre une deuxième vue du design dans une fenêtre à part, décrite plus bas. Un second clic la ferme.
- {{ui:camera.showScrollbars}} affiche une barre de défilement en bas de la vue et une autre le long de son bord droit. Faites glisser une barre pour déplacer la vue en douceur, cliquez sur une flèche à son extrémité pour la déplacer un peu (maintenez pour continuer), ou cliquez à côté de la barre pour avancer de presque toute la vue. Rien ne tourne et, contrairement aux touches fléchées, les barres fonctionnent même quand une pièce est sélectionnée - pratique de près, sur les petits détails. Un second clic les masque ; {{ui:workspace.startWithScrollbars}} dans les réglages décide si un projet s'ouvre avec elles. Ce navigateur retient aussi le choix.
- {{ui:camera.hideWorkplane}} (l'œil au-dessus d'une grille) cache la plaque avec sa grille, vous pouvez donc regarder le dessous d'un dessin par le bas. Seule la vue change : de nouvelles formes atterrissent toujours sur le plan de travail. Un deuxième clic l'affiche à nouveau. Avec un plan de travail posé sur une face, il s'appelle {{ui:camera.hideBuildPlate}} et ne masque que la plaque de construction : le plan de travail sur la face reste, il a son propre œil, {{ui:camera.hideFaceWorkplane}}. C'est aussi une commande de la recherche de commandes, donc une touche de votre choix peut la basculer.
- {{ui:camera.placeWorkplane}}, le mètre ruban et l'équerre d'encadrement sont des outils à part entière, abordés ci-dessous et dans [Mesures et notes](chapter:measuring-and-notes).

La petite flèche tout en haut de la barre la cache si elle gêne. Ce même bouton, quand on le fait glisser, déplace la barre n'importe où dans l'éditeur, dans une esquisse aussi ; un double clic la remet en place. L'aperçu 3D d'une esquisse en révolution se déplace de la même façon par son titre.

{{ui:workspace.viewBarButtons}} dans les réglages retire de la barre les boutons que vous n'utilisez jamais : une case à cocher pour chaque bouton, et {{ui:workspace.ribbonShowAll}} les remet tous. Les touches et la recherche de commandes exécutent toujours ce que vous avez retiré.

Quand la vue n'est pas assez haute pour la barre sur une colonne, la barre passe sur deux, pour qu'aucun bouton ne disparaisse sous le bord inférieur. Des commandes plus grandes ({{ui:workspace.toolbarSize}}) demandent plus de hauteur ; avec {{ui:workspace.measureBar}} activé, la barre compte trois boutons de moins et reste sur une colonne dans une vue plus basse.

Un design s'ouvre comme vous l'avez laissé : l'angle, le zoom et la position de la vue sont conservés avec lui dans ce navigateur, de sorte que vous continuez là où vous vous êtes arrêté, même après être retourné à Home ou avoir fermé la page. Un fichier enregistré (.lyl) emporte la vue, elle s'y ouvre donc également ailleurs. La vue ne fait pas partie de l'historique d'annulation.

Vous pouvez aussi garder quatre vues à vous dans chaque design. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] ou [[Shift]]+[[0]] enregistre la vue exactement telle qu'elle est - angle, position, zoom, et vue plate ou en perspective - sous cette touche, et la touche seule ([[7]], [[8]], [[9]] ou [[0]]) la ramène. Un message en bas confirme l'enregistrement ; enregistrer à nouveau sous la même touche remplace la vue. Comme la vue ci-dessus, les vues enregistrées restent avec le design dans ce navigateur et voyagent dans un fichier enregistré (.lyl) ; elles ne font pas partie de l'historique d'annulation.

### Niveau de détail

{{ui:detail.title}}, dans la barre de vue, ouvre un curseur qui règle ce qui est dessiné autour de votre modèle, de {{ui:detail.level5}} à {{ui:detail.level1}}. {{ui:detail.level4}} retire les remarques et les étiquettes de la plaque, {{ui:detail.level3}} aussi les points de référence, les distances lors d'un déplacement et jusqu'à l'origine ainsi que la hauteur au-dessus du plateau, {{ui:detail.level2}} aussi les cotes de la sélection, les lignes d'accrochage et les flèches d'axe, et {{ui:detail.level1}} aussi la grille. {{ui:detail.distances}} regroupe les distances lors d'un déplacement, jusqu'à l'origine et la hauteur au-dessus du plateau, tandis que {{ui:detail.dimensions}} regroupe les cotes de la sélection (largeur, profondeur, hauteur) et les angles.

Sous le curseur, chacun de ces éléments a son propre interrupteur ; si vous en changez un, le niveau s'appelle {{ui:detail.own}}. {{ui:detail.handles}}, les carrés et flèches de la sélection, restent à tous les niveaux jusqu'à ce que vous les désactiviez ici. Ce que vous désactivez dans les réglages le reste à tous les niveaux. Maintenir [[V]] montre tout un instant, même ce que [[Q]] et [[Shift+Q]] ont masqué. Un champ sur lequel vous cliquez entre-temps reste ouvert quand vous relâchez. Seul l'affichage change : l'accrochage et la mesure continuent, les mesures du mètre ruban restent toujours visibles, et ni le projet ni un export ne changent. L'esquisse a son propre curseur, pour les remarques, les arêtes des autres pièces, les cotes et la grille, et ce navigateur retient les deux.

### Une deuxième vue dans sa propre fenêtre

{{ui:camera.secondView}} ouvre une fenêtre qui montre le même design à travers sa propre caméra, pour le voir de deux côtés à la fois - de face, par exemple, pendant que vous travaillez par le dessus. Chaque modification faite dans l'éditeur y apparaît aussitôt ; le design ne se modifie que dans la fenêtre principale, et les poignées y restent aussi. Dans la deuxième fenêtre, la souris et le cube de vue tournent sa vue comme ici, de même que les touches : [[1]] à [[6]], [[F]], [[Home]], [[O]], [[+]] et [[−]], les flèches pour tourner et [[Ctrl]] avec les flèches pour faire glisser. [[F]] y cadre ce qui est sélectionné dans l'éditeur. Les quatre vues enregistrées du design y fonctionnent aussi : [[7]], [[8]], [[9]] et [[0]] les ramènent, et [[Shift]] avec l'une de ces touches y enregistre la vue de cette fenêtre - pour les deux fenêtres. Sa propre barre de vue a {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} et {{ui:camera.hideWorkplane}}, qui n'agissent que sur cette fenêtre. La fenêtre s'ouvre là où vous l'avez laissée, à la même taille, et se ferme avec l'éditeur. Sur les téléphones et les tablettes, le bouton n'apparaît pas.

## Regarder à l'intérieur : la vue en coupe

{{ui:camera.sectionView}}, l'outil de coupe sous les boutons du plan de travail, coupe la vue ouverte le long d'un plan afin que vous puissiez vérifier les murs, les cavités et les pièces qui s'emboîtent les unes dans les autres. Rien n'est coupé pour vrai : le design, ses fichiers et chaque export restent entiers. Là où le plan traverse un corps plein, la coupe est remplie de la couleur du corps, un peu plus foncée, et un évidement à l'intérieur reste vide, de sorte qu'on distingue le plein du creux ; la face remplie apparaît un instant après que le plan s'est arrêté. Sous {{ui:camera.sectionCutFace}}, tu choisis l'aspect de la coupe : {{ui:camera.sectionCutFaceHatch}}, le réglage de départ, la hachure comme un plan, et un corps situé dans un autre est hachuré dans l'autre sens, pour que les deux se distinguent ; {{ui:camera.sectionCutFaceFill}} la remplit d'une seule couleur ; {{ui:camera.sectionCutFaceOpen}} la laisse ouverte, et tu vois l'intérieur de la peau du corps. Le choix vaut pour tous les dessins.

![La fenêtre de l'outil Vue en coupe à côté d'un corps coupé le long de l'axe X : la coupe montre le trou à l'intérieur.](shot:section-view)

- Choisissez l'axe sur lequel se situe le plan : X (largeur), Y (profondeur) ou Z (hauteur), comme dans les champs de position. L'avion commence au milieu de votre dessin.
- {{ui:camera.sectionOrientation}} indique ce que suivent ces axes. {{ui:camera.sectionOrientationWorld}} prend les axes du modèle. {{ui:camera.sectionOrientationWorkplane}} prend ceux du plan de travail : Z coupe alors parallèlement à lui, X et Y perpendiculairement, et la position se compte depuis son origine. Avec le plan de travail sur une face inclinée, tu coupes ainsi parallèlement à cette face, et la coupe suit quand tu déplaces le plan de travail. {{ui:camera.sectionOrientationView}} tourne le plan face à l'écran : il enlève ce qui se trouve devant, et le curseur le pousse plus loin dans le modèle dans le sens du regard, par exemple pour atteindre une pièce cachée et la sélectionner. Quand tu tournes la vue, la coupe tourne avec elle ; zoomer et déplacer la vue la laissent en place. Désactive {{ui:camera.sectionFollowView}} pour garder la coupe immobile et regarder la face de coupe de côté.
- {{ui:camera.sectionCoarse}} déplace le plan sur tout le dessin, {{ui:camera.sectionFine}} le déplace un peu de chaque côté de son emplacement, sur des dixièmes de millimètre. Vous pouvez également saisir le poste.
- {{ui:camera.sectionTop}} et {{ui:camera.sectionBottom}}, à côté de la position, placent le plan juste à l'intérieur du haut ou du bas de la sélection, ou de tout le modèle si rien n'est sélectionné, par exemple pour mesurer pile au bord. Sur X et Y, et avec les axes de la vue, ils s'appellent {{ui:camera.sectionMax}} et {{ui:camera.sectionMin}}.
- Le bouton à côté des axes montre l'autre côté de la coupe, {{ui:camera.sectionReset}} remet le plan au milieu, et {{ui:camera.sectionShowPlane}} masque le plan bleu.
- Vous pouvez cliquer et sélectionner ce que la coupe laisse ouverte, parois intérieures incluses.
- {{ui:camera.sectionWorkplane}} met le plan de travail sur la coupe. Il repose sur le plan de la coupe et fait face à l'extérieur du corps qui reste, comme le visage qu'une coupure laisse. Si vous passez ensuite à l'esquisse, elle commence exactement là et le contour pâle montre la coupe, que vous pouvez dessiner et sur laquelle vous pouvez vous accrocher. C'est ainsi que vous dessinez un couvercle qui s'adapte à la cavité que vous avez ouverte avec la section, par exemple. Le bouton à côté des axes choisit quel côté reste, et avec lui, dans quelle direction le plan de travail est orienté. Vous remettez le plan de travail sur la plaque de base comme d'habitude.
- {{ui:camera.sectionSketch}} commence une nouvelle esquisse directement sur la coupe, avec déjà les contours de la coupe comme lignes : un trou arrive comme un vrai cercle, un coin arrondi comme un arc. Modifiez-les, supprimez ce dont vous n'avez pas besoin, dessinez davantage et terminez : le corps sort de la coupe vers le côté retiré, si bien qu'une pièce qui doit s'ajuster à une autre, comme un couvercle, un insert ou un joint, part du contour même de cette pièce. Le bouton à côté des axes choisit ce côté. Comme pour le SVG, seuls les corps visibles comptent et les trous sont déjà soustraits.
- {{ui:camera.sketchFromFace}}, le bouton à côté de {{ui:camera.placeWorkplane}}, fait la même chose en un clic, sans vue en coupe : cliquez dessus, puis sur une face plane d'une pièce. Une nouvelle esquisse commence sur cette face avec son contour et chaque trou qu'elle contient, les trous en vrais cercles ; seule la pièce cliquée compte. Terminez-la et le corps sort de la face, de sorte qu'une plaque ou un couvercle qui doit s'aligner sur les trous de vis d'une autre pièce part de ces trous mêmes. [[Esc]] ou un second clic sur le bouton annule. La face est ce qui se tient par des arêtes : ce qui se trouve par ailleurs dans le même plan, comme une seconde face qui ne la touche qu'en un coin, ou une coupe que le plan ferait plus loin dans la pièce, reste en dehors.
- {{ui:camera.sketchFromOutline}}, à côté, prend des objets entiers au lieu d'une face : sélectionnez-en un ou plusieurs et cliquez dessus. Leur contour, vu perpendiculairement au plan de travail, devient une nouvelle esquisse posée sur le plan de travail, avec les trous qui traversent. Avec le plan de travail sur le plateau, c'est le contour vu de dessus ; pour la vue d'un côté, placez d'abord le plan de travail sur une face latérale. Les objets masqués restent à l'écart, et un trou sélectionné découpe les autres comme à l'export.
- {{ui:camera.sectionMeasure}} mesure directement sur la coupe : le contour apparaît en bleu, et deux clics dessus donnent la distance, plus ses parties selon les deux axes du plan. Les deux points s'accrochent au contour, les coins en premier. Lorsque le deuxième clic atterrit n'importe où sur le mur opposé, il s'aligne sur le premier point - vous pouvez ainsi lire l'épaisseur du mur, les espaces et le dégagement sans viser exactement. Un troisième clic démarre la mesure suivante, [[Esc]] termine la mesure. Les points disparaissent alors aussi et ne reviennent pas la fois suivante ; le bouton à la corbeille à côté du nombre efface les points sans terminer la mesure. Le déplacement de l'avion efface la mesure. Sur un contour rond, par exemple la coupe d'un cylindre ou d'un trou, une petite croix marque le centre, et le centre s'accroche aussi. Cliquez un point du cercle, puis approchez-vous du point opposé : le second clic tombe exactement en face, à travers le centre, et le nombre est précédé de Ø, c'est le diamètre. Du centre à un point du cercle, vous lisez R, le rayon. Dès que le premier point est sur un cercle, un anneau en pointillés marque le point opposé, et il s'accroche d'un peu plus loin.
- {{ui:camera.sectionExportSvg}} enregistre les contours sur le plan de coupe au format SVG au 1:1, pour un laser, un traceur, un gabarit ou un joint. Une coupe en X est vue de droite, une coupe en Y de face, une coupe en Z de dessus. Comme lors de l'exportation, seuls les corps visibles entrent, les trous sont déjà supprimés et les corps de la même couleur sont réunis en un seul contour. Chaque couleur conserve son propre chemin sans remplissage, de sorte que le logiciel laser les sépare sous forme de calques.

La fenêtre d'outil s'accroche à son bouton. Si elle recouvre quelque chose, faites-la glisser par sa barre de titre n'importe où sur le plan de travail ; elle s'y ouvrira la prochaine fois aussi. Double-cliquez sur la barre de titre ou déposez-la sur le bouton pour la remettre en place.

Le X et [[Esc]] ferment la fenêtre d'outil ; si une mesure est en cours, [[Esc]] la termine d'abord. La coupe reste jusqu'à ce que vous la désactiviez avec {{ui:camera.sectionActive}}, que vous cliquiez sur son bouton dans la barre pendant que la fenêtre est ouverte, ou que vous reveniez à l'aperçu des conceptions. Tant qu'elle est active, son bouton reste mis en évidence. Ce que vous placez du côté retiré par la coupe n'apparaît qu'une fois la coupe désactivée. Une tablette n'a pas de touche [[Esc]], la fenêtre d'outil y a donc deux boutons de plus : {{ui:camera.sectionBack}} termine la mesure si elle est en cours et ferme sinon la fenêtre d'outil, et {{ui:camera.sectionConfirm}} ferme la fenêtre d'outil en une étape. Un ordinateur ne les affiche pas.

## Le plan de travail

Les nouvelles formes s'alignent sur le plan de travail. Au début, c'est la plaque de base avec la grille. Mais vous pouvez le poser sur n'importe quelle surface, pour placer quelque chose sur un côté ou une face inclinée.

1. Appuyez sur [[W]] ou cliquez sur {{ui:camera.placeWorkplane}}.
2. Déplacez la souris sur une face d'un corps. Il s'allume.
3. Un clic y place le plan de travail. Tout ce que vous ajoutez repose désormais sur ce visage.

Cliquez plutôt sur la plaque vide et le plan de travail redevient le plan normal : toute la plaque avec sa grille, l'origine au milieu. Maintenez [[Alt]] enfoncé en cliquant et le plan de travail repose à plat à l'endroit sur lequel vous avez cliqué, sur la grille d'accrochage. De nouvelles formes et une esquisse terminée, également tournée, apparaissent alors là plutôt qu'au milieu de la planche. Alors que le plan de travail repose ainsi à plat sur la plaque, la plaque ne montre que son contour : deux grilles dans le même plan formeraient un motif scintillant.

Sur une face, l'origine du plan de travail s'accroche autrement à la grille. Cliquez près d’un coin du visage et il se place exactement sur ce coin. Près d'un bord, il repose sur le bord et la grille s'aligne avec lui ; c’est ainsi que l’on choisit volontairement l’angle de la grille. Sans coin ni bord, la grille sur une face couchée est parallèle au corps, donc sur une boîte tournée, elle est tournée avec lui.

Un clic à côté de la plaque ou [[Esc]] ramène le plan de travail à la plaque de base. {{ui:camera.resetWorkplane}} est encore plus rapide : le bouton avec la flèche vers le bas se trouve dans la barre de vue sous l'œil tandis que le plan de travail se trouve sur un visage. [[Shift]]+[[W]] le place directement sur la face actuellement sélectionnée. [[Alt]]+[[W]] le ramène sur la plaque de base à tout moment, qu'il y ait une sélection ou non. Si vous maintenez [[Shift]] tout en cliquant, le plan pointe dans l'autre sens.

Lorsqu'un plan de travail repose sur une face, un œil apparaît à côté de {{ui:camera.placeWorkplane}}. Il masque le plan de travail sans le faire tomber, pour une vision claire du design : de nouvelles formes se posent toujours sur cette face, et la rotation tourne toujours autour d'elle. Un clic sur l'œil le montre à nouveau, tout comme la définition d'un nouveau plan de travail.

Pour regarder le plan de travail de face, appuie sur [[P]] ou clique sur {{ui:camera.lookOntoWorkplane}} à côté de {{ui:camera.placeWorkplane}} dans la barre de vue. La vue tourne jusqu'à ce que tu voies le plan de face, du côté vers lequel poussent les nouvelles formes, avec son origine au milieu. Sur la plaque de base, c'est la vue de dessus.

## Plateaux d'impression

Quand un design contient plus qu'un plateau ne peut imprimer, une boîte avec son couvercle et ses inserts par exemple, il peut avoir plusieurs plateaux d'impression. Cliquez sur {{ui:editor.tool.buildPlates}} dans le groupe {{ui:editor.group.arrange}}, ou choisissez {{ui:plates.moveTo}} dans le menu du clic droit sur un corps. Une barre apparaît au pied de la vue, avec un bouton par plateau ; le nombre indique combien de corps s'y trouvent.

- Chaque plateau est aussi grand que le plan de travail, et les plateaux sont côte à côte à droite du premier, à 20 mm l'un de l'autre. Un corps appartient au plateau sur lequel se trouve le milieu de son empreinte ; en le faisant glisser de l'autre côté, il passe sur l'autre plateau. Un design compte jusqu'à 12 plateaux.
- Un clic sur un plateau dans la barre l'affiche, et les nouvelles formes, les fichiers importés et les pièces collées s'y posent alors. {{ui:plates.showAll}} les affiche tous. Un double-clic sur un plateau, ou {{ui:plates.rename}}, lui donne un nom comme « Couvercle », écrit sur le plateau.
- {{ui:plates.selectBodies}}, le bouton après {{ui:plates.remove}}, sélectionne tous les corps visibles du plateau actif. C'est ainsi qu'un plateau entier passe dans un autre design : sélectionnez-le, appuyez sur [[Ctrl]]+[[C]] pour le copier ou sur [[Ctrl]]+[[X]] pour le retirer, ouvrez l'autre design, cliquez sur le plateau où il doit aller et appuyez sur [[Ctrl]]+[[V]]. Les pièces arrivent sur ce plateau disposées comme avant. [[Delete]] vide le plateau à la place.
- Une nouvelle esquisse sur le plateau commence aussi sur le plateau actif : la zone d'esquisse montre ce plateau avec ses corps, et le corps terminé s'y trouve.
- {{ui:plates.moveLeft}} et {{ui:plates.moveRight}} changent l'ordre, les corps suivant leur plateau. {{ui:plates.remove}} retire le plateau actif ; ses corps passent sur le premier plateau au même endroit.
- {{ui:plates.arrange}} dispose les corps sélectionnés, ou tous, rangée par rangée sur les plateaux, les plus grands d'abord, à 5 mm l'un de l'autre, et ajoute des plateaux tant qu'il en faut. Un corps plus grand qu'un plateau reste en place.
  Une sélection commence sur le plateau où elle se trouve, ou sur le plateau actif si elle en occupe plusieurs, et continue sur les plateaux suivants, jamais en revenant aux précédents ; ce qui n'y trouve pas de place reste en place.
- {{ui:plates.perRow}}, la liste à côté, fixe combien de plateaux se trouvent dans une rangée : huit plateaux peuvent former deux rangées de quatre. La rangée suivante se place devant et les corps suivent leur plateau ; Annuler rétablit ensemble les rangées et les corps.
- {{ui:plates.export}} écrit le plateau actif en 3MF en un clic, sous le nom du plateau et quelle que soit la sélection. [[Shift]] et un clic ouvre la fenêtre d'export avec ce plateau choisi, pour un autre format.
- Avec une imprimante choisie, chaque corps est contrôlé par rapport à son propre plateau, et la hauteur d'impression compte à partir du corps le plus bas de ce plateau. Un plateau avec un corps qui ne tient pas affiche son nombre en rouge.
- Dans les propriétés, X compte à partir du milieu du plateau du corps.

La fenêtre d'export propose alors {{ui:export.plates}} : tous les plateaux dans un fichier, côte à côte comme dans le design ; un fichier par plateau, réunis dans un ZIP (STL, 3MF et OBJ) ; ou un seul plateau, placé à l'endroit du premier. Un trancheur ouvre chaque fichier comme un seul plateau ; pour imprimer les plateaux l'un après l'autre, prenez donc les fichiers par plateau. Dans OrcaSlicer, la commande « Organiser » sur un 3MF de tous les plateaux place les corps qui ne tiennent pas ensemble sur un plateau à raison d'un par plateau. Déplacer des corps entre plateaux, les répartir, ordonner les plateaux et retirer un plateau peuvent être annulés ; ajouter un plateau vide et nommer un plateau sont enregistrés avec le design sans étape d'annulation.

## Grille et capture

La grille montre la taille de la plaque. En bas à droite se trouve l'**étape d'accrochage** : déplacer et mettre à l'échelle l'accrochage par pas de cette taille, par exemple 1 mm. Réduisez-le pour un travail fin et plus grand pour un arrangement grossier. {{ui:editor.tool.snapToGrid}} dans le ruban déplace ensuite les formes sélectionnées sur le croisement de grille le plus proche. Lors du déplacement, les formes s'alignent également sur d'autres formes, voir [Sélection et organisation](chapter:select-and-arrange).
Un clic bref avec le bouton du milieu de la souris, sans bouger la souris, ouvre le menu des pas d'accrochage juste sous le pointeur, dans une esquisse aussi ; glisser en tenant le bouton du milieu déplace toujours la vue. Dans l'éditeur 3D, sa ligne de titre porte aussi le bouton mm / in : vous passez des millimètres aux pouces sans qu'il se ferme.

> **Conseil :** Arrêtez de faire pivoter la vue lorsque vous assemblez exactement les pièces. Utilisez les touches numériques pour accéder à la vue droite de dessus ou de face et appuyez sur [[O]] pour l'affichage plat. Vous voyez alors immédiatement si les deux bords sont vraiment à égalité.

### La fenêtre des réglages

La roue dentée dans la ligne du titre ({{ui:editor.workspaceSettings}}) ouvre les réglages. À gauche se trouvent neuf zones : {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} et {{ui:backups.settingsTitle}}. Une modification compte tout de suite. {{ui:workspace.makeDefault}} en bas enregistre les réglages actuels comme réglages par défaut, afin qu'une nouvelle conception commence avec eux. Un fichier que vous ouvrez apporte ses propres réglages ; {{ui:workspace.useMyDefault}} à côté applique à la conception ouverte vos couleurs, votre grille, votre précision, votre grille d'accrochage et le reste enregistrés, en gardant ses unités et son échelle (la précision et la grille d'accrochage suivent quand les unités correspondent). Si vos réglages par défaut comportent une imprimante, cette imprimante arrive avec la taille de son plateau ; sans imprimante, la conception garde son plateau et son imprimante. {{ui:workspace.close}} en haut à droite ferme la fenêtre. Cette partie passe les réglages en revue un par un. Sur la page d'accueil, {{ui:dashboard.settings}} en haut ouvre la même fenêtre sans projet : chaque changement y va directement dans vos réglages par défaut pour les nouveaux projets, et les boutons qui font passer les réglages entre un projet et les réglages par défaut sont absents. Les zones propres à ce navigateur, comme {{ui:backups.settingsTitle}}, sont les mêmes dans les deux cas.

{{ui:profiles.title}}, au-dessus, gardent plusieurs jeux de réglages, par exemple un par imprimante. {{ui:profiles.save}} enregistre les réglages de la fenêtre sous un nom, jusqu’à douze dans ce navigateur ; {{ui:profiles.apply}} les applique au projet ouvert comme {{ui:workspace.useMyDefault}}, imprimante avec son plateau et pas d’accrochage compris. Le fichier de réglages les emporte.

{{ui:workspace.exportSettings}} enregistre les réglages de la fenêtre dans un fichier (layerling-settings-<date>.json) : les couleurs, la grille, les ombres, la caméra et les valeurs par défaut des formes, avec le thème, la taille de la barre d'outils, le coin du cube de vue, les couleurs des formes et le jeu de chaque imprimante. Sur un autre ordinateur, ou après une perte de données du navigateur, {{ui:workspace.importSettings}} relit le fichier : il devient votre valeur par défaut pour les nouveaux designs et s'applique au design ouvert comme {{ui:workspace.useMyDefault}}. Vos propres touches des raccourcis clavier suivent aussi.

{{ui:workspace.search}}, au-dessus des rubriques, trouve un réglage sans en connaître la rubrique. Tapez **zoom** : à droite apparaissent tous les réglages concernés, de toutes les rubriques, et vous pouvez les modifier aussitôt. La recherche porte sur les noms, les explications et les choix des menus. Le nombre à côté d’une rubrique indique combien de réglages y ont été trouvés ; un clic sur la rubrique l’ouvre en entier, les réglages trouvés étant marqués. [[Esc]] ou la croix efface la recherche.

### Apparence : thème et cube de vue

{{ui:workspace.theme}} définit la palette de couleurs de tout le programme : {{ui:workspace.themeSystem}} suit votre ordinateur, les autres sont {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} et {{ui:workspace.themeGraphite}}. Vous pouvez aussi la changer en haut à droite de l'éditeur.

![L'éditeur dans le thème Argent : surfaces d'un gris neutre et zone de travail claire.](shot:editor-silver)

{{ui:workspace.shapeColors}} met la couleur avec laquelle commence une nouvelle forme sur les images de la bibliothèque de formes (la couleur de son type, ou celle que vous avez enregistrée avec {{ui:inspector.saveDefaults}}). Désactivez-le si vous préférez des images grises ; votre navigateur se souvient du choix.

{{ui:workspace.viewCubePosition}} sous {{ui:workspace.appearance}} place le cube d'orientation dans un autre coin de l'espace de travail : {{ui:workspace.viewCubePositionTopLeft}} (comme toujours), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} ou {{ui:workspace.viewCubePositionBottomRight}}. Dans tout autre coin qu'en haut à gauche, la barre de vue remonte à la place libérée par le cube. En bas à droite, le cube se tient juste au-dessus de la commande {{ui:inspector.snapGrid}}. Tant que les propriétés d'une forme sont ouvertes à droite, un cube placé à droite se décale à leur gauche. Le coin est conservé dans ce navigateur et s'applique à chaque conception. Dans une fenêtre étroite, comme sur un téléphone, le réglage est masqué et le cube reste en haut à gauche.

### Ruban : taille et boutons

{{ui:workspace.toolbarSize}} sous {{ui:workspace.ribbon}} rend les boutons du ruban en haut, son menu de forme, la barre de vue à gauche et le panneau des propriétés à droite plus petits ou plus grands : {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (comme toujours) ou {{ui:workspace.toolbarSizeLarge}}. Small laisse plus de place pour le plan de travail sur un ordinateur portable ; grand est plus facile à frapper sur un grand écran ou avec un doigt. Avec de gros boutons, les groupes du ruban passent sur une deuxième rangée lorsque la fenêtre est trop étroite pour eux. La taille se règle dans l'onglet {{ui:workspace.ribbon}} des réglages ; elle est conservée dans ce navigateur et s'applique à chaque conception.

{{ui:workspace.ribbonButtons}} retire du ruban les groupes et les boutons que vous n'utilisez jamais. Cliquez sur un groupe pour ouvrir sa liste : {{ui:workspace.ribbonGroupShown}} retire tout le groupe, la coche à côté d'un bouton seulement ce bouton. {{ui:workspace.ribbonShowAll}} remet tout. Un groupe sans bouton disparaît et les autres se resserrent, si bien qu'une plus grande partie du ruban tient sur une ligne.

![La page Ruban des réglages de l'espace de travail, avec la liste des groupes et des boutons que l'on peut retirer du ruban.](shot:settings-ribbon)

Ce que vous retirez ne manque que dans le ruban : la recherche de commandes ([[Ctrl]]+[[K]]) le trouve toujours et sa touche le lance toujours. Les flèches à côté d'un groupe le montent ou le descendent dans la liste, donc le long du ruban ; {{ui:workspace.ribbonResetOrder}} rétablit l'ordre d'origine. Les flèches à côté d'un bouton le déplacent de la même façon dans son groupe . L'Aide reste toujours. Le groupe Formes se déplace et se retire comme les autres ; son panneau s'ouvre toujours depuis la recherche de commandes. Ce navigateur retient le choix, qui entre aussi dans le fichier de {{ui:workspace.exportSettings}}. Il vaut pour l'éditeur 3D ; l'esquisse a sa propre barre. Là, {{ui:editor.group.clipboard}} et {{ui:editor.group.history}} sont en tête tant qu'ils se trouvent avant {{ui:editor.group.shapes}} dans le ruban 3D ; déplacés après {{ui:editor.group.shapes}}, ils restent après {{ui:sketch.group.select}}.

{{ui:workspace.ribbonFold}}, sous {{ui:workspace.ribbonGroupShown}} dans la liste d'un groupe, dit ce que fait le groupe quand la fenêtre manque de place pour tous. {{ui:workspace.ribbonFoldAuto}} est le réglage d'origine : les groupes les moins utilisés se replient d'abord. {{ui:workspace.ribbonFoldAlways}} garde le groupe replié en un seul bouton, même dans une fenêtre large : il prend peu de place et reste à portée de main. {{ui:workspace.ribbonFoldKeep}} ne le replie qu'après tous les autres. {{ui:workspace.ribbonResetOrder}} rétablit aussi ce choix. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} et {{ui:editor.section.surface}} sont quatre groupes à part entière : chacun se déplace, se replie et se retire séparément. {{ui:workspace.ribbonFoldAll}}, en haut de la liste, replie tous les groupes d’un coup : le ruban reste court et chaque groupe s’ouvre sous la souris ; {{ui:workspace.ribbonUnfoldAll}} annule cela.

{{ui:favorites.title}} rassemble au même endroit les outils que vous utilisez le plus, de n'importe quel groupe. Faites un clic droit sur un bouton du ruban ou une forme de la bibliothèque et choisissez {{ui:favorites.add}} ; sur une tablette, maintenez-le plutôt appuyé un instant. L'étoile à côté d'un bouton dans la liste ci-dessus fait de même. Les favoris forment un groupe à part à côté de {{ui:editor.group.file}}. Faites glisser son nom vers la vue, et ils flottent au-dessus de la vue dans une barre comme la barre de mesure : son premier bouton la replie, le faire glisser la déplace, et relâchée au-dessus du ruban elle y retourne. La poignée en bas à droite fixe combien de boutons se suivent côte à côte, d'une colonne à une seule ligne. Faites glisser un favori sur un autre pour changer l'ordre (sur une tablette, maintenez-le appuyé un instant, puis déplacez-le), ou faites un clic droit dessus. Un favori reste même si vous retirez son bouton de son propre groupe. Tout est gardé dans ce navigateur et va dans le fichier de {{ui:workspace.exportSettings}}.

### Apparence : mode rapide

{{ui:workspace.fastMode}} est fait pour les ordinateurs plus lents. Il désactive les ombres, les lignes de bord sur tous les corps et l'inertie de la caméra, et ne dessine la vue qu'à la résolution de l'écran. Vos propres réglages sont gardés pour plus tard, et les commutateurs qu'il remplace indiquent {{ui:workspace.offInFastMode}} tant qu'il est actif. Ce qui aide d'autre sur un ordinateur lent figure plus bas sous « Quand layerling semble lent ».

### Apparence : couleurs de la zone de travail et de l'esquisse

Les couleurs de la zone de travail se règlent sous {{ui:workspace.appearance}} : {{ui:workspace.backgroundColor}} et {{ui:workspace.surfaceColor}} pour le thème clair (les thèmes sombres gardent les leurs), à côté de la couleur de la grille sous {{ui:workspace.workplane}}. Chaque couleur est un bouton qui montre la couleur. Un clic ouvre une petite fenêtre avec le champ de couleur, une rangée de couleurs toutes prêtes, un champ pour la valeur hexadécimale et une flèche qui remet la couleur de départ de layerling. [[Enter]] prend une valeur hexadécimale saisie, tout comme un clic en dehors de la fenêtre.

La vue d'esquisse a ses propres couleurs : {{ui:workspace.sketchBackground}} pour la fenêtre autour de la feuille, {{ui:workspace.sketchPlateColor}} pour la feuille sous la grille et {{ui:workspace.sketchGridColor}}, le tout pour le thème clair. {{ui:workspace.sketchGridMajorColor}} donne aux lignes plus foncées de la grille de l'esquisse une couleur à elles ; sans elle, elles sont tirées de la couleur de la grille. {{ui:workspace.sketchMatch}} reprend les couleurs de la zone de travail en un clic, y compris celle des lignes plus foncées. La fenêtre des paramètres s'ouvre aussi pendant que vous dessinez une esquisse, où vous voyez aussitôt les nouvelles couleurs.

{{ui:workspace.classicLook}} règle la zone de travail comme la montre Tinkercad : fond blanc, une grille millimétrique bleu pâle avec une ligne plus foncée tous les centimètres, des lignes de bord noires, une lumière venant d'en haut avec des ombres douces. Chaque valeur peut encore être modifiée seule par la suite. Toutes commencent comme layerling a toujours été, et ce qui vous convient dépend de votre écran.

![Les paramètres sous Apparence : couleurs d'arrière-plan et du plan de travail pour le thème de lumière et le commutateur pour les lignes de bord sur tous les corps.](shot:settings-appearance)

![L'éditeur dans la palette de couleurs sombres. Vous définissez la palette de couleurs en haut à droite : Système, Clair, Argent, Foncé ou Graphite.](shot:editor-dark)

### Apparence : flèches d'axes et lignes de bord

{{ui:workspace.showAxes}} (activé par défaut) dessine trois flèches dans le coin arrière gauche de la plaque : **X** en rouge vers la droite, **Y** en vert vers l'arrière et **Z** en bleu vers le haut, comme le comptent les champs de position. C'est la règle de droite que Tinkercad, les programmes de CAO et les slicers utilisent également. Avec le plan de travail sur une face, ils le suivent. Éteignez-les ici s'ils vous gênent. Tant que les flèches sont affichées, la croix centrale de la grille prend aussi leurs couleurs : la ligne le long de X en rouge, celle le long de Y en vert. Ainsi, même sur une petite pièce, vous voyez tout de suite dans quel sens va chaque axe. Dans l'esquisse, les deux lignes zéro prennent aussi ces couleurs.

{{ui:workspace.edgeLines}} dessine un contour sur chaque corps, dans la couleur de {{ui:workspace.edgeColor}} (noir au départ, comme dans Tinkercad) : cela aide lorsque des couleurs sombres se rejoignent. C'est désactivé par défaut, et les très grands maillages importés sont laissés de côté.

![Trois corps sombres avec des lignes de bord activées : les contours les séparent.](shot:edge-lines)

{{ui:workspace.strongHoles}} dessine les trous dans un gris plus sombre, moins transparents et entourés d'une ligne sombre. Cela aide quand un trou est difficile à trouver parmi des corps transparents. Contrairement aux lignes de bord, il reste actif en mode rapide.

{{ui:workspace.holeOpacity}}, juste en dessous, règle la densité des trous, de 10 à 90 pour cent. Plus bas, on voit mieux où un trou touche un corps. Au départ, il est automatique : 52 pour cent, ou 72 avec {{ui:workspace.strongHoles}} ; un double-clic sur le curseur y revient.

### Apparence : lumière et ombres

{{ui:workspace.showShadows}} active ou désactive les ombres portées. Deux curseurs définissent la manière dont les corps sont éclairés. {{ui:workspace.shadowStrength}} indique à quel point les ombres portées sont sombres, et {{ui:workspace.shadeContrast}} déplace la lumière de la lumière ambiante uniforme vers la lumière principale : vers « punchy », les côtés ombrés deviennent plus sombres et les ombres ressortent davantage, vers « doux », tout devient plus plat. Tout en haut, le contraste devient très fort, si bien que les côtés ombrés et les ombres deviennent vraiment sombres. {{ui:workspace.shadowSoftness}} rend les bords des ombres doux au lieu de nets. {{ui:workspace.lightAzimuth}} fait tourner la lumière principale autour du plateau (0° depuis l'avant, 90° depuis la droite), et {{ui:workspace.lightElevation}} la soulève ; à 90°, elle se tient droit au-dessus du plateau comme dans Tinkercad, et les ombres tombent juste sous les corps. {{ui:workspace.softLighting}} fait venir la plus grande partie de la lumière de l'endroit d'où vous regardez, en tournant avec la vue : aucune face ne reste sombre, et une face de couleur sombre tournée vers le haut n'est plus brûlée en blanc. La lumière principale reste un peu pour les ombres, et le curseur de contraste fonctionne toujours. Si un reflet clair se voit encore avec la lumière basse, montez {{ui:workspace.lightElevation}} à 90° : on dirait alors Tinkercad. {{ui:workspace.lightReset}} remet tout en place.

### Apparence : mesures sur le plan de travail

{{ui:workspace.showMoveDimensions}} montre de combien vous déplacez pendant le glissement, {{ui:workspace.showOriginDimensions}} les distances de la sélection à l'origine du plateau, aussi avec plusieurs corps sélectionnés. Avec {{ui:workspace.dimensionsAlwaysVisible}}, ces mesures — ainsi que la hauteur au-dessus du plateau lorsqu'un corps ne repose pas dessus — restent visibles en permanence, et pas seulement pendant le glissement. Tant qu'un corps tourné est sélectionné, ses angles s'affichent sous lui sur le plan de travail ; {{ui:workspace.showRotationAngles}} désactive cela. Plus dans [Mesurer et annoter](chapter:measuring-and-notes).

### Commandes : sélectionner et déplacer

{{ui:workspace.selectBeforeMoving}} : un corps doit alors d'abord être sélectionné, et seul le glissement suivant le déplace. Cela aide quand des enfants ou des mains pressées touchent des corps, et sur un écran tactile.

{{ui:workspace.frameByDirection}} : un cadre tiré vers la droite ne sélectionne que ce qui se trouve entièrement à l'intérieur, un cadre tiré vers la gauche tout ce qu'il touche (dessiné en pointillés), comme dans SketchUp.

{{ui:workspace.doubleClickOpensSketch}} décide si un double-clic sur une esquisse extrudée rouvre l'esquisse, comme dans Tinkercad, et {{ui:workspace.doubleClickOpensGroup}} si un double-clic sur un groupe ou un lot l'ouvre pour l'édition. {{ui:workspace.doubleClickCentersView}} décide si un double-clic sur le plan de travail vide déplace la vue vers cet endroit.

{{ui:workspace.objectSnap}} laisse les bords et le centre d'une forme s'accrocher à d'autres formes pendant que vous la faites glisser ; le menu de la grille en bas à droite a le même commutateur. {{ui:workspace.cruise}} fait pendre une nouvelle forme au pointeur de la souris et la pose sur la face en dessous, comme Cruise dans Tinkercad ; désactivé, une nouvelle forme apparaît au milieu du plateau. Plus dans [Sélectionner et disposer](chapter:select-and-arrange).

### Commandes : souris et caméra

{{ui:workspace.zoomSpeed}} est un curseur de lent à rapide : la vitesse de zoom de la molette et du pavé tactile ; les boutons et les touches de zoom gardent leurs petits pas. {{ui:workspace.panSpeed}} est aussi un curseur de lent à rapide : la vitesse à laquelle la vue suit la souris quand vous la décalez ; au milieu, le point saisi reste sous le pointeur. {{ui:workspace.cameraInertia}} : après avoir lâché la souris, la vue continue de tourner ou de se décaler un instant et ralentit doucement. Désactivée, elle s'arrête aussitôt, comme dans Tinkercad et Fusion 360.

### Apparence : la vue

{{ui:workspace.startInPerspective}} : l'éditeur s'ouvre alors dans la vue en perspective, et non dans la vue plate.

{{ui:workspace.startWithScrollbars}} : un projet s'ouvre alors avec les barres de défilement de la vue. Le réglage est enregistré avec le projet et avec {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}} : désactivé, la barre de vue n'apparaît pas dans l'éditeur 3D ; l'esquisse garde la sienne. Les outils de mesure disparaissent avec elle, sauf si {{ui:workspace.measureBar}} est activé : ils se trouvent alors dans leur propre barre, que l'on déplace en tirant sa flèche et que l'on replie d'un clic. Les deux sont gardés dans ce navigateur, pas dans le projet.

{{ui:workspace.viewBarOpensOnHover}} : une barre de vue repliée s'ouvre tant que la souris est sur sa flèche et se replie peu après que la souris l'a quittée, sauf si l'un de ses outils est en cours d'utilisation. Un clic sur la flèche pendant qu'elle est ainsi ouverte la garde ouverte. Cela ne vaut que pour la souris ; sur un écran tactile, un toucher ouvre la barre comme avant.

{{ui:workspace.showStepNotices}} : après une étape comme une union, un court message en haut à gauche de la vue dit ce qui a été fait et propose {{ui:shortcuts.undo}}. Désactivé, ces messages n'apparaissent plus ; ceux qui attendent quelque chose de vous ou signalent un problème s'affichent toujours, et {{ui:editor.tool.undo}} dans le ruban nomme toujours l'étape quand vous le survolez.

{{ui:workspace.showHoverHints}} : les petites étiquettes qui apparaissent quand la souris s'arrête sur un bouton, une poignée ou une flèche. Désactivées, elles n'apparaissent nulle part ; les points d'interrogation et la recherche de commandes ([[Ctrl]]+[[K]]) expliquent toujours les outils. Désactivées, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} juste en dessous garde les info-bulles dans le ruban, la barre de vue et les fenêtres et ne les retire qu’au-dessus de la vue 3D et de l’esquisse.

{{ui:workspace.viewCubeKeepsTurn}} : un clic sur Haut ou Bas du cube de vue, ou les touches 5 et 6, regarde droit vers le bas ou vers le haut et garde la vue tournée comme elle est, arrondie au quart de tour le plus proche. Si tu regardais le plateau depuis la droite, le côté droit reste en bas. Désactivé, comme au départ, l'avant est toujours en bas.

{{ui:workspace.startView}} définit l'angle sous lequel s'ouvre une nouvelle conception et auquel revient {{ui:camera.home}}. Tournez et zoomez la vue comme vous l'aimez, puis cliquez sur {{ui:workspace.startViewUseCurrent}} ; {{ui:workspace.startViewStandard}} ramène la vue habituelle de l'avant droit. Cela vaut pour chaque conception de ce navigateur. Une conception que vous rouvrez s'ouvre toujours comme vous l'avez laissée.

{{ui:workspace.overhangAngle}} est l'angle à partir duquel une face compte comme un porte-à-faux quand vous activez Afficher les porte-à-faux dans le menu de visibilité : ces faces sont hachurées de rouge et de blanc. 30° est prudent, 70° compte sur un bon refroidissement de l'impression ; 45° est le départ habituel. Tant qu'ils sont affichés, une ligne sous la vue indique le porte-à-faux le plus raide et combien de cm² ont besoin de supports.

{{ui:workspace.booleanTriangleLimit}} limite le nombre de triangles qu'un maillage importé peut avoir quand vous le coupez, le fusionnez ou l'intersectez, car cela se calcule dans votre navigateur. Un maillage au-dessus de la limite n'est pas traité ; simplifiez d'abord le maillage, ou relevez la limite si votre ordinateur le supporte. Une limite plus haute peut figer l'éditeur quelques secondes.

### Mesure : unités, échelle et pas d'accrochage

Sous {{ui:workspace.measurement}}, vous réglez {{ui:workspace.units}}, l'unité dans laquelle les mesures s'affichent ({{ui:workspace.scale}} : millimètres, centimètres ou mètres en métrique, pouces ou pieds en impérial), le nombre de décimales d'un nombre ({{ui:workspace.accuracy}}), le {{ui:workspace.snapGrid}} auquel s'accrochent le déplacement et le redimensionnement, et vos propres pas d'accrochage sous {{ui:workspace.customSnapGrids}}.

Sous {{ui:workspace.measurement}} dans les paramètres, vous définissez {{ui:workspace.units}}. Avec {{ui:units.imperial}}, layerling affiche chaque mesure en pouces, sur la forme, dans le panneau des propriétés, sur le ruban à mesurer et sur la règle. La grille d'accrochage propose alors des pas de 1/64 à 1 pouce, et la grille sur la plaque est dessinée en pouces (1/8 à 1 pouce, 1/4 de pouce par défaut) avec une ligne plus forte sur chaque pouce entier. Sous {{ui:workspace.inchFormat}}, vous choisissez si les pouces apparaissent sous forme de fractions comme dans Tinkercad (1 5/8, arrondi à 1/64 de pouce) ou sous forme de décimales (1,625) avec autant de décimales que défini sous {{ui:workspace.accuracy}}. Vous pouvez taper l'un ou l'autre, "1 5/8" inclus. Le plus rapide pour passer des millimètres aux pouces est le petit commutateur **mm | in** à côté de {{ui:inspector.snapGrid}}, en bas de la fenêtre des propriétés : il change l'unité, la grille de la plaque et le pas d'accrochage comme les paramètres, pour cette conception.

Sous {{ui:workspace.customSnapGrids}}, au même endroit, vous ajoutez vos propres étapes d'accrochage : un nom et une taille en millimètres, par exemple "Pin pitch 2,54 mm" pour l'espacement des puces DIP, des embases à broches et des trous de carte perforée, ou "MX Key Unit" avec 19,05 mm pour l'espacement des touches du clavier. Le menu Snap Step propose ensuite cette mesure entière, divisée en deux et en quatre (1 ×, ½ × et ¼ ×), de sorte que les formes peuvent être déplacées d'un pas, d'un demi-pas ou d'un quart de pas. Les étapes personnalisées sont conservées avec la conception et accompagnent {{ui:workspace.makeDefault}}. Si vous ne voulez que la mesure elle-même, décochez {{ui:workspace.customSnapGridParts}} à côté ; le menu n'a alors que ce seul pas. Le menu les affiche après les pas standard, dans l'ordre de la liste : faites glisser une étape par la poignée devant elle, déplacez-la avec les flèches à côté de la poignée, ou rangez-les toutes d'un coup de la plus petite à la plus grande avec {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.startWithCornerRuler}} : chaque nouveau design de ce navigateur commence alors avec un carré de charpente à l’origine, voir [Mesures et notes](chapter:measuring-and-notes). Les designs existants restent tels quels, et un carré que vous retirez d’un design ne revient pas. En dessous, {{ui:workspace.startCornerRulerPlace}} propose {{ui:workspace.startCornerRulerPlace.origin}} ou {{ui:workspace.startCornerRulerPlace.plateCorner}} : le carré couvre alors le plateau de l’imprimante choisie dans les paramètres, son coin à l’avant gauche.

### Plan de travail : plateau et imprimante

{{ui:workspace.printer}} dimensionne le plan de travail au plateau de votre imprimante et signale les corps qui le dépassent, voir [Impression](chapter:printing). {{ui:workspace.showPlateLabels}} écrit le nom de la conception sur le plateau, ainsi que le nom et le volume d'impression de l'imprimante quand une imprimante est choisie.

{{ui:workspace.printerPlay}} est la place par côté dont une goupille imprimée a besoin pour tourner dans un trou imprimé sur votre imprimante. {{ui:workspace.fitTestMake}} pose sur le plateau le test d'ajustement qui le mesure ; les nouveaux couvercles, queues d'aronde, clips, écrous et la vérification du jeu partent alors de cette valeur, voir [Impression](chapter:printing). Il est gardé dans ce navigateur, pas dans le motif.

{{ui:workspace.size}} donne au plateau une taille à vous, avec {{ui:workspace.width}} et {{ui:workspace.length}} en millimètres ou dans l'unité choisie. La grille passe toujours par l'origine, si bien que les lignes plus fortes se trouvent sur les axes, quelle que soit la mesure du plateau.

### Plan de travail : grille

{{ui:workspace.showGrid}} affiche ou masque la grille sur le plateau. {{ui:workspace.gridBlockSize}} règle l'espacement de ses lignes, et {{ui:workspace.gridMajorEvery}} si la ligne plus foncée vient tous les 5 ou tous les 10 pas de grille ; {{ui:workspace.gridMajorColor}} donne à cette ligne une couleur à elle, que prennent aussi la croix centrale et le bord du plateau. {{ui:workspace.gridColor}} est la couleur des lignes ordinaires.

Chaque ligne de la grille s'élargit quand vous zoomez, comme dans Tinkercad, et reste visible quand vous dézoomez. Si c'est trop pour vous, désactivez {{ui:workspace.gridLinesGrow}} et les lignes restent larges d'un pixel à chaque zoom, comme dans l'esquisse.

Si la grille a disparu, par exemple parce qu'une couleur a été réglée sur celle du plateau, {{ui:workspace.resetGrid}} à la fin de la zone {{ui:workspace.workplane}} ramène sa visibilité, ses couleurs, son espacement et l'épaisseur de ses lignes au réglage standard, ici et dans les réglages par défaut enregistrés avec {{ui:workspace.makeDefault}}.

### Valeurs par défaut des formes

Sous {{ui:workspace.shapeDefaults}}, vous choisissez une forme avec {{ui:workspace.shape}} et réglez comment elle commence quand vous l'ajoutez : sa couleur, sa largeur, sa longueur et sa hauteur. La couleur est celle que {{ui:inspector.saveDefaults}} enregistre dans les propriétés de la forme. {{ui:workspace.useAppDefaults}} ramène la forme à ce avec quoi l'application la fait commencer. Les formes qui ont leurs propres réglages les montrent sous {{ui:workspace.shapeDetails}}. Les valeurs s'appliquent aux nouvelles formes, pas à celles déjà sur le plateau. {{ui:workspace.customLimit}} fixe un plafond à vous pour la taille que les poignées et les propriétés peuvent donner à cette forme ; laissé vide, les limites habituelles restent.

### Historique enregistré

Sous {{ui:workspace.history}}, le curseur {{ui:workspace.savedHistory}} règle combien d'actions terminées restent disponibles pour Annuler après avoir enregistré ou rouvert une conception. Par défaut, c'est 100 actions par conception. Une limite plus basse supprime définitivement les anciennes étapes d'annulation de la conception.

## Quand layerling semble lent

layerling calcule et dessine tout dans votre navigateur. Sur un ordinateur plus ancien, doté d'une carte graphique faible ou sur plusieurs grands écrans, l'affichage peut donc sembler lent. Cela aide :

- **{{ui:workspace.fastMode}}** sous {{ui:workspace.appearance}} désactive d'un coup tout ce qui coûte cher à la vue : les ombres, les lignes de contour sur tous les corps et l'inertie de la caméra. Il dessine également la vue uniquement à la résolution de l'écran, qui, sur les écrans haute résolution, représente jusqu'à quatre fois moins de pixels. Vos propres paramètres sont conservés et s'appliquent à nouveau dès que vous le désactivez.
- **La caméra continue de tourner :** Lorsque vous lâchez la souris après avoir tourné, la vue s'allume un instant et ralentit doucement. C'est exprès, pas de bégaiement. Si vous êtes habitué à Tinkercad ou Fusion 360, désactivez {{ui:workspace.cameraInertia}} sous {{ui:workspace.controls}} et la vue s'arrête immédiatement.
- **Commutateurs simples :** Sans mode rapide, vous pouvez également désactiver uniquement {{ui:workspace.showShadows}} ou {{ui:workspace.edgeLines}}.
- **Utilisez la carte graphique :** Dans Chrome, ouvrez `chrome://gpu` (dans Edge `edge://gpu`). À côté de « WebGL », il devrait indiquer « Accélération matérielle ». S'il est indiqué « Logiciel uniquement », l'accélération matérielle est désactivée dans les paramètres du navigateur. Sous Windows, vous pouvez également choisir « Hautes performances » pour le navigateur sous Paramètres → Système → Affichage → Graphiques, afin qu'il utilise la vraie carte graphique et non la plus faible du processeur.
- **Simplifiez les grands maillages importés :** Un modèle de plusieurs centaines de milliers de triangles ralentit toute vue. Comment l'affiner se trouve dans le chapitre sur les fichiers, sous "Simplifier un maillage importé".
- **Fermez les autres onglets :** Chaque onglet layerling ouvert et toutes les autres pages 3D partagent la même carte graphique.
