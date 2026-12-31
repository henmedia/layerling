---
title: Skice: od obrisa do telesa
summary: Nariši raven obris, zaobli ali posnemi vogale in iz njega izvleci ali zavrti telo.
---

Vsega ni mogoče sestaviti iz osnovnih oblik. Za dele z lastnim obrisom, na primer držalo, profil zoba ali vazo, najprej narišeš **obris** in iz njega naredi telo. Za to je način skice.

## Začetek skice

Zgoraj preklopi z {{ui:editor.modeGeometry}} na {{ui:editor.modeSketch}}. V skupini {{ui:sketch.group.create}} traku stojijo drug ob drugem trije gumbi za to, kaj naj postane obris:

- **{{ui:sketch.extrude}}:** Obris se potegne v višino, kot modelček za piškote.
- **{{ui:sketch.revolve}}:** Obris se zavrti okoli osi, kot na stružnici. Tako nastanejo vaze, kozarci, stožci in vse, kar je okroglo.
- **{{ui:sketch.sweep}}:** Obris se povleče vzdolž poti: kabelski kanal z ovinkom, cev, obroč okoli oblike. Glej spodaj Vleka vzdolž poti.

Potem urejevalnik pokaže list z mrežo. To je tvoja risalna površina.

Skica leži na delovni ravnini. Če želiš risati na ploskev telesa, na primer za obris, ki naj se začne višje, najprej s [[W]] postavi delovno ravnino na to ploskev (glej [Pogled in delovna ravnina](chapter:view-and-workplane)), nato začni skico.

## Risanje

Orodna vrstica skicirnega načina je razdeljena v področja. Spodaj ima vsako orodje svojo kartico: kaj narediš, en korak na vrstico, in za puščico, kaj se zgodi potem. Tipka na desni strani kartice izbere orodje.

### Orodja za risanje

::: icon=line {{ui:sketch.line}} | [[1]]
= Riše ravne črte od točke do točke.
Klikaj točke eno za drugo.
Pridrži [[Shift]], da se nova črta zaskoči v korakih po 15°, vodoravno in navpično vključeno.
Tap na [[X]] ali [[Y]] namesto tega drži črto natanko vodoravno ali navpično, dokler ne klikneš; to kažeta črtkana črta in obvestilo zgoraj, ista tipka znova pa jo sprosti.
Med risanjem kolesce miške povečuje in pomanjšuje pogled. Med vrtenjem drži [[Z]], če želiš namesto tega črto malo podaljšati ali skrajšati: 0,01 mm na zarez, skupaj s [[Shift]] 0,1 mm.
=> Ob kazalcu se prikažeta dolžina in kot nove črte.
Kako vpišeš, kako dolga naj bo, glej [Črte po meri](#crte-po-meri).
> Točka, ki jo klikneš, pade na mrežo, nastavljeno pod {{ui:inspector.snapGrid}}, razen če se zaskoči na bližnji vogal ali sredino. S pridržano tipko [[Shift]] ima prednost korak 15°: dolžina še vedno raste po korakih mreže, konec pa lahko leži med črtami mreže.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Riše krožni lok skozi tri točke.
Klikni oba konca loka.
Klikni tretjo točko, skozi katero naj teče lok.
=> Do tretjega klika kazalcu sledi predogled; po kliku sporočilo navede polmer.
=> Konec, kliknjen na obstoječo točko, se poveže z njo, tako da lok lahko sklene obris.
[[Esc]] zavrže doslej kliknjene točke; drugi [[Esc]] se vrne na {{ui:sketch.select}}.
> Ko je lok narisan, je navadna geometrija iz točk in krivulj: premikaj, reži ali briši ga kot vsako drugo črto.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Riše Bézierjeve krivulje z ročicami, ki jih povlečeš pri vsaki točki.
Klikni točko in povleci v smer, v katero naj črta teče naprej, kot s pisalom v Illustratorju ali Inkscapu.
=> Dlje kot vlečeš, bolj se ukrivi.
=> Odsek do nove točke se ukrivlja že med vlečenjem, tako da vidiš, kaj nastaja.
=> Ko spustiš, se ukrivi tudi črtkana črta do kazalca: pokaže naslednji odsek tako, kot bi ga narisal klik.
> Prihajaš iz Tinkercada in želiš samo klikati točke? Vzemi {{ui:sketch.smooth}}.
> Prvi odsek se na začetku upogne le, če vlečeš tudi pri prvi točki. Samo kliknjena črta iz nje izide ravno; če jo želiš upogniti pozneje, izberi točko z {{ui:sketch.select}} in povleci njeno ročico.
> Točka, na katero samo klikneš, ne vleče ničesar: med dvema kliknjenima točkama črta ostane ravna, kot v Tinkercadu. Njeni ročici sta vseeno prikazani, zato jo lahko upogneš pozneje.
> Ko je v skupini za risanje vklopljen {{ui:sketch.bezierSplit}} ([[8]]), dobijo nove povlečene Bézierove točke takoj ločene ročice: med vlečenjem se obe še vedno izvlečeta simetrično, nato pa se vsaka stran nastavlja posebej, layerling pa si stikalo zapomni.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Nariše gladko, tekočo krivuljo skozi kliknjene točke.
Klikaj točke eno za drugo.
=> Položi tekoč potek skozi točke, ki jih klikneš.
> Na obeh koncih odprte črte krivulja teče naravnost proti naslednji točki, zato se prvi in zadnji odsek upogneta manj kot ostali. Če želiš katerega upogniti bolj, izberi njegovo končno točko z {{ui:sketch.select}} in povleci njeno ročico. V sklenjenem obrisu se vse točke upognejo enako.
:::

::: Sklenitev ali konec črte
Za sklenitev obrisa na koncu znova klikni prvo točko.
Verigo črt končaš brez sklenitve obrisa z desnim klikom brez premikanja kazalca ali z dvojnim klikom na zadnjo točko.
Tudi [[Esc]] konča verigo, orodje pa ostane dejavno za naslednjo črto; drugi [[Esc]] se vrne na {{ui:sketch.select}}.
Če sredi verige preklopiš na {{ui:sketch.line}}, {{ui:sketch.bezier}} ali {{ui:sketch.smooth}}, se črta nadaljuje od zadnje točke.
=> Telo nastane samo iz **sklenjenega** obrisa.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Riše prostoročne poteze, ki postanejo urejive točke in krivulje.
Riši s pisalom, prstom ali miško, kot na papir.
=> Ko ga dvigneš, črta postane navadne točke: vogal, kjer je ostro zavila, gladke točke vmes, le toliko, kolikor jih oblika potrebuje, zato lahko vsako pozneje povlečeš.
Za drobne podrobnosti povečaj: bliže ko gledaš, natančneje črta sledi tvoji roki.
=> Črta, ki se konča tam, kjer se je začela, se sklene v obris, iz katerega lahko nastane telo; odprta ostane črta, za {{ui:sketch.stroke}} ali kot pot za vlečenje.
Začni na črtah ali na predlogi, da sliko prerišeš z roko.
Začni ali končaj potezo na odprtem koncu, da nadaljuješ to črto, tako da lahko obliko narišeš v več potezah.
> Poteza se ne drži mreže, da sledi tvoji roki. Točka, ki jo povlečeš pozneje, pa se nanjo pripne, razen če je {{ui:inspector.snapGrid}} izklopljena.
:::

> Dokler se ne riše črta, [[1]] do [[5]] izberejo risalno orodje, [[6]] do [[8]] pa vklapljajo in izklapljajo {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} in {{ui:sketch.bezierSplit}}; med risanjem črte številke vpisujejo njeno dolžino (glej spodaj). Z orodjem {{ui:sketch.select}} in izbranimi črtami ali točkami [[1]] do [[3]] te namesto tega spremenijo: [[1]] naredi črte ravne in točke ogliščne, [[2]] spremeni črte v krivulje, [[3]] pa naredi točke gladke. [[8]] razdeli ročici izbranih gladkih točk. Če ni nič izbrano, izberejo orodje kot prej.

> Med risanjem črte, krivulje ali loka puščice premikajo naslednjo točko za en korak mreže ([[Shift]] za večji korak, [[Alt]] za fin korak) in pokažejo predogledno črto z dolžino in kotom kot običajno; [[Enter]] postavi točko na to mesto, premik miške pa spet preda nadzor kazalcu.

### Oblike

::: {{ui:sketch.addShape}}
= Postavi pripravljen obris, kot so pravokotnik, krog, mnogokotnik ali zvezda.
Izberi že pripravljen obris: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (plošča z izvrtinami), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} ali {{ui:sketch.star}}.
Klikni jo, da jo poneseš s kazalcem in s klikom postaviš na želeno mesto (če je {{ui:workspace.cruise}} izklopljeno, pristane v izhodišču skice; [[Esc]] prekliče), ali jo povleci iz menija tja, kamor jo želiš. Nova oblika ostane takoj izbrana.
Spodaj v meniju {{ui:sketch.polygonSides}} nastavi število stranic večkotnika in krakov zvezde, {{ui:sketch.starInner}} pa, kako globoko segajo doline zvezde proti sredini (10 do 90 odstotkov zunanjega polmera).
=> Obe vrednosti veljata za naslednjo dodano obliko.
=> Kot vse skicirne oblike so potem navadna oglišča, zato jih lahko eno za drugim premikaš, zaobljuješ ali posnameš.
> Pravokotnik začne s širino in globino, ki sta v nastavitvah pod {{ui:workspace.shapeDefaults}} določeni za kvader, krog in elipsa pa s širino tamkajšnjega valja; brez lastne nastavitve in pri ostalih oblikah merijo 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Uvozi datoteko SVG kot črte in krivulje skice v pravi velikosti.
Uvozi datoteko SVG neposredno v skico kot črte in Bézierjeve krivulje iz skupine {{ui:sketch.group.draw}} – delujejo tako zaprti obrisi kot odprte črte, v velikosti iz datoteke. Če datoteka navaja velikost strani v milimetrih, centimetrih, palcih ali točkah (`width="14.9906mm"`), kot to počnejo izvozi iz CorelDRAW, Illustratorja ali Inkscapa, dobiš točno to velikost, ne glede na to, kako gosta je lastna koordinatna mreža datoteke; datoteka brez take velikosti se prebere tako, da je ena enota en milimeter.
Izberi {{ui:sketch.importSvgConstruction}}, da vse uvožene črte v enem koraku vstaviš kot pomožne črte, pripravljene kot pot za vlečenje po poti.
=> Uvožene črte ostanejo izbrane, da jih lahko takoj premakneš, povečaš ali postaviš, [[Ctrl]]+[[Z]] pa v enem koraku razveljavi celoten uvoz.
:::

