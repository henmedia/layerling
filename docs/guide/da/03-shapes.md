---
title: Placering og justering af former
summary: Formbiblioteket, dimensioner med tal og håndtag, farve, rotation, spids og snoing.
---

Enhver del i layerling starter med en form. Af dem bygger du alt andet: former supplerer hinanden, skærer hinanden ud eller samles til en ny form.

## Tilføj en form

Klik på {{ui:editor.addShape}} i båndet. Formbiblioteket åbnes.

![Formbiblioteket. Hvert lille billede er gengivet fra formens virkelige geometri.](shot:shape-menu)

Biblioteket er én liste i afsnit, fra {{ui:library.section.basic}} til {{ui:library.section.bricksAdapter}}, hvert med antallet af former i det. Et klik på et afsnits navn folder det sammen, og browseren husker, hvad du har foldet sammen; første gang er alle åbne. Øverst står under {{ui:library.recent}} de fire former, du sidst har sat ind. Søgefeltet finder en form på dens navn og på andre ord for den, også på engelsk og tysk: "USB" finder {{ui:shape.port}}. Mens du skriver, vises kun afsnit med et hit; et tomt felt bringer dine sammenfoldede afsnit tilbage, som de var. {{ui:myShapes.title}} øverst fylder kun én linje, indtil du gemmer en form der. {{ui:library.foldAll}} under søgefeltet folder alle afsnit sammen på én gang og bliver til {{ui:library.openAll}}; med {{ui:library.chooseSections}} kan du sætte kryds ved, hvilke afsnit biblioteket overhovedet viser, til dem du aldrig bruger. Et skjult afsnit bliver i søgningen, så dets former stadig er lette at finde, og linjen nederst fortæller, hvor mange der er skjult, og henter valget frem igen. Former markeret som favoritter vises også under {{ui:library.favorites}} lige efter {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} og {{ui:library.favorites}} kan også foldes sammen og skjules under {{ui:library.chooseSections}}, og folder du {{ui:myShapes.title}} sammen i hånden, skjules knapperne også. En udskrivbar oversigt over alle former med plads til noter finder du under [Alle former på én gang](#alle-former-pa-en-gang).

Biblioteket lukker efter hver form, du vælger. Med titellinjen flytter du det derhen, hvor det ikke dækker det sted, du sigter mod, for eksempel over egenskabspanelet; et dobbeltklik på titellinjen sætter det tilbage under sin knap, og hvor du lod det stå, husker browseren. Nålen i titellinjen holder biblioteket åbent, mens du sætter flere former efter hinanden. Med venstre, højre og nederste kant og de to nederste hjørner trækker du dens størrelse op, så bred og høj, som din skærm tillader; den husker browseren også, og et dobbeltklik på en kant sætter den tilbage. Trækker du biblioteket smalt, udelader det navnene og viser kun billederne; navnet vises, når du peger på en form.

Vælg en form. Den hænger nu på din musemarkør og lander hvor du klikker. Flyt den over en form og den lægger sig ned på fladen under markøren, også skrå, ligesom Cruise i Tinkercad; over den tomme plade lander den på arbejdsplanet. [[Esc]] annullerer placering. Et værktøj der venter på et klik, såsom målebåndet, vinkelmåleren, en note, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} eller kantværktøjerne, slås fra når du vælger en form, så klikket placerer formen. Den anden vej, hvis du slår et af disse værktøjer til, lægger formen sig ned igen. Hvis du hellere vil have formen til at dukke op i midten af pladen, kan du slå placering ved klik fra i indstillingerne (område {{ui:workspace.controls}}, kontakt {{ui:workspace.cruise}}).

På en flade fanges formen i fladens midte, når markøren kommer tæt på, ligesom ved et hjørne eller en kant; hold [[Alt]] nede for at sætte den hvor som helst. Trækker du den fra biblioteket over på en flade, lander den altid i midten, med [[Alt]] der, hvor du slipper. Midten af et hul fanger den på samme måde.

Hvad biblioteket tilbyder:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (tre til fireogtyve sider), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (dens side buer indad til en trompet som en pseudosfære eller udad til en kuppel; {{ui:prop.curvedConeTop}} og {{ui:prop.curvedConeBend}} indstiller det, og som ethvert eksakt legeme kan den udhules og afrundes), {{ui:shape.pyramid}} (med tre til fireogtyve sider, så også tresidet), {{ui:shape.trapezohedron}} (3 til 24 sider med dobbelt så mange flade drageflader; standard er 5 som en tisidet terning, og med 3 sider og en højde på omkring 1,0607 gange bredden bliver det en terning, der står på sit hjørne; {{ui:prop.trapezohedronTopFlat}} og {{ui:prop.trapezohedronBottomFlat}} skærer den ene eller begge spidser fladt af til diamant- eller ædelstensformer), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (en kuppel, der bliver smallere op til en rund spids, og hvis højde falder med kvadratet på afstanden fra aksen), {{ui:shape.head}} (et glat hoved- eller hjelmemne uden ansigt, visir og øjenhuller, som du kan bygge en cosplay-hjelm eller en mannequin af; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} og {{ui:prop.headTop}} former det fra et æg over en klokke til et lige rør, det er så langt, som du gør det, og det kan udhules, forskydes og skæres med som ethvert eksakt legeme), {{ui:shape.egg}} (et massivt æg eller med {{ui:prop.eggParts}} to hule halvdele til at fylde med slik, som skrues, stikkes eller klikkes sammen og står side om side, klar til print; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} og {{ui:prop.eggHole}} former det videre; {{ui:eggParts.crack}} og {{ui:eggParts.broken}} giver det en takket revne, som en rille rundt om eller som to skaller), {{ui:shape.torus}}, {{ui:shape.sector}} og {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** {{ui:shape.loft}} fra ét omrids til et andet, for eksempel fra firkant til rundt, {{ui:shape.tube}}, {{ui:shape.bentTube}}, lavet af op til tolv lige stykker med bøjninger ind imellem, {{ui:shape.vase}}, {{ui:vase.purposePot}} og {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** {{ui:shape.counterbore}} og {{ui:shape.countersink}} til skruehoveder, {{ui:shape.teardrop}} til vandrette huller og {{ui:shape.port}} til USB-, HDMI-, DisplayPort- og RJ45-stik. {{ui:threadInsert.title}} og {{ui:magnetPocket.title}} skærer deres huller direkte ind i det legeme, du har valgt; de trækkes ikke ind i tegningen. Med {{ui:shape.keyhole}} hænger en del på et søm eller en skrue i væggen.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (gevindstang, skrue, møtrik og gevindhul), {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} under en undersænket skrue, {{ui:shape.turningKnob}} (stjerne-, vinge-, viser- eller riflet greb til købt bolt, møtrik, indsats eller aksel), det print-in-place {{ui:shape.hinge}}, {{ui:shape.foldingHandle}} (et bærehåndtag, der kan klappes fladt, printet i ét stykke), {{ui:shape.dovetail}} og {{ui:shape.pipeClamp}}. Mere i [Gevind og mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** {{ui:shape.screwBoss}} til varmeindsatser og selvskærende skruer, {{ui:shape.snapFit}} med sin lås, {{ui:shape.latch}} og {{ui:shape.rib}} eller knudepladen. Mere i [Gevind og mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}}, {{ui:shape.knurl}} til greb og {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} er en NEMA 17-motor i fuld størrelse, til at bygge et beslag eller et kabinet omkring. {{ui:shape.linearRail}} er en MGN9- eller MGN12-skinne i fuld størrelse med sin vogn.
- **{{ui:library.section.systems}}:** Gridfinity-bakke og -grundplader med {{ui:shape.gridfinity}}, {{ui:shape.toolInsert}}, {{ui:shape.sbcBoard}}, en enkortscomputer i fuld størrelse at bygge et kabinet omkring, {{ui:shape.fan}}, radial- og aksialblæsere, hvis skruehuller og luftåbninger kan nå gennem en væg, {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}} og {{ui:shape.marbleTrack}} med lige stykker, kurver og spiraler.
- **{{ui:library.section.wallSystem}}:** {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} og {{ui:shape.skadisBoard}} til hulplader med slidser på 5 × 15 mm i et raster på 40 mm, plus {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} og {{ui:shape.skadisSnapPeg}} samt {{ui:shape.frenchCleat}} og {{ui:shape.shelfConnector}} til enhver væg. Mere i [Gevind og mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, også langs en cirkelbue eller din egen kurve, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}} og {{ui:shape.qrCode}}. Mere i [Tekst](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.patties}}, en plade med mønster til skabeloner og stempler, og {{ui:shape.pictureFrame}}.
- **{{ui:library.section.helpers}}:** {{ui:shape.ruler}}, som kun er et måleværktøj og aldrig vises i en eksport.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (i ni stilarter til vinduer, døre, tage og skilte), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} og {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** byggeklodser med de almindelige knopper i alle størrelser: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, skråklodser, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} samt store og mini-klodser.

Du får en trekant på to måder: {{ui:shape.polygon}} med tre sider er en ligebenet trekant, Tinkercads "Roof", og {{ui:shape.wedge}} er en retvinklet trekant. Begge er ægte trekantede prismer. For et trekantet hul, kopier formen, gør kopien mindre, markér den som et hul og justér den med {{ui:editor.tool.centerOnWorkplane}} eller {{ui:editor.tool.align}}. {{ui:editor.tool.align}} centrerer et tresidet {{ui:shape.polygon}} omkring dets eget geometriske centrum i stedet for begrænsningsboksen, mens {{ui:editor.tool.centerOnWorkplane}} og {{ui:shape.wedge}} bruger begrænsningsboksen, den mindste kasse der omslutter formen, så en halveret firkant stadig tæller som en hel firkant. Kommandosøgningen ([[Ctrl]]+[[K]]) finder også begge former under "triangle", og polygonet under "roof". Kilens egenskaber viser også {{ui:prop.wedgeAngle}}, vinklen på dens skrå side i forhold til pladen. Skriv en vinkel, så ændres højden til at passe ved samme bredde; det er praktisk, når et arbejdsplan på en flade skal stå skråt.

{{ui:shape.cove}} er en liste til et indvendigt hjørne: to flade sider ligger mod væggene, og siden imellem dem er hul. Når {{ui:prop.width}} og {{ui:prop.height}} er ens, er hulningen en kvartcirkel, der går glat over i begge vægge som en afrundet indvendig kant; {{ui:prop.coveRadius}} gør den fladere. Af sig selv løber hulningen ud i ingenting i begge ender; {{ui:prop.coveLand}} skærer de to tynde ender lige af, så de kan printes, og en afrunding har en kant at tage fat i. Den ligger langs sin længde som {{ui:shape.wedge}} og er et eksakt legeme, så affasninger, afrundinger og STEP-eksporten virker på den.

{{ui:shape.roof}} i biblioteket er netop den polygon med tre sider, sat ind allerede liggende på en flad side som et tag, med spidsen opad. Håndtaget øverst ændrer trekantens højde, mens dens grundlinje bliver på pladen, håndtagene forneden bredden og længden. Dens tre sider bliver, som de er; til et andet antal sider tager du {{ui:shape.polygon}}.

På {{ui:shape.pyramid}} følger {{ui:prop.length}} og {{ui:prop.width}} med, når du ændrer {{ui:prop.sides}}, så en grundflade med lige lange sider forbliver ligesidet: med tre sider og 20 mm bredde er hver side af trekanten 20 mm lang. Spidsen eller topfladen står over midten af grundfladen. En pyramide med et ulige antal sider fra et ældre design beholder sit udseende, indtil du ændrer {{ui:prop.sides}} én gang.

{{ui:shape.slot}} kan være smallere i den ene ende end den anden, for eksempel til en afskærmning over en rem mellem to remskiver. Under {{ui:inspector.properties}} sæt {{ui:prop.slotSmallEnd}}; den store ende er lige så bred som kapslen, og siderne løber lige fra den ene bue til den anden. {{ui:prop.slotCentreDistance}} er afstanden mellem de to buers centre, det er hvor langt fra hinanden remskiverne er. Skift den lille ende og centerafstanden bevares, kapslen bliver længere eller kortere. Den spidse kapsel forbliver også en eksakt form, til runder og STEP.

{{ui:shape.sector}} er en skive, som du skærer ind med {{ui:prop.sectorAngle}} (1 til 360°) som en urviser, fra klokken tolv og med uret. {{ui:prop.innerDiameter}} gør den til en ring eller et ringstykke (ved 0 forbliver delen massiv), og {{ui:prop.sectorEndRadius}} runder de to ender op til en halvcirkel: det giver et buet langhul, for eksempel til skærmbeslag og andre dele, der drejes og spændes fast. Slå {{ui:prop.sectorRound}} fra, så bliver cirklerne til polygoner med det antal {{ui:prop.sides}}, du indstiller (3 til 64, et hjørne klokken tolv), for eksempel et stykke af en sekskant. Diameter og højde sætter du som på cylinderen. Rammen forbliver den fulde cirkel, så formen drejer om cirklens midte.

{{ui:shape.cylinder}} kan skæres tilbage på samme måde: under 360° efterlader {{ui:prop.cylinderAngle}} et stykke som af en lagkage, fra klokken tolv med uret. Indstillinger, der ikke virker på et stykke, som siderne, er så skjult. Stykket forbliver et eksakt legeme.

{{ui:prop.boxFrame}} gør {{ui:shape.box}} til en åben ramme i ét trin: kun stængerne langs de tolv kanter bliver tilbage. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} og {{ui:prop.boxFrameZ}} bestemmer åbningen, som går igennem i alle tre retninger; det, der er tilbage af bredde, længde og højde, danner stængerne, til at begynde med 2 mm tykke. En kasse med hældning, indsnævring eller tilspidsning kan ikke være en ramme, så kontakten er grå dér. Rammen forbliver et eksakt legeme til afrundinger og STEP. En åbning på 0 udelader de snit, der kræver den: med {{ui:prop.boxFrameZ}} på 0 bliver kassen et firkantrør. En {{ui:shape.roundedBox}} kan også være en ramme: hjørneafrundingen afrunder rammens lodrette yderkanter, afrundingen af top og bund yderkanterne rundt om top og bund, og hver åbning holder mindst så stor afstand til siderne, toppen og bunden. Ud over hjørneprikken indstiller en prik foran afrundingen af topkanterne; på en almindelig {{ui:shape.box}} gør det første træk den til en {{ui:shape.roundedBox}}. I egenskaberne for en almindelig {{ui:shape.box}} gør {{ui:prop.cornerFillet}} og {{ui:prop.topBottomFillet}} det samme som de to prikker, med et tal. Hjørnerne i alle tre åbninger, på alle seks sider, afrundes på én gang: som de udvendige hjørner, så længe {{ui:prop.boxFrameInnerLinked}} er slået til; slået fra afrunder {{ui:prop.boxFrameInnerRadius}} dem for sig, hver åbning op til halvdelen af dens smalleste side. Med {{ui:prop.boxFrameInnerEach}} får hver åbning sin egen skyder: top og bund, for og bag, venstre og højre. På et firkantrør, altså med {{ui:prop.boxFrameZ}} på 0 og runde hjørner, holder {{ui:prop.boxFrameEven}} væggen lige så tyk ved hjørnerne som langs siderne, og væggen må så være tyndere end {{ui:prop.cornerFillet}}; slået fra er den aldrig tyndere.

{{ui:shape.polygon}} har skyderen {{ui:prop.cornerFillet}} under {{ui:prop.sides}} og et trækpunkt på modellen, ligesom {{ui:shape.roundedBox}}. Én radius gælder for alle hjørner, uanset antal sider. Den angives i millimeter, så en strakt polygon beholder runde hjørner; den største værdi er der, hvor nabohjørnernes rundinger mødes, og 0 er den almindelige polygon.

{{ui:prop.polygonFlat}} drejer polygonen en halv side, så en flad side vender fremad i stedet for et hjørne. Længde og bredde måles på rammen om polygonen: en ottekant rører den ellers med fire hjørner, så begge mål går fra hjørne til hjørne; med kontakten slået til rører den rammen med fire flade sider, og begge mål går fra flade til flade, altså nøglevidden. En sekskant har så sine flade sider foran og bagved i stedet for til venstre og højre. Når du skifter, bliver legemet, som det er, og de to tal følger med.

## Alle former på én gang

Alle bibliotekets former i deres sektioner, hver med billede og navn. Knappen over oversigten udskriver den for sig selv eller gemmer den som PDF; på udskriften er der en linje under hver form til dine egne noter.

Alle former med hver indstilling, dens område og virkning findes også i [formkataloget (PDF)](https://layerling.com/downloads/layerling-shapes-da.pdf).

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.box}} | En rektangulær klods til vægge, plader og kabinetter. Slå {{ui:prop.boxFrame}} til for en åben ramme af tolv stænger, eller rund kanterne med {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | En klods hvor side-, top- og bundkanter allerede er afrundede. Brug {{ui:prop.cornerFillet}} og {{ui:prop.topBottomFillet}} for blødere kanter, eller slå {{ui:prop.boxFrame}} til for en afrundet ramme. |
| {{ui:shape.cylinder}} | En rund søjle, skive eller tap. Sænk {{ui:prop.cylinderAngle}} under 360° for at skære et lagkagestykke ud. |
| {{ui:shape.shapedCylinder}} | En cylinder hvis top og bund buer udad som kupler eller indad som skåle eller linser. {{ui:prop.shapedOpening}} gør den til en ring. |
| {{ui:shape.slot}} | En afrundet stang eller et langhul med halvcirkelformede ender, også praktisk til rembeskyttelser. {{ui:prop.slotSmallEnd}} gør den ene ende smallere, mens {{ui:prop.slotCentreDistance}} bevares. |
| {{ui:shape.ellipse}} | En oval søjle eller skive, hvor længde og bredde kan indstilles hver for sig. |
| {{ui:shape.polygon}} | En ligesidet søjle med 3 til 24 sider til trekanter, sekskantede møtriklommer og mangekanter. {{ui:prop.polygonFlat}} drejer en flad side fremad. |
| {{ui:shape.wedge}} | En retvinklet kile til ramper, afstivere og skrå beslag. Indtast en {{ui:prop.wedgeAngle}}, så tilpasser højden sig automatisk ved samme bredde. |
| {{ui:shape.cove}} | En hul buet liste, der afrunder et indvendigt hjørne, hvor to vægge mødes. {{ui:prop.coveLand}} flader de tynde kanter lidt ud, så de printer pænt. |
| {{ui:shape.profileBar}} | En bjælke med I-, T-, U-, C-, Z-, L-, DIN-skinne-, notprofil- eller notindsats-tværsnit, valgt under {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | En massiv kugle til knopper, kugleled og runde afslutninger. |
| {{ui:shape.cone}} | En spids eller fladtoppet kegle til tragte, fødder og dyser. Hold {{ui:prop.topRadius}} på 0 for en skarp spids, eller hæv den for en flad top. |
| {{ui:shape.curvedCone}} | En kegle hvis side buer indad som en trompet eller udad som en kuppel, formet med {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | En pyramide med 3 til 24 sider, hvor grundfladen forbliver ligesidet, når du ændrer {{ui:prop.sides}}. Hæv {{ui:prop.topWidth}} over 0 for en flad top. |
| {{ui:shape.trapezohedron}} | En form med 6 til 48 rombeformede flader til ædelsten eller terninger, som starter som en tisidet terning. {{ui:prop.trapezohedronTopFlat}} og {{ui:prop.trapezohedronBottomFlat}} skærer spidserne flade. |
| {{ui:shape.gemstone}} | En pyntesten i rund-, smaragd-, princess-, pære-, marquise- eller cabochonslibning. Slå {{ui:prop.gemFlatBack}} til for at gøre bunden flad til limning og print uden støtte. |
| {{ui:shape.roof}} | Et saddeltag der ligger fladt på sin grundflade. Træk i det øverste håndtag for at ændre rygningens højde, mens bunden bliver på byggepladen. |
| {{ui:shape.roundRoof}} | En liggende halvcylinder på sin flade side til buer, tunneller og afrundede låg. |
| {{ui:shape.halfSphere}} | En kuppel på flad bund til fødder, knapper og runde kapper. |
| {{ui:shape.paraboloid}} | En glat kuppel der spidser til mod en afrundet spids, god til reflektorer, næsekegler og fødder. |
| {{ui:shape.head}} | En glat hoved- og hjelmform uden ansigtstræk til cosplay-hjelme eller stativer. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} og {{ui:prop.headTop}} former den fra æg til rør. |
| {{ui:shape.egg}} | Et massivt æg eller to hule printbare halvdele, der skrues, skubbes, klikkes, hængsles eller knækkes fra hinanden under {{ui:prop.eggParts}}. {{ui:prop.eggBase}} får det til at stå oprejst. |
| {{ui:shape.torus}} | En rund ring eller donut til greb, pakninger og øjer. {{ui:prop.torusTube}} bestemmer ringens tykkelse, og {{ui:prop.torusHollow}} gør den til et hult rør. |
| {{ui:shape.sector}} | Et fladt lagkagestykke, en ringbue eller en buet slids skåret med {{ui:prop.sectorAngle}}. Tilføj {{ui:prop.innerDiameter}} for et ringstykke og {{ui:prop.sectorEndRadius}} for at runde enderne. |
| {{ui:shape.arrow}} | En flad pil til retningsvisning på knapper, låg og kabinetter. Skift {{ui:prop.arrowStyle}} mellem {{ui:arrow.straight}} og {{ui:arrow.curved}}, eller tilføj {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.loft}} | En jævn overgang mellem to forskellige omrids, som firkantet til rund til slangeadaptere. Indstil {{ui:prop.loftWall}} for en hul kanal og {{ui:prop.loftSmooth}} for en S-kurve. |
| {{ui:shape.tube}} | Et lige hult rør eller en bøsning med rund, firkantet, sekskantet eller ottekantet profil. Indtast to af {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} og {{ui:prop.bentTubeWall}}, så følger den tredje. |
| {{ui:shape.bentTube}} | Et rør eller en U-kanal bygget af op til tolv lige stykker og bøjninger til føringer og kabler. En U-kanal kan også få et {{ui:prop.uChannelLid}}. |
| {{ui:shape.pipeFitting}} | Bøjning (15° til 180°), samlemuffe, T-stykke eller Y-stykke (30° til 60°) til udsugning og slangeadaptere med valgfri muffe ({{ui:pipeFitting.connection.socket}}) eller studs ({{ui:pipeFitting.connection.spigot}}) i hver ende. |
| {{ui:shape.vase}} | En beholder med eget omrids, ribber, vrid og overflademønstre til vaser og kurve. Slå {{ui:prop.vaseVaseMode}} til for print i én ubrudt spiralvæg. |
| {{ui:vase.purposePot}} | En urtepotte med {{ui:prop.vaseDrainHoles}} i bunden og valgfri matchende {{ui:prop.vaseSaucer}}, inderpotte eller vægbeslag. |
| {{ui:prop.vaseLamp}} | En støttefri lampeskærm i kegle-, klokke-, kuppel-, lanterne- eller tromleform med fatningsholder eller fod. {{ui:prop.vaseLampBulb}} tjekker om din pære passer indeni. |

**{{ui:library.section.holes}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.counterbore}} | Et trindelt {{ui:inspector.hole}}, der sænker en cylinderskrue (DIN 912) under overfladen. Vælg {{ui:prop.screwHoleSize}} eller slå {{ui:prop.screwHoleSlot}} til for justeringsrum. |
| {{ui:shape.countersink}} | Et kegleformet {{ui:inspector.hole}}, der lader en undersænket skrue (DIN 7991) flugte med overfladen. Slå {{ui:prop.screwHoleBothSides}} til for at undersænke en plade fra begge sider. |
| {{ui:shape.teardrop}} | Et vandret skrue-{{ui:inspector.hole}} med en 45° spids top, så vandrette huller printer rent uden at hænge eller kræve støtte. |
| {{ui:shape.port}} | En udskæring som {{ui:inspector.hole}} til paneler til USB, HDMI, DisplayPort, RJ45, lyd, panelknapper, XT60 eller D-Sub-stik. Vælg {{ui:prop.portPreset}} og tilføj {{ui:prop.portClearance}}, så stikkene passer i printede vægge. |
| {{ui:shape.keyhole}} | Et nøglehuls-{{ui:inspector.hole}} til bagsiden af en del, så den glider over en vægskrue eller et søm og hænger fladt. |
| {{ui:threadInsert.title}} | Skærer et matchende bundhul til en indsmeltningsbøsning af messing direkte ind i den valgte krop. Vælg {{ui:threadInsert.size}} og klik på en flade for at placere det. |
| {{ui:magnetPocket.title}} | Skærer en forsænket lomme med en mindre limbrønd nedenunder til en rund magnet direkte ind i den valgte krop. Vælg {{ui:magnetPocket.size}} og klik på en flade for at placere den. |

