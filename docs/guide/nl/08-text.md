---
title: Tekst en gebogen belettering
summary: Verhoogde of gegraveerde belettering in acht lettertypen of een eigen lettertype, en desgewenst langs een eigen curve of een cirkelboog, zoals op een munt, een deksel of een ring.
---

## Tekst toevoegen

Kies {{ui:shape.text}} in de vormenbibliotheek en plaats de tekst. Typ rechts in het veld {{ui:prop.text}} wat er moet staan. De instellingen daaronder:

- **{{ui:prop.font}}:** Er zijn acht lettertypen: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (letters van rechte lijnen) en Japans (Zen Maru Gothic). Nieuwe tekst begint in Sans. Letters met accenten zoals ä, ö, ü, é en het €-teken zitten in elk lettertype, en dat geldt ook voor kana, de gangbare kanji en veel zeldzamere in namen zoals 澤, 槇 en 檜: een Japanse naam werkt in elk lettertype en op een naambordje. De Japanse tekens worden opgehaald zodra een tekst ze voor het eerst nodig heeft (de zeldzame kanji in een tweede bestand, alleen wanneer een tekst er een bevat), zodat zo'n tekst heel even vraagtekens toont. Daarna blijven ze op de computer bewaard, zodat Japans voortaan ook offline werkt. Chinees werkt ook: vereenvoudigde en traditionele tekens zoals 说明书 en 說明書 komen uit Resource Han Rounded, in verdere bestanden die op dezelfde manier worden opgehaald, alleen wat een tekst nodig heeft. Je eigen lettertypen komen daar nog bij, zie [Je eigen lettertypen](#je-eigen-lettertypen) hieronder. Wil je elke nieuwe tekst in een ander lettertype laten beginnen, ook een eigen lettertype, kies het dan bij een tekst en klik op {{ui:inspector.saveDefaults}}.
Mist het gekozen lettertype een teken en tekent het daar een vraagteken, dan noemt een melding onder {{ui:prop.font}} de ontbrekende tekens.
- **{{ui:nameTag.letterSize}}:** Hoe groot de letters op het bed zijn, in X en Y, van bovenaf gezien; gemeten van de onderkant tot de bovenkant van een hoofdletter. De grootte staat ook bij de geselecteerde tekst: klik er daar op om een andere in te typen. De schuifregelaar gaat tot 60 mm; grotere letters tot 400 mm kunnen worden ingetypt.
- **{{ui:prop.height}}:** Hoe dik de letters zijn, in Z: zo ver steken ze boven het oppervlak uit.
- **{{ui:prop.bevel}}:** Rondt de randen van de letters af, zodat ze zachter ogen. Met {{ui:prop.segments}} bepaal je in hoeveel stappen.
- **{{ui:nameTag.letterEdge}}:** rondt de bovenrand van de letters af of geeft hem een afschuining, zoals op een naambordje: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} of {{ui:nameTag.edge.chamfer}}, met de {{ui:nameTag.letterEdgeSize}} (eerst 0,4 mm, hoogstens zo hoog als de tekst en tot 5 mm). Het gaat verder dan {{ui:prop.bevel}}, maar alleen zover de lijnen breed zijn: waar een lijn dunner is dan tweemaal de maat, eindigt de rand in een smallere bovenkant. De onderkant blijft vlak, zodat je losse letters er achteraf op kunt lijmen. In een STEP-bestand bestaat zo'n rand uit kleine platte vlakken. Zolang een rand is gekozen, vervangt hij {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** verschijnt zodra een rand is gekozen: {{ui:prop.textEdgeSide.top}} (standaard, de onderkant vlak zoals hierboven), {{ui:prop.textEdgeSide.bottom}} of {{ui:prop.textEdgeSide.both}}. Onder is voor een tekst die je als gat gebruikt om verdiepte letters uit een ander object te snijden: een {{ui:nameTag.edge.chamfer}} zo groot als de snijdiepte geeft elke letter een V-vormige groef, die zonder bruggen print, ook op een zijwand. Waar een lijn dunner is dan tweemaal de maat, blijft de snede gewoon ondieper, zoals met een V-frees; bij een massieve tekst op het bed zou zo'n lijn in de lucht beginnen, en het veld zegt dat. Bij {{ui:prop.textEdgeSide.both}} is elke rand hoogstens de helft van de teksthoogte (nog steeds tot 5 mm). Een afronding aan de onderkant hangt bij het bed over, dus daar print een {{ui:nameTag.edge.chamfer}} schoner. De lagen van een naambordje houden hun rand bovenaan.
- **Lengte:** Een tekst kan tot 250 tekens bevatten. De letters houden hun grootte en de regel wordt zo lang als nodig; maak de letters kleiner om hem korter te maken. {{ui:nameTag.letterEdge}} werkt bij een tekst tot 40 tekens, omdat het berekenen bij een langere minuten zou duren.
- **Grootte:** Lengte en breedte van de regel stel je in zoals bij elke vorm. Sleep aan de grepen of typ de maten in.
- **{{ui:prop.textSpacing}}:** De ruimte tussen de letters boven op die van het lettertype zelf, in procent van de lettergrootte: 0 laat haar zoals het lettertype ze maakte, erboven staan de letters verder uit elkaar, eronder (tot -50) dichter op elkaar, wat een eigen lettertype vaak nodig heeft. De letters houden hun grootte en het kader volgt de regel, bij rechte en bij gebogen tekst. Op Arabisch en Hebreeuws, waarvan de letters aan elkaar zitten, wordt de afstand niet toegepast.
- **{{ui:prop.textStretch}}:** In het begin uit: de letters houden hun verhoudingen en staan in het midden van het kader, dus een kader dat breder of dieper is getrokken dan het woord nodig heeft, blijft groter dan de letters. Zet je het aan, dan worden de letters in beide richtingen over het hele kader uitgerekt: een hoofdletter kun je lager of smaller maken, zoals in Tinkercad. Het geldt voor rechte tekst; gebogen tekst heeft een eigen lettergrootte.
- **{{ui:prop.textKerning}}:** Schuift letterparen die te veel ruimte tussen zich laten, zoals AY, AV, LT of To, dichter naar elkaar toe, gemeten aan de vormen van de letters, in elk lettertype, ook je eigen. Nieuwe teksten hebben het aan; teksten van vóór deze functie hebben het uit, zodat er in een opgeslagen ontwerp niets verschuift. De letters houden hun grootte en het kader past zich aan. Het werkt bij rechte en gebogen tekst, niet bij verticale tekst, Arabisch, Hebreeuws, Japans, Chinees of Koreaans.
- **{{ui:prop.textVertical}}:** Zet de letters van boven naar beneden onder elkaar, elk in het midden van één staande lijn, voor een bordje op een deurpost of een naam in de lengte op een pen. Het kader komt rechtop te staan en de letters houden hun grootte; {{ui:prop.textSpacing}} bepaalt de ruimte ertussen. Bij gebogen tekst vormen de letters een kolom langs de linkerkant van de cirkel en blijven ze rechtop; {{ui:prop.textInwardColumn}} zet de kolom aan de rechterkant.

