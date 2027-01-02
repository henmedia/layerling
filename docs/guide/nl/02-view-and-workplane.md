---
title: Weergave en werkvlak
summary: Door de scène bewegen, recht van voren kijken en nieuwe vormen op elk vlak neerzetten dat je maar wilt.
---

## Rondkijken

Met de muis:

| Wat je doet | Wat er gebeurt |
| --- | --- |
| slepen met de rechterknop | de weergave draaien |
| klikken met de rechterknop | op een lichaam een menu met de meestgebruikte opdrachten: dupliceren, gat of lichaam, groeperen, verbergen, vergrendelen, verwijderen en meer; op een lege plek Plakken en Alles selecteren |
| slepen met de middelste knop | de weergave verschuiven |
| scrollwiel | in- en uitzoomen |
| [[Ctrl]] / [[Cmd]] ingedrukt houden en slepen met de linkerknop | verschuift ook de weergave (op een MacBook-trackpad: [[Cmd]] ingedrukt houden, indrukken en slepen); op een Mac draait Control ingedrukt houden in plaats daarvan de weergave, omdat Control-klik de rechterklik van de Mac is |
| dubbelklik op een lege plek van het werkvlak of naast de plaat | verschuift de weergave tot die plek in het midden ligt; de weergave draait daarna om die plek |
| rechtsklik, dan {{ui:contextMenu.centreView}} | schuift de weergave zo dat de plek onder de aanwijzer, op een lichaam of op het werkvlak, in het midden komt; de weergave draait daarna om die plek |

Dit zijn de eigen muisknoppen van layerling; met {{ui:workspace.mouseScheme}} in de instellingen zet je ze om naar de manier van Fusion, SolidWorks of je slicer (zie hieronder).

Hoe snel het muiswiel zoomt, stel je in bij de instellingen onder {{ui:workspace.controls}} met {{ui:workspace.zoomSpeed}}: een schuifregelaar van 1 tot 14, standaard 5. Die geldt voor het wiel, het trackpad, twee vingers op een touchscreen en zoomen door te slepen; de knoppen en de toetsen [[+]] en [[−]] zoomen altijd in dezelfde kleine stappen. Eén klik van een muiswiel zoomt in elke browser gelijk, een trackpad zoomt mee met hoe ver je veegt. Daaronder stelt {{ui:workspace.panSpeed}} in hoe snel de weergave de muis volgt als je hem verschuift: een schuifregelaar van 1 tot 9; bij 5, waar hij begint, blijft het punt dat je pakt onder de cursor.

**Muisknoppen zoals in je slicer.** Ben je Bambu Studio of OrcaSlicer gewend, zet dan {{ui:workspace.mouseScheme}} in de instellingen, onder {{ui:workspace.controls}}, op {{ui:workspace.mouseSchemeSlicer}}. Links slepen in een lege ruimte draait dan de weergave, de rechterknop verschuift hem zoals de middelste, en Shift met links slepen tekent het selectiekader. Slepen aan een lichaam verplaatst het nog steeds, en een korte rechtsklik opent nog steeds het menu. In een schets verschuift de rechterknop de weergave ook.

**Muisknoppen zoals in je CAD-programma.** De eigen indeling van layerling is die van Tinkercad en Onshape: de rechterknop draait het beeld, de middelste verschuift het. Met {{ui:workspace.mouseSchemeFusion}} verschuift de middelste knop het beeld, draait hij het met Shift en zoomt hij met Ctrl en Shift. Met {{ui:workspace.mouseSchemeSolidWorks}} draait de middelste knop het beeld, verschuift hij het met Ctrl en zoomt hij met Shift. Sleep omhoog om dichterbij te komen en omlaag om verder weg te gaan. De rechterknop draait het beeld in beide, het wiel zoomt zoals altijd en de linkerknop selecteert en verplaatst. Een schets ligt plat, dus daar verschuift de middelste knop hem altijd.

**3D-muis.** Een SpaceMouse of een andere 3D-muis draait, verschuift en zoomt de 3D-weergave: duw de kap van je af om in te zoomen, schuif hem om de weergave te verschuiven, kantel hem naar voren of achteren om de weergave te kantelen en draai hem om de weergave rond te draaien. De weergave blijft altijd horizontaal; de kap naar links of rechts kantelen beweegt haar daarom niet. Klik in de instellingen, onder {{ui:workspace.controls}}, op {{ui:workspace.spaceMouseConnect}} en kies het apparaat in het venster dat de browser opent; die onthoudt de keuze, dus dit hoeft maar één keer. Het werkt in Chrome en Edge, die zulke apparaten kunnen bereiken; Firefox en Safari niet. Voelt een richting verkeerd om, vink hem dan onder de knop aan: zijwaarts schuiven, omhoog en omlaag schuiven, zoomen, kantelen of draaien. Sommige 3D-muizen vindt de browser ook als gamecontroller; layerling neemt zo'n muis dan vanzelf in gebruik zodra je de dop beweegt, zonder klik op {{ui:workspace.spaceMouseConnect}} na een herstart. Een muis die als gamecontroller in gebruik is, onthoudt haar aangevinkte richtingen apart van die na {{ui:workspace.spaceMouseConnect}}, omdat sommige apparaten daar andersom lopen; een regel onder de vakjes zegt wanneer de muis zo wordt gelezen. Hoe snel hij de weergave beweegt, stel je in met de schuifregelaar {{ui:workspace.spaceMouseSpeed}} onder de vakjes; {{ui:workspace.zoomSpeed}} en {{ui:workspace.panSpeed}} gelden alleen voor de gewone muis.

**3D-muis via 3DxWare.** Met 3DxWare, het stuurprogramma van 3Dconnexion, werkt de 3D-muis in elke browser, ook in Firefox en Safari. Vink {{ui:workspace.spaceMouse3dx}} aan onder {{ui:workspace.controls}}; in Firefox en Safari staat het vinkje er al vanaf het begin. De regel eronder zegt of 3DxWare gevonden is; draait het maar wordt het niet gevonden, open dan één keer de pagina die die regel noemt en accepteer het certificaat. Zolang 3DxWare verbonden is, beweegt het de weergave, en wordt de muis niet ook nog op de andere manieren gelezen. De omgekeerde richtingen en {{ui:workspace.spaceMouseSpeed}} werken bovenop de instellingen van 3DxWare zelf; de omgekeerde richtingen blijven voor deze manier apart. De knoppen van de muis kunnen opdrachten van layerling uitvoeren: stel ze in bij de instellingen van 3DxWare, onder Layerling, waar de opdrachten van de werkbalk en de weergaven, zoals het bovenaanzicht, worden aangeboden. De eigen weergaveknoppen van 3DxWare draaien de weergave zoals de weergavekubus. Klopt er iets niet aan de beweging, dan helpt {{ui:workspace.spaceMouseReport}} op dezelfde plek: druk op {{ui:workspace.spaceMouseReportRecord}}, beweeg de muis 10 seconden, daarna {{ui:workspace.spaceMouseReportSave}} en voeg het bestand bij je foutmelding, één keer opgenomen met {{ui:workspace.spaceMouse3dx}} aangevinkt en één keer zonder. In de instellingen van 3DxWare voor Layerling is Object Mode de juiste navigatiemodus voor het werken aan onderdelen: de andere modi laten de camera door de scène vliegen en kunnen veel te snel zijn. Beweegt 3DxWare de weergave te snel, dan zegt een melding dat. Het kantelen gaat over het hoogste punt door; met {{ui:workspace.spaceMouseStopAtTop}} aangevinkt eindigt het recht van boven en recht van onderen, zoals met de muis.

![De pagina Bediening van de instellingen, naar de 3D-muis gescrold: "Rapport over een probleem" zegt wat er in het bestand komt te staan, met de knop Opnemen eronder.](shot:space-mouse-report)

Op een tablet of telefoon zoomen twee vingers (spreiden en knijpen) en verschuiven ze de weergave (samen schuiven). Eén vinger op een lege plek draait de weergave, en een tik daar wist de selectie; op een vorm of een greep werkt hij op het ontwerp, net als de linkermuisknop. Om de weergave ook te draaien met een vinger die op een vorm begint, zet je {{ui:camera.touchRotate}} aan in de weergavebalk. Die schakelaar verschijnt op apparaten met een touchscreen.

Een tekentablet met pen gedraagt zich als een muis: de punt is de linkerknop, de knop op de pen de rechter, voor het draaien van de weergave en voor het menu. De sneltoetsen van het tablet kun je in de driver instellen op de [sneltoetsen](chapter:shortcuts) van layerling.

**Werk op een tablet het liefst met een stylus.** De punt is veel fijner dan een vingertop en bedekt niet wat je wilt raken, dus kleine punten, dunne lijnen en grepen in een schets, meetpunten en randen worden precies geraakt, en langer werken is minder vermoeiend. layerling laat een vinger al wat verder reiken naar punten, lijnen, grepen en randen dan een muisaanwijzer, maar met een stylus blijft het nauwkeuriger. Dat geldt voor een pen die de tablet als pen herkent (zoals een S Pen of Apple Pencil). Een eenvoudige stylus met rubberen punt telt voor het scherm als een vinger en is niet fijner dan een vinger. Zo'n pen pakt de grepen bij een selectie alleen waar ze zijn, zoals een muis, niet al op de afstand van een vinger. Met vinger of pen beweegt een schuifregelaar alleen als je de knop pakt en opzij sleept: een veeg die elders op de balk begint, scrolt het paneel en laat de waarde zoals hij is.

Op een tablet is er geen rechtermuisknop: houd een vinger een halve seconde stil op een vorm of op een lege plek, en het menu opent dat een rechtsklik opent, met **Alles selecteren** op een lege plek. **Meerdere selecteren** in hetzelfde menu vervangt Shift op een tablet: elke tik op een lichaam voegt het dan toe aan de selectie of haalt het er weer uit, tot je op een lege plek tikt of op [[Esc]] drukt; een vinger op een lege plek draait nog steeds de weergave. De grepen rond een geselecteerde vorm kan een vinger ook vanaf iets ernaast oppakken.

### De weergavekubus

