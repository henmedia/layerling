---
title: "Skisser: fra omriss til legeme"
summary: Tegn et flatt omriss, avrund eller fas hjørnene, og trekk eller roter det til et legeme.
---

Ikke alt kan settes sammen av grunnformer. For deler med sin egen kontur, som en brakett, en tannprofil eller en vase, tegner du først **omrisset** og lager deretter et legeme av det. Det er dette skissemodusen er til for.

## Starte en skisse

Øverst bytter du fra {{ui:editor.modeGeometry}} til {{ui:editor.modeSketch}}. I gruppen {{ui:sketch.group.create}} på verktøybåndet står tre knapper side om side for hva omrisset skal bli:

- **{{ui:sketch.extrude}}:** Omrisset trekkes oppover, som en pepperkakeform.
- **{{ui:sketch.revolve}}:** Omrisset dreies rundt en akse, som på en dreiebenk. Det gir vaser, kopper, kjegler og alt som er rundt.
- **{{ui:sketch.sweep}}:** Omrisset trekkes langs en bane: en kabelkanal som går rundt et hjørne, et rør, en ring rundt en form. Se Sveipe langs en bane nedenfor.

Editoren viser deretter et ark med et rutenett. Det er tegneflaten din.

Skissen ligger på arbeidsplanet. For å tegne på en flate på et legeme, for eksempel for et omriss som skal starte høyere oppe, legger du først arbeidsplanet på den flaten med [[W]] (se [Visning og arbeidsplan](chapter:view-and-workplane)), og starter deretter skissen.

## Tegning

Verktøybåndet i skissemodus er delt inn i områder. Nedenfor har hvert verktøy sitt eget kort: hva du gjør, ett trinn per linje, og etter en pil hva som skjer da. Tasten til høyre på et kort velger verktøyet.

### Tegneverktøy

::: icon=line {{ui:sketch.line}} | [[1]]
= Tegner rette linjer fra punkt til punkt.
Klikk punkter etter hverandre.
Hold inne [[Shift]] for å feste den nye linjen i trinn på 15°, inkludert vannrett og loddrett.
Et trykk på [[X]] eller [[Y]] holder i stedet linjen helt vannrett eller loddrett til du klikker; en stiplet linje og en merknad øverst viser det, og samme tast igjen slipper den.
Musehjulet zoomer mens du tegner. Hold inne [[Z]] mens du dreier for å gjøre linjen litt lengre eller kortere i stedet: 0,01 mm per hakk, 0,1 mm sammen med [[Shift]].
=> Lengden og vinkelen på den nye linjen vises ved pekeren.
Hvis du vil skrive inn hvor lang den skal være, kan du se [Linjer med tall](#lines-by-numbers).
> Et punkt du klikker, havner på rutenettet som er angitt under {{ui:inspector.snapGrid}}, med mindre det fester seg til et hjørne eller et midtpunkt i nærheten. Med [[Shift]] holdt inne kommer 15°-trinnet først: lengden går fortsatt i trinn på rutenettet, men endepunktet kan ligge mellom rutenettlinjene.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Tegner en sirkelbue gjennom tre punkter.
Klikk på de to endepunktene for buen.
Klikk på et tredje punkt som buen skal gå gjennom.
=> Frem til det tredje klikket følger en forhåndsvisning pekeren; etter det oppgir meldingen radiusen.
=> Et endepunkt som klikkes på et eksisterende punkt, kobles til det, slik at en bue kan lukke et omriss.
[[Esc]] forkaster punktene du har klikket så langt; et nytt trykk på [[Esc]] går tilbake til {{ui:sketch.select}}.
> Når buen er tegnet, er den vanlig geometri laget av punkter og kurver: flytt, klipp eller visk den ut som enhver annen linje.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Tegner Bézier-kurver med håndtak du drar ut fra hvert punkt.
Klikk på et punkt og dra i den retningen linjen skal fortsette, som med penneverktøyet i Illustrator eller Inkscape.
=> Jo lenger du drar, desto mer bøyer den seg.
=> Stykket bort til det nye punktet bøyer seg med mens du drar, slik at du ser hva du får.
=> Når du slipper, bøyer den stiplede linjen bort til pekeren seg også: den viser det neste stykket slik et klikk ville tegnet det.
> Kommer du fra Tinkercad og bare vil klikke punkter? Bruk verktøyet {{ui:sketch.smooth}}.
> Det første stykket bøyer seg bare ved starten hvis du drar ved det første punktet også. Hvis du bare klikker, går linjen rett ut fra det punktet; for å bøye den senere velger du punktet med {{ui:sketch.select}} og drar i håndtaket.
> Et punkt du bare klikker på, drar ikke i linjen: mellom to klikkede punkter forblir linjen rett, som i Tinkercad. Håndtakene vises likevel, slik at du kan bøye den senere.
> Når {{ui:sketch.bezierSplit}} ([[8]]) er slått på i tegnegruppen, får nye trukne Bézier-punkter delte håndtak med en gang: mens du drar trekkes begge symmetrisk ut som vanlig, deretter justeres hver side for seg, og layerling husker bryteren.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Tegner en myk, flytende kurve gjennom punktene du klikker på.
Klikk punkter etter hverandre.
=> Verktøyet legger en jevn, flytende bane gjennom punktene du klikker på.
> I de to endene av en åpen linje går kurven rett mot neste punkt, slik at det første og det siste stykket bøyer seg mindre enn de andre. Hvis du vil bøye et av dem mer, velger du endepunktet med {{ui:sketch.select}} og drar i håndtaket. I et lukket omriss bøyer alle punktene seg likt.
:::

::: Lukke eller avslutte en linje
For å lukke omrisset klikker du på det første punktet igjen til slutt.
For å avslutte kjeden av linjer uten å lukke omrisset høyreklikker du uten å flytte pekeren, eller dobbeltklikker på det siste punktet.
[[Esc]] avslutter også kjeden, og verktøyet forblir aktivt til neste linje; et nytt trykk på [[Esc]] går tilbake til {{ui:sketch.select}}.
Hvis du bytter til {{ui:sketch.line}}, {{ui:sketch.bezier}} eller {{ui:sketch.smooth}} midt i en kjede, fortsetter linjen fra det siste punktet.
=> Et legeme kan bare lages av et **lukket** omriss.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Tegner frihåndsstreker som blir til redigerbare punkter og kurver.
Tegn med penn, finger eller mus, som på papir.
=> Når du løfter den, blir linjen gjort om til vanlige punkter: et hjørne der den svingte skarpt, og jevne punkter imellom – bare så mange som formen trenger, slik at hvert punkt kan dras etterpå.
Zoom inn for fine detaljer: jo nærmere du ser, desto nøyere følger linjen hånden din.
=> En linje som slutter der den begynte, lukker seg til et omriss som kan bli et legeme; en åpen linje forblir en linje, til {{ui:sketch.stroke}} eller som en bane å sveipe langs.
Begynn oppå linjer eller et malbilde for å tegne av et bilde for hånd.
Begynn eller avslutt et strøk ved en åpen ende for å fortsette den linjen, slik at en form kan tegnes i flere strøk.
> Strøket følger ikke festerutenettet, slik at det følger hånden din. Et punkt du drar i etterpå, fester seg derimot til rutenettet, med mindre {{ui:inspector.snapGrid}} er slått av.
:::

> Så lenge ingen linje blir tegnet, velger [[1]] til [[5]] et tegneverktøy og [[6]] til [[8]] slår {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} og {{ui:sketch.bezierSplit}} av og på; mens en linje blir tegnet, skriver talltastene inn lengden på den (se nedenfor). Med verktøyet {{ui:sketch.select}} og linjer eller punkter valgt endrer [[1]] til [[3]] dem i stedet: [[1]] gjør linjer rette og punkter til hjørner, [[2]] gjør linjer til kurver, og [[3]] gjør punkter jevne. [[8]] deler håndtakene på de valgte jevne punktene. Når ingenting er valgt, velger de verktøy som før.

> Mens en linje, kurve eller bue er under tegning, flytter piltastene neste punkt ett rutenettsteg ([[Shift]] for større steg, [[Alt]] for fint steg), med forhåndsvisning, lengde og vinkel som vanlig; [[Enter]] plasserer punktet der, og når du beveger musen igjen, tar pekeren over.

### Former

::: {{ui:sketch.addShape}}
= Plasserer en ferdig kontur som rektangel, sirkel, polygon eller stjerne.
Velg et ferdig omriss: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (en skive med hull), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} eller {{ui:sketch.star}}.
Klikk på formen for å bære den med pekeren og klikk der den skal ligge (er {{ui:workspace.cruise}} av, havner den i skissens origo; [[Esc]] avbryter), eller dra den fra menyen dit du vil ha den. Den nye formen forblir valgt med én gang.
Nederst i menyen angir {{ui:sketch.polygonSides}} antall sider på polygonet og antall spisser på stjernen, og {{ui:sketch.starInner}} hvor dypt inn mot midten stjernens fordypninger går (10 til 90 prosent av ytre radius).
=> Begge gjelder for den neste formen du legger til.
=> Som alle skisseformer består de av vanlige hjørnepunkter etterpå, slik at du kan flytte, avrunde eller fase dem ett og ett.
> Rektangelet starter med bredden og dybden som er angitt for boksen under {{ui:workspace.shapeDefaults}} i innstillingene, og sirkelen og ellipsen starter med bredden til sylinderen der; uten en egen standardverdi, og for de andre formene, starter de med en bredde på 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Importerer en SVG-fil som skisselinjer og kurver i virkelig størrelse.
Hent en SVG-fil rett inn i skissen som linjer og Bézier-kurver fra gruppen {{ui:sketch.group.draw}} – både lukkede omriss og åpne linjer fungerer, i størrelsen fra filen. Oppgir filen sidestørrelsen i millimeter, centimeter, tommer eller punkter (`width="14.9906mm"`), slik eksporter fra CorelDRAW, Illustrator eller Inkscape gjør, er det størrelsen du får, uansett hvor fint filens eget koordinatnett er; en fil uten en slik størrelse leses med én enhet som én millimeter.
Velg {{ui:sketch.importSvgConstruction}} for å hente alle importerte linjer inn som konstruksjonslinjer i ett steg, klar som bane for sveip.
=> De importerte linjene forblir valgt slik at du kan flytte, skalere eller plassere dem med en gang, og [[Ctrl]]+[[Z]] angrer hele importen i ett steg.
:::

