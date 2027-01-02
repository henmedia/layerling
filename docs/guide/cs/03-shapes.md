---
title: Vkládání a úpravy tvarů
summary: Knihovna tvarů, rozměry zadávané číselně i úchyty, barvy, otáčení, zúžení a zkroucení.
---

Každý díl začíná jednoduchým tvarem. Další tvary jej doplňují, odečítají z něj materiál nebo se s ním spojují do nového celku.

## Přidání tvaru

Kliknutím na {{ui:editor.addShape}} otevřete knihovnu.

![Knihovna tvarů. Náhledy jsou vykreslené ze skutečné geometrie jednotlivých tvarů.](shot:shape-menu)

Knihovna je jeden seznam po oddílech, od {{ui:library.section.basic}} po {{ui:library.section.bricksAdapter}}, každý s počtem svých tvarů. Kliknutím na název oddílu ho sbalíte a prohlížeč si zapamatuje, co jste sbalili; poprvé jsou otevřené všechny. Úplně nahoře jsou pod nadpisem {{ui:library.recent}} čtyři tvary, které jste vložili naposledy. Vyhledávací pole najde tvar podle názvu i podle jiných slov pro něj, také anglicky a německy: „USB“ najde {{ui:shape.port}}. Během psaní zůstanou jen oddíly se shodou; prázdné pole vrátí sbalené oddíly tak, jak byly. {{ui:myShapes.title}} nahoře zabírají jen jeden řádek, dokud si tam neuložíte žádný tvar. {{ui:library.foldAll}} pod vyhledávacím polem sbalí všechny oddíly najednou a změní se na {{ui:library.openAll}}; {{ui:library.chooseSections}} vám umožní zaškrtnout, které oddíly knihovna vůbec ukazuje, pro ty, které nikdy nepoužíváte. Skrytý oddíl zůstává ve vyhledávání, takže jeho tvary se dají stále snadno najít, a řádek dole říká, kolik oddílů je skrytých, a vrátí výběr. Tvary označené jako oblíbené se také zobrazují v oddílu {{ui:library.favorites}} hned za {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} i {{ui:library.favorites}} lze rovněž sbalit a skrýt přes {{ui:library.chooseSections}}, a ruční sbalení {{ui:myShapes.title}} skryje i jeho tlačítka. Tisknutelný přehled všech tvarů s místem pro poznámky najdete v části [Všechny tvary na jeden pohled](#vsechny-tvary-na-jeden-pohled).

Knihovna se zavře po každém vybraném tvaru. Záhlavím ji přesunete tam, kde nezakrývá místo, na které míříte, třeba nad panel vlastností; dvojklik na záhlaví ji vrátí pod její tlačítko a kde jste ji nechali, si pamatuje prohlížeč. Připínáček v záhlaví drží knihovnu otevřenou, dokud umisťujete několik tvarů za sebou. Levým, pravým a spodním okrajem a oběma spodními rohy měníte její velikost, tak široce a vysoko, jak vaše obrazovka dovolí; i tu si prohlížeč pamatuje a dvojklik na okraj ji vrátí zpět. Když knihovnu zúžíte, vynechá názvy a ukáže jen obrázky; název se objeví, když na tvar ukážete.

Vybraný tvar sleduje myš a položí se kliknutím. Nad tělesem se orientuje podle plochy pod ukazatelem, i šikmé, podobně jako Cruise v Tinkercadu. Nad prázdnou podložkou dopadne na pracovní rovinu. [[Esc]] umísťování zruší. Nástroje čekající na kliknutí, například měření, úhelník, poznámka, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} nebo úpravy hran, se při výběru tvaru vypnou. Kliknutí pak skutečně umístí tvar. Obráceně zapnutí takového nástroje ukončí umísťování tvaru. Chcete-li nové tvary rovnou uprostřed podložky, vypněte {{ui:workspace.cruise}} v části {{ui:workspace.controls}}.

Na ploše se tvar přichytí k jejímu středu, jakmile se ukazatel přiblíží, stejně jako k rohu nebo hraně; podržte [[Alt]] a položíte ho kamkoli. Přetažený z knihovny na plochu přistane vždy v jejím středu, s [[Alt]] tam, kde ho pustíte. Stejně se přichytí i na střed otvoru.

Knihovna nabízí:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} se třemi až 24 stranami, {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (jeho bok se prohne dovnitř do trumpety jako pseudosféra nebo ven do kopule; nastavují to {{ui:prop.curvedConeTop}} a {{ui:prop.curvedConeBend}} a jako každé přesné těleso jde vydutit i zaoblit), {{ui:shape.pyramid}} se třemi až 24 stranami, {{ui:shape.trapezohedron}} (3 až 24 stran, dvojnásobný počet rovných deltoidních ploch; výchozích 5 dává desetistěnnou kostku a se 3 stranami a výškou přibližně 1,0607násobku šířky vznikne krychle stojící na rohu; {{ui:prop.trapezohedronTopFlat}} a {{ui:prop.trapezohedronBottomFlat}} seříznou jednu nebo obě špičky naplocho pro tvary diamantu či drahokamu), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (kopule, která se zužuje do zaoblené špičky; její výška klesá s druhou mocninou vzdálenosti od osy), {{ui:shape.head}} (hladký polotovar hlavy nebo helmy bez obličeje, hledí a otvorů pro oči, z něhož postavíte cosplay helmu nebo figurínu; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} a {{ui:prop.headTop}} ho mění od vejce přes zvon po rovnou trubku, je tak dlouhý, jak ho uděláte, a lze ho vydlabat, odsadit a řezat jím jako každým přesným tělesem), {{ui:shape.egg}} (plné vejce, nebo přes {{ui:prop.eggParts}} dvě duté poloviny k naplnění sladkostmi, které se sešroubují, zasunou nebo zacvaknou a stojí vedle sebe připravené k tisku; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} a {{ui:prop.eggHole}} ho dále tvarují; {{ui:eggParts.crack}} a {{ui:eggParts.broken}} jí dají zubatou prasklinu, jako drážku kolem dokola nebo jako dvě skořápky), {{ui:shape.torus}}, {{ui:shape.sector}} a {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** {{ui:shape.loft}} mezi různými obrysy, například čtvercem a kruhem, {{ui:shape.tube}}, {{ui:shape.bentTube}} až z dvanácti přímých úseků spojených ohyby, {{ui:shape.vase}}, {{ui:vase.purposePot}} a {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** {{ui:shape.counterbore}} a {{ui:shape.countersink}} pro hlavy šroubů, {{ui:shape.teardrop}} pro vodorovné otvory a {{ui:shape.port}} pro zásuvky USB, HDMI, DisplayPort a RJ45. {{ui:threadInsert.title}} a {{ui:magnetPocket.title}} vyříznou své otvory přímo do vybraného tělesa; nepřetahují se do návrhu. {{ui:shape.keyhole}} umožní pověsit díl na hřebík nebo šroub ve zdi. {{ui:drillJig.title}} nic nevyřezává: vedle tělesa udělá desku, která vede vrták, abyste stejné otvory vyvrtali do dřeva nebo kovu.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} jako závitová tyč, šroub, matice a závitový otvor, {{ui:shape.washer}} (ISO 7089), {{ui:shape.finishingWasher}} pod šroub se zápustnou hlavou, {{ui:shape.turningKnob}} (hvězdicový, křídlový, ukazatel nebo drážkovaný pro koupený šroub, matici, vložku nebo hřídel), {{ui:shape.hinge}} tisknutelný vcelku, {{ui:shape.foldingHandle}} (nosné držadlo, které se složí naplocho a tiskne se vcelku), {{ui:shape.dovetail}} a {{ui:shape.pipeClamp}}. Viz [Závity a mechanické díly](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** {{ui:shape.screwBoss}} pro zatavovací matice a samořezné šrouby, {{ui:shape.snapFit}} se západkou, {{ui:shape.latch}} a {{ui:shape.rib}} nebo výztuha. Více v kapitole [Závity a mechanické díly](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, {{ui:shape.hirth}}, {{ui:shape.pulley}}, {{ui:shape.ropePulley}}, {{ui:shape.knurl}} pro úchopy a {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** {{ui:shape.stepperMotor}} je motor NEMA 17 ve skutečné velikosti, kolem kterého postavíte držák nebo krabičku. {{ui:shape.linearRail}} je kolejnice MGN9 nebo MGN12 ve skutečné velikosti i s vozíkem.
- **{{ui:library.section.systems}}:** krabičky a nosné desky {{ui:shape.gridfinity}}, {{ui:shape.toolInsert}}, {{ui:shape.sbcBoard}}, jednodeskový počítač ve skutečné velikosti, kolem kterého postavíte krabičku, {{ui:shape.fan}}, radiální a axiální ventilátory, jejichž otvory pro šrouby a vzduchové otvory mohou procházet stěnou, {{ui:shape.vesaPlate75}}, {{ui:shape.energyChain}}, {{ui:shape.drawerCabinet}} a {{ui:shape.marbleTrack}}, kterou složíte z jednotlivých dílů.
- **{{ui:library.section.wallSystem}}:** {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} a {{ui:shape.skadisBoard}} pro děrované desky se štěrbinami 5 × 15 mm v rastru 40 mm, dále {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} a {{ui:shape.skadisSnapPeg}}, a k tomu {{ui:shape.frenchCleat}} a {{ui:shape.shelfConnector}} na jakoukoli zeď. Viz [Závity a mechanické díly](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, i po oblouku nebo po vlastní křivce, {{ui:shape.braille}}, {{ui:shape.nameTag}}, {{ui:shape.iconTag}}, {{ui:shape.qrCode}}, {{ui:shape.tubeHolder}} a {{ui:shape.lightLetters}}, tedy díly světelného nápisu, viz [Text](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.patties}}, deska se vzorem pro šablony a razítka, a {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}} ukáže fotografii, když jí prosvítá světlo, a {{ui:shape.lithophaneStand}} ji drží vzpřímeně.
- **{{ui:library.section.helpers}}:** {{ui:shape.ruler}}, které pouze měří a neexportuje se.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (v devíti stylech pro okna, dveře, střechy a štíty), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} a {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** stavebnicové kostky v obvyklém rozměru výstupků v každé velikosti: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, střechy, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}} a velké a mini kostky.

Trojúhelník získáte dvěma způsoby. {{ui:shape.polygon}} se třemi stranami tvoří rovnoramenný trojúhelník, obdobu střechy v Tinkercadu. {{ui:shape.wedge}} má pravoúhlý trojúhelník. Oba jsou skutečné trojboké hranoly. Pro trojúhelníkový otvor tvar zkopírujte, zmenšete, přepněte na výřez a zarovnejte přes {{ui:editor.tool.centerOnWorkplane}} nebo {{ui:editor.tool.align}}. {{ui:editor.tool.align}} centruje trojstranný {{ui:shape.polygon}} na jeho vlastní geometrický střed, nikoli podle ohraničujícího kvádru, zatímco {{ui:editor.tool.centerOnWorkplane}} a {{ui:shape.wedge}} používají ohraničující kvádr — nejmenší kvádr obklopující tvar, takže i polovina čtverce má stejné krajní rozměry jako celý čtverec. Vyhledávání [[Ctrl]]+[[K]] najde oba tvary i pod názvem „triangle“ a mnohoúhelník pod názvem „roof“. Vlastnosti klínu ukazují také {{ui:prop.wedgeAngle}}, úhel jeho šikmé plochy vůči podložce. Zadejte úhel a výška se při stejné šířce přizpůsobí, což se hodí k naklonění pracovní roviny na ploše.

{{ui:shape.cove}} je lišta do vnitřního rohu: dvě rovné strany přiléhají ke stěnám a strana mezi nimi je vydutá. Jsou-li {{ui:prop.width}} a {{ui:prop.height}} stejné, je žlábek čtvrtkruh, který plynule přechází do obou stěn jako zaoblená vnitřní hrana; {{ui:prop.coveRadius}} jej zplošťuje. Sám o sobě vybíhá žlábek na obou koncích do ztracena; {{ui:prop.coveLand}} oba tenké konce rovně zařízne, aby šly vytisknout a zaoblení mělo hranu. Leží podél své délky jako {{ui:shape.wedge}} a je to přesné těleso, takže na něm fungují zkosení, zaoblení i export do STEP.

{{ui:shape.roof}} v knihovně je právě tento mnohoúhelník se třemi stranami, vložený rovnou ležící na jedné ploché straně jako střecha, se špičkou nahoře. Úchyt nahoře mění výšku trojúhelníku, přičemž jeho základna zůstává na desce; úchyty dole mění šířku a délku. Jeho tři strany zůstávají, jak jsou; pro jiný počet stran vezměte {{ui:shape.polygon}}.

U tvaru {{ui:shape.pyramid}} se při změně {{ui:prop.sides}} přizpůsobí i {{ui:prop.length}} a {{ui:prop.width}}, takže podstava se stejně dlouhými stranami zůstane rovnostranná: se třemi stranami a šířkou 20 mm měří každá strana trojúhelníku 20 mm. Špička nebo horní plocha stojí nad středem podstavy. Jehlan s lichým počtem stran ze staršího návrhu si ponechá svůj vzhled, dokud {{ui:prop.sides}} jednou nezměníte.

{{ui:shape.slot}} může mít jeden konec užší, například jako kryt řemenu mezi dvěma různými řemenicemi. V {{ui:inspector.properties}} nastavte {{ui:prop.slotSmallEnd}}. Větší konec má šířku celého tvaru a boky vedou rovně mezi oblouky. {{ui:prop.slotCentreDistance}} určuje osovou vzdálenost oblouků, tedy řemenic. Při změně menšího konce se tato vzdálenost zachová a celková délka se přizpůsobí. I takový tvar zachovává přesnou geometrii pro zaoblení a STEP.

{{ui:shape.sector}} je kotouč, který ubíráte pomocí {{ui:prop.sectorAngle}} (1 až 360°) jako ručičku hodin, od dvanácté ve směru hodinových ručiček. {{ui:prop.innerDiameter}} z něj udělá prstenec nebo jeho výseč (při 0 zůstane díl plný) a {{ui:prop.sectorEndRadius}} zaoblí oba konce do půlkruhu: tak vznikne zakřivená drážka, například pro držáky monitorů a další díly, které se otáčejí a upínají. Vypněte {{ui:prop.sectorRound}} a z kruhů se stanou mnohoúhelníky s nastavenou hodnotou {{ui:prop.sides}} (3 až 64, roh na dvanácté hodině), například výseč šestiúhelníku. Průměr a výšku nastavíte jako u válce. Rám zůstává celým kruhem, takže se tvar otáčí kolem středu kruhu.

{{ui:shape.cylinder}} jde zkrátit stejně: pod 360° nechá {{ui:prop.cylinderAngle}} kus jako dílek dortu, od dvanácti hodin po směru hodinových ručiček. Nastavení, která na dílek nepůsobí, například strany, jsou pak skrytá. Dílek zůstává přesným tělesem.

{{ui:prop.boxFrame}} udělá z tvaru {{ui:shape.box}} jedním krokem otevřený rám: zůstanou jen tyče podél jeho dvanácti hran. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} a {{ui:prop.boxFrameZ}} určují otvor, který prochází ve všech třech směrech; co zbude ze šířky, délky a výšky, tvoří tyče, zpočátku silné 2 mm. Kvádr se sklonem, zúžením nebo zkosením nemůže být rámem, tam je přepínač šedý. Rám zůstává přesným tělesem pro zaoblení a STEP. Otvor 0 vynechá řezy, které ho potřebují: s {{ui:prop.boxFrameZ}} na 0 se z kvádru stane čtyřhranná trubka. I {{ui:shape.roundedBox}} může být rámem: zaoblení rohů zaoblí svislé vnější hrany rámu, zaoblení vršku a spodku vnější hrany kolem vršku a spodku a každý otvor zůstane od stran, vršku i spodku alespoň tak daleko. Vedle rohového bodu nastavuje bod vpředu zaoblení horních hran; u obyčejného tvaru {{ui:shape.box}} z něj první tah udělá {{ui:shape.roundedBox}}. Ve vlastnostech obyčejného tvaru {{ui:shape.box}} dělají {{ui:prop.cornerFillet}} a {{ui:prop.topBottomFillet}} totéž co oba body, jen číslem. Rohy všech tří otvorů, na všech šesti stranách, se zaoblují najednou: jako vnější rohy, dokud je zapnuto {{ui:prop.boxFrameInnerLinked}}; po vypnutí je {{ui:prop.boxFrameInnerRadius}} zaoblí zvlášť, každý otvor nejvýše do poloviny své užší strany. S {{ui:prop.boxFrameInnerEach}} dostane každý otvor vlastní posuvník: nahoře a dole, vpředu a vzadu, vlevo a vpravo. U čtvercové trubky, tedy s {{ui:prop.boxFrameZ}} na 0 a zaoblenými rohy, drží {{ui:prop.boxFrameEven}} stěnu v rozích stejně silnou jako podél stran a stěna pak může být tenčí než {{ui:prop.cornerFillet}}; po vypnutí tenčí nikdy není.

{{ui:shape.polygon}} má pod {{ui:prop.sides}} posuvník {{ui:prop.cornerFillet}} a tažný bod na modelu, stejně jako {{ui:shape.roundedBox}}. Jeden poloměr platí pro všechny rohy, při libovolném počtu stran. Zadává se v milimetrech, takže natažený mnohoúhelník si zachová kulaté rohy; největší hodnota je tam, kde se sousední zaoblení dotknou, a 0 je obyčejný mnohoúhelník.

{{ui:prop.polygonFlat}} otočí mnohoúhelník o půl strany, takže vpředu je plochá strana místo rohu. Délka a šířka se měří na rámu kolem mnohoúhelníku: osmiúhelník se ho jinak dotýká čtyřmi rohy, obě míry tedy jdou od rohu k rohu; se zapnutým přepínačem se ho dotýká čtyřmi plochými stranami a obě míry jdou od strany ke straně, což je rozměr klíče. Šestiúhelník má pak ploché strany vpředu a vzadu místo vlevo a vpravo. Při přepnutí zůstane těleso, jak je, a obě čísla se změní s ním.

## Všechny tvary na jeden pohled

Všechny tvary z knihovny v jejich oddílech, každý s obrázkem a názvem. Tlačítko nad přehledem jej vytiskne samostatně nebo uloží jako PDF; na výtisku je pod každým tvarem linka pro vlastní poznámky.

Všechny tvary s každým nastavením, jeho rozsahem a účinkem najdete také v [katalogu tvarů (PDF)](https://layerling.com/downloads/layerling-shapes-cs.pdf).

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.box}} | Obdélníkový kvádr pro stěny, desky a kryty. Zapněte {{ui:prop.boxFrame}} pro otevřený rám z 12 tyčí, nebo zaoblete hrany pomocí {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | Kvádr, jehož boční, horní i spodní hrany jsou už zaoblené. Pomocí {{ui:prop.cornerFillet}} a {{ui:prop.topBottomFillet}} zaoblení zjemníte, nebo zapnutím {{ui:prop.boxFrame}} vytvoříte zaoblený rám. |
| {{ui:shape.cylinder}} | Kulatý sloup, kotouč nebo kolík. Snižte {{ui:prop.cylinderAngle}} pod 360°, pokud z něj chcete vyříznout výseč jako kousek dortu. |
| {{ui:shape.shapedCylinder}} | Válec, jehož horní a spodní plocha se vyklenuje ven do kopulí nebo dovnitř do misek a čoček. {{ui:prop.shapedOpening}} z něj udělá kroužek. |
| {{ui:shape.slot}} | Zaoblená tyč nebo podlouhlý otvor s půlkulatými konci, šikovný i na kryty řemenů. {{ui:prop.slotSmallEnd}} zúží jeden konec při zachování {{ui:prop.slotCentreDistance}}. |
| {{ui:shape.ellipse}} | Oválný sloup nebo kotouč, jehož délku a šířku nastavíte zvlášť. |
| {{ui:shape.polygon}} | Pravidelný hranol se 3 až 24 stranami na trojúhelníky, kapsy pro šestihranné matice a mnohostěnné sloupky. {{ui:prop.polygonFlat}} natočí rovnou stranu dopředu. |
| {{ui:shape.wedge}} | Pravoúhlý klín pro rampy, vzpěry a šikmé držáky. Zadejte {{ui:prop.wedgeAngle}} a výška se při stejné šířce upraví sama. |
| {{ui:shape.cove}} | Dutá zaoblená lišta, která zakulatí vnitřní roh mezi dvěma stěnami. {{ui:prop.coveLand}} srovná tenké okraje na tupo, aby se dobře tiskly. |
| {{ui:shape.profileBar}} | Nosník s průřezem I, T, U, C, Z, L, DIN lišty, drážkovaného profilu nebo vložky do drážky, vybraný v {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | Plná koule pro hlavice, kulové klouby a oblé zakončení. |
| {{ui:shape.cone}} | Špičatý nebo seříznutý kužel pro trychtýře, nožky a trysky. Nechte {{ui:prop.topRadius}} na 0 pro ostrou špičku, nebo hodnotu zvyšte pro rovný vršek. |
| {{ui:shape.curvedCone}} | Kužel se stěnou prohnutou dovnitř jako trychtýř trubky nebo ven jako kopule, tvarovaný pomocí {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | Jehlan se 3 až 24 stranami, jehož základna zůstává pravidelná i při změně {{ui:prop.sides}}. Zvyšte {{ui:prop.topWidth}} nad 0 pro seříznutý vrchol. |
| {{ui:shape.trapezohedron}} | Tvar drahokamu nebo herní kostky se 6 až 48 kosočtverečnými stěnami, výchozí jako desetistěnná kostka. {{ui:prop.trapezohedronTopFlat}} a {{ui:prop.trapezohedronBottomFlat}} seříznou zvolený hrot na plocho. |
| {{ui:shape.gemstone}} | Ozdobný kámen v brusu kulatém, smaragdovém, princess, kapky, markýzy nebo kabošon. Zapněte {{ui:prop.gemFlatBack}} pro rovnou zadní stranu k lepení a tisku bez podpor. |
| {{ui:shape.roof}} | Sedlová střecha ležící rovně na své základně. Tažením horního úchytu změníte výšku hřebene, zatímco základna zůstane na podložce. |
| {{ui:shape.roundRoof}} | Půlválec ležící na rovné straně pro oblouky, tunely a zaoblená víka. |
| {{ui:shape.halfSphere}} | Kopule na rovné základně pro nožky, tlačítka a zaoblené krytky. |
| {{ui:shape.paraboloid}} | Hladká kopule zužující se k zaoblené špičce, užitečná pro reflektory, špičky a nožky. |
| {{ui:shape.head}} | Hladký polotovar hlavy a helmy bez rysů obličeje pro cosplay helmy nebo stojánky. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} a {{ui:prop.headTop}} jej tvarují od vejce po válec. |
| {{ui:shape.egg}} | Plné vejce nebo dvě duté tisknutelné poloviny, které se šroubují, zasouvají, nacvakávají, vyklápějí nebo praskají přes {{ui:prop.eggParts}}. {{ui:prop.eggBase}} zajistí, že stojí rovně. |
| {{ui:shape.torus}} | Kulatý kroužek nebo prstenec pro madla, těsnění a oka. {{ui:prop.torusTube}} určuje tloušťku kroužku a {{ui:prop.torusHollow}} z něj udělá dutou trubku. |
| {{ui:shape.sector}} | Plochá výseč kruhu, oblouk prstence nebo zahnutá drážka vyříznutá pomocí {{ui:prop.sectorAngle}}. Přidejte {{ui:prop.innerDiameter}} pro prstencový výsek a {{ui:prop.sectorEndRadius}} pro zaoblení konců. |
| {{ui:shape.arrow}} | Plochá šipka k vyznačení směru na knoflících, víčkách a krytech. Přepněte {{ui:prop.arrowStyle}} mezi {{ui:arrow.straight}} a {{ui:arrow.curved}}, nebo přidejte {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.loft}} | Plynulý přechod mezi dvěma různými průřezy, třeba ze čtverce na kruh u redukcí na hadice. Nastavte {{ui:prop.loftWall}} pro dutý kanál a {{ui:prop.loftSmooth}} pro tvar S-křivky. |
| {{ui:shape.tube}} | Rovná dutá trubka nebo pouzdro s kulatým, čtvercovým, šestihranným nebo osmihranným profilem. Zadejte libovolné dvě hodnoty z {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} a {{ui:prop.bentTubeWall}} a třetí se dopočítá. |
| {{ui:shape.bentTube}} | Trubka nebo U-kanál složený až z dvanácti rovných úseků a oblouků pro vedení vzduchu a kabelů. U-kanál může dostat i {{ui:prop.uChannelLid}}. |
| {{ui:shape.channelTee}} | U profil s odbočkou a rybinovými konci, které zacvaknou do dalších kanálů. {{ui:prop.channelBranch}} na rovném U profilu dá stejný díl. |
| {{ui:shape.pipeFitting}} | Koleno (15° až 180°), spojka, T-kus, Y-odbočka (30° až 60°), křížový kus, dvojitá Y-odbočka nebo dvojité koleno pro odsávání a adaptéry hadic. Každý konec může být hrdlo ({{ui:pipeFitting.connection.socket}}) nebo nátrubek ({{ui:pipeFitting.connection.spigot}}) v libovolné velikosti. |
| {{ui:shape.vase}} | Nádoba s vlastním obrysem, žebry, zkroucením a povrchovými vzory pro vázy a košíky. Zapněte {{ui:prop.vaseVaseMode}} pro spirálový tisk jednou stěnou. |
| {{ui:vase.purposePot}} | Květináč s otvory {{ui:prop.vaseDrainHoles}} ve dně a volitelně sladěným prvkem {{ui:prop.vaseSaucer}}, vnitřním květináčem nebo nástěnným držákem. |
| {{ui:prop.vaseLamp}} | Stínidlo bez potřeby podpor ve tvaru kužele, zvonu, kopule, lucerny nebo válce s držákem objímky nebo podstavcem lampy. {{ui:prop.vaseLampBulb}} zkontroluje, zda se dovnitř vejde žárovka. |

**{{ui:library.section.holes}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.counterbore}} | Stupňovité vybrání {{ui:inspector.hole}}, které zapustí šroub s válcovou hlavou (DIN 912) pod povrch. Zvolte {{ui:prop.screwHoleSize}} nebo zapněte {{ui:prop.screwHoleSlot}} pro vůli na seřízení. |
| {{ui:shape.countersink}} | Kuželové vybrání {{ui:inspector.hole}}, do kterého zapuštěný šroub (DIN 7991) dosedne v rovině s povrchem. Zapněte {{ui:prop.screwHoleBothSides}} pro zahloubení desky z obou stran. |
| {{ui:shape.teardrop}} | Vodorovné vybrání {{ui:inspector.hole}} pro šroub se špičatým 45° vrcholem, aby se boční otvory tiskly čistě bez prověšení a podpor. |
| {{ui:shape.port}} | Panelové vybrání {{ui:inspector.hole}} pro konektory USB, HDMI, DisplayPort, RJ45, audio, panelová tlačítka, XT60 nebo D-Sub. Vyberte {{ui:prop.portPreset}} a přidejte {{ui:prop.portClearance}}, aby konektory seděly v tištěných stěnách. |
| {{ui:shape.keyhole}} | Klíčové vybrání {{ui:inspector.hole}} na zadní stranu dílu, aby se dal nasadit na šroub nebo hřebík ve zdi a visel v rovině. |
| {{ui:threadInsert.title}} | Vyřízne přímo do vybraného tělesa odpovídající slepý otvor pro zalisovací mosaznou závitovou vložku za tepla. Vyberte {{ui:threadInsert.size}} a kliknutím na plochu jej umístěte. |
| {{ui:magnetPocket.title}} | Vyřízne přímo do vybraného tělesa zapuštěnou kapsu pro kulatý magnet s menší prohlubní na lepidlo pod ním. Vyberte {{ui:magnetPocket.size}} a kliknutím na plochu ji umístěte. |
| {{ui:drillJig.title}} | Udělá tištěnou desku s vodicími otvory, abyste otvory jedné plochy vyvrtali do dřeva nebo kovu. Klikněte na plochu a vyberte {{ui:drillJig.size}}; samotné těleso se nezmění. |

