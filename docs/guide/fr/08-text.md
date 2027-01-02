---
title: Texte et lettres courbes
summary: Lettrage en relief ou gravé en sept caractères ou un de votre choix, et si vous le souhaitez le long de votre propre courbe ou en arc de cercle, comme sur une pièce de monnaie, un couvercle ou une bague.
---

## Ajout de texte

Choisissez {{ui:shape.text}} dans la bibliothèque de formes et placez-le. Dans le champ {{ui:prop.text}} à droite, saisissez ce qu'il doit dire. Les paramètres ci-dessous :

- **{{ui:prop.font}} :** Huit polices de caractères sont disponibles : Multilingue, Sans, Serif, Script, Monospace, Rounded, Pochoir (lettres constituées de lignes droites) et Japonais (Zen Maru Gothic). Le nouveau texte commence en Sans. Des lettres accentuées telles que ä, ö, ü, é et le signe € figurent dans chaque police, ainsi que les kana, les kanji courants et beaucoup de kanji rares dans les noms comme 澤, 槇 et 檜 : un nom japonais fonctionne dans chaque police et sur un badge nominatif. Les caractères japonais sont téléchargés la première fois qu'un texte en a besoin (les kanji rares dans un second fichier, seulement quand un texte en contient un), un tel texte affiche donc des points d'interrogation pendant un instant. Ils restent ensuite sur l'ordinateur, si bien que le japonais fonctionne aussi hors ligne dès lors. Le chinois fonctionne aussi : les caractères simplifiés et traditionnels comme 说明书 et 說明書 viennent de Resource Han Rounded, dans d'autres fichiers chargés de la même façon, seulement ceux dont un texte a besoin. Vos propres polices viennent en tête, voir [Vos propres polices](#vos-propres-polices) ci-dessous. Pour que chaque nouveau texte commence dans une autre police, y compris l'une des vôtres, choisissez-la sur un texte et cliquez sur {{ui:inspector.saveDefaults}}.
Si la police choisie ne possède pas un caractère et dessine un point d'interrogation à sa place, une indication sous {{ui:prop.font}} nomme les caractères manquants.
- **{{ui:nameTag.letterSize}} :** Taille des lettres sur le plateau, en X et Y, vues du dessus ; mesurée du bas au haut d'une majuscule. Elle est aussi affichée à côté du texte sélectionné : cliquez dessus pour en saisir une autre. Le curseur va jusqu'à 60 mm ; des lettres plus grandes, jusqu'à 400 mm, peuvent être saisies au clavier.
- **{{ui:prop.height}} :** Épaisseur des lettres, en Z : de combien elles dépassent de la surface.
- **{{ui:prop.bevel}} :** Arrondit les bords des lettres pour qu'ils paraissent plus doux. Avec {{ui:prop.segments}}, vous décidez du nombre d'étapes.
- **{{ui:nameTag.letterEdge}} :** arrondit ou chanfreine le bord supérieur des lettres, comme sur un badge nominatif : {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, avec la {{ui:nameTag.letterEdgeSize}} (0,4 mm au départ, au plus aussi haute que le texte, jusqu'à 5 mm). Elle va plus loin que {{ui:prop.bevel}}, mais seulement jusqu'à la largeur des traits : là où un trait est plus fin que le double de la taille, le bord se termine par un sommet plus étroit. Le dessous reste plat, on peut donc coller les lettres une à une ensuite. Dans un fichier STEP, un tel bord est fait de petites faces planes. Tant qu'un bord est choisi, il remplace {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}} :** apparaît dès qu'un bord est choisi : {{ui:prop.textEdgeSide.top}} (par défaut, le dessous plat comme ci-dessus), {{ui:prop.textEdgeSide.bottom}} ou {{ui:prop.textEdgeSide.both}}. Le bas sert à un texte utilisé comme trou pour découper des lettres en creux dans un autre objet : un {{ui:nameTag.edge.chamfer}} aussi grand que la profondeur de coupe donne à chaque lettre une rainure en V, qui s'imprime sans ponts même sur une paroi latérale. Là où un trait est plus fin que le double de la taille, sa coupe reste simplement moins profonde, comme avec une fraise en V ; sur un texte plein posé sur le plateau, un tel trait commencerait dans le vide, et le champ le signale. Avec {{ui:prop.textEdgeSide.both}}, chaque bord fait au plus la moitié de la hauteur du texte (toujours jusqu'à 5 mm). Un arrondi en bas est en porte-à-faux au contact du plateau : un {{ui:nameTag.edge.chamfer}} s'y imprime plus proprement. Les couches d'un badge nominatif gardent leur bord en haut.
- **Longueur :** Un texte peut compter jusqu'à 250 caractères. Les lettres gardent leur taille et la ligne s'allonge autant qu'il le faut ; pour la raccourcir, réduisez les lettres. {{ui:nameTag.letterEdge}} fonctionne sur un texte de 40 caractères au plus, car sur un texte plus long le calcul prendrait plusieurs minutes.
- **Taille :** Vous définissez la longueur et la largeur de la ligne comme pour n'importe quelle forme. Faites glisser les poignées ou saisissez les dimensions.
- **{{ui:prop.textSpacing}} :** l'espace entre les lettres en plus de celui de la police, en pour cent de la taille des lettres : 0 le laisse tel que la police l'a fait, au-dessus les lettres s'écartent, en dessous (jusqu'à -50) elles se resserrent, ce dont une police à vous a souvent besoin. Les lettres gardent leur taille et la boîte suit la ligne, sur un texte droit comme courbe. L'espacement n'est pas appliqué à l'arabe et à l'hébreu, dont les lettres se lient.
- **{{ui:prop.textStretch}} :** Désactivé au départ : les lettres gardent leurs proportions et restent au milieu du cadre, donc un cadre étiré plus large ou plus profond que le mot n'en a besoin reste plus grand que les lettres. Activez-le et les lettres sont étirées dans les deux directions pour remplir tout le cadre : une majuscule peut être rendue plus basse ou plus étroite, comme dans Tinkercad. Il s'applique au texte droit ; le texte courbe a sa propre taille de lettre.
- **{{ui:prop.textKerning}} :** rapproche les paires de lettres qui laissent trop d'espace entre elles, comme AY, AV, LT ou To, en mesurant la forme des lettres, dans toutes les polices, les vôtres aussi. Les nouveaux textes l'ont activé ; les textes créés avant l'ont désactivé, pour que rien ne bouge dans un design enregistré. Les lettres gardent leur taille et le cadre suit. Il fonctionne sur le texte droit et courbe, pas sur le texte vertical, l'arabe, l'hébreu, le japonais, le chinois ni le coréen.
- **{{ui:prop.textVertical}} :** empile les lettres de haut en bas, chacune au milieu d'une ligne verticale, pour une enseigne sur un chambranle ou un nom le long d'un stylo. La boîte se met debout et les lettres gardent leur taille ; {{ui:prop.textSpacing}} règle l'écart entre elles. Sur un texte courbe, les lettres forment une colonne le long du côté gauche du cercle, chacune debout ; {{ui:prop.textInwardColumn}} met la colonne du côté droit.

![Les réglages d'un texte : le texte lui-même, la police, la taille et la hauteur des lettres, d'autres champs en dessous.](shot:text-settings)

Le texte est d’abord un seul corps. Si vous souhaitez traiter les lettres individuellement, cliquez sur {{ui:inspector.separateParts}}. Chaque lettre est alors une forme qui lui est propre.

**Des lettres isolées sur une ligne :** {{ui:nameTag.letterSize}} est la hauteur d’une majuscule, alors que les mesures sur le plan de travail sont celles du cadre autour des lettres. À taille de lettres égale, un « a » a donc un cadre moins haut qu’un « b » ou un « g ». Pour accorder des lettres qui sont chacune un texte, sélectionnez-les toutes et réglez {{ui:nameTag.letterSize}} dans le panneau de droite, au lieu de donner la même mesure à leurs cadres. {{ui:inspector.alignBaseline}}, dans le même panneau, place ensuite les textes sélectionnés sur une même ligne d’écriture, la queue du « g » en dessous. Un texte verrouillé reste en place, sinon le premier sélectionné. Procédez une rangée à la fois.

**Plusieurs lignes :** Un texte tient sur une ligne. Pour un panneau ou une plaque de plusieurs lignes, ouvrez la carte {{ui:textBlock.title}} sous les paramètres : saisissez les lignes dans {{ui:textBlock.lines}}, choisissez {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} ou {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} et {{ui:textBlock.step}} - à 80 %, chaque ligne est plus petite d'un cinquième que celle du dessus. Le bouton fait de chaque ligne un texte à part sous celle du dessus, avec la police, la hauteur et le remplissage de ce texte ; la première prend la place de ce texte. Ensuite, chaque ligne peut avoir sa propre taille, police ou couleur. Plus rapide : [[Alt]]+[[Enter]] dans le champ {{ui:prop.text}} ouvre la carte, avec une nouvelle ligne à l'endroit du curseur. Une seule ligne dans la carte modifie le texte lui-même, avec {{ui:textBlock.changeText}}.

Les bords du texte peuvent également être chanfreinés ou arrondis, droits ou incurvés, voir [Casser les bords et creuser les corps](chapter:edges-and-hollowing). Utilisez des petites tailles telles que 0,2 à 0,5 mm, car les traits des lettres sont étroits.

## Vos propres polices

La liste sous {{ui:prop.font}} affiche chaque police dans ses propres caractères, avec les mots de votre texte, afin que vous voyiez son rendu avant de choisir. Dans la fenêtre ci-dessous, les polices affichent leur nom dans leurs propres caractères. Les touches fléchées et [[Enter]] fonctionnent dans la liste, et taper une lettre saute à la police suivante qui commence par cette lettre.

Outre les huit polices intégrées, vous pouvez utiliser n'importe quelle police de votre choix : un fichier de police de votre ordinateur ou, dans Chrome et Edge, une police installée sur votre ordinateur. Choisissez {{ui:font.manage}} en bas de {{ui:prop.font}}. La fenêtre {{ui:font.title}} s'ouvre.

- **{{ui:font.addFile}}** prend un fichier TrueType (`.ttf`), un fichier OpenType (`.otf`) ou un fichier WOFF (`.woff`). Vous pouvez également simplement faire glisser le fichier dans la fenêtre.
- **Sous Windows**, les polices installées se trouvent dans le dossier Polices (`C:\Windows\Fonts`). La boîte de dialogue de fichier du navigateur le cache. Ouvrez-le plutôt dans l'Explorateur et faites glisser la police dans la fenêtre {{ui:font.title}}. Les polices installées pour vous seul résident dans `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, que la boîte de dialogue de fichier affiche également. Sur un Mac, les polices résident dans `/Library/Fonts` et `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** répertorie les polices installées sur votre ordinateur. La première fois, le navigateur demande si layerling peut les lire. Le champ de recherche trouve rapidement une police, un clic la prend.

Si un texte est sélectionné, il obtient immédiatement la nouvelle police. Sinon la police apparaît sous {{ui:prop.font}} dans le groupe {{ui:font.customGroup}}, et {{ui:font.use}} dans la fenêtre la place sur les textes sélectionnés. Les polices de votre choix fonctionnent comme celles intégrées : le texte sur un arc de cercle, les chanfreins et les congés sur les bords et l'exportation STEP fonctionnent tous de la même manière. Les lettres qui manquent à une police sont tirées de Sans.

### Arabe et hébreu

L'arabe, le persan, l'ourdou et l'hébreu s'écrivent de droite à gauche : la première lettre se trouve à droite, et dans un texte mixte tel que "Nom عربي", seul le mot arabe va à l'envers, les chiffres restent comme d'habitude. Les lettres arabes rejoignent leurs voisines comme le demande l'écriture, et le lam-alef devient une ligature. Cela nécessite une police contenant ces lettres ; ceux intégrés ne le font pas. Ajoutez-en une propre, comme Arial, Tahoma ou Segoe UI sous Windows, ou une version gratuite comme Noto Naskh Arabic, Noto Sans Arabic ou Amiri. Les marques de voyelles figurent sur la lettre à laquelle elles appartiennent. Le texte sur un arc de cercle, le contour, la silhouette, les couches et les badges nominatifs fonctionnent comme avec tout autre texte.

### Qu'est-ce qui fonctionne dans quel navigateur

| Navigateur | Choisissez un fichier de police | Police de l'ordinateur |
| --- | --- | --- |
| Chrome et Edge sur un ordinateur, l'application layerling installée également | oui | oui, après que le navigateur ait demandé |
| Firefox | oui | non |
| Safari sur Mac | oui | non |
| Tablette et téléphone | oui, à partir des fichiers de l'appareil | non |

Les pages Web ne peuvent pas simplement lire les polices installées. Seuls Chrome et Edge en ont l'autorisation, et uniquement sur les pages sécurisées, sur `https` comme sur layerling.com. Lorsque layerling s'exécute sur `http`, par exemple sur votre propre serveur ou en tant qu'installation Docker sur votre réseau domestique, {{ui:font.fromSystem}} est manquant ; faites ensuite glisser la police depuis l'Explorateur. Dans les autres navigateurs, vous choisissez le fichier de police dans le dossier des polices, avec le même résultat. Si vous avez refusé la question dans Chrome ou Edge, autorisez-la à nouveau dans les paramètres du site, derrière le cadenas à gauche de l'adresse.

layerling ne peut pas lire les fichiers WOFF2 (il existe presque toujours une version TTF ou OTF), les collections de polices (`.ttc`, plusieurs polices dans un seul fichier) ou les polices emoji de couleur. Des très grandes polices, layerling prend 8 000 caractères, d'abord les plus courants de la langue pour laquelle la police est faite : ceux de GB2312 d'une police de chinois simplifié, ceux de Big5 d'une police de chinois traditionnel, les kanji d'une police japonaise. Une police faite pour les deux écritures chinoises suit la langue du navigateur. Une police variable est lue avec son réglage par défaut, généralement le poids normal.

Certaines polices, scriptes et variables surtout, dessinent une lettre à partir de traits qui se chevauchent. layerling les fusionne en un seul contour net lors de la lecture de la police, de sorte que le corps reste imprimable. Ces lettres sont alors constituées de pièces droites très courtes au lieu de courbes ; ça ne se voit pas.

### Où les polices sont conservées

Votre propre police reste **dans ce navigateur sur cet ordinateur**. Un autre navigateur ou un autre ordinateur ne le connaît pas jusqu'à ce que vous l'y ajoutiez également. La suppression des données du site du navigateur efface également les polices. Dans la fenêtre {{ui:font.title}}, le bac supprime une police du navigateur. Vos designs n’y perdent rien, comme le montre la section suivante.

### Transmettre des designs avec votre propre police

Un design ne stocke **pas le fichier de police**, uniquement les contours de A à Z et de a à z, sur lesquels ses lettres sont dimensionnées et espacées, et des autres caractères utilisés par ses textes, ceux des étapes précédentes de l'historique inclus. Si un texte dit "Noël 2", les lettres latines, ë et 2 voyagent avec. Cela vaut pour toutes les manières dont un design est enregistré : dans le navigateur, sur votre propre serveur, sous forme de fichier `.lyl` et dans {{ui:myShapes.title}}.

Donc:

- **Le design s'ouvre correctement n'importe où**, également sur un ordinateur sans la police. Les textes se ressemblent et peuvent être déplacés, tournés, mis à l'échelle et arrondis.
- **Les nouvelles lettres ont besoin de la police.** Si quelqu'un sans la police tape une lettre que le design n'a pas apportée, layerling utilise Sans. Sous {{ui:prop.font}}, la police est alors marquée {{ui:font.fromDesign}}. L'ajout du fichier de police ramène chaque lettre.
- **Les exportations contiennent uniquement la géométrie.** STL, 3MF, OBJ, STEP et SVG contiennent des corps et des contours, pas de police.
- **Les anciennes versions de layerling** ne connaissent pas encore leurs propres polices et dessinent de tels textes en multilingue.

**Licences :** Les polices sont protégées par le droit d'auteur et leur licence indique ce que vous pouvez en faire. Les contours des lettres intégrés sont ce que les fichiers PDF retirent d'une police, et la plupart des licences le permettent. Un design emporte toujours A à Z et a à z, alors qu'un PDF ne garde en général que les lettres utilisées. Certaines polices commerciales interdisent cependant de transmettre même des lettres simples. Avant de transmettre ou de publier un design avec votre propre police, vérifiez la licence de la police. Les polices gratuites telles que celles de Google Fonts (pour la plupart sous licence SIL Open Font) peuvent être transmises sans souci. Pour une pièce imprimée ou un STL exporté, cela n'a pas d'importance : ils ne contiennent plus de police, seulement de la géométrie.

## En relief ou gravé

- **En relief :** Placez le texte sur la surface et regroupez-le avec le corps. Cela se développe comme un soulagement.
- **Gravé :** Basculez le texte sur {{ui:inspector.hole}}, laissez-le pénétrer un peu dans la surface et regroupez-le avec le corps. Les lettres sont ensuite gravées.

Pour lettrage sur une face latérale, placez d'abord le plan de travail sur cette face, voir [Vue et plan de travail](chapter:view-and-workplane).

## Pochoirs : des ponts pour le centre des lettres

Découpées à travers une plaque, les lettres comme O, A et B perdent leur centre : il reste libre dans la lettre et tombe. {{ui:stencilBridges.title}} le retient à la plaque par de petits ponts, comme sur un pochoir.

![Un pochoir : de petits ponts retiennent le centre des lettres B, O et A.](shot:stencil)

1. Basculez le texte sur {{ui:inspector.hole}}, faites-lui traverser la plaque et sélectionnez les deux, regroupés ou non.
2. Cliquez sur {{ui:stencilBridges.title}} dans le groupe {{ui:editor.section.splitShape}} du ruban, faites un clic droit sur la sélection ou trouvez-le avec [[Ctrl]]+[[K]]. Les ponts apparaissent en orange là où ils seront.
3. Réglez {{ui:stencilBridges.width}} et {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} commence à l'épaisseur de la plaque ; des ponts plus bas se placent au ras du dessous, au milieu ou au ras du dessus de la plaque, selon {{ui:stencilBridges.position}}. Sur un pochoir pour peinture en bombe, des ponts en haut laissent passer la peinture dessous.
4. {{ui:stencilBridges.apply}} regroupe les ponts avec la plaque.

Chaque pont est une boîte ordinaire : ouvrez le groupe pour en déplacer un, en supprimer un ou ajouter le vôtre. Si vous modifiez le texte plus tard, sélectionnez le groupe et cliquez à nouveau sur {{ui:stencilBridges.title}} ; de nouveaux ponts remplacent les anciens. Un texte seulement gravé, qui ne traverse pas, ne reçoit aucun pont, car rien ne tombe. Pour un laser ou un traceur, les exports DXF et SVG ajoutent les mêmes ponts, voir [Fichiers, sauvegarde et partage](chapter:files-and-saving).

## Contour, silhouette et plus large

Un texte n'a pas besoin d'être construit sous forme de lettres remplies. {{ui:prop.textFill}} dans les propriétés propose le même choix que Tinkercad :

- **{{ui:prop.textFill.filled}} :** les lettres telles quelles.
- **{{ui:prop.textFill.outline}} :** une ligne le long du contour des lettres, moitié à l'intérieur et moitié à l'extérieur.
- **{{ui:prop.textFill.outer}} :** une ligne autour de l'extérieur des lettres.
- **{{ui:prop.textFill.inner}} :** une ligne à l'intérieur des lettres.
- **{{ui:prop.sketchFill.grow}} :** les lettres remplies, plus épaisses de la largeur de la ligne tout autour ; les lettres qui se touchent se rejoignent en un seul morceau.
- **{{ui:prop.sketchFill.shrink}} :** les lettres remplies, plus fines de la largeur de la ligne tout autour, par exemple comme jeu pour une incrustation.

Avec tout autre choix que {{ui:prop.textFill.filled}}, deux paramètres apparaissent juste sous la liste : {{ui:prop.sketchLineWidth}} définit l'épaisseur de la ligne, ou de combien les lettres s'élargissent ou se rétrécissent, {{ui:sketch.strokeJoin}} la manière dont elle contourne les coins ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} ou {{ui:sketch.strokeJoin.miter}}). En dessous, {{ui:prop.sketchSilhouette}} laisse de côté les trous de O, A ou e.

