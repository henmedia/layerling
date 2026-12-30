---
title: Esquisses : du contour au corps
summary: Dessinez un contour plat, arrondissez ou chanfreinez ses coins et tirez-le ou faites-le tourner pour former un corps.
---

Tout ne peut pas être assemblé à partir de formes de base. Pour les pièces avec un contour propre, comme un support, un profil de dent ou un vase, vous dessinez d'abord le **contour**, puis vous en faites un corps. C'est à cela que sert le mode esquisse.

## Démarrer une esquisse

En haut, passez de {{ui:editor.modeGeometry}} à {{ui:editor.modeSketch}}. Dans le groupe {{ui:sketch.group.create}} du ruban, trois boutons se tiennent côte à côte pour choisir ce que doit devenir le contour :

- **{{ui:sketch.extrude}} :** Le contour est tiré vers le haut, comme un emporte-pièce.
- **{{ui:sketch.revolve}} :** Le contour tourne autour d'un axe, comme sur un tour. Cela donne des vases, des coupes, des cônes et tout ce qui est rond.
- **{{ui:sketch.sweep}} :** Le contour est tiré le long d'un chemin : un chemin de câbles avec un coude, une conduite, un anneau autour d'une forme. Voir plus bas Balayer le long d'un chemin.

L'éditeur affiche alors une feuille avec une grille. C'est votre surface de dessin.

L'esquisse repose sur le plan de travail. Pour dessiner sur une face d'un corps, par exemple un contour qui doit commencer plus haut, posez d'abord le plan de travail sur cette face avec [[W]] (voir [Vue et plan de travail](chapter:view-and-workplane)), puis démarrez l'esquisse.

## Dessin

Le ruban en mode esquisse est divisé en zones. Ci-dessous, chaque outil dispose de sa propre carte : ce que vous faites, une étape par ligne, et après une flèche ce qui se passe ensuite. La touche à droite d'une carte choisit l'outil.

### Outils de dessin

