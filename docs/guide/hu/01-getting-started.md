---
title: Első lépések
summary: Az üres laptól az első 3D-nyomtatható alkatrészig, öt perc alatt, fiók és telepítés nélkül.
---

A layerling egy 3D nyomtatáshoz készült tervezőprogram, amely közvetlenül a böngésződben fut. Egyszerű alakzatokból építesz fel egy alkatrészt, lyukakat vágsz bele, lekerekíted az éleit, és elküldöd a szeletelődnek. Nincs mit telepíteni, és nem kell regisztrálni. Amit építesz, a gépeden marad.

![A layerling kezdőlapja: felül „Új 3D terv létrehozása”, alatta a terveid és a rövid útmutató.](shot:start-page)

## Terv létrehozása

Nyisd meg a [layerling.com](https://layerling.com/) oldalt. A kezdőlapon kattints az {{ui:dashboard.createDesign}} gombra. Megnyílik a szerkesztő egy üres munkasíkkal: ez az a rács, amelyen minden elkészül.

Ha már van egy fájlod, amellyel folytatnád, használd a {{ui:dashboard.importGeometry}} lehetőséget. Ez layerling tervekkel (`.lyl`) és STL, OBJ, 3MF, STEP, SVG, DXF, PNG vagy JPG fájlokkal is működik. A fájlt a fájlkezelőből a kezdőlapra is húzhatod.

A terveid később előnézeti képpel jelennek meg a kezdőlapon. A böngésződ tárolójában maradnak, és minden változtatás után automatikusan mentődnek, ezért nincs mentés gomb. **A layerling nem vállal felelősséget a böngészőben tárolt tervekért.** Egy böngésző meghibásodhat, vagy egy böngészőfrissítés gondot okozhat, ezért időnként készíts biztonsági mentést a terveidről a kezdőlapon a(z) {{ui:dashboard.backupAll}} gombbal, vagy mentsd őket fájlként. Egy biztonsági mentést a(z) {{ui:dashboard.restoreBackup}} hoz vissza. Hogy hogyan csomagolhatsz terveket fájlba és adhatod tovább őket, azt a [Fájlok és mentés](chapter:files-and-saving) fejezet írja le. Ha emlékeztetőt szeretnél, kapcsold be a beállításokban (a címsorban lévő fogaskerék) a {{ui:workspace.confirmTabClose}} opciót: a böngésző ilyenkor rákérdez, mielőtt egy nyitott tervet tartalmazó lapot bezárnál vagy újratöltenél. A beállítás ennek a böngészőnek minden tervére érvényes.

## A szerkesztő egy pillantással

![A szerkesztő megnevezett részeivel: felül a szalag, balra a nézetkocka és alatta a nézetsáv, mellettük az állapotüzenet és az objektumlista, jobbra a kijelölt alakzat tulajdonságai.](shot:editor-areas)

- **Felül** van a **szalag**. Feladatok szerint van rendezve: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} és {{ui:editor.group.file}}; a(z) {{ui:editor.group.help}} fölötte, a címsorban van, a fülek melletti házikó pedig visszavisz a kezdőlapra, közvetlenül mellette a plusz gombbal ({{ui:dashboard.createDesign}}) azonnal új tervet indíthatsz. Ha az ablak túl keskeny az összes csoporthoz, a legritkábban használtak egyetlen gombbá csukódnak össze a nevük alatt, alattuk egy kis, a csoport színében lógó nyíllal: mutass rá vagy koppints rá, és az eszközei alatta nyílnak meg. Az összecsukott {{ui:editor.group.history}} kivétel: a gombja maga a(z) {{ui:editor.tool.undo}}, és csak az alatta lévő nyíl nyitja meg a(z) {{ui:editor.tool.redo}} gombot és a többit. A {{ui:editor.group.shapes}} gombján ugyanez a nyíl van: ha az egér megpihen rajta, megnyílik az alakzattár, és nem sokkal azután, hogy az egér elhagyta, újra bezárul, hacsak nem kattint a gombra, nem dolgozik a tárban, vagy nem tűzi ki. A jobb felső sarokban, a nagyító bal oldalán lévő tű ehelyett minden csoportot nyitva tart. Ha egy ikon fölé viszed az egeret, megjelenik a neve, egy szürkéén is; a(z) {{ui:interactiveHelp.title}} (a kérdőjel a(z) {{ui:editor.group.help}} alatt, vagy Shift+F1) egy kattintással bármelyiket elmagyarázza, és elvisz az útmutató megfelelő részéhez. Ahol egy kis kérdőjelet látsz, például egy alakzat tulajdonságainál, az alakzattárban vagy az eszközablakokban, az egyenesen az útmutató megfelelő fejezetéhez visz. Egy szürke ikon azt is megmondja, mire vár, például {{ui:editor.needs.oneBody}} vagy {{ui:editor.needs.locked}}. Nem találsz egy eszközt? Nyomd meg a [[Ctrl]]+[[K]] billentyűt, és írd be a nevét; egy üres terv a nézet alján emlékeztet erre.
- **Középen** van a munkasík. Itt helyezed el az alakzatokat, itt alakítod őket, és itt látod az eredményt.
- **Jobbra** jelennek meg a kijelölt alakzat **tulajdonságai**: szín, méretek, helyzet és minden, ami még az alakzathoz tartozik. A számok begépelése pontosabb, mint a húzás.
- **Balra** van a nézetsáv, fölötte a nézetkocka. Ezekkel mozogsz a jelenetben, bővebben a [Nézet és munkasík](chapter:view-and-workplane) fejezetben.
- **A nézetsáv mellett** nyílik meg az **objektumlista** ([[Ctrl]]+[[Shift]]+[[O]]) a terv összes alakzatával. Bővebben a [Kijelölés és elrendezés](chapter:select-and-arrange) fejezetben.
- **A nézet bal felső részén** jelenik meg az **állapotüzenet**, ha a layerlingnek mondanivalója van, például hogy mit vár tőled egy eszköz. Ha nincs mit mondani, nincs ott. Egy lépés, például egyesítés után röviden elmondja, mi történt, és felajánlja a(z) {{ui:shortcuts.undo}} lehetőséget; a beállításokban a(z) {{ui:workspace.showStepNotices}} kikapcsolja ezeket az üzeneteket.
- Az **eszközablakok** a munkasík fölött nyílnak meg, amikor elindítasz egy eszközt, például lekerekítést, mintát vagy kiüregelést. A címsoruknál fogva félrehúzhatod őket, ha eltakarnak valamit.
- **Legfelül** váltasz a {{ui:editor.modeGeometry}} és a {{ui:editor.modeSketch}} között, itt nevezed át a tervet, és itt választod ki a nyelvet és a színsémát.

