---
title: Nézet és munkasík
summary: Mozgás a jelenetben, egyenes nézetek, és új alakzatok elhelyezése bármilyen felületen.
---

## Mozgás a jelenetben

Egérrel:

| Mit csinálsz | Mi történik |
| --- | --- |
| húzás jobb gombbal | a nézet forgatása |
| kattintás jobb gombbal | egy testen menü a leggyakoribb parancsokkal: másolat készítése, lyuk vagy tömör, csoportosítás, elrejtés, zárolás, törlés és még több; üres helyen Beillesztés és Az összes kijelölése |
| húzás középső gombbal | a nézet mozgatása |
| egérgörgő | nagyítás és kicsinyítés |
| [[Ctrl]] / [[Cmd]] nyomva tartása és húzás bal gombbal | szintén a nézetet mozgatja (MacBook érintőpadján: tartsd nyomva a [[Cmd]] billentyűt, nyomd le és húzd); Macen ha helyette a Controlt tartod nyomva, az forgatja a nézetet, mert a Control-kattintás a Mac jobb kattintása |
| dupla kattintás a munkasík egy üres pontjára vagy a tárgyasztal mellé | úgy mozgatja a nézetet, hogy az a pont középre kerüljön; a nézet ezután körülötte forog |
| jobb kattintás, majd {{ui:contextMenu.centreView}} | úgy tolja el a nézetet, hogy a mutató alatti pont, egy testen vagy a munkasíkon, középre kerüljön; a nézet ezután körülötte forog |

Ezek a layerling saját egérgombjai; a beállításokban a(z) {{ui:workspace.mouseScheme}} segítségével átállíthatod őket a Fusion, a SolidWorks vagy a szeletelőd szerintire (lásd lent).

Hogy a görgő milyen gyorsan nagyít, azt a beállításokban a {{ui:workspace.controls}} alatt a {{ui:workspace.zoomSpeed}} adja meg: egy csúszka 1-től 14-ig, kezdetben 5-ön. A görgőre, az érintőpadra, az érintőképernyőn két ujjal végzett nagyításra és a húzással végzett nagyításra vonatkozik; a gombok és a [[+]] és [[−]] billentyűk mindig ugyanakkora kis lépésekben nagyítanak. Az egérgörgő egy kattanása minden böngészőben egyformán nagyít, az érintőpad annyit, amennyit húzol rajta. Közvetlenül alatta a(z) {{ui:workspace.panSpeed}} adja meg, milyen gyorsan követi a nézet az egeret eltoláskor: csúszka 1-től 9-ig; az induló 5-ön a megfogott pont a kurzor alatt marad.

**Egérgombok, mint a szeletelőben.** Ha a Bambu Studióhoz vagy az OrcaSlicerhez szoktál, a beállításokban, a(z) {{ui:workspace.controls}} alatt állítsd a(z) {{ui:workspace.mouseScheme}} értékét erre: {{ui:workspace.mouseSchemeSlicer}}. A bal gombbal üres helyen húzva ilyenkor a nézet forog, a jobb gomb a középsőhöz hasonlóan eltolja, a Shift és a bal gombos húzás pedig kijelölőkeretet rajzol. Egy test húzása továbbra is mozgatja, és egy rövid jobb kattintás továbbra is megnyitja a menüt. Vázlatban a jobb gomb is eltolja a nézetet.

**Egérgombok, mint a CAD-programodban.** A layerling saját kiosztása a Tinkercadé és az Onshape-é: a jobb gomb forgatja a nézetet, a középső eltolja. Ha ezt választod: {{ui:workspace.mouseSchemeFusion}}, a középső gomb eltolja a nézetet, Shifttel forgatja, Ctrl és Shift mellett nagyít és kicsinyít. Ha ezt: {{ui:workspace.mouseSchemeSolidWorks}}, a középső gomb forgatja a nézetet, Ctrl mellett eltolja, Shifttel nagyít és kicsinyít. Felfelé húzva közelebb kerülsz, lefelé húzva távolabb. A jobb gomb mindkettőben forgat, a görgő nagyít, ahogy mindig, a bal gomb kijelöl és mozgat. A vázlat síkban fekszik, ott a középső gomb mindig eltolja.

**3D egér.** Egy SpaceMouse vagy más 3D egér forgatja, eltolja és nagyítja a 3D nézetet: told el magadtól a sapkáját a nagyításhoz, csúsztasd a nézet eltolásához, billentsd előre vagy hátra a nézet döntéséhez, és csavard el a nézet elforgatásához. A nézet mindig vízszintes marad, ezért a sapka balra vagy jobbra billentése nem mozgatja. A beállításokban, a(z) {{ui:workspace.controls}} alatt kattints a(z) {{ui:workspace.spaceMouseConnect}} gombra, és válaszd ki az eszközt a böngésző által megnyitott ablakban; a választást megjegyzi, így ezt csak egyszer kell megtenned. Chrome-ban és Edge-ben működik, amelyek elérik az ilyen eszközöket; Firefoxban és Safariban nem. Ha valamelyik irány fordítva működik, jelöld be a gomb alatt: oldalra tolás, fel-le tolás, nagyítás, döntés vagy forgatás. Egyes 3D-egereket a böngésző játékvezérlőként is megtalál; a layerling ilyenkor magától használatba veszi az egeret, amint megmozdítod a kupakot, újraindítás után sem kell a {{ui:workspace.spaceMouseConnect}} gombra kattintani. A játékvezérlőként használt egér a bejelölt irányokat külön jegyzi meg azoktól, amelyek a {{ui:workspace.spaceMouseConnect}} után érvényesek, mert egyes eszközök ott fordítva működnek; a jelölőnégyzetek alatti sor jelzi, ha az egér éppen így van beolvasva. Hogy milyen gyorsan mozgatja a nézetet, a jelölőnégyzetek alatti {{ui:workspace.spaceMouseSpeed}} csúszkával állítod be; a {{ui:workspace.zoomSpeed}} és a {{ui:workspace.panSpeed}} csak a hagyományos egérre vonatkozik.

**3D egér a 3DxWare-en keresztül.** A 3DxWare-rel, a 3Dconnexion illesztőprogramjával a 3D egér minden böngészőben működik, a Firefoxban és a Safariban is. A(z) {{ui:workspace.controls}} alatt jelöld be ezt: {{ui:workspace.spaceMouse3dx}}; a Firefoxban és a Safariban ez eleve be van jelölve. Az alatta lévő sor megmondja, hogy megvan-e a 3DxWare; ha fut, de nem található, nyisd meg egyszer a sorban megadott oldalt, és fogadd el a tanúsítványát. Amíg a 3DxWare kapcsolódik, ő mozgatja a nézetet, és az egér nem olvasódik be emellett a többi módon is. A megfordított irányok és a(z) {{ui:workspace.spaceMouseSpeed}} a 3DxWare saját beállításain felül hatnak; a megfordított irányok ehhez a módhoz külön tárolódnak. Az egér gombjai layerling-parancsokat futtathatnak: ezeket a 3DxWare beállításaiban, a Layerling alatt adhatod meg, ahol az eszköztár parancsai és a nézetek, például a felülnézet, választhatók. A 3DxWare saját nézetgombjai úgy forgatják a nézetet, mint a nézetkocka. Ha a mozgással valami nem stimmel, ugyanott segít a(z) {{ui:workspace.spaceMouseReport}}: nyomja meg a(z) {{ui:workspace.spaceMouseReportRecord}} gombot, mozgassa az egeret 10 másodpercig, majd {{ui:workspace.spaceMouseReportSave}}, és csatolja a fájlt a hibajelentéshez, egyszer bejelölt {{ui:workspace.spaceMouse3dx}} mellett felvéve, egyszer anélkül. A 3DxWare Layerlinghez tartozó beállításaiban az Object Mode a megfelelő navigációs mód, ha alkatrészeken dolgozol: a többi mód átrepíti a kamerát a jeleneten, és túlságosan gyors lehet. Ha a 3DxWare túl gyorsan mozgatja a nézetet, üzenet jelzi. A döntés a legmagasabb ponton túl is folytatódik; ha a(z) {{ui:workspace.spaceMouseStopAtTop}} be van jelölve, pontosan felülnézetben és alulnézetben megáll, mint az egérrel.

![A beállítások Kezelés oldala a 3D egérig görgetve: a „Jelentés egy hibáról” elmondja, mi kerül a fájlba, alatta a Felvétel gomb.](shot:space-mouse-report)

Táblagépen vagy telefonon két ujjal nagyítasz (széthúzás és összecsípés) és mozgatod a nézetet (együtt csúsztatva). Egy ujjal üres helyen a nézetet forgatod, egy koppintás ott pedig megszünteti a kijelölést; egy alakzaton vagy fogantyún a terven dolgozol, pont mint a bal egérgombbal. Ha akkor is forgatnád a nézetet, amikor az ujjad egy alakzaton indul, kapcsold be a nézetsávon az {{ui:camera.touchRotate}} kapcsolót. Ez a kapcsoló érintőképernyős eszközökön jelenik meg.

A tollas digitalizáló tábla egérként viselkedik: a toll hegye a bal gomb, a tollon lévő gomb a jobb, a nézet forgatásához és a menühöz. A tábla gyorsgombjait a meghajtójában a layerling [billentyűparancsaira](chapter:shortcuts) állíthatod.

**Táblagépen lehetőleg érintőtollal dolgozz.** A hegye sokkal finomabb, mint egy ujjbegy, és nem takarja el, amire célzol, így a vázlat apró pontjait, vékony vonalait és fogantyúit, a mérési pontokat és az éleket pontosan eltalálod, és a hosszabb munka is kevésbé fárasztó. A layerling már most is kicsit messzebbről engedi elérni ujjal a pontokat, vonalakat, fogantyúkat és éleket, mint egérmutatóval, de az érintőtoll marad a pontosabb. Ez olyan tollra érvényes, amelyet a táblagép tollként ismer (S Pen, Apple Pencil és hasonlók). Egy egyszerű, gumihegyű érintőtoll a képernyő számára ujjnak számít, és nem finomabb annál. Egy ilyen toll a kijelölés fogantyúit csak ott fogja meg, ahol vannak, ahogy az egér, nem már egy ujjnyi távolságból. Ujjal vagy tollal a csúszka csak akkor mozdul, ha a gombját megfogod és oldalra húzod: a sáv más pontjáról induló húzás a panelt görgeti, az értéket pedig változatlanul hagyja.

Táblagépen nincs jobb egérgomb: tartsd egy ujjadat fél másodpercig mozdulatlanul egy alakzaton vagy üres helyen, és megnyílik az a menü, amelyet a jobb kattintás nyit meg, üres helyen az **Az összes kijelölése** ponttal. Ugyanebben a menüben a **Több kijelölése** helyettesíti táblagépen a Shiftet: minden koppintás egy testre hozzáadja a kijelöléshez vagy újra kiveszi belőle, amíg üres helyre nem koppintasz vagy meg nem nyomod az [[Esc]] billentyűt; egy ujj üres helyen továbbra is forgatja a nézetet. A kijelölt alakzat körüli fogantyúk ujjal kissé mellőlük is megfoghatók.

