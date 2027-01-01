---
title: Tekst og buede bogstaver
summary: Ophøjede eller graverede bogstaver i otte skrifter eller en af dine egne, og hvis du vil langs din egen kurve eller en cirkelbue, som på en mønt, et låg eller en ring.
---

## Tilføj tekst

Vælg {{ui:shape.text}} i formbiblioteket og placér den. I feltet {{ui:prop.text}} til højre skriver du hvad den skal sige. Indstillingerne nedenunder:

- **{{ui:prop.font}}:** Otte skrifter er tilgængelige: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (bogstaver lavet af lige linjer) og Japanese (Zen Maru Gothic). Ny tekst starter i Sans. Accenterede bogstaver som ä, ö, ü, é og €-tegnet er i hver skrift, og det samme gælder kana, de almindelige kanji og mange af de sjældnere i navne som 澤, 槇 og 檜: et japansk navn virker i hver skrift og på et navneskilt. De japanske bogstaver hentes, første gang en tekst skal bruge dem (de sjældne kanji i en anden fil, kun når en tekst har sådan et), så en sådan tekst viser spørgsmålstegn et øjeblik. De bliver gemt på computeren bagefter, så japansk også virker offline derfra. Kinesisk virker også: forenklede og traditionelle tegn som 说明书 og 說明書 kommer fra Resource Han Rounded, i yderligere filer, der hentes på samme måde, kun dem en tekst har brug for. Dine egne fonte kommer øverst, se [Dine egne fonte](#dine-egne-fonte) nedenunder. Skal hver ny tekst begynde i en anden skrifttype, også en af dine egne, så vælg den på en tekst og klik på {{ui:inspector.saveDefaults}}.
Mangler den valgte skrifttype et tegn og viser et spørgsmålstegn i stedet, nævner en besked under {{ui:prop.font}} de manglende tegn.
- **{{ui:nameTag.letterSize}}:** Hvor store bogstaverne er på pladen, i X og Y, set fra oven; målt fra bunden til toppen af et stort bogstav. Størrelsen står også ved den valgte tekst: klik på den dér for at skrive en anden. Skyderen går op til 60 mm; større bogstaver op til 400 mm kan skrives ind.
- **{{ui:prop.height}}:** Hvor tykke bogstaverne er, i Z: så langt stikker de ud fra overfladen.
- **{{ui:prop.bevel}}:** Rund bogstavkanterne så de ser blødere ud. Med {{ui:prop.segments}} bestemmer du i hvor mange trin.
- **{{ui:nameTag.letterEdge}}:** runder eller affaser bogstavernes overkant, som på et navneskilt: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med {{ui:nameTag.letterEdgeSize}} (først 0,4 mm, højst lige så høj som teksten og op til 5 mm). Den går længere end {{ui:prop.bevel}}, men kun så langt, som stregerne er brede: hvor en streg er tyndere end to gange størrelsen, ender kanten i en smallere top. Undersiden forbliver flad, så enkelte bogstaver kan limes på bagefter. I en STEP-fil består sådan en kant af små plane flader. Så længe en kant er valgt, træder den i stedet for {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** vises, når en kant er valgt: {{ui:prop.textEdgeSide.top}} (standard, undersiden flad som ovenfor), {{ui:prop.textEdgeSide.bottom}} eller {{ui:prop.textEdgeSide.both}}. Bund er til en tekst, du bruger som hul til at skære forsænkede bogstaver ud af et andet legeme: en {{ui:nameTag.edge.chamfer}} så stor som snittets dybde giver hvert bogstav en V-formet rille, der printer uden broer, også på en sidevæg. Hvor en streg er tyndere end to gange størrelsen, bliver dens snit bare lavere, som med et V-fræsebor; på en massiv tekst, der står på pladen, ville sådan en streg starte i luften, og feltet siger det. Med {{ui:prop.textEdgeSide.both}} er hver kant højst halvdelen af tekstens højde (stadig op til 5 mm). En rundning i bunden hænger ud over ved pladen, så en {{ui:nameTag.edge.chamfer}} printer pænere der. Lagene på et navneskilt beholder deres kant i toppen.
- **Længde:** En tekst kan have op til 250 tegn. Bogstaverne beholder deres størrelse, og linjen bliver så lang, som den skal være; gør bogstaverne mindre for at gøre den kortere. {{ui:nameTag.letterEdge}} virker på en tekst på op til 40 tegn, fordi den på en længere ville tage minutter at beregne.
- **Størrelse:** Du sætter længden og bredden som med enhver form. Træk håndtagene eller tast dimensionerne.
- **{{ui:prop.textSpacing}}:** Mellemrummet mellem bogstaverne ud over det, skriften selv giver, i procent af bogstavstørrelsen: 0 lader det være som skriften gjorde det, over står bogstaverne længere fra hinanden, under (ned til -50) tættere, hvilket ofte er nødvendigt for en font du selv har. Bogstaverne beholder deres størrelse, og boksen følger linjen, både på lige og på buet tekst. Mellemrummet anvendes ikke på arabisk og hebraisk, hvor bogstaverne binder sammen.
- **{{ui:prop.textStretch}}:** Fra starten er den slået fra: bogstaverne beholder deres proportioner og sidder midt i rammen, så en ramme der trækkes bredere eller dybere end ordet kræver, bliver større end bogstaverne. Slår du den til, strækkes bogstaverne, så de fylder hele rammen i begge retninger: et stort bogstav kan gøres lavere eller smallere, som i Tinkercad. Den er til lige tekst; buet tekst har sin egen bogstavstørrelse.
- **{{ui:prop.textKerning}}:** Rykker bogstavpar tættere sammen, der efterlader for meget plads mellem sig, som AY, AV, LT eller To, målt ud fra bogstavernes former, i alle skrifttyper, også dine egne. Nye tekster har det slået til; tekster fra før har det slået fra, så intet flytter sig i et gemt design. Bogstaverne beholder deres størrelse, og boksen følger med. Det virker på lige og buet tekst, ikke på lodret tekst, arabisk, hebraisk, japansk, kinesisk eller koreansk.
- **{{ui:prop.textVertical}}:** Stabler bogstaverne under hinanden, hver i midten af én lodret linje, til et skilt på en dørkarm eller et navn ned ad en kuglepen. Boksen bliver lodret, og bogstaverne beholder deres størrelse; {{ui:prop.textSpacing}} sætter mellemrummet mellem dem. På buet tekst danner bogstaverne en søjle langs cirklens venstre side og står oprejst; {{ui:prop.textInwardColumn}} lægger den på højre side.

![Indstillingerne for en tekst: selve teksten, skrifttypen, bogstavstørrelse og højde, med flere felter nedenunder.](shot:text-settings)

Tekst er i starten én krop. Hvis du vil behandle bogstaverne enkeltvis, klik på {{ui:inspector.separateParts}}. Så er hvert bogstav sin egen form.

**Enkelte bogstaver på én linje:** {{ui:nameTag.letterSize}} er højden på et stort bogstav, mens målene på arbejdsfladen gælder rammen om bogstaverne. Ved samme bogstavstørrelse har et “a” derfor en lavere ramme end et “b” eller et “g”. Skal bogstaver, der er hver sin tekst, passe sammen, så vælg dem alle og indstil {{ui:nameTag.letterSize}} i panelet til højre i stedet for at give deres rammer samme mål. {{ui:inspector.alignBaseline}} i samme panel sætter derefter de valgte tekster på én skrivelinje, og halen på et “g” hænger under den. En låst tekst bliver stående, ellers den, der blev valgt først. Tag én række ad gangen.

**Flere linjer:** En tekst har én linje. Til et skilt eller en plade med flere linjer åbner du kortet {{ui:textBlock.title}} under indstillingerne: skriv linjerne under {{ui:textBlock.lines}}, vælg {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} eller {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} og {{ui:textBlock.step}} - ved 80 % er hver linje en femtedel mindre end den ovenover. Knappen gør hver linje til en tekst for sig under den ovenover, med denne teksts skrift, højde og fyld; den første tager denne teksts plads. Bagefter kan hver linje få sin egen størrelse, skrift eller farve. Hurtigere: [[Alt]]+[[Enter]] i feltet {{ui:prop.text}} åbner kortet med en ny linje, hvor markøren står. En enkelt linje i kortet ændrer selve teksten med {{ui:textBlock.changeText}}.

Bogstavers kanter kan også fases eller rundes, lige eller kurvede, se [Bryd kanter og hul former](chapter:edges-and-hollowing). Brug små størrelser som 0,2 til 0,5 mm, fordi bogstavernes streger er smalle.

## Dine egne fonte

Listen under {{ui:prop.font}} tegner hver font i sine egne bogstaver, med ordene i din tekst, så du ser, hvordan de kommer til at se ud, før du vælger. I vinduet nedenunder viser alle fonte deres navne i deres egne bogstaver. Piletasterne og [[Enter]] virker i listen, og et bogstav hopper til den næste font, der begynder med det.

Ud over de otte indbyggede fonte kan du bruge enhver font du selv har: en fontfil fra din computer eller, i Chrome og Edge, en font der er installeret på din computer. Vælg {{ui:font.manage}} nederst under {{ui:prop.font}}. Vinduet {{ui:font.title}} åbnes.

- **{{ui:font.addFile}}** tager en TrueType-fil (`.ttf`), en OpenType-fil (`.otf`) eller en WOFF-fil (`.woff`). Du kan også bare trække filen ind i vinduet.
- **På Windows** ligger de installerede fonte i Fonts-mappen (`C:\Windows\Fonts`). Browserens fildialog skjuler den. Åbn den i Stifinder i stedet og træk fonten ind i vinduet {{ui:font.title}}. Fonte der kun er installeret for dig ligger i `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, som fildialogen også viser. På en Mac ligger fonte i `/Library/Fonts` og `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** viser de fonte der er installeret på din computer. Første gang spørger browseren om layerling må læse dem. Søgefeltet finder hurtigt en font, et klik tager den.

Hvis en tekst er valgt, får den den nye font med det samme. Ellers dukker fonten op under {{ui:prop.font}} i gruppen {{ui:font.customGroup}}, og {{ui:font.use}} i vinduet lægger den på de valgte tekster. Dine egne fonte virker som de indbyggede: tekst på en cirkelbue, faser og rundinger på kanterne og STEP-eksporten virker alle ens. Bogstaver en font mangler tages fra Sans.

### Arabisk og hebraisk

Arabisk, persisk, urdu og hebraisk skrives højre mod venstre: det første bogstav står til højre, og i en blandet tekst som "Navn عربي" kører kun det arabiske ord baglæns, cifre forbliver som de er. Arabiske bogstaver binder til deres naboer som skriften kræver, og lam-alef bliver en ligatur. Det kræver en font der har disse bogstaver; de indbyggede har ikke. Tilføj en af dine egne, såsom Arial, Tahoma eller Segoe UI på Windows, eller en gratis som Noto Naskh Arabic, Noto Sans Arabic eller Amiri. Vokaltegn sidder på det bogstav de hører til. Tekst på en cirkelbue, omrids, silhuet, lag og navneskilte virker med det som med enhver anden tekst.

### Hvad der virker i hvilken browser

| Browser | Vælg en fontfil | Font fra computeren |
| --- | --- | --- |
| Chrome og Edge på en computer, også den installerede layerling-app | ja | ja, efter at browseren spørger |
| Firefox | ja | nej |
| Safari på en Mac | ja | nej |
| Tablet og telefon | ja, fra enhedens filer | nej |

Websider kan ikke bare læse de installerede fonte. Kun Chrome og Edge har en tilladelse til det, og kun på sikre sider, over `https` som på layerling.com. Når layerling kører over `http`, for eksempel på din egen server eller som en Docker-installation i dit hjemmenetværk, mangler {{ui:font.fromSystem}}; træk fonten over fra Stifinder i stedet. I de andre browsere vælger du fontfilen fra Fonts-mappen, med samme resultat. Hvis du afviste spørgsmålet i Chrome eller Edge, så tillad det igen i site-indstillingerne, bag hængelåsen til venstre for adressen.

layerling kan ikke læse WOFF2-filer (der er næsten altid en TTF- eller OTF-version), font-samlinger (`.ttc`, flere fonte i én fil) eller farve-emoji-fonte. Fra meget store fonte tager layerling 8000 tegn, først de almindelige i det sprog, fonten er lavet til: tegnene i GB2312 fra en font til forenklet kinesisk, tegnene i Big5 fra en til traditionel, kanji fra en japansk. En font til begge slags kinesisk retter sig efter browserens sprog. En variabel font læses i dens standardindstilling, normalt regular.

Nogle fonte, især script- og variable fonte, tegner et bogstav fra streger der overlapper. layerling fletter dem til et rent omrids når den læser fonten, så formen forbliver printbar. Sådanne bogstaver består så af meget korte lige stykker i stedet for kurver; det ses ikke.

### Hvor fontene opbevares

En font du selv har bliver **i denne browser på denne computer**. En anden browser eller computer kender den ikke før du tilføjer den der også. Rydder du browserens site-data, ryddes fontene også. I vinduet {{ui:font.title}} fjerner skraldespanden en font fra browseren. Dine designs mister intet ved det, som næste afsnit viser.

### Giv designs videre med en font du selv har

Et design gemmer **ikke fontfilen**, kun omridset af A til Z og a til z, som dets bogstavers størrelse og afstand måles på, og af de øvrige tegn dets tekster bruger, også dem i tidligere trin i historikken. Hvis en tekst siger "Øl 2", rejser de latinske bogstaver, Ø og 2 med den. Det gælder for enhver måde et design gemmes på: i browseren, på din egen server, som en `.lyl`-fil og i {{ui:myShapes.title}}.

Så:

- **Designet åbner korrekt alle steder**, også på en computer uden fonten. Teksterne ser ens ud og kan flyttes, vendes, skaleres og rundes.
- **Nye bogstaver kræver fonten.** Hvis en person uden fonten taster et bogstav designet ikke tog med, tegner layerling det fra Sans. Under {{ui:prop.font}} er fonten så markeret {{ui:font.fromDesign}}. Tilføj fontfilen og alle bogstaver kommer tilbage.
- **Eksporter holder kun geometri.** STL, 3MF, OBJ, STEP og SVG indeholder former og omrids, ingen font.
- **Ældre layerling-versioner** kender ikke egne fonte endnu og tegner sådanne tekster i Multilanguage.

**Licenser:** Fonte er beskyttet af ophavsret, og deres licens siger hvad du må gøre med dem. De indlejrede bogstavomrids er hvad PDF-filer tager med fra en font, og de fleste licenser tillader det. Et design har altid A til Z og a til z med, mens en PDF som regel kun beholder de brugte bogstaver. Nogle kommercielle fonte forbyder dog at give selv enkelte bogstaver videre. Før du giver et design med en font du selv har videre, tjek fontens licens. Gratis fonte som dem fra Google Fonts (for det meste under SIL Open Font License) kan gives videre uden problemer. For en printet del eller en eksporteret STL er det ligegyldigt: de indeholder ingen font længere, kun geometri.

## Ophøjet eller graveret

- **Ophøjet:** Placér teksten på overfladen og gruppér den med formen. Den vokser ud som relief.
- **Graveret:** Skift teksten til {{ui:inspector.hole}}, lad den nå lidt ind i overfladen og gruppér den med formen. Bogstaverne bliver så graveret.

Til bogstaver på en sidevæg, læg først arbejdsplanet på den væg, se [Visning og arbejdsplan](chapter:view-and-workplane).

## Stenciler: broer til midten af bogstaver

Skåret gennem en plade mister bogstaver som O, A og B deres midte: den ligger løst inde i bogstavet og falder ud. {{ui:stencilBridges.title}} holder den fast til pladen med små broer, som på en stencil.

![En stencil: små broer holder midten af B, O og A på plads.](shot:stencil)

1. Skift teksten til {{ui:inspector.hole}}, lad den gå gennem pladen, og vælg begge, grupperet eller ej.
2. Klik på {{ui:stencilBridges.title}} i gruppen {{ui:editor.section.splitShape}} i båndet, højreklik på markeringen, eller find det med [[Ctrl]]+[[K]]. Broerne vises i orange, hvor de kommer til at sidde.
3. Indstil {{ui:stencilBridges.width}} og {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} starter ved pladens tykkelse; lavere broer sidder i flugt med bunden, i midten eller i flugt med toppen af pladen, som {{ui:stencilBridges.position}} angiver. På en sprøjtestencil giver broer øverst plads til malingen under dem.
4. {{ui:stencilBridges.apply}} grupperer broerne med pladen.

Hver bro er en almindelig kasse: åbn gruppen for at flytte en, slette en eller tilføje din egen. Ændrer du teksten senere, så vælg gruppen og klik på {{ui:stencilBridges.title}} igen; nye broer træder i stedet for de gamle. En tekst, der kun er graveret og ikke går igennem, får ingen broer, for der falder intet ud. Til en laser eller en plotter tilføjer DXF- og SVG-eksporten de samme broer, se [Filer, lagring og deling](chapter:files-and-saving).

## Omrids, silhuet og bredere

En tekst behøver ikke bygges som fyldte bogstaver. {{ui:prop.textFill}} i egenskaberne tilbyder det samme valg som Tinkercad:

- **{{ui:prop.textFill.filled}}:** bogstaverne som de er.
- **{{ui:prop.textFill.outline}}:** en linje langs bogstavernes omrids, halvt indenfor og halvt udenfor.
- **{{ui:prop.textFill.outer}}:** en linje rundt om ydersiden af bogstaverne.
- **{{ui:prop.textFill.inner}}:** en linje på indersiden af bogstaverne.
- **{{ui:prop.sketchFill.grow}}:** de fyldte bogstaver, tykkere med linjebredden hele vejen rundt; bogstaver der rører hinanden vokser sammen til ét stykke.
- **{{ui:prop.sketchFill.shrink}}:** de fyldte bogstaver, smallere med linjebredden hele vejen rundt, for eksempel som spillerum til et indlæg.

Med alt andet end {{ui:prop.textFill.filled}} valgt vises to indstillinger lige under listen: {{ui:prop.sketchLineWidth}} sætter hvor tyk linjen er, eller hvor meget bredere eller smallere bogstaverne bliver, {{ui:sketch.strokeJoin}} hvordan den går rundt om hjørnerne ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} eller {{ui:sketch.strokeJoin.miter}}). Under dem udelader {{ui:prop.sketchSilhouette}} hullerne i O, A eller e.

