---
title: Tekst og buet skrift
summary: Opphøyd eller gravert skrift i åtte skrifttyper eller din egen, og om du vil langs din egen kurve eller en sirkelbue, som på en mynt, et lokk eller en ring.
---

## Legge til tekst

Velg {{ui:shape.text}} i formbiblioteket og plasser den. I feltet {{ui:prop.text}} til høyre skriver du hva det skal stå. Innstillingene under:

- **{{ui:prop.font}}:** Åtte skrifttyper er tilgjengelige: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (bokstaver laget av rette streker) og Japanese (Zen Maru Gothic). Ny tekst starter i Sans. Aksentbokstaver som ä, ö, ü, é og €-tegnet finnes i alle skrifttyper, og det samme gjør kana, de vanlige kanji-tegnene og mange av de sjeldne i navn som 澤, 槇 og 檜: et japansk navn fungerer i alle skrifttyper og på et navneskilt. De japanske tegnene hentes første gang en tekst trenger dem (de sjeldne kanji-tegnene i en egen fil, bare når teksten inneholder et slikt tegn), så en slik tekst viser spørsmålstegn et øyeblikk. Etterpå blir de lagret på datamaskinen, slik at japansk også fungerer offline videre fremover. Kinesisk fungerer også: forenklede og tradisjonelle tegn som 说明书 og 說明書 kommer fra Resource Han Rounded, i flere filer som hentes på samme måte, bare de som teksten trenger. Egne skrifttyper kommer i tillegg, se [Egne skrifttyper](#your-own-fonts) nedenfor. Skal hver ny tekst begynne i en annen skrifttype, også en egen, velger du den på en tekst og klikker på {{ui:inspector.saveDefaults}}.
Hvis den valgte skriften mangler et tegn og tegner et spørsmålstegn i stedet, viser en merknad under {{ui:prop.font}} hvilke tegn som mangler.
- **{{ui:nameTag.letterSize}}:** Hvor store bokstavene er på utskriftsplaten, i X og Y, sett ovenfra; målt fra bunnen til toppen av en stor bokstav. Størrelsen står også ved den valgte teksten: klikk på den der for å skrive inn en annen. Glidebryteren går opp til 60 mm; større bokstaver opptil 400 mm kan skrives inn.
- **{{ui:prop.height}}:** Hvor tykke bokstavene er, i Z: så langt stikker de ut fra overflaten.
- **{{ui:prop.bevel}}:** Runder av bokstavkantene slik at de ser mykere ut. Med {{ui:prop.segments}} bestemmer du hvor mange trinn det skal gjøres i.
- **{{ui:nameTag.letterEdge}}:** runder av eller faser den øverste kanten på bokstavene, som på et navneskilt: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med innstillingen {{ui:nameTag.letterEdgeSize}} (0,4 mm i utgangspunktet, høyst like høy som teksten og opptil 5 mm). Den går lenger enn {{ui:prop.bevel}}, men bare så langt som strekene er brede: der en strek er tynnere enn det dobbelte av størrelsen, slutter kanten i en smalere topp. Undersiden forblir flat, slik at enkeltbokstaver kan limes på etterpå. I en STEP-fil består en slik kant av små plane flater. Så lenge en kant er valgt, tar den plassen til {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** vises så snart en kant er valgt: {{ui:prop.textEdgeSide.top}} (standard, med flat underside som ovenfor), {{ui:prop.textEdgeSide.bottom}} eller {{ui:prop.textEdgeSide.both}}. Bunnalternativet er for en tekst du bruker som hull for å skjære innfelte bokstaver ut av et annet legeme: en kant med {{ui:nameTag.edge.chamfer}} som er like stor som kuttet er dypt, gir hver bokstav et V-formet spor som skrives ut uten broer selv på en sidevegg. Der en strek er tynnere enn det dobbelte av størrelsen, blir kuttet rett og slett grunnere, som med et V-formet fresestål; på en massiv tekst som står på utskriftsplaten, ville en slik strek starte i luften, og feltet sier fra om det. Med {{ui:prop.textEdgeSide.both}} er hver kant høyst halvparten av tekstens høyde (fortsatt opptil 5 mm). En avrunding nederst henger ut over ved utskriftsplaten, så valget {{ui:nameTag.edge.chamfer}} skrives ut penere der. Lagene på et navneskilt beholder kanten sin øverst.
- **Lengde:** En tekst kan ha opptil 250 tegn. Bokstavene beholder størrelsen sin, og linjen blir så lang som den trenger å være; for å gjøre den kortere gjør du bokstavene mindre. Innstillingen {{ui:nameTag.letterEdge}} fungerer på tekst med opptil 40 tegn, fordi det ville tatt minutter å bygge på lengre tekst.
- **Størrelse:** Du stiller inn lengden og bredden på linjen som med enhver annen form. Dra i håndtakene eller skriv inn målene.
- **{{ui:prop.textSpacing}}:** Mellomrommet mellom bokstavene i tillegg til det skrifttypen har selv, i prosent av bokstavstørrelsen: 0 beholder avstanden slik skrifttypen laget den, over 0 står bokstavene lenger fra hverandre, under 0 (ned til -50) tettere, noe en egen skrifttype ofte trenger. Bokstavene beholder størrelsen sin, og boksen følger linjen, både på rett og buet tekst. Avstanden brukes ikke på arabisk og hebraisk, der bokstavene binder seg sammen.
- **{{ui:prop.textStretch}}:** Slått av i starten: bokstavene beholder proporsjonene sine og sitter midt i rammen, slik at en ramme som trekkes bredere eller dypere enn ordet trenger, forblir større enn bokstavene. Slår du den på, strekkes bokstavene så de fyller hele rammen i begge retninger: en stor bokstav kan gjøres lavere eller smalere, som i Tinkercad. Dette gjelder for rett tekst; buet tekst har sin egen bokstavstørrelse.
- **{{ui:prop.textKerning}}:** Flytter bokstavpar som gir for mye luft mellom seg, som AY, AV, LT eller To, nærmere hverandre, målt ut fra formen på bokstavene, i alle skrifttyper, også dine egne. Nye tekster starter med dette slått på; tekster laget før funksjonen fantes har det slått av, slik at ingenting flytter seg i et lagret design. Bokstavene beholder størrelsen sin, og boksen følger med. Det fungerer på rett og buet tekst, men ikke på loddrett tekst, arabisk, hebraisk, japansk, kinesisk eller koreansk.
- **{{ui:prop.textVertical}}:** Stabler bokstavene ovenfra og ned, hver midt i én loddrett linje, til et skilt på en dørkarm eller et navn nedover en penn. Boksen snur seg stående, og bokstavene beholder størrelsen sin; innstillingen {{ui:prop.textSpacing}} angir mellomrommet mellom dem. På buet tekst danner bokstavene en kolonne langs venstre side av sirkelen, der hver bokstav står oppreist; innstillingen {{ui:prop.textInwardColumn}} legger kolonnen på høyre side.

![Innstillingene for en tekst: selve teksten, skrifttypen, bokstavstørrelse og høyde, med flere felt nedenfor.](shot:text-settings)

Tekst er til å begynne med ett enkelt legeme. Hvis du vil behandle bokstavene hver for seg, klikker du på {{ui:inspector.separateParts}}. Da blir hver bokstav en egen form.

**Enkeltbokstaver på én linje:** {{ui:nameTag.letterSize}} er høyden på en stor bokstav, mens målene på arbeidsflaten gjelder rammen rundt bokstavene. Med samme bokstavstørrelse har en «a» derfor lavere ramme enn en «b» eller en «g». Skal bokstaver som er hver sin tekst, passe sammen, velger du alle og stiller inn {{ui:nameTag.letterSize}} i panelet til høyre i stedet for å gi rammene samme mål. {{ui:inspector.alignBaseline}} i samme panel setter deretter de valgte tekstene på én skrivelinje, og halen på en «g» henger under den. En låst tekst blir stående, ellers den som ble valgt først. Ta én rad om gangen.

**Flere linjer:** En tekst rommer én linje. For et skilt eller en plate med flere linjer åpner du kortet {{ui:textBlock.title}} under innstillingene: skriv inn linjene under {{ui:textBlock.lines}}, velg {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} eller {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} og {{ui:textBlock.step}} – ved 80 % blir hver linje en femdel mindre enn den over. Knappen gjør hver linje til en egen tekst under den over, i denne tekstens skrifttype, høyde og fyll; den første tar plassen til denne teksten. Etterpå kan hver linje få sin egen størrelse, skrifttype eller farge. Raskere: [[Alt]]+[[Enter]] i feltet {{ui:prop.text}} åpner kortet med en ny linje der markøren står. Én enkelt linje i kortet endrer selve teksten med {{ui:textBlock.changeText}}.

Kantene på teksten kan også fases eller avrundes, både rette og buede, se [Bryte kanter og hule ut legemer](chapter:edges-and-hollowing). Bruk små mål som 0,2 til 0,5 mm, fordi strekene i bokstavene er smale.

## Egne skrifttyper

Listen under {{ui:prop.font}} tegner hver skrifttype med sine egne bokstaver, med ordene i teksten din, slik at du ser hvordan de vil se ut før du velger. I vinduet nedenfor viser skrifttypene navnene sine i sine egne bokstaver. Piltastene og [[Enter]] fungerer i listen, og en bokstav hopper til neste skrifttype som begynner med den.

I tillegg til de åtte innebygde skrifttypene kan du bruke hvilken som helst egen skrifttype: en skriftfil fra datamaskinen eller, i Chrome og Edge, en skrifttype som er installert på datamaskinen. Velg {{ui:font.manage}} nederst i {{ui:prop.font}}. Vinduet {{ui:font.title}} åpnes.

- **{{ui:font.addFile}}** tar imot en TrueType-fil (`.ttf`), en OpenType-fil (`.otf`) eller en WOFF-fil (`.woff`). Du kan også bare dra filen inn i vinduet.
- **I Windows** ligger de installerte skrifttypene i Skrifter-mappen (`C:\Windows\Fonts`). Nettleserens fildialog skjuler den. Åpne den i Utforsker i stedet og dra skrifttypen inn i vinduet {{ui:font.title}}. Skrifttyper som bare er installert for deg, ligger i `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, som fildialogen også viser. På Mac ligger skrifttyper i `/Library/Fonts` og `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** lister opp skrifttypene som er installert på datamaskinen. Første gang spør nettleseren om layerling får lese dem. Søkefeltet finner raskt en skrifttype, og et klikk velger den.

Hvis en tekst er valgt, får den den nye skrifttypen med en gang. Ellers dukker skrifttypen opp under {{ui:prop.font}} i gruppen {{ui:font.customGroup}}, og med knappen {{ui:font.use}} i vinduet legger du den på de valgte tekstene. Egne skrifttyper fungerer akkurat som de innebygde: tekst langs en sirkelbue, faser og avrundinger på kantene og STEP-eksport fungerer likt. Bokstaver som mangler i en skrifttype, hentes fra Sans.

### Arabisk og hebraisk

Arabisk, persisk, urdu og hebraisk skrives fra høyre mot venstre: den første bokstaven står til høyre, og i en blandet tekst som «Navn عربي» går bare det arabiske ordet baklengs, mens tallene står som vanlig. Arabiske bokstaver binder seg til naboene sine slik skriften krever, og lam-alef blir til en ligatur. Dette krever en skrifttype som har disse tegnene; de innebygde har dem ikke. Legg til en egen, som Arial, Tahoma eller Segoe UI i Windows, eller en gratis skrifttype som Noto Naskh Arabic, Noto Sans Arabic eller Amiri. Vokaltegn plasseres på bokstaven de hører til. Tekst langs en sirkelbue, omriss, silhuett, lag og navneskilt fungerer med dette som med all annen tekst.

### Hva som fungerer i hvilken nettleser

| Nettleser | Velge en skriftfil | Skrifttype fra datamaskinen |
| --- | --- | --- |
| Chrome og Edge på en datamaskin, også den installerte layerling-appen | ja | ja, etter at nettleseren spør |
| Firefox | ja | nei |
| Safari på Mac | ja | nei |
| Nettbrett og telefon | ja, fra enhetens filer | nei |

Nettsider får ikke uten videre lov til å lese installerte skrifttyper. Bare Chrome og Edge har en tillatelse til dette, og bare på sikre sider over `https`, slik som på layerling.com. Når layerling kjører over `http`, for eksempel på din egen server eller som en Docker-installasjon i hjemmenettverket ditt, mangler knappen {{ui:font.fromSystem}}; dra da skrifttypen over fra Utforsker i stedet. I de andre nettleserne velger du skriftfilen fra Skrifter-mappen, med samme resultat. Hvis du avslo spørsmålet i Chrome eller Edge, kan du tillate det igjen i nettstedsinnstillingene, bak hengelåsen til venstre for adressen.

layerling kan ikke lese WOFF2-filer (det finnes nesten alltid en TTF- eller OTF-utgave), skrifttypesamlinger (`.ttc`, flere skrifttyper i én fil) eller farge-emoji-skrifttyper. Fra svært store skrifttyper tar layerling med 8000 tegn, de vanlige i skrifttypens språk først: tegnene i GB2312 fra en skrifttype for forenklet kinesisk, tegnene i Big5 fra en for tradisjonell kinesisk, og kanji fra en japansk. En skrifttype laget for begge typer kinesisk følger språket i nettleseren. En variabel skrifttype leses i standardinnstillingen sin, vanligvis normal vekt.

Noen skrifttyper, særlig håndskrift- og variable skrifttyper, tegner en bokstav med streker som overlapper hverandre. layerling slår dem sammen til ett rent omriss når skrifttypen leses inn, slik at legemet forblir utskrivbart. Slike bokstaver består da av svært korte rette stykker i stedet for kurver; det synes ikke.

### Hvor skrifttypene lagres

En egen skrifttype blir lagret **i denne nettleseren på denne datamaskinen**. En annen nettleser eller en annen datamaskin kjenner den ikke før du legger den til der også. Sletter du nettleserens nettstedsdata, slettes skrifttypene også. I vinduet {{ui:font.title}} fjerner søppelbøtten en skrifttype fra nettleseren. Designene dine mister ingenting av den grunn, slik neste avsnitt viser.

### Dele design videre med en egen skrifttype

Et design **lagrer ikke skriftfilen**, bare omrissene av A til Z og a til z, som bokstavene måles og fordeles etter, og av de andre tegnene som tekstene bruker, inkludert de fra tidligere trinn i historikken. Hvis en tekst sier «Café 2», følger de latinske bokstavene, é og 2 med. Det gjelder for alle måter et design lagres på: i nettleseren, på din egen server, som en `.lyl`-fil og i {{ui:myShapes.title}}.

Derfor:

- **Designet åpnes riktig overalt**, også på en datamaskin uten skrifttypen. Tekstene ser like ut og kan flyttes, roteres, skaleres og avrundes.
- **Nye bokstaver trenger skrifttypen.** Hvis noen uten skrifttypen skriver inn en bokstav som designet ikke tok med seg, tegner layerling den fra Sans. Under {{ui:prop.font}} er skrifttypen da merket {{ui:font.fromDesign}}. Legger du til skriftfilen, kommer alle bokstavene tilbake.
- **Eksporter inneholder bare geometri.** STL, 3MF, OBJ, STEP og SVG inneholder legemer og omriss, ingen skrifttype.
- **Eldre layerling-versjoner** kjenner ikke til egne skrifttyper ennå og tegner slike tekster i Multilanguage.

**Lisenser:** Skrifttyper er beskyttet av opphavsrett, og lisensen deres sier hva du har lov til å gjøre med dem. De innebygde bokstavomrissene er det samme som PDF-filer tar med fra en skrifttype, og de fleste lisenser tillater det. Et design tar alltid med A til Z og a til z, mens en PDF som regel bare beholder bokstavene som er brukt. Enkelte kommersielle skrifttyper forbyr likevel å gi videre selv enkeltbokstaver. Før du sender videre eller publiserer et design med en egen skrifttype, bør du sjekke lisensen til skrifttypen. Gratis skrifttyper som de fra Google Fonts (som regel under SIL Open Font License) kan deles videre uten bekymring. For en utskrevet del eller en eksportert STL spiller det ingen rolle: de inneholder ikke noen skrifttype lenger, bare geometri.

## Opphøyd eller gravert

- **Opphøyd:** Plasser teksten på overflaten og grupper den med legemet. Den vokser ut som et relieff.
- **Gravert:** Bytt teksten til {{ui:inspector.hole}}, la den gå litt inn i overflaten og grupper den med legemet. Da blir bokstavene gravert inn.

For skrift på en sideflate legger du først arbeidsplanet på den flaten, se [Visning og arbeidsplan](chapter:view-and-workplane).

## Sjablonger: broer for midten av bokstaver

Skjærer du gjennom en plate, mister bokstaver som O, A og B midten sin: den ligger løst inni bokstaven og faller ut. Verktøyet {{ui:stencilBridges.title}} holder den fast til platen med små broer, som på en sjablong.

![En sjablong: små broer holder midten av B, O og A på plass.](shot:stencil)

1. Bytt teksten til {{ui:inspector.hole}}, la den gå tvers gjennom platen og merk begge, gruppert eller ikke.
2. Klikk på {{ui:stencilBridges.title}} i gruppen {{ui:editor.section.splitShape}} i verktøybåndet, høyreklikk på utvalget, eller finn verktøyet med [[Ctrl]]+[[K]]. Broene vises i oransje der de kommer til å ligge.
3. Still inn {{ui:stencilBridges.width}} og {{ui:stencilBridges.count}}. Innstillingen {{ui:stencilBridges.height}} starter på platens tykkelse; lavere broer sitter i flukt med bunnen, i midten eller i flukt med toppen av platen, slik {{ui:stencilBridges.position}} angir. På en spraysjablong gir broer øverst plass under seg for malingen.
4. Knappen {{ui:stencilBridges.apply}} grupperer broene med platen.

Hver bro er en vanlig boks: åpne gruppen for å flytte en, slette en eller legge til en egen. Hvis du endrer teksten senere, merker du gruppen og klikker på {{ui:stencilBridges.title}} igjen; nye broer tar plassen til de gamle. En tekst som bare er gravert og ikke går gjennom, får ingen broer, siden ingenting faller ut der. For laser eller skjæreplotter legger DXF- og SVG-eksporten til de samme broene, se [Filer, lagring og deling](chapter:files-and-saving).

## Omriss, silhuett og bredere

En tekst trenger ikke å bygges som fylte bokstaver. Innstillingen {{ui:prop.textFill}} i egenskapene gir de samme valgene som i Tinkercad:

- **{{ui:prop.textFill.filled}}:** bokstavene som de er.
- **{{ui:prop.textFill.outline}}:** en linje langs omrisset av bokstavene, halvparten innenfor og halvparten utenfor.
- **{{ui:prop.textFill.outer}}:** en linje rundt utsiden av bokstavene.
- **{{ui:prop.textFill.inner}}:** en linje på innsiden av bokstavene.
- **{{ui:prop.sketchFill.grow}}:** de fylte bokstavene, tykkere med linjebredden hele veien rundt; bokstaver som berører hverandre, vokser sammen til ett stykke.
- **{{ui:prop.sketchFill.shrink}}:** de fylte bokstavene, smalere med linjebredden hele veien rundt, for eksempel som klaring for et innlegg.

Når noe annet enn {{ui:prop.textFill.filled}} er valgt, dukker to innstillinger opp rett under listen: innstillingen {{ui:prop.sketchLineWidth}} bestemmer hvor tykk linjen er, eller hvor mye bredere eller smalere bokstavene blir, og {{ui:sketch.strokeJoin}} hvordan den går rundt hjørnene ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} eller {{ui:sketch.strokeJoin.miter}}). Under dem utelater {{ui:prop.sketchSilhouette}} hullene i O, A og e.

