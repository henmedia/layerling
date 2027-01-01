---
title: Vy och arbetsyta
summary: Förflytta sig i scenen, se rakt på och placera nya former på vilken yta du vill.
---

## Förflytta sig i vyn

Med musen:

| Det du gör | Det som händer |
| --- | --- |
| dra med höger musknapp | vrider vyn |
| klicka med höger musknapp | på en kropp: en meny med de vanligaste kommandona (duplicera, hål eller solid, gruppera, dölj, lås, ta bort med mera); på tom yta Klistra in och Markera alla |
| dra med mittenknappen | flyttar vyn i sid- och höjdled |
| rulla mushjulet | zoomar in och ut |
| håll ned [[Ctrl]] / [[Cmd]] och dra med vänster musknapp | flyttar också vyn (på en MacBook-styrplatta: håll [[Cmd]], tryck och dra); på Mac vrider Control i stället vyn, eftersom Control-klick motsvarar högerklick |
| dubbelklicka på tom arbetsyta eller bredvid plattan | flyttar vyn så att den punkten hamnar i mitten; vyn roterar sedan kring den |
| högerklicka, sedan {{ui:contextMenu.centreView}} | flyttar vyn så att punkten under pekaren, på en kropp eller på arbetsytan, hamnar i mitten; vyn vrids sedan runt den |

Det här är layerlings egna musknappar; med {{ui:workspace.mouseScheme}} i inställningarna byter du till samma sätt som i Fusion, SolidWorks eller din slicer (se nedan).

Hur snabbt mushjulet zoomar ställs in med {{ui:workspace.zoomSpeed}} i inställningarna under {{ui:workspace.controls}}: ett skjutreglage från 1 till 14, med 5 som startvärde. Det påverkar hjulet, styrplattan, två fingrar på en pekskärm och zoomning genom att dra; knapparna och tangenterna [[+]] och [[−]] zoomar alltid i samma små steg. Ett snäpp på ett mushjul zoomar lika mycket i alla webbläsare, medan en styrplatta zoomar efter hur långt du drar. {{ui:workspace.panSpeed}} nedanför styr hur snabbt vyn följer musen när du panorerar, från 1 till 9: vid 5 i mitten stannar punkten du tar tag i under muspekaren.

**Musknappar som i din slicer.** Om du är van vid Bambu Studio eller OrcaSlicer ställer du in {{ui:workspace.mouseScheme}} i inställningarna under {{ui:workspace.controls}} till {{ui:workspace.mouseSchemeSlicer}}. Då vrider vänsterdrag på tom yta vyn, höger musknapp flyttar vyn på samma sätt som mittenknappen, och Skift + vänsterdrag drar markeringsramen. Att dra i en kropp flyttar fortfarande kroppen, och ett kort högerklick öppnar fortfarande menyn. I en skiss flyttar högerknappen också vyn.

**Musknappar som i ditt CAD-program.** layerlings eget schema är det från Tinkercad och Onshape: höger knapp roterar vyn, mittenknappen panorerar den. Med {{ui:workspace.mouseSchemeFusion}} panorerar mittenknappen vyn, roterar den med Skift och zoomar med Ctrl och Skift. Med {{ui:workspace.mouseSchemeSolidWorks}} roterar mittenknappen vyn, panorerar den med Ctrl och zoomar med Skift. Dra uppåt för att komma närmare och nedåt för att komma längre bort. Höger knapp roterar vyn i båda, hjulet zoomar som alltid och vänster knapp markerar och flyttar. En skiss ligger platt, så där panorerar mittenknappen alltid.

**3D-mus.** En SpaceMouse eller annan 3D-mus vrider, flyttar och zoomar 3D-vyn: skjut reglaget framåt för att zooma in, skjut det åt sidorna för att panorera, luta framåt eller bakåt för att luta vyn och vrid för att rotera runt modellen. Vyn hålls alltid vågrät, så att luta reglaget åt vänster eller höger flyttar den inte. I inställningarna under {{ui:workspace.controls}} klickar du på {{ui:workspace.spaceMouseConnect}} och väljer enheten i webbläsarens fönster; den kommer ihåg valet så det behövs bara en gång. Detta fungerar i Chrome och Edge som når sådana enheter; Firefox och Safari kan inte. Om en riktning känns omvänd bockar du för den under knappen: sidled, höjdled, zoom, lutning eller vridning. Vissa 3D-möss hittar webbläsaren också som en spelkontroll; layerling tar då musen i bruk av sig själv så fort du rör på hatten, utan klick på {{ui:workspace.spaceMouseConnect}} efter en omstart. En mus som används som spelkontroll minns sina förbockade riktningar skilt från dem som gäller efter {{ui:workspace.spaceMouseConnect}}, eftersom vissa enheter går åt andra hållet där; en rad under rutorna säger när musen läses på det sättet. Hur snabbt den flyttar vyn ställer du in med reglaget {{ui:workspace.spaceMouseSpeed}} under rutorna; {{ui:workspace.zoomSpeed}} och {{ui:workspace.panSpeed}} gäller bara den vanliga musen.

**3D-mus via 3DxWare.** Med 3DxWare, drivrutinen från 3Dconnexion, fungerar 3D-musen i alla webbläsare, även Firefox och Safari. Kryssa i {{ui:workspace.spaceMouse3dx}} under {{ui:workspace.controls}}; i Firefox och Safari är rutan ikryssad från början. Raden under säger om 3DxWare hittades; om det körs men inte hittas, öppna sidan som raden anger en gång och godkänn dess certifikat. Medan 3DxWare är anslutet flyttar det vyn, och musen läses inte också på de andra sätten. De omvända riktningarna och {{ui:workspace.spaceMouseSpeed}} verkar ovanpå 3DxWares egna inställningar; de omvända riktningarna hålls isär för det här sättet. Musens knappar kan köra kommandon i layerling: ställ in dem i 3DxWares inställningar, under Layerling, där verktygsfältets kommandon och vyerna, som vyn ovanifrån, erbjuds. 3DxWares egna vyknappar vrider vyn som vykuben gör. Är något fel med rörelsen hjälper {{ui:workspace.spaceMouseReport}} på samma ställe: tryck på {{ui:workspace.spaceMouseReportRecord}}, rör musen i 10 sekunder, sedan {{ui:workspace.spaceMouseReportSave}} och bifoga filen till din felrapport, inspelad en gång med {{ui:workspace.spaceMouse3dx}} ikryssad och en gång utan. I 3DxWares inställningar för Layerling är Object Mode rätt navigeringsläge för arbete med delar: de andra lägena flyger kameran genom scenen och kan vara alldeles för snabba. Om 3DxWare flyttar vyn för snabbt säger ett meddelande det. Lutningen fortsätter över toppen; med {{ui:workspace.spaceMouseStopAtTop}} ikryssat slutar den rakt ovanifrån och rakt underifrån, som med musen.

![Sidan Styrning i inställningarna, rullad till 3D-musen: ”Rapport om ett problem” säger vad filen kommer att innehålla, med knappen Spela in under.](shot:space-mouse-report)

På surfplatta eller telefon zoomar två fingrar (för isär och nyp ihop) och flyttar vyn (dra tillsammans). Ett finger på tom yta vrider vyn, och ett tryck där rensar markeringen; på en form eller ett handtag arbetar det i designen precis som vänster musknapp. Vill du kunna vrida vyn med ett finger även när du börjar på en form slår du på {{ui:camera.touchRotate}} i vyfältet. Den knappen visas bara på enheter med pekskärm.

Ett ritbord med penna fungerar som en mus: spetsen är vänster musknapp och sidoknappen på pennan är högerknapp för att vrida vyn och öppna menyn. Ritbordets snabbknappar kan ställas in i drivrutinen till layerlings [kortkommandon](chapter:shortcuts).

**Använd helst pekpenna på surfplatta om du kan.** Spetsen är mycket finare än en fingertopp och skymmer inte det du siktar på, så små punkter, tunna linjer och handtag i en skiss, mätpunkter och kanter träffas exakt och längre pass blir mindre tröttande. Redan nu låter layerling ett finger nå lite längre till punkter, linjer, handtag och kanter än en muspekare, men pekpennan är ändå tydligare och mer exakt. Det gäller aktiva pennor som surfplattan känner igen som penna (S Pen, Apple Pencil och liknande). En enkel penna med gummispets räknas av skärmen som ett finger och ger inte högre precision. En sådan penna tar handtagen vid en markering bara där de är, som en mus, inte på ett fingers avstånd. Med finger eller penna flyttas ett reglage bara när du tar tag i dess knopp och drar åt sidan: ett svep som börjar någon annanstans på listen rullar panelen och lämnar värdet som det är.

Det finns ingen höger musknapp på en surfplatta: håll ett finger stilla på en form eller på tom yta i en halv sekund så öppnas högerklicksmenyn, med **Markera allt** på tom yta. **Markera flera** i samma meny ersätter Skift på surfplatta: varje tryck på en kropp lägger då till eller tar bort den ur markeringen tills du trycker på tom yta eller [[Esc]]; ett finger på tom yta vrider fortfarande vyn. Handtagen runt en markerad form går att ta tag i lite vid sidan av.

### Vykuben