## A munkaterület körüli gombok

Vidd az egeret egy gomb fölé, és látod a nevét. Ha nem vagy biztos benne, mit csinál egy gomb, kattints a {{ui:editor.group.help}} területen az {{ui:interactiveHelp.title}} gombra ([[Shift]]+[[F1]]), majd a gombra. Itt vannak azok, amelyekről a legtöbbször kérdeznek.

### Beillesztés

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) beteszi a tervbe, amit a {{ui:editor.tool.copy}} gombbal másoltál. A {{ui:common.duplicate}} egy lépésben másol és beilleszt. A beillesztés minden részt kicsit arrébb tesz attól, ahol volt. Egy másik programból jövő részek messze a tárgyasztaltól is landolhatnak; ezekhez a beállításokban, a(z) {{ui:workspace.controls}} alatt ott van a(z) {{ui:workspace.pasteCentered}}: a beillesztés ilyenkor a részeket együtt a munkasík közepére teszi, és ráejti őket. Ha egy adott helyre szeretnél beilleszteni, kattints oda jobb gombbal, és válaszd a {{ui:contextMenu.pasteHere}} pontot, vagy mutass a helyre, és nyomd meg a [[Ctrl]]+[[Shift]]+[[V]] billentyűket. Az alkatrészek együtt, a közepükkel arra a helyre kerülnek, és a munkasíkon állnak. Ha a(z) {{ui:inspector.snapGrid}} be van kapcsolva, mindkettő annak lépéseit követi: a rácson lévő rész másolata is a rácsra kerül.

### Törlés

{{ui:common.delete}} ([[Delete]]) eltávolítja a kijelölt alakzatokat. A {{ui:editor.tool.undo}} visszahozza őket.

### Csoportbontás

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) a kijelölt csoportot újra szétszedi azokra az alakzatokra, amelyekből készült. Ugyanígy szétszedi a több különálló körvonalú vázlatból készült testet is: minden körvonal önálló test lesz saját vázlattal.

### Munkaterület beállításai

{{ui:editor.workspaceSettings}} megnyitja a munkaterület beállításait: mértékegység, a lap mérete, nyomtató, rács, színek, fény és más. Bővebben a [Nézet és munkasík](chapter:view-and-workplane) fejezetben.

