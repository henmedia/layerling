---
title: Forberede 3D-utskrift
summary: Velge din egen skriver, bli varslet når noe ikke får plass, og legge delen riktig vei.
---

## Velge skriver

Åpne innstillingene (tannhjulet i tittelraden, {{ui:editor.workspaceSettings}}) og bytt til området {{ui:workspace.workplane}}. Under {{ui:workspace.printer}} velger du skriveren din fra en liste med over 230 vanlige modeller, blant annet Bambu Lab, Prusa, Creality, Anycubic, Elegoo og mange flere.

![Innstillingene for arbeidsplanet med valgt skriver. Utskriftsplate og maksimal utskriftshøyde kommer fra slicer-profilen.](shot:settings-workplane)

Tre ting skjer:

- Arbeidsplanet får samme størrelse som utskriftsplaten.
- I hjørnet av arbeidsplanet vises navnet på skriveren og byggevolumet. Hvis teksten er i veien, slår du den av med {{ui:workspace.showPlateLabels}} under {{ui:workspace.workplane}}; det gjelder også navnet på designet foran til venstre. Med en Bambu Lab H2D, H2D Pro, H2C eller X2D skyggelegger platen også stripene som bare den ene av de to dysene når.
- layerling **varsler** når noe ikke får plass. Vil du parkere deler ved siden av platen uten meldingen, slå av {{ui:workspace.warnBedOverhang}} under {{ui:workspace.workplane}}; eksporten advarer fortsatt. {{ui:status.bedOverhangOff}} i selve meldingen gjør det samme.

De fleste skriverprofilene kommer fra OrcaSlicer. Hvis du heller vil jobbe uten skriver, velger du {{ui:workspace.printerNone}}. Du kan også stille inn størrelsen på arbeidsplanet for hånd.

Delta-skrivere som de fra FLSun eller SeeMeCNC, eller Anycubic Predator, skriver ut på en rund plate. Med en slik skriver er også arbeidsplanet rundt, like bredt som platen, og et legeme er for stort så snart det stikker utenfor kanten. Et rundt legeme måles etter sitt eget omriss, ikke etter boksen rundt det, så en sylinder som er nesten like bred som platen får fortsatt plass.

## Når noe ikke får plass

Et legeme som stikker ut over kanten på utskriftsplaten, blir markert. En melding forteller deg hvilke sider som stikker utenfor og med hvor mye. Det samme gjelder hvis delen er **for høy**: høyden regnes fra det laveste legemet, akkurat slik sliceren setter modellen ned på platen.

![Boksen er bredere enn utskriftsplaten til Bambu Lab A1 mini. Meldingen nederst sier hvor mye.](shot:printer-overhang)

Varslet hindrer deg ikke i å jobbe videre. Det er et tips slik at du ikke oppdager først i sliceren at delen er for stor. En del som er for stor kan ofte deles opp: kutt den i to med {{ui:editor.tool.split}} og skriv ut begge halvdelene hver for seg.

Knappen {{ui:status.bedOverhangMove}} i meldingen legger objektene som stikker ut over siden, tilbake på platen, utenom alt annet; [[Ctrl+Z]] angrer.

Hvis du parkerer deler ved siden av platen med vilje, klikker du på det lille krysset i meldingen. Da forsvinner varslet for akkurat disse legemene. Hvis ett av dem får plass igjen og du flytter det ut senere, eller et annet legeme stikker utenfor, kommer meldingen tilbake. Skjulte legemer teller aldri med, så det fungerer også å skjule delene du har parkert.

## Legge delen riktig

Hvordan en del ligger på platen, avgjør både styrken og utseendet. To verktøy i området {{ui:editor.group.arrange}} hjelper deg med dette:

- {{ui:editor.tool.layFlat}}: klikk på en flate, så legges delen med den siden ned. Den beste utskriftsretningen med ett klikk.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): setter delen på arbeidsplanet når den svever et sted i luften.

Noen tommelfingerregler for retningen:

- Store, flate flater ned. De fester best.
- Legg lange deler som skal tåle belastning slik at lagene ikke går vinkelrett på belastningen. Lagene er den svakeste retningen.
- Unngå overheng som er brattere enn 45°, eller legg til støtte i sliceren.

## Finne overheng