Avec une ligne à l'extérieur, une ligne centrée ou {{ui:prop.sketchFill.grow}}, la case du texte s'agrandit, tandis que les lettres gardent leur taille. Si {{ui:prop.sketchFill.shrink}} ne laisse rien des lettres, un avertissement sous {{ui:prop.textFill}} l'indique ; un tel texte vide ne coupe rien et est omis à l'export. {{ui:prop.bevel}} et {{ui:prop.segments}} existent uniquement pour les lettres remplies.

## Couches et badges nominatifs

Un badge pour une impression multicolore est un texte en couches : les lettres en haut, en dessous le même texte un peu plus large dans une deuxième couleur, en bas une plaque sans trous dans une troisième. layerling le fait en un clic :

- **Un nouveau badge nominatif :** choisissez {{ui:shape.nameTag}} dans la bibliothèque de formes et placez-le. Il est écrit « Nom » en lettres blanches sur un bord rouge et une plaque sombre.
- **À partir d'un texte :** sélectionnez le texte et cliquez sur {{ui:nameTag.makeLayers}} en haut de ses paramètres.

Tous les paramètres du tag sont dans la fiche {{ui:nameTag.title}}, en haut des paramètres :

- **{{ui:prop.text}}** et **{{ui:prop.font}}**, vos propres polices également. Le tag grandit avec les mots.
- **{{ui:nameTag.letterSize}} :** hauteur des lettres majuscules, en mm. Toutes les couches suivent et restent alignées. Le curseur va jusqu'à 60 mm ; des lettres plus grandes, jusqu'à 400 mm, peuvent être saisies au clavier.
- **{{ui:iconTag.iconWidth}} :** largeur de la pièce finie à son endroit le plus large, sans la patte du porte-clés, en mm. Les lettres grandissent ou rétrécissent en conséquence ; la largeur supplémentaire d'une couche ne change pas les lettres. Ce champ n'existe pas pour un texte courbé, étiré ou écrit de haut en bas. Une ligne plus bas sur la carte indique {{ui:iconTag.finishedSize}}, patte comprise.
- **{{ui:nameTag.logo}}:** un logo d'entreprise ou de club à côté des lettres, par exemple pour un badge. Cliquez sur {{ui:nameTag.logoAdd}} et choisissez un fichier SVG, PNG ou JPG ; une image est vectorisée comme pour le badge d'icône. {{ui:nameTag.logoPlace}} le place {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} ou {{ui:nameTag.logoPlace.top}} des lettres, {{ui:nameTag.logoSize}} fixe son plus grand côté en mm. Le logo est imprimé d'une seule couleur, a sa propre ligne sous les lettres dans {{ui:nameTag.layers}} et la même hauteur que celles-ci ; les couches du dessous contournent lettres et logo ensemble, et la largeur finie compte le logo. Texte droit seulement, ni vertical ni courbe.
- **{{ui:prop.textVertical}} :** met le badge debout avec les lettres l'une sous l'autre, toutes les couches avec.
- **{{ui:nameTag.twoLines}}:** coupe le nom au premier espace et place les mots l'un sous l'autre, chaque ligne centrée. Les lettres gardent leur taille ; un nom d'un seul mot reste sur une ligne. Pas pour le texte debout ou courbe.
- **{{ui:nameTag.plate}}:** fait de chaque couche sous les lettres un rectangle autour de tout le texte et du logo, au lieu de suivre le contour des lettres. La largeur en plus d'une couche fixe la marge et arrondit les coins. Texte droit uniquement.
- **{{ui:nameTag.cable}}:** un canal sous la plaque, pour l'enfoncer sur un câble (USB, réseau) et qu'elle y reste comme repère de câble (Discussion #2887). {{ui:nameTag.cableDiameter}} est celui du câble, mesuré au pied à coulisse ; le jeu de l'imprimante s'y ajoute. {{ui:nameTag.cableGrip}} dit de combien l'ouverture du dessous est plus étroite que le câble : plus serre davantage, mais s'enfonce plus difficilement. Le canal court sur toute la longueur sous le milieu des lettres, avec une pointe à 45° en haut, si bien que la plaque s'imprime lettres vers le haut sans supports ; la couche du bas est faite aussi épaisse que le canal l'exige, et la ligne sous le diamètre donne l'épaisseur et la largeur de l'ouverture. Texte droit seulement, et pas avec un texte au dos.
- **{{ui:nameTag.layers}} :** une ligne par couche, de haut en bas. Chaque ligne a la couleur (cliquez sur le carré coloré), la largeur de la couche par rapport aux lettres, sa hauteur et {{ui:nameTag.noHoles}}, qui remplit les trous des lettres telles que O et A. {{ui:nameTag.corners}} définit la façon dont une couche plus large contourne les coins des lettres : {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} ou {{ui:nameTag.corner.miter}}. La rangée du haut représente les lettres elles-mêmes. **+** ajoute une couche en bas, **–** supprime la couche inférieure. Un badge comporte de deux à six couches. Le carré coloré ouvre les couleurs de base sous sa ligne ; {{ui:inspector.custom}} y est le sélecteur de couleurs du navigateur.
- **{{ui:nameTag.keyring}} :** donne à la couche inférieure une languette droite avec une extrémité ronde et un trou pour un porte-clés ; la languette grandit avec le trou. Un trou de 3 mm, par défaut, crée une languette de 6,5 mm de large qui dépasse de 6,75 mm, le bord du trou étant à 2 mm du bord de la couche inférieure. Choisissez le {{ui:nameTag.keyringDiameter}} et le {{ui:nameTag.keyringSide}} : {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} ou {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} retire le trou du badge et pose à côté une {{ui:nameTag.keyringTab}} à part, de la couleur et de la hauteur de la couche inférieure : une forme ordinaire que vous déplacez et tournez avec ses poignées là où le badge en a besoin. Une fois en place, {{ui:nameTag.keyringTabFix}} dans ses propriétés en fait une partie du badge le plus proche, juste là où elle est : le trou traverse chaque couche qu'il atteint, l'oreille rejoint la couche inférieure, et les deux restent à ce coin des lettres quand les mots ou la taille changent. {{ui:nameTag.side.free}} ressort la languette là où elle était, pour la déplacer de nouveau. Le trou traverse chaque couche qu'il touche et la languette se déplace lorsque vous modifiez les mots, la taille des lettres ou la police. {{ui:nameTag.keyringAlong}} déplace la languette vers le haut ou le bas le long de son côté (en haut : vers la gauche ou la droite), jusqu'à l'endroit où elle quitterait le côté ; 0 est le milieu. C'est utile quand le milieu du côté tombe sur un vide, comme à côté d'un J : placez la languette là où la lettre dépasse. {{ui:nameTag.keyring2}} ajoute une seconde patte percée sur un autre côté pour suspendre le badge par les deux extrémités ; elle commence sur le côté opposé et dispose de ses propres {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} et {{ui:nameTag.keyringAlong}}. Les deux pattes peuvent aussi partager un côté, par exemple le haut : choisissez le même {{ui:nameTag.keyringSide}} pour le second trou, la première patte passe au début du côté et la seconde à sa fin, et le badge pend droit ; les curseurs {{ui:nameTag.keyringAlong}} s'arrêtent alors là où les deux pattes se toucheraient.
- **{{ui:nameTag.letterEdge}} :** arrondit ou chanfreine le bord supérieur des lettres sur la couche supérieure, de la même manière qu'un badge imprimé est terminé : {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ou {{ui:nameTag.edge.chamfer}}, avec le {{ui:nameTag.letterEdgeSize}} (0,4 mm pour commencer, au plus aussi haut que la couche, jusqu'à 5 mm). Cela fonctionne pour chaque police, sur un texte de 40 caractères au plus. Le bord fait partie du maillage des lettres, donc l'outil d'arêtes prend un tel texte comme maillage, ce qui pour un texte aussi fin est lourd ; choisissez plutôt le bord ici. Dans un fichier STEP, il est fait de petites faces planes.
- **{{ui:nameTag.flush}} :** enfonce les lettres et le bord dans la couche du bas, de sorte que toutes les couleurs finissent sur une même face plane ; imprimez le badge face contre le plateau. La couche du bas est le support : sa hauteur est l'épaisseur de tout le badge. {{ui:nameTag.flushDepth}} règle la profondeur des couches au-dessus, toutes ensemble, 0,8 mm au départ, assez pour la plupart des PLA ; un filament plus translucide (PETG, certains blancs) demande plus, alors imprimez un test. Tant que l'option est active, les hauteurs des couches du haut sont grisées.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}} :** le sélecteur en haut de la carte. {{ui:tagBack.back}} met du texte sous le badge nominatif, par exemple un numéro de téléphone ou une adresse e-mail pour un trousseau perdu : Entrée commence une nouvelle ligne, les lignes sont centrées, et {{ui:tagBack.size}}, {{ui:tagBack.depth}} et {{ui:tagBack.fill}} règlent son aspect. Les lettres sont enfoncées dans la couche du bas, en miroir pour se lire à l'endroit quand on retourne la pièce sur le côté ; choisir {{ui:tagBack.back}} montre la pièce retournée à sa place, le plateau et la vue restant tels quels. Avec {{ui:tagBack.fill}}, une pièce à part de cette couleur les remplit à ras ; dans un 3MF, c'est une pièce et une couleur à part. Une ligne seule reste exactement au milieu ; deux lignes ou plus qui n'y tiennent pas sont déplacées vers le haut ou vers le bas. Si cela ne suffit pas, les lettres rapetissent, jusqu'à 2,5 mm, et la carte indique la hauteur ; {{ui:tagBack.size}} est alors un maximum. Seul ce qui ne tient pas même à 2,5 mm est coupé à 1 mm du bord, et la carte le signale. Avec {{ui:tagBack.font}}, le verso peut avoir sa propre police ; sur un badge nominatif, il prend celle du badge tant que vous n'en choisissez pas une autre ({{ui:tagBack.fontSame}} est le premier choix). Une police simple au dos aide quand une écriture cursive rend une adresse e-mail trop large. Le texte courbé n'a pas de verso.

