---
title: "Schetsen: van omtrek naar lichaam"
summary: Teken een platte omtrek, rond de hoeken af of schuin ze af, en trek of draai er een lichaam van.
---

Niet alles laat zich uit basisvormen samenstellen. Voor onderdelen met een eigen contour, zoals een beugel, een tandprofiel of een vaas, teken je eerst de **omtrek** en maak je daar een lichaam van. Daar is de schetsmodus voor.

## Een schets beginnen

Schakel bovenaan over van {{ui:editor.modeGeometry}} naar {{ui:editor.modeSketch}}. In de groep {{ui:sketch.group.create}} van het lint staan drie knoppen naast elkaar voor wat de omtrek moet worden:

- **{{ui:sketch.extrude}}:** De omtrek wordt omhoog getrokken, als een koekjesvorm.
- **{{ui:sketch.revolve}}:** De omtrek wordt om een as gedraaid, als op een draaibank. Zo krijg je vazen, bekers, kegels en alles wat rond is.
- **{{ui:sketch.sweep}}:** De omtrek wordt langs een pad getrokken: een kabelgoot met een hoek, een leiding, een ring om een vorm. Zie hieronder Langs een pad trekken.

De editor toont dan een vel met een raster. Dat is je tekenvlak.

De schets ligt op het werkvlak. Wil je op een vlak van een lichaam tekenen, bijvoorbeeld voor een omtrek die hogerop moet beginnen, leg het werkvlak dan eerst met [[W]] op dat vlak (zie [Weergave en werkvlak](chapter:view-and-workplane)) en begin daarna de schets.

## Tekenen

Het lint in de schetsmodus is in gebieden verdeeld. Hieronder heeft elk gereedschap een eigen kaart: wat je doet, één stap per regel, en achter een pijl wat er daarna gebeurt. De toets rechts op een kaart kiest het gereedschap.

### Tekengereedschappen

