---
title: Tablet és érintés
summary: Munka ujjal vagy érintőtollal: több test kijelölése, a nézet forgatása és nagyítása, a hosszú nyomás menüje, és amit iPaden érdemes tudni.
---

## Ujjak és érintőtoll

A layerling a tablet böngészőjében fut, valamint alkalmazásként a kezdőképernyőről is megnyitható. Az ujjad ugyanazt teszi, mint a bal egérgomb. A tableten hiányzó három dolog – a jobb egérgomb, a Shift billentyű és az egérgörgő – pedig saját megoldást kapott:

| Ezt szeretnéd | Tableten |
| --- | --- |
| Test kijelölése | Koppints rá. |
| Több test kijelölése | Koppints egy testre: a bal alsó sarokban megjelenik egy kerek gomb. Koppints rá, és minden további megérintett test hozzáadódik a kijelöléshez; egy már kijelölt testre koppintva kiveszed belőle. Az üres területre koppintás nem változtat semmin; a gombra való második koppintás befejezi a módot és törli a kijelölést. Vagy tartsd rajta az ujjad fél másodpercig, válaszd a {{ui:contextMenu.selectMultiple}} opciót, majd koppints egymás után a testekre. |
| Összes test kijelölése | Tartsd rajta az ujjad az üres területen fél másodpercig, majd válaszd a {{ui:contextMenu.selectAll}} opciót. |
| A jobb kattintás menüjének megnyitása | Tartsd rajta az ujjad egy testen vagy az üres területen fél másodpercig. |
| Test mozgatása | Húzd el. |
| Test átméretezése, forgatása vagy emelése | Húzd a fogantyúit, vagyis a körülötte lévő kis négyzeteket és nyilakat. Az ujj egy kicsivel melléjük érve is elkapja őket. |
| A nézet forgatása | Egy ujjal az üres területen, vagy húzd a nézetkockát. |
| A nézet nagyítása és kicsinyítése | Két ujjal: távolítsd őket egymástól a közelítéshez, csippentsd össze őket a távolításhoz. |
| A nézet mozgatása | Csúsztass két ujjat együtt. |
| Kijelölés megszüntetése | Koppints az üres területre. Ez nem működik, amíg a {{ui:camera.touchRotate}} be van kapcsolva, mert ilyenkor egy ujj a nézetet forgatja; a {{ui:contextMenu.selectMultiple}} módban pedig az üres területre való első koppintás csak kilép a módból és megtartja a kijelölést, a következő koppintás törli azt. Ha a tulajdonságok rögzítve vannak ({{ui:inspector.keepOpen}}), az üres helyre koppintás megőrzi a kijelölést, amíg le nem választod őket. |

## Több test kijelölése

Shift billentyű hiányában a hosszú nyomás menüjében található {{ui:contextMenu.selectMultiple}} végzi el azt, amit számítógépen a Shift+kattintás. Amíg be van kapcsolva, egy üzenet jelzi ezt, és minden testre koppintás hozzáadja azt a kijelöléshez, vagy kiveszi belőle. Az üres területre koppintás vagy billentyűzeten az [[Esc]] megnyomása befejezi a módot, és megtartja a kijelölést. Közben egy ujjal az üres területen továbbra is forgathatod a nézetet. Ezután a {{ui:editor.tool.group}}, a {{ui:editor.tool.align}} vagy a mozgatás minden kiválasztott testen működik.

Ugyanebben a menüben található a {{ui:contextMenu.carry}}, ami az érintőképernyős megfelelője a [[C]] billentyűnek. A kijelölés ekkor követi az ujjad a többi test lapjai felett; egy koppintás leteszi a megérintett lapra, akár egy ferdére is, és már az első koppintás is elegendő. A menüpontot a parancskeresőben a „set down” vagy „cruise” keresőszavakkal is megtalálod (billentyűzeten [[Ctrl]]+[[K]]).

## A nézet forgatása és nagyítása

