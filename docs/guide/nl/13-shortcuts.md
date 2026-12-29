---
title: Sneltoetsen
summary: Alle toetsen in één overzicht, rechtstreeks uit het programma gehaald, zodat de lijst altijd klopt.
---

De sneltoetsen werken zolang het werkvlak de focus heeft. Terwijl je in een veld typt, houden ze zich afzijdig. Op de Mac geldt [[Cmd]] overal waar hier [[Ctrl]] staat. De toetsen heten zoals op het toetsenbord van je taal. Een letter is de letter op je toetsenbord; op een toetsenbord met een ander schrift (Cyrillisch, Grieks, Arabisch, Hebreeuws) telt de toets op de plaats van de Latijnse letter.

In de editor opent {{ui:editor.keyboardShortcuts}} in het gebied {{ui:editor.group.help}} dezelfde lijst als venster. De printerknop in het venster ({{ui:shortcuts.print}}) drukt de lijst apart af, zwart op wit, de hele lijst op één kant van een A4- of Letter-vel in drie kolommen, om als spiekbriefje bij de hand te houden; het afdrukvenster van de browser biedt ook aan om hem als pdf op te slaan.

Het veld bovenin het venster doorzoekt de lijst: het houdt alleen de sneltoetsen over waarvan de zin, de groep of de toetsen elk getypt woord bevatten, dus "ctrl+z" laat alleen die regels staan. Hoofdletters en accenten tellen niet, en één letter of cijfer vindt die toets en de woorden die ermee beginnen. De X aan het eind van het veld maakt het leeg; met een leeg veld is de hele lijst terug. De printerknop drukt af wat het venster toont, dus na een zoekopdracht alleen de gevonden sneltoetsen.

![Het venster met de sneltoetsen in de editor.](shot:shortcuts)

## Opdrachten zoeken

Kun je een gereedschap niet vinden? Druk op [[Ctrl]]+[[K]] of klik op het vergrootglas in het gebied {{ui:editor.group.help}} en typ wat je zoekt: een gereedschap ("afronding", "spiegelen"), een vorm ("cilinder") of een opdracht ("exporteren", "ongedaan maken"). Kies met de pijltjestoetsen en druk op [[Enter]], of klik op het item.

![Opdrachten zoeken, geopend over de editor.](shot:command-search)

- De zoekfunctie begrijpt naast het Nederlandse woord ook het Engelse en het Duitse, en negeert hoofdletters en umlauts: "aushoehlen" vindt {{ui:editor.tool.hollow}}. De zoekfunctie werkt in elk schrift: een naam wordt gevonden zoals hij in de taal van de interface staat ("円柱" in het Japans). Tekens met volle en halve breedte, katakana en hiragana en accenten tellen als gelijk.
- Elk item toont de toetsen die hetzelfde doen en de groep van het lint waarin het staat, zodat je leert waar het zit.
- Uitgegrijsde items kunnen op dit moment niet worden uitgevoerd, meestal omdat er niets geselecteerd is. Ze blijven in de lijst staan, zodat de zoekfunctie je toch vertelt waar het gereedschap zit.
- De naam van een vorm zet die vorm op het werkvlak, net als een klik erop in het vormenmenu.
- Met een leeg veld toont de zoekfunctie bovenaan de opdrachten die je het laatst hebt gebruikt.
- De naam van een lichaam in je ontwerp vindt dat lichaam en selecteert het, handig in een ontwerp met veel onderdelen. Lichamen verschijnen pas zodra je iets typt.
- Een eigen vorm die je hebt opgeslagen vind je ook op naam, zodra je iets typt, en een klik zet hem in het ontwerp zoals in het vormenpaneel.
- Het werkt ook in de schetsmodus, met de schetsgereedschappen.

Ook deze handleiding heeft een zoekveld, bovenaan elke pagina: typ een of twee woorden en het toont de onderdelen waarin ze allemaal voorkomen, met de gevonden woorden gemarkeerd. Klik op een ervan, of druk op [[Enter]] voor het eerste, om er direct heen te springen. De pagina die opent, markeert elke plek waar je woorden staan en scrolt naar de eerste in dat onderdeel; [[Esc]] of een klik op een markering haalt ze weer weg. Woorden tussen aanhalingstekens worden als exacte woordgroep gezocht: alleen de onderdelen waarin ze precies zo achter elkaar staan verschijnen, en één woord tussen aanhalingstekens wordt alleen als heel woord gevonden, niet als deel van een langer woord.