### A nézetkocka

A bal felső sarokban lévő kocka mutatja, merre nézel. Az egyik oldalára kattintva egyenes nézetbe ugrasz felülről, alulról, elölről, hátulról, balról vagy jobbról. A kocka egyik sarkára kattintva abból a sarokból, ferdén nézed a modellt, egy él közelébe kattintva pedig arról az élről, két oldal közül; a pont kivilágosodik, amíg a mutató rajta van. Az [[1]]–[[6]] számbillentyűk is az egyenes nézeteket adják. Ha közben a [[Shift]] billentyűt is nyomva tartod, a nézet a kijelölésre is ránagyít, mint a [[Shift]]+[[F]].

A kockát húzva forgathatod a nézetet, pont mint a jobb egérgombos húzással. Ha semmi sincs kijelölve, a nyílbillentyűk is forgatják a nézetet: lenyomásonként 15°-kal, [[Shift]] billentyűvel 90°-kal, [[Alt]] billentyűvel 1°-kal. Arra forgatják a modellt, amerre mutatnak – a [[→]] jobbra fordítja az elejét, a [[↑]] felfelé billenti az elejét. A [[Ctrl]] lenyomva tartásával a nyilak ehelyett eltolják a nézetet a képernyőn: lenyomásonként a kép tizedével, a [[Shift]] billentyűvel együtt a felével. A modell arra mozdul, amerre mutatnak. Ha valami ki van jelölve, a nyilak azt mozgatják; a nézet forgatásához előbb kattints egy üres helyre. Érintőképernyőn ez egy ujjal is működik, az {{ui:camera.touchRotate}} bekapcsolása nélkül.

A következők akkor érvényesek, ha a beállításokban a {{ui:workspace.appearance}} alatt be van kapcsolva a {{ui:workspace.viewCubeLocksSideView}}; alapból ki van kapcsolva. A kocka egyik oldalára kattintva, vagy az [[1]]–[[6]] billentyűk egyikével a nézet ehhez az oldalhoz is rögzül, az alkatrészek igazításához: az oldal laposan, perspektíva nélkül látszik, és a nézet nem fordul; az eltolás és a nagyítás továbbra is működik. Ezt egy lakat jelzi a kocka sarkán. Az [[Esc]], a lakatra kattintás vagy ugyanaz az oldal még egyszer visszavisz az előző nézethez. Szintén feloldja, de nem lép vissza: {{ui:camera.home}}, a kocka egy sarka vagy éle, a kocka húzása és a nyílbillentyűk.

### A nézetsáv

A bal szélen egy keskeny sáv van. Minden gombja fentről lefelé egy pillantással; a táblázat feletti gomb egy lapra nyomtatja a táblázatot, hogy a gép mellett legyen, vagy PDF-be menti:

{{print-table}}

| | Gomb | Mit csinál | Billentyű |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Az egész jelenet a képen | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | A kijelölésre nagyít; kijelölés nélkül az egész jelenetre | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Egy lépéssel nagyít | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Egy lépéssel kicsinyít | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Egy ujj forgatja a nézetet, alakzaton is (csak érintőképernyőn) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Mely fogantyúkat éri el az ujj: mindet, mozgatást, méretet, forgatást vagy egyiket sem (csak érintőképernyőn) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Lapos nézet perspektíva nélkül, vagy vissza | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Második nézet saját ablakban |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Görgetősávok, amelyek tolják a nézetet |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Elrejti a lapot a rácsával, hogy alulról nézhess |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Mennyi rajzolódik a modell köré: jegyzetek, méretek, rács és más | [[V]] nyomva tartva mindent mutat |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | A munkasíkot egy lapra teszi | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Vázlat egy rákattintott lap körvonalából |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Vázlat a kijelölés körvonalából |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | A nézetet egyenesen a munkasíkra fordítja | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Elrejti a lapon lévő munkasíkot (csak amíg nincs a szokásos helyén az alaplapon) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | A munkasíkot visszateszi az alaplapra (csak amíg nincs ott a szokásos helyén) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Felvágja a nézetet, hogy belenézhess |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Pontok és élek között mér |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Skálás derékszöget illeszt egy sarokhoz |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Szöget mér pontok vagy lapok között, vagy egy vonalét a tengelyekhez képest |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Jegyzetet tesz a tervre | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Megjeleníti vagy elrejti a jegyzeteket és a referenciapontokat | [[Shift]]+[[N]] |

Néhány gomb csak ott látszik, ahol használható: a két ujjas gomb érintőképernyőn, a második nézet számítógépen, a munkasík szeme és nyila pedig, amíg a munkasík nincs a szokásos helyén az alaplapon. Bekapcsolt {{ui:workspace.measureBar}} mellett a mérőszalag, a derékszög és a szögmérő külön sávban áll (a metszeti nézet is csak akkor kerül át oda, ha a nézetsáv rejtve van).

Részletesebben:

- A {{ui:camera.home}} az egész jelenetet visszahozza a képbe. A billentyűje a [[Home]]; az [[F]] is ezt teszi, ha nincs semmi kijelölve.
- A {{ui:camera.focusSelection}} a kijelölésre nagyít ([[F]] vagy [[Shift]]+[[F]]); kijelölés nélkül az egész jelenetet a képbe hozza, mint az [[F]].
- A {{ui:camera.zoomIn}} és a {{ui:camera.zoomOut}} lépésenként nagyít és kicsinyít, ahogy a [[+]] és a [[−]] billentyű is.
- Az {{ui:camera.orthographic}} lapos nézetre vált, amelyben a párhuzamos élek párhuzamosak maradnak. Méréshez és élek egymáshoz igazításához ez gyakran kényelmesebb, mint a perspektivikus nézet. Az [[O]] oda-vissza vált, és egy második kattintás visszavált.
- A {{ui:camera.secondView}} a terv második nézetét nyitja meg egy saját ablakban, lásd lent. Egy második kattintás bezárja.
- A {{ui:camera.showScrollbars}} egy görgetősávot tesz a nézet aljára és egyet a jobb szélére. Az egyes sávok csak akkor jelennek meg, ha a tárgyasztal vagy egy alkatrész a nézeten túlnyúlik az adott irányban. Húzd a sávot, és a nézet egyenletesen csúszik; a végén lévő nyílra kattintva egy kicsit mozdul (nyomva tartva tovább megy), a sáv mellé kattintva pedig majdnem egy egész nézetnyit. Semmi sem fordul el, és a nyílbillentyűkkel ellentétben a sávok akkor is működnek, ha egy alkatrész ki van jelölve - közelről, apró részleteknél hasznos. Egy második kattintás elrejti őket; hogy egy terv velük nyíljon-e meg, azt a beállítások {{ui:workspace.startWithScrollbars}} kapcsolója dönti el. Ez a böngésző a választást is megjegyzi.
- A {{ui:camera.hideWorkplane}} (a rács fölötti szem) elrejti a tárgyasztalt a rácsával együtt, így alulról is megnézheted egy terv alját. Csak a nézet változik: az új alakzatok továbbra is a munkasíkra kerülnek. Egy második kattintás újra megmutatja. Ha egy felületen van munkasík, a neve {{ui:camera.hideBuildPlate}}, és csak a tárgyasztalt rejti el: a felületen lévő munkasík marad, annak saját szeme van, {{ui:camera.hideFaceWorkplane}}. A parancskeresőben is megtalálható parancsként, így egy saját billentyű átkapcsolhatja.
- A {{ui:camera.placeWorkplane}}, a mérőszalag és a derékszögvonalzó önálló eszközök, ezekről lentebb és a [Mérés és jegyzetek](chapter:measuring-and-notes) fejezetben olvashatsz.

A sáv legtetején lévő kis nyíl elrejti a sávot, ha útban van. Ugyanezt a gombot húzva a sávot bárhová áthelyezheted a szerkesztőben, vázlatban is; dupla kattintás visszateszi. A forgatott vázlat 3D előnézete ugyanígy a címénél fogva mozgatható.

{{ui:workspace.viewBarButtons}} a beállításokban kiveszi a sávból azokat a gombokat, amelyeket sosem használsz: minden gombhoz egy pipa, a {{ui:workspace.ribbonShowAll}} pedig mindet visszahozza. A billentyűk és a parancskereső továbbra is futtatja, amit kivettél.

Ha a nézet nem elég magas a sávnak egy oszlopban, a sáv két oszlopba áll, hogy egyik gomb se csússzon az alsó szél alá. A nagyobb kezelőelemek ({{ui:workspace.toolbarSize}}) több magasságot kérnek; bekapcsolt {{ui:workspace.measureBar}} mellett a sáv három gombbal rövidebb, és alacsonyabb nézetben is egy oszlopban marad.

Egy terv úgy nyílik meg, ahogy hagytad: a nézet szöge, nagyítása és helyzete ebben a böngészőben vele együtt megmarad, így ott folytatod, ahol abbahagytad, akkor is, ha közben a kezdőlapra mentél vagy bezártad az oldalt. Egy mentett fájl (.lyl) is magával viszi a nézetet, így máshol is abban nyílik meg. A nézet nem része a visszavonási előzményeknek.

Minden tervben négy saját nézetet is megőrizhetsz. A [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] vagy [[Shift]]+[[0]] pontosan úgy menti a nézetet, ahogy van - szög, helyzet, nagyítás, valamint sík vagy perspektivikus nézet - az adott billentyűre, a billentyű magában ([[7]], [[8]], [[9]] vagy [[0]]) pedig visszahozza. Egy üzenet balra fent megerősíti a mentést; ha ugyanarra a billentyűre újra mentesz, az lecseréli a nézetet. A fenti nézethez hasonlóan a mentett nézetek is a tervvel maradnak ebben a böngészőben, és egy mentett fájl (.lyl) is magával viszi őket; nem részei a visszavonási előzményeknek.

### Részletesség

A nézetsáv {{ui:detail.title}} gombja csúszkát nyit, amely megadja, mennyi minden látszik a modell körül, a(z) {{ui:detail.level5}} és a(z) {{ui:detail.level1}} között. A(z) {{ui:detail.level4}} elhagyja a jegyzeteket és a tárgyasztal feliratait, a(z) {{ui:detail.level3}} a referenciapontokat, a mozgatáskori és az origótól mért távolságokat, valamint a tárgyasztal feletti magasságot is, a(z) {{ui:detail.level2}} a kijelölés méreteit, az illesztési vonalakat és a tengelynyilakat is, a(z) {{ui:detail.level1}} pedig a rácsot is. A(z) {{ui:detail.distances}} a mozgatáskori, az origótól mért távolságokat és a tárgyasztal feletti magasságot foglalja magában, míg a(z) {{ui:detail.dimensions}} a kijelölés méretmezőit (szélesség, mélység, magasság) és a szögeket.

![A részletesség ablaka: felül a csúszka, alatta egy-egy kapcsoló mindenhez, ami a modell köré rajzolódik.](shot:detail-level)

