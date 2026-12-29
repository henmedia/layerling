---
title: Kom i gang
summary: Fra blanke ark til din første del til 3D-skriveren på fem minutter – uten konto og uten å installere noe.
---

layerling er et designprogram for 3D-utskrift som kjører rett i nettleseren din. Du bygger en del av enkle former, skjærer ut hull i den, runder av kantene og sender den til sliceren din. Du trenger ikke installere noe eller opprette noen konto. Det du lager blir på datamaskinen din.

![Startsiden i layerling: «Opprett nytt 3D-design» øverst, designene dine og hurtigveiledningen nedenfor.](shot:start-page)

## Opprette et design

Åpne [layerling.com](https://layerling.com/). Klikk på {{ui:dashboard.createDesign}} på startsiden. Editoren åpner med et tomt arbeidsplan – rutenettet der alt tar form.

Hvis du allerede har en fil du vil jobbe videre med, bruker du {{ui:dashboard.importGeometry}}. Det fungerer for design laget i layerling (`.lyl`) så vel som STL-, OBJ-, 3MF-, STEP-, SVG-, DXF-, PNG- eller JPG-filer. Du kan også dra filen fra filbehandleren over på startsiden.

Alle designene dine dukker senere opp på startsiden med et forhåndsbilde. De ligger lagret i nettleserens lager og lagres automatisk etter hver endring, så det finnes ingen lagre-knapp. **layerling tar ikke ansvar for design som oppbevares i nettleseren.** En nettleser kan svikte, eller en nettleseroppdatering kan skape problemer, så ta en sikkerhetskopi av designene dine innimellom med {{ui:dashboard.backupAll}} på startsiden, eller lagre dem som filer. En sikkerhetskopi henter du tilbake med {{ui:dashboard.restoreBackup}}. Hvordan du pakker design inn i en fil og deler dem videre, står i [Filer og lagring](chapter:files-and-saving). Hvis du vil ha en påminnelse, kan du slå på {{ui:workspace.confirmTabClose}} i innstillingene (tannhjulet i tittelraden): da spør nettleseren før en fane med et åpent design lukkes eller lastes inn på nytt. Innstillingen gjelder for alle design i denne nettleseren.

## Oversikt over editoren

![Editoren med navn på de ulike områdene: verktøybåndet øverst, visningskuben til venstre med visningslinjen under, statusmeldingen og objektlisten ved siden av, og egenskapene til den valgte formen til høyre.](shot:editor-areas)

- **Øverst** finner du **verktøybåndet**. Det er sortert etter oppgave: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} og {{ui:editor.group.file}}; {{ui:editor.group.help}} sitter over det i tittelraden, og huset ved siden av fanene tar deg tilbake til startsiden, med plussknappen ({{ui:dashboard.createDesign}}) ved siden av for å starte et nytt design med en gang. Når vinduet er for smalt til alle gruppene, slår de som brukes minst seg sammen til én knapp under sitt eget navn, med en liten pil i gruppens farge hengende under: pek på den eller trykk på den, så åpner verktøyene i gruppen seg under den. Når {{ui:editor.group.history}} er slått sammen, er den et unntak: knappen er {{ui:editor.tool.undo}} selv, og bare pilen under åpner {{ui:editor.tool.redo}} og resten. Knappen for {{ui:editor.group.shapes}} har den samme pilen: la musen hvile på den, så åpnes formbiblioteket, og det lukkes igjen rett etter at musen har forlatt det, med mindre du klikker på knappen, jobber i biblioteket eller fester det. Tegnestiften øverst til høyre, til venstre for forstørrelsesglasset, holder i stedet alle gruppene åpne. Hold musen over et ikon for å se navnet på det – også når det er grått; {{ui:interactiveHelp.title}} (spørsmålstegnet under {{ui:editor.group.help}}, eller Shift+F1) forklarer alle ikonene med ett klikk og tar deg til avsnittet om dem i denne veiledningen. Overalt hvor du ser et lite spørsmålstegn – for eksempel i egenskapene til en form, i formbiblioteket eller i verktøyvinduene – leder det deg rett til det tilhørende kapittelet i denne veiledningen. Et grått ikon forteller også hva det venter på, for eksempel {{ui:editor.needs.oneBody}} eller {{ui:editor.needs.locked}}. Finner du ikke et verktøy? Trykk [[Ctrl]]+[[K]] og skriv navnet på det; et tomt design minner deg om dette nederst i visningen.
- **I midten** ligger arbeidsplanet. Det er her du plasserer former, drar dem i fasong og ser resultatet.
- **Til høyre** finner du **egenskapspanelet** for den valgte formen: farge, mål, posisjon og alt annet som hører til formen. Det er mer nøyaktig å skrive inn tall enn å dra.
- **Til venstre** er **visningslinjen** med **visningskuben** over. Med dem flytter du deg rundt i scenen – mer om dette i [Visning og arbeidsplan](chapter:view-and-workplane).
- **Ved siden av visningslinjen** åpner **objektlisten** seg ([[Ctrl]]+[[Shift]]+[[O]]), med alle formene i designet. Mer i [Velge og ordne](chapter:select-and-arrange).
- **Øverst til venstre i visningen** dukker **statusmeldingen** opp når layerling har noe å fortelle deg, for eksempel hva et verktøy venter på fra deg som neste steg. Når det ikke er noe å si, er den ikke der. Etter et trinn som en sammenslåing forteller den kort hva som ble gjort, og tilbyr {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} under innstillingene slår av disse meldingene.
- **Verktøyvinduer** åpner seg over arbeidsplanet når du starter et verktøy som avrunding, mønster eller uthuling. Dra et vindu til side i tittellinjen hvis det dekker over noe.
- **Helt øverst** bytter du mellom {{ui:editor.modeGeometry}} og {{ui:editor.modeSketch}}, gir designet nytt navn og velger språk og fargetema.

