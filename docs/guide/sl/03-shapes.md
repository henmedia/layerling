---
title: Postavljanje in nastavljanje oblik
summary: Knjižnica oblik, mere s številko in z ročico, barva, vrtenje, zožanje in zasukanost.
---

Vsak del v programu layerling se začne z obliko. Iz njih zgradiš vse drugo: oblike se dopolnjujejo, izrezujejo druga drugo ali se povežejo v novo obliko.

## Dodaj obliko

V orodni vrstici klikni {{ui:editor.addShape}}. Odpre se knjižnica oblik.

![Knjižnica oblik. Vsaka sličica je narisana iz prave geometrije oblike.](shot:shape-menu)

Knjižnica je en sam seznam po razdelkih, od {{ui:library.section.basic}} do {{ui:library.section.bricksAdapter}}, vsak s številom svojih oblik. Klik na ime razdelka ga zloži, brskalnik pa si zapomni, kaj si zložil; prvič so vsi odprti. Čisto zgoraj so pod naslovom {{ui:library.recent}} štiri oblike, ki si jih nazadnje postavil. Iskalno polje najde obliko po imenu in po drugih besedah zanjo, tudi v angleščini in nemščini: »USB« najde {{ui:shape.port}}. Medtem ko tipkaš, ostanejo samo razdelki z zadetki; prazno polje vrne zložene razdelke, kakršni so bili. {{ui:myShapes.title}} zgoraj so samo ena vrstica, dokler tam ne shraniš nobene oblike. {{ui:library.foldAll}} pod iskalnim poljem zloži vse razdelke naenkrat in postane {{ui:library.openAll}}; z {{ui:library.chooseSections}} obkljukaš, katere razdelke knjižnica sploh pokaže, za tiste, ki jih nikoli ne uporabljaš. Skrit razdelek ostane v iskanju, zato so njegove oblike še vedno lahko najti, vrstica na dnu pa pove, koliko jih je skritih, in prikliče izbiro nazaj. Oblike, označene kot priljubljene, se prikažejo tudi v razdelku {{ui:library.favorites}} takoj za {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} in {{ui:library.favorites}} je mogoče prav tako zložiti in skriti v {{ui:library.chooseSections}}, ročno zlaganje {{ui:myShapes.title}} pa skrije tudi njegove gumbe. Pregled vseh oblik za tiskanje s prostorom za opombe najdeš v razdelku [Vse oblike na en pogled](#vse-oblike-na-en-pogled).

Knjižnica se zapre po vsaki izbrani obliki. Z naslovno vrstico jo premakneš tja, kjer ne zakriva mesta, na katero ciljaš, na primer nad ploščo lastnosti; dvoklik na naslovno vrstico jo vrne pod njen gumb, kje si jo pustil, pa si zapomni brskalnik. Žebljiček v naslovni vrstici drži knjižnico odprto, medtem ko postavljaš več oblik zapored. Z levim, desnim in spodnjim robom ter obema spodnjima vogaloma spreminjaš njeno velikost, tako široko in visoko, kot dovoli tvoj zaslon; tudi to si brskalnik zapomni, dvoklik na rob pa jo povrne. Ko knjižnico zožiš, opusti imena in pokaže samo slike; ime se prikaže, ko pokažeš na obliko.

Izberi obliko. Zdaj visi na kazalcu miške in pristane tja, kamor klikneš. Če pri tem zapelješ čez telo, se položi na ploskev pod kazalcem, tudi na poševno, kot pri Cruiseu v Tinkercadu; nad prazno ploščo pristane na delovni ravnini. Če pritisneš [[Esc]], se odlaganje prekine. Orodje, ki čaka na klik, na primer merilni trak, kotomer, opomba, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} ali robna orodja, se ob izbiri oblike izklopi, da klik odloži obliko. Obratno vklop enega teh orodij obliko spet odloži. Kdor želi obliko raje kar na sredino plošče, lahko odlaganje s klikom izklopi v nastavitvah (področje {{ui:workspace.controls}}, stikalo {{ui:workspace.cruise}}).

Na ploskvi se oblika pripne na njeno sredino, ko se ji kazalec približa, tako kot na vogal ali rob; drži [[Alt]], da jo odložiš kamor koli. Če jo iz knjižnice povlečeš na ploskev, vedno pristane na sredini, z [[Alt]] tam, kjer jo spustiš. Sredina luknje jo ujame na enak način.

Kaj ponuja knjižnica:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (od treh do štiriindvajset stranic), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (njegova stranica se ukrivi navznoter v trobento kot psevdosfera ali navzven v kupolo; to nastavita {{ui:prop.curvedConeTop}} in {{ui:prop.curvedConeBend}}, in kot vsako natančno telo ga lahko izvotliš in zaobliš), {{ui:shape.pyramid}} (s tremi do štiriindvajset stranicami, torej tudi tristrana), {{ui:shape.trapezohedron}} (3 do 24 stranic z dvakrat toliko ravnimi deltoidnimi ploskvami; privzetih 5 daje desetstransko kocko, s 3 stranicami in višino približno 1,0607-kratnika širine pa nastane kocka, ki stoji na oglišču; {{ui:prop.trapezohedronTopFlat}} in {{ui:prop.trapezohedronBottomFlat}} odrežeta eno ali obe konici ravno za oblike diamanta ali dragulja), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (kupola, ki se zoži v zaobljeno konico; njena višina pada s kvadratom razdalje od osi), {{ui:shape.head}} (gladek polizdelek glave ali čelade brez obraza, vizirja in odprtin za oči, iz katerega zgradiš čelado za cosplay ali lutko; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} in {{ui:prop.headTop}} ga spremenijo od jajca prek zvona do ravne cevi, je tako dolg, kot ga narediš, in ga je mogoče izdolbiti, odmakniti in z njim rezati kot z vsakim natančnim telesom), {{ui:shape.egg}} (polno jajce ali z nastavitvijo {{ui:prop.eggParts}} dve votli polovici za polnjenje s sladkarijami, ki se privijeta, natakneta ali zaskočita in stojita druga ob drugi, pripravljeni za tisk; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} in {{ui:prop.eggHole}} ga oblikujejo naprej; {{ui:eggParts.crack}} in {{ui:eggParts.broken}} mu dasta nazobčano razpoko, kot žleb okoli in okoli ali kot dve lupini), {{ui:shape.torus}}, {{ui:shape.sector}} in {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** {{ui:shape.loft}} od enega obrisa do drugega, na primer od oglatega do okroglega, {{ui:shape.tube}}, {{ui:shape.bentTube}} iz do dvanajst ravnih kosov z ovinki vmes, {{ui:shape.vase}}, {{ui:vase.purposePot}} in {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** {{ui:shape.counterbore}} in {{ui:shape.countersink}} za glave vijakov, {{ui:shape.teardrop}} za vodoravne luknje in {{ui:shape.port}} za vtičnice USB, HDMI, DisplayPort in RJ45. {{ui:threadInsert.title}} in {{ui:magnetPocket.title}} izrežeta svoje luknje neposredno v izbrano telo; ne povlečeš ju v načrt. {{ui:shape.keyhole}} omogoča, da del obesiš na žebelj ali vijak v steni. {{ui:drillJig.title}} ne izreže ničesar: poleg telesa naredi ploščo, ki vodi sveder, za enake luknje v lesu ali kovini.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (navojna palica, vijak, matica in navojna luknja), {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} pod vijak s pogreznjeno glavo, {{ui:shape.turningKnob}} (zvezdast, krilat, kazalec ali žlebljen oprijem za kupljen vijak, matico, vložek ali gred), tiskljivi {{ui:shape.hinge}}, {{ui:shape.foldingHandle}} (ročaj za nošenje, ki se zloži ploščato, natisnjen v enem kosu), {{ui:shape.dovetail}} in {{ui:shape.pipeClamp}}. Več v poglavju [Navoji in mehanika](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** {{ui:shape.screwBoss}} za vtisne vložke in samorezne vijake, {{ui:shape.snapFit}} z zaskočko, {{ui:shape.latch}} ter {{ui:shape.rib}} ali vozlovna pločevina. Več v poglavju [Navoji in mehanika](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}}, {{ui:shape.knurl}} za ročaje in {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} je motor NEMA 17 v resnični velikosti, okoli katerega zgradiš nosilec ali ohišje. {{ui:shape.linearRail}} je vodilo MGN9 ali MGN12 v resnični velikosti s svojim vozičkom.
- **{{ui:library.section.systems}}:** posode in podstavki {{ui:shape.gridfinity}}, {{ui:shape.toolInsert}}, {{ui:shape.sbcBoard}}, enoploščni računalnik v pravi velikosti, okoli katerega zgradiš ohišje, {{ui:shape.fan}}, radialni in aksialni ventilatorji, katerih luknje za vijake in zračne odprtine lahko segajo skozi steno, {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}}, {{ui:shape.drawerCabinet}} ter {{ui:shape.marbleTrack}}, ki jo sestaviš iz več kosov.
- **{{ui:library.section.wallSystem}}:** {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} in {{ui:shape.skadisBoard}} za luknjaste plošče z režami 5 × 15 mm v mreži 40 mm, poleg tega {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} in {{ui:shape.skadisSnapPeg}}, za vsako steno pa {{ui:shape.frenchCleat}} in {{ui:shape.shelfConnector}}. Več v poglavju [Navoji in mehanika](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, tudi na krožnem loku ali lastni krivulji, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}}, {{ui:shape.qrCode}}, {{ui:shape.tubeHolder}} in {{ui:shape.lightLetters}}, torej deli svetlobnega napisa. Več v poglavju [Besedilo](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.patties}}, plošča z vzorcem za šablone in žige, ter {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}} pokaže fotografijo, ko skoznjo sije svetloba, {{ui:shape.lithophaneStand}} pa jo drži pokonci.
- **{{ui:library.section.helpers}}:** {{ui:shape.ruler}}, ki je samo merilno orodje in se v nobenem izvozu ne pojavi.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (v devetih slogih za okna, vrata, strehe in izveske), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} in {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** gradniki z običajnimi čepki v vseh velikostih: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, strešniki, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} ter veliki in mini gradniki.

Trikotnik dobiš na dva načina: {{ui:shape.polygon}} s tremi stranicami je enakokraki trikotnik, »streha« iz Tinkercada, {{ui:shape.wedge}} pa pravokotni. Oba sta prava trikotna prizma. Za trikotno luknjo oblike kopiraš, kopijo narediš manjšo, jo označiš kot luknjo in jo poravnaš z {{ui:editor.tool.centerOnWorkplane}} ali {{ui:editor.tool.align}}. {{ui:editor.tool.align}} centrira tristrani {{ui:shape.polygon}} na njegovo lastno geometrijsko središče namesto na obdajajočo škatlo, medtem ko {{ui:editor.tool.centerOnWorkplane}} in {{ui:shape.wedge}} uporabljata obdajajočo škatlo, torej najmanjši kvader, ki obdaja obliko; razpolovljen kvadrat zato še vedno velja kot cel kvadrat. Z iskanjem ukazov ([[Ctrl]]+[[K]]) najdeš obe obliki tudi pod »trikotnik«, mnogokotnik pa pod »streha«. Lastnosti klina kažejo tudi {{ui:prop.wedgeAngle}}, kot njegove poševnine glede na ploščo. Vpiši kot in višina se pri enaki širini ustrezno spremeni, kar je priročno za nagib delovne ravnine na ploskvi.

{{ui:shape.cove}} je letev za notranji kot: dve ravni strani ležita ob stenah, stran med njima pa je vbočena. Kadar sta {{ui:prop.width}} in {{ui:prop.height}} enaki, je vbočenje četrtina kroga, ki gladko prehaja v obe steni, kot zaobljen notranji rob; {{ui:prop.coveRadius}} ga naredi bolj plitvega. Samo od sebe se vbočenje na obeh koncih izteče v nič; {{ui:prop.coveLand}} oba tanka konca odreže ravno, da ju je mogoče natisniti in da ima zaokrožitev rob. Leži vzdolž svoje dolžine kot {{ui:shape.wedge}} in je natančno telo, zato na njej delujejo posnetja, zaokrožitve in izvoz STEP.

{{ui:shape.roof}} v knjižnici je prav ta mnogokotnik s tremi stranicami, vstavljen že ležeč na eni ravni ploskvi kot streha, s konico zgoraj. Ročaj zgoraj spreminja višino trikotnika, njegova osnovnica pa ostane na plošči; ročaji spodaj spreminjajo širino in dolžino. Njegove tri stranice ostanejo, kot so; za drugo število stranic vzemi {{ui:shape.polygon}}.

Pri obliki {{ui:shape.pyramid}} se ob spremembi {{ui:prop.sides}} prilagodita tudi {{ui:prop.length}} in {{ui:prop.width}}, zato osnovna ploskev z enakimi stranicami ostane enakostranična: s tremi stranicami in širino 20 mm je vsaka stranica trikotnika dolga 20 mm. Konica ali zgornja ploskev stoji nad sredino osnovne ploskve. Piramida z lihim številom stranic iz starejšega načrta ohrani videz, dokler enkrat ne spremeniš {{ui:prop.sides}}.

{{ui:shape.slot}} je lahko na enem koncu ožja kot na drugem, na primer za pokrov nad jermenom med dvema jermenicama. Pod {{ui:inspector.properties}} za to nastaviš {{ui:prop.slotSmallEnd}}; veliki konec je tako širok kot kapsula, stranice pa tečejo ravno od enega loka do drugega. {{ui:prop.slotCentreDistance}} je razdalja med središčema obeh lokov, torej kako daleč sta jermenici narazen. Če spremeniš mali konec, razdalja med središčema ostane in kapsula postane daljša ali krajša. Tudi zožana kapsula ostane natančno telo za zaokroževanje in za STEP.

{{ui:shape.sector}} je disk, ki ga z {{ui:prop.sectorAngle}} (od 1 do 360°) odrežeš kot kazalec ure, od dvanajstih v smeri urnega kazalca. {{ui:prop.innerDiameter}} ga spremeni v obroč ali izsek obroča (pri 0 ostane kos poln), {{ui:prop.sectorEndRadius}} pa oba konca zaobli v polkrog: nastane ukrivljena reža, na primer za nosilce monitorjev in druge dele, ki se vrtijo in vpenjajo. Izklopi {{ui:prop.sectorRound}} in krogi postanejo mnogokotniki z nastavljenim številom {{ui:prop.sides}} (od 3 do 64, oglišče na dvanajsti uri), na primer rezina šestkotnika. Premer in višino nastaviš kot pri valju. Okvir ostane cel krog, zato se oblika vrti okoli središča kroga.

{{ui:shape.cylinder}} lahko prirežeš na enak način: pod 360° {{ui:prop.cylinderAngle}} pusti kos kot od torte, od dvanajste ure v smeri urinega kazalca. Nastavitve, ki na kos ne vplivajo, na primer stranice, so takrat skrite. Kos ostane natančno telo.

{{ui:prop.boxFrame}} v enem koraku spremeni {{ui:shape.box}} v odprt okvir: ostanejo samo palice vzdolž njegovih dvanajstih robov. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} in {{ui:prop.boxFrameZ}} določajo odprtino, ki gre skozi v vseh treh smereh; kar ostane od širine, dolžine in višine, tvori palice, na začetku debele 2 mm. Kvader z naklonom, zožitvijo ali zožanjem ne more biti okvir, zato je tam stikalo sivo. Okvir ostane natančno telo za zaobljanje in STEP. Odprtina 0 izpusti reze, ki jo potrebujejo: z {{ui:prop.boxFrameZ}} na 0 postane kvader kvadratna cev. Tudi {{ui:shape.roundedBox}} je lahko okvir: zaobljenje vogalov zaobli navpične zunanje robove okvirja, zaobljenje vrha in dna zunanje robove okoli vrha in dna, vsaka odprtina pa ostane vsaj toliko stran od stranic, vrha in dna. Poleg točke vogala točka spredaj nastavi zaobljenje zgornjih robov; pri navadnem {{ui:shape.box}} ga prvi poteg spremeni v {{ui:shape.roundedBox}}. V lastnostih navadne oblike {{ui:shape.box}} naredita {{ui:prop.cornerFillet}} in {{ui:prop.topBottomFillet}} isto kot obe piki, le s številom. Vogali vseh treh odprtin, na vseh šestih ploskvah, se zaoblijo hkrati: kot zunanji vogali, dokler je {{ui:prop.boxFrameInnerLinked}} vklopljeno; izklopljeno jih {{ui:prop.boxFrameInnerRadius}} zaobli posebej, vsako odprtino največ do polovice njene ožje stranice. Z {{ui:prop.boxFrameInnerEach}} dobi vsaka odprtina svoj drsnik: zgoraj in spodaj, spredaj in zadaj, levo in desno. Pri kvadratni cevi, torej ko je {{ui:prop.boxFrameZ}} 0 in so vogali zaobljeni, {{ui:prop.boxFrameEven}} ohranja steno pri vogalih enako debelo kot ob stranicah, stena pa je takrat lahko tanjša od vrednosti {{ui:prop.cornerFillet}}; izklopljeno ni nikoli tanjša.

{{ui:shape.polygon}} ima pod {{ui:prop.sides}} drsnik {{ui:prop.cornerFillet}} in vlečno točko na modelu, tako kot {{ui:shape.roundedBox}}. Isti polmer velja za vse vogale, pri poljubnem številu stranic. Podan je v milimetrih, zato raztegnjen večkotnik obdrži okrogle vogale; največja vrednost je tam, kjer se sosednji zaobljitvi srečata, 0 pa je navaden večkotnik.

{{ui:prop.polygonFlat}} zasuka mnogokotnik za pol stranice, tako da je spredaj ravna stranica namesto vogala. Dolžina in širina se merita na okvirju okoli mnogokotnika: osemkotnik se ga sicer dotika s štirimi vogali, zato obe meri tečeta od vogala do vogala; z vklopljenim stikalom se ga dotika s štirimi ravnimi stranicami in obe meri tečeta od stranice do stranice, kar je mera ključa. Šestkotnik ima nato ravni stranici spredaj in zadaj namesto levo in desno. Ob preklopu ostane telo takšno, kot je, številki pa se spremenita z njim.

## Vse oblike na en pogled

Vse oblike iz knjižnice v svojih razdelkih, vsaka s sliko in imenom. Gumb nad pregledom ga natisne samostojno ali shrani kot PDF; na izpisu je pod vsako obliko črta za lastne opombe.

Vse oblike z vsako nastavitvijo, njenim razponom in učinkom so tudi v [katalogu oblik (PDF)](https://layerling.com/downloads/layerling-shapes-sl.pdf).

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.box}} | Pravokoten kvader za stene, plošče in ohišja. Vklopi možnost {{ui:prop.boxFrame}} za odprt okvir iz 12 palic ali zaobli robove z možnostjo {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | Kvader, katerega stranski, zgornji in spodnji robovi so že zaobljeni. Z možnostma {{ui:prop.cornerFillet}} in {{ui:prop.topBottomFillet}} zmehčaš robove ali pa z {{ui:prop.boxFrame}} ustvariš zaobljen okvir. |
| {{ui:shape.cylinder}} | Okrogel steber, ploščica ali čep. Zmanjšaj vrednost {{ui:prop.cylinderAngle}} pod 360°, da iz njega izrežeš izsek kot kos torte. |
| {{ui:shape.shapedCylinder}} | Valj, katerega vrh in dno se izbočita navzven v kupole ali ukrivita navznoter v sklede in leče. {{ui:prop.shapedOpening}} ga spremeni v obroč. |
| {{ui:shape.slot}} | Zaobljena palica ali podolgovata luknja s polkrožnima koncema, priročna tudi za ščitnike jermenov. {{ui:prop.slotSmallEnd}} zoži en konec, pri čemer {{ui:prop.slotCentreDistance}} ostane enaka. |
| {{ui:shape.ellipse}} | Ovalen steber ali ploščica, katerih dolžino in širino nastaviš ločeno. |
| {{ui:shape.polygon}} | Pravilna prizma s 3 do 24 stranicami za trikotnike, ležišča za šestrobo matico in večkotne stebričke. {{ui:prop.polygonFlat}} obrne ravno stranico naprej. |
| {{ui:shape.wedge}} | Pravokotni trikotni klin za rampe, opornike in poševne nosilce. Vnesi {{ui:prop.wedgeAngle}} in višina se samodejno prilagodi pri enaki širini. |
| {{ui:shape.cove}} | Vdolbena ukrivljena letev, ki zaobli notranji kot ob stiku dveh sten. {{ui:prop.coveLand}} prireže tanke robove v ravnino, da se lepše natisnejo. |
| {{ui:shape.profileBar}} | Nosilec s prerezom I, T, U, C, Z, L, DIN letve, profila z utorom ali vložka za utor, izbran pod {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | Polna krogla za gumbe, kroglične zglobe in okrogle zaključke. |
| {{ui:shape.cone}} | Koničast ali prisekan stožec za lijake, nogice in šobe. Pusti {{ui:prop.topRadius}} na 0 za ostro konico ali vrednost povečaj za raven vrh. |
| {{ui:shape.curvedCone}} | Stožec, katerega stena se ukrivlja navznoter kot trobenta ali navzven kot kupola, oblikovan z {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | Piramida s 3 do 24 stranicami, katere osnova ostane enakostranična ob spremembi {{ui:prop.sides}}. Dvigni {{ui:prop.topWidth}} nad 0 za raven vrh. |
| {{ui:shape.trapezohedron}} | Oblika dragulja ali igralne kocke s 6 do 48 rombastimi ploskvami, ki začne kot desetstrana kocka. {{ui:prop.trapezohedronTopFlat}} in {{ui:prop.trapezohedronBottomFlat}} odrežeta izbrano konico naravnost. |
| {{ui:shape.gemstone}} | Okrasni kamen z okroglim, smaragdnim, princess, kapljičnim, markiznim ali kabošon brusom. Vklopi {{ui:prop.gemFlatBack}}, da spodnjo stran poravnaš za lepljenje in tisk brez podpor. |
| {{ui:shape.roof}} | Dvokapna streha, ki leži ravno na svoji osnovi. Povleci zgornjo ročico za spremembo višine slemena, medtem ko osnova ostane na plošči. |
| {{ui:shape.roundRoof}} | Polvalj, položen na ravno stran, za loke, predore in zaobljene pokrove. |
| {{ui:shape.halfSphere}} | Kupola na ravni osnovi za nogice, gumbe in zaobljene pokrovčke. |
| {{ui:shape.paraboloid}} | Gladka kupola, ki se zoži v zaobljeno konico, uporabna za reflektorje, konice in nogice. |
| {{ui:shape.head}} | Gladek model glave in čelade brez obraznih potez za cosplay čelade ali stojala. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} in {{ui:prop.headTop}} ga oblikujejo od jajca do valja. |
| {{ui:shape.egg}} | Polno jajce ali dve votli polovici za tisk, ki se pod {{ui:prop.eggParts}} privijeta, natakneta, zaskočita, odpreta na tečaju ali razcepita. {{ui:prop.eggBase}} mu omogoča, da stoji pokonci. |
| {{ui:shape.torus}} | Okrogel obroč za ročaje, tesnila in ušesa. {{ui:prop.torusTube}} določa debelino obroča, {{ui:prop.torusHollow}} pa ga spremeni v votlo cevasto obliko. |
| {{ui:shape.sector}} | Ploski krožni izsek, lok obroča ali ukrivljen utor, izrezan z {{ui:prop.sectorAngle}}. Dodaj {{ui:prop.innerDiameter}} za obročasti izsek in {{ui:prop.sectorEndRadius}} za zaoblitev koncev. |
| {{ui:shape.arrow}} | Ploska puščica za označevanje smeri na gumbih, pokrovih in ohišjih. Preklopi {{ui:prop.arrowStyle}} med {{ui:arrow.straight}} in {{ui:arrow.curved}} ali dodaj {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.loft}} | Gladek prehod med dvema različnima obrisoma, na primer iz kvadrata v krog za cevne nastavke. Nastavi {{ui:prop.loftWall}} za votel kanal in {{ui:prop.loftSmooth}} za S-krivuljo. |
| {{ui:shape.tube}} | Ravna votla cev ali puša z okroglim, kvadratnim, šestkotnim ali osemkotnim prerezom. Vnesi kateri koli dve vrednosti od {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} in {{ui:prop.bentTubeWall}}, tretja pa se izračuna sama. |
| {{ui:shape.bentTube}} | Cev ali U-kanal iz do dvanajstih ravnih delov in kolen za napeljave in kable. U-kanal lahko dobi tudi {{ui:prop.uChannelLid}}. |
| {{ui:shape.channelTee}} | U-kanal z odcepom in konci z lastovičjim repom, ki se zaskočijo na druge kanale. {{ui:prop.channelBranch}} na ravnem U-kanalu da isti kos. |
| {{ui:shape.pipeFitting}} | Koleno (15° do 180°), spojka, T-kos, Y-odcep (30° do 60°), križni kos, dvojni Y-odcep ali dvojno koleno za odsesavanje in adapterje cevi z objemko ({{ui:pipeFitting.connection.socket}}) ali nastavkom ({{ui:pipeFitting.connection.spigot}}) v poljubnih velikostih. |
| {{ui:shape.vase}} | Posoda z lastnim obrisom, rebri, zasukom in površinskimi vzorci za vaze in košarice. Vklopi {{ui:prop.vaseVaseMode}} za enostensko spiralno tiskanje. |
| {{ui:vase.purposePot}} | Cvetlični lonec z odprtinami {{ui:prop.vaseDrainHoles}} na dnu ter po želji ujemajočim elementom {{ui:prop.vaseSaucer}}, notranjim lončkom ali stenskim nosilcem. |
| {{ui:prop.vaseLamp}} | Senčnik za tisk brez podpor v obliki stožca, zvona, kupole, svetilke ali bobna z držalom za grlo ali podstavkom. {{ui:prop.vaseLampBulb}} preveri, ali gre žarnica noter. |

**{{ui:library.section.holes}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.counterbore}} | Stopničast izrez {{ui:inspector.hole}}, ki skrije vijak z valjasto glavo (DIN 912) pod površino. Izberi {{ui:prop.screwHoleSize}} ali vklopi {{ui:prop.screwHoleSlot}} za prostor za nastavitev. |
| {{ui:shape.countersink}} | Stožčast izrez {{ui:inspector.hole}}, ki vijak z ugreznjeno glavo (DIN 7991) poravna s površino. Vklopi {{ui:prop.screwHoleBothSides}} za grezenje plošče z obeh strani. |
| {{ui:shape.teardrop}} | Prečni vijačni izrez {{ui:inspector.hole}} s koničastim vrhom pod kotom 45°, da se vodoravne luknje natisnejo čisto brez povešanja in podpor. |
| {{ui:shape.port}} | Izrez za ploščo {{ui:inspector.hole}} za priključke USB, HDMI, DisplayPort, RJ45, avdio, stikalne gumbe, XT60 ali D-Sub. Izberi {{ui:prop.portPreset}} in dodaj {{ui:prop.portClearance}}, da se vtikači prilegajo natisnjenim stenam. |
| {{ui:shape.keyhole}} | Izrez v obliki ključavnice {{ui:inspector.hole}} za zadnjo stran dela, da ga natakneš na stenski vijak ali žebelj in lepo visi ob steni. |
| {{ui:threadInsert.title}} | Naravnost v izbrano telo vreže slepo luknjo, ki ustreza medeninastemu navojnemu vložku za vtalitev. Izberi {{ui:threadInsert.size}} in klikni na ploskev za namestitev. |
| {{ui:magnetPocket.title}} | Naravnost v izbrano telo vreže ugreznjen žep za okrogel magnet z manjšo vdolbino za lepilo spodaj. Izberi {{ui:magnetPocket.size}} in klikni na ploskev za namestitev. |
| {{ui:drillJig.title}} | Naredi natisnjeno ploščo z vodilnimi luknjami, da luknje ene ploskve izvrtaš v les ali kovino. Klikni ploskev in izberi {{ui:drillJig.size}}; samo telo se ne spremeni. |