### Téma

{{ui:common.theme}} egészen fent azt választja ki, hogyan néz ki a layerling: a rendszeredhez igazodva, világos, ezüst, sötét vagy grafit.

### Terv átnevezése

= {{ui:dashboard.nameAndDescription}} egyetlen ablakot nyit meg a terv nevéhez és leírásához.

{{ui:editor.renameProject}}: a ceruza a név mellett egészen fent. Írd be az új nevet, és nyomd meg az [[Enter]] billentyűt. A mellette lévő gomb, a {{ui:dashboard.nameAndDescription}}, egyetlen ablakot nyit mindkettőhöz, a névhez és a leíráshoz.

### A terv neve

A terv neve ({{ui:confirm.projectName}}) egészen fent áll. Kattints rá, írj, és az [[Enter]] megtartja a nevet.

### Láthatósági beállítások

{{ui:editor.visibilityOptions}}, a szem melletti nyíl, azt tartalmazza, amit megjeleníthetsz vagy elrejthetsz: az objektumlistát, mindent, amit elrejtettél, a kijelölésen kívül mindent ({{ui:contextMenu.hideOthers}}), a jegyzeteket és a nyomtatás túlnyúlásait. Bővebben a [Kijelölés és elrendezés](chapter:select-and-arrange) fejezetben.

### Kijelöltek elrejtése

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) elrejti a kijelölt alakzatokat. A tervben és az objektumlistában megmaradnak; a {{ui:editor.visibilityOptions}} újra megmutatja őket.

### Parancsok keresése

{{ui:palette.open}}: írd be, amit keresel, egy eszközt, egy alakzatot vagy egy beállítást, és kattints az eredményre.

### Nézetsáv elrejtése

{{ui:camera.hide}} összecsukja a bal oldali nézetsávot, és több helyet ad a munkaterületnek; a {{ui:camera.show}} visszahozza.

### Illesztőrács

{{ui:inspector.snapGrid}} a tulajdonságok alján az a lépés, amelyhez az áthelyezés és az átméretezés igazodik. Mellette a kis **mm | in** kapcsoló váltja a mértékegységet. Bővebben a [Nézet és munkasík](chapter:view-and-workplane) fejezetben.

### Mértékegység és méretarány

A {{ui:inspector.snapGrid}} melletti **mm | in** kapcsoló átváltja a mértékegységet, a lap rácsát és a rögzítési lépést ennél a tervnél. Ha a terv építőkockákat tartalmaz vagy **stud** egységet használ, megjelenik mellettük egy harmadik {{icon:BrickUnitIcon}} gomb is. A használt egység gombja a beállításokban választott méretarányt mutatja (cm, m vagy ft a mm vagy in helyett), a buboréksúgója pedig a teljes méretarányt, például 1:10 (centiméter).

### Az oldal alja

Az ablak alján: a {{ui:dashboard.sponsor}} arra az oldalra vezet, ahol támogathatod a projektet; a {{ui:dashboard.userGuide}} megnyitja ezt az útmutatót; a {{ui:dashboard.faq}} megnyitja benne a gyakori kérdéseket; a {{ui:dashboard.forum}} a kérdések, ötletek és hibajelentések helyére vezet (a GitHub-beszélgetésekre, németül a drucktipps3d fórumára); a **Facebook** az ottani felhasználói csoporthoz vezet; a {{ui:editor.bugReport}} ZIP-et készít a hibajelentéshez; a **GitHub** a projekthez vezet a GitHubon, a verziószám pedig megnyitja a kiadási jegyzeteket. Az impresszumra és az adatvédelemre mutató hivatkozások azé, aki a használt layerling-példányt üzemelteti. A kezdőlapon a(z) {{ui:dashboard.shortcutsLink}} megnyitja a billentyűparancsok listáját, az impresszum és az adatvédelmi tájékoztató pedig az alatta lévő kis sorban van, a védjegyről szóló megjegyzés mellett. A **Logos** a kezdőlapon a **Facebook** mellett található, és a letölthető logókhoz, profilbannerekhez és jelvényekhez vezet.

### Fókusz mód

= Több helyet ad a munkának a címsor és az lábléc elrejtésével; a kompakt fókuszsáv kilépés gombja vagy a [[Ctrl]]+[[Shift]]+[[F]] hozza vissza őket.