## Knappene rundt arbeidsområdet

Hold musen over en knapp for å se navnet på den. Hvis du er usikker på hva en knapp gjør, klikker du på {{ui:interactiveHelp.title}} i området {{ui:editor.group.help}} ([[Shift]]+[[F1]]) og deretter på knappen. Dette er knappene det spørres mest om.

### Lim inn

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) legger til det du kopierte med {{ui:editor.tool.copy}} i designet. {{ui:common.duplicate}} kopierer og limer inn i ett trinn. Når du limer inn, plasseres hver del litt ved siden av der den var. Deler som kommer fra et annet program kan havne langt unna utskriftsplaten, og for dem finnes {{ui:workspace.pasteCentered}} i innstillingene, under {{ui:workspace.controls}}: da settes delene samlet midt på arbeidsplanet og slippes ned på det. Vil du lime inn på et bestemt sted, høyreklikker du der og velger {{ui:contextMenu.pasteHere}}, eller peker på stedet og trykker [[Ctrl]]+[[Shift]]+[[V]]. Delene kommer da samlet med midten sin til det stedet og blir stående på arbeidsplanet. Når {{ui:inspector.snapGrid}} er slått på, følger begge rutenettet: Kopien av en del som ligger på rutenettet, ligger også på det.

### Slett

{{ui:common.delete}} ([[Delete]]) fjerner de valgte formene. {{ui:editor.tool.undo}} henter dem tilbake.

### Del opp gruppen

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) løser opp den valgte gruppen tilbake til formene den ble laget av. Det deler også opp et legeme fra en skisse med flere adskilte omriss til ett legeme per omriss, hvert med sin egen skisse.

### Innstillinger for arbeidsområdet

{{ui:editor.workspaceSettings}} åpner innstillingene for arbeidsområdet: enhet, størrelse på utskriftsplaten, skriver, rutenett, farger, lys og mer. Mer i [Visning og arbeidsplan](chapter:view-and-workplane).

