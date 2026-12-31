---
title: Installere som app, jobbe uten nett og kjøre selv
summary: Start layerling som et vanlig program, også uten nett, og hvordan du kjører det på din egen datamaskin.
---

## Installere som app

layerling kan installeres som et vanlig program. Da får det sitt eget ikon og et eget vindu, uten adressefelt. Etter det første besøket starter det også **uten internett**. Designene dine blir værende på datamaskinen din. Det lønner seg å installere: appen starter raskere fordi den ikke må lastes inn på nytt hver gang, den fungerer uten internett, og den sparer serveren. Du mister ingenting, for layerling sier fortsatt fra når en ny versjon er ute. Dette beskytter også designene dine: Safari på Mac, iPhone og iPad sletter lagrede data fra et nettsted som ikke er besøkt på sju dager, men ikke fra en installert app.

Første gang lagrer layerling en kopi for bruk uten nett (omtrent 100 MB) i bakgrunnen. Så snart det er ferdig, viser et kort nederst til høyre meldingen {{ui:offlineReady.title}}. Vent på den før du kobler fra nettet for første gang. Av språkene i grensesnittet inneholder frakoblet-kopien engelsk og dem du bruker her; velg et annet én gang mens du er tilkoblet, så virker det også uten nett.

På startsiden dukker det opp et tips med knappen {{ui:installHint.install}} hvis nettleseren din støtter det. Ellers:

- **Chrome og Edge:** Klikk på installeringsikonet til høyre i adressefeltet, eller velg «Installer som app» i nettlesermenyen.
- **Safari på Mac:** Menyen «Fil», deretter «Legg til i Dock».
- **Safari på iPhone og iPad:** Del-ikonet, deretter «Legg til på Hjem-skjerm».
- **Firefox:** På Windows, fra versjon 143, klikker du på ikonet «Legg til fane på oppgavelinjen» til høyre i adressefeltet; et privat vindu har det ikke. Designene dine blir som de er. Andre steder starter layerling likevel uten nett i en fane.

Du kan lukke tipset på startsiden med {{ui:installHint.dismiss}}. Hvis du starter den installerte appen en gang til i Chrome eller Edge, hentes det åpne vinduet frem i stedet for at det åpnes et nytt.

Når layerling er installert i Chrome eller Edge på en datamaskin, registreres det også som program for `.lyl`-filer: et dobbeltklikk på et design i filbehandleren åpner det i layerling, og [[Ctrl]]+[[S]] lagrer tilbake i den filen. Det gjør det samme for `.stl`- og `.3mf`-filer, som åpnes som et nytt design, akkurat som med {{ui:dashboard.importGeometry}} på startsiden. For å gjøre layerling til standardprogram for dem, velger du det under «Åpne med» og lar systemet alltid bruke det. På Android fungerer ikke dette, der tilbyr ikke nettleseren noen filtilknytning for installerte nettapper; åpne i stedet et design med {{ui:dashboard.importGeometry}} på startsiden.

## Oppdateringer

Når det finnes en nyere versjon, viser layerling det på startsiden. Via {{ui:dashboard.updateBannerLink}} kan du lese hva som er endret. Versjonsnummeret står nederst til høyre. På layerling.com har du den nye versjonen etter at du har lastet inn siden på nytt. En kopi som kjører på din egen datamaskin, viser i stedet {{ui:dashboard.updateBannerLocalLink}}: lukk vinduet «layerling server» og start layerling på nytt med «Start layerling», så henter den oppdateringen av seg selv.

På layerling.com og på andre webservere oppdager en åpen side en oppdatering av seg selv. Den spør serveren om versjonen med jevne mellomrom, når du kommer tilbake til fanen, og med en gang hvis en programfil den trenger har forsvunnet. Når noe nytt er installert i mellomtiden, gir et kort nederst til høyre beskjed om det og lister opp hva som er nytt. Knappen {{ui:newVersion.reload}} lagrer først designet du har åpent i nettleseren, og laster deretter inn siden på nytt; designet kommer tilbake akkurat slik du forlot det. Knappen {{ui:newVersion.later}} holder kortet tilbake i 15 minutter. Last inn på nytt snart: en side som blir stående på den gamle versjonen, kan laste inn deler av den nye som ikke passer sammen. Det samme kortet dukker opp når det allerede har skjedd: CAD-bakgrunnsprosessene, som først lastes inn når du trenger dem, oppgir hvilken byggversjon de kommer fra, og hvis den ikke stemmer med sidens egen – etter en oppdatering, eller med en lagret kopi av en eldre versjon – ber kortet om en ny innlasting før de to misforstår hverandre.

