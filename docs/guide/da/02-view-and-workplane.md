---
title: Visning og arbejdsplan
summary: Bevæge dig rundt i scenen, kigge lige på, og placere nye former på enhver overflade du vil.
---

## Bevæge dig rundt

Med musen:

| Hvad du gør | Hvad der sker |
| --- | --- |
| træk med højre knap | drej visningen |
| klik med højre knap | på en form, en menu med de mest brugte kommandoer: duplikér, hul eller solid, gruppér, skjul, lås, slet og mere; på tom plads Indsæt og Vælg alle |
| træk med midterste knap | flyt visningen |
| musehjul | zoom ind og ud |
| hold [[Ctrl]] / [[Cmd]] og træk med venstre knap | flytter også visningen (på en MacBook-trackpad: hold [[Cmd]] nede, tryk og træk); på en Mac drejer du i stedet visningen ved at holde Control nede, da Control-klik er højreklik på Mac |
| dobbeltklik på et tomt sted på arbejdsplanet eller ved siden af pladen | flytter visningen, så stedet kommer i midten; visningen drejer derefter om det |
| højreklik, derefter {{ui:contextMenu.centreView}} | flytter visningen, så stedet under markøren, på et legeme eller på arbejdsplanet, kommer i midten; visningen drejer derefter om det |

Det er layerlings egne museknapper; med {{ui:workspace.mouseScheme}} i indstillingerne skifter du dem til samme måde som Fusion, SolidWorks eller din slicer (se nedenfor).

Hvor hurtigt musehjulet zoomer sættes med {{ui:workspace.zoomSpeed}} i indstillingerne, under {{ui:workspace.controls}}: en skyder fra 1 til 14, 5 til at begynde med. Den gælder musehjulet, trackpad'en, to fingre på en berøringsskærm og zoom ved at trække; knapperne og tasterne [[+]] og [[−]] zoomer altid i de samme små trin. Et hak på et musehjul zoomer ens i alle browsere, en trackpad zoomer efter hvor langt du stryger. {{ui:workspace.panSpeed}} lige under sætter, hvor hurtigt visningen følger musen, når du flytter den, en skyder fra 1 til 9: ved 5, hvor den starter, bliver det punkt, du griber, under markøren.

**Musknapper som i din slicer.** Er du vant til Bambu Studio eller OrcaSlicer, sætter du {{ui:workspace.mouseScheme}} i indstillingerne, under {{ui:workspace.controls}}, til {{ui:workspace.mouseSchemeSlicer}}. Et træk med venstreknap på tom plads drejer så visningen, højreknappen flytter den som midterknappen gør, og Shift med et træk med venstreknap tegner en markering. Et træk på en form flytter den stadig, og et kort højreklik åbner stadig menuen. I en skitse flytter højreknappen også visningen.

**Musknapper som i dit CAD-program.** layerlings egen opsætning er den fra Tinkercad og Onshape: Højreknappen drejer visningen, midterknappen flytter den. Med {{ui:workspace.mouseSchemeFusion}} flytter midterknappen visningen, drejer den med Shift og zoomer med Ctrl og Shift. Med {{ui:workspace.mouseSchemeSolidWorks}} drejer midterknappen visningen, flytter den med Ctrl og zoomer med Shift. Træk op for at komme tættere på og ned for at komme længere væk. Højreknappen drejer visningen i begge, hjulet zoomer som altid, og venstreknappen markerer og flytter. En skitse ligger fladt, så dér flytter midterknappen den altid.

**3D-mus.** En SpaceMouse eller en anden 3D-mus drejer, flytter og zoomer i 3D-visningen: skub kuppelen væk for at zoome ind, glide den for at flytte visningen, vip den frem eller tilbage for at vippe visningen, og drej den for at dreje visningen rundt. Visningen forbliver altid vandret, så det flytter den ikke at vippe kuppelen til venstre eller højre. I indstillingerne, under {{ui:workspace.controls}}, klikker du på {{ui:workspace.spaceMouseConnect}} og vælger enheden i det vindue, browseren åbner; den husker valget, så det skal bare gøres én gang. Det virker i Chrome og Edge, som kan nå sådanne enheder; Firefox og Safari kan ikke. Føles en retning forkert, så sæt kryds ved den under knappen: flyt til siderne, flyt op og ned, zoom, vip eller drej. Nogle 3D-mus finder browseren også som en spilcontroller; layerling tager så musen i brug af sig selv, så snart du flytter hætten, uden et klik på {{ui:workspace.spaceMouseConnect}} efter en genstart. En mus, der bruges som spilcontroller, husker sine afkrydsede retninger adskilt fra dem, der gælder efter {{ui:workspace.spaceMouseConnect}}, fordi nogle enheder kører omvendt dér; en linje under felterne siger, hvornår musen læses på den måde. Hvor hurtigt den flytter visningen, indstiller du med skyderen {{ui:workspace.spaceMouseSpeed}} under felterne; {{ui:workspace.zoomSpeed}} og {{ui:workspace.panSpeed}} gælder kun for den almindelige mus.

**3D-mus via 3DxWare.** Med 3DxWare, driveren fra 3Dconnexion, virker 3D-musen i alle browsere, også Firefox og Safari. Sæt hak i {{ui:workspace.spaceMouse3dx}} under {{ui:workspace.controls}}; i Firefox og Safari er der hak fra starten. Linjen under fortæller, om 3DxWare blev fundet; kører det, men findes det ikke, så åbn én gang den side, linjen nævner, og godkend dens certifikat. Mens 3DxWare er forbundet, flytter det visningen, og musen læses ikke også på de andre måder. De vendte retninger og {{ui:workspace.spaceMouseSpeed}} virker oven på 3DxWares egne indstillinger; de vendte retninger holdes adskilt for denne måde. Musens knapper kan køre layerlings kommandoer: indstil dem i 3DxWares indstillinger under Layerling, hvor værktøjslinjens kommandoer og visningerne, som visningen ovenfra, tilbydes. 3DxWares egne visningsknapper drejer visningen som visningskuben. Er der noget galt med bevægelsen, hjælper {{ui:workspace.spaceMouseReport}} samme sted: tryk på {{ui:workspace.spaceMouseReportRecord}}, bevæg musen i 10 sekunder, derefter {{ui:workspace.spaceMouseReportSave}}, og vedhæft filen til din fejlrapport, optaget én gang med {{ui:workspace.spaceMouse3dx}} markeret og én gang uden. I 3DxWares indstillinger for Layerling er Object Mode den rette navigationstilstand til arbejde med dele: de andre tilstande flyver kameraet gennem scenen og kan være alt for hurtige. Flytter 3DxWare visningen for hurtigt, siger en besked det. Vippet fortsætter hen over toppen; med {{ui:workspace.spaceMouseStopAtTop}} sat til ender det lodret ovenfra og nedefra, som med musen.

![Siden Betjening i indstillingerne, rullet ned til 3D-musen: "Rapport om et problem" fortæller, hvad filen kommer til at indeholde, med knappen Optag nedenunder.](shot:space-mouse-report)

På en tablet eller telefon zoomer to fingre (spred og knib) og flytter visningen (glid sammen). Én finger på tom plads drejer visningen, og et tryk dér rydder markeringen; på en form eller et håndtag arbejder den på designet, ligesom venstre museknap. For at dreje med én finger, slå {{ui:camera.touchRotate}} til i visningsbjælken. Den kontakt vises kun på enheder med en berøringsskærm.

En tegneplade med en pen opfører sig som en mus: spidsen er venstre knap, sideknappen på pennen er højre knap, til at dreje visningen og til menuen. Pladens genvejstaster kan sættes i dens driver til layerlings [tastaturgenveje](chapter:shortcuts).

**På en tablet: arbejd med en stylus, hvis du kan.** Spidsen er langt finere end en fingertip og dækker ikke det, du sigter på, så små punkter, tynde linjer og håndtag i en skitse samt målepunkter og kanter rammes præcist, og længere arbejde er mindre trættende. layerling lader allerede en finger nå lidt længere ud til punkter, linjer, håndtag og kanter end en musepeger gør, men en stylus er stadig den mest præcise vej. Det gælder en pen, som tabletten kender som en pen (en S Pen, en Apple Pencil og lignende). En almindelig stylus med gummispids tæller som en finger for skærmen og er ikke finere end en. En sådan pen griber håndtagene ved en markering kun dér, hvor de er, som en mus, ikke på en fingers afstand. Med finger eller pen flytter en skyder sig kun, når du tager fat i dens knap og trækker sidelæns: et stryg, der begynder et andet sted på bjælken, ruller panelet og lader værdien være.

Der er ingen højre museknap på en tablet: hold en finger stille på en form eller på tom plads i et halvt sekund, så åbner den menu, som et højreklik åbner, med **Vælg alle** på tom plads. **Vælg flere** i samme menu erstatter Shift på en tablet: hvert tryk på en form lægger den så til markeringen eller tager den ud igen, indtil du trykker på tom plads eller trykker [[Esc]]; en finger på tom plads drejer stadig visningen. Håndtagene rundt om en valgt form kan du gribe med en finger lidt ved siden af dem.

### Visningskuben

