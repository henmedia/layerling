---
title: Aan de slag
summary: Van een leeg vel naar je eerste onderdeel voor de 3D-printer, in vijf minuten, zonder account en zonder iets te installeren.
---

layerling is een ontwerpprogramma voor 3D-printen dat gewoon in je browser draait. Je bouwt een onderdeel op uit eenvoudige vormen, snijdt er gaten in, rondt de randen af en stuurt het naar je slicer. Er valt niets te installeren en je hoeft je nergens aan te melden. Wat je bouwt, blijft op je eigen computer.

![De startpagina van layerling: bovenaan "Nieuw 3D-ontwerp maken", daaronder je ontwerpen en de snelgids.](shot:start-page)

## Een ontwerp maken

Open [layerling.com](https://layerling.com/). Klik op de startpagina op {{ui:dashboard.createDesign}}. De editor opent met een leeg werkvlak, het raster waarop alles vorm krijgt.

Heb je al een bestand waarmee je verder wilt, gebruik dan {{ui:dashboard.importGeometry}}. Dat werkt voor layerling-ontwerpen (`.lyl`) en ook voor STL-, OBJ-, 3MF-, STEP-, SVG-, DXF-, PNG- en JPG-bestanden. Je kunt het bestand ook vanuit je bestandsbeheer naar de startpagina slepen.

Al je ontwerpen verschijnen later op de startpagina met een voorbeeldafbeelding. Ze worden bewaard in de opslag van je browser en na elke wijziging automatisch opgeslagen, dus er is geen knop om op te slaan. **layerling neemt geen verantwoordelijkheid voor ontwerpen die in de browser bewaard worden.** Een browser kan haperen, of een browserupdate kan problemen geven, dus maak af en toe een back-up van je ontwerpen met {{ui:dashboard.backupAll}} op de startpagina, of sla ze op als bestanden. Een back-up komt terug met {{ui:dashboard.restoreBackup}}. Hoe je ontwerpen in een bestand verpakt en doorgeeft, lees je in [Bestanden en opslaan](chapter:files-and-saving). Wil je een herinnering, zet dan {{ui:workspace.confirmTabClose}} aan in de instellingen (het tandwiel in de titelregel): de browser vraagt dan om bevestiging voordat een tabblad met een open ontwerp wordt gesloten of herladen. Deze instelling geldt voor elk ontwerp in deze browser.

## De editor in één oogopslag

![De editor met zijn benoemde delen: bovenaan het lint, links de weergavekubus met daaronder de weergavebalk, ernaast de statusmelding en de objectenlijst, rechts de eigenschappen van de geselecteerde vorm.](shot:editor-areas)

- **Bovenaan** staat het **lint**. Het is ingedeeld naar taak: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} en {{ui:editor.group.file}}; {{ui:editor.group.help}} staat erboven in de titelregel, en het huisje naast de tabbladen brengt je terug naar de startpagina, met daarnaast de plusknop ({{ui:dashboard.createDesign}}) om direct een nieuw ontwerp te beginnen. Is het venster te smal voor alle groepen, dan klappen de minst gebruikte in tot één knop onder hun naam, met een pijltje in de kleur van de groep eronder: wijs hem aan of tik erop, en de gereedschappen openen eronder. Ingeklapt {{ui:editor.group.history}} is de uitzondering: de knop is {{ui:editor.tool.undo}} zelf, en alleen het pijltje eronder opent {{ui:editor.tool.redo}} en de rest. De knop van {{ui:editor.group.shapes}} heeft dezelfde pijl: laat de muis erop rusten en de vormenbibliotheek gaat open; ze sluit weer kort nadat de muis haar heeft verlaten, tenzij je op de knop klikt, in de bibliotheek werkt of haar vastzet. De punaise rechtsboven, links van het vergrootglas, houdt in plaats daarvan alle groepen open. Houd de muis boven een pictogram om de naam te zien, ook bij een grijs pictogram; {{ui:interactiveHelp.title}} (het vraagteken onder {{ui:editor.group.help}}, of Shift+F1) legt elk ervan met een klik uit en brengt je naar het bijbehorende deel van deze handleiding. Overal waar je een klein vraagteken ziet, bijvoorbeeld in de instellingen van een vorm, in de vormenbibliotheek of in de gereedschapsvensters, kom je daarmee direct bij het bijbehorende hoofdstuk van deze handleiding. Een grijs pictogram zegt ook waarop het wacht, bijvoorbeeld {{ui:editor.needs.oneBody}} of {{ui:editor.needs.locked}}. Kun je een gereedschap niet vinden? Druk op [[Ctrl]]+[[K]] en typ de naam; een leeg ontwerp herinnert je eraan onderaan de weergave.
- **In het midden** ligt het werkvlak. Hier zet je vormen neer, trek je ze in model en zie je het resultaat.
- **Rechts** verschijnen de **eigenschappen** van de geselecteerde vorm: kleur, afmetingen, positie en wat de vorm verder bepaalt. Getallen typen is nauwkeuriger dan slepen.
- **Links** staat de weergavebalk, met de weergavekubus erboven. Daarmee beweeg je door de scène, meer daarover in [Weergave en werkvlak](chapter:view-and-workplane).
- **Naast de weergavebalk** gaat de **objectenlijst** open ([[Ctrl]]+[[Shift]]+[[O]]), met alle vormen van het ontwerp. Meer in [Selecteren en schikken](chapter:select-and-arrange).
- **Linksboven in de weergave** verschijnt de **statusmelding** als layerling je iets te zeggen heeft, bijvoorbeeld wat een gereedschap van je verwacht. Is er niets te zeggen, dan is ze er niet. Na een stap zoals samenvoegen zegt ze kort wat er gebeurd is en biedt {{ui:shortcuts.undo}} aan; {{ui:workspace.showStepNotices}} in de instellingen zet deze meldingen uit.
- **Gereedschapsvensters** gaan open boven het werkvlak als je een gereedschap start, zoals afronden, patroon of uithollen. Schuif ze aan hun titelbalk opzij als ze iets bedekken.
- **Helemaal bovenaan** wissel je tussen {{ui:editor.modeGeometry}} en {{ui:editor.modeSketch}}, geef je het ontwerp een andere naam en kies je taal en kleurenschema.