De kubus linksboven laat zien waar je naar kijkt. Een klik op een van de zijden springt naar het rechte aanzicht van boven, onder, voren, achteren, links of rechts. Een klik op een hoek van de kubus bekijkt het model schuin vanuit die hoek, en een klik vlak bij een rand kijkt vanaf die rand, tussen twee zijden in; de plek licht op zolang de aanwijzer erop staat. De cijfertoetsen [[1]] tot en met [[6]] geven ook de rechte aanzichten. Houd daarbij [[Shift]] ingedrukt en de weergave zoomt ook in op de selectie, zoals [[Shift]]+[[F]] doet.

Sleep aan de kubus om de weergave te draaien, net als slepen met de rechtermuisknop. Als er niets geselecteerd is, draaien ook de pijltjestoetsen de weergave: 15° per druk, 90° met [[Shift]], 1° met [[Alt]]. Ze draaien het model de kant op waarnaar ze wijzen - [[→]] draait de voorkant naar rechts, [[↑]] kantelt de voorkant omhoog. Met [[Ctrl]] ingedrukt schuiven de pijltjes de weergave in plaats daarvan over het scherm: een tiende van het beeld per druk, de helft met [[Shift]] erbij. Het model beweegt de kant op waarnaar ze wijzen. Is er iets geselecteerd, dan verplaatsen de pijltjes dat; klik eerst op een lege plek om de weergave te draaien. Op een touchscreen werkt dit met één vinger, zonder {{ui:camera.touchRotate}} aan te zetten.

Het volgende geldt als {{ui:workspace.viewCubeLocksSideView}} in de instellingen onder {{ui:workspace.appearance}} aanstaat; in het begin staat het uit. Een klik op een zijde van de kubus, of een van de toetsen [[1]] tot [[6]], zet de weergave ook vast op die zijde, om onderdelen uit te lijnen: de zijde wordt plat getoond, zonder perspectief, en de weergave draait niet meer; verschuiven en zoomen werken nog. Een slotje op de hoek van de kubus laat dat zien. [[Esc]], een klik op het slotje of dezelfde zijde nog eens gaan terug naar de weergave die je daarvoor had. {{ui:camera.home}}, een hoek of rand van de kubus, slepen aan de kubus en de pijltjestoetsen heffen het ook op, zonder terug te gaan.

### De weergavebalk

Aan de linkerrand staat een smalle balk. Alle knoppen, van boven naar beneden, in één oogopslag; de knop boven de tabel drukt de tabel af op één vel om naast de computer te leggen, of slaat hem op als pdf:

{{print-table}}

| | Knop | Wat hij doet | Toets |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | De hele scène in beeld | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomt in op de selectie; zonder selectie de hele scène | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoomt een stap in | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zoomt een stap uit | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Eén vinger draait het beeld, ook op een vorm (alleen touchscreens) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Welke grepen een vinger bereikt: alle, verplaatsen, grootte, draaien of geen (alleen touchscreens) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vlak beeld zonder perspectief, of terug | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Een tweede weergave in een eigen venster |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Schuifbalken die het beeld verschuiven |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Verbergt de plaat met zijn raster, om van onderen te kijken |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Hoeveel er rond het model wordt getekend: notities, maten, raster en meer | [[V]] ingedrukt toont alles |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Legt het werkvlak op een vlak | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Een schets uit de omtrek van een aangeklikt vlak |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Een schets uit de omtrek van de selectie |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Draait het beeld recht op het werkvlak | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Verbergt het werkvlak op een vlak (alleen zolang het niet op zijn normale plek op de grondplaat ligt) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Legt het werkvlak terug op de grondplaat (alleen zolang het daar niet op zijn normale plek ligt) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Snijdt het beeld open om naar binnen te kijken |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Meet tussen punten en randen |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Legt een winkelhaak met schaal tegen een hoek |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Meet een hoek tussen punten of vlakken, of van een lijn ten opzichte van de assen |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Zet een notitie bij het ontwerp | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Toont of verbergt de notities en referentiepunten | [[Shift]]+[[N]] |

Sommige knoppen staan er alleen waar ze werken: de twee voor vingers op een touchscreen, de tweede weergave op een computer, en het oog en de pijl van het werkvlak zolang het niet op zijn normale plek op de grondplaat ligt. Met {{ui:workspace.measureBar}} aan staan het meetlint, de winkelhaak en de gradenboog in een eigen balk (de doorsnede verhuist daar alleen mee naartoe als de weergavebalk verborgen is).

Uitgebreider:

- {{ui:camera.home}} brengt de hele scène weer in beeld. De toets is [[Home]]; [[F]] doet het ook als er niets is geselecteerd.
- {{ui:camera.focusSelection}} zoomt in op de selectie ([[F]] of [[Shift]]+[[F]]); zonder selectie brengt het de hele scène in beeld, net als [[F]].
- {{ui:camera.zoomIn}} en {{ui:camera.zoomOut}} zoomen stap voor stap, net als de toetsen [[+]] en [[−]].
- {{ui:camera.orthographic}} schakelt naar een platte weergave waarin evenwijdige randen evenwijdig blijven. Voor meten en randen uitlijnen is dat vaak prettiger dan de perspectiefweergave. [[O]] schakelt heen en weer, en een tweede klik zet het terug.
- {{ui:camera.secondView}} opent een tweede weergave van het ontwerp in een eigen venster, zie hieronder. Een tweede klik sluit het.
- {{ui:camera.showScrollbars}} zet een schuifbalk onderaan de weergave en een langs de rechterrand. Elke balk verschijnt alleen wanneer de plaat of een onderdeel in die richting buiten de weergave uitsteekt. Sleep een balk om de weergave vloeiend te verschuiven, klik op een pijl aan het eind om een klein stukje te schuiven (ingedrukt houden gaat door), of klik naast de balk om bijna een hele weergave verder te gaan. Er draait niets, en anders dan de pijltoetsen werken de balken ook terwijl een onderdeel geselecteerd is - handig van dichtbij bij kleine details. Een tweede klik verbergt ze; {{ui:workspace.startWithScrollbars}} in de instellingen bepaalt of een ontwerp ermee opent. Deze browser onthoudt de keuze bovendien.
- {{ui:camera.hideWorkplane}} (het oog boven een raster) verbergt de plaat met het raster, zodat je een ontwerp van onderen kunt bekijken. Alleen de weergave verandert: nieuwe vormen komen nog steeds op het werkvlak terecht. Een tweede klik toont de plaat weer. Met een werkvlak op een vlak heet hij {{ui:camera.hideBuildPlate}} en verbergt hij alleen de bouwplaat: het werkvlak op het vlak blijft staan, dat heeft een eigen oog, {{ui:camera.hideFaceWorkplane}}. Het is ook een opdracht in het opdrachtenzoeken, dus een eigen toets kan het omschakelen.
- {{ui:camera.placeWorkplane}}, het meetlint en de winkelhaak zijn gereedschappen op zich, die hieronder en in [Meten en notities](chapter:measuring-and-notes) aan bod komen.

Het pijltje helemaal bovenaan de balk verbergt hem als hij in de weg zit. Diezelfde knop kun je slepen om de balk overal in de editor neer te zetten, ook in een schets; een dubbelklik zet hem terug. De 3D-voorvertoning van een gedraaide schets verplaats je op dezelfde manier aan de titelbalk.

{{ui:workspace.viewBarButtons}} in de instellingen haalt knoppen die je nooit gebruikt uit de balk: een vinkje voor elke knop, en {{ui:workspace.ribbonShowAll}} haalt ze allemaal terug. De toetsen en het zoeken naar opdrachten voeren nog steeds uit wat je eruit haalde.

Is de weergave niet hoog genoeg voor de balk in één kolom, dan zet de balk zich in twee kolommen, zodat geen knop onder de onderrand verdwijnt. Grotere bedieningselementen ({{ui:workspace.toolbarSize}}) hebben meer hoogte nodig; met {{ui:workspace.measureBar}} aan is de balk drie knoppen korter en blijft hij ook in een lagere weergave in één kolom.

Een ontwerp opent zoals je het hebt achtergelaten: de hoek, de zoom en de positie van de weergave worden er in deze browser bij bewaard, zodat je verdergaat waar je gebleven was, ook nadat je naar de startpagina bent gegaan of de pagina hebt gesloten. Een opgeslagen bestand (.lyl) neemt de weergave mee, zodat het ook elders zo opent. De weergave hoort niet bij de geschiedenis van ongedaan maken.

Je kunt in elk ontwerp ook vier eigen weergaven bewaren. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] of [[Shift]]+[[0]] slaat de weergave precies op zoals ze is - hoek, positie, zoom, en vlak of in perspectief - onder die toets, en de toets alleen ([[7]], [[8]], [[9]] of [[0]]) brengt haar terug. Een melding linksboven bevestigt het opslaan; opnieuw opslaan onder dezelfde toets vervangt de weergave. Net als de weergave hierboven blijven de opgeslagen weergaven in deze browser bij het ontwerp en gaan ze mee in een opgeslagen bestand (.lyl); ze horen niet bij de geschiedenis van ongedaan maken.

### Detailniveau

{{ui:detail.title}} in de weergavebalk opent een schuif voor hoeveel er rond je model wordt getekend, van {{ui:detail.level5}} tot {{ui:detail.level1}}. {{ui:detail.level4}} laat de notities en de plaatlabels weg, {{ui:detail.level3}} ook de referentiepunten, de afstanden bij het verplaatsen en tot de oorsprong en de hoogte boven de plaat, {{ui:detail.level2}} ook de maten bij de selectie, de vastkliklijnen en de aspijlen, en {{ui:detail.level1}} ook het raster. {{ui:detail.distances}} omvat de afstanden bij het verplaatsen, tot de oorsprong en de hoogte boven de plaat, terwijl {{ui:detail.dimensions}} de maatvelden van de selectie (breedte, diepte, hoogte) en de hoeken omvat.

![Het venster voor het detailniveau: bovenaan de schuifregelaar en daaronder een schakelaar voor elk element dat rond het model wordt getekend.](shot:detail-level)

