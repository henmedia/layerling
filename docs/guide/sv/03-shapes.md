---
title: Placera och anpassa former
summary: Formbiblioteket, mått via siffror och handtag, färg, rotation, avsmalning och vridning.
---

Varje del i layerling börjar med en form. Av dem bygger du allt annat: former kompletterar varandra, skär ut varandra eller fogas ihop till en ny form.

## Lägga till en form

Klicka på {{ui:editor.addShape}} i verktygsfältet. Formbiblioteket öppnas.

![Formbiblioteket. Varje liten bild renderas från formens verkliga geometri.](shot:shape-menu)

Biblioteket är en lista indelad i avsnitt, från {{ui:library.section.basic}} till {{ui:library.section.bricksAdapter}}, vart och ett med antalet former i sig. Ett klick på ett avsnitts namn fäller ihop det, och webbläsaren kommer ihåg vad du har fällt ihop; första gången är alla öppna. Överst samlar {{ui:library.recent}} de fyra senaste formerna du lagt in. Sökfältet hittar en form på dess namn och på andra ord för den, även på engelska och tyska: ”USB” hittar {{ui:shape.port}}. Medan du skriver visas bara de avsnitt som har en träff; ett tomt fält tar tillbaka dina hopfällda avsnitt som de var. {{ui:myShapes.title}} överst är en enda rad tills du sparar en form där. {{ui:library.foldAll}} under sökfältet fäller ihop alla avsnitt på en gång och blir {{ui:library.openAll}}; med {{ui:library.chooseSections}} kryssar du för vilka avsnitt biblioteket över huvud taget visar, för de du aldrig använder. Ett dolt avsnitt finns kvar i sökningen, så dess former är fortfarande lätta att hitta, och raden längst ned säger hur många som är dolda och tar tillbaka valet. Former markerade som favoriter visas också under {{ui:library.favorites}} direkt efter {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} och {{ui:library.favorites}} kan också fällas ihop och döljas i {{ui:library.chooseSections}}, och att fälla ihop {{ui:myShapes.title}} för hand döljer även dess knappar. En utskrivbar översikt över alla former med plats för anteckningar finns under [Alla former i en överblick](#alla-former-i-en-oeverblick).

Biblioteket stängs efter varje form du väljer. Dess rubrikrad flyttar det så att du kan lägga det där det inte täcker stället du siktar på, till exempel över egenskapspanelen; ett dubbelklick på rubrikraden sätter tillbaka det under knappen, och platsen där du lämnade det sparas i webbläsaren. Nålen i rubrikraden håller biblioteket öppet medan du lägger in flera former i följd. Dess vänstra, högra och nedre kant samt de två nedre hörnen låter dig dra ut storleken, så brett och högt som skärmen tillåter; storleken sparas också i webbläsaren, och ett dubbelklick på en kant återställer den. Dras biblioteket smalt utelämnas namnen och bara bilderna visas; namnet dyker upp när du pekar på en form.

Välj en form. Den hänger nu på muspekaren och landar där du klickar. För den över en kropp så lägger den sig på ytan under pekaren, även lutande ytor, precis som Cruise i Tinkercad; över den tomma plattan landar den på arbetsytan. [[Esc]] avbryter placeringen. Ett verktyg som väntar på ett klick, som måttbandet, vinkelhaken, en anteckning, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} eller kantverktygen, stängs av när du väljer en form så att klicket placerar formen. Omvänt läggs formen ned igen om du slår på ett av de verktygen. Om du hellre vill att formen ska dyka upp mitt på plattan kan du stänga av placering med klick i inställningarna (området {{ui:workspace.controls}}, reglaget {{ui:workspace.cruise}}).

På en yta fäster formen mot mitten av den ytan när pekaren kommer nära den, precis som ett hörn eller en kant fäster; håll ned [[Alt]] för att sätta ned den var som helst. Drar du den i stället från biblioteket till en yta landar den alltid mitt på ytan, eller med [[Alt]] där du släpper. Mitten av ett hål fångar den på samma sätt.

Vad biblioteket erbjuder:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (tre till tjugofyra sidor), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (sidan böjs inåt till en trumpet likt en pseudosfär eller utåt till en kupol; {{ui:prop.curvedConeTop}} och {{ui:prop.curvedConeBend}} styr formen, och den kan gröpas ur och avrundas som vilken exakt kropp som helst), {{ui:shape.pyramid}} (med tre till tjugofyra sidor, alltså även tresidig), {{ui:shape.trapezohedron}} (3 till 24 sidor med dubbelt så många plana drakytor; standardvärdet 5 ger en tiosidig tärning, och med 3 sidor och en höjd på omkring 1,0607 gånger bredden blir det en kub som står på sitt hörn; {{ui:prop.trapezohedronTopFlat}} och {{ui:prop.trapezohedronBottomFlat}} skär av en eller båda spetsarna platt för diamant- eller ädelstensformer), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (en kupol som smalnar av till en rundad spets där höjden avtar med kvadraten på avståndet från axeln), {{ui:shape.head}} (ett slätt huvud- eller hjälmämne utan ansikte, visir och ögonhål, att bygga en cosplayhjälm eller en skyltdocka av; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} och {{ui:prop.headTop}} tar det från ett ägg via en klocka till ett rakt rör, det är så långt som du gör det, och det kan göras ihåligt, förskjutas och användas för att skära med som vilken exakt kropp som helst), {{ui:shape.egg}} (ett massivt ägg eller med {{ui:prop.eggParts}} två ihåliga halvor att fylla med godis, som skruvas, sticks eller klickas ihop och står bredvid varandra, klara att skriva ut; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} och {{ui:prop.eggHole}} formar det vidare; {{ui:eggParts.crack}} och {{ui:eggParts.broken}} ger det en taggig spricka, som ett spår runt om eller som två skal), {{ui:shape.torus}}, {{ui:shape.sector}} och {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** {{ui:shape.loft}} från en kontur till en annan, till exempel från fyrkantig till rund, {{ui:shape.tube}}, {{ui:shape.bentTube}} av upp till tolv raka bitar med böjar emellan, {{ui:shape.vase}}, {{ui:vase.purposePot}} och {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** {{ui:shape.counterbore}} och {{ui:shape.countersink}} för skruvhuvuden, {{ui:shape.teardrop}} för vågräta hål samt {{ui:shape.port}} för USB-, HDMI-, DisplayPort- och RJ45-uttag. {{ui:threadInsert.title}} och {{ui:magnetPocket.title}} skär ut sina hål direkt i den markerade kroppen; de dras inte in i designen. Med {{ui:shape.keyhole}} hänger en del på en spik eller skruv i väggen.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (gängstång, skruv, mutter och gängat hål), {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} under en försänkt skruv, {{ui:shape.turningKnob}} (stjärn-, ving-, visar- eller räfflat grepp för köpt bult, mutter, insats eller axel), {{ui:shape.hinge}} som skrivs ut direkt på plats, {{ui:shape.foldingHandle}} (ett bärhandtag som viks platt, utskrivet direkt på plats), {{ui:shape.dovetail}} och {{ui:shape.pipeClamp}}. Mer i [Gängor och mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** {{ui:shape.screwBoss}} för smältinsatser och självgängande skruvar, {{ui:shape.snapFit}} med sitt fäste, {{ui:shape.latch}} samt {{ui:shape.rib}} eller förstärkningskil. Mer i [Gängor och mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}}, {{ui:shape.knurl}} för grepp och {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} är en NEMA 17-motor i verklig storlek, att bygga ett fäste eller ett chassi runt. {{ui:shape.linearRail}} är en MGN9- eller MGN12-skena i verklig storlek med sin vagn.
- **{{ui:library.section.systems}}:** {{ui:shape.gridfinity}}-lådor och bottenplattor, {{ui:shape.toolInsert}}, {{ui:shape.sbcBoard}}, ett enkortsdator-kort i verklig storlek att bygga ett chassi runt, {{ui:shape.fan}}, radial- och axialfläktar vars skruvhål och luftöppningar kan nå genom en vägg, {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}} samt {{ui:shape.marbleTrack}} med raka delar, kurvor och spiraler.
- **{{ui:library.section.wallSystem}}:** {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} och {{ui:shape.skadisBoard}} för hålväggar med slitsar på 5 × 15 mm i ett rutnät på 40 mm, plus {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} och {{ui:shape.skadisSnapPeg}}, samt {{ui:shape.frenchCleat}} och {{ui:shape.shelfConnector}} för vilken vägg som helst. Mer i [Gängor och mekanik](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, även längs en cirkelbåge eller en egen kurva, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}} och {{ui:shape.qrCode}}. Mer i [Text](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.patties}}, en platta med mönster för schabloner och stämplar, och {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}} visar ett foto när ljuset lyser igenom, och {{ui:shape.lithophaneStand}} håller den upprätt.
- **{{ui:library.section.helpers}}:** {{ui:shape.ruler}}, som bara är ett mätverktyg och aldrig kommer med i en export.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (i nio stilar för fönster, dörrar, tak och skyltar), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} och {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** byggklossar med vanligt knoppavstånd i alla storlekar: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, lutande klossar, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} samt stora klossar och miniklossar.

En triangel får du på två sätt: {{ui:shape.polygon}} med tre sidor är en likbent triangel – Tinkercads ”Roof” – och {{ui:shape.wedge}} är en rätvinklig triangel. Båda är riktiga triangulära prismor. För ett triangulärt hål kopierar du formen, gör kopian mindre, gör den till ett hål och riktar in den med {{ui:editor.tool.centerOnWorkplane}} eller {{ui:editor.tool.align}}. {{ui:editor.tool.align}} centrerar en tresidig {{ui:shape.polygon}} på sin egen geometriska mittpunkt i stället för den omslutande lådan, medan {{ui:editor.tool.centerOnWorkplane}} och {{ui:shape.wedge}} använder den omslutande lådan, den minsta box som omsluter formen, så en halverad kvadrat räknas fortfarande som en hel kvadrat. Kommandosökningen ([[Ctrl]]+[[K]]) hittar också båda formerna under ”triangle”, och polygonen under ”roof”. Kilens egenskaper visar också {{ui:prop.wedgeAngle}}, vinkeln på dess sluttning mot plattan. Skriv en vinkel så ändras höjden så att den passar vid samma bredd, praktiskt för att ställa en arbetsyta på en yta snett.

{{ui:shape.cove}} är en list för ett innerhörn: två plana sidor ligger mot väggarna och sidan mellan dem är urgröpt. När {{ui:prop.width}} och {{ui:prop.height}} är lika är hålkälen en kvartscirkel som går mjukt över i båda väggarna, som en avrundad innerkant; {{ui:prop.coveRadius}} gör den flackare. Av sig själv löper hålkälen ut i ingenting i båda ändar; {{ui:prop.coveLand}} skär av de två tunna ändarna rakt, så att de går att skriva ut och en avrundning har en kant att ta. Den ligger längs sin längd som {{ui:shape.wedge}} och är en exakt kropp, så fasningar, avrundningar och STEP-exporten fungerar på den.

{{ui:shape.roof}} i biblioteket är just den polygonen med tre sidor, insatt redan liggande på en plan sida som ett tak, med spetsen uppåt. Handtaget överst ändrar triangelns höjd medan basen ligger kvar på plattan, handtagen nedtill bredden och längden. Dess tre sidor förblir som de är; för ett annat antal sidor tar du {{ui:shape.polygon}}.

På {{ui:shape.pyramid}} följer {{ui:prop.length}} och {{ui:prop.width}} med när du ändrar {{ui:prop.sides}}, så en bas med lika långa sidor förblir liksidig: med tre sidor och 20 mm bredd är varje sida av triangeln 20 mm lång. Spetsen eller den övre ytan står över basens mitt. En pyramid med ett udda antal sidor från en äldre design behåller sitt utseende tills du ändrar {{ui:prop.sides}} en gång.

{{ui:shape.slot}} kan vara smalare i ena änden än i den andra, till exempel för ett skydd över en rem mellan två remskivor. Under {{ui:inspector.properties}} ställer du in {{ui:prop.slotSmallEnd}}; den stora änden är lika bred som kapseln, och sidorna löper rakt från den ena bågen till den andra. {{ui:prop.slotCentreDistance}} är avståndet mellan de båda bågarnas mittpunkter, alltså hur långt isär remskivorna sitter. Ändrar du den lilla änden behålls centrumavståndet medan kapseln blir längre eller kortare. Den avsmalnande kapseln förblir också en exakt kropp, för avrundning, fasning och STEP.

{{ui:shape.sector}} är en skiva som du skär bort med {{ui:prop.sectorAngle}} (1 till 360°) som en visare på en klocka, från klockan tolv medsols. {{ui:prop.innerDiameter}} gör den till en ring eller ett ringsegment (vid 0 förblir delen massiv), och {{ui:prop.sectorEndRadius}} rundar de båda ändarna till en halvcirkel: det ger ett kurvat spår, till exempel för monitorfästen och andra delar som vrids och spänns fast. Stänger du av {{ui:prop.sectorRound}} blir cirklarna polygoner med det antal {{ui:prop.sides}} du ställer in (3 till 64, ett hörn klockan tolv), till exempel en bit av en sexhörning. Diameter och höjd ställer du in som på cylindern. Ramen förblir hela cirkeln, så formen vrids kring cirkelns mittpunkt.

{{ui:shape.cylinder}} kan skäras tillbaka på samma sätt: under 360° lämnar {{ui:prop.cylinderAngle}} kvar en bit som av en tårta, från klockan tolv medurs. Inställningar som inte påverkar en bit, som sidorna, är då dolda. Biten förblir en exakt kropp.

{{ui:prop.boxFrame}} gör {{ui:shape.box}} till en öppen ram i ett steg: bara stängerna längs de tolv kanterna blir kvar. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} och {{ui:prop.boxFrameZ}} bestämmer öppningen, som går igenom i alla tre riktningar; det som blir kvar av bredd, längd och höjd bildar stängerna, först 2 mm tjocka. En box som lutar, smalnar eller avsmalnar kan inte vara en ram, så där är reglaget grått. Ramen förblir en exakt kropp för avrundningar och STEP. En öppning på 0 utelämnar de snitt som behöver den: med {{ui:prop.boxFrameZ}} på 0 blir boxen ett fyrkantsrör. En {{ui:shape.roundedBox}} kan också vara en ram: hörnavrundningen rundar ramens lodräta ytterkanter, avrundningen upptill och nedtill ytterkanterna runt topp och botten, och varje öppning håller minst så stort avstånd till sidorna, toppen och botten. Utöver hörnpricken ställer en prick framtill in avrundningen av överkanterna; på en vanlig {{ui:shape.box}} gör det första draget den till en {{ui:shape.roundedBox}}. I egenskaperna för en vanlig {{ui:shape.box}} gör {{ui:prop.cornerFillet}} och {{ui:prop.topBottomFillet}} samma sak som de två punkterna, med ett tal. Hörnen i alla tre öppningarna, på alla sex sidor, rundas på en gång: som de utvändiga hörnen så länge {{ui:prop.boxFrameInnerLinked}} är på; avslaget rundar {{ui:prop.boxFrameInnerRadius}} dem för sig, varje öppning upp till halva sin smalaste sida. Med {{ui:prop.boxFrameInnerEach}} får varje öppning ett eget reglage: upptill och nedtill, fram och bak, vänster och höger. På ett fyrkantsrör, alltså med {{ui:prop.boxFrameZ}} på 0 och rundade hörn, håller {{ui:prop.boxFrameEven}} väggen lika tjock vid hörnen som längs sidorna, och väggen får då vara tunnare än {{ui:prop.cornerFillet}}; avslaget är den aldrig tunnare.

{{ui:shape.polygon}} har reglaget {{ui:prop.cornerFillet}} under {{ui:prop.sides}} och en dragpunkt på modellen, precis som {{ui:shape.roundedBox}}. En enda radie gäller för alla hörn, oavsett antal sidor. Den anges i millimeter, så en utsträckt polygon behåller runda hörn; det största värdet är där angränsande rundningar möts, och 0 är den vanliga polygonen.

{{ui:prop.polygonFlat}} vrider polygonen en halv sida, så att en plan sida vänder framåt i stället för ett hörn. Längd och bredd mäts på ramen runt polygonen: en åttahörning rör den annars med fyra hörn, så båda måtten går från hörn till hörn; med reglaget på rör den ramen med fyra plana sidor och båda måtten går från plan sida till plan sida, alltså nyckelvidden. En sexhörning har då sina plana sidor fram och bak i stället för till vänster och höger. När du växlar förblir kroppen som den är och de två talen följer med.

## Alla former i en överblick

Alla former i biblioteket i sina avsnitt, var och en med bild och namn. Knappen ovanför listan skriver ut översikten för sig eller sparar den som PDF; på utskriften finns en rad under varje form för egna anteckningar.

Alla former med varje inställning, dess område och effekt finns även i [formkatalogen (PDF)](https://layerling.com/downloads/layerling-shapes-sv.pdf).

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.box}} | En rektangulär kloss för väggar, plattor och höljen. Slå på {{ui:prop.boxFrame}} för en öppen ram av tolv stänger, eller runda kanterna med {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | En låda vars sid-, topp- och bottenkanter redan är rundade. Använd {{ui:prop.cornerFillet}} och {{ui:prop.topBottomFillet}} för mjukare kanter, eller slå på {{ui:prop.boxFrame}} för en rundad ram. |
| {{ui:shape.cylinder}} | En rund pelare, skiva eller tapp. Sänk {{ui:prop.cylinderAngle}} under 360° för att skära ut en tårtbit. |
| {{ui:shape.shapedCylinder}} | En cylinder vars topp och botten buktar utåt till kupoler eller inåt till skålar eller linser. {{ui:prop.shapedOpening}} gör den till en ring. |
| {{ui:shape.slot}} | En rundad stång eller ett avlångt hål med halvrunda ändar, även praktisk för remskydd. {{ui:prop.slotSmallEnd}} gör ena änden smalare medan {{ui:prop.slotCentreDistance}} behålls. |
| {{ui:shape.ellipse}} | En oval pelare eller skiva vars längd och bredd kan ställas in var för sig. |
| {{ui:shape.polygon}} | En liksidig pelare med 3 till 24 sidor för trianglar, sexkantiga mutterfickor och månghörningar. {{ui:prop.polygonFlat}} vrider en plan sida framåt. |
| {{ui:shape.wedge}} | En rätvinklig kil för ramper, stöd och vinklade fästen. Skriv in en {{ui:prop.wedgeAngle}} så anpassas höjden automatiskt vid samma bredd. |
| {{ui:shape.cove}} | En hålkälslist som rundar av ett innerhörn där två väggar möts. {{ui:prop.coveLand}} plattar till de tunna kanterna så att de skrivs ut snyggt. |
| {{ui:shape.profileBar}} | En balk med I-, T-, U-, C-, Z-, L-, DIN-skena-, spårprofil- eller spårinsats-tvärsnitt, valt under {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | Ett helt klot för knoppar, kulleder och runda avslut. |
| {{ui:shape.cone}} | En spetsig eller plattoppad kon för trattar, fötter och munstycken. Håll {{ui:prop.topRadius}} på 0 för en skarp spets, eller höj den för en platt topp. |
| {{ui:shape.curvedCone}} | En kon vars sida svänger inåt som en trumpet eller utåt som en kupol, formad med {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | En pyramid med 3 till 24 sidor vars bas förblir liksidig när du ändrar {{ui:prop.sides}}. Höj {{ui:prop.topWidth}} över 0 för en platt topp. |
| {{ui:shape.trapezohedron}} | En form med 6 till 48 rombformade ytor för ädelstenar eller tärningar, som börjar som en tiosidig tärning. {{ui:prop.trapezohedronTopFlat}} och {{ui:prop.trapezohedronBottomFlat}} skär spetsarna platta. |
| {{ui:shape.gemstone}} | En prydnadssten i rund-, smaragd-, princess-, päron-, marquise- eller cabochonslipning. Slå på {{ui:prop.gemFlatBack}} för att göra undersidan plan för limning och stödfri utskrift. |
| {{ui:shape.roof}} | Ett sadeltak som ligger plant på sin bas. Dra i det övre handtaget för att ändra nockhöjden medan basen ligger kvar på byggplattan. |
| {{ui:shape.roundRoof}} | En liggande halvcylinder på sin platta sida för valv, tunnlar och rundade lock. |
| {{ui:shape.halfSphere}} | En kupol som vilar på sin plana bas för fötter, knappar och runda lock. |
| {{ui:shape.paraboloid}} | En jämn kupol som smalnar av mot en rundad spets, användbar för reflektorer, noskoner och fötter. |
| {{ui:shape.head}} | En slät huvud- och hjälmform utan ansiktsdrag för cosplay-hjälmar eller ställ. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} och {{ui:prop.headTop}} formar den från ett ägg till ett rör. |
| {{ui:shape.egg}} | Ett massivt ägg eller två ihåliga utskrivbara halvor som skruvas, skjuts, klickas, gångjärnsöppnas eller spräcks isär under {{ui:prop.eggParts}}. {{ui:prop.eggBase}} gör att det står upprätt. |
| {{ui:shape.torus}} | En rund ring eller munk för handtag, tätningar och öglor. {{ui:prop.torusTube}} bestämmer hur tjock ringen är, och {{ui:prop.torusHollow}} gör den till en ihålig röring. |
| {{ui:shape.sector}} | En platt tårtbit, ringbåge eller böjd skåra skuren med {{ui:prop.sectorAngle}}. Lägg till {{ui:prop.innerDiameter}} för ett ringsegment och {{ui:prop.sectorEndRadius}} för att runda ändarna. |
| {{ui:shape.arrow}} | En platt pil för att markera riktning på vred, lock och höljen. Växla {{ui:prop.arrowStyle}} mellan {{ui:arrow.straight}} och {{ui:arrow.curved}}, eller lägg till {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.loft}} | En mjuk övergång mellan två olika konturer, till exempel fyrkantig till rund för slangadaptrar. Ställ in {{ui:prop.loftWall}} för en ihålig kanal och {{ui:prop.loftSmooth}} för en S-kurva. |
| {{ui:shape.tube}} | Ett rakt ihåligt rör eller hylsa med rund, fyrkantig, sex- eller åttakantig profil. Ange två av {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} och {{ui:prop.bentTubeWall}} så räknas den tredje ut. |
| {{ui:shape.bentTube}} | Ett rör eller en U-kanal byggd av upp till tolv raka bitar och böjar för ledningar och kablar. En U-kanal kan också få ett {{ui:prop.uChannelLid}}. |
| {{ui:shape.pipeFitting}} | Böj (15° till 180°), koppling, T-rör eller Y-rör (30° till 60°) för utsug och slangadaptrar med muff ({{ui:pipeFitting.connection.socket}}) eller stos ({{ui:pipeFitting.connection.spigot}}) i valfria mått. |
| {{ui:shape.vase}} | Ett kärl med egen kontur, räfflor, vridning och ytmönster för vaser och korgar. Slå på {{ui:prop.vaseVaseMode}} för utskrift i en enda spiralvägg. |
| {{ui:vase.purposePot}} | En blomkruka med {{ui:prop.vaseDrainHoles}} i botten och valfritt matchande {{ui:prop.vaseSaucer}}, innerkruka eller väggfäste. |
| {{ui:prop.vaseLamp}} | En stödfri lampskärm i kon-, klock-, kupol-, lykt- eller trumform med lamphållare eller fot. {{ui:prop.vaseLampBulb}} kontrollerar om din glödlampa får plats inuti. |

**{{ui:library.section.holes}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.counterbore}} | Ett stegat {{ui:inspector.hole}} som försänker en insexskruv (DIN 912) under ytan. Välj {{ui:prop.screwHoleSize}} eller slå på {{ui:prop.screwHoleSlot}} för justermån. |
| {{ui:shape.countersink}} | Ett koniskt {{ui:inspector.hole}} som låter en försänkt skruv (DIN 7991) ligga i jämnhöjd med ytan. Slå på {{ui:prop.screwHoleBothSides}} för att försänka en platta från båda sidor. |
| {{ui:shape.teardrop}} | Ett liggande skruv-{{ui:inspector.hole}} med en spetsig 45° topp så att horisontella hål skrivs ut rent utan att hänga eller behöva stöd. |
| {{ui:shape.port}} | Ett urtag som {{ui:inspector.hole}} för paneler till USB, HDMI, DisplayPort, RJ45, ljud, panelknappar, XT60 eller D-Sub-kontakter. Välj {{ui:prop.portPreset}} och lägg till {{ui:prop.portClearance}} så att kontakterna passar i utskrivna väggar. |
| {{ui:shape.keyhole}} | Ett nyckelhåls-{{ui:inspector.hole}} för baksidan av en detalj så att den glider över en väggskruv eller spik och hänger plant. |
| {{ui:threadInsert.title}} | Skär ett matchande bottenhål för en värmeinsatsgänga i mässing direkt i den valda kroppen. Välj {{ui:threadInsert.size}} och klicka på en yta för att placera det. |
| {{ui:magnetPocket.title}} | Skär en försänkt ficka med en mindre limbrunn under för en rund magnet direkt i den valda kroppen. Välj {{ui:magnetPocket.size}} och klicka på en yta för att placera den. |

