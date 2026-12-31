---
title: Telepítés alkalmazásként, offline munka és saját üzemeltetés
summary: Indítsd a layerlinget úgy, mint egy normál programot, akár hálózat nélkül is, és így futtathatod a saját számítógépeden.
---

## Telepítés alkalmazásként

A layerling úgy telepíthető, mint egy normál program. Ilyenkor saját ikont és saját ablakot kap, címsor nélkül. Az első látogatás után **internet nélkül** is elindul. A terveid a számítógépeden maradnak. Érdemes telepíteni: az alkalmazás gyorsabban indul, mert nem kell minden alkalommal újra letölteni, internet nélkül is működik, és tehermentesíti a szervert. Semmit nem veszítesz, mert a layerling továbbra is jelzi, ha új verzió jelent meg. Ez a terveidet is védi: a Safari Macen, iPhone-on és iPaden törli annak a weboldalnak a mentett adatait, amelyet hét napig nem látogattak, a telepített alkalmazásét viszont nem.

Első alkalommal a layerling a háttérben elmenti az offline másolatát (kb. 100 MB). Amint kész, egy kártya jobbra lent jelzi: {{ui:offlineReady.title}}. Várd meg, mielőtt először bontod a kapcsolatot. A felület nyelvei közül az offline másolat az angolt és az itt használtakat tartalmazza; válassz ki egy másikat egyszer, amíg van kapcsolat, és az is működik offline.

A kezdőlapon megjelenik egy {{ui:installHint.install}} feliratú jelzés, ha a böngésződ képes rá. Különben:

- **Chrome és Edge:** Kattints a címsor jobb oldalán lévő telepítés ikonra, vagy válaszd a böngésző menüjében az alkalmazásként való telepítést.
- **Safari Macen:** a Fájl menü, majd a Dockhoz adás.
- **Safari iPhone-on és iPaden:** a Megosztás ikon, majd a Főképernyőhöz adás.
- **Firefox:** Windowson a 143-as verziótól kattints a címsor jobb oldalán a „Lap hozzáadása a tálcához” ikonra; privát ablakban nincs. A terveid megmaradnak. Máshol a layerling egy lapon indul el offline.

A kezdőlapon lévő jelzést az {{ui:installHint.dismiss}} gombbal zárhatod be. Ha Chrome-ban vagy Edge-ben másodszor is elindítod a telepített alkalmazást, egy újabb ablak megnyitása helyett a nyitott ablakot hozza előre.

Számítógépen egy Chrome-ban vagy Edge-ben telepített layerling a `.lyl` fájlok programjaként is regisztrál: egy tervre a fájlkezelőben duplán kattintva a layerlingben nyílik meg, a [[Ctrl]]+[[S]] pedig visszament ebbe a fájlba. Ugyanezt teszi a `.stl` és `.3mf` fájlokkal is, amelyek új tervként nyílnak meg, mint a kezdőlapon a(z) {{ui:dashboard.importGeometry}} gombbal. Ha a layerlinget tennéd alapértelmezetté hozzájuk, válaszd ki a Társítás alatt, és állítsd be, hogy a rendszer mindig ezt használja. Androidon ez nem működik, ott a böngésző nem kínál fájltársítást a telepített webalkalmazásokhoz; egy tervet a kezdőlapon a(z) {{ui:dashboard.importGeometry}} gombbal nyiss meg.

## Frissítések

Ha van újabb verzió, a layerling a kezdőlapon jelzi. A {{ui:dashboard.updateBannerLink}} linken elolvashatod, mi változott. A verziószám jobbra lent található. A layerling.com oldalon az oldal újratöltése után az új verzió van előtted. A saját gépeden futó példány ehelyett a(z) {{ui:dashboard.updateBannerLocalLink}} linket mutatja: zárd be a „layerling server” ablakot, és indítsd el újra a layerlinget a „Start layerling” parancsikonnal, és magától letölti a frissítést.

A layerling.com-on és más webszervereken egy nyitott oldal magától észreveszi a frissítést. Időnként megkérdezi a szervert a verziójáról, amikor visszatérsz a lapra, és azonnal, ha egy szükséges programfájlja eltűnt. Ha közben valami új települt, jobbra lent egy kártya jelzi ezt, és felsorolja, mi az új. A {{ui:newVersion.reload}} előbb a böngészőbe írja a nyitott tervedet, majd újratölti az oldalt; a terv úgy jön vissza, ahogy hagytad. A {{ui:newVersion.later}} 15 percre visszatartja a kártyát. Töltsd újra hamar: egy a régi verzión maradó oldal betöltheti az új verzió olyan részeit, amelyek nem illenek hozzá. Ugyanez a kártya akkor is megjelenik, ha ez már megtörtént: a CAD-feldolgozók, amelyek csak akkor töltődnek be, amikor először szükség van rájuk, megmondják, melyik buildből származnak, és ha az nem az oldal sajátja – egy frissítés után, vagy egy régebbi verzió tárolt másolatánál –, a kártya újratöltést kér, mielőtt a kettő félreértené egymást.