![De instellingen van een tekst: de tekst zelf, het lettertype, lettergrootte en hoogte, met meer velden eronder.](shot:text-settings)

Tekst is eerst één lichaam. Wil je de letters afzonderlijk bewerken, klik dan op {{ui:inspector.separateParts}}. Dan is elke letter een eigen vorm.

**Losse letters op één lijn:** {{ui:nameTag.letterSize}} is de hoogte van een hoofdletter, terwijl de maten op het werkvlak die van het kader om de letters zijn. Bij dezelfde lettergrootte heeft een ‘a’ daarom een lager kader dan een ‘b’ of een ‘g’. Moeten letters die elk een eigen tekst zijn bij elkaar passen, selecteer ze dan allemaal en stel rechts in het paneel {{ui:nameTag.letterSize}} in, in plaats van hun kaders dezelfde maat te geven. {{ui:inspector.alignBaseline}} in hetzelfde paneel zet de geselecteerde teksten daarna op één schrijflijn, met de staart van een ‘g’ eronder. Een vergrendelde tekst blijft staan, anders de eerst gekozen tekst. Doe dit rij voor rij.

**Meerdere regels:** Een tekst heeft één regel. Voor een bord of plaat met meerdere regels open je onder de instellingen de kaart {{ui:textBlock.title}}: typ de regels onder {{ui:textBlock.lines}}, kies {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} of {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} en {{ui:textBlock.step}} - bij 80 % is elke regel een vijfde kleiner dan de vorige. De knop maakt van elke regel een eigen tekst onder de vorige, in het lettertype, de hoogte en de vulling van deze tekst; de eerste neemt de plaats van deze tekst in. Daarna kan elke regel een eigen grootte, lettertype of kleur krijgen. Sneller: [[Alt]]+[[Enter]] in het veld {{ui:prop.text}} opent de kaart, met een nieuwe regel waar de cursor staat. Eén enkele regel in de kaart wijzigt de tekst zelf, met {{ui:textBlock.changeText}}.

Ook de randen van tekst kun je afschuinen of afronden, recht of gebogen, zie [Randen breken en lichamen uithollen](chapter:edges-and-hollowing). Gebruik kleine maten zoals 0,2 tot 0,5 mm, want de streken van de letters zijn smal.

## Je eigen lettertypen

De lijst onder {{ui:prop.font}} tekent elk lettertype in zijn eigen letters, met de woorden van je tekst, zodat je ziet hoe ze eruitzien voordat je kiest. In het venster hieronder tonen de lettertypen hun naam in hun eigen letters. Pijltjestoetsen en [[Enter]] werken in de lijst, en een letter springt naar het volgende lettertype dat daarmee begint.

Naast de acht ingebouwde lettertypen kun je elk eigen lettertype gebruiken: een lettertypebestand van je computer of, in Chrome en Edge, een lettertype dat op je computer is geïnstalleerd. Kies {{ui:font.manage}} onderaan {{ui:prop.font}}. Het venster {{ui:font.title}} opent.

- **{{ui:font.addFile}}** neemt een TrueType-bestand (`.ttf`), een OpenType-bestand (`.otf`) of een WOFF-bestand (`.woff`). Je kunt het bestand ook gewoon in het venster slepen.
- **Op Windows** staan de geïnstalleerde lettertypen in de map Fonts (`C:\Windows\Fonts`). Het bestandsvenster van de browser verbergt die map. Open hem in plaats daarvan in de Verkenner en sleep het lettertype naar het venster {{ui:font.title}}. Lettertypen die alleen voor jou zijn geïnstalleerd, staan in `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, en die map toont het bestandsvenster wel. Op een Mac staan lettertypen in `/Library/Fonts` en `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** toont de lettertypen die op je computer zijn geïnstalleerd. De eerste keer vraagt de browser of layerling ze mag lezen. Met het zoekveld vind je snel een lettertype, een klik neemt het over.

Is er een tekst geselecteerd, dan krijgt die meteen het nieuwe lettertype. Anders verschijnt het lettertype onder {{ui:prop.font}} in de groep {{ui:font.customGroup}}, en {{ui:font.use}} in het venster zet het op de geselecteerde teksten. Je eigen lettertypen werken net als de ingebouwde: tekst op een cirkelboog, afschuiningen en afrondingen op de randen en de STEP-export werken allemaal hetzelfde. Letters die een lettertype mist, worden uit Sans genomen.

### Arabisch en Hebreeuws

Arabisch, Perzisch, Urdu en Hebreeuws worden van rechts naar links geschreven: de eerste letter staat rechts, en in een gemengde tekst zoals "Naam عربي" loopt alleen het Arabische woord achterstevoren, cijfers blijven zoals gewoonlijk. Arabische letters verbinden zich met hun buren zoals het schrift dat vraagt, en lam-alef wordt een ligatuur. Daarvoor is een lettertype nodig dat deze letters heeft; de ingebouwde hebben ze niet. Voeg een eigen lettertype toe, zoals Arial, Tahoma of Segoe UI op Windows, of een gratis lettertype zoals Noto Naskh Arabic, Noto Sans Arabic of Amiri. Klinkertekens staan op de letter waar ze bij horen. Tekst op een cirkelboog, contour, silhouet, lagen en naambordjes werken ermee zoals met elke andere tekst.

### Wat werkt in welke browser

| Browser | Lettertypebestand kiezen | Lettertype van de computer |
| --- | --- | --- |
| Chrome en Edge op een computer, ook de geïnstalleerde layerling-app | ja | ja, nadat de browser het vraagt |
| Firefox | ja | nee |
| Safari op een Mac | ja | nee |
| Tablet en telefoon | ja, uit de bestanden van het apparaat | nee |

Webpagina's mogen de geïnstalleerde lettertypen niet zomaar lezen. Alleen Chrome en Edge hebben daar een toestemming voor, en alleen op beveiligde pagina's, via `https` zoals op layerling.com. Draait layerling via `http`, bijvoorbeeld op je eigen server of als Docker-installatie in je thuisnetwerk, dan ontbreekt {{ui:font.fromSystem}}; sleep het lettertype dan vanuit de Verkenner. In de andere browsers kies je het lettertypebestand uit de map met lettertypen, met hetzelfde resultaat. Heb je de vraag in Chrome of Edge geweigerd, sta het dan opnieuw toe in de site-instellingen, achter het slotje links van het adres.

layerling kan geen WOFF2-bestanden lezen (er is bijna altijd een TTF- of OTF-versie), geen lettertypecollecties (`.ttc`, meerdere lettertypen in één bestand) en geen lettertypen met kleuremoji. Van heel grote lettertypen, zoals Chinese, neemt layerling 8000 tekens, de gangbare van de taal van het lettertype eerst: de tekens van GB2312 uit een lettertype voor vereenvoudigd Chinees, die van Big5 uit een voor traditioneel Chinees, de kanji uit een Japans lettertype. Een lettertype voor beide soorten Chinees volgt de taal van de browser. Een variabel lettertype wordt in zijn standaardinstelling gelezen, meestal het normale gewicht.

