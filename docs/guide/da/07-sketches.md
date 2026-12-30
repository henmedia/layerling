---
title: "Skitser: fra omrids til form"
summary: Tegn et fladt omrids, rund eller fas dets hjørner, og træk eller spin det til en form.
---

Ikke alt kan sættes sammen af basiske former. For dele med deres eget omrids, såsom et beslag, en tandprofil eller en vase, tegner du først **omridset** og laver så en form af det. Det er det skitsetilstand er til.

## Start en skitse

Øverst skifter du fra {{ui:editor.modeGeometry}} til {{ui:editor.modeSketch}}. I gruppen {{ui:sketch.group.create}} i båndet står tre knapper side om side for hvad omridset skal blive:

- **{{ui:sketch.extrude}}:** Omridset trækkes opad, som en småkageudstikker.
- **{{ui:sketch.revolve}}:** Omridset spindes omkring en akse, som på en drejebænk. Det giver vaser, krus, kegler og alt andet rundt.
- **{{ui:sketch.sweep}}:** Omridset trækkes langs en sti: en kabelkanal der går i et hjørne, et rør, en afskærmning omkring en rem, en ring omkring en sekskant. Se Træk omridset langs en sti nedenfor.

Editoren viser så et ark med et gitter. Det er din tegneflade.

Skitsen ligger på arbejdsplanet. Vil du tegne på en flade af et legeme, fx et omrids der skal begynde højere op, lægger du først arbejdsplanet på den flade med [[W]] (se [Visning og arbejdsplan](chapter:view-and-workplane)) og starter så skitsen.

## Tegning

Båndet i skitsetilstand er delt i områder. Nedenfor har hvert værktøj sit eget kort: hvad du gør, ét trin pr. linje, og efter en pil hvad der så sker. Tasten til højre på et kort vælger værktøjet.

### Tegneværktøjer