**{{ui:library.section.connections}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.thread}} | Vytvoří závitovou tyč, šroub, matici nebo závitové vybrání {{ui:inspector.hole}} v metrických, palcových, trubkových nebo lahvových rozměrech pod {{ui:inspector.threadRole}}. Přidejte {{ui:prop.clearance}}, aby šly tištěné závity zlehka. |
| {{ui:shape.washer}} | Plochá kulatá podložka podle ISO 7089 k rozložení tlaku šroubu nebo vymezení rozestupu dílů, nastavitelná přes {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | Vypouklá podložka s lemem, která dodá zapuštěnému šroubu čisté usazení na dřevě nebo panelech, podle {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | Otočný knoflík pro ruční utahování koupeného šroubu, matice, vložky nebo hřídele. Vnější tvar zvolíte v {{ui:prop.turningKnobGrip}} a kapsu pro spojovací prvek v {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | V jednom kuse tištěný pant s čepem, bez čepu, kuželový, nasazovací nebo nacvakávací s volitelnými otvory pro šrouby. {{ui:prop.hingeClearance}} udržuje volný chod a {{ui:prop.hingeAngle}} ukáže skládání. |
| {{ui:shape.foldingHandle}} | V jednom kuse tištěné sklopné madlo, které se přes {{ui:foldingHandle.mount}} složí naplocho ke stěně nebo do zapuštěné misky. {{ui:foldingHandle.play}} určuje, jak snadno se kloub uvolní. |
| {{ui:shape.dovetail}} | Posuvný rybinový spoj, který uzamkne dva díly k sobě v jednom směru. Zduplikujte ho jako {{ui:inspector.hole}} s hodnotou {{ui:prop.dovetailClearance}}, čímž vyříznete odpovídající drážku. |
| {{ui:shape.pipeClamp}} | Objímka držící jednu nebo dvě trubky či kabely. Přepněte {{ui:pipeClamp.parts}} mezi {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} a {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.screwBoss}} | Kulatý sloupek se sraženým otvorem pro zalisovací závitové vložky nebo samořezné šrouby uvnitř krytů. Zvolte {{ui:prop.screwBossFastener}} a přidejte {{ui:prop.screwBossGussets}} k vyztužení vysokých sloupků. |
| {{ui:shape.snapFit}} | Pružný západkový háček s protikusem, aby víka zacvakla bez šroubů. Pomocí {{ui:prop.snapFitPart}} vložíte obě nebo jednu polovinu a přes {{ui:prop.snapFitRetainAngle}} určíte trvalé nebo rozebíratelné spojení. |
| {{ui:shape.latch}} | Vnější přezka na krabičku ze dvou nástěnných kolíků a nacvakávací spony. V {{ui:prop.snapFitPart}} zvolte oba díly najednou nebo zvlášť a spáru víka dolaďte pomocí {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | Rovné výztužné žebro nebo trojúhelníková rohová vzpěra ke zpevnění tenkých stěn a den. Zapněte {{ui:prop.ribFoot}} pro širší patku proti kroucení. |
| {{ui:shape.panelScale}} | Dílky a svisle čitelná čísla pro čelní panely ve stylu {{ui:panelScale.type.dial}} nebo {{ui:panelScale.type.linear}} pod {{ui:panelScale.type}}. Přepnutím na {{ui:inspector.hole}} stupnici zapustíte a tlačítkem {{ui:panelScale.addShaftHole}} nebo {{ui:panelScale.addSliderSlot}} přidáte odpovídající výřez. |
| {{ui:shape.tyre}} | Pneumatika pro modely aut, nákladních aut a traktorů. Vyberte hotové kolo v nabídce {{ui:wheel.preset}}, nebo zadejte skutečný rozměr do pole {{ui:wheel.designation}} a zvolte {{ui:wheel.scale}}. Potom nastavte průřez, {{ui:tyre.tread}} a {{ui:tyre.text}}. Tlačítko {{ui:wheel.addRim}} do ní vloží odpovídající ráfek. |
| {{ui:shape.rim}} | Ráfek pro pneumatiku se stejnými rozměry: paprsky nebo kotouč v nastavení {{ui:rim.style}}, náboj s nastaveními {{ui:rim.bolts}} a {{ui:rim.cap}} a {{ui:rim.axle}} pro kulatou osu, osu ve tvaru D, čtyřhran nebo šestihran. Tlačítko {{ui:wheel.addTyre}} na něj nasadí odpovídající pneumatiku. |

**{{ui:library.section.mechanics}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.spring}} | Šroubová, plochá vlnitá nebo hodinová spirálová pružina pro pružné tištěné díly, volená pod {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Vytvoří čelní, šikmá, šípová, kuželová i vnitřní ozubená kola, hřebeny, šneky, šneková kola a rohatky pod {{ui:inspector.gearType}}. Do sebe zapadající kola potřebují stejný {{ui:prop.gearModule}}. |
| {{ui:shape.wormGearSet}} | Vloží sladěného šneka a prohnuté šnekové kolo už srovnané v záběru pro kompaktní úhlové pohony s velkým převodem. |
| {{ui:shape.hirth}} | Ozubený spojkový kotouč, který do sebe zapadá s převrácenou kopií sebe sama v pevných úhlech. Přepnutím {{ui:prop.hirthProfile}} na {{ui:hirth.profileSaw}} vytvoříte jednosměrnou rohatku. |
| {{ui:shape.pulley}} | Řemenice pro ozubený řemen GT2/HTD/T5/AT5 nebo klínový řemen s bočnicemi, nábojem a otvorem pro hřídel motoru nebo ložisko. Typ drážky vyberete v {{ui:prop.pulleyGroove}} a uložení ložiska přidáte v {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | Lanová kladka s půlkulatou drážkou a bočnicemi pro šňůry, provazy a lanka, volitelně s {{ui:prop.pulleyBearing}}. |
| {{ui:shape.knurl}} | Kulatý váleček rukojeti s rovnými, křížovými nebo měkkými kulatými drážkami pro knoflíky a držadla nářadí, volený pod {{ui:prop.knurlPattern}}. |
| {{ui:shape.bearing}} | V jednom kuse tištěné kluzné ložisko ze dvou nerozebíratelných kroužků, které se otáčí bez podpor. Vyberte {{ui:prop.bearingPreset}}, například 608, a dolaďte {{ui:prop.bearingClearance}} pro svou tiskárnu. |

**{{ui:library.section.machineParts}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.stepperMotor}} | Rozměrově přesná šablona krokového motoru NEMA 17 pro návrh držáků a krytů. Přepněte ji na {{ui:inspector.hole}} s {{ui:stepperMotor.clearance}} a {{ui:stepperMotor.pilotReach}}, aby automaticky vyřízla otvory. |
| {{ui:shape.linearRail}} | Kolejnice MGN9 nebo MGN12 ve skutečné velikosti s vozíkem pro návrh tiskáren a dalších strojů. Táhněte vozík podél kolejnice a kterýkoli z nich přepněte na {{ui:inspector.hole}}, aby vyřízl své lůžko a otvory pro šrouby. |

**{{ui:library.section.systems}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.gridfinity}} | Modulární úložné boxy, podnosy a základové desky Gridfinity v rastru 42 mm s přepážkami, štítky, náběhy pro prsty a stohovacími okraji, volené v {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | Zakázkový organizér s kapsami obkreslenými podle nářadí z fotografie nebo souboru SVG, připravený do zásuvky nebo na základnu {{ui:toolInsert.base.gridfinity}}. |
| {{ui:shape.sbcBoard}} | Rozměrově přesné šablony pro Raspberry Pi, ESP32, Arduino a podobné desky, kolem kterých stavíte krabičky. Jako {{ui:inspector.hole}} s {{ui:sbcBoard.reach}} vyřežou konektory otvory skrz stěnu. |
| {{ui:shape.fan}} | Rozměrově přesné šablony radiálních dmychadel a axiálních ventilátorů (třeba 5015 nebo 4010) pro vzduchovody a držáky. Nastavte jako {{ui:inspector.hole}} s {{ui:fan.inletReach}} a {{ui:fan.outletReach}} pro vyříznutí otvorů pro vzduch a šrouby. |
| {{ui:shape.vesaPlate}} | Plochá montážní deska se čtyřotvorovým vzorem VESA 75 × 75 mm nebo 100 × 100 mm pro monitory a mini PC, volená v {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | V jednom kuse spirálově tištěný energetický řetěz pro vedení pohyblivých kabelů s volitelnými montážními koncovkami. Vyberte {{ui:energyChain.size}} a dolaďte {{ui:energyChain.pinPlay}}, aby články volně chodily. |
| {{ui:shape.drawerCabinet}} | Skříňka na drobné díly se stěnami tištěnými naležato, které se zasouvají do sebe, a se zásuvkami, které do ní pasují. Zvolte vnější rozměr a počet zásuvek a v poli {{ui:drawerCabinet.part}}, co chcete tisknout. |
| {{ui:shape.marbleTrack}} | Rovné, zahnuté nebo spirálové úseky dráhy pro kuličkodráhy a malá autíčka s otvory pro spojovací kolíky z kousků filamentu. |

**{{ui:library.section.wallSystem}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.skadis}} | Deska s háčky do děrované stěny s otvory 5 × 15 mm v rastru 40 mm, hladká nebo s J-hákem, dvojramenem, vidlicí, poličkou či kolíky v {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} brání vyháknutí. |
| {{ui:shape.skadisBin}} | Nahoře otevřený box na děrovanou stěnu se zadními háčky, volitelným držákem štítku, výřezy pro uchopení a přepážkami. Zapněte {{ui:prop.skadisSnapLock}}, aby při sahání dovnitř držel na místě. |
| {{ui:shape.skadisCup}} | Kulatý nebo oválný kelímek na děrovanou stěnu se zadními háčky pro pera, nářadí nebo spreje. Nastavte {{ui:prop.skadisFloor}} na 0 a změníte ho v otevřený kruhový držák. |
| {{ui:shape.skadisBoard}} | Tisknutelná děrovaná deska s otvory 5 × 15 mm v rastru 40 mm, distančními sloupky na zeď a odlehčenými vzory. Použijte {{ui:prop.skadisSplit}}, když je deska větší než tisková podložka. |
| {{ui:shape.skadisRail}} | Zadní deska se svislými klíčovými otvory v rastru 25 mm, která se nasouvá na kulaté nebo osmihranné nástěnné kolíky vybrané v {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | Samostatný 20mm kulatý nástěnný kolík se zahloubeným otvorem pro vrut, který pasuje k {{ui:shape.skadisRail}}. Přišroubujte ho na zeď nebo desku k zavěšení doplňků. |
| {{ui:shape.skadisOpenGrid}} | Modulární nástěnný panel openGrid v rastru buněk 28 mm s kapsami pro okrajové spojky. V {{ui:prop.skadisOpenGridType}} zvolte {{ui:skadis.openGridFull}} nebo {{ui:skadis.openGridLite}}. |
| {{ui:shape.skadisOpenGridSnap}} | Vepředu zarovnaný klip, který zacvakne do 28mm buňky openGrid, abyste k němu seskupil vlastní držák. Desku sladíte v {{ui:prop.skadisOpenGridType}} přes {{ui:skadis.openGridSnapFull}} nebo {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | Oboustranná spojka, která zacvakne do okrajových kapes dvou sousedních desek openGrid a spojí je hranou k hraně. |
| {{ui:shape.skadisTClip}} | Čtvrtotáčková pojistka do děrované stěny, která bez podpor uzamkne díl skrz {{ui:shape.skadisTClipSeat}} v otvoru 5 × 15 mm. Vyberte {{ui:skadis.tClipStandard}} nebo {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | Zapuštěné lůžko na vlastním dílu, které drží {{ui:shape.skadisTClip}}. Zapněte {{ui:prop.tClipSeatHole}} a nastavte {{ui:prop.tClipSeatWall}}, aby seskupení samo vyřízlo kulatý montážní otvor. |
| {{ui:shape.skadisJoiner}} | Plochá zadní spojka s kolíky, která zezadu přemostí spáru mezi dvěma děrovanými deskami a udrží jejich 40mm rastr v rovině. |
| {{ui:shape.skadisEdgeJoiner}} | Štíhlá C-spona, která se nasune na vnější okraj spoje dvou děrovaných desek, aniž by zakryla jakýkoli otvor. |
| {{ui:shape.skadisSnapPeg}} | Jednotlivý kolík do děrované stěny s vestavěnou horní pružinou, který zacvakne do otvoru 5 × 15 mm a při sundávání věcí zůstane na místě. |
| {{ui:shape.frenchCleat}} | Pár do sebe zapadajících šikmých nástěnných lišt, na kterých těžké věci bezpečně drží a zvedají se přímo vzhůru. V {{ui:frenchCleat.part}} zvolíte obě lišty nebo jednu polovinu. |
| {{ui:shape.shelfConnector}} | Spojka ve tvaru U propojující dřevěné nebo tištěné desky do regálu v provedení roh, T, kříž, rovina nebo 3D roh podle {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.text}} | 3D nápisy ve vestavěných nebo vlastních písmech. Zapněte {{ui:prop.textCurved}} pro text do kruhového oblouku nebo {{ui:prop.textPath}} pro vedení po vlastní křivce. |
| {{ui:shape.braille}} | Vystouplé hmatové body Braillova písma podle ISO 17049 pro štítky a cedulky. Napište text a vyberte převod v {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | Hotová klíčenka nebo visačka na zavazadlo s vystouplým textem, rámečkem a očkem v tisknutelných barevných vrstvách. Zapněte {{ui:nameTag.flush}} pro tisk všech barev rovně lícem dolů. |
| {{ui:shape.iconTag}} | Tisknutelný odznak nebo visačka vytvořená z vlastní ikony SVG, PNG nebo JPG v barevných vrstvách, s volitelným počtem pro zaplnění tiskové podložky. |
| {{ui:shape.qrCode}} | 3D QR kód pro odkazy, přihlášení k Wi-Fi nebo vizitky, připravený pro dvoubarevný tisk. V {{ui:qrCode.style}} zvolte samotný kód, vystouplý nebo gravírovaný. |
| {{ui:shape.lightLetters}} | Díly světelného nápisu z textu, plochého tělesa nebo SVG: pro každé písmeno pouzdro s místem na LED pásek a světlý kryt. {{ui:lightLetters.cover}} určuje, zda kryt leží na stěně, nebo v ní; písmena může spojit lišta nebo deska. |
| {{ui:shape.tubeHolder}} | Otevřený žlábek na ohebnou silikonovou LED trubici, zvanou také neon flex: po obrysu tělesa nebo SVG, po otevřené čáře nebo písmeny slova. Zadáte, jak je trubice velká, jak moc vyčnívá a jak těsně se dá ohnout; okno řekne, jaké kusy nařezat. |

**{{ui:library.section.decorative}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.star}} | Vícecípá hvězda pro ozdoby, razítka a výřezy. Změnou {{ui:prop.starPoints}} a {{ui:prop.starInnerSize}} přejdete od ostrých paprsků po pevnou plaketu. |
| {{ui:shape.heart}} | 3D srdce pro dárky, přívěsky a intarzie. {{ui:prop.heartTipFillet}} změkčí ostrou spodní špičku a {{ui:editor.tool.cookieCutter}} z něj udělá vykrajovátko na cukroví. |
| {{ui:shape.crescent}} | Půlměsíc pro šperky, přívěsky a intarzie. {{ui:prop.crescentThickness}} zúží nebo zesílí oblouk a {{ui:prop.crescentTipFillet}} zaoblí oba ostré konce. |
| {{ui:shape.patties}} | Deska s opakujícími se otvory nebo vystouplými tvary (včelí plástev, mřížka, pruhy, srdce) pro šablony, mřížky a razítka. Vyberte {{ui:prop.pattiesPattern}} a {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | Tisknutelný rámeček se zadním polodrážkovým vybráním, zadní deskou, stojánkem nebo nástěnným háčkem na fotky a litofany. |
| {{ui:shape.lithophane}} | Fotografie jako tenká destička, která ukáže obrázek, když jí prosvítá světlo: plochá, prohnutá, jako kulatá lampa nebo jako lucerna se čtyřmi stranami. {{ui:lithophane.load}} načte vaši vlastní fotografii a karta hned ukáže, jak vypadá prosvícená. |
| {{ui:shape.lithophaneStand}} | Lišta s drážkou pro plochou litofanii nebo kulatý či hranatý podstavec lampy, s místem pro čajovou LED svíčku nebo objímku E27 či E14. |

**{{ui:library.section.helpers}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:shape.ruler}} | Živé měřicí pravítko, které přímo v náhledu ukazuje a upravuje rozměry dotýkajících se tvarů a nikdy se neexportuje. Postavte ho svisle pro měření výšek. |

**{{ui:library.section.architecture}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:archPart.cat.cottage}} | Anglické venkovské dveře, okna s kosočtvercovou olověnou mřížkou, dělené stájové dveře, obloukové vikýře a kamenné komíny pro modelové domky v měřítkách železničních modelů. |
| {{ui:archPart.cat.klinker_stadthaus}} | Cihlová městská okna, průjezdová vrata, výlohy, cihlové oblouky a koruny zdí pro modelová kolejiště. {{ui:archPart.addCutout}} přidá odpovídající otvor do zdi. |
| {{ui:archPart.cat.viktorianisch}} | Viktoriánská dvojitá oblouková okna, posuvná okna, anglické výlohy, arkády a hranaté arkýře pro historické modely budov. |
| {{ui:archPart.cat.industrie}} | Litinová tovární okna, halová vrata, posuvné dveře, pilové světlíky a duté komíny pro průmyslové modely. {{ui:archPart.addCutout}} přidá odpovídající otvor do zdi. |
| {{ui:archPart.cat.western}} | Lítačky do saloonu, falešná průčelí, verandové dveře se stříškou a okna se štítem pro westernová diorámata. |
| {{ui:archPart.cat.gotik}} | Gotická lomená okna s kružbou, zdvojená lancetová okna, rozety, portály se štítem, střílny a chrliče pro hrady a kostely. |
| {{ui:archPart.cat.schilder}} | Historické vývěsní štíty na konzolách, erbovní štíty, westernové šibenicové vývěsky a firemní tabule s vlastním textem. Zapněte {{ui:archPart.textBothSides}} pro oboustranné závěsné štíty. |
| {{ui:archPart.cat.klassisch}} | Klasická evropská oblouková okna, okna s okenicemi a truhlíky, kulatá okénka, kazetové dveře, stodolová vrata a arkýře. {{ui:archPart.addCutout}} přidá odpovídající otvor do zdi. |
| {{ui:archPart.cat.dach}} | Sedlové, trojúhelníkové, valené a pultové střešní vikýře a dutý komín dosedající přímo na šikmé střechy. Sklon střechy sladíte pomocí {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | Hotová střecha modelového domku v provedení sedlová, valbová, polovalbová, mansardová, lomená nebo pultová podle {{ui:houseRoof.type}}, navržená pro tisk na plocho bez podpor. |
| {{ui:shape.corrugatedSheet}} | Vlnitá střešní krytina a obložení ve tvaru vlny, trapézu, žebra, R-panelu, Ag-panelu nebo stojaté drážky v {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | Plochý okenní rám s rovnoměrně rozmístěnou mřížkou polí kótovaný v milimetrech pro modely budov. |
| {{ui:shape.cagedLadder}} | Svislý pevný žebřík pro modelová sila, nádrže a průmyslové stěny, s volitelným prvkem {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | Krátké vstupní schodiště k modelům budov s horní podestou a volitelným zábradlím, v plném betonu nebo otevřeném dřevě podle {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | Průmyslová pochozí lávka s jednotlivě zapínatelným zábradlím na okrajích a volitelnými otvory pro žebřík, v reliéfním nebo otevřeném roštovém provedení pod {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | Díly anténního stožáru, které na sebe pasují: příhradový dílec, vrchol s objímkou pro trubku, patní deska a horní deska. |

**{{ui:library.section.bricks}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:brick.entry.plate}} | Plochá stavebnice o výšce 1 destičky (3,2 mm) s výstupky nahoře a přítlačnými trubičkami dole pro podlahy a tenké vrstvy. |
| {{ui:brick.entry.tile}} | Hladká dlaždice o výšce 1 destičky bez horních výstupků pro čisté podlahy, vrchní plochy a rovné okraje. |
| {{ui:brick.entry.jumper}} | Plochá posuvná destička, jejíž horní výstupky sedí uprostřed mezi poli rastru, takže se horní kostky posunou o půl výstupku. |
| {{ui:brick.entry.corner}} | Rohová destička ve tvaru L, která čistě vede stěny a lemy kolem 90° rohů. |
| {{ui:brick.entry.baseplate}} | Velká plochá základová deska 16 × 16 výstupků s plnou spodní stranou, která leží přímo na stole. |
| {{ui:shape.brick}} | Standardní kostka o výšce 3 destiček (9,6 mm) v 8mm rastru výstupků. Upravte {{ui:brick.play}}, aby tištěné kostky držely na vaší tiskárně tak akorát. |
| {{ui:brick.entry.slope}} | Klasická 45° střešní šikmá kostka s jednou horní řadou výstupků pro šikmé střechy a zkosené lemy. |
| {{ui:brick.entry.slopeFlat}} | Mírně skloněná šikmá kostka pro ploché střechy, rampy a kapoty vozidel. |
| {{ui:brick.entry.slopeSteep}} | Vysoká strmá šikmá kostka (6 destiček vysoká) pro ostré štíty, věže a strmé stěny. |
| {{ui:brick.entry.slopeInverted}} | Obrácená šikmá kostka se skosením směřujícím dovnitř zespodu pro převisy, oblouky a trupy. |
| {{ui:brick.entry.ridge}} | Oboustranně zkosená hřebenová kostka uzavírající špičku v místě styku dvou střešních ploch. |
| {{ui:brick.entry.round}} | Válcová kulatá kostka o výšce 3 destiček pro sloupy, věže a nádrže. |
| {{ui:brick.entry.roundPlate}} | Tenká kruhová destička o výšce 1 destičky pro světla, tlačítka a kulaté vrstvy. |
| {{ui:brick.entry.cone}} | Zužující se kulatá kuželová kostka s výstupkem nahoře pro věžičky, rakety, komíny a špičky. |
| {{ui:brick.entry.arch}} | Oblouková kostka se zakřiveným průchodem dole pro mosty, brány a arkády. |
| {{ui:brick.entry.steps}} | Stupňovitá kostka stoupající směrem dozadu vždy o jednu řadu výstupků pro miniaturní schodiště. |
| {{ui:brick.entry.gutter}} | Kostka bez výstupků s průběžným žlábkem nahoře pro střešní okapy, dráhy nebo vedení kabelů. |
| {{ui:brick.type.figure}} | Jednodílná figurka stojící na dvou výstupcích s nosem označujícím přední stranu. Změnou {{ui:brick.plates}} vytvoříte dítě nebo dospělého. |
| {{ui:brick.type.movingFigure}} | Čtyřdílná figurka rozložená naplocho pro tisk, které se po zacvaknutí otáčí hlava a hýbou paže. Pomocí {{ui:brick.play}} doladíte tuhost kloubů. |
| {{ui:brick.entry.pinHole}} | Nosníková kostka s vodorovnými kulatými otvory po straně pro osy a spojovací kolíky. |
| {{ui:brick.entry.large}} | Kostka v dvojnásobném měřítku (rozteč výstupků 16 mm) pro velké, dobře uchopitelné bloky a pevné stavby. |
| {{ui:brick.entry.mini}} | Poloviční minikostka (rozteč výstupků 4 mm) pro kompaktní mikromodely a jemné detaily. |

**{{ui:library.section.bricksBuild}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:brick.entry.window}} | Vysoký okenní rám na 4 výstupky (9 destiček vysoký), který zacvakne přímo do zdí z kostek. |
| {{ui:brick.entry.windowWide}} | Široký okenní rám na 6 výstupků (6 destiček vysoký) pro široká průčelí domů a výlohy. |
| {{ui:brick.entry.door}} | Plnohodnotný dveřní rám na 4 výstupky (18 destiček vysoký), kterým projdou figurky. |
| {{ui:brick.entry.fence}} | Laťkový plot o šířce 4 výstupků (3 destičky vysoký) pro zábradlí, dvorky a balkony. |

**{{ui:library.section.bricksMotion}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:brick.entry.gear}} | Malé ozubené kolo na 2 výstupky (16 zubů) s křížovým otvorem pro osu, které zabírá v rastru výstupků. Pomocí {{ui:prop.boreRotation}} srovnáte zuby na ose. |
| {{ui:brick.entry.gearMedium}} | Střední ozubené kolo na 3 výstupky (24 zubů) s křížovým otvorem pro osu; dvě kola do sebe čistě zapadnou ve vzdálenosti 3 výstupků. |
| {{ui:brick.entry.gearLarge}} | Velké ozubené kolo na 5 výstupků (40 zubů) s křížovým otvorem pro osu k pomalým pohonům s velkým krouticím momentem. |
| {{ui:brick.entry.wheel}} | Kolo o průměru 3 výstupků s křížovým otvorem pro osu pro vozidla a kladky, tvarované pro tisk naplocho. |
| {{ui:brick.entry.axleHole}} | Destička 2 × 2 se svislým otvorem pro osu uprostřed mezi čtyřmi výstupky, aby hřídele procházely přímo dolů. |

**{{ui:library.section.bricksHinge}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:brick.entry.hinge}} | Kompaktní pantová destička 1 × 2; vytiskněte dvě, jednu otočte a protáhněte kousek 1,75mm filamentu jako čep. |
| {{ui:brick.entry.hingeWide}} | Širší pantová destička 2 × 4 pro těžší víka, rampy a sklopné stěny, spojená čepem z 1,75mm filamentu. |

**{{ui:library.section.bricksAdapter}}**

| Tvar | K čemu slouží |
| --- | --- |
| {{ui:brick.type.studHoles}} | Mřížka otvorů pro výstupky k seskupení s libovolnou rovnou spodní plochou, aby se vlastní tvar nacvakl na kostky. |
| {{ui:brick.type.undersideHole}} | Vyřízne v jednom kroku do vlastního tvaru celou dutou spodní stranu stavebnice včetně přítlačných trubiček. |
| {{ui:brick.type.looseStuds}} | Mřížka samostatných výstupků bez podkladové desky k umístění a seskupení na libovolnou rovnou horní plochu, aby na ni držely kostky. |

## Nastavení tvaru

Vybranému tvaru se vpravo zobrazí jeho nastavení. Nahoře je název; tužka vedle něj ({{ui:outliner.rename}}) umožní napsat nový. [[Enter]] ho ponechá, [[Esc]] zruší a prázdný název vrátí výchozí název tvaru. Dál vpravo zámek chrání tvar před nechtěným posunutím a oko ho skryje. Šipka úplně vlevo sbalí nastavení do záhlaví. Karty pod ním se otevírají a zavírají kliknutím na jejich název ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} a karty zvláštních tvarů); layerling si pamatuje, které jste nechali otevřené, pro další tvar i příští návštěvu.

Panel je ukotvený u pravého okraje. Tažením záhlaví jej můžete nechat plovoucí na jiném místě, kde zůstane i pro další tvar. Přetažení zpět doprava nahoru nebo dvojklik obnoví ukotvení. U plovoucího či sbaleného panelu se krok přichytávání přesune do pravého dolního rohu pracovní plochy.

![Nastavení válce: plné těleso nebo výřez, číselný průměr a výška i posuvníky.](shot:editor-overview)

- **{{ui:inspector.solid}} / {{ui:inspector.hole}}:** plné těleso zůstává, výřez odebírá materiál. Kliknutí na {{ui:inspector.solid}} otevře barvy. Posledních osm vlastních barev zůstává v {{ui:inspector.recentColors}}. Více v [Tělesech a výřezech](chapter:solids-and-holes). Špendlík v řadě {{ui:inspector.keptColors}} ponechá zvolenou barvu navždy: stojí ve vlastní řadě, novější barvy ji nikdy nevytlačí a týmž špendlíkem ji zase pustíte; v tomto prohlížeči se uchová až 21 barev.
- **{{ui:inspector.transparent}}:** umožňuje vidět skrz těleso, například na objekt za ním.
- **{{ui:inspector.finish}}:** Dole pod barvami, pro modely na ukázku: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}}, {{ui:finish.stone}} nebo {{ui:finish.glow}}, jako by těleso svítilo zevnitř. Barva zůstává vaše: šedý kov vypadá jako ocel, zlatý jako mosaz; dřevo ukazuje letokruhy po délce, kámen skvrnitou zrnitost s žilkami. Pod nimi {{ui:inspector.finishPresets}} jako {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} nebo {{ui:finishPreset.oak}} nastaví vzhled i vhodnou barvu jedním klepnutím. {{ui:finish.standard}} vzhled odebere. Platí jen pro zobrazení, jako {{ui:inspector.transparent}}: tisk, barva v souboru i každý export zůstávají beze změny.
- **{{ui:inspector.multicolor}}:** pro skupinu (sloučené těleso) i seskupení; přepíná se i pomocí [[Shift]]+[[M]]. Zachová barvy částí i po odečtení výřezů; stěna otvoru má barvu tělesa, do kterého je vyříznuta. Kde dvě části skupiny leží zarovnaně přes sebe, dá překryvu barvu ta, která je v seznamu objektů výš; v seskupení je tam vidět menší část. Volba společné barvy tento režim vypne a obarví celou skupinu; části si pod tím ponechají své barvy, takže po opětovném zapnutí se vrátí. Seskupení má režim na začátku zapnutý, a když ho vypnete, zobrazí se a exportuje v jedné barvě. Nově vytvořená skupina pouze z těles ho má na začátku vypnutý a zobrazí se jako jedno těleso; dříve vytvořené skupiny dál ukazují barvy svých částí. Když ho u skupiny zapnete, začínají s ním i skupiny, které vytvoříte potom, dokud ho u některé skupiny zase nevypnete; prohlížeč si to pamatuje. Ve 3MF má každá část svou barvu pro přiřazení filamentu, OBJ ji ukládá do vrcholů a přechod mezi barvami je proto hrubší. Pod přepínačem uvádí {{ui:inspector.partColors}} plné části skupiny nebo seskupení (při více než 12 se seznam nezobrazí; výřezy se vynechávají a skupina vyříznutá do jedné sítě nemá žádné), každou se vzorkem barvy: jedna volba přebarví jen tuto část, aniž byste skupinu otevírali, a je to jeden krok zpět. {{ui:editor.tool.bundle}} ve více barvách, které sloučíte s importovanými tělesy nebo s výřezy, si barvy ponechá: skupina začíná se zapnutým přepínačem. Stejně začíná i skupina, ve které je obarvené těleso.
- **{{ui:inspector.properties}}:** rozměry a vše, co k tomuto tvaru patří. U válce průměr, výška a počet stran. U kulaté trubky nebo kroužku {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} (pro pouzdro na hřídel známého rozměru) a tloušťka stěny: libovolné dvě dají třetí, v jakémkoli pořadí je zadáte. Naposledy zadaná hodnota zůstane a třetí se přizpůsobí: stěna 1 mm a potom vnější průměr 30 mm dají vnitřní průměr 28 mm. Dokud jste žádnou nezadali, platí: vnější průměr zachová vrtání a změní stěnu, vnitřní průměr zachová vnější a změní stěnu a vrtání širší než trubka zvětší vnější průměr o stěnu. Délka trubky je její výška. Trubka, která není kulatá, protože jste táhli za některou její stranu, má místo jednoho vnějšího průměru strany Délka a Šířka; tam stěna při změně šířky zůstává. Pod {{ui:prop.bentTubeProfile}} a {{ui:prop.bentTubeInnerProfile}} přijímá rovná trubka zvenku nebo zevnitř také {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} nebo {{ui:bentTube.profileOctagon}} (měřeno přes plochy), případně {{ui:bentTube.innerNone}} pro plnou tyč, stejně jako {{ui:shape.bentTube}}. I tam vnitřní rozměr širší než trubka způsobí, že trubka vyroste o stěnu. U ozubeného kola zuby, u pružiny závity. U hodnoty, kterou jste změnili oproti výchozí, se vedle názvu objeví malá šipka: kliknutí vrátí jen tuto hodnotu, bez ohledu na to, co jste mezitím udělali, na rozdíl od Zpět. Dvojklik na posuvník udělá totéž, zde i u posuvníků v nastavení pracovní plochy. Posuvník délky tažený myší se přichytává ke kroku přichytávání, takže výška vyjde v celých milimetrech (ne s vypnutou mřížkou a ne u krátkých posuvníků); zadaná hodnota a šipky na klávesnici zůstávají přesné. {{ui:inspector.saveDefaults}} dole udělá ze současných hodnot počáteční hodnoty tohoto druhu tvaru (stejně jako {{ui:workspace.shapeDefaults}} v nastavení) a {{ui:inspector.resetDefaults}} se vrátí k hodnotám aplikace. S {{ui:prop.tubeBoreHole}} se vrtání po sloučení trubky počítá jako výřez: prořízne pak i stěnu toho, s čím je trubka sloučená, takže dvě trubky v T-spoji se do sebe otevřou. Ohnutá trubka s otvorem má stejný přepínač. U kulaté trubky s kulatým otvorem rozšíří {{ui:prop.bellEnd}} jeden nebo oba konce na zásuvné hrdlo pro další trubku stejného vnějšího průměru, s {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (podle změřené vůle tiskárny) a vnitřním 45° dorazovým kuželem. Hrdlem dolů na podložku tisknete bez podpěr díky 45° vnitřnímu kuželu a tiskne se dobře i hrdlem nahoru; nejprve vytiskněte krátký zkušební kus a počítejte s tím, že tištěné spoje nemusí být vzduchotěsné.
- **{{ui:inspector.makeEllipse}}:** pouze u válce. Válec má jediný průměr a úchyty mění oba vodorovné rozměry společně. Touto volbou jej změníte na {{ui:shape.ellipse}} se samostatnou délkou a šířkou, bez změny tělesa. Není dostupná po zkosení, zaoblení, vytvoření dutiny, obtočení, zkrácení na dílek, sloučení ani u válce již převedeného na síť. V takových případech použijte {{ui:shape.ellipse}} od začátku.
- **{{ui:inspector.taper}}:** rozdílná velikost horního a spodního konce pro sklon či trychtýř. Se zapnutým {{ui:inspector.keepProportions}} se délka a šířka téhož konce mění společně v poměru, jaký právě mají, takže čtvercový vršek zůstane čtvercový; horní a spodní konec zůstávají oddělené. U sloučení platí hodnoty pro všechny části dohromady; vlastní hodnoty jednotlivé části ukáže {{ui:group.edit}}. Místo horních rozměrů lze stranám zadat úhel pomocí {{ui:prop.taperAngleWidth}} a {{ui:prop.taperAngleDepth}}. 0° je svisle; plus se nahoru rozšiřuje, minus zužuje. Spodek zůstává a vršek se přizpůsobí, i když se později změní výška. Ručně zadaný horní rozměr úhel zruší. U obrysů se šikmými stranami, například u hvězdy, platí úhel v nejkrajnějších bodech.
- **{{ui:inspector.twist}}:** vzájemné natočení nebo boční posunutí horní a spodní části pro zkroucené sloupy a nakloněná tělesa. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Sníží horní plochu směrem k jednomu konci. {{ui:prop.slopeSide}} volí konec, {{ui:prop.slopeEnd}} nebo {{ui:prop.slopeAngle}} jak nízko klesne a {{ui:prop.slopeCurve}}, zda horní plocha běží rovně (0), vyklenuje se nahoru (nad 0) nebo se prohýbá (pod 0). Druhý konec si ponechá výšku tělesa, pokud není {{ui:prop.slopeFrom}} nastaveno na {{ui:slope.from.middle}}: pak oba konce klesají od středu rovnoměrně. {{ui:prop.sideDrop}} sníží obě delší strany a střed si ponechá svou výšku. Jakmile je sklon nastaven, leží na horní hraně nižšího konce oranžový bod; táhněte jím nahoru a dolů jako výškou. Hodí se pro střechu klesající po délce, rampu nebo šikmo seříznutý konec trubky.
- **{{ui:inspector.narrow}}:** Při pohledu shora sbíhá obě dlouhé strany rovnoměrně k jednomu konci, takže ten zůstává uprostřed. {{ui:prop.narrowSide}} volí konec, {{ui:prop.narrowEnd}} jeho šířku (0 dá špičku), {{ui:prop.narrowStart}}, kde po délce zúžení začíná (0 % u širokého konce, 50 % uprostřed), a {{ui:prop.slopeCurve}}, zda strany běží rovně (0), vyboulí se ven jako příď lodi (nad 0) nebo jsou vtažené (pod 0). Jeho oranžový bod leží na boku úzkého konce a posouvá se napříč. Spolu s {{ui:inspector.slope}} vytvoří příď nebo hřeben, který se svažuje a zároveň zužuje.

![Dva kvádry: horní plocha modrého klesá dopředu, oranžový se zužuje k oběma koncům.](shot:slope-and-narrow)

![Sloučení oranžového kvádru, modrého kolíku a výřezu. Vícebarevný režim zachová barvy a stěny otvoru převezmou oranžovou.](shot:group-multicolor)

Zúžení a zkroucení podporuje většina základních tvarů. Specializované tvary, jako jsou ozubené kolo, závit, pružina, Gridfinity, pant, jehlan, ohnutá trubka, kapkovitý otvor, otvor pro konektor, zahloubení pro šrouby, váza, přechod, jmenovka a pravítko, je vynechávají: mají vlastní pevné rozměry nebo již vlastní podobu vrcholu.

![Změněný poloměr vrcholu a výška kuželu. Šipka obnoví jednotlivou hodnotu; spodní tlačítka ukládají a obnovují výchozí nastavení.](shot:property-reset)

Vedle názvu nastavení otevře malé **i** ({{ui:inspector.showExplanation}}) jeho vysvětlení a znovu ho zavře, takže vysvětlivky nepřekážejí, dokud je nepotřebujete. Když tato příručka mluví o řádku nebo poznámce pod nastavením, myslí tím toto vysvětlení. Box Gridfinity nechává nahoře velikost, stěny, dno a prohlubně pro prsty a zbytek skládá do skupin, které se otevírají klepnutím na nadpis: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} a {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} si zapamatuje, co jste na tomto tvaru změnili, jako začátek každého nového tvaru tohoto druhu: rozměry, nastavení tvaru a jeho barvu. Obarvěte válec zeleně a stiskněte tlačítko, každý válec, který potom přidáte, bude zelený; ostatní druhy si ponechají své barvy. {{ui:inspector.resetDefaults}} vrátí druh k tomu, s čím ho program začíná. Které druhy mají vlastní výchozí hodnoty, je označeno v nastavení pod {{ui:workspace.shapeDefaults}}. Také nový návrh, který založíte z úvodní stránky, jimi začíná; hodnoty si pamatuje tento prohlížeč.

Zúžený či nakloněný kvádr, válec, elipsa, mnohoúhelník, trubka a prstenec zachovávají přesné těleso. Platí to i pro kapsli, hvězdu, srdce, srpek, výseč, voštinu, okenní rám, rybinu, zaoblený kvádr bez zaoblení horní a spodní hrany a rovné nebo kulaté rýhování (jeho zkosené konce se zužují s ním): lze upravovat jejich hrany a exportovat je do STEP. Stejně funguje zkroucení: průřez se po výšce přesně natáčí a boky přecházejí rovnoměrně odspodu nahoru.

{{ui:inspector.slope}} se nabízí u kvádru, zaobleného kvádru, válce, elipsy, mnohoúhelníku, trubky, prstence, klínu a oblé střechy. Klín a oblá střecha leží podél své hloubky, takže se svažují jen dopředu nebo dozadu. Svažené těleso si zachovává přesný tvar, takže na něm fungují zkosení, zaoblení i export STEP; sklon v kombinaci se zúžením, zkroucením nebo nakloněním, sklon od středu, snížené boky, dílek válce nebo zaoblený kvádr, jehož nižší konec nechává příliš málo místa pro zaoblení vršku a spodku, zůstávají na zobrazovací síti.

{{ui:inspector.narrow}} se nabízí u týchž tvarů kromě trubky a prstence, jejichž stěna by se napříč ztenčila víc než podél. Zúžený kvádr a klín či oblá střecha se zúžením, sklonem nebo obojím si stejně zachovávají přesný tvar. Ostatní – zúžený válec, elipsa, mnohoúhelník nebo zaoblený kvádr a kvádr, který se zároveň svažuje i zužuje – zatím pokrývá jen zobrazovací síť. Zkosení, zaoblení a export STEP pak pracují na této síti místo na přesném tělese.

Číselné zadání je přesnější než tažení. Všechna číselná pole přijímají prosté číslo, u délek v milimetrech. Šířka, délka, výška a průměr přijímají i procenta: „50 %“ ze šířky 40 mm vytvoří 20 mm. Procenta stojí samostatně nebo za závorkou („(40+10) %“); „10+10 %“ se nepřečte, protože by to mohlo znamenat 10,1 nebo 11. Chcete-li něco zvětšit o desetinu, zadejte „110 %“ nebo „10*1,1“. Umějí i výpočty: „15*3“, „120-2*4“ a „(40+2)/2“ dávají 45, 112 a 21. Místo * lze psát x. Délku lze napsat nebo vložit i s jednotkou: „25 mm“, „2,5 cm“, „5/8 in“ nebo „1 ft 2 in“ se převede na jednotku pole, a to i uvnitř výpočtu („1 in + 3 mm“); číslo bez jednotky platí v jednotce pole. Pole si výpočet pamatují v nastavení i v kótách u tělesa. Při dalším kliknutí uvidíte původní výraz a můžete jej upravit, dokud odpovídá současné hodnotě. Změna úchytem či škálováním vazbu přeruší a pole opět ukáže jen číslo. V číselném poli, na které jste klikli, mění kolečko myši a klávesy [[↑]] a [[↓]] hodnotu o jeden krok, s [[Shift]] o větší a s [[Alt]] o jemnější. V poli velikosti nebo polohy krokuje [[Shift]] místo toho o krok mřížky, a když je mřížka vypnutá, o deset kroků. Jde to i bez kliknutí do pole: podržte tlačítko myši na názvu hodnoty, třeba „Šířka“, a táhněte doleva nebo doprava; hodnota se mění při tažení, se stejnými klávesami jako u kolečka. V nastavení v části {{ui:workspace.measurement}} můžete zapnout {{ui:workspace.showFieldStepButtons}}, čímž se vedle číselných polí ve vlastnostech a u posuvníků v oknech nástrojů zobrazí tlačítka − a + (v režimu {{ui:workspace.simpleMode}} jsou zobrazena vždy). Kliknutí změní délku o 0,1 mm a ostatní pole, jako jsou úhly nebo počty, o jeden vlastní krok. Podržte tlačítko a hodnota poběží dál; jedno vrácení zpět vezme celý stisk zpět. Klávesy [[Shift]], [[Ctrl]] a [[Alt]] upravují krok stejně jako šipky. V okně nástroje vyberou šipky na tlačítku, které je jednou z více možností, další možnost; těleso zůstane na místě.

### Výběr barev

Kliknutí na {{ui:inspector.solid}} ve vlastnostech tělesa otevře kartu barev s nadpisem {{ui:inspector.color}}. Nahoře ukazuje hexadecimální hodnotu barvy, kterou těleso právě má. Kliknutím do ní můžete napsat nebo vložit kód barvy, třeba #5EBDDB (funguje i 5ebddb a krátké #5bd), a stisknout [[Enter]]: těleso dostane tuto barvu, a je-li vybráno více těles, dostanou ji všechna. [[Esc]] ponechá starou barvu. Pod ní jsou hotové barvy palety; kliknutí na jednu z nich těleso obarví a kartu zavře. Když najedete ukazatelem na políčko barvy v paletě nebo mezi uloženými či nedávno použitými barvami, těleso ji v náhledu hned ukáže, aniž by se změnilo, dokud nekliknete.

{{ui:inspector.custom}} otevře výběr barev vašeho prohlížeče pro vlastní barvu. Co nabízí, závisí na prohlížeči: v Chrome a Edge má barevné pole, posuvník odstínu, pipetu, která převezme barvu odkudkoli na obrazovce, a hodnotu jako HEX, RGB nebo HSL, mezi nimiž přepínáte šipkami vedle. Barva platí, jakmile výběr zavřete nebo kliknete mimo něj.

Vlastní barva, kterou tam namícháte, pak čeká pod {{ui:inspector.recentColors}}, posledních osm. Špendlík v řádku {{ui:inspector.keptColors}} nechá zvolenou barvu navždy: stojí ve vlastním řádku, novější barvy ji nikdy nevytlačí a týmž špendlíkem ji zase pustíte; v tomto prohlížeči se uchová až 21 barev. Špendlík je pro vlastní barvy, barvy palety tu jsou vždy. Při více barvách ve výběru nebo u otvoru není žádná jedna barva k uchování.

Barvy pracovní plochy v nastavení mají vlastní, jednodušší výběr barev s barevným polem, řadou hotových barev a polem pro hexadecimální hodnotu; viz [Nastavení](chapter:view-and-workplane).

## Jemnost oblých tvarů: počet stran

Válec, kužel, trubka, elipsa a otvory mají {{ui:prop.sidesFollowSize}} a {{ui:prop.sides}}. {{ui:shape.torus}} má {{ui:prop.torusSides}} kolem prstence a {{ui:prop.torusSteps}} kolem průřezu trubice. Obě hodnoty automaticky sledují velikost, dokud je nenastavíte ručně. Pro zobrazení a STL, 3MF a OBJ se totiž kružnice nahrazuje mnoha úsečkami. Vyšší počet znamená hladší tvar i více trojúhelníků.

![Dva válce: oranžový jen s 8 stranami, modrý hladký, a v nastavení posuvník Strany.](shot:side-count)

{{ui:prop.torusTube}} určuje, jak silný je prstenec při pohledu shora. Výška prstenec jen stlačí nebo natáhne, takže plochý kroužek si otvor ponechá; při polovině vnějšího rozměru se otvor uzavře. Ještě silnější prstenec je širší než kruh: torus zůstane zvenku kulatý a nahoře i dole má místo otvoru prohlubeň; při celém vnějším rozměru je z něj koule. Tažením úchytů se prstenec zvětšuje spolu s tvarem. Přesným tělesem pro zkosení, zaoblení a STEP zůstává jen torus, jehož prstenec je stejně silný, jako je torus vysoký.

{{ui:prop.torusAngle}} (1 až 360°) ponechá jen část trubky: mezera se otevírá nahoře a roste dolů po obou stranách stejně, takže při 180° zbude spodní polovina s plochým vrškem. Spodek zůstává vždy, takže torus leží na podložce. {{ui:prop.torusRingAngle}} ponechá jen část prstence, při pohledu shora od dvanácti hodin po směru hodinových ručiček, s rovnými konci; oba úhly lze kombinovat. {{ui:prop.torusHollow}} udělá trubku dutou jako plavací kruh, stěnu nastavuje {{ui:prop.torusWall}} (zpočátku 1 mm; šedé, dokud je trubka plná).

**Kde počet stran rozhoduje**

- **Export pro slicer:** málo stran znamená mnohoúhelník i ve výtisku.
- **Slučování těles a výřezů:** málo stran výřezu vytvoří hranatý otvor, včetně otvorů pro šrouby.
- **Rychlost zobrazení:** velké množství velmi jemných tvarů zpomaluje editor.

**Kde nerozhoduje**

- **STEP:** ukládá oblý tvar, nikoli jeho mnohoúhelníkové zobrazení.
- **{{ui:editor.tool.chamfer}} a {{ui:editor.tool.fillet}}**, pokud se tvar stále vyhodnocuje jako oblý: počet stran nebyl ručně změněn, je alespoň výchozí nebo odchylka od kružnice nepřesáhne {{value:EXACT_ROUND_TOLERANCE}} mm. Výchozí prahy jsou {{value:ROUND_FROM_SIDES}} stran pro válec, elipsu, trubku a kužel, {{value:ROUND_FROM_ROOF_SIDES}} pro {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} kroků pro {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} pro {{ui:shape.halfSphere}} a {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} stran a {{value:ROUND_FROM_TORUS_STEPS}} kroků pro {{ui:shape.torus}} a {{ui:prop.quality}} alespoň {{value:ROUND_FROM_BENT_TUBE_QUALITY}} pro oblou {{ui:shape.bentTube}}.
- **Závit, pružina, šikmé ozubení a šípové kolo:** úpravy hran a STEP pracují s přesným tělesem. {{ui:prop.quality}} určuje jen jemnost zobrazení.

**Kdy opět rozhoduje**

- **Úprava hran tvaru s malým počtem stran:** pod výchozím prahem se používá zobrazený mnohoúhelník. Šestistranný válec zůstává šestihrannou tyčí a zaoblují se jeho skutečné hrany. Tak lze vytvořit například šestihrannou kapsu pro matici s oblými rohy. Pro kruhový tvar ponechte {{ui:prop.sidesFollowSize}} zapnuté.

**Doporučené použití**

- **Ponechte {{ui:prop.sidesFollowSize}} zapnuté.** Počet se zvolí podle průměru tak, aby odchylka nepřesáhla {{value:ROUND_DEVIATION_TOLERANCE}} mm, což je pod běžnou přesností tisku. Malé tvary mají nejméně {{value:MIN_AUTOMATIC_SIDES}} stran, větší více.
- **Méně stran** použijte pro záměrný mnohoúhelník, k němuž ale slouží i {{ui:shape.polygon}}, nebo při zpomalení velkého množství oblých dílů.
- **Více stran** bývá potřeba jen u velmi velkých oblých dílů s viditelnými ploškami v STL.
- **Pro úpravy hran a předání přes STEP** počet stran obvykle nemusíte řešit.

## Ovládání úchyty

Vedle číselných polí jsou úchyty přímo na tvaru:

- **Rohy a hrany** mění velikost. Přetáhnete-li jeden za protější stranu, tvar roste dál tam, na druhé straně této hrany. Úchyt na horní ploše dělá totéž pod základnou. [[Shift]] při tažení rohu zachovává poměr šířky, hloubky a výšky, [[Alt]] mění velikost vůči středu místo protějšího rohu. Bez držení klávesy zapněte {{ui:inspector.keepProportions}}. Rohy pak zachovávají poměry vždy a zadání jednoho rozměru přepočítá zbývající. Volba se pamatuje. Se zaškrtnutím berou s sebou oba další rozměry i úchyty uprostřed stran a úchyt na horní ploše.
- Když v Vlastnostech zapnete {{ui:inspector.growFromCenter}}, zůstane střed tělesa při každé změně velikosti na místě, u posuvníků, kolečka myši, zadaných čísel i úchytů, aniž byste drželi [[Alt]]. Nastavení se pamatuje.
- Modrá **šipka nad** tvarem ho zvedá nebo spouští; s [[Alt]] drženým od začátku vznikne tam, kde pustíte, kopie, takže můžete skládat nad sebe. Úchyt **na horní stěně** mění výšku. Jeden je i uprostřed spodní stěny: posouvá spodek, zatímco vršek zůstává na místě. Kde pro něj není místo, u tenkého tělesa nebo při pohledu přímo shora, se nezobrazí. Úchyty, které mění jeden rozměr, nesou barvu své osy stejně jako obloukové šipky: střed strany (šířka červená, hloubka zelená) a vršek (výška modrá); rohy mění dva rozměry a zůstávají bílé.
- Červená a zelená **šipka nahoře** posouvají tvar jen ve směru X nebo jen ve směru Y. Tvar pak sleduje myš po této přímce, i když se na podložku díváte z nízkého úhlu, kde volné tažení uteče daleko. Přichytává se k jiným tvarům jako při tažení a ujetou vzdálenost pak můžete kliknout a zadat přesně. S [[Alt]] drženým od začátku posouvají kopii a původní tvar zůstane na místě, stejně jako u modré šipky; držení [[Alt]] navíc uvolní kopii z přichytávání. Pokud překážejí, vypněte v nastavení {{ui:workspace.showSlideArrows}}.
- Když přiblížíte pohled tak, že střed horní strany už není vidět, tyto dvě šipky i modrá šipka jdou s vámi: stojí společně na té části tvaru, kterou ještě vidíte, takže ho posunete bez oddálení. Úchyty velikosti a šipky pro otáčení zůstávají na svých místech.
- **Obloukové šipky** otáčejí. S [[Alt]] drženým od začátku zůstane původní tvar na místě a otočí se jeho kopie, takže tyč a její kopie otočená o 90° vytvoří kříž.
- **Čísla** vedle tělesa umožňují přímé zadání. [[Enter]] mění rozměr od protějšího okraje jako tažení; [[Alt]]+[[Enter]] souměrně vůči středu, aby se zachovalo zarovnání. Se zaškrtnutým {{ui:inspector.keepProportions}} ve vlastnostech nebo se [[Shift]]+[[Enter]] se zbývající dva rozměry změní ve stejném poměru. Bez [[Alt]] zůstává spodní strana na místě a výška roste vzhůru; s [[Alt]]+[[Enter]] zůstává střed i nahoře a dole, takže ležící těleso, třeba příčný otvor v trubce, zůstane uprostřed. Pravý panel zachovává střed do stran i bez klávesy, s [[Alt]]+[[Enter]] i nahoru a dolů. Pokud jste těsně předtím použili úchyt velikosti nebo číslo přímo u tělesa, zůstane i při zadání v panelu na místě protější strana. I tam [[Shift]]+[[Enter]] přepočítá zbývající dva rozměry. Průměr kulatého tvaru ležícího na boku, například válce, trubky, kužele nebo elipsy, roste v těchto polích kolem své osy i bez klávesy. Pokud leží na podložce, zůstane na ní. [[Tab]] převezme číslo a otevře další pole (šířka, hloubka, výška); [[Shift]]+[[Tab]] jde zpět. V poli vlastností, na které jste klikli, mění hodnotu i kolečko myši: jednotku na zub, desetinásobek s [[Shift]] (v poli velikosti nebo polohy krok mřížky), desetinu s [[Ctrl]] a setinu s [[Alt]]. Pole, na které jste neklikli, nechává kolečko panelu, který se posouvá.
- Když držíte úchyt, kolečko myši místo přibližování tvar trochu zvětší nebo zmenší: 0,01 mm na cvaknutí, 0,1 mm se [[Shift]]. Oblouková šipka otočí o 0,1° na cvaknutí a tažené těleso popojde o krok dál ve směru, kterým se pohybuje. Co kolečko přidalo, zůstane, dokud nepustíte. Kroky se nastavují v nastavení pod {{ui:workspace.measurement}}, stejně jako pevný krok pro číselná pole s délkou.
- **Kliknutí na roh bez tažení** otevře šířku a hloubku společně. Zadejte první, [[Tab]] přejděte na druhou a [[Enter]] potvrďte obě. [[Esc]] zruší změnu.
- Dokud ukazujete na úchyt nebo číslo, táhnete za něj nebo do něj píšete, dostane odpovídající pole ve vlastnostech vpravo oranžový rámeček, takže vidíte, kterou hodnotu měníte. Je-li karta s polem sbalená, dostane rámeček její záhlaví. Když úchyt uchopíte nebo číslo otevřete, panel se k poli posune; klávesy přitom zůstávají u tvaru. Kliknutí (bez tažení) na úchyt nahoře, na hranu nebo na šipku X či Y vloží kurzor do příslušného pole a číslo v něm označí: šipky [[↑]] a [[↓]] pak mění hodnotu, s [[Shift]], [[Ctrl]] nebo [[Alt]] v jiných krocích jako u kolečka myši. [[Esc]] nebo kliknutí do zobrazení vrátí klávesy tvaru. Body na tělese pro zaoblení, sklon a zúžení vedou ke svým polím stejně.

![Vybraný kvádr s uchopovači: rohy a hrany, šipka nad ním, červená a zelená šipka nahoře, zakřivené šipky a čísla vedle tvaru.](shot:handles)

Po natočení o pravý úhel, například položením přes {{ui:editor.tool.layFlat}}, odpovídají názvy rozměrů jejich současným směrům: {{ui:prop.height}} jde vzhůru, {{ui:prop.width}} podél X a {{ui:prop.length}} podél Y. Pole s vlastním názvem, například průměr hlavy zápustného otvoru, si ho ponechá. Změna výšky ležícího dílu proto upraví svislý rozměr a spodek zůstane na podložce. Také úchyty dílu, který leží na boku na podložce nebo na jiné vodorovné pracovní rovině, stojí svisle: horní úchyt ho táhne vzhůru a spodní úchyty mění rozměry, které vedou podél pracovní roviny, ať je to kterýkoli vlastní rozměr dílu. U jiných úhlů panel ukazuje vlastní rozměry tělesa a doplní vysvětlení. Pod poznámkou je i celková velikost v prostoru, takže si přečtete, jak vysoko nakloněný tvar skutečně stojí; slouží jen ke čtení.

Úchyty dovolují velikost až podle rozměrů podložky, nejméně 220 mm v obou vodorovných směrech. Číselné zadání dovolí i větší těleso a další uchopení jej nezmenší. Vlastní maximální rozměry pro jednotlivé tvary nastavíte v {{ui:workspace.shapeDefaults}} přes {{ui:workspace.customLimit}}.

## Posouvání klávesnicí

Šipky přesouvají výběr po kroku přichytávání, při vypnutí po 0,01 mm. Se [[Shift]] po pěti krocích, případně deseti, pokud v {{ui:workspace.workplane}} nastavíte {{ui:workspace.gridMajorEvery}} na {{ui:workspace.gridMajorSteps|10}}. Posun tak odpovídá vzdálenosti hlavních čar jako v Tinkercadu. S [[Alt]] posouvají o pětinu kroku. Směr se řídí pohledem: [[→]] doprava na obrazovce, [[↑]] od vás, i po otočení podložky. Pohled následuje objekt přesunutý mimo obraz. **[[Ctrl]]+[[↑]] a [[Ctrl]]+[[↓]] zvedají a spouštějí výběr** kolmo k pracovní rovině (na základní podložce je to svisle nahoru a dolů), bez ohledu na úhel pohledu.

Otočený nebo nakloněný tvar se takto posouvá podél mřížky. Podržením [[J]] ho místo toho posouváte podél jeho vlastních os: šipky pak sledují jeho strany, nakloněný tvar jede po svém sklonu nahoru nebo dolů a [[J]]+[[Ctrl]]+[[↑]] ho posouvá ve směru jeho vlastního „nahoru“. [[J]] stiskněte před [[Ctrl]], protože [[Ctrl]]+[[J]] otevírá stažené soubory prohlížeče. [[J]] funguje i při tažení myší a pro červený, zelený a svislý ovládací bod (nahoru/dolů), které se otočí, jakmile ho stisknete. Růžové vodicí čáry pak tvar zarovnávají jen s tvary otočenými stejně a s referenčními body. Díl, jehož otočení bylo zapečeno do jeho sítě, se počítá jako neotočený. Se zapnutým {{ui:workspace.moveAlongShapeAxes}} v nastavení v části {{ui:workspace.controls}} je posun podél vlastních os tvaru výchozí a [[J]] posouvá podél mřížky. {{ui:workspace.showShapeWorkplaneWhileMoving}} při takovém posunu zobrazí pracovní rovinu zarovnanou s tvarem, jen jako vodítko.

[[R]] otáčí po 45°, [[Shift]]+[[R]] po 22,5° a [[D]] položí výběr na pracovní rovinu.

Krok přichytávání vpravo dole můžete měnit kdykoliv.

## Kopírování a duplikování

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} a {{ui:editor.tool.duplicate}} jsou v {{ui:editor.group.clipboard}}. [[Ctrl]]+[[D]] duplikuje výběr. Další duplikování zopakuje poslední posun nebo natočení kopie, takže několika stisky vytvoříte řadu otvorů či schodů. Funguje to i s více díly najednou: zduplikujte celou vrstvu, kopii zvedněte a každé další [[Ctrl]]+[[D]] položí další vrstvu ve stejné vzdálenosti. Pro pravidelné sestavy je také opakování, viz [Výběr a uspořádání](chapter:select-and-arrange). Pokud jste kopii také zvětšili nebo zmenšili, každá další kopie se změní znovu o stejný poměr, jako v Tinkercadu. Tvar, kterému jste dali vlastní název, dostane kopii pojmenovanou podle něj, „Držák (kopie)“, pak „Držák (kopie 2)“ a tak dále, aby zůstal seznam objektů přehledný; tvar, který má jen výchozí název od layerlingu („Kvádr“), si ho ponechá. Pokud kopii posunete a otočíte zároveň, každá další kopie jde stejnou cestou vzhledem ke své vlastní rotaci, takže kopie leží na kružnici, ne na přímce. Totéž platí po odtažení kopie s [[Alt]]: každé další [[Ctrl]]+[[D]] tento posun nebo otočení zopakuje.

