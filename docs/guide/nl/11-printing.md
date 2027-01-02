---
title: Voorbereiden op 3D-printen
summary: Je eigen printer kiezen, een waarschuwing krijgen als iets niet past, en het onderdeel goed neerleggen.
---

## Je printer kiezen

Open de instellingen (het tandwiel in de titelrij, {{ui:editor.workspaceSettings}}) en ga naar het onderdeel {{ui:workspace.workplane}}. Onder {{ui:workspace.printer}} kies je je printer uit een lijst van meer dan 230 gangbare modellen, waaronder Bambu Lab, Prusa, Creality, Anycubic, Elegoo en nog veel meer.

![De werkvlakinstellingen met een gekozen printer. Printbed en maximale printhoogte komen uit het slicerprofiel.](shot:settings-workplane)

Er gebeuren drie dingen:

- Het werkvlak krijgt de maat van het printbed.
- In de hoek van het werkvlak verschijnen de naam van de printer en zijn printvolume. Zit de tekst in de weg, zet hem dan uit met {{ui:workspace.showPlateLabels}} onder {{ui:workspace.workplane}}; dat geldt ook voor de naam van het ontwerp linksvoor. Bij een Bambu Lab H2D, H2D Pro, H2C of X2D zijn op de plaat ook de stroken ingekleurd die maar door een van de twee nozzles worden bereikt.
- layerling **waarschuwt** als iets niet past. Wil je onderdelen naast de plaat parkeren zonder de melding, zet dan {{ui:workspace.warnBedOverhang}} uit onder {{ui:workspace.workplane}}; de export waarschuwt nog wel. {{ui:status.bedOverhangOff}} in de melding zelf doet hetzelfde.

De meeste printerprofielen komen uit OrcaSlicer. Werk je liever zonder printer, kies dan {{ui:workspace.printerNone}}. Je kunt de maat van het werkvlak ook met de hand instellen.

Deltaprinters zoals die van FLSun of SeeMeCNC of de Anycubic Predator printen op een rond bed. Met een van hen is het werkvlak ook rond, even breed als het bed, en een lichaam is te groot zodra het over de rand steekt. Een rond lichaam wordt gemeten aan zijn eigen omtrek, niet aan de doos eromheen, dus een cilinder die bijna zo breed is als het bed past nog.

## Als iets niet past

Een lichaam dat over de rand van de printplaat steekt, wordt gemarkeerd. Een melding vertelt welke kanten uitsteken en hoeveel. Hetzelfde geldt als het onderdeel **te hoog** is: de hoogte telt vanaf het laagste lichaam, net zoals de slicer het model neerzet.

![Het blok is breder dan het printbed van de Bambu Lab A1 mini. De melding onderaan zegt hoeveel.](shot:printer-overhang)

De waarschuwing houdt je niet tegen om verder te werken. Het is een hint, zodat je niet pas in de slicer ontdekt dat het onderdeel te groot is. Een onderdeel dat te groot is, kun je vaak splitsen: snijd het in tweeën met {{ui:editor.tool.split}} en print beide helften apart.

De knop {{ui:status.bedOverhangMove}} in de melding zet de objecten die over de zijkant uitsteken terug op de plaat, om al het andere heen; [[Ctrl+Z]] maakt het ongedaan.

Parkeer je opzettelijk onderdelen naast de plaat, klik dan op het kruisje in de melding. De waarschuwing blijft dan weg voor precies deze lichamen. Past een ervan weer en verplaats je het later opnieuw naar buiten, of steekt een ander lichaam uit, dan komt de melding terug. Verborgen lichamen tellen nooit mee, dus de geparkeerde onderdelen verbergen werkt ook.

## Het onderdeel goed neerleggen

Hoe een onderdeel op de plaat ligt, bepaalt zijn sterkte en uiterlijk. Twee gereedschappen in het gebied {{ui:editor.group.arrange}} helpen daarbij:

- {{ui:editor.tool.layFlat}}: klik op een vlak en het onderdeel ligt met die kant naar beneden. De beste printrichting in één klik.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): zet het onderdeel op het werkvlak als het ergens in de lucht zweeft.

Een paar vuistregels voor de richting:

- Grote platte vlakken naar beneden. Die hechten het best.
- Leg lange, belaste onderdelen zo neer dat de lagen niet loodrecht op de belasting lopen. Tussen de lagen is een onderdeel het zwakst.
- Vermijd overhangen die steiler zijn dan 45°, of geef ze support in de slicer.

## Overhangen vinden