Med ytterlinje, midtstilt linje eller {{ui:prop.sketchFill.grow}} vokser boksen rundt teksten, mens bokstavene beholder størrelsen sin. Hvis {{ui:prop.sketchFill.shrink}} ikke lar noe bli igjen av bokstavene, viser en advarsel under {{ui:prop.textFill}} dette; en tom tekst skjærer ingenting og utelates fra eksport. Innstillingene {{ui:prop.bevel}} og {{ui:prop.segments}} finnes bare for fylte bokstaver.

## Lag og navneskilt

Et navneskilt for flerfargeutskrift er en tekst i lag: bokstavene øverst, under dem den samme teksten litt bredere i en annen farge, og nederst en plate uten hull i en tredje farge. layerling lager det med ett klikk:

- **Et nytt navneskilt:** velg {{ui:shape.nameTag}} i formbiblioteket og plasser det. Det står «Navn» med hvite bokstaver på en rød kant og en mørk plate.
- **Fra en tekst:** merk teksten og klikk på {{ui:nameTag.makeLayers}} øverst i innstillingene.

Alle innstillingene for skiltet finnes i kortet {{ui:nameTag.title}} øverst i innstillingene:

- **{{ui:prop.text}}** og **{{ui:prop.font}}**, også dine egne skrifttyper. Skiltet vokser med ordene.
- **{{ui:nameTag.letterSize}}:** hvor høye de store bokstavene er, i mm. Alle lag følger med og holder seg på linje. Glidebryteren går opp til 60 mm; større bokstaver opptil 400 mm kan skrives inn.
- **{{ui:iconTag.iconWidth}}:** hvor bredt det ferdige skiltet er på sitt bredeste punkt, uten nøkkelringøret, i mm. Bokstavene blir større eller mindre for å passe; ekstra bredde på et lag lar bokstavene være som de er. Buet, strukket og loddrett tekst har ikke dette feltet. En linje lenger ned på kortet viser {{ui:iconTag.finishedSize}}, med øret.
- **{{ui:nameTag.logo}}:** en firma- eller klubblogo ved siden av bokstavene, for eksempel til et navneskilt. Klikk {{ui:nameTag.logoAdd}} og velg en SVG-, PNG- eller JPG-fil; et bilde spores som for ikonskiltet. {{ui:nameTag.logoPlace}} setter det {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} eller {{ui:nameTag.logoPlace.top}} bokstavene, {{ui:nameTag.logoSize}} setter dens lengste side i mm. Logoen skrives ut i én farge, har sin egen rad under bokstavene i {{ui:nameTag.layers}} og er like høy som dem; lagene under går rundt bokstaver og logo samlet, og den ferdige bredden regner med logoen. Bare rett tekst, ikke stående eller bøyd.
- **{{ui:prop.textVertical}}:** stiller skiltet oppreist med bokstavene under hverandre, med alle lagene på plass.
- **{{ui:nameTag.twoLines}}:** deler navnet ved det første mellomrommet og setter ordene under hverandre, hver linje sentrert. Bokstavene beholder størrelsen; et navn på ett ord blir stående på én linje. Ikke for stående eller buet tekst.
- **{{ui:nameTag.plate}}:** gjør hvert lag under bokstavene til et rektangel rundt hele teksten og logoen i stedet for å følge omrisset av bokstavene. Et lags ekstra bredde bestemmer marginen og runder hjørnene. Bare rett tekst.
- **{{ui:nameTag.cable}}:** en kanal på undersiden, så skiltet kan trykkes på en kabel (USB, nettverk) og sitte som kabelmerke (Discussion #2887). {{ui:nameTag.cableDiameter}} er kabelens, målt med skyvelære; printerens klaring legges til. {{ui:nameTag.cableGrip}} er hvor mye smalere enn kabelen åpningen i undersiden er: mer holder hardere, men er tyngre å trykke på. Kanalen går i hele lengden under midten av bokstavene, med en 45°-spiss øverst, så skiltet printes med bokstavene opp uten støtte; det nederste laget blir så tykt som kanalen trenger, og linjen under diameteren sier tykkelsen og bredden på åpningen. Bare rett tekst, og ikke sammen med tekst på baksiden.
- **{{ui:nameTag.layers}}:** én rad per lag, ovenfra og ned. Hver rad har fargen (klikk på den fargede ruten), hvor mye bredere laget er enn bokstavene, høyden og valget {{ui:nameTag.noHoles}}, som fyller hullene i bokstaver som O og A. Innstillingen {{ui:nameTag.corners}} bestemmer hvordan et bredere lag går rundt hjørnene på bokstavene: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} eller {{ui:nameTag.corner.miter}}. Den øverste raden er selve bokstavene. **+** legger til et lag nederst, **–** fjerner det nederste laget. Et skilt har to til seks lag. Den fargede ruten åpner grunnfargene under raden sin; knappen {{ui:inspector.custom}} der er nettleserens egen fargevelger.
- **{{ui:nameTag.keyring}}:** gir det nederste laget et rett øre med rund ende og et hull til nøkkelring; øret vokser med hullet. Et 3 mm hull, som er standard, gir et 6,5 mm bredt øre som stikker ut 6,75 mm, med kanten av hullet 2 mm fra kanten på det nederste laget. Velg {{ui:nameTag.keyringDiameter}} og {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} eller {{ui:nameTag.side.top}}. Valget {{ui:nameTag.side.free}} tar hullet av skiltet og legger et eget {{ui:nameTag.keyringTab}} ved siden av det, i fargen og høyden til det nederste laget: en helt vanlig form som du flytter og roterer med håndtakene dit skiltet trenger det. Når det sitter på plass, gjør knappen {{ui:nameTag.keyringTabFix}} i egenskapene det til en del av det nærmeste skiltet akkurat der det ligger: hullet går gjennom alle lagene det når, øret slutter seg til det nederste laget, og begge holder seg til det hjørnet av bokstavene når ordene eller størrelsen endres. Valget {{ui:nameTag.side.free}} tar øret ut igjen der det satt, så du kan flytte det på nytt. Hullet går gjennom alle lagene det berører, og øret følger med når du endrer ordene, bokstavstørrelsen eller skrifttypen. Innstillingen {{ui:nameTag.keyringAlong}} flytter øret opp eller ned langs siden sin (langs toppen: mot venstre eller høyre), helt til der det ville forlatt siden; 0 er midten. Bruk den når midten av siden møter et mellomrom, som ved siden av en J, og flytt øret til den delen av bokstaven som stikker ut. {{ui:nameTag.keyring2}} legger til en ekstra flik med hull på en annen side for å henge skiltet i begge ender; den starter på motsatt side og har sin egen {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} og {{ui:nameTag.keyringAlong}}. De to flikene kan også ligge på samme side, for eksempel oppe: velg samme {{ui:nameTag.keyringSide}} for det andre hullet, så flytter den første fliken seg til begynnelsen av siden og den andre til slutten, og skiltet henger rett; glidebryterne {{ui:nameTag.keyringAlong}} stopper da der de to flikene ville ha rørt hverandre.
- **{{ui:nameTag.letterEdge}}:** runder av eller faser den øverste kanten av bokstavene på det øverste laget, slik et utskrevet skilt avsluttes: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} eller {{ui:nameTag.edge.chamfer}}, med innstillingen {{ui:nameTag.letterEdgeSize}} (0,4 mm i starten, høyst like høy som laget og opptil 5 mm). Det fungerer for alle skrifttyper, på tekst opptil 40 tegn. Kanten er en del av bokstavenes nett, så det vanlige kantverktøyet tar en slik tekst som et nett, noe som blir tungt for så fin skrift; velg heller kanten her. I en STEP-fil består den av små plane flater.
- **{{ui:nameTag.flush}}:** senker bokstavene og kanten ned i det nederste laget, slik at alle farger ender i én plan flate; skriv ut skiltet med forsiden ned på utskriftsplaten. Det nederste laget er bæreren: høyden på det er tykkelsen på hele skiltet. Innstillingen {{ui:nameTag.flushDepth}} bestemmer hvor dypt lagene over går ned, alle til sammen – 0,8 mm i starten, som er nok for de fleste typer PLA; et mer gjennomskinnelig filament (PETG, enkelte hvite farger) trenger mer, så skriv ut en test. Så lenge dette er slått på, er høydene på de øvre lagene grået ut.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** bryteren øverst på kortet. Valget {{ui:tagBack.back}} legger tekst på undersiden, for eksempel et telefonnummer eller en e-postadresse til et mistet nøkkelknippe: Enter starter en ny linje, linjene midtstilles, og {{ui:tagBack.size}}, {{ui:tagBack.depth}} og {{ui:tagBack.fill}} bestemmer hvordan det ser ut. Bokstavene senkes inn i det nederste laget, speilvendt slik at de leses riktig vei når du snur skiltet sideveis, og når du velger {{ui:tagBack.back}}, vises skiltet snudd på stedet sitt, mens utskriftsplaten og visningen forblir som de er. Med {{ui:tagBack.fill}} fyller en egen del i den fargen bokstavene i flukt med undersiden; i en 3MF blir det en egen del med sin egen farge. Én enkelt linje blir værende nøyaktig i midten; to eller flere linjer som ikke får plass der, flyttes opp eller ned. Hvis det fortsatt ikke får plass, gjøres bokstavene mindre, ned til 2,5 mm, og kortet viser hvilken høyde de fikk; {{ui:tagBack.size}} er da makshøyden. Bare det som ikke får plass selv ved 2,5 mm, kuttes av 1 mm innenfor kanten, og kortet sier fra om det. Under {{ui:tagBack.font}} kan baksiden ha en egen skrifttype; baksiden på et navneskilt bruker skiltets skrifttype hvis du ikke velger en annen ({{ui:tagBack.fontSame}} er førstevalget). En enkel skrifttype på baksiden hjelper når en håndskrift-skrifttype gjør en e-postadresse for bred. Buet tekst har ingen bakside.