Sommige lettertypen, vooral schrijfletters en variabele lettertypen, tekenen een letter uit streken die elkaar overlappen. layerling voegt die bij het lezen van het lettertype samen tot één schone contour, zodat het lichaam printbaar blijft. Zulke letters bestaan dan uit heel korte rechte stukjes in plaats van bogen; dat zie je niet.

### Waar de lettertypen bewaard worden

Een eigen lettertype blijft **in deze browser op deze computer**. Een andere browser of een andere computer kent het niet, totdat je het daar ook toevoegt. Als je de sitegegevens van de browser wist, verdwijnen de lettertypen ook. In het venster {{ui:font.title}} verwijdert de prullenbak een lettertype uit de browser. Je ontwerpen verliezen daar niets door, zoals de volgende paragraaf laat zien.

### Ontwerpen met een eigen lettertype doorgeven

Een ontwerp slaat **niet het lettertypebestand op**, alleen de contouren van A tot Z en a tot z, waarop zijn letters gemeten en gespatieerd worden, en van de andere tekens die zijn teksten gebruiken, ook die uit eerdere stappen in de geschiedenis. Staat er in een tekst "Café 2", dan reizen de Latijnse letters, é en 2 mee. Dat geldt voor elke manier waarop een ontwerp wordt opgeslagen: in de browser, op je eigen server, als `.lyl`-bestand en in {{ui:myShapes.title}}.

Dus:

- **Het ontwerp opent overal correct**, ook op een computer zonder het lettertype. De teksten zien er hetzelfde uit en kunnen worden verplaatst, gedraaid, geschaald en afgerond.
- **Nieuwe letters hebben het lettertype nodig.** Typt iemand zonder het lettertype een letter die het ontwerp niet heeft meegebracht, dan tekent layerling die uit Sans. Onder {{ui:prop.font}} is het lettertype dan gemarkeerd als {{ui:font.fromDesign}}. Voeg je het lettertypebestand toe, dan komt elke letter terug.
- **Exports bevatten alleen geometrie.** STL, 3MF, OBJ, STEP en SVG bevatten lichamen en contouren, geen lettertype.
- **Oudere layerling-versies** kennen eigen lettertypen nog niet en tekenen zulke teksten in Multilanguage.

**Licenties:** Lettertypen zijn auteursrechtelijk beschermd, en hun licentie bepaalt wat je ermee mag. De ingesloten lettercontouren zijn wat PDF-bestanden van een lettertype meenemen, en de meeste licenties staan dat toe. Een ontwerp neemt altijd A tot Z en a tot z mee, terwijl een pdf meestal alleen de gebruikte letters bewaart. Sommige commerciële lettertypen verbieden echter zelfs het doorgeven van losse letters. Controleer de licentie van het lettertype voordat je een ontwerp met een eigen lettertype doorgeeft of publiceert. Gratis lettertypen zoals die van Google Fonts (meestal onder de SIL Open Font License) kun je zonder zorgen doorgeven. Voor een geprint onderdeel of een geëxporteerde STL maakt het niet uit: die bevatten geen lettertype meer, alleen geometrie.

## Verhoogd of gegraveerd

- **Verhoogd:** Zet de tekst op het oppervlak en groepeer hem met het lichaam. Hij groeit eruit als reliëf.
- **Gegraveerd:** Zet de tekst op {{ui:inspector.hole}}, laat hem een stukje in het oppervlak steken en groepeer hem met het lichaam. De letters zijn dan gegraveerd.

Voor belettering op een zijvlak zet je eerst het werkvlak op dat vlak, zie [Weergave en werkvlak](chapter:view-and-workplane).

## Stencils: bruggen voor het midden van letters

Door een plaat gesneden verliezen letters als O, A en B hun midden: het ligt los in de letter en valt eruit. {{ui:stencilBridges.title}} houdt het met kleine bruggen aan de plaat vast, zoals bij een stencil.

![Een stencil: kleine bruggen houden het midden van B, O en A vast.](shot:stencil)

1. Zet de tekst op {{ui:inspector.hole}}, laat hem door de plaat gaan en selecteer beide, gegroepeerd of niet.
2. Klik op {{ui:stencilBridges.title}} in de groep {{ui:editor.section.splitShape}} van het lint, klik met rechts op de selectie of zoek het met [[Ctrl]]+[[K]]. De bruggen verschijnen in oranje waar ze komen.
3. Stel {{ui:stencilBridges.width}} en {{ui:stencilBridges.count}} in. {{ui:stencilBridges.height}} begint bij de dikte van de plaat; lagere bruggen zitten gelijk met de onderkant, in het midden of gelijk met de bovenkant, zoals {{ui:stencilBridges.position}} zegt. Bij een spuitstencil laten bruggen bovenaan ruimte eronder voor de verf.
4. {{ui:stencilBridges.apply}} groepeert de bruggen met de plaat.

Elke brug is een gewone balk: open de groep om er een te verplaatsen, te verwijderen of er zelf een toe te voegen. Verander je de tekst later, selecteer dan de groep en klik nogmaals op {{ui:stencilBridges.title}}; nieuwe bruggen nemen de plaats van de oude in. Een tekst die alleen gegraveerd is en niet doorgaat, krijgt geen bruggen, want daar valt niets uit. Voor een laser of plotter voegen de DXF- en SVG-export dezelfde bruggen toe, zie [Bestanden, opslaan en delen](chapter:files-and-saving).

## Contour, silhouet en breder

Een tekst hoeft niet uit gevulde letters te bestaan. {{ui:prop.textFill}} in de eigenschappen biedt dezelfde keuze als Tinkercad:

- **{{ui:prop.textFill.filled}}:** de letters zoals ze zijn.
- **{{ui:prop.textFill.outline}}:** een lijn langs de contour van de letters, half binnen en half buiten.
- **{{ui:prop.textFill.outer}}:** een lijn rond de buitenkant van de letters.
- **{{ui:prop.textFill.inner}}:** een lijn aan de binnenkant van de letters.
- **{{ui:prop.sketchFill.grow}}:** de gevulde letters, rondom een lijnbreedte dikker; letters die elkaar raken, groeien samen tot één stuk.
- **{{ui:prop.sketchFill.shrink}}:** de gevulde letters, rondom een lijnbreedte dunner, bijvoorbeeld als speling voor een inleg.

Kies je iets anders dan {{ui:prop.textFill.filled}}, dan verschijnen er direct onder de lijst twee instellingen: {{ui:prop.sketchLineWidth}} bepaalt hoe dik de lijn is, of hoeveel breder of smaller de letters worden, {{ui:sketch.strokeJoin}} hoe hij om de hoeken gaat ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} of {{ui:sketch.strokeJoin.miter}}). Daaronder laat {{ui:prop.sketchSilhouette}} de gaten in O, A of e weg.

Met een lijn aan de buitenkant, een gecentreerde lijn of {{ui:prop.sketchFill.grow}} groeit het kader van de tekst, terwijl de letters hun grootte houden. Laat {{ui:prop.sketchFill.shrink}} niets van de letters over, dan meldt een waarschuwing onder {{ui:prop.textFill}} dat; zo'n lege tekst snijdt niets uit en blijft bij export weg. {{ui:prop.bevel}} en {{ui:prop.segments}} zijn er alleen voor gevulde letters.

