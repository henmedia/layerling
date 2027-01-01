---
title: Szöveg és íves feliratok
summary: Kiemelt vagy bemélyített felirat hét betűtípusban vagy egy saját betűtípussal, ha kell, saját görbe vagy körív mentén, például egy érmén, fedélen vagy gyűrűn.
---

## Szöveg hozzáadása

Válaszd az alakzattárban a {{ui:shape.text}} alakzatot, és helyezd el. Jobbra a {{ui:prop.text}} mezőbe írd be, mi álljon rajta. Az alatta lévő beállítások:

- **{{ui:prop.font}}:** Nyolc betűtípus érhető el: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (egyenes vonalakból álló betűk) és Japanese (Zen Maru Gothic). Az új szöveg Sans betűtípussal indul. Az ékezetes betűk, mint az á, ö, ő, ü, ű, é és az € jel, minden betűtípusban megvannak, ahogy a kana, a gyakori kandzsik és sok, nevekben előforduló ritka kandzsi is, például 澤, 槇 és 檜: egy japán név minden betűtípusban és névcímkén is működik. A japán betűk akkor töltődnek le, amikor egy szövegnek először szüksége van rájuk (a ritka kandzsik egy második fájlban, csak ha egy szövegben van ilyen), ezért egy ilyen szöveg egy pillanatig kérdőjeleket mutat. Utána a számítógépen maradnak, így a japán ettől kezdve offline is működik. A kínai is működik: az egyszerűsített és a hagyományos írásjegyek, például 说明书 és 說明書, a Resource Han Rounded betűtípusból jönnek, további fájlokban, amelyek ugyanígy töltődnek le, csak azok, amelyekre egy szövegnek szüksége van. Ezeken felül saját betűtípusokat is használhatsz, lásd lent a [Saját betűtípusok](#sajat-betutipusok) részt. Ha minden új szöveget másik betűtípussal szeretnél kezdeni, akár egy sajáttal, válaszd ki egy szövegnél, és kattints ide: {{ui:inspector.saveDefaults}}.
Ha a választott betűtípusból hiányzik egy karakter, és kérdőjel jelenik meg helyette, a {{ui:prop.font}} alatti megjegyzés felsorolja a hiányzó karaktereket.
- **{{ui:nameTag.letterSize}}:** Milyen nagyok a betűk a tárgyasztalon, X és Y irányban, felülről nézve; egy nagybetű aljától a tetejéig mérve. A méret a kijelölt szöveg mellett is látható: kattints rá, ha másikat szeretnél beírni. A csúszka 60 mm-ig megy; ennél nagyobb, akár 400 mm-es betűk értéke begépelhető.
- **{{ui:prop.height}}:** Milyen vastagok a betűk, Z irányban: ennyire állnak ki a felületből.
- **{{ui:prop.bevel}}:** Lekerekíti a betűk éleit, hogy lágyabbnak tűnjenek. A {{ui:prop.segments}} értékkel döntöd el, hány lépésben.
- **{{ui:nameTag.letterEdge}}:** lekerekíti vagy letöri a betűk felső élét, ahogy egy névtáblán: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} vagy {{ui:nameTag.edge.chamfer}}, a {{ui:nameTag.letterEdgeSize}} értékkel (kezdetben 0,4 mm, legfeljebb olyan magas, mint a szöveg, és legfeljebb 5 mm). Tovább megy, mint a {{ui:prop.bevel}}, de csak addig, amíg a vonások szélesek: ahol egy vonás vékonyabb a méret kétszeresénél, az él keskenyebb tetőben végződik. Az alja lapos marad, így az egyes betűk utólag felragaszthatók. STEP-fájlban az ilyen él kis sík lapokból áll. Amíg egy él ki van választva, az a {{ui:prop.bevel}} helyét veszi át.
- **{{ui:prop.textEdgeSide}}:** akkor jelenik meg, ha ki van választva egy él: {{ui:prop.textEdgeSide.top}} (alapértelmezett, az alja lapos, mint fent), {{ui:prop.textEdgeSide.bottom}} vagy {{ui:prop.textEdgeSide.both}}. A Lent olyan szöveghez való, amelyet lyukként használsz, hogy süllyesztett betűket vágj ki vele egy másik testből: a vágás mélységével megegyező {{ui:nameTag.edge.chamfer}} minden betűnek V alakú hornyot ad, amely oldalfalon is áthidalás nélkül nyomtatható. Ahol egy vonás vékonyabb a méret kétszeresénél, ott a vágása egyszerűen sekélyebb marad, mint egy V-marónál; a tárgyasztalon álló tömör szövegnél egy ilyen vonás a levegőben kezdődne, és a mező ezt jelzi. {{ui:prop.textEdgeSide.both}} esetén minden él legfeljebb a szöveg magasságának fele (továbbra is legfeljebb 5 mm). Az alul lévő lekerekítés túlnyúlik a tárgyasztalnál, ott a {{ui:nameTag.edge.chamfer}} tisztábban nyomtatható. A névtábla rétegei az élüket fent tartják.
- **Hossz:** Egy szöveg legfeljebb 250 karakteres lehet. A betűk megtartják a méretüket, a sor pedig olyan hosszú lesz, amilyen kell; rövidebbre kisebb betűkkel teheted. A {{ui:nameTag.letterEdge}} legfeljebb 40 karakteres szövegnél működik, mert hosszabbnál percekig tartana a számítás.
- **Méret:** A sor hosszát és szélességét úgy állítod, mint bármely alakzatnál. Húzd a fogantyúkat, vagy gépeld be a méreteket.
- **{{ui:prop.textSpacing}}:** A betűk közötti hely azon felül, amit a betűtípus ad, a betűméret százalékában: a 0 úgy hagyja, ahogy a betűtípus megalkotta, fölötte a betűk távolabb állnak egymástól, alatta (-50-ig) szorosabban, amire egy saját betűtípusnak gyakran szüksége van. A betűk megtartják a méretüket, a doboz pedig követi a sort, egyenes és íves szövegnél is. Az arab és héber írásra, amelynek betűi összekapcsolódnak, a betűköz nem vonatkozik.
- **{{ui:prop.textStretch}}:** Kezdetben ki van kapcsolva: a betűk megtartják az arányaikat, és a keret közepén ülnek, így a szónál szélesebbre vagy mélyebbre húzott keret nagyobb marad a betűknél. Bekapcsolva a betűk mindkét irányban kitöltik az egész keretet: egy nagybetű alacsonyabbra vagy keskenyebbre is vehető, mint a Tinkercadben. Egyenes szöveghez való; az íves szövegnek saját betűmérete van.
- **{{ui:prop.textKerning}}:** Közelebb tolja azokat a betűpárokat, amelyek között túl sok hely marad, például AY, AV, LT vagy To, a betűk formája alapján mérve, minden betűtípusban, a sajátjaidban is. Az új szövegekben be van kapcsolva; a korábban készült szövegekben ki, hogy egy mentett tervben semmi ne mozduljon el. A betűk megtartják a méretüket, a keret követi őket. Egyenes és ívelt szövegnél működik, függőleges szövegnél, arab, héber, japán, kínai és koreai írásnál nem.
- **{{ui:prop.textVertical}}:** Fentről lefelé rakja egymás alá a betűket, mindegyiket egy függőleges sor közepére, egy ajtókeretre kerülő felirathoz vagy egy tollon lefutó névhez. A doboz függőlegesre fordul, a betűk megtartják a méretüket; a(z) {{ui:prop.textSpacing}} a köztük lévő hézagot állítja. Íves szövegnél a betűk oszlopot alkotnak a kör bal oldalán, mindegyik egyenesen áll; a(z) {{ui:prop.textInwardColumn}} az oszlopot a jobb oldalra teszi.