::: icon=line {{ui:sketch.line}} | [[1]]
= Tegner lige linjer fra punkt til punkt.
Klik punkter ét efter ét.
Hold [[Shift]] nede for at snappe den nye linje i 15°-trin, vandret og lodret inkluderet.
Et tryk på [[X]] eller [[Y]] holder i stedet linjen helt vandret eller lodret, til du klikker; en stiplet linje og en besked foroven viser det, og samme tast igen slipper den.
Musehjulet zoomer, mens du tegner. Hold [[Z]] nede, mens du drejer, for i stedet at gøre linjen lidt længere eller kortere: 0,01 mm pr. hak, 0,1 mm sammen med [[Shift]].
=> Den nye linjes længde og vinkel vises ved markøren.
For at taste hvor lang den skal være, se [Linjer med tal](#linjer-med-tal).
> Et punkt, du klikker, lander på det gitter, der er sat under {{ui:inspector.snapGrid}}, medmindre det snapper til et hjørne eller en midte i nærheden. Med [[Shift]] holdt kommer 15°-trinnet først: længden går stadig i gittertrin, men enden kan ligge mellem gitterlinjerne.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Tegner en cirkelbue gennem tre punkter.
Klik de to ender af buen.
Klik et tredje punkt, som buen løber gennem.
=> Indtil det tredje klik følger en forhåndsvisning markøren; derefter nævner beskeden radius.
=> En ende, der klikkes på et eksisterende punkt, slutter sig til det, så en bue kan lukke et omrids.
[[Esc]] kaster de klikkede punkter væk; endnu et tryk på [[Esc]] går tilbage til {{ui:sketch.select}}.
> Når den er tegnet, er buen almindelig geometri lavet af punkter og kurver: flyt, skær eller slet den som enhver anden linje.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Tegner Bézier-kurver med håndtag, du trækker ud fra hvert punkt.
Klik et punkt og træk i den retning linjen skal fortsætte, som med pen-værktøjet i Illustrator eller Inkscape.
=> Jo længere du trækker, jo mere bøjer den.
=> Strækket til det nye punkt bøjer med mens du trækker, så du ser hvad du får.
=> Når du slipper, bøjer den stiplede linje til markøren også: den viser det næste stræk, som et klik ville tegne det.
> Kommer du fra Tinkercad og bare vil klikke punkter? Tag {{ui:sketch.smooth}}.
> Det første stykke bøjer kun ved sin begyndelse, hvis du også trækker i det første punkt. Lige klikket går linjen lige ud fra det punkt; vil du bøje den senere, vælger du punktet med {{ui:sketch.select}} og trækker i dets håndtag.
> Et punkt, du kun klikker på, trækker intet: mellem to klikkede punkter forbliver linjen lige, som i Tinkercad. Dets håndtag vises stadig, så du kan bøje den senere.
> Med {{ui:sketch.bezierSplit}} ([[8]]) slået til i tegnegruppen får nye trukne Bézier-punkter straks delte håndtag: mens du trækker, følger begge symmetrisk med som vanligt, derefter justeres hver side for sig, og layerling husker kontakten.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Tegner en blød, flydende kurve gennem de punkter, du klikker på.
Klik punkter ét efter ét.
=> Den lægger en flydende sti gennem de punkter du klikker.
> I de to ender af en åben linje går kurven lige mod næste punkt, så det første og det sidste stykke bøjer mindre end de andre. Vil du bøje et mere, vælger du dets endepunkt med {{ui:sketch.select}} og trækker i dets håndtag. I et lukket omrids bøjer hvert punkt ens.
:::

::: Luk eller afslut en linje
For at lukke omridset klikker du på det første punkt igen til sidst.
For at afslutte linjekæden uden at lukke omridset højreklikker du uden at flytte markøren, eller dobbeltklikker på det sidste punkt.
[[Esc]] afslutter også kæden, og værktøjet forbliver aktivt til næste linje; endnu et tryk på [[Esc]] går tilbage til {{ui:sketch.select}}.
Skifter du til {{ui:sketch.line}}, {{ui:sketch.bezier}} eller {{ui:sketch.smooth}} midt i en kæde, fortsætter linjen fra det sidste punkt.
=> En form kommer kun fra et **lukket** omrids.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Tegner frihåndsstreger, der bliver til redigerbare punkter og kurver.
Tegn med pen, finger eller mus, som på papir.
=> Når du løfter den, bliver linjen til almindelige punkter: et hjørne hvor den drejede skarpt, bløde punkter imellem, kun så mange som formen kræver, så hvert kan trækkes bagefter.
Zoom ind for fine detaljer: jo tættere du ser, jo nøjere følger linjen din hånd.
=> En linje, der ender hvor den begyndte, lukkes til et omrids der kan blive en form; en åben forbliver en linje, til {{ui:sketch.stroke}} eller som sti at trække langs.
Start på linjer eller på et skabelonbillede for at tegne et billede op i hånden.
Begynd eller slut et strøg ved en åben ende for at fortsætte den linje, så en form kan tegnes i flere strøg.
> Strøget holder sig ikke til gitteret, så det følger din hånd. Et punkt, du trækker bagefter, snapper dog til det, medmindre {{ui:inspector.snapGrid}} er slået fra.
:::

> Mens der ikke tegnes en linje, vælger [[1]] til [[5]] et tegneværktøj, og [[6]] til [[8]] slår {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} og {{ui:sketch.bezierSplit}} til og fra; mens en linje tegnes, indtaster cifrene dens længde (se nedenfor). Med {{ui:sketch.select}} og linjer eller punkter valgt ændrer [[1]] til [[3]] dem i stedet: [[1]] gør linjer lige og punkter til hjørner, [[2]] gør linjer til kurver og [[3]] gør punkter glatte. [[8]] deler håndtagene på de markerede bløde punkter. Med intet valgt vælger de værktøjet som før.

> Mens en linje, kurve eller bue er i gang, flytter piletasterne det næste punkt et gittertrin ad gangen ([[Shift]] for et større trin, [[Alt]] for et fint trin) og viser forhåndsvisningslinjen med længde og vinkel som vanligt; [[Enter]] sætter punktet dér, og når du bevæger musen igen, overtager markøren.

### Former

::: {{ui:sketch.addShape}}
= Placerer en færdig kontur som et rektangel, en cirkel, en polygon eller en stjerne.
Vælg et færdigt omrids: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (en skive med huller), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, en {{ui:sketch.polygon}} eller en {{ui:sketch.star}}.
Klik på den for at bære den på markøren og klik hvor den skal ligge (er {{ui:workspace.cruise}} slået fra, lander den ved skitsens nulpunkt; [[Esc]] annullerer), eller træk den fra menuen hen hvor du vil have den. Den nye form forbliver valgt med det samme.
Nederst i menuen sætter {{ui:sketch.polygonSides}} antallet af sider på polygonen og antal spidser på stjernen, og {{ui:sketch.starInner}} hvor dybt stjernens dale når ind mod midten (10 til 90 procent af den ydre radius).
=> Begge gælder for den næste form du tilføjer.
=> Ligesom enhver skitseform er de almindelige hjørnepunkter bagefter, så du kan flytte, runde eller fase dem én ad gangen.
> Rektanglet starter med den bredde og dybde, der er sat for kassen under {{ui:workspace.shapeDefaults}} i indstillingerne, cirklen og ellipsen med cylinderens bredde dér; uden egen standard, og for de andre former, starter de på 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Importerer en SVG-fil som skitselinjer og kurver i dens rigtige størrelse.
Hent en SVG-fil direkte ind i skitsen som linjer og Bézier-kurver fra gruppen {{ui:sketch.group.draw}} – både lukkede omrids og åbne strøg virker, i størrelsen fra filen. Angiver filen sin sidestørrelse i millimeter, centimeter, tommer eller punkter (`width="14.9906mm"`), som eksporter fra CorelDRAW, Illustrator eller Inkscape gør, er det den størrelse, du får, uanset hvor fint filens eget koordinatnet er; en fil uden en sådan størrelse læses med én enhed som én millimeter.
Vælg {{ui:sketch.importSvgConstruction}} for at hente alle importerede linjer ind som konstruktionslinjer i ét trin, klar til brug som sti til træk langs sti.
=> De importerede linjer forbliver valgt, så du kan flytte, skalere eller placere dem med det samme, og [[Ctrl]]+[[Z]] fortryder hele importen i ét trin.
:::

::: Overlappende omrids
Skub to lukkede omrids over hinanden.
=> De forbliver to former, som flettes i 3D-editoren; overlappet er ikke et hul.
=> At flytte samler ikke linjerne hvor de krydser, så du kan trække formerne fra hinanden igen.
Tegner du i stedet en linje hen over andre, lægger layerling et punkt ved hvert kryds.
> Et hul kommer kun fra et omrids der ligger helt inden i et andet.
:::

### Valg og ændring

::: icon=select {{ui:sketch.select}}
= Markerer, flytter, skalerer og drejer punkter, linjer og konturer.
Klik på et punkt eller en linje og træk for at flytte det.
Klik inden i et lukket omrids for at vælge hele omridset; inden i et hul vælger det hullet.
=> Du kan trække eller ændre størrelse på det med det samme.
Hold [[Shift]] nede og klik for at føje et punkt, en linje eller et lukket omrids til markeringen eller fjerne det igen, så du kan flytte flere sammen.
Træk en boks over tom plads for at vælge alt i den; hold [[Shift]] mens du trækker for at føje til markeringen.
Træk en linje for at flytte den med dens to ender, eller hele markeringen hvis den er del af en.
Piletasterne flytter markeringen med ét gittertrin, [[Shift]] med dem med et større.
Hold [[Shift]] mens du trækker for at holde flytningen på én akse.
Tryk på [[X]] eller [[Y]], mens du trækker, for at holde flytningen på den akse, til du slipper; samme tast igen frigør den.
Drej musehjulet, mens du trækker, for at føre det et trin videre i trækkets retning; det, hjulet lægger til, bliver, indtil du slipper.
:::

::: Rammen omkring markeringen
Træk i et hjørnehåndtag for at ændre bredde og højde sammen; hold [[Shift]] for at bevare proportionerne, og [[Alt]] for at skalere symmetrisk omkring midten (kan kombineres med [[Shift]]).
Træk i et sidehåndtag for kun at ændre én retning (med [[Alt]] symmetrisk omkring midten).
Klik på bredde- eller højde-pillen for at taste en ny størrelse, også som en sum ("60+12,5") eller i procent ("150%").
Træk i de buede pile ved hjørnerne for at dreje hele markeringen omkring dens midte.
=> Tallet over markøren viser vinklen; med [[Shift]] holdt drejer den i 15°-trin.
=> Mens du drejer, vises en ring: med markøren inden for den snapper drejningen til 22,5°, uden for går den i hele grader, uanset gitteret.
[[R]] drejer et helt lukket omrids 45° ved hvert tryk.
Drej musehjulet, mens du holder et håndtag, for at gøre markeringen et trin større eller mindre eller dreje den et trin videre. Når du drejer markeringen, er et hak 0,1°, eller 0,01° med [[Ctrl]], så brøkdele af en grad også er mulige.
:::

::: Bjælken over skitsen
{{ui:sketch.keepProportions}} holder proportionerne uden [[Shift]]: hjørnerne og siderne strækker så begge veje ens, og en indtastet bredde eller højde ændrer også den anden.
=> layerling husker indstillingen.
Felterne X og Y viser hvor midten af markeringen ligger, i arbejdsområdets enhed, fra skitsens origo. Skriv en værdi for at flytte den derhen, fx et hul præcis 12 mm fra midten. Y tæller opad, som i 3D-editoren.
Er to eller flere omrids valgt, justerer bjælken dem: venstre, centrum eller højre, og top, centrum eller bund, på rammen omkring alle.
=> Hvert omrids flytter sig som en helhed og beholder sin form; centreret i begge retninger bliver to cirkler til en ring.
:::

::: Lås et omrids | [[Ctrl]]+[[L]]
Klik på {{ui:sketch.lockOutline}} i bjælken for at låse det valgte omrids, som en låst form i 3D-editoren.
=> Det kan ikke længere flyttes, ændres i størrelse, drejes eller ændres. Dets linjer bliver blegere, dets punkter grå, og rammens håndtag bliver grå og reagerer ikke længere.
=> Linjer må stadig starte ved dets hjørner.
=> Når omrids justeres, bliver et låst omrids hvor det er, og de andre justeres efter det.
For at frigive det klikker du på hængelåsen i dets hjørne mens det er valgt, eller klikker på {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Tilføjer punkter på en linje eller fjerner punkter, mens konturen forbliver lukket.
Klik på en sektion for at tilføje et punkt.
=> Værktøjet forbliver valgt, så du kan tilføje flere punkter efter hinanden.
Med {{ui:sketch.select}} tilføjer et dobbeltklik på en linje også et punkt dér.
Klik på et punkt for at fjerne det.
=> layerling samler dets to naboer, så omridset forbliver lukket.
=> Ved et kryds, som dér hvor en linje skærer en cirkel, samles de sider der løber lige videre: bue med bue, linje med linje, og cirklen forbliver rund.
:::

::: icon=erase {{ui:sketch.erase}}
= Fjerner punkter, linjer eller enkelte buestykker, du klikker på eller trækker over.
Klik på et punkt eller en linje for at fjerne det.
Træk et vindue over flere for at fjerne alt inden i det.
Når noget er valgt, sletter knappen markeringen.
Vil du kun af med en del af en cirkel, fx til et rundet hjørne, klikker du præcis på den del af buen mellem to punkter.
=> Resten bliver.
:::

::: Luk en åbning
Træk den ene åbne ende hen på den anden, for eksempel efter at du har slettet en side af en sekskant.
=> Den snapper derhen, og de to bliver til ét punkt, så omridset er lukket igen.
:::

::: icon=image {{ui:sketch.addImage}}
= Lægger et skabelonbillede under skitsen til at tegne efter.
Læg et skabelonbillede under skitsen for at tegne det op, se [Et billede som skabelon](#et-billede-som-skabelon).
:::

### Udklipsholder og historik

::: Kopiér, indsæt, duplikér, slet
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} og {{ui:editor.tool.delete}} virker på de valgte punkter, linjer og billeder, som i 3D-editoren; [[Ctrl]]+[[X]] klipper.
=> Indsat og duplikeret geometri lander ved siden af originalen med mindst 10 mm mellemrum, i hele gittertrin, på en fri plads hvor den ikke rører nogen eksisterende linje, så den aldrig bliver samlet med det der allerede er der.
=> Den forbliver valgt, så du kan trække den direkte på plads.
=> Vil du sætte en kopi, hvor du vil have den, så vælg flere dele (eller et skabelonbillede), hold [[Alt]] ([[Option]] på en Mac) nede, og træk i en af deres linjer, inde i deres ramme eller i billedet. En enkelt valgt linje bøjes i stedet af det træk.
=> Trykker du derefter på [[Ctrl]]+[[D]], går den næste kopi lige så langt videre samme vej, som i 3D-editoren: ét træk og nogle få tryk giver en hel række. Det samme gælder en kopi, du har flyttet efter duplikeringen. Sådanne kopier må også røre eller krydse andre linjer. Så snart du vælger noget andet, eller drejer kopien eller ændrer dens størrelse, kommer den næste igen på en fri plads.
{{ui:sketch.undo}} og {{ui:sketch.redo}} går et trin tilbage og frem igen.
:::

### Noter

::: {{ui:editor.tool.note}} | [[N]]
Klik på {{ui:editor.tool.note}} under {{ui:sketch.viewControls}}, og klik derefter hvor noten skal sidde: hvor som helst, også på en linje.
Træk i nålen for at flytte den; et klik på nålen folder kortet sammen.
=> En skitses noter hører til dens form: i 3D-visningen sidder de oven på en form lavet med {{ui:sketch.extrude}} eller {{ui:sketch.sweep}} og på den tegnede profil af en form lavet med {{ui:sketch.revolve}}, og de flytter sig med den.
=> Åbner du skitsen igen, viser den alle formens noter, også dem der er sat i 3D.
{{ui:sketch.undo}} tager en note tilbage ligesom en linje, og {{ui:sketch.cancel}} kasserer det, der er ændret i noterne.
> Mere i kapitlet [Måling og noter](chapter:measuring-and-notes).
:::

### Visning og mål

::: Flyt visningen
Panorér med midterste museknap eller med [[Shift]] eller [[Ctrl]] plus højre museknap, som i 3D-editoren. Du kan også trække med venstre museknap, mens du holder [[Ctrl]] nede.
Uden midterste museknap, for eksempel på en bærbars touchpad, giver {{ui:camera.showScrollbars}} i {{ui:camera.controls}} skitsen de samme to rullepaneler som i 3D-editoren: ét langs bunden og ét langs højre kant.
Når intet er markeret, flytter [[Ctrl]] og piletasterne den også: en tiendedel af billedet pr. tryk, halvdelen med [[Shift]] oveni; skitsen flytter sig den vej, pilene peger.
[[Home]] viser hele arbejdsplanet igen, [[F]] zoomer til markeringen (uden markering gør den det samme som [[Home]]), og [[+]] og [[−]] zoomer ind og ud, som i 3D-editoren.
Uden markering skubber et dobbeltklik på et tomt sted det ind i midten af visningen.
> {{ui:workspace.doubleClickCentersView}} i indstillingerne slår dobbeltklikket fra.
:::

= {{ui:sketch.showMeasurements}} skjuler og viser linjelængder, vinkler og punktkoordinater i skitsen.

::: Mål
Klik på en linje eller et punkt.
=> Skitsen viser længden af linjen, eller for et punkt længden af de linjer der mødes dér.
{{ui:sketch.showMeasurements}} i visningsbjælken til venstre skjuler og viser disse dimensioner når de er i vejen, for eksempel mens du former kurver. Når markøren hviler på et punkt, viser en lille etiket ved siden af punktets X og Y, i arbejdsområdets enhed, fra skitsens nulpunkt, og følger med mens punktet trækkes; knappen skjuler også denne etiket.
{{ui:camera.tapeTools}} i visningsbjælken til venstre måler afstanden mellem to punkter; det bliver ved med at virke med dimensionerne skjult.
:::

![Et L-formet omrids. Ved det valgte hjørnepunkt, øverst til venstre, vises længderne af de to linjer i millimeter, og vinklen mellem dem i grader.](shot:sketch-outline)

::: Indtast en længde
Klik på dimensionspilen for en lige linje og tast længden.
[[Enter]] anvender den, [[Esc]] annullerer.
=> Linjen beholder sin retning, dens startpunkt bliver hvor det er, og linjerne i den anden ende følger med. Med et slutpunkt valgt flytter det.
[[Alt]]+[[Enter]] vokser i stedet linjen til begge sider omkring sin midte.
=> På kurver viser pillen kun længden.
:::

## Linjer med tal

Når du har sat det første punkt med {{ui:sketch.line}} eller {{ui:sketch.smooth}}, tast bare et tal: to felter åbner ved siden af linjen, {{ui:sketch.typedLength}} i arbejdsområdets enhed og {{ui:sketch.typedAngle}} i grader. [[<]] eller [[Tab]] flytter til vinklen, så "50<30" giver en linje på 50 mm ved 30°, som i AutoCAD. [[Enter]] sætter punktet, og du kan taste den næste linje med det samme; [[Esc]] lukker felterne uden at afslutte linjekæden.

Vinklen tæller mod uret fra højre: 0° til højre, 90° op, 180° til venstre, 270° ned. Lad den stå tom og linjen følger markøren, så du kun angiver længden og viser retningen med musen. Summer som "40+12,5" virker i begge felter. Hvis punktet ville lande for langt uden for pladen, siger feltet det og venter på en anden værdi.

## Krum en lige side

Vælg en lige linje og klik på {{ui:sketch.curveLine}} i den bjælke der dukker op: siden buer ud til en kurve, som i Tinkercad, og viser sine to håndtag. Træk dem for at forme kurven; jo længere ud et håndtag står, jo stærkere bøjningen. Under markøren bliver et håndtag orange, og det fanger også et klik lige ved siden af, så et skabelonbillede nedenunder ikke flyttes ved et uheld. {{ui:sketch.straightenLine}} gør siden lige igen. Et punkt du vælger kan gøres rundt med {{ui:sketch.smooth}}: det får sine egne håndtag og linjerne ved siden af bliver kurver. Med tre eller flere punkter valgt lægger {{ui:sketch.curveThroughPoints}} i bjælken én glat kurve fra det første af dem til det sidste, gennem hvert punkt imellem, sådan som værktøjet {{ui:sketch.smooth}} tegner en; linjerne uden for de to ender bliver som de er. I andre programmer hedder det "Fit curve" eller "Fit point spline". Forskellen: {{ui:sketch.curveLine}} bøjer hver valgt side for sig og beholder hjørnerne imellem dem, til en bue på én side; {{ui:sketch.curveThroughPoints}} lægger én kurve gennem punkterne uden hjørner, til at glatte en takket, aftegnet kant. Klik på et håndtag og det lyser op: piletasterne flytter det så ét gittertrin, med [[Shift]] et større trin, så du kan sætte en kurve præcist. {{ui:sketch.flipCurve}} lægger buen på en krum side over på den anden side af linjen mellem dens ender, hvis den buler den forkerte vej. {{ui:sketch.splitHandles}} i bjælken deler håndtagene på et valgt kurvepunkt eller på flere valgte punkter og linjer på én gang i ét fortrydelsestrin uden at ændre formen; skarpe hjørner uden håndtag og låste punkter springes over.

Et punkt viser sin art med sin form: en **cirkel** er et glat punkt, en **firkant** er et punkt, hvis håndtag bevæger sig hver for sig (delte håndtag), en **rude** er et hjørne uden håndtag.

Med {{ui:sketch.select}} gør [[Alt]] og et klik på et punkt et hjørne til et blødt punkt og et blødt eller opdelt punkt til et hjørne igen. Hold [[Alt]] nede, når du tager fat i et håndtag, så deles de to håndtag, og kun den side flytter sig. [[8]] deler håndtagene på de markerede bløde punkter.

Med {{ui:sketch.select}} kan du holde [[Alt]] nede og trække hvor som helst langs en linje for at bøje en lige side til en kurve eller omforme en kurve direkte med liveforhåndsvisning; endepunkterne bliver stående, og håndtagene tilpasses automatisk (på bløde punkter bliver de på én linje). Trækket gemmes som ét fortrydelsestrin, [[Esc]] afbryder det, og almindeligt træk flytter stadig linjen.

Værdier kan også tastes. Et markeret punkt viser {{ui:sketch.selectionX}} og {{ui:sketch.selectionY}} i bjælken: hvor det ligger, i arbejdsområdets enhed, fra skitsens origo, med Y talt opad. Klik på et håndtag, og bjælken viser i stedet {{ui:sketch.handleX}} og {{ui:sketch.handleY}}: hvor håndtaget ligger fra sit eget punkt. Ved et glat punkt drejer det modsatte håndtag med. Giv det tilsvarende håndtag på den anden side samme Y og X med modsat fortegn, så bliver kurven præcist spejlet; {{ui:sketch.mirror}} spejler en hel halvdel på én gang.

For at rette to lige linjer ind efter hinanden vælger du den, der skal drejes, klikker på {{ui:sketch.makeParallel}} eller {{ui:sketch.makePerpendicular}} i bjælken og derefter på den anden linje. Den valgte linje drejer om en af sine ender, til den løber parallelt med eller vinkelret på den anden, uanset vinklen, og beholder sin længde; den anden linje bliver, hvor den er. På en lige side af et lukket omrids drejer hele formen om den ende, så den bevarer sin form, medmindre den anden linje er en side af den samme form: så drejer kun den valgte side. Mødes de to linjer i et hjørne, drejer den om det hjørne. Det er et engangstrin: intet forbliver forbundet, så begge linjer kan flyttes bagefter.

![L-sidens nederste side bøjet til en kurve, med sine to håndtag i enderne.](shot:sketch-curve)

## Læse og taste vinkler

Klik et hjørnepunkt hvor to **lige linjer** mødes: ved siden af længderne viser layerling **vinklen** mellem dem i grader, med en lille bue. På et lukket omrids er det vinklen inden i formen, så en bule læses over 180°. Klik værdien og tast en ny vinkel. En af de to linjer drejer så om hjørnet og bevarer sin længde, og den anden bliver hvor den er. Linjen der drejer er tegnet stiplet; [[Tab]] skifter til den anden, [[Enter]] anvender og [[Esc]] annullerer. Hvad der hænger i den yderste ende af den drejede linje følger med.

Et låst punkt bliver, hvor det er, og en indtastet værdi tager hensyn til det: en længde flytter linjens frie ende, og en vinkel drejer den linje, hvis yderste ende er fri. Også et enkelt punkt kan låses: vælg det og tryk [[Ctrl]]+[[L]]. Sådan gør du et omrids nøjagtigt hjørne for hjørne: lås et hjørne, skriv længden og vinklen på den næste linje, lås dens ende og fortsæt.

At flytte et punkt ændrer tre vinkler: ved punktet selv og ved de to nabohjørner i enderne af dets linjer. Så layerling viser også dem, og hver kan klikkes og tastes. Sådan sætter du for eksempel det nederste venstre hjørne til 75,5° mens det øverste venstre punkt, som flytter for det, er valgt. Du kan beregne her også, f.eks. "90-14,5".

Et hjørne viser ingen vinkel hvor en kurve møder det, eller hvor mere end to linjer mødes. {{ui:sketch.showMeasurements}} i visningsbjælken til venstre skjuler vinklen sammen med længderne.

## Runding eller fasing af hjørner

= {{ui:sketch.chamferCorner}}: skærer et hjørne af omridset skråt af.
= {{ui:sketch.filletCorner}}: afrunder et hjørne af omridset med den valgte radius.

Klik et hjørnepunkt og vælg {{ui:sketch.filletCorner}} eller {{ui:sketch.chamferCorner}}. Et lille felt dukker op for {{ui:sketch.filletRadius}} eller {{ui:sketch.chamferDistance}}. Indtast størrelsen og bekræft med fluebenet. Det virker for hjørner mellem to lige linjer. Feltet starter med den størrelse, du brugte sidst, hver for sig for afrunding og fas, så det næste hjørne får det samme med et klik og [[Enter]].

Flere hjørner på én gang virker også: vælg dem med [[Shift]] og et klik hver, eller træk en ramme omkring dem, og vælg {{ui:sketch.filletCorner}} eller {{ui:sketch.chamferCorner}} fra den bjælke der dukker op. Alle får den samme radius eller afstand. Hvor to valgte hjørner deler en side, tager hver højst 45 % af den, så et rektangel rundet hele vejen rundt bliver ens ved hvert hjørne. Punkter der ikke er et hjørne mellem to lige linjer udelades, og beskeden siger hvor mange. En ramme omkring en hel form, eller et klik inden i den, vælger dens hjørner og dens linjer sammen, og bjælken tilbyder så {{ui:sketch.curveLine}} og {{ui:sketch.straightenLine}} for alle de valgte linjer ved siden af hjørneværktøjerne.

![Hjørnet øverst til venstre er rundet med 12 mm radius.](shot:sketch-fillet)

## Spejling

= Spejler en kopi af de markerede punkter og linjer over en lodret eller vandret akse eller over en lige linje.

Markér punkter og linjer (klik, [[Shift]] og klik, eller træk en ramme om dem), og klik på {{ui:sketch.mirror}} i bjælken. Vælg så aksen: {{ui:sketch.mirrorLeftRight}} spejler om den lodrette akse gennem midten af pladen, {{ui:sketch.mirrorTopBottom}} om den vandrette, og {{ui:sketch.mirrorAcrossLine}} om en ret linje i skitsen, som du klikker på bagefter. Kopien lander på den anden side, og originalen bliver; intet er knyttet sammen, så du kan ændre hver for sig. Punkter på aksen deles, så et halvt omrids, hvis ender ligger på aksen, bliver til ét lukket omrids: tegn halvdelen af en vinkelbeslag, markér den, spejl den og lav legemet. En hjælpelinje er en god akse. [[Esc]] annullerer.

## Konstruktionslinjer

En konstruktionslinje hjælper dig med at placere punkter uden at blive del af formen. Den tegnes stiplet og tæller aldrig med i omridset: du kan trække den så langt ud over formen du vil, og formen vokser ikke.

- Slå {{ui:sketch.construction}} ([[6]]) til i {{ui:sketch.group.draw}}-gruppen. Nye linjer, også dem tastet efter mål, er så konstruktionslinjer. Knap skifter tilbage til normale linjer.
- En linje du allerede har tegnet bliver til en konstruktionslinje når du klikker den og vælger {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} gør den til en normal linje igen. Det virker også for flere valgte linjer eller en hel markeret form (træk en ramme eller tryk [[Ctrl]]+[[A]]): ét klik omdanner alle valgte linjer i ét fortrydelsestrin. Tegner du en normal linje fra den ene ende af en konstruktionslinje til den anden, træder den i stedet for den.
- Nye punkter snapper til hvor en konstruktionslinje krydser en anden linje, en blå ring viser det, og til enderne af konstruktionslinjen. Sådan sætter du et hjørne på en midte, i en bestemt afstand fra en kant eller på et kryds, uden at beregne.
- Nye punkter snapper også til midten af enhver lige linje i skitsen, til centrum af enhver cirkel og afrundet hjørne, og til midterne af siderne på en kasse der vises nedenunder. Et punkt der trækkes, ignorerer midten af sine egne linjer.
- En markering, du trækker, griber fat med både sin midte og sine egne punkter: de lander på enderne, hjørnerne og midterne af de andre linjer, på centre af cirkler og andre lukkede omrids, hvor hjælpelinjer krydser, og på hjørnerne af et legeme nedenunder; en blå ring viser hvor. En form, du placerer eller trækker ind fra {{ui:sketch.addShape}}, lander også med sin midte på disse punkter. Hold [[Alt]] nede for kun at følge gitteret.
- {{ui:sketch.fromMiddle}} ([[7]]) i {{ui:sketch.group.draw}}-gruppen tegner en linje fra dens midte: klik først på midten, så på enden, og linjen løber lige langt til den anden side. Midten bliver et punkt for sig selv. Klik på knappen igen for at tegne normale linjer.
- En konstruktionslinje skærer ikke omridset over hvor den krydser det. Ved revolvering kan den ligge til højre for aksen også.

## Lav en form af det

Ved ekstrudering kan du allerede på forhånd indstille {{ui:sketch.extrudeHeight}} i bjælken øverst (som standard 10 mm; når du redigerer en eksisterende form, står dens nuværende højde der). Klik på {{ui:sketch.finishSketch}}. Omridset står som en form på arbejdsplanet. I dens indstillinger ændrer du højden, farven og alt andet som med enhver anden form. Når du ændrer størrelse, bygger layerling den igen fra skitsen et øjeblik senere, og skitsen vokser med den. Så forbliver den en eksakt form der tager fas og rund, og næste gang du redigerer den har skitsen den størrelse formen har.
En skitse uden noget i lukkes blot af {{ui:sketch.finishSketch}}, som af {{ui:sketch.cancel}}. Har du åbnet en krops skitse og slettet alt i den, fjerner {{ui:sketch.finishSketch}} kroppen; Fortryd henter den tilbage. Er omridset ikke lukket, siger meddelelsen det, og de åbne ender har en rød ring, indtil du ændrer skitsen.

Flere omrids i én skitse bliver til ét legeme; {{ui:editor.tool.ungroup}} eller {{ui:inspector.separateParts}} gør hvert omrids til et legeme for sig. Gør helst dette før du runder kanter, så hver del beholder sin egen skitse.

Hvert lukket omrids skal være entydigt. Mødes tre eller flere linjer, så det ikke er til at se, for eksempel to hjørner af et rektangel forbundet ad en ekstra vej, bygger {{ui:sketch.finishSketch}} ingenting: punkterne får røde ringe, indtil du sletter de overflødige linjer dér. To omrids, der kun deler ét punkt, er i orden. Linjer uden for et lukket omrids, fx en ende, der stikker ud, hører ikke med til legemet, og meddelelsen siger, hvor mange der var. En side uden længde, opstået ved at trække et punkt hen på naboen, foldes væk.

= {{ui:sketch.showPartEdges}} skifter mellem at vise alle kanter fra andre legemer på skitseplanet, kun svage omrids eller skjule dem.

Ligger arbejdsplanet på siden af en form, tegner du den måde du ser på den side: op i skitsen er også op på den færdige form. Det svage omrids af formen i skitsevisningen viser hvor den står. Hvis arbejdsplanet skærer gennem en form, viser skitsevisningen omridset af det snit i stedet, så en hul form vises som en ring og du kan justere skitsen med dens vægge. Et punkt du sætter eller trækker tæt på et hjørne af disse omrids snapper præcis på det; en lille blå ring viser det. Sådan tager du kanter af andre former med i skitsen, selv når arbejdsplanet ikke ligger præcis på dem. For at spore rundt om eksisterende arbejde slår du {{ui:sketch.showPartEdges}} til (lagknappen i visningsknapperne til venstre): alle kanter på formerne tegnes så på skitseplanet, tynde og svage, som om du kiggede gennem dem, uanset hvilken højde de ligger på. Et plan der står lodret, sat på en frontflade for eksempel, viser forsiden på denne måde. Valget gemmes i browseren.
Knappen med lagene i visningsbjælken har tre tilstande: delene med alle deres kanter, kun deres blege omrids, eller helt skjult, når de bare er i vejen; skjulte dele fanges der ikke til. Et punkt, du tegner eller trækker tæt på højden eller siden af et andet punkt i skitsen, retter sig ind efter det, og en stiplet blå linje viser det; [[Alt]] holder punktet til gitteret alene. Et klik inden for en markerings ramme, på ingen af dens linjer, slipper markeringen, så du ikke behøver zoome ud for at finde et tomt sted.

![Omridset er blevet til en form. Hjørnet er rundet.](shot:sketch-result)

Med {{ui:inspector.editSketch}} kan du vende tilbage til skitsen når som helst for at ændre den. Et dobbeltklik på formen gør det samme, som i Tinkercad (en låst form forbliver lukket); {{ui:workspace.doubleClickOpensSketch}} i indstillingerne slår det fra. Afslutter du skitsen uden at ændre noget, bliver legemet, som det er. Ellers bygges det på ny, med nye kanter. Dets affasninger og afrundinger lægges på igen på de kanter, der ligger, hvor deres lå, så længe det nye legeme har lige så mange kanter som det gamle: et punkt flyttet, en side gjort længere. Med et hjørne mere eller mindre udelades de, og meddelelsen siger hvor mange; en udhuling, en forskydning eller slettede flader forsvinder altid, og afrundingerne og affasningerne på et sådant legeme forsvinder med dem. Fortryd henter alt tilbage. Et legeme, du har drejet eller flyttet i 3D-editoren, åbner der, hvor det står på pladen, drejet som du ser det der og på pladens gitter; kun et vippet eller spejlet legeme åbner i sin egen ramme.

En skitse med flere omrids giver ét legeme, og omrids, der overlapper, smelter sammen i det. Skal hvert omrids stå for sig, så vælg legemet og klik på {{ui:inspector.separateParts}}: hvert ydre omrids bliver et legeme for sig med de huller, der ligger i det, og beholder legemets højde, farve og plads. Hver del har sin egen skitse at redigere, med hjælpelinjerne, så du kan hæve eller sænke delene én ad gangen og bagefter samle eller trække dem fra hinanden. Kantbehandlinger forhindrer det: legemet deles så som et mesh.

**En anden slags legeme fra samme skitse:** mærket øverst i skitsen siger, hvad den bliver til: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} eller {{ui:sketch.modeBadgeSweep}}. Klik på det og vælg en anden, også mens du redigerer et eksisterende legeme: en importeret SVG, der kommer ind ekstruderet, bliver til en vase eller en knop, når du skifter den til {{ui:sketch.modeBadgeRevolve}}. En kontur, der går over aksen, flyttes til venstre, til dens højre kant ligger på aksen; [[Ctrl]]+[[Z]] fortryder flytningen. Når du afslutter, træder det nye legeme i det gamles sted med samme navn og farve og foden i samme højde. Kantbehandlinger forsvinder.

### Revolvering

Ved revolvering tegner du den halve tværsnit **til venstre for aksen** der vises i skitsen. Ved siden af ser du en 3D-forhåndsvisning af revolveringen. Den viser straks hvordan formen vil se ud. Du kan dreje, flytte og zoome den med musen; den lille knap i dens øverste højre hjørne, eller et dobbeltklik på den, bringer den første visning tilbage. Omridset skal være lukket. Du kan også bygge en åben linje som en streg, se nedenfor. Til sidst klik på {{ui:sketch.finishRevolve}}. De andre legemer i designet vises forfra, i samme visning som profilen, med aksen i midten: tegn profilen ved siden af dem eller over dem. Legemet står, hvor du har tegnet det, og den vandrette linje gennem midten af skitsen er jorden: en profil over den giver et legeme, der står højere, og dens laveste punkt er legemets fod. For en større radius flytter du profilen længere fra aksen, eventuelt forbi kanten af pladen: pladen vokser med skitsen, dens gitter følger med når du slipper, og minusknappen zoomer ud indtil alt passer.

En revolvet form er en eksakt form, ligesom en ekstruderet: den tager fas og rund, og du kan hule den ud, til et krus eller en vase. En form revolveret med en ældre layerling er et mesh; åbn {{ui:inspector.editSketch}} og afslut den igen for at gøre den eksakt. En profil der når hen over aksen kan ikke bygges eksakt og bliver til et mesh, som før. Skalerer du en revolvet form i 3D-editoren, rundt om eller i højden, får dens skitse den nye størrelse: profilet skaleres på tværs af aksen og i højden fra sin fod, så formen bliver så stor, som du gjorde den, når du redigerer skitsen igen. En skalering, som profilet ikke kan følge, for eksempel en oval, går tabt, når du ændrer skitsen og afslutter den; en meddelelse siger det, når du åbner den.

**Glattere runde flader: {{ui:prop.revolveSmoothness}}.** Et eksakt drejet legeme deles i små flade facetter til visning, eksport og print, og på en stor krukke kan de ses på printet. Vælg legemet og sæt {{ui:prop.revolveSmoothness}} i egenskabspanelet til {{ui:prop.revolveSmoothnessFine}} eller {{ui:prop.revolveSmoothnessExtraFine}}: de runde flader deles finere, mod flere trekanter og et langsommere design. En helix eller en mesh-drejning har {{ui:prop.sides}} til dette i stedet.

**Én sammenhængende streng: {{ui:prop.pitch}}.** En revolve gør omridset til lukkede ringe. Vælg den revolverede form og giv den i egenskabspanelet en {{ui:prop.pitch}} over 0, den højde den stiger pr. omgang, så vikler omridset sig op som en skruelinje: én sammenhængende streng som filament på en spole eller en fjeder. {{ui:prop.sweep}} bliver så til {{ui:prop.turns}}, op til 200; et negativt tal vikler venstre om. Omgange, der ligger tættere end omridset er højt, smelter sammen til én form, så en massiv kerne med fin stigning virker også. En skruelinje bygges som et mesh, så rund, fas og udhuling virker ikke på den; hold {{ui:prop.sides}} lavt ved mange omgange. En stigning på 0 giver ringe igen.

## Træk omridset langs en sti

{{ui:sketch.sweep}} trækker et omrids langs en sti: en kabelkanal der går i et hjørne, et rør, en afskærmning omkring en rem, en ring omkring en sekskant. Den sidder sammen med {{ui:sketch.extrude}} og {{ui:sketch.revolve}} i {{ui:sketch.group.create}}-gruppen.

Du tegner to ting på det samme ark:

- **Tværsnittet** som et lukket omrids, som sædvanlig. Tegn det som du ville se det, når du ser langs stien fra dens start: på tværs af stien er skitsens venstre og højre, op er op på den færdige form. Et hult tværsnit, en kanal eller et rør, er et omrids med et andet indeni. Som udgangspunkt ligger tværsnittet centreret på stien. Menuen ved siden af mærket øverst lader dig lægge dets venstre eller højre kant på stien i stedet ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, set når man ser langs stien), så et skinne kan sidde på den ene side af linjen eller følge kanten af en del. Formen står på skitseplanet med tværsnittets laveste punkt.