> **Tip:** Pokud tvar odmítá požadovaný rozměr, zkontrolujte limity nových tvarů v {{ui:workspace.shapeDefaults}}. Určují jejich výchozí i maximální rozměry.

## Vlastní tvary

Opakovaně používaný držák, úchop nebo desku uložte do {{ui:myShapes.title}}. Jsou nahoře v knihovně nad {{ui:library.section.basic}} a dají se sbalit šipkou.

1. Vyberte jedno či více těles, výřezů, sloučených celků nebo importovaných modelů.
2. Otevřete knihovnu, zvolte {{ui:myShapes.saveSelection}}, pojmenujte tvar a potvrďte {{ui:common.save}}.
3. V libovolném projektu jej vložte kliknutím na dlaždici nebo přetažením na pracovní rovinu, kde dopadne na místo uvolnění. Tvar pak visí na ukazateli jako každý jiný: následuje ho, i po plochách jiných těles, kliknutí ho položí, [[Esc]] ho odloží.

Více těles zachová vzájemné rozmístění a každé lze vybírat samostatně. [Poznámky](chapter:measuring-and-notes) připnuté k uloženým tělesům jdou s nimi a vrátí se zavřené, připnuté k vloženým tělesům; volné poznámky a referenční body zůstávají v projektu. Tužka přejmenuje tvar, koš jej po potvrzení odstraní. Již vložená tělesa se nezmění.

