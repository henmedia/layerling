---
title: Måling og noter
summary: Målebånd, lineal og vinkelmåler, afstande til nulpunktet, noter der følger med en del, og referencepunkter som ting snapper til.
---

For at bygge en del præcist skal man måle. layerling har flere værktøjer til det. Ingen af dem ender i en eksport. Vægtykkelse og mellemrum inden i en del måles bedst i [snitvisningen](chapter:view-and-workplane) med {{ui:camera.sectionMeasure}}.

## Målebåndet

Målebåndet sidder for neden i visningsbjælken ved venstre kant ({{ui:camera.tapeTools}}). Det måler afstande mellem hjørner, kanter og flader. Et klik på den åbner syv knapper. {{ui:camera.addMeasurement}} er slået til med det samme, så de næste to klik i visningen måler; et klik mere på knappen lægger værktøjet væk, og knapperne bliver åbne. Er målingerne skjult, bliver den slået fra, indtil du klikker på den. Dækker de det du vil måle, så træk dem i grebet til venstre, et hvilket som helst sted på arbejdsplanet; et dobbeltklik på grebet sætter dem tilbage:

![Målebåndet med dets knapper: tilføj mål, flyt målepunkter, fjern mål, hele kanter, afstand mellem to elementer, vis eller skjul mål, slet alle mål.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Klik et punkt, træk til det næste og klik det. Afstanden er mærket, med de akser den løber langs foran: X, Y eller Z for en lige, XY, XZ eller YZ på tværs af et plan, 3D for alle tre. Hold markøren over etiketten for at se, hvor langt målet rækker langs hver akse, og over et punkt for at se dets koordinater. Mens du sætter det andet punkt, vises akserne, afstanden og rækkevidden langs hver akse ved siden af markøren. Et mål, der for det meste ligger bag et andet legeme, bliver blegt; holder du markøren over dets linje eller etiket, vises det fuldt igen. På en modsat kant eller flade snapper det andet punkt ind i en ret vinkel til det første, når markøren kommer nær – eller hvor som helst på den kant eller flade, mens du holder [[Shift]]. Langs den samme flade eller på arbejdsplanet holder [[Shift]] målet lige langs hovedaksen. Uden [[Shift]] snapper det andet punkt også lige langs X, Y eller Z fra det første, når markøren kommer nær det sted på en kant eller en flade af en anden del: fra enden af én del til enden af en anden læses målet så langs den ene akse. Et hjørne nærmere markøren vinder stadig, så et skråt mål fra hjørne til hjørne forbliver muligt. Ud over hjørner og kanter snapper et punkt også til midten af den plane flade under markøren og til centrum af en rund kant, såsom kanten af et hul eller en cylinder: et lille kryds i en cirkel viser det tilbudte centrum; når markøren kommer tæt på, snapper punktet dertil, og et tip siger, hvad det er midten af ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} eller {{ui:camera.tapeCentreCircle}}). Et hul, der kun er få pixels bredt i visningen, såsom et 3 mm bolthul i en stor del set i sin helhed, giver sit centrum en bredere fangst end sin kant, så du kan måle fra hul til hul uden at zoome ind; for at klikke på selve kanten, for diameteren, zoom lidt ind.
   Midten af et sekskantet, firkantet eller andet regulært polygonhul tilbydes også. Hjørner og kanter, som et legeme skjuler, tæller ikke: på en del fuld af huller tager hullerne i en væg bagved ikke længere klikket, og et hjørne dybt nede tager det ikke længere fra kanten af et bredt hul foran. Målinger tegnes tynde, som fastgjorte mål, så de kan blive på skærmen, mens du designer; deres punkter bliver større, mens målebåndet er åbent.
   Efter første klik holder et tryk på [[X]], [[Y]] eller [[Z]] det andet punkt på den akse gennem det første, som i Blender; en farvet linje og en besked foroven viser det, og samme tast igen slipper det. Flader fanger så ikke længere markøren: et hjørne eller en kant under markøren giver stadig sin position langs aksen, og ellers følger punktet markøren langs linjen, på gitteret. Vil du måle, hvor høj en del er, så klik på dens øverste hjørne, tryk på [[Z]] og klik på pladen.