**{{ui:library.section.connections}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.thread}} | Ustvari navojno palico, vijak, matico ali navojni izrez {{ui:inspector.hole}} v metričnih, colskih, cevnih ali stekleničnih merah pod {{ui:inspector.threadRole}}. Dodaj {{ui:prop.clearance}}, da se natisnjeni navoji gladko vrtijo. |
| {{ui:shape.washer}} | Ploska okrogla podložka po ISO 7089 za porazdelitev sile vijaka ali razmik med deli, nastavljena prek {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | Izbočena podložka z robom, ki ugreznjenemu vijaku daje čisto ležišče na lesu ali ploščah, določena z {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | Vrtljivi gumb za ročno privijanje kupljenega vijaka, matice, vložka ali gredi. Zunanjo obliko izberi pod {{ui:prop.turningKnobGrip}}, ležišče za vezni element pa pod {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | V enem kosu natisnjen tečaj z zatičem, brez zatiča, stožčasti, snemljivi ali zaskočni z izbirnimi luknjami za vijake. {{ui:prop.hingeClearance}} ohranja gladko gibanje, {{ui:prop.hingeAngle}} pa prikaže zlaganje. |
| {{ui:shape.foldingHandle}} | V enem kosu natisnjen zložljiv ročaj, ki se pod {{ui:foldingHandle.mount}} zloži ravno ob steno ali v ugreznjeno vdolbino. {{ui:foldingHandle.play}} določa, kako zlahka se zglob sprosti. |
| {{ui:shape.dovetail}} | Drsni lastovičji spoj, ki poveže dva dela v eni smeri. Podvoji ga kot {{ui:inspector.hole}} z {{ui:prop.dovetailClearance}}, da izrežeš ujemajoči utor. |
| {{ui:shape.pipeClamp}} | Objemka, ki drži eno ali dve cevi oziroma kabla. Preklapljaj {{ui:pipeClamp.parts}} med {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} in {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.screwBoss}} | Okrogel stebriček s posneto luknjo za vtalne vložke ali samorezne vijake v notranjosti ohišij. Izberi {{ui:prop.screwBossFastener}} in dodaj {{ui:prop.screwBossGussets}} za ojačitev visokih stebričkov. |
| {{ui:shape.snapFit}} | Prožna zaskočna kljukica z ujemajočim se zapahom, da se pokrovi zaprejo brez vijakov. Izberi {{ui:prop.snapFitPart}} za obe ali eno polovico in uporabi {{ui:prop.snapFitRetainAngle}} za trajno ali snemljivo zapiranje. |
| {{ui:shape.latch}} | Zunanji zapah za škatlo iz dveh stenskih zatičev in zaskočne sponke. Izberi {{ui:prop.snapFitPart}} za oba skupaj ali ločeno in prilagodi režo pokrova z {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | Ravna ojačitvena rebra ali trikotna kotna opornica za utrjevanje tankih sten in dna. Vklopi {{ui:prop.ribFoot}} za širšo peto proti zvijanju. |
| {{ui:shape.panelScale}} | Razdelki in pokončne številke za čelne plošče v slogu {{ui:panelScale.type.dial}} ali {{ui:panelScale.type.linear}} pod {{ui:panelScale.type}}. Preklopi na {{ui:inspector.hole}} za poglobitev ter uporabi {{ui:panelScale.addShaftHole}} ali {{ui:panelScale.addSliderSlot}} za ustrezen izrez. |
| {{ui:shape.tyre}} | Pnevmatika za modele avtomobilov, tovornjakov in traktorjev. Izberi gotovo kolo v seznamu {{ui:wheel.preset}} ali vnesi pravo dimenzijo v polje {{ui:wheel.designation}} in izberi {{ui:wheel.scale}}, nato nastavi prerez, {{ui:tyre.tread}} in {{ui:tyre.text}}. Gumb {{ui:wheel.addRim}} vanjo položi ustrezno platišče. |
| {{ui:shape.rim}} | Platišče za pnevmatiko enakih mer: kraki ali disk pod nastavitvijo {{ui:rim.style}}, pesto z nastavitvama {{ui:rim.bolts}} in {{ui:rim.cap}} ter {{ui:rim.axle}} za okroglo os, os v obliki črke D, kvadratno ali šesterokotno os. Gumb {{ui:wheel.addTyre}} nanj položi ustrezno pnevmatiko. |

**{{ui:library.section.mechanics}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.spring}} | Vijačna, valovita ploščata ali urna spiralna vzmet za prožne natisnjene dele, izbrana pod {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Ustvari čelne, poševne, puščičaste, stožčaste in notranje zobnike, zobate letve, polže, polžasta kolesa ter zaporne zobnike pod {{ui:inspector.gearType}}. Zobniki v paru potrebujejo enak {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | Postavi ujemajoča se polža in ukrivljeno polžasto kolo že poravnana v ubiranju za kompaktne kotne pogone z velikim prestavnim razmerjem. |
| {{ui:shape.hirth}} | Ozobljena sklopna plošča, ki se zaskoči z obrnjeno kopijo same sebe pod določenimi koti. Preklopi {{ui:prop.hirthProfile}} na {{ui:hirth.profileSaw}} za enosmerno ragljo. |
| {{ui:shape.pulley}} | Jermenica za zobati jermen GT2/HTD/T5/AT5 ali klinasti jermen s prirobnicama, pestom in luknjo za gred motorja ali ležaj. Vrsto utora izberi pod {{ui:prop.pulleyGroove}}, ležišče ležaja pa dodaj pod {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | Vrvni škripec z okroglim žlebom in stranskima prirobnicama za vrvice, vrvi in pletenice, po želji z {{ui:prop.pulleyBearing}}. |
| {{ui:shape.knurl}} | Okrogel prijemalni valj z ravnimi, križnimi ali mehkimi okroglimi žlebovi za gumbe in ročaje orodja, izbran pod {{ui:prop.knurlPattern}}. |
| {{ui:shape.bearing}} | V enem kosu natisnjen drsni ležaj iz dveh ujetih obročev, ki se vrti brez podpor. Izberi {{ui:prop.bearingPreset}}, na primer 608, in prilagodi {{ui:prop.bearingClearance}} svojemu tiskalniku. |

**{{ui:library.section.machineParts}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.stepperMotor}} | Merilno točna predloga koračnega motorja NEMA 17 za snovanje nosilcev in ohišij. Preklopi jo v {{ui:inspector.hole}} z {{ui:stepperMotor.clearance}} in {{ui:stepperMotor.pilotReach}} za samodejni izrez odprtin. |
| {{ui:shape.linearRail}} | Vodilo MGN9 ali MGN12 v resnični velikosti z vozičkom za načrtovanje tiskalnikov in drugih strojev. Povleci voziček vzdolž vodila in katerega koli preklopi na {{ui:inspector.hole}}, da izreže svoje ležišče in luknje za vijake. |

**{{ui:library.section.systems}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.gridfinity}} | Modularne shranjevalne škatle, pladnji in osnovne plošče Gridfinity v mreži 42 mm z pregradami, etiketami, zajemalnimi robovi in zlagalnimi ustnicami, izbrane pod {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | Organizacijski vložek po meri z žepi, prerisanimi okrog orodja s fotografije ali iz SVG, pripravljen za predal ali osnovo {{ui:toolInsert.base.gridfinity}}. |
| {{ui:shape.sbcBoard}} | Merilno točne predloge za Raspberry Pi, ESP32, Arduino in podobne plošče za izdelavo ohišij. Kot {{ui:inspector.hole}} z {{ui:sbcBoard.reach}} priključki vrežejo odprtine naravnost skozi steno ohišja. |
| {{ui:shape.fan}} | Merilno točne predloge za radialne pihalnike in aksialne ventilatorje (kot sta 5015 ali 4010) za zračne kanale in nosilce. Nastavi kot {{ui:inspector.hole}} z {{ui:fan.inletReach}} in {{ui:fan.outletReach}} za izrez zračnih in vijačnih odprtin. |
| {{ui:shape.vesaPlate}} | Ploska montažna plošča s štiritočkovnim vzorcem VESA 75 × 75 mm ali 100 × 100 mm za monitorje in mini računalnike, izbrana pod {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | V enem kosu spiralno navita energijska veriga za vodenje gibljivih kablov z izbirnimi montažnimi konci. Izberi {{ui:energyChain.size}} in prilagodi {{ui:energyChain.pinPlay}}, da se členi prosto gibljejo. |
| {{ui:shape.drawerCabinet}} | Omarica za drobne dele s stenami, ki se natisnejo leže in vtaknejo druga v drugo, in s predali, ki se prilegajo. Izberi zunanjo mero in število predalov, pod {{ui:drawerCabinet.part}} pa, kaj želiš natisniti. |
| {{ui:shape.marbleTrack}} | Ravni, ukrivljeni ali spiralni odseki steze za frnikole in majhne avtomobilčke z luknjami za poravnalne zatiče v velikosti filamenta. |

**{{ui:library.section.wallSystem}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.skadis}} | Plošča s kavlji za luknjičasto steno z režami 5 × 15 mm v mreži 40 mm, gladka ali z J-kavljem, dvojno ročico, vilicami, polico ali zatiči pod {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} prepreči snemanje. |
| {{ui:shape.skadisBin}} | Zgoraj odprt zabojček za luknjičasto steno z zadnjimi kavlji, izbirnim držalom za nalepko, prijemalnimi zarezami in pregradami. Vklopi {{ui:prop.skadisSnapLock}}, da ostane na mestu, ko sežeš vanj. |
| {{ui:shape.skadisCup}} | Okrogel ali ovalen lonček za luknjičasto steno z zadnjimi kavlji za pisala, orodje ali razpršila. Nastavi {{ui:prop.skadisFloor}} na 0, da ga spremeniš v odprt obročasti nosilec. |
| {{ui:shape.skadisBoard}} | Natisljiva luknjičasta plošča z režami 5 × 15 mm v mreži 40 mm, stenskimi distančniki in lahkotnimi vzorci. Uporabi {{ui:prop.skadisSplit}}, kadar je plošča večja od tiskalne mize. |
| {{ui:shape.skadisRail}} | Hrbtna plošča z navpičnimi ključavničnimi režami v mreži 25 mm, ki zdrsne na okrogle ali osemkotne stenske čepe, izbrane pod {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | Posamezen 20-milimetrski okrogel stenski čep z ugreznjeno luknjo za vijak, ki se ujema z {{ui:shape.skadisRail}}. Privij ga na steno ali ploščo za obešanje dodatkov. |
| {{ui:shape.skadisOpenGrid}} | Modularna stenska plošča openGrid v mreži celic 28 mm z žepi za robne spojke. Izberi {{ui:skadis.openGridFull}} ali {{ui:skadis.openGridLite}} pod {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | Spredaj poravnana sponka, ki se zaskoči v 28-milimetrsko celico openGrid, da nanjo združiš lasten nosilec. Prilagodi jo plošči pod {{ui:prop.skadisOpenGridType}} z {{ui:skadis.openGridSnapFull}} ali {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | Dvostranska sponka, ki se zaskoči v robne žepe dveh sosednjih plošč openGrid in ju poveže rob ob robu. |
| {{ui:shape.skadisTClip}} | Četrt-obratni zapah za luknjičasto steno, ki se brez podpor zaklene skozi {{ui:shape.skadisTClipSeat}} v režo 5 × 15 mm. Izberi {{ui:skadis.tClipStandard}} ali {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | Ugreznjeno ležišče na tvojem delu, ki drži {{ui:shape.skadisTClip}}. Vklopi {{ui:prop.tClipSeatHole}} in nastavi {{ui:prop.tClipSeatWall}}, da združevanje samodejno izreže okroglo montažno luknjo. |
| {{ui:shape.skadisJoiner}} | Ploska hrbtna plošča z zatiči, ki zadaj premosti stik dveh luknjičastih plošč in ohranja njuno 40-milimetrsko mrežo poravnano. |
| {{ui:shape.skadisEdgeJoiner}} | Vitka C-sponka, ki zdrsne čez zunanji rob stika dveh luknjičastih plošč, ne da bi prekrila katero koli režo. |
| {{ui:shape.skadisSnapPeg}} | Posamezen zatič za luknjičasto steno z vgrajeno zgornjo vzmetjo, ki se zaskoči v režo 5 × 15 mm in ostane na mestu, ko snemaš predmete. |
| {{ui:shape.frenchCleat}} | Par poševnih stenskih letev, ki se zatakneta druga v drugo, tako da težki predmeti varno visijo in se snamejo naravnost navzgor. Izberi obe letvi ali eno polovico pod {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | U-profilni spojnik, ki poveže lesene ali natisnjene plošče v regal v obliki kota, T, križa, ravnine ali 3D-kota pod {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.text}} | 3D-napisi v vgrajenih ali lastnih pisavah. Vklopi {{ui:prop.textCurved}} za krožni lok ali {{ui:prop.textPath}} za postavitev besedila vzdolž poljubne krivulje. |
| {{ui:shape.braille}} | Dvignjene tipne Braillove pike po standardu ISO 17049 za nalepke in table. Vtipkaj besedilo in izberi pretvorbo pod {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | Pripravljen obesek za ključe ali prtljago z dvignjenim besedilom, robom in ušesom v natisljivih barvnih plasteh. Vklopi {{ui:nameTag.flush}}, da vse barve natisneš ravno z licem navzdol. |
| {{ui:shape.iconTag}} | Natisljiva značka ali obesek iz tvoje ikone SVG, PNG ali JPG v barvnih plasteh, z izbirnim številom kosov za zapolnitev tiskalne plošče. |
| {{ui:shape.qrCode}} | 3D QR-koda za povezave, prijavo v Wi-Fi ali vizitke, pripravljena za dvobarvni tisk. Izberi samo kodo, dvignjeno ali gravirano pod {{ui:qrCode.style}}. |
| {{ui:shape.lightLetters}} | Deli svetlobnega napisa iz besedila, ploskega telesa ali datoteke SVG: za vsako črko ohišje s prostorom za LED-trak in svetel pokrov. {{ui:lightLetters.cover}} določi, ali pokrov sedi na steni ali v njej; črke lahko poveže letev ali plošča. |
| {{ui:shape.tubeHolder}} | Odprt žleb za upogljivo silikonsko LED-cev, imenovano tudi neon flex: ob obrisu telesa ali SVG, ob odprti črti ali skozi črke besede. Poveš, kako velika je cev, koliko gleda ven in kako tesno se upogne; okno ti pove, katere kose odrezati. |

**{{ui:library.section.decorative}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.star}} | Večkraka zvezda za okraske, štampiljke in izreze. Spremeni {{ui:prop.starPoints}} in {{ui:prop.starInnerSize}} za prehod od ostrih žarkov do čokate značke. |
| {{ui:shape.heart}} | 3D-srce za darila, obeske in intarzije. {{ui:prop.heartTipFillet}} zmehča ostro spodnjo konico, {{ui:editor.tool.cookieCutter}} pa ga spremeni v modelček za piškote. |
| {{ui:shape.crescent}} | Polmesec za nakit, obeske in intarzije. {{ui:prop.crescentThickness}} naredi lok tanek ali poln, {{ui:prop.crescentTipFillet}} pa zaobli obe ostri konici. |
| {{ui:shape.patties}} | Plošča s ponavljajočimi se luknjami ali dvignjenimi liki (satovje, mreža, črte, srca) za šablone, rešetke in štampiljke. Izberi {{ui:prop.pattiesPattern}} in {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | Natisljiv okvir z zadnjo stopničko, hrbtno ploščo, stojalom ali stenskim obešalom za fotografije in litofane. |
| {{ui:shape.lithophane}} | Fotografija kot tanka plošča, ki pokaže sliko, ko skoznjo sije svetloba: ravna, ukrivljena, kot okrogla svetilka ali kot laterna s štirimi stranicami. {{ui:lithophane.load}} naloži tvojo fotografijo, kartica pa takoj pokaže, kakšna je osvetljena. |
| {{ui:shape.lithophaneStand}} | Letev z režo za ravno litofanijo oziroma okrogel ali kvadraten podstavek svetilke, s prostorom za čajno LED-lučko ali grlo E27 ali E14. |

**{{ui:library.section.helpers}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:shape.ruler}} | Aktivno merilno ravnilo, ki neposredno v pogledu prikazuje in ureja mere dotikajočih se oblik ter se nikoli ne izvozi. Postavi ga pokonci za merjenje višin. |

**{{ui:library.section.architecture}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:archPart.cat.cottage}} | Angleška podeželska vrata, okna z rombastimi svinčenimi letvicami, deljena hlevska vrata, polkrožne frčade in kamniti dimniki za modelne hiše v merilih železniških maket. |
| {{ui:archPart.cat.klinker_stadthaus}} | Opečnata mestna okna, uvozna vrata, izložbe, opečnati loki in zidne kape za makete. {{ui:archPart.addCutout}} doda ujemajočo se stensko odprtino. |
| {{ui:archPart.cat.viktorianisch}} | Viktorijanska dvojna ločna okna, dvižna okna, angleške izložbe, arkade in pravokotni izzidki za zgodovinske modelne stavbe. |
| {{ui:archPart.cat.industrie}} | Litoželezna tovarniška okna, tovarniška vrata, drsna vrata, žagasta strešna okna in votli dimniki za industrijske modele. {{ui:archPart.addCutout}} doda ujemajočo se stensko odprtino. |
| {{ui:archPart.cat.western}} | Nihajna vrata za saloon, lažna pročelja, verandna vrata z nadstreškom in okna s trikotnim čelom za vestern diorame. |
| {{ui:archPart.cat.gotik}} | Gotska šilastoločna okna s krogovičjem, dvojna lancetna okna, rozete, portali s čelom, strelne line in bruhalniki za gradove in cerkve. |
| {{ui:archPart.cat.schilder}} | Zgodovinski viseči gostilniški izveski na konzoli, grbovni ščiti, vestern table na vislicah in trgovske table s tvojim napisom. Vklopi {{ui:archPart.textBothSides}} za dvostranske viseče table. |
| {{ui:archPart.cat.klassisch}} | Klasična evropska ločna okna, okna s polkni in cvetličnimi koriti, okrogla okenca, kasetirana vrata, skedenjska vrata in izzidki. {{ui:archPart.addCutout}} doda ujemajočo se stensko odprtino. |
| {{ui:archPart.cat.dach}} | Dvokapne, trikotne, banjaste in enokapne strešne frčade ter votel dimnik, ki sedejo naravnost na poševne strehe. Naklon strehe prilagodiš z {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | Celotna streha za modelno hišo v dvokapni, štirikapni, čopasti, mansardni, lomljeni ali enokapni izvedbi pod {{ui:houseRoof.type}}, zasnovana za ploski tisk brez podpor. |
| {{ui:shape.corrugatedSheet}} | Valovita kovinska strešna kritina in obloga v obliki valov, trapeza, reber, R-panela, Ag-panela ali stoječega zgiba pod {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | Plosk okenski okvir z enakomerno razporejeno mrežo okenc v milimetrih za makete stavb. |
| {{ui:shape.cagedLadder}} | Pokončna pritrjena lestev za modelne silose, cisterne in industrijske stene, z izbirno zaščito {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | Kratke vhodne stopnice za modelne stavbe z zgornjim podestom in izbirnimi ograjami, v izvedbi polnega betona ali odprtega lesa pod {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | Industrijski pohodno-rešetkasti podest z ograjami za vsak rob posebej in izbirnimi odprtinami za lestev, v reliefnem ali odprtem paličnem slogu pod {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | Deli antenskega stolpa, ki se prilegajo drug na drugega: palični odsek, vrh s tulcem za cev, temeljna plošča in vrhnja plošča. |

**{{ui:library.section.bricks}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:brick.entry.plate}} | Ploska gradbena plošča višine 1 plošče (3,2 mm) s čepki zgoraj in prijemalnimi cevkami spodaj za tla in tanke plasti. |
| {{ui:brick.entry.tile}} | Gladka ploščica višine 1 plošče brez zgornjih čepkov za zaključena tla, vrhove in čiste robove. |
| {{ui:brick.entry.jumper}} | Ploska zamaknjena plošča, katere zgornji čepki sedijo na sredini med mesti mreže, tako da se zgornje kocke zamaknejo za pol čepka. |
| {{ui:brick.entry.corner}} | Kotna plošča v obliki črke L, ki čisto pelje stene in robove okrog kotov 90°. |
| {{ui:brick.entry.baseplate}} | Velika ploska osnovna plošča 16 × 16 čepkov s polno spodnjo stranjo, ki leži neposredno na mizi. |
| {{ui:shape.brick}} | Standardna kocka višine 3 plošč (9,6 mm) na mreži čepkov 8 mm. Nastavi {{ui:brick.play}}, da se natisnjene kocke na tvojem tiskalniku ravno prav oprijemajo. |
| {{ui:brick.entry.slope}} | Klasična 45° strešna poševna kocka z eno zgornjo vrsto čepkov za poševne strehe in prirezane robove. |
| {{ui:brick.entry.slopeFlat}} | Blago nagnjena poševna kocka za nizke strehe, rampe in pokrove motorjev. |
| {{ui:brick.entry.slopeSteep}} | Visoka strma poševna kocka (višina 6 plošč) za ostre zatrepne stene, stolpe in strme stene. |
| {{ui:brick.entry.slopeInverted}} | Obrnjena poševna kocka, katere poševna stran teče navznoter spodaj za previse, loke in ladijske trupe. |
| {{ui:brick.entry.ridge}} | Dvostranska poševna slemenjak kocka, ki zapre vrh na stiku dveh strešnih poševnin. |
| {{ui:brick.entry.round}} | Valjasta okrogla kocka višine 3 plošč za stebre, stolpe in rezervoarje. |
| {{ui:brick.entry.roundPlate}} | Tanka okrogla plošča višine 1 plošče za luči, gumbe in okrogle plasti. |
| {{ui:brick.entry.cone}} | Zožena okrogla stožčasta kocka s čepkom na vrhu za zvonike, rakete, dimnike in konice. |
| {{ui:brick.entry.arch}} | Ločna kocka z ukrivljeno odprtino spodaj za mostove, vrata in arkade. |
| {{ui:brick.entry.steps}} | Stopničasta kocka, ki se proti zadnji strani dviga po eno vrsto čepkov naenkrat za miniaturna stopnišča. |
| {{ui:brick.entry.gutter}} | Kocka brez čepkov z vzdolžnim žlebom na vrhu za strešne žlebove, steze ali vodila kablov. |
| {{ui:brick.type.figure}} | Enodelna figurica iz kock, ki stoji na dveh čepkih in ima nos na sprednji strani. Spremeni {{ui:brick.plates}}, da narediš otroka ali odraslega. |
| {{ui:brick.type.movingFigure}} | Štiridelna figurica, položena ravno za tisk, katere glava se vrti in roke mahajo, ko jo sestaviš s klikom. Prilagodi {{ui:brick.play}}, da bodo zaskočni zglobi tesnejši ali ohlapnejši. |
| {{ui:brick.entry.pinHole}} | Nosilna kocka z vodoravnimi okroglimi luknjami vzdolž strani za osi in vezne zatiče. |
| {{ui:brick.entry.large}} | Kocka v dvojnem merilu (razmik čepkov 16 mm) za velike, priročne bloke in trdne gradnje. |
| {{ui:brick.entry.mini}} | Mini kocka v polovičnem merilu (razmik čepkov 4 mm) za kompaktne mikromodele in drobne podrobnosti. |

**{{ui:library.section.bricksBuild}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:brick.entry.window}} | Visok okenski okvir širine 4 čepkov (višina 9 plošč), ki se zaskoči naravnost v stene iz kock. |
| {{ui:brick.entry.windowWide}} | Širok okenski okvir širine 6 čepkov (višina 6 plošč) za široka pročelja hiš in izložbe. |
| {{ui:brick.entry.door}} | Polnovisok vratni okvir širine 4 čepkov (višina 18 plošč), skozi katerega lahko stopijo figurice. |
| {{ui:brick.entry.fence}} | Letvasta ograja širine 4 čepkov (višina 3 plošč) za ograje, dvorišča in balkone. |

**{{ui:library.section.bricksMotion}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:brick.entry.gear}} | Majhen zobnik velikosti 2 čepkov (16 zob) s križno luknjo za os, ki se ubira na mreži čepkov. Z {{ui:prop.boreRotation}} poravnaš zobe na osi. |
| {{ui:brick.entry.gearMedium}} | Srednji zobnik velikosti 3 čepkov (24 zob) s križno luknjo za os; dva takšna zobnika se čisto ubirata na razdalji 3 čepkov. |
| {{ui:brick.entry.gearLarge}} | Velik zobnik velikosti 5 čepkov (40 zob) s križno luknjo za os za počasne pogone z velikim navorom. |
| {{ui:brick.entry.wheel}} | Kolo velikosti 3 čepkov s križno luknjo za os za vozila in jermenice, oblikovano za ploski tisk. |
| {{ui:brick.entry.axleHole}} | Plošča 2 × 2 z navpično luknjo za os na sredini med štirimi čepki, da gredi potekajo naravnost navzdol. |

**{{ui:library.section.bricksHinge}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:brick.entry.hinge}} | Kompaktna tečajna plošča 1 × 2; natisni dve, eno obrni in potisni skozi kos 1,75 mm filamenta kot os. |
| {{ui:brick.entry.hingeWide}} | Širša tečajna plošča 2 × 4 za težje pokrove, rampe in zložljive stene, povezana z osjo iz 1,75 mm filamenta. |

**{{ui:library.section.bricksAdapter}}**

| Oblika | Čemu je namenjena |
| --- | --- |
| {{ui:brick.type.studHoles}} | Mreža izrezov za čepke, ki jo združiš s poljubno ravno spodnjo ploskvijo, da se tvoja oblika zaskoči na kocke. |
| {{ui:brick.type.undersideHole}} | V enem koraku izreže v tvojo obliko celotno votlo spodnjo stran gradbene plošče skupaj s prijemalnimi cevkami. |
| {{ui:brick.type.looseStuds}} | Mreža prostih čepkov brez osnovne plošče, ki jo postaviš in združiš na poljubno ravno zgornjo ploskev, da se kocke pritrdijo nanjo. |

## Nastavitve oblike

Ko je oblika izbrana, se desno pokažejo njene nastavitve. Čisto na vrhu je ime; s svinčnikom ob njem ({{ui:outliner.rename}}) vpišeš novo. [[Enter]] ga sprejme, [[Esc]] prekine, prazno ime pa vrne privzeto ime oblike. Bolj desno ključavnica zaklene obliko pred nehotenim premikanjem in oko jo skrije. Puščica čisto levo zloži nastavitve do naslovne vrstice. Kartice pod tem se odprejo in zaprejo s klikom na njihov naslov ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} in kartice posebnih oblik); layerling si zapomni, katere si pustil odprte, za naslednjo obliko in naslednji obisk.

Nastavitve so zasidrane ob desnem robu. Če kaj zakrivajo, jih povlečeš stran za naslovno vrstico; potem lebdijo tam, kjer jih spustiš, tudi pri naslednji obliki. Če jih spet odložiš zgoraj desno ali dvokliknes naslovno vrstico, se spet zasidrajo. Dokler lebdijo ali so zložene, se korak mreže spodaj v nastavitvah premakne spodaj desno na delovno površino.

![Nastavitve valja: telo ali luknja, premer in višina kot številka in kot drsnik.](shot:editor-overview)

- **{{ui:inspector.solid}} ali {{ui:inspector.hole}}:** Telo ostane, luknja odvzame material. Klik na {{ui:inspector.solid}} odpre barve; lastne barve, ki jih tam zmešaš, so potem pripravljene pod {{ui:inspector.recentColors}}, zadnjih osem. Več v poglavju [Telesa in luknje](chapter:solids-and-holes). Bucika v vrsti {{ui:inspector.keptColors}} obdrži izbrano barvo za vedno: stoji v svoji vrsti, novejše barve je nikoli ne izrinejo, in z isto buciko jo spet izpustiš; v tem brskalniku se ohrani do 21 barv.
- **{{ui:inspector.transparent}}:** Tako vidiš skozi telo, na primer da prepoznaš obliko za njim.
- **{{ui:inspector.finish}}:** Spodaj pri barvah, za modele za ogled: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}}, {{ui:finish.stone}} ali {{ui:finish.glow}}, kot da telo sveti od znotraj. Barva ostane tvoja: siva kovina je videti kot jeklo, zlata kot medenina; les kaže letnice po dolžini, kamen pegasto zrnatost z žilami. Pod njimi {{ui:inspector.finishPresets}}, kot so {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} ali {{ui:finishPreset.oak}}, z enim klikom nastavijo videz in ustrezno barvo. {{ui:finish.standard}} videz odstrani. Velja samo za prikaz, kot {{ui:inspector.transparent}}: tisk, barva v datoteki in vsak izvoz ostanejo, kot so.
- **{{ui:inspector.multicolor}}:** Za skupino ali sveženj; [[Shift]]+[[M]] ga preklopi. Ko je vklopljeno, vsak del skupine pokaže svojo barvo, tudi v skupini, ki je z luknjami izračunana v eno telo (stene, ki jih luknja pusti, prevzamejo barvo telesa, v katero je bila izrezana). Kjer dva dela skupine ležita poravnano drug na drugem, dobi prekrivanje barvo dela, ki je v seznamu predmetov višje; v svežnju se tam pokaže manjši del. Če za skupino izbereš barvo, to izklopi stikalo in pobarva celotno skupino; deli pod tem obdržijo svoje barve, zato se ob ponovnem vklopu vrnejo. Sveženj ima stikalo na začetku vklopljeno, in ko ga izklopiš, se sveženj prikaže in izvozi v eni barvi. Skupina samo iz teles, ki jo na novo narediš, ima stikalo na začetku izklopljeno in se prikaže kot eno telo; prej narejene skupine še naprej kažejo barve svojih delov. Če ga pri skupini vklopiš, imajo stikalo na začetku vklopljeno tudi skupine, ki jih narediš potem, dokler ga pri kateri skupini spet ne izklopiš; brskalnik si to zapomni. Pri izvozu 3MF vsak del obdrži svojo barvo, tako da rezalnik dele dodeli različnim filamentom; OBJ nosi barve v točkah, na meji dveh barv torej malo manj natančno. Pod stikalom {{ui:inspector.partColors}} našteje dele skupine ali svežnja, ki so telesa (pri več kot 12 seznama ni; luknje so izpuščene, skupina, izračunana v eno mrežo, pa jih nima), vsakega z barvnim kvadratkom: en izbor prebarva samo ta del, ne da bi odprl skupino, in je en korak razveljavitve. {{ui:editor.tool.bundle}} v več barvah, ki ga združiš z uvoženimi telesi ali z izrezi, obdrži svoje barve: skupina se začne z vklopljenim stikalom. Enako velja za skupino, v kateri je pobarvano telo.
- **{{ui:inspector.properties}}:** Mere in vse, kar spada k tej obliki. Pri valju na primer premer, višina in število stranic. Pri okrogli cevi ali obroču {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (za pušo na gredi znane mere) in debelina stene: kateri koli dve dasta tretjo, v katerem koli vrstnem redu ju vpišeš. Zadnja vpisana vrednost ostane, tretja sledi: stena 1 mm in nato zunanji premer 30 mm dasta notranji premer 28 mm. Dokler nisi vpisal nobene, velja: zunanji premer obdrži izvrtino in spremeni steno, notranji premer obdrži zunanjega in spremeni steno, izvrtina, širša od cevi, pa poveča zunanji premer za steno. Dolžina cevi je njena višina. Cev, ki ni okrogla, ker si povlekel eno od njenih stranic, ima namesto enega zunanjega premera stranici Dolžina in Širina; tam stena ostane, ko spremeniš širino. Pod {{ui:prop.bentTubeProfile}} in {{ui:prop.bentTubeInnerProfile}} ravna cev zunaj ali znotraj sprejme tudi {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} ali {{ui:bentTube.profileOctagon}} (merjeno po ključni meri), ali {{ui:bentTube.innerNone}} za polno palico, prav tako kot {{ui:shape.bentTube}}. Tudi tam notranja mera, širša od cevi, cev poveča za steno. Pri zobniku zobje, pri vzmeti ovoji. Vrednost, ki si jo premaknil stran od privzete, dobi ob imenu majhno puščico: klik vrne natanko to vrednost, ne glede na to, kaj si medtem še naredil, drugače kot Razveljavi. Enako stori dvoklik na drsnik, tu in pri drsnikih v delovnih nastavitvah. Drsnik za dolžino se, ko ga vlečeš z miško, pripne na korak mreže, zato višina izide v celih milimetrih (ne pri izklopljeni mreži in ne pri kratkih drsnikih); vpisana vrednost in smerni tipki na drsniku ostaneta natančni. {{ui:inspector.saveDefaults}} spodaj naredi trenutne vrednosti začetne vrednosti te vrste oblike (isto kot {{ui:workspace.shapeDefaults}} v nastavitvah), {{ui:inspector.resetDefaults}} pa se vrne na vrednosti programa. Z {{ui:prop.tubeBoreHole}} izvrtina šteje kot luknja, ko je cev združena v skupino: potem prereže tudi steno tistega, s čimer je cev združena, tako da se dve cevi v T-spoju odpreta druga v drugo. Upognjena cev z odprtino ima isto stikalo. Pri okrogli cevi z okroglo odprtino {{ui:prop.bellEnd}} razširi enega ali oba konca v natično objemko za drugo cev enakega zunanjega premera, z {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (iz izmerjene zračnosti tiskalnika) in notranjim 45° omejevalnim stožcem. Z objemko navzdol na plošči tiskanje ne potrebuje podpor zaradi 45° notranjega stožca, dobro pa se tiska tudi z objemko zgoraj; najprej natisni kratek preizkusni kos in upoštevaj, da natisnjeni spoji niso zagotovljeno zrakotesni.
- **{{ui:inspector.makeEllipse}}:** Samo pri valju. Valj je vedno okrogel: ima en premer in vsak ročaj spremeni obe strani hkrati. Za oval klikni to in postane {{ui:shape.ellipse}} – isto telo, katerega dolžino in širino nato nastaviš vsako posebej. Valja s posnetjem, zaokrožitvijo ali steno, ovitega, prirezanega ali združenega v skupino ter takega, ki je že spremenjen v mrežo, tako ni mogoče spremeniti; pri teh vzemi {{ui:shape.ellipse}} že na začetku.
- **{{ui:inspector.taper}}:** Zgoraj in spodaj različno velik, na primer za poševnino ali lijak. Z vklopljenim {{ui:inspector.keepProportions}} se dolžina in širina istega konca spreminjata skupaj v razmerju, ki ga imata, zato kvadratni vrh ostane kvadraten; zgornji in spodnji konec ostaneta ločena. Pri skupini vrednosti veljajo za vse dele skupaj; lastne vrednosti posameznega dela pokaže {{ui:group.edit}}. Namesto zgornjih mer lahko stranicam določiš kot z {{ui:prop.taperAngleWidth}} in {{ui:prop.taperAngleDepth}}. 0° je navpično; plus se navzgor širi, minus oži. Spodaj ostane enako, zgoraj se prilagodi, tudi če se višina pozneje spremeni. Ročno vpisana zgornja mera kot sprosti. Pri obrisih s poševnimi stranicami, na primer pri zvezdi, velja kot za najbolj zunanje točke.
- **{{ui:inspector.twist}}:** Zasuka zgornjo stran proti spodnji ali jo premakne vstran. Tako nastanejo zasukani stebri in nagnjeni stolpi. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Spusti vrh proti enemu koncu. {{ui:prop.slopeSide}} izbere konec, {{ui:prop.slopeEnd}} ali {{ui:prop.slopeAngle}}, kako nizko gre, in {{ui:prop.slopeCurve}}, ali vrh poteka naravnost (0), se izboči navzgor (nad 0) ali povesi (pod 0). Drugi konec obdrži višino telesa, razen če je {{ui:prop.slopeFrom}} nastavljen na {{ui:slope.from.middle}}: takrat se oba konca enakomerno spuščata od sredine. {{ui:prop.sideDrop}} zniža obe daljši stranici, sredina pa obdrži svojo višino. Ko je nastavljeno, je na vrhu nižjega konca oranžna pika; vleci jo gor in dol kot višino. Tako nastane streha, ki se po dolžini spušča, klančina ali poševno odrezan konec cevi.
- **{{ui:inspector.narrow}}:** Gledano od zgoraj enakomerno zoži obe dolgi stranici proti enemu koncu, tako da ta konec ostane na sredini. {{ui:prop.narrowSide}} izbere konec, {{ui:prop.narrowEnd}} njegovo širino (0 da konico), {{ui:prop.narrowStart}}, kje po dolžini se zoženje začne (0 % pri širokem koncu, 50 % na sredini), in {{ui:prop.slopeCurve}}, ali stranici potekata naravnost (0), se izbočita navzven kot ladijski premec (nad 0) ali sta potegnjeni navznoter (pod 0). Njegova oranžna pika je ob strani ozkega konca in se premika počez. Skupaj z {{ui:inspector.slope}} da premec ali sleme, ki se hkrati spušča in oži.

![Dva kvadra: zgornja ploskev modrega se spušča naprej, oranžni se zoži proti obema koncema.](shot:slope-and-narrow)

![Skupina iz oranžnega bloka, modrega čepa in luknje, izračunana v eno telo. Z Večbarvno ostane čep moder, blok oranžen, stene luknje pa prevzamejo barvo bloka.](shot:group-multicolor)

Zožanje in zasuk delujeta pri večini osnovnih oblik. Posebne oblike, kot so zobnik, navoj, vzmet, Gridfinity, tečaj, piramida, ukrivljena cev, kaplja, odprtina za priključek, udirki za glave vijakov, vaza, prehod, napis z imenom in ravnilo, ju nimajo: te oblike imajo svoje fiksne mere ali, kot piramida, že svojo zgornjo stran.

![Stožec, pri katerem sta bila spremenjena polmer zgoraj in višina: majhna puščica ob vsaki vrednosti jo vrne nazaj, spodnja gumba pa shranita ali ponastavita privzete vrednosti oblike.](shot:property-reset)

Ob imenu nastavitve majhen **i** ({{ui:inspector.showExplanation}}) odpre njeno razlago in jo spet zapre, zato razlage ne motijo, dokler jih ne zahtevaš. Kjer ta navodila govorijo o vrstici ali opombi pod nastavitvijo, je mišljena ta razlaga. Škatla Gridfinity zgoraj obdrži velikost, stene, dno in utore za prst, ostalo pa zloži v skupine, ki se odprejo na naslovu: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} in {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} si zapomni, kar si spremenil na tej obliki, kot začetek vsake nove oblike te vrste: mere, nastavitve oblike in njeno barvo. Valj pobarvaj zeleno in pritisni gumb, vsak valj, ki ga dodaš potem, bo zelen; druge vrste obdržijo svoje barve. {{ui:inspector.resetDefaults}} vrne vrsto na to, s čimer jo začne program. Katere vrste imajo lastne privzete vrednosti, je označeno v nastavitvah pod {{ui:workspace.shapeDefaults}}. Z njimi se začne tudi nov načrt, ki ga začneš na začetni strani; vrednosti si zapomni ta brskalnik.

Zožan ali nagnjen kvader, valj, elipsa, večkotnik, cev ali obroč obdrži svojo natančno obliko, prav tako kapsula, zvezda, srce, polmesec, krožni izsek, satovje, okenski okvir, lastovičji rep, zaobljen kvader brez zaobljenega zgornjega in spodnjega roba ter raven ali okrogel narebričen valj (njegovi posneti konci se zožijo skupaj z njim): posnetja in zaokrožitve gredo nanje kot na nespremenjeno obliko, izvoz STEP pa jih zapiše. To velja tudi za zasukano obliko: njen presek se natančno vrti z njo, stranice pa se enakomerno vijejo od spodaj navzgor.

{{ui:inspector.slope}} je na voljo pri kvadru, zaobljenem kvadru, valju, elipsi, večkotniku, cevi, obroču, klinu in okrogli strehi. Klin in okrogla streha ležita po svoji globini, zato se spuščata samo naprej ali nazaj. Spuščeno telo obdrži svojo natančno obliko, zato posnetja, zaokrožitve in izvoz STEP delujejo nanj kot na nespremenjeno obliko; spust skupaj z zožanjem, zasukom ali nagibom, spust od sredine, znižani stranici, kos valja ali zaobljen kvader, katerega nižji konec pušča premalo prostora za zaokrožitev vrha in dna, ostanejo na prikazni mreži.

{{ui:inspector.narrow}} je na voljo pri istih oblikah razen cevi in obroča, katerih stena bi postala počez tanjša kot po dolžini. Zožen kvader ter klin ali okrogla streha, ki se oži, spušča ali oboje, na enak način obdržijo natančno obliko. Ostalo za zdaj pokriva samo prikazna mreža: zožen valj, elipsa, večkotnik ali zaobljen kvader in kvader, ki se hkrati spušča in oži. Posnetja, zaokrožitve in izvoz STEP potem delujejo na tej mreži namesto na natančnem telesu.

Vpisovanje je natančnejše od vlečenja. Vsa številska polja sprejmejo navadno število, pri dolžini v milimetrih. Širina, dolžina, višina in premer sprejmejo tudi odstotke: kdor pri širini 40 mm vpiše »50 %«, dobi 20 mm. Odstotek stoji samostojno ali za oklepajem (»(40+10) %«); »10+10 %« se ne prebere, saj bi lahko pomenil 10,1 ali 11. Če želiš nekaj povečati za desetino, vpiši »110 %« ali »10*1,1«. Znajo tudi računati: »15*3«, »120-2*4« ali »(40+2)/2« dajo 45, 112 in 21; namesto * gre tudi x. Dolžino lahko vpišeš ali prilepiš tudi z enoto: »25 mm«, »2,5 cm«, »5/8 in« ali »1 ft 2 in« se pretvori v enoto polja, tudi znotraj računa (»1 in + 3 mm«); število brez enote velja v enoti polja. Račun si polje zapomni, v lastnostih kot v poljih za mere okoli označenega telesa: ko pozneje spet klikneš vanj, stoji namesto številke formula, dokler vrednost še ustreza, in jo spremeniš kar na mestu, iz »(140+2)/2« postane »(40+6)/2«. Če telo povlečeš za ročico ali ga spremeniš v velikosti, formula ne ustreza več in polje spet kaže samo številko. V številskem polju, v katerega si kliknil, miškino kolesce in tipki [[↑]] in [[↓]] spremenita vrednost za en korak, s [[Shift]] za večjega in z [[Alt]] za finejšega. V polju za velikost ali položaj [[Shift]] namesto tega skoči za korak mreže, pri izklopljeni mreži pa za deset korakov. Gre tudi brez klika v polje: pridrži miškin gumb na imenu vrednosti, na primer »Širina«, in povleci levo ali desno; vrednost se spreminja med vlečenjem, z istimi tipkami kot pri kolescu. V nastavitvah pod {{ui:workspace.measurement}} lahko vklopiš tudi {{ui:workspace.showFieldStepButtons}} za vidna gumba − in + ob številskih poljih v lastnostih in pri drsnikih oken orodij (v načinu {{ui:workspace.simpleMode}} sta vedno vidna). Klik spremeni dolžino za 0,1 mm, druga polja, kot so koti ali števila, pa za en lasten korak. Drži gumb, da vrednost teče naprej; ena razveljavitev vzame nazaj celoten pritisk. Tipke [[Shift]], [[Ctrl]] in [[Alt]] delujejo enako kot puščice. V oknu orodja puščične tipke na gumbu, ki je ena od več možnosti, izberejo naslednjo možnost; telo ostane, kjer je.

### Izbira barv

Klik na {{ui:inspector.solid}} v lastnostih telesa odpre barvno kartico z naslovom {{ui:inspector.color}}. Zgoraj pokaže šestnajstiško vrednost barve, ki jo ima telo zdaj. S klikom nanjo lahko vtipkaš ali prilepiš kodo barve, na primer #5EBDDB (delujeta tudi 5ebddb in kratka #5bd), in pritisneš [[Enter]]: telo dobi to barvo, ob več izbranih telesih pa jo dobijo vsa. [[Esc]] ohrani staro barvo. Pod njo so pripravljene barve palete; klik na eno pobarva telo in zapre kartico. Če s kazalcem pokažeš na barvno polje v paleti ali med shranjenimi oziroma nedavnimi barvami, telo to barvo takoj pokaže v predogledu, ne da bi se spremenilo, dokler ne klikneš.

{{ui:inspector.custom}} odpre izbirnik barv tvojega brskalnika, za lastno barvo. Kaj ponuja, je odvisno od brskalnika: v Chromu in Edgeu ima barvno polje, drsnik za odtenek, kapalko, ki vzame barvo s katerega koli mesta na zaslonu, in vrednost kot HEX, RGB ali HSL, med katerimi preklapljaš s puščicami ob njej. Barva velja, ko zapreš izbirnik ali klikneš zunaj njega.

Lastna barva, ki jo tam zmešaš, je potem pripravljena pod {{ui:inspector.recentColors}}, zadnjih osem. Bucika v vrsti {{ui:inspector.keptColors}} obdrži izbrano barvo za vedno: stoji v svoji vrsti, novejše barve je nikoli ne izrinejo, in z isto buciko jo spet izpustiš; v tem brskalniku se ohrani do 21 barv. Bucika je za lastne barve, barve palete so vedno tam. Ob več izbranih barvah ali pri luknji ni ene same barve, ki bi jo lahko obdržal.

Barve delovne površine v nastavitvah imajo svoj preprostejši izbirnik, z barvnim poljem, vrsto pripravljenih barv in poljem za šestnajstiško vrednost; glej [Nastavitve](chapter:view-and-workplane).

## Kako okroglo je okroglo? Število stranic

Okrogle oblike, kot so valj, stožec, cev, elipsa ali izvrtine, imajo v lastnostih stikalo {{ui:prop.sidesFollowSize}} in drsnik {{ui:prop.sides}}. {{ui:shape.torus}} ima dva drsnika: {{ui:prop.torusSides}} okoli obroča in {{ui:prop.torusSteps}} okoli cevi. Tudi tam sledita velikosti, dokler ju ne primeš, zato velik torus ne kaže robov. Ozadje: za prikaz ter za STL, 3MF in OBJ layerling krog nariše kot večkotnik iz mnogo majhnih stranic. Več stranic, bolj gladko, a več trikotnikov.

![Dva valja: oranžni z le 8 stranicami, modri gladek, v nastavitvah pa drsnik Stranice.](shot:side-count)

{{ui:prop.torusTube}} določa, kako debela je cev, gledano od zgoraj. Višina cev le stisne ali raztegne, zato plosk obroč obdrži luknjo; pri polovici zunanje mere se luknja zapre. Še debelejša cev je širša od obroča: torus ostane zunaj okrogel, namesto luknje pa ima zgoraj in spodaj vdolbino; pri celotni zunanji meri je krogla. Ko vlečeš ročaje, se cev skalira skupaj z obliko. Natančno telo za posnetja, zaokrožitve in STEP ostane le torus, katerega cev je tako debela, kot je torus visok.

{{ui:prop.torusAngle}} (od 1 do 360°) pusti samo del cevi: reža se odpre zgoraj in raste navzdol na obeh straneh enako, zato pri 180° ostane spodnja polovica, zgoraj ravna. Spodnji del ostane vedno, zato torus leži na plošči. {{ui:prop.torusRingAngle}} pusti samo del obroča, gledano od zgoraj od dvanajste ure v smeri urinega kazalca, z ravnimi konci; oba kota lahko združiš. {{ui:prop.torusHollow}} naredi cev votlo kot rešilni obroč, steno nastavi {{ui:prop.torusWall}} (na začetku 1 mm; sivo, dokler je cev polna).

**Kje je število stranic pomembno**

- **Pri izvozu za rezalnik** (STL, 3MF, OBJ). Valj z malo stranicami tam pride kot večkotnik.
- **Pri izračunu teles in lukenj.** Izvrtina, ki je izrezana iz luknje z malo stranicami, je v končnem delu oglata. To velja tudi za luknje za vijake.
- **V prikazu.** Veliko zelo finih oblik upočasni urejevalnik.

**Kje ni pomembno**

- **Pri izvozu STEP.** Zapiše okroglo obliko, ne večkotnika.
- **Pri posnetjih in zaokrožitvah** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}), dokler oblika ostane okrogla. To je tako, če nisi nastavil števila stranic, če je število vsaj tako visoko kot privzeta vrednost oblike ali če se večkotnik od kroga razlikuje za največ {{value:EXACT_ROUND_TOLERANCE}} mm. Privzeta vrednost je {{value:ROUND_FROM_SIDES}} stranic pri valju, elipsi, cevi in stožcu, {{value:ROUND_FROM_ROOF_SIDES}} pri {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} korakov pri {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} pri {{ui:shape.halfSphere}} in {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} stranic in {{value:ROUND_FROM_TORUS_STEPS}} korakov pri {{ui:shape.torus}} in {{ui:prop.quality}} {{value:ROUND_FROM_BENT_TUBE_QUALITY}} pri okrogli {{ui:shape.bentTube}}.
- **Pri navoju, vzmeti, poševnem ali puščičnem zobniku.** Robno orodje in izvoz STEP vzameta natančno telo; {{ui:prop.quality}} določa samo, kako fino je oblika narisana.

**Kje spet postane pomembno**

- **Pri posnetjih in zaokrožitvah oblike z malo stranicami.** Če število stranic nastaviš pod privzeto vrednost, robno orodje obravnava obliko tako, kot je narisana: valj s 6 stranicami ostane šestrobna palica, zaokrožitev pa teče okoli njenih šestih robov. Tako lahko zgradiš na primer žep za matico z zaobljenimi vogali. Za okroglo obliko pusti {{ui:prop.sidesFollowSize}} vklopljeno.

**Kako to uporabiš**

- **Pusti {{ui:prop.sidesFollowSize}} vklopljeno.** Potem layerling izbere število stranic glede na premer, tako da se večkotnik od pravega kroga razlikuje za največ {{value:ROUND_DEVIATION_TOLERANCE}} mm, kar je daleč pod tem, kar tiskalnik loči. Majhne oblike dobijo vsaj {{value:MIN_AUTOMATIC_SIDES}} stranic, velike več.
- **Manj stranic** vzameš, kadar namenoma želiš večkotnik (a za to je {{ui:shape.polygon}}) ali kadar urejevalnik postane počasen zaradi zelo veliko okroglih oblik.
- **Več stranic** skoraj nikoli ne potrebuješ. Samo pri zelo velikih okroglih delih, če v STL vidiš robove.
- **Za dele, ki jih obdelaš samo z robovi ali predaš kot STEP,** je število stranic vseeno.

## Delo z ročicami

Poleg nastavitev so na sami obliki ročice:

- **Vogali in robovi** povlečejo obliko večjo ali manjšo. Če katerega povlečeš mimo nasprotne strani, oblika raste naprej na drugi strani tega roba. Ročaj na zgornji ploskvi naredi enako pod osnovo. Če pri vlečenju vogala držiš [[Shift]], rasteta širina, globina in višina skupaj in razmerja se ohranijo; z [[Alt]] oblika raste od sredine namesto od nasprotnega vogala. Brez tipkovnice ali če nočeš držati tipke, zgoraj v lastnostih vklopiš {{ui:inspector.keepProportions}}: potem vogali vedno ohranijo razmerja, in če vpišeš širino, globino ali višino, se drugi dve spremenita za isti faktor. Nastavitev se zapomni. S potrditvijo tudi ročaji na sredini stranic in ročaj na zgornji ploskvi s seboj vzamejo drugi dve meri.
- Če imaš v lastnostih vklopljeno {{ui:inspector.growFromCenter}}, ostane sredina oblike pri vsaki spremembi velikosti na mestu, z drsniki, miškinim kolescem, vpisanimi števili in ročaji, ne da bi moral držati [[Alt]]. Nastavitev se zapomni.
- Modra **puščica nad** obliko jo dvigne ali spusti; če od začetka držiš [[Alt]], nastane kopija tam, kjer spustiš, tako lahko zlagaš. Bela ročica **na zgornji ploskvi** spremeni višino. Ena je tudi na sredini spodnje ploskve: premika dno, vrh pa ostane na mestu. Kjer zanjo ni prostora, pri tankem telesu ali pri pogledu naravnost od zgoraj, se ne prikaže.
- Rdeča in zelena **puščica zgoraj** premikata obliko samo vzdolž X ali samo vzdolž Y. Oblika tedaj sledi miški po tej črti, tudi ko na ploščo gledaš nizko, pod majhnim kotom, kjer prosto vlečenje uide daleč. Pripenja se na druge oblike kot pri vlečenju, prevoženo razdaljo pa lahko potem klikneš in vpišeš natančno. Če od začetka držiš [[Alt]], premakneta kopijo, izvirna oblika pa ostane na mestu, kot pri modri puščici; držanje [[Alt]] tudi sprosti pripenjanje kopije. Če sta v napoto, v nastavitvah izklopi {{ui:workspace.showSlideArrows}}.
- Če pogled približaš tako, da sredine zgornje ploskve ni več na sliki, gresta ti puščici in modra s teboj: skupaj stojijo na delu oblike, ki ga še vidiš, zato jo premakneš brez oddaljevanja. Ročaji za velikost in puščice za vrtenje ostanejo na svojem mestu.
- **Zakrivljene puščice** jo vrtijo. Če od začetka držiš [[Alt]], oblika ostane, kakršna je, zasuk pa prevzame kopija, tako da palica in njena kopija, zavrtena za 90°, tvorita križ.
- Na **številkah** ob obliki vidiš mere. Klik nanje odpre polje, v katero vpišeš želeno številko. Z [[Enter]] oblika raste od roba, ki je nasproten številki, kot pri vlečenju; z [[Alt]]+[[Enter]] raste okoli svoje sredine, zato oblika, ki je bila poravnana z drugo, ostane poravnana. Če je v lastnostih obkljukano {{ui:inspector.keepProportions}} ali če pritisneš [[Shift]]+[[Enter]], mu drugi dve meri sledita z istim faktorjem. Brez [[Alt]] spodnja ploskev ostane na mestu in višina raste navzgor; z [[Alt]]+[[Enter]] ostane sredina na mestu tudi zgoraj in spodaj, zato ležeča oblika, na primer prečna luknja v cevi, ostane na sredini. Polja v lastnostih na desni ohranijo sredino ob straneh brez tipke, z [[Alt]]+[[Enter]] pa tudi zgoraj in spodaj. Če si tik pred tem uporabil ročico za velikost ali številko mere na sami obliki, tudi pri vnosu v ta polja ostane na mestu nasprotna stran. Tudi tam [[Shift]]+[[Enter]] poskrbi, da drugi dve meri sledita. Premer okrogle oblike, ki leži na boku, na primer valja, cevi, stožca ali elipse, v teh poljih tudi brez tipke raste okoli svoje osi. Če leži na plošči, na njej tudi ostane. [[Tab]] obdrži številko in odpre naslednje polje (širina, globina, višina); [[Shift]]+[[Tab]] gre nazaj. V polju lastnosti, na katero si kliknil, vrednost spreminja tudi kolesce miške: eno enoto na stopnjo, desetkrat toliko s [[Shift]] (v polju velikosti ali položaja korak mreže pripenjanja), desetino s [[Ctrl]] in stotino s [[Alt]]. Polje, na katero nisi kliknil, prepusti kolesce plošči, ki se pomika.
- Medtem ko držiš ročaj, kolesce miške obliko malo poveča ali zmanjša, namesto da bi povečevalo pogled: 0,01 mm na zarez, 0,1 mm s [[Shift]]. Zakrivljena puščica zavrti za 0,1° na zarez, telo, ki ga vlečeš, pa se pomakne korak dlje v smeri gibanja. Kar je kolesce dodalo, ostane, dokler ne spustiš. Korake nastaviš v nastavitvah pod {{ui:workspace.measurement}}, prav tako stalni korak za številska polja z dolžino.
- **Klik na vogal** (brez vlečenja) odpre širino in globino skupaj. Vpiši prvo številko, s [[Tab]] preskoči na drugo in obe sprejmi z [[Enter]]. [[Esc]] prekine.
- Dokler kažeš na ročico ali število, ga vlečeš ali vanj tipkaš, dobi ustrezno polje v lastnostih na desni oranžen okvir, tako vidiš, katero vrednost spreminjaš. Če je kartica s tem poljem zložena, dobi okvir njena glava. Ko primeš ročico ali odpreš število, se plošča pomakne do polja, tipke pa ostanejo pri obliki. Klik (brez vlečenja) na ročico zgoraj, na rob ali na puščico X ali Y postavi kazalec v to polje in označi njegovo število: tipki s puščicama [[↑]] in [[↓]] tedaj spreminjata vrednost, s [[Shift]], [[Ctrl]] ali [[Alt]] v drugih korakih kot pri miškinem kolescu. [[Esc]] ali klik v pogled vrne tipke obliki. Pike na telesu za zaokrožitev, poševnino in zožitev vodijo do svojih polj na enak način.

![Izbrana škatla z ročaji: vogali in robovi, puščica nad njo, rdeča in zelena puščica na vrhu, ukrivljene puščice in števila ob obliki.](shot:handles)

Če si obliko zavrtel za prave kote, na primer z {{ui:editor.tool.layFlat}} položil na stran, se polja v lastnostih imenujejo po smeri, v katero mera zdaj teče: {{ui:prop.height}} je tisto, kar gre navzgor, {{ui:prop.width}} teče vzdolž X in {{ui:prop.length}} vzdolž Y. Polje z lastnim imenom, na primer premer glave ugreza, ga obdrži. Če pri ležeči obliki vpišeš višino, se torej spremeni navpična mera, spodnja stran pa ostane na plošči. Tudi ročaji oblike, ki leži na boku na plošči ali na drugi vodoravni delovni ravnini, stojijo pokonci: zgornji ročaj jo vleče navzgor, spodnji pa spreminjajo mere, ki tečejo vzdolž delovne ravnine, ne glede na to, katera lastna mera oblike je to. Če oblika stoji poševno pod drugim kotom, polja kažejo njene lastne mere, opomba pod njimi pa to pove. Pod opombo je tudi skupna velikost v prostoru, tako da prebereš, kako visoko res stoji nagnjena oblika; služi le branju.

Ročice povlečejo obliko do velikosti tvoje plošče, najmanj 220 mm v širino in globino. Večje gre s številko v lastnostih; tako povečana oblika se ob naslednjem prijemu ne skrči nazaj. Lastno zgornjo mejo za vsako obliko nastaviš v nastavitvah pod {{ui:workspace.shapeDefaults}} z {{ui:workspace.customLimit}}.

## Premikanje s tipkovnico

Brez miške gre s tipkovnico: smerne tipke premaknejo izbor za en korak mreže (0,01 mm, ko je mreža izklopljena), s [[Shift]] za pet, ali za deset, če v nastavitvah pod {{ui:workspace.workplane}} nastaviš {{ui:workspace.gridMajorEvery}} na {{ui:workspace.gridMajorSteps|10}}: tako daleč kot do naslednje temnejše črte, kot v Tinkercadu. Z [[Alt]] ga premaknejo za petino koraka. Ravnajo se po pogledu: [[→]] premakne tja, kjer je na zaslonu desno, [[↑]] stran od gledalca, tudi če si ploščo zavrtel. Če obliko premakneš iz slike, se pogled premakne z njo. **[[Ctrl]]+[[↑]] in [[Ctrl]]+[[↓]] dvigneta in spustita izbor**, pravokotno na delovno ravnino (na osnovni plošči je to naravnost gor in dol), ne glede na pogled.

Zavrtena ali nagnjena oblika se tako premika vzdolž mreže. Pridrži [[J]], da jo namesto tega premikaš vzdolž njenih lastnih osi: smerne tipke takrat sledijo njenim stranicam, nagnjena oblika gre po svojem naklonu navzgor ali navzdol, [[J]]+[[Ctrl]]+[[↑]] pa jo premakne v njeni lastni smeri navzgor. [[J]] pritisni pred [[Ctrl]], ker [[Ctrl]]+[[J]] odpre prenose brskalnika. [[J]] deluje tudi med vlečenjem z miško ter za rdečo, zeleno in ročico gor/dol, ki se zavrtijo, takoj ko jo pritisneš. Roza vodilne črte takrat obliko poravnajo samo z oblikami, ki so zavrtene enako, in z referenčnimi točkami. Del, katerega zasuk je bil zapečen v njegovo mrežo trikotnikov, šteje kot nezavrten. Z {{ui:workspace.moveAlongShapeAxes}} v nastavitvah pod {{ui:workspace.controls}} je premikanje vzdolž lastnih osi oblike običajni način, [[J]] pa premika vzdolž mreže. {{ui:workspace.showShapeWorkplaneWhileMoving}} med takim premikom prikaže delovno ravnino, poravnano z obliko, le kot pomoč.

[[R]] zavrti za 45°, [[Shift]]+[[R]] za 22,5°. [[D]] odloži izbor na delovno ravnino.

Korak mreže je spodaj desno v urejevalniku in ga lahko kadarkoli spremeniš.

## Kopiranje in podvajanje

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} in {{ui:editor.tool.duplicate}} so v orodni vrstici ({{ui:editor.group.clipboard}}). Z [[Ctrl]]+[[D]] podvojiš izbor. layerling si pri tem zapomni, kako si kopijo nazadnje premaknil ali zavrtel, in isto uporabi ob naslednjem podvajanju. Tako z nekaj pritiski tipk nastane vrsta lukenj ali stopnic. To deluje tudi z več deli hkrati: podvoji celo plast, dvigni kopijo in vsak naslednji [[Ctrl]]+[[D]] naloži naslednjo plast v enakem razmiku. Za pravilne razporeditve je poleg tega polje, ki je opisano v poglavju [Izbiranje in razporejanje](chapter:select-and-arrange). Če si kopiji spremenil tudi velikost, se vsaka naslednja kopija znova spremeni za enak faktor, kot v Tinkercadu. Oblika, ki si ji dal lastno ime, dobi kopijo s tem imenom, »Držalo (kopija)«, nato »Držalo (kopija 2)« in tako naprej, da seznam objektov ostane pregleden; oblika, ki ima samo privzeto ime programa layerling (»Kvader«), ga obdrži. Če kopijo hkrati premakneš in zavrtiš, gre vsaka naslednja kopija po isti poti glede na svojo vrtitev, zato kopije ležijo na krogu in ne na premici. Enako velja za kopijo, odvlečeno s tipko [[Alt]]: vsak naslednji [[Ctrl]]+[[D]] ponovi ta premik ali vrtitev.

> **Namig:** Če oblika ne zavzame želene velikosti, je razlog pogosto v mejah za nove oblike. Pod {{ui:workspace.shapeDefaults}} v nastavitvah določiš, kako se vsaka oblika začne in kako velika lahko največ postane.

## Oblike po meri

Držalo, ročaj ali osnovna plošča, ki jo potrebuješ znova in znova, pride med {{ui:myShapes.title}}. Stoje na seznamu oblik čisto na vrhu, nad {{ui:library.section.basic}}, in jih lahko zložiš s puščico.

1. Označi eno ali več teles, tudi luknje, skupine ali uvožen model.
2. Odpri seznam oblik in klikni {{ui:myShapes.saveSelection}}. Vpiši ime in potrdi z {{ui:common.save}}.
3. V vsakem načrtu klik na ploščico vstavi obliko kot vsako drugo. Ploščico lahko tudi povlečeš na delovno površino, potem pristane tam, kjer jo spustiš. Oblika nato visi na kazalcu kot vsaka druga: sledi mu, tudi čez ploskve drugih teles, klik jo odloži, [[Esc]] jo umakne.

Več teles pride ven skupaj, tako kot so stala drugo glede na drugo, in ostanejo posamezno izbirna. [Opombe](chapter:measuring-and-notes), pripete na shranjena telesa, gredo zraven in se vrnejo zložene, pripete na vstavljena telesa; proste opombe in referenčne točke ostanejo v načrtu. Svinčnik na ploščici jo preimenuje, koš jo odstrani po vprašanju. Kar je že v načrtih, ostane pri tem ohranjeno.

{{ui:myShapes.title}} so v tem brskalniku, ločeno od načrtov, in so ob naslednjem zagonu takoj spet tam. {{ui:dashboard.backupAll}} na začetni strani jih shrani skupaj z načrti, ob odpiranju varnostne kopije se vrnejo oboje. Samo oblike shraniš z {{ui:myShapes.backup}} (puščica navzdol) kot datoteko ZIP in jih z {{ui:myShapes.load}} (puščica navzgor) prineseš v drug brskalnik. {{ui:myShapes.load}} sprejme tudi posamezne načrte `.lyl`, vsak potem postane oblika. Oblike, ki so tam že pod istim imenom in v isti mapi, se ne dodajo dvakrat.

Iskanje v knjižnici oblik najde tudi tvoje lastne oblike po imenu, tudi tiste v mapah; prikažejo se nad zadetki knjižnice. Gumb s puščico in črkami od A do Ž ob gumbu za mape uredi lastne oblike po imenu namesto po dnevu shranjevanja; drugi klik vrne prejšnji vrstni red, brskalnik pa si izbiro zapomni.

### Mape

Veliko oblik po meri je laže razvrstiti v mape. {{ui:myShapes.newFolder}} (mapa s plusom poleg {{ui:myShapes.saveSelection}}) vpraša za ime in ustvari mapo na vrhu; mapa s plusom pri mapi, {{ui:myShapes.newSubfolder}}, ustvari mapo v njej. Mape segajo tri ravni globoko: mapa na tretji ravni sprejme oblike, ne pa novih map. Mape stojijo nad oblikami, ki niso v nobeni mapi, urejene po imenu, in se odpirajo in zapirajo s puščico; število pri mapi šteje oblike v njej in v mapah pod njo. Pri shranjevanju izberi mapo na seznamu poleg imena; z {{ui:myShapes.noFolder}} oblika ostane na vrhu.

Mapa s puščico na ploščici premakne obliko v drugo mapo ali z {{ui:myShapes.noFolder}} spet ven. Svinčnik pri mapi jo preimenuje, koš jo po vprašanju izbriše skupaj z mapami in oblikami v njej. Same mape ni mogoče premakniti: ustvari novo tam, kamor sodi, in vanjo premakni oblike. Varnostna kopija ohrani mape, in ob nalaganju se oblike vrnejo na isto mesto. Na strežniku so mape mape v `Custom shapes`.

### Oblike po meri na strežniku

Če je [shranjevanje na strežniku](chapter:files-and-saving) vklopljeno, področje pokaže dve skupini: {{ui:myShapes.onServer}} in {{ui:myShapes.inBrowser}}. Pri shranjevanju izbereš, kam oblika pride; privzeto je strežnik. Tam leži v mapi `Custom shapes`, kot lastna datoteka `.lyl` s sličico predogleda, in je zato na voljo na vsaki napravi, ki doseže strežnik. Obliko iz brskalnika postaviš na strežnik z oblakom na njeni ploščici; v brskalniku je potem ni več dvakrat.

Mapa `Custom shapes` se pokaže tudi na začetni strani. Tam obliko odpreš kot načrt, jo spremeniš in se samodejno shrani kot vsak strežniški načrt. Ob naslednjem vstavljanju je nova. Strežniška shramba nima lastne prijave, zato vsak, ki doseže strežnik, vidi iste oblike, razen če prijava pred njo vsakemu uporabniku dodeli lastno mapo (glej [Delo brez povezave in namestitev](chapter:offline-and-install)).

### Nov načrt iz izbora

= {{ui:dashboard.createDesign}} pusti trenutni načrt shranjen in odpre novega praznega; klik s [[Shift]] ali [[Ctrl]] ob izbiri prenese izbrane dele v nov načrt.

Če naj izbrani deli postanejo samostojen načrt namesto lastne oblike, izberi {{ui:newFromSelection.command}} v priročnem meniju, v naslovni vrstici seznama predmetov ali v iskanju ukazov ([[Ctrl+K]]), ali pa drži [[Shift]] oziroma [[Ctrl]] in klikni gumb plus v naslovni vrstici ali v načinu osredotočenja. Vnesi ime in potrdi: novi načrt vsebuje samo ta telesa takšna, kot so, z njihovimi skupinami, mapami, nastavitvami delovne površine, mrežo in trenutnim pogledom, ter začne s čisto zgodovino brez prilog, opomb in referenčnih točk. Dve možnosti v oknu določata nadaljevanje: {{ui:newFromSelection.openRightAway}} shrani trenutni načrt in novega odpre v istem zavihku (že označena pri odpiranju z gumbom plus), {{ui:newFromSelection.removeFromCurrent}} pa po shranjevanju novega načrta odstrani kopirana telesa iz trenutnega načrta v enem koraku razveljavitve. Če sta obe izklopljeni, odprti načrt ostane nespremenjen, novi pa se shrani tja, kamor gredo novi načrti.

## Ovijanje okoli valja

Vzorec, logotip ali napis naj pride na kozarec, škatlo ali cev? Najprej ga položi ravno na ploščo, na primer kot uvožen SVG ali kot besedilo, tako kot naj izgleda od zgoraj. Potem ga v nastavitvah oblike pod {{ui:inspector.wrapCylinder}} oviješ okoli valja:

1. Razpri {{ui:inspector.wrapCylinder}} in vpiši {{ui:inspector.wrapDiameter}} stene valja, na primer zunanji premer tvojega kozarca. Deluje tudi z desetinkami milimetra, na primer 63,5.
2. Klikni {{ui:inspector.wrapApply}}. Kar je ležalo od leve proti desni, zdaj teče okoli valja, zadnji rob postane zgoraj, debelina pa štrli navzven.
3. Označi ovito obliko in valj ter ju poravnaj na sredino, levo-desno in spredaj-zadaj. Sredina ovite oblike je os valja, zato potem sedi natanko na njegovi steni.

Oviti je mogoče vsako telo, tudi obliko iz knjižnice: na primer okroglo streho, ki naj sedi na steni okroglega stolpa. Položi jo na ploščo tako, kot naj bo videti na steni, z zaobljenim delom nazaj.

Za gravuro vklopi {{ui:inspector.wrapInward}}: potem gre debelina v steno. Obliko nastavi kot luknjo, jo poravnaj na sredino in združi v skupino z valjem.

Ali je oblika visoko pokončno telo in ne ploščata plošča? Vklopi {{ui:inspector.wrapStanding}}: višina ostane višina na steni, z leve proti desni še vedno teče okoli valja, globina pa postane debelina, zato sprednja stran moli iz stene. Brez tega stikala layerling telo obravnava kot ploščato ploščo in njegova višina postane debelina.

Naj gre oblika natanko enkrat okoli, kot obroč ali trak? Vklopi {{ui:inspector.wrapFullCircle}}: layerling tedaj vzame premer iz dolžine oblike, oba konca pa se združita v en zaprt obroč. Ročno vpisan premer bi tam pustil las tanko režo.

Skupaj lahko oviješ tudi več oblik, na primer barvne plasti litofanije ali črke napisa: izberi vse in odpri {{ui:inspector.wrapCylinder}}. Tečejo okoli skupne osi, vsaka pa ohrani svojo barvo, mesto in razdaljo do stene. Razveljavitev jih vse spet položi ravno. Sveženj najprej razdruži.

![Srce, zvezda in šestkotnik, oviti skupaj: stojijo drug ob drugem na steni enega valja, vsaka oblika v svoji barvi.](shot:wrap-together)

Dokler je kartica odprta, prosojen modri valj kaže premer in mesto, kjer bo stala oblika, za obliko. Sledi drsniku in stikalom. Je le pomoč za oko in nikoli ni del modela.

Oblika, ki je že ovita, je mreža ovitega predmeta in je ni mogoče ovijati znova: razveljavi ovijanje ali pa ponovno ovij ravno izvirnik z drugim premerom.

Rezultat je mreža kot uvožen model. Lastne nastavitve oblike s tem izginejo, zato najprej vse nastavi in ovij na koncu. Z Razveljavi je oblika spet ravna; za drug premer najprej nazaj in nato znova ovij. Daljše od enega kroga okoli valja ne gre, tedaj layerling navede najmanjši premer, ki ustreza.

## Površinska tekstura

Utori, narebričenje, satovje ali izbokline na telesu, za boljši oprijem ali za lepši videz: v nastavitvah oblike razpri {{ui:inspector.surfaceTexture}}. Enako naredi gumb {{ui:inspector.surfaceTexture}} zgoraj v skupini {{ui:editor.section.surface}}: kartico za izbrano telo razpre in spet zapre ter sveti, dokler je odprta. Za razliko od drugih kartic si je layerling ne zapomni: ko izbereš drugo telo ali nobenega, se spet zapre.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![Dva valja s površinsko teksturo: satovje in narebričenje.](shot:surface-texture)

Kopije, zložene v plasteh po Z, na primer mreža ali kup obročev, niso površinska tekstura: naredi jih {{ui:editor.tool.array}} z {{ui:array.layers}}.

1. Izberi {{ui:inspector.surfacePattern}}, njegov {{ui:inspector.surfaceSpacing}} in {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} pove, ali gre vzorec v telo ali iz njega izstopa. Pri vzorcu {{ui:surfaceTexture.bumps}} pri {{ui:inspector.surfaceBumpShape}} izbereš med {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} in {{ui:surfaceTexture.bumpFlat}}. Pod {{ui:inspector.surfaceBumpGrid}} so {{ui:surfaceTexture.bumpGridStaggered}}, vsaka druga vrsta za pol razmika zamaknjena, ali v {{ui:surfaceTexture.bumpGridStraight}}. Seznam prikazuje vzorce v skupinah: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} in {{ui:inspector.surfacePatternGroupOwn}}.
2. Pri {{ui:inspector.surfaceProjection}} vzemi {{ui:surfaceTexture.cylinder}} za okrogla telesa, kot so lonček, gumb ali ročaj. Vzorec teče okoli izbrane {{ui:inspector.surfaceAxis}}, razmik pa se nekoliko zaokroži, da gre naokoli celo število utorov ali celic: vzorec se sklene brez šiva. {{ui:surfaceTexture.allRound}} je primeren za telesa, ki niso okrogla, {{ui:surfaceTexture.flatProjection}} za pokrov ali ploščo, gledano od zgoraj. Če pustiš {{ui:surfaceTexture.auto}}, layerling izbere sam: {{ui:surfaceTexture.cylinder}} pri okroglih telesih in pri pokončnih oglatih, kot je škatla – vzorec tedaj sledi obrisu in brez šiva teče okoli robov, dvignjen vzorec se okoli njih zaobli –, {{ui:surfaceTexture.allRound}} pri drugih oglatih. Na škatli se tudi opeke, predalčje, kamni, kvadrati, trikotniki, lubje, les in razpoke položijo z možnostjo {{ui:surfaceTexture.allRound}}. Na krogli ali drugem telesu, okroglem z vseh strani, se vzorec okoli osi proti vrhu stisne in se tam stakne v zvezdo. Za {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} in {{ui:surfaceTexture.topographic}} je zato na voljo {{ui:surfaceTexture.even}}, ki ga {{ui:surfaceTexture.auto}} na krogli in podobnih kupolastih telesih že izbere samo: vzorec se enakomerno razporedi po sami površini, zgoraj enako velik kot na sredini. Z {{ui:inspector.surfaceTopFree}} na 0 seže čisto do vrha.
3. Klikni {{ui:inspector.surfaceApply}}. Veliko telo potrebuje nekaj sekund; medtem lahko delaš naprej.

Kartica si zapomni nazadnje narejeno teksturo: naslednje telo začne z istim vzorcem in vsemi njegovimi nastavitvami, zato mu en klik na {{ui:inspector.surfaceApply}} da isto teksturo. Izbrane ploskve, narisano območje in pomožna telesa pripadajo telesu, na katerem so bila narejena, in se ne prenesejo. To velja, dokler urejevalnika ne zapreš ali znova naložiš; nato kartica spet začne z običajnimi nastavitvami.

Če želiš teksturo obdržati za stalno, na primer opeke, ki jih vedno uporabljaš za stavbe v merilu 1:87, jo nastavi v kartici in spodaj klikni {{ui:inspector.saveDefaults}}. Vsako telo brez teksture potem začne s tem vzorcem in vsemi njegovimi nastavitvami, tudi v novem načrtu in po ponovnem nalaganju; shranjena ostane v tem brskalniku. Tekstura, ki jo narediš vmes, ima prednost, dokler se urejevalnik ne zapre. {{ui:inspector.resetDefaults}} se vrne na običajne nastavitve.

Da telesu, ki že ima teksturo, daš teksturo drugega telesa, kot s čopičem za oblikovanje: izberi telo z želeno teksturo, klikni {{ui:inspector.surfaceCopy}}, nato izberi drugo telo in klikni {{ui:inspector.surfacePaste}}. Njegova tekstura se takoj naredi znova s kopiranim vzorcem in vsemi nastavitvami, na ploskvah ali v območju njegove dosedanje teksture; druge skupine teksture na njem ostanejo. Telo brez teksture lepljenja ne potrebuje: začne s kopirano teksturo, {{ui:inspector.surfaceApply}} pa jo naredi. Razveljavi prilepljeno teksturo vzame nazaj.

Hitreje, brez kartice: izberi telo, katerega teksturo želiš, in pritisni [[Alt+C]], nato izberi eno ali več drugih teles in pritisni [[Alt+V]]. Vsako dobi kopirano teksturo: telo s teksturo obdrži mesto svoje, telo brez nje jo dobi povsod. Oboje je tudi v meniju desnega klika in v iskanju ukazov, kjer jima lahko dodeliš svoje tipke. Ena razveljavitev vrne celotno lepljenje. [[Alt+X]] spet odstrani teksturo z izbranih teles, kot **Odstrani teksturo** v kartici; to je tudi v meniju desnega klika.

Če naj vzorec dobi le del ploskev, na primer samo zgornja stran škatle, klikni {{ui:inspector.surfaceFacesPick}} in nato v pogledu ploskve: zgornjo, spodnjo ali stransko. Ploskev sega do ostrih robov telesa; pri valju je plašč ena ploskev, zgornja in spodnja stran pa sta vsaka ena. Izbrane ploskve zasvetijo, drugi klik eno spet odstrani, {{ui:inspector.surfaceFacesClear}} pa vzorcu spet da celo telo. Ko je izbiranje končano, {{ui:inspector.surfaceFacesShow}} še enkrat osvetli izbrane ploskve prikazane skupine vzorca za pregled, ne da bi jih spremenil; to pomaga pri več vzorcih na enem telesu. Vzorec dobijo samo izbrane ploskve; vse druge ostanejo, kot so bile, in obdržijo malo trikotnikov. Na zgornji ali spodnji strani leži vzorec ravno; na okrogli zgornji strani tečejo utori, vrv in pletenina v krogih okoli sredine, kot letnice drevesa. {{ui:inspector.surfaceFaceTurn}} zavrti vzorec na zgornji in spodnji strani: pri 0° tečejo vrste vzdolž sprednjega roba, pri 90° vzdolž stranskega. {{ui:inspector.surfaceCapStyle}} tam preklaplja utore, vrv in pletenino med vrstami in krogi; pri oglatem telesu krogi sledijo obrisu. {{ui:inspector.surfaceCapEdge}} pove, kaj se zgodi na robu med stranico in zgornjo ali spodnjo stranjo z vzorcem: {{ui:surfaceTexture.edgeSharp}} pusti, da se oboje konča pri robu. Pri {{ui:surfaceTexture.edgeOver}} se vzorec stranice zaobljeno prevesi čez rob in zavzame vso zgornjo stran: vrste vrvi, pletenine in vodoravnih utorov se nadaljujejo kot krogi, navpični in poševni utori kot žarki skoraj do sredine. {{ui:surfaceTexture.edgeFold}} naredi isto le kot rob; znotraj leži lastni vzorec zgornje strani po nastavitvi {{ui:inspector.surfaceCapStyle}}. {{ui:surfaceTexture.edgeBead}} tudi pri večini drugih vzorcev, kadar tečejo okoli telesa, položi okoli roba obrobo – vrvico, zaključno verižico ali okrogel valj. Tudi tesna zaokrožitev konča ploskev: pri lončku z zaobljenimi robovi so zunanjost, zaokrožitve, rob, notranjost in dno vsak svoja ploskev, zato klik na zunanjost vzame le zunanjost. Široka zaokrožitev, približno četrtina telesa ali več, spada k ploskvi, tako kot je krogla ena ploskev. Pri izbranih ploskvah {{ui:inspector.surfaceOutside}} in {{ui:inspector.surfaceInside}} ne štejeta. Izbrane ploskve zasvetijo modro; na modrem ali turkiznem telesu, na primer na uvozu v njegovi prvi barvi, zasvetijo oranžno, da se dobro vidijo.

Več vzorcev na enem telesu – opeke ob straneh, narebričenje na vrhu – so skupine vzorca: {{ui:inspector.surfaceLayerAddShort}} poleg prve doda novo, izbiranje ploskev pa je zanjo takoj vklopljeno; klikni ploskve, ki naj jih dobi. Vsaka nadaljnja skupina vzorca gre samo na svoje ploskve, prva na vse ostale. Zavihki kažejo eno skupino vzorca naenkrat z njenimi nastavitvami, {{ui:inspector.surfaceLayerRemove}} eno odstrani. Vse skupine vzorca se naredijo skupaj na telesu pod teksturo, zato spreminjanje ali odstranjevanje deluje kot pri enem vzorcu. Besedilo kot skupina vzorca ne potrebuje ploskev: gre tja, kjer stoji.

Če naj vzorec pride le na eno mesto ploskve, na primer okrogla zaplata narebričenja na pokrovu, klikni {{ui:inspector.surfaceRegionDraw}}, pritisni na ploskev v pogledu in z držanim gumbom obriši mesto. Vzorec gre nato samo v narisani obris, preostala ploskev pa ostane gladka; če pritisneš ob telesu, se pogled vrti kot običajno. {{ui:inspector.surfaceRegionAgain}} območje nariše na novo, {{ui:inspector.surfaceRegionClear}} pa ga odstrani. Vsaka skupina vzorca ima lahko svoje območje, tudi na isti ploskvi.

Pod {{ui:inspector.more}} izbereš, kam pride vzorec: zunanje in notranje stene, kako daleč ostaneta spodnja in zgornja stran gladki (gladka spodnja stran drži telo ravno na podlagi), del višine in ali ostri robovi ostanejo gladki. Ob vsem, kar ostane gladko, se vzorec pojavi mehko; {{ui:inspector.surfaceFade}} določa, na koliko milimetrih. Manjša kot je, bližje robu seže vzorec; dvignjen vzorec izzveni vse do roba. Na ravnih stranicah oglatega telesa, kot je kocka, se namesto tega konča na tej razdalji ob ravnem robu: utori in rombi se končajo s kratko steno, ostanejo pa le cele izbokline. Vrezani okoli telesa, kot je vrtljivi gumb, se utori in narebričenje prav tako končajo ob ravnem robu, narebričenje pa je zgoraj in spodaj enako. {{ui:inspector.surfaceProfile}} določa prerez utora ali fuge: koničast in ploščat sta natančna, okrogel v toliko korakih, kot jih dovoli {{ui:inspector.surfaceDetail}}.

{{ui:inspector.surfaceEdgesGroup}} drži skupaj in na očeh, kar se dogaja na robovih, brez {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} in {{ui:inspector.surfaceFade}}, pod njimi pa {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} pusti okoli vzorca gladek okvir te širine ob vsem, kar ostane gladko, kot slika v okvirju; nato se vzorec postopno pojavi. Na škatli z {{ui:surfaceTexture.allRound}} in gladkimi ostrimi robovi dobi vsaka stranica svoj okvir. Škatla, ki je teksturo dobila po pokrovu s tečajem, obdrži oboje, ko pokrov pozneje spremeniš: orodje Pokrov ga spremeni na škatli pod teksturo in teksturo znova položi z enakimi nastavitvami.

Poleg vzorcev {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} in {{ui:surfaceTexture.bumps}} so na voljo še drugi. {{ui:surfaceTexture.cells}} so nepravilne celice kot tlakovci ali posušena glina; njihove fuge se odrežejo čisto kot pri satovju, druga {{ui:inspector.surfaceSeed}} pa jih razporedi na novo. {{ui:surfaceTexture.hammered}} so okrogle, prekrivajoče se vdolbinice kot udarci kladiva na ročno kovanem bakrenem vrčku, vsaka nekoliko drugačne velikosti in globine; drugo {{ui:inspector.surfaceSeed}} na novo razporedi tudi te. {{ui:surfaceTexture.topographic}} nariše plastnice zemljevida na razgibanem svetu, izbočene in gostejše tam, kjer je svet strm; pod možnostjo {{ui:inspector.surfaceCrackStyle}} {{ui:surfaceTexture.topoStyleTerraces}} namesto tega zgradijo sam svet v stopnicah, drugo {{ui:inspector.surfaceSeed}} pa da drugo pokrajino. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} in {{ui:surfaceTexture.weave}} posnemajo pletene zanke, navito vrv in košaro iz količkov in protja; začnejo izbočeni in zaobljeni, v velikosti svojih predlog. {{ui:surfaceTexture.grain}} površino fino nahrapavi kot peskanje; zrnatost leži v prostoru, brez šiva in brez raztegovanja. {{ui:surfaceTexture.wrinkle}} posnema fine, vijugaste grebene, ki jih zgubana barva pusti na pokrovu ventila ali starem kovčku za instrumente; leži v prostoru kot zrnatost, {{ui:inspector.surfaceCoverageWrinkle}} določa, kako polni so grebeni, drugo {{ui:inspector.surfaceSeed}} pa jih razporedi znova. {{ui:surfaceTexture.image}} vzame sivo sliko kot višinsko karto: eno od predlog, kot so les, topografija ali teraco, ali lastno z {{ui:inspector.surfaceImageLoad}}. Štirje so okrogli: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} in {{ui:surfaceTexture.imageCircles}}, okrogle abstraktne oblike ena čez drugo; spirala in tarča zapolnita krog na sredini ploščice, zato z {{ui:surfaceTexture.tilingOnce}} sedita enkrat okoli mesta, kamor ju postaviš. {{ui:surfaceTexture.imageTreeRings}} kaže konec prežaganega debla, letnice okoli stržena z nekaj razpokami od sušenja in lubjem okoli; tudi ta sedi na sredini ploščice. Svetlo dobi polno globino; {{ui:inspector.surfaceSpacingImage}} določa, kako široka je ploščica, pod {{ui:inspector.surfaceImageTiling}} pa se ploščice ponavljajo, zrcalijo ali zamaknejo. Z izbiro {{ui:surfaceTexture.tilingKaleidoscope}} se ploščica zrcali in dodatno prepogne čez diagonalo: iz majhnega koščka slike nastane ornament brez šiva, kot v kalejdoskopu. Temna risba na prosojnem ozadju, na primer črne črte v SVG, šteje po svojih črtah: te dobijo polno globino. Pri {{ui:surfaceTexture.tilingOnce}} se slika odtisne le enkrat, kot nalepka: {{ui:inspector.surfaceTextAround}} in {{ui:inspector.surfaceTextHeight}} določita njeno sredino kot pri besedilu, {{ui:inspector.surfaceImageWidth}} njeno širino, ploskev ob njej pa ostane gladka. Če so izbrane ploskve, vedno pristane na njih, tudi ko {{ui:inspector.surfaceTextAround}} in {{ui:inspector.surfaceTextHeight}} merita mimo. Risba v dveh tonih (SVG, PNG ali JPEG) se pri enkratnem odtisu izreže vzdolž svojih obrisov kot besedilo, zato poševne črte in krivulje ne nastanejo po stopnicah, ampak čisto.