**{{ui:library.section.connections}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.thread}} | Bygger en gevindstang, skrue, møtrik eller indvendigt gevind som {{ui:inspector.hole}} i metriske, tomme-, rør- eller flaskemål under {{ui:inspector.threadRole}}. Tilføj {{ui:prop.clearance}}, så printede gevind drejer let. |
| {{ui:shape.washer}} | En flad rund skive efter ISO 7089 til at fordele skruetryk eller skabe afstand mellem dele, indstillet via {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | En hvælvet pynteskive, der giver en undersænket skrue et pænt leje på træ eller paneler, tilpasset med {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | En drejeknap til købte bolte, møtrikker, indsatser eller aksler. Vælg ydre form under {{ui:prop.turningKnobGrip}} og lommen til beslaget under {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | Et print-på-plads hængsel med stift, uden stift, konisk, aftageligt eller klikbart, med valgfrie skruehuller. {{ui:prop.hingeClearance}} holder det letgående, og {{ui:prop.hingeAngle}} viser hvordan det folder. |
| {{ui:shape.foldingHandle}} | Et print-på-plads bærehåndtag, der folder fladt ind mod en væg eller ned i en fordybning under {{ui:foldingHandle.mount}}. {{ui:foldingHandle.play}} styrer hvor let leddet løsner sig. |
| {{ui:shape.dovetail}} | En glidende svalehalesamling, der låser to dele sammen i én retning. Duplikér den som et {{ui:inspector.hole}} med {{ui:prop.dovetailClearance}} for at skære den tilsvarende rille. |
| {{ui:shape.pipeClamp}} | En bøjle til ét eller to rør eller kabler. Skift {{ui:pipeClamp.parts}} mellem {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} og {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.screwBoss}} | En rund skruetårn med affaset skruehul til indsmeltningsmøtrikker eller selvskærende skruer i kabinetter. Vælg {{ui:prop.screwBossFastener}} og tilføj {{ui:prop.screwBossGussets}} til at afstive høje tårne. |
| {{ui:shape.snapFit}} | En fjedrende klikkrog med modstykke, så låg klikker i uden skruer. Vælg {{ui:prop.snapFitPart}} for begge eller én halvdel, og brug {{ui:prop.snapFitRetainAngle}} for fast eller aftagelig lås. |
| {{ui:shape.latch}} | En udvendig kasselås af to vægstifter og en klikbøjle. Vælg {{ui:prop.snapFitPart}} for begge sammen eller hver for sig, og tilpas lågsamlingen med {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | En lige afstivningsribbe eller trekantet hjørnestøtte, der styrker tynde vægge og bunde. Slå {{ui:prop.ribFoot}} til for en bredere fod mod vridning. |
| {{ui:shape.panelScale}} | Skalastreger og opretstående tal til frontplader i stilen {{ui:panelScale.type.dial}} eller {{ui:panelScale.type.linear}} under {{ui:panelScale.type}}. Skift til {{ui:inspector.hole}} for at forsænke den, og brug {{ui:panelScale.addShaftHole}} eller {{ui:panelScale.addSliderSlot}} til en matchende udskæring. |
| {{ui:shape.tyre}} | Et dæk til modelbiler, lastbiler og traktorer. Vælg et {{ui:wheel.preset}}, eller skriv en rigtig {{ui:wheel.designation}} og en {{ui:wheel.scale}}, og indstil så tværsnittet, {{ui:tyre.tread}} og {{ui:tyre.text}}. {{ui:wheel.addRim}} lægger den fælg i, der passer til. |
| {{ui:shape.rim}} | Fælgen til et dæk med de samme mål, med eger eller en skive under {{ui:rim.style}}, et nav med {{ui:rim.bolts}} og {{ui:rim.cap}} og et {{ui:rim.axle}} til en rund, D-formet, firkantet eller sekskantet aksel. {{ui:wheel.addTyre}} lægger det dæk på, der passer til. |

**{{ui:library.section.mechanics}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.spring}} | En skrue-, bølge- eller urværks-spiralfjeder til printede dele der skal fjedre, valgt under {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Bygger lige-, skrå-, pile-, kegle-, indvendige-, tandstangs-, snekke-, snekkehjul- og skraldetandhjul under {{ui:inspector.gearType}}. Sammenkobler du tandhjul, skal de have samme {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | Placerer en matchende snekke og et buet snekkehjul direkte i indgreb til kompakte vinkeldrev med høj udveksling. |
| {{ui:shape.hirth}} | En fortandet koblingsskive, der låser sammen med en vendt kopi af sig selv i faste vinkler. Skift {{ui:prop.hirthProfile}} til {{ui:hirth.profileSaw}} for en envejsskralde. |
| {{ui:shape.pulley}} | En GT2/HTD/T5/AT5-tandremsskive eller kileremsskive med flanger, nav og aksel- eller lejehul. Vælg remtype under {{ui:prop.pulleyGroove}} og tilføj et lejesæde under {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | En remskive med rund rille og sideflanger til snore, reb og kabler, eventuelt med {{ui:prop.pulleyBearing}}. |
| {{ui:shape.knurl}} | En rund grebscylinder med lige, krydsede eller bløde runde riller til knapper og værktøjsgreb, valgt under {{ui:prop.knurlPattern}}. |
| {{ui:shape.bearing}} | Et print-på-plads glideleje af to indespærrede ringe, der drejer uden støtte. Vælg en {{ui:prop.bearingPreset}} som 608 og finjuster {{ui:prop.bearingClearance}} til din printer. |

**{{ui:library.section.machineParts}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.stepperMotor}} | En målfast NEMA 17-steppermotorskabelon til beslag og kabinetter. Skift den til et {{ui:inspector.hole}} med {{ui:stepperMotor.clearance}} og {{ui:stepperMotor.pilotReach}} for automatisk at skære motoråbninger. |
| {{ui:shape.linearRail}} | En MGN9- eller MGN12-skinne i fuld størrelse med sin vogn, til at konstruere printere og andre maskiner. Træk vognen langs skinnen, og gør en af dem til et {{ui:inspector.hole}}, så skærer den sin plads og sine skruehuller. |

**{{ui:library.section.systems}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.gridfinity}} | Modulære Gridfinity-kasser, bakker og bundplader på 42 mm-gitteret, med skillevægge, etiketter, gribeflader og stablekanter, valgt under {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | En skræddersyet værktøjsindsats med lommer aftegnet fra et foto eller en SVG, klar til en skuffe eller en {{ui:toolInsert.base.gridfinity}}-bund. |
| {{ui:shape.sbcBoard}} | Målfaste skabeloner til Raspberry Pi, ESP32, Arduino og lignende kort til at bygge kabinetter omkring. Som {{ui:inspector.hole}} med {{ui:sbcBoard.reach}} skærer stikkene direkte gennem kabinetvæggen. |
| {{ui:shape.fan}} | Målfaste skabeloner til radialblæsere og aksialblæsere (som 5015 eller 4010) til luftkanaler og beslag. Sæt som {{ui:inspector.hole}} med {{ui:fan.inletReach}} og {{ui:fan.outletReach}} for at skære luft- og skrueåbninger. |
| {{ui:shape.vesaPlate}} | En flad monteringsplade med VESA-firehulsmønsteret på 75 × 75 mm eller 100 × 100 mm til skærme og mini-pc'er, valgt under {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | En print-på-plads kabelkæde rullet op i en spiral til bevægelige kabler, med valgfrie endeled. Vælg {{ui:energyChain.size}} og juster {{ui:energyChain.pinPlay}}, så leddene bevæger sig frit. |
| {{ui:shape.marbleTrack}} | Lige, buede eller spiralformede banestykker til kuglebaner og små legetøjsbiler, med styrestifthuller tilpasset filament. |

**{{ui:library.section.wallSystem}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.skadis}} | En hultavle-krogplade til 5 × 15 mm-slidser på et 40 mm-gitter, glat eller med J-krog, dobbeltarm, gaffel, hylde eller stifter under {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} forhindrer den i at løfte sig af. |
| {{ui:shape.skadisBin}} | En åben hultavlekasse med bagkroge, valgfri etiketholder, gribefordybninger og skillevægge. Slå {{ui:prop.skadisSnapLock}} til, så den bliver siddende, når du tager noget op. |
| {{ui:shape.skadisCup}} | En rund eller oval hultavlekop med bagkroge til kuglepenne, værktøj eller spraydåser. Sæt {{ui:prop.skadisFloor}} til 0 for at gøre den til en åben ringholder. |
| {{ui:shape.skadisBoard}} | En printbar hultavle med 5 × 15 mm-slidser på et 40 mm-gitter, vægafstandsstykker og letvægtsmønstre. Brug {{ui:prop.skadisSplit}}, når tavlen er større end dit printbed. |
| {{ui:shape.skadisRail}} | En bagplade med lodrette nøglehulsslidser på et 25 mm-gitter, der glider ned over runde eller ottekantede vægknopper, valgt under {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | En enkelt 20 mm rund vægknop med undersænket skruehul, der passer til {{ui:shape.skadisRail}}. Skru den fast på en væg eller plade for at hænge tilbehør på. |
| {{ui:shape.skadisOpenGrid}} | En modulær openGrid-vægplade på et 28 mm-cellegitter med lommer til kantsamlere. Vælg {{ui:skadis.openGridFull}} eller {{ui:skadis.openGridLite}} under {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | En frontplan klemme, der klikker ind i en 28 mm openGrid-celle, så du kan gruppere din egen holder på den. Tilpas den til pladen under {{ui:prop.skadisOpenGridType}} med {{ui:skadis.openGridSnapFull}} eller {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | En dobbeltsidet klemme, der klikker ind i kantlommerne på to tilstødende openGrid-plader for at låse dem kant mod kant. |
| {{ui:shape.skadisTClip}} | En kvartomdrejnings-hultavlelås, der låser gennem et {{ui:shape.skadisTClipSeat}} ind i en 5 × 15 mm-slids uden støtte. Vælg {{ui:skadis.tClipStandard}} eller {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | Det forsænkede sæde, der holder en {{ui:shape.skadisTClip}} på din egen del. Slå {{ui:prop.tClipSeatHole}} til og indstil {{ui:prop.tClipSeatWall}}, så gruppering automatisk skærer det runde monteringshul. |
| {{ui:shape.skadisJoiner}} | En flad bagplade med tappe, der bygger bro over samlingen bag to hultavler, så deres 40 mm-slidsgitter holder linjen. |
| {{ui:shape.skadisEdgeJoiner}} | En slank C-klemme, der glider over yderkanten hvor to hultavler mødes, uden at blokere nogen slidser. |
| {{ui:shape.skadisSnapPeg}} | En enkelt hultavlestift med indbygget topfjeder, der klikker ind i én 5 × 15 mm-slids og bliver siddende, når du løfter ting af. |
| {{ui:shape.frenchCleat}} | Et par indgribende skrå væglister, så tunge ting hænger sikkert og kan løftes lige af. Vælg begge lister eller én halvdel under {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | Et U-profilbeslag, der samler træ- eller printede plader til en reol som hjørne, T, kryds, lige eller 3D-hjørne under {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.text}} | 3D-tekst i indbyggede eller dine egne skrifttyper. Slå {{ui:prop.textCurved}} til for en cirkelbue eller {{ui:prop.textPath}} for at lægge tekst langs en fri kurve. |
| {{ui:shape.braille}} | Hævede følbare braillepunkter i størrelse efter ISO 17049 til etiketter og skilte. Skriv din tekst og vælg oversættelsen under {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | Et færdigt nøglerings- eller bagageskilt med hævet tekst, kant og øje i printbare farvelag. Slå {{ui:nameTag.flush}} til for at printe alle farver fladt med forsiden nedad. |
| {{ui:shape.iconTag}} | Et printbart skilt eller badge lavet af dit eget SVG-, PNG- eller JPG-ikon i farvelag, eventuelt med antal til at fylde en byggeplade. |
| {{ui:shape.qrCode}} | En 3D QR-kode til links, wifi-login eller visitkort, klar til tofarvet print. Vælg kun kode, hævet eller graveret under {{ui:qrCode.style}}. |

**{{ui:library.section.decorative}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.star}} | En mange-takket stjerne til pynt, stempler og udskæringer. Ændr {{ui:prop.starPoints}} og {{ui:prop.starInnerSize}} fra skarpe stråler til et kompakt emblem. |
| {{ui:shape.heart}} | Et 3D-hjerte til gaver, vedhæng og indlæg. {{ui:prop.heartTipFillet}} bløder den skarpe bundspids op, og {{ui:editor.tool.cookieCutter}} gør det til en kageudstikker. |
| {{ui:shape.crescent}} | En halvmåne til smykker, vedhæng og indlæg. {{ui:prop.crescentThickness}} gør buen tynd eller fyldig, og {{ui:prop.crescentTipFillet}} bløder de to spidser op. |
| {{ui:shape.patties}} | En plade fyldt med gentagne huller eller hævede figurer (bikage, gitter, striber, hjerter) til skabeloner, gitre og stempler. Vælg {{ui:prop.pattiesPattern}} og {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | En printbar ramme med fals, bagplade, fod eller vægophæng til billeder og litofaner. |

**{{ui:library.section.helpers}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:shape.ruler}} | En aktiv målelineal, der viser og ændrer størrelsen på berørende former direkte i visningen og aldrig eksporteres. Stil den oprejst for at måle højder. |

**{{ui:library.section.architecture}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:archPart.cat.cottage}} | Engelske cottage-døre, blyindfattede ruder med romber, delte stalddøre, øjenbrynskviste og stenskorstene til modelhuse i gængse modeltogsstørrelser. |
| {{ui:archPart.cat.klinker_stadthaus}} | Murstens-byhusvinduer, portåbninger, butiksfacader, murstensbuer og murafdækninger til modelanlæg. {{ui:archPart.addCutout}} tilføjer automatisk den matchende vægåbning. |
| {{ui:archPart.cat.viktorianisch}} | Viktorianske tvillingebuevinduer, skydevinduer, engelske butiksfacader, arkader og karnapper til historiske modelbygninger. |
| {{ui:archPart.cat.industrie}} | Støbejerns-fabriksvinduer, fabriksporte, skydedøre, savtaks-ovenlys og hule skorstene til industrimodeller. {{ui:archPart.addCutout}} tilføjer den matchende vægåbning. |
| {{ui:archPart.cat.western}} | Gamle western-saloon svingdøre, falske facader, verandadøre med halvtag og gavlindrammede vinduer til western-dioramaer. |
| {{ui:archPart.cat.gotik}} | Gotiske spidsbuevinduer med stavværk, tvillingelancetter, rosetvinduer, gavlportaler, skydeskår og vandspyd til borge og kirker. |
| {{ui:archPart.cat.schilder}} | Historiske kro-hængeskilte, våbenskjolde, galgeskilte og butiksskilte med din egen tekst. Slå {{ui:archPart.textBothSides}} til på hængeskilte. |
| {{ui:archPart.cat.klassisch}} | Klassiske europæiske buevinduer, vinduer med skodder eller blomsterkasser, runde okseøjer, fyldningsdøre, ladedøre og karnapper. {{ui:archPart.addCutout}} tilføjer den matchende vægåbning. |
| {{ui:archPart.cat.dach}} | Saddel-, trekant-, tønde- og pulttagskviste samt en hul skorsten, der sidder direkte på skrå tage. Tilpas taghældningen med {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | Et komplet modelhustag som saddel-, valm-, halvvalm-, mansard- eller pulttag under {{ui:houseRoof.type}}, designet til at printe fladt uden støtte. |
| {{ui:shape.corrugatedSheet}} | Bølgeplader til tage og facader i bølge-, trapez-, ribbe-, R-, Ag- eller stående fals-profil under {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | En flad vinduesramme med jævnt fordelte ruder målt i millimeter til modelbygninger. |
| {{ui:shape.cagedLadder}} | En opretstående fast stige til modelsiloer, tanke og industrivægge, med valgfri {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | En kort indgangstrappe til modelbygninger med repos øverst og valgfrit gelænder, i massiv beton eller åbent træ under {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | Et industrielt gangdæk med gelændere for hver kant og valgfrie stigeåbninger, i relief eller åben rist under {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | Delene til en antennemast, der passer oven på hinanden: en gittersektion, en top med muffe til et rør, en bundplade og en topplade. |

**{{ui:library.section.bricks}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:brick.entry.plate}} | En flad 1-plade høj byggeklodsplade (3,2 mm) med knopper på toppen og griberør underneden til gulve og tynde lag. |
| {{ui:brick.entry.tile}} | En glat 1-plade høj byggeklodsflise uden topknopper til færdige gulve, topflader og rene kanter. |
| {{ui:brick.entry.jumper}} | En flad forskydningsplade, hvor topknopperne sidder midt mellem gitterpunkterne, så øvre klodser flyttes en halv knop. |
| {{ui:brick.entry.corner}} | En L-formet hjørneplade, der fører vægge og kanter pænt rundt om 90°-hjørner. |
| {{ui:brick.entry.baseplate}} | En stor flad 16 × 16 knopper bundplade med massiv underside, der hviler direkte på et bord. |
| {{ui:shape.brick}} | En standard 3-plade høj byggeklods (9,6 mm) på 8 mm-knopgitteret. Juster {{ui:brick.play}}, så printede klodser klemmer helt rigtigt på din printer. |
| {{ui:brick.entry.slope}} | En klassisk 45° tagklods med én række topknopper til skrå tage og skrå kanter. |
| {{ui:brick.entry.slopeFlat}} | En blidt skrånende klods til flade tage, ramper og motorhjelme. |
| {{ui:brick.entry.slopeSteep}} | En høj 6-plade stejl tagklods til spidse gavle, tårne og stejle vægge. |
| {{ui:brick.entry.slopeInverted}} | En omvendt skråklods, hvor den skrå flade hælder indad nedadtil til udhæng, buer og skrog. |
| {{ui:brick.entry.ridge}} | En dobbeltsidet kipklods, der dækker toppen hvor to tagflader mødes. |
| {{ui:brick.entry.round}} | En cylindrisk 3-plade høj rund klods til søjler, tårne og tanke. |
| {{ui:brick.entry.roundPlate}} | En tynd cirkulær 1-plade høj rund plade til lygter, knapper og runde lag. |
| {{ui:brick.entry.cone}} | En tilspidset rund kegleklods med topknop til spir, raketter, skorstene og næser. |
| {{ui:brick.entry.arch}} | En bueklods med buet åbning underneden til broer, porte og arkader. |
| {{ui:brick.entry.steps}} | En trindelt byggeklods, der stiger én knoprække ad gangen bagud til miniaturetrapper. |
| {{ui:brick.entry.gutter}} | En knopfri rendeklods med en trugformet rille øverst til tagrender, spor eller kabelstyringer. |
| {{ui:brick.type.figure}} | En hel-støbt miniaturefigur, der står på to knopper med en næse som forside. Ændr {{ui:brick.plates}} for at lave et barn eller en voksen. |
| {{ui:brick.type.movingFigure}} | En firedelt byggeklodsfigur lagt fladt til print, så hovedet drejer og armene svinger efter samling. Juster {{ui:brick.play}} for strammere eller løsere klikled. |
| {{ui:brick.entry.pinHole}} | En bjælkeklods med vandrette runde stifthuller langs siden til aksler og samlestifter. |
| {{ui:brick.entry.large}} | En byggeklods i dobbelt størrelse (16 mm knopafstand) til store, letgrebne blokke og robuste byggerier. |
| {{ui:brick.entry.mini}} | En miniklods i halv størrelse (4 mm knopafstand) til kompakte mikromodeller og fine detaljer. |

**{{ui:library.section.bricksBuild}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:brick.entry.window}} | En høj 4-knopper bred vinduesramme (9 plader høj), der klikker direkte ind i klodsvægge. |
| {{ui:brick.entry.windowWide}} | En bred 6-knopper vinduesramme (6 plader høj) til brede husfacader og butiksvinduer. |
| {{ui:brick.entry.door}} | En fuldhøjde 4-knopper dørramme (18 plader høj), der passer til at byggeklodsfigurer kan gå igennem. |
| {{ui:brick.entry.fence}} | Et 4 knopper bredt stakithegn med tremmer (3 plader højt) til gelændere, haver og altaner. |

**{{ui:library.section.bricksMotion}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:brick.entry.gear}} | Et lille 2-knoppers tandhjul (16 tænder) med krydsakselhul, der passer på knopgitteret. Brug {{ui:prop.boreRotation}} til at rette tænderne ind på akslen. |
| {{ui:brick.entry.gearMedium}} | Et mellemstort 3-knoppers tandhjul (24 tænder) med krydsakselhul; to styk går rent i indgreb med 3 knoppers afstand. |
| {{ui:brick.entry.gearLarge}} | Et stort 5-knoppers tandhjul (40 tænder) med krydsakselhul til langsomme, stærke klodsdrev. |
| {{ui:brick.entry.wheel}} | Et 3-knoppers hjul med krydsakselhul til køretøjer og remskiver, formet til at printe fladt. |
| {{ui:brick.entry.axleHole}} | En 2 × 2-plade med et lodret akselhul centreret mellem fire knopper, så aksler kan gå lige igennem. |

**{{ui:library.section.bricksHinge}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:brick.entry.hinge}} | En kompakt 1 × 2 hængselplade; print to, vend den ene om og skub et stykke 1,75 mm filament igennem som stift. |
| {{ui:brick.entry.hingeWide}} | En bredere 2 × 4 hængselplade til tungere låger, ramper og foldevægge, samlet med en stift af 1,75 mm filament. |

**{{ui:library.section.bricksAdapter}}**

| Form | Hvad den bruges til |
| --- | --- |
| {{ui:brick.type.studHoles}} | Et gitter af knophul-udskæringer til at gruppere med en flad underside, så din egen form klikker fast på klodser. |
| {{ui:brick.type.undersideHole}} | Skærer hele den hule underside med griberør fra en byggeklodsplade ind i din egen form i ét trin. |
| {{ui:brick.type.looseStuds}} | Et gitter af løse knopper uden bundplade til at placere og gruppere på en flad overside, så klodser klikker fast ovenpå. |

## Formens indstillinger

Så snart en form er valgt, vises dens indstillinger til højre. Øverst er navnet; blyanten ved siden af ({{ui:outliner.rename}}) lader dig taste et nyt. [[Enter]] beholder det, [[Esc]] annullerer, og et tomt navn bringer formens standardnavn tilbage. Længere til højre låser hængelåsen formen mod utilsigtet flytning og øjet skjuler den; en låst eller skjult form viser sin knap fyldt med orange, så du ser tilstanden med et blik. Pilen yderst til venstre folder indstillingerne ned til deres titellinje. Kortene nedenfor folder ud og ind ved et klik på deres titel ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} og kortene til de særlige former); layerling husker hvilke du lod åbne, til næste form og næste besøg.

Indstillingerne sidder docket ved højre kant. Hvis de dækker noget du vil se, så træk dem i deres titellinje og de flyder hvor du slipper dem; de bliver der for den næste form også. Slip dem tilbage øverst til højre, eller dobbeltklik titellinjen, og de docker igen. Mens de flyder eller er foldet ned, flytter snap-trinnet sig fra bunden af indstillingerne til nederst til højre på arbejdsplanet.

![Indstillingerne for en cylinder: solid eller hul, diameter og højde som tal og som skyder.](shot:editor-overview)

- **{{ui:inspector.solid}} eller {{ui:inspector.hole}}:** En solid bliver, et hul tager materiale væk. Et klik på {{ui:inspector.solid}} åbner farverne; dine egne farver du blander der venter under {{ui:inspector.recentColors}} bagefter, de seneste otte. Mere i [Solider og huller](chapter:solids-and-holes). Knappenålen i rækken {{ui:inspector.keptColors}} gemmer den valgte farve for altid: Den står i en række for sig, nyere farver skubber den aldrig ud, og den samme nål slipper den igen; op til 21 farver gemmes i denne browser.
- **{{ui:inspector.transparent}}:** Lader dig se igennem formen, for eksempel for at finde en form bag den.
- **{{ui:inspector.finish}}:** Nederst ved farverne, til modeller der skal vises: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}} eller {{ui:finish.stone}}. Farven forbliver din: grå metal ligner stål, gylden messing; træ viser årringe på langs, sten en spættet struktur med årer. Herunder sætter {{ui:inspector.finishPresets}} som {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} eller {{ui:finishPreset.oak}} udseende og passende farve med ét klik. {{ui:finish.standard}} fjerner det. Det gælder kun visningen, som {{ui:inspector.transparent}}: udskriften, farven i filen og hver eksport forbliver, som de er.
- **{{ui:inspector.multicolor}}:** For en gruppe eller et bundt; [[Shift]]+[[M]] slår den til. Slået til vises hver del af gruppen i sin egen farve, også i en gruppe der er skåret med huller til én form (væggene et hul efterlader tager farven på den form de er skåret ind i). Hvor to dele af en gruppe ligger plant oven i hinanden, giver den del, der står højest i objektlisten, overlappet sin farve; i et bundt vises den mindste del der. At vælge en farve for gruppen slår det fra og farver hele gruppen; delene beholder underneden deres egne farver, så de kommer tilbage når den slås til igen. Et bundt har den slået til fra starten, og når den er slået fra vises og eksporteres bundtet i én farve. En gruppe kun af faste former, som du laver, har den slået fra fra starten og vises som ét legeme; grupper lavet før viser stadig deres deles farver. Slår du den til for en gruppe, starter de grupper, du laver bagefter, også med den slået til, indtil du slår den fra for en gruppe igen; browseren husker det. I en 3MF-eksport beholder hver del sin farve, så sliceren kan mappe delene til filamenter; OBJ bærer farverne på sine punkter, så kanten mellem to farver er lidt grovere der. Under knappen lister {{ui:inspector.partColors}} de massive dele af gruppen eller bundtet (ved mere end 12 vises ingen liste; huller udelades, og en gruppe skåret til ét mesh har ingen), hver med et farvefelt: ét valg omfarver kun den ene del, uden at åbne gruppen, og er ét skridt i Fortryd. Et {{ui:editor.tool.bundle}} i flere farver, som du grupperer med importerede emner eller med huller, beholder sine farver: gruppen begynder med kontakten slået til. Det gør en gruppe med et malet legeme i også.
- **{{ui:inspector.properties}}:** Dimensionerne og alt hvad der hører til denne form. For en cylinder diameter, højde og antal sider. For et rundt rør eller en ring er det {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (til en bøsning på en aksel med kendt størrelse) og vægtykkelsen: to af dem giver den tredje, i den rækkefølge du taster dem. Den du tastede sidst bliver, og den tredje følger med: væg 1 mm og derefter ydre diameter 30 mm giver en indre diameter på 28 mm. Så længe du ikke har tastet nogen af dem, gælder: Den ydre diameter bevarer boringen og ændrer væggen, den indre diameter bevarer den ydre og ændrer væggen, og en boring bredere end røret får den ydre diameter til at vokse med væggen. Rørets længde er dets højde. Et rør der ikke er rundt, efter at du har trukket en af dets sider, har siderne Længde og Bredde i stedet for den ene ydre diameter; der forbliver væggen, når du ændrer bredden. Under {{ui:prop.bentTubeProfile}} og {{ui:prop.bentTubeInnerProfile}} kan et lige rør også bruge {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} eller {{ui:bentTube.profileOctagon}} udvendigt eller indvendigt (målt over nøglevidden), eller {{ui:bentTube.innerNone}} til en massiv stang, ligesom {{ui:shape.bentTube}}. Også her får et indvendigt mål, der er bredere end røret, røret til at vokse med væggen. For et tandhjul tænderne, for en fjeder vindingerne. En værdi du har flyttet væk fra dens standard får en lille pil ved siden af sit navn: et klik tager kun den værdi tilbage, uanset hvad du ellers har gjort siden, i modsætning til Fortryd. Et dobbeltklik på en skyder gør det samme, her og for skyderne i arbejdsområdeindstillingerne. Trukket med musen snapper en længdes skyder til snap-trinnet, så en højde bliver i hele millimeter (ikke med gitteret fra, og ikke på korte skydere); en tastet værdi og piletasterne på skyderen forbliver nøjagtige. {{ui:inspector.saveDefaults}} nederst gør de aktuelle værdier til startværdier for denne formtype (det samme som {{ui:workspace.shapeDefaults}} i indstillingerne), og {{ui:inspector.resetDefaults}} går tilbage til appens egne. Med {{ui:prop.tubeBoreHole}} tæller boringen som et hul, når røret grupperes: den skærer så også væggen i det, røret grupperes med, så to rør i en T-samling åbner ind i hinanden. Et bøjet rør med en åbning har den samme indstilling. På et rundt rør med rund åbning udvider {{ui:prop.bellEnd}} den ene eller begge ender til en skydemuffe til endnu et rør med samme udvendige diameter, med {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (fra printerens målte spillerum) og en 45° stopkegle indvendigt. Med muffen nedad på byggepladen kræves ingen støtter, fordi den indvendige kegle er 45°, og muffen opad printer også fint; lav først et kort prøvetryk for at tjekke pasformen, og husk at printede samlinger ikke er garanteret lufttætte.
- **{{ui:inspector.makeEllipse}}:** Kun på en cylinder. En cylinder er altid rund: den har én diameter, og hvert håndtag ændrer begge sider sammen. For en oval, klik her og den bliver til en {{ui:shape.ellipse}} - den samme form, hvis længde og bredde du så sætter én ad gangen. En cylinder med fas, rund eller væg, en viklet, opskåret eller grupperet, eller en der allerede er gjort til et mesh, kan ikke ændres på denne måde; tag {{ui:shape.ellipse}} fra starten til dem.
- **{{ui:inspector.taper}}:** Forskellige størrelser foroven og forneden, for eksempel til en hældning eller en tragt. Med {{ui:inspector.keepProportions}} slået til ændres længde og bredde i samme ende sammen i det forhold, de har, så en kvadratisk top forbliver kvadratisk; top og bund forbliver adskilt. I en gruppe gælder værdierne for alle dele samlet; {{ui:group.edit}} viser en enkelt dels egne.
- **{{ui:inspector.twist}}:** Snoer toppen mod bunden eller flytter den sideværts. Det giver snoede søjler og hældende tårne. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Lader toppen falde mod den ene ende. {{ui:prop.slopeSide}} vælger enden, {{ui:prop.slopeEnd}} eller {{ui:prop.slopeAngle}} hvor lavt den går, og {{ui:prop.slopeCurve}} om toppen løber lige (0), buer op (over 0) eller hænger (under 0). Den anden ende beholder legemets højde, medmindre {{ui:prop.slopeFrom}} står på {{ui:slope.from.middle}}: så falder begge ender jævnt fra midten. {{ui:prop.sideDrop}} sænker begge længere sider, og midten beholder sin højde. Den orange prik på den lave ende trækker dens højde. Til et tag, der falder i længden, en rampe eller en skråt afskåret rørende. Findes på disse former: {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}}, {{ui:shape.tube}}, ring, {{ui:shape.wedge}}, {{ui:shape.roundRoof}}. Legemet forbliver eksakt til affasninger, afrundinger og STEP-eksport.
- **{{ui:inspector.narrow}}:** Set fra oven løber begge lange sider jævnt ind mod den ene ende. {{ui:prop.narrowSide}} vælger enden, {{ui:prop.narrowEnd}} dens bredde (0 giver en spids), {{ui:prop.narrowStart}} hvor indsnævringen begynder (0 % ved den brede ende, 50 % i midten), og {{ui:prop.slopeCurve}} om siderne løber lige (0), buer ud som en bådstævn (over 0) eller er trukket ind (under 0). Den orange prik på den smalle ende trækker dens bredde. Sammen med {{ui:inspector.slope}} bliver det en bug eller en ryg, der falder og løber ind på én gang. Findes på de samme former undtagen røret og ringen. {{ui:shape.box}}, {{ui:shape.wedge}} og {{ui:shape.roundRoof}} forbliver eksakte, de andre tegnes som et mesh.

![To kasser: oversiden af den blå skråner ned mod forsiden, og den orange bliver smallere mod begge ender.](shot:slope-and-narrow)

![En gruppe af en orange blok, en blå pind og et hul, skåret til én form. Med Multifarve slået til, forbliver pinden blå, blokken orange, og hullets vægge tager blokkens farve.](shot:group-multicolor)

Spids og snoing virker på de fleste grundformer. Specialiserede former som tandhjulet, gevindet, fjederen, Gridfinity, hængslet, pyramiden, bøjede rør, dråbehullet, stikåbningen, skruehovedskærerne, vasen, overgangen, navneskiltet og linealen udelader dem: de har faste mål af deres egne eller, som pyramiden, en top af sin egen i forvejen.

![En kegle hvis topradius og højde blev ændret: en lille pil ved hver tager værdien tilbage, og de to knapper nederst gemmer eller nulstiller formens standarder.](shot:property-reset)

Ved siden af en indstillings navn åbner et lille **i** ({{ui:inspector.showExplanation}}) forklaringen og lukker den igen, så forklaringerne ikke fylder, før du beder om dem. Når denne vejledning taler om linjen eller noten under en indstilling, er det denne forklaring, der menes. En Gridfinity-boks beholder størrelse, vægge, bund og fingerrender øverst og folder resten sammen i grupper, der åbnes på deres overskrift: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} og {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} husker det, du har ændret på denne form, som start for hver ny form af samme slags: målene, formens indstillinger og dens farve. Farv en cylinder grøn og tryk på knappen, så er hver cylinder, du tilføjer bagefter, grøn; de andre slags beholder deres egne farver. {{ui:inspector.resetDefaults}} stiller slagsen tilbage til det, programmet starter den med. Hvilke slags der har egne standarder, er markeret i indstillingerne under {{ui:workspace.shapeDefaults}}. Et nyt design, du starter fra startsiden, begynder også med dem; værdierne huskes i denne browser.

En spids eller hældende kasse, cylinder, ellipse, polygon, rør eller ring bevarer sin eksakte form, og det samme gør kapslen, stjernen, hjertet, halvmånen, cirkeludsnittet, bikuben, vinduesrammen, svalehalen, en rundet kasse uden rundede top- og bundkanter og en lige eller rund rifling (dens fasede ender smalles med den): fas og rund virker på den som på den almindelige form, og STEP-eksporten skriver den. Det samme gælder for en snoet form: dens tværsnit drejer nøjagtigt når det stiger, og siderne snor sig jævnt fra bund til top.

{{ui:inspector.slope}} får du på kassen, den rundede kasse, cylinderen, ellipsen, polygonet, røret, ringen, kilen og det runde tag. Kilen og det runde tag ligger langs deres dybde, så de hælder kun mod forsiden eller bagsiden. Det hældede legeme bevarer sin eksakte form, så fas og rund og STEP-eksporten virker på det som på den almindelige form; en hældning sammen med en spids, en snoing eller et hældende legeme, en hældning fra midten, sænkede sider, et cylinderstykke eller en rundet kasse, hvis lave ende levner for lidt plads til afrundingen af top og bund, bliver på visningens mesh.

{{ui:inspector.narrow}} får du på de samme former, bortset fra røret og ringen, hvis væg ellers ville blive tyndere på tværs end langs. En indsnævret kasse, og en kile eller et rundt tag der indsnævres, hældes eller begge dele, bevarer deres eksakte form på samme måde. For nu bliver resten kun et mesh i visningen: en indsnævret cylinder, ellipse, polygon eller rundet kasse, og en kasse der både hælder og indsnævres. Fas og rund og STEP-eksporten virker så på det mesh i stedet for på et eksakt legeme.


At taste er mere nøjagtigt end at trække. Alle talfelter tager et almindeligt tal, for en længde i millimeter. Bredde, længde, højde og diameter tager også procenter: tast "50 %" ind i en bredde på 40 mm og du får 20 mm. En procent står alene eller efter en parentes ("(40+10) %"); "10+10 %" læses ikke, da det kunne betyde 10,1 eller 11. For at gøre noget en tiendedel større, tast "110 %" eller "10*1,1". De beregner også: "15*3", "120-2*4" eller "(40+2)/2" giver 45, 112 og 21; x virker i stedet for *. En længde kan også tastes eller indsættes med sin enhed: "25 mm", "2,5 cm", "5/8 in" eller "1 ft 2 in" omregnes til feltets enhed, også i en beregning ("1 in + 3 mm"); et tal uden enhed gælder i feltets enhed. Feltet husker beregningen, i egenskabspanelet såvel som i dimensionsboksene omkring den valgte form: klik ind i det igen senere og formlen står der i stedet for tallet, så længe værdien stadig passer til den, og du ændrer den på stedet, "(140+2)/2" bliver til "(40+6)/2". Træk formen i et håndtag eller skalér den og formlen passer ikke mere, så feltet viser kun tallet igen. I et talfelt, du har klikket på, ændrer musehjulet og tasterne [[↑]] og [[↓]] værdien et trin, med [[Shift]] et større trin og med [[Alt]] et finere. I et felt for størrelse eller position går [[Shift]] i stedet et gittertrin, og ti trin når gitteret er slået fra. Det går også uden at klikke i et felt: hold museknappen nede på navnet på en værdi, fx "Bredde", og træk til venstre eller højre; værdien ændres, mens du trækker, med de samme taster som ved hjulet. Under {{ui:workspace.measurement}} i indstillingerne kan du også slå {{ui:workspace.showFieldStepButtons}} til for synlige −- og +-knapper ved talfelterne i egenskaberne og ved skyderne i værktøjsvinduerne (altid vist i {{ui:workspace.simpleMode}}). Et klik ændrer en længde med 0,1 mm, og andre felter som vinkler eller antal med ét eget trin. Hold knappen inde for at fortsætte; én fortrydelse tager hele trykket tilbage. [[Shift]], [[Ctrl]] og [[Alt]] skalerer trinnet ligesom piletasterne.

### Vælg farver

Et klik på {{ui:inspector.solid}} i egenskaberne for en form åbner farvekortet, med overskriften {{ui:inspector.color}}. Øverst viser det hexværdien af den farve, formen har nu. Klik på den for at skrive eller indsætte en farvekode som #5EBDDB (5ebddb og den korte #5bd virker også), og tryk [[Enter]]: formen får den farve, og er flere former valgt, får de den alle. [[Esc]] beholder den gamle farve. Under det ligger palettens færdige farver; et klik på en farver formen og lukker kortet. Peger du på et farvefelt i paletten eller blandt dine gemte eller seneste farver, vises farven med det samme som forhåndsvisning på formen i visningen uden at ændre den, før du klikker.

{{ui:inspector.custom}} åbner browserens farvevælger, til en farve af dine egne. Hvad den tilbyder afhænger af browseren: i Chrome og Edge har den et farvefelt, en skyder for nuancen, en pipette der tager en farve fra hvor som helst på skærmen, og værdien som HEX, RGB eller HSL, som du skifter mellem med pilene ved siden af den. Farven tæller, når du lukker vælgeren eller klikker uden for den.

En farve af dine egne, du blander der, venter bagefter under {{ui:inspector.recentColors}}, de seneste otte. Knappenålen i rækken {{ui:inspector.keptColors}} gemmer den valgte farve for altid: den står i en række for sig, nyere farver skubber den aldrig ud, og den samme nål slipper den igen; op til 21 farver gemmes i denne browser. Nålen er til farver af dine egne, palettens farver er altid der. Med flere farver valgt, eller med et hul, er der ingen enkelt farve at gemme.

Farverne i arbejdsområdet i indstillingerne har deres egen enklere vælger, med et farvefelt, en række færdige farver og et felt til hexværdien; se [Indstillingerne](chapter:view-and-workplane).

## Hvor rund er rund? Antal sider

Runde former som cylinder, kegle, rør, ellipse eller boringer har kontakten {{ui:prop.sidesFollowSize}} og skyderen {{ui:prop.sides}} i deres egenskaber. {{ui:shape.torus}} har to skydere: {{ui:prop.torusSides}} rundt om ringen og {{ui:prop.torusSteps}} rundt om røret. De følger størrelsen der også indtil du holder dem, så en stor torus viser ingen flader. Årsagen: til visning og til STL, 3MF og OBJ tegner layerling en cirkel som en polygon af mange små sider. Jo flere sider, jo glattere er den, og jo flere trekanter bruger den.

![To cylindre: den orange med kun 8 sider, den blå glat, og skyderen Sider i indstillingerne.](shot:side-count)

{{ui:prop.torusTube}} bestemmer, hvor tykt røret er set ovenfra. Højden trykker eller strækker kun røret, så en flad ring beholder sit hul; ved halvdelen af det ydre mål lukker hullet. Endnu tykkere er røret bredere end ringen: torussen forbliver rund udvendigt og får en fordybning foroven og forneden, hvor hullet var; ved hele det ydre mål er den en kugle. Trækker du i håndtagene, skalerer røret med. Kun en torus, hvis rør er lige så tykt, som torussen er høj, forbliver et eksakt legeme til fas, rund og STEP.

{{ui:prop.torusAngle}} (1 til 360°) beholder kun en del af røret: åbningen begynder øverst og vokser lige meget nedad på begge sider, så ved 180° er den nederste halvdel tilbage, flad foroven. Bunden bliver altid, så torussen ligger på pladen. {{ui:prop.torusRingAngle}} beholder kun en del af ringen, set ovenfra fra klokken tolv med uret, med flade ender; de to vinkler kan kombineres. {{ui:prop.torusHollow}} gør røret hult som en badering, og væggen indstilles med {{ui:prop.torusWall}} (til at begynde med 1 mm; grå så længe røret er massivt).

**Hvor antallet af sider betyder noget**

- **I eksporten til sliceren** (STL, 3MF, OBJ). En cylinder med få sider ankommer der som en polygon.
- **Når former og huller kombineres.** En boring skåret af et hul med få sider er kantet i den færdige del. Det inkluderer skruehuller.
- **I visningen.** Mange meget fine former sænker editoren.

**Hvor det ikke betyder noget**

- **Til STEP-eksporten.** Den skriver den runde form, ikke polygonen.
- **Til fas og rund** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}) så længe formen forbliver rund. Det er tilfældet når du ikke har sat et antal sider, når antallet er mindst formens standard, eller når polygonen afviger højst {{value:EXACT_ROUND_TOLERANCE}} mm fra cirklen. Standarden er {{value:ROUND_FROM_SIDES}} sider for cylinder, ellipse, rør og kegle, {{value:ROUND_FROM_ROOF_SIDES}} for {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} trin for {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} for {{ui:shape.halfSphere}} og {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} sider og {{value:ROUND_FROM_TORUS_STEPS}} trin for {{ui:shape.torus}}, og en {{ui:prop.quality}} på {{value:ROUND_FROM_BENT_TUBE_QUALITY}} for et rundt {{ui:shape.bentTube}}.
- **For et gevind, en fjeder, et helisk tandhjul eller et sildebenstandhjul.** Kantværktøjet og STEP-eksporten tager dens eksakte form; dens {{ui:prop.quality}} sætter kun hvor fint den tegnes.

**Hvor det betyder noget igen**

- **Til fas og rund på en form med få sider.** Hvis du sætter antallet af sider under standarden, tager kantværktøjet formen som den er tegnet: en cylinder med 6 sider forbliver en sekskantet stang, og runding løber rundt om dens seks kanter. Sådan kan du for eksempel bygge en møtriklomme med rundede hjørner. For en rund form, lad {{ui:prop.sidesFollowSize}} stå til.

**Sådan bruger du det**

- **Lad {{ui:prop.sidesFollowSize}} stå til.** Så vælger layerling antallet af sider ud fra diameteren så polygonen afviger højst {{value:ROUND_DEVIATION_TOLERANCE}} mm fra den sande cirkel, langt under hvad en printer opløser. Små former får mindst {{value:MIN_AUTOMATIC_SIDES}} sider, store flere.
- **Færre sider** tager du når du vil have en polygon med vilje (men der er {{ui:shape.polygon}} til det) eller når editoren bliver langsom med meget mange runde former.
- **Flere sider** har du næsten aldrig brug for. Kun på meget store runde dele, når du ser kanter i STL'en.
- **For dele du kun behandler med kanter eller giver videre som STEP,** betyder antallet af sider ikke noget.

## Arbejde med håndtagene

Ved siden af indstillingerne er der håndtag på selve formen:

- **Hjørnerne og kanterne** gør formen større eller mindre. Trækker du en kant forbi den modsatte side, vokser formen stadig der, på den anden side af den kant. Grebet på oversiden gør det samme under bunden. Hold [[Shift]] mens du trækker et hjørne for at skalere bredde, dybde og højde sammen og bevare proportionerne; hold [[Alt]] for at skalere fra midten i stedet for det modsatte hjørne. Uden et tastatur, eller hvis du ikke vil holde en tast nede, så slå {{ui:inspector.keepProportions}} til øverst i egenskaberne: så bevarer hjørnerne altid proportionerne, og at taste én af bredde, dybde eller højde skalerer de to andre med den samme faktor. Indstillingen huskes. Med fluebenet tager også grebene midt på siderne og det på oversiden de to andre mål med.
- Er {{ui:inspector.growFromCenter}} slået til i egenskaberne, bliver formens midte stående ved hver størrelsesændring, med skydere, musehjul, indtastede tal og håndtag, uden at du holder [[Alt]] nede. Indstillingen huskes.
- Den blå **pil over** formen løfter eller sænker den; med [[Alt]] holdt nede fra start opstår en kopi, hvor du slipper, så du kan stable. Håndtaget **på overfladen** ændrer højden. Der sidder også et midt på undersiden: det flytter bunden, mens toppen bliver stående. Hvor der ikke er plads til det, på et tyndt legeme eller set lige ovenfra, vises det ikke. Håndtag, der ændrer ét mål, har aksens farve ligesom de buede pile: midten af en side (bredde rød, dybde grøn) og toppen (højde blå); hjørnerne ændrer to mål og forbliver hvide.
- Den røde og den grønne **pil ovenpå** flytter formen kun langs X eller kun langs Y. Formen følger så musen langs den linje, også når du ser lavt hen over pladen, hvor frit træk løber langt væk. Den snapper til andre former som ved træk, og bagefter kan du klikke på den tilbagelagte afstand og skrive den nøjagtige værdi. Med [[Alt]] holdt nede fra start flytter de en kopi, og formen bliver hvor den er, ligesom den blå pil; at holde [[Alt]] nede lader også kopien slippe for snapping. Er de i vejen, slår du {{ui:workspace.showSlideArrows}} fra i indstillingerne.
- Zoomer du så tæt ind, at midten af oversiden er ude af billedet, følger de to pile og den blå med: De står samlet på den del af formen, du stadig kan se, så du kan flytte den uden at zoome ud. Størrelsesgrebene og pilene til at dreje bliver på deres plads.
- **De buede pile** roterer den. Med [[Alt]] holdt nede fra start bliver formen som den er, og en kopi tager drejningen, så en stang og dens kopi drejet 90° danner et kryds.
- **Tallene** ved siden af formen viser dimensionerne. Et klik på én åbner et felt hvor du taster det tal du vil have. Med [[Enter]] vokser formen fra den kant der er modsat tallet, som når du trækker; med [[Alt]]+[[Enter]] vokser den omkring sin midte, så en form der var justeret med en anden forbliver justeret. Er {{ui:inspector.keepProportions}} slået til i egenskaberne, eller holder du [[Shift]]+[[Enter]], følger de to andre mål den samme faktor. Uden [[Alt]] bliver undersiden, hvor den er, og højden vokser opad; med [[Alt]]+[[Enter]] bliver midten også op og ned, så en liggende form, som et tværgående hul i et rør, forbliver centreret. Felterne i egenskaberne til højre bevarer midten til siderne uden en tast, og med [[Alt]]+[[Enter]] også op og ned. Har du lige brugt et størrelseshåndtag eller et af tallene på selve formen, bliver den modsatte side stående også her. Også dér får [[Shift]]+[[Enter]] de to andre mål til at følge med. Diameteren på en rund form, der ligger på siden, som en cylinder, et rør, en kegle eller en ellipse, vokser i disse felter om sin akse uden en tast. Ligger den på pladen, bliver den der. [[Tab]] beholder tallet og åbner det næste (bredde, dybde, højde); [[Shift]]+[[Tab]] går tilbage. I et felt i egenskaberne, du har klikket på, ændrer musehjulet også værdien: en enhed pr. tak, ti gange så meget med [[Shift]] (i et felt for størrelse eller position et gittertrin), en tiendedel med [[Ctrl]] og en hundrededel med [[Alt]]. Et felt, du ikke har klikket på, overlader hjulet til panelet, som ruller.
- Mens du holder et håndtag, gør musehjulet formen lidt større eller mindre i stedet for at zoome: 0,01 mm pr. hak, 0,1 mm med [[Shift]]. En buet pil drejer 0,1° pr. hak, og et legeme, du trækker, går et trin videre i den retning, det bevæger sig. Det, hjulet har lagt til, bliver, indtil du slipper. Trinene indstilles under {{ui:workspace.measurement}} i indstillingerne, ligesom et fast trin for talfelter med en længde.
- Et **klik på et hjørne** (uden at trække) åbner bredde og dybde sammen. Tast den første, tryk [[Tab]] for den anden og [[Enter]] for at anvende begge. [[Esc]] annullerer.
- Mens du peger på et håndtag eller et tal, trækker i det eller skriver i det, får det tilhørende felt i egenskaberne til højre en orange ramme, så du kan se, hvilken værdi du ændrer. Er kortet med feltet foldet sammen, får dets overskrift rammen. Panelet ruller hen til feltet, når du tager fat i håndtaget eller åbner tallet, og tasterne bliver ved formen. Et klik (uden at trække) på håndtaget øverst, på en kant eller på en X- eller Y-pil sætter markøren i det felt med tallet markeret: piletasterne [[↑]] og [[↓]] ændrer så værdien, med [[Shift]], [[Ctrl]] eller [[Alt]] i andre trin som med musehjulet. [[Esc]] eller et klik i visningen giver tasterne tilbage til formen. Prikkerne på et legeme til en afrunding, en skråning eller en indsnævring fører til deres felter på samme måde.

![En markeret kasse med sine håndtag: hjørner og kanter, pilen over den, de røde og grønne pile foroven, de buede pile og tallene ved siden af formen.](shot:handles)

Når en form først er vendt med rette vinkler, for eksempel lagt på siden med {{ui:editor.tool.layFlat}}, navngives felterne i egenskaberne efter den retning hvert mål nu løber i: {{ui:prop.height}} er hvad der går op, {{ui:prop.width}} løber langs X og {{ui:prop.length}} langs Y. Et felt med sit eget navn, f.eks. hoveddiameteren på en undersænkning, beholder det. At taste højden af en form der ligger ned ændrer derfor det lodrette mål, og dens underside bliver på pladen. Også håndtagene på en form, der ligger på siden på pladen eller på et andet vandret arbejdsplan, står lodret: Håndtaget øverst trækker den op, og håndtagene forneden ændrer de mål, der løber langs arbejdsplanet, uanset hvilket af formens egne mål det er. En form der hælder i en hvilken som helst anden vinkel viser sine egne mål i felterne, og en bemærkning nedenunder siger det. Under noten står også den samlede størrelse i rummet, så du kan aflæse, hvor højt en skæv form i virkeligheden står; den er kun til aflæsning.

Håndtagene trækker en form så stor som din plade, mindst 220 mm bred og dyb. At taste et tal i egenskaberne går ud over det, og en form der er lavet så stor krymper ikke tilbage når du griber den igen. Et loft af dit eget per form sættes i indstillingerne under {{ui:workspace.shapeDefaults}} med {{ui:workspace.customLimit}}.

## Flytning med tastaturet

Uden musen, brug tastaturet: piletasterne flytter markeringen med ét snap-trin (0,01 mm når gitteret er fra), med [[Shift]] med fem, eller med ti hvis du sætter {{ui:workspace.gridMajorEvery}} til {{ui:workspace.gridMajorSteps|10}} i indstillingerne under {{ui:workspace.workplane}}: så langt som den næste mørkere linje, som i Tinkercad. Med [[Alt]] flytter de den med en femtedel af et trin. De følger visningen: [[→]] flytter til hvor skærmens højre er, [[↑]] væk fra dig, også efter at have vendt pladen. Skub en form ud af billedet og visningen følger med. **[[Ctrl]]+[[↑]] og [[Ctrl]]+[[↓]] hæver og sænker markeringen** vinkelret på arbejdsplanet (på grundpladen er det lodret op og ned), uanset visningen.

En drejet eller vippet form flytter sig på denne måde langs gitteret. Hold [[J]] nede for i stedet at flytte den langs dens egne akser: piletasterne følger så dens sider, en vippet form kører op eller ned ad sin skråning, og [[J]]+[[Ctrl]]+[[↑]] flytter den langs dens eget op. Tryk [[J]] før [[Ctrl]], for [[Ctrl]]+[[J]] åbner browserens overførsler. [[J]] virker også, mens du trækker med musen, og for de røde, grønne og op/ned-håndtag, som drejer, så snart du trykker på den. De lyserøde hjælpelinjer justerer så kun formen efter former, der er drejet på samme måde, og efter referencepunkter. En del, hvis drejning er bagt ind i dens mesh, tæller som ikke drejet. Med {{ui:workspace.moveAlongShapeAxes}} i indstillingerne under {{ui:workspace.controls}} er flytning langs formens egne akser det normale, og [[J]] flytter langs gitteret. {{ui:workspace.showShapeWorkplaneWhileMoving}} viser et arbejdsplan, der flugter med formen, under sådan en flytning, kun som hjælp.

En række piletasttryk er ét trin i historikken: så længe næste tryk følger inden for halvandet sekund, tager Fortryd hele rækken tilbage, ikke ét tryk ad gangen. [[R]] roterer 45°, [[Shift]]+[[R]] 22,5°. [[D]] lægger markeringen ned på arbejdsplanet.

Snap-trinnet er nederst til højre i editoren og kan ændres når som helst.

## Kopiering og duplikering

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} og {{ui:editor.tool.duplicate}} er i båndet ({{ui:editor.group.clipboard}}). [[Ctrl]]+[[D]] duplikerer en markering. layerling husker hvordan du sidst flyttede eller roterede kopien og anvender det samme igen ved næste duplikering. Det giver en række huller eller trin i få tastetryk. Det virker også med flere dele på én gang: dupliker et helt lag, løft kopien, og hvert nyt [[Ctrl]]+[[D]] stabler det næste lag i samme afstand. For regelmæssige arrangementer er der også mønsteret, beskrevet i [Valg og arrangering](chapter:select-and-arrange). Har du også ændret kopiens størrelse, vokser hver ny kopi igen med samme faktor, som i Tinkercad. En form du selv har navngivet får en kopi, der hedder det samme som den, "Holder (kopi)", så "Holder (kopi 2)" og sådan, så objektlisten bliver læsbar; en form der kun har det navn layerling har givet den ("Kasse"), beholder det. Flytter og drejer du kopien samtidig, går hver ny kopi samme vej i forhold til sin egen drejning, så kopierne ligger på en cirkel og ikke på en ret linje. Det samme gælder, når en kopi er trukket ud med [[Alt]]: hvert nyt [[Ctrl]]+[[D]] gentager den flytning eller drejning.