In het menu naast het oog ({{ui:editor.visibilityOptions}}) zet **Overhang tonen** de overhangen aan. Elk vlak dat steiler dan 45° naar beneden wijst, wordt dan rood-wit gearceerd: daar zou de printer support nodig hebben. Wat op de plaat rust, blijft vrij. Zo zie je al tijdens het ontwerpen of een bol, een boog of een liggend gat zonder support te printen is; het [druppelgat](chapter:threads-and-mechanics) is precies daarvoor gemaakt. Draai het onderdeel of leg het op een ander vlak met {{ui:editor.tool.layFlat}}, en de arcering volgt meteen.

Hoe steil jouw printer aankan, stel je in bij de instellingen onder {{ui:workspace.appearance}}: van 30° (voorzichtig) tot 70° (voor printers met goede koeling). Een vlak dat in een ander lichaam ligt of erop rust, kan nog gearceerd zijn, maar telt niet mee in de cijfers onder de weergave en niet in de printcontrole: het wordt geprint als de binnenkant van dat lichaam.

## Steunribben voor een schuin onderdeel

Een onderdeel dat schuin op een rand wordt geprint, bijvoorbeeld onder 45°, heeft vaak geen steun nodig: de vlakken zijn steil genoeg. Maar het staat op een smalle rand en kan omvallen. De {{ui:supportRib.title}} houdt het vast: onder het onderste vlak staat op kleine afstand een dunne rib op een ovale voet, en piepkleine bruggen houden het onderdeel vast. Kantel het onderdeel eerst op zijn rand en laat het op de plaat staan.

![Een plaat die onder 45° staand wordt geprint, vastgehouden door een steunrib onder het onderste vlak.](shot:support-rib)

1. Selecteer het onderdeel en klik in het lint in de groep {{ui:editor.section.splitShape}} op {{ui:supportRib.title}}, klik met rechts op het onderdeel of zoek het met [[Ctrl]]+[[K]].
2. Klik op het onderste vlak waar de rib moet staan. Het vlak moet naar beneden kijken, tussen 15° en 75° hellen en tot op de plaat reiken; de rib staat vanaf je klik recht langs het vlak omlaag. Is de onderrand van het onderdeel afgerond of afgeschuind, dan mag het vlak tot 3 mm boven de plaat eindigen: klik op het platte vlak boven de afronding.
3. Stel {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} en {{ui:supportRib.firstLayer}} in zoals in je slicer. De rib is twee nozzlebanen dik, de spleet tot het onderdeel een halve baan; elke brug is één baan breed en precies één laag hoog en ligt op een laag van de print, zodat de slicer hem als één dunne baan print die er netjes af breekt. {{ui:supportRib.height}} zegt hoe ver de rib langs het vlak omhoog reikt (eerst tot halverwege), {{ui:supportRib.bridgeSpacing}} hoe ver de bruggen uit elkaar liggen, in hele lagen.
4. Onder {{ui:supportRib.more}} stel je de dikte, de spleet, de breedte van de bruggen en de dikte van de voet met de hand in (tot dan volgen ze de nozzle en de lagen), en ook de breedte van de voet en de afrondingen aan de voet en bovenaan. Met {{ui:supportRib.bridgeGap}} boven 0 reiken de bruggen niet meer tot in het onderdeel, maar stoppen ze zo ver ervoor, gemeten in de laag: de slicer print dan elke brug als een eigen baan, die het onderdeel vasthoudt met de geplette lijn en zonder spoor loskomt (een halve lijn, 0,2 mm bij een 0,4 mm-nozzle, is een goed begin). Maak {{ui:supportRib.gap}} daarbij breder, zodat de bruggen er nog een stuk van overspannen.
5. {{ui:supportRib.apply}} voegt de rib toe. Met {{ui:supportRib.bundle}} (eerst aan) zijn rib en onderdeel gebundeld: ze bewegen samen en gaan als twee lichamen naast elkaar naar de slicer, in de print verbonden door de bruggen.

De rib is een meshlichaam: om hem te veranderen verwijder je hem en maak je hem opnieuw. Elk gebruik maakt één rib; om voor het aanmaken een ander vlak te kiezen klik je op {{ui:supportRib.repick}}, en voor meer ribben open je het gereedschap opnieuw of herhaal je de rib met {{ui:editor.tool.array}}. De rib mag nergens in het onderdeel lopen en het onderdeel moet op de plaat staan - anders zegt het venster waarom. Je instellingen blijven in deze browser bewaard voor de volgende rib.