::: icon=line {{ui:sketch.line}} | [[1]]
= Tekent rechte lijnen van punt naar punt.
Klik punten na elkaar aan.
Houd [[Shift]] ingedrukt om de nieuwe lijn in stappen van 15° vast te klikken, horizontaal en verticaal inbegrepen.
Een tik op [[X]] of [[Y]] houdt de lijn in plaats daarvan precies waterpas of loodrecht tot je klikt; een gestreepte lijn en een melding bovenaan laten het zien, en dezelfde toets nogmaals laat weer los.
Tijdens het tekenen zoomt het muiswiel. Houd [[Z]] ingedrukt terwijl je draait om in plaats daarvan de lijn iets langer of korter te maken: 0,01 mm per klik, samen met [[Shift]] 0,1 mm.
=> Lengte en hoek van de nieuwe lijn staan bij de aanwijzer.
Om in te typen hoe lang hij moet worden, zie [Lijnen met getallen](#lijnen-met-getallen).
> Een punt dat je klikt komt op het raster dat onder {{ui:inspector.snapGrid}} is ingesteld, tenzij het vastklikt op een hoek of een midden in de buurt. Met [[Shift]] ingedrukt gaat de stap van 15° voor: de lengte gaat nog steeds in rasterstappen, maar het eind kan tussen de rasterlijnen liggen.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Tekent een cirkelboog door drie punten.
Klik de twee uiteinden van de boog aan.
Klik een derde punt aan waar de boog doorheen loopt.
=> Tot die derde klik volgt een voorbeeld de aanwijzer; daarna noemt de melding de straal.
=> Een uiteinde dat je op een bestaand punt klikt sluit erop aan, zodat een boog een omtrek kan sluiten.
[[Esc]] laat de tot dan toe geklikte punten vallen; een tweede [[Esc]] gaat terug naar {{ui:sketch.select}}.
> Eenmaal getekend is de boog gewone geometrie van punten en krommen: verplaats, knip of wis hem zoals elke andere lijn.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Tekent Bézierkrommen met handvatten die je bij elk punt uittrekt.
Klik een punt en sleep in de richting waarin de lijn verder moet, zoals met het pengereedschap in Illustrator of Inkscape.
=> Hoe verder je sleept, hoe sterker hij buigt.
=> Het stuk naar het nieuwe punt buigt mee terwijl je sleept, zodat je ziet wat je krijgt.
=> Nadat je loslaat, buigt ook de gestreepte lijn naar de aanwijzer mee: die toont het volgende stuk zoals een klik het zou tekenen.
> Kom je van Tinkercad en wil je alleen punten klikken? Neem dan de {{ui:sketch.smooth}}.
> Het eerste stuk buigt aan zijn begin alleen als je ook bij het eerste punt sleept. Alleen geklikt vertrekt de lijn daar recht; om hem later te buigen selecteer je het punt met {{ui:sketch.select}} en sleep je aan zijn handgreep.
> Een punt dat je alleen klikt trekt niets: tussen twee geklikte punten blijft de lijn recht, zoals in Tinkercad. Zijn handgrepen worden toch getoond, zodat je hem later kunt buigen.
> Met {{ui:sketch.bezierSplit}} ([[8]]) ingeschakeld in de tekengroep krijgen nieuw gesleepte Bézier-punten meteen gesplitste grepen: tijdens het slepen trekken beide nog symmetrisch uit, daarna verstel je elke kant apart, en layerling onthoudt deze schakelaar.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Tekent een vloeiende kromme door de punten waarop je klikt.
Klik punten na elkaar aan.
=> Hij legt een vloeiende baan door de punten die je klikt.
> Aan de twee uiteinden van een open lijn loopt de kromme recht op het volgende punt af, dus het eerste en het laatste stuk buigen minder dan de andere. Om er een meer te buigen selecteer je zijn eindpunt met {{ui:sketch.select}} en sleep je aan zijn handgreep. In een gesloten omtrek buigen alle punten even sterk.
:::

::: Een lijn sluiten of beëindigen
Om de omtrek te sluiten klik je aan het eind het eerste punt weer aan.
Om de reeks lijnen te beëindigen zonder de omtrek te sluiten klik je met rechts zonder de aanwijzer te bewegen, of dubbelklik je op het laatste punt.
Ook [[Esc]] beëindigt de reeks, en het gereedschap blijft actief voor de volgende lijn; een tweede [[Esc]] gaat terug naar {{ui:sketch.select}}.
Schakel je midden in de reeks over op {{ui:sketch.line}}, {{ui:sketch.bezier}} of {{ui:sketch.smooth}}, dan gaat de lijn verder vanaf het laatste punt.
=> Een lichaam ontstaat alleen uit een **gesloten** omtrek.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Tekent uit de vrije hand lijnen die bewerkbare punten en krommen worden.
Teken met pen, vinger of muis, zoals op papier.
=> Als je loslaat wordt de lijn gewone punten: een hoek waar hij scherp afboog, gladde punten daartussen, maar zoveel als de vorm nodig heeft, zodat je elk punt daarna kunt verslepen.
Zoom in voor fijne details: hoe dichterbij je kijkt, hoe nauwer de lijn je hand volgt.
=> Een lijn die eindigt waar hij begon sluit tot een omtrek die een lichaam kan worden; een open lijn blijft een lijn, voor {{ui:sketch.stroke}} of als pad om langs te trekken.
Begin op lijnen of op een sjabloonafbeelding om een afbeelding met de hand over te trekken.
Begin of eindig een streek bij een open uiteinde om die lijn voort te zetten, zodat je een vorm in meerdere streken kunt tekenen.
> De streek houdt zich niet aan het raster, zodat hij je hand volgt. Een punt dat je daarna sleept klikt er wel op vast, tenzij {{ui:inspector.snapGrid}} uit staat.
:::

> Zolang er geen lijn wordt getekend, kiezen [[1]] tot en met [[5]] een tekengereedschap en schakelen [[6]] tot en met [[8]] {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} en {{ui:sketch.bezierSplit}} aan en uit; terwijl er een lijn wordt getekend, typen cijfers de lengte ervan (zie hieronder). Met {{ui:sketch.select}} en lijnen of punten geselecteerd veranderen [[1]] tot en met [[3]] die in plaats daarvan: [[1]] maakt lijnen recht en punten hoeken, [[2]] verandert lijnen in krommen en [[3]] maakt punten vloeiend. [[8]] koppelt de grepen van de geselecteerde vloeiende punten los. Zonder selectie kiezen ze het gereedschap zoals eerder.

> Terwijl een lijn, kromme of boog in aanbouw is, verplaatsen de pijltjestoetsen het volgende punt één rasterstap ([[Shift]] voor een grotere stap, [[Alt]] voor een fijne stap), met de gebruikelijke voorvertoning met lengte en hoek; [[Enter]] plaatst het punt daar, en zodra je de muis weer beweegt neemt de aanwijzer het over.

### Vormen

::: {{ui:sketch.addShape}}
= Plaatst een kant-en-klare vorm zoals een rechthoek, cirkel, veelhoek of ster.
Kies een kant-en-klare omtrek: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (een schijf met gaten), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, een {{ui:sketch.polygon}} of een {{ui:sketch.star}}.
Klik erop om hem met de aanwijzer mee te nemen en klik waar hij moet komen (staat {{ui:workspace.cruise}} uit, dan komt hij in de oorsprong van de schets; [[Esc]] annuleert), of sleep hem uit het menu naar de plek waar je hem wilt hebben. De nieuwe vorm blijft meteen geselecteerd.
Onderaan het menu stelt {{ui:sketch.polygonSides}} het aantal zijden van de veelhoek en het aantal punten van de ster in, en {{ui:sketch.starInner}} hoe diep de dalen van de ster naar het midden reiken (10 tot 90 procent van de buitenstraal).
=> Beide gelden voor de volgende vorm die je toevoegt.
=> Zoals elke schetsvorm zijn het daarna gewone hoekpunten, zodat je ze een voor een kunt verplaatsen, afronden of afschuinen.
> De rechthoek begint met de breedte en diepte die in de instellingen onder {{ui:workspace.shapeDefaults}} voor het blok staan, de cirkel en de ellips met de breedte van de cilinder daar; zonder eigen standaard, en bij de andere vormen, zijn ze 20 mm groot.
:::

::: {{ui:sketch.importSvg}}
= Importeert een SVG-bestand als schetslijnen en krommen op ware grootte.
Haal een SVG-bestand rechtstreeks vanuit de groep {{ui:sketch.group.draw}} als lijnen en Bézierkrommen de schets in — zowel gesloten omtrekken als open lijnen werken, op de maat uit het bestand. Geeft het bestand zijn paginagrootte in millimeters, centimeters, inches of punten (`width="14.9906mm"`), zoals exports uit CorelDRAW, Illustrator of Inkscape doen, dan krijg je precies die grootte, hoe fijn het eigen coördinatenraster van het bestand ook is; een bestand zonder zo'n grootte wordt gelezen met één eenheid als één millimeter.
Kies {{ui:sketch.importSvgConstruction}} om alle geïmporteerde lijnen in één stap als hulplijnen binnen te halen, meteen klaar als pad om langs te trekken.
=> De geïmporteerde lijnen blijven geselecteerd zodat je ze direct kunt verplaatsen, schalen of neerzetten, en [[Ctrl]]+[[Z]] maakt de hele import in één stap ongedaan.
:::

::: Overlappende omtrekken
Schuif twee gesloten omtrekken over elkaar.
=> Het blijven twee lichamen, die in de 3D-editor samensmelten; de overlap is geen gat.
=> Verplaatsen verbindt de lijnen niet waar ze elkaar kruisen, zodat je de vormen weer uit elkaar kunt trekken.
Teken je in plaats daarvan een lijn dwars over andere, dan zet layerling op elke kruising een punt.
> Een gat ontstaat alleen uit een omtrek die helemaal binnen een andere ligt.
:::

### Selecteren en aanpassen

::: icon=select {{ui:sketch.select}}
= Selecteert, verplaatst, schaalt en draait punten, lijnen en omtrekken.
Klik een punt of een lijn aan en sleep om het te verplaatsen.
Klik binnen een gesloten omtrek om de hele omtrek te selecteren; binnen een gat kiest hij het gat.
=> Je kunt hem meteen slepen of schalen.
Houd [[Shift]] ingedrukt en klik om een punt, een lijn of een gesloten omtrek aan de selectie toe te voegen of er weer uit te halen, zodat je er meerdere samen kunt verplaatsen.
Sleep een kader over een lege plek om alles erin te selecteren; houd [[Shift]] ingedrukt tijdens het slepen om aan de selectie toe te voegen.
Sleep een lijn om hem aan zijn twee uiteinden te verplaatsen, of de hele selectie als hij daar deel van is.
De pijltjestoetsen verplaatsen de selectie één rasterstap, met [[Shift]] erbij een grotere stap.
Houd [[Shift]] ingedrukt tijdens het slepen om de beweging op één as te houden.
Tik tijdens het slepen op [[X]] of [[Y]] om de verplaatsing op die as te houden tot je loslaat; dezelfde toets nogmaals maakt haar weer vrij.
Draai tijdens het slepen aan het muiswiel om het een stap verder in de sleeprichting te brengen; wat het wiel toevoegt, blijft tot je loslaat.
:::

::: Het kader rond de selectie
Sleep een hoekgreep om breedte en hoogte samen te veranderen; houd [[Shift]] ingedrukt om de verhoudingen te houden, en [[Alt]] om symmetrisch om het midden te schalen (combineerbaar met [[Shift]]).
Sleep een zijgreep om maar één richting te veranderen (met [[Alt]] symmetrisch om het midden).
Klik op het breedte- of hoogtelabel om een nieuwe maat in te typen, ook als som ("60+12,5") of in procenten ("150%").
Sleep de gebogen pijlen voorbij de hoeken om de hele selectie om haar midden te draaien.
=> Het getal boven de aanwijzer toont de hoek; met [[Shift]] ingedrukt gaat het in stappen van 15°.
=> Tijdens het draaien verschijnt een ring: met de aanwijzer erbinnen klikt de draaiing vast op 22,5°, erbuiten gaat ze in hele graden, wat het raster ook is.
[[R]] draait een hele gesloten omtrek bij elke druk 45°.
Draai aan het muiswiel terwijl je een greep vasthoudt om de selectie een stap groter of kleiner te maken, of een stap verder te draaien. Bij het draaien is een klik 0,1°, of 0,01° met [[Ctrl]], zodat ook fracties van een graad lukken.
:::

::: De balk boven de schets
{{ui:sketch.keepProportions}} houdt de verhoudingen zonder [[Shift]]: de hoeken en zijden rekken dan in beide richtingen gelijk, en een getypte breedte of hoogte verandert de andere ook.
=> layerling onthoudt de schakelaar.
De velden X en Y tonen waar het midden van de selectie ligt, in de eenheid van de werkruimte, vanaf de oorsprong van de schets. Typ een waarde om het daarheen te verplaatsen, bijvoorbeeld voor een gat precies 12 mm uit het midden. Y telt naar boven, zoals in de 3D-editor.
Met twee of meer omtrekken geselecteerd lijnt de balk ze uit: links, midden of rechts, en boven, midden of onder, op het kader om ze allemaal heen.
=> Elke omtrek beweegt als geheel en houdt zijn vorm; in beide richtingen gecentreerd worden twee cirkels een ring.
:::

::: Een omtrek vergrendelen | [[Ctrl]]+[[L]]
Klik op {{ui:sketch.lockOutline}} in de balk om de geselecteerde omtrek te vergrendelen, zoals een vergrendeld lichaam in de 3D-editor.
=> Hij kan niet meer verplaatst, geschaald, gedraaid of veranderd worden. Zijn lijnen worden bleker, zijn punten grijs, en de grepen van het kader worden grijs en reageren niet meer.
=> Lijnen kunnen nog steeds bij zijn hoeken beginnen.
=> Wanneer omtrekken worden uitgelijnd, blijft een vergrendelde omtrek waar hij is en lijnen de andere erop uit.
Om hem vrij te geven klik je op het hangslotje in zijn hoek terwijl hij geselecteerd is, of klik je op {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Voegt punten toe aan een lijn of verwijdert ze terwijl de omtrek gesloten blijft.
Klik op een stuk om een punt toe te voegen.
=> Het gereedschap blijft gekozen, zo voeg je meerdere punten na elkaar toe.
Met {{ui:sketch.select}} voegt een dubbelklik op een lijn daar ook een punt toe.
Klik op een punt om het weg te halen.
=> layerling verbindt zijn twee buren, zodat de omtrek gesloten blijft.
=> Bij een kruising, zoals waar een lijn een cirkel snijdt, worden de zijden die rechtdoor lopen verbonden: boog met boog, lijn met lijn, en de cirkel blijft rond.
:::

::: icon=erase {{ui:sketch.erase}}
= Verwijdert punten, lijnen of losse boogstukken waarop je klikt of waarover je sleept.
Klik op een punt of een lijn om het weg te halen.
Sleep een venster over meerdere om alles erbinnen weg te halen.
Met iets geselecteerd wist de knop de selectie.
Om alleen een stuk van een cirkel kwijt te raken, voor een afgeronde hoek bijvoorbeeld, klik je precies dat stuk boog tussen twee punten aan.
=> De rest blijft.
:::

::: Een gat dichten
Sleep het ene open uiteinde op het andere, bijvoorbeeld na het wissen van één zijde van een zeshoek.
=> Het klikt daar vast en de twee worden één punt, zodat de omtrek weer gesloten is.
:::

::: icon=image {{ui:sketch.addImage}}
= Plaatst een voorbeeldafbeelding onder de schets om over te trekken.
Leg een sjabloonafbeelding onder de schets om die over te trekken, zie [Een afbeelding als sjabloon](#een-afbeelding-als-sjabloon).
:::

### Klembord en geschiedenis

::: Kopiëren, plakken, dupliceren, verwijderen
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} en {{ui:editor.tool.delete}} werken op de geselecteerde punten, lijnen en afbeeldingen, net als in de 3D-editor; [[Ctrl]]+[[X]] knipt.
=> Geplakte en gedupliceerde geometrie komt naast het origineel terecht met minstens 10 mm tussenruimte, in hele stappen van het uitlijnraster, op een vrije plek waar ze geen bestaande lijn raakt, zodat ze nooit vastgemaakt wordt aan wat er al staat.
=> Ze blijft geselecteerd, zodat je haar meteen op haar plek kunt slepen.
=> Wil je een kopie precies plaatsen, selecteer dan meerdere delen (of een sjabloonafbeelding), houd [[Alt]] ([[Option]] op een Mac) ingedrukt en sleep een van hun lijnen, de ruimte binnen hun kader of de afbeelding. Eén afzonderlijk geselecteerde lijn wordt door die sleep juist gebogen.
=> Druk je daarna op [[Ctrl]]+[[D]], dan gaat de volgende kopie hetzelfde stuk verder, zoals in de 3D-editor: één keer slepen en een paar keer drukken geeft een hele rij. Dat geldt ook voor een kopie die je na het dupliceren hebt verplaatst. Zulke kopieën mogen andere lijnen ook raken of kruisen. Zodra je iets anders selecteert, of de kopie draait of van grootte verandert, komt de volgende weer op een vrije plek.
{{ui:sketch.undo}} en {{ui:sketch.redo}} gaan een stap terug en weer vooruit.
:::

### Notities

::: {{ui:editor.tool.note}} | [[N]]
Klik op {{ui:editor.tool.note}} onder {{ui:sketch.viewControls}} en klik dan waar de notitie moet komen: waar dan ook, ook op een lijn.
Sleep aan de speld om haar te verplaatsen; een klik op de speld klapt de kaart in.
=> De notities van een schets horen bij haar lichaam: in de 3D-weergave zitten ze bovenop een geëxtrudeerd of langs een pad getrokken lichaam en op het getekende profiel van een gedraaid lichaam, en ze bewegen mee.
=> Open je de schets opnieuw, dan toont ze alle notities van het lichaam, ook die in 3D zijn gezet.
{{ui:sketch.undo}} neemt een notitie terug zoals een lijn, en {{ui:sketch.cancel}} verwerpt wat er aan de notities is veranderd.
> Meer in het hoofdstuk [Meten en notities](chapter:measuring-and-notes).
:::

### Weergave en maten

::: Het beeld verschuiven
Verschuif het beeld met de middelste muisknop, of met [[Shift]] of [[Ctrl]] plus de rechtermuisknop, net als in de 3D-editor. Slepen met de linkermuisknop terwijl je [[Ctrl]] ingedrukt houdt, verschuift ook.
Zonder middelste muisknop, bijvoorbeeld op het touchpad van een laptop, geeft {{ui:camera.showScrollbars}} in {{ui:camera.controls}} de schets dezelfde twee schuifbalken als de 3D-editor: een onderaan en een langs de rechterrand.
Als er niets geselecteerd is, schuiven [[Ctrl]] en de pijltjestoetsen het beeld ook: een tiende van het beeld per druk, de helft met [[Shift]] erbij; de schets beweegt de kant op waarnaar ze wijzen.
[[Home]] toont weer het hele werkvlak, [[F]] zoomt in op de selectie (zonder selectie doet die hetzelfde als [[Home]]), en [[+]] en [[−]] zoomen in en uit, net als in de 3D-editor.
Is er niets geselecteerd, dubbelklik dan op een lege plek om die naar het midden van het beeld te schuiven.
> {{ui:workspace.doubleClickCentersView}} in de instellingen zet de dubbelklik uit.
:::

= {{ui:sketch.showMeasurements}} verbergt en toont lijnlengtes, hoeken en puntcoördinaten in de schets.

::: Maten
Klik op een lijn of een punt.
=> De schets toont de lengte van de lijn, of bij een punt de lengtes van de lijnen die daar samenkomen.
{{ui:sketch.showMeasurements}} in de weergavebalk links verbergt en toont deze maten als ze in de weg zitten, bijvoorbeeld bij het vormen van curves. Rust de aanwijzer op een punt, dan toont een klein label ernaast de X en Y van dat punt, in de eenheid van de werkruimte, vanaf de oorsprong van de schets, en het loopt mee terwijl het punt wordt gesleept; de knop verbergt ook dit label.
De {{ui:camera.tapeTools}} in de weergavebalk links meet de afstand tussen twee punten; hij blijft werken wanneer de maten verborgen zijn.
:::

![Een L-vormige omtrek. Bij het geselecteerde hoekpunt linksboven staan de lengtes van de twee lijnen in millimeters, en de hoek ertussen in graden.](shot:sketch-outline)

::: Een lengte intypen
Klik op het maatlabel van een rechte lijn en typ de lengte in.
[[Enter]] past hem toe, [[Esc]] annuleert.
=> De lijn houdt zijn richting, zijn beginpunt blijft waar het is, en de lijnen aan het andere eind volgen. Is er een eindpunt geselecteerd, dan beweegt dat.
[[Alt]]+[[Enter]] laat de lijn in plaats daarvan naar beide kanten rond zijn midden groeien.
=> Bij curves toont het label alleen de lengte.
:::

## Lijnen met getallen

Heb je met {{ui:sketch.line}} of {{ui:sketch.smooth}} het eerste punt gezet, typ dan gewoon een getal: naast de lijn openen twee velden, {{ui:sketch.typedLength}} in de eenheid van de werkruimte en {{ui:sketch.typedAngle}} in graden. [[<]] of [[Tab]] springt naar de hoek, dus "50<30" geeft een lijn van 50 mm lang onder 30°, zoals in AutoCAD. [[Enter]] zet het punt, en je kunt meteen de volgende lijn intypen; [[Esc]] sluit de velden zonder de lijnketen te beëindigen.

De hoek telt tegen de klok in vanaf rechts: 0° naar rechts, 90° omhoog, 180° naar links, 270° omlaag. Laat je hem leeg, dan volgt de lijn de aanwijzer, zodat je alleen de lengte opgeeft en de richting met de muis aanwijst. Sommen als "40+12,5" werken in beide velden. Zou het punt te ver buiten de plaat vallen, dan meldt het veld dat en wacht het op een andere waarde.

## Een rechte zijde buigen

Selecteer een rechte lijn en klik op {{ui:sketch.curveLine}} in de balk die verschijnt: de zijde buigt uit tot een curve, zoals in Tinkercad, en toont zijn twee grepen. Sleep eraan om de curve te vormen; hoe verder een greep uitsteekt, hoe sterker de bocht. Onder de aanwijzer kleurt een greep oranje, en hij vangt ook een klik vlak ernaast op, zodat een sjabloonafbeelding eronder niet per ongeluk verschuift. {{ui:sketch.straightenLine}} maakt de zijde weer recht. Een punt dat je selecteert kun je met {{ui:sketch.smooth}} rond maken: het krijgt eigen grepen en de lijnen ernaast worden curves. Met drie of meer punten geselecteerd legt {{ui:sketch.curveThroughPoints}} in de balk één vloeiende curve van het eerste tot het laatste, door elk punt ertussen, zoals het gereedschap {{ui:sketch.smooth}} er een tekent; de lijnen voorbij de twee uiteinden blijven zoals ze zijn. In andere programma's heet dit "Fit curve" of "Fit point spline". Het verschil: {{ui:sketch.curveLine}} buigt elke geselecteerde zijde apart en houdt de hoeken ertussen, voor een boog aan één zijde; {{ui:sketch.curveThroughPoints}} legt één kromme door de punten zonder hoeken, om een gekartelde, overgetrokken rand glad te maken. Klik op een greep en hij licht op: de pijltoetsen verplaatsen hem dan één rasterstap, met [[Shift]] een grotere stap, zodat je een kromme nauwkeurig instelt. {{ui:sketch.flipCurve}} legt de welving van een gebogen zijde aan de andere kant van de lijn tussen de uiteinden, voor als hij de verkeerde kant op bolt. {{ui:sketch.splitHandles}} in de balk splitst de grepen van één geselecteerd krommepunt of van meerdere geselecteerde punten en lijnen tegelijk in één stap ongedaan maken zonder de vorm te veranderen; scherpe hoeken zonder grepen en vergrendelde punten blijven ongemoeid.

Een punt toont zijn soort met zijn vorm: een **cirkel** is een vloeiend punt, een **vierkant** is een punt waarvan de grepen los van elkaar bewegen (gesplitste grepen), een **ruit** is een hoek zonder grepen.

Met {{ui:sketch.select}} maakt [[Alt]] en een klik op een punt van een hoek een vloeiend punt, en van een vloeiend of losgekoppeld punt weer een hoek. Houd [[Alt]] ingedrukt als je een greep vastpakt: de twee grepen komen los en alleen die kant beweegt. [[8]] koppelt de grepen van de geselecteerde vloeiende punten los.

Met {{ui:sketch.select}} houd je [[Alt]] ingedrukt en sleep je ergens langs een lijn om een rechte zijde direct tot een curve te buigen of een bestaande curve met live voorbeeld te vervormen; de eindpunten blijven staan en de grepen passen zich automatisch aan (vloeiende punten houden hun tegenoverliggende greep op één lijn). Loslaten slaat op als één stap ongedaan maken, [[Esc]] annuleert en gewoon slepen verplaatst de lijn nog steeds.

Waarden kun je ook typen. Een geselecteerd punt toont {{ui:sketch.selectionX}} en {{ui:sketch.selectionY}} in de balk: waar het ligt, in de eenheid van de werkruimte, vanaf de oorsprong van de schets, met Y omhoog geteld. Klik op een greep en de balk toont in plaats daarvan {{ui:sketch.handleX}} en {{ui:sketch.handleY}}: waar de greep ligt vanaf zijn eigen punt. Bij een glad punt draait de tegenoverliggende greep mee. Geef de bijbehorende greep aan de andere kant dezelfde Y en de X met het tegengestelde teken, en de kromme wordt precies gespiegeld; {{ui:sketch.mirror}} spiegelt een hele helft in één keer.

Om twee rechte lijnen op elkaar af te stemmen, selecteer je de lijn die moet draaien, klik je in de balk op {{ui:sketch.makeParallel}} of {{ui:sketch.makePerpendicular}} en daarna op de andere lijn. De geselecteerde lijn draait om een van zijn uiteinden tot hij evenwijdig aan of haaks op de andere loopt, onder elke hoek, en houdt zijn lengte; de andere lijn blijft waar hij is. Op een rechte zijde van een gesloten omtrek draait de hele vorm om dat uiteinde zodat zijn vorm behouden blijft, tenzij de andere lijn een zijde van dezelfde vorm is: dan draait alleen de geselecteerde zijde. Komen de twee lijnen in een hoek samen, dan draait hij om die hoek. Het is een eenmalige stap: er blijft niets gekoppeld, dus beide lijnen kunnen daarna vrij worden verplaatst.

![De onderzijde van de L-vormige omtrek gebogen tot een curve, met zijn twee handgrepen aan de uiteinden.](shot:sketch-curve)

## Hoeken aflezen en intypen

Klik op een hoekpunt waar **twee rechte lijnen** samenkomen: naast de lengtes toont layerling de **hoek** ertussen in graden, met een kleine boog. Bij een gesloten omtrek is het de hoek binnen de vorm, dus een inham geeft meer dan 180°. Klik op de waarde en typ een nieuwe hoek. Een van de twee lijnen draait dan om de hoek en houdt zijn lengte, en de andere blijft waar hij is. De lijn die draait is gestreept getekend; [[Tab]] wisselt naar de andere, [[Enter]] past toe en [[Esc]] annuleert. Wat aan het verre eind van de gedraaide lijn hangt, gaat mee.

Een vergrendeld punt blijft waar het is, en een getypte waarde houdt daar rekening mee: een lengte verplaatst het vrije eind van de lijn, een hoek draait de lijn waarvan het verre eind vrij is. Ook één punt kun je vergrendelen: selecteer het en druk op [[Ctrl]]+[[L]]. Zo maak je een omtrek hoek voor hoek precies: vergrendel een hoek, typ de lengte en de hoek van de volgende lijn, vergrendel het eind ervan en ga zo door.

Het verplaatsen van een punt verandert drie hoeken: bij het punt zelf en bij de twee buurhoeken aan de verre uiteinden van zijn lijnen. Daarom toont layerling die twee ook, en elk ervan kun je aanklikken en intypen. Zo zet je bijvoorbeeld de hoek linksonder op 75,5° terwijl het punt linksboven, dat daarvoor beweegt, geselecteerd is. Ook hier kun je rekenen, bijv. "90-14,5".

Een hoek toont geen waarde waar een curve erop aansluit, of waar meer dan twee lijnen samenkomen. De knop {{ui:sketch.showMeasurements}} in de weergavebalk links verbergt de hoek samen met de lengtes.

## Hoeken afronden of afschuinen

= {{ui:sketch.chamferCorner}}: snijdt een hoek van de omtrek schuin af.
= {{ui:sketch.filletCorner}}: rondt een hoek van de omtrek af met de ingestelde straal.

Klik op een hoekpunt en kies {{ui:sketch.filletCorner}} of {{ui:sketch.chamferCorner}}. Er verschijnt een klein veld voor de {{ui:sketch.filletRadius}} of de {{ui:sketch.chamferDistance}}. Vul de maat in en bevestig met het vinkje. Dit werkt voor hoeken tussen twee rechte lijnen. Het veld begint met de laatst gebruikte maat, voor afronden en afschuinen apart, zodat de volgende hoek met een klik en [[Enter]] hetzelfde krijgt.

Meerdere hoeken tegelijk kan ook: selecteer ze met [[Shift]] en telkens een klik, of trek er een kader omheen, en kies {{ui:sketch.filletCorner}} of {{ui:sketch.chamferCorner}} in de balk die verschijnt. Ze krijgen allemaal dezelfde straal of afstand. Waar twee geselecteerde hoeken een zijde delen, neemt elk er hoogstens 45 % van, zodat een rechthoek die rondom wordt afgerond bij elke hoek gelijk uitkomt. Punten die geen hoek tussen twee rechte lijnen zijn, worden overgeslagen, en de melding zegt hoeveel. Een kader om een hele vorm, of een klik erbinnen, selecteert de hoeken en de lijnen samen, en de balk biedt dan naast de hoekgereedschappen ook {{ui:sketch.curveLine}} en {{ui:sketch.straightenLine}} voor alle geselecteerde lijnen.

![De hoek linksboven is afgerond met een straal van 12 mm.](shot:sketch-fillet)

## Spiegelen

= Spiegelt een kopie van de geselecteerde punten en lijnen over een verticale of horizontale as, of over een rechte lijn.

Selecteer punten en lijnen (klikken, [[Shift]] en klikken, of er een kader omheen trekken) en klik in de balk op {{ui:sketch.mirror}}. Kies dan de as: {{ui:sketch.mirrorLeftRight}} spiegelt in de verticale as door het midden van de plaat, {{ui:sketch.mirrorTopBottom}} in de horizontale, en {{ui:sketch.mirrorAcrossLine}} in een rechte lijn van de schets die je daarna aanklikt. De kopie komt aan de andere kant, het origineel blijft; niets is gekoppeld, dus je kunt beide apart aanpassen. Punten op de as worden gedeeld, zodat een halve omtrek waarvan de uiteinden op de as liggen één gesloten omtrek wordt: teken de helft van een beugel, selecteer die, spiegel hem en maak het lichaam. Een hulplijn is een goede as. [[Esc]] breekt af.

## Hulplijnen

Een hulplijn helpt je punten te plaatsen zonder deel van het lichaam te worden. Hij wordt gestreept getekend en telt nooit als omtrek: je kunt hem zo ver voorbij de vorm trekken als je wilt, en het lichaam groeit niet mee.

- Zet {{ui:sketch.construction}} ([[6]]) aan in de groep {{ui:sketch.group.draw}}. Nieuwe lijnen, ook die op maat ingetypt, zijn dan hulplijnen. De knop schakelt terug naar gewone lijnen.
- Een lijn die je al getekend hebt, wordt een hulplijn als je erop klikt en {{ui:sketch.makeConstruction}} kiest. {{ui:sketch.makeSolid}} maakt er weer een gewone lijn van. Dit werkt ook voor meerdere geselecteerde lijnen of een hele geselecteerde vorm (sleep een kader of druk op [[Ctrl]]+[[A]]): één klik zet alle geselecteerde lijnen in één stap om. Teken je een gewone lijn van het ene uiteinde van een hulplijn naar het andere, dan neemt die haar plaats in.
- Nieuwe punten klikken vast op de plek waar een hulplijn een andere lijn kruist, wat een blauwe ring aangeeft, en op de uiteinden van de hulplijn. Zo zet je een hoek op een midden, op een vaste afstand van een rand of op een kruising, zonder te rekenen.
- Nieuwe punten klikken ook vast op het midden van elke rechte lijn in de schets, op het middelpunt van elke cirkel en afgeronde hoek, en op het midden van de zijden van een blok dat eronder wordt getoond. Een punt dat wordt gesleept negeert het midden van zijn eigen lijnen.
- Een selectie die je sleept klikt vast met haar midden en haar eigen punten: ze komen terecht op de uiteinden, hoeken en middens van de andere lijnen, op de middelpunten van cirkels en andere gesloten omtrekken, waar hulplijnen elkaar kruisen en op de hoeken van een lichaam eronder; een blauwe ring laat zien waar. Een vorm die je uit {{ui:sketch.addShape}} meeneemt of erin sleept, komt met zijn midden ook op deze punten terecht. Houd [[Alt]] ingedrukt om je alleen aan het raster te houden.
- {{ui:sketch.fromMiddle}} ([[7]]) in de groep {{ui:sketch.group.draw}} tekent een lijn vanuit zijn midden: klik eerst het midden, dan het uiteinde, en de lijn loopt even lang naar de andere kant. Het midden wordt een eigen punt. Klik nog eens op de knop om gewone lijnen te tekenen.
- Een hulplijn snijdt de omtrek niet in stukken waar hij die kruist. Bij draaien mag hij ook rechts van de as liggen.

## Er een lichaam van maken

Bij een extrusie kun je vooraf bovenin de balk {{ui:sketch.extrudeHeight}} instellen (standaard 10 mm; bij het bewerken van een bestaand lichaam staat daar de huidige hoogte). Klik op {{ui:sketch.finishSketch}}. De omtrek staat als lichaam op het werkvlak. In zijn instellingen verander je de hoogte, de kleur en al het andere, net als bij elke andere vorm. Verander je de maat, dan bouwt layerling hem even later opnieuw op uit de schets, en de schets groeit mee. Zo blijft het een exact lichaam dat afschuiningen en afrondingen aanneemt, en heeft de schets de volgende keer dat je hem bewerkt de maat die het lichaam heeft.
Een schets waar niets in staat wordt door {{ui:sketch.finishSketch}} gewoon gesloten, net als door {{ui:sketch.cancel}}. Heb je de schets van een lichaam geopend en alles erin verwijderd, dan verwijdert {{ui:sketch.finishSketch}} het lichaam; Ongedaan maken haalt het terug. Is de omtrek niet gesloten, dan zegt de melding dat en zijn de open uiteinden rood omcirkeld tot je de schets wijzigt.

Meerdere omtrekken in één schets vormen samen één lichaam; {{ui:editor.tool.ungroup}} of {{ui:inspector.separateParts}} maakt van elke omtrek een eigen lichaam. Doe dit het liefst vóór het afronden van randen, zodat elk deel zijn eigen schets behoudt.

Elke gesloten omtrek moet eenduidig zijn. Komen drie of meer lijnen zo samen dat dat niet duidelijk is, bijvoorbeeld twee hoeken van een rechthoek die ook langs een tweede weg verbonden zijn, dan bouwt {{ui:sketch.finishSketch}} niets: die punten zijn rood omcirkeld tot je daar de overbodige lijnen verwijdert. Twee omtrekken die maar één punt delen, zijn geen probleem. Lijnen zonder gesloten omtrek, zoals een uitstekend einde, horen niet bij het lichaam, en de melding zegt hoeveel het er waren. Een zijde zonder lengte, ontstaan door een punt op zijn buur te slepen, valt gewoon weg.

= {{ui:sketch.showPartEdges}} schakelt tussen alle randen van andere lichamen op het schetsvlak, alleen vage omtrekken of verbergen.

Ligt het werkvlak op de zijkant van een lichaam, dan teken je zoals je naar die zijkant kijkt: boven in de schets is ook boven op het afgewerkte lichaam. De vage omtrek van het lichaam in de schetsweergave laat zien waar het staat. Snijdt het werkvlak door een lichaam, dan toont de schetsweergave in plaats daarvan de omtrek van die doorsnede, zodat een hol lichaam als een ring verschijnt en je de schets op zijn wanden kunt uitlijnen. Een punt dat je dicht bij een hoek van deze omtrekken zet of sleept, klikt er precies op vast; een kleine blauwe ring laat dat zien. Zo neem je randen van andere lichamen over in de schets, ook als het werkvlak er niet precies op ligt. Om langs bestaand werk te tekenen, zet je {{ui:sketch.showPartEdges}} aan (de knop met de lagen bij de weergaveknoppen links): alle randen van de lichamen worden dan dun en vaag op het schetsvlak getekend, alsof je erdoorheen kijkt, op welke hoogte ze ook liggen. Een rechtopstaand vlak, bijvoorbeeld op een voorvlak gezet, toont zo het vooraanzicht. De keuze wordt in de browser onthouden.
De knop met de lagen in de weergavebalk heeft drie standen: de onderdelen met al hun randen, alleen hun vage omtrekken, of helemaal verborgen als ze alleen in de weg zitten; aan verborgen onderdelen wordt niet vastgeklikt. Een punt dat je tekent of sleept dicht bij de hoogte of de zijde van een ander punt van de schets lijnt daarmee uit, en een blauwe stippellijn laat dat zien; [[Alt]] houdt het punt alleen op het raster. Een klik binnen het kader van een selectie, op geen van de lijnen, laat de selectie los, zodat je niet hoeft uit te zoomen om een lege plek te vinden.

![De omtrek is een lichaam geworden. De hoek is afgerond.](shot:sketch-result)

Met {{ui:inspector.editSketch}} kun je op elk moment terug naar de schets om hem te veranderen. Een dubbelklik op het lichaam doet hetzelfde, zoals in Tinkercad (een vergrendeld lichaam blijft dicht); {{ui:workspace.doubleClickOpensSketch}} in de instellingen zet dat uit. Voltooi je de schets zonder iets te wijzigen, dan blijft het lichaam zoals het is. Anders wordt het opnieuw opgebouwd, met nieuwe randen. De afschuiningen en afrondingen worden opnieuw aangebracht op de randen die liggen waar die van hen lagen, zolang het nieuwe lichaam evenveel randen heeft als het oude: een punt verplaatst, een zijde langer gemaakt. Met een hoek meer of minder worden ze weggelaten, en de melding zegt hoeveel; een uitholling, een offset of verwijderde vlakken vervallen altijd, en daarmee ook de afrondingen en afschuiningen van zo'n lichaam. Ongedaan maken haalt alles terug. Een lichaam dat je in de 3D-editor hebt gedraaid of verschoven, opent waar het op de plaat staat, gedraaid zoals je het daar ziet en op het raster van de plaat; alleen een gekanteld of gespiegeld lichaam opent in zijn eigen stand.

Een schets met meerdere omtrekken geeft één lichaam, en omtrekken die overlappen, versmelten erin. Wil je elke omtrek apart, selecteer dan het lichaam en klik op {{ui:inspector.separateParts}}: elke buitenste omtrek wordt een eigen lichaam met de gaten die erin liggen, en houdt de hoogte, kleur en plaats van het lichaam. Elk deel heeft zijn eigen schets om te bewerken, met de hulplijnen, zodat je de delen een voor een kunt optillen of laten zakken en ze daarna samenvoegen of aftrekken. Randbewerkingen verhinderen dat: het lichaam wordt dan als net gescheiden.

**Een ander soort lichaam uit dezelfde schets:** het label bovenaan de schets zegt wat hij wordt: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} of {{ui:sketch.modeBadgeSweep}}. Klik erop en kies een ander, ook terwijl je een bestaand lichaam bewerkt: een geïmporteerde SVG, die geëxtrudeerd binnenkomt, wordt een vaas of een knop als je hem op {{ui:sketch.modeBadgeRevolve}} zet. Een omtrek die over de as reikt, schuift naar links tot zijn rechterrand op de as ligt; [[Ctrl]]+[[Z]] draait het verschuiven terug. Bij het afronden neemt het nieuwe lichaam de plaats van het oude in, met zijn naam en kleur en de voet op dezelfde hoogte. Randbewerkingen gaan verloren.

### Omwentelen

Bij draaien teken je de halve doorsnede **links van de as** die in de schets getoond wordt. Daarnaast zie je een 3D-voorbeeld van het draaien. Dat laat meteen zien hoe het lichaam eruit gaat zien. Je kunt het met de muis draaien, verschuiven en zoomen; het kleine knopje rechtsboven, of een dubbelklik erop, brengt de beginweergave terug. De omtrek moet gesloten zijn, of je bouwt een open lijn als lijn met dikte, zie hieronder. Klik aan het eind op {{ui:sketch.finishRevolve}}. De andere lichamen van het ontwerp worden van voren getoond, in dezelfde weergave als het profiel, met de as in het midden: teken het profiel naast of boven ze. Het lichaam staat waar je het getekend hebt, en de horizontale lijn door het midden van de schets is de grond: een profiel erboven geeft een lichaam dat hoger staat, en het laagste punt is de voet van het lichaam. Voor een grotere straal schuif je het profiel verder van de as af, zo nodig voorbij de rand van de plaat: de plaat groeit mee met de schets, het raster volgt wanneer je loslaat en de minknop zoomt uit tot alles past.

Een gedraaid lichaam is een exact lichaam, net als een geëxtrudeerd: het neemt afschuiningen en afrondingen aan, en je kunt het uithollen, voor een beker of een vaas. Een lichaam dat met een oudere layerling gedraaid is, is een mesh; open {{ui:inspector.editSketch}} en voltooi het opnieuw om het exact te maken. Een profiel dat over de as heen reikt, kan niet exact gebouwd worden en wordt, zoals voorheen, een mesh. Schaal je een gedraaid lichaam in de 3D-editor rondom of in de hoogte, dan neemt de schets de nieuwe maat over: het profiel wordt dwars op de as en in de hoogte vanaf zijn voet geschaald, zodat het lichaam zo groot blijft als je het maakte wanneer je de schets opnieuw bewerkt. Een schaling die het profiel niet kan volgen, bijvoorbeeld een ovale, gaat verloren als je de schets wijzigt en voltooit; een melding zegt dat bij het openen.

**Gladdere ronde vlakken: {{ui:prop.revolveSmoothness}}.** Een exact gedraaid lichaam wordt voor de weergave, de export en de print in kleine platte facetten verdeeld, en op een grote pot kunnen die op de print zichtbaar zijn. Selecteer het lichaam en zet {{ui:prop.revolveSmoothness}} in het eigenschappenpaneel op {{ui:prop.revolveSmoothnessFine}} of {{ui:prop.revolveSmoothnessExtraFine}}: de ronde vlakken worden fijner verdeeld, ten koste van meer driehoeken en een trager ontwerp. Een helix of een mesh-draaiing heeft hiervoor {{ui:prop.sides}}.

**Eén doorlopende streng: {{ui:prop.pitch}}.** Een rondgedraaide omtrek wordt gesloten ringen. Selecteer het gedraaide lichaam en geef het in het eigenschappenvenster een {{ui:prop.pitch}} boven 0, de hoogte die het per omwenteling stijgt, en de omtrek windt zich op als een schroeflijn: één doorlopende streng, zoals filament op een spoel of een spiraal. {{ui:prop.sweep}} wordt dan {{ui:prop.turns}}, tot 200; een negatief getal windt linksom. Windingen die dichter op elkaar liggen dan de omtrek hoog is, smelten samen tot één lichaam, dus ook een massieve kern met een fijne spoed werkt. Een schroeflijn wordt als mesh gebouwd, dus afronden, afschuinen en uithollen werken er niet op; houd {{ui:prop.sides}} laag bij veel windingen. Een spoed van 0 maakt er weer ringen van.

## Langs een pad trekken

{{ui:sketch.sweep}} trekt een omtrek langs een pad: een kabelgoot die om de hoek gaat, een leiding, een beschermkap om een riem, een ring om een zeshoek. De knop staat naast {{ui:sketch.extrude}} en {{ui:sketch.revolve}} in de groep {{ui:sketch.group.create}}.

Je tekent twee dingen op hetzelfde blad:

- **De doorsnede** als gesloten omtrek, zoals gewoonlijk. Teken hem zoals je hem zou zien als je vanaf het begin langs het pad kijkt: dwars op het pad is links en rechts van de schets, boven is boven op het afgewerkte lichaam. Een holle doorsnede, een goot of een buis, is een omtrek met een andere erin. Standaard staat de doorsnede gecentreerd op het pad. Het menu naast het modusplaatje bovenaan laat je in plaats daarvan zijn linker- of rechterrand op het pad zetten ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, gezien langs het pad), zodat een rail aan één kant van de lijn kan staan of de rand van een onderdeel kan volgen. Het lichaam staat met het laagste punt van de doorsnede op het schetsvlak.