> **Tip:** Hvis en form nægter at tage den størrelse du vil have, er det ofte grænserne for nye former. Under {{ui:workspace.shapeDefaults}} i indstillingerne bestemmer du hvordan hver form starter og hvor stor den må blive.

## Egne former

En holder, et greb eller en grundplade du har brug for igen og igen kommer i {{ui:myShapes.title}}. De sidder øverst i formbiblioteket, over {{ui:library.section.basic}}, og folder sig væk med deres pil.

1. Vælg en eller flere former, huller, grupper eller en importeret model inkluderet.
2. Åbn formbiblioteket og klik på {{ui:myShapes.saveSelection}}. Indtast et navn og bekræft med {{ui:common.save}}.
3. I et hvilket som helst design indsætter et klik på flisen formen, som enhver anden form. Du kan også trække flisen ind på arbejdsplanet; den lander så dér hvor du slap. Formen hænger derefter på markøren som enhver anden: Den følger den, også over andre legemers flader, et klik sætter den ned, [[Esc]] lægger den væk.

Flere former kommer tilbage sammen, placeret som de stod i forhold til hinanden, og forbliver valgbare én ad gangen. [Noter](chapter:measuring-and-notes) der er sat fast på de gemte former kommer med og kommer tilbage lukket, sat fast på de indsatte; frie noter og referencepunkter bliver i designet. Blyanten på en flis omdøber den, skraldespanden fjerner den efter at have spurgt. Former der allerede er indsat i designs forbliver som de er.