{{ui:surfaceTexture.tufted}} oblazini telo kot kavč z gumbi, prešito torbico ali puhovko. {{ui:inspector.surfaceTuftStyle}} določa, kako blazine ležijo, {{ui:inspector.surfaceTuftSeam}}, kako so sešite, in {{ui:inspector.surfaceTuftButton}}, kateri gumb sedi tam, kjer se šivi srečajo, ali nobeden. Blazine in gumbi dobijo vsak svojo površino, na primer usnje ali lan; pod {{ui:inspector.surfaceTuftButtonSurface}} gre lahko na vsak gumb celo slika. Okoli okroglega telesa gredo cele blazine brez stika; na škatli dobi vsaka stran svoje polje z gladkim okvirjem vzdolž robov. Z možnostma {{ui:inspector.surfacePatternPart}} in {{ui:inspector.surfaceTuftButtonPart}} postanejo svoj del za drugo barvo samo gumbi. Na navpičnih stenah se {{ui:inspector.surfaceDepth}} do približno četrtine vrednosti {{ui:inspector.surfaceSpacingTufted}} natisne brez podpor. Na krogli, jajcu ali kupoli {{ui:surfaceTexture.even}} blazine do vrha ohranja približno enako velike.

{{ui:surfaceTexture.carbon}} položi na telo ogljikova vlakna v keper vezavi: pokončne in prečne trakove, enega čez in pod drugega, od traku do traku zamaknjene za enega, tako da nastane znana diagonala. {{ui:inspector.surfaceCarbonWeave}} izbere {{ui:surfaceTexture.carbonTwill22}}, enakomerno tkanino večine karbonskih delov, ali {{ui:surfaceTexture.carbonTwill21}} in {{ui:surfaceTexture.carbonTwill31}}, kjer so pokončni trakovi videti dolgi in prečni kratki. {{ui:inspector.surfaceSpacingCarbon}} določa, kako široki so pokončni trakovi; {{ui:inspector.surfaceCarbonCross}} naredi prečne širše ali ožje za neenakomerno tkanino (0: enako široki). Okrog telesa se širina trakov malo zaokroži, da se tkanina sklene brez šiva. Sama vlakna so za tisk veliko pretanka: vidni so trakovi z njihovimi križišči.