Kuben uppe till vänster visar varifrån du tittar. Ett klick på någon av dess sidor hoppar rakt till vyn ovanifrån, underifrån, framifrån, bakifrån, från vänster eller från höger. Ett klick på ett hörn av kuben tittar snett mot modellen från det hörnet, och ett klick nära en kant tittar från den kanten mellan två sidor; stället lyses upp när muspekaren är över det. Siffertangenterna [[1]] till [[6]] ger också de raka vyerna. Håller du [[Skift]] nere samtidigt zoomar vyn även in på markeringen, precis som [[Skift]]+[[F]].

Dra i kuben för att vrida vyn runt modellen, på samma sätt som med höger musknapp. När inget är markerat vrider också piltangenterna vyn: 15° per tryck, 90° med [[Skift]], 1° med [[Alt]]. De vrider modellen åt det håll pilen pekar – [[→]] vrider framsidan åt höger, [[↑]] lutar framsidan uppåt. Håller du [[Ctrl]] nere glider vyn över skärmen i stället: en tiondel av bilden per tryck, halva bilden med [[Skift]]. Modellen rör sig åt det håll pilen pekar. Är något markerat flyttar pilarna i stället det markerade; klicka på tom yta först om du vill vrida vyn. På pekskärm fungerar allt detta med ett finger utan att du behöver slå på {{ui:camera.touchRotate}}.

Det följande gäller när {{ui:workspace.viewCubeLocksSideView}} är påslaget i inställningarna under {{ui:workspace.appearance}}; från början är det av. Ett klick på en sida av kuben, eller en av tangenterna [[1]] till [[6]], låser också vyn till den sidan, så att delar kan riktas in: sidan visas platt, utan perspektiv, och vyn vrids inte längre; panorering och zoom fungerar fortfarande. Ett lås i kubens hörn visar det. [[Esc]], ett klick på låset eller samma sida en gång till går tillbaka till vyn du hade innan. {{ui:camera.home}}, ett hörn eller en kant av kuben, att dra i kuben och piltangenterna häver den också, utan att gå tillbaka.

### Vyfältet

Vid vänsterkanten finns ett smalt fält. Alla dess knappar uppifrån och ned i en överblick; knappen ovanför tabellen skriver ut tabellen på ett ark att ha vid datorn, eller sparar den som PDF:

{{print-table}}

| | Knapp | Vad den gör | Tangent |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Hela scenen i bild | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomar till markeringen; utan markering hela scenen | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoomar in ett steg | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zoomar ut ett steg | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Ett finger vrider vyn, även på en form (bara pekskärmar) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Vilka handtag ett finger når: alla, flytta, storlek, vrida eller inga (bara pekskärmar) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Platt vy utan perspektiv, eller tillbaka | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | En andra vy i ett eget fönster |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Rullningslister som flyttar vyn |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Döljer plattan med rutnätet, för att titta underifrån |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Hur mycket som ritas runt modellen: anteckningar, mått, rutnät och mer | [[V]] nedtryckt visar allt |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Lägger arbetsytan på en yta | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | En skiss från konturen av en yta du klickar på |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | En skiss från markeringens kontur |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Vrider vyn rakt mot arbetsytan | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Döljer arbetsytan på en yta (bara medan den inte ligger på sin vanliga plats på grundplattan) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Lägger tillbaka arbetsytan på grundplattan (bara medan den inte ligger på sin vanliga plats där) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Skär upp vyn för att titta in |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mäter mellan punkter och kanter |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Lägger en vinkelhake med skala mot ett hörn |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mäter en vinkel mellan punkter eller ytor, eller för en linje mot axlarna |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Sätter en anteckning på designen | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Visar eller döljer anteckningar och referenspunkter | [[Skift]]+[[N]] |

Vissa knappar finns bara där de kan användas: de två för fingrar på en pekskärm, den andra vyn på en dator, och ögat och pilen för arbetsytan medan den inte ligger på sin vanliga plats på grundplattan. Med {{ui:workspace.measureBar}} påslaget står måttband, vinkelhake och gradskiva i ett eget fält (snittvyn flyttar dit bara när vyfältet är dolt).

Mer utförligt:

- {{ui:camera.home}} tar tillbaka hela scenen i bild. Tangenten är [[Home]]; [[F]] gör samma sak när inget är markerat.
- {{ui:camera.focusSelection}} zoomar till markeringen ([[F]] eller [[Skift]]+[[F]]); när inget är markerat visas hela scenen, precis som [[F]].
- {{ui:camera.zoomIn}} och {{ui:camera.zoomOut}} zoomar stegvis in och ut, liksom tangenterna [[+]] och [[−]].
- {{ui:camera.orthographic}} växlar till en ortografisk (rak) vy där parallella kanter förblir parallella. För mätning och kantpassning är det ofta bekvämare än perspektivvy. [[O]] växlar fram och tillbaka, och ett andra klick återgår.
- {{ui:camera.secondView}} öppnar en andra vy av designen i ett eget fönster, se nedan. Ett andra klick stänger den.
- {{ui:camera.showScrollbars}} lägger en rullningslist längst ned och längs högra kanten av vyn. Varje list visas bara när plattan eller en del sticker ut utanför vyn i dess riktning. Dra i en list för att skjuta vyn mjukt i sidled eller höjdled, klicka på en pil i änden för att flytta lite (håll inne för att fortsätta) eller klicka bredvid markören för att flytta nästan en hel vy. Inget roteras, och till skillnad från piltangenterna fungerar listerna även när en del är markerad – praktiskt när du är nära små detaljer. Ett andra klick döljer dem; {{ui:workspace.startWithScrollbars}} i inställningarna bestämmer om en design öppnas med dem synliga. Webbläsaren kommer också ihåg knappen.
- {{ui:camera.hideWorkplane}} (ögat över ett rutnät) döljer plattan och rutnätet så att du kan se undersidan av designen nedifrån. Bara vyn ändras: nya former landar fortfarande på arbetsytan. Ett andra klick visar den igen. När arbetsytan ligger på en kropps yta heter den {{ui:camera.hideBuildPlate}} och döljer bara byggplattan: arbetsytan på kroppen blir kvar, den har ett eget öga, {{ui:camera.hideFaceWorkplane}}. Det är också ett kommando i kommandosökningen, så en egen tangent kan växla det.
- {{ui:camera.placeWorkplane}}, måttbandet och vinkelhaken är egna verktyg som beskrivs nedan och i [Mäta och anteckningar](chapter:measuring-and-notes).

Den lilla pilen högst upp på fältet fäller in det om det är i vägen. Samma knapp går att dra för att flytta vyfältet var som helst i redigeraren, även i skissläget; ett dubbelklick sätter tillbaka det. 3D-förhandsgranskningen i en rotationsskiss flyttas på samma sätt i sin rubrik.

{{ui:workspace.viewBarButtons}} i inställningarna tar bort de knappar du aldrig använder från fältet: en bock för varje knapp, och {{ui:workspace.ribbonShowAll}} hämtar tillbaka alla. Tangenterna och kommandosökningen kör fortfarande det som du tog bort.

När vyn inte är hög nog för fältet i en kolumn ställer sig fältet i två, så att ingen knapp hamnar under nederkanten. Större reglage ({{ui:workspace.toolbarSize}}) behöver mer höjd; med {{ui:workspace.measureBar}} påslaget är fältet tre knappar kortare och stannar i en kolumn även i en lägre vy.

En design öppnas precis som du lämnade den: vinkel, zoom och position sparas med den i webbläsaren så att du fortsätter där du slutade, även efter att ha gått hem eller stängt sidan. En sparad `.lyl`-fil tar med sig vyn så att den öppnas likadant på andra håll. Vyn ingår inte i ångra-historiken.

Du kan dessutom spara fyra egna vyer i varje design. [[Skift]]+[[7]], [[Skift]]+[[8]], [[Skift]]+[[9]] eller [[Skift]]+[[0]] sparar vyn precis som den är – vinkel, position, zoom samt ortografisk eller perspektiv – på den tangenten, och själva siffertangenten ([[7]], [[8]], [[9]] eller [[0]]) tar fram den igen. Ett meddelande uppe till vänster bekräftar att vyn sparats; att spara på samma tangent igen skriver över den gamla. Precis som den senast visade vyn stannar de sparade vyerna kvar med designen i webbläsaren, följer med i `.lyl`-filen och ingår inte i ångra-historiken.

### Detaljnivå

{{ui:detail.title}} i vyfältet öppnar ett reglage för hur mycket som ritas runt din modell, från {{ui:detail.level5}} till {{ui:detail.level1}}. {{ui:detail.level4}} utelämnar anteckningarna och plattans etiketter, {{ui:detail.level3}} även referenspunkterna, avstånden vid flytt och till origo samt höjden över plattan, {{ui:detail.level2}} även måtten vid markeringen, fästlinjerna och axelpilarna, och {{ui:detail.level1}} även rutnätet. {{ui:detail.distances}} omfattar avstånden vid flytt, till origo och höjden över plattan, medan {{ui:detail.dimensions}} omfattar markeringens måttrutor (bredd, djup, höjd) och vinklarna.

![Fönstret för detaljnivå: reglaget överst och under det en brytare för varje element som ritas runt modellen.](shot:detail-level)