## Lagen en naambordjes

Een naambordje voor een meerkleurenprint is een tekst in lagen: de letters bovenop, daaronder dezelfde tekst iets breder in een tweede kleur, onderaan een plaat zonder gaten in een derde. layerling maakt het met één klik:

- **Een nieuw naambordje:** kies {{ui:shape.nameTag}} in de vormenbibliotheek en plaats het. Er staat "Name" op in witte letters op een rode rand en een donkere plaat.
- **Vanuit een tekst:** selecteer de tekst en klik op {{ui:nameTag.makeLayers}} bovenaan zijn instellingen.

Alle instellingen van het bordje staan in de kaart {{ui:nameTag.title}}, bovenaan de instellingen:

- **{{ui:prop.text}}** en **{{ui:prop.font}}**, ook je eigen lettertypen. Het bordje groeit mee met de woorden.
- **{{ui:nameTag.letterSize}}:** hoe hoog de hoofdletters zijn, in mm. Alle lagen volgen en blijven op één lijn. De schuifregelaar gaat tot 60 mm; grotere letters tot 400 mm kunnen worden ingetypt.
- **{{ui:iconTag.iconWidth}}:** hoe breed het voltooide bordje op zijn breedste punt is, zonder het sleutelringlipje, in mm. De letters worden daarbij groter of kleiner; de extra breedte van een laag verandert de letters niet. Gebogen, uitgerekte en van boven naar beneden gezette tekst heeft dit veld niet. Een regel verderop op de kaart toont {{ui:iconTag.finishedSize}}, met het lipje.
- **{{ui:nameTag.logo}}:** een bedrijfs- of verenigingslogo naast de letters, bijvoorbeeld voor een naamkaartje. Klik op {{ui:nameTag.logoAdd}} en kies een SVG-, PNG- of JPG-bestand; een afbeelding wordt overgetrokken zoals bij het pictogramplaatje. {{ui:nameTag.logoPlace}} zet het {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} of {{ui:nameTag.logoPlace.top}} van de letters, {{ui:nameTag.logoSize}} stelt de langste zijde in mm in. Het logo wordt in één kleur geprint, heeft onder de letters een eigen rij in {{ui:nameTag.layers}} en is even hoog als de letters; de lagen eronder lopen om letters en logo samen heen, en de eindbreedte telt het logo mee. Alleen rechte tekst, niet staand of gebogen.
- **{{ui:prop.textVertical}}:** zet het naambordje rechtop met de letters onder elkaar, alle lagen mee.
- **{{ui:nameTag.twoLines}}:** breekt de naam af bij de eerste spatie en zet de woorden onder elkaar, elke regel gecentreerd. De letters houden hun grootte; een naam van één woord blijft op één regel. Niet voor staande of gebogen tekst.
- **{{ui:nameTag.plate}}:** maakt van elke laag onder de letters een rechthoek om de hele tekst en het logo, in plaats van de omtrek van de letters te volgen. De extra breedte van een laag bepaalt de marge en rondt de hoeken af. Alleen voor rechte tekst.
- **{{ui:nameTag.cable}}:** een goot aan de onderkant, zodat het label op een kabel (USB, netwerk) gedrukt kan worden en als kabelmarkering blijft zitten (Discussion #2887). {{ui:nameTag.cableDiameter}} is die van de kabel, gemeten met een schuifmaat; de speling van de printer komt erbij. {{ui:nameTag.cableGrip}} is hoeveel smaller dan de kabel de opening aan de onderkant is: meer houdt vaster, maar drukt zwaarder op. De goot loopt over de hele lengte onder het midden van de letters, met een punt van 45° bovenin, zodat het label met de letters omhoog zonder support print; de onderste laag wordt zo dik als de goot nodig heeft, en de regel onder de diameter noemt de dikte en de breedte van de opening. Alleen rechte tekst en niet samen met tekst op de achterkant.
- **{{ui:nameTag.layers}}:** één rij per laag, van boven naar beneden. Elke rij heeft de kleur (klik op het gekleurde vierkantje), hoeveel breder de laag is dan de letters, de hoogte en {{ui:nameTag.noHoles}}, dat de gaten in letters zoals O en A opvult. {{ui:nameTag.corners}} bepaalt hoe een bredere laag om de hoeken van de letters gaat: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} of {{ui:nameTag.corner.miter}}. De bovenste rij zijn de letters zelf. **+** voegt onderaan een laag toe, **–** haalt de onderste laag weg. Een bordje heeft twee tot zes lagen. Het gekleurde vierkantje opent de basiskleuren onder zijn rij; {{ui:inspector.custom}} is daar de kleurkiezer van de browser zelf.
- **{{ui:nameTag.keyring}}:** geeft de onderste laag een rechte lip met een rond uiteinde en een gat voor een sleutelring; de lip groeit mee met het gat. Een gat van 3 mm, de standaard, geeft een lip van 6,5 mm breed die 6,75 mm uitsteekt, met de rand van het gat 2 mm van de rand van de onderste laag. Kies de {{ui:nameTag.keyringDiameter}} en de {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} of {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} haalt het gat van het bordje af en zet ernaast een eigen {{ui:nameTag.keyringTab}}, in de kleur en hoogte van de onderste laag: een gewone vorm die je met zijn grepen verplaatst en draait waar het bordje hem nodig heeft. Staat hij op zijn plek, dan maakt {{ui:nameTag.keyringTabFix}} in zijn eigenschappen hem deel van het dichtstbijzijnde bordje, precies waar hij staat: het gat gaat door elke laag die het bereikt, het oor sluit aan op de onderste laag, en beide blijven bij die hoek van de letters als de woorden of de grootte veranderen. {{ui:nameTag.side.free}} haalt de lip weer tevoorschijn waar hij was, om hem nog eens te verplaatsen. Het gat gaat door elke laag die het raakt, en de lip schuift mee als je de woorden, de lettergrootte of het lettertype verandert. {{ui:nameTag.keyringAlong}} schuift het lipje langs zijn kant omhoog of omlaag (bovenaan: naar links of rechts), tot waar het de kant zou verlaten; 0 is het midden. Handig als het midden van de kant op een gat valt, zoals naast een J: schuif het lipje naar waar de letter uitsteekt. {{ui:nameTag.keyring2}} voegt een tweede lipje met gat aan een andere zijde toe om het plaatje aan beide kanten op te hangen; het begint aan de tegenoverliggende zijde en heeft een eigen {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} en {{ui:nameTag.keyringAlong}}. De twee lipjes kunnen ook aan dezelfde zijde zitten, bijvoorbeeld boven: kies voor het tweede gat dezelfde {{ui:nameTag.keyringSide}}, dan schuift het eerste lipje naar het begin van de zijde en het tweede naar het einde, en het plaatje hangt recht; de schuiven {{ui:nameTag.keyringAlong}} stoppen dan waar de twee lipjes elkaar zouden raken.
- **{{ui:nameTag.letterEdge}}:** rondt de bovenrand van de letters op de bovenste laag af of schuint hem af, zoals een geprint bordje wordt afgewerkt: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} of {{ui:nameTag.edge.chamfer}}, met de {{ui:nameTag.letterEdgeSize}} (0,4 mm om mee te beginnen, hooguit zo hoog als de laag en tot 5 mm). Het werkt voor elk lettertype, bij een tekst van hooguit 40 tekens. De rand hoort bij de mesh van de letters, dus het randgereedschap behandelt zo'n tekst als mesh, en dat is voor zo'n fijne tekst zwaar; kies de rand daarom hier. In een STEP-bestand bestaat hij uit kleine platte vlakken.
- **{{ui:nameTag.flush}}:** laat de letters en de rand in de onderste laag zakken, zodat alle kleuren op één vlak oppervlak eindigen; print het label met deze kant naar beneden op de plaat. De onderste laag is de drager: de hoogte ervan is de dikte van het hele label. {{ui:nameTag.flushDepth}} bepaalt hoe diep de lagen erboven reiken, allemaal samen, om te beginnen 0,8 mm, genoeg voor de meeste PLA; doorschijnender filament (PETG, sommige witten) heeft meer nodig, print dan een test. Zolang de optie aan staat, zijn de hoogten van de bovenste lagen grijs.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** de schakelaar boven aan de kaart. Onder {{ui:tagBack.back}} komt tekst op de onderkant, bijvoorbeeld een telefoonnummer of e-mailadres voor een verloren sleutelbos: Enter begint een nieuwe regel, de regels worden gecentreerd, en {{ui:tagBack.size}}, {{ui:tagBack.depth}} en {{ui:tagBack.fill}} bepalen hoe het eruitziet. De letters zijn in de onderste laag verzonken, gespiegeld zodat ze goed te lezen zijn als je het bordje zijwaarts omdraait; wie {{ui:tagBack.back}} kiest, ziet de weergave naar de onderkant draaien. Met {{ui:tagBack.fill}} vult een eigen onderdeel in die kleur de letters vlak op; in een 3MF is dat een eigen onderdeel met eigen kleur. Eén regel blijft precies in het midden; twee of meer regels die daar niet passen, schuiven omhoog of omlaag. Past hij dan nog niet, dan worden de letters kleiner, tot 2,5 mm, en de kaart noemt de hoogte; {{ui:tagBack.size}} is dan het maximum. Alleen wat zelfs bij 2,5 mm niet past, wordt 1 mm binnen de rand afgesneden, en de kaart meldt dat. Onder {{ui:tagBack.font}} kan de achterkant een eigen lettertype krijgen; bij een naambordje neemt de achterkant het lettertype van het bordje over zolang je geen ander kiest ({{ui:tagBack.fontSame}} is de eerste keuze). Een eenvoudig lettertype achterop helpt als een schrijfletter een e-mailadres te breed maakt. Gebogen tekst heeft geen achterkant.

