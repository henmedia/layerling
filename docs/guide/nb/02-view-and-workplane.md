---
title: Visning og arbeidsplan
summary: Beveg deg rundt i scenen, se rett på og plasser nye former på den flaten du vil.
---

## Bevege seg rundt

Med musen:

| Hva du gjør | Hva som skjer |
| --- | --- |
| dra med høyre knapp | dreier visningen |
| klikk med høyre knapp | på et legeme åpnes en meny med de vanligste kommandoene: dupliser, hull eller massiv, grupper, skjul, lås, slett og mer; på et tomt område Lim inn og Velg alt |
| dra med midtre knapp | flytter visningen |
| musehjul | zoomer inn og ut |
| hold [[Ctrl]] / [[Cmd]] og dra med venstre knapp | flytter også visningen (på en MacBook-styreflate: hold [[Cmd]], trykk og dra); på en Mac dreier du i stedet visningen når du holder Control, siden Control-klikk er høyreklikk på Mac |
| dobbeltklikk på tomt arbeidsplan eller ved siden av platen | flytter visningen slik at stedet kommer i midten; visningen dreier så rundt det |
| høyreklikk, deretter {{ui:contextMenu.centreView}} | flytter visningen slik at stedet under pekeren, på et legeme eller på arbeidsplanet, kommer i midten; visningen dreier så rundt det |

Dette er layerlings egne museknapper; med {{ui:workspace.mouseScheme}} i innstillingene bytter du dem til samme måte som i Fusion, SolidWorks eller sliceren din (se nedenfor).

Hvor raskt hjulet zoomer, stiller du inn med {{ui:workspace.zoomSpeed}} i innstillingene under {{ui:workspace.controls}}: en glidebryter fra 1 til 14, som starter på 5. Den gjelder hjulet, styreflaten, to fingre på en berøringsskjerm og zooming ved å dra; knappene og tastene [[+]] og [[−]] zoomer alltid i de samme små trinnene. Ett hakk på et musehjul zoomer likt i alle nettlesere, mens en styreflate zoomer etter hvor langt du stryker. {{ui:workspace.panSpeed}} under den stiller inn hvor raskt visningen følger musen når du flytter den, en glidebryter fra 1 til 9: ved 5, der den starter, blir punktet du tar tak i liggende under pekeren.

**Museknapper som i sliceren din.** Hvis du er vant til Bambu Studio eller OrcaSlicer, setter du {{ui:workspace.mouseScheme}} til {{ui:workspace.mouseSchemeSlicer}} i innstillingene under {{ui:workspace.controls}}. Å dra med venstre knapp på et tomt område dreier da visningen, høyre knapp forskyver den slik midtknappen gjør, og Shift sammen med å dra med venstre knapp tegner utvalgsrammen. Å dra i et legeme flytter det fortsatt, og et kort høyreklikk åpner fortsatt menyen. I en skisse forskyver også høyre knapp visningen.

**Museknapper som i CAD-programmet ditt.** layerlings eget oppsett er det fra Tinkercad og Onshape: Høyre knapp dreier visningen, midtknappen forskyver den. Med {{ui:workspace.mouseSchemeFusion}} forskyver midtknappen visningen, dreier den med Shift og zoomer med Ctrl og Shift. Med {{ui:workspace.mouseSchemeSolidWorks}} dreier midtknappen visningen, forskyver den med Ctrl og zoomer med Shift. Dra opp for å komme nærmere og ned for å komme lenger unna. Høyre knapp dreier visningen i begge, hjulet zoomer som alltid, og venstre knapp velger og flytter. En skisse ligger flatt, så der forskyver midtknappen den alltid.

**3D-mus.** En SpaceMouse eller en annen 3D-mus dreier, forskyver og zoomer 3D-visningen: skyv hetten bort fra deg for å zoome inn, skyv den for å forskyve visningen, vipp den fremover eller bakover for å vippe visningen, og vri den for å dreie visningen rundt. Visningen holder seg alltid vannrett, så å vippe hetten til venstre eller høyre flytter den ikke. I innstillingene under {{ui:workspace.controls}} klikker du på {{ui:workspace.spaceMouseConnect}} og velger enheten i vinduet som nettleseren åpner; den husker valget, så dette trengs bare én gang. Det fungerer i Chrome og Edge, som kan nå slike enheter; Firefox og Safari kan ikke. Hvis en retning kjennes feil vei, krysser du av for den under knappen: forskyve sideveis, forskyve opp og ned, zoome, vippe eller vri. Enkelte 3D-mus blir også funnet av nettleseren som en spillkontroller; da tar layerling automatisk i bruk en slik mus så snart du beveger hetten, uten at du trenger å klikke på {{ui:workspace.spaceMouseConnect}} etter en omstart. En mus som brukes som spillkontroller, husker de avkryssede retningene sine separat fra dem som gjelder etter {{ui:workspace.spaceMouseConnect}}, fordi enkelte enheter går motsatt vei der; en linje under boksene forteller når musen leses på den måten. Hvor raskt den beveger visningen, stiller du inn med glidebryteren {{ui:workspace.spaceMouseSpeed}} under boksene; {{ui:workspace.zoomSpeed}} og {{ui:workspace.panSpeed}} gjelder bare for vanlig mus.

**3D-mus via 3DxWare.** Med 3DxWare, driveren fra 3Dconnexion, virker 3D-musen i alle nettlesere, også Firefox og Safari. Huk av for {{ui:workspace.spaceMouse3dx}} under {{ui:workspace.controls}}; i Firefox og Safari er det avhuket fra starten. Linjen under sier om 3DxWare ble funnet; kjører det uten å bli funnet, åpner du én gang siden linjen nevner, og godtar sertifikatet. Mens 3DxWare er tilkoblet, flytter det visningen, og musen leses ikke i tillegg på de andre måtene. De snudde retningene og {{ui:workspace.spaceMouseSpeed}} virker i tillegg til innstillingene i 3DxWare; de snudde retningene holdes atskilt for denne måten. Knappene på musen kan kjøre kommandoer i layerling: still dem inn i innstillingene til 3DxWare, under Layerling, der kommandoene i verktøylinjen og visningene, som visningen ovenfra, tilbys. 3DxWares egne visningsknapper dreier visningen slik visningskuben gjør. Er det noe galt med bevegelsen, hjelper {{ui:workspace.spaceMouseReport}} på samme sted: trykk {{ui:workspace.spaceMouseReportRecord}}, beveg musen i 10 sekunder, deretter {{ui:workspace.spaceMouseReportSave}}, og legg ved filen i feilrapporten, tatt opp én gang med {{ui:workspace.spaceMouse3dx}} krysset av og én gang uten. I innstillingene til 3DxWare for Layerling er Object Mode den riktige navigasjonsmodusen for arbeid med deler: de andre modusene flyr kameraet gjennom scenen og kan være altfor raske. Flytter 3DxWare visningen for raskt, sier en melding fra. Vippingen fortsetter over toppen; med {{ui:workspace.spaceMouseStopAtTop}} slutter den rett ovenfra og rett nedenfra, som med musen.

![Siden Kontroller i innstillingene, rullet ned til 3D-musen: «Rapport om et problem» forteller hva filen vil inneholde, med knappen Ta opp under.](shot:space-mouse-report)

På et nettbrett eller en telefon zoomer du med to fingre (spre og klyp sammen) og flytter visningen (dra dem sammen). Én finger på et tomt område dreier visningen, og et trykk der fjerner utvalget; på en form eller et håndtak jobber fingeren på designet, akkurat som venstre museknapp. For å dreie visningen med én finger som starter på en form også, slår du på {{ui:camera.touchRotate}} i visningslinjen. Den bryteren vises på enheter med berøringsskjerm.

Et tegnebrett med penn oppfører seg som en mus: spissen er venstre knapp, og sideknappen på pennen er høyre knapp, både til å dreie visningen og til menyen. Hurtigtastene på tegnebrettet kan stilles inn i driveren til [hurtigtastene](chapter:shortcuts) i layerling.

**På et nettbrett bør du helst jobbe med en pekepenn.** Spissen er langt finere enn en fingertupp og dekker ikke det du sikter på, slik at små punkter, tynne linjer og håndtak i en skisse, målepunkter og kanter treffes nøyaktig, og lengre arbeid blir mindre slitsomt. layerling lar allerede en finger nå litt lenger ut til punkter, linjer, håndtak og kanter enn en musepeker gjør, men en pekepenn er fortsatt den mest presise måten. Dette gjelder en penn som nettbrettet gjenkjenner som en penn (en S Pen, en Apple Pencil og lignende). En enkel pekepenn med gummitupp teller som en finger for skjermen og er ikke finere enn en finger. En slik penn tar håndtakene ved et utvalg bare der de faktisk er, som en mus, og ikke på en fingers avstand. Med finger eller penn flytter en glidebryter seg bare når du tar tak i knotten og drar den sidelengs: et sveip som starter et annet sted på linjen, ruller panelet og lar verdien stå som den er.

Det finnes ingen høyre museknapp på et nettbrett: hold en finger stille på en form eller på et tomt område i et halvt sekund, så åpnes menyen som et høyreklikk åpner, med **Velg alt** på tom flate. **Velg flere** i den samme menyen erstatter Shift på nettbrett: hvert trykk på et legeme legger det da til i utvalget eller tar det ut igjen, til du trykker på et tomt område eller trykker på [[Esc]]; en finger på tom flate dreier fortsatt visningen. Håndtakene rundt en valgt form kan fanges opp av en finger selv litt ved siden av dem.