{{ui:surfaceTexture.bricks}} položi na telo opečni zid z vdolbenimi fugami kot malta. {{ui:inspector.surfaceBrickBond}} izbere, kako ležijo opeke: {{ui:surfaceTexture.bondRunning}} kot pri večini zidov, {{ui:surfaceTexture.bondStack}} ali s kratkimi opekami med dolgimi ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} in {{ui:inspector.surfaceBrickHeight}} štejeta od fuge do fuge in se malo zaokrožita, da se prilegajo cele opeke: okrog skodelice, od roba do roba stranice škatle in od spodaj do vrha; {{ui:inspector.surfaceBrickJoint}} pove, kako široke so fuge. Pod {{ui:inspector.more}} {{ui:inspector.surfaceBrickVary}} vsako opeko spusti malo globlje, kot pri starem zidu.

{{ui:surfaceTexture.squares}} in {{ui:surfaceTexture.triangles}} položijo na telo enako velike ploščice v mreži, izbočene ali vtisnjene, s strmimi, čisto odrezanimi stenami; trikotniki stojijo v vrstah, izmenično s konico navzgor in navzdol. {{ui:inspector.surfaceSpacingSquares}} ali {{ui:inspector.surfaceSpacingTriangles}} in {{ui:inspector.surfaceTileGap}} ostanejo natanko taki, kot jih nastaviš – kvadrati po 3,2 mm z razmikom 3,2 mm so vsak po osem linij šobe 0,4 mm in se natisnejo čisto. Mreža leži na sredini vsake ploskve; okoli okroglega telesa se razmik malo zaokroži, da gre naokoli celo število. Z možnostjo {{ui:inspector.surfaceTileFromBottom}} se prva vrsta začne tik ob spodnjem robu in sega do prve plasti, kjer jo drži rob (brim). Če naj ploščice dobi le spodnja polovica dveh strani, izberi obe ploskvi in nad zgornjo polovico postavi pomožno telo z izbiro {{ui:surfaceTexture.maskExclude}} pod {{ui:inspector.surfaceMask}} (glej spodaj). Pod {{ui:inspector.more}} iz njih {{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} naredi piramide, {{ui:surfaceTexture.round}} in {{ui:surfaceTexture.dome}} blazinice.

Za šahovnico – kot okras ali igralno ploščo – pri {{ui:surfaceTexture.squares}} nastavi {{ui:inspector.surfaceTileChecker}}: vsako drugo polje, kot temna polja šahovnice, je za toliko manj globoko ali visoko. Pri 100 % izstopa le vsako drugo polje; z {{ui:inspector.surfacePatternPart}} so ta polja samostojen del in plošča se natisne dvobarvno. Okoli okroglega telesa gre sodo število, da se šahovnica zadaj sklene.

Ko sta {{ui:surfaceTexture.bricks}} in {{ui:inspector.surfacePatternPart}} vklopljena, {{ui:inspector.surfaceBrickLoose}} iz vsake opeke naredi samostojno telo. Telo ostane, kakršno je bilo, in je med opekami vidno kot fuga. Odpri sveženj, da posamezne opeke premikaš, barvaš, zaobliš ali izbrišeš; ostanejo natančne, tudi v datoteki STEP. {{ui:inspector.surfaceBrickSizes}} da opekam in vrstam različne velikosti, kot grobim kamnitim blokom. Ločene opeke ležijo le na ravnih ploskvah, največ 1500. Če so bile nekatere spremenjene ročno, urejevalnik vpraša, preden vse položi znova.

![Stena z oknom in ločenimi opekami: nekaj jih na vogalu manjka, ena štrli, dve sta druge barve.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} položi čez ločene opeke plast starega ometa, ki je odpadel na nepravilnih mestih, kjer so vidne opeke. {{ui:inspector.surfaceBrickPlasterHole}} določa velikost teh mest, {{ui:inspector.surfaceBrickPlasterDepth}} pa, koliko omet sega čez opeke. Omet je samostojen del, zato ga lahko natisneš v drugi barvi.

{{ui:surfaceTexture.timber}} in {{ui:surfaceTexture.stones}} sta narejena za modelarstvo, na primer za hiše na modelni železnici ali za dioramo. {{ui:surfaceTexture.timber}} dvigne trame iz zidu, omet med njimi pa leži niže: stebri na razdalji {{ui:inspector.surfaceSpacingTimber}}, prag in lega v vsakem nadstropju z višino {{ui:inspector.surfaceTimberHeight}} ter {{ui:inspector.surfaceTimberRails}} počez. {{ui:inspector.surfaceTimberBracing}} določi, koliko lesa je v poljih: {{ui:surfaceTexture.timberBraces}} se z obeh koncev nagibajo proti sredini, {{ui:surfaceTexture.timberCross}} sedijo pod najnižjo prečko, {{ui:surfaceTexture.timberKnee}} v zgornjih kotih, {{ui:surfaceTexture.timberMixed}} pa postavi opornice na konca in vmes križe in kotne opore, kot na mnogih starih hišah. {{ui:inspector.surfaceTimberBeam}} in {{ui:inspector.surfaceDepthTimber}} naredita trame široke in visoke, {{ui:inspector.surfaceTimberGrain}} jim da žile: 0 % brez, pod 50 % več finejših črt, nad 50 % dva široka, globoka žleba – od skobljanega lesa do grobih desk. Kot pri opekah se polja in nadstropja malo zaokrožijo, da se prilegajo cela, od spodnjega roba navzgor. {{ui:surfaceTexture.stones}} položi star zid iz kamnov različnih velikosti v grobih vrstah, fuge niže in vsak kamen malo izbočen, vsak po svoje. {{ui:inspector.surfaceStoneRound}} sega od lomljenega kamna z ostrimi robovi (0 %) do oblih poljskih kamnov (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} in {{ui:inspector.surfaceSeed}} povedo, kako različni so kamni, kako široke so fuge in kako ležijo. Oba vzorca sta samo oblika v eni barvi, zato lahko {{ui:inspector.surfacePatternPart}} iz tramov ali kamnov naredi samostojen del v drugi barvi. Na rahlo ukrivljeni steni z {{ui:surfaceTexture.allRound}} se opeke, predalčje, kamni, kvadrati in trikotniki čisto zarežejo vzdolž fug tudi na ploskvah, nagnjenih do 45°; tam se vzorec vidi naravnost od spredaj, zato so opeke nekoliko daljše.

{{ui:surfaceTexture.siding}} obloži steno z deskami, prav tako za makete stavb. Pod {{ui:inspector.surfaceSidingBoards}} ležijo deske ena nad drugo ({{ui:surfaceTexture.sidingLevel}}) ali stojijo ena ob drugi ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} pove, kako široka je deska. {{ui:inspector.surfaceSidingLap}} nagne deske poševno eno čez drugo: pri 100 % teče vsaka deska od stene do polne globine, kot pri prekrivni oblogi, pri 0 % pa ležijo deske plosko, le s fugo med njimi, široko toliko, kot pove {{ui:inspector.surfaceSidingGap}}. Vodoravne deske se začnejo pri spodnjem robu, zato tam stoji cela deska.