{{ui:clearance.title}} en {{ui:printCheck.title}} kennen de rib: dat de bruggen in het onderdeel reiken en dat rib en bruggen dun zijn en één laag hoog over de spleet liggen, is zo bedoeld en wordt niet gemeld. Een rib uit layerling 1.148.0 heeft dit kenmerk nog niet; maak hem opnieuw, dan laten de controles hem weg.

## Wanddikte, speling en afschuiningen

- Wanden moeten minstens twee extrusielijnen breed zijn, dus 0,8 mm bij een nozzle van 0,4 mm. Stevige onderdelen hebben 1,2 tot 2 mm nodig.
- Waar twee onderdelen in elkaar passen, heb je speling nodig: meestal 0,2 tot 0,4 mm, afhankelijk van de printer. Maak een klein testpaar voordat je het grote onderdeel print.
- Veel mensen schuinen de onderste rand die op de plaat ligt licht af. Zo loopt de eerste laag niet uit ("olifantenvoet").

## De speling van je printer: de pastest

Elke printer print gaten iets kleiner en pennen iets dikker dan ze getekend zijn, elk met een eigen maat. De speling die twee geprinte onderdelen nodig hebben, is daarom eerst een gok. Meet hem liever één keer: in de instellingen onder {{ui:workspace.workplane}} legt {{ui:workspace.fitTestMake}} een pastest op de plaat. Dat is een plaatje van 60 × 20 × 4 mm met zeven gaten voor één pen van 5 mm, elk getekend als 5 mm plus twee keer 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 of 0,40 mm, met de waarde in reliëf ernaast, en de pen van 5 mm zelf, die naast het plaatje staat met een kleine afschuining bovenop. Hij bestaat uit gewone vormen, dus hij wordt met de rest van de plaat geprint, zonder support.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Op een printer waarvan het bed heen en weer beweegt, kan de hoge, dunne pen gaan wiebelen, loskomen of onderaan golvend worden, met of zonder brim. Vink dan {{ui:workspace.fitTestBase}} aan voordat je de pasproef maakt: de pen staat zo op een plaatje van 10 mm dat aan het bed blijft hangen. De wand van de houder raakt hij niet, hij staat op een klein nokje in de bodem; buig de pen na het printen heen en weer en hij breekt af.

Print hem zoals hij ligt en steek dan de pen, met de afschuining eerst, in de gaten, te beginnen bij het nauwste. **Het nauwste gat waarin de pen nog draait** geeft de speling van je printer. Typ dat getal in bij {{ui:workspace.printerPlay}} of klik het aan bij de waarden onder het veld. De speling geldt per kant, in millimeters, en de browser bewaart hem voor elk ontwerp; een leeg veld betekent: niet gemeten.
Met meerdere printers kies je eerst onder {{ui:workspace.printer}} de printer waarop je print: elke printer houdt een eigen speling, en nieuw gebruik start van de speling van de printer waarop het ontwerp staat. Een printer zonder eigen speling neemt de speling die is ingesteld toen er geen printer gekozen was.