- **Het pad** als {{ui:sketch.construction}}: zet haar aan en teken lijnen of krommen, één enkele reeks, open of gesloten (een gesloten reeks geeft een ring). Het pad ligt plat in het schetsvlak.

![De schets om langs een pad te trekken: de doorsnede als gesloten omtrek, het pad als gestreepte hulplijn.](shot:sweep-sketch)

Teken de doorsnede bij het uiteinde van het pad waar ze moet beginnen; het pad begint bij het uiteinde dat er het dichtst bij ligt. Klik dan op {{ui:sketch.finishSweep}}. Een hoek van rechte stukken wordt een verstek, een kromme blijft glad en de doorsnede blijft over de hele lengte rechtop. Het lichaam is exact, net als een omhooggetrokken lichaam: afronden, afschuinen en STEP-export werken erop. Ontbreekt een gesloten omtrek of een pad, of zijn er meerdere losse paden, dan zegt layerling het. Met {{ui:inspector.editSketch}} ga je terug naar de schets en verander je doorsnede of pad. Je kunt het pad ook rechtstreeks uit een SVG importeren met {{ui:sketch.importSvgConstruction}} (open lijnen zijn toegestaan) en de doorsnede met {{ui:sketch.importSvg}}, beide op de maat uit het bestand.

![Het voltooide lichaam: het holle profiel volgt het pad, met een verstek in elke hoek.](shot:sweep-body)

