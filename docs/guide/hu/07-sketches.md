---
title: "Vázlatok: a körvonaltól a testig"
summary: Rajzolj egy lapos körvonalat, kerekítsd le vagy törd le a sarkait, és húzd ki vagy forgasd körbe testté.
---

Nem minden rakható össze alapalakzatokból. A saját kontúrral rendelkező alkatrészeknél, például egy konzolnál, egy fogprofilnál vagy egy vázánál előbb megrajzolod a **körvonalat**, aztán testet készítesz belőle. Erre való a vázlatmód.

## Vázlat indítása

Felül válts a {{ui:editor.modeGeometry}} nézetről a {{ui:editor.modeSketch}} nézetre. A szalag {{ui:sketch.group.create}} csoportjában három gomb áll egymás mellett aszerint, hogy mi legyen a körvonalból:

- **{{ui:sketch.extrude}}:** A körvonal felfelé húzódik ki, mint egy sütikiszúró.
- **{{ui:sketch.revolve}}:** A körvonal egy tengely körül fordul körbe, mint az esztergán. Így lesznek vázák, poharak, kúpok és minden, ami kerek.
- **{{ui:sketch.sweep}}:** A körvonal egy pálya mentén húzódik végig: egy sarkon beforduló kábelcsatorna, egy védőcső, egy gyűrű egy alakzat körül. Lásd lent: Végighúzás egy pályán.

A szerkesztő ezután egy rácsos lapot mutat. Ez a rajzfelületed.

A vázlat a munkasíkon fekszik. Ha egy test oldalára szeretnél rajzolni, például egy magasabban kezdődő körvonalhoz, előbb helyezd a munkasíkot arra a lapra a [[W]] billentyűvel (lásd [Nézet és munkasík](chapter:view-and-workplane)), majd indítsd el a vázlatot.

## Rajzolás

A szalag vázlatmódban területekre oszlik. Alább minden eszköz saját kártyát kap: mit teszel, soronként egy lépés, a nyíl után pedig mi történik ezután. A kártya jobb oldalán lévő billentyű választja ki az eszközt.

### Rajzeszközök