![Een naamplaatje met de naam op twee regels op een rechthoekige plaat, en ernaast de instellingen van de kaart Naamplaatje.](shot:name-tag-plate)

![Een naambordje van achteren: de kant Achterkant van de kaart met een telefoonnummer en een e-mailadres, de tekst is in de onderkant verzonken.](shot:name-tag-back)

![Een omgedraaid naambordje: de goot voor de kabel loopt over de hele lengte van de onderkant; de schakelaar Kabelgoot en de diameter van de kabel staan in de kaart rechts.](shot:name-tag-cable)

Elke wijziging is meteen te zien. Het bordje is een bundel: het beweegt als één geheel, en elke laag blijft een eigen lichaam in een eigen kleur, zoals een slicer ze nodig heeft voor een meerkleurenprint. Om de randen van één laag af te ronden of af te schuinen, klik je op {{ui:group.editBundle}} en kies je de laag, zie [Randen breken en lichamen uithollen](chapter:edges-and-hollowing).

### Veel naambordjes tegelijk

Typ de namen in de {{ui:textLayers.names}}, één per regel, tot honderd. De knop eronder zegt hoeveel bordjes hij maakt, bijvoorbeeld "12 naambordjes maken". Elk bordje krijgt dezelfde lagen, lettergrootte en sleutelringgat en is een eigen object; ze worden in rijen onder het eerste neergelegd, 5 mm uit elkaar. Een gewone tekst heeft de namenlijst ook, verderop in zijn instellingen.

## Icoonbordjes

Een icoonbordje is hetzelfde bordje met een SVG-icoon in plaats van letters: een hartje, een wolk, het logo van een club. Het icoon bovenop, daaronder dezelfde contour iets breder in een tweede kleur, onderaan een plaat zonder gaten.

![Een icoonbordje: bovenop een hartje, een bredere rand in een tweede kleur en de plaat met een gat voor een sleutelring.](shot:icon-tag)

- **Een nieuw icoonbordje:** kies {{ui:shape.iconTag}} in de vormenbibliotheek. Er opent een klein venster: klik op {{ui:iconTag.browse}}, kies een SVG-, PNG- of JPG-bestand, controleer de afbeelding, typ de {{ui:iconTag.width}} van het bordje (op het breedste punt, zonder lip: het icoon wordt daaruit berekend) en klik op {{ui:iconTag.ok}}. Het bordje staat midden op de plaat, in dezelfde lagen als een nieuw naambordje.
- **Vanuit een schetslichaam:** een geïmporteerde SVG, of een schets die je zelf hebt getekend, heeft {{ui:nameTag.makeLayers}} bovenaan zijn instellingen.

De kaart {{ui:iconTag.title}} bovenaan de instellingen bevat:

- **{{ui:iconTag.replace}}:** zet het icoon uit een ander bestand (SVG, PNG of JPG) op het bordje; de lagen en de breedte blijven zoals ze zijn.
- **{{ui:iconTag.iconWidth}}:** hoe breed het afgewerkte bordje op zijn breedste punt is, zonder het lipje voor de sleutelring, in mm. Het icoon en de lagen boven de onderste volgen en blijven op één lijn; een bredere laag maakt het icoon kleiner, niet het bordje breder.
- **{{ui:nameTag.layers}}:** de rijen zoals bij een naambordje - kleur, hoeveel breder, {{ui:nameTag.corners}}, hoogte en {{ui:nameTag.noHoles}}, **+** en **–**, twee tot zes lagen. De bovenste rij is het icoon zelf.
- **{{ui:nameTag.flush}}** en **{{ui:nameTag.flushDepth}}:** zoals bij een naamlabel: het pictogram en de rand zakken in de onderste laag en alle kleuren eindigen op één vlak oppervlak.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** zoals bij een naambordje: tekst op de onderkant, bijvoorbeeld een telefoonnummer.
- **{{ui:nameTag.keyring}}:** zoals bij een naambordje: een gat voor een sleutelring door elke laag, met een lip met een rond uiteinde op de onderste laag, voorbij het pictogram. {{ui:nameTag.keyringDiameter}} en {{ui:nameTag.keyringSide}} kiezen de grootte en waar hij zit; {{ui:nameTag.side.free}} geeft een eigen lip, zoals bij een naambordje. De lip wordt gemaakt voor de omtrek van het pictogram, controleer dus bij een heel grillig pictogram waar hij de plaat raakt. {{ui:nameTag.keyringAlong}} verschuift de lip langs zijn zijde, zoals bij het naambordje.
- **{{ui:iconTag.count}}:** hoeveel bordjes je wilt, 1 tot 100. {{ui:iconTag.fill}} rekent het uit op basis van de plaat van de printer die in de instellingen is gekozen, voor kleine logo's een volle plaat. De knop eronder maakt ze, 5 mm uit elkaar, neergelegd op het midden van de plaat; het eerste is het bordje zelf.