![Et navneskilt med navnet på to linjer på en rektangulær plate, og innstillingene for kortet Navneskilt ved siden av.](shot:name-tag-plate)

![Et navneskilt snudd rundt: kortets Bakside med et telefonnummer og en e-postadresse, og teksten senket inn i undersiden.](shot:name-tag-back)

![Et navneskilt snudd rundt: kanalen for kabelen går langs hele undersiden; bryteren Kabelkanal og kabelens diameter står på kortet til høyre.](shot:name-tag-cable)

Hver endring vises med en gang. Skiltet er en bunt: det flytter seg som én enhet, og hvert lag forblir et eget legeme i sin egen farge, slik sliceren trenger dem for flerfargeutskrift. For å avrunde eller fase kantene på ett lag klikker du på {{ui:group.editBundle}} og velger laget, se [Bryte kanter og hule ut legemer](chapter:edges-and-hollowing).

### Mange navneskilt på én gang

Skriv inn navnene i feltet {{ui:textLayers.names}}, ett per linje, opptil hundre. Knappen nedenfor viser hvor mange skilt den vil lage, for eksempel «Lag 12 navneskilt». Hvert skilt får de samme lagene, bokstavstørrelsen og nøkkelringhullet og blir et eget objekt; de legges ut i rader nedenfor det første, med 5 mm avstand. En vanlig tekst har også navnelisten, lenger ned i innstillingene.