Ha a layerling több lapon is nyitva van, figyelnek egymásra: ha egy másik lapon már újabb verzió fut, a régi lap alján egy megjegyzés kéri, hogy töltsd újra. Ha pedig ugyanaz a terv két lapon van nyitva, mindkettő figyelmeztet, mert automatikusan mentenek, és felülírnák egymást. Ha a layerlinget egy újabb lapon is megnyitod, miközben az egyik már nyitva van, az új lap azt javasolja, hogy a régiben folytasd, és felajánlja, hogy bezárja magát. Ha szándékosan szeretnél két lapot, mondjuk két tervhez egymás mellett, kattints ott az {{ui:tabs.keepHere}} gombra. Ez az útmutató is saját lapon nyílik meg: amíg mellette nyitva van a layerling, a jobb felső gombja „Vissza a szerkesztőhöz” feliratú, és a szerkesztő ismételt megnyitása helyett bezárja az útmutatót.

## Nyelv és megjelenés

A nyelvet a jobb felső sarokban lévő nyelvlistában választod ki. A mellette lévő színséma a {{ui:theme.short.system}} (az operációs rendszert követi), a {{ui:theme.short.light}}, {{ui:theme.short.silver}}, a {{ui:theme.short.dark}} és a {{ui:theme.short.graphite}}, egy semleges sötétszürke lehetőséget kínálja.

Ha csak néhányra van szükséged, a lista végén a {{ui:common.languageChoose}} csak a bejelölteket tartja meg; a {{ui:common.languageShowAll}} mindet visszahozza.

## Saját üzemeltetés