::: Overlappende omriss
Skyv to lukkede omriss over hverandre.
=> De forblir to legemer som slås sammen i 3D-editoren; overlappingen blir ikke et hull.
=> Flytting kobler ikke sammen linjene der de krysser hverandre, slik at du kan dra formene fra hverandre igjen.
Tegner du derimot en linje tvers over andre, legger layerling inn et punkt i hvert kryss.
> Et hull oppstår bare når et omriss ligger helt inni et annet.
:::

### Velge og endre

::: icon=select {{ui:sketch.select}}
= Velger, flytter, skalerer og roterer punkter, linjer og konturer.
Klikk på et punkt eller en linje og dra for å flytte.
Klikk inne i et lukket omriss for å velge hele omrisset; klikker du inne i et hull, velger du hullet.
=> Du kan dra eller endre størrelsen på det med én gang.
Hold inne [[Shift]] og klikk for å legge et punkt, en linje eller et lukket omriss til i utvalget eller ta det ut igjen, slik at du kan flytte flere sammen.
Dra en boks over tomt område for å velge alt inni den; hold inne [[Shift]] mens du drar for å legge til i utvalget.
Dra en linje for å flytte den sammen med de to endepunktene sine, eller hele utvalget hvis den er en del av et utvalg.
Piltastene flytter utvalget ett trinn på rutenettet, og sammen med [[Shift]] et større trinn.
Hold inne [[Shift]] mens du drar for å holde flyttingen langs én akse.
Trykk [[X]] eller [[Y]] mens du drar for å holde flyttingen på den aksen til du slipper; samme tast igjen frigjør den.
Drei musehjulet mens du drar for å føre det et trinn videre i draretningen; det hjulet legger til, blir værende til du slipper.
:::

::: Rammen rundt utvalget
Dra i et hjørnehåndtak for å endre bredde og høyde samtidig; hold inne [[Shift]] for å beholde proporsjonene og [[Alt]] for å skalere om midten (kan kombineres med [[Shift]]).
Dra i et sidehåndtak for å endre bare én retning (med [[Alt]] symmetrisk om midten).
Klikk på målboblen for bredde eller høyde for å skrive inn en ny størrelse, også som et regnestykke («60+12,5») eller i prosent («150%»).
Dra i de buede pilene utenfor hjørnene for å rotere hele utvalget rundt midten.
=> Tallet over pekeren viser vinkelen; med [[Shift]] holdt inne går det i trinn på 15°.
=> Mens du roterer, vises en ring: med pekeren inni ringen festes rotasjonen i trinn på 22,5°, og utenfor går den i hele grader, uavhengig av rutenettet.
[[R]] roterer et helt lukket omriss 45° for hvert trykk.
Drei musehjulet mens du holder et håndtak for å gjøre utvalget et trinn større eller mindre, eller rotere det et trinn videre. Når du roterer, er et hakk 0,1°, eller 0,01° med [[Ctrl]], så brøkdeler av en grad også går.
:::

::: Linjen over skissen
{{ui:sketch.keepProportions}} beholder proporsjonene uten [[Shift]]: hjørnene og sidene strekker da begge retninger likt, og en inntastet bredde eller høyde endrer også den andre.
=> layerling husker bryteren.
Feltene X og Y viser hvor midten av utvalget ligger, i enheten til arbeidsområdet, fra skissens origo. Skriv inn en verdi for å flytte det dit, for eksempel et hull nøyaktig 12 mm fra midten. Y teller oppover, som i 3D-editoren.
Når to eller flere omriss er valgt, kan linjen også justere dem: venstre, midtstilt eller høyre, og topp, midtstilt eller bunn, på rammen rundt alle sammen.
=> Hvert omriss flytter seg som en helhet og beholder formen sin; midtstilt begge veier blir to sirkler til en ring.
:::

