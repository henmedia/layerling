---
title: Plassere og justere former
summary: Formbiblioteket, mål med tall og håndtak, farge, rotasjon, koning og vridning.
---

Hver del i layerling starter med en form. Av dem bygger du alt annet: former utfyller hverandre, skjærer hverandre ut eller slås sammen til en ny form.

## Legge til en form

Klikk på {{ui:editor.addShape}} i verktøybåndet. Formbiblioteket åpnes.

![Formbiblioteket. Hvert lille bilde gjengis ut fra formens faktiske geometri.](shot:shape-menu)

Biblioteket er én samlet liste i avsnitt, fra {{ui:library.section.basic}} til {{ui:library.section.bricksAdapter}}, hvert med antallet former i seg. Et klikk på navnet til et avsnitt folder det sammen, og nettleseren husker hva du foldet sammen; første gang er alle åpne. Øverst inneholder {{ui:library.recent}} de fire siste formene du la inn. Søkefeltet finner en form på navnet og på andre ord for den, på engelsk og tysk også: «USB» finner {{ui:shape.port}}. Mens du skriver, vises bare avsnittene med treff; et tomt felt henter tilbake de sammenfoldede avsnittene dine slik de var. {{ui:myShapes.title}} øverst tar bare én linje til du lagrer en form der. {{ui:library.foldAll}} under søkefeltet folder alle avsnitt sammen på én gang og blir til {{ui:library.openAll}}; med {{ui:library.chooseSections}} krysser du av for hvilke avsnitt biblioteket i det hele tatt viser, for de du aldri bruker. Et skjult avsnitt blir værende i søket, så formene i det er fortsatt lette å finne, og linjen nederst sier hvor mange som er skjult, og henter fram valget igjen. Former merket som favoritter vises også under {{ui:library.favorites}} rett etter {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} og {{ui:library.favorites}} kan også foldes sammen og skjules i {{ui:library.chooseSections}}, og når du folder {{ui:myShapes.title}} sammen for hånd, skjules også knappene. En utskrivbar oversikt over alle former med plass til notater finner du under [Alle former på ett sted](#alle-former-pa-ett-sted).

Biblioteket lukker seg etter hver form du velger. Du kan flytte det i tittellinjen, slik at du kan legge det et sted der det ikke dekker punktet du sikter mot, for eksempel over egenskapspanelet; et dobbeltklikk på tittellinjen setter det tilbake under knappen sin, og nettleseren husker hvor du satte det. Tegnestiften i tittellinjen holder biblioteket åpent mens du setter inn flere former etter hverandre. Du kan dra i venstre, høyre og nedre kant og de to nedre hjørnene for å endre størrelsen, så bred og høy som skjermen tillater; nettleseren husker størrelsen også, og et dobbeltklikk på en kant tilbakestiller den. Drar du biblioteket smalt, utelater det navnene og viser bare bildene; navnet dukker opp når du peker på en form.

Velg en form. Den henger nå på musepekeren og lander der du klikker. Flytter du den over et legeme, legger den seg ned på flaten under pekeren, også skrå flater, slik som Cruise i Tinkercad; over den tomme platen lander den på arbeidsplanet. [[Esc]] avbryter plasseringen. Et verktøy som venter på et klikk, som målebåndet, vinkelhaken, et notat, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} eller kantverktøyene, slås av når du velger en form, slik at klikket plasserer formen. Omvendt legges formen ned igjen hvis du slår på et av disse verktøyene. Vil du heller at formen skal dukke opp midt på platen, kan du slå av plassering med klikk i innstillingene (området {{ui:workspace.controls}}, bryteren {{ui:workspace.cruise}}).

På en flate fester formen seg til midten av flaten når pekeren nærmer seg den, på samme måte som et hjørne eller en kant fester seg; hold inne [[Alt]] for å sette den ned hvor som helst. Drar du den fra biblioteket og slipper den på en flate i stedet, lander den alltid midt på flaten, eller der du slipper hvis du holder inne [[Alt]]. Midten av et hull fanger den på samme måte.

Dette tilbyr biblioteket:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (tre til tjuefire sider), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (siden bøyer seg innover til en trompet som en pseudosfære eller utover til en kuppel; du stiller den inn med {{ui:prop.curvedConeTop}} og {{ui:prop.curvedConeBend}}, og den kan hules ut og avrundes som ethvert eksakt legeme), {{ui:shape.pyramid}} (med tre til tjuefire sider, altså også tresidet), {{ui:shape.trapezohedron}} (3 til 24 sider med dobbelt så mange flate drageflater; standard er 5 som en tisidet terning, og med 3 sider og en høyde på omtrent 1,0607 ganger bredden blir det en kube som står på hjørnet; {{ui:prop.trapezohedronTopFlat}} og {{ui:prop.trapezohedronBottomFlat}} skjærer én eller begge spisser flatt av for diamant- eller edelstensformer), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (en kuppel som smalner inn til en avrundet spiss, der høyden avtar med kvadratet av avstanden fra aksen), {{ui:shape.head}} (et glatt hode- eller hjelmemne uten ansikt, visir og øyehull, som du kan bygge en cosplay-hjelm eller en utstillingsdukke av; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} og {{ui:prop.headTop}} former det fra et egg via en klokke til et rett rør, det er så langt som du gjør det, og det kan hules ut, forskyves og brukes til å skjære med som ethvert eksakt legeme), {{ui:shape.egg}} (et massivt egg eller med {{ui:prop.eggParts}} to hule halvdeler til å fylle med godteri, som skrus, stikkes eller klikkes sammen og står side ved side, klare for utskrift; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} og {{ui:prop.eggHole}} former det videre; {{ui:eggParts.crack}} og {{ui:eggParts.broken}} gir det en takkete sprekk, som et spor rundt eller som to skall), {{ui:shape.torus}}, {{ui:shape.sector}} og {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** {{ui:shape.loft}} fra ett omriss til et annet, for eksempel fra firkantet til rundt, {{ui:shape.tube}}, {{ui:shape.bentTube}}, bygd av opptil tolv rette stykker med bøyer imellom, {{ui:shape.vase}}, {{ui:vase.purposePot}} og {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** {{ui:shape.counterbore}} og {{ui:shape.countersink}} til skruehoder, {{ui:shape.teardrop}} til vannrette hull og {{ui:shape.port}} til USB-, HDMI-, DisplayPort- og RJ45-kontakter. {{ui:threadInsert.title}} og {{ui:magnetPocket.title}} skjærer hullene sine direkte inn i legemet du har valgt; de dras ikke inn i designet. Med {{ui:shape.keyhole}} henger en del på en spiker eller skrue i veggen.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (gjengestang, skrue, mutter og gjenget hull), {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} under en senkeskrue, {{ui:shape.turningKnob}} (stjerne-, vinge-, peker- eller rillet grep for kjøpt bolt, mutter, innsats eller aksel), {{ui:shape.hinge}} som skrives ut ferdig montert, {{ui:shape.foldingHandle}} (et bærehåndtak som brettes flatt, skrevet ut ferdig montert), {{ui:shape.dovetail}} og {{ui:shape.pipeClamp}}. Mer i [Gjenger og mekanikk](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** {{ui:shape.screwBoss}} for gjengeinnsatser og selvgjengende skruer, {{ui:shape.snapFit}} med motparten sin, {{ui:shape.latch}} og {{ui:shape.rib}} eller forsterkningskile. Mer i [Gjenger og mekanikk](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}} og {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} er en NEMA 17-motor i virkelig størrelse, til å bygge et feste eller et kabinett rundt. {{ui:shape.linearRail}} er en MGN9- eller MGN12-skinne i virkelig størrelse med vognen sin.
- **{{ui:library.section.systems}}:** bokser og bunnplater med {{ui:shape.gridfinity}}, {{ui:shape.toolInsert}}, {{ui:shape.sbcBoard}}, en enkortsdatamaskin i virkelig størrelse å bygge et kabinett rundt, {{ui:shape.fan}}, radialvifter og aksialvifter der skruehull og luftåpninger kan nå gjennom en vegg, {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}} og {{ui:shape.marbleTrack}} med rette deler, kurver og spiraler.
- **{{ui:library.section.wallSystem}}:** {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} og {{ui:shape.skadisBoard}} for hullplater med spor på 5 × 15 mm i et rutenett på 40 mm, pluss {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} og {{ui:shape.skadisSnapPeg}}, samt {{ui:shape.frenchCleat}} og {{ui:shape.shelfConnector}} til en hvilken som helst vegg. Mer i [Gjenger og mekanikk](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, også langs en sirkelbue eller din egen kurve, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}} og {{ui:shape.qrCode}}. Mer i [Tekst](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.knurl}} for grep, {{ui:shape.patties}}, en plate med mønster til sjablonger og stempler, og {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}} viser et foto når lyset skinner gjennom, og {{ui:shape.lithophaneStand}} holder den oppreist.
- **{{ui:library.section.helpers}}:** {{ui:shape.ruler}}, som bare er et måleverktøy og aldri kommer med i en eksport.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (i ni stiler for vinduer, dører, tak og skilt), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} og {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** byggeklosser med de vanlige knottene i alle størrelser: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, skråklosser, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} samt store og mini-klosser.

Du får en trekant på to måter: {{ui:shape.polygon}} med tre sider er en likebeint trekant, Tinkercads «Roof», og {{ui:shape.wedge}} er en rettvinklet trekant. Begge er ekte trekantede prismer. For å lage et trekantet hull kopierer du formen, gjør kopien mindre, merker den som et hull og justerer den med {{ui:editor.tool.centerOnWorkplane}} eller {{ui:editor.tool.align}}. {{ui:editor.tool.align}} sentrerer et tresidet {{ui:shape.polygon}} på sitt eget geometriske sentrum i stedet for den omsluttende boksen, mens {{ui:editor.tool.centerOnWorkplane}} og {{ui:shape.wedge}} bruker den omsluttende boksen, den minste boksen som omslutter formen, slik at et halvert kvadrat fortsatt teller som et helt kvadrat. Kommandosøket ([[Ctrl]]+[[K]]) finner også begge formene under «triangle», og polygonet under «roof». Egenskapene til kilen viser også {{ui:prop.wedgeAngle}}, vinkelen skråflaten danner mot platen. Skriv inn en vinkel, så endrer høyden seg til å passe ved samme bredde, noe som er praktisk når du vil sette et flatearbeidsplan i en bestemt vinkel.

Formen {{ui:shape.cove}} er en list for et innvendig hjørne: to flate sider ligger mot veggene, og siden mellom dem er hul. Når {{ui:prop.width}} og {{ui:prop.height}} er like, er hulingen en kvartsirkel som går mykt over i begge veggene, slik en avrundet innvendig kant gjør; {{ui:prop.coveRadius}} gjør den flatere. Uten videre justering løper hulingen ut i ingenting i begge ender; {{ui:prop.coveLand}} skjærer de to tynne endene rett av, slik at de kan skrives ut og en avrunding har en kant å ta tak i. Den ligger langs lengden sin slik som {{ui:shape.wedge}} og er et eksakt legeme, så faser, avrundinger og STEP-eksport fungerer på den.

{{ui:shape.roof}} i biblioteket er det samme polygonet med tre sider, lagt inn allerede liggende på en flat side som et tak, med spissen oppover. Håndtaket øverst endrer høyden på trekanten mens grunnflaten blir liggende på platen, mens håndtakene nederst endrer bredden og lengden. De tre sidene forblir slik de er; vil du ha et annet antall sider, bruker du {{ui:shape.polygon}}.

På {{ui:shape.pyramid}} følger {{ui:prop.length}} og {{ui:prop.width}} med når du endrer {{ui:prop.sides}}, så en grunnflate med like lange sider forblir likesidet: med tre sider og 20 mm bredde er hver side av trekanten 20 mm lang. Spissen eller toppflaten står over midten av grunnflaten. En pyramide med et oddetall sider fra et eldre design beholder utseendet til du endrer {{ui:prop.sides}} én gang.

{{ui:shape.slot}} kan være smalere i den ene enden enn i den andre, for eksempel til et deksel over en reim mellom to reimskiver. Under {{ui:inspector.properties}} angir du {{ui:prop.slotSmallEnd}}; den store enden er like bred som kapselen, og sidene går rett fra den ene buen til den andre. {{ui:prop.slotCentreDistance}} er avstanden mellom sentrene til de to buene, altså hvor langt fra hverandre reimskivene sitter. Endrer du den lille enden, beholdes senteravstanden mens kapselen blir lengre eller kortere. Den avsmalnende kapselen forblir også et eksakt legeme, både for avrundinger og STEP.

{{ui:shape.sector}} er en skive som du skjærer tilbake med innstillingen {{ui:prop.sectorAngle}} (1 til 360°) som en klokkeviser, fra klokken tolv og med klokken. {{ui:prop.innerDiameter}} gjør den om til en ring eller et ringsegment (ved 0 forblir delen massiv), og {{ui:prop.sectorEndRadius}} runder de to endene opptil en halvsirkel: det gir et buet langhull, for eksempel til skjermfester og andre deler som dreies og klemmes fast. Slår du av {{ui:prop.sectorRound}}, blir sirklene til mangekanter med det antallet {{ui:prop.sides}} du stiller inn (3 til 64, et hjørne klokken tolv), for eksempel et stykke av en sekskant. Diameteren og høyden stiller du inn som på sylinderen. Rammen forblir hele sirkelen, så formen dreier rundt midten av sirkelen.

{{ui:shape.cylinder}} kan skjæres tilbake på samme måte: under 360° lar {{ui:prop.cylinderAngle}} et stykke stå igjen som av en kake, fra klokken tolv med klokka. Innstillinger som ikke virker på et stykke, som sidene, er da skjult. Stykket forblir et eksakt legeme.

{{ui:prop.boxFrame}} gjør {{ui:shape.box}} til en åpen ramme i ett steg: bare stengene langs de tolv kantene blir igjen. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} og {{ui:prop.boxFrameZ}} bestemmer åpningen, som går gjennom i alle tre retninger; det som er igjen av bredde, lengde og høyde, blir stengene, først 2 mm tykke. En boks med helling, innsnevring eller avsmalning kan ikke være en ramme, så bryteren er grå der. Rammen forblir et eksakt legeme for avrundinger og STEP. En åpning på 0 utelater kuttene som trenger den: med {{ui:prop.boxFrameZ}} på 0 blir boksen et firkantrør. En {{ui:shape.roundedBox}} kan også være en ramme: hjørneavrundingen runder av rammens loddrette ytterkanter, avrundingen av topp og bunn ytterkantene rundt topp og bunn, og hver åpning holder minst så stor avstand til sidene, toppen og bunnen. I tillegg til hjørneprikken stiller en prikk foran avrundingen av toppkantene; på en vanlig {{ui:shape.box}} gjør det første draget den til en {{ui:shape.roundedBox}}. I egenskapene til en vanlig {{ui:shape.box}} gjør {{ui:prop.cornerFillet}} og {{ui:prop.topBottomFillet}} det samme som de to prikkene, med et tall. Hjørnene i alle tre åpningene, på alle seks sider, avrundes samtidig: som de utvendige hjørnene så lenge {{ui:prop.boxFrameInnerLinked}} er på; slått av runder {{ui:prop.boxFrameInnerRadius}} dem for seg, hver åpning opptil halvparten av sin smaleste side. Med {{ui:prop.boxFrameInnerEach}} får hver åpning sin egen glidebryter: topp og bunn, foran og bak, venstre og høyre.

{{ui:shape.polygon}} har glidebryteren {{ui:prop.cornerFillet}} under {{ui:prop.sides}} og et drapunkt på modellen, akkurat som {{ui:shape.roundedBox}}. Én radius gjelder for hvert hjørne, uansett antall sider. Den oppgis i millimeter, så et strukket polygon beholder runde hjørner; den største verdien er der naboavrundingene møtes, og 0 gir det vanlige polygonet.

Bryteren {{ui:prop.polygonFlat}} dreier polygonet en halv side, slik at en flat side vender fremover i stedet for et hjørne. Lengde og bredde måles over rammen rundt polygonet: en åttekant berører vanligvis rammen med fire hjørner, slik at begge målene går fra hjørne til hjørne; med bryteren på berører den rammen med fire flate sider, og begge målene går fra flate til flate, altså nøkkelvidden. En sekskant får da de flate sidene foran og bak i stedet for til venstre og høyre. Når du slår bryteren om, forblir selve legemet som det er, og de to tallene følger etter.

## Alle former på ett sted

Alle formene i biblioteket fordelt på seksjoner, hver med bilde og navn. Knappen over oversikten skriver den ut for seg selv eller lagrer den som PDF; på utskriften er det en linje under hver form til egne notater.

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.box}} | En rektangulær kloss for vegger, plater og kabinetter. Slå på {{ui:prop.boxFrame}} for en åpen ramme av tolv stenger, eller rund av kantene med {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | En kloss der side-, topp- og bunnkanter allerede er avrundet. Bruk {{ui:prop.cornerFillet}} og {{ui:prop.topBottomFillet}} for mykere kanter, eller slå på {{ui:prop.boxFrame}} for en avrundet ramme. |
| {{ui:shape.cylinder}} | En rund søyle, skive eller plugg. Senk {{ui:prop.cylinderAngle}} under 360° for å skjære ut et kakestykke. |
| {{ui:shape.shapedCylinder}} | En sylinder der topp og bunn buler utover som kupler eller buer innover som skåler eller linser. {{ui:prop.shapedOpening}} gjør den om til en ring. |
| {{ui:shape.slot}} | En avrundet stang eller et langhull med halvsirkelformede ender, også praktisk til remdeksler. {{ui:prop.slotSmallEnd}} gjør den ene enden smalere mens {{ui:prop.slotCentreDistance}} beholdes. |
| {{ui:shape.ellipse}} | En oval søyle eller skive der lengde og bredde kan stilles inn hver for seg. |
| {{ui:shape.polygon}} | En likesidet søyle med 3 til 24 sider for trekanter, sekskantede mutterlommer og mangekanter. {{ui:prop.polygonFlat}} dreier en flat side fremover. |
| {{ui:shape.wedge}} | En rettvinklet kile for ramper, støtter og skrå fester. Skriv inn en {{ui:prop.wedgeAngle}}, så tilpasser høyden seg automatisk ved samme bredde. |
| {{ui:shape.cove}} | En hul buet list som runder av et innvendig hjørne der to vegger møtes. {{ui:prop.coveLand}} flater ut de tynne kantene slik at de printer pent. |
| {{ui:shape.profileBar}} | En bjelke med I-, T-, U-, C-, Z-, L-, DIN-skinne-, sporprofil- eller sporinnsats-tverrsnitt, valgt under {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | En hel kule for knotter, kuleledd og runde topper. |
| {{ui:shape.cone}} | En spiss eller flat-toppet kjegle for trakter, føtter og dyser. Hold {{ui:prop.topRadius}} på 0 for en skarp spiss, eller øk den for en flat topp. |
| {{ui:shape.curvedCone}} | En kjegle der veggen buer innover som en trompet eller utover som en kuppel, formet med {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | En pyramide med 3 til 24 sider der grunnflaten forblir likesidet når du endrer {{ui:prop.sides}}. Øk {{ui:prop.topWidth}} over 0 for en flat topp. |
| {{ui:shape.trapezohedron}} | En form med 6 til 48 rombeformede flater for edelstener eller terninger, som starter som en tisidet terning. {{ui:prop.trapezohedronTopFlat}} og {{ui:prop.trapezohedronBottomFlat}} kutter spissene flate. |
| {{ui:shape.gemstone}} | En pyntestein i rund-, smaragd-, princess-, pære-, marquise- eller cabochonsliping. Slå på {{ui:prop.gemFlatBack}} for å gjøre bunnen flat til liming og støttefri printing. |
| {{ui:shape.roof}} | Et saltak som ligger flatt på grunnflaten. Dra i det øverste håndtaket for å endre mønehøyden mens basen blir på byggeplaten. |
| {{ui:shape.roundRoof}} | En liggende halvsylinder på den flate siden for buer, tunneler og avrundede lokk. |
| {{ui:shape.halfSphere}} | En kuppel på flat base for føtter, knapper og runde hetter. |
| {{ui:shape.paraboloid}} | En glatt kuppel som smalner av mot en avrundet spiss, nyttig for reflektorer, nesekjegler og føtter. |
| {{ui:shape.head}} | En glatt hode- og hjelmform uten ansiktstrekk for cosplay-hjelmer eller stativer. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} og {{ui:prop.headTop}} former den fra egg til rør. |
| {{ui:shape.egg}} | Et massivt egg eller to hule printbare halvdeler som skrus, skyves, klikkes, hengsles eller sprekkes fra hverandre under {{ui:prop.eggParts}}. {{ui:prop.eggBase}} gjør at det står oppreist. |
| {{ui:shape.torus}} | En rund ring eller smultring for håndtak, pakninger og løkker. {{ui:prop.torusTube}} bestemmer hvor tykk ringen er, og {{ui:prop.torusHollow}} gjør den til et hult rør. |
| {{ui:shape.sector}} | Et flatt kakestykke, en ringbue eller et buet spor skåret ut med {{ui:prop.sectorAngle}}. Legg til {{ui:prop.innerDiameter}} for et ringsegment og {{ui:prop.sectorEndRadius}} for å runde endene. |
| {{ui:shape.arrow}} | En flat pil for å merke retning på knotter, lokk og kabinetter. Bytt {{ui:prop.arrowStyle}} mellom {{ui:arrow.straight}} og {{ui:arrow.curved}}, eller legg til {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.loft}} | En jevn overgang mellom to ulike omriss, som firkantet til rund for slangeadaptere. Angi {{ui:prop.loftWall}} for en hul kanal og {{ui:prop.loftSmooth}} for en S-kurve. |
| {{ui:shape.tube}} | Et rett hult rør eller hylse med rund, firkantet, sekskantet eller åttekantet profil. Skriv inn to av {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} og {{ui:prop.bentTubeWall}}, så følger den tredje. |
| {{ui:shape.bentTube}} | Et rør eller en U-kanal bygget av opptil tolv rette stykker og bend for føringer og kabler. En U-kanal kan også få et {{ui:prop.uChannelLid}}. |
| {{ui:shape.pipeFitting}} | Bend (15° til 90°), skjøtemuffe, T-rør eller Y-rør (30° til 60°) for avsug og slangeadaptere, med muffe ({{ui:pipeFitting.connection.socket}}) eller stuss ({{ui:pipeFitting.connection.spigot}}) i valgfri størrelse i hver ende. |
| {{ui:shape.vase}} | En beholder med eget omriss, ribber, vridning og overflatemønster for vaser og kurver. Slå på {{ui:prop.vaseVaseMode}} for å printe i én sammenhengende spiralvegg. |
| {{ui:vase.purposePot}} | En blomsterpotte med {{ui:prop.vaseDrainHoles}} i bunnen og valgfritt matchende {{ui:prop.vaseSaucer}}, innerpotte eller veggfeste. |
| {{ui:prop.vaseLamp}} | En støttefri lampeskjerm i kjegle-, klokke-, kuppel-, lanterne- eller trommelform med sokkelholder eller lampefot. {{ui:prop.vaseLampBulb}} sjekker om pæren din får plass inni. |

**{{ui:library.section.holes}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.counterbore}} | Et trinnvis {{ui:inspector.hole}} som senker en sylinderhodeskrue (DIN 912) under overflaten. Velg {{ui:prop.screwHoleSize}} eller slå på {{ui:prop.screwHoleSlot}} for justeringsmonn. |
| {{ui:shape.countersink}} | Et kjegleformet {{ui:inspector.hole}} som lar en senkeskrue (DIN 7991) ligge plant med overflaten. Slå på {{ui:prop.screwHoleBothSides}} for å senke en plate fra begge sider. |
| {{ui:shape.teardrop}} | Et vannrett skrue-{{ui:inspector.hole}} med en spiss 45° topp slik at liggende hull printer rent uten å sige eller trenge støtte. |
| {{ui:shape.port}} | En utsparing som {{ui:inspector.hole}} i paneler for USB, HDMI, DisplayPort, RJ45, lyd, panelknapper, XT60 eller D-Sub-plugger. Velg {{ui:prop.portPreset}} og legg til {{ui:prop.portClearance}} slik at pluggene passer i printede vegger. |
| {{ui:shape.keyhole}} | Et nøkkelhulls-{{ui:inspector.hole}} for baksiden av en del, slik at den glir over en veggskrue eller spiker og henger flatt. |
| {{ui:threadInsert.title}} | Skjærer et matchende blindhull for en innsmeltingshylse i messing rett inn i den valgte kroppen. Velg {{ui:threadInsert.size}} og klikk på en flate for å plassere det. |
| {{ui:magnetPocket.title}} | Skjærer en forsenket lomme med en mindre limbrønn under for en rund magnet rett inn i den valgte kroppen. Velg {{ui:magnetPocket.size}} og klikk på en flate for å plassere den. |