### Visningskuben

Kuben øverst til venstre viser hvor du ser fra. Et klikk på en av sidene hopper til den rette visningen ovenfra, nedenfra, forfra, bakfra, fra venstre eller fra høyre. Et klikk på et hjørne av kuben ser på modellen diagonalt fra det hjørnet, og et klikk nær en kant ser fra den kanten, mellom to sider; feltet lyser opp mens pekeren er over det. Talltastene [[1]] til [[6]] gir også de rette visningene. Holder du inne [[Shift]] samtidig, zoomer visningen i tillegg til utvalget, slik [[Shift]]+[[F]] gjør.

Dra i kuben for å dreie visningen rundt, akkurat som når du drar med høyre museknapp. Når ingenting er valgt, dreier piltastene også visningen: 15° per trykk, 90° med [[Shift]], 1° med [[Alt]]. De dreier modellen den veien de peker – [[→]] dreier forsiden mot høyre, [[↑]] vipper forsiden oppover. Når du holder [[Ctrl]], forskyver pilene i stedet visningen over skjermen: én tidel av bildet per trykk, halvparten hvis du også holder [[Shift]]. Modellen flytter seg i retningen de peker. Hvis noe er valgt, flytter pilene det; klikk på et tomt område først for å dreie visningen. På en berøringsskjerm fungerer dette med én finger, uten å slå på {{ui:camera.touchRotate}}.

Det følgende gjelder når {{ui:workspace.viewCubeLocksSideView}} er slått på i innstillingene under {{ui:workspace.appearance}}; i starten er den av. Et klikk på en side av kuben, eller en av tastene [[1]] til [[6]], låser også visningen til den siden, så deler kan rettes inn: siden vises flatt, uten perspektiv, og visningen roterer ikke lenger; panorering og zoom virker fortsatt. En lås på hjørnet av kuben viser det. [[Esc]], et klikk på låsen eller den samme siden en gang til går tilbake til visningen du hadde før. {{ui:camera.home}}, et hjørne eller en kant av kuben, å dra i kuben og piltastene opphever den også, uten å gå tilbake.

### Visningslinjen

Langs venstre kant sitter en smal linje. Her er alle knappene ovenfra og ned på ett sted; knappen over tabellen skriver ut tabellen på ett ark til å ha ved datamaskinen, eller lagrer den som PDF:

{{print-table}}

| | Knapp | Hva den gjør | Tast |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Hele scenen i bildet | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomer til utvalget; uten utvalg hele scenen | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoomer ett trinn inn | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zoomer ett trinn ut | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Én finger dreier visningen, også på en form (kun berøringsskjermer) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Hvilke håndtak en finger når: alle, flytting, størrelse, dreiing eller ingen (kun berøringsskjermer) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Flat visning uten perspektiv, eller tilbake | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | En ekstra visning i eget vindu |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Rullefelt som forskyver visningen |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Skjuler platen og rutenettet, for å se nedenfra |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Hvor mye som tegnes rundt modellen: notater, mål, rutenett og mer | Hold [[V]] for å vise alt |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Legger arbeidsplanet på en flate | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | En skisse fra omrisset til en flate du klikker på |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | En skisse fra omrisset til utvalget |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Dreier visningen rett mot arbeidsplanet | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Skjuler arbeidsplanet på en flate (bare mens det ikke ligger på sin vanlige plass på grunnplaten) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Setter arbeidsplanet tilbake på grunnplaten (bare mens det ikke ligger på sin vanlige plass der) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Skjærer visningen åpen for å se innvendig |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Måler mellom punkter og kanter |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Legger en vinkelhake med skala i et hjørne |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Måler en vinkel mellom punkter eller flater, eller for en linje mot aksene |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Plasserer et notat på designet | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Viser eller skjuler notater og referansepunkter | [[Shift]]+[[N]] |

Enkelte knapper vises bare der de kan brukes: de to for fingre på berøringsskjerm, den ekstra visningen på datamaskin, og øyet og pilen for arbeidsplanet mens det ikke ligger på sin vanlige plass på grunnplaten. Med {{ui:workspace.measureBar}} på står målebåndet, vinkelhaken og vinkelmåleren i en egen linje i stedet (snittvisningen flytter dit også bare når visningslinjen er skjult).

Nærmere forklart:

- {{ui:camera.home}} får hele scenen tilbake i bildet. Tasten er [[Home]]; [[F]] gjør det samme når ingenting er valgt.
- {{ui:camera.focusSelection}} zoomer til utvalget ([[F]] eller [[Shift]]+[[F]]); når ingenting er valgt, får den hele scenen tilbake i bildet, slik [[F]] gjør.
- {{ui:camera.zoomIn}} og {{ui:camera.zoomOut}} zoomer trinn for trinn, på samme måte som tastene [[+]] og [[−]].
- {{ui:camera.orthographic}} bytter til en flat visning der parallelle kanter forblir parallelle. Til å måle og rette inn kanter er det ofte mer behagelig enn perspektivvisningen. [[O]] veksler frem og tilbake, og et nytt klikk går tilbake.
- {{ui:camera.secondView}} åpner en ekstra visning av designet i et eget vindu, som beskrevet nedenfor. Et nytt klikk lukker den.
- {{ui:camera.showScrollbars}} legger et rullefelt langs bunnen av visningen og ett nedover langs høyre kant. Hvert felt vises bare når platen eller en del strekker seg forbi visningen i dets retning. Dra i et felt for å forskyve visningen mykt, klikk på en pil i enden for å flytte den litt (hold inne for å fortsette), eller klikk ved siden av feltet for å flytte omtrent en hel visning. Ingenting dreies, og i motsetning til piltastene fungerer rullefeltene mens en del er valgt – praktisk når du er tett på små detaljer. Et nytt klikk skjuler dem; innstillingen {{ui:workspace.startWithScrollbars}} avgjør om et design åpnes med dem. Denne nettleseren husker også bryteren.
- {{ui:camera.hideWorkplane}} (øyet over et rutenett) skjuler platen med rutenettet, slik at du kan se undersiden av et design nedenfra. Bare visningen endres: nye former lander fortsatt på arbeidsplanet. Et nytt klikk viser den igjen. Når arbeidsplanet ligger på en flate, heter knappen {{ui:camera.hideBuildPlate}} og skjuler bare utskriftsplaten: arbeidsplanet på flaten blir liggende og har sitt eget øye, {{ui:camera.hideFaceWorkplane}}. Det er også en kommando i kommandosøket, så en tast du velger selv kan veksle den.
- {{ui:camera.placeWorkplane}}, målebåndet og vinkelhaken er egne verktøy som dekkes nedenfor og i [Måling og notater](chapter:measuring-and-notes).

Den lille pilen helt øverst på linjen skjuler den hvis den er i veien. Den samme knappen kan dras for å flytte linjen hvor som helst i redigeringsvisningen, også i en skisse; et dobbeltklikk setter den tilbake. 3D-forhåndsvisningen av en rotert skisse flyttes etter tittelen på samme måte.

{{ui:workspace.viewBarButtons}} i innstillingene tar knapper du aldri bruker ut av linjen: en hake for hver knapp, og {{ui:workspace.ribbonShowAll}} henter dem alle tilbake. Tastene og kommandosøket kjører fortsatt det du tok ut.

Når visningen ikke er høy nok for linjen i én kolonne, legger linjen seg i to kolonner, slik at ingen knapp havner under bunnkanten. Større kontroller ({{ui:workspace.toolbarSize}}) krever mer høyde; med {{ui:workspace.measureBar}} på er linjen tre knapper kortere og holder seg i én kolonne på en lavere visning.

Et design åpnes slik du forlot det: vinkel, zoom og posisjon for visningen lagres sammen med det i denne nettleseren, slik at du fortsetter der du slapp, også etter å ha gått til startsiden eller lukket siden. En lagret fil (.lyl) tar med seg visningen, slik at den åpnes på samme måte andre steder også. Visningen er ikke en del av angrehistorikken.

Du kan også ta vare på fire egne visninger i hvert design. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] eller [[Shift]]+[[0]] lagrer visningen akkurat slik den er – vinkel, posisjon, zoom og flat eller perspektiv – under den tasten, og tasten alene ([[7]], [[8]], [[9]] eller [[0]]) henter den tilbake. En melding øverst til venstre bekrefter lagringen; lagrer du på nytt under samme tast, erstattes visningen. På samme måte som visningen ovenfor blir de lagrede visningene med designet i denne nettleseren og følger med i en lagret fil (.lyl), og de er ikke en del av angrehistorikken.

### Detaljnivå

{{ui:detail.title}} i visningslinjen åpner en glidebryter for hvor mye som tegnes rundt modellen, fra {{ui:detail.level5}} til {{ui:detail.level1}}. {{ui:detail.level4}} utelater notatene og teksten på utskriftsplaten, {{ui:detail.level3}} utelater i tillegg referansepunkter, avstander under flytting og til origo samt høyden over platen, {{ui:detail.level2}} utelater også målene ved utvalget, festehjelpelinjene og aksepilene, og {{ui:detail.level1}} utelater også rutenettet. {{ui:detail.distances}} dekker avstandene under flytting, til origo og høyden over platen, mens {{ui:detail.dimensions}} dekker størrelsesfeltene på utvalget (bredde, dybde, høyde) og vinklene.

![Vinduet for detaljnivå: glidebryteren øverst, og under den en bryter for hvert element som tegnes rundt modellen.](shot:detail-level)