::: Prekrivajoči se obrisi
Potisni dva sklenjena obrisa čez drugega.
=> Ostaneta dve telesi, ki se v 3D-urejevalniku združita; prekrivanje ni luknja.
=> Premikanje ne poveže črt tam, kjer se križajo, zato lahko oblike spet razmakneš.
Če pa črto potegneš čez druge, layerling postavi točko na vsako križišče.
> Luknja nastane samo iz obrisa, ki leži povsem znotraj drugega.
:::

### Izbiranje in spreminjanje

::: icon=select {{ui:sketch.select}}
= Izbere, premika, spreminja velikost in obrača točke, črte ter obrise.
Klikni točko ali črto in jo povleci, da jo premakneš.
Klikni znotraj sklenjenega obrisa, da izbereš celotni obris; v luknji izbere luknjo.
=> Takoj ga lahko premakneš ali mu spremeniš velikost.
Pridrži [[Shift]] in klikni, da dodaš točko, črto ali sklenjen obris k izboru ali ga odstraniš iz njega, tako da jih lahko več premakneš hkrati.
Povleci okvir čez prazno površino, da izbereš vse v njem; pridrži [[Shift]] med vlečenjem, da dodaš k izboru.
Povleci črto, da jo premakneš na obeh koncih ali celoten izbor, če sodi k njemu.
Smerne tipke premaknejo izbor za en korak mreže, s [[Shift]] za večjega.
Pridrži [[Shift]] med vlečenjem, da ostane gibanje na eni osi.
Med vlečenjem tapni [[X]] ali [[Y]], da premik ostane na tej osi, dokler ne spustiš; ista tipka znova ga sprosti.
Med vlečenjem zavrti kolesce miške, da vlečeno pomakneš korak dlje v smeri vlečenja; kar kolesce doda, ostane, dokler ne spustiš.
:::

::: Okvir okoli izbora
Povleci vogalno ročico, da hkrati spremeniš širino in višino; pridrži [[Shift]], da ohraniš razmerje, in [[Alt]], da spreminjaš velikost okoli sredine (lahko v kombinaciji s [[Shift]]).
Povleci stransko ročico, da spremeniš samo eno smer (z [[Alt]] simetrično okoli sredine).
Klikni mehurček za širino ali višino, da vpišeš novo mero, tudi kot račun (»60+12,5«) ali v odstotkih (»150%«).
Povleci ukrivljene puščice ob vogalih, da zavrtiš ves izbor okoli njegove sredine.
=> Številka nad kazalcem kaže kot; s pridržano tipko [[Shift]] se premika v korakih po 15°.
=> Med vrtenjem se pokaže obroč: s kazalcem v njem se vrtenje zaskoči po 22,5°, zunaj njega gre po celih stopinjah, ne glede na mrežo.
[[R]] zavrti cel sklenjen obris za 45° ob vsakem pritisku.
Zavrti kolesce miške, medtem ko držiš ročaj, da izbor povečaš ali zmanjšaš za korak ali ga zavrtiš za korak dlje. Pri vrtenju je ena zareza 0,1°, s tipko [[Ctrl]] 0,01°, zato gredo tudi delčki stopinje.
:::

::: Vrstica nad skico
{{ui:sketch.keepProportions}} ohrani razmerje brez [[Shift]]: vogali in stranice potem raztegujejo v obe smeri enako, vpisana širina ali višina pa spremeni tudi drugo.
=> layerling si stikalo zapomni.
Polji X in Y kažeta, kje leži sredina izbora, v enoti delovnega prostora, od izhodišča skice. Vpiši vrednost, da ga premakneš tja, recimo luknjo natanko 12 mm od sredine. Y raste navzgor, kot v 3D-urejevalniku.
Z dvema ali več izbranimi obrisi jih vrstica poravna: levo, na sredino ali desno ter zgoraj, na sredino ali spodaj, po okvirju okoli vseh.
=> Vsak obris se premakne v celoti in ohrani obliko; poravnana na sredino v obe smeri postaneta dva kroga obroč.
:::