Kuben øverst til venstre viser hvor du kigger. Et klik på en af dens sider springer til den lige visning fra top, bund, for, bag, venstre eller højre. Et klik på et hjørne af kuben kigger på modellen diagonalt fra det hjørne, og et klik nær en kant kigger fra den kant, mellem to sider; stedet lyser op mens markøren er på det. Taltasterne [[1]] til [[6]] giver også de lige visninger. Hold [[Shift]] med dem og visningen zoomer også til markeringen, ligesom [[Shift]]+[[F]].

Træk i kuben for at dreje visningen rundt, ligesom at trække med højre museknap. Med intet valgt drejer piletasterne også visningen: 15° pr. tryk, 90° med [[Shift]], 1° med [[Alt]]. De drejer modellen den vej de peger - [[→]] drejer dens forside til højre, [[↑]] vipper dens forside opad. Med [[Ctrl]] holdt nede flytter pilene i stedet visningen hen over skærmen: en tiendedel af billedet pr. tryk, halvdelen med [[Shift]] oveni. Modellen flytter sig den vej, de peger. Hvis noget er valgt, flytter pilene det; klik på tom plads først for at dreje visningen. På en berøringsskærm virker dette med én finger, uden at slå {{ui:camera.touchRotate}} til.

Det følgende gælder kun, når {{ui:workspace.viewCubeLocksSideView}} er slået til i indstillingerne under {{ui:workspace.appearance}}; fra start er den slået fra. Et klik på en side af kuben, eller en af tasterne [[1]] til [[6]], låser også visningen til den side, så dele kan rettes ind: siden vises fladt, uden perspektiv, og visningen drejer ikke længere; panorering og zoom virker stadig. En lås på kubens hjørne viser det. [[Esc]], et klik på låsen eller den samme side igen går tilbage til visningen, du havde før. {{ui:camera.home}}, et hjørne eller en kant af kuben, at trække i kuben og piletasterne ophæver den også, uden at gå tilbage.

### Visningsbjælken

Ved venstre kant sidder en smal bjælke. Alle dens knapper oppefra og ned på én gang; knappen over tabellen udskriver tabellen på ét ark til at have ved computeren, eller gemmer den som PDF:

{{print-table}}

| | Knap | Hvad den gør | Tast |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Hele scenen i visningen | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomer til markeringen; uden markering hele scenen | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoomer et trin ind | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zoomer et trin ud | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Én finger drejer visningen, også på en figur (kun berøringsskærme) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Hvilke håndtag en finger når: alle, flytning, størrelse, drejning eller ingen (kun berøringsskærme) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Flad visning uden perspektiv, eller tilbage | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | En anden visning i sit eget vindue |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Rullepaneler, der skubber visningen |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Skjuler pladen med gitteret for at se nedefra |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Hvor meget der tegnes omkring modellen: noter, mål, gitter og mere | [[V]] holdt nede viser alt |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Lægger arbejdsplanet på en flade | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | En skitse fra omridset af en flade, du klikker på |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | En skitse fra omridset af markeringen |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Drejer visningen lige ind på arbejdsplanet | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Skjuler arbejdsplanet på en flade (kun mens det ikke ligger på sin normale plads på grundpladen) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Lægger arbejdsplanet tilbage på grundpladen (kun mens det ikke ligger på sin normale plads dér) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Skærer visningen op for at se ind |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Måler mellem punkter og kanter |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Lægger en vinkel med skala mod et hjørne |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Måler en vinkel mellem punkter eller flader, eller for en linje mod akserne |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Sætter en note på designet | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Viser eller skjuler noterne og referencepunkterne | [[Shift]]+[[N]] |

Nogle knapper står kun der, hvor de kan bruges: de to til fingre på en berøringsskærm, den anden visning på en computer, og øjet og pilen for arbejdsplanet, mens det ikke ligger på sin normale plads på grundpladen. Med {{ui:workspace.measureBar}} slået til står målebånd, vinkel og vinkelmåler i en bjælke for sig i stedet (snitvisningen flytter kun derover, når visningsbjælken er skjult).

Mere udførligt:

- {{ui:camera.home}} bringer hele scenen tilbage i visningen. Tasten er [[Home]]; [[F]] gør det også, når intet er markeret.
- {{ui:camera.focusSelection}} zoomer til markeringen ([[F]] eller [[Shift]]+[[F]]); med intet markeret bringer den hele scenen i visningen, som [[F]] gør.
- {{ui:camera.zoomIn}} og {{ui:camera.zoomOut}} zoomer skridt for skridt, ligesom tasterne [[+]] og [[−]].
- {{ui:camera.orthographic}} skifter til en flad visning hvor parallelle kanter forbliver parallelle. Til måling og justering af kanter er det ofte mere behageligt end perspektivvisningen. [[O]] skifter frem og tilbage, og endnu et klik vender tilbage.
- {{ui:camera.secondView}} åbner en anden visning af designet i sit eget vindue, beskrevet nedenfor. Et klik mere lukker det.
- {{ui:camera.showScrollbars}} viser et rullepanel langs bunden af visningen og et langs dens højre kant. Hvert panel vises kun, når pladen eller en del rækker ud over visningen i dets retning. Træk i et panel for at skubbe visningen jævnt, klik på en pil i enden for at flytte den en smule (hold for at fortsætte), eller klik ved siden af panelet for at flytte næsten en hel visning. Intet drejer, og i modsætning til piletasterne virker panelerne også, mens en del er valgt - praktisk tæt på små detaljer. Et klik mere skjuler dem; {{ui:workspace.startWithScrollbars}} i indstillingerne afgør, om et design åbner med dem. Denne browser husker desuden valget.
- {{ui:camera.hideWorkplane}} (øjet over et gitter) skjuler pladen med sit gitter, så du kan se undersiden af et design nedefra. Kun visningen ændres: nye former lander stadig på arbejdsplanet. Endnu et klik viser den igen. Med et arbejdsplan på en flade hedder den {{ui:camera.hideBuildPlate}} og skjuler kun byggepladen: arbejdsplanet på fladen bliver, det har sit eget øje, {{ui:camera.hideFaceWorkplane}}. Det er også en kommando i kommandosøgningen, så en tast, du selv vælger, kan skifte den.
- {{ui:camera.placeWorkplane}}, målebåndet og vinkelmåleren er deres egne værktøjer, dækket nedenfor og i [Måling og noter](chapter:measuring-and-notes).

Den lille pil helt øverst på bjælken skjuler den hvis den er i vejen. Den samme knap kan trækkes, så bjælken flyttes rundt i editoren, også i en skitse; et dobbeltklik sætter den tilbage. 3D-forhåndsvisningen af en revolvering flyttes på samme måde med sin titel.

{{ui:workspace.viewBarButtons}} i indstillingerne tager knapper, du aldrig bruger, ud af bjælken: en markering for hver knap, og {{ui:workspace.ribbonShowAll}} henter dem alle tilbage. Tasterne og kommandosøgningen kører stadig det, du har taget ud.

Når visningen ikke er høj nok til bjælken i én kolonne, stiller bjælken sig i to, så ingen knap havner under den nederste kant. Større betjeningselementer ({{ui:workspace.toolbarSize}}) kræver mere højde; med {{ui:workspace.measureBar}} slået til er bjælken tre knapper kortere og bliver i én kolonne på en lavere visning.

Et design åbner som du forlod det: visningens vinkel, zoom og position gemmes med det i denne browser, så du fortsætter hvor du stoppede, også efter at have trykket Hjem eller lukket siden. En gemt fil (.lyl) tager visningen med sig, så den åbner i den andre steder også. Visningen er ikke del af fortryd-historikken.

Du kan også gemme fire af dine egne visninger i hvert design. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] eller [[Shift]]+[[0]] gemmer visningen præcis som den er - vinkel, position, zoom, og flad eller perspektiv - under den tast, og tasten alene ([[7]], [[8]], [[9]] eller [[0]]) henter den tilbage. En besked øverst til venstre bekræfter at den er gemt; gemmer du igen under samme tast, erstattes visningen. Ligesom visningen ovenfor bliver de gemte visninger hos designet i denne browser og følger med i en gemt fil (.lyl); de er ikke del af fortryd-historikken.

### Detaljeniveau

{{ui:detail.title}} i visningsbjælken åbner en skyder for, hvor meget der tegnes omkring din model, fra {{ui:detail.level5}} til {{ui:detail.level1}}. {{ui:detail.level4}} udelader noterne og pladens etiketter, {{ui:detail.level3}} også referencepunkterne, afstandene under flytning og til nulpunktet samt højden over pladen, {{ui:detail.level2}} også målene ved markeringen, snaplinjerne og aksepilene, og {{ui:detail.level1}} også gitteret. {{ui:detail.distances}} omfatter afstandene under flytning, til nulpunktet og højden over pladen, mens {{ui:detail.dimensions}} omfatter markeringens målefelter (bredde, dybde, højde) og vinklerne.

![Vinduet til detaljeniveau: skyderen øverst og under den en kontakt til hvert element, der tegnes rundt om modellen.](shot:detail-level)