A csúszka alatt mindegyiknek saját kapcsolója van; ha egyet átállítasz, a szint neve {{ui:detail.own}}. A kijelölés négyzetei és nyilai ({{ui:detail.handles}}) minden szinten megmaradnak, amíg itt ki nem kapcsolod őket. Amit a beállításokban kikapcsolsz, minden szinten kikapcsolva marad. A [[V]] nyomva tartása rövid időre mindent megmutat, azt is, amit a [[Q]] és a [[Shift+Q]] elrejtett. Ha közben egy mezőre kattintasz, az az elengedés után is nyitva marad. Csak a nézet változik: az illesztés és a mérés tovább működik, a mérőszalag mérései mindig látszanak, és sem a terv, sem az export nem változik. A vázlatnak saját csúszkája van a jegyzetekhez, más részek éleihez, a méretekhez és a rácshoz, és ez a böngésző mindkettőt megjegyzi.

### Második nézet saját ablakban

A {{ui:camera.secondView}} egy ablakot nyit, amely ugyanazt a tervet egy saját kamerán át mutatja, így egyszerre két oldalról láthatod - például elölről, miközben felülről dolgozol. Minden változtatás, amit a szerkesztőben végzel, ott azonnal megjelenik; magát a tervet csak a főablakban lehet módosítani, és a fogantyúk is ott maradnak. A második ablakban az egér és a nézetkocka ugyanúgy forgatja a nézetét, mint itt, és a billentyűk is: [[1]]–[[6]], [[F]], [[Home]], [[O]], [[+]] és [[−]], a nyilak a forgatáshoz ([[Alt]]: 1°), a [[Ctrl]] a nyilakkal az eltoláshoz. Az [[F]] ott arra nagyít, ami a szerkesztőben ki van jelölve. A terv négy mentett nézete is működik ott: a [[7]], [[8]], [[9]] és [[0]] visszahozza őket, a [[Shift]] pedig ezek egyikével az ablak nézetét menti el alá - mindkét ablak számára. Saját nézetsávjában ott van a {{ui:camera.home}}, a {{ui:camera.focusSelection}}, a {{ui:camera.zoomIn}}, a {{ui:camera.zoomOut}}, az {{ui:camera.orthographic}} és a {{ui:camera.hideWorkplane}}, és ezek csak arra az ablakra hatnak. Az ablak ott nyílik meg, ahol hagytad, ugyanakkora méretben, és a szerkesztővel együtt bezárul. Telefonon és táblagépen a gomb nem jelenik meg.

## Belelátni: a metszeti nézet

A {{ui:camera.sectionView}}, a munkasík gombjai alatti vágás eszköz, egy sík mentén felnyitja a nézetet, hogy ellenőrizhesd a falakat, az üregeket és az egymásba illeszkedő részeket. Valójában semmi sem vágódik el: a terv, a fájljai és minden export egészben marad. Ahol a sík egy testen megy át, a metszet a test kissé sötétebb színével van kitöltve, a benne lévő kivágás pedig üres marad, így megkülönböztethető a tömör a üregestől; a kitöltött felület egy pillanattal azután jelenik meg, hogy a sík megáll. A(z) {{ui:camera.sectionCutFace}} résznél választod ki, hogyan nézzen ki a metszet: a(z) {{ui:camera.sectionCutFaceHatch}}, az alapbeállítás, rajzszerűen vonalkázza, és a másik testen belül fekvő test fordítva van vonalkázva, így a kettő elválik egymástól; a(z) {{ui:camera.sectionCutFaceFill}} egyszínűen tölti ki; a(z) {{ui:camera.sectionCutFaceOpen}} nyitva hagyja, és a test héjába látsz bele. A választás minden tervre érvényes.

![A Metszeti nézet eszközablaka egy X tengely mentén felvágott test mellett: a metszet mutatja a belső furatot.](shot:section-view)

- Válaszd ki, melyik tengelyre merőlegesen álljon a sík: X (szélesség), Y (mélység) vagy Z (magasság), mint a helyzetmezőkben. A sík a terved közepén indul.
- A {{ui:camera.sectionOrientation}} adja meg, mihez igazodnak ezek a tengelyek. A {{ui:camera.sectionOrientationWorld}} a terv tengelyeit veszi. A {{ui:camera.sectionOrientationWorkplane}} a munkasíkéit: a Z ekkor vele párhuzamosan vág, az X és Y merőlegesen rá, a pozíció pedig az origójától számít. Ha a munkasík egy ferde lapon fekszik, így azzal a lappal párhuzamosan vágsz, és a metszet vele mozog, ha áthelyezed a munkasíkot. A {{ui:camera.sectionOrientationView}} a képernyő felé fordítja a síkot: elveszi, ami előtte van, és a csúszkával a nézés irányában mélyebbre tolod a tervben, például hogy elérj és kijelölj egy takart alkatrészt. Ha utána elforgatod a nézetet, a metszet vele fordul; a nagyítás és a nézet eltolása a helyén hagyja. Kapcsold ki: {{ui:camera.sectionFollowView}}, ha a metszetet egy helyben tartanád, és oldalról néznéd a metszetfelületet.
- A(z) {{ui:camera.sectionMoveWithCamera}}, a(z) {{ui:camera.sectionFollowView}} alatt, kezdetben kikapcsolva, úgy mozgatja a metszést, mint a Blenderben: megtartja a távolságát a kamera előtt, így a nagyítás mélyebbre vág, és a pozíció ez a távolság. Amíg a metszés be van kapcsolva, a `[` / `]` billentyűk 1 mm-rel hátrébb vagy mélyebbre viszik ([[Shift]] / `{` `}`: 10 mm), és az [[Alt]] az egérgörgővel ugyanezt teszi, nyitott vagy zárt panellel; amíg a festőecset van kézben, a billentyűk az ecseté maradnak.
- A {{ui:camera.sectionCoarse}} az egész terven át mozgatja a síkot, a {{ui:camera.sectionFine}} kicsit előre-hátra a mostani helyzetéhez képest, tized milliméterekhez. A helyzetet be is gépelheted.
- A pozíció melletti {{ui:camera.sectionTop}} és {{ui:camera.sectionBottom}} a síkot a kijelölés tetejénél vagy aljánál kicsit beljebb teszi, kijelölés nélkül az egész tervnél, például hogy pontosan egy peremnél mérj. X-en és Y-on, valamint a nézet tengelyeivel {{ui:camera.sectionMax}} és {{ui:camera.sectionMin}} a nevük.
- A tengelyek melletti gomb a vágás másik oldalát mutatja, a {{ui:camera.sectionReset}} visszateszi a síkot középre, a {{ui:camera.sectionShowPlane}} pedig elrejti a kék síkot.
- Amit a vágás feltár, arra kattinthatsz és kijelölheted, a belső falakat is.
- A {{ui:camera.sectionWorkplane}} a munkasíkot a vágásra teszi. A metszet síkjában fekszik, és a megmaradó testből kifelé néz, mint egy vágás után maradó lap. Ha ezután a vázlatra váltasz, pontosan ott indul, és a halvány körvonal mutatja a vágást, amely mentén rajzolhatsz, és amelyhez illeszthetsz. Így rajzolhatsz például egy fedelet, amely pontosan illik a metszettel feltárt üregbe. A tengelyek melletti gomb választja ki, melyik oldal marad meg, és ezzel azt is, merre néz a munkasík. A munkasíkot a szokásos módon teszed vissza az alaplapra.
- A {{ui:camera.sectionSketch}} új vázlatot indít közvetlenül a metszeten, amelyben a metszet körvonalai már vonalként benne vannak: egy furat valódi körként, egy lekerekített sarok ívként érkezik. Módosítsd őket, töröld, amire nincs szükséged, rajzolj tovább, és fejezd be: a test a metszetből a levágott oldal felé nő, így egy másikhoz illeszkedő alkatrész, például fedél, betét vagy tömítés, épp annak az alkatrésznek a körvonalából indul. A tengelyek melletti gomb választja ki ezt az oldalt. Ahogy az SVG-nél, itt is csak a látható testek számítanak, és a furatok már le vannak vonva.
- A {{ui:camera.sketchFromFace}}, a {{ui:camera.placeWorkplane}} melletti gomb, ugyanezt egy kattintással elvégzi, metszeti nézet nélkül: kattints rá, majd egy alkatrész sík lapjára. Azon a lapon új vázlat indul a körvonalával és minden benne lévő furattal, a furatok valódi körként; csak a rákattintott alkatrész számít. Ha befejezed, a test a lapból kifelé nő, így egy lemez vagy fedél, amelynek egy másik alkatrész csavarfurataihoz kell illeszkednie, éppen ezeknél a furatoknál kezdődik. Az [[Esc]] vagy egy második kattintás a gombra megszakítja. A laphoz az tartozik, ami éleken át összefügg: ami még ugyanabban a síkban van, például egy második lap, amely csak egy sarkon ér hozzá, vagy egy metszet, amelyet a sík beljebb vágna a részen, kimarad.
- A mellette lévő {{ui:camera.sketchFromOutline}} egy lap helyett egész objektumokat vesz: jelölj ki egyet vagy többet, és kattints rá. A munkasíkra merőlegesen nézett körvonaluk új vázlat lesz a munkasíkon, az átmenő lyukakkal együtt. Ha a munkasík a tálcán van, ez a felülnézeti körvonal; az oldalnézethez előbb tedd a munkasíkot egy oldallapra. A rejtett objektumok kimaradnak, egy kijelölt lyuk pedig úgy vágja a többit, mint az exportnál.
- A {{ui:camera.sectionMeasure}} közvetlenül a vágáson mér: a körvonal kéken látszik, és két kattintás rajta megadja a távolságot, valamint annak összetevőit a sík két tengelye mentén. Mindkét pont a körvonalhoz illeszkedik, elsősorban a sarkokhoz. Ha a második kattintás bárhol a szemközti falra esik, merőlegesen illeszkedik az első ponthoz – így pontos célzás nélkül leolvasod a falvastagságot, a réseket és a hézagot. Egy harmadik kattintás a következő mérést kezdi, az [[Esc]] befejezi a mérést. Ekkor a pontok is eltűnnek, és legközelebb nem jönnek vissza; a szám melletti kuka gomb törli a pontokat anélkül, hogy a mérés befejeződne. A sík mozgatása törli a mérést. Kerek körvonalon, például egy henger vagy egy lyuk metszetén, egy kis kereszt jelöli a középpontot, és a középpont is illeszkedik. Kattints egy pontra a körön, majd menj a vele szemközti pont közelébe: a második kattintás pontosan a középponttal szemben ér célba, és a szám Ø-t, az átmérőt mutatja. A középponttól a kör egy pontjáig R-t, a sugarat kapod. Ha az első pont körön van, szaggatott gyűrű jelöli a szemközti pontot, és az kicsit messzebbről is illeszkedik.
- A {{ui:camera.sectionExportSvg}} a vágósíkon lévő körvonalakat 1:1 méretarányú SVG-ként menti, lézerhez, plotterhez, sablonhoz vagy tömítéshez. Az X vágást jobbról, az Y vágást elölről, a Z vágást felülről nézve látod. Mint az exportnál, csak a látható testek kerülnek bele, a lyukak már le vannak vonva, az azonos színű testek pedig egy körvonallá egyesülnek. Minden szín külön útvonal marad, kitöltés nélkül, így a lézerszoftver rétegekként tartja őket külön.