{{ui:myShapes.title}} jsou v tomto prohlížeči odděleně od projektů a zůstanou i po dalším spuštění. {{ui:dashboard.backupAll}} zálohuje obojí a otevření zálohy obnoví obojí. Pro přenos samotných tvarů použijte {{ui:myShapes.backup}}, šipku dolů, která vytvoří ZIP, a {{ui:myShapes.load}}, šipku nahoru. {{ui:myShapes.load}} přijme i jednotlivé `.lyl`; každý se stane vlastním tvarem. Tvary, které už jsou ve stejné složce pod stejným názvem, se nepřidávají znovu.

Vyhledávání v knihovně tvarů najde i vaše vlastní tvary podle názvu, také ty ve složkách; zobrazí se nad nálezy knihovny. Tlačítko se šipkou a písmeny A až Z vedle tlačítka složek seřadí vlastní tvary podle názvu místo podle dne uložení; druhé kliknutí vrátí původní pořadí a prohlížeč si volbu pamatuje.

### Složky

Mnoho vlastních tvarů se lépe třídí do složek. {{ui:myShapes.newFolder}} (složka s plusem vedle {{ui:myShapes.saveSelection}}) se zeptá na název a vytvoří složku nahoře; složka s plusem u složky, {{ui:myShapes.newSubfolder}}, vytvoří složku uvnitř ní. Složky mají nejvýše tři úrovně: složka na třetí úrovni pojme tvary, ale už žádné další složky. Složky stojí nad tvary, které nejsou v žádné, seřazené podle názvu, a otevírají a zavírají se šipkou; číslo u složky počítá tvary v ní i ve složkách pod ní. Při ukládání zvolte složku v seznamu vedle názvu; s {{ui:myShapes.noFolder}} zůstane tvar nahoře.

Složka se šipkou na dlaždici přesune tvar do jiné složky, nebo s {{ui:myShapes.noFolder}} zase ven. Tužka u složky ji přejmenuje, koš ji po dotazu smaže i se složkami a tvary v ní. Samotnou složku přesunout nelze: vytvořte novou tam, kam patří, a tvary do ní přesuňte. Záloha složky zachová a při načtení se tvary vrátí na stejné místo. Na serveru jsou složky složkami uvnitř `Custom shapes`.

### Vlastní tvary na serveru

Při zapnutém [sdíleném serverovém úložišti](chapter:files-and-saving) se zobrazí {{ui:myShapes.onServer}} a {{ui:myShapes.inBrowser}}. Při ukládání zvolíte umístění, výchozí je server. Tvar je tam ve složce `Custom shapes` jako samostatný `.lyl` s náhledem a je dostupný všem zařízením s přístupem; jeho složky jsou složky uvnitř `Custom shapes`. Každá strana má vlastní složky a tvar se přesouvá mezi složkami na své straně. Obláček na místní dlaždici jej přesune na server, bez ponechání druhé kopie.

Složka `Custom shapes` se objeví i na úvodní stránce. Otevřete tvar jako projekt, upravte jej a změny se automaticky uloží. Příští vložení použije novou podobu. Serverové úložiště nemá vlastní přihlašování, takže všichni s přístupem k serveru vidí stejné tvary, pokud předřazené přihlášení nedá každému uživateli vlastní složku (viz [Offline a instalace](chapter:offline-and-install)).

### Nový návrh z výběru

= {{ui:dashboard.createDesign}} ponechá aktuální návrh uložený a otevře nový prázdný; kliknutí se [[Shift]] nebo [[Ctrl]] při výběru přenese vybrané díly do nového návrhu.

Pokud se mají vybrané části stát samostatným návrhem místo vlastního tvaru, zvolte {{ui:newFromSelection.command}} v nabídce pravého tlačítka, v záhlaví seznamu objektů nebo ve vyhledávání příkazů ([[Ctrl+K]]), nebo podržte [[Shift]] či [[Ctrl]] a klikněte na tlačítko plus v titulním řádku nebo v režimu soustředění. Zadejte název a potvrďte: nový návrh obsahuje jen tato tělesa tak, jak stojí, včetně skupin, složek, nastavení pracovní plochy, mřížky a aktuálního pohledu, a začíná s čistou historií bez příloh, poznámek a referenčních bodů. Dvě volby v okně určují, co se stane dál: {{ui:newFromSelection.openRightAway}} uloží aktuální návrh a otevře nový na stejné kartě (při otevření z tlačítka plus je už zaškrtnutá) a {{ui:newFromSelection.removeFromCurrent}} po uložení nového návrhu odstraní zkopírovaná tělesa z aktuálního návrhu v jednom kroku zpět. Jsou-li obě volby vypnuté, otevřený návrh zůstane beze změny a nový se uloží tam, kam patří nové návrhy.

## Obtočení kolem válce

Pro vzor, logo či nápis na hrnku, plechovce nebo trubce nejprve vytvořte rovinný tvar na podložce, například importované SVG nebo text, čitelný shora. Pak použijte {{ui:inspector.wrapCylinder}}:

1. Otevřete {{ui:inspector.wrapCylinder}} a zadejte {{ui:inspector.wrapDiameter}} odpovídající válcové stěně, například vnějšímu průměru hrnku. Lze zadat i desetinné hodnoty, třeba 63,5.
2. {{ui:inspector.wrapApply}} obtočí levopravý rozměr kolem válce. Zadní hrana se stane horní a tloušťka vystoupí ven ze stěny.
3. Vyberte obtočený tvar i válec a vystřeďte je v obou vodorovných směrech. Střed obtočeného tvaru odpovídá ose válce, takže pak přesně dosedne na stěnu.

Ovinout lze každé těleso, i tvar z knihovny: třeba kulatou střechu, která má sedět na stěně kulaté věže. Položte ji na desku tak, jak má vypadat na stěně, zaoblením dozadu.

Pro rytinu zapněte {{ui:inspector.wrapInward}}. Tloušťka se zanoří do stěny. Tvar změňte na výřez, vystřeďte a slučte s válcem.

Je tvar vysoké svislé těleso, ne plochá deska? Zapněte {{ui:inspector.wrapStanding}}: výška pak zůstane výškou na stěně, zleva doprava dál běží kolem válce a hloubka se stane tloušťkou, takže přední strana vystupuje ze stěny. Bez tohoto přepínače bere layerling těleso jako plochou desku a jeho výška se stane tloušťkou.

Má tvar jít přesně jednou dokola, jako prstenec nebo pásek? Zapněte {{ui:inspector.wrapFullCircle}}: layerling pak vezme průměr z délky tvaru a oba konce se spojí v jeden uzavřený prstenec. Ručně zadaný průměr by tam nechal vlasovou škvíru.

Společně lze obtočit i více tvarů, například barevné vrstvy litofanie nebo písmena cedule: vyberte je všechny a otevřete {{ui:inspector.wrapCylinder}}. Obíhají kolem společné osy a každý si zachová barvu, místo i vzdálenost od stěny. Krok zpět je všechny znovu položí naplocho. Seskupení je třeba nejprve rozdělit.

![Srdce, hvězda a šestiúhelník obtočené společně: stojí vedle sebe na stěně jednoho válce, každý tvar ve své barvě.](shot:wrap-together)

Dokud je karta otevřená, ukazuje průhledný modrý válec průměr a místo, kde bude tvar stát, za tvarem. Řídí se posuvníkem a přepínači. Je to jen pomůcka pro oko a nikdy není součástí modelu.

Již obtočený tvar je polygonová síť a nelze jej obtočit podruhé. Pro jiný průměr vraťte obtočení přes Zpět a znovu použijte rovinný originál.

Výsledek je síť jako importovaný model. Vlastní nastavení tvaru jsou tím pryč, proto nejprve vše nastavte a obtočte až nakonec. Zpět obnoví rovinnou podobu. Tvar nesmí přesáhnout celý obvod válce; v takovém případě program uvede nejmenší vhodný průměr.

## Povrchová textura

Drážky, vroubkování, plástev nebo výstupky na tělese, pro lepší úchop nebo pro vzhled: v nastavení tvaru rozbalte {{ui:inspector.surfaceTexture}}. Totéž umí tlačítko {{ui:inspector.surfaceTexture}} nahoře ve skupině {{ui:editor.section.surface}}: kartu pro vybrané těleso rozbalí i sbalí a svítí, dokud je otevřená. Na rozdíl od ostatních karet si ji layerling nepamatuje: když vyberete jiné těleso nebo žádné, znovu se sbalí.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![Dva válce s povrchovou texturou: plástev a vroubkování.](shot:surface-texture)

Kopie skládané ve vrstvách ve směru Z, třeba mřížka nebo sloupec kroužků, nejsou povrchová textura: vytvoří je {{ui:editor.tool.array}} pomocí {{ui:array.layers}}.

1. Zvolte {{ui:inspector.surfacePattern}}, jeho {{ui:inspector.surfaceSpacing}} a {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} určuje, zda vzor jde do tělesa, nebo z něj vystupuje. U vzoru {{ui:surfaceTexture.bumps}} zvolíte v položce {{ui:inspector.surfaceBumpShape}} mezi {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} a {{ui:surfaceTexture.bumpFlat}}. V poli {{ui:inspector.surfaceBumpGrid}} jsou {{ui:surfaceTexture.bumpGridStaggered}}, každá druhá řada o polovinu rozestupu dál, nebo {{ui:surfaceTexture.bumpGridStraight}}. Seznam ukazuje vzory ve skupinách: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} a {{ui:inspector.surfacePatternGroupOwn}}.
2. V položce {{ui:inspector.surfaceProjection}} zvolte {{ui:surfaceTexture.cylinder}} pro kulatá tělesa, jako je hrnek, knoflík nebo rukojeť. Vzor obíhá kolem zvolené {{ui:inspector.surfaceAxis}} a rozteč se mírně zaokrouhlí, aby se po obvodu vešel celý počet drážek nebo buněk: vzor se uzavře bez švu. {{ui:surfaceTexture.allRound}} se hodí pro tělesa, která nejsou kulatá, {{ui:surfaceTexture.flatProjection}} pro víčko nebo desku při pohledu shora. Když ponecháte {{ui:surfaceTexture.auto}}, layerling zvolí sám: {{ui:surfaceTexture.cylinder}} u kulatých těles a u stojících hranatých, jako je krabice – vzor pak sleduje obrys a bez švu obíhá hrany, vystouplý vzor se kolem nich zaoblí –, {{ui:surfaceTexture.allRound}} u ostatních hranatých. Na krabici dostanou nanesení {{ui:surfaceTexture.allRound}} i cihly, hrázdění, kameny, čtverce, trojúhelníky, borka, dřevo a praskliny. Na kouli nebo jiném tělese oblém ze všech stran se vzor vedený kolem osy směrem nahoru stlačuje a sbíhá se tam do hvězdy. Pro {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} a {{ui:surfaceTexture.topographic}} je proto k dispozici {{ui:surfaceTexture.even}}, které {{ui:surfaceTexture.auto}} na kouli a podobných klenutých tělesech zvolí samo: vzor se rovnoměrně rozloží po samotném povrchu, nahoře stejně velký jako uprostřed. S {{ui:inspector.surfaceTopFree}} na 0 dosáhne až úplně nahoru.
3. Klikněte na {{ui:inspector.surfaceApply}}. Velké těleso potřebuje několik sekund; mezitím můžete pracovat dál.

Karta si pamatuje naposledy vytvořenou texturu: další těleso začíná se stejným vzorem a všemi jeho nastaveními, takže jedno kliknutí na {{ui:inspector.surfaceApply}} mu dá stejnou texturu. Vybrané plochy, nakreslená oblast a pomocná tělesa patří k tělesu, na kterém vznikla, a nepřenášejí se. Platí to, dokud se editor nezavře nebo znovu nenačte; potom karta opět začíná s obvyklým nastavením.

Chcete-li si texturu ponechat natrvalo, třeba cihly, které vždy používáte pro budovy v měřítku 1:87, nastavte ji v kartě a klikněte pod ní na {{ui:inspector.saveDefaults}}. Každé těleso bez textury pak začne s tímto vzorem a všemi jeho nastaveními, i v novém návrhu a po novém načtení; zůstane uložena v tomto prohlížeči. Textura vytvořená mezitím má přednost, dokud se editor nezavře. {{ui:inspector.resetDefaults}} vrátí obvyklá nastavení.

Chcete-li tělesu, které už texturu má, dát texturu jiného tělesa, jako kopírovacím štětcem: vyberte těleso s požadovanou texturou, klikněte na {{ui:inspector.surfaceCopy}}, pak vyberte druhé těleso a klikněte na {{ui:inspector.surfacePaste}}. Jeho textura se hned vytvoří znovu se zkopírovaným vzorem a všemi nastaveními, na plochách nebo v oblasti jeho dosavadní textury; další skupiny textury na něm zůstanou. Těleso bez textury vkládat nemusí: začne se zkopírovanou texturou a {{ui:inspector.surfaceApply}} ji vytvoří. Zpět vloženou texturu vrátí.

Rychleji, bez karty: vyberte těleso, jehož texturu chcete, a stiskněte [[Alt+C]], pak vyberte jedno nebo více dalších těles a stiskněte [[Alt+V]]. Každé dostane zkopírovanou texturu: těleso s texturou si ponechá místo své, těleso bez ní ji dostane všude. Obojí je také v nabídce pravého tlačítka a ve vyhledávání příkazů, kde jim můžete přiřadit vlastní klávesy. Jedno zpět vrátí celé vložení. [[Alt+X]] z vybraných těles texturu zase odebere, stejně jako **Odebrat texturu** v kartě; je i v nabídce pravého tlačítka.

Má-li vzor dostat jen část ploch, třeba jen horní strana krabice, klikněte na {{ui:inspector.surfaceFacesPick}} a pak v pohledu na plochy: horní, spodní nebo boční. Plocha sahá až k ostrým hranám tělesa; u válce je plášť jedna plocha, horní a spodní strana jsou každá jedna. Vybrané plochy se rozsvítí, druhé kliknutí jednu opět odebere a {{ui:inspector.surfaceFacesClear}} dá vzoru opět celé těleso. Po skončení výběru {{ui:inspector.surfaceFacesShow}} ještě jednou rozsvítí vybrané plochy zobrazené skupiny vzoru na kontrolu, aniž je změní; to pomáhá, když je na jednom tělese víc vzorů. Vzor dostanou jen vybrané plochy; všechny ostatní zůstanou, jak byly, a ponechají si málo trojúhelníků. Na horní nebo spodní straně leží vzor naplocho; na kulaté horní straně vedou drážky, lano a pletení v kruzích kolem středu jako letokruhy stromu. {{ui:inspector.surfaceFaceTurn}} otočí vzor na horní a spodní straně: při 0° vedou řady podél přední hrany, při 90° podél boční. {{ui:inspector.surfaceCapStyle}} tam přepíná drážky, lano a pletení mezi řadami a kruhy; u hranatého tělesa kruhy sledují jeho obrys. {{ui:inspector.surfaceCapEdge}} určuje, co se děje na hraně mezi bokem a horní nebo spodní stranou se vzorem: {{ui:surfaceTexture.edgeSharp}} nechá obojí skončit u hrany. Při {{ui:surfaceTexture.edgeOver}} se vzor boku oblým ohybem přelije přes hranu a zabere celou horní stranu: řady lana, pletení a vodorovných drážek pokračují jako kruhy, svislé a šikmé drážky jako paprsky skoro do středu. {{ui:surfaceTexture.edgeFold}} dělá totéž jen jako okraj; uvnitř leží vlastní vzor horní strany podle {{ui:inspector.surfaceCapStyle}}. {{ui:surfaceTexture.edgeBead}} položí i u většiny ostatních vzorů, pokud obíhají kolem tělesa, podél hrany lem – šňůru, uzavírací řetízek nebo kulatý val. Plochu ukončuje i těsné zaoblení: u hrnku se zaoblenými okraji jsou vnější strana, zaoblení, okraj, vnitřek a dno samostatné plochy, takže klik na vnější stranu vezme jen ji. Široké zaoblení, zhruba čtvrtina tělesa nebo víc, k ploše patří, stejně jako koule je jedna plocha. U vybraných ploch se {{ui:inspector.surfaceOutside}} a {{ui:inspector.surfaceInside}} nepočítají. Vybrané plochy se rozsvítí modře; na modrém nebo tyrkysovém tělese, například na importu v jeho první barvě, se rozsvítí oranžově, aby byly dobře vidět.

Více vzorů na jednom tělese – cihly po stranách, vroubkování nahoře – jsou skupiny vzoru: {{ui:inspector.surfaceLayerAddShort}} vedle první přidá další a výběr ploch je pro ni hned zapnutý; klikněte na plochy, které má dostat. Každá další skupina vzoru jde jen na své vlastní plochy, první na všechny ostatní. Karty ukazují vždy jednu skupinu vzoru s jejím nastavením, {{ui:inspector.surfaceLayerRemove}} jednu odebere. Všechny skupiny vzoru se dělají společně na tělese pod texturou, takže změna nebo odebrání funguje jako u jednoho vzoru. Text jako skupina vzoru plochy nepotřebuje: jde tam, kde stojí.

Má-li vzor přijít jen na jedno místo plochy, třeba kulatá skvrna vroubkování na víku, klikněte na {{ui:inspector.surfaceRegionDraw}}, stiskněte tlačítko myši na ploše v pohledu a se stisknutým tlačítkem místo obkreslete. Vzor pak přijde jen dovnitř nakresleného obrysu a zbytek plochy zůstane hladký; stisknete-li vedle tělesa, pohled se otáčí jako obvykle. {{ui:inspector.surfaceRegionAgain}} oblast nakreslí znovu a {{ui:inspector.surfaceRegionClear}} ji odebere. Každá skupina vzoru může mít vlastní oblast, i na téže ploše.

V části {{ui:inspector.more}} určíte, kam vzor přijde: vnější a vnitřní stěny, jak daleko zůstanou spodek a vršek hladké (hladký spodek drží těleso rovně na podložce), část výšky a zda ostré hrany zůstanou hladké. Vedle všeho, co zůstává hladké, vzor plynule nabíhá; {{ui:inspector.surfaceFade}} určuje, na kolika milimetrech. Čím menší, tím blíž se vzor dostane k hraně; vystouplý vzor dobíhá až k ní. Na rovných stěnách hranatého tělesa, třeba krychle, místo toho končí v této vzdálenosti u rovného okraje: drážky a kosočtverce končí krátkou stěnou a zůstanou jen celé výstupky. Zaříznuté dokola do tělesa, třeba do knoflíku, končí drážky a vroubkování také u rovného okraje a vroubkování vypadá nahoře i dole stejně. {{ui:inspector.surfaceProfile}} určuje průřez drážky nebo spáry: špičatý a plochý vycházejí přesně, oblý v tolika krocích, kolik dovolí {{ui:inspector.surfaceDetail}}.

{{ui:inspector.surfaceEdgesGroup}} drží pohromadě a na očích, co se děje na hranách, bez {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} a {{ui:inspector.surfaceFade}}, a pod nimi {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} nechá kolem vzoru hladký rámeček této šířky u všeho, co zůstává hladké, jako obraz v rámu; potom se vzor postupně objeví. Na krabici s {{ui:surfaceTexture.allRound}} a hladkými ostrými hranami dostane každá strana vlastní rámeček. Krabice, která dostala texturu až po víku s pantem, si obojí ponechá, když víko později změníte: nástroj Víko ho změní na krabici pod texturou a texturu položí znovu se stejným nastavením.

Kromě vzorů {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} a {{ui:surfaceTexture.bumps}} jsou k dispozici další. {{ui:surfaceTexture.cells}} jsou nepravidelné buňky jako dlažební kostky nebo vyschlá hlína; jejich spáry se řežou čistě jako u plástve a jiné {{ui:inspector.surfaceSeed}} je rozmístí znovu. {{ui:surfaceTexture.hammered}} jsou kulaté, překrývající se důlky jako od úderů kladiva na ručně tepaném měděném hrnku, každý trochu jinak velký a hluboký; i ty jiné {{ui:inspector.surfaceSeed}} rozmístí znovu. {{ui:surfaceTexture.topographic}} kreslí vrstevnice mapy na zvlněné krajině, vystouplé a hustší tam, kde je terén prudký; pod položkou {{ui:inspector.surfaceCrackStyle}} staví {{ui:surfaceTexture.topoStyleTerraces}} místo toho samotný terén ve stupních a jiné {{ui:inspector.surfaceSeed}} dá jinou krajinu. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} a {{ui:surfaceTexture.weave}} napodobují pletená oka, navinuté lano a koš z kolíků a proutí; začínají vystouplé a oblé, ve velikosti svých předloh. {{ui:surfaceTexture.grain}} povrch jemně zdrsní jako po pískování; zrnitost leží v prostoru, bez švu a bez zkreslení. {{ui:surfaceTexture.wrinkle}} napodobuje jemné, klikaté valy, které krakelovací lak zanechává na víku ventilů nebo starém měřicím přístroji; leží v prostoru jako zrno, {{ui:inspector.surfaceCoverageWrinkle}} určuje, jak plné valy jsou, a jiné číslo v {{ui:inspector.surfaceSeed}} je zvrásní znovu. {{ui:surfaceTexture.image}} použije šedý obrázek jako výškovou mapu: jednu z předloh, jako dřevo, topografii nebo teraco, nebo vlastní pomocí {{ui:inspector.surfaceImageLoad}}. Čtyři z nich jsou kulaté: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} a {{ui:surfaceTexture.imageCircles}}, kulaté abstraktní tvary přes sebe; spirála a terč vyplní kruh uprostřed dlaždice, takže s {{ui:surfaceTexture.tilingOnce}} sedí jednou kolem místa, kam je umístíte. {{ui:surfaceTexture.imageTreeRings}} ukazuje konec uříznutého kmene, letokruhy kolem dřeně s několika prasklinami od sušení a kůru kolem dokola; i on sedí uprostřed dlaždice. Světlá místa dostanou plnou hloubku; {{ui:inspector.surfaceSpacingImage}} určuje, jak široká je dlaždice, a v části {{ui:inspector.surfaceImageTiling}} se dlaždice opakují, zrcadlí nebo posouvají. S volbou {{ui:surfaceTexture.tilingKaleidoscope}} se dlaždice zrcadlí a navíc přeloží přes úhlopříčku: z malého kousku obrázku vznikne ornament beze švu, jako v kaleidoskopu. Tmavá kresba na průhledném pozadí, třeba černé čáry v SVG, se počítá podle svých čar: ty dostanou plnou hloubku. Při volbě {{ui:surfaceTexture.tilingOnce}} se obrázek otiskne jen jednou, jako nálepka: {{ui:inspector.surfaceTextAround}} a {{ui:inspector.surfaceTextHeight}} určují jeho střed jako u textu, {{ui:inspector.surfaceImageWidth}} jeho šířku a plocha vedle něj zůstává hladká. Jsou-li vybrané plochy, dopadne vždy na ně, i když {{ui:inspector.surfaceTextAround}} a {{ui:inspector.surfaceTextHeight}} míří vedle. Kresba ve dvou tónech (SVG, PNG nebo JPEG) se při jednorázovém otisknutí vyřízne podél svých obrysů jako text, takže šikmé čáry a křivky vyjdou čistě a ne po schodech.