- **Stien** som en {{ui:sketch.construction}}: slå den til og tegn linjer eller kurver, én kæde, åben eller lukket (en lukket kæde giver en ring). Stien ligger fladt i skitseplanet.

![Skitsen til et sweep: tværsnittet som et lukket omrids, stien som en stiplet konstruktionslinje.](shot:sweep-sketch)

Tegn tværsnittet tæt på den ende af stien hvor den skal begynde; stien starter ved den ende der ligger tættest på. Klik så på {{ui:sketch.finishSweep}}. Et hjørne af lige stykker bliver en gering, en kurve bliver jævn, og tværsnittet står lodret hele vejen. Formen er eksakt, ligesom en ekstruderet: rund, fas og STEP-eksporten virker på den. Mangler et lukket omrids eller en sti, eller er der flere adskilte stier, siger layerling det. Med {{ui:inspector.editSketch}} kan du vende tilbage til skitsen og ændre tværsnittet eller stien. Du kan også importere stien direkte fra en SVG med {{ui:sketch.importSvgConstruction}} (åbne linjer er tilladt) og tværsnittet med {{ui:sketch.importSvg}}, begge i størrelsen fra filen.

![Det færdige emne: det hule profil følger stien med en gering i hvert hjørne.](shot:sweep-body)

**Et tværsnit der skifter størrelse: {{ui:sketch.sweepEndSize}}.** Feltet øverst, ved siden af menuen for kanten på stien, angiver, hvor stort tværsnittet er for enden af stien, i procent af starten. 30 løber ud i en tyndere ende, til et horn, en krog eller en gren; 150 bliver bredere, til en tragt eller en dyse; 100 bevarer størrelsen. Tværsnittet ændrer sig jævnt langs stien og omkring sin midte, så et rundt rør forbliver centreret på sin sti; ligger dets venstre eller højre kant på stien, bliver den kant liggende dér. Væggen i et hult tværsnit ændrer sig i samme forhold. Stien skal være åben og består enten kun af lige streger, hvis hjørner bliver til geringer, eller af streger og kurver, der mødes uden et skarpt hjørne. Langs en bue følger størrelsen nøjagtigt længden; langs andre kurver kan den undervejs være en smule foran eller bagud, og for enden passer den igen.