**{{ui:library.section.connections}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.thread}} | Bygger en gängstång, skruv, mutter eller invändig gänga som {{ui:inspector.hole}} i metriska, tum-, rör- eller flaskmått under {{ui:inspector.threadRole}}. Lägg till {{ui:prop.clearance}} så att utskrivna gängor går lätt. |
| {{ui:shape.washer}} | En plan rund bricka enligt ISO 7089 för att fördela skruvtryck eller skapa mellanrum mellan delar, inställd via {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | En välvd täckbricka som ger en försänkt skruv ett prydligt säte på trä eller paneler, anpassad med {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | En ratt för köpta bultar, muttrar, insatser eller axlar. Välj ytterform under {{ui:prop.turningKnobGrip}} och fästets ficka under {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | Ett print-in-place gångjärn med sprint, utan sprint, koniskt, lyftbart eller snäppbart, med valfria skruvhål. {{ui:prop.hingeClearance}} håller det lättgående och {{ui:prop.hingeAngle}} förhandsgranskar hur det viks. |
| {{ui:shape.foldingHandle}} | Ett print-in-place bärhandtag som fälls plant mot en vägg eller ner i en fördjupning under {{ui:foldingHandle.mount}}. {{ui:foldingHandle.play}} styr hur lätt leden lossnar. |
| {{ui:shape.dovetail}} | En glidande laxstjärtsfog som låser ihop två delar i en riktning. Duplicera den som ett {{ui:inspector.hole}} med {{ui:prop.dovetailClearance}} för att skära ut det matchande spåret. |
| {{ui:shape.pipeClamp}} | En klammer som håller ett eller två rör eller kablar. Växla {{ui:pipeClamp.parts}} mellan {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} och {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.screwBoss}} | Ett runt skruvtorn med fasat skruvhål för värmeinsatser eller självgängande skruvar i höljen. Välj {{ui:prop.screwBossFastener}} och lägg till {{ui:prop.screwBossGussets}} för att staga upp höga torn. |
| {{ui:shape.snapFit}} | En fjädrande snäpphake med matchande fäste så att lock klickar igen utan skruvar. Välj {{ui:prop.snapFitPart}} för båda eller ena halvan, och använd {{ui:prop.snapFitRetainAngle}} för fast eller öppningsbart lås. |
| {{ui:shape.latch}} | Ett utvändigt låsbygge av två väggpinnar och en påsnäppbar bygel. Välj {{ui:prop.snapFitPart}} för båda tillsammans eller var för sig, och passa in lockskarven med {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | En rak förstyvningsribba eller trekantigt hörnstöd som stärker tunna väggar och bottnar. Slå på {{ui:prop.ribFoot}} för en bredare fot mot skevhet. |
| {{ui:shape.panelScale}} | Gradstreck och upprätta siffror för frontpaneler i stilen {{ui:panelScale.type.dial}} eller {{ui:panelScale.type.linear}} under {{ui:panelScale.type}}. Byt till {{ui:inspector.hole}} för försänkning och använd {{ui:panelScale.addShaftHole}} eller {{ui:panelScale.addSliderSlot}} för passande urtag. |

**{{ui:library.section.mechanics}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.spring}} | En skruv-, våg- eller urverks-spiralfjäder för utskrivna delar som ska fjädra, vald under {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Skapar raka, snedskurna, pil-, koniska, invändiga, kuggstångs-, snäck-, snäckhjuls- och spärrhjul under {{ui:inspector.gearType}}. Samverkande kugghjul behöver samma {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | Placerar en matchande snäcka och ett kupat snäckhjul redan inriktade i ingrepp för kompakta vinkelväxlar med hög utväxling. |
| {{ui:shape.hirth}} | En tandad kopplingsskiva som låser ihop med en vänd kopia av sig själv i fasta vinklar. Byt {{ui:prop.hirthProfile}} till {{ui:hirth.profileSaw}} för en envägsspärr. |
| {{ui:shape.pulley}} | En GT2/HTD/T5/AT5-kuggremsskiva eller kilremsskiva med flänsar, nav och motoraxel- eller lagerhål. Välj remtyp under {{ui:prop.pulleyGroove}} och lägg till ett lagersäte under {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | Ett linhjul med rund skåra och sidoflänsar för snören, rep och vajrar, valfritt med {{ui:prop.pulleyBearing}}. |
| {{ui:shape.knurl}} | En rund greppcylinder med raka, korsade eller mjuka runda spår för vred och verktygshandtag, valt under {{ui:prop.knurlPattern}}. |
| {{ui:shape.bearing}} | Ett print-in-place glidlager av två fångade ringar som snurrar utan stöd. Välj en {{ui:prop.bearingPreset}} som 608 och finjustera {{ui:prop.bearingClearance}} för din skrivare. |

**{{ui:library.section.machineParts}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.stepperMotor}} | En måttriktig NEMA 17-stegmotormall för att rita fästen och höljen. Växla den till ett {{ui:inspector.hole}} med {{ui:stepperMotor.clearance}} och {{ui:stepperMotor.pilotReach}} för att skära motoröppningar automatiskt. |
| {{ui:shape.linearRail}} | En MGN9- eller MGN12-skena i verklig storlek med sin vagn, för att konstruera skrivare och andra maskiner. Dra vagnen längs skenan och gör någon av dem till {{ui:inspector.hole}}, så skär den ut sin plats och sina skruvhål. |

**{{ui:library.section.systems}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.gridfinity}} | Modulära Gridfinity-lådor, brickor och basplattor på 42 mm-rutnätet, med avdelare, etiketter, greppurtag och staplingskanter, valda under {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | Ett skräddarsytt verktygsinlägg med fack avritade från ett foto eller en SVG, redo för en låda eller en {{ui:toolInsert.base.gridfinity}}-bas. |
| {{ui:shape.sbcBoard}} | Måttriktiga mallar för Raspberry Pi, ESP32, Arduino och liknande kort för att bygga höljen runt. Som {{ui:inspector.hole}} med {{ui:sbcBoard.reach}} skär kontakterna rakt genom höljesväggen. |
| {{ui:shape.fan}} | Måttriktiga mallar för radialfläktar och axialfläktar (som 5015 eller 4010) för luftkanaler och fästen. Ställ in som {{ui:inspector.hole}} med {{ui:fan.inletReach}} och {{ui:fan.outletReach}} för att skära luft- och skruvöppningar. |
| {{ui:shape.vesaPlate}} | En plan monteringsplatta med 75 × 75 mm eller 100 × 100 mm VESA-fyrhålsmönster för bildskärmar och minidatorer, vald under {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | En print-in-place kabelkedja upprullad i en spiral för rörliga kablar, med valfria ändfästen. Välj {{ui:energyChain.size}} och justera {{ui:energyChain.pinPlay}} så att länkarna rör sig fritt. |
| {{ui:shape.marbleTrack}} | Raka, svängda eller spiralformade bandelar för kulbanor och små leksaksbilar, med styrstiftshål anpassade för filament. |

**{{ui:library.section.wallSystem}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.skadis}} | En håltavle-krokplatta för 5 × 15 mm-springor på ett 40 mm-rutnät, slät eller med J-krok, dubbelarm, gaffel, hylla eller pinnar under {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} hindrar den från att lyfta av. |
| {{ui:shape.skadisBin}} | En upptill öppen håltavlelåda med bakkrokar, valfri etiketthållare, greppurtag och avdelare. Slå på {{ui:prop.skadisSnapLock}} så att den sitter kvar när du sträcker dig in. |
| {{ui:shape.skadisCup}} | En rund eller oval håltavlemugg med bakkrokar för pennor, verktyg eller sprayburkar. Sätt {{ui:prop.skadisFloor}} till 0 för att göra den till en öppen ringhållare. |
| {{ui:shape.skadisBoard}} | En utskrivbar håltavla med 5 × 15 mm-springor på ett 40 mm-rutnät, väggdistanser och lättviktsmönster. Använd {{ui:prop.skadisSplit}} när en tavla är större än din byggplatta. |
| {{ui:shape.skadisRail}} | En bakplatta med lodräta nyckelhålsspringor på ett 25 mm-rutnät som glider på runda eller åttakantiga väggpluggar, vald under {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | En enskild 20 mm rund väggplugg med försänkt skruvhål som matchar {{ui:shape.skadisRail}}. Skruva fast den i en vägg eller skiva för att hänga tillbehör. |
| {{ui:shape.skadisOpenGrid}} | En modulär openGrid-väggplatta på ett 28 mm-cellrutnät med fickor för kantskarvar. Välj {{ui:skadis.openGridFull}} eller {{ui:skadis.openGridLite}} under {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | En frontplan klämma som snäpper fast i en 28 mm openGrid-cell så att du kan gruppera din egen hållare på den. Matcha tavlan under {{ui:prop.skadisOpenGridType}} med {{ui:skadis.openGridSnapFull}} eller {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | En dubbeländad klämma som klickar in i kantfickorna på två intilliggande openGrid-plattor för att låsa dem kant i kant. |
| {{ui:shape.skadisTClip}} | Ett kvartsvarvs håltavlelås som låser genom ett {{ui:shape.skadisTClipSeat}} i en 5 × 15 mm-springa utan stöd. Välj {{ui:skadis.tClipStandard}} eller {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | Det försänkta sätet som håller en {{ui:shape.skadisTClip}} på din egen del. Slå på {{ui:prop.tClipSeatHole}} och ställ in {{ui:prop.tClipSeatWall}} så skär gruppering ut det runda monteringshålet automatiskt. |
| {{ui:shape.skadisJoiner}} | En platt bakplatta med tappar som överbryggar skarven bakom två håltavlor så att deras 40 mm-rutnät håller linjen. |
| {{ui:shape.skadisEdgeJoiner}} | En tunn C-klämma som glider över ytterkanten där två håltavlor möts utan att blockera några springor. |
| {{ui:shape.skadisSnapPeg}} | En enskild håltavlepinn med inbyggd toppfjäder som klickar in i en 5 × 15 mm-springa och sitter kvar när du lyfter av saker. |
| {{ui:shape.frenchCleat}} | Ett par sammangripande sneda vägglister så att tunga saker hänger säkert och kan lyftas rakt upp. Välj båda listerna eller ena halvan under {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | Ett U-profilfäste som fogar samman trä- eller utskrivna skivor till en hylla i hörn-, T-, kors-, rak eller 3D-hörnform under {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.text}} | 3D-text i inbyggda eller dina egna typsnitt. Slå på {{ui:prop.textCurved}} för en cirkelbåge eller {{ui:prop.textPath}} för att lägga text längs en fri kurva. |
| {{ui:shape.braille}} | Upphöjda kännbara punktskriftspunkter i storlek enligt ISO 17049 för etiketter och skyltar. Skriv din text och välj översättning under {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | En färdig nyckelrings- eller bagagebricka med upphöjd text, kant och ögla i utskrivbara färglager. Slå på {{ui:nameTag.flush}} för att skriva ut alla färger plant med framsidan nedåt. |
| {{ui:shape.iconTag}} | En utskrivbar bricka eller skylt byggd av din egen SVG-, PNG- eller JPG-ikon i färglager, med valfritt antal för att fylla en byggplatta. |
| {{ui:shape.qrCode}} | En 3D QR-kod för länkar, wifi-inloggning eller visitkort, redo för tvåfärgsutskrift. Välj endast kod, upphöjd eller graverad under {{ui:qrCode.style}}. |

**{{ui:library.section.decorative}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.star}} | En månguddig stjärna för prydnader, stämplar och urtag. Ändra {{ui:prop.starPoints}} och {{ui:prop.starInnerSize}} för att gå från skarpa strålar till ett kompakt emblem. |
| {{ui:shape.heart}} | Ett 3D-hjärta för presenter, hängen och inläggningar. {{ui:prop.heartTipFillet}} mjukar upp den skarpa bottenspetsen och {{ui:editor.tool.cookieCutter}} gör det till en pepparkaksform. |
| {{ui:shape.crescent}} | En halvmåne för smycken, hängen och inläggningar. {{ui:prop.crescentThickness}} gör skäran tunn eller fyllig och {{ui:prop.crescentTipFillet}} mjukar upp de två spetsarna. |
| {{ui:shape.patties}} | En platta fylld med upprepade hål eller upphöjda figurer (bikaka, rutnät, ränder, hjärtan) för schabloner, galler och stämplar. Välj {{ui:prop.pattiesPattern}} och {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | En utskrivbar ram med bakre fals, bakstycke, ställ eller vägghängare för foton och litofaner. |
| {{ui:shape.lithophane}} | Ett foto som en tunn platta som visar bilden när ljuset lyser igenom: platt, böjd, som en rund lampa eller som en lykta med fyra sidor. Med {{ui:lithophane.load}} använder du ditt eget foto, och kortet visar direkt hur det ser ut med ljus bakom. |
| {{ui:shape.lithophaneStand}} | En list med ett spår för en platt litofani, eller en rund eller fyrkantig sockel för en lampa, med plats för ett LED-värmeljus eller en E27- eller E14-lamphållare. |

**{{ui:library.section.helpers}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:shape.ruler}} | En aktiv mätlinjal som visar och ändrar storleken på vidrörande former direkt i vyn och aldrig exporteras. Ställ den upprätt för att mäta höjder. |

**{{ui:library.section.architecture}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:archPart.cat.cottage}} | Engelska cottage-dörrar, blyinfattade rombfönster, delade stalldörrar, mjuka takkupor och stenskorstenar för modellhus i vanliga modelltågsskalor. |
| {{ui:archPart.cat.klinker_stadthaus}} | Tegelhusfönster, körportar, skyltfönster, tegelvalv och murkrön för modellanläggningar. {{ui:archPart.addCutout}} lägger automatiskt till den matchande väggöppningen. |
| {{ui:archPart.cat.viktorianisch}} | Viktorianska tvillingbågsfönster, skjutfönster, engelska skyltfönster, arkader och burspråk för historiska modellbyggnader. |
| {{ui:archPart.cat.industrie}} | Gjutjärnsfönster för fabriker, bruksportar, skjutdörrar, sågtakslanterniner och ihåliga skorstenar för industrimodeller. {{ui:archPart.addCutout}} lägger till den matchande väggöppningen. |
| {{ui:archPart.cat.western}} | Svängdörrar för salooner, kulissfasader, verandadörrar med skärmtak och gavelfönster för westerndioraman. |
| {{ui:archPart.cat.gotik}} | Gotiska spetsbågsfönster med masverk, tvillinglansetter, rosfönster, gavelportaler, skottgluggar och vattenkastare för borgar och kyrkor. |
| {{ui:archPart.cat.schilder}} | Historiska värdshusskyltar, vapensköldar, galgskyltar och butiksskyltar med din egen text. Slå på {{ui:archPart.textBothSides}} för hängande skyltar. |
| {{ui:archPart.cat.klassisch}} | Klassiska europeiska bågfönster, fönster med luckor eller blomlådor, runda oxögon, spegeldörrar, ladugårdsdörrar och burspråk. {{ui:archPart.addCutout}} lägger till den matchande väggöppningen. |
| {{ui:archPart.cat.dach}} | Sadel-, trekants-, tunn- och pulpettakskupor samt en ihålig skorsten som sitter rakt på lutande tak. Matcha taklutningen med {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | Ett komplett modellhustak i sadel-, valmat, halvvalmat, mansard- eller pulpettaksstil under {{ui:houseRoof.type}}, utformat för att skrivas ut plant utan stöd. |
| {{ui:shape.corrugatedSheet}} | Korrugerad plåt för tak och fasader i våg-, trapets-, ribb-, R-, Ag- eller stående fals-profil under {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | En plan fönsterkarm med jämnt fördelade rutor mätta i millimeter för modellbyggen. |
| {{ui:shape.cagedLadder}} | En stående fast stege för modellsilor, tankar och industriväggar, med valfri {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | En kort entrétrappa för modellbyggnader med övre vilplan och valfria räcken, i massiv betong eller öppet trä under {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | Ett industriellt gångdäck med räcken per kant och valfria stegöppningar, i relief eller öppet galler under {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | Delarna till en antennmast som passar på varandra: en fackverkssektion, en topp med hylsa för ett rör, en bottenplatta och en topplatta. |

**{{ui:library.section.bricks}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:brick.entry.plate}} | En platt 1-platta hög byggklossplatta (3,2 mm) med knoppar ovanpå och griprör undertill för golv och tunna lager. |
| {{ui:brick.entry.tile}} | En slät 1-platta hög byggklossplatta utan toppknoppar för färdiga golv, ovansidor och rena kanter. |
| {{ui:brick.entry.jumper}} | En platt förskjutningsplatta vars toppknoppar sitter mitt emellan rutnätspunkterna så att övre klossar flyttas en halv knopp. |
| {{ui:brick.entry.corner}} | En L-formad hörnplatta som leder väggar och kanter snyggt runt 90°-hörn. |
| {{ui:brick.entry.baseplate}} | En stor platt 16 × 16 knoppar basplatta med solid undersida som vilar stadigt på ett bord. |
| {{ui:shape.brick}} | En standard 3-plattor hög byggkloss (9,6 mm) på 8 mm-knopprutnätet. Justera {{ui:brick.play}} så att utskrivna klossar nyper lagom hårt på din skrivare. |
| {{ui:brick.entry.slope}} | En klassisk 45° takkloss med en rad toppknoppar för sluttande tak och sneda lister. |
| {{ui:brick.entry.slopeFlat}} | En flackt sluttande kloss för låga tak, ramper och motorhuvar. |
| {{ui:brick.entry.slopeSteep}} | En hög 6-plattor brant takkloss för spetsiga gavlar, torn och branta väggar. |
| {{ui:brick.entry.slopeInverted}} | En upp-och-nervänd sluttande kloss vars sneda yta lutar inåt undertill för överhäng, valv och skrov. |
| {{ui:brick.entry.ridge}} | En dubbelsidig nockkloss som kröner toppen där två takfall möts. |
| {{ui:brick.entry.round}} | En cylindrisk 3-plattor hög rund kloss för pelare, torn och tankar. |
| {{ui:brick.entry.roundPlate}} | En tunn cirkulär 1-platta hög rund platta för lampor, knappar och runda lager. |
| {{ui:brick.entry.cone}} | En avsmalnande rund konkloss med toppknopp för spiror, raketer, skorstenar och nosar. |
| {{ui:brick.entry.arch}} | En bågkloss med välvd öppning undertill för broar, portar och arkader. |
| {{ui:brick.entry.steps}} | En trappstegs-kloss som stiger en knopprad i taget bakåt för miniatyrtrappor. |
| {{ui:brick.entry.gutter}} | En knoppfri rännkloss med ett spår längs ovansidan för hängrännor, banor eller kabelledare. |
| {{ui:brick.type.figure}} | En helgjuten miniatyrfigur som står på två knoppar med en näsa som markerar framsidan. Ändra {{ui:brick.plates}} för att göra ett barn eller en vuxen. |
| {{ui:brick.type.movingFigure}} | En fyrdelad byggklossfigur utlagd plant så att huvudet vrids och armarna svänger efter hopmontering. Finjustera {{ui:brick.play}} för tajtare eller lösare snäppkopplingar. |
| {{ui:brick.entry.pinHole}} | En balkkloss med vågräta runda pinnhål längs sidan för axlar och kopplingspinnar. |
| {{ui:brick.entry.large}} | En dubbelskalig byggkloss (16 mm knoppavstånd) för stora, greppvänliga block och stadiga byggen. |
| {{ui:brick.entry.mini}} | En halvskalig minibyggkloss (4 mm knoppavstånd) för kompakta mikromodeller och fina detaljer. |

**{{ui:library.section.bricksBuild}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:brick.entry.window}} | En hög 4 knoppar bred fönsterram (9 plattor hög) som snäpper fast direkt i klossväggar. |
| {{ui:brick.entry.windowWide}} | En bred 6 knoppar fönsterram (6 plattor hög) för breda husfasader och skyltfönster. |
| {{ui:brick.entry.door}} | En fullhöjds 4 knoppar dörram (18 plattor hög) anpassad så att byggklossfigurer kan gå igenom. |
| {{ui:brick.entry.fence}} | Ett 4 knoppar brett spjälstaket (3 plattor högt) för räcken, gårdar och balkonger. |

**{{ui:library.section.bricksMotion}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:brick.entry.gear}} | Ett litet 2-knoppars kugghjul (16 tänder) med korsaxelhål som griper in på knopprutnätet. Använd {{ui:prop.boreRotation}} för att rikta in tänderna på axeln. |
| {{ui:brick.entry.gearMedium}} | Ett medelstort 3-knoppars kugghjul (24 tänder) med korsaxelhål; två stycken griper in rent 3 knoppar isär. |
| {{ui:brick.entry.gearLarge}} | Ett stort 5-knoppars kugghjul (40 tänder) med korsaxelhål för långsamma, starka klossdriv. |
| {{ui:brick.entry.wheel}} | Ett 3-knoppars hjul med korsaxelhål för fordon och trissor, utformat för att skrivas ut plant. |
| {{ui:brick.entry.axleHole}} | En 2 × 2-platta med ett lodrätt axelhål centrerat mellan fyra knoppar så att axlar går rakt ner. |

**{{ui:library.section.bricksHinge}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:brick.entry.hinge}} | En kompakt 1 × 2 gångjärnsplatta; skriv ut två, vänd den ena och tryck igenom en bit 1,75 mm filament som sprint. |
| {{ui:brick.entry.hingeWide}} | En bredare 2 × 4 gångjärnsplatta för tyngre luckor, ramper och vikväggar, sammanfogad med en sprint av 1,75 mm filament. |

**{{ui:library.section.bricksAdapter}}**

| Form | Vad den används till |
| --- | --- |
| {{ui:brick.type.studHoles}} | Ett rutnät av knopphålsurtag att gruppera med valfri plan undersida så att din egen form klickar fast på klossar. |
| {{ui:brick.type.undersideHole}} | Skär ut hela den ihåliga undersidan med griprör från en byggklossplatta i din egen form i ett enda steg. |
| {{ui:brick.type.looseStuds}} | Ett rutnät av lösa knoppar utan bottenplatta att placera och gruppera på valfri plan ovansida så att klossar klickar fast ovanpå. |

## Formens inställningar

Så snart en form är markerad visas dess inställningar till höger. Överst står namnet; med pennan bredvid ({{ui:outliner.rename}}) skriver du in ett nytt. [[Enter]] sparar det, [[Esc]] avbryter och ett tomt namn ger tillbaka formens standardnamn. Längre åt höger låser hänglåset formen mot oavsiktlig flytt och ögat döljer den. Pilen längst till vänster fäller ihop inställningarna till bara rubrikraden. Korten nedanför fälls upp och igen med ett klick på sin rubrik ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} samt specialformernas egna kort); layerling kommer ihåg vilka du har lämnat öppna, till nästa form och nästa besök.

Inställningarna sitter dockade vid högerkanten. Skymmer de något du vill se drar du dem i rubrikraden så svävar de där du släpper dem; där stannar de för nästa form också. Släpp tillbaka dem uppe till höger, eller dubbelklicka på rubrikraden, så dockar de igen. Medan de svävar eller är ihopfällda flyttar fäststeget från botten av inställningarna till nedre högra hörnet av arbetsytan.

![Inställningarna för en cylinder: solid eller hål, diameter och höjd som siffervärde och som skjutreglage.](shot:editor-overview)

- **{{ui:inspector.solid}} eller {{ui:inspector.hole}}:** En solid blir kvar, ett hål tar bort material. Ett klick på {{ui:inspector.solid}} öppnar färgerna; egna färger som du blandar där väntar sedan under {{ui:inspector.recentColors}}, de åtta senaste. Mer i [Solider och hål](chapter:solids-and-holes). Nålen i raden {{ui:inspector.keptColors}} behåller färgen du valt för gott: den står i en egen rad, nyare färger knuffar aldrig ut den, och samma nål släpper den igen; upp till 21 färger sparas i den här webbläsaren.
- **{{ui:inspector.transparent}}:** Låter dig se genom kroppen, till exempel för att få syn på en form bakom den.
- **{{ui:inspector.finish}}:** Längst ner bland färgerna, för modeller att visa: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}} eller {{ui:finish.stone}}. Färgen förblir din: grå metall ser ut som stål, guldfärgad som mässing; trä visar årsringar på längden, sten ett spräckligt korn med ådror. Under dem ställer {{ui:inspector.finishPresets}} som {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} eller {{ui:finishPreset.oak}} in utseende och passande färg med ett klick. {{ui:finish.standard}} tar bort det. Det gäller bara vyn, som {{ui:inspector.transparent}}: utskriften, färgen i filen och varje export förblir som de är.
- **{{ui:inspector.multicolor}}:** För en grupp eller en bunt; [[Skift]]+[[M]] växlar den. Påslagen visar varje del i gruppen sin egen färg, även i en grupp som skurits med hål till en kropp (väggarna ett hål lämnar efter sig antar färgen på kroppen det skar i). Där två delar av en grupp ligger jäms ovanpå varandra ger den del som står högst i objektlistan överlappet sin färg; i en bunt syns den mindre delen där. Väljer du en färg för gruppen stängs flerfärg av och hela gruppen färgas; delarna behåller sina egna färger under, så slår du på den igen kommer de tillbaka. En bunt har den påslagen från början, och när den stängs av visas och exporteras bunten i en enda färg. En grupp av bara solider som du skapar börjar med den avslagen och visas som en kropp; tidigare skapade grupper fortsätter visa sina delars färger. Slår du på den för en grupp börjar även de grupper du skapar därefter med den påslagen, tills du stänger av den för en grupp igen; webbläsaren kommer ihåg det. Vid en 3MF-export behåller varje del sin färg så att slicern kan fördela delarna på olika filament; OBJ bär färgerna på sina punkter, så gränsen mellan två färger blir något grövre där. Under brytaren listar {{ui:inspector.partColors}} gruppens eller buntens solida delar (är de fler än 12 visas ingen lista; hål utelämnas, och en grupp som skurits till ett enda nät har inga), var och en med en färgruta: ett val färgar om bara den delen, utan att öppna gruppen, och är ett ångrasteg. Ett {{ui:editor.tool.bundle}} i flera färger som du grupperar med importerade kroppar eller med hål behåller sina färger: gruppen börjar med reglaget påslaget. Det gör även en grupp med en målad kropp i.
- **{{ui:inspector.properties}}:** Måtten och allt som hör till den här formen. För en cylinder diametern, höjden och antalet sidor. För ett runt rör eller en ring {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (för en bussning på en axel med känt mått) och väggtjockleken: vilka två som helst ger det tredje, i vilken ordning du än skriver dem. Det du skrev senast ligger fast och det tredje följer: vägg 1 mm och sedan ytterdiameter 30 mm ger innerdiametern 28 mm. Så länge du inte har skrivit något av dem gäller: ytterdiametern behåller hålet och ändrar väggen, innerdiametern behåller ytterdiametern och ändrar väggen, och ett hål som är vidare än röret får ytterdiametern att växa med väggen. Rörets längd är dess höjd. Ett rör som inte är runt, efter att du dragit i en av dess sidor, har sidorna Längd och Bredd i stället för den enda ytterdiametern; där ligger väggen fast när du ändrar bredden. Under {{ui:prop.bentTubeProfile}} och {{ui:prop.bentTubeInnerProfile}} kan ett rakt rör också ha {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} eller {{ui:bentTube.profileOctagon}} på utsidan eller insidan (mätt över nyckelvidd), eller {{ui:bentTube.innerNone}} för en massiv stång, precis som {{ui:shape.bentTube}}. Även där får ett innermått som är bredare än röret röret att växa med väggen. För ett kugghjul kuggarna, för en fjäder varven. Ett värde som du har flyttat bort från sitt standardvärde får en liten pil bredvid namnet: ett klick återställer bara det värdet, vad du än har gjort sedan dess, till skillnad från Ångra. Ett dubbelklick på ett reglage gör samma sak, här och för reglagen i inställningarna för arbetsytan. Dras ett längdreglage med musen fäster det mot fäststeget så att en höjd blir i hela millimeter (inte med rutnätet avslaget, och inte på korta reglage); ett inskrivet värde och piltangenterna på reglaget förblir exakta. {{ui:inspector.saveDefaults}} längst ned gör de aktuella värdena till startvärden för den här typen av form (samma som {{ui:workspace.shapeDefaults}} i inställningarna), och {{ui:inspector.resetDefaults}} går tillbaka till appens egna. Med {{ui:prop.tubeBoreHole}} räknas hålet i mitten som ett hål så snart röret grupperas: då skär det också i väggen på det som röret grupperas med, så att två rör i en T-förgrening mynnar in i varandra. Ett böjt rör med öppning har samma brytare. För ett runt rör med rund öppning vidgar {{ui:prop.bellEnd}} ena eller båda ändarna till en insticksmuff för ett annat rör med samma ytterdiameter, med {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (från skrivarens uppmätta spel) och en 45° stoppkona inuti. Med muffen nedåt på byggplattan behövs inga stöd tack vare 45°-konan, och muff uppåt skriver också ut bra; provskriv en kort bit först och kom ihåg att utskrivna insticksfogar inte garanteras vara lufttäta.
- **{{ui:inspector.makeEllipse}}:** Endast på en cylinder. En cylinder är alltid rund: den har en enda diameter, och varje handtag ändrar båda sidorna tillsammans. För en oval klickar du här så blir den en {{ui:shape.ellipse}} – samma kropp, vars längd och bredd du sedan ställer in var för sig. En cylinder med fas, avrundning eller vägg, en som är lindad, skuren till en bit eller grupperad, eller en som redan gjorts om till ett nät går inte att ändra så här; ta {{ui:shape.ellipse}} från början för dem.
- **{{ui:inspector.taper}}:** Olika storlek upptill och nedtill, till exempel för en slänt eller en tratt. Med {{ui:inspector.keepProportions}} påslagen ändras längd och bredd i samma ände tillsammans i det förhållande de har, så en kvadratisk topp förblir kvadratisk; topp och botten är fortsatt skilda åt. I en grupp gäller värdena alla delar tillsammans; {{ui:group.edit}} visar en enskild dels egna.
- **{{ui:inspector.twist}}:** Vrider toppen i förhållande till botten eller förskjuter den i sidled. Det ger vridna pelare och lutande torn. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Låter ovansidan slutta ned mot ena änden. {{ui:prop.slopeSide}} väljer ände, {{ui:prop.slopeEnd}} eller {{ui:prop.slopeAngle}} hur lågt den går, och {{ui:prop.slopeCurve}} om ovansidan löper rakt (0), buktar uppåt (över 0) eller hänger ned (under 0). Den andra änden behåller kroppens höjd, om inte {{ui:prop.slopeFrom}} står på {{ui:slope.from.middle}}: då sluttar båda ändarna jämnt nedåt från mitten. {{ui:prop.sideDrop}} sänker båda långsidorna medan mitten behåller sin höjd. Så snart det är inställt sitter en orange punkt överst på den lägre änden; dra den uppåt och nedåt precis som höjden. Det ger ett tak vars höjd sluttar längs längden, en ramp eller ett snedkapat rörslut.
- **{{ui:inspector.narrow}}:** Sett uppifrån låter det båda långsidorna gå jämnt ihop mot ena änden, så att den änden stannar i mitten. {{ui:prop.narrowSide}} väljer ände, {{ui:prop.narrowEnd}} dess bredd (0 ger en spets), {{ui:prop.narrowStart}} var längs längden avsmalningen börjar (0 % vid den breda änden, 50 % på mitten) och {{ui:prop.slopeCurve}} om sidorna löper rakt (0), buktar ut som en båtstäv (över 0) eller dras inåt (under 0). Dess orange punkt sitter på sidan av den smala änden och flyttas tvärs över. Tillsammans med {{ui:inspector.slope}} skapar det en stäv eller en ås som samtidigt sluttar nedåt och smalnar av.

![Två boxar: ovansidan på den blå sluttar framåt, den orange smalnar av mot båda ändarna.](shot:slope-and-narrow)

![En grupp av ett orange block, en blå tapp och ett hål, utskuren till en kropp. Med Flerfärg påslagen förblir tappen blå, blocket orange och väggarna i hålet antar blockets färg.](shot:group-multicolor)

Avsmalning och vridning fungerar på de flesta grundformer. Specialformer som kugghjul, gänga, fjäder, Gridfinity, gångjärn, pyramid, böjt rör, dropphål, portöppning, skruvförsänkningarna, vas, loft, namnskylt och linjal lämnar dem utanför: de har sina egna fasta mått eller, som pyramiden, redan en egen topp.

![En kon vars toppradie och höjd ändrats: en liten pil bredvid varje värde tar tillbaka det, och de två knapparna längst ned sparar eller återställer formens standardvärden.](shot:property-reset)

Bredvid namnet på en inställning öppnar ett litet **i** ({{ui:inspector.showExplanation}}) förklaringen och stänger den igen, så att förklaringarna inte är i vägen förrän du ber om dem. När den här handboken talar om raden eller anmärkningen under en inställning menas den här förklaringen. En Gridfinity-låda behåller storlek, väggar, botten och fingerhak överst och viker ihop resten i grupper som öppnas på sin rubrik: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} och {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} sparar det du ändrat på den här formen som startvärde för varje ny form av samma slag: måtten, formens inställningar och dess färg. Färga en cylinder grön och tryck på knappen, så blir varje cylinder du lägger till därefter grön; de andra sorterna behåller sina egna färger. {{ui:inspector.resetDefaults}} tar tillbaka formtypen till det appen startar med. De typer som har egna standardvärden markeras i inställningarna under {{ui:workspace.shapeDefaults}}. Även en ny design som du påbörjar från startsidan startar med dem; värdena sparas i den här webbläsaren.

En avsmalnande eller lutande box, cylinder, ellips, polygon, ett rör eller en ring behåller sin exakta form, och detsamma gäller kapsel, stjärna, hjärta, halvmåne, cirkelsektor, bikaka, fönsterram, laxstjärt, en rundad box utan rundade topp- och bottenkanter samt en rak eller rund lättring (dess fasade ändar smalnar av med den): fasningar och avrundningar fungerar på den som på den vanliga formen, och STEP-exporten skriver den. Detsamma gäller en vriden form: dess tvärsnitt vrider sig exakt medan det stiger, och sidorna lindar sig jämnt från botten till topp.

{{ui:inspector.slope}} erbjuds på box, rundad box, cylinder, ellips, polygon, rör, ring, kil och rundat tak. Kil och rundat tak ligger längs sitt djup, så de sluttar bara framåt eller bakåt. Den sluttande kroppen behåller sin exakta form så att fasningar, avrundningar och STEP-export fungerar på den som på den vanliga formen; en lutning tillsammans med avsmalning, vridning eller sidolutning, en lutning från mitten, sänkta sidor, en cylinderbit eller en rundad box vars lägre ände lämnar för lite utrymme för avrundningen upptill och nedtill stannar på visningsnätet.

{{ui:inspector.narrow}} erbjuds på samma former utom rör och ring, vars vägg skulle bli tunnare tvärs över än längs med. En avsmalnande box samt en kil eller ett rundat tak som smalnar av, sluttar eller båda behåller sin exakta form på samma sätt. Tills vidare täcker bara visningsnätet resten: en avsmalnande cylinder, ellips, polygon eller rundad box samt en box som sluttar och smalnar av samtidigt. Fasningar, avrundningar och STEP-export arbetar då på det nätet i stället för på en exakt kropp.

Att skriva är mer exakt än att dra. Alla sifferfält tar emot ett vanligt tal, för en längd i millimeter. Bredd, längd, höjd och diameter tar också emot procent: skriv ”50 %” i en bredd på 40 mm så får du 20 mm. En procentsats står ensam eller efter en parentes (”(40+10) %”); ”10+10 %” läses inte, eftersom det kan betyda 10,1 eller 11. För att göra något en tiondel större skriver du ”110 %” eller ”10*1,1”. Fälten räknar också: ”15*3”, ”120-2*4” eller ”(40+2)/2” ger 45, 112 och 21; x fungerar i stället för *. En längd kan också skrivas eller klistras in med sin enhet: ”25 mm”, ”2,5 cm”, ”5/8 in” eller ”1 ft 2 in” räknas om till fältets enhet, även inuti en beräkning (”1 in + 3 mm”); ett tal utan enhet gäller i fältets enhet. Fältet kommer ihåg beräkningen, både i egenskapspanelen och i måttrutorna runt den markerade kroppen: klicka i det igen senare så står formeln där i stället för talet så länge värdet fortfarande stämmer med den, och du ändrar den direkt på plats så att ”(140+2)/2” blir ”(40+6)/2”. Drar du i ett handtag på kroppen eller skalar den passar inte formeln längre, så fältet visar bara talet igen. I ett sifferfält som du klickat i ändrar mushjulet och tangenterna [[↑]] och [[↓]] värdet ett steg i taget, med [[Skift]] ett större steg och med [[Alt]] ett finare. I ett storleks- eller positionsfält stegar [[Skift]] i stället med fästningsrutnätet, och med tio steg när rutnätet är avstängt. Det fungerar även utan att klicka i ett fält: håll ned musknappen på namnet på ett värde, som ”Bredd”, och dra åt vänster eller höger; värdet ändras medan du drar, med samma tangenter som mushjulet. Under {{ui:workspace.measurement}} i inställningarna kan du även slå på {{ui:workspace.showFieldStepButtons}} för synliga −- och +-knappar bredvid sifferfälten i egenskaperna och vid reglagen i verktygsfönstren (alltid synliga i {{ui:workspace.simpleMode}}). Ett klick ändrar en längd med 0,1 mm, och andra fält som vinklar eller antal med ett eget steg. Håll knappen inne för att fortsätta; ett enda ångra tar tillbaka hela trycket. [[Skift]], [[Ctrl]] och [[Alt]] fungerar precis som med piltangenterna.

### Välja färger

Ett klick på {{ui:inspector.solid}} i en kropps egenskaper öppnar färgkortet med rubriken {{ui:inspector.color}}. Överst visar det hex-värdet för den färg kroppen har nu. Klicka på det för att skriva eller klistra in en färgkod som #5EBDDB (5ebddb och den korta #5bd fungerar också) och tryck [[Enter]]: kroppen får den färgen, och med flera kroppar markerade får alla den. [[Esc]] behåller den gamla färgen. Nedanför ligger palettens färdiga färger; ett klick på en av dem färgar kroppen och stänger kortet. Pekar du på en färgruta i paletten eller bland dina sparade eller senaste färger förhandsvisas den färgen på kroppen i vyn utan att ändra den förrän du klickar.

{{ui:inspector.custom}} öppnar webbläsarens färgväljare för en egen färg. Vad den erbjuder beror på webbläsaren: i Chrome och Edge har den ett färgfält, ett reglage för färgtonen, en pipett som hämtar en färg var som helst på skärmen samt värdet som HEX, RGB eller HSL som du växlar mellan med pilarna bredvid. Färgen gäller när du stänger väljaren eller klickar utanför.

En egen färg som du blandar där väntar sedan under {{ui:inspector.recentColors}}, de åtta senaste. Nålen i raden {{ui:inspector.keptColors}} behåller färgen du valt för gott: den står i en egen rad, nyare färger knuffar aldrig ut den, och samma nål släpper den igen; upp till 21 färger sparas i den här webbläsaren. Nålen är för egna färger, palettens finns alltid där. Med flera färger markerade, eller med ett hål, finns ingen enskild färg att spara.

Färgerna för arbetsområdet i inställningarna har en egen, enklare väljare med ett färgfält, en rad färdiga färger och ett fält för hex-värdet; se [Inställningarna](chapter:view-and-workplane).

## Hur runt är runt? Sidantalet

Runda former som cylinder, kon, rör, ellips eller hålen har brytaren {{ui:prop.sidesFollowSize}} och reglaget {{ui:prop.sides}} i sina egenskaper. {{ui:shape.torus}} har två reglage: {{ui:prop.torusSides}} runt ringen och {{ui:prop.torusSteps}} runt röret. De följer storleken där också tills du anger dem själv, så att en stor torus inte visar fasetter. Skälet är att layerling för vyn och för STL, 3MF och OBJ ritar en cirkel som en polygon av många små sidor. Ju fler sidor, desto slätare blir den, och desto fler trianglar krävs.

![Två cylindrar: den orange med bara 8 sidor, den blå slät, och reglaget Sidor i inställningarna.](shot:side-count)

{{ui:prop.torusTube}} anger hur tjockt röret är sett uppifrån. Höjden bara trycker ihop eller drar ut röret, så en platt ring behåller sitt hål; vid halva yttermåttet stängs hålet. Ännu tjockare är röret bredare än ringen: torusen förblir rund utvändigt och får en grop upptill och nedtill där hålet var; vid hela yttermåttet är den ett klot. Att dra i handtagen skalar röret längs med. Endast en torus vars rör är lika tjockt som torusen är hög förblir en exakt kropp för fasningar, avrundningar och STEP.

{{ui:prop.torusAngle}} (1 till 360°) behåller bara en del av röret: öppningen börjar upptill och växer lika mycket nedåt på båda sidor, så vid 180° blir den nedre halvan kvar, platt upptill. Botten blir alltid kvar, så torusen ligger på plattan. {{ui:prop.torusRingAngle}} behåller bara en del av ringen, sett ovanifrån från klockan tolv medurs, med platta ändar; de två vinklarna kan kombineras. {{ui:prop.torusHollow}} gör röret ihåligt som en badring, och väggen ställs in med {{ui:prop.torusWall}} (först 1 mm; grått så länge röret är massivt).

**När sidantalet spelar roll**

- **Vid export för slicern** (STL, 3MF, OBJ). En cylinder med få sidor hamnar där som en polygon.
- **När kroppar och hål kombineras.** Ett hål som skurits ut av ett hål med få sidor blir kantigt i den färdiga delen. Det gäller även skruvhål.
- **I vyn.** Många väldigt finkorniga former gör redigeraren långsammare.

**När det inte spelar roll**

- **För STEP-exporten.** Den skriver den runda formen, inte polygonen.
- **För fasningar och avrundningar** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}) så länge formen förblir rund. Det är fallet när du inte har ställt in något sidantal, när antalet är minst formens standardvärde, eller när polygonen avviker högst {{value:EXACT_ROUND_TOLERANCE}} mm från cirkeln. Standardvärdet är {{value:ROUND_FROM_SIDES}} sidor för cylinder, ellips, rör och kon, {{value:ROUND_FROM_ROOF_SIDES}} för {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} steg för {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} för {{ui:shape.halfSphere}} och {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} sidor och {{value:ROUND_FROM_TORUS_STEPS}} steg för {{ui:shape.torus}}, samt en {{ui:prop.quality}} på {{value:ROUND_FROM_BENT_TUBE_QUALITY}} för ett runt {{ui:shape.bentTube}}.
- **För en gänga, en fjäder eller ett snedskuret eller pilkuggat kugghjul.** Kantverktyget och STEP-exporten tar dess exakta kropp; dess {{ui:prop.quality}} anger bara hur fint den ritas ut.

**När det spelar roll igen**

- **För fasningar och avrundningar på en form med få sidor.** Om du sätter sidantalet under standardvärdet tar kantverktyget formen som den ritas: en cylinder med 6 sidor förblir en sexkantig stång, och avrundningen löper runt dess sex kanter. Så kan du till exempel bygga en mutterficka med rundade hörn. För en rund form lämnar du {{ui:prop.sidesFollowSize}} på.

**Hur du använder det**

- **Lämna {{ui:prop.sidesFollowSize}} på.** Då väljer layerling sidantal efter diametern så att polygonen avviker högst {{value:ROUND_DEVIATION_TOLERANCE}} mm från den sanna cirkeln, långt under vad en skrivare upplöser. Små former får minst {{value:MIN_AUTOMATIC_SIDES}} sidor, stora fler.
- **Färre sidor** tar du när du med flit vill ha en polygon (men det finns {{ui:shape.polygon}} för det) eller när redigeraren blir långsam med väldigt många runda former.
- **Fler sidor** behöver du nästan aldrig. Bara på mycket stora runda delar, när du ser kanter i STL-filen.
- **För delar som du bara kantbehandlar eller skickar vidare som STEP** spelar sidantalet ingen roll.

## Arbeta med handtagen

Förutom inställningarna finns det handtag på själva formen:

- **Hörnen och kanterna** gör formen större eller mindre. Dra ett förbi motsatt sida så fortsätter formen växa där, på andra sidan av den kanten. Handtaget på ovansidan gör samma sak under basen. Håll ned [[Skift]] medan du drar ett hörn för att skala bredd, djup och höjd tillsammans och behålla proportionerna; håll ned [[Alt]] för att skala från mitten i stället för från motsatt hörn. Utan tangentbord, eller om du inte vill hålla ned en tangent, slår du på {{ui:inspector.keepProportions}} överst i egenskaperna: då behåller hörnen alltid proportionerna, och skriver du in ett av måtten bredd, djup eller höjd skalas de andra två med samma faktor. Inställningen sparas. Med rutan ikryssad tar även handtagen mitt på sidorna och det på ovansidan med sig de två andra måtten.
- Är {{ui:inspector.growFromCenter}} påslaget i egenskaperna, stannar formens mitt kvar vid varje storleksändring, med reglage, mushjul, inskrivna tal och handtag, utan att du håller ner [[Alt]]. Inställningen kommer ihåg.
- Den blå **pilen ovanför** formen lyfter eller sänker den; hålls [[Alt]] nere från början skapas en kopia där du släpper så att du kan stapla. Handtaget **på ovansidan** ändrar höjden. Det finns ett mitt på undersidan också: det flyttar botten medan ovansidan står kvar. Där det inte får plats, på en tunn kropp eller sett rakt uppifrån, visas det inte. De handtag som ändrar ett enda mått bär sin axels färg, precis som de böjda pilarna: mitten på en sida (bredd röd, djup grön) och ovansidan (höjd blå); hörnen ändrar två mått och förblir vita.
- De röda och gröna **pilarna ovanpå** flyttar formen enbart längs X eller enbart längs Y. Formen följer då musen längs den linjen, även när du tittar på plattan lågt nedifrån där en fri dragning drar iväg långt. De fäster mot andra former som en dragning gör, och efteråt kan du klicka på flyttsträckan och skriva in exakt värde. Med [[Alt]] nedhållen från början flyttar de en kopia och formen står kvar, precis som den blå pilen gör; att hålla [[Alt]] släpper också kopian från fästning. Om de är i vägen stänger du av {{ui:workspace.showSlideArrows}} i inställningarna.
- Zoomar du in så nära att mitten av ovansidan hamnar utanför bilden följer de här två pilarna och den blå med: de står tillsammans på den del av formen du fortfarande ser, så att du kan flytta den utan att zooma ut. Storlekshandtagen och pilarna för att vrida stannar på sina platser.
- De **böjda pilarna** vrider den. Med [[Alt]] nedhållen från början står formen kvar som den är och en kopia gör vridningen, så en stav och dess kopia vriden 90° bildar ett kors.
- **Siffrorna** intill formen visar måtten. Ett klick på en öppnar ett fält där du skriver in det tal du vill ha. Med [[Enter]] växer formen från kanten mitt emot siffran, som när du drar; med [[Alt]]+[[Enter]] växer den kring sin mitt så att en form som riktats in mot en annan förblir inriktad. Med {{ui:inspector.keepProportions}} ikryssad i egenskaperna, eller med [[Skift]]+[[Enter]], följer de andra två måtten efter med samma faktor. Utan [[Alt]] stannar undersidan där den är och höjden växer uppåt; med [[Alt]]+[[Enter]] stannar mitten även upp och ned, så en liggande form, som ett tvärhål i ett rör, förblir centrerad. Fälten i egenskaperna till höger behåller mitten i sidled utan någon tangent, och med [[Alt]]+[[Enter]] även upp och ned. Om du nyss har använt ett storlekshandtag eller en måttsiffra på själva formen stannar sidan mitt emot kvar på sin plats även här. Även där gör [[Skift]]+[[Enter]] att de andra två måtten följer med. Diametern på en rund form som ligger på sidan, till exempel en cylinder, ett rör, en kon eller en ellips, växer i de fälten runt sin axel utan någon tangent. Ligger den på plattan stannar den där. [[Tab]] sparar siffran och öppnar nästa (bredd, djup, höjd); [[Skift]]+[[Tab]] går bakåt. I ett fält i egenskaperna som du har klickat i ändrar även mushjulet värdet: en enhet per snäpp, tio gånger så mycket med [[Skift]] (i ett storleks- eller positionsfält rutnätets fäststeg), en tiondel med [[Ctrl]] och en hundradel med [[Alt]]. Ett fält som du inte har klickat i lämnar hjulet åt panelen, som rullar.
- Medan du håller ett handtag gör mushjulet formen lite större eller mindre i stället för att zooma: 0,01 mm per hack, 0,1 mm med [[Skift]]. En böjd pil vrider 0,1° per hack, och en kropp som du drar går ett steg längre i den riktning den rör sig. Det hjulet har lagt till står kvar tills du släpper. Stegen ställs in under {{ui:workspace.measurement}} i inställningarna, liksom ett fast steg för sifferfält med en längd.
- Ett **klick på ett hörn** (utan att dra) öppnar bredd och djup tillsammans. Skriv det första, tryck [[Tab]] för det andra och [[Enter]] för att verkställa båda. [[Esc]] avbryter.
- Medan du pekar på ett handtag eller ett tal, drar i det eller skriver i det får det motsvarande fältet i egenskaperna till höger en orange ram, så att du ser vilket värde du ändrar. Är kortet med fältet hopfällt får dess rubrik ramen. Panelen rullar till fältet när du tar tag i handtaget eller öppnar talet, och tangenterna stannar hos formen. Ett klick (utan att dra) på handtaget överst, på en kant eller på en X- eller Y-pil sätter markören i det fältet med talet markerat: piltangenterna [[↑]] och [[↓]] ändrar då värdet, med [[Skift]], [[Ctrl]] eller [[Alt]] i andra steg som med mushjulet. [[Esc]] eller ett klick i vyn ger tangenterna tillbaka till formen. Punkterna på en kropp för en rundning, en lutning eller en avsmalning leder till sina fält på samma sätt.

![En markerad låda med sina handtag: hörn och kanter, pilen ovanför, de röda och gröna pilarna överst, de böjda pilarna och siffrorna bredvid formen.](shot:handles)

Så snart en form vridits i räta vinklar, till exempel lagts på sidan med {{ui:editor.tool.layFlat}}, får fälten i egenskaperna namn efter den riktning varje mått nu löper i: {{ui:prop.height}} är det som går uppåt, {{ui:prop.width}} löper längs X och {{ui:prop.length}} längs Y. Ett fält med ett eget namn, som en försänknings huvuddiameter, behåller sitt namn. Att skriva in höjden på en liggande form ändrar därför det lodräta måttet, och dess undersida ligger kvar på plattan. Även handtagen på en form som ligger på sidan på plattan eller på en annan vågrät arbetsyta står upprätt: handtaget överst drar den uppåt, och handtagen nedtill ändrar de mått som löper längs arbetsytan, oavsett vilket av formens egna mått det är. En form som lutar i någon annan vinkel visar sina egna mått i fälten, och en notis nedanför säger så. Under anmärkningen står också den totala storleken i rummet, så att du kan läsa av hur högt en lutad form verkligen står; den är bara till för avläsning.

Handtagen drar en form lika stor som din platta, minst 220 mm bred och djup. Skriver du ett tal i egenskaperna kommer du längre än så, och en form som gjorts så stor krymper inte tillbaka när du tar tag i den igen. En egen storleksgräns per form ställs in i inställningarna under {{ui:workspace.shapeDefaults}} med {{ui:workspace.customLimit}}.

## Flytta med tangentbordet

Utan mus använder du tangentbordet: piltangenterna flyttar markeringen ett fäststeg (0,01 mm när rutnätet är avstängt), med [[Skift]] fem steg, eller tio om du ställer in {{ui:workspace.gridMajorEvery}} på {{ui:workspace.gridMajorSteps|10}} i inställningarna under {{ui:workspace.workplane}}: ända fram till nästa mörkare linje, som i Tinkercad. Med [[Alt]] flyttar de den med en femtedel av ett steg. De följer vyn: [[→]] flyttar åt det håll som är skärmens höger, [[↑]] bort från dig, även efter att plattan vridits. Knuffar du ut en form ur bild följer vyn med. **[[Ctrl]]+[[↑]] och [[Ctrl]]+[[↓]] höjer och sänker markeringen**, vinkelrätt mot arbetsytan (på grundplattan är det rakt upp och ned), oavsett hur vyn står.

En vriden eller lutad form flyttas på så sätt längs rutnätet. Håll ned [[J]] för att i stället flytta den längs dess egna axlar: piltangenterna följer då dess sidor, en lutad form åker uppför eller nedför sin lutning, och [[J]]+[[Ctrl]]+[[↑]] flyttar den längs dess eget upp. Tryck [[J]] före [[Ctrl]], eftersom [[Ctrl]]+[[J]] öppnar webbläsarens nedladdningar. [[J]] fungerar också medan du drar med musen, och för de röda, gröna och upp/ned-handtagen, som vrids så fort du trycker på den. De rosa stödlinjerna riktar då bara in formen mot former som är vridna på samma sätt och mot referenspunkter. En del vars vridning har bakats in i dess nät räknas som ovriden. Med {{ui:workspace.moveAlongShapeAxes}} i inställningarna under {{ui:workspace.controls}} är förflyttning längs formens egna axlar det normala, och [[J]] flyttar längs rutnätet. {{ui:workspace.showShapeWorkplaneWhileMoving}} visar en arbetsyta som är riktad efter formen under en sådan förflyttning, bara som stöd.

En följd av piltryckningar är ett enda steg i historiken: så länge nästa tryck följer inom en och en halv sekund tar Ångra tillbaka hela följden, inte ett tryck i taget. [[R]] vrider 45°, [[Skift]]+[[R]] vrider 22,5°. [[D]] sänker ned markeringen till arbetsytan.

Fäststeget ligger längst ned till höger i redigeraren och kan ändras när som helst.

## Kopiera och duplicera

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} och {{ui:editor.tool.duplicate}} finns i verktygsfältet ({{ui:editor.group.clipboard}}). [[Ctrl]]+[[D]] duplicerar en markering. layerling kommer ihåg hur du senast flyttade eller vred kopian och tillämpar samma sak igen vid nästa duplicering. Det ger en rad hål eller trappsteg med några få knapptryckningar. Det fungerar även med flera delar på en gång: duplicera ett helt lager, lyft kopian, och varje nytt [[Ctrl]]+[[D]] staplar nästa lager på samma avstånd. För regelbundna uppställningar finns också mönstret, som beskrivs i [Markera och ordna](chapter:select-and-arrange). Om du även ändrade storlek på kopian växer varje ytterligare kopia med samma faktor igen, som i Tinkercad. En form som du gett ett eget namn får en kopia som kallas efter den, ”Hållare (kopia)”, därefter ”Hållare (kopia 2)” och så vidare, så att objektlistan förblir läsbar; en form som bara har det namn layerling delade ut (”Box”) behåller det. Flyttar och vrider du kopian samtidigt går varje ny kopia samma väg i förhållande till sin egen vridning, så kopiorna hamnar på en cirkel och inte på en rak linje. Detsamma gäller en kopia som dragits ut med [[Alt]]: varje nytt [[Ctrl]]+[[D]] upprepar den förflyttningen eller vridningen.

> **Tips:** Om en form vägrar ta den storlek du vill ha är det ofta gränserna för nya former. Under {{ui:workspace.shapeDefaults}} i inställningarna bestämmer du hur varje form börjar och hur stor den får bli.

## Egna former

En hållare, ett grepp eller en bottenplatta du behöver gång på gång hör hemma i {{ui:myShapes.title}}. De sitter överst i formbiblioteket, ovanför {{ui:library.section.basic}}, och fälls ihop med sin pil.

1. Markera en eller flera kroppar, hål, grupper eller även en importerad modell.
2. Öppna formbiblioteket och klicka på {{ui:myShapes.saveSelection}}. Ange ett namn och bekräfta med {{ui:common.save}}.
3. I vilken design som helst infogar ett klick på rutan formen, precis som vilken annan form som helst. Du kan också dra rutan till arbetsytan; den landar då där du släpper. Formen hänger sedan på pekaren, som alla andra: den följer den, även över ytor på andra kroppar, och ett klick sätter ned den; [[Esc]] lägger undan den.

Flera kroppar kommer tillbaka tillsammans, placerade så som de stod mot varandra, och förblir markerbara var för sig. [Anteckningar](chapter:measuring-and-notes) fästa vid de sparade kropparna följer med och kommer tillbaka stängda, fästa vid de infogade kropparna; fria anteckningar och referenspunkter stannar kvar i designen. Pennan på en ruta byter namn på den, papperskorgen tar bort den efter att ha frågat. Former som redan infogats i designer förblir som de är.

{{ui:myShapes.title}} bor i den här webbläsaren, skilt från designerna, och finns där igen nästa gång du startar. {{ui:dashboard.backupAll}} på startsidan säkerhetskopierar dem tillsammans med designerna, och att öppna säkerhetskopian tar tillbaka båda. För att bara ta formerna till en annan webbläsare sparar {{ui:myShapes.backup}} (pilen som pekar nedåt) dem som en ZIP-fil och {{ui:myShapes.load}} (pilen som pekar uppåt) tar tillbaka dem där. {{ui:myShapes.load}} tar också emot enskilda `.lyl`-designer; var och en blir en form. Former som redan finns där med samma namn och i samma mapp läggs inte till två gånger.

Skriver du i sökningen i formbiblioteket hittas dina egna former på sina namn också, även de inuti mappar; de visas ovanför bibliotekets egna träffar. Knappen med pilen och bokstäverna A till Ö, bredvid mappknappen, lägger de egna formerna i ordning efter namn i stället för efter den dag de sparades; ett andra klick tar tillbaka den gamla ordningen, och webbläsaren kommer ihåg valet.

### Mappar

Många egna former sorteras bättre i mappar. {{ui:myShapes.newFolder}} (mappen med plustecknet, bredvid {{ui:myShapes.saveSelection}}) frågar efter ett namn och skapar en mapp överst; mappen med plustecknet på en mapp, {{ui:myShapes.newSubfolder}}, skapar en inuti den. Mappar går tre nivåer djupt: en mapp på tredje nivån rymmer former men inga fler mappar. Mappar ligger ovanför de former som inte ligger i någon mapp, i namnordning, och öppnas och stängs med sin pil; siffran på en mapp räknar formerna i den och i mapparna inuti den. När du sparar väljer du mappen i listan bredvid namnet; {{ui:myShapes.noFolder}} behåller formen överst.

Mappen med pilen på en ruta flyttar den formen till en annan mapp, eller ut igen med {{ui:myShapes.noFolder}}. Pennan på en mapp byter namn på den, papperskorgen raderar den efter att ha frågat, tillsammans med mapparna och formerna i den. En mapp i sig kan inte flyttas: skapa den nya där den hör hemma och flytta över formerna. En säkerhetskopia behåller mapparna, och att läsa in den lägger formerna på samma plats igen.

### Egna former på servern

Med [delad serverlagring](chapter:files-and-saving) påslagen visar avsnittet två grupper: {{ui:myShapes.onServer}} och {{ui:myShapes.inBrowser}}. När du sparar väljer du vart formen går; servern är vald från början. Där bor den i mappen `Custom shapes`, som en egen `.lyl`-fil med en bild, redo på varje enhet som når servern; dess mappar är mappar inuti `Custom shapes`. Varje sida har egna mappar, och en form flyttas mellan mapparna på sin sida. Molnet på en webbläsarruta lägger den formen på servern; den lagras då inte längre dubbelt.

Mappen `Custom shapes` visas på startsidan också. Öppna en form där som en design, ändra den, och den sparas automatiskt som vilken design på servern som helst; nästa infogning tar den nya versionen. Serverlagringen har ingen egen inloggning, så alla som når servern ser samma former, om inte en inloggning framför den ger varje användare en egen mapp (se [Offline och installation](chapter:offline-and-install)).

### Ny design från markering

= {{ui:dashboard.createDesign}} lämnar den aktuella designen sparad och öppnar en ny tom; [[Skift]]- eller [[Ctrl]]-klick med en markering tar med de valda delarna.

Om markerade delar ska bli en egen design i stället för en egen form väljer du {{ui:newFromSelection.command}} i högerklicksmenyn, i objektlistans titellist eller i kommandosökningen ([[Ctrl+K]]), eller håller ned [[Skift]] eller [[Ctrl]] och klickar på plusknappen i rubrikraden eller i fokusläge. Ange ett namn och bekräfta: den nya designen innehåller bara dessa kroppar som de står, med grupper, mappar, arbetsyteinställningar, rutnät och aktuell vy, och börjar med en tom historik utan bilagor, anteckningar eller referenspunkter. Två val i fönstret styr vad som händer sedan: {{ui:newFromSelection.openRightAway}} sparar den aktuella designen och öppnar den nya i samma flik (redan ikryssad från plusknappen), och {{ui:newFromSelection.removeFromCurrent}} tar bort de kopierade kropparna från den aktuella designen i ett ångrasteg när den nya designen har sparats. Med båda urkryssade förblir den öppna designen oförändrad och den nya hamnar där nya designer sparas.

## Svepa runt en cylinder

Ska ett mönster, en logga eller en text sitta på en kopp, en burk eller ett rör? Lägg den först platt på plattan, till exempel som en importerad SVG eller som text, så som den ska se ut uppifrån. Svep den sedan runt en cylinder i formens inställningar under {{ui:inspector.wrapCylinder}}:

1. Öppna {{ui:inspector.wrapCylinder}} och ange {{ui:inspector.wrapDiameter}} för cylinderns vägg, till exempel ytterdiametern på din kopp. Tiondels millimeter fungerar också, exempelvis 63,5.
2. Klicka på {{ui:inspector.wrapApply}}. Det som löpte från vänster till höger löper nu runt cylindern, den bakre kanten blir ovankanten och tjockleken sticker ut ur väggen.
3. Markera den svepta formen och cylindern och centrera båda, vänster till höger och fram till bak. Mitten på den svepta formen är cylinderns axel, så den sitter då rakt på dess vägg.

Varje kropp går att svepa, en form från biblioteket också: säg ett rundat tak som ska sitta på väggen till ett runt torn. Lägg den på plattan så som den ska se ut på väggen, med dess runda topp baktill.

För en gravyr slår du på {{ui:inspector.wrapInward}}: tjockleken går då in i väggen. Gör formen till ett hål, centrera den och gruppera den med cylindern.

Är formen en hög, upprätt kropp och inte en platt skiva? Slå på {{ui:inspector.wrapStanding}}: Då förblir höjden höjden på väggen, från vänster till höger går fortfarande runt cylindern, och djupet blir tjockleken, så framsidan sticker ut ur väggen. Utan den tar layerling kroppen som en platt skiva, och höjden blir tjockleken.

Ska formen gå precis ett varv runt, som en ring eller ett band? Slå på {{ui:inspector.wrapFullCircle}}: då tar layerling diametern från formens längd, och båda ändarna blir en sluten ring. En diameter som skrivs in för hand skulle lämna en hårfin springa där.

Flera former kan lindas tillsammans, till exempel färglagren i en litofani eller bokstäverna på en skylt: markera alla och öppna {{ui:inspector.wrapCylinder}}. De går runt en gemensam axel, och var och en behåller sin färg, sin plats och sitt avstånd till väggen. Ångra lägger alla platt igen. En bunt måste först lösas upp.

![Ett hjärta, en stjärna och en sexhörning, lindade tillsammans: de står sida vid sida på väggen av en enda cylinder, varje form i sin egen färg.](shot:wrap-together)

Så länge kortet är öppet visar en genomskinlig blå cylinder diametern och var formen kommer att stå, bakom formen. Den följer skjutreglaget och brytarna. Den är bara en hjälp för ögat och aldrig en del av modellen.

En form som redan är svept är ett nät av det svepta och kan inte svepas igen: ångra svepningen eller svep det platta originalet en gång till med en annan diameter.

Resultatet är ett nät som en importerad modell. Formens egna inställningar är därmed borta, så ställ in allt först och svep sist. Ångra lägger formen platt igen; för en annan diameter ångrar du först och sveper igen. Den kan inte gå längre än ett varv runt cylindern; då anger layerling den minsta diameter som får plats.

## En ytstruktur

Spår, lättring, bikaka eller knoppar på en kropp, för bättre grepp eller för utseendets skull: öppna {{ui:inspector.surfaceTexture}} i formens inställningar. Knappen {{ui:inspector.surfaceTexture}} i gruppen {{ui:editor.section.surface}} överst gör samma sak: den öppnar och stänger kortet för den markerade kroppen och förblir tänd medan kortet är öppet. Till skillnad från de andra korten sparas den inte: när du väljer en annan kropp, eller ingen, stängs den igen.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![Två cylindrar med ytstruktur: bikaka och lättring.](shot:surface-texture)

Kopior staplade i lager längs Z, som ett galler eller en stapel ringar, är ingen ytstruktur: {{ui:editor.tool.array}} gör dem med {{ui:array.layers}}.

1. Välj {{ui:inspector.surfacePattern}}, dess {{ui:inspector.surfaceSpacing}} och dess {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} anger om det går in i kroppen eller sticker ut ur den. För {{ui:surfaceTexture.bumps}} väljer {{ui:inspector.surfaceBumpShape}} mellan {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} och {{ui:surfaceTexture.bumpFlat}}. Under {{ui:inspector.surfaceBumpGrid}} sitter de {{ui:surfaceTexture.bumpGridStaggered}}, varannan rad ett halvt avstånd förskjuten, eller i {{ui:surfaceTexture.bumpGridStraight}}. Listan visar mönstren i grupper: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} och {{ui:inspector.surfacePatternGroupOwn}}.
2. Under {{ui:inspector.surfaceProjection}} tar du {{ui:surfaceTexture.cylinder}} för runda kroppar som en kopp, ett vred eller ett handtag. Mönstret löper runt {{ui:inspector.surfaceAxis}}, och avståndet avrundas något så att ett helt antal spår eller celler går runt: mönstret sluts utan skarv. {{ui:surfaceTexture.allRound}} passar kroppar som inte är runda, {{ui:surfaceTexture.flatProjection}} ett lock eller en platta sedd uppifrån. Lämna det på {{ui:surfaceTexture.auto}} så väljer layerling åt dig: {{ui:surfaceTexture.cylinder}} på runda kroppar och på kantiga som står upprätt som en box – mönstret följer då konturen och löper runt kanterna utan skarv, och ett utstående mönster böjer sig runt dem – och {{ui:surfaceTexture.allRound}} på andra kantiga. På en box läggs även tegel, korsvirke, sten, kvadrater, trianglar, bark, träådring och sprickor med {{ui:surfaceTexture.allRound}}. På en kula eller en annan kropp som är rund åt alla håll trycks ett mönster runt axeln ihop mot toppen och möts där i en stjärna. För {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} och {{ui:surfaceTexture.topographic}} finns därför {{ui:surfaceTexture.even}}, som {{ui:surfaceTexture.auto}} redan väljer på en kula och liknande kupolformade kroppar: mönstret fördelas jämnt över själva ytan, lika stort upptill som på mitten. Med {{ui:inspector.surfaceTopFree}} på 0 når det ända upp.
3. Klicka på {{ui:inspector.surfaceApply}}. En stor kropp tar några sekunder; du kan fortsätta arbeta under tiden.

Kortet minns texturen du gjorde senast: nästa kropp börjar med samma mönster och alla dess inställningar, så ett klick på {{ui:inspector.surfaceApply}} ger den samma textur. Valda ytor, ett ritat område och hjälpkroppar hör till kroppen de gjordes på och följer inte med. Det gäller tills editorn stängs eller laddas om; sedan börjar kortet igen med de vanliga inställningarna.

För att behålla en struktur för gott, till exempel teglet du alltid använder för byggnader i 1:87, ställ in den i kortet och klicka under det på {{ui:inspector.saveDefaults}}. Varje kropp utan struktur börjar då med det mönstret och alla dess inställningar, även i en ny design och efter omladdning; den sparas i den här webbläsaren. En struktur du gör däremellan går först tills redigeraren stängs. {{ui:inspector.resetDefaults}} går tillbaka till de vanliga inställningarna.

För att ge en kropp som redan har en struktur en annan kropps struktur, som med hämta format: välj kroppen med strukturen du vill ha, klicka på {{ui:inspector.surfaceCopy}}, välj sedan den andra kroppen och klicka på {{ui:inspector.surfacePaste}}. Dess struktur görs genast om med det kopierade mönstret och alla inställningar, på ytorna eller i området där dess egen struktur låg; andra strukturgrupper på den blir kvar. En kropp utan struktur behöver ingen inklistring: den börjar med den kopierade strukturen, och {{ui:inspector.surfaceApply}} gör den. Ångra tar tillbaka en inklistrad struktur.

Snabbare, utan kortet: markera kroppen vars textur du vill ha och tryck [[Alt+C]], markera sedan en eller flera andra kroppar och tryck [[Alt+V]]. Var och en får den kopierade texturen: en kropp med textur behåller platsen för sin egen, en kropp utan får den överallt. Båda finns också i högerklicksmenyn och i kommandosökningen, där du kan lägga dem på egna tangenter. En ångra tar tillbaka hela inklistringen. [[Alt+X]] tar bort strukturen från de valda kropparna igen, som **Ta bort struktur** i kortet; det finns också i högerklicksmenyn.

För att ge mönstret till bara vissa ytor, säg bara ovansidan på en box, klickar du på {{ui:inspector.surfaceFacesPick}} och sedan på ytorna i vyn: ovansidan, undersidan eller en sida. En yta når fram till kroppens skarpa kanter; på en cylinder är mantelytan en enda yta, och ovansidan och undersidan är varsin. Valda ytor tänds, ett andra klick tar bort en igen och {{ui:inspector.surfaceFacesClear}} ger mönstret hela kroppen igen. När valet är klart får {{ui:inspector.surfaceFacesShow}} de valda ytorna i den visade mönstergruppen att lysa upp en gång till för kontroll, utan att ändra dem; det hjälper när flera mönster ligger på en kropp. Bara de valda ytorna får mönstret; alla andra förblir som de var och behåller få trianglar. På en ovansida eller undersida ligger mönstret plant; på en rund ovansida löper spår, rep och stickning i ringar runt mitten, som årsringarna på ett träd. {{ui:inspector.surfaceFaceTurn}} vrider mönstret på ovansida och undersida: vid 0° löper raderna längs framkanten, vid 90° längs sidokanten. {{ui:inspector.surfaceCapStyle}} växlar spår, rep och stickning där mellan rader och ringar; på en kantig kropp följer ringarna dess kontur. {{ui:inspector.surfaceCapEdge}} bestämmer vad som händer vid kanten mellan sidan och en mönstrad ovansida eller undersida: {{ui:surfaceTexture.edgeSharp}} låter båda sluta vid kanten. Med {{ui:surfaceTexture.edgeOver}} böjer sig sidans mönster runt kanten och tar hela ovansidan: rader av rep, stickning och vågräta spår löper vidare som ringar, lodräta och sneda spår som strålar nästan till mitten. {{ui:surfaceTexture.edgeFold}} gör samma sak enbart som en bård; innanför ligger ovansidans eget mönster, så som {{ui:inspector.surfaceCapStyle}} ställer in det. {{ui:surfaceTexture.edgeBead}} lägger en kantlist runt kanten även för de flesta andra mönster, där de löper runt kroppen – en snodd, en avmaskningskant eller en rund vulst. En snäv rundning (en avrundning) avslutar också en yta: på en kopp med rundade kanter är utsidan, rundningarna, kanten, insidan och botten egna ytor, så ett klick på utsidan tar bara utsidan. En bred rundning, ungefär en fjärdedel av kroppen eller mer, hör till ytan, precis som en sfär är en enda yta. När ytor har valts gäller inte {{ui:inspector.surfaceOutside}} och {{ui:inspector.surfaceInside}}. Valda ytor lyser blått; på en blå eller turkos kropp, till exempel en import i sin första färg, lyser de orange så att de syns tydligt.

Flera mönster på en kropp – tegel runt sidorna, lättring på ovansidan – är mönstergrupper: {{ui:inspector.surfaceLayerAddShort}} bredvid den första lägger till en, och ytvalet slås på för den direkt; klicka på de ytor den ska få. Varje ytterligare mönstergrupp hamnar bara på sina egna ytor, den första på alla de andra. Flikarna visar en mönstergrupp i taget med dess inställningar, {{ui:inspector.surfaceLayerRemove}} tar bort en. Alla mönstergrupper skapas tillsammans på kroppen under strukturen, så att ändra en eller ta bort strukturen fungerar som för ett enskilt mönster. En text behöver inga ytor som mönstergrupp: den hamnar där den sätts.

För att ge mönstret till bara ett ställe på en yta, säg en rund fläck lättring på ett lock, klickar du på {{ui:inspector.surfaceRegionDraw}}, trycker på ytan i vyn och ritar runt stället med knappen nedtryckt. Mönstret hamnar då bara innanför konturen du ritade och resten av ytan förblir slät; trycker du bredvid kroppen vrids vyn som vanligt. {{ui:inspector.surfaceRegionAgain}} ritar området på nytt och {{ui:inspector.surfaceRegionClear}} tar bort det. Varje mönstergrupp kan ha ett eget område, också på samma yta.

Under {{ui:inspector.more}} väljer du var mönstret hamnar: ytter- och innerväggar, hur långt nedtill och upptill som förblir slätt (en slät botten håller kroppen plan på byggplattan), ett band av höjden och om skarpa kanter ska förbli släta. Intill allt som förblir slätt tonar mönstret in mjukt; {{ui:inspector.surfaceFade}} anger över hur många millimeter. Ju mindre den är, desto närmare en kant kommer mönstret; ett utstående mönster löper ut ända fram till den. På de plana sidorna av en kantig kropp som en kub slutar det i stället vid en rak gräns så långt bort: spår och romber stannar med en kort vägg, och bara hela knoppar blir kvar. Inskurna runt en kropp som ett vred slutar spår och lättring också vid en rak gräns, och lättringen ser likadan ut upptill och nedtill. {{ui:inspector.surfaceProfile}} formar tvärsnittet på ett spår eller en fog: spetsig och platt blir exakta, rund i så många steg som {{ui:inspector.surfaceDetail}} ger den.

{{ui:inspector.surfaceEdgesGroup}} håller ihop och synligt det som händer vid kanterna, utan {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} och {{ui:inspector.surfaceFade}}, och under dem {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} lämnar en slät ram så bred runt mönstret intill allt som förblir slätt, som en tavla i sin ram; sedan tonas mönstret in. På en låda med {{ui:surfaceTexture.allRound}} och släta skarpa kanter får varje sida en egen ram. En låda som fick textur efter lock och gångjärn behåller båda när du ändrar locket senare: Lock-verktyget ändrar locket på lådan under texturen och lägger på texturen igen med samma inställningar.

Förutom {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} och {{ui:surfaceTexture.bumps}} finns det fler mönster. {{ui:surfaceTexture.cells}} är oregelbundna celler som gatsten eller torkad lera; deras fogar skärs lika rent som bikakans, och ett annat {{ui:inspector.surfaceSeed}} lägger ut dem på nytt. {{ui:surfaceTexture.hammered}} är runda, överlappande gropar som hammarslagen på en handhamrad kopparmugg, var och en lite olika i storlek och djup; ett annat {{ui:inspector.surfaceSeed}} lägger ut även dem på nytt. {{ui:surfaceTexture.topographic}} ritar höjdkurvorna på en karta över ett kuperat landskap, upphöjda och tätare där marken är brant; under {{ui:inspector.surfaceCrackStyle}} bygger {{ui:surfaceTexture.topoStyleTerraces}} i stället själva landskapet i steg, och ett annat {{ui:inspector.surfaceSeed}} ger ett annat landskap. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} och {{ui:surfaceTexture.weave}} efterliknar stickade maskor, ett tvinnat rep och en flätad korg med ståndare och vidjor; de börjar upphöjda och runda, i storleken av sina förlagor. {{ui:surfaceTexture.grain}} ruggar upp ytan fint, som blästrad; kornigheten ligger i rymden, utan skarv eller töjning. {{ui:surfaceTexture.wrinkle}} efterliknar de fina, slingrande strängar som rynklack lämnar på en ventilkåpa eller ett gammalt mätinstrument; den ligger i rummet som kornet, {{ui:inspector.surfaceCoverageWrinkle}} styr hur fylliga strängarna är, och ett annat tal under {{ui:inspector.surfaceSeed}} rynkar dem på nytt. {{ui:surfaceTexture.image}} tar en grå bild som höjdkarta: en av de färdiga som trä, topografi eller terrazzo, eller din egen med {{ui:inspector.surfaceImageLoad}}. Fire av dem är runda: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} och {{ui:surfaceTexture.imageCircles}}, runda abstrakta former över varandra; spiralen och darttavlan fyller en skiva mitt i plattan, så med {{ui:surfaceTexture.tilingOnce}} sitter de en gång runt platsen där du sätter dem. {{ui:surfaceTexture.imageTreeRings}} visar änden av en sågad stock, årsringarna runt märgen med några torksprickor och barken runt om; den sitter också mitt i plattan. Ljust blir fullt djup; {{ui:inspector.surfaceSpacingImage}} anger hur bred en ruta är, och under {{ui:inspector.surfaceImageTiling}} upprepas rutorna, speglas eller förskjuts. Med {{ui:surfaceTexture.tilingKaleidoscope}} speglas rutan och viks dessutom över sin diagonal: en liten bit av bilden blir ett ornament utan söm, som i ett kalejdoskop. En mörk teckning på genomskinlig botten, som svarta linjer i en SVG, räknas efter sina linjer: de blir fullt djup. Med {{ui:surfaceTexture.tilingOnce}} trycks bilden på en enda gång, som en etikett: {{ui:inspector.surfaceTextAround}} och {{ui:inspector.surfaceTextHeight}} placerar dess mitt som för en text, {{ui:inspector.surfaceImageWidth}} anger dess bredd, och ytan bredvid förblir slät. Med ytor valda landar den alltid på dem, även där {{ui:inspector.surfaceTextAround}} och {{ui:inspector.surfaceTextHeight}} siktar förbi dem. En teckning i två toner (SVG, PNG eller JPEG) skärs, när den trycks på en enda gång, längs sina konturer som en text, så att sneda linjer och kurvor blir rena och inte trappstegsformade.