Az eszközablak a gombjához kapcsolódik. Ha eltakar valamit, húzd a címsoránál fogva bárhová a munkasíkon; legközelebb is ott nyílik meg. Kattints duplán a címsorára, vagy ejtsd a gombra, hogy visszakerüljön.

A kereszt és az [[Esc]] bezárja az eszközablakot; ha mérés fut, az [[Esc]] előbb azt fejezi be. A vágás megmarad, amíg ki nem kapcsolod a(z) {{ui:camera.sectionActive}} kapcsolóval, rá nem kattintasz a gombjára a sávban, amíg az ablak nyitva van, vagy vissza nem mész a tervek áttekintéséhez. Amíg be van kapcsolva, a gombja kiemelve marad. Ami a levágott oldalra kerül, csak akkor látszik, ha kikapcsolod a vágást. Táblagépen nincs [[Esc]], ezért ott az eszközablaknak két további gombja van: a(z) {{ui:camera.sectionBack}} befejezi a mérést, ha fut, egyébként bezárja az eszközablakot, a(z) {{ui:camera.sectionConfirm}} pedig egy lépésben bezárja az eszközablakot. Számítógépen ezek nem látszanak.

## A munkasík

Az új alakzatok a munkasíkhoz igazodnak. Kezdetben ez az alaplap a rácsával. De bármilyen felületre áthelyezheted, hogy valamit egy oldalra vagy egy lejtős lapra tegyél.

1. Nyomd meg a [[W]] billentyűt, vagy kattints a {{ui:camera.placeWorkplane}} gombra.
2. Vidd az egeret egy test egyik lapja fölé. Kivilágosodik.
3. Egy kattintás oda teszi a munkasíkot. Minden, amit most hozzáadsz, ezen a lapon ül.

![A munkasík egy ék lejtőjén: a rácsa követi a lejtést, az új henger pedig merőlegesen áll rajta.](shot:workplane-on-slope)

Ha ehelyett az üres tárgyasztalra kattintasz, a munkasík újra a megszokott lesz: a teljes tárgyasztal a rácsával, az origó középen. Ha kattintás közben lenyomva tartod a [[Alt]] billentyűt, a munkasík laposan oda kerül, ahová kattintottál, az illesztőrácsra. Az új alakzatok és egy befejezett vázlat, a forgatott is, ezután ott jelennek meg, nem a tárgyasztal közepén. Amíg a munkasík így laposan a tárgyasztalon fekszik, a tárgyasztal csak a körvonalát mutatja: két rács ugyanabban a síkban vibráló mintát adna.

Egy lapon a munkasík origója egyébként a rácshoz illeszkedik. Ha a lap egyik sarka közelébe kattintasz, pontosan arra a sarokra kerül. Egy él közelében az élre fekszik, és a rács hozzá igazodik; így szándékosan választhatod meg a rács szögét. Sarok vagy él nélkül egy fekvő lapon a rács a testtel párhuzamosan fut, így egy elforgatott dobozon vele együtt el van forgatva.

Elhelyezés közben egy kattintás a tárgyasztal mellé vagy az [[Esc]] visszateszi a munkasíkot az alaplapra. Még gyorsabb a {{ui:camera.resetWorkplane}}: a lefelé mutató nyilas gomb a nézetsávon a szem alatt van, amíg a munkasík nincs a szokásos helyén. A [[Shift]]+[[W]] közvetlenül a kijelölt test felső lapjára teszi. Az [[Alt]]+[[W]] bármikor visszateszi az alaplapra, akár van kijelölés, akár nincs. Ha kattintás közben a [[Shift]] billentyűt nyomva tartod, a sík a másik irányba néz.

Amíg a munkasík egy lapon van, a {{ui:camera.placeWorkplane}} mellett megjelenik egy szem. Elrejti a munkasíkot anélkül, hogy eldobná, hogy tisztán lásd a tervet: az új alakzatok továbbra is arra a lapra kerülnek, és a forgatás is körülötte történik. A szemre kattintva újra megjelenik, és egy új munkasík megadása is megjeleníti. Egy doboz méretfogantyúi is követik az egyik oldalán álló munkasíkot: a sarok- és élfogantyúk ezen a lapon fekszenek, és mindegyik a doboz saját, rajta futó szélességét, hosszát vagy magasságát változtatja. A lap közepén lévő fogantyú a rajta áthaladó méretet változtatja. Több kijelölt test szintén követi a falra, aljára, lejtőre vagy egy lapon elforgatva helyezett munkasíkot: annak tengelyei mentén nőnek a fogantyú húzásának megfelelően, és azon a lapon maradnak, amelyen állnak, begépelt méreteknél is.

Ha merőlegesen akarsz a munkasíkra nézni, nyomd meg a [[P]] billentyűt, vagy kattints a nézetsávban a {{ui:camera.placeWorkplane}} melletti {{ui:camera.lookOntoWorkplane}} gombra. A nézet addig fordul, amíg szemből látod a síkot, arról az oldalról, amerre az új alakzatok nőnek, a kezdőpontjával középen. Az alaplapon ez a felülnézet.

## Tárgyasztalok

Ha egy terv több alkatrészt tartalmaz, mint amennyi egy tárgyasztalra fér, például egy doboz a fedelével és betéteivel, több tárgyasztala is lehet. Kattints a {{ui:editor.tool.buildPlates}} gombra az {{ui:editor.group.arrange}} csoportban, vagy válaszd a {{ui:plates.moveTo}} pontot egy testen jobb kattintással nyíló menüben. A nézet alján megjelenik egy sáv, tárgyasztalonként egy gombbal; a rajta lévő szám megmutatja, hány test áll a tárgyasztalon.

![Két tárgyasztal egymás mellett, mindegyiken egy testtel.](shot:build-plates)

- Minden tárgyasztal akkora, mint a munkasík, és a tárgyasztalok egymás mellett fekszenek az első jobb oldalán, 20 mm-re egymástól. Egy test ahhoz a tárgyasztalhoz tartozik, amelyen az alapterülete közepe áll, így áthúzva a másik tárgyasztalra kerül. Egy tervnek legfeljebb 12 tárgyasztala lehet.
- A sávban egy tárgyasztalra kattintva az megjelenik, és az új alakzatok, az importált fájlok és a beillesztett részek ezután rá kerülnek. A {{ui:plates.showAll}} mindet megmutatja. Dupla kattintás egy tárgyasztalon vagy a {{ui:plates.rename}} nevet ad neki, például „Fedél”, ami a tárgyasztalra is kiíródik. Egy másik tárgyasztalra való dupla kattintás a 3D nézetben vagy a {{ui:contextMenu.centreView}} azt teszi aktív tárgyasztallá.
- A {{ui:plates.selectBodies}}, a {{ui:plates.remove}} utáni gomb, kijelöli az aktív tárgyasztal minden látható testét. Így kerül egy egész tárgyasztal egy másik tervbe: jelöld ki, nyomd meg a [[Ctrl]]+[[C]]-t a másoláshoz vagy a [[Ctrl]]+[[X]]-et a kivételhez, nyisd meg a másik tervet, kattints arra a tárgyasztalra, ahová kerülnie kell, és nyomd meg a [[Ctrl]]+[[V]]-t. Az alkatrészek azon a tárgyasztalon landolnak, ugyanúgy elrendezve. A [[Delete]] ehelyett kiüríti a tárgyasztalt.
- Egy új vázlat a tárgyasztalon szintén az aktív tárgyasztalon kezdődik: a vázlatterület azt a tárgyasztalt mutatja a rajta lévő testekkel, és a kész test oda kerül.
- A {{ui:plates.moveLeft}} és a {{ui:plates.moveRight}} a sorrendet változtatja, a testek a tárgyasztalukkal mozognak. A {{ui:plates.remove}} eltávolítja az aktív tárgyasztalt; a testei ugyanarra a helyre kerülnek az első tárgyasztalon. A következő tárgyasztal lesz aktív, vagy ha az utolsót távolítottad el, az előtte lévő, és a nézet ráfordul.
- A {{ui:plates.hide}} elrejti vagy újra megjeleníti az aktív tárgyasztal összes testét és több tárgyasztalnál magát a felületet is, egyetlen visszavonási lépésben ([[Ctrl]]+[[Z]]). A [[Shift]] és kattintás elrejti a többi tárgyasztalt vagy visszahozza őket; a rejtett testek nem kerülnek exportálásra.
- Az {{ui:plates.arrange}} a kijelölt testeket, vagy mindet, sorról sorra a tárgyasztalokra rakja, a legnagyobbat először, 5 mm-re egymástól, és tárgyasztalokat ad hozzá, amíg kell. A tárgyasztalnál nagyobb test a helyén marad.
  A kijelölés azon a tárgyasztalon kezdődik, amelyen áll, vagy az aktív tárgyasztalon, ha több tárgyasztalon fekszik, és a következő tárgyasztalokon folytatódik, soha nem vissza a korábbiakra; ami ott nem talál helyet, a helyén marad.
- {{ui:plates.perRow}}, a mellette lévő lista, megadja, hány tárgyasztal áll egy sorban: nyolc állhat két sorban, négyesével. A következő sor előtte fekszik, a testek a tárgyasztalukkal mozognak; a visszavonás a sorokat és a testeket együtt állítja vissza.
- Az {{ui:plates.export}} egy kattintással 3MF-be írja az aktív tárgyasztalt, a tárgyasztal nevén és a kijelöléstől függetlenül. A [[Shift]] és kattintás megnyitja az exportablakot ezzel a tárgyasztallal, más formátumhoz.
- Kiválasztott nyomtatóval minden test a saját tárgyasztalához mérve ellenőrződik, és a nyomtatási magasság a tárgyasztal legalsó testétől számít. Az a tárgyasztal, amelyen egy test nem fér el, pirosan mutatja a számát.
- A tulajdonságokban az X és az Y is a test saját tárgyasztalának közepétől számít.

Az exportálási ablak ekkor felkínálja: {{ui:export.plates}}: minden tárgyasztal egy fájlban, egymás mellett, mint a tervben; tárgyasztalonként egy fájl (STL, 3MF és OBJ), letöltéskor egy ZIP-be csomagolva, a(z) {{ui:export.saveToShared}} gombbal pedig külön fájlokként a mappába írva; vagy egyetlen tárgyasztal, az első tárgyasztal helyére téve. A szeletelő minden fájlt egy tárgyasztalként nyit meg, így ha a tárgyasztalokat egymás után nyomtatod, a tárgyasztalonkénti fájlokat válaszd. Az OrcaSlicerben az „Elrendezés” egy minden tárgyasztalt tartalmazó 3MF-fájlban külön tárgyasztalra teszi egyenként azokat a testeket, amelyek nem férnek el együtt egy tárgyasztalon. A testek tárgyasztalok közötti áthelyezése, elrendezése, a tárgyasztalok sorrendjének módosítása és egy tárgyasztal eltávolítása visszavonható; üres tárgyasztal hozzáadása és egy tárgyasztal elnevezése visszavonási lépés nélkül mentődik a tervvel.