::: Zaklepanje obrisa | [[Ctrl]]+[[L]]
Klikni {{ui:sketch.lockOutline}} v vrstici, da zakleneš izbrani obris kot zaklenjeno telo v 3D-urejevalniku.
=> Ni ga več mogoče premakniti, mu spremeniti velikosti, ga zavrteti ali spremeniti. Njegove črte zbledijo, točke posivijo, ročice okvirja pa posivijo in se ne odzivajo.
=> Črte se v njegovih vogalih še vedno lahko začnejo.
=> Pri poravnavanju obrisov zaklenjen obris ostane, kjer je, ostali pa se poravnajo nanj.
Da ga sprostiš, klikni ključavnico v njegovem kotu, dokler je izbran, ali klikni {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Doda točke na črto ali jih odstrani, pri čemer obris ostane zaprt.
Klikni odsek, da dodaš točko.
=> Orodje ostane izbrano, zato lahko dodaš več točk eno za drugo.
Z orodjem {{ui:sketch.select}} točko doda tudi dvojni klik na črto.
Klikni točko, da jo odstraniš.
=> layerling poveže njeni sosedi, tako da obris ostane sklenjen.
=> Na križišču, na primer kjer črta prereže krog, se povežejo stranice, ki tečejo naravnost naprej: lok z lokom, črta s črto, in krog ostane okrogel.
:::

::: icon=erase {{ui:sketch.erase}}
= Odstrani točke, črte ali posamezne dele loka s klikom ali vlečenjem.
Klikni točko ali črto, da jo odstraniš.
Povleci okno čez več elementov, da odstraniš vse v njem.
Če je kaj izbrano, gumb izbriše izbor.
Če želiš odstraniti samo kos kroga, recimo za zaobljen vogal, klikni natanko ta kos loka med dvema točkama.
=> Ostalo ostane.
:::

::: Zapiranje vrzeli
Povleci en odprt konec na drugega, na primer po brisanju ene stranice šestkotnika.
=> Pripne se tja in oba postaneta ena točka, zato je obris spet sklenjen.
:::

::: icon=image {{ui:sketch.addImage}}
= Pod skico postavi predlogo slike za prerisovanje.
Položi sliko predloge pod skico, da jo prerišeš, glej [Slika kot predloga](#slika-kot-predloga).
:::

### Odložišče in zgodovina

::: Kopiraj, prilepi, podvoji, izbriši
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} in {{ui:editor.tool.delete}} delujejo na izbrane točke, črte in slike, kot v 3D-urejevalniku; [[Ctrl]]+[[X]] izreže.
=> Prilepljena in podvojena geometrija pristane z vsaj 10 mm razmika ob izvirniku, v celih korakih mreže pripenjanja, na prostem mestu, kjer se ne dotika nobene obstoječe črte, tako da se nikoli ne poveže z obstoječim.
=> Ostane izbrana, tako da jo lahko takoj povlečeš na mesto.
=> Da kopijo postaviš, kamor želiš, izberi več delov (ali sliko predloge), drži [[Alt]] (na Macu [[Option]]) in povleci eno od njihovih črt, znotraj njihovega okvira ali sliko. Posamezna izbrana črta se s tem potegom namesto tega ukrivi.
=> Če nato pritisneš [[Ctrl]]+[[D]], gre naslednja kopija za enak premik naprej, kot v 3D-urejevalniku: en poteg in nekaj pritiskov naredi celo vrsto. Enako velja za kopijo, ki jo po podvajanju premakneš. Take kopije se lahko tudi dotikajo drugih črt ali jih križajo. Ko izbereš kaj drugega ali kopijo zavrtiš ali ji spremeniš velikost, gre naslednja spet na prosto mesto.
{{ui:sketch.undo}} in {{ui:sketch.redo}} gresta korak nazaj in spet naprej.
:::

### Opombe

::: {{ui:editor.tool.note}} | [[N]]
Klikni {{ui:editor.tool.note}} pod {{ui:sketch.viewControls}}, nato klikni, kamor naj gre opomba: kamor koli, tudi na črto.
Povleci buciko, da jo premakneš; klik na buciko zloži kartico.
=> Opombe skice pripadajo njenemu telesu: v 3D-pogledu sedijo na vrhu izvlečenega ali vzdolž poti povlečenega telesa in na narisanem profilu zavrtenega telesa ter se premikajo z njim.
=> Ko skico znova odpreš, pokaže vse opombe telesa, tudi tiste, postavljene v 3D.
{{ui:sketch.undo}} prekliče opombo tako kot črto, {{ui:sketch.cancel}} pa zavrže spremembe opomb.
> Več v poglavju [Merjenje in opombe](chapter:measuring-and-notes).
:::

### Pogled in mere

::: Premikanje pogleda
Premikaj ga s srednjim gumbom miške ali s [[Shift]] oziroma [[Ctrl]] in desnim gumbom miške, kot v 3D-urejevalniku. Pogled premakneš tudi z vlečenjem z levim gumbom, medtem ko držiš [[Ctrl]].
Brez srednjega gumba, na primer na sledilni ploščici prenosnika, {{ui:camera.showScrollbars}} v {{ui:camera.controls}} da skici enaka dva drsnika kot v 3D-urejevalniku: enega spodaj in enega ob desnem robu.
Ko ni nič izbrano, ga premikajo tudi [[Ctrl]] in puščice: za desetino pogleda na pritisk, s [[Shift]] povrhu za polovico; skica se premakne v smer puščice.
[[Home]] spet pokaže celotno delovno ravnino, [[F]] se približa izboru (brez izbora naredi isto kot [[Home]]), [[+]] in [[−]] pa približata in oddaljita, kot v 3D-urejevalniku.
Ko ni nič izbrano, dvoklikni prazno mesto, da ga premakneš na sredino pogleda.
> {{ui:workspace.doubleClickCentersView}} v nastavitvah izklopi dvoklik.
:::

= {{ui:sketch.showMeasurements}} skrije in prikaže dolžine črt, kote in koordinate točk v skici.

::: Mere
Klikni črto ali točko.
=> Skica pokaže dolžino črte, pri točki pa dolžine črt, ki se tam srečajo.
{{ui:sketch.showMeasurements}} v vrstici pogleda na levi skrije in spet pokaže te mere, če motijo, na primer pri oblikovanju krivulj. Ko kazalec miruje na točki, majhna oznaka ob njej pokaže X in Y točke, v enoti delovnega prostora, od izhodišča skice, in ji sledi med vlečenjem; gumb skrije tudi to oznako.
{{ui:camera.tapeTools}} v vrstici pogleda na levi meri razdaljo med dvema točkama; deluje tudi pri skritih merah.
:::

![Obris v obliki črke L. Ob izbranem ogliščku zgoraj levo stojita dolžini obeh črt v milimetrih in kot med njima v stopinjah.](shot:sketch-outline)

::: Vpisovanje dolžine
Klikni mehurček mere ravne črte in vpiši dolžino.
[[Enter]] jo sprejme, [[Esc]] prekliče.
=> Črta obdrži svojo smer, njena začetna točka ostane, kjer je, črte na drugem koncu pa gredo zraven. Če je izbrana končna točka, se premakne ta.
[[Alt]]+[[Enter]] namesto tega podaljša črto na obe strani okoli njene sredine.
=> Pri krivuljah mehurček kaže samo dolžino.
:::

## Črte po meri

Ko si z {{ui:sketch.line}} ali {{ui:sketch.smooth}} postavil prvo točko, preprosto vpiši številko: ob črti se odpreta dve polji, {{ui:sketch.typedLength}} v enoti delovnega prostora in {{ui:sketch.typedAngle}} v stopinjah. S [[<]] ali [[Tab]] preskočiš na kot, tako da »50<30« da 50 mm dolgo črto pod 30°, kot v AutoCADu. [[Enter]] postavi točko in takoj vpišeš naslednjo črto; [[Esc]] zapre polji, ne da bi končal črtni potek.

Kot šteje od desne proti nasprotni smeri urnega kazalca: 0° v desno, 90° navzgor, 180° v levo, 270° navzdol. Če ga pustiš prazno, črta sledi kazalcu, torej podaš samo dolžino in smer pokažeš z miško. Računi, kot je »40+12,5«, gredo v obeh poljih. Če bi točka pristala predaleč zunaj plošče, ti polje to pove in čaka na drugo mero.

## Ukrivljanje ravne stranice

Izberi ravno črto in v vrstici, ki se pokaže, klikni {{ui:sketch.curveLine}}: stranica se zaobli v krivuljo kot v Tinkercadu in pokaže svoji dve ročici. Povleci ju, da oblikuješ krivuljo; dlje kot ročica štrli, močnejši je ovinek. Pod kazalcem se ročica obarva oranžno in ujame tudi klik tik ob njej, tako da se slika predloge pod njo ne premakne po nesreči. {{ui:sketch.straightenLine}} stranico spet naredi ravno. Izbrano točko lahko z {{ui:sketch.smooth}} zaobliš: dobi lastni ročici, črti ob njej pa postaneta krivulji. Ko izbereš tri ali več točk, {{ui:sketch.curveThroughPoints}} v vrstici položi eno gladko krivuljo od prve do zadnje, skozi vsako točko vmes, tako kot jo nariše orodje {{ui:sketch.smooth}}; črte onkraj obeh koncev ostanejo, kot so. V drugih programih se to imenuje »Fit curve« ali »Fit point spline«. Razlika: {{ui:sketch.curveLine}} ukrivi vsako izbrano stranico posebej in ohrani vogale med njimi, za lok na eni stranici; {{ui:sketch.curveThroughPoints}} skozi točke položi eno krivuljo brez vogalov, za glajenje nazobčanega, prerisanega roba. Klikni ročaj in zasveti: puščične tipke ga nato premaknejo za en korak mreže, s [[Shift]] za večji korak, tako da krivuljo nastaviš natančno. {{ui:sketch.flipCurve}} premakne izbočenost ukrivljene stranice na drugo stran premice med njenima koncema, če je izbočena v napačno smer. {{ui:sketch.splitHandles}} v vrstici v enem koraku razveljavitve loči ročice izbrane krivuljne točke ali več izbranih točk in črt hkrati brez spremembe oblike; ostri vogali brez ročic in zaklenjene točke ostanejo nespremenjeni.

Točka kaže svojo vrsto z obliko: **krog** je gladka točka, **kvadrat** je točka, katere ročaji se premikajo ločeno (razdeljeni ročaji), **romb** je vogal brez ročajev.

Z orodjem {{ui:sketch.select}} [[Alt]] in klik na točko spremenita vogal v gladko točko, gladko ali razdeljeno točko pa nazaj v vogal. Če ob prijemu ročice držiš [[Alt]], se ročici razdelita in se premika samo ta stran. [[8]] razdeli ročici izbranih gladkih točk.

Z orodjem {{ui:sketch.select}} drži [[Alt]] in povleci kjerkoli vzdolž črte, da ravno stranico takoj ukriviš ali preoblikuješ krivuljo s sprotnim predogledom; končni točki ostaneta na mestu, ročici pa se samodejno prilagodita (gladke točke ohranijo nasprotno ročico v isti črti). Spustitev shrani en korak razveljavitve, [[Esc]] prekliče, navadno vlečenje pa še naprej premika črto.

Vrednosti lahko tudi vpišeš. Izbrana točka v vrstici pokaže {{ui:sketch.selectionX}} in {{ui:sketch.selectionY}}: kje leži, v enoti delovnega prostora, od izhodišča skice, Y se šteje navzgor. Klikni ročaj in vrstica namesto tega pokaže {{ui:sketch.handleX}} in {{ui:sketch.handleY}}: kje leži ročaj glede na svojo točko. Pri gladki točki se nasprotni ročaj zasuka z njim. Daj ustreznemu ročaju na drugi strani enak Y in X z nasprotnim predznakom, pa bo krivulja natančno zrcaljena; {{ui:sketch.mirror}} zrcali celo polovico naenkrat.

Če želiš dve ravni črti poravnati, izberi tisto, ki naj se zavrti, v vrstici klikni {{ui:sketch.makeParallel}} ali {{ui:sketch.makePerpendicular}} in nato drugo črto. Izbrana črta se zavrti okoli enega svojih koncev, dokler ni vzporedna ali pravokotna na drugo, pod katerim koli kotom, in obdrži dolžino; druga črta ostane, kjer je. Na ravni stranici sklenjenega obrisa se okoli tega konca zavrti celotna oblika in ohrani svojo obliko, razen če je druga črta stranica iste oblike: takrat se zavrti samo izbrana stranica. Če se črti srečata v kotu, se zavrti okoli tega kota. To je enkraten korak: nič ne ostane povezano, zato lahko potem prosto premikaš katero koli črto.

![Spodnja stranica obrisa v obliki L, upognjena v krivuljo, z dvema ročicama na koncih.](shot:sketch-curve)

## Odčitavanje in vpisovanje kotov

Če klikneš oglišče, v katerem se srečata **dve ravni črti**, layerling poleg dolžin pokaže **kot** med njima v stopinjah, z majhnim lokom. V sklenjenem obrisu je to kot v notranjosti oblike, vboklina se torej bere nad 180°. Klikni vrednost in vpiši nov kot. Potem se ena od obeh črt zavrti okoli vogala in obdrži dolžino, druga ostane, kjer je. Črta, ki se vrti, je črtkana; s [[Tab]] preskočiš na drugo, [[Enter]] sprejme in [[Esc]] prekine. Kar visi na drugem koncu zavrtene črte, gre zraven.

Zaklenjena točka ostane, kjer je, in vpisana vrednost se temu prilagodi: dolžina premakne prosti konec črte, kot pa zavrti črto, katere drugi konec je prost. Zakleneš lahko tudi eno samo točko: izberi jo in pritisni [[Ctrl]]+[[L]]. Tako obris natančno urediš vogal za vogalom: zakleni vogal, vpiši dolžino in kot naslednje črte, zakleni njen konec in nadaljuj.

Če premakneš točko, se spremenijo trije koti: pri njej sami in pri obeh sosednjih ogliščih na drugem koncu njenih črt. Zato layerling pokaže tudi ta dva in vsakega lahko klikneš in vpišeš. Tako nastaviš na primer vogal spodaj levo na 75,5°, medtem ko je zgoraj levo izbrana točka, ki se zato premakne. Tudi tu smeš računati, npr. »90-14,5«.

Kjer krivulja trči ob vogal ali se steka več kot dve črti, kota ni. Gumb {{ui:sketch.showMeasurements}} v vrstici pogleda na levi skrije kot skupaj z dolžinami.

## Zaokroževanje ali posnetje vogalov

= {{ui:sketch.chamferCorner}}: poševno odreže vogal obrisa.
= {{ui:sketch.filletCorner}}: zaokroži vogal obrisa z izbranim polmerom.

Klikni oglišče in izberi {{ui:sketch.filletCorner}} ali {{ui:sketch.chamferCorner}}. Pokaže se majhno polje za {{ui:sketch.filletRadius}} oziroma {{ui:sketch.chamferDistance}}. Vpiši mero in potrdi s kljukico. To gre za vogale med dvema ravnima črtama. Polje se začne z nazadnje uporabljeno mero, ločeno za zaokrožitev in posnetje, zato naslednje oglišče dobi isto s klikom in [[Enter]].

Tudi več oglišč naenkrat deluje: izberi jih s [[Shift]] in klikom na vsako ali jih obkroži z okvirjem ter v vrstici, ki se pokaže, izberi {{ui:sketch.filletCorner}} ali {{ui:sketch.chamferCorner}}. Vsa dobijo isti polmer ali razdaljo. Kjer si dve izbrani oglišči delita stranico, vsako vzame največ 45 % nje, zato pravokotnik, zaokrožen povsod, na vseh ogliščih izpade enako. Točke, ki niso oglišče med dvema ravnima črtama, se izpustijo, sporočilo pa pove, koliko jih je. Okvir okoli cele oblike ali klik vanjo izbere njena oglišča in črte skupaj, vrstica pa poleg orodij za oglišča ponudi še {{ui:sketch.curveLine}} in {{ui:sketch.straightenLine}} za vse izbrane črte.

![Vogal zgoraj levo se zaobli s polmerom 12 mm.](shot:sketch-fillet)

## Zrcaljenje

= Zrcali kopijo izbranih točk in črt čez navpično ali vodoravno os oziroma čez ravno črto.

Izberi točke in črte (s klikom, [[Shift]] in klikom ali z okvirjem okoli njih) in v vrstici klikni {{ui:sketch.mirror}}. Nato izberi os: {{ui:sketch.mirrorLeftRight}} zrcali čez navpično os skozi sredino plošče, {{ui:sketch.mirrorTopBottom}} čez vodoravno, {{ui:sketch.mirrorAcrossLine}} pa čez ravno črto skice, ki jo nato klikneš. Kopija se pojavi na drugi strani, izvirnik ostane; nič ni povezano, zato lahko vsakega spreminjaš posebej. Točke na osi so skupne, tako da polovični obris s konci na osi postane sklenjen obris: nariši polovico nosilca, jo izberi, zrcali in naredi telo. Dobra os je pomožna črta. [[Esc]] prekliče.

## Pomožne črte

Pomožna črta ti pomaga pri postavljanju točk, ne da bi spadala k telesu. Narisana je črtkano in nikoli ne šteje k obrisu: lahko jo povlečeš poljubno daleč čez obliko, ne da bi telo postalo večje.

- Vklopi {{ui:sketch.construction}} ([[6]]) v skupini {{ui:sketch.group.draw}}. Nove črte, tudi tiste po meri, so potem pomožne črte. Z gumbom se spet vrneš na običajne črte.
- Že narisano črto spremeniš v pomožno tako, da jo klikneš in izbereš {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} jo spet naredi za običajno črto. To deluje tudi za več izbranih črt ali celotno izbrano obliko (potegni okvir ali pritisni [[Ctrl]]+[[A]]): en klik pretvori vse izbrane črte v enem samem koraku. Če narišeš običajno črto od enega konca pomožne črte do drugega, jo ta nadomesti.
- Nove točke se zaskočijo tam, kjer pomožna črta seka drugo črto, modri obroč to pokaže, in na koncih pomožne črte. Tako vogal položiš na sredino, v stalno razdaljo od roba ali na presečišče, ne da bi računal.
- Nove točke se zaskočijo tudi na sredini vsake ravne črte skice, v središču vsakega kroga in zaobljenega vogala ter na sredinah stranic kvadra, prikazanega spodaj. Točka, ki jo vlečeš, prezre sredino svojih lastnih črt.
- Izbor, ki ga vlečeš, se zaskoči s svojo sredino in svojimi točkami: pristanejo na koncih, vogalih in sredinah drugih črt, v središčih krogov in drugih sklenjenih obrisov, kjer se sekajo pomožne črte, ter na vogalih telesa spodaj; modri obroč pokaže mesto. Oblika, ki jo prineseš ali povlečeš iz {{ui:sketch.addShape}}, s svojo sredino prav tako pristane na teh točkah. Pridrži [[Alt]], da ostaneš samo na mreži.
- {{ui:sketch.fromMiddle}} ([[7]]) v skupini {{ui:sketch.group.draw}} nariše črto od njene sredine: najprej klikni sredino, nato konec, in črta teče enako daleč na drugo stran. Sredina postane lastna točka. Znova klikni gumb, da rišeš običajne črte.
- Pomožna črta obrisa tam, kjer ga seka, ne razreže. Pri vrtenju sme ležati tudi desno od osi.

## Iz tega narediti telo

Pri izvleku lahko v zgornji vrstici že vnaprej nastaviš {{ui:sketch.extrudeHeight}} (privzeto 10 mm; pri urejanju obstoječega telesa je tam njegova trenutna višina). Klikni {{ui:sketch.finishSketch}}. Obris stoji kot telo na delovni ravnini in nosi ime »Skicirano telo«. V njegovih nastavitvah spreminjaš višino, barvo in vse drugo kot pri vsaki drugi obliki. Če spremeniš njegovo velikost, ga layerling kmalu zatem znova zgradi iz skice, skica pa raste z njim. Tako ostane natančno telo, na katerem gresta posnetje in zaokrožitev, in ob naslednjem urejanju ima skica velikost, ki jo ima telo.
Skico, v kateri ni ničesar, {{ui:sketch.finishSketch}} preprosto zapre, tako kot {{ui:sketch.cancel}}. Če si odprl skico telesa in v njej vse izbrisal, {{ui:sketch.finishSketch}} telo odstrani; Razveljavi ga vrne. Če obris ni zaprt, to pove sporočilo, odprti konci pa so rdeče obkroženi, dokler skice ne spremeniš.

Več obrisov v eni skici postane eno telo; {{ui:editor.tool.ungroup}} ali {{ui:inspector.separateParts}} iz vsakega obrisa naredi samostojno telo. To je najbolje narediti pred zaokroževanjem robov, da vsak del ohrani svojo skico.

Vsak sklenjen obris mora biti nedvoumen. Če se tri ali več črt stikajo tako, da to ni jasno, na primer dva vogala pravokotnika povezana še po drugi poti, {{ui:sketch.finishSketch}} ne zgradi ničesar: te točke so obkrožene z rdečo, dokler tam ne izbrišeš odvečnih črt. Dva obrisa, ki si delita le eno točko, nista težava. Črte zunaj sklenjenega obrisa, na primer štrleč konec, niso del telesa, sporočilo pa pove, koliko jih je bilo. Stranica brez dolžine, ki nastane, ko točko povlečeš na sosednjo, preprosto izgine.

= {{ui:sketch.showPartEdges}} preklaplja med prikazom vseh robov drugih teles na ravnini skice, le bledih obrisov ali njihovim skrivanjem.

Če delovna ravnina leži na strani telesa, riši tako, kot gledaš na to stran: zgoraj v skici je zgoraj tudi na končnem telesu. Bledi obris telesa v pogledu skice kaže, kje stoji. Če delovna ravnina seka telo, pogled skice namesto tega pokaže obris tega preseka: izdolbeno telo se pokaže kot obroč in skico lahko poravnaš ob njegove stene. Točka, ki jo postaviš ali povlečeš blizu vogala teh obrisov, se tam natanko zaskoči; majhen modri obroč to pokaže. Tako v skico prevzameš robove drugih teles, tudi če delovna ravnina ne leži natanko na njih. Če želiš slediti obstoječemu delu, vklopi {{ui:sketch.showPartEdges}} (gumb s plastmi med gumbi pogleda na levi): vsi robovi teles so potem narisani na ravnini skice, tanki in bledi, kot da bi gledal skozi, ne glede na to, na kateri višini ležijo. Pokončna ravnina, postavljena na primer na sprednjo ploskev, tako pokaže pogled od spredaj. Izbira se shrani v brskalniku.
Gumb s plastmi v vrstici pogleda ima tri stanja: dele z vsemi robovi, samo njihove blede obrise ali povsem skrite, kadar so le v napoto; na skrite dele se nič ne pripenja. Točka, ki jo rišeš ali vlečeš blizu višine ali strani druge točke skice, se poravna z njo, kar pokaže črtkana modra črta; [[Alt]] drži točko samo na mreži. Klik znotraj okvirja izbora, na nobeno njegovo črto, izbor spusti, zato ti ni treba oddaljiti pogleda, da bi našel prazno mesto.

![Iz obrisa je nastalo telo. Vogal je zaobljen.](shot:sketch-result)

Z {{ui:inspector.editSketch}} se kadarkoli vrneš v skico, da jo spremeniš. Dvoklik na telo naredi isto, kot v Tinkercadu (zaklenjeno telo ostane zaprto); v nastavitvah to izklopiš z {{ui:workspace.doubleClickOpensSketch}}. Če skico zaključiš brez sprememb, telo ostane, kakršno je. Sicer nastane znova, z novimi robovi. Njegova posnetja in zaokrožitve se znova nanesejo na robove, ki ležijo tam, kjer so ležali njihovi, dokler ima novo telo toliko robov kot staro: premaknjena točka, podaljšana stranica. Z vogalom več ali manj se izpustijo, sporočilo pa pove, koliko; izdolbljenje, odmik in izbrisane ploskve se vedno izgubijo, z njimi pa tudi zaokrožitve in posnetja takega telesa. Razveljavi vrne vse. Telo, ki si ga v 3D-urejevalniku zavrtel ali premaknil, se odpre tam, kjer stoji na plošči, zavrteno tako, kot ga vidiš tam, in na mreži plošče; le nagnjeno ali zrcaljeno telo se odpre v svoji lastni legi.

Skica z več obrisi da eno telo, obrisi, ki se prekrivajo, pa se v njem zlijejo. Če želiš vsak obris posebej, izberi telo in klikni {{ui:inspector.separateParts}}: vsak zunanji obris postane samostojno telo z luknjami, ki ležijo v njem, in obdrži višino, barvo in mesto telesa. Vsak del ima svojo skico za urejanje, s pomožnimi črtami, tako da lahko dele dvigaš ali spuščaš enega za drugim in jih nato združiš ali odšteješ. Obdelave robov to preprečijo: telo se potem razstavi kot mreža.

**Druga vrsta telesa iz iste skice:** oznaka na vrhu skice pove, kaj bo iz nje: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} ali {{ui:sketch.modeBadgeSweep}}. Klikni nanjo in izberi drugo, tudi med urejanjem obstoječega telesa: uvoženi SVG, ki pride izvlečen, postane vaza ali gumb, ko ga preklopiš na {{ui:sketch.modeBadgeRevolve}}. Obris, ki sega čez os, se premakne levo, dokler njegov desni rob ne leži na osi; [[Ctrl]]+[[Z]] premik razveljavi. Ob zaključku novo telo stopi na mesto starega, z njegovim imenom in barvo ter vznožjem na isti višini. Obdelave robov se izgubijo.