::: Låse et omriss | [[Ctrl]]+[[L]]
Klikk på {{ui:sketch.lockOutline}} på linjen for å låse det valgte omrisset, på samme måte som et låst legeme i 3D-editoren.
=> Det kan ikke lenger flyttes, endres i størrelse, roteres eller endres. Linjene blir blekere, punktene grå, og håndtakene på rammen blir grå og reagerer ikke lenger.
=> Linjer kan fortsatt starte fra hjørnene.
=> Når omriss justeres, blir et låst omriss stående der det er, og de andre justeres etter det.
For å låse det opp klikker du på hengelåsen i hjørnet mens det er valgt, eller klikker på {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Legger til punkter på en linje eller fjerner punkter mens konturen forblir lukket.
Klikk på et linjestykke for å legge til et punkt.
=> Verktøyet forblir valgt, så du kan legge til flere punkter etter hverandre.
Med verktøyet {{ui:sketch.select}} legger et dobbeltklikk på en linje også til et punkt der.
Klikk på et punkt for å fjerne det.
=> layerling kobler sammen de to nabopunktene, slik at omrisset forblir lukket.
=> I et kryss, som der en linje skjærer en sirkel, kobles sidene som fortsetter rett frem sammen: bue med bue, linje med linje, og sirkelen forblir rund.
:::

::: icon=erase {{ui:sketch.erase}}
= Fjerner punkter, linjer eller enkelte buestykker du klikker på eller drar over.
Klikk på et punkt eller en linje for å fjerne det.
Dra en ramme over flere for å fjerne alt inni den.
Når noe er valgt, sletter knappen utvalget.
For å fjerne bare en del av en sirkel, for eksempel et avrundet hjørne, klikker du nøyaktig på det buestykket mellom to punkter.
=> Resten blir stående.
:::

::: Lukke en åpning
Dra den ene åpne enden over på den andre, for eksempel etter at du har visket ut én side av en sekskant.
=> Den fester seg der, og de to blir til ett punkt, slik at omrisset blir lukket igjen.
:::

::: icon=image {{ui:sketch.addImage}}
= Legger et malbilde under skissen som du kan tegne etter.
Legg et malbilde under skissen for å tegne etter det, se [Et bilde som mal](#a-picture-as-template).
:::

### Utklippstavle og historikk

::: Kopier, lim inn, dupliser, slett
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} og {{ui:editor.tool.delete}} fungerer på de valgte punktene, linjene og bildene, som i 3D-editoren; [[Ctrl]]+[[X]] klipper ut.
=> Innlimt og duplisert geometri havner ved siden av originalen med minst 10 mm mellomrom, i hele trinn på festerutenettet, på en ledig plass der den ikke berører noen eksisterende linje, slik at den aldri blir koblet sammen med det som allerede er der.
=> Den forblir valgt, slik at du kan dra den rett på plass.
=> Vil du sette en kopi der du vil ha den, velger du flere deler (eller et malbilde), holder [[Alt]] ([[Option]] på Mac) og drar i en av linjene, inne i rammen eller i bildet. Én enkelt valgt linje bøyes i stedet av dette draget.
=> Trykker du deretter på [[Ctrl]]+[[D]], går neste kopi like langt videre samme vei, som i 3D-redigeringen: ett drag og noen få trykk gir en hel rekke. Det samme gjelder en kopi du har flyttet etter at du dupliserte den. Slike kopier kan også berøre eller krysse andre linjer. Så snart du velger noe annet, eller dreier kopien eller endrer størrelsen på den, havner den neste på en ledig plass igjen.
{{ui:sketch.undo}} og {{ui:sketch.redo}} går ett trinn tilbake og frem igjen.
:::

### Notater

::: {{ui:editor.tool.note}} | [[N]]
Klikk på {{ui:editor.tool.note}} under {{ui:sketch.viewControls}}, og klikk deretter der notatet skal stå: hvor som helst, også på en linje.
Dra i nålen for å flytte det; et klikk på nålen folder kortet sammen.
=> Notatene i en skisse tilhører legemet: i 3D-visningen sitter de oppå et ekstrudert eller sveipt legeme og på den tegnede profilen til et dreid legeme, og de følger med når det flyttes.
=> Når du åpner skissen igjen, vises alle notatene til legemet, også de som er plassert i 3D.
{{ui:sketch.undo}} angrer et notat på samme måte som en linje, og {{ui:sketch.cancel}} forkaster endringene i notatene.
> Mer i kapittelet [Måling og notater](chapter:measuring-and-notes).
:::

### Visning og mål

::: Flytte visningen
Panorer med midtre museknapp, eller med [[Shift]] eller [[Ctrl]] pluss høyre museknapp, som i 3D-editoren. Du kan også dra med venstre museknapp mens du holder [[Ctrl]] nede.
Uten midtre museknapp, for eksempel på styreflaten til en bærbar PC, gir {{ui:camera.showScrollbars}} i {{ui:camera.controls}} skissen de samme to rullefeltene som i 3D-editoren: ett langs bunnen og ett langs høyre kant.
Når ingenting er valgt, forskyver [[Ctrl]] og piltastene den også: en tidel av visningen per trykk, halvparten med [[Shift]] i tillegg; skissen flytter seg dit pilene peker.
[[Home]] viser hele arbeidsplanet igjen, [[F]] zoomer til utvalget (når ingenting er valgt, gjør den det samme som [[Home]]), og [[+]] og [[−]] zoomer inn og ut, som i 3D-editoren.
Når ingenting er valgt, kan du dobbeltklikke på et tomt sted for å flytte det til midten av visningen.
> Valget {{ui:workspace.doubleClickCentersView}} i innstillingene slår av dette dobbeltklikket.
:::

= {{ui:sketch.showMeasurements}} skjuler og viser linjelengder, vinkler og punktkoordinater i skissen.

::: Mål
Klikk på en linje eller et punkt.
=> Skissen viser lengden på linjen, eller for et punkt lengden på linjene som møtes der.
Knappen {{ui:sketch.showMeasurements}} i visningslinjen til venstre skjuler og viser disse målene når de er i veien, for eksempel mens du former kurver. Når pekeren hviler på et punkt, viser en liten etikett ved siden av punktets X og Y i enheten til arbeidsområdet, fra skissens origo, og følger med mens punktet dras; knappen skjuler denne etiketten også.
Verktøyet {{ui:camera.tapeTools}} i visningslinjen til venstre måler avstanden mellom to punkter; det fortsetter å fungere selv om målene er skjult.
:::

![Et L-formet omriss. Ved det valgte hjørnepunktet øverst til venstre vises lengdene på de to linjene i millimeter og vinkelen mellom dem i grader.](shot:sketch-outline)

::: Skrive inn en lengde
Klikk på målboblen på en rett linje og skriv inn lengden.
[[Enter]] bruker den, [[Esc]] avbryter.
=> Linjen beholder retningen sin, startpunktet blir stående der det er, og linjene i den andre enden følger med. Hvis et endepunkt er valgt, flytter det på seg.
[[Alt]]+[[Enter]] lar i stedet linjen vokse til begge sider ut fra midten.
=> På kurver viser boblen bare lengden.
:::

## Linjer med tall

Når du har satt det første punktet med {{ui:sketch.line}} eller {{ui:sketch.smooth}}, skriver du bare inn et tall: to felt åpnes ved siden av linjen, {{ui:sketch.typedLength}} i enheten til arbeidsområdet og {{ui:sketch.typedAngle}} i grader. [[<]] eller [[Tab]] flytter til vinkelen, slik at «50<30» gir en linje på 50 mm ved 30°, som i AutoCAD. [[Enter]] setter punktet, og du kan skrive inn den neste linjen med én gang; [[Esc]] lukker feltene uten å avslutte linjekjeden.

Vinkelen teller mot klokken fra høyre: 0° til høyre, 90° opp, 180° til venstre, 270° ned. Lar du den stå tom, følger linjen pekeren, slik at du bare oppgir lengden og viser retningen med musen. Regnestykker som «40+12,5» fungerer i begge feltene. Hvis punktet ville havnet for langt utenfor utskriftsplaten, sier feltet fra om det og venter på en annen verdi.

## Bøye en rett side

Velg en rett linje og klikk på {{ui:sketch.curveLine}} på linjen som dukker opp: siden bøyer seg ut til en kurve, som i Tinkercad, og viser de to håndtakene sine. Dra i dem for å forme kurven; jo lenger ut et håndtak står, desto kraftigere blir buen. Under pekeren blir et håndtak oransje, og det fanger også opp et klikk rett ved siden av seg, slik at et malbilde under ikke flyttes ved en feil. {{ui:sketch.straightenLine}} gjør siden rett igjen. Et punkt du velger, kan gjøres jevnt med {{ui:sketch.smooth}}: det får egne håndtak, og linjene ved siden av blir kurver. Med tre eller flere punkter valgt legger {{ui:sketch.curveThroughPoints}} på linjen én flytende kurve fra det første punktet til det siste, gjennom hvert punkt imellom, slik verktøyet {{ui:sketch.smooth}} tegner en; linjene utenfor de to endene blir værende som de er. Andre programmer kaller dette «Fit curve» eller «Fit point spline». De to fungerer forskjellig: {{ui:sketch.curveLine}} bøyer hver valgte side for seg og beholder hjørnene mellom dem, for eksempel for en bue på én side; {{ui:sketch.curveThroughPoints}} legger én kurve gjennom punktene uten hjørner igjen, for å glatte ut en taggete sporet kant. Klikk på et håndtak så lyser det opp: piltastene flytter det da ett trinn på rutenettet, og med [[Shift]] et større trinn, slik at du kan stille inn en kurve nøyaktig. {{ui:sketch.flipCurve}} legger buen på en krum side over på den andre siden av linjen mellom endene, hvis den buler feil vei. {{ui:sketch.splitHandles}} i linjen deler håndtakene på et valgt kurvepunkt eller på flere valgte punkter og linjer samtidig i ett angretrinn uten å endre formen; skarpe hjørner uten håndtak og låste punkter hoppes over.

Et punkt viser sin type med formen: en **sirkel** er et glatt punkt, en **firkant** er et punkt der håndtakene beveger seg hver for seg (delte håndtak), en **rombe** er et hjørne uten håndtak.

Med {{ui:sketch.select}} gjør [[Alt]] og et klikk på et punkt et hjørne til et jevnt punkt og et jevnt eller delt punkt til et hjørne igjen. Hold [[Alt]] inne når du tar tak i et håndtak, så deles de to håndtakene og bare den siden flytter seg. [[8]] deler håndtakene på de valgte jevne punktene.

Med {{ui:sketch.select}} kan du holde [[Alt]] inne og dra hvor som helst langs en linje for å bøye en rett side direkte til en kurve eller omforme en kurve med direkte forhåndsvisning; endepunktene blir stående og håndtakene justeres automatisk (jevne punkter holder motsatte håndtak på linje). Når du slipper, lagres det som ett angretrinn, [[Esc]] avbryter, og vanlig draing flytter fortsatt linjen.

Verdier kan også skrives inn. Et valgt punkt viser {{ui:sketch.selectionX}} og {{ui:sketch.selectionY}} på linjen: hvor det ligger, i enheten til arbeidsområdet, fra skissens origo, der Y teller oppover. Klikk på et håndtak, så viser linjen {{ui:sketch.handleX}} og {{ui:sketch.handleY}} i stedet: hvor håndtaket ligger ut fra sitt eget punkt. På et jevnt punkt roterer det motsatte håndtaket med. Gi det tilsvarende håndtaket på den andre siden samme Y og X med motsatt fortegn, så blir kurven nøyaktig speilvendt; {{ui:sketch.mirror}} speiler en hel halvdel på én gang.

For å rette inn to rette linjer velger du den som skal roteres og klikker på {{ui:sketch.makeParallel}} eller {{ui:sketch.makePerpendicular}} på linjen, og klikker deretter på den andre linjen. Den valgte linjen dreier seg rundt en av endene sine til den ligger parallelt med eller i rett vinkel på den andre, uansett vinkel, og beholder lengden sin; den andre linjen blir liggende der den er. På en rett side av et lukket omriss dreier hele formen seg rundt den enden slik at formen bevares, med mindre den andre linjen er en side av den samme formen: da dreier bare den valgte siden seg. Der de to linjene møtes i et hjørne, dreier den seg rundt det hjørnet. Det er et engangstrinn: ingenting forblir koblet sammen, så begge linjene kan flyttes etterpå.

![Undersiden av det L-formede omrisset bøyd til en kurve, med de to håndtakene i endene.](shot:sketch-curve)

## Lese og skrive inn vinkler

Klikk på et hjørnepunkt der **to rette linjer** møtes: ved siden av lengdene viser layerling **vinkelen** mellom dem i grader, med en liten bue. På et lukket omriss er det vinkelen inni formen, slik at et innhakk viser over 180°. Klikk på verdien og skriv inn en ny vinkel. En av de to linjene dreier seg da rundt hjørnet og beholder lengden sin, mens den andre blir stående der den er. Linjen som dreier seg, tegnes stiplet; [[Tab]] bytter til den andre, [[Enter]] bruker verdien og [[Esc]] avbryter. Det som henger i den fjerne enden av den dreide linjen, følger med.

Et låst punkt blir stående der det er, og en inntastet verdi jobber rundt det: en lengde flytter den frie enden av linjen, og en vinkel dreier linjen som har en fri ende lengst borte. Et enkelt punkt kan også låses: velg det og trykk [[Ctrl]]+[[L]]. Slik kan du gjøre et omriss nøyaktig ett hjørne om gangen: lås et hjørne, skriv inn lengden og vinkelen på neste linje, lås enden av den, og fortsett.

Å flytte et punkt endrer tre vinkler: ved selve punktet og ved de to nabohjørnene i de fjerne endene av linjene. Derfor viser layerling de to også, og hver av dem kan klikkes på og skrives inn. Slik kan du for eksempel sette hjørnet nederst til venstre til 75,5° mens punktet øverst til venstre, som flytter seg for å få det til, er valgt. Du kan regne her også, f.eks. «90-14,5».

Et hjørne viser ingen vinkel der en kurve møter det, eller der mer enn to linjer møtes. Knappen {{ui:sketch.showMeasurements}} i visningslinjen til venstre skjuler vinkelen sammen med lengdene.

## Avrunde eller fase hjørner

= {{ui:sketch.chamferCorner}}: kutter et hjørne av omrisset på skrå.
= {{ui:sketch.filletCorner}}: runder av et hjørne av omrisset med den valgte radiusen.

Klikk på et hjørnepunkt og velg {{ui:sketch.filletCorner}} eller {{ui:sketch.chamferCorner}}. Et lite felt dukker opp for {{ui:sketch.filletRadius}} eller {{ui:sketch.chamferDistance}}. Skriv inn størrelsen og bekreft med haken. Dette fungerer for hjørner mellom to rette linjer. Feltet starter med størrelsen du brukte sist, hver for seg for avrunding og fas, så neste hjørne får det samme med et klikk og [[Enter]].

Flere hjørner på én gang fungerer også: velg dem med [[Shift]] og et klikk på hvert, eller dra en ramme rundt dem, og velg {{ui:sketch.filletCorner}} eller {{ui:sketch.chamferCorner}} fra linjen som dukker opp. Alle får samme radius eller avstand. Der to valgte hjørner deler en side, tar hvert av dem høyst 45 % av den, slik at et rektangel som avrundes hele veien rundt, blir likt i alle hjørner. Punkter som ikke er et hjørne mellom to rette linjer, blir utelatt, og meldingen sier hvor mange. En ramme rundt en hel form, eller et klikk inni den, velger hjørnene og linjene sammen, og linjen tilbyr da {{ui:sketch.curveLine}} og {{ui:sketch.straightenLine}} for alle de valgte linjene ved siden av hjørneverktøyene.

![Hjørnet øverst til venstre er avrundet med 12 mm radius.](shot:sketch-fillet)

## Speiling

= Speiler en kopi av de merkede punktene og linjene over en loddrett eller vannrett akse, eller over en rett linje.

Velg punkter og linjer (klikk, [[Shift]] og klikk, eller dra en ramme rundt dem) og klikk på {{ui:sketch.mirror}} på linjen. Velg deretter aksen: {{ui:sketch.mirrorLeftRight}} speiler over den loddrette aksen gjennom midten av platen, {{ui:sketch.mirrorTopBottom}} over den vannrette, og {{ui:sketch.mirrorAcrossLine}} over en rett linje i skissen som du klikker på etterpå. Kopien legges til på den andre siden mens originalen blir stående; ingenting er koblet sammen, så du kan endre hver av dem for seg. Punkter som ligger på aksen, deles, slik at et halvt omriss der endene sitter på aksen, blir til ett lukket omriss: tegn halvparten av en brakett, velg den, speil den og lag legemet. En konstruksjonslinje egner seg godt som akse. [[Esc]] avbryter.

## Konstruksjonslinjer

En konstruksjonslinje hjelper deg med å plassere punkter uten å bli en del av legemet. Den tegnes stiplet og teller aldri som omriss: du kan dra den så langt utenfor formen du vil, uten at legemet vokser.

- Slå på {{ui:sketch.construction}} ([[6]]) i gruppen {{ui:sketch.group.draw}}. Nye linjer, også de du taster inn med mål, blir da konstruksjonslinjer. Knappen bytter tilbake til vanlige linjer.
- En linje du allerede har tegnet, blir en konstruksjonslinje når du klikker på den og velger {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} gjør den til en vanlig linje igjen. Dette fungerer også for flere valgte linjer eller en hel valgt form (dra en ramme eller trykk [[Ctrl]]+[[A]]): ett klikk gjør om alle valgte linjer i ett angresteg. Tegner du en vanlig linje fra den ene enden av en konstruksjonslinje til den andre, overtar den plassen.
- Nye punkter fester seg der en konstruksjonslinje krysser en annen linje – en blå ring viser det – og til endene på konstruksjonslinjen. Slik plasserer du et hjørne på en midte, i en fast avstand fra en kant eller i et kryss, uten å regne.
- Nye punkter fester seg også til midten av hver rette linje i skissen, til sentrum av hver sirkel og hvert avrundede hjørne, og til midten av sidene på en boks som vises under. Et punkt som dras, ignorerer midten av sine egne linjer.
- Et utvalg du drar, fester seg med både midten og sine egne punkter: de lander på endene, hjørnene og midtpunktene til de andre linjene, på sentrum av sirkler og andre lukkede omriss, der konstruksjonslinjer krysser, og på hjørnene til et legeme under; en blå ring viser hvor. En form som plasseres eller dras inn fra {{ui:sketch.addShape}}, lander også med midten sin på disse punktene. Hold inne [[Alt]] for bare å følge rutenettet.
- {{ui:sketch.fromMiddle}} ([[7]]) i gruppen {{ui:sketch.group.draw}} tegner en linje fra midten: klikk på midten først, deretter enden, så går linjen like langt ut til den andre siden. Midten blir et eget punkt. Klikk på knappen igjen for å tegne vanlige linjer.
- En konstruksjonslinje deler ikke omrisset der den krysser det. Ved rotasjon kan den også ligge til høyre for aksen.

## Lage et legeme av skissen

Ved ekstrudering kan du stille inn {{ui:sketch.extrudeHeight}} i linjen øverst på forhånd (10 mm som standard; når du redigerer et eksisterende legeme, står dagens høyde der). Klikk på {{ui:sketch.finishSketch}}. Omrisset står som et legeme på arbeidsplanet. I innstillingene til legemet endrer du høyde, farge og alt annet på samme måte som for enhver annen form. Når du endrer størrelsen på det, bygger layerling det på nytt fra skissen et øyeblikk senere, og skissen vokser med. Slik forblir det et eksakt legeme som tåler fasing og avrunding, og neste gang du redigerer det, har skissen samme størrelse som legemet har.
En skisse uten innhold blir rett og slett lukket av {{ui:sketch.finishSketch}}, akkurat som av {{ui:sketch.cancel}}. Hvis du åpnet skissen til et legeme og slettet alt inni den, fjerner {{ui:sketch.finishSketch}} legemet; Angre henter det tilbake. Hvis omrisset ikke er lukket, sier meldingen fra om det, og de åpne endene får en rød ring rundt seg til du endrer skissen.

Flere omriss i én skisse blir til ett legeme; {{ui:editor.tool.ungroup}} eller {{ui:inspector.separateParts}} lager et eget legeme av hvert omriss. Gjør helst dette før du avrunder kanter, slik at hver del beholder sin egen skisse.

Hvert lukkede omriss må være entydig. Hvis tre eller flere linjer møtes slik at dette blir uklart, for eksempel to hjørner i et rektangel som er forbundet med en ekstra vei, bygger ikke {{ui:sketch.finishSketch}} noe: disse punktene får en rød ring rundt seg til du sletter de overflødige linjene der. To omriss som bare deler ett enkelt punkt, går helt fint. Linjer som ikke tilhører noe lukket omriss, som en ende som stikker ut, blir ikke en del av legemet, og meldingen sier hvor mange slike det var. En side uten lengde, som oppstår ved at et punkt dras oppå nabopunktet, faller bort av seg selv.

= {{ui:sketch.showPartEdges}} veksler mellom å vise alle kanter fra andre legemer på skisseplanet, bare svake omriss eller skjule dem.

Hvis arbeidsplanet ligger på siden av et legeme, tegner du slik du ser på den siden: opp i skissen er opp på det ferdige legemet også. Det svake omrisset av legemet i skissevisningen viser hvor det står. Hvis arbeidsplanet skjærer gjennom et legeme, viser skissevisningen i stedet omrisset av det snittet, slik at et hult legeme vises som en ring og du kan rette inn skissen etter veggene. Et punkt du setter eller drar nær et hjørne på disse omrissene, fester seg nøyaktig til det; en liten blå ring viser det. Slik tar du kanter fra andre legemer inn i skissen, selv når arbeidsplanet ikke ligger nøyaktig på dem. For å tegne langs eksisterende arbeid slår du på {{ui:sketch.showPartEdges}} (knappen med lagene blant visningsknappene til venstre): da tegnes alle kantene til legemene tynt og svakt på skisseplanet, som om du så gjennom dem, uansett hvilken høyde de ligger i. Et plan som står loddrett, for eksempel satt på en frontflate, viser frontvisningen på denne måten. Valget huskes i nettleseren.
Knappen med lagene på visningslinjen har tre tilstander: delene med alle kantene sine, bare de svake omrissene deres, eller helt utelatt når de bare er i veien; deler som er utelatt, festes det ikke til. Et punkt du tegner eller drar nær høyden eller siden til et annet punkt i skissen, retter seg inn etter det, og en stiplet blå linje viser det; [[Alt]] holder punktet bare på rutenettet. Et klikk inni rammen rundt et utvalg, utenfor linjene, slipper utvalget, slik at du ikke trenger å zoome ut for å finne et tomt sted.

![Omrisset har blitt et legeme. Hjørnet er avrundet.](shot:sketch-result)

Med {{ui:inspector.editSketch}} kan du når som helst gå tilbake til skissen for å endre den. Et dobbeltklikk på legemet gjør det samme, som i Tinkercad (et låst legeme forblir lukket); valget {{ui:workspace.doubleClickOpensSketch}} i innstillingene slår av dette. Fullfører du skissen uten å endre noe, blir legemet som det er. Ellers bygges det på nytt, med nye kanter. Avrundingene og fasene legges på nytt på kantene som ligger der de gamle lå, så lenge det nye legemet har like mange kanter som det gamle: et flyttet punkt eller en forlenget side. Med ett hjørne mer eller mindre utelates de, og meldingen sier hvor mange; en utholing, en forskyvning eller slettede flater forsvinner alltid, og avrundingene og fasene på et slikt legeme forsvinner med dem. Angre henter alt tilbake. Et legeme du har rotert eller flyttet i 3D-editoren, åpnes der det står på platen, dreid slik du ser det der og på platens rutenett; bare et vippet eller speilet legeme åpner seg i sin egen ramme.

En skisse med flere omriss gir ett legeme, og omriss som overlapper hverandre, smelter sammen i det. For å få hvert omriss for seg velger du legemet og klikker på {{ui:inspector.separateParts}}: hvert ytre omriss blir et eget legeme, med hullene som ligger inni det, og beholder legemets høyde, farge og plass. Hver del har sin egen skisse å redigere, med konstruksjonslinjene, slik at du kan heve eller senke delene én etter én og slå sammen eller skjære ut etterpå. Kantbehandlinger hindrer dette: legemet deles da opp som et nett.

**En annen type legeme fra den samme skissen:** merket øverst i skissen sier hva den blir: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} eller {{ui:sketch.modeBadgeSweep}}. Klikk på det og velg en annen, også mens du redigerer et eksisterende legeme: en importert SVG, som kommer inn som ekstrudert, blir en vase eller en knott når du bytter den til {{ui:sketch.modeBadgeRevolve}}. Et omriss som når over aksen, flyttes mot venstre til høyre kant ligger på aksen, slik at det halve tverrsnittet av en SVG dreies rundt den rette siden sin; [[Ctrl]]+[[Z]] tar flyttingen tilbake. Når du fullfører, tar det nye legemet plassen, navnet og fargen til det gamle, med foten i samme høyde. Kantbehandlinger forsvinner.