Under reglaget har var och en av dem en egen brytare; ändrar du en heter nivån {{ui:detail.own}}. {{ui:detail.handles}}, rutorna och pilarna vid markeringen, är kvar på alla nivåer tills du stänger av dem här. Det du stänger av i inställningarna är av på alla nivåer. Håller du ned [[V]] visas allt en stund, även det som [[Q]] och [[Skift+Q]] har dolt. Ett fält du klickar på under tiden förblir öppet när du släpper. Bara vyn ändras: fästning och mätning fungerar vidare, måttbandets mätningar syns alltid, och varken designen eller en export ändras. Skissen har ett eget reglage, för anteckningar, andra delars kanter, mått och rutnät, och den här webbläsaren minns båda.

### En andra vy i ett eget fönster

{{ui:camera.secondView}} öppnar ett fönster som visar samma design genom en egen kamera, så att du ser modellen från två håll samtidigt – till exempel framifrån medan du arbetar uppifrån. Varje ändring du gör i redigeraren syns genast där; designen ändras bara i huvudfönstret, och handtagen stannar där. I det andra fönstret vrider musen och vykuben vyn precis som här, och tangenterna fungerar också: [[1]] till [[6]], [[F]], [[Home]], [[O]], [[+]] och [[−]], piltangenterna för att vrida ([[Alt]]: 1°) och [[Ctrl]] + piltangenterna för att flytta. [[F]] där zoomar in på det som är markerat i redigeraren. Designens fyra sparade vyer fungerar där med: [[7]], [[8]], [[9]] och [[0]] tar fram dem, och [[Skift]] ihop med siffertangenten sparar fönstrets vy där – gemensamt för båda fönstren. Dess eget vyfält har {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} och {{ui:camera.hideWorkplane}}, som bara påverkar det fönstret. Fönstret öppnas där du senast lämnade det i samma storlek och stängs när redigeraren stängs. På telefoner och surfplattor visas inte knappen.

## Titta inuti: snittvyn

{{ui:camera.sectionView}}, skärningsverktyget under arbetsytans knappar, skär upp vyn längs ett plan så att du kan granska väggar, hålrum och delar som passar in i varandra. Ingenting skärs av på riktigt: designen, filerna och varje export förblir hela. Där planet skär genom en solid fylls snittet i en något mörkare nyans av kroppens färg, medan ett hål inuti förblir tomt så att du ser skillnad på solitt gods och hålrum; den fyllda ytan syns ett ögonblick efter att planet stannat. Under {{ui:camera.sectionCutFace}} väljer du hur snittytan visas: {{ui:camera.sectionCutFaceHatch}} (förvalt) skraffering som på en ritning, där en kropp inuti en annan skraffas åt motsatt håll så att delarna skiljs åt; {{ui:camera.sectionCutFaceFill}} fyller enfärgat; {{ui:camera.sectionCutFaceOpen}} lämnar snittet öppet så att du ser rakt in i kroppens skal. Valet gäller alla designer.

![Verktygsfönstret Snittvy bredvid en kropp som skurits upp längs X-axeln: snittet visar hålet inuti.](shot:section-view)

- Välj den axel planet skär tvärs över: X (bredd), Y (djup) eller Z (höjd), på samma sätt som i positionsfälten. Planet börjar mitt i din design.
- {{ui:camera.sectionOrientation}} styr vad axlarna följer. {{ui:camera.sectionOrientationWorld}} använder designens egna axlar. {{ui:camera.sectionOrientationWorkplane}} följer arbetsytans: Z skär då parallellt med arbetsytan, X och Y vinkelrätt mot den, och positionen räknas från dess origo. Med arbetsytan på en lutande yta skär du parallellt med den ytan, och snittet följer med när du flyttar arbetsytan. {{ui:camera.sectionOrientationView}} vrider planet så att det möter skärmen: det tar bort det som ligger närmast dig och reglaget skjuter planet djupare in längs blickriktningen, till exempel för att komma åt och klicka på en dold del inuti. När du vrider vyn vrids snittet med; att zooma och flytta vyn lämnar det där det är. Stäng av {{ui:camera.sectionFollowView}} för att hålla snittet stilla och se snittytan från sidan.
- {{ui:camera.sectionMoveWithCamera}}, under {{ui:camera.sectionFollowView}} och avstängt från början, flyttar snittet som i Blender: det håller sitt avstånd framför kameran, så att zooma in skär djupare, och positionen är det avståndet. Medan ett snitt är på flyttar tangenterna `[` / `]` det 1 mm bakåt eller djupare ([[Skift]] / `{` `}`: 10 mm), och [[Alt]] med mushjulet gör detsamma, med panelen öppen eller stängd; medan målarpenseln används hör tangenterna till penseln.
- {{ui:camera.sectionCoarse}} flyttar planet genom hela designen, medan {{ui:camera.sectionFine}} flyttar det lite åt vardera hållet där det står, för tiondels millimeter. Du kan också skriva in positionen.
- {{ui:camera.sectionTop}} och {{ui:camera.sectionBottom}} vid positionen lägger planet strax innanför toppen eller botten av markeringen, eller av hela designen om inget är markerat, till exempel för att mäta precis vid en kant. På X och Y och med vyns axlar heter de {{ui:camera.sectionMax}} och {{ui:camera.sectionMin}}.
- Knappen bredvid axlarna visar den motsatta sidan av snittet, {{ui:camera.sectionReset}} sätter tillbaka planet i mitten och {{ui:camera.sectionShowPlane}} döljer det blå planet.
- Du kan klicka och markera det som snittet lägger fritt, även innerväggar.
- {{ui:camera.sectionWorkplane}} lägger arbetsytan direkt på snittet. Den hamnar i skärplanet riktad utåt från den del av kroppen som blir kvar, precis som den yta ett snitt skapar. Om du sedan byter till skissläget börjar skissen exakt där, med den svaga konturen av snittet att rita längs och fästa mot. Så kan du till exempel rita ett lock som passar det hålrum du just skar fram. Knappen bredvid axlarna väljer vilken sida som blir kvar och därmed åt vilket håll arbetsytan pekar. Du lägger tillbaka arbetsytan på grundplattan som vanligt.
- {{ui:camera.sectionSketch}} startar en ny skiss direkt på snittet med snittets konturer redan inlagda som linjer: ett hål blir en riktig cirkel, ett rundat hörn en cirkelbåge. Ändra dem, ta bort det du inte behöver, rita mer och avsluta: kroppen växer ut ur snittet mot den sida som var bortskuren, så en del som ska passa i en annan – ett lock, en insats eller en packning – utgår direkt från den delens egen kontur. Knappen bredvid axlarna bestämmer vilken sida det gäller. Precis som vid SVG-export räknas bara synliga kroppar, och hålen är redan avdragna.
- {{ui:camera.sketchFromFace}}, knappen bredvid {{ui:camera.placeWorkplane}}, gör samma sak med ett klick, utan snittvy: klicka på den och sedan på en plan yta av en del. En ny skiss börjar på den ytan med dess kontur och varje hål i den, hålen som riktiga cirklar; bara delen du klickade på räknas. Avsluta den så växer kroppen ut ur ytan, så en platta eller ett lock som ska passa mot en annan dels skruvhål börjar från just de hålen. [[Esc]] eller ett klick till på knappen avbryter. Ytan är det som hänger ihop över kanter: annat i samma plan, till exempel en andra yta som bara rör den i ett hörn, eller ett snitt som planet skulle göra längre in genom delen, kommer inte med.
- {{ui:camera.sketchFromOutline}}, bredvid, tar hela objekt i stället för en yta: markera ett eller flera och klicka på den. Deras kontur, sedd rakt mot arbetsytan, blir en ny skiss på arbetsytan, med hålen som går rakt igenom. Ligger arbetsytan på plattan är det konturen ovanifrån; lägg först arbetsytan på en sidoyta för vyn från den sidan. Dolda objekt hålls utanför, och ett markerat hål skär de andra som vid export.
- {{ui:camera.sectionMeasure}} mäter direkt på snittet: konturen visas i blått och två klick på den ger avståndet samt delarna längs planets två axlar. Båda punkterna fäster mot konturen, med hörn i första hand. När det andra klicket landar någonstans på motsatta väggen fäster det vinkelrätt mot den första punkten – så att du läser av väggtjocklek, spalter och spelrum utan att behöva sikta på håret. Ett tredje klick påbörjar nästa mätning, [[Esc]] avslutar mätningen. Då försvinner också punkterna och kommer inte tillbaka nästa gång; knappen med papperskorgen bredvid talet tar bort punkterna utan att avsluta mätningen. Flyttar du planet rensas mätningen. På en rund kontur, som snittet genom en cylinder eller ett hål, markerar ett litet kryss centrum som det också går att fästa mot. Klickar du på en punkt på cirkeln och för pekaren nära den motsatta sidan landar andra klicket rakt tvärs över centrum och måttet visar Ø, diametern. Från centrum till en punkt på cirkeln får du R, radien. När den första punkten ligger på en cirkel visar en streckad ring punkten mittemot, och den snäpper redan från lite längre håll.
- {{ui:camera.sectionExportSvg}} sparar konturerna i skärplanet som SVG i skala 1:1 för laser, skärplotter, mall eller packning. Ett X-snitt ses från höger, ett Y-snitt framifrån och ett Z-snitt ovanifrån. Liksom vid vanlig export kommer bara synliga kroppar med, hål är redan utskurna och kroppar i samma färg slås ihop till en kontur. Varje färg får sin egen bana utan fyllning så att laserprogram håller isär dem som lager.