Under skyderen har hver af dem sin egen kontakt; ændrer du en, hedder niveauet {{ui:detail.own}}. {{ui:detail.handles}}, firkanterne og pilene ved markeringen, bliver på alle niveauer, indtil du slår dem fra her. Det, du slår fra i indstillingerne, er fra på alle niveauer. Holdes [[V]] nede, vises alt et øjeblik, også det, som [[Q]] og [[Shift+Q]] har skjult. Et felt, du klikker på imens, bliver åbent, når du slipper. Kun visningen ændres: snap og måling virker videre, målebåndets målinger bliver altid stående, og hverken designet eller en eksport ændres. Skitsen har sin egen skyder til noter, andre deles kanter, mål og gitter, og denne browser husker begge.

### En anden visning i sit eget vindue

{{ui:camera.secondView}} åbner et vindue, der viser det samme design gennem sit eget kamera, så du kan se det fra to sider på én gang - forfra, for eksempel, mens du arbejder ovenfra. Hver ændring, du laver i editoren, vises der med det samme; selve designet ændres kun i hovedvinduet, og håndtagene bliver også der. I det andet vindue drejer musen og visningskuben dets visning som her, og det gør tasterne også: [[1]] til [[6]], [[F]], [[Home]], [[O]], [[+]] og [[−]], piletasterne til at dreje ([[Alt]]: 1°) og [[Ctrl]] med pilene til at skubbe. [[F]] zoomer der ind på det, der er valgt i editoren. Designets fire gemte visninger virker der også: [[7]], [[8]], [[9]] og [[0]] henter dem tilbage, og [[Shift]] med en af disse taster gemmer vinduets visning under den - for begge vinduer. Dets egen visningsbjælke har {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} og {{ui:camera.hideWorkplane}}, og de virker kun på det vindue. Vinduet åbner, hvor du forlod det, i samme størrelse, og lukker sammen med editoren. På telefoner og tablets vises knappen ikke.

## Kigge indeni: snitvisningen

{{ui:camera.sectionView}}, skæreværktøjet under arbejdsplanets knapper, skærer visningen op langs et plan så du kan tjekke vægge, hulrum og dele der passer ind i hinanden. Intet skæres for alvor: designet, dets filer og hver eksport forbliver hele. Hvor planet går gennem et legeme, er snittet fyldt med legemets farve, lidt mørkere, og et hul i det forbliver tomt, så du kan se fast fra hult; den fyldte flade dukker op et øjeblik efter, at planet står stille. Under {{ui:camera.sectionCutFace}} vælger du, hvordan snittet ser ud: {{ui:camera.sectionCutFaceHatch}}, standarden, skraverer det som en tegning, og et legeme inde i et andet er skraveret den anden vej, så de to skiller sig ud; {{ui:camera.sectionCutFaceFill}} udfylder det ensfarvet; {{ui:camera.sectionCutFaceOpen}} lader det være åbent, og du ser ind i legemets skal. Valget gælder for alle designs.

![Værktøjsvinduet Snitvisning ved siden af et legeme, der er skåret op langs X-aksen: snittet viser hullet indeni.](shot:section-view)

- Vælg den akse planet står på tværs af: X (bredde), Y (dybde) eller Z (højde), som i positionsfelterne. Planet starter i midten af dit design.
- {{ui:camera.sectionOrientation}} bestemmer, hvad disse akser følger. {{ui:camera.sectionOrientationWorld}} bruger designets akser. {{ui:camera.sectionOrientationWorkplane}} bruger arbejdsplanets: Z skærer så parallelt med det, X og Y på tværs, og positionen tælles fra dets origo. Ligger arbejdsplanet på en skrå flade, skærer du altså parallelt med den flade, og snittet følger med, når du flytter arbejdsplanet. {{ui:camera.sectionOrientationView}} vender planet mod skærmen: det fjerner det, der ligger foran, og med skyderen skubber du det dybere ind i designet i blikretningen, for eksempel for at nå en skjult del og klikke på den. Drejer du derefter visningen, drejer snittet med; zoom og flytning af visningen lader det blive, hvor det er. Slå {{ui:camera.sectionFollowView}} fra for at holde snittet stille og se snitfladen fra siden.
- {{ui:camera.sectionMoveWithCamera}}, under {{ui:camera.sectionFollowView}} og slået fra i starten, flytter snittet som i Blender: Det holder sin afstand foran kameraet, så når du zoomer ind, skærer det dybere, og positionen er denne afstand. Så længe et snit er slået til, flytter tasterne `[` / `]` det 1 mm tilbage eller dybere ([[Shift]] / `{` `}`: 10 mm), og [[Alt]] med musehjulet gør det samme, med panelet åbent eller lukket; mens malerpenslen er fremme, hører tasterne til penslen.
- {{ui:camera.sectionCoarse}} flytter planet hen over hele designet, {{ui:camera.sectionFine}} flytter det lidt til hver side fra hvor det står, for tiendedele millimeter. Du kan også taste positionen.
- {{ui:camera.sectionTop}} og {{ui:camera.sectionBottom}} ved positionen lægger planet lige inden for toppen eller bunden af markeringen, eller af hele designet, hvis intet er markeret, for eksempel for at måle lige ved en kant. På X og Y og med visningens akser hedder de {{ui:camera.sectionMax}} og {{ui:camera.sectionMin}}.
- Knappen ved siden af akserne viser den anden side af snittet, {{ui:camera.sectionReset}} sætter planet tilbage i midten, og {{ui:camera.sectionShowPlane}} skjuler det blå plan.
- Du kan klikke og vælge hvad snittet lægger åbent, indvendige vægge inkluderet.
- {{ui:camera.sectionWorkplane}} lægger arbejdsplanet på snittet. Det ligger på snitplanet og vender ud af den form der bliver, ligesom den flade et snit efterlader. Hvis du så skifter til skitsen, starter den præcis dér, og det svage omrids viser snittet, som du kan tegne langs og snappe til. Det er sådan du skitserer et låg der passer til det hulrum du åbnede med snittet, for eksempel. Knappen ved siden af akserne vælger hvilken side der bliver, og dermed hvilken vej arbejdsplanet vender. Du lægger arbejdsplanet tilbage på grundpladen som sædvanligt.
- {{ui:camera.sectionSketch}} starter en ny skitse lige på snittet, hvor snittets omrids allerede ligger som linjer: et hul kommer ind som en ægte cirkel, et afrundet hjørne som en bue. Ret dem, slet det, du ikke skal bruge, tegn videre og afslut: formen vokser ud af snittet mod den side, der er skåret væk, så en del, der skal passe til en anden, som et låg, en indsats eller en pakning, starter med netop den dels omrids. Knappen ved siden af akserne vælger den side. Som ved SVG'en tæller kun synlige former, og huller er allerede trukket fra.
- {{ui:camera.sketchFromFace}}, knappen ved siden af {{ui:camera.placeWorkplane}}, gør det samme med ét klik, uden snitvisning: klik på den, og klik så på en plan flade af en del. En ny skitse begynder på den flade med dens omrids og hvert hul i den, hullerne som ægte cirkler; kun den del, du klikkede på, tæller. Afslut den, og formen vokser ud af fladen, så en plade eller et låg, der skal passe til en anden dels skruehuller, starter fra netop de huller. [[Esc]] eller et klik mere på knappen annullerer. Fladen er det, der hænger sammen over kanter: andet i samme plan, fx en anden flade, der kun rører den i et hjørne, eller et snit, planet ville lægge længere inde gennem delen, kommer ikke med.
- {{ui:camera.sketchFromOutline}}, ved siden af, tager hele objekter i stedet for én flade: vælg et eller flere og klik på den. Deres omrids, set lige ned på arbejdsplanet, bliver en ny skitse på arbejdsplanet, med de huller der går helt igennem. Ligger arbejdsplanet på pladen, er det omridset ovenfra; læg først arbejdsplanet på en sideflade for at få visningen fra den side. Skjulte objekter bliver udenfor, og et valgt hul skærer de andre som ved eksport.
- {{ui:camera.sectionMeasure}} måler direkte på snittet: omridset vises i blåt, og to klik på det giver afstanden, plus dens dele langs planets to akser. Begge punkter snapper til omridset, hjørner først. Når det andet klik lander hvor som helst på den modsatte væg, snapper det vinkelret på det første punkt - så du aflæser vægtykkelse, mellemrum og frirum uden at sigte præcist. Et tredje klik starter den næste måling, [[Esc]] afslutter målingen. Så forsvinder punkterne også og kommer ikke igen næste gang; knappen med skraldespanden ved tallet sletter punkterne uden at afslutte målingen. Flytter du planet ryddes målingen. På et rundt omrids, som et snit gennem en cylinder eller et hul, markerer et lille kryds centrumet, og centrumet snapper også. Klik på et punkt på cirklen, og gå så tæt på det modsatte punkt: det andet klik lander lige over for centrumet, og tallet læses Ø, diameteren. Fra centrumet til et punkt på cirklen får du R, radiusen. Ligger det første punkt på en cirkel, viser en stiplet ring punktet over for det, og det fanger markøren fra lidt længere væk.
- {{ui:camera.sectionExportSvg}} gemmer omridsene på skæreplanet som en SVG i 1:1, til en laser, en plotter, en skabelon eller en pakning. Et X-snit ses fra højre, et Y-snit forfra, et Z-snit oppefra. Som i eksporten kommer kun synlige former med, huller er allerede taget af, og former med samme farve samles til ét omrids. Hver farve forbliver sin egen sti uden fyld, så lasersoftware holder dem adskilt som lag.