![Egy szöveg beállításai: maga a szöveg, a betűtípus, a betűméret és a magasság, lejjebb további mezők.](shot:text-settings)

A szöveg kezdetben egyetlen test. Ha a betűket egyenként kezelnéd, kattints a {{ui:inspector.separateParts}} gombra. Ekkor minden betű önálló alakzat lesz.

**Különálló betűk egy vonalon:** A {{ui:nameTag.letterSize}} egy nagybetű magassága, a munkasíkon látható méretek viszont a betűk körüli kereté. Azonos betűméretnél ezért az „a” kerete alacsonyabb, mint a „b” vagy a „g” kerete. Ha külön szövegként készült betűknek kell összeilleniük, jelöld ki mindet, és a jobb oldali panelen állítsd be a {{ui:nameTag.letterSize}} értékét, ahelyett hogy a keretüknek adnál azonos méretet. Ugyanezen a panelen az {{ui:inspector.alignBaseline}} ezután egy írásvonalra állítja a kijelölt szövegeket, a „g” szára alatta lóg. A zárolt szöveg a helyén marad, egyébként az elsőként kijelölt. Egyszerre egy sort igazíts.

**Több sor:** Egy szöveg egy sorból áll. Több soros táblához vagy feliratos laphoz nyisd meg a beállítások alatt a {{ui:textBlock.title}} kártyát: írd be a sorokat a {{ui:textBlock.lines}} mezőbe, válaszd ki: {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} vagy {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} és {{ui:textBlock.step}} - 80 %-nál minden sor egyötödével kisebb a felette lévőnél. A gomb minden sort önálló szöveggé tesz a felette lévő alatt, ennek a szövegnek a betűtípusával, magasságával és kitöltésével; az első ennek a szövegnek a helyére kerül. Utána minden sor kaphat saját méretet, betűtípust vagy színt. Gyorsabban: az [[Alt]]+[[Enter]] a(z) {{ui:prop.text}} mezőben megnyitja a kártyát, új sorral a kurzor helyén. Ha a kártyán csak egy sor áll, a(z) {{ui:textBlock.changeText}} gomb magát a szöveget módosítja.

A szöveg élei is letörhetők vagy lekerekíthetők, egyenes és íves szövegnél egyaránt, lásd az [Élek letörése és testek kiüregelése](chapter:edges-and-hollowing) fejezetet. Kis méreteket használj, például 0,2–0,5 mm-t, mert a betűk vonalai keskenyek.

## Saját betűtípusok

A(z) {{ui:prop.font}} alatti lista minden betűtípust a saját betűivel rajzol meg, a szöveged szavaival, így választás előtt látod, hogyan fognak kinézni. Az alábbi ablakban a betűtípusok a nevüket mutatják a saját betűikkel. A listában működnek a nyílbillentyűk és az [[Enter]], egy betű pedig a következő, azzal kezdődő betűtípusra ugrik.

A nyolc beépített betűtípus mellett bármilyen saját betűtípust használhatsz: egy betűtípusfájlt a számítógépedről, vagy Chrome-ban és Edge-ben egy a számítógépedre telepített betűtípust. Válaszd a {{ui:prop.font}} lista alján a {{ui:font.manage}} lehetőséget. Megnyílik a {{ui:font.title}} ablak.

- A **{{ui:font.addFile}}** TrueType (`.ttf`), OpenType (`.otf`) vagy WOFF (`.woff`) fájlt fogad. A fájlt egyszerűen az ablakba is húzhatod.
- **Windowson** a telepített betűtípusok a Betűtípusok mappában vannak (`C:\Windows\Fonts`). A böngésző fájlválasztó ablaka ezt elrejti. Nyisd meg inkább a Fájlkezelőben, és húzd a betűtípust a {{ui:font.title}} ablakba. A csak a te felhasználódra telepített betűtípusok a `%LOCALAPPDATA%\Microsoft\Windows\Fonts` mappában vannak, ezt a fájlválasztó ablak is mutatja. Macen a betűtípusok a `/Library/Fonts` és a `~/Library/Fonts` mappában vannak.
- A **{{ui:font.fromSystem}}** felsorolja a számítógépedre telepített betűtípusokat. Az első alkalommal a böngésző megkérdezi, hogy a layerling beolvashatja-e őket. A keresőmező gyorsan megtalál egy betűtípust, egy kattintás kiválasztja.

Ha egy szöveg ki van jelölve, azonnal megkapja az új betűtípust. Különben a betűtípus a {{ui:prop.font}} alatt a {{ui:font.customGroup}} csoportban jelenik meg, és az ablakban a {{ui:font.use}} gomb a kijelölt szövegekre teszi. A saját betűtípusok úgy működnek, mint a beépítettek: a körív menti szöveg, az élek letörése és lekerekítése és a STEP-export ugyanúgy működik. Azokat a betűket, amelyek egy betűtípusból hiányoznak, a Sans-ból veszi.

### Arab és héber

Az arab, a perzsa, az urdu és a héber jobbról balra íródik: az első betű jobbra áll, egy vegyes szövegben, például „Name عربي”, pedig csak az arab szó fut visszafelé, a számjegyek a szokásos módon maradnak. Az arab betűk úgy kapcsolódnak a szomszédaikhoz, ahogy az írás megkívánja, a lám-alif pedig ligatúra lesz. Ehhez olyan betűtípus kell, amelyben ezek a betűk megvannak; a beépítettekben nincsenek. Adj hozzá egy sajátot, például Windowson az Arialt, a Tahomát vagy a Segoe UI-t, vagy egy ingyeneset, mint a Noto Naskh Arabic, a Noto Sans Arabic vagy az Amiri. A magánhangzójelek arra a betűre kerülnek, amelyhez tartoznak. A körív menti szöveg, a körvonal, a sziluett, a rétegek és a névcímkék ugyanúgy működnek vele, mint bármely más szöveggel.

### Mi működik melyik böngészőben

| Böngésző | Betűtípusfájl kiválasztása | Betűtípus a számítógépről |
| --- | --- | --- |
| Chrome és Edge számítógépen, a telepített layerling alkalmazás is | igen | igen, miután a böngésző rákérdez |
| Firefox | igen | nem |
| Safari Macen | igen | nem |
| Táblagép és telefon | igen, az eszköz fájljai közül | nem |

A weboldalak nem olvashatják be csak úgy a telepített betűtípusokat. Csak a Chrome-nak és az Edge-nek van erre engedélye, és csak biztonságos oldalakon, `https`-en keresztül, mint a layerling.com-on. Ha a layerling `http`-n fut, mondjuk a saját szervereden vagy Docker-telepítésként az otthoni hálózatodban, a {{ui:font.fromSystem}} hiányzik; ilyenkor húzd át a betűtípust a Fájlkezelőből. A többi böngészőben a betűtípusfájlt a betűtípusok mappájából választod ki, ugyanazzal az eredménnyel. Ha a Chrome-ban vagy az Edge-ben elutasítottad a kérdést, engedélyezd újra a webhely beállításaiban, a cím bal oldalán lévő lakat mögött.

A layerling nem tudja olvasni a WOFF2 fájlokat (szinte mindig van TTF vagy OTF változat), a betűtípus-gyűjteményeket (`.ttc`, több betűtípus egy fájlban) és a színes emoji betűtípusokat. A nagyon nagy betűtípusokból a layerling 8000 karaktert vesz át, először annak a nyelvnek a gyakori karaktereit, amelyre a betűtípus készült: egyszerűsített kínai betűtípusból a GB2312, hagyományos kínaiból a Big5 karaktereit, japánból a kandzsikat. A kínai mindkét változatához készült betűtípusnál a böngésző nyelve dönt. A változó betűtípusokat az alapbeállításukban olvassa be, ez általában a normál vastagság.