![Un badge nominatif avec le nom sur deux lignes sur une plaque rectangulaire, et à côté les réglages de la carte Badge nominatif.](shot:name-tag-plate)

![Un badge nominatif vu de dos : le côté Verso de la carte avec un numéro de téléphone et une adresse e-mail, le texte est creusé dans le dessous.](shot:name-tag-back)

![Un badge nominatif retourné : le canal pour le câble court sur toute la longueur du dessous ; l'interrupteur Passe-câble et le diamètre du câble sont dans la carte à droite.](shot:name-tag-cable)

Chaque changement apparaît en même temps. Le badge est un lot : il se déplace d'un seul bloc et chaque couche reste un corps qui lui est propre dans sa propre couleur, comme un trancheur en a besoin pour une impression multicolore. Pour arrondir ou biseauter les bords d'une couche, cliquez sur {{ui:group.editBundle}} et sélectionnez la couche, voir [Casser les bords et creuser des corps](chapter:edges-and-hollowing).

### Plusieurs tags de nom à la fois

Tapez les noms dans {{ui:textLayers.names}}, un par ligne, jusqu'à cent. Le bouton ci-dessous indique le nombre de badges à créer, par exemple "Créer 12 badges nominatifs". Chaque badge a les mêmes couches, la même taille de lettre et le même trou pour le porte-clés et est un objet à part entière ; ils sont disposés en rangées sous le premier, espacés de 5 mm. Un texte brut contient également la liste de noms, plus bas dans ses paramètres.

## Badges d'icône

Un badge d'icône est le même badge avec une icône SVG au lieu de lettres : un cœur, un nuage, le logo d'un club. L'icône en haut, en dessous le même contour un peu plus large dans une seconde couleur, en bas une plaque sans trous.

![Un badge d'icône : un cœur en haut, un bord plus large dans une seconde couleur et la plaque avec un trou pour porte-clés.](shot:icon-tag)

- **Un nouveau badge d'icône :** choisissez {{ui:shape.iconTag}} dans la bibliothèque de formes. Une petite fenêtre s'ouvre : cliquez sur {{ui:iconTag.browse}}, choisissez un fichier SVG, vérifiez l'image, tapez la {{ui:iconTag.width}} du badge (au point le plus large, sans la languette : l'icône en est déduite) et cliquez sur {{ui:iconTag.ok}}. Le badge se trouve au milieu du plateau, dans les mêmes couches qu'un nouveau badge nominatif.
- **À partir d'un corps d'esquisse :** un SVG importé ou une esquisse que vous avez dessinée a {{ui:nameTag.makeLayers}} en haut de ses paramètres.

La carte {{ui:iconTag.title}} en haut des paramètres contient :

- **{{ui:iconTag.replace}} :** place l'icône d'un autre fichier (SVG, PNG ou JPG) sur le badge ; les couches et la largeur restent telles quelles.
- **{{ui:iconTag.iconWidth}} :** la largeur de la pièce terminée à son endroit le plus large, sans la patte du porte-clés, en mm. L'icône et les couches au-dessus de celle du bas suivent et restent alignées ; une couche plus large rend l'icône plus petite, pas la pièce plus large.
- **{{ui:nameTag.layers}} :** les lignes comme sur un badge nominatif - couleur, de combien plus large, {{ui:nameTag.corners}}, hauteur et {{ui:nameTag.noHoles}}, **+** et **–**, deux à six couches. La rangée du haut est l'icône elle-même.
- **{{ui:nameTag.flush}}** et **{{ui:nameTag.flushDepth}} :** comme sur un badge nominatif : l'icône et le bord s'enfoncent dans la couche du bas, et toutes les couleurs finissent sur une même face plane.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}} :** comme sur un badge nominatif : du texte au dos, par exemple un numéro de téléphone.
- **{{ui:nameTag.keyring}} :** comme sur un badge nominatif : un trou pour porte-clés à travers chaque couche, avec une patte à extrémité arrondie sur la couche inférieure, au-delà de l'icône. {{ui:nameTag.keyringDiameter}} et {{ui:nameTag.keyringSide}} déterminent sa taille et son emplacement. {{ui:nameTag.side.free}} donne une languette à part, comme sur un badge nominatif. La patte est calculée pour épouser le contour de l'icône ; pour une icône très découpée, vérifiez où elle touche le plateau. {{ui:nameTag.keyringAlong}} déplace la languette le long de son côté, comme sur le badge nominatif.
- **{{ui:iconTag.count}} :** combien de badges vous souhaitez, de 1 à 100. {{ui:iconTag.fill}} le calcule à partir du plateau de l'imprimante choisie dans les paramètres, pour une plaque complète de petits logos. Le bouton en dessous les génère, espacés de 5 mm, répartis au milieu du plateau ; le premier est le badge d'origine.