## Rács és illesztés

A rács a tárgyasztal méretét mutatja. Jobbra lent van az **illesztési lépés**: a mozgatás és a méretezés ekkora lépésekben illeszkedik, például 1 mm-esekben. Finom munkához vedd kisebbre, durva elrendezéshez nagyobbra. A szalagon a {{ui:editor.tool.snapToGrid}} utólag a legközelebbi rácspontra helyezi a kijelölt alakzatokat. Mozgatás közben az alakzatok más alakzatokhoz is illeszkednek, lásd a [Kijelölés és elrendezés](chapter:select-and-arrange) fejezetet. Egér nélkül: az [[Alt]]+[[1]]–[[Alt]]+[[0]] billentyűkombinációk a menü megfelelő pontját választják (az [[Alt]]+[[1]] kikapcsolja az illesztést), a [[,]] és a [[.]] pedig egy fokozattal finomabbá vagy durvábbá teszi a lépést. Ez vázlatban is működik.
Egy rövid kattintás a középső egérgombbal, az egér mozgatása nélkül, közvetlenül a mutatónál nyitja meg az illesztési lépés menüjét, vázlatban is; a középső gombot lenyomva tartva a húzás továbbra is a nézetet mozgatja. A 3D-szerkesztőben a címsorában az mm / in kapcsoló is ott van, így bezárás nélkül válthatsz milliméter és hüvelyk között.

> **Tipp:** Amikor részeket pontosan illesztesz egymáshoz, ne forgasd a nézetet. A számbillentyűkkel válts felül- vagy elölnézetre, és nyomd meg az [[O]] billentyűt a lapos megjelenítéshez. Így azonnal látod, hogy két él tényleg egy síkban van-e.

### A beállítások ablaka

A címsorban lévő fogaskerék ({{ui:editor.workspaceSettings}}) megnyitja a beállításokat. Balra kilenc terület van: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} és {{ui:backups.settingsTitle}}. Egy változtatás azonnal érvényes. Alul a(z) {{ui:workspace.makeDefault}} a jelenlegi beállításokat menti alapértelmezésként, így egy új terv ezekkel indul. Egy megnyitott fájl a saját beállításait hozza magával; a mellette lévő {{ui:workspace.useMyDefault}} a mentett színeidet, rácsodat, pontosságodat, illesztőrácsodat és a többit alkalmazza a nyitott tervre, a mértékegységeit és a méretarányát pedig megtartja (a pontosság és az illesztőrács azonos mértékegységek esetén jön át). Ha az alapértelmezéseid nyomtatót is tartalmaznak, annak tárgyasztal-mérete is jön vele; nyomtató nélkül a terv megtartja a saját tárgyasztalát és nyomtatóját. A jobb felső sarokban a(z) {{ui:workspace.close}} bezárja az ablakot. Ez a rész sorban végigmegy a beállításokon. A kezdőlapon a fent lévő {{ui:dashboard.settings}} ugyanazt az ablakot nyitja meg terv nélkül: ott minden változtatás egyből az új tervek alapértelmezésébe kerül, és hiányoznak a gombok, amelyek a beállításokat egy terv és az alapértelmezés között viszik. Az ehhez a böngészőhöz tartozó területek, például a(z) {{ui:backups.settingsTitle}}, ott is megvannak; csak az hiányzik, amihez nyitott terv kell: a korábbi változatok listája, a szalaggombok és a kedvencek listája, a(z) {{ui:workspace.startViewUseCurrent}}, a(z) {{ui:workspace.fitTestMake}} és a 3D-egér felvétele.

A felette lévő {{ui:profiles.title}} több beállításkészletet őriznek, például nyomtatónként egyet. A {{ui:profiles.save}} név alatt menti az ablak beállításait, ebben a böngészőben legfeljebb tizenkettőt; a {{ui:profiles.apply}} a megnyitott tervre teszi őket, mint a {{ui:workspace.useMyDefault}}, a nyomtatóval, a tárgyasztalával és az illesztési lépéssel együtt. A beállításfájl magával viszi őket.

{{ui:workspace.exportSettings}} fájlba menti az ablak beállításait (layerling-settings-<dátum>.json): a színeket, a rácsot, az árnyékokat, a kamerát és az alakzatok alapértékeit, valamint a témát, az eszköztár méretét, a nézetkocka sarkát, az alakzatszíneket és az egyes nyomtatók játékát. Másik számítógépen vagy a böngésző adatvesztése után {{ui:workspace.importSettings}} újra beolvassa a fájlt: az új tervek alapértelmezése lesz, és a megnyitott tervre is rákerül, mint a {{ui:workspace.useMyDefault}}. A billentyűparancsok saját billentyűi is vele mennek.

{{ui:workspace.search}} a területek felett akkor is megtalál egy beállítást, ha nem tudod, melyik területen van. Írd be, hogy **zoom**, és jobbra megjelenik minden kapcsolódó beállítás az összes területről; ott rögtön módosíthatod őket. A keresés a nevekben, a magyarázatokban és a menük lehetőségeiben keres. A terület melletti szám mutatja, hány beállítást talált ott; a területre kattintva az egész megnyílik, a találatok meg vannak jelölve. Az [[Esc]] vagy a kereszt törli a keresést.

### Megjelenés: téma és nézetkocka

A(z) {{ui:workspace.theme}} az egész program színsémáját választja ki: a(z) {{ui:workspace.themeSystem}} a számítógépet követi, ezenkívül van {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} és {{ui:workspace.themeGraphite}}. A szerkesztő jobb felső sarkában is átállíthatod.

![A szerkesztő az Ezüst színvilágban: semleges szürke felületek és világos munkaterület.](shot:editor-silver)

A(z) {{ui:workspace.shapeColors}} az alakzattár képein azt a színt mutatja, amellyel egy új alakzat indul (a fajtája színét, vagy azt, amelyet a(z) {{ui:inspector.saveDefaults}} gombbal mentettél). Ha inkább szürke képeket szeretnél, kapcsold ki; a böngésző megjegyzi a választásodat.

A {{ui:workspace.viewCubePosition}} a {{ui:workspace.appearance}} alatt a nézetkockát a munkaterület egy másik sarkába teszi: {{ui:workspace.viewCubePositionTopLeft}} (ahogy mindig is volt), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} vagy {{ui:workspace.viewCubePositionBottomRight}}. A bal felső sarkon kívül minden sarokban a nézetsáv feljebb kerül, a kocka által szabadon hagyott helyre. Jobb alul a kocka közvetlenül a {{ui:inspector.snapGrid}} vezérlő fölött áll. Amíg jobb oldalon egy alakzat tulajdonságai nyitva vannak, a jobb oldali kocka balra kitér előlük. A sarok ebben a böngészőben megmarad, és minden tervre érvényes. Keskeny ablakban, például telefonon, a beállítás rejtve van, és a kocka a bal felső sarokban marad.

{{ui:workspace.viewCentredOnOpenArea}} (kezdettől bekapcsolva) a 3D nézetet arra a részre igazítja, amelyet a jobb oldali tulajdonságpanel szabadon hagy. A teljes szélességre igazítva a modell a közép bal oldalán van, és vonalai egy, a panel mögötti pont felé futnak, így a horizont ferdének tűnhet, pedig a nézet nincs elforgatva. A panel helye akkor is szabad marad, amikor semmi sincs kijelölve, így kijelöléskor semmi sem mozdul; a nézet csak akkor csúszik el, amikor a panel kis méretre vált, leválik vagy visszakerül a helyére. A választás a böngésző minden tervére érvényes.

### Szalag: méret és gombok

Az {{ui:workspace.toolbarSize}} a {{ui:workspace.ribbon}} alatt kisebbé vagy nagyobbá teszi a felső szalag gombjait, az alakzatmenüjét, a bal oldali nézetsávot és a jobb oldali tulajdonságpanelt: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (ahogy mindig is volt) vagy {{ui:workspace.toolbarSizeLarge}}. A kicsi laptopon több helyet hagy a munkasíknak; a nagyot könnyebb eltalálni nagy képernyőn vagy ujjal. Nagy gombokkal a szalag több csoportja csukódik össze egyetlen gombbá, ha az ablak túl keskeny hozzájuk; csak akkor kerülnek egy második sorba, ha ez sem elég, vagy ha a {{ui:editor.ribbonPin}} be van kapcsolva. A méret a beállítások {{ui:workspace.ribbon}} lapján van, ebben a böngészőben megmarad, és minden tervre érvényes.

A {{ui:workspace.ribbonButtons}} kiveszi a szalagról azokat a csoportokat és gombokat, amelyeket sosem használsz. Egy csoportra kattintva megnyílik a listája: a {{ui:workspace.ribbonGroupShown}} az egész csoportot veszi ki, egy gomb melletti pipa csak azt a gombot. Az {{ui:workspace.ribbonShowAll}} mindent visszahoz. A gomb nélkül maradt csoport eltűnik, a többi előrébb lép, így a szalagból több fér el egy sorban.

![A munkaterület beállításainak Szalag oldala a szalagról levehető csoportok és gombok listájával.](shot:settings-ribbon)

Amit kiveszel, az csak a szalagról hiányzik: a parancskereső ([[Ctrl]]+[[K]]) továbbra is megtalálja, és a billentyűje továbbra is elindítja. A csoport melletti nyilak a listában felfelé vagy lefelé, így a szalagon is odébb viszik; a {{ui:workspace.ribbonResetOrder}} visszaállítja az eredeti sorrendet. A gomb melletti nyilak ugyanígy mozgatják a gombot a csoportján belül. A Súgó mindig megmarad. Az Alakzatok csoport a többihez hasonlóan mozgatható és kivehető; a panelje a parancskeresőből továbbra is megnyílik. A választást ez a böngésző jegyzi meg, és bekerül a {{ui:workspace.exportSettings}} fájljába is. A 3D-szerkesztőre vonatkozik; a vázlatnak saját sávja van. Ott a(z) {{ui:editor.group.clipboard}} és a(z) {{ui:editor.group.history}} elöl áll, amíg a 3D-szalagon a(z) {{ui:editor.group.shapes}} előtt állnak; a(z) {{ui:editor.group.shapes}} mögé helyezve a(z) {{ui:sketch.group.select}} mögött maradnak.

Az a csoport, amelyből gombokat vettél ki, kis nyilat mutat az alsó szélén. Tartsd rajta az egeret vagy koppints rá, és a gombok megnyílnak alatta, használatra készen. Összecsukott csoportnál a nyíl a megnyitott doboz szélén van. A lista fölötti {{ui:workspace.ribbonMore}} kikapcsolja a nyilat. Az egészében kivett csoportnak nincs nyila, és az egyszerű módban sincs.

