---
title: Mérés és jegyzetek
summary: Mérőszalag, vonalzó és derékszögvonalzó, távolságok az origótól, egy alkatrészhez rögzített jegyzetek és referenciapontok, amelyekhez a dolgok illeszkednek.
---

Egy alkatrész pontos megépítéséhez mérni kell. A layerlingben erre több eszköz van. Egyik sem kerül bele az exportba. A falvastagságot és az alkatrészen belüli réseket legjobb a [metszeti nézetben](chapter:view-and-workplane) mérni a {{ui:camera.sectionMeasure}} eszközzel.

## A mérőszalag

A mérőszalag a bal szélen lévő nézetsáv alsó végén van ({{ui:camera.tapeTools}}). Sarkok, élek és lapok közötti távolságokat mér. Rákattintva hat gomb nyílik meg. A {{ui:camera.addMeasurement}} azonnal be van kapcsolva, így a következő két kattintás a nézetben már mér; a gombra még egyszer kattintva leteszed az eszközt, a gombok pedig nyitva maradnak. Ha a mérések el vannak rejtve, kikapcsolva marad, amíg rá nem kattintasz. Ha eltakarják, amit mérnél, húzd őket a bal oldali fogónál fogva bárhová a munkasíkon; a fogóra dupla kattintás visszateszi őket:

![A mérőszalag a gombjaival: mérés hozzáadása, mérési pontok mozgatása, mérés eltávolítása, teljes élek, mérések megjelenítése vagy elrejtése, minden mérés törlése.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Kattints egy pontra, húzd a következőig, és kattints rá. A távolság felirattal jelenik meg, előtte a tengelyekkel, amelyek mentén halad: X, Y vagy Z egyenesnél, XY, XZ vagy YZ egy síkon át, 3D mindhárom esetén. Vidd a mutatót a felirat fölé, és látod, mennyit nyúlik a mérés az egyes tengelyek mentén; egy pont fölött a koordinátáit. A második pont elhelyezése közben a tengelyek, a távolság és az egyes tengelyek menti kiterjedés a mutató mellett látszik. Az a mérés, amely nagyrészt egy másik test mögött van, halványabb lesz; ha a vonala vagy a felirata fölé viszed a mutatót, újra teljesen látszik. A sarkok és élek mellett egy pont a mutató alatti sík lap közepéhez és egy kerek él – például egy lyuk vagy egy henger pereme – középpontjához is illeszkedik: a felkínált középpontot egy kis kereszt jelöli egy körben; ha a mutató a közelébe ér, a pont odailleszkedik, és egy tipp megmondja, minek a középpontja ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} vagy {{ui:camera.tapeCentreCircle}}).
   Egy hatszögletű, négyzetes vagy más szabályos sokszög alakú furat közepét is felkínálja. A test által eltakart sarkok és élek nem számítanak: egy lyukakkal teli alkatrészen a mögötte lévő fal lyukai már nem veszik el a kattintást, és egy mélyen lévő sarok sem veszi el egy elöl lévő széles furat peremétől. A mérések vékonyan rajzolódnak, mint a rögzített méretek, így tervezés közben is a képernyőn maradhatnak; a pontjaik nagyobbak, amíg a mérőszalag nyitva van.