Værktøjsvinduet hænger på sin knap. Hvis det dækker noget, så træk det i dets titellinje hvor som helst på arbejdsplanet; det åbner dér næste gang også. Dobbeltklik på titellinjen eller slip det ved knappen for at sætte det tilbage.

X og [[Esc]] lukker vinduet; med en måling i gang afslutter [[Esc]] den først. Snittet bliver, indtil du slår det fra med {{ui:camera.sectionActive}}, klikker på dens knap i bjælken mens vinduet er åbent, eller går tilbage til designoversigten. Mens det er tændt, er dens knap markeret. Alt hvad du placerer på den side der er skåret væk, vises først når du slår snittet fra. En tablet har ingen [[Esc]], så der har vinduet to knapper mere: {{ui:camera.sectionBack}} afslutter målingen, hvis en kører, og lukker ellers vinduet, og {{ui:camera.sectionConfirm}} lukker vinduet i ét skridt. En computer viser dem ikke.

## Arbejdsplanet

Nye former justeres med arbejdsplanet. Til at starte med er det grundpladen med gitteret. Men du kan lægge det på enhver overflade, for at placere noget på en side eller en skrå flade.

1. Tryk [[W]] eller klik på {{ui:camera.placeWorkplane}}.
2. Flyt musen over en flade på en form. Den lyser op.
3. Et klik lægger arbejdsplanet der. Alt hvad du tilføjer nu sidder på den flade.

![Arbejdsplanet på en kiles skrå flade: gitteret følger hældningen, og den nye cylinder står vinkelret på det.](shot:workplane-on-slope)

Klik på den tomme plade i stedet, og arbejdsplanet er det normale igen: hele pladen med sit gitter, nulpunktet i midten. Hold [[Alt]] nede, mens du klikker, og arbejdsplanet ligger fladt på det sted du klikkede, på snapgitteret. Nye former og en færdig skitse, også en revolveret, vises så dér i stedet for i midten af pladen. Mens arbejdsplanet ligger fladt på pladen sådan, viser pladen kun sit omrids: to gitre i samme plan ville lave et flimrende mønster.

På en flade snapper arbejdsplanets nulpunkt ellers til gitteret. Klik tæt på et hjørne af fladen og det sidder præcis på det hjørne. Tæt på en kant ligger det på kanten, og gitteret flugter med det; det er sådan du med vilje vælger gitterets vinkel. Uden et hjørne eller en kant løber gitteret på en liggende flade parallelt med formen, så på en vendt kasse er det vendt med den.

Mens du placerer det, returnerer et klik ved siden af pladen eller [[Esc]] arbejdsplanet til grundpladen. Hurtigere er {{ui:camera.resetWorkplane}}: knappen med pilen nedad sidder i visningsbjælken under øjet mens arbejdsplanet ikke ligger på sin normale plads. [[Shift]]+[[W]] lægger det direkte på oversiden af det valgte legeme. [[Alt]]+[[W]] lægger det altid tilbage på grundpladen, uanset om noget er valgt. Holder du [[Shift]] mens du klikker, peger planet den anden vej.

Mens et arbejdsplan ligger på en flade, dukker et øje op ved siden af {{ui:camera.placeWorkplane}}. Det skjuler arbejdsplanet uden at droppe det, for et klart blik på designet: nye former lander stadig på den flade, og rotation drejer stadig omkring det. Et klik på øjet viser det igen, og det samme gør et nyt arbejdsplan. En kasses størrelseshåndtag følger også et arbejdsplan, der står på en af dens sider: hjørne- og sidehåndtagene ligger på den flade, og hvert af dem ændrer det mål af kassen, der løber langs det. Håndtaget midt på fladen ændrer målet på tværs. Flere valgte legemer følger også et arbejdsplan på en væg, en underside, en skråning eller drejet på en flade: de vokser langs dets akser, som du trækker i håndtaget, og bliver på den flade, de står på, også med indtastede mål.

Vil du se lige ind på arbejdsplanet, så tryk [[P]] eller klik på {{ui:camera.lookOntoWorkplane}} ved siden af {{ui:camera.placeWorkplane}} i visningsbjælken. Visningen drejer, til du ser planet lige forfra, fra den side nye former vokser mod, med dets nulpunkt i midten. På grundpladen er det visningen ovenfra.

## Byggeplader

Når et design rummer mere, end én plade kan printe, for eksempel en æske med låg og indsatser, kan det få flere byggeplader. Klik på {{ui:editor.tool.buildPlates}} i gruppen {{ui:editor.group.arrange}}, eller vælg {{ui:plates.moveTo}} i menuen ved et højreklik på et legeme. Nederst i visningen kommer en linje med én knap pr. plade; tallet på den siger, hvor mange legemer der står på pladen.

![To byggeplader ved siden af hinanden, med ét legeme på hver.](shot:build-plates)

- Hver plade er lige så stor som arbejdsfladen, og pladerne ligger side om side til højre for den første, 20 mm fra hinanden. Et legeme hører til den plade, midten af dets grundflade står på, så trækker man det over, står det på den anden plade. Et design har op til 12 plader.
- Et klik på en plade i linjen viser den, og nye former, importerede filer og indsatte dele lander så på den. {{ui:plates.showAll}} viser dem alle. Et dobbeltklik på en plade eller {{ui:plates.rename}} giver den et navn som "Låg", der står skrevet på pladen. Et dobbeltklik på en anden plade i 3D-visningen eller {{ui:contextMenu.centreView}} gør den til den aktive plade.
- {{ui:plates.selectBodies}}, knappen efter {{ui:plates.remove}}, vælger alle synlige legemer på den aktive plade. Sådan kommer en hel plade over i et andet design: vælg den, tryk [[Ctrl]]+[[C]] for at kopiere eller [[Ctrl]]+[[X]] for at tage den ud, åbn det andet design, klik på pladen, den skal på, og tryk [[Ctrl]]+[[V]]. Delene lander på den plade, lagt ud som før. [[Delete]] tømmer pladen i stedet.
- En ny skitse på pladen begynder også på den aktive plade: skitsefladen viser den plade med legemerne på den, og det færdige legeme står der.
- {{ui:plates.moveLeft}} og {{ui:plates.moveRight}} ændrer rækkefølgen, og legemerne følger med deres plade. {{ui:plates.remove}} fjerner den aktive plade; dens legemer kommer på den første plade samme sted. Den næste plade, eller den foregående, hvis det var den sidste, bliver aktiv, og visningen drejer hen til den.
- {{ui:plates.hide}} skjuler eller viser alle legemer på den aktive plade sammen med selve pladefladen ved flere plader, i ét fortrydelsestrin ([[Ctrl]]+[[Z]]). [[Shift]] og klik skjuler alle andre plader eller henter dem tilbage; skjulte legemer eksporteres ikke.
- {{ui:plates.arrange}} lægger de markerede legemer, eller alle, ud række for række på pladerne, de største først, 5 mm fra hinanden, og tilføjer plader, så længe der er brug for dem. Et legeme, der er større end en plade, bliver stående.
  En markering starter på den plade, den står på, eller på den aktive plade, når den ligger på flere, og fortsætter på de følgende plader, aldrig tilbage på tidligere; hvad der ikke finder plads, bliver stående.
- {{ui:plates.perRow}}, listen ved siden af, bestemmer, hvor mange plader der står i en række: otte plader kan stå som to rækker med fire. Næste række ligger foran, og legemerne flytter med deres plade; Fortryd gendanner rækkerne og legemerne samlet.
- {{ui:plates.export}} skriver den aktive plade som 3MF med ét klik, under pladens navn og uanset hvad der er markeret. [[Shift]] og et klik åbner eksportvinduet med den plade valgt, til et andet format.
- Med en valgt printer kontrolleres hvert legeme mod sin egen plade, og byggehøjden regnes fra det laveste legeme på den plade. En plade med et legeme, der ikke passer, viser sit tal med rødt.
- I egenskaberne regnes både X og Y fra midten af legemets egen plade.

Eksportvinduet tilbyder så {{ui:export.plates}}: alle plader i én fil, side om side som i designet; én fil pr. plade (STL, 3MF og OBJ), ved download pakket i en ZIP og med {{ui:export.saveToShared}} skrevet i mappen som enkelte filer; eller en enkelt plade, sat hvor den første plade er. En slicer åbner hver fil som én plade, så vil man printe pladerne efter hinanden, tager man filerne pr. plade. I OrcaSlicer lægger “Arrange” i en 3MF med alle plader legemer, der ikke kan stå sammen på én plade, på hver sin plade. At flytte legemer mellem plader, fordele dem, ændre rækkefølgen og fjerne en plade kan fortrydes; at tilføje en tom plade og navngive en plade gemmes med designet uden et fortryd-trin.

## Gitter og snap

