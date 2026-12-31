---
title: Installér som app, arbejd offline og vær selv vært
summary: Start layerling som et almindeligt program, også uden netværk, og hvordan du kører det på din egen computer.
---

## Installér som app

layerling kan installeres som et almindeligt program. Det får så et ikon og sit eget vindue, uden en adresselinje. Efter det første besøg starter det også **uden internet**. Dine designs bliver på din computer. Det er værd at installere: Appen starter hurtigere, fordi den ikke skal hentes igen hver gang, den virker uden internet og aflaster serveren. Du mister ingenting, for layerling fortæller dig stadig, når der kommer en ny version. Det beskytter også dine designs: Safari på Mac, iPhone og iPad sletter de gemte data fra et websted, der ikke har været besøgt i syv dage, men ikke fra en installeret app.

Første gang gemmer layerling sin offlinekopi (ca. 100 MB) i baggrunden. Så snart den er færdig, viser et kort nederst til højre {{ui:offlineReady.title}}. Vent på det, før du afbryder forbindelsen første gang. Af grænsefladens sprog indeholder offlinekopien engelsk og dem, du bruger her; vælg et andet én gang, mens du er på nettet, så virker det også offline.

På startsiden vises et tip med {{ui:installHint.install}} hvis din browser kan gøre det. Ellers:

- **Chrome og Edge:** Klik installer-ikonet til højre for adresselinjen, eller vælg "Installér som app" i browsermenuen.
- **Safari på Mac:** Menuen "Fil", så "Føj til Dock".
- **Safari på iPhone og iPad:** Del-ikon, så "Føj til hjemmeskærm".
- **Firefox:** i Windows fra version 143 klikker du på ikonet „Føj faneblad til proceslinjen“ til højre i adresselinjen; det mangler i et privat vindue. Dine designs bliver, som de er. Andre steder starter layerling offline i en fane.

Du kan lukke tippet på startsiden med {{ui:installHint.dismiss}}. At starte den installerede app en anden gang i Chrome eller Edge bringer det åbne vindue foran i stedet for at åbne et nyt.

På en computer registrerer en installeret layerling i Chrome eller Edge også sig som et program for `.lyl`-filer: et dobbeltklik på et design i filhåndteringen åbner det i layerling, og [[Ctrl]]+[[S]] gemmer tilbage i den fil. Det samme gælder `.stl`- og `.3mf`-filer, der åbnes som et nyt design, på samme måde som med {{ui:dashboard.importGeometry}} på startsiden. For at gøre layerling til standard for dem, vælger du det under "Åbn med" og lader systemet altid bruge det. På Android virker det ikke, der tilbyder browseren ingen filtilknytning for installerede webapps; åbn et design med {{ui:dashboard.importGeometry}} på startsiden.

## Opdateringer

Når en nyere version findes, viser layerling det på startsiden. Gennem {{ui:dashboard.updateBannerLink}} læser du hvad der er ændret. Versionsnummeret er nederst til højre. På layerling.com har du den nye version, når du genindlæser siden. En kopi, der kører på din egen computer, viser i stedet {{ui:dashboard.updateBannerLocalLink}}: luk vinduet "layerling server" og start layerling igen med "Start layerling", så henter den selv opdateringen.

På layerling.com og på andre webservere lægger en åben side selv mærke til en opdatering. Den spørger serveren om dens version nu og da, når du kommer tilbage til fanen, og med det samme hvis en programfil den har brug for er forsvundet. Når noget nyt er installeret i mellemtiden, siger et kort i nederste højre hjørne det og lister hvad der er nyt. {{ui:newVersion.reload}} skriver designet du har åbent i browseren først og indlæser så siden igen; designet kommer tilbage som du forlod det. {{ui:newVersion.later}} holder kortet tilbage i 15 minutter. Genindlæs snart: en side der bliver på den gamle version kan indlæse dele af den nye der ikke passer. Det samme kort vises når det allerede er sket: CAD-arbejderne, som kun indlæses når du først har brug for dem, siger hvilken build de er fra, og hvis det ikke er sidens egen - efter en opdatering, eller med en gemt kopi af en ældre version - beder kortet om en genindlæsning før de to misforstår hinanden.