::: icon=line {{ui:sketch.line}} | [[1]]
= Trace des lignes droites d'un point à l'autre.
Cliquez des points l'un après l'autre.
Maintenez [[Maj]] pour accrocher la nouvelle ligne par pas de 15°, horizontale et verticale comprises.
Un appui sur [[X]] ou [[Y]] garde plutôt la ligne exactement horizontale ou verticale jusqu’au clic ; une ligne pointillée et un message en haut le signalent, et la même touche à nouveau la libère.
La molette zoome pendant que vous dessinez. Maintenez [[Z]] en la tournant pour allonger ou raccourcir un peu la ligne à la place : 0,01 mm par cran, 0,1 mm avec [[Maj]] en plus.
=> La longueur et l'angle de la nouvelle ligne s'affichent au pointeur.
Pour taper sa longueur, voir [Lignes par numéros](#lignes-par-numeros).
> Un point que vous cliquez tombe sur la grille réglée sous {{ui:inspector.snapGrid}}, sauf s'il s'accroche à un coin ou à un milieu tout proche. Avec [[Maj]] maintenue, le pas de 15° passe en premier : la longueur avance toujours par pas de grille, mais l'extrémité peut tomber entre les lignes de la grille.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Trace un arc de cercle passant par trois points.
Cliquez les deux extrémités de l'arc.
Cliquez un troisième point par lequel passe l'arc.
=> Jusqu'à ce troisième clic, un aperçu suit le pointeur ; ensuite, le message indique le rayon.
=> Une extrémité cliquée sur un point existant s'y joint, si bien qu'un arc peut fermer un contour.
[[Esc]] abandonne les points cliqués jusque-là ; un deuxième [[Esc]] revient à {{ui:sketch.select}}.
> Une fois tracé, l'arc est une géométrie ordinaire faite de points et de courbes : déplacez-le, coupez-le ou effacez-le comme toute autre ligne.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Trace des courbes de Bézier avec des poignées que l'on étire à chaque point.
Cliquez un point et faites glisser dans la direction où la ligne doit continuer, comme avec l'outil plume d'Illustrator ou d'Inkscape.
=> Plus vous tirez loin, plus elle se courbe.
=> Le tronçon vers le nouveau point se courbe pendant que vous tirez, vous voyez donc ce que vous obtenez.
=> Une fois le bouton relâché, la ligne en pointillés vers le pointeur se courbe aussi : elle montre le tronçon suivant tel qu'un clic le tracerait.
> Vous venez de Tinkercad et souhaitez simplement cliquer des points ? Prenez le {{ui:sketch.smooth}}.
> Le premier tronçon ne se courbe à son départ que si vous tirez aussi au premier point. Simplement cliquée, la ligne en part droite ; pour la courber plus tard, sélectionnez le point avec {{ui:sketch.select}} et tirez sur sa poignée.
> Un point que vous cliquez seulement ne tire rien : entre deux points cliqués, la ligne reste droite, comme dans Tinkercad. Ses poignées restent affichées, vous pouvez donc la courber plus tard.
> Avec {{ui:sketch.bezierSplit}} ([[8]]) activé dans le groupe de dessin, les nouveaux points Bézier tirés reçoivent d'emblée des poignées séparées : pendant le glisser, les deux poignées sortent encore symétriquement, puis chaque côté se règle indépendamment, et layerling retient le commutateur.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Trace une courbe fluide passant par les points cliqués.
Cliquez des points l'un après l'autre.
=> Il trace un chemin fluide à travers les points sur lesquels vous cliquez.
> Aux deux extrémités d'une ligne ouverte, la courbe file droit vers le point suivant, si bien que le premier et le dernier tronçon se courbent moins que les autres. Pour en courber un davantage, sélectionnez son point d'extrémité avec {{ui:sketch.select}} et tirez sur sa poignée. Dans un contour fermé, tous les points se courbent de la même façon.
:::

::: Fermer ou terminer une ligne
Pour fermer le contour, cliquez à nouveau sur le premier point à la fin.
Pour terminer la suite de lignes sans fermer le contour, faites un clic droit sans bouger le pointeur, ou double-cliquez sur le dernier point.
[[Esc]] termine aussi la suite, et l'outil reste actif pour la ligne suivante ; un deuxième [[Esc]] revient à {{ui:sketch.select}}.
Si vous passez à {{ui:sketch.line}}, {{ui:sketch.bezier}} ou {{ui:sketch.smooth}} au milieu d'une suite, la ligne continue depuis son dernier point.
=> Un corps vient uniquement d'un contour **fermé**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Dessine à main levée des traits convertis en points et courbes modifiables.
Dessinez au stylet, au doigt ou à la souris, comme sur du papier.
=> Quand vous le levez, la ligne devient des points ordinaires : un coin là où elle a tourné net, des points lisses entre les deux, juste autant que la forme en demande, si bien que chacun se déplace ensuite.
Zoomez pour les détails fins : plus vous regardez de près, plus la ligne suit fidèlement votre main.
=> Une ligne qui finit là où elle a commencé se ferme en un contour qui peut devenir un corps ; une ligne ouverte reste une ligne, pour {{ui:sketch.stroke}} ou comme chemin à balayer.
Commencez sur des lignes ou sur une image modèle pour décalquer une image à la main.
Commencez ou finissez un trait sur une extrémité ouverte pour prolonger cette ligne, si bien qu'une forme se dessine en plusieurs traits.
> Le trait ne suit pas la grille, afin de suivre votre main. Un point que vous faites glisser ensuite s'y accroche en revanche, sauf si {{ui:inspector.snapGrid}} est désactivé.
:::

> Tant qu'aucune ligne n'est en cours, [[1]] à [[5]] choisissent un outil de dessin et [[6]] à [[8]] activent ou désactivent {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} et {{ui:sketch.bezierSplit}} ; pendant qu'une ligne est en cours, les chiffres saisissent sa longueur (voir ci-dessous). Avec {{ui:sketch.select}} et des lignes ou des points sélectionnés, [[1]] à [[3]] les modifient à la place : [[1]] rend les lignes droites et les points anguleux, [[2]] transforme les lignes en courbes et [[3]] rend les points lisses. [[8]] sépare les poignées des points lisses sélectionnés. Sans sélection, elles choisissent l'outil comme avant.

> Pendant qu'une ligne, une courbe ou un arc est en cours, les touches fléchées déplacent le point suivant d'un pas de grille ([[Maj]] pour un pas plus grand, [[Alt]] pour un pas fin), en affichant la ligne d'aperçu avec sa longueur et son angle habituels ; [[Enter]] place le point à cet endroit, et bouger de nouveau la souris redonne la main au pointeur.

### Formes

::: {{ui:sketch.addShape}}
= Place un contour prêt à l'emploi : rectangle, cercle, polygone ou étoile.
Choisissez un contour prêt à l'emploi : {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (un disque avec des trous), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, un {{ui:sketch.polygon}} ou une {{ui:sketch.star}}.
Cliquez dessus pour la porter avec le pointeur puis cliquez où la poser (si {{ui:workspace.cruise}} est désactivé, elle se place à l'origine de l'esquisse ; [[Esc]] annule), ou faites-la glisser du menu jusqu'à l'endroit souhaité. La nouvelle forme reste aussitôt sélectionnée.
Au bas du menu, {{ui:sketch.polygonSides}} définit le nombre de côtés du polygone et de pointes de l'étoile, et {{ui:sketch.starInner}} la profondeur des vallées de l'étoile vers le milieu (10 à 90 pour cent du rayon extérieur).
=> Les deux s'appliquent à la forme suivante que vous ajoutez.
=> Comme toute forme d'esquisse, ce sont ensuite des points d'angle ordinaires, vous pouvez donc les déplacer, les arrondir ou les chanfreiner un par un.
> Le rectangle commence avec la largeur et la profondeur définies pour la boîte sous {{ui:workspace.shapeDefaults}} dans les paramètres, le cercle et l'ellipse avec la largeur du cylindre ; sans valeur personnelle, et pour les autres formes, elles mesurent 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Importe un fichier SVG en lignes et courbes d'esquisse à sa taille réelle.
Importez un fichier SVG directement dans l'esquisse sous forme de lignes et de courbes de Bézier depuis le groupe {{ui:sketch.group.draw}} — les contours fermés comme les tracés ouverts fonctionnent, à la taille indiquée dans le fichier. Si le fichier indique la taille de sa page en millimètres, centimètres, pouces ou points (`width="14.9906mm"`), comme le font les exports de CorelDRAW, Illustrator ou Inkscape, c'est cette taille que vous obtenez, quelle que soit la finesse de la grille de coordonnées du fichier ; un fichier sans une telle taille est lu avec une unité pour un millimètre.
Choisissez {{ui:sketch.importSvgConstruction}} pour importer toutes les lignes en lignes de construction en une seule étape, prêtes à servir de chemin de balayage.
=> Les lignes importées restent sélectionnées afin que vous puissiez les déplacer, les redimensionner ou les placer aussitôt, et [[Ctrl]]+[[Z]] annule toute l'importation en une étape.
:::

::: Contours qui se chevauchent
Poussez deux contours fermés l'un sur l'autre.
=> Ils restent deux corps, qui fusionnent dans l'éditeur 3D ; le chevauchement n'est pas un trou.
=> Le déplacement ne relie pas les lignes là où elles se croisent, vous pouvez donc séparer de nouveau les formes.
Tracez plutôt une ligne en travers d'autres, et layerling place un point à chaque croisement.
> Un trou ne vient que d'un contour entièrement situé dans un autre.
:::

### Sélectionner et modifier

::: icon=select {{ui:sketch.select}}
= Sélectionne, déplace, redimensionne et fait pivoter points, lignes et contours.
Cliquez sur un point ou une ligne et faites glisser pour le déplacer.
Cliquez à l'intérieur d'un contour fermé pour sélectionner tout le contour ; à l'intérieur d'un trou, il choisit le trou.
=> Vous pouvez le faire glisser ou le redimensionner immédiatement.
Maintenez [[Maj]] et cliquez pour ajouter un point, une ligne ou un contour fermé à la sélection ou l'en retirer, afin d'en déplacer plusieurs ensemble.
Tirez un cadre sur un espace vide pour sélectionner tout ce qu'il contient ; maintenez [[Maj]] pendant le glissement pour ajouter à la sélection.
Faites glisser une ligne pour la déplacer par ses deux extrémités, ou toute la sélection si elle en fait partie.
Les touches fléchées déplacent la sélection d'un pas de grille, [[Maj]] avec elles d'un pas plus grand.
Maintenez [[Maj]] pendant le glissement pour garder le déplacement sur un axe.
Appuyez sur [[X]] ou [[Y]] pendant le glissement pour garder le déplacement sur cet axe jusqu’à ce que vous relâchiez ; la même touche à nouveau le libère.
Tournez la molette pendant le glissement pour avancer d'un pas de plus dans le sens du glissement ; ce que la molette ajoute reste jusqu'à ce que vous relâchiez.
:::

::: Le cadre autour de la sélection
Tirez une poignée d'angle pour changer la largeur et la hauteur ensemble ; maintenez [[Maj]] pour garder les proportions, et [[Alt]] pour redimensionner autour du centre (combinable avec [[Maj]]).
Tirez une poignée latérale pour ne changer qu'une direction (avec [[Alt]], symétriquement autour du centre).
Cliquez sur la pilule de largeur ou de hauteur pour saisir une nouvelle taille, aussi sous forme de somme (« 60+12,5 ») ou en pourcentage (« 150% »).
Tirez les flèches courbes au-delà des coins pour faire pivoter toute la sélection autour de son milieu.
=> Le chiffre au-dessus du pointeur indique l'angle ; avec [[Maj]] maintenue, la rotation se fait par pas de 15°.
=> Pendant la rotation, un anneau apparaît : avec le pointeur à l'intérieur, la rotation s'accroche à 22,5° ; à l'extérieur, elle avance par degrés entiers, quelle que soit la grille.
[[R]] fait pivoter un contour fermé entier de 45° à chaque pression.
Tournez la molette en tenant une poignée pour agrandir ou réduire la sélection d'un pas, ou la faire tourner d'un pas de plus. En rotation, un cran vaut 0,1°, ou 0,01° avec [[Ctrl]] : les fractions de degré sont donc possibles aussi.
:::

::: La barre au-dessus de l'esquisse
{{ui:sketch.keepProportions}} garde les proportions sans [[Maj]] : les coins et les côtés étirent alors dans les deux sens pareil, et une largeur ou une hauteur tapée change l'autre aussi.
=> layerling retient le commutateur.
Les champs X et Y montrent où se trouve le milieu de la sélection, dans l'unité de l'espace de travail, depuis l'origine de l'esquisse. Tapez une valeur pour l'y déplacer, par exemple pour un trou exactement à 12 mm du milieu. Y compte vers le haut, comme dans l'éditeur 3D.
Avec deux contours ou plus sélectionnés, la barre les aligne : à gauche, au centre ou à droite, et en haut, au centre ou en bas, sur le cadre qui les entoure tous.
=> Chaque contour se déplace en entier et garde sa forme ; centrés dans les deux sens, deux cercles deviennent un anneau.
:::

::: Verrouiller un contour | [[Ctrl]]+[[L]]
Cliquez sur {{ui:sketch.lockOutline}} dans la barre pour verrouiller le contour sélectionné, comme un corps verrouillé dans l'éditeur 3D.
=> Il ne peut plus être déplacé, redimensionné, tourné ni modifié. Ses lignes pâlissent, ses points deviennent gris, et les poignées du cadre deviennent grises et ne réagissent plus.
=> Des lignes peuvent encore partir de ses coins.
=> Lorsque des contours sont alignés, un contour verrouillé reste où il est et les autres s'alignent sur lui.
Pour le libérer, cliquez sur le cadenas dans son coin tant qu'il est sélectionné, ou cliquez sur {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Ajoute des points sur une ligne ou en retire tout en gardant le contour fermé.
Cliquez sur une section pour ajouter un point.
=> L’outil reste sélectionné, vous pouvez donc ajouter plusieurs points à la suite.
Avec {{ui:sketch.select}}, un double-clic sur une ligne y ajoute aussi un point.
Cliquez sur un point pour le supprimer.
=> layerling relie ses deux voisins pour que le contour reste fermé.
=> À un croisement, comme là où une ligne coupe un cercle, les côtés qui continuent tout droit sont reliés : arc avec arc, ligne avec ligne, et le cercle reste rond.
:::

::: icon=erase {{ui:sketch.erase}}
= Supprime les points, lignes ou portions d'arc cliqués ou balayés.
Cliquez sur un point ou une ligne pour l'enlever.
Tirez une fenêtre sur plusieurs pour enlever tout ce qu'elle contient.
Avec une sélection, le bouton efface la sélection.
Pour enlever seulement un morceau de cercle, pour un coin arrondi par exemple, cliquez exactement sur ce morceau d'arc entre deux points.
=> Le reste demeure.
:::

::: Fermer un écart
Tirez une extrémité ouverte sur l'autre, par exemple après avoir effacé un côté d'un hexagone.
=> Elle s'y accroche et les deux deviennent un seul point, le contour est donc de nouveau fermé.
:::

::: icon=image {{ui:sketch.addImage}}
= Place une image modèle sous l'esquisse pour la décalquer.
Placez une image modèle sous l'esquisse pour la décalquer, voir [Une image comme modèle](#une-image-comme-modele).
:::

### Presse-papiers et historique

::: Copier, coller, dupliquer, supprimer
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} et {{ui:editor.tool.delete}} travaillent sur les points, lignes et images sélectionnés, comme dans l'éditeur 3D ; [[Ctrl]]+[[X]] coupe.
=> La géométrie collée et dupliquée se pose à côté de l'original avec un espace d'au moins 10 mm, par pas entiers de la grille d'accrochage, sur un endroit libre où elle ne touche aucune ligne existante, de sorte qu'elle ne soit jamais jointe à ce qui est déjà là.
=> Elle reste sélectionnée, vous pouvez donc la faire glisser directement en place.
=> Pour placer une copie où vous voulez, sélectionnez plusieurs éléments (ou une image modèle), maintenez [[Alt]] ([[Option]] sur Mac) et faites glisser l’une de leurs lignes, l’intérieur de leur cadre ou l’image. Une ligne sélectionnée seule est au contraire courbée par ce glissement.
=> Si vous appuyez ensuite sur [[Ctrl]]+[[D]], la copie suivante continue du même déplacement, comme dans l’éditeur 3D : un glissement et quelques appuis donnent toute une rangée. Il en va de même pour une copie que vous avez déplacée après l’avoir dupliquée. Ces copies peuvent aussi toucher ou croiser d’autres lignes. Dès que vous sélectionnez autre chose, ou que vous tournez ou redimensionnez la copie, la suivante se pose de nouveau sur un endroit libre.
{{ui:sketch.undo}} et {{ui:sketch.redo}} reviennent d'une étape en arrière et avancent de nouveau.
:::