Under glidebryteren har hver av disse sin egen bryter; endrer du én, kalles nivået {{ui:detail.own}}. {{ui:detail.handles}}, firkantene og pilene på utvalget, blir værende på hvert nivå til du slår dem av her. Det du slår av i innstillingene, forblir av på alle nivåer. Holder du inne [[V]], vises alt et øyeblikk, også det [[Q]] og [[Shift+Q]] har skjult. Et felt du klikker i mens du holder tasten, blir værende åpent etter at du slipper. Bare visningen endres: festing og måling fungerer videre, et mål fra målebåndet blir alltid liggende, og verken designet eller en eksport endres. Skissen har sin egen glidebryter for notater, kantene på andre deler, mål og rutenett, og denne nettleseren husker begge.

### En ekstra visning i eget vindu

{{ui:camera.secondView}} åpner et vindu som viser det samme designet gjennom et eget kamera, slik at du kan se det fra to sider samtidig – for eksempel forfra mens du jobber ovenfra. Hver endring du gjør i redigeringsvisningen, vises der med det samme; designet kan bare endres i hovedvinduet, og håndtakene blir også der. I det andre vinduet dreier musen og visningskuben visningen på samme måte som her, og det gjør tastene også: [[1]] til [[6]], [[F]], [[Home]], [[O]], [[+]] og [[−]], piltastene for å dreie ([[Alt]]: 1°) og [[Ctrl]] med pilene for å forskyve. [[F]] zoomer der til det som er valgt i redigeringsvisningen. Designets fire lagrede visninger virker der også: [[7]], [[8]], [[9]] og [[0]] henter dem tilbake, og [[Shift]] med en av disse tastene lagrer visningen fra det vinduet under tasten – for begge vinduene. Den egne visningslinjen har {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} og {{ui:camera.hideWorkplane}}, og de virker bare på det vinduet. Vinduet åpnes der du forlot det, i samme størrelse, og lukkes sammen med redigeringsvisningen. På telefoner og nettbrett vises ikke knappen.

## Se innvendig: snittvisning

{{ui:camera.sectionView}}, kutteverktøyet under arbeidsplanknappene, skjærer visningen åpen langs et plan slik at du kan kontrollere vegger, hulrom og deler som passer inn i hverandre. Ingenting kuttes på ordentlig: designet, filene og enhver eksport forblir hele. Der planet går gjennom et massivt legeme, fylles snittet med en litt mørkere nyanse av legemets farge, og et hull inni det forblir tomt, slik at du ser forskjell på massivt og hult; den fylte flaten vises et øyeblikk etter at planet har sluttet å flytte seg. Under {{ui:camera.sectionCutFace}} velger du hvordan snittet ser ut: {{ui:camera.sectionCutFaceHatch}}, som er standard, skraverer det som på en tegning, og et legeme som ligger inni et annet blir skravert den andre veien slik at de to skiller seg fra hverandre; {{ui:camera.sectionCutFaceFill}} fyller det jevnt; {{ui:camera.sectionCutFaceOpen}} lar det være åpent, så du ser inn i skallet på legemet. Valget gjelder for alle design.

![Verktøyvinduet Snittvisning ved siden av et legeme som er skåret opp langs X-aksen: snittet viser hullet inni.](shot:section-view)

- Velg aksen planet står på tvers av: X (bredde), Y (dybde) eller Z (høyde), som i posisjonsfeltene. Planet starter midt i designet ditt.
- {{ui:camera.sectionOrientation}} bestemmer hva disse aksene følger. {{ui:camera.sectionOrientationWorld}} bruker designets akser. {{ui:camera.sectionOrientationWorkplane}} bruker arbeidsplanets akser: Z skjærer da parallelt med det, X og Y vinkelrett på det, og posisjonen regnes fra arbeidsplanets origo. Med arbeidsplanet på en skrå flate skjærer du parallelt med den flaten, og snittet følger med når du flytter arbeidsplanet. {{ui:camera.sectionOrientationView}} vender planet mot skjermen: det fjerner det som ligger foran, og glidebryteren skyver det dypere inn i designet langs synslinjen din, for eksempel for å nå en skjult del og klikke på den. Når du dreier visningen, dreier snittet med; zooming og forskyving av visningen lar det bli der det er. Slå av {{ui:camera.sectionFollowView}} for å holde snittet stille og se på snittflaten fra siden.
- {{ui:camera.sectionMoveWithCamera}}, under {{ui:camera.sectionFollowView}} og av i starten, flytter snittet som i Blender: Det holder avstanden sin foran kameraet, så når du zoomer inn, skjærer det dypere, og posisjonen er denne avstanden. Så lenge et snitt er på, flytter tastene `[` / `]` det 1 mm tilbake eller dypere ([[Shift]] / `{` `}`: 10 mm), og [[Alt]] med musehjulet gjør det samme, med panelet åpent eller lukket; mens malerpenselen er framme, tilhører tastene penselen.
- {{ui:camera.sectionCoarse}} flytter planet gjennom hele designet, {{ui:camera.sectionFine}} flytter det litt til hver side av der det står, for tidels millimeter. Du kan også skrive inn posisjonen.
- {{ui:camera.sectionTop}} og {{ui:camera.sectionBottom}} ved siden av posisjonen legger planet rett på innsiden av toppen eller bunnen av det du har valgt, eller av hele designet hvis ingenting er valgt, for eksempel for å måle helt ute ved en kant. På X og Y, og med visningens akser, heter de {{ui:camera.sectionMax}} og {{ui:camera.sectionMin}}.
- Knappen ved siden av aksene viser den andre siden av snittet, {{ui:camera.sectionReset}} setter planet tilbake på midten, og {{ui:camera.sectionShowPlane}} skjuler det blå planet.
- Du kan klikke og velge det snittet legger åpent, inkludert innvendige vegger.
- {{ui:camera.sectionWorkplane}} legger arbeidsplanet på snittet. Det ligger på snittplanet og vender ut av legemet som blir stående igjen, som flaten et snitt etterlater seg. Bytter du så til skissen, starter den akkurat der, og det svake omrisset viser snittet, som du kan tegne langs og feste til. Slik skisserer du for eksempel et lokk som passer til hulrommet du åpnet med snittet. Knappen ved siden av aksene velger hvilken side som blir stående igjen, og dermed hvilken vei arbeidsplanet vender. Du setter arbeidsplanet tilbake på grunnplaten som vanlig.
- {{ui:camera.sectionSketch}} starter en ny skisse rett på snittet, med omrissene fra snittet allerede lagt inn som linjer: et hull kommer inn som en ekte sirkel, et avrundet hjørne som en bue. Endre dem, slett det du ikke trenger, tegn mer, og fullfør: legemet vokser ut av snittet mot den siden som er skåret bort, slik at en del som må passe til en annen, for eksempel et lokk, en innsats eller en pakning, starter fra den andre delens eget omriss. Knappen ved siden av aksene velger den siden. Akkurat som for SVG teller bare synlige legemer, og hull er allerede trukket fra.
- {{ui:camera.sketchFromFace}}, knappen ved siden av {{ui:camera.placeWorkplane}}, gjør det samme med ett klikk, uten snittvisning: klikk på den, og klikk deretter på en plan flate på en del. En ny skisse starter på den flaten med omrisset og hvert hull i den, der hullene er ekte sirkler; bare delen du klikket på teller. Fullfør den, så vokser legemet ut av flaten, slik at en plate eller et lokk som må stemme med skruehullene i en annen del, starter fra de hullene. [[Esc]] eller et nytt klikk på knappen avbryter. Flaten er det som henger sammen over kanter: det som ellers ligger i samme plan, som en annen flate som bare berører den i et hjørne, eller et snitt planet ville laget lenger inne i delen, holdes utenfor.
- {{ui:camera.sketchFromOutline}}, ved siden av den, tar hele objekter i stedet for én flate: velg ett eller flere og klikk på den. Omrisset deres, sett rett mot arbeidsplanet, blir en ny skisse liggende på arbeidsplanet, med de hullene som går tvers gjennom. Med arbeidsplanet på platen er det omrisset ovenfra; legg arbeidsplanet på en sideflate først for å få visningen fra den siden. Skjulte objekter holdes utenfor, og et valgt hull skjærer i de andre slik som ved eksport.
- {{ui:camera.sectionMeasure}} måler rett på snittet: omrisset vises i blått, og to klikk på det gir avstanden pluss delmålene langs de to aksene til planet. Begge punktene fester seg til omrisset, hjørner først. Når det andre klikket lander hvor som helst på den motsatte veggen, fester det seg vinkelrett mot det første punktet – slik leser du av veggtykkelse, spalter og klaring uten å måtte sikte nøyaktig. Et tredje klikk starter neste måling, og [[Esc]] avslutter målingen. Det fjerner punktene også, slik at de ikke dukker opp igjen neste gang; knappen med søppelbøtten ved siden av tallet tømmer dem uten å avslutte målingen. Å flytte planet fjerner målingen. På et rundt omriss, som snittet gjennom en sylinder eller et hull, markerer et lite kryss sentrum, og sentrum fester seg også. Klikk på et punkt på sirkelen, og før pekeren nær punktet tvers overfor: det andre klikket lander nøyaktig tvers over sentrum, og tallet viser Ø, diameteren. Fra sentrum til et punkt på sirkelen får du R, radien. Etter et første punkt på en sirkel markerer en stiplet ring punktet tvers overfor, og det fanger opp pekeren fra litt lenger avstand.
- {{ui:camera.sectionExportSvg}} lagrer omrissene på snittplanet som en SVG i 1:1, til en laser, en plotter, en mal eller en pakning. Et X-snitt ses fra høyre, et Y-snitt forfra og et Z-snitt ovenfra. Som ved eksport kommer bare synlige legemer med, hull er allerede trukket fra, og legemer i samme farge slås sammen til ett omriss. Hver farge beholder sin egen bane uten fyll, slik at laserprogramvare holder dem adskilt som lag.