Med en linje udenpå, en centreret linje eller {{ui:prop.sketchFill.grow}} vokser tekstens boks, mens bogstaverne beholder deres størrelse. Hvis {{ui:prop.sketchFill.shrink}} ikke levner noget af bogstaverne, siger en advarsel under {{ui:prop.textFill}} det; en tom tekst skærer intet og udelades ved eksport. {{ui:prop.bevel}} og {{ui:prop.segments}} findes kun for fyldte bogstaver.

## Lag og navneskilte

Et navneskilt til et flerfarvet print er en tekst i lag: bogstaverne øverst, under dem den samme tekst lidt bredere i en anden farve, nederst en plade uden huller i en tredje. layerling laver det i ét klik:

- **Et nyt navneskilt:** vælg {{ui:shape.nameTag}} i formbiblioteket og placér det. Det står "Navn" i hvide bogstaver på en rød kant og en mørk plade.
- **Fra en tekst:** vælg teksten og klik på {{ui:nameTag.makeLayers}} øverst i dens indstillinger.

Alle skiltets indstillinger er i kortet {{ui:nameTag.title}}, øverst i indstillingerne:

- **{{ui:prop.text}}** og **{{ui:prop.font}}**, dine egne fonte også. Skiltet vokser med ordene.
- **{{ui:nameTag.letterSize}}:** hvor høje store bogstaver er, i mm. Alle lag følger med og holder sig på linje. Skyderen går op til 60 mm; større bogstaver op til 400 mm kan skrives ind.
- **{{ui:iconTag.iconWidth}}:** hvor bredt det færdige skilt er på det bredeste sted, uden nøgleringsfligen, i mm. Bogstaverne bliver tilsvarende større eller mindre; et lags ekstra bredde ændrer ikke bogstaverne. Buet, strakt og lodret sat tekst har ikke feltet. En linje længere nede på kortet viser {{ui:iconTag.finishedSize}}, med fligen.
- **{{ui:nameTag.logo}}:** et firma- eller klublogo ved siden af bogstaverne, fx til et navneskilt. Klik på {{ui:nameTag.logoAdd}} og vælg en SVG-, PNG- eller JPG-fil; et billede spores som ved ikonskiltet. {{ui:nameTag.logoPlace}} sætter det {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} eller {{ui:nameTag.logoPlace.top}} bogstaverne, {{ui:nameTag.logoSize}} sætter dets længste side i mm. Logoet printes i én farve, har sin egen række under bogstaverne i {{ui:nameTag.layers}} og er lige så højt som dem; lagene under går rundt om bogstaver og logo samlet, og den færdige bredde regner logoet med. Kun ligeløbende tekst, ikke stående eller buet.
- **{{ui:prop.textVertical}}:** stiller skiltet lodret med bogstaverne under hinanden, og alle lag følger med.
- **{{ui:nameTag.twoLines}}:** deler navnet ved det første mellemrum og sætter ordene under hinanden, hver linje centreret. Bogstaverne beholder deres størrelse; et navn med ét ord forbliver på én linje. Ikke for stående eller buet tekst.
- **{{ui:nameTag.plate}}:** gør hvert lag under bogstaverne til et rektangel omkring hele teksten og logoet i stedet for at følge bogstavernes kontur. Et lags ekstra bredde bestemmer marginen og runder hjørnerne. Kun ret tekst.
- **{{ui:nameTag.cable}}:** en kanal på undersiden, så skiltet kan trykkes på et kabel (USB, netværk) og blive siddende som kabelmærke (Discussion #2887). {{ui:nameTag.cableDiameter}} er kablets, målt med skydelære; printerens spillerum lægges til. {{ui:nameTag.cableGrip}} er hvor meget smallere end kablet åbningen i undersiden er: mere holder fastere, men er sværere at trykke på. Kanalen løber i hele længden under midten af bogstaverne med en 45°-spids foroven, så skiltet printes med bogstaverne op uden støtte; det nederste lag bliver så tykt, som kanalen kræver, og linjen under diameteren siger tykkelsen og åbningens bredde. Kun lige tekst og ikke sammen med tekst på bagsiden.
- **{{ui:nameTag.layers}}:** én række per lag, fra toppen ned. Hver række har farven (klik den farvede firkant), hvor meget bredere laget er end bogstaverne, dets højde og {{ui:nameTag.noHoles}}, som fylder hullerne i bogstaver som O og A. {{ui:nameTag.corners}} sætter hvordan et bredere lag går rundt om bogstavernes hjørner: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} eller {{ui:nameTag.corner.miter}}. Den øverste række er bogstaverne selv. **+** tilføjer et lag forneden, **–** tager det nederste lag væk. Et skilt har to til seks lag. Den farvede firkant åbner grundfarverne under sin række; {{ui:inspector.custom}} dér er browserens egen farvevælger.
- **{{ui:nameTag.keyring}}:** giver det nederste lag en lige tap med rund ende og et hul til en nøglering; tappen vokser med hullet. Et 3 mm hul, som standard, laver en tap 6,5 mm bred der stikker 6,75 mm ud, hullets kant 2 mm fra det nederste lags kant. Vælg {{ui:nameTag.keyringDiameter}} og {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} eller {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} tager hullet af skiltet og lægger en {{ui:nameTag.keyringTab}} af sin egen ved siden af det, i det nederste lags farve og højde: en almindelig form du flytter og drejer med sine håndtag, hvor som helst skiltet har brug for den. Når den er på plads, klikker du på {{ui:nameTag.keyringTabFix}} i dens egenskaber, og så bliver den en del af det nærmeste skilt, lige hvor den er: hullet går gennem alle lag den rammer, fligen følger det nederste lag, og begge holder sig til den kant af bogstaverne, når ordene eller størrelsen ændres. {{ui:nameTag.side.free}} tager fligen ud igen, hvor den var, så du kan flytte den en gang til. Hullet går gennem hvert lag det rører, og tappen flytter sig med når du ændrer ordene, bogstavstørrelsen eller fonten. {{ui:nameTag.keyringAlong}} flytter fligen op eller ned langs sin side (foroven: til venstre eller højre), indtil den ville forlade siden; 0 er midten. Det hjælper, når midten af siden rammer et hul, som ved siden af et J: flyt fligen hen, hvor bogstavet rækker ud. {{ui:nameTag.keyring2}} tilføjer en anden flig og et hul på en anden side til at hænge skiltet op i begge ender; den starter på den modsatte side og har sin egen {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} og {{ui:nameTag.keyringAlong}}. De to flige kan også sidde på samme side, fx oppe: vælg samme {{ui:nameTag.keyringSide}} til det andet hul, så flytter den første flig til begyndelsen af siden og den anden til enden, og skiltet hænger lige; skyderne {{ui:nameTag.keyringAlong}} stopper så, hvor de to flige ville røre hinanden.
- **{{ui:nameTag.letterEdge}}:** rund eller fase bogstavernes topkant på det øverste lag, sådan som et printet skilt færdiggøres: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med {{ui:nameTag.letterEdgeSize}} (0,4 mm at starte med, højst så høj som laget og op til 5 mm). Det virker for hver font, på tekst op til 40 tegn. Kanten er del af bogstavernes mesh, så kantværktøjet tager en sådan tekst som et mesh, hvilket for en så fin tekst er tungt; vælg kanten her i stedet. I en STEP-fil består den af små plane flader.
- **{{ui:nameTag.flush}}:** sænker bogstaverne og kanten ned i det nederste lag, så alle farver ender i én plan flade; print skiltet med denne side ned mod pladen. Det nederste lag er bæreren: dets højde er tykkelsen på hele skiltet. {{ui:nameTag.flushDepth}} bestemmer, hvor dybt lagene over det går, alle sammen, 0,8 mm til at begynde med, nok til de fleste PLA; et mere gennemsigtigt filament (PETG, nogle hvide) kræver mere, så print en test. Mens den er slået til, er højderne på de øverste lag nedtonede.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** omskifteren øverst på kortet. {{ui:tagBack.back}} sætter tekst på undersiden, for eksempel et telefonnummer eller en e-mailadresse til et tabt nøglebundt: Enter starter en ny linje, linjerne centreres, og {{ui:tagBack.size}}, {{ui:tagBack.depth}} og {{ui:tagBack.fill}} bestemmer udseendet. Bogstaverne er sænket ned i det nederste lag, spejlvendt så de kan læses rigtigt, når du vender skiltet sidelæns; vælger du {{ui:tagBack.back}}, vises skiltet vendt på sin plads, mens pladen og visningen bliver, som de er. Med {{ui:tagBack.fill}} fylder en separat del i den farve dem ud i plan; i en 3MF er det en del med sin egen farve. En enkelt linje bliver præcis i midten; to eller flere linjer, der ikke kan være der, flyttes op eller ned. Er det ikke nok, bliver bogstaverne mindre, ned til 2,5 mm, og kortet nævner højden; {{ui:tagBack.size}} er så den største. Kun det, der ikke engang kan være der ved 2,5 mm, skæres af 1 mm inden for kanten, og kortet siger det. Under {{ui:tagBack.font}} kan bagsiden få sin egen skrifttype; på et navneskilt bruger bagsiden skiltets skrifttype, indtil du vælger en anden ({{ui:tagBack.fontSame}} er det første valg). En enkel skrifttype bagpå hjælper, når en skriveskrift gør en e-mailadresse for bred. Buet tekst har ingen bagside.