A(z) {{ui:workspace.ribbonFold}} egy csoport listájában, a(z) {{ui:workspace.ribbonGroupShown}} alatt azt adja meg, mit tegyen a csoport, ha az ablakban nincs hely mindegyiknek. A(z) {{ui:workspace.ribbonFoldAuto}} az alapbeállítás: a legritkábban használt csoportok csukódnak össze először. A(z) {{ui:workspace.ribbonFoldAlways}} széles ablakban is egyetlen gombbá csukva tartja a csoportot, így kevés helyet foglal, mégis kéznél van. A(z) {{ui:workspace.ribbonFoldKeep}} csak az összes többi után csukja össze. A(z) {{ui:workspace.ribbonResetOrder}} ezt a választást is visszaállítja. A(z) {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} és {{ui:editor.section.surface}} négy önálló csoport: mindegyik külön mozgatható, összecsukható és kivehető. A lista tetején a {{ui:workspace.ribbonFoldAll}} egyszerre összecsukja az összes csoportot, így a szalag rövid marad, és minden csoport az egér alatt nyílik ki; a {{ui:workspace.ribbonUnfoldAll}} visszavonja.

Ugyanez magában a menüszalagon is megy: kattints jobb gombbal egy csoport nevére (táblagépen tartsd rajta az ujjad). A menüben megadhatod, hogyan csukódjon össze, balra vagy jobbra viheted, leveheted a menüszalagról, vagy megnyithatod ezt: {{ui:ribbonMenu.settings}} A levett csoportot a beállításokban hozhatod vissza. Egyszerű módban nincs ilyen menü.

A {{ui:favorites.title}} egy helyre gyűjti a leggyakrabban használt eszközöket bármelyik csoportból. Kattints jobb gombbal a szalag egy gombjára vagy a könyvtár egy alakzatára, és válaszd a {{ui:favorites.add}} pontot; táblagépen ehelyett tartsd rajta egy pillanatig az ujjad. A fenti listában a gomb melletti csillag ugyanezt teszi. A kedvencek saját csoportként állnak a {{ui:editor.group.file}} mellett. Húzd le a nevét a nézetbe, és sávként lebegnek a nézet fölött, mint a mérősáv: az első gombja összecsukja, a gombot húzva mozgatod, és a szalag fölött elengedve visszakerül oda. A jobb alsó fogantyú adja meg, hány gomb áll egymás mellett, egy oszloptól egy sorig. A sorrendet úgy módosítod, hogy egy kedvencet egy másikra húzol (táblagépen egy pillanatig tartsd rajta az ujjad, majd mozgasd), vagy jobb gombbal kattintasz rá. Egy kedvenc akkor is megmarad, ha a gombját kiveszed a saját csoportjából. Minden ebben a böngészőben marad, és a {{ui:workspace.exportSettings}} fájljába is bekerül. Ha a beállításokban a {{ui:favorites.title}} alatt kiveszed a pipát innen: {{ui:workspace.ribbonGroupShown}}, a kedvencek eltűnnek a szalagról és lebegő sávként is elrejtődnek; a könyvtár megtartja a kedvenceit, és a megjelöltek a beállítások listájában maradnak.

### Megjelenés: gyors mód

A(z) {{ui:workspace.fastMode}} lassabb számítógépekhez való. Kikapcsolja az árnyékokat, az élvonalakat minden testen és a kamera tehetetlenségét, és a nézetet csak a képernyő felbontásában rajzolja. A saját beállításaid későbbre elmentve maradnak, az általa átvett kapcsolók pedig a(z) {{ui:workspace.offInFastMode}} feliratot mutatják, amíg be van kapcsolva. Hogy mi segít még egy lassú gépen, azt lent, „Ha a layerling lassúnak tűnik” alatt találod.

### Megjelenés: a munkaterület és a vázlat színei

A munkaterület színeit a(z) {{ui:workspace.appearance}} alatt állítod: {{ui:workspace.backgroundColor}} és {{ui:workspace.surfaceColor}} a világos témához (a sötét témák megtartják a sajátjukat), a rács színe mellett a(z) {{ui:workspace.workplane}} alatt. Minden szín egy gomb, amely mutatja. Egy kattintás kis ablakot nyit színmezővel, kész színek sorával, egy hexadecimális értéknek való mezővel és egy nyíllal, amely a színt a layerling alapértékére állítja vissza. Az [[Enter]] átveszi a begépelt hexadecimális értéket, ahogy az ablakon kívüli kattintás is.

A vázlatnézetnek saját színei vannak: {{ui:workspace.sketchBackground}} a lap körüli ablakhoz, {{ui:workspace.sketchPlateColor}} a rács alatti laphoz és {{ui:workspace.sketchGridColor}}, mind a világos témához. A(z) {{ui:workspace.sketchGridMajorColor}} a vázlat sötétebb rácsvonalainak saját színt ad; enélkül a rácsszínből rajzolódnak. {{ui:workspace.sketchMatch}} egy kattintással átveszi a munkaterület színeit, a sötétebb vonalakét is. A beállítások ablaka vázlat rajzolása közben is megnyílik, ott azonnal látod az új színeket.

A(z) {{ui:workspace.classicLook}} úgy állítja be a munkaterületet, ahogy a Tinkercad mutatja: fehér háttér, világoskék milliméterrács minden centiméternél erősebb vonallal, fekete élvonalak, felülről jövő fény lágy árnyékokkal. Utána minden értéket külön is módosíthatsz. Mind úgy indul, ahogy a layerling mindig is kinézett, és hogy mi a jó, az a monitorodon is múlik.

![A Megjelenés alatti beállítások: háttér- és munkasíkszínek a világos témához, és az élvonalak kapcsolója minden testhez.](shot:settings-appearance)

![A szerkesztő sötét színsémában. A színsémát a jobb felső sarokban állítod: Rendszer, Világos, Ezüst, Sötét vagy Grafit.](shot:editor-dark)

### Megjelenés: tengelynyilak és élvonalak

A {{ui:workspace.showAxes}} (alapból bekapcsolva) három nyilat rajzol a tárgyasztal bal első sarkába: az **X** pirosan jobbra, az **Y** zölden hátra, a **Z** kéken felfelé mutat, ahogy a helyzetmezők számolnak. Ez a jobbkéz-szabály, amelyet a Tinkercad, a CAD-programok és a szeletelők is használnak. Ha a munkasík egy lapon van, követik. Itt kapcsolhatod ki őket, ha útban vannak. Amíg a nyilak be vannak kapcsolva, a rács középkeresztje is az ő színüket kapja: az X menti vonal piros, az Y menti zöld, így egy kis alkatrésznél is rögtön látod, merre fut melyik tengely. A vázlatban a két nullvonal is ezeket a színeket kapja.

A(z) {{ui:workspace.edgeLines}} minden testre körvonalat rajzol {{ui:workspace.edgeColor}} színnel (először feketével, mint a Tinkercad): segít, ha a sötét színek összefolynak. Alapból ki van kapcsolva, a nagyon nagy importált hálók pedig kimaradnak.

![Három sötét test bekapcsolt élvonalakkal: a körvonalak elválasztják őket.](shot:edge-lines)

A {{ui:workspace.strongHoles}} a lyukakat sötétebb szürkével, kevésbé átlátszóan és sötét körvonallal rajzolja. Segít, ha egy lyukat nehéz megtalálni az átlátszó testek között. Az élvonalakkal ellentétben gyors módban is bekapcsolva marad.

{{ui:workspace.holeOpacity}} alatta azt állítja, mennyire tömören rajzolódnak a lyukak, 10 és 90 százalék között. Kisebb értéknél jobban látszik, hol ér egy lyuk egy testhez. Kezdetben automatikus: 52 százalék, vagy {{ui:workspace.strongHoles}} mellett 72; a csúszkára duplán kattintva ide tér vissza.

{{ui:workspace.holeColor}} a még nem csoportosított lyukak szürkéjét váltja fel. {{ui:workspace.holeColorBody}} minden lyukat abban a színben rajzol, amely tömör testként a sajátja, {{ui:workspace.holeColorCustom}} mindegyiket abban a színben, amelyet itt választasz: {{ui:workspace.holeColorOwn}}. A színes lyukak körül mindig sötét vonal van, hogy ne nézd őket átlátszó testnek, és {{ui:workspace.strongHoles}} ilyenkor csak tömörebbé teszi őket. Csak a nézet változik, a testek és az exportált fájl nem.

{{ui:workspace.surfaceOpacityBelow}} csak akkor halványítja a munkasíkot, amikor alulról nézed: 100 százaléktól (mint felülről) 0 százalékig, ahol csak a rács marad. A csúszkán dupla kattintás visszaállít 100-ra.

A {{ui:workspace.flushFaces}} beállítja, hogyan jelenjenek meg az egy síkban lévő felületek. A {{ui:workspace.flushFacesHatch}} (alapértelmezett) nyugodtan tartja a nézetet, és átlós sraffozással jelöli a kijelölt testek átfedő sík felületeit az összes többi látható testhez képest; a görbült felületek és a 20 000 háromszögnél finomabb hálók kimaradnak. A {{ui:workspace.flushFacesCalm}} ugyanazokkal a kis mélységi eltolásokkal nyugodtan, villódzás és jelölések nélkül tartja a kivágások, a kijelölt és a nem kijelölt testek egy síkban lévő felületeit. A {{ui:workspace.flushFacesFlicker}} kikapcsolja a mélységi eltolást, így a felületek villódznak (a megjelenés videókártyától és böngészőtől függ). A böngésző minden tervére érvényes. Ahol két test lapjai egy síkban fekszenek, az adott helyre kattintva a kisebb test lesz kijelölve; csak egy lyuk, vagy ha nincs ott lyuk, a már kijelölt test előzi meg. Ugyanez a test látszik is ott (kivéve a(z) {{ui:workspace.flushFacesFlicker}} beállításnál).

### Megjelenés: fény és árnyékok

A(z) {{ui:workspace.showShadows}} be- és kikapcsolja a vetett árnyékokat. Két csúszka állítja, hogyan világítódnak meg a testek. A(z) {{ui:workspace.shadowStrength}} azt adja meg, mennyire sötétek a vetett árnyékok, a(z) {{ui:workspace.shadeContrast}} pedig a fényt az egyenletes környezeti fénytől a fő fény felé tolja: az „erős” felé az árnyékos oldalak sötétebbek és az árnyékok jobban látszanak, a „lágy” felé minden laposabb. A legfelső végén a kontraszt nagyon erős, így az árnyékos oldalak és az árnyékok tényleg sötétek. A(z) {{ui:workspace.shadowSoftness}} élesek helyett lágyakká teszi az árnyékok széleit. A(z) {{ui:workspace.lightAzimuth}} a tárgyasztal körül forgatja a fő fényt (0° elölről, 90° jobbról), a(z) {{ui:workspace.lightElevation}} pedig megemeli; 90°-nál a Tinkercadhez hasonlóan függőlegesen a tárgyasztal fölött áll, és az árnyékok pontosan a testek alá esnek. A(z) {{ui:workspace.softLighting}} a fény nagy részét onnan hozza, ahonnan nézel, és a nézettel együtt forog: egyetlen lap sem marad sötét, és egy sötét színű, felfelé néző lap sem ég ki fehérré. A fő fény az árnyékokhoz kicsit megmarad, és a kontrasztcsúszka továbbra is működik. Ha alacsony fénynél még látszik egy világos csillogás, emeld a(z) {{ui:workspace.lightElevation}} értékét 90°-ra: akkor olyan, mint a Tinkercad. A(z) {{ui:workspace.lightReset}} mindent visszaállít.