Egyes betűtípusok, főleg a kézírásos és a változó betűtípusok, egy betűt egymást átfedő vonalakból rajzolnak. A layerling a betűtípus beolvasásakor ezeket egyetlen tiszta körvonallá egyesíti, így a test nyomtatható marad. Az ilyen betűk ezután görbék helyett nagyon rövid egyenes darabokból állnak; ez nem látszik.

### Hol tárolódnak a betűtípusok

Egy saját betűtípus **ebben a böngészőben, ezen a számítógépen** marad. Egy másik böngésző vagy számítógép addig nem ismeri, amíg ott is hozzá nem adod. A böngésző webhelyadatainak törlése a betűtípusokat is törli. A {{ui:font.title}} ablakban a kuka eltávolít egy betűtípust a böngészőből. A terveid ettől semmit sem veszítenek, ahogy a következő rész mutatja.

### Saját betűtípusos tervek továbbadása

Egy terv **nem tárolja a betűtípusfájlt**, csak az A-tól Z-ig és a-tól z-ig terjedő betűk körvonalait, amelyek alapján a betűi méretét és térközét mérik, valamint a szövegeiben használt többi karakterét, az előzmények korábbi lépéseiben lévőkét is. Ha egy szövegben „Tűz 2” áll, a latin betűk, az ű és a 2 utazik vele. Ez minden mentési módra érvényes: a böngészőben, a saját szervereden, `.lyl` fájlként és a {{ui:myShapes.title}} között is.

Tehát:

- **A terv bárhol helyesen nyílik meg**, olyan számítógépen is, ahol nincs meg a betűtípus. A szövegek ugyanúgy néznek ki, és mozgathatók, forgathatók, méretezhetők és lekerekíthetők.
- **Az új betűkhöz kell a betűtípus.** Ha valaki, akinél nincs meg a betűtípus, olyan betűt gépel, amelyet a terv nem hozott magával, a layerling a Sans-ból rajzolja meg. A {{ui:prop.font}} alatt a betűtípus ilyenkor {{ui:font.fromDesign}} jelölést kap. A betűtípusfájl hozzáadása minden betűt visszahoz.
- **Az exportok csak geometriát tartalmaznak.** Az STL, a 3MF, az OBJ, a STEP és az SVG testeket és körvonalakat tartalmaz, betűtípust nem.
- **A régebbi layerling-verziók** még nem ismerik a saját betűtípusokat, és az ilyen szövegeket Multilanguage betűtípussal rajzolják.

**Licencek:** A betűtípusokat szerzői jog védi, és a licencük mondja meg, mit tehetsz velük. A beágyazott betűkörvonalak ugyanazok, amelyeket a PDF-fájlok is magukkal visznek egy betűtípusból, és a legtöbb licenc ezt megengedi. A terv mindig viszi az A–Z és a–z betűket, a PDF viszont általában csak a használt betűket tartja meg. Egyes kereskedelmi betűtípusok viszont még egyes betűk továbbadását is tiltják. Mielőtt egy saját betűtípusos tervet továbbadsz vagy közzéteszel, nézd meg a betűtípus licencét. Az ingyenes betűtípusok, például a Google Fonts betűtípusai (többnyire SIL Open Font License alatt), gond nélkül továbbadhatók. Egy kinyomtatott alkatrésznél vagy egy exportált STL-nél ez nem számít: ezekben már nincs betűtípus, csak geometria.

## Kiemelt vagy bemélyített

- **Kiemelt:** Tedd a szöveget a felületre, és csoportosítsd a testtel. Domborműként nő ki belőle.
- **Bemélyített:** Állítsd a szöveget {{ui:inspector.hole}} típusúra, hagyd, hogy kicsit belenyúljon a felületbe, és csoportosítsd a testtel. A betűk ekkor bemélyednek.

Egy oldallapon lévő felirathoz előbb tedd a munkasíkot arra a lapra, lásd a [Nézet és munkasík](chapter:view-and-workplane) fejezetet.

## Sablonok: hidak a betűk közepéhez

Ha a szöveg átvágja a lemezt, az olyan betűk, mint az O, A és B, elveszítik a közepüket: lazán fekszik a betűben, és kiesik. A {{ui:stencilBridges.title}} kis hidakkal a lemezhez rögzíti, mint egy sablonon.

![Egy sablon: kis hidak tartják a B, O és A betűk közepét.](shot:stencil)

1. Állítsd a szöveget {{ui:inspector.hole}} módba, vezesd át a lemezen, és jelöld ki mindkettőt, csoportosítva vagy anélkül.
2. Kattints a {{ui:stencilBridges.title}} gombra a szalag {{ui:editor.section.splitShape}} csoportjában, kattints jobb gombbal a kijelölésre, vagy keresd meg a [[Ctrl]]+[[K]] billentyűkkel. A hidak narancssárgán jelennek meg ott, ahová kerülnek.
3. Állítsd be a {{ui:stencilBridges.width}} és a {{ui:stencilBridges.count}} értékét. A {{ui:stencilBridges.height}} a lemez vastagságáról indul; az alacsonyabb hidak az alsó lappal egy síkban, középen vagy a felső lappal egy síkban ülnek, ahogy a {{ui:stencilBridges.position}} mondja. Festékszórós sablonon a felül lévő hidak alatt marad hely a festéknek.
4. A {{ui:stencilBridges.apply}} csoportosítja a hidakat a lemezzel.

Minden híd egy közönséges téglatest: nyisd meg a csoportot, ha egyet áthelyeznél, törölnél, vagy sajátot adnál hozzá. Ha később módosítod a szöveget, jelöld ki a csoportot, és kattints újra a {{ui:stencilBridges.title}} gombra; az új hidak a régiek helyére kerülnek. A csak bevésett, át nem menő szöveg nem kap hidat, mert ott semmi sem esik ki. Lézerhez vagy plotterhez a DXF- és SVG-export ugyanilyen hidakat ad, lásd [Fájlok, mentés és megosztás](chapter:files-and-saving).

## Körvonal, sziluett és szélesebb

Egy szöveget nem kell kitöltött betűkként felépíteni. A tulajdonságok között a {{ui:prop.textFill}} ugyanazt a választékot kínálja, mint a Tinkercad:

- **{{ui:prop.textFill.filled}}:** a betűk úgy, ahogy vannak.
- **{{ui:prop.textFill.outline}}:** egy vonal a betűk körvonala mentén, félig azon belül, félig kívül.
- **{{ui:prop.textFill.outer}}:** egy vonal a betűk külső oldalán körben.
- **{{ui:prop.textFill.inner}}:** egy vonal a betűk belső oldalán.
- **{{ui:prop.sketchFill.grow}}:** a kitöltött betűk, körben a vonalvastagsággal vastagabban; az egymáshoz érő betűk egy darabbá nőnek össze.
- **{{ui:prop.sketchFill.shrink}}:** a kitöltött betűk, körben a vonalvastagsággal vékonyabban, például egy betét hézagának.

Ha nem a {{ui:prop.textFill.filled}} van kiválasztva, közvetlenül a lista alatt két beállítás jelenik meg: a {{ui:prop.sketchLineWidth}} adja meg, milyen vastag a vonal, vagy mennyivel lesznek szélesebbek vagy keskenyebbek a betűk, a {{ui:sketch.strokeJoin}} pedig azt, hogyan fordul a sarkoknál ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} vagy {{ui:sketch.strokeJoin.miter}}). Alattuk a {{ui:prop.sketchSilhouette}} kihagyja a lyukakat az O, az A vagy az e betűben.