::: icon=line {{ui:sketch.line}} | [[1]]
= Egyenes vonalakat rajzol pontról pontra.
Kattints egymás után pontokra.
Tartsd nyomva a [[Shift]] billentyűt, hogy az új vonal 15°-os lépésekben illeszkedjen, a vízszintest és a függőlegest is beleértve.
Az [[X]] vagy az [[Y]] koppintása ehelyett pontosan vízszintesen vagy függőlegesen tartja a vonalat, amíg nem kattintasz; egy szaggatott vonal és egy felül megjelenő üzenet mutatja, és ugyanaz a billentyű újra felold.
Rajzolás közben az egérgörgő nagyít és kicsinyít. Ha forgatás közben nyomva tartod a [[Z]] billentyűt, helyette a vonal lesz kicsit hosszabb vagy rövidebb: kattanásonként 0,01 mm, a [[Shift]] billentyűvel együtt 0,1 mm.
=> Az új vonal hossza és szöge a mutatónál látszik.
Ha begépelnéd, milyen hosszú legyen, lásd [Vonalak számokkal](#vonalak-szamokkal).
> A pont, ahová kattintasz, a {{ui:inspector.snapGrid}} alatt beállított rácsra kerül, hacsak nem egy közeli sarokhoz vagy felezőponthoz illeszkedik. Nyomva tartott [[Shift]] mellett a 15°-os lépés az első: a hossz továbbra is rácslépésekben nő, a vég azonban a rácsvonalak közé is eshet.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Körívet rajzol három ponton keresztül.
Kattints az ív két végére.
Kattints egy harmadik pontra, amelyen az ív átfut.
=> A harmadik kattintásig előnézet követi a mutatót; utána az üzenet megadja a sugarat.
=> Egy meglévő pontra kattintott vég hozzákapcsolódik, így egy ív lezárhat egy körvonalat.
Az [[Esc]] elveti az eddig kattintott pontokat; egy második [[Esc]] visszatér a {{ui:sketch.select}} eszközhöz.
> Ha elkészült, az ív pontokból és görbékből álló közönséges geometria: mozgasd, vágd vagy töröld, mint bármely más vonalat.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Bézier-görbéket rajzol az egyes pontoknál kihúzható fogantyúkkal.
Kattints egy pontra, és húzd abba az irányba, amerre a vonalnak folytatódnia kell, mint az Illustrator vagy az Inkscape tolleszközével.
=> Minél messzebbre húzod, annál jobban hajlik.
=> Az új pontig tartó szakasz húzás közben vele hajlik, így látod, mit kapsz.
=> Elengedés után a mutatóhoz futó szaggatott vonal is hajlik: megmutatja a következő szakaszt úgy, ahogy egy kattintás rajzolná meg.
> A Tinkercadből jössz, és csak pontokra kattintanál? Használd a {{ui:sketch.smooth}} eszközt.
> Az első szakasz csak akkor hajlik az elején, ha az első pontnál is húzol. Ha csak rákattintasz, a vonal egyenesen indul belőle; ha később hajlítanád meg, jelöld ki a pontot a {{ui:sketch.select}} eszközzel, és húzd a fogantyúját.
> Egy olyan pont, amelyre csak kattintasz, semmit sem húz: két kattintott pont között a vonal egyenes marad, mint a Tinkercadben. A fogantyúi azért megjelennek, így később meghajlíthatod.
> Ha a Rajzolás csoportban be van kapcsolva a {{ui:sketch.bezierSplit}} ([[8]]), az újonnan húzott Bézier-pontok rögtön szétválasztott fogantyúkat kapnak: húzás közben még mindkettő szimmetrikusan nyúlik ki, utána mindkét oldal külön állítható, és a layerling megjegyzi a kapcsolót.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Lágy, folyamatos görbét vezet a kattintott pontokon keresztül.
Kattints egymás után pontokra.
=> Folyamatos útvonalat fektet a kattintott pontokon át.
> Egy nyitott vonal két végén a görbe egyenesen a következő pont felé tart, ezért az első és az utolsó szakasz kevésbé hajlik, mint a többi. Ha valamelyiket jobban hajlítanád, jelöld ki a végpontját a {{ui:sketch.select}} eszközzel, és húzd a fogantyúját. Zárt körvonalban minden pont egyformán hajlik.
:::

::: Vonal lezárása vagy befejezése
A körvonal lezárásához a végén kattints újra az első pontra.
Ha a vonalláncot a körvonal lezárása nélkül fejeznéd be, kattints jobb gombbal a mutató mozgatása nélkül, vagy kattints duplán az utolsó pontra.
Az [[Esc]] is befejezi a láncot, és az eszköz aktív marad a következő vonalhoz; egy második [[Esc]] visszatér a {{ui:sketch.select}} eszközhöz.
Ha a lánc közepén átváltasz a {{ui:sketch.line}}, {{ui:sketch.bezier}} vagy {{ui:sketch.smooth}} eszközre, a vonal az utolsó ponttól folytatódik.
=> Test csak **zárt** körvonalból lesz.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Szabadkézi vonásokat rajzol, amelyek szerkeszthető pontokká és görbékké alakulnak.
Rajzolj tollal, ujjal vagy egérrel, mint a papíron.
=> Amikor felemeled, a vonal közönséges pontokká válik: sarok ott, ahol élesen fordult, közöttük sima pontok, csak annyi, amennyi az alakhoz kell, így mindegyik utólag húzható.
Finom részletekhez nagyíts: minél közelebbről nézed, annál pontosabban követi a vonal a kezed.
=> Az a vonal, amely ott ér véget, ahol kezdődött, körvonallá zárul, amelyből test lehet; a nyitott vonal vonal marad, a {{ui:sketch.stroke}} számára vagy pályaként, amely mentén végighúzható.
Kezdj vonalakon vagy egy sablonképen, hogy kézzel rajzolj át egy képet.
Kezdj vagy fejezz be egy vonást egy nyitott végen, hogy azt a vonalat folytasd, így egy alak több vonással is megrajzolható.
> A vonás nem igazodik a rácshoz, hogy a kezedet kövesse. Egy pont, amelyet utána húzol, viszont ráilleszkedik, hacsak a {{ui:inspector.snapGrid}} nincs kikapcsolva.
:::

> Amíg nincs folyamatban vonalrajzolás, az [[1]]–[[5]] billentyűk rajzeszközt választanak, a [[6]]–[[8]] billentyűk pedig ki- és bekapcsolják a {{ui:sketch.construction}}, a {{ui:sketch.fromMiddle}} és a {{ui:sketch.bezierSplit}} opciót; vonalrajzolás közben a számjegyek a vonal hosszát adják meg (lásd lent). A {{ui:sketch.select}} eszközzel és kijelölt vonalakkal vagy pontokkal az [[1]]–[[3]] billentyűk inkább megváltoztatják őket: az [[1]] egyenessé teszi a vonalakat és sarokká a pontokat, a [[2]] görbévé alakítja a vonalakat, a [[3]] pedig simává teszi a pontokat. [[8]] a kijelölt simított pontok fogantyúit választja szét. Kijelölés nélkül ugyanúgy az eszközt választják.

> Vonal, görbe vagy ív rajzolása közben a nyílbillentyűk egy rácslépéssel mozgatják a következő pontot ([[Shift]] nagyobb lépés, [[Alt]] finom lépés), a szokásos előnézeti vonallal, hosszal és szöggel; az [[Enter]] ott teszi le a pontot, az egér megmozdítása pedig visszaadja az irányítást a mutatónak.

### Alakzatok

::: {{ui:sketch.addShape}}
= Kész körvonalat helyez el, például téglalapot, kört, sokszöget vagy csillagot.
Válassz egy kész körvonalat: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (lyukakkal ellátott tárcsa), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, egy {{ui:sketch.polygon}} vagy egy {{ui:sketch.star}}.
Kattints rá, hogy a mutatóval vihesd, majd kattints oda, ahová tenni szeretnéd (ha a {{ui:workspace.cruise}} ki van kapcsolva, a vázlat origójába kerül; az [[Esc]] megszakítja), vagy húzd a menüből a kívánt helyre. Az új alakzat rögtön kijelölve marad.
A menü alján az {{ui:sketch.polygonSides}} a sokszög oldalainak és a csillag ágainak számát adja meg, a {{ui:sketch.starInner}} pedig azt, hogy a csillag völgyei milyen mélyen nyúljanak be a közepe felé (a külső sugár 10–90 százaléka).
=> Mindkettő a következőként hozzáadott alakzatra vonatkozik.
=> Mint minden vázlatalakzat, utána közönséges sarokpontok, így egyenként mozgathatod, kerekítheted vagy törheted le őket.
> A téglalap a beállítások {{ui:workspace.shapeDefaults}} részében a dobozhoz megadott szélességgel és mélységgel indul, a kör és az ellipszis az ottani henger szélességével; saját alapérték nélkül, és a többi alakzatnál, 20 mm-esek.
:::

::: {{ui:sketch.importSvg}}
= SVG-fájlt importál a vázlatba vonalakként és görbékként, valós méretben.
Hozz be egy SVG-fájlt közvetlenül a vázlatba vonalakként és Bézier-görbékként a {{ui:sketch.group.draw}} csoportból – zárt körvonalak és nyitott vonalak egyaránt működnek, a fájlban megadott méretben. Ha a fájl milliméterben, centiméterben, hüvelykben vagy pontban adja meg az oldalméretét (`width="14.9906mm"`), ahogy a CorelDRAW, az Illustrator és az Inkscape exportjai teszik, pontosan ezt a méretet kapod, bármilyen finom is a fájl saját koordinátarácsa; az ilyen méret nélküli fájlban egy egység egy milliméternek számít.
Válaszd a {{ui:sketch.importSvgConstruction}} lehetőséget, ha az összes importált vonalat egy lépésben segédvonalként szeretnéd behozni, készen a pálya menti húzáshoz.
=> Az importált vonalak kijelölve maradnak, így azonnal mozgathatod, méretezheted vagy elhelyezheted őket, és a [[Ctrl]]+[[Z]] egyetlen lépésben visszavonja az egész importálást.
:::

::: Egymást átfedő körvonalak
Tolj egymásra két zárt körvonalat.
=> Két test marad, amelyek a 3D szerkesztőben egyesülnek; az átfedés nem lyuk.
=> A mozgatás nem köti össze a vonalakat ott, ahol keresztezik egymást, így az alakzatokat újra széthúzhatod.
Ha viszont egy vonalat másokon keresztül rajzolsz, a layerling minden kereszteződésbe pontot tesz.
> Lyuk csak olyan körvonalból lesz, amely teljesen egy másikon belül fekszik.
:::

### Kijelölés és módosítás

::: icon=select {{ui:sketch.select}}
= Pontokat, vonalakat és körvonalakat jelöl ki, mozgat, méretez át és forgat.
Kattints egy pontra vagy vonalra, és húzd a mozgatásához.
Egy zárt körvonalon belül kattintva az egész körvonalat kijelölöd; egy lyukon belül a lyukat választja ki.
=> Azonnal húzhatod vagy átméretezheted.
Tartsd nyomva a [[Shift]] billentyűt és kattints egy pontra, vonalra vagy zárt körvonalra, hogy hozzáadd a kijelöléshez vagy kivedd belőle, így többet is mozgathatsz együtt.
Üres terület fölött keretet húzva mindent kijelölsz, ami benne van; húzás közben nyomva tartott [[Shift]] billentyűvel a kijelöléshez adja hozzá.
Húzz egy vonalat, hogy a két végénél fogva mozgasd, vagy az egész kijelölést, ha annak része.
A nyílbillentyűk egy rácslépéssel mozgatják a kijelölést, [[Shift]] billentyűvel együtt nagyobbal.
Húzás közben nyomva tartott [[Shift]] billentyűvel a mozgás egy tengelyen marad.
Húzás közben koppints az [[X]] vagy az [[Y]] billentyűre, hogy a mozgás elengedésig azon a tengelyen maradjon; ugyanaz a billentyű újra felold.
Húzás közben forgasd az egérgörgőt, hogy a húzott elem egy lépéssel tovább haladjon a húzás irányában; amit a görgő hozzáad, megmarad, amíg el nem engeded.
:::

::: A kijelölés körüli keret
Húzz egy sarokfogantyút a szélesség és a magasság együttes változtatásához; tartsd nyomva a [[Shift]] billentyűt az arányok megtartásához, és az [[Alt]] billentyűt a középpont körüli átméretezéshez (a [[Shift]] billentyűvel együtt is).
Húzz egy oldalfogantyút, hogy csak egy irányt változtass ([[Alt]] billentyűvel a középpont körül szimmetrikusan).
Kattints a szélesség vagy a magasság címkéjére új méret begépeléséhez, összegként („60+12,5”) vagy százalékban („150%”) is.
Húzd a sarkokon túli ívelt nyilakat, hogy a közepe körül forgasd az egész kijelölést.
=> A mutató fölötti szám a szöget mutatja; nyomva tartott [[Shift]] billentyűvel 15°-os lépésekben mozog.
=> Forgatás közben megjelenik egy gyűrű: ha a mutató benne van, a forgatás 22,5°-os lépésekben illeszkedik, kívüle egész fokokban halad, a rácstól függetlenül.
Az [[R]] minden lenyomásra 45°-kal forgat el egy egész zárt körvonalat.
Forgasd az egérgörgőt, miközben egy fogantyút tartasz, hogy a kijelölés egy lépéssel nagyobb vagy kisebb legyen, vagy egy lépéssel tovább forduljon. Forgatáskor egy rovátka 0,1°, [[Ctrl]] billentyűvel 0,01°, így a fok törtrészei is beállíthatók.
:::

::: A vázlat feletti sáv
A {{ui:sketch.keepProportions}} [[Shift]] nélkül is megtartja az arányokat: a sarkok és az oldalak ilyenkor mindkét irányba egyformán nyújtanak, egy begépelt szélesség vagy magasság pedig a másikat is megváltoztatja.
=> A layerling megjegyzi a kapcsolót.
Az X és Y mező mutatja, hol van a kijelölés közepe, a munkaterület mértékegységében, a vázlat origójától. Írj be egy értéket, hogy pontosan oda kerüljön, például egy furat 12 mm-re a középtől. Az Y felfelé nő, mint a 3D szerkesztőben.
Két vagy több kijelölt körvonalnál a sáv igazítja őket: balra, középre vagy jobbra, illetve felülre, középre vagy alulra, a mindegyik körüli keret szerint.
=> Minden körvonal egészben mozog, és megtartja az alakját; mindkét irányban középre igazítva két körből gyűrű lesz.
:::

::: Körvonal zárolása | [[Ctrl]]+[[L]]
Kattints a sávban a {{ui:sketch.lockOutline}} gombra a kijelölt körvonal zárolásához, mint egy zárolt testet a 3D szerkesztőben.
=> Nem mozgatható, nem méretezhető át, nem forgatható és nem módosítható többé. A vonalai halványabbak, a pontjai szürkék, a keret fogantyúi pedig szürkék lesznek és nem reagálnak.
=> A sarkaiban továbbra is kezdődhetnek vonalak.
=> Igazításkor a zárolt körvonal a helyén marad, a többi hozzá igazodik.
A feloldáshoz kattints a sarkában lévő lakatra, amíg ki van jelölve, vagy kattints a {{ui:sketch.unlockOutline}} gombra.
:::

::: icon=refine {{ui:sketch.refine}}
= Pontokat ad egy vonalhoz vagy eltávolítja őket, miközben a körvonal zárva marad.
Kattints egy szakaszra pont hozzáadásához.
=> Az eszköz kiválasztva marad, így egymás után több pontot is hozzáadhatsz.
A {{ui:sketch.select}} eszközzel egy vonalra duplán kattintva is pont kerül oda.
Kattints egy pontra az eltávolításához.
=> A layerling összeköti a két szomszédját, így a körvonal zárva marad.
=> Egy kereszteződésnél, például ahol egy vonal átvág egy kört, az egyenesen továbbfutó oldalak kapcsolódnak össze: ív az ívvel, vonal a vonallal, és a kör kerek marad.
:::

::: icon=erase {{ui:sketch.erase}}
= Eltávolítja a kattintott vagy kijelölt pontokat, vonalakat és ívrészleteket.
Kattints egy pontra vagy vonalra az eltávolításához.
Húzz ablakot több elem fölé, hogy mindent eltávolíts benne.
Ha ki van jelölve valami, a gomb törli a kijelölést.
Ha egy körnek csak egy darabját távolítanád el, mondjuk egy lekerekített sarokhoz, kattints pontosan arra az ívdarabra két pont között.
=> A többi megmarad.
:::

::: Rés bezárása
Húzd az egyik nyitott véget a másikra, például egy hatszög egyik oldalának törlése után.
=> Odailleszkedik, és a kettőből egy pont lesz, így a körvonal ismét zárt.
:::

::: icon=image {{ui:sketch.addImage}}
= Sablonképet helyez a vázlat alá az átrajzoláshoz.
Tegyél egy sablonképet a vázlat alá, hogy átrajzold, lásd [Kép mint minta](#kep-mint-minta).
:::

### Vágólap és előzmények

::: Másolás, beillesztés, duplikálás, törlés
A {{ui:editor.tool.copy}}, a {{ui:editor.tool.paste}}, a {{ui:editor.tool.duplicate}} és a {{ui:editor.tool.delete}} a kijelölt pontokon, vonalakon és képeken működik, mint a 3D szerkesztőben; a [[Ctrl]]+[[X]] kivág.
=> A beillesztett és a duplikált geometria legalább 10 mm-es hézaggal, az illesztőrács egész lépéseiben az eredeti mellé kerül, egy szabad helyre, ahol nem ér hozzá meglévő vonalhoz, így sosem kapcsolódik ahhoz, ami már ott van.
=> Kijelölve marad, így azonnal a helyére húzhatod.
=> Ha a másolatot a kívánt helyre akarod tenni, jelölj ki több részt (vagy egy mintaképet), tartsd lenyomva az [[Alt]] billentyűt (Macen [[Option]]), és húzd valamelyik vonalukat, a keretük belsejét vagy a képet. Az egyedül kijelölt vonal ettől a húzástól inkább meggörbül.
=> Ha ezután megnyomod a [[Ctrl]]+[[D]] billentyűket, a következő másolat ugyanannyival megy tovább ugyanabba az irányba, mint a 3D-szerkesztőben: egy húzás és néhány lenyomás egy egész sort ad. Ugyanez érvényes arra a másolatra is, amelyet a duplikálás után mozgattál el. Az ilyen másolatok más vonalakhoz is hozzáérhetnek, vagy keresztezhetik őket. Amint mást jelölsz ki, vagy elforgatod vagy átméretezed a másolatot, a következő megint szabad helyre kerül.
A {{ui:sketch.undo}} és a {{ui:sketch.redo}} egy lépést visszalép, illetve újra előrelép.
:::

### Jegyzetek

::: {{ui:editor.tool.note}} | [[N]]
Kattints a {{ui:sketch.viewControls}} alatt a {{ui:editor.tool.note}} gombra, majd kattints oda, ahová a jegyzet kerüljön: bárhová, akár egy vonalra is.
A tűt húzva elmozdíthatod; egy kattintás a tűre összecsukja a kártyát.
=> A vázlat jegyzetei a testéhez tartoznak: a 3D nézetben a kihúzott vagy végighúzott test tetején és a forgatott test megrajzolt profilján ülnek, és vele együtt mozognak.
=> A vázlat újbóli megnyitása a test összes jegyzetét mutatja, a 3D-ben elhelyezetteket is.
A {{ui:sketch.undo}} egy jegyzetet ugyanúgy visszavon, mint egy vonalat, a {{ui:sketch.cancel}} pedig elveti a jegyzetek változásait.
> Bővebben a [Mérés és jegyzetek](chapter:measuring-and-notes) fejezetben.
:::

### Nézet és méretek

::: A nézet mozgatása
Mozgasd a középső egérgombbal, vagy a [[Shift]] vagy a [[Ctrl]] és a jobb egérgomb együttes használatával, mint a 3D szerkesztőben. A bal gombbal húzva, a [[Ctrl]] lenyomva tartása mellett is mozgathatod.
Középső egérgomb nélkül, például egy laptop érintőpadján, a {{ui:camera.controls}} {{ui:camera.showScrollbars}} gombja a vázlatnak ugyanazt a két görgetősávot adja, mint a 3D szerkesztőben: egyet alul, egyet a jobb szélen.
Ha semmi sincs kijelölve, a [[Ctrl]] és a nyílbillentyűk is eltolják: lenyomásonként a nézet tizedével, a [[Shift]] billentyűvel együtt a felével; a vázlat arra mozdul, amerre mutatnak.
A [[Home]] újra az egész munkasíkot mutatja, az [[F]] a kijelölésre nagyít (kijelölés nélkül ugyanazt teszi, mint a [[Home]]), a [[+]] és a [[−]] pedig nagyít és kicsinyít, mint a 3D szerkesztőben.
Ha semmi sincs kijelölve, egy üres helyre duplán kattintva a nézet közepére csúsztatod.
> A beállításokban a {{ui:workspace.doubleClickCentersView}} kapcsolja ki a dupla kattintást.
:::

= {{ui:sketch.showMeasurements}} elrejti és megjeleníti a vonalhosszakat, szögeket és pontkoordinátákat a vázlatban.

::: Méretek
Kattints egy vonalra vagy egy pontra.
=> A vázlat megmutatja a vonal hosszát, egy pontnál pedig az ott találkozó vonalak hosszát.
A bal oldali nézetsávon lévő {{ui:sketch.showMeasurements}} gomb elrejti és megmutatja ezeket a méreteket, ha útban vannak, például görbék alakítása közben. Ha a mutató egy ponton áll, mellette egy kis címke mutatja a pont X és Y értékét, a munkaterület mértékegységében, a vázlat origójától, és húzás közben követi a pontot; a gomb ezt a címkét is elrejti.
A bal oldali nézetsávon lévő {{ui:camera.tapeTools}} két pont közötti távolságot mér; elrejtett méreteknél is tovább működik.
:::

![Egy L alakú körvonal. A kijelölt sarokpontnál, bal felül, a két vonal hossza milliméterben, a köztük lévő szög pedig fokban látszik.](shot:sketch-outline)

::: Hossz begépelése
Kattints egy egyenes vonal méretcímkéjére, és gépeld be a hosszt.
Az [[Enter]] alkalmazza, az [[Esc]] elveti.
=> A vonal megtartja az irányát, a kezdőpontja a helyén marad, a másik végén lévő vonalak pedig követik. Ha egy végpont van kijelölve, az mozdul el.
Az [[Alt]]+[[Enter]] ehelyett a közepe körül mindkét irányba megnöveli a vonalat.
=> Görbéken a címke csak a hosszt mutatja.
:::

## Vonalak számokkal

Ha a {{ui:sketch.line}} vagy a {{ui:sketch.smooth}} eszközzel letetted az első pontot, egyszerűen gépelj be egy számot: a vonal mellett két mező nyílik meg, a {{ui:sketch.typedLength}} a munkaterület mértékegységében és a {{ui:sketch.typedAngle}} fokban. A [[<]] vagy a [[Tab]] a szögre lép, így az „50<30” egy 50 mm hosszú, 30°-os vonalat ad, mint az AutoCAD-ben. Az [[Enter]] leteszi a pontot, és azonnal begépelheted a következő vonalat; az [[Esc]] bezárja a mezőket anélkül, hogy a vonalláncot befejezné.

A szöget jobbról, az óramutató járásával ellentétesen számolja: 0° jobbra, 90° felfelé, 180° balra, 270° lefelé. Ha üresen hagyod, a vonal a mutatót követi, így csak a hosszt adod meg, az irányt pedig egérrel mutatod. Az olyan összegek, mint a „40+12,5”, mindkét mezőben működnek. Ha a pont túl messze kerülne a tárgyasztalon kívülre, a mező ezt jelzi, és másik értékre vár.

## Egyenes oldal görbítése

Jelölj ki egy egyenes vonalat, és kattints a megjelenő sávon a {{ui:sketch.curveLine}} gombra: az oldal görbévé hajlik, mint a Tinkercadben, és megmutatja a két fogantyúját. Húzd őket a görbe alakításához; minél kijjebb áll egy fogantyú, annál erősebb a hajlás. A mutató alatt a fogantyú narancssárga lesz, és a közvetlenül mellé eső kattintást is elkapja, így az alatta lévő mintakép nem mozdul el véletlenül. Az {{ui:sketch.straightenLine}} újra egyenessé teszi az oldalt. Egy kijelölt pontot a {{ui:sketch.smooth}} gombbal tehetsz kereknek: saját fogantyúkat kap, a mellette lévő vonalak pedig görbék lesznek. Ha három vagy több pont van kijelölve, a sávon a {{ui:sketch.curveThroughPoints}} egyetlen sima görbét fektet az elsőtől az utolsóig, minden közbülső ponton át, ahogy a {{ui:sketch.smooth}} eszköz rajzolja; a két végen túli vonalak változatlanok maradnak. Más programokban ennek „Fit curve” vagy „Fit point spline” a neve. A különbség: a {{ui:sketch.curveLine}} minden kijelölt oldalt külön hajlít, és megtartja a köztük lévő sarkokat, így egy oldalon lévő ívhez való; a {{ui:sketch.curveThroughPoints}} egyetlen görbét vezet át a pontokon sarkok nélkül, így egy átrajzolt, recés szél simításához való. Kattints egy fogantyúra, és az kivilágosodik: a nyílbillentyűk ekkor egy rácslépéssel, a [[Shift]] billentyűvel nagyobb lépéssel mozgatják, így pontosan beállíthatsz egy görbét. A sávban lévő {{ui:sketch.flipCurve}} a görbe oldal ívét a végpontjait összekötő egyenes másik oldalára teszi, ha rossz irányba domborodik. {{ui:sketch.splitHandles}} egyetlen visszavonási lépésben választja szét egy kijelölt ívpont vagy több kijelölt pont és vonal fogantyúit az alak megváltoztatása nélkül; a fogantyú nélküli éles sarkok és a zárolt pontok érintetlenek maradnak.

A pont az alakjával mutatja a fajtáját: a **kör** sima pont, a **négyzet** olyan pont, amelynek fogantyúi külön mozognak (osztott fogantyúk), a **rombusz** fogantyú nélküli sarok.

A {{ui:sketch.select}} eszközzel az [[Alt]] és egy kattintás egy ponton a sarkot simított ponttá, a simított vagy szétválasztott pontot pedig ismét sarokká alakítja. Ha egy fogantyú megfogásakor lenyomva tartod az [[Alt]] billentyűt, a két fogantyú szétválik, és csak az az oldal mozog. A [[8]] a kijelölt simított pontok fogantyúit választja szét.

A {{ui:sketch.select}} eszközzel tartsd lenyomva az [[Alt]] billentyűt, és húzz egy vonalat bárhol, hogy egy egyenes oldalt közvetlenül görbévé hajlíts vagy egy meglévő görbét élő előnézettel átformálj; a végpontok helyben maradnak, a fogantyúk automatikusan igazodnak (a simított pontokon egy egyenesben maradnak). Elengedéskor egyetlen visszavonási lépésként mentődik, az [[Esc]] megszakítja, a sima húzás pedig továbbra is mozgatja a vonalat.

Az értékek be is írhatók. Egy kijelölt pont a sávban {{ui:sketch.selectionX}} és {{ui:sketch.selectionY}} mezőt mutat: hol van, a munkaterület mértékegységében, a vázlat origójától, az Y felfelé nő. Kattints egy fogantyúra, és a sáv helyette {{ui:sketch.handleX}} és {{ui:sketch.handleY}} mezőt mutat: hol van a fogantyú a saját pontjától. Sima pontnál a szemközti fogantyú vele fordul. Add a másik oldalon a megfelelő fogantyúnak ugyanazt az Y-t és ellentétes előjelű X-et, és a görbe pontosan tükrözve jön ki; a {{ui:sketch.mirror}} egy egész felet tükröz egyszerre.

Két egyenes vonal összeigazításához jelöld ki azt, amelyiknek fordulnia kell, kattints a sávban a {{ui:sketch.makeParallel}} vagy a {{ui:sketch.makePerpendicular}} gombra, majd a másik vonalra. A kijelölt vonal az egyik vége körül elfordul, amíg párhuzamos vagy merőleges nem lesz a másikra, bármilyen szögben, és megtartja a hosszát; a másik vonal a helyén marad. Egy zárt körvonal egyenes oldalán az egész alakzat elfordul e végpont körül, így megőrzi az alakját, kivéve ha a másik vonal ugyanannak az alakzatnak az oldala: akkor csak a kijelölt oldal fordul el. Ha a két vonal egy sarokban találkozik, a sarok körül fordul. Ez egyszeri lépés: semmi sem marad összekapcsolva, így utána bármelyik vonal szabadon mozgatható.

![Az L alakú körvonal alsó oldala görbévé hajlítva, a két végén a fogantyúival.](shot:sketch-curve)

## Szögek leolvasása és begépelése

Kattints egy olyan sarokpontra, ahol **két egyenes vonal** találkozik: a hosszak mellett a layerling fokban mutatja a köztük lévő **szöget** is, egy kis ívvel. Zárt körvonalon ez az alakzaton belüli szög, így egy behorpadás 180° fölötti értéket mutat. Kattints az értékre, és gépelj be új szöget. A két vonal közül az egyik ilyenkor a sarok körül fordul, és megtartja a hosszát, a másik a helyén marad. A forduló vonal szaggatottan rajzolódik; a [[Tab]] a másikra vált, az [[Enter]] alkalmazza, az [[Esc]] elveti. Ami a forduló vonal túlsó végén lóg, az vele megy.

A zárolt pont a helyén marad, és a beírt érték ehhez igazodik: a hossz a vonal szabad végét mozgatja, a szög pedig azt a vonalat fordítja, amelynek túlsó vége szabad. Egyetlen pont is zárolható: jelöld ki, és nyomd meg a [[Ctrl]]+[[L]] billentyűt. Így sarokról sarokra pontossá teheted a körvonalat: zárolj egy sarkot, írd be a következő vonal hosszát és szögét, zárold a végét, és folytasd.

Egy pont mozgatása három szöget változtat meg: magánál a pontnál és a vonalai túlsó végén lévő két szomszédos saroknál. Ezért a layerling ezt a kettőt is mutatja, és mindkettő kattintható és begépelhető. Így állíthatod be például a bal alsó sarkot 75,5°-ra, miközben a bal felső pont, amely ehhez elmozdul, ki van jelölve. Itt is számolhatsz, pl. „90-14,5”.

Egy sarok nem mutat szöget, ha egy görbe találkozik vele, vagy ha kettőnél több vonal találkozik ott. A bal oldali nézetsávon lévő {{ui:sketch.showMeasurements}} gomb a hosszakkal együtt a szöget is elrejti.

## Sarkok lekerekítése vagy letörése

= {{ui:sketch.chamferCorner}}: ferdén lemetszi a körvonal egyik sarkát.
= {{ui:sketch.filletCorner}}: a beállított sugárral lekerekíti a körvonal egyik sarkát.

Kattints egy sarokpontra, és válaszd a {{ui:sketch.filletCorner}} vagy a {{ui:sketch.chamferCorner}} lehetőséget. Egy kis mező jelenik meg a {{ui:sketch.filletRadius}} vagy a {{ui:sketch.chamferDistance}} számára. Add meg a méretet, és erősítsd meg a pipával. Ez két egyenes vonal közötti sarkoknál működik. A mező a legutóbb használt mérettel indul, külön a lekerekítéshez és a letöréshez, így a következő sarok egy kattintással és [[Enter]] billentyűvel ugyanazt kapja.

Egyszerre több sarok is megy: jelöld ki őket [[Shift]] billentyűvel és egy-egy kattintással, vagy húzz köréjük keretet, és válaszd a megjelenő sávon a {{ui:sketch.filletCorner}} vagy a {{ui:sketch.chamferCorner}} lehetőséget. Mindegyik ugyanazt a sugarat vagy távolságot kapja. Ahol két kijelölt saroknak közös oldala van, mindegyik legfeljebb 45%-ot vehet el belőle, így egy körben lekerekített téglalap minden sarkán egyforma lesz. Azok a pontok, amelyek nem két egyenes vonal közötti sarkok, kimaradnak, és az üzenet megmondja, hány. Egy egész alakzat köré húzott keret vagy egy kattintás a belsejébe a sarkait és a vonalait együtt jelöli ki, és a sáv ilyenkor a saroklehetőségek mellett az összes kijelölt vonalhoz kínálja a {{ui:sketch.curveLine}} és az {{ui:sketch.straightenLine}} parancsot.

![A bal felső sarok 12 mm-es sugárral lekerekítve.](shot:sketch-fillet)

## Tükrözés

= A kijelölt pontok és vonalak másolatát tükrözi függőleges vagy vízszintes tengelyre, illetve egy egyenes vonalra.

Jelölj ki pontokat és vonalakat (kattintással, [[Shift]]+kattintással vagy keret húzásával), és kattints a sávban a {{ui:sketch.mirror}} gombra. Ezután válassz tengelyt: a {{ui:sketch.mirrorLeftRight}} a lap közepén átmenő függőleges tengelyre tükröz, a {{ui:sketch.mirrorTopBottom}} a vízszintesre, a {{ui:sketch.mirrorAcrossLine}} pedig a vázlat egy egyenes vonalára, amelyre utána kattintasz. A másolat a másik oldalra kerül, az eredeti marad; semmi sincs összekötve, így mindkettőt külön módosíthatod. A tengelyen lévő pontok közösek, ezért a félkörvonal, amelynek végei a tengelyen vannak, zárt körvonallá válik: rajzold meg egy konzol felét, jelöld ki, tükrözd, és készítsd el a testet. Jó tengely a segédvonal. Az [[Esc]] megszakítja.

## Segédvonalak

A segédvonal segít a pontok elhelyezésében anélkül, hogy a test része lenne. Szaggatottan rajzolódik, és sosem számít körvonalnak: akármilyen messzire túlhúzhatod az alakzaton, a test nem nő.

- Kapcsold be a {{ui:sketch.group.draw}} csoportban a {{ui:sketch.construction}} ([[6]]) gombot. Az új vonalak, a méret szerint begépeltek is, ezután segédvonalak lesznek. A gomb visszavált a normál vonalakra.
- Egy már megrajzolt vonal akkor lesz segédvonal, ha rákattintasz, és a {{ui:sketch.makeConstruction}} lehetőséget választod. A {{ui:sketch.makeSolid}} újra normál vonallá teszi. Ez több kijelölt vonalra vagy egy teljes kijelölt alakzatra is működik (húzz keretet vagy nyomd meg a [[Ctrl]]+[[A]] billentyűt): egy kattintás egyetlen visszavonási lépésben átalakítja az összes kijelölt vonalat. Ha egy segédvonal egyik végétől a másikig normál vonalat rajzolsz, az átveszi a helyét.
- Az új pontok oda illeszkednek, ahol egy segédvonal keresztez egy másik vonalat – ezt egy kék gyűrű jelzi –, valamint a segédvonal végeihez. Így tehetsz egy sarkot egy felezőpontra, egy éltől adott távolságra vagy egy kereszteződésre, számolás nélkül.
- Az új pontok a vázlat minden egyenes vonalának felezőpontjához, minden kör és lekerekített sarok középpontjához, valamint egy alul látható doboz oldalainak felezőpontjaihoz is illeszkednek. Egy éppen húzott pont figyelmen kívül hagyja a saját vonalai felezőpontját.
- Egy húzott kijelölés a közepével és a saját pontjaival is illeszkedik: a többi vonal végére, sarkára és felezőpontjára, körök és más zárt körvonalak középpontjára, segédvonalak kereszteződésére, valamint egy alatta lévő test sarkaira esik; kék gyűrű mutatja, hová. A {{ui:sketch.addShape}} menüből vitt vagy behúzott alakzat a közepével szintén ezekre a pontokra illeszkedik. Tartsd nyomva az [[Alt]] billentyűt, ha csak a rácson maradnál.
- A(z) {{ui:sketch.fromMiddle}} ([[7]]) a(z) {{ui:sketch.group.draw}} csoportban a közepétől rajzol egy vonalat: előbb a közepére kattints, majd a végére, és a vonal ugyanakkora hosszan fut a másik oldalra is. A közép saját pont lesz. Kattints újra a gombra, hogy normál vonalakat rajzolj.
- A segédvonal nem vágja szét a körvonalat ott, ahol keresztezi. Forgatásnál a tengelytől jobbra is lehet.

## Test készítése belőle

Kihúzásnál a felső sávban már előre beállíthatod a {{ui:sketch.extrudeHeight}} értékét (alapból 10 mm; meglévő test szerkesztésekor a jelenlegi magassága látszik ott). Kattints a {{ui:sketch.finishSketch}} gombra. A körvonal testként áll a munkasíkon. A beállításaiban úgy változtatod a magasságát, a színét és minden mást, mint bármely más alakzatnál. Ha átméretezed, a layerling egy pillanattal később újra felépíti a vázlatból, és a vázlat vele nő. Így pontos test marad, amely élletörést és lekerekítést is fogad, és amikor legközelebb szerkeszted, a vázlat olyan méretű, mint a test.
Az üres vázlatot a {{ui:sketch.finishSketch}} egyszerűen bezárja, ahogy a {{ui:sketch.cancel}} is. Ha megnyitottad egy test vázlatát, és mindent töröltél belőle, a {{ui:sketch.finishSketch}} eltávolítja a testet; a Visszavonás visszahozza. Ha a körvonal nincs lezárva, az üzenet ezt jelzi, és a nyitott végek piros karikát kapnak, amíg a vázlatot meg nem változtatod.

Egy vázlatban több körvonalból egyetlen test lesz; a(z) {{ui:editor.tool.ungroup}} vagy a(z) {{ui:inspector.separateParts}} mindegyik körvonalból önálló testet készít. Ezt érdemes az élek lekerekítése előtt megtenni, hogy minden résznek megmaradjon a saját vázlata.

Minden zárt körvonalnak egyértelműnek kell lennie. Ha három vagy több vonal úgy találkozik, hogy ez nem derül ki, például egy téglalap két sarkát egy második út is összeköti, a(z) {{ui:sketch.finishSketch}} semmit sem épít: ezek a pontok pirossal be vannak karikázva, amíg ott nem törlöd a felesleges vonalakat. Két körvonal, amely csak egy ponton osztozik, rendben van. A zárt körvonalhoz nem tartozó vonalak, például egy kilógó vég, nem részei a testnek, és az üzenet megmondja, hány volt. A hossz nélküli oldal, amely egy pontnak a szomszédjára húzásakor marad, egyszerűen eltűnik.

= {{ui:sketch.showPartEdges}} vált a többi test összes élének megjelenítése a vázlatsíkon, csak halvány körvonalak vagy teljes elrejtés között.

Ha a munkasík egy test oldalán fekszik, úgy rajzolsz, ahogy arra az oldalra nézel: ami a vázlatban fent van, az a kész testen is fent lesz. A test halvány körvonala a vázlatnézetben mutatja, hol áll. Ha a munkasík átvág egy testen, a vázlatnézet helyette ennek a vágásnak a körvonalát mutatja, így egy üreges test gyűrűként jelenik meg, és a vázlatot a falaihoz igazíthatod. Egy pont, amelyet ezeknek a körvonalaknak egy sarka közelébe teszel vagy húzol, pontosan ráilleszkedik; egy kis kék gyűrű jelzi. Így vehetsz át más testek éleit a vázlatba, akkor is, ha a munkasík nem pontosan rajtuk fekszik. Ha meglévő munka mentén rajzolnál, kapcsold be az {{ui:sketch.showPartEdges}} gombot (a rétegek gomb a bal oldali nézetgombok között): ilyenkor a testek összes éle vékonyan és halványan a vázlatsíkra rajzolódik, mintha átnéznél rajtuk, akármilyen magasan fekszenek. Egy függőlegesen álló, például egy elülső lapra helyezett sík így az elölnézetet mutatja. A választás a böngészőben megmarad.
A nézetsáv rétegek gombjának három állapota van: az alkatrészek minden élükkel, csak halvány körvonalaikkal, vagy teljesen elrejtve, ha csak útban vannak; az elrejtett alkatrészekhez semmi sem illeszkedik. A vázlat egy másik pontjának magasságához vagy oldalához közel rajzolt vagy húzott pont hozzáigazodik, és ezt szaggatott kék vonal mutatja; az [[Alt]] csak a rácson tartja a pontot. A kijelölés keretén belüli kattintás, amely egyik vonalát sem éri, megszünteti a kijelölést, így nem kell kicsinyítened, hogy üres helyet találj.

![A körvonalból test lett. A sarok le van kerekítve.](shot:sketch-result)

A {{ui:inspector.editSketch}} gombbal bármikor visszatérhetsz a vázlathoz, hogy módosítsd. A testre dupla kattintás ugyanezt teszi, mint a Tinkercadben (egy zárolt test zárva marad); a beállításokban a {{ui:workspace.doubleClickOpensSketch}} ezt kikapcsolja. Ha változtatás nélkül fejezed be a vázlatot, a test marad, ahogy van. Egyébként újra felépül, új élekkel. A letörései és lekerekítései újra felkerülnek azokra az élekre, amelyek ott vannak, ahol az övéik voltak, amíg az új testnek ugyanannyi éle van, mint a réginek: egy pont elmozdult, egy oldal hosszabb lett. Eggyel több vagy kevesebb sarokkal kimaradnak, és az üzenet megmondja, hány; az üregelés, az eltolás és a törölt lapok mindig elvesznek, és velük együtt az ilyen test lekerekítései és letörései is. A Visszavonás mindent visszahoz. Egy test, amelyet a 3D-szerkesztőben elforgattál vagy elmozdítottál, ott nyílik meg, ahol a lapon áll, úgy elforgatva, ahogy ott látod, és a lap rácsán; csak a megdöntött vagy tükrözött test nyílik meg a saját helyzetében.

A több körvonalas vázlatból egy test lesz, és az egymást átfedő körvonalak összeolvadnak benne. Ha minden körvonalat külön szeretnél, jelöld ki a testet, és kattints a(z) {{ui:inspector.separateParts}} gombra: minden külső körvonal önálló test lesz a benne fekvő lyukakkal, és megtartja a test magasságát, színét és helyét. Minden résznek saját szerkeszthető vázlata van a segédvonalakkal együtt, így a részeket egyenként emelheted vagy süllyesztheted, majd egyesítheted vagy kivonhatod. Az élkezelések ezt megakadályozzák: ilyenkor a testet hálóként bontja szét.

**Másfajta test ugyanabból a vázlatból:** a vázlat tetején lévő címke mutatja, mi lesz belőle: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} vagy {{ui:sketch.modeBadgeSweep}}. Kattints rá és válassz másikat, akkor is, ha egy meglévő testet szerkesztesz: egy importált SVG, amely kihúzva érkezik, vázává vagy gombbá válik, ha {{ui:sketch.modeBadgeRevolve}} lesz belőle. A tengelyen átnyúló körvonal balra csúszik, amíg a jobb széle a tengelyre nem kerül; a [[Ctrl]]+[[Z]] visszavonja az eltolást. Befejezéskor az új test a régi helyére kerül, annak nevével és színével, a talpa ugyanazon a magasságon. Az élkezelések elvesznek.

### Forgatás

Forgatásnál a keresztmetszet felét **a vázlatban látható tengelytől balra** rajzolod. Mellette a forgatás 3D előnézetét látod. Azonnal mutatja, hogyan fog kinézni a test. Egérrel forgathatod, eltolhatod és nagyíthatod; a jobb felső sarkában lévő kis gomb vagy egy dupla kattintás visszaállítja az első nézetet. A körvonalnak zártnak kell lennie, vagy egy nyitott vonalat vonalként építesz meg, lásd lent. A végén kattints a {{ui:sketch.finishRevolve}} gombra. A terv többi teste elölnézetben látszik, ugyanabban a nézetben, mint a profil, a tengellyel középen: rajzold a profilt melléjük vagy föléjük. A test ott áll, ahová rajzoltad, és a vázlat közepén átmenő vízszintes vonal a talaj: a fölötte rajzolt profil magasabban álló testet ad, a legalsó pontja pedig a test talpa. Nagyobb sugárhoz told a profilt távolabb a tengelytől, ha kell, a tárgyasztal szélén túlra is: a tárgyasztal együtt nő a vázlattal, a rácsa elengedéskor követi, a mínusz gomb pedig addig kicsinyít, amíg minden belefér.

A forgatott test pontos test, mint a kihúzott: fogadja az élletörést és a lekerekítést, és kiüregelheted, egy pohárhoz vagy vázához. Egy régebbi layerlinggel forgatott test háló; nyisd meg a {{ui:inspector.editSketch}} gombbal, és fejezd be újra, hogy pontos legyen. Egy tengelyen átnyúló profil nem építhető fel pontosan, és háló lesz belőle, mint korábban. Ha egy forgatott testet a 3D-szerkesztőben körben vagy magasságban átméretezel, a vázlata átveszi az új méretet: a profil a tengelyre merőlegesen és a talpától felfelé magasságban méreteződik, így a test akkora marad, amekkorára tetted, amikor újra szerkeszted a vázlatot. Az olyan átméretezés, amelyet a profil nem tud követni, például az ovális, elvész, amikor módosítod és befejezed a vázlatot; megnyitáskor egy üzenet jelzi ezt.

**Simább kerek felületek: {{ui:prop.revolveSmoothness}}.** A pontos forgástestet a nézethez, az exporthoz és a nyomtatáshoz kis sík lapokra bontja a program, és egy nagy cserépen ezek látszhatnak a nyomaton. Jelöld ki a testet, és a tulajdonságpanelen állítsd a {{ui:prop.revolveSmoothness}} értékét {{ui:prop.revolveSmoothnessFine}} vagy {{ui:prop.revolveSmoothnessExtraFine}} fokozatra: a kerek felületek finomabban oszlanak fel, több háromszög és lassabb terv árán. Csavarvonalnál vagy hálós forgatásnál erre a {{ui:prop.sides}} szolgál.

**Egyetlen folytonos szál: {{ui:prop.pitch}}.** A forgatás a körvonalból zárt gyűrűket készít. Jelöld ki a forgatott testet, és a tulajdonságpanelen adj neki 0-nál nagyobb {{ui:prop.pitch}} értéket, vagyis hogy fordulatonként mennyit emelkedik, és a körvonal csavarvonalba tekeredik: egyetlen folytonos szál, mint a filament az orsón vagy egy rugó. A {{ui:prop.sweep}} helyén ekkor {{ui:prop.turns}} áll, legfeljebb 200; a negatív szám balos tekercselést ad. A körvonal magasságánál sűrűbb menetek egyetlen testté olvadnak össze, így egy tömör mag finom menetemelkedéssel is működik. A csavarvonal hálóként épül, így lekerekítés, élletörés és kiüregelés nem működik rajta; sok menetnél tartsd alacsonyan a {{ui:prop.sides}} értékét. A 0 menetemelkedés ismét gyűrűket ad.

## Végighúzás egy pályán

A {{ui:sketch.sweep}} egy körvonalat húz végig egy pályán: egy sarkon befordulő kábelcsatornát, egy védőcsövet, egy szíjvédőt, egy gyűrűt egy hatszög körül. A {{ui:sketch.group.create}} csoportban a {{ui:sketch.extrude}} és a {{ui:sketch.revolve}} mellett található.

Ugyanarra a lapra két dolgot rajzolsz:

- **A keresztmetszetet** zárt körvonalként, a szokásos módon. Úgy rajzold, ahogy a pálya mentén a kezdetétől nézve látnád: a pályán keresztül a vázlat bal és jobb oldala, a fent a kész testen is fent van. Egy üreges keresztmetszet, egy csatorna vagy cső, egy körvonal egy másikkal a belsejében. Alapból a keresztmetszet a pályára van középre igazítva. A fenti módjelvény melletti menüben inkább a bal vagy a jobb szélét teheted a pályára ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, a pálya mentén nézve), így egy sín a vonal egyik oldalán ülhet, vagy egy alkatrész szélét követheti. A test a keresztmetszet legalsó pontjával áll a vázlatsíkon.