Verktøyvinduet henger på knappen sin. Hvis det dekker over noe, drar du det etter tittellinjen hvor som helst på arbeidsplanet; det åpnes der neste gang også. Dobbeltklikk på tittellinjen eller slipp det ved knappen for å sette det tilbake.

Krysset og [[Esc]] lukker verktøyvinduet; hvis en måling er i gang, avslutter [[Esc]] den først. Snittet blir værende til du slår det av med {{ui:camera.sectionActive}}, klikker på knappen i linjen mens vinduet er åpent, eller går tilbake til designoversikten. Mens det er på, forblir knappen fremhevet. Alt du plasserer på den siden som er skåret bort, vises først når du slår av snittet. Et nettbrett har ingen [[Esc]]-tast, så der har verktøyvinduet to knapper til: {{ui:camera.sectionBack}} avslutter målingen hvis en er i gang og lukker ellers verktøyvinduet, og {{ui:camera.sectionConfirm}} lukker verktøyvinduet i ett trinn. På en datamaskin vises de ikke.

## Arbeidsplanet

Nye former retter seg etter arbeidsplanet. Til å begynne med er det grunnplaten med rutenettet. Men du kan legge det på en hvilken som helst overflate for å plassere noe på en side eller en skrå flate.

1. Trykk på [[W]] eller klikk på {{ui:camera.placeWorkplane}}.
2. Før musen over en flate på et legeme. Den lyser opp.
3. Ett klikk legger arbeidsplanet der. Alt du legger til nå, legger seg på den flaten.

![Arbeidsplanet på den skrå flaten av en kile: rutenettet følger hellingen, og den nye sylinderen står vinkelrett på det.](shot:workplane-on-slope)

Klikker du i stedet på den tomme platen, er arbeidsplanet det vanlige igjen: hele platen med rutenettet sitt, origo i midten. Holder du [[Alt]] nede mens du klikker, legger arbeidsplanet seg flatt på stedet du klikket på, i festerutenettet. Nye former og en ferdig skisse, også en rotert skisse, dukker da opp der i stedet for midt på platen. Mens arbeidsplanet ligger flatt på platen slik, viser platen bare omrisset sitt: to rutenett i samme plan ville gitt et flimrende mønster.

På en flate fester origo til arbeidsplanet seg ellers til rutenettet. Klikk nær et hjørne på flaten, så legger det seg nøyaktig på det hjørnet. Nær en kant legger det seg på kanten, og rutenettet retter seg etter den; slik velger du vinkelen på rutenettet med hensikt. Uten et hjørne eller en kant løper rutenettet på en liggende flate parallelt med legemet, slik at det på en rotert boks dreies sammen med den.

Mens du plasserer det, setter et klikk ved siden av platen eller [[Esc]] arbeidsplanet tilbake på grunnplaten. Enda raskere er {{ui:camera.resetWorkplane}}: knappen med pilen nedover sitter i visningslinjen under øyet mens arbeidsplanet ikke ligger på sin vanlige plass. [[Shift]]+[[W]] legger det rett på oversiden av det valgte legemet. [[Alt]]+[[W]] setter det tilbake på grunnplaten når som helst, enten noe er valgt eller ikke. Holder du inne [[Shift]] mens du klikker, peker planet den andre veien.

Mens et arbeidsplan ligger på en flate, vises et øye ved siden av {{ui:camera.placeWorkplane}}. Det skjuler arbeidsplanet uten å fjerne det, for å få fri sikt til designet: nye former lander fortsatt på den flaten, og rotering dreier fortsatt rundt den. Et klikk på øyet viser det igjen, og det samme gjør det å sette et nytt arbeidsplan. Størrelseshåndtakene på en boks følger også et arbeidsplan som står på en av sidene dens: hjørne- og kanthåndtakene ligger på den flaten, og hvert av dem endrer boksens egen bredde, lengde eller høyde som går langs den. Håndtaket midt på flaten endrer størrelsen på tvers av den. Flere valgte legemer følger også et arbeidsplan på en vegg, en underside, en skråning eller vridd på en flate: de vokser langs aksene dets slik du drar i håndtaket og blir stående på flaten de står på, også når du skriver inn mål.

For å se rett mot arbeidsplanet trykker du på [[P]] eller klikker på {{ui:camera.lookOntoWorkplane}} ved siden av {{ui:camera.placeWorkplane}} i visningslinjen. Visningen dreier til du ser arbeidsplanet rett forfra, fra den siden nye former vokser mot, med origo i midten. På grunnplaten er det visningen ovenfra.

## Utskriftsplater

Når et design inneholder mer enn én plate kan skrive ut, for eksempel en boks med lokk og innsatser, kan det ha flere utskriftsplater. Klikk på {{ui:editor.tool.buildPlates}} i gruppen {{ui:editor.group.arrange}}, eller velg {{ui:plates.moveTo}} i menyen når du høyreklikker på et legeme. En linje dukker opp nederst i visningen med én knapp per plate; tallet på den viser hvor mange legemer som står på platen.

![To utskriftsplater ved siden av hverandre, med ett legeme på hver.](shot:build-plates)

- Hver plate er like stor som arbeidsplanet, og platene ligger side om side til høyre for den første, med 20 mm mellomrom. Et legeme tilhører platen der midten av grunnflaten står, så å dra det over til siden flytter det til den andre platen. Et design kan ha opptil 12 plater.
- Et klikk på en plate i linjen ser på den, og nye former, importerte filer og innlimte deler lander da på den. {{ui:plates.showAll}} viser alle sammen. Et dobbeltklikk på en plate, eller {{ui:plates.rename}}, gir den et navn som «Lokk», som skrives på platen. Et dobbeltklikk på en annen plate i 3D-visningen, eller {{ui:contextMenu.centreView}}, gjør den til den aktive platen.
- {{ui:plates.selectBodies}}, knappen etter {{ui:plates.remove}}, velger alle synlige legemer på den aktive platen. Slik flytter du en hel plate over til et annet design: velg den, trykk [[Ctrl]]+[[C]] for å kopiere eller [[Ctrl]]+[[X]] for å klippe ut, åpne det andre designet, klikk på platen de skal ligge på, og trykk [[Ctrl]]+[[V]]. Delene lander på den platen lagt ut slik de sto. [[Delete]] tømmer platen i stedet.
- En ny skisse på platen starter også på den aktive platen: skisseområdet viser den platen med legemene på den, og det ferdige legemet blir stående der.
- {{ui:plates.moveLeft}} og {{ui:plates.moveRight}} endrer rekkefølgen, og legemene følger med platen sin. {{ui:plates.remove}} tar bort den aktive platen; legemene på den flyttes til den første platen på samme sted. Den neste platen, eller den forrige hvis det var den siste, blir aktiv, og visningen dreier mot den.
- {{ui:plates.hide}} skjuler eller viser alle legemer på den aktive utskriftsplaten sammen med plateflaten når det er flere plater, i ett angretrinn ([[Ctrl]]+[[Z]]). [[Shift]] og klikk skjuler alle andre utskriftsplater eller henter dem tilbake; skjulte legemer eksporteres ikke.
- {{ui:plates.arrange}} legger ut de valgte legemene, eller alle legemene, rad for rad på platene, med det største først og 5 mm mellomrom, og legger til plater så lenge det trengs. Et legeme som er større enn en plate, blir liggende der det er.
  Et utvalg starter på platen det står på, eller på den aktive platen når det ligger på flere, og fortsetter på de neste platene, aldri tilbake til tidligere; det som ikke får plass, blir liggende der det er.
- {{ui:plates.perRow}}, listen ved siden av, bestemmer hvor mange plater som står på én rad: åtte plater kan stå som to rader à fire. Neste rad ligger foran, og legemene følger med platene sine; Angre gjenoppretter radene og legemene sammen.
- {{ui:plates.export}} lagrer den aktive platen som en 3MF med ett klikk, under platens navn og uansett hva som er valgt. [[Shift]] og et klikk åpner eksportvinduet med den platen valgt, for et annet format.
- Når en skriver er valgt, kontrolleres hvert legeme mot sin egen plate, og byggehøyden regnes fra det laveste legemet på den platen. En plate med et legeme som ikke får plass, viser tallet sitt i rødt.
- I egenskapene regnes både X og Y fra midten av legemets egen plate.

Eksportvinduet tilbyr da {{ui:export.plates}}: alle plater i én fil, side om side som i designet; én fil per plate (STL, 3MF og OBJ), pakket i en ZIP-fil ved nedlasting og skrevet som egne filer i mappen med {{ui:export.saveToShared}}; eller én enkelt plate, plassert der den første platen er. En slicer åpner hver fil som én plate, så for å skrive ut platene etter tur velger du én fil per plate. I OrcaSlicer legger «Arrange» i en 3MF med alle plater legemer som ikke får plass sammen på én plate, på hver sin plate. Å flytte legemer mellom plater, ordne dem, endre rekkefølge på plater og fjerne en plate kan angres; å legge til en tom plate og gi navn til en plate lagres med designet uten et angretrinn.