Verktygsfönstret sitter fäst vid sin knapp. Om det skymmer något drar du det i rubrikraden var som helst på arbetsytan; nästa gång öppnas det där igen. Dubbelklicka på rubrikraden eller släpp det på knappen för att sätta tillbaka det.

Krysset och [[Esc]] stänger fönstret; pågår en mätning avslutar [[Esc]] den först. Snittet ligger kvar tills du stänger av det med {{ui:camera.sectionActive}}, klickar på knappen i vyfältet medan fönstret är öppet eller går tillbaka till startsidan. Så länge det är på är knappen markerad. Allt du placerar på den bortskurna sidan syns först när du slår av snittet. Eftersom en surfplatta saknar [[Esc]] finns där två extra knappar i verktygsfönstret: {{ui:camera.sectionBack}} avslutar pågående mätning eller stänger annars fönstret, och {{ui:camera.sectionConfirm}} stänger fönstret direkt. På dator visas de inte.

## Arbetsytan

Nya former rättar sig efter arbetsytan. Från start är det grundplattan med rutnätet. Men du kan lägga den på vilken yta som helst för att bygga på en sida eller en sluttande yta.

1. Tryck [[W]] eller klicka på {{ui:camera.placeWorkplane}}.
2. För musen över en yta på en kropp. Den tänds.
3. Ett klick lägger arbetsytan där. Allt du lägger till nu hamnar på den ytan.

![Arbetsytan på en kils sluttning: rutnätet följer lutningen och den nya cylindern står vinkelrätt mot det.](shot:workplane-on-slope)

Klickar du i stället på den tomma plattan är arbetsytan den vanliga igen: hela plattan med sitt rutnät, origo i mitten. Håller du [[Alt]] nedtryckt medan du klickar lägger sig arbetsytan plant på stället du klickade på, fäst mot rutnätet. Nya former och en avslutad skiss – även en roterad – hamnar då där i stället för mitt på plattan. När arbetsytan ligger plant på plattan på det här viset visar plattan bara sin ytterkant: två rutnät i samma plan skulle flimra.

På en kroppsyta fäster annars arbetsytans origo mot rutnätet. Klicka nära ett hörn på ytan så hamnar det exakt i hörnet. Nära en kant lägger det sig på kanten med rutnätet riktat längs kanten; så styr du rutnätets vinkel medvetet. Utan hörn eller kant nära löper rutnätet på en liggande yta parallellt med kroppen, så på en vriden låda följer rutnätet med i vridningen.

Medan du placerar den flyttar ett klick vid sidan av plattan eller [[Esc]] tillbaka arbetsytan till grundplattan. Ännu snabbare går {{ui:camera.resetWorkplane}}: knappen med pilen nedåt syns i vyfältet under ögat så länge arbetsytan inte ligger på sin vanliga plats. [[Skift]]+[[W]] lägger den direkt på ovansidan av den markerade kroppen. [[Alt]]+[[W]] flyttar alltid tillbaka den till grundplattan, oavsett om något är markerat eller inte. Håller du ned [[Skift]] när du klickar pekar planet åt motsatt håll.

När en arbetsyta ligger på en kroppsyta visas ett öga bredvid {{ui:camera.placeWorkplane}}. Det döljer arbetsytan utan att släppa den, för fri sikt över designen: nya former landar fortfarande på den ytan och vridning utgår fortfarande från den. Ett klick på ögat visar den igen, liksom att lägga en ny arbetsyta. Storlekshandtagen på en kub följer också en arbetsyta som står på en av dess sidor: hörn- och kanthandtagen ligger på den ytan och varje handtag ändrar kubens egen bredd, längd eller höjd längs just den ytan. Handtaget mitt på ytan ändrar måttet tvärs ut från den. Flera markerade kroppar följer också en arbetsyta på en vägg, en undersida, en lutning eller vriden på en yta: de växer längs dess axlar så som du drar i handtaget och står kvar på ytan de vilar på, även när du skriver in mått.

För att titta rakt mot arbetsytan trycker du [[P]] eller klickar på {{ui:camera.lookOntoWorkplane}} bredvid {{ui:camera.placeWorkplane}} i vyfältet. Vyn vrids tills du ser arbetsytan rakt uppifrån den sida nya former växer mot, med origo i mitten. På grundplattan motsvarar det vyn ovanifrån.

## Byggplattor

När en design innehåller mer än en enda byggplatta rymmer – till exempel en låda med lock och insatser – kan den ha flera byggplattor. Klicka på {{ui:editor.tool.buildPlates}} i gruppen {{ui:editor.group.arrange}} eller välj {{ui:plates.moveTo}} i högerklicksmenyn på en kropp. En list dyker upp längst ned i vyn med en knapp för varje platta; siffran anger hur många kroppar som står på den.

![Två byggplattor bredvid varandra, med en kropp på varje.](shot:build-plates)

- Varje platta är lika stor som arbetsytan, och plattorna ligger bredvid varandra till höger om den första med 20 mm mellanrum. En kropp hör till den platta där mitten av dess fotavtryck står, så att dra över den flyttar den till den andra plattan. En design rymmer upp till 12 plattor.
- Ett klick på en platta i listen centrerar vyn på den, och nya former, importerade filer och inklistrade delar landar då på den. {{ui:plates.showAll}} visar alla på en gång. Ett dubbelklick på en platta, eller {{ui:plates.rename}}, ger den ett namn som ”Lock”, vilket skrivs ut på plattan. Ett dubbelklick på en annan platta i 3D-vyn, eller {{ui:contextMenu.centreView}}, gör den till aktiv platta.
- {{ui:plates.selectBodies}}, knappen efter {{ui:plates.remove}}, markerar alla synliga kroppar på den aktiva plattan. Så flyttas en hel platta till en annan design: markera den, tryck [[Ctrl]]+[[C]] för att kopiera eller [[Ctrl]]+[[X]] för att ta ut den, öppna den andra designen, klicka på plattan den ska till och tryck [[Ctrl]]+[[V]]. Delarna hamnar på den plattan ordnade som förut. [[Del]] tömmer plattan i stället.
- En ny skiss på plattan börjar också på den aktiva plattan: skissytan visar den plattan med kropparna på den, och den färdiga kroppen hamnar där.
- {{ui:plates.moveLeft}} och {{ui:plates.moveRight}} ändrar ordningen så att kropparna följer med sin platta. {{ui:plates.remove}} tar bort den aktiva plattan; dess kroppar flyttas till första plattan på motsvarande ställe. Nästa platta, eller den före om det var den sista, blir aktiv och vyn vrider sig mot den.
- {{ui:plates.hide}} döljer eller visar alla kroppar på den aktiva plattan tillsammans med plattans yta när det finns flera plattor, i ett ångrasteg ([[Ctrl]]+[[Z]]). [[Shift]] och klick döljer alla övriga plattor eller tar tillbaka dem; dolda kroppar exporteras inte.
- {{ui:plates.arrange}} lägger ut de markerade kropparna, eller alla kroppar, rad för rad på plattorna med de största först och 5 mm mellanrum, och skapar fler plattor vid behov. En kropp som är större än en platta står kvar där den är.
  En markering börjar på plattan den står på, eller på den aktiva plattan när den ligger på flera, och fortsätter på följande plattor, aldrig tillbaka till tidigare; det som inte får plats där står kvar där det är.
- {{ui:plates.perRow}}, listan bredvid, bestämmer hur många plattor som står i en rad: åtta plattor kan stå i två rader om fyra. Nästa rad ligger framför, och kropparna flyttas med sin platta; Ångra återställer raderna och kropparna tillsammans.
- {{ui:plates.export}} skriver den aktiva plattan som 3MF med ett klick, under plattans namn och oavsett vad som är markerat. [[Skift]] och ett klick öppnar exportfönstret med den plattan vald, för ett annat format.
- Med en skrivare vald kontrolleras varje kropp mot sin egen platta, och utskriftshöjden räknas från den lägsta kroppen på den plattan. En platta med en kropp som inte får plats får sin siffra i rött.
- I egenskaperna räknas både X och Y från mitten av kroppens egen platta.

Exportfönstret erbjuder sedan {{ui:export.plates}}: alla plattor i en fil, sida vid sida som i designen; en fil per platta (STL, 3MF och OBJ), vid nedladdning packade i en ZIP-fil och med {{ui:export.saveToShared}} skrivna i mappen som enskilda filer; eller en enskild platta placerad där den första står. En slicer öppnar varje fil som en platta, så välj en fil per platta om du vill skriva ut dem i tur och ordning. I OrcaSlicer lägger ”Arrangera” i en 3MF med alla plattor en kropp per platta när kropparna inte får plats tillsammans på en platta. Att flytta kroppar mellan plattor, ordna dem, sortera plattor och ta bort en platta går att ångra; att lägga till en tom platta och namnge en platta sparas i designen utan ångrasteg.