### Tema

{{ui:common.theme}} helt øverst velger hvordan layerling ser ut: som systemet ditt, lyst, sølv, mørkt eller grafitt.

### Gi designet nytt navn

= {{ui:dashboard.nameAndDescription}} åpner ett vindu for både navn og beskrivelse av designet.

{{ui:editor.renameProject}}: blyanten ved siden av navnet helt øverst. Skriv inn det nye navnet og trykk [[Enter]]. Knappen ved siden av, {{ui:dashboard.nameAndDescription}}, åpner ett vindu for begge deler, navnet og beskrivelsen.

### Designnavn

Navnet på designet ({{ui:confirm.projectName}}) står helt øverst. Klikk på det, skriv, og trykk [[Enter]] for å beholde navnet.

### Synlighetsvalg

{{ui:editor.visibilityOptions}}, pilen ved siden av øyeikonet, inneholder det du kan vise eller skjule: objektlisten, alt du har skjult, alt unntatt utvalget ({{ui:contextMenu.hideOthers}}), notatene og overhengene for utskriften. Mer i [Velge og ordne](chapter:select-and-arrange).

### Skjul valgte

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) skjuler de valgte formene. De blir værende i designet og i objektlisten; {{ui:editor.visibilityOptions}} viser dem igjen.

### Søk i kommandoer

{{ui:palette.open}}: skriv det du leter etter – et verktøy, en form eller en innstilling – og klikk på resultatet.

### Skjul visningslinjen

{{ui:camera.hide}} feller bort visningslinjen til venstre og gir arbeidsområdet mer plass; {{ui:camera.show}} henter den tilbake.

### Fest til rutenett

{{ui:inspector.snapGrid}}, nederst i egenskapene, er trinnet som flytting og størrelsesendring fester seg til. Ved siden av endrer den lille bryteren **mm | in** enheten. Mer i [Visning og arbeidsplan](chapter:view-and-workplane).

### Enhet og målestokk

Bryteren **mm | in** ved siden av {{ui:inspector.snapGrid}} endrer enheten, rutenettet på platen og festetrinnet for dette designet. Når designet inneholder byggeklosser eller bruker **stud**-enheter, vises en tredje knapp {{icon:BrickUnitIcon}} ved siden av. Knappen for den valgte enheten viser målestokken du valgte i innstillingene (cm, m eller ft i stedet for mm eller in), og verktøytipset viser hele målestokken, for eksempel 1:10 (centimeter).

### Bunnteksten

Nederst i vinduet: {{ui:dashboard.sponsor}} fører til siden der du kan støtte prosjektet; {{ui:dashboard.userGuide}} åpner denne veiledningen; {{ui:dashboard.faq}} åpner siden med vanlige spørsmål; {{ui:dashboard.forum}} fører til stedet for spørsmål, ideer og feilrapporter (diskusjonene på GitHub, eller forumet til drucktipps3d på tysk); **Facebook** fører til brukergruppen der; {{ui:editor.bugReport}} lager en ZIP-fil til en feilrapport; **GitHub** fører til prosjektet på GitHub, og versjonsnummeret åpner utgivelsesnotatene. Lenkene til impressum og personvernerklæring tilhører den som driver kopien av layerling du bruker. På startsiden åpner {{ui:dashboard.shortcutsLink}} listen over hurtigtaster, og kolofon og personvernerklæring står i den lille linjen under, ved siden av varemerkemerknaden. **Logos** står på startsiden ved siden av **Facebook** og fører til logoer, profilbannere og merker som kan lastes ned.

### Fokusmodus

= Gir mer plass til arbeidet ved å skjule tittellinjen og bunnteksten; klikk på tilbakeknappen i den kompakte fokuslinjen eller trykk [[Ctrl]]+[[Shift]]+[[F]] for å gå tilbake.