{{ui:surfaceTexture.roof}} prekrije streho za makete. Pod {{ui:inspector.surfaceRoofType}} izberi {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} ali {{ui:surfaceTexture.roofMetal}}. Kosi so položeni v vrstah od najnižjega roba, kapi, navzgor po naklonu vsake ploskve, tako da so na obeh straneh dvokapnice debeli spodnji robovi spodaj. {{ui:inspector.surfaceSpacingRoof}} je, kar kos pokaže od sebe; {{ui:inspector.surfaceRoofWidth}} pri 0 vzame lastno širino kritine, {{ui:inspector.surfaceRoofGap}} pa je reža med dvema kosoma. Globina pove, koliko kos izstopa na spodnjem robu. Pločevinasta streha ima namesto tega dvignjene spoje na razmiku {{ui:inspector.surfaceSpacingRoof}} ali na razmiku {{ui:inspector.surfaceRoofWidth}}, kadar je ta nastavljena. Skoraj vodoravne ploskve ostanejo gladke; okoli stožčaste strehe stolpa gre celo število kosov. Ko je {{ui:inspector.surfaceRoofPerCourse}} vklopljeno, {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}} in {{ui:surfaceTexture.roofBeaver}} na takem stožcu ohranijo širino: vsaka vrsta ima toliko kosov, kolikor jih gre vanjo, konica pa ostane gladka. Enako velja za ovalni stožec; kupola in spodaj razširjena ukrivljena streha imata v vsaki vrsti enako število kosov.

{{ui:archPart.scale}} prestavi vzorce {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} in {{ui:surfaceTexture.roof}} v modelno merilo, na primer H0 (1:87), da se ujemajo z okni in vrati v istem merilu: vsaka mera postane mera pravega predmeta, opeka je v H0 dolga 2,6 mm. Opeka s fugo šteje 225 × 75 mm. Vsako mero spodaj lahko še spremeniš; tvoja sprememba ostane, dokler ne izbereš drugega merila, vzorca ali kritine. Fuge in globine nikoli niso manjše od 0,2 mm, ker na tisku ne bi bile vidne. {{ui:archPart.scaleOwn}} sprejme vsako merilo od 1:10 do 1:500.

Vzorec {{ui:surfaceTexture.cracks}} pusti, da po površini rastejo razpoke kot pri kintsugiju, s pregibi, vejami in širino, ki se proti koncu tanjša. {{ui:inspector.surfaceCrackStart}} pove, kje se začnejo: na zgornjem robu vaze ali skodelice, na dnu, od roba proti sredini krožnika ali kjerkoli; pod {{ui:inspector.surfaceCrackStyle}} postanejo strele. Z možnostjo {{ui:inspector.surfaceCrackGold}} se zareza zapolni s samostojnim delom v zlati barvi, za drugi filament; gre zraven, ko površino spremeniš ali odstraniš. Pod {{ui:inspector.more}} nastaviš veje, nazobčanost in okruške na robu, druga {{ui:inspector.surfaceCrackSeed}} pa razpoke na novo izžreba.

{{ui:surfaceTexture.bark}} položi lubje drevesa okrog debla: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} ali {{ui:surfaceTexture.barkBeech}}, vsako v svoji velikosti in globini. {{ui:surfaceTexture.wood}} naredi iz telesa kos lesa: pod {{ui:inspector.surfaceWoodType}} izberi hrast, jesen, bukev, bor ali oreh, pod {{ui:inspector.surfaceWoodCut}} deblo brez lubja ali desko, tangencialno žagano z loki ali radialno z ravnimi črtami. {{ui:inspector.surfaceRingWidth}} naredi teksturo fino ali grobo. Z {{ui:inspector.surfaceEndRings}} konca debla pokažeta letnice, ki se ujemajo s teksturo na bokih: letnice tečejo skozi celo telo kot v pravem kosu lesa. Pod {{ui:inspector.more}} dodaš {{ui:inspector.surfaceWoodKnots}}, letnice pa se upognejo okrog njih.

Z vzorcem {{ui:surfaceTexture.text}} nalepiš besedilo na telo kot pritisnjeno nalepko: površina se okoli mesta odvije, zato črke ohranijo velikost na trebuhu vaze, na poševni steni ali čez rob škatle. Kam pride, povesta {{ui:inspector.surfaceTextAround}} (0° je spredaj, 90° desno) in {{ui:inspector.surfaceTextHeight}} vzdolž osi; če os leži na X ali Y, je 0° zgoraj – tako pride besedilo na ravno ploščo. Z nastavitvijo {{ui:inspector.surfaceDirection}} ga vgraviraš ali dvigneš. Čez pravi vogal se strga kot nalepka; sporočilo stanja ti to pove. {{ui:prop.textVertical}} tudi tu zloži črke od zgoraj navzdol. Če so izbrane ploskve, besedilo vedno pristane na njih, tudi ko {{ui:inspector.surfaceTextAround}} in {{ui:inspector.surfaceTextHeight}} merita mimo.

Če naj del telesa ostane gladek ali naj vzorec dobi le del, uporabi pomožno telo: tja postavi kvader, valj ali kroglo, ga izberi in pod {{ui:inspector.surfaceMask}} izberi {{ui:surfaceTexture.maskExclude}} ali {{ui:surfaceTexture.maskOnly}}. Postane prosojno in se upošteva, ko drugo telo dobi teksturo, tudi če je skrito. Pred tiskanjem ga skrij ali izbriši. Maska je lahko tudi drugo polno telo, ne pa uvožen model, sveženj, telo z lastno teksturo ali telo z več kot 20 000 trikotniki. Primerna sta tudi cev ali obroč: odprtina ne spada k maski, zato cev čez votel valj da vzorec le zunanji steni, notranjost in debelina stene pa ostaneta, kot sta.

Rezultat je mreža kot uvožen model in ohrani telo, na katerem je nastal. Če ga pozneje izbereš, tudi po shranjevanju, kartica pokaže nastavitve, s katerimi je nastal: spremeni jih in klikni {{ui:inspector.surfaceChange}}, pa se tekstura znova izračuna na tem telesu, tam in v velikosti, kot zdaj stoji telo s teksturo. {{ui:inspector.surfaceRemove}} vrne gladko telo. Telesa mask se pri spremembi znova upoštevajo: če boš teksturo pozneje morda še spreminjal, jih raje skrij kot izbriši. Razveljavi prav tako vrne vsakega od teh korakov. Po {{ui:inspector.surfaceChange}} kartica ostane pri skupini vzorca, na kateri delaš, gumb pa ostane viden na dnu plošče, medtem ko se pomikaš po nastavitvah. Na belem telesu se vzorec slabo vidi: {{ui:inspector.surfaceLook}} pokaže telo v enotni sivi. Spremeni se samo pogled: telo, njegova barva in izvoz ostanejo, kot so.
Telo s teksturo ohrani naklon in zožitev telesa pod njo: kartici {{ui:inspector.slope}} in {{ui:inspector.narrow}} ju prikažeta sivo. Če ju želiš spremeniti, klikni {{ui:inspector.surfaceRemove}}, ju spremeni in znova dodaj teksturo.

Za tisk v dveh barvah vklopi {{ui:inspector.surfacePatternPart}}, pri katerem koli vzorcu: vzorec postane samostojen del, {{ui:inspector.surfacePatternColor}} pa mu da barvo – najprej tako, ki izstopa od telesa, naslednjič tisto, ki si jo izbral nazadnje. Navzven je del tisto, kar izstopa, telo pa ostane, kakršno je bilo; navznoter dobi telo vrezan vzorec, del pa zapolni vdolbino do površine, kot zlato v razpokah. Oba sta skupaj v svežnju: premikata se skupaj, vsak obdrži svojo barvo, datoteka 3MF pa ju vsebuje kot dva dela za rezalnik. Teksturo spremeni ali odstrani kot doslej; del vzorca gre zraven. Pri več skupinah vzorca morajo vse iti v isto smer, navzven ali navznoter; vzorec v obe smeri ostane eno s telesom.

## Barvanje v več barvah

Za tisk v več barvah {{ui:paint.title}} pobarva dele telesa kar v načrtu: ploskev, okroglo steno, notranjost luknje, okroglo liso ali območje, ki ga obkrožiš. Deluje kot orodja za barvanje v rezalnikih, le da barva ostane shranjena v načrtu. Izberi eno telo in v skupini {{ui:editor.section.surface}} klikni {{ui:paint.title}}, poleg {{ui:inspector.surfaceTexture}}. Okno ponudi barve tvojega načrta, {{ui:paint.customColor}} pa zmeša tvojo lastno. Pod njimi so pod {{ui:paint.basicColors}} barve z barvne kartice oblik. Nato barvaj v pogledu z enim od šestih orodij:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: klik zapolni ploskev do njenih ostrih robov, kot vedro barve v risalnem programu: zgornjo stran kvadra, steno valja, dno žepa ali notranjost luknje, vsakič z enim klikom. {{ui:paint.angle}} pove, kako oster mora biti rob, da ustavi polnilo; pri 90° gre čez robove kvadra. Še pred klikom pod kazalcem zasveti ploskev, ki bi jo zapolnil; [[Ctrl]] in kolesce miške medtem povečata ali zmanjšata kot. Drži gumb in vleci, pa se zapolni vsako območje, čez katero greš, tudi z enega izbranega telesa na drugo: najprej nastavi kot, nato potegni čez celo vrsto ploskev. Območja svetijo, dokler ne spustiš; skupaj so en korak za razveljavitev, [[Esc]] pred spustom pa ne pobarva ničesar.
- {{ui:paint.mode.circle}}: klik položi na površino okroglo liso nastavljene velikosti ({{ui:paint.diameter}}), s središčem tam, kjer klikneš, tudi na ukrivljeno površino. Ustavi se na ostrih robovih telesa in nikoli ne pride skozi na zadnjo stran stene.
- {{ui:paint.mode.brush}}: drži gumb miške ali pero na telesu in nariši črto, široko {{ui:paint.diameter}}. Sledi površini čez zaobljenosti in robove in nikoli ne pride skozi na zadnjo stran stene. S peresom ali grafično tablico {{ui:paint.pressure}} poskrbi, da lahek dotik riše tanjše, do petine premera: dobro za oči, zobe in tanke črte. [[Ctrl]] in kolesce miške ali tipki [ in ] povečata ali pomanjšata čopič oziroma krog; prosojna krogla na telesu kaže, kje barva. Z možnostjo {{ui:paint.ball}} krog in čopič pobarvata vse v krogli, tudi okoli robov in v vdolbinah, kot krogla rezalnikov.
- {{ui:paint.mode.height}}: klik pobarva pas, visok {{ui:paint.band}}, okoli celega telesa na tej višini, kot naglavni trak; prozoren obroč pokaže, kje teče. Številke ob kazalcu povedo, od kod do kod sega, šteto od najnižje točke telesa. Za natančno mesto vpiši višino njegovega spodnjega roba v polje {{ui:paint.bandFrom}} in klikni {{ui:paint.bandPaint}}.
- {{ui:paint.mode.lasso}}: drži gumb miške in obkroži območje. Pobarva se, kar vidiš znotraj oblike; zadnja stran telesa za njo ne.
- {{ui:paint.mode.magnet}}: klikaj približno vzdolž roba in črta ga najde: kjer se površina lomi, obris telesa pred tistim, kar je za njim, ali rob že nanesene barve. Klikni prvo točko, dvoklikni ali pritisni [[Enter]], da jo zapreš; [[Backspace]] vzame zadnjo točko nazaj, [[Esc]] zavrže črto. Kar vidiš znotraj, se pobarva, kot pri lasu: če želiš zapolniti oko, obrobljeno s čopičem, enkrat klikni vzdolž njegovega roba. Zazna tudi blage izbokline modelirane površine, na primer rob očesne votline. {{ui:paint.smooth}} črto pred polaganjem zgladi, tudi pri lasu; vogali ostanejo, kjer so.

![Kvader, pobarvan s tremi od orodij: zgoraj zapolnjen z rumeno, spredaj bel krog in ob strani zelena zvezda, obkrožena z lasom; ob njem okno Barvanje.](shot:paint)

Hkrati lahko pobarvaš več teles, na primer zid iz kock: izberi vsa in odpri {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} in {{ui:paint.mode.height}} nato pobarvajo vsako izbrano telo, ki ga dosežejo, {{ui:paint.mode.fill}} in {{ui:paint.mode.circle}} pa tisto, ki ga klikneš. Vsako telo ostane samostojno, ena poteza čez vsa pa je en sam korak za Razveljavi. Laso, narisan čez več teles, izpusti, kar zakriva drugo telo: telesa zadaj in ploskve, s katerimi se dve kocki dotikata.

{{ui:paint.eraser}} z istimi orodji barvo spet odstrani, {{ui:paint.clear}} vso naenkrat. Vsaka poteza je svoj korak, zato [[Ctrl]]+[[Z]] vzame zadnjo nazaj. Med potezami desni gumb miške kot vedno vrti pogled; {{ui:paint.done}} ali [[Esc]] zapre okno. {{ui:paint.gaps}} pospravi: ploskve ene barve, manjše od {{ui:paint.gapArea}}, dobijo barvo okolice, zato zablodeli madeži izginejo in tiskalnik redkeje menja barvo.

{{ui:paint.pick}} vzame barvo s katerega koli telesa v pogledu: klikni mesto, ki jo kaže, in barvaš naprej s to barvo. {{ui:paint.replace}} spremeni eno barvo v drugo povsod, kjer je vidna na telesih, ki jih barvaš, tudi njihovo lastno: izberi barvo, ki naj izgine, nato klikni gumb pod njo. Za razveljavitev je to en korak.

{{ui:paint.mode.smooth}} pospravi robove barv. Barva, ki sledi trikotnikom mreže, kot v 3MF, pobarvanem v rezalniku, in črta, narisana s tresočo se roko, imata robove, ki tečejo v stopnicah in valovih. To orodje jih spremeni v gladke črte; površina telesa ostane natanko takšna, kot je. Potegni čez rob barve, da ga tam zgladiš, ali pritisni {{ui:paint.smoothAll}} za vse robove naenkrat; pred tem črte v pogledu pokažejo, kje bi tekli robovi. {{ui:paint.smoothStrength}} pove, kako dolga sme biti stopnica ali val, da izgine; daljše oblike ostanejo. {{ui:paint.smoothAngle}} obvaruje, kar mora ostati ostro: vogal barvnega roba, ki zavije za ta kot ali več, ostane vogal, kot pri kvadratu ali zvezdi, barvni rob vzdolž tako ostrega roba telesa pa ostane na robu telesa. Majhna lisa ali tanka črta ohrani svojo velikost, in kjer se stikajo tri barve, se stikajo še naprej, brez vrzeli med njimi. Vsako glajenje je en korak za Razveljavi. Pri zelo veliki mreži en prehod doda le omejeno število trikotnikov; vrstica stanja pove, kdaj se je tam ustavilo, ponovno glajenje pa nadaljuje.

{{ui:paint.mirror}} z vsako potezo pobarva tudi drugo stran telesa: {{ui:paint.mirror.x}}, {{ui:paint.mirror.y}} ali {{ui:paint.mirror.z}}, eno od njih ali več hkrati. Dve očesi, dve ušesi ali štiri tačke tako pobarvaš naenkrat. Prozorne ravnine skozi sredino telesa pokažejo, kje stoji zrcalo, druga krogla pa pokaže, kje čopič barva na drugi strani. Zrcalo pripada telesu in se vrti z njim. Pri telesu, ki ni na obeh straneh enako, polnilo, krog ali črta čopiča pristane na najbližji površini, obrnjeni v zrcaljeno smer; kjer druga stran v dosegu nima nobene, se tam nič ne pobarva. Laso pobarva, kar je z druge strani videti znotraj njegovega zrcaljenega obrisa, pas pa teče na zrcaljeni višini. Poteza in njene zrcalne slike so en korak za Razveljavi. Zrcalita se tudi radirka in čopič orodja {{ui:paint.mode.smooth}}.