## Je eigen toetsen

Elke opdracht uit Opdrachten zoeken kan op een eigen toets: een gereedschap dat je steeds gebruikt, een vorm, {{ui:editor.tool.centerOnWorkplane}} of {{ui:palette.openShapes}}.

1. Open {{ui:editor.keyboardShortcuts}} en klik bovenaan het venster onder {{ui:customKeys.title}} op {{ui:customKeys.add}}.
2. Typ een paar letters van de opdracht en klik erop, of druk op [[Enter]] voor de eerste.
3. Druk op de toets die je wilt, alleen of met [[Ctrl]], [[Alt]] of [[Shift]]. Letters, cijfers en F1 tot F12 kunnen een opdracht dragen.

Een toets die de editor al gebruikt, een die de browser voor zichzelf houdt (zoals [[Ctrl]]+[[W]]) of een van je eigen toetsen wordt geweigerd, en het venster zegt waarvoor hij al dient. Klik op een toets in de lijst om hem te wijzigen, op de X ernaast om hem te verwijderen, of op {{ui:customKeys.removeAll}} om opnieuw te beginnen.

- De toets start de opdracht net zoals Opdrachten zoeken. Kan die nu niet, meestal omdat er niets geselecteerd is, dan zegt de statusbalk dat.
- Voor een bedieningspaneel met draaiknoppen of voor macrotoetsen zijn er kleine stappen als opdracht: typ "draaien", "verplaatsen" of "weergave". Ze draaien de selectie om X, Y of Z met 1° of 45° vanuit de huidige stand, verplaatsen haar één rasterstap langs een as, of draaien en verschuiven de weergave terwijl de selectie blijft. Eén druk is één stap.
- Je toetsen staan naast hun opdrachten in Opdrachten zoeken en op de afgedrukte lijst.
- Ze blijven in deze browser, net als het thema. Een toets voor een schetsgereedschap werkt in de schetsmodus, een voor de 3D-editor daarbuiten.
- Terwijl je in een veld typt, houden je toetsen zich afzijdig, net als alle andere.

## Interactieve hulp

= Klik op een knop, veld of handvat voor een korte uitleg en om het bijbehorende gedeelte in de handleiding te openen ([[Shift]]+[[F1]]).

Weet je niet waar je over een knop of een veld kunt lezen? Laat het programma je erheen brengen. Klik op het vraagteken in het gebied {{ui:editor.group.help}} of druk op [[Shift]]+[[F1]]. De aanwijzer wordt een vraagteken en alles wat eronder ligt, krijgt een rand.

- Klik op een knop, een veld, een schakelaar, een greep, een groep van het lint of de titelbalk van een venster. Het doet dan **niet** wat het anders doet. In plaats daarvan opent een klein venster met de naam van het element, een korte samenvatting van het deel van deze handleiding dat erover gaat, maximaal twee andere plekken waar het genoemd wordt en {{ui:interactiveHelp.open}}.
- De hulp gaat over het element waar je naar wees, niet over het hele venster eromheen. Een element zonder eigen naam gebruikt het dichtstbijzijnde element eromheen; in een venster valt het terug op het vraagteken van dat venster.
- {{ui:interactiveHelp.open}} opent de handleiding op die plek in een nieuw tabblad. Daar is het onderdeel met kleur omlijnd, van de kop tot het einde, zodat je ziet waar het begint en ophoudt.
- Staat er niets over het element in de handleiding, dan zegt het venster dat en biedt het {{ui:interactiveHelp.search}} aan.
- [[Esc]], of nog een keer het vraagteken, verlaat de modus. Op een aanraakscherm is er geen aanwijzen: een tik op een element opent het venster meteen.
- Het venster {{ui:whatsNew.footerLink}} blijft gewoon bruikbaar terwijl de modus aanstaat: je kunt erin scrollen, de links openen en het sluiten. [[Esc]] sluit eerst dat venster en verlaat pas daarna de modus.

Het venster verplaats je net als de andere aan zijn titelbalk. Het programma vindt het onderdeel via de naam van het element - het opschrift van een knop, de naam van een veld - omdat deze handleiding elke knop schrijft zoals hij in het programma heet. Het zoekt die op met dezelfde zoekfunctie als het zoekvak bovenaan elke pagina van de handleiding, in de taal die je gebruikt, en alles gebeurt in je browser.

{{shortcuts}}