**Een doorsnede die van grootte verandert: {{ui:sketch.sweepEndSize}}.** Het veld bovenaan, naast het menu voor de rand op het pad, zegt hoe groot de doorsnede aan het einde van het pad is, in procenten van het begin. Met 30 loopt ze dun uit, voor een hoorn, een haak of een tak; met 150 wordt ze wijder, voor een trechter of een spuitmond; met 100 houdt ze haar grootte. De doorsnede verandert gelijkmatig langs het pad en rond haar midden, zodat een ronde buis gecentreerd op zijn pad blijft; ligt haar linker- of rechterrand op het pad, dan blijft die rand daar. De wand van een holle doorsnede verandert in dezelfde verhouding. Het pad moet open zijn en bestaat óf alleen uit rechte lijnen, waarvan de hoeken versteken worden, óf uit lijnen en krommen die zonder scherpe hoek op elkaar aansluiten. Langs een boog volgt de grootte precies de lengte; langs elke andere kromme kan ze onderweg iets voor- of achterlopen, en aan het einde klopt ze weer.

## Als lijn opbouwen

Normaal wordt het vlak binnen een gesloten omtrek het lichaam. Met {{ui:sketch.stroke}} in het gedeelte {{ui:sketch.group.finish}} bouw je in plaats daarvan de lijn zelf op, met een breedte die je instelt. Vink {{ui:sketch.strokeOn}} aan in het lijnvenster; de schets laat meteen zien wat eruit komt.
De knop schakelt de lijn meteen in wanneer hij het venster opent, dus het vinkje staat al aan; haal het weg om weer het vlak op te bouwen.