![Et navneskilt med navnet på to linjer på en rektangulær plade og indstillingerne for kortet Navneskilt ved siden af.](shot:name-tag-plate)

![Et navneskilt set bagfra: kortets side Bagside med telefonnummer og e-mailadresse, teksten er forsænket i undersiden.](shot:name-tag-back)

![Et navneskilt vendt om: kanalen til kablet løber i hele undersidens længde; kontakten Kabelkanal og kablets diameter står på kortet til højre.](shot:name-tag-cable)

Hver ændring vises med det samme. Skiltet er et bundt: det flytter som ét, og hvert lag forbliver en form i sin egen farve, som en slicer har brug for til flerfarvet print. For at runde eller fase kanterne på et lag, klik på {{ui:group.editBundle}} og vælg laget, se [Bryd kanter og hul former](chapter:edges-and-hollowing).

### Mange navneskilte på én gang

Tast navnene ind i {{ui:textLayers.names}}, ét pr. linje, op til hundrede. Knappen nedenunder siger hvor mange skilte den laver, for eksempel "Lav 12 navneskilte". Hvert skilt får de samme lag, bogstavstørrelse og nøgleringshul og er sit eget objekt; de lægges ud i rækker under det første, 5 mm fra hinanden. En almindelig tekst har navnelisten også, længere nede i dens indstillinger.