### Vrtenje

Pri vrtenju narišeš pol preseka **levo od osi**, ki je vrisana v skici. Poleg vidiš 3D-predogled vrtenja. Takoj pokaže, kako telo izgleda. Z miško ga lahko vrtiš, premikaš in povečuješ; majhen gumb v zgornjem desnem kotu ali dvoklik nanj vrne prvi pogled. Obris mora biti sklenjen, ali pa odprto črto zgradiš kot potezo, glej spodaj. Na koncu klikneš {{ui:sketch.finishRevolve}}. Druga telesa načrta so prikazana od spredaj, v istem pogledu kot profil, z osjo na sredini: profil nariši ob njih ali nad njimi. Telo stoji tam, kjer si ga narisal, vodoravna črta na sredini skice pa je tla: profil nad njo da telo, ki stoji više, njegova najnižja točka pa je noga telesa. Za večji polmer premakni profil dlje od osi, po potrebi čez rob plošče: plošča raste s skico, njena mreža sledi, ko spustiš, gumb minus pa oddalji pogled, dokler vse ne gre v okvir.

Zavrteno telo je natančno telo kot izvlečeno: sprejme posnetja in zaokrožitve ter ga lahko izdolbeš, za kozarec ali vazo. Telo, ki je bilo zavrteno s starejšo različico programa layerling, je mreža; odpri {{ui:inspector.editSketch}} in ga znova zaključi, pa bo natančno. Obris, ki sega čez os, ni mogoče zgraditi natančno in postane kot doslej mreža. Če zavrteno telo v urejevalniku 3D povečaš ali pomanjšaš naokrog ali po višini, njegova skica prevzame novo velikost: profil se spremeni prečno na os in po višini od svojega vznožja, zato telo ostane tako veliko, kot si ga naredil, ko skico znova urejaš. Sprememba merila, ki ji profil ne more slediti, na primer ovalna, se izgubi, ko skico spremeniš in zaključiš; obvestilo to pove, ko jo odpreš.