{{ui:myShapes.title}} lever i denne browser, adskilt fra designsene, og er der igen næste gang du starter. {{ui:dashboard.backupAll}} på startsiden sikkerhedskopierer dem med designsene, og åbning af sikkerhedskopien bringer begge tilbage. For kun at tage formerne til en anden browser, {{ui:myShapes.backup}} (pil ned) gemmer dem som en ZIP-fil og {{ui:myShapes.load}} (pil op) bringer dem tilbage der. {{ui:myShapes.load}} tager også enkelte `.lyl`-designs; hver bliver til en form. Former, der allerede er der under samme navn og i samme mappe, tilføjes ikke to gange.

Søgningen i formbiblioteket finder også dine egne former på deres navn, også dem i mapper; de står over bibliotekets egne træffere. Knappen med pilen og bogstaverne A til Å ved siden af mappeknappen sorterer de egne former efter navn i stedet for efter den dag, de blev gemt; endnu et klik bringer den gamle rækkefølge tilbage, og browseren husker valget.

### Mapper

Mange egne former sorteres bedre i mapper. {{ui:myShapes.newFolder}} (mappen med plus ved siden af {{ui:myShapes.saveSelection}}) beder om et navn og laver en mappe øverst; mappen med plus på en mappe, {{ui:myShapes.newSubfolder}}, laver en mappe inden i den. Mapper går tre niveauer ned: En mappe på tredje niveau rummer former, men ikke flere mapper. Mapper står over de former, der ikke ligger i nogen mappe, sorteret efter navn, og foldes ud og sammen med deres pil; tallet ved en mappe tæller formerne i den og i mapperne under den. Når du gemmer, vælger du mappen i listen ved siden af navnet; med {{ui:myShapes.noFolder}} bliver formen øverst.

Mappen med pilen på en flise flytter formen til en anden mappe, eller ud igen med {{ui:myShapes.noFolder}}. Blyanten ved en mappe omdøber den, skraldespanden sletter den efter at have spurgt, sammen med mapperne og formerne i den. En mappe kan ikke selv flyttes: Lav den nye, hvor den hører hjemme, og flyt formerne derhen. En sikkerhedskopi beholder mapperne, og når den indlæses, kommer formerne tilbage på samme sted. På serveren er mapperne mapper i `Custom shapes`.

### Egne former på serveren

Med [delt serverlager](chapter:files-and-saving) slået til viser sektionen to grupper: {{ui:myShapes.onServer}} og {{ui:myShapes.inBrowser}}. Når du gemmer vælger du hvor formen skal hen; serveren er valgt til at starte med. Der ligger den i mappen `Custom shapes`, som en `.lyl`-fil for sig selv med et billede, klar på hver enhed der når serveren. Skyen på en browser-flis lægger den form på serveren; den gemmes så ikke to gange.
 Dens mapper er mapper inde i `Custom shapes`. Hver side har mapper af sine egne, og en form flytter mellem mapperne på sin side.

Mappen `Custom shapes` vises også på startsiden. Åbn en form der som et design, redigér den, og den gemmes automatisk som ethvert design på serveren; næste indsættelse tager den nye version. Serverlageret har ikke sit eget login, så alle der når serveren ser de samme former, medmindre et login foran det giver hver bruger sin egen mappe (se [Offline og installation](chapter:offline-and-install)).

### Nyt design fra markering

= {{ui:dashboard.createDesign}} lader det aktuelle design forblive gemt og åbner et nyt tomt; [[Shift]]- eller [[Ctrl]]-klik med en markering tager de valgte dele med.

Skal markerede dele blive et selvstændigt design i stedet for en egen form, så vælg {{ui:newFromSelection.command}} i højrekliksmenuen, i objektlistens titellinje eller i kommandosøgningen ([[Ctrl+K]]), eller hold [[Shift]] eller [[Ctrl]] nede og klik på plusknappen i titelrækken eller i fokustilstand. Indtast et navn og bekræft: det nye design indeholder kun disse legemer, som de står, med grupper, mapper, arbejdsområdeindstillinger, gitter og den aktuelle visning, og starter med en frisk historik uden vedhæftninger, noter eller referencepunkter. To valg i vinduet afgør, hvad der sker bagefter: {{ui:newFromSelection.openRightAway}} gemmer det aktuelle design og åbner det nye i samme fane (allerede afkrydset fra plusknappen), og {{ui:newFromSelection.removeFromCurrent}} fjerner de kopierede legemer fra det aktuelle design i ét fortrydelsestrin, når det nye design er gemt. Med begge slået fra forbliver det åbne design uændret, og det nye lander der, hvor nye designs gemmes.

## Vikle rundt om en cylinder

Skal et mønster, en logo eller bogstaver på en kop, en dåse eller et rør? Læg det først fladt på pladen, som en importeret SVG eller som tekst for eksempel, som det skal se ud oppefra. Vikl det så rundt om en cylinder i formens indstillinger under {{ui:inspector.wrapCylinder}}:

1. Åbn {{ui:inspector.wrapCylinder}} og indtast {{ui:inspector.wrapDiameter}} på cylindervæggen, såsom yderdiameteren på din kop. Tiendedele millimeter virker også, såsom 63,5.
2. Klik på {{ui:inspector.wrapApply}}. Hvad der løb fra venstre til højre løber nu rundt om cylinderen, bagkanten bliver toppen, og tykkelsen står ud af væggen.
3. Vælg den viklede form og cylinderen og centrér begge, venstre mod højre og for mod bag. Midten af den viklede form er cylinderens akse, så det sidder så præcis på væggen.

Ethvert legeme kan vikles, også en form fra biblioteket: for eksempel et rundt tag, der skal sidde på væggen af et rundt tårn. Læg det på pladen, som det skal se ud på væggen, med den runde top bagud.

Til en gravering, slå {{ui:inspector.wrapInward}} til: tykkelsen går så ind i væggen. Gør formen til et hul, centrér den og gruppér den med cylinderen.

Er formen en høj, opretstående krop og ikke en flad plade? Slå {{ui:inspector.wrapStanding}} til: Så forbliver højden højden på væggen, fra venstre mod højre løber stadig rundt om cylinderen, og dybden bliver til tykkelsen, så forsiden står ud af væggen. Uden den tager layerling kroppen som en flad plade, og dens højde bliver til tykkelsen.

Skal formen gå præcis én gang rundt, som en ring eller et bånd? Slå {{ui:inspector.wrapFullCircle}} til: Så tager layerling diameteren fra formens længde, og begge ender samles til én lukket ring. En diameter tastet ind i hånden ville efterlade en hårfin sprække der.

Flere former kan vikles sammen, for eksempel farvelagene i en litofani eller bogstaverne på et skilt: markér dem alle, og åbn {{ui:inspector.wrapCylinder}}. De går rundt om én fælles akse, og hver form beholder sin farve, sin plads og sin afstand til væggen. Fortryd lægger dem alle fladt igen. Et bundt skal først opløses.

![Et hjerte, en stjerne og en sekskant viklet sammen: de står side om side på væggen af én cylinder, hver form i sin egen farve.](shot:wrap-together)

Så længe kortet er åbent, viser en gennemsigtig blå cylinder diameteren og hvor formen kommer til at stå, bag formen. Den følger skyderen og kontakterne. Den er kun en hjælp for øjet og aldrig en del af modellen.

En form der allerede er viklet, er et mesh af det viklede og kan ikke vikles igen: fortryd viklingen, eller vikl den flade original igen med en anden diameter.

Resultatet er et mesh som en importeret model. Formens egne indstillinger er dermed væk, så indstil alt først og vikl til sidst. Fortryd lægger formen fladt ud igen; for en anden diameter, fortryd først og vikl igen. Det kan ikke gå længere end én gang rundt om cylinderen; så navngiver layerling den mindste diameter der passer.

## Overfladestruktur

Riller, riflinger, bikager eller knopper på et legeme, for bedre greb eller for udseendet: åbn {{ui:inspector.surfaceTexture}} i legemets indstillinger. Knappen {{ui:inspector.surfaceTexture}} i gruppen {{ui:editor.section.surface}} foroven gør det samme: den åbner og lukker kortet for det valgte legeme og forbliver tændt, mens kortet er åbent. I modsætning til de andre kort husker layerling ikke dette: Vælger du et andet legeme eller intet, lukkes det igen.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![To cylindre med overfladestruktur: bikube og rifling.](shot:surface-texture)

Kopier stablet i lag langs Z, fx et gitter eller en stabel ringe, er ikke en overfladestruktur: {{ui:editor.tool.array}} laver dem med {{ui:array.layers}}.

1. Vælg {{ui:inspector.surfacePattern}}, dets {{ui:inspector.surfaceSpacing}} og dets {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} siger, om mønsteret går ind i legemet eller ud af det. For {{ui:surfaceTexture.bumps}} vælger {{ui:inspector.surfaceBumpShape}} mellem {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} og {{ui:surfaceTexture.bumpFlat}}. Under {{ui:inspector.surfaceBumpGrid}} sidder de {{ui:surfaceTexture.bumpGridStaggered}}, hver anden række en halv afstand forskudt, eller på {{ui:surfaceTexture.bumpGridStraight}}. Listen viser mønstrene i grupper: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} og {{ui:inspector.surfacePatternGroupOwn}}.
2. Under {{ui:inspector.surfaceProjection}} vælger du {{ui:surfaceTexture.cylinder}} til runde legemer som en kop, en knob eller et håndtag. Mønsteret løber omkring {{ui:inspector.surfaceAxis}}, og afstanden rundes en smule, så et helt antal riller eller celler går rundt: mønsteret lukkes uden en søm. {{ui:surfaceTexture.allRound}} passer til legemer, der ikke er runde, {{ui:surfaceTexture.flatProjection}} til et låg eller en plade set fra oven. Lad den stå på {{ui:surfaceTexture.auto}}, så vælger layerling for dig: {{ui:surfaceTexture.cylinder}} på runde legemer og på oprejste kantede som en kasse – så følger mønsteret omridset og løber uden søm rundt om kanterne, og et hævet mønster lægger sig rundet om dem –, {{ui:surfaceTexture.allRound}} på andre kantede. På en kasse lægges mursten, bindingsværk, sten, kvadrater, trekanter, bark, træårer og sprækker også med {{ui:surfaceTexture.allRound}}. På en kugle eller et andet legeme, der er rundt hele vejen rundt, presses et mønster rundt om aksen sammen mod toppen og mødes dér i en stjerne. Til {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} og {{ui:surfaceTexture.topographic}} findes derfor {{ui:surfaceTexture.even}}, som {{ui:surfaceTexture.auto}} allerede vælger på en kugle og lignende kuplede legemer: mønsteret fordeles jævnt over selve overfladen, lige så stort øverst som på midten. Med {{ui:inspector.surfaceTopFree}} på 0 når det helt til tops.
3. Klik på {{ui:inspector.surfaceApply}}. Et stort legeme tager nogle få sekunder; du kan fortsætte med at arbejde imens.

Kortet husker den struktur, du lavede sidst: det næste legeme starter med det samme mønster og alle dets indstillinger, så ét klik på {{ui:inspector.surfaceApply}} giver det den samme struktur. Valgte flader, et tegnet område og hjælpelegemer hører til det legeme, de blev lavet på, og tages ikke med. Det gælder, indtil editoren lukkes eller genindlæses; derefter starter kortet igen med de sædvanlige indstillinger.

For at beholde en struktur for altid, fx de mursten du altid bruger til bygninger i 1:87, indstil den i kortet og klik nedenunder på {{ui:inspector.saveDefaults}}. Hvert legeme uden struktur starter så med det mønster og alle dets indstillinger, også i et nyt design og efter genindlæsning; den gemmes i denne browser. En struktur du laver ind imellem går forud, indtil editoren lukkes. {{ui:inspector.resetDefaults}} går tilbage til de sædvanlige indstillinger.

For at give et legeme, der allerede har en struktur, et andet legemes struktur, som med en formatpensel: vælg legemet med den ønskede struktur, klik på {{ui:inspector.surfaceCopy}}, vælg så det andet legeme og klik på {{ui:inspector.surfacePaste}}. Dets struktur laves straks igen med det kopierede mønster og alle indstillinger, på fladerne eller i området, hvor dets egen struktur var; andre strukturgrupper på det bliver. Et legeme uden struktur behøver ikke indsætning: det starter med den kopierede struktur, og {{ui:inspector.surfaceApply}} laver den. Fortryd tager en indsat struktur tilbage.

Hurtigere, uden kortet: vælg det legeme, hvis struktur du vil have, og tryk [[Alt+C]], vælg så et eller flere andre legemer og tryk [[Alt+V]]. Hvert af dem får den kopierede struktur: et legeme med struktur beholder dens plads, et uden får den overalt. Begge findes også i højrekliksmenuen og i kommandosøgningen, hvor du kan lægge dem på dine egne taster. Én fortryd tager hele indsættelsen tilbage. [[Alt+X]] fjerner strukturen fra de valgte legemer igen, ligesom **Fjern struktur** i kortet; den står også i højrekliksmenuen.

Skal kun nogle af fladerne have mønsteret, for eksempel kun toppen af en kasse, så klik på {{ui:inspector.surfaceFacesPick}} og derefter på fladerne i visningen: toppen, bunden eller en side. En flade går op til legemets skarpe kanter; på en cylinder er kappen én flade, og toppen og bunden er hver én. Valgte flader lyser op, et klik mere tager en ud igen, og {{ui:inspector.surfaceFacesClear}} giver mønsteret hele legemet igen. Når udvælgelsen er færdig, lader {{ui:inspector.surfaceFacesShow}} de valgte flader i den viste mønstergruppe lyse op en gang til til kontrol, uden at ændre dem; det hjælper, når flere mønstre ligger på ét legeme. Kun de valgte flader får mønsteret; alle andre forbliver som de var og beholder få trekanter. På en top eller en bund ligger mønsteret fladt; på en rund top løber riller, reb og strik i ringe om midten, som et træs årringe. {{ui:inspector.surfaceFaceTurn}} drejer mønsteret på toppen og bunden: ved 0° løber rækkerne langs forkanten, ved 90° langs sidekanten. {{ui:inspector.surfaceCapStyle}} skifter riller, reb og strik der mellem rækker og ringe; på et kantet legeme følger ringene omridset. {{ui:inspector.surfaceCapEdge}} afgør, hvad der sker ved kanten mellem siden og en top eller bund med mønster: {{ui:surfaceTexture.edgeSharp}} lader begge slutte ved kanten. Med {{ui:surfaceTexture.edgeOver}} bøjer sidens mønster rundt over kanten og fylder hele toppen: rækker af reb, strik og vandrette riller fortsætter som ringe, lodrette og skrå riller som stråler næsten ind til midten. {{ui:surfaceTexture.edgeFold}} gør det samme kun som en kant; indeni ligger toppens eget mønster, som {{ui:inspector.surfaceCapStyle}} indstiller det. Også ved de fleste af de andre mønstre, hvor de løber rundt om legemet, lægger {{ui:surfaceTexture.edgeBead}} en indfatning rundt om kanten – en snor, en aflukningskæde eller en rund vulst. En stram afrunding afslutter også en flade: På et krus med afrundede kanter er ydersiden, afrundingerne, kanten, indersiden og bunden hver sin flade, så et klik på ydersiden tager kun ydersiden. En bred afrunding, omkring en fjerdedel af legemet eller mere, hører til fladen, ligesom en kugle er én flade. Med valgte flader tæller {{ui:inspector.surfaceOutside}} og {{ui:inspector.surfaceInside}} ikke. Valgte flader lyser blåt; på et blåt eller turkis legeme, fx en import i sin første farve, lyser de orange, så de tydeligt kan ses.

Flere mønstre på ét legeme – mursten på siderne, riflet på toppen – er mønstergrupper: {{ui:inspector.surfaceLayerAddShort}} ved siden af den første tilføjer en, og valg af flader er straks slået til for den; klik på de flader, den skal have. Hver følgende mønstergruppe kommer kun på sine egne flader, den første på alle de øvrige. Fanerne viser én mønstergruppe ad gangen med dens indstillinger, {{ui:inspector.surfaceLayerRemove}} fjerner en. Alle mønstergrupper laves sammen på legemet under strukturen, så at ændre eller fjerne virker som for ét mønster. En tekst behøver ingen flader som mønstergruppe: den kommer, hvor den står.

Skal mønsteret kun dække et sted på en flade, for eksempel en rund rifling på et låg, klikker du på {{ui:inspector.surfaceRegionDraw}}, trykker på fladen i visningen og tegner rundt om stedet med knappen holdt nede. Mønsteret kommer så kun ind i det omrids, du tegnede, og resten af fladen forbliver glat; trykker du ved siden af legemet, drejer visningen som sædvanlig. {{ui:inspector.surfaceRegionAgain}} tegner området igen, og {{ui:inspector.surfaceRegionClear}} fjerner det. Hver mønstergruppe kan have sit eget område, også på den samme flade.