### Rotere

Når du roterer, tegner du halve tverrsnittet **til venstre for aksen** som vises i skissen. Ved siden av ser du en 3D-forhåndsvisning av rotasjonen. Den viser med én gang hvordan legemet kommer til å se ut. Du kan snu, flytte og zoome den med musen; den lille knappen øverst til høyre, eller et dobbeltklikk på den, henter tilbake den første visningen. Omrisset må være lukket, eller så bygger du en åpen linje som en strek, se nedenfor. Til slutt klikker du på {{ui:sketch.finishRevolve}}. De andre legemene i designet vises forfra, i samme visning som profilen, med aksen stående på midten: tegn profilen ved siden av dem eller over dem. Legemet står der du tegnet det, og den vannrette linjen gjennom midten av skissen er bakken: en profil tegnet over den gir et legeme som står høyere, og det laveste punktet er foten av legemet. For å få en større radius flytter du profilen lenger bort fra aksen, forbi kanten av platen om nødvendig: platen vokser med skissen, rutenettet følger etter når du slipper, og minusknappen zoomer ut til alt får plass.

Et dreid legeme er et eksakt legeme, akkurat som et ekstrudert: det tåler fas og avrunding, og du kan hule det ut, til en kopp eller en vase. Et legeme som er dreid med en eldre versjon av layerling, er et nett; åpne {{ui:inspector.editSketch}} og fullfør det på nytt for å gjøre det eksakt. En profil som når over aksen, kan ikke bygges eksakt og blir et nett, som før. Skalerer du et dreid legeme i 3D-editoren, rundt eller i høyden, får skissen den nye størrelsen: profilen skaleres på tvers av aksen og i høyden fra foten, så legemet blir så stort som du gjorde det når du redigerer skissen igjen. En skalering profilen ikke kan følge, for eksempel en oval, går tapt når du endrer skissen og fullfører den; en melding sier fra når du åpner den.