2. **{{ui:camera.moveMeasurement}}:** Fogd meg a pontokat, és mozgasd őket, a szám követi.
3. **{{ui:camera.deleteMeasurement}}:** Utána kattints egy mérésre, hogy eltávolítsd. Amíg a **{{ui:camera.addMeasurement}}** aktív, a [[Shift]] vagy a [[Ctrl]] (Macen [[Cmd]]) nyomva tartásával egy mérési pontra vagy vonalra kattintva azonnal törölheted anélkül, hogy módot váltanál.
4. **{{ui:camera.tapeWholeEdges}}:** Egy élre kattintva az egészet méri. Egy kerek él az átmérőjét (Ø) adja meg, például egy furat vagy henger pereme, egy ív pedig a sugarát (R); vidd a mutatót a szám fölé, hogy lásd az él menti hosszt. Ha ez ki van kapcsolva, a kattintás ehelyett egy pontot tesz az élre, a második pont pedig bárhová kerülhet, így az átmérőt vagy bármilyen más távolságot mérheted. Az [[Alt]] egy kattintás erejéig megfordítja a kapcsolót. Körön az elsővel szemközti pont beugrik, amikor a mutató a közelébe ér, és a pontok a valódi körön ülnek, így az átmérő pontosan jön ki. A teljes élen mért átmérő megmarad, ha a furat vagy a henger ugyanazon középpont körül más átmérőt kap, például a csoport furatátmérőjével: átkerül az új élre, és az új értéket mutatja.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** Elrejti a lerakott méréseket törlés nélkül, vagy újra megmutatja őket.
6. **{{ui:camera.deleteAllMeasurements}}:** Egyszerre eltávolít minden mérést. Mivel ez nem vonható vissza, a layerling előbb rákérdez; ha nincs mérés, nincs mit tenni.
7. **{{ui:camera.tapeMarkMiddle}}:** Minden mérés közepén egy kis kerek jel ül, az alsó fele kitöltve. [Referenciapontot](#referenciapontok) tesz a mérés közepére: egy kerek élre, például egy lyuk peremére kattintva annak a körnek a középpontjába – importált hálón is, ahol semmi más nem jelöli egy lyuk közepét –, átmérőnél vagy bármilyen egyenes mérésnél pedig a felénél. Az az alakzat, amelyet ezután húzol, a középpontjával a ponthoz illeszkedik. Egy már meglévő pontot nem készít el kétszer. A mérőszalag úgy illeszkedik egy referenciaponthoz, mint egy sarokhoz, így egy kör középpontjától vagy egy vonal közepétől is mérhetsz: jelöld meg, majd kattints a pontra.
8. **{{ui:camera.tapeTypeLength}}:** Ha egy egyenes mérés legalább egyik vége egy testen van, a száma rákattintható. Írj be új hosszt, és nyomd meg az [[Enter]] billentyűt: a második pontnál lévő test a mért vonal mentén addig mozdul, amíg a távolság pontosan ennyi nem lesz, mint a Tinkercad vonalzójánál. Ha csak az első pontnál lévő test van kijelölve, az mozdul. A mérési pontok a testen maradnak, így a mérés követi. Mérj sarokból, élről vagy egy lap vagy lyuk közepéből, hogy az alkatrészeket pontos távolságra tedd: egy lyuk közepétől egy henger tetejének közepéig mérve a henger középponttól középpontig mozdul. Negatív hossz ennyivel az első ponton túlra viszi, például 5 mm-rel egy doboz élén belülre. Egy [referenciapont](#referenciapontok) egyik testhez sem tartozik, ezért két referenciapont között semmi sem mozdul. Ha a mérés két vagy három tengely mentén fut, a mezőben a hossz alatt mindegyikhez van még egy rovat (ΔX, ΔY, ΔZ – a távolságok, amelyek a számra mutatva megjelennek): írj oda, és a test csak az adott tengely mentén mozdul. A [[Tab]] rovatról rovatra lép, az [[Esc]] bezárja a mezőt anélkül, hogy bármi elmozdulna. Ha a számra mutatsz, látod, melyik test mozdul, vagy miért nem mozdulhat egyik sem: zárolva van, mindkét pont ugyanazon a testen van, vagy egyik sincs testen. Az utána megjelenő üzenet megmondja, mi mozdult és mennyit; egy visszavonás visszaállítja.
9. **Vastagság a mutató alatt:** Amíg a **{{ui:camera.addMeasurement}}** aktív, és még nincs lerakott pont, egy lapra mutatva megjelenik, milyen vastag ott a test: a lapra merőlegesen, egyenesen befelé mérve addig, ahol az anyag véget ér, szaggatott vonallal a testen át. Kivájt doboznál ez a fal, tömör hasábnál az egész hasáb, henger oldalán az átmérője. Húzd végig a mutatót az alkatrészen, hogy mérés lerakása nélkül ellenőrizd a falait.

Az [[Esc]] kilép a mérés módból.

## A vonalzó

A {{ui:shape.ruler}} alakzatot az alakzattárból veszed elő. Tisztán mérőeszköz: egyik exportban sem jelenik meg, és nem csoportosítható és nem vágható. Minden testnél, amely hozzáér a vonalzóhoz vagy átfed vele, lebegő számként közvetlenül a nézetben mutatja a kiterjedést. Ezt a számot ott helyben megváltoztathatod, és a test követi. A lebegő plusz jel másolatot készít a mért alakzatról. A rányomott skála milliméterben van; ha az egységet hüvelykre kapcsolod (a jobb alsó kapcsoló), hüvelykben jelenik meg, minden tizenhatod hüvelykhez egy vonással és megszámozott egész hüvelykekkel.

## A derékszögvonalzó

Néha derékszögben jobban mérsz. Kattints a nézetsávon a {{ui:camera.cornerRulerTool}} gombra, majd a munkasíkra. Oda egy derékszögvonalzó kerül két, egymásra merőleges szárral, osztásokkal, mint egy asztalos derékszögön. Ennek sincs saját teste. Ha egy test sarka közelébe kattintasz, a sarka pontosan oda illeszkedik. A terv ott tartja meg a derékszögvonalzót, ahová tetted, egy mentett .lyl fájlban is: amikor újra megnyitod a tervet, ugyanott van, ugyanúgy elforgatva, és ugyanazokról a pontokról mér, amíg el nem távolítod. Ha szinte minden tervben szükséged van rá, kapcsold be a beállításokban a {{ui:workspace.measurement}} alatt a {{ui:workspace.startWithCornerRuler}} lehetőséget: ekkor minden új terv derékszögvonalzóval indul az origóban.

![Egy derékszög a munkasíkon egy test mellett: két derékszögű szár beosztásokkal, és a fogantyú a kis gombjaival.](shot:framing-square)

A derékszögvonalzó a munkasíkon fekszik. Ha az egy test oldalán van, a derékszögvonalzó is azon az oldalon fekszik, lásd a [Nézet és munkasík](chapter:view-and-workplane) fejezetet. Így méretezel egy függőleges falon: tedd a munkasíkot a falra, helyezd a derékszögvonalzót a bal felső sarkára, és kattints a fogantyúra, amíg a szárak jobbra és lefelé nem mutatnak.

- **A fogantyú húzása** mozgatja.
- **Egy rövid kattintás a fogantyúra** 90°-kal elforgatja.
- **A mellette lévő ×** eltávolítja.
- **A szár végén lévő kis kör húzásával** a szár hosszabb vagy rövidebb lesz, egész milliméterenként. A fogantyú alatti legalsó gomb, a {{ui:ruler.armsToPlate}}, mindkét szárat olyan hosszúra állítja, amilyen széles és mély a beállításokban választott nyomtató asztala. A derékszög a terv mellett megőrzi a szárak hosszát, és az újra lerakott átveszi azt.
- **{{ui:ruler.arms}}** (a háromtengelyes gomb, közvetlenül fölötte) minden szárhoz kapcsolót nyit, annak a tengelynek a nevével, amely mentén fut. A síkban fekvő két szár mellett van egy harmadik is, amely a saroknál merőlegesen áll a munkasíkra: az asztalon Z mentén felfelé mutat, saját beosztással, hengerhez vagy bármihez, amit felfelé építesz. Kezdetben ki van kapcsolva: kattints a betűjére, hogy megjelenjen, és a végén lévő kis kört húzva hosszabbíthatod vagy rövidítheted. A síkbeli szárakat ugyanígy kikapcsolhatod, ha útban vannak; egy szár mindig marad. A kijelölt test zöld számai megmaradnak, bármelyik szár látszik is, és a terv megjegyzi, melyek látszanak.
- **A fogantyútól balra lévő kis gomb** azt váltja, honnan mér: egy test külső oldalától (végpont, vonalas ikon) vagy a közepétől (középpont, célkereszt). Minden zöld szám mellett egy ugyanilyen kis kapcsoló van, amely csak azt a számot állítja: egy álló hengernél a két szárban a közepet, magasságban az alját, egy fekvőnél keresztben a közepet, hosszában az egyik végét. Ha mindhárom újra egyezik, a fogantyúnál lévő gomb a közös módot mutatja.

Ha testek állnak valamelyik szárnál, a derékszögvonalzó automatikusan mutatja a méreteiket, akár ki vannak jelölve, akár nem: a vonalzón belüli, egy szár melletti vagy azon átnyúló testek. A rajta kívüli test, a sarok mögött vagy egy szár mellett kívülről, nem kap méretet. Ez csak az alaplapon működik, egy test oldalán nem. A derékszögvonalzó fogantyúja alatti nyilas gomb ezt kikapcsolja, így csak a kijelölt testek mutatják a méreteiket; a tervvel együtt mentődik.

Ha kijelölsz egy testet, a derékszögvonalzó zölddel mutatja, milyen messze van a saroktól, mindkét szár mentén és magasságban. Egy zöld számra kattintva távolságot gépelhetsz be, és a test pontosan oda mozdul. Több kijelölt testnél ezek egynek számítanak: a vonalzó a közös körvonalukat méri, egy begépelt érték pedig együtt mozgatja őket anélkül, hogy az egymáshoz viszonyított helyzetük megváltozna.

A zöld számok segédvonalai a padlón futnak, abban a síkban, amelyben a derékszögvonalzó fekszik, a test alatti vagy melletti pontig; a magasságnak saját nyila van. Minden szám kapcsolója a szám keretében ül. A szárak és az osztások vonalak a térben: az előttük álló test eltakarja őket, ahogy egy valódi derékszöget is eltakarna. A fogantyú alatti kis szem ezt kapcsolja: áthúzott szemnél a testek eltakarják a vonalzót (ez a kezdőállapot), nyitott szemnél a vonalzó mindenen felül látható marad. A szárakon lévő számok elhalványulnak ott, ahol egy test áll előttük.

Középpontnál a zöld számok a test közepéig számolnak, magasságban is. Így egy gömböt a középpontjával pontosan 15 mm-re helyezel egy éltől, a sugár levonása nélkül. Egy falon egy lyukat így helyezel el balról 40, felülről 190 mm-re: jelöld ki a lyukat, válts középpontra, gépeld be a 40-et és a 190-et. A magasság ott a faltól kifelé számol.

A mérőszalag és a derékszögvonalzó is a helyén marad, amíg vázlatot készítesz, és visszatér a 3D nézetbe. Egyik sem kerül az előzményekbe. A derékszögvonalzó a tervvel együtt mentődik, és a mérőszalag mérései is, a böngészőben és a .lyl fájlban: a terv megnyitásakor újra ott vannak. A mérőszalag gombjai közötti szem gomb elrejti az összes mérést, és újra megmutatja őket; az is mentődik, hogy el vannak-e rejtve, és mérés felvétele, mozgatása vagy törlése előtt újra megjelennek.

## A szögmérő

Szöget a nézetsáv {{ui:camera.protractor}} gombjával mérsz. Mellette gombsor nyílik, és amíg újra rá nem kattintasz a gombra, vagy meg nem nyomod az [[Esc]] billentyűt, a nézetbe kattintva a szögmérővel mérsz. A mérőszalaghoz hasonlóan a testek sarkaihoz és éleihez illeszkedik; a testek mellett pontot tesz a lapra.

![A szögmérő felülről mér egy szöget: három megkattintott pont, a szárak közti ív, a szög fokban és a gombsor az eszköz mellett.](shot:protractor)

- {{ui:camera.protractorPoints}}: először a szög csúcsára kattints, aztán mindkét szárán egy-egy pontra. Az utolsó pont elhelyezése közben a szög már látszik; a harmadik kattintás után megmarad, a szárak közti ívvel. Ez a csúcsnál lévő szög, 0° és 180° között. Egyenesen felülről, elölről vagy oldalról nézve úgy méri a szöget, ahogy ott látszik: egy felső sarok és a közvetlenül alatta lévő alsó sarok ugyanaz a pont. Ferde nézetben a térbeli szöget méri.
- {{ui:camera.protractorFaces}}: kattints két sík lapra. Mindegyiken egy rövid kék vonal mutatja, merre néz, a felirat pedig mindkét szöget megadja, amelyet a lapok bezárnak, a kisebbet elöl: egy 45°-os letörés a felső laphoz képest 45° · 135°, egy hasáb két oldala csak 90°. Egy ívelt lapnak nincs egyetlen iránya, ezért a szögmérő sík lapot kér.
- {{ui:camera.protractorAxes}}: kattints egy vonal elejére és végére, például egy él mentén. A felirat megadja a szögeit X-hez, Y-hoz és Z-hez képest, az első ponttól a második felé: egy 30°-ban jobbra emelkedő vonal X 30° · Y 90° · Z 60°. 90° fölött a vonal a mínusz irányába mutat, így egy függőlegesen lefelé tartó vonal Z 180°.

Egy kész szög utáni következő kattintás újat kezd, a {{ui:camera.protractorClear}} pedig eltávolítja. A szög követi a testeket, ha elmozdulnak vagy elfordulnak. Semmi sem mentődik belőle, és az előzményekbe sem kerül: eltűnik, amikor elteszed a szögmérőt.

## Távolságok az origótól és mozgatás közben

A beállításokban a {{ui:workspace.appearance}} alatt két kapcsoló van az élő méretekhez:

- A {{ui:workspace.showMoveDimensions}} húzás közben mutatja, mennyit mozdulsz. Ez a test feletti kék nyíllal való emelésre is érvényes; az utat az elülső sarkánál mutatja. A nyílbillentyűk is mutatják az utat: a lenyomások összeadódnak, amíg mást nem jelölsz ki vagy nem húzol, a [[Ctrl]]+[[↑]] és [[Ctrl]]+[[↓]] pedig a felfelé vagy lefelé tett utat mutatja. Elengedés után kattints egy ilyen számra, és írd be a pontos távolságot; a negatív érték lefelé visz.
- Az {{ui:workspace.showOriginDimensions}} a kijelölés távolságait mutatja a tárgyasztal origójától, több kijelölt testnél is. Ha a kijelölés nem a tárgyasztalon vagy a munkasíkon áll, a fölötte lévő magasságát is mutatja, ott, ahol a két távolság találkozik. Alatta a szám negatív: azt mutatja, milyen mélyen van a teteje, vagy az alja, ha átnyúlik rajta.

A {{ui:workspace.dimensionsAlwaysVisible}} beállítással a méretek állandóan láthatók maradnak. Ha egy test nem a munkasíkon áll, a fölötte lévő magassága is látszik; a számra kattintva újat írhatsz be. A(z) {{ui:detail.title}} panelen ez a magasság a(z) {{ui:detail.distances}} alá tartozik.
A kijelölt test minden mérete mellett egy kis gombostű van. Kattintson rá, és a méret a képernyőn marad akkor is, ha a test nincs kijelölve, követi a testet, ha módosítja, és a tervvel együtt mentődik. A kitűzött méret számára kattintva kijelöli a testét, a narancssárga gombostűre kattintva pedig elengedi a méretet. A [[Q]] a kitűzött méreteket is elrejti.
Egy kerek cső vagy gyűrű a belső átmérőjét is mutatja a nyíláson át, saját rajzszöggel. Több test kijelölésekor a körülöttük lévő doboz méretei melletti rajzszögek a teljes méretét rögzítik: addig marad a képernyőn, amíg kettő vagy több közülük a tervben van. Egy csoporton belüli alkatrészre rögzített méret, például egy furat átmérője, a csoport bezárása után is a képernyőn marad; a számára kattintva a csoport megnyílik, és az az alkatrész lesz kijelölve.
A {{ui:workspace.dimensionAxisColors}} beállítással minden mező a tengelye színét kapja, mint a fogantyúk: X piros, Y zöld, Z kék. Így egy kis alkatrésznél is egy pillantással látod, melyik szám melyik.

Ha egy pillanatra zavarnak, nyomd meg a [[Q]] billentyűt: a kijelölés körüli méretek és távolságok eltűnnek, így jól látszik a mozgatott alkatrész. Újabb [[Q]] visszahozza őket. Az a fogantyú, amelyre mutatsz, így is megmutatja a méretét.

Nagyon kicsi alkatrésznél maguk a fogantyúk is útban lehetnek. A [[Shift+Q]] mindet elrejti - a méret négyzeteit és az emelés, a csúsztatás és a forgatás nyilait -, újabb [[Shift+Q]] visszahozza őket. Nélkülük is húzhatod az alkatrészt és beírhatod a méreteit jobbra, az objektumlista pedig megmutatja, melyik alkatrész van kijelölve.

## Hézag ellenőrzése

Azoknak az alkatrészeknek, amelyeknek nyomtatás után mozogniuk kell - egy flexi sárkány, egy egyben nyomtatott zsanér, egy doboz a fedelével, egy tengely a furatában -, hézag kell egymás között. Ha túl kicsi, összeragadnak; ha átfedik egymást, egy darabként nyomtatódnak ki. A {{ui:editor.tool.clearance}} az {{ui:editor.tool.loftSketches}} mellett ezt nyomtatás előtt ellenőrzi. A kijelölt objektumokat veszi, vagy ha nincs kijelölés, az összes láthatót (ugyanazokat, mint egy exportálás), és minden párt ellenőriz:

- **{{ui:clearance.kind.overlap}}** (piros): a kettőnek közös térfogata van. Ez pirosan látszik a testek belsejében, amelyek átlátszóvá válnak, és a lista megadja a méretét.
- **{{ui:clearance.kind.touching}}** (piros): összeérnek, és nyomtatáskor összeolvadnak.
- **{{ui:clearance.kind.tight}}** (narancs): a legkeskenyebb rés kisebb, mint a(z) {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (zöld): a legkeskenyebb rés legalább ilyen széles.

Minden sor megnevezi a két alkatrészt, résnél a szélességét és a helyét: {{ui:clearance.direction.side}} (ugyanabban a rétegben) vagy {{ui:clearance.direction.layer}} (felette vagy alatta: ott a szeletelő csak egész rétegeket hagyhat szabadon, így egy rétegnél vékonyabb rés bezárul). Egy sorra kattintva a kamera odamegy, mindkét alkatrész körvonalat kap, és egy vonal a számmal jelöli a legszűkebb helyet. Az 5 mm-nél távolabbi párok nem szerepelnek a listában. A terv nem változik: az ellenőrzés semmit sem ment, és nincs mit visszavonni.

A(z) {{ui:clearance.threshold}} kezdetben 0,3 mm; a 0,3 szoros, a 0,4 az egyben nyomtatásnál szokásos. Módosítása azonnal újrarendezi a listát új ellenőrzés nélkül, és a böngésző megjegyzi az értéket. A(z) {{ui:clearance.splitParts}} (kezdetben bekapcsolva) egy objektum különálló részeit is ellenőrzi egymással szemben: egy egyetlen STL-ként importált flexi sárkány vagy zsanér egy objektum, de a tagjai különálló részek. Ezek „Név · 2. rész” formában szerepelnek. Egy másik üregében lévő rész, például egy golyó egy kalitkában, külön résznek számít.

Ha a tervet módosítod, miközben az ablak nyitva van, megjelenik a(z) {{ui:clearance.stale}}; kattints rá vagy a(z) {{ui:clearance.checkAgain}} gombra. Az [[Esc]] vagy a(z) {{ui:clearance.close}} bezárja az ablakot. A méretezés is megváltoztatja a réseket: egy 70 %-ra kicsinyített flexi modell hézagának csak 70 %-a marad meg, ezért méretezés után ellenőrizz újra.

Az ellenőrzés azt a háromszöghálót méri, amelyet a szeletelő is megkap. Egy kerek tengely és a furata sokszög, a csúcsaik a körön vannak, így egy rés néhány századdal kisebbre jöhet ki a kerek méreteknél. A túl sok háromszögből álló pár {{ui:clearance.kind.unchecked}} jelöléssel szerepel. Egy MI ugyanezt az ellenőrzést végzi a `layerling_check_clearance` eszközzel.

## Jegyzetek

Egy jegyzet azt rögzíti, amit a geometria nem mond el: „Ez a csavar 0,3 mm-rel túl szoros”, „a fedelet még ki kell nyomtatni”, „méret Pétertől”. A {{ui:editor.tool.note}} gombbal vagy az [[N]] billentyűvel helyezel el egyet.

- Ha a jegyzetet **egy testre** teszed, vele együtt utazik.
- Ha **mellé** teszed, a munkasíkon marad ({{ui:note.free}}).
- A {{ui:note.detach}} leválasztja a testről a hozzá csatolt jegyzetet.
- A {{ui:note.forAi}} a jegyzetből kérést csinál egy MI-ügynöknek az MCP-hídon (lásd [Építés MI-vel (MCP)](chapter:ai-with-mcp)): az ügynök a `layerling_list_notes` segítségével elolvassa, elvégzi a munkát, és ugyanabban a jegyzetben, a szöveged alatt válaszol. Saját jegyzeteket is tehet a modellre, hogy egy helyen kérdezzen vagy jelentsen valamit. Kérd meg az ügynököt, hogy figyelje a jegyzeteidet, és `layerling_wait_for_notes` segítségével várja őket: ezután csak a modellen dolgozol, és minden új kérést azonnal felvesz, amint bejelölöd a négyzetet, anélkül hogy visszamennél az ügynök ablakába.
- A {{ui:editor.tool.group}} a csatolt jegyzetet is beviszi a csoportba; a {{ui:editor.tool.ungroup}} az alatta lévő látható részhez adja tovább, akár egy belső csoporthoz is. Amíg egy csoport a {{ui:group.edit}} gombbal nyitva van, a jegyzetei az alattuk lévő résszel együtt mozognak, és a {{ui:group.done}} gombbal visszakerülnek a csoporthoz; a megszakítás visszaállítja őket az eredeti állapotukba.
- Ha a testét törlöd, vagy már nincs alatta látható test, a jegyzet ott marad, ahol volt, a munkasíkon.
- A tűt húzva a jegyzet elmozdul. Egy kattintás a tűre összecsukja a kártyát, csak a kis szám marad; egy újabb kattintás újra kinyitja. A szövegbe kattintva szerkesztheted.
- Írás közben az [[Enter]] megtartja a szöveget, az [[Esc]] visszaállítja olyanra, amilyen az írás megkezdése előtt volt; a [[Shift]]+[[Enter]] új sort kezd.
- **Vázlatban** is elhelyez egy jegyzetet a {{ui:editor.tool.note}} vagy az [[N]], bárhol a vázlaton. A vázlat összes jegyzete a vázlat testéhez tartozik: a 3D nézetben rajta ülnek, egy kihúzott vagy végighúzott test tetején és egy forgatott test megrajzolt profilján, és vele együtt mozognak. Ha újra megnyitod a vázlatot, megmutatja a test jegyzeteit, a 3D-ben elhelyezetteket is. A vázlatban a Visszavonás egy jegyzetet ugyanúgy visszavon, mint egy vonalat, a {{ui:sketch.cancel}} pedig elveti, amit a jegyzeteken módosítottál. A [[Shift]]+[[N]] itt is megjeleníti vagy elrejti a jegyzeteket.

A jegyzetek a tervben mentődnek, egyik exportban sem jelennek meg, és a {{ui:visibility.notes}} (a {{ui:editor.visibilityOptions}} alatt, a szem ikon melletti nyílnál) kapcsolóval vagy a [[Shift]]+[[N]] billentyűkkel megjeleníthetők vagy elrejthetők. Amíg rejtve vannak, a bal oldali sávban a jegyzet gomb alatti szem gomb mutatja, hány van belőlük, hogy ne siklj el felettük.

## Referenciapontok

A referenciapont egy puszta jel a térben, mint egy ceruzajel vagy egy kijelölő pont a műhelyben: egyik testhez sem tartozik, sosem nyomtatódik ki, és más dolgok illeszkednek hozzá. Kattints jobb gombbal egy testre, és válaszd az {{ui:contextMenu.markCenter}}, az {{ui:contextMenu.markCorners}} vagy az {{ui:contextMenu.markMidpoints}} lehetőséget: a pontok a test felső lapján jelennek meg (a teljes kijelölésén, ha többet jelöltél ki). {{ui:contextMenu.markFaceCenter}} ehelyett annak a sík lapnak a közepére tesz egyet, amelyre jobb gombbal kattintottál, például egy oldalon vagy egy végén. Ha van forgáspont, a {{ui:contextMenu.markPivot}} pontosan rá tesz egy pontot, így egy másik alkatrész közepe arra a pontra ugrik, amely körül a kijelölés forog.

- Húzással mozgatsz egy pontot, vagy rákattintva megnézheted a koordinátáit, és újakat gépelhetsz be; a beállított mértékegységet használják. Minden kártya a címénél fogva elhúzható, ha eltakar valamit, önállóan: a többi a helyén marad, a címre dupla kattintás pedig visszateszi. Az utoljára megérintett kártya áll a többi előtt. Egy kártyán vagy a jobb gombos menüben a **Mind törlése** egyszerre minden pontot töröl. A {{ui:common.delete}} eltávolítja.
- A mérőszalag is meg tud jelölni egy pontot: az {{ui:camera.tapeMarkMiddle}}, a mérés közepén ülő, félig kitöltött jel a közepére tesz egyet, például egy kerek lyuk középpontjába. És egy ponttól is mér: a szalag úgy illeszkedik a referenciapontokhoz, mint a sarkokhoz.
- Amikor egy alakzatot húzol, az élei és a közepe úgy illeszkednek egy ponthoz, ahogy más alakzatokhoz ({{ui:workspace.objectSnap}}). A derékszögvonalzó is illeszkedik a pontokhoz.
- A pontok a tervben mentődnek, egyik exportban sem jelennek meg, és a jegyzetekkel együtt a {{ui:visibility.notes}} ([[Shift]]+[[N]]) kapcsolóval jeleníthetők meg vagy rejthetők el.
- Egy MI a `layerling_add_reference_points`, a `layerling_list_reference_points` és a `layerling_remove_reference_points` paranccsal jelölheti meg, sorolhatja fel és távolíthatja el őket.

## Mintaképek

A mintakép egy kép, amelyhez a részeket igazíthatod: tedd egy áramköri lap fotóját a doboza aljára, és pontosan rá helyezd a távtartókat, a furatokat és a csatlakozók kivágásait. Segédlet, nem test: sosem nyomtatódik ki, sosem exportálódik (STL, 3MF, OBJ, STEP, SVG), sosem lesz része csoportnak, kötegnek vagy vágásnak, és a nyomtatási becslés sem számol vele.

- Nyisd meg az {{ui:editor.import}} ablakot, és válaszd a {{ui:import.referenceImage}} lehetőséget, majd egy PNG, JPG, WebP, GIF vagy BMP képet. A munkasíkra kerül - a tárgyasztalra vagy arra a felületre, amelyre a munkasíkot tetted -, a hosszabbik oldala 100 mm, félig átlátszó.
- A fogantyúival úgy mozgatod, forgatod és méretezed, mint bármelyik alakzatot. Az előtte lévő testet választja ki először, így ha rajta dolgozol, nem a képet fogod meg véletlenül.
- A beállításaiban az {{ui:referenceImage.seeThrough}} a teljesen láthatótól az alig látszóig halványítja.
- A {{ui:referenceImage.calibrate}} a valódi méretére állítja, mint a vázlatban: kattints a képen két pontra, amelyek valódi távolságát ismered - például a lap két rögzítőfuratára -, és írd be ezt a távolságot a {{ui:referenceImage.distance}} mezőbe. A kép megtartja az arányait és a közepét.
- A lapon készülő vázlatban a kép a rajzod alatt látszik: a helyén, a méretével és elforgatásával, tükrözve, ha tükrözted, és a(z) {{ui:referenceImage.seeThrough}} beállításával, így átrajzolhatod. A megdöntött vagy fel-le tükrözött kép, valamint egy lapfelületre készülő vázlatban minden kép csak a körvonalát mutatja.
- A beállításai fejlécében lévő lakattal zárold, és a helyén marad: a kattintások átmennek rajta a tárgyasztalra. Feloldáshoz az objektumlistában válaszd ki újra.
- A kép egyszer kerül a tervfájlba, akárhányszor másolod vagy vonod vissza. Egy nagy kép ennyivel nagyobbá teszi a fájlt; hozzáadáskor az üzenet megmondja a méretét.
- Egy MI a `layerling_reference_image` segítségével ad hozzá, mozgat, kalibrál, halványít és zárol egyet. A `trace` a képet egy rajta álló vázlattestté rajzolja körbe, ahogy a vázlatban a {{ui:sketch.traceImage}}.