A layerling szabad szoftver (AGPL-3.0), és futtatható a saját számítógépeden vagy szervereden, például egy műhelyben, egy klubban vagy egy iskolában. Erre több mód van, ezeket a [GitHubon lévő README](https://github.com/henmedia/layerling/blob/main/README.md#getting-started) írja le:

- **Gyorsindítás Windowson:** Egyetlen PowerShell-sor mindent telepít, és parancsikont tesz az asztalra. Ha a layerling már fut, egy újabb dupla kattintás nem indít második szervert, csak megnyitja az oldalt.
- **Docker:** NAS-eszközökhöz és otthoni szerverekhez, anélkül, hogy telepíteni kellene a Node.js-t. Minden kiadás kész image-ként érkezik `henmedia/layerling` néven a Docker Hubon (és `ghcr.io/henmedia/layerling` néven is) amd64-hez és arm64-hez; a `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` elindítja, NAS-on pedig a konténerkezelő regisztrijében keresed meg. A `layerling-thumbnails` kötet egy frissítésen át is megőrzi a kezdőlap előnézeti képeit; nélküle a konténer minden újbóli létrehozásakor hiányoznak, amíg meg nem nyitod a tervet.
- **Statikus export:** Az eredmény egyszerű fájlok, amelyeket bármely webszerver kiszolgálhat. Egy cím gyökerébe valók (`https://layerling.example.com/` vagy `http://192.168.0.5:8080/`), nem egy almappába, és nem lemezről megnyitva; a lépések a README-ben vannak. Egy írható `store` mappával az `index.html` mellett és PHP-val a szerveren a tervek közös tárolója is lesz belőle.

Az MI-asszisztenseknek szóló MCP-híd csak a fejlesztői szerverben létezik, vagy egy saját magad által üzemeltetett példányban, amely bekapcsolja, lásd az [Építés MI-vel](chapter:ai-with-mcp) fejezetet.

## A layerling használata iskolákban és tanórákon

A layerlinghez nincs szükség fiókra és regisztrációra, így az osztály azonnal elkezdheti a munkát a böngészőben vagy a telepített offline alkalmazásban. Beépített osztálykódok, tanulói bejelentkezések vagy tananyag-teljesítési listák szándékosan nem részei a layerlingnek, a beállításai és a szerveropciói azonban lefedik a szokásos tantermi felállásokat:

- **Ismerős kezelés és áttekinthető eszköztár:** A(z) {{ui:workspace.classicLook}} beállítja a Tinkercadből ismert fehér munkasíkot, milliméterrácsozást, élvonalakat és felső megvilágítást, a(z) {{ui:workspace.selectBeforeMoving}} pedig megakadályozza a véletlen elhúzást. Fiatalabb osztályoknál a(z) {{ui:workspace.simpleMode}} (`?mode=simple` végű hivatkozás, vagy szerveren a `LAYERLING_SIMPLE_MODE=always`) a szalagot és az alakzattárat az alapvető eszközökre szűkíti, megnöveli a gombokat, és eltávolítja a külső hivatkozásokat a kezdőlapról. Saját üzemeltetésű szerveren a `LAYERLING_EDITOR_PROFILE` osztályonként személyre szabhatja az egyes szalageszközöket és alapértelmezéseket.
- **Kiinduló tervek és órai feladatleírások:** Egy `.lyl` fájl nemcsak a 3D testeket és az előzményeiket hordozza, hanem a munkasíkra vagy az alkatrészekre tűzött [jegyzeteket](chapter:measuring-and-notes) és a [{{ui:editor.attachments}}](chapter:files-and-saving) elemeit is (munkalapok `.md`, `.txt`, kép vagy PDF formátumban). Kioszthatsz egy félkész kiinduló `.lyl` fájlt megnyitásra, vagy beteheted egy közös szervermappába, ahol a diákok a(z) {{ui:dashboard.openCopy}} lehetőséget választják, így mindenki a saját másolatában dolgozik anélkül, hogy módosítaná a sablont.
- **Központi tárolás iskolai hálózaton vagy szerveren:** Közös géptermi számítógépeken, ahol a böngésző tárhelye visszaáll vagy a diákok helyet cserélnek, futtasd a layerlinget a `LAYERLING_SHARED_PROJECTS_DIR` és a `LAYERLING_NEW_DESIGNS_ON_SERVER=always` beállítással (lásd: [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)), így a(z) {{ui:dashboard.newOnServer}} bekapcsolva és zárolva marad, és minden terv `.lyl` fájlként a szerverre mentődik.
- **Külön mappák tanulónként és tanári betekintés:** Megbízható tantermi helyi hálózaton a közös szervermappán belüli osztályonkénti vagy tanulónkénti almappák lehetővé teszik, hogy a tanár közvetlenül a kezdőlapról megnyisson bármelyik tervet, ha valakinek segítségre van szüksége. Ahol a diákoknak be kell jelentkezniük, és csak a saját fájljaikat láthatják, helyezz hitelesítő fordított proxyt (HTTP Basic Auth vagy iskolai SSO, például Authelia, oauth2-proxy vagy Cloudflare Access) a layerling elé, és állítsd be a `LAYERLING_USER_HEADER` változót: minden diák külön `.users/<user>/` mappát kap, miközben a tanár a szerver könyvtárából bármelyik `.users/<user>/*.lyl` fájlt megtekintheti, másolhat bele fájlokat, vagy megnyithatja.
- **Tanári hozzáférés:** A `LAYERLING_TEACHERS` beállításba írd be a tanárok bejelentkezési nevét vesszővel elválasztva (például `LAYERLING_TEACHERS=tanar@iskola.hu`). A szerver lapjukon ekkor megjelenik egy {{ui:shared.studentsFolder}} mappa az összes tanuló mappájával, csak olvasásra: egy tanulói terv megnyitása másolatot készít a tanár saját mappájába, a tanuló fájlja pedig változatlan marad.
- **Kész osztálykezelő eszköz:** a [classling](https://github.com/ProggroP/classling) önálló projekt (AGPL-3.0), nem része a layerlingnek, és mi nem teszteltük. A tanárok kóddal hoznak létre osztályokat, a diákok az osztálykóddal és egy becenévvel jelentkeznek be e-mail nélkül, a tanárok kiindulási terveket osztanak ki, és látják mindenki munkáját. Hagyományos PHP-tárhelyen fut a módosítatlan layerling-export előtt, és a `LAYERLING_USER_HEADER` és `LAYERLING_TEACHERS` változókat használja.

## Segítség és visszajelzés

- A szerkesztőben a {{ui:editor.group.help}} területen található a {{ui:editor.guide}} a legfontosabb mozdulatokkal és a [billentyűparancsok](chapter:shortcuts) áttekintése. A rövid útmutató minden részében van egy kérdőjel, amely az itteni megfelelő fejezethez visz. A rövid útmutató tetején a(z) {{ui:guide.fullGuide}} megnyitja ezt az útmutatót; a parancskereső ([[Ctrl]]+[[K]]) is megtalálja.

![A rövid útmutató a szerkesztőben. Felül mások videói vannak felsorolva, és minden résznek van egy kérdőjele.](shot:quick-guide)

- A kérdéseket, kívánságokat és hibajelentéseket szívesen fogadják a [fórumban](https://forum.drucktipps3d.de/forum/board/127-layerling/) (német nyelvű) és a [GitHubon](https://github.com/henmedia/layerling/discussions).
- Hogy melyik verzióban mi változott, az a kiadási megjegyzésekben olvasható, ezeket a kezdőlap és a szerkesztő alján találod.