## De knoppen rond het werkvlak

Houd de muis boven een knop om de naam te zien. Weet je niet zeker wat een knop doet, klik dan in het gebied {{ui:editor.group.help}} op {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) en daarna op de knop. Hier staan de knoppen waar het vaakst naar gevraagd wordt.

### Plakken

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) voegt wat je met {{ui:editor.tool.copy}} kopieerde toe aan het ontwerp. {{ui:common.duplicate}} kopieert en plakt in één stap. Plakken zet elk onderdeel een stukje naast waar het stond. Onderdelen uit een ander programma kunnen ver van de plaat terechtkomen; daarvoor is er {{ui:workspace.pasteCentered}} in de instellingen, onder {{ui:workspace.controls}}: plakken zet de onderdelen dan samen in het midden van het werkvlak en laat ze erop zakken. Wil je op een bepaalde plek plakken, klik daar dan met rechts en kies {{ui:contextMenu.pasteHere}}, of wijs de plek aan en druk op [[Ctrl]]+[[Shift]]+[[V]]. De delen komen dan samen met hun midden op die plek en staan op het werkvlak. Staat het {{ui:inspector.snapGrid}} aan, dan houden beide zich daaraan: de kopie van een onderdeel dat op het raster ligt, ligt er ook op.

### Verwijderen

{{ui:common.delete}} ([[Delete]]) verwijdert de geselecteerde vormen. {{ui:editor.tool.undo}} haalt ze terug.

### Groep opheffen

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) haalt de geselecteerde groep weer uit elkaar in de vormen waaruit ze gemaakt is. Het haalt ook een lichaam uit een schets met meerdere losse omtrekken uit elkaar in één lichaam per omtrek, elk met een eigen schets.

### Werkruimte-instellingen

{{ui:editor.workspaceSettings}} opent de instellingen van het werkvlak: eenheid, grootte van de plaat, printer, raster, kleuren, licht en meer. Meer in [Beeld en werkvlak](chapter:view-and-workplane).