## Rutenett og festing

Rutenettet viser størrelsen på platen. Nederst til høyre finner du **festetrinnet**: flytting og skalering fester seg i trinn av den størrelsen, for eksempel 1 mm. Gjør det mindre for finarbeid og større for grov plassering. {{ui:editor.tool.snapToGrid}} i verktøybåndet flytter de valgte formene etterpå til nærmeste kryss i rutenettet. Mens du flytter, fester former seg også til andre former, se [Velge og ordne](chapter:select-and-arrange). Uten musen velger [[Alt]]+[[1]] til [[Alt]]+[[0]] den oppføringen i menyen ([[Alt]]+[[1]] slår av festing), og [[,]] og [[.]] gjør trinnet én størrelse finere eller grovere. Dette fungerer i en skisse også.
Et kort klikk med midtre museknapp, uten å flytte musen, åpner menyen for festetrinn rett ved pekeren, også i en skisse; å holde midtknappen og dra flytter fortsatt visningen. I 3D-redigeringsvisningen har tittellinjen også bryteren mm / in, slik at du kan bytte mellom millimeter og tommer uten at den lukkes.

> **Tips:** Slutt å dreie visningen når du skal passe deler nøyaktig sammen. Bruk talltastene til å hoppe til den rette visningen ovenfra eller forfra, og trykk på [[O]] for den flate visningen. Da ser du med en gang om to kanter virkelig ligger i flukt.

### Innstillingsvinduet

Tannhjulet i tittellinjen ({{ui:editor.workspaceSettings}}) åpner innstillingene. Til venstre er det ni områder: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} og {{ui:backups.settingsTitle}}. En endring gjelder med én gang. {{ui:workspace.makeDefault}} nederst lagrer de gjeldende innstillingene som standard, slik at et nytt design starter med dem. En fil du åpner tar med seg sine egne innstillinger; {{ui:workspace.useMyDefault}} ved siden av legger dine lagrede farger, rutenett, nøyaktighet, festerutenett og resten på det åpne designet, mens enheter og skala beholdes (nøyaktighet og festerutenett følger med når enhetene er like). Hvis standarden din har en skriver, følger den skriveren med sammen med platestørrelsen; uten skriver beholder designet sin plate og skriver. {{ui:workspace.close}} øverst til høyre lukker vinduet. Denne delen går gjennom innstillingene én etter én. På startsiden åpner {{ui:dashboard.settings}} øverst det samme vinduet uten et design: der går hver endring rett inn i standarden din for nye design, og knappene som flytter innstillinger mellom et design og standarden, er utelatt. Områdene som hører til denne nettleseren, f.eks. {{ui:backups.settingsTitle}}, finnes også der; bare det som krever et åpent design mangler: listen over tidligere versjoner, listene over knapper i verktøybåndet og favoritter, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} og opptaket av 3D-musen.

{{ui:profiles.title}} ovenfor tar vare på flere sett med innstillinger, for eksempel ett for hver skriver. {{ui:profiles.save}} lagrer innstillingene i vinduet under et navn, opptil tolv i denne nettleseren; {{ui:profiles.apply}} legger dem på det åpne designet på samme måte som {{ui:workspace.useMyDefault}}, inkludert skriveren med platen og festetrinnet. Innstillingsfilen tar dem med seg.

{{ui:workspace.exportSettings}} ved siden av lagrer innstillingene i vinduet i en fil (layerling-settings-<dato>.json): farger, rutenett, skygger, kamera og standardverdier for former, sammen med tema, størrelse på verktøylinjen, hjørne for visningskuben, formfarger og spillerommet for hver skriver. På en annen datamaskin, eller etter at nettleseren har mistet dataene sine, leser {{ui:workspace.importSettings}} filen igjen: den blir standarden din for nye design og legges på det åpne designet slik {{ui:workspace.useMyDefault}} gjør. Dine egne taster fra hurtigtastene følger også med.

{{ui:workspace.search}} over områdene finner en innstilling uten at du trenger å vite hvilket område den ligger i. Skriv **zoom**, så står innstillingene som har med det å gjøre til høyre, fra alle områder under hverandre, og kan endres der med én gang. Navn, hjelpetekster og valg i menyene gjennomsøkes, og andre vanlige ord finner også en innstilling (musehjul, mørk modus). Tallet ved siden av et område viser hvor mange innstillinger som ble funnet; et klikk på området åpner hele området med disse innstillingene markert. [[Esc]] eller krysset tømmer søket.

### Utseende: tema og visningskube

{{ui:workspace.theme}} setter fargetemaet for hele programmet: {{ui:workspace.themeSystem}} følger datamaskinen din, de andre er {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} og {{ui:workspace.themeGraphite}}. Du kan også endre det øverst til høyre i redigeringsvisningen.

![Editoren i fargeskjemaet Sølv: nøytrale grå flater og et lyst arbeidsområde.](shot:editor-silver)

{{ui:workspace.shapeColors}} legger fargen en ny form starter med på bildene i formbiblioteket (fargen til typen, eller den du lagret med {{ui:inspector.saveDefaults}}). Slå den av hvis du foretrekker grå bilder; nettleseren husker valget.

{{ui:workspace.viewCubePosition}} setter visningskuben i et annet hjørne av arbeidsplanet: {{ui:workspace.viewCubePositionTopLeft}} (slik det alltid var), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} eller {{ui:workspace.viewCubePositionBottomRight}}. I alle andre hjørner enn øverst til venstre flytter visningslinjen seg opp til plassen kuben forlot. Nederst til høyre står kuben rett over kontrollen {{ui:inspector.snapGrid}}. Mens egenskapene til en form er åpne til høyre, flytter en kube på høyre side seg til venstre for dem. Hjørnet lagres i denne nettleseren og gjelder for alle design. På et smalt vindu, som på en telefon, er innstillingen skjult og kuben blir værende øverst til venstre.

{{ui:workspace.viewCentredOnOpenArea}} (på fra start) sentrerer 3D-visningen på delen egenskapspanelet til høyre lar være fri. Sentrert på hele bredden ligger modellen til venstre for midten, og linjene går mot et punkt bak panelet, så horisonten kan se skjev ut selv om visningen ikke er vippet. Plassen til panelet holdes fri også når ingenting er merket, så ingenting flytter seg når du merker; visningen glir bare når panelet minimeres, dras løs eller festes igjen. Valget gjelder alle design i denne nettleseren.

### Verktøybånd: størrelse og knapper

{{ui:workspace.toolbarSize}} gjør knappene i verktøybåndet øverst, formmenyen i det, visningslinjen til venstre og egenskapspanelet til høyre mindre eller større: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (slik det alltid var) eller {{ui:workspace.toolbarSizeLarge}}. Liten gir mer plass til arbeidsplanet på en bærbar PC; stor er lettere å treffe på en stor skjerm eller med en finger. Med store knapper foldes flere av gruppene i verktøybåndet sammen til hver sin knapp når vinduet er for smalt for dem; først når det ikke er nok, eller med {{ui:editor.ribbonPin}}, går de over på en andre rad. Størrelsen ligger i fanen {{ui:workspace.ribbon}} i innstillingene, lagres i denne nettleseren og gjelder for alle design.

{{ui:workspace.ribbonButtons}} tar gruppene og knappene du aldri bruker ut av verktøybåndet. Klikk på en gruppe for å åpne listen over den: {{ui:workspace.ribbonGroupShown}} tar ut hele gruppen, mens avkrysningen ved siden av en knapp bare tar ut den knappen. {{ui:workspace.ribbonShowAll}} henter alt tilbake. En gruppe uten knapper igjen forsvinner og de andre rykker frem, slik at mer av verktøybåndet får plass på én rad.

![Siden Bånd i innstillingene for arbeidsområdet, med listen over grupper og knapper som kan tas bort fra båndet.](shot:settings-ribbon)

Det du tar ut forlater bare verktøybåndet: kommandosøket ([[Ctrl]]+[[K]]) finner det fortsatt, og tasten kjører det fortsatt. Pilene ved siden av en gruppe flytter den opp eller ned i listen, og dermed langs verktøybåndet; {{ui:workspace.ribbonResetOrder}} henter tilbake rekkefølgen det kom med. Pilene ved siden av en knapp flytter den på samme måte inni gruppen sin. Hjelp blir alltid værende. Gruppen Former flytter seg og kan tas ut som alle andre; panelet dens åpnes fortsatt fra kommandosøket. Valget lagres i denne nettleseren og går inn i filen fra {{ui:workspace.exportSettings}}. Det gjelder 3D-redigeringsvisningen; skissen har sin egen linje. Der står {{ui:editor.group.clipboard}} og {{ui:editor.group.history}} først, så lenge de står foran {{ui:editor.group.shapes}} i 3D-verktøybåndet; flyttet bak {{ui:editor.group.shapes}} blir de liggende bak {{ui:sketch.group.select}}.

En gruppe du har tatt knapper ut av, viser en liten pil ved nederste kant. Hold musen over den eller trykk på den, så åpnes knappene under den, klare til bruk. I en foldet gruppe sitter pilen ved kanten av den åpnede boksen. {{ui:workspace.ribbonMore}} over listen slår av pilen. En gruppe som er tatt helt ut, har ingen pil, og det har heller ikke den enkle modusen.

