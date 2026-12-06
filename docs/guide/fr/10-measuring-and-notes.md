---
title: Mesures et notes
summary: Ruban à mesurer, règle et équerre de cadrage, distances jusqu'à l'origine, notes qui restent attachées à une pièce et points de référence auxquels les objets s'accrochent.
---

Pour construire une pièce avec précision, vous devez mesurer. layerling dispose de plusieurs outils pour cela. Aucun d’entre eux ne finit dans une exportation. L'épaisseur de paroi et les espaces à l'intérieur d'une pièce sont mieux mesurés dans la [vue en coupe] (chapter:view-and-workplane) avec {{ui:camera.sectionMeasure}}.

## Le mètre ruban

Le ruban à mesurer se trouve à l'extrémité inférieure de la barre de vue, sur le bord gauche ({{ui:camera.tapeTools}}). Il mesure les distances entre les coins, les arêtes et les faces. Un clic dessus ouvre cinq boutons. {{ui:camera.addMeasurement}} est activé aussitôt, les deux clics suivants dans la vue mesurent donc déjà ; un nouveau clic sur ce bouton pose l'outil et laisse les boutons ouverts. Si les mesures sont masquées, il reste désactivé jusqu'à ce que vous cliquiez dessus. S'ils couvrent ce que vous souhaitez mesurer, faites-les glisser par la poignée de gauche n'importe où sur le plan de travail ; un double-clic sur la poignée les remet :

![Le mètre ruban avec ses boutons : ajouter une mesure, déplacer des points de mesure, supprimer une mesure, des bords entiers, supprimer toutes les mesures.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}} :** Cliquez sur un point, faites glisser vers le suivant et cliquez dessus. La distance est étiquetée, précédée des axes qu'elle suit : X, Y ou Z pour une mesure droite, XY, XZ ou YZ en travers d'un plan, 3D pour les trois. Survolez l'étiquette pour voir l'étendue de la mesure sur chaque axe, et un point pour voir ses coordonnées. Pendant que vous placez le second point, les axes, la distance et l'étendue sur chaque axe s'affichent à côté du pointeur. Une mesure qui se trouve en grande partie derrière un autre corps s'estompe ; survolez sa ligne ou son étiquette pour la faire réapparaître. En plus des coins et des arêtes, un point s'enclenche au milieu de la face plane sous le pointeur et au centre d'un bord rond, comme le rebord d'un trou ou d'un cylindre : une petite croix dans un cercle marque le centre proposé ; quand le pointeur s'en approche, le point s'y enclenche et une indication précise de quoi c'est le centre ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} ou {{ui:camera.tapeCentreCircle}}).
   Le centre d’un trou hexagonal, carré ou en polygone régulier est proposé aussi. Les coins et arêtes qu’un corps cache ne comptent pas : sur une pièce pleine de trous, les trous d’une paroi derrière ne prennent plus le clic, et un coin tout au fond ne le prend plus au bord d’un large trou devant. Les mesures sont tracées fines, comme les cotes épinglées, pour pouvoir rester à l’écran pendant la conception ; leurs points grossissent tant que le mètre ruban est ouvert.