**Jevnere runde flater: {{ui:prop.revolveSmoothness}}.** Et eksakt dreid legeme deles inn i små flate fasetter for visning, eksport og utskrift, og på en stor krukke kan de synes på utskriften. Velg legemet og sett {{ui:prop.revolveSmoothness}} i egenskapspanelet til {{ui:prop.revolveSmoothnessFine}} eller {{ui:prop.revolveSmoothnessExtraFine}}: da deles de runde flatene finere, på bekostning av flere trekanter og et tregere design. En skruelinje eller en nettrotasjon har i stedet innstillingen {{ui:prop.sides}} for dette.

**Én sammenhengende tråd: {{ui:prop.pitch}}.** En rotasjon gjør omrisset til lukkede ringer. Velg det dreide legemet og gi det en {{ui:prop.pitch}} over 0 i egenskapspanelet – avstanden det stiger per omdreining – så snor omrisset seg i stedet opp som en skruelinje: én sammenhengende tråd, som filament på en spole eller en spiral. {{ui:prop.sweep}} blir da {{ui:prop.turns}}, opptil 200; et negativt tall snor seg venstregjenget. Vindinger som ligger tettere enn omrisset er høyt, smelter sammen til ett legeme, så en massiv kjerne med fin stigning fungerer også. En skruelinje bygges som et nett, så avrunding, fas og utholing fungerer ikke på den; hold {{ui:prop.sides}} lavt ved mange vindinger. En stigning på 0 gir ringer igjen.