{{ui:surfaceTexture.carbon}} lägger kolfiber vävd i kypert på kroppen: stående band och korsande band, över och under varandra, förskjutna ett band i taget från band till band så att den välkända diagonalen syns. {{ui:inspector.surfaceCarbonWeave}} väljer {{ui:surfaceTexture.carbonTwill22}}, den jämna väven hos de flesta kolfiberdelar, eller {{ui:surfaceTexture.carbonTwill21}} och {{ui:surfaceTexture.carbonTwill31}}, där de stående banden syns långa och de korsande korta. {{ui:inspector.surfaceSpacingCarbon}} anger hur breda de stående banden är; {{ui:inspector.surfaceCarbonCross}} gör de korsande bredare eller smalare för en ojämn väv (0: lika breda). Runt en kropp avrundas bandbredden något så att väven sluts utan skarv. De enskilda fibrerna är alldeles för fina för en utskrift: det är banden med sina korsningar som syns.

{{ui:surfaceTexture.bricks}} lägger en tegelmur på kroppen, med fogar nedsänkta som murbruk. {{ui:inspector.surfaceBrickBond}} väljer hur stenarna läggs: {{ui:surfaceTexture.bondRunning}} som de flesta väggar är, {{ui:surfaceTexture.bondStack}}, eller med korta stenar mellan de långa ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} och {{ui:inspector.surfaceBrickHeight}} räknas från fog till fog och avrundas något så att hela stenar får plats: runt en kopp, från kant till kant på en box sida och från botten till topp; {{ui:inspector.surfaceBrickJoint}} säger hur breda fogarna är. Under {{ui:inspector.more}} låter {{ui:inspector.surfaceBrickVary}} varje sten ligga aningen djupare, som i en gammal mur.