- **A pályát** {{ui:sketch.construction}} segítségével: kapcsold be, és rajzolj vonalakat vagy görbéket, egyetlen láncot, nyitottat vagy zártat (a zárt lánc gyűrűt ad). A pálya laposan fekszik a vázlatsíkban.

![A pálya menti kihúzás vázlata: a keresztmetszet zárt körvonal, a pálya szaggatott segédvonal.](shot:sweep-sketch)

A keresztmetszetet a pályának annál a végénél rajzold, ahol kezdődnie kell; a pálya a hozzá legközelebbi végén kezdődik. Ezután kattints a {{ui:sketch.finishSweep}} gombra. Az egyenes darabokból álló sarok gérbe vágódik, egy görbe sima marad, és a keresztmetszet végig függőleges marad. A test pontos, mint egy kihúzott test: a lekerekítés, a letörés és a STEP-export működik rajta. Ha hiányzik egy zárt körvonal vagy egy pálya, vagy több különálló pálya van, a layerling jelzi. Az {{ui:inspector.editSketch}} gombbal visszatérhetsz a vázlathoz, és módosíthatod a keresztmetszetet vagy a pályát. A pályát közvetlenül SVG-ből is importálhatod a {{ui:sketch.importSvgConstruction}} gombbal (nyitott vonalak is megengedettek), a keresztmetszetet pedig a {{ui:sketch.importSvg}} gombbal, a fájlok méretében.