## Byg som en streg

Normalt bliver arealet inden for et lukket omrids til formen. Med {{ui:sketch.stroke}} i {{ui:sketch.group.finish}}-sektionen bygger du selve linjen i stedet, med en bredde du sætter. Kryds {{ui:sketch.strokeOn}} af i stregvinduet; skitsen viser straks hvad der kommer ud.
Knappen slår stregen til, når den åbner vinduet, så fluebenet er allerede sat; fjern det for at bygge fladen igen.

- Et **lukket omrids** bliver til en ramme. {{ui:sketch.strokeAlign}} siger hvor væggen ligger: {{ui:sketch.strokeAlign.center}} på den tegnede linje, {{ui:sketch.strokeAlign.inside}} inden i den eller {{ui:sketch.strokeAlign.outside}} uden på den. Udvendig er handy til en tolerance: tegn omridset af et hul, en svalehale for eksempel, og giv det 0,2 mm streg udenpå for at få det mellemrum printet har brug for.
- En **åben linje** bliver til en stribe – {{ui:sketch.strokeAlign.center}} på linjen eller helt på én side ({{ui:sketch.strokeSide.left}} eller {{ui:sketch.strokeSide.right}}, set i den retning linjen blev tegnet, så den tegnede linje danner en kant på emnet). {{ui:sketch.strokeCap}} sætter hvordan dens ender ser ud: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (længere med halv bredde) eller {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} gælder for begge: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} eller {{ui:sketch.strokeJoin.bevel}}.