Le fichier SVG nécessite des contours fermés ; un dessin composé uniquement de lignes ouvertes ne peut pas former un badge. Un corps d'esquisse dont le remplissage est une ligne le conserve : la surface de cette ligne devient l'icône.

**Une image (PNG ou JPG)** est vectorisée en contour, et l'aperçu affiche ce contour. Sous {{ui:iconTag.part}}, vous choisissez si c'est la partie {{ui:iconTag.part.dark}} ou {{ui:iconTag.part.light}} qui devient l'icône ; au départ, il s'agit de la partie qui n'est pas l'arrière-plan. Sur un fond transparent, il existe un troisième choix, {{ui:iconTag.part.whole}} : tout ce qui n'est pas transparent, quelle que soit la couleur, en une seule forme pleine sans les lignes intérieures. Si l'image n'a aucune transparence, ce choix est grisé. Les pixels transparents ne font jamais partie de l'icône. Un fichier SVG ne contenant qu'une seule image (comme lorsqu'Inkscape enregistre un bitmap importé) est vectorisé de la même manière. Le contour suit les pixels, de sorte qu'une petite image aura des bords crénelés : les images de quelques centaines de pixels ou plus donnent les meilleurs résultats. {{ui:iconTag.replace}} ouvre la même fenêtre avec l'image, où vous choisissez aussi la partie ; un SVG dessiné est placé aussitôt sur le badge.