**Bolj gladke okrogle ploskve: {{ui:prop.revolveSmoothness}}.** Natančno vrtenino se za prikaz, izvoz in tisk razdeli na majhne ravne facete, na velikem loncu pa so lahko vidne na tisku. Izberi telo in v podoknu lastnosti nastavi {{ui:prop.revolveSmoothness}} na {{ui:prop.revolveSmoothnessFine}} ali {{ui:prop.revolveSmoothnessExtraFine}}: okrogle ploskve se razdelijo bolj fino, za ceno več trikotnikov in počasnejšega načrta. Vijačnica ali vrtenina iz mreže ima za to {{ui:prop.sides}}.

**En sam neprekinjen pramen: {{ui:prop.pitch}}.** Vrtenje iz obrisa naredi zaprte obroče. Izberi zavrteno telo in mu v podoknu lastnosti nastavi {{ui:prop.pitch}} večji od 0, višino, za katero se dvigne na en obrat, in obris se navije v vijačnico: en sam neprekinjen pramen kot filament na tuljavi ali vzmet. {{ui:prop.sweep}} takrat postane {{ui:prop.turns}}, do 200; negativno število navija levo. Ovoji, ki so bližje, kot je obris visok, se zlijejo v eno telo, zato deluje tudi polno jedro z drobnim korakom. Vijačnica se zgradi kot mreža, zato zaokrožitev, posnetje in izdolbenje na njej ne delujejo; pri veliko ovojih drži {{ui:prop.sides}} nizko. Korak 0 spet naredi obroče.