Skitsen beholder den tegnede linje. Åbn den igen og du fortsætter med at ændre linje og streg; fjern krydset og arealet bygges igen. På et lukket omrids forbliver kurver normalt ægte kurver; på en åben linje, med affasede hjørner eller i en revolvering brydes de i korte lige stykker. En revolvering har ingen streg.

I en revolvering er stregen en tynd væg: tegn væggen af en vase eller et krus som **én åben linje** til venstre for aksen, kryds {{ui:sketch.stroke}} og sæt bredden, så drejer revolveringen båndet. Det der når hen over aksen, skæres af ved den.

## Fyld og silhuet

Du kan sætte stregen uden at åbne skitsen også: i egenskaberne for en skitseform, vælg {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} eller {{ui:prop.sketchFill.center}} under {{ui:prop.sketchFill}}, med {{ui:prop.sketchLineWidth}} og {{ui:sketch.strokeJoin}}. Formen bygges igen med det samme, hvor den står. Disse matcher Tinkercads fyld-tilstande for SVG-import: standard, ydre linje og indre linje. {{ui:prop.sketchFill.grow}} bevarer arealet fyldt og vokser det med linjebredden hele vejen rundt, med skarpe, rundede eller fasede hjørner: et basislag under en logo til flerfarvet print, som stregen udvendigt alene kun ville give som en ring. {{ui:prop.sketchFill.shrink}} gør det modsatte: arealet forbliver fyldt, og dets kant trækkes ind med stregtykkelsen hele vejen rundt, huller indbefaltet (de vokser). Brug begge på kopier af én skitse til en pasning: hullet i sin tegnede størrelse, delen der går igennem det {{ui:prop.sketchFill.shrink}} med 0,5 mm, eller en væg inde i en form der er skåret ud af samme omrids. En bredde større end omridset tillader efterlader intet. I skitsens stregvindue står de samme to valg under {{ui:sketch.strokeAlign}}. Med en streg udvendig, indvendig eller centreret gør {{ui:prop.sketchCuttingEdge}} toppen af væggen skarp: toppen løber ind til denne bredde med en 45° affasning på begge sider, som på en småkageudstikker. 0 efterlader toppen flad; skærekanten bevares når du ændrer linjebredden.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} udelader hvert omrids der ligger inden i et andet: huller og hvad der ligger i dem. Kun det ydre omrids bevares. Sammen med {{ui:prop.sketchFill.outside}} laver det en småkageudstikker: importér en SVG to gange, én med silhuetten som areal til basen og én med silhuetten og 1 til 2 mm streg udenpå som væggen. Kontakten er også i {{ui:sketch.stroke}}-vinduet i skitsetilstand.

