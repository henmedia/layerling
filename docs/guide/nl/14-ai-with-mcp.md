---
title: Bouwen met een AI (MCP)
summary: Hoe een AI-assistent zoals Claude of Codex in je geopende editor vormen maakt en wijzigt, ze groepeert en afbeeldingen van de weergave maakt.
---

layerling heeft een MCP-server aan boord. MCP is een standaard waarmee een AI-assistent gereedschappen in andere programma's kan gebruiken. Daarmee ziet een AI-client zoals Claude of Codex een geopend editortabblad en werkt erin: hij maakt vormen, wijzigt maten, groepeert, snijdt, rondt randen af, leest de scène uit en maakt afbeeldingen van de weergave. Jij beschrijft het onderdeel, de AI bouwt het, jij kijkt mee en kunt op elk moment ingrijpen.

De brug tussen AI-client en editor draait **lokaal op je computer**. Houd er wel rekening mee: wat de AI leest, dus de scène en de afbeeldingen van de weergave, gaat naar de aanbieder van je AI-client, net als alle andere invoer daar.

> **Belangrijk:** De MCP-brug zit in de ontwikkelserver die je zelf op je computer start. Op layerling.com en in installaties met statische hosting staat hij uit. Een kopie die je zelf host, zoals de Docker-image op een NAS, kan hem aanzetten met een toegangstoken; zie "Een kopie op een NAS of server" hieronder.

> **Het makkelijkst: vraag het je AI.** Geef je AI-assistent het adres van dit project, `https://github.com/henmedia/layerling`, en schrijf: "Ik wil met jou 3D-modellen bouwen in layerling via de MCP-server. Zet alsjeblieft alles op mijn computer klaar." De AI downloadt en installeert layerling, verbindt zichzelf met de MCP-server en zegt het als alles klaar is. Daarvoor heb je een AI nodig die op je computer kan werken, zoals het tabblad Code van de Claude-app, Claude Code, Codex, Antigravity of Grok Build; een chat in de browser kan niets installeren. Lukt het niet, volg dan de stappen hieronder.

## Stap voor stap voor beginners

Je hoeft hiervoor niets van programmeren te weten.

**Of doe het zelf, op Windows met de Claude-app, in vijf stappen:**

**1. layerling installeren.** Open het Startmenu, typ `PowerShell` en open Windows PowerShell. Kopieer deze regel, plak hem met een rechtermuisklik in het venster en druk op Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

De regel installeert wat layerling nodig heeft, downloadt layerling naar de map `layerling` in je gebruikersmap (`C:\Users\<je naam>\layerling`) en opent het in je browser. De eerste keer duurt dat een paar minuten.

![Windows PowerShell met de geplakte regel. Druk op Enter en het begint.](still:ai-quickstart-powershell)

**2. layerling laten draaien.** layerling draait zolang het PowerShell-venster open blijft, en de AI kan alleen bouwen terwijl het draait. De volgende keer dubbelklik je in plaats daarvan op "Start layerling" op je bureaublad.

**3. De Claude-app installeren.** Installeer de Claude-app voor Windows en meld je aan. Het tabblad Code uit de volgende stap hoort bij de betaalde Claude-abonnementen.

**4. De map layerling openen in het tabblad Code.** Ga in de Claude-app bovenaan naar Code en kies de map `layerling` in je gebruikersmap als werkmap. layerling brengt al alles mee wat Claude nodig heeft om zijn gereedschappen te vinden. Vraagt Claude of hij de MCP-server "layerling" van deze map mag gebruiken, sta het dan toe.

**5. Claude zeggen wat hij moet bouwen.** Bijvoorbeeld: "Gebruik de layerling-gereedschappen en bouw een ronde doos, 60 mm doorsnede en 40 mm hoog, met een wand van 2,5 mm." Is er geen editor open, dan opent Claude er een in je browser, bouwt de doos daar stap voor stap en maakt afbeeldingen om zijn werk te controleren. Jij kijkt mee en kunt op elk moment zelf iets veranderen.

**Op een Mac** gaat het net zo, met deze wijzigingen. Open in stap 1 de app Terminal (druk op Cmd+spatie, typ `Terminal` en druk op Enter), plak deze regel en druk op Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Ontbreekt Git of Node.js, dan zegt het script wat je moet installeren (macOS biedt Git aan in een venster, Node.js is een installatieprogramma op nodejs.org); voer daarna dezelfde regel nog een keer uit. In stap 2 heet de snelkoppeling op je bureaublad ook "Start layerling". Installeer in stap 3 de Claude-app voor Mac.

> **Tip:** Werkt iets niet, vertel Claude dan wat je ziet. Hij kan de fout lezen en lost hem meestal zelf op. Gebeurt er niets in de editor, controleer dan eerst of layerling nog draait (stap 2).

## Instellen

Probeer eerst de makkelijkste weg bovenaan dit hoofdstuk: geef je AI het adres van het project en laat hem alles klaarzetten. De stappen hieronder zijn om het met de hand te doen, of voor als dat niet lukt.