### Notes

::: {{ui:editor.tool.note}} | [[N]]
Cliquez sur {{ui:editor.tool.note}} sous {{ui:sketch.viewControls}}, puis cliquez là où la note doit aller : n'importe où, même sur une ligne.
Faites glisser l'épingle pour la déplacer ; un clic sur l'épingle replie la carte.
=> Les notes d'une esquisse appartiennent à son corps : dans la vue 3D, elles se posent sur le dessus d'un corps créé avec {{ui:sketch.extrude}} ou {{ui:sketch.sweep}} et sur le profil dessiné d'un corps créé avec {{ui:sketch.revolve}}, et elles se déplacent avec lui.
=> Rouvrir l'esquisse affiche toutes les notes du corps, y compris celles placées en 3D.
{{ui:sketch.undo}} annule une note comme une ligne, et {{ui:sketch.cancel}} abandonne ce qui a changé dans les notes.
> Plus de détails dans le chapitre [Mesures et notes](chapter:measuring-and-notes).
:::

### Affichage et dimensions

::: Déplacer la vue
Effectuez un panoramique avec le bouton central de la souris, ou avec [[Maj]] ou [[Ctrl]] plus le bouton droit de la souris, comme dans l'éditeur 3D. Faire glisser avec le bouton gauche en maintenant [[Ctrl]] enfoncée déplace aussi la vue.
Sans bouton central, sur le pavé tactile d'un portable par exemple, {{ui:camera.showScrollbars}} dans {{ui:camera.controls}} donne à l'esquisse les deux mêmes barres de défilement que dans l'éditeur 3D : une en bas, une le long du bord droit.
Quand rien n'est sélectionné, [[Ctrl]] et les flèches la font aussi glisser : un dixième de la vue par appui, la moitié avec [[Maj]] en plus ; l'esquisse se déplace dans la direction où elles pointent.
[[Début]] affiche de nouveau tout le plan de travail, [[F]] effectue un zoom sur la sélection (sans sélection, même effet que [[Début]]), et [[+]] et [[−]] effectuent un zoom avant et arrière, comme dans l'éditeur 3D.
Sans sélection, double-cliquez sur un endroit vide pour le faire glisser au milieu de la vue.
> {{ui:workspace.doubleClickCentersView}} dans les réglages désactive le double-clic.
:::

= {{ui:sketch.showMeasurements}} masque et affiche les longueurs de lignes, les angles et les coordonnées des points dans l'esquisse.

::: Dimensions
Cliquez sur une ligne ou un point.
=> L'esquisse affiche la longueur de la ligne, ou pour un point, les longueurs des lignes qui s'y rejoignent.
{{ui:sketch.showMeasurements}} dans la barre de vue à gauche masque et affiche ces dimensions lorsqu'elles gênent, par exemple lors du façonnage de courbes. Lorsque le pointeur est posé sur un point, une petite étiquette à côté indique le X et le Y du point, dans l'unité de l'espace de travail, depuis l'origine de l'esquisse, et le suit pendant que vous le faites glisser ; le bouton masque aussi cette étiquette.
Le {{ui:camera.tapeTools}} dans la barre de vue à gauche mesure la distance entre deux points ; il continue de fonctionner avec les dimensions masquées.
:::

![Un contour en forme de L. Au point d'angle sélectionné, en haut à gauche, les longueurs des deux lignes sont affichées en millimètres et l'angle entre elles en degrés.](shot:sketch-outline)

::: Saisir une longueur
Cliquez sur la pilule de dimension d'une ligne droite et saisissez la longueur.
[[Enter]] l'applique, [[Esc]] l'annule.
=> La ligne garde sa direction, son point de départ reste là où il se trouve et les lignes à l'autre extrémité suivent. Avec un point final sélectionné, celui-là se déplace.
[[Alt]]+[[Enter]] agrandit plutôt la ligne des deux côtés autour de son milieu.
=> Sur les courbes, la pilule n'affiche que la longueur.
:::

## Lignes par numéros

Une fois que vous avez défini le premier point avec {{ui:sketch.line}} ou {{ui:sketch.smooth}}, tapez simplement un nombre : deux champs s'ouvrent à côté de la ligne, {{ui:sketch.typedLength}} dans l'unité de l'espace de travail et {{ui:sketch.typedAngle}} en degrés. [[<]] ou [[Tab]] se déplace vers l'angle, donc "50<30" donne une ligne de 50 mm de long à 30°, comme dans AutoCAD. [[Enter]] définit le point et vous pouvez taper la ligne suivante immédiatement ; [[Esc]] ferme les champs sans terminer la chaîne de lignes.

L'angle compte dans le sens inverse des aiguilles d'une montre à partir de la droite : 0° vers la droite, 90° vers le haut, 180° vers la gauche, 270° vers le bas. Laissez-le vide et la ligne suit le pointeur, vous donnez donc uniquement la longueur et montrez la direction avec la souris. Des sommes comme « 40+12,5 » fonctionnent dans les deux champs. Si le point devait tomber trop loin de la plaque, le champ l'indique et attend une autre valeur.

## Courber un côté droit