Egy ujj az üres területen forgatja a nézetet, két ujj nagyítja és mozgatja. A testen induló ujjmozdulat magán a testen dolgozik, nem a nézeten. Ha inkább azt szeretnéd, hogy ilyenkor is a nézetet forgassa, kapcsold be a nézetsávban a {{ui:camera.touchRotate}} kapcsolót: ekkor egy ujj a kijelölés helyett a nézetet forgatja, bárhonnan is indul. Ez a kapcsoló csak érintőképernyős eszközön jelenik meg.

A bal felső sarokban lévő nézetkocka húzással forgatja a nézetet, az oldalaira, sarkaira vagy éleire koppintva pedig arra a nézetre ugrik. Lásd: [Nézet és munkasík](chapter:view-and-workplane).

## Fogantyúk, kis pontok és érintőtoll

Az ujjbegy eltakarja azt, amire céloz. A layerling ujjnál kicsit távolabbról is engedi elkapni a fogantyúkat, pontokat, vonalakat és éleket, mint egérmutatóval, az érintőtoll viszont pontosabb. Ez azokra a tollakra vonatkozik, amelyeket a tablet valódi tollként ismer fel, például az Apple Pencil vagy az S Pen esetében. Egy egyszerű, gumivégű érintőtoll a képernyő számára ujjnak számít, és nem pontosabb annál, így ugyanúgy érdemes használni, mint az ujjadat. Az iPad képernyője felett lebegő Apple Pencil egy pillanat után egy kis buborékban az adott vezérlő nevét is megmutatja, ahogyan az egérmutató az eszköztippel. Az ilyen toll a kijelölés fogantyúit csak pontosan ott kapja el, ahol vannak, akárcsak az egér, nem ujjnyi távolságból. Ujjal és tollal is csak akkor mozdul el egy csúszka, ha megfogod a gombját és oldalra húzod: a sávon máshonnan induló pöccintés a panelt görgeti, és változatlanul hagyja az értéket.

Egy kijelölés körül a méretfogantyúk, a forgató nyilak és a mozgató nyilak közel vannak egymáshoz, így az ujj könnyen elkapja a rosszat. A nézetsávban lévő, mutató kéz ikonú gombbal kiválaszthatod, mit tehessen az ujj: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} vagy {{ui:camera.touchHandles.off}}, koppintásról koppintásra váltva közöttük. A többi fogantyú ilyenkor rejtve marad; ha méretezésre vagy forgatásra van állítva, a testen lévő ujj csak kijelöli azt, és már nem mozgatja. A {{ui:camera.touchHandles.off}} az összeset elrejti, így véletlenül sem kapsz el egyet sem: a testen lévő ujj továbbra is mozgatja a testet, a méreteket pedig a jobb oldali mezőkbe gépelheted be. A böngésző megjegyzi a választást. A {{ui:camera.touchRotate}} kapcsolóhoz hasonlóan ez a gomb is csak érintőképernyős eszközön látszik.

Vázlat módban a {{ui:sketch.freehand}} tollal vagy ujjal úgy rajzol, mint papíron; amikor felemeled, a vonal szerkeszthető vázlatpontokká alakul, lásd: [Vázlatok](chapter:sketches).

Ha a testek elcsúsznak, amikor gyerekek vagy kapkodó kezek érnek hozzájuk, kapcsold be a beállításokban a {{ui:workspace.selectBeforeMoving}} opciót: ekkor a testet előbb ki kell jelölni, és csak a következő húzás mozgatja el.

## iPaden vagy iPhone-on