I menyen ved siden av øyet ({{ui:editor.visibilityOptions}}) slår **Vis overheng** på overhengene. Hver flate som peker brattere nedover enn 45°, blir da skravert rødt og hvitt – det er der skriveren ville trengt støtte. Det som hviler på platen, forblir uten skravering. Dermed ser du allerede mens du designer om en kule, en bue eller et vannrett hull kan skrives ut uten støtte; det [dråpeformede hullet](chapter:threads-and-mechanics) er laget for akkurat dette. Drei delen eller legg den på en annen flate med {{ui:editor.tool.layFlat}}, så følger skraveringen med umiddelbart.

Hvor bratt skriveren din klarer, stiller du inn i innstillingene under {{ui:workspace.appearance}}: fra 30° (forsiktig) til 70° (for skrivere med god kjøling av utskriften). En flate som ligger inni et annet legeme eller hviler på ett, kan fortsatt være skravert, men den teller ikke med i tallene under visningen eller i utskriftskontrollen: den skrives ut som innsiden av det legemet.

## Støtteribber for en skråstilt del

En del som skrives ut på skrå på én kant, for eksempel i 45°, trenger ofte ingen støtte: flatene er bratte nok. Men den står på en tynn kant og kan velte. Verktøyet {{ui:supportRib.title}} holder den oppe: en tynn ribbe står under den nedre flaten med en liten avstand på en oval fot, og bittesmå broer holder delen fast til den. Drei delen opp på kanten først, og la den stå på platen.

![En plate skrevet ut stående i 45°, holdt oppe av en støtteribbe under den nedre flaten.](shot:support-rib)

1. Velg delen og klikk på {{ui:supportRib.title}} i gruppen {{ui:editor.section.splitShape}} i verktøybåndet, høyreklikk på delen, eller finn verktøyet med [[Ctrl]]+[[K]].
2. Klikk på den nedre flaten der ribben skal stå. Flaten må peke nedover, helle mellom 15° og 75° og nå ned til platen; ribben går rett nedover langs flaten fra punktet der du klikker. Hvis bunnkanten på delen er avrundet eller faset, kan flaten slutte opptil 3 mm over platen: klikk da på den plane flaten over avrundingen.
3. Still inn {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} og {{ui:supportRib.firstLayer}} slik de er i sliceren din. Ribben har en tykkelse på to linjer fra dysen, og avstanden til delen er en halv linje; hver bro er én linje bred og nøyaktig ett lag høy og ligger på et lag i utskriften, slik at sliceren skriver den ut som én tynn linje som knekkes rent av. {{ui:supportRib.height}} angir hvor langt opp langs flaten ribben når (halvveis til å begynne med), og {{ui:supportRib.bridgeSpacing}} hvor langt det er mellom broene, i hele lag.
4. Under {{ui:supportRib.more}} kan tykkelsen, avstanden til delen, brobredden og fottykkelsen stilles inn for hånd (inntil da følger de dysen og lagene), og det samme gjelder fotbredden og avrundingene der ribben møter foten og på toppen av ribben. Når {{ui:supportRib.bridgeGap}} er over 0, går ikke broene lenger inn i delen, men stopper så langt foran den, målt i laget: da skriver sliceren ut hver bro som en egen bane, som holder delen ved at linjen klemmes litt ut, og løsner uten merke (en halv linje, 0,2 mm for en 0,4 mm dyse, er et godt utgangspunkt). Gjør {{ui:supportRib.gap}} større samtidig, slik at broene fortsatt krysser en del av mellomrommet.
5. Knappen {{ui:supportRib.apply}} legger til ribben. Med {{ui:supportRib.bundle}} (på til å begynne med) blir ribbe og del buntet sammen: de flytter seg samlet og sendes til sliceren som to legemer side om side, koblet sammen av broene under utskriften.

Ribben er et trekantnett: for å endre den må du slette den og lage den på nytt. Hver bruk lager én ribbe; for å velge en annen flate før du lager den, klikker du på {{ui:supportRib.repick}}, og for å lage flere ribber åpner du verktøyet på nytt eller gjentar ribben med {{ui:editor.tool.array}}. Ribben må ikke støte borti delen noe sted, og delen må stå på platen – ellers forteller vinduet hvorfor. Innstillingene dine lagres i denne nettleseren til neste ribbe.

Verktøyene {{ui:clearance.title}} og {{ui:printCheck.title}} kjenner til ribben: at broene når inn i delen, og at ribben og broene er tynne og ligger ett lag høyt over mellomrommet, er meningen og blir ikke rapportert. En ribbe laget med layerling 1.148.0 har ikke denne merkingen ennå; lag den på nytt, så hopper kontrollene over den.

## Veggtykkelse, klaring og faser