Fas og rund på kanterne forsvinder, når formen bygges igen. {{ui:inspector.taper}} og {{ui:inspector.twist}} bliver; en tilspidsning vokser eller skrumper med omridset.

## Skrå vægge, til stempler

En ekstruderet skitse har lodrette vægge. Et stempel, en prægeform eller en dor ønsker skrå, udvendig og indvendig, med samme vægtykkelse hele vejen. layerling har ingen draft-vinkel til en ekstrudering, men for almindelige omrids får {{ui:inspector.taper}} dig derhen. En måde der virker:

1. Tegn omridset med det hul det har brug for og lav en form af det. Duplikér formen ([[Ctrl]]+[[D]]).
2. På den første form, slå {{ui:prop.sketchSilhouette}} til, så hullet fyldes, og giv den en bredere bund end top med {{ui:inspector.taper}}.
3. På kopien, åbn dens skitse igen og slet det ydre omrids, så kun omridset af hullet er tilbage. Afslut skitsen, skift formen til {{ui:inspector.hole}} og giv den en smallere bund end top med {{ui:inspector.taper}}.
4. Flyt hullet ind i den første form, hvor hullet var, og gruppér de to.

Væggene hælder nu udvendig og indvendig. {{ui:inspector.taper}} skalerer hele omridset, så det er eksakt for almindelige former, hvor du kan vælge størrelserne så væggene løber parallelt, og kun en tilnærmelse for fine detaljer som bogstaver.

