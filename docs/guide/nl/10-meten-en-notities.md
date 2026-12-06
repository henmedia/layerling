---
title: Meten en notities
summary: Meetlint, liniaal en winkelhaak, afstanden tot de oorsprong, notities die aan een onderdeel vast blijven zitten, en referentiepunten waarop dingen uitlijnen.
---

Om een onderdeel precies te bouwen, moet je meten. layerling heeft daar verschillende hulpmiddelen voor. Geen daarvan komt in een export terecht. Wanddiktes en tussenruimtes binnen een onderdeel meet je het best in de [doorsnedeweergave](chapter:weergave-en-werkvlak) met {{ui:camera.sectionMeasure}}.

## Het meetlint

Het meetlint zit aan de onderkant van de weergavebalk aan de linkerrand ({{ui:camera.tapeTools}}). Het meet afstanden tussen hoeken, randen en vlakken. Een klik erop opent vijf knoppen. {{ui:camera.addMeasurement}} staat meteen aan, dus de volgende twee klikken in de weergave meten al; nog een klik op die knop legt het gereedschap weg en laat de knoppen open. Zijn de metingen verborgen, dan blijft hij uit tot je erop klikt. Zitten die in de weg bij wat je wilt meten, sleep ze dan aan de greep links naar een willekeurige plek op het werkvlak; een dubbelklik op de greep zet ze terug:

![Het meetlint met zijn knoppen: meting toevoegen, meetpunten verplaatsen, meting verwijderen, hele randen, alle metingen verwijderen.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Klik op een punt, sleep naar het volgende en klik daarop. De afstand krijgt een label, met ervoor de assen waarlangs ze loopt: X, Y of Z voor een rechte, XY, XZ of YZ schuin over een vlak, 3D voor alle drie. Beweeg over het label om te zien hoe ver de meting langs elke as reikt, en over een punt om zijn coördinaten te zien. Terwijl je het tweede punt zet, staan de assen, de afstand en het bereik langs elke as naast de aanwijzer. Een meting die grotendeels achter een ander lichaam ligt, vervaagt; beweeg over haar lijn of label en ze is weer volledig zichtbaar. Behalve op hoeken en randen klikt een punt ook vast in het midden van het platte vlak onder de aanwijzer en in het middelpunt van een ronde rand, zoals de rand van een gat of van een cilinder: een klein kruis in een cirkel toont het midden; komt de aanwijzer in de buurt, dan klikt het punt daar vast en zegt een hint waarvan het het midden is ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} of {{ui:camera.tapeCentreCircle}}).
   Ook het midden van een zeshoekig, vierkant of ander regelmatig veelhoekig gat wordt aangeboden. Hoeken en randen die een lichaam verbergt, tellen niet mee: op een onderdeel vol gaten pakken de gaten in een wand erachter de klik niet meer af, en een hoek diep beneden pakt hem niet meer af van de rand van een wijd gat ervoor. Metingen worden dun getekend, zoals vastgezette maten, zodat ze tijdens het ontwerpen op het scherm kunnen blijven; hun punten worden groter zolang het meetlint open is.