Under {{ui:inspector.more}} vælger du, hvor mønsteret sidder: ydre og indre vægge, hvor langt bunden og toppen forbliver glat (en glat bund holder legemet fladt på pladen), et bånd af højden, og om skarpe kanter skal forblive glatte. Lige uden for alt det, der forbliver glat, toner mønsteret ind; {{ui:inspector.surfaceFade}} sætter over hvor mange millimeter. Jo mindre, desto tættere kommer mønsteret på en kant; et hævet mønster løber ud helt ind til den. På de flade sider af et kantet legeme som en terning ender mønsteret i stedet ved en lige kant derude: riller og diamanter stopper med en kort væg, og kun hele knopper bliver tilbage. Skåret ind rundt om et legeme som en drejeknap ender riller og rifling også ved en lige kant, og riflingen ser ens ud foroven og forneden. {{ui:inspector.surfaceProfile}} former tværsnittet af en rille eller en fuge: spids og flad kommer ud præcis, mens rund får så mange trin som {{ui:inspector.surfaceDetail}} giver den.

{{ui:inspector.surfaceEdgesGroup}} samler det, der sker ved kanterne, synligt og uden {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} og {{ui:inspector.surfaceFade}}, og under dem {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} efterlader en glat ramme i den bredde om mønstret ved alt, der forbliver glat, som et billede i sin ramme; derefter tones mønstret ind. På en kasse med {{ui:surfaceTexture.allRound}} og glatte skarpe kanter får hver side sin egen ramme. En kasse, der fik struktur efter låg og hængsel, beholder begge, når du ændrer låget senere: Låg-værktøjet ændrer låget på kassen under strukturen og lægger strukturen på igen med de samme indstillinger.

Ud over {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} og {{ui:surfaceTexture.bumps}} er der flere mønstre. {{ui:surfaceTexture.cells}} er uregelmæssige celler som gulvsten eller tørret ler; deres fuger skæres rent, som i bikager, og en anden {{ui:inspector.surfaceSeed}} lægger dem ud på ny. {{ui:surfaceTexture.hammered}} er runde, overlappende fordybninger som hammerslag på et håndhamret kobberkrus, hver lidt anderledes i størrelse og dybde; et andet {{ui:inspector.surfaceSeed}} lægger også dem ud på ny. {{ui:surfaceTexture.topographic}} tegner højdekurverne fra et kort over et bakket landskab, hævede og tættere, hvor landskabet er stejlt; under {{ui:inspector.surfaceCrackStyle}} bygger {{ui:surfaceTexture.topoStyleTerraces}} i stedet selve landskabet i trin, og et andet {{ui:inspector.surfaceSeed}} giver et andet landskab. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} og {{ui:surfaceTexture.weave}} kopierer strikkede masker, et vundet reb og en kurv flettet af stave og vævere; de begynder ophøjede og runde, i størrelsen af deres forbilleder. {{ui:surfaceTexture.grain}} gør overfladen fint ru, som om den var sandblæstret; kornet ligger i rummet, uden søm og uden strækning. {{ui:surfaceTexture.wrinkle}} efterligner de fine, snoede ribber, som rynkelak efterlader på et ventildæksel eller et gammelt måleinstrument; den ligger i rummet som kornet, {{ui:inspector.surfaceCoverageWrinkle}} bestemmer, hvor fyldige ribberne er, og et andet tal under {{ui:inspector.surfaceSeed}} rynker dem på ny. {{ui:surfaceTexture.image}} tager et gråt billede som højdekort: et af de færdige, som træ, topografi eller terrazzo, eller dit eget med {{ui:inspector.surfaceImageLoad}}. Fire af dem er runde: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} og {{ui:surfaceTexture.imageCircles}}, runde abstrakte former oven på hinanden; spiralen og dartskiven fylder en skive midt i fliserne, så med {{ui:surfaceTexture.tilingOnce}} sidder de én gang omkring det sted, du sætter dem. {{ui:surfaceTexture.imageTreeRings}} viser enden af en savet stamme, årringene om marven med et par tørrerevner og barken rundt om; den sidder også midt i flisen. Lyst bliver til fuld dybde; {{ui:inspector.surfaceSpacingImage}} sætter, hvor bred en flis er, og under {{ui:inspector.surfaceImageTiling}} gentages fliserne, spejles eller forskydes. Med {{ui:surfaceTexture.tilingKaleidoscope}} spejles flisen og foldes desuden over sin diagonal: et lille stykke af billedet bliver til et ornament uden søm, som i et kalejdoskop. En mørk tegning på en gennemsigtig baggrund, som sorte streger i en SVG, tæller efter sine streger: de får fuld dybde. Med {{ui:surfaceTexture.tilingOnce}} trykkes billedet på én eneste gang, som en etiket: {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} placerer dets midte som ved en tekst, {{ui:inspector.surfaceImageWidth}} sætter dets bredde, og fladen ved siden af forbliver glat. Er der valgt flader, lander det altid på dem, også hvor {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} sigter ved siden af. En tegning i to toner (SVG, PNG eller JPEG) skæres, når den trykkes på én gang, langs sine konturer som en tekst, så skrå linjer og kurver bliver rene og ikke trappede.

{{ui:surfaceTexture.carbon}} lægger kulfiber vævet i kiper på legemet: stående bånd og tværbånd, over og under hinanden, forskudt ét bånd fra bånd til bånd, så den kendte diagonal kommer frem. {{ui:inspector.surfaceCarbonWeave}} vælger {{ui:surfaceTexture.carbonTwill22}}, det jævne væv på de fleste kulfiberdele, eller {{ui:surfaceTexture.carbonTwill21}} og {{ui:surfaceTexture.carbonTwill31}}, hvor de stående bånd ses lange og tværbåndene korte. {{ui:inspector.surfaceSpacingCarbon}} bestemmer, hvor brede de stående bånd er; {{ui:inspector.surfaceCarbonCross}} gør tværbåndene bredere eller smallere for et ujævnt væv (0: lige så brede). Rundt om et legeme rundes båndbredden lidt af, så vævet lukker sig uden søm. Selve fibrene er alt for fine til et print: det, man ser, er båndene med deres krydsninger.

{{ui:surfaceTexture.bricks}} lægger en murstensmur på legemet med forsænkede fuger som mørtel. {{ui:inspector.surfaceBrickBond}} vælger, hvordan stenene ligger: {{ui:surfaceTexture.bondRunning}} som de fleste mure, {{ui:surfaceTexture.bondStack}} eller med korte sten mellem de lange ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} og {{ui:inspector.surfaceBrickHeight}} tælles fra fuge til fuge og rundes lidt af, så hele sten passer: rundt om et krus, fra kant til kant på en side af en æske og fra bunden til toppen; {{ui:inspector.surfaceBrickJoint}} siger, hvor brede fugerne er. Under {{ui:inspector.more}} lader {{ui:inspector.surfaceBrickVary}} hver sten ligge lidt dybere, som i en gammel mur.

{{ui:surfaceTexture.squares}} og {{ui:surfaceTexture.triangles}} lægger lige store fliser i et gitter på legemet, hævet eller trykket ind, med stejle, rent skårne vægge; trekanterne står i rækker, skiftevis med spidsen op og ned. {{ui:inspector.surfaceSpacingSquares}} eller {{ui:inspector.surfaceSpacingTriangles}} og {{ui:inspector.surfaceTileGap}} bliver præcis, som du indstiller dem – kvadrater på 3,2 mm med 3,2 mm imellem er hver otte linjer fra en 0,4 mm-dyse og printer rent. Gitteret ligger centreret på hver flade; rundt om et rundt legeme rundes mellemrummet lidt af, så et helt antal går rundt. Med {{ui:inspector.surfaceTileFromBottom}} begynder første række lige ved underkanten og når ned i første lag, hvor en brim holder den. Skal kun den nederste halvdel af to sider have fliser, så vælg de to flader og sæt et hjælpelegeme over den øverste halvdel med {{ui:surfaceTexture.maskExclude}} under {{ui:inspector.surfaceMask}} (se nedenfor). Under {{ui:inspector.more}} gør {{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} dem til pyramider, {{ui:surfaceTexture.round}} og {{ui:surfaceTexture.dome}} til puder.

Til et skakbræt – som pynt eller spillebræt – sæt {{ui:inspector.surfaceTileChecker}} på {{ui:surfaceTexture.squares}}: hvert andet felt, som de mørke på et skakbræt, ligger så meget mindre dybt eller højt. Ved 100 % står kun hvert andet felt frem; med {{ui:inspector.surfacePatternPart}} kommer de felter som en del for sig, så brættet printes i to farver. Rundt om et rundt legeme går et lige antal rundt, så brættet lukker sig bagpå.

Med {{ui:surfaceTexture.bricks}} og {{ui:inspector.surfacePatternPart}} slået til gør {{ui:inspector.surfaceBrickLoose}} hver mursten til et selvstændigt legeme. Legemet forbliver, som det var, og ses mellem stenene som fuge. Åbn bundtet for at flytte, farve, afrunde eller slette enkelte sten; de forbliver nøjagtige, også i en STEP-fil. {{ui:inspector.surfaceBrickSizes}} giver sten og skifter forskellige størrelser, som rå stenblokke. Løse mursten ligger kun på plane flader, højst 1500. Er nogle ændret i hånden, spørger editoren, før den lægger dem alle igen.

![En væg med et vindue og løse mursten: nogle er taget væk ved hjørnet, en stikker frem, to har en anden farve.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} lægger et lag gammel puds over løse mursten, skallet af i ujævne pletter, hvor stenene ses. {{ui:inspector.surfaceBrickPlasterHole}} bestemmer, hvor store pletterne er, og {{ui:inspector.surfaceBrickPlasterDepth}}, hvor langt pudsen når ud over stenene. Pudsen er en selvstændig del og kan printes i en anden farve.

{{ui:surfaceTexture.timber}} og {{ui:surfaceTexture.stones}} er lavet til modelbygning, fx husene på en modeljernbane eller et diorama. {{ui:surfaceTexture.timber}} lader bjælker stå frem af muren, pudsen imellem ligger lavere: stolper med {{ui:inspector.surfaceSpacingTimber}} imellem, en fodrem og en remme til hver etage med {{ui:inspector.surfaceTimberHeight}}, og {{ui:inspector.surfaceTimberRails}} på tværs. {{ui:inspector.surfaceTimberBracing}} bestemmer, hvor meget træ fagene får: {{ui:surfaceTexture.timberBraces}} hælder mod midten fra begge ender, {{ui:surfaceTexture.timberCross}} sidder under den nederste løsholt, {{ui:surfaceTexture.timberKnee}} i de øverste hjørner, og {{ui:surfaceTexture.timberMixed}} sætter skråbånd i enderne med kryds og kopbånd imellem, som på mange gamle huse. {{ui:inspector.surfaceTimberBeam}} og {{ui:inspector.surfaceDepthTimber}} gør bjælkerne brede og høje, {{ui:inspector.surfaceTimberGrain}} giver dem årer: 0 % ingen, under 50 % flere og finere linjer, derover to brede, dybe riller – fra høvlet træ til grove planker. Som ved mursten rundes fag og etager lidt af, så hele passer, fra underkanten og op. {{ui:surfaceTexture.stones}} lægger en gammel mur af sten i forskellig størrelse i grove skifter, mørtelfugerne lavere og hver sten lidt hvælvet, hver på sin måde. {{ui:inspector.surfaceStoneRound}} går fra brudsten med skarpe kanter (0 %) til runde marksten (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} og {{ui:inspector.surfaceSeed}} siger, hvor forskellige stenene er, hvor brede fugerne er, og hvordan de ligger. Begge er kun form, i én farve, så {{ui:inspector.surfacePatternPart}} kan gøre bjælkerne eller stenene til en del for sig i en anden farve. På en let buet væg med {{ui:surfaceTexture.allRound}} skæres mursten, bindingsværk, sten, firkanter og trekanter også rent langs fugerne på flader, der hælder op til 45°; der ses mønstret lige forfra, så murstenene bliver en smule længere.

{{ui:surfaceTexture.siding}} beklæder en væg med brædder, også til modelbygninger. Under {{ui:inspector.surfaceSidingBoards}} ligger de over hinanden ({{ui:surfaceTexture.sidingLevel}}) eller står side om side ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} angiver, hvor bredt et bræt er. {{ui:inspector.surfaceSidingLap}} får brædderne til at hælde ud over hinanden: ved 100 % går hvert bræt fra væggen ud til den fulde dybde som ved klinkbeklædning, og ved 0 % ligger brædderne fladt med kun fugen imellem, så bred som {{ui:inspector.surfaceSidingGap}} angiver. Vandrette brædder begynder ved underkanten, så der står et helt bræt på den.

{{ui:surfaceTexture.roof}} dækker et tag til modelbygning. Under {{ui:inspector.surfaceRoofType}} vælger du {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} eller {{ui:surfaceTexture.roofMetal}}. Stykkerne lægges i rækker fra den nederste kant, tagfoden, op ad hver flades hældning, så begge sider af et sadeltag har de tykke underkanter nederst. {{ui:inspector.surfaceSpacingRoof}} er hvad et stykke viser af sig selv; {{ui:inspector.surfaceRoofWidth}} på 0 tager dækningens egen bredde, og {{ui:inspector.surfaceRoofGap}} er sprækken mellem to stykker. Dybden er hvor langt et stykke står frem ved underkanten. Et metaltag har i stedet hævede falser, med {{ui:inspector.surfaceSpacingRoof}} imellem, eller med {{ui:inspector.surfaceRoofWidth}}, når den er sat. Næsten vandrette flader forbliver glatte; rundt om et tårns kegletag går et helt antal stykker rundt. Når {{ui:inspector.surfaceRoofPerCourse}} er slået til, beholder {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}} og {{ui:surfaceTexture.roofBeaver}} deres bredde op ad sådan en kegle: hver række har så mange stykker, som der er plads til, og spidsen forbliver glat. Det gælder også en oval kegle; en kuppel og et svajet tag beholder lige mange stykker i hver række.

{{ui:archPart.scale}} bringer {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} og {{ui:surfaceTexture.roof}} i en modelskala som H0 (1:87), så de passer til vinduer og døre i samme målestok: hvert mål sættes til den virkelige tings, en mursten er 2,6 mm lang i H0. En mursten regnes som 225 × 75 mm med sin fuge. Du kan stadig ændre hvert mål nedenunder; din ændring bliver, til du vælger en anden målestok, et andet mønster eller en anden tagdækning. Fuger og dybder sættes aldrig finere end 0,2 mm, da de ellers ikke kan ses på et print. {{ui:archPart.scaleOwn}} tager enhver målestok fra 1:10 til 1:500.

Mønsteret {{ui:surfaceTexture.cracks}} lader sprækker vokse hen over overfladen som i kintsugi, med knæk, forgreninger og en bredde, der løber ind mod enden. {{ui:inspector.surfaceCrackStart}} siger, hvor de begynder: ved topkanten af en vase eller en kop, i bunden, fra kanten til midten af en plade, eller overalt; under {{ui:inspector.surfaceCrackStyle}} bliver de til lyn. Med {{ui:inspector.surfaceCrackGold}} fyldes hakket af en selvstændig del i guld, til et andet filament; den følger med, når du ændrer eller fjerner strukturen. Under {{ui:inspector.more}} sætter du forgreninger, zigzag og skårede kanter, og en anden {{ui:inspector.surfaceCrackSeed}} kaster sprækkerne på ny.

{{ui:surfaceTexture.bark}} lægger et træs bark rundt om en stamme: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} eller {{ui:surfaceTexture.barkBeech}}, hver i sin egen størrelse og dybde. {{ui:surfaceTexture.wood}} gør legemet til et stykke træ: under {{ui:inspector.surfaceWoodType}} vælger du eg, ask, bøg, fyr eller valnød, under {{ui:inspector.surfaceWoodCut}} en stamme uden bark eller en planke, fladskåret med sine buer eller kvartskåret med lige linjer. {{ui:inspector.surfaceRingWidth}} gør årerne fine eller grove. Med {{ui:inspector.surfaceEndRings}} viser enderne af en stamme årringene, og de passer til årerne på siderne: ringene løber gennem hele legemet som i et ægte stykke træ. Under {{ui:inspector.more}} tilføjer du {{ui:inspector.surfaceWoodKnots}}, og ringene bøjer sig om dem.

Med mønsteret {{ui:surfaceTexture.text}} klæber du en tekst på legemet som et påtrykt mærkat: overfladen rulles ud omkring stedet, så bogstaverne beholder deres størrelse på en vases bug, på en skrå væg eller over kanten af en kasse. {{ui:inspector.surfaceTextAround}} (0° er forsiden, 90° er højre side) og {{ui:inspector.surfaceTextHeight}} langs aksen siger, hvor den sidder; med aksen på X eller Y er 0° toppen – det lægger teksten på en flad plade. {{ui:inspector.surfaceDirection}} graverer den ind eller rejser den op. Over en rigtig kant river den i sig som et klistermærke; statusbeskeden siger det så. Her stabler {{ui:prop.textVertical}} også bogstaverne under hinanden. Er der valgt flader, lander teksten altid på dem, også hvor {{ui:inspector.surfaceTextAround}} og {{ui:inspector.surfaceTextHeight}} sigter ved siden af.

For at holde en del af legemet glat, eller for kun at give en del struktur, bruger du et hjælpelegeme: læg en kasse, en cylinder eller en kugle der, hvor den skal være, vælg den, og vælg under {{ui:inspector.surfaceMask}} enten {{ui:surfaceTexture.maskExclude}} eller {{ui:surfaceTexture.maskOnly}}. Den bliver gennemsigtig, og den tæller med, når det andet legeme får sin struktur, også mens den er skjult. Skjul eller slet den inden printning. Andre massive legemer kan også være en maske, men ikke en importeret model, et bundt, et legeme, der selv har en struktur, eller et legeme med flere end 20.000 trekanter. Et rør eller en ring går også: hullet hører ikke til masken, så et rør over en hul cylinder giver kun ydervæggen mønster og lader indersiden og vægtykkelsen være som de er.

Resultatet er et mesh som en importeret model, og det bevarer det legeme, det blev lavet på. Vælg det senere, også efter at have gemt, og kortet viser de indstillinger, det blev lavet med: ændr dem, og klik på {{ui:inspector.surfaceChange}}, så laves strukturen igen på det legeme, samme sted og i den størrelse som det har nu. {{ui:inspector.surfaceRemove}} giver det glatte legeme tilbage. Maskelegemer tæller med igen, når strukturen ændres: skjul dem frem for at slette dem, hvis du må ændre den igen senere. Fortryd tager hvert af disse skridt tilbage. Efter {{ui:inspector.surfaceChange}} bliver kortet på den mønstergruppe, du arbejdede med, og knappen bliver synlig nederst i panelet, mens du ruller gennem indstillingerne. På et hvidt legeme er et mønster svært at se: {{ui:inspector.surfaceLook}} viser legemet i ensfarvet grå. Kun visningen ændres: legemet, dets farve og eksporten forbliver, som de er.
En krop med struktur beholder hældningen og indsnævringen fra kroppen under den: kortene {{ui:inspector.slope}} og {{ui:inspector.narrow}} viser dem nedtonet. Vil du ændre dem, så klik på {{ui:inspector.surfaceRemove}}, ændr dem, og læg strukturen på igen.

Til et print i to farver slår du {{ui:inspector.surfacePatternPart}} til, med ethvert mønster: mønsteret bliver en selvstændig del, og {{ui:inspector.surfacePatternColor}} giver det dets farve – først en, der skiller sig ud fra legemet, næste gang den, du valgte sidst. Ud af legemet er delen det, der stikker ud, og legemet forbliver, som det var; ind i legemet får legemet mønsteret skåret ind, og delen fylder fordybningen op til overfladen, som guldet i sprækkerne. De to ligger sammen i et bundt: de flytter sammen, hver beholder sin farve, og en 3MF har dem som to dele til sliceren. Ændr eller fjern overfladestrukturen som før; mønsterdelen følger med. Med flere mønstergrupper skal alle gå samme vej, ud af legemet eller ind i det; et mønster, der går begge veje, forbliver ét med legemet.

## Mal i flere farver

Til print i flere farver farver {{ui:paint.title}} dele af et legeme direkte i designet: en flade, en rund væg, indersiden af et hul, en rund plet eller et område, du tegner rundt om. Det virker som slicernes maleværktøjer, men malingen gemmes med designet. Vælg ét legeme, og klik på {{ui:paint.title}} i gruppen {{ui:editor.section.surface}}, ved siden af {{ui:inspector.surfaceTexture}}. Panelet tilbyder dit designs farver, og {{ui:paint.customColor}} blander en, du selv vælger. Under {{ui:paint.basicColors}} står farverne fra formernes farvekort. Mal så i visningen med et af seks værktøjer:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: et klik fylder fladen ud til dens skarpe kanter, som malerspanden i et tegneprogram: toppen af en kasse, væggen i en cylinder, bunden af en lomme eller indersiden af et hul, hver med ét klik. {{ui:paint.angle}} siger, hvor skarp en kant skal være for at stoppe fyldet; ved 90° går det hen over kanterne på en kasse. Før klikket lyser fladen, det ville fylde, op under markøren; [[Ctrl]] og musehjulet gør imens vinklen større eller mindre.
- {{ui:paint.mode.circle}}: et klik lægger en rund plet med den valgte {{ui:paint.diameter}} på overfladen, centreret der, hvor du klikker, også på en buet flade. Den stopper ved legemets skarpe kanter og kommer aldrig igennem på bagsiden af en væg.
- {{ui:paint.mode.brush}}: hold museknappen eller pennen nede på legemet og mal en streg, {{ui:paint.diameter}} bred. Den følger overfladen over buer og kanter og kommer aldrig igennem på bagsiden af en væg. Med en pen eller en tegneplade får {{ui:paint.pressure}} et let tryk til at male tyndere, ned til en femtedel af diameteren: godt til øjne, tænder og fine streger. [[Ctrl]] og musehjulet, eller tasterne `[` og `]`, gør penslen eller cirklen større eller mindre; en gennemsigtig kugle på legemet viser, hvor den maler. Med {{ui:paint.ball}} maler cirkel og pensel alt inde i kuglen, også rundt om kanter og i fordybninger, som slicernes kugle.
- {{ui:paint.mode.height}}: et klik maler et bånd, {{ui:paint.band}} højt, vandret rundt om hele legemet i den højde, som et pandebånd; en gennemsigtig ring viser, hvor det går.
- {{ui:paint.mode.lasso}}: hold museknappen nede, og tegn rundt om et område. Det, du ser inden for formen, bliver malet; bagsiden af legemet bag den gør ikke.
- {{ui:paint.mode.magnet}}: klik nogenlunde langs en kant, og stregen finder den: hvor overfladen knækker, legemets omrids mod det, der ligger bagved, eller kanten af maling, der allerede er på. Klik på det første punkt, dobbeltklik eller tryk [[Enter]] for at lukke den; [[Backspace]] tager det sidste punkt tilbage, [[Esc]] kasserer stregen. Det, du ser indenfor, bliver malet, som med lassoen: for at fylde et øje, du har tegnet rundt om med penslen, klikker du én gang langs dets kant. Den mærker også bløde buer på en modelleret overflade, som kanten af en øjenhule. {{ui:paint.smooth}} udjævner stregen, før den lægges, også ved lassoen; hjørner bliver, hvor de er.

![En kasse malet med tre af værktøjerne: toppen fyldt med gult, en hvid cirkel foran og en grøn stjerne tegnet med lassoen på siden; ved siden af panelet Mal.](shot:paint)

Flere legemer kan males på én gang, for eksempel en væg af klodser: vælg dem alle, og åbn {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} og {{ui:paint.mode.height}} maler så hvert valgt legeme, de når, {{ui:paint.mode.fill}} og {{ui:paint.mode.circle}} det, du klikker på. Hvert legeme forbliver sit eget, og ét strøg over dem alle er ét trin for Fortryd. Tegnet over flere legemer udelader lassoen det, et andet legeme skjuler: legemer, der står bagved, og de flader, to klodser rører hinanden med.

{{ui:paint.eraser}} tager malingen af igen med de samme værktøjer, {{ui:paint.clear}} tager det hele af på én gang. Hvert strøg er et trin for sig, så [[Ctrl]]+[[Z]] tager det sidste tilbage. Mellem strøgene drejer højre museknap visningen som altid; {{ui:paint.done}} eller [[Esc]] lukker panelet. {{ui:paint.gaps}} rydder op: flader i én farve, der er mindre end {{ui:paint.gapArea}}, får farven omkring dem, så løse pletter forsvinder, og printeren skifter farve sjældnere.

{{ui:paint.pick}} tager en farve fra et hvilket som helst legeme i visningen: klik på stedet, der viser den, og du maler videre med den farve. {{ui:paint.replace}} gør én farve til en anden, overalt hvor den ses på de legemer, du maler, også deres egen: vælg farven, der skal væk, og klik så på knappen under den. For Fortryd er det ét trin.