## Ikonskilte

Et ikonskilt er det samme skilt med et SVG-ikon i stedet for bogstaver: et hjerte, en sky, en klubs logo. Ikonet øverst, under det det samme omrids lidt bredere i en anden farve, nederst en plade uden huller.

![Et ikonskilt: et hjerte øverst, en bredere kant i en anden farve og pladen med hul til nøglering.](shot:icon-tag)

- **Et nyt ikonskilt:** vælg {{ui:shape.iconTag}} i formbiblioteket. Et lille vindue åbnes: klik på {{ui:iconTag.browse}}, vælg en SVG-fil, tjek billedet, tast {{ui:iconTag.width}} for skiltet (på det bredeste sted, uden fligen til nøgleringen) og klik på {{ui:iconTag.ok}}. Skiltet står i midten af pladen, i de samme lag som et nyt navneskilt.
- **Fra en skitseform:** en importeret SVG, eller en skitse du tegnede, har {{ui:nameTag.makeLayers}} øverst i dens indstillinger.

Kortet {{ui:iconTag.title}} øverst i indstillingerne rummer:

- **{{ui:iconTag.replace}}:** sætter en anden SVGs ikon på skiltet; lagene og bredden bevares.
- **{{ui:iconTag.iconWidth}}:** hvor bredt det færdige skilt er på det bredeste sted, uden fligen til nøgleringen, i mm. Ikonet og lagene over det nederste følger med og holder sig på linje; et bredere lag gør ikonet mindre, ikke skiltet bredere.
- **{{ui:nameTag.layers}}:** rækkerne som på et navneskilt - farve, hvor meget bredere, {{ui:nameTag.corners}}, højde og {{ui:nameTag.noHoles}}, **+** og **–**, to til seks lag. Den øverste række er ikonet selv.
- **{{ui:nameTag.flush}}** og **{{ui:nameTag.flushDepth}}:** som på et navneskilt: ikonet og kanten sænkes ned i det nederste lag, og alle farver ender i én plan flade.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** som på et navneskilt: tekst på undersiden, for eksempel et telefonnummer.
- **{{ui:nameTag.keyring}}:** som på et navneskilt: et hul til en nøglering gennem alle lag, med en flig med rund ende på det nederste lag, ud over ikonet. {{ui:nameTag.keyringDiameter}} og {{ui:nameTag.keyringSide}} vælger størrelse og placering; {{ui:nameTag.side.free}} giver en flig af sin egen, som på et navneskilt. Fligen er lavet efter ikonet omrids, så på et meget ujævnt ikon skal du se, hvor den møder pladen. {{ui:nameTag.keyringAlong}} flytter fligen langs dens side, som på et navneskilt.
- **{{ui:iconTag.count}}:** hvor mange skilte du vil have, 1 til 100. {{ui:iconTag.fill}} regner det ud fra printerens plade valgt i indstillingerne, til små logoer en hel plade. Knappen nedenunder laver dem, 5 mm fra hinanden, lagt ud på midten af pladen; den første er skiltet selv.