1. Haal layerling op van [GitHub](https://github.com/henmedia/layerling) en start het in de projectmap met `npm run dev`. Node.js moet geïnstalleerd zijn. Op Windows regelt de snelstartregel in de README dat.
2. Open een editortabblad, bijvoorbeeld `http://127.0.0.1:3000/?editor=1`. Dat kun je aan de AI overlaten: als er geen editor open is, start het eerste gereedschap dat er een nodig heeft je browser met een editor en wacht tot die verbonden is. Dat werkt voor een layerling op je eigen computer; bij een kopie op een NAS of server moet je de editor zelf openen. Zet `LAYERLING_MCP_OPEN_EDITOR=0` voor de MCP-server om dit uit te schakelen.
3. Verbind je AI-client met de MCP-server. De client start die zelf met `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Niets te installeren: het project brengt een `.mcp.json` mee die de server registreert, en de skill onder `.claude/skills/layerling-mcp-skill`. Open de layerling-map in Claude Code en vraag bijvoorbeeld: "Gebruik de layerling-MCP-tools om mijn geopende editors op te sommen en de scène te bekijken."

### Claude Desktop

Claude Desktop leest geen projectbestanden. Voer de server in zijn eigen configuratie in. Gebruik als sjabloon `docs/mcp/claude-desktop-config.example.json` in het project en vervang het scriptpad door het absolute pad op je computer. Start Claude Desktop daarna opnieuw.

### Codex

Kopieer de skill uit `docs/skills/layerling-mcp-skill` naar je map met Codex-skills, voer de server in je Codex-configuratie in met behulp van `docs/mcp/codex-config.example.toml`, en start Codex opnieuw.

### Antigravity

Google Antigravity (de app, en `agy` op de opdrachtregel) vindt de skill in de projectmap onder `.agents/skills/layerling-mcp-skill` vanzelf. De server zet je in de globale configuratie van Antigravity, `~/.gemini/config/mcp_config.json` (in de app onder Customizations › Installed › MCP Servers), met `docs/mcp/antigravity-config.example.json` als sjabloon en het absolute pad naar het script op je computer; een serverbestand in de projectmap leest Antigravity niet. Begin daarna een nieuw gesprek en herstart Antigravity als de gereedschappen niet verschijnen. Gemini CLI werkt sinds juni 2026 niet meer met persoonlijke Google-accounts; Antigravity vervangt het.

### Grok Build

Grok Build, het opdrachtregelprogramma van xAI (`grok`), leest ook de `.mcp.json` van het project: start het in de layerling-map en de server is er. Ergens anders voeg je hem toe met `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, met het volledige pad op je computer. De Grok-chat op de website, in de app of op X kan dat niet, omdat die niets op je computer kan starten. Zelf hebben we Grok Build nog niet geprobeerd.

De uitgebreide instructies voor elke client staan in de [README op GitHub](https://github.com/henmedia/layerling/blob/main/README.nl.md#layerling-mcp-skill).

## Een kopie op een NAS of server

Een kopie die je zelf host, kan een AI-client via het netwerk zijn geopende editors laten besturen. Standaard staat dat uit, omdat wie de brug kan besturen de geopende ontwerpen kan lezen en wijzigen. Zet op de server `LAYERLING_MCP_REMOTE` op `true` en `LAYERLING_MCP_TOKEN` op een geheim van minstens 16 tekens (voor de Docker-image in `environment:` van het compose-bestand; opnieuw bouwen is niet nodig). Open een editortabblad van die kopie en laat het open, en geef de MCP-client het adres en hetzelfde token: `LAYERLING_URL=http://nas:3000` en `LAYERLING_MCP_TOKEN=<the token>`.

Alleen een client met het token kan de editors opsommen of besturen. De editorpagina's hebben er geen nodig, maar ze tellen alleen mee onder een adres of naam die alleen je eigen netwerk kan gebruiken (een IP-adres, een naam zonder punt, of een die eindigt op `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` of `.localhost`); een echt domein achter een reverse proxy zet je in `LAYERLING_MCP_ALLOWED_HOSTS`. Gebruik het op een netwerk dat je vertrouwt, en HTTPS daarbuiten. De README heeft de details.

## Wat de AI kan

De AI werkt met dezelfde functies als jij, via dezelfde weg als jouw bediening in de editor. Nieuwe functies van layerling krijgen meteen hun MCP-actie. De gereedschappen:

| Gereedschap | Wat het doet |
| --- | --- |
| `layerling_list_editors` | somt de geopende editortabbladen op |
| `layerling_rename_project` | geeft het project een naam, zoals het potlood naast de projectnaam |
| `layerling_open_editor` | opent een nieuw editortabblad in je standaardbrowser en wacht tot het verbonden is (alleen op je eigen computer) |
| `layerling_read_scene` | leest scène, selectie, eenheden en de exacte maten van alle objecten |
| `layerling_list_objects` | somt alle objecten op met maten, positie, rotatie en id |
| `layerling_select_objects` | selecteert objecten |
| `layerling_hide_others` | verbergt alles behalve de selectie of de opgegeven objecten, in één ongedaan-stap |
| `layerling_delete_objects` | verwijdert objecten |
| `layerling_move_object` | verplaatst een object naar een andere plek in de objectenlijst |
| `layerling_shape_settings` | geeft de instellingen van een of meer soorten vormen, met eenheden en grenzen; de AI zoekt ze op voordat hij ze instelt |
| `layerling_create_shape` | maakt een vorm: blok, cilinder, tekst (ook gebogen), schroefdraad, tandwiel, schetslichaam en alle andere. Met `wheelCompanion` komt een band met de velg die erbij past, of een velg met zijn band. |
| `layerling_import_file` | importeert een bestand zoals het importvenster dat doet, een gekleurde OBJ of 3MF als één lichaam per kleur, een 3MF met meerdere objecten als één lichaam per object, een lichaam dat pas met al zijn kleuren samen gesloten is als één beschilderd lichaam |
| `layerling_add_font` | voegt een eigen lettertype voor tekst toe uit een TrueType-, OpenType- of WOFF-bestand; het blijft in de browser, een ontwerp bewaart alleen A tot Z, a tot z en de andere letters die het gebruikt |
| `layerling_list_fonts` | somt de ingebouwde en de eigen lettertypen op, met id en naam |
| `layerling_import_mesh` | brengt een driehoeksmesh in het ontwerp |
| `layerling_update_object` | wijzigt maten, positie, kleur, naam, lichaam of gat en al het andere wat de vorm bepaalt, de letterrand van een tekst inbegrepen; de map in de objectlijst |
| `layerling_align_objects` | lijnt objecten ten opzichte van elkaar uit |
| `layerling_scale_objects` | schaalt objecten met een percentage, samen of elk op zijn plek, of naar een modelschaal zoals 1:87 |
| `layerling_lay_flat` | legt een object met één vlak op de plaat |
| `layerling_place_on_face` | zet objecten neer op een vlak van een ander, ook op schuine, zoals de C-toets |
| `layerling_perforate_face` | snijdt een gatenpatroon in een plat vlak of rond de wand van een cilinder, buis of boring; de gaten blijven gaten, gegroepeerd met het lichaam |
| `layerling_thread_insert` | maakt het gat voor een inzetbare schroefdraadbus die met warmte wordt ingedrukt (M2 tot M8, 1/4-20 of een eigen maat) in een plat vlak of de buitenwand van een cilinder of buis, nadat is gecontroleerd of de wand naast het gat en de diepte erachter genoeg zijn; het gat blijft een gat, gegroepeerd met het lichaam; `spots` maakt er meerdere tegelijk, op een rij, in een cirkel, langs de rand, in de hoeken of rond een wand, en hetzelfde aan een andere kant |
| `layerling_magnet_pocket` | maakt een kamer voor een ronde magneet (2 × 1 tot 12 × 3 mm of eigen maat) met een smaller lijmputje eronder in een plat vlak of de buitenwand van een cilinder of buis, na dezelfde controle, en dezelfde kamer ertegenover in het deel dat daar aanligt; elk blijft een gat, gegroepeerd met zijn deel; `spots` maakt er meerdere tegelijk, zoals bij de draadinzet |
| `layerling_drilling_jig` | maakt een geprinte boormal voor een vlak: geleidegaten op plekken die je zelf bepaalt of op de ronde gaten die het vlak heeft, voor M2 tot M8, inch- en houtschroeven of een eigen boor, met aanslagen, een pen of een kraag die hem op zijn plek leggen, en desgewenst ruimte voor stalen boorbussen; op een ronde wand een zadel of een huls. Het lichaam verandert niet |
| `layerling_sweep_sketch` | trekt een rechthoekige of ronde dwarsdoorsnede langs een pad van punten als één exact lichaam; een gesloten pad geeft een ring |
| `layerling_push_face` | trekt een plat vlak naar buiten of snijdt er een kamer in, of meerdere vlakken van één lichaam tegelijk (`targetFaces`), met inspringing vanaf de rand en hoekradius; het nieuwe deel is een schetslichaam, gegroepeerd met het lichaam, of een eigen los lichaam met `separate` |
| `layerling_paint` | beschildert delen van een lichaam in eigen kleuren om in meerdere kleuren te printen (Beschilderen): een vlak vullen tot aan de scherpe randen, een ronde vlek, een penseelstreek langs een pad, een horizontale band op een hoogte, een lasso in een vlakke weergave of kleine losse vlekjes opvullen; gummen, alles verwijderen; met het lichaam opgeslagen en in een 3MF als beschilderde vlakken geschreven; één kleur overal door een andere vervangen; de randen tussen de kleuren gladmaken, en een streek naar de andere kant van het lichaam spiegelen |
| `layerling_support_rib` | zet een dunne steunrib onder het onderste vlak van een onderdeel dat schuin op een rand wordt geprint, met bruggen van één laag hoog (Steunrib) |
| `layerling_stencil_bridges` | houdt de delen van een plaat met tekst erdoor die eruit zouden vallen vast met bruggen, gegroepeerd met de plaat, zo breed en hoog als opgegeven (Stencilbruggen) |
| `layerling_mate_faces` | brengt een vlak van het ene object tegen een vlak van een ander, vlak tegen vlak of gelijk, zet twee ronde vlakken op één as, of verplaatst een punt (of tot drie puntenparen) op doelpunten |
| `layerling_open_group` | opent een groep zodat de onderdelen een voor een kunnen worden gewijzigd, ook een groep binnen een geopende groep |
| `layerling_close_group` | sluit hem weer ("Klaar") of annuleert |
| `layerling_add_to_group` | legt losse objecten in een groep zonder die te openen |
| `layerling_take_out_of_group` | haalt één deel uit een groep zonder die te openen |
| `layerling_group_objects` | groepeert objecten |
| `layerling_ungroup_objects` | heft groepen op |
| `layerling_boolean_cut` | snijdt lichamen met gaten |
| `layerling_intersect_objects` | houdt alleen over wat de objecten gemeen hebben (doorsnijding) |
| `layerling_hull_objects` | verpakt de objecten in één bol lichaam, alsof ze gekrompen zijn in folie (omhulsel) |
| `layerling_blend_objects` | laat de objecten zacht in elkaar overlopen, met een ronde opvulling ertussen (Samensmelten) |
| `layerling_make_adapter` | maakt een adapter tussen twee lichamen: een nieuw lichaam van het uiteinde van het ene naar dat van het andere, massief of met een doorgang (Adapter) |
| `layerling_cookie_cutter` | maakt een uitsteekvorm van de objecten: een wand met snijrand en een rand rond de gespiegelde omtrek (Koekjesvormer); of een open uitsteker met losse stempelplaat en handvat (`stamp: true`) |
| `layerling_flexi_joints` | snijdt een plat lichaam in schakels met ter plekke geprinte scharnieren die zijwaarts bewegen of op en neer klappen (Flexi-scharnieren) |
| `layerling_jigsaw_puzzle` | snijdt een plat lichaam met een willekeurige omtrek in puzzelstukjes, met zijn kleuren en verhoogde delen, desgewenst met een bak en nummers op de achterkant (Legpuzzel) |
| `layerling_make_lid` | maakt een deksel voor een lichaam dat bovenaan open is: ingedrukt, eroverheen of plat, met de gekozen passing en desgewenst magneten (Deksel) |
| `layerling_make_mold` | maakt een gietmal of stans van een origineel: een tweedelige mal om in te gieten (ook in vier delen, gegoten door de naad, met een lontgat), een siliconen gietkist, een dunne siliconen huidmal met steunkap, een kernmal voor een pot, twee bakken om malhelften in te gieten, een gipsmal in delen voor gietklei met geprinte bakken om ze in te gieten, een open mal, of een stempel en matrijs voor dun materiaal; antwoordt met wat je moet mengen (Gietmal & stans) |
| `layerling_bar_between_points` | maakt een staaf tussen twee punten, een cilinder met een diameter en een lengte waarmee hij voorbij elk punt doorloopt (Staaf langs een meting) |
| `layerling_make_cable_channel` | legt een rond kanaal voor een kabel door een lichaam van een ingang naar een uitgang en vindt zelf de weg met zachte bochten (Kabelkanaal) |
| `layerling_loft_sketches` | verbindt 2 tot 12 schetslichamen tot een overgang, recht van omtrek naar omtrek of glad door allemaal (Schetsen verbinden) |
| `layerling_separate_parts` | splitst een vorm in zijn losse delen, een schetslichaam in één lichaam per omtrek |
| `layerling_split_objects` | snijdt lichamen of gaten met een vlak in tweeën |
| `layerling_list_edges` | somt de echte CAD-randen van een object op |
| `layerling_apply_edge_treatment` | schuint gekozen randen af of rondt ze af |
| `layerling_change_edge_treatment` | geeft een bestaande afschuining of afronding een andere maat; de nieuwere worden opnieuw aangebracht |
| `layerling_add_moulding` | legt een kroonlijst, plint of raamlijst langs gekozen randen, als eigen lichaam |
| `layerling_hollow_object` | holt een lichaam uit met een gelijkmatige wand |
| `layerling_cut_out` | snijdt een of meer lichamen uit een ander zodat ze passen: de onderdelen blijven (`partId` of `partIds`), met de speling vergrote kopieën worden van het andere lichaam afgetrokken; met `keepBoth` (voor één onderdeel) is het onderdeel een snijvorm en wordt het lichaam op zijn plek in twee stukken gesneden; `removeLoose` verwijdert ook losse stukken die in een holle snijvorm achterblijven |
| `layerling_punch` | ponst de omtrek van een lichaam, gezien langs x, y of z, helemaal door een ander of `depth` mm diep; de stempel blijft en hoeft het niet te raken; bij doorlopend stansen verwijdert `removeLoose` losse kernen binnen een holle omtrek |
| `layerling_break_bricks` | breekt een muur van losse stenen open waar een ander lichaam eroverheen staat, tot een ruïne |
| `layerling_offset_object` | verschuift alle vlakken van een lichaam voor de speling van een pasvorm: vergroot of verkleint het, of voegt de vergrote kopie als gat toe, of verschuift alleen de zijkanten |
| `layerling_list_faces` | somt de vlakken van een exact lichaam op |
| `layerling_delete_faces` | verwijdert vlakken en sluit de opening |
| `layerling_array_objects` | vermenigvuldigt in een rij, een raster of op een cirkel |
| `layerling_bundle_objects` | bundelt objecten zoals Ctrl+B: ze bewegen samen, houden hun kleur en soort en gaan bij een export apart mee |
| `layerling_layer_text` | maakt van een tekst een stapel lagen voor een meerkleurenprint (letters, bredere randen, een plaat zonder gaten) of bouwt een stapel opnieuw op, met een sleutelringgat, de hoeken per laag en een afgeronde of afgeschuinde letterrand; met een namenlijst één label per naam; `flush` laat de lagen in de onderste zakken zodat alle kleuren op één vlak oppervlak eindigen (true, false of een diepte van 0,2 tot 5 mm) |
| `layerling_text_block` | maakt een tekstblok: een tekst wordt de eerste van meerdere regels, elk een eigen tekst onder de vorige, links, gecentreerd of rechts uitgelijnd, elke regel even groot of kleiner |
| `layerling_layer_icon` | maakt van een SVG-pictogram (de tekst van het bestand, of een geëxtrudeerd schetslichaam) een gelaagd pictogramlabel voor een meerkleurenprint - het pictogram, bredere randen, een plaat zonder gaten - of bouwt er een opnieuw op met een nieuwe breedte of nieuwe lagen; met een aantal vult het de plaat met kopieën; `flush` laat de lagen in de onderste zakken zodat alle kleuren op één vlak oppervlak eindigen (true, false of een diepte van 0,2 tot 5 mm) |
| `layerling_create_qr_code` | maakt van een tekst of webadres een QR-code, zoals {{ui:shape.qrCode}} in de vormenbibliotheek - alleen de code, verhoogd op een plaat of gegraveerd, met foutcorrectie, breedte, hoogte, stille zone en desgewenst als gat; waarschuwt als een module kleiner wordt dan 0,8 mm |
| `layerling_create_light_letters` | maakt de onderdelen van een verlichte tekst, zoals {{ui:shape.lightLetters}} in de vormenbibliotheek - van een tekst in elk lettertype, een SVG-tekening of de omtrek van een lichaam, met letterhoogte, diepte, deksel, ledstrip, kabelopeningen, gaten om op te hangen en een lat of plaat; zegt welke letters te smal zijn voor de strip en vanaf welke hoogte hij past, en maakt bestaande lichtletters opnieuw als het hun id krijgt; met `form` "channel" maakt het in plaats daarvan open goten voor een ledslang en noemt het de stukken die je moet knippen |
| `layerling_create_tool_insert` | maakt een inleg met uitsparingen die op gereedschap passen, zoals {{ui:shape.toolInsert}} in de vormenbibliotheek - uit een foto van het gereedschap op een vel papier (A4, Letter en andere formaten, of met opgegeven hoeken van het vel) of uit een SVG-tekening, met de ruimte rond het gereedschap, diepte van de uitsparingen, bodem, greepuitsparingen, en als blok voor een kist of lade of als Gridfinity-bak |
| `layerling_create_sbc_board` | plaatst een SBC-bord op ware grootte, zoals {{ui:shape.sbcBoard}} in de vormenbibliotheek - 27 borden waaronder Raspberry Pi, Pico, Arduino, ESP32 en BIGTREETECH Pi, met gaten en aansluitingen, de speling rond de randaansluitingen, de positie en als gat voor een behuizing |
| `layerling_create_fan` | plaatst een ventilator op ware grootte, zoals {{ui:shape.fan}} in de vormenbibliotheek - 16 radiaal- en axiaalventilatoren (zoals de 5015-radiaalventilator of de 30 x 10 axiaalventilator); inlaat, uitlaat en schroefgaten kunnen naar buiten reiken om door een wand te snijden |
| `layerling_create_stepper_motor` | plaatst een stappenmotor op ware grootte, zoals {{ui:shape.stepperMotor}} in de vormenbibliotheek - NEMA 17 met een motorhuis van 20, 34, 40, 48 of 60 mm lang; de centreerkraag, schroefgaten en connector kunnen naar buiten reiken om door een wand te snijden |
| `layerling_create_linear_rail` | plaatst een lineaire rail op ware grootte, zoals {{ui:shape.linearRail}} in de vormenbibliotheek - MGN9 of MGN12, 50 tot 1500 mm lang; als gat snijdt hij zijn plek en zijn schroefgaten uit |
| `layerling_create_linear_carriage` | plaatst de wagen van zo'n rail - MGN9C, MGN9H, MGN12C of MGN12H; met `rail` zit hij op die rail en schuift hij erlangs |
| `layerling_create_folding_handle` | plaatst een klapgreep, zoals {{ui:shape.foldingHandle}} in de vormenbibliotheek: kant-en-klaar geprint met lagers en pennen, op een vlak of verzonken in een eigen bak |
| `layerling_create_french_cleat` | plaatst een French cleat, zoals {{ui:shape.frenchCleat}} in de vormenbibliotheek: een lat voor de muur, een voor het voorwerp of allebei, met een schuine kant en verzonken schroefgaten |
| `layerling_create_energy_chain` | plaatst een kabelrups, zoals {{ui:shape.energyChain}} in de vormenbibliotheek: de schakels in een spiraal uit één stuk geprint, 10 × 15 of 15 × 20, desgewenst met eindstukken en deurtjes |
| `layerling_create_drawer_cabinet` | plaatst een ladekastje, zoals {{ui:shape.drawerCabinet}} in de vormenbibliotheek: platte wanden die in elkaar schuiven en een passende lade, of alles in elkaar gezet om te bekijken |
| `layerling_reference_image` | voegt een referentieafbeelding toe uit een afbeelding, zoals {{ui:import.referenceImage}}, of verplaatst, draait, kalibreert (twee punten van de afbeelding en hun werkelijke afstand), vervaagt of vergrendelt er een - een hulpmiddel dat nooit wordt geëxporteerd of geprint; `trace` maakt van het donkere of lichte deel een schetslichaam dat erop staat; met `paint` schildert ze de afbeelding op de lichamen |
| `layerling_measure_section` | meet op een doorsnedevlak tussen twee punten die op de contour snappen - wanddikte, spleten, passingen |
| `layerling_show_overhangs` | zet de overhangarcering aan of uit, stelt de hoek in en meldt per lichaam het oppervlak dat support nodig zou hebben |
| `layerling_estimate_print` | schat volume, gewicht en filament voor de selectie of het hele ontwerp: voor een massief lichaam en als grove schatting met wanden en infill zoals in het exportvenster |
| `layerling_check_clearance` | controleert vóór het printen welke onderdelen overlappen, elkaar raken of dichter bij elkaar komen dan een minimale speling (Speling controleren), ook de losse delen van één object, en hoeveel ruimte een gesloten deksel opzij heeft |
| `layerling_fit_piece` | snijdt de plek waar twee onderdelen in elkaar gaan uit allebei, als twee kleine stukken om eerst te printen (Proefstuk maken) |
| `layerling_printer_play` | leest, zet of wist de speling van de printer ({{ui:workspace.printerPlay}} in de instellingen) en legt de pastest neer die hem meet |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | controleert vóór het printen wat er mis zou gaan: te dunne wanden voor de nozzle, zwevende delen, weinig houvast op de plaat, overhangen en open meshes (Print controleren) |
| `layerling_check_layers` | snijdt de print in lagen en geeft per laag wat er mis zou gaan: overhangen, plekken zonder steun, bruggen, dunne wanden, kleine eilanden, een deel in het bed (Printanalyse) |
| `layerling_final_check` | de laatste stap voordat de AI een ontwerp af noemt: voert de drie controles (speling, print, lagen) uit op elk zichtbaar object, vergelijkt de maten die je vroeg en geeft aan wat er mis is, wat jij moet beslissen en wat niet gecontroleerd is |
| `layerling_split_bolt` | deelt een schroef of draadeind in de lengte door de as en legt beide helften op hun snijvlak om te printen, desgewenst met centreerpennen |
| `layerling_add_reference_points` | markeert referentiepunten - op het midden, de hoeken of de randmiddens van objecten, of op exacte posities - waarop vormen snappen |
| `layerling_list_reference_points` | somt de referentiepunten op met hun id's en posities |
| `layerling_remove_reference_points` | verwijdert referentiepunten op id, of allemaal |
| `layerling_add_guide_lines` | plaatst gestippelde hulplijnen parallel aan randen van het bovenvlak (met afstand in mm) of tussen exacte coördinaten, waarop vormen vastklikken |
| `layerling_list_guide_lines` | geeft een lijst van de hulplijnen met hun id en eindpunten |
| `layerling_remove_guide_lines` | verwijdert hulplijnen op id of allemaal tegelijk |
| `layerling_list_notes` | leest de notities van de gebruiker met hun tekst, het lichaam waaraan elke vastzit en of het een verzoek aan de AI is |
| `layerling_wait_for_notes` | wacht tot je bij een notitie {{ui:note.forAi}} aanvinkt en geeft het verzoek meteen door |
| `layerling_add_note` | zet een notitie op het model, vast aan een object of los op het bouwplaat |
| `layerling_update_note` | wijzigt een notitie of beantwoordt haar; een antwoord sluit het verzoek |
| `layerling_remove_notes` | verwijdert notities op id |
| `layerling_inspect_errors` | toont de laatste melding en de laatste fout, plus de meldingen en fouten van de sessie |
| `layerling_wrap_around_cylinder` | wikkelt een plat liggend lichaam, bijvoorbeeld een SVG of tekst, om een cilinder, naar buiten of naar binnen als gravure; met `ids` meerdere lichamen samen om één as |
| `layerling_take_rotation_as_zero` | neemt de huidige stand van een gedraaid net als 0: het lichaam blijft staan, zijn hoeken zijn 0; een gewone groep wordt opnieuw gegroepeerd waar hij staat, de delen houden hun maten; met `point` en `normal` van een plat vlak lijnt het in plaats daarvan het kader op dat vlak uit zonder het lichaam te verplaatsen (ook bij 0°) |
| `layerling_texture_surface` | brengt een oppervlaktestructuur aan op een lichaam: groeven, kartel, honingraat of noppen, voor grip of voor het oog, en wijzigt of verwijdert die later |
| `layerling_simplify_mesh` | verlaagt het aantal driehoeken van een geïmporteerde mesh, tot een deel in procenten of tot een aantal driehoeken |
| `layerling_make_exact` | maakt van een geïmporteerde mesh een exact CAD-lichaam: vlakken, cilinders, kegels, bollen en tori worden echte vlakken, zodat randen netjes afronden en STEP ze draagt |
| `layerling_save_custom_shape` | bewaart lichamen als eigen vorm, op de server of in de browser, om ze in andere ontwerpen in te voegen |
| `layerling_new_design_from_selection` | maakt een nieuw ontwerp met alleen de geselecteerde lichamen (of `ids`), met behoud van de huidige weergave; optioneel `remove: true` verwijdert de gekopieerde lichamen na het opslaan in één stap voor ongedaan maken uit het geopende ontwerp |
| `layerling_list_custom_shapes` | somt de eigen vormen op de server en in de browser op |
| `layerling_insert_custom_shape` | voegt een eigen vorm in het geopende ontwerp in, desgewenst op een plek x/z |
| `layerling_delete_custom_shape` | verwijdert een eigen vorm; ingevoegde lichamen blijven staan |
| `layerling_show_workplane` | verbergt en toont de plaat met zijn raster, bijvoorbeeld voor een afbeelding van de onderkant (alleen de weergave) |
| `layerling_focus_mode` | zet de focusmodus aan en uit: verbergt de titelregel en de voettekst voor meer ruimte (alleen het kader van de editor) |
| `layerling_view_mode` | zet het voorbeeld (balken en panelen weg, werkvlak blijft) of de presentatie (alleen het model, volledig scherm) aan en uit; slaat één omwenteling op als video of bewegende GIF; geeft de presentatie een eigen achtergrond; toont een tekst naast het model; trekt de delen uit elkaar |
| `layerling_detail_level` | leest of zet het detailniveau van de editor of de schets: hoeveel hulpmiddelen rond het model worden getekend (alleen de weergave) |
| `layerling_set_section_view` | snijdt de weergave open langs een vlak om naar binnen te kijken (alleen de weergave, er wordt niets doorgesneden) |
| `layerling_measurements` | toont of verbergt de metingen van het meetlint en somt ze op met hun lengtes, en verbergt of toont de maten rond de selectie zoals [[Q]], en typt een lengte voor een ervan, die het lichaam aan het uiteinde verschuift zoals een klik op het getal |
| `layerling_measure_angle` | meet een hoek zoals de gradenboog: in het hoekpunt van drie punten, tussen twee platte vlakken of van een lijn ten opzichte van de assen, en toont hem in de weergave |
| `layerling_saved_view` | slaat de huidige weergave op onder de toets 7, 8, 9 of 0 en gaat ernaar terug, zoals Shift+toets en de toets (alleen de weergave); stelt ook de startweergave van nieuwe ontwerpen in; met frame zoomt hij zo dat de opgegeven objecten, of alle zichtbare, de weergave vullen, zoals F |
| `layerling_build_plates` | toont, voegt toe, benoemt, ordent en verwijdert de bouwplaten, zet objecten op een plaat en verdeelt ze over de platen, zoals de platenbalk |
| `layerling_clear_history` | verwijdert definitief elke stap voor ongedaan maken, zoals de knop "Geschiedenis verwijderen" van de geschiedenisweergave; vereist `confirm: true` |
| `layerling_delete_history_steps` | verwijdert losse toestanden van de geschiedenis definitief, nooit de huidige, zoals de prullenbak naast een stap in de lijst van de geschiedenisweergave; vraagt `steps` en `confirm: true` |
| `layerling_list_backups` | toont de automatische back-ups (Eerdere versies) van het geopende ontwerp, of met `all: true` van alle ontwerpen in deze browser |
| `layerling_open_backup` | opent een back-up via zijn `id` als nieuw ontwerp, nooit gekoppeld aan het oorspronkelijke bestand |
| `layerling_set_history_view` | kijkt terug naar een eerdere toestand van het project, zoals de geschiedenisweergave (het echte ontwerp blijft onaangeroerd; gereedschappen die iets wijzigen geven een foutmelding tot hij gesloten is) |
| `layerling_restore_from_history` | haalt objecten (ook onderdelen in groepen) uit een eerdere toestand als kopieën terug in het ontwerp, zoals „In het ontwerp halen” in de geschiedenisweergave - één stap die ongedaan maken terugneemt |
| `layerling_export_section_svg` | geeft de contouren op een doorsnedevlak terug als SVG op 1:1, van dezelfde lichamen als de export |
| `layerling_sketch_from_section` | maakt van de omtrekken op een doorsnedevlak een schets die op de doorsnede ligt: geopend in de editor om aan te passen, of meteen gebouwd als lichaam met een opgegeven hoogte |
| `layerling_sketch_from_face` | maakt van de omtrek van een platte zijde van een object, met de gaten erin, een schets die op die zijde ligt: geopend in de editor om aan te passen, of meteen gebouwd als lichaam met een opgegeven hoogte |
| `layerling_sketch_from_outline` | maakt van de omtrek van hele objecten, recht op het huidige werkvlak gezien, een schets erop: geopend in de editor om aan te passen, of meteen gebouwd tot een lichaam van een opgegeven hoogte |
| `layerling_export_drawing` | maakt de werkplaatstekening van de "2D"-export: drie aanzichten op 1:1 op een ISO-blad met buitenmaten en een tabel van de ronde boringen, als SVG-tekst of PDF |
| `layerling_export_mesh` | schrijft het bestand van het exportvenster als STL, 3MF, OBJ, STEP, SVG (bovenaanzicht, voetafdruk, zichtbare randen of de huidige weergave als lijnen) of DXF voor lasersnijden, uit dezelfde lichamen; naar een pad op deze computer of als base64; een bestaand bestand wordt alleen met `overwrite` vervangen |
| `layerling_save_project` | slaat het hele bewerkbare ontwerp op als .lyl-bestand op een pad op de computer waarop de MCP-server draait, zonder dialoog; een bestaand bestand wordt alleen met `overwrite` vervangen, het wordt via een tijdelijk bestand geschreven, en het doel van Ctrl+S in de editor blijft zoals het was |
| `layerling_open_project` | opent een opgeslagen .lyl-bestand vanaf een pad op de computer waarop de MCP-server draait als nieuw ontwerp, zoals wanneer je het bestand zelf opent; het nieuwe ontwerp is niet aan het bestand gekoppeld, wijzigingen schrijf je terug met `layerling_save_project` op hetzelfde pad met `overwrite` |
| `layerling_list_attachments` | toont de bestanden die aan het ontwerp hangen (naam, soort, grootte), zoals het paneel Bijlagen ze toont |
| `layerling_get_attachment` | leest één bijlage, de bytes als base64, zoals Downloaden in het paneel |
| `layerling_add_attachment` | voegt een bestand toe dat als base64 wordt gegeven, met de controles van het paneel; een naam die al bestaat wordt alleen met `replace` overschreven |
| `layerling_rename_attachment` | geeft een bijlage een andere naam; de inhoud blijft |
| `layerling_remove_attachment` | verwijdert een bijlage voorgoed; vraagt `confirm: true` |
| `layerling_set_workplane` | legt het werkvlak op een zijde van een lichaam of terug op de grondplaat, en verbergt of toont het |
| `layerling_capture_image` | maakt een afbeelding van de weergave: voorkant, bovenkant, zijkant, schuin vanuit een hoek en meer |

Zo kan de AI zichzelf controleren: hij maakt iets, maakt een afbeelding, kijkt en verbetert.

## Een voorbeeld

Je zegt: "Bouw een ronde doos van 60 mm doorsnede, 40 mm hoog met een wand van 2,5 mm, bovenaan open, plus een plat deksel met 'Thee' in een boog erop." De AI maakt de cilinders, holt er één uit, zet de gebogen tekst op het deksel en maakt aan het eind afbeeldingen om te zien of het past.

> **Tip:** Geef de AI concrete maten en vertel waar het onderdeel voor is ("houder voor een staaf van 12 mm, past op een Bambu Lab A1"). Dan neemt hij verstandiger beslissingen. En kijk mee terwijl hij bouwt: je kunt op elk moment zelf ingrijpen, want het is dezelfde editor.