Sélectionnez une ligne droite et cliquez sur {{ui:sketch.curveLine}} dans la barre qui apparaît : le côté s'incline en courbe, comme dans Tinkercad, et montre ses deux poignées. Faites-les glisser pour façonner la courbe ; plus une poignée est éloignée, plus la courbure est forte. Sous le pointeur, une poignée devient orange et attrape aussi un clic juste à côté, pour qu'une image modèle en dessous ne bouge pas par erreur. {{ui:sketch.straightenLine}} rend le côté droit. Un point que vous sélectionnez peut être arrondi avec {{ui:sketch.smooth}} : il obtient ses propres poignées et les lignes à côté deviennent des courbes. Avec trois points ou plus sélectionnés, {{ui:sketch.curveThroughPoints}} dans la barre trace une seule courbe douce du premier au dernier, en passant par chaque point entre eux, comme le fait l'outil {{ui:sketch.smooth}} ; les lignes au-delà des deux extrémités restent telles quelles. D'autres logiciels l'appellent « Fit curve » ou « Fit point spline ». La différence : {{ui:sketch.curveLine}} courbe chaque côté sélectionné séparément et garde les angles entre eux, pour un arc sur un côté ; {{ui:sketch.curveThroughPoints}} fait passer une seule courbe par les points sans laisser d'angles, pour lisser un bord dentelé décalqué. Cliquez sur une poignée et elle s'allume : les touches fléchées la déplacent alors d'un pas de grille, avec [[Maj]] d'un pas plus grand, pour régler une courbe avec précision. {{ui:sketch.flipCurve}} place le renflement d'un côté courbe de l'autre côté de la droite entre ses extrémités, quand il bombe du mauvais côté. {{ui:sketch.splitHandles}} dans la barre sépare les poignées d'un point courbe sélectionné ou de plusieurs points et lignes sélectionnés d'un coup en une seule étape d'annulation sans changer la forme ; les coins vifs sans poignées et les points verrouillés restent intacts.

Un point montre son type par sa forme : un **cercle** est un point lisse, un **carré** est un point dont les poignées bougent séparément (poignées scindées), un **losange** est un angle sans poignées.

Avec {{ui:sketch.select}}, [[Alt]] et un clic sur un point transforment un angle en point lisse, et un point lisse ou divisé de nouveau en angle. Maintenez [[Alt]] en saisissant une poignée : les deux poignées se séparent et seul ce côté bouge. [[8]] sépare les poignées des points lisses sélectionnés.

Avec {{ui:sketch.select}}, maintenez [[Alt]] et faites glisser n'importe où le long d'une ligne pour courber directement un côté droit ou remodeler une courbe avec aperçu en direct ; les extrémités ne bougent pas et les poignées s'ajustent automatiquement (les points lisses gardent leurs poignées opposées alignées). Relâcher enregistre une seule étape d'annulation, [[Esc]] annule et un glisser simple déplace toujours la ligne.

Les valeurs se tapent aussi. Un point sélectionné affiche {{ui:sketch.selectionX}} et {{ui:sketch.selectionY}} dans la barre : sa position, dans l'unité de l'espace de travail, depuis l'origine de l'esquisse, Y comptant vers le haut. Cliquez sur une poignée et la barre affiche à la place {{ui:sketch.handleX}} et {{ui:sketch.handleY}} : la position de la poignée depuis son propre point. Sur un point lisse, la poignée opposée tourne avec elle. Donnez à la poignée correspondante de l'autre côté le même Y et le X de signe opposé, et la courbe sort exactement symétrique ; {{ui:sketch.mirror}} reproduit toute une moitié d'un coup.

Pour aligner deux lignes droites, sélectionnez celle qui doit tourner, cliquez sur {{ui:sketch.makeParallel}} ou {{ui:sketch.makePerpendicular}} dans la barre, puis sur l'autre ligne. La ligne sélectionnée tourne autour de l'une de ses extrémités jusqu'à être parallèle ou perpendiculaire à l'autre, quel que soit l'angle, et garde sa longueur ; l'autre ligne reste en place. Sur un côté droit d'un contour fermé, toute la forme tourne autour de cette extrémité pour garder son profil intact, sauf si l'autre ligne est un côté de la même forme : alors, seul le côté sélectionné tourne. Si les deux lignes se rejoignent en un coin, elle tourne autour de ce coin. C'est une opération unique : rien ne reste lié, chacune des lignes peut ensuite être déplacée.

![Le côté inférieur du contour en forme de L est plié en courbe, avec ses deux poignées aux extrémités.](shot:sketch-curve)

## Angles de lecture et de frappe

Cliquez sur un coin où **deux lignes droites** se rencontrent : à côté des longueurs, layerling affiche l'**angle** entre elles en degrés, avec un petit arc. Sur un contour fermé, c'est l'angle à l'intérieur de la forme, donc une bosse se lit au-dessus de 180°. Cliquez sur la valeur et saisissez un nouvel angle. L'une des deux lignes tourne alors autour du coin et garde sa longueur, et l'autre reste là où elle est. La ligne qui tourne est tracée en pointillés ; [[Tab]] passe à l'autre, [[Enter]] s'applique et [[Esc]] s'annule. Ce qui pend à l’extrémité de la ligne tournée va avec.

Un point verrouillé reste où il est, et une valeur saisie en tient compte : une longueur déplace l'extrémité libre de la ligne, un angle fait tourner la ligne dont l'autre extrémité est libre. Un point seul peut aussi être verrouillé : sélectionnez-le et appuyez sur [[Ctrl]]+[[L]]. Vous pouvez ainsi rendre un contour exact coin après coin : verrouillez un coin, saisissez la longueur et l'angle de la ligne suivante, verrouillez son extrémité, et ainsi de suite.

Déplacer un point change trois angles : au point lui-même et aux deux coins voisins aux extrémités de ses lignes. Ainsi, layerling montre également ces deux éléments, et chacun peut être cliqué et saisi. De cette façon, vous réglez, par exemple, le coin inférieur gauche à 75,5° tandis que le point supérieur gauche, qui se déplace pour lui, est sélectionné. Ici aussi, vous pouvez calculer, par ex. "90-14,5".

Un coin ne montre aucun angle à l'endroit où une courbe le rencontre, ni à l'endroit où plus de deux lignes se rencontrent. Le bouton {{ui:sketch.showMeasurements}} dans la barre de vue à gauche masque l'angle ainsi que les longueurs.

## Arrondir ou chanfreiner les coins

= {{ui:sketch.chamferCorner}} : coupe en biseau un coin du contour.
= {{ui:sketch.filletCorner}} : arrondit un coin du contour selon le rayon choisi.

Cliquez sur un point d'angle et choisissez {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}}. Un petit champ apparaît pour le {{ui:sketch.filletRadius}} ou le {{ui:sketch.chamferDistance}}. Saisissez la taille et confirmez avec la coche. Cela fonctionne pour les coins entre deux lignes droites. Le champ reprend la dernière valeur utilisée, séparément pour l'arrondi et le chanfrein : le coin suivant reçoit la même chose d'un clic puis [[Enter]].

Plusieurs coins fonctionnent également : sélectionnez-les avec [[Maj]] et cliquez sur chacun, ou tracez un cadre autour d'eux et choisissez {{ui:sketch.filletCorner}} ou {{ui:sketch.chamferCorner}} dans la barre qui apparaît. Tous ont le même rayon ou distance. Lorsque deux coins sélectionnés partagent un côté, chacun en occupe au maximum 45 %, de sorte qu'un rectangle arrondi sur tout son pourtour ressort pareil à chaque coin. Les points qui ne constituent pas un coin entre deux lignes droites sont laissés de côté et le message indique leur nombre. Un cadre autour d'une forme entière, ou un clic à l'intérieur de celle-ci, sélectionne ses coins et ses lignes ensemble, et la barre propose alors {{ui:sketch.curveLine}} et {{ui:sketch.straightenLine}} pour toutes les lignes sélectionnées à côté des outils de coin.

![Le coin en haut à gauche est arrondi avec un rayon de 12 mm.](shot:sketch-fillet)

## Symétrie

= Crée une copie en miroir des points et lignes sélectionnés par rapport à un axe vertical ou horizontal, ou par rapport à une ligne droite.