- Een **gesloten omtrek** wordt een frame. {{ui:sketch.strokeAlign}} bepaalt waar de wand ligt: {{ui:sketch.strokeAlign.center}} op de getekende lijn, {{ui:sketch.strokeAlign.inside}} erbinnen of {{ui:sketch.strokeAlign.outside}} erbuiten. Buiten is handig voor een tolerantie: teken de omtrek van een gat, bijvoorbeeld een zwaluwstaart, en geef hem een lijn van 0,2 mm buiten om de speling te krijgen die de print nodig heeft.
- Een **open lijn** wordt een strook, {{ui:sketch.strokeAlign.center}} op de lijn of helemaal aan één kant ({{ui:sketch.strokeSide.left}} of {{ui:sketch.strokeSide.right}}, gezien in de tekenrichting van de lijn, zodat de getekende lijn een rand van het lichaam vormt). {{ui:sketch.strokeCap}} bepaalt hoe de uiteinden eruitzien: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (een halve breedte langer) of {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} geldt voor beide: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} of {{ui:sketch.strokeJoin.bevel}}.

De schets houdt de getekende lijn. Open je hem opnieuw, dan ga je verder met het veranderen van lijn en lijndikte; vink je het vakje uit, dan wordt het vlak weer opgebouwd. Bij een gesloten omtrek blijven curves normaal gesproken echte curves; bij een open lijn, met afgeschuinde hoeken of bij een draaiing worden ze in korte rechte stukjes opgedeeld.