![A kész test: az üreges profil követi a pályát, minden saroknál gérvágással.](shot:sweep-body)

**Változó méretű keresztmetszet: {{ui:sketch.sweepEndSize}}.** A fenti mező, a pályára kerülő szél menüje mellett, azt adja meg, mekkora a keresztmetszet a pálya végén, a kezdeti méret százalékában. A 30 elvékonyodva fut ki, szarvhoz, kampóhoz vagy ághoz; a 150 kiszélesedik, tölcsérhez vagy fúvókához; a 100 megtartja a méretet. A keresztmetszet a pálya mentén egyenletesen és a közepe körül változik, így egy kerek cső a pályáján középen marad; ha a bal vagy a jobb széle van a pályán, az a szél ott marad. Az üreges keresztmetszet fala ugyanilyen arányban változik. A pályának nyitottnak kell lennie, és vagy csak egyenes vonalakból áll, amelyek sarkai gérbe vágódnak, vagy olyan vonalakból és görbékből, amelyek éles sarok nélkül csatlakoznak. Ív mentén a méret pontosan a hosszt követi; más görbe mentén menet közben kissé előrébb vagy hátrébb járhat, a végén pedig ismét pontos.

## Vonalként építés

Általában a zárt körvonal belseje lesz a test. A {{ui:sketch.group.finish}} rész {{ui:sketch.stroke}} gombjával ehelyett magát a vonalat építed meg, általad megadott vastagsággal. Pipáld be az ablakban a {{ui:sketch.strokeOn}} lehetőséget; a vázlat azonnal mutatja, mi lesz belőle.
A gomb az ablak megnyitásakor rögtön bekapcsolja a körvonalat, így a pipa már be van téve; vedd ki, ha újra a felületet szeretnéd építeni.