Sélectionnez des points et des lignes (clic, [[Maj]] et clic, ou un cadre tiré autour) et cliquez sur {{ui:sketch.mirror}} dans la barre. Choisissez ensuite l'axe : {{ui:sketch.mirrorLeftRight}} fait la symétrie par rapport à l'axe vertical passant par le milieu de la plaque, {{ui:sketch.mirrorTopBottom}} par rapport à l'horizontal, et {{ui:sketch.mirrorAcrossLine}} par rapport à une ligne droite de l'esquisse sur laquelle vous cliquez ensuite. La copie se place de l'autre côté et l'original reste ; rien n'est lié, vous pouvez modifier chacun séparément. Les points sur l'axe sont partagés : un demi-contour dont les extrémités sont sur l'axe devient un contour fermé. Dessinez la moitié d'une équerre, sélectionnez-la, faites la symétrie et créez le corps. Une ligne de construction fait un bon axe. [[Échap]] annule.

## Lignes de construction

Une ligne de construction vous aide à placer des points sans faire partie du corps. Il est dessiné en pointillés et ne compte jamais comme contour : vous pouvez le tirer aussi loin que vous le souhaitez au-delà de la forme et le corps ne grandit pas.

- Allumez {{ui:sketch.construction}} ([[6]]) dans le groupe {{ui:sketch.group.draw}}. Les nouvelles lignes, celles tapées par mesure également, sont alors des lignes de construction. Le bouton revient aux lignes normales.
- Une ligne que vous avez tracée devient déjà une ligne de construction lorsque vous cliquez dessus et choisissez {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} en fait à nouveau une ligne normale. Cela fonctionne aussi pour plusieurs lignes sélectionnées ou toute une forme sélectionnée (tracez un cadre ou appuyez sur [[Ctrl]]+[[A]]) : un clic convertit toutes les lignes sélectionnées en une seule étape. Tracer une ligne normale d'une extrémité à l'autre d'une ligne de construction la remplace par une ligne normale.
- Les nouveaux points s'accrochent à l'endroit où une ligne de construction croise une autre ligne, un anneau bleu l'indique, ainsi qu'aux extrémités de la ligne de construction. C'est ainsi qu'on pose un coin sur un milieu, à distance fixe d'un bord ou sur un croisement, sans calculer.
- Les nouveaux points s'accrochent aussi au milieu de chaque ligne droite de l'esquisse, au centre de chaque cercle et coin arrondi, ainsi qu'aux milieux des côtés d'une boîte affichée en dessous. Un point en cours de déplacement ignore le milieu de ses propres lignes.
- Une sélection que vous faites glisser s'accroche par son milieu et par ses propres points : ils se posent sur les extrémités, coins et milieux des autres lignes, sur les centres de cercles et d'autres contours fermés, aux croisements de lignes de construction et sur les coins d'un corps en dessous ; un anneau bleu indique l'endroit. Une forme portée ou glissée depuis {{ui:sketch.addShape}} se pose aussi par son milieu sur ces points. Maintenez [[Alt]] pour vous en tenir uniquement à la grille.
- {{ui:sketch.fromMiddle}} ([[7]]) dans le groupe {{ui:sketch.group.draw}} trace une ligne depuis son milieu : cliquez d'abord le milieu, puis l'extrémité, et la ligne s'étend de la même longueur de l'autre côté. Le milieu devient un point à part. Cliquez de nouveau sur le bouton pour tracer des lignes normales.
- Une ligne de construction ne coupe pas le contour là où elle le traverse. Lorsqu'il tourne, il peut également se trouver à droite de l'axe.

## En faire un corps

Pour une extrusion, vous pouvez déjà régler {{ui:sketch.extrudeHeight}} dans la barre du haut (10 mm par défaut ; lors de la modification d'un corps existant, sa hauteur actuelle s'affiche). Cliquez sur {{ui:sketch.finishSketch}}. Le contour constitue un corps sur le plan de travail. Dans ses paramètres, vous modifiez la hauteur, la couleur et tout le reste comme pour toute autre forme. Lorsque vous le redimensionnez, layerling le reconstruit à partir de l'esquisse un instant plus tard, et l'esquisse grandit avec elle. Il reste donc un corps exact qui prend des chanfreins et des congés, et la prochaine fois que vous le modifierez, l'esquisse aura la taille du corps.
Une esquisse qui ne contient rien est simplement fermée par {{ui:sketch.finishSketch}}, comme par {{ui:sketch.cancel}}. Si vous avez ouvert l’esquisse d’un corps et tout supprimé, {{ui:sketch.finishSketch}} retire le corps ; Annuler le ramène. Si le contour n’est pas fermé, le message le dit et les extrémités ouvertes sont entourées en rouge jusqu’à ce que vous modifiiez l’esquisse.

Plusieurs contours dans une même esquisse forment un seul corps ; {{ui:editor.tool.ungroup}} ou {{ui:inspector.separateParts}} fait de chaque contour un corps à part. Faites-le de préférence avant d'arrondir les arêtes, afin que chaque pièce garde sa propre esquisse.

Chaque contour fermé doit être sans ambiguïté. Quand trois lignes ou plus se rejoignent de sorte que ce n'est pas clair, par exemple deux coins d'un rectangle reliés par un second chemin, {{ui:sketch.finishSketch}} ne construit rien : ces points sont entourés de rouge tant que vous n'y supprimez pas les lignes en trop. Deux contours qui ne partagent qu'un point ne posent pas de problème. Les lignes hors d'un contour fermé, comme un bout qui dépasse, ne font pas partie du corps, et le message dit combien il y en avait. Un côté sans longueur, laissé en tirant un point sur son voisin, est simplement supprimé.

= {{ui:sketch.showPartEdges}} bascule entre l'affichage de toutes les arêtes des autres corps sur le plan d'esquisse, des contours pâles uniquement ou leur masquage.

Si le plan de travail se trouve sur le côté d'un corps, vous dessinez la façon dont vous regardez ce côté : le haut dans l'esquisse se trouve également sur le corps fini. Le léger contour du corps dans la vue d’esquisse montre où il se trouve. Si le plan de travail traverse un corps, la vue d'esquisse affiche à la place le contour de cette coupe, de sorte qu'un corps creux apparaît comme un anneau et que vous pouvez aligner l'esquisse avec ses parois. Un point que vous définissez ou faites glisser près d'un coin de ces contours s'aligne exactement dessus ; un petit anneau bleu le montre. De cette façon, vous incorporez les bords d'autres corps dans l'esquisse, même lorsque le plan de travail ne repose pas exactement sur eux. Pour tracer autour d'un travail existant, activez {{ui:sketch.showPartEdges}} (le bouton des calques dans les boutons de vue à gauche) : toutes les arêtes des corps sont alors dessinées sur le plan de l'esquisse, fines et pâles, comme si vous regardiez à travers, à quelque hauteur qu'elles se trouvent. Un plan debout, posé sur une face avant par exemple, montre ainsi la vue de face. Le choix est gardé dans le navigateur.
Le bouton des calques dans la barre de vue a trois états : les pièces avec toutes leurs arêtes, seulement leurs contours pâles, ou masquées entièrement quand elles gênent ; rien ne s’accroche aux pièces masquées. Un point dessiné ou déplacé près de la hauteur ou du côté d’un autre point de l’esquisse s’aligne sur lui, et une ligne bleue en pointillés le montre ; [[Alt]] garde le point sur la grille seule. Un clic dans le cadre d’une sélection, sur aucune de ses lignes, lâche la sélection : inutile de dézoomer pour trouver un endroit vide.

![Le contour est devenu un corps. Le coin est arrondi.](shot:sketch-result)

Avec {{ui:inspector.editSketch}} vous pouvez revenir à l'esquisse à tout moment pour la modifier. Un double clic sur le corps fait la même chose, comme dans Tinkercad (un corps verrouillé reste fermé) ; {{ui:workspace.doubleClickOpensSketch}} dans les paramètres désactive cela. Si vous terminez l'esquisse sans rien changer, le corps reste tel quel. Sinon il est reconstruit, avec de nouveaux bords. Ses chanfreins et congés sont réappliqués sur les bords situés là où se trouvaient les leurs, tant que le nouveau corps a autant de bords que l'ancien : un point déplacé, un côté allongé. Avec un coin de plus ou de moins ils sont laissés de côté, et le message indique combien ; un évidement, un décalage ou des faces supprimées disparaissent toujours, et les congés et chanfreins d'un tel corps avec eux. Annuler ramène tout. Un corps que vous avez tourné ou déplacé dans l'éditeur 3D s'ouvre là où il se trouve sur le plateau, tourné comme vous le voyez et sur la grille du plateau ; seul un corps incliné ou mis en miroir s'ouvre dans son propre repère.