{{ui:workspace.ribbonFold}}, under {{ui:workspace.ribbonGroupShown}} i listen til en gruppe, bestemmer hva gruppen gjør når vinduet ikke har plass til alle sammen. {{ui:workspace.ribbonFoldAuto}} er standarden: gruppene som brukes minst, foldes sammen først. {{ui:workspace.ribbonFoldAlways}} holder gruppen foldet inn i den ene knappen sin selv i et bredt vindu, slik at den tar liten plass og fortsatt er lett tilgjengelig. {{ui:workspace.ribbonFoldKeep}} lar den foldes sammen først etter alle de andre. {{ui:workspace.ribbonResetOrder}} henter tilbake dette valget også. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} og {{ui:editor.section.surface}} er fire egne grupper: hver av dem flyttes, foldes sammen og kan tas ut for seg. {{ui:workspace.ribbonFoldAll}} øverst i listen folder sammen alle grupper på én gang, så verktøybåndet blir kort og hver gruppe åpnes under musen; {{ui:workspace.ribbonUnfoldAll}} angrer det.

Det samme går direkte i båndet: høyreklikk på navnet til en gruppe (på nettbrett: hold fingeren på det). I menyen velger du hvordan gruppen brettes sammen, flytter den til venstre eller høyre, fjerner den fra båndet eller åpner {{ui:ribbonMenu.settings}} En fjernet gruppe henter du tilbake i innstillingene. Enkel modus har ikke denne menyen.

{{ui:favorites.title}} samler verktøyene du bruker mest fra hvilken som helst gruppe på ett sted. Høyreklikk på en knapp i verktøybåndet eller en form i biblioteket og velg {{ui:favorites.add}}; på et nettbrett holder du den i stedet inne et øyeblikk. Stjernen ved siden av en knapp i listen ovenfor gjør det samme. Favorittene står som en egen gruppe ved siden av {{ui:editor.group.file}}. Dra navnet ned i visningen, så flyter de over visningen som en linje lik målelinjen: den første knappen folder den sammen, å dra i den knappen flytter den, og slipper du den over verktøybåndet, går den tilbake dit. Grepet i nedre høyre hjørne bestemmer hvor mange knapper som står ved siden av hverandre, fra én kolonne til én rad. Dra en favoritt oppå en annen for å endre rekkefølgen (på et nettbrett holder du den et øyeblikk og flytter den deretter), eller høyreklikk på den. En favoritt blir værende selv når du tar knappen ut av sin egen gruppe. Alt lagres i denne nettleseren og går inn i filen fra {{ui:workspace.exportSettings}}. Fjerner du haken ved {{ui:workspace.ribbonGroupShown}} under {{ui:favorites.title}} i innstillingene, forsvinner favorittene fra båndet og som flytende linje; biblioteket beholder sine favoritter, og det du har merket, står fortsatt i listen i innstillingene.

### Utseende: rask modus

{{ui:workspace.fastMode}} er for tregere datamaskiner. Den slår av skygger, kantlinjer på alle legemer og kameraets treghet, og tegner visningen bare i skjermoppløsning. Dine egne innstillinger tas vare på til senere, og bryterne den overstyrer, viser {{ui:workspace.offInFastMode}} mens den er på. Mer om hva som hjelper på en treg datamaskin står under «Når layerling føles tregt» nedenfor.

### Utseende: farger på arbeidsområdet og skissen

Fargene på arbeidsområdet stilles inn under {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} og {{ui:workspace.surfaceColor}} for det lyse temaet (de mørke temaene beholder sine egne), ved siden av rutenettfargen under {{ui:workspace.workplane}}. Hver farge er en knapp som viser fargen. Et klikk åpner et lite vindu med fargefeltet, en rad med ferdige farger, et felt for heks-verdien og en pil som setter fargen tilbake til det layerling startet med. [[Enter]] bekrefter en inntastet heks-verdi, og det samme gjør et klikk utenfor vinduet.

Skissevisningen har sine egne farger: {{ui:workspace.sketchBackground}} for vinduet rundt arket, {{ui:workspace.sketchPlateColor}} for arket under rutenettet og {{ui:workspace.sketchGridColor}}, alt for det lyse temaet. {{ui:workspace.sketchGridMajorColor}} gir de mørkere rutenettlinjene i skissen en egen farge; uten en slik farge utledes de fra rutenettfargen. {{ui:workspace.sketchMatch}} overtar fargene fra arbeidsområdet med ett klikk, de mørkere linjenes også. Innstillingsvinduet åpnes også mens du tegner en skisse, der du ser de nye fargene med én gang.

{{ui:workspace.classicLook}} setter opp arbeidsområdet slik Tinkercad viser det: hvit bakgrunn, et lyseblått millimeterrutenett med en mørkere linje hver centimeter, svarte kantlinjer og lys ovenfra med myke skygger. Hver verdi kan fortsatt endres for seg etterpå. Alle starter slik layerling alltid har sett ut, og hva som passer deg avhenger av skjermen din.

![Innstillingene under Utseende: farger på bakgrunn og arbeidsplan for det lyse temaet, og bryteren for kantlinjer på alle legemer.](shot:settings-appearance)

![Redigeringsvisningen i det mørke fargetemaet. Du velger fargetema øverst til høyre: System, Lyst, Sølv, Mørkt eller Grafitt.](shot:editor-dark)

### Utseende: aksepiler og kantlinjer

{{ui:workspace.showAxes}} (på som standard) tegner tre piler i fremre venstre hjørne av platen: **X** i rødt mot høyre, **Y** i grønt bakover og **Z** i blått oppover, i samme retning som posisjonsfeltene teller. Det er høyrehåndsregelen som Tinkercad, CAD-programmer og slicerne også bruker. Med arbeidsplanet på en flate følger de flaten. Slå dem av her hvis de er i veien. Mens pilene er på, tar midtkrysset i rutenettet fargene deres også: linjen langs X rød og den langs Y grønn, slik at du på en liten del med én gang ser hvilken vei hver akse går. I skissen tar de to null-linjene disse fargene også.

{{ui:workspace.edgeLines}} tegner et omriss på hvert legeme, i fargen fra {{ui:workspace.edgeColor}} (svart til å begynne med, som i Tinkercad): det hjelper når mørke farger glir inn i hverandre. Den er av som standard, og svært store importerte nett utelates.

![Tre mørke legemer med kantlinjer slått på: omrissene holder dem adskilt.](shot:edge-lines)

{{ui:workspace.strongHoles}} tegner hull i en mørkere gråtone, mindre gjennomsiktige og med en mørk linje rundt dem. Det hjelper når et hull er vanskelig å finne blant gjennomsiktige legemer. I motsetning til kantlinjene forblir den på i rask modus.

{{ui:workspace.holeOpacity}} under den bestemmer hvor tette hullene tegnes, fra 10 til 90 prosent. Lavere verdi gjør at du ser bedre hvor et hull møter et legeme. Til å begynne med er den automatisk: 52 prosent, eller 72 med {{ui:workspace.strongHoles}}; et dobbeltklikk på glidebryteren går tilbake til det.

{{ui:workspace.holeColor}} erstatter det grå på hull som ikke er gruppert ennå. {{ui:workspace.holeColorBody}} tegner hvert hull i fargen det har som massivt legeme, {{ui:workspace.holeColorCustom}} tegner alle i fargen du velger under {{ui:workspace.holeColorOwn}}. Fargede hull har alltid en mørk linje rundt seg, så du ikke tar dem for gjennomsiktige legemer, og {{ui:workspace.strongHoles}} gjør dem da bare tettere. Bare visningen endres, ikke legemene og ikke det du eksporterer.

{{ui:workspace.surfaceOpacityBelow}} gjør bare arbeidsplanet tynnere mens du ser det nedenfra: fra 100 prosent (som ovenfra) ned til 0 prosent, der bare rutenettet blir igjen. Et dobbeltklikk på glidebryteren går tilbake til 100.

{{ui:workspace.flushFaces}} styrer hvordan flater i samme plan tegnes. {{ui:workspace.flushFacesHatch}} (standard) holder visningen rolig og markerer overlappende plane flater på valgte kropper mot alle andre synlige kropper med diagonal skravering; buede flater og svært fine nett med mer enn 20 000 trekanter hoppes over. {{ui:workspace.flushFacesCalm}} bruker de samme små dybdeforskyvningene slik at fluktende flater på hull, valgte og ikke-valgte kropper forblir rolige uten flimring eller merker. {{ui:workspace.flushFacesFlicker}} slår av dybdeforskyvningen slik at fluktende flater flimrer (utseendet varierer etter grafikkort og nettleser). Gjelder alle design i denne nettleseren. Der flatene til to legemer ligger i flukt, velger et klikk på stedet det minste legemet; bare et hull, eller ellers legemet som allerede er valgt, går foran det. Det er også det samme legemet som tegnes der (unntatt med {{ui:workspace.flushFacesFlicker}}).

### Utseende: lys og skygger

{{ui:workspace.showShadows}} slår slagskyggene av og på. To glidebrytere bestemmer hvordan legemene belyses. {{ui:workspace.shadowStrength}} angir hvor mørke slagskyggene er, og {{ui:workspace.shadeContrast}} flytter lys fra det jevne omgivelseslyset til hovedlyset: mot «kraftig» blir skyggesidene mørkere og skyggene tydeligere, mot «myk» blir alt flatere. Helt øverst blir kontrasten veldig sterk, slik at skyggesider og skygger blir virkelig mørke. {{ui:workspace.shadowSoftness}} gjør kantene på skyggene myke i stedet for skarpe. {{ui:workspace.lightAzimuth}} dreier hovedlyset rundt platen (0° forfra, 90° fra høyre), og {{ui:workspace.lightElevation}} løfter det; ved 90° står det rett over platen som i Tinkercad, og skyggene faller rett under legemene. {{ui:workspace.softLighting}} henter mesteparten av lyset fra der du ser, og dreier med visningen: ingen flate blir mørk, og en flate med mørk farge som peker oppover, blir ikke lenger utbrent hvit. Hovedlyset blir værende litt for skyggene, og kontrastbryteren virker fortsatt. Hvis en skarp refleks fortsatt vises når lyset står lavt, løfter du {{ui:workspace.lightElevation}} til 90°: da ser det ut som Tinkercad. {{ui:workspace.lightReset}} setter alt tilbake.