Onder de schuif heeft elk daarvan een eigen schakelaar; wijzig je er een, dan heet het niveau {{ui:detail.own}}. {{ui:detail.handles}}, de vierkantjes en pijlen bij de selectie, blijven op elk niveau tot je ze hier uitzet. Wat je in de instellingen uitzet, blijft op elk niveau uit. [[V]] ingedrukt houden toont even alles, ook wat [[Q]] en [[Shift+Q]] hebben verborgen. Een veld dat je intussen aanklikt, blijft na het loslaten open. Alleen de weergave verandert: vastklikken en meten werken door, metingen van het meetlint blijven altijd staan, en het ontwerp en een export veranderen niet. De schets heeft een eigen schuif, voor notities, randen van andere onderdelen, maten en raster, en deze browser onthoudt beide.

### Een tweede weergave in een eigen venster

{{ui:camera.secondView}} opent een venster dat hetzelfde ontwerp door een eigen camera toont, zodat je het van twee kanten tegelijk ziet - bijvoorbeeld van voren terwijl je van boven werkt. Elke wijziging in de editor verschijnt daar meteen; het ontwerp wordt alleen in het hoofdvenster gewijzigd, en ook de grepen blijven daar. In het tweede venster draaien de muis en de weergavekubus de weergave zoals hier, en ook de toetsen: [[1]] tot [[6]], [[F]], [[Home]], [[O]], [[+]] en [[−]], de pijltjestoetsen om te draaien ([[Alt]]: 1°) en [[Ctrl]] met de pijltjes om te schuiven. [[F]] zoomt daar in op wat in de editor geselecteerd is. Ook de vier opgeslagen weergaven van het ontwerp werken daar: [[7]], [[8]], [[9]] en [[0]] halen ze terug, en [[Shift]] met een van die toetsen slaat de weergave van dat venster eronder op - voor beide vensters. De eigen weergavebalk heeft {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} en {{ui:camera.hideWorkplane}}, en die werken alleen op dat venster. Het venster opent waar je het liet, even groot, en sluit samen met de editor. Op telefoons en tablets wordt de knop niet getoond.

## Naar binnen kijken: de doorsnede

{{ui:camera.sectionView}}, het snijgereedschap onder de knoppen van het werkvlak, knipt de weergave open langs een vlak, zodat je wanden, holtes en in elkaar passende onderdelen kunt controleren. Er wordt niets echt doorgesneden: het ontwerp, de bestanden en elke export blijven heel. Waar het vlak door een lichaam gaat, is de snede gevuld met de iets donkerdere kleur van het lichaam, en een uitsparing erin blijft leeg, zo zie je massief en hol; het gevulde vlak verschijnt een moment nadat het vlak stilstaat. Bij {{ui:camera.sectionCutFace}} kies je hoe de snede eruitziet: {{ui:camera.sectionCutFaceHatch}}, de standaard, arceert hem als een tekening, en een lichaam dat in een ander ligt is de andere kant op gearceerd, zodat de twee zich onderscheiden; {{ui:camera.sectionCutFaceFill}} vult hem effen; {{ui:camera.sectionCutFaceOpen}} laat hem open, en je kijkt in de huid van het lichaam. De keuze geldt voor elk ontwerp.

![Het venster van het gereedschap Doorsnedeweergave naast een lichaam dat langs de X-as is opengesneden: de doorsnede toont het gat binnenin.](shot:section-view)

- Kies de as waar het vlak dwars op staat: X (breedte), Y (diepte) of Z (hoogte), zoals in de positievelden. Het vlak begint in het midden van je ontwerp.
- {{ui:camera.sectionOrientation}} bepaalt wat deze assen volgen. {{ui:camera.sectionOrientationWorld}} neemt de assen van het ontwerp. {{ui:camera.sectionOrientationWorkplane}} neemt die van het werkvlak: Z snijdt dan evenwijdig eraan, X en Y haaks erop, en de positie telt vanaf de oorsprong. Ligt het werkvlak op een schuin vlak, dan snijd je zo evenwijdig aan dat vlak, en de snede beweegt mee als je het werkvlak verplaatst. {{ui:camera.sectionOrientationView}} zet het vlak naar het scherm: het haalt weg wat ervoor ligt, en met de schuifregelaar duw je het in kijkrichting dieper het ontwerp in, bijvoorbeeld om bij een verborgen deel te komen en het aan te klikken. Draai je daarna het beeld, dan draait de snede mee; zoomen en het beeld verschuiven laten hem staan. Zet {{ui:camera.sectionFollowView}} uit om de snede stil te houden en het snijvlak van opzij te bekijken.
- {{ui:camera.sectionMoveWithCamera}}, onder {{ui:camera.sectionFollowView}} en eerst uit, beweegt de doorsnede zoals in Blender: die houdt zijn afstand vóór de camera, dus inzoomen snijdt dieper, en de positie is die afstand. Zolang een doorsnede aanstaat, schuiven de toetsen `[` / `]` hem 1 mm terug of dieper ([[Shift]] / `{` `}`: 10 mm), en [[Alt]] met het muiswiel doet hetzelfde, met het paneel open of dicht; zolang de verfkwast in de hand is, blijven de toetsen bij de kwast.
- {{ui:camera.sectionCoarse}} verschuift het vlak over het hele ontwerp, {{ui:camera.sectionFine}} verschuift het een klein stukje naar weerszijden van waar het staat, voor tienden van een millimeter. Je kunt de positie ook typen.
- {{ui:camera.sectionTop}} en {{ui:camera.sectionBottom}} naast de positie leggen het vlak net binnen de boven- of onderkant van de selectie, of van het hele ontwerp als er niets is geselecteerd, bijvoorbeeld om precies aan een rand te meten. Bij X en Y en met de assen van de weergave heten ze {{ui:camera.sectionMax}} en {{ui:camera.sectionMin}}.
- De knop naast de assen toont de andere kant van de snede, {{ui:camera.sectionReset}} zet het vlak terug in het midden, en {{ui:camera.sectionShowPlane}} verbergt het blauwe vlak.
- Wat de snede blootlegt, kun je aanklikken en selecteren, binnenwanden inbegrepen.
- {{ui:camera.sectionWorkplane}} legt het werkvlak op de snede. Het ligt in het vlak van de doorsnede en wijst naar buiten, weg van het lichaam dat overblijft, zoals het vlak dat een snede achterlaat. Schakel je daarna naar de schets, dan begint die precies daar, en de vage omtrek toont de snede, waarlangs je kunt tekenen en waaraan je kunt vastklikken. Zo schets je bijvoorbeeld een deksel dat past in de holte die je met de doorsnede hebt geopend. De knop naast de assen kiest welke kant blijft, en daarmee welke kant het werkvlak op wijst. Het werkvlak zet je zoals gewoonlijk terug op de grondplaat.
- {{ui:camera.sectionSketch}} begint een nieuwe schets direct op de doorsnede, met de omtrekken van de doorsnede er al als lijnen in: een gat komt binnen als echte cirkel, een afgeronde hoek als boog. Pas ze aan, verwijder wat je niet nodig hebt, teken verder en voltooi: het lichaam groeit uit de doorsnede naar de kant die weggesneden is, zodat een onderdeel dat op een ander moet passen, zoals een deksel, een inzetstuk of een pakking, begint met de omtrek van precies dat onderdeel. De knop naast de assen kiest die kant. Net als bij de SVG tellen alleen zichtbare lichamen en zijn gaten al afgetrokken.
- {{ui:camera.sketchFromFace}}, de knop naast {{ui:camera.placeWorkplane}}, doet hetzelfde met één klik, zonder doorsnedeweergave: klik erop en dan op een plat vlak van een onderdeel. Op dat vlak begint een nieuwe schets met zijn omtrek en elk gat erin, de gaten als echte cirkels; alleen het aangeklikte onderdeel telt. Rond je hem af, dan groeit het lichaam uit het vlak naar buiten, zodat een plaat of deksel die op de schroefgaten van een ander onderdeel moet passen bij precies die gaten begint. [[Esc]] of een tweede klik op de knop breekt af. Tot het vlak hoort wat via randen samenhangt: wat verder in hetzelfde vlak ligt, zoals een tweede vlak dat het alleen op een hoek raakt, of een doorsnede die het vlak verderop door het onderdeel zou maken, blijft erbuiten.
- {{ui:camera.sketchFromOutline}}, ernaast, neemt hele objecten in plaats van één vlak: selecteer er een of meer en klik erop. Hun omtrek, recht op het werkvlak gezien, wordt een nieuwe schets op het werkvlak, met de gaten die er helemaal doorheen gaan. Ligt het werkvlak op de plaat, dan is dat de omtrek van boven; leg het werkvlak eerst op een zijvlak voor het aanzicht van die kant. Verborgen objecten blijven erbuiten, en een geselecteerd gat snijdt de andere zoals bij het exporteren.
- {{ui:camera.sectionMeasure}} meet direct op de snede: de omtrek wordt blauw, en twee klikken erop geven de afstand, plus de delen daarvan langs de twee assen van het vlak. Beide punten klikken vast aan de omtrek, hoeken eerst. Komt de tweede klik ergens op de tegenoverliggende wand terecht, dan klikt hij haaks op het eerste punt vast - zo lees je wanddikte, spleten en speling af zonder precies te hoeven mikken. Een derde klik begint de volgende meting, [[Esc]] stopt met meten. Dan verdwijnen ook de punten en komen ze de volgende keer niet terug; de knop met de prullenbak naast het getal wist de punten zonder het meten te stoppen. Het vlak verschuiven wist de meting. Op een ronde omtrek, zoals de doorsnede door een cilinder of een gat, markeert een klein kruisje het middelpunt, en ook het middelpunt klikt vast. Klik een punt op de cirkel aan en ga dan in de buurt van het punt aan de overkant: de tweede klik landt precies recht tegenover, dwars door het middelpunt, en het getal krijgt een Ø, de diameter. Van het middelpunt naar een punt op de cirkel lees je R, de straal. Ligt het eerste punt op een cirkel, dan toont een gestippelde ring het punt aan de overkant, en dat klikt al van iets verder weg vast.
- {{ui:camera.sectionExportSvg}} slaat de omtrekken op het snijvlak op als SVG op schaal 1:1, voor een laser, een plotter, een mal of een pakking. Een X-snede wordt van rechts gezien, een Y-snede van voren, een Z-snede van boven. Net als bij de export gaan alleen zichtbare lichamen mee, zijn gaten al afgetrokken, en worden lichamen met dezelfde kleur samengevoegd tot één omtrek. Elke kleur blijft een eigen pad zonder vulling, zodat lasersoftware ze als lagen uit elkaar houdt.