Külső vonalnál, középre igazított vonalnál vagy a {{ui:prop.sketchFill.grow}} beállításnál a szöveg doboza nő, a betűk viszont megtartják a méretüket. Ha a {{ui:prop.sketchFill.shrink}} nem hagy semmit a betűkből, a {{ui:prop.textFill}} alatt figyelmeztetés jelenik meg; az ilyen üres szöveg nem vág ki semmit, és kimarad az exportból. A {{ui:prop.bevel}} és a {{ui:prop.segments}} csak kitöltött betűknél létezik.

## Rétegek és névcímkék

Egy többszínű nyomtatáshoz készült névcímke rétegekből álló szöveg: felül a betűk, alattuk ugyanaz a szöveg kicsit szélesebben egy második színben, legalul pedig egy lyukak nélküli lap egy harmadikban. A layerling egy kattintással elkészíti:

- **Új névcímke:** válaszd az alakzattárban a {{ui:shape.nameTag}} alakzatot, és helyezd el. Fehér betűkkel „Név” áll rajta, piros szegélyen és sötét lapon.
- **Szövegből:** jelöld ki a szöveget, és kattints a beállításai tetején a {{ui:nameTag.makeLayers}} gombra.

A címke összes beállítása a beállítások tetején lévő {{ui:nameTag.title}} kártyán van:

- **{{ui:prop.text}}** és **{{ui:prop.font}}**, saját betűtípusokkal is. A címke a szavakkal együtt nő.
- **{{ui:nameTag.letterSize}}:** milyen magasak a nagybetűk, mm-ben. Minden réteg követi, és egy vonalban marad. A csúszka 60 mm-ig megy; ennél nagyobb, akár 400 mm-es betűk értéke begépelhető.
- **{{ui:iconTag.iconWidth}}:** milyen széles a kész tábla a legszélesebb pontján, a kulcstartófül nélkül, mm-ben. A betűk ennek megfelelően nagyobbak vagy kisebbek lesznek; egy réteg többletszélessége nem változtat a betűkön. Íves, nyújtott és felülről lefelé írt szövegnél nincs ilyen mező. A kártyán lejjebb egy sor mutatja ezt a füllel együtt: {{ui:iconTag.finishedSize}}.
- **{{ui:nameTag.logo}}:** cég- vagy klublogó a betűk mellett, például névtáblához. Kattints a {{ui:nameTag.logoAdd}} gombra, és válassz SVG-, PNG- vagy JPG-fájlt; a képet úgy követi le, mint az ikontáblánál. A {{ui:nameTag.logoPlace}} a betűk {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} vagy {{ui:nameTag.logoPlace.top}} oldalára teszi, a {{ui:nameTag.logoSize}} a hosszabbik oldalát állítja mm-ben. A logó egy színnel nyomtatódik, a betűk alatt saját sora van a {{ui:nameTag.layers}} között, és ugyanolyan magas, mint a betűk; az alatta lévő rétegek a betűk és a logó köré együtt futnak, a kész szélesség a logót is beleszámolja. Csak egyenes szöveg, nem álló és nem ívelt.
- **{{ui:prop.textVertical}}:** függőlegesre állítja a táblát, a betűk egymás alatt, az összes réteggel együtt.
- **{{ui:nameTag.twoLines}}:** az első szóköznél töri a nevet, és egymás alá teszi a szavakat, mindegyik sort középre igazítva. A betűk megtartják a méretüket; az egyszavas név egy sorban marad. Nem áll a függőleges vagy íves szövegre.
- **{{ui:nameTag.plate}}:** a betűk alatti minden réteget téglalappá alakít az egész szöveg és a logó körül, ahelyett hogy a betűk körvonalát követné. A réteg extra szélessége adja a margót és kerekíti a sarkokat. Csak egyenes szövegnél.
- **{{ui:nameTag.cable}}:** csatorna a címke alján, hogy a címkét rá lehessen nyomni egy kábelre (USB, hálózati), és kábeljelölőként rajta maradjon (Discussion #2887). A {{ui:nameTag.cableDiameter}} a kábelé, tolómérővel mérve; a nyomtató hézaga hozzáadódik. A {{ui:nameTag.cableGrip}} azt adja meg, mennyivel keskenyebb a nyílás az alján a kábelnél: több = erősebben fog, de nehezebb rányomni. A csatorna a betűk közepe alatt végigfut a címkén, a tetején 45°-os csúccsal, így a címke betűkkel felfelé, támasz nélkül nyomtatható; az alsó réteg annyival vastagabb lesz, amennyit a csatorna kíván, és az átmérő alatti sor megmutatja, milyen vastag lesz és milyen széles a nyílás. Csak egyenes szövegnél, és hátoldali szöveggel együtt nem.
- **{{ui:nameTag.layers}}:** rétegenként egy sor, fentről lefelé. Minden sorban ott a szín (kattints a színes négyzetre), hogy a réteg mennyivel szélesebb a betűknél, a magassága, valamint a {{ui:nameTag.noHoles}}, amely kitölti a lyukakat az olyan betűkben, mint az O és az A. A {{ui:nameTag.corners}} adja meg, hogyan fordul egy szélesebb réteg a betűk sarkainál: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} vagy {{ui:nameTag.corner.miter}}. A legfelső sor maguk a betűk. A **+** alulra ad hozzá egy réteget, a **–** elveszi az alsó réteget. Egy címkének kettő–hat rétege lehet. A színes négyzet a sora alatt megnyitja az alapszíneket; ott a {{ui:inspector.custom}} a böngésző saját színválasztója.
- **{{ui:nameTag.keyring}}:** az alsó rétegnek egy egyenes, kerek végű fület ad egy kulcstartókarika lyukával; a fül a lyukkal együtt nő. Egy 3 mm-es lyuk, az alapértelmezett, 6,5 mm széles fület ad, amely 6,75 mm-rel áll ki, a lyuk széle 2 mm-re van az alsó réteg szélétől. Válaszd ki a {{ui:nameTag.keyringDiameter}} és az {{ui:nameTag.keyringSide}} értékét: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} vagy {{ui:nameTag.side.top}}. A {{ui:nameTag.side.free}} leveszi a lyukat a címkéről, és mellé tesz egy külön {{ui:nameTag.keyringTab}} alakzatot a legalsó réteg színében és magasságában: egy egészen közönséges alakzatot, amelyet a fogantyúival oda mozgatsz és forgatsz, ahová a címkén kell. Ha a helyén van, a tulajdonságai között a {{ui:nameTag.keyringTabFix}} gomb pontosan ott a legközelebbi címke részévé teszi: a lyuk minden rétegen átmegy, amelyet elér, a fül az alsó réteghez tartozik, és mindkettő a betűk azon sarkánál marad, ha a szöveg vagy a méret változik. A {{ui:nameTag.side.free}} újra kiveszi a fület oda, ahol volt, hogy ismét áthelyezhesd. A lyuk minden rétegen átmegy, amelyhez hozzáér, a fül pedig vele mozog, ha megváltoztatod a szavakat, a betűméretet vagy a betűtípust. {{ui:nameTag.keyringAlong}} feljebb vagy lejjebb tolja a fület az oldala mentén (felül balra vagy jobbra), egészen addig, ahol elhagyná az oldalt; a 0 a közép. Akkor hasznos, ha az oldal közepe egy résre esik, például egy J mellett: told a fület oda, ahol a betű kinyúlik. A {{ui:nameTag.keyring2}} egy második fület és lyukat ad egy másik oldalra a névtábla mindkét végén történő felakasztásához; az ellentétes oldalon indul, és saját {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} és {{ui:nameTag.keyringAlong}} beállítással rendelkezik. A két fül egy oldalon is lehet, például felül: válaszd a második lyukhoz ugyanazt a {{ui:nameTag.keyringSide}} beállítást, ekkor az első fül az oldal elejére, a második a végére kerül, és a névtábla egyenesen lóg; az {{ui:nameTag.keyringAlong}} csúszkák ott megállnak, ahol a két fül összeérne.
- **{{ui:nameTag.letterEdge}}:** lekerekíti vagy letöri a felső rétegen a betűk felső élét, ahogy egy nyomtatott címkét szokás befejezni: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} vagy {{ui:nameTag.edge.chamfer}}, az {{ui:nameTag.letterEdgeSize}} értékkel (kezdetben 0,4 mm, legfeljebb akkora, mint a réteg magassága, és legfeljebb 5 mm). Minden betűtípusnál működik, legfeljebb 40 karakteres szövegnél. Az él a betűk hálójának része, ezért az élműveleti eszköz az ilyen szöveget hálóként veszi, ami egy ilyen finom szövegnél nehézkes; az élt inkább itt válaszd ki. STEP-fájlban ez az él kis sík lapokból áll.
- **{{ui:nameTag.flush}}:** a betűket és a szegélyt az alsó rétegbe süllyeszti, így minden szín egy sík felületen ér véget; a táblát ezzel az oldalával lefelé nyomtasd a lemezre. Az alsó réteg a hordozó: a magassága a teljes tábla vastagsága. A(z) {{ui:nameTag.flushDepth}} megadja, milyen mélyre nyúlnak a fölötte lévő rétegek, mind együtt, kezdetben 0,8 mm, a legtöbb PLA-hoz elég; az áttetszőbb filament (PETG, néhány fehér) többet kér, ezért nyomtass egy próbát. Amíg be van kapcsolva, a felső rétegek magassága szürkén látszik.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** a kártya tetején lévő kapcsoló. A {{ui:tagBack.back}} az alsó oldalra tesz szöveget, például telefonszámot vagy e-mail-címet elveszett kulcscsomóhoz: az Enter új sort kezd, a sorok középre kerülnek, a megjelenést pedig a {{ui:tagBack.size}}, a {{ui:tagBack.depth}} és a {{ui:tagBack.fill}} adja meg. A betűk az alsó rétegbe vannak süllyesztve, tükrözve, így a táblát oldalra átfordítva helyesen olvashatók; a {{ui:tagBack.back}} választásakor a címke a helyén átfordulva látszik, a tálca és a nézet marad. A {{ui:tagBack.fill}} bekapcsolásával egy külön, ilyen színű alkatrész tölti ki őket síkban; 3MF-ben ez saját alkatrész saját színnel. Az egyetlen sor pontosan középen marad; a két vagy több sor, amely ott nem fér el, felfelé vagy lefelé tolódik. Ha így sem fér el, a betűk kisebbek lesznek, legfeljebb 2,5 mm-ig, és a kártya megadja a magasságot; a {{ui:tagBack.size}} ilyenkor a legnagyobb érték. Csak azt vágja le a program a szélétől 1 mm-re, ami 2,5 mm-rel sem fér el, és a kártya jelzi. A {{ui:tagBack.font}} beállítással a hátlap saját betűtípust kaphat; a névtábla hátlapja a tábla betűtípusát használja, amíg nem választasz másikat ({{ui:tagBack.fontSame}} az első lehetőség). Egy egyszerű betűtípus a hátlapon segít, ha egy írott betűtípustól túl széles lesz egy e-mail-cím. Az íves szövegnek nincs hátlapja.