## Rutnät och fästning

Rutnätet visar storleken på plattan. Längst ned till höger finns **fäststeget**: flytt och skalning fäster i steg om det måttet, till exempel 1 mm. Gör steget mindre för detaljarbete och större för grov placering. {{ui:editor.tool.snapToGrid}} i verktygsfältet flyttar markerade former i efterhand till närmaste rutnätskorsning. Under flytt fäster former även mot andra former, se [Markera och ordna](chapter:select-and-arrange). Utan musen väljer [[Alt]]+[[1]] till [[Alt]]+[[0]] motsvarande post i menyn ([[Alt]]+[[1]] stänger av fästningen), medan [[,]] och [[.]] gör steget ett snäpp finare eller grövre. Detta fungerar i skissläget också.
Ett kort klick med musens mittenknapp, utan att röra musen, öppnar fäst menyn direkt vid muspekaren, även i skissläget; att hålla in mittenknappen och dra flyttar fortfarande vyn. I 3D-redigeraren har dess rubrikrad också omkopplaren mm / in, så du växlar mellan millimeter och tum utan att menyn stängs.

> **Tips:** Sluta vrida vyn när du ska passa ihop delar exakt. Använd siffertangenterna för att hoppa till den raka vyn ovanifrån eller framifrån och tryck [[O]] för ortografisk visning. Då ser du genast om två kanter verkligen ligger i linje.

### Inställningsfönstret

Kugghjulet i rubrikraden ({{ui:editor.workspaceSettings}}) öppnar inställningarna. Till vänster finns nio områden: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} och {{ui:backups.settingsTitle}}. Ändringar börjar gälla direkt. {{ui:workspace.makeDefault}} längst ned sparar nuvarande inställningar som standard så att nya designer startar med dem. En fil du öppnar bär med sig sina egna inställningar; {{ui:workspace.useMyDefault}} bredvid lägger dina sparade färger, rutnät, noggrannhet, fäst mot rutnät och övriga val på den öppna designen med dess enheter och skala intakta (noggrannhet och fäst mot rutnät följer med när enheterna stämmer). Om din standard har en vald skrivare följer den skrivaren med inklusive plattstorleken; utan skrivare behåller designen sin egen platta och skrivare. {{ui:workspace.close}} uppe till höger stänger fönstret. Här följer alla inställningar i ordning. På startsidan öppnar {{ui:dashboard.settings}} högst upp samma fönster utan en design: där går varje ändring direkt in i din standard för nya designer, och knapparna som flyttar inställningar mellan en design och standarden saknas. Områdena som hör till den här webbläsaren, t.ex. {{ui:backups.settingsTitle}}, finns där också; bara det som kräver en öppen design saknas: listan över tidigare versioner, listorna över verktygsfältets knappar och favoriter, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} och inspelningen av 3D-musen.

{{ui:profiles.title}} ovanför håller flera uppsättningar inställningar, till exempel en per skrivare. {{ui:profiles.save}} sparar fönstrets inställningar under ett namn, upp till tolv i den här webbläsaren; {{ui:profiles.apply}} lägger dem på den öppna designen som {{ui:workspace.useMyDefault}}, med skrivaren och dess platta och snäppsteget. Inställningsfilen tar dem med sig.

{{ui:workspace.exportSettings}} bredvid sparar fönstrets inställningar i en fil (layerling-settings-<datum>.json): färger, rutnät, skuggor, kamera och formstandarder tillsammans med tema, knappstorlek i verktygsfältet, hörn för vykuben, formfärger och varje skrivares spelrum. På en annan dator, eller om webbläsaren har rensat sin data, läser {{ui:workspace.importSettings}} in filen igen: den blir då din standard för nya designer och läggs på den öppna designen på samma sätt som {{ui:workspace.useMyDefault}}. Dina egna kortkommandon följer också med.

{{ui:workspace.search}} ovanför områdena hittar en inställning utan att du vet vilket område den finns i. Skriv **zoom** så visas till höger alla inställningar som har med det att göra, från alla områden under varandra. Du kan ändra dem där direkt. Sökningen gäller namn, förklaringar och menyernas val. Talet bredvid ett område visar hur många inställningar som hittades; ett klick på området öppnar det helt med träffarna markerade. [[Esc]] eller krysset rensar sökningen.

### Utseende: tema och vykub

{{ui:workspace.theme}} bestämmer färgtemat för hela programmet: {{ui:workspace.themeSystem}} följer datorn, och de övriga är {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} och {{ui:workspace.themeGraphite}}. Du kan även byta tema uppe till höger i redigeraren.

![Editorn i färgschemat Silver: neutralt grå ytor och en ljus arbetsyta.](shot:editor-silver)

{{ui:workspace.shapeColors}} ger varje ikon i formbiblioteket den färg som en ny form startar med (sin egen typfärg eller den färg du sparat med {{ui:inspector.saveDefaults}}). Slå av om du föredrar grå bilder; webbläsaren kommer ihåg valet.

{{ui:workspace.viewCubePosition}} flyttar vykuben till ett annat hörn på arbetsytan: {{ui:workspace.viewCubePositionTopLeft}} (som alltid), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} eller {{ui:workspace.viewCubePositionBottomRight}}. I alla hörn utom uppe till vänster flyttar vyfältet upp till kubens gamla plats. Nere till höger står kuben strax ovanför reglaget {{ui:inspector.snapGrid}}. När egenskapspanelen är öppen till höger kliver en högerställd kub åt vänster om panelen. Hörnet sparas i den aktuella webbläsaren och gäller för alla designer. På ett smalt fönster, som på en telefon, döljs inställningen och kuben stannar uppe till vänster.

{{ui:workspace.viewCentredOnOpenArea}} (på från början) centrerar 3D-vyn på den del som egenskapspanelen till höger lämnar fri. Centrerad på hela bredden ligger modellen till vänster om mitten och linjerna går mot en punkt bakom panelen, så horisonten kan se sned ut fast vyn inte är lutad. Platsen för panelen hålls fri även när inget är markerat, så inget flyttar sig när du markerar; vyn glider bara när panelen minimeras, dras loss eller dockas igen. Valet gäller alla designer i den här webbläsaren.

### Verktygsfält: storlek och knappar

{{ui:workspace.toolbarSize}} gör knapparna i verktygsfältet överst, formmenyn, vyfältet till vänster och egenskapspanelen till höger mindre eller större: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (som det alltid varit) eller {{ui:workspace.toolbarSizeLarge}}. Litet ger mer plats för arbetsytan på en bärbar dator; stort är lättare att träffa på stor skärm eller med fingret. Med stora knappar fälls fler av verktygsfältets grupper ihop till varsin knapp när fönstret är för smalt för dem; först när det inte räcker, eller med {{ui:editor.ribbonPin}}, lägger de sig på en andra rad. Storleken ligger under fliken {{ui:workspace.ribbon}}, lagras i den aktuella webbläsaren och gäller för alla designer.

{{ui:workspace.ribbonButtons}} tar bort grupper och knappar som du aldrig använder från verktygsfältet. Klicka på en grupp för att öppna dess lista: {{ui:workspace.ribbonGroupShown}} tar bort hela gruppen, kryssrutan vid en knapp tar bara bort den knappen. {{ui:workspace.ribbonShowAll}} tar tillbaka allt. En grupp utan kvarvarande knappar försvinner och övriga flyttar ihop, så att mer får plats på en rad.

![Sidan Menyband i inställningarna för arbetsytan, med listan över grupper och knappar som kan tas bort från menybandet.](shot:settings-ribbon)

Det du döljer försvinner bara från verktygsfältet: kommandosökningen ([[Ctrl]]+[[K]]) hittar det fortfarande och dess tangent fungerar lika bra som förr. Pilarna vid en grupp flyttar den upp eller ned i listan, och därmed längs verktygsfältet; {{ui:workspace.ribbonResetOrder}} återställer standardordningen. Pilarna vid en knapp flyttar den på samma sätt inom sin grupp. Hjälp stannar alltid kvar. Gruppen Former kan flyttas och döljas som övriga grupper; dess panel går ändå att öppna via kommandosökningen. Valet lagras i den här webbläsaren och följer med i filen från {{ui:workspace.exportSettings}}. Det gäller 3D-redigeraren; skissläget har ett eget verktygsfält. Där står {{ui:editor.group.clipboard}} och {{ui:editor.group.history}} först, så länge de står före {{ui:editor.group.shapes}} i 3D-verktygsfältet; flyttade efter {{ui:editor.group.shapes}} stannar de efter {{ui:sketch.group.select}}.

En grupp som du har tagit bort knappar från visar en liten pil vid nederkanten. Håll musen över den eller tryck på den, så öppnas knapparna under den, redo att användas. I en hopfälld grupp sitter pilen vid kanten av den öppnade rutan. {{ui:workspace.ribbonMore}} ovanför listan stänger av pilen. En grupp som är helt borttagen har ingen pil, och det har inte det enkla läget heller.