### Utseende: mål på arbeidsplanet

{{ui:workspace.showMoveDimensions}} viser hvor mye du flytter mens du drar eller bruker piltastene, og {{ui:workspace.showOriginDimensions}} viser avstandene fra utvalget til origo på platen, også når flere legemer er valgt. Med {{ui:workspace.dimensionsAlwaysVisible}} forblir disse målene – og høyden over platen når et legeme ikke står på den – synlige hele tiden, og ikke bare mens du drar. Mens et rotert legeme er valgt, vises vinklene under det på arbeidsplanet; {{ui:workspace.showRotationAngles}} slår dette av. Mer i [Måling og notater](chapter:measuring-and-notes).

### Kontroller: valg og flytting

{{ui:workspace.selectBeforeMoving}}: et legeme må da være valgt først, og først neste draing flytter det. Det hjelper når barn eller raske hender kommer borti legemer, og på en berøringsskjerm.

{{ui:workspace.frameByDirection}}: en ramme som dras mot høyre, velger bare det som ligger helt inni den, mens en som dras mot venstre, velger alt den berører (tegnet stiplet), som i SketchUp.

{{ui:workspace.doubleClickOpensSketch}} avgjør om et dobbeltklikk på en ekstrudert skisse åpner skissen igjen, som i Tinkercad, og {{ui:workspace.doubleClickOpensGroup}} avgjør om et dobbeltklikk på en gruppe eller en bunt åpner den for redigering. {{ui:workspace.doubleClickCentersView}} avgjør om et dobbeltklikk på tomt arbeidsplan flytter visningen til det stedet.