Het gereedschapsvenster hangt aan zijn knop. Zit het iets in de weg, sleep het dan aan de titelbalk naar een willekeurige plek op het werkvlak; de volgende keer opent het daar ook. Dubbelklik op de titelbalk of zet het neer bij de knop om het terug te zetten.

Het kruisje en [[Esc]] sluiten het gereedschapsvenster; loopt er een meting, dan beëindigt [[Esc]] eerst die. De doorsnede blijft tot je hem uitzet met {{ui:camera.sectionActive}}, op zijn knop in de balk klikt terwijl het venster open is, of teruggaat naar het ontwerpoverzicht. Zolang hij aan staat, blijft zijn knop gemarkeerd. Wat je neerzet aan de kant die weggesneden is, verschijnt pas als je de doorsnede uitzet. Een tablet heeft geen [[Esc]], dus daar heeft het gereedschapsvenster twee knoppen meer: {{ui:camera.sectionBack}} beëindigt de meting als er een loopt en sluit anders het gereedschapsvenster, en {{ui:camera.sectionConfirm}} sluit het gereedschapsvenster in één stap. Een computer toont ze niet.

## Het werkvlak

Nieuwe vormen richten zich naar het werkvlak. In het begin is dat de grondplaat met het raster. Maar je kunt het op elk vlak leggen, om iets op een zijkant of een schuin vlak te zetten.

1. Druk op [[W]] of klik op {{ui:camera.placeWorkplane}}.
2. Beweeg de muis over een vlak van een lichaam. Het licht op.
3. Een klik legt het werkvlak daar neer. Alles wat je nu toevoegt, staat op dat vlak.

![Het werkvlak op de helling van een wig: het raster volgt de helling en de nieuwe cilinder staat er loodrecht op.](shot:workplane-on-slope)

Klik je in plaats daarvan op de lege plaat, dan is het werkvlak weer het gewone: de hele plaat met zijn raster, de oorsprong in het midden. Houd je [[Alt]] ingedrukt terwijl je klikt, dan ligt het werkvlak plat op de plek waar je klikte, op het uitlijnraster. Nieuwe vormen en een afgeronde schets, ook een omwentelingsschets, verschijnen dan daar in plaats van in het midden van de plaat. Zolang het werkvlak zo plat op de plaat ligt, toont de plaat alleen zijn omtrek: twee rasters in hetzelfde vlak zouden een flikkerend patroon geven.

Op een vlak klikt de oorsprong van het werkvlak verder vast aan het raster. Klik dicht bij een hoek van het vlak en hij zit precies op die hoek. Dicht bij een rand ligt hij op de rand en lijnt het raster ermee uit; zo kies je bewust de hoek van het raster. Zonder hoek of rand loopt het raster op een liggend vlak evenwijdig aan het lichaam, dus op een gedraaide kubus is het mee gedraaid.

Tijdens het plaatsen zet een klik naast de plaat of [[Esc]] het werkvlak terug op de grondplaat. Nog sneller is {{ui:camera.resetWorkplane}}: de knop met het pijltje omlaag staat in de weergavebalk onder het oog, zolang het werkvlak niet op zijn normale plek ligt. [[Shift]]+[[W]] legt het direct op de bovenkant van het geselecteerde lichaam. [[Alt]]+[[W]] zet het altijd terug op de grondplaat, of er nu iets geselecteerd is of niet. Houd je [[Shift]] ingedrukt tijdens het klikken, dan wijst het vlak de andere kant op.

Zolang een werkvlak op een vlak ligt, verschijnt er een oog naast {{ui:camera.placeWorkplane}}. Dat verbergt het werkvlak zonder het los te laten, voor een vrij zicht op het ontwerp: nieuwe vormen komen nog steeds op dat vlak terecht, en draaien gebeurt nog steeds daaromheen. Een klik op het oog toont het weer, en een nieuw werkvlak neerleggen ook. Ook de maatgrepen van een balk volgen een werkvlak dat op een van zijn zijvlakken staat: de hoek- en randgrepen liggen op dat vlak en veranderen elk de eigen breedte, lengte of hoogte van de balk langs dat vlak. De greep in het midden van het vlak verandert de maat er dwars op. Meerdere geselecteerde lichamen volgen ook een werkvlak op een wand, een onderkant, een schuin vlak of gedraaid op een vlak: ze groeien langs de assen ervan zoals je aan een greep trekt en blijven op het vlak waarop ze staan, ook met getypte maten.

Om recht op het werkvlak te kijken, druk je op [[P]] of klik je in de weergavebalk naast {{ui:camera.placeWorkplane}} op {{ui:camera.lookOntoWorkplane}}. De weergave draait tot je het vlak recht van voren ziet, vanaf de kant waar nieuwe vormen naartoe groeien, met de oorsprong in het midden. Op de basisplaat is dat het bovenaanzicht.

## Bouwplaten

Als een ontwerp meer bevat dan één plaat kan printen, bijvoorbeeld een doos met deksel en inzetstukken, kan het meerdere bouwplaten krijgen. Klik op {{ui:editor.tool.buildPlates}} in de groep {{ui:editor.group.arrange}}, of kies {{ui:plates.moveTo}} in het menu van een rechtsklik op een lichaam. Onderaan de weergave verschijnt een balk met één knop per plaat; het getal erop zegt hoeveel lichamen op de plaat staan.

![Twee bouwplaten naast elkaar, met op elk één lichaam.](shot:build-plates)

- Elke plaat is zo groot als het werkvlak, en de platen liggen naast elkaar rechts van de eerste, 20 mm uit elkaar. Een lichaam hoort bij de plaat waarop het midden van zijn voetafdruk staat; sleep je het naar de overkant, dan staat het op de andere plaat. Een ontwerp heeft tot 12 platen.
- Een klik op een plaat in de balk toont die, en nieuwe vormen, geïmporteerde bestanden en geplakte delen komen er dan op. {{ui:plates.showAll}} toont ze allemaal. Een dubbelklik op een plaat, of {{ui:plates.rename}}, geeft haar een naam zoals "Deksel", die op de plaat staat. Een dubbelklik op een andere plaat in de 3D-weergave, of {{ui:contextMenu.centreView}}, maakt die de actieve plaat.
- {{ui:plates.selectBodies}}, de knop achter {{ui:plates.remove}}, selecteert elk zichtbaar lichaam op de actieve plaat. Zo gaat een hele plaat naar een ander ontwerp: selecteer hem, druk op [[Ctrl]]+[[C]] om te kopiëren of [[Ctrl]]+[[X]] om hem eruit te halen, open het andere ontwerp, klik op de plaat waar hij op moet en druk op [[Ctrl]]+[[V]]. De onderdelen komen op die plaat terecht, geordend zoals ze waren. [[Delete]] maakt de plaat in plaats daarvan leeg.
- Ook een nieuwe schets op de plaat begint op de actieve plaat: het schetsvlak toont die plaat met de lichamen erop, en het afgemaakte lichaam staat daar.
- {{ui:plates.moveLeft}} en {{ui:plates.moveRight}} veranderen de volgorde, de lichamen gaan mee met hun plaat. {{ui:plates.remove}} haalt de actieve plaat weg; haar lichamen komen op dezelfde plek op de eerste plaat. De volgende plaat, of de vorige als het de laatste was, wordt actief en het beeld draait ernaartoe.
- {{ui:plates.hide}} verbergt of toont alle lichamen op de actieve plaat samen met het plaatvlak bij meerdere platen, in één stap ongedaan te maken ([[Ctrl]]+[[Z]]). [[Shift]] en klik verbergt alle andere platen of haalt ze terug; verborgen lichamen worden niet geëxporteerd.
- {{ui:plates.arrange}} legt de geselecteerde lichamen, of alle, rij voor rij op de platen, de grootste eerst, 5 mm uit elkaar, en voegt platen toe zolang die nodig zijn. Een lichaam dat groter is dan een plaat blijft staan.
  Een selectie begint op de plaat waar ze staat, of op de actieve plaat als ze over meerdere verdeeld is, en gaat verder op de volgende platen, nooit terug naar eerdere; wat daar geen ruimte vindt, blijft staan.
- {{ui:plates.perRow}}, de lijst ernaast, bepaalt hoeveel platen in een rij staan: acht platen kunnen in twee rijen van vier staan. De volgende rij ligt ervoor en de lichamen gaan met hun plaat mee; Ongedaan maken herstelt de rijen en de lichamen samen.
- {{ui:plates.export}} schrijft de actieve plaat met één klik als 3MF, onder de naam van de plaat en ongeacht wat er geselecteerd is. [[Shift]] en een klik opent het exportvenster met die plaat gekozen, voor een ander formaat.
- Met een gekozen printer wordt elk lichaam tegen zijn eigen plaat gecontroleerd, en de bouwhoogte telt vanaf het laagste lichaam op die plaat. Een plaat met een lichaam dat niet past, toont haar getal in rood.
- In de eigenschappen tellen X en Y vanaf het midden van de eigen plaat van het lichaam.

Het exportvenster biedt dan {{ui:export.plates}}: alle platen in één bestand, naast elkaar zoals in het ontwerp; één bestand per plaat (STL, 3MF en OBJ), bij het downloaden ingepakt in een ZIP en met {{ui:export.saveToShared}} als losse bestanden in de map geschreven; of één enkele plaat, gezet waar de eerste plaat ligt. Een slicer opent elk bestand als één plaat; wie de platen na elkaar print, neemt dus de bestanden per plaat. In OrcaSlicer zet ‘Rangschikken’ in een 3MF van alle platen lichamen die niet samen op één plaat passen, elk op een eigen plaat. Lichamen tussen platen verplaatsen en verdelen, platen ordenen en een plaat verwijderen kun je ongedaan maken; een lege plaat toevoegen en een plaat benoemen worden zonder stap voor ongedaan maken met het ontwerp bewaard.