{{ui:surfaceTexture.tufted}} vypolstruje těleso jako pohovku s knoflíky, prošívanou kabelku nebo péřovou bundu. {{ui:inspector.surfaceTuftStyle}} určuje, jak polštářky leží, {{ui:inspector.surfaceTuftSeam}}, jak jsou sešité, a {{ui:inspector.surfaceTuftButton}}, jaký knoflík sedí tam, kde se švy potkávají, nebo žádný. Polštářky i knoflíky mají každé vlastní povrch, třeba kůži nebo len; v poli {{ui:inspector.surfaceTuftButtonSurface}} může být na každém knoflíku dokonce obrázek. Kolem kulatého tělesa jdou celé polštářky bez spoje; na krabici dostane každá strana vlastní pole s hladkým rámem podél hran. S volbami {{ui:inspector.surfacePatternPart}} a {{ui:inspector.surfaceTuftButtonPart}} se samostatnou částí pro druhou barvu stanou jen knoflíky. Na svislých stěnách se {{ui:inspector.surfaceDepth}} až asi do čtvrtiny hodnoty {{ui:inspector.surfaceSpacingTufted}} vytiskne bez podpěr. Na kouli, vejci nebo kopuli {{ui:surfaceTexture.even}} udrží polštářky až nahoru přibližně stejně velké.

{{ui:surfaceTexture.carbon}} položí na těleso uhlíkové vlákno v keprové vazbě: svislé a příčné pásky, nad sebou a pod sebou, od pásku k pásku posunuté o jeden, takže vznikne známá úhlopříčka. {{ui:inspector.surfaceCarbonWeave}} volí {{ui:surfaceTexture.carbonTwill22}}, pravidelnou tkaninu většiny karbonových dílů, nebo {{ui:surfaceTexture.carbonTwill21}} a {{ui:surfaceTexture.carbonTwill31}}, kde svislé pásky vypadají dlouhé a příčné krátké. {{ui:inspector.surfaceSpacingCarbon}} určuje, jak široké jsou svislé pásky; {{ui:inspector.surfaceCarbonCross}} udělá příčné širší nebo užší pro nestejnoměrnou tkaninu (0: stejně široké). Kolem tělesa se šířka pásků trochu zaokrouhlí, aby se tkanina uzavřela bez švu. Samotná vlákna jsou pro tisk příliš jemná: vidět jsou pásky s jejich kříženími.

{{ui:surfaceTexture.bricks}} položí na těleso cihlovou zeď se zapuštěnými spárami jako maltou. {{ui:inspector.surfaceBrickBond}} určuje, jak cihly leží: {{ui:surfaceTexture.bondRunning}} jako u většiny zdí, {{ui:surfaceTexture.bondStack}}, nebo s krátkými cihlami mezi dlouhými ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} a {{ui:inspector.surfaceBrickHeight}} se počítají od spáry ke spáře a trochu se zaokrouhlí, aby se vešly celé cihly: kolem hrnku, od hrany ke hraně strany krabičky a odspodu nahoru; {{ui:inspector.surfaceBrickJoint}} udává, jak široké jsou spáry. V části {{ui:inspector.more}} nechá {{ui:inspector.surfaceBrickVary}} každou cihlu ležet o něco hlouběji, jako ve staré zdi.

{{ui:surfaceTexture.squares}} a {{ui:surfaceTexture.triangles}} kladou na těleso stejně velké dlaždice v mřížce, vystouplé nebo vtlačené, se strmými, čistě řezanými stěnami; trojúhelníky stojí v řadách, střídavě špičkou nahoru a dolů. {{ui:inspector.surfaceSpacingSquares}} nebo {{ui:inspector.surfaceSpacingTriangles}} a {{ui:inspector.surfaceTileGap}} zůstanou přesně tak, jak je nastavíte – čtverce 3,2 mm s mezerou 3,2 mm jsou po osmi linkách trysky 0,4 mm a tisknou se čistě. Mřížka leží uprostřed každé plochy; kolem kulatého tělesa se mezera trochu zaokrouhlí, aby se dokola vešel celý počet. S volbou {{ui:inspector.surfaceTileFromBottom}} začíná první řada přímo u spodní hrany a sahá až do první vrstvy, kde ji drží límec (brim). Mají-li dlaždice dostat jen spodní polovinu dvou stran, vyberte obě plochy a nad horní polovinu postavte pomocné těleso s volbou {{ui:surfaceTexture.maskExclude}} v položce {{ui:inspector.surfaceMask}} (viz níže). V části {{ui:inspector.more}} z nich {{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} udělá pyramidy, {{ui:surfaceTexture.round}} a {{ui:surfaceTexture.dome}} polštářky.

Pro šachovnici – jako dekoraci nebo herní desku – nastavte u {{ui:surfaceTexture.squares}} {{ui:inspector.surfaceTileChecker}}: každý druhý čtverec, jako tmavá pole šachovnice, je o tolik méně hluboký nebo vysoký. Při 100 % vystupuje jen každý druhý čtverec; s {{ui:inspector.surfacePatternPart}} vzniknou tyto čtverce jako samostatný díl a deska se vytiskne dvoubarevně. Kolem kulatého tělesa se vejde sudý počet, takže se deska vzadu uzavře.

Se zapnutými volbami {{ui:surfaceTexture.bricks}} a {{ui:inspector.surfacePatternPart}} udělá {{ui:inspector.surfaceBrickLoose}} z každé cihly samostatné těleso. Těleso zůstane, jak bylo, a mezi cihlami je vidět jako spára. Otevřete seskupení a jednotlivé cihly posouvejte, barvěte, zaoblujte nebo mažte; zůstávají přesné, i v souboru STEP. {{ui:inspector.surfaceBrickSizes}} dá cihlám a vrstvám různé rozměry, jako hrubým kamenným blokům. Volné cihly leží jen na rovných plochách, nejvýše 1500. Pokud byly některé upraveny ručně, editor se zeptá, než je všechny položí znovu.

![Stěna s oknem a volnými cihlami: několik jich v rohu chybí, jedna vystupuje, dvě mají jinou barvu.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} položí přes volné cihly vrstvu staré omítky, opadané v nepravidelných místech, kde jsou vidět cihly. {{ui:inspector.surfaceBrickPlasterHole}} určuje velikost těchto míst a {{ui:inspector.surfaceBrickPlasterDepth}}, o kolik omítka přesahuje cihly. Omítka je samostatný díl a lze ji vytisknout v jiné barvě.

{{ui:surfaceTexture.timber}} a {{ui:surfaceTexture.stones}} jsou udělané pro modelářství, třeba pro domy na modelové železnici nebo pro dioráma. {{ui:surfaceTexture.timber}} vysune trámy ze zdi a omítka mezi nimi leží níž: sloupky ve vzdálenosti {{ui:inspector.surfaceSpacingTimber}}, práh a vaznice v každém patře s výškou {{ui:inspector.surfaceTimberHeight}} a {{ui:inspector.surfaceTimberRails}} napříč. {{ui:inspector.surfaceTimberBracing}} určuje, kolik dřeva je v polích: {{ui:surfaceTexture.timberBraces}} se od obou konců sklánějí ke středu, {{ui:surfaceTexture.timberCross}} sedí pod nejnižším paždíkem, {{ui:surfaceTexture.timberKnee}} v horních rozích a {{ui:surfaceTexture.timberMixed}} dá na konce vzpěry a mezi ně kříže a pásky, jako na mnoha starých domech. {{ui:inspector.surfaceTimberBeam}} a {{ui:inspector.surfaceDepthTimber}} dělají trámy široké a vysoké, {{ui:inspector.surfaceTimberGrain}} jim dá kresbu: 0 % žádnou, pod 50 % více jemnějších linek, nad 50 % dvě široké a hluboké rýhy – od hoblovaného dřeva po hrubá prkna. Stejně jako u cihel se pole a patra trochu zaokrouhlí, aby se vešla celá, od spodní hrany nahoru. {{ui:surfaceTexture.stones}} položí starou zeď z kamenů různé velikosti v hrubých řadách, spáry níž a každý kámen trochu vypouklý, každý po svém. {{ui:inspector.surfaceStoneRound}} sahá od lomového kamene s ostrými hranami (0 %) po oblé polní kameny (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} a {{ui:inspector.surfaceSeed}} říkají, jak moc se kameny liší, jak široké jsou spáry a jak kameny leží. Oba vzory jsou jen tvar v jedné barvě, takže {{ui:inspector.surfacePatternPart}} může z trámů nebo kamenů udělat samostatný díl ve druhé barvě. Na mírně zakřivené zdi s {{ui:surfaceTexture.allRound}} se cihly, hrázděné zdivo, kameny, čtverce a trojúhelníky čistě řežou podél spár i na plochách nakloněných až o 45°; vzor se tam bere přímo zepředu, takže cihly vyjdou o něco delší.

{{ui:surfaceTexture.siding}} obloží stěnu prkny, také pro modely budov. Pod {{ui:inspector.surfaceSidingBoards}} leží prkna nad sebou ({{ui:surfaceTexture.sidingLevel}}) nebo stojí vedle sebe ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} udává, jak je prkno široké. {{ui:inspector.surfaceSidingLap}} nechá prkna šikmo vystupovat přes sebe: při 100 % vede každé prkno od stěny až do plné hloubky, jako u překládaného obkladu, a při 0 % leží prkna naplocho jen se spárou mezi sebou, širokou podle {{ui:inspector.surfaceSidingGap}}. Vodorovná prkna začínají u spodní hrany, takže na ní stojí celé prkno.

{{ui:surfaceTexture.roof}} pokryje střechu pro modely. V {{ui:inspector.surfaceRoofType}} zvolte {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} nebo {{ui:surfaceTexture.roofMetal}}. Kusy se kladou v řadách od nejnižší hrany, okapu, nahoru po sklonu každé plochy, takže na obou stranách sedlové střechy jsou silné spodní hrany dole. {{ui:inspector.surfaceSpacingRoof}} je to, co kus ukazuje ze sebe; {{ui:inspector.surfaceRoofWidth}} na 0 vezme vlastní šířku krytiny a {{ui:inspector.surfaceRoofGap}} je štěrbina mezi dvěma kusy. Hloubka udává, jak daleko kus vystupuje u spodní hrany. Plechová střecha má místo toho vyvýšené drážky v rozteči {{ui:inspector.surfaceSpacingRoof}}, nebo {{ui:inspector.surfaceRoofWidth}}, je-li zadaná. Téměř vodorovné plochy zůstanou hladké; kolem kuželové střechy věže vyjde celý počet kusů. Když je zapnuto {{ui:inspector.surfaceRoofPerCourse}}, {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}} a {{ui:surfaceTexture.roofBeaver}} si na takovém kuželi drží šířku: každá řada má tolik kusů, kolik se do ní vejde, a špička zůstane hladká. Stejně je to na oválném kuželi; kupole a prohnutá střecha mají v každé řadě stejný počet kusů.

{{ui:archPart.scale}} převede vzory {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} a {{ui:surfaceTexture.roof}} do modelového měřítka, například H0 (1:87), aby seděly k oknům a dveřím ve stejném měřítku: každý rozměr se nastaví podle skutečné předlohy, cihla má v H0 délku 2,6 mm. Cihla se spárou se počítá jako 225 × 75 mm. Každý rozměr níže můžete dál měnit; vaše změna zůstane, dokud nezvolíte jiné měřítko, vzor nebo krytinu. Spáry a hloubky se nikdy nenastaví jemněji než 0,2 mm, protože by na výtisku nebyly vidět. {{ui:archPart.scaleOwn}} přijme každé měřítko od 1:10 do 1:500.

Vzor {{ui:surfaceTexture.cracks}} nechá po povrchu růst praskliny jako u kintsugi, se zlomy, větvemi a šířkou, která se ke konci zužuje. {{ui:inspector.surfaceCrackStart}} říká, kde začínají: u horního okraje vázy nebo hrnku, u dna, od okraje ke středu talíře nebo kdekoli; v nabídce {{ui:inspector.surfaceCrackStyle}} se z nich stanou blesky. Volba {{ui:inspector.surfaceCrackGold}} vyplní zářez samostatným dílem ve zlaté, pro druhý filament; jde s ním, když povrch změníte nebo odstraníte. Pod {{ui:inspector.more}} nastavíte větvení, klikatost a vyštípnutí na okraji a jiná {{ui:inspector.surfaceCrackSeed}} vylosuje praskliny znovu.

{{ui:surfaceTexture.bark}} položí kolem kmene kůru stromu: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} nebo {{ui:surfaceTexture.barkBeech}}, každou ve vlastní velikosti a hloubce. {{ui:surfaceTexture.wood}} udělá z tělesa kus dřeva: v {{ui:inspector.surfaceWoodType}} zvolíte dub, jasan, buk, borovici nebo ořech, v {{ui:inspector.surfaceWoodCut}} kmen bez kůry nebo prkno, v tangenciálním řezu s oblouky nebo v radiálním s rovnými čarami. {{ui:inspector.surfaceRingWidth}} dělá kresbu jemnou nebo hrubou. S volbou {{ui:inspector.surfaceEndRings}} ukazují konce kmene letokruhy, které odpovídají kresbě na bocích: letokruhy procházejí celým tělesem jako ve skutečném kusu dřeva. V části {{ui:inspector.more}} přidáte {{ui:inspector.surfaceWoodKnots}} a letokruhy se kolem nich ohýbají.

Vzorem {{ui:surfaceTexture.text}} nalepíte na těleso text jako přitlačený štítek: povrch se kolem místa rozvine, takže písmena si zachovají velikost na břiše vázy, na šikmé stěně i přes hranu krabičky. Kam přijde, určuje {{ui:inspector.surfaceTextAround}} (0° je vpředu, 90° vpravo) a {{ui:inspector.surfaceTextHeight}} podél osy; leží-li osa na X nebo Y, je 0° nahoře – tak se text dostane na plochou desku. Volbou {{ui:inspector.surfaceDirection}} se vyryje, nebo vystoupí. Přes skutečný roh se trhá jako samolepka; stavová zpráva to pak oznámí. {{ui:prop.textVertical}} i zde skládá písmena pod sebe. Jsou-li vybrané plochy, text vždy dopadne na ně, i když {{ui:inspector.surfaceTextAround}} a {{ui:inspector.surfaceTextHeight}} míří vedle.

Má-li část tělesa zůstat hladká nebo dostat vzor jen část, použijte pomocné těleso: umístěte tam kvádr, válec nebo kouli, vyberte je a v položce {{ui:inspector.surfaceMask}} zvolte {{ui:surfaceTexture.maskExclude}} nebo {{ui:surfaceTexture.maskOnly}}. Stane se průhledným a uplatní se, když druhé těleso dostane texturu, i když je skryté. Před tiskem je skryjte nebo smažte. Maskou mohou být i jiná pevná tělesa, ale ne importovaný model, seskupení, těleso s vlastní texturou ani těleso s více než 20 000 trojúhelníky. Funguje i trubka nebo kroužek: jejich otvor do masky nepatří, takže trubka přes dutý válec dá vzor jen vnější stěně a vnitřek i tloušťka stěny zůstanou, jak jsou.

Výsledek je síť jako importovaný model a ponechává si těleso, na kterém vznikl. Když ho později vyberete, i po uložení, karta ukáže nastavení, se kterým vznikl: změňte je a klikněte na {{ui:inspector.surfaceChange}}; textura se znovu spočítá na tomto tělese, tam a v takové velikosti, jak teď stojí těleso s texturou. {{ui:inspector.surfaceRemove}} vrátí hladké těleso. Maskovací tělesa se při změně uplatní znovu: pokud chcete texturu později ještě měnit, raději je skryjte, než abyste je smazali. Zpět vrátí každý z těchto kroků také. Po {{ui:inspector.surfaceChange}} zůstane karta u skupiny vzoru, na které pracujete, a tlačítko zůstává vidět dole v panelu, i když nastavením posouváte. Na bílém tělese je vzor špatně vidět: {{ui:inspector.surfaceLook}} zobrazí těleso v jednolité šedé. Mění se jen pohled: těleso, jeho barva a export zůstávají, jak jsou.
Těleso s texturou si ponechává sklon a zúžení tělesa pod ní: karty {{ui:inspector.slope}} a {{ui:inspector.narrow}} je ukazují šedě. Chcete-li je změnit, klikněte na {{ui:inspector.surfaceRemove}}, změňte je a texturu nasaďte znovu.

Pro tisk ve dvou barvách zapněte {{ui:inspector.surfacePatternPart}}, u jakéhokoli vzoru: vzor se stane samostatným dílem a {{ui:inspector.surfacePatternColor}} mu dá barvu – nejprve takovou, která se od tělesa odliší, příště tu, kterou jste zvolili naposledy. Ven je díl to, co vystupuje, a těleso zůstane, jak bylo; dovnitř dostane těleso vzor vyřezaný a díl vyplní prohlubeň až k povrchu, jako zlato v prasklinách. Oba jsou spolu v seskupení: pohybují se společně, každý si drží svou barvu a soubor 3MF je obsahuje jako dva díly pro slicer. Texturu měňte nebo odebírejte jako dosud; díl vzoru jde s ní. U více vrstev musí všechny jít stejným směrem, ven nebo dovnitř; vzor do obou směrů zůstane jedním celkem s tělesem.

## Malování více barvami

Pro tisk více barvami obarví {{ui:paint.title}} části tělesa přímo v návrhu: plochu, kulatou stěnu, vnitřek otvoru, kulatou skvrnu nebo oblast, kterou obtáhnete. Funguje to jako malovací nástroje sliceru, jen barva zůstane uložená v návrhu. Vyberte jedno těleso a klikněte ve skupině {{ui:editor.section.surface}} na {{ui:paint.title}}, vedle {{ui:inspector.surfaceTexture}}. Panel nabízí barvy vašeho návrhu a {{ui:paint.customColor}} namíchá vlastní. Pod nadpisem {{ui:paint.basicColors}} jsou barvy z karty barev tvarů. Pak malujte v pohledu jedním ze šesti nástrojů:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: kliknutí vyplní plochu až k jejím ostrým hranám, jako kyblík barvy v kreslicím programu: horní stranu kvádru, stěnu válce, dno kapsy nebo vnitřek otvoru, vždy jedním kliknutím. {{ui:paint.angle}} říká, jak ostrá musí hrana být, aby výplň zastavila; při 90° přejde přes hrany kvádru. Ještě před kliknutím se pod ukazatelem rozsvítí plocha, kterou by vyplnilo; [[Ctrl]] a kolečko myši při tom úhel zvětšují nebo zmenšují. Podržte tlačítko a táhněte a vyplní se každá oblast, přes kterou přejedete, i z jednoho vybraného tělesa na druhé: nejdřív nastavte úhel, pak přejeďte celou řadu ploch. Oblasti svítí, dokud tlačítko nepustíte; dohromady jsou jedním krokem pro Zpět a [[Esc]] před puštěním nenamaluje nic.
- {{ui:paint.mode.circle}}: kliknutí položí na povrch kulatou skvrnu nastaveného průměru ({{ui:paint.diameter}}), se středem tam, kam kliknete, i na zakřivený povrch. Zastaví se na ostrých hranách tělesa a nikdy neprojde na zadní stranu stěny.
- {{ui:paint.mode.brush}}: podržte tlačítko myši nebo pero na tělese a malujte čáru širokou {{ui:paint.diameter}}. Sleduje povrch přes oblouky a hrany a nikdy neprojde na zadní stranu stěny. S perem nebo grafickým tabletem zajistí {{ui:paint.pressure}}, že lehký dotek maluje tenčeji, až na pětinu průměru: dobré na oči, zuby a jemné čáry. [[Ctrl]] s kolečkem myši nebo klávesy [ a ] štětec nebo kruh zvětší či zmenší; průsvitná koule na tělese ukazuje, kde maluje. S volbou {{ui:paint.ball}} malují kruh i štětec vše uvnitř koule, i kolem hran a v prohlubních, jako koule ve slicerech.
- {{ui:paint.mode.height}}: kliknutí namaluje pás vysoký {{ui:paint.band}} kolem celého tělesa v této výšce, jako čelenku; průhledný prstenec ukazuje, kudy vede. Čísla u ukazatele říkají, odkud kam sahá, počítáno od nejnižšího bodu tělesa. Pro přesné umístění zadejte výšku jeho spodního okraje do pole {{ui:paint.bandFrom}} a klikněte na {{ui:paint.bandPaint}}.
- {{ui:paint.mode.lasso}}: podržte tlačítko myši a obtáhněte oblast. Obarví se to, co uvnitř tvaru vidíte; zadní strana tělesa za ním ne.
- {{ui:paint.mode.magnet}}: klikejte zhruba podél hrany a čára ji najde: místo, kde se povrch láme, obrys tělesa proti tomu, co je za ním, nebo okraj už namalované barvy. Klikněte na první bod, dvakrát klikněte nebo stiskněte [[Enter]] pro uzavření; [[Backspace]] vezme poslední bod zpět, [[Esc]] čáru zahodí. Co uvnitř vidíte, se namaluje, jako u lasa: chcete-li vyplnit oko obtažené štětcem, klikněte jednou podél jeho okraje. Vnímá i jemná vyklenutí modelovaného povrchu, třeba okraj očnice. {{ui:paint.smooth}} čáru před položením vyrovná, i u lasa; rohy zůstanou, kde jsou.

![Kvádr obarvený třemi z nástrojů: horní strana vyplněná žlutě, vpředu bílý kruh a na boku zelená hvězda obtažená lasem; vedle panel Malování.](shot:paint)

Najednou lze pomalovat i více těles, třeba zeď z kostek: vyberte je všechna a otevřete {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} a {{ui:paint.mode.height}} pak malují na každé vybrané těleso, na které dosáhnou, {{ui:paint.mode.fill}} a {{ui:paint.mode.circle}} na to, na které kliknete. Každé těleso zůstává samostatné a jeden tah přes všechna je jediný krok pro Zpět. Laso tažené přes více těles vynechá, co zakrývá jiné těleso: tělesa stojící vzadu a plochy, kterými se dvě kostky dotýkají.

{{ui:paint.eraser}} barvu stejnými nástroji zase sejme, {{ui:paint.clear}} všechnu najednou. Každý tah je samostatný krok, takže [[Ctrl]]+[[Z]] vezme poslední zpět. Mezi tahy otáčí pohledem jako vždy pravé tlačítko myši; {{ui:paint.done}} nebo [[Esc]] panel zavře. {{ui:paint.gaps}} uklidí: plochy jedné barvy menší než {{ui:paint.gapArea}} převezmou barvu okolí, takže zbloudilé skvrnky zmizí a tiskárna méně často mění barvu.

{{ui:paint.pick}} převezme barvu z libovolného tělesa v pohledu: klikněte na místo, které ji ukazuje, a malujete dál touto barvou. {{ui:paint.replace}} změní jednu barvu v jinou všude, kde je na malovaných tělesech vidět, i jejich vlastní: vyberte barvu, která má zmizet, a pak klikněte na tlačítko pod ní. Pro Zpět je to jeden krok.

{{ui:paint.mode.smooth}} uklidí okraje barev. Barva, která sleduje trojúhelníky sítě, jako u 3MF natřeného ve sliceru, a čára nakreslená třesoucí se rukou mají okraje, které vedou ve schůdcích a vlnách. Tento nástroj z nich udělá hladké čáry; povrch tělesa zůstane přesně takový, jaký je. Přejeďte přes okraj, abyste ho tam vyhladili, nebo stiskněte {{ui:paint.smoothAll}} pro všechny okraje najednou; předtím čáry v pohledu ukazují, kudy by okraje vedly. {{ui:paint.smoothStrength}} říká, jak dlouhý smí schůdek nebo vlna být, aby zmizely; delší tvary zůstanou. {{ui:paint.smoothAngle}} ponechá, co má být ostré: roh okraje, který se láme o tento úhel nebo víc, zůstane rohem, jako u čtverce nebo hvězdy, a okraj podél takto ostré hrany tělesa zůstane na hraně. Malá skvrna nebo tenká čára si zachová velikost, a kde se potkávají tři barvy, potkávají se dál, bez mezery mezi nimi. Každé vyhlazení je jeden krok pro Zpět. U velmi velké sítě přidá jeden průchod jen omezený počet trojúhelníků; stavový řádek oznámí, když se u toho zastavil, a další vyhlazení pokračuje.

{{ui:paint.mirror}} maluje s každým tahem i na druhou stranu tělesa: {{ui:paint.mirror.x}}, {{ui:paint.mirror.y}} nebo {{ui:paint.mirror.z}}, jedno z nich nebo několik najednou. Dvě oči, dvě uši nebo čtyři tlapky tak namalujete naráz. Průhledné roviny procházející středem tělesa ukazují, kde zrcadlo stojí, a druhá koule ukazuje, kam štětec maluje na druhé straně. Zrcadlo patří k tělesu a otáčí se s ním. U tělesa, které není na obou stranách stejné, dopadne výplň, kruh nebo čára štětce na nejbližší povrch obrácený zrcadlovým směrem; kde druhá strana žádný v dosahu nemá, nic se tam nenamaluje. Laso namaluje, co je z druhé strany vidět uvnitř jeho zrcadleného obrysu, a pás vede ve zrcadlené výšce. Tah a jeho zrcadlové obrazy jsou jeden krok pro Zpět. Zrcadlí se i guma a štětec nástroje {{ui:paint.mode.smooth}}.

Okraje kruhu nebo lasa se vyříznou do sítě tělesa: kruh na stěně kvádru je kulatý, ne pár trojúhelníků, a těleso zůstane uzavřené. Barva patří k tělesu: posouvá se a otáčí s ním, natáhne se s ním, když změníte jeho velikost, a tah, který po změně už nic nenajde, se vynechá. Export do 3MF zapíše barvu jako obarvené plochy, které OrcaSlicer, Bambu Studio a PrusaSlicer tisknou svými filamenty (viz [Soubory a ukládání](chapter:files-and-saving)); OBJ barvy také zachová, STL zůstane jednobarevné. Naopak 3MF natřený v jednom z těchto slicerů přinese své natřené plochy jako malování na tělese a můžete ho měnit jako vlastní.