**{{ui:library.section.connections}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.thread}} | Lager en gjengestang, skrue, mutter eller innvendig gjenge som {{ui:inspector.hole}} i metriske, tomme-, rør- eller flaskemål under {{ui:inspector.threadRole}}. Legg til {{ui:prop.clearance}} så printede gjenger går lett. |
| {{ui:shape.washer}} | En flat rund skive etter ISO 7089 for å fordele skruetrykk eller lage avstand mellom deler, justert via {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | En buet pynteskive som gir en senkeskrue et pent sete på tre eller paneler, tilpasset med {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | En dreieknott for kjøpte bolter, muttere, innsatser eller akslinger. Velg ytterform under {{ui:prop.turningKnobGrip}} og lommen til festet under {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | Et print-på-plass hengsel med stift, uten stift, konisk, løftbart eller klikkbart, med valgfrie skruehull. {{ui:prop.hingeClearance}} holder det frittgående, og {{ui:prop.hingeAngle}} forhåndsviser hvordan det brettes. |
| {{ui:shape.foldingHandle}} | Et print-på-plass bærehåndtak som brettes flatt inntil en vegg eller inn i en forsenkning under {{ui:foldingHandle.mount}}. {{ui:foldingHandle.play}} styrer hvor lett hengslet løsner. |
| {{ui:shape.dovetail}} | En glidende svalehaleskjøt som låser to deler sammen langs én retning. Dupliser den som et {{ui:inspector.hole}} med {{ui:prop.dovetailClearance}} for å skjære ut det matchende sporet. |
| {{ui:shape.pipeClamp}} | En klemme som holder ett eller to rør eller kabler. Bytt {{ui:pipeClamp.parts}} mellom {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} og {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.screwBoss}} | Et rundt skruetårn med faset skruehull for innsmeltingsmuttere eller selvgjengende skruer i kabinetter. Velg {{ui:prop.screwBossFastener}} og legg til {{ui:prop.screwBossGussets}} for å støtte høye tårn. |
| {{ui:shape.snapFit}} | En fjærende klikkhake med matchende feste slik at lokk klikker igjen uten skruer. Velg {{ui:prop.snapFitPart}} for begge eller én halvdel, og bruk {{ui:prop.snapFitRetainAngle}} for fast eller åpnebar lås. |
| {{ui:shape.latch}} | En utvendig kasselås laget av to veggpinner og en klikkbøyle. Velg {{ui:prop.snapFitPart}} for begge sammen eller hver for seg, og tilpass lokksømmen med {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | En rett avstivningsribbe eller trekantet hjørnestøtte som styrker tynne vegger og bunner. Slå på {{ui:prop.ribFoot}} for en bredere fot mot vridning. |
| {{ui:shape.panelScale}} | Skalastreker og oppreiste tall for frontplater i stilen {{ui:panelScale.type.dial}} eller {{ui:panelScale.type.linear}} under {{ui:panelScale.type}}. Bytt til {{ui:inspector.hole}} for forsenkning og bruk {{ui:panelScale.addShaftHole}} eller {{ui:panelScale.addSliderSlot}} for matchende utsparing. |

**{{ui:library.section.mechanics}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.spring}} | En skrue-, bølge- eller urverksspiralfjær for printede deler som skal fjære, valgt under {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Bygger rett-, skrå-, pil-, kjegle-, innvendige-, tannstang-, snekke-, snekkehjul- og skralletannhjul under {{ui:inspector.gearType}}. Tannhjul som går i inngrep må ha samme {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | Plasserer en matchende snekke og et buet snekkehjul allerede innrettet i inngrep for kompakte vinkeldriv med høy utveksling. |
| {{ui:shape.hirth}} | En fortannet koblingsskive som låser sammen med en snudd kopi av seg selv i faste vinkler. Sett {{ui:prop.hirthProfile}} til {{ui:hirth.profileSaw}} for en enveisskralle. |
| {{ui:shape.pulley}} | En GT2-tannreimskive eller kileremskive med flenser, nav og aksel- eller lagerhull. Velg remtype under {{ui:prop.pulleyGroove}} og legg til et lagersete under {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | En trinse med rund rille og sideflenser for snorer, tau og kabler, eventuelt med {{ui:prop.pulleyBearing}}. |
| {{ui:shape.bearing}} | Et print-på-plass glidelager av to innestengte ringer som roterer uten støtte. Velg en {{ui:prop.bearingPreset}} som 608 og finjuster {{ui:prop.bearingClearance}} for din printer. |

**{{ui:library.section.machineParts}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.stepperMotor}} | En målfast NEMA 17-steppermotormal for å lage fester og kabinetter. Bytt den til et {{ui:inspector.hole}} med {{ui:stepperMotor.clearance}} og {{ui:stepperMotor.pilotReach}} for å skjære motoråpninger automatisk. |
| {{ui:shape.linearRail}} | En MGN9- eller MGN12-skinne i virkelig størrelse med vogn, til å konstruere skrivere og andre maskiner. Dra vognen langs skinnen, og gjør en av dem til {{ui:inspector.hole}}, så skjærer den ut plassen og skruehullene sine. |

**{{ui:library.section.systems}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.gridfinity}} | Modulære Gridfinity-bokser, brett og bunnplater på 42 mm-rutenettet, med skillevegger, etiketter, gripebuer og stablekanter, valgt under {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | Et skreddersydd verktøyinnlegg med lommer tegnet av fra et foto eller en SVG, klart for en skuff eller en {{ui:toolInsert.base.gridfinity}}-bunn. |
| {{ui:shape.sbcBoard}} | Målfaste maler for Raspberry Pi, ESP32, Arduino og lignende kort for å bygge kabinetter rundt. Som {{ui:inspector.hole}} med {{ui:sbcBoard.reach}} skjærer kontaktene rett gjennom kabinettveggen. |
| {{ui:shape.fan}} | Målfaste maler for radialvifter og aksialvifter (som 5015 eller 4010) for luftkanaler og fester. Sett som {{ui:inspector.hole}} med {{ui:fan.inletReach}} og {{ui:fan.outletReach}} for å skjære luft- og skrueåpninger. |
| {{ui:shape.vesaPlate}} | En flat monteringsplate med 75 × 75 mm eller 100 × 100 mm VESA-firehullsmønster for skjermer og mini-PC-er, valgt under {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | En print-på-plass kabelkjede kveilet i en spiral for bevegelige kabler, med valgfrie endestykker. Velg {{ui:energyChain.size}} og juster {{ui:energyChain.pinPlay}} så leddene beveger seg fritt. |
| {{ui:shape.marbleTrack}} | Rette, buede eller spiralformede banedeler for kulebaner og små lekebiler, med styrestifthull dimensjonert for filament. |

**{{ui:library.section.wallSystem}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.skadis}} | En hulltavle-krokplate for 5 × 15 mm-spor på et 40 mm-rutenett, slett eller med J-krok, dobbeltarm, gaffel, hylle eller pinner under {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} hindrer den i å løfte seg av. |
| {{ui:shape.skadisBin}} | En åpen hulltavlekasse med bakkroker, valgfri etikettholder, gripeuttak og skillevegger. Slå på {{ui:prop.skadisSnapLock}} så den holder seg på plass når du tar noe oppi. |
| {{ui:shape.skadisCup}} | En rund eller oval hulltavlekopp med bakkroker for penner, verktøy eller spraybokser. Sett {{ui:prop.skadisFloor}} til 0 for å gjøre den om til en åpen ringholder. |
| {{ui:shape.skadisBoard}} | En printbar hulltavle med 5 × 15 mm-spor på et 40 mm-rutenett, veggavstandsstykker og lettvektsmønstre. Bruk {{ui:prop.skadisSplit}} når tavlen er større enn printflaten din. |
| {{ui:shape.skadisRail}} | En bakplate med loddrette nøkkelhullspor på et 25 mm-rutenett som glir inn på runde eller åttekantede veggknagger, valgt under {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | En enkelt 20 mm rund veggknagg med forsenket skruehull som passer til {{ui:shape.skadisRail}}. Skru den fast i en vegg eller plate for å henge opp tilbehør. |
| {{ui:shape.skadisOpenGrid}} | En modulær openGrid-veggplate på et 28 mm-cellerutenett med lommer for kantsamlere. Velg {{ui:skadis.openGridFull}} eller {{ui:skadis.openGridLite}} under {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | En frontplan klemme som klikker inn i en 28 mm openGrid-celle slik at du kan gruppere din egen holder på den. Tilpass den til platen under {{ui:prop.skadisOpenGridType}} med {{ui:skadis.openGridSnapFull}} eller {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | En tosidig klemme som klikker inn i kantlommene på to tilstøtende openGrid-plater for å låse dem kant i kant. |
| {{ui:shape.skadisTClip}} | En kvartomdreinings-hulltavlelås som låser gjennom et {{ui:shape.skadisTClipSeat}} inn i et 5 × 15 mm-spor uten støtte. Velg {{ui:skadis.tClipStandard}} eller {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | Det nedsenkede setet som holder en {{ui:shape.skadisTClip}} på din egen del. Slå på {{ui:prop.tClipSeatHole}} og still inn {{ui:prop.tClipSeatWall}} så gruppering skjærer ut det runde monteringshullet automatisk. |
| {{ui:shape.skadisJoiner}} | En flat bakplate med tapper som bygger bro over skjøten bak to hulltavler så 40 mm-sporgitteret holder linjen. |
| {{ui:shape.skadisEdgeJoiner}} | En slank C-klemme som glir over ytterkanten der to hulltavler møtes uten å blokkere noen spor. |
| {{ui:shape.skadisSnapPeg}} | En enkelt hulltavlepinn med innebygd toppfjær som klikker inn i ett 5 × 15 mm-spor og blir sittende når du løfter av ting. |
| {{ui:shape.frenchCleat}} | Et par sammengripende skrå vegglister slik at tunge gjenstander henger trygt og kan løftes rett av. Velg begge listene eller én halvdel under {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | Et U-profilfeste som kobler tre- eller printede plater til en hylle som hjørne, T, kryss, rett eller 3D-hjørne under {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.text}} | 3D-tekst i innebygde eller dine egne skrifttyper. Slå på {{ui:prop.textCurved}} for en sirkelbue eller {{ui:prop.textPath}} for å legge tekst langs en fri kurve. |
| {{ui:shape.braille}} | Opphøyde følbare punktskrift-prikker i størrelse etter ISO 17049 for etiketter og skilt. Skriv inn teksten og velg oversettelsen under {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | Et ferdig nøkkelring- eller bagasjemerke med opphøyd tekst, kant og øye i printbare fargelag. Slå på {{ui:nameTag.flush}} for å printe alle farger flatt med forsiden ned. |
| {{ui:shape.iconTag}} | Et printbart skilt eller merke laget av ditt eget SVG-, PNG- eller JPG-ikon i fargelag, med valgfritt antall for å fylle en byggeplate. |
| {{ui:shape.qrCode}} | En 3D QR-kode for lenker, wifi-pålogging eller visittkort, klar for tofarget print. Velg bare kode, opphøyd eller gravert under {{ui:qrCode.style}}. |

**{{ui:library.section.decorative}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.star}} | En mangetakket stjerne til pynt, stempler og utsparinger. Endre {{ui:prop.starPoints}} og {{ui:prop.starInnerSize}} fra skarpe stråler til et kompakt emblem. |
| {{ui:shape.heart}} | Et 3D-hjerte til gaver, anheng og innlegg. {{ui:prop.heartTipFillet}} myker opp den skarpe bunnspissen, og {{ui:editor.tool.cookieCutter}} gjør det om til en kakeutstikker. |
| {{ui:shape.crescent}} | En halvmåne til smykker, anheng og innlegg. {{ui:prop.crescentThickness}} gjør buen tynn eller fyldig, og {{ui:prop.crescentTipFillet}} myker opp de to spissene. |
| {{ui:shape.knurl}} | En rund grepsylinder med rette, kryssede eller myke runde riller for knotter og verktøyhåndtak, valgt under {{ui:prop.knurlPattern}}. |
| {{ui:shape.patties}} | En plate fylt med gjentatte hull eller opphøyde figurer (bikube, rutenett, striper, hjerter) for sjablonger, gitter og stempler. Velg {{ui:prop.pattiesPattern}} og {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | En printbar ramme med fals, bakplate, stativ eller veggoppheng for bilder og litofaner. |
| {{ui:shape.lithophane}} | Et foto som en tynn plate som viser bildet når lyset skinner gjennom: flat, buet, som en rund lampe eller som en lanterne med fire sider. Med {{ui:lithophane.load}} bruker du ditt eget foto, og kortet viser med en gang hvordan det ser ut med lys bak. |
| {{ui:shape.lithophaneStand}} | En list med et spor til en flat litofani, eller en rund eller firkantet fot til en lampe, med plass til et LED-telys eller en E27- eller E14-sokkel. |

**{{ui:library.section.helpers}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:shape.ruler}} | En aktiv målelinjal som viser og endrer størrelsen på berørende former rett i visningen og aldri eksporteres. Still den oppreist for å måle høyder. |

**{{ui:library.section.architecture}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:archPart.cat.cottage}} | Engelske cottage-dører, blyinnfattede ruter med rombemønster, delte stalldører, buede takarker og steinskorsteiner til modellhus i vanlige modelltogskalaer. |
| {{ui:archPart.cat.klinker_stadthaus}} | Mursteins-byhusvinduer, vognporter, butikkfasader, mursteinsbuer og murkroner for modellanlegg. {{ui:archPart.addCutout}} legger automatisk til den matchende veggåpningen. |
| {{ui:archPart.cat.viktorianisch}} | Viktorianske tvillingbuevinduer, skyvevinduer, engelske butikkfasader, arkader og karnapper for historiske modellbygninger. |
| {{ui:archPart.cat.industrie}} | Støpejerns-fabrikkvinduer, fabrikkporter, skyvedører, sagtann-taklys og hule piper for industrimodeller. {{ui:archPart.addCutout}} legger til den matchende veggåpningen. |
| {{ui:archPart.cat.western}} | Gamle western-saloon svingdører, falske fasader, verandadører med takoverbygg og gavl-vinduer for westerndioramaer. |
| {{ui:archPart.cat.gotik}} | Gotiske spissbuevinduer med stavverk, tvillinglansetter, rosevinduer, gavlportaler, skyteskår og vannkastere for borger og kirker. |
| {{ui:archPart.cat.schilder}} | Historiske vertshusskilt, våpenskjold, galgeskilt og butikkskilt med din egen tekst. Slå på {{ui:archPart.textBothSides}} for hengeskilt. |
| {{ui:archPart.cat.klassisch}} | Klassiske europeiske buevinduer, vinduer med skodder eller blomsterkasser, runde okseøyer, fyllingsdører, låvedører og karnapper. {{ui:archPart.addCutout}} legger til den matchende veggåpningen. |
| {{ui:archPart.cat.dach}} | Saltaks-, trekant-, tønne- og pulttaksarker samt en hul skorstein som sitter rett på skrå tak. Tilpass takvinkelen med {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | Et komplett modellhustak i saltak-, valm-, halvvalm-, mansard- eller pulttaksstil under {{ui:houseRoof.type}}, laget for å printes flatt uten støtte. |
| {{ui:shape.corrugatedSheet}} | Bølgeblikkplater for tak og vegger i bølge-, trapes-, ribbe-, R-, Ag- eller båndtekkingsprofil under {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | En flat vindusramme med jevnt fordelte ruter målt i millimeter for modellbygninger. |
| {{ui:shape.cagedLadder}} | En stående fast stige for modellsiloer, tanker og industrivegger, med valgfri {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | En kort inngangstrapp til modellbygninger med repos øverst og valgfrie rekkverk, i massiv betong eller åpent tre under {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | Et industrielt gangdekke med rekkverk per kant og valgfrie stigeåpninger, i relieff eller åpen rist under {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | Delene til en antennemast som passer oppå hverandre: en gitterseksjon, en topp med hylse for et rør, en bunnplate og en topplate. |

**{{ui:library.section.bricks}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:brick.entry.plate}} | En flat 1-plate høy byggeklossplate (3,2 mm) med knotter oppå og griperør under for gulv og tynne lag. |
| {{ui:brick.entry.tile}} | En glatt 1-plate høy byggeklossflis uten toppknotter for ferdige gulv, topper og rene kanter. |
| {{ui:brick.entry.jumper}} | En flat forskyvningsplate der toppknottene sitter midt mellom rutenettpunktene slik at øvre klosser flytter seg en halv knott. |
| {{ui:brick.entry.corner}} | En L-formet hjørneplate som leder vegger og lister pent rundt 90°-hjørner. |
| {{ui:brick.entry.baseplate}} | En stor flat 16 × 16 knotter bunnplate med massiv underside som ligger stabilt på bordet. |
| {{ui:shape.brick}} | En standard 3-plate høy byggekloss (9,6 mm) på 8 mm-knottrutenettet. Juster {{ui:brick.play}} slik at printede klosser klemmer akkurat passe på din printer. |
| {{ui:brick.entry.slope}} | En klassisk 45° skråkloss med én rad toppknotter for skråtak og skrå kanter. |
| {{ui:brick.entry.slopeFlat}} | En slak skråkloss for lave tak, ramper og panser. |
| {{ui:brick.entry.slopeSteep}} | En høy 6-plate bratt skråkloss for spisse gavler, tårn og bratte vegger. |
| {{ui:brick.entry.slopeInverted}} | En omvendt skråkloss der skråflaten heller innover under for overheng, buer og skrog. |
| {{ui:brick.entry.ridge}} | En tosidig mønekloss som avslutter toppen der to takflater møtes. |
| {{ui:brick.entry.round}} | En sylindrisk 3-plate høy rund kloss for søyler, tårn og tanker. |
| {{ui:brick.entry.roundPlate}} | En tynn sirkulær 1-plate høy rund plate for lykter, knapper og runde lag. |
| {{ui:brick.entry.cone}} | En avsmalnende rund kjeglekloss med toppknott for spir, raketter, piper og neser. |
| {{ui:brick.entry.arch}} | En buekloss med buet åpning under for broer, porter og arkader. |
| {{ui:brick.entry.steps}} | En trappetrinn-kloss som stiger én knottrad om gangen bakover for miniatyrtrapper. |
| {{ui:brick.entry.gutter}} | En knottfri rennekloss med et spor langs toppen for takrenner, baner eller kabelføringer. |
| {{ui:brick.type.figure}} | En hel-støpt miniatyrfigur som står på to knotter med en nese som viser forsiden. Endre {{ui:brick.plates}} for å lage et barn eller en voksen. |
| {{ui:brick.type.movingFigure}} | En firedelt byggeklossfigur lagt flatt ut slik at hodet snur og armene svinger etter sammensetting. Juster {{ui:brick.play}} for strammere eller løsere klikkledd. |
| {{ui:brick.entry.pinHole}} | En bjelkekloss med vannrette runde pinnehull langs siden for akslinger og koblingspinner. |
| {{ui:brick.entry.large}} | En byggekloss i dobbel skala (16 mm knottavstand) for store, gripevennlige klosser og stødige byggverk. |
| {{ui:brick.entry.mini}} | En minibyggekloss i halv skala (4 mm knottavstand) for kompakte mikromodeller og fine detaljer. |

**{{ui:library.section.bricksBuild}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:brick.entry.window}} | En høy 4-knotter bred vindusramme (9 plater høy) som klikker rett inn i klossvegger. |
| {{ui:brick.entry.windowWide}} | En bred 6-knotter vindusramme (6 plater høy) for brede husfasader og butikkvinduer. |
| {{ui:brick.entry.door}} | En fullhøyde 4-knotter dørramme (18 plater høy) tilpasset slik at klossfigurer kan gå gjennom. |
| {{ui:brick.entry.fence}} | Et 4 knotter bredt gjerde med spiler (3 plater høyt) for rekkverk, hager og balkonger. |

**{{ui:library.section.bricksMotion}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:brick.entry.gear}} | Et lite 2-knotters tannhjul (16 tenner) med kryssakselhull som går i inngrep på knottrutenettet. Bruk {{ui:prop.boreRotation}} til å rette inn tennene på akselen. |
| {{ui:brick.entry.gearMedium}} | Et middels 3-knotters tannhjul (24 tenner) med kryssakselhull; to stykker går rent i inngrep 3 knotter fra hverandre. |
| {{ui:brick.entry.gearLarge}} | Et stort 5-knotters tannhjul (40 tenner) med kryssakselhull for langsomme, kraftige klossdriv. |
| {{ui:brick.entry.wheel}} | Et 3-knotters hjul med kryssakselhull for kjøretøy og trinser, formet for å printes flatt. |
| {{ui:brick.entry.axleHole}} | En 2 × 2-plate med et loddrett akselhull sentrert mellom fire knotter slik at aksler går rett ned gjennom. |

**{{ui:library.section.bricksHinge}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:brick.entry.hinge}} | En kompakt 1 × 2 hengselplate; print to, snu den ene og skyv en bit 1,75 mm filament gjennom som akselpinne. |
| {{ui:brick.entry.hingeWide}} | En bredere 2 × 4 hengselplate for tyngre luker, ramper og foldevegger, koblet med en pinne av 1,75 mm filament. |

**{{ui:library.section.bricksAdapter}}**

| Form | Hva den er til |
| --- | --- |
| {{ui:brick.type.studHoles}} | Et rutenett av knotthull-utsparinger til å gruppere med en flat underside slik at din egen form klikker på klosser. |
| {{ui:brick.type.undersideHole}} | Skjærer hele den hule undersiden med griperør fra en byggeklossplate inn i din egen form i ett trinn. |
| {{ui:brick.type.looseStuds}} | Et rutenett av løse knotter uten bunnplate til å plassere og gruppere på en flat overside slik at klosser klikker fast oppå. |

## Innstillingene til formen

Så snart en form er valgt, vises innstillingene til den på høyre side. Øverst står navnet; blyanten ved siden av ({{ui:outliner.rename}}) lar deg skrive inn et nytt. [[Enter]] beholder det, [[Esc]] avbryter, og et tomt navn henter tilbake formens standardnavn. Lenger til høyre låser hengelåsen formen mot utilsiktet flytting, og øyet skjuler den; en låst eller skjult form viser knappen sin fylt med oransje, slik at du ser tilstanden med ett blikk. Pilen helt til venstre folder innstillingene sammen til tittellinjen. Kortene nedenfor foldes ut og sammen med et klikk på tittelen ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} og kortene til de spesielle formene); layerling husker hvilke du lot stå åpne, til neste form og neste besøk.

Innstillingene sitter forankret langs høyre kant. Hvis de dekker over noe du vil se, kan du dra dem i tittellinjen slik at de flyter der du slipper dem; de blir der for neste form også. Slipp dem tilbake øverst til høyre, eller dobbeltklikk på tittellinjen, så forankres de igjen. Mens de flyter eller er foldet sammen, flytter festetrinnet seg fra bunnen av innstillingene til nederst til høyre på arbeidsplanet.

![Innstillingene til en sylinder: massiv eller hull, diameter og høyde som tall og som glidebryter.](shot:editor-overview)

- **{{ui:inspector.solid}} eller {{ui:inspector.hole}}:** En massiv form blir værende, et hull tar bort materiale. Et klikk på {{ui:inspector.solid}} åpner fargene; dine egne farger som du blander der, venter under {{ui:inspector.recentColors}} etterpå, de åtte siste. Mer i [Massive deler og hull](chapter:solids-and-holes). Tegnestiften i raden {{ui:inspector.keptColors}} tar vare på fargen du har valgt for godt: den står i sin egen rad, nyere farger skyver den aldri ut, og den samme nålen slipper den igjen; opptil 21 farger lagres i denne nettleseren.
- **{{ui:inspector.transparent}}:** Lar deg se gjennom legemet, for eksempel for å få øye på en form bak det.
- **{{ui:inspector.finish}}:** Nederst ved fargene, for utkast og visningsmodeller: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}} eller {{ui:finish.stone}}. Fargen forblir din, så grått metall ser ut som stål og gyllent metall som messing; tre tegner årringer langs lengden, stein en spettete struktur med årer. Nedenfor setter forhåndsvalg under {{ui:inspector.finishPresets}} som {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} eller {{ui:finishPreset.oak}} både utseendet og en passende farge med ett klikk. {{ui:finish.standard}} fjerner utseendet igjen. Dette gjelder bare visningen, slik som {{ui:inspector.transparent}}: utskriften, fargen i filen og enhver eksport forblir som de er.
- **{{ui:inspector.multicolor}}:** For en gruppe eller en bunt; [[Shift]]+[[M]] slår den av og på. Når den er på, vises hver del av gruppen i sin egen farge, også i en gruppe som er kuttet med hull til ett legeme (veggene som et hull etterlater, tar fargen til legemet de ble kuttet inn i). Der to deler av en gruppe ligger i flukt oppå hverandre, gir delen som står høyere i objektlisten farge til overlappen; i en bunt vises den minste delen der. Velger du en farge for gruppen, slås den av og farger hele gruppen; delene beholder sine egne farger under, så når du slår den på igjen, kommer de tilbake. En bunt starter med den slått på, og når den slås av, vises og eksporteres bunten i én farge. En gruppe av bare massive deler som du lager, starter med den slått av og vises som ett legeme; grupper som ble laget tidligere fortsetter å vise fargene til delene sine. Når du først slår den på for en gruppe, starter gruppene du lager etter det også med den på, til du slår den av for en gruppe igjen; nettleseren husker dette. I en 3MF-eksport beholder hver del fargen sin, slik at sliceren kan tilordne delene til ulike filamenter; OBJ lagrer fargene på punktene sine, så grensen mellom to farger blir litt grovere der. Under bryteren lister {{ui:inspector.partColors}} opp de massive delene i gruppen eller bunten (med flere enn 12 vises ingen liste; hull utelates, og en gruppe som er kuttet til ett nett har ingen), hver med en fargeprøve: ett valg farger om bare den delen uten å åpne gruppen, og utgjør ett angretrinn. Et {{ui:editor.tool.bundle}} i flere farger som du grupperer med importerte legemer eller med hull, beholder fargene: gruppen starter med bryteren på. Det gjør også en gruppe med et malt legeme i.
- **{{ui:inspector.properties}}:** Målene og alt annet som hører til denne formen. For en sylinder er det diameteren, høyden og antallet sider. For et rundt rør eller en ring finner du {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (for en foring på en aksel med kjent størrelse) og veggtykkelsen: to vilkårlige av dem gir den tredje, uansett hvilken rekkefølge du skriver dem inn i. Den du skrev inn sist blir stående og den tredje følger etter: vegg 1 mm og deretter ytre diameter 30 mm gir en indre diameter på 28 mm. Så lenge du ikke har skrevet inn noen av dem ennå, beholder den ytre diameteren boringen og endrer veggen, den indre diameteren beholder den ytre og endrer veggen, og en boring som er bredere enn røret får den ytre diameteren til å vokse med veggen. Lengden på røret er høyden. Et rør som ikke er rundt etter at du har dratt i en av sidene, har sidene Lengde og Bredde i stedet for den ene ytre diameteren; der beholdes veggen når du endrer bredden. Under {{ui:prop.bentTubeProfile}} og {{ui:prop.bentTubeInnerProfile}} tar et rett rør også {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} eller {{ui:bentTube.profileOctagon}} utvendig eller innvendig (målt over nøkkelvidde), eller {{ui:bentTube.innerNone}} for en massiv stang, akkurat som {{ui:shape.bentTube}}. Også der får et innvendig mål som er bredere enn røret, røret til å vokse med veggen. For et tannhjul står tennene her, for en fjær vindingene. En verdi du har flyttet bort fra standardverdien får en liten pil ved siden av navnet sitt: et klikk setter bare den verdien tilbake, uansett hva annet du har gjort siden, i motsetning til Angre. Et dobbeltklikk på en glidebryter gjør det samme, her og på glidebryterne i innstillingene for arbeidsområdet. Når du drar med musen, fester glidebryteren for en lengde seg til festetrinnet, slik at en høyde blir i hele millimeter (ikke når rutenettet er av, og ikke på korte glidebrytere); en innskrevet verdi og piltastene på glidebryteren forblir nøyaktige. Knappen {{ui:inspector.saveDefaults}} nederst gjør de gjeldende verdiene til startverdier for denne typen form (det samme som {{ui:workspace.shapeDefaults}} i innstillingene), og {{ui:inspector.resetDefaults}} går tilbake til programmets egne verdier. Med bryteren {{ui:prop.tubeBoreHole}} teller boringen som et hull så snart røret grupperes: da kutter den også veggen til det røret grupperes med, slik at to rør i et T-kryss åpner seg inn i hverandre. Et bøyd rør med åpning har den samme bryteren. For et rundt rør med rund åpning utvider {{ui:prop.bellEnd}} én eller begge ender til en skyvemuffe for et nytt rør med samme utvendige diameter, med {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (fra skriverens målte klaring) og en 45° stoppkjegle innvendig. Med muffen ned på byggeplaten trengs ingen støtter fordi den indre kjeglen er 45°, og muffe øverst skrives også fint ut; prøveskriv et kort stykke først, og husk at utskrevne skjøter ikke er garantert lufttette.
- **{{ui:inspector.makeEllipse}}:** Bare på en sylinder. En sylinder er alltid rund: den har én diameter, og hvert håndtak endrer begge sider samtidig. For en oval klikker du her, så blir den til formen {{ui:shape.ellipse}} – det samme legemet, der du så kan stille inn lengde og bredde hver for seg. En sylinder med fas, avrunding eller vegg, en som er viklet, skåret til et stykke eller gruppert, eller en som allerede er gjort om til et nett, kan ikke endres slik; velg {{ui:shape.ellipse}} fra starten til slike.
- **{{ui:inspector.taper}}:** Ulike størrelser øverst og nederst, for eksempel til en skråning eller en trakt. Med {{ui:inspector.keepProportions}} slått på endrer Lengde og Bredde i samme ende seg sammen i forholdet de har, slik at en kvadratisk topp forblir kvadratisk; topp og bunn forblir atskilt. I en gruppe gjelder verdiene for alle delene samlet; {{ui:group.edit}} viser verdiene til en enkelt del.
- **{{ui:inspector.twist}}:** Vrir toppen i forhold til bunnen eller forskyver den sidelengs. Det gir vridde søyler og skjeve tårn. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Lar toppen skråne nedover mot én ende. Innstillingen {{ui:prop.slopeSide}} velger enden, {{ui:prop.slopeEnd}} eller {{ui:prop.slopeAngle}} hvor lavt den går, og {{ui:prop.slopeCurve}} om toppen løper rett (0), buler oppover (over 0) eller henger ned (under 0). Den andre enden beholder høyden til legemet, med mindre {{ui:prop.slopeFrom}} er satt til {{ui:slope.from.middle}}: da faller begge endene jevnt nedover fra midten. {{ui:prop.sideDrop}} senker begge langsidene, mens midten beholder høyden sin. Når den er stilt inn, sitter en oransje prikk øverst på den lavere enden; dra den opp og ned som høyden. Det gir et tak der høyden faller langs lengden, en rampe eller en skråskåret rørende.
- **{{ui:inspector.narrow}}:** Sett ovenfra trekker denne inn begge langsidene jevnt mot én ende, slik at den enden blir stående i midten. Innstillingen {{ui:prop.narrowSide}} velger enden, {{ui:prop.narrowEnd}} bredden (0 gir en spiss), {{ui:prop.narrowStart}} hvor langs lengden avsmalningen begynner (0 % ved den brede enden, 50 % i midten), og {{ui:prop.slopeCurve}} om sidene går rett (0), buler ut som baugen på en båt (over 0) eller trekkes inn (under 0). Den oransje prikken sitter på siden av den smale enden og flyttes på tvers. Sammen med {{ui:inspector.slope}} lager den en baug eller en møne som skråner nedover og smalner inn samtidig.

![To bokser: oversiden av den blå skråner fremover, den oransje blir smalere mot begge ender.](shot:slope-and-narrow)

![En gruppe av en oransje kloss, en blå plugg og et hull, skåret ut til ett legeme. Med «Flerfarget» slått på forblir pluggen blå, klossen oransje, og veggene i hullet tar klossens farge.](shot:group-multicolor)

Koning og vridning virker på de fleste grunnformer. Spesialiserte former som tannhjul, gjenge, fjær, Gridfinity, hengsel, pyramide, bøyd rør, dråpeformet hull, portåpning, utskjæringene for skruehoder, vase, loft, navneskilt og linjal utelater dem: de har faste mål fra før eller, som pyramiden, allerede sin egen topp.

![En kjegle der toppradius og høyde er endret: en liten pil ved siden av hver tar verdien tilbake, og de to knappene nederst lagrer eller tilbakestiller standardverdiene til formen.](shot:property-reset)

Ved siden av navnet på en innstilling åpner en liten **i** ({{ui:inspector.showExplanation}}) forklaringen og lukker den igjen, så forklaringene ikke tar plass før du ber om dem. Når denne veiledningen snakker om linjen eller merknaden under en innstilling, er det denne forklaringen som menes. En Gridfinity-boks beholder størrelse, vegger, bunn og fingerspor øverst og folder resten sammen i grupper som åpnes på overskriften: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} og {{ui:gridfinity.sectionOverhang}}.

Knappen {{ui:inspector.saveDefaults}} tar vare på det du har endret på denne formen som startverdi for hver ny form av samme slag: målene, innstillingene for formen og fargen. Farg en sylinder grønn og trykk på knappen, så er hver sylinder du legger til heretter grønn; de andre formtypene beholder sine egne farger. {{ui:inspector.resetDefaults}} setter formtypen tilbake til det programmet starter med. De typene som har egne standardverdier, er merket i innstillingene under {{ui:workspace.shapeDefaults}}. Et nytt design som du starter fra startsiden, begynner også med dem; verdiene blir lagret i denne nettleseren.

En konisk eller skråstilt boks, sylinder, ellipse, et polygon, et rør eller en ring beholder sin eksakte form, og det samme gjør kapsel, stjerne, hjerte, halvmåne, sektor, bikube, vindusramme, svalehale, en avrundet boks uten avrundede topp- og bunnkanter, og en rett eller rund rifling (de fasede endene smalner inn med den): faser og avrundinger virker på den som på den vanlige formen, og STEP-eksporten skriver den ut. Det samme gjelder for en vridd form: tverrsnittet dreier seg eksakt mens det stiger, og sidene snor seg jevnt fra bunn til topp.

{{ui:inspector.slope}} tilbys på boks, avrundet boks, sylinder, ellipse, polygon, rør, ring, kile og rundt tak. Kilen og det runde taket ligger langs dybden sin, så de skråner bare fremover eller bakover. Det skråstilte legemet beholder sin eksakte form, så faser, avrundinger og STEP-eksport virker på det som på den vanlige formen; en skråning kombinert med koning, vridning eller helning, en skråning fra midten, senkede sider, et sylinderstykke, eller en avrundet boks der den lave enden gir for lite plass til topp- og bunnavrundingen, blir liggende på visningsnettet.

{{ui:inspector.narrow}} tilbys på de samme formene unntatt rør og ring, der veggen ville blitt tynnere på tvers enn på langs. En avsmalnet boks, og en kile eller et rundt tak som smalner inn, skråner eller begge deler, beholder sin eksakte form på samme måte. Foreløpig dekker bare visningsnettet resten: en avsmalnet sylinder, ellipse, polygon eller avrundet boks, samt en boks som skråner og smalner inn samtidig. Faser, avrundinger og STEP-eksport arbeider da på dette nettet i stedet for et eksakt legeme.

Å skrive inn tall er mer nøyaktig enn å dra. Alle tallfelt godtar et vanlig tall, for en lengde i millimeter. Bredde, lengde, høyde og diameter godtar også prosent: skriv «50 %» i en bredde på 40 mm, så får du 20 mm. De regner ut også: «15*3», «120-2*4» eller «(40+2)/2» gir 45, 112 og 21; x fungerer i stedet for *. En lengde kan også skrives eller limes inn med enheten: «25 mm», «2,5 cm», «5/8 in» eller «1 ft 2 in» regnes om til enheten i feltet, også inne i en utregning («1 in + 3 mm»); et tall uten enhet gjelder i enheten til feltet. Feltet husker utregningen, både i egenskapspanelet og i målboksene rundt det valgte legemet: klikker du inn i det igjen senere, står formelen der i stedet for tallet, så lenge verdien fortsatt stemmer med den, og du kan endre den på stedet, slik at «(140+2)/2» blir til «(40+6)/2». Drar du legemet i et håndtak eller skalerer det, passer ikke formelen lenger, så feltet viser bare tallet igjen. I et tallfelt du har klikket i, endrer musehjulet og tastene [[↑]] og [[↓]] verdien med ett trinn, med [[Shift]] et større trinn og med [[Alt]] et finere trinn. I et størrelses- eller posisjonsfelt går [[Shift]] i stedet i steg etter festerutenettet, og ti trinn når rutenettet er av. Det fungerer også uten å klikke inn i et felt: hold museknappen nede på navnet til en verdi, for eksempel «Bredde», og dra mot venstre eller høyre; verdien endrer seg mens du drar, med de samme tastene som for musehjulet. Under {{ui:workspace.measurement}} i innstillingene kan du også slå på {{ui:workspace.showFieldStepButtons}} for synlige −- og +-knapper ved tallfeltene i egenskapene og ved glidebryterne i verktøyvinduene (alltid vist i {{ui:workspace.simpleMode}}). Ett klikk endrer en lengde med 0,1 mm, og andre felt som vinkler eller antall med ett eget trinn. Hold knappen inne for å fortsette; én angring tar hele trykket tilbake. [[Shift]], [[Ctrl]] og [[Alt]] skalerer trinnet som piltastene.

### Velge farger

Et klikk på {{ui:inspector.solid}} i egenskapene til et legeme åpner fargekortet med overskriften {{ui:inspector.color}}. Øverst viser det hex-verdien til fargen legemet har nå. Klikk på den for å skrive inn eller lime inn en fargekode som #5EBDDB (5ebddb og den korte formen #5bd fungerer også) og trykk [[Enter]]: legemet får den fargen, og når flere legemer er valgt, får alle den. [[Esc]] beholder den gamle fargen. Nedenfor ligger de ferdige fargene i paletten; et klikk på en av dem farger legemet og lukker kortet. Peker du på et fargefelt i paletten eller blant lagrede eller nylige farger, forhåndsvises fargen på legemet i visningen uten å endre det før du klikker.

{{ui:inspector.custom}} åpner fargevelgeren i nettleseren din, for en farge du blander selv. Hva den tilbyr avhenger av nettleseren: i Chrome og Edge har den et fargefelt, en glidebryter for fargetonen, en pipette som henter en farge fra hvor som helst på skjermen, og verdien som HEX, RGB eller HSL, som du bytter mellom med pilene ved siden av. Fargen gjelder når du lukker velgeren eller klikker utenfor den.

En egen farge som du blander der, venter under {{ui:inspector.recentColors}} etterpå, de åtte siste. Tegnestiften i raden {{ui:inspector.keptColors}} tar vare på fargen du har valgt for godt: den står i sin egen rad, nyere farger skyver den aldri ut, og den samme nålen slipper den igjen; opptil 21 farger lagres i denne nettleseren. Nålen er for dine egne farger, fargene i paletten er der alltid. Når flere farger er valgt, eller med et hull, finnes det ingen enkelt farge å beholde.

Fargene for arbeidsområdet i innstillingene har sin egen enklere velger, med et fargefelt, en rad ferdige farger og et felt for hex-verdien; se [Innstillingene](chapter:view-and-workplane).

## Hvor rund er rund? Antall sider

Runde former som sylinder, kjegle, rør, ellipse eller boringene har bryteren {{ui:prop.sidesFollowSize}} og glidebryteren {{ui:prop.sides}} i egenskapene sine. {{ui:shape.torus}} har to glidebrytere: {{ui:prop.torusSides}} rundt ringen og {{ui:prop.torusSteps}} rundt røret. Også der følger de størrelsen til du selv tar over styringen, så en stor torus ikke viser fasetter. Grunnen er denne: for visningen og for STL, 3MF og OBJ tegner layerling en sirkel som et polygon med mange små sider. Jo flere sider, desto glattere blir den, og desto flere trekanter krever den.

![To sylindre: den oransje med bare 8 sider, den blå glatt, og glidebryteren Sider i innstillingene.](shot:side-count)

Innstillingen {{ui:prop.torusTube}} angir hvor tykt røret er sett ovenfra. Høyden bare klemmer sammen eller strekker røret, så en flat ring beholder hullet sitt; ved halvparten av den ytre størrelsen lukker hullet seg. Blir røret enda tykkere, er det bredere enn ringen: torusen forblir rund på utsiden og beholder en grop øverst og nederst der hullet var, og ved full ytre størrelse er den en kule. Når du drar i håndtakene, skaleres røret med. Bare en torus der røret er like tykt som torusen er høy, forblir et eksakt legeme for faser, avrundinger og STEP.

{{ui:prop.torusAngle}} (1 til 360°) beholder bare en del av røret: åpningen starter øverst og vokser like mye nedover på begge sider, så ved 180° er den nederste halvdelen igjen, flat på toppen. Bunnen blir alltid igjen, så torusen ligger på platen. {{ui:prop.torusRingAngle}} beholder bare en del av ringen, sett ovenfra fra klokken tolv med klokka, med flate ender; de to vinklene kan kombineres. {{ui:prop.torusHollow}} gjør røret hult som en badering, og veggen stilles med {{ui:prop.torusWall}} (først 1 mm; grå så lenge røret er massivt).

**Når antallet sider spiller en rolle**

- **Ved eksport til sliceren** (STL, 3MF, OBJ). En sylinder med få sider kommer frem dit som et polygon.
- **Når legemer og hull kombineres.** En boring skåret ut av et hull med få sider blir kantete i den ferdige delen. Det gjelder også skruehull.
- **I visningen.** Mange svært finkornede former gjør editoren tregere.

**Når det ikke spiller noen rolle**

- **For STEP-eksporten.** Den skriver den runde formen, ikke polygonet.
- **For faser og avrundinger** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}) så lenge formen forblir rund. Det er tilfellet når du ikke har satt noe sideantall, når antallet er minst standardverdien for formen, eller når polygonet avviker høyst {{value:EXACT_ROUND_TOLERANCE}} mm fra sirkelen. Standardverdien er {{value:ROUND_FROM_SIDES}} sider for sylinder, ellipse, rør og kjegle, {{value:ROUND_FROM_ROOF_SIDES}} for {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} trinn for {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} for {{ui:shape.halfSphere}} og {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} sider og {{value:ROUND_FROM_TORUS_STEPS}} trinn for {{ui:shape.torus}}, og verdien {{ui:prop.quality}} på {{value:ROUND_FROM_BENT_TUBE_QUALITY}} for et rundt {{ui:shape.bentTube}}.
- **For en gjenge, en fjær eller et skråfortannet eller pilfortannet tannhjul.** Kantverktøyet og STEP-eksporten bruker det eksakte legemet; innstillingen {{ui:prop.quality}} styrer bare hvor fint det tegnes.

**Når det spiller en rolle igjen**

- **For faser og avrundinger på en form med få sider.** Setter du sideantallet under standardverdien, bruker kantverktøyet formen slik den er tegnet: en sylinder med 6 sider forblir en sekskantstang, og avrundingen løper rundt de seks kantene. Slik kan du for eksempel lage en mutterlomme med avrundede hjørner. For en rund form lar du {{ui:prop.sidesFollowSize}} stå på.

**Slik bruker du det**

- **La {{ui:prop.sidesFollowSize}} stå på.** Da velger layerling antallet sider ut fra diameteren slik at polygonet avviker høyst {{value:ROUND_DEVIATION_TOLERANCE}} mm fra den ekte sirkelen, langt finere enn det en skriver løser opp. Små former får minst {{value:MIN_AUTOMATIC_SIDES}} sider, store får flere.
- **Færre sider** velger du når du bevisst vil ha et polygon (men det har du {{ui:shape.polygon}} til) eller når editoren blir treg med svært mange runde former.
- **Flere sider** trenger du nesten aldri. Bare på veldig store runde deler, når du ser kanter i STL-filen.
- **For deler du bare behandler med kanter eller sender videre som STEP,** spiller ikke antallet sider noen rolle.

## Jobbe med håndtakene

I tillegg til innstillingene finnes det håndtak på selve formen:

- **Hjørnene og kantene** gjør formen større eller mindre. Drar du et forbi den motsatte siden, fortsetter formen å vokse der, på den andre siden av den kanten. Håndtaket på toppflaten gjør det samme under bunnen. Hold inne [[Shift]] mens du drar i et hjørne for å skalere bredde, dybde og høyde samtidig og beholde proporsjonene; hold inne [[Alt]] for å skalere fra midten i stedet for det motsatte hjørnet. Uten tastatur, eller hvis du ikke vil holde inne en tast, slår du på {{ui:inspector.keepProportions}} øverst i egenskapene: da beholder hjørnene alltid proporsjonene, og når du skriver inn én av bredde, dybde eller høyde, skaleres de to andre med samme faktor. Innstillingen huskes. Med avkryssingen tar også håndtakene midt på sidene og det på toppflaten med seg de to andre målene.
- Er {{ui:inspector.growFromCenter}} slått på i egenskapene, blir midten av formen stående ved hver størrelsesendring, med glidere, musehjul, inntastede tall og håndtak, uten at du holder [[Alt]] nede. Innstillingen huskes.
- Den blå **pilen over** formen løfter eller senker den; med [[Alt]] holdt inne fra starten blir en kopi laget der du slipper, slik at du kan stable. Håndtaket **på toppflaten** endrer høyden. Det sitter også ett midt på undersiden: det flytter bunnen mens toppen blir stående. Der det ikke er plass til det, på en tynn kropp eller sett rett ovenfra, vises det ikke. Håndtakene som endrer ett mål har fargen til aksen sin, slik som de buede pilene har: midten av en side (bredde rød, dybde grønn) og toppen (høyde blå); hjørnene endrer to mål og forblir hvite.
- Den røde og den grønne **pilen øverst** flytter formen bare langs X eller bare langs Y. Formen følger da musen langs den linjen, selv når du ser på platen fra lav vinkel, der et fritt drag fyker langt av gårde. Den fester seg til andre former slik et drag gjør, og etterpå kan du klikke på den flyttede avstanden og skrive inn den nøyaktige verdien. Med [[Alt]] holdt inne fra starten flytter de en kopi mens formen blir stående der den er, akkurat som den blå pilen gjør; å holde inne [[Alt]] lar også kopien slippe fri fra festingen. Hvis de er i veien, slår du av {{ui:workspace.showSlideArrows}} i innstillingene.
- Zoomer du så langt inn at midten av oversiden er ute av bildet, blir disse to pilene og den blå med: De står samlet på den delen av formen du fortsatt ser, så du kan flytte den uten å zoome ut. Størrelseshåndtakene og pilene for å rotere blir på plassen sin.
- De **buede pilene** roterer den. Holder du inne [[Alt]] fra starten, blir formen stående som den er og en kopi roterer i stedet, slik at en stang og kopien dreid 90° danner et kryss.
- **Tallene** ved siden av formen viser målene. Et klikk på et tall åpner et felt der du skriver inn tallet du ønsker. Med [[Enter]] vokser formen fra kanten motsatt av tallet, slik som når du drar; med [[Alt]]+[[Enter]] vokser den rundt midten sin, så en form som var justert mot en annen forblir justert. Med {{ui:inspector.keepProportions}} krysset av i egenskapene, eller med [[Shift]]+[[Enter]], følger de to andre målene med samme faktor. Uten [[Alt]] blir undersiden der den er, og høyden vokser oppover; med [[Alt]]+[[Enter]] forblir midten på samme sted opp og ned også, så en form som ligger på siden, for eksempel et hull på tvers av et rør, forblir sentrert. Feltene i egenskapene til høyre beholder midten sidelengs uten noen tast, og med [[Alt]]+[[Enter]] opp og ned også. Har du nettopp brukt et størrelseshåndtak eller et av tallene på selve formen, blir den motsatte siden stående her også. Der også gjør [[Shift]]+[[Enter]] at de to andre målene følger med. Diameteren til en rund form som ligger på siden, som en sylinder, et rør, en kjegle eller en ellipse, vokser i disse feltene rundt sin akse uten en tast. Ligger den på platen, blir den der. [[Tab]] beholder tallet og åpner det neste (bredde, dybde, høyde); [[Shift]]+[[Tab]] går bakover. I et felt i egenskapene du har klikket på, endrer musehjulet verdien også: én enhet per knepp, ti ganger så mye med [[Shift]] (i et størrelses- eller posisjonsfelt går det etter festerutenettet), en tidel med [[Ctrl]] og en hundredel med [[Alt]]. Et felt du ikke har klikket på overlater hjulet til panelet, som ruller.
- Mens du holder et håndtak, gjør musehjulet formen litt større eller mindre i stedet for å zoome: 0,01 mm per hakk, 0,1 mm med [[Shift]]. En buet pil roterer 0,1° per hakk, og et legeme du drar, går et trinn videre i den retningen det beveger seg. Det hjulet har lagt til, blir værende til du slipper. Trinnene stilles inn under {{ui:workspace.measurement}} i innstillingene, det samme gjør et fast trinn for tallfelt med en lengde.
- Et **klikk på et hjørne** (uten å dra) åpner bredde og dybde samtidig. Skriv inn det første målet, trykk [[Tab]] for det andre og [[Enter]] for å bruke begge. [[Esc]] avbryter.
- Mens du peker på et håndtak eller et tall, drar i det eller skriver i det, får det tilhørende feltet i egenskapene til høyre en oransje ramme, slik at du kan se hvilken verdi du endrer. Hvis kortet med det feltet er foldet sammen, får overskriften rammen. Panelet ruller frem til feltet når du tar tak i håndtaket eller åpner tallet, og tastene blir værende hos formen. Et klikk (uten å dra) på håndtaket øverst, på en kant eller på en X- eller Y-pil setter markøren inn i det feltet med tallet markert: piltastene [[↑]] og [[↓]] endrer da verdien, med [[Shift]], [[Ctrl]] eller [[Alt]] i andre trinn slik som med musehjulet. [[Esc]] eller et klikk i visningen gir tastene tilbake til formen. Prikkene på et legeme for en avrunding, en skråning eller en innsnevring fører til feltene sine på samme måte.

![En valgt boks med håndtakene: hjørner og kanter, pilen over, de røde og grønne pilene øverst, de buede pilene og tallene ved siden av formen.](shot:handles)

Når en form er snudd i rette vinkler, for eksempel lagt på siden med {{ui:editor.tool.layFlat}}, får feltene i egenskapene navn etter retningen hvert mål nå går i: {{ui:prop.height}} er det som går oppover, {{ui:prop.width}} går langs X og {{ui:prop.length}} langs Y. Et felt med eget navn, som hodediameteren på en konisk senking, beholder det. Å skrive inn høyden på en liggende form endrer derfor det loddrette målet, og undersiden blir liggende på platen. Håndtakene på en form som ligger på siden på platen eller på et annet vannrett arbeidsplan står også rett opp: håndtaket på toppen trekker den oppover, og de nederst endrer målene som går langs arbeidsplanet, uansett hvilket av formens egne mål det er. En form som heller i en annen vinkel viser sine egne mål i feltene, og en merknad nedenfor sier fra om det. Under merknaden vises også den samlede størrelsen i rommet, slik at du kan lese av hvor høyt en skråstilt form faktisk står; det er bare til avlesning.

Håndtakene drar en form så stor som platen din, minst 220 mm bred og dyp. Skriver du inn et tall i egenskapene, kan du gå forbi det, og en form som er gjort så stor krymper ikke tilbake når du tar tak i den igjen. En egen øvre grense per form stiller du inn i innstillingene under {{ui:workspace.shapeDefaults}} med {{ui:workspace.customLimit}}.

## Flytte med tastaturet

Uten mus bruker du tastaturet: piltastene flytter utvalget med ett festetrinn (0,01 mm når rutenettet er av), med [[Shift]] med fem, eller med ti hvis du setter {{ui:workspace.gridMajorEvery}} til {{ui:workspace.gridMajorSteps|10}} i innstillingene under {{ui:workspace.workplane}}: så langt som til den neste mørkere linjen, som i Tinkercad. Med [[Alt]] flytter de det en femtedel av et trinn. De følger visningen: [[→]] flytter dit høyre er på skjermen, [[↑]] bort fra deg, selv etter at du har snudd platen. Skyver du en form ut av bildet, følger visningen etter. **[[Ctrl]]+[[↑]] og [[Ctrl]]+[[↓]] løfter og senker utvalget**, vinkelrett på arbeidsplanet (på grunnplaten er det rett opp og ned), uavhengig av visningen.

En dreid eller skråstilt form flytter seg langs rutenettet på denne måten. Hold inne [[J]] for å flytte den langs sine egne akser i stedet: piltastene følger da sidene dens, en skråstilt form går opp eller ned langs skråningen sin, og [[J]]+[[Ctrl]]+[[↑]] flytter den langs sin egen retning oppover. Trykk [[J]] før [[Ctrl]], for [[Ctrl]]+[[J]] åpner nedlastingene i nettleseren. [[J]] virker også mens du drar med musen, og for det røde, grønne og opp/ned-håndtaket, som dreier seg så snart du trykker på den. De rosa hjelpelinjene justerer da bare formen etter former som er dreid på samme måte og etter referansepunkter. En del der dreiningen er bakt inn i nettet, regnes som ikke dreid. Med {{ui:workspace.moveAlongShapeAxes}} i innstillingene under {{ui:workspace.controls}} er flytting langs formens egne akser det normale, og [[J]] flytter langs rutenettet. {{ui:workspace.showShapeWorkplaneWhileMoving}} viser et arbeidsplan som er rettet inn med formen under en slik flytting, bare som veiledning.

En rekke med trykk på piltastene er ett trinn i historikken: så lenge neste trykk følger innen halvannet sekund, tar Angre tilbake hele rekken, ikke ett trykk om gangen. [[R]] roterer med 45°, [[Shift]]+[[R]] med 22,5°. [[D]] slipper utvalget ned på arbeidsplanet.

Festetrinnet finner du nederst til høyre i editoren, og det kan endres når som helst.

## Kopiere og duplisere

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} og {{ui:editor.tool.duplicate}} ligger i verktøybåndet ({{ui:editor.group.clipboard}}). [[Ctrl]]+[[D]] dupliserer et utvalg. layerling husker hvordan du sist flyttet eller roterte kopien og bruker det samme på nytt ved neste duplisering. Det gir en rekke hull eller trinn på få tastetrykk. Det fungerer med flere deler på én gang også: dupliser et helt lag, løft kopien, og hvert nye [[Ctrl]]+[[D]] stabler neste lag i samme avstand. For jevne mønstre finnes også verktøyet Mønster, beskrevet i [Velge og arrangere](chapter:select-and-arrange). Endret du også størrelsen på kopien, vokser hver videre kopi med samme faktor igjen, slik som i Tinkercad. En form som du har gitt et eget navn, får en kopi som kalles opp etter den, «Holder (kopi)», deretter «Holder (kopi 2)» og så videre, slik at objektlisten holder seg oversiktlig; en form som bare har navnet layerling delte ut («Boks»), beholder det. Flytter og dreier du kopien samtidig, går hver ny kopi samme vei i forhold til sin egen dreining, så kopiene havner på en sirkel og ikke på en rett linje. Det samme gjelder en kopi som er dratt ut med [[Alt]]: hver ny [[Ctrl]]+[[D]] gjentar den flyttingen eller dreiingen.

> **Tips:** Hvis en form nekter å ta størrelsen du ønsker, skyldes det ofte grensene for nye former. Under {{ui:workspace.shapeDefaults}} i innstillingene bestemmer du hvordan hver form starter og hvor stor den kan bli.

## Egne former

En holder, et grep eller en grunnplate som du trenger om og om igjen, hører hjemme under {{ui:myShapes.title}}. De ligger øverst i formbiblioteket, over {{ui:library.section.basic}}, og foldes sammen med pilen sin.

1. Velg ett eller flere legemer, hull, grupper eller også en importert modell.
2. Åpne formbiblioteket og klikk på {{ui:myShapes.saveSelection}}. Skriv inn et navn og bekreft med {{ui:common.save}}.
3. I ethvert design setter et klikk på ruten inn formen, som enhver annen form. Du kan også dra ruten ut på arbeidsplanet; da lander den der du slipper. Formen henger deretter på pekeren, som enhver annen: den følger den, også over flatene på andre legemer, og et klikk setter den ned; [[Esc]] legger den bort.

Flere legemer kommer tilbake samlet, plassert slik de sto i forhold til hverandre, og kan fortsatt velges ett og ett. [Notater](chapter:measuring-and-notes) som var festet til de lagrede legemene, følger med og kommer tilbake lukket, festet til legemene som ble satt inn; frie notater og referansepunkter blir igjen i designet. Blyanten på en rute gir den nytt navn, søppelbøtten fjerner den etter å ha spurt. Former som allerede er satt inn i design forblir som de er.

{{ui:myShapes.title}} ligger lagret i denne nettleseren, atskilt fra designene, og er der igjen neste gang du starter. Knappen {{ui:dashboard.backupAll}} på startsiden tar sikkerhetskopi av dem sammen med designene, og å åpne sikkerhetskopien henter begge tilbake. Vil du bare ta med formene til en annen nettleser, lagrer {{ui:myShapes.backup}} (pilen som peker ned) dem som en ZIP-fil, og {{ui:myShapes.load}} (pilen som peker opp) henter dem inn igjen der. {{ui:myShapes.load}} tar også imot enkle `.lyl`-design; hvert design blir da til en form. Former som allerede finnes der med samme navn og i samme mappe, blir ikke lagt til to ganger.

Når du skriver i søket i formbiblioteket, finner det også dine egne former på navnet, inkludert dem inni mapper; de vises over bibliotekets egne treff. Knappen med pilen og bokstavene A til Z, ved siden av mappeknappen, ordner dine egne former etter navn i stedet for etter dagen de ble lagret; et nytt klikk bringer den gamle rekkefølgen tilbake, og nettleseren husker valget.

### Mapper

Mange egne former er lettere å holde orden på i mapper. {{ui:myShapes.newFolder}} (mappen med plusstegnet, ved siden av {{ui:myShapes.saveSelection}}) spør om et navn og oppretter en mappe øverst; mappen med plusstegnet på en mappe, {{ui:myShapes.newSubfolder}}, oppretter en inni den. Mapper går tre nivåer dypt: en mappe på tredje nivå rommer former, men ingen flere mapper. Mapper ligger over formene som ikke er i noen mappe, sortert etter navn, og åpnes og lukkes med pilen sin; tallet på en mappe teller formene i den og i mappene inni den. Når du lagrer, velger du mappen i listen ved siden av navnet; med {{ui:myShapes.noFolder}} blir formen stående øverst.

Mappen med pilen på en rute flytter den formen til en annen mappe, eller ut igjen med {{ui:myShapes.noFolder}}. Blyanten på en mappe gir den nytt navn, søppelbøtten sletter den etter å ha spurt, sammen med mappene og formene inni den. Selve mappen kan ikke flyttes: lag den nye der den hører hjemme, og flytt formene over. En sikkerhetskopi tar vare på mappene, og når du laster den inn, havner formene på samme sted igjen.

### Egne former på serveren

Når [det delte serverlageret](chapter:files-and-saving) er slått på, viser avsnittet to grupper: {{ui:myShapes.onServer}} og {{ui:myShapes.inBrowser}}. Når du lagrer, velger du hvor formen skal ligge; serveren er forhåndsvalgt fra start. Der ligger den i mappen `Custom shapes`, som en egen `.lyl`-fil med bilde, klar på enhver enhet som når serveren; mappene dens er mapper inni `Custom shapes`. Hver side har sine egne mapper, og en form kan flyttes mellom mappene på sin side. Skyen på en nettleserrute legger den formen på serveren; da lagres den ikke lenger dobbelt.

Mappen `Custom shapes` vises også på startsiden. Åpne en form der som et design, endre den, så lagres den automatisk som ethvert annet design på serveren; neste gang du setter den inn, brukes den nye versjonen. Serverlageret har ingen egen innlogging, så alle som når serveren ser de samme formene, med mindre en foranstilt pålogging gir hver bruker sin egen mappe (se [Offline og installasjon](chapter:offline-and-install)).

### Nytt design fra utvalg

= {{ui:dashboard.createDesign}} beholder det gjeldende designet lagret og åpner et nytt tomt; [[Shift]]- eller [[Ctrl]]-klikk med et utvalg tar de valgte delene med.

Skal valgte deler bli et eget design i stedet for en egen form, velger du {{ui:newFromSelection.command}} i høyreklikkmenyen, i tittellinjen på objektlisten eller i kommandosøket ([[Ctrl+K]]), eller holder [[Shift]] eller [[Ctrl]] og klikker på plussknappen i tittelraden eller i fokusmodus. Skriv inn et navn og bekreft: det nye designet inneholder bare disse legemene slik de står, med grupper, mapper, arbeidsområdeinnstillinger, rutenett og gjeldende visning, og starter med en ny historikk uten vedlegg, notater eller referansepunkter. To valg i vinduet avgjør hva som skjer videre: {{ui:newFromSelection.openRightAway}} lagrer det åpne designet og åpner det nye i samme fane (allerede avkrysset fra plussknappen), og {{ui:newFromSelection.removeFromCurrent}} fjerner de kopierte legemene fra det åpne designet i ett angretrinn etter at det nye designet er lagret. Med begge avslått forblir det åpne designet uendret, og det nye havner der nye design lagres.

## Vikle rundt en sylinder

Skal et mønster, en logo eller bokstaver sitte på en kopp, en boks eller et rør? Legg det først flatt på platen, for eksempel som en importert SVG eller som tekst, slik det skal se ut ovenfra. Vikle det deretter rundt en sylinder i innstillingene til formen under {{ui:inspector.wrapCylinder}}:

1. Åpne {{ui:inspector.wrapCylinder}} og skriv inn {{ui:inspector.wrapDiameter}} på sylinderveggen, for eksempel den utvendige diameteren på koppen din. Tiendedels millimeter fungerer også, for eksempel 63,5.
2. Klikk på {{ui:inspector.wrapApply}}. Det som gikk fra venstre mot høyre, løper nå rundt sylinderen, bakkanten blir toppen, og tykkelsen står ut fra veggen.
3. Velg den viklede formen og sylinderen og sentrer begge, fra venstre til høyre og forfra til bak. Midten av den viklede formen er sylinderens akse, så da sitter den rett på veggen.

Hvert legeme kan vikles, også en form fra biblioteket: for eksempel et rundt tak som skal sitte på veggen til et rundt tårn. Legg det på platen slik det skal se ut på veggen, med den runde toppen bakover.

For en gravering slår du på {{ui:inspector.wrapInward}}: da går tykkelsen inn i veggen. Gjør formen om til et hull, sentrer den og grupper den med sylinderen.

Er formen en høy, oppreist kropp og ikke en flat plate? Slå på {{ui:inspector.wrapStanding}}: Da forblir høyden høyden på veggen, fra venstre til høyre går fortsatt rundt sylinderen, og dybden blir til tykkelsen, så forsiden står ut av veggen. Uten den tar layerling kroppen som en flat plate, og høyden blir til tykkelsen.

Skal formen gå nøyaktig én gang rundt, som en ring eller et bånd? Slå på {{ui:inspector.wrapFullCircle}}: Da tar layerling diameteren fra formens lengde, og begge endene blir til én lukket ring. En diameter skrevet inn for hånd ville etterlate en hårfin sprekk der.

Flere former kan vikles sammen, for eksempel fargelagene i en litofani eller bokstavene på et skilt: velg alle og åpne {{ui:inspector.wrapCylinder}}. De går rundt én felles akse, og hver form beholder fargen, plassen og avstanden til veggen. Angre legger alle flatt igjen. En bunt må løses opp først.

![Et hjerte, en stjerne og en sekskant viklet sammen: de står side om side på veggen av én sylinder, hver form i sin egen farge.](shot:wrap-together)

Så lenge kortet er åpent, viser en gjennomsiktig blå sylinder diameteren og hvor formen kommer til å stå, bak formen. Den følger glideren og bryterne. Den er bare en hjelp for øyet og aldri en del av modellen.

En form som allerede er viklet, er et nett av det viklede og kan ikke vikles en gang til: angre viklingen, eller vikle den flate originalen en gang til med en annen diameter.

Resultatet er et nett slik som en importert modell. Formens egne innstillinger forsvinner med det, så still inn alt først og vikle til slutt. Angre legger formen flatt igjen; for en annen diameter angrer du først og vikler på nytt. Den kan ikke gå lenger enn én gang rundt sylinderen; i så fall oppgir layerling den minste diameteren som passer.

## En overflatestruktur

Riller, rifling, bikube eller nupper på et legeme, for bedre grep eller for utseendets skyld: åpne {{ui:inspector.surfaceTexture}} i formens innstillinger. Knappen {{ui:inspector.surfaceTexture}} i gruppen {{ui:editor.section.surface}} øverst gjør det samme: den åpner og lukker kortet for det valgte legemet og lyser mens kortet er åpent. I motsetning til de andre kortene holdes det ikke åpent: når du velger et annet legeme, eller ingen, lukker det seg igjen.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![To sylindere med overflatestruktur: bikube og rifling.](shot:surface-texture)

Kopier stablet i lag langs Z, som et gitter eller en stabel ringer, er ikke en overflatestruktur: {{ui:editor.tool.array}} lager dem med {{ui:array.layers}}.

1. Velg {{ui:inspector.surfacePattern}}, {{ui:inspector.surfaceSpacing}} og {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} bestemmer om strukturen går inn i legemet eller står ut fra det. For {{ui:surfaceTexture.bumps}} velger {{ui:inspector.surfaceBumpShape}} mellom {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} og {{ui:surfaceTexture.bumpFlat}}. Under {{ui:inspector.surfaceBumpGrid}} står de {{ui:surfaceTexture.bumpGridStaggered}}, med annenhver rad forskjøvet en halv avstand, eller i {{ui:surfaceTexture.bumpGridStraight}}. Listen viser mønstrene i grupper: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} og {{ui:inspector.surfacePatternGroupOwn}}.
2. Under {{ui:inspector.surfaceProjection}} velger du {{ui:surfaceTexture.cylinder}} for runde legemer som en kopp, en knott eller et håndtak. Mønsteret løper rundt {{ui:inspector.surfaceAxis}}, og avstanden rundes litt av slik at et helt antall riller eller celler går rundt: mønsteret lukker seg uten søm. {{ui:surfaceTexture.allRound}} passer til legemer som ikke er runde, og {{ui:surfaceTexture.flatProjection}} til et lokk eller en plate sett ovenfra. La den stå på {{ui:surfaceTexture.auto}}, så velger layerling for deg: {{ui:surfaceTexture.cylinder}} på runde legemer og på kantede som står oppreist, som en boks – mønsteret følger da omrisset og løper rundt kantene uten søm, mens et mønster som står ut bøyer seg rundt dem – og {{ui:surfaceTexture.allRound}} på andre kantede legemer. På en boks legges murstein, bindingsverk, steiner, kvadrater, trekanter, bark, trestruktur og sprekker også med {{ui:surfaceTexture.allRound}}. På en kule eller et annet legeme som er rundt hele veien rundt, presses et mønster rundt aksen sammen mot toppen og møtes der i en stjerne. For {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} og {{ui:surfaceTexture.topographic}} finnes derfor {{ui:surfaceTexture.even}}, som {{ui:surfaceTexture.auto}} allerede velger på en kule og lignende kuppelformede legemer: mønsteret fordeles jevnt over selve overflaten, like stort øverst som på midten. Med {{ui:inspector.surfaceTopFree}} på 0 når det helt til topps.
3. Klikk på {{ui:inspector.surfaceApply}}. Et stort legeme tar noen sekunder; du kan fortsette å jobbe i mellomtiden.

Kortet husker strukturen du laget sist: neste legeme starter med samme mønster og alle innstillingene til det, så ett klikk på {{ui:inspector.surfaceApply}} gir det samme struktur. Valgte flater, et tegnet område og hjelpelegemer hører til legemet de ble laget på og tas ikke med videre. Dette varer til editoren lukkes eller lastes inn på nytt; deretter starter kortet med de vanlige innstillingene igjen.

For å beholde en overflatestruktur for godt, for eksempel mursteinene du alltid bruker til bygninger i 1:87, still den inn i kortet og klikk under på {{ui:inspector.saveDefaults}}. Hvert legeme uten struktur starter da med det mønsteret og alle innstillingene, også i et nytt design og etter ny innlasting; den lagres i denne nettleseren. En struktur du lager innimellom går foran til editoren lukkes. {{ui:inspector.resetDefaults}} går tilbake til de vanlige innstillingene.

For å gi et legeme som allerede har en overflatestruktur strukturen til et annet, som med en formatpensel: velg legemet med strukturen du vil ha, klikk på {{ui:inspector.surfaceCopy}}, velg så det andre legemet og klikk på {{ui:inspector.surfacePaste}}. Strukturen lages straks på nytt med det kopierte mønsteret og alle innstillingene, på flatene eller i området der dets egen struktur var; andre strukturgrupper på det blir. Et legeme uten struktur trenger ikke innliming: det starter med den kopierte strukturen, og {{ui:inspector.surfaceApply}} lager den. Angre tar en innlimt struktur tilbake.

Raskere, uten kortet: velg legemet med teksturen du vil ha, og trykk [[Alt+C]], velg så ett eller flere andre legemer og trykk [[Alt+V]]. Hvert av dem får den kopierte teksturen: et legeme med tekstur beholder plassen til sin egen, et uten får den overalt. Begge finnes også i høyreklikkmenyen og i kommandosøket, der du kan legge dem på egne taster. Én angring tar tilbake hele innlimingen. [[Alt+X]] fjerner teksturen fra de valgte legemene igjen, slik **Fjern overflatestruktur** i kortet gjør; den står også i høyreklikkmenyen.

For å gi mønsteret bare til enkelte flater, for eksempel bare toppen av en boks, klikker du på {{ui:inspector.surfaceFacesPick}} og deretter på flatene i visningen: toppen, bunnen eller en side. En flate strekker seg opp til legemets skarpe kanter; på en sylinder er sideflaten én flate, og toppen og bunnen er én hver. Valgte flater lyser opp, et andre klikk tar én ut igjen, og {{ui:inspector.surfaceFacesClear}} gir mønsteret tilbake til hele legemet igjen. Når valget er gjort, får {{ui:inspector.surfaceFacesShow}} de valgte flatene i den viste strukturgruppen til å lyse opp igjen for kontroll, uten å endre dem, noe som hjelper når du har flere mønstre på ett legeme. Bare de valgte flatene får mønsteret; alle andre blir som de var og beholder få trekanter. På en topp eller bunn ligger mønsteret flatt; på en rund topp løper riller, tau og strikk i ringer rundt midten, som årringene i et tre. {{ui:inspector.surfaceFaceTurn}} dreier mønsteret på toppen og bunnen: ved 0° løper radene langs forkanten, ved 90° langs sidekanten. {{ui:inspector.surfaceCapStyle}} veksler riller, tau og strikk der mellom rader og ringer; på et kantet legeme følger ringene omrisset. {{ui:inspector.surfaceCapEdge}} bestemmer hva som skjer ved kanten mellom siden og en topp eller bunn med mønster: {{ui:surfaceTexture.edgeSharp}} lar begge slutte ved kanten. Med {{ui:surfaceTexture.edgeOver}} bøyer sidens mønster seg rundt kanten og dekker hele toppen: rader med tau, strikk og vannrette riller fortsetter som ringer, mens loddrette og skrå riller går som stråler nesten inn til midten. {{ui:surfaceTexture.edgeFold}} gjør det samme bare som en brem langs kanten; inni ligger toppens eget mønster slik {{ui:inspector.surfaceCapStyle}} stiller det inn. Også for de fleste av de andre mønstrene, der de løper rundt legemet, legger {{ui:surfaceTexture.edgeBead}} en bord rundt kanten – en snor, en avfellingsmaske eller en rund vulst. En skarp avrunding (liten radius) avslutter også en flate: på en kopp med avrundede kanter er utsiden, avrundingene, kanten, innsiden og bunnen hver sin flate, slik at et klikk på utsiden bare tar utsiden. En bred avrunding, omtrent en fjerdedel av legemet eller mer, hører til flaten, slik en kule er én flate. Med valgte flater teller ikke {{ui:inspector.surfaceOutside}} og {{ui:inspector.surfaceInside}}. Valgte flater lyser opp i blått; på et blått eller turkist legeme, som en import i sin første farge, lyser de opp i oransje, så de synes tydelig.

Flere mønstre på ett legeme – murstein rundt sidene, rifling på toppen – er strukturgrupper: {{ui:inspector.surfaceLayerAddShort}} ved siden av den første legger til én, og valg av flater er slått på for den med det samme; klikk på flatene den skal få. Hver videre strukturgruppe går bare på sine egne flater, den første på alle de andre. Fanene viser én strukturgruppe om gangen med nummeret, mønsteret og innstillingene sine, og {{ui:inspector.surfaceLayerRemove}} fjerner én. Alle strukturgruppene lages samlet på legemet under strukturen, så å endre én eller ta av strukturen fungerer som for ett enkelt mønster. En tekst trenger ingen flater som strukturgruppe: den havner der den settes.

For å gi mønsteret til bare et bestemt sted på en flate, for eksempel en rund flekk med rifling på et lokk, klikker du på {{ui:inspector.surfaceRegionDraw}}, trykker på flaten i visningen og tegner rundt stedet med knappen holdt inne. Mønsteret kommer da bare innenfor omrisset du tegnet, og resten av flaten forblir glatt; trykker du ved siden av legemet, dreier visningen seg som vanlig. {{ui:inspector.surfaceRegionAgain}} tegner området på nytt, og {{ui:inspector.surfaceRegionClear}} tar det bort. Hver strukturgruppe kan ha sitt eget område, også på samme flate.

Under {{ui:inspector.more}} velger du hvor mønsteret havner: ytter- og innervegger, hvor langt bunnen og toppen forblir glatte (en glatt bunn holder legemet flatt på utskriftsplaten), et bånd av høyden, og om skarpe kanter skal forbli glatte. Ved siden av alt som forblir glatt, toner mønsteret mykt inn; {{ui:inspector.surfaceFade}} stiller inn over hvor mange millimeter. Jo mindre denne verdien er, desto nærmere kommer mønsteret en kant; et mønster som står ut løper helt frem til den. På de flate sidene av et kantet legeme som en kube ender det i stedet ved en rett grense så langt unna: riller og romber stopper med en kort vegg, og bare hele nupper blir stående. Skåret inn rundt et legeme som en dreieknapp ender riller og rifling også ved en rett grense, og riflingen ser lik ut oppe og nede. {{ui:inspector.surfaceProfile}} former tverrsnittet til en rille eller fuge: spiss og flat kommer ut nøyaktig, mens rund får så mange trinn som {{ui:inspector.surfaceDetail}} gir den.

{{ui:inspector.surfaceEdgesGroup}} samler det som skjer ved kantene, synlig og uten {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} og {{ui:inspector.surfaceFade}}, og under dem {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} lar en glatt ramme med den bredden stå rundt mønsteret ved alt som forblir glatt, som et bilde i rammen; deretter tones mønsteret inn. På en boks med {{ui:surfaceTexture.allRound}} og glatte skarpe kanter får hver side sin egen ramme. En boks som fikk tekstur etter lokk og hengsel, beholder begge når du endrer lokket senere: Lokk-verktøyet endrer lokket på boksen under teksturen og legger teksturen på igjen med de samme innstillingene.

I tillegg til {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} og {{ui:surfaceTexture.bumps}} finnes det flere mønstre. {{ui:surfaceTexture.cells}} er uregelmessige celler som brostein eller tørket leire; fugene deres skjæres rent slik bikubens gjør, og en ny {{ui:inspector.surfaceSeed}} legger dem ut på nytt. {{ui:surfaceTexture.hammered}} er runde, overlappende groper som hammerslagene på et håndhamret kobberkrus, hver litt forskjellig i størrelse og dybde; en ny {{ui:inspector.surfaceSeed}} legger dem også ut på nytt. {{ui:surfaceTexture.topographic}} tegner høydekurvene på et kart over bølgende terreng, opphøyd og tettere der terrenget er bratt; under {{ui:inspector.surfaceCrackStyle}} bygger {{ui:surfaceTexture.topoStyleTerraces}} i stedet selve terrenget i trinn, og en ny {{ui:inspector.surfaceSeed}} gir et nytt landskap. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} og {{ui:surfaceTexture.weave}} etterligner strikkede masker, et tvunnet tau og en kurv flettet av staker og vidjer; de starter opphøyde og runde, i størrelsen til forbildene sine. {{ui:surfaceTexture.grain}} gjør overflaten fint ru, som om den var sandblåst; korningen ligger i rommet, uten søm eller strekking. {{ui:surfaceTexture.wrinkle}} etterligner de fine, buktende ribbene rynkelakk etterlater på et ventildeksel eller et gammelt måleinstrument; den ligger i rommet som kornet, {{ui:inspector.surfaceCoverageWrinkle}} bestemmer hvor fyldige ribbene er, og et annet tall under {{ui:inspector.surfaceSeed}} rynker dem på nytt. {{ui:surfaceTexture.image}} bruker et gråtonebilde som høydekart: et av de ferdige bildene som tre, topografi eller terrazzo, eller ditt eget med {{ui:inspector.surfaceImageLoad}}. Fire av dem er runde: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} og {{ui:surfaceTexture.imageCircles}}, runde abstrakte former lagt oppå hverandre; spiralen og dartskiven fyller en skive midt i ruten, så med {{ui:surfaceTexture.tilingOnce}} sitter de én gang rundt stedet du plasserer dem. {{ui:surfaceTexture.imageTreeRings}} viser enden av en saget stokk, årringene rundt margen med noen tørkesprekker og barken rundt; den sitter også midt i ruten. Lyst blir full dybde; {{ui:inspector.surfaceSpacingImage}} bestemmer hvor bred en rute er, og under {{ui:inspector.surfaceImageTiling}} gjentas rutene, speiles eller forskyves. Med {{ui:surfaceTexture.tilingKaleidoscope}} speiles ruten og brettes over diagonalen sin i tillegg: et lite stykke av bildet blir et ornament uten søm, som i et kaleidoskop. En mørk tegning på gjennomsiktig bakgrunn, som svarte streker i en SVG, teller etter strekene sine: de får full dybde. Med {{ui:surfaceTexture.tilingOnce}} trykkes bildet på én enkelt gang, som en etikett: {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} plasserer midten slik som for en tekst, {{ui:inspector.surfaceImageWidth}} angir bredden, og overflaten ved siden av forblir glatt. Når flater er valgt, lander det alltid på dem, selv om {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} sikter forbi dem. En tegning i to toner (en SVG, PNG eller JPEG) som trykkes på én gang, skjæres langs omrissene sine slik en tekst gjør, så skrå linjer og kurver blir rene og ikke trappeformede.