{{ui:surfaceTexture.squares}} och {{ui:surfaceTexture.triangles}} lägger plattor av samma storlek i ett rutnät på kroppen, upphöjda eller intryckta, med branta, rent skurna väggar; trianglarna står i rader, pekande uppåt och nedåt omväxlande. {{ui:inspector.surfaceSpacingSquares}} eller {{ui:inspector.surfaceSpacingTriangles}} och {{ui:inspector.surfaceTileGap}} förblir exakt som du ställer in dem – kvadrater på 3,2 mm med 3,2 mm mellanrum motsvarar åtta banor vardera med ett 0,4 mm-munstycke och skrivs ut rent. Rutnätet centreras på varje yta; runt en rund kropp avrundas mellanrummet något så att ett helt antal går runt. Med {{ui:inspector.surfaceTileFromBottom}} börjar första raden direkt vid nederkanten och når ned i första lagret, där en brim håller den. För plattor på bara nedre halvan av två sidor väljer du de två ytorna och sätter en hjälpkropp över den övre halvan med {{ui:surfaceTexture.maskExclude}} under {{ui:inspector.surfaceMask}} (se nedan). Under {{ui:inspector.more}} gör {{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} pyramider av dem, och {{ui:surfaceTexture.round}} och {{ui:surfaceTexture.dome}} gör dem till kuddar.

För ett schackbräde – som dekoration eller spelbräde – ställ in {{ui:inspector.surfaceTileChecker}} på {{ui:surfaceTexture.squares}}: varannan ruta, som de mörka på ett schackbräde, ligger så mycket mindre djup eller hög. Vid 100 % sticker bara varannan ruta ut; med {{ui:inspector.surfacePatternPart}} blir de rutorna en egen del, så brädet skrivs ut i två färger. Runt en rund kropp går ett jämnt antal runt, så brädet sluter sig baktill.

Med {{ui:surfaceTexture.bricks}} och {{ui:inspector.surfacePatternPart}} påslagna gör {{ui:inspector.surfaceBrickLoose}} varje sten till en egen kropp. Kroppen förblir som den var och syns mellan stenarna som fog. Öppna bunten för att flytta, färga, runda av eller ta bort enskilda stenar; de förblir exakta, även i en STEP-fil. {{ui:inspector.surfaceBrickSizes}} ger stenar och skift olika storlek, som grova stenblock. Lösa stenar ligger bara på plana ytor, högst 1500. Har några ändrats för hand frågar editorn innan den lägger om alla.

![En vägg med fönster och lösa stenar: några är borttagna vid hörnet, en sticker ut, två har en annan färg.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} lägger ett lager gammal puts över lösa stenar, bortfallen i ojämna fläckar där stenarna syns. {{ui:inspector.surfaceBrickPlasterHole}} bestämmer hur stora fläckarna är och {{ui:inspector.surfaceBrickPlasterDepth}} hur långt putsen når ut över stenarna. Putsen är en egen del och kan skrivas ut i en annan färg.

{{ui:surfaceTexture.timber}} och {{ui:surfaceTexture.stones}} är gjorda för modellbyggnader, som husen till en modelljärnväg eller ett diorama. {{ui:surfaceTexture.timber}} höjer ut balkar ur väggen så att putsen emellan ligger lägre: stolpar {{ui:inspector.surfaceSpacingTimber}} isär, syll och hammarband till varje våning om {{ui:inspector.surfaceTimberHeight}}, samt {{ui:inspector.surfaceTimberRails}} tvärs över. {{ui:inspector.surfaceTimberBracing}} väljer hur mycket trä facken rymmer: {{ui:surfaceTexture.timberBraces}} lutar mot mitten från båda ändar, {{ui:surfaceTexture.timberCross}} sitter under den nedersta tvärregeln, {{ui:surfaceTexture.timberKnee}} i de övre hörnen, och {{ui:surfaceTexture.timberMixed}} sätter strävor i ändarna med kors och knästrävor däremellan, som på många gamla hus. {{ui:inspector.surfaceTimberBeam}} och {{ui:inspector.surfaceDepthTimber}} gör balkarna breda och djupa, och {{ui:inspector.surfaceTimberGrain}} ger dem ådring: 0 % ingen, under 50 % fler och finare linjer, över det två breda, djupa spår – från hyvlat trä till grova plankor. Som med tegel avrundas fack och våningar något så att hela får plats, från nederkanten uppåt. {{ui:surfaceTexture.stones}} lägger en gammal mur av stenar i olika storlek i grova skift, med murbruksfogarna lägre och varje sten buktande lite på sitt eget sätt. {{ui:inspector.surfaceStoneRound}} går från huggen sten med skarpa kanter (0 %) till rundade fältstenar (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} och {{ui:inspector.surfaceSeed}} säger hur olika stenarna är, hur breda fogarna är och hur de ligger. Båda är enbart form, i en färg, så {{ui:inspector.surfacePatternPart}} kan göra balkarna eller stenarna till en egen del i en andra färg. På en lätt böjd vägg med {{ui:surfaceTexture.allRound}} skärs tegel, korsvirke, sten, kvadrater och trianglar också rent längs fogarna på ytor som lutar upp till 45°; där ses mönstret rakt framifrån, så teglen blir lite längre.

{{ui:surfaceTexture.siding}} klär en vägg med brädor, också för modellbyggnader. Under {{ui:inspector.surfaceSidingBoards}} ligger de ovanpå varandra ({{ui:surfaceTexture.sidingLevel}}) eller står sida vid sida ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} anger hur bred en bräda är. {{ui:inspector.surfaceSidingLap}} får brädorna att luta ut över varandra: vid 100 % går varje bräda från väggen ut till fullt djup, som på fjällpanel, och vid 0 % ligger brädorna plant med bara fogen emellan, så bred som {{ui:inspector.surfaceSidingGap}} anger. Liggande brädor börjar vid underkanten, så där står en hel bräda.