## Ikonskilt

Et ikonskilt er det samme skiltet, bare med et SVG-ikon i stedet for bokstaver: et hjerte, en sky eller en klubblogo. Ikonet øverst, under det samme omriss litt bredere i en annen farge, og nederst en plate uten hull.

![Et ikonskilt: et hjerte øverst, en bredere kant i en annen farge og platen med hull til nøkkelring.](shot:icon-tag)

- **Et nytt ikonskilt:** velg {{ui:shape.iconTag}} i formbiblioteket. Et lite vindu åpnes: klikk på {{ui:iconTag.browse}}, velg en SVG-, PNG- eller JPG-fil, kontroller bildet, skriv inn {{ui:iconTag.width}} for skiltet (på det bredeste punktet, uten nøkkelringøret: ikonet beregnes ut fra den) og klikk på {{ui:iconTag.ok}}. Skiltet står midt på utskriftsplaten, i de samme lagene som et nytt navneskilt.
- **Fra et skisselegeme:** en importert SVG, eller en skisse du har tegnet, har knappen {{ui:nameTag.makeLayers}} øverst i innstillingene.

Kortet {{ui:iconTag.title}} øverst i innstillingene inneholder:

- **{{ui:iconTag.replace}}:** legger ikonet fra en annen fil (SVG, PNG eller JPG) på skiltet; lagene og bredden forblir som de er.
- **{{ui:iconTag.iconWidth}}:** hvor bredt det ferdige skiltet er på sitt bredeste punkt, uten nøkkelringøret, i mm. Ikonet og lagene over det nederste følger med og holder seg på linje; et bredere lag gjør ikonet mindre, ikke skiltet bredere.
- **{{ui:nameTag.layers}}:** radene som på et navneskilt – farge, hvor mye bredere, {{ui:nameTag.corners}}, høyde og {{ui:nameTag.noHoles}}, **+** og **–**, fra to til seks lag. Den øverste raden er selve ikonet.
- **{{ui:nameTag.flush}}** og **{{ui:nameTag.flushDepth}}:** som på et navneskilt: ikonet og kanten senkes ned i det nederste laget, og alle farger ender i én plan flate.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** som på et navneskilt: tekst på undersiden, for eksempel et telefonnummer.
- **{{ui:nameTag.keyring}}:** som på et navneskilt: et hull til nøkkelring gjennom alle lag, med et øre med rund ende på det nederste laget, utenfor ikonet. {{ui:nameTag.keyringDiameter}} og {{ui:nameTag.keyringSide}} bestemmer størrelsen og hvor det sitter; {{ui:nameTag.side.free}} gir et eget øre, som på et navneskilt. Øret lages etter omrisset til ikonet, så på et svært taggete ikon bør du sjekke hvor det møter platen. Innstillingen {{ui:nameTag.keyringAlong}} flytter øret langs siden sin, som på navneskiltet.
- **{{ui:iconTag.count}}:** hvor mange skilt du vil ha, fra 1 til 100. Knappen {{ui:iconTag.fill}} regner det ut fra utskriftsplaten til skriveren som er valgt i innstillingene – for små logoer en helt full utskriftsplate. Knappen nedenfor lager dem med 5 mm avstand, lagt ut midt på utskriftsplaten; det første er selve skiltet.