Une esquisse à plusieurs contours donne un seul corps, et les contours qui se chevauchent y fusionnent. Pour garder chaque contour à part, sélectionnez le corps et cliquez sur {{ui:inspector.separateParts}} : chaque contour extérieur devient un corps à lui, avec les trous qui s'y trouvent, et garde la hauteur, la couleur et la place du corps. Chaque partie a sa propre esquisse à modifier, avec les lignes de construction, de sorte que vous pouvez monter ou descendre les parties une à une, puis les unir ou les soustraire. Les traitements d'arêtes l'empêchent : le corps est alors séparé comme un maillage.

**Un autre type de corps à partir de la même esquisse :** le badge en haut de l'esquisse indique ce qu'elle devient : {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} ou {{ui:sketch.modeBadgeSweep}}. Cliquez dessus et choisissez-en un autre, aussi pendant que vous modifiez un corps existant : un SVG importé, qui arrive extrudé, devient un vase ou un bouton quand vous le passez en {{ui:sketch.modeBadgeRevolve}}. Un contour qui dépasse l'axe glisse vers la gauche jusqu'à ce que son bord droit soit sur l'axe ; [[Ctrl]]+[[Z]] annule ce déplacement. À la fin, le nouveau corps prend la place de l'ancien, avec son nom et sa couleur, le pied à la même hauteur. Les traitements d'arêtes sont perdus.

### Tournant

Lors d'une révolution, vous dessinez la moitié de la section **à gauche de l'axe** indiqué dans l'esquisse. À côté, vous voyez un aperçu 3D de la révolution. Cela montre immédiatement à quoi ressemblera le corps. Vous pouvez le tourner, le déplacer et le zoomer à la souris ; le petit bouton dans son coin supérieur droit, ou un double-clic dessus, ramène la vue initiale. Le contour doit être fermé, ou vous construisez une ligne ouverte comme trait, voir ci-dessous. À la fin, cliquez sur {{ui:sketch.finishRevolve}}. Les autres corps du design sont montrés de face, dans la même vue que le profil, avec l'axe au milieu : dessinez le profil à côté ou au-dessus d'eux. Le corps se tient là où vous l'avez dessiné, et la ligne horizontale au milieu de l'esquisse est le sol : un profil au-dessus donne un corps plus haut, et son point le plus bas est le pied du corps. Pour un plus grand rayon, éloignez le profil de l'axe, au-delà du bord de la plaque si besoin : la plaque s'agrandit avec l'esquisse, sa grille suit quand vous relâchez, et le bouton moins dézoome jusqu'à ce que tout tienne.

Un corps de révolution est un corps exact, comme un corps extrudé : il prend des chanfreins et des congés, et on peut le creuser, pour une tasse ou un vase. Un corps tourné avec une version plus ancienne de layerling est un maillage ; ouvrez {{ui:inspector.editSketch}} et terminez-le à nouveau pour le rendre exact. Un profil qui traverse l'axe ne peut pas être construit exactement et devient un maillage, comme auparavant. Si vous mettez à l'échelle un corps de révolution dans l'éditeur 3D, tout autour ou en hauteur, son esquisse prend la nouvelle taille : le profil est mis à l'échelle en travers de l'axe et en hauteur depuis son pied, de sorte que le corps garde la taille que vous lui avez donnée quand vous modifiez de nouveau l'esquisse. Une mise à l'échelle que le profil ne peut pas suivre, ovale par exemple, est perdue quand vous modifiez l'esquisse et la terminez ; un message le signale quand vous l'ouvrez.

**Faces rondes plus lisses : {{ui:prop.revolveSmoothness}}.** Un corps de révolution exact est découpé en petites facettes planes pour la vue, l'export et l'impression, et sur un grand pot elles peuvent se voir à l'impression. Sélectionnez le corps et réglez {{ui:prop.revolveSmoothness}} dans le panneau des propriétés sur {{ui:prop.revolveSmoothnessFine}} ou {{ui:prop.revolveSmoothnessExtraFine}} : les faces rondes sont découpées plus finement, au prix de plus de triangles et d'un modèle plus lent. Une hélice ou une révolution en maillage a {{ui:prop.sides}} pour cela.

**Un seul brin continu : {{ui:prop.pitch}}.** Une révolution fait du contour des anneaux fermés. Sélectionnez le corps de révolution et donnez-lui dans le panneau des propriétés un {{ui:prop.pitch}} supérieur à 0, la hauteur dont il monte à chaque tour : le contour s'enroule alors en hélice, un seul brin continu comme le filament sur une bobine ou un ressort. {{ui:prop.sweep}} devient alors {{ui:prop.turns}}, jusqu'à 200 ; un nombre négatif enroule à gauche. Des tours plus rapprochés que la hauteur du contour fusionnent en un seul corps : un noyau plein avec un pas fin fonctionne aussi. Une hélice est construite en maillage : congé, chanfrein et creusage ne s'y appliquent pas ; gardez {{ui:prop.sides}} bas pour beaucoup de tours. Un pas de 0 refait des anneaux.

## Balayer le long d'un chemin

{{ui:sketch.sweep}} tire un contour le long d'un chemin : un chemin de câbles qui tourne à l'angle, une conduite, une protection autour d'une courroie, un anneau autour d'un hexagone. Le bouton se trouve à côté de {{ui:sketch.extrude}} et {{ui:sketch.revolve}} dans le groupe {{ui:sketch.group.create}}.

Vous dessinez deux choses sur la même feuille :

- **La section** comme contour fermé, comme d'habitude. Dessinez-la comme vous la verriez en regardant le long du chemin depuis son début : en travers du chemin, c'est la gauche et la droite de l'esquisse, le haut est le haut du corps fini. Une section creuse, une goulotte ou un tube, est un contour avec un autre à l'intérieur. Par défaut, la section est centrée sur le chemin. Le menu à côté de l'insigne du mode en haut permet de mettre plutôt son bord gauche ou droit sur le chemin ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, vus en regardant le long du chemin), si bien qu'un rail peut se tenir d'un côté de la ligne ou suivre le bord d'une pièce. Le corps repose sur le plan de l'esquisse par le point le plus bas de la section.

- **Le chemin** comme {{ui:sketch.construction}} : activez-la et dessinez des lignes ou des courbes, une seule chaîne, ouverte ou fermée (une chaîne fermée donne un anneau). Le chemin est à plat dans le plan de l'esquisse.

![L'esquisse d'un balayage : la section en contour fermé, le chemin en ligne de construction pointillée.](shot:sweep-sketch)

Dessinez la section près de l'extrémité du chemin où elle doit commencer ; le chemin commence par l'extrémité la plus proche. Cliquez ensuite sur {{ui:sketch.finishSweep}}. Un angle de segments droits devient une coupe d'onglet, une courbe reste lisse, et la section reste droite tout du long. Le corps est exact, comme un corps extrudé : congé, chanfrein et export STEP fonctionnent. S'il manque un contour fermé ou un chemin, ou s'il y a plusieurs chemins séparés, layerling le dit. Avec {{ui:inspector.editSketch}}, vous revenez à l'esquisse pour changer la section ou le chemin. Vous pouvez aussi importer directement le chemin depuis un SVG avec {{ui:sketch.importSvgConstruction}} (les lignes ouvertes sont acceptées) et la section avec {{ui:sketch.importSvg}}, chacun à la taille du fichier.

![Le corps terminé : le profil creux suit le chemin, avec un onglet à chaque angle.](shot:sweep-body)