## Raster en vastklikken

Het raster toont de grootte van de plaat. Rechtsonder staat de **snapstap**: verplaatsen en schalen klikken vast in stappen van die grootte, bijvoorbeeld 1 mm. Maak hem kleiner voor fijn werk en groter voor grof schikken. {{ui:editor.tool.snapToGrid}} in het lint verplaatst de geselecteerde vormen achteraf naar het dichtstbijzijnde rasterkruispunt. Tijdens het verplaatsen klikken vormen ook vast aan andere vormen, zie [Selecteren en schikken](chapter:select-and-arrange). Zonder muis: [[Alt]]+[[1]] tot [[Alt]]+[[0]] kiezen het item met dat nummer in het menu ([[Alt]]+[[1]] zet vastklikken uit), en [[,]] en [[.]] maken de stap een maat fijner of grover. Dat werkt ook in een schets.
Een korte klik met de middelste muisknop, zonder de muis te bewegen, opent het menu met rasterstappen direct bij de muisaanwijzer, ook in een schets; slepen met de middelste knop ingedrukt verschuift de weergave zoals voorheen. In de 3D-editor heeft de titelregel ook de schakelaar mm / in, zodat je tussen millimeters en inches wisselt zonder dat het menu sluit.

> **Tip:** Stop met draaien als je onderdelen precies op elkaar laat aansluiten. Ga met de cijfertoetsen naar het rechte aanzicht van boven of voren en druk op [[O]] voor de platte weergave. Dan zie je meteen of twee randen echt gelijk liggen.

### Het instellingenvenster

Het tandwiel in de titelregel ({{ui:editor.workspaceSettings}}) opent de instellingen. Links staan negen onderdelen: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} en {{ui:backups.settingsTitle}}. Een wijziging telt meteen. {{ui:workspace.makeDefault}} onderaan bewaart de huidige instellingen als standaard, zodat een nieuw ontwerp ermee begint. Een bestand dat je opent, brengt zijn eigen instellingen mee; {{ui:workspace.useMyDefault}} ernaast zet je bewaarde kleuren, raster, nauwkeurigheid, uitlijnraster en de rest op het geopende ontwerp en houdt daarbij zijn eenheden en schaal (nauwkeurigheid en uitlijnraster komen mee bij dezelfde eenheden). Heeft je standaard een printer, dan komt die printer mee met zijn plaatgrootte; zonder printer houdt het ontwerp zijn plaat en printer. {{ui:workspace.close}} rechtsboven sluit het venster. Dit deel loopt de instellingen een voor een door. Op de startpagina opent {{ui:dashboard.settings}} bovenaan hetzelfde venster zonder ontwerp: daar gaat elke wijziging meteen naar je standaard voor nieuwe ontwerpen, en de knoppen die instellingen tussen een ontwerp en de standaard verplaatsen, ontbreken. De onderdelen die bij deze browser horen, zoals {{ui:backups.settingsTitle}}, zijn er ook; alleen wat een geopend ontwerp nodig heeft ontbreekt: de lijst met eerdere versies, de lijsten met lintknoppen en favorieten, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} en de opname van de 3D-muis.

{{ui:profiles.title}} erboven bewaren meerdere sets instellingen, bijvoorbeeld één per printer. {{ui:profiles.save}} bewaart de instellingen van het venster onder een naam, tot twaalf in deze browser; {{ui:profiles.apply}} zet ze op het geopende ontwerp zoals {{ui:workspace.useMyDefault}}, met de printer met zijn plaat en de snapstap erbij. Het instellingenbestand neemt ze mee.

{{ui:workspace.exportSettings}} bewaart de instellingen van het venster in een bestand (layerling-settings-<datum>.json): de kleuren, het raster, de schaduwen, de camera en de standaardwaarden van vormen, samen met het thema, de grootte van de werkbalk, de hoek van de weergavekubus, de vormkleuren en de speling van elke printer. Op een andere computer, of na gegevensverlies van de browser, leest {{ui:workspace.importSettings}} het bestand weer in: het wordt je standaard voor nieuwe ontwerpen en komt op het geopende ontwerp, zoals bij {{ui:workspace.useMyDefault}}. Je eigen toetsen uit de sneltoetsen gaan mee.

{{ui:workspace.search}} boven de onderdelen vindt een instelling zonder dat je het onderdeel kent. Typ **zoom** en rechts staan alle instellingen die ermee te maken hebben, uit alle onderdelen onder elkaar. Je kunt ze daar meteen wijzigen. Er wordt gezocht in namen, uitleg en de keuzes van de menu's. Het getal naast een onderdeel zegt hoeveel instellingen daar gevonden zijn; een klik op het onderdeel opent het helemaal, met de treffers gemarkeerd. [[Esc]] of het kruisje wist de zoekopdracht.

### Weergave: thema en kubus

{{ui:workspace.theme}} bepaalt het kleurenschema van het hele programma: {{ui:workspace.themeSystem}} volgt je computer, de andere zijn {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} en {{ui:workspace.themeGraphite}}. Je kunt het ook rechtsboven in de editor wisselen.

![De editor in het kleurenschema Zilver: neutraal grijze vlakken en een lichte werkruimte.](shot:editor-silver)

{{ui:workspace.shapeColors}} zet de kleur waarmee een nieuwe vorm begint op de plaatjes van de vormenbibliotheek (de kleur van zijn soort, of die je met {{ui:inspector.saveDefaults}} bewaarde). Zet het uit als je liever grijze plaatjes hebt; je browser onthoudt de keuze.

{{ui:workspace.viewCubePosition}} onder {{ui:workspace.appearance}} zet de weergavekubus in een andere hoek van het werkvlak: {{ui:workspace.viewCubePositionTopLeft}} (zoals het altijd was), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} of {{ui:workspace.viewCubePositionBottomRight}}. In elke hoek behalve linksboven schuift de weergavebalk omhoog naar de plek die de kubus vrijliet. Rechtsonder staat de kubus net boven de {{ui:inspector.snapGrid}}-knop. Zolang rechts de eigenschappen van een vorm open zijn, wijkt een kubus aan de rechterkant links ervan uit. De hoek wordt in deze browser bewaard en geldt voor elk ontwerp. In een smal venster, zoals op een telefoon, is de instelling verborgen en blijft de kubus linksboven.

{{ui:workspace.viewCentredOnOpenArea}} (staat vanaf het begin aan) centreert de 3D-weergave op het deel dat het eigenschappenpaneel rechts vrijlaat. Gecentreerd op de hele breedte staat het model links van het midden en lopen de lijnen naar een punt achter het paneel, zodat de horizon scheef kan lijken terwijl het beeld niet gekanteld is. De ruimte voor het paneel blijft ook vrij als er niets is geselecteerd, zodat er bij het selecteren niets verschuift; de weergave glijdt alleen wanneer het paneel wordt geminimaliseerd, losgetrokken of weer vastgezet. De keuze geldt voor alle ontwerpen in deze browser.

### Lint: grootte en knoppen

{{ui:workspace.toolbarSize}} onder {{ui:workspace.ribbon}} maakt de knoppen van het lint bovenaan, het vormenmenu daarvan, de weergavebalk links en het eigenschappenpaneel rechts kleiner of groter: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (zoals het altijd was) of {{ui:workspace.toolbarSizeLarge}}. Klein laat op een laptop meer ruimte voor het werkvlak; groot is makkelijker te raken op een groot scherm of met een vinger. Met grote knoppen klappen meer groepen van het lint in tot één knop als het venster er te smal voor is; pas als dat niet genoeg is, of met {{ui:editor.ribbonPin}}, gaan ze naar een tweede rij. De grootte staat op het tabblad {{ui:workspace.ribbon}} van de instellingen, wordt in deze browser bewaard en geldt voor elk ontwerp.

{{ui:workspace.ribbonButtons}} haalt de groepen en knoppen die je nooit gebruikt uit het lint. Klik op een groep om de lijst te openen: {{ui:workspace.ribbonGroupShown}} haalt de hele groep weg, het vinkje naast een knop alleen die knop. {{ui:workspace.ribbonShowAll}} zet alles terug. Een groep zonder knoppen verdwijnt en de andere schuiven op, zodat er meer van het lint op één rij past.

![De pagina Lint in de instellingen van de werkruimte, met de lijst van groepen en knoppen die uit het lint kunnen worden gehaald.](shot:settings-ribbon)

Wat je weghaalt, ontbreekt alleen in het lint: het zoeken naar opdrachten ([[Ctrl]]+[[K]]) vindt het nog en de toets voert het nog uit. De pijlen naast een groep schuiven hem in de lijst omhoog of omlaag en dus langs het lint; {{ui:workspace.ribbonResetOrder}} brengt de oorspronkelijke volgorde terug. De pijlen naast een knop verplaatsen hem op dezelfde manier binnen zijn groep. Help blijft altijd. De groep Vormen kun je net als elke andere groep verplaatsen en weghalen; het paneel opent dan nog via het zoeken naar opdrachten. Deze browser onthoudt de keuze, en ze gaat mee in het bestand van {{ui:workspace.exportSettings}}. Ze geldt voor de 3D-editor; de schets heeft een eigen balk. Daar staan {{ui:editor.group.clipboard}} en {{ui:editor.group.history}} vooraan, zolang ze in de 3D-balk vóór {{ui:editor.group.shapes}} staan; achter {{ui:editor.group.shapes}} geplaatst, blijven ze achter {{ui:sketch.group.select}}.

Een groep waaruit je knoppen hebt weggehaald, toont een kleine pijl aan de onderrand. Houd de muis erop of tik erop, en die knoppen gaan eronder open, klaar voor gebruik. Bij een ingeklapte groep zit de pijl aan de rand van het geopende vak. {{ui:workspace.ribbonMore}} boven de lijst schakelt de pijl uit. Een groep die helemaal is weggehaald, heeft geen pijl, en de eenvoudige modus ook niet.