SVG-filen må ha lukkede omriss; en tegning med bare åpne streker kan ikke bli et skilt. Et skisselegeme som har en linje som fyll, beholder den: arealet til den linjen blir ikonet.

**Et bilde (PNG eller JPG)** spores opp til et omriss, og forhåndsvisningen viser omrisset. Under {{ui:iconTag.part}} velger du om {{ui:iconTag.part.dark}} eller {{ui:iconTag.part.light}} blir ikonet; i starten er det den delen som ikke er bakgrunnen. Med gjennomsiktig bakgrunn finnes et tredje valg, {{ui:iconTag.part.whole}}: alt som ikke er gjennomsiktig, uansett farge, som én massiv form uten linjene inni. Er ingenting i bildet gjennomsiktig, er valget grått. Gjennomsiktige piksler tilhører aldri ikonet. En SVG som ikke inneholder annet enn ett enkelt bilde, slik Inkscape lagrer et importert rasterbilde, spores på samme måte. Omrisset følger pikslene, så et lite bilde gir en ujevn kant: bilder på noen hundre piksler eller mer fungerer best. Knappen {{ui:iconTag.replace}} åpner det samme vinduet med bildet, så du velger delen der også; en tegnet SVG kommer på skiltet med en gang.

## QR-koder

En QR-kode gjør om en tekst eller en nettadresse til et mønster som et mobilkamera kan lese: en lenke til butikken din på et skilt, wifi-navnet på en glassbrikke eller et telefonnummer på en nøkkelbrikke.