### Thema

{{ui:common.theme}} helemaal bovenaan bepaalt hoe layerling eruitziet: zoals je systeem, licht, zilver, donker of grafiet.

### Ontwerp hernoemen

= {{ui:dashboard.nameAndDescription}} opent één venster voor zowel de naam als de beschrijving van het ontwerp.

{{ui:editor.renameProject}}: het potlood naast de naam helemaal bovenaan. Typ de nieuwe naam en druk op [[Enter]]. De knop ernaast, {{ui:dashboard.nameAndDescription}}, opent één venster voor beide, de naam en de beschrijving.

### Naam van het ontwerp

De naam van het ontwerp ({{ui:confirm.projectName}}) staat helemaal bovenaan. Klik erop, typ, en [[Enter]] houdt de naam.

### Zichtbaarheidsopties

{{ui:editor.visibilityOptions}}, de pijl naast het oog, bevat wat je kunt tonen of verbergen: de lijst met objecten, alles wat je verborgen hebt, alles behalve de selectie ({{ui:contextMenu.hideOthers}}), de notities en de overhangen van de print. Meer in [Selecteren en schikken](chapter:select-and-arrange).

### Selectie verbergen

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) verbergt de geselecteerde vormen. Ze blijven in het ontwerp en in de objectlijst; {{ui:editor.visibilityOptions}} toont ze weer.

### Opdrachten zoeken

{{ui:palette.open}}: typ wat je zoekt, een gereedschap, een vorm of een instelling, en klik op het resultaat.

### Weergavebalk verbergen

{{ui:camera.hide}} klapt de weergavebalk links weg en geeft het werkvlak meer ruimte; {{ui:camera.show}} haalt ze terug.

### Uitlijnraster

{{ui:inspector.snapGrid}}, onderaan de eigenschappen, is de stap waarop verplaatsen en vergroten vastklikt. Ernaast verandert de kleine schakelaar **mm | in** de eenheid. Meer in [Beeld en werkvlak](chapter:view-and-workplane).

### Eenheid en schaal

De schakelaar **mm | in** naast {{ui:inspector.snapGrid}} verandert de eenheid, het raster van de plaat en de vangstap, voor dit ontwerp. Wanneer het ontwerp bouwstenen bevat of de eenheid **stud** gebruikt, verschijnt ernaast een derde knop {{icon:BrickUnitIcon}}. De knop van de actieve eenheid toont de schaal uit de instellingen (cm, m of ft in plaats van mm of in), en de tooltip geeft de volledige schaal, bijvoorbeeld 1:10 (centimeters).

### De voettekst

Onderaan het venster: {{ui:dashboard.sponsor}} leidt naar de pagina waar je het project kunt steunen; {{ui:dashboard.userGuide}} opent deze handleiding; {{ui:dashboard.faq}} opent daarin de pagina met veelgestelde vragen; {{ui:dashboard.forum}} leidt naar de plek voor vragen, ideeën en foutmeldingen (de discussies op GitHub, in het Duits het forum van drucktipps3d); **Facebook** leidt naar de gebruikersgroep daar; {{ui:editor.bugReport}} maakt een ZIP voor een foutmelding; **GitHub** leidt naar het project op GitHub, en het versienummer opent de versienotities. De links naar het impressum en het privacybeleid horen bij wie de kopie van layerling beheert die je gebruikt. Op de startpagina opent {{ui:dashboard.shortcutsLink}} de lijst met sneltoetsen, en colofon en privacybeleid staan in de kleine regel eronder, naast de merkvermelding. **Logos** staat op de startpagina naast **Facebook** en leidt naar de logo's, profielbanners en badges om te downloaden.

### Focusmodus

= Geeft meer ruimte aan het werk door de titelbalk en voettekst te verbergen; klik op de sluitknop in de compacte focusbalk of druk op [[Ctrl]]+[[Shift]]+[[F]] om terug te keren.