- Egy **zárt körvonalból** keret lesz. A {{ui:sketch.strokeAlign}} adja meg, hol fekszik a fal: {{ui:sketch.strokeAlign.center}} a megrajzolt vonalon, {{ui:sketch.strokeAlign.inside}} azon belül, vagy {{ui:sketch.strokeAlign.outside}} azon kívül. A kívül tűréshez hasznos: rajzold meg egy lyuk, például egy fecskefark körvonalát, és adj neki 0,2 mm-es külső vonalat, hogy meglegyen a nyomtatáshoz szükséges hézag.
- Egy **nyitott vonalból** csík lesz, a vonalra {{ui:sketch.strokeAlign.center}} igazítva vagy teljesen az egyik oldalán ({{ui:sketch.strokeSide.left}} vagy {{ui:sketch.strokeSide.right}}, a vonal rajzolásának irányából nézve, így a rajzolt vonal a test egyik éle lesz). A {{ui:sketch.strokeCap}} adja meg, hogyan néznek ki a végei: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (fél vastagsággal hosszabb) vagy {{ui:sketch.strokeCap.round}}.
- A {{ui:sketch.strokeJoin}} mindkettőre vonatkozik: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} vagy {{ui:sketch.strokeJoin.bevel}}.

A vázlat megtartja a megrajzolt vonalat. Nyisd meg újra, és tovább módosíthatod a vonalat és a vastagságot; vedd ki a pipát, és újra a felület épül meg. Zárt körvonalon a görbék normál esetben valódi görbék maradnak; nyitott vonalon, letört sarkokkal vagy forgatásnál rövid egyenes darabokra bomlanak.