- **Telepítsd alkalmazásként.** A Safariban koppints a Megosztás ikonra, és válaszd a „Főképernyőhöz adás” lehetőséget. Az alkalmazás saját ablakban, címsor nélkül nyílik meg, és internetkapcsolat nélkül is működik, lásd: [Offline használat és telepítés](chapter:offline-and-install).
- **A terveid a böngészőben élnek** (hacsak nem saját szerveren futtatod a layerling alkalmazást, és nem állítottál be szervermappát). Nincs felhasználói fiók, és semmi nem töltődik fel. A Safarinak van egy saját nyomkövetés elleni szabálya: hét olyan nap után, amikor nem látogattad meg az oldalt a Safariban, törli a webhely által tárolt adatokat. A WebKit dokumentációja szerint a Főképernyőhöz adott webalkalmazások mentesülnek ez alól a szabály alól. Ez még egy ok arra, hogy a Főképernyőről használd az alkalmazást, és készíts biztonsági mentést a fontos munkákról: a kezdőoldalon a {{ui:dashboard.backupAll}} egyetlen fájlba csomagolja az összes tervet.
- **Fájlok.** A Safari csak letöltésen keresztül enged fájlba írni egy weboldalnak, ezért az {{ui:editor.export}} a Fájlok alkalmazás Letöltések mappájába teszi a fájlt, a billentyűzeten lenyomott [[Ctrl]]+[[S]] pedig újra letölti; lásd: [Fájlok és mentés](chapter:files-and-saving).
- **Biztonsági mentések.** A {{ui:dashboard.backupAll}} átadja a ZIP-fájlt a megosztási menünek; a „Mentés a Fájlokba” opcióval az általad választott mappába teheted.
- **Nincs szükség billentyűzetre.** Minden eszköznek van gombja a szalagon, és a számmezők megnyitják a képernyő-billentyűzetet. Az iPadhez csatlakoztatott billentyűzettel használhatók a [billentyűparancsok](chapter:shortcuts) is. Egy test melletti értékdoboz a második koppintásra nyitja meg a számmezőjét: az első koppintás csak megjelöli, így egy véletlenül ráérő ujj nem ugrasztja fel a billentyűzetet.

## Foglalkozások gyerekekkel

Az ujjak és a gumivégű érintőtollak itt egyformán működnek. Két beállítás megkönnyíti a foglalkozást: a {{ui:workspace.selectBeforeMoving}}, hogy egy érintés ne mozdítson el véletlenül egy testet, valamint a {{ui:camera.touchRotate}}, hogy egy ujj mindig a nézetet forgassa. A címsor Súgó csoportjában lévő kérdőjel gomb bekapcsolja a {{ui:interactiveHelp.title}} módot: ekkor bármelyik gombra, mezőre vagy fogantyúra koppintva elmagyarázza azt, és ugyanazzal a gombbal vagy az [[Esc]] billentyűvel léphetsz ki belőle.

Egy egész csoport számára kapcsold be a beállításokban a {{ui:workspace.simpleMode}} opciót. A szalag ekkor csak a foglalkozáson használt eszközöket tartja meg (másolás, beillesztés, duplikálás, törlés, visszavonás, ismétlés, csoportosítás, szétbontás, tükrözés, letörés, lekerekítés, kiüregelés, fedél, sütiszaggató, flexi csuklók, kirakó, igazítás, exportálás, csatolmányok), az alakzatkönyvtár egy rövid listára szűkül, a gombok nagyobbak lesznek, a kezdőoldalon pedig kizárólag a tervek látszanak: nincsenek hírek, üdvözlőszöveg, súgógombok és a layerling felületéről kivezető hivatkozások. A bekapcsolás egy koppintás; a kikapcsoláshoz két másodpercig nyomva kell tartani az így megjelenő gombot. A `?mode=simple` végződésű hivatkozás bekapcsolja a módot az azt megnyitó eszközön, a `?mode=full` pedig ismét kikapcsolja. Aki szerveren futtatja a layerling alkalmazást, a `LAYERLING_SIMPLE_MODE=true` beállítással mindenkinél így indíthatja el, az `always` értékkel pedig mindenki számára rögzítheti, így a programban nem is jelenik meg kapcsoló a kilépéshez; lásd a README-t. Emellett a tulajdonságok minden számmezője mellett megjelennek a − és + léptetőgombok, így a képernyő-billentyűzet megnyitása nélkül is finomíthatók az értékek.