## Codes QR

Un code QR transforme un texte ou une adresse web en un motif que lit l'appareil photo d'un téléphone : un lien vers votre boutique sur une enseigne, le nom du Wi-Fi sur un sous-verre, un numéro de téléphone sur un porte-clés.

Choisissez {{ui:shape.qrCode}} dans la bibliothèque de formes. Une fenêtre s'ouvre ; le curseur est déjà dans le champ de texte :

- **{{ui:qrCode.text}} :** ce que dit le code. Entrée crée le code, Maj+Entrée commence une nouvelle ligne. Sous le champ, vous voyez la place utilisée ; les lettres accentuées et autres caractères spéciaux prennent deux octets. Quand le texte est trop long, le champ le dit.
- **{{ui:qrCode.errorCorrection}} :** L, M, Q ou H. Un niveau plus élevé reste lisible quand une partie du code est sale ou rayée (L environ 7 %, M 15 %, Q 25 %, H 30 %), mais demande plus de modules pour le même texte, chaque module devient donc plus petit. M est choisi au départ.
- **{{ui:qrCode.style}} :** {{ui:qrCode.style.code}} construit le code seul, haut de 4 mm. {{ui:qrCode.style.raised}} le pose à 1 mm de haut sur une plaque blanche de 3 mm, en lot de deux couleurs, pour qu'une impression multicolore imprime le code foncé et la plaque claire. {{ui:qrCode.style.engraved}} grave le code à 1 mm de profondeur dans la plaque.
- **{{ui:qrCode.sizeBy}} :** saisissez la {{ui:qrCode.sizeBy.width}} du code entier (40 mm au départ) ou la taille d'un module ; l'autre valeur s'affiche dessous. Les modules de moins de 0,8 mm reçoivent un avertissement. C'est une règle empirique pour une buse de 0,4 mm, pas une garantie : imprimante, matériau, couleurs et téléphone jouent tous un rôle.
- **{{ui:qrCode.quietZone}} :** les lecteurs ont besoin d'une marge vide de quatre modules autour du code. Sur une plaque, la marge fait partie de la plaque ; ne la désactivez que si la plaque repose sur une surface claire plus grande. Le code seul n'a pas de marge à lui : laissez la place libre autour.
- **Hauteurs :** la hauteur du code, ou sur une plaque la hauteur du code ou la profondeur de gravure, et l'épaisseur de la plaque.