2. **{{ui:camera.moveMeasurement}}:** Tag fat i punkterne og flyt dem, tallet følger med. Et tryk på [[X]], [[Y]] eller [[Z]], mens du trækker, holder punktet på den akse gennem det sted, hvor det startede.
3. **{{ui:camera.deleteMeasurement}}:** Klik bagefter et mål for at fjerne det. Mens **{{ui:camera.addMeasurement}}** er aktiv, sletter et klik på et målepunkt eller en mållinje, mens du holder [[Shift]] eller [[Ctrl]] ([[Cmd]] på en Mac), straks målet uden at skifte tilstand.
4. **{{ui:camera.tapeWholeEdges}}:** Et klik på en kant måler hele den. En rund kant siger sin diameter (Ø), for eksempel kanten af et hul eller en cylinder, og en buet kant sin radius (R); peg på tallet for at se længden langs kanten. Med denne slået fra sætter et klik et punkt på kanten i stedet, og det andet punkt kan være hvor som helst, så du kan måle diameteren eller enhver anden afstand. [[Alt]] bytter om for ét klik. På en cirkel snapper punktet overfor til når markøren kommer nær, og punkterne sidder på den sande cirkel, så diameteren kommer nøjagtig ud. En diameter målt på hele kanten bliver stående, når hullet eller cylinderen får en anden diameter om samme midte, fx med gruppens huldiameter: den flytter med ud til den nye kant og viser den nye værdi.

   **{{ui:camera.tapeElements}}:** Når den er slået til, vælger første klik en kant, en flade, et hjørne eller et centrum og andet klik det andet, og målet er den korteste afstand mellem dem, uden [[Alt]] eller [[Shift]]. En rund kant står for sit centrum. Det, et klik ville tage, og det allerede valgte fremhæves i lyseblåt; en lyseblå linje viser, hvor der måles.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** Skjuler de placerede målinger uden at slette dem, eller henter dem frem igen.