## Sveipe langs en bane

{{ui:sketch.sweep}} trekker et omriss langs en bane: en kabelkanal som går rundt et hjørne, et rør, en beskyttelse rundt en rem eller en ring rundt en sekskant. Knappen står ved siden av {{ui:sketch.extrude}} og {{ui:sketch.revolve}} i gruppen {{ui:sketch.group.create}}.

Du tegner to ting på samme ark:

- **Tverrsnittet** som et lukket omriss, som vanlig. Tegn det slik du ville sett det hvis du så langs banen fra starten av den: på tvers av banen er skissens venstre og høyre, og opp er opp på det ferdige legemet. Et hult tverrsnitt, som en kanal eller et rør, er et omriss med et annet inni. Som standard er tverrsnittet sentrert på banen. Menyen ved siden av modusmerket øverst lar deg legge venstre eller høyre kant på banen i stedet ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, sett når du ser langs banen), slik at en skinne kan ligge på den ene siden av linjen eller følge kanten av en del. Legemet står på skisseplanet med det laveste punktet i tverrsnittet.

- **Banen** som en {{ui:sketch.construction}}: slå den på og tegn linjer eller kurver, én kjede, åpen eller lukket (en lukket kjede gir en ring). Banen ligger flatt i skisseplanet.

![Skissen for et sveip: tverrsnittet som et lukket omriss, banen som en stiplet konstruksjonslinje.](shot:sweep-sketch)

Tegn tverrsnittet nær den enden av banen der det skal starte; banen starter i enden som ligger nærmest. Klikk deretter på {{ui:sketch.finishSweep}}. Et hjørne av rette stykker blir en gjæring, en kurve forblir jevn, og tverrsnittet holder seg oppreist hele veien. Legemet er eksakt, som et ekstrudert legeme: avrunding, fas og STEP-eksport fungerer på det. Hvis et lukket omriss eller en bane mangler, eller hvis det er flere adskilte baner, gir layerling beskjed om det. Med {{ui:inspector.editSketch}} kan du gå tilbake til skissen og endre tverrsnittet eller banen. Du kan også importere banen direkte fra en SVG med {{ui:sketch.importSvgConstruction}} (åpne linjer er tillatt) og tverrsnittet med {{ui:sketch.importSvg}}, begge i størrelsen fra filen.

![Det ferdige legemet: den hule profilen følger banen, med en gjæring i hvert hjørne.](shot:sweep-body)

**Et tverrsnitt som endrer størrelse: {{ui:sketch.sweepEndSize}}.** Feltet øverst, ved siden av menyen for kanten på banen, angir hvor stort tverrsnittet er ved slutten av banen, i prosent av starten. 30 smalner inn, til et horn, en krok eller en gren; 150 vider seg ut, til en trakt eller en dyse; 100 beholder størrelsen. Tverrsnittet endrer seg jevnt langs banen og ut fra midten, slik at et rundt rør forblir sentrert på banen sin; med venstre eller høyre kant på banen blir den kanten liggende der. Veggen i et hult tverrsnitt endrer seg i samme forhold. Banen må være åpen og enten bestå av bare rette linjer, der hjørnene blir gjæringer, eller av linjer og kurver som møtes uten et skarpt hjørne. Langs en bue følger størrelsen lengden nøyaktig; langs enhver annen kurve kan den ligge litt foran eller bak underveis, og stemme igjen ved slutten.