{{ui:paint.mode.smooth}} rydder op i kanterne mellem farverne. Maling, der følger trekanterne i et mesh, som i en 3MF, der er malet i en slicer, og en streg tegnet med rystende hånd har kanter, der løber i trappetrin og bølger. Dette værktøj gør dem til glatte linjer; legemets overflade bliver præcis, som den er. Før penslen hen over en farvekant for at udglatte den der, eller klik på {{ui:paint.smoothAll}} for alle farvekanter på én gang; forinden viser linjer i visningen, hvor farvekanterne vil løbe. {{ui:paint.smoothStrength}} siger, hvor langt et trappetrin eller en bølge må være for at forsvinde; længere former bliver stående. {{ui:paint.smoothAngle}} bevarer det, der skal være skarpt: et hjørne i en farvekant, der knækker med denne vinkel eller mere, forbliver et hjørne, som på en firkant eller en stjerne, og en farvekant langs en så skarp kant på legemet bliver på kanten. En lille plet eller en tynd streg beholder sin størrelse, og hvor tre farver mødes, mødes de stadig, uden mellemrum mellem dem. Hver udglatning er ét trin for Fortryd. På et meget stort mesh tilføjer én omgang kun et begrænset antal trekanter; statuslinjen siger det, når den stoppede der, og en udglatning mere fortsætter.

{{ui:paint.mirror}} maler også den anden side af legemet med hvert strøg: {{ui:paint.mirror.x}}, {{ui:paint.mirror.y}} eller {{ui:paint.mirror.z}}, én af dem eller flere på én gang. To øjne, to ører eller fire poter bliver malet på én gang. Gennemsigtige planer gennem legemets midte viser, hvor spejlet står, og endnu en kugle viser, hvor penslen maler på den anden side. Spejlet hører til legemet og drejer med det. På et legeme, der ikke er ens på begge sider, lander et fyld, en cirkel eller en penselstreg på den nærmeste overflade, der vender i den spejlede retning; hvor den anden side ikke har nogen inden for rækkevidde, bliver der ikke malet noget der. En lasso maler det, der fra den anden side ses inden for dens spejlede omrids, og et højdebånd løber i den spejlede højde. Et strøg og dets spejlbilleder er ét trin for Fortryd. Viskelæderet og penslen i {{ui:paint.mode.smooth}} spejles også.

Kanterne af en cirkel eller en lasso skæres ind i legemets mesh: en cirkel på en kasses flade er rund og ikke et par trekanter, og legemet forbliver lukket. Malingen hører til legemet: den flytter og drejer med det, strækkes med, når du ændrer størrelsen, og et strøg, der ikke finder noget længere efter en ændring, udelades. 3MF-eksporten skriver malingen som malede flader, som OrcaSlicer, Bambu Studio og PrusaSlicer printer med deres filamenter (se [Filer og gemning](chapter:files-and-saving)); en OBJ beholder også farverne, en STL forbliver i én farve. Omvendt tager en 3MF, der er malet i en af disse slicere, sine malede flader med som bemaling på legemet, og du kan ændre den som din egen.

En gruppe, der er skåret til ét legeme, for eksempel en kasse med sine huller, males som ét legeme: mal den, efter hullerne er skåret, så bliver malingen, når du ændrer gruppen åbnet. Delene i et bundt males hver for sig. Et malet legeme, som du grupperer med andre eller skærer et hul i, beholder sin maling: gruppen begynder med {{ui:inspector.multicolor}} slået til. Er {{ui:inspector.multicolor}} slået fra, vises gruppen i én farve. En gruppe med {{ui:inspector.multicolor}} slået til beholder sine farver, når du afrunder eller faser kanterne, udhuler den med væggene indad, sletter flader, forenkler den eller deler den; efter {{ui:editor.tool.offset}}, {{ui:inspector.surfaceTexture}} eller udhuling med væggene udad kan de være væk, og så siger statuslinjen det. Et importeret mesh, der ikke er lukket, males på sine egne trekanter.

## En vase

{{ui:shape.vase}} er et legeme for sig til vaser, potter og lampeskærme. Dens mål står under {{ui:inspector.properties}}, dens form på kortet {{ui:inspector.vaseForm}} og dens mønster på kortet {{ui:inspector.vasePattern}}; alt kan ændres når som helst, også efter at du har gemt:

![En vase med sine indstillinger: diameter og højde først, og nedenunder form og mønster på hvert sit kort.](shot:vase)

- {{ui:prop.vaseProfile}}: flaske, buget, skål med hals, tønde, cylinder eller tragt. Højden og den bredeste diameter er formens egne mål: træk i håndtagene, eller tast {{ui:prop.vaseDiameter}} og {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: en cirkel, et polygon med rundede hjørner eller en bølge (blød, spids, buer eller finner). {{ui:prop.vaseTwist}} drejer tværsnittet op ad højden, {{ui:prop.vaseSway}} får det til at svinge frem og tilbage.
- {{ui:prop.vaseVaseMode}}: slået til er vasen et massivt legeme til slicerens vasetilstand (også kaldet spiralisering): sliceren printer én væg i en spiral og udelader toppen og fyldet. {{ui:prop.vasePrintView}} viser den, som den bliver printet, et tyndt kar åbent foroven; slået fra ser du det massive legeme. Med {{ui:prop.vaseVaseMode}} slået fra får vasen en rigtig væg og bund til et normalt print. Med {{ui:prop.vaseBottom}} på 0 mm har den hule vase ingen bund: et rør, åbent i begge ender, til klokker, mundstykker og rør. {{ui:prop.vaseRimEdge}} og {{ui:prop.vaseBaseEdge}} afrunder eller affaser kanten foroven og bundens yderkant, hver med sin egen {{ui:lid.topEdgeSize}}. På en hul vase formes kanten udvendigt og indvendigt, med højst den halve væg fra hver side, hvilket giver en helt rund læbe; et mønster på væggen og en overfladestruktur forbliver, som de er.

{{ui:prop.vaseSection2}} blander tværsnittet ind i et andet op ad højden, for eksempel fra en cirkel i bunden til en sekskant i toppen.

En ny vase er glat. Kortet {{ui:inspector.vasePattern}} viser hvert mønster som en flise med et billede af det, beregnet sådan som vasen får det. Ud over riller, striber, Voronoi-fuger og facetter er der ophøjede relieffer som {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} eller {{ui:vase.effectHexagons}}, mønstre beregnet ud fra formler som {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} eller {{ui:vase.effectHammered}}, og {{ui:vase.effectLeaves}} med deres egen række bladformer; med {{ui:vase.leafOwn}} tegner du selv et halvt blad. {{ui:vase.effectPicture}} lægger dit eget billede eller en indtastet {{ui:prop.vasePatternText}} på vasen som relief: lyse steder står frem, mørke ligger dybere, overalt, som et bånd rundt om vasen eller én gang. Reliefet ligger på vasens egen form, og bunden imellem er sænket med {{ui:prop.vaseReliefDepth}}, så intet stikker ud over omridset; {{ui:prop.vasePatternCount}} siger, hvor mange gange mønstret går rundt, {{ui:prop.vaseZoneFrom}} og {{ui:prop.vaseZoneTo}}, hvor det begynder og slutter. Hvor vasen bliver smallere, bliver mønstret mindre med den; {{ui:prop.vaseLeafFixed}} holder det lige stort og sætter i stedet færre rundt om halsen. Under {{ui:inspector.more}} står de finere indstillinger og {{ui:prop.vasePrintFriendly}}, som er slået til fra start: hver underkant af et relief stiger da højst med 45°, så vasen printes uden støtter. Når et mønster når op i halsen, hvor et låg sidder, tilbyder kortet at holde halsen glat. Mens du trækker i en skyder, viser visningen vasen groft og bygger den helt, når du slipper.

{{ui:inspector.vaseDraw}}, højt oppe i vasens indstillinger, åbner et stort vindue af sit eget over arbejdsplanet: i det tegner du vasen selv, i rigtige millimetre. Du flytter det ved sin titelbjælke og gør det større fra sit hjørne; vasen i visningen følger hver ændring. {{ui:vaseDraw.tabProfile}} viser den fra siden: træk i punkterne, det øverste sætter højden, det bredeste diameteren; {{ui:vaseDraw.handle}} giver et punkt en vinkel, {{ui:vaseDraw.corner}} et knæk. {{ui:vaseDraw.tabSection}} viser tværsnittet fra oven, og {{ui:prop.vaseDrawSymmetry}} spejler eller gentager det, du tegner. {{ui:vaseDraw.tabTwist}} tegner snoen som en kurve op ad højden. En SVG-fil fra et tegneprogram bliver tværsnittet eller kropsformen, meshet af en modelvase (STL, 3MF, OBJ) kropsformen. Et foto af en vase kan lægges bag tegningen for at aftegne, eller {{ui:vaseDraw.takeOutline}} tager dens omrids. {{ui:vaseDraw.trace}} gør det samme med indstillinger: {{ui:vaseDraw.traceThreshold}} for, hvor tydeligt genstanden skal skille sig ud fra baggrunden, {{ui:vaseDraw.tracePoints}} (3 til 40) og {{ui:vaseDraw.traceCorners}}; den nye kropsform vises først i rødt over billedet og bliver vasens med {{ui:vaseDraw.traceApply}}. Står vasen foran en urolig baggrund (en reol, et rum), finder søgningen den ikke; så fanger **{{ui:vaseDraw.traceLasso}}** den: klik groft rundt om vasen, mellem to klik følger linjen selv kanten, og et klik på det første punkt, et dobbeltklik eller [[Enter]] lukker den. Kropsformen kommer så fra lassoen; {{ui:vaseDraw.traceLassoOff}} lader søge igen. Ét træk med musen er ét trin i Fortryd; mens du trækker, viser visningen vasen nogenlunde. Kropsformen tegnes til venstre for aksen, som i en skitse, der roteres; højre side er dens spejlbillede. Når du er færdig, lukker **{{ui:inspector.vaseDrawDone}}** nederst vinduet: alt det tegnede er allerede på vasen.

![Vinduet til at tegne vasen: omridset med sine punkter på millimeterpapir og ved siden af felterne til det valgte punkt.](shot:vase-drawing)

Linjen redigeres som i en skitse. Hold [[Alt]] ([[Option]] på en Mac) nede, og træk et vilkårligt sted i den for at bøje den; punkterne bliver, hvor de er. [[Alt]] og et klik på et punkt skifter mellem {{ui:vaseDraw.corner}} og {{ui:vaseDraw.round}}, og [[Alt]], når du griber et håndtag, deler det, så kun den side flytter sig. Et dobbeltklik på linjen tilføjer et punkt. Er {{ui:sketch.refine}} slået til, tilføjer et enkelt klik på linjen et punkt, og et klik på et punkt fjerner det, det ene efter det andet, indtil du trykker på [[Esc]]. Knapperne til visningen står øverst til venstre som i skitsen, og {{ui:inspector.snapGrid}} nederst til højre bestemmer det trin, punkterne klikker fast på. Under {{ui:vaseDraw.groupPhoto}} indstiller du med skydere, hvor høj og hvor bred genstanden på fotoet er i virkeligheden.

Øverst på kortet {{ui:inspector.vaseForm}} siger {{ui:vase.purpose}}, hvad legemet skal bruges til: en {{ui:shape.vase}} eller en {{ui:vase.purposePot}} (biblioteket har også sin egen flise til urtepotten). En urtepotte får sine egne former ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), en rigtig væg, drænhuller og en underskål samt et kort {{ui:vase.purposePot}} med det, der hører til. {{ui:prop.vaseDrainHoles}} slår hullerne til og fra; rækkerne nedenunder bestemmer, hvor mange der er, og hvor brede de er. {{ui:prop.vaseDrainCenter}} sætter et hul med egen størrelse i midten; {{ui:prop.vaseDrainAround}} sidder på en indstillelig {{ui:prop.vaseDrainRing}} (ved 0 efter bunden), fra {{ui:prop.vaseDrainStartAngle}}. Huller, der ikke passer, udelades, og kontrollen siger hvorfor. Grunden står også lige under hullernes felter. {{ui:prop.vaseSaucer}} giver en skål, potten står i, som {{ui:vase.saucerFormPlate}} eller {{ui:vase.saucerFormHug}}, vandret eller med en {{ui:prop.vaseSaucerRise}}, der går halvt rundt om potten; {{ui:vase.saucerDocked}} er en skål, der sidder i flugt under potten og fører dens omrids videre nedad, holdt af tapper eller magneter. {{ui:prop.vaseInnerPot}} tilføjer en potte med huller i bunden, som tages op ved vanding; den holder afstand til indervæggen også der, hvor potten har lameller eller buer. {{ui:prop.vaseWallMount}} giver potten en flad ryg med en skinne og lægger en holder frem, der skrues på væggen; potten skydes ind fra oven og skjuler skruerne. {{ui:vase.partsAssemble}} sætter underskål, inderpotte, et låg eller holderen sammen om potten for at se, hvordan de passer, og tjekker dem mod hinanden: kortet nævner hvert par, der går ind i hinanden, eller siger {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} lægger dem klar til print igen.

Det tredje valg under {{ui:vase.purpose}} er en {{ui:prop.vaseLamp}} (også til den har biblioteket sin egen flise). Den får skærmformer, der printes uden støtter ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), en tynd væg og en holder til fatningen: med {{ui:prop.vaseLampSpokes}} bliver pladen om fatningen en ring på eger, så lys og varm luft kommer igennem. {{ui:vase.lampOnBase}} stiller skærmen uden bund på en sokkel for sig med en LED-skive eller en skruefatning i ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); kablet kommer ud bag på foden. {{ui:vase.lampWall}} laver en væglampe: den forreste halvdel af skærmen med en flad ryg og en bagplade med skruehuller som en del for sig. {{ui:prop.vaseLampBulb}} holder en almindelig pære (eller dine egne mål) op mod skærmen: printtjekket siger, om den passer, og hvor tæt den kommer på væggen. I slicerens vasetilstand står en skærm på en sokkel eller over en LED-puck og printes uden bundlag.

Kortet {{ui:inspector.vaseFloor}} rummer det, kroppen uden form har brug for. På en hul vase: drænhuller med en hældning mod dem, en hul fod, en åben væg ({{ui:prop.vaseCutout}}: Voronoi, bikube, diamanter eller cirkler, til lanterner og kurve) og en {{ui:prop.vaseLamp}}, hængende, stående på en fatning, over en LED-puck, på en sokkel for sig eller på væggen. På en massiv vase skærer {{ui:prop.vaseReinforce}} fine slids, hvorigennem sliceren printer ribber indeni eller en dobbelt væg i sin vasetilstand, i én kørsel. Fordybninger til gummifødder kan bruges til begge. {{ui:prop.vaseRubberFootRing}} og {{ui:prop.vaseRubberFootStartAngle}} bestemmer, hvor de sidder, ligesom hulcirklen for drænhullerne; ved 0 sidder hver tæt ved kanten. Et drænhul, der ville løbe ind i en fordybning, udelades, og kontrollen siger det. {{ui:prop.vaseWatertight}} hæver væggen og bunden på en hul vase til mindst 1,6 mm.

På kortet {{ui:inspector.vaseParts}} får vasen sit tilbehør. {{ui:prop.vaseLegs}} kan være formet på, så de er en del af vasen, eller laves til at stikke i, med bøsninger i bunden; et stativ holder vasen fra neden. En {{ui:prop.vaseSaucer}} opsamler vandet, eller gemmer sig i foden. En hul vase kan få en {{ui:prop.vaseInsert}}: en plantindsats, en med vandbeholder til en potte der vander sig selv, en holder til stangler eller vandrør. Et {{ui:prop.vaseLid}} glider over kanten, låser i en rille eller skrues på et gevind i væggen. Som {{ui:vase.lidTeapot}} bliver vasens top selv til låget, som på en tekande: {{ui:prop.vaseLidHeight}} (eller {{ui:prop.vaseLidJoint}}, fra bunden) bestemmer dets højde, mønster og drejning fortsætter hen over samlingen, en kant holder det i åbningen, og {{ui:prop.vaseLidKnob}} tilføjer en knop, der limes i et hul ovenpå. {{ui:inspector.vasePartsMake}} lægger delene ud ved siden af vasen som selvstændige objekter, klar til print, omvendt hvor det printer bedre. Vasen har allerede bøsningerne, rillen eller gevindet. Med {{ui:prop.vaseVaseMode}} slået til er de der ikke: ben til at stikke i og snap-, skrue- og tekandelåg kræver en hul vase. Efter at have ændret en indstilling lægger du dem ud igen: delene fra før bliver erstattet. Passer en del ikke til denne vase, siger programmet det, for eksempel når en indsats ikke ville komme igennem en smal hals. Der er mindst tre ben; med ben er der ingen fordybninger til gummifødder, og hullerne i bunden er bøsningerne til ben, der stikkes i – {{ui:vase.legsNone}} under {{ui:prop.vaseLegs}} fjerner dem.

Kortet {{ui:inspector.vasePrint}} fortæller hvad vasen kræver at printe: sin vægt i det valgte {{ui:prop.vaseMaterial}} og længden af filament – for en massiv vase udregnet til slicerens vasetilstand, én linje langs væggen. Under det er der noter om at printe den: et overhæng på mere end 45° og hvor det sidder, en væg der er for tynd, hvad et låg, en lampe eller ben kræver, og slicerens indstillinger for ribber og en dobbelt væg. Et tekandelåg tjekkes, som det printes, på hovedet på sin top: der hænger en skulder, der bliver smallere mod kanten, over. En farvet linje øverst sammenfatter det: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} eller {{ui:vase.verdictNotes}}. Ved et relief nævner bemærkningerne også overhængende underkanter og mønsterdele, der er for fine at printe.

{{ui:prop.vaseQuality}} sætter, hvor fint vasen deles i trekanter: finere ser glattere ud, men gør programmet langsommere ved store vaser.

En glat rund vase er et eksakt legeme, ligesom en drejet skitse: en cirkel som {{ui:prop.vaseSection}}, intet mønster, lige kant foroven og forneden, og intet skåret ind i den (ingen drænhuller, gennembrudt væg, låg, lampe, ben, hul fod, fordybninger til fødder eller vægskinne). Så tager den {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} og {{ui:editor.tool.deleteFace}}, og STEP-eksporten skriver dens ægte buede væg. Enhver anden vase forbliver et net af trekanter.

## Patties: en mønsterplade

{{ui:shape.patties}} er en flad plade med et mønster: en skabelon til glasur eller maling, et stempel, en måtte til at rulle et mønster ned i ler, en bordskåner, en ventilationsrist. Du finder den i biblioteket under {{ui:library.section.decorative}}. Pladen bygges ud fra sine indstillinger hver gang, så alt kan ændres når som helst, også efter at du har gemt:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} under {{ui:patties.group.patterns}}, hvis former passer ind i hinanden; under {{ui:patties.group.figures}} et hjerte, en dråbe, en måne, et kors, et blad, en pote, en sekskant eller en stjerne, hver en figur for sig. Valget giver mønsteret en god begyndelse; rækkerne nedenunder viser derefter kun det, som dette mønster bruger. Linjen under feltet siger, hvor mange figurer pladen har, og hvor stor en del af den de fylder.
- {{ui:prop.pattiesMode}}: figurerne er skåret gennem pladen, står på den, er trykket ned i den eller kommer alene, uden plade. Figurer alene, gjort til hul og grupperet med et legeme, skærer deres mønster i det legeme.
- {{ui:prop.pattiesGap}}: pladens mindste bredde mellem to figurer, i millimeter. Ingen bro mellem to figurer er tyndere, så en skabelon bliver i ét stykke, og broerne kan printes. Mellem kronbladene på en blomst er broerne halvt så brede, men mindst 0,4 mm, som er én streng fra en almindelig dyse. Med {{ui:patties.mode.raised}} er stregerne kun riller mellem figurerne og bliver ikke printet, så de kan gå ned til 0,2 mm i trin på 0,05 mm: fine fuger mellem mursten til modeljernbanen. {{ui:prop.pattiesFrame}} er den massive kant rundt om mønsteret.
- {{ui:prop.pattiesBulge}}: over 0 er figurerne størst i ét punkt og bliver mindre væk fra det, under 0 er det omvendt. De to rækker for brændpunktet flytter det punkt; i ringe er der én række, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} eller {{ui:patties.layout.polar}}. I ringe beholder hver figur sin form og vokser med sin ring, og broerne er lige så brede ved kanten som i midten.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} En anden {{ui:prop.pattiesSeed}} ryster dem på ny; hulpladen beholder sine mål, så dens kroge passer.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

Med {{ui:patties.group.figures}} gentages én figur: et hjerte, en dråbe, en måne, et kors, et blad, en pote, en sekskant eller en stjerne – eller din egen. {{ui:inspector.pattiesMotifLoad}} henter den fra en tegning (SVG) eller et billede (PNG, JPG), hvis omrids tegnes op. Huller i figuren fyldes ud, så intet falder ud af en skabelon. Din egen figur bestemmer, hvor tæt rækkerne står. Er den spids i siderne, som en sekskant der ligger på sin flade side, bliver den lidt mindre, så rækkerne griber ind i hinanden som i en honningtavle; med færre figurer på tværs bliver den større igen. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} og {{ui:patties.outline.star}} under {{ui:prop.pattiesOutline}} giver pladen hjørner: en sekskant, en trekant, en stjerne. {{ui:prop.pattiesCorners}} eller {{ui:prop.pattiesPoints}} bestemmer, hvor mange der er, fra 3 til 12. Pladen begynder med lige lange sider; trækker du den til en anden størrelse, bliver den strakt.

{{ui:patties.outline.fan}} under {{ui:prop.pattiesOutline}} laver en skabelon til et krus eller en urtepotte. Mål krukkens diameter foroven og forneden og længden af dens side, og skriv dem ind: pladen bliver krukkens side, rullet fladt ud. Printet 0,6 til 1 mm tyk kan den bøjes rundt om krukken, og mønsterets rækker løber vandret rundt om den. {{ui:prop.pattiesSeamless}} efterlader kun en halv bro i hver ende, så mønsteret fortsætter, hvor enderne mødes.

{{ui:inspector.pattiesSvg}}, under indstillingerne, gemmer pladens kant og hver figur som en tegning i millimeter, til en laserskærer eller en skæreplotter.

En mønsterplade er et præcist legeme: den tager afrundinger, affasninger og huller og kommer med i STEP-eksporten. Meget store mønstre forbliver et mesh, som stadig kan grupperes, skæres og eksporteres som STL eller 3MF.

## En billedramme

{{ui:shape.pictureFrame}} er en ramme til et foto eller et tryk, med en fals på bagsiden til glas, billede, passepartout og bagplade. Du finder den i biblioteket under {{ui:library.section.decorative}}. Den ligger på ryggen med forsiden opad, for sådan printes den uden støtter. Rammen bygges ud fra sine indstillinger hver gang, så alt kan ændres når som helst:

![En billedramme, der ligger på ryggen med forsiden opad, sådan som den printes.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} eller {{ui:pictureFrame.pictures.hinge}}, til to billeder i samme størrelse. Ved siden af hinanden deler de én liste i midten, og rammen hænger på væggen som én. Med hængsel er det to rammer, der står på en hylde som en åben bog: {{ui:inspector.separateParts}} skiller dem ad, så hver kan printes for sig, på ryggen. Skub derefter et stykke filament på 1,75 mm gennem hvert hængsel som stift; linjen under indstillingen siger hvor langt. Hængslet kræver en lige side, så en oval får den fælles liste. Har rammen drejeknapper, så markér efter adskillelsen hver ramme sammen med dens knapper og brug {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), så de flytter sig samlet. Med {{ui:pictureFrame.hingeFlat}} lukker de to rammer fladt, forside mod forside, som en bog, og intet trykker på hængslet; derfor stikker det lidt frem foran. Slået fra stikker intet frem, men rammerne kan kun foldes cirka halvt sammen.
- {{ui:pictureFrame.format}}: en almindelig størrelse som 13 × 18 cm eller A4, eller {{ui:pictureFrame.formatOwn}} med {{ui:pictureFrame.artWidth}} og {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} er, hvor langt rammen når ind over billedets kant forfra. {{ui:pictureFrame.swap}} gør et billede i højformat til et i tværformat og omvendt; ophængene bliver øverst, så på et billede i tværformat sidder de på den lange side. {{ui:prop.length}}, {{ui:prop.width}} og {{ui:prop.height}} øverst er hele rammens udvendige mål. Ændrer du dem, strækkes den færdige ramme kun, med liste og nøglehuller; {{ui:pictureFrame.artWidth}} og {{ui:pictureFrame.artHeight}} bygger den på ny.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} og {{ui:pictureFrame.backerThickness}} bestemmer, hvor dyb falsen er. Med {{ui:pictureFrame.mat}} ligger der et passepartout foran fotoet; {{ui:pictureFrame.matBorder}} er, hvor bredt det ses rundt om fotoet, og rammen vokser med lige så meget.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (med {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} eller {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} eller {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} og {{ui:pictureFrame.profileHeight}} er listens mål, {{ui:pictureFrame.relief}} er, hvor dybt dens form går, og {{ui:pictureFrame.edgeBreak}} tager skarpheden af begge synlige kanter.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} eller {{ui:pictureFrame.edge.zigzag}}, med {{ui:pictureFrame.edgeAmplitude}} og {{ui:pictureFrame.edgePitch}}. Mønstret fordeles, så det går jævnt op hele vejen rundt om rammen.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} eller {{ui:pictureFrame.hangers.two}} skærer nøglehulsslidser i bagsiden af den øverste liste. Sæt et søm eller en skrue med hoved op til 8 mm i væggen, stik hovedet gennem det runde hul, og lad rammen glide ned. Slidserne åbner mod byggepladen, så rammen stadig printes uden støtte.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} eller {{ui:pictureFrame.turnButtons.two}} sætter små drejelåse på bagsiden, der holder bagpladen, så den ikke skal limes. De printes på plads med rammen, hver i sin egen lomme ved falsen. Læg glas, billede og bagplade i, og drej hver lås en kvart omgang, så den når ind over bagpladen; drej den tilbage for at tage billedet ud.