Når layerling er åben i flere faner, holder de øje med hinanden: hvis en anden fane allerede kører en nyere version, beder en note i bunden af den gamle fane dig genindlæse den. Og hvis det samme design er åbent i to faner, advarer begge, fordi de gemmer automatisk og ville overskrive hinanden. Hvis du åbner layerling i endnu en fane mens en allerede er åben, foreslår den nye fane at fortsætte i den gamle og tilbyder at lukke sig selv. Hvis du vil have to faner med vilje, for eksempel til to designs side om side, klik der på {{ui:tabs.keepHere}}. Denne vejledning åbner også i sin egen fane: mens layerling er åben ved siden af, læser dens knap øverst til højre "Tilbage til editoren" og lukker vejledningen i stedet for at åbne editoren en gang til.

## Sprog og udseende

Du sætter sproget øverst til højre, tysk eller engelsk. Farveskemaet ved siden af tilbyder {{ui:theme.short.system}} (følger operativsystemet), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} og {{ui:theme.short.graphite}}, en neutral mørkegrå.

Har du kun brug for få, beholder {{ui:common.languageChoose}} nederst på listen kun dem, du sætter flueben ved; {{ui:common.languageShowAll}} henter dem alle tilbage.

## Kør det selv

layerling er fri software (AGPL-3.0) og kan køres på din egen computer eller server, for eksempel i et værksted, en klub eller en skole. Der er flere måder, beskrevet i [README på GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Hurtig start på Windows:** En enkelt linje i PowerShell installerer alt og lægger en genvej på skrivebordet. Når layerling allerede kører, starter endnu et dobbeltklik ikke en anden server og åbner kun siden.
- **Docker:** Til NAS-enheder og hjemmeservere, uden at Node.js behøver at være installeret. Hver udgivelse kommer som et færdigt image `henmedia/layerling` på Docker Hub (også `ghcr.io/henmedia/layerling`) til amd64 og arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` starter den, og på en NAS søger du efter den i container-managerens register. Volumen `layerling-thumbnails` bevarer forhåndsbillederne på startsiden gennem en opdatering; uden den mangler de, hver gang containeren oprettes igen, indtil du åbner designet.
- **Statisk eksport:** Resultatet er almindelige filer som enhver webserver kan servere. De hører hjemme ved roden af en adresse (`https://layerling.eksempel.dk/` eller `http://192.168.0.5:8080/`), ikke i en undermappe og ikke åbnet fra disk; README har trinnene. Med en skrivbar mappe `store` ved siden af `index.html` og PHP på serveren bliver det også den delte lagring for designs.

MCP-broen for AI-assistenter findes kun i udviklingsserveren eller i en kopi, du selv hoster og slår den til i, se [Byg med en AI](chapter:ai-with-mcp).

## Brug af layerling på skoler og i undervisningen

layerling kræver hverken konto eller registrering, så en klasse kan gå i gang med det samme i browseren eller i den installerede offline-app. Indbyggede klassekoder, elevlogins eller tjeklister for gennemførte øvelser er med vilje ikke en del af layerling, men indstillingerne og servermulighederne dækker typiske opsætninger i klasseværelset:

- **Velkendt betjening og en fokuseret værktøjslinje:** {{ui:workspace.classicLook}} sætter det hvide arbejdsplan, millimetergitteret, kantlinjerne og lyset oppefra, som man kender fra Tinkercad, og {{ui:workspace.selectBeforeMoving}} forhindrer utilsigtede træk. Til yngre klasser reducerer {{ui:workspace.simpleMode}} (et link der slutter på `?mode=simple`, eller `LAYERLING_SIMPLE_MODE=always` på en server) båndet og formbiblioteket til kerneværktøjerne, gør knapperne større og fjerner eksterne links fra startsiden. På en server, I selv hoster, kan `LAYERLING_EDITOR_PROFILE` tilpasse enkelte værktøjer i båndet og standardværdier pr. klasse.
- **Startdesigns og opgavebeskrivelser:** En `.lyl`-fil rummer ikke kun 3D-legemerne og deres historik, men også fastgjorte [noter](chapter:measuring-and-notes) på arbejdsplanet eller på dele samt [{{ui:editor.attachments}}](chapter:files-and-saving) (arbejdsark som `.md`, `.txt`, billeder eller PDF). Udlevér en delvist færdig `.lyl`-startfil, som eleverne åbner, eller læg den i en delt servermappe, hvor eleverne vælger {{ui:dashboard.openCopy}}, så alle arbejder videre i deres egen kopi uden at ændre skabelonen.
- **Central lagring på et skolenetværk eller en server:** På delte computere i et faglokale, hvor browserlageret nulstilles, eller hvor eleverne skifter plads, kan I køre layerling med `LAYERLING_SHARED_PROJECTS_DIR` og `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (se [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)), så {{ui:dashboard.newOnServer}} forbliver låst slået til, og hvert design gemmes som en `.lyl`-fil på serveren.
- **Separate mapper pr. elev og overblik for læreren:** På et betroet lokalnetværk i klassen gør undermapper pr. klasse eller elev i den delte servermappe det muligt for læreren at åbne ethvert design direkte fra startsiden, når nogen har brug for hjælp. Hvor eleverne skal logge ind og kun må se deres egne filer, sættes en godkendende reverse proxy (HTTP Basic Auth eller skolens SSO som Authelia, oauth2-proxy eller Cloudflare Access) foran layerling med `LAYERLING_USER_HEADER`: hver elev får en isoleret `.users/<user>/`-mappe, mens læreren kan gennemse, kopiere filer ind i eller åbne enhver `.users/<user>/*.lyl`-fil fra servermappen.
- **Adgang for lærere:** Sæt `LAYERLING_TEACHERS` til lærernes loginnavne, adskilt af kommaer (for eksempel `LAYERLING_TEACHERS=laerer@skole.dk`). Deres serverfane viser så en mappe {{ui:shared.studentsFolder}} med alle elevers mapper, kun til læsning: Når en elevs design åbnes, laves en kopi i lærerens egen mappe, og elevens fil forbliver som den er.
- **Et færdigt klasseværktøj:** [classling](https://github.com/ProggroP/classling) er et uafhængigt projekt (AGPL-3.0), ikke en del af layerling og ikke testet af os. Lærere opretter klasser med en kode, elever logger ind med klassekode og kaldenavn uden e-mail, og lærere deler startdesigns ud og ser alles arbejde. Det kører på almindeligt PHP-webhotel foran den uændrede layerling-eksport og bruger `LAYERLING_USER_HEADER` og `LAYERLING_TEACHERS`.

## Hjælp og feedback

- I editoren rummer området {{ui:editor.group.help}} {{ui:editor.guide}} med de vigtigste bevægelser og oversigten over [tastaturgenveje](chapter:shortcuts). Hver sektion i den hurtige vejledning har et spørgsmålstegn der fører til det matchende kapitel her. Øverst i den hurtige vejledning åbner {{ui:guide.fullGuide}} denne vejledning; kommandosøgningen ([[Ctrl]]+[[K]]) finder den også.

![Den hurtige vejledning i editoren. Videoer af andre listes øverst, og hver sektion har et spørgsmålstegn.](shot:quick-guide)

- Spørgsmål, ønsker og fejlrapporter er velkomne i [forummet](https://forum.drucktipps3d.de/forum/board/127-layerling/) og på [GitHub](https://github.com/henmedia/layerling/discussions).
- Hvad der er ændret i hvilken version er i udgivelsesnoterne, som du finder i bunden af startsiden og editoren.
