<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="layerling-logo">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">Eenvoudige 3D-CAD voor 3D-printen</h3>
        <p align="right">
          Zet een vorm neer, snijd er een gat in, rond een rand af, print het. In je browser, zonder account en zonder CAD-ervaring.
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="GNU AGPLv3-licentie" src="https://img.shields.io/badge/license-AGPLv3-663399"></a>
    <img alt="Geen account nodig" src="https://img.shields.io/badge/no%20account-nothing%20to%20sign%20up%20for-dd7906">
    <img alt="Gemaakt voor 3D-printen" src="https://img.shields.io/badge/made%20for-3D%20printing-ff9e2c">
    <a href="#layerling-mcp-skill"><img alt="Door AI te besturen" src="https://img.shields.io/badge/AI--drivable-MCP%20server-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <strong>Nederlands</strong> · <a href="README.pl.md">Polski</a> · <a href="README.sv.md">Svenska</a> · <a href="README.ar.md">العربية</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-cn.md">简体中文</a> · <a href="README.zh-tw.md">繁體中文</a></p>
</div>

<p align="center">
  <img src="docs/media/screenshot-en.png" width="763" alt="layerling in de browser">
</p>

<p align="center"><em>layerling in de browser</em></p>

<p align="center"><a href="https://layerling.com/handleiding/index.html"><strong>Handleiding</strong></a>, stap voor stap en met afbeeldingen</p>

## Voor wie is het

Je hebt een 3D-printer. Je wilt een onderdeel dat ergens op past, geen carrière in CAD.

layerling werkt zoals je al denkt: zet een vorm op het printbed, trek hem op maat, maak van een tweede vorm een gat, groepeer de twee, exporteer, print. Er valt niets te leren voordat je begint en **je hoeft je nergens aan te melden** – open de pagina en ga bouwen. Je ontwerpen blijven in je eigen browser: geen account, geen cloud, er wordt niets geüpload.

### Kom je van Tinkercad?

layerling zit een stap verder dan Tinkercad, richting Fusion 360: het werkt op dezelfde manier, dus je herkent alles – het printbed, de vormen, solids en gaten, groeperen en degroeperen, bundelen, met Alt slepen voor een kopie – maar het houdt niet op waar Tinkercad ophoudt. Wat je daar miste, ligt hier voor je klaar:

- **Afschuining en afronding.** Kies een rand en schuin hem af of rond hem af – het ding waar mensen het vaakst om vragen zodra een geprint onderdeel er af moet uitzien of ergens in moet passen. Bewerkte randen blijven aanpasbaar: haal een bewerking weer weg of klik op Bewerken om de waarde op dezelfde randen te veranderen; nieuwere afrondingen en afschuiningen erbovenop worden daarna opnieuw gelegd.
- **Uithollen, splitsen, schetsen, schroefdraad.** Hol een lichaam uit tot een gelijkmatige wand, splits het met een vlak, teken schetsen met exacte lengtes en hoeken en extrudeer of draai ze rond (revolve), en voeg schroeven, moeren en getapte gaten toe.
- **Patronen en omwikkelen.** Herhaal een vorm in een rij, een raster van kolommen en rijen, een cirkel of een spiraal, of wikkel een patroon of tekst om een cilinder.
- **Gatenpatronen.** Klik op een vlak oppervlak en verdeel er ronde, vierkante, rechthoekige, zeshoekige, slobgaten of druppelgaten over, in een raster of verspringend, met tussenafstand, marge en diepte - ventilatieroosters, luidsprekerroosters en mandjes in één stap. Druppelgaten zijn rond met een punt bovenop, zodat ze in een staande wand zonder support printen.
- **Draadinzetten.** Klik op een plek op een plat vlak of een ronde wand en krijg het gat voor een warm in te drukken inzetstuk (M2 tot M8, 1/4-20 of een eigen maat). Het gereedschap controleert eerst of de wand naast het gat en de diepte erachter genoeg zijn, en blokkeert het gat als dat niet zo is - een groene ring betekent doorgaan, een rode stoppen.
- **Schalen in procenten.** Maak een of meer onderdelen een percentage groter of kleiner - samen, zodat de opstelling meegroeit, of elk op zijn eigen plek.
- **Maten gelijkmaken.** Houd Alt ingedrukt op een uitlijnpunt en de onderdelen rekken uit in plaats van te verschuiven: tot de zijkant van een ander onderdeel, of tot zijn breedte, lengte of hoogte - om bijvoorbeeld een doos te ruilen voor een cilinder van dezelfde grootte.
- **Gelijke tussenruimte.** Verdeel onderdelen van verschillende grootte zo dat de ruimte ertussen overal even groot is - tussen de twee buitenste, op een bord met dezelfde ruimte aan de randen, of rij voor rij, zoals bij een insteekpuzzel; of typ de tussenruimte in.
- **Meten en naar binnen kijken.** Meetlint, linialen, een doorsnede die het model openknipt, en een geschiedenisschuif om terug te kijken naar eerdere toestanden.
- **Echte geometrie eronder.** layerling bewaart exacte CAD-vormen, niet alleen een mesh, dus een afgeronde rand blijft een afgeronde rand – helemaal tot in een STEP-bestand voor een volwaardig CAD-programma.