Vanaf dan beginnen nieuwe toepassingen met de speling in plaats van met de ingebouwde waarde: {{ui:lid.gap}} en {{ui:lid.hingePinPlay}} in het gereedschap {{ui:editor.tool.lid}}, de speling van een nieuwe {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, een nieuw {{ui:shape.bearing}}, {{ui:shape.egg}}, een nieuwe {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} en {{ui:shape.energyChain}} en van het {{ui:prop.uChannelLid}} van een U-kanaal, {{ui:prop.clearance}} van een nieuwe moer of een nieuw getapt gat – twee keer de speling, want dat is de ruimte over de hele diameter – en {{ui:clearance.threshold}} bij {{ui:editor.tool.clearance}}. Net zo de {{ui:split.connectorClearance}} van alle verbinders bij {{ui:editor.tool.split}}. De {{ui:jigsaw.play}} bij {{ui:editor.tool.jigsaw}} begint met dezelfde waarde. Dat geldt ook voor {{ui:adapter.joinGap}} bij {{ui:editor.tool.adapter}} en {{ui:lightLetters.clearance}} bij {{ui:shape.lightLetters}}. Ook {{ui:cutOut.clearance}} bij {{ui:editor.tool.hollow}} met wanden {{ui:shell.direction.outward}} begint daarmee. Zolang zo'n veld die waarde nog heeft, zegt "{{ui:printerPlay.fromFitTest}}" ernaast waar het getal vandaan komt. Een scharnier dat in één stuk geprint wordt en de gewrichten van het gereedschap {{ui:editor.tool.flexi}} houden hun 0,4 mm: in één stuk geprint moeten hun spleten ook tussen de lagen open blijven, en dat meet een los geprinte pen niet. Ruimte om een magneet (behalve de magneten van {{ui:editor.tool.split}}) of een Gridfinity-sleutel in te drukken en ruimte voor een gekochte aansluiting of printplaat houden ook hun eigen waarden. Lichamen die al in een ontwerp staan, veranderen nooit, en een ontwerp dat je opent ook niet.

## Maten op papier controleren

Een onderdeel dat ergens op moet passen - een ventilator, een printplaat, een gatenpatroon - controleer je snel op papier voordat je het in 3D print. Een vel papier kost seconden; een proefprint kost tijd en filament, en klopt een maat niet, dan moet hij opnieuw.

1. Selecteer het onderdeel, klik op {{ui:editor.export}} en kies het formaat **2D**, daarna PDF.
2. Kies bij {{ui:export.drawing.paper}} het papier in je printer, A4, A3, US Letter of US Tabloid. Een grotere tekening wordt over meerdere pagina's verdeeld.
3. Print op 100 % of "werkelijke grootte", nooit "aanpassen aan pagina".
4. Meet een totaalmaat op het blad na met een liniaal. Klopt die met het getal ernaast, dan is de afdruk op ware grootte: leg het echte onderdeel erop.

Wat het papier niet laat zien, zijn de afwijkingen van je 3D-printer: het plastic krimpt iets en gaten worden krapper. Dat laat de passingtest hierboven zien. Meer over de tekening in [Bestanden, opslaan en delen](chapter:files-and-saving).

## De print controleren

{{ui:editor.tool.printCheck}}, naast {{ui:editor.tool.clearance}} onder {{ui:editor.group.print}}, bekijkt de geselecteerde objecten, of alle zichtbare als niets geselecteerd is, en zegt in één venster wat er bij het printen mis zou gaan. Elk van de vijf regels is groen als hij niets vond, en oranje met wat en waar als hij wel iets vond:

- **{{ui:printCheck.thin.title}}**: plekken dunner dan twee lijnen van de nozzle - 0,8 mm bij een nozzle van 0,4 mm. De slicer laat zo'n wand weg of print hem als één zwakke lijn. Kies bovenaan het venster onder {{ui:printCheck.nozzle}} je nozzle (0,2 tot 0,8 met één klik, elke andere in het veld). De dunne plekken worden rood met een licht raster op de lichamen geschilderd, en de regel noemt de dunste plek en hoeveel oppervlak te dun is. Plekken kleiner dan 1 mm² en scherpe randen, zoals die van een wig, tellen niet mee.
- **{{ui:printCheck.floating.title}}**: een lichaam, of een los deel ervan, dat de plaat noch een ander deel raakt (op 0,05 mm na). Het zou in de lucht geprint worden. Een deel dat op een staand deel ligt, is in orde. Ook een deel dat helemaal onder het werkvlak ligt, staat hier: daarvan wordt niets geprint.
- **{{ui:printCheck.contact.title}}**: een deel op de plaat waarvan de eerste laag erg klein is voor zijn hoogte, zoals een bol of een kegel op zijn punt. Het kan tijdens het printen loskomen. De controle waarschuwt onder 0,5 mm² standvlak, 0,1 mm boven de plaat gemeten, per millimeter hoogte: een bol zit daar altijd onder, een kubus van 10 mm heeft 10.
- **{{ui:printCheck.overhang.title}}**: dezelfde getallen als bij **Overhang tonen**, met de hoek die daar is ingesteld.
- **{{ui:printCheck.openMesh.title}}**: een geïmporteerde mesh met open randen, of randen waar drie of meer vlakken aan zitten. De slicer moet dan raden waar binnen is.
  Wanneer de openingen klein zijn of kleine vlakke kieren zijn, sluit {{ui:printCheck.openMesh.closeHoles}} ze in één stap voor ongedaan maken en controleert daarna of het net gesloten is; grote openingen blijven open.

![Een bak waarvan de rechterwand maar 0,6 mm dik is: Print controleren kleurt hem rood en noemt hem in het venster.](shot:print-check)

{{ui:printCheck.show}} bij een regel brengt de camera erheen; het selecteert de zwevende delen, die met weinig houvast en de open meshes, en bij de overhangen zet het **Overhang tonen** aan. Zolang een bevinding te zien is, staat er {{ui:printCheck.hide}} op de knop en haalt een klik haar weer weg, zodat je één bevinding apart kunt bekijken. De dunne wanden zijn vanaf het begin te zien. Als het venster sluit, staat **Overhang tonen** weer aan of uit zoals ervoor (zet je het tussendoor met de hand om, dan blijft het zo). Lichamen die overlappen worden samengevoegd gecontroleerd, zoals de slicer ze samenvoegt. Verander je het ontwerp terwijl het venster open is, dan staat er {{ui:printCheck.stale}}; klik daarop of op {{ui:printCheck.checkAgain}}. [[Esc]] sluit het venster. Aan het ontwerp verandert niets. Een AI doet dezelfde controle met `layerling_check_print`. Het venster controleert alleen, het print en bewaart niets: om te printen exporteer je het ontwerp voor je slicer met {{ui:editor.export}} in de groep {{ui:editor.group.file}}. {{ui:printCheck.openExport}} in het venster sluit de controle en opent de export.

### Printanalyse en laagweergave

{{ui:editor.tool.layerCheck}}, naast {{ui:editor.tool.printCheck}}, gaat een stap verder: het snijdt de geselecteerde objecten (of alle zichtbare) in de lagen die je printer legt en vergelijkt elke laag met die eronder, in één keer. Je hoeft niet door lagen te bladeren om een probleem te vinden: het venster toont zijn **bevindingen**, eerst de problemen (rood), dan de hints (geel), van onder naar boven. Elke regel zegt waar en hoe erg, bijvoorbeeld "Laag 83–97 (16,6–19,4 mm): Overhang 62°, 1,4 cm²", en wat helpt. Lagen achter elkaar met hetzelfde probleem op dezelfde plek vormen één bevinding.

![De printanalyse van een bol.](shot:layer-view)

Voordat het naar lagen kijkt, controleert het het geheel: een onderdeel dat in het printbed steekt ({{ui:finding.kind.inBed}}; lagen onder het werkvlak tellen niet mee), een onderdeel dat erboven zweeft, een mesh die niet gesloten is, een onderdeel dat groter is dan de printer die in de instellingen is gekozen. Daarna laag voor laag: {{ui:finding.kind.unsupported}} (een plek die begint zonder iets eronder, zoals de armen van een T), {{ui:finding.kind.overhang}} (een hint vanaf 45°, een probleem vanaf 60° van de verticaal), {{ui:finding.kind.bridge}} (een hint vanaf een overspanning van 10 mm), {{ui:finding.kind.thinWall}} (onder twee lijnen van de nozzle), {{ui:finding.kind.smallIsland}} (een losse plek onder 2 mm² die 2 mm of meer doorloopt) en {{ui:finding.kind.adhesion}}. Kies {{ui:layerCheck.layerHeight}} en {{ui:layerCheck.nozzle}} bovenaan; de grenzen staan onder {{ui:layerCheck.advanced}}. Plekken onder 0,05 mm², zoals een punt of de laatste laag, worden niet beoordeeld. De controle loopt op de achtergrond met een balk; {{ui:layerCheck.stop}} stopt haar meteen.

Klik op een bevinding: de **laagweergave** opent op de eerste laag die het betreft, de camera gaat naar de plek, de plek wordt op de laag rood of geel gekleurd, en de lagen eronder blijven zichtbaar. De schuif staat rechtop naast een profiel van de doorsnede over de hoogte; streepjes ernaast tonen waar bevindingen zijn, een klik op een streepje springt erheen. Op de schuif gaan [[↑]], [[↓]], [[←]] en [[→]] één laag verder, [[Page Up]] en [[Page Down]] tien, [[Home]] en [[End]] gaan naar de uiteinden, [[Spatie]] speelt af, [[N]] gaat naar de volgende bevinding en [[Shift+N]] naar de vorige. {{ui:layerCheck.view.mode}} toont {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} of {{ui:layerCheck.view.mode.range}}; de lagen die nog komen, kunnen als een vage schaduw verschijnen. Waar layerling een gereedschap voor de bevinding heeft, opent een knop het: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} of {{ui:finding.action.supportRib}}. Na een wijziging is de lijst gemarkeerd als verouderd tot je op {{ui:layerCheck.checkAgain}} klikt. Het venster sluiten zet de camera terug waar ze was. Dit is geen slicervoorbeeld: steun, vulling en printtijd komen uit je slicer.

## Als je klaar bent

Kies {{ui:editor.export}} en daarna **STL** of **3MF**. STL is het eenvoudigste formaat. 3MF bewaart namen en kleuren van de afzonderlijke lichamen en is daarom handig als je in meerdere kleuren print. Het exportvenster schat ook hoeveel gram en meter filament het onderdeel met wanden en vulling zou kosten (en toont eronder het massieve gewicht). Meer in [Bestanden en opslaan](chapter:files-and-saving).