6. **{{ui:camera.deleteAllMeasurements}}:** Fjerner hvert mål på én gang. Da det ikke kan fortrydes, spørger layerling først; uden mål er der intet at gøre.
7. **{{ui:camera.tapeMarkMiddle}}:** Midt på hvert mål sidder et lille rundt mærke med den nederste halvdel udfyldt. Den sætter et [referencepunkt](#referencepunkter) midt i målet: efter et klik på en rund kant, såsom kanten af et hul, i midten af den cirkel - også på et importeret mesh, hvor intet andet markerer midten af et hul - og for en diameter eller et hvilket som helst lige mål halvvejs langs det. En form du trækker snapper så til punktet med sit centrum. Et punkt der allerede er der laves ikke to gange. Målebåndet snapper til et referencepunkt som til et hjørne, så du kan måle fra centrum af en cirkel eller fra midten af en linje: markér punktet, og klik så på det.
8. **{{ui:camera.tapeTypeLength}}:** Når mindst én ende af en lige måling sidder på et legeme, kan tallet klikkes. Skriv en ny længde og tryk [[Enter]]: legemet ved det andet punkt flyttes langs den målte linje, til afstanden er præcis den, som med linealen i Tinkercad. Er kun legemet ved det første punkt valgt, flyttes det i stedet. Målepunkterne bliver på legemet, så målingen følger med. Mål fra et hjørne, en kant eller midten af en flade eller et hul for at placere dele i en præcis afstand: fra midten af et hul til midten af toppen af en cylinder flyttes cylinderen fra midte til midte. En negativ længde flytter det så langt forbi det første punkt, for eksempel 5 mm inden for kanten af en kasse. Et [referencepunkt](#referencepunkter) hører ikke til noget legeme, så mellem to referencepunkter flytter intet sig. Går målingen langs to eller tre akser, har feltet under længden også en boks til hver af dem (ΔX, ΔY, ΔZ, de afstande der vises, når du peger på tallet): skriv der i stedet, så flyttes legemet kun langs den akse. [[Tab]] springer fra boks til boks, [[Esc]] lukker feltet uden at flytte noget. Peger du på tallet, står der, hvilket legeme der flyttes, eller hvorfor intet kan: det er låst eller skjult, begge punkter ligger på samme legeme, ingen af dem ligger på et legeme, eller en hel kant blev målt. Beskeden bagefter siger, hvad der blev flyttet og hvor langt; én fortryd tager det tilbage.
9. **Tykkelse under markøren:** Så længe **{{ui:camera.addMeasurement}}** er aktiv, og der endnu ikke er sat et punkt, viser det at pege på en flade, hvor tyk kroppen er dér: målt lige ind, vinkelret på fladen, til dér hvor materialet slutter, med en stiplet linje gennem kroppen. På en udhulet kasse er det væggen, på en massiv klods hele klodsen, på siden af en cylinder dens diameter. Før markøren hen over delen for at tjekke dens vægge uden at sætte et mål.

[[Esc]] forlader måletilstand.

## Linealen

Du henter {{ui:shape.ruler}} fra formbiblioteket. Den er rent et måleværktøj: den optræder i ingen eksport og kan hverken grupperes eller skæres. For hver form der rører eller overlapper linealen viser den udstrækningen som et flydende tal lige i visningen. Du kan ændre det tal der, og formen følger med. Rejs linealen op eller vip den, så måler den i sin egen retning: står den oprejst ved siden af en form, viser den formens højde. Det flydende plus-symbol laver en kopi af den målte form; det er der, mens linealen ligger ned. Dens påtrykte skala er i millimeter langs den ene lange kant, med tierne nummereret, og i tommer langs den anden, med en streg for hver sekstendedel tomme og de hele tommer nummereret. Skalaen for den enhed, du arbejder i (kontakten nederst til højre), løber langs den øverste kant; en lineal smallere end 15 mm har kun den ene.

## Vinkelmåleren

Nogle gange måler man bedre i en ret vinkel. Klik på {{ui:camera.cornerRulerTool}} i visningsbjælken og derefter på arbejdsplanet. En vinkelmåler med to arme i en ret vinkel, med takker som en vinkelhage, placeres der. Den har heller ingen egen form. Klik tæt på et hjørne af en form, og dens hjørne snapper præcis der. Designet beholder vinkelmåleren, hvor du satte den, også i en gemt LYL-fil: når du åbner designet igen, er den det samme sted, drejet den samme vej og måler fra de samme punkter, indtil du fjerner den. Har du brug for den i næsten hvert design, så slå {{ui:workspace.startWithCornerRuler}} til under {{ui:workspace.measurement}} i indstillingerne: så starter hvert nyt design med en vinkelmåler, og {{ui:workspace.startCornerRulerPlace}} placerer den i nulpunktet eller i byggepladens forreste venstre hjørne, med arme lige så lange som pladen.

![En vinkel på arbejdsplanet ved siden af et legeme: to ben i en ret vinkel med streger og håndtaget med de små knapper.](shot:framing-square)

Vinkelmåleren ligger på arbejdsplanet. Ligger det på siden af en form, ligger vinkelmåleren også på den side, se [Visning og arbejdsplan](chapter:view-and-workplane). Sådan målsætter du på en lodret væg: læg arbejdsplanet på væggen, placér måleren i dens øverste venstre hjørne og klik håndtaget indtil armene peger til højre og ned.

- **At trække håndtaget** flytter den.
- **Et kort klik på håndtaget** drejer den 90°.
- **×** ved siden af fjerner den.
- **Træk i den lille cirkel for enden af en arm** for at gøre armen længere eller kortere, i hele millimeter. Den nederste knap under håndtaget, {{ui:ruler.armsToPlate}}, gør begge arme lige så lange, som byggepladen på printeren fra indstillingerne er bred og dyb. Vinklen gemmer armenes længder med designet, og en vinkel, der sættes igen, overtager dem.
- **{{ui:ruler.arms}}** (knappen med tre akser, lige over den) åbner en kontakt for hver arm, opkaldt efter den akse, den løber langs. Ud over de to arme i planet er der en tredje, som står op fra hjørnet, vinkelret på arbejdsplanet: på byggepladen peger den op langs Z, med sine egne streger, til en cylinder eller alt, hvad du bygger i højden. Den er slukket fra start: klik på dens bogstav for at vise den, og træk i den lille cirkel for enden for at gøre den længere eller kortere. Armene i planet slukkes på samme måde, når de er i vejen; én arm bliver altid. De grønne tal for et valgt legeme bliver, uanset hvilke arme der vises, og designet husker hvilke.
- **Den lille knap til venstre for håndtaget** skifter hvad der måles fra: ydersiden af en form (endepunkt, et ikon med streger) eller dens midte (midtpunkt, et sigtekorn). En lille kontakt af samme slags sidder ved siden af hvert grønt tal og sætter kun det tal: for en stående cylinder er det midten i de to arme og bunden i højden, for en liggende midten på tværs og en ende i længden. Når alle tre igen er enige, viser knappen ved håndtaget den fælles tilstand.

Står der former ved en af armene, viser vinkelmåleren automatisk deres dimensioner, valgt eller ikke: former inden i vinkelmåleren, ved siden af en arm eller på tværs af den. En form uden for den, bag hjørnet eller ved siden af en arm udefra, får ingen. Det virker kun på grundpladen, ikke på siden af en form. Knappen med pilen under vinkelmålerens håndtag slår det fra, så kun de valgte former viser deres mål; den gemmes med designet.

Når du vælger en form, viser vinkelmåleren med grønt hvor langt den er fra hjørnet, langs begge arme og i højden. Klik et grønt tal for at taste en afstand, og formen flytter sig præcis derhen. Med flere former valgt tæller de som én: måleren måler deres fælles omrids, og en tastet værdi flytter dem alle sammen uden at ændre deres position i forhold til hinanden.

De grønne tals hjælpelinjer løber langs det plan, vinkelmåleren ligger i, frem til punktet under eller ved siden af formen; højden har sin egen pil. Hvert tals kontakt sidder i tallets ramme. Armene og takkerne er linjer i rummet: en form foran dem skjuler dem, som en rigtig vinkelhage ville blive skjult. Det lille øje under håndtaget skifter det: med øjet gennemstreget skjuler former måleren (det er udgangspunktet); med øjet åbent bliver måleren liggende over alt. Tallene på armene falmer, hvor en form står foran dem.

Med midtpunktet tæller de grønne tal til formens midte, også i højden. Sådan placerer du en kugle med dens centrum præcis 15 mm fra en kant, uden at trække radius fra. På en væg placerer du et hul 40 mm fra venstre og 190 mm fra toppen sådan: vælg hullet, skift til midtpunkt, tast 40 og 190. Højden der tæller udad fra væggen.

Både målebåndet og vinkelmåleren bliver hvor de er mens du skitser og kommer tilbage til 3D-visningen. Ingen af dem er i historikken. Vinkelmåleren gemmes med designet, og det samme gør målebåndets målinger, i browseren og i .lyl-filen: de er der igen, når du åbner designet. Øjeknappen blandt målebåndets knapper skjuler alle målinger og viser dem igen; om de er skjult, gemmes også, og hvis du sætter, flytter eller sletter en måling, vises de først.

## Gradskiven

Klik på {{ui:camera.protractor}} i visningsbjælken for at måle en vinkel. Ved siden af åbner en række knapper, og indtil du klikker på knappen igen eller trykker [[Esc]], måler et klik i visningen med gradskiven. Ligesom målebåndet fanger den hjørner og kanter på former; ved siden af formerne sætter den et punkt på pladen.

![Vinkelmåleren måler en vinkel set ovenfra: tre klikkede punkter, buen mellem benene, vinklen i grader og knaprækken ved siden af værktøjet.](shot:protractor)

- {{ui:camera.protractorPoints}}: klik først på vinklens hjørne, derefter på et punkt på hvert ben. Mens du sætter det sidste punkt, vises vinklen allerede; efter det tredje klik bliver den stående med en bue mellem benene. Det er vinklen i hjørnet, fra 0° til 180°. Set lige oppefra, forfra eller fra siden måler den vinklen, som den ser ud der: et øverste hjørne og det nederste lige under det er det samme punkt. I en skrå visning er det vinklen i rummet.
- {{ui:camera.protractorFaces}}: klik på to plane flader. En kort blå streg på hver viser, hvilken vej fladen vender, og mærkaten angiver begge vinkler, fladerne danner, den mindste først: en 45°-affasning mod toppen giver 45° · 135°, to sider af en kasse kun 90°. En krum flade har ikke én retning, så gradskiven beder om en plan flade.
- {{ui:camera.protractorAxes}}: klik på starten og slutningen af en linje, for eksempel langs en kant. Mærkaten angiver dens vinkler mod X, Y og Z, fra det første punkt mod det andet: en linje, der stiger 30° mod højre, giver X 30° · Y 90° · Z 60°. Over 90° peger linjen mod minus, så en linje, der falder lodret ned, giver Z 180°.

Det næste klik efter en færdig vinkel starter en ny, og {{ui:camera.protractorClear}} fjerner den. Vinklen følger formerne, når de flyttes eller drejes. Intet af den gemmes eller kommer i historikken: den er væk, når du lægger gradskiven fra dig.

## Afstande til nulpunktet og under flytning

Under {{ui:workspace.appearance}} i indstillingerne er der to kontakter for levende dimensioner:

- {{ui:workspace.showMoveDimensions}} viser hvor meget du flytter mens du trækker. Det gælder også, når du løfter med den blå pil over et legeme; vejen måles op langs dets forreste hjørne. Piletasterne viser også vejen: tastetrykkene tæller sammen, indtil du markerer noget andet eller drager, og [[Ctrl]]+[[↑]] og [[Ctrl]]+[[↓]] viser vejen op eller ned. Når du har sluppet, klikker du på sådan et tal og skriver den nøjagtige afstand; minus går ned.
- {{ui:workspace.showOriginDimensions}} viser afstandene fra markeringen til pladens nulpunkt, også med flere valgte former. En markering, der ikke står på pladen eller arbejdsplanet, viser også sin højde over den, der hvor de to afstande mødes. Under den er tallet negativt: hvor dybt dens overside ligger, eller dens underside, når den rækker igennem.

Med {{ui:workspace.dimensionsAlwaysVisible}} bliver dimensionerne permanent synlige. Et legeme, der ikke står på arbejdsplanet, viser også sin højde over det; klik på tallet for at skrive en ny. I {{ui:detail.title}} hører denne højde under {{ui:detail.distances}}.
Ved siden af hvert mål på et valgt legeme sidder en lille nål. Klik på den, så bliver målet synligt, også når legemet ikke er valgt, følger legemet ved hver ændring og gemmes med udkastet. Et klik på tallet i et fastgjort mål vælger legemet, et klik på den orange nål frigør målet igen. [[Q]] skjuler også fastgjorte mål.
Et rundt rør eller en ring viser også sin indvendige diameter hen over åbningen, med sin egen nål. Når flere legemer er valgt, fastgør nålene ved målene på kassen omkring dem dens samlede størrelse: den bliver på skærmen, så længe to eller flere af dem står i designet. Et mål fastgjort på en del inde i en gruppe, for eksempel diameteren på et hul, bliver på skærmen, når du lukker gruppen; klik på tallet for at åbne gruppen med den del valgt.
Med {{ui:workspace.dimensionAxisColors}} får hvert felt farven på sin akse, ligesom håndtagene: rød for X, grøn for Y og blå for Z. Så ser du også på en lille del med det samme, hvilket tal der er hvilket.
En stiplet kant og et bogstav foran tallet, for eksempel **X** 58,55, viser en position: afstanden til nulpunktet, højden over arbejdsplanet eller hvor langt du har flyttet. Et felt med ubrudt kant og kun et tal er en størrelse.

Står de i vejen et øjeblik, så tryk [[Q]]: målene og afstandene omkring markeringen forsvinder, så en del du flytter er nem at se. [[Q]] igen henter dem tilbage. Et håndtag du peger på viser stadig sit mål.

På en meget lille del kan selve håndtagene stå i vejen. [[Shift+Q]] skjuler dem alle - firkanterne til størrelsen og pilene til at løfte, skubbe og dreje - og [[Shift+Q]] igen henter dem tilbage. Uden dem kan du stadig trække delen og skrive dens mål til højre, og objektlisten viser, hvilken del der er markeret.

## Tjek spillerum

Dele, der skal kunne bevæge sig efter print - en flexi-drage, et hængsel printet i ét stykke, en æske med låg, en aksel i sit hul - skal have afstand til hinanden. Er den for lille, hænger de sammen; overlapper de, printes de som ét stykke. {{ui:editor.tool.clearance}} i {{ui:editor.group.print}} tjekker det, før du printer. Det tager de valgte objekter eller, når intet er valgt, alle synlige (de samme som en eksport tager) og tjekker hvert par:

- **{{ui:clearance.kind.overlap}}** (rød): de to deler et rumfang. Det vises rødt inde i legemerne, som bliver gennemsigtige, og listen angiver dets størrelse.
- **{{ui:clearance.kind.touching}}** (rød): de rører hinanden og smelter sammen ved print.
- **{{ui:clearance.kind.tight}}** (orange): den smalleste afstand er mindre end {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (grøn): den smalleste afstand er mindst så bred.

Hver linje nævner de to dele og, ved en spalte, dens bredde og hvor den ligger: {{ui:clearance.direction.side}} (i samme lag) eller {{ui:clearance.direction.layer}} (over eller under: der kan sliceren kun lade hele lag stå frie, så en spalte tyndere end ét lag lukker). Klik på en linje: kameraet kører derhen, begge dele får en kontur, og en linje med tallet markerer det smalleste sted. Par, der ligger mere end 5 mm fra hinanden, vises ikke. Intet i designet ændres: tjekket gemmer intet og efterlader intet at fortryde.

![Tjek af spillerum: den ene stift har kun 0,20 mm plads og sidder for stramt, den anden passer.](shot:clearance-check)

{{ui:clearance.threshold}} starter ved 0,3 mm; 0,3 er stramt, 0,4 almindeligt ved print-in-place. Ændres det, sorteres listen straks igen uden nyt tjek, og browseren husker værdien. {{ui:clearance.splitParts}} (slået til fra start) tjekker også de adskilte dele af ét objekt mod hinanden: en flexi-drage eller et hængsel importeret som én STL er ét objekt, men leddene er adskilte dele. De står i listen som "Navn · Del 2". En del i et hulrum i en anden, en kugle i et bur, er en del for sig.

Ændrer du designet, mens vinduet er åbent, viser det {{ui:clearance.stale}}; klik på det eller på {{ui:clearance.checkAgain}}. [[Esc]] eller {{ui:clearance.close}} lukker vinduet. Også skalering ændrer afstandene: en flexi-model skaleret til 70 % beholder kun 70 % af sit spillerum, så tjek igen efter skalering.

Tjekket måler det trekantsnet, som sliceren også får. En rund aksel og dens hul er polygoner med hjørnerne på cirklen, så en spalte kan blive nogle få hundrededele mindre end de runde mål. Et par med for mange trekanter står som {{ui:clearance.kind.unchecked}} i listen. En AI kører samme tjek med `layerling_check_clearance`.

## Noter

En note registrerer hvad geometrien ikke siger: "Denne skrue er 0,3 mm for stram", "print låget endnu", "mål fra Peter". Placér en med {{ui:editor.tool.note}} eller [[N]]-tasten.

![En note sat fast på et legeme vises som en nummereret nål.](shot:notes)

- Hvis du placerer noten **på en form**, følger den med den.
- Hvis du placerer den **ved siden af**, bliver den på arbejdsplanet ({{ui:note.free}}).
- {{ui:note.detach}} frigør en vedhæftet note fra formen.
- {{ui:note.forAi}} gør en note til en opgave til en AI-agent på MCP-broen (se [Byg med en AI (MCP)](chapter:ai-with-mcp)): Agenten læser den med `layerling_list_notes`, udfører arbejdet og svarer i samme note, under din tekst. Den kan også sætte egne noter på modellen for at spørge om eller melde noget et bestemt sted. Bed agenten holde øje med dine noter, så venter den på dem med `layerling_wait_for_notes`: du arbejder så kun på modellen, og hver ny opgave bliver taget op, så snart du sætter fluebenet, uden at gå tilbage til agentens vindue.
- {{ui:editor.tool.group}} tager en vedhæftet note med ind i gruppen; {{ui:editor.tool.ungroup}} giver den videre til den synlige del under den, også en gruppe indeni. Mens en gruppe er åben med {{ui:group.edit}}, følger dens noter med den del, de sidder på, og går tilbage til gruppen med {{ui:group.done}}; annullering sætter dem tilbage, som de var.
- Hvis dens form slettes, eller der ikke længere er en synlig form under den, bliver noten stående, hvor den var, på arbejdsplanet.
- Træk i nålen flytter noten. Et klik på nålen folder kortet sammen, så kun det lille tal bliver stående, og et klik mere åbner det igen. Et klik i teksten redigerer den.
- Mens du skriver, bevarer [[Enter]] teksten og [[Esc]] sætter den tilbage til hvordan den var før du begyndte; [[Shift]]+[[Enter]] starter en ny linje.
- **I en skitse** sætter {{ui:editor.tool.note}} eller [[N]] også en note, hvor som helst på skitsen. Alle en skitses noter hører til dens form: i 3D-visningen sidder de på den, oven på en ekstruderet eller trukket form og på den tegnede profil af en drejet form, og de flytter sig med den. Når du åbner skitsen igen, viser den formens noter, også dem der er sat i 3D. I skitsen tager Fortryd en note tilbage ligesom en linje, og {{ui:sketch.cancel}} kasserer det, du har ændret i noterne. [[Shift]]+[[N]] viser eller skjuler noterne også her.

Noter gemmes i designet, optræder i ingen eksport og kan vises eller skjules med {{ui:visibility.notes}} (under {{ui:editor.visibilityOptions}}, pilen ved siden af øje-ikonet) eller med [[Shift]]+[[N]]. Mens de er skjult, viser øjeknappen under noteknappen i bjælken til venstre, hvor mange der er, så du ikke overser dem.

## Referencepunkter

Et referencepunkt er et bart mærke i rummet, som en blyantsmarkering eller et layout-punkt i et værksted: det hører til ingen form, printes aldrig, og andre ting snapper til det. Højreklik en form og vælg {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} eller {{ui:contextMenu.markMidpoints}}: punkterne dukker op på formens øverste flade (af hele markeringen, hvis du valgte flere). {{ui:contextMenu.markFaceCenter}} sætter i stedet ét i midten af den flade du højreklikkede på, for eksempel på en side eller en ende. Er der sat et drejepunkt, sætter {{ui:contextMenu.markPivot}} et punkt præcis på det, så midten af en anden del fanges i det punkt, markeringen drejer om.

- Træk et punkt for at flytte det: det snapper til hjørnerne, til midterne af legemernes kanter og flader, til deres rigtige hjørner og til andre punkter; hold [[Alt]] nede, så bliver det frit. Eller klik det for at se dets koordinater og taste nye; de bruger den enhed du har sat. Hvert kort kan trækkes væk i dets titellinje hvis det dækker noget, alene så de andre kort bliver hvor de er, og et dobbeltklik på titellinjen sætter det tilbage. Det kort du rørte sidst ligger foran de andre. **Slet alle** i et kort, eller **Slet alle referencepunkter** i højreklikmenuen (på en form eller på et tomt sted i 3D-visningen), sletter alle punkter på én gang. {{ui:common.delete}} fjerner det.
- Målebåndet kan også markere et punkt: {{ui:camera.tapeMarkMiddle}}, det halvt udfyldte mærke midt på et mål, sætter et i dets midte, for eksempel i midten af et rundt hul. Og det måler fra et punkt: båndet snapper til referencepunkter som til hjørner.
- Når du trækker en form, snapper dens kanter og dens centrum til et punkt, ligesom de snapper til andre former ({{ui:workspace.objectSnap}}). Vinkelmåleren snapper også til punkter.
- Punkter gemmes i designet, optræder i ingen eksport og vises eller skjules sammen med noterne af {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- En AI kan markere, liste og fjerne dem med `layerling_add_reference_points`, `layerling_list_reference_points` og `layerling_remove_reference_points`.

**Hjælpelinjer:** Højreklik på et legeme og vælg {{ui:contextMenu.guideLine}} for at placere stiplede hjælpelinjer parallelt med en eller flere kanter af oversiden med en afstand i mm (positiv = indad, negativ = udad, 0 = på kanten). Hver linje rækker ud til kanten af den aktive byggeplade, printes aldrig og vises eller skjules sammen med referencepunkterne ({{ui:visibility.notes}}). Former, der trækkes eller skaleres, fanger med kanter og midte på hjælpelinjerne, og krydsningspunkter mellem to hjælpelinjer virker også som fangpunkter. Klik på en hjælpelinjes orange håndtag for at se eller slette den, eller brug {{ui:contextMenu.removeAllGuideLines}}. En AI kan tilføje, liste og slette dem med `layerling_add_guide_lines`, `layerling_list_guide_lines` og `layerling_remove_guide_lines`.

## Referencebilleder

Et referencebillede er et billede at rette dele ind efter: læg et foto af et printkort i bunden af dets kasse, og placer afstandsstykker, huller og udskæringer til stik lige oven på det. Det er en hjælpelinje, ikke en form: det bliver aldrig printet eller eksporteret (STL, 3MF, OBJ, STEP, SVG), aldrig en del af en gruppe, en samling eller et snit, og printestimatet tæller det ikke med.

![Billedet af et printkort som referencebillede på arbejdsplanet med fire afstandsstykker på hjørnerne.](shot:reference-image)

- Åbn {{ui:editor.import}} og vælg {{ui:import.referenceImage}}, derefter et PNG-, JPG-, WebP-, GIF- eller BMP-billede. Det lægges på arbejdsplanet - på pladen eller på den flade, du satte arbejdsplanet på - med den længste side 100 mm, 40 % gennemsigtigt.
- Flyt, drej og skaler det med håndtagene som enhver form. En form foran det vælges først, så arbejde oven på det griber ikke billedet.
- {{ui:referenceImage.seeThrough}} i dets indstillinger falmer det fra helt dækkende til næsten usynligt.
- {{ui:referenceImage.calibrate}} giver det dets rigtige størrelse, som i skitsen: klik på to punkter på billedet, hvis virkelige afstand du kender - f.eks. to monteringshuller på printkortet - og skriv afstanden i {{ui:referenceImage.distance}}. Billedet beholder sine proportioner og sin midte.
- I en skitse på pladen vises billedet under din tegning: på sin plads, i sin størrelse og drejning, spejlet hvis du har spejlet det, og med sin indstilling for {{ui:referenceImage.seeThrough}}, så du kan tegne ovenpå. Et stående billede, for eksempel et foto af en husfacade, vises på samme måde i en skitse på en væg, det er parallelt med: læg først arbejdsplanet på væggen med [[W]]. Set skråt eller bagfra viser et billede kun sit omrids.
- Lås det med låsen i overskriften af dets indstillinger, så bliver det liggende: klik går så igennem det til pladen. Vælg det i objektlisten for at låse det op.
- Billedet gemmes kun én gang i designfilen, uanset hvor ofte det kopieres eller fortrydes. Et stort billede gør filen tilsvarende større; beskeden, når du tilføjer det, siger hvor stort det er.
- En AI tilføjer, flytter, kalibrerer, falmer og låser et med `layerling_reference_image`. Med `trace` optegner den billedet til et skitselegeme, der står på det, som {{ui:sketch.traceImage}} i skitsen.
