---
title: Ofte stillede spørgsmål
summary: Korte svar på det, folk oftest spørger om, om at gemme, store modeller, rundinger, AI og print, hver med vejen til den fulde forklaring.
contents: questions
---

Hvert svar er kort og slutter med det sted i denne vejledning, der forklarer det helt. Søgefeltet øverst finder et spørgsmål ud fra et hvilket som helst ord i det.

## Lagring og sikkerhedskopier

### Hvor gemmes mine designs, og er der en sky?

I browseren på din egen computer. Der er ingen konto og ingen sky, og intet uploades; hver ændring gemmer sig selv. Den, der kører layerling på sin egen server, kan også opbevare designs i en delt mappe dér.

Mere: [Hvor dine designs bor](chapter:files-and-saving#hvor-dine-designs-bor)

### Mine designs er væk. Hvad er der sket?

Designs ligger i én browser på én computer. De er væk, hvis browserens data for siden er blevet slettet, og de vises ikke i en anden browser eller på en anden computer. Chrome gør det, hver gang alle dets vinduer lukkes, også i den installerede app, hvis det er sat til at slette websitedata ved lukning; slå det fra under `chrome://settings/content/siteData`. Så vender temaet og de andre indstillinger også tilbage til standard. Safari på Mac, iPhone og iPad sletter en sides data efter syv dage uden besøg, medmindre layerling er installeret som app. Har du en sikkerhedskopi, henter {{ui:dashboard.restoreBackup}} på startsiden dine designs tilbage, med deres mapper og billeder. Står et designs kort der stadig, men indholdet mangler, åbner layerling det ikke tomt, så intet gemmes oven i det; hent det tilbage med {{ui:dashboard.restoreBackup}} eller {{ui:backups.title}}. Har designs mistet deres indhold, nævner {{ui:dashboard.backupAll}} dem før sikkerhedskopien, og sikkerhedskopimappen forbliver, som den er, så en ældre sikkerhedskopi, der stadig har dem, ikke overskrives.

Mere: [Dine designs, din sikkerhedskopi](chapter:files-and-saving#dine-designs-din-sikkerhedskopi)

### Hvordan sikkerhedskopierer jeg det hele, også af sig selv til en mappe?

{{ui:dashboard.backupAll}} på startsiden pakker alle designs i én ZIP-fil. Derudover gemmer layerling selv tidligere versioner af hvert design, og i Chrome og Edge kan det skrive hver af dem som en .lyl-fil i en mappe, du vælger. Versionerne i browseren forsvinder, når browserens data forsvinder, så de erstatter hverken ZIP-filen eller mappen.

Mere: [Tidligere versioner](chapter:files-and-saving#tidligere-versioner)

### Hvorfor siger browseren, at min sikkerhedskopimappe indeholder systemfiler?

Beskeden kommer fra browseren, ikke fra layerling, og betyder ikke, at der er noget galt med dine filer. Chrome og Edge åbner ikke selve mapperne Overførsler, Dokumenter og Skrivebord for nogen webside, uanset hvad der ligger i dem. Opret en mappe indeni, for eksempel "layerling backups" i Overførsler, og vælg den under {{ui:backups.folder}}. En mappe på et andet drev eller synkroniseret med skyen er endnu sikrere, fordi den overlever et defekt drev.

Mere: [Tidligere versioner](chapter:files-and-saving#tidligere-versioner)

### Hvordan sikkerhedskopierer jeg til en mappe på iPhone eller iPad?

På iPhone og iPad giver {{ui:dashboard.backupAll}} ZIP-filen videre til delingsmenuen. Vælg "Gem i Filer" dér og en mappe, for eksempel på iPad'en eller i iCloud Drive. Tager pakningen længere tid, åbner først et tryk på {{ui:status.backupShareNow}} i beskeden menuen, for Safari kræver et nyt tryk til det. Lukker du menuen uden at gemme, tilbyder beskeden {{ui:status.saveAsDownload}}. Som download spørger Safari, om filen skal hentes "på layerling.com"; det betyder: fra layerling.com.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#backing-up-and-passing-on)

### Filer fra Dropbox mangler i layerling på en iPad. Hvad gør jeg?

layerling ser kun det, appen Filer viser, fordi filvinduet på en iPad er systemets. Mangler der mapper eller filer dér, selv om Dropbox-appen viser dem, så åbn Dropbox på iPad'en, gå til Account → Settings → Files og vælg „Convert all to classic integration“. Åbn derefter Filer og se på Dropbox igen.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#backing-up-and-passing-on)

### Hvilke backup-ZIP-filer skal jeg gemme?

Hver ZIP fra {{ui:dashboard.backupAll}} indeholder alle denne browsers designs på det tidspunkt, med deres mapper og dine egne former, så den nyeste alene henter det hele tilbage. Ældre ZIP-filer skal du kun bruge til et design, du har slettet siden, eller til en ældre udgave af et design. Det rækker rigeligt at gemme de seneste par stykker og én om måneden.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#backing-up-and-passing-on)

### Hvordan tager jeg et design med til en anden computer eller browser?

Gem det som en .lyl-fil fra eksportvinduet, og åbn filen på den anden computer fra startsiden. For alle designs på én gang bruger du {{ui:dashboard.backupAll}} her og {{ui:dashboard.restoreBackup}} dér; designs, der allerede findes, tilføjes ikke to gange. Har sikkerhedskopien en nyere version af et design, der allerede findes, bliver du spurgt: {{ui:backupDiffers.replace}} eller {{ui:backupDiffers.copy}}. Sådan holdes to computere ens: {{ui:dashboard.backupAll}} på den ene, {{ui:dashboard.restoreBackup}} på den anden.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre)

### Hvad sker der, når jeg sletter browserens data?

De designs, der er gemt i den browser, slettes, og det samme gør de tidligere versioner, som layerling gemte dér. En ZIP-fil fra {{ui:dashboard.backupAll}}, dine .lyl-filer og en mappe til sikkerhedskopier på dit drev bliver ikke rørt. Tag først en sikkerhedskopi, og slet så.

Mere: [Dine designs, din sikkerhedskopi](chapter:files-and-saving#dine-designs-din-sikkerhedskopi)

### Mine indstillinger bliver ikke ved nye designs. Hvad gør jeg?

Ændringer i indstillingsvinduet gælder det design, der er åbent. For at hvert nyt design og hver STL- eller 3MF-fil, du åbner, starter med dem, skal du trykke på {{ui:workspace.makeDefault}} nederst i indstillingsvinduet; knappen viser derefter {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} i en forms egenskaber gemmer kun størrelse, indstillinger og farve for den slags form. En .lyl-fil har sine egne indstillinger med; {{ui:workspace.useMyDefault}} giver et sådant design dine. På layerling.com ligger standarden i browserens lager, så hvis browserens data ryddes, også når den lukkes, forsvinder den.

Mere: [Indstillingsvinduet](chapter:view-and-workplane#indstillingsvinduet)

### Hvordan genbruger jeg dele i andre designs?

En del, du vil sætte ind i mange designs, gemmer du under {{ui:myShapes.title}}: markér den, åbn formbiblioteket og klik på {{ui:myShapes.saveSelection}}. I ethvert design sætter du den ind med et klik eller ved at trække. Skal de markerede dele hellere blive deres eget design, som du bygger videre på, så brug {{ui:newFromSelection.command}} (eller [[Shift]]/[[Ctrl]]+klik på plusknappen); du kan lade det åbne design være uændret, fjerne de kopierede dele fra det eller åbne det nye design med det samme.

Mere: [Egne former](chapter:shapes#egne-former), [Nyt design fra markering](chapter:shapes#nyt-design-fra-markering)

### Hvordan kommer jeg tilbage til en tidligere tilstand?

Fortryd går tilbage trin for trin. Historikvisningen viser hvert trin med en skyder uden at ændre designet og kan lave et nyt design ud fra et hvilket som helst af dem. Til en tilstand fra tidligere i dag eller sidste uge åbner listen over tidligere versioner en gammel version som et nyt design og lader det nuværende være, som det er.

Mere: [Se tilbage: historikvisningen](chapter:select-and-arrange#se-tilbage-historikvisningen) og [Tidligere versioner](chapter:files-and-saving#tidligere-versioner)

### Kan STL og 3MF gå direkte i min projektmappe? Og hvordan får jeg en download igen?

I Chrome og Edge spørger den første eksport af et design, hvor der skal gemmes, og senere eksporter skriver i den samme fil uden at spørge. Selve designet (LYL) virker på samme måde, og [[Ctrl]]+[[S]] gemmer i dets fil igen. Firefox og Safari downloader altid; i browserens indstillinger kan du dog vælge, at den spørger, hvor hver fil skal gemmes. Vil du have en download hver gang, så slå {{ui:workspace.stlAsDownload}} til for STL og 3MF og {{ui:workspace.lylAsDownload}} for designet i indstillingerne.

Mere: [Eksport](chapter:files-and-saving#eksport) og [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre)

### Gem-dialogen lukkede, og der er ingen fil. Hvorfor?

Browseren melder en dialog, den ikke kunne bruge, på samme måde som en, du har annulleret, og en fil, som en virusscanner blokerer, kan heller ikke skrives. Meddelelsen øverst tilbyder så {{ui:status.saveAsDownload}}, som lægger filen i dine downloads. Vil du springe dialogen over for altid, så slå {{ui:workspace.lylAsDownload}} og {{ui:workspace.stlAsDownload}} til i indstillingerne.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre)

## Installation og opdateringer

### Er der en app, jeg kan downloade?

layerling installeres fra browseren: så får det sit eget ikon og vindue og starter uden netværk. Der er intet installationsprogram at downloade, og der kommer heller ikke et til Windows, macOS, iOS, iPadOS, Linux eller noget andet system: browserversionen kører allerede på næsten alle platforme, en version til hvert system skulle bygges forfra ved hver opdatering og koster penge, og apps til Apple-enheder kan kun bygges på Apple-enheder. Sådanne versioner ville ikke give nogen fordel i hastighed, sikkerhed eller andet, snarere det modsatte: de ville medføre ekstra ballast, fordi hver af dem skulle levere sin egen webserver. Originalen findes kun på layerling.com. **Download eller kør ikke et "layerling"-installationsprogram til noget system fra et andet websted:** det kommer ikke fra layerling og kan indeholde malware. For at være på den sikre side skal du altid kun hente layerling fra layerling.com. Vil du køre din egen kopi, er der en hurtig start til Windows, én til Mac og et Docker-image.

Mere: [Installér som app](chapter:offline-and-install#installer-som-app) og [Kør det selv](chapter:offline-and-install#k-r-det-selv)

### Virker layerling uden internet?

Ja, efter det første besøg starter det uden netværk, bedst installeret som app – når offline-kopien er gemt i baggrunden, er CAD-kernen også gemt på din computer. Kun de japanske og kinesiske tegnsæt og vejledningens billeder hentes efter behov. Af grænsefladens sprog indeholder offlinekopien engelsk og dem, du bruger her; vælg et andet én gang, mens du er på nettet, så virker det også offline.

Mere: [Installér som app](chapter:offline-and-install#installer-som-app)

### Hvordan får jeg en opdatering?

Af sig selv. En åben side opdager en ny version og viser et kort med, hvad der er nyt; {{ui:newVersion.reload}} gemmer først det åbne design og indlæser så den nye version. Startsiden viser også en nyere version.

Mere: [Opdateringer](chapter:offline-and-install#opdateringer)

### Hvordan kører jeg layerling på min egen computer eller server?

Der findes en hurtig start på én linje til Windows og Mac, et færdigt Docker-image (`henmedia/layerling` på Docker Hub og `ghcr.io/henmedia/layerling` til amd64 og arm64) samt en statisk eksport til enhver webserver. En statisk eksport skal ligge i roden af en adresse (ikke i en undermappe og ikke åbnet direkte fra disken); med en skrivbar `store`-mappe og PHP giver den også fælles projektlager. Med Docker eller Node slår `LAYERLING_SHARED_PROJECTS_DIR` delt serverlager til, og en lokal kopi indeholder også MCP-broen til AI-værktøjer.

Mere: [Kør det selv](chapter:offline-and-install#k-r-det-selv)

### Min egen kopi stopper med "JavaScript heap out of memory". Hvad nu?

Den lille server på din computer løb tør for hukommelse, mens den gjorde layerling klar. Det skete på computere med omkring 8 GB hukommelse; nyere versioner bruger meget mindre. Luk vinduet "layerling server", og start layerling med genvejen "Start layerling": den henter først opdateringen. Har du hentet layerling som ZIP-fil, så hent den aktuelle. Indtil din kopi kører igen, kan du bruge layerling.com, som ikke kræver en server på din computer. Designene fra din egen kopi vises ikke der, fordi browseren gemmer dem adskilt for hver adresse; de er ikke gået tabt.

Mere: [Kør det selv](chapter:offline-and-install#k-r-det-selv)

### Hvilke browsere og tablets virker?

Chrome, Edge, Firefox og Safari, på en computer, en tablet eller en telefon; 3D-visningen kræver WebGL. Et par ting kan kun Chrome og Edge: skrive i dine egne filer og mapper, mappen til sikkerhedskopier og åbne .lyl-filer med et dobbeltklik. På en tablet gør en finger det, som venstre museknap gør. Brave kan også skrive i dine egne filer og backupmappen, når du åbner `brave://flags`, sætter **File System Access API** til Enabled og genstarter Brave; der er det slået fra fra starten. På en tablet åbner et langt tryk højrekliksmenuen med {{ui:contextMenu.selectMultiple}}, to fingre zoomer og panorerer, og {{ui:camera.touchRotate}} samt knappen til berøringsgreb i visningslinjen forhindrer utilsigtede flytninger; en Apple Pencil eller S Pen arbejder mere præcist end en finger. På iPad eller iPhone bør du installere layerling via Del → ”Føj til hjemmeskærm”, så Safaris syvdagesregel ikke sletter dine designs.

Mere: [Fingre og pen](chapter:tablet-and-touch#fingre-og-pen)

### Hvorfor står min visningsbjælke i to kolonner?

Fordi 3D-visningen ikke er høj nok til én kolonne; i to kolonner havner ingen af knapperne under den nederste kant. Større betjeningselementer ({{ui:workspace.toolbarSize}}) kræver mere højde: i én kolonne vil bjælken have et browservindue på ca. 1030 px med mellemstore elementer og ca. 1430 px med store. Med {{ui:workspace.measureBar}} slået til er bjælken tre knapper kortere og bliver i én kolonne allerede fra ca. 920 px (mellem) eller 1270 px (stor).

Mere: [Visningsbjælken](chapter:view-and-workplane#the-view-bar)

### Min 3D-mus bliver ikke fundet eller drejer den forkerte vej. Hvad kan jeg gøre?

I Chrome eller Edge åbner du indstillingerne, klikker under {{ui:workspace.controls}} på {{ui:workspace.spaceMouseConnect}} og vælger enheden; det skal kun gøres én gang. Nogle 3D-mus finder browseren også som en spilcontroller: så tager layerling musen i brug, så snart du flytter hætten, uden det klik. Føles en retning forkert, sætter du kryds ved den under knappen; de to måder husker deres krydser hver for sig. Musens ekstra knapper bruges ikke. I Firefox og Safari, eller med 3DxWare, driveren fra 3Dconnexion, sætter du i stedet hak i {{ui:workspace.spaceMouse3dx}}: så flytter 3DxWare visningen i alle browsere, og musens knapper kan køre layerlings kommandoer, indstillet i 3DxWares indstillinger. Visningen forbliver altid vandret, så det flytter den ikke at vippe hætten til venstre eller højre.

Mere: [Bevæge dig rundt](chapter:view-and-workplane#moving-around)

### Mit design lukker, og startsiden vises, mens jeg flytter visningen. Hvorfor?

En mus med vippehjul kan sende »Tilbage« til browseren, når du trykker hjulet lidt skævt. Så længe du holder den midterste knap nede, ignorerer layerling Tilbage. Smider et vip eller en sideknap dig alligevel ud, så åbn indstillingerne og slå {{ui:workspace.browserBackLeaves}} fra under {{ui:workspace.controls}}.

Mere: [Bevæge dig rundt](chapter:view-and-workplane#moving-around)

### Et klik på Top på visningskuben drejer hele mit design rundt. Hvorfor?

Top drejer altid visningen, så pladens forside er nederst. Kiggede du før bagfra eller fra siden, svinger designet rundt for at komme dertil. Vil du beholde visningen drejet, som den står, så åbn indstillingerne og slå {{ui:workspace.viewCubeKeepsTurn}} til under {{ui:workspace.appearance}}: Top og Bund, og tasterne [[5]] og [[6]], ser så lige ned eller op og beholder drejningen, afrundet til nærmeste kvarte omgang.

Mere: [Udseende: visningen](chapter:view-and-workplane#appearance-the-view)

### Et klik på en side af visningskuben låser visningen. Hvordan drejer jeg den frit?

Med {{ui:workspace.viewCubeLocksSideView}} slået til (fra start er den slået fra) holder et klik på en side af visningskuben eller tasterne [[1]] til [[6]] visningen flad på den side, indtil du slipper den med [[Esc]], låsen på kuben eller samme side igen. Vil du i stedet dreje visningen frit med det samme, så åbn indstillingerne og slå {{ui:workspace.viewCubeLocksSideView}} fra under {{ui:workspace.appearance}}. Gælder for alle designs i denne browser.

Mere: [Udseende: visningen](chapter:view-and-workplane#appearance-the-view)

### Hvorfor flimrer to flugtende flader, eller hvordan ser jeg, at to flader flugter?

Åbn indstillingerne og find {{ui:workspace.flushFaces}} under {{ui:workspace.appearance}}. Som standard står den på {{ui:workspace.flushFacesHatch}}, som forhindrer flimren på flugtende flader og roligt markerer overlappende plane flader på valgte kroppe mod alle andre synlige kroppe med diagonal skravering (meget fine net over 20.000 trekanter springes over). Vælg {{ui:workspace.flushFacesCalm}}, hvis du foretrækker en rolig visning helt uden markeringer, eller {{ui:workspace.flushFacesFlicker}} for at få den tidligere flimren tilbage (varierer efter grafikkort og browser).

Mere: [Udseende: aksepile og kantlinjer](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Mål eller håndtag dækker min lille del. Hvordan skjuler jeg dem?

[[Q]] skjuler målene og [[Shift+Q]] håndtagene omkring markeringen; samme tast henter dem tilbage. Piletasterne og træk virker stadig, og holder du [[V]] nede, ses alt et øjeblik. Skal mere væk, for eksempel gitteret eller hjælpelinjerne, så brug {{ui:detail.title}} i visningsbjælken.

Mere: [Detaljeniveau](chapter:view-and-workplane#detaljeniveau)

### Hvordan flytter jeg en form lodret op eller ned med piletasterne?

Markér formen og tryk på [[Ctrl]]+[[↑]] eller [[Ctrl]]+[[↓]] ([[Cmd]] på Mac) for at hæve eller sænke den, uanset visningen. På grundpladen er det lodret op og ned; på et arbejdsplan, du har lagt, går bevægelsen vinkelret på det arbejdsplan. Piletasterne uden [[Ctrl]] flytter formen på arbejdsplanet og følger visningen: [[↑]] flytter altid væk fra dig. Set oppefra (visningskuben øverst til venstre, «Top») passer de præcis til retningerne på skærmen.

Mere: [Flytning med tastaturet](chapter:shapes#flytning-med-tastaturet)

### Kan jeg flytte værktøjspaneler eller menuer over på en anden skærm?

Nej. Fordi layerling kører i browseren i stedet for som et indbygget skrivebordsprogram, tillader browsere ikke at trække paneler uden for browservinduet over på en anden skærm, og de begrænser pop op-vinduer og separate vinduer, fordi de ofte misbruges – og hver browser håndterer dem forskelligt. At lægge interaktive menuer i egne browservinduer ville også ødelægge træk-og-slip af former til arbejdsplanet, fjerne tastaturfokus fra genveje og skabe browserspecifikke fejl. Til to skærme kan du bruge {{ui:camera.secondView}} i visningsbjælken til at åbne en ekstra 3D-visning af dit design i sit eget vindue; i hovedvinduet kan værktøjspanelerne flyttes frit eller foldes sammen, så der er plads til arbejdsplanet.

Mere: [En anden visning i sit eget vindue](chapter:view-and-workplane#en-anden-visning-i-sit-eget-vindue)

## AI

### Hvad er den nemmeste måde at sætte en AI op på?

Giv en AI, der kan arbejde på din computer, adressen `https://github.com/henmedia/layerling`, og bed den om at sætte layerling op med dets MCP-server for dig. Den skal bruge et program som fanen Code i Claude-appen, Claude Code, Codex, Antigravity eller Grok Build. Til Windows og Mac har vejledningen også trinene et for et.

Mere: [Trin for trin for begyndere](chapter:ai-with-mcp#trin-for-trin-for-begyndere)

### Hvorfor kan AI'en ikke nå layerling.com?

Broen mellem AI'en og editoren findes kun i en kopi af layerling, der kører på din egen computer. På layerling.com er den altid slået fra, og en chat i browseren kan ikke installere noget. Så AI'en skal bruge et layerling, der er startet lokalt, og et program, der taler MCP.

Mere: [Opsætning](chapter:ai-with-mcp#ops-tning)

### Er den installerede app en lokal kopi?

Nej, ikke hvis du har installeret den fra layerling.com: Det er stadig layerling.com i sit eget vindue, også selv om den starter uden internet. Ved en lokal kopi kører der en lille server på din computer, og gennem den taler AI'en med editoren via MCP; webappen har ingen sådan server. Efter hurtigstarten kører din egen kopi på `http://127.0.0.1:3000/`.

Mere: [Opsætning](chapter:ai-with-mcp#ops-tning)

### Hvilken AI virker, og hvad koster det?

Ethvert program, der taler MCP; vejledningen beskriver Claude, Codex, Antigravity og Grok Build. En chat på en hjemmeside eller i en mobilapp kan ikke nå layerling, fordi den ikke kan starte noget på din computer. layerling selv koster ikke noget. Hvad AI'en koster, bestemmer dens udbyder: fanen Code i Claude-appen er for eksempel en del af de betalte Claude-abonnementer.

Mere: [Opsætning](chapter:ai-with-mcp#ops-tning)

### Gemini CLI virker ikke længere – hvad nu?

Siden juni 2026 lader Google ikke længere private konti bruge Gemini CLI. Brug i stedet Google Antigravity, appen eller dens kommandolinjeværktøj `agy`: den finder selv layerling-skillen i projektmappen, og MCP-serveren skrives ind i dens globale konfiguration.

Mere: [Antigravity](chapter:ai-with-mcp#antigravity)

### Hvordan får min egen kopi opdateringer?

Starter du den med genvejen "Start layerling", henter den den nyeste version, hver gang den starter, MCP-serveren med. Er den startet på en anden måde, for eksempel af AI'en med `npm run dev`, forbliver den, som den er: start den fremover med genvejen, eller bed AI'en om at opdatere layerling (`git pull` og `npm install`) og starte den igen. Genstart bagefter også AI-klienten, så den ser nye værktøjer. Kører layerling stadig, åbner genvejen det bare igen: luk først vinduet "layerling server". Vinduet, som genvejen åbner, fortæller, om det opdaterede, eller hvorfor det sprang opdateringen over, for eksempel fordi filer i mappen er ændret. Vil du beholde versionen og springe opdateringen over, så opret en tom fil med navnet no-update.txt i layerling-mappen; slet den, så kommer opdateringerne igen. Du skal ikke bruge zip-filen fra udgivelsesnoterne.

Mere: [Opsætning](chapter:ai-with-mcp#ops-tning)

### Hvilke data går til udbyderen af AI'en?

Det, AI'en læser: objekterne i det åbne design og de billeder, den tager af visningen. Det går til udbyderen af dit AI-program ligesom alt andet, du skriver dér. Selve broen kører på din computer, og uden en AI forlader intet den.

Mere: [Hvad AI'en kan gøre](chapter:ai-with-mcp#hvad-ai-en-kan-g-re)

## Hukommelse, hastighed og historik

### Hvorfor bliver layerling langsomt med min STL?

En STL er et mesh af trekanter, og et meget stort mesh gør editoren langsommere, optager meget hukommelse og gør gemning langsom. layerling siger det efter importen fra 400.000 trekanter i ét mesh eller en million i hele designet. Forenkl meshet først, importér kun de dele, du har brug for, eller byg delen af layerlings egne former.

Mere: [Store mesh](chapter:files-and-saving#store-mesh)

### Hvorfor tager overfladestrukturer lang tid eller gør mit design langsomt?

{{ui:inspector.surfaceTexture}} opdeler emnet i et tæt trekantnet (op til 600.000 trekanter), og hvert fortrydelsestrin gemmer en kopi af nettet i hukommelsen. Læg kun strukturen på synlige flader med {{ui:inspector.surfaceFacesPick}} (øvrige flader beholder få trekanter), vælg en grovere {{ui:inspector.surfaceSpacing}} eller lavere {{ui:inspector.surfaceDetail}}, og læg strukturen på til sidst efter snit og afrundinger. Slå {{ui:workspace.fastMode}} til i indstillingerne for en mere flydende 3D-visning.

Mere: [Overfladestruktur](chapter:shapes#overfladestruktur)

### Hvorfor mangler der trin i min historik?

To ting gør den kortere. Indstillingen {{ui:workspace.savedHistory}} beholder 100 trin pr. design, medmindre du ændrer den, og ældre fjernes. Og når et design er for stort til at blive gemt med hele sin historik, gemmer layerling det med halvdelen af trinene, så halvdelen igen, og siger det til dig. Selve designet gemmes altid helt.

Mere: [Gemt historik](chapter:view-and-workplane#gemt-historik)

### Hvad gør jeg, når browserens lager er fuldt?

Luk eller genindlæs ikke fanen: dine nyeste ændringer findes kun dér. Gem først en kopi ved at eksportere som .lyl. Den røde besked i editoren har knappen {{ui:notice.designNotSavedSaveCopy}} til det: den downloader designet, som det er nu, uden historik, og det virker også, når lageret er fuldt. Skaf så plads: slet trin i historikvisningen, fjern designs, du ikke længere har brug for, eller sikkerhedskopiér dem og slet dem.

Mere: [Dine designs, din sikkerhedskopi](chapter:files-and-saving#dine-designs-din-sikkerhedskopi)

### Designet bliver ikke gemt, selv om lageret næsten er tomt. Hvad nu?

Ofte er browseren sat til at slette websitedata ved lukning: så giver den kun layerling.com omkring 300 MB, selv om den melder meget mere ledig plads, nægter at gemme når den plads er brugt, og kan også slette dine designs, når alle vinduer lukkes. Gem først dine designs: dette ved at eksportere som .lyl, de andre med {{ui:dashboard.backupAll}} på startsiden. Tillad derefter websteder at gemme data på din enhed (i Chrome under `chrome://settings/content/siteData`; det gælder også den installerede app). Kun hvis det ikke var årsagen, skal du slette webstedsdata for layerling.com i browserens indstillinger (i Chrome under `chrome://settings/content/all`), åbne layerling igen og hente det hele tilbage med {{ui:dashboard.restoreBackup}}. Kommer beskeden igen, så tjek, hvor meget ledig plads der er tilbage på disken. Den røde besked kan foldes sammen til en lille stribe med pilen øverst til højre og flyttes i sin titellinje.

Mere: [Dine designs, din sikkerhedskopi](chapter:files-and-saving#dine-designs-din-sikkerhedskopi)

### Hvor stort må et design være?

Der er ikke ét tal; det afhænger af, hvor designet ligger. I browseren sætter browseren grænsen, ikke layerling: Chrome og Edge lader et websted bruge op til 60 % af disken, som regel mange gigabyte til alle dine designs tilsammen. Ét design, som .lyl eller gemt i ét stykke, må være op til 512 MB pakket og 1 GB udpakket, og ét importeret mesh op til omkring 3,3 millioner trekanter. Med serverlager på din egen server er det også 512 MB pr. design. Det, der gør et design stort, er mest dets historik, for hvert trin beholder sine meshes. Den lille bjælke nederst i midten af vinduet viser, hvor tæt dit design er på det: den fyldes fra grøn over gul og orange til rød, når du peger på den, viser den historikkens størrelse og hvor fuldt browserens lager er, og et klik åbner historikkens trin med deres størrelse.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre)

### Mit design er for stort til at blive gemt. Hvad nu?

Dets historik og dets mesh fylder tilsammen for meget. Grænsen er 64 MB for projektets data som ren tekst, før den pakkes; det er ikke filens størrelse på disken, som kan være op til 512 MB pakket. Teksten skal læses ind i browserfanen i ét stykke og omdannes til objekter, hvilket bruger et multiplum af dens størrelse i hukommelsen, og en fane får kun nogle få GB, uanset hvor meget RAM computeren har. layerling har allerede prøvet med færre historiktrin, før det siger det. Slet historikken i historikvisningen, forenkl de tungeste importerede mesh, eller gem en .lyl med kun den nuværende tilstand. Den røde besked i editoren har knappen {{ui:historyView.delete}}, så du behøver ikke åbne historikvisningen for det. Hvis meddelelsen siger, at ét objekt er for stort, er et enkelt mesh eller en importeret fil mere, end en projektfil kan rumme: så er det ikke historikken, der står i vejen, og det hjælper kun at forenkle det mesh eller fjerne objektet.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre) og [Forenkling af et importeret mesh](chapter:files-and-saving#forenkling-af-et-importeret-mesh)

### Browseren er løbet tør for hukommelse. Hvad hjælper?

Det sker med mesh på millioner af trekanter, hvor ét trin kræver mere hukommelse, end en browserfane får. Reducér antallet af trekanter i importerede mesh med {{ui:editor.tool.simplify}}, luk andre faner, og prøv igen. En kortere historik hjælper også, når det sker, mens der gemmes. Den røde besked i editoren tilbyder {{ui:historyView.delete}} til det.

Mere: [Store mesh](chapter:files-and-saving#store-mesh)

### Et design åbner meget langsomt eller slet ikke. Hvad kan jeg gøre?

Som regel er dets historik af fortryd-trin blevet meget stor. {{ui:dashboard.openWithoutHistory}} i designets menu på startsiden læser kun den nuværende tilstand; de tidligere trin slettes for altid, så sikkerhedskopiér designet først, hvis du vil beholde dem. En tidligere version fra sikkerhedskopierne åbner som et nyt design.

Mere: [Sikkerhedskopiér og giv videre](chapter:files-and-saving#sikkerhedskopier-og-giv-videre)

### layerling hakker. Hvilke indstillinger hjælper?

{{ui:workspace.fastMode}} i indstillingerne slår skygger, kantlinjerne på alle legemer og kameraets efterløb fra og tegner kun visningen i skærmens opløsning. Tjek, at browseren bruger grafikkortet: på `chrome://gpu` eller `edge://gpu` skal der stå "Hardware accelerated" ud for WebGL. Store importerede mesh er den anden almindelige årsag.

Mere: [Når layerling føles langsom](chapter:view-and-workplane#nar-layerling-f-les-langsom)

### Editoren står stille eller regner længe. Vente eller genindlæse?

Vent først. Udskæringer, grupper og kantbehandlinger beregnes i baggrunden, og {{ui:status.computing}} vises, mens de kører; lange opgaver som udhuling stopper af sig selv med en besked og ændrer intet. Hvis CAD-kernen måtte genstartes, siger beskeden det, og du behøver ikke at genindlæse. Det er sikkert at genindlæse, fordi hver ændring gemmer sig selv, med én undtagelse: så længe den røde meddelelse {{ui:notice.designNotSavedTitle}} vises, skal du først eksportere en .lyl.

Mere: [Når layerling føles langsom](chapter:view-and-workplane#nar-layerling-f-les-langsom)

### layerling siger, at en del ikke kunne indlæses. Hvad nu?

En af programmets filer nåede ikke frem, eller kopien på din computer er beskadiget. Dine gemte designs er ikke berørt. Gå tilbage til startsiden, mens du har internet, og åbn designet igen: så henter layerling selv en beskadiget fil fra serveren. Bliver beskeden ved, så luk layerling helt, og start det igen et par minutter senere. Slet ikke browserens data af den grund: så forsvinder dine designs også.

Mere: [Opdateringer](chapter:offline-and-install#opdateringer)

### 3D-visningen forbliver tom, eller en besked siger, at den ikke kunne starte. Hvad nu?

Browseren kunne ikke starte WebGL, som tegner 3D-visningen. Årsagen ligger i browseren eller grafikdriveren, ikke i dit design, og dine gemte designs slettes ikke. Luk andre faner med 3D-indhold, og genstart browseren, slå hardwareacceleration til, tillad WebGL, hvis en indstilling for privatliv eller en udvidelse blokerer det, og opdatér browseren og grafikdriveren. En anden browser er en hurtig test.

Mere: [Når layerling føles langsom](chapter:view-and-workplane#nar-layerling-f-les-langsom)

## Importerede modeller

### Skifter fra et andet CAD-program: hvilke filtyper kan jeg importere, og hvad følger med?

Importer STEP, når dit CAD-program kan eksportere det: STEP bevarer nøjagtig CAD-geometri (afrundinger, faser og krumme flader virker direkte), delnavne, farver og samlinger som indlejrede bundter. STL, OBJ og 3MF indlæses som trekantnet (3MF og OBJ med `.mtl` eller ZIP bevarer farver, og flader malet i sliceren forbliver malede); kør {{ui:editor.tool.makeExact}} på tekniske net for at genskabe nøjagtige flader. Til 2D-omrids importerer DXF lukkede former i 4 mm højde med separate huller og ægte buer, SVG bliver et redigerbart 4 mm skitselegeme, og PNG/JPG-billeder spores til skitser.

Mere: [Import](chapter:files-and-saving#import)

### "Forenkl mesh" eller "Gør eksakt": hvilken skal jeg vælge?

{{ui:editor.tool.simplify}} beholder en andel af trekanterne, så en tung model bliver lettere; den forbliver et mesh. {{ui:editor.tool.makeExact}} genopbygger en model, der består af planer, cylindre, kegler og kugler, som et rigtigt CAD-legeme, så rundinger og faser følger rene kanter, og en STEP-eksport bærer rigtige flader. Det tager op til 400.000 trekanter; en figur eller en scanning forbliver et mesh. Til en stor teknisk del: forenkl først, med {{ui:simplify.keepEdges}} slået til, og gør den så eksakt.

Mere: [Forenkling af et importeret mesh](chapter:files-and-saving#forenkling-af-et-importeret-mesh) og [Gør et importeret mesh eksakt](chapter:files-and-saving#g-r-et-importeret-mesh-eksakt)

### Mit mesh har for mange trekanter til at blive skåret. Er det en fast grænse?

Nej. De 250.000 trekanter er kun standarden for at skære i importerede meshes, så langsommere computere ikke går i stå. Gem dit design, og klik så på knappen i beskeden, der hæver grænsen; efter en gruppering grupperer den straks igen. Du kan også selv indstille {{ui:workspace.booleanTriangleLimit}} i indstillingerne under {{ui:workspace.appearance}}, helt op til 5 millioner. På en hurtig computer tager et hul i et mesh med 600.000 trekanter nogle få sekunder; med 2 millioner kan det være 20 sekunder eller mere og flere GB hukommelse. Er det for meget for din computer, så gør først meshet mindre med {{ui:editor.tool.simplify}}.

Ofte behøver du slet ikke at gruppere: et hul, du lader være ugrupperet, skæres ud af hvert legeme for sig, når du eksporterer. Det går hurtigere, og en flerfarvet model som en litofani beholder sine farvelag, som en gruppering ville samle til ét legeme. Tager eksporten stadig lang tid, og rører legemerne kun hinanden, så sæt flueben ved {{ui:export.keepOverlaps}} i eksportvinduet.

Mere: [Forenkling af et importeret mesh](chapter:files-and-saving#forenkling-af-et-importeret-mesh)

### Hvorfor mislykkes en udskæring, eller hvorfor er mit mesh "ikke vandtæt"?

Der kan kun skæres i et legeme, når dets overflade er lukket. Har et importeret mesh huller, navngiver layerling delen og antallet af åbne kanter og udelader den. Små huller lukker det selv; større skal repareres i det program, modellen kommer fra, eller i et værktøj til reparation af mesh. Printtjekket viser, hvilket legeme der er åbent.

Mere: [Tjek printet](chapter:printing#tjek-printet)

### Hvordan importerer jeg en SVG på den rigtige måde?

En SVG kommer ind som en skitseform, 4 mm høj, og dens punkter kan ændres i skitsetilstand. Tast bredden i millimeter i importvinduet, før du importerer; uden et tal beholder den sin egen størrelse. Et omrids, der krydser sig selv, kommer ind med et hul dér, hvor det dækker sig selv, som midten af en femtakket stjerne tegnet i én streg; en form, der ikke kan bygges til en solid, udelades og tælles. Saml så stykkerne, og luk omridsene i tegneprogrammet, og importér igen. Kan omridsene ikke bygges til et nøjagtigt legeme, kommer SVG-filen ind som et net, og editoren siger det: et net har ingen fyldindstillinger og ingen {{ui:nameTag.makeLayers}}. Konvertér tekst til kurver i tegneprogrammet først: bogstaver, der stadig er tekst, bliver ikke læst.

Mere: [Import](chapter:files-and-saving#import)

### Hvordan får jeg omridset eller silhuetten af en SVG i flere farver?

En SVG i flere farver kommer ind som ét legeme pr. farve, så dens fyld kan ikke indstilles for dem alle på én gang. Vælg alle dens dele og klik på {{ui:camera.sketchFromOutline}} i visningsbjælken: deres samlede omrids set oppefra bliver en ny skitse, og {{ui:sketch.finishSketch}} gør den til et legeme. I dets egenskaber udelader {{ui:prop.sketchSilhouette}} hullerne, og {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} gør det til en ydre linje. De farvede dele forbliver som de er.

Mere: [Fyld og silhuet](chapter:sketches#fill-and-silhouette)

### Hvordan gør jeg en hul importeret model massiv?

En model, der er eksporteret med væg og tomt indre, består af to overflader: den ydre og den indre skal. De hører sammen, så {{ui:inspector.separateParts}} skiller dem ikke ad. Sæt en enkel form, f.eks. en kasse eller en kugle, ind i modellen, så den dækker hele det tomme indre uden at stikke ud af væggen, markér begge, og klik på {{ui:editor.tool.group}}: så er modellen massiv.

Mere: [Gruppering](chapter:solids-and-holes#gruppering)

### Kan jeg udglatte et mesh eller flytte enkelte punkter?

Nej. layerling er lavet til eksakte legemer, så der er intet værktøj til at udglatte eller modellere en overflade eller trække i enkelte punkter. Udglat en scanning eller en figur i MeshLab eller Blender, før du importerer den. Et sted på en del kan stadig udbedres her: {{ui:editor.tool.deleteFace}} fjerner en bule eller en runding fra et legeme med eksakte flader, {{ui:faceTool.title}} skubber en plan flade ud eller ind, og {{ui:editor.tool.hull}} over to små kasser, en på hver side af et trin, udfylder trinnet. Det, der stikker ud, skærer du væk med en form, der er sat til {{ui:inspector.hole}}.

Mere: [Slet flader](chapter:edges-and-hollowing#slet-flader) og [Skub en flade ud eller ind](chapter:select-and-arrange#skub-en-flade-ud-eller-ind)

## Rundinger og faser

### Hvordan runder jeg hjørnerne på en kasse eller plade?

Til en ny del tager du {{ui:shape.roundedBox}} fra {{ui:library.section.basic}}, eller en {{ui:shape.box}}, der bliver til en, så snart du runder den. {{ui:prop.cornerFillet}} i egenskaberne, eller prikken på modellen, sætter radius på de fire lodrette hjørner, og de forbliver runde, når du ændrer størrelsen. {{ui:prop.topBottomFillet}} runder også kanterne foroven og forneden; lad den stå på 0 til en flad plade. På et legeme, der allerede findes: vælg det, klik {{ui:editor.tool.fillet}}, derefter {{ui:edge.verticalEdges}}, sæt størrelsen og klik {{ui:edge.apply}}.

Mere: [Fasning og runding af kanter](chapter:edges-and-hollowing#fasning-og-runding-af-kanter)

### Hvorfor kan en runding ikke anvendes?

Som regel er den for stor til stedet: den ville løbe ind i nabofladerne, eller kanten krummer skarpere end radius. En eller to millimeter mindre er ofte nok, og ved spidse vinkler kræver en runding mere plads, end dens radius lader ane. Kan kanterne ikke rundes sammen, så tag færre ad gangen; den kant, der står i vejen, tegnes rød. {{ui:edge.findLargest}} finder størrelsen for dig.

Til udvendige kanter er der også en omvej: byg en enkel form med samme omrids og samme mål, f.eks. en kasse eller en kapsel, affas eller afrund den, læg den præcist over dit emne, vælg begge, og klik på {{ui:editor.tool.intersect}}. Kun det, de har til fælles, bliver tilbage, så dit emne får de samme kanter. Den vej kan der kun fjernes materiale.

Mere: [Fasning og runding af kanter](chapter:edges-and-hollowing#fasning-og-runding-af-kanter)

### Hvorfor er mine rundinger væk, efter at jeg har ændret skitsen?

Ændrer du skitsen med {{ui:inspector.editSketch}}, bygges legemet på ny og får nye kanter. layerling lægger rundinger og faser igen på de kanter, der ligger, hvor de gamle lå, så længe legemet har lige så mange kanter som før. Med et hjørne mere eller mindre udelades de, og beskeden siger hvor mange. Fortryd bringer det hele tilbage.

Mere: [Lav en form af det](chapter:sketches#lav-en-form-af-det)

### Hvorfor kan jeg ikke vælge nogle af kanterne på en importeret model?

STL, OBJ og 3MF indeholder kun trekanter, og kantværktøjerne virker på mesh med op til 4.000 trekanter. {{ui:editor.tool.makeExact}} gør en teknisk del til et rigtigt CAD-legeme, hvor en boring har én rund kant, som en runding kan følge. En STEP-fil har eksakt geometri fra begyndelsen.

Mere: [Gør et importeret mesh eksakt](chapter:files-and-saving#g-r-et-importeret-mesh-eksakt)

### Hvordan faser eller afrunder jeg åbninger på et emne med overfladestruktur eller et tæt mesh?

{{ui:inspector.surfaceTexture}} gør en form til et tæt trekantsnet over grænsen på 4.000 trekanter i {{ui:editor.tool.chamfer}} og {{ui:editor.tool.fillet}}, og {{ui:editor.tool.simplify}} ned til 4.000 trekanter ville ødelægge fine riller eller mønstre. Læg i stedet strukturen på til sidst: ophæv grupperingen, klik på {{ui:inspector.surfaceRemove}} ([[Alt+X]]) for at få den glatte eksakte form tilbage, gruppér den med hullerne, brug {{ui:editor.tool.chamfer}} eller {{ui:editor.tool.fillet}} på kanterne, og påfør {{ui:inspector.surfaceTexture}} til allersidst (lad {{ui:inspector.surfaceInside}} være slået fra, eller brug {{ui:inspector.surfaceFacesPick}}, så kun ydersiderne får mønstret). På et importeret STL-mesh kan du sætte en {{ui:shape.cylinder}} som hul flugtende med åbningen, sætte højden til fasens mål, slå {{ui:inspector.keepProportions}} til under {{ui:inspector.taper}}, gøre {{ui:prop.topWidth}} to gange fasen bredere end {{ui:prop.bottomWidth}} og gruppere for at skære en 45°-fas direkte i meshet.

Mere: [Overfladestruktur](chapter:shapes#overfladestruktur) og [Fasning og runding af kanter](chapter:edges-and-hollowing#fasning-og-runding-af-kanter)

## Grupper, huller og størrelser

### Hvorfor bliver huller ovale, når jeg strækker en gruppe?

En gruppe, der ændres i størrelse, strækker alt i den, som om det var tegnet på gummi. Vælg {{ui:inspector.groupResizeKeepParts}} under {{ui:inspector.groupResize}} i gruppens indstillinger: dele, der når tværs over gruppen, strækkes, og huller og små dele beholder deres størrelse og deres afstand til den nærmeste side.

Mere: [Ændre størrelse på en gruppe: huller og små dele bevares](chapter:solids-and-holes#ndre-st-rrelse-pa-en-gruppe-huller-og-sma-dele-bevares)

### Hvorfor bliver min svalehale større, når jeg gør den til et hul?

For at den anden halvdel kan glide ind: Som hul bliver en {{ui:shape.dovetail}} større på hver side med værdien i {{ui:prop.dovetailClearance}}, 0,2 mm fra starten. Den viste bredde og længde er stadig dem fra den massive form. Det samme gælder {{ui:shape.profileBar}}. Har du kun brug for et trapez, så sæt {{ui:prop.dovetailClearance}} til 0, så er hullet præcis lige så stort som den massive form. Sidder delen i en gruppe, så åbn den med {{ui:group.edit}} og vælg delen.

Mere: [Svalehale](chapter:threads-and-mechanics#svalehale)

### Hvordan drejer jeg svalehalerne, når jeg deler en del?

I indstillingerne for svalehalen, ikke med planet: med {{ui:split.connectors.dovetail}} valgt skal du slå {{ui:split.dovetailAutoTurn}} fra og indstille {{ui:split.dovetailTurn}}. 0 lægger tungerne på langs, 90 på tværs, og en vinkel derimellem drejer dem tilsvarende. {{ui:split.connectorCount}} bestemmer, hvor mange tunger der står ved siden af hinanden. Det hjælper ikke at dreje hele designet, for den automatiske retning følger snitfladen.

Mere: [Deling](chapter:solids-and-holes#deling)

### Hvorfor beholder mit gevind den samme størrelse, når jeg gør en gruppe større?

Et gevind i en plade eller uden en rund væg omkring sig beholder sin størrelse, så skruen stadig passer. Et gevind på væggen af en rund krop, som en dåse eller et låg, vokser i diameter med den, når du gør gruppen ens større i begge retninger på tværs af aksen. Stigningen forbliver den samme. Ændr størrelsen på begge halvdele (dåse og låg) ens, så de stadig passer sammen. Vil du selv sætte diameteren, så åbn gruppen eller ophæv grupperingen, vælg gevindet og indtast diameteren. Et gevindhul, der er skåret direkte i en tynd rund ring uden sin egen boring, vokser også med ringen.

Mere: [Ændre størrelse på en gruppe: huller og små dele bevares](chapter:solids-and-holes#ndre-st-rrelse-pa-en-gruppe-huller-og-sma-dele-bevares)

### Hvorfor måler mit gevindhul mindre end det mål, jeg skrev?

Bredden, der vises på et gevindhul i visningen, omfatter fasen ved mundingen, og den er bredere end selve gevindet. Skriver du 97,5 mm der, bliver et gevind med en stigning på 2 mm cirka 95,3 mm, og stigningen ændrer sig også en smule. Skriv i stedet målet i {{ui:prop.diameter}} i egenskabspanelet, både for hullet og for den bolt, der passer til, og giv begge samme værdi i {{ui:prop.pitch}}. {{ui:prop.clearance}} lægges så til hullet og gør det bredere, aldrig smallere. Målt hen over gevindets spidser er ethvert gevindhul smallere end sin diameter. Er hullet smallere i den ene ende end i den anden, er gevindet konisk, ofte fra en NPT-rørstørrelse, hvis mål blev ændret senere. Klik på {{ui:inspector.threadMakeStraight}} i egenskaberne, både for hullet og for bolten. {{ui:prop.clearance}} gælder kun for {{ui:thread.bore}}: en {{ui:thread.rod}} brugt som hul har intet spillerum. Linjen under {{ui:prop.diameter}} viser begge bredder, og {{ui:thread.counterpart}} tilføjer en del, der passer, med spillerum.

Mere: [Gevind til 3D-print](chapter:threads-and-mechanics#gevind-til-3d-print)

### Hvorfor forbliver min cylinder rund, når jeg trækker i én side?

En cylinder har kun én diameter, så hvert håndtag ændrer begge sider på én gang, uanset om {{ui:inspector.keepProportions}} er slået til. Vil du have en oval, så vælg cylinderen og klik på {{ui:inspector.makeEllipse}} i dens egenskaber: den bliver til en {{ui:shape.ellipse}}, det samme legeme, hvis længde og bredde du derefter indstiller hver for sig. En cylinder med affasning, runding eller væg, en viklet, opskåret eller grupperet cylinder, eller en der allerede er gjort til et mesh, kan ikke ændres sådan; brug {{ui:shape.ellipse}} fra starten i de tilfælde.

Mere: [Formens indstillinger](chapter:shapes#formens-indstillinger)

### Størrelsen på min del ændrer sig, når jeg drejer musehjulet. Hvordan undgår jeg det?

Når du har klikket i et talfelt, ændrer musehjulet tallet, så længe markøren er over feltet, med [[Ctrl]] i små trin. Klik på et tomt sted efter indtastningen, så reagerer feltet ikke længere. Vil du beskytte størrelsen varigt, så vælg delen og klik på skjoldet øverst i indstillingerne ({{ui:contextMenu.lockShape}}), eller tryk [[Ctrl]]+[[Shift]]+[[L]]: Delen kan stadig flyttes, drejes og grupperes, men beholder sin størrelse. Det samme klik eller den samme genvej låser den op igen. [[Ctrl]] (på Mac [[Cmd]]) sammen med musehjulet zoomer ingen steder i editoren på selve browsersiden; brug [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] og [[Ctrl]]+[[0]], hvis du vil zoome siden.

Mere: [Valg](chapter:select-and-arrange#selecting)

### Hvorfor mislykkes gruppering, eller hvorfor har resultatet sprækker?

Enten er en del ikke lukket, og så nævner beskeden den, eller også mødes to dele næsten uden rigtigt at røre hinanden. Opløs gruppen, justér delene præcist, eller ændr en størrelse eller en position en smule, og gruppér igen. Meget tætte mesh over grænsen for at skære i importerede mesh samles slet ikke.

Mere: [Gruppering](chapter:solids-and-holes#gruppering)

### Hvorfor forsvandt en del, da jeg grupperede?

I en gruppe skærer hullerne i alle massive legemer i gruppen, som de rører. En del, der hører til inde i et hul, fx en bøsning i en boring, bliver også skåret væk, hvis du grupperer det hele på én gang. Ophæv gruppen igen med [[Ctrl]]+[[Shift]]+[[G]], gruppér først legemet med dets huller, markér derefter den gruppe sammen med delen, og gruppér igen. Hullerne i den første gruppe skærer så kun i det, der er i den.

Mere: [Gruppering](chapter:solids-and-holes#gruppering)

### Hvorfor kan jeg ikke opløse en gruppe?

Gruppen eller bundtet er låst, eller formen er låst (hængelåsen eller skjoldet øverst i indstillingerne lyser, og der sidder en hængelås ved håndtagene). Lås op med [[Ctrl]]+[[L]] (eller [[Ctrl]]+[[Shift]]+[[L]] for formlåsen), eller klik på hængelåsen eller skjoldet i indstillingerne eller objektlisten; så virker {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) og {{ui:inspector.separateParts}} igen.

Hvis deling, skalering eller redigering af en gruppe afvises med en besked, der nævner en del i gruppen, har den del låst form (dens skjold ses, når gruppen foldes ud i objektlisten). Vælg gruppen og tryk [[Ctrl]]+[[Shift]]+[[L]] eller klik på dens skjold for at låse gruppen og alle formlåste dele i den op på én gang.

Mere: [Gruppering](chapter:solids-and-holes#gruppering)

### Hvordan ændrer jeg én del inde i en gruppe?

Vælg gruppen, og tryk [[E]], eller dobbeltklik på den. Så ligger delene hver for sig og kan ændres; når du afslutter, bygges gruppen igen. Rundinger og faser, der var lagt på hele gruppen, går tabt, når den bygges igen.

Mere: [Redigering af en gruppe](chapter:solids-and-holes#redigering-af-en-gruppe)

### Kan jeg forbinde kopier, så en ændring af én ændrer dem alle?

Nej, og det er med vilje. I layerling arbejder du direkte med legemerne: det, du ser, er det, du har, og en ændring af én del ændrer aldrig en anden bag din ryg. layerling er ikke et parametrisk CAD-program og vil heller ikke være det. Forbindelser mellem dele ville rejse spørgsmål i næsten hvert værktøj (huller i grupper, spejling, afrunding af kun én kopi, eksport), gøre layerling sværere at bruge, især for begyndere, og ville være et meget stort stykke arbejde at bygge og holde i gang. Vil du ændre mange kopier på én gang, så vælg dem alle: en størrelse, du skriver i deres indstillinger, gælder for hver af dem, og hver bliver, hvor den er.

Mere: [Ændre flere dele på én gang](chapter:select-and-arrange#ndre-flere-dele-pa-en-gang)

### Hvorfor virker en beskyttet zone ikke, når jeg ændrer en dels størrelse med håndtagene?

En beskyttet zone virker kun med de kommandoer, der skalerer eller deformerer en del omkring den: {{ui:scalePercent.title}} (højreklik på delen), udstrækning og {{ui:inspector.deformKeepingZones}} til en tilspidsning, vridning eller hældning. Hvis du trækker i et håndtag eller skriver en størrelse, skalerer layerling hele delen som altid, og zonen har ingen virkning. Tjek også, at zonen overlapper delen, og at {{ui:inspector.keepShapeZone}} er sat i zonens egenskaber.

Mere: [Skalér med procent](chapter:select-and-arrange#skaler-med-procent)

### Hvordan får jeg én del tilbage fra en tidligere tilstand?

Åbn historikvisningen, flyt skyderen til den tilstand, der stadig havde delen, klik på delen, og vælg {{ui:historyView.bringBack}}. En kopi lander i det nuværende design, som delen var, og hvor den var, med tidspunktet i navnet.

Mere: [Se tilbage: historikvisningen](chapter:select-and-arrange#se-tilbage-historikvisningen)

### Hvordan fylder jeg et hul, jeg ikke længere har brug for?

Er hullet stadig en del af en gruppe, så skil gruppen ad med {{ui:editor.tool.ungroup}}, slet den form, der laver hullet, og gruppér resten igen. Hører det til selve formen, så vælg formen, klik på {{ui:editor.tool.deleteFace}}, hold [[Shift]] nede og klik inde i hullet, så hele dets væg er valgt, og tryk derefter [[Delete]]: fladerne omkring det lukker åbningen. Klik på hver væg i et kantet hul, og i et hul med bund også på bunden. En importeret STL-, OBJ- eller 3MF-fil skal først bruge {{ui:editor.tool.makeExact}}. Siger layerling, at åbningen ikke kan lukkes, så sæt din egen solid ind i hullet og gruppér de to.

Mere: [Slet flader](chapter:edges-and-hollowing#slet-flader)

### Hvordan sætter jeg et hul midt i en trekant?

{{ui:editor.tool.align}} centrerer allerede en tresidet {{ui:shape.polygon}} på dens naturlige geometriske centrum — det punkt, der ligger lige langt fra alle tre hjørner, hvor en aksel eller skrue skal sidde. Centrér hullet med {{ui:editor.tool.align}} fra venstre mod højre og forfra og bagud, så sidder det lige i midten uden ekstra forskydning. De tre sider på en {{ui:shape.polygon}} er lige lange, når {{ui:prop.length}} er {{ui:prop.width}} gange 0,866: med en bredde på 30 mm giver det en længde på 25,98 mm.

Mere: [Placering og justering af former](chapter:shapes#tilf-j-en-form)

### Hvorfor er mine skitselinjer tynde og stiplede, og hvorfor kommer der ingen form ud af dem?

{{ui:sketch.construction}} er slået til i gruppen {{ui:sketch.group.draw}}: nye linjer er så konstruktionslinjer. De tegnes tynde og stiplede og er aldrig en del af formen. Slå det fra med knappen eller med [[6]] (når der ikke tegnes en linje). En linje, du allerede har tegnet, bliver almindelig igen, når du klikker på den og vælger {{ui:sketch.makeSolid}}; ved flere linjer trækker du først en ramme om dem med {{ui:sketch.select}}. Luk derefter omridset, og klik på {{ui:sketch.finishSketch}}.

Mere: [Konstruktionslinjer](chapter:sketches#konstruktionslinjer)

### Hvor højt bliver et legeme fra en skitse, og hvordan ændrer jeg det?

Indstil {{ui:sketch.extrudeHeight}} direkte i bjælken øverst i skitsen (som standard 10 mm), før du klikker på {{ui:sketch.finishSketch}}. Bagefter kan du også vælge formen og ændre {{ui:prop.height}} i dens egenskaber, som ved enhver anden form.

Mere: [Lav en form af det](chapter:sketches#lav-en-form-af-det)

### Hvordan får jeg en kant rundt om et navn, som en offset i LightBurn?

Markér teksten, og klik på {{ui:nameTag.makeLayers}} øverst i dens indstillinger: Bogstaverne bliver øverst, og under dem ligger bredere lag i deres egne farver. Vælg, hvor langt hvert lag rækker ud over bogstaverne, fjern lag med **–**, sæt flueben ved {{ui:nameTag.noHoles}} for en bund uden åbninger, og tilføj {{ui:nameTag.keyring}}, hvis du har brug for det. På andre emner gør {{ui:editor.tool.offset}} med {{ui:offset.sideways}} kun omridset større, og højden bliver den samme.

Mere: [Lag og navneskilte](chapter:text#lag-og-navneskilte)

### Hvordan får jeg lige store mellemrum mellem mine dele?

Markér tre eller flere dele, tryk [[L]] ({{ui:editor.tool.align}}), og klik på den bredere prik med en streg på hver side ved siden af midterprikken på en linje. Så er afstanden mellem nabokanterne den samme overalt, også når delene har forskellig størrelse; den første og den sidste bliver stående. Er den flade kasse, de står på, også markeret og længere i den retning end dem alle, bliver afstanden til dens kanter den samme. Vil du gentage én del med en afstand, du selv taster ind, så brug {{ui:editor.tool.array}}.

Mere: [Lige store mellemrum](chapter:select-and-arrange#lige-store-mellemrum)

### Hvordan gør jeg bunden af et udhulet legeme tykkere end væggene?

I vinduet {{ui:editor.tool.hollow}} slår du {{ui:shell.floorOwn}} til og indstiller {{ui:shell.floorThickness}}, for eksempel 4 mm under 2 mm tykke vægge. Er legemet allerede hult, vælger du det og åbner {{ui:faceTool.title}} i gruppen {{ui:editor.section.mirrorPattern}}, klikker på indersiden af bunden, vælger {{ui:faceTool.direction.out}}, lader {{ui:faceTool.inset}} stå på 0 og sætter {{ui:faceTool.depth}} til den ekstra tykkelse, for eksempel 2 mm til en 4 mm tyk bund under 2 mm tykke vægge. Klik derefter på {{ui:faceTool.apply}}. Ydermålene forbliver, som de er.

Mere: [Skub en flade ud eller ind](chapter:select-and-arrange#skub-en-flade-ud-eller-ind)

### Hvordan laver jeg et indlæg med rum til en skuffe?

Tilføj en kasse, der er lidt mindre end skuffens inderside, klik på {{ui:editor.tool.hollow}}, og lad kun {{ui:shell.side.top}} være åben. Fold {{ui:shell.extras}} ud, og slå {{ui:shell.dividers}} til: med {{ui:shell.dividersGrid}} indstiller du, hvor mange der går på tværs og på langs, med {{ui:shell.dividersManual}} placerer du selv hver væg, så rummene kan have forskellig størrelse. Klik derefter på {{ui:shell.apply}}. Vil du ændre skillevæggene senere, så åbn {{ui:editor.tool.hollow}} på den kasse igen.

Starter du i stedet fra den ydre kasse, så sæt hak ved {{ui:shell.insert}}: skillevæggene bliver til en selvstændig bakke, der passer ned i den. En skuffe med en åben side får kun en løs bakke uden skillevægge, så til en opdelt skuffe printer du indlægget som en selvstændig del og lægger det i.

Mere: [Udhuling af former](chapter:edges-and-hollowing#udhuling-af-former)

### Hvorfor ligger kopierne i et cirkelmønster så langt fra hinanden?

Et cirkelmønster drejer kopierne rundt om et centrum, og delens afstand til centrum er radius. Har du ikke sat et rotationspunkt, er centrum midten af pladen. En del uden for midten får derfor en stor cirkel. For en tæt ring sætter du {{ui:array.centerX}} og {{ui:array.centerY}} i mønsteret til et punkt ved siden af delen, så langt fra den, som ringens radius skal være, eller du klikker på en flade nær det punkt med {{ui:editor.tool.rotationPivot}}, før du åbner mønsteret.

Mere: [Mønstre: række og cirkel](chapter:select-and-arrange#m-nstre-r-kke-og-cirkel)

### Hvordan deler jeg en del i mere end to stykker?

Vælg delen, åbn {{ui:split.title}}, bliv på {{ui:split.modeSplit}}, og sæt {{ui:split.pieces}} til et tal fra 2 til 10. Alle snit laves på én gang med lige stor afstand, og hvert snit får de samlinger, du har valgt. Er delen for stor til din printer, vælg {{ui:split.modeFit}} i stedet: den skærer i X, Y og Z på én gang i så få stykker, som der kan være på pladen.

Ved mere end to stykker kan du ikke placere hvert snit i hånden. Vil du have snit på dine egne steder, lader du {{ui:split.pieces}} stå på 2 og deler, vælger derefter det stykke, du vil dele igen, og deler det på det næste sted.

Mere: [Deling](chapter:solids-and-holes#deling)

### Hvordan deler jeg kun en del af en model, for eksempel væggene i et hus uden taget?

{{ui:split.title}} skærer kun i det, der er valgt, og planet går altid helt igennem. Er taget et objekt for sig, så vælg kun væggene og del dem; taget forbliver helt. Er begge i en gruppe, så klik først på {{ui:editor.tool.ungroup}}.

Er huset ét samlet legeme, så skær taget af først: sæt {{ui:split.orientation}} til **Z**, flyt planet til lige under taget, og del. Vælg derefter kun den nederste del, og del den, hvor du vil. Til et andet snit på tværs af det første vælger du begge halvdele.

Skal der kun skæres ét sted, fx en finger af en figur, så brug {{ui:shape.box}} som skæreværktøj. Indsæt den, sæt den til {{ui:inspector.hole}}, og flyt og drej den, så den dækker alt bag snittet og intet andet: dens flade er snitplanet. Vælg modellen og {{ui:shape.box}}, og klik på {{ui:editor.tool.group}}. Skal det afskårne stykke blive en del for sig, så lad {{ui:shape.box}} være {{ui:inspector.solid}}, vælg begge, klik på {{ui:editor.tool.cutOut}} med modellen som {{ui:cutOut.host}}, slå {{ui:cutOut.keepBoth}} til, og sæt {{ui:cutOut.clearance}} til 0.

Mere: [Deling](chapter:solids-and-holes#deling)

### Hvordan vælger jeg, hvilken halvdel af en deling der får tapperne?

Ved {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} og {{ui:split.connectors.snaps}} sidder tapperne, kanten, fjer eller finner altid på halvdelen bag snitplanets pil (minushalvdelen), og hullerne, fordybningen, noten eller slidsen i den halvdel, pilen peger mod (plushalvdelen). Klik på {{ui:split.swapSides}} i vinduet {{ui:split.title}} for at vende planet 180° på stedet — så bytter halvdelene roller uden at flytte snittet. En svalehale bytter dem selv ved et snit, hvor minus-halvdelen har plads til flere af dens noter end plus-halvdelen, som ved en del, der er gjort tykkere på den ene side af snittet; så beholder hvert snit sine tunger.

Mere: [Deling](chapter:solids-and-holes#deling)

### Hvordan laver jeg en tragt eller en hul kegle?

Tag {{ui:shape.loft}} fra formbiblioteket (under {{ui:library.section.vessels}}). Sæt begge konturer til {{ui:loft.round}}, giv bunden og toppen hver sin bredde og længde (dine to diametre), indstil højden og en {{ui:prop.loftWall}}, for eksempel 3 mm: kroppen bliver et rør, der er åbent i begge ender. {{ui:prop.loftTopWall}} giver toppen en egen væg, forskydningen og hældningen af toppen vipper den til siden, som til en hældetud, og {{ui:prop.loftSegments}} bestemmer, hvor rund den bliver.

Mere: [Loft](chapter:threads-and-mechanics#loft)

### Hvordan får jeg et Voronoi-mønster på en vilkårlig form?

Vælg formen, klik på {{ui:editor.tool.hollow}}, lad retningen stå på {{ui:shell.direction.inward}}, og slå {{ui:shell.openWall}} til: Voronoi-celler skæres helt gennem væggen. {{ui:shell.openWallCell}} og {{ui:shell.openWallWeb}} bestemmer, hvor fint mønstret bliver. Hvis cellerne ikke kan skæres, for eksempel i en lille eller flad form, så gør dem mindre. {{ui:shape.vase}} og et {{ui:shape.egg}}, der kan åbnes, har samme kontakt i deres egne indstillinger.

Skal mønstret kun ligge på overfladen, så brug {{ui:inspector.surfaceTexture}} med mønstret {{ui:surfaceTexture.cells}}. Til en flad plade med celler bruger du {{ui:shape.patties}} med mønstret {{ui:patties.pattern.cells}}; med {{ui:prop.pattiesMode}} sat til {{ui:patties.mode.pieces}} og som {{ui:inspector.hole}} skærer de cellerne i en anden form, når begge grupperes.

Mere: [Udhuling af former](chapter:edges-and-hollowing#udhuling-af-former)

### Hvordan får jeg et Voronoi-mønster på et æg, der kan åbnes?

Læg et {{ui:shape.egg}} på pladen, vælg hængslede, skruede, skubbede, klikkede eller knækkede halvdele under {{ui:prop.eggParts}}, og slå {{ui:shell.openWall}} til direkte i æggets indstillinger — {{ui:editor.tool.hollow}} behøves ikke, da halvdelene allerede er hule. Samlingsring, kobling, hængselled, åbningstap, flad bund og snorehul forbliver lukkede, og {{ui:shell.openWallSupportFree}} sikrer print uden støtte.

Mere: [Æg](chapter:shapes#g)

### Hvordan ændrer jeg en tekst, efter at jeg har viklet den rundt om en cylinder?

Når man vikler, bages teksten til et net, så dens tekstindstillinger er væk, og den kan ikke længere redigeres. Fortryd viklingen med {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), ret den flade tekst og vikl den igen med samme diameter; historikvisningen kan se længere tilbage. For en sikkerheds skyld: Dupliker den flade tekst, før du vikler, og skjul kopien, så kan du altid vende tilbage til den.

Mere: [Vikle rundt om en cylinder](chapter:shapes#vikle-rundt-om-en-cylinder)

### Jeg kan ikke finde en del længere. Hvor er den?

Den ligger sandsynligvis langt ved siden af pladen. Åbn objektlisten ({{ui:editor.tool.showOutliner}} eller [[Ctrl]]+[[Shift]]+[[O]]), klik på delen, og tryk på [[F]]: Visningen går hen til den, uanset hvor langt væk den er. For at få den tilbage på pladen skal du skrive 0 ved {{ui:prop.positionX}} og {{ui:prop.positionY}} under {{ui:inspector.position}} i dens indstillinger. Er øjet ved siden af navnet streget over, er delen kun skjult; et klik på øjet viser den igen.

Mere: [Objektlisten](chapter:select-and-arrange#the-object-list)

### Hvordan indtaster jeg en enhed eller procent i et målfelt?

Ethvert længdefelt forstår en enhed efter tallet (`mm`, `cm`, `m`, `in` eller `"`, `ft` eller `'`, `stud`) og omregner den til feltets enhed – også med tommebrøker (`1 5/8 in`), flere enheder (`1 ft 2 in`) og summer (`1 in + 3 mm`). I bredde, længde, højde og diameter regnes en procentsats af den nuværende værdi: `50%` halverer den, `110%` lægger en tiendedel til, og `(40+10)%` virker også. En sum med procenttegn som `10+10%` ignoreres, fordi den kan betyde 10,1 eller 11 – skriv `110%` eller `10*1.1` i stedet.

Mere: [Former](chapter:shapes#formens-indstillinger)

### Hvordan sætter jeg en tekst eller en del oven på en anden del?

Vælg den, og tryk på [[C]], eller højreklik på den, og vælg {{ui:contextMenu.carry}}. Den følger så musemarkøren og lægger sig på fladen under den, også bunden af en kasse eller en skrå flade, ligesom Cruise i Tinkercad. Et klik sætter den ned, [[Esc]] lader den stå, hvor den var. {{ui:editor.tool.layFlat}} gør noget andet: det drejer en del, så den flade, du klikker på, ligger på arbejdsplanet.

Mere: [Læg fladt på en flade](chapter:select-and-arrange#l-g-fladt-pa-en-flade)

### Hvordan lægger jeg en tekst ind i en anden del, så den ligger i plan?

Placér teksten, så den rækker lige så dybt ind i delen, som den skal være indlagt, og dens overside ligger i plan med overfladen. Vælg teksten og delen, klik på {{ui:editor.tool.cutOut}}, lad {{ui:cutOut.clearance}} stå på 0 og klik på {{ui:cutOut.apply}}: Delen får en lomme i bogstavernes form, og teksten bliver stående i den i plan med overfladen som et legeme for sig, du kan give en anden farve eller printe i et andet filament. Et logo eller et hvilket som helst andet massivt legeme fungerer på samme måde.

Mere: [Skær et legeme ud af et andet](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Findes der en liste over alle former og deres indstillinger?

Ja. [Formkataloget (PDF)](https://layerling.com/downloads/layerling-shapes-da.pdf) viser hver form i biblioteket med alle indstillinger: startværdi, hvor langt den rækker, og hvad den gør. Det laves på ny ved hver udgivelse.

Mere: [Alle former på én gang](chapter:shapes#alle-former-pa-en-gang)

### Hvordan forsænker jeg et logo til en bestemt dybde i en del?

Placér logoet, for eksempel en skitse eller en importeret SVG, foran den flade, det skal ind i, for eksempel over et låg; de to behøver ikke at røre hinanden. Vælg først logoet, derefter delen, og klik på {{ui:editor.tool.punch}}. Vælg {{ui:punch.depthLimit}}, indstil {{ui:punch.depth}}, for eksempel 1 mm, og klik på {{ui:punch.apply}}: Delen får en lomme med flad bund i logoets form. Logoet bliver, hvor det er; slet eller skjul det, hvis du ikke længere skal bruge det. Skal et stykke i en anden farve ligge i lommen, så indstil et {{ui:punch.clearance}}, så det passer i.

Mere: [Udstansning af et omrids gennem et legeme](chapter:solids-and-holes#udstansning-af-et-omrids-gennem-et-legeme)

### Hvordan bygger jeg et skibsskrog eller en flykrop ud fra sine tværsnit?

Tegn hvert tværsnit (spant) som sin egen skitse eller importér det som SVG, hver med ét omrids. Stabl dem liggende fladt, hvert i den højde, det sidder i langs skroget, vælg dem alle, op til tolv, og klik på {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} i indstillingerne fører væggene i én kurve gennem dem alle. Drej bagefter det færdige legeme for at lægge skroget ned. Vil du senere ændre et tværsnit, så åbn legemet med {{ui:group.edit}}.

Mere: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#f-lles)

### Hvordan laver jeg et billede om til et puslespil?

Læg billedet som referencebillede over en flad plade, og klik på {{ui:referenceImage.paint}} på dets kort. Vælg derefter pladen, og klik på {{ui:editor.tool.jigsaw}}. Farverne bliver på brikkerne; eksportér som 3MF for at få flere farver med.

Mere: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puslespil)

### Kan jeg udskrive formbiblioteket?

Ja. Afsnittet [Alle former på én gang](chapter:shapes#alle-former-pa-en-gang) viser alle bibliotekets former i deres sektioner med billede og navn. Knappen ovenover udskriver oversigten for sig selv eller gemmer den som PDF, med en linje under hver form til egne noter.

Mere: [Alle former på én gang](chapter:shapes#alle-former-pa-en-gang)

### Hvordan får jeg to sammenskruede dele til at flugte, når de er spændt?

Stil begge dele på arbejdsfladen præcis som de skal sidde, når de er skruet stramt sammen, med mærkerne på linje og endefladerne mod hinanden. Vælg begge dele og kør {{ui:inspector.matchThreads}} fra egenskabspanelet, kontekstmenuen eller kommandosøgningen: layerling justerer {{ui:prop.threadStartAngle}} på det ene gevind, så de bærende flanker mødes med slør optaget. Efter et kort prøveprint kan du finjustere {{ui:prop.threadStartAngle}} med de sidste grader, hvis printede flader eller elefantfod forskyder stoppet en smule.

Mere: [Gevind til 3D-print](chapter:threads-and-mechanics#gevind-til-3d-print)

## Print og eksport

### STL, 3MF, OBJ eller STEP: hvilken skal jeg vælge?

Til printeren 3MF eller STL. 3MF beholder hvert legeme som en del med navn og farve; STL er ét mesh i én farve. OBJ bærer også farver. STEP er til andre CAD-programmer: det indeholder den eksakte geometri med rundinger og faser.

Mere: [Eksport](chapter:files-and-saving#eksport)

### Hvorfor er min STL ti gange for stor eller for lille?

En STL-fil har ingen enhed, kun rene tal. layerling skriver dem i millimeter. Et program, der læser dem som centimeter, viser modellen ti gange for stor. Vælg millimeter, når du importerer filen dér, eller eksportér 3MF, som angiver sin enhed. Er 3MF-filen også for stor, så tjek enheden i layerling: med {{ui:scale.centimeters}} under {{ui:workspace.title}} betyder 10 altså 100 mm. Læser et program tallene som tommer, vises modellen 25,4 gange for stor: en del på 3,5 tommer (88,9 mm) i højden kommer ind som cirka 90 tommer. Vælg også millimeter dér.

Mere: [Eksport](chapter:files-and-saving#eksport)

### Min 3MF åbner på én plade i slicer-programmet. Hvordan får jeg én plade til hver del?

layerlings 3MF indeholder ingen egne plader: Bambu Studio og OrcaSlicer læser kun pladerne fra en 3MF sammen med dens projektindstillinger, og de ville erstatte dine egne printer-, filament- og procesprofiler, så eksporten udelader dem. Tryk **Arrange** (A) i slicer-programmet, når filen er åbnet: dele, der fylder det meste af byggepladen, kommer én på hver plade. Eller vælg {{ui:export.platesEach}} under {{ui:export.plates}} i eksporten: så får du en ZIP med én 3MF pr. plade, eller med {{ui:export.saveToShared}} de enkelte filer i servermappen.

Mere: [Eksport](chapter:files-and-saving#eksport)

### Kan jeg designe noget, der er større end min printers plade?

Ja: i {{ui:workspace.title}} under {{ui:workspace.workplane}} går listen {{ui:workspace.size}} op til 2000 × 2000 mm, og i {{ui:workspace.width}} og {{ui:workspace.length}} kan du skrive op til 5000 mm. Når du vil printe, så lav først en kopi med {{ui:dashboard.openCopy}} i designets menu på startsiden, for de næste trin flytter delene fra hinanden. Vælg din printer i kopien samme sted under {{ui:workspace.printer}}: så er hver byggeplade lige så stor som printerens. Markér en del, der er for stor til den, og del den med {{ui:split.modeFit}} i {{ui:editor.tool.split}}. Klik derefter, uden at noget er markeret, på {{ui:editor.tool.buildPlates}} og i linjen på {{ui:plates.arrange}}; det, der ikke kan være på en plade, bliver stående, og [[D]] sætter markerede dele, der hænger i luften, ned.

Mere: [Byggeplader](chapter:view-and-workplane#byggeplader)

### Hvordan får jeg mine farver ind i sliceren?

Eksportér 3MF. Hvert legeme beholder sin farve, og et legeme, der er malet i flere farver, har malingen på sine flader. Bambu Studio og OrcaSlicer spørger ved åbning, hvordan farverne skal mappes til dine filamenter. Hvert legeme kommer ind med sin farves filament, som du kan ændre i sliceren; et legeme i flere farver har også sine flader malet med deres filamenter, så OrcaSlicer og de slicere, der bygger på den, også får de farver med. Eksportvinduet viser farverne under {{ui:export.colors.title}}, nummereret i den rækkefølge, sliceren gør dem til filament 1, 2, 3 …: kommer farverne byttet om i printet, så tjek hvilket filament hvert nummer fik. To næsten ens farver bliver stadig to filamenter; {{ui:export.colors.merge}} gør dem til én.
To vilkårlige andre lægger du sammen under {{ui:export.colors.combine}}: vælg den farve, der forsvinder, og den, den bliver til. Så forsvinder også en farve, du har malet over næsten overalt, men hvis sidste små pletter stadig blev et filament for sig.
Importerer du 3MF'en i et Bambu Studio-projekt, der allerede er åbent? Så beholder Bambu Studio projektets filamenter og maler de malede flader med filens numre: en pink, der er filament 2 i filen, kommer ind på projektets filament 2. Vælg derfor i eksportvinduet for hver farve nummeret på det filament, den ligger på i din printer. Designet husker numrene; et nummer, ingen farve har, bliver et ubrugt filament i filen, og {{ui:export.colors.renumber}} sætter farverne tilbage i deres rækkefølge.

Hvis din slicer, f.eks. Creality Print, ikke overtager farverne fra separate emner, så vælg alle dele, klik på {{ui:editor.tool.group}}, slå {{ui:inspector.multicolor}} til ([[Shift+M]]), og eksportér 3MF igen. Ligger der flade farvelag oven på hinanden, så hold dem hellere som separate emner eller et bundt: i en gruppe kan farven i sliceren trænge ned i lagene nedenunder. STL indeholder aldrig farver; PrusaSlicer 2.9 læser malede 3MF-farver (op til 15), mens Cura ignorerer 3MF-farver og kræver farveskift ved laghøjde eller separate filer pr. farve.

Mere: [Mal i flere farver](chapter:shapes#mal-i-flere-farver)

### Hvordan printer jeg to materialer, f.eks. TPU og PETG, så de holder sammen?

Slå **beam interlocking** (sammenlåsning med bjælker) til i sliceren: Hvor de to filamenter rører hinanden, printer den bjælker af det ene ind i det andet og skifter deres retning med få lags mellemrum. OrcaSlicer, Bambu Studio og PrusaSlicer 2.9 har det; som standard er det slået fra. Fra layerling kræver det to legemer, der rører hinanden uden mellemrum: Del emnet med {{ui:editor.tool.split}}, med {{ui:split.connectors}} sat til {{ui:split.connectors.none}}, giv hver halvdel sin egen farve, og eksportér 3MF. Behold begge som dele af ét objekt i sliceren. Skal selve modellen også holde dem fast, så vælg {{ui:split.connectors.dovetail}} i stedet, sæt {{ui:split.connectorClearance}} til 0, og slå {{ui:split.dovetailChamfers}} fra. Print først et lille prøvestykke, for ikke alle materialepar holder lige godt.

Mere: [Deling](chapter:solids-and-holes#deling)

### Mine dele passer ikke ind i hinanden. Hvor meget spillerum har de brug for?

Som regel 0,2 til 0,4 mm, afhængigt af printeren. Pasprøven måler det: print den lille plade med syv huller, find det strammeste hul, som stiften stadig kan drejes i, og indtast den værdi som din printers spillerum. Nye låg, svalehaler og gevind tager så udgangspunkt i den. Sidder delene allerede i hinanden i dit design, så klik på parret på listen i {{ui:editor.tool.clearance}} og derefter på {{ui:fitPiece.make}}: Kun det sted, der skal passe, kommer ud som to små stykker, du kan printe først.

Mere: [Din printers spillerum: pasprøven](chapter:printing#din-printers-spillerum-paspr-ven)

### Mine byggeklodser sidder for stramt eller for løst. Hvordan finder jeg den rigtige pasning?

Vælg en klods, og klik på {{ui:workspace.fitTestMake}} i dens indstillinger. Det lægger tolv små klodser på pladen, hver med sin pasning og tallet på forsiden. Print dem, og prøv dem på klodser, du har. Skriv tallet fra den, der holder bedst, under {{ui:brick.play}} på en klods, og klik på {{ui:brick.playForAll}}: alle klodser i designet får denne pasning, og nye klodser starter med den. Låste klodser og klodser i grupper beholder deres. Holder et andet tal bedre på undersiden, så slå {{ui:brick.playUnderOwn}} til, og skriv det under {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Hvis klodser går løs, hvor kun deres kant sidder på knopper, så hæv {{ui:brick.wall}}.

Mere: [Byggeklodser](chapter:shapes#byggeklodser)

### Min skrue passer i den printede møtrik, men ikke i gevindhullet. Hvorfor?

Et {{ui:thread.bore}} skæres på samme måde som en {{ui:thread.nut}}, men har sine egne indstillinger og overtager ikke møtrikkens. Det nemmeste: dupliker den møtrik, der passer, sæt {{ui:inspector.threadRole}} til {{ui:thread.bore}}, så {{ui:prop.clearance}} og aksialspillet bevares, og indstil længden. Brug derefter {{ui:editor.tool.ungroup}} på emnet, skift det gamle gevind ud med dette og {{ui:editor.tool.group}} igen. Et gevind gennem et tykt emne er længere end i en møtrik og går tungere; stopper det stadig, så læg 0,1 mm til {{ui:prop.clearance}}.

Mere: [Gevind til 3D-print](chapter:threads-and-mechanics#gevind-til-3d-print)

### Kan jeg kontrollere bevægelige dele, før jeg printer dem?

layerling simulerer ikke bevægelse, led eller strømning, men du kan kontrollere delene én stilling ad gangen. {{ui:editor.tool.clearance}} viser for hvert par, om delene overlapper, rører hinanden eller sidder for tæt. Sæt rotationspunktet på aksen med {{ui:editor.tool.rotationPivot}} for en del, der drejer, skriv en vinkel under {{ui:inspector.rotation}}, og kontrollér igen. Det finder kun kollisioner i de stillinger, du prøver.

Mere: [Tjek spillerum](chapter:measuring-and-notes#tjek-spillerum), [Rotation og indstilling af rotationspunkt](chapter:select-and-arrange#rotation-og-indstilling-af-rotationspunkt)

### Hvordan kontrollerer jeg før print, om et låg passer på sin kasse?

Vælg låget eller dets kasse og klik på {{ui:editor.tool.clearance}}. Et låg lavet med {{ui:editor.tool.lid}} får sin egen række, også selv om det ligger ved siden af kassen: Kontrollen sætter det i tankerne lukket på kassen og viser det smalleste mellemrum ved siden. Går låget ikke på, vises det, der er i vejen, med rødt. Er mellemrummet for snævert, så lav låget igen med en større værdi ved {{ui:lid.gap}}. Låg, der drejes eller skydes ind, samt låg med hængsel, låse eller strop og delte låg står som {{ui:clearance.kind.unchecked}} i listen; print et lille prøvepar til dem.

Mere: [Tjek spillerum](chapter:measuring-and-notes#tjek-spillerum)


### Hvordan ændrer jeg et låg, efter at jeg allerede har ændret kassen?

Vælg kassen eller den gruppe, den ligger i, og åbn {{ui:editor.tool.lid}} igen: Panelet starter med lågets indstillinger. Ændr det, du vil, for eksempel {{ui:lid.slideSide}}, og tryk på {{ui:lid.apply}}: Låget ændres på sin plads, huller og andre dele bliver bevaret, og der laves ikke et ekstra låg. Kun hvis du opløser kassens egen gruppe, laves låget som et nyt.

Mere: [Et låg til et åbent legeme](chapter:edges-and-hollowing#et-lag-til-et-abent-legeme)

### Låghængsler og låse: hvilken skal jeg vælge?

Blandt hængsler under {{ui:lid.hingeStyle}} åbner {{ui:lid.hingeStyle.outside}} bredest og understøtter stiftløse {{ui:lid.hingeSnap}}-klips og delte låg, {{ui:lid.hingeStyle.flush}} skjuler leddene i væggen (åbner ca. 140°), og {{ui:lid.hingeStyle.pivot}} lader et forsænket låg dreje på sidestifter (ca. 95°). På en lille æske klarer {{ui:lid.hingeDots}} sig uden en stift, der kunne knække: to knopper klikker ind i låget. Blandt låse under {{ui:lid.latchStyle}} trækker {{ui:lid.latchStyle.draw}} hårdest til (bedst med {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} printes direkte på låget uden løse dele, og klipslåse kan også printes på plads med {{ui:lid.latchInPlace}}. Printer du i PLA og åbner kassen ofte, så vælg {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} eller {{ui:lid.latchStyle.hook}}, hvor ingen plast bøjer.

Mere: [Et låg til et åbent legeme](chapter:edges-and-hollowing#et-lag-til-et-abent-legeme)

### Hvorfor siger layerling, at en del ikke passer i printeren?

Delen stikker ud over kanten af pladen eller er højere, end den valgte printer kan bygge. Det er kun et tip, og det kan lukkes. Vælg din printer i indstillingerne, eller del en for stor del med {{ui:editor.tool.split}}. Vil du ikke se beskeden, så klik på {{ui:status.bedOverhangOff}} i den.

Mere: [Når noget ikke passer](chapter:printing#nar-noget-ikke-passer)

### Hvordan tilpasser og opdeler jeg en Gridfinity-bundplade til min skuffe og printer?

Vælg din printer under {{ui:workspace.title}}, slå {{ui:prop.gridfinityLargePlate}} til (op til 16 × 16 enheder), og indtast skuffens indvendige mål i {{ui:prop.gridfinityDrawerWidth}} og {{ui:prop.gridfinityDrawerDepth}}: layerling fylder skuffen med hele 42 mm-enheder og fast kant minus 0,5 mm spillerum. Klik derefter på {{ui:inspector.gridfinitySplit}} for at skære pladen langs cellelinjerne i færrest mulige stykker til dit printbed, samlet med {{ui:prop.gridfinitySwallowtail}}-kiler, {{ui:prop.gridfinityClipNotches}}-klips eller {{ui:prop.gridfinityPuzzle}}-samlinger uden løse dele. Markér {{ui:inspector.gridfinitySplitOwnPlates}} for at lægge hvert stykke på sin egen byggeplade, samt {{ui:inspector.gridfinitySplitStaggered}} eller {{ui:inspector.gridfinitySplitStrips}} hvor det tilbydes.

Mere: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Hvorfor hænger huller i siden af et print foroven?

Et vandret hul skal bygge bro foroven, og dér hænger filamentet ned. Et hul med en spids øverst undgår det, fordi hvert lag hviler på laget nedenunder. Til et enkelt hul tilføjer du formen {{ui:shape.teardrop}}, gør den til et hul og grupperer den med delen. Til mange huller åbner du {{ui:holePattern.title}} og vælger {{ui:holePattern.form.teardrop}} under {{ui:holePattern.form}}.

Læs mere: [Dråbehul](chapter:threads-and-mechanics#drabehul)

### Hvordan gør jeg en tynd stift eller et skruehul stærkere?

En tynd stift knækker ofte af der, hvor den møder delen, fordi slicerens vægge slutter der, og kun udfyldningen fortsætter. Meget smalle slidser inde i delen hjælper: sliceren lægger ekstra vægge omkring dem, og udefra ses intet. Til en stift tilføjer du to {{ui:shape.box}}-former med en tykkelse på 0,3 mm, krydser dem i midten af stiften og lader dem række cirka 10 mm op i stiften og lige så langt ned i delen. Gør begge til huller og gruppér dem med stiften og delen. Omkring et skruehul sætter du et {{ui:shape.tube}} med en væg på 0,3 mm, gør det til et hul og grupperer det også. Lad der være cirka 0,8 mm materiale mellem en slids og ydersiden eller skruehullet, det svarer til to linjer fra en 0,4 mm dyse. Slidserne skal forblive lukkede indeni: lad dem slutte mindst 1 mm før hver flade, for et rør, der går helt igennem, skærer en løs bøsning ud af delen. Hvor bred en slids skal være, afhænger af sliceren og dysen, så kig først på lagvisningen. Hvis der ikke dukker ekstra vægge op der, gør slidserne lidt bredere.

Mere: [Gruppering](chapter:solids-and-holes#gruppering)

### Hvorfor advarer støbeformsværktøjet om underskæringer, og hvad kan jeg gøre?

En underskæring er et sted, hvor modellen er bredere over skillelinjen end under den, så en stiv støbning ikke kan komme ud af en stiv form. {{ui:editor.tool.mold}} farver underskæringer røde på modellen, og {{ui:mold.direction.auto}} vælger den åbningsretning med mindst underskæring (du kan også vippe frit med {{ui:mold.direction.free}}). Hvis en {{ui:mold.kind.twoPart}} stadig låser, så flyt {{ui:mold.parting}} til det bredeste sted, drej modellen, skift til {{ui:mold.pieces.four}} ved fordybninger hele vejen rundt, eller vælg en fleksibel silikoneform ({{ui:mold.kind.box}} eller {{ui:mold.kind.skin}}).

Mere: [Støbeforme og stanseværktøj](chapter:edges-and-hollowing#st-beforme-og-stansev-rkt-j)

## Om layerling

### Hvordan bygges layerling, og hvad koster det?

layerling udvikles på fuld tid, hver dag, sammen med AI-agenter. En agent bygger en ændring, andre agenter ser uafhængigt på den, forsøger at finde fejl og tester den, og så går den tilbage til den første til rettelse. Det går frem og tilbage gennem mange runder, og hver runde tager lang tid, fordi hvert trin bliver tjekket ordentligt, før noget går ud. Moduler, som andre har bidraget med til layerling, gennemgår nøjagtig de samme tjek, og det samme gør indberetninger og pull requests fra brugere: AI'en arbejder på det hele.

layerling er gratis, kræver ingen konto og vil forblive gratis. Det er ikke gratis at lave: de AI-agenter, der står bag, koster mange penge hver måned, og layerling er et fuldtidsarbejde, som også skal kunne give et udkomme. En [lille donation](support:) hjælper med at betale for det hele: AI-arbejdet, serveren og udviklerens tid.

Mere: [Kør det selv](chapter:offline-and-install#k-r-det-selv)

### Er layerling gratis, og må jeg sælge det, jeg designer med det?

layerling er fri software under AGPL-3.0-licensen, uden konto. Licensen handler om programmet: den, der ændrer layerling og tilbyder det til andre over et netværk, skal også tilbyde kildekoden. Den stiller ingen betingelser til de modeller, du laver. Skrifttyper og modeller, du importerer, beholder deres egne licenser.

Hvis du vil støtte projektet, hjælper en [lille donation](support:) med udgifterne til server og udvikling. Den er frivillig, og intet i layerling afhænger af den.

Mere: [Kør det selv](chapter:offline-and-install#k-r-det-selv)

### Kan jeg bruge layerling med en skoleklasse?

Ja. På layerling.com eller installeret som offline-app starter en klasse uden konti eller login; {{ui:workspace.simpleMode}} (`?mode=simple`) indsnævrer værktøjslinjen til yngre elever, {{ui:workspace.classicLook}} svarer til Tinkercads gitter og belysning, og `.lyl`-startfiler kan indeholde trin-for-trin-[noter](chapter:measuring-and-notes#notes) og [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Hoster I selv layerling på et skolenetværk eller en cloudserver, holder `LAYERLING_SHARED_PROJECTS_DIR` sammen med `LAYERLING_NEW_DESIGNS_ON_SERVER=always` alle designs på serveren, eleverne kan åbne skabeloner via {{ui:dashboard.openCopy}}, og `LAYERLING_USER_HEADER` bag Basic Auth eller skolens SSO isolerer hver elev i `.users/<user>/` på serveren.
Med `LAYERLING_TEACHERS` ser de lærere, der står der, også en mappe {{ui:shared.studentsFolder}} og åbner hver elevs design som en kopi uden at ændre elevens fil.

Mere: [Brug af layerling på skoler og i undervisningen](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Hvordan rapporterer jeg en fejl eller ønsker mig noget?

{{ui:editor.bugReport}} i sidefoden gemmer en ZIP-fil med designet og en kort tekst om version, webadresse og browser; der er intet personligt i den, dog står webadressen der, hvis du kører din egen kopi. Vedhæft den i forummet eller i diskussionerne på GitHub. Spørgsmål og ønsker er velkomne begge steder.

Mere: [Fejlrapportering](chapter:files-and-saving#fejlrapportering) og [Hjælp og feedback](chapter:offline-and-install#hj-lp-og-feedback)

### Hvor kan jeg hente layerling-logoet?

Billedmærket, ordmærket til lyse og mørke baggrunde og app-ikonet findes som SVG, gennemsigtig PNG og samlet i et ZIP-arkiv på [logosiden](/logos.html?lang=da). Du må gerne bruge dem i videoer, vejledninger, artikler eller forumindlæg om layerling. På samme side ligger også profilbannere, for eksempel til MakerWorld, og badges med »Made in layerling.com« til hjørnet af dine modelfotos.

Mere: [Hjælp og feedback](chapter:offline-and-install#hj-lp-og-feedback)