**Une section qui change de taille : {{ui:sketch.sweepEndSize}}.** Le champ en haut, à côté du menu du bord placé sur le chemin, indique la taille de la section à la fin du chemin, en pourcentage de sa taille au début. Avec 30, elle s'affine vers le bout, pour une corne, un crochet ou une branche ; avec 150, elle s'élargit, pour un entonnoir ou une buse ; avec 100, elle garde sa taille. La section change régulièrement le long du chemin et autour de son milieu, si bien qu'un tube rond reste centré sur son chemin ; si son bord gauche ou droit est sur le chemin, ce bord y reste. La paroi d'une section creuse change dans la même proportion. Le chemin doit être ouvert et se compose soit uniquement de segments droits, dont les angles deviennent des coupes d'onglet, soit de segments et de courbes qui se raccordent sans angle vif. Le long d'un arc, la taille suit exactement la longueur ; le long de toute autre courbe, elle peut être en cours de route légèrement en avance ou en retard, et elle est de nouveau juste à la fin.

## Construire comme un trait

Normalement, la zone située à l’intérieur d’un contour fermé devient le corps. Avec {{ui:sketch.stroke}} dans la section {{ui:sketch.group.finish}}, vous construisez la ligne elle-même, avec une largeur que vous définissez. Cochez {{ui:sketch.strokeOn}} dans la fenêtre du trait ; l'esquisse montre d'emblée ce qui en ressort.
Le bouton active le trait en ouvrant la fenêtre, la case est donc déjà cochée ; décochez-la pour construire de nouveau la surface.

- Un **contour fermé** devient un cadre. {{ui:sketch.strokeAlign}} indique où se trouve le mur : {{ui:sketch.strokeAlign.center}} sur la ligne tracée, {{ui:sketch.strokeAlign.inside}} à l'intérieur ou {{ui:sketch.strokeAlign.outside}} à l'extérieur. L'extérieur est pratique pour une tolérance : dessinez le contour d'un trou, une queue d'aronde par exemple, et donnez-lui un trait de 0,2 mm à l'extérieur pour obtenir l'espace dont l'impression a besoin.
- Une **ligne ouverte** devient une bande, {{ui:sketch.strokeAlign.center}} sur la ligne ou entièrement d'un côté ({{ui:sketch.strokeSide.left}} ou {{ui:sketch.strokeSide.right}}, vu dans le sens du tracé de la ligne, de sorte que la ligne tracée forme un bord du volume). {{ui:sketch.strokeCap}} définit l'apparence de ses extrémités : {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (plus longue de la moitié de la largeur) ou {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} s'applique aux deux : {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} ou {{ui:sketch.strokeJoin.bevel}}.

L'esquisse conserve la ligne tracée. Ouvrez-la à nouveau et vous continuez à changer la ligne et le trait ; décochez la case et la zone est à nouveau construite. Sur un contour fermé, les courbes restent normalement de vraies courbes ; sur une ligne ouverte, avec des coins biseautés ou en révolution, elles sont divisées en petits morceaux droits.

Dans une révolution, le trait est une paroi mince : dessinez la paroi d'un vase ou d'une tasse comme **une seule ligne ouverte** à gauche de l'axe, cochez {{ui:sketch.stroke}} et réglez la largeur, et la révolution fait tourner cette bande. Ce qui dépasse l'axe est coupé à cet endroit.

## Remplissage et silhouette

Vous pouvez également définir le trait sans ouvrir l'esquisse : dans les propriétés d'un corps d'esquisse, choisissez {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} ou {{ui:prop.sketchFill.center}} sous {{ui:prop.sketchFill}}, avec {{ui:prop.sketchLineWidth}} et {{ui:sketch.strokeJoin}}. Le corps est immédiatement reconstruit, là où il se trouve. Ceux-ci correspondent aux modes de remplissage de l'importation SVG de Tinkercad : par défaut, ligne extérieure et ligne intérieure. {{ui:prop.sketchFill.grow}} maintient la zone remplie et l'agrandit de la largeur du trait tout autour, avec des coins pointus, ronds ou biseautés : une couche de base sous un logo pour une impression multicolore, que le trait extérieur seul ne donnerait que comme un anneau. {{ui:prop.sketchFill.shrink}} fait l'inverse : la zone reste remplie et son bord rentre de la largeur du trait tout autour, trous compris (ils grandissent). Utilisez les deux sur des copies d'une même esquisse pour un ajustement : le trou à sa taille dessinée, la pièce qui le traverse {{ui:prop.sketchFill.shrink}} de 0,5 mm, ou une paroi à l'intérieur d'une forme découpée du même contour. Une largeur plus grande que ce que permet le contour ne laisse rien. Dans la fenêtre du trait de l'esquisse, les deux mêmes choix se trouvent sous {{ui:sketch.strokeAlign}}. Avec une ligne extérieure, intérieure ou centrée, {{ui:prop.sketchCuttingEdge}} rend la paroi tranchante en haut : son sommet se rétrécit à cette largeur avec un chanfrein de 45° des deux côtés, comme sur un emporte-pièce. 0 laisse le dessus plat ; le tranchant reste quand vous changez la largeur du trait.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} laisse de côté tous les contours qui se trouvent à l'intérieur d'un autre : les trous et tout ce qui s'y trouve. Seul le contour extérieur reste. Avec {{ui:prop.sketchFill.outside}}, cela crée un emporte-pièce : importez un SVG deux fois, une fois avec la silhouette comme zone pour la base et une fois avec la silhouette et 1 à 2 mm de trait à l'extérieur comme mur. Le commutateur se trouve également dans la fenêtre {{ui:sketch.stroke}} en mode esquisse.

Les congés et les chanfreins sur les arêtes disparaissent lorsque le corps est reconstruit. {{ui:inspector.taper}} et {{ui:inspector.twist}} restent ; un galbage grandit ou diminue avec le contour.

## Murs inclinés, pour les tampons

Une esquisse extrudée comporte des parois verticales. Un tampon, une matrice de gaufrage ou un poinçon doivent être inclinés, à l'extérieur comme à l'intérieur, avec la même épaisseur de paroi sur toute la longueur. layerling n'a pas d'angle de dépouille pour une extrusion, mais pour des contours simples, {{ui:inspector.taper}} vous y amène. Une méthode qui fonctionne :

1. Dessinez le contour avec le trou dont il a besoin et faites-en un corps. Dupliquez le corps ([[Ctrl]]+[[D]]).
2. Sur le premier corps, activez {{ui:prop.sketchSilhouette}} pour que le trou soit rempli et donnez-lui un fond plus large que le haut avec {{ui:inspector.taper}}.
3. Sur la copie, ouvrez à nouveau son esquisse et supprimez le contour extérieur, de sorte qu'il ne reste que le contour du trou. Terminez l'esquisse, changez le corps en {{ui:inspector.hole}} et donnez-lui un bas plus étroit que le haut avec {{ui:inspector.taper}}.
4. Déplacez le trou dans le premier corps, là où se trouvait le trou, et regroupez les deux.

Les murs sont désormais inclinés vers l'extérieur et l'intérieur. Taper met à l'échelle tout le contour, ce qui est donc exact pour les formes simples, où vous pouvez choisir les tailles pour que les murs soient parallèles, et seulement une approximation pour les détails fins tels que le lettrage.

## Une image comme modèle

Avec {{ui:sketch.addImage}} vous mettez une photo ou un dessin sous l'esquisse et vous le tracez. Vous pouvez définir sa taille, son opacité et sa position. Une fois l'image bien placée, verrouillez-la avec [[Ctrl]]+[[L]] afin de ne pas la déplacer accidentellement pendant le dessin. Une image verrouillée n'est pas gênante : les clics la traversent, vous pouvez donc sélectionner des lignes et des points dessus et faire glisser un cadre dessus. Un clic sur le cadenas dans son coin le déverrouille ; [[Alt]]+clic le sélectionne sans le déverrouiller. Si ses paramètres sur le bord droit couvrent l'image, faites-les glisser par leur barre de titre ; un double-clic dessus les ancre à nouveau. Une image déverrouillée sélectionnée avec des lignes ou des points se déplace avec eux (au glisser, aux flèches ou par position saisie), et [[Alt]] en glissant en tire une copie.

{{ui:sketch.imageBrightness}} et {{ui:sketch.imageContrast}} facilitent le tracé à la main sur une photo délavée ou sombre. Ils ne changent que l'affichage, ni l'image elle-même ni ce que lit la vectorisation automatique.

Sous {{ui:sketch.imageAlign}} vous alignez une photo qui n'a pas été prise directement :