{{ui:workspace.ribbonFold}}, under {{ui:workspace.ribbonGroupShown}} i en grupps lista, styr hur gruppen beter sig när fönstret inte rymmer alla. {{ui:workspace.ribbonFoldAuto}} är standard: de minst använda grupperna fälls ihop först. {{ui:workspace.ribbonFoldAlways}} håller gruppen hopfälld till sin knapp även i breda fönster så att den tar liten plats men ändå är nära. {{ui:workspace.ribbonFoldKeep}} gör att den fälls ihop först sist av alla. {{ui:workspace.ribbonResetOrder}} återställer det valet också. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} och {{ui:editor.section.surface}} är fyra egna grupper som var för sig kan flyttas, fällas ihop och döljas. {{ui:workspace.ribbonFoldAll}} högst upp i listan fäller ihop alla grupper på en gång, så att verktygsfältet förblir kort och varje grupp öppnas under musen; {{ui:workspace.ribbonUnfoldAll}} ångrar det.

Detsamma går direkt i menyfliksområdet: högerklicka på en grupps namn (på en surfplatta: håll ned fingret på det). I menyn väljer du hur gruppen fälls ihop, flyttar den åt vänster eller höger, tar bort den eller öppnar {{ui:ribbonMenu.settings}} En borttagen grupp hämtar du tillbaka i inställningarna. I enkelt läge finns inte den menyn.

{{ui:favorites.title}} samlar verktygen du använder mest, från alla grupper, på ett ställe. Högerklicka på en knapp i verktygsfältet eller en form i biblioteket och välj {{ui:favorites.add}}; på en surfplatta håller du i stället ned den en stund. Stjärnan vid en knapp i listan ovan gör samma sak. Favoriterna står som en egen grupp bredvid {{ui:editor.group.file}}. Dra dess namn ned i vyn, så svävar de över vyn som en list, likt mätlisten: den första knappen fäller ihop den, att dra i den knappen flyttar den, och släppt över verktygsfältet går den tillbaka dit. Greppet nere till höger bestämmer hur många knappar som står bredvid varandra, från en kolumn till en rad. Dra en favorit till en annan för att ändra ordningen (på en surfplatta håller du ned den en stund och flyttar den sedan), eller högerklicka på den. En favorit finns kvar även om du tar bort dess knapp från dess egen grupp. Allt sparas i den här webbläsaren och följer med i filen från {{ui:workspace.exportSettings}}. Avmarkerar du {{ui:workspace.ribbonGroupShown}} under {{ui:favorites.title}} i inställningarna försvinner favoriterna från verktygsfältet och döljs även som svävande list; biblioteket behåller sina favoriter, och det du har markerat står kvar i listan i inställningarna.

### Utseende: snabbläge

{{ui:workspace.fastMode}} är till för långsammare datorer. Det stänger av skuggor, kantlinjer på alla kroppar och kamerans tröghet, och ritar vyn enbart i skärmens upplösning. Dina egna val sparas till senare, och de omkopplare som åsidosätts visar {{ui:workspace.offInFastMode}} medan läget är aktivt. Mer om vad som hjälper på en långsam dator finns under ”När layerling känns långsamt” nedan.

### Utseende: färger för arbetsområde och skiss

Färgerna i arbetsområdet ställs in under {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} och {{ui:workspace.surfaceColor}} för det ljusa temat (de mörka temana behåller sina egna), bredvid rutnätsfärgen under {{ui:workspace.workplane}}. Varje färg är en knapp som visar nuvarande nyans. Ett klick öppnar en liten ruta med färgfält, snabbval, fält för hex-kod och en pil som återställer ursprungsfärgen. [[Enter]] bekräftar en inskriven hex-kod, liksom ett klick utanför rutan.

Skissläget har sina egna färger: {{ui:workspace.sketchBackground}} för området runt arket, {{ui:workspace.sketchPlateColor}} för själva arket under rutnätet och {{ui:workspace.sketchGridColor}}, allt för det ljusa temat. {{ui:workspace.sketchGridMajorColor}} ger skissens mörkare rutnätslinjer en egen färg; utan den ritas de utifrån rutnätets färg. {{ui:workspace.sketchMatch}} tar över arbetsområdets färger med ett klick, även de mörkare linjernas. Inställningsfönstret öppnas även medan du ritar en skiss, där du ser de nya färgerna direkt.

{{ui:workspace.classicLook}} ställer in arbetsområdet som i Tinkercad: vit bakgrund, ett ljusblått millimeterrutnät med mörkare linje varje centimeter, svarta kantlinjer, ljus uppifrån med mjuka skuggor. Varje värde kan ändras separat efteråt. Allt börjar så som layerling alltid har sett ut, och vad som passar bäst beror på din skärm.

![Inställningarna under Utseende: färger för bakgrund och arbetsyta i det ljusa temat samt reglaget för kantlinjer på alla kroppar.](shot:settings-appearance)

![Redigeraren i det mörka färgtemat. Du väljer tema uppe till höger: System, Ljust, Silver, Mörkt eller Grafit.](shot:editor-dark)

### Utseende: axelpilar och kantlinjer

{{ui:workspace.showAxes}} (påslaget som standard) ritar tre pilar i främre vänstra hörnet på plattan: **X** i rött åt höger, **Y** i grönt bakåt och **Z** i blått uppåt, åt samma håll som positionsfälten räknar. Det är samma högerhandsregel som Tinkercad, CAD-program och slicers använder. Med arbetsytan lagd på en yta följer pilarna med den. Slå av dem här om de stör. Så länge pilarna är på får även rutnätets mittkors deras färger: linjen längs X röd, den längs Y grön, så att du även på en liten del direkt ser åt vilket håll varje axel går. Även i skissen får de två nollinjerna dessa färger.

{{ui:workspace.edgeLines}} ritar konturlinjer på varje kropp i färgen från {{ui:workspace.edgeColor}} (svart som standard, som i Tinkercad): det hjälper när mörka färger annars flyter ihop. Det är avslaget från start, och mycket stora importerade nät hoppas över.

![Tre mörka kroppar med kantlinjer påslagna: konturerna skiljer dem åt.](shot:edge-lines)

{{ui:workspace.strongHoles}} ritar hål i ett mörkare grått, mindre genomskinligt och med en mörk ram runtom. Det underlättar när ett hål är svårt att se bland halvgenomskinliga kroppar. Till skillnad från kantlinjerna förblir det påslaget i snabbläge.

{{ui:workspace.holeOpacity}} nedanför styr hur täta hålen ritas, från 10 till 90 procent. Lägre värde låter dig se bättre var ett hål möter en kropp. Från början är det automatiskt: 52 procent, eller 72 med {{ui:workspace.strongHoles}}; ett dubbelklick på skjutreglaget återgår till automatiskt värde.

{{ui:workspace.holeColor}} ersätter det grå hos hål som ännu inte är grupperade. {{ui:workspace.holeColorBody}} ritar varje hål i den färg det har som solid, {{ui:workspace.holeColorCustom}} ritar alla i den färg du väljer under {{ui:workspace.holeColorOwn}}. Färgade hål har alltid en mörk linje runt sig, så att du inte tar dem för genomskinliga kroppar, och {{ui:workspace.strongHoles}} gör dem då bara tätare. Bara vyn ändras, inte kropparna och inte det du exporterar.

{{ui:workspace.surfaceOpacityBelow}} tunnar bara ut arbetsytan medan du ser den underifrån: från 100 procent (som ovanifrån) ned till 0 procent, där bara rutnätet finns kvar. Ett dubbelklick på reglaget går tillbaka till 100.

{{ui:workspace.flushFaces}} styr hur ytor i samma plan ritas. {{ui:workspace.flushFacesHatch}} (standard) håller vyn lugn och markerar överlappande plana ytor på valda kroppar mot alla andra synliga kroppar med diagonal skraffering; krökta ytor och mycket fina nät med mer än 20 000 trianglar hoppas över. {{ui:workspace.flushFacesCalm}} använder samma små djupförskjutningar så att ytor i samma plan på hål, valda och ovalda kroppar förblir lugna utan flimmer eller markeringar. {{ui:workspace.flushFacesFlicker}} stänger av djupförskjutningen så att ytorna flimrar (utseendet varierar beroende på grafikkort och webbläsare). Gäller alla designer i den här webbläsaren. Där ytor på två kroppar ligger jäms väljer ett klick på stället den mindre kroppen; bara ett hål, eller annars den kropp som redan är markerad, går före den. Samma kropp är också den som ritas där (utom med {{ui:workspace.flushFacesFlicker}}).

### Utseende: ljus och skuggor

{{ui:workspace.showShadows}} slår på och av slagskuggorna. Två skjutreglage styr ljussättningen. {{ui:workspace.shadowStrength}} bestämmer hur mörka slagskuggorna är, och {{ui:workspace.shadeContrast}} flyttar ljus mellan det jämna omgivningsljuset och huvudljuset: mot ”tydlig” blir skuggsidor mörkare och skuggorna skarpare, mot ”mjuk” blir allting jämnare. Längst ut till höger blir kontrasten mycket stark så skuggade sidor och slagskuggor blir riktigt mörka. {{ui:workspace.shadowSoftness}} mjukar upp skuggkanterna i stället för att hålla dem skarpa. {{ui:workspace.lightAzimuth}} vrider huvudljuset runt plattan (0° framifrån, 90° från höger), och {{ui:workspace.lightElevation}} höjer det; vid 90° står ljuset rakt ovanför plattan som i Tinkercad och skuggorna faller rakt under kropparna. {{ui:workspace.softLighting}} lägger det mesta av ljuset bakom betraktaren så att ljuset följer med när du vrider vyn: ingen sida hamnar i kompakt mörker, och en uppåtvänd yta i mörk färg bränns inte längre ur till vitt. Huvudljuset finns kvar lite lätt för skuggorna, och kontrastreglaget fungerar fortfarande. Om en ljus reflex ändå syns när ljuset står lågt höjer du {{ui:workspace.lightElevation}} till 90°: då ser det ut som i Tinkercad. {{ui:workspace.lightReset}} återställer allt ljus.