Robovi kroga ali lasa se vrežejo v mrežo telesa: krog na ploskvi kvadra je okrogel, ne nekaj trikotnikov, telo pa ostane zaprto. Barva pripada telesu: premika in vrti se z njim, raztegne se z njim, ko spremeniš velikost, poteza, ki po spremembi ne najde ničesar več, pa izpade. Izvoz v 3MF zapiše barvo kot pobarvane ploskve, ki jih OrcaSlicer, Bambu Studio in PrusaSlicer natisnejo s svojimi filamenti (glej [Datoteke in shranjevanje](chapter:files-and-saving)); OBJ barve prav tako ohrani, STL ostane enobarven. Obratno 3MF, pobarvan v enem od teh rezalnikov, prinese svoje pobarvane ploskve kot barvanje na telesu, ki ga lahko spreminjaš kot svoje.

Skupina, izrezana v eno telo, na primer kvader z luknjami, se barva kot eno telo: pobarvaj jo, ko so luknje izrezane, in barva ostane, ko skupino spremeniš odprto. Dele svežnja barvaš enega za drugim. Pobarvano telo, ki ga združiš z drugimi ali vanj izrežeš luknjo, ohrani barvo: skupina se začne z vklopljenim stikalom {{ui:inspector.multicolor}}. Ko je {{ui:inspector.multicolor}} izklopljeno, je skupina prikazana v eni barvi. Skupina z vklopljenim stikalom {{ui:inspector.multicolor}} ohrani barve, ko ji zaokrožiš ali posnameš robove, jo izdolbeš s stenami navznoter, izbrišeš ploskve, jo poenostaviš ali razdeliš; po uporabi {{ui:editor.tool.offset}} ali {{ui:inspector.surfaceTexture}} oziroma po izdolbljenju s stenami navzven lahko izginejo in vrstica stanja to takrat pove. Uvožena mreža, ki ni zaprta, se barva po svojih trikotnikih.

## Vaza

{{ui:shape.vase}} je samostojno telo za vaze, lonce in senčnike. Njene mere so pod {{ui:inspector.properties}}, oblika na kartici {{ui:inspector.vaseForm}} in vzorec na kartici {{ui:inspector.vasePattern}}; vse lahko kadar koli spremeniš, tudi po shranjevanju:

![Vaza s svojimi nastavitvami: najprej premer in višina, spodaj pa oblika in vzorec na svojih karticah.](shot:vase)

- {{ui:prop.vaseProfile}}: steklenica, trebušasta, skleda z vratom, sod, valj ali lijak. Višina in največji premer sta meri same oblike: povleci ročaje ali vpiši {{ui:prop.vaseDiameter}} in {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: krog, mnogokotnik z zaobljenimi vogali ali val (mehak, koničast, loki ali lamele). {{ui:prop.vaseTwist}} ga po višini zasuka, {{ui:prop.vaseSway}} ga zaniha sem in tja.
- {{ui:prop.vaseVaseMode}}: vklopljen pomeni, da je vaza polno telo za način vaze v rezalniku (imenovan tudi spiraliziranje): rezalnik natisne eno steno v spirali in izpusti vrh ter polnilo. {{ui:prop.vasePrintView}} jo prikaže tako, kot bo natisnjena, kot tanko posodo, odprto zgoraj; izklopljen pokaže polno telo. Z izklopljenim {{ui:prop.vaseVaseMode}} dobi vaza pravo steno in dno za običajen tisk. Z {{ui:prop.vaseBottom}} na 0 mm votla vaza nima dna: cev, odprta na obeh koncih, za zvonce, ustnike in cevi. {{ui:prop.vaseRimEdge}} in {{ui:prop.vaseBaseEdge}} zaoblita ali posnameta rob zgoraj in zunanji rob dna, vsak s svojo nastavitvijo {{ui:lid.topEdgeSize}}. Pri votli vazi se rob oblikuje zunaj in znotraj, z vsake strani največ za polovico stene, kar da povsem okroglo ustje; vzorec na steni in tekstura površine ostaneta, kot sta.

{{ui:prop.vaseSection2}} pusti, da prerez po višini mehko preide v drugega, na primer iz kroga spodaj v šestkotnik zgoraj.

Nova vaza je gladka. Kartica {{ui:inspector.vasePattern}} prikaže vsak vzorec kot ploščico z njegovo sliko, izračunano tako, kot ga dobi vaza. Poleg utorov, črt, Voronoijevih fug in ploskvic so tu izbočeni reliefi, kot so {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} ali {{ui:vase.effectHexagons}}, vzorci, izračunani iz formul, kot so {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} ali {{ui:vase.effectHammered}}, in {{ui:vase.effectLeaves}} z lastno vrsto oblik listov; z {{ui:vase.leafOwn}} sam narišeš pol lista. {{ui:vase.effectPicture}} položi na vazo kot relief lastno sliko ali vtipkano {{ui:prop.vasePatternText}}: svetla mesta izstopajo, temna ležijo globlje, povsod, kot pas okoli vaze ali enkrat. Relief leži na obliki vaze, podlaga vmes pa je pogreznjena za {{ui:prop.vaseReliefDepth}}, zato nič ne štrli čez obris; {{ui:prop.vasePatternCount}} pove, kolikokrat gre vzorec okoli, {{ui:prop.vaseZoneFrom}} in {{ui:prop.vaseZoneTo}}, kje se začne in konča. Kjer se vaza zoži, se vzorec zmanjša z njo; {{ui:prop.vaseLeafFixed}} ga ohrani enako velikega in jih okoli vratu postavi manj. Pod {{ui:inspector.more}} so podrobnejše nastavitve in {{ui:prop.vasePrintFriendly}}, ki je na začetku vklopljeno: vsak spodnji rob reliefa se tedaj dviga največ pod 45°, zato se vaza natisne brez podpor. Če vzorec sega v vrat, kjer sedi pokrov, kartica ponudi, da vrat ostane gladek. Medtem ko vlečeš drsnik, pogled pokaže vazo grobo in jo zgradi v celoti, ko spustiš.

Gumb {{ui:inspector.vaseDraw}} na vrhu nastavitev vaze odpre lastno veliko okno nad delovno površino: v njem vazo narišeš sam, v pravih milimetrih. Premakneš ga za naslovno vrstico in ga za vogal povečaš; vaza v pogledu sledi vsaki spremembi. {{ui:vaseDraw.tabProfile}} jo pokaže od strani: vleci točke, najvišja določa višino, najširša premer; {{ui:vaseDraw.handle}} da točki kot, {{ui:vaseDraw.corner}} pregib. {{ui:vaseDraw.tabSection}} pokaže prerez od zgoraj, {{ui:prop.vaseDrawSymmetry}} pa narisano zrcali ali ponavlja. Krog ali mnogokotnik iz nastavitev ima tam takoj točke za vlečenje, {{ui:vaseDraw.groupShapes}} ob risbi pa ponujajo zvezdo, zobnik, srce in druge oblike za začetek; tudi njihove točke lahko vlečete. {{ui:vaseDraw.tabTwist}} nariše zasuk kot krivuljo po višini. Datoteka SVG iz risarskega programa postane prerez ali oblika telesa, mreža vzorčne vaze (STL, 3MF, OBJ) oblika telesa. Fotografijo vaze lahko podložiš in obrišeš, ali pa {{ui:vaseDraw.takeOutline}} prevzame njen obris. {{ui:vaseDraw.trace}} naredi isto z nastavitvami: {{ui:vaseDraw.traceThreshold}} za to, kako jasno se mora predmet ločiti od ozadja, {{ui:vaseDraw.tracePoints}} (3 do 40) in {{ui:vaseDraw.traceCorners}}; nova oblika telesa se najprej pokaže v rdečem čez fotografijo in z {{ui:vaseDraw.traceApply}} postane oblika vaze. Če vaza stoji pred nemirnim ozadjem (polica, soba), je iskanje ne najde; tedaj jo ujame **{{ui:vaseDraw.traceLasso}}**: klikaj približno okrog vaze, med dvema klikoma črta sama sledi robu, klik na prvo točko, dvoklik ali [[Enter]] pa jo zapre. Oblika telesa tedaj pride iz lasa; {{ui:vaseDraw.traceLassoOff}} spet sproži iskanje. En poteg z miško je en korak razveljavitve; dokler vlečeš, pogled kaže vazo grobo. Obliko telesa rišeš levo od osi, kot v skici, ki jo zavrtiš; desna stran je njena zrcalna slika. Ko končate, okno zapre gumb **{{ui:inspector.vaseDrawDone}}** spodaj: vse narisano je že na vazi.

![Okno za risanje vaze: obris s točkami na milimetrskem papirju, zraven pa polja za izbrano točko.](shot:vase-drawing)

Črto urejaš kot v skici. Drži [[Alt]] (na Macu [[Option]]) in jo povleci kjerkoli, da jo ukriviš; točke ostanejo na mestu. [[Alt]] in klik na točko preklopi med {{ui:vaseDraw.corner}} in {{ui:vaseDraw.round}}, [[Alt]] ob prijemu ročice pa jo razdeli, tako da se premakne le ta stran. Dvoklik na črto doda točko. Ko je {{ui:sketch.refine}} vklopljeno, en klik na črto doda točko, klik na točko pa jo odstrani, eno za drugo, dokler ne pritisneš [[Esc]]. Gumbi za pogled so levo zgoraj kot v skici, {{ui:inspector.snapGrid}} desno spodaj pa določa korak, na katerega se točke pripnejo. V razdelku {{ui:vaseDraw.groupPhoto}} z drsniki nastaviš, kako visok in širok je predmet na fotografiji v resnici.

Na vrhu kartice {{ui:inspector.vaseForm}} {{ui:vase.purpose}} pove, čemu je telo namenjeno: {{ui:shape.vase}} ali {{ui:vase.purposePot}} (za lonček ima knjižnica tudi svojo ploščico). Lonček dobi lastne oblike ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), pravo steno, odtočne luknje in podstavek ter kartico {{ui:vase.purposePot}} z vsem, kar spada zraven. Stikalo {{ui:prop.vaseDrainHoles}} vklopi in izklopi odtočne luknje; vrstice pod njim določijo, koliko jih je in kako široke so. {{ui:prop.vaseDrainCenter}} postavi v sredino luknjo z lastnim premerom; {{ui:prop.vaseDrainAround}} stojijo na nastavljivem {{ui:prop.vaseDrainRing}} (pri 0 po dnu), od {{ui:prop.vaseDrainStartAngle}} naprej. Luknje, ki ne gredo, odpadejo, preverjanje pa pove, zakaj. Razlog se pokaže tudi takoj pod polji lukenj. {{ui:prop.vaseSaucer}} ponudi posodico, v kateri stoji lonček, kot {{ui:vase.saucerFormPlate}} ali {{ui:vase.saucerFormHug}}, ravno ali s {{ui:prop.vaseSaucerRise}}, ki objame pol lončka; {{ui:vase.saucerDocked}} je skleda, ki sede poravnano pod lonček in nadaljuje njegov obris navzdol, drže jo čepi ali magneti. {{ui:prop.vaseInnerPot}} doda lonček z luknjami v dnu, ki ga za zalivanje vzameš ven; razdaljo do notranje stene ohrani tudi tam, kjer ima lonček lamele ali loke. {{ui:prop.vaseWallMount}} da lončku raven hrbet z vodilom in pripravi nosilec, ki ga privijačiš na steno; lonček potisneš od zgoraj in skrije vijake. {{ui:vase.partsAssemble}} sestavi podstavek, notranji lonček, pokrov ali nosilec okoli lončka, da vidiš, kako se prilegajo, in jih preveri med seboj: kartica navede vsak par, ki se zajeda drug v drugega, ali pove {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} jih znova razporedi za tisk.

Tretja izbira pod {{ui:vase.purpose}} je {{ui:prop.vaseLamp}} (tudi zanj ima knjižnica svojo ploščico). Dobi oblike senčnikov, ki se natisnejo brez podpor ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), tanko steno in nosilec za grlo: z {{ui:prop.vaseLampSpokes}} postane plošča okoli grla obroč na prečkah, da skozi prideta svetloba in topel zrak. {{ui:vase.lampOnBase}} postavi senčnik brez dna na lasten podstavek z LED-ploščico ali grlom z navojem ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); kabel pride ven zadaj na nogi. {{ui:vase.lampWall}} naredi stensko svetilko: sprednjo polovico senčnika z ravnim hrbtom in zadnjo ploščo z luknjami za vijake kot samostojen del. {{ui:prop.vaseLampBulb}} primerja običajno žarnico (ali lastne mere) s senčnikom: preverjanje tiska pove, ali gre noter in kako blizu pride steni. V načinu vaze v rezalniku stoji senčnik na podstavku ali nad LED-ploščico in se natisne brez spodnjih plasti.

{{ui:vase.profileShadeEnds}} ohrani sredino senčnika ravno in zoži le njegova konca. {{ui:prop.vaseEndTop}} in {{ui:prop.vaseEndBottom}} določata, kako daleč od posameznega konca se to začne, {{ui:prop.vaseEndTopWidth}} in {{ui:prop.vaseEndBottomWidth}}, kako ozek postane konec, {{ui:prop.vaseEndForm}} pa, ali se stena ukrivi navznoter ali teče poševno. Zgoraj in spodaj sta mišljena tako, kot senčnik stoji v pogledu. Bolj ko gre konec na majhni višini navznoter, bolj previsuje; preverjanje tiska pove, kdaj potrebuje podpore.

Kartica {{ui:shade.card}} vstavi fotografije v steno senčnika: ta se glede nanje tanjša in debeli, zato se prikažejo, ko svetilka sveti, na stožcu, zvonu, kupoli in bobnu prav tako kot na senčniku z ravnimi stranicami. Dovolj je {{ui:shade.start}}. {{ui:shade.addPhoto}} sprejme do osem različnih fotografij; če je pod {{ui:shade.count}} več mest, se izmenjujejo. Z možnostjo {{ui:shade.layout.frames}} imajo slike enako velikost in okoli sebe gladko steno, {{ui:shade.fit}} pa jih poveča, kolikor dopušča senčnik. Z možnostjo {{ui:shade.layout.around}} si delijo ves senčnik, z gladkim pasom med sabo. Slike se merijo vzdolž stene, zato obrazi niso nikoli stisnjeni, naj bo senčnik še tako poševen. Relief je znotraj, zato je senčnik videti gladek, dokler svetilka ne sveti; pod {{ui:lithophane.relief}} ga lahko prestaviš na zunanjo stran. Vzorec senčnika se pri fotografijah konča. Viseči senčnik se natisne obrnjen, zato so njegove fotografije v pogledu obrnjene na glavo. Senčnika s fotografijami ne tiskaj v načinu vaze, ker njegova stena ni povsod enako debela.

Kartica {{ui:inspector.vaseFloor}} vsebuje, kar telo poleg oblike potrebuje. Pri votli vazi: odtočne luknje z naklonom proti njim, votlo nogo, predrto steno ({{ui:prop.vaseCutout}}: Voronoi, satovje, rombi ali krogi, za svetilke in košare) in {{ui:prop.vaseLamp}}, viseč, stoječ z grlom, nad LED-ploščkom, na lastnem podstavku ali na steni. Pri polni vazi {{ui:prop.vaseReinforce}} izreže fine reže, skozi katere rezalnik v načinu vaze natisne rebra znotraj ali dvojno steno, v enem potegu. Vdolbine za gumijaste nogice gredo pri obeh. {{ui:prop.vaseRubberFootRing}} in {{ui:prop.vaseRubberFootStartAngle}} določata, kje so, kot krog odtočnih lukenj; pri 0 je vsaka blizu roba. Odtočna luknja, ki bi segla v vdolbino, je izpuščena, in preverjanje to pove. {{ui:prop.vaseWatertight}} dvigne steno in dno votle vaze na vsaj 1,6 mm.

Na kartici {{ui:inspector.vaseParts}} dobi vaza svojo opremo. {{ui:prop.vaseLegs}} so lahko oblikovane skupaj z vazo, potem so del nje, ali vtične, s pušami v dnu; stojalo nosi vazo od spodaj. {{ui:prop.vaseSaucer}} ujame vodo ali je skrit v nogi. Votla vaza lahko sprejme {{ui:prop.vaseInsert}}: vložek za rastlino, vložek z zalogo vode za lonec, ki se zaliva sam, držalo za stebla ali cevke za vodo. {{ui:prop.vaseLid}} se natakne čez rob, zaskoči v utor ali se privije na navoj v steni. Kot {{ui:vase.lidTeapot}} zgornji del vaze sam postane pokrov, kot pri čajniku: {{ui:prop.vaseLidHeight}} (ali {{ui:prop.vaseLidJoint}}, od dna) določa njegovo višino, vzorec in zasuk se nadaljujeta čez spoj, rob ga drži v odprtini, {{ui:prop.vaseLidKnob}} pa doda gumb, ki se zalepi v luknjo na vrhu. {{ui:inspector.vasePartsMake}} postavi dele kot samostojne predmete, pripravljene za tisk, poleg vaze, obrnjene na glavo, kjer se tako bolje natisnejo. Puše, utor ali navoj vaza že ima. Kadar je vklopljen {{ui:prop.vaseVaseMode}}, jih ni: vtične noge ter zaskočni pokrov, navojni pokrov in pokrov čajnika potrebujejo votlo vazo. Po spremembi jih postavi znova: prejšnji deli se zamenjajo. Če del ne ustreza tej vazi, urejevalnik to pove, na primer ko vložek ne bi šel skozi ozek vrat. Nog je vsaj tri; z nogami ni vdolbin za gumijaste nožice, luknje v dnu pa so puše nataknjenih nog – {{ui:vase.legsNone}} pri {{ui:prop.vaseLegs}} jih odstrani.

Kartica {{ui:inspector.vasePrint}} pove, kaj vaza potrebuje za tisk: težo v izbranem materialu ({{ui:prop.vaseMaterial}}) in dolžino filamenta – pri polni vazi izračunano za način vaze v rezalniku, z eno linijo vzdolž stene. Pod tem so napotki za tisk: previs nad 45° z višino, kjer je, pretanka stena, kaj potrebujejo pokrov, svetilka ali noge, in nastavitve rezalnika za rebra in dvojno steno. Pokrov čajnika se preveri tako, kot se natisne, na glavo na svojem vrhu: tam previsi rama, ki se proti robu oži. Barvna vrstica zgoraj to povzame: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} ali {{ui:vase.verdictNotes}}. Pri reliefu opombe navedejo tudi previsne spodnje robove in dele vzorca, ki so pretanki za tisk.

{{ui:prop.vaseQuality}} določa, kako fino se vaza razdeli na trikotnike: finejše je videti bolj gladko, a pri velikih vazah upočasni urejevalnik.

Gladka okrogla vaza je natančno telo, kot zavrtena skica: krog kot {{ui:prop.vaseSection}}, brez vzorca, raven rob zgoraj in spodaj ter nič izrezanega (brez odtočnih lukenj, predrte stene, pokrova, svetilke, nog, votle noge, vdolbin za nogice ali stenske letve). Tedaj sprejme {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} in {{ui:editor.tool.deleteFace}}, izvoz STEP pa zapiše njeno pravo ukrivljeno steno. Vsaka druga vaza ostane mreža trikotnikov.

## Patties: plošča z vzorcem

{{ui:shape.patties}} je ravna plošča z vzorcem: šablona za glazuro ali barvo, žig, podloga, s katero se vzorec povalja v glino, podstavek, prezračevalna mreža. Najdeš jo v knjižnici pod {{ui:library.section.decorative}}. Plošča se vsakič zgradi iz svojih nastavitev, zato je vse mogoče kadar koli spremeniti, tudi po shranjevanju:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} pod {{ui:patties.group.patterns}}, katerih oblike se prilegajo druga drugi; pod {{ui:patties.group.figures}} srce, kapljica, luna, križ, list, šapa, šesterokotnik ali zvezda, vsaka je posebna figura. Z izbiro dobi vzorec dober začetek; vrstice pod njim nato pokažejo samo to, kar ta vzorec uporablja. Vrstica pod poljem pove, koliko likov ima plošča in kolikšen del plošče zavzemajo.
- {{ui:prop.pattiesMode}}: liki so izrezani skozi ploščo, stojijo na njej, so vtisnjeni vanjo ali pa so sami, brez plošče. Sami liki, spremenjeni v luknjo in združeni s telesom, izrežejo svoj vzorec v to telo.
- {{ui:prop.pattiesGap}}: najmanjša širina plošče med dvema likoma v milimetrih. Noben mostiček med dvema likoma ni tanjši, zato šablona ostane v enem kosu in se mostički natisnejo. Med cvetnimi listi cveta so mostički za polovico ožji, vendar široki vsaj 0,4 mm, kar je ena sled običajne šobe. Pri {{ui:patties.mode.raised}} so mostički le utori med liki in se ne natisnejo, zato gredo do 0,2 mm, v korakih po 0,05 mm: fine fuge med opekami za modelno železnico. {{ui:prop.pattiesFrame}} je poln rob okoli vzorca.
- {{ui:prop.pattiesBulge}}: nad 0 so liki največji v eni točki in se stran od nje manjšajo, pod 0 je obratno. Vrstici za žarišče to točko premikata; pri razporeditvi v obročih je ena sama vrstica, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} ali {{ui:patties.layout.polar}}. V obročih vsak lik ohrani obliko in raste s svojim obročem, mostički pa so ob robu enako široki kot v sredini.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} Druga {{ui:prop.pattiesSeed}} jih premeša na novo; perforirana plošča ohrani svoje mere, da se kavlji prilegajo.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

Pri vzorcu {{ui:patties.group.figures}} se ponavlja en lik: srce, kaplja, luna, križ, list, šapa, šestkotnik ali zvezda – ali tvoj lasten. {{ui:inspector.pattiesMotifLoad}} ga vzame iz risbe (SVG) ali slike (PNG, JPG), katere obris se preriše. Luknje v liku se zapolnijo, da iz šablone nič ne izpade. Lasten lik določa, kako gosto stojijo vrste. Če ima koničaste stranice, kot šestkotnik, ki leži na ploski stranici, je nekoliko manjši, da se vrste prepletajo kot v satju; z manj liki počez je spet večji. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} in {{ui:patties.outline.star}} pod {{ui:prop.pattiesOutline}} dasta plošči oglišča: šestkotnik, trikotnik, zvezdo. {{ui:prop.pattiesCorners}} ali {{ui:prop.pattiesPoints}} določi, koliko jih je, od 3 do 12. Plošča se začne z enakimi stranicami; če jo povlečeš na drugo velikost, se raztegne.

{{ui:patties.outline.fan}} pod {{ui:prop.pattiesOutline}} naredi šablono za skodelico ali cvetlični lonec. Izmeri premer posode zgoraj in spodaj ter dolžino njene stene in jih vpiši: plošča postane stena posode, razvita v ravnino. Natisnjena v debelini 0,6 do 1 mm se upogne okoli posode, vrste vzorca pa tečejo okoli nje vodoravno. {{ui:prop.pattiesSeamless}} pusti na vsakem koncu samo pol mostička, zato vzorec teče naprej tam, kjer se konca stakneta.

{{ui:inspector.pattiesSvg}} pod nastavitvami shrani rob plošče in vsak lik kot risbo v milimetrih, za laserski rezalnik ali rezalni ploter.

Plošča z vzorcem je natančno telo: sprejme zaokrožitve, posnetja in izreze ter gre v izvoz STEP. Zelo veliki vzorci ostanejo mreža, ki jo je še vedno mogoče združiti, rezati in izvoziti kot STL ali 3MF.

## Okvir za sliko

{{ui:shape.pictureFrame}} je okvir za fotografijo ali tisk, z utorom zadaj za steklo, sliko, paspartu in hrbtno ploščo. Najdeš ga v knjižnici pod {{ui:library.section.decorative}}. Leži na hrbtu, s sprednjo stranjo navzgor, ker se tako natisne brez podpor. Okvir se vsakič zgradi iz svojih nastavitev, zato je vse mogoče kadar koli spremeniti:

![Okvir za sliko, ki leži na hrbtu s sprednjo stranjo navzgor, tako kot se tiska.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} ali {{ui:pictureFrame.pictures.hinge}}, za dve sliki enake velikosti. Druga ob drugi si delita eno letvico na sredini in okvir visi na steni kot celota. S tečajem sta to dva okvirja, ki stojita na polici kot odprta knjiga: {{ui:inspector.separateParts}} ju loči, tako da vsakega natisneš posebej, na hrbtu. Nato v vsak tečaj kot zatič potisni kos filamenta 1,75 mm; kako dolg, pove vrstica pod nastavitvijo. Tečaj potrebuje ravno stranico, zato oval dobi skupno letvico. Če ima vrtljive zatiče, po ločitvi izberi vsak okvir skupaj z njegovimi zatiči in uporabi {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), da se premikajo skupaj. Z možnostjo {{ui:pictureFrame.hingeFlat}} se okvirja zapreta plosko, s sprednjima stranema skupaj, kot knjiga, in na tečaj nič ne pritiska; zato spredaj malo štrli. Ko je izklopljeno, nič ne štrli, vendar se okvirja zložita le približno do polovice.
- {{ui:pictureFrame.format}}: običajna velikost, kot je 13 × 18 cm ali A4, ali {{ui:pictureFrame.formatOwn}} z nastavitvama {{ui:pictureFrame.artWidth}} in {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} pove, koliko okvir spredaj sega čez rob slike. {{ui:pictureFrame.swap}} pokončno sliko spremeni v ležečo in obratno; obešala ostanejo zgoraj, pri ležeči sliki so torej na dolgi stranici. {{ui:prop.length}}, {{ui:prop.width}} in {{ui:prop.height}} čisto na vrhu so zunanje mere celotnega okvirja. Če jih spremeniš, se končani okvir le raztegne, skupaj z letvijo in luknjami za obešanje; {{ui:pictureFrame.artWidth}} in {{ui:pictureFrame.artHeight}} ga zgradita na novo.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} in {{ui:pictureFrame.backerThickness}} določajo, kako globok je utor. Z možnostjo {{ui:pictureFrame.mat}} pred fotografijo leži paspartu; {{ui:pictureFrame.matBorder}} je širina, v kateri se vidi okoli fotografije, in za toliko se okvir poveča.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (z nastavitvijo {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} ali {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} ali {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} in {{ui:pictureFrame.profileHeight}} sta meri letve, {{ui:pictureFrame.relief}} pove, kako globoko gre njena oblika, {{ui:pictureFrame.edgeBreak}} pa vzame ostrino obema vidnima robovoma.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} ali {{ui:pictureFrame.edge.zigzag}}, z nastavitvama {{ui:pictureFrame.edgeAmplitude}} in {{ui:pictureFrame.edgePitch}}. Vzorec je razporejen tako, da se okoli okvirja enakomerno sklene.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} ali {{ui:pictureFrame.hangers.two}} izreže reže v obliki ključavnične luknje v hrbtno stran zgornje letvice. V steno zabij žebelj ali vijak z glavo do 8 mm, glavo vtakni skozi okroglo luknjo in pusti, da okvir zdrsne navzdol. Reže so odprte proti tiskalni plošči, zato se okvir še vedno natisne brez podpor.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} ali {{ui:pictureFrame.turnButtons.two}} doda na hrbtno stran majhne vrtljive zapahe, ki držijo hrbtno ploščo, da je ni treba lepiti. Natisnejo se kar z okvirjem, vsak v svojem žepu ob utoru. Vstavi steklo, sliko in hrbtno ploščo ter vsak zapah zavrti za četrt obrata, da sega čez hrbtno ploščo; zavrti ga nazaj, ko želiš sliko vzeti ven.

Vrstica pod nastavitvami pove, kako veliki smejo biti največ steklo, paspartu in hrbtna plošča, koliko slike se vidi in kako globok je utor. Kjer utor potrebuje več prostora, kot ga ima letev, se letev zgradi višja ali širša, in tudi to piše v vrstici.