{{ui:surfaceTexture.roof}} täcker ett tak för modellbygge. Under {{ui:inspector.surfaceRoofType}} väljer du {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} eller {{ui:surfaceTexture.roofMetal}}. Bitarna läggs i rader från den lägsta kanten, takfoten, uppför varje ytas lutning, så att båda sidorna av ett sadeltak har de tjocka nederkanterna nedtill. {{ui:inspector.surfaceSpacingRoof}} är vad en bit visar av sig själv; {{ui:inspector.surfaceRoofWidth}} på 0 tar beläggningens egen bredd, och {{ui:inspector.surfaceRoofGap}} är springan mellan två bitar. Djupet är hur långt en bit sticker ut vid nederkanten. Ett plåttak har upphöjda falsar i stället, med {{ui:inspector.surfaceSpacingRoof}} som avstånd, eller {{ui:inspector.surfaceRoofWidth}} när det värdet är inställt. Nästan vågräta ytor förblir släta; runt ett torns koniska tak går ett helt antal bitar runt. När {{ui:inspector.surfaceRoofPerCourse}} är på behåller {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}} och {{ui:surfaceTexture.roofBeaver}} sin bredd uppför en sådan kon: varje rad har så många bitar som ryms där, och spetsen förblir slät. Det gäller även en oval kon; en kupol och ett svängt tak behåller lika många bitar i varje rad.

{{ui:archPart.scale}} ger {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} och {{ui:surfaceTexture.roof}} en modellskala som H0 (1:87), så att de passar till fönster och dörrar i samma skala: varje mått blir förlagans, en tegelsten är 2,6 mm lång i H0. En tegelsten räknas som 225 × 75 mm med sin fog. Du kan fortfarande ändra varje mått nedanför; din ändring står kvar tills du väljer en annan skala, ett annat mönster eller en annan taktäckning. Fogar och djup blir aldrig finare än 0,2 mm, eftersom de inte skulle synas på utskriften. {{ui:archPart.scaleOwn}} tar vilken skala som helst från 1:10 till 1:500.

Mönstret {{ui:surfaceTexture.cracks}} låter sprickor växa över ytan som i kintsugi, med knyckar, grenar och en bredd som smalnar av mot änden. {{ui:inspector.surfaceCrackStart}} anger var de börjar: vid överkanten på en vas eller en kopp, vid botten, från kanten till mitten på en tallrik eller var som helst; under {{ui:inspector.surfaceCrackStyle}} blir de blixtar. Med {{ui:inspector.surfaceCrackGold}} fylls skåran av en egen del i guld, för ett andra filament; den följer med när du ändrar eller tar bort strukturen. Under {{ui:inspector.more}} ställer du in förgreningar, sicksack och flisiga kanter, och ett annat {{ui:inspector.surfaceCrackSeed}} kastar om sprickorna på nytt.

{{ui:surfaceTexture.bark}} lägger ett träds bark runt en stock: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} eller {{ui:surfaceTexture.barkBeech}}, var och en i sin egen storlek och djup. {{ui:surfaceTexture.wood}} gör kroppen till ett stycke trä: under {{ui:inspector.surfaceWoodType}} väljer du ek, ask, bok, tall eller valnöt, under {{ui:inspector.surfaceWoodCut}} en stock utan bark eller en bräda, plansågad med sina bågar eller kvartersågad med raka linjer. {{ui:inspector.surfaceRingWidth}} gör ådringen fin eller grov. Med {{ui:inspector.surfaceEndRings}} visar ändarna på en stock årsringarna, och de stämmer med ådringen på sidorna: ringarna löper genom hela kroppen som i ett riktigt stycke trä. Under {{ui:inspector.more}} lägger du till {{ui:inspector.surfaceWoodKnots}}, och ringarna böjer sig runt dem.

Med mönstret {{ui:surfaceTexture.text}} fäster du en text på kroppen som en påtryckt etikett: ytan vecklas ut runt stället så att bokstäverna behåller sin storlek på buken av en vas, på en lutande vägg eller över kanten på en box. {{ui:inspector.surfaceTextAround}} (0° är framsidan, 90° högersidan) och {{ui:inspector.surfaceTextHeight}} längs axeln anger var den hamnar; med axeln på X eller Y är 0° ovansidan – det lägger texten på en plan platta. {{ui:inspector.surfaceDirection}} graverar in den eller lyfter upp den. Över ett riktigt hörn rivs den som ett klistermärke; statusmeddelandet talar då om det. {{ui:prop.textVertical}} staplar bokstäverna uppifrån och ned här också. Med valda ytor landar texten alltid på dem, även där {{ui:inspector.surfaceTextAround}} och {{ui:inspector.surfaceTextHeight}} siktar förbi dem.

För att hålla en del av kroppen slät, eller för att ge struktur åt bara en del, använder du en hjälpkropp: ställ en box, en cylinder eller en sfär där den ska vara, markera den och välj under {{ui:inspector.surfaceMask}} antingen {{ui:surfaceTexture.maskExclude}} eller {{ui:surfaceTexture.maskOnly}}. Den blir halvgenomskinlig och räknas med när den andra kroppen får sin struktur, även medan den är dold. Dölj eller ta bort den före utskrift. Andra solida kroppar kan också vara en mask, men inte en importerad modell, en bunt, en kropp med en egen ytstruktur eller en med fler än 20 000 trianglar. Även ett rör eller en ring fungerar: dess hål hör inte till masken, så ett rör över en ihålig cylinder ger bara ytterväggen mönster och låter insidan och väggtjockleken vara som de är.

Resultatet är ett nät likt en importerad modell, och det behåller kroppen som det gjordes på. Markera den senare, även efter att ha sparat, så visar kortet inställningarna den gjordes med: ändra dem och klicka på {{ui:inspector.surfaceChange}}, så görs strukturen om på den kroppen, där och lika stor som den strukturerade kroppen står nu. {{ui:inspector.surfaceRemove}} ger tillbaka den släta kroppen. Maskkroppar räknas med igen när strukturen ändras: dölj dem hellre än att ta bort dem om du kan ändra den senare. Ångra tar tillbaka vart och ett av dessa steg också. Efter {{ui:inspector.surfaceChange}} stannar kortet på den mönstergrupp du arbetade med, och knappen syns hela tiden längst ner i panelen medan du rullar genom inställningarna. På en vit kropp syns ett mönster dåligt: {{ui:inspector.surfaceLook}} visar kroppen i enfärgat grått. Bara vyn ändras: kroppen, dess färg och exporten förblir som de är.
En kropp med struktur behåller lutningen och avsmalningen hos kroppen under den: korten {{ui:inspector.slope}} och {{ui:inspector.narrow}} visar dem nedtonade. För att ändra dem klickar du på {{ui:inspector.surfaceRemove}}, ändrar dem och lägger på strukturen igen.

För en utskrift i två färger slår du på {{ui:inspector.surfacePatternPart}}, med vilket mönster som helst: mönstret blir en egen del och {{ui:inspector.surfacePatternColor}} ger den sin färg – till att börja med en som sticker ut mot kroppen, nästa gång den du valde senast. Ut ur kroppen är delen det som sticker ut och kroppen förblir som den var; in i kroppen får kroppen mönstret inskuret och delen fyller utskärningen ända ut till ytan, som guldet i sprickorna. Båda går ihop i en bunt: de flyttar tillsammans, var och en behåller sin färg, och en 3MF har dem som två delar för slicern. Ändra eller ta bort strukturen som förut; mönsterdelen följer med. Med flera mönstergrupper måste alla gå åt samma håll, ut ur kroppen eller in i den; ett mönster som går åt båda hållen förblir ett med kroppen.

## Måla i flera färger

För en utskrift i flera färger färglägger {{ui:paint.title}} delar av en kropp direkt i designen: en yta, en rund vägg, insidan av ett hål, en rund fläck eller ett område du ritar runt. Det fungerar som målverktygen i slicers, men färgen sparas med designen. Markera en kropp och klicka på {{ui:paint.title}} i gruppen {{ui:editor.section.surface}}, bredvid {{ui:inspector.surfaceTexture}}. Panelen erbjuder färgerna i din design, och {{ui:paint.customColor}} blandar en egen. Under dem finns under {{ui:paint.basicColors}} färgerna från formernas färgkort. Måla sedan i vyn med ett av sex verktyg:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: ett klick fyller ytan ända fram till dess skarpa kanter, som hinken i ett ritprogram: ovansidan på en box, väggen på en cylinder, botten i en ficka eller insidan av ett hål, vart och ett med ett klick. {{ui:paint.angle}} anger hur skarp en kant måste vara för att stoppa fyllningen; vid 90° rinner den över kanterna på en box. Före klicket lyser ytan det skulle fylla upp under pekaren; [[Ctrl]] och mushjulet gör samtidigt vinkeln större eller mindre.
- {{ui:paint.mode.circle}}: ett klick lägger en rund fläck med inställd {{ui:paint.diameter}} på ytan, centrerad där du klickar, på en välvd yta också. Den stannar vid kroppens skarpa kanter och kommer aldrig igenom på baksidan av en vägg.
- {{ui:paint.mode.brush}}: håll musknappen eller pennan nedtryckt på kroppen och måla en linje, {{ui:paint.diameter}} bred. Den följer ytan över rundningar och kanter och kommer aldrig igenom på baksidan av en vägg. Med en penna eller en ritplatta gör {{ui:paint.pressure}} att ett lätt tryck målar tunnare, ner till en femtedel av diametern: bra för ögon, tänder och fina linjer. [[Ctrl]] och mushjulet, eller tangenterna `[` och `]`, gör penseln eller cirkeln större eller mindre; ett genomskinligt klot på kroppen visar var den målar. Med {{ui:paint.ball}} målar cirkeln och penseln allt inuti klotet, även runt kanter och i gropar, som slicernas klot.
- {{ui:paint.mode.height}}: ett klick målar ett band, {{ui:paint.band}} högt, vågrätt runt hela kroppen på den höjden, som ett pannband; en genomskinlig ring visar var det går.
- {{ui:paint.mode.lasso}}: håll ned musknappen och rita runt ett område. Det du ser inuti formen målas; baksidan av kroppen bakom den gör det inte.
- {{ui:paint.mode.magnet}}: klicka ungefär längs en kant, så hittar linjen den: där ytan bryts, kroppens kontur mot det som ligger bakom, eller kanten på färg som redan finns. Klicka på den första punkten, dubbelklicka eller tryck [[Enter]] för att stänga den; [[Backsteg]] tar tillbaka den sista punkten, [[Esc]] kastar linjen. Det du ser inuti målas, som med lasson: för att fylla ett öga du har målat runt med penseln klickar du en gång längs dess kant. Den känner också mjuka välvningar på en modellerad yta, som kanten av en ögonhåla. {{ui:paint.smooth}} jämnar ut linjen innan den läggs, även för lasson; hörn stannar där de är.

![En box målad med tre av verktygen: ovansidan fylld i gult, en vit cirkel på framsidan och en grön stjärna inringad på sidan, med panelen Måla bredvid.](shot:paint)