Gitteret viser pladens størrelse. Nederst til højre er **snap-trinnet**: flytning og skalering snapper i trin af den størrelse, for eksempel 1 mm. Gør det mindre til fint arbejde og større til grov arrangering. {{ui:editor.tool.snapToGrid}} i båndet flytter de valgte former bagefter hen på det nærmeste gitterkryds. Mens der flyttes, snapper former også til andre former, se [Valg og arrangering](chapter:select-and-arrange). Uden musen: [[Alt]]+[[1]] til [[Alt]]+[[0]] vælger den post i menuen med det nummer ([[Alt]]+[[1]] slår snapping fra), og [[,]] og [[.]] gør trinnet ét trin finere eller grovere. Det virker i en skitse også.
Et kort klik med den midterste museknap, uden at flytte musen, åbner menuen med snap-trin lige ved markøren, også i en skitse; træk med den midterste knap holdt nede flytter stadig visningen. I 3D-editoren har dens titellinje også knappen mm / in, så du skifter mellem millimeter og tommer uden at lukke den.

> **Tip:** Stop med at dreje visningen når du sætter dele helt præcist sammen. Brug taltasterne til at gå til den lige visning fra top eller for og tryk [[O]] for den flade visning. Så ser du straks om to kanter virkelig flugter.
### Indstillingsvinduet

Tandhjulet i titellinjen ({{ui:editor.workspaceSettings}}) åbner indstillingerne. Til venstre er ni områder: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} og {{ui:backups.settingsTitle}}. En ændring gælder med det samme. {{ui:workspace.makeDefault}} nederst gemmer de aktuelle indstillinger som standard, så et nyt design starter med dem. En fil du åbner bringer sine egne indstillinger med; {{ui:workspace.useMyDefault}} ved siden af den lægger dine gemte farver, dit gitter, præcision, snap-gitter og resten på det åbne design, mens enheder og skala bliver som de er (præcision og snap-gitter følger med, når enhederne er de samme). Står der en printer i din standard, kommer den med sin pladestørrelse; ellers beholder designet sin plade og sin printer. {{ui:workspace.close}} øverst til højre lukker vinduet. Det her gennemgår indstillingerne én for én. På startsiden åbner {{ui:dashboard.settings}} øverst det samme vindue uden et design: der går hver ændring direkte ind i din standard for nye designs, og knapperne, der flytter indstillinger mellem et design og standarden, er udeladt. De områder, der hører til denne browser, f.eks. {{ui:backups.settingsTitle}}, findes også der; kun det, der kræver et åbent design, mangler: listen over tidligere versioner, listerne over båndets knapper og favoritter, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} og optagelsen af 3D-musen.

{{ui:profiles.title}} ovenover husker flere sæt indstillinger, for eksempel ét pr. printer. {{ui:profiles.save}} gemmer vinduets indstillinger under et navn, op til tolv i denne browser; {{ui:profiles.apply}} lægger dem på det åbne design ligesom {{ui:workspace.useMyDefault}}, inklusive printeren med dens plade og gribetrinnet. Indstillingsfilen tager dem med.

{{ui:workspace.exportSettings}} gemmer vinduets indstillinger i en fil (layerling-settings-<dato>.json): farver, gitter, skygger, kamera og standardværdier for former sammen med tema, værktøjslinjens størrelse, visningskubens hjørne, formfarver og hver printers spillerum. På en anden computer eller efter datatab i browseren læser {{ui:workspace.importSettings}} filen igen: den bliver din standard for nye designs og lægges på det åbne design som {{ui:workspace.useMyDefault}}. Dine egne taster fra tastaturgenvejene kommer også med.

{{ui:workspace.search}} over områderne finder en indstilling, uden at du kender dens område. Skriv **zoom**, og til højre står alle indstillinger, der har med det at gøre, fra alle områder under hinanden. Du kan ændre dem der med det samme. Der søges i navne, forklaringer og menuernes valg. Tallet ved et område siger, hvor mange indstillinger der blev fundet; et klik på området åbner det helt med fundene markeret. [[Esc]] eller krydset rydder søgningen.

### Udseende: tema og visningskube

{{ui:workspace.theme}} sætter farveskemaet for hele programmet: {{ui:workspace.themeSystem}} følger din computer, de andre er {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} og {{ui:workspace.themeGraphite}}. Du kan også ændre det øverst til højre i editoren.

![Editoren i farveskemaet Sølv: neutrale grå flader og et lyst arbejdsområde.](shot:editor-silver)

{{ui:workspace.shapeColors}} sætter den farve, en ny form starter med, på billederne i formbiblioteket (farven for sin art, eller den du gemte med {{ui:inspector.saveDefaults}}). Slå det fra, hvis du foretrækker grå billeder; din browser husker valget.

{{ui:workspace.viewCubePosition}} sætter visningskuben i et andet hjørne af arbejdsplanet: {{ui:workspace.viewCubePositionTopLeft}} (som det altid var), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} eller {{ui:workspace.viewCubePositionBottomRight}}. I alle hjørner undtagen øverst til venstre rykker visningsbjælken op på den plads, kuben forlod. Nederst til højre står kuben lige over {{ui:inspector.snapGrid}}-kontrollen. Mens en forms egenskaber er åbne til højre, viger en kube i højre side til venstre for dem. Hjørnet gemmes i denne browser og holder for hvert design. I et smalt vindue, som på en telefon, er indstillingen skjult, og kuben bliver øverst til venstre.

{{ui:workspace.viewCentredOnOpenArea}} (slået til fra start) centrerer 3D-visningen på den del, som egenskabspanelet til højre lader være fri. Centreret på hele bredden ligger modellen til venstre for midten, og dens linjer løber mod et punkt bag panelet, så horisonten kan se skæv ud, selv om visningen ikke er drejet. Pladsen til panelet holdes også fri, når intet er markeret, så intet flytter sig, når du markerer; visningen glider kun, når panelet minimeres, trækkes løs eller dokkes igen. Valget gælder for alle designs i denne browser.

### Bånd: størrelse og knapper

{{ui:workspace.toolbarSize}} gør knapperne i båndet øverst, dets formmenu, visningsbjælken til venstre og egenskabspanelet til højre mindre eller større: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (som det altid var) eller {{ui:workspace.toolbarSizeLarge}}. Små efterlader mere plads til arbejdsplanet på en bærbar; store er lettere at ramme på en stor skærm eller med en finger. Med store knapper foldes flere af båndets grupper sammen i hver sin knap, når vinduet er for smalt til dem; først når det ikke er nok, eller med {{ui:editor.ribbonPin}}, går de på en anden række. Størrelsen står under fanen {{ui:workspace.ribbon}} i indstillingerne, gemmes i denne browser og holder for hvert design.

{{ui:workspace.ribbonButtons}} tager de grupper og knapper ud af båndet, som du aldrig bruger. Klik på en gruppe for at åbne dens liste: {{ui:workspace.ribbonGroupShown}} tager hele gruppen ud, fluebenet ved en knap kun den knap. {{ui:workspace.ribbonShowAll}} henter det hele tilbage. En gruppe uden knapper forsvinder, og de andre rykker op, så mere af båndet kan stå på én række.

![Siden Bånd i arbejdsområdets indstillinger med listen over grupper og knapper, som kan tages af båndet.](shot:settings-ribbon)

Det, du tager ud, mangler kun i båndet: kommandosøgningen ([[Ctrl]]+[[K]]) finder det stadig, og dets tast kører det stadig. Pilene ved en gruppe flytter den op eller ned på listen og dermed langs båndet; {{ui:workspace.ribbonResetOrder}} bringer den oprindelige rækkefølge tilbage. Pilene ved en knap flytter den på samme måde inden for dens gruppe. Hjælp bliver altid. Gruppen Former kan flyttes og tages ud som enhver anden gruppe; dens panel åbner stadig fra kommandosøgningen. Valget gemmes i denne browser og kommer med i filen fra {{ui:workspace.exportSettings}}. Det gælder 3D-editoren; skitsen har sin egen bjælke. Der står {{ui:editor.group.clipboard}} og {{ui:editor.group.history}} forrest, så længe de står før {{ui:editor.group.shapes}} i 3D-båndet; flyttet bag {{ui:editor.group.shapes}} bliver de bag {{ui:sketch.group.select}}.

En gruppe, du har taget knapper ud af, viser en lille pil ved sin nederste kant. Hold musen over den, eller tryk på den, så åbner knapperne under den, klar til brug. I en foldet gruppe sidder pilen ved kanten af den åbnede boks. {{ui:workspace.ribbonMore}} over listen slår pilen fra. En gruppe, der er taget helt ud, har ingen pil, og det har den enkle tilstand heller ikke.

{{ui:workspace.ribbonFold}}, under {{ui:workspace.ribbonGroupShown}} i en gruppes liste, bestemmer, hvad gruppen gør, når vinduet ikke har plads til dem alle. {{ui:workspace.ribbonFoldAuto}} er standard: de mindst brugte grupper foldes sammen først. {{ui:workspace.ribbonFoldAlways}} holder gruppen foldet sammen i sin ene knap, også i et bredt vindue, så den fylder lidt og stadig er lige ved hånden. {{ui:workspace.ribbonFoldKeep}} lader den først folde sammen efter alle de andre. {{ui:workspace.ribbonResetOrder}} nulstiller også dette valg. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} og {{ui:editor.section.surface}} er fire selvstændige grupper: hver kan flyttes, foldes sammen og tages ud for sig. {{ui:workspace.ribbonFoldAll}} øverst i listen folder alle grupper sammen på én gang, så båndet forbliver kort, og hver gruppe åbner under musen; {{ui:workspace.ribbonUnfoldAll}} fortryder det.