Bij een draaiing is de lijndikte een dunne wand: teken de wand van een vaas of een beker als **één open lijn** links van de as, vink {{ui:sketch.stroke}} aan en stel de breedte in, dan draait de draaiing die band. Wat over de as heen reikt, wordt aan de as afgesneden.

## Vulling en silhouet

Je kunt de lijn ook instellen zonder de schets te openen: kies in de eigenschappen van een schetslichaam onder {{ui:prop.sketchFill}} voor {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} of {{ui:prop.sketchFill.center}}, met {{ui:prop.sketchLineWidth}} en {{ui:sketch.strokeJoin}}. Het lichaam wordt meteen opnieuw opgebouwd, op de plek waar het staat. Deze komen overeen met de vulmodi van de SVG-import van Tinkercad: standaard, buitenlijn en binnenlijn. {{ui:prop.sketchFill.grow}} houdt het vlak gevuld en laat het rondom met de lijnbreedte groeien, met scherpe, ronde of afgeschuinde hoeken: een basislaag onder een logo voor een meerkleurenprint, die de lijn buiten alleen als ring zou geven. {{ui:prop.sketchFill.shrink}} doet het omgekeerde: het vlak blijft gevuld en zijn rand schuift rondom de lijnbreedte naar binnen, gaten inbegrepen (die groeien). Gebruik beide op kopieën van één schets voor een passing: het gat op zijn getekende maat, het deel dat erdoor gaat {{ui:prop.sketchFill.shrink}} met 0,5 mm, of een wand binnen een vorm die uit dezelfde omtrek is gesneden. Een breedte groter dan de omtrek toelaat, laat niets over. In het strookvenster van de schets staan dezelfde twee keuzes onder {{ui:sketch.strokeAlign}}. Met een lijn buiten, binnen of gecentreerd maakt {{ui:prop.sketchCuttingEdge}} de wand bovenaan scherp: zijn bovenkant loopt uit tot die breedte met aan beide kanten een afschuining van 45°, zoals bij een uitsteekvorm. 0 laat de bovenkant vlak; de snijrand blijft als je de lijnbreedte verandert.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} laat elke omtrek weg die binnen een andere ligt: gaten en wat erin ligt. Alleen de buitenste omtrek blijft over. Samen met {{ui:prop.sketchFill.outside}} maakt het een koekjesvorm: importeer een SVG twee keer, een keer met het silhouet als vlak voor de basis en een keer met het silhouet en 1 tot 2 mm lijn buiten als wand. De schakelaar zit ook in het venster {{ui:sketch.stroke}} in de schetsmodus.