Het is geen volledig CAD-pakket: er is geen parametrische tijdlijn en er zijn geen assemblies. En je kunt het **zelf draaien**: installeer het als app (dan start het ook zonder internet), of host je eigen kopie op Windows, een NAS of een thuisserver – zie [Aan de slag](#aan-de-slag).

> **Een AI kan met je meebouwen.** layerling heeft een MCP-server aan boord. Een AI-client zoals Codex of Claude ziet een
> open editortabblad en werkt daarin: vormen toevoegen, maten aanpassen, groeperen, snijden, randen afronden, de scène
> uitlezen, afbeeldingen van de weergave maken. Jij beschrijft het onderdeel, de AI bouwt het, jij kijkt mee en grijpt in
> wanneer je wilt. Dit draait lokaal, er verlaat niets de browser – zie [layerling MCP Skill](#layerling-mcp-skill) voor
> de installatie.
>
> Het makkelijkst stel je het in door je AI-assistent de link naar dit project te geven en te vragen alles klaar te zetten.

## Wat het kan

### Bouwen

- **Een echt printbed** – raster, snappen, handgrepen om te verplaatsen, van formaat te veranderen en te draaien, en een paneel met de exacte getallen als je die nodig hebt.
- **Positie intypen** – de kaart Positie zet een lichaam op een exacte X, Y en Z, en onderdelen kun je naast het printbed parkeren, zoals in Tinkercad.
- **Aspijlen** – rode, groene en blauwe pijlen op de linkervoorhoek van het printbed tonen X, Y en Z zoals de getallen tellen, net als in Bambu Studio en OrcaSlicer; ze zijn uit te zetten in de instellingen.
- **Een draaipunt dat blijft** – stel een draaipunt in voor een lichaam en het blijft bij dat lichaam: het beweegt, draait en schaalt mee, wordt opgeslagen en kan als X, Y en Z worden ingetypt of met de muis worden versleept, waarbij het snapt op hoeken en randmiddens - voor scharnieren en verbindingen.
- **Licht en schaduw naar smaak** – contrast van de schaduwwerking, sterkte en zachtheid van de schaduwen, en richting en hoogte van het licht, tot recht van boven zoals in Tinkercad, allemaal in de instellingen. Een knop "Tinkercad-look" zet kleuren, raster en licht in één keer zoals daar, en de donkere rasterlijnen kunnen elke centimeter komen, in een eigen kleur.
- **Snelle modus** – voor langzamere computers: één schakelaar in de instellingen zet schaduwen, randlijnen en het nadraaien van de camera uit en tekent de weergave op schermresolutie; het nadraaien van de camera kun je ook los uitzetten, zodat de weergave stopt zodra je loslaat.
- **Vlakken uitlijnen en de hoeken zien** – het gereedschap Vlakken uitlijnen brengt een vlak van het ene onderdeel tegen een vlak van een ander, rakend of gelijk, eventueel met een tussenruimte; een gedraaid lichaam toont zijn hoeken om X, Y en Z onder de selectie, en de kaart Rotatie in zijn instellingen neemt ze als getallen. Desgewenst komen in dezelfde stap ook de middens van de vlakken op elkaar te liggen.
- **Snappen op andere vormen** – tijdens het verplaatsen klikt een vorm met zijn randen of midden vast op de randen en middens van de vormen eromheen, met een hulplijn, zodat onderdelen precies aansluiten zonder getallen te typen. Alt tijdens het slepen zet dat even uit; Shift houdt de beweging op één as, en Alt vanaf het begin ingedrukt sleept een kopie, zoals in Tinkercad.
- **Neerzetten op vlakken** – zoals Cruise in Tinkercad: een nieuwe vorm gaat liggen op het vlak onder de aanwijzer, ook op schuine vlakken, en C pakt de selectie op en zet die op dezelfde manier op een ander vlak neer. Met Shift ingedrukt bij het neerzetten zakt hij er in plaats daarvan in, rechtop en met de bovenkant gelijk met het vlak - voor een verzinking of een kopboring.
- **Referentiepunten** – klik met rechts op een lichaam om het midden, de hoeken of de randmiddens te markeren met punten die niet geprint worden en waarop gesleepte vormen snappen; sleep een punt of typ de coördinaten in, en de markeringen worden met het ontwerp opgeslagen. Het meetlint kan het midden van een meting markeren, bijvoorbeeld het middelpunt van een rond gat.
- **Gradenboog** – de gradenboog in de weergavebalk meet de hoek in een hoekpunt uit drie klikken, of tussen twee platte vlakken (een afschuining van 45° geeft 45° · 135°); hij klikt vast op hoeken en randen zoals het meetlint en volgt de lichamen.
- **Meetbalk** – meetlint, winkelhaak, gradenboog en doorsnedeweergave kunnen in een eigen balk staan die je verplaatst en inklapt, en de weergavebalk kan weggelaten worden.
- **Patties, een patroonplaat** – een plaat als sjabloon, stempel of mal met een van veertien patronen, waaronder een gaatjesbord, in een ronde, rechthoekige, waaier-, veelhoek- of stervorm, met schuine openingen en een printafschuining.
- **GridFlock-puzzel** – een voor de printer gesplitste Gridfinity-grondplaat kan met kleine puzzellipjes in elkaar worden gedrukt, zonder losse verbinders of clips.
- **Notities die de AI leest** – vink *Voor de AI* aan bij een notitie en een AI-agent op de MCP-brug pakt haar op als verzoek: hij leest de notitie, doet het werk en antwoordt onder jouw tekst. Hij kan ook eigen notities op het model zetten, om op een plek iets te vragen of te melden.
- **Interactieve hulp** – druk op Shift+F1 of op het vraagteken in de groep Help en klik dan op een knop, veld of venster: een klein venster toont het deel van de handleiding dat erover gaat en opent het als je dat wilt.
- **Commando's zoeken** – druk op Ctrl+K en typ een gereedschap, een vorm of een commando ("fillet", "mirror", "cylinder") om er direct naartoe te springen; het begrijpt Engelse en Duitse woorden en toont de sneltoetsen naast elk item.
- **Zoeken in de instellingen** – typ "zoom" of "donkere modus" boven de onderdelen van het instellingenvenster, en de passende instellingen uit alle onderdelen staan onder elkaar, klaar om te wijzigen.
- **Je eigen toetsen** – leg elke opdracht uit het zoeken op een toets naar keuze, in het venster Sneltoetsen: centreren op het werkvlak, het vormenpaneel of je favoriete vorm zit dan één toets verderop.
- **Je eigen lint** – haal de groepen en knoppen die je nooit gebruikt uit het lint, in de instellingen (Weergave); opdrachten zoeken en de toetsen voeren ze nog steeds uit, en de volgorde van het lint blijft hetzelfde.
- **Favorieten** – klik met de rechtermuisknop op een knop van het lint of een vorm uit de bibliotheek om hem in een groep favorieten naast Bestand te zetten; sleep die groep naar de weergave en hij zweeft daar als balk die je kunt inklappen, verplaatsen en van één kolom tot één rij kunt uittrekken.
- **Focusmodus** – verberg op een klein laptopscherm de titelregel en de voettekst van de editor met één knop of met Ctrl+Shift+F; een kleine balk boven de weergave houdt de tabbladen, de startpagina, opdrachten zoeken en de instellingen. Hij komt ook vanzelf zolang de browser schermvullend is (F11).
- **Detailniveau** – een schuif in de weergavebalk verbergt stap voor stap de hulpmiddelen rond het model, van notities en labels tot afstanden, maten, aspijlen en het raster; houd V ingedrukt om even alles te zien. De editor en de schets hebben elk een eigen schuif
- **Geschiedenisweergave** – kijk met een schuif terug naar elke eerdere toestand van het project, zonder iets te veranderen; exporteer die toestand of begin er een nieuw project mee. Door @rmpel.
- **Millimeters of inches** – met Imperial-eenheden wordt elke maat in inches getoond, als breuken zoals in Tinkercad (1 5/8) of als decimalen, het snapraster gaat in stappen van 1/64 tot 1 inch, en het raster van het printbed wordt in inches getekend.
- **Het printbed van jouw printer** – kies een van meer dan 230 gangbare printers en het printbed krijgt het bijbehorende formaat. De naam en het bouwvolume staan in de hoek van het werkvlak (een schakelaar in de instellingen verbergt dit en de naam van het ontwerp), en er verschijnt een waarschuwing als een lichaam over de rand uitsteekt.
- **Meerdere printplaten** – een ontwerp dat meer dan één plaat nodig heeft om te printen, krijgt platen naast elkaar, zo groot als het werkvlak: een lichaam hoort bij de plaat waarop het staat, „Over platen verdelen” legt de onderdelen rij voor rij neer en voegt zo nodig platen toe, elke plaat wordt apart tegen de printer gecontroleerd, en de export schrijft één plaat, alle platen of één bestand per plaat in een ZIP, om ze na elkaar te printen.
- **Overhangen en filament** – "Overhangen tonen" arceert elk vlak dat steiler is dan 45° (of de eigen hoek van je printer) en dus support nodig zou hebben, en het exportvenster toont volume, gewicht en meters filament voordat je gaat slicen.
- **Print controleren en Printanalyse** – Print controleren zegt in één venster wat er bij het printen mis zou gaan: wanden te dun voor de nozzle, zwevende delen, een onderdeel dat op te weinig staat, overhangen en open meshes. Printanalyse snijdt de onderdelen in lagen op de laaghoogte van je slicer en zet de bevindingen van onder naar boven op een rij, elk met wat helpt; een klik op een bevinding opent de laagweergave op die laag, met de plek ingekleurd. Het is geen slicervoorbeeld.
- **Steunrib** – print een onderdeel schuin op één rand zonder de supports van je slicer: klik op het onderste vlak en er staat een dunne rib onder, een kleine afstand eronder, op een ovale voet, met bruggetjes van precies één laag hoog en één lijn breed die het onderdeel vasthouden en er daarna af breken; nozzle en lagen zoals in je slicer.
- **Stencilbruggen** – print een stencil met tekst die er helemaal doorheen gaat: het midden van letters als o, a en b krijgt kleine bruggetjes naar de plaat, zo breed en zo hoog als je instelt (gelijk met de onderkant, in het midden of bovenaan), gegroepeerd met de plaat als gewone blokken die je kunt verplaatsen of verwijderen. Pas je de tekst aan, voer het dan opnieuw uit en de bruggen worden opnieuw gemaakt.
- **Vormenbibliotheek** – blokken, cilinders, capsules (eventueel met één kleiner uiteinde, bijvoorbeeld voor een riembeschermer), bollen, kegels, gebogen kegels (als een trompet of een koepel), piramides, wiggen, holle hoeklijsten (een strip met een holle zijde voor een binnenhoek), tekst, daken, halve bollen, torussen, buizen, lofts van de ene omtrek naar de andere (bijvoorbeeld van vierkant naar rond, massief of met een wand, recht of vloeiend uitlopend, gedraaid of met een schuine bovenkant), veelhoekige prisma's van drie tot vierentwintig zijden, spiraalveren, klokveren (vlak opgerold) en vlakke veren (met ronde, zigzag- of hoekige golven en een oog of lip aan elk uiteinde), een print-in-place-scharnier, schroefpalen voor inzetmoeren of zelftappende schroeven (M2 tot M5, #2-56 tot 1/4-20), klikhaken met hun nok, ribben en knoopplaten, een kliksluiting zoals op het accuklepje van een camera (twee pennen en een klem over beide, passend bij de sluitingen van het deksel-gereedschap), Gridfinity-bakken (elk vak kan verder worden opgedeeld, in de breedte en in de diepte) en -draagplaten, gekartelde grepen (recht, gekruist of rond) en meer. Een patroonplaat maakt sjablonen, stempels en mallen uit dertien patronen of een eigen figuur.
- **Vazen, potten en lampenkappen** – een eigen vorm Vaas: lichaamsvorm, doorsnede (ook zelf getekend) met een tweede om in over te gaan, draaiing, patronen, afvoergaten, een voet, een schotel en een deksel, massief voor de vaasmodus van de slicer of hol. Een theepotdeksel is de bovenkant van de vaas zelf, zodat groeven en draaiing over de naad doorlopen. Door @marcus040473.
- **Schroefdraad die past** – draadstangen, schroeven met inbus-, verzonken, zeskant-, vierkant-, flens- of vleugelkop of een stergreep (desgewenst met een kraag tussen kop en draad, of bovenop een moer), zeskant-, vierkant-, flens- en vleugelmoeren en stergreepmoeren, sierringen (rozetten) voor verzonken schroeven en getapte gaten. M2 tot M12, UNC/UNF van #4 tot één inch en de Whitworth-pijpdraden G1/16 tot G4 (ISO 228-1) zijn één klik verwijderd, net als de conische NPT-pijpdraad van 1/16" tot 4" (ASME B1.20.1), of stel zelf diameter en spoed in, ook linksdraaiend; bij een inch- of G-maat vraagt het veld om gangen per inch in plaats van millimeters. De uiteinden kunnen een afschuining krijgen, en een getapt gat is een snijvorm: zet het in een onderdeel, groepeer, en het gat komt er met schroefdraad uit.
- **Tandwielen die in elkaar grijpen** – rechte, schuine, visgraat- en kegeltandwielen, binnentandwielen en tandheugels met evolvente tanden, ingesteld met module en aantal tanden zoals in een tandwielgenerator, met drukhoek en speling voor het printen - of met ronde tanden, vergevingsgezind bij kleine geprinte tandwielen en een prettige grip op knoppen. Selecteer twee tandwielen en het paneel geeft de hartafstand waarop ze in elkaar grijpen.
- **Hirth-koppelingen** – een schijf met V-vormige tanden die vanuit het midden naar buiten lopen: een omgedraaide kopie grijpt erin op elk veelvoud van één tand en centreert zichzelf, voor verstelbare scharnieren, statiefkoppen en indexknoppen. Stel het aantal tanden, hun hoogte en de boring in; het is een exact lichaam voor de randgereedschappen en STEP.
- **GT2-poelies** – een tandriemschijf voor een GT2-riem van 2 mm, met de echte GT2-tandvorm uit bogen. Je stelt het aantal tanden in (elk aantal van 10 tot 200, niet alleen de maten die te koop zijn), de riembreedte, de flenzen, de naaf en de boring; de diameter volgt uit de tanden. Het is een exact lichaam voor de randgereedschappen en STEP.
- **Solids en gaten** – maak van vormen snijvormen en groepeer ze tot de uiteindelijke geometrie. Groep bewerken (**E**) legt de onderdelen van een groep los om ze aan te passen en bouwt hem opnieuw op met Klaar – ook een groep binnen een groep, zo diep als het ontwerp gaat. Een doos als gat kan op elke hoek een klein rond gat krijgen (Hoekuitsparing), zodat een vierkante pen met scherpe hoeken ruimte heeft.
- **Meerkleurige groepen** – een groep kan elk onderdeel in zijn eigen kleur tonen, ook nadat er gaten in zijn gesneden, en een 3MF- of OBJ-export behoudt die kleuren, zodat de slicer de onderdelen aan filamenten kan koppelen.
- **Beschilderen** – kleur delen van een lichaam direct in het ontwerp, zoals in de slicers: vul een vlak, leg een ronde vlek, schilder met een penseel waarvan de breedte de druk van een pen volgt, schilder een horizontale band rond het lichaam op een bepaalde hoogte, omcirkel een gebied met een lasso, of laat de magnetische lasso de rand vinden langs een knik in het oppervlak, de omtrek of verf die er al is. Gaten vullen geeft kleine losse vlekjes de kleur eromheen; een 3MF-export behoudt de verf voor OrcaSlicer, Bambu Studio en PrusaSlicer.
- **Bundelen** – Ctrl+B houdt onderdelen bij elkaar zoals de bundel in Tinkercad: ze bewegen, draaien en schalen als één geheel, maar houden hun kleuren en blijven in de export aparte lichamen – handig voor meerkleurige prints.
- **Doorsnijding** – houd alleen over wat twee of meer geselecteerde solids gemeen hebben, of waar solids en gaten elkaar overlappen.
- **Omhulling** – omhul de geselecteerde vormen met hun convexe omhulling, het kleinste lichaam zonder deuken om ze allemaal heen: een halve bol op een cilinder wordt een koepel, vier palen een doos met ronde hoeken. Gaten in de selectie worden daarna uitgesneden.
- **Koekjesvormer** – een wand en een platte rand rond de omtrek van een schets of een SVG, of van waar een vorm op staat, vanuit één klein venster; de binnenkant van een e of een a krijgt een eigen wand, vastgehouden door bruggen aan de rand of door een plaat over de hele omtrek, met kleine afrondingen zodat dunne delen niet afbreken, en lager gemaakt drukt hij een tekst alleen in het deeg in plaats van hem uit te steken. De omtrek wordt gespiegeld, zodat tekst en logo's goed om uit het deeg komen, en de wand loopt uit in een dunne snijrand. Wanddikte, snijrand, hoogte en rand zijn de vulmodi van de schets, dus elk kan achteraf worden veranderd.
- **Flexi-scharnieren** – snijd een plat lichaam dat je zelf hebt getekend, een vis, een slang of een draak, in schakels met een ter plekke geprint scharnier bij elke snede: een rechtopstaande knokkel met kegels van 45° in een kom van de volgende schakel, zodat de figuur na het printen beweegt, zonder support of montage. Aantal scharnieren, speling, uitslag en scharniergrootte zijn instelbaar. Of de schakels klappen in plaats daarvan op en neer, zoals bij een flexi-sleutelhanger: elke snede wordt een plat scharnier van knokkels met kegels, dwars door het lichaam op halve hoogte.
- **Schetsen verbinden (loft)** – twee schetsen of geïmporteerde SVG's worden één exact lichaam, met de omtrek van de onderste onderaan en van de bovenste bovenaan en rechte wanden ertussen: een trechter, een overgang van vierkant naar rond, of van twee ringen een taps toelopend frame. Groep bewerken opent de twee schetsen weer.
- **Splitsen** – snijd solids of gaten in tweeën met een vlak; een uitgehold lichaam behoudt zijn holte. Draai het vlak voor een schuine snede, sleep aan de pijl, of leg het met "Vlak kiezen" op een willekeurig vlak. Een zonder verbinders gesplitste groep wordt twee groepen die hun delen behouden. Bij holle delen zoals een lange buis verbindt een mof de helften: een ring om de opening die in de andere helft past en de binnenkant glad laat.

### Verfijnen

- **Afschuining en afronding** – schuin elke rand van een solid af of rond hem af, of hol een rechte rand uit als holle afronding, zoals de uitgesneden hoeken van een doos, en haal de bewerking later weer weg of pas hem aan.
- **Schetsen** – teken omtrekken met lijnen, curves en kant-en-klare vormen, teken uit de vrije hand met pen, vinger of muis (de lijn wordt een paar punten die je kunt bewerken), zet lijnen al tijdens het tekenen op lengte en hoek ("50<30", Shift snapt in stappen van 15°), typ lengtes, hoeken, maten en de positie van een geselecteerde omtrek, een punt of een curvehandvat in (sommen zoals "60+12.5" werken in elk getalveld), rond hoeken af of schuin ze af, snap op de omtrekken van andere lichamen, teken hulplijnen om op te snappen, en extrudeer of draai ze rond tot exacte lichamen. Rondgedraaid met een spoed windt de omtrek zich op als één doorlopende schroefvormige streng in plaats van ringen, zoals filament op een spoel. Een schets kan ook als lijn worden opgebouwd: een gesloten omtrek wordt een kader, binnen, buiten of gecentreerd op de lijn, en een open lijn een strook met platte, vierkante of ronde uiteinden. Een tekening of foto onder de schets wordt met één klik overgetrokken tot schetslijnen, het donkere of het lichte deel, bij een drempel die je instelt.
- **Uithollen** – maak van een lichaam wanden van één dikte, open aan de zijden die je kiest (boven, onder, voor, achter, links, rechts, in elke combinatie) of gesloten – voor doosjes, bekers en behuizingen. Een doos die bovenaan open is, kan een Gridfinity-bodem krijgen, met gaten voor magneten of verzonken schroeven in de voetjes. Zonder tussenschotten kan het een eenvoudige losse bak maken om eruit te tillen; in een doos die aan de voorkant en bovenkant open is, wordt die bak een lade, met een ronde knop of een greeplijst om hem uit te trekken. Plankdragers kunnen ook in een doos die aan de voorkant open is, zoals een boekenkast.
- **Hellen en versmallen** – laat de bovenkant van een doos, cilinder, veelhoek, buis, wig of rond dak naar één kant aflopen, of de zijkanten van alles behalve de buis naar één kant toe versmallen, recht of gebogen, met een getal of met een punt aan het uiteinde: een dak dat in de lengte helt, een oprit, een schuin pijpeinde, de boeg van een boot. Een helling blijft exact voor afschuiningen, afrondingen en STEP, en een versmalde doos, wig of rond dak ook. Door @plazmabokor.
- **Deksels** – het deksel voor een doos, pot of bak die bovenaan open is, uit de eigen omtrek, rond of hoekig: in de opening geduwd, over de buitenkant gezet of er plat op gelegd, met een strakke, normale of losse passing (0,1, 0,2 of 0,3 mm per kant) of een eigen speling, dekseldikte en de diepte en wand van de kraag. Het komt naast het lichaam te liggen, omgedraaid met de plaat naar beneden, klaar om zonder support te printen. Het deksel volgt zijn doos als de vakken of de maat veranderen, kan elk vak een opschrift geven, en de tussenwanden kunnen een los inzetstuk zijn. Het kan dicht blijven met clips of sluitingen die op de doos worden meegeprint, waaronder spansluitingen zoals op een gereedschapskoffer en draaiknevels zoals op een kastdeur.
- **Gietmal & stans** – maak van een lichaam een gietmal om het af te gieten: twee geprinte helften met paspunten, gietkanaal en ontluchtingen, een kader om siliconen rond het origineel te gieten, of een open bak. De openingsrichting wordt voorgesteld (of je kiest er zelf een), ondersnijdingen worden rood gekleurd en het gietmateriaal bepaalt de krimp. Of maak een stempel en stans om leer, karton of folie te persen, met een reliëfmodus die het reliëf van een munt of logo in de stempel overneemt. Ook een dunne siliconen huidmal, een kernmal voor potten en bekers, bakken voor malhelften en een opgave van wat je moet mengen.
- **Verschuiven en uitsnijden** – laat een exact lichaam langs al zijn vlakken 0,01 tot 10 mm groeien of krimpen, of alleen zijwaarts zodat het zijn hoogte houdt, voor de speling van een klemmende passing of een kliksluiting, of snijd in één stap een onderdeel met speling rondom uit een ander, terwijl het onderdeel blijft staan. Met **Beide stukken houden** is het onderdeel alleen een snijvorm: het lichaam valt op zijn plek in twee stukken uiteen, het stuk met de uitsparing en het stuk dat erin lag.
- **Ponsen** – snijd de omtrek van een lichaam langs X, Y of Z recht door een ander, waar de stempel er ook voor staat: het silhouet van een theepot door een bord, een logo door een deksel. De stempel blijft om te verschuiven en opnieuw te gebruiken, speling laat een geprint onderdeel erdoorheen, en de opening is een exact schetslichaam.
- **Speling controleren** – voordat je onderdelen print die moeten bewegen, een ter plekke geprint scharnier, een flexi-figuur, een deksel in zijn doos: controleer de selectie of alle zichtbare objecten paar voor paar op overlappen, raken, te krap of goed tegen een minimale speling die je instelt, tussen lagen of naast elkaar; een klik op een paar toont de plek. Door @marcus040473.
- **Oppervlaktestructuur** – leg een reliëf op elk lichaam, voor grip of voor het uiterlijk: groeven, kartels, honingraat, noppen, Voronoi-cellen, hoogtelijnen of terrassen zoals op een kaart, bakstenen, houten gevelbekleding, breisel, touw, mandvlechtwerk, koolstofvezel, boomschors, houtnerf, scheuren, een afbeelding als hoogtekaart, getegeld of één keer opgedrukt, of tekst, rond ronde lichamen of plat langs een as. Tot zes patronen op één lichaam, elk op eigen vlakken: bakstenen op de wanden en kartels bovenop. Voor een print in twee kleuren kan het patroon ook een eigen onderdeel worden, in een eigen kleur. Door @marcus040473.
- **Vlak verwijderen** – klik op de vlakken van een afronding, een gat of een nok en verwijder ze: de vlakken eromheen groeien en sluiten de opening, en het lichaam blijft exact voor meer afrondingen en de STEP-export.
- **Eigen vormen** – zet lichamen die je steeds weer nodig hebt bovenaan in de vormenbibliotheek en voeg ze met een klik of door te slepen in elk ontwerp in; in de browser, of met de gedeelde opslag op de server voor elk apparaat. "Alles back-uppen" neemt ze mee.
- **Gatenpatroon** – perforeer een vlak oppervlak van een lichaam of de ronde wand van een cilinder, buis of boring (elk gat wijst naar de as, de rijen gaan helemaal rond): kies het vlak, kies ronde, vierkante, rechthoekige, zeshoekige, slobgaten of druppelgaten (rond met een punt bovenop, zodat een gat in een staande wand zonder support print), stel maat, tussenafstand, raster, verspringend of een krans langs de rand (op afstand of aantal, een gat op elke hoek), gewone gaten, cilindrische of verzonken boringen (met metrische schroefmaten) of een eigen vorm uit de scène (klinknagels, traanplaat, opgezet of ingesneden), de marge tot de rand en de diepte (door het hele onderdeel of tot een vaste diepte) in, en zie de gaten als voorbeeld voordat je ze maakt. Het blijven gewone gaten, gegroepeerd met het lichaam, dus degroeperen maakt ze weer los.
- **Draadinzet** – het gat voor een warm in te drukken inzetstuk: kies de maat, klik op de plek op een plat vlak of de ronde wand van een cilinder of buis, en een ring toont of het onderdeel de wand naast het gat en de diepte erachter heeft die de inzet nodig heeft. Het gat wordt gemaakt als exacte cilinder, gegroepeerd met het lichaam.
- **Magneetkamer** – een kamer voor een ronde magneet met een smallere lijmholte eronder: klik op een plek op een plat vlak of een ronde wand, en een ring toont groen of rood of de wand ernaast en de diepte erachter genoeg zijn. Ook in het onderdeel dat ertegenaan komt wordt de passende kamer gesneden, en Splitsen biedt magneten als verbinders aan.
- **Kabelkanaal** – een ronde tunnel door een lichaam voor een kabel of de draad van een led: klik waar hij erin gaat en waar hij eruit komt, en layerling vindt de weg door het midden van het lichaam, met de wand en de kleinste bocht die je instelt.
- **Vlak** – duw een vlak van een lichaam naar buiten of snijd er een uitsparing in: kies het vlak, kies Naar buiten of Naar binnen, stel een inspringing vanaf de rand, een hoekradius en de diepte in en zie het resultaat als voorbeeld. Het werkt ook op geïmporteerde STL's, en wat het toevoegt blijft een gewoon schetslichaam, gegroepeerd met het lichaam.
- **Om een cilinder wikkelen** – leg een SVG-patroon, een logo of belettering op de wand van een beker of buis, verhoogd of gegraveerd, en centreer het op de cilinder.

### Bestanden

- **Je eigen lettertypen** – gebruik elk TrueType-, OpenType- of WOFF-lettertype voor tekst, of in Chrome en Edge een lettertype dat op de computer is geïnstalleerd. Een ontwerp bewaart alleen de omtrekken van A tot Z, a tot z en de andere letters die het gebruikt, dus het opent overal. Arabisch en Hebreeuws lopen van rechts naar links, Arabische letters worden aan elkaar geschreven.
- **Je eigen modellen meebrengen** – importeer STL, OBJ, 3MF, STEP, SVG of DXF en bouw eromheen. Een DXF-onderdeelcontour, zoals een lasersnijbedrijf of leverancier die stuurt, komt binnen als lichaam met de gaten als eigen gaten, bogen en cirkels blijven echt. Een SVG komt binnen als schetslichaam: een vlak, een lijn aan de buiten- of binnenkant van de lijnen, een silhouet zonder gaten, of de tekening rondom verbreed - samen een koekjesvorm uit één bestand, of de lagen van een meerkleurig logo. De vorm Tekst heeft dezelfde vulmodi en kan zijn letters aan de bovenkant, de onderkant (een V-vormige groef als de tekst snijdt) of aan beide kanten afronden of afschuinen, en de vormenbibliotheek heeft een naamplaatje: een tekst in gekleurde lagen voor een meerkleurige print, eventueel met een gat voor een sleutelring, een afgeronde of afgeschuinde rand op de letters en een vlakke inleg die elke kleur in één plat vlak laat zakken dat met de voorkant naar beneden wordt geprint, en een icoonplaatje: een SVG-icoon in dezelfde gekleurde lagen, met een aantal en "zoveel als er passen" om een printbed te vullen. Een gekleurde OBJ – uit layerling, of uit Tinkercad als ZIP met de bijbehorende `.mtl` – of een gekleurde 3MF, slicerprojecten inbegrepen, komt binnen als één lichaam per kleur, en een 3MF met meerdere objecten als één lichaam per object. Een schakelaar in het importvenster laat elke STL, OBJ of 3MF staan waar het bestand hem neerzet, zodat de delen van één model die als aparte bestanden zijn geëxporteerd op elkaar passen.
- **Labels met een achterkant, uit elke afbeelding** – naamlabels en pictogramlabels krijgen een tekst op de onderkant, een telefoonnummer voor een verloren sleutelbos, verzonken of vlak gevuld met een kleur. Een pictogramlabel wordt gemaakt van een SVG, PNG of JPG, en je geeft de breedte van het voltooide label op.
- **Gedraaide onderdelen** – houd **J** ingedrukt, en de pijltoetsen, slepen en de grepen verplaatsen een gedraaid of gekanteld onderdeel langs zijn eigen assen in plaats van die van het raster. De kaart Rotatie zet alle hoeken met één klik terug op 0, of neemt de huidige stand van een geïmporteerde mesh over als zijn nieuwe nul.
- **Meshes exact maken** – een STL, OBJ of 3MF van Printables of Thingiverse is alleen driehoeken; Exact maken vindt de vlakken, cilinders, kegels, bollen en tori en bouwt hem opnieuw op als exact CAD-lichaam, zodat een boring een echte cilinder is: afrondingen en afschuiningen volgen nette randen, vlakken kunnen worden verwijderd, en STEP draagt de echte vlakken. Mesh vereenvoudigen houdt scherpe randen en de randen van gaten precies op hun plek terwijl het vlakke delen uitdunt.
- **Exporteren wat je slicer wil** – STL, 3MF met namen en kleuren, of OBJ met kleuren, voor de selectie of de hele scène (verborgen onderdelen blijven buiten), plus STEP als het ontwerp verder moet naar een volwaardig CAD-programma, en het bovenaanzicht als SVG of als DXF met echte bogen en cirkels voor een lasersnijder. PNG slaat een strakke afbeelding van de weergave op, op dubbele resolutie en desgewenst met een transparante achtergrond. Een app die de editor in zich toont, zoals een slicer-plugin, kan het bestand direct overnemen.
- **Tekening exporteren** – selecteer een onderdeel, of hef de selectie op voor het hele zichtbare ontwerp, en kies **Exporteren → Tekening → PDF of SVG**. Maakt een voor-, boven- en rechterzijaanzicht in Europese projectie op een technisch tekenblad met rand, zonenummers en een titelblok rechtsonder, met buitenmaten, verborgen randen en tabellen met diameter en positie van ronde boringen evenwijdig aan de assen. **Maten toevoegen…** voegt eigen lengtes tussen hoeken en boringen en boringdiameters toe, in een venster aangeklikt en bij het ontwerp bewaard (ook in het `.lyl`-bestand) en in de PDF en SVG getekend. De aanzichten zijn 1:1 in millimeters; het blad is het kleinste ISO-formaat liggend waar het op past (of een groter afwijkend formaat). Print op **100% / werkelijke grootte**. Posities worden gemeten vanaf de linkeronderhoek van elk aanzicht. De gatentabellen gebruiken de nominale maten van de mesh en bematen schuine of niet-ronde gaten, schroefdraad, diepten en toleranties niet automatisch. De projectie is overgenomen uit het tekenwerk van [Cadverix-3D](https://github.com/WC3D/Cadverix-3D).
- **Updatemelding** – in het gepubliceerde programma merkt een open pagina zelf een nieuwe versie op en biedt aan om op te slaan en te herladen, met een lijst van wat er nieuw is.
- **Meerdere ontwerpen tegelijk verwijderen** – **Selecteren** op de startpagina kiest ontwerpen met een klik op hun kaart (of allemaal), en één vraag verwijdert de hele keuze; het werkt ook in de servermap.
- **Mappen voor je ontwerpen** – sorteer de ontwerpen op de startpagina in mappen (en mappen in mappen) door ze te slepen of met "Verplaatsen naar …"; de zoekfunctie doorzoekt ze allemaal en ook de beschrijvingen, waarin woorden als tags werken, de ontwerpen sorteren op Recent, Naam of Aangemaakt, en "Alles back-uppen" bewaart ze. Zet je een back-up terug met nieuwere versies van ontwerpen die je al hebt, dan vraagt layerling het één keer: vervangen, beide houden of laten staan. Begint de naam van een map met een emoji (`💡 Ideeën`), dan toont de map die als plaatje. **Beschrijving** in het menu van een kaart bewaart een paar regels over een ontwerp, zoals maat, materiaal of of het al geprint is; met de muis op de kaart zie je ze ernaast, met opmaak (Markdown werkt).
- **Projecten als bestanden** – sla een heel project op, inclusief geschiedenis, schetsen en groepen, als `.lyl`-bestand en werk ergens anders verder. In Chrome en Edge kies je zelf de map en slaat Ctrl+S weer op in datzelfde bestand; andere browsers downloaden het. Oudere `.skf`-bestanden uit eerdere versies openen nog steeds; bij opslaan wordt er dan een `.lyl` naast gezet.
- **Eerdere versies** – voordat Opslaan een `.lyl`-bestand overschrijft, bewaart layerling het bestand zoals het was, en tijdens het werken om de paar minuten een tussenstand; elke versie opent weer als nieuw ontwerp. Hoeveel er blijven stel je in onder Instellingen → Back-ups, en in Chrome en Edge kunnen ze ook in een eigen map. Een melding op de startpagina en in de editor herinnert je eraan alle ontwerpen in een bestand te back-uppen en dat op een tweede plek te bewaren: jouw ontwerpen, jouw back-up. In Chrome en Edge vraagt Opslaan eerst om bevestiging als het bestand sinds het openen ergens anders is gewijzigd, bijvoorbeeld op een tweede computer via een gesynchroniseerde map.
- **Bugrapport** – één link in de voettekst slaat een ZIP op met het ontwerp als `.lyl` en een tekst met de versie, browser en laatste meldingen, klaar om bij te voegen op het forum of op GitHub, die een losse `.lyl` weigeren.
- **Ontwerpen die je herkent** – alles staat in je eigen browser, elk ontwerp met een miniatuur.
- **Bijlagen** – bewaar notities, een foto van het geprinte onderdeel of een datasheet in het ontwerp: `.md`- en `.txt`-bestanden, `.png`-, `.jpg`- en `.webp`-afbeeldingen en PDF-bestanden reizen mee met het `.lyl`-bestand. Het oog opent een tekst of afbeelding in een venster; een PDF wordt gedownload. SVG wordt niet geaccepteerd, omdat het scripts kan bevatten.

### Weergave

- **Perspectief of recht van voren** – wissel tussen de normale weergave en een vlakke, orthografische weergave met de kubusknop naast de zoomknoppen, of door op **O** te drukken. Je kijkrichting en uitsnede blijven behouden.
- **De weergave draaien aan de kubus** – slepen aan de weergavekubus draait de weergave zoals de rechtermuisknop, op een tablet met één vinger; een klik springt nog steeds naar die zijde, en een klik op een hoek of rand kijkt vanaf daar. Toetsen **1**–**6** springen ook, en **Shift+1**–**6** zoomen daarbij in op de selectie.
- **Vier opgeslagen weergaven per ontwerp** – **Shift+7**, **8**, **9** of **0** slaat de weergave precies op zoals ze is (hoek, positie, zoom), en de toets alleen brengt haar terug. Elk ontwerp heeft zijn eigen, en een opgeslagen `.lyl`-bestand neemt ze mee. Ook selecties kunnen onder een naam in de objectenlijst worden bewaard, en de instellingen als hooguit twaalf profielen, bijvoorbeeld één per printer.
- **Recht op het werkvlak kijken** – **P**, of de knop naast Werkvlak plaatsen in de weergavebalk, draait de weergave recht op het werkvlak, ook op een schuin vlak, met zijn oorsprong in het midden.
- **De richtingskubus in elke hoek** – Instellingen > Weergave > **Positie van de richtingskubus** zet de kubus linksboven, rechtsboven, linksonder of rechtsonder; in elke hoek behalve linksboven schuift de camerabediening omhoog naar zijn plek.
- **In jouw taal** – het programma en de handleiding zijn er in het Engels, Duits en 24 andere talen; de taalkeuze staat helemaal rechtsboven.
- **Van onderen kijken** – het oog boven een raster in de camerabalk verbergt het printbed, zodat je de onderkant van een ontwerp kunt zien zonder dat het in de weg zit.
- **Een tweede weergave in een eigen venster** – een knop in de camerabalk opent een tweede venster dat hetzelfde ontwerp door een eigen camera toont, met een eigen weergavekubus en camerabalk, en volgt elke wijziging. Het opent waar je het het laatst liet.
- **Panelen waar jij ze wilt** – de objectenlijst, de instellingen, de doorsnede, het meetlint en de gereedschapspanelen voor randen, uithollen en patronen verplaats je aan hun titelbalk en openen daar weer; dubbelklikken dockt ze.
- **Rechtsklikmenu** – een korte rechtsklik op een lichaam toont de meestgebruikte commando's: dupliceren, gat of solid, groeperen, afschuining, afronding en uithollen voor één lichaam, spiegelen en schalen in procenten, verbergen, vergrendelen, vorm vergrendelen (het verschuift, draait en groepeert nog, maar houdt zijn maten en instellingen), op het werkvlak laten vallen, verwijderen. Slepen met de rechtermuisknop draait nog steeds de weergave.
- **Andere verbergen en selectie omkeren** – om aan een paar onderdelen diep in een ontwerp te werken, selecteer je ze en verberg je al het andere in één stap (rechtsklikmenu of het menu Zichtbaarheid; Ctrl+Z of Ctrl+Shift+H haalt het terug), of je keert de selectie om, zodat elk ander zichtbaar onderdeel geselecteerd is.
- **Doorsnede** – knip de weergave open langs een vlak dwars op X, Y of Z om wanden, holtes en in elkaar passende onderdelen te bekijken, met een grove en een fijne schuif. Alleen de weergave wordt doorgesneden: het ontwerp en elke export blijven heel. "Doorsnede als SVG" slaat de snede zelf op schaal 1:1 op, voor een laser of een mal, en "Meten" leest wanddikte en spleten direct op de snede af, haaks op de wand gesnapt.
- **Werkvlak op elk vlak** – druk op W en klik op een vlak om erop te bouwen; een klik bij een hoek zet het precies op de hoek, bij een rand op de rand met het raster erlangs, en op het lege printbed waar je klikt. Een oog verbergt het vlak voor vrij zicht, terwijl het wel van kracht blijft. Ook een AI kan het op een vlak zetten.
- **Muisknoppen zoals in je slicer, en een 3D-muis** – in de instellingen kunnen de muisknoppen werken zoals in Bambu Studio en OrcaSlicer: links slepen op een lege plek draait de weergave, de rechterknop verschuift hem, en Shift met links slepen tekent het selectiekader. Een SpaceMouse of andere 3D-muis draait, verschuift en zoomt de weergave in Chrome en Edge zodra hij daar is verbonden.
- **Op een tablet** – één vinger bewerkt het ontwerp, precies zoals de linkermuisknop: tik om te selecteren, sleep om te verplaatsen, sleep op een lege plek voor een selectiekader. **Twee vingers zijn voor de weergave**: spreid of knijp ze om te zoomen, beweeg ze samen om het werkvlak te verschuiven. Zet je een tweede vinger neer, dan wordt teruggedraaid wat de eerste was begonnen, dus een knijpgebaar verschuift nooit per ongeluk een onderdeel. Draaien van de weergave heeft geen eigen gebaar; de camerabalk heeft daarvoor een schakelaar, die alleen op een touchscreen verschijnt, en zolang die aan staat draait één vinger de weergave in plaats van te selecteren. Getalvelden geven bij een tik hun hele waarde vrij, klaar om te overschrijven – een numeriek toetsenbord heeft geen pijltjestoetsen om de cursor mee te verplaatsen. Een vinger reikt iets verder naar schetspunten, lijnen, grepen, meetpunten en randen dan een muis, maar **op een tablet is een stylus het betere gereedschap**: fijner, en hij bedekt niet wat je wilt raken.

### Video's

Gemaakt door anderen, niet door dit project:

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) – HL ModTech (Engels). Een afspeellijst van een Tinkercad-gebruiker, tot nu toe met een kijkje in layerling van zo'n 23 minuten (gratis CAD in de browser dat Tinkercad uitbreidt), een diepere duik in de functies en een korte update over geprinte schroefdraad.
- [Layerling – Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) – Making Layers (Engels). Een reeks over layerling, tot nu toe met "Tinkercad alternative / upgrade? Introducing Layerling!", een overzicht voor wie van Tinkercad komt, en "Layerling Sketch Tools!" over de schetsgereedschappen.
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) – TECHNOBENTO (Engels). Een afspeellijst over layerling, tot nu toe met ‘A new way to sketch in Layerling’.
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) – Printology (Engels). Een afspeellijst over layerling, tot nu toe met ‘I'm 100% In on Layerling - The Next Big Free CAD’ en ‘Layerling Features That Blow Tinkercad Out Of The Water’.
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) – Maker Mates Studio 3D Printing (Engels). Iemand die van Tinkercad komt, probeert layerling uit en vergelijkt de twee.
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) – Print N Repeat (Engels). Een afspeellijst over layerling, tot nu toe met ‘The EASIEST Way to Design Hinges in Layerling’ en ‘The EASIEST Way to 3D Model Threads!’.
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) – 3D BOE (Duits). Een afspeellijst in het Duits om te beginnen en te oefenen: de basis en uithollen, plus projecten stap voor stap, zoals doosjes met deksel, scharnier en sluiting, flessen met schroefdop, sleutelhangers, schaakstukken en koekjesuitstekers.
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) – Oficina 3D Maker (Portugees). Een afspeellijst in het Portugees om te beginnen, tot nu toe met vijf video’s: de eerste stappen in 3D-modelleren, kennismaken met layerling in de browser, een vaas maken, holle wanden, deksels en afschuiningen, en Combineren en gatenpatronen.
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) – Random Maker (Spaans). Een afspeellijst in het Spaans, van een eerste kennismaking met layerling tot complete projecten: hoe het verschilt van Tinkercad, een vergelijking punt voor punt en projecten overzetten.
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) – Fulcro 1900 (Spaans). Een afspeellijst met projecten in layerling, tot nu toe met een kennismaking met layerling als gratis programma dat completer is dan Tinkercad, bureauaccessoires (drie modellen), een telefoonhoesje en een draadstang, moer en bout.
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) – Werkplaats Marc (Nederlands). Een afspeellijst over layerling, tot nu toe met een eerste kennismaking voor Tinkercad-gebruikers (‘Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360’) en een tutorial over schetsen: een foto natekenen, omwentelen en langs een pad (‘Schetsen Uitgelegd’).
<!-- videos:end -->