- Vegger bør være minst to ekstruderingslinjer brede, altså 0,8 mm med en 0,4 mm dyse. Solide deler trenger 1,2 til 2 mm.
- Der to deler skal passe inn i hverandre, trenger du klaring: vanligvis 0,2 til 0,4 mm, avhengig av skriveren. Lag et lite testpar før du skriver ut den store delen.
- Mange legger en liten fas på den nederste kanten som hviler på platen. Det hindrer at det første laget flyter ut («elefantfot»).

## Skriverens spillerom: pasningstesten

Alle skrivere skriver ut hull litt mindre og pinner litt tykkere enn de er tegnet, hver med sitt eget avvik, så klaringen to utskrevne deler trenger er først en gjetning. Mål den én gang i stedet. I innstillingene under {{ui:workspace.workplane}} legger knappen {{ui:workspace.fitTestMake}} en pasningstest på platen: en plate på 60 × 20 × 4 mm med sju hull for én 5 mm pinne, hvert tegnet som 5 mm pluss to ganger 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 eller 0,40 mm, med verdien i opphøyd skrift ved siden av, samt selve pinnen på 5 mm som står ved siden av platen med en liten fas på toppen. Den består av vanlige former, så den skrives ut sammen med resten av platen uten støtte.

![{{ui:fitTest.name}}](shot:tool-fit-test)

På en skriver der utskriftsplaten beveger seg frem og tilbake, kan den høye, tynne pinnen vingle løs eller bli bølgete nederst, enten du bruker brem (brim) eller ikke. Kryss av for {{ui:workspace.fitTestBase}} før du lager pasningstesten: da står pinnen på en liten 10 mm plate som holder seg fast i utskriftsplaten. Den berører ikke veggen i fordypningen på platen, men hviler på en liten knast i bunnen av den; når den er skrevet ut, bøyer du pinnen frem og tilbake, så knekker den løs.

Skriv den ut slik den ligger, og trykk deretter pinnen, med den fasede enden først, inn i hullene fra det trangeste og utover. **Det trangeste hullet pinnen fortsatt kan dreies i,** gir skriverens spillerom. Skriv inn tallet under {{ui:workspace.printerPlay}}, eller klikk på det blant verdiene under feltet. Spillerommet gjelder per side, i millimeter, og nettleseren tar vare på det for alle design; et tomt felt betyr at det ikke er målt.
Har du flere skrivere, velger du først den du skriver ut på under {{ui:workspace.printer}}: hver skriver lagrer sitt eget spillerom, og alt nytt som legges til tar utgangspunkt i spillerommet til skriveren designet er stilt inn på. En skriver uten eget spillerom bruker det spillerommet som ble angitt uten at noen skriver var valgt.

Fra da av starter nye verktøy og former med dette spillerommet i stedet for den innebygde verdien: {{ui:lid.gap}} og {{ui:lid.hingePinPlay}} i verktøyet {{ui:editor.tool.lid}}, klaringen til en ny {{ui:shape.dovetail}}, en ny {{ui:shape.profileBar}}, et nytt {{ui:shape.snapFit}}, et nytt {{ui:shape.bearing}}, et nytt {{ui:shape.egg}}, et nytt {{ui:shape.foldingHandle}}, en ny {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} og en ny {{ui:shape.energyChain}} samt til {{ui:prop.uChannelLid}} på en U-kanal, {{ui:prop.clearance}} for en ny mutter eller et nytt gjenget hull – det dobbelte av spillerommet, siden det er rommet tvers over hele diameteren – og {{ui:clearance.threshold}} i {{ui:editor.tool.clearance}}. Det samme gjelder {{ui:split.connectorClearance}} for alle koblinger i verktøyet {{ui:editor.tool.split}}. {{ui:jigsaw.play}} i verktøyet {{ui:editor.tool.jigsaw}} starter også derfra. Det samme gjelder {{ui:adapter.joinGap}} i {{ui:editor.tool.adapter}} og {{ui:lightLetters.clearance}} i {{ui:shape.lightLetters}}. {{ui:cutOut.clearance}} i {{ui:editor.tool.hollow}} med veggene {{ui:shell.direction.outward}} starter også derfra. Så lenge et slikt felt fortsatt har denne verdien, forteller merknaden {{ui:printerPlay.fromFitTest}} ved siden av hvor tallet kommer fra. Et hengsel som skrives ut ferdig sammensatt (print in place) og leddene i verktøyet {{ui:editor.tool.flexi}} beholder sine 0,4 mm: når de skrives ut i ett stykke, må spaltene også holdes åpne mellom lagene, og det måler ikke en pinne som skrives ut for seg. Plass til å presse inn en magnet (unntatt magnetene i {{ui:editor.tool.split}}) eller en Gridfinity-kile, og plass til en kjøpt kontakt eller et kretskort, beholder også sine egne verdier. Legemer som allerede er i et design, endres aldri, og det gjør heller ikke et design du åpner.