![Névtábla két sorba tördelt névvel egy téglalap alakú lapon, mellette a Névtábla kártya beállításai.](shot:name-tag-plate)

![Egy névtábla hátulról: a kártya Hátoldal oldala telefonszámmal és e-mail-címmel, a szöveg az alsó oldalba van süllyesztve.](shot:name-tag-back)

![Egy megfordított névcímke: a kábel csatornája végigfut az alsó oldal teljes hosszán; a Kábelcsatorna kapcsoló és a kábel átmérője a jobb oldali kártyán van.](shot:name-tag-cable)

Minden változás azonnal látszik. A címke köteg: egyben mozog, és minden réteg önálló test marad a saját színében, ahogy a szeletelőnek a többszínű nyomtatáshoz kellenek. Egy réteg éleinek lekerekítéséhez vagy letöréséhez kattints a {{ui:group.editBundle}} gombra, és válaszd ki a réteget, lásd az [Élek letörése és testek kiüregelése](chapter:edges-and-hollowing) fejezetet.

### Sok névcímke egyszerre

Gépeld be a neveket a {{ui:textLayers.names}} mezőbe, soronként egyet, legfeljebb százat. Az alatta lévő gomb megmondja, hány címkét fog készíteni, például „12 névcímke készítése”. Minden címke ugyanazokat a rétegeket, betűméretet és kulcstartólyukat kapja, és önálló objektum; az első alatt sorokba rendeződnek, egymástól 5 mm-re. Egy egyszerű szövegnek is van névlistája, a beállításai között lejjebb.

## Ikoncímkék

Az ikoncímke ugyanaz a címke betűk helyett egy SVG-ikonnal: egy szívvel, egy felhővel, egy klub logójával. Felül az ikon, alatta ugyanaz a körvonal kicsit szélesebben egy második színben, legalul egy lyukak nélküli lap.

![Egy ikoncímke: felül egy szív, alatta szélesebb perem egy második színben és a lap kulcskarika-lyukkal.](shot:icon-tag)

- **Új ikoncímke:** válaszd az alakzattárban az {{ui:shape.iconTag}} alakzatot. Megnyílik egy kis ablak: kattints a {{ui:iconTag.browse}} gombra, válassz egy SVG-, PNG- vagy JPG-fájlt, ellenőrizd a képet, gépeld be a címke {{ui:iconTag.width}} értékét (a legszélesebb pontján, kulcstartófül nélkül: az ikon méretét a program számolja ki belőle), és kattints az {{ui:iconTag.ok}} gombra. A címke a tárgyasztal közepén áll, ugyanazokkal a rétegekkel, mint egy új névcímke.
- **Vázlattestből:** egy importált SVG-nek vagy egy általad rajzolt vázlatnak a beállításai tetején ott a {{ui:nameTag.makeLayers}} gomb.

A beállítások tetején lévő {{ui:iconTag.title}} kártyán ezek vannak:

- **{{ui:iconTag.replace}}:** egy másik fájl (SVG, PNG vagy JPG) ikonját teszi a címkére; a rétegek és a szélesség változatlanok maradnak.
- **{{ui:iconTag.iconWidth}}:** milyen széles a kész címke a legszélesebb pontján, kulcstartófül nélkül, mm-ben. Az ikon és a legalsó fölötti rétegek követik, és egy vonalban maradnak: ha egy réteg szélesebb lesz, az ikon lesz kisebb, nem a címke szélesebb.
- **{{ui:nameTag.layers}}:** a sorok, mint egy névcímkénél – szín, mennyivel szélesebb, {{ui:nameTag.corners}}, magasság és {{ui:nameTag.noHoles}}, **+** és **–**, kettő–hat réteg. A legfelső sor maga az ikon.
- **{{ui:nameTag.flush}}** és **{{ui:nameTag.flushDepth}}:** mint a névtáblánál: az ikon és a szegély az alsó rétegbe süllyed, és minden szín egy sík felületen ér véget.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** mint a névtáblán: szöveg az alsó oldalon, például telefonszám.
- **{{ui:nameTag.keyring}}:** mint a névcímkénél: egy kulcstartókarika lyuka minden rétegen át, kerek végű füllel az alsó rétegen, az ikonon túl. A(z) {{ui:nameTag.keyringDiameter}} és a(z) {{ui:nameTag.keyringSide}} a méretét és a helyét választja ki; a(z) {{ui:nameTag.side.free}} saját fület ad, mint a névcímkénél. A fül az ikon körvonalához készül, ezért nagyon szabdalt ikonnál nézd meg, hol ér a laphoz. A(z) {{ui:nameTag.keyringAlong}} az oldala mentén tolja el a fület, mint a névcímkénél.
- **{{ui:iconTag.count}}:** hány címkét szeretnél, 1-től 100-ig. Az {{ui:iconTag.fill}} a beállításokban kiválasztott nyomtató tárgyasztalából számolja ki, kis logóknál egy teljes tárgyasztalnyit. Az alatta lévő gomb elkészíti őket, egymástól 5 mm-re, a tárgyasztal közepére rendezve; az első maga a címke.