![La fenêtre Code QR : l'adresse saisie, le code terminé en dessous et le niveau de correction d'erreurs.](shot:qr-code)

Pour un code Wi-Fi qui permet aux invités de rejoindre le réseau en le scannant, saisissez le réseau dans {{ui:qrCode.text}} ainsi : `WIFI:T:WPA;S:name;P:password;;`, avec le nom du réseau après S: et son mot de passe après P:. WPA vaut aussi pour WPA2 et WPA3 ; pour un réseau ouvert, écrivez `T:nopass` et omettez la partie P:. Si le nom ou le mot de passe contient `\`, `;`, `,`, `:` ou `"`, placez une barre oblique inverse devant ce caractère.

L'aperçu montre le code tel qu'il sera construit. {{ui:qrCode.ok}} le place au milieu du plateau.

Le code est un corps comme un autre : déplacez-le, tournez-le, redimensionnez-le (gardez la largeur et la profondeur égales, sinon le code est déformé), groupez-le, ou faites-en un trou et groupez-le dans une pièce à vous pour l'y graver. Le redimensionner redimensionne tout le code ; chaque module reste carré.

La carte {{ui:qrCode.title}} en haut de ses réglages contient le texte. Modifiez-le et cliquez sur {{ui:qrCode.regenerate}} : le code est reconstruit là où il est et aussi large qu'il l'est maintenant. Correction d'erreur, zone de silence et construction restent telles qu'elles ont été choisies ; pour d'autres choix, créez un nouveau code depuis la bibliothèque.

Scannez le code avec votre téléphone avant de l'imprimer, puis encore une fois après. Le foncé sur clair se lit le mieux ; un code clair sur une plaque foncée n'est pas lu par tous les téléphones.

## Lettres lumineuses

Avec {{ui:shape.lightLetters}}, vous créez les pièces d'une enseigne lumineuse : le nom d'une boutique, OUVERT pour le café, le prénom d'un enfant au-dessus du lit. Chaque lettre devient un boîtier, creux à l'intérieur avec de la place pour un ruban LED, et un couvercle clair qui se pose devant.

Choisissez {{ui:shape.lightLetters}} dans la bibliothèque de formes, saisissez vos mots sous {{ui:lightLetters.text}} et choisissez une police. Vos propres polices marchent aussi, et Entrée commence une nouvelle ligne. L'image montre l'enseigne allumée : les points sont les LED, les ouvertures entre les lettres laissent passer le câble, et les traits trop étroits pour votre ruban deviennent rouges. Une remarque en dessous nomme ces lettres et indique à partir de quelle hauteur le ruban passe partout.

![La fenêtre des lettres lumineuses : le mot saisi, et l'enseigne allumée sur l'image avec le trajet de son ruban LED.](shot:light-letters)

À la place d'un texte, vous pouvez prendre un {{ui:lightLetters.source.outline}} : sélectionnez d'abord un corps plat, par exemple un cœur, une esquisse ou un logo importé, puis cliquez sur {{ui:lightLetters.useSelection}}, ou choisissez un fichier SVG.