Okvir, ki je večji od tiskalne podlage: {{ui:pictureFrame.split}} v nastavitvah okvirja odpre {{ui:editor.tool.split}} v načinu {{ui:split.modeFit}}, ki ga razreže na kose, ki gredo na podlago in se spojijo s spojkami. Vrstica nad gumbom pove, ali okvir gre na podlago v celoti ali na koliko kosov bo razrezan. Okvir za sliko z gladkim zunanjim robom je natančno telo: sprejme zaokrožitve, posnetja in izreze ter gre v izvoz STEP. Okvirji z okrašenim zunanjim robom ostanejo mreža, ki jo je še vedno mogoče združiti, rezati in izvoziti kot STL ali 3MF.

Z enim obešalom na sredini zgornje letve se rez nekoliko premakne ob njegovo režo v obliki ključavnice, kjer je na plošči prostor, zato oba kosa dobita svoje spojnike, reža pa ostane cela.

## Litofanija

{{ui:shape.lithophane}} spremeni fotografijo v tanko ploščo, katere debelina sledi sliki: podrži jo proti svetlobi in fotografija se prikaže. Najdeš jo v knjižnici pod {{ui:library.section.decorative}}. Stoji pokonci, tako kot se natisne, in kaže vzorčno sliko, dokler ne izbereš svoje fotografije.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} odpre datoteko JPG, PNG ali WebP; lahko jo tudi povlečeš na sliko. Ta slika kaže, kakšna je natisnjena litofanija s prižgano lučjo, izračunano iz debelin, zato jo lahko oceniš, še preden jo natisneš. Pod njo so {{ui:lithophane.turn}}, {{ui:lithophane.mirror}} in {{ui:lithophane.invert}}, nato {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}} in {{ui:lithophane.sharpness}}. Če je fotografija obrezana, povleci sliko, da izbereš vidni del. Fotografija ostane v načrtu, v sivinah in z največ 1024 točkami na daljši stranici, zato lahko pozneje vse spremeniš.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}} je primerna za stojalo, okno ali okvir za sliko. {{ui:lithophane.form.curved}} stoji sama; {{ui:lithophane.angle}} določa, kako daleč sega naokoli. {{ui:lithophane.form.lamp}} gre v celoti naokoli, {{ui:lithophane.form.lantern}} pa ima štiri stranice z zaobljenimi vogali. Svetilka pokaže fotografijo večkrat, tolikokrat, kot je nastavljeno pod {{ui:lithophane.count}}. {{ui:lithophane.seam}} jih loči; pri 0 se prelijejo druga v drugo. {{ui:lithophane.taper}} svetilko zgoraj zoži ali razširi.
- **{{ui:lithophane.format}}:** dokler je vidna cela fotografija, se širina in višina prilagajata druga drugi. Na seznamu so običajne velikosti fotografij, za katere je primeren {{ui:shape.pictureFrame}} enake velikosti. Pri drugačnem razmerju se fotografija obreže: {{ui:lithophane.wholePhoto}} jo spet pokaže celo, {{ui:lithophane.fit.whole}} na kartici fotografije pa ohrani velikost in namesto tega razširi rob.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}} je belo na fotografiji, {{ui:lithophane.thickest}} je črno. Z možnostjo {{ui:lithophane.tone.light}} layerling izbere debeline tako, da je osvetljena slika videti kot fotografija. {{ui:lithophane.translucency}} pove, koliko svetlobe prepusti tvoj filament: če so srednji toni na tisku temnejši kot v predogledu, vrednost malo zmanjšaj.
- **{{ui:lithophane.glow}}** pokaže litofanijo osvetljeno tudi v 3D-pogledu. Izklopi jo, da vidiš relief.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}} in {{ui:lithophane.addFrame}} poleg postavijo ustrezen del, pripravljen za tisk. Ravna litofanija dobi {{ui:shape.lithophaneStand}} z režo, ki se malo nagiba nazaj; svetilka dobi podstavek z utorom za svojo steno in vdolbino za čajno LED-lučko. Pod {{ui:lithophaneStand.light}} lahko namesto nje izbereš grlo E27 ali E14; podstavek je potem votel, ima zadaj izhod za kabel in se natisne na glavo. Okvir za sliko drži ploščo z vrtljivimi zapahi, brez stekla in hrbtne plošče.

**Tiskanje:** litofanijo natisni pokonci, ne leže: samo tako so toni fini in ne stopničasti. Uporabi bel filament, 100 % polnila in plasti 0,12 mm ali tanjše, tiskaj počasi in dodaj rob (brim). V svetilki uporabljaj samo LED-luč: sveča ali vroča žarnica stopi plastiko.

Površina fotografije je mreža iz veliko majhnih trikotnikov; {{ui:lithophane.detail}} določa, kako fina je. Lahko jo združiš, režeš in izvoziš kot STL ali 3MF. Stojalo in okvir za sliko sta natančni telesi za orodja za robove in za STEP.

Tudi {{ui:prop.vaseLamp}} sprejme fotografije v svojo steno, pri vsaki obliki; kako, opisuje razdelek o obliki {{ui:shape.vase}}.

## Gradbeni deli za modelne hiše

Vrata, okna, izložbe, strešne frčade, dimniki, bruhalniki in izveski za modelno hišo ali železniško maketo: knjižnica jih ima pod {{ui:library.section.architecture}}, eno ploščico za vsak slog. Ploščica vstavi del svojega sloga; v kartici dela pod {{ui:archPart.model}} izbereš katerega koli od 62 delov, zožiš pa z {{ui:archPart.style}} ali z besedo pod {{ui:archPart.search}}. Del se gradi iz svojih nastavitev, zato je vse mogoče spremeniti kadar koli:

![Gradbeni del za model hiše, nastavljivo obokano okno, v kartici iskanje delov, slog, seznam delov in gumb za izrez.](shot:arch-part)

- {{ui:archPart.width}} in {{ui:archPart.height}} zgradita del na novo v tej velikosti, zato loki in opeke ohranijo obliko. Vlečenje ročic ga le raztegne.
- {{ui:archPart.scale}} določa merilo modelne železnice, v katerem je del zgrajen: O, H0, TT, N ali {{ui:archPart.scaleOwn}} za katero koli drugo, na primer 1:100. Katalog je narisan v merilu O (1:45); v drugem merilu se {{ui:archPart.width}}, {{ui:archPart.height}} in {{ui:archPart.relief}} skupaj zmanjšajo ali povečajo, naslednji del iz knjižnice pa se začne v istem merilu. Ko je vklopljeno {{ui:inspector.keepProportions}}, nova vrednost {{ui:archPart.width}} potegne s seboj {{ui:archPart.height}} in {{ui:archPart.relief}} ter obratno; [[Shift]]+[[Enter]] v polju naredi enako za eno spremembo.
- Vrstice spodaj kažejo, kaj ima ta del: {{ui:archPart.relief}}, njegovo razdelitev (prečke, polnila, deske), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} pri frčadi, {{ui:archPart.text}} pri izvesku, {{ui:archPart.hollow}} z {{ui:archPart.smokeDia}} za generator dima in {{ui:archPart.openPanes}}, da od zadaj vstaviš prozorno folijo.
- {{ui:archPart.bevel}}: okenske police in venci so spodaj poševni, zato se del natisne brez podpor.
- {{ui:archPart.barWidth}} (okna in vrata s prečkami): kako široke so prečke. Brez lastne vrednosti sledijo velikosti in so na majhnem oknu tanke. Za šobo 0,4 mm nastavi 0,8 do 1 mm, pa se natisnejo tudi na oknu 12 × 8 mm. Okno pomanjšaj z {{ui:archPart.width}} in {{ui:archPart.height}}: vlečenje za okvir raztegne tudi prečke.
- {{ui:archPart.textBothSides}} (viseči napisi): besedilo je na obeh straneh table in berljivo iz obeh smeri ulice. Napis se še vedno natisne ležeče na boku brez podpor.

Številka v kotu ploščice pove, koliko delov ima njen slog; če kazalec zadržiš nad ploščico, jo vidiš poleg skupnega števila 62.

Za opečni zid z nišami, na primer oporni zid na modelni železnici, ima {{ui:archPart.cat.klinker_stadthaus}} dva dela brez okna:

- **Brick Arch (Rowlock)**: lok iz opek, postavljenih na rob, z enim do tremi obroči pod **Brick Rings**. {{ui:archPart.width}} je širina niše, {{ui:archPart.height}} pa, kako visoko se odprtina dvigne nad njene zgornje vogale, na katerih lok sedi; obroči gredo okoli nje. Polovica širine da polkrožni lok, manj plosk segmentni lok, več šilast lok. {{ui:archPart.addCutout}} postavi obokani vrh niše kot luknjo na njegovo mesto, globoko kot {{ui:archPart.wall}}: združi jo z zidom in niša dobi zaobljen vrh.
- **Brick Capping Course**: krona na vrhu zidu; tja jo postavi s [[C]]. **Length** teče vzdolž zidu, {{ui:archPart.height}} je debelina zidu in {{ui:archPart.relief}} višina ene vrste. **Brick Courses** določa, koliko vrst je: vsaka je zamaknjena za pol opeke, zgornja je iz opek na robu.

Nov del leži na hrbtu, na strani, ki se prilepi: tako se tudi najbolje natisne. Pelji ga nad steno in pristane na njej pokonci, tako kot vsaka nova oblika pristane na ploskvi pod kazalcem; del, ki ga že imaš, tja preneseš s [[C]]. Frčada enako pristane na poševni strehi. Izvesek in dimnik pod {{ui:archPart.pose}} ponujata tudi {{ui:archPart.posePrint}}.

Najprej postavi dele, nato steni daj površinski vzorec: opeke, kamni, deske in predalčje se čisto končajo okoli vsakega dela na steni, za {{ui:archPart.clearance}} dlje, in del sedi na gladki podlagi. {{ui:archPart.smoothTexture}} to za en del izklopi. Če del pozneje premakneš, naredi vzorec znova.

{{ui:archPart.addCutout}} postavi odprtino, ki sodi za del, kot luknjo na njeno mesto za njim: odprtine za stekli za luč, odprtino pod frčado, dimno cev votlega dimnika skozi streho. {{ui:archPart.wall}} določa, kako globoko seže. Združi jo s steno ali streho in gre skoznjo.

{{ui:inspector.separateParts}} razstavi gradbeni del na njegove kose, eno telo za vsako barvo: okvir, vratno krilo, polnila, steklo, napis in črke. Vsak kos ostane, kjer je bil, v barvi tega, kar je, zato ga lahko prebarvaš, mu daš lastno teksturo, vratom dodaš tečaj ali steklo in črke natisneš z drugim filamentom. Kosi se še prekrivajo, kjer so bili spojeni, zato skupaj spet tvorijo del. Razstavljen del izgubi svoje nastavitve: najprej nastavi velikost.

### Korak za korakom: opečna stena z oknom

1. Vstavi {{ui:shape.box}} kot steno in mu daj na primer 100 × 4 × 70 mm.
2. V knjižnici odpri {{ui:library.section.architecture}} in povleci okno na sprednjo stran stene. Na steni stoji pokonci, s hrbtom ob njej.
3. V kartici okna pod {{ui:archPart.model}} izberi drug del, če želiš, in nastavi {{ui:archPart.width}} in {{ui:archPart.height}}.
4. Za luč v hiši nastavi {{ui:archPart.wall}} na debelino stene (tukaj 4 mm) in klikni {{ui:archPart.addCutout}}. Izberi steno in izrez ter klikni {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): zdaj ima stena odprtino za stekli.
5. Izberi steno, odpri {{ui:inspector.surfaceTexture}} in izberi {{ui:surfaceTexture.bricks}}. Opeke se končajo okoli okna, ki obdrži gladko podlago za lepljenje.
6. Natisni okno na hrbtu, tako kot leži nov del, in ga prilepi na njegovo podlago. Ali pa ga natisni skupaj s steno, ki pri tem leži na hrbtu: poševne okenske police ne potrebujejo podpor.

### Streha hiše

{{ui:shape.houseRoof}} je gotova streha za model hiše. Najdeš jo pod {{ui:library.section.architecture}}. Leži na ravni spodnji strani, zato se natisne brez podpor, in jo postaviš na stene. {{ui:houseRoof.type}} ponuja {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (nad kvadratno hišo je to piramida), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} in {{ui:houseRoof.type.mansard}} s strmim spodnjim delom ter {{ui:houseRoof.type.shed}}.

![Šest vrst strehe ena ob drugi.](shot:house-roofs)

V {{ui:houseRoof.length}} in {{ui:houseRoof.width}} vpiši velikost hiše, merjeno po zunanji strani sten: {{ui:houseRoof.overhang}} se doda z vseh strani, {{ui:houseRoof.pitch}} pa določa višino. Velikost spremeniš tudi z ročicami, naklon se takrat prilagodi.

Streha je polna. Za luč v hiši uporabi {{ui:editor.tool.hollow}} z odprto spodnjo stranjo. {{ui:inspector.surfaceTexture}} z vzorcem {{ui:surfaceTexture.roof}} jo prekrije s skodlami ali strešniki, frčade in dimniki pa pristanejo na njenih poševninah.

### Okenski okvir

{{ui:shape.windowFrame}} je ploščat okvir z enako velikimi odprtinami, natančen na milimeter: pisarniško okno v merilu N, vrsta tovarniških oken, okno s prečkami. Najdeš ga pod {{ui:library.section.architecture}}. {{ui:prop.width}} in {{ui:windowFrame.windowHeight}} sta zunanji meri okna, {{ui:windowFrame.depth}} njegova debelina. Leži na hrbtu, tako kot se natisne.

- {{ui:windowFrame.columns}} in {{ui:windowFrame.rows}}: 3 in 1 so tri odprtine druga ob drugi, 1 in 3 tri odprtine druga nad drugo, 2 in 3 okno s šestimi stekli.
- {{ui:windowFrame.border}} je širina okoli odprtin, {{ui:windowFrame.divider}} širina prečk med njimi.

Odprtine si razdelijo, kar ostane, in so vse enako velike. Vrstica pod {{ui:windowFrame.divider}} pove svetlo mero vsake odprtine. Če številke ne pustijo prostora, pove, koliko odprtin gre, in okvir ostane zaprt, dokler ne gredo. Opozori tudi, ko je rob ali prečka tanjša od 0,4 mm, ene linije običajne šobe. Rob in prečke obdržijo širino, ko pozneje spremeniš velikost, vtipkano ali z ročaji.

Primer: 18 × 8 mm s 3 odprtinami drugo ob drugi, robom 1 mm in prečkami 0,8 mm da odprtine 4,8 × 6 mm.

### Lestev z varovalnim košem

{{ui:shape.cagedLadder}} je pritrjena lestev z varovalnim košem za modele silosov, rezervoarjev in industrijskih stavb, zgrajena iz mer v milimetrih. Najdeš jo pod {{ui:library.section.architecture}}. Stoji pokonci, s steno za seboj, in je eno samo telo. {{ui:cagedLadder.height}} je višina lestve: višja lestev dobi več klinov, in če zvišaš tudi {{ui:cagedLadder.cageEnd}}, dobi koš več obročev. {{ui:cagedLadder.cage}} vklopi ali izklopi koš; obroči so na obeh koncih in enakomerno vmes.

Vrstica pod {{ui:cagedLadder.firstRung}} pove svetlo širino, število klinov in obročev ter globino od stene in opozori, ko kaj ne gre ali je tanjše od 0,4 mm.

Primer: 45 mm visoko, 4,8 mm široko, stranici in klini 0,65 mm, klin vsake 3 mm od 3 mm da 14 klinov in 3,5 mm svetlo; koš od 15 do 42 mm z obroči največ 9 mm narazen ima obroče na 15, 24, 33 in 42 mm.

### Vhodne stopnice

{{ui:shape.entryStairs}} so kratke stopnice s podestom pred dvignjenimi vrati modelne stavbe, zgrajene iz mer v milimetrih. Najdeš jih pod {{ui:library.section.architecture}}. Stojijo s steno za hrbtom in so eno povezano telo, samostojen del za tisk in lepljenje pred vrata. {{ui:entryStairs.rise}} je višina podesta, praga vrat: več {{ui:entryStairs.risers}} naredi vsako stopnico nižjo in stopnice daljše, podest ostane, kjer je.

{{ui:entryStairs.style}} je masiven beton (zaprte stopnice) ali odprt les (deske med dvema nosilcema). {{ui:entryStairs.railing}} doda stebričke in ročaj levo, desno ali na obeh straneh, gledano med hojo navzgor, s stebričkom pri vsaki stopnici. Vrstica pod {{ui:entryStairs.landing}} pove višino vsake stopnice, skupno širino in koliko stopnice segajo od stene.

Primer (merilo N): 3,6 mm do praga v 3 stopnicah, 6,5 mm svetle širine, nastopne ploskve 1,3 mm in podest 4 mm dajo tri stopnice po 1,2 mm in 6,6 mm od stene; s 4 stopnicami ostane podest na 3,6 mm.

### Ploščad z rešetko

{{ui:shape.gratingPlatform}} je podest ali prehodni most za modele industrijskih stavb, s pohodno rešetko iz jeklenih palic kot podom in z ograjo naokrog. Lepo se ujema z lestvijo z varovalnim košem in z vhodnimi stopnicami. Najdeš jo pod {{ui:library.section.architecture}}. Leži ravno, tako kot se tiska, in je eno povezano telo. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} in {{ui:gratingPlatform.frame}} določajo pod; rešetka sama zapolni polje znotraj okvirja.

![Trije deli za modelno železnico: lestev z varovalnim košem, vhodne stopnice in ploščad z rešetko in ograjo.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} je relief na plošči (palice stojijo na polni podlagi, globoki {{ui:gratingPlatform.reliefDepth}}, za zelo majhna merila) ali odprta (prave odprtine med palicami, vse povezano z okvirjem). Pri preklopu ostanejo tloris, zgornja ploskev in ograja enaki. Nosilne palice so razporejene enakomerno, zato je vsak razmik vsaj {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} zasuka vzorec za 90°. Vrstica pod {{ui:gratingPlatform.minimum}} pove število palic, njihov dejanski razmik in razdaljo med prečkami ter opozori, ko so palice ali razmiki odprte rešetke ali ograja tanjši od minimuma za tisk.

Vsak rob ima svoje stikalo za ograjo. {{ui:gratingPlatform.postSpacing}} je največja razdalja med stebrički; {{ui:gratingPlatform.midrail}} in {{ui:gratingPlatform.toePlate}} dodata prečko na polovici višine in letev ob dnu. {{ui:gratingPlatform.opening}} pusti vrzel v ograji enega roba za lestev ali stopnice, s stebričkom na vsaki strani; {{ui:gratingPlatform.openingOffset}} se šteje od levega konca sprednjega in zadnjega roba ter od zadnjega konca levega in desnega roba.

Primer (merilo N): 12 × 8 mm z okvirjem 0,8 mm, ograja na vseh štirih robovih in odprtina 4 mm, 2 mm od vogala levega roba, torej na sredini kratkega roba. Nosilne palice 0,3 mm z razmiki vsaj 0,5 mm dajo 7 palic z razmiki 0,54 mm, prečke z razdaljo največ 1,5 mm pa 6 prečk na razdalji 1,49 mm.

### Palični stolp

{{ui:shape.latticeTower}} ti da dele antenskega stolpa za maketo pokrajine. Najdeš ga pod {{ui:library.section.architecture}}. Pri {{ui:latticeTower.part}} izbereš {{ui:latticeTower.section}}, {{ui:latticeTower.top}} s tulcem za cev antene, {{ui:latticeTower.basePlate}} ali {{ui:latticeTower.topPlate}}. Pri pravih stolpih so noge pogosto 30 cm narazen: v merilu 1:10 je to 30 mm pri {{ui:latticeTower.face}}.

![Sestavljen antenski stolp iz osnovne plošče, odseka in vrha ob posameznih delih na delovni plošči, na desni pa nastavitve paličnega stolpa.](shot:lattice-tower)

Deli z enakimi vrednostmi {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} in enakimi čepi se prilegajo drug na drugega. Čepi na nogah enega dela gredo v luknje pod naslednjim. Natisni temeljno ploščo, poljubno število odsekov in vrh ter jih sestavi. Vrednost 0 pri {{ui:latticeTower.pin}} izpusti čepe in luknje.

Za modelno železnico najprej izberi {{ui:archPart.scale}}: vse mere stolpa mu sledijo, ostaneta le {{ui:latticeTower.play}} in {{ui:latticeTower.bolt}}. Nato vpiši želeno mero kot pravo mero, deljeno z merilom, na primer `50ft/160` pri N. V majhnih merilih bi bile palice pretanke za tisk, zato se {{ui:latticeTower.minRod}} nastavi na 0,8 mm. Stolp je nekoliko močnejši od pravega, v nogah pa ni prostora za čepe.

{{ui:latticeTower.bracing}} določa, kako so noge povezane. Polja so razporejena enakomerno, nobeno ni višje od {{ui:latticeTower.bay}}. Velika vrednost {{ui:latticeTower.end}} pusti noge na obeh koncih proste, na primer za temelj.

Če želiš dele sestaviti v načrtu, jih poravnaj po sredinah in vsakega dvigni, dokler njegovo dno ne stoji na vrhu nog pod njim. Čepi so potem v luknjah.

Če naj se stolp proti vrhu oži, pri odseku ali vrhu nastavi {{ui:latticeTower.faceTop}} manjše kot {{ui:latticeTower.face}}. Naslednji del nad njim dobi to vrednost kot {{ui:latticeTower.face}}. Pri treh nogah sredine takih delov ne ležijo druga nad drugo, zato jih sestavi z načinom {{ui:mate.mode.point}}.

{{ui:latticeTower.wallBracket}} pri {{ui:latticeTower.part}} drži stolp na steni. Obroča objemata dve nogi, dva vijaka pa držita letev na steni. {{ui:latticeTower.reach}} se meri do sredine nog. Natisne se leže. Sodi tja, kjer se stikata dva odseka: obroča natakni na nogi od zgoraj, nato postavi naslednji odsek. {{ui:latticeTower.end}} obeh odsekov mora biti skupaj večje od {{ui:latticeTower.bracketHeight}}. Če se stolp proti vrhu oži, nosilcu pri {{ui:latticeTower.face}} nastavi vrednost, ki jo ima stolp na tem spoju; če sta obroča pretesna, povečaj {{ui:latticeTower.play}}.

## Objemka za cev

{{ui:shape.pipeClamp}} objame cev ali palico in se zategne z vijakom in matico. Najdeš jo v {{ui:library.section.connections}}. Leži plosko, kot se tiska: os cevi je navpična, vijak pa vodoraven.

![Objemka za cev v enem kosu, z žepom za matico v enem od ušes.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} preklaplja med {{ui:pipeClamp.onePiece}} in {{ui:pipeClamp.twoHalves}} (dve nasprotni reži in dva vijaka). {{ui:pipeClamp.strap}} ustvari polobroč z dvema ravnima stenskima ušesoma, skoznjimi luknjami in izbirnim pogreznjenjem za glavo (brez žepa za matico, samo za eno cev). Vklopi {{ui:pipeClamp.singleEar}} za objemko z eno luknjo in ušesom samo na eni strani. Možnost {{ui:pipeClamp.slots}} (samo za eno cev) zareže ozke reže v odprtino po vsej širini, tako da se obroč upogne in ni obremenjen, ko ga potisneš čez veliko cev; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} in {{ui:pipeClamp.slotDepth}} jih nastavljajo, zunanja stena pa vedno obdrži vsaj 1,2 mm. {{ui:pipeClamp.pClip}} naredi tanek trak skoraj okrog celotnega kabla ali cevi z dvema zaobljenima jezičkoma drug nad drugim na isti strani, ločenima z {{ui:pipeClamp.gap}}; en stenski vijak gre skozi oba jezička v steno (samo ena cev, brez ugreza in žepa za matico).
- {{ui:pipeClamp.spacer}} (samo pri možnosti {{ui:pipeClamp.strap}}) doda ločeno ploščo, ki pride med objemko in steno, tako da je cev od stene odmaknjena za vrednost {{ui:pipeClamp.spacerThickness}}. Ima enak obris in enake luknje za vijake kot objemka in leži ob njej, pripravljena za tiskanje. Izberi ustrezno daljše vijake.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} in {{ui:pipeClamp.wall}} določajo obroč; {{ui:pipeClamp.widthAlongPipe}} je višina.
- {{ui:pipeClamp.gap}} je reža, ki jo zapira vijak, {{ui:pipeClamp.screwSize}} pa izbere luknjo, poglobitev in žep za matico od M3 do M8.
- {{ui:pipeClamp.earLength}} podaljša ušesa čez obroč, da je prostor za podložke (ne pri {{ui:pipeClamp.pClip}}). Luknja ostane na sredini, uho pa ni nikoli krajše, kot zahtevata vijak in žepa.
- {{ui:pipeClamp.sinkHead}} in {{ui:pipeClamp.nutPocket}} je mogoče izklopiti ločeno za navadno luknjo na tisti strani.
- {{ui:pipeClamp.diameter2}} nad 0 doda poleg prvega drugi obroč z lastnim premerom, za dve cevi ena ob drugi: v enem kosu ima vsak obroč na svojem koncu svojo režo in vijak, pri dveh polovicah gre ena reža skozi oba obroča, na vsakem koncu pa je vijak. {{ui:pipeClamp.screwRows}} postavi pri široki objemki več vijakov drug ob drugem; širina se poveča zanje.

Vrstica pod {{ui:pipeClamp.parts}} pove, kateri vijak (ISO 4762) in matico kupiti ali katere stenske vijake pri stenski objemki ali P-objemki. {{ui:pipeClamp.widthAlongPipe}} se ustavi pri najmanjši širini, v katero gresta glava vijaka ali žep za matico, ki je navedena pod poljem, da telo ostane zaprto.

## Obešalo s ključavnično odprtino

{{ui:shape.keyhole}} je ključavnična odprtina okvirja za slike kot samostojna luknja, tako da lahko vsak del obesiš na žebelj ali vijak v steni. Najdeš ga pod {{ui:library.section.holes}}. Odprto je spodaj: postavi ga v hrbtno stran dela, ki leži na tiskalni plošči, s spodnjo stranjo na plošči. Glava vijaka gre skozi okroglo odprtino, nato del zdrsne navzdol, dokler se glava ne zatakne za rob.

- {{ui:prop.keyholeHead}} je okrogla odprtina za glavo; komora za robom je enako široka. {{ui:prop.keyholeLength}} je celotna ključavnična odprtina, od konca okrogle odprtine do konca reže.
- {{ui:prop.keyholeShank}} je ozka reža za steblo vijaka, {{ui:prop.keyholeLip}} rob, za katerega se glava zatakne, {{ui:prop.keyholeDepth}} pa globina žepa. Nad njim pusti vsaj 1,5 mm materiala.

Gledano od zgoraj reža kaže stran od tebe: obrni obliko tako, da kaže proti vrhu dela, kot bo visel. Raven strop komore je kratek most, ki se natisne brez podpor.

![Obešalo ključavnica kot luknja, z luknjo za glavo, dolžino reže, režo za steblo in robom v lastnostih.](shot:keyhole)

## Gradniki

V razdelku {{ui:library.section.bricks}} ima knjižnica gradnike, ki se prilegajo na čepke gradnikov, ki jih že imaš: ploščice, gradnike, gladke ploščice, osnovne plošče, strešnike, okrogle gradnike, stožce, kotne ploščice, loke in gradnike z luknjami. Vsak vnos je izhodišče; v lastnostih iz njega narediš katerokoli velikost. Deli so zgrajeni po merah, ki jih sistem uporablja že desetletja: 8 mm od čepka do čepka, ploščica visoka 3,2 mm in gradnik visok tri ploščice. Nastanejo le preprosti deli, brez napisov na čepkih in brez imena proizvajalca.

![Gradnik 2 × 4 na plošči z zatiči in nastavitve gradnika: vrsta, običajna velikost, dolžina in širina v zatičih, višina v ploščah.](shot:building-bricks)


{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} Zobnik in kolo se vrtita na lastni križni osi skozi njuno križno luknjo; zobnik ima 8 zob na čepek svoje velikosti, zato se dva zobnika ujemata, kadar sta njuni osi narazen za polovico vsote njunih velikosti: dva po 3 čepke pri razmiku 3 čepkov. Zobnike in kolesa tiskaj leže. Pri zobniku {{ui:prop.boreRotation}} zasuka križno luknjo v stopinjah, ne da bi premaknil zobe, gumb zraven pa z enim klikom nastavi zamik za pol zoba.