På en liten skjerm gir {{ui:focusMode.enter}} plassen fra tittelraden og bunnteksten til arbeidet: knappen med de to pilene som peker utover øverst til høyre, [[Ctrl]]+[[Shift]]+[[F]] eller kommandosøket slår den på. Verktøybåndet flytter seg opp, og visningen når helt ned til kanten av vinduet. En liten linje under verktøybåndet beholder huset til startsiden, plussknappen for {{ui:dashboard.createDesign}}, fanene {{ui:editor.modeGeometry}} og {{ui:editor.modeSketch}}, forstørrelsesglasset, innstillingene og knappen med de to pilene som peker innover, som avslutter fokusmodus; dra linjen etter håndtaket til et annet sted, og et dobbeltklikk på håndtaket setter den tilbake. layerling husker valget i denne nettleseren, og når nettleseren fyller hele skjermen (F11), bytter den til fokusmodus av seg selv.
Linjen viser også navnet på designet; klikk på det for å gi designet nytt navn uten å forlate fokusmodus.
La musepekeren hvile ved den nederste kanten av vinduet for å skyve bunnteksten inn over visningen; den forsvinner igjen kort tid etter at du flytter den bort.

### Forhåndsvisning og presentasjon

For å se på modellen uten editoren rundt slår [[Ctrl]]+[[Alt]]+[[P]] på {{ui:viewMode.preview}}: båndet, tittellinjen, bunnteksten, objektlisten, egenskapene og kameralinjen forsvinner, og arbeidsplanet med rutenettet og visningskuben blir. [[Ctrl]]+[[Alt]]+[[F]] slår på {{ui:viewMode.presentation}}: bare modellen er igjen, uten arbeidsplan og markering, og nettleseren fyller skjermen, for å vise frem et design eller for et rent skjermbilde. Samme tast, [[Esc]] eller knappen øverst til høyre gir alt tilbake slik det var; begge finnes også i kommandosøket. De virker også i en åpen skisse: I forhåndsvisningen tegner du videre, og [[Esc]] avslutter først linjen, verktøyet og utvalget, deretter visningen; presentasjonen viser bare tegningen, som kan flyttes og zoomes, uten dreieskiven. I presentasjonen dreier [[T]] eller knappen {{ui:viewMode.turntable}} visningen sakte rundt modellen, for å vise den frem eller til en kort skjermvideo; å dra med musen holder den. Med flere utskriftsplater dreier dreieskiven rundt delene på den gjeldende platen, og når du går ut av presentasjonen, får du tilbake visningen og zoomen fra før. {{ui:viewMode.save}} ved siden av lager en fil av en hel omdreining som du kan sende videre, for eksempel til en kunde: en video på 12 sekunder eller en animert GIF som spilles av seg selv i mange e-poster og forum. Den begynner med vinkelen og zoomen du ser, viser bare modellen og får navnet til designet; [[Esc]] avbryter. {{ui:viewMode.background}} gir presentasjonen sin egen farge, så hvite eller veldig lyse deler trer fram: en av de ferdige fargene, en hvilken som helst fra fargefeltet eller en heksverdi. Valget blir til neste gang og gjelder også den lagrede filen, mens editoren beholder bakgrunnen sin; {{ui:viewMode.backgroundEditor}} tar det tilbake. En skisse vises på fargen til arket sitt. {{ui:viewMode.text}} setter noen linjer i et hjørne ved siden av modellen, for eksempel navnet, kunden og datoen, i dine egne farger og med eller uten en boks bak. De er med i den lagrede filen også. De hører til designet og følger med i `.lyl`-filen, der alle du gir den til, kan lese dem. {{ui:viewMode.explode}} skiller delene med en glidebryter og viser hvordan de passer sammen: med {{ui:viewMode.explodeAll}} bort fra midten, ellers langs X, Y eller Z. Langs en akse blir den første delen stående, og de andre flytter seg bort i den rekkefølgen de ligger på hverandre; for et kabinett er det Z, med kretskortet, lokket og skruene over. Delene i en bunt flytter seg hver for seg, en gruppe som én del. Den lagrede filen viser delene slik glidebryteren har dem. Designet endres ikke, og hver presentasjon begynner på 0 %.