- **{{ui:lightLetters.depth}} :** quand les LED sont trop près du couvercle, on les voit comme des points séparés. En règle générale, le couvercle doit être au moins aussi loin des LED qu'elles le sont les unes des autres : environ 17 mm pour 60 LED par mètre, 8 mm pour 120. Les rubans COB n'ont pas de points visibles et peuvent être plus près. La remarque sous l'image fait le calcul pour votre enseigne.
- **{{ui:lightLetters.section.cover}} :** {{ui:lightLetters.cover.on}}, sa tranche s'illumine aussi ; {{ui:lightLetters.cover.in}}, il est à fleur, avec un cadre foncé. Imprimez-le en filament blanc ou translucide, de 1 à 2 mm d'épaisseur. {{ui:lightLetters.cover.fused}} est fait pour les imprimantes à plusieurs couleurs : le couvercle et la paroi ne forment qu'une pièce, et le fond avec le ruban s'enfonce par l'arrière.
- **{{ui:lightLetters.clearance}}** et **{{ui:lightLetters.grip}} :** le jeu part de celui de votre imprimante dès que vous l'avez mesuré avec le [test d'ajustement](chapter:printing). De petites nervures sur le couvercle le tiennent sans colle. Imprimez d'abord une seule lettre : si le couvercle force, donnez-lui plus de jeu ; s'il bouge, plus de serrage.
- **{{ui:lightLetters.section.strip}} :** choisissez sa largeur ; la plupart des rubans font 8 ou 10 mm. À plat, il éclaire directement le couvercle, mais un ruban ordinaire ne se plie pas sur le côté : coupez-le donc à ses repères dans les courbes. {{ui:lightLetters.stripPlace.wall}}, il suit chaque courbe et passe dans des lettres plus fines. Une rainure ou des rails bas peuvent montrer où il va. Dans une forme large comme un cœur, il passe en plusieurs rangées.
- **{{ui:lightLetters.section.mounting}} :** un trou pour le câble dans la première lettre ou dans chacune, des ouvertures d'une lettre à l'autre, et des trous de vis ou des trous de serrure dans le fond. Sous {{ui:lightLetters.base}}, vous reliez les lettres par une barre derrière elles, par une plaque qui suit leur contour ou par un rectangle ; sinon, chaque lettre est un corps à part, ce qui convient aux enseignes plus grandes que le plateau d'impression.
- **Vos propres emplacements :** les points bleus dans l'image sont le trou du câble et les trous de fixation. Faites-en glisser un là où vous le voulez, ou sélectionnez-le et utilisez les touches fléchées. Un trou du câble placé sur une paroi traverse cette paroi : le câble peut ainsi sortir sur le côté ou par le bas. {{ui:lightLetters.addCable}} et {{ui:lightLetters.addMount}} en ajoutent un, un double-clic en enlève un, et {{ui:lightLetters.placesReset}} laisse de nouveau le programme choisir les emplacements.
- **{{ui:lightLetters.section.stand}} :** pour une enseigne posée sur une étagère ou un comptoir. {{ui:lightLetters.stand.each}} vous laisse disposer les lettres librement, {{ui:lightLetters.stand.linked}} s'emboîtent par les côtés avec des queues d'aronde, et {{ui:lightLetters.stand.whole}} porte le mot entier. Les lettres se glissent par l'arrière sur une queue d'aronde, avec le même jeu que les couvercles. Le socle est creux : le câble descend par le pied de la lettre et sort par une encoche dans le bord inférieur. Avec {{ui:lightLetters.standScrews}}, il reçoit des trous pour le fixer sur une planche. La petite image le montre vu de dessus ; là aussi, vous faites glisser les points.
- **{{ui:lightLetters.layout}} :** {{ui:lightLetters.layout.print}} met chaque pièce à plat, prête pour le trancheur. {{ui:lightLetters.layout.assembled}} montre l'enseigne finie.

{{ui:lightLetters.ok}} construit les pièces sous forme de corps CAD exacts, réunis dans un lot. Dans un fichier 3MF ou STEP, ce sont des corps séparés, les boîtiers foncés et les couvercles clairs. L'enseigne garde ses réglages : {{ui:lightLetters.edit}} dans ses propriétés rouvre la fenêtre et recrée l'enseigne là où elle se trouve.

Quelques conseils pour le montage : un boîtier foncé ou noir garde la lumière à l'intérieur, et c'est un ruban blanc sous un couvercle blanc qui éclaire le plus. Essayez d'abord le ruban, puis posez-le avant d'enfoncer les couvercles. N'utilisez que des rubans à très basse tension (5, 12 ou 24 V) avec une alimentation adaptée, jamais la tension du secteur dans un boîtier imprimé. Le PLA ramollit vers 55 °C ; pour des rubans puissants, une vitrine chaude ou l'extérieur, mieux vaut du PETG ou de l'ASA.

## Support pour tube LED

{{ui:shape.tubeHolder}} ouvre la même fenêtre pour une enseigne sans couvercle : une rainure ouverte dans laquelle on enfonce un tube LED, le tube souple en silicone vendu sous le nom de néon flex. {{ui:lightLetters.form}} passe de l'un à l'autre, si bien que chaque mot peut se faire des deux façons.

Prenez un corps plat, un SVG ou un texte. Une ligne non fermée convient aussi : un SVG sans remplissage, ou une esquisse où {{ui:sketch.strokeOn}} est activé. {{ui:lightLetters.way}} décide si la rainure suit le bord de la forme ou le milieu de ses traits.

- **{{ui:lightLetters.tubeSize}}** et **{{ui:lightLetters.proud}} :** un tube de 12 mm de haut qui dépasse de 4 mm est enfoncé de 8 mm dans sa rainure.
- **{{ui:lightLetters.bend}}** et **{{ui:lightLetters.corners}} :** un tube trop courbé se plie et n'éclaire plus à cet endroit. La rainure s'arrondit pour lui, ou le tube est coupé dans l'angle. Là où rien n'y fait, l'image est rouge et la note en dessous indique à partir de quelle taille le tube passe.
- **{{ui:lightLetters.endRoom}}** et **{{ui:lightLetters.cutStep}} :** la fenêtre donne la liste des morceaux à couper, lettre par lettre. Un tube n'a pas de branches : là où des traits se rejoignent, un morceau continue et l'autre s'arrête à côté.
- **{{ui:lightLetters.tubeClearance}}** et **{{ui:lightLetters.grip}} :** imprimez d'abord un petit morceau et essayez-le avec votre tube ; il y a quelques dixièmes de millimètre de différence de l'un à l'autre.

Chaque morceau a besoin de ses propres fils. Ils sortent par les trous à ses extrémités et se raccordent derrière l'enseigne. Achetez d'abord le tube : sa description indique sa taille, son rayon de courbure et où il se coupe.

## Texte sur un arc de cercle

Le lettrage ne doit-il pas être droit mais suivre le bord d'une pièce de monnaie, d'un couvercle ou d'un anneau ? Pour cela il y a le paramètre {{ui:prop.textCurved}}.

![Le texte suit un cercle. Toutes les lettres se trouvent sur une ligne commune.](shot:curved-text)

Une fois allumé, le texte parcourt le cercle. Toutes les lettres reposent sur la même ligne de base, aussi uniformément qu'avec un texte normal. Il existe cinq paramètres :