Az SVG-nek zárt körvonalak kellenek; egy csak nyitott vonalakból álló rajzból nem lehet címke. Az a vázlattest, amelynek a kitöltése vonal, megtartja ezt: ennek a vonalnak a felülete az ikon.

**Egy kép (PNG vagy JPG)** körvonallá alakul, és az előnézet a körvonalat mutatja. A {{ui:iconTag.part}} alatt választod ki, hogy a {{ui:iconTag.part.dark}} vagy a {{ui:iconTag.part.light}} legyen az ikon; kezdetben az a rész, amelyik nem a háttér. Átlátszó háttérnél van egy harmadik választás is, a {{ui:iconTag.part.whole}}: minden, ami nem átlátszó, bármilyen színű, egyetlen tömör formaként, a benne lévő vonalak nélkül. Ha a képben nincs átlátszó rész, ez a választás szürke. Az átlátszó pixelek sosem tartoznak az ikonhoz. Egy olyan SVG, amely csak egyetlen képet tartalmaz – az Inkscape így menti az importált bitképet –, ugyanígy alakul körvonallá. A körvonal a pixeleket követi, ezért egy kis kép durva szélt ad: a néhány száz vagy annál több pixeles képek működnek a legjobban. A {{ui:iconTag.replace}} képnél ugyanezt az ablakot nyitja meg, így ott is kiválaszthatod a részt; a rajzolt SVG azonnal a címkére kerül.

## QR-kódok

A QR-kód egy szövegből vagy webcímből olyan mintát készít, amelyet a telefon kamerája elolvas: link a boltodra egy táblán, a Wi-Fi neve egy poháralátéten, telefonszám egy kulcstartón.

Válaszd az alakzatkönyvtárban a {{ui:shape.qrCode}} elemet. Megnyílik egy ablak; a kurzor már a szövegmezőben áll:

- **{{ui:qrCode.text}}:** amit a kód mond. Az Enter elkészíti a kódot, a Shift+Enter új sort kezd. A mező alatt látod, mennyi hely foglalt; az ékezetes betűk és más különleges jelek két bájtot foglalnak. Ha a szöveg túl hosszú, a mező jelzi.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q vagy H. A magasabb szint akkor is olvasható, ha a kód egy része piszkos vagy karcos (L kb. 7 %, M 15 %, Q 25 %, H 30 %), de ugyanahhoz a szöveghez több modul kell, így minden modul kisebb lesz. Először az M van kiválasztva.
- **{{ui:qrCode.style}}:** a {{ui:qrCode.style.code}} csak a kódot építi meg, 4 mm magasan. A {{ui:qrCode.style.raised}} 1 mm magasan egy 3 mm vastag fehér lapra teszi, két szín kötegeként, így a többszínű nyomtatás a kódot sötéten, a lapot világosan nyomtatja. A {{ui:qrCode.style.engraved}} 1 mm mélyen bevágja a kódot a lapba.
- **{{ui:qrCode.sizeBy}}:** írd be az egész kód {{ui:qrCode.sizeBy.width}} értékét (először 40 mm) vagy egy modul méretét; a másik szám alatta látható. A 0,8 mm alatti modulok figyelmeztetést kapnak. Ez ökölszabály egy 0,4 mm-es fúvókához, nem garancia: a nyomtató, az anyag, a színek és a telefon is számít.
- **{{ui:qrCode.quietZone}}:** a szkennereknek négy modul széles üres szegély kell a kód körül. Lapon a szegély a lap része; csak akkor kapcsold ki, ha a lap egy nagyobb világos felületen ül. A lap nélküli kódnak nincs saját szegélye: hagyd szabadon körülötte a helyet.
- **Magasságok:** a kód magassága, lapon a kód magassága vagy a gravírozás mélysége, és a lap vastagsága.

![A QR-kód ablak: a beírt cím, alatta a kész kód és a hibajavítás szintje.](shot:qr-code)

Wi-Fi-kódhoz, amellyel a vendégek beolvasással csatlakoznak a hálózathoz, írd be a hálózatot a(z) {{ui:qrCode.text}} mezőbe így: `WIFI:T:WPA;S:name;P:password;;`, az S: után a hálózat nevével, a P: után a jelszóval. A WPA a WPA2-t és a WPA3-at is jelenti; nyílt hálózatnál írd be: `T:nopass`, és hagyd el a P: részt. Ha a név vagy a jelszó tartalmaz `\`, `;`, `,`, `:` vagy `"` karaktert, tegyél elé fordított perjelet.

Az előnézet úgy mutatja a kódot, ahogy megépül. Az {{ui:qrCode.ok}} a tárgyasztal közepére teszi.

A kód olyan test, mint bármelyik másik: mozgasd, forgasd, méretezd (a szélesség és a mélység maradjon egyforma, különben a kód torzul), csoportosítsd, vagy tedd üreggé, és csoportosítsd egy saját alkatrészbe, hogy oda gravírozd. A méretezés az egész kódot méretezi; minden modul négyzet marad.

A beállításai tetején lévő {{ui:qrCode.title}} kártya tartalmazza a szöveget. Módosítsd, és kattints az {{ui:qrCode.regenerate}} gombra: a kód ott épül újra, ahol áll, és olyan szélesen, amilyen most. A hibajavítás, a csendes zóna és a kivitel olyan marad, ahogy választottad; más beállításokhoz készíts új kódot a könyvtárból.

Nyomtatás előtt olvasd be a kódot a telefonoddal, és nyomtatás után még egyszer. A sötét a világoson olvasható a legjobban; a sötét lapon lévő világos kódot nem minden telefon olvassa el.

## Világító betűk

A {{ui:shape.lightLetters}} egy világító felirat részeit készíti el: egy bolt nevét, egy OPEN feliratot a kávézóba, egy gyerek nevét az ágy fölé. Minden betűhöz készül egy belül üreges ház, amelyben elfér egy LED-szalag, és egy világos előlap, amely elölről lezárja.

Válaszd az alakzatkönyvtárban a {{ui:shape.lightLetters}} elemet, írd be a szavaidat a {{ui:lightLetters.text}} mezőbe, és válassz betűtípust. A saját betűtípusaid is működnek, új sort pedig Enterrel kezdhetsz. A kép kivilágítva mutatja a feliratot: a pontok a LED-ek, a betűk közötti nyílásokon a kábel halad át, a szalagodnak túl keskeny vonások pedig pirosra váltanak. A kép alatti megjegyzés megnevezi ezeket a betűket, és megmondja, mekkora betűmagasságtól fér el mindenhol a szalag.

![A világító betűk ablaka: a beírt szó, a képen pedig a kivilágított felirat a LED-szalag útjával.](shot:light-letters)

Szöveg helyett {{ui:lightLetters.source.outline}} is lehet az alap: jelölj ki előbb egy lapos testet, például egy szívet, egy vázlatot vagy egy importált logót, és kattints a {{ui:lightLetters.useSelection}} gombra, vagy válassz egy SVG-fájlt.