{{ui:surfaceTexture.carbon}} legger karbonfiber vevd i kypert på legemet: stående bånd og kryssende bånd, over og under hverandre, forskjøvet ett bånd fra bånd til bånd, slik at den kjente diagonalen kommer frem. {{ui:inspector.surfaceCarbonWeave}} velger {{ui:surfaceTexture.carbonTwill22}}, den jevne veven på de fleste karbondeler, eller {{ui:surfaceTexture.carbonTwill21}} og {{ui:surfaceTexture.carbonTwill31}}, der de stående båndene vises lange og de kryssende korte. {{ui:inspector.surfaceSpacingCarbon}} angir hvor brede de stående båndene er; {{ui:inspector.surfaceCarbonCross}} gjør de kryssende bredere eller smalere for en ujevn vev (0: like brede). Rundt et legeme avrundes båndbredden litt slik at veven lukker seg uten søm. Selve enkeltfibrene er altfor fine for en utskrift: det er båndene med krysningene sine som vises.

{{ui:surfaceTexture.bricks}} legger en mursteinsvegg på legemet, med nedsenkede fuger som mørtel. {{ui:inspector.surfaceBrickBond}} velger hvordan steinene ligger: {{ui:surfaceTexture.bondRunning}} som i de fleste murer, {{ui:surfaceTexture.bondStack}}, eller med korte steiner mellom de lange ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} og {{ui:inspector.surfaceBrickHeight}} telles fra fuge til fuge og avrundes litt slik at hele steiner passer: rundt en kopp, fra kant til kant på siden av en boks og fra bunnen til toppen; {{ui:inspector.surfaceBrickJoint}} bestemmer hvor brede fugene er. Under {{ui:inspector.more}} lar {{ui:inspector.surfaceBrickVary}} hver stein ligge litt dypere, som i en gammel mur.