Flera kroppar kan målas på en gång, till exempel en vägg av klossar: markera alla och öppna {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} och {{ui:paint.mode.height}} målar då varje markerad kropp de når, {{ui:paint.mode.fill}} och {{ui:paint.mode.circle}} den du klickar på. Varje kropp förblir sin egen, och ett drag över alla är ett enda steg för Ångra. Ritat över flera kroppar utelämnar lassot det som en annan kropp döljer: kroppar som står bakom och de ytor där två klossar möts.

{{ui:paint.eraser}} tar bort färgen igen med samma verktyg, {{ui:paint.clear}} tar bort all färg på en gång. Varje drag är ett eget steg, så [[Ctrl]]+[[Z]] tar tillbaka det senaste. Mellan dragen vrider höger musknapp vyn som vanligt; {{ui:paint.done}} eller [[Esc]] stänger panelen. {{ui:paint.gaps}} städar: ytor i en färg som är mindre än {{ui:paint.gapArea}} får färgen runt omkring, så lösa fläckar försvinner och skrivaren byter färg mer sällan.

{{ui:paint.pick}} tar en färg från vilken kropp som helst i vyn: klicka på stället som visar den, så målar du vidare med den färgen. {{ui:paint.replace}} gör en färg till en annan överallt där den syns på kropparna du målar, även deras egen: välj färgen som ska bort och klicka sedan på knappen under den. För Ångra är det ett enda steg.

Kanterna på en cirkel eller ett lasso skärs in i kroppens nät, så en cirkel på ytan av en box blir rund och inte några trianglar, och kroppen förblir sluten. Färgen hör till kroppen: den flyttar och vrids med den, töjs med den när du ändrar storlek, och ett drag som inte längre träffar något efter en ändring hoppas över. En 3MF-export skriver färgen som målade ytor, som OrcaSlicer, Bambu Studio och PrusaSlicer skriver ut med sina filament (se [Filer och lagring](chapter:files-and-saving)); en OBJ behåller färgerna också, en STL förblir enfärgad. Omvänt tar en 3MF som målats i någon av dessa slicers med sig sina målade ytor som målning på kroppen, och du kan ändra den som din egen.

En grupp som skurits till en kropp, till exempel en box med sina hål, målas som en enda kropp: måla den efter att ha skurit hålen, så behålls färgen när du ändrar gruppen i en öppen grupp. Delarna i en bunt målas en i taget. En målad kropp som du grupperar med andra eller skär ett hål i behåller sin färg: gruppen börjar med {{ui:inspector.multicolor}} påslaget. Med {{ui:inspector.multicolor}} avslaget visas gruppen i en enda färg. En grupp med {{ui:inspector.multicolor}} påslaget behåller sina färger när du avrundar eller fasar kanterna, gröper ur den med väggarna inåt, tar bort ytor, förenklar den eller delar den; efter {{ui:editor.tool.offset}}, {{ui:inspector.surfaceTexture}} eller urgröpning med väggarna utåt kan de vara borta, och då säger statusraden det. Ett importerat nät som inte är slutet målas på sina egna trianglar.

## En vas

{{ui:shape.vase}} är en egen kropp för vaser, krukor och lampskärmar. Dess mått finns under {{ui:inspector.properties}}, dess form på kortet {{ui:inspector.vaseForm}} och dess mönster på kortet {{ui:inspector.vasePattern}}; allt kan ändras när som helst, också efter att du sparat:

![En vas med sina inställningar: diameter och höjd först, form och mönster på egna kort nedanför.](shot:vase)

- {{ui:prop.vaseProfile}}: flaska, bukig, skål med hals, tunna, cylinder eller tratt. Höjden och den största diametern är formens egna mått: dra i handtagen eller skriv in {{ui:prop.vaseDiameter}} och {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: en cirkel, en polygon med rundade hörn eller en våg (mjuk, spetsig, bågar eller fenor). {{ui:prop.vaseTwist}} vrider den upp längs höjden, {{ui:prop.vaseSway}} låter den svänga fram och tillbaka.
- {{ui:prop.vaseVaseMode}}: påslaget är vasen en massiv kropp för slicerns vasläge (även kallat spiralisering): slicern skriver ut en vägg i en spiral och utelämnar toppen och fyllningen. {{ui:prop.vasePrintView}} visar den så som den skrivs ut, ett tunt kärl som är öppet upptill; avslaget ser du den massiva kroppen. Med {{ui:prop.vaseVaseMode}} avslaget får vasen en riktig vägg och botten för en vanlig utskrift. Med {{ui:prop.vaseBottom}} på 0 mm har den ihåliga vasen ingen botten: ett rör öppet i båda ändar, för klockstycken, munstycken och rör. {{ui:prop.vaseRimEdge}} och {{ui:prop.vaseBaseEdge}} rundar eller fasar kanten upptill och bottnens ytterkant, var och en med sin egen {{ui:lid.topEdgeSize}}. På en ihålig vas formas kanten utvändigt och invändigt, med högst halva väggen från varje sida, vilket ger en helt rund läpp; ett mönster på väggen och en ytstruktur förblir som de är.

{{ui:prop.vaseSection2}} tonar över tvärsnittet i ett andra tvärsnitt upp längs höjden, till exempel från en cirkel nedtill till en sexhörning upptill.

En ny vas är slät. Kortet {{ui:inspector.vasePattern}} visar varje mönster som en ruta med en bild av det, beräknad så som vasen får det. Utöver spår, ränder, Voronoi-fogar och facetter finns upphöjda reliefer som {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} eller {{ui:vase.effectHexagons}}, mönster beräknade ur formler som {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} eller {{ui:vase.effectHammered}}, och {{ui:vase.effectLeaves}} med en egen rad bladformer; med {{ui:vase.leafOwn}} ritar du själv ett halvt blad. {{ui:vase.effectPicture}} lägger en egen bild eller en inskriven {{ui:prop.vasePatternText}} på vasen som relief: ljusa ställen sticker ut, mörka ligger djupare, överallt, som ett band runt vasen eller en gång. Reliefen ligger på vasens egen form och grunden emellan är nedsänkt med {{ui:prop.vaseReliefDepth}}, så att inget sticker ut utanför konturen; {{ui:prop.vasePatternCount}} anger hur många gånger mönstret går runt, {{ui:prop.vaseZoneFrom}} och {{ui:prop.vaseZoneTo}} var det börjar och slutar. Där vasen smalnar blir mönstret mindre med den; {{ui:prop.vaseLeafFixed}} håller det lika stort och sätter i stället färre runt halsen. Under {{ui:inspector.more}} finns de finare inställningarna och {{ui:prop.vasePrintFriendly}}, som är påslaget från början: varje underkant av en relief stiger då högst i 45°, så att vasen skrivs ut utan stöd. Når ett mönster upp i halsen där ett lock sitter, erbjuder kortet att hålla halsen slät. Medan du drar ett reglage visar vyn vasen grovt och bygger den helt när du släpper.

{{ui:inspector.vaseDraw}}, högt upp i vasens inställningar, öppnar ett eget stort fönster över arbetsområdet: i det ritar du vasen själv i verkliga millimeter. Du flyttar det i dess rubrikrad och gör det större från dess hörn; vasen i vyn följer varje ändring. {{ui:vaseDraw.tabProfile}} visar den från sidan: dra i punkterna, den översta anger höjden, den bredaste diametern; {{ui:vaseDraw.handle}} ger en punkt en vinkel, {{ui:vaseDraw.corner}} en knyck. {{ui:vaseDraw.tabSection}} visar tvärsnittet uppifrån, och {{ui:prop.vaseDrawSymmetry}} speglar eller upprepar det du ritar. {{ui:vaseDraw.tabTwist}} ritar vridningen som en kurva upp längs höjden. En SVG-fil från ett ritprogram blir tvärsnittet eller kroppsformen, nätet av en modellvas (STL, 3MF, OBJ) blir kroppsformen. Ett foto av en vas kan läggas bakom ritningen att rita av, eller så tar {{ui:vaseDraw.takeOutline}} dess kontur. {{ui:vaseDraw.trace}} gör samma sak med inställningar: {{ui:vaseDraw.traceThreshold}} för hur tydligt föremålet måste sticka ut från bakgrunden, {{ui:vaseDraw.tracePoints}} (3 till 40) och {{ui:vaseDraw.traceCorners}}; den nya kroppsformen visas först i rött över fotot och blir vasens med {{ui:vaseDraw.traceApply}}. Där vasen står framför en rörig bakgrund (en hylla, ett rum) hittar sökningen den inte; då fångar **{{ui:vaseDraw.traceLasso}}** in den: klicka grovt runt vasen, mellan två klick följer linjen kanten av sig själv, och ett klick på första punkten, ett dubbelklick eller [[Enter]] sluter den. Kroppsformen kommer då från lassot; {{ui:vaseDraw.traceLassoOff}} låter sökningen leta igen. Ett drag med musen är ett ångrasteg; medan du drar visar vyn vasen grovt. Kroppsformen ritas till vänster om axeln, som i en skiss som roteras; högra sidan är dess spegelbild. När du är klar stänger **{{ui:inspector.vaseDrawDone}}** längst ned fönstret: allt du har ritat finns redan på vasen.

![Fönstret för att rita vasen: konturen med sina punkter på millimeterpapper och bredvid den fälten för den valda punkten.](shot:vase-drawing)

Linjen redigeras som i en skiss. Håll ned [[Alt]] ([[Option]] på en Mac) och dra var som helst i den för att böja den; punkterna står kvar. [[Alt]] och ett klick på en punkt växlar mellan {{ui:vaseDraw.corner}} och {{ui:vaseDraw.round}}, och [[Alt]] när du tar tag i ett handtag delar det, så att bara den sidan flyttas. Ett dubbelklick på linjen lägger till en punkt. När {{ui:sketch.refine}} är på lägger ett enkelt klick på linjen till en punkt och ett klick på en punkt tar bort den, en efter en, tills du trycker på [[Esc]]. Knapparna för vyn finns uppe till vänster som i skissen, och {{ui:inspector.snapGrid}} nere till höger bestämmer steget som punkterna fäster mot. Under {{ui:vaseDraw.groupPhoto}} ställer du med reglage in hur högt och hur brett föremålet på fotot är i verkligheten.

Överst på kortet {{ui:inspector.vaseForm}} anger {{ui:vase.purpose}} vad kroppen är till för: en {{ui:shape.vase}} eller en {{ui:vase.purposePot}} (biblioteket har också en egen ruta för krukan). En kruka får egna former ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), en riktig vägg, dräneringshål och ett fat, och ett kort {{ui:vase.purposePot}} med det som hör till. {{ui:prop.vaseDrainHoles}} slår på och av hålen i botten; raderna under bestämmer hur många de är och hur vida. {{ui:prop.vaseDrainCenter}} sätter ett hål med egen storlek i mitten; {{ui:prop.vaseDrainAround}} sitter på en inställbar {{ui:prop.vaseDrainRing}} (vid 0 efter botten), med början vid {{ui:prop.vaseDrainStartAngle}}. Hål som inte får plats utelämnas, och kontrollen säger varför. Skälet står också direkt under hålens fält. {{ui:prop.vaseSaucer}} ger ett fat som krukan står i, som {{ui:vase.saucerFormPlate}} eller {{ui:vase.saucerFormHug}}, plant eller med en {{ui:prop.vaseSaucerRise}} som går halvvägs runt krukan; {{ui:vase.saucerDocked}} är en skål som sitter i jämnhöjd under krukan och för dess kontur vidare nedåt, hållen av tappar eller magneter. {{ui:prop.vaseInnerPot}} lägger till en kruka med hål i botten som lyfts ur vid vattning; den håller avstånd till innerväggen också där krukan har lameller eller bågar. {{ui:prop.vaseWallMount}} ger krukan en plan rygg med en skena och lägger ut en hållare som skruvas fast i väggen; krukan skjuts in uppifrån och döljer skruvarna. {{ui:vase.partsAssemble}} sätter ihop fatet, innerkrukan, ett lock eller hållaren runt krukan för att se hur de passar, och kontrollerar dem mot varandra: kortet nämner varje par som går in i varandra, eller säger {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} lägger ut dem för utskrift igen.

Det tredje valet under {{ui:vase.purpose}} är en {{ui:prop.vaseLamp}} (även för den har biblioteket en egen ruta). Den får skärmformer som skrivs ut utan stöd ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), en tunn vägg och en hållare för sockeln: med {{ui:prop.vaseLampSpokes}} blir plattan runt sockeln en ring på ekrar, så att ljus och varm luft kommer igenom. {{ui:vase.lampOnBase}} ställer skärmen utan botten på en egen fot med en LED-skiva eller en skruvsockel i ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); kabeln går ut baktill på foten. {{ui:vase.lampWall}} gör en vägglampa: skärmens främre halva med plan rygg och en bakplatta med skruvhål som en egen del. {{ui:prop.vaseLampBulb}} håller en vanlig glödlampa (eller egna mått) mot skärmen: utskriftskontrollen säger om den får plats och hur nära väggen den kommer. I slicerns vasläge står en skärm på en fot eller över en LED-puck och skrivs ut utan bottenlager.

Kortet {{ui:shade.card}} lägger in foton i skärmens vägg: den blir tunnare och tjockare efter dem, så att de framträder när lampan är tänd, både på en kon, klocka, kupol eller trumma och på en skärm med sidor. {{ui:shade.start}} är allt som behövs. {{ui:shade.addPhoto}} tar emot upp till åtta olika foton; finns det fler platser under {{ui:shade.count}} turas de om. Med {{ui:shade.layout.frames}} har bilderna samma storlek med slät vägg runt sig, och {{ui:shade.fit}} gör dem så stora som skärmen tillåter. Med {{ui:shade.layout.around}} delar de på hela skärmen, med en slät remsa emellan. Bilderna mäts längs väggen, så ansikten trycks aldrig ihop, hur mycket skärmens vägg än lutar. Reliefen sitter på insidan, så att skärmen ser slät ut tills lampan tänds; under {{ui:lithophane.relief}} kan du lägga den på utsidan. Ett mönster på skärmen slutar vid fotona. En hängande skärm skrivs ut åt andra hållet, så dess foton står upp och ner i vyn. Skriv inte ut en skärm med foton i vasläge, eftersom väggen inte är lika tjock överallt.

Kortet {{ui:inspector.vaseFloor}} rymmer vad kroppen behöver utöver sin form. På en ihålig vas: dräneringshål med lutning mot dem, en ihålig fot, en öppen vägg ({{ui:prop.vaseCutout}}: Voronoi, bikaka, romber eller cirklar, för lyktor och korgar) och en {{ui:prop.vaseLamp}}, hängande, stående på en lamphållare, över en LED-puck, på en egen fot eller på väggen. På en massiv vas skär {{ui:prop.vaseReinforce}} fina slitsar genom vilka slicern skriver ut ribbor inuti eller en dubbel vägg i sitt vasläge, i ett svep. Urtag för gummifötter fungerar med båda. {{ui:prop.vaseRubberFootRing}} och {{ui:prop.vaseRubberFootStartAngle}} bestämmer var de sitter, som hålcirkeln för dräneringshålen; vid 0 sitter varje urtag nära kanten. Ett dräneringshål som skulle gå in i ett urtag utelämnas, och kontrollen säger det. {{ui:prop.vaseWatertight}} höjer väggen och botten på en ihålig vas till minst 1,6 mm.

På kortet {{ui:inspector.vaseParts}} får vasen sina tillbehör. {{ui:prop.vaseLegs}} kan gjutas på, så de är en del av vasen, eller göras för att stickas in, med uttag i botten; en ställning håller vasen underifrån. Ett {{ui:prop.vaseSaucer}} fångar upp vattnet eller gömmer sig i foten. En ihålig vas rymmer en {{ui:prop.vaseInsert}}: en planteringsinsats, en med vattenbehållare för en kruka som vattnar sig själv, en stjälkhållare eller vattenrör. Ett {{ui:prop.vaseLid}} träs över kanten, snäpper i ett spår eller skruvas på en gänga i väggen. Som {{ui:vase.lidTeapot}} blir toppen av vasen själv locket, som på en tekanna: {{ui:prop.vaseLidHeight}} (eller {{ui:prop.vaseLidJoint}}, från botten) anger hur mycket, mönstret och vridningen fortsätter över skarven, en kant håller det i öppningen och {{ui:prop.vaseLidKnob}} lägger till en knopp som limmas in i ett hål upptill. {{ui:inspector.vasePartsMake}} lägger ut delarna bredvid vasen som egna objekt, klara för utskrift, upp och ned där det skriver ut bättre. Vasen har redan uttagen, spåret eller gängan. Med {{ui:prop.vaseVaseMode}} på finns de inte: instickbara ben samt snäpplock, skruvlock och tekannelock kräver en ihålig vas. Efter att du ändrat en inställning lägger du ut dem igen: de tidigare delarna ersätts. Om en del inte passar den här vasen säger redigeraren till, till exempel när en insats inte kommer igenom en smal hals. Det blir minst tre ben; med ben finns inga fördjupningar för gummifötter, och hålen i botten är hylsorna för instickbara ben – {{ui:vase.legsNone}} under {{ui:prop.vaseLegs}} tar bort dem.

Kortet {{ui:inspector.vasePrint}} berättar vad vasen behöver för att skrivas ut: dess vikt i valt {{ui:prop.vaseMaterial}} och längden filament – för en massiv vas uträknad för slicerns vasläge, en bana längs väggen. Nedanför står anteckningar om att skriva ut den: ett överhäng på mer än 45° och var det sitter, en vägg som är för tunn, vad ett lock, en lampa eller ben behöver, samt slicerinställningarna för ribbor och en dubbel vägg. Ett tekannelock kontrolleras så som det skrivs ut, upp och ned på sin ovansida: där bildar en skuldra som smalnar av mot kanten ett överhäng. En färgad rad överst sammanfattar: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} eller {{ui:vase.verdictNotes}}. För en relief nämner anteckningarna också överhängande underkanter och mönsterdelar som är för fina att skriva ut.

{{ui:prop.vaseQuality}} anger hur fint vasen delas upp i trianglar: finare ser slätare ut, men gör redigeraren långsammare med stora vaser.

En slät rund vas är en exakt kropp, som en roterad skiss: en cirkel som {{ui:prop.vaseSection}}, inget mönster, rak kant upptill och nedtill, och inget utskuret (inga dränerhål, genombruten vägg, lock, lampa, ben, ihålig fot, urtag för fötter eller väggskena). Då tar den {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} och {{ui:editor.tool.deleteFace}}, och STEP-exporten skriver dess verkliga välvda vägg. Varje annan vas förblir ett nät av trianglar.

## Patties: en mönsterplatta

{{ui:shape.patties}} är en platt platta med ett mönster: en schablon för glasyr eller färg, en stämpel, en matta för att rulla in ett mönster i lera, ett underlägg, ett ventilationsgaller. Du hittar den i biblioteket under {{ui:library.section.decorative}}. Plattan byggs från sina inställningar varje gång, så allt går att ändra när som helst, även efter att du sparat:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} under {{ui:patties.group.patterns}}, vilkas former passar i varandra; under {{ui:patties.group.figures}} ett hjärta, en droppe, en måne, ett kors, ett blad, en tass, en sexhörning eller en stjärna, var och en en egen figur. Valet ger mönstret en bra början; raderna under visar sedan bara det som det mönstret använder. Raden under fältet säger hur många figurer plattan har och hur stor del av den de tar.
- {{ui:prop.pattiesMode}}: figurerna är skurna genom plattan, står på den, är nedtryckta i den eller kommer ensamma, utan platta. Ensamma figurer, gjorda till hål och grupperade med en kropp, skär sitt mönster i den kroppen.
- {{ui:prop.pattiesGap}}: plattans minsta bredd mellan två figurer, i millimeter. Ingen brygga mellan två figurer är tunnare, så en schablon håller ihop i ett stycke och bryggorna går att skriva ut. Mellan kronbladen i en blomma är bryggorna hälften så breda, men minst 0,4 mm, vilket är en sträng från ett vanligt munstycke. Med {{ui:patties.mode.raised}} är stagen bara spår mellan figurerna och skrivs inte ut, så de kan gå ner till 0,2 mm i steg om 0,05 mm: fina fogar mellan tegelstenar till modelljärnvägen. {{ui:prop.pattiesFrame}} är den hela kanten runt mönstret.
- {{ui:prop.pattiesBulge}}: över 0 är figurerna störst i en punkt och blir mindre bort från den, under 0 är det tvärtom. De två raderna för brännpunkten flyttar den punkten; i ringar finns bara en rad, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} eller {{ui:patties.layout.polar}}. I ringar behåller varje figur sin form och växer med sin ring, och bryggorna är lika breda vid kanten som i mitten.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} En annan {{ui:prop.pattiesSeed}} skakar om dem på nytt; hålpanelen behåller sina mått så att krokarna passar.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

Med {{ui:patties.group.figures}} upprepas en figur: ett hjärta, en droppe, en måne, ett kors, ett löv, en tass, en sexhörning eller en stjärna – eller en egen. {{ui:inspector.pattiesMotifLoad}} hämtar den från en ritning (SVG) eller en bild (PNG, JPG) vars kontur ritas av. Hål i figuren fylls igen, så att inget faller ur en schablon. Din egen figur avgör hur tätt raderna står. Är den spetsig i sidorna, som en sexhörning som ligger på sin platta sida, blir den lite mindre så att raderna griper in i varandra som i en bikaka; med färre figurer på bredden blir den större igen. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} och {{ui:patties.outline.star}} under {{ui:prop.pattiesOutline}} ger plattan hörn: en sexhörning, en triangel, en stjärna. {{ui:prop.pattiesCorners}} eller {{ui:prop.pattiesPoints}} bestämmer hur många de är, från 3 till 12. Plattan börjar med lika långa sidor; drar du den till en annan storlek sträcks den ut.

{{ui:patties.outline.fan}} under {{ui:prop.pattiesOutline}} gör en schablon för en mugg eller en blomkruka. Mät kärlets diameter upptill och nedtill och sidans längd och skriv in dem: plattan blir kärlets sida, utrullad platt. Utskriven 0,6 till 1 mm tjock böjer den sig runt kärlet och mönstrets rader går vågrätt runt det. {{ui:prop.pattiesSeamless}} lämnar bara en halv brygga i varje ände, så mönstret fortsätter där ändarna möts.

{{ui:inspector.pattiesSvg}}, under inställningarna, sparar plattans kant och varje figur som en ritning i millimeter, för en laserskärare eller en skärplotter.

En mönsterplatta är en exakt kropp: den tar avrundningar, fasningar och hål och följer med i STEP-exporten. Mycket stora mönster förblir ett nät som fortfarande går att gruppera, skära och exportera som STL eller 3MF.

## En tavelram

{{ui:shape.pictureFrame}} är en ram för ett foto eller ett tryck, med en fals på baksidan för glas, bild, passepartout och bakskiva. Du hittar den i biblioteket under {{ui:library.section.decorative}}. Den ligger på rygg med framsidan uppåt, för så skrivs den ut utan stöd. Ramen byggs från sina inställningar varje gång, så allt går att ändra när som helst:

![En tavelram som ligger på rygg med framsidan uppåt, så som den skrivs ut.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} eller {{ui:pictureFrame.pictures.hinge}}, för två bilder i samma storlek. Bredvid varandra delar de en list i mitten, och ramen hänger på väggen som en enda. Med gångjärn är det två ramar som står på en hylla som en öppen bok: {{ui:inspector.separateParts}} tar isär dem, så att var och en kan skrivas ut för sig, på ryggen. Skjut sedan en bit filament på 1,75 mm genom varje gångjärn som sprint; raden under inställningen säger hur lång. Gångjärnet behöver en rak sida, så en oval får den gemensamma listen. Har ramen vridknappar, markera efter isärtagningen varje ram tillsammans med sina knappar och använd {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), så att de flyttas tillsammans. Med {{ui:pictureFrame.hingeFlat}} stängs de två ramarna platt, framsida mot framsida, som en bok, och inget trycker på gångjärnet; därför sticker det ut lite framtill. Avstängt sticker inget ut, men ramarna går bara att fälla ihop ungefär halvvägs.
- {{ui:pictureFrame.format}}: en vanlig storlek som 13 × 18 cm eller A4, eller {{ui:pictureFrame.formatOwn}} med {{ui:pictureFrame.artWidth}} och {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} är hur långt ramen når in över bildens kant framtill. {{ui:pictureFrame.swap}} gör en stående bild liggande och tvärtom; upphängningen stannar upptill, så på en liggande bild sitter den på långsidan. {{ui:prop.length}}, {{ui:prop.width}} och {{ui:prop.height}} högst upp är hela ramens yttermått. Om du ändrar dem sträcks bara den färdiga ramen, med list och nyckelhål; {{ui:pictureFrame.artWidth}} och {{ui:pictureFrame.artHeight}} bygger den på nytt.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} och {{ui:pictureFrame.backerThickness}} bestämmer hur djup falsen är. Med {{ui:pictureFrame.mat}} ligger en passepartout framför fotot; {{ui:pictureFrame.matBorder}} är hur bred den syns runt fotot, och ramen växer lika mycket.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (med {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} eller {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} eller {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} och {{ui:pictureFrame.profileHeight}} är listens mått, {{ui:pictureFrame.relief}} hur djupt dess form går, och {{ui:pictureFrame.edgeBreak}} tar bort skärpan från båda synliga kanterna.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} eller {{ui:pictureFrame.edge.zigzag}}, med {{ui:pictureFrame.edgeAmplitude}} och {{ui:pictureFrame.edgePitch}}. Mönstret fördelas så att det går jämnt ut runt hela ramen.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} eller {{ui:pictureFrame.hangers.two}} skär nyckelhålsspår i baksidan av den övre listen. Sätt en spik eller skruv med huvud upp till 8 mm i väggen, stick in huvudet genom det runda hålet och låt ramen glida ner. Spåren öppnar sig mot byggplattan, så ramen skrivs fortfarande ut utan stöd.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} eller {{ui:pictureFrame.turnButtons.two}} sätter små vridspärrar på baksidan som håller bakstycket, så att det inte behöver limmas. De skrivs ut på plats med ramen, var och en i en egen ficka bredvid falsen. Lägg i glas, bild och bakstycke och vrid varje spärr ett kvarts varv så att den når över bakstycket; vrid tillbaka för att ta ut bilden.

Raden under inställningarna säger hur stora glas, passepartout och bakskiva får vara som mest, hur mycket av bilden som syns och hur djup falsen är. Där falsen behöver mer plats än listen har byggs listen högre eller bredare, och det står också på raden.

En ram som är större än byggplattan: {{ui:pictureFrame.split}} under ramens inställningar öppnar {{ui:editor.tool.split}} med {{ui:split.modeFit}}, som skär den i delar som får plats på plattan och fogas ihop med kopplingar. Raden ovanför knappen säger om ramen får plats hel eller i hur många delar den skärs. En tavelram med slät ytterkant är en exakt kropp: den tar avrundningar, fasningar och hål och följer med i STEP-exporten. Ramar med mönstrad ytterkant förblir ett nät som fortfarande går att gruppera, skära och exportera som STL eller 3MF.

Med en upphängning mitt på den övre listen flyttar snittet sig en bit vid sidan av nyckelhålsspåret där bädden har plats, så båda bitarna får sina kopplingar och spåret förblir helt.

## En litofani

{{ui:shape.lithophane}} gör om ett foto till en tunn platta vars tjocklek följer bilden: håll den mot ljuset så framträder fotot. Du hittar den i biblioteket under {{ui:library.section.decorative}}. Den står upprätt, så som den skrivs ut, och visar en exempelbild tills du väljer ett eget foto.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} öppnar en JPG-, PNG- eller WebP-fil; du kan också släppa den på bilden. Bilden visar hur utskriften ser ut med ljuset tänt, beräknat utifrån tjocklekarna, så att du kan bedöma den innan du skriver ut. Under den finns {{ui:lithophane.turn}}, {{ui:lithophane.mirror}} och {{ui:lithophane.invert}}, och sedan {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}} och {{ui:lithophane.sharpness}}. Om fotot är beskuret drar du i bilden för att välja vilken del som visas. Fotot finns kvar i designen, i gråskala och med högst 1024 punkter på den längre sidan, så att du kan ändra allt senare.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}} passar för ett ställ, ett fönster eller en tavelram. {{ui:lithophane.form.curved}} står den av sig själv; {{ui:lithophane.angle}} bestämmer hur långt runt den går. {{ui:lithophane.form.lamp}} går hela vägen runt, och {{ui:lithophane.form.lantern}} har fyra sidor med rundade hörn. En lampa visar fotot flera gånger, enligt inställningen under {{ui:lithophane.count}}. {{ui:lithophane.seam}} skiljer dem åt; vid 0 övergår de i varandra. {{ui:lithophane.taper}} gör lampan smalare eller bredare upptill.
- **{{ui:lithophane.format}}:** så länge hela fotot visas följer bredd och höjd varandra. I listan finns de vanliga fotostorlekarna, som passar i en {{ui:shape.pictureFrame}} för den storleken. Vid andra proportioner beskärs fotot: {{ui:lithophane.wholePhoto}} visar hela igen, och {{ui:lithophane.fit.whole}} på fotokortet behåller storleken och gör kanten bredare i stället.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}} är vitt i fotot, {{ui:lithophane.thickest}} är svart. Med {{ui:lithophane.tone.light}} väljer layerling tjocklekarna så att den belysta bilden liknar fotot. {{ui:lithophane.translucency}} säger hur mycket ljus ditt filament släpper igenom: om mellantonerna i utskriften blir mörkare än i förhandsgranskningen sänker du värdet lite.
- **{{ui:lithophane.glow}}** visar litofanin belyst även i 3D-vyn. Stäng av det för att se reliefen.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}} och {{ui:lithophane.addFrame}} lägger en passande del bredvid, klar att skriva ut. En platt litofani får ett {{ui:shape.lithophaneStand}} med ett spår som lutar lite bakåt; en lampa får en sockel med ett spår för väggen och en fördjupning för ett LED-värmeljus. Under {{ui:lithophaneStand.light}} kan du välja en E27- eller E14-lamphållare i stället; då är sockeln ihålig, med en utgång för kabeln baktill, och skrivs ut upp och ner. Tavelramen håller plattan med vridspärrar, utan glas och bakstycke.

**Utskrift:** skriv ut en litofani stående, inte liggande: bara då blir tonerna fina och inte trappstegsformade. Använd vitt filament, 100 % fyllning och lager på 0,12 mm eller tunnare, skriv ut långsamt och lägg till en brim. Använd bara LED-ljus i en lampa: ett stearinljus eller en het glödlampa smälter plasten.

Fotots yta är ett nät av många små trianglar; {{ui:lithophane.detail}} bestämmer hur fint det är. Du kan gruppera litofanin, skära i den och exportera den som STL eller 3MF. Stället och tavelramen är exakta kroppar för kantverktygen och STEP.

En {{ui:prop.vaseLamp}} kan också få foton i sin egen vägg, oavsett skärmform; avsnittet om {{ui:shape.vase}} berättar hur.

## Husdelar för modellhus

Dörrar, fönster, butiksfasader, takkupor, skorstenar, vattenkastare och skyltar för ett modellhus eller en modelljärnväg: biblioteket har dem under {{ui:library.section.architecture}}, en ruta för varje stil. En ruta lägger in en del i sin stil; i delens kort väljer du vilken som helst av de 62 delarna under {{ui:archPart.model}}, avgränsat med {{ui:archPart.style}} eller med ett ord i {{ui:archPart.search}}. Delen byggs av sina inställningar, så allt kan ändras när som helst:

![En byggdel till ett modellhus, ett justerbart bågfönster, med delsökning, stil, dellista och knappen för utskärningen i kortet.](shot:arch-part)

- {{ui:archPart.width}} och {{ui:archPart.height}} bygger delen på nytt i den storleken, så valv och tegel behåller sin form. Att dra i handtagen sträcker den bara.
- {{ui:archPart.scale}} bestämmer modelljärnvägsskalan som delen byggs i: O, H0, TT, N eller {{ui:archPart.scaleOwn}} för vilken annan som helst, till exempel 1:100. Katalogen är ritad i O (1:45); i en annan skala blir {{ui:archPart.width}}, {{ui:archPart.height}} och {{ui:archPart.relief}} mindre eller större tillsammans, och nästa del du tar från biblioteket börjar i samma skala. Med {{ui:inspector.keepProportions}} påslaget tar en ny {{ui:archPart.width}} med sig {{ui:archPart.height}} och {{ui:archPart.relief}}, och tvärtom; [[Skift]]+[[Enter]] i fältet gör samma sak för en enda ändring.
- Raderna under visar vad den här delen har: {{ui:archPart.relief}}, dess indelning (spröjsar, speglar, brädor), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} för en takkupa, {{ui:archPart.text}} för en skylt, {{ui:archPart.hollow}} med {{ui:archPart.smokeDia}} för en rökgenerator, och {{ui:archPart.openPanes}} för att sätta in klar plastfilm bakifrån.
- {{ui:archPart.bevel}}: fönsterbänkar och lister är sneda undertill, så delen skrivs ut utan stöd.
- {{ui:archPart.barWidth}} (fönster och dörrar med spröjs): hur breda spröjsen är. Utan eget värde följer de storleken och blir tunna på ett litet fönster. För ett 0,4 mm munstycke ställer du in 0,8 till 1 mm, så går de att skriva ut även på ett fönster på 12 × 8 mm. Gör fönstret mindre med {{ui:archPart.width}} och {{ui:archPart.height}}: att dra i ramen sträcker även spröjsen.
- {{ui:archPart.textBothSides}} (hängskyltar): texten står på båda sidor av skylten och kan läsas från båda hållen längs gatan. Skylten skrivs fortfarande ut platt på sidan utan stöd.

Siffran i rutans hörn visar hur många delar stilen har; håll pekaren över rutan för att se den bredvid de 62 totalt.

För en tegelmur med nischer, till exempel en stödmur på en modelljärnväg, har {{ui:archPart.cat.klinker_stadthaus}} två delar utan fönster:

- **Brick Arch (Rowlock)**: en båge av tegel på högkant, med en till tre ringar under **Brick Rings**. {{ui:archPart.width}} är nischens bredd och {{ui:archPart.height}} hur högt öppningen stiger över dess övre hörn, som bågen vilar på; ringarna går runt om. Halva bredden ger en rundbåge, mindre en flat segmentbåge, mer en spetsbåge. {{ui:archPart.addCutout}} sätter nischens välvda topp på sin plats som ett hål, lika djupt som {{ui:archPart.wall}}: gruppera det med muren så får nischen sin rundade topp.
- **Brick Capping Course**: täckningen ovanpå en mur; den hamnar där med [[C]]. **Length** löper längs muren, {{ui:archPart.height}} är murens tjocklek och {{ui:archPart.relief}} höjden på ett skift. **Brick Courses** anger hur många skift det är: vart och ett är förskjutet en halv sten, och det översta står på högkant.

En ny del ligger på rygg, på sidan som limmas fast: så skrivs den också ut bäst. För den över en vägg så landar den upprätt på väggen, precis som varje ny form landar på ytan under pekaren; en del du redan har flyttar du dit med [[C]]. En takkupa landar på samma sätt på ett lutande tak. En hängande skylt och en skorsten erbjuder också {{ui:archPart.posePrint}} under {{ui:archPart.pose}}.

Placera delarna först och ge sedan väggen dess ytmönster: tegel, sten, brädor och korsvirke slutar rent runt varje del på väggen, med {{ui:archPart.clearance}} till, och delen sitter på en slät bädd. {{ui:archPart.smoothTexture}} stänger av det för en del. Flyttar du en del senare, gör mönstret på nytt.

{{ui:archPart.addCutout}} sätter öppningen som hör hemma bakom delen på sin plats där, som ett hål: öppningarna bakom rutorna för en lampa, öppningen under en takkupa, rökkanalen i en ihålig skorsten genom taket. {{ui:archPart.wall}} anger hur djupt det når. Gruppera det med väggen eller taket så går det igenom.

{{ui:inspector.separateParts}} delar upp en byggdel i sina bitar, en kropp per färg: karm, dörrblad, speglar, glas, skylt och bokstäver. Varje bit stannar där den var, i färgen på det den är, så att du kan måla den, ge den en egen textur, sätta ett gångjärn på en dörr eller skriva ut glas och bokstäver i ett annat filament. Bitarna överlappar fortfarande där de satt ihop, så tillsammans blir de delen igen. En uppdelad del förlorar sina inställningar: ställ in storleken först.

### Steg för steg: en tegelvägg med ett fönster

1. Lägg in en {{ui:shape.box}} som vägg och ge den till exempel 100 × 4 × 70 mm.
2. Öppna {{ui:library.section.architecture}} i biblioteket och dra ett fönster till väggens framsida. Det står upprätt på väggen, med ryggen mot den.
3. I fönstrets kort väljer du en annan del under {{ui:archPart.model}} om du vill, och ställer in {{ui:archPart.width}} och {{ui:archPart.height}}.
4. För en lampa inne i huset ställer du {{ui:archPart.wall}} på väggens tjocklek (här 4 mm) och klickar på {{ui:archPart.addCutout}}. Markera väggen och urtaget och klicka på {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): nu har väggen öppningen bakom rutorna.
5. Markera väggen, öppna {{ui:inspector.surfaceTexture}} och välj {{ui:surfaceTexture.bricks}}. Teglet slutar runt fönstret, och fönstret behåller en slät bädd att limmas fast på.
6. Skriv ut fönstret på rygg, så som en ny del ligger, och limma fast det på sin bädd. Eller skriv ut det tillsammans med väggen, som då ligger på rygg: de sneda fönsterbänkarna behöver inget stöd.

### Ett hustak

{{ui:shape.houseRoof}} är ett färdigt tak till ett modellhus. Du hittar det under {{ui:library.section.architecture}}. Det ligger på sin platta undersida, skrivs alltså ut utan stöd, och ställs ovanpå väggarna. {{ui:houseRoof.type}} har {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (en pyramid över ett kvadratiskt hus), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} och {{ui:houseRoof.type.mansard}} med en brant nedre del, och {{ui:houseRoof.type.shed}}.

![De sex taktyperna sida vid sida.](shot:house-roofs)

Skriv in husets storlek, mätt utanpå väggarna, i {{ui:houseRoof.length}} och {{ui:houseRoof.width}}: {{ui:houseRoof.overhang}} läggs till runt om, och {{ui:houseRoof.pitch}} bestämmer höjden. Du kan också ändra storleken med handtagen, då följer lutningen med.

Taket är massivt. För ett ljus inuti använder du {{ui:editor.tool.hollow}} med öppen undersida. {{ui:inspector.surfaceTexture}} med {{ui:surfaceTexture.roof}} täcker det med spån eller tegel, och takkupor och skorstenar landar på dess lutningar.

### En fönsterram

{{ui:shape.windowFrame}} är en platt ram med lika stora öppningar, mätt på millimetern: ett kontorsfönster i skala N, en rad fabriksfönster, ett fönster med spröjs. Du hittar den under {{ui:library.section.architecture}}. {{ui:prop.width}} och {{ui:windowFrame.windowHeight}} är fönstrets yttermått, {{ui:windowFrame.depth}} dess tjocklek. Den ligger på rygg, så som den skrivs ut.

- {{ui:windowFrame.columns}} och {{ui:windowFrame.rows}}: 3 och 1 är tre öppningar bredvid varandra, 1 och 3 tre öppningar över varandra, 2 och 3 ett fönster med sex rutor.
- {{ui:windowFrame.border}} är bredden runt öppningarna, {{ui:windowFrame.divider}} bredden på spröjsen mellan dem.

Öppningarna delar på det som blir över och är lika stora. Raden under {{ui:windowFrame.divider}} anger ljusmåttet för varje öppning. Finns det ingen plats säger den hur många öppningar som får plats, och ramen förblir stängd tills de får plats. Den varnar också när en kant eller spröjs är tunnare än 0,4 mm, en linje från ett vanligt munstycke. Kant och spröjs behåller sin bredd när du ändrar storleken senare, inskrivet eller med handtagen.

Exempel: 18 × 8 mm med 3 öppningar bredvid varandra, 1 mm kant och 0,8 mm spröjs ger öppningar på 4,8 × 6 mm.

### En stege med ryggskydd

{{ui:shape.cagedLadder}} är en fast stege med ryggskydd för modellsilor, tankar och industribyggnader, byggd av sina mått i millimeter. Du hittar den under {{ui:library.section.architecture}}. Den står upprätt med väggen bakom sig och blir en enda sammanhängande kropp. {{ui:cagedLadder.height}} är stegens höjd: en högre stege får fler stegpinnar, och om även {{ui:cagedLadder.cageEnd}} höjs får ryggskyddet fler bågar. {{ui:cagedLadder.cage}} slår på eller av ryggskyddet; bågarna sitter i båda ändarna och jämnt mellan dem.

Raden under {{ui:cagedLadder.firstRung}} anger den fria bredden, antalet stegpinnar och bågar och djupet från väggen, och varnar när något inte får plats eller är tunnare än 0,4 mm.

Exempel: 45 mm hög, 4,8 mm bred, vangar och stegpinnar 0,65 mm, en stegpinne var 3:e mm från 3 mm ger 14 stegpinnar och 3,5 mm fritt; ett ryggskydd från 15 till 42 mm med bågar högst 9 mm isär har bågar vid 15, 24, 33 och 42 mm.

### En entrétrappa

{{ui:shape.entryStairs}} är en kort trappa med vilplan framför en upphöjd dörr i en modellbyggnad, byggd utifrån sina mått i millimeter. Du hittar den under {{ui:library.section.architecture}}. Den står med väggen bakom sig och blir en enda sammanhängande kropp, en egen del att skriva ut och limma framför dörren. {{ui:entryStairs.rise}} är vilplanets höjd, dörrens tröskel: fler {{ui:entryStairs.risers}} gör varje steg lägre och trappan längre, vilplanet stannar där det är.

{{ui:entryStairs.style}} är massiv betong (slutna steg) eller öppet trä (plankor mellan två vangstycken). {{ui:entryStairs.railing}} sätter stolpar och en ledstång till vänster, höger eller på båda sidor, sett när man går uppför, med en stolpe vid varje steg. Raden under {{ui:entryStairs.landing}} anger varje stegs höjd, bredden totalt och hur långt trappan når ut från väggen.

Exempel (skala N): 3,6 mm till tröskeln i 3 sättsteg, 6,5 mm fri bredd, steg på 1,3 mm och ett vilplan på 4 mm ger tre sättsteg på 1,2 mm och 6,6 mm från väggen; med 4 sättsteg stannar vilplanet på 3,6 mm.

### En plattform med gallerdurk

{{ui:shape.gratingPlatform}} är ett podium eller en gångbrygga för modeller av industribyggnader, med en gallerdurk av stål som golv och räcken runt om. Den passar bra ihop med stegen med ryggskydd och entrétrappan. Du hittar den under {{ui:library.section.architecture}}. Den ligger platt som den skrivs ut och blir en enda sammanhängande kropp. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} och {{ui:gratingPlatform.frame}} bestämmer golvet; gallret fyller själv fältet innanför ramen.

![Tre delar till modelljärnvägen: stegen med ryggskydd, entrétrappan och plattformen med gallerdurk och räcken.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} är en relief på en platta (stavarna står på ett massivt underlag, {{ui:gratingPlatform.reliefDepth}} djupt, för mycket små skalor) eller öppet (riktiga öppningar mellan stavarna, allt fäst i ramen). När du byter mellan dem behålls grundytan, ovansidan och räckena. Bärstavarna fördelas jämnt, så varje mellanrum är minst {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} vrider mönstret 90°. Raden under {{ui:gratingPlatform.minimum}} anger antalet stavar, deras verkliga mellanrum och tvärstavarnas avstånd, och varnar när ett öppet gallers stavar eller mellanrum, eller räcket, är tunnare än utskriftsminimum.

Varje kant har sin egen brytare för räcket. {{ui:gratingPlatform.postSpacing}} är det största avståndet mellan stolparna; {{ui:gratingPlatform.midrail}} och {{ui:gratingPlatform.toePlate}} lägger till en stång på halva höjden och en list nedtill. {{ui:gratingPlatform.opening}} lämnar ett glapp i en kants räcke för en stege eller trappa, med en stolpe på var sida; {{ui:gratingPlatform.openingOffset}} räknas från vänstra änden av den främre och bakre kanten och från bakre änden av vänster och höger kant.

Exempel (skala N): 12 × 8 mm med en ram på 0,8 mm, räcken på alla fyra kanterna och en öppning på 4 mm, 2 mm från hörnet på vänster kant, alltså mitt på den korta kanten. Bärstavar på 0,3 mm med minst 0,5 mm mellanrum ger 7 stavar med 0,54 mm mellanrum, och tvärstavar högst 1,5 mm isär ger 6 stycken, 1,49 mm isär.

### En fackverksmast

{{ui:shape.latticeTower}} ger dig delarna till en antennmast för ett modellandskap. Du hittar den under {{ui:library.section.architecture}}. Under {{ui:latticeTower.part}} väljer du {{ui:latticeTower.section}}, {{ui:latticeTower.top}} med en hylsa för antennens rör, {{ui:latticeTower.basePlate}} eller {{ui:latticeTower.topPlate}}. På riktiga master står benen ofta 30 cm från varandra: i skala 1:10 är det 30 mm under {{ui:latticeTower.face}}.

![En sammansatt antennmast av bottenplatta, sektion och topp bredvid enskilda delar på byggplattan, med fackverksmastens inställningar till höger.](shot:lattice-tower)

Delar med samma värden för {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} och tappar passar på varandra. Tapparna på den ena delens ben går in i hålen under nästa. Skriv ut en bottenplatta, så många sektioner du vill och en topp, och sätt ihop dem. 0 under {{ui:latticeTower.pin}} utelämnar tappar och hål.

För en modelljärnväg väljer du först {{ui:archPart.scale}}: alla mastens mått följer med, bara {{ui:latticeTower.play}} och {{ui:latticeTower.bolt}} blir kvar. Skriv sedan måttet du vill ha som det verkliga måttet delat med skalan, till exempel `50ft/160` i N. I små skalor skulle stängerna bli för tunna att skriva ut, därför går {{ui:latticeTower.minRod}} då till 0,8 mm. Masten blir lite kraftigare än förebilden, och i benen finns ingen plats för tappar.

{{ui:latticeTower.bracing}} bestämmer hur benen är förbundna. Facken är jämnt fördelade och inget är högre än {{ui:latticeTower.bay}}. Ett stort värde för {{ui:latticeTower.end}} lämnar benen fria i båda ändar, till exempel för ett fundament.

För att sätta ihop delarna i designen justerar du dem efter mitten och lyfter varje del tills dess fot står ovanpå benen under den. Då står tapparna i hålen.

## Rörklämma

{{ui:shape.pipeClamp}} omsluter ett rör eller en stång och dras åt med skruv och mutter. Du hittar den under {{ui:library.section.connections}}. Den ligger platt som den skrivs ut, med röret lodrätt och skruven vågrätt.

![En rörklämma i ett stycke, med fickan för muttern i ena fästörat.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} växlar mellan {{ui:pipeClamp.onePiece}} och {{ui:pipeClamp.twoHalves}} (två motsatta springor och två skruvar). {{ui:pipeClamp.strap}} bygger en halvring med två platta väggöron, genomgående hål och valfri försänkning för huvudet (utan mutterficka, endast ett rör). Slå på {{ui:pipeClamp.singleEar}} för en enhålsklammer med öra på bara ena sidan. Med {{ui:pipeClamp.slots}} (bara för ett rör) skärs smala spår i hålet över hela bredden, så att ringen böjer sig i stället för att belastas när du trär den över ett stort rör; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} och {{ui:pipeClamp.slotDepth}} styr dem, och ytterväggen behåller alltid minst 1,2 mm. {{ui:pipeClamp.pClip}} bygger ett tunt band nästan helt runt kabel eller rör med två rundade flikar ovanpå varandra på samma sida, åtskilda av {{ui:pipeClamp.gap}}; en väggskruv går genom båda flikarna in i väggen (endast ett rör, ingen försänkning eller mutterficka).
- {{ui:pipeClamp.spacer}} (bara med {{ui:pipeClamp.strap}}) lägger till en separat platta som sitter mellan klammer och vägg, så att röret står ut från väggen med {{ui:pipeClamp.spacerThickness}}. Den har samma kontur och samma skruvhål som klammern och ligger bredvid, klar att skriva ut. Välj skruvar som är så mycket längre.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} och {{ui:pipeClamp.wall}} bestämmer ringen; {{ui:pipeClamp.widthAlongPipe}} är höjden.
- {{ui:pipeClamp.gap}} är spalten som skruven drar ihop, och {{ui:pipeClamp.screwSize}} väljer hål, försänkning och mutterficka från M3 till M8.
- {{ui:pipeClamp.earLength}} förlänger öronen utanför ringen så att brickor får plats (gäller inte {{ui:pipeClamp.pClip}}). Hålet stannar i mitten och örat blir aldrig kortare än skruven och fickorna kräver.
- {{ui:pipeClamp.sinkHead}} och {{ui:pipeClamp.nutPocket}} kan stängas av var för sig för ett vanligt hål på den sidan.
- {{ui:pipeClamp.diameter2}} över 0 sätter en andra ring med egen diameter bredvid den första, för två rör sida vid sida: i ett stycke har varje ring sin egen springa och skruv i änden, som två halvor går en springa genom båda ringarna och en skruv sitter i varje ände. {{ui:pipeClamp.screwRows}} sätter flera skruvar sida vid sida på en bred klammer; bredden växer med.