Det samme kan gøres direkte i båndet: højreklik på en gruppes navn (på en tablet: hold fingeren på det). I menuen vælger du, hvordan den foldes sammen, flytter den til venstre eller højre, fjerner den fra båndet eller åbner {{ui:ribbonMenu.settings}} En fjernet gruppe får du tilbage i indstillingerne. I den enkle tilstand findes menuen ikke.

{{ui:favorites.title}} samler de værktøjer, du bruger mest, fra alle grupper ét sted. Højreklik på en knap i båndet eller en form i biblioteket og vælg {{ui:favorites.add}}; på en tablet holder du den i stedet nede et øjeblik. Stjernen ved en knap i listen ovenfor gør det samme. Favoritterne står som deres egen gruppe ved siden af {{ui:editor.group.file}}. Træk navnet ned i visningen, så svæver de over visningen som en bjælke ligesom målebjælken: den første knap folder den sammen, træk i den knap flytter den, og slippes den over båndet, vender den tilbage dertil. Grebet nederst til højre bestemmer, hvor mange knapper der står ved siden af hinanden, fra én kolonne til én række. Træk en favorit hen på en anden for at ændre rækkefølgen (på en tablet holder du den nede et øjeblik og flytter den så), eller højreklik på den. En favorit bliver, selv når du tager dens knap ud af dens egen gruppe. Alt gemmes i denne browser og kommer med i filen fra {{ui:workspace.exportSettings}}. Fjerner du fluebenet ved {{ui:workspace.ribbonGroupShown}} under {{ui:favorites.title}} i indstillingerne, forsvinder favoritterne fra båndet og som svævende bjælke; biblioteket beholder sine favoritter, og det, du har markeret, står stadig på listen i indstillingerne.

### Udseende: hurtig tilstand

{{ui:workspace.fastMode}} er til langsommere computere. Den slår skygger, kantlinjer på alle former og kameraets inerti fra og tegner kun visningen i skærmopløsning. Dine egne indstillinger gemmes til senere, og de kontakter den overskriver siger {{ui:workspace.offInFastMode}}, mens den er slået til. Mere om hvad der hjælper på en langsom computer står under "Når layerling føles langsom" nedenfor.

### Udseende: farver i arbejdsområdet og i skitsen

Arbejdsområdets farver sættes under {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} og {{ui:workspace.surfaceColor}} for det lyse tema (de mørke temaer beholder deres egne), ved siden af gitterfarven under {{ui:workspace.workplane}}. Hver farve er en knap, der viser farven. Et klik åbner et lille vindue med farvefeltet, en række færdige farver, et felt til hex-værdien og en pil, der sætter farven tilbage til den, layerling startede med. [[Enter]] tager en tastet hex-værdi, og det gør også et klik uden for vinduet.

Skitsevisningen har sine egne farver: {{ui:workspace.sketchBackground}} for vinduet omkring arket, {{ui:workspace.sketchPlateColor}} for arket under gitteret, og {{ui:workspace.sketchGridColor}}, alle for det lyse tema. {{ui:workspace.sketchGridMajorColor}} giver skitsens mørkere gitterlinjer deres egen farve; uden den tegnes de ud fra gitterfarven. {{ui:workspace.sketchMatch}} tager arbejdsområdets farver i ét klik, også de mørkere linjers. Indstillingsvinduet kan også åbnes, mens du tegner en skitse, hvor du ser de nye farver med det samme.

{{ui:workspace.classicLook}} sætter arbejdsområdet op som Tinkercad viser det: hvid bund, et lyseblåt millimetergitter med en mørkere linje hver centimeter, sorte kantlinjer, lys fra oven med bløde skygger. Hver værdi kan stadig ændres for sig bagefter. Alle starter som layerling altid har set ud, og hvad der passer dig afhænger af din skærm.

![Indstillingerne under Udseende: baggrunds- og arbejdsplanfarver for det lyse tema, og kontakten for kantlinjer på alle former.](shot:settings-appearance)

![Editoren i det mørke farveskema. Du sætter farveskemaet øverst til højre: System, Lys, Sølv, Mørk eller Grafit.](shot:editor-dark)

### Udseende: aksepile og kantlinjer

{{ui:workspace.showAxes}} (til som standard) tegner tre pile ved pladens forreste venstre hjørne: **X** i rød til højre, **Y** i grøn bagud og **Z** i blå opad, den måde positionsfelterne tæller på. Det er højrehåndsreglen Tinkercad, CAD-programmer og slicerne også bruger. Med arbejdsplanet på en flade følger de den. Slå dem fra her hvis de er i vejen. Så længe pilene er slået til, får gitterets midterkors også deres farver: linjen langs X rød, den langs Y grøn, så du selv på en lille del straks kan se, hvilken vej hver akse går. I skitsen får de to nullinjer også disse farver.

{{ui:workspace.edgeLines}} tegner et omrids på hvert legeme, i farven {{ui:workspace.edgeColor}} (sort til at begynde med, som i Tinkercad): det hjælper når mørke farver løber sammen. Det er fra som standard, og meget store importerede meshes udelades.

![Tre mørke former med kantlinjer slået til: omridsene holder dem adskilt.](shot:edge-lines)

{{ui:workspace.strongHoles}} tegner huller i en mørkere grå, mindre gennemsigtige og med en mørk linje rundt om. Det hjælper, når et hul er svært at finde mellem gennemsigtige former. I modsætning til kantlinjerne forbliver det slået til i hurtig tilstand.

{{ui:workspace.holeOpacity}} nedenunder bestemmer, hvor tæt huller tegnes, fra 10 til 90 procent. Lavere viser bedre, hvor et hul rører et legeme. Fra start er den automatisk: 52 procent, eller 72 med {{ui:workspace.strongHoles}}; et dobbeltklik på skyderen går tilbage dertil.

{{ui:workspace.holeColor}} erstatter det grå på huller, der endnu ikke er grupperet. {{ui:workspace.holeColorBody}} tegner hvert hul i den farve, det har som solid, {{ui:workspace.holeColorCustom}} tegner dem alle i den farve, du vælger under {{ui:workspace.holeColorOwn}}. Farvede huller har altid en mørk linje rundt om, så du ikke forveksler dem med gennemsigtige legemer, og {{ui:workspace.strongHoles}} gør dem så kun tættere. Kun visningen ændres, ikke legemerne og ikke det, du eksporterer.

{{ui:workspace.surfaceOpacityBelow}} gør kun arbejdsplanet tyndere, mens du ser det nedefra: fra 100 procent (som oppefra) ned til 0 procent, hvor kun gitteret bliver. Et dobbeltklik på skyderen går tilbage til 100.

{{ui:workspace.flushFaces}} styrer, hvordan flader i samme plan tegnes. {{ui:workspace.flushFacesHatch}} (standard) holder visningen rolig og markerer overlappende plane flader på valgte kroppe mod alle andre synlige kroppe med diagonal skravering; buede flader og meget fine net med over 20.000 trekanter springes over. {{ui:workspace.flushFacesCalm}} bruger de samme små dybdeforskydninger, så flugtende flader på huller, valgte og ikke-valgte kroppe forbliver rolige uden flimren eller markeringer. {{ui:workspace.flushFacesFlicker}} slår dybdeforskydningen fra, så flugtende flader flimrer (udseendet varierer efter grafikkort og browser). Gælder for alle designs i denne browser. Hvor flader på to emner flugter, vælger et klik på stedet det mindste emne; kun et hul, eller ellers det emne, der allerede er valgt, går forud for det. Det er også det samme emne, der tegnes der (undtagen med {{ui:workspace.flushFacesFlicker}}).

### Udseende: lys og skygger

{{ui:workspace.showShadows}} slår kasteskyggerne til og fra. To skyder sætter hvordan formerne belyses. {{ui:workspace.shadowStrength}} siger hvor mørke kasteskyggerne er, og {{ui:workspace.shadeContrast}} flytter lys fra det jævne omgivende lys til hovedlyset: mod "kraftig" bliver de skyggefulde sider mørkere og skyggerne viser mere, mod "blød" bliver alt fladere. I den øverste ende bliver kontrasten meget stærk, så skyggefulde sider og skygger bliver virkelig mørke. {{ui:workspace.shadowSoftness}} gør skyggernes kanter bløde i stedet for skarpe. {{ui:workspace.lightAzimuth}} drejer hovedlyset rundt om pladen (0° forfra, 90° fra højre), og {{ui:workspace.lightElevation}} løfter det; ved 90° står det lige over pladen som i Tinkercad, og skyggerne falder lige under formerne. {{ui:workspace.softLighting}} henter det meste af lyset fra den retning, du ser i, og det drejer sig med synet: ingen flade bliver mørk, og en mørk flade der vender opad brændes ikke længere ud til hvidt. Hovedlyset bliver lidt tilbage til skyggerne, og kontrastskyderen virker stadig. Hvis der stadig vises en lys refleks med lyset sat lavt, hæver du {{ui:workspace.lightElevation}} til 90°: så ser det ud som i Tinkercad. {{ui:workspace.lightReset}} sætter alt tilbage.