SVG'en skal have lukkede omrids; en tegning med kun åbne linjer kan ikke blive et skilt. En skitseform hvis fyld er en linje beholder den: arealet af den linje er ikonet.

**Et billede (PNG eller JPG)** spores ind i et omrids, og forhåndsvisningen viser omridset. Under {{ui:iconTag.part}} vælger du, om {{ui:iconTag.part.dark}} eller {{ui:iconTag.part.light}} bliver ikonet; først er det den del, der ikke er baggrunden. Med gennemsigtig baggrund er der et tredje valg, {{ui:iconTag.part.whole}}: alt, hvad der ikke er gennemsigtigt, uanset farve, som én massiv form uden linjerne indeni. Er intet i billedet gennemsigtigt, er valget gråt. Gennemsigtige pixels hører aldrig til ikonet. En SVG der kun rummer ét billede, som Inkscape gemmer en importeret bitmap i, spores på samme måde. Omridset følger pixels, så et lille billede giver en ru kant: billeder på et par hundrede pixels eller flere virker bedst. {{ui:iconTag.replace}} åbner det samme vindue med billedet, så du også vælger delen der; en tegnet SVG kommer på skiltet med det samme.

## QR-koder

En QR-kode gør en tekst eller en webadresse til et mønster, som et telefonkamera læser: et link til din butik på et skilt, Wi-Fi-navnet på en bordskåner, et telefonnummer på en nøglering.