Op een klein scherm geeft de {{ui:focusMode.enter}} de titelregel en de voettekst aan het werk: de knop met de twee naar buiten wijzende pijlen rechtsboven, [[Ctrl]]+[[Shift]]+[[F]] of het zoeken naar opdrachten zet hem aan. Het lint schuift omhoog en de weergave reikt tot de rand van het venster. Een kleine balk onder het lint houdt het huisje naar de startpagina, de plusknop voor {{ui:dashboard.createDesign}}, de tabbladen {{ui:editor.modeGeometry}} en {{ui:editor.modeSketch}}, het vergrootglas, de instellingen en de knop met de twee naar binnen wijzende pijlen, die de modus beëindigt; sleep de balk aan zijn greep naar een andere plek, een dubbelklik op de greep zet hem terug. layerling onthoudt de keuze in deze browser, en zolang de browser het hele scherm vult (F11), schakelt het vanzelf naar de focusmodus.
De balk toont ook de naam van het ontwerp; klik erop om het te hernoemen zonder de focusmodus te verlaten.
Laat de muisaanwijzer kort op de onderrand van het venster rusten om de voettekst over de weergave te tonen; zodra je hem wegbeweegt, verdwijnt hij weer.

### Voorbeeld en presentatie

Om het model te bekijken zonder de editor eromheen, zet [[Ctrl]]+[[Alt]]+[[P]] het {{ui:viewMode.preview}} aan: het lint, de titelregel, de voettekst, de objectlijst, de eigenschappen en de camerabalk verdwijnen, het werkvlak met zijn raster en de weergavekubus blijven. [[Ctrl]]+[[Alt]]+[[F]] zet de {{ui:viewMode.presentation}} aan: alleen het model blijft over, zonder werkvlak en selectie, en de browser vult het scherm, om een ontwerp te laten zien of voor een schone schermafbeelding. Dezelfde toets, [[Esc]] of de knop rechtsboven zet alles terug zoals het was; beide staan ook in het zoeken naar opdrachten. Ze werken ook in een open schets: in het voorbeeld teken je verder, en [[Esc]] beëindigt eerst de lijn, het gereedschap en de selectie, daarna de weergave; de presentatie toont alleen de tekening, om te verschuiven en te zoomen, zonder draaiplateau. In de presentatie draait [[T]] of de knop {{ui:viewMode.turntable}} de weergave langzaam rond het model, om het te laten zien of voor een korte schermvideo; slepen met de muis houdt hem vast. Bij meerdere bouwplaten draait de draaitafel om de delen van de huidige plaat, en als je de presentatie verlaat, komen het aanzicht en de zoom van ervoor terug. {{ui:viewMode.save}} ernaast maakt van een hele omwenteling een bestand om te versturen, bijvoorbeeld naar een klant: een video van 12 seconden of een bewegende GIF die in veel e-mails en forums vanzelf afspeelt. Het begint met de kijkhoek en zoom die je ziet, toont alleen het model en heet zoals het ontwerp; [[Esc]] annuleert. {{ui:viewMode.background}} geeft de presentatie een eigen kleur, zodat witte of heel lichte delen opvallen: een van de kant-en-klare kleuren, een willekeurige uit het kleurveld of een hexwaarde. De keuze blijft voor de volgende keer en geldt ook voor het opgeslagen bestand, terwijl de editor zijn achtergrond houdt; {{ui:viewMode.backgroundEditor}} maakt haar ongedaan. Een schets verschijnt op de kleur van haar blad. {{ui:viewMode.text}} zet een paar regels in een hoek naast het model, bijvoorbeeld de naam, de klant en de datum, in je eigen kleuren en met of zonder kader erachter. Ze staan ook in het opgeslagen bestand. Ze horen bij het ontwerp en gaan mee in het `.lyl`-bestand, waar iedereen aan wie je het geeft ze kan lezen. {{ui:viewMode.explode}} trekt de delen met een schuif van elkaar en laat zien hoe ze in elkaar passen: met {{ui:viewMode.explodeAll}} van het midden af, anders langs X, Y of Z. Langs een as blijft het eerste deel staan en gaan de andere ervan weg in de volgorde waarin ze op elkaar liggen; bij een kastje is dat Z, met de printplaat, het deksel en de schroeven erboven. De delen van een bundel bewegen los van elkaar, een groep als één deel. Het opgeslagen bestand toont de delen zoals de schuif ze heeft. Het ontwerp verandert niet, en elke presentatie begint op 0 %.