{{ui:surfaceTexture.squares}} og {{ui:surfaceTexture.triangles}} legger fliser i én størrelse i et rutenett på legemet, opphøyd eller trykket inn, med bratte og rent skårne vegger; trekantene står i rader og peker vekselvis opp og ned. {{ui:inspector.surfaceSpacingSquares}} eller {{ui:inspector.surfaceSpacingTriangles}} og {{ui:inspector.surfaceTileGap}} forblir nøyaktig slik du stiller dem inn – kvadrater på 3,2 mm med 3,2 mm mellomrom utgjør åtte linjer fra en 0,4 mm dyse hver og skrives ut rent. Rutenettet sentreres på hver flate; rundt et rundt legeme rundes mellomrommet litt av slik at et helt antall går rundt. Med {{ui:inspector.surfaceTileFromBottom}} starter første rad helt ved bunnkanten og når ned i det første laget, der en brem (brim) holder den. For fliser bare på den nedre halvdelen av to sider velger du de to flatene og legger et hjelpelegeme over den øvre halvdelen med {{ui:surfaceTexture.maskExclude}} under {{ui:inspector.surfaceMask}} (se nedenfor). Under {{ui:inspector.more}} gjør innstillingen {{ui:inspector.surfaceProfile}} med {{ui:surfaceTexture.pointed}} dem til pyramider, mens {{ui:surfaceTexture.round}} og {{ui:surfaceTexture.dome}} gir puter.