## Et billede som skabelon

Med {{ui:sketch.addImage}} lægger du et foto eller en tegning under skitsen og spor den. Du kan sætte dens størrelse, gennemsigtighed og position. Når billedet sidder rigtigt, lås det med [[Ctrl]]+[[L]] så du ikke flytter det ved et uheld mens du tegner. Et låst billede er ude af vejen: klik går igennem det, så du kan vælge linjer og punkter oven på det og trække en ramme over dem. Et klik på hængelåsen i dets hjørne låser det op; [[Alt]]+klik vælger det uden at låse det op. Dækker dets indstillinger i højre kant billedet, så træk dem væk i deres titellinje; et dobbeltklik på den docker dem igen. Et ulåst billede valgt sammen med linjer eller punkter flytter med dem (ved træk, piletaster eller indtastet position), og [[Alt]] og et træk trækker en kopi af det.

{{ui:sketch.imageBrightness}} og {{ui:sketch.imageContrast}} gør det lettere at tegne et udvasket eller mørkt foto op i hånden. De ændrer kun visningen, ikke selve billedet eller det, automatisk optegning læser.

Under {{ui:sketch.imageAlign}} justerer du et foto der ikke blev taget lige:

- **{{ui:sketch.imageRotation}}:** Drej billedet omkring dets midte, med de buede pile ved dets hjørner eller som et tal i grader. Med [[Shift]] snapper pilene i 15°-trin. Inden for ringen, der vises under drejningen, snapper de i trin på 22,5°, uden for i hele grader.
- **{{ui:sketch.centreImageX}}** og **{{ui:sketch.centreImageY}}:** lægger billedets midte på X = 0 eller Y = 0. For en revolvering er X = 0 aksen, så billedet ligger så symmetrisk omkring den.
- **{{ui:sketch.calibrateImage}}:** Knappen sidder øverst, lige under forhåndsvisningen. Klik to punkter i billedet hvis afstand du kender, enderne af en lineal eller en kendt diameter, og tast den virkelige afstand. Billedet skaleres jævnt så den afstand er rigtig; det første punkt bliver hvor det var.
- **{{ui:sketch.cropImage}}:** Håndtagene på rammen beskærer nu billedet i stedet for at skalere det; hvad der klippes væk forbliver gemt og kommer tilbage med {{ui:sketch.uncropImage}} eller når et håndtag trækkes ud igen.