{{ui:library.section.bricksAdapter}}: trije deli, s katerimi lastna oblika ustreza gradnikom. {{ui:brick.type.studHoles}} in {{ui:brick.type.undersideHole}} sta izreza: postavi ju poravnano z ravno spodnjo stranjo oblike in oboje združi v skupino. {{ui:brick.type.studHoles}} izrežejo eno luknjo za vsak čepek in ustrezajo vsaki ravni spodnji strani, tudi med poševnimi stenami. {{ui:brick.type.undersideHole}} izreže celo votlino ploščice naenkrat in pusti cevke; globino določa {{ui:brick.plates}}. {{ui:brick.type.looseStuds}} so za raven vrh: postavi jih nanj, oboje združi v skupino in gradniki se tam pritrdijo. {{ui:brick.play}} velja za vse tri.

{{ui:brick.type.axleHole}}: os gre navpično skozi ploščico tam, kjer se srečajo štirje čepki. {{ui:brick.type.gutter}} ima namesto čepkov vzdolžni žleb, {{ui:brick.type.steps}} se proti zadnji strani dvigajo vrsto za vrsto. {{ui:brick.type.figure}} je majhen človek iz enega kosa, ki stoji na dveh čepkih. {{ui:brick.plates}} iz njega naredi otroka ali odraslega, nos pa kaže, kje je spredaj. {{ui:brick.type.movingFigure}} je isti človek iz štirih delov: natisni jih tako, kot ležijo, ter natakni glavo in roki, da se zaskočijo. Potem se glava vrti in roki nihata. {{ui:brick.play}} sklepe zrahlja ali zategne. Pri figurici, večji od običajne, je luknja v glavi sama od sebe malo širša, zato gre glava lažje gor.
Ustreza zatičem kock, ki jih že imaš.

- {{ui:brick.type}} spremeni vrsto dela. Ploščica, gradnik, gladka ploščica in osnovna plošča so vse {{ui:brick.type.block}}: razlikujejo se le po višini, čepkih in spodnji strani.
- {{ui:brick.commonSize}} takoj izbere običajno velikost. {{ui:brick.length}} in {{ui:brick.width}} štejeta čepke, {{ui:brick.plates}} šteje ploščice: 1 je ploščica, 3 gradnik. Vrstica pod tem navaja velikost v mm in pri strešniku njegov naklon.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} naredi gladko ploščico, {{ui:brick.studs.center}} zamaknjeno ploščico. {{ui:brick.hollow}} da cevke, ki primejo čepke spodaj; ko je izklopljeno, je spodnja stran polna kot pri osnovni plošči.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} podvoji vse, {{ui:brick.scale.mini}} prepolovi. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} prilagodi ujem tvojemu tiskalniku: najprej natisni gradnik 2 × 2 in ga preizkusi na gradnikih, ki jih imaš. Pretesno: povečaj za 0,05; preohlapno: zmanjšaj. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} Vrednost nastaviš pod {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} Pri 0 je luknja v običajni velikosti široka 4,8 mm; ne sledi nastavitvi {{ui:brick.play}}. Prikaže se, ko vklopiš {{ui:brick.playUnderOwn}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} Pri običajni velikosti je 1,2 mm standardno, od 1,5 mm naprej pa se stene dotikajo čepkov spodaj. Najprej poskusi na enem gradniku: z debelejšimi stenami se gradniki težje razstavijo. {{ui:brick.playForAll}} prenese naprej tudi debelino stene.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

Okvir sledi nastavitvam. Razen pri prosti velikosti vlečenje okvirja ali vpis velikosti vzame najbližje cele čepke in ploščice, tako da se del nikoli ne raztegne in še naprej ustreza drugim gradnikom. Gradnike tiskaj s čepki navzgor in brez podpor.

## Puščica

{{ui:shape.arrow}} je ploska puščica, ki kaže smer, na primer v katero stran se vrti gumb. Položi jo na ploskev in jo naredi izbočeno ali poglobljeno kot vsako obliko.

![Ravna in ukrivljena puščica. Ukrivljena je izbrana, njene nastavitve so na desni.](shot:arrow-shape)

- Ravna puščica kaže vzdolž svoje dolžine; {{ui:prop.arrowHeadWidth}} je njena širina. Ukrivljena teče po krogu v smeri urnega kazalca: {{ui:prop.diameter}} je zunanji rob konice, {{ui:prop.arrowAngle}} pa pove, kako daleč sega.
- {{ui:prop.arrowShaft}} in {{ui:prop.arrowHead}} določata obliko, {{ui:prop.arrowDouble}} doda drugo konico, {{ui:prop.arrowReverse}} pa obrne smer ukrivljene puščice.

## Jajce

{{ui:shape.egg}} v razdelku {{ui:library.section.basic}} je na začetku polno jajce. V nastavitvi {{ui:prop.eggParts}} namesto tega izbereš dve votli polovici, na primer da vanju za veliko noč skriješ sladkarije, ali nazobčano razpoko.

- {{ui:prop.width}} in {{ui:prop.height}} sta vedno meri zaprtega jajca; dva dela drug ob drugem zavzameta več prostora. {{ui:prop.eggWidest}} določa, kako visoko nad dnom je jajce najširše. {{ui:prop.eggBase}} mu da trdno oporo; brez njega se jajce iz enega kosa tiskalne plošče komaj dotika. {{ui:prop.eggHole}} je luknja za vrvico skozi konico, pri jajcu iz enega kosa vse do dna.
- Polovici se ločita na najširšem mestu. {{ui:eggParts.screw}}: skupaj ju drži navoj ({{ui:prop.pitch}} določa, kako grob je). {{ui:eggParts.slip}}: drži ju trenje. {{ui:eggParts.click}}: izboklina se zaskoči v žleb. Takšno jajce je široko vsaj 20 mm in visoko vsaj 30 mm; manjše se poveča na to velikost.
- {{ui:eggParts.hinge}}: jajce se odpira in zapira kot škatlica. Natisni obe polovici tako, kot stojita, ju sestavi in skozi tečaj kot zatič potisni kos filamenta 1,75 mm; vrstica pod {{ui:prop.eggParts}} pove, kako dolg. Spredaj se zaskoči izboklina ({{ui:prop.eggBead}} določa, kako trdno), z majhnim jezičkom nad njo pa se jajce odpre. Vrat ima tukaj stalno dolžino.
- {{ui:prop.eggNeck}} pove, kako daleč spodnja polovica sega v zgornjo; daljši vrat drži bolje. {{ui:prop.bearingClearance}} je prostor med njima na vsaki strani: več, če sta polovici pretesni, manj, če sta preohlapni. Pri novem jajcu se začne z zračnostjo tvojega tiskalnika, ko jo izmeriš s preizkusom ujemanja (v poglavju o tiskanju), sicer z 0,2 mm. Polovici, ki se vtakneta, začneta s polovico te vrednosti, ker ju drži le trenje. Pri zaskočnih moč zapiranja določa {{ui:prop.eggBead}}, ne zračnost: manj, če se ne zaskočita, več, če se prelahko ločita.
- {{ui:eggParts.crack}}: okoli jajca v cikcaku teče žleb; določata ga {{ui:prop.eggCrackWidth}} in {{ui:prop.eggCrackDepth}}. {{ui:eggParts.broken}}: dve votli lupini, katerih nazobčana robova se prilegata drug drugemu, brez spoja, ki bi ju držal. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} in {{ui:prop.eggCrackAt}} oblikujejo razpoko v obeh primerih.
- Jajce je narisano s toliko stranicami, kot jih zahteva njegova velikost. Izklopi {{ui:prop.sidesFollowSize}} in sam nastavi {{ui:prop.sides}}, od 32 do 512 v korakih po štiri; vrednost velja naokoli in od spodaj navzgor. Polovici, ki segata druga v drugo, nista nikoli bolj grobi, kot zahteva njuna velikost, da prostor med njima ostane. Natančno telo je vedno okroglo.

Polovici ali lupini stojita druga ob drugi, pripravljeni za tisk; {{ui:inspector.separateParts}} naredi iz njiju dva predmeta. Votli sta že, {{ui:prop.bentTubeWall}} pa določa, kako debeli sta. V vseh svojih oblikah je jajce natančno telo in izvoz STEP ga tako tudi zapiše. Jajce iz enega kosa izdolbeš z orodjem {{ui:editor.tool.hollow}}; če ima razpoko in stene rastejo {{ui:shell.direction.inward}}, pri tem postane mreža trikotnikov. {{ui:prop.eggPointedCeiling}} je privzeto vključeno, da se notranjost zoži v konico in se okrogla konca natisneta brez podpor; izključi ga za okroglo votlino kot zunanjost. Nizko, široko jajce nima prostora za tako strm strop in morda vseeno potrebuje podpore, prav tako jajce iz prejšnje različice.

![Spredaj jajce iz dveh polovic, ki se privijeta skupaj, za njim jajce iz enega kosa z nazobčano razpoko, zraven nastavitve s širino, višino, deli in najširšim mestom.](shot:egg)

Pri votlih polovicah in razbitih lupinah {{ui:shell.openWall}} izreže prosojne Voronojeve celice skozi oba dela, obroč stika, spoj, členki tečaja, jeziček, ravno dno in luknja za vrvico pa ostanejo polni. Vzorec oblikujejo {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} in {{ui:shell.openWallShuffle}}; {{ui:shell.openWallSupportFree}} je privzeto vklopljen in vrhove celic v položaju za tisk zašili navzgor, da tiskanje ne potrebuje podpor. Vklop {{ui:shell.openWall}} izklopi {{ui:prop.eggPointedCeiling}} za enakomerno debelino stene vse do vrhov (stikalo lahko kadarkoli znova vklopiš; takrat se tudi notranjost ob vrhovih natisne brez podpor).

![Jajce s tečajem in odprto Voronojevo steno, obe polovici druga ob drugi pripravljeni za tisk, zraven nastavitve.](shot:egg-open-wall)

## Profilna palica

{{ui:shape.profileBar}} v razdelku {{ui:library.section.basic}} je ravna palica s prerezom gradbenega profila, za okvirje, vodila in ojačitve. {{ui:prop.profileBarType}} izbere prerez: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} ali {{ui:profileBar.insert}}.

- {{ui:prop.width}} in {{ui:prop.height}} sta zunanji meri prereza, {{ui:prop.length}} je dolžina palice. {{ui:prop.profileBarWeb}} je debelina stoječega dela, {{ui:prop.profileBarFlange}} debelina plošč prečno nanj, {{ui:prop.profileBarRadius}} pa zaokroži kote med njimi. Nosilec I, ki je enako širok kot visok, je nosilec H. Pri U-profilu je stojina dno, pasnici pa sta obe strani.
- {{ui:profileBar.c}}: kot {{ui:profileBar.u}}, le da se obe stranici končata s kratkima ustnicama, obrnjenima navznoter, kot pri kovinskih stavbah. {{ui:prop.profileBarLipLength}} pove, kako daleč ustnica sega navznoter, merjeno od zunaj; ustnici sta debeli kot stranici ({{ui:prop.profileBarFlange}}). Profil stoji na ustnicah, zato se pri tiskanju premosti le zgornja stena.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} ponuja 35-milimetrsko letev DIN, visoko 7,5 ali 15 mm. Leži na obeh pasnicah, {{ui:prop.profileBarHat}} pa je zunanja mera dvignjenega dela. {{ui:prop.profileBarFlange}} naj ostane blizu izvirnika, da se sponke še prilegajo, {{ui:prop.profileBarWeb}} pa povečaj, če mora letev kaj nositi: plastika se upogne prej kot jeklo.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} ponuja 20, 30 in 40 mm z utorom na vsaki strani. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} in {{ui:prop.profileBarBore}} lahko spremeniš. Utori se med proizvajalci razlikujejo, zato najprej izmeri svoje matice. 20 × 40 mm ima po dva utora na vsaki dolgi strani in po enega na vsaki kratki.
- {{ui:profileBar.insert}}: s konca zdrsne v utor profila {{ui:profileBar.slotted}} in ga zapre poravnano z zunanjostjo. {{ui:prop.profileBarSize}} pove, kateremu profilu ustreza, {{ui:prop.snapFitClearance}} pa je reža na vsaki strani. Leži na široki strani, zato se natisne brez podpor. Za druge utore spremeni širino, višino in obe debelini.
- {{ui:prop.profileBarFill}} v nastavitvah oblike {{ui:profileBar.slotted}} ob njo položi polno palico, ki zapolni utor do dna. Sledi velikosti in dolžini profila, {{ui:prop.profileBarFillPlay}} pa je reža na vsaki strani. Vstavi se s konca in natisne brez podpor. Če profil izbrišeš, polnilo ostane, zato ga lahko natisneš samega; za druge utore ga kopiraj.
- {{ui:prop.profileBarSnap}} je pokrov, ki se v utor zaskoči od zunaj: njegovi nožici se na obeh straneh zatakneta za robova. {{ui:prop.profileBarSnapGrip}} pove, kako daleč segata za vsak rob. Vtisni jo od enega konca do drugega; ven jo vzameš tako, da med pokrov in rob potisneš majhen izvijač in jo dvigneš. Natisne se leže na pokrovu, brez podpor, in jo lahko skrajšaš na poljubno dolžino.
- Če naj palica drsi v drugem delu, jo kopiraj, iz kopije naredi luknjo in jo združi s tem delom. {{ui:prop.profileBarClearance}} poveča prerez luknje na vsaki strani; dolžina ostane, zato naj luknja na koncih malo štrli iz dela.

Vsak profil je natančno telo: njegove robove lahko zaokrožiš in posnameš, izvoz STEP pa ga tako tudi zapiše.

![Devet profilov drug ob drugem: I, T, U, C, Z in L, letev DIN, utorni profil ter vložek za utor.](shot:profile-bar)

![Utorni profil in ob njem njegovi polnili: polno in pokrivna letev, ki se zaskoči.](shot:profile-bar-fillers)

## Valovita pločevina

{{ui:shape.corrugatedSheet}} v razdelku {{ui:library.section.architecture}} je za strehe in stene modelov hiš, hal in lop. {{ui:prop.corrugatedType}} izbere prerez: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} ali {{ui:corrugated.seam}}.

- {{ui:prop.width}} in {{ui:prop.height}} sta zunanji meri prereza, {{ui:prop.length}} teče vzdolž valov. {{ui:prop.corrugatedThickness}} je debelina same pločevine.
- {{ui:prop.corrugatedPitch}} je razdalja od enega grebena do naslednjega. Na širino gre vedno celo število, zato se pločevina zgradi z najbližjim razmikom, ki se izide; pokaže ga vrstica pod nastavitvijo. Oba robova se končata ravno: položi dve pločevini eno ob drugo in vzorec teče naprej.
- {{ui:corrugated.rPanel}} in {{ui:corrugated.agPanel}} sta pločevini, s katerima je obložena večina kovinskih stavb v Severni Ameriki. Vsaka se začne z razmerji prave: razmik je pri panelu R 9,6-kratnik višine (12 proti 1 1/4 palca), pri panelu Ag 12-kratnik (9 proti 3/4 palca). Naj bo pločevina široka celo število razmikov, pa se razmerja natančno izidejo.
- Majhni valovi se natisnejo leže. Pločevino z velikimi valovi postavi na konec, sicer grebeni potrebujejo podpore.

Pločevina je natančno telo: vanjo lahko režeš luknje in zaobliš njene robove, izvoz STEP pa jo tako tudi zapiše.

![Šest pločevin druga ob drugi: val, trapezna, rebrasta, panel R, panel Ag in s stoječim zgibom.](shot:corrugated-sheet)

## Dragi kamen

{{ui:shape.gemstone}} v razdelku {{ui:library.section.basic}} ustvari okrasne kamne za nakit in izdelke. {{ui:prop.gemCut}} izbere enega od šestih brusov: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} ali gladek {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} določi širino zgornje table kot delež širine, {{ui:prop.gemGirdle}} debelino navpičnega roba v milimetrih, {{ui:prop.gemCrown}} pa delež krone pri celem kamnu.
- {{ui:prop.gemFlatBack}} je privzeto vklopljeno za lepljenje in tisk brez podpor. Izklopi ga za cel koničast kamen, ki se tiska s podporami ali obrnjen na tablo.
- Za prilegajoče se ležišče kamen podvoji, rahlo povečaj, spremeni v izrez in združi z osnovo.

Vsak brus je natančno telo: robove lahko zaoblite, izvoz v STEP pa ohrani natančne ploskve.

![Šest brusov drug ob drugem.](shot:gemstone)

## Oblikovani valj

{{ui:shape.shapedCylinder}} v razdelku {{ui:library.section.basic}} je valj, ki se mu zgornja in spodnja ploskev lahko izbočita ali vbočita, vsaka po svoje. Gledano od zgoraj je lahko tudi oval, črka D ali fižol.

- {{ui:prop.shapedEdge}}: višina stene. Ostane enaka, medtem ko {{ui:prop.shapedTop}} in {{ui:prop.shapedBottom}} premikata sredino obeh ploskev. Lahko tudi povlečeš piki nad sredino.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} za skledico enakomerne debeline ali {{ui:shapedBottomMode.mirror}} za lečo.
- {{ui:prop.shapedTopRim}} in {{ui:prop.shapedBottomRim}}: zaokrožita robova. {{ui:prop.shapedOpening}}: iz njega naredi obroč ali pušo, {{ui:prop.shapedWall}} pa je naokrog enaka.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} in {{ui:prop.shapedFullness}}: oblikujejo obris; 100, 50 in 0 je navaden krog ali oval.

Je natančno telo: lahko ga izdolbeš, uporabiš kot luknjo in mu zaokrožiš robove, izvoz STEP pa ga tako tudi zapiše.

![Štirje oblikovani valji: kupola, skledica, obroč in valj v obliki fižola.](shot:shaped-cylinder)

## Steza za frnikole

{{ui:shape.marbleTrack}} v razdelku {{ui:library.section.systems}} je kos proge, po kateri se kotalijo frnikole. {{ui:marbleTrack.type}} je {{ui:marbleTrack.straight}} ali {{ui:marbleTrack.curve}}; zavoj z več kot 360° je spirala. Natisni nekaj kosov in jih sestavi.

- {{ui:marbleTrack.slope}} pove, koliko se steza spušča, enakomerno po vsej dolžini: 6 % je 6 mm na 100 mm. Vrstica pod njim pokaže višinsko razliko od enega konca do drugega. Spirala je vedno dovolj strma, da gre frnikola pod zgornjim ovojem.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} za frnikole, {{ui:marbleTrack.flat}} za avtomobilčke. Za avtomobilček vpiši njegovo širino v polje {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} in {{ui:marbleTrack.wall}} določajo prerez. Na obeh koncih stoji navpično ne glede na naklon, zato se ujemajo vsi kosi z enakimi tremi vrednostmi: ravni in zaviti, z zaobljenim in ravnim dnom.
- {{ui:marbleTrack.pinHole}}: po dve na vsakem koncu. Vanje potisni kratke kose 1,75-mm filamenta, da povežeš dve stezi; vrstica pod nastavitvijo pove, kako globoke so luknje. Če tvoj tiskalnik majhne luknje natisne pretesno, jih malo povečaj.
- {{ui:marbleTrack.solid}} zapolni prostor pod stezo, zato se natisne brez podpor. To možnost lahko vklopiš do 350°; spirala potrebuje podpore.

Ko spremeniš nastavitev, zgornji konec ostane na mestu. Velikost spreminjaj z nastavitvami: če vlečeš za ročaje, se steza raztegne in njeni konci se ne ujemajo več z drugimi.

Če želiš progo sestaviti v urejevalniku, premakni zgornji konec naslednjega kosa k spodnjemu koncu prejšnjega, na isto višino. Je natančno telo: robove mu lahko zaokrožiš, izvoz STEP pa ga tako tudi zapiše.

![Steze za frnikole: ravna z zaobljenim žlebom, ravna z ravnim dnom, zavoj in spirala.](shot:marble-track)

## Pnevmatike in platišča

{{ui:shape.tyre}} in {{ui:shape.rim}} pod {{ui:library.section.mechanics}} sta obliki, ki se ujemata: za modele avtomobilov, tovornjakov in traktorjev ter za lastna majhna kolesa. Obe ležita plosko, z osjo navzgor in z zunanjo stranjo kolesa zgoraj.

![Pnevmatika z vstavljenim platiščem in ob njej nastavitve pnevmatike.](shot:tyre-rim)

- **Začni s prednastavitvijo:** seznam {{ui:wheel.preset}} ponuja sedem gotovih koles: {{ui:wheel.preset.car}}, {{ui:wheel.preset.offRoad}}, {{ui:wheel.preset.tractor}}, {{ui:wheel.preset.truck}}, {{ui:wheel.preset.balloon}}, {{ui:wheel.preset.buggy}} in {{ui:wheel.preset.slick}}. Prednastavitev nastavi vse vrednosti, pnevmatika in platišče iste prednastavitve pa se ujemata.
- **Mere s prave pnevmatike:** v polje {{ui:wheel.designation}} vnesi dimenzijo, zapisano na pravi pnevmatiki, na primer 205/55 R16, 31x10.5 R15, 335/80 R20, 7.50-16 ali 1300x530-533, in pod {{ui:wheel.scale}} izberi merilo svojega modela, od 1:5 do 1:160 ali lastno. Iz obojega se izračunajo mere v milimetrih. Polje lahko pustiš tudi prazno in sam vneseš vrednosti {{ui:wheel.diameter}}, {{ui:wheel.width}}, {{ui:wheel.rim}}, {{ui:wheel.rimWidth}} in {{ui:wheel.flange}}. Profil, pesto in druge podrobnosti rastejo in se manjšajo z velikostjo.
- **Pnevmatika in platišče kot komplet:** gumb {{ui:wheel.addRim}} pri pnevmatiki ali {{ui:wheel.addTyre}} pri platišču položi drugi del na mesto z enakimi merami. Nastavitev {{ui:wheel.play}} je reža med njima (za začetek 0,15 mm). Natisni ju ločeno ali ju združi v en kos. Za en kos nastavi zračnost malo pod ničlo, da se dela prekrivata.
- **Prerez:** nastavitve {{ui:tyre.treadWidth}}, {{ui:tyre.crown}}, {{ui:tyre.shoulder}} in {{ui:tyre.sidewall}} pnevmatiko spremenijo od ravne avtomobilske do okrogle balonske. Možnost {{ui:tyre.hollow}} z nastavitvijo {{ui:tyre.wall}} naredi votlo pnevmatiko za prožen filament.
- **Profil:** seznam {{ui:tyre.tread}} ponuja cestni profil, rebra, slick, terenske bloke, blatne in vojaške bloke, bloke v obliki V, traktorska rebra in čepe. Nastavi vrednosti {{ui:tyre.treadCount}}, {{ui:tyre.treadDepth}}, {{ui:tyre.groove}}, {{ui:tyre.treadRows}}, {{ui:tyre.treadAngle}} in {{ui:tyre.treadWrap}}. Možnost {{ui:tyre.treadFlip}} obrne vzorec za kolo na drugi strani vozila.
- **Bočnica:** polje {{ui:tyre.text}} doda lasten izbočen napis na zunanjo bočnico. Nastavitvi {{ui:tyre.rings}} in {{ui:tyre.ribs}} dodata obroče in venec kratkih reber. Možnost {{ui:tyre.innerSide}} postavi vse troje tudi na notranjo bočnico.
- **Platišče:** nastavitev {{ui:rim.style}} ponuja krake ali disk. Nastavi vrednosti {{ui:rim.spokes}}, {{ui:rim.spokeWidth}}, {{ui:rim.spokeTaper}}, {{ui:rim.spokeTwist}} in {{ui:rim.spokeSplit}} ali pa {{ui:rim.holes}} za jekleno platišče. Nastavitev {{ui:rim.dish}} da platišče z globokim robom, {{ui:rim.ring}} pa obroč beadlock ali zaporni obroč tovornjaškega platišča.
- **Pesto in os:** {{ui:rim.hub}}, {{ui:rim.bore}}, {{ui:rim.bolts}} na krogu iz nastavitve {{ui:rim.boltCircle}} kot glave vijakov ali luknje, {{ui:rim.cap}} ter {{ui:rim.axle}} za okroglo os, os v obliki črke D, kvadratno ali šesterokotno os z nastavitvijo {{ui:rim.axlePlay}}. Šesterokotnik 12 mm se prilega nosilcem koles RC-avtomobilov v merilu 1:10.

**Tisk:** pnevmatiko natisni leže. Možnost {{ui:tyre.treadChamfer}} posname spodnjo stran vsakega bloka profila pod 45°, zato profil ne potrebuje podpor, notranja bočnica pa ostane gladka, zato pnevmatika leži plosko na plošči. Za tiskalnik na smolo posnetje izklopi. Pnevmatika z okroglima bočnicama sloni na ozkem obroču in potrebuje podpore pod spodnjo bočnico. Tudi robova platišča sta poševna pod 45°. Platišče z ravno sredino se natisne s sprednjo stranjo navzdol brez podpor. Plošča lastnosti pod nastavitvami pove, kdaj pnevmatika ali platišče potrebuje podpore.

Obe sta natančni CAD-telesi za izvoz STEP. Pnevmatika z več kot 600 bloki profila ali z napisom, daljšim od 16 črk, se namesto tega zgradi kot fina mreža. Datoteka STEP natančne pnevmatike je velika, približno 10 do 40 MB, ker ima vsak blok svoje ploskve.

## Lestvica za ploščo

{{ui:shape.panelScale}} pod {{ui:library.section.enclosure}} ustvari merilne črtice in pokončne številke za vrtljive gumbe ter drsnike na čelnih ploščah ohišij za elektroniko. Telo sestavljajo le črtice, izbirni lok in številke brez osnovne plošče (privzeta višina 0,6 mm): pusti ga polnega za izbočen ali večbarven tisk na plošči ali preklopi na {{ui:inspector.hole}} za poglobitev oziroma gravuro.

- **{{ui:panelScale.type.dial}}:** razporedi črtice po krožnem loku okoli gumba. Nastavi {{ui:panelScale.diameter}} (privzeto 24 mm) in {{ui:panelScale.angle}} (30° do 360°, odprtina spodaj; pri 360° se podvojena končna črtica izpusti) ter po želji vklopi {{ui:panelScale.arc}} za povezavo notranjih koncev vseh črtic.
- **{{ui:panelScale.rotation}}:** (samo {{ui:panelScale.type.dial}}) zavrti lok v smeri urinega kazalca, napisi pa ostanejo pokončni. Ko je {{ui:panelScale.angle}} 270°, se s 45° začne pri 9. uri in konča pri 6. uri.
- **{{ui:panelScale.type.linear}}:** razporedi vodoravne črtice vzdolž navpične poti dolžine {{ui:panelScale.length}} (privzeto 60 mm), s {{ui:panelScale.numbers}} na levi, desni ali skritimi.
- **Vrednosti in črtice:** nastavi {{ui:panelScale.from}} in {{ui:panelScale.to}} (tudi razpone, kot sta 0 do 11 ali -20 do 3), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} in {{ui:panelScale.textSize}}. Razmik številk se izračuna iz višine besedila, pregoste črtice ali številke pa se samodejno razredčijo, da se nič ne prekriva.
- **{{ui:panelScale.labels}}:** namesto številk vpiši besede, ločene z vejicami, na primer AUX, CD, Radio, WWW za izbirnik vhodov. Vsaka beseda dobi glavno črtico, zato vrednosti in koraki niso potrebni; prazno mesto med dvema vejicama je črtica brez besede. Izprazni polje in številke se vrnejo. Deluje v obeh slogih.
- **Izrezi v plošči:** {{ui:panelScale.addShaftHole}} (privzeto 7 mm valj) ali {{ui:panelScale.addSliderSlot}} (kapsula v dolžini lestvice, privzeto široka 2 mm) doda običajno luknjo, poravnano z lestvico, ki jo združiš s čelno ploščo.

To je natančno CAD-telo z ravnimi ploskvami črtic, pravimi krožnimi loki in natančnimi krivuljami pisave za izvoz STEP in orodja za robove.