### Utseende: mått på arbetsytan

{{ui:workspace.showMoveDimensions}} visar hur långt du flyttar medan du drar eller använder piltangenterna, och {{ui:workspace.showOriginDimensions}} visar avstånden från markeringen till plattans origo, även med flera kroppar markerade. Med {{ui:workspace.dimensionsAlwaysVisible}} syns de här måtten – och höjden över plattan när en kropp inte står på den – hela tiden, inte bara medan du drar. När en vriden kropp är markerad visas dess vinklar under den på arbetsytan; {{ui:workspace.showRotationAngles}} slår av det. Mer i [Mäta och anteckningar](chapter:measuring-and-notes).

### Styrning: markera och flytta

{{ui:workspace.selectBeforeMoving}}: då måste en kropp markeras först innan nästa dragning flyttar den. Det hjälper när barn eller hastiga händer nuddar kroppar, samt på pekskärmar.

{{ui:workspace.frameByDirection}}: en markeringsram dragen åt höger tar bara med det som ligger helt inuti, medan en dragen åt vänster tar med allt den nuddar (ritad streckad), precis som i SketchUp.

{{ui:workspace.doubleClickOpensSketch}} styr om ett dubbelklick på en extruderad skiss öppnar skissen igen som i Tinkercad, och {{ui:workspace.doubleClickOpensGroup}} styr om ett dubbelklick på en grupp eller bunt öppnar den för redigering. {{ui:workspace.doubleClickCentersView}} bestämmer om ett dubbelklick på tom arbetsyta flyttar vyn dit.