Skupina vyříznutá do jednoho tělesa, třeba kvádr s otvory, se maluje jako jedno těleso: obarvěte ji až po vyříznutí otvorů a barva zůstane, i když skupinu otevřete a změníte. Části seskupení se malují jednotlivě. Obarvené těleso, které sloučíte s jinými nebo do něj vyříznete otvor, si barvy ponechá: skupina začíná se zapnutým přepínačem {{ui:inspector.multicolor}}. Když je {{ui:inspector.multicolor}} vypnutý, zobrazí se skupina v jedné barvě. Skupina se zapnutým přepínačem {{ui:inspector.multicolor}} si barvy ponechá, když jí zaoblíte nebo zkosíte hrany, vytvoříte v ní dutinu se stěnami dovnitř, smažete plochy, zjednodušíte ji nebo rozdělíte; po použití {{ui:editor.tool.offset}} nebo {{ui:inspector.surfaceTexture}} či po vytvoření dutiny se stěnami ven mohou zmizet a stavový řádek to pak oznámí. Importovaná síť, která není uzavřená, se maluje po vlastních trojúhelnících.

## Váza

{{ui:shape.vase}} je samostatné těleso pro vázy, květináče a stínidla. Její rozměry jsou pod {{ui:inspector.properties}}, tvar na kartě {{ui:inspector.vaseForm}} a vzor na kartě {{ui:inspector.vasePattern}}; vše lze kdykoli změnit, i po uložení:

![Váza se svým nastavením: nejprve průměr a výška, pod nimi tvar a vzor na vlastních kartách.](shot:vase)

- {{ui:prop.vaseProfile}}: láhev, baňatá, mísa s hrdlem, sud, válec nebo trychtýř. Výška a největší průměr jsou rozměry samotného tvaru: táhněte za úchyty nebo zadejte {{ui:prop.vaseDiameter}} a {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: kruh, mnohoúhelník se zaoblenými rohy nebo vlna (měkká, špičatá, oblouky nebo lamely). {{ui:prop.vaseTwist}} ho po výšce stáčí, {{ui:prop.vaseSway}} ho nechá kývat sem a tam.
- {{ui:prop.vaseVaseMode}}: zapnutý znamená, že váza je plné těleso pro vázový režim sliceru (také spiralizace): slicer tiskne jednu stěnu ve spirále a vynechá horní plochu i výplň. {{ui:prop.vasePrintView}} ji ukazuje tak, jak se vytiskne, jako tenkou nádobu otevřenou nahoře; vypnutý ukazuje plné těleso. S vypnutým {{ui:prop.vaseVaseMode}} dostane váza skutečnou stěnu a dno pro běžný tisk. S {{ui:prop.vaseBottom}} na 0 mm nemá dutá váza dno: trubka otevřená na obou koncích, pro ozvučnice, náustky a trubky. {{ui:prop.vaseRimEdge}} a {{ui:prop.vaseBaseEdge}} zaoblí nebo zkosí horní okraj a vnější hranu dna, každá má vlastní {{ui:lid.topEdgeSize}}. U duté vázy se okraj tvaruje zvenku i zevnitř, z každé strany nejvýše o polovinu stěny, což dá zcela kulatý okraj; vzor na stěně a textura povrchu zůstávají, jak jsou.

{{ui:prop.vaseSection2}} nechá průřez po výšce plynule přejít ve druhý, například z kruhu dole do šestiúhelníku nahoře.

Nová váza je hladká. Karta {{ui:inspector.vasePattern}} ukazuje každý vzor jako dlaždici s jeho obrázkem, spočítaným tak, jak ho dostane váza. Vedle drážek, pruhů, Voronoiových spár a ploch jsou tu vystouplé reliéfy jako {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} nebo {{ui:vase.effectHexagons}}, vzory spočítané ze vzorců jako {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} nebo {{ui:vase.effectHammered}} a {{ui:vase.effectLeaves}} s vlastní řadou tvarů listů; s {{ui:vase.leafOwn}} si polovinu listu nakreslíte sami. {{ui:vase.effectPicture}} položí na vázu jako reliéf vlastní obrázek nebo napsaný {{ui:prop.vasePatternText}}: světlá místa vystupují, tmavá leží hlouběji, všude, jako pás kolem vázy nebo jednou. Reliéf leží na vlastním tvaru vázy a podklad mezi ním je zapuštěný o {{ui:prop.vaseReliefDepth}}, takže nic nepřesahuje obrys; {{ui:prop.vasePatternCount}} říká, kolikrát vzor obejde vázu, {{ui:prop.vaseZoneFrom}} a {{ui:prop.vaseZoneTo}}, kde začíná a končí. Kde se váza zužuje, vzor se s ní zmenšuje; {{ui:prop.vaseLeafFixed}} ho drží stejně velký a kolem hrdla jich dá méně. Pod {{ui:inspector.more}} jsou jemnější nastavení a {{ui:prop.vasePrintFriendly}}, zapnuté od začátku: každá spodní hrana reliéfu pak stoupá nejvýš pod 45°, takže se váza tiskne bez podpěr. Sahá-li vzor do hrdla, kde sedí víko, karta nabídne nechat hrdlo hladké. Zatímco táhnete posuvníkem, zobrazení ukazuje vázu hrubě a po puštění ji sestaví celou.

Tlačítko {{ui:inspector.vaseDraw}} nahoře v nastavení vázy otevře vlastní velké okno nad pracovní plochou: v něm si vázu nakreslíte sami, ve skutečných milimetrech. Posunete ho za titulní lištu a za roh ho zvětšíte; váza v zobrazení sleduje každou změnu. {{ui:vaseDraw.tabProfile}} ji ukazuje ze strany: táhněte body, nejvyšší určuje výšku, nejširší průměr; {{ui:vaseDraw.handle}} dává bodu úhel, {{ui:vaseDraw.corner}} zlom. {{ui:vaseDraw.tabSection}} ukazuje průřez shora a {{ui:prop.vaseDrawSymmetry}} nakreslené zrcadlí nebo opakuje. Kruh nebo mnohoúhelník z nastavení tam má hned body k tažení a {{ui:vaseDraw.groupShapes}} vedle kresby nabízejí jako začátek hvězdu, ozubené kolo, srdce a další; i jejich body lze táhnout. {{ui:vaseDraw.tabTwist}} kreslí zkroucení jako křivku po výšce. Soubor SVG z kreslicího programu se stane průřezem nebo tvarem těla, síť vzorové vázy (STL, 3MF, OBJ) tvarem těla. Fotografii vázy lze podložit a obkreslit, nebo {{ui:vaseDraw.takeOutline}} převezme její obrys. {{ui:vaseDraw.trace}} dělá totéž s nastavením: {{ui:vaseDraw.traceThreshold}} určuje, jak zřetelně se předmět musí odlišovat od pozadí, k tomu {{ui:vaseDraw.tracePoints}} (3 až 40) a {{ui:vaseDraw.traceCorners}}; nový tvar těla se nejdřív ukáže červeně přes fotografii a tlačítkem {{ui:vaseDraw.traceApply}} se stane tvarem vázy. Stojí-li váza před neklidným pozadím (police, pokoj), hledání ji nenajde; pak ji chytí **{{ui:vaseDraw.traceLasso}}**: klikejte zhruba kolem vázy, mezi dvěma kliky čára sama sleduje hranu a klik na první bod, dvojklik nebo [[Enter]] ji uzavře. Tvar těla pak vychází z lasa; {{ui:vaseDraw.traceLassoOff}} nechá znovu hledat. Jedno tažení myší je jeden krok zpět; dokud táhnete, zobrazení ukazuje vázu zhruba. Tvar těla se kreslí vlevo od osy, jako ve skice, kterou rotujete; pravá strana je jeho zrcadlový obraz. Až budete hotovi, zavřete okno tlačítkem **{{ui:inspector.vaseDrawDone}}** dole: všechno nakreslené už na váze je.

![Okno pro kreslení vázy: obrys s body na milimetrovém papíru a vedle něj pole pro vybraný bod.](shot:vase-drawing)

Čára se upravuje jako ve skice. Podržte [[Alt]] (na Macu [[Option]]) a táhněte za ni kdekoli, abyste ji ohnuli; body zůstanou na místě. [[Alt]] a kliknutí na bod přepíná mezi {{ui:vaseDraw.corner}} a {{ui:vaseDraw.round}} a [[Alt]] při uchopení úchytu ho rozdělí, takže se pohne jen tato strana. Dvojklik na čáru přidá bod. Když je zapnuto {{ui:sketch.refine}}, jedno kliknutí na čáru přidá bod a kliknutí na bod ho odebere, jeden po druhém, dokud nestisknete [[Esc]]. Tlačítka pro zobrazení jsou vlevo nahoře jako ve skice a {{ui:inspector.snapGrid}} vpravo dole určuje krok, na který se body přichytávají. V části {{ui:vaseDraw.groupPhoto}} nastavíte posuvníky, jak vysoký a široký je předmět na fotografii ve skutečnosti.

Nahoře na kartě {{ui:inspector.vaseForm}} říká {{ui:vase.purpose}}, k čemu těleso slouží: {{ui:shape.vase}} nebo {{ui:vase.purposePot}} (pro květináč má knihovna také vlastní dlaždici). Květináč dostane vlastní tvary ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), skutečnou stěnu, odtokové otvory a podmisku a kartu {{ui:vase.purposePot}} se vším, co k němu patří. Přepínač {{ui:prop.vaseDrainHoles}} tyto otvory zapíná a vypíná; řádky pod ním určují jejich počet a šířku. {{ui:prop.vaseDrainCenter}} dá doprostřed otvor s vlastním průměrem; {{ui:prop.vaseDrainAround}} stojí na nastavitelné {{ui:prop.vaseDrainRing}} (při 0 se řídí dnem) a začínají na {{ui:prop.vaseDrainStartAngle}}. Otvory, které se nevejdou, odpadnou a kontrola řekne proč. Důvod se ukáže i přímo pod poli otvorů. {{ui:prop.vaseSaucer}} nabízí misku, ve které květináč stojí, jako {{ui:vase.saucerFormPlate}} nebo {{ui:vase.saucerFormHug}}, rovnou nebo se {{ui:prop.vaseSaucerRise}}, který obepne půl květináče; {{ui:vase.saucerDocked}} je miska, která lícuje pod květináčem a pokračuje jeho obrysem dolů, držená čepy nebo magnety. {{ui:prop.vaseInnerPot}} přidá květináč s otvory ve dně, který se při zalévání vyndá; drží odstup od vnitřní stěny i tam, kde má květináč lamely nebo oblouky. {{ui:prop.vaseWallMount}} dá květináči plochá záda s lištou a připraví držák, který se přišroubuje na zeď; květináč se zasune shora a zakryje šrouby. {{ui:vase.partsAssemble}} sestaví podmisku, vnitřní květináč, víko nebo držák kolem květináče, aby bylo vidět, jak do sebe zapadají, a prověří je navzájem: karta jmenuje každou dvojici, která do sebe zasahuje, nebo řekne {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} je znovu rozloží k tisku.

Třetí volba pod {{ui:vase.purpose}} je {{ui:prop.vaseLamp}} (i pro něj má knihovna vlastní dlaždici). Dostane tvary stínidel, které se tisknou bez podpěr ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), tenkou stěnu a nosič pro objímku: s {{ui:prop.vaseLampSpokes}} se deska kolem objímky změní v prstenec na vzpěrách, takže projde světlo i teplý vzduch. {{ui:vase.lampOnBase}} postaví stínidlo bez dna na vlastní podstavec s LED diskem nebo závitovou objímkou ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); kabel vychází vzadu z nohy. {{ui:vase.lampWall}} vytvoří nástěnné svítidlo: přední polovinu stínidla s plochými zády a zadní desku s otvory pro šrouby jako samostatný díl. {{ui:prop.vaseLampBulb}} porovná běžnou žárovku (nebo vlastní rozměry) se stínidlem: kontrola tisku řekne, zda se vejde a jak blízko se dostane ke stěně. Ve vázovém režimu sliceru stojí stínidlo na podstavci nebo nad LED diskem a tiskne se bez spodních vrstev.

{{ui:vase.profileShadeEnds}} ponechá střed stínidla rovný a zúží jen jeho konce. {{ui:prop.vaseEndTop}} a {{ui:prop.vaseEndBottom}} určují, jak daleko od každého konce to začne, {{ui:prop.vaseEndTopWidth}} a {{ui:prop.vaseEndBottomWidth}}, jak úzký konec bude, a {{ui:prop.vaseEndForm}}, zda se stěna ohýbá dovnitř, nebo běží šikmo. Nahoře a dole se rozumí tak, jak stínidlo stojí v pohledu. Čím dál jde konec dovnitř na malé výšce, tím víc převisá; kontrola tisku řekne, kdy potřebuje podpěry.

Karta {{ui:shade.card}} vloží fotografie do stěny stínidla: stěna se podle nich ztenčuje a zesiluje, takže se objeví, když lampa svítí, na kuželu, zvonu, kopuli i bubnu stejně jako na stínidle s rovnými stranami. Stačí {{ui:shade.start}}. {{ui:shade.addPhoto}} přijme až osm různých fotografií; je-li v poli {{ui:shade.count}} víc míst, střídají se. S volbou {{ui:shade.layout.frames}} mají obrázky stejnou velikost a kolem sebe hladkou stěnu a {{ui:shade.fit}} je zvětší, jak jen stínidlo dovolí. S volbou {{ui:shade.layout.around}} se dělí o celé stínidlo, s hladkým pruhem mezi sebou. Obrázky se měří podél stěny, takže obličeje nejsou nikdy smáčknuté, ať je stínidlo jakkoli šikmé. Reliéf je uvnitř, proto stínidlo vypadá hladce, dokud se lampa nerozsvítí; pod {{ui:lithophane.relief}} ho můžete dát ven. Vzor stínidla u fotografií končí. Závěsné stínidlo se tiskne obráceně, takže jeho fotografie jsou v pohledu vzhůru nohama. Stínidlo s fotografiemi netiskněte v režimu vázy, protože jeho stěna není všude stejně silná.

Karta {{ui:inspector.vaseFloor}} obsahuje, co těleso potřebuje kromě tvaru. U duté vázy: odtokové otvory se spádem k nim, dutou patku, prolamovanou stěnu ({{ui:prop.vaseCutout}}: Voronoi, plástev, kosočtverce nebo kruhy, pro lucerny a košíky) a {{ui:prop.vaseLamp}}, závěsné, stojací s objímkou, nad LED pukem, na vlastním podstavci nebo na stěně. U plné vázy vyřízne {{ui:prop.vaseReinforce}} jemné štěrbiny, kterými slicer v režimu vázy přitiskne žebra uvnitř nebo dvojitou stěnu, v jednom tahu. Prohlubně pro gumové nožky jdou u obou. {{ui:prop.vaseRubberFootRing}} a {{ui:prop.vaseRubberFootStartAngle}} určují, kde stojí, stejně jako kružnice odtokových otvorů; při 0 je každá u okraje. Odtokový otvor, který by zasáhl do prohlubně, se vynechá a kontrola to řekne. {{ui:prop.vaseWatertight}} zvýší stěnu a dno duté vázy alespoň na 1,6 mm.

Na kartě {{ui:inspector.vaseParts}} dostane váza své příslušenství. {{ui:prop.vaseLegs}} mohou být přitvarované, pak patří k váze, nebo zasouvací, s pouzdry ve dně; stojan nese vázu zespodu. {{ui:prop.vaseSaucer}} zachytí vodu nebo je schovaná v patce. Dutá váza může mít i vložku ({{ui:prop.vaseInsert}}): vložku na rostlinu, vložku se zásobníkem vody pro samozavlažovací květináč, držák na stonky nebo trubičky na vodu. {{ui:prop.vaseLid}} se nasadí přes okraj, zacvakne do drážky nebo se našroubuje na závit ve stěně. Jako {{ui:vase.lidTeapot}} se víkem stane samotná horní část vázy, jako u konvice: {{ui:prop.vaseLidHeight}} (nebo {{ui:prop.vaseLidJoint}}, ode dna) určuje jeho výšku, vzor a zkroucení pokračují přes spoj, okraj ho drží v otvoru a {{ui:prop.vaseLidKnob}} přidá knoflík, který se vlepí do otvoru nahoře. {{ui:inspector.vasePartsMake}} rozloží díly vedle vázy jako samostatné objekty připravené k tisku, otočené vzhůru nohama tam, kde se tak tisknou lépe. Pouzdra, drážku nebo závit už váza má. Když je zapnutý {{ui:prop.vaseVaseMode}}, nejsou tam: zasouvací nohy a zacvakávací, šroubovací i konvicové víko potřebují dutou vázu. Po změně je rozložte znovu: předchozí díly se nahradí. Když díl k této váze nepasuje, editor to řekne, například když by vložka neprošla úzkým hrdlem. Noh jsou nejméně tři; s nohami nejsou prohlubně pro gumové nožky a otvory ve dně jsou objímky zasouvacích noh – {{ui:vase.legsNone}} u {{ui:prop.vaseLegs}} je odstraní.

Karta {{ui:inspector.vasePrint}} říká, co váza potřebuje k tisku: hmotnost ve zvoleném materiálu ({{ui:prop.vaseMaterial}}) a délku filamentu – u plné vázy spočtenou pro režim vázy ve sliceru, s jednou linkou podél stěny. Pod tím jsou poznámky k tisku: převis přes 45° i s výškou, příliš tenká stěna, co potřebuje víko, lampa nebo nohy, a nastavení sliceru pro žebra a dvojitou stěnu. Víko konvice se kontroluje tak, jak se tiskne, vzhůru nohama na své horní straně: tam převisá rameno, které se k okraji zužuje. Barevný řádek nahoře to shrne: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} nebo {{ui:vase.verdictNotes}}. U reliéfu poznámky uvádějí i převislé spodní hrany a části vzoru příliš jemné pro tisk.

{{ui:prop.vaseQuality}} určuje, jak jemně se váza rozdělí na trojúhelníky: jemnější vypadá hladší, ale u velkých váz zpomaluje editor.

Jednoduchá kulatá váza je přesné těleso, jako otočený náčrt: kruh jako {{ui:prop.vaseSection}}, žádný vzor, rovný okraj nahoře i dole a nic do ní není vyříznuto (žádné odtokové otvory, prolamovaná stěna, víko, lampa, nohy, dutá patka, prohlubně pro nožky ani nástěnná lišta). Pak přijme {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} i {{ui:editor.tool.deleteFace}} a export STEP zapíše její skutečnou zakřivenou stěnu. Každá jiná váza zůstává sítí trojúhelníků.

## Patties: deska se vzorem

{{ui:shape.patties}} je plochá deska se vzorem: šablona na glazuru nebo barvu, razítko, podložka, kterou se vzor vyválí do hlíny, podložka pod hrnec, větrací mřížka. Najdete ji v knihovně pod {{ui:library.section.decorative}}. Deska se pokaždé staví ze svého nastavení, takže vše lze kdykoli změnit, i po uložení:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} v {{ui:patties.group.patterns}}, jejichž tvary do sebe zapadají; ve {{ui:patties.group.figures}} srdce, kapka, měsíc, kříž, list, tlapka, šestiúhelník nebo hvězda, každý je samostatný útvar. Volbou dostane vzor dobrý výchozí stav; řádky pod ním pak ukazují jen to, co tento vzor používá. Řádek pod polem říká, kolik tvarů deska má a jakou její část zabírají.
- {{ui:prop.pattiesMode}}: tvary jsou prořezané deskou, stojí na ní, jsou do ní vtlačené, nebo jsou samotné, bez desky. Samotné tvary, změněné na otvor a sloučené s tělesem, do něj vyříznou svůj vzor.
- {{ui:prop.pattiesGap}}: nejmenší šířka desky mezi dvěma tvary v milimetrech. Žádný můstek mezi dvěma tvary není tenčí, takže šablona zůstane v jednom kuse a její můstky se dají vytisknout. Mezi okvětními lístky květu mají můstky poloviční šířku, ale nejméně 0,4 mm, což je jedna stopa běžné trysky. U {{ui:patties.mode.raised}} jsou příčky jen drážky mezi tvary a netisknou se, proto jdou až na 0,2 mm, po krocích 0,05 mm: jemné spáry mezi cihlami pro modelovou železnici. {{ui:prop.pattiesFrame}} je plný okraj kolem vzoru.
- {{ui:prop.pattiesBulge}}: nad 0 jsou tvary největší v jednom bodě a směrem od něj se zmenšují, pod 0 je to naopak. Dva řádky ohniska tento bod posouvají; při uspořádání v kruzích je jen jeden řádek, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} nebo {{ui:patties.layout.polar}}. V kruzích si každý tvar drží svou podobu a roste se svým kruhem a můstky jsou u okraje stejně široké jako uprostřed.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} Jiné {{ui:prop.pattiesSeed}} je rozhází znovu; děrovaná deska si drží své míry, aby pasovaly její háčky.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

U vzoru {{ui:patties.group.figures}} se opakuje jeden tvar: srdce, kapka, měsíc, kříž, list, tlapka, šestiúhelník nebo hvězda – nebo váš vlastní. {{ui:inspector.pattiesMotifLoad}} jej vezme z kresby (SVG) nebo z obrázku (PNG, JPG), jehož obrys se obkreslí. Otvory ve tvaru se vyplní, aby ze šablony nic nevypadlo. Vlastní tvar určuje, jak těsně řady stojí. Má-li po stranách špičky, třeba šestiúhelník ležící na ploché straně, vyjde o něco menší, aby do sebe řady zapadaly jako u plástve; s menším počtem tvarů napříč je zase větší. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} a {{ui:patties.outline.star}} pod {{ui:prop.pattiesOutline}} dají desce rohy: šestiúhelník, trojúhelník, hvězdu. {{ui:prop.pattiesCorners}} nebo {{ui:prop.pattiesPoints}} určí, kolik jich je, od 3 do 12. Deska začíná se všemi stranami stejnými; když ji roztáhnete na jinou velikost, protáhne se.

{{ui:patties.outline.fan}} pod {{ui:prop.pattiesOutline}} udělá šablonu na hrnek nebo květináč. Změřte průměr nádoby nahoře a dole a délku její stěny a zadejte je: deska se stane stěnou nádoby rozvinutou do roviny. Vytištěná v tloušťce 0,6 až 1 mm se ohne kolem nádoby a řady vzoru běží kolem ní vodorovně. {{ui:prop.pattiesSeamless}} nechá na každém konci jen polovinu můstku, takže vzor pokračuje tam, kde se konce setkají.

{{ui:inspector.pattiesSvg}} pod nastavením uloží okraj desky a každý tvar jako výkres v milimetrech pro laserovou řezačku nebo řezací plotr.

Deska se vzorem je přesné těleso: přijímá zaoblení, zkosení i otvory a jde do exportu STEP. Velmi velké vzory zůstávají sítí, kterou lze dál slučovat, řezat a exportovat jako STL nebo 3MF.

## Rámeček na obrázky

{{ui:shape.pictureFrame}} je rámeček pro fotografii nebo tisk, se zadní polodrážkou pro sklo, obrázek, paspartu a zadní desku. Najdete ho v knihovně pod {{ui:library.section.decorative}}. Leží na zádech, přední stranou nahoru, protože tak se tiskne bez podpěr. Rámeček se pokaždé staví ze svého nastavení, takže vše lze kdykoli změnit:

![Rámeček ležící na zádech přední stranou nahoru, přesně tak, jak se tiskne.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} nebo {{ui:pictureFrame.pictures.hinge}}, pro dva obrázky stejné velikosti. Vedle sebe sdílejí jednu lištu uprostřed a rámeček visí na zdi jako celek. S pantem jsou to dva rámečky, které stojí na polici jako otevřená kniha: {{ui:inspector.separateParts}} je oddělí, takže každý lze vytisknout zvlášť, na zádech. Pak do každého pantu zasuňte jako čep kousek filamentu 1,75 mm; jak dlouhý, říká řádek pod nastavením. Pant potřebuje rovnou stranu, ovál proto dostane společnou lištu. Má-li otočné příchytky, vyberte po oddělení každý rámeček i s jeho příchytkami a použijte {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), aby se pohybovaly společně. S volbou {{ui:pictureFrame.hingeFlat}} se oba rámečky zavřou naplocho, lícem k líci, jako kniha, a na pant nic netlačí; kvůli tomu vpředu trochu vyčnívá. Po vypnutí nic nevyčnívá, ale rámečky se složí jen asi do poloviny.
- {{ui:pictureFrame.format}}: běžná velikost jako 13 × 18 cm nebo A4, nebo {{ui:pictureFrame.formatOwn}} s hodnotami {{ui:pictureFrame.artWidth}} a {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} udává, jak daleko rámeček vpředu zasahuje přes okraj obrázku. {{ui:pictureFrame.swap}} změní obrázek na výšku na obrázek na šířku a naopak; závěsy zůstávají nahoře, u obrázku na šířku jsou tedy na dlouhé straně. {{ui:prop.length}}, {{ui:prop.width}} a {{ui:prop.height}} úplně nahoře jsou vnější rozměry celého rámečku. Jejich změna hotový rámeček jen roztáhne, i s lištou a otvory pro zavěšení; {{ui:pictureFrame.artWidth}} a {{ui:pictureFrame.artHeight}} ho postaví znovu.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} a {{ui:pictureFrame.backerThickness}} určují, jak hluboká je polodrážka. S volbou {{ui:pictureFrame.mat}} leží před fotografií pasparta; {{ui:pictureFrame.matBorder}} je šířka, ve které je vidět kolem fotografie, a o tolik se rámeček zvětší.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (s hodnotou {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} nebo {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} nebo {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} a {{ui:pictureFrame.profileHeight}} jsou rozměry lišty, {{ui:pictureFrame.relief}} udává, jak hluboko jde její tvar, a {{ui:pictureFrame.edgeBreak}} zbaví obě viditelné hrany ostrosti.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} nebo {{ui:pictureFrame.edge.zigzag}}, s hodnotami {{ui:pictureFrame.edgeAmplitude}} a {{ui:pictureFrame.edgePitch}}. Vzor se rozloží tak, aby se kolem rámečku pravidelně uzavřel.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} nebo {{ui:pictureFrame.hangers.two}} vyřízne drážky ve tvaru klíčové dírky do zadní strany horní lišty. Do zdi dejte hřebík nebo šroub s hlavou do 8 mm, hlavu prostrčte kulatým otvorem a nechte rám sklouznout dolů. Drážky jsou otevřené k podložce, takže se rám dál tiskne bez podpěr.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} nebo {{ui:pictureFrame.turnButtons.two}} přidá na zadní stranu malé otočné západky, které drží zadní desku, takže ji není nutné lepit. Tisknou se rovnou s rámem, každá ve vlastní kapse vedle polodrážky. Vložte sklo, obrázek a zadní desku a otočte každou západku o čtvrt otáčky, aby zasahovala přes zadní desku; otočením zpět obrázek vyndáte.

Řádek pod nastavením říká, jak velké smí být nejvýš sklo, pasparta a zadní deska, kolik z obrázku je vidět a jak hluboká je polodrážka. Když polodrážka potřebuje víc místa, než lišta má, postaví se lišta vyšší nebo širší, a i to řádek uvede.

Rámeček větší než tisková podložka: {{ui:pictureFrame.split}} v nastavení rámečku otevře {{ui:editor.tool.split}} v režimu {{ui:split.modeFit}}, který ho rozřízne na díly, jež se vejdou na podložku a spojí se spojkami. Řádek nad tlačítkem říká, jestli se rámeček vejde celý, nebo na kolik dílů se rozřízne. Rámeček na obrázky s hladkým vnějším okrajem je přesné těleso: přijímá zaoblení, zkosení i otvory a jde do exportu STEP. Rámečky se vzorovaným vnějším okrajem zůstávají sítí, kterou lze dál slučovat, řezat a exportovat jako STL nebo 3MF.

S jedním závěsem uprostřed horní lišty se řez posune kousek vedle jeho klíčové dírky, kde na podložce zbývá místo, takže oba kusy dostanou spojky a dírka zůstane celá.

## Litofanie