Velg {{ui:shape.qrCode}} i formbiblioteket. Et vindu åpnes; markøren står allerede i tekstfeltet:

- **{{ui:qrCode.text}}:** hva koden skal inneholde. Enter lager koden, Shift+Enter starter en ny linje. Under feltet ser du hvor mye av plassen som er brukt; æ, ø, å og andre spesialtegn tar to byte. Når teksten er for lang, sier feltet fra om det.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q eller H. Et høyere nivå kan fortsatt leses når deler av koden er skitten eller oppripet (L omtrent 7 %, M 15 %, Q 25 %, H 30 %), men trenger flere moduler for den samme teksten, så hver modul blir mindre. M er valgt som standard.
- **{{ui:qrCode.style}}:** alternativet {{ui:qrCode.style.code}} lager bare koden alene, 4 mm høy. {{ui:qrCode.style.raised}} setter den 1 mm høyt på en hvit plate på 3 mm tykkelse, som en bunt i to farger, slik at en flerfargeutskrift skriver ut koden mørk og platen lys. {{ui:qrCode.style.engraved}} skjærer koden 1 mm dypt ned i platen.
- **{{ui:qrCode.sizeBy}}:** skriv inn {{ui:qrCode.sizeBy.width}} for hele koden (40 mm i starten) eller størrelsen på én modul; det andre tallet vises nedenfor. Moduler under 0,8 mm får en advarsel. Det er en tommelfingerregel for en 0,4 mm dyse, ikke en garanti: skriver, materiale, farger og telefonen spiller alle inn.
- **{{ui:qrCode.quietZone}}:** skannere trenger en tom kant på fire moduler rundt koden. På en plate er kanten en del av platen; slå den bare av hvis platen sitter på en større lys flate. Koden alene har ingen egen kant: la plassen rundt den være fri.
- **Høyder:** høyden på koden, eller på en plate enten kodehøyden eller graveringsdybden, og platetykkelsen.

![Vinduet QR-kode: adressen som er skrevet inn, den ferdige koden under og nivået for feilretting.](shot:qr-code)

For en Wi-Fi-kode som lar gjester koble seg til nettet med en skanning, skriver du nettet i {{ui:qrCode.text}} slik: `WIFI:T:WPA;S:name;P:password;;`, med nettets navn etter S: og passordet etter P:. WPA dekker også WPA2 og WPA3; for et åpent nett skriver du `T:nopass` og utelater P:-delen. Inneholder navnet eller passordet `\`, `;`, `,`, `:` eller `"`, setter du en omvendt skråstrek foran tegnet.

Forhåndsvisningen viser koden slik den vil bli bygget. Knappen {{ui:qrCode.ok}} setter den midt på utskriftsplaten.

Koden er et legeme som ethvert annet: flytt den, roter den, skaler den (behold samme bredde og dybde, ellers blir koden strukket), grupper den, eller gjør den til et hull og grupper den inn i en egen del for å gravere den der. Skalering skalerer hele koden; hver modul forblir kvadratisk.

Kortet {{ui:qrCode.title}} øverst i innstillingene inneholder teksten. Endre den og klikk på {{ui:qrCode.regenerate}}: koden bygges på nytt der den står og med den bredden den har nå. Feilkorrigering, frisone og utførelse forblir som valgt; for andre valg lager du en ny kode fra biblioteket.

Skann koden med mobilen før du skriver den ut, og én gang til etter utskrift. Mørkt på lyst leses best; en lys kode på en mørk plate leses ikke av alle telefoner.

## Lysbokstaver

{{ui:shape.lightLetters}} lager delene til et lysskilt: navnet på en butikk, OPEN til kafeen, navnet til et barn over sengen. Hver bokstav blir et kabinett, hult inni med plass til en LED-stripe, og et lyst deksel som settes på forsiden.

Velg {{ui:shape.lightLetters}} i formbiblioteket, skriv inn ordene dine under {{ui:lightLetters.text}} og velg en skrifttype. Egne skrifttyper fungerer også, og Enter starter en ny linje. Bildet viser skiltet tent: prikkene er LED-ene, gjennom åpningene mellom bokstavene går kabelen, og streker som er for smale for stripen din, blir røde. En merknad under bildet nevner disse bokstavene og sier fra hvilken bokstavhøyde stripen får plass overalt.

![Vinduet for lysbokstaver: ordet er skrevet inn, og bildet viser skiltet tent med veien til LED-stripen.](shot:light-letters)

I stedet for en tekst kan du bruke et {{ui:lightLetters.source.outline}}: velg først et flatt legeme, for eksempel et hjerte, en skisse eller en importert logo, og klikk på {{ui:lightLetters.useSelection}}, eller velg en SVG-fil.