## Aan de slag

De kortste weg is de gehoste versie. Niets te installeren, nergens voor aan te melden – openen en bouwen:

**https://layerling.com/**

De rest van dit hoofdstuk gaat over het draaien van je eigen kopie: op je computer, of op een machine in de werkplaats die iedereen in zijn browser opent. Waar de app ook vandaan komt, de ontwerpen verlaten nooit de browser waarin ze gemaakt zijn, en exports worden direct gedownload naar de eigen computer van de gebruiker.

### Snelstart op Windows

Nog nooit een terminal gebruikt? Open op een Windows 11-computer (of een actuele Windows 10) waar nog niets op staat
**PowerShell** (zoek ernaar in het Startmenu, beheerdersrechten zijn niet nodig) en plak deze ene regel:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Dit installeert Git en Node.js als die ontbreken, downloadt layerling naar `%USERPROFILE%\layerling` en opent het in
je browser op `http://127.0.0.1:3000/`. Laat het PowerShell-venster open zolang je layerling gebruikt; `Ctrl+C` in dat
venster stopt het.

Voer precies dezelfde regel opnieuw uit wanneer je layerling wilt **bijwerken** – het script ziet de bestaande map en haalt
de nieuwste versie op in plaats van alles opnieuw te downloaden. Het script zelf staat in
[`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1), dus je kunt precies nalezen wat het doet voordat je
het uitvoert, of het downloaden en lokaal uitvoeren in plaats van het naar PowerShell te pipen.

#### Later opnieuw openen

De regel hierboven zet ook een snelkoppeling met de naam **“Start layerling”** op je bureaublad. Dubbelklik erop wanneer
je layerling weer wilt openen – geen PowerShell, niet opnieuw installeren, niet opnieuw downloaden, alleen de server die
start en je browser die vanzelf opent. Hij **werkt layerling ook eerst bij** (als de map geen eigen wijzigingen bevat) en opent de
browser pas als de server echt klaar is. Het venster laat zien wat de controle opleverde, bijvoorbeeld “layerling is up to date - version 1.183.0”. Draait layerling al, dan start hij geen tweede server en werkt hij niet bij onder
de draaiende server - hij opent alleen de pagina. Wil je layerling ergens anders hebben, bijvoorbeeld op een andere schijf? Voer het script dan uit met
de map die je wilt:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

Is je snelkoppeling gemaakt door een oudere versie van het script, voer de regel dan nog één keer uit; die vervangt de snelkoppeling door de nieuwe.

Doe je het liever met de hand? Open PowerShell en voer uit:

```powershell
cd $env:USERPROFILE\layerling
npm run dev
```

en open daarna zelf `http://127.0.0.1:3000/`. `Ctrl+C` in dat venster stopt het in beide gevallen.

### Snelstart op macOS

Open op een Mac de app **Terminal** (druk op Cmd+Spatie, typ `Terminal`, druk op Enter) en plak deze ene regel:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Het heeft Git en Node.js 22.18 of nieuwer nodig. Ontbreekt er een, dan zegt het script wat je moet installeren (macOS biedt de ontwikkelaarstools met Git in een venster aan, Node.js komt als installatieprogramma van [nodejs.org](https://nodejs.org); met Homebrew installeert het ze zelf) en stopt het, zodat je dezelfde regel opnieuw kunt uitvoeren. Daarna downloadt het layerling naar `~/layerling`, zet het **"Start layerling"** op je bureaublad en opent het layerling in je browser op `http://127.0.0.1:3000/`. Laat het Terminal-venster open zolang je layerling gebruikt; `Ctrl+C` in dat venster stopt het.

Voer dezelfde regel opnieuw uit wanneer je wilt **bijwerken**: de bestaande map blijft behouden, en bij het starten haalt layerling eerst de nieuwste versie op. Het script staat in [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh), zodat je kunt lezen wat het doet voordat je het uitvoert. Voor een andere map: `LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh` (na het downloaden van het script). Het is nog niet op een echte Mac geprobeerd; als er iets misgaat, laat het ons weten in de discussies.

### Docker

Om layerling op een computer, NAS (Synology, Unraid, enz.) of thuisserver te draaien zonder Node.js te installeren, gebruik je de kant-en-klare image **`henmedia/layerling`** op Docker Hub (ook te vinden als **`ghcr.io/henmedia/layerling`**, dezelfde image). Elke release publiceert die voor amd64 en arm64 (Raspberry Pi, ARM-NAS) onder het versienummer en als `latest`. De app luistert op poort **3000**.

Nieuw met Docker? [layerling in Docker, stap voor stap (in het Engels)](docs/docker/en/docker-step-by-step.md) begint bij nul op Windows, macOS of Linux: Docker installeren, layerling starten en je ontwerpen als bestanden in een map op je computer bewaren.

De snelste manier is één enkel commando:

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

Op een NAS met een containerbeheerder (Synology Container Manager, Unraid, Portainer) zoek je `henmedia/layerling` op in het register (Docker Hub) of vul je `henmedia/layerling:latest` in, en koppel je poort 3000. Om bij te werken haal je de image opnieuw op en maak je de container opnieuw aan (of laat je Watchtower dat doen). Op **Unraid** staat layerling ook in de app-store (Community Applications): zoek op “Layerling” en installeer het met een paar klikken; het sjabloon van [jbat66](https://github.com/jbat66/unraid-templates) zet de opslag op de server meteen op een Unraid-share.

De image-tags zijn kale versienummers **zonder "v"**: `ghcr.io/henmedia/layerling:1.42.0`, terwijl de GitHub-release `v1.42.0` heet. Een pull haalt alleen de nieuwe image op; een container die al bestaat blijft de oude draaien tot hij verwijderd en opnieuw aangemaakt wordt:

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect layerling | grep image.version` laat zien welke versie de container echt draait. Heb je een map gekoppeld voor de serveropslag, geef dan dezelfde `-v`-optie opnieuw mee.

Wil je de image liever zelf bouwen, gebruik dan het meegeleverde [`Dockerfile`](docker/Dockerfile) en [`compose.yml`](docker/compose.yml):

1. **Installeer Docker.** Installeer en start op Windows of macOS [Docker Desktop](https://www.docker.com/products/docker-desktop/). Op Linux of een NAS heb je Docker met Compose nodig (`docker compose` of de losse `docker-compose`).
2. **Haal de bestanden op.** Download de repository als ZIP ([Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)) en pak hem uit, of clone hem:
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **Start het.** Open in de projectmap een terminal (bijv. PowerShell op Windows) en voer uit:
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   Met de oudere losse binary schrijf je `docker-compose` in plaats van `docker compose`. Docker bouwt de image en draait de container op de achtergrond (`-d`); de eerste build duurt ongeveer 2–3 minuten. Zonder `--build` haalt hetzelfde commando in plaats daarvan de kant-en-klare image op.
4. **Open het.** Op dezelfde computer via **`http://localhost:3000/`**, vanaf andere apparaten in je netwerk via **`http://<IP-VAN-JE-SERVER>:3000/`**.

Dagelijkse commando's:

- **Stoppen:** `docker compose -f docker/compose.yml down`
- **Herstarten:** `docker compose -f docker/compose.yml up -d`
- **Bijwerken** (na het ophalen van nieuwe code of het uitpakken van een nieuwe ZIP): `docker compose -f docker/compose.yml up -d --build`; met de kant-en-klare image `docker compose -f docker/compose.yml pull` en daarna `up -d`

De image draait `node apps/web/server.js` in productiemodus, dus de MCP-brug staat daar uit tenzij je hem aanzet (zie [Een AI-client toegang geven tot een kopie op een NAS of server](#een-ai-client-toegang-geven-tot-een-kopie-op-een-nas-of-server)). Om een gedeelde projectmap aan te bieden, koppel je een beschrijfbare map en zet je `LAYERLING_SHARED_PROJECTS_DIR` in `compose.yml` op het pad binnen de container waar die gekoppeld is, bijvoorbeeld `./shared-projects:/shared-projects` met `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"` (zie [Gedeelde ontwerpen in een netwerk](#gedeelde-ontwerpen-in-een-netwerk)). De container draait als de gebruiker met nummer 999, en die moet in de map mogen schrijven: `sudo chown 999:999 ./shared-projects`, of voeg `user: "1000:1000"` aan de service toe (je eigen gebruikers- en groepsnummers, `id -u` en `id -g` tonen ze), dan draait de container als jij. Zonder dit verschijnt de map op de startpagina, maar kan er niets in worden opgeslagen. Voer na een wijziging `docker compose up -d` uit: `docker compose restart` houdt de oude instelling aan. `docker exec <container> printenv LAYERLING_SHARED_PROJECTS_DIR` toont de instelling die in gebruik is.

Om elk ontwerp in die map te bewaren en geen enkel in de browser, is er een volledige handleiding in het Engels en Duits met een eigen compose-bestand en een updatescript dat de instellingen controleert, de map veiligstelt en een mislukte update terugdraait: [docs/docker](docs/docker/README.md), geschreven door Jürgen Keller. Met `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"` gaat alles wat een ontwerp maakt naar de servermap: de tegel, een bestand openen of importeren, een back-up terugzetten (met zijn mappen), dupliceren en een stand uit de geschiedenis; Nieuwe map op de startpagina maakt een servermap.

Om het kleurenthema te kiezen dat mensen bij hun eerste bezoek krijgen, zet je `LAYERLING_DEFAULT_THEME` op `system`, `light`, `dark` of `graphite` (op dezelfde manier, in `compose.yml` of in de omgeving van `npm run start`). Wie layerling al eerder heeft geopend, houdt het thema dat zijn browser al heeft, en iedereen kan het nog steeds wijzigen met de themaschakelaar. Zonder de instelling volgt het thema het systeem. Een kopie die als gewone bestanden wordt aangeboden heeft geen server om het te lezen, dus daar geldt het niet.

Als de gedeelde map aan staat, laat `LAYERLING_NEW_DESIGNS_ON_SERVER` nieuwe ontwerpen op de server beginnen: `true` is de beginwaarde voor wie nog niet heeft gekozen (zij kunnen **Nieuwe ontwerpen op de server** op de startpagina uitzetten), `always` geldt voor iedereen en zet het vinkje vast. Het wordt op dezelfde manier ingesteld, en een kopie die als losse bestanden wordt geserveerd heeft geen server die het kan lezen.

Achter een reverse proxy met een domein moet de proxy de oorspronkelijke `Host` en `X-Forwarded-Proto` doorgeven (nginx: `proxy_set_header Host $host;` en `proxy_set_header X-Forwarded-Proto $scheme;`), anders weigert de server het opslaan met "Gedeelde projecten accepteren alleen verzoeken van deze site.". Herschrijft de proxy de host en kun je dat niet veranderen, zet dan het adres waarmee mensen layerling openen in `LAYERLING_ALLOWED_ORIGINS` (kommagescheiden, bijvoorbeeld `https://layerling.example.com`).

### Statische hosting: gewone bestanden op een webserver

Elke webserver kan layerling als gewone bestanden aanbieden; er draait geen Node.js op. Bouw de bestanden één keer op een computer met Node.js (zie [Wat je nodig hebt](#wat-je-nodig-hebt)):

```bash
npm install
npm run export
```

De kant-en-klare site staat in **`apps/web/.next-export/`**. Kopieer de **inhoud** van die map (niet de map zelf) naar de document root van de webserver, zodat `index.html` er direct in staat.

Vier dingen om te weten:

- **layerling heeft een eigen adres nodig.** De bestanden verwijzen naar elkaar met paden die bij de root beginnen (`/_next/...`), dus layerling moet in de root van een adres worden aangeboden, zoals `https://layerling.example.com/` of `http://192.168.0.5:8080/`. Het werkt niet in een submap (`https://example.com/layerling/`) en kan niet vanaf schijf worden geopend (`file://`). Zie je alleen een blok platte tekst zonder enige opmaak, dan zijn de script- en stijlbestanden niet geladen: open de ontwikkelaarstools van de browser (F12), kijk op het tabblad Netwerk naar rode `/_next/...`-regels en vergelijk hun adres met de plek waar je de bestanden hebt neergezet.
- **Mappen die met een underscore beginnen moeten worden aangeboden.** Sommige servers verbergen ze (GitHub Pages bijvoorbeeld, zonder een `.nojekyll`-bestand), en `_next` bevat het hele programma.
- **Een snelle test op je eigen computer:** `npx serve apps/web/.next-export` en open het adres dat het toont.
- **Installeren als app en offline gebruik vereisen https.** De export bevat de offline-bestanden (`sw.js`), maar een browser gebruikt ze alleen op een `https://`-adres of op `localhost`, niet op een gewoon `http://`-adres in je netwerk.

### Editorprofielen

Een optioneel editorprofiel verandert het 3D-lint en enkele gereedschapsopties voor deze pagina. Om het [voorbeeldprofiel](docs/examples/editor-profile.json) in een lokale checkout te proberen:

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

Open de editor, voeg een blok toe en selecteer het. Het eenvoudige lint gebruikt de gewone pictogramgrootte. **Print controleren** is zichtbaar, en **Deksel** en **Flexi-scharnieren** zijn verborgen. Open **Afronding** om een beginstraal van 2 mm te zien op een blok dat daar groot genoeg voor is. De optie **Alleen zichtbare randen** is verborgen en staat aan.

- `version` moet `1` zijn. Een optionele `base` met `simple` of `full` kiest die indeling voor deze pagina, vóór de keuze in de browser en de standaard van de Node-server. Laat je hem weg, dan blijft de gewone schakelaar voor de modus.
- Zet `enlargeInSimpleMode: false` om de werkbalk, het vormenmenu en de bedieningselementen even groot te maken als in de volledige modus. De werkbalkgrootte die in de browser is gekozen, blijft gelden.
- Onder `tools` overschrijft `visible: true` of `false` de indeling voor gereedschappen in de onderdelen klembord, geschiedenis, combineren, wijzigen en schikken van het 3D-lint, en ook voor `import`. Gebruik de ID van het gereedschap (het attribuut `data-layerling-tool` op de gewone knoppen van het lint). De lintinstellingen kunnen de gereedschappen die het actieve profiel aanbiedt nog steeds verbergen of herschikken. Een zichtbaar gereedschap heeft nog steeds de gewone selectie nodig. Onbekende items hebben geen effect.
- Onder `tools.fillet.options` is `amount.default` een straal in millimeters. Een geldige onthouden straal gaat voor, en de eigen beginwaarde van het gereedschap wordt gebruikt als geen van beide op het lichaam past. `onlyVisibleEdges` accepteert `visible`, een booleaanse `default` en `locked`. Een vergrendeling vereist een standaardwaarde en gaat voor de onthouden waarde.
- Profielen werken op het lint en de bijbehorende opties in de dialoogvensters. Contextmenu's, sneltoetsen, vormen en de camera werken zoals altijd. Gebruik voor de toegang tot projecten de autorisatie van de host.

`LAYERLING_EDITOR_PROFILE` wordt door de layout gelezen wanneer de HTML wordt gemaakt. Stel het in voordat je de ontwikkelserver start of de productie-HTML bouwt, ook voor een statische export. Hosts die de HTML zelf maken, kunnen in plaats daarvan één `<script type="application/json" id="layerling-editor-profile">…</script>` in de head van het document zetten, vóór de scripts van layerling. Schrijf een letterlijke `<` in de geserialiseerde JSON als `\u003c`. Profielen staan los van projectbestanden en browserinstellingen en worden één keer per paginalading gelezen. Voor profielen per account lever je de persoonlijke HTML vanaf een privépagina zonder cache, buiten de offline-cache van de statische service worker, bijvoorbeeld via een PHP-ingang.

### Gedeelde ontwerpen in een netwerk

layerling zelf bestaat alleen uit bestanden, dus de gedeelde map heeft iets op de server nodig dat kan schrijven. Daar zijn twee manieren voor, en je hebt er maar één nodig: **Node of Docker** (deze sectie, met `LAYERLING_SHARED_PROJECTS_DIR`), of **een gewone webserver met PHP** (de map `store`, verderop). Een webserver die de bestanden zonder een van beide serveert – `npx serve`, nginx of Apache zonder PHP – toont layerling prima, maar heeft geen servermap.

Draai je layerling met `npm run dev` of `npm run start` op een machine die andere mensen in hun browser openen, dan kan het een
gedeelde map voor `.lyl`-ontwerpen aanbieden. `npm run start` serveert wat `npm run build` heeft gemaakt, voer dat dus eerst één keer uit. Laat `LAYERLING_SHARED_PROJECTS_DIR` vóór het starten wijzen naar een map waarin de gebruiker die layerling start mag schrijven (een map onder `/srv` is vaak van root; maak er een eigen of verander de eigenaar):

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

De startpagina toont dan een map met de naam **Op de server** naast je browserontwerpen. Open hem en je bent in die
map: **Nieuw ontwerp** begint er direct een, **Nieuwe map** maakt een submap, en een kruimelpad onder de kop laat zien
waar je bent. Een `..`-tegel leidt weer naar buiten, en **Terug naar de ontwerpen in deze browser** links van de knoppen brengt je terug naar de ontwerpen van deze browser. Ontwerpen verplaats je door ze naar een map te slepen, naar die tegel
of naar een stap in het kruimelpad – of via **Verplaatsen naar …** in hun menu. Een ontwerp uit je browser gaat op dezelfde
manier naar de server: sleep de kaart naar de servermap.

Het zoekvak bovenaan doorzoekt de hele servermap, niet alleen de map waarin je staat. Elke treffer zegt in welke map
hij staat, en die map is een knop: één klik en je bent er, met de zoekopdracht gewist. Mappen worden ook op naam
gevonden. Zolang je zoekt, laat de servertegel op de startpagina zien hoeveel treffers daar op je wachten.

**Dupliceren** in het menu van een ontwerp maakt er een kopie van. Op de server wordt het bestand zelf gekopieerd, naast het
origineel en onder een vrije naam, inclusief afbeelding – er wordt niets opnieuw ingepakt, dus de kopie heeft precies de
geometrie van het origineel. In je browser wordt de kopie een eigen ontwerp, met dezelfde vormen, dezelfde geschiedenis en
een eigen voorbeeldafbeelding, en het hoort bij niemand op de server.

Een ontwerp dat op de server staat, slaat zichzelf daar weer op, vijf seconden na de laatste wijziging en wanneer je de
editor verlaat. Miniaturen komen naast de bestanden in `.thumbnails`, de beschrijvingen van de ontwerpen ook. Ontwerpen die alleen in je browser staan, blijven
daar, onaangeroerd.

Eigen vormen die op de server worden opgeslagen, komen in een map met de naam `Custom shapes` bovenaan de opslag, elk als
een `.lyl` met een eigen afbeelding. layerling maakt die map aan bij de eerste zo'n vorm; het is een gewone map, dus hij
verschijnt op de startpagina en een vorm erin opent en slaat op zoals elk ontwerp. Noch de Node-route noch `store.php`
heeft daar iets extra's voor nodig.

Een ontwerp van de server openen geeft je een eigen lokale werkkopie. Bij het terug opslaan wordt eerst de revisie op de
server gecontroleerd; heeft iemand anders het bestand intussen gewijzigd, dan weigert layerling het te overschrijven en
vraagt je om te herladen of onder een andere naam op te slaan. Dit is gedeelde bestandsopslag, geen gelijktijdig bewerken.

#### Zonder Node: de map `store`

Een installatie die als statische export wordt aangeboden – gewone bestanden op een webserver – kan zelf niets wegschrijven.
Voor dat geval reist `store.php` mee met de export. Maak naast `index.html` een map met de naam `store` aan waarin de
webserver mag schrijven, en layerling biedt dezelfde gedeelde opslag als hierboven, inclusief mappen. Zonder de map blijft
de functie onzichtbaar, en de korte uitleg in de editor vertelt hoe je hem aanzet. De webserver heeft PHP nodig.

De map heeft **geen login**: wie de pagina kan bereiken, kan lezen, schrijven en verwijderen wat erin staat. Op een
thuisnetwerk of in een werkplaats is dat juist de bedoeling; op een publiek bereikbare site moet je hem beveiligen of
weglaten.

Niets in de map is bedoeld om via zijn adres te openen: layerling leest en schrijft hem alleen via `store.php`. Onder
Apache zet `store.php` er een `.htaccess` in die elke directe aanvraag weigert. Apache leest die alleen waar
`AllowOverride` het toestaat (Debian zet `/var/www` op `None` en slaat hem over), nginx en andere servers nooit; blokkeer
`store/` daar zelf (in Apache: `<Directory /var/www/html/store> Require all denied </Directory>`, in nginx:
`location /store/ { deny all; }`). `store.php` controleert bovendien elke export die het opslaat en weigert een bestand
dat in een browser iets zou kunnen uitvoeren.

De map kan ook buiten de webroot staan, waar geen adres hem bereikt, met of zonder `.htaccess`: zet
`LAYERLING_SHARED_PROJECTS_DIR`, dezelfde instelling die de Node-server leest, op zijn pad – in Apache met
`SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`, in nginx met
`fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;`, in Docker als omgevingsvariabele van de
container. Die map neemt dan de plaats van `store` in; ook die moet bestaan en beschrijfbaar zijn voor de webserver.

Eén ding om te onthouden bij het uitrollen: spiegel je de export met een optie die alles wat extra is verwijdert – `rsync
--delete`, `robocopy /MIR`, WinSCP `-delete` – sluit `store` dan expliciet uit, anders wist elke update de projecten.

## Werken aan layerling

Kies deze route als je de code wilt aanpassen.

### Wat je nodig hebt

- Node.js 22.18 of nieuwer (de scripts voor de handleiding en de lettertypen laden TypeScript-bestanden rechtstreeks, en dat kunnen oudere versies niet); 24 werkt ook, de Docker-image gebruikt die
- npm, meegeleverd met Node.js

Controleer je versies met `node -v` en `npm -v`. Werken die commando's niet, installeer dan Node.js vanaf de officiële
Node.js-website en open je terminal opnieuw.

### Installeren en starten

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

Geen Git? Klik op de groene knop **Code** op de GitHub-pagina, kies **Download ZIP**, pak het uit, open een terminal in de
uitgepakte map en begin met `npm install`.

Open daarna `http://127.0.0.1:3000/`. Laat de terminal open zolang je de app gebruikt; `Ctrl+C` stopt de ontwikkelserver.

Op Linux en macOS regelt `scripts/start-layerling.sh` het dagelijkse starten voor je: het werkt eerst de checkout bij (overgeslagen als je er bestanden in hebt gewijzigd), start de server, wacht tot die antwoordt en opent dan de browser. Je kunt het overal vandaan uitvoeren, bijvoorbeeld `~/layerling/scripts/start-layerling.sh`. Het heeft Git en Node.js nodig, zoals hierboven. Draait layerling al op die poort, dan opent het alleen de browser in plaats van een tweede server te starten. Is poort 3000 bezet door iets anders? Start het dan met `PORT=3100 scripts/start-layerling.sh`. Het is getest op Debian Linux (zonder desktop, dus de browserstap toont alleen het adres) en in een Windows-shell; macOS is niet getest – als het op jouw systeem niet goed werkt, laat het ons dan weten in de discussies.

### Ontwikkelen in een container

Liever geen Node.js installeren? Ontwikkel dan in een container. Je hebt een container-engine met Compose nodig –
`docker compose` of `podman compose` (rootless Podman op SELinux werkt ook; de `:z`-vlag in het compose-bestand regelt
de bestandslabels):

```bash
docker compose -f docker/compose.dev.yml up
```

Open `http://127.0.0.1:3000/`. De eerste start installeert de dependencies; latere starts gaan direct naar de dev-server
met hot reload. Stop hem met `Ctrl+C`. Werk je dependencies bij en lijkt iets verouderd, verwijder dan `node_modules/` in
de projectmap en start opnieuw.

Draai je tegelijk de productiecontainer uit `docker/compose.yml`? Die gebruikt ook poort 3000 – verander bij een van de twee
de poort aan de hostkant (bijv. `"3100:3000"`).

### Handige commando's

| Commando | Wat het doet |
| --- | --- |
| `npm run typecheck` | TypeScript-controles |
| `npm run test` | Unittests |
| `npm run test:e2e` | End-to-endtests |
| `npm run build` | Productiebuild (`npm run start` biedt hem aan) |
| `npm run export` | Statische export voor gewone webhosting |
| `npm run guide` | De pagina's van de handleiding bouwen uit `docs/guide` (de export en `npm run dev` doen dit ook) |
| `npm run guide:images` | De afbeeldingen van de handleiding opnieuw maken vanuit het draaiende programma (vereist `npm run dev -- -p 3010`; zie `docs/guide/README.md`) |
| `npm run printers:update` | De printerpresets verversen vanuit de profielen van OrcaSlicer |
| `npm run mcp:layerling` | De MCP-server voor AI-clients starten (zie hieronder) |

## layerling MCP Skill

layerling bevat een lokale MCP-server voor AI-clients die MCP-tools ondersteunen. Daarmee kan een agent een actief
editortabblad inspecteren en besturen: open editors opsommen, de scène lezen, objecten maken, aanpassen en selecteren,
onderdelen groeperen, snijden en scheiden, CAD-rand-id's opsommen, afschuining of afronding toepassen, een lichaam uithollen,
fouten inspecteren en afbeeldingen van de weergave maken.

**Het makkelijkst: vraag het je AI.** Geef je AI-assistent het adres van dit project, `https://github.com/henmedia/layerling`, en schrijf: "Ik wil met jou 3D-modellen bouwen in layerling via de MCP-server. Zet alsjeblieft alles op mijn computer klaar." De AI downloadt en installeert layerling, verbindt zichzelf met de MCP-server en zegt het als alles klaar is. Daarvoor heb je een AI nodig die op je computer kan werken, zoals het tabblad Code van de Claude-app, Claude Code, Codex, Antigravity of Grok Build; een chat in de browser kan niets installeren. Lukt het niet, volg dan de stappen hieronder.

Het werkt met een lokale ontwikkelserver. In productiebuilds en bij statische hosting staat de MCP-route uit, tenzij de
server hem aanzet met een toegangstoken ([zie hieronder](#een-ai-client-toegang-geven-tot-een-kopie-op-een-nas-of-server)); op layerling.com staat hij altijd uit.

1. Start layerling vanuit de projectmap met `npm run dev` (zie [Installeren en starten](#installeren-en-starten)).
2. Open een editortabblad, bijv. `http://127.0.0.1:3000/?editor=1` - of laat dat achterwege: als er geen editor open is, start de eerste tool die er een nodig heeft je browser met een editor (niet bij een kopie op een NAS of server; `LAYERLING_MCP_OPEN_EDITOR=0` zet het uit).
3. Koppel je AI-client zoals hieronder beschreven. Die start de MCP-server zelf met
   `node scripts/layerling-mcp-server.mjs`.

De belangrijkste toolnamen zijn `layerling_list_editors`, `layerling_read_scene`, `layerling_list_objects`,
`layerling_create_shape`, `layerling_update_object`, `layerling_list_edges`, `layerling_apply_edge_treatment`,
`layerling_hollow_object`, `layerling_make_lid`, `layerling_make_mold`, `layerling_offset_object`, `layerling_cut_out`, `layerling_punch`, `layerling_array_objects`, `layerling_set_section_view` en `layerling_capture_image`.

### Claude Code

Niets te installeren: de repo bevat al `.mcp.json`, dat de MCP-server voor dit project registreert, en een kopie van de
skill in `.claude/skills/layerling-mcp-skill`, waar Claude Code ernaar zoekt. Open de layerling-map in
Claude Code en vraag:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Claude Desktop

Claude Desktop leest de `.mcp.json` of skill-bestanden van een project niet, maar kan dezelfde MCP-server gebruiken via
zijn eigen configuratie. Voeg de server daar toe, met [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json)
als sjabloon, en vervang het scriptpad door het absolute pad op je computer. Vraag na het herstarten van Claude Desktop:

```text
Use the layerling MCP tools to list open editors, inspect the scene, and modify the selected object.
```

### Codex

Kopieer de skill uit `docs/skills/layerling-mcp-skill` naar je Codex-skillsmap.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.codex\skills\layerling-mcp-skill"
```

macOS of Linux:

```bash
mkdir -p ~/.codex/skills
cp -R docs/skills/layerling-mcp-skill ~/.codex/skills/
```

Voeg daarna een MCP-server toe aan je Codex-configuratie, met [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)
als sjabloon, en vervang het scriptpad door het absolute pad op je computer. Herstart Codex en vraag:

```text
Use $layerling-mcp-skill to list my open layerling editors and inspect the current scene.
```

### Antigravity

Google Antigravity (de app, en `agy` op de opdrachtregel) vindt de kopie van de skill in de repo onder `.agents/skills/layerling-mcp-skill` vanzelf als je in de layerling-map werkt. Wil je hem in elke map hebben, kopieer de skill dan naar de globale skillsmap van Antigravity. Gemini CLI werkt sinds 18 juni 2026 niet meer met persoonlijke Google-accounts (gratis, AI Pro en Ultra); Antigravity vervangt het.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.gemini\config\skills\layerling-mcp-skill"
```

macOS of Linux:

```bash
mkdir -p ~/.gemini/config/skills
cp -R docs/skills/layerling-mcp-skill ~/.gemini/config/skills/
```

Voeg daarna de server toe aan de globale configuratie van Antigravity, `~/.gemini/config/mcp_config.json` (in de app: Customizations › Installed › MCP Servers), met [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json) als sjabloon, en vervang het scriptpad door het absolute pad op je computer. Een serverbestand in de projectmap leest Antigravity niet. Begin een nieuw gesprek (herstart Antigravity als de gereedschappen niet verschijnen) en vraag:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Grok Build

Grok Build, het opdrachtregelprogramma van xAI (`grok`), leest ook de `.mcp.json` van het project: start het in de layerling-map en de server is er. Ergens anders voeg je hem toe met `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, met het volledige pad op je computer. De Grok-chat op de website, in de app of op X kan dat niet, omdat die niets op je computer kan starten. Zelf hebben we Grok Build nog niet geprobeerd.

### For AI assistants setting this up

If a user gave you this repository and asked you to set up layerling so that they can build with you through MCP:

1. Get layerling into a folder `layerling` in the user's home folder: clone `https://github.com/henmedia/layerling` and run `npm install` there. It needs Git and Node.js 22.18 or newer. On Windows, `scripts/windows-quickstart.ps1 -NoStart` installs both if they are missing, clones, installs and puts a "Start layerling" shortcut on the desktop; on a Mac, `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh` clones and installs, and names what is missing.
2. Start layerling with `npm run dev` in that folder, as a process that keeps running in the background. It serves `http://127.0.0.1:3000/`, and you can only build while it runs.
3. Register the MCP server in your own client: command `node`, argument the absolute path to `scripts/layerling-mcp-server.mjs`. Claude Code and Grok Build pick up the repo's `.mcp.json` when they work in the layerling folder; for Claude Desktop, Codex and Antigravity use the templates in `docs/mcp/` and the sections above. Antigravity reads MCP servers only from its global `~/.gemini/config/mcp_config.json`, so the path there must be absolute.
4. Install the skill from `docs/skills/layerling-mcp-skill` where your client looks for skills. Claude Code (`.claude/skills`) and Antigravity (`.agents/skills`) find the copies in the repo by themselves.
5. Restart your client if it loads MCP servers only at start, then call `layerling_list_editors`. When no editor is open, the first tool that needs one opens it in the browser.
6. Tell the user that layerling is ready, that layerling has to be running whenever they want to build with you (the desktop shortcut or `npm run dev` starts it), and suggest a first part to build.

### Een AI-client toegang geven tot een kopie op een NAS of server

Een kopie die je zelf host (de Docker-image op een NAS, een thuisserver) kan een AI-client de open editors via het netwerk
laten besturen. Dit staat **standaard uit**, want wie de brug kan besturen, kan de open ontwerpen lezen en wijzigen. Zet het
aan met twee instellingen op de server, die bij het starten worden gelezen - de kant-en-klare image hoeft niet opnieuw gebouwd te worden:

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "a-long-random-secret-of-at-least-16-characters"
```

Zonder een token van minstens 16 tekens blijft de brug dicht. Daarna:

1. Open een editortabblad van die kopie in een browser, bijv. `http://nas:3000/?editor=1`, en houd het open.
2. Geef de MCP-client het adres en hetzelfde token: zet `LAYERLING_URL=http://nas:3000` en
   `LAYERLING_MCP_TOKEN=<het token>` in de configuratie (zie de voorbeelden in `docs/mcp`).

Het token beschermt de commando's: alleen een client die het meestuurt, kan de editors opsommen of besturen. De
editorpagina's hebben er geen nodig, maar ze tellen alleen mee als het pagina's van die kopie zijn, geopend via een adres of
een naam die alleen iemand in je eigen netwerk kan gebruiken (een IP-adres, een naam zonder punt, of een die eindigt op
`.local` of `.lan`). Zo kan een webpagina op internet je NAS niet via je browser bereiken. Open je de kopie onder een echt
domein, bijvoorbeeld achter een reverse proxy, zet dat dan in `LAYERLING_MCP_ALLOWED_HOSTS` (kommagescheiden). Gebruik dit
op een netwerk dat je vertrouwt, en gebruik HTTPS voor alles daarbuiten: het token gaat mee in een header.

## Bijdragen

Bijdragen zijn welkom, en je hoeft geen 3D-printmens te zijn om te helpen – een duidelijkere zin in deze README telt
ook. Goede plekken om te beginnen:

- bugfixes in de editor
- testgevallen voor geometrie en booleaanse bewerkingen
- randgevallen bij import en export (STL, OBJ, 3MF, STEP, SVG, DXF)
- verfijning van de gebruikersinterface
- screenshots en video's voor de documentatie
- verbeteringen in toegankelijkheid en prestaties

Lees [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md) voordat je een pull request opent. Wat er in elke versie is
veranderd, staat in de [changelog](docs/CHANGELOG.md).

## Beveiliging

Open alsjeblieft geen openbare issues voor beveiligingsgevoelige meldingen. Lees [.github/SECURITY.md](.github/SECURITY.md)
voor de manier van melden.

## Waar het vandaan komt

layerling is een fork van [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D) door Formsmith746 en de
SketchForge-bijdragers. De fork begon op 16 september 2026 vanaf SketchForge 1.0.9. SketchForge blijft een uitstekend
project en de reden dat dit project bestaat.

## Handelsmerken

Tinkercad is een handelsmerk van Autodesk, Inc. layerling is een onafhankelijk project en is niet verbonden aan, goedgekeurd door of gesponsord door Autodesk.

## Licentie

Copyright (C) 2026 layerling contributors.
Copyright (C) 2026 SketchForge contributors.

layerling is een aangepaste versie van SketchForge-3D en valt onder de **GNU Affero General Public License v3.0 only**
(`AGPL-3.0-only`) – dezelfde licentie als het origineel. Zie [LICENSE](LICENSE).

Pas je layerling aan en laat je mensen de aangepaste versie via een netwerk gebruiken, dan verplicht artikel 13 van de
licentie je om hun de bijbehorende broncode aan te bieden. Het dashboard heeft precies daarvoor een **Source**-link: zet
`NEXT_PUBLIC_SOURCE_CODE_URL` bij het bouwen op de openbare URL van de broncode waaruit je build is gemaakt.