Linjen under indstillingerne fortæller, hvor store glas, passepartout og bagplade højst må være, hvor meget af billedet der ses, og hvor dyb falsen er. Hvis falsen skal bruge mere plads, end listen har, bygges listen højere eller bredere, og det står også i linjen.

En ramme, der er større end byggepladen: {{ui:pictureFrame.split}} under rammens indstillinger åbner {{ui:editor.tool.split}} med {{ui:split.modeFit}}, som skærer den i stykker, der passer på pladen og samles med samlestykker. Linjen over knappen siger, om rammen passer hel, eller hvor mange stykker den skæres i. En billedramme med glat yderkant er et præcist legeme: den tager afrundinger, affasninger og huller og kommer med i STEP-eksporten. Rammer med mønstret yderkant forbliver et mesh, som stadig kan grupperes, skæres og eksporteres som STL eller 3MF.

Med én ophængning midt på den øverste liste flytter snittet sig lidt til siden for nøglehulsslidsen, hvor pladen har plads, så begge stykker får deres samlestykker, og slidsen forbliver hel.

## Bygningsdele til modelhuse

Døre, vinduer, butiksfacader, kviste, skorstene, gargoiler og skilte til et modelhus eller en modeljernbane: biblioteket har dem under {{ui:library.section.architecture}}, én flise for hver stil. En flise sætter en del i sin stil ind; i delens kort vælger du derefter en hvilken som helst af de 62 dele under {{ui:archPart.model}}, afgrænset med {{ui:archPart.style}} eller med et ord i {{ui:archPart.search}}. Delen bygges ud fra sine indstillinger, så alt kan ændres når som helst:

![En bygningsdel til et modelhus, et justerbart buevindue, med delsøgning, stil, delliste og knappen til udskæringen i kortet.](shot:arch-part)

- {{ui:archPart.width}} og {{ui:archPart.height}} bygger delen igen i den størrelse, så buer og mursten beholder deres form. At trække i håndtagene strækker den kun.
- {{ui:archPart.scale}} bestemmer den modelbaneskala, delen bygges i: O, H0, TT, N eller {{ui:archPart.scaleOwn}} for enhver anden, for eksempel 1:100. Kataloget er tegnet i O (1:45); i en anden målestok bliver {{ui:archPart.width}}, {{ui:archPart.height}} og {{ui:archPart.relief}} mindre eller større sammen, og den næste del fra biblioteket begynder i samme målestok. Når {{ui:inspector.keepProportions}} er slået til, tager en ny {{ui:archPart.width}} både {{ui:archPart.height}} og {{ui:archPart.relief}} med, og omvendt; [[Shift]]+[[Enter]] i feltet gør det samme for en enkelt ændring.
- Rækkerne nedenunder viser, hvad netop denne del har: {{ui:archPart.relief}}, dens inddeling (sprosser, fyldinger, brædder), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} for en kvist, {{ui:archPart.text}} for et skilt, {{ui:archPart.hollow}} med {{ui:archPart.smokeDia}} til en røggenerator og {{ui:archPart.openPanes}} til at sætte klar folie i bagfra.
- {{ui:archPart.bevel}}: vindueskarme og gesimser er skrå forneden, så delen printes uden støtte.
- {{ui:archPart.barWidth}} (vinduer og døre med sprosser): hvor brede sprosserne er. Uden egen værdi følger de størrelsen og bliver tynde på et lille vindue. Til en 0,4 mm dyse sætter du 0,8 til 1 mm, så kan de printes selv på et vindue på 12 × 8 mm. Gør vinduet mindre med {{ui:archPart.width}} og {{ui:archPart.height}}: træk i rammen strækker også sprosserne.
- {{ui:archPart.textBothSides}} (hængeskilte): teksten står på begge sider af skiltet og kan læses fra begge retninger på gaden. Skiltet printes stadig fladt på siden uden støtte.

Tallet i en flises hjørne viser, hvor mange dele dens stil har; hold markøren over flisen for at se det ved siden af de 62 i alt.

Til en murstensmur med nicher, for eksempel en støttemur på en modeljernbane, har {{ui:archPart.cat.klinker_stadthaus}} to dele uden vindue:

- **Brick Arch (Rowlock)**: en bue af sten på højkant med en til tre ringe under **Brick Rings**. {{ui:archPart.width}} er nichens bredde og {{ui:archPart.height}}, hvor højt åbningen rejser sig over dens øverste hjørner, som buen sidder på; ringene går udenom. Den halve bredde giver en rundbue, mindre en flad stikbue, mere en spidsbue. {{ui:archPart.addCutout}} sætter nichens buede top på plads som et hul, så dybt som {{ui:archPart.wall}}: gruppér det med muren, så får nichen sin runde top.
- **Brick Capping Course**: afdækningen oven på en mur; den kommer derop med [[C]]. **Length** løber langs muren, {{ui:archPart.height}} er murens tykkelse og {{ui:archPart.relief}} højden af ét skifte. **Brick Courses** bestemmer, hvor mange skifter der er: hvert er forskudt en halv sten, og det øverste står på højkant.

En ny del ligger på ryggen, på den side der limes på: sådan printes den også bedst. Før den hen over en væg, så lander den oprejst på væggen, ligesom enhver ny form lander på fladen under markøren; en del du allerede har, flytter du derhen med [[C]]. En kvist lander på samme måde på et skråt tag. Et hængeskilt og en skorsten tilbyder også {{ui:archPart.posePrint}} under {{ui:archPart.pose}}.

Placér delene først, og giv så væggen dens overflademønster: mursten, sten, brædder og bindingsværk slutter pænt rundt om hver del på væggen, med {{ui:archPart.clearance}} afstand, og delen sidder på et glat leje. {{ui:archPart.smoothTexture}} slår det fra for én del. Flytter du en del senere, så lav mønstret igen.

{{ui:archPart.addCutout}} sætter åbningen, der hører bag delen, på plads der som et hul: åbningerne bag ruderne til en lampe, åbningen under en kvist, røgkanalen i en hul skorsten gennem taget. {{ui:archPart.wall}} bestemmer, hvor dybt det går. Gruppér det med væggen eller taget, så går det igennem.

{{ui:inspector.separateParts}} skiller en bygningsdel ad i sine stykker, ét legeme pr. farve: karm, dørblad, fyldinger, glas, skilt og bogstaver. Hvert stykke bliver, hvor det var, i farven på det, det er, så du kan male det, give det sin egen struktur, sætte et hængsel på en dør eller printe glas og bogstaver i et andet filament. Stykkerne overlapper stadig, hvor de var samlet, så tilsammen er de delen igen. En adskilt del mister sine indstillinger: indstil størrelsen først.

### Trin for trin: en murstensvæg med et vindue

1. Sæt en {{ui:shape.box}} ind som væg, og giv den for eksempel 100 × 4 × 70 mm.
2. Åbn {{ui:library.section.architecture}} i biblioteket, og træk et vindue hen på forsiden af væggen. Det står oprejst på væggen med ryggen mod den.
3. I vinduets kort vælger du en anden del under {{ui:archPart.model}}, hvis du vil, og indstiller {{ui:archPart.width}} og {{ui:archPart.height}}.
4. Til en lampe inde i huset sætter du {{ui:archPart.wall}} til væggens tykkelse (her 4 mm) og klikker på {{ui:archPart.addCutout}}. Vælg væggen og udsparingen, og klik på {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): nu har væggen åbningen bag ruderne.
5. Vælg væggen, åbn {{ui:inspector.surfaceTexture}}, og vælg {{ui:surfaceTexture.bricks}}. Murstenene stopper rundt om vinduet, og det beholder et glat leje at blive limet på.
6. Print vinduet på ryggen, sådan som en ny del ligger, og lim det på dets leje. Eller print det sammen med væggen, mens væggen ligger på ryggen: de skrå vindueskarme behøver ingen støtte.

### Et hustag

{{ui:shape.houseRoof}} er et færdigt tag til et modelhus. Du finder det under {{ui:library.section.architecture}}. Det ligger på sin flade underside, printer altså uden støtter, og sættes oven på væggene. {{ui:houseRoof.type}} giver {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (en pyramide over et kvadratisk hus), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} og {{ui:houseRoof.type.mansard}} med en stejl nederste del samt {{ui:houseRoof.type.shed}}.

![De seks tagtyper side om side.](shot:house-roofs)

Skriv husets størrelse, målt uden på væggene, i {{ui:houseRoof.length}} og {{ui:houseRoof.width}}: {{ui:houseRoof.overhang}} lægges til hele vejen rundt, og {{ui:houseRoof.pitch}} bestemmer højden. Du kan også ændre størrelsen med håndtagene, så følger hældningen med.

Taget er massivt. Til et lys indeni bruger du {{ui:editor.tool.hollow}} med åben underside. {{ui:inspector.surfaceTexture}} med {{ui:surfaceTexture.roof}} dækker det med spån eller tegl, og kviste og skorstene lander på de skrå flader.

### En vinduesramme

{{ui:shape.windowFrame}} er en flad ramme med lige store åbninger, målt på millimeteren: et kontorvindue i spor N, en række fabriksvinduer, et vindue med sprosser. Du finder den under {{ui:library.section.architecture}}. {{ui:prop.width}} og {{ui:windowFrame.windowHeight}} er vinduets ydermål, {{ui:windowFrame.depth}} dets tykkelse. Den ligger på ryggen, som den printes.

- {{ui:windowFrame.columns}} og {{ui:windowFrame.rows}}: 3 og 1 er tre åbninger side om side, 1 og 3 tre åbninger over hinanden, 2 og 3 et vindue med seks ruder.
- {{ui:windowFrame.border}} er bredden rundt om åbningerne, {{ui:windowFrame.divider}} bredden af sprosserne imellem.

Åbningerne deler det, der er tilbage, og er alle lige store. Linjen under {{ui:windowFrame.divider}} giver lysningen for hver åbning. Er der ikke plads, siger den, hvor mange åbninger der passer, og rammen forbliver lukket, indtil de passer. Den advarer også, når en kant eller sprosse er tyndere end 0,4 mm, én linje fra en almindelig dyse. Kant og sprosser beholder deres bredde, når du senere ændrer størrelsen, indtastet eller med håndtagene.

Eksempel: 18 × 8 mm med 3 åbninger side om side, 1 mm kant og 0,8 mm sprosser giver åbninger på 4,8 × 6 mm.

### En stige med rygbøjler

{{ui:shape.cagedLadder}} er en fast stige med rygbeskyttelse til modelsiloer, tanke og industribygninger, bygget ud fra dens mål i millimeter. Du finder den under {{ui:library.section.architecture}}. Den står oprejst med væggen bag sig og bliver ét sammenhængende legeme. {{ui:cagedLadder.height}} er stigens højde: en højere stige får flere trin, og sætter du også {{ui:cagedLadder.cageEnd}} højere, får rygbeskyttelsen flere bøjler. {{ui:cagedLadder.cage}} slår rygbeskyttelsen til eller fra; bøjlerne sidder i begge ender og jævnt imellem.

Linjen under {{ui:cagedLadder.firstRung}} angiver den frie bredde, antallet af trin og bøjler og dybden fra væggen, og advarer, når noget ikke passer eller er tyndere end 0,4 mm.

Eksempel: 45 mm høj, 4,8 mm bred, vanger og trin 0,65 mm, et trin hver 3. mm fra 3 mm giver 14 trin og 3,5 mm frit; en rygbeskyttelse fra 15 til 42 mm med bøjler højst 9 mm fra hinanden har bøjler ved 15, 24, 33 og 42 mm.

### En indgangstrappe

{{ui:shape.entryStairs}} er en kort trappe med repos foran en hævet dør i en modelbygning, bygget ud fra sine mål i millimeter. Du finder den under {{ui:library.section.architecture}}. Den står med væggen bag sig og bliver ét samlet legeme, en del for sig til at printe og lime foran døren. {{ui:entryStairs.rise}} er reposens højde, dørtrinnet: flere {{ui:entryStairs.risers}} gør hvert trin lavere og trappen længere, reposen bliver, hvor den er.

{{ui:entryStairs.style}} er massiv beton (lukkede trin) eller åbent træ (planker mellem to vanger). {{ui:entryStairs.railing}} sætter stolper og en håndliste i venstre, højre eller begge sider, set når man går op, med en stolpe ved hvert trin. Linjen under {{ui:entryStairs.landing}} giver hvert trins højde, bredden i alt og hvor langt trappen rager ud fra væggen.

Eksempel (spor N): 3,6 mm til dørtrinnet i 3 trin, 6,5 mm fri bredde, trin på 1,3 mm og en repos på 4 mm giver tre trin på 1,2 mm og 6,6 mm fra væggen; med 4 trin bliver reposen på 3,6 mm.

### En platform med gitterrist

{{ui:shape.gratingPlatform}} er en repos eller gangbro til modeller af industribygninger, med en gitterrist af stål som gulv og gelænder rundt om. Den passer godt til stigen med rygbøjler og indgangstrappen. Du finder den under {{ui:library.section.architecture}}. Den ligger fladt, som den printes, og bliver ét sammenhængende legeme. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} og {{ui:gratingPlatform.frame}} bestemmer gulvet; risten fylder selv feltet inden for rammen.

![Tre dele til modeljernbanen: stigen med rygbøjler, indgangstrappen og platformen med gitterrist og gelænder.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} er et relief på en plade (stængerne står på en massiv bagside, {{ui:gratingPlatform.reliefDepth}} dybt, til meget små skalaer) eller åben (rigtige åbninger mellem stængerne, alle forbundet med rammen). Når du skifter fra det ene til det andet, bliver grundfladen, oversiden og gelænderne de samme. Bærestængerne fordeles jævnt, så hvert mellemrum er mindst {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} drejer mønstret 90°. Linjen under {{ui:gratingPlatform.minimum}} giver antallet af stænger, deres faktiske mellemrum og afstanden mellem tværstængerne, og advarer, når en åben rists stænger eller mellemrum eller gelænderet er tyndere end mindstemålet for print.

Hver kant har sin egen kontakt til gelænderet. {{ui:gratingPlatform.postSpacing}} er den største afstand mellem stolperne; {{ui:gratingPlatform.midrail}} og {{ui:gratingPlatform.toePlate}} tilføjer en mellemliste og en liste ved foden. {{ui:gratingPlatform.opening}} efterlader et hul i én kants gelænder til en stige eller trappe, med en stolpe på hver side; {{ui:gratingPlatform.openingOffset}} måles fra venstre ende af for- og bagkanten og fra bageste ende af venstre og højre kant.

Eksempel (spor N): 12 × 8 mm med en ramme på 0,8 mm, gelænder på alle fire kanter og en åbning på 4 mm, 2 mm fra hjørnet af venstre kant, midt på den korte kant. Bærestænger på 0,3 mm med mellemrum på mindst 0,5 mm giver 7 stænger med 0,54 mm mellemrum, og tværstænger højst 1,5 mm fra hinanden giver 6 af dem med 1,49 mm afstand.

### En gittermast

{{ui:shape.latticeTower}} giver dig delene til en antennemast i et modellandskab. Du finder den under {{ui:library.section.architecture}}. Under {{ui:latticeTower.part}} vælger du {{ui:latticeTower.section}}, {{ui:latticeTower.top}} med en muffe til antennens rør, {{ui:latticeTower.basePlate}} eller {{ui:latticeTower.topPlate}}. På rigtige master står benene ofte 30 cm fra hinanden: i målestok 1:10 er det 30 mm under {{ui:latticeTower.face}}.

![En samlet antennemast af bundplade, sektion og top ved siden af enkeltdelene på byggepladen, med gittermastens indstillinger til højre.](shot:lattice-tower)

Dele med samme værdier for {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} og tappe passer oven på hinanden. Tappene på den ene dels ben går ned i hullerne under den næste. Print en bundplade, så mange sektioner du vil, og en top, og sæt dem sammen. 0 under {{ui:latticeTower.pin}} udelader tappe og huller.

Til en modelbane vælger du først {{ui:archPart.scale}}: alle tårnets mål følger med, kun {{ui:latticeTower.play}} og {{ui:latticeTower.bolt}} bliver. Skriv derefter det ønskede mål som det rigtige mål divideret med målestokken, for eksempel `50ft/160` i N. I små målestokke ville stængerne blive for tynde til at printe, så {{ui:latticeTower.minRod}} går da op på 0,8 mm. Masten bliver lidt kraftigere end forbilledet, og der er ikke plads til tappe i benene.

{{ui:latticeTower.bracing}} bestemmer, hvordan benene er forbundet. Felterne er fordelt jævnt, og ingen er højere end {{ui:latticeTower.bay}}. En stor værdi for {{ui:latticeTower.end}} lader benene være frie i begge ender, for eksempel til et fundament.

For at samle delene i designet skal du justere dem efter deres midte og løfte hver del, til dens fod står oven på benene under den. Så står tappene i hullerne.

## Rørbøjle

{{ui:shape.pipeClamp}} slutter om et rør eller en stang og spændes med skrue og møtrik. Du finder den under {{ui:library.section.connections}}. Den ligger fladt, som den printes, med røret lodret og skruen vandret.

![En rørbøjle i ét stykke, med lommen til møtrikken i et af ørerne.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} skifter mellem {{ui:pipeClamp.onePiece}} og {{ui:pipeClamp.twoHalves}} (to modstående spalter og to skruer). {{ui:pipeClamp.strap}} laver en halv ring med to flade vægører, gennemgående huller og valgfri forsænkning til hovedet (uden møtriklomme, kun til ét rør). Slå {{ui:pipeClamp.singleEar}} til for en ethulsbøjle med øre kun på den ene side. Med {{ui:pipeClamp.slots}} (kun til ét rør) skæres smalle slidser i hele hullets bredde, så ringen bøjer i stedet for at blive belastet, når du trækker den over et stort rør; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} og {{ui:pipeClamp.slotDepth}} styrer dem, og ydervæggen beholder altid mindst 1,2 mm. {{ui:pipeClamp.pClip}} bygger et tyndt bånd næsten hele vejen rundt om kabel eller rør med to afrundede flige oven på hinanden adskilt af {{ui:pipeClamp.gap}}; én vægskrue går gennem begge flige (kun ét rør, ingen hovedforsænkning eller møtriklomme).
- {{ui:pipeClamp.spacer}} (kun med {{ui:pipeClamp.strap}}) tilføjer en separat plade, der sidder mellem bøjle og væg, så røret holdes fri af væggen med {{ui:pipeClamp.spacerThickness}}. Den har samme omrids og samme skruehuller som bøjlen og ligger klar til print ved siden af. Vælg tilsvarende længere skruer.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} og {{ui:pipeClamp.wall}} bestemmer ringen; {{ui:pipeClamp.widthAlongPipe}} er boksens højde.
- {{ui:pipeClamp.gap}} er spalten, skruen lukker, og {{ui:pipeClamp.screwSize}} vælger hul, forsænkning og møtriklomme fra M3 til M8.
- {{ui:pipeClamp.earLength}} gør ørerne længere uden for ringen, så der er plads til spændeskiver (ikke ved {{ui:pipeClamp.pClip}}). Hullet bliver i midten, og øret bliver aldrig kortere, end skrue og lommer kræver.
- {{ui:pipeClamp.sinkHead}} og {{ui:pipeClamp.nutPocket}} kan slås fra hver for sig for et glat hul.
- {{ui:pipeClamp.diameter2}} over 0 sætter en anden ring med egen diameter ved siden af den første, til to rør side om side: i ét stykke har hver ring sin egen spalte og skrue for enden, som to halvdele går én spalte gennem begge ringe, og der sidder en skrue i hver ende. {{ui:pipeClamp.screwRows}} sætter flere skruer side om side på et bredt spændebånd; bredden vokser med.

Linjen under {{ui:pipeClamp.parts}} viser hvilken skrue (ISO 4762) og møtrik du skal købe, eller hvilke vægskruer til en vægbøjle eller en P-klips. {{ui:pipeClamp.widthAlongPipe}} stopper ved den mindste bredde, der har plads til skruehovedet eller møtriklommen, angivet under feltet, så legemet forbliver lukket.

## Nøglehulsophæng

{{ui:shape.keyhole}} er billedrammens nøglehul som et hul for sig, så enhver del kan hænge på et søm eller en skrue i væggen. Du finder det under {{ui:library.section.holes}}. Det er åbent forneden: sæt det i bagsiden af en del, der ligger på byggepladen, med undersiden på pladen. Skruens hoved går gennem det runde hul, så glider delen ned, til hovedet griber fat bag kanten.

- {{ui:prop.keyholeHead}} er det runde hul til hovedet; kammeret bag kanten er lige så bredt. {{ui:prop.keyholeLength}} er hele nøglehullet, fra enden af det runde hul til enden af slidsen.
- {{ui:prop.keyholeShank}} er den smalle slids til skruens skaft, {{ui:prop.keyholeLip}} kanten, hovedet griber fat bag, og {{ui:prop.keyholeDepth}} hvor dyb lommen er. Lad mindst 1,5 mm materiale stå over den.

Set oppefra peger slidsen væk fra dig: drej formen, så den peger mod toppen af delen, som den hænger. Kammerets flade loft er en kort bro, der printes uden støtte.

![Et nøglehulsbeslag som hul, med hovedhul, slidslængde, skaftslids og læbe i egenskaberne.](shot:keyhole)

## Byggeklodser

Under {{ui:library.section.bricks}} har biblioteket byggeklodser, der passer på knopperne på de klodser, du allerede har: plader, klodser, fliser, grundplader, skråklodser, runde klodser, kegler, hjørneplader, buer og klodser med huller. Hver post er et udgangspunkt; i egenskaberne laver du enhver størrelse ud af den. Klodserne bygges efter de mål, systemet har haft i årtier: 8 mm fra knop til knop, en plade 3,2 mm høj og en klods tre plader høj. Der laves kun enkle dele uden skrift på knopperne og uden et mærkenavn.

![En byggeklods på 2 × 4 på en plade med knopper og klodsens indstillinger: type, almindelig størrelse, længde og bredde i knopper, højde i plader.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} Tandhjul og hjul drejer på din egen krydsaksel gennem deres krydshul; et tandhjul har 8 tænder pr. knop af sin størrelse, så to tandhjul griber i hinanden, når afstanden mellem deres aksler er halvdelen af deres størrelser lagt sammen: to på 3 knopper ved en afstand på 3 knopper. Print tandhjul og hjul liggende. På et tandhjul drejer {{ui:prop.boreRotation}} krydshullet i grader uden at flytte tænderne, og knappen ved siden af sætter en halv tands forskydning med ét klik.

{{ui:library.section.bricksAdapter}}: tre dele, der får din egen form til at passe på klodser. {{ui:brick.type.studHoles}} og {{ui:brick.type.undersideHole}} er udskæringer: stil dem i niveau med den flade underside af din form, og gruppér begge. {{ui:brick.type.studHoles}} skærer et hul til hver knop og passer til enhver flad underside, også mellem skrå vægge. {{ui:brick.type.undersideHole}} skærer hele hulrummet i en plade ud på én gang og lader rørene stå; {{ui:brick.plates}} bestemmer, hvor dybt. {{ui:brick.type.looseStuds}} er til en flad overside: sæt dem på, gruppér begge, og klodser kan klikkes på der. {{ui:brick.play}} gælder for alle tre.