De SVG heeft gesloten contouren nodig; een tekening van alleen open lijnen kan geen bordje worden. Een schetslichaam waarvan de vulling een lijn is, houdt die: het vlak van die lijn is het icoon.

**Een afbeelding (PNG of JPG)** wordt overgetrokken tot een omtrek, en het voorbeeld toont die omtrek. Onder {{ui:iconTag.part}} kies je of het {{ui:iconTag.part.dark}} of het {{ui:iconTag.part.light}} het icoon wordt; eerst is dat het deel dat niet de achtergrond is. Bij een doorzichtige achtergrond is er een derde keuze, {{ui:iconTag.part.whole}}: alles wat niet doorzichtig is, welke kleur het ook heeft, als één dichte vorm zonder de lijnen erin. Is er niets doorzichtigs in de afbeelding, dan is de keuze grijs. Doorzichtige pixels horen nooit bij het icoon. Een SVG die alleen één afbeelding bevat, zoals Inkscape een geïmporteerde bitmap opslaat, wordt net zo overgetrokken. De omtrek volgt de pixels, dus een kleine afbeelding geeft een ruwe rand: afbeeldingen van een paar honderd pixels of meer werken het best. {{ui:iconTag.replace}} opent hetzelfde venster met de afbeelding, zodat je ook daar het deel kiest; een getekende SVG komt meteen op het bordje.

## QR-codes

Een QR-code maakt van een tekst of een webadres een patroon dat een telefooncamera leest: een link naar je winkel op een bordje, de wifinaam op een onderzetter, een telefoonnummer aan een sleutelhanger.

Kies {{ui:shape.qrCode}} in de vormenbibliotheek. Er opent een venster; de cursor staat al in het tekstveld:

- **{{ui:qrCode.text}}:** wat de code zegt. Enter maakt de code, Shift+Enter begint een nieuwe regel. Onder het veld zie je hoeveel van de ruimte gebruikt is; letters met accenten en andere speciale tekens nemen twee bytes. Is de tekst te lang, dan zegt het veld dat.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q of H. Een hoger niveau wordt nog gelezen als een deel van de code vuil of bekrast is (L ongeveer 7 %, M 15 %, Q 25 %, H 30 %), maar heeft voor dezelfde tekst meer modules nodig, dus elke module wordt kleiner. Eerst is M gekozen.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} maakt alleen de code, 4 mm hoog. {{ui:qrCode.style.raised}} zet hem 1 mm hoog op een witte plaat van 3 mm, als bundel van twee kleuren, zodat een meerkleurenprint de code donker en de plaat licht print. {{ui:qrCode.style.engraved}} snijdt de code 1 mm diep in de plaat.
- **{{ui:qrCode.sizeBy}}:** typ de {{ui:qrCode.sizeBy.width}} van de hele code (eerst 40 mm) of de grootte van één module; het andere getal staat eronder. Modules kleiner dan 0,8 mm krijgen een waarschuwing. Dat is een vuistregel voor een nozzle van 0,4 mm, geen garantie: printer, materiaal, kleuren en de telefoon spelen allemaal mee.
- **{{ui:qrCode.quietZone}}:** scanners hebben rond de code een lege rand van vier modules nodig. Op een plaat hoort de rand bij de plaat; zet hem alleen uit als de plaat op een groter licht vlak zit. De code alleen heeft geen eigen rand: laat de ruimte eromheen vrij.
- **Hoogtes:** de hoogte van de code, op een plaat de codehoogte of graveerdiepte, en de plaatdikte.

![Het venster QR-code: het ingetypte adres, daaronder de klare code en het niveau van foutcorrectie.](shot:qr-code)

Voor een wifi-code waarmee gasten door te scannen op het netwerk komen, typ je het netwerk zo in {{ui:qrCode.text}}: `WIFI:T:WPA;S:name;P:password;;`, met de naam van het netwerk na S: en het wachtwoord na P:. WPA geldt ook voor WPA2 en WPA3; voor een open netwerk schrijf je `T:nopass` en laat je het deel P: weg. Staat in de naam of het wachtwoord `\`, `;`, `,`, `:` of `"`, zet dan een backslash voor dat teken.

Het voorbeeld toont de code zoals hij gebouwd wordt. {{ui:qrCode.ok}} zet hem in het midden van de plaat.

De code is een lichaam als elk ander: verschuif hem, draai hem, schaal hem (houd breedte en diepte gelijk, anders wordt de code vervormd), groepeer hem, of maak er een gat van en groepeer hem in een eigen onderdeel om hem daar te graveren. Schalen schaalt de hele code; elke module blijft vierkant.

De kaart {{ui:qrCode.title}} bovenaan zijn instellingen bevat de tekst. Verander hem en klik op {{ui:qrCode.regenerate}}: de code wordt opnieuw gebouwd waar hij staat en zo breed als hij nu is. Foutcorrectie, stille zone en bouwwijze blijven zoals ze gekozen zijn; voor andere keuzes maak je een nieuwe code uit de bibliotheek.

Scan de code met je telefoon voordat je hem print, en na het printen nog eens. Donker op licht leest het best; een lichte code op een donkere plaat leest niet elke telefoon.

## Lichtletters

{{ui:shape.lightLetters}} maakt de onderdelen van een verlichte tekst: de naam van een winkel, OPEN voor het café, de naam van een kind boven het bed. Elke letter wordt een behuizing, vanbinnen hol met ruimte voor een ledstrip, met een lichtdoorlatend deksel voor de voorkant.

Kies {{ui:shape.lightLetters}} in de vormenbibliotheek, typ je woorden onder {{ui:lightLetters.text}} en kies een lettertype. Je eigen lettertypen werken ook, en met Enter begin je een nieuwe regel. Het beeld toont de letters verlicht: de puntjes zijn de leds, door de openingen tussen de letters loopt de kabel, en lijnen die te smal zijn voor je strip worden rood. Een opmerking eronder noemt die letters en zegt vanaf welke letterhoogte de strip overal past.

![Het venster Lichtletters: het ingetypte woord, en in het beeld de verlichte letters met de weg van hun ledstrip.](shot:light-letters)

In plaats van een tekst kun je ook een {{ui:lightLetters.source.outline}} nemen: selecteer eerst een plat lichaam, zoals een hart, een schets of een geïmporteerd logo, en klik op {{ui:lightLetters.useSelection}}, of kies een SVG-bestand.