- **{{ui:lightLetters.depth}}:** ha a LED-ek túl közel vannak az előlaphoz, külön pontokként látszanak. Ökölszabályként az előlap legyen legalább olyan messze a LED-ektől, mint azok egymástól: kb. 17 mm-re, ha méterenként 60 LED van, és 8 mm-re, ha 120. A COB-szalagoknak nincsenek látható pontjaik, ezek közelebb is lehetnek. A kép alatti megjegyzés kiszámolja ezt a te feliratodra.
- **{{ui:lightLetters.section.cover}}:** ülhet {{ui:lightLetters.cover.on}}, ekkor az éle is világít, vagy {{ui:lightLetters.cover.in}}, a fallal egy síkban, sötét szegéllyel. Fehér vagy áttetsző filamentből nyomtasd, 1–2 mm vastagon. Az {{ui:lightLetters.cover.fused}} a többszínű nyomtatókhoz való: az előlap és a fal egyetlen alkatrész lesz, a hátlapot a szalaggal pedig hátulról kell benyomni.
- **{{ui:lightLetters.clearance}}** és **{{ui:lightLetters.grip}}:** a hézag a nyomtatód holtjátékából indul, ha azt már megmérted az [illesztési teszttel](chapter:printing). Az előlapot kis bordák tartják, ragasztó nélkül. Először egyetlen betűt nyomtass ki: ha az előlap túl szoros, adj neki több hézagot, ha laza, nagyobb szorítást.
- **{{ui:lightLetters.section.strip}}:** válaszd ki a szélességét; a legtöbb 8 vagy 10 mm széles. Laposan fektetve egyenesen az előlapra világít, de a szokásos szalag nem hajlik oldalra, ezért az íveknél vágd el a jelöléseknél. {{ui:lightLetters.stripPlace.wall}} minden kanyart követ, és vékonyabb betűkben is elfér. Horony vagy alacsony sínek mutathatják meg, hová kerül. Széles formában, például egy szívben, több sorban fut.
- **{{ui:lightLetters.section.mounting}}:** lyuk a kábelnek az első vagy minden betűben, nyílások betűtől betűig, a hátlapon pedig csavarlyukak vagy kulcslyukak. Az {{ui:lightLetters.base}} egy mögöttük futó léccel, a kontúrjukat követő lappal vagy egy téglalappal fogja össze a betűket; nélküle minden betű külön test, ez a tárgyasztalnál nagyobb feliratokhoz jó.
- **Saját helyek:** a képen a kék pontok a kábellyuk és a rögzítőlyukak. Húzz egyet oda, ahová szeretnéd, vagy jelöld ki, és használd a nyílbillentyűket. A falra húzott kábellyuk azon a falon megy át, így a kábel oldalt vagy alul is kijöhet. A {{ui:lightLetters.addCable}} és a {{ui:lightLetters.addMount}} gomb hozzáad egyet, a dupla kattintás töröl egyet, a {{ui:lightLetters.placesReset}} pedig újra a programra bízza a helyeket.
- **{{ui:lightLetters.section.stand}}:** polcon vagy pulton álló felirathoz. A {{ui:lightLetters.stand.each}} beállítással szabadon rendezheted el a betűket, a {{ui:lightLetters.stand.linked}} oldalt fecskefarokkal kapaszkodnak egymásba, az {{ui:lightLetters.stand.whole}} pedig az egész szót tartja. A betűk hátulról csúsznak be egy fecskefarokkal, ugyanakkora hézaggal, mint az előlapok. A talapzat üreges: a kábel a betű alján át fut le, és az alsó perem bevágásán jön ki. A {{ui:lightLetters.standScrews}} bekapcsolásával lyukakat kap, amelyekkel deszkára rögzíthető. A kis kép felülről mutatja, és a pontokat ott is húzhatod.
- **{{ui:lightLetters.layout}}:** a {{ui:lightLetters.layout.print}} minden alkatrészt laposan fektet le, készen a szeletelőnek. Az {{ui:lightLetters.layout.assembled}} a kész feliratot mutatja.

A {{ui:lightLetters.ok}} pontos CAD-testekként, egy kötegben építi meg a részeket. Egy 3MF- vagy STEP-fájlban ezek külön testek, a házak sötétek, az előlapok világosak. A felirat megőrzi a beállításait: a tulajdonságai között a {{ui:lightLetters.edit}} újra megnyitja az ablakot, és a feliratot ott készíti el újra, ahol áll.

Néhány tipp az összerakáshoz: a sötét vagy fekete ház bent tartja a fényt, a legfényesebb pedig a fehér szalag fehér előlap alatt. Tedd be a szalagot, mielőtt rányomod az előlapokat, és előtte próbáld ki. Csak törpefeszültségű szalagot használj (5, 12 vagy 24 V) hozzá illő tápegységgel, és soha ne vezess hálózati feszültséget nyomtatott házba. A PLA kb. 55 °C-on meglágyul; erős fényű szalaghoz, felmelegedő kirakatba vagy kültérre jobb választás a PETG vagy az ASA.

## LED-cső tartó

A {{ui:shape.tubeHolder}} ugyanazt az ablakot nyitja meg előlap nélküli felirathoz: nyitott csatorna, amelybe egy LED-csövet nyomsz, a neon flex néven árult hajlékony szilikoncsövet. A {{ui:lightLetters.form}} alatt válthatsz a kettő között, így minden szó mindkét módon elkészíthető.

Válassz egy lapos testet, egy SVG-t vagy egy szöveget. A nem zárt vonal is jó: egy kitöltés nélküli SVG vagy egy vázlat, amelyben be van kapcsolva a {{ui:sketch.strokeOn}}. A {{ui:lightLetters.way}} dönti el, hogy a csatorna a forma szélét vagy a vonalai közepét kövesse.

- **{{ui:lightLetters.tubeSize}}** és **{{ui:lightLetters.proud}}:** egy 12 mm magas cső, amely 4 mm-re áll ki, 8 mm mélyen ül a csatornában.
- **{{ui:lightLetters.bend}}** és **{{ui:lightLetters.corners}}:** a túl szűken hajlított cső megtörik, és ott sötét marad. A csatorna lekerekedik hozzá, vagy a csövet a sarokban elvágod. Ahol egyik sem segít, ott piros a kép, és az alatta lévő megjegyzés megmondja, mekkora mérettől fér el a cső.
- **{{ui:lightLetters.endRoom}}** és **{{ui:lightLetters.cutStep}}:** az ablak betűnként felsorolja a levágandó darabokat. A csőnek nincsenek ágai: ahol vonalak találkoznak, az egyik darab átmegy, a másik mellette ér véget.
- **{{ui:lightLetters.tubeClearance}}** és **{{ui:lightLetters.grip}}:** előbb egy rövid darabot nyomtass, és próbáld ki a saját csöveddel; néhány tized milliméter eltérés mindig van.

Minden darabnak saját vezeték kell. A végeken lévő lyukakon jönnek ki, és a felirat mögött kötöd össze őket. Előbb a csövet vedd meg: a leírásában benne van a mérete, a hajlítási sugara és hogy hol vágható.

## Szöveg körív mentén

A felirat ne egyenesen fusson, hanem kövesse egy érme, egy fedél vagy egy gyűrű szélét? Erre való az {{ui:prop.textCurved}} beállítás.

![A szöveg egy kört követ. Minden betű egy közös vonalon áll.](shot:curved-text)

Amint bekapcsolod, a szöveg a kör mentén fut. Minden betű ugyanazon az alapvonalon áll, olyan egyenletesen, mint normál szövegnél. Öt beállítás van:

- **{{ui:prop.textRadius}}** (5–5000 mm): Annak a körnek a sugara, amelyen a betűk alapvonala fut. A betűk a helyükön maradnak, csak a hajlításuk változik. A csúszka 500 mm-ig tart, a nagyobb értékeket írd be a mezőbe.
- **{{ui:prop.textLetterWidth}}** (25–400 %): Milyen szélesre rajzolódik minden betű, a saját szélessége százalékában. 100 alatt keskenyebbek a betűk, fölötte szélesebbek; a magasságuk marad, és az általuk elfoglalt ív velük együtt nő vagy csökken. Például magas, keskeny felirathoz egy érmén. Egyenes szövegnél ezt a {{ui:prop.textStretch}} végzi a kerettel.
- **{{ui:prop.textFullCircle}}:** Bezárja a kört: a betűk egyenletesen oszlanak el a teljes körön, így az utolsó és az első betű közötti hézag ugyanakkora, mint a többi között. Például dátumgyűrűhöz („1 2 3 … 31”), számlaphoz vagy skálához. Ha a szövegben vannak szóközök, a találkozásnál is szóköz áll. A találkozás a szöveg közepével szemben van; a szöveg elforgatásával áthelyezheted. A betűk megtartják a méretüket, csak a körhöz túl hosszú szöveg lesz kisebb. E beállítás nélkül a szöveg a kör legfeljebb 84 %-át foglalja el. {{ui:prop.textVertical}} esetén nem érhető el.
- **{{ui:prop.textInward}}:** A szöveget a kör tetejéről az aljára viszi. A betűk ilyenkor a fejükkel a középpont felé mutatnak.
- **{{ui:prop.textFlipped}}:** Csak a betűket fordítja meg, hogy a másik oldalról olvashasd őket. A szöveg a helyén marad a körön.

Amíg a szöveg ki van jelölve, egy vékony kék kör mutatja azt a kört, amelyen az alapvonal fut, közepén egy kis kereszttel. Segít a szöveget kerek tárgyon középre igazítani és megfelelő sugarat találni. Követi a sugarat, és csak szemmel látható segítség, soha nem része a modellnek.

**A keret a betűk köré illeszkedik.** Mérete és közepe a felirat mérete és közepe, így a méretek, a fogantyúk, az igazítás és a nyomtató építési terének ellenőrzése arra vonatkozik, ami kinyomtatódik. A körét bezáró szöveg ({{ui:prop.textFullCircle}}) a kör középpontját tartja meg közepeként: hengerrel vagy gyűrűvel középre igazítva koncentrikusan ül rajta. Ha egy fogantyút húz, a sugár és a betűméret együtt nő, így a felirat nem torzul. A korábban mentett tervek ívelt szövege ezzel a kerettel nyílik meg; a betűk ott maradnak, ahol voltak. Bármely más ívelt szöveg a beállításaiban lévő {{ui:inspector.textCentreOnCircle}} gombbal fut körbe egy korongot vagy gyűrűt: tegye a szöveget a testre, kattintson, és a szöveg úgy mozdul el, hogy a köre arra a testre legyen középre igazítva.

> **Tipp:** A kör tetején a betűk az alapvonalon kívül állnak; az {{ui:prop.textInward}} beállítással belül, a fejükkel a középpont felé. Hogy a felirat ráférjen egy korongra, a sugár és a betűméret összege legyen kisebb a korong sugaránál.

## Szöveg saját görbén

A felirat kör helyett egy hullámot vagy egy alkatrész körvonalát kövesse? Kapcsold be a szöveg beállításaiban: {{ui:prop.textPath}}. A szöveg először egy enyhe hullámot követ. Kattints erre: {{ui:inspector.editTextPath}}, vagy kattints duplán a szövegre, és a vonal megnyílik a vázlatnézetben, körülötte a többi testtel. Rajzold meg tetszés szerint egyenesekből, ívekből vagy görbékből, majd fejezd be a vázlatot.

![Egy saját hullámvonalat követő szöveg felülnézetben, a beállításokban bekapcsolt Saját görbén kapcsolóval.](shot:text-path)

- Egyetlen vonalnak kell lennie, nyitottnak vagy zártnak.
- A szöveg a vonal közepén áll, és balról jobbra olvasható. Zárt vonalon kívül fut az óramutató járásával megegyezően, a közepe felül van.
- **{{ui:prop.textPathUpright}}:** A betűk állva maradnak, nem dőlnek a vonallal.
- **{{ui:prop.textPathOtherSide}}:** A szöveget a vonal másik oldalára teszi; ekkor az ellenkező irányba fut.
- A vonalhoz túl hosszú szöveg kisebb betűket kap. Szűk kanyarokban a betűk összeérhetnek vagy átfedhetik egymást; tágabb kanyar vagy nagyobb {{ui:prop.textSpacing}} segít.

A vonal a helyén marad, ha a szavakat vagy a betűméretet módosítod. Csak addig látszik, amíg a szöveg ki van jelölve, és soha nem része a modellnek.

## Braille-írás

A(z) {{ui:shape.braille}} az ISO 17049 szabvány szerinti domború angol Braille-pontokká alakítja a szöveget. A(z) {{ui:braille.grade}} mezőben választhat a(z) {{ui:braille.grade1}} (alapértelmezett, betűnkénti) és a(z) {{ui:braille.grade2}} (angol UEB-rövidítések, szükség esetén töltődik be) között. Írjon egy vagy több sort a(z) {{ui:braille.text}} mezőbe; a nagybetű-, szám- és számjegyek utáni betűjelek, valamint az írásjelek automatikusan bekerülnek. Minden beállításnál közvetlenül beilleszthet 6 pontos Unicode Braille-karaktereket (`U+2800`–`U+283F`, ahol `U+2800` üres cella), önmagukban vagy normál szöveggel keverve. A 8 pontos minták (`U+2840`–`U+28FF`) és a többi nem támogatott karakter kimarad, és közvetlenül a mező alatt megjelenik. Azt a szöveget, amely már ASCII formájú Braille (BRF), ahogyan egy átíró program vagy egy Braille-betűtípus írja, a {{ui:braille.gradeAscii}} beállítással add meg: minden karakterből egy cella lesz, és semmi sem fordítódik le.

![Braille-tábla: a szöveg pontokként egy hordozólemezen, a beállításokban a szöveg, a fokozat és a hordozólemez.](shot:braille)

Az alapértelmezett méretek az ISO 17049 értékei: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} és 10,0 mm {{ui:braille.lineSpacing}}. Ha egy érték kívül esik az ISO 17049 tartományon, halk figyelmeztetés jelenik meg tiltás nélkül, a(z) {{ui:braille.resetIso}} gomb pedig mind az öt értéket visszaállítja.

Bekapcsolt {{ui:braille.plate}} mellett (alapértelmezett) a pontok egy lapos lemezen (2 mm vastagság, 3 mm margó) állnak, amelyet utolsó lépésként a modellre helyezhetsz. Kikapcsolva csak a munkasíkon álló pontokat kapod meg, amelyek a felülettel egyesíthetők.

A Braille-szabvány védelme érdekében a méretező fogantyúk sosem nyújtják meg a pontokat: bekapcsolt {{ui:braille.plate}} mellett a szélesség vagy a mélység húzása vagy beírása csak a lapot változtatja az adott tengelyen (sosem kisebbre a pontrácsnál, a pontok középen maradnak), a magasságfogantyú pedig csak a {{ui:braille.plateThickness}} értékét állítja. A {{ui:braille.text}} szerkesztése megőrzi az egyedi lapméretet, amíg a pontok elférnek, és szükség esetén nagyítja; a {{ui:braille.margin}} módosítása visszaállítja az egyenletes keretet mind a négy oldalon. Kikapcsolt {{ui:braille.plate}} mellett nem jelennek meg méretező fogantyúk. Legfeljebb 1200 pontnál a test pontos CAD-szilárdtest gömbkupolákkal, így a STEP-export és az éleszközök közvetlenül működnek rajta.

> **Tipp:** Nyomtass 0,4 mm-es fúvókával, a lemezt laposan az asztalra fektetve, pontokkal felfelé — így lesznek a legsimábbak és legjobban tapinthatók a pontok.