Når layerling er åpent i flere faner, passer de på hverandre: hvis en annen fane allerede kjører en nyere versjon, ber en merknad nederst i den gamle fanen deg om å laste den inn på nytt. Og hvis det samme designet er åpent i to faner, advarer begge deg, fordi de lagrer automatisk og ville overskrevet hverandre. Hvis du åpner layerling i enda en fane mens én allerede er åpen, foreslår den nye fanen at du jobber videre i den gamle og tilbyr å lukke seg selv. Hvis du ønsker to faner med vilje, for eksempel for å ha to design ved siden av hverandre, klikker du på {{ui:tabs.keepHere}} der. Denne veiledningen åpnes også i en egen fane: mens layerling er åpent ved siden av den, står det «Tilbake til editoren» på knappen øverst til høyre, og den lukker veiledningen i stedet for å åpne editoren en gang til.

## Språk og utseende

Du velger språk øverst til høyre, fra språklisten. Fargetemaet ved siden av tilbyr {{ui:theme.short.system}} (følger operativsystemet), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} og {{ui:theme.short.graphite}}, en nøytral mørk gråtone.

Trenger du bare noen få, beholder {{ui:common.languageChoose}} nederst i listen bare dem du huker av; {{ui:common.languageShowAll}} henter dem alle tilbake.

## Kjøre det selv