### Udseende: mål på arbejdsplanet

{{ui:workspace.showMoveDimensions}} viser hvor meget du flytter, mens du drager eller med piletasterne, {{ui:workspace.showOriginDimensions}} afstandene fra markeringen til pladens nulpunkt, også når flere legemer er valgt. Med {{ui:workspace.dimensionsAlwaysVisible}} forbliver disse mål – samt højden over pladen for et legeme, der ikke står på den – synlige hele tiden, og ikke kun mens du drager. Mens en vendt legeme er valgt, vises dens vinkler under den på arbejdsplanet; {{ui:workspace.showRotationAngles}} slår det fra. Mere i [Måling og noter](chapter:measuring-and-notes).

### Betjening: markering og flytning

{{ui:workspace.selectBeforeMoving}}: et legeme skal så være markeret først, og først det næste træk flytter det. Det hjælper, når børn eller travle hænder rører ved legemer, og på en berøringsskærm.

{{ui:workspace.frameByDirection}}: en ramme, der trækkes til højre, markerer kun det, der ligger helt inden i den, en ramme, der trækkes til venstre, markerer alt, den rører (tegnet stiplet), som i SketchUp.

{{ui:workspace.doubleClickOpensSketch}} afgør, om et dobbeltklik på en presset skitse åbner skitsen igen, som i Tinkercad, og {{ui:workspace.doubleClickOpensGroup}} om et dobbeltklik på en gruppe eller et bundt åbner det til redigering. {{ui:workspace.doubleClickCentersView}} afgør, om et dobbeltklik på et tomt sted på arbejdsplanet flytter visningen derhen.