## Kontrollere størrelsen på papir

En del som skal passe til noe – en vifte, et kretskort, et mønster med skruehull – kontrollerer du raskt på papir før du skriver den ut i 3D. Et ark papir tar bare sekunder; en prøveutskrift koster tid og filament, og hvis et mål ikke stemmer, må den skrives ut på nytt.

1. Velg delen, klikk på {{ui:editor.export}} og velg formatet **2D**, deretter PDF.
2. Under {{ui:export.drawing.paper}} velger du papiret du har i skriveren: A4, A3, US Letter eller US Tabloid. En større tegning fordeles over flere sider av dette formatet.
3. Skriv ut i 100 % eller «faktisk størrelse», aldri «tilpass til side».
4. Mål ett hovedmål på arket med en linjal. Når det stemmer med tallet ved siden av, er utskriften i virkelig størrelse: legg den ekte delen oppå den.

Det papiret ikke kan vise, er hvordan 3D-skriveren din avviker: plasten krymper litt, og hull blir trangere. Det viser pasningstesten lenger opp. Mer om tegningen står i [Filer, lagring og deling](chapter:files-and-saving).

## Kontrollere utskriften

Verktøyet {{ui:editor.tool.printCheck}}, ved siden av {{ui:editor.tool.clearance}} i {{ui:editor.group.print}}, ser på de valgte objektene, eller på alle synlige objekter når ingenting er valgt, og forteller i ett vindu hva som ville gått galt ved utskrift. Hver av de fem linjene er grønn når den ikke fant noe, og oransje med hva og hvor når den gjorde det:

- **{{ui:printCheck.thin.title}}**: steder som er tynnere enn to linjer fra dysen – 0,8 mm med en 0,4 mm dyse. Sliceren utelater en slik vegg eller skriver den ut som én svak linje. Velg dysen din under {{ui:printCheck.nozzle}} øverst i vinduet (0,2 til 0,8 med ett klikk, enhver annen verdi i feltet). De tynne stedene farges røde med et lyst rutenett på legemene, og linjen oppgir det tynneste stedet og hvor stor overflate som er for tynn. Steder mindre enn 1 mm² og skarpe kanter, for eksempel kanten på en kile, utelates.
- **{{ui:printCheck.floating.title}}**: et legeme, eller en atskilt del av et legeme, som verken berører platen eller en annen del (innenfor 0,05 mm). Den ville blitt skrevet ut i løse luften. En del som hviler på en del som står på platen, er i orden. En del som ligger helt under arbeidsplanet, står også her: Ingenting av den blir skrevet ut.
- **{{ui:printCheck.contact.title}}**: en del på platen der det første laget er svært lite i forhold til høyden, for eksempel en kule eller en kjegle på spissen. Den kan løsne mens den skrives ut. Kontrollen varsler under 0,5 mm² kontaktflate, målt 0,1 mm over platen, per millimeter høyde: en kule ligger alltid under dette, mens en kube på 10 mm har 10.
- **{{ui:printCheck.overhang.title}}**: de samme tallene som **Vis overheng**, med vinkelen som er stilt inn der.
- **{{ui:printCheck.openMesh.title}}**: et importert nett med åpne kanter, eller kanter som deles av tre eller flere flater. På et slikt nett må sliceren gjette hva som er innsiden.
  Der åpningene er små eller små flate glipper, lukker {{ui:printCheck.openMesh.closeHoles}} dem i ett angretrinn og kontrollerer at nettet er lukket; store åpninger forblir åpne.

![Et brett der høyre vegg bare er 0,6 mm tykk: Utskriftskontroll maler den rød og oppgir den i vinduet.](shot:print-check)