## Vleka vzdolž poti

{{ui:sketch.sweep}} povleče obris vzdolž poti: kabelski kanal, ki zavije za vogal, cev, zaščita okoli jermena, obroč okoli šestkotnika. Gumb stoji ob {{ui:sketch.extrude}} in {{ui:sketch.revolve}} v skupini {{ui:sketch.group.create}}.

Na isti list narišeš dve stvari:

- **Prerez** kot sklenjen obris, kot običajno. Nariši ga tako, kot bi ga videl, ko gledaš vzdolž poti od njenega začetka: počez čez pot je levo in desno skice, zgoraj je zgoraj na končanem telesu. Votel prerez, žleb ali cev, je obris z drugim v njem. Privzeto je prerez centriran na poti. Meni ob znački načina zgoraj omogoča, da na pot namesto tega postaviš njegov levi ali desni rob ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, gledano vzdolž poti), tako da letev lahko sedi na eni strani črte ali sledi robu dela. Telo stoji na ravnini skice z najnižjo točko prereza.

- **Pot** kot {{ui:sketch.construction}}: vklopi jo in riši črte ali krivulje, eno samo verigo, odprto ali sklenjeno (sklenjena veriga da obroč). Pot leži ravno v ravnini skice.

![Skica za vleko vzdolž poti: prerez kot sklenjen obris, pot kot črtkana konstrukcijska črta.](shot:sweep-sketch)

Prerez nariši ob tisti konec poti, kjer naj se začne; pot se začne na koncu, ki mu je najbližje. Nato klikni {{ui:sketch.finishSweep}}. Vogal iz ravnih kosov postane zareza na gerung, krivulja ostane gladka, prerez pa ostane pokonci po vsej poti. Telo je natančno kot potegnjeno: zaobljenje, posnetje roba in izvoz STEP delujejo. Če manjka sklenjen obris ali pot, ali je več ločenih poti, layerling to pove. Z {{ui:inspector.editSketch}} se vrneš v skico in spremeniš prerez ali pot. Pot lahko uvoziš tudi neposredno iz datoteke SVG z {{ui:sketch.importSvgConstruction}} (odprte črte so dovoljene), prerez pa z {{ui:sketch.importSvg}}, oboje v velikosti iz datoteke.

![Končano telo: votli profil sledi poti, v vsakem vogalu z zajeralnim spojem.](shot:sweep-body)