{{ui:workspace.objectSnap}} lader kantene og centrum af en form snappe til andre former, mens du trækker den; gittermenuen nederst til højre har den samme kontakt. {{ui:workspace.cruise}} får en ny form til at hænge ved musepegeren og lande på fladen under den, som Cruise i Tinkercad; slået fra dukker en ny form op i midten af pladen. Mere i [Valg og arrangering](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (i gittermenuen: {{ui:inspector.snapHighlight}}) lader en tynd, gennemsigtig rude stå på hver linje, en form fanges af, mens du trækker eller ændrer størrelsen, kraftigere hvor en hel flade flugter. Det er slået fra, indtil du slår det til.

{{ui:workspace.pasteCentered}}: Når du indsætter, placeres delene sammen midt på arbejdsplanet og lægges ned på det, i stedet for at blive liggende, hvor de kom fra. Praktisk for dele kopieret fra andre programmer, som kan lande langt fra pladen.

{{ui:workspace.moveAlongShapeAxes}}: Når en drejet eller vippet form er markeret, flytter piletasterne, træk og de røde, grønne og op/ned-håndtag den langs dens egne akser i stedet for langs gitteret, og de lyserøde hjælpelinjer justerer den efter former, der er drejet på samme måde. Hold [[J]] nede for at flytte langs gitteret i stedet.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Mens en drejet eller vippet form flyttes langs sine egne akser (med [[J]] holdt nede, eller med {{ui:workspace.moveAlongShapeAxes}} slået til), vises et arbejdsplan, der flugter med formen. Det er kun en hjælp: arbejdsplanet og stedet, hvor nye former havner, forbliver som de er.

### Betjening: mus og kamera

{{ui:workspace.zoomSpeed}} er en skyder fra langsom til hurtig: hvor hurtigt hjulet og trackpad'en zoomer; zoomknapperne og tasterne beholder deres egne små trin. {{ui:workspace.panSpeed}} er også en skyder fra langsom til hurtig: hvor hurtigt visningen følger musen, når du flytter den; i midten bliver det punkt, du griber, under markøren. {{ui:workspace.cameraInertia}}: når du slipper musen, drejer eller flytter visningen sig videre et øjeblik og falder blødt af. Slået fra stopper den med det samme, som i Tinkercad og Fusion 360.

### Gemme og eksportere

{{ui:workspace.stlAsDownload}}: Chrome og Edge skriver en STL/3MF ind i den samme fil hver gang. Slå dette til for at få en almindelig download i stedet: browseren nummererer så filerne, navn (1).stl, navn (2).stl.

{{ui:workspace.lylAsDownload}}: På nogle pc'er giver gem-vinduet i Chrome og Edge ingen fil tilbage. Slå dette til for at springe det over: Eksport > LYL, [[Ctrl]]+[[S]] og Gem som lægger så altid designet i mappen Overførsler.

{{ui:workspace.confirmTabClose}}: Når et design er åbent, viser din browser sit eget spørgsmål, når du lukker fanen eller genindlæser den: „Vil du forlade denne side?“. Dine designs gemmes alligevel efter hver ændring, så spørgsmålet er blot en påmindelse. Formuleringen er browserens.

### Udseende: visningen

{{ui:workspace.startInPerspective}}: editoren åbner så i perspektivvisning, ikke i den flade.

{{ui:workspace.startWithScrollbars}}: et design åbner så med visningens rullepaneler. Indstillingen gemmes med designet og med {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: slået fra udelades visningsbjælken i 3D-editoren; skitsen beholder sin. Måleværktøjerne forsvinder med den, medmindre {{ui:workspace.measureBar}} er slået til: så står de i deres egen bjælke, som flyttes ved at trække i pilen og foldes med et klik på den. Begge dele huskes i denne browser, ikke i designet.

{{ui:workspace.viewBarOpensOnHover}}: en foldet visningsbjælke åbner, mens musen er over dens pil, og folder sammen igen kort efter, at musen har forladt den, medmindre et af dens værktøjer er i brug. Et klik på pilen, mens den er åben på denne måde, holder den åben. Det gælder kun musen; på en berøringsskærm åbner et tryk bjælken som før.

{{ui:workspace.showStepNotices}}: efter et trin som en forening siger en kort besked øverst til venstre i visningen, hvad der skete, og tilbyder {{ui:shortcuts.undo}}. Slået fra bliver disse beskeder væk; beskeder, der vil have noget af dig eller melder et problem, vises stadig, og {{ui:editor.tool.undo}} i båndet nævner stadig trinnet, når du peger på det.

{{ui:workspace.showHoverHints}}: de små skilte, der kommer frem, når musen hviler på en knap, et håndtag eller en pil. Slået fra bliver de væk overalt; spørgsmålstegnene og kommandosøgningen ([[Ctrl]]+[[K]]) forklarer stadig værktøjerne. Når de er slået fra, beholder {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} nedenunder teksterne i båndet, visningsbjælken og vinduerne og fjerner dem kun over 3D-visningen og skitsen.

{{ui:workspace.showToolCards}}: Lad musen hvile et sekund på et værktøj, så fortæller et kort, hvad det gør, for mange værktøjer med et billede. Former i biblioteket og mange indstillinger har også et kort. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) viser den samme tekst og det samme billede ved et klik, også på en tablet.

{{ui:workspace.viewCubeKeepsTurn}}: et klik på Top eller Bund på visningskuben, eller tasterne 5 og 6, ser lige ned eller op og beholder visningen drejet, som den står, rundet til nærmeste kvarte omgang. Så du på pladen fra højre, bliver højre side nederst. Slået fra, som fra start, er forsiden altid nederst.

{{ui:workspace.viewCubeLocksSideView}}: slået fra som standard. Slået til betyder det, at et klik på en side af visningskuben eller tasterne [[1]] til [[6]] holder visningen flad på den side, indtil du slipper den med [[Esc]], låsen eller samme side igen. Slået fra drejer visningen til den side og kan drejes frit med det samme. Gælder for alle designs i denne browser.

{{ui:workspace.startView}} bestemmer den vinkel, et nyt design åbner i, og som {{ui:camera.home}} vender tilbage til. Drej og zoom visningen, som du kan lide den, og klik så {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} giver den sædvanlige visning forfra til højre igen. Det gælder alle designs i denne browser. Et design, du åbner igen, åbner stadig, som du forlod det.

{{ui:workspace.overhangAngle}} er den vinkel, hvorfra en flade tæller som et overhæng, når du slår **Vis overhæng** til i menuen ved siden af øjet: de flader skraveres rødt og hvidt. 30° er det forsigtige valg, 70° regnes på god køling af printet; 45° er det sædvanlige startpunkt. Så længe de vises, siger en linje under visningen det stejleste overhæng og hvor mange cm² der skal have støtte.

{{ui:workspace.booleanTriangleLimit}} sætter en grænse for, hvor mange trekanter et importeret mesh må have, når du skærer det, samler det eller tager et snit i det, fordi det beregnes i din browser. Et mesh over grænsen behandles ikke; forenkler meshet først, eller hæv grænsen, hvis din computer kan klare det. En højere grænse kan få editoren til at hænge i nogle få sekunder.

### Mål: enheder, skala og snap-trin

Under {{ui:workspace.measurement}} sætter du {{ui:workspace.units}}, den enhed mål vises i ({{ui:workspace.scale}}: millimeter, centimeter eller meter i det metriske system, tommer eller fod i det imperiale system), hvor mange decimaler et tal viser ({{ui:workspace.accuracy}}), det {{ui:workspace.snapGrid}}, som flytning og skalering snapper til, og dine egne snap-trin under {{ui:workspace.customSnapGrids}}.

Under {{ui:workspace.measurement}} i indstillingerne sætter du {{ui:workspace.units}}. Med {{ui:units.imperial}} viser layerling hvert mål i tommer, på formen, i egenskabspanelet, på målebåndet og linealen. Snapgitteret tilbyder så trin fra 1/64 til 1 tomme, og gitteret på pladen tegnes i tommer (1/8 til 1 tomme, 1/4 tomme som standard) med en stærkere linje for hver hele tomme (med gitteret på 1 tomme for hver fod). Under {{ui:workspace.inchFormat}} vælger du om tommer vises som brøker som i Tinkercad (1 5/8, afrundet til 1/64 tomme) eller som decimaler (1.625) med så mange decimaler som sat under {{ui:workspace.accuracy}}. Du kan taste begge dele, "1 5/8" inkluderet. Hurtigere skifter du mellem millimeter og tommer med den lille kontakt **mm | in** (en tredje knap {{icon:BrickUnitIcon}} vises, når designet indeholder byggeklodser eller bruger **stud**-enheder) ved siden af {{ui:inspector.snapGrid}} nederst i egenskabsvinduet: Den ændrer enheden, pladens gitter og fangtrinnet som indstillingerne, for dette design.

Under {{ui:workspace.customSnapGrids}} samme sted tilføjer du dine egne snap-trin: et navn og en størrelse i millimeter, for eksempel "Pin pitch 2,54 mm" for afstanden mellem DIP-chips, pin headers og perfboard-huller, eller "MX Key Unit" med 19,05 mm for afstanden mellem tastaturtaster. Snap-trinsmenuen tilbyder så det mål helt, halvt og kvart (1 ×, ½ × og ¼ ×), så former kan flyttes med en pitch, en halv pitch eller en kvart pitch. Vil du kun have målet selv, fjerner du flueben ved {{ui:workspace.customSnapGridParts}} ved siden af det; menuen har så kun det ene trin. Brugerdefinerede trin gemmes med designet og følger med {{ui:workspace.makeDefault}}. Menuen viser dem efter standardtrinene, i listens rækkefølge: træk et trin i grebet foran det, flyt det med pilene ved siden af grebet, eller sæt dem alle på én gang fra små til store med {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Tilbage i browseren fører fra et design til startsiden. Slå det fra, hvis et vippehjul eller en sideknap på musen ved et uheld smider dig ud af et design; Tilbage holder så designet åbent, og startknappen fører stadig ud. Så længe du holder den midterste knap nede for at flytte visningen, ignoreres Tilbage under alle omstændigheder.

{{ui:workspace.cornerRulerColor}}: vinkelmålerens arme, delestreger og greb får denne farve i alle designs i denne browser. Uden din egen farve er de brune i de lyse farvetemaer og orange i de mørke; den runde pil i farvefeltet bringer det tilbage.

{{ui:workspace.startWithCornerRuler}}: hvert nyt design i denne browser starter så med en vinkelmåler i nulpunktet, se [Måling og noter](chapter:measuring-and-notes). Designs, du allerede har, forbliver som de er, og en vinkelmåler, du fjerner fra et design, forbliver væk. Nedenunder giver {{ui:workspace.startCornerRulerPlace}} valget {{ui:workspace.startCornerRulerPlace.origin}} eller {{ui:workspace.startCornerRulerPlace.plateCorner}}: vinkelmåleren dækker så designets plade med hjørnet forrest til venstre.

### Arbejdsplan: plade og printer

{{ui:workspace.printer}} tilpasser arbejdsplanet til din printers byggeplade og markerer legemer der rækker ud over den, se [Printning](chapter:printing). {{ui:workspace.showPlateLabels}} skriver designets navn på pladen, og printerens navn og byggevolumen når der er valgt en printer.

{{ui:workspace.printerPlay}} er den plads pr. side, en printet stift har brug for for at dreje i et printet hul på din printer. {{ui:workspace.fitTestMake}} lægger pasprøven, der måler det, på pladen; spillerummet for nye låg, møtrikker, gevindhuller og andre former, der passer ind i hinanden, for samlingerne i {{ui:editor.tool.split}} og for tjek af spillerum starter så med det, se [Printning](chapter:printing). Det gemmes i denne browser, ikke i designet.

{{ui:workspace.size}} giver pladen en størrelse af din egen, med {{ui:workspace.width}} og {{ui:workspace.length}} i millimeter eller den enhed du valgte. Gitteret løber altid gennem nulpunktet, så de stærkere linjer ligger på akserne uanset pladens mål.

### Arbejdsplan: gitter

{{ui:workspace.showGrid}} viser eller skjuler gitteret på pladen. {{ui:workspace.gridBlockSize}} sætter afstanden mellem dets linjer, og {{ui:workspace.gridMajorEvery}} om den mørkere linje kommer hver 5. eller hver 10. gittertrin; {{ui:workspace.gridMajorColor}} giver den linje sin egen farve, og pladekanten tager den også, ligesom centerkrydset, når {{ui:workspace.showAxes}} er slået fra. {{ui:workspace.gridColor}} er farven på de almindelige linjer.

Hver linje i gitteret vokser i bredden når du zoomer ind, som i Tinkercad, og forbliver synlig når du zoomer ud. Hvis det er for meget for dig, så slå {{ui:workspace.gridLinesGrow}} fra, og linjerne forbliver en pixel brede ved hvert zoom, som i skitsen.

Er gitteret forsvundet, for eksempel fordi en farve blev sat til pladens farve, bringer {{ui:workspace.resetGrid}} i slutningen af området {{ui:workspace.workplane}} synlighed, farver, afstand og stregtykkelse tilbage til standard, her og i den standard, der er gemt med {{ui:workspace.makeDefault}}.

### Formstandarder

Under {{ui:workspace.shapeDefaults}} vælger du en form med {{ui:workspace.shape}} og sætter, hvordan den starter, når du tilføjer den: dens farve, bredde, længde og højde. Farven er den samme, som {{ui:inspector.saveDefaults}} gemmer i formens egenskaber. {{ui:workspace.useAppDefaults}} fører formen tilbage til den, appen starter den med. Former med egne indstillinger viser dem under {{ui:workspace.shapeDetails}}. Værdierne gælder nye former, ikke dem der allerede er på pladen. {{ui:workspace.customLimit}} sætter en grænse af din egen for, hvor store håndtagene og egenskaberne må gøre den form; står feltet tomt, bliver de sædvanlige grænser ved.

### Gemt historik

Under {{ui:workspace.history}} sætter skyderen {{ui:workspace.savedHistory}}, hvor mange afsluttede handlinger der forbliver tilgængelige for fortryd, efter du har gemt eller genåbnet et design. Standarden er 100 handlinger i et design. En lavere grænse fjerner permanent de ældre fortryd-trin i designet.

## Når layerling føles langsom

layerling beregner og tegner alt i din browser. På en ældre computer, med et svagt grafikkort eller på flere store skærme kan visningen derfor føles sløv. Det her hjælper:

- **{{ui:workspace.fastMode}}** under {{ui:workspace.appearance}} slår med det samme alt fra hvad visningen koster meget: skygger, kantlinjer på alle former og kameraets inerti. Den tegner også kun visningen ved skærmens egen opløsning, hvilket på højopløsningsskærme er op til fire gange færre pixels. Dine egne indstillinger gemmes og gælder igen så snart du slår det fra.
- **Kameraet bliver ved med at dreje:** Når du slipper musen efter at have drejet, fortsætter visningen et øjeblik og stopper blødt. Det er med vilje, ikke hakken. Hvis du er vant til Tinkercad eller Fusion 360, så slå {{ui:workspace.cameraInertia}} fra under {{ui:workspace.controls}}, og visningen stopper med det samme.
- **Enkelte kontakter:** Uden hurtig tilstand kan du også bare slå {{ui:workspace.showShadows}} eller {{ui:workspace.edgeLines}} fra.
- **Brug grafikkortet:** I Chrome åbn `chrome://gpu` (i Edge `edge://gpu`). Ved siden af "WebGL" skal der stå "Hardware accelerated". Hvis der står "Software only", er hardwareacceleration slået fra i browserens indstillinger. På Windows kan du også vælge "Høj ydeevne" for browseren under Indstillinger → System → Skærm → Grafik, så den bruger det rigtige grafikkort og ikke det svagere i processoren.
- **Forenkl store importerede meshes:** En model med flere hundredtusind trekanter sænker enhver visning. Hvordan du tynder den ud er i kapitlet om filer, under "Forenkling af et importeret mesh".
- **Luk andre faner:** Hver åben layerling-fane og hver anden 3D-side deler det samme grafikkort.