Vælg {{ui:shape.qrCode}} i formbiblioteket. Et vindue åbner sig; markøren står allerede i tekstfeltet:

- **{{ui:qrCode.text}}:** hvad koden siger. Enter laver koden, Shift+Enter starter en ny linje. Under feltet ser du, hvor meget af pladsen der er brugt; æ, ø, å og andre specialtegn fylder to byte. Er teksten for lang, siger feltet det.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q eller H. Et højere niveau kan stadig læses, når en del af koden er snavset eller ridset (L ca. 7 %, M 15 %, Q 25 %, H 30 %), men kræver flere moduler til den samme tekst, så hvert modul bliver mindre. Først er M valgt.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} bygger koden alene, 4 mm høj. {{ui:qrCode.style.raised}} sætter den 1 mm høj på en hvid plade på 3 mm, som et bundt af to farver, så et flerfarvet print printer koden mørk og pladen lys. {{ui:qrCode.style.engraved}} skærer koden 1 mm ned i pladen.
- **{{ui:qrCode.sizeBy}}:** skriv kodens samlede {{ui:qrCode.sizeBy.width}} (først 40 mm) eller størrelsen på ét modul; det andet tal står nedenunder. Moduler under 0,8 mm får en advarsel. Det er en tommelfingerregel for en 0,4 mm dyse, ingen garanti: printer, materiale, farver og telefon spiller alle ind.
- **{{ui:qrCode.quietZone}}:** scannere har brug for en tom kant på fire moduler rundt om koden. På en plade hører kanten til pladen; slå den kun fra, hvis pladen sidder på en større lys flade. Koden alene har ingen egen kant: lad pladsen rundt om den være fri.
- **Højder:** kodens højde, på en plade kodehøjden eller graveringsdybden, og pladetykkelsen.

![Vinduet QR-kode: den indtastede adresse, den færdige kode nedenunder og niveauet for fejlrettelse.](shot:qr-code)

Til en Wi-Fi-kode, så gæster kommer på netværket med en scanning, skriver du netværket i {{ui:qrCode.text}} sådan: `WIFI:T:WPA;S:name;P:password;;`, med netværkets navn efter S: og adgangskoden efter P:. WPA dækker også WPA2 og WPA3; til et åbent netværk skriver du `T:nopass` og udelader P:-delen. Indeholder navnet eller adgangskoden `\`, `;`, `,`, `:` eller `"`, sættes en omvendt skråstreg foran tegnet.

Forhåndsvisningen viser koden, som den bliver bygget. {{ui:qrCode.ok}} sætter den midt på pladen.

Koden er et legeme som alle andre: flyt den, drej den, skalér den (hold bredde og dybde ens, ellers bliver koden forvrænget), gruppér den, eller gør den til et hul og gruppér den ind i en egen del for at gravere den dér. Skalering skalerer hele koden; hvert modul forbliver kvadratisk.

Kortet {{ui:qrCode.title}} øverst i dens indstillinger rummer teksten. Ret den og klik på {{ui:qrCode.regenerate}}: koden bygges igen, hvor den står, og så bred, som den er nu. Fejlkorrektion, stillezone og byggemåde forbliver, som de blev valgt; til andre valg laver du en ny kode fra biblioteket.

Scan koden med din telefon, før du printer den, og en gang til efter printet. Mørkt på lyst læses bedst; en lys kode på en mørk plade læses ikke af alle telefoner.

## Lysbogstaver

{{ui:shape.lightLetters}} laver delene til et lysskilt: navnet på en butik, OPEN til caféen, et barns navn over sengen. Hvert bogstav bliver til et kabinet, hult indeni med plads til et LED-bånd, og et lyst låg, der sættes på forsiden.

Vælg {{ui:shape.lightLetters}} i formbiblioteket, skriv dine ord under {{ui:lightLetters.text}}, og vælg en font. Dine egne fonte virker også, og Enter starter en ny linje. Billedet viser skiltet tændt: prikkerne er LED'erne, gennem åbningerne mellem bogstaverne løber kablet, og streger, der er for smalle til dit bånd, bliver røde. En besked nedenunder nævner de bogstaver og siger, fra hvilken bogstavhøjde båndet passer overalt.

![Vinduet til lysbogstaver: ordet er skrevet ind, og billedet viser skiltet tændt med LED-båndets vej.](shot:light-letters)

I stedet for en tekst kan du bruge et {{ui:lightLetters.source.outline}}: vælg først et fladt legeme, for eksempel et hjerte, en skitse eller et importeret logo, og klik på {{ui:lightLetters.useSelection}}, eller vælg en SVG-fil.