Forgatásnál a vonal vékony fal: rajzold meg egy váza vagy egy pohár falát **egyetlen nyitott vonalként** a tengelytől balra, kapcsold be a {{ui:sketch.stroke}} gombot, és állítsd be a vastagságot, a forgatás pedig ezt a sávot forgatja körbe. Ami a tengelyen átnyúlik, azt ott levágja.

## Kitöltés és sziluett

A vonalat a vázlat megnyitása nélkül is beállíthatod: egy vázlattest tulajdonságai között a {{ui:prop.sketchFill}} alatt válaszd a {{ui:prop.sketchFill.area}}, a {{ui:prop.sketchFill.outside}}, a {{ui:prop.sketchFill.inside}} vagy a {{ui:prop.sketchFill.center}} lehetőséget, a {{ui:prop.sketchLineWidth}} és a {{ui:sketch.strokeJoin}} értékkel együtt. A test azonnal újraépül, ott, ahol áll. Ezek a Tinkercad SVG-importjának kitöltési módjainak felelnek meg: alapértelmezett, külső vonal és belső vonal. A {{ui:prop.sketchFill.grow}} kitöltve hagyja a felületet, és körben a vonalvastagsággal megnöveli, éles, kerek vagy letört sarkokkal: alapréteg egy logó alá többszínű nyomtatáshoz, amelyet a külső vonal egymagában csak gyűrűként adna. A(z) {{ui:prop.sketchFill.shrink}} az ellenkezőjét teszi: a felület kitöltve marad, a széle pedig körben a vonalvastagsággal befelé húzódik, a lyukakat is beleértve (azok nőnek). Használd mindkettőt egy vázlat másolatain illesztéshez: a lyuk a rajzolt méretében, az átmenő rész {{ui:prop.sketchFill.shrink}} 0,5 mm-rel, vagy egy fal egy ugyanabból a körvonalból kivágott alakzaton belül. A körvonal által megengedettnél nagyobb szélesség semmit sem hagy meg. A vázlat vonalablakában ugyanez a két lehetőség a(z) {{ui:sketch.strokeAlign}} alatt áll. Kívül, belül vagy középen futó vonallal a(z) {{ui:prop.sketchCuttingEdge}} a fal tetejét élessé teszi: a teteje erre a szélességre fut össze, mindkét oldalon 45°-os letöréssel, mint egy sütiszaggatón. A 0 laposan hagyja a tetejét; az él megmarad, ha a vonalvastagságot változtatod.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