Alle fire rører kun referencen, aldrig skitsen.

**{{ui:sketch.traceImage}}** i billedets indstillinger sætter punkterne for dig: det optegner omridset af formen på billedet – en silhuet, et logo, et ord – og viser det i rødt over billedet, firkantede punkter for hjørner, runde for glatte punkter. {{ui:sketch.traceDark}} eller {{ui:sketch.traceLight}} vælger, hvilken del af billedet der er formen, {{ui:sketch.traceThreshold}}, hvor mørkt går over i lyst, {{ui:sketch.tracePoints}}, hvor mange punkter omridsene får tilsammen (færre giver blødere kurver, flere følger billedet nøjere), {{ui:sketch.traceCorners}}, fra hvilket knæk et punkt er et hjørne, {{ui:sketch.traceSpeck}}, op til hvilken størrelse pletter udelades, og {{ui:sketch.traceHoles}} beholder midten af et A eller O. {{ui:sketch.traceApply}} lægger omridsene ind i skitsen præcis der, hvor billedet ligger, i dets størrelse, drejning og beskæring, og markerer dem: det er almindelige punkter, der kan flyttes, bøjes eller fjernes, og [[Ctrl]]+[[Z]] fjerner dem i ét trin. Det virker bedst med tydelig kontrast; frilæg først et foto med en urolig baggrund. Hvad der falder væk – uden om omridsene, i hullerne, hvad der er skåret væk – dækker forhåndsvisningen med pladens farve, så man kun ser det af billedet, der bliver tilbage. Omrids, der ligger så tæt, at grove kurver ville krydse hinanden, får selv flere punkter; kortet siger det så. Til en kant uden for eller inden for omridset giver du skitselegemet en kontur uden for eller inden for linjerne, eller du forskyder det færdige legeme.

Til et foto – fx et legetøjstog på et hvidt bord – vælger du under {{ui:sketch.tracePart}} **{{ui:sketch.traceObject}}**: baggrunden er farven ved billedets kant, og alt, der skiller sig ud fra den, bliver ét omrids, uanset farver; {{ui:sketch.traceThreshold}} bestemmer så, hvor tydeligt. Et farverigt billede på en jævn baggrund starter sådan. {{ui:sketch.tracePickAreas}} giver flere omrids: klik på en flade i billedet, fx et vindue, så får fladen med samme farve omkring stedet et omrids ({{ui:sketch.traceAreaTolerance}} bestemmer, hvor ens). Huller og valgte flader står under {{ui:sketch.traceList}}; peger du på en, fremhæves den i forhåndsvisningen, ✕ fjerner den, og med {{ui:sketch.traceCut}} slået fra tegnes den som hjælpelinje i stedet for et hul. En flade, der når ud til billedets kant, er baggrunden og tages ikke med. Hvad ingen tærskel og ingen farve kan skelne – en skygge lige så mørk som hjulene over den – fjerner {{ui:sketch.traceTrim}}: klik hjørner rundt om den (et klik på det første hjørne, et dobbeltklik eller [[Enter]] lukker den), og omridset følger snittet; på listen står det som „Snit 1“.

Træet ved siden af et hus, en figur foran en urolig baggrund – hvor ingen farve skiller formen fra resten, fanger **{{ui:sketch.traceLasso}}** den: klik groft langs dens kant, og mellem to klik følger linjen selv kanten, også rundt i buer; mens du bevæger dig, viser forhåndsvisningen allerede, hvor den vil løbe. Et klik på det første punkt, et dobbeltklik eller [[Enter]] lukker den, [[Esc]] kasserer den. På listen står den som „Lasso 1“ med valget {{ui:sketch.traceRegionAdd}} (fladen kommer med i formen) eller {{ui:sketch.traceTrim}} (den tages væk); hvert snit har samme valg. Under {{ui:sketch.tracePart}} gør **{{ui:sketch.traceLassoOnly}}** kun det, du fanger på den måde, til formen – intet andet af billedet.

![Et tegnet hus optegnet som objekt, tærsklen sænket for den lyse væg: den magnetiske lasso har skåret træet væk, og de otte ruder er valgt som huller.](shot:trace-house)

![Huset som legeme: uden træet, vinduerne skåret igennem.](shot:trace-house-body)

## Taster i skitsetilstand

| Taste | Virkning |
| --- | --- |
| [[Esc]] | læg noteværktøjet fra dig; ellers afslut den påbegyndte linje, og læg så værktøjet fra dig (tilbage til {{ui:sketch.select}}), ryd derefter markeringen |
| [[Delete]], [[Backspace]] | slet det valgte element |
| [[Ctrl]]+[[C]] | kopier markeringen |
| [[Ctrl]]+[[X]] | klip markeringen |
| [[Ctrl]]+[[V]] | indsæt |
| [[Ctrl]]+[[D]] | duplikér markeringen |
| [[Ctrl]]+[[Z]] | fortryd |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | gendan |
| [[Ctrl]]+[[A]] | vælg alle punkter og linjer |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | mens du tegner: snap linjen i 15°-trin; mens du trækker: hold flytningen på én akse |
| [[X]], [[Y]] | mens du tegner eller trækker: hold linjen eller flytningen på den akse; samme tast igen slipper |
| musehjul | mens du tegner: zoom, med [[Z]] holdt nede lidt længere eller kortere; mens du trækker: lidt længere eller kortere, med [[Z]] holdt nede zoom |
| [[Alt]] | når du sætter eller trækker et punkt: kun på gitteret, uden at fange hjørner og midtpunkter; med {{ui:sketch.select}}: klik på et punkt skifter mellem hjørne og blødt punkt, træk i et håndtag deler håndtagene, træk i en linje bøjer den til en kurve, træk i en markering af flere dele eller et billede for at trække en kopi |
| ciffer, [[<]], [[Tab]], [[Enter]] | mens du tegner: tast og sæt længden og vinklen på den næste linje |
| [[1]] til [[5]] | mens der ikke tegnes: vælg {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} eller {{ui:sketch.freehand}}; med {{ui:sketch.select}} og en markering gør [[1]]–[[3]] lige/hjørne, kurve eller glat |
| [[6]], [[7]], [[8]] | mens der ikke tegnes: slå {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} og {{ui:sketch.bezierSplit}} til eller fra; [[8]] deler håndtagene på de markerede bløde punkter |
| [[R]] | drej den lukkede skitse 45° |
| [[Ctrl]]+[[L]] | lås eller lås op for skabelonbilledet, eller det valgte omrids |
| [[N]] | sæt en note: det næste klik placerer den på skitsen |
| [[Shift]]+[[N]] | vis eller skjul noterne |

> **Tip:** Tegn så få punkter som muligt. Et omrids med få velplacerede punkter giver en glattere form end en virvar af mange.