Til et sjakkbrett – som pynt eller spillebrett – still inn {{ui:inspector.surfaceTileChecker}} på {{ui:surfaceTexture.squares}}: hvert annet felt, som de mørke på et sjakkbrett, ligger så mye mindre dypt eller høyt. Ved 100 % står bare hvert annet felt fram; med {{ui:inspector.surfacePatternPart}} blir de feltene en egen del, så brettet skrives ut i to farger. Rundt et rundt legeme går et partall rundt, så brettet lukker seg bak.

Med {{ui:surfaceTexture.bricks}} og {{ui:inspector.surfacePatternPart}} slått på gjør {{ui:inspector.surfaceBrickLoose}} hver murstein til et eget legeme. Legemet blir som det var og vises mellom steinene som fuge. Åpne bunten for å flytte, farge, avrunde eller slette enkelte steiner; de forblir nøyaktige, også i en STEP-fil. {{ui:inspector.surfaceBrickSizes}} gir steiner og skift ulike størrelser, som grove steinblokker. Løse murstein ligger bare på plane flater, høyst 1500. Er noen endret for hånd, spør editoren før den legger alle på nytt.

![En vegg med vindu og løse murstein: noen er tatt bort ved hjørnet, én stikker fram, to har en annen farge.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} legger et lag gammel puss over løse murstein, skallet av i ujevne flekker der steinene vises. {{ui:inspector.surfaceBrickPlasterHole}} bestemmer hvor store flekkene er, og {{ui:inspector.surfaceBrickPlasterDepth}} hvor langt pussen stikker ut over steinene. Pussen er en egen del og kan skrives ut i en annen farge.

{{ui:surfaceTexture.timber}} og {{ui:surfaceTexture.stones}} er laget for modellbygging, som husene på en modelljernbane eller i et diorama. {{ui:surfaceTexture.timber}} løfter bjelker ut av veggen, med pussen imellom liggende lavere: stolper med {{ui:inspector.surfaceSpacingTimber}} mellom seg, en svill og en toppsvill for hver etasje med {{ui:inspector.surfaceTimberHeight}}, og {{ui:inspector.surfaceTimberRails}} på tvers. {{ui:inspector.surfaceTimberBracing}} velger hvor mye treverk feltene inneholder: {{ui:surfaceTexture.timberBraces}} lener seg mot midten fra begge ender, {{ui:surfaceTexture.timberCross}} sitter under den nederste tverrbjelken, {{ui:surfaceTexture.timberKnee}} i de øvre hjørnene, og {{ui:surfaceTexture.timberMixed}} setter skråstivere i endene med kors og hjørnestivere imellom, slik som på mange gamle hus. {{ui:inspector.surfaceTimberBeam}} og {{ui:inspector.surfaceDepthTimber}} gjør bjelkene brede og dype, og {{ui:inspector.surfaceTimberGrain}} gir dem trestruktur: 0 % ingen, under 50 % flere og finere linjer, over 50 % to brede, dype riller – fra høvlet tre til grove planker. Som med murstein rundes felt og etasjer litt av slik at hele passer, fra bunnkanten og oppover. {{ui:surfaceTexture.stones}} legger en gammel mur av steiner i ulike størrelser i grove skift, med mørtelfugene lavere og hver stein litt utbuet etter sitt eget mål. {{ui:inspector.surfaceStoneRound}} går fra bruddstein med skarpe kanter (0 %) til runde feltsteiner (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} og {{ui:inspector.surfaceSeed}} bestemmer hvor ulike steinene er, hvor brede fugene er og hvordan de ligger. Begge er bare form, i én farge, så {{ui:inspector.surfacePatternPart}} kan gjøre bjelkene eller steinene til en egen del i en annen farge. På en svakt buet vegg med {{ui:surfaceTexture.allRound}} skjæres murstein, bindingsverk, steiner, kvadrater og trekanter rent langs fugene også på flater som heller opptil 45°; der ses mønsteret rett forfra, så mursteinene blir litt lengre.

{{ui:surfaceTexture.siding}} kler en vegg med bord, også for modellbygg. Under {{ui:inspector.surfaceSidingBoards}} ligger de over hverandre ({{ui:surfaceTexture.sidingLevel}}) eller står side om side ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} sier hvor bredt et bord er. {{ui:inspector.surfaceSidingLap}} får bordene til å skråne utover over hverandre: ved 100 % går hvert bord fra veggen og ut til sin fulle dybde, som på en overliggende kledning, og ved 0 % ligger bordene flatt med bare fugen mellom seg, så bred som {{ui:inspector.surfaceSidingGap}} angir. Liggende bord starter ved bunnkanten, slik at et helt bord står der.

Mønsteret {{ui:surfaceTexture.roof}} legger tak på modellbygg. Under {{ui:inspector.surfaceRoofType}} velger du {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} eller {{ui:surfaceTexture.roofMetal}}. Stykkene legges i rader fra den nederste kanten, takfoten, oppover helningen på hver flate, slik at begge sidene av et saltak har de tykke nedre endene nederst. {{ui:inspector.surfaceSpacingRoof}} er det et stykke viser av seg selv; {{ui:inspector.surfaceRoofWidth}} satt til 0 bruker taktekkingens egen bredde, og {{ui:inspector.surfaceRoofGap}} er spalten mellom to stykker. Dybden er hvor langt et stykke stikker ut i den nedre enden. Et metalltak har opphøyde falser i stedet, med {{ui:inspector.surfaceSpacingRoof}} mellom hver, eller med {{ui:inspector.surfaceRoofWidth}} når den er satt. Flater som ligger nesten flatt forblir glatte; rundt kjegletaket på et tårn går et helt antall stykker hele veien rundt.

{{ui:archPart.scale}} bringer {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} og {{ui:surfaceTexture.roof}} til en modellskala som H0 (1:87), så de passer til vinduer og dører i samme målestokk: hvert mål settes til originalens, en murstein er 2,6 mm lang i H0. En murstein regnes som 225 × 75 mm med fugen. Du kan fortsatt endre hvert mål nedenfor; endringen blir stående til du velger en annen målestokk, et annet mønster eller en annen taktekking. Fuger og dybder settes aldri finere enn 0,2 mm, siden de ikke ville synes på utskriften. {{ui:archPart.scaleOwn}} tar enhver målestokk fra 1:10 til 1:500.

Mønsteret {{ui:surfaceTexture.cracks}} lar sprekker vokse over overflaten som i kintsugi, med knekk, forgreninger og en bredde som smalner inn mot enden. {{ui:inspector.surfaceCrackStart}} angir hvor de begynner: ved toppkanten av en vase eller kopp, ved bunnen, fra kanten mot midten av en tallerken, eller hvor som helst; under {{ui:inspector.surfaceCrackStyle}} blir de til lyn. Med {{ui:inspector.surfaceCrackGold}} fylles hakket av en egen del i gull, for et andre filament; den følger med når du endrer eller fjerner overflatestrukturen. Under {{ui:inspector.more}} stiller du inn forgreninger, sikksakk og hakkete kanter, og en ny {{ui:inspector.surfaceCrackSeed}} kaster sprekkene ut på nytt.

{{ui:surfaceTexture.bark}} legger barken til et tre rundt en stokk: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} eller {{ui:surfaceTexture.barkBeech}}, hver i sin egen størrelse og dybde. {{ui:surfaceTexture.wood}} gjør legemet til et trestykke: under {{ui:inspector.surfaceWoodType}} velger du eik, ask, bøk, furu eller valnøtt, og under {{ui:inspector.surfaceWoodCut}} en stokk uten bark eller et bord, planskåret med sine buer eller kvartskåret med rette linjer. {{ui:inspector.surfaceRingWidth}} gjør strukturen fin eller grov. Med {{ui:inspector.surfaceEndRings}} viser endene på en stokk årringene, og de stemmer overens med strukturen på sidene: ringene går gjennom hele legemet som i et ekte trestykke. Under {{ui:inspector.more}} legger du til {{ui:inspector.surfaceWoodKnots}}, så bøyer ringene seg rundt dem.

Med mønsteret {{ui:surfaceTexture.text}} klistrer du en tekst på legemet som en påtrykt etikett: overflaten rulles ut rundt stedet, slik at bokstavene beholder størrelsen sin på buken til en vase, på en skrå vegg eller over kanten av en boks. {{ui:inspector.surfaceTextAround}} (0° er foran, 90° til høyre) og {{ui:inspector.surfaceTextHeight}} langs aksen styrer hvor den havner; med aksen på X eller Y er 0° toppen – det legger teksten på en flat plate. {{ui:inspector.surfaceDirection}} graverer den inn eller hever den ut. Over et skarpt hjørne revner den som et klistremerke; statusmeldingen sier fra da. {{ui:prop.textVertical}} stabler bokstavene ovenfra og ned her også. Når flater er valgt, lander teksten alltid på dem, selv der {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} sikter forbi dem.

For å holde en del av legemet glatt, eller for å gi bare én del struktur, bruker du et hjelpelegeme: sett en boks, en sylinder eller en kule der det skal virke, velg det og velg under {{ui:inspector.surfaceMask}} enten {{ui:surfaceTexture.maskExclude}} eller {{ui:surfaceTexture.maskOnly}}. Det blir gjennomsiktig, og det teller med når det andre legemet får overflatestrukturen sin, også mens det er skjult. Skjul eller slett det før utskrift. Andre massive legemer kan også være en maske, men ikke en importert modell, en bunt, et legeme med egen overflatestruktur eller et med mer enn 20 000 trekanter. Et rør eller en ring går også: hullet hører ikke til masken, så et rør over en hul sylinder gir bare ytterveggen mønster og lar innsiden og veggtykkelsen være som de er.

Resultatet er et nett slik som en importert modell, og det tar vare på legemet det ble laget på. Velger du det senere, også etter lagring, viser kortet innstillingene det ble laget med: endre dem og klikk på {{ui:inspector.surfaceChange}}, så lages overflatestrukturen på nytt på det legemet, der og så stort som det strukturerte legemet står nå. {{ui:inspector.surfaceRemove}} gir tilbake det glatte legemet. Maskelegemer teller med på nytt når overflatestrukturen endres: skjul dem heller enn å slette dem hvis du kanskje vil endre den senere. Angre tar også tilbake hvert av disse trinnene. Etter {{ui:inspector.surfaceChange}} blir kortet stående på strukturgruppen du jobbet med, og knappen holder seg synlig nederst i panelet mens du ruller gjennom innstillingene. Et mønster er vanskelig å skille ut på et hvitt legeme: {{ui:inspector.surfaceLook}} viser legemet i en enkel gråtone. Det er bare en visning – legemet, fargen og det du eksporterer forblir som de er.
Et legeme med overflatestruktur beholder skråningen og innsnevringen til legemet under: kortene {{ui:inspector.slope}} og {{ui:inspector.narrow}} viser dem nedtonet. For å endre dem klikker du {{ui:inspector.surfaceRemove}}, endrer dem og legger strukturen på igjen.

For en utskrift i to farger slår du på {{ui:inspector.surfacePatternPart}}, med hvilket som helst mønster: mønsteret blir en egen del, og {{ui:inspector.surfacePatternColor}} gir den fargen sin – til å begynne med en farge som står godt mot legemet, neste gang den du valgte sist. Ut av legemet er delen det som stikker ut, mens legemet forblir som det var; inn i legemet får legemet mønsteret skåret inn, og delen fyller utskjæringen helt ut til overflaten, slik som gullet i sprekkene. Begge ligger samlet i en bunt: de flytter seg sammen, hver beholder fargen sin, og en 3MF-fil har dem som to deler for sliceren. Endre eller fjern overflatestrukturen som før; mønsterdelen følger med. Med flere strukturgrupper må alle gå samme vei, ut av legemet eller inn i det; et mønster som går begge veier forblir ett med legemet.

## Male i flere farger

For en utskrift i flere farger lar {{ui:paint.title}} deg fargelegge deler av et legeme rett i designet: en flate, en rund vegg, innsiden av et hull, en rund flekk eller et område du tegner rundt. Det fungerer som maleverktøyene i slicerne, men malingen lagres sammen med designet. Velg ett legeme og klikk på {{ui:paint.title}} i gruppen {{ui:editor.section.surface}}, ved siden av {{ui:inspector.surfaceTexture}}. Panelet tilbyr fargene i designet ditt, og {{ui:paint.customColor}} blander en egen farge. Under dem har {{ui:paint.basicColors}} fargene fra fargekortet til en form. Deretter maler du i visningen med ett av seks verktøy:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: et klikk fyller flaten ut til de skarpe kantene sine, som malingsspannet i et tegneprogram: toppen av en boks, veggen på en sylinder, bunnen av en lomme eller innsiden av et hull, hver med ett klikk. {{ui:paint.angle}} bestemmer hvor skarp en kant må være for å stoppe fyllet; ved 90° renner det over kantene på en boks.
- {{ui:paint.mode.circle}}: et klikk legger en rund flekk med den innstilte verdien for {{ui:paint.diameter}} på overflaten, sentrert der du klikker, også på en buet flate. Den stopper ved legemets skarpe kanter og slår aldri gjennom til baksiden av en vegg.
- {{ui:paint.mode.brush}}: hold museknappen eller pennen nede på legemet og mal en strek så bred som {{ui:paint.diameter}}. Den følger overflaten over buer og kanter og slår aldri gjennom til baksiden av en vegg. Med en penn eller et tegnebrett gjør {{ui:paint.pressure}} at et lett trykk maler tynnere, ned til en femdel av diameteren: fint for øyne, tenner og tynne linjer. [[Ctrl]] og musehjulet, eller tastene [ og ], gjør penselen eller sirkelen større eller mindre; en gjennomsiktig kule på legemet viser hvor den maler. Med {{ui:paint.ball}} maler sirkelen og penselen alt inni kulen, rundt kanter og inn i fordypninger også, slik kuleverktøyet i slicerne gjør.
- {{ui:paint.mode.height}}: et klikk maler et bånd så høyt som {{ui:paint.band}} vannrett rundt hele legemet i den høyden, som et pannebånd; en gjennomsiktig ring viser hvor det går.
- {{ui:paint.mode.lasso}}: hold inne museknappen og tegn rundt et område. Det du ser inni formen blir malt; baksiden av legemet bak den blir det ikke.
- {{ui:paint.mode.magnet}}: klikk omtrent langs en kant, så finner linjen den selv: der overflaten bøyer seg, legemets omriss mot det som ligger bak, eller grensen til maling som allerede er der. Klikk på det første punktet, dobbeltklikk eller trykk [[Enter]] for å lukke den; [[Backspace]] tar det siste punktet tilbake, [[Esc]] kaster linjen. Det du ser inni den blir malt, slik som med lassoen: for å fylle et øye du har malt omrisset av med penselen, klikker du én gang rundt kanten. Den kjenner også igjen de myke bøyene på en modellert flate, for eksempel kanten på en øyehule. {{ui:paint.smooth}} glatter ut linjen før den legges ned, for lassoen også; hjørnene blir der de er.