layerling er fri programvare (AGPL-3.0) og kan kjøres på din egen datamaskin eller server, for eksempel på et verksted, i en klubb eller på en skole. Det finnes flere måter å gjøre dette på, som er beskrevet i [README på GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Hurtigstart på Windows:** Én enkelt linje i PowerShell installerer alt og legger en snarvei på skrivebordet. Når layerling allerede kjører, starter ikke enda et dobbeltklikk noen ny server, men åpner bare siden.
- **Docker:** For NAS-enheter og hjemmeservere, uten at Node.js trenger å være installert. Hver utgivelse kommer som et ferdig image `henmedia/layerling` på Docker Hub (også `ghcr.io/henmedia/layerling`) for amd64 og arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` starter det, og på en NAS søker du etter det i registeret til containerbehandleren. Volumet `layerling-thumbnails` tar vare på forhåndsbildene til startsiden gjennom en oppdatering; uten det mangler de hver gang containeren opprettes på nytt, inntil du åpner designet.
- **Statisk eksport:** Resultatet er vanlige filer som enhver webserver kan levere. De hører hjemme i roten av en adresse (`https://layerling.example.com/` eller `http://192.168.0.5:8080/`), ikke i en undermappe og ikke åpnet rett fra disken; fremgangsmåten står i README. Med en skrivbar mappe `store` ved siden av `index.html` og PHP på serveren blir den også den felles lagringsplassen for design.

MCP-broen for KI-assistenter finnes bare på utviklingsserveren, eller i en kopi du kjører selv der den er slått på, se [Bygge med en KI](chapter:ai-with-mcp).

## Bruke layerling i skolen og i klasserommet

layerling krever verken konto eller registrering, så en klasse kan sette i gang med en gang i nettleseren eller i den installerte appen uten nett. Innebygde klassekoder, elevinnlogginger eller sjekklister for fullførte opplæringer er bevisst ikke en del av layerling, men innstillingene og servervalgene dekker vanlige oppsett i klasserommet:

- **Kjente kontroller og en ryddig verktøylinje:** {{ui:workspace.classicLook}} setter opp det hvite arbeidsplanet, millimeterrutenettet, kantlinjene og lyset ovenfra som mange kjenner fra Tinkercad, og {{ui:workspace.selectBeforeMoving}} hindrer at noe dras ved et uhell. For yngre trinn reduserer {{ui:workspace.simpleMode}} (en lenke som slutter på `?mode=simple`, eller `LAYERLING_SIMPLE_MODE=always` på en server) båndet og formbiblioteket til kjernefunksjonene, gjør knappene større og fjerner eksterne lenker fra startsiden. På en server dere kjører selv kan `LAYERLING_EDITOR_PROFILE` tilpasse enkelte verktøy på båndet og standardverdier per klasse.
- **Startdesign og oppgaveinstruksjoner:** En `.lyl`-fil inneholder ikke bare 3D-legemene og historikken deres, men også festede [notater](chapter:measuring-and-notes) på arbeidsplanet eller på deler samt [{{ui:editor.attachments}}](chapter:files-and-saving) (arbeidsark som `.md`, `.txt`, bilder eller PDF). Del ut en påbegynt `.lyl`-fil som elevene åpner, eller legg den i en delt servermappe der elevene velger {{ui:dashboard.openCopy}}, slik at alle jobber i sin egen kopi uten å endre malen.
- **Sentral lagring på skolens nettverk eller server:** På delte datamaskiner på datarom der nettleserlagringen nullstilles eller elevene bytter plass, kan du kjøre layerling med `LAYERLING_SHARED_PROJECTS_DIR` og `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (se [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)) slik at {{ui:dashboard.newOnServer}} forblir låst på og hvert design lagres som en `.lyl`-fil på serveren.
- **Egne mapper per elev og gjennomgang for læreren:** På et betrodd lokalnett i klasserommet gjør undermapper per klasse eller elev i den delte servermappen at læreren kan åpne ethvert design rett fra startsiden når noen trenger hjelp. Der elevene skal logge inn og bare se sine egne filer, kan dere sette en autentiserende omvendt proxy (HTTP Basic Auth eller skolens SSO som Authelia, oauth2-proxy eller Cloudflare Access) foran layerling og sette `LAYERLING_USER_HEADER`: hver elev får en isolert `.users/<user>/`-mappe, mens læreren kan se gjennom, kopiere filer inn i eller åpne enhver `.users/<user>/*.lyl`-fil fra servermappen.
- **Tilgang for lærere:** Sett `LAYERLING_TEACHERS` til lærernes påloggingsnavn, skilt med komma (for eksempel `LAYERLING_TEACHERS=laerer@skole.no`). Serverfanen deres viser da en mappe {{ui:shared.studentsFolder}} med alle elevenes mapper, bare for lesing: Når et elevdesign åpnes, lages en kopi i lærerens egen mappe, og elevens fil forblir som den er.
- **Et ferdig klasseverktøy:** [classling](https://github.com/ProggroP/classling) er et uavhengig prosjekt (AGPL-3.0), ikke en del av layerling og ikke testet av oss. Lærere oppretter klasser med en kode, elever logger inn med klassekode og kallenavn uten e-post, og lærere deler ut startdesign og ser alles arbeid. Det kjører på vanlig PHP-webhotell foran den uendrede layerling-eksporten og bruker `LAYERLING_USER_HEADER` og `LAYERLING_TEACHERS`.

## Hjelp og tilbakemeldinger

- I editoren finner du {{ui:editor.guide}} med de viktigste grepene og oversikten over [hurtigtaster](chapter:shortcuts) i området {{ui:editor.group.help}}. Hvert avsnitt i hurtigveiledningen har et spørsmålstegn som fører til det tilhørende kapittelet her. Øverst i hurtigveiledningen åpner knappen {{ui:guide.fullGuide}} denne veiledningen; kommandosøket ([[Ctrl]]+[[K]]) finner den også.

![Hurtigveiledningen i editoren. Videoer fra andre står oppført øverst, og hvert avsnitt har et spørsmålstegn.](shot:quick-guide)

- Spørsmål, ønsker og feilrapporter er velkomne i [forumet](https://forum.drucktipps3d.de/forum/board/127-layerling/) og på [GitHub](https://github.com/henmedia/layerling/discussions).
- Hva som er endret i hvilken versjon, står i utgivelsesnotatene, som du finner nederst på startsiden og i editoren.