{{ui:workspace.ribbonFold}}, onder {{ui:workspace.ribbonGroupShown}} in de lijst van een groep, bepaalt wat de groep doet als het venster geen ruimte heeft voor allemaal. {{ui:workspace.ribbonFoldAuto}} is de standaard: de minst gebruikte groepen klappen eerst in. {{ui:workspace.ribbonFoldAlways}} houdt de groep ingeklapt tot één knop, ook in een breed venster, zodat hij weinig ruimte inneemt en toch bij de hand is. {{ui:workspace.ribbonFoldKeep}} laat hem pas na alle andere inklappen. {{ui:workspace.ribbonResetOrder}} zet ook deze keuze terug. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} en {{ui:editor.section.surface}} zijn vier eigen groepen: elke groep kun je apart verplaatsen, inklappen en weghalen. {{ui:workspace.ribbonFoldAll}} boven in de lijst klapt alle groepen tegelijk in, zodat het lint kort blijft en elke groep onder de muis opengaat; {{ui:workspace.ribbonUnfoldAll}} maakt dat ongedaan.

Hetzelfde kan in het lint zelf: klik met rechts op de naam van een groep (op een tablet: even vasthouden). In het menu kies je hoe de groep inklapt, schuif je hem naar links of rechts, haal je hem uit het lint of open je {{ui:ribbonMenu.settings}} Een groep die eruit is gehaald, zet je in de instellingen terug. De eenvoudige modus heeft dit menu niet.

{{ui:favorites.title}} zet het gereedschap dat je het meest gebruikt, uit elke groep, op één plek. Klik met rechts op een knop van het lint of een vorm in de bibliotheek en kies {{ui:favorites.add}}; op een tablet houd je hem in plaats daarvan even ingedrukt. De ster naast een knop in de lijst hierboven doet hetzelfde. De favorieten staan als eigen groep naast {{ui:editor.group.file}}. Sleep de naam omlaag in de weergave, en ze zweven als balk boven de weergave, net als de meetbalk: de eerste knop klapt hem in, slepen aan die knop verplaatst hem, en losgelaten boven het lint gaat hij daar terug. De greep rechtsonder bepaalt hoeveel knoppen naast elkaar staan, van één kolom tot één rij. Sleep een favoriet op een andere om de volgorde te wijzigen (op een tablet houd je hem even ingedrukt en verplaats je hem dan), of klik er met rechts op. Een favoriet blijft, ook als je zijn knop uit zijn eigen groep haalt. Alles blijft in deze browser en gaat mee in het bestand van {{ui:workspace.exportSettings}}. Haal je in de instellingen onder {{ui:favorites.title}} het vinkje bij {{ui:workspace.ribbonGroupShown}} weg, dan verdwijnen de favorieten uit het lint en ook als zwevende balk; de bibliotheek houdt haar favorieten, en wat je hebt gemarkeerd blijft in de lijst van de instellingen staan.

### Weergave: snelle modus

{{ui:workspace.fastMode}} is voor tragere computers. Het zet schaduwen, randlijnen op alle lichamen en de naloop van de camera uit en tekent de weergave alleen op schermresolutie. Je eigen instellingen blijven bewaard voor later, en de schakelaars die het overneemt, zeggen {{ui:workspace.offInFastMode}} zolang het aan staat. Wat verder helpt op een trage computer, staat hieronder bij "Als layerling traag aanvoelt".

### Weergave: kleuren van het werkgebied en de schets