- **{{ui:lightLetters.depth}}:** LED'erne ses som enkelte prikker, når de sidder for tæt på låget. Som tommelfingerregel skal låget være mindst lige så langt fra LED'erne, som de er fra hinanden: cirka 17 mm ved 60 LED'er pr. meter, 8 mm ved 120. COB-bånd har ingen synlige prikker og må gerne sidde tættere på. Beskeden under billedet regner det ud for dit skilt.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, så kanten også lyser, eller i flugt {{ui:lightLetters.cover.in}} med en mørk kant. Print det i hvidt eller gennemskinneligt filament, 1 til 2 mm tykt. {{ui:lightLetters.cover.fused}} er til printere med flere farver: låg og væg bliver én del, og bagpladen med båndet trykkes ind bagfra.
- **{{ui:lightLetters.clearance}}** og **{{ui:lightLetters.grip}}:** pladsen starter med din printers spillerum, når du har målt det med [pasprøven](chapter:printing). Små ribber på låget holder det uden lim. Print ét bogstav først: sidder låget for stramt, så giv det mere plads; sidder det løst, så giv det mere klemning.
- **{{ui:lightLetters.section.strip}}:** vælg båndets bredde; de fleste er 8 eller 10 mm brede. Når det ligger fladt, lyser det direkte på låget, men et almindeligt bånd kan ikke bøjes sidelæns, så klip det over ved mærkerne i svingene. {{ui:lightLetters.stripPlace.wall}} følger det hver kurve og passer i tyndere bogstaver. En rille eller lave lister kan vise, hvor det skal ligge. I en bred form som et hjerte løber det i flere rækker.
- **{{ui:lightLetters.section.mounting}}:** et hul til kablet i det første bogstav eller i dem alle, åbninger fra bogstav til bogstav og skruehuller eller nøglehuller i bagpladen. Under {{ui:lightLetters.base}} samler du bogstaverne med en skinne bagved, med en plade, der følger deres kontur, eller med et rektangel; uden det er hvert bogstav et legeme for sig, og det passer til skilte, der er større end byggepladen.
- **Dine egne placeringer:** de blå punkter i billedet er kabelhullet og monteringshullerne. Træk et hen, hvor du vil have det, eller vælg det og brug piletasterne. Et kabelhul, der trækkes hen på en væg, går ud gennem den væg, så kablet også kan komme ud i siden eller forneden. {{ui:lightLetters.addCable}} og {{ui:lightLetters.addMount}} tilføjer et, et dobbeltklik fjerner et, og {{ui:lightLetters.placesReset}} overlader igen placeringen til programmet.
- **{{ui:lightLetters.section.stand}}:** til et skilt, der står på en hylde eller en disk. {{ui:lightLetters.stand.each}} lader dig stille bogstaverne frit op, {{ui:lightLetters.stand.linked}} griber ind i hinanden i siderne med svalehaler, og {{ui:lightLetters.stand.whole}} bærer hele ordet. Bogstaverne skubbes ind bagfra på en svalehale med lige så meget plads som lågene. Soklen er hul: kablet løber ned gennem bogstavets fod og ud gennem et hak i den nederste kant. Med {{ui:lightLetters.standScrews}} får den huller, så den kan gøres fast på et bræt. Det lille billede viser den oppefra, og også dér trækker du i punkterne.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} lægger alle dele fladt ned, klar til sliceren. {{ui:lightLetters.layout.assembled}} viser det færdige skilt.

{{ui:lightLetters.ok}} bygger delene som eksakte CAD-legemer i ét bundt. I en 3MF- eller STEP-fil er de separate legemer, kabinetterne mørke og lågene lyse. Skiltet beholder sine indstillinger: {{ui:lightLetters.edit}} i dets egenskaber åbner vinduet igen og laver det på ny, der hvor det står.

Et par tips til at bygge det: et mørkt eller sort kabinet holder lyset inde, og et hvidt bånd under et hvidt låg lyser kraftigst. Læg båndet i, før du trykker lågene på, og prøv det først. Brug kun bånd til lavvolt (5, 12 eller 24 V) med en strømforsyning, der passer til dem, aldrig netspænding i et printet kabinet. PLA bliver blødt ved cirka 55 °C; til kraftige bånd, et varmt butiksvindue eller udendørs er PETG eller ASA det bedste valg.

## Holder til LED-slange

{{ui:shape.tubeHolder}} åbner det samme vindue til et skilt uden låg: en åben rende, som en LED-slange trykkes ned i, den bøjelige af silikone, der sælges som neonflex. Under {{ui:lightLetters.form}} skifter du mellem de to, så hvert ord kan laves på begge måder.

Tag en flad figur, en SVG eller en tekst. En linje, der ikke er lukket, virker også: en SVG uden fyld eller en skitse, hvor {{ui:sketch.strokeOn}} er slået til. {{ui:lightLetters.way}} bestemmer, om renden følger formens kant eller midten af dens streger.

- **{{ui:lightLetters.tubeSize}}** og **{{ui:lightLetters.proud}}:** en slange på 12 mm i højden, der stikker 4 mm ud, sidder 8 mm nede i sin rende.
- **{{ui:lightLetters.bend}}** og **{{ui:lightLetters.corners}}:** en slange, der bøjes for snævert, knækker og bliver mørk der. Renden afrundes til den, eller slangen klippes i hjørnet. Hvor intet af det hjælper, er billedet rødt, og noten under det nævner den størrelse, slangen passer fra.
- **{{ui:lightLetters.endRoom}}** og **{{ui:lightLetters.cutStep}}:** vinduet viser de stykker, du skal klippe, bogstav for bogstav. En slange har ingen grene: hvor streger mødes, løber det ene stykke igennem, og det andet ender ved siden af.
- **{{ui:lightLetters.tubeClearance}}** og **{{ui:lightLetters.grip}}:** print først et kort stykke, og prøv det med din slange; de er et par tiendedele millimeter forskellige.

Hvert stykke skal have sine egne ledninger. De går ud gennem hullerne i enderne og forbindes bag skiltet. Køb slangen først: beskrivelsen nævner størrelsen, bøjeradius og hvor den kan klippes.

## Tekst på en cirkelbue

Skal bogstaverne ikke løbe lige, men følge kanten af en mønt, et låg eller en ring? Til det er der indstillingen {{ui:prop.textCurved}}.

![Tekst følger en cirkel. Alle bogstaver står på en fælles linje.](shot:curved-text)

Når du slår den til, løber teksten langs cirklen. Alle bogstaver står på den samme grundlinje, lige jævnt som med normal tekst. Der er fem indstillinger:

- **{{ui:prop.textRadius}}** (5 til 5000 mm): Radius af den cirkel bogstavernes grundlinje løber på. Bogstaverne bliver hvor de er, kun deres bue ændrer sig. Skyderen går til 500 mm; større værdier skrives direkte i feltet.
- **{{ui:prop.textLetterWidth}}** (25 til 400 %): Hvor bredt hvert bogstav tegnes, i procent af dets egen bredde. Under 100 bliver bogstaverne smallere, over bredere; deres højde bliver, og buen de fylder vokser eller skrumper med. For eksempel til en høj, smal skrift på en mønt. På lige tekst gør {{ui:prop.textStretch}} det med rammen.
- **{{ui:prop.textFullCircle}}:** Lukker cirklen: bogstaverne fordeles jævnt hele vejen rundt, så afstanden mellem det sidste og det første bogstav er den samme som mellem de andre. For eksempel til en datoring ("1 2 3 … 31"), en urskive eller en skala. Har teksten mellemrum, ligger der også et mellemrum i samlingen. Samlingen ligger over for tekstens midte; drej teksten for at flytte den. Bogstaverne beholder deres størrelse, kun en tekst, der er for lang til cirklen, bliver mindre. Uden indstillingen fylder en tekst højst 84 % af cirklen. Ikke til {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Flytter teksten fra toppen af cirklen til dens bund. Bogstaverne peger så med toppene mod midten.
- **{{ui:prop.textFlipped}}:** Vender kun bogstaverne om, så du kan læse dem fra den anden side. Teksten bliver på sin plads på cirklen.

Så længe teksten er valgt, viser en tynd blå cirkel den cirkel, som grundlinjen løber på, med et lille kryds i midten. Det hjælper med at centrere teksten på en rund genstand og finde en radius, der passer. Den følger radius og er kun en hjælp for øjet, aldrig en del af modellen.

**Rammen passer om bogstaverne.** Dens størrelse og midte er skriftens, så mål, håndtag, justering og kontrollen mod printerens byggevolumen gælder det, der bliver printet. En tekst, der lukker sin cirkel ({{ui:prop.textFullCircle}}), beholder cirklens centrum som sin midte: centreret med en cylinder eller ring sidder den koncentrisk på den. Når du trækker i et håndtag, vokser radius og bogstavstørrelse sammen, så skriften ikke forvrænges. Buet tekst fra tidligere gemte designs åbner med denne ramme; bogstaverne bliver, hvor de var. Enhver anden buet tekst løber rundt om en skive eller ring med {{ui:inspector.textCentreOnCircle}} i dens indstillinger: læg teksten på legemet, klik, og teksten flytter sig, så dens cirkel er centreret på legemet.

> **Tip:** Øverst på cirklen står bogstaverne uden for grundlinjen; med {{ui:prop.textInward}} står de indenfor, toppe mod midten. For at bogstaverne kan være på en skive, bør radius plus bogstavstørrelse være mindre end skivens radius.

## Tekst på din egen kurve

Skal teksten følge en bølge eller omridset af en del i stedet for en cirkel? Slå {{ui:prop.textPath}} til i tekstens indstillinger. Teksten følger først en blød bølge. Klik på {{ui:inspector.editTextPath}}, eller dobbeltklik på teksten, så åbner linjen i skitsevisningen med de andre legemer omkring. Tegn den, som du vil, med lige linjer, buer eller kurver, og afslut skitsen.

![En tekst, der følger sin egen bølgede linje, set ovenfra, med kontakten På egen kurve slået til i indstillingerne.](shot:text-path)

- Det skal være én enkelt linje, åben eller lukket.
- Teksten står midt på linjen og læses fra venstre mod højre. På en lukket linje løber den med uret langs ydersiden med midten øverst.
- **{{ui:prop.textPathUpright}}:** Bogstaverne står oprejst i stedet for at hælde med linjen.
- **{{ui:prop.textPathOtherSide}}:** Sætter teksten på den anden side af linjen; den løber så i modsat retning.
- En tekst, der er for lang til linjen, får mindre bogstaver. I snævre sving kan bogstaver røre eller overlappe hinanden; et blødere sving eller mere {{ui:prop.textSpacing}} hjælper.

Linjen bliver, hvor den er, når du ændrer teksten eller bogstavstørrelsen. Den vises kun, mens teksten er valgt, og er aldrig en del af modellen.

## Punktskrift

{{ui:shape.braille}} omdanner tekst til forhøjede kupler i engelsk punktskrift efter ISO 17049. Vælg {{ui:braille.grade1}} (standard, bogstav for bogstav) eller {{ui:braille.grade2}} (engelsk UEB-kortskrift, indlæses efter behov) under {{ui:braille.grade}}. Skriv en eller flere linjer i {{ui:braille.text}}: stort-bogstav-tegn, taltegn, bogstavtegn efter cifre og tegnsætning tilføjes automatisk. Du kan også indsætte 6-punkts Unicode-punktskriftstegn (`U+2800`–`U+283F`, hvor `U+2800` er en tom celle) direkte i alle valg, alene eller blandet med almindelig tekst. 8-punkts mønstre (`U+2840`–`U+28FF`) og andre ikke-understøttede tegn udelades og nævnes lige under feltet. Tekst, der allerede er punktskrift i ASCII-form (BRF), som et oversættelsesprogram eller en punktskrifttype skriver den, indtaster du med {{ui:braille.gradeAscii}}: Hvert tegn bliver til én celle, og intet oversættes.

![En braille-plade: teksten som punkter på en bagplade, med tekst, grad og bagplade i indstillingerne.](shot:braille)

Standardmålene følger ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} og 10,0 mm {{ui:braille.lineSpacing}}. En værdi uden for ISO 17049-området viser et stille tip uden at blokere, og {{ui:braille.resetIso}} nulstiller alle fem til standarden.

Med {{ui:braille.plate}} slået til (standard) sidder punkterne på en flad plade (2 mm tyk, 3 mm margen), som du kan lægge på en model til sidst. Slå {{ui:braille.plate}} fra for kun at få punkterne stående på arbejdsplanet, klar til at blive grupperet med en flade.

For at beskytte punktskriftstandarden strækker størrelseshåndtagene aldrig punkterne: med {{ui:braille.plate}} slået til ændrer træk eller indtastning af bredde eller dybde kun pladen langs den akse (aldrig mindre end punktgitteret, med punkterne centreret), og højdehåndtaget ændrer kun {{ui:braille.plateThickness}}. Redigering af {{ui:braille.text}} bevarer en egen pladestørrelse, så længe punkterne har plads, og udvider den om nødvendigt; ændring af {{ui:braille.margin}} giver igen en ens kant på alle fire sider. Med {{ui:braille.plate}} slået fra vises ingen størrelseshåndtag. Med op til 1200 punkter er emnet et eksakt CAD-legeme med sfæriske kupler, så STEP-eksport og kantværktøjer virker direkte på det.

> **Tip:** Print med en 0,4 mm dyse og læg pladen fladt på byggepladen med punkterne opad – det giver de reneste og mest læsbare kupler.