Kis képernyőn a {{ui:focusMode.enter}} átadja a címsort és a láblécet a munkának: a jobb felső sarokban a két kifelé mutató nyíllal jelölt gomb, a [[Ctrl]]+[[Shift]]+[[F]] vagy a parancskereső kapcsolja be. A szalag feljebb kerül, a nézet pedig az ablak széléig ér. A szalag alatti kis sáv megtartja a házat a kezdőlaphoz, a plusz gombot az {{ui:dashboard.createDesign}} művelethez, a {{ui:editor.modeGeometry}} és {{ui:editor.modeSketch}} fület, a nagyítót, a beállításokat és a két befelé mutató nyíllal jelölt gombot, amely kilép a módból; a sávot a fogantyújánál fogva máshová húzhatod, a fogantyúra kettőt kattintva visszakerül. A layerling ebben a böngészőben megjegyzi a választást, és amíg a böngésző kitölti az egész képernyőt (F11), magától fókusz módba vált.
A sáv a terv nevét is mutatja; rákattintva átnevezheted a tervet anélkül, hogy kilépnél a fókusz módból.
Ha az egérmutatót röviden az ablak alsó szélén pihenteted, a lábléc előcsúszik a nézet fölé, majd elmozdítás után hamarosan újra eltűnik.

### Előnézet és bemutató

Ha a modellt a szerkesztő nélkül szeretnéd nézni, a [[Ctrl]]+[[Alt]]+[[P]] bekapcsolja az {{ui:viewMode.preview}} nézetet: eltűnik a szalag, a címsor, a lábléc, az objektumlista, a tulajdonságok és a kamerasáv, a munkasík a rácsával és a nézetkocka marad. A [[Ctrl]]+[[Alt]]+[[F]] bekapcsolja a {{ui:viewMode.presentation}} nézetet: csak a modell marad, munkasík és kijelölés nélkül, a böngésző pedig kitölti a képernyőt, egy terv bemutatásához vagy tiszta képernyőképhez. Ugyanaz a billentyű, az [[Esc]] vagy a jobb felső gomb mindent visszaállít; mindkettő megtalálható a parancskeresőben is. Nyitott vázlatban is működnek: az előnézetben tovább rajzolhatsz, és az [[Esc]] előbb a vonalat, az eszközt és a kijelölést zárja le, csak aztán a nézetet; a bemutató csak a rajzot mutatja, mozgatva és nagyítva, forgatás nélkül. A bemutatóban a [[T]] vagy a {{ui:viewMode.turntable}} gomb lassan körbeforgatja a nézetet a modell körül, bemutatáshoz vagy rövid képernyővideóhoz; egérrel húzva megáll. Több nyomtatólemez esetén a forgótányér az aktuális lemez alkatrészei körül forog, és a bemutatóból kilépve visszakapod a korábbi nézetet és nagyítást. A mellette lévő {{ui:viewMode.save}} egy teljes fordulatból elküldhető fájlt készít, például egy ügyfélnek: 12 másodperces videót vagy mozgó GIF-et, amely sok e-mailben és fórumon magától elindul. Az éppen látható szöggel és nagyítással kezdődik, csak a modellt mutatja, és a terv nevét kapja; az [[Esc]] megszakítja. A {{ui:viewMode.background}} saját színt ad a bemutatónak, hogy a fehér vagy nagyon világos részek kitűnjenek: egy kész színt, bármilyet a színmezőből vagy egy hexadecimális értéket. A választás a következő alkalomra is megmarad, és a mentett fájlban is látszik, a szerkesztő pedig megtartja a hátterét; {{ui:viewMode.backgroundEditor}}: ezzel vonható vissza. A vázlat a lapja színén jelenik meg. A {{ui:viewMode.text}} néhány sort tesz egy sarokba a modell mellé, például a nevét, az ügyfelet és a dátumot, saját színekkel, mögöttük kerettel vagy anélkül. A mentett fájlban is benne vannak. A tervhez tartoznak, és vele mennek a `.lyl` fájljában, ahol bárki elolvashatja őket, akinek odaadod. A {{ui:viewMode.explode}} csúszkával széthúzza az alkatrészeket, és megmutatja, hogyan illeszkednek: a {{ui:viewMode.explodeAll}} választással a középponttól kifelé, különben X, Y vagy Z mentén. Egy tengely mentén az első alkatrész a helyén marad, a többi abban a sorrendben távolodik tőle, ahogyan egymáson fekszenek; egy doboznál ez a Z, fölötte a panel, a fedél és a csavarok. A köteg részei külön mozognak, a csoport egyben. A mentett fájl úgy mutatja az alkatrészeket, ahogyan a csúszka beállítja őket. A terv nem változik, és minden bemutató 0 %-nál kezdődik.

