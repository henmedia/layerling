---
title: Veelgestelde vragen
summary: Korte antwoorden op wat het vaakst wordt gevraagd, over opslaan, grote modellen, afrondingen, AI en printen, telkens met de weg naar de volledige uitleg.
contents: questions
---

Elk antwoord is kort en eindigt met de plek in deze handleiding die het volledig uitlegt. Het zoekveld bovenaan vindt een vraag op elk woord erin.

## Opslaan en back-ups

### Waar worden mijn ontwerpen bewaard, en is er een cloud?

In de browser op je eigen computer. Er is geen account en geen cloud, en er wordt niets geüpload; elke wijziging slaat zichzelf op. Wie layerling op een eigen server draait, kan ontwerpen daar ook in een gedeelde map bewaren.

Meer: [Waar je ontwerpen staan](chapter:files-and-saving#waar-je-ontwerpen-staan)

### Mijn ontwerpen zijn weg. Wat is er gebeurd?

Ontwerpen staan in één browser op één computer. Ze zijn weg als de browsergegevens van de pagina zijn gewist, en ze verschijnen niet in een andere browser of op een andere computer. Chrome doet dat telkens als alle vensters sluiten, ook in de geïnstalleerde app, als het is ingesteld om sitegegevens bij het sluiten te wissen; zet dat uit onder `chrome://settings/content/siteData`. Dan gaan ook het thema en de andere instellingen terug naar hun standaard. Safari op Mac, iPhone en iPad wist de gegevens van een pagina na zeven dagen zonder bezoek, tenzij layerling als app is geïnstalleerd. Heb je een back-up, dan haalt {{ui:dashboard.restoreBackup}} op de startpagina de ontwerpen terug, met hun mappen en afbeeldingen. Staat de kaart van een ontwerp er nog, maar is de inhoud weg, dan opent layerling het niet leeg, zodat er niets overheen wordt opgeslagen; haal het terug met {{ui:dashboard.restoreBackup}} of {{ui:backups.title}}. Zijn ontwerpen hun inhoud kwijt, dan noemt {{ui:dashboard.backupAll}} ze vóór de back-up, en de back-upmap blijft zoals hij is, zodat een oudere back-up die ze nog bevat niet wordt overschreven.

Meer: [Jouw ontwerpen, jouw back-up](chapter:files-and-saving#jouw-ontwerpen-jouw-back-up)

### Hoe maak ik een back-up van alles, ook vanzelf in een map?

{{ui:dashboard.backupAll}} op de startpagina pakt alle ontwerpen in één ZIP-bestand. Daarnaast bewaart layerling vanzelf eerdere versies van elk ontwerp, en in Chrome en Edge kan het elke versie als .lyl-bestand in een map schrijven die je zelf kiest. De versies in de browser verdwijnen met de browsergegevens, dus ze vervangen het ZIP-bestand of de map niet.

Meer: [Eerdere versies](chapter:files-and-saving#eerdere-versies)

### Waarom zegt de browser dat mijn back-upmap systeembestanden bevat?

De melding komt van de browser, niet van layerling, en betekent niet dat er iets mis is met je bestanden. Chrome en Edge geven de mappen Downloads, Documenten en Bureaublad zelf aan geen enkele webpagina vrij, wat er ook in staat. Maak een map daarin, bijvoorbeeld "layerling backups" in Downloads, en kies die onder {{ui:backups.folder}}. Een map op een andere schijf of gesynchroniseerd met de cloud is nog veiliger, omdat die ook een kapotte schijf overleeft.

Meer: [Eerdere versies](chapter:files-and-saving#eerdere-versies)

### Hoe maak ik op een iPhone of iPad een back-up in een map?

Op iPhone en iPad geeft {{ui:dashboard.backupAll}} het ZIP-bestand aan het deelmenu. Kies daar 'Bewaar in Bestanden' en een map, bijvoorbeeld op de iPad of in iCloud Drive. Duurt het inpakken langer, dan opent pas een tik op {{ui:status.backupShareNow}} in de melding het menu, want Safari wil daarvoor een verse tik. Sluit je het menu zonder te bewaren, dan biedt de melding {{ui:status.saveAsDownload}} aan. Als download vraagt Safari of je het bestand 'op layerling.com' wilt downloaden; bedoeld is: van layerling.com.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Bestanden uit Dropbox ontbreken in layerling op een iPad. Wat nu?

layerling ziet alleen wat de app Bestanden toont, want het bestandsvenster op een iPad is dat van het systeem. Ontbreken daar mappen of bestanden terwijl de Dropbox-app ze wel toont, open dan Dropbox op de iPad, ga naar Account → Settings → Files en kies “Convert all to classic integration”. Open daarna Bestanden en kijk nog eens naar Dropbox.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Welke back-up-ZIP's moet ik bewaren?

Elke ZIP van {{ui:dashboard.backupAll}} bevat alle ontwerpen van deze browser op dat moment, met hun mappen en je eigen vormen, dus de nieuwste alleen haalt alles terug. Oudere ZIP's heb je alleen nodig voor een ontwerp dat je sindsdien hebt verwijderd of voor een oudere stand van een ontwerp. De laatste paar en één per maand bewaren is ruim voldoende.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Hoe neem ik een ontwerp mee naar een andere computer of browser?

Sla het vanuit het exportvenster op als .lyl-bestand en open dat bestand op de andere computer vanaf de startpagina. Voor alle ontwerpen tegelijk gebruik je hier {{ui:dashboard.backupAll}} en daar {{ui:dashboard.restoreBackup}}; ontwerpen die er al zijn, worden niet twee keer toegevoegd. Heeft de back-up een nieuwere versie van een ontwerp dat er al is, dan wordt het gevraagd: {{ui:backupDiffers.replace}} of {{ui:backupDiffers.copy}}. Zo blijven twee computers gelijk: {{ui:dashboard.backupAll}} op de ene, {{ui:dashboard.restoreBackup}} op de andere.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Wat gebeurt er als ik de browsergegevens wis?

De ontwerpen die in die browser zijn opgeslagen, worden verwijderd, net als de eerdere versies die layerling daar bewaarde. Een ZIP-bestand van {{ui:dashboard.backupAll}}, je .lyl-bestanden en een back-upmap op je schijf blijven onaangeroerd. Maak dus eerst een back-up en wis daarna.

Meer: [Jouw ontwerpen, jouw back-up](chapter:files-and-saving#jouw-ontwerpen-jouw-back-up)

### Mijn instellingen blijven niet voor nieuwe ontwerpen. Wat nu?

Wijzigingen in het instellingenvenster gelden voor het ontwerp dat open is. Om elk nieuw ontwerp, en elk STL- of 3MF-bestand dat je opent, ermee te laten beginnen, druk je onderaan het instellingenvenster op {{ui:workspace.makeDefault}}; de knop toont dan {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} in de eigenschappen van een vorm onthoudt alleen grootte, instellingen en kleur van dat soort vorm. Een .lyl-bestand brengt zijn eigen instellingen mee; {{ui:workspace.useMyDefault}} geeft zo'n ontwerp de jouwe. Op layerling.com staat de standaard in de opslag van de browser, dus het wissen van browsergegevens, ook bij het sluiten, haalt hem weg.

Meer: [Het instellingenvenster](chapter:view-and-workplane#het-instellingenvenster)

### Hoe gebruik ik onderdelen opnieuw in andere ontwerpen?

Een onderdeel dat in veel ontwerpen moet komen, bewaar je bij {{ui:myShapes.title}}: selecteer het, open de vormenbibliotheek en klik op {{ui:myShapes.saveSelection}}. Daarna zet je het in elk ontwerp met een klik of door te slepen. Moeten de geselecteerde onderdelen liever een eigen ontwerp worden om iets nieuws mee te beginnen, gebruik dan {{ui:newFromSelection.command}} (of [[Shift]]/[[Ctrl]]+klik op de plusknop); je kunt het open ontwerp ongewijzigd laten, de gekopieerde onderdelen eruit verwijderen of het nieuwe ontwerp meteen openen.

Meer: [Eigen vormen](chapter:shapes#eigen-vormen), [Nieuw ontwerp uit selectie](chapter:shapes#nieuw-ontwerp-uit-selectie)

### Hoe kom ik terug bij een eerdere stand?

Ongedaan maken gaat stap voor stap terug. De geschiedenisweergave toont met een schuifregelaar elke stap zonder het ontwerp te veranderen, en kan van elke stap een nieuw ontwerp maken. Voor een stand van eerder vandaag of van vorige week opent de lijst met eerdere versies een oude versie als nieuw ontwerp; het huidige blijft zoals het is.

Meer: [Terugkijken: de geschiedenisweergave](chapter:select-and-arrange#terugkijken-de-geschiedenisweergave) en [Eerdere versies](chapter:files-and-saving#eerdere-versies)

### Kunnen STL en 3MF rechtstreeks in mijn projectmap? En hoe krijg ik weer een download?

In Chrome en Edge vraagt de eerste export van een ontwerp waar je wilt opslaan, en latere exports schrijven zonder te vragen naar datzelfde bestand. Het ontwerp zelf (LYL) werkt net zo, en [[Ctrl]]+[[S]] slaat weer op in zijn bestand. Firefox en Safari downloaden altijd; in de instellingen van de browser kun je die wel bij elk bestand laten vragen waar het moet worden opgeslagen. Wil je elke keer een download, zet dan in de instellingen {{ui:workspace.stlAsDownload}} aan voor STL en 3MF, en {{ui:workspace.lylAsDownload}} voor het ontwerp.

Meer: [Exporteren](chapter:files-and-saving#exporteren) en [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Het opslagvenster ging dicht en er is geen bestand. Waarom?

De browser meldt een venster dat hij niet kon gebruiken op dezelfde manier als een venster dat je hebt geannuleerd, en een bestand dat een virusscanner blokkeert, kan ook niet worden geschreven. De melding bovenaan biedt dan {{ui:status.saveAsDownload}} aan, en dat zet het bestand in je downloads. Wil je het venster voorgoed overslaan, zet dan {{ui:workspace.lylAsDownload}} en {{ui:workspace.stlAsDownload}} aan in de instellingen.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

## Installeren en updates

### Is er een app om te downloaden?

layerling installeer je vanuit de browser: het krijgt dan een eigen pictogram en venster en start zonder netwerk. Er is geen installatieprogramma om te downloaden, en er komt er ook geen voor Windows, macOS, iOS, iPadOS, Linux of een ander systeem: de browserversie draait al op bijna elk platform, voor elk systeem zou bij elke update opnieuw een versie gebouwd moeten worden, dat kost geld, en apps voor Apple-apparaten kunnen alleen op Apple-apparaten worden gebouwd. Zulke versies zouden geen voordeel opleveren in snelheid, veiligheid of anders, eerder het tegendeel: ze brengen extra ballast mee, omdat elk daarvan een eigen webserver zou moeten meeleveren. Het origineel staat alleen op layerling.com. **Download of start geen "layerling"-installatieprogramma voor welk systeem ook van een andere website:** het komt niet van layerling en kan malware bevatten. Haal layerling voor de zekerheid altijd alleen van layerling.com. Wil je een eigen kopie draaien, dan is er een snelstart voor Windows, een voor de Mac en een Docker-image.

Meer: [Installeren als app](chapter:offline-and-install#installeren-als-app) en [Zelf draaien](chapter:offline-and-install#zelf-draaien)

### Werkt layerling zonder internet?

Ja, na het eerste bezoek start het zonder netwerk, het best als geïnstalleerde app – zodra de offline kopie op de achtergrond is opgeslagen, staat ook de CAD-kernel op je computer. Alleen de Japanse en Chinese tekensets en de afbeeldingen van de handleiding worden pas bij gebruik opgehaald. Van de talen van de interface bevat de offline kopie Engels en de talen die je hier gebruikt; kies een andere één keer terwijl je verbonden bent, dan werkt die ook offline.

Meer: [Installeren als app](chapter:offline-and-install#installeren-als-app)

### Hoe krijg ik een update?

Vanzelf. Een open pagina merkt een nieuwe versie op en toont een kaart met wat er nieuw is; {{ui:newVersion.reload}} slaat eerst het open ontwerp op en laadt dan de nieuwe versie. Ook de startpagina toont een nieuwere versie.

Meer: [Updates](chapter:offline-and-install#updates)

### Hoe draai ik layerling op mijn eigen computer of server?

Er is een snelstart van één regel voor Windows en Mac, een kant-en-klaar Docker-image (`henmedia/layerling` op Docker Hub en `ghcr.io/henmedia/layerling` voor amd64 en arm64) en een statische export voor elke webserver. Plaats een statische export in de hoofdmap van een adres (niet in een submap en niet rechtstreeks vanaf schijf geopend); met een schrijfbare map `store` en PHP biedt die ook gedeelde projectopslag. Met Docker of Node schakelt `LAYERLING_SHARED_PROJECTS_DIR` gedeelde serveropslag in, en een lokale kopie biedt ook de MCP-brug voor AI-hulpmiddelen.

Meer: [Zelf draaien](chapter:offline-and-install#zelf-draaien)

### Mijn eigen kopie stopt met "JavaScript heap out of memory". Wat nu?

De kleine server op je computer had te weinig geheugen terwijl hij layerling klaarzette. Dat gebeurde op computers met ongeveer 8 GB geheugen; nieuwere versies hebben veel minder nodig. Sluit het venster "layerling server" en start layerling met de snelkoppeling "Start layerling": die haalt eerst de update op. Heb je layerling als ZIP-bestand gedownload, download dan het huidige. Tot je kopie weer werkt, kun je layerling.com gebruiken, dat heeft geen server op je computer nodig. De ontwerpen uit je eigen kopie verschijnen daar niet, omdat de browser ze per adres apart bewaart; ze zijn niet verloren.

Meer: [Zelf draaien](chapter:offline-and-install#zelf-draaien)

### Welke browsers en tablets werken?

Chrome, Edge, Firefox en Safari, op een computer, tablet of telefoon; de 3D-weergave heeft WebGL nodig. Een paar dingen kunnen alleen Chrome en Edge: in je eigen bestanden en mappen schrijven, de back-upmap en .lyl-bestanden openen met een dubbelklik. Op een tablet doet een vinger wat de linkermuisknop doet. Brave kan ook in je eigen bestanden en de back-upmap schrijven als je `brave://flags` opent, **File System Access API** op Enabled zet en Brave opnieuw start; daar staat het in het begin uit. Op een tablet opent lang indrukken het rechtermuisknopmenu met {{ui:contextMenu.selectMultiple}}, zoomen en verschuiven twee vingers het beeld, en voorkomen {{ui:camera.touchRotate}} en de knop voor aanraakhandgrepen in de weergavebalk onbedoeld verplaatsen; een Apple Pencil of S Pen werkt nauwkeuriger dan een vinger. Installeer layerling op een iPad of iPhone via Delen → ‘Zet op beginscherm’, zodat Safari’s zevendagenregel je ontwerpen niet wist.

Meer: [Vingers en een stylus](chapter:tablet-and-touch#vingers-en-een-stylus)

### Waarom staat mijn weergavebalk in twee kolommen?

Omdat de 3D-weergave niet hoog genoeg is voor één kolom; in twee kolommen verdwijnt geen enkele knop onder de onderrand. Grotere bedieningselementen ({{ui:workspace.toolbarSize}}) hebben meer hoogte nodig: in één kolom wil de balk een browservenster van ongeveer 1030 px hoog bij middelgrote elementen en ongeveer 1430 px bij grote. Met {{ui:workspace.measureBar}} aan is de balk drie knoppen korter en blijft hij al vanaf ongeveer 920 px (middel) of 1270 px (groot) in één kolom.

Meer: [De weergavebalk](chapter:view-and-workplane#de-weergavebalk)

### Mijn 3D-muis wordt niet herkend of draait verkeerd om. Wat kan ik doen?

Open in Chrome of Edge de instellingen, klik onder {{ui:workspace.controls}} op {{ui:workspace.spaceMouseConnect}} en kies het apparaat; dit hoeft maar één keer. Sommige 3D-muizen vindt de browser ook als gamecontroller: layerling neemt de muis dan in gebruik zodra je de dop beweegt, zonder die klik. Een richting die verkeerd om voelt, vink je onder de knop aan; beide manieren onthouden hun vinkjes apart. De extra knoppen van de muis worden niet gebruikt. In Firefox en Safari, of met 3DxWare, het stuurprogramma van 3Dconnexion, vink je in plaats daarvan {{ui:workspace.spaceMouse3dx}} aan: 3DxWare beweegt dan de weergave in elke browser, en de knoppen van de muis kunnen opdrachten van layerling uitvoeren, ingesteld in de instellingen van 3DxWare. De weergave blijft altijd horizontaal; de dop naar links of rechts kantelen beweegt haar daarom niet.

Meer: [Rondkijken](chapter:view-and-workplane#rondkijken)

### Mijn ontwerp sluit en de startpagina verschijnt terwijl ik het beeld verschuif. Waarom?

Een muis met een kantelend wiel kan ‘Terug’ naar de browser sturen als je het wiel iets schuin indrukt. Zolang je de middelste knop ingedrukt houdt, negeert layerling Terug. Gooit een kanteling of zijknop je er toch uit, open dan de instellingen en zet onder {{ui:workspace.controls}} {{ui:workspace.browserBackLeaves}} uit.

Meer: [Rondkijken](chapter:view-and-workplane#rondkijken)

### Een klik op Boven van de weergavekubus draait mijn hele ontwerp rond. Waarom?

Boven draait de weergave altijd zo dat de voorkant van de plaat onderaan ligt. Keek je eerst van achteren of van opzij, dan zwaait het ontwerp daarvoor rond. Wil je de weergave gedraaid houden zoals ze staat, open dan de instellingen en zet onder {{ui:workspace.appearance}} {{ui:workspace.viewCubeKeepsTurn}} aan: Boven en Onder, en de toetsen [[5]] en [[6]], kijken dan recht omlaag of omhoog en houden de draaiing, afgerond op de dichtstbijzijnde kwartslag.

Meer: [Weergave: het beeld](chapter:view-and-workplane#weergave-het-beeld)

### Een klik op een zijde van de weergavekubus vergrendelt het beeld. Hoe draai ik het weer vrij?

Met {{ui:workspace.viewCubeLocksSideView}} aan (standaard staat het uit) houdt een klik op een zijde van de weergavekubus of de toetsen [[1]] t/m [[6]] het beeld vlak op die zijde totdat je het loslaat met [[Esc]], het slotje op de kubus of dezelfde zijde opnieuw. Wil je het beeld in plaats daarvan meteen vrij draaien, open dan de instellingen en zet onder {{ui:workspace.appearance}} de optie {{ui:workspace.viewCubeLocksSideView}} uit. Geldt voor alle ontwerpen in deze browser.

Meer: [Weergave: het beeld](chapter:view-and-workplane#weergave-het-beeld)

### Waarom flikkeren twee gelijke vlakken, of hoe zie ik dat twee vlakken precies gelijk liggen?

Open de instellingen en zoek onder {{ui:workspace.appearance}} naar {{ui:workspace.flushFaces}}. Standaard staat deze op {{ui:workspace.flushFacesHatch}}, waardoor gelijke vlakken niet flikkeren en overlappende platte vlakken van geselecteerde lichamen tegenover alle andere zichtbare lichamen rustig diagonaal worden gearceerd (zeer fijne meshes boven 20.000 driehoeken worden overgeslagen). Kies {{ui:workspace.flushFacesCalm}} als je liever een rustig beeld zonder markeringen wilt, of {{ui:workspace.flushFacesFlicker}} om het eerdere flikkeren terug te brengen (dat verschilt per grafische kaart en browser).

Meer: [Weergave: aspijlen en randlijnen](chapter:view-and-workplane#weergave-aspijlen-en-randlijnen)

### Maten of grepen bedekken mijn kleine onderdeel. Hoe verberg ik ze?

[[Q]] verbergt de maten en [[Shift+Q]] de grepen rond de selectie; dezelfde toets haalt ze terug. De pijltjestoetsen en slepen blijven werken, en zolang je [[V]] ingedrukt houdt, zie je alles even. Moet er meer weg, zoals het raster of de hulplijnen, gebruik dan {{ui:detail.title}} in de weergavebalk.

Meer: [Detailniveau](chapter:view-and-workplane#detailniveau)

### Hoe verplaats ik een vorm met de pijltjestoetsen recht omhoog of omlaag?

Selecteer de vorm en druk op [[Ctrl]]+[[↑]] of [[Ctrl]]+[[↓]] ([[Cmd]] op een Mac) om hem ongeacht de weergave omhoog te tillen of te laten zakken. Op de grondplaat gaat dat recht omhoog en omlaag; op een werkvlak dat je hebt neergelegd, beweegt hij loodrecht op dat werkvlak. Zonder [[Ctrl]] verplaatsen de pijltjestoetsen de vorm over het werkvlak en volgen ze de weergave: [[↑]] beweegt altijd van je af. Van bovenaf gezien (weergavekubus linksboven, ‘Boven’) komen ze precies overeen met de richtingen op het scherm.

Meer: [Verplaatsen met het toetsenbord](chapter:shapes#verplaatsen-met-het-toetsenbord)

### Kan ik gereedschapspanelen of menu's naar een tweede monitor verplaatsen?

Nee. Omdat layerling in de browser draait in plaats van als een native desktopprogramma, staan browsers niet toe dat panelen buiten het browservenster naar een ander scherm worden gesleept, en beperken ze pop-ups en losse vensters omdat die vaak worden misbruikt — bovendien gaat elke browser er anders mee om. Interactieve menu's in aparte browservensters zetten zou ook het slepen van vormen naar het werkvlak verstoren, de toetsenbordfocus van sneltoetsen wegnemen en browserspecifieke fouten veroorzaken. Voor twee monitoren gebruik je {{ui:camera.secondView}} op de weergavebalk om een tweede 3D-weergave van je ontwerp in een eigen venster te openen; binnen het hoofdvenster kun je de gereedschapspanelen vrij verplaatsen of inklappen om ruimte te houden voor het werkvlak.

Meer: [Een tweede weergave in een eigen venster](chapter:view-and-workplane#een-tweede-weergave-in-een-eigen-venster)

## AI

### Wat is de makkelijkste manier om een AI in te stellen?

Geef een AI die op je computer kan werken het adres `https://github.com/henmedia/layerling` en vraag haar om layerling met de MCP-server voor je in te stellen. Daarvoor is een programma nodig zoals het tabblad Code van de Claude-app, Claude Code, Codex, Antigravity of Grok Build. Voor Windows en Mac staan in de handleiding ook de stappen een voor een.

Meer: [Stap voor stap voor beginners](chapter:ai-with-mcp#stap-voor-stap-voor-beginners)

### Waarom kan de AI layerling.com niet bereiken?

De brug tussen de AI en de editor bestaat alleen in een kopie van layerling die op je eigen computer draait. Op layerling.com staat die altijd uit, en een chat in de browser kan niets installeren. De AI heeft dus een lokaal gestarte layerling nodig en een programma dat MCP spreekt.

Meer: [Instellen](chapter:ai-with-mcp#instellen)

### Is de geïnstalleerde app een lokale kopie?

Nee, niet als je hem vanaf layerling.com hebt geïnstalleerd: het is nog steeds layerling.com in een eigen venster, ook al start hij ook zonder internet. Bij een lokale kopie draait er op je computer een kleine server, en daarlangs praat de AI via MCP met de editor; de webapp heeft zo'n server niet. Na de snelstart draait je eigen kopie op `http://127.0.0.1:3000/`.

Meer: [Instellen](chapter:ai-with-mcp#instellen)

### Welke AI werkt, en wat kost het?

Elk programma dat MCP spreekt; de handleiding beschrijft Claude, Codex, Antigravity en Grok Build. Een chat op een website of in een telefoonapp kan layerling niet bereiken, omdat die niets op je computer kan starten. layerling zelf kost niets. Wat de AI kost, bepaalt de aanbieder: het tabblad Code van de Claude-app hoort bijvoorbeeld bij de betaalde Claude-abonnementen.

Meer: [Instellen](chapter:ai-with-mcp#instellen)

### Gemini CLI werkt niet meer – wat nu?

Sinds juni 2026 laat Google persoonlijke accounts Gemini CLI niet meer gebruiken. Neem in plaats daarvan Google Antigravity, de app of het opdrachtregelprogramma `agy`: het vindt de layerling-skill in de projectmap vanzelf, en de MCP-server komt in de globale configuratie.

Meer: [Antigravity](chapter:ai-with-mcp#antigravity)

### Hoe krijgt mijn eigen kopie updates?

Start je hem met de snelkoppeling "Start layerling", dan haalt hij bij elke start de nieuwste versie op, de MCP-server inbegrepen. Is hij op een andere manier gestart, bijvoorbeeld door de AI met `npm run dev`, dan blijft hij zoals hij is: start hem voortaan met de snelkoppeling, of vraag de AI om layerling bij te werken (`git pull` en `npm install`) en opnieuw te starten. Start daarna ook de AI-client opnieuw, zodat die de nieuwe tools ziet. Draait layerling nog, dan opent de snelkoppeling het alleen opnieuw: sluit eerst het venster "layerling server". Het venster dat de snelkoppeling opent, zegt of het heeft bijgewerkt of waarom het de update heeft overgeslagen, bijvoorbeeld omdat bestanden in de map zijn gewijzigd. Wil je de versie houden zoals ze is en niet bijwerken, maak dan in de layerling-map een leeg bestand met de naam no-update.txt; verwijder het om weer updates te krijgen. Het zip-bestand uit de release notes heb je niet nodig.

Meer: [Instellen](chapter:ai-with-mcp#instellen)

### Welke gegevens gaan naar de aanbieder van de AI?

Wat de AI leest: de objecten van het open ontwerp en de afbeeldingen die ze van de weergave maakt. Dat gaat naar de aanbieder van je AI-programma, net als alles wat je daar verder typt. De brug zelf draait op je computer, en zonder AI verlaat niets je computer.

Meer: [Wat de AI kan](chapter:ai-with-mcp#wat-de-ai-kan)

## Geheugen, snelheid en geschiedenis

### Waarom wordt layerling traag met mijn STL?

Een STL is een mesh van driehoeken, en een heel grote maakt de editor trager, kost veel geheugen en maakt het opslaan traag. layerling meldt dat na het importeren vanaf 400.000 driehoeken in één mesh, of een miljoen in het hele ontwerp. Vereenvoudig eerst de mesh, importeer alleen de onderdelen die je nodig hebt, of bouw het onderdeel uit de eigen vormen van layerling.

Meer: [Grote meshes](chapter:files-and-saving#grote-meshes)

### Waarom duren oppervlaktestructuren lang of maken ze mijn ontwerp traag?

{{ui:inspector.surfaceTexture}} verdeelt het lichaam in een fijn driehoeksnet (tot 600.000 driehoeken), en elke stap in de geschiedenis bewaart een kopie van dat net in het geheugen. Zet de structuur alleen op zichtbare vlakken met {{ui:inspector.surfaceFacesPick}} (overige vlakken houden weinig driehoeken), kies een grovere {{ui:inspector.surfaceSpacing}} of lagere {{ui:inspector.surfaceDetail}}, en breng de structuur als laatste aan na snijden en afronden. Voor een vloeiende 3D-weergave zet je {{ui:workspace.fastMode}} aan in de instellingen.

Meer: [Een oppervlaktestructuur aanbrengen](chapter:shapes#een-oppervlaktestructuur-aanbrengen)

### Waarom ontbreken er stappen in mijn geschiedenis?

Twee dingen maken haar korter. De instelling {{ui:workspace.savedHistory}} bewaart 100 stappen per ontwerp tenzij je dat verandert, en oudere vallen weg. En als een ontwerp te groot is om met de hele geschiedenis te worden opgeslagen, slaat layerling het op met de helft van de stappen, daarna weer met de helft, en meldt dat. Het ontwerp zelf wordt altijd compleet opgeslagen.

Meer: [Bewaarde geschiedenis](chapter:view-and-workplane#bewaarde-geschiedenis)

### Wat doe ik als de opslag van de browser vol is?

Sluit het tabblad niet en herlaad het niet: je nieuwste wijzigingen staan alleen daar. Bewaar eerst een kopie door het als .lyl te exporteren. De rode melding in de editor heeft daarvoor de knop {{ui:notice.designNotSavedSaveCopy}}: die downloadt het ontwerp zoals het nu is, zonder geschiedenis, en dat werkt ook als de opslag vol is. Maak daarna ruimte: verwijder stappen in de geschiedenisweergave, haal ontwerpen weg die je niet meer nodig hebt, of maak er een back-up van en verwijder ze.

Meer: [Jouw ontwerpen, jouw back-up](chapter:files-and-saving#jouw-ontwerpen-jouw-back-up)

### Het ontwerp wordt niet opgeslagen, hoewel de opslag bijna leeg is. Wat nu?

Vaak staat de browser ingesteld om sitegegevens bij het sluiten te wissen: hij geeft layerling.com dan maar ongeveer 300 MB terwijl hij veel meer vrije ruimte meldt, weigert op te slaan zodra dat vol is en kan bij het sluiten van alle vensters ook je ontwerpen wissen. Bewaar eerst je ontwerpen: dit ontwerp door het als .lyl te exporteren, de andere met {{ui:dashboard.backupAll}} op de startpagina. Sta daarna toe dat sites gegevens op je apparaat opslaan (in Chrome onder `chrome://settings/content/siteData`; dat geldt ook voor de geïnstalleerde app). Verwijder alleen als dat niet de oorzaak was de sitegegevens van layerling.com in de instellingen van de browser (in Chrome onder `chrome://settings/content/all`), open layerling opnieuw en haal alles terug met {{ui:dashboard.restoreBackup}}. Komt de melding terug, kijk dan hoeveel vrije ruimte er nog op de schijf is. De rode melding kan met de pijl rechtsboven tot een smalle strook worden ingeklapt en via de titelbalk worden verplaatst.

Meer: [Jouw ontwerpen, jouw back-up](chapter:files-and-saving#jouw-ontwerpen-jouw-back-up)

### Hoe groot mag een ontwerp zijn?

Er is niet één getal; het hangt ervan af waar het ontwerp staat. In de browser bepaalt de browser de grens, niet layerling: Chrome en Edge laten een site tot 60 % van de schijf gebruiken, meestal vele gigabytes voor al je ontwerpen samen. Eén ontwerp, als .lyl of in één stuk opgeslagen, mag ingepakt tot 512 MB en uitgepakt tot 1 GB zijn, en één geïmporteerde mesh tot ongeveer 3,3 miljoen driehoeken. Met serveropslag op je eigen server is het ook 512 MB per ontwerp. Wat een ontwerp groot maakt, is meestal de geschiedenis, want elke stap houdt zijn meshes. Het kleine balkje onderaan in het midden van het venster laat zien hoe dicht je ontwerp daarbij komt: het vult zich van groen via geel en oranje tot rood, als je erop wijst zie je de grootte van de geschiedenis en hoe vol de opslag van de browser is, en een klik opent de stappen van de geschiedenis met hun grootte.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### Mijn ontwerp is te groot om op te slaan. Wat nu?

De geschiedenis en de meshes nemen samen te veel ruimte in. De grens is 64 MB voor de gegevens van het project als platte tekst, voordat het wordt ingepakt; het is niet de grootte van het bestand op schijf, dat ingepakt tot 512 MB mag zijn. De tekst moet in één stuk in het browsertabblad worden gelezen en omgezet in objecten, wat een veelvoud van zijn grootte aan geheugen vraagt, en een tabblad krijgt maar een paar GB, hoeveel RAM de computer ook heeft. layerling heeft het al met minder geschiedenisstappen geprobeerd voordat het dit meldt. Verwijder de geschiedenis in de geschiedenisweergave, vereenvoudig de zwaarste geïmporteerde meshes, of sla een .lyl op met alleen de huidige stand. De rode melding in de editor heeft de knop {{ui:historyView.delete}}, dus je hoeft daarvoor de geschiedenisweergave niet te openen. Zegt de melding dat één object te groot is, dan is een enkele mesh of een geïmporteerd bestand meer dan een projectbestand kan bevatten: dan staat niet de geschiedenis in de weg, en helpt alleen die mesh vereenvoudigen of het object eruit halen.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven) en [Een geïmporteerde mesh vereenvoudigen](chapter:files-and-saving#een-geimporteerde-mesh-vereenvoudigen)

### De browser heeft geen geheugen meer. Wat helpt?

Dit gebeurt bij meshes met miljoenen driehoeken, waarbij één stap meer geheugen nodig heeft dan een browsertabblad krijgt. Verminder de driehoeken van geïmporteerde meshes met {{ui:editor.tool.simplify}}, sluit andere tabbladen en probeer het opnieuw. Gebeurt het tijdens het opslaan, dan helpt ook een kortere geschiedenis. De rode melding in de editor biedt daarvoor {{ui:historyView.delete}} aan.

Meer: [Grote meshes](chapter:files-and-saving#grote-meshes)

### Een ontwerp opent heel traag of helemaal niet. Wat kan ik doen?

Meestal is de geschiedenis met stappen voor Ongedaan maken erg groot geworden. {{ui:dashboard.openWithoutHistory}} in het menu van het ontwerp op de startpagina leest alleen de huidige stand; de eerdere stappen worden daarbij definitief verwijderd, dus maak eerst een back-up van het ontwerp als je ze wilt houden. Een eerdere versie uit de back-ups opent als nieuw ontwerp.

Meer: [Back-up maken en doorgeven](chapter:files-and-saving#back-up-maken-en-doorgeven)

### layerling hapert. Welke instellingen helpen?

{{ui:workspace.fastMode}} in de instellingen zet de schaduwen, de randlijnen op alle lichamen en het naglijden van de camera uit, en tekent de weergave alleen op schermresolutie. Controleer of de browser de grafische kaart gebruikt: op `chrome://gpu` of `edge://gpu` moet bij WebGL "Hardware accelerated" staan. Grote geïmporteerde meshes zijn de andere veelvoorkomende oorzaak.

Meer: [Als layerling traag aanvoelt](chapter:view-and-workplane#als-layerling-traag-aanvoelt)

### De editor staat stil of rekent heel lang. Wachten of herladen?

Wacht eerst. Sneden, groepen en randbewerkingen worden op de achtergrond berekend, en {{ui:status.computing}} staat er zolang ze lopen; lange taken zoals uithollen stoppen vanzelf met een melding en veranderen niets. Moest de CAD-kernel opnieuw worden gestart, dan zegt de melding dat en hoef je niet te herladen. Herladen is veilig, omdat elke wijziging zichzelf opslaat, met één uitzondering: zolang de rode melding {{ui:notice.designNotSavedTitle}} er staat, exporteer je eerst een .lyl.

Meer: [Als layerling traag aanvoelt](chapter:view-and-workplane#als-layerling-traag-aanvoelt)

### layerling zegt dat een deel niet kon worden geladen. Wat nu?

Een bestand van het programma is niet aangekomen, of de kopie op je computer is beschadigd. Je opgeslagen ontwerpen blijven ongemoeid. Ga met een internetverbinding terug naar de startpagina en open het ontwerp opnieuw: layerling haalt een beschadigd bestand dan zelf opnieuw van de server. Blijft de melding, sluit layerling dan helemaal en start het een paar minuten later opnieuw. Wis hiervoor niet de browsergegevens: daarmee verdwijnen ook je ontwerpen.

Meer: [Updates](chapter:offline-and-install#updates)

### De 3D-weergave blijft leeg, of een melding zegt dat ze niet kon starten. Wat nu?

De browser kon WebGL niet starten, dat de 3D-weergave tekent. De oorzaak ligt bij de browser of het grafische stuurprogramma, niet bij je ontwerp, en je opgeslagen ontwerpen worden niet verwijderd. Sluit andere tabbladen met 3D-inhoud en start de browser opnieuw, zet hardwareversnelling aan, sta WebGL toe als een privacy-instelling of een extensie het blokkeert, en werk de browser en het grafische stuurprogramma bij. Een andere browser is een snelle test.

Meer: [Als layerling traag aanvoelt](chapter:view-and-workplane#als-layerling-traag-aanvoelt)

## Geïmporteerde modellen

### Overstappen uit een ander CAD-programma: welke bestandstypen kan ik importeren en wat komt mee?

Importeer STEP zodra je CAD-programma het kan exporteren: STEP brengt exacte CAD-geometrie (afrondingen, afschuiningen en ronde vlakken werken direct), onderdeelnamen, kleuren en samenstellingen als geneste bundels mee. STL, OBJ en 3MF komen binnen als driehoeksnetten (3MF en OBJ met `.mtl` of ZIP behouden kleuren, en in de slicer beschilderde 3MF-vlakken blijven beschilderd); gebruik {{ui:editor.tool.makeExact}} op technische netten om exacte vlakken terug te krijgen. Voor 2D-omtrekken importeert DXF gesloten vormen 4 mm hoog met aparte gaten en echte bogen, wordt SVG een bewerkbaar schetslichaam van 4 mm en worden PNG/JPG-afbeeldingen nagetekend als schets.

Meer: [Importeren](chapter:files-and-saving#importeren)

### "Mesh vereenvoudigen" of "Exact maken": welke van de twee?

{{ui:editor.tool.simplify}} behoudt een deel van de driehoeken, zodat een zwaar model lichter wordt; het blijft een mesh. {{ui:editor.tool.makeExact}} bouwt een model dat uit platte vlakken, cilinders, kegels en bollen bestaat opnieuw op als een echt CAD-lichaam, zodat afrondingen en afschuiningen nette randen volgen en een STEP-export echte vlakken bevat. Het neemt tot 400.000 driehoeken aan; een figuur of een scan blijft een mesh. Bij een groot technisch onderdeel: vereenvoudig eerst, met {{ui:simplify.keepEdges}} aan, en maak het daarna exact.

Meer: [Een geïmporteerde mesh vereenvoudigen](chapter:files-and-saving#een-geimporteerde-mesh-vereenvoudigen) en [Een geïmporteerde mesh exact maken](chapter:files-and-saving#een-geimporteerde-mesh-exact-maken)

### Mijn mesh heeft te veel driehoeken om te snijden. Is dat een vaste limiet?

Nee. De 250.000 driehoeken zijn alleen de standaard voor het snijden van geïmporteerde meshes, zodat tragere computers niet vastlopen. Sla je ontwerp op en klik dan in de melding op de knop die de limiet verhoogt; na het groeperen groepeert die meteen opnieuw. Je kunt {{ui:workspace.booleanTriangleLimit}} ook zelf instellen, in de instellingen onder {{ui:workspace.appearance}}, tot 5 miljoen. Op een snelle computer duurt een gat in een mesh van 600.000 driehoeken een paar seconden; bij 2 miljoen kan het 20 seconden of meer en meerdere GB geheugen zijn. Is dat te veel voor je computer, verklein de mesh dan eerst met {{ui:editor.tool.simplify}}.

Vaak hoef je helemaal niet te groeperen: een gat dat je ongegroepeerd laat, wordt bij het exporteren uit elk lichaam apart gehaald. Dat gaat sneller, en een meerkleurig model zoals een lithofaan behoudt zijn kleurlagen, die bij groeperen tot één lichaam zouden samensmelten. Duurt de export nog steeds lang en raken de lichamen elkaar alleen, vink dan {{ui:export.keepOverlaps}} aan in het exportvenster.

Meer: [Een geïmporteerde mesh vereenvoudigen](chapter:files-and-saving#een-geimporteerde-mesh-vereenvoudigen)

### Waarom mislukt een snede, of waarom is mijn mesh "niet waterdicht"?

Een lichaam kan alleen worden gesneden als zijn oppervlak gesloten is. Heeft een geïmporteerde mesh gaten in het oppervlak, dan noemt layerling het onderdeel en het aantal open randen en laat het weg. Kleine gaten sluit het zelf; grotere moeten worden gerepareerd in het programma waar het model vandaan komt, of in een hulpmiddel voor meshreparatie. De printcontrole toont welk lichaam open is.

Meer: [De print controleren](chapter:printing#de-print-controleren)

### Hoe importeer ik een SVG op de juiste manier?

Een SVG komt binnen als schetslichaam van 4 mm hoog, en de punten ervan kun je in de schetsmodus wijzigen. Typ vóór het importeren de breedte in millimeters in het importvenster; zonder getal houdt het zijn eigen grootte. Een omtrek die zichzelf kruist, komt binnen met een opening waar hij zichzelf bedekt, zoals het midden van een vijfpuntige ster die in één lijn is getekend; een vorm die geen massief lichaam kan worden, wordt weggelaten en geteld. Voeg dan de stukken in het tekenprogramma samen, sluit de omtrekken en importeer opnieuw. Vormen de omtrekken geen exact lichaam, dan komt de SVG binnen als mesh, en de editor meldt dat: een mesh heeft geen vulinstellingen en geen {{ui:nameTag.makeLayers}}. Zet tekst eerst in het tekenprogramma om in paden: letters die tekst zijn gebleven, worden niet gelezen.

Meer: [Importeren](chapter:files-and-saving#importeren)

### Hoe krijg ik de omtrek of het silhouet van een SVG met meerdere kleuren?

Een SVG met meerdere kleuren komt binnen als één lichaam per kleur, dus de vulling is niet voor allemaal tegelijk in te stellen. Selecteer alle delen en klik op {{ui:camera.sketchFromOutline}} in de weergavebalk: hun gezamenlijke omtrek van bovenaf wordt een nieuwe schets, en {{ui:sketch.finishSketch}} maakt er een lichaam van. In de eigenschappen laat {{ui:prop.sketchSilhouette}} de gaten weg en maakt {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} er een buitenlijn van. De gekleurde delen blijven zoals ze zijn.

Meer: [Vulling en silhouet](chapter:sketches#fill-and-silhouette)

### Hoe maak ik een hol geïmporteerd model massief?

Een model dat met een wand en een lege binnenkant is geëxporteerd, bestaat uit twee oppervlakken: de buitenste en de binnenste schil. Ze horen bij elkaar, dus {{ui:inspector.separateParts}} haalt ze niet uit elkaar. Zet een eenvoudige vorm, zoals een blok of een bol, zo in het model dat die de hele lege binnenkant bedekt zonder buiten de wand uit te steken, selecteer beide en klik op {{ui:editor.tool.group}}: dan is het model massief.

Meer: [Groeperen](chapter:solids-and-holes#groeperen)

### Kan ik een mesh gladmaken of losse punten verplaatsen?

Nee. layerling is gemaakt voor exacte vormen, dus er is geen gereedschap om een oppervlak glad te maken of te boetseren, of om losse punten te verslepen. Maak een scan of een figuur glad in MeshLab of Blender voordat je die importeert. Een plek op een onderdeel kun je hier wel herstellen: {{ui:editor.tool.deleteFace}} haalt een bobbel of een afronding van een vorm met exacte vlakken af, {{ui:faceTool.title}} trekt een plat vlak naar buiten of naar binnen, en {{ui:editor.tool.hull}} over twee kleine blokken, één aan elke kant van een trede, vult de trede op. Wat uitsteekt, snijd je weg met een vorm die op {{ui:inspector.hole}} staat.

Meer: [Vlakken verwijderen](chapter:edges-and-hollowing#vlakken-verwijderen) en [Een vlak naar buiten of naar binnen trekken](chapter:select-and-arrange#een-vlak-naar-buiten-of-naar-binnen-trekken)

## Afrondingen en afschuiningen

### Hoe rond ik de hoeken van een blok of plaat af?

Voor een nieuw onderdeel neem je {{ui:shape.roundedBox}} uit {{ui:library.section.basic}}, of een {{ui:shape.box}}, die dat wordt zodra je hem afrondt. {{ui:prop.cornerFillet}} in de eigenschappen, of de stip op het model, stelt de straal van de vier staande hoeken in, en die blijven rond als je de maat verandert. {{ui:prop.topBottomFillet}} rondt ook de randen boven en onder af; laat het op 0 voor een vlakke plaat. Bij een lichaam dat er al is: selecteer het, klik op {{ui:editor.tool.fillet}}, dan op {{ui:edge.verticalEdges}}, stel de maat in en klik op {{ui:edge.apply}}.

Meer: [Randen afschuinen en afronden](chapter:edges-and-hollowing#randen-afschuinen-en-afronden)

### Waarom kan een afronding niet worden toegepast?

Meestal is ze te groot voor die plek: ze zou in de aangrenzende vlakken lopen, of de rand buigt scherper dan de straal. Eén of twee millimeter minder is vaak genoeg, en bij scherpe hoeken heeft een afronding meer ruimte nodig dan haar straal doet vermoeden. Kunnen de randen niet samen worden afgerond, neem er dan minder tegelijk; de rand die in de weg zit, wordt rood getekend. {{ui:edge.findLargest}} zoekt de maat voor je.

Voor buitenranden is er ook een omweg: maak een eenvoudige vorm met dezelfde omtrek en dezelfde maten, bijvoorbeeld een doos of een capsule, schuin die af of rond die af, leg hem precies over je onderdeel, selecteer beide en klik op {{ui:editor.tool.intersect}}. Alleen wat beide gemeen hebben blijft over, zodat je onderdeel dezelfde randen krijgt. Zo kun je alleen materiaal wegnemen.

Meer: [Randen afschuinen en afronden](chapter:edges-and-hollowing#randen-afschuinen-en-afronden)

### Waarom zijn mijn afrondingen weg nadat ik de schets heb gewijzigd?

Als je de schets met {{ui:inspector.editSketch}} wijzigt, wordt het lichaam opnieuw opgebouwd en heeft het nieuwe randen. layerling brengt afrondingen en afschuiningen opnieuw aan op de randen die liggen waar de oude lagen, zolang het lichaam evenveel randen heeft als daarvoor. Met een hoek meer of minder worden ze weggelaten, en de melding zegt hoeveel. Ongedaan maken brengt alles terug.

Meer: [Er een lichaam van maken](chapter:sketches#er-een-lichaam-van-maken)

### Waarom kan ik sommige randen van een geïmporteerd model niet kiezen?

STL, OBJ en 3MF bevatten alleen driehoeken, en de randgereedschappen werken op meshes tot 4.000 driehoeken. {{ui:editor.tool.makeExact}} maakt van een technisch onderdeel een echt CAD-lichaam, waarop een boring één ronde rand heeft die een afronding kan volgen. Een STEP-bestand brengt vanaf het begin exacte geometrie mee.

Meer: [Een geïmporteerde mesh exact maken](chapter:files-and-saving#een-geimporteerde-mesh-exact-maken)

### Hoe schuin ik openingen af of rond ik ze af op een lichaam met een oppervlaktestructuur of dichte mesh?

{{ui:inspector.surfaceTexture}} verandert een vorm in een dichte driehoeksmesh boven de grens van 4.000 driehoeken van {{ui:editor.tool.chamfer}} en {{ui:editor.tool.fillet}}, en {{ui:editor.tool.simplify}} terugbrengen tot 4.000 driehoeken zou fijne groeven of patronen verpesten. Breng de structuur daarom pas als laatste aan: hef de groep op, klik op {{ui:inspector.surfaceRemove}} ([[Alt+X]]) om de gladde exacte vorm terug te krijgen, groepeer die met de gaten, pas {{ui:editor.tool.chamfer}} of {{ui:editor.tool.fillet}} toe op de randen en zet {{ui:inspector.surfaceTexture}} er pas aan het einde weer op (laat {{ui:inspector.surfaceInside}} uit of kies met {{ui:inspector.surfaceFacesPick}} alleen de buitenwanden). Bij een geïmporteerde STL-mesh zet je een {{ui:shape.cylinder}} als gat gelijk met de bovenkant van de opening met de hoogte van de afschuining, schakel je onder {{ui:inspector.taper}} {{ui:inspector.keepProportions}} in, maak je {{ui:prop.topWidth}} tweemaal de afschuining breder dan {{ui:prop.bottomWidth}} en groepeer je om direct een 45°-afschuining in de mesh te snijden.

Meer: [Een oppervlaktestructuur aanbrengen](chapter:shapes#een-oppervlaktestructuur-aanbrengen) en [Randen afschuinen en afronden](chapter:edges-and-hollowing#randen-afschuinen-en-afronden)

## Groepen, gaten en maten

### Waarom worden gaten ovaal als ik een groep uitrek?

Een groep die van formaat verandert, rekt alles erin uit, alsof het op rubber getekend is. Kies in de instellingen van de groep onder {{ui:inspector.groupResize}} de optie {{ui:inspector.groupResizeKeepParts}}: onderdelen die over de hele groep reiken, rekken mee, en gaten en kleine onderdelen houden hun grootte en hun afstand tot de dichtstbijzijnde zijde.

Meer: [Een groep van formaat veranderen: gaten en kleine onderdelen behouden](chapter:solids-and-holes#een-groep-van-formaat-veranderen-gaten-en-kleine-onderdelen-behouden)

### Waarom wordt mijn zwaluwstaart groter als ik er een gat van maak?

Zodat de andere helft erin schuift: als gat wordt een {{ui:shape.dovetail}} aan elke kant groter met de waarde van {{ui:prop.dovetailClearance}}, in het begin 0,2 mm. De getoonde breedte en lengte blijven die van de massieve vorm. Bij de {{ui:shape.profileBar}} is het net zo. Heb je alleen een trapezium nodig, zet {{ui:prop.dovetailClearance}} dan op 0: het gat is dan precies even groot als de massieve vorm. Zit het onderdeel in een groep, open die dan met {{ui:group.edit}} en selecteer het onderdeel.

Meer: [Zwaluwstaart](chapter:threads-and-mechanics#zwaluwstaart)

### Hoe draai ik de zwaluwstaarten bij het splitsen?

In de instellingen van de zwaluwstaart, niet met het vlak: zet bij {{ui:split.connectors.dovetail}} {{ui:split.dovetailAutoTurn}} uit en stel {{ui:split.dovetailTurn}} in. 0 legt de veren in de lengte, 90 dwars, en een hoek ertussen draait ze zoveel. {{ui:split.connectorCount}} bepaalt hoeveel veren naast elkaar staan. Het hele ontwerp draaien helpt niet, omdat de automatische richting het snijvlak volgt.

Meer: [Splitsen](chapter:solids-and-holes#splitsen)

### Waarom blijft mijn schroefdraad even groot als ik een groep groter maak?

Een schroefdraad in een plaat of zonder ronde wand eromheen behoudt zijn maat, zodat de schroef blijft passen. Een schroefdraad op de wand van een rond lichaam, zoals een pot of een deksel, groeit in diameter mee wanneer je de groep in beide richtingen haaks op de as gelijk groter maakt. De spoed blijft gelijk. Pas beide helften (pot en deksel) op dezelfde manier aan, zodat ze op elkaar blijven passen. Wil je de diameter zelf instellen, open dan de groep of hef de groepering op, kies de schroefdraad en typ de diameter in. Ook een getapt gat dat zonder eigen boring rechtstreeks in een dunne ronde ring is gesneden, groeit met de ring mee.

Meer: [Een groep van formaat veranderen: gaten en kleine onderdelen behouden](chapter:solids-and-holes#een-groep-van-formaat-veranderen-gaten-en-kleine-onderdelen-behouden)

### Waarom is mijn getapte gat kleiner dan de maat die ik heb ingetypt?

De breedte die in de weergave bij een getapt gat staat, telt de afschuining bij de opening mee, en die is breder dan de schroefdraad zelf. Typ je daar 97,5 mm in, dan wordt een schroefdraad met een spoed van 2 mm ongeveer 95,3 mm, en ook de spoed verandert een beetje. Typ de maat liever in bij {{ui:prop.diameter}} in het eigenschappenpaneel, voor het gat en voor de bijbehorende bout, en geef beide dezelfde waarde bij {{ui:prop.pitch}}. De waarde van {{ui:prop.clearance}} komt er bij het gat dan nog bij en maakt het wijder, nooit nauwer. Gemeten tussen de toppen van de schroefdraad is elk getapt gat nauwer dan zijn diameter. Is het gat aan het ene uiteinde nauwer dan aan het andere, dan is de schroefdraad conisch, vaak nog van een NPT-buismaat waarvan de maten later zijn veranderd. Klik in de eigenschappen op {{ui:inspector.threadMakeStraight}}, bij het gat en bij de bout. {{ui:prop.clearance}} telt alleen voor een {{ui:thread.bore}}: een {{ui:thread.rod}} als gat heeft geen speling. De regel onder {{ui:prop.diameter}} toont beide breedtes, en {{ui:thread.counterpart}} voegt een passend deel toe, speling inbegrepen.

Meer: [Schroefdraad voor 3D-printen](chapter:threads-and-mechanics#schroefdraad-voor-3d-printen)

### Waarom blijft mijn cilinder rond als ik aan één kant trek?

Een cilinder heeft één diameter, dus elke greep verandert beide zijden tegelijk, of {{ui:inspector.keepProportions}} nu aan staat of niet. Voor een ovaal selecteer je de cilinder en klik je in de eigenschappen op {{ui:inspector.makeEllipse}}: hij wordt een {{ui:shape.ellipse}}, hetzelfde lichaam, waarvan je lengte en breedte daarna los instelt. Een cilinder met een afschuining, afronding of wand, een omwikkelde, teruggesneden of gegroepeerde, of een die al een mesh is geworden, kan zo niet worden omgezet; neem daarvoor meteen de {{ui:shape.ellipse}}.

Meer: [De instellingen van de vorm](chapter:shapes#de-instellingen-van-de-vorm)

### De grootte van mijn onderdeel verandert als ik aan het muiswiel draai. Hoe voorkom ik dat?

Als je in een getalveld hebt geklikt, verandert het muiswiel het getal zolang de aanwijzer boven het veld staat, met [[Ctrl]] in kleine stappen. Klik na het typen op een lege plek, dan reageert het veld niet meer. Wil je de grootte blijvend beschermen, selecteer dan het onderdeel en klik op het schild bovenaan de instellingen ({{ui:contextMenu.lockShape}}) of druk op [[Ctrl]]+[[Shift]]+[[L]]: het onderdeel kan nog steeds worden verplaatst, gedraaid en gegroepeerd, maar houdt zijn grootte. Dezelfde klik of sneltoets ontgrendelt het weer. [[Ctrl]] (of [[Cmd]] op een Mac) met het muiswiel zoomt nergens in de editor op de browserpagina; gebruik [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] en [[Ctrl]]+[[0]] als je de pagina zelf wilt zoomen.

Meer: [Selecteren](chapter:select-and-arrange#selecting)

### Waarom mislukt het groeperen, of waarom heeft het resultaat openingen?

Óf een onderdeel is niet gesloten, en dan noemt de melding het, óf twee onderdelen raken elkaar bijna zonder elkaar echt te raken. Hef de groep op, lijn de onderdelen precies uit of verander een maat of positie een klein beetje, en groepeer opnieuw. Heel dichte meshes boven de limiet voor het snijden van geïmporteerde meshes worden helemaal niet samengevoegd.

Meer: [Groeperen](chapter:solids-and-holes#groeperen)

### Waarom verdween een onderdeel toen ik groepeerde?

In een groep snijden de gaten elk massief lichaam in die groep dat ze raken. Een onderdeel dat in een gat hoort, bijvoorbeeld een bus in een boring, wordt ook weggesneden als je alles in één keer groepeert. Haal de groep weer uit elkaar met [[Ctrl]]+[[Shift]]+[[G]], groepeer eerst het lichaam met zijn gaten, selecteer dan die groep samen met het onderdeel en groepeer opnieuw. De gaten van de eerste groep snijden dan alleen wat erin zit.

Meer: [Groeperen](chapter:solids-and-holes#groeperen)

### Waarom kan ik een groep niet opheffen?

De groep of bundel is vergrendeld, of de vorm is vergrendeld (het hangslot of schild bovenaan de instellingen licht op en naast de grepen staat een hangslot). Ontgrendel met [[Ctrl]]+[[L]] (of [[Ctrl]]+[[Shift]]+[[L]] voor de vormvergrendeling), of klik op het hangslot of schild in de instellingen of de objectenlijst; daarna werken {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) en {{ui:inspector.separateParts}} weer.

Als splitsen, schalen of bewerken van een groep wordt geweigerd met een melding die een onderdeel erin noemt, heeft dat onderdeel een vergrendelde vorm (het schild is zichtbaar wanneer je de groep uitklapt in de objectlijst). Selecteer de groep en druk op [[Ctrl]]+[[Shift]]+[[L]] of klik op het schild om de groep en alle vormvergrendelde onderdelen erin in één keer te ontgrendelen.

Meer: [Groeperen](chapter:solids-and-holes#groeperen)

### Hoe wijzig ik één onderdeel binnen een groep?

Selecteer de groep en druk op [[E]], of dubbelklik erop. De onderdelen liggen dan los en kun je wijzigen; als je klaar bent, wordt de groep opnieuw opgebouwd. Afrondingen en afschuiningen die op de hele groep waren aangebracht, gaan verloren bij het opnieuw opbouwen.

Meer: [Een groep bewerken](chapter:solids-and-holes#een-groep-bewerken)

### Kan ik kopieën koppelen, zodat het wijzigen van één ze allemaal wijzigt?

Nee, en dat is met opzet. In layerling werk je direct met de lichamen: wat je ziet is wat je hebt, en het wijzigen van één onderdeel wijzigt nooit stiekem een ander. layerling is geen parametrisch CAD-programma en wil dat ook niet worden. Koppelingen tussen onderdelen zouden in bijna elk gereedschap vragen oproepen (gaten in groepen, spiegelen, slechts één kopie afronden, exporteren), layerling lastiger maken, vooral voor beginners, en zeer veel werk zijn om te bouwen en te onderhouden. Wil je veel kopieën tegelijk wijzigen, selecteer ze dan allemaal: een maat die je in hun instellingen typt, geldt voor elk ervan, en elk blijft waar het is.

Meer: [Meerdere onderdelen tegelijk veranderen](chapter:select-and-arrange#meerdere-onderdelen-tegelijk-veranderen)

### Waarom werkt een beschermde zone niet als ik een onderdeel met de grepen groter maak?

Een beschermde zone werkt alleen met de opdrachten die een onderdeel eromheen schalen of vervormen: {{ui:scalePercent.title}} (rechtsklik op het onderdeel), uitrekken en {{ui:inspector.deformKeepingZones}} voor een taps toelopen, verdraaien of scheeftrekken. Sleep je een greep of typ je een maat, dan schaalt layerling het hele onderdeel zoals altijd en heeft de zone geen effect. Controleer ook dat de zone het onderdeel overlapt en dat {{ui:inspector.keepShapeZone}} in de eigenschappen van de zone is aangevinkt.

Meer: [Schalen in procenten](chapter:select-and-arrange#schalen-in-procenten)

### Hoe haal ik één onderdeel terug uit een eerdere stand?

Open de geschiedenisweergave, schuif de regelaar naar de stand die het onderdeel nog had, klik op het onderdeel en kies {{ui:historyView.bringBack}}. Er komt een kopie in het huidige ontwerp, zoals het onderdeel was en waar het stond, met de tijd in de naam.

Meer: [Terugkijken: de geschiedenisweergave](chapter:select-and-arrange#terugkijken-de-geschiedenisweergave)

### Hoe vul ik een gat dat ik niet meer nodig heb?

Is het gat nog onderdeel van een groep, haal de groep uit elkaar met {{ui:editor.tool.ungroup}}, verwijder het lichaam dat het gat maakt en groepeer de rest opnieuw. Hoort het bij het lichaam zelf, selecteer dan het lichaam, klik op {{ui:editor.tool.deleteFace}}, houd [[Shift]] ingedrukt en klik in het gat zodat de hele wand is gekozen, en druk op [[Delete]]: de vlakken eromheen sluiten de opening. Klik bij een hoekig gat op elke wand en bij een gat met een bodem ook op de bodem. Een geïmporteerde STL, OBJ of 3MF heeft eerst {{ui:editor.tool.makeExact}} nodig. Zegt layerling dat de opening niet kan worden gesloten, zet dan een eigen lichaam in het gat en groepeer beide.

Meer: [Vlakken verwijderen](chapter:edges-and-hollowing#vlakken-verwijderen)

### Hoe zet ik een gat in het midden van een driehoek?

{{ui:editor.tool.align}} centreert een driezijdige {{ui:shape.polygon}} al op zijn natuurlijke geometrische middelpunt — het punt dat even ver van alle drie de hoeken ligt, waar een as of schroef hoort. Centreer het gat met {{ui:editor.tool.align}} van links naar rechts en van voor naar achter, dan zit het zonder extra verschuiving precies in het midden. De drie zijden van een {{ui:shape.polygon}} zijn even lang als {{ui:prop.length}} gelijk is aan {{ui:prop.width}} maal 0,866: bij een breedte van 30 mm is dat een lengte van 25,98 mm.

Meer: [Vormen plaatsen en aanpassen](chapter:shapes#een-vorm-toevoegen)

### Waarom zijn mijn schetslijnen dun en gestreept, en waarom ontstaat er geen lichaam uit?

In de groep {{ui:sketch.group.draw}} staat {{ui:sketch.construction}} aan: nieuwe lijnen zijn dan hulplijnen. Ze worden dun en gestreept getekend en horen nooit bij het lichaam. Zet het uit met de knop of met [[6]] (zolang er geen lijn wordt getekend). Een al getekende lijn wordt weer gewoon als je erop klikt en {{ui:sketch.makeSolid}} kiest; bij meerdere lijnen trek je er eerst met {{ui:sketch.select}} een kader omheen. Sluit daarna de omtrek en klik op {{ui:sketch.finishSketch}}.

Meer: [Hulplijnen](chapter:sketches#hulplijnen)

### Hoe hoog wordt een lichaam uit een schets, en hoe verander ik dat?

Stel {{ui:sketch.extrudeHeight}} direct in de balk bovenin de schets in (standaard 10 mm) voordat je op {{ui:sketch.finishSketch}} klikt. Daarna kun je het lichaam ook altijd selecteren en bij zijn eigenschappen {{ui:prop.height}} wijzigen, net als bij elke andere vorm.

Meer: [Er een lichaam van maken](chapter:sketches#er-een-lichaam-van-maken)

### Hoe maak ik een rand om een naam, zoals een offset in LightBurn?

Selecteer de tekst en klik bovenaan in de instellingen op {{ui:nameTag.makeLayers}}: de letters blijven bovenop en daaronder liggen bredere lagen in eigen kleuren. Stel in hoe ver elke laag buiten de letters uitsteekt, haal lagen weg met **–**, vink {{ui:nameTag.noHoles}} aan voor een onderlaag zonder openingen en voeg zo nodig {{ui:nameTag.keyring}} toe. Bij andere lichamen maakt {{ui:editor.tool.offset}} met {{ui:offset.sideways}} aangevinkt alleen de omtrek groter en blijft de hoogte gelijk.

Meer: [Lagen en naambordjes](chapter:text#lagen-en-naambordjes)

### Hoe krijg ik evenveel ruimte tussen mijn onderdelen?

Selecteer drie of meer onderdelen, druk op [[L]] ({{ui:editor.tool.align}}) en klik naast het middelste punt van een lijn op het bredere punt met aan beide kanten een streepje. De ruimte tussen aangrenzende randen is dan overal gelijk, ook als de onderdelen verschillend groot zijn; het eerste en het laatste blijven staan. Is de platte balk waarop ze staan ook geselecteerd en is die in die richting langer dan alle onderdelen, dan is de afstand tot zijn randen ook gelijk. Wil je één onderdeel herhalen met een afstand die je zelf intypt, gebruik dan {{ui:editor.tool.array}}.

Meer: [Gelijke tussenruimte](chapter:select-and-arrange#gelijke-tussenruimte)

### Hoe maak ik de bodem van een uitgehold lichaam dikker dan de wanden?

Zet in het venster {{ui:editor.tool.hollow}} de optie {{ui:shell.floorOwn}} aan en stel {{ui:shell.floorThickness}} in, bijvoorbeeld 4 mm onder wanden van 2 mm. Is het lichaam al hol, selecteer het dan en open {{ui:faceTool.title}} in de groep {{ui:editor.section.mirrorPattern}}, klik op de binnenkant van de bodem, kies {{ui:faceTool.direction.out}}, laat {{ui:faceTool.inset}} op 0 staan en zet {{ui:faceTool.depth}} op de extra dikte, bijvoorbeeld 2 mm voor een bodem van 4 mm onder wanden van 2 mm. Klik daarna op {{ui:faceTool.apply}}. De buitenmaten blijven zoals ze zijn.

Meer: [Een vlak naar buiten of naar binnen trekken](chapter:select-and-arrange#een-vlak-naar-buiten-of-naar-binnen-trekken)

### Hoe maak ik een inzet met vakjes voor een lade?

Voeg een doos toe die iets kleiner is dan de binnenkant van de lade, klik op {{ui:editor.tool.hollow}} en laat alleen {{ui:shell.side.top}} open. Klap {{ui:shell.extras}} uit en zet {{ui:shell.dividers}} aan: met {{ui:shell.dividersGrid}} stel je in hoeveel er dwars en in de lengte komen, met {{ui:shell.dividersManual}} zet je elke wand zelf, zodat de vakken verschillend groot kunnen zijn. Klik daarna op {{ui:shell.apply}}. Wil je de tussenschotten later aanpassen, open dan {{ui:editor.tool.hollow}} opnieuw bij die doos.

Begin je in plaats daarvan met de buitenste doos, vink dan {{ui:shell.insert}} aan: de tussenschotten worden een losse bak die erin past. Een lade met een open zijde krijgt alleen een losse bak zonder tussenschotten, dus print voor een ingedeelde lade de inzet als apart onderdeel en leg die erin.

Meer: [Lichamen uithollen](chapter:edges-and-hollowing#lichamen-uithollen)

### Waarom liggen de kopieën van een cirkelpatroon zo ver uit elkaar?

Een cirkelpatroon draait de kopieën rond een middelpunt, en de afstand van het onderdeel tot dat middelpunt is de straal. Zonder ingesteld draaipunt is het middelpunt het midden van de plaat. Een onderdeel buiten het midden krijgt daardoor een grote cirkel. Voor een strakke ring zet je {{ui:array.centerX}} en {{ui:array.centerY}} in het patroon op een punt naast het onderdeel, zo ver ervandaan als de straal van de ring moet zijn, of klik je vóór het openen van het patroon met {{ui:editor.tool.rotationPivot}} op een vlak dicht bij dat punt.

Meer: [Patronen: rij en cirkel](chapter:select-and-arrange#patronen-rij-en-cirkel)

### Hoe splits ik een onderdeel in meer dan twee stukken?

Selecteer het onderdeel, open {{ui:split.title}}, blijf op {{ui:split.modeSplit}} en zet {{ui:split.pieces}} op een getal van 2 tot 10. Alle sneden worden in één keer op gelijke afstand gemaakt, en elke snede krijgt de verbindingen die je hebt ingesteld. Is het onderdeel te groot voor je printer, kies dan in plaats daarvan {{ui:split.modeFit}}: dat snijdt tegelijk in X, Y en Z, in zo min mogelijk stukken die op de plaat passen.

Bij meer dan twee stukken kun je niet elke snede met de hand plaatsen. Voor sneden op je eigen plekken laat je {{ui:split.pieces}} op 2 staan en splits je, selecteer je daarna het stuk dat je verder wilt snijden en splits je dat op de volgende plek.

Meer: [Splitsen](chapter:solids-and-holes#splitsen)

### Hoe splits ik maar een deel van een model, bijvoorbeeld de muren van een huis zonder het dak?

{{ui:split.title}} snijdt alleen wat geselecteerd is, en het vlak gaat er altijd helemaal doorheen. Is het dak een eigen object, selecteer dan alleen de muren en splits die; het dak blijft heel. Zitten beide in een groep, klik dan eerst op {{ui:editor.tool.ungroup}}.

Is het huis één lichaam, haal dan eerst het dak eraf: zet {{ui:split.orientation}} op **Z**, schuif het vlak tot net onder het dak en splits. Selecteer daarna alleen het onderste deel en splits dat waar je wilt. Voor een tweede snede dwars op de eerste selecteer je beide helften.

Moet er maar op één plek gesneden worden, bijvoorbeeld een vinger van een figuur, gebruik dan {{ui:shape.box}} als snijgereedschap. Voeg hem toe, zet hem op {{ui:inspector.hole}} en plaats en draai hem zo dat hij alles voorbij de snede bedekt en verder niets: zijn vlak is het snijvlak. Selecteer het model en {{ui:shape.box}} en klik op {{ui:editor.tool.group}}. Wil je het afgesneden stuk als apart onderdeel houden, laat {{ui:shape.box}} dan op {{ui:inspector.solid}}, selecteer beide, klik op {{ui:editor.tool.cutOut}} met het model als {{ui:cutOut.host}}, zet {{ui:cutOut.keepBoth}} aan en stel {{ui:cutOut.clearance}} in op 0.

Meer: [Splitsen](chapter:solids-and-holes#splitsen)

### Hoe kies ik welke helft bij het splitsen de pennen krijgt?

Bij {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} en {{ui:split.connectors.snaps}} staan de pennen, de rand, de tong of de vinnen altijd op de helft achter de pijl van het snijvlak (de min-helft), en de gaten, uitsparing, groef of sleuf in de helft waar de pijl naartoe wijst (de plus-helft). Klik in het venster {{ui:split.title}} op {{ui:split.swapSides}} om het vlak ter plekke 180° om te draaien — de twee helften wisselen van rol zonder dat de snede verschuift. Een zwaluwstaart wisselt ze vanzelf bij een snede waar de min-helft ruimte heeft voor meer groeven dan de plus-helft, zoals bij een onderdeel dat aan één kant van de snede dikker is gemaakt; zo houdt elke snede zijn tongen.

Meer: [Splitsen](chapter:solids-and-holes#splitsen)

### Hoe maak ik een trechter of een holle kegel?

Neem de {{ui:shape.loft}} uit de vormenbibliotheek (onder {{ui:library.section.vessels}}). Zet beide contouren op {{ui:loft.round}}, geef de onderkant en de bovenkant een eigen breedte en lengte (je twee diameters), stel de hoogte en een {{ui:prop.loftWall}} in, bijvoorbeeld 3 mm: het lichaam wordt een buis die aan beide kanten open is. {{ui:prop.loftTopWall}} geeft de bovenkant een eigen wand, de verschuiving en de kanteling van de bovenkant laten hem opzij hellen, zoals bij een schenktuit, en {{ui:prop.loftSegments}} bepaalt hoe rond hij wordt.

Meer: [Loft](chapter:threads-and-mechanics#loft)

### Hoe krijg ik een Voronoi-patroon op een willekeurig lichaam?

Selecteer het lichaam, klik op {{ui:editor.tool.hollow}}, laat de richting op {{ui:shell.direction.inward}} staan en zet {{ui:shell.openWall}} aan: Voronoi-cellen worden dwars door de wand gesneden. {{ui:shell.openWallCell}} en {{ui:shell.openWallWeb}} bepalen hoe fijn het patroon is. Lukt het snijden niet, bijvoorbeeld bij een klein of plat lichaam, maak de cellen dan kleiner. {{ui:shape.vase}} en een {{ui:shape.egg}} dat open kan hebben dezelfde schakelaar in hun eigen instellingen.

Moet het patroon alleen op het oppervlak liggen, neem dan {{ui:inspector.surfaceTexture}} met het patroon {{ui:surfaceTexture.cells}}. Voor een vlakke plaat met cellen neem je {{ui:shape.patties}} met het patroon {{ui:patties.pattern.cells}}; met {{ui:prop.pattiesMode}} op {{ui:patties.mode.pieces}} en als {{ui:inspector.hole}} snijden ze de cellen in een ander lichaam zodra je beide groepeert.

Meer: [Lichamen uithollen](chapter:edges-and-hollowing#lichamen-uithollen)

### Hoe krijg ik een Voronoi-patroon op een ei dat open kan?

Plaats een {{ui:shape.egg}}, kies onder {{ui:prop.eggParts}} scharnierende, schroefbare, schuivende, klikkende of gebroken helften en zet {{ui:shell.openWall}} direct aan in de instellingen van het ei — {{ui:editor.tool.hollow}} is niet nodig omdat de helften al hol zijn. Naadring, verbinding, scharnierogen, lipje, platte onderkant en het gat voor het touwtje blijven dicht, en {{ui:shell.openWallSupportFree}} staat standaard aan voor printen zonder steunen.

Meer: [Ei](chapter:shapes#ei)

### Hoe verander ik een tekst nadat ik hem om een cilinder heb gewikkeld?

Het wikkelen bakt de tekst tot een mesh: de tekstinstellingen zijn dan weg en de tekst is niet meer te bewerken. Maak het wikkelen ongedaan met {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), pas de platte tekst aan en wikkel hem opnieuw met dezelfde diameter; de geschiedenisweergave kijkt verder terug. Voor de zekerheid: dupliceer de platte tekst vóór het wikkelen en verberg de kopie, dan kun je er altijd naar terug.

Meer: [Om een cilinder wikkelen](chapter:shapes#om-een-cilinder-wikkelen)

### Ik kan een onderdeel niet meer vinden. Waar is het?

Waarschijnlijk ligt het ver naast de plaat. Open de objectlijst ({{ui:editor.tool.showOutliner}} of [[Ctrl]]+[[Shift]]+[[O]]), klik op het onderdeel en druk op [[F]]: de weergave gaat ernaartoe, hoe ver weg het ook is. Om het terug op de plaat te zetten, typ je in de eigenschappen onder {{ui:inspector.position}} een 0 bij {{ui:prop.positionX}} en {{ui:prop.positionY}}. Is het oog naast de naam doorgestreept, dan is het onderdeel alleen verborgen; een klik op het oog toont het weer.

Meer: [De objectlijst](chapter:select-and-arrange#the-object-list)

### Hoe typ ik een eenheid of een percentage in een maatveld?

Elk lengteveld herkent een eenheid achter het getal (`mm`, `cm`, `m`, `in` of `"`, `ft` of `'`, `stud`) en rekent die om naar de eenheid van het veld – ook inchbreuken (`1 5/8 in`), meerdere eenheden (`1 ft 2 in`) en sommen (`1 in + 3 mm`). Bij breedte, lengte, hoogte en diameter geldt een percentage van de huidige waarde: `50%` halveert die, `110%` telt er een tiende bij op en `(40+10)%` werkt ook. Een som met een procentteken zoals `10+10%` blijft ongelezen omdat het 10,1 of 11 kan betekenen – typ in plaats daarvan `110%` of `10*1.1`.

Meer: [Vormen](chapter:shapes#de-instellingen-van-de-vorm)

### Hoe zet ik een tekst of een onderdeel op een ander onderdeel?

Selecteer het en druk op [[C]], of klik er met de rechtermuisknop op en kies {{ui:contextMenu.carry}}. Het volgt dan de muisaanwijzer en gaat liggen op het vlak eronder, ook op de bodem van een doos of een schuin vlak, zoals Cruise in Tinkercad. Een klik zet het neer, [[Esc]] laat het waar het was. {{ui:editor.tool.layFlat}} doet iets anders: het draait een onderdeel zo dat het vlak waarop je klikt op het werkvlak ligt.

Meer: [Plat op een vlak leggen](chapter:select-and-arrange#plat-op-een-vlak-leggen)

### Hoe zet ik een tekst vlak in een ander onderdeel?

Plaats de tekst zo dat hij zo diep in het onderdeel reikt als je hem wilt inleggen, met de bovenkant gelijk aan het oppervlak. Selecteer de tekst en het onderdeel, klik op {{ui:editor.tool.cutOut}}, laat {{ui:cutOut.clearance}} op 0 staan en klik op {{ui:cutOut.apply}}: het onderdeel krijgt een uitsparing in de vorm van de letters en de tekst blijft er vlak in staan, als een eigen lichaam dat je een andere kleur kunt geven of in een ander filament kunt printen. Een logo of elk ander massief lichaam werkt hetzelfde.

Meer: [Het ene lichaam uit het andere snijden](chapter:solids-and-holes#het-ene-lichaam-uit-het-andere-snijden)

### Is er een lijst van alle vormen en hun instellingen?

Ja. De [vormencatalogus (PDF)](https://layerling.com/downloads/layerling-shapes-nl.pdf) toont elke vorm uit de bibliotheek met alle instellingen: de beginwaarde, het bereik en wat de instelling doet. Hij wordt bij elke release opnieuw gemaakt.

Meer: [Alle vormen in één oogopslag](chapter:shapes#alle-vormen-in-een-oogopslag)

### Hoe laat ik een logo tot een bepaalde diepte in een onderdeel verzinken?

Plaats het logo, bijvoorbeeld een schets of een geïmporteerde SVG, voor het vlak waarin het moet komen, bijvoorbeeld boven een deksel; de twee hoeven elkaar niet te raken. Selecteer eerst het logo, dan het onderdeel, en klik op {{ui:editor.tool.punch}}. Kies {{ui:punch.depthLimit}}, stel {{ui:punch.depth}} in, bijvoorbeeld 1 mm, en klik op {{ui:punch.apply}}: het onderdeel krijgt een uitsparing met vlakke bodem in de vorm van het logo. Het logo blijft staan waar het staat; verwijder of verberg het als je het niet meer nodig hebt. Als er een stuk in een tweede kleur in de uitsparing moet liggen, stel dan een {{ui:punch.clearance}} in zodat het past.

Meer: [Een omtrek door een lichaam ponsen](chapter:solids-and-holes#een-omtrek-door-een-lichaam-ponsen)

### Hoe bouw ik een scheepsromp of vliegtuigromp uit zijn dwarsdoorsneden?

Teken elke dwarsdoorsnede (spant) als eigen schets of importeer haar als SVG, elk met één omtrek. Stapel ze plat liggend, elk op de hoogte waar het in de romp zit, selecteer ze allemaal, tot twaalf stuks, en klik op {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} in de instellingen leidt de wanden in één vloeiende lijn door alle doorsneden heen. Draai daarna het voltooide lichaam om de romp neer te leggen. Wil je later een dwarsdoorsnede aanpassen, open het lichaam dan met {{ui:group.edit}}.

Meer: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#doorsnijding)

### Hoe maak ik van een afbeelding een legpuzzel?

Leg de afbeelding als referentieafbeelding over een platte plaat en klik op {{ui:referenceImage.paint}} op de kaart ervan. Selecteer daarna de plaat en klik op {{ui:editor.tool.jigsaw}}. De kleuren blijven op de stukjes; exporteer als 3MF voor meer kleuren.

Meer: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#legpuzzel)

### Kan ik de vormenbibliotheek afdrukken?

Ja. Het onderdeel [Alle vormen in één oogopslag](chapter:shapes#alle-vormen-in-een-oogopslag) toont alle vormen uit de bibliotheek in hun secties met afbeelding en naam. De knop erboven drukt het overzicht apart af of slaat het op als pdf, met onder elke vorm een lijn voor je eigen aantekeningen.

Meer: [Alle vormen in één oogopslag](chapter:shapes#alle-vormen-in-een-oogopslag)

### Hoe zorg ik dat twee op elkaar geschroefde delen strak aangedraaid uitlijnen?

Zet beide delen op het werkvlak precies zoals ze vastgedraaid moeten zitten, met de markeringen op één lijn en de kopvlakken tegen elkaar. Selecteer beide delen en voer {{ui:inspector.matchThreads}} uit via het eigenschappenpaneel, het contextmenu of de opdrachtzoeker: layerling past {{ui:prop.threadStartAngle}} op één draad aan zodat de dragende flanken met opgenomen speling aansluiten. Stel {{ui:prop.threadStartAngle}} na een korte proefprint eventueel enkele graden bij als geprinte vlakken of olifantenvoet de aanslag licht verschuiven.

Meer: [Schroefdraad voor 3D-printen](chapter:threads-and-mechanics#schroefdraad-voor-3d-printen)

## Printen en exporteren

### STL, 3MF, OBJ of STEP: welke kies ik?

Voor de printer 3MF of STL. 3MF bewaart elk lichaam als onderdeel met naam en kleur; STL is één mesh in één kleur. OBJ bevat ook kleuren. STEP is voor andere CAD-programma's: het bevat de exacte geometrie met afrondingen en afschuiningen.

Meer: [Exporteren](chapter:files-and-saving#exporteren)

### Waarom is mijn STL tien keer te groot of te klein?

Een STL-bestand kent geen eenheid, alleen getallen. layerling schrijft ze in millimeters. Een programma dat ze als centimeters leest, toont het model tien keer te groot. Kies daar bij het importeren millimeters, of exporteer 3MF, dat zijn eenheid vermeldt. Is de 3MF ook te groot, controleer dan de eenheid in layerling: met {{ui:scale.centimeters}} bij {{ui:workspace.title}} betekent 10 dus 100 mm. Leest een programma de getallen als inches, dan lijkt het model 25,4 keer te groot: een onderdeel van 3,5 inch (88,9 mm) hoog komt binnen als ongeveer 90 inch. Kies daar ook millimeters.

Meer: [Exporteren](chapter:files-and-saving#exporteren)

### Mijn 3MF opent in de slicer op één plaat. Hoe krijg ik één plaat per onderdeel?

De 3MF van layerling bevat geen eigen platen: Bambu Studio en OrcaSlicer lezen de platen uit een 3MF alleen samen met de projectinstellingen, en die zouden je eigen printer-, filament- en procesprofielen vervangen, daarom laat de export ze weg. Druk na het openen in de slicer op **Arrange** (A): onderdelen die het grootste deel van het bed innemen, komen één per plaat. Of kies bij het exporteren onder {{ui:export.plates}} {{ui:export.platesEach}}: je krijgt een ZIP met één 3MF per plaat, of met {{ui:export.saveToShared}} de losse bestanden in de servermap.

Meer: [Exporteren](chapter:files-and-saving#exporteren)

### Kan ik iets ontwerpen dat groter is dan het printbed van mijn printer?

Ja: in {{ui:workspace.title}} onder {{ui:workspace.workplane}} gaat de lijst {{ui:workspace.size}} tot 2000 × 2000 mm, en bij {{ui:workspace.width}} en {{ui:workspace.length}} kun je elk tot 5000 mm invullen. Maak om te printen eerst een kopie met {{ui:dashboard.openCopy}} in het menu van het ontwerp op de startpagina, want de volgende stappen schuiven de onderdelen uit elkaar. Kies in de kopie op dezelfde plek je printer onder {{ui:workspace.printer}}: elke bouwplaat is dan zo groot als het printbed. Selecteer een onderdeel dat daarvoor te groot is en verdeel het met {{ui:split.modeFit}} in {{ui:editor.tool.split}}. Klik daarna, zonder iets te selecteren, op {{ui:editor.tool.buildPlates}} en in de balk op {{ui:plates.arrange}}; wat niet op een plaat past, blijft staan, en [[D]] zet geselecteerde onderdelen neer die in de lucht hangen.

Meer: [Bouwplaten](chapter:view-and-workplane#bouwplaten)

### Hoe komen mijn kleuren in de slicer?

Exporteer 3MF. Elk lichaam houdt zijn kleur, en een lichaam dat in meerdere kleuren is beschilderd, heeft de verf op zijn vlakken. Bambu Studio en OrcaSlicer vragen bij het openen hoe de kleuren aan je filamenten moeten worden gekoppeld. Elk lichaam komt binnen op het filament van zijn kleur, dat je in de slicer kunt wijzigen; bij een lichaam met meerdere kleuren zijn ook de vlakken beschilderd met hun filamenten, zodat ook OrcaSlicer en de slicers die daarop gebouwd zijn die kleuren overnemen. Het exportvenster toont de kleuren onder {{ui:export.colors.title}}, genummerd in de volgorde waarin de slicer er filament 1, 2, 3 … van maakt: komen kleuren in de print verwisseld uit, kijk dan welk filament elk nummer kreeg. Twee bijna gelijke kleuren worden toch twee filamenten; {{ui:export.colors.merge}} maakt er één van.
Twee willekeurige andere voeg je samen onder {{ui:export.colors.combine}}: kies de kleur die verdwijnt en de kleur die het wordt. Zo verdwijnt ook een kleur die je bijna overal hebt overgeschilderd, maar waarvan de laatste spikkels toch een eigen filament werden.
Importeer je de 3MF in een Bambu Studio-project dat al open is? Dan houdt Bambu Studio de filamenten van het project en schildert het de beschilderde vlakken met de nummers uit het bestand: een roze dat in het bestand filament 2 is, komt op filament 2 van het project. Kies daarom in het exportvenster voor elke kleur het nummer van het filament waarop die in je printer zit. Het ontwerp onthoudt deze nummers; een nummer dat geen kleur heeft, wordt in het bestand een ongebruikt filament, en {{ui:export.colors.renumber}} zet de kleuren terug in hun volgorde.

Neemt je slicer, bijvoorbeeld Creality Print, de kleuren van losse lichamen niet over, selecteer dan alle onderdelen, klik op {{ui:editor.tool.group}}, zet {{ui:inspector.multicolor}} aan ([[Shift+M]]) en exporteer opnieuw als 3MF. Liggen er vlakke kleurlagen op elkaar, houd ze dan liever als losse lichamen of als bundel: bij een groep kan de kleur in de slicer doorlopen in de lagen eronder. STL bevat nooit kleuren; PrusaSlicer 2.9 leest beschilderde 3MF-kleuren (tot 15), terwijl Cura 3MF-kleuren negeert en een kleurwissel op laaghoogte of aparte bestanden per kleur nodig heeft.

Meer: [In meerdere kleuren beschilderen](chapter:shapes#in-meerdere-kleuren-beschilderen)

### Hoe print ik twee materialen, zoals TPU en PETG, zodat ze aan elkaar blijven zitten?

Zet in de slicer **beam interlocking** (vergrendeling met balkjes) aan: waar de twee filamenten elkaar raken, print hij balkjes van het ene in het andere en wisselt hij om de paar lagen hun richting. OrcaSlicer, Bambu Studio en PrusaSlicer 2.9 hebben het; standaard staat het uit. Uit layerling zijn daarvoor twee lichamen nodig die elkaar zonder spleet raken: deel het onderdeel met {{ui:editor.tool.split}}, met {{ui:split.connectors}} op {{ui:split.connectors.none}}, geef elke helft een eigen kleur en exporteer 3MF. Houd ze in de slicer samen als delen van één object. Moet het model zelf ze ook vasthouden, kies dan {{ui:split.connectors.dovetail}}, zet {{ui:split.connectorClearance}} op 0 en schakel {{ui:split.dovetailChamfers}} uit. Print eerst een klein proefstuk, want niet elk paar materialen houdt even goed.

Meer: [Splitsen](chapter:solids-and-holes#splitsen)

### Mijn onderdelen passen niet in elkaar. Hoeveel speling hebben ze nodig?

Meestal 0,2 tot 0,4 mm, afhankelijk van de printer. De pastest meet het: print de kleine plaat met zeven gaten, zoek het krapste gat waarin de pen nog draait, en vul die waarde in als de speling van je printer. Nieuwe deksels, zwaluwstaarten en schroefdraden gaan daar dan van uit. Zitten de onderdelen in je ontwerp al in elkaar, klik dan op het paar in de lijst van {{ui:editor.tool.clearance}} en daarna op {{ui:fitPiece.make}}: alleen de plek die moet passen komt eruit, als twee kleine stukken om eerst te printen.

Meer: [De speling van je printer: de pastest](chapter:printing#de-speling-van-je-printer-de-pastest)

### Mijn bouwstenen zitten te vast of te los. Hoe vind ik de juiste passing?

Selecteer een steen en klik in de instellingen ervan op {{ui:workspace.fitTestMake}}. Er komen twaalf kleine stenen op de plaat, elk met een andere passing en het getal ervan op de voorkant. Print ze en probeer ze op stenen die je hebt. Vul het getal van de steen die het best houdt in bij {{ui:brick.play}} van een steen en klik op {{ui:brick.playForAll}}: alle stenen in het ontwerp krijgen deze passing, en nieuwe stenen beginnen ermee. Vergrendelde stenen en stenen in groepen houden hun eigen passing. Houdt aan de onderkant een ander getal beter, zet dan {{ui:brick.playUnderOwn}} aan en vul het in onder {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Als stenen loskomen waar alleen hun rand op noppen rust, verhoog dan {{ui:brick.wall}}.

Meer: [Bouwstenen](chapter:shapes#bouwstenen)

### Mijn bout past in de geprinte moer maar niet in het getapte gat. Waarom?

Een {{ui:thread.bore}} wordt op dezelfde manier gesneden als een {{ui:thread.nut}}, maar heeft eigen instellingen en neemt die van je moer niet over. Het makkelijkst: dupliceer de moer die past, zet {{ui:inspector.threadRole}} op {{ui:thread.bore}}, waarbij {{ui:prop.clearance}} en de axiale speling behouden blijven, en stel de lengte in. Kies daarna {{ui:editor.tool.ungroup}} bij het onderdeel, vervang de oude draad door deze en kies weer {{ui:editor.tool.group}}. Schroefdraad door een dik onderdeel is langer dan in een moer en draait zwaarder; blijft hij hangen, geef dan 0,1 mm meer {{ui:prop.clearance}}.

Meer: [Schroefdraad voor 3D-printen](chapter:threads-and-mechanics#schroefdraad-voor-3d-printen)

### Kan ik bewegende onderdelen controleren voordat ik ze print?

layerling simuleert geen beweging, scharnieren of stroming, maar je kunt de onderdelen stand voor stand controleren. {{ui:editor.tool.clearance}} toont voor elk paar of de onderdelen elkaar overlappen, raken of te krap staan. Zet bij een onderdeel dat draait het draaipunt op de as met {{ui:editor.tool.rotationPivot}}, typ een hoek onder {{ui:inspector.rotation}} en controleer opnieuw. Zo vind je alleen botsingen in de standen die je probeert.

Meer: [Speling controleren](chapter:measuring-and-notes#speling-controleren), [Draaien en het draaipunt instellen](chapter:select-and-arrange#draaien-en-het-draaipunt-instellen)

### Hoe controleer ik vóór het printen of een deksel op zijn doos past?

Selecteer het deksel of zijn doos en klik op {{ui:editor.tool.clearance}}. Een deksel dat je met {{ui:editor.tool.lid}} maakt, krijgt een eigen regel, ook als het naast de doos ligt: de controle zet het in gedachten gesloten op de doos en toont de smalste speling aan de zijkant. Gaat het deksel er niet op, dan verschijnt rood wat in de weg zit. Is de speling te krap, maak het deksel dan opnieuw met een grotere waarde bij {{ui:lid.gap}}. Schroefdeksels, schuifdeksels, gedeelde deksels en deksels met bajonet, scharnier, sluitingen of bandje staan als {{ui:clearance.kind.unchecked}} in de lijst; print daarvoor een klein proefpaar.

Meer: [Speling controleren](chapter:measuring-and-notes#speling-controleren)


### Hoe wijzig ik een deksel nadat ik de doos al heb aangepast?

Selecteer de doos of de groep waarin hij zit en open {{ui:editor.tool.lid}} opnieuw: het venster begint met de instellingen van het deksel. Wijzig wat je wilt, bijvoorbeeld {{ui:lid.slideSide}}, en druk op {{ui:lid.apply}}: het deksel wordt op zijn plaats aangepast, gaten en andere onderdelen blijven behouden en er wordt geen tweede deksel gemaakt. Alleen als je de eigen groep van de doos zelf opheft, wordt het deksel als een nieuw deksel gemaakt.

Meer: [Een deksel voor een open vorm](chapter:edges-and-hollowing#een-deksel-voor-een-open-vorm)

### Dekselscharnieren en sluitingen: welke moet ik kiezen?

Bij scharnieren onder {{ui:lid.hingeStyle}} opent {{ui:lid.hingeStyle.outside}} het verst en ondersteunt het penloze {{ui:lid.hingeSnap}}-clips en gedeelde deksels, verbergt {{ui:lid.hingeStyle.flush}} de scharnierdelen in de wand (opent tot ca. 140°) en draait {{ui:lid.hingeStyle.pivot}} een verzonken deksel op zijpennen (ca. 95°). Bij een kleine doos kan {{ui:lid.hingeDots}} zonder een pen die zou kunnen breken: twee nopjes klikken in het deksel. Bij sluitingen onder {{ui:lid.latchStyle}} trekt {{ui:lid.latchStyle.draw}} het stevigst aan (ideaal bij {{ui:lid.gasket}}), print {{ui:lid.latchStyle.snap}} zonder losse delen direct op het deksel en printen clipsluitingen met {{ui:lid.latchInPlace}} ook op hun plek. Print je in PLA en open je de doos vaak, kies dan {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} of {{ui:lid.latchStyle.hook}}, waar geen plastic buigt.

Meer: [Een deksel voor een open vorm](chapter:edges-and-hollowing#een-deksel-voor-een-open-vorm)

### Waarom zegt layerling dat een onderdeel niet in de printer past?

Het onderdeel steekt over de rand van de plaat uit of is hoger dan de gekozen printer kan bouwen. Het is alleen een hint en je kunt hem sluiten. Kies je printer in de instellingen, of verdeel een te groot onderdeel met {{ui:editor.tool.split}}. Wil je de melding niet zien, klik er dan op {{ui:status.bedOverhangOff}}.

Meer: [Als iets niet past](chapter:printing#als-iets-niet-past)

### Hoe pas en splits ik een Gridfinity-grondplaat voor mijn lade en printer?

Kies je printer in {{ui:workspace.title}}, schakel {{ui:prop.gridfinityLargePlate}} in (tot 16 × 16 eenheden) en vul de binnenmaten van de lade in bij {{ui:prop.gridfinityDrawerWidth}} en {{ui:prop.gridfinityDrawerDepth}}: layerling vult de lade met hele 42 mm-eenheden en een dichte rand min 0,5 mm speling. Klik daarna op {{ui:inspector.gridfinitySplit}} om de plaat langs de cellijnen in zo weinig mogelijk printbare stukken te snijden, gekoppeld met {{ui:prop.gridfinitySwallowtail}}-spieën, {{ui:prop.gridfinityClipNotches}}-clips of {{ui:prop.gridfinityPuzzle}}-lipjes zonder losse delen. Vink {{ui:inspector.gridfinitySplitOwnPlates}} aan om elk stuk op een eigen bouwplaat te leggen, en {{ui:inspector.gridfinitySplitStaggered}} of {{ui:inspector.gridfinitySplitStrips}} waar aangeboden.

Meer: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Waarom zakken gaten in de zijkant van een print bovenaan door?

Een liggend gat moet bovenaan overbrugd worden, en daar zakt het filament door. Een gat met een punt bovenaan voorkomt dat, omdat elke laag op de laag eronder rust. Voeg voor één gat de vorm {{ui:shape.teardrop}} toe, maak er een uitsparing van en groepeer die met het onderdeel. Open voor veel gaten {{ui:holePattern.title}} en kies bij {{ui:holePattern.form}} voor {{ui:holePattern.form.teardrop}}.

Meer hierover: [Druppelgat](chapter:threads-and-mechanics#druppelgat)

### Hoe maak ik een dunne pen of een schroefgat sterker?

Een dunne pen breekt vaak af waar hij op het onderdeel aansluit, omdat de wanden van de slicer daar ophouden en alleen de vulling doorloopt. Heel smalle sleuven binnen in het onderdeel helpen: de slicer legt er extra wanden omheen, en van buiten zie je niets. Voeg voor een pen twee vormen {{ui:shape.box}} van 0,3 mm dik toe, kruis ze in het midden van de pen en laat ze ongeveer 10 mm omhoog in de pen en even ver omlaag in het onderdeel doorlopen. Maak van beide een gat en groepeer ze met de pen en het onderdeel. Zet rond een schroefgat een {{ui:shape.tube}} met een wand van 0,3 mm, maak daar een gat van en groepeer het ook. Laat ongeveer 0,8 mm materiaal over tussen een sleuf en de buitenkant of het schroefgat, dat zijn twee lijnen van een nozzle van 0,4 mm. De sleuven moeten binnenin gesloten blijven: laat ze minstens 1 mm voor elk vlak eindigen, want een buis die helemaal doorloopt snijdt een losse huls uit het onderdeel. Hoe breed een sleuf moet zijn hangt af van de slicer en de nozzle, bekijk dus eerst het lagenvoorbeeld. Verschijnen daar geen extra wanden, maak de sleuven dan iets breder.

Meer: [Groeperen](chapter:solids-and-holes#groeperen)

### Waarom waarschuwt het gietmal-gereedschap voor ondersnijdingen, en wat kan ik doen?

Een ondersnijding is een plek waar het model boven de deelnaad breder is dan eronder, zodat een hard gietstuk niet uit een harde mal loskomt. {{ui:editor.tool.mold}} kleurt ondersnijdingen rood op het model en {{ui:mold.direction.auto}} kiest de openingsrichting met de minste ondersnijding (je kunt ook vrij kantelen met {{ui:mold.direction.free}}). Klemt een {{ui:mold.kind.twoPart}} toch, verplaats dan {{ui:mold.parting}} naar het breedste punt, draai het model, schakel over op {{ui:mold.pieces.four}} bij uitsparingen rondom of kies een buigzame siliconenmal ({{ui:mold.kind.box}} of {{ui:mold.kind.skin}}).

Meer: [Gietmallen en stansen](chapter:edges-and-hollowing#gietmallen-en-stansen)

## Over layerling

### Hoe is layerling gebouwd, en wat kost het?

layerling wordt fulltime ontwikkeld, elke dag, samen met AI-agenten. Een agent bouwt een wijziging, andere agenten bekijken die onafhankelijk, zoeken naar fouten en testen haar, en dan gaat ze terug naar de eerste om verbeterd te worden. Dat gaat in veel rondes heen en weer, en elke ronde duurt lang, omdat elke stap goed wordt gecontroleerd voordat er iets uitgaat. Modules die anderen aan layerling hebben bijgedragen gaan door precies dezelfde controles, en dat geldt ook voor meldingen en pull requests van gebruikers: de AI werkt aan alles.

layerling is gratis, heeft geen account nodig en blijft gratis. Maken is wel niet gratis: de AI-agenten erachter kosten elke maand veel geld, en layerling is een fulltime baan die ook een inkomen moet opleveren. Een [kleine bijdrage](support:) helpt om dat allemaal te betalen: het AI-werk, de server en de tijd van de ontwikkelaar.

Meer: [Zelf draaien](chapter:offline-and-install#zelf-draaien)

### Is layerling gratis, en mag ik verkopen wat ik ermee ontwerp?

layerling is vrije software onder de AGPL-3.0-licentie, zonder account. De licentie gaat over het programma: wie layerling wijzigt en via een netwerk aan anderen aanbiedt, moet ook de broncode aanbieden. Ze stelt geen voorwaarden aan de modellen die je maakt. Lettertypen en modellen die je importeert, houden hun eigen licenties.

Wil je het project steunen, dan helpt een [kleine donatie](support:) bij de server- en ontwikkelkosten. Ze is vrijwillig, en niets in layerling hangt ervan af.

Meer: [Zelf draaien](chapter:offline-and-install#zelf-draaien)

### Kan ik layerling gebruiken met een schoolklas?

Ja. Op layerling.com of geïnstalleerd als offline app start een klas zonder accounts of inloggen; {{ui:workspace.simpleMode}} (`?mode=simple`) maakt de werkbalk overzichtelijker voor jongere leerlingen, {{ui:workspace.classicLook}} sluit aan bij het raster en de belichting van Tinkercad, en startbestanden (`.lyl`) kunnen stap-voor-stap-[notities](chapter:measuring-and-notes#notities) en [{{ui:editor.attachments}}](chapter:files-and-saving#bijlagen) bevatten. Host je layerling zelf op een schoolnetwerk of cloudserver, dan houdt `LAYERLING_SHARED_PROJECTS_DIR` met `LAYERLING_NEW_DESIGNS_ON_SERVER=always` alle ontwerpen op de server, kunnen leerlingen sjablonen openen via {{ui:dashboard.openCopy}} en schermt `LAYERLING_USER_HEADER` achter Basic Auth of school-SSO elke leerling af in `.users/<user>/` op de server.
Met `LAYERLING_TEACHERS` zien de daar genoemde docenten ook een map {{ui:shared.studentsFolder}} en openen ze het ontwerp van elke leerling als kopie, zonder het bestand van de leerling te veranderen.

Meer: [layerling gebruiken op school en in de klas](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Hoe meld ik een fout of vraag ik om iets?

{{ui:editor.bugReport}} in de voettekst slaat een ZIP-bestand op met het ontwerp en een korte tekst over de versie, het webadres en de browser; er staat niets persoonlijks in, behalve het webadres als je een eigen kopie draait. Voeg het toe op het forum of in de discussies op GitHub. Vragen en wensen zijn op beide plekken welkom.

Meer: [Een fout melden](chapter:files-and-saving#een-fout-melden) en [Hulp en feedback](chapter:offline-and-install#hulp-en-feedback)

### Waar kan ik het logo van layerling downloaden?

Het beeldmerk, het woordmerk voor lichte en donkere achtergronden en het app-pictogram staan als SVG, transparante PNG en als één ZIP-archief op de [logopagina](/logos.html?lang=nl). Gebruik ze gerust in video's, uitleg, artikelen of forumberichten over layerling. Op dezelfde pagina staan ook profielbanners, bijvoorbeeld voor MakerWorld, en badges met “Made in layerling.com” voor de hoek van je modelfoto's.

Meer: [Hulp en feedback](chapter:offline-and-install#hulp-en-feedback)