![En boks malt med tre av verktøyene: toppen fylt i gult, en hvit sirkel på forsiden og en grønn stjerne tegnet rundt på siden, med panelet «Maling» ved siden av.](shot:paint)

Flere legemer kan males på én gang, for eksempel en vegg av klosser: velg alle og åpne {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} og {{ui:paint.mode.height}} maler da hvert valgte legeme de når, {{ui:paint.mode.fill}} og {{ui:paint.mode.circle}} det du klikker på. Hvert legeme forblir sitt eget, og ett strøk over alle er ett trinn for Angre. Tegnet over flere legemer utelater lassoen det et annet legeme skjuler: legemer som står bak, og flatene to klosser berører hverandre med.

{{ui:paint.eraser}} tar bort malingen igjen med de samme verktøyene, og {{ui:paint.clear}} tar bort alt på én gang. Hvert strøk er et eget trinn, så [[Ctrl]]+[[Z]] tar det siste tilbake. Mellom strøkene dreier høyre museknapp visningen som vanlig; {{ui:paint.done}} eller [[Esc]] lukker panelet. {{ui:paint.gaps}} rydder opp: flekker i én farge som er mindre enn {{ui:paint.gapArea}}, tar fargen rundt seg, slik at løse småflekker forsvinner og skriveren skifter farge sjeldnere.

Kantene til en sirkel eller en lasso skjæres inn i legemets nett, så en sirkel på flaten til en boks er rund, ikke bare noen få trekanter, og legemet forblir lukket. Malingen hører til legemet: den flytter og dreier seg med det, strekker seg med det når du endrer størrelse, og et strøk som ikke treffer noe lenger etter en endring blir utelatt. En 3MF-eksport lagrer malingen som malte flater, som OrcaSlicer, Bambu Studio og PrusaSlicer skriver ut med filamentene sine (se [Filer og lagring](chapter:files-and-saving)); en OBJ beholder fargene også, mens en STL forblir ensfarget. Omvendt tar en 3MF som er malt i en av disse slicerne, med seg de malte flatene sine som maling på legemet, og du kan endre den som din egen.

En gruppe som er kuttet til ett legeme, for eksempel en boks med hullene sine, males som ett legeme: mal den etter at hullene er kuttet, så blir malingen værende når du endrer gruppen i en åpen gruppe. Delene i en bunt males én etter én. Et malt legeme som du grupperer med andre eller kutter et hull i, beholder malingen sin: gruppen starter med {{ui:inspector.multicolor}} slått på. Når {{ui:inspector.multicolor}} er slått av, vises gruppen i én farge. En gruppe med {{ui:inspector.multicolor}} slått på beholder fargene sine når du avrunder eller faser kantene, huler den ut med veggene innover, sletter flater, forenkler den eller deler den; etter {{ui:editor.tool.offset}}, {{ui:inspector.surfaceTexture}} eller uthuling med veggene utover kan de være borte, og da sier statuslinjen fra. Et importert nett som ikke er lukket, males på sine egne trekanter.

## En vase

{{ui:shape.vase}} er et eget legeme for vaser, potter og lampeskjermer. Målene ligger under {{ui:inspector.properties}}, formen på kortet {{ui:inspector.vaseForm}} og mønsteret på kortet {{ui:inspector.vasePattern}}; alt sammen kan endres når som helst, også etter lagring:

![En vase med innstillingene sine: diameter og høyde først, form og mønster på hvert sitt kort nedenfor.](shot:vase)

- {{ui:prop.vaseProfile}}: flaske, buket, skål med hals, tønne, sylinder eller trakt. Høyden og den største diameteren er formens egne mål: dra i håndtakene, eller skriv inn {{ui:prop.vaseDiameter}} og {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: en sirkel, et polygon med avrundede hjørner eller en bølge (myk, spiss, buer eller finner). {{ui:prop.vaseTwist}} dreier det oppover høyden, {{ui:prop.vaseSway}} lar det svaie frem og tilbake.
- {{ui:prop.vaseVaseMode}}: slått på er vasen et massivt legeme for slicerens vasemodus (også kalt spiralisering): sliceren skriver ut én vegg i en spiral og utelater toppen og fyllet. {{ui:prop.vasePrintView}} tegner den slik den vil bli skrevet ut, et tynt kar som er åpent øverst; slått av ser du det massive legemet. Med {{ui:prop.vaseVaseMode}} av får vasen en virkelig vegg og bunn for en vanlig utskrift. Med {{ui:prop.vaseBottom}} på 0 mm har den hule vasen ingen bunn: et rør som er åpent i begge ender, for bjeller, munnstykker og rør. {{ui:prop.vaseRimEdge}} og {{ui:prop.vaseBaseEdge}} avrunder eller faser av kanten øverst og ytterkanten nederst, hver med sin egen {{ui:lid.topEdgeSize}}. På en hul vase formes overkanten både på utsiden og innsiden, med høyst halvparten av veggen fra hver side, noe som gir en helt avrundet leppe; et mønster på veggen og en overflatestruktur forblir som de er.

{{ui:prop.vaseSection2}} lar tverrsnittet gå gradvis over i et annet oppover høyden, for eksempel fra en sirkel nederst til en sekskant øverst.

En ny vase er slett. Kortet {{ui:inspector.vasePattern}} viser hvert mønster som en rute med bilde av det, beregnet slik vasen får det. I tillegg til riller, striper, Voronoi-fuger og fasetter finnes det opphøyde relieffer som {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} eller {{ui:vase.effectHexagons}}, mønstre beregnet ut fra formler som {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} eller {{ui:vase.effectHammered}}, og {{ui:vase.effectLeaves}} med en rekke egne bladformer; med {{ui:vase.leafOwn}} tegner du et halvt blad selv. {{ui:vase.effectPicture}} legger ditt eget bilde eller en innskrevet {{ui:prop.vasePatternText}} på vasen som et relieff: lyse felter står ut, mørke ligger dypere, over det hele, som et bånd rundt vasen eller én gang. Relieffet ligger på vasens egen form og bakgrunnen imellom senkes inn med {{ui:prop.vaseReliefDepth}}, slik at ingenting stikker utenfor omrisset; {{ui:prop.vasePatternCount}} angir hvor mange ganger mønsteret går rundt, og {{ui:prop.vaseZoneFrom}} og {{ui:prop.vaseZoneTo}} hvor det starter og slutter. Der vasen smalner inn, blir mønsteret mindre med den; {{ui:prop.vaseLeafFixed}} beholder samme størrelse og legger færre rundt halsen i stedet. Under {{ui:inspector.more}} ligger de finere innstillingene og {{ui:prop.vasePrintFriendly}}, som er på fra start: hver nedre kant på et relieff stiger da i høyst 45°, slik at vasen kan skrives ut uten støtte. Hvis et mønster når inn i halsen der et lokk sitter, tilbyr kortet å holde halsen glatt. Mens du drar en glidebryter, viser visningen vasen grovt og bygger den ferdig i full detalj når du slipper.

{{ui:inspector.vaseDraw}}, høyt oppe i vasens innstillinger, åpner et eget stort vindu over arbeidsområdet: der tegner du vasen selv, i ekte millimeter. Du flytter det i tittellinjen og gjør det større fra hjørnet; vasen i visningen følger hver endring. {{ui:vaseDraw.tabProfile}} viser den fra siden: dra i punktene, det øverste bestemmer høyden, det bredeste bestemmer diameteren; {{ui:vaseDraw.handle}} gir et punkt en vinkel, {{ui:vaseDraw.corner}} en knekk. {{ui:vaseDraw.tabSection}} viser tverrsnittet ovenfra, og {{ui:prop.vaseDrawSymmetry}} speiler eller gjentar det du tegner. {{ui:vaseDraw.tabTwist}} tegner vridningen som en kurve oppover høyden. En SVG-fil fra et tegneprogram blir til tverrsnittet eller kroppsformen, og nettet til en modellvase (STL, 3MF, OBJ) blir til kroppsformen. Et foto av en vase kan legges bak tegningen for å tegne etter, eller {{ui:vaseDraw.takeOutline}} henter omrisset automatisk. {{ui:vaseDraw.trace}} gjør det samme med egne innstillinger: {{ui:vaseDraw.traceThreshold}} for hvor tydelig objektet må skille seg ut fra bakgrunnen, {{ui:vaseDraw.tracePoints}} (3 til 40) og {{ui:vaseDraw.traceCorners}}; den nye kroppsformen vises først i rødt over fotoet og blir vasens form med {{ui:vaseDraw.traceApply}}. Der vasen står foran en urolig bakgrunn (en hylle, et rom), finner ikke søket den; da fanger **{{ui:vaseDraw.traceLasso}}** den inn: klikk omtrent rundt vasen, mellom to klikk følger linjen kanten av seg selv, og et klikk på det første punktet, et dobbeltklikk eller [[Enter]] lukker den. Kroppsformen hentes da fra lassoen; {{ui:vaseDraw.traceLassoOff}} lar søket lete igjen. Ett drag med musen er ett angretrinn; mens du drar, viser visningen vasen grovt. Kroppsformen tegnes til venstre for aksen, som i en skisse som roteres; høyre side er speilbildet. Når du er ferdig, lukker **{{ui:inspector.vaseDrawDone}}** nederst vinduet: alt du har tegnet, er allerede på vasen.

![Vinduet for å tegne vasen: omrisset med punktene sine på millimeterpapir, og ved siden av feltene for det valgte punktet.](shot:vase-drawing)

Linjen redigeres som i en skisse. Hold [[Alt]] ([[Option]] på Mac) nede og dra hvor som helst i den for å bøye den; punktene blir stående. [[Alt]] og et klikk på et punkt bytter mellom {{ui:vaseDraw.corner}} og {{ui:vaseDraw.round}}, og [[Alt]] når du griper et håndtak, deler det, slik at bare den siden flytter seg. Et dobbeltklikk på linjen legger til et punkt. Når {{ui:sketch.refine}} er slått på, legger et enkelt klikk på linjen til et punkt, og et klikk på et punkt fjerner det, det ene etter det andre, til du trykker på [[Esc]]. Knappene for visningen står øverst til venstre som i skissen, og {{ui:inspector.snapGrid}} nederst til høyre bestemmer trinnet punktene fester seg til. Under {{ui:vaseDraw.groupPhoto}} stiller du med glidebrytere inn hvor høy og hvor bred gjenstanden på bildet er i virkeligheten.

Øverst på kortet {{ui:inspector.vaseForm}} angir {{ui:vase.purpose}} hva legemet skal brukes til: en {{ui:shape.vase}} eller en {{ui:vase.purposePot}} (biblioteket har en egen rute for blomsterpotten også). En blomsterpotte får sine egne kroppsformer ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), en virkelig vegg, dreneringshull og en skål, samt kortet {{ui:vase.purposePot}} med det som hører til den. {{ui:prop.vaseDrainHoles}} slår hullene av og på; radene nedenfor stiller inn hvor mange det er og hvor vide de skal være. {{ui:prop.vaseDrainCenter}} setter et hull med egen størrelse i midten; {{ui:prop.vaseDrainAround}} sitter på en innstillbar {{ui:prop.vaseDrainRing}} (ved 0 etter bunnen), fra {{ui:prop.vaseDrainStartAngle}}. Hull som ikke får plass, utelates, og kontrollen sier hvorfor. Grunnen står også rett under feltene for hullene. {{ui:prop.vaseSaucer}} gir en skål potten står i, som {{ui:vase.saucerFormPlate}} eller {{ui:vase.saucerFormHug}}, vannrett eller med en {{ui:prop.vaseSaucerRise}} som slutter seg halvveis rundt potten; {{ui:vase.saucerDocked}} er en skål som sitter jevnt under potten og fører omrisset videre nedover, holdt fast med tapper eller magneter. {{ui:prop.vaseInnerPot}} legger til en potte med hull i bunnen som kan løftes ut for vanning; den holder avstanden til innerveggen også der potten har finner eller buer. {{ui:prop.vaseWallMount}} gir potten en flat bakside med en skinne og legger ut en holder som skrus på veggen; potten glir inn ovenfra og skjuler skruene. {{ui:vase.partsAssemble}} setter skålen, innerpotten, et lokk eller holderen sammen rundt potten, så du kan se hvordan de passer, og kontrollerer dem mot hverandre: kortet navngir hvert par som går inn i hverandre, eller sier {{ui:vase.assemblyFits}} Med {{ui:inspector.vasePartsMake}} legger du dem ut for utskrift igjen.

Det tredje valget under {{ui:vase.purpose}} er {{ui:prop.vaseLamp}} (biblioteket har en egen rute for den også). Den får skjermformer som skrives ut uten støtte ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), en tynn vegg og et feste for sokkelen: med {{ui:prop.vaseLampSpokes}} blir platen rundt sokkelen til en ring holdt av eiker, slik at lys og varm luft slipper gjennom. {{ui:vase.lampOnBase}} setter skjermen, uten bunn, på sin egen fot med en LED-skive eller en skrusokkel inni ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); kabelen går ut på baksiden av foten. {{ui:vase.lampWall}} lager en vegglampe: den fremre halvdelen av skjermen med flat bakside, og en bakplate med skruehull som en egen del. {{ui:prop.vaseLampBulb}} holder en vanlig lyspære (eller dine egne mål) opp mot skjermen: utskriftskontrollen sier fra om den passer og hvor nær veggen den kommer. I slicerens vasemodus står en skjerm på en fot eller over en LED-puck og skrives ut uten bunnlag.

Kortet {{ui:shade.card}} legger foto inn i veggen på skjermen: den blir tynnere og tykkere etter dem, så de kommer frem når lampen er på, både på en kjegle, klokke, kuppel eller trommel og på en skjerm med sider. {{ui:shade.start}} er alt som skal til. {{ui:shade.addPhoto}} tar imot opptil åtte forskjellige foto; er det flere plasser under {{ui:shade.count}}, går de på omgang. Med {{ui:shade.layout.frames}} har bildene samme størrelse med glatt vegg rundt seg, og {{ui:shade.fit}} gjør dem så store som skjermen tillater. Med {{ui:shade.layout.around}} deler de hele skjermen, med en glatt stripe imellom. Bildene måles langs veggen, så ansikter klemmes aldri sammen, uansett hvor skrå skjermen er. Relieffet sitter på innsiden, så skjermen ser glatt ut til lampen slås på; under {{ui:lithophane.relief}} kan du legge det på utsiden. Et mønster på skjermen stopper ved fotoene. En hengende skjerm skrives ut opp ned, så fotoene står på hodet i visningen. Ikke skriv ut en skjerm med foto i vasemodus, for veggen er ikke like tykk overalt.

Kortet {{ui:inspector.vaseFloor}} rommer det legemet trenger i tillegg til formen. På en hul vase: dreneringshull med fall mot dem, en hul fot, en åpen vegg ({{ui:prop.vaseCutout}}: Voronoi, bikube, ruter eller sirkler, for lanterner og kurver) og valg for {{ui:prop.vaseLamp}}, hengende, stående på en sokkel, over en LED-puck, på en egen fot eller på veggen. På en massiv vase skjærer {{ui:prop.vaseReinforce}} fine spalter som gjør at sliceren skriver ut ribber på innsiden eller en dobbel vegg i vasemodusen sin, i én omgang. Utskjæringer til gummiføtter passer sammen med begge deler. {{ui:prop.vaseRubberFootRing}} og {{ui:prop.vaseRubberFootStartAngle}} bestemmer hvor de står, som hullsirkelen for dreneringshullene; ved 0 sitter hver nær kanten. Et dreneringshull som ville gått inn i en fordypning, utelates, og kontrollen sier fra. {{ui:prop.vaseWatertight}} øker veggen og bunnen på en hul vase til minst 1,6 mm.

På kortet {{ui:inspector.vaseParts}} får vasen tilbehøret sitt. {{ui:prop.vaseLegs}} kan støpes fast så de er en del av vasen, eller lages for å plugges inn, med hull i bunnen; et stativ holder vasen nedenfra. En {{ui:prop.vaseSaucer}} fanger opp vannet, eller gjemmer seg i foten. En hul vase kan få en {{ui:prop.vaseInsert}}: en planteinnsats, én med vannbeholder for en selvvannende potte, eller en holder for stilker eller vannrør. Et {{ui:prop.vaseLid}} legges over overkanten, smekker inn i et spor eller skrus på en gjenge i veggen. Med {{ui:vase.lidTeapot}} blir selve toppen av vasen til lokket, som på en tekanne: {{ui:prop.vaseLidHeight}} (eller {{ui:prop.vaseLidJoint}}, målt fra bunnen) angir hvor mye, mønsteret og vridningen løper videre over skjøten, en fals holder det på plass i åpningen, og med {{ui:prop.vaseLidKnob}} legges det til en knott som limes inn i et hull på toppen. {{ui:inspector.vasePartsMake}} legger ut delene ved siden av vasen som egne objekter, klare til utskrift, opp ned der det gir bedre utskrift. Vasen har allerede hullene, sporet eller gjengen. Med {{ui:prop.vaseVaseMode}} på finnes de ikke: bein til å sette inn og snapp-, skru- og tekannelokk krever en hul vase. Etter at du har endret en innstilling, legger du dem ut på nytt: de forrige delene blir erstattet. Hvis en del ikke passer til denne vasen, sier editoren fra, for eksempel når en innsats ikke ville komme gjennom en smal hals. Det blir minst tre bein; med bein er det ingen fordypninger for gummiføtter, og hullene i bunnen er hylsene til bein som stikkes inn – {{ui:vase.legsNone}} under {{ui:prop.vaseLegs}} fjerner dem.

Kortet {{ui:inspector.vasePrint}} forteller hva vasen krever for å skrives ut: vekten i valgt {{ui:prop.vaseMaterial}} og lengden på filamentet – for en massiv vase beregnet for slicerens vasemodus, én linje langs veggen. Nedenfor står merknader om utskriften: et overheng på mer enn 45° og hvor det ligger, en vegg som er for tynn, hva et lokk, en lampe eller bein trenger, og innstillingene i sliceren for ribber og dobbel vegg. Et tekannelokk kontrolleres slik det skrives ut, opp ned på toppen sin: der henger en skulder som smalner inn mot kanten, over. En farget linje øverst oppsummerer det hele: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} eller {{ui:vase.verdictNotes}}. For et relieff nevner merknadene også nedre kanter som henger over og mønsterdeler som er for fine til å skrives ut.

{{ui:prop.vaseQuality}} bestemmer hvor fint vasen deles inn i trekanter: finere ser glattere ut, men gjør editoren tregere ved store vaser.

En slett, rund vase er et eksakt legeme, som en rotert skisse: en sirkel som {{ui:prop.vaseSection}}, intet mønster, rett topp- og bunnkant, og ingenting skåret inn i den (ingen dreneringshull, åpen vegg, lokk, lampe, bein, hul fot, fordypninger til føtter eller veggskinne). Den tar da imot {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} og {{ui:editor.tool.deleteFace}}, og STEP-eksporten skriver den ekte buede veggen dens. Enhver annen vase forblir et nett av trekanter.

## Mønsterplate: en plate med mønster

{{ui:shape.patties}} er en flat plate som bærer et mønster: en sjablong for glasur eller maling, et stempel, en matte for å rulle en struktur inn i leire, et gryteunderlag, en ventilasjonsrist. Du finner den i biblioteket under {{ui:library.section.decorative}}. Platen bygges ut fra innstillingene sine hver gang, så alt kan endres når som helst, også etter lagring:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} under {{ui:patties.group.patterns}}, hvis former passer inn i hverandre; under {{ui:patties.group.figures}} et hjerte, en dråpe, en måne, et kors, et blad, en pote, en sekskant eller en stjerne, hver en figur for seg. Når du velger et mønster, settes det opp med gode startverdier; radene nedenfor viser da bare det dette mønsteret bruker. Linjen under feltet sier hvor mange figurer platen har og hvor mye av den de dekker.
- {{ui:prop.pattiesMode}}: figurene skjæres gjennom platen, står på den, trykkes inn i den, eller kommer alene uten plate. Figurer alene som gjøres til hull og grupperes med et legeme, skjærer mønsteret sitt inn i det legemet.
- {{ui:prop.pattiesGap}}: den minste bredden på platen mellom to figurer, i millimeter. Ikke noe steg mellom to figurer er tynnere, så en sjablong holder seg i ett stykke og stegene lar seg skrive ut. Mellom kronbladene på en blomst er stegene halvparten så brede, men minst 0,4 mm, som er én linje fra en vanlig dyse. Med {{ui:patties.mode.raised}} er stagene bare riller mellom figurene og blir ikke skrevet ut, så de kan gå ned til 0,2 mm i trinn på 0,05 mm: fine fuger mellom murstein til modelljernbanen. {{ui:prop.pattiesFrame}} er den massive kanten rundt mønsteret.
- {{ui:prop.pattiesBulge}}: over 0 er figurene størst ved ett punkt og krymper bort fra det; under 0 er det omvendt. De to radene for brennpunktet flytter det punktet; i ringer er det én rad, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} eller {{ui:patties.layout.polar}}. I ringer beholder hver figur formen sin og vokser med ringen, og stegene er like brede ved ytterkanten som i midten.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} En ny {{ui:prop.pattiesSeed}} rister dem på nytt; hullplaten beholder målene sine, så krokene passer.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

Med {{ui:patties.group.figures}} gjentas én figur: et hjerte, en dråpe, en måne, et kors, et blad, en pote, en sekskant eller en stjerne – eller en du velger selv. {{ui:inspector.pattiesMotifLoad}} henter den fra en tegning (SVG) eller et bilde (PNG, JPG) og sporer omrisset. Hull inni figuren fylles igjen, så ingenting faller ut av en sjablong. Din egen figur bestemmer hvor tett radene står. Er den spiss på sidene, som en sekskant som ligger på den flate siden, blir den litt mindre, så radene griper inn i hverandre som i en bikube; med færre figurer på tvers blir den større igjen. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} og {{ui:patties.outline.star}} under {{ui:prop.pattiesOutline}} gir platen hjørner: en sekskant, en trekant, en stjerne. {{ui:prop.pattiesCorners}} eller {{ui:prop.pattiesPoints}} bestemmer hvor mange det er, fra 3 til 12. Platen starter med alle sider like; drar du den til en annen størrelse, strekkes den.

{{ui:patties.outline.fan}} under {{ui:prop.pattiesOutline}} lager en sjablong for et krus eller en blomsterpotte. Mål diameteren på beholderen øverst og nederst og lengden på siden, og skriv dem inn: platen blir siden av beholderen, rullet ut flatt. Skrevet ut i 0,6 til 1 mm tykkelse bøyer den seg rundt beholderen, og radene i mønsteret løper vannrett rundt den. {{ui:prop.pattiesSeamless}} etterlater bare et halvt steg i hver ende, så mønsteret går sømløst videre der endene møtes.

{{ui:inspector.pattiesSvg}}, nedenfor innstillingene, lagrer kanten på platen og hver figur som en tegning i millimeter, for laserskjærer eller skjæreplotter.

En mønsterplate er en eksakt kropp: den tar avrundinger, faser og hull og blir med i STEP-eksporten. Svært store mønstre forblir et nett, som fortsatt kan grupperes, kuttes og eksporteres som STL eller 3MF.