### Megjelenés: méretek a munkasíkon

A(z) {{ui:workspace.showMoveDimensions}} húzás közben mutatja, mennyit mozgatsz, a(z) {{ui:workspace.showOriginDimensions}} pedig a kijelölés távolságait a tárgyasztal origójától, több kijelölt testnél is. A(z) {{ui:workspace.dimensionsAlwaysVisible}} beállítással ezek a méretek – és ha egy test nem a tárgyasztalon áll, a tárgyasztal feletti magassága is – folyamatosan látszanak, nem csak húzás közben. Amíg egy elforgatott test ki van jelölve, a szögei alatta, a munkasíkon látszanak; a(z) {{ui:workspace.showRotationAngles}} ezt kikapcsolja. Bővebben a [Mérés és jegyzetek](chapter:measuring-and-notes) fejezetben.

### Kezelés: kijelölés és mozgatás

{{ui:workspace.selectBeforeMoving}}: egy testet ilyenkor előbb ki kell jelölni, és csak a következő húzás mozgatja. Segít, ha gyerekek vagy sietős kezek nyúlnak a testekhez, és érintőképernyőn.

{{ui:workspace.frameByDirection}}: a jobbra húzott keret csak azt jelöli ki, ami teljesen benne van, a balra húzott mindent, amihez hozzáér (szaggatott vonallal rajzolódik), mint a SketchUpban.

A(z) {{ui:workspace.doubleClickOpensSketch}} azt állítja, hogy egy kihúzott vázlatra duplán kattintva újra megnyílik-e a vázlat, mint a Tinkercadben, a(z) {{ui:workspace.doubleClickOpensGroup}} pedig azt, hogy egy csoportra vagy kötegre duplán kattintva megnyílik-e a szerkesztése. A(z) {{ui:workspace.doubleClickCentersView}} azt állítja, hogy az üres munkasíkra duplán kattintva a nézet arra a helyre ugrik-e.

A(z) {{ui:workspace.objectSnap}} húzás közben más alakzatokhoz illeszti egy alakzat széleit és közepét; a jobb alsó rácsmenüben ugyanez a kapcsoló van. A(z) {{ui:workspace.cruise}} az új alakzatot az egérmutatón lógatja, és a mutató alatti lapra fekteti, mint a Cruise a Tinkercadben; kikapcsolva az új alakzat a tárgyasztal közepén jelenik meg. Bővebben a [Kijelölés és elrendezés](chapter:select-and-arrange) fejezetben.
{{ui:workspace.snapHighlight}} (a rácsmenüben: {{ui:inspector.snapHighlight}}) vékony, átlátszó táblát állít minden olyan vonalra, amelyhez egy alakzat húzás vagy átméretezés közben hozzátapad, erősebben ott, ahol egy egész lap egy vonalba esik. Amíg be nem kapcsolod, ki van kapcsolva.

{{ui:workspace.pasteCentered}}: A beillesztés a részeket a munkasík közepére teszi, és együtt rá is ejti őket, nem oda, ahonnan jöttek. Hasznos más programokból másolt részekhez, amelyek messze a tárgyasztaltól kerülhetnek.

{{ui:workspace.moveAlongShapeAxes}}: Ha egy elforgatott vagy megdöntött alakzat van kijelölve, a nyílbillentyűk, a húzás, valamint a piros, a zöld és a fel/le fogantyú a saját tengelyei mentén mozgatja a rács helyett, a rózsaszín segédvonalak pedig az ugyanúgy elforgatott alakzatokhoz igazítják. Tartsd lenyomva a [[J]]-t, ha inkább a rács mentén mozgatnád.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Amíg egy elforgatott vagy megdöntött alakzat a saját tengelyei mentén mozog (lenyomott [[J]]-vel, vagy bekapcsolt {{ui:workspace.moveAlongShapeAxes}} beállítással), egy az alakzathoz igazított munkasík látszik. Ez csak segédlet: a munkasík és az új alakzatok helye nem változik.

### Kezelés: egér és kamera

A(z) {{ui:workspace.zoomSpeed}} egy csúszka lassútól gyorsig: milyen gyorsan nagyít a görgő és az érintőpad; a nagyítás gombjai és billentyűi megtartják a saját kis lépéseiket. A(z) {{ui:workspace.panSpeed}} szintén csúszka lassútól gyorsig: milyen gyorsan követi a nézet az egeret eltoláskor; középen a megfogott pont a kurzor alatt marad. {{ui:workspace.cameraInertia}}: ha elengeded az egeret, a nézet még egy pillanatig forog vagy csúszik, és finoman lelassul. Kikapcsolva azonnal megáll, mint a Tinkercadben és a Fusion 360-ban.

### Mentés és exportálás

{{ui:workspace.stlAsDownload}}: A Chrome és az Edge minden alkalommal ugyanabba a fájlba írja az STL- vagy 3MF-fájlt. Kapcsold be, ha inkább egyszerű letöltést szeretnél: a böngésző ilyenkor számozza a fájlokat, név (1).stl, név (2).stl.

{{ui:workspace.lylAsDownload}}: Egyes gépeken a Chrome és az Edge mentési ablaka nem ad vissza fájlt. Kapcsold be, hogy kimaradjon: az Exportálás > LYL, a [[Ctrl]]+[[S]] és a Mentés másként ilyenkor mindig a Letöltések mappába teszi a tervet.

{{ui:workspace.confirmTabClose}}: Ha egy terv nyitva van, a lap bezárása vagy újratöltése előhozza a böngésző saját kérdését („Elhagyod a webhelyet?”). A terveid minden változtatás után mentődnek, így a kérdés csak emlékeztető. A szövege a böngészőé.

### Megjelenés: a nézet

{{ui:workspace.startInPerspective}}: a szerkesztő ilyenkor perspektivikus nézetben nyílik meg a lapos helyett.

{{ui:workspace.startWithScrollbars}}: a terv ilyenkor a nézet görgetősávjaival nyílik meg. A beállítás a tervvel és a {{ui:workspace.makeDefault}} gombbal is mentődik.

{{ui:workspace.showViewBar}}: kikapcsolva a nézetsáv hiányzik a 3D szerkesztőből; a vázlat megtartja a sajátját. A mérőeszközök vele együtt eltűnnek, hacsak nincs bekapcsolva: {{ui:workspace.measureBar}}. Ekkor saját sávban állnak, amely a nyilánál húzva mozgatható, rákattintva becsukható. Mindkettőt ez a böngésző jegyzi meg, nem a terv.

{{ui:workspace.viewBarOpensOnHover}}: a becsukott nézetsáv kinyílik, amíg az egér a nyila fölött van, és nem sokkal azután, hogy az egér elhagyta, újra becsukódik, hacsak valamelyik eszköze nincs használatban. Ha így nyitva van, egy kattintás a nyílra nyitva tartja. Csak egérrel működik; érintőképernyőn egy koppintás nyitja ki a sávot, mint eddig.

{{ui:workspace.showStepNotices}}: egy lépés, például egyesítés után a nézet bal felső részén rövid üzenet mondja el, mi történt, és felajánlja a(z) {{ui:shortcuts.undo}} lehetőséget. Kikapcsolva ezek az üzenetek elmaradnak; azok, amelyek valamit kérnek tőled vagy hibát jeleznek, továbbra is megjelennek, és a szalagon a(z) {{ui:editor.tool.undo}} gomb rámutatáskor továbbra is megnevezi a lépést.

{{ui:workspace.showHoverHints}}: a kis feliratok, amelyek akkor jelennek meg, ha az egér egy gombon, egy fogantyún vagy egy nyilon megpihen. Kikapcsolva sehol sem jelennek meg; a kérdőjelek és a parancskeresés ([[Ctrl]]+[[K]]) továbbra is elmagyarázzák az eszközöket. Kikapcsolt állapotban az alatta lévő {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} megtartja a tippeket a szalagon, a nézetsávon és az ablakokban, és csak a 3D nézet és a vázlat fölött veszi el őket.

{{ui:workspace.showToolCards}}: Tartsa az egeret egy másodpercig egy eszközön, és egy kártya elmondja, mire való, sok eszköznél képpel. A könyvtár alakzatainak és sok beállításnak is van kártyája. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) kattintásra ugyanezt a szöveget és képet mutatja, táblagépen is.

{{ui:workspace.viewCubeKeepsTurn}}: a nézetkocka Felül vagy Alul lapjára kattintás, vagy az 5 és 6 billentyű, egyenesen lefelé vagy felfelé néz, és a nézetet úgy elforgatva hagyja, ahogy áll, a legközelebbi negyedfordulatra kerekítve. Ha jobbról nézted a tálcát, a jobb oldal marad alul. Kikapcsolva, ahogy kezdetben, az eleje mindig alul van.

{{ui:workspace.viewCubeLocksSideView}}: alapból kikapcsolva. Bekapcsolva a nézetkocka egy oldalára kattintva vagy az [[1]]–[[6]] billentyűkkel a nézet laposan rögzítve marad azon az oldalon, amíg az [[Esc]] gombbal, a lakattal vagy ugyanazzal az oldallal fel nem oldod. Kikapcsolva a nézet arra az oldalra fordul, és azonnal szabadon forgatható. A böngésző minden tervére érvényes.

A(z) {{ui:workspace.startView}} azt a szöget adja meg, amelyben egy új terv megnyílik, és amelyhez a(z) {{ui:camera.home}} visszatér. Forgasd és nagyítsd a nézetet, ahogy tetszik, majd kattints a(z) {{ui:workspace.startViewUseCurrent}} gombra; a(z) {{ui:workspace.startViewStandard}} visszahozza a szokásos elölről-jobbról nézetet. Ebben a böngészőben minden tervre érvényes. Egy újra megnyitott terv továbbra is úgy nyílik meg, ahogy otthagytad.

A(z) {{ui:workspace.overhangAngle}} az a szög, amelytől egy lap túlnyúlásnak számít, ha a láthatósági menüben bekapcsolod a túlnyúlások megjelenítését: az ilyen lapok piros-fehér sraffozást kapnak. A 30° óvatos, a 70° jó nyomtatási hűtéssel számol; a 45° a szokásos kiindulás. Amíg látszanak, a nézet alatti sor megadja a legmeredekebb túlnyúlást, és hogy hány cm² igényel támaszt.

A(z) {{ui:workspace.booleanTriangleLimit}} korlátozza, hány háromszöge lehet egy importált hálónak, amikor vágod, egyesíted vagy metszed, mert ez a böngésződben számolódik. A korlát fölötti háló nem kerül feldolgozásra; előbb egyszerűsítsd a hálót, vagy emeld a korlátot, ha a számítógéped bírja. Egy magasabb korlát néhány másodpercre lefagyaszthatja a szerkesztőt.

### Mérés: mértékegységek, lépték és illesztési lépések