- **{{ui:lightLetters.depth}}:** je ziet de leds als losse puntjes als ze te dicht bij het deksel zitten. Een vuistregel: het deksel zit minstens zo ver van de leds als de leds van elkaar, dus ongeveer 17 mm bij 60 leds per meter en 8 mm bij 120. COB-strips hebben geen zichtbare puntjes en mogen er dichter op zitten. De opmerking onder het beeld rekent het voor jouw letters uit.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, zodat ook de zijkant licht geeft, of gelijk met de bovenkant {{ui:lightLetters.cover.in}}, met een donkere rand. Print het in wit of doorschijnend filament, 1 tot 2 mm dik. {{ui:lightLetters.cover.fused}} is voor printers met meerdere kleuren: deksel en wand worden één onderdeel, en de achterwand met de strip druk je er van achteren in.
- **{{ui:lightLetters.clearance}}** en **{{ui:lightLetters.grip}}:** de ruimte begint met de speling van je printer zodra je die met de [pastest](chapter:printing) hebt gemeten. Kleine ribben aan het deksel houden het zonder lijm vast. Print eerst één letter: zit het deksel te strak, geef het dan meer ruimte; zit het los, dan meer klemming.
- **{{ui:lightLetters.section.strip}}:** kies de breedte; de meeste strips zijn 8 of 10 mm breed. Plat liggend schijnt hij recht op het deksel, maar een gewone strip buigt niet zijwaarts, dus knip hem in de bochten door op de knipstreepjes. {{ui:lightLetters.stripPlace.wall}} volgt hij elke bocht en past hij in dunnere letters. Een groef of lage richels kunnen laten zien waar hij komt. In een brede vorm zoals een hart loopt hij in meerdere rijen.
- **{{ui:lightLetters.section.mounting}}:** een gat voor de kabel in de eerste letter of in elke letter, openingen van letter naar letter, en schroefgaten of sleutelgaten in de achterwand. Onder {{ui:lightLetters.base}} verbind je de letters met een lat erachter, met een plaat die hun contour volgt of met een rechthoek; zonder verbinding is elke letter een eigen lichaam, en dat is handig als het geheel groter is dan het printbed.
- **Zelf de plek kiezen:** de blauwe punten in de afbeelding zijn het kabelgat en de bevestigingsgaten. Sleep er een naar de plek waar je hem wilt, of selecteer hem en gebruik de pijltjestoetsen. Een kabelgat dat je op een wand sleept, komt door die wand naar buiten, zodat de kabel ook opzij of naar onderen weg kan. {{ui:lightLetters.addCable}} en {{ui:lightLetters.addMount}} voegen er een toe, dubbelklikken verwijdert er een, en {{ui:lightLetters.placesReset}} laat de plekken weer aan het programma over.
- **{{ui:lightLetters.section.stand}}:** voor letters die op een plank of een toonbank staan. Met {{ui:lightLetters.stand.each}} zet je de letters vrij neer, {{ui:lightLetters.stand.linked}} grijpen aan de zijkanten met zwaluwstaarten in elkaar, en {{ui:lightLetters.stand.whole}} draagt het hele woord. De letters schuiven van achteren in de sokkel met een zwaluwstaart die dezelfde ruimte heeft als de deksels. De sokkel is hol: de kabel loopt door de voet van de letter naar beneden en door een inkeping in de onderrand naar buiten. Met {{ui:lightLetters.standScrews}} krijgt hij gaten om hem op een plank vast te zetten. De kleine afbeelding toont hem van bovenaf, en ook daar versleep je de punten.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} legt elk onderdeel plat neer, klaar voor de slicer. {{ui:lightLetters.layout.assembled}} toont het eindresultaat.

{{ui:lightLetters.ok}} bouwt de onderdelen als exacte CAD-lichamen in één bundel. In een 3MF- of STEP-bestand zijn het losse lichamen, de behuizingen donker en de deksels licht. De lichtletters houden hun instellingen: {{ui:lightLetters.edit}} bij hun eigenschappen opent het venster weer en maakt ze op hun plek opnieuw.

Een paar tips voor het bouwen: een donkere of zwarte behuizing houdt het licht binnen, en een witte strip onder een wit deksel geeft het meeste licht. Leg de strip erin voordat je de deksels erop drukt, en probeer hem eerst uit. Gebruik alleen strips op een veilige lage spanning (5, 12 of 24 V) met een voeding die daarbij past, nooit netspanning in een geprinte behuizing. PLA wordt bij ongeveer 55 °C zacht; voor felle strips, een warme etalage of buiten is PETG of ASA de betere keuze.

## Houder voor ledslang

{{ui:shape.tubeHolder}} opent hetzelfde venster voor een bord zonder deksels: een open goot waar je een ledslang in drukt, de buigzame van siliconen die als neonflex wordt verkocht. Bij {{ui:lightLetters.form}} wissel je tussen de twee, dus elk woord kan op beide manieren.

Neem een plat object, een SVG of een tekst. Ook een lijn die niet gesloten is werkt: een SVG zonder vulling, of een schets waarin {{ui:sketch.strokeOn}} aanstaat. {{ui:lightLetters.way}} bepaalt of de goot de rand van de vorm volgt of het midden van de lijnen.

- **{{ui:lightLetters.tubeSize}}** en **{{ui:lightLetters.proud}}:** een slang van 12 mm hoog die 4 mm uitsteekt, zit 8 mm diep in zijn goot.
- **{{ui:lightLetters.bend}}** en **{{ui:lightLetters.corners}}:** een slang die te krap wordt gebogen, knikt en blijft daar donker. De goot wordt voor hem afgerond, of de slang wordt in de hoek doorgeknipt. Waar dat niet helpt is het beeld rood, en de opmerking eronder noemt de maat vanaf waar de slang past.
- **{{ui:lightLetters.endRoom}}** en **{{ui:lightLetters.cutStep}}:** het venster noemt de stukken die je moet knippen, letter voor letter. Een slang heeft geen vertakkingen: waar lijnen samenkomen loopt het ene stuk door en eindigt het andere ernaast.
- **{{ui:lightLetters.tubeClearance}}** en **{{ui:lightLetters.grip}}:** print eerst een kort stuk en probeer het met jouw slang; ze verschillen een paar tienden van een millimeter.

Elk stuk heeft eigen draden nodig. Ze gaan door de gaten aan de uiteinden naar achteren en worden achter het bord verbonden. Koop eerst de slang: in de beschrijving staan de maat, de buigstraal en waar je hem kunt knippen.

## Tekst op een cirkelboog

Moet de belettering niet recht lopen, maar de rand van een munt, een deksel of een ring volgen? Daarvoor is er de instelling {{ui:prop.textCurved}}.

![Tekst volgt een cirkel. Alle letters staan op één gemeenschappelijke lijn.](shot:curved-text)

Zodra je die aanzet, loopt de tekst langs de cirkel. Alle letters staan op dezelfde basislijn, net zo gelijkmatig als bij gewone tekst. Er zijn vijf instellingen:

- **{{ui:prop.textRadius}}** (5 tot 5000 mm): De straal van de cirkel waarover de basislijn van de letters loopt. De letters blijven op hun plek staan; alleen hun buiging verandert. De schuifregelaar gaat tot 500 mm; grotere waarden typ je in het veld.
- **{{ui:prop.textLetterWidth}}** (25 tot 400 %): Hoe breed elke letter wordt getekend, in procent van de eigen breedte. Onder 100 worden de letters smaller, erboven breder; hun hoogte blijft, en de boog die ze innemen groeit of krimpt mee. Bijvoorbeeld voor een hoge, smalle tekst op een munt. Bij rechte tekst doet {{ui:prop.textStretch}} dit met het kader.
- **{{ui:prop.textFullCircle}}:** Sluit de cirkel: de letters worden gelijkmatig over de hele cirkel verdeeld, zodat de ruimte tussen de laatste en de eerste letter even groot is als tussen de andere. Bijvoorbeeld voor een datumring ("1 2 3 … 31"), een wijzerplaat of een schaalverdeling. Heeft de tekst spaties, dan staat er ook bij de naad een spatie. De naad ligt tegenover het midden van de tekst; draai de tekst om hem te verplaatsen. De letters houden hun grootte, alleen een tekst die te lang is voor de cirkel wordt kleiner. Zonder deze instelling neemt een tekst hoogstens 84 % van de cirkel in. Niet bij {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Verplaatst de tekst van de bovenkant van de cirkel naar de onderkant. De letters wijzen dan met hun kop naar het middelpunt.
- **{{ui:prop.textFlipped}}:** Draait alleen de letters om, zodat je ze van de andere kant kunt lezen. De tekst blijft op zijn plaats op de cirkel.

Zolang de tekst is geselecteerd, toont een dunne blauwe cirkel de cirkel waarop de basislijn loopt, met een klein kruisje in het midden. Dat helpt om de tekst op een rond voorwerp te centreren en een passende straal te vinden. Hij volgt de straal en is alleen een hulp voor het oog, nooit deel van het model.

**Het kader past om de letters.** Grootte en midden zijn die van de tekst, dus maten, grepen, uitlijnen en de controle op het bouwvolume van de printer gaan over wat er geprint wordt. Een tekst die zijn cirkel sluit ({{ui:prop.textFullCircle}}) houdt het middelpunt van de cirkel als zijn midden: gecentreerd met een cilinder of ring zit hij er concentrisch op. Trek je aan een greep, dan groeien straal en lettergrootte samen, zodat de tekst niet vervormt. Gebogen tekst uit eerder opgeslagen ontwerpen opent met dit kader; de letters blijven waar ze waren. Elke andere gebogen tekst loopt rond een schijf of ring met {{ui:inspector.textCentreOnCircle}} in zijn instellingen: leg de tekst op het lichaam, klik, en de tekst schuift zo dat zijn cirkel op dat lichaam gecentreerd is.

> **Tip:** Bovenaan de cirkel staan de letters buiten de basislijn; met {{ui:prop.textInward}} staan ze binnen, met hun kop naar het middelpunt. Wil je dat de belettering op een schijf past, dan moeten de straal plus de lettergrootte kleiner zijn dan de straal van de schijf.

## Tekst op eigen curve

Moet de tekst een golf of de omtrek van een onderdeel volgen in plaats van een cirkel? Zet {{ui:prop.textPath}} aan in de instellingen van de tekst. De tekst volgt eerst een zachte golf. Klik op {{ui:inspector.editTextPath}} of dubbelklik op de tekst en de lijn opent in de schetsweergave, met de andere lichamen eromheen. Teken hem zoals je wilt, met rechte lijnen, bogen of curven, en rond de schets af.

![Een tekst die zijn eigen golflijn volgt, van boven gezien, met de schakelaar Op eigen curve aangezet in de instellingen.](shot:text-path)

- Het moet één enkele lijn zijn, open of gesloten.
- De tekst staat midden op de lijn en leest van links naar rechts. Op een gesloten lijn loopt hij met de klok mee langs de buitenkant, met zijn midden bovenaan.
- **{{ui:prop.textPathUpright}}:** De letters blijven rechtop staan in plaats van met de lijn mee te hellen.
- **{{ui:prop.textPathOtherSide}}:** Zet de tekst aan de andere kant van de lijn; hij loopt dan in de tegengestelde richting.
- Een tekst die te lang is voor de lijn krijgt kleinere letters. In scherpe bochten kunnen letters elkaar raken of overlappen; een ruimere bocht of meer {{ui:prop.textSpacing}} helpt.

De lijn blijft op zijn plaats als je de woorden of de lettergrootte verandert. Hij is alleen te zien zolang de tekst geselecteerd is en hoort nooit bij het model.

## Braille

{{ui:shape.braille}} zet tekst om in verhoogde Engelse braillepunten volgens ISO 17049. Kies bij {{ui:braille.grade}} voor {{ui:braille.grade1}} (standaard, letter voor letter) of {{ui:braille.grade2}} (Engelse UEB-verkortingen, op aanvraag geladen). Typ een of meer regels in {{ui:braille.text}}; hoofdlettertekens, cijfertekens, lettertekens na cijfers en leestekens worden automatisch toegevoegd. Je kunt bij elke keuze ook rechtstreeks 6-punts Unicode-brailletekens (`U+2800`–`U+283F`, met `U+2800` als lege cel) plakken, los of gemengd met gewone tekst. 8-punts patronen (`U+2840`–`U+28FF`) en andere niet-ondersteunde tekens worden weggelaten en direct onder het veld vermeld. Tekst die al braille in ASCII-vorm (BRF) is, zoals een brailleomzetprogramma of een braillelettertype die schrijft, voer je in met {{ui:braille.gradeAscii}}: elk teken wordt één cel en er wordt niets vertaald.

![Een braillebord: de tekst als punten op een grondplaat, met tekst, graad en grondplaat in de instellingen.](shot:braille)

De puntmaten starten op de standaardwaarden van ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} en 10,0 mm {{ui:braille.lineSpacing}}. Buiten het ISO 17049-bereik verschijnt een rustige melding zonder te blokkeren, en {{ui:braille.resetIso}} zet alle vijf terug op de norm.

Met {{ui:braille.plate}} aan (standaard) staan de punten op een vlakke plaat (2 mm dik, 3 mm marge) die je als laatste stap op een model kunt plaatsen. Zet {{ui:braille.plate}} uit voor alleen de punten op het werkvlak, klaar om met een oppervlak te groeperen.

Om de braillenorm te beschermen rekken de formaatgrepen de punten nooit uit: met {{ui:braille.plate}} aan verandert het slepen of typen van breedte of diepte alleen de plaat langs die as (nooit kleiner dan het puntenraster, met de punten gecentreerd) en verandert de hoogtegreep alleen {{ui:braille.plateThickness}}. Bij het aanpassen van {{ui:braille.text}} blijft een eigen plaatafmeting behouden zolang de punten passen en groeit ze zo nodig mee; het wijzigen van {{ui:braille.margin}} herstelt weer een gelijke rand aan alle vier de zijden. Met {{ui:braille.plate}} uit worden geen formaatgrepen getoond. Tot 1200 punten is het lichaam een exacte CAD-solid met bolvormige koepels, zodat STEP-export en randgereedschappen er rechtstreeks op werken.

> **Tip:** Print met een 0,4 mm-nozzle en leg de plaat vlak met de punten omhoog op het printbed voor de mooiste en best voelbare koepels.