![De voorbeeldmodus: alleen het werkvlak met raster, de weergavekubus en het model blijven over, en rechtsboven de knop Voorbeeld verlaten.](shot:preview-mode)

## Je eerste onderdeel

Als voorbeeld bouwen we een blok met een gat.

1. Klik in het lint op {{ui:editor.addShape}} en kies {{ui:shape.box}}. De vorm hangt nu aan je muisaanwijzer. Met een klik op het werkvlak zet je hem neer.
2. Stel rechts de afmetingen in, bijvoorbeeld 40 mm lang, 40 mm breed en 20 mm hoog.
3. Zet op dezelfde manier een {{ui:shape.cylinder}} in het midden, 14 mm doorsnede en 30 mm hoog. Hij moet hoger zijn dan het blok, zodat hij er helemaal doorheen steekt.
4. Selecteer de cilinder en klik rechts op {{ui:inspector.hole}}. Hij wordt doorzichtig: het lichaam is een gereedschap geworden dat materiaal weghaalt.
5. Selecteer beide vormen en klik op {{ui:editor.tool.group}}. Het blok heeft nu een gat.

![De cilinder is een gat en steekt boven het blok uit.](shot:hole-before)

![Na het groeperen heeft het blok een boring.](shot:hole-after)

Zo maak je boringen, sleuven en kamers. Het hoofdstuk [Lichamen en gaten](chapter:solids-and-holes) legt het uitgebreid uit.

## Nieuw sinds je laatste bezoek

= Opent de lijst met nieuwigheden per versie, de nieuwste bovenaan.

Open je layerling opnieuw na een update, dan toont een kaart op de startpagina wat er is bijgekomen sinds je hier het laatst was: elke versie sindsdien, de nieuwste eerst. Na een lange afwezigheid scrol je binnen de kaart naar beneden. Daaronder voegt {{ui:whatsNew.earlier}} ook de versies van vóór je laatste bezoek toe. Sluit hem met {{ui:whatsNew.dismiss}} en hij blijft weg tot de volgende update. {{ui:whatsNew.footerLink}} onderaan de startpagina toont de nieuwste toevoegingen op elk moment opnieuw. In de editor opent de knop {{ui:whatsNew.footerLink}} naast {{ui:editor.guide}} rechtsboven dezelfde lijst, net als het zoeken naar opdrachten; hij blijft open naast je ontwerp terwijl je het nieuwe uitprobeert. De browser onthoudt de laatste versie die je hebt gezien, en niets over jou verlaat de browser.

Af en toe staat er een tweede kaart boven: een bericht van de maker van layerling, bijvoorbeeld over een pauze waarin antwoorden langer duren. Die verschijnt alleen op de dagen waarvoor ze bedoeld is, en {{ui:announcement.hide}} verbergt haar. Sommige, zoals een feestdagengroet, blijven de eerste dagen staan en zijn pas daarna te verbergen.

Op een kopie van layerling op je eigen computer of server heeft de melding "Update beschikbaar" een knop, {{ui:update.previewShow}}, die laat zien wat de update brengt voordat je hem installeert. De lijst wordt pas bij GitHub opgehaald als je op de knop drukt.

## Van ontwerp naar print

Is je onderdeel klaar, klik dan op {{ui:editor.export}}, kies STL of 3MF en download het bestand. Open het in je slicer, bijvoorbeeld Bambu Studio, PrusaSlicer, OrcaSlicer of Cura. Kies je in de instellingen je printer, dan zie je al tijdens het bouwen of het onderdeel op het printbed past. Meer in [Printen](chapter:printing).

> **Tip:** Kom je van Tinkercad, dan vind je snel je weg: plaat, vormen, lichaam en gat, groeperen, uitlijnen en spiegelen werken bijna hetzelfde. Nieuw zijn vooral afschuinen en afronden, uithollen, schroefdraad en schetsen. Ook je eigen Tinkercad-ontwerpen kunnen mee, zie [Bestanden, opslaan en delen](chapter:files-and-saving).