Afrondingen en afschuiningen op de randen verdwijnen wanneer het lichaam opnieuw wordt opgebouwd. {{ui:inspector.taper}} en {{ui:inspector.twist}} blijven; een tapsheid groeit of krimpt mee met de omtrek.

## Schuine wanden, voor stempels

Een geëxtrudeerde schets heeft verticale wanden. Een stempel, een preegmal of een pons wil schuine, buiten en binnen, met overal dezelfde wanddikte. layerling heeft geen lossingshoek voor een extrusie, maar voor eenvoudige omtrekken kom je er met {{ui:inspector.taper}}. Een manier die werkt:

1. Teken de omtrek met het gat dat hij nodig heeft en maak er een lichaam van. Dupliceer het lichaam ([[Ctrl]]+[[D]]).
2. Zet bij het eerste lichaam {{ui:prop.sketchSilhouette}} aan, zodat het gat gevuld wordt, en geef het met {{ui:inspector.taper}} een bredere onderkant dan bovenkant.
3. Open bij de kopie de schets opnieuw en verwijder de buitenste omtrek, zodat alleen de omtrek van het gat overblijft. Voltooi de schets, zet het lichaam op {{ui:inspector.hole}} en geef het met {{ui:inspector.taper}} een smallere onderkant dan bovenkant.
4. Schuif het gat in het eerste lichaam, waar het gat zat, en groepeer de twee.

De wanden lopen nu buiten en binnen schuin. Tapsheid schaalt de hele omtrek, dus dit is exact voor eenvoudige vormen, waar je de maten zo kunt kiezen dat de wanden evenwijdig lopen, en slechts een benadering voor fijne details zoals letters.

## Een afbeelding als sjabloon

Met {{ui:sketch.addImage}} leg je een foto of tekening onder de schets en trek je die over. Je kunt de grootte, de doorzichtigheid en de positie instellen. Zodra de afbeelding goed ligt, vergrendel je hem met [[Ctrl]]+[[L]], zodat je hem niet per ongeluk verschuift tijdens het tekenen. Een vergrendelde afbeelding zit niet in de weg: klikken gaan erdoorheen, zodat je lijnen en punten erop kunt kiezen en er een kader overheen kunt slepen. Een klik op het slotje in zijn hoek ontgrendelt hem; met [[Alt]] ingedrukt klikken selecteert hem zonder hem te ontgrendelen. Bedekken de instellingen aan de rechterrand de afbeelding, sleep ze dan aan hun titelbalk weg; een dubbelklik daarop zet ze weer vast. Een niet-vergrendelde afbeelding die samen met lijnen of punten is geselecteerd, beweegt mee (bij slepen, met de pijltjestoetsen en bij getypte positie), en [[Alt]] met slepen trekt er een kopie van af.

Met {{ui:sketch.imageBrightness}} en {{ui:sketch.imageContrast}} trek je een flauwe of donkere foto makkelijker met de hand over. Ze veranderen alleen de weergave, niet de afbeelding zelf of wat automatisch overtrekken leest.

Onder {{ui:sketch.imageAlign}} lijn je een foto uit die niet recht genomen is:

- **{{ui:sketch.imageRotation}}:** Draai de afbeelding om haar midden, met de gebogen pijlen bij haar hoeken of als getal in graden. Met [[Shift]] klikken de pijlen vast in stappen van 15°. Binnen de ring die bij het draaien verschijnt klikken ze vast in stappen van 22,5°, erbuiten in hele graden.
- **{{ui:sketch.centreImageX}}** en **{{ui:sketch.centreImageY}}:** zetten het midden van de afbeelding op X = 0 of Y = 0. Bij draaien is X = 0 de as, zodat de afbeelding dan symmetrisch om de as ligt.
- **{{ui:sketch.calibrateImage}}:** De knop staat bovenaan, direct onder het voorbeeld. Klik twee punten in de afbeelding aan waarvan je de afstand kent, de uiteinden van een liniaal of een bekende diameter, en typ de echte afstand in. De afbeelding wordt gelijkmatig geschaald zodat die afstand klopt; het eerste punt blijft waar het was.
- **{{ui:sketch.cropImage}}:** De handgrepen op het kader snijden de afbeelding nu bij in plaats van haar te schalen; wat weggesneden is blijft bewaard en komt terug met {{ui:sketch.uncropImage}} of wanneer een handgreep weer naar buiten wordt getrokken.

Alle vier raken alleen de referentie, nooit de schets.

**{{ui:sketch.traceImage}}** in de instellingen van de afbeelding zet de punten voor je: het trekt de omtrek van de vorm in de afbeelding over – een silhouet, een logo, een woord – en toont die in rood over de afbeelding, vierkante punten voor hoeken, ronde voor vloeiende punten. {{ui:sketch.traceDark}} of {{ui:sketch.traceLight}} kiest welk deel van de afbeelding de vorm is, {{ui:sketch.traceThreshold}} waar donker in licht overgaat, {{ui:sketch.tracePoints}} hoeveel punten de omtrekken samen krijgen (minder geven vloeiendere krommen, meer volgen de afbeelding nauwkeuriger), {{ui:sketch.traceCorners}} vanaf welke knik een punt een hoek is, {{ui:sketch.traceSpeck}} tot welke grootte vlekjes wegvallen, en {{ui:sketch.traceHoles}} houdt het midden van een A of O. {{ui:sketch.traceApply}} zet de omtrekken precies daar in de schets waar de afbeelding ligt, op haar grootte, draaiing en uitsnede, en selecteert ze: het zijn gewone punten om te verplaatsen, te krommen of te verwijderen, en [[Ctrl]]+[[Z]] neemt ze in één stap terug. Het werkt het best met duidelijk contrast; stel een foto met een drukke achtergrond eerst vrij. Wat wegvalt – rond de omtrekken, in de gaten, wat weggesneden is – dekt het voorbeeld af in de kleur van de plaat, zodat van de afbeelding alleen te zien is wat blijft. Omtrekken die zo dicht liggen dat grove krommen elkaar zouden kruisen, krijgen vanzelf meer punten; de kaart meldt dat. Voor een rand buiten of binnen de omtrek geef je het schetslichaam een contour buiten of binnen de lijnen, of je verschuift het afgemaakte lichaam.

Voor een foto – een speelgoedtrein op een witte tafel bijvoorbeeld – kies je onder {{ui:sketch.tracePart}} **{{ui:sketch.traceObject}}**: de achtergrond is de kleur aan de rand van de afbeelding, en alles wat zich daarvan onderscheidt wordt één omtrek, in welke kleuren ook; {{ui:sketch.traceThreshold}} bepaalt dan hoe duidelijk. Een kleurrijke afbeelding op een egale achtergrond begint zo. {{ui:sketch.tracePickAreas}} omlijnt meer: klik in de afbeelding op een vlak, bijvoorbeeld een raam, en het vlak van dezelfde kleur rond die plek wordt omlijnd ({{ui:sketch.traceAreaTolerance}} bepaalt hoe gelijk). Gaten en aangeklikte vlakken staan onder {{ui:sketch.traceList}}; wijs je er een aan, dan licht het op in het voorbeeld, ✕ haalt het weg, en met {{ui:sketch.traceCut}} uit wordt het als hulplijn getekend in plaats van als gat. Een vlak dat tot de rand van de afbeelding reikt is de achtergrond en wordt niet genomen. Wat geen drempelwaarde en geen kleur scheidt – een schaduw zo donker als de wielen erboven – haalt {{ui:sketch.traceTrim}} weg: klik hoeken eromheen (een klik op de eerste hoek, een dubbelklik of [[Enter]] sluit het), en de omtrek loopt langs de snede; in de lijst staat die als ‘Snede 1’.

De boom naast een huis, een figuur voor een drukke achtergrond – waar geen kleur de vorm van de rest scheidt, vangt de **{{ui:sketch.traceLasso}}** hem: klik grofweg langs de rand, en tussen twee klikken volgt de lijn zelf de rand, ook door bochten; terwijl je beweegt, toont het voorbeeld al waar hij zal lopen. Een klik op het eerste punt, een dubbelklik of [[Enter]] sluit hem, [[Esc]] gooit hem weg. In de lijst staat hij als ‘Lasso 1’, met de keuze {{ui:sketch.traceRegionAdd}} (het vlak komt bij de vorm) of {{ui:sketch.traceTrim}} (het wordt weggenomen); elke snede heeft dezelfde keuze. Onder {{ui:sketch.tracePart}} maakt **{{ui:sketch.traceLassoOnly}}** alleen wat je zo vangt tot de vorm – verder niets van de afbeelding.

![Een getekend huis overgetrokken als object, de drempel verlaagd voor de lichte muur: de magnetische lasso heeft de boom weggesneden, en de acht ruiten zijn als gaten gekozen.](shot:trace-house)

![Het huis als lichaam: zonder de boom, de ramen doorgesneden.](shot:trace-house-body)

## Toetsen in de schetsmodus

| Toets | Werking |
| --- | --- |
| [[Esc]] | notitiegereedschap neerleggen; anders de begonnen lijn beëindigen, dan gereedschap neerleggen (terug naar {{ui:sketch.select}}), dan selectie opheffen |
| [[Delete]], [[Backspace]] | geselecteerd element verwijderen |
| [[Ctrl]]+[[C]] | selectie kopiëren |
| [[Ctrl]]+[[X]] | selectie knippen |
| [[Ctrl]]+[[V]] | plakken |
| [[Ctrl]]+[[D]] | selectie dupliceren |
| [[Ctrl]]+[[Z]] | ongedaan maken |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | opnieuw |
| [[Ctrl]]+[[A]] | alle punten en lijnen selecteren |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | tijdens tekenen: lijn vastklikken in stappen van 15°; tijdens slepen: beweging op één as houden |
| [[X]], [[Y]] | tijdens tekenen of slepen: de lijn of de verplaatsing op die as houden; dezelfde toets nogmaals laat los |
| muiswiel | tijdens tekenen: zoomen, met [[Z]] ingedrukt iets langer of korter; tijdens slepen: iets langer of korter, met [[Z]] ingedrukt zoomen |
| [[Alt]] | bij het zetten of slepen van een punt: alleen op het raster, zonder vast te klikken op hoeken en middens; met {{ui:sketch.select}}: klikken op een punt wisselt tussen hoek en vloeiend punt, slepen aan een greep koppelt de grepen los, slepen aan een lijn buigt haar tot een curve, slepen aan een selectie van meerdere delen of een afbeelding sleept een kopie |
| cijfer, [[<]], [[Tab]], [[Enter]] | tijdens tekenen: lengte en hoek van de volgende lijn intypen en vastleggen |
| [[1]] tot [[5]] | zolang je niet tekent: kies {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} of {{ui:sketch.freehand}}; met {{ui:sketch.select}} en een selectie maken [[1]]–[[3]] recht/hoek, kromme of vloeiend |
| [[6]], [[7]], [[8]] | zolang je niet tekent: schakel {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} en {{ui:sketch.bezierSplit}} aan of uit; [[8]] koppelt de grepen van de geselecteerde vloeiende punten los |
| [[R]] | gesloten schets 45° draaien |
| [[Ctrl]]+[[L]] | geselecteerde omtrek of de sjabloonafbeelding vergrendelen of ontgrendelen |
| [[N]] | notitie zetten: de volgende klik plaatst haar op de schets |
| [[Shift]]+[[N]] | notities tonen of verbergen |

> **Tip:** Teken zo weinig punten als nodig. Een omtrek met een paar goed geplaatste punten geeft een gladder lichaam dan een kluwen van veel punten.