{{ui:workspace.objectSnap}} lar kantene og midten av en form feste seg til andre former mens du drar den; rutenettmenyen nederst til høyre har den samme bryteren. {{ui:workspace.cruise}} gjør at en ny form henger på musepekeren og lander på flaten under den, som Cruise i Tinkercad; slått av dukker en ny form opp midt på platen. Mer i [Velge og ordne](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (i rutenettmenyen: {{ui:inspector.snapHighlight}}) lar en tynn, gjennomsiktig plate stå på hver linje en form fanges av mens du drar eller endrer størrelsen, kraftigere der en hel flate flukter. Det er av til du slår det på.

{{ui:workspace.pasteCentered}}: Innliming setter delene midt på arbeidsplanet og slipper dem ned på det, samlet, i stedet for der de kom fra. Nyttig for deler kopiert fra andre programmer, som kan havne langt fra utskriftsplaten.

{{ui:workspace.moveAlongShapeAxes}}: Når en dreid eller vippet form er valgt, flytter piltastene, draing og de røde, grønne og opp/ned-håndtakene den langs sine egne akser i stedet for langs rutenettet, og de rosa hjelpelinjene retter den inn mot former som er dreid på samme måte. Hold inne [[J]] for å flytte langs rutenettet i stedet.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Mens en dreid eller vippet form flyttes langs sine egne akser ([[J]] holdt inne, eller med {{ui:workspace.moveAlongShapeAxes}} på), vises et arbeidsplan som er rettet inn med formen. Det er bare en veiledning: arbeidsplanet og hvor nye former havner, forblir som de er.

### Kontroller: mus og kamera

{{ui:workspace.zoomSpeed}} er en glidebryter fra sakte til raskt: hvor fort hjulet og styreflaten zoomer; zoomknappene og -tastene beholder sine egne små trinn. {{ui:workspace.panSpeed}} er også en glidebryter fra sakte til raskt: hvor fort visningen følger musen når du forskyver den; i midten blir punktet du tar tak i liggende under pekeren. {{ui:workspace.cameraInertia}}: etter at du slipper musen, dreier eller forskyver visningen seg litt videre og bremser mykt ned. Slått av stopper den med én gang, som i Tinkercad og Fusion 360.

### Lagring og eksport

{{ui:workspace.stlAsDownload}}: Chrome og Edge skriver en STL eller 3MF til den samme filen hver gang. Slå på dette for å få en vanlig nedlasting i stedet: da nummererer nettleseren filene, navn (1).stl, navn (2).stl.

{{ui:workspace.lylAsDownload}}: På enkelte PC-er returnerer ikke lagringsdialogen i Chrome og Edge noen fil. Slå på dette for å hoppe over den: Eksporter > LYL, [[Ctrl]]+[[S]] og Lagre som legger da alltid designet i Nedlastinger-mappen.

{{ui:workspace.confirmTabClose}}: Når et design er åpent, viser lukking eller ny innlasting av fanen nettleserens eget spørsmål «Forlat nettstedet?». Designene dine lagres uansett etter hver endring, så spørsmålet er bare en påminnelse. Ordlyden er nettleserens egen.

### Utseende: visningen

{{ui:workspace.startInPerspective}}: redigeringsvisningen åpner da i perspektivvisning, ikke i den flate.

{{ui:workspace.startWithScrollbars}}: et design åpner da med rullefeltene for visningen synlige. Det lagres med designet og med {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: slått av utelates visningslinjen i 3D-redigeringsvisningen; skissen beholder sin. Måleverktøyene forsvinner sammen med den med mindre {{ui:workspace.measureBar}} er på: da står målebåndet, vinkelhaken, vinkelmåleren og snittvisningen i en egen linje som flyttes ved å dra i pilen og foldes sammen ved å klikke på den. Begge huskes i denne nettleseren, ikke i designet.

{{ui:workspace.viewBarOpensOnHover}}: en visningslinje som er foldet bort, åpner seg mens musen er over pilen dens og folder seg sammen igjen kort etter at musen har forlatt den, med mindre ett av verktøyene er i bruk. Et klikk på pilen mens den er åpen slik, holder den åpen. Dette fungerer bare med mus; på en berøringsskjerm åpner et trykk linjen som før.

{{ui:workspace.showStepNotices}}: etter et trinn som en sammenslåing forteller en kort melding øverst til venstre i visningen hva som ble gjort, og tilbyr {{ui:shortcuts.undo}}. Slått av uteblir disse meldingene; meldinger som vil noe fra deg eller melder om et problem, vises fortsatt, og knappen {{ui:editor.tool.undo}} i verktøybåndet nevner fortsatt trinnet når du peker på den.

{{ui:workspace.showHoverHints}}: de små skiltene som vises når musen hviler på en knapp, et håndtak eller en pil. Slått av holder de seg borte overalt; spørsmålstegnene og kommandosøket ([[Ctrl]]+[[K]]) forklarer fortsatt verktøyene. Når de er slått av, beholder {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} under dem hintene i verktøybåndet, visningslinjen og vinduene og fjerner dem bare over 3D-visningen og skissen.

{{ui:workspace.showToolCards}}: La musen hvile et sekund på et verktøy, så forteller et kort hva det gjør, for mange verktøy med et bilde. Former i biblioteket og mange innstillinger har også et kort. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) viser den samme teksten og det samme bildet ved et klikk, også på et nettbrett.

{{ui:workspace.viewCubeKeepsTurn}}: et klikk på Topp eller Bunn på visningskuben, eller tastene 5 og 6, ser rett ned eller opp og beholder visningen dreid slik den står, avrundet til nærmeste kvarte omdreining. Hvis du så på platen fra høyre, blir høyre side værende nederst. Av, slik den starter, ligger forsiden alltid nederst.

{{ui:workspace.viewCubeLocksSideView}}: av som standard. Slått på betyr det at et klikk på en side av visningskuben eller tastene [[1]] til [[6]] holder visningen flat mot den siden til du slipper den med [[Esc]], låsen eller samme side igjen. Slått av snur visningen mot den siden og kan roteres fritt med en gang. Gjelder alle design i denne nettleseren.

{{ui:workspace.startView}} bestemmer vinkelen et nytt design åpner i, og som {{ui:camera.home}} går tilbake til. Drei og zoom visningen slik du liker den, og klikk deretter på {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} henter tilbake den vanlige visningen forfra til høyre. Det gjelder for alle design i denne nettleseren. Et design du åpner på nytt, åpner fortsatt slik du forlot det.

{{ui:workspace.overhangAngle}} er vinkelen der en flate regnes som et overheng når du slår på «Vis overheng» i visningsmenyen: disse flatene skraveres rødt og hvitt. 30° er forsiktig, 70° regner med god kjøling av utskriften; 45° er det vanlige utgangspunktet. Mens de vises, forteller en linje under visningen hva det bratteste overhenget er, og hvor mange cm² som trenger støtte.

{{ui:workspace.booleanTriangleLimit}} begrenser hvor mange trekanter et importert nett kan ha når du skjærer i det, slår det sammen eller tar skjæringen av det, fordi dette beregnes i nettleseren din. Et nett over grensen blir ikke behandlet; forenkle nettet først, eller øk grensen hvis datamaskinen din tåler det. En høyere grense kan få redigeringsvisningen til å fryse i noen sekunder.

### Måling: enheter, skala og festetrinn

Under {{ui:workspace.measurement}} stiller du inn {{ui:workspace.units}}, enheten mål vises i ({{ui:workspace.scale}}: millimeter, centimeter eller meter i det metriske systemet, tommer eller fot i tommer/imperial), hvor mange desimaler et tall viser ({{ui:workspace.accuracy}}), festerutenettet ({{ui:workspace.snapGrid}}) som flytting og størrelsesendring fester seg til, og dine egne festetrinn under {{ui:workspace.customSnapGrids}}.

Under {{ui:workspace.measurement}} i innstillingene stiller du inn {{ui:workspace.units}}. Med {{ui:units.imperial}} viser layerling alle mål i tommer, på formen, i egenskapspanelet, på målebåndet og på linjalen. Festerutenettet tilbyr da trinn fra 1/64 til 1 tomme, og rutenettet på platen tegnes i tommer (1/8 til 1 tomme, 1/4 tomme som standard) med en kraftigere linje på hver hele tomme (med rutenettet på 1 tomme på hver fot). Under {{ui:workspace.inchFormat}} velger du om tommer vises som brøker som i Tinkercad (1 5/8, avrundet til 1/64 tomme) eller som desimaler (1,625) med så mange desimaler som er valgt under {{ui:workspace.accuracy}}. Du kan skrive inn begge deler, også «1 5/8». En rask vei mellom millimeter og tommer er den lille bryteren **mm | in** (en tredje knapp {{icon:BrickUnitIcon}} vises når designet inneholder byggeklosser eller bruker **stud**-enheter) ved siden av {{ui:inspector.snapGrid}} nederst i egenskapsvinduet: den endrer enheten, rutenettet på platen og festetrinnet på samme måte som innstillingene, for dette designet.

Under {{ui:workspace.customSnapGrids}} på samme sted legger du til dine egne festetrinn: et navn og en størrelse i millimeter, for eksempel «Pinneavstand 2,54 mm» for avstanden mellom DIP-brikker, pinnelister og hull på eksperimentkort, eller «MX Key Unit» med 19,05 mm for avstanden mellom tastaturtaster. Menyen for festetrinn tilbyr da det målet helt, halvert og delt i fire (1 ×, ½ × og ¼ ×), slik at former kan flyttes med ett trinn, et halvt trinn eller et kvart trinn. Hvis du bare vil ha selve målet, fjerner du avkrysningen ved {{ui:workspace.customSnapGridParts}} ved siden av det; menyen har da bare det ene trinnet. Egne trinn følger med designet og blir med i {{ui:workspace.makeDefault}}. Menyen lister dem opp etter standardtrinnene, i rekkefølgen fra listen: dra ett etter grepet foran det, flytt det med pilene ved siden av grepet, eller sorter alle fra lite til stort på én gang med {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Tilbake i nettleseren fører fra et design til startsiden. Slå det av hvis et vippehjul eller en sideknapp på musen kaster deg ut av et design ved et uhell; Tilbake holder da designet åpent, og hjemknappen går fortsatt ut. Så lenge du holder midtknappen for å flytte visningen, ignoreres Tilbake uansett.

{{ui:workspace.cornerRulerColor}}: armene, delestrekene og håndtakene på vinkelhaken får denne fargen i alle design i denne nettleseren. Uten en egen farge er de brune i de lyse fargetemaene og oransje i de mørke; den runde pilen i fargefeltet setter det tilbake.

{{ui:workspace.startWithCornerRuler}}: hvert nytt design i denne nettleseren starter da med en vinkelhake ved origo, se [Måling og notater](chapter:measuring-and-notes). Design du allerede har, forblir som de er, og en vinkelhake du fjerner fra et design, forblir fjernet. Nedenfor tilbyr {{ui:workspace.startCornerRulerPlace}} valgene {{ui:workspace.startCornerRulerPlace.origin}} eller {{ui:workspace.startCornerRulerPlace.plateCorner}}: vinkelhaken dekker da utskriftsplaten til designet, med hjørnet fremst til venstre.

### Arbeidsplan: plate og skriver

{{ui:workspace.printer}} tilpasser arbeidsplanet til utskriftsplaten på skriveren din og merker legemer som stikker utenfor den, se [Forberede 3D-utskrift](chapter:printing). {{ui:workspace.showPlateLabels}} skriver designets navn på platen, og skriverens navn og byggevolum når en skriver er valgt.

{{ui:workspace.printerPlay}} er rommet per side en utskrevet pinne trenger for å dreie i et utskrevet hull på skriveren din. {{ui:workspace.fitTestMake}} legger pasningstesten som måler det på platen, og klaringen til nye lokk, muttere, gjengede hull og andre former som griper inn i hverandre, til koblingene i {{ui:editor.tool.split}} og til klaringskontrollen tar deretter utgangspunkt i det, se [Forberede 3D-utskrift](chapter:printing). Det lagres i denne nettleseren, ikke i designet.

{{ui:workspace.size}} gir platen din egen størrelse, med {{ui:workspace.width}} og {{ui:workspace.length}} i millimeter eller enheten du valgte. Rutenettet går alltid gjennom origo, slik at de kraftigere linjene ligger på aksene uansett hva platen måler.

### Arbeidsplan: rutenett

{{ui:workspace.showGrid}} viser eller skjuler rutenettet på platen. {{ui:workspace.gridBlockSize}} bestemmer avstanden mellom linjene, og {{ui:workspace.gridMajorEvery}} om den mørkere linjen kommer hvert 5. eller hvert 10. rutenettsteg; {{ui:workspace.gridMajorColor}} gir den linjen en egen farge, og kanten på platen bruker den også, og det samme gjør midtkrysset når {{ui:workspace.showAxes}} er slått av. {{ui:workspace.gridColor}} er fargen på de vanlige linjene.

Hver linje i rutenettet blir bredere når du zoomer inn, som i Tinkercad, og forblir synlig når du zoomer ut. Hvis det blir for mye for deg, slår du av {{ui:workspace.gridLinesGrow}}, så holder linjene seg én piksel brede ved alle zoomnivåer, som i skissen.

Hvis rutenettet har forsvunnet, for eksempel fordi en farge ble satt til den samme som platen, setter {{ui:workspace.resetGrid}} nederst i området {{ui:workspace.workplane}} synlighet, farger, avstand og linjetykkelse tilbake til standard, her og i standarden som er lagret med {{ui:workspace.makeDefault}}.

### Standardverdier for former

Under {{ui:workspace.shapeDefaults}} velger du en form med {{ui:workspace.shape}} og bestemmer hvordan den starter når du legger den til: farge, bredde, lengde og høyde. Fargen er den samme som {{ui:inspector.saveDefaults}} lagrer i egenskapene til formen. {{ui:workspace.useAppDefaults}} setter formen tilbake til det appen starter den med. Former med egne innstillinger viser dem under {{ui:workspace.shapeDetails}}. Verdiene gjelder nye former, ikke dem som allerede ligger på platen. {{ui:workspace.customLimit}} setter en egen øvre grense for hvor stor håndtakene og egenskapene kan gjøre den formen; står feltet tomt, gjelder de vanlige grensene fortsatt.

### Lagret historikk

Under {{ui:workspace.history}} bestemmer glidebryteren {{ui:workspace.savedHistory}} hvor mange fullførte handlinger som forblir tilgjengelige for Angre etter at du har lagret eller åpnet et design på nytt. Standarden er 100 handlinger i et design. En lavere grense sletter de eldre angretrinnene i designet permanent.

## Når layerling føles tregt

layerling beregner og tegner alt i nettleseren din. På en eldre datamaskin, med et svakt grafikkort eller på flere store skjermer kan visningen derfor føles treg. Dette hjelper:

- **{{ui:workspace.fastMode}}** under {{ui:workspace.appearance}} slår med én gang av alt som koster visningen mye: skygger, kantlinjer på alle legemer og kameraets treghet. Den tegner også visningen bare i skjermens egen oppløsning, som på høyoppløselige skjermer gir opptil fire ganger færre piksler. Dine egne innstillinger tas vare på og gjelder igjen så snart du slår den av.
- **Kameraet fortsetter å dreie:** Når du slipper musen etter å ha dreid, fortsetter visningen å dreie et øyeblikk og bremser mykt ned. Det er med vilje, ikke hakking. Hvis du er vant til Tinkercad eller Fusion 360, slår du av {{ui:workspace.cameraInertia}} under {{ui:workspace.controls}}, så stopper visningen med én gang.
- **Enkelte brytere:** Uten rask modus kan du også bare slå av {{ui:workspace.showShadows}} eller {{ui:workspace.edgeLines}}.
- **Bruk grafikkortet:** I Chrome åpner du `chrome://gpu` (i Edge `edge://gpu`). Ved siden av «WebGL» skal det stå «Hardware accelerated». Hvis det står «Software only», er maskinvareakselerasjon slått av i innstillingene til nettleseren. I Windows kan du også velge «Høy ytelse» for nettleseren under Innstillinger → System → Skjerm → Grafikk, slik at den bruker det ordentlige grafikkortet og ikke det svakere i prosessoren.
- **Forenkle store importerte nett:** En modell med mange hundre tusen trekanter gjør enhver visning treg. Hvordan du tynner den ut, finner du i kapittelet om filer, under «Forenkle et importert nett».
- **Lukk andre faner:** Hver åpen fane med layerling og enhver annen 3D-side deler det samme grafikkortet.