{{ui:brick.type.axleHole}}: en aksel går lodret ned gennem pladen, hvor fire knopper mødes. {{ui:brick.type.gutter}} har en rende på langs i stedet for knopper, {{ui:brick.type.steps}} stiger bagud en række ad gangen. {{ui:brick.type.figure}} er et lille menneske i ét stykke, der står på to knopper. {{ui:brick.plates}} gør den til et barn eller en voksen, og næsen viser, hvad der er forrest. {{ui:brick.type.movingFigure}} er det samme menneske i fire dele: print dem, som de ligger, og tryk hovedet og armene på, til de klikker. Så drejer hovedet, og armene svinger. {{ui:brick.play}} gør leddene løsere eller strammere. På en figur, der er større end normalt, er hullet i hovedet af sig selv lidt videre, så hovedet er lettere at sætte på.
Passer på knopperne på de byggeklodser, du allerede har.

- {{ui:brick.type}} skifter delens art. En plade, en klods, en flise og en grundplade er alle {{ui:brick.type.block}}: de adskiller sig kun i højde, knopper og underside.
- {{ui:brick.commonSize}} vælger straks en gængs størrelse. {{ui:brick.length}} og {{ui:brick.width}} tæller knopper, {{ui:brick.plates}} tæller plader: 1 er en plade, 3 en klods. Linjen under angiver størrelsen i mm og for en skråklods dens vinkel.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} giver en flise, {{ui:brick.studs.center}} en forskudt plade. {{ui:brick.hollow}} giver rørene, der griber om knopperne nedenunder; slået fra er undersiden massiv som på en grundplade.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} fordobler alt, {{ui:brick.scale.mini}} halverer det. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} tilpasser pasningen til din printer: Print først en 2 × 2-klods og prøv den på klodser, du har. For stram: hæv den med 0,05; for løs: sænk den. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} Værdien sætter du under {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} Ved normal størrelse er 1,2 mm almindeligt, og fra 1,5 mm rører væggene knopperne nedenunder. Prøv det på én klods først: tykkere vægge gør klodser sværere at skille ad. {{ui:brick.playForAll}} giver også vægtykkelsen videre.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

Rammen følger indstillingerne. Undtagen ved fri størrelse tager træk i rammen eller en indtastet størrelse de nærmeste hele knopper og plader, så delen aldrig strækkes og stadig passer på andre klodser. Print klodser med knopperne opad og uden støtter.

## Pil

{{ui:shape.arrow}} er en flad pil, der viser en retning, for eksempel hvilken vej en knap drejer. Læg den på en flade og lav den hævet eller forsænket som enhver anden form.

![En lige og en buet pil. Den buede er markeret, og dens indstillinger står til højre.](shot:arrow-shape)

- En lige pil peger på langs; {{ui:prop.arrowHeadWidth}} er dens bredde. En buet pil løber med uret rundt om en cirkel: {{ui:prop.diameter}} er spidsens yderkant, {{ui:prop.arrowAngle}} er hvor langt den går rundt.
- {{ui:prop.arrowShaft}} og {{ui:prop.arrowHead}} bestemmer formen, {{ui:prop.arrowDouble}} giver endnu en spids, og {{ui:prop.arrowReverse}} vender retningen på en buet pil.

## Æg

{{ui:shape.egg}} under {{ui:library.section.basic}} er først et massivt æg. Under {{ui:prop.eggParts}} vælger du i stedet to hule halvdele, for eksempel til at gemme slik i til påske, eller en takket revne.

- {{ui:prop.width}} og {{ui:prop.height}} er altid det lukkede ægs mål; to dele side om side fylder mere. {{ui:prop.eggWidest}} bestemmer, hvor højt over bunden ægget er bredest. {{ui:prop.eggBase}} får det til at stå fast; uden den rører et æg i ét stykke næsten ikke byggepladen. {{ui:prop.eggHole}} er et hul til en snor gennem spidsen, i et æg i ét stykke helt igennem til bunden.
- Ægget deles i to halvdele ved det bredeste punkt. {{ui:eggParts.screw}}: et gevind holder dem sammen ({{ui:prop.pitch}} bestemmer, hvor groft det er). {{ui:eggParts.slip}}: friktion holder dem. {{ui:eggParts.click}}: en vulst klikker ind i en rille. Sådan et æg er mindst 20 mm bredt og 30 mm højt; et mindre gøres så stort.
- {{ui:eggParts.hinge}}: ægget åbnes og lukkes som en æske. Print begge halvdele, som de står, sæt dem sammen, og skub et stykke 1,75 mm filament gennem hængslet som stift; linjen under {{ui:prop.eggParts}} siger hvor langt. Foran klikker en vulst på plads ({{ui:prop.eggBead}} bestemmer hvor hårdt), og den lille flig over den åbner ægget. Halsen har her en fast længde.
- {{ui:prop.eggNeck}} er, hvor langt den nederste halvdel går op i den øverste; en længere hals holder bedre. {{ui:prop.bearingClearance}} er pladsen mellem dem på hver side: mere, hvis halvdelene sidder for stramt, mindre, hvis de sidder for løst. I et nyt æg starter det med din printers spillerum, når du har målt det med pasprøven (i kapitlet om print), ellers med 0,2 mm. Halvdele, der stikkes sammen, starter med det halve, for kun friktionen holder dem. Når de klikker, er det {{ui:prop.eggBead}} og ikke spillerummet, der bestemmer, hvor hårdt de lukker: mindre, hvis de ikke klikker sammen, mere, hvis de går for let fra hinanden.
- {{ui:eggParts.crack}}: en rille løber i zigzag rundt om ægget; {{ui:prop.eggCrackWidth}} og {{ui:prop.eggCrackDepth}} bestemmer den. {{ui:eggParts.broken}}: to hule skaller, hvis takkede kanter passer ind i hinanden, uden en samling, der holder dem. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} og {{ui:prop.eggCrackAt}} former revnen i begge tilfælde.
- Ægget tegnes med så mange sider, som dets størrelse kræver. Slå {{ui:prop.sidesFollowSize}} fra for selv at indstille {{ui:prop.sides}} fra 32 til 512 i trin på fire; værdien gælder hele vejen rundt og nedefra og op. Halvdele, der går ind i hinanden, bliver aldrig grovere, end deres størrelse kræver, så pladsen mellem dem bevares. Det eksakte legeme er altid rundt.

Halvdele og skaller står side om side, klar til print; {{ui:inspector.separateParts}} gør dem til to objekter. De er allerede hule, og {{ui:prop.bentTubeWall}} bestemmer, hvor tykke de er. I alle sine former er ægget et eksakt legeme, og STEP-eksporten skriver det sådan. Et æg i ét stykke huler du ud med {{ui:editor.tool.hollow}}; har det en revne, og vokser væggene {{ui:shell.direction.inward}}, bliver det samtidig til et net af trekanter. {{ui:prop.eggPointedCeiling}} er slået til som standard, så hulheden snævrer ind til en spids og de runde ender printer uden støtte; slå den fra for en rund hulhed som ydersiden. Et lavt, bredt æg har ikke plads til så stejlt et loft og kan stadig kræve støtte, og det samme gælder et æg fra en tidligere version.

![Forrest et æg i to halvdele, der skrues sammen, bagved et i ét stykke med en takket revne, ved siden af indstillingerne med bredde, højde, dele og bredeste punkt.](shot:egg)

På hule halvdele og knækkede skaller skærer {{ui:shell.openWall}} gennemgående Voronoi-celler gennem begge dele, mens samlingsringen, samlingen, hængselleddene, åbningstappen, en flad bund og snorehullet forbliver lukkede. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} og {{ui:shell.openWallShuffle}} former mønsteret; {{ui:shell.openWallSupportFree}} er slået til fra start og peger cellernes top opad i printretningen uden støtte. Når {{ui:shell.openWall}} slås til, slås {{ui:prop.eggPointedCeiling}} fra for en ensartet vægtykkelse helt ud i spidserne (du kan altid slå det til igen; så printer indersiden ved spidserne også uden støtte).

![Et hængslet æg med åben Voronoi-væg, begge halvdele ved siden af hinanden klar til print, ved siden af indstillingerne.](shot:egg-open-wall)

## Profilstang

{{ui:shape.profileBar}} under {{ui:library.section.basic}} er en lige stang med tværsnit som en konstruktionsprofil, til rammer, skinner og afstivninger. {{ui:prop.profileBarType}} vælger tværsnittet: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} eller {{ui:profileBar.insert}}.

- {{ui:prop.width}} og {{ui:prop.height}} er tværsnittets ydre mål, {{ui:prop.length}} er stangens længde. {{ui:prop.profileBarWeb}} er tykkelsen af den stående del, {{ui:prop.profileBarFlange}} tykkelsen af pladerne på tværs, og {{ui:prop.profileBarRadius}} afrunder hjørnerne imellem dem. En I-bjælke, der er lige så bred som høj, er en H-bjælke. I U-profilen er kroppen bunden, og flangerne er de to sider.
- {{ui:profileBar.c}}: som {{ui:profileBar.u}}, men de to sider ender i korte læber, der vender indad igen, som i metalbyggeri. {{ui:prop.profileBarLipLength}} er, hvor langt en læbe når ind, målt udefra; læberne er lige så tykke som siderne ({{ui:prop.profileBarFlange}}). Profilen står på sine læber, så kun toppen skal spændes over under print.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} har 35 mm DIN-skinnen, 7,5 eller 15 mm høj. Den ligger på sine to flanger, og {{ui:prop.profileBarHat}} er det udvendige mål på den hævede del. Hold {{ui:prop.profileBarFlange}} tæt på originalen, så clips stadig passer, og gør {{ui:prop.profileBarWeb}} større, hvis skinnen skal bære noget: plast bøjer før stål.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} har 20, 30 og 40 mm med en not på hver side. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} og {{ui:prop.profileBarBore}} kan ændres. Noterne varierer fra producent til producent, så mål dine møtrikker først. 20 × 40 mm har to noter på hver lang side og én på hver kort side.
- {{ui:profileBar.insert}}: skubbes ind fra enden i noten på profilen {{ui:profileBar.slotted}} og lukker den plant med ydersiden. {{ui:prop.profileBarSize}} nævner den profil, den passer til, og {{ui:prop.snapFitClearance}} er mellemrummet på hver side. Den ligger på den brede side, så den printes uden støtter. Til andre noter ændrer du bredden, højden og de to tykkelser.
- {{ui:prop.profileBarFill}} i indstillingerne for en {{ui:profileBar.slotted}} lægger en massiv stang ved siden af, som fylder en not helt til bunden. Den følger profilens størrelse og længde, og {{ui:prop.profileBarFillPlay}} er mellemrummet på hver side. Den skydes ind fra enden og printes uden støtte. Sletter du profilen, bliver fyldningen, så den kan printes alene; kopiér den til flere noter.
- {{ui:prop.profileBarSnap}} er et dæksel, der klikker ind i noten udefra: de to ben griber fat bag læberne på begge sider. {{ui:prop.profileBarSnapGrip}} er, hvor langt de når bag hver læbe. Tryk den ind fra den ene ende til den anden; tag den ud ved at skubbe en lille skruetrækker ind mellem dæksel og læbe og løfte. Den printes liggende på dækslet uden støtte og kan kortes af til enhver længde.
- Skal en stang glide i en anden del, så kopiér den, gør kopien til et hul, og gruppér den med delen. {{ui:prop.profileBarClearance}} gør hullets tværsnit større på hver side; længden bliver, så lad hullet stikke lidt ud af delen i enderne.

Hver profil er et eksakt legeme: du kan afrunde og affase dens kanter, og STEP-eksporten skriver den som et sådant.

![De ni profiler side om side: I, T, U, C, Z og L, DIN-skinnen, notprofilen og notindsatsen.](shot:profile-bar)

![En notprofil med sine to fyldninger ved siden af: den massive og dæklisten, der klikker ind.](shot:profile-bar-fillers)

## Bølgeplade

{{ui:shape.corrugatedSheet}} under {{ui:library.section.architecture}} er til tage og vægge på modelhuse, haller og skure. {{ui:prop.corrugatedType}} vælger tværsnittet: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} eller {{ui:corrugated.seam}}.

- {{ui:prop.width}} og {{ui:prop.height}} er tværsnittets ydre mål, {{ui:prop.length}} løber langs bølgerne. {{ui:prop.corrugatedThickness}} er tykkelsen på selve pladen.
- {{ui:prop.corrugatedPitch}} er afstanden fra den ene bølgetop til den næste. Der er altid plads til et helt antal på tværs af bredden, så pladen bygges med den nærmeste afstand, der passer; linjen under indstillingen viser den. Begge kanter ender fladt: læg to plader ved siden af hinanden, og mønstret fortsætter.
- {{ui:corrugated.rPanel}} og {{ui:corrugated.agPanel}} er de to plader, som de fleste metalbygninger i Nordamerika er beklædt med. Begge starter med den rigtige plades forhold: en afstand på 9,6 gange højden for R-panelet (12 til 1 1/4 tomme) og 12 gange for Ag-panelet (9 til 3/4 tomme). Gør pladen et helt antal afstande bred, så passer de præcist.
- Små bølger kan printes liggende. Stil en plade med store bølger på enden, ellers skal bølgetoppene have støtte.

Pladen er et eksakt legeme: du kan skære huller i den og afrunde dens kanter, og STEP-eksporten skriver den som et.

![De seks bølgeplader ved siden af hinanden: bølge, trapezplade, ribbeplade, R-panel, Ag-panel og stående fals.](shot:corrugated-sheet)

## Ædelsten

{{ui:shape.gemstone}} under {{ui:library.section.basic}} laver dekorative ædelsten til smykker og pynt. {{ui:prop.gemCut}} vælger mellem seks slibninger: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} eller en glat {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} sætter bredden på den flade top som andel af bredden, {{ui:prop.gemGirdle}} kanten i millimeter og {{ui:prop.gemCrown}} kroneandelen på en hel spids sten.
- {{ui:prop.gemFlatBack}} er slået til som standard: undersiden er flad til limning og print uden støtte. Slå den fra for en hel spids sten, som printes med støtte eller på hovedet på taflen.
- For en passende fatning: duplikér stenen, gør den lidt større, lav den til et hul og gruppér med emnet.

Hver slibning er et eksakt legeme, så kanter kan rundes og STEP-eksport virker rent.

![De seks slibninger side om side.](shot:gemstone)

## Formbar cylinder

{{ui:shape.shapedCylinder}} under {{ui:library.section.basic}} er en cylinder, hvis over- og underside kan hvælve ud eller ind, hver for sig. Set ovenfra kan den også være en oval, et D eller en bønne.

- {{ui:prop.shapedEdge}} er væggens højde. Den bliver, mens {{ui:prop.shapedTop}} og {{ui:prop.shapedBottom}} flytter midten af de to sider. Du kan også trække i prikkerne over midten.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} til en skål med ens tykkelse eller {{ui:shapedBottomMode.mirror}} til en linse.
- {{ui:prop.shapedTopRim}} og {{ui:prop.shapedBottomRim}} afrunder kanterne. {{ui:prop.shapedOpening}} gør den til en ring eller en bøsning, og {{ui:prop.shapedWall}} er ens hele vejen rundt.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} og {{ui:prop.shapedFullness}} former omridset: 100, 50 og 0 er den almindelige cirkel eller oval.

Den er et eksakt legeme: du kan udhule den, bruge den som hul og afrunde dens kanter, og STEP-eksporten skriver den som et sådant.

![Fire formbare cylindre: en kuppel, en skål, en ring og en bønneformet.](shot:shaped-cylinder)

## Kuglebane

{{ui:shape.marbleTrack}} under {{ui:library.section.systems}} er et banestykke til en kuglebane. {{ui:marbleTrack.type}} er {{ui:marbleTrack.straight}} eller {{ui:marbleTrack.curve}}; en kurve på mere end 360° er en spiral. Print nogle stykker, og sæt dem sammen.

- {{ui:marbleTrack.slope}} er, hvor meget banen falder, jævnt hele vejen: 6 % er 6 mm på 100 mm. Linjen under feltet viser faldet fra den ene ende til den anden. En spiral bygges stejl nok til, at kuglen kan komme under vindingen ovenover.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} til kugler, {{ui:marbleTrack.flat}} til små biler. Til en bil skriver du dens bredde i {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} og {{ui:marbleTrack.wall}} bestemmer tværsnittet. Det står lodret i begge ender uanset hældningen, så alle stykker med de samme tre værdier passer sammen, lige eller buede, runde eller flade.
- {{ui:marbleTrack.pinHole}} er to huller i hver ende. Stik korte stykker 1,75 mm filament i dem for at samle to banestykker; linjen under indstillingen siger, hvor dybe hullerne er. Hvis din printer laver små huller for snævre, så gør dem lidt større.
- {{ui:marbleTrack.solid}} fylder rummet under banen, så den printes uden støtter. Det kan slås til op til 350°; en spiral kræver støtter.

Når du ændrer en indstilling, bliver den øverste ende, hvor den er. Ændr størrelsen med indstillingerne: trækker du i håndtagene, strækkes banen, og så passer dens ender ikke længere til de andre.

Vil du bygge en hel bane i editoren, så flyt det næste stykkes øverste ende hen til den nederste ende af det forrige, i samme højde. Banen er et eksakt legeme: du kan afrunde dens kanter, og STEP-eksporten skriver den som et sådant.

![Kuglebaner: en lige med rund rende, en med flad bund, en kurve og en spiral.](shot:marble-track)

## Dæk og fælge

{{ui:shape.tyre}} og {{ui:shape.rim}} under {{ui:library.section.mechanics}} er to former, der passer til hinanden, til modelbiler, lastbiler og traktorer og til dine egne små hjul. Begge ligger fladt, med akslen pegende opad og hjulets yderside øverst.

- **Begynd med et forvalg:** {{ui:wheel.preset}} har syv færdige hjul: {{ui:wheel.preset.car}}, {{ui:wheel.preset.offRoad}}, {{ui:wheel.preset.tractor}}, {{ui:wheel.preset.truck}}, {{ui:wheel.preset.balloon}}, {{ui:wheel.preset.buggy}} og {{ui:wheel.preset.slick}}. Et forvalg sætter alle indstillinger, og dækket og fælgen fra samme forvalg passer sammen.
- **Størrelse fra et rigtigt dæk:** skriv den størrelse, der står på et rigtigt dæk, i {{ui:wheel.designation}}, for eksempel 205/55 R16, 31x10.5 R15, 335/80 R20, 7.50-16 eller 1300x530-533, og vælg din models {{ui:wheel.scale}}, fra 1:5 til 1:160 eller din egen målestok. Målene i millimeter regnes ud fra de to. Du kan også lade feltet stå tomt og selv skrive {{ui:wheel.diameter}}, {{ui:wheel.width}}, {{ui:wheel.rim}}, {{ui:wheel.rimWidth}} og {{ui:wheel.flange}}. Mønsteret, navet og de andre detaljer bliver større og mindre med størrelsen.
- **Dæk og fælg som sæt:** {{ui:wheel.addRim}} på et dæk, eller {{ui:wheel.addTyre}} på en fælg, lægger den anden del på plads med de samme mål. {{ui:wheel.play}} er afstanden mellem de to (0,15 mm til at begynde med). Print dem hver for sig, eller gruppér dem til én del. Til én del sætter du spillerummet lidt under nul, så de to overlapper.
- **Tværsnit:** {{ui:tyre.treadWidth}}, {{ui:tyre.crown}}, {{ui:tyre.shoulder}} og {{ui:tyre.sidewall}} fører dækket fra et fladt bildæk til et rundt ballondæk. {{ui:tyre.hollow}} med {{ui:tyre.wall}} giver et hult dæk til fleksibelt filament.
- **Mønster:** {{ui:tyre.tread}} har et vejmønster, ribber, en slick, terrænklodser, mudder- og militærklodser, klodser i V-form, traktorribber og knopper. Indstil {{ui:tyre.treadCount}}, {{ui:tyre.treadDepth}}, {{ui:tyre.groove}}, {{ui:tyre.treadRows}}, {{ui:tyre.treadAngle}} og {{ui:tyre.treadWrap}}. {{ui:tyre.treadFlip}} vender mønsteret om til hjulet på den anden side af køretøjet.
- **Sidevæg:** {{ui:tyre.text}} sætter din egen hævede skrift på den ydre sidevæg. {{ui:tyre.rings}} og {{ui:tyre.ribs}} tilføjer ringe og en ring af korte ribber. {{ui:tyre.innerSide}} sætter også alle tre på den indre sidevæg.
- **Fælg:** {{ui:rim.style}} er eger eller en skive. Indstil {{ui:rim.spokes}}, {{ui:rim.spokeWidth}}, {{ui:rim.spokeTaper}}, {{ui:rim.spokeTwist}} og {{ui:rim.spokeSplit}}, eller {{ui:rim.holes}} til en stålfælg. {{ui:rim.dish}} giver en fælg med dyb kant, {{ui:rim.ring}} en beadlock-ring eller låseringen på en lastbilfælg.
- **Nav og aksel:** {{ui:rim.hub}}, {{ui:rim.bore}}, {{ui:rim.bolts}} på en {{ui:rim.boltCircle}} som bolthoveder eller huller, en {{ui:rim.cap}} og et {{ui:rim.axle}} til en rund, D-formet, firkantet eller sekskantet aksel med {{ui:rim.axlePlay}}. En sekskant på 12 mm passer til hjulmedbringerne på RC-biler i 1:10.

**Print:** print dækket liggende. {{ui:tyre.treadChamfer}} giver undersiden af hver mønsterklods en skråning på 45°, så mønsteret ikke skal have støtte, og den indre sidevæg forbliver glat, så dækket ligger fladt på byggepladen. Slå skråningen fra til en resinprinter. Et dæk med runde sidevægge hviler på en smal ring og skal have støtte under den nederste sidevæg. Fælgens kanter skråner også 45°. En fælg med flad fælgmidte kan printes med forsiden nedad uden støtte. Under indstillingerne siger panelet, når et dæk eller en fælg skal have støtte.

Begge er eksakte CAD-legemer til STEP-eksport. Et dæk med mere end 600 mønsterklodser eller mere end 16 bogstaver skrift bygges i stedet som et fint mesh. STEP-filen af et eksakt dæk er stor, omkring 10 til 40 MB, fordi hver klods har sine egne flader.

## Panelskala

{{ui:shape.panelScale}} under {{ui:library.section.enclosure}} opbygger skalastreger og opretstående tal til drejeknapper og skydere på frontplader til elektronikkabinetter. Kroppen består kun af streger, valgfri bue og tal uden bundplade (standard 0,6 mm høj): lad den være massiv til ophøjet eller flerfarvet print på en frontplade, eller skift til {{ui:inspector.hole}} for at forsænke eller gravere den.

- **{{ui:panelScale.type.dial}}:** placerer streger på en cirkelbue omkring knappen. Indstil {{ui:panelScale.diameter}} (standard 24 mm) og {{ui:panelScale.angle}} (30° til 360°, åbning nederst; ved 360° udelades den dobbelte slutstreg), og slå eventuelt {{ui:panelScale.arc}} til for at forbinde de indre ender af alle streger.
- **{{ui:panelScale.rotation}}:** (kun {{ui:panelScale.type.dial}}) drejer buen med uret, mens teksterne bliver stående lodret. Når {{ui:panelScale.angle}} er 270°, starter den med 45° ved kl. 9 og slutter ved kl. 6.
- **{{ui:panelScale.type.linear}}:** lægger vandrette streger langs en lodret bane med {{ui:panelScale.length}} (standard 60 mm) og {{ui:panelScale.numbers}} til venstre, til højre eller skjult.
- **Værdier og streger:** indstil {{ui:panelScale.from}} og {{ui:panelScale.to}} (også områder som 0 til 11 eller -20 til 3), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} og {{ui:panelScale.textSize}}. Talafstanden beregnes ud fra teksthøjden, og for tætte streger eller tal tyndes automatisk ud, så intet overlapper.
- **{{ui:panelScale.labels}}:** skriv ord adskilt af kommaer i stedet for tal, f.eks. AUX, CD, Radio, WWW til en indgangsvælger. Hvert ord får en hovedstreg, så værdier og trin er ikke nødvendige; en tom plads mellem to kommaer er en streg uden ord. Tøm feltet for at få tallene tilbage. Virker i begge typer.
- **Udskæringer i frontpladen:** {{ui:panelScale.addShaftHole}} (standard 7 mm cylinder) eller {{ui:panelScale.addSliderSlot}} (langhul i skalaens længde, standard 2 mm bred) tilføjer et almindeligt hul justeret til skalaen, som du grupperer med frontpladen.

Det er et eksakt CAD-legeme med plane stregflader, ægte cirkelbuer og skrifttypens eksakte kurver til STEP-eksport og kantværktøjer.