**Prerez, ki spreminja velikost: {{ui:sketch.sweepEndSize}}.** Polje zgoraj, ob meniju za rob na poti, pove, kako velik je prerez na koncu poti, v odstotkih začetne velikosti. 30 se proti koncu stanjša, za rog, kavelj ali vejo; 150 se razširi, za lijak ali šobo; 100 ohrani velikost. Prerez se spreminja enakomerno vzdolž poti in okoli svoje sredine, zato okrogla cev ostane na sredini svoje poti; če je na poti njegov levi ali desni rob, ta rob ostane tam. Stena votlega prereza se spremeni v enakem razmerju. Pot mora biti odprta in je sestavljena bodisi samo iz ravnih črt, katerih vogali postanejo zareze na gerung, bodisi iz črt in krivulj, ki se stikajo brez ostrega vogala. Vzdolž loka velikost natančno sledi dolžini; vzdolž katere koli druge krivulje lahko vmes nekoliko prehiteva ali zaostaja, na koncu pa je spet prava.

## Gradnja kot kontura

Običajno ploskev znotraj sklenjenega obrisa postane telo. Z {{ui:sketch.stroke}} v razdelku {{ui:sketch.group.finish}} namesto tega zgradiš samo črto, s širino, ki jo nastaviš. V ta namen v oknu črte označi {{ui:sketch.strokeOn}}. Skica potem takoj pokaže, kaj nastaja.
Gumb konturo vklopi že ob odpiranju okna, zato je kljukica že postavljena; odstrani jo, če želiš spet graditi ploskev.

- **Sklenjen obris** postane okvir. {{ui:sketch.strokeAlign}} pove, kje leži stena: {{ui:sketch.strokeAlign.center}} na narisani črti, {{ui:sketch.strokeAlign.inside}} znotraj ali {{ui:sketch.strokeAlign.outside}} zunaj. Zunaj je praktično za toleranco: nariši obris luknje, na primer lastovičjega repa, in mu daj 0,2 mm konture zunaj. Tako nastane reža, ki jo tisk potrebuje.
- **Odprta črta** postane trak, {{ui:sketch.strokeAlign.center}} na črti ali v celoti na eni strani ({{ui:sketch.strokeSide.left}} ali {{ui:sketch.strokeSide.right}}, gledano v smeri risanja črte, tako da narisana črta tvori rob telesa). Pod {{ui:sketch.strokeCap}} izbereš, kako izgledata njena konca: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (podaljšan za pol širine) ali {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} velja za oboje: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} ali {{ui:sketch.strokeJoin.bevel}}.

Skica obdrži narisano črto. Ko jo spet odpreš, črto in konturo spreminjaš naprej, brez kljukice pa se spet zgradi ploskev. Na zaprtem obrisu krivulje običajno ostanejo prave krivulje; na odprti črti, pri posnetih vogalih ali pri vrtenju se razstavijo na kratke ravne kose.

Pri vrtenju je poteza tanka stena: steno vaze ali skodelice nariši kot **eno odprto črto** levo od osi, obkljukaj {{ui:sketch.stroke}} in nastavi debelino, vrtenje pa zavrti ta trak. Kar sega čez os, se pri njej odreže.

## Polnilo in silhueta

Konturo nastaviš tudi, ne da bi odprl skico: v lastnostih skiciranega telesa pod {{ui:prop.sketchFill}} izbereš {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} ali {{ui:prop.sketchFill.center}}, zraven {{ui:prop.sketchLineWidth}} in {{ui:sketch.strokeJoin}}. Telo se takoj znova zgradi, na svojem mestu. To ustreza vrstam polnila pri uvozu SVG v Tinkercadu: privzeto, zunanja črta in notranja črta. {{ui:prop.sketchFill.grow}} pusti ploskev napolnjeno in jo poveča povsod za širino črte, s koničastimi, zaobljenimi ali posnetimi vogali: osnovna plast pod logotipom za večbarvni tisk, ki bi jo zunanja kontura sama dala samo kot obroč. {{ui:prop.sketchFill.shrink}} naredi nasprotno: ploskev ostane napolnjena, njen rob pa se povsod pomakne navznoter za širino črte, luknje vključno (te zrastejo). Uporabi oboje na kopijah ene skice za naleganje: luknja v narisani velikosti, del, ki gre skoznjo, {{ui:prop.sketchFill.shrink}} za 0,5 mm, ali stena znotraj oblike, izrezane iz istega obrisa. Širina, večja, kot jo obris dopušča, ne pusti ničesar. V oknu konture skice sta isti izbiri pod {{ui:sketch.strokeAlign}}. S črto zunaj, znotraj ali na sredini {{ui:prop.sketchCuttingEdge}} naredi steno zgoraj ostro: njen vrh se zoži na to širino s posnetjem 45° z obeh strani, kot pri modelčku za piškote. 0 pusti vrh raven; rob ostane, ko spremeniš širino črte.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} izpusti vse obrise, ki ležijo v drugem: luknje in kar je v njih. Ostane samo zunanji obris. Skupaj z {{ui:prop.sketchFill.outside}} iz tega nastane modelček za izrezovanje: uvozi SVG dvakrat, enkrat s silhueto kot ploskev za dno in enkrat s silhueto in 1 do 2 mm konture zunaj kot steno. Stikalo je tudi v oknu {{ui:sketch.stroke}} v skicirnem načinu.

Zaokrožitve in posnetja na robovih se pri ponovni gradnji izgubijo. {{ui:inspector.taper}} in {{ui:inspector.twist}} ostaneta; zožitev se poveča ali zmanjša skupaj z obrisom.

## Poševne stene, za štampiljke

Izvlečena skica ima navpične stene. Štampiljka, matrica za vtiskovanje ali prebijalo pa zahteva poševne, zunaj in znotraj, z enako debelino stene po vsej višini. layerling za izvlek nima kota nagiba, pri preprostih obrisih pa pridemo do cilja z {{ui:inspector.taper}}. En način, ki deluje:

1. Nariši obris z luknjo, ki jo potrebuje, in iz njega naredi telo. Telo podvoji ([[Ctrl]]+[[D]]).
2. Pri prvem telesu vklopi {{ui:prop.sketchSilhouette}}, da je luknja zapolnjena, in z {{ui:inspector.taper}} mu daj širše dno kot vrh.
3. Pri kopiji znova odpri njeno skico in izbriši zunanji obris, da ostane samo obris luknje. Zaključi skico, telo preklopi na {{ui:inspector.hole}} in mu z {{ui:inspector.taper}} daj ožje dno kot vrh.
4. Luknjo premakni v prvo telo, na mesto, kjer je bila luknja, in obe telesi združi v skupino.

Stene so zdaj poševne zunaj in znotraj. Zožitev spremeni merilo celotnega obrisa, zato je to pri preprostih oblikah natančno, saj velikosti izbereš tako, da so stene vzporedne, pri drobnih podrobnostih, na primer pri črkah, pa je samo približek.

## Slika kot predloga

Z {{ui:sketch.addImage}} položiš fotografijo ali risbo pod skico in jo obrišeš. Nastaviš lahko velikost, prekrivnost in lego. Ko slika leži prav, jo zakleneš s [[Ctrl]]+[[L]], da je pri risanju nehote ne premakneš. Zaklenjena slika je iz poti: kliki gredo skozi njo, torej na njej izbiraš črte in točke ter čez njo povlečeš okvir. Klik na ključavnico v njenem kotu jo odklene; klik z [[Alt]] jo izbere, ne da bi jo odklenil. Če njene nastavitve ob desnem robu zakrivajo sliko, jih povlečeš stran za naslovno vrstico; dvoklik nanjo jih spet zasidra. Odklenjena slika, izbrana skupaj s črtami ali točkami, se premika z njimi (pri vlečenju, s puščicami in pri vpisu položaja), [[Alt]] z vlečenjem pa povleče njeno kopijo.

{{ui:sketch.imageBrightness}} in {{ui:sketch.imageContrast}} olajšata ročno obrisovanje zbledele ali temne fotografije. Spremenita le prikaz, ne pa same slike ali tega, kar bere samodejno obrisovanje.

Pod {{ui:sketch.imageAlign}} poravnaš fotografijo, ki ni bila posneta naravnost:

- **{{ui:sketch.imageRotation}}:** Zavrti sliko okoli njene sredine, z ukrivljenimi puščicami ob njenih vogalih ali kot številka v stopinjah. S [[Shift]] se puščice zaskočijo v korakih po 15°. V obroču, ki se pokaže med vrtenjem, se zaskočijo po 22,5°, zunaj njega po celih stopinjah.
- **{{ui:sketch.centreImageX}}** in **{{ui:sketch.centreImageY}}:** postavita središče slike na X = 0 oziroma Y = 0. Pri vrtenini je X = 0 os vrtenja, slika potem leži simetrično nad njo.
- **{{ui:sketch.calibrateImage}}:** Gumb je zgoraj, takoj pod predogledom. Klikni dve točki v sliki, katerih razdaljo poznaš, na primer konca ravnila ali znan premer, in vpiši resnično razdaljo. Slika se enakomerno poveča tako, da razdalja ustreza; prva točka ostane, kjer je bila.
- **{{ui:sketch.cropImage}}:** Ročice na okvirju sliko obrežejo namesto da bi jo povečale; kar odpade, ostane shranjeno in se vrne z {{ui:sketch.uncropImage}} ali ob izvlečenju ročice.

Vsa štiri delujejo samo na predlogo, nikoli na skico.

**{{ui:sketch.traceImage}}** v nastavitvah slike postavi točke namesto tebe: obriše obris oblike na sliki – silhueto, logotip, besedo – in ga pokaže v rdečem čez sliko, oglate točke za oglišča, okrogle za gladke točke. {{ui:sketch.traceDark}} ali {{ui:sketch.traceLight}} izbere, kateri del slike je oblika, {{ui:sketch.traceThreshold}}, kje temno preide v svetlo, {{ui:sketch.tracePoints}}, koliko točk dobijo obrisi skupaj (manj da bolj gladke krivulje, več natančneje sledi sliki), {{ui:sketch.traceCorners}}, od katerega preloma je točka oglišče, {{ui:sketch.traceSpeck}}, do katere velikosti madeži odpadejo, in {{ui:sketch.traceHoles}} ohrani sredino črke A ali O. {{ui:sketch.traceApply}} postavi obrise v skico natanko tja, kjer leži slika, v njeni velikosti, zasuku in obrezu, in jih izbere: to so navadne točke za premikanje, krivljenje ali odstranjevanje, [[Ctrl]]+[[Z]] pa jih v enem koraku vzame nazaj. Najbolje deluje pri jasnem kontrastu; fotografijo z razgibanim ozadjem najprej izreži. Kar odpade – okrog obrisov, v luknjah, kar je odrezano –, predogled prekrije z barvo podlage, tako da je od slike vidno le, kar ostane. Obrisi, ki ležijo tako blizu, da bi se grobe krivulje prekrižale, sami dobijo več točk; kartica to pove. Za rob zunaj ali znotraj obrisa daj telesu skice obrobo zunaj ali znotraj njegovih črt ali pa zamakni končano telo.

Za fotografijo – na primer igračo na beli mizi – izberi pod {{ui:sketch.tracePart}} **{{ui:sketch.traceObject}}**: ozadje je barva na robu slike, in vse, kar se od nje loči, postane en sam obris, ne glede na barve; {{ui:sketch.traceThreshold}} nato določa, kako jasno. Barvita slika na enakomernem ozadju se tako začne. {{ui:sketch.tracePickAreas}} obriše več: klikni na ploskev v sliki, na primer okno, in ploskev enake barve okrog mesta se obriše ({{ui:sketch.traceAreaTolerance}} določa, kako enake). Luknje in izbrane ploskve so naštete pod {{ui:sketch.traceList}}; ko pokažeš nanjo, se v predogledu poudari, ✕ jo odstrani, z izključenim {{ui:sketch.traceCut}} pa je namesto luknje narisana kot pomožna črta. Ploskev, ki sega do roba slike, je ozadje in ni vzeta. Kar ne loči noben prag in nobena barva – senco, temno kot kolesa nad njo –, odstrani {{ui:sketch.traceTrim}}: klikni oglišča okrog nje (klik na prvo oglišče, dvoklik ali [[Enter]] jo zapre), in obris teče ob rezu; na seznamu je kot »Rez 1«.

Drevo ob hiši, figura pred nemirnim ozadjem – kjer nobena barva ne loči oblike od ostalega, jo ujame **{{ui:sketch.traceLasso}}**: klikaj približno ob njenem robu, in med dvema klikoma črta sama sledi robu, tudi v lokih; že med premikanjem predogled pokaže, kod bo tekla. Klik na prvo točko, dvoklik ali [[Enter]] jo zapre, [[Esc]] jo zavrže. Na seznamu je kot »Laso 1«, z izbiro {{ui:sketch.traceRegionAdd}} (ploskev se pridruži obliki) ali {{ui:sketch.traceTrim}} (odvzeta je); enako izbiro ima vsak rez. Pod {{ui:sketch.tracePart}} naredi **{{ui:sketch.traceLassoOnly}}** obliko le iz tega, kar tako ujameš – nič drugega s slike.

![Narisana hiša, obrisana kot predmet, prag znižan zaradi svetle stene: magnetni laso je odrezal drevo, osem šip je izbranih kot luknje.](shot:trace-house)

![Hiša kot telo: brez drevesa, okna prerezana skozi.](shot:trace-house-body)

## Tipke v skicirnem načinu

| Tipka | Učinek |
| --- | --- |
| [[Esc]] | odloži orodje za opombe; sicer končaj začeto črto, odloži orodje (nazaj na {{ui:sketch.select}}), nato prekliči izbor |
| [[Del]], [[Backspace]] | izbriši izbrani element |
| [[Ctrl]]+[[C]] | kopiraj izbor |
| [[Ctrl]]+[[X]] | izreži izbor |
| [[Ctrl]]+[[V]] | prilepi |
| [[Ctrl]]+[[D]] | podvoji izbor |
| [[Ctrl]]+[[Z]] | razveljavi |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | uveljavi |
| [[Ctrl]]+[[A]] | izberi vse točke in črte |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | pri risanju: črta se zaskoči v korakih po 15°; pri vlečenju: gibanje omejeno na eno os |
| [[X]], [[Y]] | med risanjem ali vlečenjem: črta ali premik ostane na tej osi; ista tipka znova sprosti |
| kolesce miške | med risanjem: povečava, z držano tipko [[Z]] malo daljše ali krajše; med vlečenjem: malo daljše ali krajše, z držano tipko [[Z]] povečava |
| [[Alt]] | pri postavljanju ali vlečenju točke: samo na mrežo, brez pripenjanja na vogale in sredine; z orodjem {{ui:sketch.select}}: klik na točko preklopi med vogalom in gladko točko, vlečenje ročice razdeli ročici, vlečenje črte jo ukrivi, vlečenje izbora več delov ali slike povleče kopijo |
| številka, [[<]], [[Tab]], [[Enter]] | pri risanju: vpiši dolžino in kot naslednje črte in jo postavi |
| [[1]] do [[5]] | kadar ne rišeš: izberi {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} ali {{ui:sketch.freehand}}; z {{ui:sketch.select}} in izborom [[1]]–[[3]] spremenijo v ravno/vogal, krivuljo ali gladko |
| [[6]], [[7]], [[8]] | kadar ne rišeš: preklopi {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} in {{ui:sketch.bezierSplit}}; [[8]] razdeli ročici izbranih gladkih točk |
| [[R]] | zavrti sklenjeno skico za 45° |
| [[Ctrl]]+[[L]] | zakleni ali odkleni izbrani obris ali sliko predloge |
| [[N]] | postavi opombo: naslednji klik jo postavi na skico |
| [[Shift]]+[[N]] | pokaži ali skrij opombe |

> **Namig:** Nariši čim manj točk. Obris z malo, čisto postavljenimi točkami da bolj gladko telo kot kopica mnogih.