![Forhåndsvisningsmodus: bare arbeidsplanet med rutenett, visningsterningen og modellen er igjen, og knappen Forlat forhåndsvisning øverst til høyre.](shot:preview-mode)

## Din første del

Som eksempel bygger vi en kube med et hull.

1. Klikk på {{ui:editor.addShape}} i verktøybåndet og velg {{ui:shape.box}}. Formen henger nå på musepekeren din. Ett klikk på arbeidsplanet setter den ned.
2. Still inn målene til høyre, for eksempel 40 mm lang, 40 mm bred og 20 mm høy.
3. Plasser en {{ui:shape.cylinder}} i midten på samme måte, 14 mm i diameter og 30 mm høy. Den bør være høyere enn kuben slik at den går helt gjennom.
4. Velg sylinderen og klikk på {{ui:inspector.hole}} til høyre. Den blir gjennomsiktig: den massive formen har blitt et verktøy som fjerner materiale.
5. Velg begge formene og klikk på {{ui:editor.tool.group}}. Kuben har nå et hull.

![Sylinderen er et hull og stikker ut på oversiden av kuben.](shot:hole-before)

![Etter gruppering har kuben et borehull.](shot:hole-after)

Slik lages borehull, spor og lommer. Kapittelet [Massive former og hull](chapter:solids-and-holes) forklarer dette i detalj.

## Nytt siden forrige besøk

= Åpner listen over hva som er nytt i hver versjon, nyeste først.

Når du åpner layerling igjen etter en oppdatering, viser et kort på startsiden hva som har kommet til siden du var her sist: hver versjon siden da, med den nyeste først. Har du vært borte lenge, ruller du nedover inne i kortet. Nedenfor legger knappen {{ui:whatsNew.earlier}} også til versjonene fra før forrige besøk. Lukk kortet med {{ui:whatsNew.dismiss}}, så blir det borte frem til neste oppdatering. {{ui:whatsNew.footerLink}} i bunnteksten på startsiden viser de nyeste endringene igjen når som helst. I editoren åpner knappen {{ui:whatsNew.footerLink}} ved siden av {{ui:editor.guide}} øverst til høyre, eller kommandosøket, den samme listen; den blir stående åpen ved siden av designet ditt mens du prøver ut det nye. Nettleseren husker den siste versjonen du så, og ingen opplysninger om deg forlater den.

Av og til står det et annet kort over dette: en melding fra forfatteren av layerling, for eksempel om en pause der svar kan ta litt lengre tid. Den vises bare i de dagene den gjelder for, og knappen {{ui:announcement.hide}} legger den bort. Noen, for eksempel en julehilsen, blir stående de første dagene og kan først skjules etter det.

På en kopi av layerling på din egen datamaskin eller server har meldingen «Oppdatering tilgjengelig» en knapp, {{ui:update.previewShow}}, som lister opp hva oppdateringen inneholder før du installerer den. Listen hentes fra GitHub først når du trykker på knappen.

## Fra design til utskrift

Når delen din er ferdig, klikker du på {{ui:editor.export}}, velger STL eller 3MF og laster ned filen. Åpne den i sliceren din, for eksempel Bambu Studio, PrusaSlicer, OrcaSlicer eller Cura. Hvis du velger skriveren din i innstillingene, kan du se mens du bygger om delen får plass på utskriftsplaten. Mer i [Utskrift](chapter:printing).

> **Tips:** Hvis du kommer fra Tinkercad, finner du raskt frem: utskriftsplate, former, massiv og hull, gruppering, justering og speiling fungerer nesten helt likt. Det som er nytt, er først og fremst fas og avrunding, uthuling, gjenger og skisser. Dine egne design fra Tinkercad kan også bli med over – se [Filer, lagring og deling](chapter:files-and-saving).