A {{ui:prop.sketchSilhouette}} kihagy minden olyan körvonalat, amely egy másikon belül fekszik: a lyukakat és mindent, ami bennük van. Csak a külső körvonal marad. A {{ui:prop.sketchFill.outside}} beállítással együtt sütikiszúrót ad: importálj egy SVG-t kétszer, egyszer a sziluettel felületként az alaphoz, egyszer pedig a sziluettel és 1–2 mm-es külső vonallal a falhoz. A kapcsoló vázlatmódban a {{ui:sketch.stroke}} ablakban is megtalálható.

Az éleken lévő lekerekítések és élletörések elvesznek, amikor a test újraépül. A(z) {{ui:inspector.taper}} és a(z) {{ui:inspector.twist}} megmarad; a kúposítás a körvonallal együtt nő vagy csökken.

## Ferde falak, bélyegzőkhöz

Egy kihúzott vázlatnak függőleges falai vannak. Egy bélyegzőnek, dombornyomó szerszámnak vagy lyukasztónak viszont ferdék kellenek, kívül és belül, végig ugyanazzal a falvastagsággal. A layerlingben nincs kihúzási szög, de egyszerű körvonalaknál a {{ui:inspector.taper}} segítségével célba érsz. Egy működő módszer:

1. Rajzold meg a körvonalat a szükséges lyukkal, és készíts belőle testet. Készíts másolatot a testről ([[Ctrl]]+[[D]]).
2. Az első testen kapcsold be a {{ui:prop.sketchSilhouette}} kapcsolót, hogy a lyuk kitöltődjön, és a {{ui:inspector.taper}} segítségével adj neki szélesebb aljat, mint a teteje.
3. A másolaton nyisd meg újra a vázlatát, és töröld a külső körvonalat, hogy csak a lyuk körvonala maradjon. Fejezd be a vázlatot, állítsd a testet {{ui:inspector.hole}} típusúra, és a {{ui:inspector.taper}} segítségével adj neki keskenyebb aljat, mint a teteje.
4. Mozgasd a lyukat az első testbe, oda, ahol a lyuk volt, és csoportosítsd a kettőt.

A falak most kívül és belül is lejtenek. A kúposítás az egész körvonalat méretezi, így ez egyszerű alakzatoknál pontos, ahol a méreteket úgy választhatod meg, hogy a falak párhuzamosan fussanak, finom részleteknél, például feliratoknál viszont csak közelítés.

## Kép mint minta

A {{ui:sketch.addImage}} segítségével egy fényképet vagy rajzot teszel a vázlat alá, és körberajzolod. Beállíthatod a méretét, az átlátszatlanságát és a helyzetét. Ha a kép a helyén van, zárold a [[Ctrl]]+[[L]] billentyűkkel, hogy rajzolás közben véletlenül se mozdítsd el. A zárolt kép nincs útban: a kattintások átmennek rajta, így a rajta lévő vonalakat és pontokat kiválaszthatod, és keretet húzhatsz föléjük. A sarkában lévő lakatra kattintva feloldod; az [[Alt]] nyomva tartásával kattintva feloldás nélkül jelölöd ki. Ha a jobb szélen lévő beállításai eltakarják a képet, húzd el őket a címsoruknál fogva; egy dupla kattintás rajta újra rögzíti őket. A vonalakkal vagy pontokkal együtt kijelölt, nem zárolt kép együtt mozog velük (húzáskor, nyílbillentyűkkel és beírt helyzetnél is), az [[Alt]]+húzás pedig másolatot húz le róla.

A {{ui:sketch.imageBrightness}} és a {{ui:sketch.imageContrast}} megkönnyíti a kifakult vagy sötét fotó kézi átrajzolását. Csak a megjelenítést módosítják, magát a képet és az automatikus körvonalkövetés bemenetét nem.

Az {{ui:sketch.imageAlign}} alatt egy nem egyenesen készült fényképet igazítasz be:

- **{{ui:sketch.imageRotation}}:** A kép elforgatása a közepe körül, a sarkainál lévő ívelt nyilakkal vagy fokban megadott számként. [[Shift]] billentyűvel a nyilak 15°-os lépésekben illeszkednek. A forgatáskor megjelenő gyűrűn belül 22,5°-os lépésekben illeszkednek, kívüle egész fokokban.
- **{{ui:sketch.centreImageX}}** és **{{ui:sketch.centreImageY}}:** a kép közepét X = 0-ra vagy Y = 0-ra teszi. Forgatásnál az X = 0 a tengely, így a kép ezután szimmetrikusan fekszik körülötte.
- **{{ui:sketch.calibrateImage}}:** A gombja felül van, közvetlenül az előnézet alatt. Kattints a képen két olyan pontra, amelyek távolságát ismered, egy vonalzó két végére vagy egy ismert átmérőre, és gépeld be a valódi távolságot. A kép egyenletesen úgy méreteződik, hogy ez a távolság stimmeljen; az első pont a helyén marad.
- **{{ui:sketch.cropImage}}:** A keret fogantyúi ilyenkor méretezés helyett körbevágják a képet; ami levágódik, tárolva marad, és az {{ui:sketch.uncropImage}} gombbal vagy egy fogantyú újbóli kihúzásával visszajön.

Mind a négy csak a mintaképet érinti, a vázlatot soha.

A kép beállításaiban a **{{ui:sketch.traceImage}}** elhelyezi helyetted a pontokat: körberajzolja a képen lévő forma körvonalát – egy sziluettet, logót, szót –, és pirossal mutatja a kép fölött, a sarkokat négyzetes, a sima pontokat kerek pontokkal. A {{ui:sketch.traceDark}} vagy {{ui:sketch.traceLight}} választja ki, a kép melyik része a forma, a {{ui:sketch.traceThreshold}}, hol vált a sötét világosba, a {{ui:sketch.tracePoints}}, hány pontot kapnak összesen a körvonalak (kevesebb simább görbéket ad, több szorosabban követi a képet), a {{ui:sketch.traceCorners}}, mekkora fordulattól sarok egy pont, a {{ui:sketch.traceSpeck}}, mekkora pöttyöket hagy ki, a {{ui:sketch.traceHoles}} pedig megtartja egy A vagy O közepét. Az {{ui:sketch.traceApply}} pontosan oda teszi a körvonalakat a vázlatba, ahol a kép van, annak méretével, elforgatásával és vágásával, és kijelöli őket: közönséges pontok, amelyeket mozgathatsz, hajlíthatsz vagy törölhetsz, a [[Ctrl]]+[[Z]] pedig egy lépésben visszavonja őket. Tiszta kontraszttal működik a legjobban; a zsúfolt hátterű fotót előbb vágd ki. Ami kiesik – a körvonalak körül, a lyukakban, amit levágsz –, azt az előnézet a lap színével takarja, így a képből csak az látszik, ami megmarad. Az olyan közeli körvonalak, amelyeknél laza görbék keresztezték volna egymást, maguktól több pontot kapnak; a kártya ezt jelzi. A körvonalon kívüli vagy belüli szegélyhez adj a vázlattestnek a vonalain kívüli vagy belüli körvonalat, vagy told el a kész testet.

Egy fotóhoz – például egy fehér asztalon álló játékhoz – válaszd a {{ui:sketch.tracePart}} alatt a **{{ui:sketch.traceObject}}** lehetőséget: a háttér a kép szélének színe, és minden, ami elüt tőle, egyetlen körvonal lesz, bármilyen színű is; a {{ui:sketch.traceThreshold}} ekkor azt szabja meg, mennyire kell elütnie. Egy színes kép egyenletes háttéren így indul. A {{ui:sketch.tracePickAreas}} többet is körberajzol: kattints egy területre a képen, például egy ablakra, és a pont körüli hasonló színű folt körvonalat kap (a {{ui:sketch.traceAreaTolerance}} szabja meg, mennyire hasonló). A lyukak és a kattintott területek a {{ui:sketch.traceList}} alatt szerepelnek; ha rámutatsz egyre, az előnézetben látszik, a ✕ kiveszi, kikapcsolt {{ui:sketch.traceCut}} mellett pedig lyuk helyett szerkesztővonalként rajzolódik. A kép széléig érő terület a háttér, azt nem veszi fel. Amit semmilyen küszöb és szín nem választ el – egy árnyék, amely olyan sötét, mint a fölötte lévő kerekek –, azt a {{ui:sketch.traceTrim}} veszi el: kattints a sarkaira körülötte (kattintás az első sarokra, dupla kattintás vagy [[Enter]] zárja), és a körvonal a vágás mentén fut; „Vágás 1” néven szerepel.

Fa egy ház mellett, alak egy zsúfolt háttér előtt – ahol semmilyen szín nem választja el a formát a többitől, ott a **{{ui:sketch.traceLasso}}** fogja meg: kattints nagyjából a széle mentén, és két kattintás között a vonal magától követi a szélt, a kanyarokban is; mozgatás közben az előnézet már mutatja, merre fut majd. Kattintás az első pontra, dupla kattintás vagy [[Enter]] zárja, [[Esc]] eldobja. „Lasszó 1” néven szerepel, választhatóan {{ui:sketch.traceRegionAdd}} (a terület a formához adódik) vagy {{ui:sketch.traceTrim}} (elvész); minden vágásnál ugyanez a választás. A {{ui:sketch.tracePart}} alatt a **{{ui:sketch.traceLassoOnly}}** csak abból készít formát, amit így megfogsz – semmi mást a képből.

![Egy rajzolt ház objektumként átrajzolva, a küszöb a világos falához leengedve: a mágneses lasszó levágta a fát, a nyolc ablaküveg pedig lyukként van kiválasztva.](shot:trace-house)

![A ház testként: a fa nélkül, az ablakok átvágva.](shot:trace-house-body)

## Billentyűk vázlatmódban

| Billentyű | Hatás |
| --- | --- |
| [[Esc]] | a jegyzeteszköz letétele; különben a megkezdett vonal befejezése, aztán az eszköz letétele (vissza: {{ui:sketch.select}}), majd a kijelölés megszüntetése |
| [[Delete]], [[Backspace]] | a kijelölt elem törlése |
| [[Ctrl]]+[[C]] | a kijelölés másolása |
| [[Ctrl]]+[[X]] | a kijelölés kivágása |
| [[Ctrl]]+[[V]] | beillesztés |
| [[Ctrl]]+[[D]] | másolat a kijelölésről |
| [[Ctrl]]+[[Z]] | visszavonás |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | mégis |
| [[Ctrl]]+[[A]] | minden pont és vonal kijelölése |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | rajzolás közben: a vonal 15°-os lépésekben illeszkedik; húzás közben: a mozgás egy tengelyen marad |
| [[X]], [[Y]] | rajzolás vagy húzás közben: a vonal vagy a mozgás azon a tengelyen marad; ugyanaz a billentyű újra felold |
| egérgörgő | rajzolás közben: nagyítás, nyomva tartott [[Z]] mellett kicsit hosszabb vagy rövidebb; húzás közben: kicsit hosszabb vagy rövidebb, nyomva tartott [[Z]] mellett nagyítás |
| [[Alt]] | pont lerakásakor vagy húzásakor: csak a rácsra, sarkokhoz és felezőpontokhoz igazítás nélkül; a {{ui:sketch.select}} eszközzel: pontra kattintás vált a sarok és a simított pont között, fogantyú húzása szétválasztja a fogantyúkat, vonal húzása görbévé hajlítja, több részből álló kijelölés vagy egy kép húzása másolatot húz |
| számjegy, [[<]], [[Tab]], [[Enter]] | rajzolás közben: a következő vonal hosszának és szögének begépelése és letétele |
| [[1]]–[[5]] | amikor nem rajzolsz: {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} vagy {{ui:sketch.freehand}} választása; {{ui:sketch.select}} eszközzel és kijelöléssel az [[1]]–[[3]] egyenessé/sarokká, görbévé vagy simává tesz |
| [[6]], [[7]], [[8]] | amikor nem rajzolsz: {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} és {{ui:sketch.bezierSplit}} ki- vagy bekapcsolása; [[8]] a kijelölt simított pontok fogantyúit választja szét |
| [[R]] | a zárt vázlat elforgatása 45°-kal |
| [[Ctrl]]+[[L]] | a kijelölt körvonal vagy a mintakép zárolása vagy feloldása |
| [[N]] | jegyzet elhelyezése: a következő kattintás a vázlatra teszi |
| [[Shift]]+[[N]] | a jegyzetek megjelenítése vagy elrejtése |

> **Tipp:** Annyi pontot rajzolj, amennyi feltétlenül kell. Néhány jól elhelyezett pontból álló körvonal simább testet ad, mint sok pont gubanca.