{{ui:workspace.objectSnap}} låter kanter och centrum på en form fästa mot andra former medan du drar den; rutnätsmenyn nere till höger har samma brytare. {{ui:workspace.cruise}} gör att en ny form följer muspekaren och landar på den yta den pekar på, som Cruise i Tinkercad; avslaget hamnar en ny form mitt på plattan. Mer i [Markera och ordna](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (i rutnätsmenyn: {{ui:inspector.snapHighlight}}) låter en tunn, genomskinlig skiva stå på varje linje som en form fastnar mot medan du drar eller ändrar storlek, kraftigare där en hel yta ligger i linje. Det är avstängt tills du slår på det.

{{ui:workspace.pasteCentered}}: När du klistrar in placeras delarna samlat mitt på arbetsytan och släpps ned på den, i stället för där de kom ifrån. Praktiskt för delar som kopierats från andra program och annars kan hamna långt från plattan.

{{ui:workspace.moveAlongShapeAxes}}: När en vriden eller lutad form är markerad flyttar piltangenterna, dragning och de röda, gröna och upp/ned-handtagen den längs dess egna axlar i stället för längs rutnätet, och de rosa stödlinjerna riktar in den mot former som är vridna på samma sätt. Håll ned [[J]] för att flytta längs rutnätet i stället.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Medan en vriden eller lutad form flyttas längs sina egna axlar (med [[J]] nedtryckt, eller med {{ui:workspace.moveAlongShapeAxes}} påslaget) visas en arbetsyta som är riktad efter formen. Den är bara ett stöd: arbetsytan och var nya former hamnar förblir som de är.

### Styrning: mus och kamera

{{ui:workspace.zoomSpeed}} är ett reglage från långsam till snabb: hur fort mushjulet och styrplattan zoomar; zoomknapparna och tangenterna behåller sina egna små steg. {{ui:workspace.panSpeed}} är också ett reglage från långsam till snabb: hur fort vyn följer musen vid panorering; i mitten stannar punkten du griper tag i under pekaren. {{ui:workspace.cameraInertia}}: när du släpper musen fortsätter vyn att rotera eller glida ett ögonblick och stannar mjukt. Avslaget stannar vyn omedelbart, som i Tinkercad och Fusion 360.

### Spara och exportera

{{ui:workspace.stlAsDownload}}: Chrome och Edge skriver en STL/3MF till samma fil varje gång. Slå på det här för att få en vanlig nedladdning i stället: webbläsaren numrerar då filerna som namn (1).stl, namn (2).stl.

{{ui:workspace.lylAsDownload}}: På vissa datorer lämnar Chrome och Edges spardialog ingen fil tillbaka. Slå på det här för att hoppa över den: Exportera > LYL, [[Ctrl]]+[[S]] och Spara som lägger då alltid designen i mappen Hämtade filer.

{{ui:workspace.confirmTabClose}}: När en design är öppen gör stängning eller omladdning av fliken att webbläsarens egen fråga ”Vill du lämna webbplatsen?” visas. Dina designer sparas efter varje ändring oavsett, så frågan är bara en påminnelse. Formuleringen kommer från webbläsaren.

### Utseende: vyn

{{ui:workspace.startInPerspective}}: redigeraren öppnas då i perspektivvy i stället för ortografisk vy.

{{ui:workspace.startWithScrollbars}}: en design öppnas då med vyns rullningslister synliga. Det sparas med designen och med {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: avstängt utelämnas vyfältet i 3D-redigeraren; skissen behåller sitt. Mätverktygen försvinner med det, om inte {{ui:workspace.measureBar}} är på: då står de i ett eget fält, som flyttas genom att dra i pilen och fälls ihop med ett klick på den. Båda sparas i den här webbläsaren, inte i designen.

{{ui:workspace.viewBarOpensOnHover}}: ett ihopfällt vyfält öppnas när musen hålls över pilen och fälls ihop strax efter att musen lämnar den, om inte ett av verktygen är aktivt. Ett klick på pilen medan det är öppet så här låter det stanna öppet. Det gäller bara med mus; på pekskärm öppnar ett tryck fältet som vanligt.

{{ui:workspace.showStepNotices}}: efter ett steg som en förening säger ett kort meddelande uppe till vänster i vyn vad som gjordes och erbjuder {{ui:shortcuts.undo}}. Avstängt visas inte dessa meddelanden; meddelanden som vill något av dig eller rapporterar ett problem visas fortfarande, och {{ui:editor.tool.undo}} i verktygsfältet nämner fortfarande steget när du pekar på det.

{{ui:workspace.showHoverHints}}: de små skyltar som visas när musen vilar på en knapp, ett handtag eller en pil. Avstängda uteblir de överallt; frågetecknen och kommandosökningen ([[Ctrl]]+[[K]]) förklarar fortfarande verktygen. När de är avstängda behåller {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} nedanför hjälptexterna i verktygsfältet, vyfältet och fönstren och tar bort dem bara över 3D-vyn och skissen.

{{ui:workspace.showToolCards}}: Låt musen vila en sekund på ett verktyg, så berättar ett kort vad det gör, för många verktyg med en bild. Former i biblioteket och många inställningar har också ett kort. {{ui:interactiveHelp.title}} ([[Skift]]+[[F1]]) visar samma text och bild vid ett klick, även på en surfplatta.

{{ui:workspace.viewCubeKeepsTurn}}: ett klick på Ovan eller Under på vykuben, eller tangenterna 5 och 6, tittar rakt ned eller upp och låter vyn vara vriden som den står, avrundad till närmaste kvarts varv. Tittade du på plattan från höger stannar högersidan nederst. Avstängt, som från början, ligger framsidan alltid nederst.

{{ui:workspace.viewCubeLocksSideView}}: av som standard. Påslaget gör det så att ett klick på en sida av vykuben eller tangenterna [[1]] till [[6]] håller vyn platt mot den sidan tills du släpper den med [[Esc]], låset eller samma sida igen. Avstängt vrids vyn dit och kan roteras fritt direkt. Gäller alla designer i den här webbläsaren.

{{ui:workspace.startView}} ställer in vinkeln som en ny design öppnas i och som {{ui:camera.home}} går tillbaka till. Vrid och zooma vyn som du vill ha den och klicka på {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} återställer den vanliga vyn snett framifrån höger. Det gäller för varje design i den här webbläsaren. En design som du öppnar igen öppnas ändå som du lämnade den.

{{ui:workspace.overhangAngle}} anger från vilken vinkel en yta räknas som överhäng när du slår på Visa överhäng i visningsmenyn: dessa ytor skraffas i rött och vitt. 30° är försiktigt, 70° räknar med stark utskriftskylning; 45° är vanligt startvärde. Medan de visas berättar en rad under vyn vad som är det brantaste överhänget och hur många cm² som behöver stöd.

{{ui:workspace.booleanTriangleLimit}} begränsar hur många trianglar ett importerat nät får ha när du skär, slår ihop eller tar snitt med det, eftersom allt beräknas i webbläsaren. Ett nät över gränsen bearbetas inte; förenkla nätet först eller höj gränsen om datorn orkar. En högre gräns kan frysa redigeraren i några sekunder.

### Mått: enheter, skala och fäststeg

Under {{ui:workspace.measurement}} ställer du in {{ui:workspace.units}}, i vilken enhet måtten visas ({{ui:workspace.scale}}: millimeter, centimeter eller meter i metriskt, tum eller fot i brittiskt måttsystem), hur många decimaler som visas ({{ui:workspace.accuracy}}), det {{ui:workspace.snapGrid}} som flytt och storleksändring fäster mot och dina egna fäststeg under {{ui:workspace.customSnapGrids}}.

Under {{ui:workspace.measurement}} i inställningarna ställer du in {{ui:workspace.units}}. Med {{ui:units.imperial}} visar layerling alla mått i tum, på formen, i egenskapspanelen, på måttbandet och linjalen. Fäststeget erbjuder då steg från 1/64 till 1 tum och plattans rutnät ritas i tum (1/8 till 1 tum, 1/4 tum från start) med grövre linje vid varje hel tum (med rutnätet på 1 tum vid varje fot). Under {{ui:workspace.inchFormat}} väljer du om tum visas som bråk som i Tinkercad (1 5/8, avrundat till 1/64 tum) eller som decimaltal (1.625) med så många decimaler som ställts in under {{ui:workspace.accuracy}}. Du kan skriva in vilket som, inklusive ”1 5/8”. Ett snabbt sätt att växla mellan millimeter och tum är den lilla omkopplaren **mm | in** (en tredje knapp {{icon:BrickUnitIcon}} visas när designen innehåller byggklossar eller använder enheten **stud**) bredvid {{ui:inspector.snapGrid}} längst ned i egenskapspanelen: den ändrar enhet, plattans rutnät och fäststeg för den aktuella designen precis som inställningarna.

Under {{ui:workspace.customSnapGrids}} på samma ställe lägger du till egna fäststeg: ett namn och ett mått i millimeter, till exempel ”Pin-delning 2,54 mm” för hålavstånd på kretskort, stiftlister och experimentkort, eller ”MX Key Unit” med 19,05 mm för tangentbordstangenter. Menyn för fäststeg erbjuder då måttet helt, halverat och i fjärdedelar (1 ×, ½ × och ¼ ×), så att former kan flyttas ett steg, ett halvt steg eller ett kvarts steg. Vill du bara ha själva måttet bockar du ur {{ui:workspace.customSnapGridParts}} bredvid; då visas bara det ena steget i menyn. Egna steg sparas med designen och följer med i {{ui:workspace.makeDefault}}. Menyn visar dem efter standardstegen, i listans ordning: dra ett steg i greppet framför det, flytta det med pilarna bredvid greppet, eller ordna alla på en gång från minst till störst med {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Bakåt i webbläsaren leder från en design till startsidan. Stäng av det om ett vippande scrollhjul eller en sidoknapp på musen av misstag kastar ut dig ur en design; Bakåt håller då designen öppen, och hemknappen lämnar den fortfarande. Så länge du håller mittknappen nedtryckt för att flytta vyn ignoreras Bakåt i vilket fall som helst.

{{ui:workspace.cornerRulerColor}}: vinkelhakens armar, delstreck och handtag får den här färgen i alla designer i den här webbläsaren. Utan en egen färg är de bruna i de ljusa färgtemana och orange i de mörka; den runda pilen i färgfältet återställer det.

{{ui:workspace.startWithCornerRuler}}: varje ny design i den här webbläsaren startar då med en vinkelhake i origo, se [Mäta och anteckningar](chapter:measuring-and-notes). Designer du redan har ändras inte, och en vinkelhake du tar bort från en design förblir borta. Under den erbjuder {{ui:workspace.startCornerRulerPlace}} {{ui:workspace.startCornerRulerPlace.origin}} eller {{ui:workspace.startCornerRulerPlace.plateCorner}}: vinkelhaken täcker då designens byggplatta, med hörnet längst fram till vänster.

### Arbetsyta: platta och skrivare

{{ui:workspace.printer}} ger arbetsytan måtten från din skrivares byggplatta och varnar för kroppar som sticker ut utanför, se [Utskrift](chapter:printing). {{ui:workspace.showPlateLabels}} skriver designens namn på plattan samt skrivarens namn och byggvolym när en skrivare är vald.

{{ui:workspace.printerPlay}} är utrymmet per sida som en utskriven tapp behöver för att snurra i ett utskrivet hål på din skrivare. {{ui:workspace.fitTestMake}} sätter ut passningstestet som mäter det på plattan, och spelrummet för nya lock, muttrar, gängade hål och andra former som passar i varandra, för kopplingarna i {{ui:editor.tool.split}} och för frigångskontrollen utgår sedan från det, se [Utskrift](chapter:printing). Värdet sparas i webbläsaren, inte i designen.

{{ui:workspace.size}} ger plattan egna mått med {{ui:workspace.width}} och {{ui:workspace.length}} i millimeter eller din valda enhet. Rutnätet går alltid genom origo så de grövre linjerna ligger alltid på axlarna oavsett plattans storlek.

### Arbetsyta: rutnät

{{ui:workspace.showGrid}} visar eller döljer rutnätet på plattan. {{ui:workspace.gridBlockSize}} ställer in avståndet mellan linjerna, och {{ui:workspace.gridMajorEvery}} avgör om den mörkare linjen kommer var 5:e eller var 10:e ruta; {{ui:workspace.gridMajorColor}} ger den linjen en egen färg som plattans kantlinje också får, liksom mittkorset så länge {{ui:workspace.showAxes}} är avstängt. {{ui:workspace.gridColor}} är färgen på de vanliga linjerna.

Varje linje i rutnätet växer sig bredare när du zoomar in, som i Tinkercad, och förblir synlig när du zoomar ut. Om du föredrar tunna linjer slår du av {{ui:workspace.gridLinesGrow}}, så håller sig linjerna en pixel tunna i varje zoomnivå precis som i skissläget.

Om rutnätet har försvunnit, till exempel för att det fick samma färg som plattan, återställer {{ui:workspace.resetGrid}} längst ned i området {{ui:workspace.workplane}} dess synlighet, färger, linjeavstånd och linjebredd till standard, både här och i det som sparats med {{ui:workspace.makeDefault}}.

### Standardvärden för former

Under {{ui:workspace.shapeDefaults}} väljer du en form med {{ui:workspace.shape}} och anger hur den börjar när du lägger till den: färg, bredd, längd och höjd. Färgen är densamma som {{ui:inspector.saveDefaults}} sparar i formens egenskaper. {{ui:workspace.useAppDefaults}} återställer formen till appens ursprungliga mått. Former med egna specialinställningar visar dem under {{ui:workspace.shapeDetails}}. Värdena gäller för nya former, inte för de som redan ligger på plattan. {{ui:workspace.customLimit}} sätter en egen maxgräns för hur stor handtagen och egenskaperna kan göra formen; lämnas det tomt gäller de vanliga gränserna.

### Sparad historik

Under {{ui:workspace.history}} anger reglaget {{ui:workspace.savedHistory}} hur många slutförda åtgärder som hålls kvar för Ångra efter att du sparat eller öppnat en design på nytt. Standarden är 100 åtgärder i en design. En lägre gräns kastar äldre ångra-steg i designen permanent.

## När layerling känns långsamt

layerling beräknar och ritar allt direkt i din webbläsare. På en äldre dator, med ett svagare grafikkort eller över flera stora skärmar kan vyn därför kännas seg. Det här hjälper:

- **{{ui:workspace.fastMode}}** under {{ui:workspace.appearance}} stänger med ens av allt som kostar mest i visningen: skuggor, kantlinjer på alla kroppar och kamerans tröghet. Dessutom ritas vyn bara i skärmens egen upplösning, vilket på högupplösta skärmar blir upp till fyra gånger färre pixlar. Dina vanliga inställningar ligger kvar och gäller igen så snart du slår av läget.
- **Kameran fortsätter snurra:** När du släpper musen efter att ha vridit fortsätter vyn en kort stund och saktar mjukt in. Det är avsiktligt, inte hack. Om du är van vid Tinkercad eller Fusion 360 stänger du av {{ui:workspace.cameraInertia}} under {{ui:workspace.controls}}, så stannar vyn omedelbart.
- **Enskilda reglage:** Utan snabbläget kan du också bara stänga av {{ui:workspace.showShadows}} eller {{ui:workspace.edgeLines}}.
- **Använd grafikkortet:** Öppna `chrome://gpu` i Chrome (i Edge `edge://gpu`). Vid ”WebGL” bör det stå ”Hardware accelerated”. Står det ”Software only” är hårdvaruacceleration avslagen i webbläsarens inställningar. I Windows kan du även välja ”Höga prestanda” för webbläsaren under Inställningar → System → Bildskärm → Grafik, så att den använder det riktiga grafikkortet och inte det svagare i processorn.
- **Förenkla stora importerade nät:** En modell med flera hundra tusen trianglar saktar ned alla vyer. Hur du tunnar ut den står i kapitlet om filer under ”Förenkla ett importerat nät”.
- **Stäng andra flikar:** Varje öppen layerling-flik och varje annan 3D-sida delar på samma grafikkort.