## Bygge som strek

Vanligvis blir området inne i et lukket omriss til legemet. Med {{ui:sketch.stroke}} i gruppen {{ui:sketch.group.finish}} bygger du i stedet selve linjen, med en bredde du angir. Huk av for {{ui:sketch.strokeOn}} i strekvinduet; skissen viser med én gang hva resultatet blir.
Knappen slår på strek idet den åpner vinduet, så haken er allerede satt; fjern den for å bygge området igjen.

- Et **lukket omriss** blir en ramme. {{ui:sketch.strokeAlign}} angir hvor veggen ligger: {{ui:sketch.strokeAlign.center}} på den tegnede linjen, {{ui:sketch.strokeAlign.inside}} innenfor den eller {{ui:sketch.strokeAlign.outside}} utenfor den. Utvendig er praktisk for toleranse: tegn omrisset av et hull, for eksempel en svalehale, og gi det en strek på 0,2 mm utenfor for å få spalten utskriften trenger.
- En **åpen linje** blir en stripe, {{ui:sketch.strokeAlign.center}} på linjen eller helt på én side ({{ui:sketch.strokeSide.left}} eller {{ui:sketch.strokeSide.right}}, sett i retningen linjen ble tegnet, slik at den tegnede linjen blir en kant på kroppen). {{ui:sketch.strokeCap}} bestemmer hvordan endene ser ut: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (forlenget med halve bredden) eller {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} gjelder for begge: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} eller {{ui:sketch.strokeJoin.bevel}}.

Skissen beholder den tegnede linjen. Åpner du den igjen, kan du fortsette å endre linje og strek; fjerner du avmerkingen, bygges området igjen. På et lukket omriss forblir kurver normalt ekte kurver; på en åpen linje, med skråskårne hjørner eller ved rotasjon deles de opp i korte rette stykker.

Ved rotasjon er streken en tynn vegg: tegn veggen til en vase eller en kopp som **én åpen linje** til venstre for aksen, huk av for {{ui:sketch.stroke}} og angi bredden, så dreier rotasjonen det båndet. Det som når over aksen, kuttes av ved den.

## Fyll og silhuett

Du kan også stille inn streken uten å åpne skissen: i egenskapene til et skisselegeme velger du {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} eller {{ui:prop.sketchFill.center}} under {{ui:prop.sketchFill}}, sammen med {{ui:prop.sketchLineWidth}} og {{ui:sketch.strokeJoin}}. Legemet bygges på nytt med én gang, der det står. Dette tilsvarer fylltypene ved SVG-import i Tinkercad: standard, ytterlinje og innerlinje. Valget {{ui:prop.sketchFill.grow}} beholder området fylt og utvider det med linjebredden hele veien rundt, med skarpe, runde eller fasede hjørner: for eksempel et bunnlag under en logo til flerfarget utskrift, der bare strek utenfor ville gitt en ring. Valget {{ui:prop.sketchFill.shrink}} gjør det motsatte: området forblir fylt og kanten flyttes innover med linjebredden hele veien rundt, inkludert hull (de blir større). Bruk begge på kopier av samme skisse for en pasning: hullet i sin tegnede størrelse, og delen som skal gjennom det satt til {{ui:prop.sketchFill.shrink}} med 0,5 mm – eller en vegg inni en form skåret fra det samme omrisset. En bredde større enn omrisset tillater, gir ingenting igjen. I strekvinduet i skissen står de samme to valgene under {{ui:sketch.strokeAlign}}. Med en linje utenfor, innenfor eller midtstilt gjør {{ui:prop.sketchCuttingEdge}} veggen skarp på toppen: toppen smalner inn til denne bredden med 45° fas på begge sider, som på en pepperkakeform. 0 gir flat topp; eggen beholdes når du endrer linjebredden.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} utelater alle omriss som ligger inni et annet: hull og alt som ligger i dem. Bare det ytterste omrisset blir igjen. Sammen med {{ui:prop.sketchFill.outside}} gir dette en pepperkakeform: importer en SVG to ganger, én gang med silhuetten som område til bunnen og én gang med silhuetten og 1 til 2 mm strek utenfor som vegg. Bryteren finnes også i vinduet {{ui:sketch.stroke}} i skissemodus.

Avrundinger og faser på kantene forsvinner når legemet bygges på nytt. {{ui:inspector.taper}} og {{ui:inspector.twist}} blir værende; en koning vokser eller krymper sammen med omrisset.

## Skrå vegger til stempler

En ekstrudert skisse har loddrette vegger. Et stempel, en pregematrise eller en stanse trenger skrå vegger, utvendig og innvendig, med samme veggtykkelse hele veien. I layerling finnes det ingen slippvinkel for ekstrudering, men for enkle omriss kommer du i mål med {{ui:inspector.taper}}. Én måte som fungerer:

1. Tegn omrisset med hullet det trenger, og lag et legeme av det. Dupliser legemet ([[Ctrl]]+[[D]]).
2. På det første legemet slår du på {{ui:prop.sketchSilhouette}}, slik at hullet fylles, og gir det bredere bunn enn topp med {{ui:inspector.taper}}.
3. På kopien åpner du skissen igjen og sletter det ytre omrisset, slik at bare omrisset av hullet blir igjen. Fullfør skissen, bytt legemet til {{ui:inspector.hole}} og gi det smalere bunn enn topp med {{ui:inspector.taper}}.
4. Flytt hullet inn i det første legemet, der hullet var, og grupper de to.

Veggene skråner nå både utvendig og innvendig. Koning skalerer hele omrisset, så dette er eksakt for enkle former – der du kan velge størrelsene slik at veggene løper parallelt – og bare en tilnærming for fine detaljer som bokstaver.

## Et bilde som mal

Med {{ui:sketch.addImage}} legger du et bilde eller en tegning under skissen og tegner etter det, når som helst, også før den første linjen. Du kan stille inn størrelse, gjennomsiktighet og posisjon. Når bildet ligger riktig, låser du det med [[Ctrl]]+[[L]] slik at du ikke flytter det ved et uhell mens du tegner. Et låst bilde er ikke i veien: klikk går rett gjennom det, slik at du kan velge linjer og punkter oppå det og dra en ramme over dem. Hengelåsen i hjørnet låser det opp med ett klikk; [[Alt]]+klikk velger det uten å låse det opp. Hvis innstillingene langs høyre kant dekker bildet, drar du dem bort i tittellinjen; et dobbeltklikk på den fester dem igjen. Et ulåst bilde som er valgt sammen med linjer eller punkter, følger med dem (ved dra, piltaster eller inntastet posisjon), og [[Alt]] med et drag drar av en kopi.

{{ui:sketch.imageBrightness}} og {{ui:sketch.imageContrast}} gjør det lettere å tegne opp et utvasket eller mørkt bilde for hånd. De endrer bare visningen, ikke selve bildet eller det den automatiske opptegningen leser.

Under {{ui:sketch.imageAlign}} retter du opp et bilde som ikke ble tatt rett på:

- **{{ui:sketch.imageRotation}}:** Drei bildet rundt midten, med de buede pilene utenfor hjørnene eller som et tall i grader. Med [[Shift]] fester pilene seg i trinn på 15°. Inni ringen som vises mens du roterer, fester de seg til 22,5°, og utenfor den til hele grader.
- **{{ui:sketch.centreImageX}}** og **{{ui:sketch.centreImageY}}:** plasserer midten av bildet på X = 0 eller Y = 0. Ved rotasjon er X = 0 aksen, slik at bildet da ligger symmetrisk om den.
- **{{ui:sketch.calibrateImage}}:** Knappen står øverst, rett under forhåndsvisningen. Klikk på to punkter i bildet der du kjenner avstanden mellom dem, for eksempel endene på en linjal eller en kjent diameter, og skriv inn den virkelige avstanden. Bildet skaleres jevnt slik at denne avstanden stemmer; det første punktet blir stående der det var.
- **{{ui:sketch.cropImage}}:** Håndtakene på rammen beskjærer nå bildet i stedet for å skalere det; det som klippes bort, blir tatt vare på og kommer tilbake med {{ui:sketch.uncropImage}} eller når et håndtak dras ut igjen.

Alle fire påvirker bare malbildet, aldri selve skissen.

Funksjonen **{{ui:sketch.traceImage}}** i bildeinnstillingene setter punktene for deg: den sporer omrisset av formen i bildet – en silhuett, en logo, et ord – og viser det i rødt over bildet, med firkantede punkter for hjørner og runde for jevne punkter. {{ui:sketch.traceDark}} eller {{ui:sketch.traceLight}} velger hvilken del av bildet som er formen, {{ui:sketch.traceThreshold}} hvor mørkt går over til lyst, {{ui:sketch.tracePoints}} hvor mange punkter omrissene får til sammen (færre gir jevnere kurver, flere følger bildet tettere), {{ui:sketch.traceCorners}} fra hvilken vinkel et punkt blir et hjørne, {{ui:sketch.traceSpeck}} hvor små flekker som utelates, og {{ui:sketch.traceHoles}} tar vare på midten av en A eller en O. {{ui:sketch.traceApply}} legger omrissene inn i skissen nøyaktig der bildet ligger, i bildets størrelse, rotasjon og beskjæring, og velger dem: de er vanlige punkter du kan flytte, bøye eller fjerne, og [[Ctrl]]+[[Z]] tar dem tilbake i ett trinn. Det fungerer best med tydelig kontrast; klipp ut et bilde med urolig bakgrunn først. Det som faller bort – rundt omrissene, i hullene og det som kuttes bort – dekker forhåndsvisningen med platens farge, slik at bare det som blir igjen av bildet vises. Omriss som ligger så tett at løse kurver ville krysset hverandre, får flere punkter av seg selv; kortet sier fra om dette. For en kant utenfor eller innenfor omrisset gir du skisselegemet en strek utenfor eller innenfor linjene, eller forskyver det ferdige legemet.

For et bilde – for eksempel en leke på et hvitt bord – velger du **{{ui:sketch.traceObject}}** under {{ui:sketch.tracePart}}: bakgrunnen er fargen ved bildekanten, og alt som skiller seg ut fra den, blir ett omriss, uansett hvilke farger det har; {{ui:sketch.traceThreshold}} angir da hvor tydelig det må skille seg ut. Et fargerikt bilde på en jevn bakgrunn starter slik. {{ui:sketch.tracePickAreas}} lager flere omriss: klikk på et område i bildet, for eksempel et vindu, så blir feltet med lik farge rundt stedet sporet ({{ui:sketch.traceAreaTolerance}} angir hvor lik fargen må være). Hull og klikkede områder listes opp under {{ui:sketch.traceList}}; peker du på et av dem, vises det i forhåndsvisningen, ✕ tar det bort, og med {{ui:sketch.traceCut}} slått av tegnes det som en konstruksjonslinje i stedet for et hull. Et område som når helt ut til bildekanten, er bakgrunnen og tas ikke med. Det som verken terskel eller farge klarer å skille fra hverandre – en skygge som er like mørk som hjulene over den – fjerner {{ui:sketch.traceTrim}}: klikk hjørner rundt det (et klikk på det første hjørnet, et dobbeltklikk eller [[Enter]] lukker det), så følger omrisset kuttet; det listes opp som «Kutt 1».

Treet ved siden av et hus, en figur foran en urolig bakgrunn – der ingen farge skiller formen fra resten, fanger verktøyet **{{ui:sketch.traceLasso}}** den opp: klikk omtrent langs kanten av den, og mellom to klikk følger linjen kanten av seg selv, også rundt svinger; mens du beveger musen, viser forhåndsvisningen allerede hvor den vil gå. Et klikk på det første punktet, et dobbeltklikk eller [[Enter]] lukker den, og [[Esc]] forkaster den. Den listes opp som «Lasso 1», med valget {{ui:sketch.traceRegionAdd}} (området slås sammen med formen) eller {{ui:sketch.traceTrim}} (det tas bort); hvert kutt har det samme valget. Under {{ui:sketch.tracePart}} lager **{{ui:sketch.traceLassoOnly}}** formen bare av det du fanger opp på denne måten – ingenting annet av bildet.

![Et tegnet hus sporet som objekt, med terskelen senket for den lyse veggen: den magnetiske lassoen har kuttet bort treet, og de åtte vindusrutene er valgt som hull.](shot:trace-house)

![Huset som legeme: uten treet, med vinduene skåret gjennom.](shot:trace-house-body)

## Taster i skissemodus

| Tast | Virkning |
| --- | --- |
| [[Esc]] | legg fra deg notatverktøyet; ellers avslutt den påbegynte linjen, og legg så fra deg verktøyet (tilbake til {{ui:sketch.select}}), og tøm deretter utvalget |
| [[Delete]], [[Backspace]] | slett det valgte elementet |
| [[Ctrl]]+[[C]] | kopier utvalget |
| [[Ctrl]]+[[X]] | klipp ut utvalget |
| [[Ctrl]]+[[V]] | lim inn |
| [[Ctrl]]+[[D]] | dupliser utvalget |
| [[Ctrl]]+[[Z]] | angre |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | gjør om |
| [[Ctrl]]+[[A]] | velg alle punkter og linjer |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | mens du tegner: fest linjen i trinn på 15°; mens du drar: hold bevegelsen langs én akse |
| [[X]], [[Y]] | mens du tegner eller drar: hold linjen eller flyttingen på den aksen; samme tast igjen slipper |
| musehjul | mens du tegner: zoom, med [[Z]] holdt inne litt lengre eller kortere; mens du drar: litt lengre eller kortere, med [[Z]] holdt inne zoom |
| [[Alt]] | når du setter eller drar et punkt: bare på rutenettet, ingen festing til hjørner og midtpunkter; med {{ui:sketch.select}}: klikk på et punkt bytter mellom hjørne og jevnt punkt, dra i et håndtak deler håndtakene, dra i en linje bøyer den til en kurve, dra et utvalg av flere deler eller et bilde for å dra en kopi |
| tall, [[<]], [[Tab]], [[Enter]] | mens du tegner: skriv inn og angi lengden og vinkelen på neste linje |
| [[1]] til [[5]] | når du ikke tegner: velg {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} eller {{ui:sketch.freehand}}; med {{ui:sketch.select}} og et utvalg gjør [[1]]–[[3]] rett/hjørne, kurve eller jevn |
| [[6]], [[7]], [[8]] | når du ikke tegner: slå {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} og {{ui:sketch.bezierSplit}} av og på; [[8]] deler håndtakene på de valgte jevne punktene |
| [[R]] | roter den lukkede skissen 45° |
| [[Ctrl]]+[[L]] | lås eller lås opp det valgte omrisset, eller malbildet |
| [[N]] | plasser et notat: neste klikk setter det på skissen |
| [[Shift]]+[[N]] | vis eller skjul notatene |

> **Tips:** Tegn så få punkter som nødvendig. Et omriss med noen få velplasserte punkter gir et jevnere legeme enn et virvar av mange.