![Az előnézeti mód: csak a rácsos munkasík, a nézetkocka és a modell marad, jobbra fent az Előnézet elhagyása gomb.](shot:preview-mode)

## Az első alkatrészed

Példaként egy lyukas kockát építünk.

1. Kattints a szalagon az {{ui:editor.addShape}} gombra, és válaszd a {{ui:shape.box}} alakzatot. Az alakzat most az egérmutatódon lóg. Egy kattintás a munkasíkon leteszi.
2. Jobbra állítsd be a méreteket, például 40 mm hosszú, 40 mm széles és 20 mm magas.
3. Ugyanígy tegyél a közepére egy {{ui:shape.cylinder}} alakzatot, 14 mm átmérővel és 30 mm magasan. Legyen magasabb a kockánál, hogy teljesen átérjen rajta.
4. Jelöld ki a hengert, és kattints jobbra a {{ui:inspector.hole}} gombra. Áttetsző lesz: a tömör testből anyagot elvevő szerszám lett.
5. Jelöld ki mindkét alakzatot, és kattints a {{ui:editor.tool.group}} gombra. A kockán most lyuk van.

![A henger lyuk, és kilóg a kocka tetejéből.](shot:hole-before)

![Csoportosítás után a kockában furat van.](shot:hole-after)

Így készülnek a furatok, hornyok és zsebek. A [Tömör testek és lyukak](chapter:solids-and-holes) fejezet részletesen elmagyarázza.

## Újdonságok a legutóbbi látogatásod óta

= Megnyitja az egyes verziók újdonságainak listáját, a legújabbal kezdve.

Ha egy frissítés után újra megnyitod a layerlinget, a kezdőlapon egy kártya felsorolja, mi került be azóta, hogy utoljára itt jártál: minden azóta megjelent verziót, a legújabbal kezdve. Hosszabb távollét után a kártyán belül görgethetsz lefelé. Alattuk a {{ui:whatsNew.earlier}} a legutóbbi látogatásod előtti verziókat is hozzáadja. Az {{ui:whatsNew.dismiss}} gombbal bezárod, és a következő frissítésig nem jelenik meg. A kezdőlap láblécében a {{ui:whatsNew.footerLink}} bármikor újra megmutatja a legutóbbi újdonságokat. A szerkesztőben ugyanezt a listát nyitja meg a jobb felső sarokban, a {{ui:editor.guide}} mellett lévő {{ui:whatsNew.footerLink}} gomb vagy a parancskeresés; nyitva marad a terved mellett, amíg kipróbálod az újdonságokat. A böngésző megjegyzi az utoljára látott verziót, és rólad semmi sem hagyja el.

Időnként egy második kártya is megjelenik fölötte: a layerling szerzőjének üzenete, például egy szünetről, amikor a válaszok tovább tartanak. Csak a neki szánt napokon látszik, és a {{ui:announcement.hide}} elrejti. Némelyik, például egy ünnepi köszöntő, az első napokban a helyén marad, és csak utána rejthető el.

A layerling saját gépen vagy szerveren futó példányán a „Frissítés érhető el” értesítésben van egy {{ui:update.previewShow}} gomb, amely telepítés előtt felsorolja, mit hoz a frissítés. A listát csak akkor tölti le a GitHubról, amikor megnyomod a gombot.

## A tervtől a nyomtatásig

Ha kész az alkatrészed, kattints az {{ui:editor.export}} gombra, válaszd az STL vagy a 3MF formátumot, és töltsd le a fájlt. Nyisd meg a szeletelődben, például a Bambu Studióban, a PrusaSlicerben, az OrcaSlicerben vagy a Curában. Ha a beállításokban kiválasztod a nyomtatódat, már építés közben látod, hogy az alkatrész elfér-e a tárgyasztalon. Bővebben a [Nyomtatás](chapter:printing) fejezetben.

> **Tipp:** Ha a Tinkercadből jössz, gyorsan eligazodsz: a tárgyasztal, az alakzatok, a tömör test és a lyuk, a csoportosítás, az igazítás és a tükrözés szinte ugyanúgy működik. Ami új, az főleg az élletörés és a lekerekítés, a kiüregelés, a menetek és a vázlatok. A saját Tinkercad-terveidet is áthozhatod, lásd [Fájlok, mentés és megosztás](chapter:files-and-saving).