## En bilderamme

{{ui:shape.pictureFrame}} er en ramme for et foto eller et trykk, med en fals på baksiden for glass, bilde, passepartout og bakplate. Du finner den i biblioteket under {{ui:library.section.decorative}}. Den ligger på ryggen med forsiden opp, for slik skrives den ut uten støtte. Rammen bygges ut fra innstillingene sine hver gang, så alt kan endres når som helst:

![En bilderamme som ligger på ryggen med forsiden opp, slik den skrives ut.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} eller {{ui:pictureFrame.pictures.hinge}}, til to bilder i samme størrelse. Ved siden av hverandre deler de én list i midten, og rammen henger på veggen som én. Med hengsel er det to rammer som står på en hylle som en åpen bok: {{ui:inspector.separateParts}} tar dem fra hverandre, så hver kan skrives ut for seg, på ryggen. Skyv deretter en bit filament på 1,75 mm gjennom hvert hengsel som pinne; linjen under innstillingen sier hvor lang. Hengselet trenger en rett side, så en oval får den felles listen. Har rammen dreieknapper, merker du etter delingen hver ramme sammen med knappene og bruker {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), så de flytter seg sammen. Med {{ui:pictureFrame.hingeFlat}} lukkes de to rammene flatt, forside mot forside, som en bok, og ingenting trykker på hengselet; derfor stikker det litt frem foran. Slått av stikker ingenting frem, men rammene kan bare foldes omtrent halvveis.
- {{ui:pictureFrame.format}}: en vanlig størrelse som 13 × 18 cm eller A4, eller {{ui:pictureFrame.formatOwn}} med {{ui:pictureFrame.artWidth}} og {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} er hvor langt rammen når inn over bildets kant foran. {{ui:pictureFrame.swap}} gjør et stående bilde liggende og omvendt; opphengene blir øverst, så på et liggende bilde sitter de på langsiden. {{ui:prop.length}}, {{ui:prop.width}} og {{ui:prop.height}} helt øverst er de utvendige målene på hele rammen. Endrer du dem, strekkes bare den ferdige rammen, med list og nøkkelhull; {{ui:pictureFrame.artWidth}} og {{ui:pictureFrame.artHeight}} bygger den på nytt.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} og {{ui:pictureFrame.backerThickness}} bestemmer hvor dyp falsen er. Med {{ui:pictureFrame.mat}} ligger det en passepartout foran fotoet; {{ui:pictureFrame.matBorder}} er hvor bred den synes rundt fotoet, og rammen vokser like mye.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (med {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} eller {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} eller {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} og {{ui:pictureFrame.profileHeight}} er listens mål, {{ui:pictureFrame.relief}} hvor dypt formen går, og {{ui:pictureFrame.edgeBreak}} tar skarpheten av begge synlige kanter.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} eller {{ui:pictureFrame.edge.zigzag}}, med {{ui:pictureFrame.edgeAmplitude}} og {{ui:pictureFrame.edgePitch}}. Mønsteret fordeles slik at det går jevnt opp rundt hele rammen.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} eller {{ui:pictureFrame.hangers.two}} skjærer nøkkelhullspor i baksiden av den øverste listen. Sett en spiker eller skrue med hode opptil 8 mm i veggen, stikk hodet gjennom det runde hullet og la rammen gli ned. Sporene åpner seg mot utskriftsplaten, så rammen skrives fortsatt ut uten støtte.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} eller {{ui:pictureFrame.turnButtons.two}} setter små vrilåser på baksiden som holder bakplaten, så den ikke må limes. De skrives ut på plass med rammen, hver i sin egen lomme ved falsen. Legg inn glass, bilde og bakplate, og vri hver lås en kvart omdreining så den når inn over bakplaten; vri den tilbake for å ta ut bildet.

Linjen under innstillingene sier hvor store glass, passepartout og bakplate kan være som mest, hvor mye av bildet som synes, og hvor dyp falsen er. Der falsen trenger mer plass enn listen har, bygges listen høyere eller bredere, og det står også i linjen.

En ramme som er større enn utskriftsplaten: {{ui:pictureFrame.split}} under rammens innstillinger åpner {{ui:editor.tool.split}} med {{ui:split.modeFit}}, som kutter den i deler som får plass på platen og settes sammen med koblinger. Linjen over knappen sier om rammen får plass hel, eller hvor mange deler den kuttes i. En bilderamme med glatt ytterkant er en eksakt kropp: den tar avrundinger, faser og hull og blir med i STEP-eksporten. Rammer med mønstret ytterkant forblir et nett, som fortsatt kan grupperes, kuttes og eksporteres som STL eller 3MF.

Med én oppheng midt på den øverste lista flytter snittet seg litt til siden for nøkkelhullsporet der platen har plass, så begge bitene får sine koblinger og sporet forblir helt.

## En litofani

{{ui:shape.lithophane}} gjør et foto om til en tynn plate der tykkelsen følger bildet: hold den opp mot lyset, så kommer fotoet frem. Du finner den i biblioteket under {{ui:library.section.decorative}}. Den står oppreist, slik den skrives ut, og viser et eksempelbilde til du velger et eget foto.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} åpner en JPG-, PNG- eller WebP-fil; du kan også slippe den på bildet. Bildet viser hvordan utskriften ser ut med lyset på, beregnet ut fra tykkelsene, så du kan vurdere den før du skriver ut. Under det finner du {{ui:lithophane.turn}}, {{ui:lithophane.mirror}} og {{ui:lithophane.invert}}, og deretter {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}} og {{ui:lithophane.sharpness}}. Er fotoet beskåret, drar du i bildet for å velge hvilken del som vises. Fotoet blir liggende i designet, i gråtoner og med høyst 1024 punkter på den lengste siden, så du kan endre alt senere.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}} passer til et stativ, et vindu eller en bilderamme. {{ui:lithophane.form.curved}} står den av seg selv; {{ui:lithophane.angle}} bestemmer hvor langt rundt den går. {{ui:lithophane.form.lamp}} går helt rundt, og {{ui:lithophane.form.lantern}} har fire sider med avrundede hjørner. En lampe viser fotoet flere ganger, slik det er stilt inn under {{ui:lithophane.count}}. {{ui:lithophane.seam}} skiller dem; ved 0 glir de over i hverandre. {{ui:lithophane.taper}} gjør lampen smalere eller bredere øverst.
- **{{ui:lithophane.format}}:** så lenge hele fotoet vises, følger bredde og høyde hverandre. I listen står de vanlige fotostørrelsene, som passer i en {{ui:shape.pictureFrame}} for den størrelsen. Ved andre proporsjoner blir fotoet beskåret: {{ui:lithophane.wholePhoto}} viser hele igjen, og {{ui:lithophane.fit.whole}} på fotokortet beholder størrelsen og gjør kanten bredere i stedet.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}} er hvitt i fotoet, {{ui:lithophane.thickest}} er svart. Med {{ui:lithophane.tone.light}} velger layerling tykkelsene slik at det belyste bildet ligner på fotoet. {{ui:lithophane.translucency}} sier hvor mye lys filamentet ditt slipper gjennom: blir mellomtonene i utskriften mørkere enn i forhåndsvisningen, setter du verdien litt ned.
- **{{ui:lithophane.glow}}** viser litofanien belyst også i 3D-visningen. Slå det av for å se relieffet.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}} og {{ui:lithophane.addFrame}} legger en passende del ved siden av, klar til utskrift. En flat litofani får et {{ui:shape.lithophaneStand}} med et spor som heller litt bakover; en lampe får en fot med et spor til veggen og en fordypning til et LED-telys. Under {{ui:lithophaneStand.light}} kan du velge en E27- eller E14-sokkel i stedet; da er foten hul, med en utgang for ledningen på baksiden, og skrives ut opp ned. Bilderammen holder platen med vrilåser, uten glass og bakplate.

**Utskrift:** skriv ut en litofani stående, ikke liggende: bare da blir tonene fine og ikke trinnvise. Bruk hvitt filament, 100 % fyll og lag på 0,12 mm eller tynnere, skriv ut sakte og legg til en brem (brim). Bruk bare LED-lys i en lampe: et stearinlys eller en varm lyspære smelter plasten.

Overflaten med fotoet er et nett av mange små trekanter; {{ui:lithophane.detail}} bestemmer hvor fint det er. Du kan gruppere litofanien, kutte den og eksportere den som STL eller 3MF. Stativet og bilderammen er eksakte legemer for kantverktøyene og STEP.

En {{ui:prop.vaseLamp}} kan også få foto i sin egen vegg, uansett skjermform; delen om {{ui:shape.vase}} forteller hvordan.

## Bygningsdeler til modellhus

Dører, vinduer, butikkfasader, arker, skorsteiner, gargoyler og skilt til et modellhus eller en modelljernbane: biblioteket har dem under {{ui:library.section.architecture}}, én rute for hver stil. En rute setter inn en del i sin stil; i delens kort velger du så hvilken som helst av de 62 delene under {{ui:archPart.model}}, avgrenset med {{ui:archPart.style}} eller med et ord i {{ui:archPart.search}}. Delen bygges ut fra innstillingene sine, så alt kan endres når som helst:

![En byggedel til et modellhus, et justerbart buevindu, med delsøk, stil, delliste og knappen for utskjæringen i kortet.](shot:arch-part)

- {{ui:archPart.width}} og {{ui:archPart.height}} bygger delen på nytt i den størrelsen, så buer og murstein beholder formen. Å dra i håndtakene strekker den bare.
- {{ui:archPart.scale}} bestemmer modelljernbaneskalaen delen bygges i: O, H0, TT, N eller {{ui:archPart.scaleOwn}} for en hvilken som helst annen, for eksempel 1:100. Katalogen er tegnet i O (1:45); i en annen målestokk blir {{ui:archPart.width}}, {{ui:archPart.height}} og {{ui:archPart.relief}} mindre eller større sammen, og neste del du tar fra biblioteket starter i samme målestokk. Når {{ui:inspector.keepProportions}} er slått på, tar en ny {{ui:archPart.width}} med seg {{ui:archPart.height}} og {{ui:archPart.relief}}, og omvendt; [[Shift]]+[[Enter]] i feltet gjør det samme for én endring.
- Radene under viser hva akkurat denne delen har: {{ui:archPart.relief}}, inndelingen (sprosser, speil, bord), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} for en ark, {{ui:archPart.text}} for et skilt, {{ui:archPart.hollow}} med {{ui:archPart.smokeDia}} for en røykgenerator, og {{ui:archPart.openPanes}} for å sette inn klar folie bakfra.
- {{ui:archPart.bevel}}: vinduskarmer og gesimser er skrå på undersiden, så delen skrives ut uten støtte.
- {{ui:archPart.barWidth}} (vinduer og dører med sprosser): hvor brede sprossene er. Uten egen verdi følger de størrelsen og blir tynne på et lite vindu. For en 0,4 mm dyse setter du 0,8 til 1 mm, så kan de skrives ut selv på et vindu på 12 × 8 mm. Gjør vinduet mindre med {{ui:archPart.width}} og {{ui:archPart.height}}: å dra i rammen strekker også sprossene.
- {{ui:archPart.textBothSides}} (hengeskilt): teksten står på begge sider av skiltet og kan leses fra begge retninger i gaten. Skiltet skrives fortsatt ut flatt på siden uten støtte.

Tallet i hjørnet av en flis viser hvor mange deler stilen har; hold pekeren over flisen for å se det ved siden av de 62 i alt.

Til en teglmur med nisjer, for eksempel en støttemur på en modelljernbane, har {{ui:archPart.cat.klinker_stadthaus}} to deler uten vindu:

- **Brick Arch (Rowlock)**: en bue av stein på høykant, med én til tre ringer under **Brick Rings**. {{ui:archPart.width}} er nisjens bredde og {{ui:archPart.height}} hvor høyt åpningen stiger over de øverste hjørnene, som buen sitter på; ringene går rundt. Halve bredden gir en rundbue, mindre en flat stikkbue, mer en spissbue. {{ui:archPart.addCutout}} setter nisjens buede topp på plass som et hull, like dypt som {{ui:archPart.wall}}: grupper det med muren, så får nisjen sin runde topp.
- **Brick Capping Course**: avdekningen oppå en mur; den kommer dit med [[C]]. **Length** går langs muren, {{ui:archPart.height}} er murens tykkelse og {{ui:archPart.relief}} høyden på ett skift. **Brick Courses** bestemmer hvor mange skift det er: hvert er forskjøvet en halv stein, og det øverste står på høykant.

En ny del ligger på ryggen, på siden som limes på: slik skrives den også best ut. Før den over en vegg, så lander den oppreist på veggen, slik hver ny form lander på flaten under pekeren; en del du allerede har, flytter du dit med [[C]]. En ark lander på samme måte på et skrått tak. Et hengeskilt og en skorstein tilbyr også {{ui:archPart.posePrint}} under {{ui:archPart.pose}}.

Plasser delene først, og gi så veggen overflatestrukturen sin: murstein, stein, bord og bindingsverk slutter pent rundt hver del på veggen, {{ui:archPart.clearance}} lenger ute, og delen sitter på et glatt leie. {{ui:archPart.smoothTexture}} slår dette av for én del. Flytter du en del senere, lager du strukturen på nytt.

{{ui:archPart.addCutout}} setter åpningen som hører til bak delen, på plass der som et hull: åpningene bak rutene for en lampe, åpningen under en ark, røykkanalen i en hul skorstein gjennom taket. {{ui:archPart.wall}} bestemmer hvor dypt det går. Grupper det med veggen eller taket, så går det gjennom.

{{ui:inspector.separateParts}} deler en bygningsdel opp i bitene sine, ett legeme per farge: karm, dørblad, fyllinger, glass, skilt og bokstaver. Hver bit blir der den var, i fargen til det den er, så du kan male den, gi den sin egen tekstur, sette et hengsel på en dør eller skrive ut glass og bokstaver i et annet filament. Bitene overlapper fortsatt der de var satt sammen, så sammen blir de delen igjen. En oppdelt del mister innstillingene sine: still inn størrelsen først.

### Steg for steg: en mursteinsvegg med vindu

1. Sett inn en {{ui:shape.box}} som vegg, og gi den for eksempel 100 × 4 × 70 mm.
2. Åpne {{ui:library.section.architecture}} i biblioteket, og dra et vindu over på forsiden av veggen. Det står oppreist på veggen, med ryggen mot den.
3. I vinduets kort velger du en annen del under {{ui:archPart.model}} hvis du vil, og stiller inn {{ui:archPart.width}} og {{ui:archPart.height}}.
4. For en lampe inne i huset setter du {{ui:archPart.wall}} til veggens tykkelse (her 4 mm) og klikker på {{ui:archPart.addCutout}}. Velg veggen og utskjæringen, og klikk på {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): nå har veggen åpningen bak rutene.
5. Velg veggen, åpne {{ui:inspector.surfaceTexture}} og velg {{ui:surfaceTexture.bricks}}. Mursteinene stopper rundt vinduet, og det beholder et glatt leie å limes på.
6. Skriv ut vinduet på ryggen, slik en ny del ligger, og lim det på leiet sitt. Eller skriv det ut sammen med veggen, mens veggen ligger på ryggen: de skrå vinduskarmene trenger ingen støtte.

### Et hustak

{{ui:shape.houseRoof}} er et ferdig tak til et modellhus. Du finner det under {{ui:library.section.architecture}}. Det ligger på den flate undersiden, skrives altså ut uten støtter, og settes oppå veggene. {{ui:houseRoof.type}} gir {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (en pyramide over et kvadratisk hus), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} og {{ui:houseRoof.type.mansard}} med en bratt nedre del, og {{ui:houseRoof.type.shed}}.

![De seks taktypene side om side.](shot:house-roofs)

Skriv inn størrelsen på huset, målt utenpå veggene, i {{ui:houseRoof.length}} og {{ui:houseRoof.width}}: {{ui:houseRoof.overhang}} legges til hele veien rundt, og {{ui:houseRoof.pitch}} bestemmer høyden. Du kan også endre størrelsen med håndtakene, da følger takvinkelen med.

Taket er massivt. For et lys inni bruker du {{ui:editor.tool.hollow}} med åpen underside. {{ui:inspector.surfaceTexture}} med {{ui:surfaceTexture.roof}} dekker det med spon eller takstein, og takvinduer og skorsteiner lander på de skrå flatene.

### En vindusramme

{{ui:shape.windowFrame}} er en flat ramme med like store åpninger, målt på millimeteren: et kontorvindu i skala N, en rekke fabrikkvinduer, et vindu med sprosser. Du finner den under {{ui:library.section.architecture}}. {{ui:prop.width}} og {{ui:windowFrame.windowHeight}} er vinduets yttermål, {{ui:windowFrame.depth}} tykkelsen. Den ligger på ryggen, slik den skrives ut.

- {{ui:windowFrame.columns}} og {{ui:windowFrame.rows}}: 3 og 1 er tre åpninger side om side, 1 og 3 tre åpninger over hverandre, 2 og 3 et vindu med seks ruter.
- {{ui:windowFrame.border}} er bredden rundt åpningene, {{ui:windowFrame.divider}} bredden på sprossene mellom dem.

Åpningene deler det som er igjen og er like store. Linjen under {{ui:windowFrame.divider}} viser lysåpningen for hver åpning. Er det ikke plass, sier den hvor mange åpninger som får plass, og rammen forblir lukket til de får plass. Den advarer også når en kant eller sprosse er tynnere enn 0,4 mm, én linje fra en vanlig dyse. Kant og sprosser beholder bredden når du endrer størrelsen senere, skrevet inn eller med håndtakene.

Eksempel: 18 × 8 mm med 3 åpninger side om side, 1 mm kant og 0,8 mm sprosser gir åpninger på 4,8 × 6 mm.

### En leider med ryggbøyler

{{ui:shape.cagedLadder}} er en fast leider med ryggbeskyttelse for modellsiloer, tanker og industribygg, bygget av målene i millimeter. Du finner den under {{ui:library.section.architecture}}. Den står oppreist med veggen bak seg og blir ett sammenhengende legeme. {{ui:cagedLadder.height}} er leiderens høyde: en høyere leider får flere trinn, og setter du {{ui:cagedLadder.cageEnd}} høyere også, får ryggbeskyttelsen flere bøyler. {{ui:cagedLadder.cage}} slår ryggbeskyttelsen av eller på; bøylene sitter i begge ender og jevnt imellom.

Linjen under {{ui:cagedLadder.firstRung}} gir den frie bredden, antall trinn og bøyler og dybden fra veggen, og varsler når noe ikke får plass eller er tynnere enn 0,4 mm.

Eksempel: 45 mm høy, 4,8 mm bred, vanger og trinn 0,65 mm, et trinn hver 3. mm fra 3 mm gir 14 trinn og 3,5 mm fritt; en ryggbeskyttelse fra 15 til 42 mm med bøyler høyst 9 mm fra hverandre har bøyler ved 15, 24, 33 og 42 mm.

### En inngangstrapp

{{ui:shape.entryStairs}} er en kort trapp med repos foran en hevet dør i en modellbygning, bygd ut fra målene i millimeter. Du finner den under {{ui:library.section.architecture}}. Den står med veggen bak seg og blir ett sammenhengende legeme, en egen del å printe og lime foran døren. {{ui:entryStairs.rise}} er reposets høyde, terskelen: flere {{ui:entryStairs.risers}} gjør hvert trinn lavere og trappen lengre, reposet blir der det er.

{{ui:entryStairs.style}} er massiv betong (lukkede trinn) eller åpent tre (planker mellom to vanger). {{ui:entryStairs.railing}} setter stolper og en håndlist på venstre, høyre eller begge sider, sett når man går opp, med en stolpe ved hvert trinn. Linjen under {{ui:entryStairs.landing}} gir høyden på hvert opptrinn, bredden totalt og hvor langt trappen stikker ut fra veggen.

Eksempel (skala N): 3,6 mm til terskelen i 3 opptrinn, 6,5 mm fri bredde, inntrinn på 1,3 mm og et repos på 4 mm gir tre opptrinn på 1,2 mm og 6,6 mm fra veggen; med 4 opptrinn blir reposet på 3,6 mm.

### En plattform med gitterrist

{{ui:shape.gratingPlatform}} er et repos eller en gangbane for industribygninger i modell, med en gitterrist av stål som dekke og rekkverk rundt. Den passer godt sammen med leideren med ryggbøyler og inngangstrappen. Du finner den under {{ui:library.section.architecture}}. Den ligger flatt slik den printes og blir ett sammenhengende legeme. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} og {{ui:gratingPlatform.frame}} bestemmer dekket; risten fyller feltet innenfor rammen av seg selv.

![Tre deler til modelljernbanen: leideren med ryggbøyler, inngangstrappen og plattformen med gitterrist og rekkverk.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} er et relieff på en plate (stavene står på et massivt underlag, {{ui:gratingPlatform.reliefDepth}} dypt, for svært små skalaer) eller åpen (ekte åpninger mellom stavene, alle festet til rammen). Når du bytter mellom dem, blir grunnflaten, oversiden og rekkverket de samme. Bærestavene fordeles jevnt, så hver åpning er minst {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} dreier mønsteret 90°. Linjen under {{ui:gratingPlatform.minimum}} gir antall staver, den virkelige åpningen og avstanden mellom tverrstavene, og varsler når stavene eller åpningene i en åpen rist, eller rekkverket, er tynnere enn utskriftsminimumet.

Hver kant har sin egen bryter for rekkverk. {{ui:gratingPlatform.postSpacing}} er den største avstanden mellom stolpene; {{ui:gratingPlatform.midrail}} og {{ui:gratingPlatform.toePlate}} legger til en list midt på og en plate nederst. {{ui:gratingPlatform.opening}} lar det være en åpning i rekkverket på én kant for en leider eller trapp, med en stolpe på hver side; {{ui:gratingPlatform.openingOffset}} måles fra venstre ende av kanten foran og bak og fra bakre ende av venstre og høyre kant.

Eksempel (skala N): 12 × 8 mm med en ramme på 0,8 mm, rekkverk på alle fire kanter og en åpning på 4 mm, 2 mm fra hjørnet på venstre kant, midt på den korte kanten. Bærestaver på 0,3 mm med åpninger på minst 0,5 mm gir 7 staver med 0,54 mm åpning, og tverrstaver med høyst 1,5 mm avstand gir 6 av dem, 1,49 mm fra hverandre.

### En gittermast

{{ui:shape.latticeTower}} gir deg delene til en antennemast i et modellandskap. Du finner den under {{ui:library.section.architecture}}. Under {{ui:latticeTower.part}} velger du {{ui:latticeTower.section}}, {{ui:latticeTower.top}} med en hylse for antennens rør, {{ui:latticeTower.basePlate}} eller {{ui:latticeTower.topPlate}}. På ekte master står beina ofte 30 cm fra hverandre: i målestokk 1:10 er det 30 mm under {{ui:latticeTower.face}}.

![En sammensatt antennemast av bunnplate, seksjon og topp ved siden av enkeltdeler på byggeplaten, med innstillingene for gittermasten til høyre.](shot:lattice-tower)

Deler med samme verdier for {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} og tapper passer oppå hverandre. Tappene på beina til den ene delen går inn i hullene under den neste. Skriv ut en bunnplate, så mange seksjoner du vil og en topp, og sett dem sammen. 0 under {{ui:latticeTower.pin}} utelater tapper og hull.

{{ui:latticeTower.bracing}} bestemmer hvordan beina er forbundet. Feltene er jevnt fordelt, og ingen er høyere enn {{ui:latticeTower.bay}}. En stor verdi for {{ui:latticeTower.end}} lar beina være frie i begge ender, for eksempel til et fundament.

For å sette delene sammen i designet justerer du dem etter midten og løfter hver del til foten står oppå beina under den. Da står tappene i hullene.

## Rørklemme

{{ui:shape.pipeClamp}} omslutter et rør eller en stang og strammes med skrue og mutter. Du finner den under {{ui:library.section.connections}}. Den ligger flatt slik den printes, med røret loddrett og skruen vannrett.