2. **{{ui:camera.moveMeasurement}} :** Saisissez les points et déplacez-les, le nombre suit.
3. **{{ui:camera.deleteMeasurement}} :** Cliquez ensuite sur une mesure pour la supprimer.
4. **{{ui:camera.tapeWholeEdges}} :** Un clic sur une arête mesure la totalité de celle-ci, la longueur d'un cercle par exemple. Lorsque cette option est désactivée, un clic place un point sur le bord, et le deuxième point va n'importe où, vous pouvez donc mesurer le diamètre ou toute autre distance. [[Alt]] fait tourner l'interrupteur en un seul clic. Sur un cercle, le point en face du premier s'enclenche lorsque le pointeur s'approche, et les points se trouvent sur le vrai cercle, de sorte que le diamètre ressort exactement. Un diamètre mesuré sur l'arête entière reste en place quand le trou ou le cylindre reçoit un autre diamètre autour du même centre, par exemple avec le diamètre des trous d'un groupe : il passe sur la nouvelle arête et affiche la nouvelle valeur.
5. **{{ui:camera.deleteAllMeasurements}} :** Supprime toutes les mesures en même temps. Comme cela ne peut pas être annulé, layerling vous demande d'abord confirmation ; sans mesures, il n'y a rien à faire.
6. **{{ui:camera.tapeMarkMiddle}} :** Au milieu de chaque mesure se trouve une petite marque ronde, à moitié remplie par le bas. Il place un [point de référence](#points-de-reference) au milieu de la mesure : après un clic sur un bord rond, tel que le rebord d'un trou, au centre de ce cercle — également sur un maillage importé, où rien d'autre ne marque le milieu d'un trou — et pour un diamètre ou toute mesure droite, à mi-chemin. Une forme que vous faites glisser s'enclenche ensuite avec son centre sur le point. Un point déjà existant n'est pas créé en double.
7. **{{ui:camera.tapeTypeLength}} :** Quand au moins une extrémité d'une mesure droite se trouve sur un corps, son nombre peut être cliqué. Saisis une nouvelle longueur et appuie sur [[Enter]] : le corps au second point se déplace le long de la ligne mesurée jusqu'à ce que la distance soit exactement celle-là, comme avec la règle de Tinkercad. Si seul le corps au premier point est sélectionné, c'est lui qui se déplace. Les points de mesure restent sur le corps, la mesure suit donc. Mesure depuis un coin, une arête ou le centre d'une face ou d'un trou pour placer des pièces à une distance exacte : du centre d'un trou au milieu du dessus d'un cylindre, le cylindre se déplace de centre à centre. Une longueur négative le fait passer d'autant au-delà du premier point, par exemple 5 mm à l'intérieur du bord d'une boîte. Un [point de référence](#points-de-reference) n'appartient à aucun corps ; entre deux points de référence, rien ne bouge donc. Quand la mesure suit deux ou trois axes, le champ a aussi, sous la longueur, une case pour chacun d'eux (ΔX, ΔY, ΔZ, l'étendue affichée quand vous survolez le nombre) : saisissez-y la valeur, et le corps se déplace uniquement selon cet axe. [[Tab]] passe d'une case à l'autre, [[Esc]] ferme le champ sans rien déplacer. En survolant le nombre, vous voyez quel corps se déplacera, ou pourquoi aucun ne le peut : il est verrouillé, les deux points sont sur le même corps, ou aucun n'est sur un corps. Le message qui suit indique ce qui a bougé et de combien ; une seule annulation le remet en place.
8. **Épaisseur sous le pointeur :** Tant que **{{ui:camera.addMeasurement}}** est actif et qu'aucun point n'est encore posé, pointer une face montre l'épaisseur du corps à cet endroit : mesurée tout droit vers l'intérieur, perpendiculairement à la face, jusqu'à la fin de la matière, avec une ligne pointillée à travers le corps. Sur une boîte évidée, c'est la paroi, sur un bloc plein tout le bloc, sur le côté d'un cylindre son diamètre. Passe le pointeur sur la pièce pour vérifier ses parois sans poser de mesure.

[[Esc]] quitte le mode mesure.

## Le dirigeant

Vous récupérez le {{ui:shape.ruler}} dans la bibliothèque de formes. Il s'agit d'un simple outil de mesure : il n'apparaît dans aucun export et ne peut être ni regroupé ni découpé. Pour chaque corps qui touche ou chevauche la règle, l'étendue est affichée sous forme de nombre flottant directement dans la vue. Vous pouvez modifier ce numéro ici, et le corps suit. Le symbole plus flottant crée une copie de la forme mesurée. Son échelle imprimée est en millimètres ; si l'on passe l'unité en pouces (le commutateur en bas à droite), elle est en pouces, avec un trait tous les seizièmes de pouce et les pouces entiers numérotés.

## Le carré de cadrage

Parfois, il est préférable de mesurer à angle droit. Cliquez sur {{ui:camera.cornerRulerTool}} dans la barre de vue puis sur le plan de travail. Un carré d'encadrement à deux bras à angle droit, avec des graduations comme un carré d'essai, y est placé. Il n'a pas non plus de corps propre. Cliquez près du coin d'un corps et son coin s'accroche exactement là. Si vous en avez besoin dans presque chaque design, activez {{ui:workspace.startWithCornerRuler}} sous {{ui:workspace.measurement}} dans les paramètres : chaque nouveau design commence alors avec un carré de charpente à l’origine.

Le carré d'encadrement repose sur le plan de travail. Si cela se trouve sur le côté d'un corps, le carré se trouve également de ce côté, voir [Vue et plan de travail](chapter:view-and-workplane). C'est ainsi que vous cotez sur un mur vertical : placez le plan de travail sur le mur, placez le carré dans son coin supérieur gauche et cliquez sur la poignée jusqu'à ce que les bras pointent vers la droite et le bas.

- **Faire glisser la poignée** la déplace.
- **Un clic court sur la poignée** la fait tourner de 90°.
- **Le ×** à côté le supprime.
- **Faire glisser le petit cercle au bout d'un bras** allonge ou raccourcit ce bras, au millimètre entier. Le bouton le plus bas sous la poignée, {{ui:ruler.armsToPlate}}, rend les deux bras aussi longs que le plateau de l'imprimante choisie dans les réglages est large et profond. L'équerre garde la longueur de ses bras avec le projet, et une équerre posée à nouveau la reprend.
- **{{ui:ruler.arms}}** (le bouton aux trois axes, juste au-dessus) ouvre un interrupteur pour chaque bras, nommé d'après l'axe qu'il suit. En plus des deux bras dans le plan, il y en a un troisième qui se dresse au coin, perpendiculaire au plan de travail : sur le plateau il monte le long de Z, avec ses propres graduations, pour un cylindre ou tout ce que vous construisez en hauteur. Il est éteint au départ : cliquez sur sa lettre pour l'afficher, et faites glisser le petit cercle à son bout pour l'allonger ou le raccourcir. Les bras dans le plan se masquent de la même façon quand ils gênent ; un bras reste toujours. Les nombres verts d'un corps sélectionné restent, quels que soient les bras affichés, et le design garde lesquels le sont.
- **Le petit bouton à gauche de la poignée** change ce qui est mesuré à partir de : l'extérieur d'un corps (point final, une icône avec des lignes) ou son milieu (point médian, un réticule).

Si des corps se tiennent près de l'un des bras, le carré d'encadrement affiche automatiquement leurs dimensions. Cela fonctionne uniquement sur la plaque de base, pas sur le côté d'une carrosserie. Le bouton à la flèche sous la poignée de l'équerre le désactive, de sorte que seuls les corps sélectionnés montrent leurs dimensions ; il est enregistré avec le design.

Lorsque vous sélectionnez un corps, le carré d'encadrement indique en vert sa distance par rapport au coin, le long des deux bras et en hauteur. Cliquez sur un nombre vert pour saisir une distance et le corps se déplace exactement à cet endroit. Avec plusieurs corps sélectionnés, ils comptent pour un : la règle mesure leur contour commun et une valeur saisie les déplace tous ensemble sans changer leurs positions les uns par rapport aux autres.

Au milieu, les chiffres verts comptent jusqu'au milieu du corps, également en hauteur. De cette façon, vous placez une sphère avec son centre exactement à 15 mm d'un bord, sans soustraire le rayon. Sur un mur vous placez un trou à 40 mm de la gauche et 190 mm du haut comme ceci : sélectionnez le trou, passez au milieu, tapez 40 et 190. La hauteur y compte vers l'extérieur du mur.

Le ruban à mesurer et l'équerre de cadrage restent là où ils se trouvent pendant que vous dessinez et revenez à la vue 3D. Aucun des deux n'entre dans l'historique. L'équerre de cadrage est enregistrée avec le design, tout comme les mesures du ruban à mesurer, dans le navigateur et dans le fichier .lyl : elles sont de nouveau là quand vous ouvrez le design. Le bouton en forme d'œil parmi les boutons du ruban masque toutes les mesures et les réaffiche ; le fait qu'elles soient masquées est aussi enregistré, et ajouter, déplacer ou supprimer une mesure les réaffiche d'abord.

## Le rapporteur

Cliquez sur {{ui:camera.protractor}} dans la barre de vue pour mesurer un angle. Une rangée de boutons s'ouvre à côté et, jusqu'à ce que vous cliquiez à nouveau sur le bouton ou appuyiez sur [[Esc]], chaque clic dans la vue mesure avec le rapporteur. Comme le ruban à mesurer, il s'accroche aux coins et aux bords des corps ; à côté des corps, il pose un point sur le plateau.

- {{ui:camera.protractorPoints}} : cliquez d'abord sur le sommet de l'angle, puis sur un point de chaque côté. Pendant que vous placez le dernier point, l'angle s'affiche déjà ; après le troisième clic, il reste, avec un arc entre les côtés. C'est l'angle au sommet, de 0° à 180°. Vu droit de dessus, de face ou de côté, il mesure l'angle tel qu'il apparaît : un coin du dessus et le coin du dessous juste en dessous sont le même point. Dans une vue inclinée, c'est l'angle dans l'espace.
- {{ui:camera.protractorFaces}} : cliquez sur deux faces planes. Un court trait bleu sur chacune montre de quel côté elle est tournée, et l'étiquette donne les deux angles que forment les faces, le plus petit d'abord : un chanfrein de 45° contre le dessus donne 45° · 135°, deux côtés d'un pavé seulement 90°. Une face courbe n'a pas de direction unique, le rapporteur demande donc une face plane.

Le clic suivant après un angle terminé en commence un nouveau, et {{ui:camera.protractorClear}} le supprime. L'angle suit les corps quand ils sont déplacés ou tournés. Rien n'en est enregistré ni n'entre dans l'historique : il disparaît quand vous refermez le rapporteur.

## Distances jusqu'à l'origine et en déplacement

Dans les paramètres sous {{ui:workspace.appearance}}, il y a deux commutateurs pour les cotes dynamiques :

- {{ui:workspace.showMoveDimensions}} indique de combien vous vous déplacez en faisant glisser. Cela vaut aussi pour le levage avec la flèche bleue au-dessus d'un corps ; le déplacement s'affiche à son coin avant. Une fois relâché, cliquez sur ce nombre et saisissez la distance exacte ; une valeur négative descend.
- {{ui:workspace.showOriginDimensions}} montre les distances de la sélection à l'origine de la plaque, également avec plusieurs corps sélectionnés.

Avec {{ui:workspace.dimensionsAlwaysVisible}} les cotes restent visibles en permanence. Un corps qui ne repose pas sur le plan de travail affiche aussi sa hauteur au-dessus ; cliquez sur le nombre pour en saisir une nouvelle.
À côté de chaque cote d'un corps sélectionné se trouve une petite épingle. Un clic dessus, et la cote reste affichée même quand le corps n'est pas sélectionné, suit le corps quand vous le modifiez et est enregistrée avec la conception. Un clic sur le nombre d'une cote épinglée sélectionne son corps, un clic sur l'épingle orange détache la cote. [[Q]] masque aussi les cotes épinglées.
Avec {{ui:workspace.dimensionAxisColors}}, chaque case prend la couleur de son axe, comme les poignées : rouge pour X, vert pour Y et bleu pour Z. Ainsi, même sur une petite pièce, vous voyez d'un coup d'œil quel nombre est lequel.

Pour vous en passer un instant, appuyez sur [[Q]] : les cotes et distances autour de la sélection disparaissent, et la pièce que vous déplacez se voit bien. Un nouvel appui sur [[Q]] les ramène. Une poignée que vous survolez affiche quand même sa cote.

Sur une très petite pièce, les poignées elles-mêmes peuvent gêner. [[Shift+Q]] les masque toutes - les carrés de taille et les flèches pour lever, glisser et tourner - et un nouvel appui sur [[Shift+Q]] les ramène. Sans elles, vous pouvez toujours faire glisser la pièce et saisir ses cotes à droite, et la liste des objets montre quelle pièce est sélectionnée.

## Vérifier le jeu

Les pièces qui doivent bouger après l'impression - un dragon flexi, une charnière imprimée en place, une boîte et son couvercle, un axe dans son alésage - ont besoin d'un écart entre elles. Trop petit, elles collent ; si elles se chevauchent, elles s'impriment en une seule pièce. {{ui:editor.tool.clearance}}, à côté de {{ui:editor.tool.loftSketches}}, le vérifie avant l'impression. L'outil prend les objets sélectionnés, ou tous les objets visibles si rien n'est sélectionné (les mêmes qu'un export), et vérifie chaque paire :

- **{{ui:clearance.kind.overlap}}** (rouge) : les deux partagent un volume. Il apparaît en rouge dans les corps, qui deviennent transparents, et la liste indique sa taille.
- **{{ui:clearance.kind.touching}}** (rouge) : elles se touchent et fusionnent à l'impression.
- **{{ui:clearance.kind.tight}}** (orange) : l'écart le plus étroit est plus petit que le {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (vert) : l'écart le plus étroit est au moins aussi large.

Chaque ligne nomme les deux pièces et, pour un écart, sa largeur et sa position : {{ui:clearance.direction.side}} (dans la même couche) ou {{ui:clearance.direction.layer}} (au-dessus ou en dessous : le trancheur ne peut y laisser libres que des couches entières, un écart plus fin qu'une couche se referme donc). Un clic sur une ligne amène la caméra à l'endroit, entoure les deux pièces et marque l'endroit le plus étroit d'une ligne avec la valeur. Les paires éloignées de plus de 5 mm ne sont pas listées. Le modèle ne change pas : la vérification n'enregistre rien et ne laisse rien à annuler.

Le {{ui:clearance.threshold}} commence à 0,3 mm ; 0,3 est serré, 0,4 courant pour l'impression en place. Le modifier retrie la liste aussitôt, sans nouvelle vérification, et le navigateur garde la valeur. {{ui:clearance.splitParts}} (activé au départ) vérifie aussi les pièces séparées d'un même objet entre elles : un dragon flexi ou une charnière importés comme un seul STL sont un objet, mais leurs maillons sont des pièces séparées. Elles apparaissent comme « Nom · Pièce 2 ». Une pièce dans une cavité d'une autre, une bille dans une cage, est une pièce à part.

Si vous modifiez le modèle pendant que la fenêtre est ouverte, elle affiche {{ui:clearance.stale}} ; cliquez dessus ou sur {{ui:clearance.checkAgain}}. [[Esc]] ou {{ui:clearance.close}} ferme la fenêtre. La mise à l'échelle change aussi les écarts : un modèle flexi réduit à 70 % garde 70 % de son jeu, vérifiez donc à nouveau après la mise à l'échelle.

La vérification mesure le maillage de triangles que reçoit le trancheur. Un axe rond et son alésage sont des polygones aux sommets sur le cercle : un écart peut donc sortir de quelques centièmes plus petit que les cotes rondes. Une paire avec trop de triangles est listée comme {{ui:clearance.kind.unchecked}}. Une IA effectue la même vérification avec `layerling_check_clearance`.

## Remarques

Une note enregistre ce que la géométrie ne dit pas : "Cette vis est trop serrée de 0,3 mm", "imprimez encore le couvercle", "cote de Peter". Placez-en un avec {{ui:editor.tool.note}} ou la clé [[N]].

- Si vous placez le billet **sur un corps**, il voyage avec lui.
- Si vous le placez **à côté**, il reste sur le plan de travail ({{ui:note.free}}).
- {{ui:note.detach}} libère une note jointe du corps.
- {{ui:note.forAi}} fait d'une note une demande pour un agent IA sur le pont MCP (voir « IA avec MCP ») : l'agent la lit avec `layerling_list_notes`, fait le travail et répond dans la même note, sous votre texte. Il peut aussi poser ses propres notes sur le modèle, pour demander ou signaler quelque chose à un endroit. Demandez à l'agent de surveiller vos notes, et il les attend avec `layerling_wait_for_notes` : vous ne travaillez alors plus que sur le modèle, et chaque nouvelle demande est prise dès que vous cochez la case, sans repasser par la fenêtre de l'agent.
- {{ui:editor.tool.group}} emporte une note jointe dans le groupe ; {{ui:editor.tool.ungroup}} la confie à la partie visible située dessous, y compris un groupe imbriqué. Tant qu'un groupe est ouvert avec {{ui:group.edit}}, ses notes suivent la partie située dessous et reviennent au groupe avec {{ui:group.done}} ; annuler les remet telles qu'elles étaient.
- Si son corps est supprimé, ou si plus aucun corps visible ne se trouve dessous, la note reste là où elle était, sur le plan de travail.
- Faire glisser l'épingle déplace la note. Un clic sur l'épingle replie la carte, seul le petit numéro reste ; un autre clic la rouvre. Un clic dans le texte permet de le modifier.
- Pendant que vous écrivez, [[Enter]] conserve le texte et [[Esc]] le remet tel qu'il était avant de commencer ; [[Shift]]+[[Enter]] démarre une nouvelle ligne.
- **Dans une esquisse**, {{ui:editor.tool.note}} ou [[N]] place aussi une note, n'importe où sur l'esquisse. Toutes les notes d'une esquisse appartiennent à son corps : dans la vue 3D, elles se posent dessus, sur le dessus d'un corps créé avec {{ui:sketch.extrude}} ou {{ui:sketch.sweep}} et sur le profil dessiné d'un corps créé avec {{ui:sketch.revolve}}, et elles se déplacent avec lui. Quand vous rouvrez l'esquisse, elle affiche les notes du corps, y compris celles placées en 3D. Dans l'esquisse, {{ui:sketch.undo}} annule une note comme une ligne, et {{ui:sketch.cancel}} abandonne ce que vous avez modifié dans les notes. [[Shift]]+[[N]] affiche ou masque aussi les notes ici.

Les notes sont enregistrées dans la conception, n'apparaissent dans aucune exportation et peuvent être affichées ou masquées avec {{ui:visibility.notes}} (dans {{ui:editor.visibilityOptions}}, la flèche à côté de l'icône en forme d'œil) ou avec [[Shift]]+[[N]]. Tant qu'elles sont masquées, le bouton en forme d'œil sous le bouton de note, dans la barre de gauche, indique leur nombre, pour que vous ne les manquiez pas.

## Points de référence

Un point de référence est une marque nue dans l'espace, comme une marque de crayon ou un point de tracé dans un atelier : il n'appartient à personne, n'est jamais imprimé et d'autres choses s'y accrochent. Faites un clic droit sur un corps et choisissez {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} ou {{ui:contextMenu.markMidpoints}} : les points apparaissent sur la face supérieure du corps (de toute la sélection, si vous en avez sélectionné plusieurs). {{ui:contextMenu.markFaceCenter}} place à la place un point au milieu de la face plane sur laquelle vous avez fait un clic droit, sur un côté ou une extrémité par exemple. Avec un pivot défini, {{ui:contextMenu.markPivot}} en place un exactement dessus, pour que le centre d'une autre pièce s'accroche au point autour duquel tourne la sélection.

- Le ruban à mesurer peut également marquer un point : {{ui:camera.tapeMarkMiddle}}, la marque à moitié remplie au milieu d'une mesure, en place un en son milieu, par exemple au centre d'un trou rond.
- Faites glisser un point pour le déplacer, ou cliquez dessus pour voir ses coordonnées et en saisir de nouvelles ; ils utilisent l'unité que vous avez définie. Chaque carte peut être déplacée par son titre si elle recouvre quelque chose, individuellement : les autres restent là où elles sont, et un double-clic sur le titre la remet en place. La carte que vous avez touchée en dernier se trouve devant les autres. **Tout supprimer** dans une carte, ou dans le menu contextuel du clic droit, supprime tous les points en une seule fois. {{ui:common.delete}} le supprime.
- Lorsque vous faites glisser une forme, ses bords et son centre s'alignent sur un point, comme ils s'alignent sur d'autres formes ({{ui:workspace.objectSnap}}). Le carré de cadrage s'accroche également aux points.
- Les points sont enregistrés dans la conception, n'apparaissent dans aucune exportation et sont affichés ou masqués avec les notes par {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- Une IA peut les marquer, les lister et les supprimer avec `layerling_add_reference_points`, `layerling_list_reference_points` et `layerling_remove_reference_points`.

## Images de référence

Une image de référence est une image sur laquelle aligner des pièces : posez la photo d'une carte électronique au fond de son boîtier et placez les entretoises, les trous et les découpes des connecteurs exactement dessus. C'est un repère, pas un corps : elle n'est jamais imprimée, jamais exportée (STL, 3MF, OBJ, STEP, SVG), ne fait jamais partie d'un groupe, d'un regroupement ou d'une découpe, et l'estimation d'impression l'ignore.

- Ouvrez {{ui:editor.import}} et choisissez {{ui:import.referenceImage}}, puis une image PNG, JPG, WebP, GIF ou BMP. Elle se pose sur le plan de travail - sur le plateau, ou sur la face où vous avez posé le plan de travail -, son grand côté à 100 mm, à moitié transparente.
- Déplacez, tournez et redimensionnez-la avec ses poignées comme toute forme. Un corps devant elle est choisi en premier : en travaillant dessus, vous n'attrapez pas l'image par mégarde.
- {{ui:referenceImage.seeThrough}} dans ses réglages l'estompe de pleinement visible à à peine visible.
- {{ui:referenceImage.calibrate}} lui donne sa vraie taille, comme dans l'esquisse : cliquez sur deux points de l'image dont vous connaissez la distance réelle - deux trous de fixation de la carte, par exemple - et saisissez cette distance dans {{ui:referenceImage.distance}}. L'image garde ses proportions et son milieu.
- Dans une esquisse sur le plateau, l'image apparaît sous votre dessin : à sa place, avec sa taille et sa rotation, en miroir si vous l'avez mise en miroir, et avec son réglage {{ui:referenceImage.seeThrough}}, pour dessiner par-dessus. Une image inclinée ou en miroir de haut en bas, et toute image dans une esquisse sur une face, ne montre que son contour.
- Verrouillez-la avec le cadenas dans l'en-tête de ses réglages, et elle reste en place : les clics la traversent alors jusqu'au plateau. Choisissez-la dans la liste des objets pour la déverrouiller.
- L'image est enregistrée une fois dans le fichier du projet, quel que soit le nombre de copies ou d'annulations. Une grande image grossit le fichier d'autant ; le message à l'ajout indique sa taille.
- Une IA en ajoute une, la déplace, la calibre, l'estompe et la verrouille avec `layerling_reference_image`. Avec `trace`, elle vectorise l'image en un corps d'esquisse posé dessus, comme {{ui:sketch.traceImage}} dans l'esquisse.