Raden under {{ui:pipeClamp.parts}} visar vilken skruv (ISO 4762) och mutter som passar, eller vilka väggskruvar som behövs för en väggklammer eller en P-klämma. {{ui:pipeClamp.widthAlongPipe}} stannar vid den minsta bredd som rymmer skruvhuvudet eller mutterfickan, angiven under fältet, så att kroppen förblir sluten.

## Nyckelhålsupphängning

{{ui:shape.keyhole}} är tavelramens nyckelhål som ett eget hål, så att vilken del som helst kan hänga på en spik eller skruv i väggen. Du hittar det under {{ui:library.section.holes}}. Det är öppet nertill: sätt det i baksidan av en del som ligger på byggplattan, med undersidan mot plattan. Skruvhuvudet går genom det runda hålet, sedan glider delen ner tills huvudet hakar fast bakom kanten.

- {{ui:prop.keyholeHead}} är det runda hålet för huvudet; kammaren bakom kanten är lika bred. {{ui:prop.keyholeLength}} är hela nyckelhålet, från slutet av det runda hålet till slutet av spåret.
- {{ui:prop.keyholeShank}} är det smala spåret för skruvens skaft, {{ui:prop.keyholeLip}} kanten som huvudet hakar fast bakom, och {{ui:prop.keyholeDepth}} hur djup fickan är. Lämna minst 1,5 mm material ovanför.

Sett uppifrån pekar spåret bort från dig: vrid formen så att det pekar mot delens ovansida som den hänger. Kammarens platta tak är en kort brygga, som skrivs ut utan stöd.

![En nyckelhålsupphängning som hål, med huvudhål, spårlängd, skaftspår och läpp i egenskaperna.](shot:keyhole)

## Byggklossar

Under {{ui:library.section.bricks}} har biblioteket byggklossar som passar på knopparna på de klossar du redan har: plattor, klossar, släta plattor, basplattor, lutande klossar, runda klossar, koner, hörnplattor, valv och klossar med hål. Varje post är en startpunkt; i egenskaperna gör du vilken storlek som helst av den. Delarna byggs efter de mått som systemet använt i decennier: 8 mm från knopp till knopp, en platta 3,2 mm hög och en kloss tre plattor hög. Bara enkla delar görs, utan text på knopparna och utan märkesnamn.

![En byggkloss på 2 × 4 på en platta med knoppar och klossens inställningar: typ, vanlig storlek, längd och bredd i knoppar, höjd i plattor.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} Kugghjul och hjul snurrar på en egen kryssaxel genom sitt krysshål; ett kugghjul har 8 kuggar per knopp av sin storlek, så två kugghjul griper i varandra när avståndet mellan deras axlar är halva summan av deras storlekar: två på 3 knoppar vid 3 knoppar. Skriv ut kugghjul och hjul liggande. På ett kugghjul vrider {{ui:prop.boreRotation}} krysshålet i grader utan att flytta kuggarna, och knappen bredvid ställer in en halv kugges förskjutning med ett klick.

{{ui:library.section.bricksAdapter}}: tre delar som får en egen form att passa på klossar. {{ui:brick.type.studHoles}} och {{ui:brick.type.undersideHole}} är urtag: ställ dem i nivå med den plana undersidan av din form och gruppera båda. {{ui:brick.type.studHoles}} skär ett hål för varje knopp och passar varje plan undersida, även mellan sneda väggar. {{ui:brick.type.undersideHole}} skär ut hela hålrummet i en platta på en gång och lämnar rören; {{ui:brick.plates}} bestämmer hur djupt. {{ui:brick.type.looseStuds}} är för en plan ovansida: sätt dem där, gruppera båda, och klossar kan klickas fast. {{ui:brick.play}} gäller för alla tre.

{{ui:brick.type.axleHole}}: en axel går lodrätt genom plattan där fyra knoppar möts. {{ui:brick.type.gutter}} har en ränna på längden i stället för knoppar, {{ui:brick.type.steps}} stiger bakåt en rad i taget. {{ui:brick.type.figure}} är en liten människa i ett stycke som står på två knoppar. {{ui:brick.plates}} gör den till ett barn eller en vuxen, och näsan visar vad som är framåt. {{ui:brick.type.movingFigure}} är samma människa i fyra delar: skriv ut dem som de ligger och tryck fast huvudet och armarna tills de klickar. Då går huvudet att vrida och armarna att svänga. {{ui:brick.play}} gör lederna lösare eller stramare.
Passar på knopparna på de byggklossar du redan har.

- {{ui:brick.type}} byter typ av del. En platta, en kloss, en slät platta och en basplatta är alla {{ui:brick.type.block}}: de skiljer sig bara i höjd, knoppar och undersida.
- {{ui:brick.commonSize}} väljer genast en vanlig storlek. {{ui:brick.length}} och {{ui:brick.width}} räknar knoppar, {{ui:brick.plates}} räknar plattor: 1 är en platta, 3 en kloss. Raden under anger storleken i mm och, för en lutande kloss, dess vinkel.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} ger en slät platta, {{ui:brick.studs.center}} en förskjuten platta. {{ui:brick.hollow}} ger rören som greppar knopparna under; avstängt är undersidan massiv som på en basplatta.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} fördubblar allt, {{ui:brick.scale.mini}} halverar det. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} anpassar passningen till din skrivare: skriv först ut en 2 × 2-kloss och prova den på klossar du har. För trång: höj med 0,05; för lös: sänk. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} Värdet ställer du in under {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} Vid normal storlek är 1,2 mm vanligt, och från 1,5 mm rör väggarna vid knopparna under. Prova på en kloss först: tjockare väggar gör klossar svårare att dra isär. {{ui:brick.playForAll}} för även väggtjockleken vidare.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

Ramen följer inställningarna. Utom vid fri storlek tar det att dra i ramen eller skriva in en storlek närmaste hela knoppar och plattor, så delen sträcks aldrig och passar fortfarande på andra klossar. Skriv ut klossar med knopparna uppåt och utan stöd.

## Pil

{{ui:shape.arrow}} är en platt pil som visar en riktning, till exempel åt vilket håll ett vred går. Lägg den på en yta och gör den upphöjd eller försänkt som vilken form som helst.

![En rak och en böjd pil. Den böjda är markerad och dess inställningar står till höger.](shot:arrow-shape)

- En rak pil pekar längs sin längd; {{ui:prop.arrowHeadWidth}} är bredden. En böjd pil går medurs runt en cirkel: {{ui:prop.diameter}} är spetsens ytterkant, {{ui:prop.arrowAngle}} hur långt den går runt.
- {{ui:prop.arrowShaft}} och {{ui:prop.arrowHead}} bestämmer formen, {{ui:prop.arrowDouble}} lägger till en spets till och {{ui:prop.arrowReverse}} vänder riktningen på en böjd pil.

## Ägg

{{ui:shape.egg}} under {{ui:library.section.basic}} är från början ett massivt ägg. Under {{ui:prop.eggParts}} väljer du i stället två ihåliga halvor, till exempel att gömma godis i till påsk, eller en taggig spricka.

- {{ui:prop.width}} och {{ui:prop.height}} är alltid det slutna äggets mått; två delar bredvid varandra tar mer plats. {{ui:prop.eggWidest}} bestämmer hur högt över botten ägget är bredast. {{ui:prop.eggBase}} får det att stå stadigt; utan den nuddar ett ägg i ett stycke knappt byggplattan. {{ui:prop.eggHole}} är ett hål för ett snöre genom spetsen, i ett ägg i ett stycke rakt igenom till botten.
- Ägget delas i två halvor vid den bredaste punkten. {{ui:eggParts.screw}}: en gänga håller ihop dem ({{ui:prop.pitch}} bestämmer hur grov den är). {{ui:eggParts.slip}}: friktion håller dem. {{ui:eggParts.click}}: en vulst snäpper in i ett spår. Ett sådant ägg är minst 20 mm brett och 30 mm högt; ett mindre förstoras till den storleken.
- {{ui:eggParts.hinge}}: ägget öppnas och stängs som en ask. Skriv ut båda halvorna som de står, sätt ihop dem och skjut en bit 1,75 mm filament genom gångjärnet som sprint; raden under {{ui:prop.eggParts}} säger hur lång. Framtill snäpper en vulst fast ({{ui:prop.eggBead}} bestämmer hur hårt), och den lilla fliken ovanför öppnar ägget. Halsen har en fast längd här.
- {{ui:prop.eggNeck}} är hur långt den nedre halvan når in i den övre; en längre hals håller bättre. {{ui:prop.bearingClearance}} är utrymmet mellan dem på varje sida: mer om halvorna sitter för hårt, mindre om de sitter för löst. I ett nytt ägg utgår det från din skrivares spel när du har mätt det med passningstestet (i kapitlet om utskrift), annars från 0,2 mm. Halvor som skjuts ihop utgår från hälften, eftersom bara friktionen håller dem. När de snäpper ihop är det {{ui:prop.eggBead}} och inte spelet som avgör hur hårt de stänger: mindre om de inte snäpper ihop, mer om de går isär för lätt.
- {{ui:eggParts.crack}}: ett spår löper i sicksack runt ägget; {{ui:prop.eggCrackWidth}} och {{ui:prop.eggCrackDepth}} bestämmer det. {{ui:eggParts.broken}}: två ihåliga skal vars taggiga kanter passar i varandra, utan en fog som håller dem. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} och {{ui:prop.eggCrackAt}} formar sprickan i båda fallen.
- Ägget ritas med så många sidor som storleken kräver. Stäng av {{ui:prop.sidesFollowSize}} för att själv ställa in {{ui:prop.sides}}, från 32 till 512 i steg om fyra; värdet gäller runt om och nerifrån och upp. Halvor som går in i varandra blir aldrig grövre än storleken kräver, så att utrymmet mellan dem finns kvar. Den exakta kroppen är alltid rund.

Halvor och skal står bredvid varandra, klara att skriva ut; {{ui:inspector.separateParts}} gör två objekt av dem. De är redan ihåliga, och {{ui:prop.bentTubeWall}} bestämmer hur tjocka de är. I alla sina former är ägget en exakt kropp, och STEP-exporten skriver det så. Ett ägg i ett stycke gröper du ur med {{ui:editor.tool.hollow}}; har det en spricka och väggarna växer {{ui:shell.direction.inward}} blir det då ett nät av trianglar. {{ui:prop.eggPointedCeiling}} är på som standard så att insidan smalnar av till en spets och de runda ändarna skrivs ut utan stöd; stäng av den för en rund hålighet som utsidan. Ett lågt, brett ägg har inte plats för ett så brant tak och kan ändå behöva stöd, liksom ett ägg från en tidigare version.

![Längst fram ett ägg i två halvor som skruvas ihop, bakom det ett ägg i ett stycke med en taggig spricka, bredvid dem inställningarna med bredd, höjd, delar och bredaste punkt.](shot:egg)

På ihåliga halvor och knäckta skal skär {{ui:shell.openWall}} genomgående Voronoiceller genom båda delarna samtidigt som fogringen, fästet, gångjärnslederna, fliken, en platt botten och snörhålet förblir hela. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} och {{ui:shell.openWallShuffle}} styr mönstret; {{ui:shell.openWallSupportFree}} är på från start och spetsar cellerna uppåt i utskriftsläget så att cellerna går att skriva ut utan stöd. När {{ui:shell.openWall}} slås på stängs {{ui:prop.eggPointedCeiling}} av för jämn väggtjocklek ända ut i spetsarna (du kan slå på det igen när du vill; då skrivs även insidan nära spetsarna ut utan stöd).

![Ett gångjärnsägg med öppen Voronoivägg, båda halvorna bredvid varandra klara att skriva ut, intill inställningarna.](shot:egg-open-wall)

## Profilstång

{{ui:shape.profileBar}} under {{ui:library.section.basic}} är en rak stång med tvärsnittet av en konstruktionsprofil, för ramar, skenor och förstyvningar. {{ui:prop.profileBarType}} väljer tvärsnittet: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} eller {{ui:profileBar.insert}}.

- {{ui:prop.width}} och {{ui:prop.height}} är tvärsnittets yttermått, {{ui:prop.length}} är stångens längd. {{ui:prop.profileBarWeb}} är tjockleken på den stående delen, {{ui:prop.profileBarFlange}} tjockleken på plattorna tvärs över, och {{ui:prop.profileBarRadius}} rundar hörnen mellan dem. En I-balk som är lika bred som hög är en H-balk. I U-profilen är livet botten och flänsarna de två sidorna.
- {{ui:profileBar.c}}: som {{ui:profileBar.u}}, men de två sidorna slutar i korta läppar som vänder inåt igen, som i plåtbyggnader. {{ui:prop.profileBarLipLength}} är hur långt en läpp når in, mätt från utsidan; läpparna är lika tjocka som sidorna ({{ui:prop.profileBarFlange}}). Profilen står på sina läppar, så bara ovansidan skrivs ut som brygga.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} har DIN-skenan på 35 mm, 7,5 eller 15 mm hög. Den ligger på sina två flänsar, och {{ui:prop.profileBarHat}} är yttermåttet på den upphöjda delen. Håll {{ui:prop.profileBarFlange}} nära originalet så att clips fortfarande passar, och gör {{ui:prop.profileBarWeb}} större om skenan ska bära något: plast böjs före stål.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} har 20, 30 och 40 mm med ett spår på varje sida. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} och {{ui:prop.profileBarBore}} går att ändra. Spåren skiljer sig mellan tillverkare, så mät dina muttrar först. 20 × 40 mm har två spår på varje långsida och ett på varje kortsida.
- {{ui:profileBar.insert}}: skjuts in från änden i spåret på profilen {{ui:profileBar.slotted}} och stänger det i nivå med utsidan. {{ui:prop.profileBarSize}} anger vilken profil den passar, och {{ui:prop.snapFitClearance}} är mellanrummet på varje sida. Den ligger på sin breda sida och skrivs därför ut utan stöd. För andra spår ändrar du bredden, höjden och de två tjocklekarna.
- {{ui:prop.profileBarFill}} i inställningarna för en {{ui:profileBar.slotted}} lägger en massiv stav bredvid som fyller ett spår ända till botten. Den följer profilens storlek och längd, och {{ui:prop.profileBarFillPlay}} är mellanrummet på varje sida. Den skjuts in från änden och skrivs ut utan stöd. Tar du bort profilen blir fyllningen kvar, så den kan skrivas ut ensam; kopiera den till fler spår.
- {{ui:prop.profileBarSnap}} är ett lock som snäpper in i spåret utifrån: de två benen hakar i bakom läpparna på båda sidor. {{ui:prop.profileBarSnapGrip}} är hur långt de når bakom varje läpp. Tryck in den från ena änden till den andra; ta ut den genom att skjuta in en liten skruvmejsel mellan lock och läpp och lyfta. Den skrivs ut liggande på locket, utan stöd, och kan kapas till valfri längd.
- Ska en stång glida i en annan del kopierar du den, gör kopian till ett hål och grupperar den med delen. {{ui:prop.profileBarClearance}} gör hålets tvärsnitt större på varje sida; längden är oförändrad, så låt hålet sticka ut lite ur delen i ändarna.

Varje profil är en exakt kropp: du kan runda och fasa dess kanter, och STEP-exporten skriver den så.

![De nio profilerna sida vid sida: I, T, U, C, Z och L, DIN-skenan, spårprofilen och spårlisten.](shot:profile-bar)

![En spårprofil med sina två fyllningar bredvid: den massiva och täcklisten som snäpper in.](shot:profile-bar-fillers)

## Korrugerad plåt

{{ui:shape.corrugatedSheet}} under {{ui:library.section.architecture}} är till för tak och väggar på modellhus, hallar och skjul. {{ui:prop.corrugatedType}} väljer tvärsnittet: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} eller {{ui:corrugated.seam}}.

- {{ui:prop.width}} och {{ui:prop.height}} är tvärsnittets yttermått, {{ui:prop.length}} går längs vågorna. {{ui:prop.corrugatedThickness}} är själva plåtens tjocklek.
- {{ui:prop.corrugatedPitch}} är avståndet från en vågtopp till nästa. Det ryms alltid ett helt antal över bredden, så plåten byggs med det närmaste avstånd som passar; raden under inställningen visar det. Båda kanterna slutar plant: lägg två plåtar bredvid varandra så fortsätter mönstret.
- {{ui:corrugated.rPanel}} och {{ui:corrugated.agPanel}} är de två plåtar som de flesta metallbyggnader i Nordamerika är klädda med. Båda börjar med den riktiga plåtens proportioner: ett avstånd på 9,6 gånger höjden för R-panelen (12 till 1 1/4 tum) och 12 gånger för Ag-panelen (9 till 3/4 tum). Gör plåten ett helt antal avstånd bred, så stämmer de exakt.
- Små vågor går att skriva ut liggande. Ställ en plåt med stora vågor på änden, annars behöver vågtopparna stöd.

Plåten är en exakt kropp: du kan skära hål i den och runda dess kanter, och STEP-exporten skriver den som en sådan.

![De sex plåtarna bredvid varandra: våg, trapetsplåt, ribbplåt, R-panel, Ag-panel och stående fals.](shot:corrugated-sheet)

## Ädelsten

{{ui:shape.gemstone}} under {{ui:library.section.basic}} skapar ädelstenar för smycken och dekoration. {{ui:prop.gemCut}} väljer mellan sex slipningar: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} eller slät {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} ställer bredden på den plana toppen som andel av bredden, {{ui:prop.gemGirdle}} tjockleken på den lodräta kanten i millimeter och {{ui:prop.gemCrown}} kronandelen på en hel spetsig sten.
- {{ui:prop.gemFlatBack}} är på som standard för limning och utskrift utan stöd. Stäng av för hel spetsig sten, som skrivs ut med stöd eller upp och ner på taffeln.
- För en passande infattning: duplicera stenen, gör den något större, gör den till ett hål och gruppera med underlaget.

Varje slipning är en exakt kropp där kanter kan avrundas och STEP-exporten fungerar rent.

![De sex slipningarna bredvid varandra.](shot:gemstone)

## Formbar cylinder

{{ui:shape.shapedCylinder}} under {{ui:library.section.basic}} är en cylinder vars ovan- och undersida kan välva sig ut eller in, var för sig. Sedd uppifrån kan den också vara en oval, ett D eller en böna.

- {{ui:prop.shapedEdge}} är väggens höjd. Den är kvar medan {{ui:prop.shapedTop}} och {{ui:prop.shapedBottom}} flyttar mitten av de två sidorna. Du kan också dra i prickarna ovanför mitten.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} för en skål med jämn tjocklek, eller {{ui:shapedBottomMode.mirror}} för en lins.
- {{ui:prop.shapedTopRim}} och {{ui:prop.shapedBottomRim}} rundar av kanterna. {{ui:prop.shapedOpening}} gör den till en ring eller en hylsa, och {{ui:prop.shapedWall}} är lika runt om.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} och {{ui:prop.shapedFullness}} formar konturen: 100, 50 och 0 är den vanliga cirkeln eller ovalen.

Den är en exakt kropp: du kan gröpa ur den, använda den som hål och runda av dess kanter, och STEP-exporten skriver den som en sådan.

![Fyra formbara cylindrar: en kupol, en skål, en ring och en bönformad.](shot:shaped-cylinder)

## Kulbana

{{ui:shape.marbleTrack}} under {{ui:library.section.systems}} är en bandel till en kulbana. {{ui:marbleTrack.type}} är {{ui:marbleTrack.straight}} eller {{ui:marbleTrack.curve}}; en kurva på mer än 360° är en spiral. Skriv ut några delar och sätt ihop dem.

- {{ui:marbleTrack.slope}} är hur mycket banan faller, jämnt hela vägen: 6 % är 6 mm på 100 mm. Raden under fältet visar fallet från den ena änden till den andra. En spiral byggs så brant att kulan får plats under varvet ovanför.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} för kulor, {{ui:marbleTrack.flat}} för små bilar. För en bil skriver du in dess bredd i {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} och {{ui:marbleTrack.wall}} bestämmer tvärsnittet. Det står lodrätt i båda ändarna oavsett lutning, så alla delar med samma tre värden passar ihop, raka eller böjda, runda eller plana.
- {{ui:marbleTrack.pinHole}} är två hål i varje ände. Stick in korta bitar av 1,75 mm filament i dem för att fästa två bandelar i varandra; raden under inställningen anger hur djupa hålen är. Om din skrivare gör små hål för trånga gör du dem lite större.
- {{ui:marbleTrack.solid}} fyller utrymmet under banan så att den skrivs ut utan stöd. Det går att slå på upp till 350°; en spiral behöver stöd.

När du ändrar en inställning stannar den övre änden där den är. Ändra storleken med inställningarna: drar du i handtagen töjs banan, och då passar dess ändar inte längre ihop med de andra.

Vill du bygga en hel bana i editorn flyttar du nästa dels övre ände intill den nedre änden på den föregående, på samma höjd. Banan är en exakt kropp: du kan runda av dess kanter, och STEP-exporten skriver den som en sådan.

![Kulbanor: en rak med rund ränna, en med plan botten, en kurva och en spiral.](shot:marble-track)

## Panelskala

{{ui:shape.panelScale}} under {{ui:library.section.enclosure}} skapar skalstreck och upprätta siffror för vred och skjutreglage på frontpaneler för elektroniklådor. Kroppen består bara av streck, valfri båge och siffror utan bottenplatta (standard 0,6 mm hög): behåll den massiv för upphöjd eller flerfärgad utskrift på frontpanelen, eller växla till {{ui:inspector.hole}} för att försänka eller gravera den.

- **{{ui:panelScale.type.dial}}:** placerar streck längs en cirkelbåge runt vredet. Ställ in {{ui:panelScale.diameter}} (standard 24 mm) och {{ui:panelScale.angle}} (30° till 360°, glipa nedtill; vid 360° utelämnas det dubbla slutstrecket), och slå eventuellt på {{ui:panelScale.arc}} för att binda samman alla strecks inre ändar.
- **{{ui:panelScale.rotation}}:** (endast {{ui:panelScale.type.dial}}) vrider bågen medurs medan etiketterna förblir upprätta. När {{ui:panelScale.angle}} är 270° börjar den med 45° vid klockan 9 och slutar vid klockan 6.
- **{{ui:panelScale.type.linear}}:** lägger vågräta streck längs ett lodrätt spår med {{ui:panelScale.length}} (standard 60 mm), med {{ui:panelScale.numbers}} till vänster, till höger eller dolda.
- **Värden och streck:** ställ in {{ui:panelScale.from}} och {{ui:panelScale.to}} (även intervall som 0 till 11 eller -20 till 3), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} och {{ui:panelScale.textSize}}. Sifferavståndet beräknas från texthöjden och för täta streck eller siffror tunnas ut automatiskt så att inget överlappar.
- **{{ui:panelScale.labels}}:** skriv ord avgränsade med kommatecken i stället för siffror, till exempel AUX, CD, Radio, WWW för en ingångsväljare. Varje ord får ett huvudstreck, så värden och steg behövs inte; en tom plats mellan två kommatecken är ett streck utan ord. Töm fältet för att få tillbaka siffrorna. Fungerar i båda stilarna.
- **Panelutskärningar:** {{ui:panelScale.addShaftHole}} (standard 7 mm cylinder) eller {{ui:panelScale.addSliderSlot}} (kapsel i skalans längd, standard 2 mm bred) lägger till ett vanligt hål inriktat mot skalan som du grupperar med frontpanelen.

Det är en exakt CAD-kropp med plana streckytor, äkta cirkelbågar och typsnittets exakta kurvor för STEP-export och kantverktyg.