De kleuren van het werkgebied stel je in onder {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} en {{ui:workspace.surfaceColor}} voor het lichte thema (de donkere thema's houden hun eigen), naast de rasterkleur onder {{ui:workspace.workplane}}. Elke kleur is een knop die de kleur toont. Een klik opent een klein venster met het kleurvlak, een rij kant-en-klare kleuren, een veld voor de hexwaarde en een pijl die de kleur terugzet naar waarmee layerling begon. [[Enter]] neemt een getypte hexwaarde over, net als een klik buiten het venster.

De schetsweergave heeft eigen kleuren: {{ui:workspace.sketchBackground}} voor het venster rond het blad, {{ui:workspace.sketchPlateColor}} voor het blad onder het raster en {{ui:workspace.sketchGridColor}}, allemaal voor het lichte thema. {{ui:workspace.sketchGridMajorColor}} geeft de donkerdere rasterlijnen van de schets een eigen kleur; zonder die kleur worden ze uit de rasterkleur getekend. {{ui:workspace.sketchMatch}} neemt de kleuren van het werkgebied in één klik over, ook die van de donkerdere lijnen. Het instellingenvenster opent ook terwijl je een schets tekent; daar zie je de nieuwe kleuren meteen.

{{ui:workspace.classicLook}} richt het werkgebied in zoals Tinkercad het toont: witte ondergrond, een lichtblauw millimeterraster met elke centimeter een donkerdere lijn, zwarte randlijnen, licht van boven met zachte schaduwen. Elke waarde kun je daarna nog los wijzigen. Ze beginnen allemaal zoals layerling er altijd uitzag, en wat bij je past, hangt af van je monitor.

![De instellingen onder Weergave: achtergrond- en werkvlakkleuren voor het lichte thema, en de schakelaar voor randlijnen op alle lichamen.](shot:settings-appearance)

![De editor in het donkere kleurenschema. Het kleurenschema stel je rechtsboven in: Systeem, Licht, Zilver, Donker of Grafiet.](shot:editor-dark)

### Weergave: aspijlen en randlijnen

{{ui:workspace.showAxes}} (standaard aan) tekent drie pijlen in de linkervoorhoek van de plaat: **X** in rood naar rechts, **Y** in groen naar achteren en **Z** in blauw omhoog, zoals de positievelden tellen. Dat is de rechterhandregel die ook Tinkercad, CAD-programma's en de slicers gebruiken. Met het werkvlak op een vlak volgen ze dat. Zet ze hier uit als ze je in de weg zitten. Zolang de pijlen aan staan, krijgt ook het middenkruis van het raster hun kleuren: de lijn langs X rood, die langs Y groen. Zo zie je ook bij een klein onderdeel meteen welke kant elke as op loopt. Ook in de schets krijgen de twee nullijnen deze kleuren.

{{ui:workspace.edgeLines}} tekent een omtrek op elk lichaam, in de kleur van {{ui:workspace.edgeColor}} (eerst zwart, zoals in Tinkercad): dat helpt als donkere kleuren in elkaar overlopen. Het staat standaard uit, en zeer grote geïmporteerde meshes worden overgeslagen.

![Drie donkere lichamen met randlijnen aan: de omtrekken houden ze uit elkaar.](shot:edge-lines)

{{ui:workspace.strongHoles}} tekent gaten in een donkerder grijs, minder doorzichtig en met een donkere lijn eromheen. Dat helpt als een gat tussen doorzichtige lichamen moeilijk te vinden is. Anders dan de randlijnen blijft het in de snelle modus aan.

{{ui:workspace.holeOpacity}} daaronder bepaalt hoe dicht gaten worden getekend, van 10 tot 90 procent. Lager laat beter zien waar een gat een lichaam raakt. In het begin staat het op automatisch: 52 procent, of 72 met {{ui:workspace.strongHoles}}; een dubbelklik op de schuifregelaar zet het daarop terug.

{{ui:workspace.holeColor}} vervangt het grijs van gaten die nog niet gegroepeerd zijn. {{ui:workspace.holeColorBody}} tekent elk gat in de kleur die het als massief lichaam heeft, {{ui:workspace.holeColorCustom}} tekent ze allemaal in de kleur die je onder {{ui:workspace.holeColorOwn}} kiest. Gekleurde gaten hebben altijd een donkere lijn eromheen, zodat je ze niet voor doorzichtige lichamen aanziet, en {{ui:workspace.strongHoles}} maakt ze dan alleen nog dichter. Alleen de weergave verandert, niet de lichamen en niet wat je exporteert.

{{ui:workspace.surfaceOpacityBelow}} maakt het werkvlak alleen dunner terwijl je er van onderen naar kijkt: van 100 procent (als van boven) tot 0 procent, waarbij alleen het raster blijft. Dubbelklik op de schuifregelaar om terug te gaan naar 100.

{{ui:workspace.flushFaces}} bepaalt hoe vlakken in hetzelfde vlak worden getekend. {{ui:workspace.flushFacesHatch}} (standaard) houdt het beeld rustig en markeert overlappende platte vlakken van geselecteerde lichamen tegenover alle andere zichtbare lichamen met een diagonale arcering; gebogen vlakken en zeer fijne meshes met meer dan 20.000 driehoeken worden overgeslagen. {{ui:workspace.flushFacesCalm}} gebruikt dezelfde kleine diepteverschuivingen zodat gelijke vlakken van gaten, geselecteerde en niet-geselecteerde lichamen rustig blijven zonder flikkeren of markeringen. {{ui:workspace.flushFacesFlicker}} schakelt de diepteverschuiving uit zodat gelijke vlakken flikkeren (het uiterlijk verschilt per grafische kaart en browser). Geldt voor alle ontwerpen in deze browser. Waar vlakken van twee lichamen gelijk liggen, selecteert een klik op die plek het kleinste lichaam; alleen een gat, of anders het lichaam dat al geselecteerd is, gaat voor. Datzelfde lichaam wordt daar ook getekend (behalve met {{ui:workspace.flushFacesFlicker}}).

### Weergave: licht en schaduwen

{{ui:workspace.showShadows}} zet de slagschaduwen aan en uit. Twee schuifregelaars bepalen hoe de lichamen belicht worden. {{ui:workspace.shadowStrength}} bepaalt hoe donker de slagschaduwen zijn, en {{ui:workspace.shadeContrast}} verschuift licht van het gelijkmatige omgevingslicht naar het hoofdlicht: richting "krachtig" worden de schaduwkanten donkerder en tekenen de schaduwen zich sterker af, richting "zacht" wordt alles vlakker. Helemaal bovenaan wordt het contrast heel sterk, zodat schaduwkanten en schaduwen echt donker worden. {{ui:workspace.shadowSoftness}} maakt de randen van de schaduwen zacht in plaats van scherp. {{ui:workspace.lightAzimuth}} draait het hoofdlicht rond de plaat (0° van voren, 90° van rechts), en {{ui:workspace.lightElevation}} tilt het op; bij 90° staat het recht boven de plaat zoals in Tinkercad, en vallen de schaduwen recht onder de lichamen. {{ui:workspace.softLighting}} laat het meeste licht komen van waar je kijkt en draait mee met de weergave: geen vlak blijft donker, en een naar boven gericht vlak in een donkere kleur wordt niet meer wit overbelicht. Het hoofdlicht blijft een beetje voor de schaduwen, en de contrastregelaar werkt nog steeds. Zie je met laag ingesteld licht nog een heldere reflectie, zet {{ui:workspace.lightElevation}} dan op 90°: dan lijkt het op Tinkercad. {{ui:workspace.lightReset}} zet alles terug.

### Weergave: maten op het werkvlak

{{ui:workspace.showMoveDimensions}} toont hoeveel je verschuift tijdens het slepen, {{ui:workspace.showOriginDimensions}} de afstanden van de selectie tot de oorsprong van de plaat, ook met meerdere lichamen geselecteerd. Met {{ui:workspace.dimensionsAlwaysVisible}} blijven deze maten — en de hoogte boven de plaat als een lichaam daar niet op staat — altijd zichtbaar, niet alleen tijdens het slepen. Zolang een gedraaid lichaam geselecteerd is, staan zijn hoeken eronder op het werkvlak; {{ui:workspace.showRotationAngles}} zet dat uit. Meer in [Meten en notities](chapter:measuring-and-notes).

### Bediening: selecteren en verplaatsen

{{ui:workspace.selectBeforeMoving}}: een lichaam moet dan eerst geselecteerd zijn, en pas het volgende slepen verplaatst het. Dat helpt als kinderen of gehaaste handen lichamen aanraken, en op een touchscreen.

{{ui:workspace.frameByDirection}}: een kader dat je naar rechts trekt, selecteert alleen wat er helemaal binnen ligt, een kader naar links alles wat het raakt (gestippeld getekend), zoals in SketchUp.

{{ui:workspace.doubleClickOpensSketch}} bepaalt of een dubbelklik op een geëxtrudeerde schets de schets weer opent, zoals in Tinkercad, en {{ui:workspace.doubleClickOpensGroup}} of een dubbelklik op een groep of bundel die opent om te bewerken. {{ui:workspace.doubleClickCentersView}} bepaalt of een dubbelklik op het lege werkvlak de weergave naar die plek verschuift.

{{ui:workspace.objectSnap}} laat de randen en het midden van een vorm vastklikken aan andere vormen terwijl je hem sleept; het rastermenu rechtsonder heeft dezelfde schakelaar. {{ui:workspace.cruise}} laat een nieuwe vorm aan de muisaanwijzer hangen en neerkomen op het vlak eronder, zoals Cruise in Tinkercad; uitgeschakeld verschijnt een nieuwe vorm in het midden van de plaat. Meer in [Selecteren en schikken](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (in het rastermenu: {{ui:inspector.snapHighlight}}) zet tijdens het slepen of vergroten op elke lijn waaraan een vorm vastklikt een dun, doorzichtig vlak, sterker waar een heel vlak gelijkligt. Het staat uit tot je het aanzet.

{{ui:workspace.pasteCentered}}: Bij het plakken komen de delen samen in het midden van het werkvlak en worden erop neergezet, in plaats van op de plek waar ze vandaan kwamen. Handig voor delen uit andere programma's, die ver van de bouwplaat kunnen belanden.

{{ui:workspace.moveAlongShapeAxes}}: Met een gedraaide of gekantelde vorm geselecteerd verplaatsen de pijltjestoetsen, slepen en de rode, groene en omhoog/omlaag-grepen hem langs zijn eigen assen in plaats van langs het raster, en de roze hulplijnen lijnen hem uit op vormen die op dezelfde manier gedraaid zijn. Houd [[J]] ingedrukt om in plaats daarvan langs het raster te verplaatsen.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Terwijl een gedraaide of gekantelde vorm langs zijn eigen assen beweegt ([[J]] ingedrukt, of met {{ui:workspace.moveAlongShapeAxes}} aan), wordt een werkvlak getoond dat met de vorm is uitgelijnd. Het is alleen een hulp: het werkvlak en de plek waar nieuwe vormen komen blijven zoals ze zijn.

### Bediening: muis en camera

{{ui:workspace.zoomSpeed}} is een schuifregelaar van langzaam naar snel: hoe snel het wieltje en het trackpad zoomen; de zoomknoppen en -toetsen houden hun eigen kleine stappen. {{ui:workspace.panSpeed}} is ook een schuifregelaar van langzaam naar snel: hoe snel de weergave de muis volgt als je hem verschuift; in het midden blijft het punt dat je pakt onder de cursor. {{ui:workspace.cameraInertia}}: als je de muis loslaat, draait of verschuift de weergave nog even door en remt zacht af. Uitgeschakeld stopt hij meteen, zoals in Tinkercad en Fusion 360.

### Opslaan en exporteren

{{ui:workspace.stlAsDownload}}: Chrome en Edge schrijven een STL/3MF elke keer naar hetzelfde bestand. Zet dit aan voor een gewone download: de browser nummert de bestanden dan, naam (1).stl, naam (2).stl.

{{ui:workspace.lylAsDownload}}: Op sommige pc's geeft het opslagvenster van Chrome en Edge geen bestand terug. Zet dit aan om het over te slaan: Exporteren > LYL, [[Ctrl]]+[[S]] en Opslaan als zetten het ontwerp dan altijd in de map Downloads.

{{ui:workspace.confirmTabClose}}: Is er een ontwerp open, dan stelt de browser bij het sluiten of herladen van het tabblad zijn eigen vraag "Site verlaten?". Je ontwerpen worden na elke wijziging toch opgeslagen, de vraag is alleen een herinnering. De tekst bepaalt de browser.

### Weergave: het beeld

{{ui:workspace.startInPerspective}}: de editor opent dan in het perspectiefaanzicht, niet in het vlakke.

{{ui:workspace.startWithScrollbars}}: een ontwerp opent dan met de schuifbalken van de weergave. De instelling wordt met het ontwerp en met {{ui:workspace.makeDefault}} bewaard.

{{ui:workspace.showViewBar}}: uitgeschakeld ontbreekt de weergavebalk in de 3D-editor; de schets houdt de zijne. De meetgereedschappen verdwijnen mee, tenzij {{ui:workspace.measureBar}} aan staat: dan staan ze in een eigen balk, die je aan de pijl versleept en met een klik erop inklapt. Beide worden in deze browser bewaard, niet in het ontwerp.

{{ui:workspace.viewBarOpensOnHover}}: een ingeklapte weergavebalk klapt open zolang de muis boven zijn pijl is en klapt kort nadat de muis hem verlaten heeft weer in, tenzij een van zijn hulpmiddelen in gebruik is. Een klik op de pijl terwijl hij zo open is, houdt hem open. Dit geldt alleen voor de muis; op een aanraakscherm opent een tik de balk zoals voorheen.

{{ui:workspace.showStepNotices}}: na een stap zoals samenvoegen zegt een korte melding linksboven in de weergave wat er gebeurd is en biedt {{ui:shortcuts.undo}} aan. Uitgeschakeld blijven deze meldingen weg; meldingen die iets van je vragen of een probleem melden verschijnen nog steeds, en {{ui:editor.tool.undo}} in het lint noemt de stap nog als je erop wijst.

{{ui:workspace.showHoverHints}}: de kleine labels die verschijnen als de muis stilstaat op een knop, een greep of een pijl. Uitgezet blijven ze overal weg; de vraagtekens en het zoeken naar opdrachten ([[Ctrl]]+[[K]]) leggen de gereedschappen nog steeds uit. Staan ze uit, dan houdt {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} eronder de hints in het lint, de weergavebalk en de vensters en haalt ze alleen weg boven de 3D-weergave en de schets.

{{ui:workspace.showToolCards}}: Laat de muis een seconde op een gereedschap rusten en een kaart zegt wat het doet, bij veel gereedschappen met een afbeelding. Vormen in de bibliotheek en veel instellingen hebben ook een kaart. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) toont dezelfde tekst en afbeelding na een klik, ook op een tablet.

{{ui:workspace.viewCubeKeepsTurn}}: een klik op Boven of Onder van de weergavekubus, of de toetsen 5 en 6, kijkt recht omlaag of omhoog en laat de weergave gedraaid zoals ze staat, afgerond op de dichtstbijzijnde kwartslag. Keek je van rechts naar de plaat, dan blijft de rechterkant onderaan. Uit, zoals bij het begin, ligt de voorkant altijd onderaan.

{{ui:workspace.viewCubeLocksSideView}}: standaard uit. Staat het aan, dan zorgt het ervoor dat een klik op een zijde van de weergavekubus of de toetsen [[1]] t/m [[6]] het beeld vlak op die zijde houdt totdat je het loslaat met [[Esc]], het slotje of dezelfde zijde opnieuw. Uit draait het beeld naar die zijde en blijft het meteen vrij te draaien. Geldt voor alle ontwerpen in deze browser.

{{ui:workspace.startView}} bepaalt de hoek waarin een nieuw ontwerp opent en waarnaar {{ui:camera.home}} teruggaat. Draai en zoom de weergave zoals je hem graag hebt en klik dan op {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} brengt het gewone aanzicht van rechtsvoor terug. Het geldt voor elk ontwerp in deze browser. Een ontwerp dat je opnieuw opent, opent nog steeds zoals je het achterliet.

{{ui:workspace.overhangAngle}} is de hoek vanaf welke een vlak als overhang telt als je Overhangen tonen in het zichtbaarheidsmenu aanzet: die vlakken worden rood-wit gearceerd. 30° is voorzichtig, 70° rekent op goede koeling van de print; 45° is het gebruikelijke begin. Zolang ze getoond worden, zegt een regel onder de weergave wat de steilste overhang is en hoeveel cm² steun nodig heeft.

{{ui:workspace.booleanTriangleLimit}} beperkt hoeveel driehoeken een geïmporteerde mesh mag hebben als je hem snijdt, samenvoegt of doorsnijdt, omdat dat in je browser berekend wordt. Een mesh boven de grens wordt niet verwerkt; vereenvoudig de mesh eerst, of verhoog de grens als je computer het aankan. Een hogere grens kan de editor een paar seconden laten vastlopen.

### Maten: eenheden, schaal en snapstappen

Onder {{ui:workspace.measurement}} stel je de {{ui:workspace.units}} in, de eenheid waarin maten getoond worden ({{ui:workspace.scale}}: millimeter, centimeter of meter metrisch, inch of voet imperiaal), hoeveel decimalen een getal toont ({{ui:workspace.accuracy}}), de {{ui:workspace.snapGrid}} waarop verplaatsen en schalen vastklikken en je eigen snapstappen onder {{ui:workspace.customSnapGrids}}.

Onder {{ui:workspace.measurement}} in de instellingen stel je de {{ui:workspace.units}} in. Met {{ui:units.imperial}} toont layerling elke maat in inches: op de vorm, in het eigenschappenpaneel, op het meetlint en op de liniaal. Het uitlijnraster biedt dan stappen van 1/64 tot 1 inch, en het raster op de plaat wordt in inches getekend (1/8 tot 1 inch, standaard 1/4 inch) met een dikkere lijn bij elke hele inch (bij het raster van 1 inch bij elke hele voet). Onder {{ui:workspace.inchFormat}} kies je of inches als breuk verschijnen zoals in Tinkercad (1 5/8, afgerond op 1/64 inch) of als decimaal getal (1,625), met zoveel decimalen als ingesteld onder {{ui:workspace.accuracy}}. Je kunt beide typen, "1 5/8" inbegrepen. Sneller wisselen tussen millimeters en inches kan met de kleine schakelaar **mm | in** (een derde knop {{icon:BrickUnitIcon}} verschijnt wanneer het ontwerp bouwstenen bevat of de eenheid **stud** gebruikt) naast het {{ui:inspector.snapGrid}} onderaan het eigenschappenvenster: hij verandert de eenheid, het raster van de plaat en de vangstap zoals de instellingen, voor dit ontwerp.

Onder {{ui:workspace.customSnapGrids}} op dezelfde plek voeg je eigen snapstappen toe: een naam en een grootte in millimeters, bijvoorbeeld "Pinafstand 2,54 mm" voor de steek van DIP-chips, pinheaders en gaatjesprint, of "MX Key Unit" met 19,05 mm voor de afstand tussen toetsenbordtoetsen. Het snapstapmenu biedt die maat dan heel, gehalveerd en in vieren (1 ×, ½ × en ¼ ×), zodat je vormen een hele, halve of kwart steek kunt verplaatsen. Wil je alleen de maat zelf, haal dan het vinkje bij {{ui:workspace.customSnapGridParts}} ernaast weg; het menu heeft dan alleen die ene stap. Eigen stappen worden bij het ontwerp bewaard en gaan mee met {{ui:workspace.makeDefault}}. Het menu toont ze na de vaste stappen, in de volgorde van de lijst: sleep een stap aan de greep ervoor, verplaats hem met de pijltjes naast de greep, of zet ze in één keer van klein naar groot met {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Terug in de browser leidt van een ontwerp naar de startpagina. Zet dit uit als een kantelend muiswiel of een zijknop van de muis je per ongeluk uit een ontwerp gooit; Terug houdt het ontwerp dan open, en met de startknop verlaat je het nog steeds. Zolang je de middelste knop ingedrukt houdt om het beeld te verschuiven, wordt Terug sowieso genegeerd.

{{ui:workspace.cornerRulerColor}}: de armen, maatstreepjes en grepen van de winkelhaak krijgen deze kleur, in elk ontwerp in deze browser. Zonder eigen kleur zijn ze bruin in de lichte kleurenschema's en oranje in de donkere; de ronde pijl in het kleurveld zet dat terug.

{{ui:workspace.startWithCornerRuler}}: elk nieuw ontwerp in deze browser begint dan met een winkelhaak in de oorsprong, zie [Meten en notities](chapter:measuring-and-notes). Ontwerpen die je al hebt blijven zoals ze zijn, en een winkelhaak die je uit een ontwerp verwijdert, blijft weg. Daaronder kies je bij {{ui:workspace.startCornerRulerPlace}} {{ui:workspace.startCornerRulerPlace.origin}} of {{ui:workspace.startCornerRulerPlace.plateCorner}}: de winkelhaak beslaat dan de bouwplaat van het ontwerp, met de hoek linksvoor.

### Werkvlak: plaat en printer

{{ui:workspace.printer}} maakt het werkvlak zo groot als de bouwplaat van je printer en markeert lichamen die erbuiten steken, zie [Printen](chapter:printing). {{ui:workspace.showPlateLabels}} schrijft de naam van het ontwerp op de plaat, en de naam en het bouwvolume van de printer als er een printer gekozen is.

{{ui:workspace.printerPlay}} is de ruimte per kant die een geprinte pen nodig heeft om in een geprint gat van je printer te draaien. {{ui:workspace.fitTestMake}} legt de pastest die hem meet op de plaat; de speling van nieuwe deksels, moeren, getapte gaten en andere vormen die in elkaar passen, van de verbinders van {{ui:editor.tool.split}} en van de spelingcontrole begint er dan mee, zie [Printen](chapter:printing). Hij blijft in deze browser, niet in het ontwerp.

{{ui:workspace.size}} geeft de plaat een eigen grootte, met {{ui:workspace.width}} en {{ui:workspace.length}} in millimeters of de eenheid die je koos. Het raster loopt altijd door de oorsprong, zodat de sterkere lijnen op de assen liggen, hoe groot de plaat ook is.

### Werkvlak: raster

{{ui:workspace.showGrid}} toont of verbergt het raster op de plaat. {{ui:workspace.gridBlockSize}} bepaalt de afstand tussen de lijnen, en {{ui:workspace.gridMajorEvery}} of de donkerdere lijn om de 5 of om de 10 rasterstappen komt; {{ui:workspace.gridMajorColor}} geeft die lijn een eigen kleur, en de plaatrand neemt die ook over, net als het middenkruis zolang de {{ui:workspace.showAxes}} uitgeschakeld zijn. {{ui:workspace.gridColor}} is de kleur van de gewone lijnen.

Elke lijn van het raster wordt breder als je inzoomt, zoals in Tinkercad, en blijft zichtbaar als je uitzoomt. Is dat je te veel, zet dan {{ui:workspace.gridLinesGrow}} uit en de lijnen blijven bij elke zoom één pixel breed, zoals in de schets.

Is het raster verdwenen, bijvoorbeeld omdat een kleur op die van de plaat gezet werd, dan brengt {{ui:workspace.resetGrid}} aan het eind van het onderdeel {{ui:workspace.workplane}} zijn zichtbaarheid, kleuren, afstand en lijndikte terug naar de standaard, hier en in de standaard die met {{ui:workspace.makeDefault}} bewaard is.

### Standaardwaarden van vormen

Onder {{ui:workspace.shapeDefaults}} kies je met {{ui:workspace.shape}} een vorm en stel je in hoe hij begint als je hem toevoegt: zijn kleur, breedte, lengte en hoogte. De kleur is dezelfde die {{ui:inspector.saveDefaults}} in de eigenschappen van de vorm bewaart. {{ui:workspace.useAppDefaults}} zet de vorm terug naar waarmee de app hem laat beginnen. Vormen met eigen instellingen tonen die onder {{ui:workspace.shapeDetails}}. De waarden gelden voor nieuwe vormen, niet voor die al op de plaat staan. {{ui:workspace.customLimit}} zet een eigen bovengrens voor hoe groot de grepen en de eigenschappen die vorm mogen maken; leeg gelaten blijven de gewone grenzen.

### Bewaarde geschiedenis

Onder {{ui:workspace.history}} bepaalt de schuifregelaar {{ui:workspace.savedHistory}} hoeveel afgeronde handelingen beschikbaar blijven voor Ongedaan maken nadat je een ontwerp opslaat of opnieuw opent. Standaard zijn dat 100 handelingen per ontwerp. Een lagere grens gooit de oudere ongedaan-maakstappen van het ontwerp definitief weg.

## Als layerling traag aanvoelt

layerling rekent en tekent alles in je browser. Op een oudere computer, met een zwakke videokaart of op meerdere grote schermen kan de weergave daardoor stroef aanvoelen. Dit helpt:

- **{{ui:workspace.fastMode}}** onder {{ui:workspace.appearance}} zet in één keer alles uit wat de weergave veel kost: schaduwen, randlijnen op alle lichamen en het doordraaien van de camera. Ook tekent het de weergave alleen op de eigen resolutie van het scherm, wat op schermen met hoge resolutie tot vier keer minder pixels is. Je eigen instellingen blijven bewaard en gelden weer zodra je het uitzet.
- **De camera blijft doordraaien:** Laat je na het draaien de muis los, dan draait de weergave nog even door en remt zachtjes af. Dat is zo bedoeld, geen haperen. Ben je gewend aan Tinkercad of Fusion 360, zet dan {{ui:workspace.cameraInertia}} uit onder {{ui:workspace.controls}}, en de weergave stopt meteen.
- **Losse schakelaars:** Zonder snelle modus kun je ook alleen {{ui:workspace.showShadows}} of {{ui:workspace.edgeLines}} uitzetten.
- **Gebruik de videokaart:** Open in Chrome `chrome://gpu` (in Edge `edge://gpu`). Naast "WebGL" hoort "Hardware accelerated" te staan. Staat er "Software only", dan is hardwareversnelling uitgeschakeld in de instellingen van de browser. Op Windows kun je onder Instellingen → Systeem → Beeldscherm → Graphics ook "Hoge prestaties" kiezen voor de browser, zodat hij de echte videokaart gebruikt en niet de zwakkere in de processor.
- **Vereenvoudig grote geïmporteerde meshes:** Een model van vele honderdduizenden driehoeken vertraagt elke weergave. Hoe je het uitdunt, staat in het hoofdstuk over bestanden, onder "Een geïmporteerde mesh vereenvoudigen".
- **Sluit andere tabbladen:** Elk open layerling-tabblad en elke andere 3D-pagina deelt dezelfde videokaart.