- **{{ui:lightLetters.depth}}:** LED-ene synes som enkeltprikker når de sitter for nær dekselet. Som tommelfingerregel bør dekselet være minst like langt fra LED-ene som de er fra hverandre: omtrent 17 mm ved 60 LED-er per meter, 8 mm ved 120. COB-striper har ingen synlige prikker og kan sitte nærmere. Merknaden under bildet regner det ut for skiltet ditt.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, slik at kanten også lyser, eller i flukt {{ui:lightLetters.cover.in}} med en mørk kant. Skriv det ut i hvitt eller gjennomskinnelig filament, 1 til 2 mm tykt. {{ui:lightLetters.cover.fused}} er for skrivere med flere farger: deksel og vegg blir én del, og bakplaten med stripen trykkes inn bakfra.
- **{{ui:lightLetters.clearance}}** og **{{ui:lightLetters.grip}}:** plassen tar utgangspunkt i spillerommet til skriveren din når du har målt det med [pasningstesten](chapter:printing). Små ribber på dekselet holder det uten lim. Skriv ut én bokstav først: sitter dekselet for stramt, gir du det mer plass; sitter det løst, gir du det mer klemming.
- **{{ui:lightLetters.section.strip}}:** velg bredden på stripen; de fleste er 8 eller 10 mm brede. Når den ligger flatt, lyser den rett på dekselet, men en vanlig stripe lar seg ikke bøye sidelengs, så klipp den ved merkene i svingene. {{ui:lightLetters.stripPlace.wall}} følger den hver kurve og får plass i tynnere bokstaver. Et spor eller lave lister kan vise hvor den skal ligge. I en bred form som et hjerte går den i flere rader.
- **{{ui:lightLetters.section.mounting}}:** et hull til kabelen i den første bokstaven eller i alle, åpninger fra bokstav til bokstav og skruehull eller nøkkelhull i bakplaten. Under {{ui:lightLetters.base}} binder du bokstavene sammen med en skinne bak dem, med en plate som følger konturen deres, eller med et rektangel; uten dette er hver bokstav et eget legeme, og det passer for skilt som er større enn utskriftsplaten.
- **Egne plasseringer:** de blå punktene i bildet er kabelhullet og festehullene. Dra et dit du vil ha det, eller velg det og bruk piltastene. Et kabelhull som dras til en vegg, går ut gjennom den veggen, så kabelen også kan komme ut på siden eller nederst. {{ui:lightLetters.addCable}} og {{ui:lightLetters.addMount}} legger til ett, et dobbeltklikk fjerner ett, og {{ui:lightLetters.placesReset}} overlater plasseringen til programmet igjen.
- **{{ui:lightLetters.section.stand}}:** for et skilt som står på en hylle eller en disk. {{ui:lightLetters.stand.each}} lar deg stille opp bokstavene fritt, {{ui:lightLetters.stand.linked}} griper inn i hverandre på sidene med svalehaler, og {{ui:lightLetters.stand.whole}} bærer hele ordet. Bokstavene skyves inn bakfra på en svalehale med like mye plass som dekslene. Sokkelen er hul: kabelen går ned gjennom foten av bokstaven og ut gjennom et hakk i underkanten. Med {{ui:lightLetters.standScrews}} får den hull slik at den kan festes på et brett. Det lille bildet viser den ovenfra, og også der drar du i punktene.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} legger alle delene flatt, klare for sliceren. {{ui:lightLetters.layout.assembled}} viser det ferdige skiltet.

{{ui:lightLetters.ok}} bygger delene som eksakte CAD-legemer i én bunt. I en 3MF- eller STEP-fil er de egne legemer, kabinettene mørke og dekslene lyse. Skiltet beholder innstillingene sine: {{ui:lightLetters.edit}} i egenskapene åpner vinduet igjen og lager skiltet på nytt der det står.

Noen tips til byggingen: et mørkt eller svart kabinett holder lyset inne, og en hvit stripe under et hvitt deksel lyser sterkest. Legg inn stripen før du trykker på dekslene, og prøv den først. Bruk bare striper for lavvolt (5, 12 eller 24 V) med en strømforsyning som passer til dem, aldri nettspenning i et utskrevet kabinett. PLA blir mykt ved omtrent 55 °C; til sterke striper, et varmt butikkvindu eller utendørs er PETG eller ASA et bedre valg.

## Holder for LED-slange

{{ui:shape.tubeHolder}} åpner det samme vinduet for et skilt uten deksler: en åpen renne som en LED-slange trykkes ned i, den bøyelige av silikon som selges som neonflex. Under {{ui:lightLetters.form}} bytter du mellom de to, så hvert ord kan lages på begge måter.

Ta en flat figur, en SVG eller en tekst. En linje som ikke er lukket, går også: en SVG uten fyll eller en skisse der {{ui:sketch.strokeOn}} er slått på. {{ui:lightLetters.way}} avgjør om rennen følger kanten av formen eller midten av strekene.

- **{{ui:lightLetters.tubeSize}}** og **{{ui:lightLetters.proud}}:** en slange som er 12 mm høy og stikker 4 mm ut, sitter 8 mm nede i rennen.
- **{{ui:lightLetters.bend}}** og **{{ui:lightLetters.corners}}:** en slange som bøyes for trangt, får knekk og blir mørk der. Rennen rundes av for den, eller slangen kuttes i hjørnet. Der ikke noe av det hjelper, er bildet rødt, og merknaden under sier fra hvilken størrelse slangen får plass.
- **{{ui:lightLetters.endRoom}}** og **{{ui:lightLetters.cutStep}}:** vinduet lister opp stykkene du skal kutte, bokstav for bokstav. En slange har ingen grener: der streker møtes, går det ene stykket rett gjennom, og det andre slutter ved siden av.
- **{{ui:lightLetters.tubeClearance}}** og **{{ui:lightLetters.grip}}:** skriv ut et kort stykke først og prøv det med slangen din; det skiller noen tideler av en millimeter.

Hvert stykke trenger egne ledninger. De går ut gjennom hullene i endene og kobles sammen bak skiltet. Kjøp slangen først: beskrivelsen sier hvor stor den er, bøyeradien og hvor den kan kuttes.

## Tekst langs en sirkelbue

Skal skriften ikke løpe rett, men følge kanten på en mynt, et lokk eller en ring? Til det finnes innstillingen {{ui:prop.textCurved}}.

![Tekst følger en sirkel. Alle bokstaver står på én felles linje.](shot:curved-text)

Når du slår den på, går teksten langs sirkelen. Alle bokstavene står på den samme grunnlinjen, like jevnt som med vanlig tekst. Det finnes fem innstillinger:

- **{{ui:prop.textRadius}}** (5 til 5000 mm): Radiusen til sirkelen som grunnlinjen til bokstavene går på. Bokstavene blir der de er; bare bøyingen deres endres. Glidebryteren går til 500 mm; større verdier skrives inn i feltet.
- **{{ui:prop.textLetterWidth}}** (25 til 400 %): Hvor bred hver bokstav tegnes, i prosent av sin egen bredde. Under 100 blir bokstavene smalere, over 100 bredere; høyden forblir den samme, og buen de tar opp vokser eller krymper med dem. For eksempel til en høy, smal skrift på en mynt. På rett tekst gjør innstillingen {{ui:prop.textStretch}} dette med rammen.
- **{{ui:prop.textFullCircle}}:** Lukker sirkelen: bokstavene fordeles jevnt hele veien rundt, slik at mellomrommet mellom den siste bokstaven og den første er det samme som mellom de andre. For eksempel til en datoring («1 2 3 … 31»), en tallskive eller en skala. Hvis teksten har mellomrom, ligger det også et mellomrom i skjøten. Skjøten ligger rett overfor midten av teksten; roter teksten for å flytte den. Bokstavene beholder størrelsen sin, bare en tekst som er for lang for sirkelen blir mindre. Uten denne innstillingen tar en tekst høyst 84 % av sirkelen. Ikke for {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Flytter teksten fra oversiden av sirkelen til undersiden. Bokstavene peker da med toppen inn mot sentrum.
- **{{ui:prop.textFlipped}}:** Snur bare bokstavene slik at du kan lese dem fra den andre siden. Teksten blir stående på plassen sin på sirkelen.

Så lenge teksten er valgt, viser en tynn blå sirkel sirkelen som grunnlinjen går på, med et lite kryss i midten. Det hjelper å sentrere teksten på en rund gjenstand og finne en radius som passer. Den følger radiusen og er bare en hjelp for øyet, aldri en del av modellen.

**Boksen passer rundt bokstavene.** Størrelsen og midtpunktet dens er skriftens størrelse og midtpunkt, så målene, håndtakene, justering og kontrollen mot skriverens byggevolum gjelder det som skrives ut. En tekst som lukker sirkelen sin ({{ui:prop.textFullCircle}}), beholder sentrum av sirkelen som midtpunkt: sentrert mot en sylinder eller ring sitter den konsentrisk på den. Når du drar i et håndtak, vokser radius og bokstavstørrelse sammen, slik at skriften ikke blir forvridd. Buet tekst fra tidligere lagrede design åpnes med denne boksen; bokstavene forblir der de var. All annen buet tekst går rundt en skive eller ring med knappen {{ui:inspector.textCentreOnCircle}} i innstillingene: legg teksten på legemet, klikk på knappen, så flytter teksten seg slik at sirkelen dens er sentrert på det legemet.

> **Tips:** Øverst på sirkelen står bokstavene utenfor grunnlinjen; med {{ui:prop.textInward}} står de innenfor, med toppen mot sentrum. For at skriften skal få plass på en skive, bør radiusen pluss bokstavstørrelsen være mindre enn skivens radius.

## Tekst på din egen kurve

Skal teksten følge en bølge eller omrisset av en del i stedet for en sirkel? Slå på {{ui:prop.textPath}} i tekstens innstillinger. Teksten følger først en myk bølge. Klikk på {{ui:inspector.editTextPath}}, eller dobbeltklikk på teksten, så åpnes linjen i skissevisningen med de andre legemene rundt. Tegn den som du vil, med rette linjer, buer eller kurver, og fullfør skissen.

![En tekst som følger sin egen bølgete linje, sett ovenfra, med bryteren På egen kurve slått på i innstillingene.](shot:text-path)

- Det må være én enkelt linje, åpen eller lukket.
- Teksten står midt på linjen og leses fra venstre mot høyre. På en lukket linje går den med klokka langs utsiden, med midten øverst.
- **{{ui:prop.textPathUpright}}:** Bokstavene står oppreist i stedet for å helle med linjen.
- **{{ui:prop.textPathOtherSide}}:** Setter teksten på den andre siden av linjen; den går da i motsatt retning.
- En tekst som er for lang for linjen, får mindre bokstaver. I krappe svinger kan bokstaver berøre eller overlappe hverandre; en slakere sving eller mer {{ui:prop.textSpacing}} hjelper.

Linjen blir der den er når du endrer teksten eller bokstavstørrelsen. Den vises bare mens teksten er valgt, og er aldri en del av modellen.

## Punktskrift

{{ui:shape.braille}} gjør tekst om til opphøyde kupler i engelsk punktskrift etter ISO 17049. Velg {{ui:braille.grade1}} (standard, bokstav for bokstav) eller {{ui:braille.grade2}} (engelsk UEB-kortskrift, lastes ved behov) i {{ui:braille.grade}}. Skriv én eller flere linjer i {{ui:braille.text}}: stor-bokstav-tegn, talltegn, bokstavtegn etter sifre og tegnsetting legges til automatisk. Du kan også lime inn 6-punkts Unicode-punktskrifttegn (`U+2800`–`U+283F`, der `U+2800` er en tom celle) direkte i alle valg, alene eller blandet med vanlig tekst. 8-punkts mønstre (`U+2840`–`U+28FF`) og andre tegn som ikke støttes, utelates og nevnes rett under feltet. Tekst som allerede er punktskrift i ASCII-form (BRF), slik et oversettelsesprogram eller en punktskriftfont skriver den, legger du inn med {{ui:braille.gradeAscii}}: Hvert tegn blir én celle, og ingenting oversettes.

![En braille-plate: teksten som punkter på en bakplate, med tekst, grad og bakplate i innstillingene.](shot:braille)

Standardmålene følger ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} og 10,0 mm {{ui:braille.lineSpacing}}. En verdi utenfor ISO 17049-området viser et stille hint uten å blokkere, og {{ui:braille.resetIso}} tilbakestiller alle fem til standarden.

Med {{ui:braille.plate}} på (standard) står punktene på en flat plate (2 mm tykk, 3 mm marg) som du kan legge på en modell til slutt. Slå av {{ui:braille.plate}} for bare punktene på arbeidsplanet, klare til å grupperes med en flate.

For å bevare punktskriftstandarden strekker størrelseshåndtakene aldri punktene: med {{ui:braille.plate}} på endrer draing eller inntasting av bredde eller dybde bare platen langs den aksen (aldri mindre enn punktrutenettet, med punktene midtstilt), og høydehåndtaket endrer bare {{ui:braille.plateThickness}}. Redigering av {{ui:braille.text}} beholder en egendefinert platestørrelse så lenge punktene får plass og utvider den ved behov; å endre {{ui:braille.margin}} gjenoppretter jevn kant på alle fire sider. Med {{ui:braille.plate}} av vises ingen størrelseshåndtak. Med opptil 1200 punkter er kroppen en eksakt CAD-solid med sfæriske kupler, så STEP-eksport og kantverktøy virker direkte på den.

> **Tips:** Skriv ut med en 0,4 mm dyse og legg platen flatt på utskriftsplaten med punktene opp – det gir de jevneste og mest lesbare kuplene.