2. **{{ui:camera.moveMeasurement}}:** Pak de punten en verplaats ze, het getal volgt mee.
3. **{{ui:camera.deleteMeasurement}}:** Klik daarna op een meting om die te verwijderen.
4. **{{ui:camera.tapeWholeEdges}}:** Een klik op een rand meet de hele rand, bij een cirkel bijvoorbeeld de omtrek. Staat dit uit, dan zet een klik in plaats daarvan een punt op de rand, en het tweede punt mag overal liggen, zodat je de diameter of een andere afstand kunt meten. [[Alt]] draait de schakelaar voor één klik om. Op een cirkel klikt het punt tegenover het eerste vast zodra de aanwijzer in de buurt komt, en de punten liggen op de echte cirkel, zodat de diameter precies klopt. Een diameter die op de hele rand is gemeten, blijft staan wanneer het gat of de cilinder rond hetzelfde midden een andere diameter krijgt, bijvoorbeeld met de gatdiameter van een groep: hij verhuist naar de nieuwe rand en toont de nieuwe waarde.
5. **{{ui:camera.deleteAllMeasurements}}:** Verwijdert alle metingen in één keer. Omdat dit niet ongedaan kan worden gemaakt, vraagt layerling het eerst; zijn er geen metingen, dan is er niets te doen.
6. **{{ui:camera.tapeMarkMiddle}}:** In het midden van elke meting zit een klein rond merkteken, de onderste helft gevuld. Het zet een [referentiepunt](#referentiepunten) in het midden van de meting: na een klik op een ronde rand, zoals de rand van een gat, in het middelpunt van die cirkel - ook bij een geïmporteerd net, waar anders niets het midden van een gat markeert - en bij een diameter of elke rechte meting halverwege. Een vorm die je sleept snapt dan met zijn midden op het punt. Een punt dat er al is, wordt niet dubbel gemaakt. Het meetlint klikt vast aan een referentiepunt zoals aan een hoek: zo meet je vanaf het middelpunt van een cirkel of vanaf het midden van een lijn - punt zetten, dan aanklikken.
7. **{{ui:camera.tapeTypeLength}}:** Ligt minstens één uiteinde van een rechte meting op een lichaam, dan is het getal aan te klikken. Typ een nieuwe lengte en druk op [[Enter]]: het lichaam bij het tweede punt schuift langs de gemeten lijn tot de afstand precies zo groot is, zoals met de liniaal in Tinkercad. Is alleen het lichaam bij het eerste punt geselecteerd, dan schuift dat. De meetpunten blijven op het lichaam, dus de meting gaat mee. Meet vanaf een hoek, een rand of het midden van een vlak of een gat om onderdelen op een exacte afstand te zetten: van het midden van een gat naar het midden van de bovenkant van een cilinder schuift de cilinder van midden tot midden. Een negatieve lengte schuift het zo ver voorbij het eerste punt, bijvoorbeeld 5 mm binnen de rand van een doos. Een [referentiepunt](#referentiepunten) hoort bij geen enkel lichaam; tussen twee referentiepunten schuift er dus niets. Loopt de meting langs twee of drie assen, dan heeft het veld onder de lengte ook een vakje voor elk ervan (ΔX, ΔY, ΔZ, de afstanden die verschijnen als je naar het getal wijst): typ daar, en het lichaam schuift alleen langs die as. [[Tab]] springt van vakje naar vakje, [[Esc]] sluit het veld zonder iets te verschuiven. Wijs je naar het getal, dan zie je welk lichaam schuift, of waarom geen enkel dat kan: het is vergrendeld, beide punten liggen op hetzelfde lichaam, of geen van beide ligt op een lichaam. De melding daarna zegt wat er hoeveel verschoven is; één keer ongedaan maken zet het terug.
8. **Dikte onder de aanwijzer:** Zolang **{{ui:camera.addMeasurement}}** actief is en er nog geen punt is geplaatst, laat het aanwijzen van een vlak zien hoe dik het lichaam daar is: recht naar binnen gemeten, haaks op het vlak, tot waar het materiaal ophoudt, met een stippellijn door het lichaam. Bij een uitgeholde doos is dat de wand, bij een massief blok het hele blok, op de zijkant van een cilinder de diameter. Beweeg de aanwijzer over het onderdeel om de wanden te controleren zonder een maat te plaatsen.

[[Esc]] verlaat de meetmodus.

## De liniaal

De {{ui:shape.ruler}} haal je uit de vormenbibliotheek. Het is puur een meetinstrument: hij komt in geen enkele export terecht en kan niet gegroepeerd of geknipt worden. Voor elk lichaam dat de liniaal raakt of overlapt, toont hij de afmeting als zwevend getal direct in de weergave. Je kunt dat getal daar meteen aanpassen, en het lichaam volgt. Het zwevende plusteken maakt een kopie van de gemeten vorm. De opgedrukte schaal is in millimeters; zet je de eenheid om op inches (de schakelaar rechtsonder), dan is hij in inches, met een streepje per zestiende inch en genummerde hele inches.

## De winkelhaak

Soms meet je beter in een rechte hoek. Klik op {{ui:camera.cornerRulerTool}} in de weergavebalk en dan op het werkvlak. Daar wordt een winkelhaak geplaatst met twee armen in een rechte hoek, met maatstreepjes zoals op een blokhaak. Ook die heeft geen eigen lichaam. Klik je dicht bij de hoek van een lichaam, dan klikt zijn hoek precies daar vast. Heb je hem in bijna elk ontwerp nodig, zet dan in de instellingen onder {{ui:workspace.measurement}} {{ui:workspace.startWithCornerRuler}} aan: elk nieuw ontwerp begint dan met een winkelhaak in de oorsprong.

De winkelhaak ligt op het werkvlak. Ligt dat op de zijkant van een lichaam, dan ligt de winkelhaak ook op die zijkant, zie [Weergave en werkvlak](chapter:weergave-en-werkvlak). Zo maat je op een verticale wand: zet het werkvlak op de wand, plaats de winkelhaak in de linkerbovenhoek en klik op de greep tot de armen naar rechts en naar beneden wijzen.

- **De greep slepen** verplaatst hem.
- **Een korte klik op de greep** draait hem 90°.
- **Het ×** ernaast verwijdert hem.
- **Sleep aan het cirkeltje aan het einde van een arm** om die arm langer of korter te maken, in hele millimeters. De onderste knop onder de greep, {{ui:ruler.armsToPlate}}, maakt beide armen zo lang als het printbed van de printer in de instellingen breed en diep is. De winkelhaak bewaart de lengte van zijn armen bij het ontwerp, en een opnieuw geplaatste neemt die over.
- **{{ui:ruler.arms}}** (de knop met drie assen, er net boven) opent voor elke arm een schakelaar, genoemd naar de as waarlangs hij loopt. Naast de twee armen in het vlak is er een derde die bij de hoek rechtop staat, haaks op het werkvlak: op het printbed wijst hij langs Z omhoog, met eigen streepjes, voor een cilinder of alles wat je in de hoogte bouwt. In het begin staat hij uit: klik op zijn letter om hem te tonen, en sleep aan het cirkeltje aan zijn einde om hem langer of korter te maken. De armen in het vlak zet je op dezelfde manier uit als ze in de weg zitten; één arm blijft altijd. De groene getallen van een geselecteerd lichaam blijven, welke armen ook te zien zijn, en het ontwerp onthoudt welke dat zijn.
- **Het knopje links van de greep** wisselt waarvandaan gemeten wordt: de buitenkant van een lichaam (eindpunt, een icoon met lijnen) of het midden ervan (middelpunt, een vizierkruis). Naast elk groen getal zit zo'n klein schakelaartje dat alleen dat getal omzet: bij een staande cilinder het midden in de twee armen en de onderkant in de hoogte, bij een liggende het midden dwars en een uiteinde in de lengte. Komen alle drie weer overeen, dan toont het knopje bij de greep de gemeenschappelijke stand.

Staan er lichamen bij een van de armen, dan toont de winkelhaak automatisch hun afmetingen. Dat werkt alleen op de bodemplaat, niet op de zijkant van een lichaam. De knop met de pijl onder de greep van de winkelhaak schakelt dat uit, zodat alleen de geselecteerde lichamen hun afmetingen tonen; hij wordt met het ontwerp opgeslagen.

Selecteer je een lichaam, dan toont de winkelhaak in het groen hoe ver het van de hoek af staat, langs beide armen en in de hoogte. Klik op een groen getal om een afstand te typen, en het lichaam schuift precies daarheen. Met meerdere lichamen geselecteerd tellen ze als één: de winkelhaak meet hun gezamenlijke omtrek, en een getypte waarde verplaatst ze allemaal samen zonder hun onderlinge posities te veranderen.

Met het middelpunt tellen de groene getallen tot het midden van het lichaam, ook in de hoogte. Zo plaats je een bol met zijn middelpunt precies 15 mm van een rand, zonder de straal ervan af te trekken. Op een wand plaats je een gat op 40 mm van links en 190 mm van boven zo: selecteer het gat, schakel naar middelpunt, typ 40 en 190. De hoogte telt daar vanaf de wand naar buiten.

Zowel het meetlint als de winkelhaak blijven staan terwijl je schetst en terugkeert naar de 3D-weergave. Geen van beide komt in de geschiedenis. De winkelhaak wordt met het ontwerp opgeslagen, en de metingen van het meetlint ook, in de browser en in het .lyl-bestand: als je het ontwerp opent, zijn ze er weer. De oogknop tussen de knoppen van het meetlint verbergt alle metingen en toont ze weer; of ze verborgen zijn, wordt ook bewaard, en wie een meting zet, verplaatst of verwijdert, ziet ze eerst weer.

## De gradenboog

Met {{ui:camera.protractor}} in de weergavebalk meet je hoeken. Ernaast gaat een rij knoppen open, en tot je de knop opnieuw aanklikt of op [[Esc]] drukt, meet een klik in de weergave met de gradenboog. Net als het meetlint klikt hij vast op hoeken en randen van lichamen; naast de lichamen zet hij een punt op de plaat.

- {{ui:camera.protractorPoints}}: klik eerst op het hoekpunt van de hoek, dan op een punt op elk been. Terwijl je het laatste punt plaatst, staat de hoek er al; na de derde klik blijft hij staan, met een boog tussen de benen. Het is de hoek in het hoekpunt, van 0° tot 180°. Recht van boven, van voren of van opzij gezien meet hij de hoek zoals die daar te zien is: een bovenhoek en de onderhoek er recht onder zijn hetzelfde punt. In een schuine weergave is het de hoek in de ruimte.
- {{ui:camera.protractorFaces}}: klik op twee platte vlakken. Een kort blauw streepje op elk vlak toont welke kant het op kijkt, en het label geeft beide hoeken die de vlakken maken, de kleinste eerst: een afschuining van 45° tegen de bovenkant geeft 45° · 135°, twee zijden van een blok alleen 90°. Een gebogen vlak heeft geen enkele richting, dus vraagt de gradenboog om een plat vlak.

De volgende klik na een afgemaakte hoek begint een nieuwe, en {{ui:camera.protractorClear}} verwijdert hem. De hoek volgt de lichamen als ze verschuiven of draaien. Niets ervan wordt opgeslagen of komt in de geschiedenis: hij is weg zodra je de gradenboog wegzet.

## Afstanden tot de oorsprong en tijdens het verplaatsen

In de instellingen onder {{ui:workspace.appearance}} staan twee schakelaars voor live maten:

- {{ui:workspace.showMoveDimensions}} toont hoeveel je verplaatst tijdens het slepen. Dat geldt ook bij het optillen met de blauwe pijl boven een lichaam; de afstand staat dan bij de voorste hoek. Na het loslaten klik je op zo'n getal en typ je de precieze afstand; een min gaat omlaag.
- {{ui:workspace.showOriginDimensions}} toont de afstanden van de selectie tot de oorsprong van de plaat, ook bij meerdere geselecteerde lichamen.

Met {{ui:workspace.dimensionsAlwaysVisible}} blijven de maten altijd zichtbaar. Staat een lichaam niet op het werkvlak, dan staat ook zijn hoogte erboven erbij; klik op het getal om een nieuwe waarde te typen.
Naast elke maat van een geselecteerd lichaam zit een kleine punaise. Klik erop en de maat blijft zichtbaar, ook als het lichaam niet geselecteerd is, volgt het lichaam als je het wijzigt en wordt met het ontwerp opgeslagen. Een klik op het getal van een vastgezette maat selecteert het lichaam, een klik op de oranje punaise maakt de maat weer los. [[Q]] verbergt ook vastgezette maten.
Een ronde buis of ring toont ook zijn binnendiameter over de opening, met een eigen punaise. Met meerdere lichamen geselecteerd zetten de punaises naast de maten van het kader eromheen de totale grootte vast: die blijft op het scherm zolang twee of meer ervan in het ontwerp staan. Een maat vastgezet op een onderdeel in een groep, bijvoorbeeld de diameter van een gat, blijft op het scherm als je de groep sluit; klik op het getal om de groep te openen met dat onderdeel geselecteerd.
Met {{ui:workspace.dimensionAxisColors}} krijgt elk vakje de kleur van zijn as, net als de grepen: rood voor X, groen voor Y en blauw voor Z. Zo zie je ook bij een klein onderdeel in één oogopslag welk getal welk is.

Zitten ze even in de weg, druk dan op [[Q]]: de maten en afstanden rond de selectie verdwijnen, zodat een deel dat je verschuift goed te zien is. Nog eens [[Q]] haalt ze terug. Een greep waar je naar wijst, toont zijn maat toch.

Bij een heel klein deel kunnen de grepen zelf in de weg zitten. [[Shift+Q]] verbergt ze allemaal - de vierkantjes voor de grootte en de pijlen voor optillen, schuiven en draaien - en nog eens [[Shift+Q]] haalt ze terug. Zonder ze kun je het deel nog steeds slepen en zijn maten rechts intypen, en de objectenlijst toont welk deel geselecteerd is.

## Speling controleren

Onderdelen die na het printen moeten bewegen - een flexi-draak, een in één keer geprint scharnier, een doos met deksel, een as in zijn boring - hebben ruimte tussen elkaar nodig. Te weinig en ze plakken aan elkaar; overlappen ze, dan worden ze als één stuk geprint. {{ui:editor.tool.clearance}}, naast {{ui:editor.tool.loftSketches}}, controleert dat vóór het printen. Het neemt de geselecteerde objecten, of alle zichtbare als niets is geselecteerd (dezelfde als bij een export), en controleert elk paar:

- **{{ui:clearance.kind.overlap}}** (rood): de twee delen een volume. Het verschijnt rood in de lichamen, die doorzichtig worden, en de lijst noemt de grootte.
- **{{ui:clearance.kind.touching}}** (rood): ze raken elkaar en smelten samen bij het printen.
- **{{ui:clearance.kind.tight}}** (oranje): de smalste spleet is kleiner dan de {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (groen): de smalste spleet is minstens zo breed.

Elke regel noemt de twee onderdelen en, bij een spleet, de breedte en waar die ligt: {{ui:clearance.direction.side}} (in dezelfde laag) of {{ui:clearance.direction.layer}} (erboven of eronder: daar kan de slicer alleen hele lagen vrijlaten, dus een spleet dunner dan één laag sluit). Klik op een regel: de camera gaat erheen, beide onderdelen krijgen een omlijning en een lijn met het getal markeert de smalste plek. Paren die verder dan 5 mm uit elkaar liggen, staan niet in de lijst. Het ontwerp verandert niet: de controle slaat niets op en laat niets achter om ongedaan te maken.

De {{ui:clearance.threshold}} begint bij 0,3 mm; 0,3 is krap, 0,4 gebruikelijk bij print-in-place. Aanpassen sorteert de lijst meteen opnieuw, zonder nieuwe controle, en de browser onthoudt de waarde. {{ui:clearance.splitParts}} (aan bij de start) controleert ook de losse delen van één object tegen elkaar: een flexi-draak of scharnier dat als één STL is geïmporteerd, is één object, maar de schakels zijn losse delen. Ze staan in de lijst als "Naam · Deel 2". Een deel in een holte van een ander, een bal in een kooi, is een eigen deel.

Verander je het ontwerp terwijl het venster open is, dan toont het {{ui:clearance.stale}}; klik daarop of op {{ui:clearance.checkAgain}}. [[Esc]] of {{ui:clearance.close}} sluit het venster. Ook schalen verandert de spleten: een flexi-model op 70 % houdt 70 % van zijn speling, dus controleer na het schalen opnieuw.

De controle meet het driehoeksnet dat ook de slicer krijgt. Een ronde as en zijn boring zijn veelhoeken met de hoeken op de cirkel, dus een spleet kan enkele honderdsten kleiner uitkomen dan de ronde maten. Een paar met te veel driehoeken staat als {{ui:clearance.kind.unchecked}} in de lijst. Een AI voert dezelfde controle uit met `layerling_check_clearance`.

## Notities

Een notitie legt vast wat de geometrie niet zegt: "Deze schroef zit 0,3 mm te krap", "het deksel nog printen", "maat van Peter". Plaats er een met {{ui:editor.tool.note}} of de toets [[N]].

- Plaats je de notitie **op een lichaam**, dan reist ze mee.
- Plaats je haar **ernaast**, dan blijft ze op het werkvlak ({{ui:note.free}}).
- {{ui:note.detach}} maakt een vastgemaakte notitie los van het lichaam.
- {{ui:note.forAi}} maakt van een notitie een verzoek aan een AI-agent op de MCP-brug (zie „AI met MCP”): de agent leest haar met `layerling_list_notes`, doet het werk en antwoordt in dezelfde notitie, onder jouw tekst. Hij kan ook eigen notities op het model zetten, om op een plek iets te vragen of te melden. Vraag de agent je notities in de gaten te houden, dan wacht hij erop met `layerling_wait_for_notes`: je werkt dan alleen nog aan het model, en elk nieuw verzoek wordt opgepakt zodra je het vakje aanvinkt, zonder terug te gaan naar het venster van de agent.
- {{ui:editor.tool.group}} neemt een vastgemaakte notitie mee in de groep; {{ui:editor.tool.ungroup}} geeft haar door aan het zichtbare onderdeel eronder, ook aan een groep daarbinnen. Zolang een groep met {{ui:group.edit}} open is, bewegen de notities van die groep mee met het onderdeel eronder en gaan ze met {{ui:group.done}} terug naar de groep; annuleren zet ze terug zoals ze waren.
- Wordt haar lichaam verwijderd, of ligt er geen zichtbaar lichaam meer onder, dan blijft de notitie staan waar ze stond, op het werkvlak.
- Slepen aan de speld verplaatst de notitie. Een klik op de speld klapt de kaart in, alleen het kleine nummer blijft staan; nog een klik klapt hem weer open. Een klik in de tekst bewerkt hem.
- Terwijl je schrijft, bewaart [[Enter]] de tekst en zet [[Esc]] hem terug zoals hij was voordat je begon; [[Shift]]+[[Enter]] begint een nieuwe regel.
- **In een schets** zet {{ui:editor.tool.note}} of [[N]] ook een notitie, waar je maar wilt op de schets. Alle notities van een schets horen bij haar lichaam: in de 3D-weergave zitten ze erop, bovenop een lichaam gemaakt met {{ui:sketch.extrude}} of {{ui:sketch.sweep}} en op het getekende profiel van een lichaam gemaakt met {{ui:sketch.revolve}}, en ze bewegen mee. Open je de schets opnieuw, dan toont ze de notities van het lichaam, ook die in 3D zijn gezet. In de schets neemt {{ui:sketch.undo}} een notitie terug zoals een lijn, en {{ui:sketch.cancel}} verwerpt wat je aan de notities hebt veranderd. [[Shift]]+[[N]] toont of verbergt de notities ook hier.

Notities worden in het ontwerp opgeslagen, komen in geen enkele export terecht en kun je tonen of verbergen met {{ui:visibility.notes}} (onder {{ui:editor.visibilityOptions}}, de pijl naast het oog-pictogram) of met [[Shift]]+[[N]]. Zolang ze verborgen zijn, toont de oogknop onder de notitieknop in de balk links hoeveel er zijn, zodat je ze niet over het hoofd ziet.

## Referentiepunten

Een referentiepunt is een kaal merkteken in de ruimte, zoals een potloodstreep of een aftekenpunt in een werkplaats: het hoort bij geen enkel lichaam, wordt nooit geprint, en andere dingen klikken eraan vast. Klik met rechts op een lichaam en kies {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} of {{ui:contextMenu.markMidpoints}}: de punten verschijnen op het bovenvlak van het lichaam (van de hele selectie, als je er meerdere hebt geselecteerd). {{ui:contextMenu.markFaceCenter}} zet er in plaats daarvan een in het midden van het vlakke vlak waarop je rechtsklikte, bijvoorbeeld aan een zijkant of een uiteinde. Is er een draaipunt gezet, dan zet {{ui:contextMenu.markPivot}} er precies een op, zodat het midden van een ander onderdeel vastklikt op het punt waar de selectie om draait.

- Sleep een punt om het te verplaatsen, of klik erop om de coördinaten te zien en nieuwe te typen; ze gebruiken de eenheid die je hebt ingesteld. Elke kaart kun je aan zijn titel wegslepen als die iets bedekt, en wel afzonderlijk: de andere blijven waar ze zijn, en een dubbelklik op de titel zet hem terug. De kaart die je het laatst hebt aangeraakt, ligt voor de andere. **Alles verwijderen** in een kaart, of in het rechtsklikmenu, verwijdert alle punten in één keer. {{ui:common.delete}} verwijdert het punt.
- Het meetlint kan ook een punt zetten: {{ui:camera.tapeMarkMiddle}}, het half gevulde merkteken in het midden van een meting, zet er een in het midden, bijvoorbeeld in het middelpunt van een rond gat. En het meet vanaf een punt: het meetlint klikt vast aan referentiepunten zoals aan hoeken.
- Sleep je een vorm, dan klikken zijn randen en zijn midden vast aan een punt, zoals ze aan andere vormen vastklikken ({{ui:workspace.objectSnap}}). Ook de winkelhaak klikt vast aan punten.
- Punten worden in het ontwerp opgeslagen, komen in geen enkele export terecht en worden samen met de notities getoond of verborgen met {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- Een AI kan ze markeren, opsommen en verwijderen met `layerling_add_reference_points`, `layerling_list_reference_points` en `layerling_remove_reference_points`.

## Referentieafbeeldingen

Een referentieafbeelding is een afbeelding om onderdelen op uit te lijnen: leg een foto van een printplaat op de bodem van haar behuizing en zet de afstandhouders, gaten en uitsparingen voor de aansluitingen er precies op. Het is een hulpmiddel, geen lichaam: ze wordt nooit geprint, nooit geëxporteerd (STL, 3MF, OBJ, STEP, SVG), hoort nooit bij een groep, een bundel of een snede, en de printschatting laat haar weg.

- Open {{ui:editor.import}} en kies {{ui:import.referenceImage}}, daarna een PNG-, JPG-, WebP-, GIF- of BMP-afbeelding. Ze komt op het werkvlak - op de plaat, of op het vlak waar je het werkvlak op hebt gelegd -, met de langste zijde 100 mm, half doorzichtig.
- Verplaats, draai en schaal haar met haar grepen zoals elke vorm. Een lichaam ervoor wordt eerst gekozen, dus wie erop werkt, pakt niet per ongeluk de afbeelding.
- {{ui:referenceImage.seeThrough}} in haar instellingen vervaagt haar van helemaal zichtbaar tot nauwelijks nog te zien.
- {{ui:referenceImage.calibrate}} geeft haar haar echte grootte, zoals in de schets: klik op twee punten op de afbeelding waarvan je de werkelijke afstand kent - twee bevestigingsgaten van de printplaat bijvoorbeeld - en typ die afstand bij {{ui:referenceImage.distance}}. De afbeelding houdt haar verhoudingen en haar midden.
- In een schets op de plaat staat de afbeelding onder je tekening: op haar plek, met haar grootte en draaiing, gespiegeld als je haar gespiegeld hebt, en met haar instelling {{ui:referenceImage.seeThrough}}, zodat je eroverheen kunt tekenen. Een gekantelde of van boven naar onder gespiegelde afbeelding, en elke afbeelding in een schets op een vlak, toont alleen haar omtrek.
- Vergrendel haar met het slot in de kop van haar instellingen, dan blijft ze liggen: klikken gaan er dan doorheen naar de plaat. Kies haar in de objectlijst om haar te ontgrendelen.
- De afbeelding staat één keer in het ontwerpbestand, hoe vaak ze ook wordt gekopieerd of ongedaan gemaakt. Een grote afbeelding maakt het bestand zoveel groter; de melding bij het toevoegen noemt haar grootte.
- Een AI voegt er een toe, verplaatst, kalibreert, vervaagt en vergrendelt haar met `layerling_reference_image`. Met `trace` trekt ze de afbeelding over tot een schetslichaam dat erop staat, zoals {{ui:sketch.traceImage}} in de schets.