{{ui:shape.lithophane}} promění fotografii v tenkou destičku, jejíž tloušťka odpovídá obrázku: podržte ji proti světlu a fotografie se objeví. Najdete ji v knihovně pod {{ui:library.section.decorative}}. Stojí vzpřímeně, tak jak se tiskne, a dokud nevyberete vlastní fotografii, ukazuje ukázkový obrázek.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} otevře soubor JPG, PNG nebo WebP; můžete ho také přetáhnout na obrázek. Tento obrázek ukazuje, jak výtisk vypadá s rozsvíceným světlem, vypočteno z tlouštěk, takže ho můžete posoudit ještě před tiskem. Pod ním jsou {{ui:lithophane.turn}}, {{ui:lithophane.mirror}} a {{ui:lithophane.invert}}, dále {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}} a {{ui:lithophane.sharpness}}. Je-li fotografie oříznutá, tažením obrázku vyberete viditelnou část. Fotografie zůstává v návrhu, ve stupních šedi a nejvýš s 1024 body na delší straně, takže později lze všechno změnit.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}} se hodí do stojánku, do okna nebo do rámečku. {{ui:lithophane.form.curved}} stojí sama; {{ui:lithophane.angle}} určuje, jak daleko sahá dokola. {{ui:lithophane.form.lamp}} jde celá dokola a {{ui:lithophane.form.lantern}} má čtyři strany se zaoblenými rohy. Lampa ukazuje fotografii několikrát, podle hodnoty {{ui:lithophane.count}}. {{ui:lithophane.seam}} je odděluje; při 0 přecházejí jedna v druhou. {{ui:lithophane.taper}} lampu nahoře zúží nebo rozšíří.
- **{{ui:lithophane.format}}:** dokud je vidět celá fotografie, šířka a výška se mění společně. V seznamu jsou běžné formáty fotografií, ke kterým se hodí {{ui:shape.pictureFrame}} pro stejný formát. Při jiném poměru stran se fotografie ořízne: {{ui:lithophane.wholePhoto}} ji znovu ukáže celou a {{ui:lithophane.fit.whole}} na kartě fotografie zachová velikost a místo toho rozšíří okraj.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}} je bílá na fotografii, {{ui:lithophane.thickest}} je černá. S volbou {{ui:lithophane.tone.light}} layerling zvolí tloušťky tak, aby prosvícený obrázek vypadal jako fotografie. {{ui:lithophane.translucency}} říká, kolik světla váš filament propustí: vyjdou-li střední tóny výtisku tmavší než v náhledu, hodnotu trochu snižte.
- **{{ui:lithophane.glow}}** ukáže litofanii prosvícenou i ve 3D pohledu. Vypněte ho, chcete-li vidět reliéf.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}} a {{ui:lithophane.addFrame}} položí vedle odpovídající díl, připravený k tisku. Plochá litofanie dostane {{ui:shape.lithophaneStand}} s drážkou mírně skloněnou dozadu; lampa dostane podstavec s drážkou pro svou stěnu a prohlubní pro čajovou LED svíčku. Pod {{ui:lithophaneStand.light}} můžete místo ní zvolit objímku E27 nebo E14; podstavec je pak dutý, vzadu má vývod pro kabel a tiskne se vzhůru nohama. Rámeček drží destičku otočnými západkami, bez skla a zadní desky.

**Tisk:** tiskněte litofanii nastojato, ne naležato: jen tak vyjdou tóny jemné, a ne stupňovité. Použijte bílý filament, výplň 100 % a vrstvy 0,12 mm nebo tenčí, tiskněte pomalu a přidejte brim. V lampě používejte jen LED světlo: svíčka nebo horká žárovka plast roztaví.

Povrch fotografie je síť z mnoha malých trojúhelníků; {{ui:lithophane.detail}} určuje, jak je jemná. Můžete ji slučovat, řezat a exportovat jako STL nebo 3MF. Stojánek a rámeček jsou přesná tělesa pro nástroje hran a pro STEP.

Také {{ui:prop.vaseLamp}} přijme fotografie do vlastní stěny, v každém tvaru; jak na to, popisuje část o tvaru {{ui:shape.vase}}.

## Stavební díly pro modely domů

Dveře, okna, výlohy, vikýře, komíny, chrliče a vývěsní štíty pro model domu nebo kolejiště: knihovna je má v oddílu {{ui:library.section.architecture}}, jednu dlaždici pro každý styl. Dlaždice vloží díl svého stylu; v kartě dílu pak v poli {{ui:archPart.model}} vyberete kterýkoli z 62 dílů, zúžený přes {{ui:archPart.style}} nebo slovem v poli {{ui:archPart.search}}. Díl se staví ze svého nastavení, takže vše jde kdykoli změnit:

![Stavební díl pro model domu, nastavitelné obloukové okno, s hledáním dílů, stylem, seznamem dílů a tlačítkem pro výřez v kartě.](shot:arch-part)

- {{ui:archPart.width}} a {{ui:archPart.height}} postaví díl znovu v této velikosti, takže oblouky a cihly si zachovají tvar. Tažení za úchyty ho jen roztáhne.
- {{ui:archPart.scale}} určuje modelářské měřítko, ve kterém se díl staví: O, H0, TT, N, nebo {{ui:archPart.scaleOwn}} pro jakékoli jiné, například 1:100. Katalog je nakreslen v měřítku O (1:45); v jiném měřítku se {{ui:archPart.width}}, {{ui:archPart.height}} a {{ui:archPart.relief}} společně zmenší nebo zvětší a další díl z knihovny začne ve stejném měřítku. Se zapnutou volbou {{ui:inspector.keepProportions}} vezme nová hodnota {{ui:archPart.width}} s sebou {{ui:archPart.height}} i {{ui:archPart.relief}} a naopak; [[Shift]]+[[Enter]] v poli udělá totéž pro jednu změnu.
- Řádky pod tím ukazují, co tento díl má: {{ui:archPart.relief}}, jeho dělení (příčky, kazety, prkna), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} u vikýře, {{ui:archPart.text}} u štítu, {{ui:archPart.hollow}} s {{ui:archPart.smokeDia}} pro vyvíječ kouře a {{ui:archPart.openPanes}} pro vložení průhledné fólie zezadu.
- {{ui:archPart.bevel}}: parapety a římsy jsou zespodu zkosené, takže se díl tiskne bez podpěr.
- {{ui:archPart.barWidth}} (okna a dveře s příčkami): jak široké jsou příčky. Bez vlastní hodnoty se řídí velikostí a na malém okně jsou tenké. Pro trysku 0,4 mm nastavte 0,8 až 1 mm, pak se vytisknou i na okně 12 × 8 mm. Zmenšujte okno pomocí {{ui:archPart.width}} a {{ui:archPart.height}}: tažení za rámeček natáhne i příčky.
- {{ui:archPart.textBothSides}} (vývěsní štíty): text je na obou stranách desky a je čitelný z obou směrů ulice. Štít se stále tiskne naplocho na boku bez podpěr.

Číslo v rohu dlaždice říká, kolik dílů má její styl; když na dlaždici podržíte ukazatel, uvidíte ho vedle celkového počtu 62.

Pro cihlovou zeď s výklenky, třeba opěrnou zeď na modelové železnici, má {{ui:archPart.cat.klinker_stadthaus}} dva díly bez okna:

- **Brick Arch (Rowlock)**: oblouk z cihel postavených na hranu, s jedním až třemi prstenci pod **Brick Rings**. {{ui:archPart.width}} je šířka výklenku a {{ui:archPart.height}} to, jak vysoko otvor stoupá nad jeho horní rohy, na nichž oblouk sedí; prstence vedou kolem. Polovina šířky dá půlkruhový oblouk, méně plochý segmentový, více lomený. {{ui:archPart.addCutout}} vloží klenutý vršek výklenku přímo na jeho místo jako otvor, hluboký jako {{ui:archPart.wall}}: slučte ho se zdí a výklenek dostane oblý vršek.
- **Brick Capping Course**: koruna na vršku zdi; tam ji dáte klávesou [[C]]. **Length** vede podél zdi, {{ui:archPart.height}} je tloušťka zdi a {{ui:archPart.relief}} výška jedné vrstvy. **Brick Courses** určuje, kolik vrstev je: každá je posunutá o půl cihly a horní je z cihel na hraně.

Nový díl leží na zádech, na straně, která se lepí: tak se také nejlépe tiskne. Přejeďte s ním nad stěnu a postaví se na ni svisle, tak jako každý nový tvar přistane na ploše pod ukazatelem; díl, který už máte, tam přesunete klávesou [[C]]. Vikýř přistane stejně na šikmé střeše. Vývěsní štít a komín nabízejí v poli {{ui:archPart.pose}} také {{ui:archPart.posePrint}}.

Nejdřív rozmístěte díly, potom dejte stěně texturu povrchu: cihly, kameny, prkna a hrázděné zdivo čistě končí kolem každého dílu na stěně, o {{ui:archPart.clearance}} dál, a díl sedí na hladkém lůžku. {{ui:archPart.smoothTexture}} to pro jeden díl vypne. Když díl později posunete, vytvořte texturu znovu.

{{ui:archPart.addCutout}} vloží otvor, který patří za díl, přímo na jeho místo, jako díru: otvory za skly pro světlo, otvor pod vikýřem, kouřovod dutého komína skrz střechu. {{ui:archPart.wall}} určuje, jak hluboko sahá. Slučte ho se stěnou nebo střechou a projde jimi.

{{ui:inspector.separateParts}} rozloží stavební díl na jeho kusy, jedno těleso na každou barvu: rám, křídlo dveří, výplně, sklo, štít a písmena. Každý kus zůstane, kde byl, v barvě toho, čím je, takže ho můžete přebarvit, dát mu vlastní texturu, přidat dveřím pant nebo vytisknout sklo a písmena jiným filamentem. Kusy se stále překrývají tam, kde byly spojené, takže dohromady jsou opět dílem. Rozložený díl ztratí svá nastavení: nejdřív nastavte velikost.

### Krok za krokem: cihlová stěna s oknem

1. Vložte {{ui:shape.box}} jako stěnu a nastavte mu třeba 100 × 4 × 70 mm.
2. V knihovně otevřete {{ui:library.section.architecture}} a přetáhněte okno na přední stranu stěny. Postaví se na stěnu svisle, zády k ní.
3. V kartě okna si v poli {{ui:archPart.model}} vyberte jiný díl, pokud chcete, a nastavte {{ui:archPart.width}} a {{ui:archPart.height}}.
4. Pro světlo uvnitř domu nastavte {{ui:archPart.wall}} na tloušťku stěny (tady 4 mm) a klikněte na {{ui:archPart.addCutout}}. Vyberte stěnu a výřez a klikněte na {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): stěna teď má otvor za skly.
5. Vyberte stěnu, otevřete {{ui:inspector.surfaceTexture}} a zvolte {{ui:surfaceTexture.bricks}}. Cihly končí kolem okna a okno si ponechá hladké lůžko k přilepení.
6. Vytiskněte okno na zádech, tak jak leží nový díl, a přilepte ho na jeho lůžko. Nebo ho vytiskněte se stěnou, která přitom leží na zádech: šikmé parapety nepotřebují podpěry.

### Střecha domu

{{ui:shape.houseRoof}} je hotová střecha pro model domu. Najdete ji v části {{ui:library.section.architecture}}. Leží na rovné spodní straně, tiskne se tedy bez podpěr, a položíte ji na stěny. {{ui:houseRoof.type}} nabízí {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (nad čtvercovým domem jehlan), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} a {{ui:houseRoof.type.mansard}} se strmou spodní částí a {{ui:houseRoof.type.shed}}.

![Šest typů střech vedle sebe.](shot:house-roofs)

Do {{ui:houseRoof.length}} a {{ui:houseRoof.width}} zadejte velikost domu měřenou zvenku přes stěny: {{ui:houseRoof.overhang}} se přidá po celém obvodu a {{ui:houseRoof.pitch}} určuje výšku. Velikost změníte i úchyty, sklon se pak přizpůsobí.

Střecha je plná. Pro světlo uvnitř použijte {{ui:editor.tool.hollow}} s otevřenou spodní stranou. {{ui:inspector.surfaceTexture}} se vzorem {{ui:surfaceTexture.roof}} ji pokryje šindelem nebo taškami a vikýře a komíny dosednou na její šikmé plochy.

### Okenní rám

{{ui:shape.windowFrame}} je plochý rám s otvory stejné velikosti, na milimetr přesně: kancelářské okno ve velikosti N, řada továrních oken, okno s příčkami. Najdete ho v {{ui:library.section.architecture}}. {{ui:prop.width}} a {{ui:windowFrame.windowHeight}} jsou vnější rozměry okna, {{ui:windowFrame.depth}} jeho tloušťka. Leží na zádech, tak jak se tiskne.

- {{ui:windowFrame.columns}} a {{ui:windowFrame.rows}}: 3 a 1 jsou tři otvory vedle sebe, 1 a 3 tři otvory nad sebou, 2 a 3 okno se šesti tabulkami.
- {{ui:windowFrame.border}} je šířka kolem otvorů, {{ui:windowFrame.divider}} šířka příček mezi nimi.

Otvory si dělí, co zbývá, a jsou všechny stejně velké. Řádek pod {{ui:windowFrame.divider}} udává světlost každého otvoru. Když čísla nenechají místo, řekne, kolik otvorů se vejde, a rám zůstane plný, dokud se nevejdou. Varuje také, když je okraj nebo příčka tenčí než 0,4 mm, jedna linka běžné trysky. Okraj a příčky si šířku ponechají, když později změníte velikost, zadáním nebo úchyty.

Příklad: 18 × 8 mm se 3 otvory vedle sebe, okrajem 1 mm a příčkami 0,8 mm dává otvory 4,8 × 6 mm.

### Žebřík s ochranným košem

{{ui:shape.cagedLadder}} je pevný žebřík s ochranným košem pro modely sil, nádrží a průmyslových budov, sestavený z rozměrů v milimetrech. Najdete ho v {{ui:library.section.architecture}}. Stojí svisle se stěnou za sebou a vzniká jako jedno souvislé těleso. {{ui:cagedLadder.height}} je výška žebříku: vyšší žebřík dostane víc příček, a když zvýšíte i {{ui:cagedLadder.cageEnd}}, dostane koš víc obručí. {{ui:cagedLadder.cage}} koš zapíná nebo vypíná; obruče jsou na obou koncích a rovnoměrně mezi nimi.

Řádek pod {{ui:cagedLadder.firstRung}} uvádí světlou šířku, počet příček a obručí a hloubku od stěny a varuje, když se něco nevejde nebo je tenčí než 0,4 mm.

Příklad: výška 45 mm, šířka 4,8 mm, štěříny a příčky 0,65 mm, příčka každé 3 mm od 3 mm dá 14 příček a světlost 3,5 mm; koš od 15 do 42 mm s obručemi nejvýš 9 mm od sebe má obruče na 15, 24, 33 a 42 mm.

### Vstupní schodiště

{{ui:shape.entryStairs}} je krátké schodiště s podestou před zvýšenými dveřmi modelové budovy, postavené z rozměrů v milimetrech. Najdete ho v sekci {{ui:library.section.architecture}}. Stojí zády ke zdi a je to jedno spojené těleso, samostatný díl k tisku a přilepení přede dveře. {{ui:entryStairs.rise}} je výška podesty, prahu dveří: víc {{ui:entryStairs.risers}} znamená nižší stupně a delší schodiště, podesta zůstává na místě.

{{ui:entryStairs.style}} je plný beton (uzavřené stupně) nebo otevřené dřevo (prkna mezi dvěma schodnicemi). {{ui:entryStairs.railing}} přidá sloupky a madlo vlevo, vpravo nebo na obou stranách, při pohledu při chůzi nahoru, se sloupkem u každého stupně. Řádek pod {{ui:entryStairs.landing}} uvádí výšku každého stupně, celkovou šířku a jak daleko schodiště sahá od zdi.

Příklad (měřítko N): 3,6 mm k prahu ve 3 stupních, 6,5 mm světlá šířka, stupně 1,3 mm a podesta 4 mm dávají tři stupně po 1,2 mm a 6,6 mm od zdi; se 4 stupni zůstane podesta na 3,6 mm.

### Plošina s pororoštem

{{ui:shape.gratingPlatform}} je podesta nebo lávka pro modely průmyslových budov, s ocelovým pororoštem jako podlahou a se zábradlím kolem. Hodí se k žebříku s ochranným košem a ke vstupnímu schodišti. Najdete ji v {{ui:library.section.architecture}}. Leží naplocho tak, jak se tiskne, a vzniká jako jedno souvislé těleso. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} a {{ui:gratingPlatform.frame}} určují podlahu; rošt sám vyplní plochu uvnitř rámu.

![Tři díly pro modelovou železnici: žebřík s ochranným košem, vstupní schodiště a plošina s pororoštem a zábradlím.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} je buď reliéf na desce (pruty stojí na plném podkladu, hluboké {{ui:gratingPlatform.reliefDepth}}, pro velmi malá měřítka), nebo otevřený (skutečné otvory mezi pruty, všechny spojené s rámem). Přepnutí z jednoho na druhé zachová půdorys, horní plochu i zábradlí. Hlavní pruty jsou rozmístěné rovnoměrně, takže každá mezera je aspoň {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} otočí vzor o 90°. Řádek pod {{ui:gratingPlatform.minimum}} uvádí počet prutů, jejich skutečnou mezeru a rozestup příčných prutů a varuje, když jsou pruty nebo mezery otevřeného roštu nebo zábradlí tenčí než minimum pro tisk.

Každá hrana má vlastní vypínač zábradlí. {{ui:gratingPlatform.postSpacing}} je největší vzdálenost mezi sloupky; {{ui:gratingPlatform.midrail}} a {{ui:gratingPlatform.toePlate}} přidají střední tyč a lištu u paty. {{ui:gratingPlatform.opening}} nechá v zábradlí jedné hrany mezeru pro žebřík nebo schodiště, se sloupkem na každé straně; {{ui:gratingPlatform.openingOffset}} se počítá od levého konce přední a zadní hrany a od zadního konce levé a pravé hrany.

Příklad (měřítko N): 12 × 8 mm s rámem 0,8 mm, zábradlí na všech čtyřech hranách a průchod 4 mm, 2 mm od rohu levé hrany, tedy uprostřed krátké hrany. Hlavní pruty 0,3 mm s mezerami aspoň 0,5 mm dají 7 prutů s mezerami 0,54 mm a příčné pruty nejvýš 1,5 mm od sebe dají 6 prutů po 1,49 mm.

### Příhradový stožár

{{ui:shape.latticeTower}} vám dá díly anténního stožáru pro modelovou krajinu. Najdete ho v části {{ui:library.section.architecture}}. V nastavení {{ui:latticeTower.part}} zvolíte {{ui:latticeTower.section}}, {{ui:latticeTower.top}} s objímkou pro trubku antény, {{ui:latticeTower.basePlate}} nebo {{ui:latticeTower.topPlate}}. U skutečných stožárů jsou nohy často 30 cm od sebe: v měřítku 1:10 je to 30 mm v nastavení {{ui:latticeTower.face}}.

![Sestavený anténní stožár ze základové desky, dílu a špičky vedle jednotlivých dílů na stavební desce, vpravo nastavení příhradového stožáru.](shot:lattice-tower)

Díly se stejnými hodnotami {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} a stejnými čepy na sebe pasují. Čepy na nohách jednoho dílu zapadnou do otvorů pod dalším. Vytiskněte patní desku, kolik dílců chcete, a vrchol a sestavte je. Hodnota 0 u {{ui:latticeTower.pin}} čepy i otvory vynechá.

Pro modelovou železnici nejdřív zvolte {{ui:archPart.scale}}: všechny rozměry stožáru se přizpůsobí, jen {{ui:latticeTower.play}} a {{ui:latticeTower.bolt}} zůstanou. Potom napište požadovaný rozměr jako skutečný rozměr dělený měřítkem, například `50ft/160` pro N. V malých měřítkách by tyče byly na tisk příliš tenké, proto se {{ui:latticeTower.minRod}} nastaví na 0,8 mm. Stožár je pak o něco mohutnější než předloha a v nohách není místo na čepy.

{{ui:latticeTower.bracing}} určuje, jak jsou nohy spojené. Pole jsou rozložená rovnoměrně, žádné není vyšší než {{ui:latticeTower.bay}}. Velká hodnota {{ui:latticeTower.end}} nechá nohy na obou koncích volné, například pro základ.

Chcete-li díly složit v návrhu, zarovnejte je podle středů a každý zvedněte tak, aby jeho pata stála na horním konci noh pod ním. Čepy pak stojí v otvorech.

Má-li se stožár směrem nahoru zužovat, nastavte u dílce nebo vrcholu {{ui:latticeTower.faceTop}} menší než {{ui:latticeTower.face}}. Další díl nad ním pak dostane tuto hodnotu jako {{ui:latticeTower.face}}. U tří noh neleží středy takových dílů nad sebou, proto je sestavte pomocí {{ui:mate.mode.point}}.

{{ui:latticeTower.wallBracket}} v nabídce {{ui:latticeTower.part}} drží stožár u zdi. Dva kroužky obepínají dvě nohy a dva šrouby drží lištu na zdi. {{ui:latticeTower.reach}} se měří ke středům nohou. Tiskne se naležato. Patří tam, kde se setkávají dva dílce: nasuňte kroužky shora na nohy a pak nasaďte další dílec. {{ui:latticeTower.end}} obou dílců dohromady musí být větší než {{ui:latticeTower.bracketHeight}}. Pokud se stožár nahoru zužuje, nastavte u držáku {{ui:latticeTower.face}} na hodnotu, kterou má stožár v tomto spoji; jsou-li kroužky příliš těsné, zvětšete {{ui:latticeTower.play}}.

## Trubková objímka

{{ui:shape.pipeClamp}} obepíná trubku nebo tyč a stahuje se šroubem a maticí. Najdete ji v {{ui:library.section.connections}}. Leží naplocho tak, jak se tiskne: osa trubky vede svisle a šroub vodorovně.

![Trubková objímka v jednom kuse, s kapsou pro matici v jednom z oušek.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} přepíná mezi {{ui:pipeClamp.onePiece}} a {{ui:pipeClamp.twoHalves}} (dvě protilehlé mezery a dva šrouby). {{ui:pipeClamp.strap}} vytvoří půlkruh se dvěma plochými úchyty na zeď, průchozími otvory a volitelným zahloubením hlavy (bez kapsy na matici, jen pro jednu trubku). Zapnutím {{ui:pipeClamp.singleEar}} vznikne jednootvorová objímka s úchytem jen na jedné straně. Volba {{ui:pipeClamp.slots}} (jen pro jednu trubku) vyřízne do otvoru úzké drážky po celé šířce, takže se prstenec při nasazování na velkou trubku ohne, místo aby se namáhal; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} a {{ui:pipeClamp.slotDepth}} je nastavují a vnější stěna si vždy zachová alespoň 1,2 mm. {{ui:pipeClamp.pClip}} vytvoří tenký pásek téměř kolem dokola kabelu nebo trubky se dvěma zaoblenými jazýčky nad sebou a mezerou {{ui:pipeClamp.gap}} mezi nimi; skrz oba prochází jeden vrut do zdi (jen jedna trubka, bez zahloubení a kapsy pro matici).
- {{ui:pipeClamp.spacer}} (jen u volby {{ui:pipeClamp.strap}}) přidá samostatnou desku, která přijde mezi objímku a zeď, takže trubka je od zdi odsazená o hodnotu {{ui:pipeClamp.spacerThickness}}. Má stejný obrys a stejné otvory pro šrouby jako objímka a leží vedle ní připravená k tisku. Zvolte o to delší šrouby.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} a {{ui:pipeClamp.wall}} určují prstenec; {{ui:pipeClamp.widthAlongPipe}} je výška rámečku.
- {{ui:pipeClamp.gap}} je mezera, kterou šroub stahuje, a {{ui:pipeClamp.screwSize}} volí rozměry otvoru, zapuštění hlavy a kapsy na matici od M3 do M8.
- {{ui:pipeClamp.earLength}} prodlužuje uši od kroužku pro místo na podložky (neplatí pro {{ui:pipeClamp.pClip}}). Otvor zůstává uprostřed a ucho není nikdy kratší, než šroub a kapsy potřebují.
- {{ui:pipeClamp.sinkHead}} a {{ui:pipeClamp.nutPocket}} lze vypnout a nechat na dané straně hladký průchozí otvor.
- {{ui:pipeClamp.diameter2}} nad 0 přidá vedle první druhý kruh s vlastním průměrem pro dvě trubky vedle sebe: v jednom kuse má každý kruh na svém konci vlastní štěrbinu a šroub, ve dvou polovinách vede jedna štěrbina oběma kruhy a šroub je na každém konci. {{ui:pipeClamp.screwRows}} dá u široké objímky vedle sebe několik šroubů; šířka se tomu přizpůsobí.

Řádek pod {{ui:pipeClamp.parts}} uvádí vhodný šroub (ISO 4762) a matici, u nástěnné objímky nebo P-spony vhodné vruty do zdi. {{ui:pipeClamp.widthAlongPipe}} se zastaví na nejmenší šířce, do které se vejde hlava šroubu nebo kapsa na matici a která je uvedena pod polem, aby těleso zůstalo uzavřené.

## Závěsný otvor (klíčová dírka)

{{ui:shape.keyhole}} je klíčová dírka z rámečku na obrázky jako samostatný otvor, takže jakýkoli díl lze pověsit na hřebík nebo šroub ve zdi. Najdete ho v sekci {{ui:library.section.holes}}. Je otevřený dole: vložte ho do zadní strany dílu, který leží na podložce tiskárny, spodkem na podložce. Hlava šroubu projde kulatým otvorem, pak díl sjede dolů, až se hlava zachytí za přídržný okraj.

- {{ui:prop.keyholeHead}} je kulatý otvor pro hlavu; komora za okrajem je stejně široká. {{ui:prop.keyholeLength}} je celá klíčová dírka, od konce kulatého otvoru po konec drážky.
- {{ui:prop.keyholeShank}} je úzká drážka pro dřík šroubu, {{ui:prop.keyholeLip}} okraj, za který se hlava zachytí, a {{ui:prop.keyholeDepth}} hloubka kapsy. Nad ní nechte aspoň 1,5 mm materiálu.

Při pohledu shora drážka míří od vás: otočte tvar tak, aby mířila k horní straně dílu, jak bude viset. Plochý strop komory je krátký most, který se tiskne bez podpěr.

![Klíčová dírka jako otvor s otvorem pro hlavu, délkou drážky, drážkou pro dřík a hranou ve vlastnostech.](shot:keyhole)

## Stavebnicové kostky

V oddílu {{ui:library.section.bricks}} má knihovna kostky, které pasují na výstupky kostek, které už máte: destičky, kostky, hladké destičky, základní desky, střechy, kulaté kostky, kužely, rohové destičky, oblouky a kostky s otvory. Každá položka je jen začátek; ve vlastnostech z ní uděláte jakoukoli velikost. Staví se podle rozměrů, které systém používá desítky let: 8 mm od výstupku k výstupku, destička vysoká 3,2 mm a kostka vysoká tři destičky. Vznikají jen jednoduché díly, bez nápisů na výstupcích a bez jména výrobce.

![Stavební kostka 2 × 4 na desce s výstupky a nastavení kostky: typ, obvyklá velikost, délka a šířka v výstupcích, výška v deskách.](shot:building-bricks)

{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} Ozubené kolo a kolo se otáčejí na vlastní křížové ose, která prochází jejich křížovým otvorem; ozubené kolo má 8 zubů na výstupek své velikosti, takže dvě kola do sebe zapadají, když jsou jejich osy vzdálené o polovinu součtu jejich velikostí: dvě kola velikosti 3 výstupky při vzdálenosti 3 výstupky. Ozubená kola a kola tiskněte naležato. U ozubeného kola {{ui:prop.boreRotation}} otočí křížový otvor ve stupních bez posunutí zubů a tlačítko vedle něj nastaví posun o půl zubu jedním kliknutím.