- **{{ui:prop.textRadius}}** (5 à 5000 mm) : Le rayon du cercle sur lequel s'étend la ligne de base des lettres. Les lettres restent à leur place ; seule leur courbure change. Le curseur va jusqu'à 500 mm ; saisissez les valeurs plus grandes dans le champ.
- **{{ui:prop.textLetterWidth}}** (25 à 400 %) : La largeur de chaque lettre, en pour cent de sa propre largeur. Au-dessous de 100 les lettres s'affinent, au-dessus elles s'élargissent ; leur hauteur reste, et l'arc qu'elles occupent s'allonge ou se raccourcit avec elles. Par exemple pour une inscription haute et étroite sur une pièce. Sur un texte droit, {{ui:prop.textStretch}} le fait avec le cadre.
- **{{ui:prop.textFullCircle}} :** Ferme le cercle : les lettres sont réparties régulièrement sur tout le tour, de sorte que l'écart entre la dernière lettre et la première est le même qu'entre les autres. Par exemple pour un anneau de dates (« 1 2 3 … 31 »), un cadran ou une graduation. Si le texte contient des espaces, il y en a aussi une à la jonction. La jonction se trouve à l'opposé du milieu du texte ; faites pivoter le texte pour la déplacer. Les lettres gardent leur taille, seul un texte trop long pour le cercle rétrécit. Sans cette option, un texte occupe au plus 84 % du cercle. Pas avec {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}} :** Déplace le texte du haut du cercle vers le bas. Les lettres pointent alors la tête vers le centre.
- **{{ui:prop.textFlipped}} :** Retourne uniquement les lettres pour que vous puissiez les lire de l'autre côté. Le texte reste à sa place sur le cercle.

Tant que le texte est sélectionné, un fin cercle bleu montre le cercle sur lequel court la ligne de base, avec une petite croix au centre. Il aide à centrer le texte sur un objet rond et à trouver un rayon adapté. Il suit le rayon et n'est qu'une aide visuelle, jamais une partie du modèle.

**Le cadre entoure les lettres.** Sa taille et son milieu sont ceux du texte : les cotes, les poignées, l'alignement et la vérification du volume d'impression se rapportent à ce qui sera imprimé. Un texte qui ferme son cercle ({{ui:prop.textFullCircle}}) garde le centre du cercle comme milieu : centré avec un cylindre ou un anneau, il est concentrique. Quand vous tirez une poignée, le rayon et la taille des lettres grandissent ensemble, le texte n'est donc pas déformé. Le texte courbe des designs enregistrés auparavant s'ouvre avec ce cadre ; ses lettres restent où elles étaient. Tout autre texte courbe fait le tour d'un disque ou d'un anneau avec {{ui:inspector.textCentreOnCircle}} dans ses réglages : posez le texte sur le corps, cliquez, et le texte se déplace pour que son cercle soit centré sur ce corps.

> **Conseil :** En haut du cercle, les lettres se trouvent en dehors de la ligne de base ; avec {{ui:prop.textInward}}, ils se tiennent à l'intérieur et se dirigent vers le centre. Pour que le lettrage tienne sur un disque, le rayon plus la taille des lettres doivent être inférieurs au rayon du disque.

## Texte sur votre propre courbe

Le texte doit suivre une vague ou le contour d'une pièce plutôt qu'un cercle ? Activez {{ui:prop.textPath}} dans les réglages du texte. Le texte suit d'abord une vague douce. Cliquez sur {{ui:inspector.editTextPath}} ou double-cliquez sur le texte : la ligne s'ouvre dans la vue d'esquisse, avec les autres corps autour. Dessinez-la comme vous voulez, avec des droites, des arcs ou des courbes, puis terminez l'esquisse.

![Un texte qui suit sa propre ligne ondulée, vu de dessus, avec l'interrupteur Sur votre propre courbe activé dans les réglages.](shot:text-path)

- Il faut une seule ligne, ouverte ou fermée.
- Le texte est centré sur la ligne et se lit de gauche à droite. Sur une ligne fermée, il court à l'extérieur dans le sens des aiguilles d'une montre, son milieu en haut.
- **{{ui:prop.textPathUpright}} :** Les lettres restent droites au lieu de s'incliner avec la ligne.
- **{{ui:prop.textPathOtherSide}} :** Place le texte de l'autre côté de la ligne ; il court alors dans le sens inverse.
- Un texte trop long pour la ligne reçoit des lettres plus petites. Dans les virages serrés, des lettres peuvent se toucher ou se chevaucher ; une courbe plus large ou davantage de {{ui:prop.textSpacing}} aide.

La ligne reste en place quand vous changez les mots ou la taille des lettres. Elle n'est visible que tant que le texte est sélectionné et ne fait jamais partie du modèle.

## Braille

{{ui:shape.braille}} transforme votre texte en dômes de braille anglais conformes à la norme ISO 17049. Choisissez {{ui:braille.grade1}} (par défaut, lettre par lettre) ou {{ui:braille.grade2}} (abrégé anglais UEB, chargé à la demande) dans {{ui:braille.grade}}. Saisissez une ou plusieurs lignes dans {{ui:braille.text}} : les signes de majuscule, de chiffre, de lettre après les chiffres et la ponctuation sont générés automatiquement. Vous pouvez aussi coller directement des caractères braille Unicode à 6 points (`U+2800`–`U+283F`, `U+2800` étant une cellule vide) avec chaque choix, seuls ou mélangés à du texte ordinaire. Les motifs à 8 points (`U+2840`–`U+28FF`) et les autres caractères non pris en charge sont omis et signalés juste sous le champ. Un texte déjà en braille sous forme ASCII (BRF), tel que l'écrit un logiciel de transcription ou une police braille, se saisit avec {{ui:braille.gradeAscii}} : chaque caractère devient une cellule et rien n'est traduit.

![Une plaque braille : le texte en points sur une plaque support, avec le texte, le degré et la plaque support dans les réglages.](shot:braille)

Les réglages démarrent aux valeurs ISO 17049 : 1,5 mm de {{ui:braille.dotDiameter}}, 0,5 mm de {{ui:braille.dotHeight}}, 2,5 mm d’{{ui:braille.dotSpacing}}, 6,0 mm d’{{ui:braille.cellSpacing}} et 10,0 mm d’{{ui:braille.lineSpacing}}. Si une valeur sort de la plage ISO 17049, un discret rappel apparaît sans bloquer, et {{ui:braille.resetIso}} remet les cinq mesures à la norme.

Avec {{ui:braille.plate}} activée (par défaut), les points reposent sur une plaque plate (2 mm d’épaisseur, 3 mm de marge) à poser sur un modèle en dernière étape. Désactivez {{ui:braille.plate}} pour n’obtenir que les points posés sur le plan de travail, prêts à être fusionnés avec une surface.

Pour respecter la norme braille, les poignées de taille n’étirent jamais les points : avec {{ui:braille.plate}} activée, faire glisser ou saisir la largeur ou la profondeur modifie uniquement la plaque sur cet axe (jamais moins que la grille de points, les points restant centrés) et la poignée de hauteur modifie uniquement {{ui:braille.plateThickness}}. Modifier {{ui:braille.text}} conserve une taille de plaque personnalisée tant que les points y tiennent et l’agrandit si nécessaire ; modifier {{ui:braille.margin}} rétablit une bordure uniforme sur les quatre côtés. Sans {{ui:braille.plate}}, aucune poignée de taille n’est affichée. Jusqu’à 1200 points, le corps est un solide CAO exact à dômes sphériques : l’export STEP et les outils d’arêtes fonctionnent directement dessus.

> **Conseil :** Imprimez avec une buse de 0,4 mm en posant la plaque à plat, points vers le haut, pour obtenir les dômes les plus nets et agréables au toucher.