- **{{ui:sketch.imageRotation}} :** Tournez l'image autour de son centre, avec les flèches courbes à ses coins ou sous forme de nombre en degrés. Avec [[Maj]], les flèches s'enclenchent par pas de 15°. Dans l'anneau qui apparaît pendant la rotation, elles s'enclenchent par pas de 22,5°, à l'extérieur par degrés entiers.
- **{{ui:sketch.centreImageX}}** et **{{ui:sketch.centreImageY}} :** placent le centre de l'image sur X = 0 ou Y = 0. Pour une révolution, X = 0 est l'axe, donc l'image est alors symétrique par rapport à lui.
- **{{ui:sketch.calibrateImage}} :** Son bouton se trouve en haut, juste sous l'aperçu. Cliquez sur deux points de l'image dont vous connaissez la distance, les extrémités d'une règle ou un diamètre connu, et saisissez la distance réelle. L'image est mise à l'échelle uniformément afin que la distance soit correcte ; le premier point reste là où il était.
- **{{ui:sketch.cropImage}} :** Les poignées du cadre recadrent désormais l'image au lieu de la redimensionner ; ce qui est coupé reste stocké et revient avec {{ui:sketch.uncropImage}} ou lorsqu'une poignée est à nouveau retirée.

Tous les quatre touchent uniquement à la référence, jamais à l'esquisse.

**{{ui:sketch.traceImage}}**, dans les réglages de l'image, place les points pour vous : il suit le contour de la forme dans l'image – une silhouette, un logo, un mot – et l'affiche en rouge sur l'image, des points carrés pour les angles, ronds pour les points lisses. {{ui:sketch.traceDark}} ou {{ui:sketch.traceLight}} choisit quelle partie de l'image est la forme, {{ui:sketch.traceThreshold}} où le sombre devient clair, {{ui:sketch.tracePoints}} combien de points les contours reçoivent en tout (moins donnent des courbes plus douces, plus suivent l'image de plus près), {{ui:sketch.traceCorners}} à partir de quel virage un point est un angle, {{ui:sketch.traceSpeck}} jusqu'à quelle taille les taches disparaissent, et {{ui:sketch.traceHoles}} garde le milieu d'un A ou d'un O. {{ui:sketch.traceApply}} place les contours dans l'esquisse exactement là où se trouve l'image, à sa taille, sa rotation et son recadrage, et les sélectionne : ce sont des points ordinaires à déplacer, courber ou supprimer, et [[Ctrl]]+[[Z]] les retire en une étape. Cela marche le mieux avec un contraste net ; détourez d'abord une photo au fond chargé. Ce qui disparaît – autour des contours, dans les trous, ce qui est découpé – l'aperçu le couvre de la couleur du plateau, si bien qu'on ne voit de l'image que ce qui reste. Des contours si proches que des courbes lâches se croiseraient reçoivent d'eux-mêmes plus de points ; la carte le signale. Pour une bordure à l'extérieur ou à l'intérieur du contour, donnez au corps d'esquisse un trait à l'extérieur ou à l'intérieur de ses lignes, ou décalez le corps terminé.

Pour une photo – un jouet sur une table blanche par exemple – choisissez **{{ui:sketch.traceObject}}** sous {{ui:sketch.tracePart}} : le fond est la couleur au bord de l'image, et tout ce qui s'en détache devient un seul contour, quelles que soient ses couleurs ; {{ui:sketch.traceThreshold}} fixe alors avec quelle netteté. Une image colorée sur un fond uni commence ainsi. {{ui:sketch.tracePickAreas}} détoure davantage : cliquez sur une zone de l'image, une fenêtre par exemple, et la zone de même couleur autour du point est détourée ({{ui:sketch.traceAreaTolerance}} fixe à quel point même). Les trous et les zones cliquées sont listés sous {{ui:sketch.traceList}} ; pointer l'un d'eux le fait ressortir dans l'aperçu, ✕ le retire, et avec {{ui:sketch.traceCut}} désactivé il est tracé en ligne de construction au lieu d'un trou. Une zone qui touche le bord de l'image est le fond et n'est pas prise. Ce qu'aucun seuil ni aucune couleur ne sépare – une ombre aussi sombre que les roues au-dessus – {{ui:sketch.traceTrim}} l'enlève : cliquez des coins autour (un clic sur le premier coin, un double clic ou [[Enter]] la ferme), et le contour suit la découpe ; elle figure dans la liste comme « Découpe 1 ».

L'arbre à côté d'une maison, une figure devant un fond chargé – là où aucune couleur ne sépare la forme du reste, le **{{ui:sketch.traceLasso}}** la capture : cliquez à peu près le long de son bord, et entre deux clics la ligne suit d'elle-même le bord, même dans les courbes ; pendant que vous bougez, l'aperçu montre déjà où elle passera. Un clic sur le premier point, un double clic ou [[Enter]] la ferme, [[Esc]] l'abandonne. Elle figure dans la liste comme « Lasso 1 », avec le choix {{ui:sketch.traceRegionAdd}} (la zone rejoint la forme) ou {{ui:sketch.traceTrim}} (elle est enlevée) ; chaque découpe a le même choix. Sous {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** ne fait de la forme que ce que vous capturez ainsi – rien d'autre de l'image.

![Une maison dessinée vectorisée comme objet, le seuil abaissé pour son mur clair : le lasso magnétique a découpé l’arbre, et les huit vitres sont choisies comme trous.](shot:trace-house)

![La maison en corps : sans l’arbre, les fenêtres percées.](shot:trace-house-body)

## Touches en mode esquisse

| Clé | Effet |
| --- | --- |
| [[Esc]] | reposer l'outil de note ; sinon terminer la ligne en cours, puis reposer l'outil (retour à {{ui:sketch.select}}), puis effacer la sélection |
| [[Suppr]], [[Retour arrière]] | supprimer l'élément sélectionné |
| [[Ctrl]]+[[C]] | copier la sélection |
| [[Ctrl]]+[[X]] | couper la sélection |
| [[Ctrl]]+[[V]] | coller |
| [[Ctrl]]+[[D]] | dupliquer la sélection |
| [[Ctrl]]+[[Z]] | annuler |
| [[Ctrl]]+[[Maj]]+[[Z]], [[Ctrl]]+[[Y]] | rétablir |
| [[Ctrl]]+[[A]] | sélectionner tous les points et toutes les lignes |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Maj]] | pendant le dessin : tracez la ligne par pas de 15° ; tout en faisant glisser : conserver le mouvement sur un axe |
| [[X]], [[Y]] | pendant le dessin ou le glissement : garder la ligne ou le déplacement sur cet axe ; la même touche à nouveau libère |
| molette | pendant le dessin : zoom, avec [[Z]] maintenu un peu plus long ou plus court ; pendant le glissement : un peu plus long ou plus court, avec [[Z]] maintenu zoom |
| [[Alt]] | en posant ou en faisant glisser un point : uniquement sur la grille, sans accrochage aux coins et aux milieux ; avec {{ui:sketch.select}} : cliquer sur un point alterne entre angle et point lisse, faire glisser une poignée sépare les poignées, faire glisser une ligne la courbe, faire glisser une sélection de plusieurs éléments ou une image en crée une copie |
| chiffre, [[<]], [[Tab]], [[Enter]] | pendant le dessin : tapez et définissez la longueur et l'angle de la ligne suivante |
| [[1]] à [[5]] | hors dessin : choisir {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} ou {{ui:sketch.freehand}} ; avec {{ui:sketch.select}} et une sélection, [[1]]–[[3]] passent en droit/angle, courbe ou lisse |
| [[6]], [[7]], [[8]] | hors dessin : activer ou désactiver {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} et {{ui:sketch.bezierSplit}}; [[8]] sépare les poignées des points lisses sélectionnés |
| [[R]] | faire pivoter l'esquisse fermée de 45° |
| [[Ctrl]]+[[L]] | verrouiller ou déverrouiller le contour sélectionné, ou l'image du modèle |
| [[N]] | poser une note : le clic suivant la place sur l'esquisse |
| [[Maj]]+[[N]] | afficher ou masquer les notes |

> **Conseil :** Dessinez autant de points que nécessaire. Un contour avec quelques points bien placés donne un corps plus lisse qu’un enchevêtrement de plusieurs.
