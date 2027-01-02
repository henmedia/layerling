---
title: Ofte stilte spørsmål
summary: Korte svar på det folk spør mest om, om lagring, store modeller, avrundinger, KI og utskrift, hver med veien til den fullstendige forklaringen.
contents: questions
---

Hvert svar er kort og slutter med stedet i denne veiledningen som forklarer det fullstendig. Søkefeltet øverst finner et spørsmål ut fra hvilket som helst ord i det.

## Lagring og sikkerhetskopier

### Hvor lagres designene mine, og finnes det en sky?

I nettleseren på din egen datamaskin. Det finnes ingen konto og ingen sky, og ingenting lastes opp; hver endring lagres av seg selv. Den som kjører layerling på en egen server, kan også ha design i en delt mappe der.

Mer: [Hvor designene dine ligger](chapter:files-and-saving#where-your-designs-live)

### Designene mine er borte. Hva skjedde?

Designene ligger i én nettleser på én datamaskin. De blir borte hvis nettleserens data for siden er slettet, og de vises ikke i en annen nettleser eller på en annen datamaskin. Chrome gjør det hver gang alle vinduene lukkes, også i den installerte appen, hvis den er satt til å slette nettstedsdata ved lukking; slå det av under `chrome://settings/content/siteData`. Da går også temaet og de andre innstillingene tilbake til standard. Safari på Mac, iPhone og iPad sletter dataene til en side etter sju dager uten besøk, med mindre layerling er installert som en app. Hvis du har en sikkerhetskopi, henter knappen {{ui:dashboard.restoreBackup}} på startsiden designene tilbake, med mapper og bilder. Står kortet til et design der fortsatt, men innholdet mangler, åpner ikke layerling det tomt, så ingenting lagres over det; hent det tilbake med {{ui:dashboard.restoreBackup}} eller {{ui:backups.title}}. Har design mistet innholdet, nevner {{ui:dashboard.backupAll}} dem før sikkerhetskopien, og sikkerhetskopimappen blir som den er, slik at en eldre sikkerhetskopi som fortsatt har dem, ikke overskrives.

Mer: [Dine design, din sikkerhetskopi](chapter:files-and-saving#your-designs-your-backup)

### Hvordan tar jeg sikkerhetskopi av alt, også automatisk til en mappe?

Knappen {{ui:dashboard.backupAll}} på startsiden pakker alle design i én ZIP-fil. I tillegg tar layerling vare på tidligere versjoner av hvert design av seg selv, og i Chrome og Edge kan det skrive hver av dem til en mappe du velger, som en .lyl-fil. Versjonene som ligger i nettleseren, forsvinner når nettleserens data forsvinner, så de erstatter verken ZIP-filen eller mappen.

Mer: [Tidligere versjoner](chapter:files-and-saving#earlier-versions)

### Hvorfor sier nettleseren at sikkerhetskopimappen min inneholder systemfiler?

Meldingen kommer fra nettleseren, ikke fra layerling, og betyr ikke at noe er galt med filene dine. Chrome og Edge åpner ikke selve mappene Nedlastinger, Dokumenter og Skrivebord for noen nettside, uansett hva som ligger i dem. Opprett en mappe inni, for eksempel "layerling backups" i Nedlastinger, og velg den under {{ui:backups.folder}}. En mappe på en annen stasjon eller synkronisert med skyen er enda tryggere, fordi den overlever en ødelagt disk.

Mer: [Tidligere versjoner](chapter:files-and-saving#earlier-versions)

### Hvordan tar jeg sikkerhetskopi til en mappe på iPhone eller iPad?

På iPhone eller iPad sender knappen {{ui:dashboard.backupAll}} ZIP-filen til delingsmenyen. Velg «Arkiver i Filer» der og en mappe, for eksempel på iPad-en eller i iCloud Drive. Hvis pakkingen tar litt lenger tid, åpner et trykk på {{ui:status.backupShareNow}} i meldingen menyen, siden Safari krever et nytt trykk for det. Hvis du lukker menyen uten å lagre, tilbyr meldingen {{ui:status.saveAsDownload}}. Som nedlasting spør Safari om du vil laste ned … «på layerling.com»; det betyr å laste ned fra layerling.com.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Filer fra Dropbox mangler i layerling på en iPad. Hva gjør jeg?

layerling ser bare det Filer-appen viser, fordi filvinduet på en iPad er systemets. Mangler det mapper eller filer der, selv om Dropbox-appen viser dem, åpne Dropbox på iPaden, gå til Account → Settings → Files og velg «Convert all to classic integration». Åpne så Filer og se på Dropbox igjen.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Hvilke sikkerhetskopi-ZIP-er trenger jeg å ta vare på?

Hver ZIP-fil fra {{ui:dashboard.backupAll}} inneholder alle designene i denne nettleseren på det tidspunktet, med mappene og de egne formene dine, så den nyeste alene henter alt tilbake. Eldre ZIP-filer trengs bare for et design du har slettet siden, eller for en eldre tilstand av et design. Å ta vare på de siste par og én i måneden er mer enn nok.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Hvordan flytter jeg et design til en annen datamaskin eller nettleser?

Lagre det som en .lyl-fil fra eksportvinduet og åpne den filen på den andre datamaskinen fra startsiden. For alle designene på én gang bruker du {{ui:dashboard.backupAll}} her og {{ui:dashboard.restoreBackup}} der; design som allerede finnes, blir ikke lagt til to ganger. Der sikkerhetskopien har en nyere versjon av et design som allerede ligger der, blir du spurt: {{ui:backupDiffers.replace}} eller {{ui:backupDiffers.copy}}. Slik holder to datamaskiner følge: {{ui:dashboard.backupAll}} på den ene, {{ui:dashboard.restoreBackup}} på den andre.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Hva skjer når jeg sletter nettleserens data?

Designene som er lagret i den nettleseren, blir slettet, og det samme blir de tidligere versjonene som layerling tok vare på der. En ZIP-fil fra {{ui:dashboard.backupAll}}, .lyl-filene dine og en sikkerhetskopimappe på disken blir ikke rørt. Ta sikkerhetskopi først, og slett etterpå.

Mer: [Dine design, din sikkerhetskopi](chapter:files-and-saving#your-designs-your-backup)

### Innstillingene mine blir ikke med til nye design. Hva gjør jeg?

Endringer i innstillingsvinduet gjelder designet som er åpent. For at hvert nytt design og hver STL- eller 3MF-fil du åpner skal starte med dem, trykker du {{ui:workspace.makeDefault}} nederst i innstillingsvinduet; knappen viser da {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} i egenskapene til en form tar bare vare på størrelse, innstillinger og farge for den typen form. En .lyl-fil har med seg sine egne innstillinger; {{ui:workspace.useMyDefault}} gir et slikt design dine. På layerling.com ligger standarden i nettleserens lagring, så hvis nettleserens data slettes, også når den lukkes, forsvinner den.

Mer: [Innstillingsvinduet](chapter:view-and-workplane#innstillingsvinduet)

### Hvordan gjenbruker jeg deler i andre design?

En del du vil sette inn i mange design, lagrer du under {{ui:myShapes.title}}: merk den, åpne formbiblioteket og klikk på {{ui:myShapes.saveSelection}}. Deretter setter du den inn i hvilket som helst design med et klikk eller ved å dra. Skal de merkede delene heller bli et eget design som du bygger videre på, bruker du {{ui:newFromSelection.command}} (eller [[Shift]]/[[Ctrl]]+klikk på plussknappen); du kan la det åpne designet være uendret, fjerne de kopierte delene fra det eller åpne det nye designet med en gang.

Mer: [Egne former](chapter:shapes#egne-former), [Nytt design fra utvalg](chapter:shapes#nytt-design-fra-utvalg)

### Hvordan kommer jeg tilbake til en tidligere tilstand?

Angre går tilbake steg for steg. Historikkvisningen viser hvert steg med en glidebryter uten å endre designet, og kan lage et nytt design ut fra hvilket som helst av dem. For en tilstand fra tidligere i dag eller forrige uke åpner listen over tidligere versjoner en gammel versjon som et nytt design og lar det nåværende være som det er.

Mer: [Se tilbake: historikkvisningen](chapter:select-and-arrange#looking-back-the-history-view) og [Tidligere versjoner](chapter:files-and-saving#earlier-versions)

### Kan STL og 3MF lagres rett i prosjektmappen min? Og hvordan får jeg en nedlasting igjen?

I Chrome og Edge spør den første eksporten av et design hvor det skal lagres, og senere eksporter skriver til den samme filen uten å spørre. Selve designet (LYL) virker på samme måte, og [[Ctrl]]+[[S]] lagrer til filen igjen. Firefox og Safari laster alltid ned; i nettleserens innstillinger kan du likevel få den til å spørre hvor hver fil skal lagres. Hvis du vil ha en nedlasting hver gang, slår du på {{ui:workspace.stlAsDownload}} for STL og 3MF, og {{ui:workspace.lylAsDownload}} for designet, i innstillingene.

Mer: [Eksportere](chapter:files-and-saving#exporting) og [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Lagringsdialogen lukket seg, og det finnes ingen fil. Hvorfor?

Nettleseren melder fra om en dialog den ikke fikk brukt på samme måte som én du avbrøt, og en fil som en virusskanner blokkerer, kan heller ikke skrives. Meldingen øverst tilbyr da {{ui:status.saveAsDownload}}, som legger filen i nedlastingene dine. For å hoppe over dialogen for godt slår du på {{ui:workspace.lylAsDownload}} og {{ui:workspace.stlAsDownload}} i innstillingene.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

## Installere og oppdatere

### Finnes det en app å laste ned?

layerling installeres fra nettleseren: da får det sitt eget ikon og sitt eget vindu og starter uten nettverk. Det finnes ikke noe installasjonsprogram å laste ned, og det kommer heller ikke noe for Windows, macOS, iOS, iPadOS, Linux eller noe annet system: nettleserversjonen kjører allerede på nesten alle plattformer, en versjon for hvert system måtte bygges på nytt ved hver oppdatering og koster penger, og apper for Apple-enheter kan bare bygges på Apple-enheter. Slike versjoner ville ikke gitt noen fordel når det gjelder ytelse, sikkerhet eller noe annet, snarere tvert imot: de ville gitt ekstra ballast, fordi hver av dem måtte levere sin egen webserver. Originalen finnes bare på layerling.com. **Ikke last ned eller kjør et «layerling»-installasjonsprogram for noe system fra noe annet nettsted:** det kommer ikke fra layerling og kan inneholde skadelig programvare. For å være på den sikre siden bør du alltid hente layerling bare fra layerling.com. For å kjøre din egen kopi finnes det en hurtigstart for Windows, én for Mac og et Docker-image.

Mer: [Installere som app](chapter:offline-and-install#installing-as-an-app) og [Kjøre det selv](chapter:offline-and-install#running-it-yourself)

### Fungerer layerling uten internett?

Ja, etter det første besøket starter det uten nettverk, helst installert som en app – så snart frakoblet-kopien er lagret i bakgrunnen, ligger også CAD-kjernen på datamaskinen din. Bare de japanske og kinesiske tegnsettene og bildene i veiledningen hentes ved behov. Av språkene i grensesnittet inneholder frakoblet-kopien engelsk og dem du bruker her; velg et annet én gang mens du er tilkoblet, så virker det også uten nett.

Mer: [Installere som app](chapter:offline-and-install#installing-as-an-app)

### Hvordan får jeg en oppdatering?

Av seg selv. En åpen side oppdager en ny versjon og viser et kort med hva som er nytt; knappen {{ui:newVersion.reload}} lagrer det åpne designet først og laster deretter den nye versjonen. Startsiden viser også om det finnes en nyere versjon.

Mer: [Oppdateringer](chapter:offline-and-install#updates)

### Hvordan kjører jeg layerling på min egen datamaskin eller server?

Det finnes en hurtigstart på én linje for Windows og Mac, et ferdig Docker-bilde (`henmedia/layerling` på Docker Hub og `ghcr.io/henmedia/layerling` for amd64 og arm64), og en statisk eksport for enhver webserver. En statisk eksport må ligge i roten av en adresse (ikke i en undermappe og ikke åpnet direkte fra disk); med en skrivbar `store`-mappe og PHP gir den også delt prosjektlagring. Med Docker eller Node slår `LAYERLING_SHARED_PROJECTS_DIR` på delt serverlagring, og en lokal kopi gir også MCP-broen for AI-verktøy.

Mer: [Kjøre det selv](chapter:offline-and-install#kj-re-det-selv)

### Min egen kopi stopper med «JavaScript heap out of memory». Hva nå?

Den lille serveren på datamaskinen din gikk tom for minne mens den gjorde layerling klar. Det skjedde på datamaskiner med omtrent 8 GB minne; nyere versjoner trenger mye mindre. Lukk vinduet «layerling server» og start layerling med snarveien «Start layerling»: den henter oppdateringen først. Lastet du ned layerling som ZIP-fil, last ned den nyeste. Til kopien din kjører igjen, kan du bruke layerling.com, som ikke trenger noen server på datamaskinen din. Designene fra din egen kopi vises ikke der, fordi nettleseren lagrer dem separat for hver adresse; de er ikke tapt.

Mer: [Kjøre det selv](chapter:offline-and-install#kj-re-det-selv)

### Hvilke nettlesere og nettbrett fungerer?

Chrome, Edge, Firefox og Safari, på datamaskin, nettbrett eller telefon; 3D-visningen trenger WebGL. Noen få ting kan bare Chrome og Edge gjøre: skrive til dine egne filer og mapper, bruke sikkerhetskopimappen og åpne .lyl-filer med et dobbeltklikk. På et nettbrett gjør en finger det venstre museknapp gjør. Brave kan også skrive til dine egne filer og sikkerhetskopimappen når du åpner `brave://flags`, setter **File System Access API** til Enabled og starter Brave på nytt; det er slått av der fra starten av. På nettbrett åpner et langt trykk høyreklikkmenyen med {{ui:contextMenu.selectMultiple}}, to fingre zoomer og flytter visningen, og {{ui:camera.touchRotate}} samt knappen for berøringshåndtak i visningslinjen hindrer utilsiktede flyttinger; en Apple Pencil eller S Pen arbeider mer presist enn en finger. På iPad eller iPhone bør du installere layerling via Del → «Legg til på Hjem-skjerm», så Safaris sjudagersregel ikke sletter designene dine.

Mer: [Fingre og pekepenn](chapter:tablet-and-touch#fingers-and-a-stylus)

### Hvorfor står visningslinjen i to kolonner?

Fordi 3D-visningen ikke er høy nok for én kolonne; i to kolonner havner ingen av knappene under bunnkanten. Større kontroller ({{ui:workspace.toolbarSize}}) krever mer høyde: i én kolonne trenger linjen et nettleservindu som er omtrent 1030 px høyt med middels kontroller og omtrent 1430 px med store. Med {{ui:workspace.measureBar}} slått på er linjen tre knapper kortere og holder seg i én kolonne fra omtrent 920 px med middels kontroller og omtrent 1270 px med store.

Mer: [Visningslinjen](chapter:view-and-workplane#the-view-bar)

### 3D-musen min blir ikke oppdaget eller dreier feil vei. Hva kan jeg gjøre?

I Chrome eller Edge åpner du innstillingene, klikker på {{ui:workspace.spaceMouseConnect}} under {{ui:workspace.controls}} og velger enheten; dette trengs bare én gang. Nettleseren finner også enkelte 3D-mus som en spillkontroller: da tar layerling en slik mus i bruk så snart du beveger hetten, uten det klikket. En retning som kjennes feil vei, krysser du av for under knappen; begge måtene holder avkryssede retninger adskilt. Ekstraknappene på musen brukes ikke. I Firefox og Safari, eller med 3DxWare, driveren fra 3Dconnexion, huker du i stedet av for {{ui:workspace.spaceMouse3dx}}: da flytter 3DxWare visningen i alle nettlesere, og knappene på musen kan kjøre kommandoer i layerling, stilt inn i innstillingene til 3DxWare. Visningen holder seg alltid vannrett, så å vippe hetten til venstre eller høyre flytter den ikke.

Mer: [Bevege seg rundt](chapter:view-and-workplane#moving-around)

### Designet lukkes og startsiden vises mens jeg flytter visningen. Hvorfor?

En mus med vippehjul kan sende «Tilbake» til nettleseren når du trykker hjulet litt skjevt. Så lenge du holder midtknappen, ignorerer layerling Tilbake. Kaster et vipp eller en sideknapp deg likevel ut, åpne innstillingene og slå av {{ui:workspace.browserBackLeaves}} under {{ui:workspace.controls}}.

Mer: [Bevege seg rundt](chapter:view-and-workplane#moving-around)

### Når jeg klikker på Topp på visningskuben, snur hele designet seg. Hvorfor?

Topp dreier alltid visningen slik at forsiden av platen ligger nederst. Hvis du så bakfra eller fra en side, svinger designet rundt for å komme dit. For å beholde visningen dreid slik den står, åpner du innstillingene og slår på {{ui:workspace.viewCubeKeepsTurn}} under {{ui:workspace.appearance}}: Topp og Bunn, og tastene [[5]] og [[6]], ser da rett ned eller opp og beholder dreiningen, avrundet til nærmeste kvart omdreining.

Mer: [Utseende: visningen](chapter:view-and-workplane#appearance-the-view)

### Et klikk på en side av visningskuben låser visningen. Hvordan roterer jeg den fritt?

Med {{ui:workspace.viewCubeLocksSideView}} slått på (i starten er den av) holder et klikk på en side av visningskuben eller tastene [[1]] til [[6]] visningen flat mot den siden til du slipper den med [[Esc]], låsen på kuben eller samme side igjen. Hvis du heller vil rotere visningen fritt med en gang, åpner du innstillingene og slår av {{ui:workspace.viewCubeLocksSideView}} under {{ui:workspace.appearance}}. Gjelder alle design i denne nettleseren.

Mer: [Utseende: visningen](chapter:view-and-workplane#appearance-the-view)

### Hvorfor flimrer to fluktende flater, eller hvordan ser jeg at to flater er fluktende?

Åpne innstillingene og finn {{ui:workspace.flushFaces}} under {{ui:workspace.appearance}}. Som standard står den på {{ui:workspace.flushFacesHatch}}, som hindrer flimring på fluktende flater og rolig markerer overlappende plane flater på valgte kropper mot alle andre synlige kropper med diagonal skravering (svært fine nett over 20 000 trekanter hoppes over). Velg {{ui:workspace.flushFacesCalm}} hvis du foretrekker en rolig visning helt uten merker, eller {{ui:workspace.flushFacesFlicker}} for å få tilbake den tidligere flimringen (varierer etter grafikkort og nettleser).

Mer: [Utseende: aksepiler og kantlinjer](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Mål eller håndtak dekker den lille delen min. Hvordan skjuler jeg dem?

[[Q]] skjuler målene og [[Shift+Q]] håndtakene rundt utvalget; samme tast henter dem tilbake. Piltastene og draing virker fortsatt, og holder du [[V]] inne, vises alt et øyeblikk. Skal mer bort, for eksempel rutenettet eller hjelpelinjene, bruk {{ui:detail.title}} i visningslinjen.

Mer: [Detaljnivå](chapter:view-and-workplane#detaljniva)

### Hvordan flytter jeg en form rett opp eller ned med piltastene?

Velg formen og trykk [[Ctrl]]+[[↑]] eller [[Ctrl]]+[[↓]] ([[Cmd]] på Mac) for å løfte eller senke den, uavhengig av visningen. På grunnplaten er det rett opp og ned; på et arbeidsplan du har lagt, går det vinkelrett på det arbeidsplanet. Piltastene uten [[Ctrl]] flytter formen på arbeidsplanet og følger visningen: [[↑]] flytter alltid bort fra deg. Sett ovenfra (visningskuben øverst til venstre, «Topp») stemmer de nøyaktig med retningene på skjermen.

Mer: [Flytte med tastaturet](chapter:shapes#flytte-med-tastaturet)

### Kan jeg flytte verktøypaneler eller menyer til en ekstra skjerm?

Nei. Siden layerling kjører i nettleseren i stedet for som et vanlig skrivebordsprogram, lar ikke nettlesere deg dra paneler ut av nettleservinduet til en annen skjerm, og de begrenser sprettoppvinduer og egne vinduer fordi de ofte misbrukes – i tillegg håndterer hver nettleser dem ulikt. Å legge interaktive menyer i egne nettleservinduer ville også ødelagt dra-og-slipp av former til arbeidsplanet, tatt tastaturfokus bort fra snarveiene og skapt nettleserspesifikke feil. På to skjermer kan du i stedet bruke {{ui:camera.secondView}} på visningslinjen for å åpne en ekstra 3D-visning av designet i sitt eget vindu; i hovedvinduet kan verktøypanelene flyttes fritt eller slås sammen for å gi plass til arbeidsplanet.

Mer: [En ekstra visning i eget vindu](chapter:view-and-workplane#en-ekstra-visning-i-eget-vindu)

## KI

### Hva er den enkleste måten å sette opp en KI på?

Gi en KI som kan jobbe på datamaskinen din adressen `https://github.com/henmedia/layerling`, og be den sette opp layerling med MCP-serveren sin for deg. Den trenger et program som Code-fanen i Claude-appen, Claude Code, Codex, Antigravity eller Grok Build. For Windows og Mac har veiledningen også stegene ett for ett.

Mer: [Steg for steg for nybegynnere](chapter:ai-with-mcp#step-by-step-for-beginners)

### Hvorfor når ikke KI-en frem til layerling.com?

Broen mellom KI-en og editoren finnes bare i en kopi av layerling som kjører på din egen datamaskin. På layerling.com er den alltid slått av, og en chat i nettleseren kan ikke installere noe. Dermed trenger KI-en at layerling er startet lokalt og et program som snakker MCP.

Mer: [Sette opp](chapter:ai-with-mcp#setting-up)

### Er den installerte appen en lokal kopi?

Ikke hvis du installerte den fra layerling.com: da er den fortsatt layerling.com i et eget vindu, selv om den også starter uten internett. En lokal kopi har en liten server som kjører på datamaskinen din, og KI-en snakker med editoren gjennom den via MCP; nettappen har ingen slik server. Etter hurtigstarten kjører din egen kopi på `http://127.0.0.1:3000/`.

Mer: [Sette opp](chapter:ai-with-mcp#setting-up)

### Hvilken KI fungerer, og hva koster det?

Ethvert program som snakker MCP; veiledningen beskriver Claude, Codex, Antigravity og Grok Build. En chat på et nettsted eller i en mobilapp når ikke layerling, siden den ikke kan starte noe på datamaskinen din. layerling i seg selv koster ingenting. Hva KI-en koster, avhenger av leverandøren: Code-fanen i Claude-appen, for eksempel, inngår i de betalte Claude-abonnementene.

Mer: [Sette opp](chapter:ai-with-mcp#setting-up)

### Gemini CLI fungerer ikke lenger – hva nå?

Siden juni 2026 lar ikke Google personlige kontoer bruke Gemini CLI lenger. Bruk Google Antigravity i stedet, appen eller kommandolinjeverktøyet `agy`: det finner layerling-skillen i prosjektmappen av seg selv, og MCP-serveren legges inn i den globale konfigurasjonen.

Mer: [Antigravity](chapter:ai-with-mcp#antigravity)

### Hvordan får min egen kopi oppdateringer?

Hvis du starter den med snarveien «Start layerling», henter den den nyeste versjonen hver gang den starter, inkludert MCP-serveren. Hvis den ble startet på en annen måte, for eksempel av KI-en med `npm run dev`, forblir den som den er: start den med snarveien fra da av, eller be KI-en oppdatere layerling (`git pull` og `npm install`) og starte det på nytt. Start KI-klienten på nytt etterpå, slik at den ser nye verktøy. Mens layerling fortsatt kjører, åpner snarveien det bare på nytt: lukk vinduet «layerling server» først. Vinduet som snarveien åpner, forteller om det oppdaterte, eller hvorfor det hoppet over oppdateringen, for eksempel fordi filer i mappen var endret. For å beholde versjonen som den er og hoppe over oppdateringen oppretter du en tom fil som heter no-update.txt i layerling-mappen; slett den for å få oppdateringer igjen. Du trenger ikke ZIP-filen fra utgivelsesnotatene.

Mer: [Sette opp](chapter:ai-with-mcp#setting-up)

### Hvilke data sendes til leverandøren av KI-en?

Det KI-en leser: objektene i det åpne designet og bildene av visningen den tar. Det sendes til leverandøren av KI-programmet ditt på samme måte som alt annet du skriver inn der. Selve broen kjører på datamaskinen din, og uten en KI forlater ingenting den.

Mer: [Hva KI-en kan gjøre](chapter:ai-with-mcp#what-the-ai-can-do)

## Minne, hastighet og historikk

### Hvorfor blir layerling tregt med STL-filen min?

En STL-fil er et nett av trekanter, og et svært stort nett gjør editoren tregere, tar mye minne og gjør lagringen treg. layerling sier fra om dette etter import fra 400 000 trekanter i ett nett, eller én million i hele designet. Forenkle nettet først, importer bare delene du trenger, eller bygg delen av formene i layerling.

Mer: [Store nett](chapter:files-and-saving#large-meshes)

### Hvorfor tar overflatestrukturer lang tid eller gjør designet mitt tregt?

{{ui:inspector.surfaceTexture}} deler opp kroppen i et tett trekantnett (opptil 600 000 trekanter), og hvert angretrinn beholder en kopi av nettet i minnet. Legg strukturen bare på synlige flater med {{ui:inspector.surfaceFacesPick}} (andre flater beholder få trekanter), velg en grovere {{ui:inspector.surfaceSpacing}} eller lavere {{ui:inspector.surfaceDetail}}, og legg strukturen på til slutt etter kutting og avrunding. Slå på {{ui:workspace.fastMode}} i innstillingene for en smidigere 3D-visning.

Mer: [En overflatestruktur](chapter:shapes#en-overflatestruktur)

### Hvorfor mangler det steg i historikken min?

To ting korter den ned. Innstillingen {{ui:workspace.savedHistory}} beholder 100 steg per design med mindre du endrer den, og eldre steg faller bort. Og når et design er for stort til å lagres med hele historikken sin, lagrer layerling det med halvparten av stegene, deretter halvparten igjen, og sier fra til deg. Selve designet lagres alltid helt.

Mer: [Lagret historikk](chapter:view-and-workplane#saved-history)

### Hva gjør jeg når lagringsplassen i nettleseren er full?

Ikke lukk eller last inn fanen på nytt: de nyeste endringene dine ligger bare der. Ta vare på en kopi først ved å eksportere som .lyl. Den røde meldingen i redigeringsprogrammet har knappen {{ui:notice.designNotSavedSaveCopy}} til dette: den laster ned designet slik det er nå, uten historikk, og det virker også når lagringsplassen er full. Rydd deretter plass: slett steg i historikkvisningen, fjern design du ikke trenger lenger, eller ta sikkerhetskopi av dem og slett dem.

Mer: [Dine design, din sikkerhetskopi](chapter:files-and-saving#your-designs-your-backup)

### Designet blir ikke lagret, selv om lagringsplassen nesten er tom. Hva nå?

Ofte er nettleseren satt til å slette nettstedsdata ved lukking: da gir den layerling.com bare rundt 300 MB selv om den melder mye mer ledig plass, nekter å lagre når den plassen er full, og kan også slette designene dine når alle vinduene lukkes. Ta vare på designene dine først: dette med eksport som .lyl, de andre med {{ui:dashboard.backupAll}} på startsiden. Tillat deretter nettsteder å lagre data på enheten din (i Chrome under `chrome://settings/content/siteData`; det gjelder også den installerte appen). Bare hvis det ikke var årsaken, slett nettstedsdataene for layerling.com i nettleserens innstillinger (i Chrome under `chrome://settings/content/all`), åpne layerling på nytt og hent alt tilbake med {{ui:dashboard.restoreBackup}}. Hvis meldingen kommer tilbake, sjekk hvor mye ledig plass som er igjen på disken. Den røde meldingen kan brettes sammen til en liten stripe med pilen øverst til høyre og flyttes i tittellinjen.

Mer: [Dine design, din sikkerhetskopi](chapter:files-and-saving#your-designs-your-backup)

### Hvor stort kan et design være?

Det finnes ikke ett enkelt tall; det kommer an på hvor designet lagres. I nettleseren er det nettleseren som setter grensen, ikke layerling: Chrome og Edge lar et nettsted bruke opptil 60 % av disken, vanligvis mange gigabyte for alle designene dine til sammen. Ett enkelt design, som .lyl eller lagret i ett stykke, kan være opptil 512 MB pakket og 1 GB upakket, og ett enkelt importert nett opptil omtrent 3,3 millioner trekanter. Med serverlagring på din egen server gjelder 512 MB per design. Det som gjør et design stort, er som regel historikken, siden hvert steg tar vare på nettene sine. Den lille stolpen nederst i midten av vinduet viser hvor nær designet ditt er det: den fylles fra grønt via gult og oransje til rødt, når du peker på den, viser den størrelsen på historikken og hvor full nettleserens lagring er, og et klikk åpner historikkens trinn med størrelsen deres.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### Designet mitt er for stort til å lagres. Hva nå?

Historikken og nettene tar for mye plass til sammen. Grensen er 64 MB for prosjektets data som ren tekst, før den pakkes; det er ikke størrelsen på filen på disken, som kan være opptil 512 MB pakket. Teksten må leses inn i nettleserfanen i ett stykke og gjøres om til objekter, noe som krever flere ganger sin egen størrelse i minne, og en fane får bare noen få GB uansett hvor mye RAM datamaskinen har. layerling har allerede prøvd med færre historikksteg før det sier fra om det. Slett historikken i historikkvisningen, forenkle de tyngste importerte nettene, eller lagre en .lyl med bare den nåværende tilstanden. Det røde varselet om det i editoren har knappen {{ui:historyView.delete}}, så du trenger ikke å åpne historikkvisningen for det. Hvis meldingen sier at ett objekt er for stort, er et enkelt nett eller en importert fil større enn en prosjektfil kan romme: da er det ikke historikken som står i veien, og bare å forenkle det nettet eller fjerne objektet hjelper.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on) og [Forenkle et importert nett](chapter:files-and-saving#simplifying-an-imported-mesh)

### Nettleseren har gått tom for minne. Hva hjelper?

Dette skjer med nett på millioner av trekanter, der ett steg trenger mer minne enn en nettleserfane får. Reduser trekantene i importerte nett med {{ui:editor.tool.simplify}}, lukk andre faner og prøv igjen. En kortere historikk hjelper også når det skjer under lagring. Det røde varselet i editoren tilbyr {{ui:historyView.delete}} for det.

Mer: [Store nett](chapter:files-and-saving#large-meshes)

### Et design åpnes svært sakte eller ikke i det hele tatt. Hva kan jeg gjøre?

Som regel har historikken med angresteg vokst seg svært stor. Valget {{ui:dashboard.openWithoutHistory}} i menyen til designet på startsiden leser bare den nåværende tilstanden; det sletter de tidligere stegene for godt, så ta sikkerhetskopi av designet først hvis du vil beholde dem. En tidligere versjon fra sikkerhetskopiene åpnes som et nytt design.

Mer: [Sikkerhetskopiere og gi videre](chapter:files-and-saving#backing-up-and-passing-on)

### layerling hakker. Hvilke innstillinger hjelper?

Valget {{ui:workspace.fastMode}} i innstillingene slår av skygger, kantlinjene på alle legemer og kameraets treghet, og tegner visningen bare i skjermoppløsning. Sjekk at nettleseren bruker grafikkortet: under `chrome://gpu` eller `edge://gpu` skal det stå «Hardware accelerated» ved siden av WebGL. Store importerte nett er den andre vanlige årsaken.

Mer: [Når layerling føles tregt](chapter:view-and-workplane#when-layerling-feels-slow)

### Editoren står stille eller beregner lenge. Vente eller laste inn på nytt?

Vent først. Utskjæringer, grupper og kantarbeid beregnes i bakgrunnen, og meldingen {{ui:status.computing}} vises mens de kjører; lange jobber som uthuling stopper av seg selv med en melding og endrer ingenting. Hvis CAD-kjernen måtte startes på nytt, sier meldingen det, og ingen ny innlasting trengs. Å laste inn på nytt er trygt, fordi hver endring lagres av seg selv, med ett unntak: mens det røde varselet {{ui:notice.designNotSavedTitle}} vises, må du eksportere en .lyl først.

Mer: [Når layerling føles tregt](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling sier at en del ikke kunne lastes inn. Hva nå?

En av programmets filer kom ikke frem, eller kopien på datamaskinen din er skadet. De lagrede designene dine er ikke berørt. Gå tilbake til startsiden mens du har internett, og åpne designet på nytt: da henter layerling selv en skadet fil fra serveren. Blir meldingen stående, lukker du layerling helt og starter det igjen noen minutter senere. Ikke slett nettleserens data på grunn av dette: da forsvinner designene dine også.

Mer: [Oppdateringer](chapter:offline-and-install#updates)

### 3D-visningen forblir tom, eller en melding sier at den ikke kunne starte. Hva nå?

Nettleseren kunne ikke starte WebGL, som tegner 3D-visningen. Årsaken ligger i nettleseren eller grafikkdriveren, ikke i designet ditt, og de lagrede designene dine blir ikke slettet. Lukk andre faner med 3D-innhold og start nettleseren på nytt, slå på maskinvareakselerasjon, tillat WebGL hvis en personverninnstilling eller en utvidelse blokkerer det, og oppdater nettleseren og grafikkdriveren. En annen nettleser er en rask test.

Mer: [Når layerling føles tregt](chapter:view-and-workplane#when-layerling-feels-slow)

## Importerte modeller

### Kommer fra et annet CAD-program: hvilke filtyper kan jeg importere, og hva følger med?

Importer STEP når CAD-programmet ditt eksporterer det: STEP gir nøyaktig CAD-geometri (avrundinger, faser og buede flater fungerer direkte), delnavn, farger og sammenstillinger som nøstede bunter. STL, OBJ og 3MF kommer inn som trekantnett (3MF og OBJ med `.mtl` eller ZIP beholder farger, og flater malt i sliceren forblir malt); kjør {{ui:editor.tool.makeExact}} på tekniske nett for å gjenskape nøyaktige flater. For 2D-omriss importerer DXF lukkede former i 4 mm høyde med separate hull og ekte buer, SVG blir en redigerbar 4 mm skissekropp, og PNG/JPG-bilder spores til skisser.

Mer: [Importere](chapter:files-and-saving#importere)

### «Forenkle nett» eller «Gjør eksakt»: hva velger jeg?

Verktøyet {{ui:editor.tool.simplify}} beholder en andel av trekantene, slik at en tung modell blir lettere; den forblir et nett. Verktøyet {{ui:editor.tool.makeExact}} bygger opp en modell av flater, sylindre, kjegler og kuler på nytt som et ekte CAD-legeme, slik at avrundinger og faser følger rene kanter og en STEP-eksport tar med ekte flater. Det tar opptil 400 000 trekanter; en figur eller en skanning forblir et nett. For en stor teknisk del: forenkle først, med {{ui:simplify.keepEdges}} på, og gjør den deretter eksakt.

Mer: [Forenkle et importert nett](chapter:files-and-saving#simplifying-an-imported-mesh) og [Gjøre et importert nett eksakt](chapter:files-and-saving#making-an-imported-mesh-exact)

### Nettet mitt har for mange trekanter til å skjæres. Er det en fast grense?

Nei. De 250 000 trekantene er bare standarden for å skjære i importerte nett, slik at tregere datamaskiner ikke henger seg opp. Lagre designet, og klikk så på knappen i meldingen som øker grensen; etter en gruppering grupperer den straks på nytt. Du kan også stille inn {{ui:workspace.booleanTriangleLimit}} selv, i innstillingene under {{ui:workspace.appearance}}, opptil 5 millioner. På en rask datamaskin tar et hull i et nett med 600 000 trekanter noen få sekunder; med 2 millioner kan det bli 20 sekunder eller mer og flere GB minne. Er det for mye for datamaskinen din, reduser nettet først med {{ui:editor.tool.simplify}}.

Ofte trenger du ikke å gruppere i det hele tatt: et hull du lar være ugruppert, skjæres ut av hvert legeme for seg når du eksporterer. Det går raskere, og en flerfarget modell som en litofani beholder fargelagene sine, som en gruppering ville slått sammen til ett legeme. Tar eksporten fortsatt lang tid, og legemene bare berører hverandre, huker du av for {{ui:export.keepOverlaps}} i eksportvinduet.

Mer: [Forenkle et importert nett](chapter:files-and-saving#simplifying-an-imported-mesh)

### Hvorfor mislykkes en utskjæring, eller hvorfor er nettet mitt «ikke vanntett»?

Et legeme kan bare skjæres ut når overflaten er lukket. Hvis et importert nett har åpninger, oppgir layerling delen og antallet åpne kanter og utelater den. Små hull lukker det selv; større må repareres i programmet modellen kom fra eller i et verktøy for nettreparasjon. Utskriftskontrollen viser hvilket legeme som er åpent.

Mer: [Kontrollere utskriften](chapter:printing#checking-the-print)

### Hvordan importerer jeg en SVG på riktig måte?

En SVG kommer inn som et skisselegeme, 4 mm høyt, og punktene kan endres i skissemodus. Skriv inn bredden i millimeter i importvinduet før du importerer; uten et tall beholder den sin egen størrelse. Et omriss som krysser seg selv, kommer inn med et hull der det dekker seg selv, som midten av en femtagget stjerne tegnet i én strek; en form som ikke lar seg bygge til et massivt legeme, blir utelatt og talt opp. Slå da sammen delene og lukk omrissene i tegneprogrammet, og importer på nytt. Omriss som ikke lar seg bygge til et eksakt legeme, tar SVG-en inn som et nett, og editoren sier fra om det: et nett har ingen fyllinnstillinger og har ikke knappen {{ui:nameTag.makeLayers}}. Gjør tekst om til baner i tegneprogrammet først: bokstaver som fortsatt er tekst, blir ikke lest.

Mer: [Importere](chapter:files-and-saving#importing)

### Hvordan får jeg omrisset eller silhuetten av en SVG i flere farger?

En SVG i flere farger kommer inn som ett legeme per farge, så fyllet kan ikke stilles inn for alle på én gang. Velg alle delene og klikk på {{ui:camera.sketchFromOutline}} i visningslinjen: det felles omrisset sett ovenfra blir én ny skisse, og knappen {{ui:sketch.finishSketch}} gjør den til et legeme. I egenskapene utelater {{ui:prop.sketchSilhouette}} hullene, og {{ui:prop.sketchFill}} satt til {{ui:prop.sketchFill.outside}} gjør den til en ytterlinje. Fargedelene forblir som de er.

Mer: [Fyll og silhuett](chapter:sketches#fill-and-silhouette)

### Hvordan gjør jeg en hul importert modell massiv?

En modell som er eksportert med vegg og tomt indre, består av to overflater: det ytre og det indre skallet. De hører sammen, så {{ui:inspector.separateParts}} skiller dem ikke fra hverandre. Sett en enkel form, for eksempel en boks eller en kule, inn i modellen slik at den dekker hele det tomme indre uten å stikke ut av veggen, marker begge og klikk på {{ui:editor.tool.group}}: da er modellen massiv.

Mer: [Gruppering](chapter:solids-and-holes#gruppering)

### Kan jeg glatte ut et nett eller flytte enkeltpunkter?

Nei. layerling er laget for eksakte legemer, så det finnes ikke noe verktøy for å glatte ut eller forme en overflate eller dra i enkeltpunkter. Glatt ut en skanning eller en figur i MeshLab eller Blender før du importerer den. Et sted på en del kan likevel repareres her: {{ui:editor.tool.deleteFace}} fjerner en kul eller en avrunding fra et legeme med eksakte flater, {{ui:faceTool.title}} skyver en plan flate ut eller inn, og {{ui:editor.tool.hull}} over to små bokser, én på hver side av et trinn, fyller trinnet. Det som stikker ut, skjærer du bort med en form som er satt til {{ui:inspector.hole}}.

Mer: [Slette flater](chapter:edges-and-hollowing#deleting-faces) og [Skyve en flate ut eller inn](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Avrundinger og faser

### Hvordan runder jeg av hjørnene på en boks eller plate?

For en ny del velger du {{ui:shape.roundedBox}} fra {{ui:library.section.basic}}, eller en {{ui:shape.box}}, som blir til en så snart du runder den av. Innstillingen {{ui:prop.cornerFillet}} i egenskapene, eller punktet på modellen, setter radien på de fire loddrette hjørnene, og de forblir runde når du endrer størrelsen. Innstillingen {{ui:prop.topBottomFillet}} runder også av topp- og bunnkantene; la den stå på 0 for en flat plate. På et legeme som allerede finnes, velger du det, klikker på {{ui:editor.tool.fillet}}, deretter {{ui:edge.verticalEdges}}, stiller inn størrelsen og klikker på {{ui:edge.apply}}.

Mer: [Fase og avrunde kanter](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Hvorfor kan ikke en avrunding legges på?

Som regel er den for stor for stedet: den ville løpt inn i naboflatene, eller kanten bøyer seg krappere enn radien. Én eller to millimeter mindre er ofte nok, og ved spisse vinkler trenger en avrunding mer plass enn radien skulle tilsi. Hvis kantene ikke kan avrundes sammen, tar du færre om gangen; kanten som står i veien, tegnes rød. Knappen {{ui:edge.findLargest}} søker etter størrelsen for deg.

For ytterkanter finnes det også en omvei: lag en enkel form med samme omriss og størrelse, for eksempel en boks eller en kapsel, fas eller avrund den, legg den nøyaktig over delen din, velg begge og klikk på {{ui:editor.tool.intersect}}. Bare det begge har felles, blir igjen, så delen din får de samme kantene. Dette kan bare ta bort materiale.

Mer: [Fase og avrunde kanter](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Hvorfor er avrundingene mine borte etter at jeg endret skissen?

Endrer du skissen med {{ui:inspector.editSketch}}, bygges legemet på nytt og har nye kanter. layerling legger avrundinger og faser på nytt på kantene som ligger der de gamle lå, så lenge legemet har like mange kanter som før. Med ett hjørne mer eller færre utelates de, og meldingen sier hvor mange. Angre henter alt tilbake.

Mer: [Lage et legeme av skissen](chapter:sketches#making-a-body-from-it)

### Hvorfor kan jeg ikke velge enkelte kanter på en importert modell?

STL, OBJ og 3MF har bare trekanter med seg, og kantverktøyene fungerer på nett med opptil 4000 trekanter. Verktøyet {{ui:editor.tool.makeExact}} gjør en teknisk del om til et ekte CAD-legeme, der et borehull har én rund kant som en avrunding kan følge. En STEP-fil har eksakt geometri med seg fra starten av.

Mer: [Gjøre et importert nett eksakt](chapter:files-and-saving#making-an-imported-mesh-exact)

### Hvordan faser eller avrunder jeg åpninger på en kropp med overflatestruktur eller tett nett?

{{ui:inspector.surfaceTexture}} gjør en form om til et tett trekantnett over grensen på 4 000 trekanter i {{ui:editor.tool.chamfer}} og {{ui:editor.tool.fillet}}, og {{ui:editor.tool.simplify}} ned til 4 000 trekanter vil ødelegge fine riller eller mønstre. Legg i stedet strukturen på til slutt: opphev grupperingen, klikk {{ui:inspector.surfaceRemove}} ([[Alt+X]]) for å få den glatte eksakte formen tilbake, grupper den med hullene, bruk {{ui:editor.tool.chamfer}} eller {{ui:editor.tool.fillet}} på kantene, og legg på {{ui:inspector.surfaceTexture}} til slutt (la {{ui:inspector.surfaceInside}} stå av, eller bruk {{ui:inspector.surfaceFacesPick}} slik at bare ytterveggene får mønsteret). På et importert STL-nett setter du en {{ui:shape.cylinder}} som hull i flukt med åpningen med fasens høyde, slår på {{ui:inspector.keepProportions}} under {{ui:inspector.taper}}, gjør {{ui:prop.topWidth}} dobbelt så mye bredere enn {{ui:prop.bottomWidth}} som fasen, og grupperer for å skjære en 45°-fas rett i nettet.

Mer: [En overflatestruktur](chapter:shapes#en-overflatestruktur) og [Fase og avrunde kanter](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Grupper, hull og mål

### Hvorfor blir hull ovale når jeg strekker en gruppe?

En gruppe som endrer størrelse, strekker alt i seg, som om det var tegnet på gummi. Velg {{ui:inspector.groupResizeKeepParts}} under {{ui:inspector.groupResize}} i innstillingene til gruppen: deler som strekker seg tvers over gruppen, blir strukket, mens hull og smådeler beholder størrelsen sin og avstanden til den nærmeste siden.

Mer: [Endre størrelse på en gruppe: beholde hull og små deler](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Hvorfor blir svalehalen min større når jeg gjør den til et hull?

For at den andre halvdelen skal kunne gli inn: Som hull blir en {{ui:shape.dovetail}} større på hver side med verdien i {{ui:prop.dovetailClearance}}, 0,2 mm i starten. Bredden og lengden som vises, er fortsatt målene til den solide formen. Det samme gjelder {{ui:shape.profileBar}}. Trenger du bare et trapes, setter du {{ui:prop.dovetailClearance}} til 0, og hullet blir nøyaktig like stort som den solide formen. Er delen i en gruppe, åpner du den med {{ui:group.edit}} og velger delen.

Mer: [Svalehale](chapter:threads-and-mechanics#svalehale)

### Hvordan snur jeg svalehalene når jeg deler en del?

I innstillingene for svalehalen, ikke med planet: med {{ui:split.connectors.dovetail}} valgt slår du av {{ui:split.dovetailAutoTurn}} og stiller inn {{ui:split.dovetailTurn}}. 0 legger tungene på langs, 90 på tvers, og en vinkel imellom dreier dem tilsvarende. {{ui:split.connectorCount}} bestemmer hvor mange tunger som står side om side. Det hjelper ikke å dreie hele designet, for den automatiske retningen følger snittflaten.

Mer: [Deling](chapter:solids-and-holes#deling)

### Hvorfor beholder gjengen min samme størrelse når jeg gjør en gruppe større?

En gjenge i en plate eller uten en rund vegg rundt seg beholder størrelsen sin, slik at skruen fortsatt passer. En gjenge på veggen til en rund kropp, som en boks eller et lokk, vokser i diameter med den når du gjør gruppen likt større i begge retningene på tvers av aksen. Stigningen forblir den samme. Endre størrelsen på begge halvdelene (boks og lokk) likt, slik at de fortsatt passer sammen. Vil du sette diameteren selv, åpne gruppen eller løs den opp, velg gjengen og skriv inn diameteren. Et gjenget hull som er skåret rett inn i en tynn, rund ring uten egen boring, vokser også med ringen.

Mer: [Endre størrelse på en gruppe: beholde hull og små deler](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Hvorfor måler det gjengede hullet mitt mindre enn målet jeg skrev inn?

Bredden som vises på et gjenget hull i visningen, tar med fasen ved åpningen, og den er bredere enn selve gjengen. Skriver du inn 97,5 mm der, blir en gjenge med stigning på 2 mm omtrent 95,3 mm, og stigningen endrer seg også litt. Skriv heller målet i {{ui:prop.diameter}} i egenskapspanelet, både for hullet og for bolten som hører til, og gi begge samme verdi i {{ui:prop.pitch}}. {{ui:prop.clearance}} legges da til hullet og gjør det bredere, aldri smalere. Målt mellom gjengetoppene er ethvert gjenget hull smalere enn diameteren sin. Er hullet smalere i den ene enden enn i den andre, er gjengen konisk, ofte fra en NPT-rørstørrelse der målene ble endret senere. Klikk på {{ui:inspector.threadMakeStraight}} i egenskapene, både for hullet og for bolten. {{ui:prop.clearance}} gjelder bare for {{ui:thread.bore}}: en {{ui:thread.rod}} brukt som hull har ingen klaring. Linjen under {{ui:prop.diameter}} viser begge breddene, og {{ui:thread.counterpart}} legger til en del som passer, med klaring.

Mer: [Gjenger for 3D-utskrift](chapter:threads-and-mechanics#threads-for-3d-printing)

### Hvorfor forblir sylinderen min rund når jeg drar i én side?

En sylinder har én diameter, så hvert håndtak endrer begge sider samtidig, enten {{ui:inspector.keepProportions}} er på eller av. For å få en oval velger du sylinderen og klikker på {{ui:inspector.makeEllipse}} i egenskapene: den blir formen {{ui:shape.ellipse}}, det samme legemet, der du så stiller inn lengde og bredde hver for seg. En sylinder med fas, avrunding eller vegg, én som er viklet, skåret til et stykke eller gruppert, eller én som allerede er gjort om til et nett, kan ikke gjøres om på denne måten; velg {{ui:shape.ellipse}} fra starten av for dem.

Mer: [Innstillingene til formen](chapter:shapes#the-shape-s-settings)

### Størrelsen på delen min endres når jeg ruller musehjulet. Hvordan hindrer jeg det?

Når du har klikket i et tallfelt, endrer musehjulet tallet så lenge pekeren er over feltet, med [[Ctrl]] i små trinn. Klikk på et tomt sted etter at du har skrevet, så reagerer ikke feltet lenger. Vil du beskytte størrelsen varig, velger du delen og klikker på skjoldet øverst i innstillingene ({{ui:contextMenu.lockShape}}) eller trykker [[Ctrl]]+[[Shift]]+[[L]]: Delen kan fortsatt flyttes, dreies og grupperes, men beholder størrelsen. Samme klikk eller snarvei låser den opp igjen. [[Ctrl]] (eller [[Cmd]] på Mac) sammen med musehjulet zoomer ikke selve nettlesersiden noe sted i redigeringsprogrammet; bruk [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] og [[Ctrl]]+[[0]] hvis du vil zoome siden.

Mer: [Velge](chapter:select-and-arrange#selecting)

### Hvorfor mislykkes gruppering, eller hvorfor har resultatet spalter?

Enten er en del ikke lukket, noe meldingen oppgir, eller så møtes to deler nesten uten å berøre hverandre ordentlig. Del opp gruppen igjen, juster delene nøyaktig eller endre en størrelse eller posisjon litt, og grupper på nytt. Svært tette nett over grensen for å skjære i importerte nett blir ikke slått sammen i det hele tatt.

Mer: [Gruppering](chapter:solids-and-holes#grouping)

### Hvorfor forsvant en del da jeg grupperte den?

I en gruppe skjærer hullene i hvert massivt legeme i den som de berører. En del som hører hjemme inni et hull, for eksempel en hylse i et borehull, blir også skåret bort hvis du grupperer alt i ett steg. Del opp gruppen igjen med [[Ctrl]]+[[Shift]]+[[G]], grupper legemet med hullene sine først, velg deretter den gruppen sammen med delen og grupper på nytt. Hullene i den første gruppen skjærer da bare det som ligger i den.

Mer: [Gruppering](chapter:solids-and-holes#grouping)

### Hvorfor kan jeg ikke løse opp en gruppe?

Gruppen eller bunten er låst, eller formen er låst (hengelåsen eller skjoldet øverst i innstillingene lyser, og det vises en hengelås ved håndtakene). Lås den opp med [[Ctrl]]+[[L]] (eller [[Ctrl]]+[[Shift]]+[[L]] for formlåsen), eller klikk på hengelåsen eller skjoldet i innstillingene eller objektlisten; deretter virker {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) og {{ui:inspector.separateParts}} igjen.

Hvis deling, skalering eller redigering av en gruppe avvises med en melding som nevner en del inni den, har denne delen låst form (skjoldet vises når du utvider gruppen i objektlisten). Velg gruppen og trykk [[Ctrl]]+[[Shift]]+[[L]] eller klikk på skjoldet for å låse opp gruppen og alle formlåste deler i den samtidig.

Mer: [Gruppering](chapter:solids-and-holes#grouping)

### Hvordan endrer jeg én del inni en gruppe?

Velg gruppen og trykk på [[E]], eller dobbeltklikk på den. Delene ligger da hver for seg og kan endres; når du fullfører, bygges gruppen på nytt. Avrundinger og faser som var lagt på hele gruppen, går tapt når den bygges på nytt.

Mer: [Redigere en gruppe](chapter:solids-and-holes#editing-a-group)

### Kan jeg koble kopier sammen, slik at en endring av én endrer alle?

Nei, og det er med vilje. I layerling arbeider du direkte med legemene: det du ser, er det du har, og en endring av én del endrer aldri en annen bak ryggen din. layerling er ikke et parametrisk CAD-program og vil heller ikke bli det. Koblinger mellom deler ville reise spørsmål i nesten hvert verktøy (hull i grupper, speiling, avrunding av bare én kopi, eksport), gjøre layerling vanskeligere å bruke, særlig for nybegynnere, og være svært mye arbeid å bygge og holde i gang. Vil du endre mange kopier på én gang, velg alle: en størrelse du skriver inn i innstillingene, gjelder for hver av dem, og hver blir der den er.

Mer: [Endre flere deler samtidig](chapter:select-and-arrange#endre-flere-deler-samtidig)

### Hvorfor virker ikke en beskyttet sone når jeg endrer størrelsen på en del med håndtakene?

En beskyttet sone virker bare med kommandoene som skalerer eller deformerer en del rundt den: {{ui:scalePercent.title}} (høyreklikk på delen), strekking og {{ui:inspector.deformKeepingZones}} for avsmalning, vridning eller helning. Hvis du drar i et håndtak eller skriver inn en størrelse, skalerer layerling hele delen som vanlig, og sonen har ingen virkning. Sjekk også at sonen overlapper delen og at {{ui:inspector.keepShapeZone}} er avkrysset i sonens egenskaper.

Mer: [Skalere i prosent](chapter:select-and-arrange#skalere-i-prosent)

### Hvordan henter jeg tilbake én del fra en tidligere tilstand?

Åpne historikkvisningen, flytt glidebryteren til tilstanden som fortsatt hadde delen, klikk på delen og velg {{ui:historyView.bringBack}}. En kopi lander i det nåværende designet slik den var og der den lå, med klokkeslettet i navnet.

Mer: [Se tilbake: historikkvisningen](chapter:select-and-arrange#looking-back-the-history-view)

### Hvordan fyller jeg et hull jeg ikke lenger trenger?

Hvis hullet fortsatt er en del av en gruppe, del den opp med {{ui:editor.tool.ungroup}}, slett legemet som lager hullet, og grupper resten igjen. Hører det til selve legemet, velg legemet, klikk på {{ui:editor.tool.deleteFace}}, hold inne [[Shift]] og klikk inni hullet slik at hele veggen blir valgt, og trykk deretter [[Delete]]: flatene rundt lukker åpningen. I et kantet hull klikker du på hver vegg, og i et hull med bunn også på bunnen. En importert STL-, OBJ- eller 3MF-fil trenger {{ui:editor.tool.makeExact}} først. Hvis layerling sier at åpningen ikke lar seg lukke, sett en egen massiv form inn i hullet og grupper de to.

Mer: [Slette flater](chapter:edges-and-hollowing#slette-flater)

### Hvordan setter jeg et hull midt i en trekant?

Verktøyet {{ui:editor.tool.align}} sentrerer allerede et tresidet {{ui:shape.polygon}} på sitt naturlige geometriske sentrum — punktet som ligger like langt fra alle tre hjørnene, der en aksel eller en skrue hører hjemme. Sentrer hullet med {{ui:editor.tool.align}} fra venstre mot høyre og forfra og bakover, så havner det rett i midten uten ekstra forskyvning. Alle tre sidene på et {{ui:shape.polygon}} er like lange når {{ui:prop.length}} er {{ui:prop.width}} ganger 0,866: med en bredde på 30 mm blir lengden 25,98 mm.

Mer: [Plassere og justere former](chapter:shapes#adding-a-shape)

### Hvorfor er skisselinjene mine tynne og stiplede, og hvorfor blir det ikke noe legeme av dem?

{{ui:sketch.construction}} er slått på i gruppen {{ui:sketch.group.draw}}: nye linjer er da konstruksjonslinjer. De tegnes tynne og stiplede og er aldri en del av legemet. Slå det av med knappen eller med [[6]] (når ingen linje tegnes). En linje du allerede har tegnet, blir vanlig igjen når du klikker på den og velger {{ui:sketch.makeSolid}}; for flere linjer drar du først en ramme rundt dem med {{ui:sketch.select}}. Lukk deretter omrisset og klikk på {{ui:sketch.finishSketch}}.

Mer: [Konstruksjonslinjer](chapter:sketches#construction-lines)

### Hvor høyt blir et legeme fra en skisse, og hvordan endrer jeg det?

Still inn {{ui:sketch.extrudeHeight}} rett i linjen øverst i skissen (10 mm som standard) før du klikker på {{ui:sketch.finishSketch}}. Etterpå kan du også velge legemet og endre {{ui:prop.height}} i egenskapene, slik som med enhver annen form.

Mer: [Lage et legeme av skissen](chapter:sketches#making-a-body-from-it)

### Hvordan får jeg en kant rundt et navn, som en forskyvning i LightBurn?

Velg teksten og klikk på {{ui:nameTag.makeLayers}} øverst i innstillingene: bokstavene blir liggende øverst, og under dem ligger bredere lag i egne farger. Still inn hvor langt hvert lag rekker utenfor bokstavene, fjern lag med **–**, kryss av for {{ui:nameTag.noHoles}} for en bakplate uten åpninger, og legg til {{ui:nameTag.keyring}} hvis du trenger det. For andre legemer gjør verktøyet {{ui:editor.tool.offset}} med avkrysning for {{ui:offset.sideways}} bare omrisset større og beholder høyden.

Mer: [Lag og navneskilt](chapter:text#layers-and-name-tags)

### Hvordan får jeg lik avstand mellom delene mine?

Velg tre eller flere deler, trykk på [[L]] ({{ui:editor.tool.align}}) og klikk på det bredere punktet med en strek på hver side, ved siden av midtpunktet på en linje. Mellomrommet mellom nabokantene blir da likt overalt, selv om delene har ulik størrelse; den første og den siste blir stående der de er. Hvis den flate boksen de står på også er valgt og er lengre i den retningen enn alle dem, blir avstanden ut til kantene på den også lik. For å gjenta én del med en avstand du skriver inn selv bruker du {{ui:editor.tool.array}}.

Mer: [Lik avstand](chapter:select-and-arrange#equal-gaps)

### Hvordan gjør jeg bunnen i et uthulet legeme tykkere enn veggene?

I vinduet {{ui:editor.tool.hollow}} slår du på {{ui:shell.floorOwn}} og stiller inn {{ui:shell.floorThickness}}, for eksempel 4 mm under 2 mm vegger. Er legemet allerede hult, velger du det og åpner {{ui:faceTool.title}} i gruppen {{ui:editor.section.mirrorPattern}}, klikker på innsiden av bunnen, velger {{ui:faceTool.direction.out}}, lar {{ui:faceTool.inset}} stå på 0 og setter {{ui:faceTool.depth}} til den ekstra tykkelsen, for eksempel 2 mm for en 4 mm bunn under 2 mm vegger. Klikk deretter på {{ui:faceTool.apply}}. Yttermålet forblir som det er.

Mer: [Skyve en flate ut eller inn](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Hvordan lager jeg et innlegg med rom til en skuff?

Legg til en boks som er litt mindre enn innsiden av skuffen, klikk på {{ui:editor.tool.hollow}} og la bare {{ui:shell.side.top}} være åpen. Fold ut {{ui:shell.extras}} og slå på {{ui:shell.dividers}}: med {{ui:shell.dividersGrid}} angir du hvor mange som går på tvers og på langs, med {{ui:shell.dividersManual}} plasserer du hver vegg selv, så rommene kan ha ulik størrelse. Klikk deretter på {{ui:shell.apply}}. Vil du endre skilleveggene senere, åpner du {{ui:editor.tool.hollow}} på den boksen igjen.

Starter du i stedet med den ytre boksen, huker du av for {{ui:shell.insert}}: skilleveggene blir et eget brett som passer nedi. En skuff med en åpen side får bare et løst brett uten skillevegger, så til en inndelt skuff skriver du ut innlegget som en egen del og legger det i.

Mer: [Hule ut legemer](chapter:edges-and-hollowing#hule-ut-legemer)

### Hvorfor ligger kopiene i et sirkelmønster så langt fra hverandre?

Et sirkelmønster dreier kopiene rundt et midtpunkt, og delens avstand til midtpunktet er radiusen. Har du ikke satt et rotasjonspunkt, er midtpunktet midten av platen. En del utenfor midten får derfor en stor sirkel. For en tett ring setter du {{ui:array.centerX}} og {{ui:array.centerY}} i mønsteret til et punkt ved siden av delen, så langt fra den som radiusen på ringen skal være, eller du klikker på en flate nær det punktet med {{ui:editor.tool.rotationPivot}} før du åpner mønsteret.

Mer: [Mønstre: rad og sirkel](chapter:select-and-arrange#m-nstre-rad-og-sirkel)

### Hvordan deler jeg en del i mer enn to biter?

Velg delen, åpne {{ui:split.title}}, bli på {{ui:split.modeSplit}} og sett {{ui:split.pieces}} til et tall fra 2 til 10. Alle snitt lages samtidig med jevn avstand, og hvert snitt får koblingene du har valgt. Er delen for stor for skriveren din, velg {{ui:split.modeFit}} i stedet: den skjærer i X, Y og Z samtidig, i så få biter som får plass på platen.

Med mer enn to biter kan du ikke plassere hvert snitt for hånd. For snitt på dine egne steder lar du {{ui:split.pieces}} stå på 2 og deler, velger så biten du vil dele videre og deler den på neste sted.

Mer: [Deling](chapter:solids-and-holes#deling)

### Hvordan deler jeg bare en del av en modell, for eksempel veggene i et hus uten taket?

{{ui:split.title}} skjærer bare i det som er valgt, og planet går alltid helt gjennom. Er taket et eget objekt, velger du bare veggene og deler dem; taket forblir helt. Er begge i en gruppe, klikker du først på {{ui:editor.tool.ungroup}}.

Er huset én enkelt kropp, skjærer du av taket først: sett {{ui:split.orientation}} til **Z**, flytt planet til rett under taket og del. Velg deretter bare den nederste delen og del den der du vil. Til et snitt nummer to på tvers av det første velger du begge halvdelene.

Skal du bare kutte på ett sted, for eksempel en finger av en figur, bruker du {{ui:shape.box}} som skjæreverktøy. Legg den til, sett den til {{ui:inspector.hole}}, og plasser og drei den slik at den dekker alt bortenfor snittet og ingenting annet: flaten er snittplanet. Velg modellen og {{ui:shape.box}}, og klikk på {{ui:editor.tool.group}}. Vil du beholde det avkuttede stykket som en egen del, lar du {{ui:shape.box}} være {{ui:inspector.solid}}, velger begge, klikker på {{ui:editor.tool.cutOut}} med modellen som {{ui:cutOut.host}}, slår på {{ui:cutOut.keepBoth}} og setter {{ui:cutOut.clearance}} til 0.

Mer: [Deling](chapter:solids-and-holes#deling)

### Hvordan velger jeg hvilken halvdel av en deling som får tappene?

Med {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} og {{ui:split.connectors.snaps}} står tappene, kanten, fjæren eller finnene alltid på halvdelen bak pilen på snittplanet (minushalvdelen), og hullene, forsenkningen, sporet eller slissen i halvdelen pilen peker mot (plushalvdelen). Klikk {{ui:split.swapSides}} i vinduet {{ui:split.title}} for å snu planet 180° på stedet — halvdelene bytter roller uten at snittet flytter seg. En svalehale bytter dem selv ved et snitt der minus-halvdelen har plass til flere av sporene enn pluss-halvdelen, som ved en del som er gjort tykkere på den ene siden av snittet; slik beholder hvert snitt tungene sine.

Mer: [Deling](chapter:solids-and-holes#deling)

### Hvordan lager jeg en trakt eller en hul kjegle?

Ta {{ui:shape.loft}} fra formbiblioteket (under {{ui:library.section.vessels}}). Sett begge konturene til {{ui:loft.round}}, gi bunnen og toppen hver sin bredde og lengde (dine to diametre), still inn høyden og en {{ui:prop.loftWall}}, for eksempel 3 mm: kroppen blir et rør som er åpent i begge ender. {{ui:prop.loftTopWall}} gir toppen en egen vegg, forskyvningen og helningen av toppen heller den til siden, som for en helletut, og {{ui:prop.loftSegments}} bestemmer hvor rund den blir.

Mer: [Loft](chapter:threads-and-mechanics#loft)

### Hvordan får jeg et Voronoi-mønster på et hvilket som helst legeme?

Velg legemet, klikk på {{ui:editor.tool.hollow}}, la retningen stå på {{ui:shell.direction.inward}}, og slå på {{ui:shell.openWall}}: Voronoi-celler skjæres tvers gjennom veggen. {{ui:shell.openWallCell}} og {{ui:shell.openWallWeb}} bestemmer hvor fint mønsteret blir. Hvis cellene ikke lar seg skjære, for eksempel i et lite eller flatt legeme, gjør du dem mindre. {{ui:shape.vase}} og et {{ui:shape.egg}} som kan åpnes, har samme bryter i sine egne innstillinger.

Skal mønsteret bare ligge på overflaten, bruker du {{ui:inspector.surfaceTexture}} med mønsteret {{ui:surfaceTexture.cells}}. Til en flat plate med celler bruker du {{ui:shape.patties}} med mønsteret {{ui:patties.pattern.cells}}; med {{ui:prop.pattiesMode}} satt til {{ui:patties.mode.pieces}} og som {{ui:inspector.hole}} skjærer de cellene i et annet legeme når begge grupperes.

Mer: [Hule ut legemer](chapter:edges-and-hollowing#hule-ut-legemer)

### Hvordan får jeg et Voronoi-mønster på et egg som kan åpnes?

Legg ut et {{ui:shape.egg}}, velg hengslede, skrudde, skyvbare, klikkbare eller knuste halvdeler under {{ui:prop.eggParts}}, og slå på {{ui:shell.openWall}} direkte i eggets innstillinger — {{ui:editor.tool.hollow}} trengs ikke siden halvdelene allerede er hule. Skjøtering, kobling, hengselledd, åpnetapp, flat bunn og snorhull forblir hele, og {{ui:shell.openWallSupportFree}} er på som standard for utskrift uten støtte.

Mer: [Egg](chapter:shapes#egg)

### Hvordan endrer jeg en tekst etter at jeg har viklet den rundt en sylinder?

Viklingen baker teksten til et nett: tekstinnstillingene forsvinner, og den kan ikke lenger redigeres. Angre viklingen med {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), endre den flate teksten og vikl den på nytt med samme diameter; historikkvisningen kan se lenger tilbake. For sikkerhets skyld: dupliser den flate teksten før du vikler, og skjul kopien, så kan du alltid gå tilbake til den.

Mer: [Vikle rundt en sylinder](chapter:shapes#vikle-rundt-en-sylinder)

### Jeg finner ikke en del lenger. Hvor er den?

Den ligger sannsynligvis langt ved siden av platen. Åpne objektlisten ({{ui:editor.tool.showOutliner}} eller [[Ctrl]]+[[Shift]]+[[O]]), klikk på delen og trykk [[F]]: Visningen går til den, uansett hvor langt unna den er. For å få den tilbake på platen skriver du 0 for {{ui:prop.positionX}} og {{ui:prop.positionY}} under {{ui:inspector.position}} i innstillingene. Er øyet ved siden av navnet krysset over, er delen bare skjult; et klikk på øyet viser den igjen.

Mer: [Objektlisten](chapter:select-and-arrange#the-object-list)

### Hvordan skriver jeg inn en enhet eller prosent i et målfelt?

Alle lengdefelt godtar en enhet etter tallet (`mm`, `cm`, `m`, `in` eller `"`, `ft` eller `'`, `stud`) og regner den om til feltets enhet – også tommebrøker (`1 5/8 in`), flere enheter (`1 ft 2 in`) og summer (`1 in + 3 mm`). I bredde, lengde, høyde og diameter gjelder en prosent av nåværende verdi: `50%` halverer den, `110%` legger til en tidel, og `(40+10)%` fungerer også. En sum med prosenttegn som `10+10%` blir ikke lest fordi den kan bety 10,1 eller 11 – skriv `110%` eller `10*1.1` i stedet.

Mer: [Former](chapter:shapes#innstillingene-til-formen)

### Hvordan setter jeg en tekst eller en del oppå en annen del?

Velg den og trykk [[C]], eller høyreklikk på den og velg {{ui:contextMenu.carry}}. Den følger da musepekeren og legger seg på flaten under den, også bunnen av en boks eller en skrå flate, slik som Cruise i Tinkercad. Et klikk setter den ned, [[Esc]] lar den bli der den var. {{ui:editor.tool.layFlat}} gjør noe annet: det dreier en del slik at flaten du klikker på, ligger på arbeidsplanet.

Mer: [Legge flatt på en flate](chapter:select-and-arrange#legge-flatt-pa-en-flate)

### Hvordan legger jeg en tekst inn i en annen del, så den ligger i flukt?

Plasser teksten slik at den rekker like dypt inn i delen som den skal ligge innfelt, og overflaten på den er i flukt med overflaten. Velg teksten og delen, klikk på {{ui:editor.tool.cutOut}}, la {{ui:cutOut.clearance}} stå på 0 og klikk på {{ui:cutOut.apply}}: Delen får en lomme i bokstavenes form, og teksten blir stående i den i flukt med overflaten, som et eget legeme du kan gi en annen farge eller printe i et annet filament. En logo eller et annet massivt legeme fungerer på samme måte.

Mer: [Skjære ut et legeme av et annet](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Finnes det en liste over alle former og innstillingene deres?

Ja. [Formkatalogen (PDF)](https://layerling.com/downloads/layerling-shapes-nb.pdf) viser hver form i biblioteket med alle innstillinger: startverdi, hvor langt den rekker og hva den gjør. Den lages på nytt ved hver utgivelse.

Mer: [Alle former på ett sted](chapter:shapes#alle-former-pa-ett-sted)

### Hvordan feller jeg en logo inn i en del til en bestemt dybde?

Plasser logoen, for eksempel en skisse eller en importert SVG, foran flaten den skal inn i, for eksempel over et lokk; de to trenger ikke å berøre hverandre. Velg først logoen, deretter delen, og klikk på {{ui:editor.tool.punch}}. Velg {{ui:punch.depthLimit}}, still inn {{ui:punch.depth}}, for eksempel 1 mm, og klikk på {{ui:punch.apply}}: Delen får en lomme med flat bunn i logoens form. Logoen blir stående der den er; slett eller skjul den hvis du ikke trenger den lenger. Skal et stykke i en annen farge ligge i lommen, setter du en {{ui:punch.clearance}} slik at det passer inn.

Mer: [Stanse et omriss gjennom et legeme](chapter:solids-and-holes#stanse-et-omriss-gjennom-et-legeme)

### Hvordan bygger jeg et skipsskrog eller en flykropp ut fra tverrsnittene?

Tegn hvert tverrsnitt (spant) som sin egen skisse eller importer det som en SVG, hver med ett omriss. Stable dem liggende flatt, hvert i den høyden det hører hjemme langs skroget, velg alle sammen, opptil tolv, og klikk på {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} i innstillingene fører veggene i én kurve gjennom alle sammen. Drei deretter det ferdige legemet for å legge skroget ned. Vil du endre et tverrsnitt senere, åpner du legemet med {{ui:group.edit}}.

Mer: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#skj-ring)

### Hvordan gjør jeg et bilde om til et puslespill?

Legg bildet som referansebilde over en flat plate, og klikk på {{ui:referenceImage.paint}} på kortet til bildet. Velg så platen og klikk på {{ui:editor.tool.jigsaw}}. Fargene blir værende på brikkene; eksporter som 3MF for flere farger.

Mer: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puslespill)

### Kan jeg skrive ut formbiblioteket?

Ja. Avsnittet [Alle former på ett sted](chapter:shapes#alle-former-pa-ett-sted) viser alle formene i biblioteket i sine seksjoner med bilde og navn. Knappen over skriver ut arket for seg selv eller lagrer det som PDF, med en linje under hver form til egne notater.

Mer: [Alle former på ett sted](chapter:shapes#alle-former-pa-ett-sted)

### Hvordan får jeg to sammenskrudde deler til å flukte når de er strammet?

Plasser begge delene på arbeidsflaten nøyaktig slik de skal sitte når de er skrudd stramt sammen, med merkene på linje og endeflatene mot hverandre. Velg begge delene og kjør {{ui:inspector.matchThreads}} fra egenskapspanelet, kontekstmenyen eller kommandosøket: layerling justerer {{ui:prop.threadStartAngle}} på den ene gjengen slik at de bærende flankene møtes med slakken tatt opp. Etter en kort prøvetrykk kan du finjustere {{ui:prop.threadStartAngle}} med de siste gradene hvis utskrevne flater eller elefantfot forskyver stoppet litt.

Mer: [Gjenger for 3D-utskrift](chapter:threads-and-mechanics#threads-for-3d-printing)

## Utskrift og eksport

### STL, 3MF, OBJ eller STEP: hva bør jeg velge?

Til skriveren: 3MF eller STL. 3MF beholder hvert legeme som en del med navn og farge; STL er ett nett i én farge. OBJ tar også med farger. STEP er til andre CAD-programmer: det inneholder den eksakte geometrien med avrundinger og faser.

Mer: [Eksportere](chapter:files-and-saving#exporting)

### Hvorfor er STL-en min ti ganger for stor eller for liten?

En STL-fil har ingen enhet, bare tall. layerling skriver dem i millimeter. Et program som leser dem som centimeter, viser modellen ti ganger for stor. Velg millimeter når du importerer filen der, eller eksporter 3MF, som oppgir enheten. Er 3MF-filen også for stor, sjekk enheten i layerling: med {{ui:scale.centimeters}} under {{ui:workspace.title}} betyr 10 altså 100 mm. Leser et program tallene som tommer, vises modellen 25,4 ganger for stor: en del på 3,5 tommer (88,9 mm) i høyden kommer inn som omtrent 90 tommer. Velg millimeter der også.

Mer: [Eksportere](chapter:files-and-saving#exporting)

### 3MF-en min åpnes på én plate i slicer-programmet. Hvordan får jeg én plate per del?

layerlings 3MF har ingen egne plater: Bambu Studio og OrcaSlicer leser bare platene fra en 3MF sammen med prosjektinnstillingene, og de ville ha erstattet dine egne skriver-, filament- og prosessprofiler, så eksporten utelater dem. Trykk **Arrange** (A) i slicer-programmet etter at filen er åpnet: deler som tar det meste av utskriftsplaten, havner én per plate. Eller velg {{ui:export.platesEach}} under {{ui:export.plates}} i eksporten: da får du en ZIP med én 3MF per plate, eller med {{ui:export.saveToShared}} enkeltfilene i servermappen.

Mer: [Eksportere](chapter:files-and-saving#exporting)

### Kan jeg designe noe som er større enn platen på skriveren min?

Ja: i {{ui:workspace.title}} under {{ui:workspace.workplane}} går listen {{ui:workspace.size}} opp til 2000 × 2000 mm, og i {{ui:workspace.width}} og {{ui:workspace.length}} kan du skrive inn opptil 5000 mm. Når du vil skrive ut, lager du først en kopi med {{ui:dashboard.openCopy}} i menyen til designet på startsiden, for de neste trinnene flytter delene fra hverandre. I kopien velger du skriveren din på samme sted under {{ui:workspace.printer}}: da er hver utskriftsplate like stor som platen på skriveren. Velg en del som er for stor, og del den med {{ui:split.modeFit}} i {{ui:editor.tool.split}}. Klikk deretter, uten at noe er valgt, på {{ui:editor.tool.buildPlates}} og i linjen på {{ui:plates.arrange}}; det som ikke får plass på en plate, blir stående, og [[D]] setter ned valgte deler som henger i luften.

Mer: [Utskriftsplater](chapter:view-and-workplane#utskriftsplater)

### Hvordan kommer fargene mine over i sliceren?

Eksporter 3MF. Hvert legeme beholder fargen sin, og et legeme som er malt i flere farger, har malingen på flatene sine. Bambu Studio og OrcaSlicer spør ved åpning hvordan fargene skal kobles til filamentene dine. Hvert legeme kommer inn på filamentet til fargen sin, noe du kan endre i sliceren; et legeme med flere farger har i tillegg flatene sine malt med filamentene sine, slik at OrcaSlicer og slicerne som bygger på den, også tar over disse fargene. Eksportvinduet lister opp fargene under {{ui:export.colors.title}}, nummerert i den rekkefølgen sliceren gjør dem til filament 1, 2, 3 …: hvis farger blir byttet om i utskriften, sjekk hvilket filament hvert nummer fikk. To farger som ser nesten like ut, blir likevel to filamenter; knappen {{ui:export.colors.merge}} slår dem sammen til én farge.
Hvilke som helst to andre farger slår du sammen under {{ui:export.colors.combine}}: velg fargen som skal bort og den den skal bli til. Det rydder også opp i en farge du malte over nesten overalt, der de siste få prikkene likevel ble sitt eget filament.
Importerer du 3MF-filen i et Bambu Studio-prosjekt som allerede er åpent? Da beholder Bambu Studio prosjektets filamenter og maler de malte flatene med filens numre: en rosa som er filament 2 i filen, havner på prosjektets filament 2. Velg derfor i eksportvinduet for hver farge nummeret på filamentet den ligger på i skriveren din. Designet husker numrene; et nummer ingen farge har, blir et ubrukt filament i filen, og {{ui:export.colors.renumber}} setter fargene tilbake i rekkefølgen sin.

Hvis sliceren din, som Creality Print, ikke tar over fargene på separate legemer, velger du alle delene, klikker på {{ui:editor.tool.group}}, slår på {{ui:inspector.multicolor}} ([[Shift+M]]) og eksporterer 3MF på nytt. Ligger flate fargelag oppå hverandre, bør du heller la dem være separate legemer eller en bunt: i en gruppe kan fargen i sliceren trenge ned i lagene under. STL bærer aldri farger; PrusaSlicer 2.9 leser malte 3MF-farger (opptil 15), mens Cura ignorerer 3MF-farger og trenger fargeskift ved laghøyde eller separate filer per farge.

Mer: [Male i flere farger](chapter:shapes#painting-in-several-colours)

### Hvordan skriver jeg ut to materialer, for eksempel TPU og PETG, slik at de holder sammen?

Slå på **beam interlocking** (sammenlåsing med bjelker) i sliceren: Der de to filamentene berører hverandre, skriver den ut bjelker av det ene inn i det andre og bytter retning på dem med få lags mellomrom. OrcaSlicer, Bambu Studio og PrusaSlicer 2.9 har det; som standard er det av. Fra layerling trengs to legemer som berører hverandre uten mellomrom: Del emnet med {{ui:editor.tool.split}}, med {{ui:split.connectors}} satt til {{ui:split.connectors.none}}, gi hver halvdel sin egen farge og eksporter 3MF. Behold begge som deler av ett objekt i sliceren. Skal selve modellen også holde dem fast, velger du {{ui:split.connectors.dovetail}} i stedet, setter {{ui:split.connectorClearance}} til 0 og slår av {{ui:split.dovetailChamfers}}. Skriv ut et lite prøvestykke først, for ikke alle materialpar holder like godt.

Mer: [Deling](chapter:solids-and-holes#deling)

### Delene mine passer ikke inn i hverandre. Hvor mye klaring trenger de?

Vanligvis 0,2 til 0,4 mm, avhengig av skriveren. Pasningstesten måler det: skriv ut den lille platen med sju hull, finn det trangeste hullet pinnen fortsatt kan dreies i, og skriv inn den verdien som skriverens spillerom. Nye lokk, svalehaler og gjenger tar da utgangspunkt i det. Sitter delene allerede i hverandre i designet, klikker du på paret i listen til {{ui:editor.tool.clearance}} og så på {{ui:fitPiece.make}}: Bare stedet som må passe, kommer ut som to små stykker du skriver ut først.

Mer: [Skriverens spillerom: pasningstesten](chapter:printing#your-printer-s-play-the-fit-test)

### Byggeklossene mine sitter for stramt eller for løst. Hvordan finner jeg riktig pasning?

Velg en kloss og klikk på {{ui:workspace.fitTestMake}} i innstillingene dens. Det legger tolv små klosser på platen, hver med sin pasning og tallet på forsiden. Skriv dem ut og prøv dem på klosser du har. Skriv inn tallet fra den som holder best, under {{ui:brick.play}} på en kloss, og klikk på {{ui:brick.playForAll}}: alle klosser i designet får denne pasningen, og nye klosser starter med den. Låste klosser og klosser i grupper beholder sin. Holder et annet tall bedre på undersiden, slår du på {{ui:brick.playUnderOwn}} og skriver det inn under {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Hvis klosser løsner der bare kanten sitter på knotter, øker du {{ui:brick.wall}}.

Mer: [Byggeklosser](chapter:shapes#byggeklosser)

### Skruen passer i den printede mutteren, men ikke i gjengehullet. Hvorfor?

Et {{ui:thread.bore}} skjæres på samme måte som en {{ui:thread.nut}}, men har egne innstillinger og tar ikke over mutterens. Det enkleste: dupliser mutteren som passer, sett {{ui:inspector.threadRole}} til {{ui:thread.bore}}, så {{ui:prop.clearance}} og aksialt spillerom blir beholdt, og still inn lengden. Bruk så {{ui:editor.tool.ungroup}} på delen, bytt den gamle gjengen med denne og {{ui:editor.tool.group}} igjen. En gjenge gjennom en tykk del er lengre enn i en mutter og går tyngre; stopper den fortsatt, legg til 0,1 mm på {{ui:prop.clearance}}.

Mer: [Gjenger for 3D-utskrift](chapter:threads-and-mechanics#threads-for-3d-printing)

### Kan jeg kontrollere bevegelige deler før jeg skriver dem ut?

layerling simulerer ikke bevegelse, ledd eller strømning, men du kan kontrollere delene én stilling om gangen. {{ui:editor.tool.clearance}} viser for hvert par om delene overlapper, berører hverandre eller står for tett. For en del som dreier, setter du rotasjonspunktet på aksen med {{ui:editor.tool.rotationPivot}}, skriver en vinkel under {{ui:inspector.rotation}} og kontrollerer på nytt. Slik finner du bare kollisjoner i de stillingene du prøver.

Mer: [Kontrollere klaring](chapter:measuring-and-notes#kontrollere-klaring), [Rotere og sette rotasjonspunkt](chapter:select-and-arrange#rotere-og-sette-rotasjonspunkt)

### Hvordan kontrollerer jeg før utskrift om et lokk passer på boksen sin?

Velg lokket eller boksen og klikk på {{ui:editor.tool.clearance}}. Et lokk laget med {{ui:editor.tool.lid}} får sin egen rad, også når det ligger ved siden av boksen: Kontrollen setter det i tankene lukket på boksen og viser den smaleste klaringen på siden. Går ikke lokket på, vises det som er i veien i rødt. Er klaringen for trang, lager du lokket på nytt med en større verdi ved {{ui:lid.gap}}. Lokk som skrus på, har bajonett, skyves inn, har hengsel, låser eller stropp eller er delt, står som {{ui:clearance.kind.unchecked}} i listen; skriv ut et lite prøvepar for disse.

Mer: [Kontrollere klaring](chapter:measuring-and-notes#kontrollere-klaring)


### Hvordan endrer jeg et lokk etter at jeg allerede har endret boksen?

Velg boksen eller gruppen den ligger i, og åpne {{ui:editor.tool.lid}} på nytt: panelet starter fra lokkets innstillinger. Endre det du ønsker, for eksempel {{ui:lid.slideSide}}, og trykk {{ui:lid.apply}}: lokket endres på plassen sin, hull og andre deler blir værende, og det lages ikke et nytt lokk nummer to. Bare hvis du løser opp boksens egen gruppe, lages lokket som et nytt.

Mer: [Et lokk til et åpent legeme](chapter:edges-and-hollowing#et-lokk-til-et-apent-legeme)

### Lokkhengsler og låser: hvilken bør jeg velge?

Blant hengsler under {{ui:lid.hingeStyle}} åpner {{ui:lid.hingeStyle.outside}} videst og støtter stiftløse {{ui:lid.hingeSnap}}-klips og delte lokk, {{ui:lid.hingeStyle.flush}} skjuler leddene i veggen (åpner ca. 140°), og {{ui:lid.hingeStyle.pivot}} lar et innfelt lokk svinge på sidepinner (ca. 95°). På en liten boks klarer {{ui:lid.hingeDots}} seg uten en pinne som kan brekke: to knotter klikker inn i lokket. Blant låser under {{ui:lid.latchStyle}} trekker {{ui:lid.latchStyle.draw}} strammest til (best med {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} skrives ut rett på lokket uten løse deler, og klipslåser kan også skrives ut på plass med {{ui:lid.latchInPlace}}. Skriver du ut i PLA og åpner boksen ofte, velg {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} eller {{ui:lid.latchStyle.hook}}, som låser uten å bøye plast.

Mer: [Et lokk til et åpent legeme](chapter:edges-and-hollowing#et-lokk-til-et-apent-legeme)

### Hvorfor sier layerling at en del ikke får plass i skriveren?

Delen stikker utenfor kanten av platen eller er høyere enn det skriveren du valgte kan skrive ut. Det er bare et tips og kan lukkes. Velg skriveren din i innstillingene, eller del opp en del som er for stor med {{ui:editor.tool.split}}. Vil du ikke se meldingen, klikk {{ui:status.bedOverhangOff}} i den.

Mer: [Når noe ikke får plass](chapter:printing#when-something-does-not-fit)

### Hvordan tilpasser og deler jeg en Gridfinity-bunnplate til skuffen og skriveren min?

Velg skriveren din under {{ui:workspace.title}}, slå på {{ui:prop.gridfinityLargePlate}} (opptil 16 × 16 enheter) og skriv inn skuffens innvendige mål under {{ui:prop.gridfinityDrawerWidth}} og {{ui:prop.gridfinityDrawerDepth}}: layerling fyller skuffen med hele 42 mm-enheter og fast kant minus 0,5 mm klaring. Klikk så {{ui:inspector.gridfinitySplit}} for å kutte platen langs cellelinjene i færrest mulig deler som passer på byggeplaten, koblet med {{ui:prop.gridfinitySwallowtail}}-kiler, {{ui:prop.gridfinityClipNotches}}-klips eller {{ui:prop.gridfinityPuzzle}}-tapper uten løse deler. Huk av {{ui:inspector.gridfinitySplitOwnPlates}} for å legge hver del på sin egen byggeplate, og {{ui:inspector.gridfinitySplitStaggered}} eller {{ui:inspector.gridfinitySplitStrips}} der det tilbys.

Mer: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Hvorfor siger hull i siden av en utskrift ned i toppen?

Et vannrett hull må bygges med bro over toppen, og der henger filamentet ned. Et hull med spiss på toppen unngår dette, fordi hvert lag hviler på laget under. For ett enkelt hull legger du til formen {{ui:shape.teardrop}}, gjør den til et hull og grupperer den med delen. For mange hull åpner du {{ui:holePattern.title}} og velger {{ui:holePattern.form.teardrop}} under {{ui:holePattern.form}}.

Mer: [Dråpeformet hull](chapter:threads-and-mechanics#teardrop-hole)

### Hvordan gjør jeg en tynn pinne eller et skruehull sterkere?

En tynn pinne brekker ofte der den møter delen, fordi veggene fra sliceren slutter der og bare fyllet går videre. Svært smale spalter inne i delen hjelper: sliceren legger ekstra vegger rundt dem, og utenfra synes ingenting. Til en pinne legger du til to {{ui:shape.box}}-former som er 0,3 mm tykke, krysser dem midt i pinnen og lar dem nå omtrent 10 mm opp i pinnen og like langt ned i delen. Gjør begge til hull og grupper dem med pinnen og delen. Rundt et skruehull setter du et {{ui:shape.tube}} med en vegg på 0,3 mm, gjør det til et hull og grupperer det også. La det stå igjen omtrent 0,8 mm materiale mellom en spalte og utsiden eller skruehullet, det er to linjer med en 0,4 mm dyse. Spaltene må forbli lukket inni: la dem slutte minst 1 mm før hver flate, for et rør som går helt gjennom, skjærer en løs hylse ut av delen. Hvor bred en spalte må være, kommer an på sliceren og dysen, så se på lagforhåndsvisningen først. Dukker det ikke opp ekstra vegger der, gjør du spaltene litt bredere.

Mer: [Gruppering](chapter:solids-and-holes#gruppering)

### Hvorfor advarer støpeformverktøyet om underskjæringer, og hva kan jeg gjøre?

En underskjæring er et sted der modellen er bredere over skillelinjen enn under den, slik at en stiv avstøpning ikke kommer ut av en stiv form. {{ui:editor.tool.mold}} farger underskjæringer røde på modellen, og {{ui:mold.direction.auto}} velger åpningsretningen med minst underskjæring (du kan også vippe fritt med {{ui:mold.direction.free}}). Hvis en {{ui:mold.kind.twoPart}} fortsatt låser, flytt {{ui:mold.parting}} til den bredeste linjen, snu modellen, bytt til {{ui:mold.pieces.four}} ved fordypninger på alle sider, eller velg en fleksibel silikonform ({{ui:mold.kind.box}} eller {{ui:mold.kind.skin}}).

Mer: [Støpeformer og stempler](chapter:edges-and-hollowing#st-peformer-og-stempler)

## Om layerling

### Hvordan er layerling bygget, og hva koster det?

layerling utvikles på heltid, hver dag, sammen med KI-agenter. En agent bygger en endring, andre agenter ser på den uavhengig av hverandre, prøver å finne feil og tester den, og så går den tilbake til den første for å bli rettet. Dette går fram og tilbake gjennom mange runder, og hver runde tar lang tid, fordi hvert trinn blir ordentlig kontrollert før noe går ut. Moduler som andre har bidratt med til layerling går gjennom nøyaktig de samme kontrollene, og det samme gjelder meldinger og pull requests fra brukere: KI-en jobber med alt sammen.

layerling er gratis, trenger ingen konto og skal fortsette å være gratis. Det er likevel ikke gratis å lage: KI-agentene bak koster mye penger hver måned, og layerling er en heltidsjobb som også må kunne forsørge noen. Et [lite bidrag](support:) hjelper til med å betale for alt dette: KI-arbeidet, serveren og utviklerens tid.

Mer: [Kjøre det selv](chapter:offline-and-install#running-it-yourself)

### Er layerling gratis, og kan jeg selge det jeg designer med det?

layerling er fri programvare under lisensen AGPL-3.0, uten konto. Lisensen gjelder programmet: den som endrer layerling og tilbyr det til andre over et nettverk, må også tilby kildekoden. Den stiller ingen betingelser for modellene du lager. Skrifttyper og modeller du importerer, beholder sine egne lisenser.

Hvis du ønsker å støtte prosjektet, hjelper et [lite bidrag](support:) med server- og utviklingskostnadene. Det er frivillig, og ingenting i layerling avhenger av det.

Mer: [Kjøre det selv](chapter:offline-and-install#running-it-yourself)

### Kan jeg bruke layerling med en skoleklasse?

Ja. På layerling.com eller installert som en app uten nett kommer en klasse i gang uten kontoer eller innlogging; {{ui:workspace.simpleMode}} (`?mode=simple`) forenkler verktøylinjen for yngre elever, {{ui:workspace.classicLook}} gir samme rutenett og belysning som Tinkercad, og påbegynte `.lyl`-filer kan inneholde trinnvise [notater](chapter:measuring-and-notes#notes) og [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Hvis dere kjører layerling selv på skolens nettverk eller en skyserver, holder `LAYERLING_SHARED_PROJECTS_DIR` sammen med `LAYERLING_NEW_DESIGNS_ON_SERVER=always` alle design på serveren, elevene kan åpne maler med {{ui:dashboard.openCopy}}, og `LAYERLING_USER_HEADER` bak Basic Auth eller skolens SSO skiller hver elev ut i `.users/<user>/` på serveren.
Med `LAYERLING_TEACHERS` ser lærerne som er oppført der, også en mappe {{ui:shared.studentsFolder}} og åpner hver elevs design som en kopi uten å endre elevens fil.

Mer: [Bruke layerling i skolen og i klasserommet](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Hvordan melder jeg inn en feil eller kommer med et ønske?

Knappen {{ui:editor.bugReport}} i bunnteksten lagrer en ZIP-fil med designet og en kort tekst om versjon, nettadresse og nettleser; det ligger ingenting personlig i den, bortsett fra nettadressen hvis du kjører din egen kopi. Legg den ved i forumet eller i diskusjonene på GitHub. Spørsmål og ønsker er velkomne begge steder.

Mer: [Melde inn en feil](chapter:files-and-saving#reporting-a-bug) og [Hjelp og tilbakemelding](chapter:offline-and-install#help-and-feedback)

### Hvor kan jeg laste ned layerling-logoen?

Bildemerket, ordmerket for lyse og mørke bakgrunner og appikonet finnes som SVG, gjennomsiktig PNG og samlet i en ZIP-fil på [logosiden](/logos.html?lang=nb). Du kan gjerne bruke dem i videoer, veiledninger, artikler eller foruminnlegg om layerling. På samme side finnes også profilbannere, for eksempel til MakerWorld, og «Made in layerling.com»-merker til hjørnet av modellbildene dine.

Mer: [Hjelp og tilbakemelding](chapter:offline-and-install#help-and-feedback)