{{ui:library.section.bricksAdapter}}: tři díly, díky kterým vlastní tvar pasuje na kostky. {{ui:brick.type.studHoles}} a {{ui:brick.type.undersideHole}} jsou výřezy: postavte je do roviny s plochou spodní stranou tvaru a obojí slučte. {{ui:brick.type.studHoles}} vyříznou jeden otvor na každý výstupek a hodí se pod každou plochou spodní stranu, i mezi šikmé stěny. {{ui:brick.type.undersideHole}} vyřízne celou dutinu destičky najednou a nechá její trubičky; hloubku určuje {{ui:brick.plates}}. {{ui:brick.type.looseStuds}} jsou pro plochý vršek: postavte je na něj, obojí slučte a kostky se tam dají nasadit. {{ui:brick.play}} platí pro všechny tři.

{{ui:brick.type.axleHole}}: osa prochází destičkou svisle tam, kde se setkávají čtyři výstupky. {{ui:brick.type.gutter}} má místo výstupků podélný žlábek, {{ui:brick.type.steps}} stoupají dozadu po řadách. {{ui:brick.type.figure}} je malý člověk z jednoho kusu, který stojí na dvou výstupcích. {{ui:brick.plates}} z něj udělá dítě nebo dospělého a nos ukazuje, kde je předek. {{ui:brick.type.movingFigure}} je tentýž člověk ze čtyř dílů: vytiskněte je tak, jak leží, a nasaďte hlavu a paže, až zacvaknou. Hlava se pak otáčí a paže se hýbou. {{ui:brick.play}} klouby uvolní nebo utáhne. U postavičky větší než normální je otvor v hlavě sám o něco širší, takže hlava jde nasadit snáz.
Pasuje na čepy stavebnicových kostek, které už máte.

- {{ui:brick.type}} mění druh dílu. Destička, kostka, hladká destička i základní deska jsou {{ui:brick.type.block}}: liší se jen výškou, výstupky a spodkem.
- {{ui:brick.commonSize}} hned vybere běžnou velikost. {{ui:brick.length}} a {{ui:brick.width}} počítají výstupky, {{ui:brick.plates}} počítá destičky: 1 je destička, 3 kostka. Řádek pod tím uvádí velikost v mm a u střechy její sklon.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} dá hladkou destičku, {{ui:brick.studs.center}} posunovací destičku. {{ui:brick.hollow}} přidá trubičky, které drží výstupky pod kostkou; když je vypnete, spodek je plný jako u základní desky.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} všechno zdvojnásobí, {{ui:brick.scale.mini}} zmenší na polovinu. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} přizpůsobí vůli vaší tiskárně: nejdřív vytiskněte kostku 2 × 2 a vyzkoušejte ji na kostkách, které máte. Příliš pevně: zvyšte o 0,05; příliš volně: snižte. {{ui:brick.playForAll}}: {{ui:brick.playForAllHint}}
- {{ui:brick.playUnderOwn}}: {{ui:brick.playUnderHint}} Hodnotu nastavíte v poli {{ui:brick.playTubes}} / {{ui:brick.playPins}}.
- {{ui:brick.playBore}}: {{ui:brick.playBoreHint}} Při hodnotě 0 je otvor v normální velikosti široký 4,8 mm; neřídí se podle {{ui:brick.play}}. Zobrazí se po zapnutí {{ui:brick.playUnderOwn}}.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} Při normální velikosti je obvyklých 1,2 mm a od 1,5 mm se stěny dotýkají výstupků dole. Vyzkoušejte to nejprve na jedné kostce: se silnějšími stěnami se kostky hůře rozpojují. {{ui:brick.playForAll}} předává dál také tloušťku stěny.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

Rámeček se řídí nastavením. Kromě volné velikosti tažení za rámeček nebo zadaný rozměr vezme nejbližší celé výstupky a destičky, takže se díl nikdy neroztáhne a dál pasuje na jiné kostky. Kostky tiskněte výstupky nahoru, bez podpěr.

## Šipka

{{ui:shape.arrow}} je plochá šipka, která ukazuje směr, například kam se točí knoflík. Položte ji na plochu a udělejte ji vystouplou nebo zapuštěnou jako kterýkoli tvar.

![Rovná a zakřivená šipka. Zakřivená je vybraná, její nastavení je vpravo.](shot:arrow-shape)

- Rovná šipka ukazuje podél své délky; {{ui:prop.arrowHeadWidth}} je její šířka. Zakřivená běží po kružnici po směru hodinových ručiček: {{ui:prop.diameter}} je vnější okraj hrotu a {{ui:prop.arrowAngle}} říká, jak daleko dosahuje.
- {{ui:prop.arrowShaft}} a {{ui:prop.arrowHead}} určují tvar, {{ui:prop.arrowDouble}} přidá druhý hrot a {{ui:prop.arrowReverse}} obrátí směr zakřivené šipky.

## Vejce

{{ui:shape.egg}} v sekci {{ui:library.section.basic}} je zpočátku plné vejce. V nastavení {{ui:prop.eggParts}} si místo toho zvolíte dvě duté poloviny, například abyste do nich o Velikonocích schovali sladkosti, nebo zubatou prasklinu.

- {{ui:prop.width}} a {{ui:prop.height}} jsou vždy rozměry zavřeného vejce; dva díly vedle sebe zaberou víc místa. {{ui:prop.eggWidest}} určuje, jak vysoko nad spodkem je vejce nejširší. {{ui:prop.eggBase}} mu dá pevný postoj; bez něj se vejce z jednoho kusu podložky tiskárny sotva dotýká. {{ui:prop.eggHole}} je otvor na provázek ve špičce, u vejce z jednoho kusu skrz naskrz až dolů.
- Vejce se dělí na dvě poloviny v nejširším místě. {{ui:eggParts.screw}}: drží je pohromadě závit ({{ui:prop.pitch}} určuje, jak je hrubý). {{ui:eggParts.slip}}: drží je tření. {{ui:eggParts.click}}: výstupek zacvakne do drážky. Takové vejce je nejméně 20 mm široké a 30 mm vysoké; menší se zvětší na tuto velikost.
- {{ui:eggParts.hinge}}: vejce se otevírá a zavírá jako krabička. Vytiskněte obě poloviny tak, jak stojí, složte je a prostrčte pantem kousek filamentu 1,75 mm jako čep; řádek pod {{ui:prop.eggParts}} říká, jak dlouhý. Vpředu zacvakne výstupek ({{ui:prop.eggBead}} určuje, jak pevně) a malý jazýček nad ním vejce otevře. Krček má tady pevnou délku.
- {{ui:prop.eggNeck}} říká, jak daleko spodní polovina sahá do horní; delší hrdlo drží lépe. {{ui:prop.bearingClearance}} je místo mezi nimi na každé straně: víc, když jdou poloviny ztuha, míň, když jsou volné. U nového vejce začíná od vůle vaší tiskárny, jakmile ji změříte testem vůle (v kapitole o tisku), jinak od 0,2 mm. Nasouvací poloviny začínají od poloviny této hodnoty, protože je drží jen tření. U zacvakávacích určuje sílu spojení {{ui:prop.eggBead}}, ne vůle: míň, když nezacvaknou, víc, když se příliš snadno rozpojí.
- {{ui:eggParts.crack}}: kolem vejce běží klikatá drážka; určují ji {{ui:prop.eggCrackWidth}} a {{ui:prop.eggCrackDepth}}. {{ui:eggParts.broken}}: dvě duté skořápky, jejichž zubaté okraje do sebe zapadají, bez spoje, který by je držel. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} a {{ui:prop.eggCrackAt}} tvarují prasklinu v obou případech.
- Vejce se kreslí s tolika stranami, kolik vyžaduje jeho velikost. Vypněte {{ui:prop.sidesFollowSize}} a nastavte {{ui:prop.sides}} sami, od 32 do 512 po čtyřech; hodnota platí dokola i zdola nahoru. Poloviny, které do sebe zapadají, nejsou nikdy hrubší, než vyžaduje jejich velikost, aby mezi nimi zůstala vůle. Přesné těleso je vždy kulaté.

Poloviny i skořápky stojí vedle sebe, připravené k tisku; {{ui:inspector.separateParts}} z nich udělá dva objekty. Duté už jsou a {{ui:prop.bentTubeWall}} určuje, jak jsou silné. Ve všech podobách je vejce přesné těleso a export STEP ho tak i zapíše. Vejce z jednoho kusu vydlabete nástrojem {{ui:editor.tool.hollow}}; má-li prasklinu a stěny rostou {{ui:shell.direction.inward}}, stane se přitom sítí trojúhelníků. {{ui:prop.eggPointedCeiling}} je ve výchozím nastavení zapnuto, aby se dutina nahoře zúžila do špičky a kulaté konce se tiskly bez podpěr; po vypnutí zůstane dutina kulatá jako zvenku. Nízké široké vejce nemá na tak strmý strop místo a může podpěry přesto potřebovat, stejně jako vejce ze starší verze.

![Vpředu vejce ze dvou polovin, které se sešroubují, za ním vejce z jednoho kusu se zubatou prasklinou, vedle nich nastavení se šířkou, výškou, díly a nejširším místem.](shot:egg)

U dutých polovin a rozlomených skořápek vyřízne {{ui:shell.openWall}} průhledné buňky Voronoi skrz oba díly, zatímco prstenec spoje, spoj, klouby pantu, jazýček, ploché dno i otvor na provázek zůstanou plné. Vzor určují {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} a {{ui:shell.openWallShuffle}}; {{ui:shell.openWallSupportFree}} je zapnuté od začátku a zašpičatí každou buňku v tiskové poloze nahoru pro tisk bez podpěr. Zapnutí {{ui:shell.openWall}} vypne {{ui:prop.eggPointedCeiling}} kvůli rovnoměrné tloušťce stěny až ke špičkám (kdykoli jej můžete znovu zapnout; i vnitřek u špiček se pak vytiskne bez podpěr).

![Otevírací vejce s pantem a děrovanou Voronoi stěnou, obě poloviny vedle sebe připravené k tisku, vedle nastavení.](shot:egg-open-wall)

## Profilová tyč

{{ui:shape.profileBar}} v části {{ui:library.section.basic}} je rovná tyč s průřezem stavebního profilu, pro rámy, kolejnice a výztuhy. {{ui:prop.profileBarType}} určuje průřez: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} nebo {{ui:profileBar.insert}}.

- {{ui:prop.width}} a {{ui:prop.height}} jsou vnější rozměry průřezu, {{ui:prop.length}} je délka tyče. {{ui:prop.profileBarWeb}} je tloušťka svislé části, {{ui:prop.profileBarFlange}} tloušťka desek napříč a {{ui:prop.profileBarRadius}} zaoblí rohy mezi nimi. Nosník I, který je stejně široký jako vysoký, je nosník H. U profilu U je stojina dno a příruby jsou obě strany.
- {{ui:profileBar.c}}: jako {{ui:profileBar.u}}, jen obě strany končí krátkými lemy zahnutými dovnitř, jak se používá u kovových staveb. {{ui:prop.profileBarLipLength}} udává, jak daleko lem sahá dovnitř, měřeno zvenku; lemy jsou stejně silné jako strany ({{ui:prop.profileBarFlange}}). Profil stojí na lemech, takže se při tisku přemosťuje jen horní stěna.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} nabízí 35mm DIN lištu vysokou 7,5 nebo 15 mm. Leží na obou přírubách a {{ui:prop.profileBarHat}} je vnější rozměr zvýšené části. {{ui:prop.profileBarFlange}} nechte blízko originálu, aby klipy stále pasovaly, a {{ui:prop.profileBarWeb}} zvětšete, pokud má lišta něco nést: plast se ohne dřív než ocel.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} nabízí 20, 30 a 40 mm s drážkou na každé straně. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} a {{ui:prop.profileBarBore}} lze změnit. Drážky se u výrobců liší, proto si nejdřív změřte matice. 20 × 40 mm má na každé dlouhé straně dvě drážky a na každé krátké jednu.
- {{ui:profileBar.insert}}: zasune se od konce do drážky profilu {{ui:profileBar.slotted}} a uzavře ji zároveň s vnějškem. {{ui:prop.profileBarSize}} udává profil, ke kterému se hodí, a {{ui:prop.snapFitClearance}} je mezera na každé straně. Leží na široké straně, takže se tiskne bez podpěr. Pro jiné drážky změňte šířku, výšku a obě tloušťky.
- {{ui:prop.profileBarFill}} v nastavení profilu {{ui:profileBar.slotted}} položí vedle něj plnou tyč, která vyplní drážku až ke dnu. Sleduje velikost a délku profilu a {{ui:prop.profileBarFillPlay}} je mezera na každé straně. Zasouvá se od konce a tiskne se bez podpěr. Když profil smažete, výplň zůstane, takže ji lze vytisknout samostatně; pro další drážky ji zkopírujte.
- {{ui:prop.profileBarSnap}} je kryt, který se do drážky zaklapne zvenku: jeho dvě nožky se na obou stranách zachytí za okraje. {{ui:prop.profileBarSnapGrip}} udává, jak daleko za každý okraj sahají. Zatlačte ji od jednoho konce ke druhému; při vyjímání zasuňte mezi kryt a okraj malý šroubovák a nadzvedněte. Tiskne se vleže na krytu bez podpěr a lze ji zkrátit na libovolnou délku.
- Má-li tyč klouzat v jiném dílu, zkopírujte ji, z kopie udělejte otvor a slučte ji s dílem. {{ui:prop.profileBarClearance}} zvětší průřez otvoru na každé straně; délka zůstává, nechte tedy otvor na koncích z dílu trochu vyčnívat.

Každý profil je přesné těleso: jeho hrany můžete zaoblit i zkosit a export STEP ho tak i zapíše.

![Devět profilů vedle sebe: I, T, U, C, Z a L, DIN lišta, drážkový profil a vložka do drážky.](shot:profile-bar)

![Drážkový profil a vedle něj jeho dvě výplně: plná a krycí lišta, která se zaklapne.](shot:profile-bar-fillers)

## Vlnitý plech

{{ui:shape.corrugatedSheet}} v části {{ui:library.section.architecture}} je na střechy a stěny modelů domů, hal a kůlen. {{ui:prop.corrugatedType}} vybírá průřez: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} nebo {{ui:corrugated.seam}}.

- {{ui:prop.width}} a {{ui:prop.height}} jsou vnější rozměry průřezu, {{ui:prop.length}} běží podél vln. {{ui:prop.corrugatedThickness}} je tloušťka samotného plechu.
- {{ui:prop.corrugatedPitch}} je vzdálenost od jednoho hřebene k dalšímu. Na šířku se vždy vejde celý počet, proto se plech postaví s nejbližší roztečí, která vyjde; ukazuje ji řádek pod nastavením. Oba okraje končí naplocho: položte dva plechy vedle sebe a vzor pokračuje.
- {{ui:corrugated.rPanel}} a {{ui:corrugated.agPanel}} jsou dva plechy, kterými je opláštěna většina kovových staveb v Severní Americe. Každý začíná s poměry skutečného plechu: rozteč je u panelu R 9,6násobek výšky (12 ku 1 1/4 palce), u panelu Ag 12násobek (9 ku 3/4 palce). Udělejte plech široký na celý počet roztečí a poměry vyjdou přesně.
- Malé vlny se dají tisknout naležato. Plech s velkými vlnami postavte na konec, jinak hřebeny potřebují podpěry.

Plech je přesné těleso: můžete do něj řezat otvory a zaoblovat jeho hrany a export STEP ho tak také zapíše.

![Šest plechů vedle sebe: vlna, trapézový, žebrovaný, panel R, panel Ag a se stojatou drážkou.](shot:corrugated-sheet)

## Drahokam

{{ui:shape.gemstone}} v části {{ui:library.section.basic}} vytváří ozdobné kameny pro šperky a dekorace. {{ui:prop.gemCut}} volí jeden ze šesti brusů: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} nebo hladký {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} určuje šířku horní tabulky jako podíl šířky, {{ui:prop.gemGirdle}} tloušťku svislého okraje v milimetrech a {{ui:prop.gemCrown}} podíl výšky koruny u celého kamene.
- {{ui:prop.gemFlatBack}} je ve výchozím stavu zapnuté: seřízne spodek naplocho pro lepení a tisk bez podpor. Vypnutím získáte celý kámen se špičkou, který tiskněte s podporami nebo obrácený na tabulce.
- Pro přesné lůžko kámen duplikujte, mírně zvětšete, přepněte na otvor a seskupte se základem.

Každý brus je přesné těleso: hrany lze zaoblit a export do STEP je přesný.

![Šest brusů vedle sebe.](shot:gemstone)

## Tvarovatelný válec

{{ui:shape.shapedCylinder}} v části {{ui:library.section.basic}} je válec, jehož horní i spodní strana se může vyklenout ven nebo prohnout dovnitř, každá jinak. Při pohledu shora může být také ovál, písmeno D nebo fazole.

- {{ui:prop.shapedEdge}} je výška stěny. Nemění se, zatímco {{ui:prop.shapedTop}} a {{ui:prop.shapedBottom}} posouvají střed obou stran. Můžete také táhnout body nad středem.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} pro misku se stejnou tloušťkou, nebo {{ui:shapedBottomMode.mirror}} pro čočku.
- {{ui:prop.shapedTopRim}} a {{ui:prop.shapedBottomRim}} zaoblí hrany. {{ui:prop.shapedOpening}} z něj udělá prstenec nebo pouzdro a {{ui:prop.shapedWall}} je dokola stejná.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} a {{ui:prop.shapedFullness}} tvarují obrys: 100, 50 a 0 je obyčejný kruh nebo ovál.

Je to přesné těleso: můžete ho vydutit, použít jako otvor a zaoblit jeho hrany a export STEP ho tak i zapíše.

![Čtyři tvarovatelné válce: kopule, miska, prstenec a válec ve tvaru fazole.](shot:shaped-cylinder)

## Kuličková dráha

{{ui:shape.marbleTrack}} v části {{ui:library.section.systems}} vloží jeden díl dráhy pro kuličky. {{ui:marbleTrack.type}} je {{ui:marbleTrack.straight}} nebo {{ui:marbleTrack.curve}}; oblouk s více než 360° je spirála. Vytiskněte několik dílů a spojte je.

- {{ui:marbleTrack.slope}} určuje, jak moc dráha klesá, rovnoměrně po celé délce: 6 % je 6 mm na 100 mm. Řádek pod ním udává výškový rozdíl mezi oběma konci. Spirála je vždy dost strmá na to, aby kulička prošla pod závitem nad ní.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} pro kuličky, {{ui:marbleTrack.flat}} pro autíčka. U autíčka zadejte jeho šířku do pole {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} a {{ui:marbleTrack.wall}} určují průřez. Na obou koncích stojí svisle bez ohledu na sklon, takže k sobě pasují všechny díly se stejnými třemi hodnotami: rovné i oblouky, s kulatým i plochým dnem.
- {{ui:marbleTrack.pinHole}}: dva v každém konci. Zasuňte do nich krátké kousky filamentu 1,75 mm a spojte tak dva díly; řádek pod nastavením říká, jak jsou otvory hluboké. Pokud vaše tiskárna dělá malé otvory těsné, trochu je zvětšete.
- {{ui:marbleTrack.solid}} vyplní prostor pod dráhou, takže se tiskne bez podpěr. Tuto volbu lze zapnout do 350°; spirála podpěry potřebuje.

Když změníte nastavení, horní konec zůstane na místě. Velikost měňte v nastavení: tažením za úchyty se dráha roztáhne a její konce už k ostatním nepasují.

Chcete-li dráhu sestavit v editoru, přisuňte horní konec dalšího dílu k dolnímu konci předchozího, do stejné výšky. Je to přesné těleso: můžete zaoblit jeho hrany a export STEP ho tak i zapíše.

![Kuličkové dráhy: rovná s kulatým žlabem, rovná s plochým dnem, oblouk a spirála.](shot:marble-track)

## Pneumatiky a ráfky

{{ui:shape.tyre}} a {{ui:shape.rim}} v sekci {{ui:library.section.mechanics}} jsou dva tvary, které k sobě pasují: pro modely aut, nákladních aut a traktorů i pro vlastní malá kolečka. Oba leží naplocho, osou nahoru a vnější stranou kola navrchu.

![Pneumatika s vloženým diskem a vedle ní nastavení pneumatiky.](shot:tyre-rim)

- **Začněte předvolbou:** nabídka {{ui:wheel.preset}} obsahuje sedm hotových kol: {{ui:wheel.preset.car}}, {{ui:wheel.preset.offRoad}}, {{ui:wheel.preset.tractor}}, {{ui:wheel.preset.truck}}, {{ui:wheel.preset.balloon}}, {{ui:wheel.preset.buggy}} a {{ui:wheel.preset.slick}}. Předvolba nastaví všechny hodnoty a pneumatika s ráfkem ze stejné předvolby k sobě pasují.
- **Rozměr podle skutečné pneumatiky:** do pole {{ui:wheel.designation}} zadejte rozměr napsaný na skutečné pneumatice, například 205/55 R16, 31x10.5 R15, 335/80 R20, 7.50-16 nebo 1300x530-533, a v nastavení {{ui:wheel.scale}} zvolte měřítko svého modelu, od 1:5 do 1:160 nebo vlastní. Z obou údajů se vypočítají rozměry v milimetrech. Pole můžete také nechat prázdné a sami zadat hodnoty {{ui:wheel.diameter}}, {{ui:wheel.width}}, {{ui:wheel.rim}}, {{ui:wheel.rimWidth}} a {{ui:wheel.flange}}. Dezén, náboj a ostatní detaily se s velikostí zvětšují a zmenšují.
- **Pneumatika a ráfek jako sada:** tlačítko {{ui:wheel.addRim}} u pneumatiky nebo {{ui:wheel.addTyre}} u ráfku vloží druhý díl na místo se stejnými rozměry. Nastavení {{ui:wheel.play}} je mezera mezi nimi (na začátek 0,15 mm). Vytiskněte je zvlášť, nebo je slučte do jednoho kusu. Pro jeden kus nastavte vůli trochu pod nulu, aby se oba díly překrývaly.
- **Průřez:** nastavení {{ui:tyre.treadWidth}}, {{ui:tyre.crown}}, {{ui:tyre.shoulder}} a {{ui:tyre.sidewall}} změní pneumatiku od ploché pneumatiky osobního auta až po kulatou balonovou. Volba {{ui:tyre.hollow}} s nastavením {{ui:tyre.wall}} vytvoří dutou pneumatiku pro pružný filament.
- **Dezén:** nabídka {{ui:tyre.tread}} obsahuje silniční dezén, žebra, slick, terénní bloky, bloky do bláta a vojenské, bloky ve tvaru V, traktorové šípy a špunty. Nastavte hodnoty {{ui:tyre.treadCount}}, {{ui:tyre.treadDepth}}, {{ui:tyre.groove}}, {{ui:tyre.treadRows}}, {{ui:tyre.treadAngle}} a {{ui:tyre.treadWrap}}. Volba {{ui:tyre.treadFlip}} otočí vzor pro kolo na druhé straně vozidla.
- **Bočnice:** pole {{ui:tyre.text}} přidá na vnější bočnici vlastní vystouplý nápis. Nastavení {{ui:tyre.rings}} a {{ui:tyre.ribs}} přidají kroužky a věnec krátkých žeber. Volba {{ui:tyre.innerSide}} dá všechno troje i na vnitřní bočnici.
- **Ráfek:** nastavení {{ui:rim.style}} nabízí paprsky nebo kotouč. Nastavte hodnoty {{ui:rim.spokes}}, {{ui:rim.spokeWidth}}, {{ui:rim.spokeTaper}}, {{ui:rim.spokeTwist}} a {{ui:rim.spokeSplit}}, nebo {{ui:rim.holes}} pro plechové kolo. Nastavení {{ui:rim.dish}} dá ráfek s hlubokým límcem, {{ui:rim.ring}} beadlock kroužek nebo závěrný kruh ráfku nákladního auta.
- **Náboj a osa:** {{ui:rim.hub}}, {{ui:rim.bore}}, {{ui:rim.bolts}} na kružnici z nastavení {{ui:rim.boltCircle}} jako hlavy šroubů nebo otvory, {{ui:rim.cap}} a {{ui:rim.axle}} pro kulatou osu, osu ve tvaru D, čtyřhran nebo šestihran s nastavením {{ui:rim.axlePlay}}. Šestihran 12 mm pasuje na unašeče RC aut v měřítku 1:10.

**Tisk:** pneumatiku tiskněte naležato. Volba {{ui:tyre.treadChamfer}} zkosí spodní stranu každého bloku dezénu pod 45°, takže dezén nepotřebuje podpěry, a vnitřní bočnice zůstane hladká, takže pneumatika leží na podložce naplocho. Pro resinovou tiskárnu zkosení vypněte. Pneumatika s kulatými bočnicemi spočívá na úzkém prstenci a potřebuje podpěry pod spodní bočnicí. Okraje ráfku jsou také zkosené pod 45°. Ráfek s plochým středem se vytiskne přední stranou dolů bez podpěr. Panel pod nastaveními řekne, kdy pneumatika nebo ráfek podpěry potřebuje.

Obojí jsou přesná CAD tělesa pro export STEP. Pneumatika s více než 600 bloky dezénu nebo s nápisem delším než 16 písmen se místo toho postaví jako jemná síť. Soubor STEP přesné pneumatiky je velký, asi 10 až 40 MB, protože každý blok má vlastní plochy.

## Stupnice na panel

{{ui:shape.panelScale}} v sekci {{ui:library.section.enclosure}} vytváří dílky stupnice a vzpřímená čísla pro otočné knoflíky a posuvníky na čelních panelech elektroniky. Těleso tvoří jen dílky, volitelný oblouk a čísla bez podkladové desky (výchozí výška 0,6 mm): jako plné těleso se tiskne vystouple nebo vícebarevně na panel, přepnuté na {{ui:inspector.hole}} se zapustí nebo vyryje.

- **{{ui:panelScale.type.dial}}:** rozmisťuje dílky na kruhovém oblouku kolem knoflíku. Nastavte {{ui:panelScale.diameter}} (výchozí 24 mm) a {{ui:panelScale.angle}} (30° až 360°, mezera dole; při 360° se zdvojený koncový dílek vynechá) a volitelně zapněte {{ui:panelScale.arc}} pro spojení vnitřních konců všech dílků.
- **{{ui:panelScale.rotation}}:** (jen {{ui:panelScale.type.dial}}) otočí oblouk po směru hodinových ručiček, popisky zůstanou vzpřímené. Je-li {{ui:panelScale.angle}} 270°, začíná oblouk se 45° na 9 hodinách a končí na 6 hodinách.
- **{{ui:panelScale.type.linear}}:** klade vodorovné dílky podél svislé dráhy o délce {{ui:panelScale.length}} (výchozí 60 mm) s {{ui:panelScale.numbers}} vlevo, vpravo nebo skrytými.
- **Hodnoty a dílky:** nastavte {{ui:panelScale.from}} a {{ui:panelScale.to}} (včetně rozsahů jako 0 až 11 nebo -20 až 3), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} a {{ui:panelScale.textSize}}. Rozestup čísel se počítá z výšky písma a příliš husté dílky nebo čísla se automaticky proředí, aby se nepřekrývaly.
- **{{ui:panelScale.labels}}:** místo čísel zadejte slova oddělená čárkami, například AUX, CD, Radio, WWW pro přepínač vstupů. Každé slovo dostane hlavní dílek, hodnoty a kroky pak nejsou potřeba; prázdné místo mezi dvěma čárkami je dílek bez slova. Když pole vymažete, čísla se vrátí. Funguje v obou stylech.
- **Výřezy do panelu:** {{ui:panelScale.addShaftHole}} (výchozí válec 7 mm) nebo {{ui:panelScale.addSliderSlot}} (drážka v délce stupnice, výchozí šířka 2 mm) přidá běžný otvor zarovnaný ke stupnici, který seskupíte s čelním panelem.

Jde o přesné CAD těleso s rovinnými plochami dílků, skutečnými kruhovými oblouky a přesnými křivkami písma pro export STEP a nástroje hran.