![En rørklemme i ett stykke, med lomme for mutteren i det ene øret.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} bytter mellom {{ui:pipeClamp.onePiece}} og {{ui:pipeClamp.twoHalves}} (to motstående spalter og to skruer). {{ui:pipeClamp.strap}} lager en halv ring med to flate veggører, gjennomgående hull og valgfri forsenkning for skruehodet (ingen mutterlomme, kun ett rør). Slå på {{ui:pipeClamp.singleEar}} for en etthullsklammer med øre bare på én side. Med {{ui:pipeClamp.slots}} (bare for ett rør) skjæres smale spor i hele hullets bredde, slik at ringen bøyer seg i stedet for å bli belastet når du trekker den over et stort rør; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} og {{ui:pipeClamp.slotDepth}} styrer dem, og yttervegget beholder alltid minst 1,2 mm. {{ui:pipeClamp.pClip}} bygger et tynt bånd nesten hele veien rundt kabel eller rør, med to avrundede fliker oppå hverandre på samme side skilt av {{ui:pipeClamp.gap}}; én veggskrue går gjennom begge flikene inn i veggen (kun ett rør, ingen forsenkning eller mutterlomme).
- {{ui:pipeClamp.spacer}} (bare med {{ui:pipeClamp.strap}}) legger til en egen plate mellom klammer og vegg, slik at røret står ut fra veggen med {{ui:pipeClamp.spacerThickness}}. Den har samme omriss og samme skruehull som klammeren og ligger ved siden av, klar til utskrift. Velg tilsvarende lengre skruer.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} og {{ui:pipeClamp.wall}} bestemmer ringen; {{ui:pipeClamp.widthAlongPipe}} er boksens høyde.
- {{ui:pipeClamp.gap}} er spalten skruen lukker, og {{ui:pipeClamp.screwSize}} velger hull, forsenkning og mutterlomme fra M3 til M8.
- {{ui:pipeClamp.earLength}} forlenger ørene utenfor ringen slik at skiver får plass (ikke for {{ui:pipeClamp.pClip}}). Hullet blir i midten, og øret blir aldri kortere enn skruen og lommene krever.
- {{ui:pipeClamp.sinkHead}} og {{ui:pipeClamp.nutPocket}} kan slås av hver for seg for et vanlig hull på den siden.
- {{ui:pipeClamp.diameter2}} over 0 setter en andre ring med egen diameter ved siden av den første, for to rør side ved side: i ett stykke har hver ring sin egen spalte og skrue i enden, som to halvdeler går én spalte gjennom begge ringene og det sitter en skrue i hver ende. {{ui:pipeClamp.screwRows}} setter flere skruer side ved side på en bred klemme; bredden vokser med.

Linjen under {{ui:pipeClamp.parts}} viser hvilken skrue (ISO 4762) og mutter du skal kjøpe, eller hvilke veggskruer for et veggklammer eller et P-klips. {{ui:pipeClamp.widthAlongPipe}} stopper ved den minste bredden som gir plass til skruehodet eller mutterlommen, som står oppgitt under feltet, slik at legemet forblir lukket.

## Nøkkelhullsoppheng

{{ui:shape.keyhole}} er bilderammens nøkkelhull som et eget hull, så enhver del kan henge på en spiker eller skrue i veggen. Du finner det under {{ui:library.section.holes}}. Det er åpent nede: sett det i baksiden av en del som ligger på utskriftsplaten, med undersiden mot platen. Skruehodet går gjennom det runde hullet, så glir delen ned til hodet hekter seg bak kanten.

- {{ui:prop.keyholeHead}} er det runde hullet til hodet; kammeret bak kanten er like bredt. {{ui:prop.keyholeLength}} er hele nøkkelhullet, fra enden av det runde hullet til enden av sporet.
- {{ui:prop.keyholeShank}} er det smale sporet til skruens skaft, {{ui:prop.keyholeLip}} kanten hodet hekter seg bak, og {{ui:prop.keyholeDepth}} hvor dyp lommen er. La minst 1,5 mm materiale stå over den.

Sett ovenfra peker sporet bort fra deg: drei formen så den peker mot toppen av delen slik den henger. Kammerets flate tak er en kort bro, som skrives ut uten støtte.

![Et nøkkelhullfeste som hull, med hodehull, sporlengde, skaftspor og leppe i egenskapene.](shot:keyhole)

## Byggeklosser

Under {{ui:library.section.bricks}} har biblioteket byggeklosser som passer på knottene på klossene du allerede har: plater, klosser, fliser, grunnplater, skråklosser, runde klosser, kjegler, hjørneplater, buer og klosser med hull. Hver oppføring er et utgangspunkt; i egenskapene lager du hvilken som helst størrelse av den. Delene bygges etter målene systemet har brukt i flere tiår: 8 mm fra knott til knott, en plate 3,2 mm høy og en kloss tre plater høy. Bare enkle deler lages, uten tekst på knottene og uten merkenavn.

![En byggekloss på 2 × 4 på en plate med knotter og klossens innstillinger: type, vanlig størrelse, lengde og bredde i knotter, høyde i plater.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} Tannhjul og hjul dreier på din egen krysaksel gjennom krysshullet sitt; et tannhjul har 8 tenner per knott av størrelsen sin, så to tannhjul griper i hverandre når avstanden mellom akslene er halvparten av størrelsene deres lagt sammen: to på 3 knotter ved en avstand på 3 knotter. Skriv ut tannhjul og hjul liggende. På et tannhjul dreier {{ui:prop.boreRotation}} krysshullet i grader uten å flytte tennene, og knappen ved siden av setter en halv tanns forskyvning med ett klikk.

{{ui:library.section.bricksAdapter}}: tre deler som får din egen form til å passe på klosser. {{ui:brick.type.studHoles}} og {{ui:brick.type.undersideHole}} er utskjæringer: still dem i flukt med den flate undersiden av formen din, og grupper begge. {{ui:brick.type.studHoles}} skjærer ett hull for hver knott og passer til enhver flat underside, også mellom skrå vegger. {{ui:brick.type.undersideHole}} skjærer ut hele hulrommet i en plate på én gang og lar rørene stå; {{ui:brick.plates}} bestemmer hvor dypt. {{ui:brick.type.looseStuds}} er til en flat overside: sett dem på, grupper begge, og klosser kan klikkes på der. {{ui:brick.play}} gjelder for alle tre.

{{ui:brick.type.axleHole}}: en aksel går loddrett gjennom platen der fire knotter møtes. {{ui:brick.type.gutter}} har en renne på langs i stedet for knotter, {{ui:brick.type.steps}} stiger bakover én rad om gangen. {{ui:brick.type.figure}} er et lite menneske i ett stykke som står på to knotter. {{ui:brick.plates}} gjør den til et barn eller en voksen, og nesen viser hva som er foran. {{ui:brick.type.movingFigure}} er det samme mennesket i fire deler: skriv dem ut slik de ligger, og trykk på hodet og armene til de klikker. Da kan hodet dreies og armene svinge. {{ui:brick.play}} gjør leddene løsere eller strammere.
Passer på knottene til byggeklossene du allerede har.

- {{ui:brick.type}} bytter hva slags del det er. En plate, en kloss, en flis og en grunnplate er alle {{ui:brick.type.block}}: de skiller seg bare i høyde, knotter og underside.
- {{ui:brick.commonSize}} velger straks en vanlig størrelse. {{ui:brick.length}} og {{ui:brick.width}} teller knotter, {{ui:brick.plates}} teller plater: 1 er en plate, 3 en kloss. Linjen under oppgir størrelsen i mm og, for skråklosser, vinkelen.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} gir en flis, {{ui:brick.studs.center}} en forskjøvet plate. {{ui:brick.hollow}} gir rørene som griper knottene under; slått av er undersiden massiv som på en grunnplate.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} dobler alt, {{ui:brick.scale.mini}} halverer det. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} tilpasser pasningen til skriveren din: Skriv først ut en 2 × 2-kloss og prøv den på klosser du har. For stram: øk med 0,05; for løs: senk. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} Verdien stiller du inn under {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} Ved normal størrelse er 1,2 mm vanlig, og fra 1,5 mm berører veggene knottene under. Prøv på én kloss først: tykkere vegger gjør klosser tyngre å ta fra hverandre. {{ui:brick.playForAll}} gir også veggtykkelsen videre.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

Rammen følger innstillingene. Unntatt ved fri størrelse tar det å dra i rammen eller skrive inn en størrelse nærmeste hele knotter og plater, så delen aldri strekkes og fortsatt passer på andre klosser. Skriv ut klosser med knottene opp og uten støtter.

## Pil

{{ui:shape.arrow}} er en flat pil som viser en retning, for eksempel hvilken vei en knott dreies. Legg den på en flate og lag den hevet eller nedsenket som en hvilken som helst form.

![En rett og en buet pil. Den buede er valgt, og innstillingene dens står til høyre.](shot:arrow-shape)

- En rett pil peker langs lengden; {{ui:prop.arrowHeadWidth}} er bredden. En buet pil går med klokken rundt en sirkel: {{ui:prop.diameter}} er ytterkanten på spissen, {{ui:prop.arrowAngle}} er hvor langt den går.
- {{ui:prop.arrowShaft}} og {{ui:prop.arrowHead}} bestemmer formen, {{ui:prop.arrowDouble}} legger til en spiss til, og {{ui:prop.arrowReverse}} snur retningen på en buet pil.

## Egg

{{ui:shape.egg}} under {{ui:library.section.basic}} er først et massivt egg. Under {{ui:prop.eggParts}} velger du i stedet to hule halvdeler, for eksempel til å gjemme godteri i til påske, eller en takkete sprekk.

- {{ui:prop.width}} og {{ui:prop.height}} er alltid målene på det lukkede egget; to deler side ved side tar mer plass. {{ui:prop.eggWidest}} bestemmer hvor høyt over bunnen egget er bredest. {{ui:prop.eggBase}} får det til å stå støtt; uten den berører et egg i ett stykke nesten ikke utskriftsplaten. {{ui:prop.eggHole}} er et hull for en snor gjennom spissen, i et egg i ett stykke tvers gjennom til bunnen.
- Egget deles i to halvdeler ved det bredeste punktet. {{ui:eggParts.screw}}: en gjenge holder dem sammen ({{ui:prop.pitch}} bestemmer hvor grov den er). {{ui:eggParts.slip}}: friksjon holder dem. {{ui:eggParts.click}}: en vulst klikker inn i et spor. Et slikt egg er minst 20 mm bredt og 30 mm høyt; et mindre egg forstørres til den størrelsen.
- {{ui:eggParts.hinge}}: egget åpnes og lukkes som en eske. Skriv ut begge halvdelene slik de står, sett dem sammen og skyv en bit 1,75 mm filament gjennom hengselet som stift; linjen under {{ui:prop.eggParts}} sier hvor lang. Foran klikker en vulst på plass ({{ui:prop.eggBead}} bestemmer hvor hardt), og den lille fliken over den åpner egget. Halsen har en fast lengde her.
- {{ui:prop.eggNeck}} er hvor langt den nedre halvdelen går inn i den øvre; en lengre hals holder bedre. {{ui:prop.bearingClearance}} er rommet mellom dem på hver side: mer hvis halvdelene sitter for stramt, mindre hvis de sitter for løst. I et nytt egg starter den fra skriverens spillerom når du har målt det med pasningstesten (i kapittelet om utskrift), ellers fra 0,2 mm. Halvdeler som skyves sammen, starter fra halvparten, for bare friksjonen holder dem. Når de klikkes sammen, er det {{ui:prop.eggBead}} og ikke spillerommet som bestemmer hvor hardt de lukker: mindre hvis de ikke klikker sammen, mer hvis de går for lett fra hverandre.
- {{ui:eggParts.crack}}: et spor går i sikksakk rundt egget; {{ui:prop.eggCrackWidth}} og {{ui:prop.eggCrackDepth}} bestemmer det. {{ui:eggParts.broken}}: to hule skall med takkete kanter som passer inn i hverandre, uten en skjøt som holder dem. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} og {{ui:prop.eggCrackAt}} former sprekken i begge tilfeller.
- Egget tegnes med så mange sider som størrelsen krever. Slå av {{ui:prop.sidesFollowSize}} for å stille inn {{ui:prop.sides}} selv, fra 32 til 512 i trinn på fire; verdien gjelder hele veien rundt og nedenfra og opp. Halvdeler som går inn i hverandre, blir aldri grovere enn størrelsen krever, slik at plassen mellom dem beholdes. Det eksakte legemet er alltid rundt.

Halvdeler og skall står side ved side, klare for utskrift; {{ui:inspector.separateParts}} gjør dem til to objekter. De er allerede hule, og {{ui:prop.bentTubeWall}} bestemmer hvor tykke de er. I alle sine former er egget et eksakt legeme, og STEP-eksporten skriver det slik. Et egg i ett stykke huler du ut med {{ui:editor.tool.hollow}}; har det en sprekk og veggene vokser {{ui:shell.direction.inward}}, blir det samtidig til et nett av trekanter. {{ui:prop.eggPointedCeiling}} er på som standard slik at innsiden smalner til en spiss og de runde endene skrives ut uten støtte; slå den av for et rundt hulrom som utsiden.

![Foran et egg i to halvdeler som skrus sammen, bak det et egg i ett stykke med en takkete sprekk, ved siden av innstillingene med bredde, høyde, deler og bredeste punkt.](shot:egg)

På hule halvdeler og knuste skall skjærer {{ui:shell.openWall}} gjennomgående Voronoi-celler gjennom begge delene, mens skjøteringen, koblingen, hengselleddene, åpnetappen, en flat bunn og snorhullet forblir hele. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} og {{ui:shell.openWallShuffle}} styrer mønsteret; {{ui:shell.openWallSupportFree}} er på fra start og peker toppen av hver celle oppover i utskriftsretningen slik at veggene skrives ut uten støtte. Når {{ui:shell.openWall}} slås på, slås {{ui:prop.eggPointedCeiling}} av for jevn veggtykkelse helt ut i tuppene (du kan når som helst slå det på igjen).

![Et hengslet egg med åpen Voronoi-vegg, begge halvdelene side om side klare til utskrift ved siden av innstillingene.](shot:egg-open-wall)

## Profilstang

{{ui:shape.profileBar}} under {{ui:library.section.basic}} er en rett stang med tverrsnittet til en konstruksjonsprofil, til rammer, skinner og avstivninger. {{ui:prop.profileBarType}} velger tverrsnittet: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} eller {{ui:profileBar.insert}}.

- {{ui:prop.width}} og {{ui:prop.height}} er de ytre målene på tverrsnittet, {{ui:prop.length}} er lengden på stangen. {{ui:prop.profileBarWeb}} er tykkelsen på den stående delen, {{ui:prop.profileBarFlange}} tykkelsen på platene på tvers, og {{ui:prop.profileBarRadius}} runder av hjørnene mellom dem. En I-bjelke som er like bred som høy, er en H-bjelke. I U-profilen er steget bunnen og flensene de to sidene.
- {{ui:profileBar.c}}: som {{ui:profileBar.u}}, men de to sidene ender i korte lepper som vender innover igjen, slik det brukes i metallbygg. {{ui:prop.profileBarLipLength}} er hvor langt en leppe når inn, målt utenfra; leppene er like tykke som sidene ({{ui:prop.profileBarFlange}}). Profilen står på leppene, så bare toppen skrives ut som bro.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} har DIN-skinnen på 35 mm, 7,5 eller 15 mm høy. Den ligger på de to flensene, og {{ui:prop.profileBarHat}} er det utvendige målet på den hevede delen. Hold {{ui:prop.profileBarFlange}} nær originalen, så klips fortsatt passer, og gjør {{ui:prop.profileBarWeb}} større hvis skinnen skal bære noe: plast bøyer seg før stål.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} har 20, 30 og 40 mm med et spor på hver side. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} og {{ui:prop.profileBarBore}} kan endres. Sporene varierer mellom produsenter, så mål mutrene dine først. 20 × 40 mm har to spor på hver lange side og ett på hver korte side.
- {{ui:profileBar.insert}}: skyves inn fra enden i sporet på profilen {{ui:profileBar.slotted}} og lukker det i flukt med utsiden. {{ui:prop.profileBarSize}} sier hvilken profil den passer til, og {{ui:prop.snapFitClearance}} er mellomrommet på hver side. Den ligger på den brede siden, så den skrives ut uten støtter. For andre spor endrer du bredden, høyden og de to tykkelsene.
- {{ui:prop.profileBarFill}} i innstillingene for en {{ui:profileBar.slotted}} legger en massiv stang ved siden av som fyller et spor helt til bunnen. Den følger profilens størrelse og lengde, og {{ui:prop.profileBarFillPlay}} er mellomrommet på hver side. Den skyves inn fra enden og skrives ut uten støtte. Sletter du profilen, blir fyllingen værende, så den kan skrives ut alene; kopier den til flere spor.
- {{ui:prop.profileBarSnap}} er et deksel som klikker inn i sporet utenfra: de to beina griper bak leppene på begge sider. {{ui:prop.profileBarSnapGrip}} er hvor langt de når bak hver leppe. Press den inn fra den ene enden til den andre; ta den ut ved å skyve et lite skrujern inn mellom deksel og leppe og løfte. Den skrives ut liggende på dekselet uten støtte og kan kappes til hvilken som helst lengde.
- Skal en stang gli i en annen del, kopierer du den, gjør kopien til et hull og grupperer den med delen. {{ui:prop.profileBarClearance}} gjør tverrsnittet til hullet større på hver side; lengden blir den samme, så la hullet stikke litt ut av delen i endene.

Hver profil er et eksakt legeme: du kan avrunde og avfase kantene, og STEP-eksporten skriver den som det.

![De ni profilene side om side: I, T, U, C, Z og L, DIN-skinnen, sporprofilen og sporinnsatsen.](shot:profile-bar)

![En sporprofil med de to fyllingene ved siden av: den massive og dekklisten som klikker inn.](shot:profile-bar-fillers)

## Bølgeplate

{{ui:shape.corrugatedSheet}} under {{ui:library.section.architecture}} er til tak og vegger på modellhus, haller og skur. {{ui:prop.corrugatedType}} velger tverrsnittet: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} eller {{ui:corrugated.seam}}.

- {{ui:prop.width}} og {{ui:prop.height}} er de ytre målene på tverrsnittet, {{ui:prop.length}} går langs bølgene. {{ui:prop.corrugatedThickness}} er tykkelsen på selve platen.
- {{ui:prop.corrugatedPitch}} er avstanden fra den ene bølgetoppen til den neste. Det er alltid plass til et helt antall over bredden, så platen bygges med den nærmeste avstanden som passer; linjen under innstillingen viser den. Begge kantene ender flatt: legg to plater side om side, og mønsteret fortsetter.
- {{ui:corrugated.rPanel}} og {{ui:corrugated.agPanel}} er de to platene som de fleste metallbygninger i Nord-Amerika er kledd med. Begge starter med forholdene til den ekte platen: en avstand på 9,6 ganger høyden for R-panelet (12 til 1 1/4 tomme) og 12 ganger for Ag-panelet (9 til 3/4 tomme). Gjør platen et helt antall avstander bred, så stemmer de nøyaktig.
- Små bølger kan skrives ut liggende. Still en plate med store bølger på høykant, på enden, ellers trenger bølgetoppene støtte.

Platen er et eksakt legeme: du kan skjære hull i den og avrunde kantene, og STEP-eksporten skriver den som det.

![De seks bølgeplatene side om side: bølge, trapesplate, ribbeplate, R-panel, Ag-panel og stående fals.](shot:corrugated-sheet)

## Edelsten

{{ui:shape.gemstone}} under {{ui:library.section.basic}} lager edelstener til smykker og dekorasjon. {{ui:prop.gemCut}} velger mellom seks slip: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} eller glatt {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} setter bredden på den flate toppen som andel av bredden, {{ui:prop.gemGirdle}} tykkelsen på kanten i millimeter og {{ui:prop.gemCrown}} kroneandelen på hel spiss sten.
- {{ui:prop.gemFlatBack}} er på som standard for liming og utskrift uten støtte. Slå av for hel spiss sten, som skrives ut med støtte eller opp ned på tafelet.
- For en passende innfatning: dupliser stenen, gjør den litt større, gjør den om til et hull og grupper med underlaget.

Hvert slip er et eksakt legeme der kanter kan avrundes og STEP-eksport fungerer rent.

![De seks slipene side om side.](shot:gemstone)

## Formbar sylinder

{{ui:shape.shapedCylinder}} under {{ui:library.section.basic}} er en sylinder der over- og undersiden kan hvelve seg ut eller inn, hver for seg. Sett ovenfra kan den også være en oval, en D eller en bønne.

- {{ui:prop.shapedEdge}} er høyden på veggen. Den blir stående mens {{ui:prop.shapedTop}} og {{ui:prop.shapedBottom}} flytter midten av de to sidene. Du kan også dra i prikkene over midten.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} for en skål med jevn tykkelse, eller {{ui:shapedBottomMode.mirror}} for en linse.
- {{ui:prop.shapedTopRim}} og {{ui:prop.shapedBottomRim}} runder av kantene. {{ui:prop.shapedOpening}} gjør den til en ring eller en hylse, og {{ui:prop.shapedWall}} er lik hele veien rundt.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} og {{ui:prop.shapedFullness}} former omrisset: 100, 50 og 0 er den vanlige sirkelen eller ovalen.

Den er et eksakt legeme: du kan hule den ut, bruke den som hull og runde av kantene, og STEP-eksporten skriver den slik.

![Fire formbare sylindere: en kuppel, en skål, en ring og en bønneformet.](shot:shaped-cylinder)

## Kulebane

{{ui:shape.marbleTrack}} under {{ui:library.section.systems}} er en banedel til en kulebane. {{ui:marbleTrack.type}} er {{ui:marbleTrack.straight}} eller {{ui:marbleTrack.curve}}; en kurve på mer enn 360° er en spiral. Skriv ut noen deler og sett dem sammen.

- {{ui:marbleTrack.slope}} er hvor mye banen faller, jevnt hele veien: 6 % er 6 mm på 100 mm. Linjen under feltet viser fallet fra den ene enden til den andre. En spiral bygges bratt nok til at kulen får plass under vindingen over.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} for kuler, {{ui:marbleTrack.flat}} for små biler. For en bil skriver du inn bredden i {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} og {{ui:marbleTrack.wall}} bestemmer tverrsnittet. Det står loddrett i begge ender uansett helning, så alle deler med de samme tre verdiene passer sammen, rette eller buede, runde eller flate.
- {{ui:marbleTrack.pinHole}} er to hull i hver ende. Stikk korte biter av 1,75 mm filament inn i dem for å feste to banedeler i hverandre; linjen under innstillingen sier hvor dype hullene er. Hvis skriveren din lager små hull for trange, gjør du dem litt større.
- {{ui:marbleTrack.solid}} fyller rommet under banen, slik at den skrives ut uten støtte. Det kan slås på opptil 350°; en spiral trenger støtte.

Når du endrer en innstilling, blir den øvre enden der den er. Endre størrelsen med innstillingene: drar du i håndtakene, strekkes banen, og da passer ikke endene til de andre lenger.

Vil du bygge en hel bane i editoren, flytter du den øvre enden av neste del inntil den nedre enden av den forrige, i samme høyde. Banen er et eksakt legeme: du kan runde av kantene, og STEP-eksporten skriver den slik.

![Kulebaner: en rett med rund renne, en med flat bunn, en kurve og en spiral.](shot:marble-track)

## Panelskala

{{ui:shape.panelScale}} under {{ui:library.section.enclosure}} lager skalastreker og oppreiste tall for dreieknapper og skyvebrytere på frontplater. Kroppen består bare av streker, valgfri bue og tall uten bunnplate (standard 0,6 mm høy): solid for opphøyd trykk eller {{ui:inspector.hole}} for forsenket gravering.

- **{{ui:panelScale.type.dial}}:** streker på en bue med {{ui:panelScale.diameter}}, {{ui:panelScale.angle}} (30° til 360°) og valgfri {{ui:panelScale.arc}}.
- **{{ui:panelScale.type.linear}}:** streker langs {{ui:panelScale.length}} med {{ui:panelScale.numbers}} til venstre, høyre eller skjult.
- **Verdier og utsparinger:** still inn {{ui:panelScale.from}}, {{ui:panelScale.to}}, {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} og {{ui:panelScale.textSize}}. {{ui:panelScale.addShaftHole}} eller {{ui:panelScale.addSliderSlot}} legger til et vanlig hull for gruppering med frontplaten.