A(z) {{ui:workspace.measurement}} alatt állítod be a(z) {{ui:workspace.units}} értékét, azt a mértékegységet, amelyben a méretek látszanak ({{ui:workspace.scale}}: milliméter, centiméter vagy méter a metrikus, col vagy láb az angolszász rendszerben), hogy egy szám hány tizedesjegyet mutat ({{ui:workspace.accuracy}}), a(z) {{ui:workspace.snapGrid}} értékét, amelyhez a mozgatás és a méretezés illeszkedik, és saját illesztési lépéseket a(z) {{ui:workspace.customSnapGrids}} alatt.

A beállításokban a {{ui:workspace.measurement}} alatt adod meg a {{ui:workspace.units}} értékét. {{ui:units.imperial}} beállítással a layerling minden méretet colban mutat: az alakzaton, a tulajdonságpanelen, a mérőszalagon és a vonalzón. Az illesztőrács ilyenkor 1/64 és 1 col közötti lépéseket kínál, a tárgyasztal rácsa pedig colban rajzolódik (1/8 és 1 col között, alapból 1/4 col), minden egész colnál erősebb vonallal (1 colos rácsnál minden lábnál). A {{ui:workspace.inchFormat}} alatt választod ki, hogy a colok törtként jelenjenek meg, mint a Tinkercadben (1 5/8, 1/64 colra kerekítve), vagy tizedes törtként (1,625), annyi tizedesjeggyel, amennyit a {{ui:workspace.accuracy}} alatt beállítottál. Bármelyiket begépelheted, az „1 5/8” alakot is. Gyorsabban váltasz milliméter és hüvelyk között a Tulajdonságok ablak alján a {{ui:inspector.snapGrid}} melletti kis **mm | in** (ha a terv építőkockákat tartalmaz vagy **stud** egységet használ, megjelenik egy harmadik {{icon:BrickUnitIcon}} gomb is) kapcsolóval: ugyanúgy változtatja a mértékegységet, a lap rácsát és a rögzítési lépést, mint a beállítások, ennél a tervnél.

Ugyanitt a {{ui:workspace.customSnapGrids}} alatt saját illesztési lépéseket adhatsz hozzá: egy nevet és egy méretet milliméterben, például „Tűosztás 2,54 mm” a DIP chipek, tüskesorok és próbapanel-furatok osztásához, vagy „MX Key Unit” 19,05 mm-rel a billentyűzetgombok osztásához. Az illesztési lépés menüje ezután ezt a méretet egészben, felezve és negyedelve kínálja fel (1 ×, ½ × és ¼ ×), így az alakzatokat egy, fél vagy negyed osztással mozgathatod. Ha csak magát a méretet szeretnéd, vedd ki mellette a pipát a {{ui:workspace.customSnapGridParts}} elől; a menüben ekkor csak ez az egy lépés lesz. A saját lépések a tervvel együtt mentődnek, és a {{ui:workspace.makeDefault}} gombbal is továbbvihetők. A menü a szabványos lépések után, a lista sorrendjében mutatja őket: húzz egy lépést az előtte lévő fogantyúnál, mozgasd a fogantyú melletti nyilakkal, vagy rendezd mindet egyszerre a legkisebbtől a legnagyobbig a {{ui:workspace.customSnapGridSort}} gombbal.

{{ui:workspace.browserBackLeaves}}: a böngésző Vissza gombja a tervből a kezdőlapra visz. Kapcsold ki, ha egy billenthető görgő vagy az egér oldalsó gombja véletlenül kidob a tervből; ekkor a Vissza nyitva hagyja a tervet, a kezdőlap gombbal pedig továbbra is kiléphetsz. Amíg a középső gombot nyomva tartod a nézet mozgatásához, a Vissza mindenképpen figyelmen kívül marad.

{{ui:workspace.cornerRulerColor}}: a derékszögvonalzó szárai, osztásai és fogantyúi ezt a színt kapják, a böngésző minden tervében. Saját szín nélkül a világos témákban barnák, a sötétekben narancssárgák; a színmező kerek nyila ezt állítja vissza.

{{ui:workspace.startWithCornerRuler}}: ebben a böngészőben ekkor minden új terv derékszögvonalzóval indul az origóban, lásd [Mérés és jegyzetek](chapter:measuring-and-notes). A meglévő tervek változatlanok maradnak, és ha egy tervből eltávolítod a vonalzót, az nem jön vissza. Alatta a {{ui:workspace.startCornerRulerPlace}} választása {{ui:workspace.startCornerRulerPlace.origin}} vagy {{ui:workspace.startCornerRulerPlace.plateCorner}}: a vonalzó ekkor a terv tárgyasztalát fogja át, a sarka elöl balra van.

### Munkasík: tárgyasztal és nyomtató

A(z) {{ui:workspace.printer}} a munkasíkot a nyomtatód tárgyasztalához igazítja, és megjelöli azokat a testeket, amelyek túlnyúlnak rajta, lásd [Nyomtatás](chapter:printing). A(z) {{ui:workspace.showPlateLabels}} ráírja a tárgyasztalra a terv nevét, kiválasztott nyomtatónál pedig annak nevét és nyomtatási terét is.

A(z) {{ui:workspace.printerPlay}} az az oldalankénti hely, amelyre egy nyomtatott csapnak szüksége van, hogy a nyomtatódon nyomtatott furatban forogjon. A(z) {{ui:workspace.fitTestMake}} a tárgyasztalra teszi az illesztési tesztet, amely ezt méri; az új fedelek, anyák, menetes furatok és más, egymásba illeszkedő alakzatok, a(z) {{ui:editor.tool.split}} csatlakozói és a hézagellenőrzés hézaga ezután ebből indul, lásd [Nyomtatás](chapter:printing). Ebben a böngészőben marad, nem a tervben.

A(z) {{ui:workspace.size}} saját méretet ad a tárgyasztalnak, {{ui:workspace.width}} és {{ui:workspace.length}} milliméterben vagy a választott mértékegységben. A rács mindig átmegy az origón, így az erősebb vonalak a tengelyeken vannak, bármekkora is a tárgyasztal.

### Munkasík: rács

A(z) {{ui:workspace.showGrid}} megjeleníti vagy elrejti a rácsot a tárgyasztalon. A(z) {{ui:workspace.gridBlockSize}} a vonalai távolságát állítja, a(z) {{ui:workspace.gridMajorEvery}} pedig azt, hogy minden 5. vagy 10. rácslépésnél jön-e egy erősebb vonal; a(z) {{ui:workspace.gridMajorColor}} saját színt ad ennek a vonalnak, amelyet a tárgyasztal széle is átvesz, kikapcsolt {{ui:workspace.showAxes}} mellett pedig a középső kereszt is. A(z) {{ui:workspace.gridColor}} a szokásos vonalak színe.

Minden rácsvonal vastagodik nagyításkor, mint a Tinkercadben, és látható marad kicsinyítéskor. Ha ez sok neked, kapcsold ki a(z) {{ui:workspace.gridLinesGrow}} kapcsolót, és a vonalak minden nagyításnál egy pixel szélesek maradnak, mint a vázlatban.

Ha a rács eltűnt, például mert a színe a tárgyasztal színére lett állítva, a(z) {{ui:workspace.workplane}} terület végén lévő {{ui:workspace.resetGrid}} visszaállítja a láthatóságát, színeit, osztását és vonalvastagságát a szabványra, itt és a(z) {{ui:workspace.makeDefault}} gombbal mentett alapértelmezésben is.

### Alakzatok alapértékei

A(z) {{ui:workspace.shapeDefaults}} alatt kiválasztasz egy alakzatot a(z) {{ui:workspace.shape}} mezőben, és beállítod, mivel indul, amikor hozzáadod: a színét, szélességét, hosszát és magasságát. A szín ugyanaz, amelyet a(z) {{ui:inspector.saveDefaults}} ment el az alakzat tulajdonságaiban. A(z) {{ui:workspace.useAppDefaults}} visszaállítja az alakzatot azokra az értékekre, amelyekkel az alkalmazás indítja. A saját beállításokkal rendelkező alakzatok ezeket a(z) {{ui:workspace.shapeDetails}} alatt mutatják. Az értékek az új alakzatokra érvényesek, nem a tárgyasztalon már állókra. A(z) {{ui:workspace.customLimit}} saját felső határt szab annak, mekkorára tehetik ezt az alakzatot a fogantyúk és a tulajdonságok; üresen a szokásos határok érvényesek.

### Mentett előzmények

A(z) {{ui:workspace.history}} alatt a(z) {{ui:workspace.savedHistory}} csúszka azt adja meg, hány befejezett művelet marad visszavonható, miután mentetted vagy újra megnyitottad a tervet. Az alapérték tervenként 100 művelet. Egy alacsonyabb korlát a terv régebbi visszavonási lépéseit végleg elveti.

## Ha a layerling lassúnak tűnik

A layerling mindent a böngésződben számol és rajzol. Régebbi gépen, gyenge videokártyával vagy több nagy képernyőn ezért a nézet nehézkesnek tűnhet. Ami segít:

- **{{ui:workspace.fastMode}}** a {{ui:workspace.appearance}} alatt egyszerre kikapcsol mindent, ami a nézetnek sokba kerül: az árnyékokat, az élvonalakat minden testen és a kamera tehetetlenségét. A nézetet ráadásul csak a képernyő saját felbontásában rajzolja, ami nagy felbontású képernyőn akár négyszer kevesebb pixel. A saját beállításaid megmaradnak, és újra érvényesek, amint kikapcsolod.
- **A kamera tovább forog:** Ha forgatás után elengeded az egeret, a nézet még egy pillanatig forog, és finoman lelassul. Ez szándékos, nem akadozás. Ha a Tinkercadhez vagy a Fusion 360-hoz szoktál, kapcsold ki az {{ui:workspace.cameraInertia}} kapcsolót a {{ui:workspace.controls}} alatt, és a nézet azonnal megáll.
- **Egyes kapcsolók:** Gyors mód nélkül csak az {{ui:workspace.showShadows}} vagy az {{ui:workspace.edgeLines}} kapcsolót is kikapcsolhatod.
- **Használd a videokártyát:** Chrome-ban nyisd meg a `chrome://gpu` oldalt (Edge-ben az `edge://gpu` oldalt). A „WebGL” mellett „Hardware accelerated” kell, hogy álljon. Ha „Software only” áll ott, a hardveres gyorsítás ki van kapcsolva a böngésző beállításaiban. Windowson a Gépház → Rendszer → Kijelző → Grafika alatt a böngészőhöz a „Nagy teljesítmény” lehetőséget is kiválaszthatod, hogy a valódi videokártyát használja, ne a processzorba épített gyengébbet.
- **Egyszerűsítsd a nagy importált hálókat:** Egy sok százezer háromszögből álló modell bármilyen nézetet lelassít. Hogy hogyan ritkíthatod, az a fájlokról szóló fejezetben van, az „Importált háló egyszerűsítése” résznél.
- **Zárd be a többi lapot:** Minden nyitott layerling-lap és minden más 3D-s oldal ugyanazon a videokártyán osztozik.