Knappen {{ui:printCheck.show}} på en linje tar kameraet dit; den velger de svevende delene, de som står på for liten flate og de åpne nettene, og for overheng slår den på **Vis overheng**. Så lenge et funn er synlig, står det {{ui:printCheck.hide}} på knappen, og et klikk skjuler funnet igjen, så du kan se på ett funn alene. De tynne veggene er synlige fra starten. Når vinduet lukkes, er **Vis overheng** på eller av som før (hvis du bytter for hånd i mellomtiden, forblir det slik). Legemer som overlapper hverandre, kontrolleres sammenslått, slik sliceren slår dem sammen. Hvis du endrer designet mens vinduet er åpent, viser vinduet {{ui:printCheck.stale}}; klikk der eller på {{ui:printCheck.checkAgain}}. [[Esc]] lukker vinduet. Ingenting i designet endres. En KI kjører den samme kontrollen med `layerling_check_print`. Vinduet bare kontrollerer, det skriver ikke ut og lagrer ingenting: for å skrive ut eksporterer du designet til sliceren din med {{ui:editor.export}} i {{ui:editor.group.file}}. Knappen {{ui:printCheck.openExport}} i vinduet lukker kontrollen og åpner eksporten.

### Utskriftsanalyse og lagvisning

Verktøyet {{ui:editor.tool.layerCheck}}, ved siden av {{ui:editor.tool.printCheck}}, går ett skritt videre: det deler de valgte objektene (eller alle synlige) inn i lagene skriveren din legger ut, og sammenligner hvert lag med laget under, alt i én omgang. Du trenger ikke å bla gjennom lag for å finne et problem: vinduet lister opp **funnene**, med problemer (rødt) først, deretter tips (gult), nedenfra og opp. Hver linje forteller hvor og hvor alvorlig det er, for eksempel «Lag 83–97 (16,6–19,4 mm): Overheng 62°, 1,4 cm²», og hva som hjelper. Lag etter hverandre med det samme problemet på samme sted blir til ett funn.

![Utskriftsanalysen av en kule.](shot:layer-view)

Før verktøyet ser på lagene, kontrollerer det helheten: en del som stikker ned i utskriftsplaten ({{ui:finding.kind.inBed}}; lag under arbeidsplanet telles ikke med), en del som svever over den, et nett som ikke er lukket, og en del som er større enn skriveren som er valgt i innstillingene. Deretter, lag for lag: {{ui:finding.kind.unsupported}} (et sted som begynner uten noe under seg, for eksempel armene på en T), {{ui:finding.kind.overhang}} (et tips fra 45°, et problem fra 60° fra loddlinjen), {{ui:finding.kind.bridge}} (et tips fra et spenn på 10 mm), {{ui:finding.kind.thinWall}} (under to linjer fra dysen), {{ui:finding.kind.smallIsland}} (et atskilt område under 2 mm² som fortsetter i 2 mm eller mer) og {{ui:finding.kind.adhesion}}. Øverst velger du {{ui:layerCheck.layerHeight}} og {{ui:layerCheck.nozzle}}; grensene ligger under {{ui:layerCheck.advanced}}. Steder under 0,05 mm², som en spiss eller det siste laget, vurderes ikke. Kontrollen kjører i bakgrunnen med en fremdriftslinje; knappen {{ui:layerCheck.stop}} stopper den med det samme.

Klikk på et funn: **lagvisningen** åpnes på det første laget funnet gjelder, kameraet flytter seg til stedet, stedet farges rødt eller gult på laget, og lagene under forblir synlige. Glidebryteren står loddrett ved siden av et profilbilde av tverrsnittet over høyden; merker langs siden viser hvor det finnes funn, og et klikk på et merke hopper dit. På glidebryteren flytter [[↑]], [[↓]], [[←]] og [[→]] ett lag, [[Page Up]] og [[Page Down]] ti, [[Home]] og [[End]] går til endene, [[Mellomrom]] spiller av, [[N]] går til neste funn og [[Shift+N]] til det forrige. Valget {{ui:layerCheck.view.mode}} viser {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} eller {{ui:layerCheck.view.mode.range}}; de kommende lagene kan vises som en svak skygge. Der layerling har et verktøy for funnet, åpnes det med en knapp: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} eller {{ui:finding.action.supportRib}}. Etter en endring merkes listen som utdatert inntil du klikker på {{ui:layerCheck.checkAgain}}. Når du lukker vinduet, går kameraet tilbake dit det var. Dette er ingen forhåndsvisning fra en slicer: støtte, fyllgrad og utskriftstid kommer fra sliceren din.

## Når du er klar

Velg {{ui:editor.export}} og deretter **STL** eller **3MF**. STL er det enkleste formatet. 3MF tar vare på navnene og fargene til hvert enkelt legeme og er derfor praktisk når du skriver ut i flere farger. Eksportvinduet beregner også hvor mange gram og meter filament delen vil bruke med vegger og fyll (og viser vekten som massiv rett under). Mer står i [Filer og lagring](chapter:files-and-saving).
