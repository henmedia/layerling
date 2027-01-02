---
title: Gyakori kérdések
summary: Rövid válaszok a leggyakoribb kérdésekre a mentésről, a nagy modellekről, a lekerekítésekről, az MI-ről és a nyomtatásról, mindegyik a részletes magyarázathoz vezető úttal.
contents: questions
---

Minden válasz rövid, és a végén megadja, hol magyarázza el részletesen ez az útmutató. A fent lévő keresőmező egy kérdést bármelyik benne lévő szó alapján megtalál.

## Mentés és biztonsági másolatok

### Hol tárolódnak a terveim, és van felhő?

A saját számítógépeden lévő böngészőben. Nincs fiók és nincs felhő, semmi sem töltődik fel, és minden változtatás magától mentődik. Aki a layerlinget saját szerveren futtatja, ott egy közös mappában is tarthat terveket.

Bővebben: [Hol vannak a terveid](chapter:files-and-saving#hol-vannak-a-terveid)

### Eltűntek a terveim. Mi történt?

A tervek egy számítógép egyetlen böngészőjében vannak. Eltűnnek, ha a böngészőben törölték az oldal adatait, és másik böngészőben vagy másik számítógépen nem jelennek meg. A Chrome ezt minden alkalommal megteszi, amikor az összes ablaka bezárul, a telepített alkalmazásban is, ha be van állítva, hogy bezáráskor törölje a webhelyadatokat; ezt a `chrome://settings/content/siteData` oldalon kapcsolhatod ki. Ilyenkor a téma és a többi beállítás is visszaáll az alapértékre. A Safari Macen, iPhone-on és iPaden hét látogatás nélküli nap után törli egy oldal adatait, kivéve, ha a layerling alkalmazásként van telepítve. Ha van biztonsági mentésed, a kezdőlapon a {{ui:dashboard.restoreBackup}} visszahozza a terveket a mappáikkal és képeikkel együtt. Ha egy terv kártyája még megvan, de a tartalma eltűnt, a layerling nem nyitja meg üresen, így semmi sem mentődik rá; hozza vissza a(z) {{ui:dashboard.restoreBackup}} vagy a(z) {{ui:backups.title}} segítségével. Ha tervek elvesztették a tartalmukat, a(z) {{ui:dashboard.backupAll}} mentés előtt felsorolja őket, a biztonsági mentések mappája pedig változatlan marad, hogy egy régebbi mentés, amely még tartalmazza őket, ne íródjon felül.

Bővebben: [A terveid, a te biztonsági mentésed](chapter:files-and-saving#a-terveid-a-te-biztonsagi-mentesed)

### Hogyan menthetek el mindent, akár magától egy mappába is?

A kezdőlapon a {{ui:dashboard.backupAll}} az összes tervet egyetlen ZIP-fájlba csomagolja. Emellett a layerling magától megőrzi minden terv korábbi változatait, és Chrome-ban és Edge-ben mindegyiket .lyl-fájlként egy általad választott mappába is tudja írni. A böngészőben tárolt változatok a böngésző adataival együtt eltűnnek, ezért nem helyettesítik sem a ZIP-et, sem a mappát.

Bővebben: [Korábbi változatok](chapter:files-and-saving#korabbi-valtozatok)

### Miért mondja a böngésző, hogy a mentési mappám rendszerfájlokat tartalmaz?

Az üzenet a böngészőtől jön, nem a layerlingtől, és nem jelenti azt, hogy bármi baj lenne a fájljaiddal. A Chrome és az Edge magát a Letöltések, Dokumentumok és Asztal mappát egyetlen weboldalnak sem nyitja meg, bármi is legyen bennük. Hozz létre bennük egy mappát, például „layerling backups” néven a Letöltések mappában, és azt válaszd ki a {{ui:backups.folder}} alatt. Egy másik meghajtón lévő vagy felhővel szinkronizált mappa még biztonságosabb, mert egy meghajtó hibáját is túléli.

Bővebben: [Korábbi változatok](chapter:files-and-saving#korabbi-valtozatok)

### Hogyan menthetek mappába iPhone-on vagy iPaden?

iPhone-on és iPaden a(z) {{ui:dashboard.backupAll}} a ZIP-fájlt a megosztás menünek adja át. Ott válaszd a „Mentés a Fájlokba” lehetőséget és egy mappát, például az iPaden vagy az iCloud Drive-on. Ha a csomagolás tovább tart, a menüt csak az üzenetben a(z) {{ui:status.backupShareNow}} gombra koppintás nyitja meg, mert a Safari ehhez friss koppintást kér. Ha mentés nélkül bezárod a menüt, az üzenet felajánlja: {{ui:status.saveAsDownload}}. Letöltésként a Safari megkérdezi, letöltse-e a fájlt „a layerling.com-on”; ez azt jelenti: a layerling.com-ról.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#backing-up-and-passing-on)

### A Dropbox fájljai hiányoznak a layerlingben iPaden. Mit tegyek?

A layerling csak azt látja, amit a Fájlok app mutat, mert az iPad fájlablaka a rendszeré. Ha ott hiányoznak mappák vagy fájlok, bár a Dropbox app mutatja őket, nyisd meg a Dropboxot az iPaden, menj az Account → Settings → Files menübe, és válaszd a „Convert all to classic integration” lehetőséget. Ezután nyisd meg a Fájlok appot, és nézd meg újra a Dropboxot.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#backing-up-and-passing-on)

### Mely biztonsági ZIP-fájlokat kell megtartanom?

A(z) {{ui:dashboard.backupAll}} minden ZIP-je az adott pillanatban tartalmazza a böngésző összes tervét, a mappáikkal és a saját alakzataiddal együtt, így a legújabb egymagában mindent visszahoz. A régebbi ZIP-ekre csak egy azóta törölt tervhez vagy egy terv korábbi állapotához van szükség. Bőven elég az utolsó néhányat és havonta egyet megtartani.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#backing-up-and-passing-on)

### Hogyan vihetek át egy tervet másik számítógépre vagy böngészőbe?

Mentsd az exportablakban .lyl-fájlként, és nyisd meg ezt a fájlt a másik számítógépen a kezdőlapról. Ha az összes tervet egyszerre akarod átvinni, itt használd a {{ui:dashboard.backupAll}}, ott pedig a {{ui:dashboard.restoreBackup}} gombot; a már meglévő tervek nem kerülnek be még egyszer. Ha a mentésben egy már meglévő terv újabb változata van, rákérdez: {{ui:backupDiffers.replace}} vagy {{ui:backupDiffers.copy}}. Így két számítógép egyező marad: az egyiken {{ui:dashboard.backupAll}}, a másikon {{ui:dashboard.restoreBackup}}.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas)

### Mi történik, ha törlöm a böngésző adatait?

Az abban a böngészőben tárolt tervek törlődnek, és azok a korábbi változatok is, amelyeket a layerling ott őrzött. A {{ui:dashboard.backupAll}} által készített ZIP, a .lyl-fájljaid és a lemezeden lévő mentési mappa érintetlen marad. Először ments, aztán törölj.

Bővebben: [A terveid, a te biztonsági mentésed](chapter:files-and-saving#a-terveid-a-te-biztonsagi-mentesed)

### A beállításaim nem maradnak meg az új terveknél. Mit tegyek?

A beállítások ablakában tett változtatások a nyitott tervre vonatkoznak. Hogy minden új terv és minden megnyitott STL- vagy 3MF-fájl ezekkel induljon, nyomd meg a beállítások ablakának alján a {{ui:workspace.makeDefault}} gombot; ezután a gomb ezt mutatja: {{ui:workspace.defaultSaved}}. Egy forma tulajdonságainál a {{ui:inspector.saveDefaults}} csak az adott formafajta méretét, beállításait és színét jegyzi meg. Egy .lyl-fájl a saját beállításait hozza; a {{ui:workspace.useMyDefault}} az ilyen tervnek a tiédet adja. A layerling.com-on az alapértelmezés a böngésző tárhelyén van, ezért a böngészőadatok törlése, bezáráskor is, eltünteti.

Bővebben: [A beállítások ablaka](chapter:view-and-workplane#a-beallitasok-ablaka)

### Hogyan használhatom újra az alkatrészeket más tervekben?

Amit sok tervbe be szeretnél tenni, azt mentsd a {{ui:myShapes.title}} közé: jelöld ki, nyisd meg az alakzattárat, és kattints erre: {{ui:myShapes.saveSelection}}. Ezután bármelyik tervbe egy kattintással vagy húzással beteheted. Ha a kijelölt részekből inkább külön terv legyen, amelyből valami újat kezdesz, használd ezt: {{ui:newFromSelection.command}} (vagy [[Shift]]/[[Ctrl]]+kattintást a plusz gombon); a megnyitott tervet hagyhatod változatlanul, eltávolíthatod belőle a másolt részeket, vagy azonnal megnyithatod az új tervet.

Bővebben: [Saját alakzatok](chapter:shapes#sajat-alakzatok), [Új terv a kijelölésből](chapter:shapes#uj-terv-a-kijeloelesbol)

### Hogyan térhetek vissza egy korábbi állapothoz?

A visszavonás lépésről lépésre halad visszafelé. Az előzménynézet egy csúszkával minden lépést megmutat anélkül, hogy a tervet módosítaná, és bármelyikből új tervet tud készíteni. Ha a ma reggeli vagy a múlt heti állapot kell, a korábbi változatok listája egy régi változatot új tervként nyit meg, a jelenlegit pedig úgy hagyja, ahogy van.

Bővebben: [Visszatekintés: az előzménynézet](chapter:select-and-arrange#visszatekintes-az-elozmenynezet) és [Korábbi változatok](chapter:files-and-saving#korabbi-valtozatok)

### Kerülhet az STL és a 3MF egyenesen a projektmappámba? És hogyan kapok megint letöltést?

Chrome-ban és Edge-ben egy terv első exportja megkérdezi, hova mentsen, a későbbi exportok pedig kérdés nélkül ugyanabba a fájlba írnak. Maga a terv (LYL) ugyanígy működik, és a [[Ctrl]]+[[S]] újra a fájljába ment. A Firefox és a Safari mindig letölt; a böngésző beállításaiban viszont megadhatod, hogy minden fájlnál kérdezze meg a mentés helyét. Ha minden alkalommal letöltést szeretnél, kapcsold be a beállításokban STL-hez és 3MF-hez ezt: {{ui:workspace.stlAsDownload}}, a tervhez pedig ezt: {{ui:workspace.lylAsDownload}}.

Bővebben: [Exportálás](chapter:files-and-saving#exportalas) és [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas)

### Bezárult a mentési ablak, de nincs fájl. Miért?

Azt az ablakot, amelyet a böngésző nem tudott használni, ugyanúgy jelzi, mint azt, amelyet te vetettél el, és a víruskereső által letiltott fájlt sem lehet kiírni. A fent megjelenő üzenet ekkor felajánlja ezt: {{ui:status.saveAsDownload}}, amely a fájlt a letöltéseid közé teszi. Ha az ablakot teljesen ki akarod hagyni, kapcsold be a beállításokban ezeket: {{ui:workspace.lylAsDownload}} és {{ui:workspace.stlAsDownload}}.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas)

## Telepítés és frissítések

### Van letölthető alkalmazás?

A layerling a böngészőből telepíthető: ekkor saját ikonja és ablaka van, és hálózat nélkül is elindul. Letölthető telepítőprogram nincs, és nem is lesz sem Windowshoz, macOS-hez, iOS-hez, iPadOS-hez, Linuxhoz, sem más rendszerhez: a böngészős változat már szinte minden platformon fut, minden rendszerhez minden frissítésnél újra kellene építeni egy változatot, ez pénzbe kerül, az Apple-eszközökre szánt alkalmazások pedig csak Apple-eszközön építhetők. Az ilyen változatok sem teljesítményben, sem biztonságban, sem másban nem hoznának előnyt, inkább az ellenkezőjét: többletterhet hoznának magukkal, mert mindegyiknek saját webszervert kellene mellékelnie. Az eredeti csak a layerling.com-on található. **Ne tölts le és ne futtass „layerling” telepítőt semmilyen rendszerhez semmilyen más oldalról:** nem a layerlingtől származik, és kártevőt tartalmazhat. A biztonság kedvéért a layerlinget mindig csak a layerling.com-ról szerezd be. Saját példány futtatásához Windowshoz és Machez is van gyors indítás, valamint Docker-image.

Bővebben: [Telepítés alkalmazásként](chapter:offline-and-install#telepites-alkalmazaskent) és [Saját üzemeltetés](chapter:offline-and-install#sajat-uezemeltetes)

### Működik a layerling internet nélkül?

Igen, az első látogatás után hálózat nélkül is elindul, legjobb alkalmazásként telepítve – amint az offline másolat a háttérben eltárolódott, a CAD-mag is a gépeden marad. Csak a japán és kínai karakterkészletek, valamint az útmutató képei töltődnek le szükség esetén. A felület nyelvei közül az offline másolat az angolt és az itt használtakat tartalmazza; válassz ki egy másikat egyszer, amíg van kapcsolat, és az is működik offline.

Bővebben: [Telepítés alkalmazásként](chapter:offline-and-install#telepites-alkalmazaskent)

### Hogyan kapok frissítést?

Magától. A nyitott oldal észreveszi az új változatot, és megjelenít egy kártyát az újdonságokkal; a {{ui:newVersion.reload}} először elmenti a nyitott tervet, majd betölti az új változatot. Az újabb változatot a kezdőlap is jelzi.

Bővebben: [Frissítések](chapter:offline-and-install#frissitesek)

### Hogyan futtathatom a layerlinget saját gépen vagy szerveren?

Elérhető egysoros gyorsindítás Windowsra és Macre, kész Docker-kép (`henmedia/layerling` a Docker Hubon és `ghcr.io/henmedia/layerling` amd64 és arm64 rendszerekre), valamint statikus export bármely webszerverhez. A statikus exportot a cím gyökeréből kell kiszolgálni (nem almappából és nem közvetlenül lemezről megnyitva); írható `store` mappával és PHP-vel megosztott projekttárhelyet is ad. Dockerben vagy Node alatt a `LAYERLING_SHARED_PROJECTS_DIR` kapcsolja be a közös szervertárhelyet, a helyi példány pedig az AI-eszközök MCP-hídját is biztosítja.

Bővebben: [Saját üzemeltetés](chapter:offline-and-install#sajat-uezemeltetes)

### A saját példányom „JavaScript heap out of memory” hibával leáll. Mit tegyek?

A számítógépeden futó kis szerver kifogyott a memóriából, miközben előkészítette a layerlinget. Ez nagyjából 8 GB memóriájú gépeken fordult elő; az újabb verzióknak sokkal kevesebb kell. Zárd be a „layerling server” ablakot, és indítsd a layerlinget a „Start layerling” parancsikonnal: először letölti a frissítést. Ha ZIP-fájlként töltötted le a layerlinget, töltsd le az aktuálisat. Amíg a példányod újra el nem indul, használhatod a layerling.com oldalt, amelyhez nem kell szerver a gépeden. A saját példányod tervei ott nem jelennek meg, mert a böngésző címenként külön tárolja őket; nem vesztek el.

Bővebben: [Saját üzemeltetés](chapter:offline-and-install#sajat-uezemeltetes)

### Mely böngészők és táblagépek működnek?

A Chrome, az Edge, a Firefox és a Safari számítógépen, táblagépen vagy telefonon; a 3D nézethez WebGL kell. Néhány dolgot csak a Chrome és az Edge tud: a saját fájljaidba és mappáidba írást, a mentési mappát és a .lyl-fájlok dupla kattintással való megnyitását. Táblagépen az ujj azt teszi, amit a bal egérgomb. A Brave is tud írni a saját fájljaidba és a biztonsági mentés mappájába, ha megnyitod a `brave://flags` oldalt, a **File System Access API** beállítást Enabled értékre állítod, és újraindítod a Brave-et; ott alapból ki van kapcsolva. Tableten a hosszú nyomás nyitja meg a jobb klikk menüt és a {{ui:contextMenu.selectMultiple}} módot, két ujjal nagyíthatsz és mozgathatsz, a nézetsáv {{ui:camera.touchRotate}} és érintőfogantyú-gombja pedig megelőzi a véletlen elmozdítást; az Apple Pencil vagy S Pen pontosabb az ujjnál. iPaden vagy iPhone-on telepítsd a layerlinget a Megosztás → „Főképernyőhöz adás” paranccsal, hogy a Safari hétnapos szabálya ne törölje a terveidet.

Bővebben: [Ujjak és érintőtoll](chapter:tablet-and-touch#fingers-and-a-stylus)

### Miért áll két oszlopban a nézetsávom?

Mert a 3D nézet nem elég magas egy oszlophoz; két oszlopban egyik gomb sem csúszik az alsó szél alá. A nagyobb kezelőelemek ({{ui:workspace.toolbarSize}}) több magasságot kérnek: egy oszlopban a sáv nagyjából 1030 px magas böngészőablakot kíván közepes elemekkel és nagyjából 1430 px-et nagyokkal. Ha a(z) {{ui:workspace.measureBar}} be van kapcsolva, a sáv három gombbal rövidebb, és már nagyjából 920 px-től (közepes) vagy 1270 px-től (nagy) egy oszlopban marad.

Bővebben: [A nézetsáv](chapter:view-and-workplane#the-view-bar)

### A 3D egeremet nem ismeri fel, vagy fordítva forgat. Mit tehetek?

Chrome-ban vagy Edge-ben nyisd meg a beállításokat, a(z) {{ui:workspace.controls}} alatt kattints a(z) {{ui:workspace.spaceMouseConnect}} gombra, és válaszd ki az eszközt; ezt csak egyszer kell megtenned. Egyes 3D-egereket a böngésző játékvezérlőként is megtalál: ilyenkor a layerling használatba veszi az egeret, amint megmozdítod a kupakot, kattintás nélkül. A fordítva működő irányt a gomb alatt jelöld be; a két mód külön jegyzi meg a bejelöléseket. Az egér további gombjait a program nem használja. Firefoxban és Safariban, vagy a 3Dconnexion illesztőprogramjával, a 3DxWare-rel inkább ezt jelöld be: {{ui:workspace.spaceMouse3dx}}. Ekkor a 3DxWare mozgatja a nézetet minden böngészőben, az egér gombjai pedig layerling-parancsokat futtathatnak, amelyeket a 3DxWare beállításaiban adhatsz meg. A nézet mindig vízszintes marad, ezért a kupak balra vagy jobbra billentése nem mozgatja.

Bővebben: [Mozgás a jelenetben](chapter:view-and-workplane#moving-around)

### A nézet mozgatásakor bezárul a tervem, és megjelenik a kezdőlap. Miért?

Egy billenthető görgős egér „Vissza” parancsot küldhet a böngészőnek, ha a görgőt kissé ferdén nyomod le. Amíg a középső gombot nyomva tartod, a layerling figyelmen kívül hagyja a Vissza parancsot. Ha egy billentés vagy oldalsó gomb mégis kidob, nyisd meg a beállításokat, és a(z) {{ui:workspace.controls}} alatt kapcsold ki: {{ui:workspace.browserBackLeaves}}.

Bővebben: [Mozgás a jelenetben](chapter:view-and-workplane#moving-around)

### A nézetkocka Felül lapjára kattintva az egész tervem megfordul. Miért?

A Felül mindig úgy fordítja a nézetet, hogy a tálca eleje legyen alul. Ha előtte hátulról vagy oldalról néztél, a terv ehhez körbefordul. Ha azt szeretnéd, hogy a nézet úgy maradjon elfordítva, ahogy áll, nyisd meg a beállításokat, és a(z) {{ui:workspace.appearance}} alatt kapcsold be: {{ui:workspace.viewCubeKeepsTurn}}. Ekkor a Felül és az Alul, valamint az [[5]] és [[6]] billentyű egyenesen lefelé vagy felfelé néz, és megtartja az elfordítást a legközelebbi negyed fordulatra kerekítve.

Bővebben: [Megjelenés: a nézet](chapter:view-and-workplane#appearance-the-view)

### A nézetkocka oldalára kattintva rögzül a nézet. Hogyan forgathatom szabadon?

Ha a {{ui:workspace.viewCubeLocksSideView}} be van kapcsolva (alapból nincs), a nézetkocka egy oldalára kattintva vagy az [[1]]–[[6]] billentyűkkel a nézet laposan rögzítve marad azon az oldalon, amíg az [[Esc]] gombbal, a kockán lévő lakattal vagy ugyanazzal az oldallal fel nem oldod. Ha inkább rögtön szabadon forgatnád a nézetet, nyisd meg a beállításokat, és a {{ui:workspace.appearance}} alatt kapcsold ki a {{ui:workspace.viewCubeLocksSideView}} opciót. A böngésző minden tervére érvényes.

Bővebben: [Megjelenés: a nézet](chapter:view-and-workplane#appearance-the-view)

### Miért villódzik két egy síkban lévő felület, vagy hogyan látom, hogy két felület egy síkban van?

Nyisd meg a beállításokat, és keresd meg a {{ui:workspace.appearance}} alatt a {{ui:workspace.flushFaces}} lehetőséget. Alapértelmezetten {{ui:workspace.flushFacesHatch}} álláson van, amely megakadályozza az egy síkban lévő felületek villódzását, és nyugodt átlós sraffozással jelöli a kijelölt testek átfedő sík felületeit a többi látható testhez képest (a 20 000 háromszög feletti nagyon finom hálók kimaradnak). Válaszd a {{ui:workspace.flushFacesCalm}} módot, ha jelölések nélküli nyugodt nézetet szeretnél, vagy a {{ui:workspace.flushFacesFlicker}} módot a korábbi villódzás visszakapcsolásához (amely videókártyától és böngészőtől függően eltérő).

Bővebben: [Megjelenés: tengelynyilak és élvonalak](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### A méretek vagy a fogantyúk eltakarják a kis alkatrészemet. Hogyan rejthetem el őket?

A [[Q]] elrejti a méreteket, a [[Shift+Q]] a kijelölés körüli fogantyúkat; ugyanaz a billentyű visszahozza őket. A nyílbillentyűk és a húzás közben is működnek, a [[V]] nyomva tartása pedig egy pillanatra mindent megmutat. Ha többet rejtenél el, például a rácsot vagy a segédvonalakat, használd a nézetsávon a(z) {{ui:detail.title}} menüt.

Bővebben: [Részletesség](chapter:view-and-workplane#reszletesseg)

### Hogyan mozgathatok egy alakzatot a nyílbillentyűkkel függőlegesen fel vagy le?

Jelöld ki az alakzatot, és nyomd meg a [[Ctrl]]+[[↑]] vagy a [[Ctrl]]+[[↓]] billentyűkombinációt (Macen [[Cmd]]), hogy a nézettől függetlenül megemeld vagy lesüllyeszd. Az alaplapon ez egyenesen felfelé és lefelé mozog; egy általad elhelyezett munkasíkon arra a munkasíkra merőlegesen halad. [[Ctrl]] nélkül a nyílbillentyűk a munkasíkon mozgatják az alakzatot és követik a nézetet: a [[↑]] mindig tőled elfelé mozgat. Felülnézetből (bal felső nézetkocka, „Felül”) pontosan illeszkednek a képernyő irányaihoz.

Bővebben: [Mozgatás billentyűzettel](chapter:shapes#mozgatas-billentyuzettel)

### Áthelyezhetem az eszközpaneleket vagy a menüket egy második monitorra?

Nem. Mivel a layerling böngészőben fut, nem pedig natív asztali alkalmazásként, a böngészők nem engedik a panelek kihúzását a böngészőablakon kívülre egy másik képernyőre, és a visszaélések miatt korlátozzák a felugró és külön ablakokat – ráadásul minden böngésző másképp kezeli ezeket. Az interaktív menük külön böngészőablakba helyezése megakadályozná az alakzatok munkasíkra húzását is, elvenné a billentyűzetfókuszt a gyorsbillentyűktől, és böngészőfüggő hibákat okozna. Két monitorhoz használd a nézetsávon a {{ui:camera.secondView}} gombot, amely a terv második 3D-s nézetét nyitja meg saját ablakban; a főablakon belül az eszközpanelek szabadon mozgathatók vagy összecsukhatók, hogy hely maradjon a munkasíknak.

Bővebben: [Második nézet saját ablakban](chapter:view-and-workplane#masodik-nezet-sajat-ablakban)

## MI

### Hogyan állíthatok be egy MI-t a legegyszerűbben?

Adj egy olyan MI-nek, amely a számítógépeden tud dolgozni, a `https://github.com/henmedia/layerling` címet, és kérd meg, hogy állítsa be neked a layerlinget az MCP-szerverével együtt. Ehhez egy program kell, például a Claude alkalmazás Code lapja, a Claude Code, a Codex, az Antigravity vagy a Grok Build. Windowshoz és Machez az útmutató a lépéseket egyenként is leírja.

Bővebben: [Lépésről lépésre kezdőknek](chapter:ai-with-mcp#lepesrol-lepesre-kezdoknek)

### Miért nem éri el az MI a layerling.com-ot?

Az MI és a szerkesztő közötti híd csak a layerling olyan példányában létezik, amely a saját számítógépeden fut. A layerling.com-on mindig ki van kapcsolva, egy böngészőbeli chat pedig semmit sem tud telepíteni. Az MI-nek ezért helyben elindított layerlingre és MCP-t ismerő programra van szüksége.

Bővebben: [Beállítás](chapter:ai-with-mcp#beallitas)

### A telepített alkalmazás helyi példány?

Nem, ha a layerling.com-ról telepítetted: továbbra is a layerling.com fut a saját ablakában, még ha internet nélkül is elindul. Helyi példány esetén a számítógépeden fut egy kis szerver, és az MI ezen keresztül, MCP-vel beszél a szerkesztővel; a webalkalmazásnak nincs ilyen szervere. A gyorsindítás után a saját példányod itt fut: `http://127.0.0.1:3000/`.

Bővebben: [Beállítás](chapter:ai-with-mcp#beallitas)

### Melyik MI működik, és mennyibe kerül?

Bármely program, amely ismeri az MCP-t; az útmutató a Claude-ot, a Codexet, az Antigravityt és a Grok Buildet írja le. Egy weboldalon vagy telefonos alkalmazásban futó csevegő nem éri el a layerlinget, mert semmit sem tud elindítani a számítógépeden. Maga a layerling semmibe sem kerül. Az MI árát a szolgáltatója határozza meg: a Claude alkalmazás Code lapja például a fizetős Claude-csomagok része.

Bővebben: [Beállítás](chapter:ai-with-mcp#beallitas)

### A Gemini CLI már nem működik – most mi legyen?

2026 júniusa óta a Google nem engedi a Gemini CLI használatát személyes fiókokkal. Használd helyette a Google Antigravityt, az alkalmazást vagy a parancssori `agy` eszközt: magától megtalálja a layerling skilljét a projektmappában, az MCP-szervert pedig a globális beállításaiba kell beírni.

Bővebben: [Antigravity](chapter:ai-with-mcp#antigravity)

### Hogyan frissül a saját példányom?

Ha a „Start layerling” parancsikonnal indítod, minden indításkor letölti a legújabb verziót, az MCP-szerverrel együtt. Ha másképp indult, például az MI indította `npm run dev` paranccsal, akkor úgy marad, ahogy van: ezután a parancsikonnal indítsd, vagy kérd meg az MI-t, hogy frissítse a layerlinget (`git pull` és `npm install`), és indítsa újra. Utána az MI-klienst is indítsd újra, hogy lássa az új eszközöket. Amíg a layerling még fut, a parancsikon csak újra megnyitja: előbb zárd be a „layerling server” ablakot. A parancsikon által megnyitott ablak megmondja, frissített-e, vagy miért hagyta ki a frissítést, például mert a mappában fájlok változtak. Ha a verziót úgy tartanád meg, ahogy van, és kihagynád a frissítést, hozz létre egy üres no-update.txt fájlt a layerling mappában; töröld, ha újra frissítéseket szeretnél. A kiadási megjegyzések zip-fájljára nincs szükséged.

Bővebben: [Beállítás](chapter:ai-with-mcp#beallitas)

### Milyen adatok jutnak el az MI szolgáltatójához?

Az, amit az MI beolvas: a nyitott terv objektumai és az általa a nézetről készített képek. Ezek ugyanúgy az MI-programod szolgáltatójához kerülnek, mint minden más, amit ott beírsz. Maga a híd a számítógépeden fut, és MI nélkül semmi sem hagyja el.

Bővebben: [Mit tud az MI](chapter:ai-with-mcp#mit-tud-az-mi)

## Memória, sebesség és előzmények

### Miért lassul le a layerling az STL-emmel?

Az STL háromszögekből álló háló, és egy nagyon nagy háló lelassítja a szerkesztőt, sok memóriát foglal, és lassítja a mentést. A layerling ezt importálás után jelzi, ha egy hálóban legalább 400 000 háromszög van, vagy az egész tervben egymillió. Először egyszerűsítsd a hálót, csak a szükséges részeket importáld, vagy építsd meg az alkatrészt a layerling saját alakzataiból.

Bővebben: [Nagy hálók](chapter:files-and-saving#nagy-halok)

### Miért tartanak sokáig a felületi textúrák, vagy miért lassítják a tervet?

A {{ui:inspector.surfaceTexture}} sűrű háromszöghálóra osztja a testet (akár 600 000 háromszögre), és minden visszavonási lépés megőrzi ennek a hálónak egy másolatát a memóriában. Tedd a mintát csak a látható lapokra a {{ui:inspector.surfaceFacesPick}} segítségével (a többi lap kevés háromszöget tart meg), válassz ritkább {{ui:inspector.surfaceSpacing}} vagy kisebb {{ui:inspector.surfaceDetail}} értéket, és a textúrát a vágások és lekerekítések után, legutoljára add hozzá. A sima 3D-nézethez kapcsold be a beállításokban a {{ui:workspace.fastMode}} módot.

Bővebben: [Felületi textúra](chapter:shapes#felueleti-textura)

### Miért hiányoznak lépések az előzményeimből?

Két dolog rövidíti le. A {{ui:workspace.savedHistory}} beállítás tervenként 100 lépést tart meg, amíg meg nem változtatod, a régebbiek pedig elvesznek. És ha egy terv túl nagy ahhoz, hogy a teljes előzményeivel mentse, a layerling a lépések felével menti el, aztán megint a felével, és ezt közli veled. Maga a terv mindig teljes egészében mentődik.

Bővebben: [Mentett előzmények](chapter:view-and-workplane#mentett-elozmenyek)

### Mit tegyek, ha betelt a böngésző tárhelye?

Ne zárd be és ne töltsd újra a lapot: a legújabb változtatásaid csak ott vannak meg. Először őrizz meg egy másolatot .lyl-exporttal. A szerkesztő piros üzenetében erre szolgál a(z) {{ui:notice.designNotSavedSaveCopy}} gomb: letölti a tervet úgy, ahogy most van, az előzmények nélkül, és akkor is működik, ha a tárhely betelt. Aztán szabadíts fel helyet: törölj lépéseket az előzménynézetben, távolítsd el a már nem szükséges terveket, vagy mentsd el őket, és töröld.

Bővebben: [A terveid, a te biztonsági mentésed](chapter:files-and-saving#a-terveid-a-te-biztonsagi-mentesed)

### Nem mentődik a terv, pedig a tárhely szinte üres. Mit tegyek?

A böngésző gyakran úgy van beállítva, hogy bezáráskor törölje a webhelyadatokat: ilyenkor a layerling.com számára csak körülbelül 300 MB-ot ad, még akkor is, ha sokkal több szabad helyet jelez, amint ez betelik, megtagadja a mentést, és az összes ablak bezárásakor a terveidet is törölheti. Először mentsd el a terveidet: ezt .lyl-exporttal, a többit a kezdőlapon a(z) {{ui:dashboard.backupAll}} gombbal. Ezután engedélyezd a webhelyeknek, hogy adatokat mentsenek az eszközödre (Chrome-ban: `chrome://settings/content/siteData`; ez a telepített alkalmazásra is vonatkozik). Csak ha nem ez volt az ok, töröld a layerling.com webhelyadatait a böngésző beállításaiban (Chrome-ban: `chrome://settings/content/all`), nyisd meg újra a layerlinget, és hozz vissza mindent a(z) {{ui:dashboard.restoreBackup}} gombbal. Ha az üzenet visszatér, nézd meg, mennyi szabad hely maradt a lemezen. A piros üzenet a jobb felső nyíllal kis sávvá hajtható össze, és a címsoránál fogva áthelyezhető.

Bővebben: [A terveid, a te biztonsági mentésed](chapter:files-and-saving#a-terveid-a-te-biztonsagi-mentesed)

### Mekkora lehet egy terv?

Nincs egyetlen szám; attól függ, hol van a terv. A böngészőben a böngésző szabja meg a határt, nem a layerling: a Chrome és az Edge a lemez akár 60 %-át is engedi egy oldalnak, ez általában sok gigabájt az összes tervednek együtt. Egy terv .lyl-ként vagy egy darabban mentve tömörítve legfeljebb 512 MB, kicsomagolva 1 GB lehet, egy importált háló pedig nagyjából 3,3 millió háromszög. A saját szervereden futó szervertárolóval szintén 512 MB tervenként. Egy tervet főleg az előzményei tesznek naggyá, mert minden lépés megtartja a hálóit. Az ablak alján, középen lévő kis sáv mutatja, milyen közel van ehhez a terved: zöldből sárgán és narancson át pirosig telik, ha rámutatsz, megmondja az előzmények méretét és a böngésző tárhelyének telítettségét, egy kattintás pedig megnyitja az előzmények lépéseit a méretükkel.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas)

### Túl nagy a tervem a mentéshez. Mit tegyek?

Az előzményei és a hálói együtt túl sok helyet foglalnak. A korlát 64 MB a projekt egyszerű szöveges adataira, tömörítés előtt; nem a lemezen lévő fájl mérete, amely tömörítve legfeljebb 512 MB lehet. A szöveget egy darabban kell beolvasni a böngészőlapba és objektumokká alakítani, ami a méretének többszörösét foglalja el a memóriában, egy böngészőlap pedig csak néhány GB-ot kap, bármennyi RAM is van a számítógépben. A layerling már kevesebb előzménylépéssel is megpróbálta, mielőtt ezt jelezte. Töröld az előzményeket az előzménynézetben, egyszerűsítsd a legnehezebb importált hálókat, vagy ments .lyl-t csak a jelenlegi állapottal. A szerkesztő piros üzenetében ott a {{ui:historyView.delete}} gomb, így ehhez nem kell megnyitnod az előzménynézetet. Ha az üzenet azt mondja, hogy egy objektum túl nagy, akkor egyetlen háló vagy egy importált fájl több, mint amennyi egy projektfájlba belefér: ilyenkor nem az előzmények vannak útban, és csak a háló egyszerűsítése vagy az objektum eltávolítása segít.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas) és [Importált háló egyszerűsítése](chapter:files-and-saving#importalt-halo-egyszerusitese)

### Elfogyott a böngésző memóriája. Mi segít?

Ez milliónyi háromszögből álló hálóknál fordul elő, amikor egyetlen lépéshez több memória kell, mint amennyit egy böngészőlap kap. Csökkentsd az importált hálók háromszögeit ezzel: {{ui:editor.tool.simplify}}, zárd be a többi lapot, és próbáld újra. Ha mentés közben történik, a rövidebb előzmények is segítenek. A szerkesztő piros üzenete ehhez felkínálja a {{ui:historyView.delete}} gombot.

Bővebben: [Nagy hálók](chapter:files-and-saving#nagy-halok)

### Egy terv nagyon lassan vagy egyáltalán nem nyílik meg. Mit tehetek?

Többnyire a visszavonási lépések előzményei nőttek nagyon nagyra. A kezdőlapon a terv menüjében a {{ui:dashboard.openWithoutHistory}} csak a jelenlegi állapotot olvassa be; a korábbi lépéseket végleg törli, ezért ha meg akarod tartani őket, előbb készíts biztonsági mentést a tervről. A biztonsági másolatokból származó korábbi változat új tervként nyílik meg.

Bővebben: [Biztonsági mentés és továbbadás](chapter:files-and-saving#biztonsagi-mentes-es-tovabbadas)

### Akadozik a layerling. Mely beállítások segítenek?

A beállításokban a {{ui:workspace.fastMode}} kikapcsolja az árnyékokat, minden test élvonalait és a kamera tehetetlenségét, és a nézetet csak a képernyő felbontásában rajzolja. Ellenőrizd, hogy a böngésző a videokártyát használja-e: a `chrome://gpu` vagy az `edge://gpu` oldalon a WebGL mellett „Hardware accelerated” kell, hogy álljon. A másik gyakori ok a nagy importált hálók.

Bővebben: [Ha a layerling lassúnak tűnik](chapter:view-and-workplane#ha-a-layerling-lassunak-tunik)

### A szerkesztő megáll vagy sokáig számol. Várjak, vagy töltsem újra?

Először várj. A vágásokat, csoportokat és élmunkákat a háttérben számolja, és közben ez látható: {{ui:status.computing}}; a hosszú feladatok, például a kiüregelés, maguktól leállnak egy üzenettel, és semmit sem változtatnak. Ha a CAD-magot újra kellett indítani, az üzenet ezt közli, és nem kell újratölteni. Az újratöltés biztonságos, mert minden változtatás magától mentődik, egy kivétellel: amíg a piros figyelmeztetés látszik ({{ui:notice.designNotSavedTitle}}), előbb exportálj egy .lyl-t.

Bővebben: [Ha a layerling lassúnak tűnik](chapter:view-and-workplane#ha-a-layerling-lassunak-tunik)

### A layerling szerint egy részét nem sikerült betölteni. Mit tegyek?

A program egyik fájlja nem érkezett meg, vagy a számítógépeden lévő másolata sérült. A tárolt terveidet ez nem érinti. Internetkapcsolat mellett menj vissza a kezdőlapra, és nyisd meg újra a tervet: a sérült fájlt a layerling ilyenkor magától letölti a szerverről. Ha az üzenet megmarad, zárd be teljesen a layerlinget, és indítsd el újra néhány perc múlva. Ne töröld emiatt a böngésző adatait: azzal a terveid is törlődnének.

Bővebben: [Frissítések](chapter:offline-and-install#frissitesek)

### A 3D nézet üres marad, vagy egy üzenet szerint nem tudott elindulni. Mit tegyek?

A böngésző nem tudta elindítani a WebGL-t, amely a 3D nézetet rajzolja. Az ok a böngészőben vagy a videokártya illesztőprogramjában van, nem a tervedben, és a tárolt terveid nem törlődnek. Zárd be a többi 3D tartalmú lapot, és indítsd újra a böngészőt, kapcsold be a hardveres gyorsítást, engedélyezd a WebGL-t, ha egy adatvédelmi beállítás vagy bővítmény blokkolja, és frissítsd a böngészőt és a videokártya illesztőprogramját. Gyors próba egy másik böngésző.

Bővebben: [Ha a layerling lassúnak tűnik](chapter:view-and-workplane#ha-a-layerling-lassunak-tunik)

## Importált modellek

### Másik CAD-programból érkezem: milyen fájlokat importálhatok, és mi jön át?

Importálj STEP-et, amikor a CAD-programod képes exportálni: a STEP pontos CAD-geometriát (a lekerekítések, letörések és ívelt felületek közvetlenül működnek), alkatrészneveket, színeket és összeállításokat hoz be egymásba ágyazott kötegekként. Az STL, OBJ és 3MF háromszöghálóként érkezik (a 3MF és a `.mtl`-lel vagy ZIP-pel érkező OBJ megtartja a színeket, a szeletelőben festett 3MF-lapok pedig festettek maradnak); műszaki hálókon a {{ui:editor.tool.makeExact}} állítja vissza a pontos felületeket. 2D-körvonalakhoz a DXF 4 mm magas zárt formákat hoz be külön furatokkal és valódi ívekkel, az SVG szerkeszthető 4 mm-es vázlattest lesz, a PNG/JPG képeket pedig vázlattá rajzolja át.

Bővebben: [Importálás](chapter:files-and-saving#importalas)

### „Háló egyszerűsítése” vagy „Pontossá tétel”: melyiket válasszam?

A {{ui:editor.tool.simplify}} a háromszögek egy részét tartja meg, így a nehéz modell könnyebb lesz; háló marad. A {{ui:editor.tool.makeExact}} a síkokból, hengerekből, kúpokból és gömbökből álló modellt valódi CAD-testként építi újra, így a lekerekítések és letörések tiszta éleket követnek, a STEP-export pedig valódi lapokat tartalmaz. Legfeljebb 400 000 háromszöget fogad; egy figura vagy szkennelés háló marad. Nagy műszaki alkatrésznél: először egyszerűsítsd, bekapcsolva ezt: {{ui:simplify.keepEdges}}, majd tedd pontossá.

Bővebben: [Importált háló egyszerűsítése](chapter:files-and-saving#importalt-halo-egyszerusitese) és [Importált háló pontossá tétele](chapter:files-and-saving#importalt-halo-pontossa-tetele)

### A hálómban túl sok a háromszög a vágáshoz. Ez rögzített határ?

Nem. A 250 000 háromszög csak az importált hálók vágásának alapértéke, hogy a lassabb számítógépek ne fagyjanak le. Mentsd el a tervet, majd kattints az üzenetben arra a gombra, amely megemeli a határt; csoportosítás után rögtön újra csoportosít. A(z) {{ui:workspace.booleanTriangleLimit}} értékét magad is beállíthatod a beállításokban, a(z) {{ui:workspace.appearance}} részben, akár 5 millióig. Gyors számítógépen egy lyuk egy 600 000 háromszögből álló hálóba néhány másodperc; 2 milliónál ez 20 másodperc vagy több is lehet, és több GB memória. Ha ez sok a számítógépednek, előbb csökkentsd a hálót ezzel: {{ui:editor.tool.simplify}}.

Gyakran egyáltalán nem kell csoportosítani: a csoportosítatlanul hagyott lyukat az exportálás minden testből külön vágja ki. Ez gyorsabb, és egy többszínű modell, például egy litofánia megtartja a színrétegeit, amelyeket a csoportosítás egyetlen testté egyesítene. Ha az exportálás így is sokáig tart, és a testek csak érintkeznek, jelöld be az exportálási ablakban ezt: {{ui:export.keepOverlaps}}.

Bővebben: [Importált háló egyszerűsítése](chapter:files-and-saving#importalt-halo-egyszerusitese)

### Miért nem sikerül egy vágás, vagy miért „nem zárt” a hálóm?

Egy testet csak akkor lehet vágni, ha a felülete zárt. Ha egy importált hálóban rések vannak, a layerling megnevezi az alkatrészt és a nyitott élek számát, és kihagyja. A kis lyukakat maga zárja be; a nagyobbakat abban a programban kell kijavítani, amelyből a modell származik, vagy egy hálójavító eszközben. A nyomtatási ellenőrzés megmutatja, melyik test nyitott.

Bővebben: [A nyomtatás ellenőrzése](chapter:printing#a-nyomtatas-ellenorzese)

### Hogyan importáljak helyesen egy SVG-t?

Az SVG 4 mm magas vázlattestként érkezik, és a pontjai vázlatmódban módosíthatók. Importálás előtt írd be az importablakba a szélességet milliméterben; szám nélkül megtartja a saját méretét. Egy önmagát keresztező körvonal hézaggal érkezik ott, ahol önmagát fedi, mint egy egyetlen vonallal rajzolt ötágú csillag közepe; az az alakzat, amelyből nem épül test, kimarad, és a program megszámolja. Ilyenkor a rajzprogramban egyesítsd a darabokat, zárd be a körvonalakat, majd importáld újra. Ha a körvonalakból nem épül pontos test, az SVG hálóként érkezik, és a szerkesztő ezt jelzi: a hálónak nincs kitöltési beállítása és nincs {{ui:nameTag.makeLayers}}. A szöveget előbb alakítsd görbékké a rajzprogramban: a szövegként maradt betűket a program nem olvassa be.

Bővebben: [Importálás](chapter:files-and-saving#importalas)

### Hogyan kapom meg egy többszínű SVG körvonalát vagy sziluettjét?

A többszínű SVG színenként egy testként érkezik, ezért a kitöltése nem állítható be egyszerre mindegyiknek. Jelöld ki az összes részét, és kattints a nézetsávon erre: {{ui:camera.sketchFromOutline}}. A felülről látott közös körvonaluk új vázlat lesz, és ez testet készít belőle: {{ui:sketch.finishSketch}}. A tulajdonságaiban a(z) {{ui:prop.sketchSilhouette}} kihagyja a lyukakat, a(z) {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} pedig külső vonallá teszi. A színes részek változatlanok maradnak.

Bővebben: [Kitöltés és sziluett](chapter:sketches#kitoeltes-es-sziluett)

### Hogyan tehetek tömörré egy üreges importált modellt?

A fallal és üres belsővel exportált modell két felületből áll: a külső és a belső héjból. Ezek összetartoznak, ezért a(z) {{ui:inspector.separateParts}} nem választja szét őket. Tegyél a modellbe egy egyszerű alakzatot, például egy dobozt vagy egy gömböt úgy, hogy az egész üres belsőt lefedje, de ne lógjon ki a falból, jelöld ki mindkettőt, és kattints a(z) {{ui:editor.tool.group}} gombra: a modell ekkor tömör.

Bővebben: [Csoportosítás](chapter:solids-and-holes#csoportositas)

### Simíthatok hálót, vagy mozgathatok egyes pontokat?

Nem. A layerling pontos testekhez készült, ezért nincs benne eszköz felület simítására vagy formázására, sem egyes pontok húzására. A szkennelt modellt vagy figurát importálás előtt simítsd el a MeshLabban vagy a Blenderben. Egy alkatrész egy-egy helye itt is javítható: a(z) {{ui:editor.tool.deleteFace}} levesz egy dudort vagy lekerekítést a pontos lapokkal rendelkező testről, a(z) {{ui:faceTool.title}} egy sík lapot kitol vagy benyom, a(z) {{ui:editor.tool.hull}} pedig két kis dobozra alkalmazva, egy-egy a lépcső két oldalán, kitölti a lépcsőt. Ami kiáll, azt egy {{ui:inspector.hole}} beállítású alakzattal vágod le.

Bővebben: [Lapok törlése](chapter:edges-and-hollowing#lapok-toerlese) és [Lap kitolása vagy benyomása](chapter:select-and-arrange#lap-kitolasa-vagy-benyomasa)

## Lekerekítések és letörések

### Hogyan kerekítem le egy doboz vagy lap sarkait?

Új alkatrészhez válaszd a {{ui:shape.roundedBox}} alakzatot a {{ui:library.section.basic}} közül, vagy egy {{ui:shape.box}} alakzatot, amely azzá válik, amint lekerekíted. A tulajdonságai között a {{ui:prop.cornerFillet}}, vagy a modellen lévő pont, állítja be a négy függőleges sarok sugarát, és azok kerekek maradnak, ha megváltoztatod a méretet. A {{ui:prop.topBottomFillet}} a felső és alsó éleket is lekerekíti; lapos laphoz hagyd 0-n. Egy már meglévő testnél jelöld ki, kattints a {{ui:editor.tool.fillet}} gombra, majd a {{ui:edge.verticalEdges}} gombra, állítsd be a méretet, és kattints az {{ui:edge.apply}} gombra.

Bővebben: [Élek letörése és lekerekítése](chapter:edges-and-hollowing#elek-letoerese-es-lekerekitese)

### Miért nem alkalmazható egy lekerekítés?

Többnyire túl nagy az adott helyhez: belefutna a szomszédos lapokba, vagy az él szűkebben kanyarodik, mint a sugár. Sokszor elég egy-két milliméterrel kevesebb, és hegyes szögeknél a lekerekítésnek több hely kell, mint amit a sugara sejtet. Ha az éleket nem lehet együtt lekerekíteni, vegyél egyszerre kevesebbet; az útban lévő él pirossal jelenik meg. A {{ui:edge.findLargest}} megkeresi helyetted a méretet.

Külső élekhez van egy kerülőút is: készítsen egy egyszerű, azonos körvonalú és méretű alakzatot, például egy dobozt vagy kapszulát, törje le vagy kerekítse le az éleit, helyezze pontosan az alkatrésze fölé, jelölje ki mindkettőt, és kattintson a {{ui:editor.tool.intersect}} gombra. Csak az marad meg, ami mindkettőben közös, így az alkatrész ugyanazokat az éleket kapja. Ezzel a módszerrel csak anyagot lehet elvenni.

Bővebben: [Élek letörése és lekerekítése](chapter:edges-and-hollowing#elek-letoerese-es-lekerekitese)

### Miért tűntek el a lekerekítéseim, miután módosítottam a vázlatot?

Ha a {{ui:inspector.editSketch}} gombbal módosítod a vázlatot, a test újraépül, és új élei lesznek. A layerling a lekerekítéseket és letöréseket újra ráteszi azokra az élekre, amelyek ott vannak, ahol a régiek voltak, feltéve, hogy a testnek ugyanannyi éle van, mint korábban. Ha eggyel több vagy kevesebb a sarok, kimaradnak, és az üzenet megmondja, hány maradt ki. A visszavonás mindent visszahoz.

Bővebben: [Test készítése belőle](chapter:sketches#test-keszitese-belole)

### Miért nem tudom kiválasztani egy importált modell egyes éleit?

Az STL, az OBJ és a 3MF csak háromszögeket hoz magával, az éleszközök pedig legfeljebb 4 000 háromszögből álló hálókon működnek. A {{ui:editor.tool.makeExact}} egy műszaki alkatrészből valódi CAD-testet készít, amelyen egy furatnak egyetlen kerek pereme van, amelyet a lekerekítés követni tud. A STEP-fájl eleve pontos geometriát hoz.

Bővebben: [Importált háló pontossá tétele](chapter:files-and-saving#importalt-halo-pontossa-tetele)

### Hogyan törhetem le vagy kerekíthetem le a nyílások peremét felületi textúrájú vagy sűrű hálójú testen?

A {{ui:inspector.surfaceTexture}} sűrű háromszöghálóvá alakítja az alakzatot a {{ui:editor.tool.chamfer}} és a {{ui:editor.tool.fillet}} 4 000 háromszöges határa fölött, a {{ui:editor.tool.simplify}} 4 000 háromszögre pedig tönkretenné a finom bordákat vagy mintákat. Vigye fel inkább a textúrát utoljára: bontsa fel a csoportot, a {{ui:inspector.surfaceRemove}} ([[Alt+X]]) gombbal állítsa vissza a sima pontos alakzatot, csoportosítsa a furatokkal, alkalmazza a peremekre a {{ui:editor.tool.chamfer}} vagy {{ui:editor.tool.fillet}} eszközt, majd a legvégén tegye vissza a {{ui:inspector.surfaceTexture}} mintát (hagyja kikapcsolva a {{ui:inspector.surfaceInside}} opciót, vagy a {{ui:inspector.surfaceFacesPick}} segítségével csak a külső falakat válassza ki). Importált STL-hálón helyezzen egy furatnak állított {{ui:shape.cylinder}} elemet a nyílás tetejével egy síkba a letörés magasságával, a {{ui:inspector.taper}} alatt kapcsolja be a {{ui:inspector.keepProportions}} lehetőséget, állítsa a {{ui:prop.topWidth}} értékét a letörés kétszeresével nagyobbra a {{ui:prop.bottomWidth}} értékénél, és csoportosítson a 45°-os élletörés közvetlen kivágásához.

Bővebben: [Felületi textúra](chapter:shapes#felueleti-textura) és [Élek letörése és lekerekítése](chapter:edges-and-hollowing#elek-letoerese-es-lekerekitese)

## Csoportok, lyukak és méretek

### Miért lesznek oválisak a lyukak, amikor megnyújtok egy csoportot?

Az átméretezett csoport mindent megnyújt, ami benne van, mintha gumira lenne rajzolva. A csoport beállításaiban a {{ui:inspector.groupResize}} pontnál válaszd ezt: {{ui:inspector.groupResizeKeepParts}}. Az egész csoporton átérő részek megnyúlnak, a lyukak és a kis részek pedig megtartják a méretüket és a közelebbi oldaltól mért távolságukat.

Bővebben: [Csoport átméretezése: a lyukak és kis részek megmaradnak](chapter:solids-and-holes#csoport-atmeretezese-a-lyukak-es-kis-reszek-megmaradnak)

### Miért lesz nagyobb a fecskefark, amikor lyukká alakítom?

Hogy a másik fele becsússzon: lyukként a {{ui:shape.dovetail}} minden oldalon a {{ui:prop.dovetailClearance}} értékével nagyobb, ez kezdetben 0,2 mm. A megjelenített szélesség és hossz továbbra is a tömör testé. Ugyanez igaz erre is: {{ui:shape.profileBar}}. Ha csak egy trapézra van szükséged, állítsd a {{ui:prop.dovetailClearance}} értékét 0-ra, és a lyuk pontosan akkora lesz, mint a tömör test. Ha az alkatrész csoportban van, nyisd meg a {{ui:group.edit}} gombbal, és jelöld ki.

Bővebben: [Fecskefark](chapter:threads-and-mechanics#fecskefark)

### Hogyan forgathatom el a fecskefarok-kötéseket darabolásnál?

A fecskefarok beállításaiban, nem a síkkal: {{ui:split.connectors.dovetail}} választása esetén kapcsold ki ezt: {{ui:split.dovetailAutoTurn}}, és állítsd be ezt: {{ui:split.dovetailTurn}}. A 0 hosszában, a 90 keresztben vezeti a nyelveket, a köztes szög ennyivel fordítja el őket. {{ui:split.connectorCount}} adja meg, hány nyelv áll egymás mellett. Az egész terv elforgatása nem segít, mert az automatikus irány a vágási felületet követi.

Bővebben: [Kettévágás](chapter:solids-and-holes#kettevagas)

### Miért marad ugyanakkora a menetem, amikor nagyobbá teszek egy csoportot?

Egy lapban vagy kerek fal nélkül álló menet megtartja a méretét, hogy a csavar továbbra is illeszkedjen. Egy kerek test, például tégely vagy fedél falán ülő menet átmérője együtt nő a testtel, ha a csoportot a tengelyre merőleges mindkét irányban egyformán nagyítod. A menetemelkedés változatlan marad. Méretezd át mindkét felet (a tégelyt és a fedelet) egyformán, hogy továbbra is illeszkedjenek. Ha magad akarod megadni az átmérőt, nyisd meg vagy bontsd fel a csoportot, jelöld ki a menetet, és írd be az átmérőt. A vékony kerek gyűrűbe közvetlenül, saját furat nélkül vágott menetes furat is együtt nő a gyűrűvel.

Bővebben: [Csoport átméretezése: a lyukak és kis részek megmaradnak](chapter:solids-and-holes#csoport-atmeretezese-a-lyukak-es-kis-reszek-megmaradnak)

### Miért kisebb a menetes furatom, mint a beírt méret?

A nézetben a menetes furatnál látható szélességbe a nyílás letörése is beleszámít, az pedig szélesebb magánál a menetnél. Ha oda 97,5 mm-t írsz, egy 2 mm emelkedésű menet körülbelül 95,3 mm lesz, és az emelkedés is változik egy kicsit. Írd a méretet inkább a tulajdonságpanel {{ui:prop.diameter}} mezőjébe a furatnál és a hozzá való csavarnál is, és a {{ui:prop.pitch}} mezőben adj meg mindkettőnek azonos értéket. A {{ui:prop.clearance}} értéke ekkor hozzáadódik a furathoz, és szélesebbé teszi, sosem szűkebbé. A menet csúcsai között mérve minden menetes furat szűkebb az átmérőjénél. Ha a furat az egyik végén szűkebb, mint a másikon, a menet kúpos, gyakran egy olyan NPT csőméretből maradt így, amelynek a méreteit később módosították. Kattints a tulajdonságoknál a(z) {{ui:inspector.threadMakeStraight}} gombra a furatnál és a csavarnál is. A(z) {{ui:prop.clearance}} értéke csak ennél számít: {{ui:thread.bore}}. A lyukként használt {{ui:thread.rod}} nem kap holtjátékot. A(z) {{ui:prop.diameter}} alatti sor mindkét méretet mutatja, a(z) {{ui:thread.counterpart}} pedig hozzáad egy illeszkedő alkatrészt, hézaggal együtt.

Bővebben: [Menetek 3D nyomtatáshoz](chapter:threads-and-mechanics#menetek-3d-nyomtatashoz)

### Miért marad kerek a hengerem, ha az egyik oldalát húzom?

A hengernek egyetlen átmérője van, ezért minden fogantyú egyszerre változtatja mindkét oldalt, akár be van kapcsolva a(z) {{ui:inspector.keepProportions}}, akár nem. Oválishoz jelöld ki a hengert, és a tulajdonságai között kattints a(z) {{ui:inspector.makeEllipse}} gombra: {{ui:shape.ellipse}} lesz belőle, ugyanaz a test, amelynek hosszát és szélességét ezután külön állítod be. Letöréssel, lekerekítéssel vagy fallal ellátott, rátekert, szeletelt vagy csoportosított, illetve már hálóvá alakított henger így nem alakítható át; ezekhez eleve a(z) {{ui:shape.ellipse}} alakzatot használd.

Bővebben: [Az alakzat beállításai](chapter:shapes#az-alakzat-beallitasai)

### Az egér görgőjének forgatásakor megváltozik az elem mérete. Hogyan akadályozhatom meg?

Ha belekattintottál egy számmezőbe, az egér görgője módosítja a számot, amíg a mutató a mező felett van, a [[Ctrl]] billentyűvel kis lépésekben. A beírás után kattints egy üres helyre, és a mező többé nem reagál. A méret tartós védelméhez jelöld ki az elemet, és kattints a pajzsra a beállítások tetején ({{ui:contextMenu.lockShape}}), vagy nyomd meg a [[Ctrl]]+[[Shift]]+[[L]] kombinációt: az elem továbbra is mozgatható, forgatható és csoportosítható, de a mérete megmarad. Ugyanaz a kattintás vagy billentyűkombináció oldja fel. A [[Ctrl]] (Macen a [[Cmd]]) és az egérgörgő a szerkesztőben sehol nem nagyítja a böngészőoldalt; magának az oldalnak a nagyításához használd a [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] és [[Ctrl]]+[[0]] billentyűket.

Bővebben: [Kijelölés](chapter:select-and-arrange#selecting)

### Miért nem sikerül a csoportosítás, vagy miért vannak rések az eredményben?

Vagy valamelyik rész nem zárt, ezt az üzenet meg is nevezi, vagy két rész majdnem összeér, de valójában nem érinti egymást. Bontsd fel a csoportot, igazítsd pontosan egymáshoz a részeket, vagy változtass kicsit egy méreten vagy pozíción, és csoportosíts újra. Az importált hálók vágásának határát meghaladó, nagyon sűrű hálókat egyáltalán nem egyesíti.

Bővebben: [Csoportosítás](chapter:solids-and-holes#csoportositas)

### Miért tűnt el egy alkatrész a csoportosításkor?

Egy csoportban a furatok minden olyan tömör testet kivágnak a csoportból, amelyhez hozzáérnek. Az az alkatrész, amelynek egy furatban a helye, például egy persely egy lyukban, szintén kivágódik, ha mindent egy lépésben csoportosítasz. Bontsd fel a csoportot ezzel: [[Ctrl]]+[[Shift]]+[[G]], csoportosítsd először a testet a furataival, majd jelöld ki ezt a csoportot az alkatrésszel együtt, és csoportosíts újra. Az első csoport furatai ekkor csak azt vágják, ami benne van.

Bővebben: [Csoportosítás](chapter:solids-and-holes#csoportositas)

### Miért nem tudok felbontani egy csoportot?

A csoport vagy köteg zárolva van, vagy az alakja zárolva van (a beállítások tetején világít a lakat vagy a pajzs, és a fogantyúk mellett is látszik a lakat). Oldd fel a [[Ctrl]]+[[L]] billentyűvel (vagy az alak zárolását a [[Ctrl]]+[[Shift]]+[[L]] billentyűvel), illetve kattints a lakatra vagy pajzsra a beállításokban vagy az objektumlistában; ezután a {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) és a {{ui:inspector.separateParts}} újra működik.

Ha egy csoport darabolását, méretezését vagy szerkesztését elutasítja a program egy benne lévő elem nevével, akkor annak az elemnek zárolva van az alakja (a pajzsa látható, ha kibontod a csoportot az objektumlistában). Jelöld ki a csoportot, és nyomd meg a [[Ctrl]]+[[Shift]]+[[L]] kombinációt vagy kattints a pajzsára, így egyszerre oldod fel a csoportot és a benne lévő összes alakzárral védett elemet.

Bővebben: [Csoportosítás](chapter:solids-and-holes#csoportositas)

### Hogyan módosíthatok egyetlen részt egy csoporton belül?

Jelöld ki a csoportot, és nyomd meg az [[E]] billentyűt, vagy kattints rá duplán. A részek ekkor külön vannak, és módosíthatók; a befejezéskor a csoport újraépül. Az egész csoportra tett lekerekítések és letörések az újraépítéskor elvesznek.

Bővebben: [Csoport szerkesztése](chapter:solids-and-holes#csoport-szerkesztese)

### Összekapcsolhatom a másolatokat, hogy az egyik módosítása mindet módosítsa?

Nem, és ez szándékos. A layerlingben közvetlenül a testekkel dolgozol: amit látsz, az van, és egy alkatrész módosítása soha nem módosít titokban egy másikat. A layerling nem parametrikus CAD-program, és nem is akar az lenni. Az alkatrészek közötti kapcsolatok szinte minden eszközben kérdéseket vetnének fel (lyukak csoportokban, tükrözés, csak egy másolat lekerekítése, exportálás), nehezebbé tennék a layerling használatát, főleg kezdőknek, és megépítésük és karbantartásuk nagyon sok munka lenne. Ha sok másolatot akarsz egyszerre módosítani, jelöld ki mindet: a beállításaikban megadott méret mindegyikre érvényes, és mindegyik a helyén marad.

Bővebben: [Több rész módosítása egyszerre](chapter:select-and-arrange#toebb-resz-modositasa-egyszerre)

### Miért nem hat az védett zóna, ha a fogantyúkkal méretezek át egy alkatrészt?

A védett zóna csak azokkal a parancsokkal hat, amelyek az alkatrészt a zóna körül méretezik át vagy alakítják: {{ui:scalePercent.title}} (kattints az alkatrészre jobb gombbal), nyújtás és {{ui:inspector.deformKeepingZones}} szűkítéshez, csavaráshoz vagy döntéshez. Ha egy fogantyút húzol vagy méretet gépelsz be, a layerling mint mindig az egész alkatrészt méretezi át, és a zónának nincs hatása. Ellenőrizd azt is, hogy a zóna átfedi-e az alkatrészt, és hogy a zóna tulajdonságaiban be van-e jelölve a(z) {{ui:inspector.keepShapeZone}}.

Bővebben: [Méretezés százalékban](chapter:select-and-arrange#meretezes-szazalekban)

### Hogyan hozhatok vissza egy részt egy korábbi állapotból?

Nyisd meg az előzménynézetet, húzd a csúszkát arra az állapotra, amelyben a rész még megvolt, kattints a részre, és válaszd ezt: {{ui:historyView.bringBack}}. A jelenlegi tervbe egy másolat kerül, olyan, amilyen volt, és ott, ahol volt, a nevében az időponttal.

Bővebben: [Visszatekintés: az előzménynézet](chapter:select-and-arrange#visszatekintes-az-elozmenynezet)

### Hogyan tömök be egy lyukat, amelyre már nincs szükségem?

Ha a lyuk még egy csoport része, bontsd fel a csoportot a {{ui:editor.tool.ungroup}} gombbal, töröld a lyukat képező testet, majd csoportosítsd újra a többit. Ha magához a testhez tartozik, jelöld ki a testet, kattints a {{ui:editor.tool.deleteFace}} gombra, tartsd lenyomva a [[Shift]] billentyűt és kattints a lyuk belsejébe, hogy az egész fala kijelölődjön, majd nyomd meg a [[Delete]] billentyűt: a körülötte lévő lapok bezárják a rést. Szögletes lyuknál kattints minden falra, fenekes lyuknál a fenekére is. Egy importált STL-, OBJ- vagy 3MF-fájlnál előbb a {{ui:editor.tool.makeExact}} eszközre van szükség. Ha a layerling jelzi, hogy a rés nem zárható be, tegyél egy saját tömör testet a lyukba, és csoportosítsd a kettőt.

Bővebben: [Lapok törlése](chapter:edges-and-hollowing#lapok-toerlese)

### Hogyan teszek lyukat egy háromszög közepére?

Az {{ui:editor.tool.align}} a háromoldalú {{ui:shape.polygon}} alakzatot már eleve a természetes geometriai középpontjára igazítja — arra a pontra, amely mindhárom csúcstól egyforma messze van, és ahová a tengely vagy a csavar való. Igazítsd a lyukat az {{ui:editor.tool.align}} eszközzel balról jobbra és elölről hátra középre, és extra eltolás nélkül pontosan középre kerül. A(z) {{ui:shape.polygon}} három oldala akkor egyenlő, ha a(z) {{ui:prop.length}} a(z) {{ui:prop.width}} 0,866-szorosa: 30 mm szélességnél a hossz 25,98 mm.

Bővebben: [Alakzatok elhelyezése és beállítása](chapter:shapes#alakzat-hozzaadasa)

### Miért vékonyak és szaggatottak a vázlatom vonalai, és miért nem lesz belőlük test?

A {{ui:sketch.group.draw}} csoportban be van kapcsolva a {{ui:sketch.construction}}: az új vonalak ilyenkor segédvonalak, vékonyan és szaggatottan rajzolódnak, és soha nem részei a testnek. Kapcsold ki a gombjával vagy a [[6]] billentyűvel (amíg nem rajzolsz vonalat). Egy már megrajzolt vonal újra normál lesz, ha rákattintasz, és a {{ui:sketch.makeSolid}} lehetőséget választod; több vonalnál előbb húzz köréjük keretet a {{ui:sketch.select}} eszközzel. Ezután zárd be a körvonalat, és kattints a {{ui:sketch.finishSketch}} gombra.

Bővebben: [Segédvonalak](chapter:sketches#segedvonalak)

### Milyen magas a vázlatból készült test, és hogyan változtathatom meg?

Állítsd be a {{ui:sketch.extrudeHeight}} értékét közvetlenül a vázlat felső sávjában (alapból 10 mm), mielőtt a {{ui:sketch.finishSketch}} gombra kattintasz. Utána bármikor kijelölheted a testet, és a tulajdonságainál módosíthatod a {{ui:prop.height}} értékét is, mint bármely más formánál.

Bővebben: [Test készítése belőle](chapter:sketches#test-keszitese-belole)

### Hogyan készítek keretet egy név köré, mint az eltolás a LightBurnben?

Jelöld ki a szöveget, és a beállításai tetején kattints erre: {{ui:nameTag.makeLayers}}. A betűk felül maradnak, alattuk szélesebb, saját színű rétegek lesznek. Állítsd be, mennyivel nyúljon túl egy-egy réteg a betűkön, a **–** gombbal vegyél el rétegeket, a nyílások nélküli alaphoz jelöld be ezt: {{ui:nameTag.noHoles}}, és ha kell, add hozzá ezt: {{ui:nameTag.keyring}}. Más testeknél a(z) {{ui:editor.tool.offset}} a(z) {{ui:offset.sideways}} bejelölésével csak a körvonalat növeli, a magasság marad.

Bővebben: [Rétegek és névcímkék](chapter:text#retegek-es-nevcimkek)

### Hogyan lesz egyforma hely az alkatrészeim között?

Jelölj ki legalább három alkatrészt, nyomd meg az [[L]] billentyűt ({{ui:editor.tool.align}}), majd egy vonalon a középső pont mellett kattints a szélesebb pontra, amelynek mindkét oldalán vonalka van. Így a szomszédos élek között mindenhol ugyanakkora a hely, akkor is, ha az alkatrészek különböző méretűek; az első és az utolsó a helyén marad. Ha az alattuk lévő lapos hasáb is ki van jelölve, és abban az irányban mindegyiknél hosszabb, a széleitől mért köz is ugyanakkora. Ha egy alkatrészt beírt osztásközzel szeretnél ismételni, ezt használd: {{ui:editor.tool.array}}.

Bővebben: [Egyenlő közök](chapter:select-and-arrange#egyenlo-koezoek)

### Hogyan készítsem a kiüregelt test alját vastagabbra, mint a falait?

A {{ui:editor.tool.hollow}} ablakában kapcsold be a {{ui:shell.floorOwn}} lehetőséget, és állítsd be az {{ui:shell.floorThickness}} értékét, például 4 mm-re 2 mm vastag falak alatt. Ha a test már üreges, jelöld ki, nyisd meg a {{ui:faceTool.title}} eszközt a {{ui:editor.section.mirrorPattern}} csoportban, kattints az alj belső oldalára, válaszd a {{ui:faceTool.direction.out}} lehetőséget, hagyd a {{ui:faceTool.inset}} értékét 0-n, a {{ui:faceTool.depth}} értékét pedig állítsd a többletvastagságra, például 2 mm-re egy 4 mm vastag aljhoz 2 mm vastag falak alatt. Ezután kattints a {{ui:faceTool.apply}} gombra. A külső méret változatlan marad.

Bővebben: [Lap kitolása vagy benyomása](chapter:select-and-arrange#lap-kitolasa-vagy-benyomasa)

### Hogyan készítek rekeszes betétet egy fiókba?

Adj hozzá egy, a fiók belsejénél kicsit kisebb dobozt, kattints a {{ui:editor.tool.hollow}} eszközre, és csak a {{ui:shell.side.top}} oldalt hagyd nyitva. Nyisd le a {{ui:shell.extras}} részt, és kapcsold be a {{ui:shell.dividers}} lehetőséget: a {{ui:shell.dividersGrid}} módban beállítod, hány legyen keresztben és hosszában, a {{ui:shell.dividersManual}} módban magad helyezed el az egyes falakat, így a rekeszek eltérő méretűek lehetnek. Ezután kattints a {{ui:shell.apply}} gombra. Ha később módosítani akarod a válaszfalakat, nyisd meg újra a {{ui:editor.tool.hollow}} eszközt azon a dobozon.

Ha inkább a külső dobozból indulsz, jelöld be a {{ui:shell.insert}} lehetőséget: a válaszfalak külön tálcává válnak, amely belefér. Egy egyik oldalán nyitott fiók csak válaszfal nélküli laza tálcát kap, ezért osztott fiókhoz nyomtasd ki a betétet külön alkatrészként, és tedd bele.

Bővebben: [Testek kiüregelése](chapter:edges-and-hollowing#testek-kiueregelese)

### Miért vannak a körminta másolatai ilyen messze egymástól?

A körminta a másolatokat egy középpont körül forgatja, és a darab távolsága ettől a ponttól a sugár. Ha nem adsz meg forgatási pontot, a középpont a lap közepe. A középtől távol álló darab ezért nagy kört kap. Szoros gyűrűhöz állítsd a minta {{ui:array.centerX}} és {{ui:array.centerY}} mezőjét egy olyan pontra a darab mellett, amely annyira van tőle, amekkora a gyűrű sugara legyen, vagy a minta megnyitása előtt kattints egy ehhez a ponthoz közeli lapra a {{ui:editor.tool.rotationPivot}} paranccsal.

Továbbiak: [Ismétlés: sor és kör](chapter:select-and-arrange#ismetles-sor-es-koer)

### Hogyan vághatok kettőnél több darabra egy alkatrészt?

Jelöld ki a darabot, nyisd meg a {{ui:split.title}} ablakot, maradj a {{ui:split.modeSplit}} módban, és állítsd a {{ui:split.pieces}} mezőt 2 és 10 közötti számra. Minden vágás egyszerre, egyenlő távolságra készül el, és mindegyik megkapja a beállított kötéseket. Ha az alkatrész túl nagy a nyomtatódhoz, válaszd helyette a {{ui:split.modeFit}} módot: az X, Y és Z irányban egyszerre vág, a lehető legkevesebb, még a lapra elférő darabra.

Kettőnél több darabnál nem tudod kézzel elhelyezni az egyes vágásokat. Saját helyeken történő vágásokhoz hagyd a {{ui:split.pieces}} értékét 2-n és vágd el, majd jelöld ki azt a darabot, amelyet tovább akarsz vágni, és vágd el a következő helyen.

Bővebben: [Kettévágás](chapter:solids-and-holes#kettevagas)

### Hogyan vághatom ketté csak a modell egy részét, például egy ház falait a tető nélkül?

A {{ui:split.title}} csak azt vágja, ami ki van jelölve, és a sík mindig teljesen áthalad rajta. Ha a tető külön objektum, csak a falakat jelöld ki, és azokat vágd el; a tető egyben marad. Ha mindkettő egy csoportban van, előbb kattints erre: {{ui:editor.tool.ungroup}}.

Ha a ház egyetlen test, előbb válaszd le a tetőt: állítsd a(z) {{ui:split.orientation}} beállítást **Z** értékre, vidd a síkot közvetlenül a tető alá, és vágd el. Ezután csak az alsó részt jelöld ki, és vágd el ott, ahol szeretnéd. Az elsőt keresztező második vágáshoz jelöld ki mindkét felet.

Ha csak egy helyen kell vágni, például egy figura ujját levágni, használd a {{ui:shape.box}} alakzatot vágószerszámnak. Add hozzá, állítsd {{ui:inspector.hole}} módra, majd helyezd és forgasd úgy, hogy mindent lefedjen a vágáson túl, mást ne: a lapja a vágósík. Jelöld ki a modellt és a {{ui:shape.box}} alakzatot, majd kattints a {{ui:editor.tool.group}} gombra. Ha a levágott darabot külön alkatrészként szeretnéd megtartani, hagyd a {{ui:shape.box}} alakzatot {{ui:inspector.solid}} módban, jelöld ki mindkettőt, kattints a {{ui:editor.tool.cutOut}} gombra úgy, hogy a modell legyen a {{ui:cutOut.host}}, kapcsold be a {{ui:cutOut.keepBoth}} lehetőséget, és állítsd a {{ui:cutOut.clearance}} értékét 0-ra.

Bővebben: [Kettévágás](chapter:solids-and-holes#kettevagas)

### Hogyan választhatom ki, hogy kettévágáskor melyik fél kapja a csapokat?

A {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} és {{ui:split.connectors.snaps}} kötéseknél a dugók, a perem, a csapnyelv vagy az uszonyok mindig a vágósík nyila mögötti félre (a mínusz félre) kerülnek, a furatok, a mélyedés, a horony vagy a rés pedig arra a félre, amerre a nyíl mutat (a plusz félre). Kattints a {{ui:split.swapSides}} gombra a {{ui:split.title}} ablakban a sík 180°-os helybeni megfordításához — a két fél szerepet cserél anélkül, hogy a vágás elmozdulna. A fecskefark magától felcseréli őket annál a vágásnál, ahol a mínuszos félben több hornyának van hely, mint a pluszos félben, például egy, a vágás csak egyik oldalán megvastagított alkatrésznél; így minden vágás megtartja a nyelveit.

Bővebben: [Kettévágás](chapter:solids-and-holes#kettevagas)

### Hogyan készítsek tölcsért vagy üreges kúpot?

Vedd elő a(z) {{ui:shape.loft}} alakzatot az alakzatkönyvtárból (itt: {{ui:library.section.vessels}}). Állítsd mindkét körvonalat {{ui:loft.round}} értékre, adj az alsó és a felső végnek saját szélességet és hosszat (a két átmérőd), állítsd be a magasságot és a(z) {{ui:prop.loftWall}} értékét, például 3 mm: a test mindkét végén nyitott csővé válik. A(z) {{ui:prop.loftTopWall}} a felső végnek saját falat ad, a felső vég eltolása és dőlése oldalra dönti, például egy kiöntőcsőrhöz, a(z) {{ui:prop.loftSegments}} pedig azt szabja meg, mennyire lesz kerek.

Bővebben: [Átmenet](chapter:threads-and-mechanics#atmenet)

### Hogyan készíthetek Voronoi-mintát bármilyen testre?

Jelöld ki a testet, kattints erre: {{ui:editor.tool.hollow}}, hagyd az irányt ezen: {{ui:shell.direction.inward}}, és kapcsold be ezt: {{ui:shell.openWall}}. A Voronoi-cellák a teljes falon átmennek. A minta finomságát ez a két érték adja meg: {{ui:shell.openWallCell}} és {{ui:shell.openWallWeb}}. Ha a cellákat nem lehet kivágni, például kis vagy lapos testnél, állítsd őket kisebbre. A {{ui:shape.vase}} és a nyitható {{ui:shape.egg}} saját beállításai között ugyanez a kapcsoló megtalálható.

Ha a minta csak a felületen legyen, használd ezt: {{ui:inspector.surfaceTexture}}, a {{ui:surfaceTexture.cells}} mintával. Lapos, cellás laphoz a {{ui:shape.patties}} való a {{ui:patties.pattern.cells}} mintával; ha a {{ui:prop.pattiesMode}} értéke {{ui:patties.mode.pieces}}, és a forma {{ui:inspector.hole}}, akkor csoportosításkor a cellákat egy másik testbe vágja.

Bővebben: [Testek kiüregelése](chapter:edges-and-hollowing#testek-kiueregelese)

### Hogyan készíthetek Voronoi-mintát egy kinyitható tojásra?

Helyezz le egy {{ui:shape.egg}} formát, válassz a {{ui:prop.eggParts}} alatt zsanéros, csavaros, összetolható, pattintós vagy tört feleket, majd kapcsold be a {{ui:shell.openWall}} kapcsolót közvetlenül a tojás beállításainál — a {{ui:editor.tool.hollow}} eszközre nincs szükség, mert a felek már üregesek. A zárógyűrű, az illesztés, a zsanér, a nyitófül, a lapos alj és a zsinórlyuk tömör marad, a {{ui:shell.openWallSupportFree}} pedig támasz nélküli nyomtatást biztosít.

Bővebben: [Tojás](chapter:shapes#tojas)

### Hogyan módosítom a szöveget, miután hengerre tekertem?

A tekerés a szöveget hálóvá égeti, így a szövegbeállításai megszűnnek, és már nem szerkeszthető. Vonja vissza a tekerést a {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]) gombbal, módosítsa a lapos szöveget, és tekerje fel újra ugyanazzal az átmérővel; az előzménynézet messzebbre is visszanéz. Biztonság kedvéért tekerés előtt duplikálja a lapos szöveget, és rejtse el a másolatot: így mindig visszatérhet hozzá.

Bővebben: [Hengerre tekerés](chapter:shapes#hengerre-tekeres)

### Nem találok egy alkatrészt. Hol van?

Valószínűleg messze a lemez mellett fekszik. Nyisd meg az objektumlistát ({{ui:editor.tool.showOutliner}} vagy [[Ctrl]]+[[Shift]]+[[O]]), kattints az alkatrészre, és nyomd meg az [[F]] billentyűt: a nézet odaugrik, bármilyen messze van. Ha vissza akarod hozni a lemezre, a beállításaiban a(z) {{ui:inspector.position}} résznél írj 0-t a(z) {{ui:prop.positionX}} és {{ui:prop.positionY}} mezőbe. Ha a neve melletti szem át van húzva, az alkatrész csak rejtett; a szemre kattintva újra megjelenik.

Bővebben: [Az objektumlista](chapter:select-and-arrange#the-object-list)

### Hogyan írjak be mértékegységet vagy százalékot egy méretmezőbe?

Minden hosszúságmező elfogad mértékegységet a szám után (`mm`, `cm`, `m`, `in` vagy `"`, `ft` vagy `'`, `stud`), és átváltja a mező egységére – hüvelyktörtekkel (`1 5/8 in`), több egységgel (`1 ft 2 in`) és összegekkel (`1 in + 3 mm`) együtt. A szélességnél, a hosszúságnál, a magasságnál és az átmérőnél a százalék az aktuális értékre vonatkozik: a `50%` megfelezi, a `110%` egytizeddel növeli, és a `(40+10)%` is működik. A százalékjelet tartalmazó összeg (például `10+10%`) változatlan marad, mert jelenthet 10,1-et vagy 11-et – írj helyette `110%`-ot vagy `10*1.1`-et.

Bővebben: [Formák](chapter:shapes#az-alakzat-beallitasai)

### Hogyan teszek egy szöveget vagy alkatrészt egy másik alkatrészre?

Jelöld ki, és nyomd meg a [[C]] billentyűt, vagy kattints rá jobb gombbal, és válaszd ezt: {{ui:contextMenu.carry}}. Ekkor követi az egérmutatót, és ráfekszik az alatta lévő lapra, egy doboz aljára vagy egy ferde lapra is, mint a Cruise a Tinkercadben. Egy kattintás leteszi, az [[Esc]] ott hagyja, ahol volt. A(z) {{ui:editor.tool.layFlat}} mást csinál: úgy forgatja el az alkatrészt, hogy a lap, amelyre kattintasz, a munkasíkon feküdjön.

Bővebben: [Lapra fektetés](chapter:select-and-arrange#lapra-fektetes)

### Hogyan süllyesztek egy szöveget síkba egy másik alkatrészbe?

Helyezd el a szöveget úgy, hogy olyan mélyen nyúljon az alkatrészbe, amilyen mélyen be akarod süllyeszteni, a teteje pedig a felülettel egy síkban legyen. Jelöld ki a szöveget és az alkatrészt, kattints a {{ui:editor.tool.cutOut}} gombra, hagyd a {{ui:cutOut.clearance}} értékét 0-n, és kattints a {{ui:cutOut.apply}} gombra: az alkatrész a betűk alakú zsebet kap, a szöveg pedig síkban marad benne, önálló testként, amelyet más színűre festhetsz vagy más filamentből nyomtathatsz. Egy logó vagy bármely más tömör test ugyanígy működik.

Bővebben: [Egy test kivágása egy másikból](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Van lista az összes alakzatról és a beállításaikról?

Igen. Az [alakzatkatalógus (PDF)](https://layerling.com/downloads/layerling-shapes-hu.pdf) a könyvtár minden alakzatát felsorolja az összes beállítással: a kezdőértékkel, a tartománnyal és a hatással. Minden kiadáskor újra elkészül.

Bővebben: [Minden alakzat egy pillantással](chapter:shapes#minden-alakzat-egy-pillantassal)

### Hogyan süllyeszthetek egy logót adott mélységig egy alkatrészbe?

Helyezd a logót, például egy vázlatot vagy importált SVG-t, az elé a felület elé, amelybe bele kell kerülnie, például egy fedél fölé; a kettőnek nem kell érintkeznie. Először a logót jelöld ki, aztán az alkatrészt, és kattints a(z) {{ui:editor.tool.punch}} gombra. Válaszd a(z) {{ui:punch.depthLimit}} opciót, állítsd be a(z) {{ui:punch.depth}} értékét, például 1 mm-re, és kattints a(z) {{ui:punch.apply}} gombra: az alkatrész lapos fenekű, logó alakú zsebet kap. A logó a helyén marad; töröld vagy rejtsd el, ha már nincs rá szükséged. Ha egy második színű darabnak kell a zsebbe kerülnie, állíts be egy {{ui:punch.clearance}} értéket, hogy beleilljen.

Bővebben: [Körvonal átütése egy testen](chapter:solids-and-holes#koervonal-atuetese-egy-testen)

### Hogyan építhetek hajótestet vagy repülőgéptörzset a keresztmetszeteiből?

Rajzolj meg minden keresztmetszetet (bordát) külön vázlatként vagy importáld SVG-ként, mindegyiket egyetlen körvonallal. Halmozd őket laposan egymás fölé, mindegyiket abba a magasságba, ahol a törzsben áll, jelöld ki mindet, legfeljebb tizenkettőt, és kattints a(z) {{ui:editor.tool.loftSketches}} eszközre. A beállításokban a(z) {{ui:inspector.loftSmooth}} egyetlen görbében vezeti át a falakat mindegyiken. Ezután forgasd el a kész testet, hogy lefektesd a törzset. Ha később módosítani akarsz egy keresztmetszetet, nyisd meg a testet a(z) {{ui:group.edit}} gombbal.

Bővebben: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#metszet)

### Hogyan készítek egy képből kirakót?

Tedd a képet mintaképként egy lapos lemez fölé, és kattints a kártyáján erre: {{ui:referenceImage.paint}}. Ezután jelöld ki a lemezt, és kattints erre: {{ui:editor.tool.jigsaw}}. A színek a darabokon maradnak; több színhez 3MF-be exportálj.

Bővebben: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#kirako)

### Ki tudom nyomtatni az alakzattárat?

Igen. A(z) [Minden alakzat egy pillantással](chapter:shapes#minden-alakzat-egy-pillantassal) szakasz minden alakzatot felsorol a saját szakaszában, képpel és névvel. A felette lévő gomb önállóan kinyomtatja az áttekintést vagy PDF-be menti, minden alakzat alatt egy vonallal a saját jegyzeteid számára.

Bővebben: [Minden alakzat egy pillantással](chapter:shapes#minden-alakzat-egy-pillantassal)

### Hogyan állíthatok be két összecsavarozott alkatrészt úgy, hogy szorosra húzva egy vonalba essenek?

Helyezd mindkét alkatrészt a munkasíkra pontosan úgy, ahogyan szorosra húzva állniuk kell, egy vonalba eső jelölésekkel és összeérő homlokfelületekkel. Jelöld ki mindkét részt, és futtasd a {{ui:inspector.matchThreads}} parancsot a tulajdonságpanelről, a helyi menüből vagy a parancskeresőből: a layerling az egyik menet {{ui:prop.threadStartAngle}} értékét úgy állítja be, hogy a teherviselő oldalak a holtjáték felvétele után pontosan felfeküdjenek. Egy rövid próbanyomat után finomhangold a {{ui:prop.threadStartAngle}} értékét a fennmaradó fokokkal, ha a nyomtatott felületek vagy az elefántláb kissé eltolja a megállási pontot.

Bővebben: [Menetek 3D nyomtatáshoz](chapter:threads-and-mechanics#menetek-3d-nyomtatashoz)

## Nyomtatás és exportálás

### STL, 3MF, OBJ vagy STEP: melyiket válasszam?

A nyomtatóhoz 3MF vagy STL. A 3MF minden testet névvel és színnel ellátott részként őriz meg; az STL egyetlen háló egyetlen színben. Az OBJ is viszi a színeket. A STEP más CAD-programoknak való: a pontos geometriát tartalmazza a lekerekítésekkel és letörésekkel együtt.

Bővebben: [Exportálás](chapter:files-and-saving#exportalas)

### Miért tízszer nagyobb vagy kisebb az STL-em?

Az STL fájlban nincs mértékegység, csak számok. A layerling milliméterben írja őket. Az a program, amely centiméternek olvassa, tízszer nagyobbnak mutatja a modellt. Importáláskor ott válaszd a millimétert, vagy exportálj 3MF-et, amely megadja az egységét. Ha a 3MF is túl nagy, ellenőrizd a mértékegységet a layerlingben: {{ui:scale.centimeters}} beállítással a {{ui:workspace.title}} alatt a 10 valójában 100 mm. Ha egy program a számokat hüvelykként olvassa, a modell 25,4-szer túl nagy lesz: egy 3,5 hüvelyk (88,9 mm) magas alkatrész kb. 90 hüvelykesként érkezik. Ott is millimétert válassz.

Bővebben: [Exportálás](chapter:files-and-saving#exportalas)

### A 3MF-em a szeletelőben egy lapon nyílik meg. Hogyan kapok minden darabnak külön lapot?

A layerling 3MF-je nem hordoz saját lapokat: a Bambu Studio és az OrcaSlicer a lapokat csak a projektbeállításokkal együtt olvassa be egy 3MF-ből, ezek viszont felülírnák a saját nyomtató-, filament- és folyamatprofilodat, ezért az export kihagyja őket. A fájl megnyitása után nyomd meg a szeletelőben az **Arrange** (A) gombot: a nyomtatótér nagy részét kitöltő darabok egyenként kerülnek egy lapra. Vagy válaszd exportáláskor a {{ui:export.plates}} alatt a {{ui:export.platesEach}} lehetőséget: kapsz egy ZIP-et tárgyasztalonként egy 3MF-fel, vagy a(z) {{ui:export.saveToShared}} gombbal az egyes fájlokat a szervermappában.

Bővebben: [Exportálás](chapter:files-and-saving#exportalas)

### Tervezhetek a nyomtatóm tárgyasztalánál nagyobb dolgot?

Igen: a {{ui:workspace.title}} ablakban, a {{ui:workspace.workplane}} részben a {{ui:workspace.size}} lista 2000 × 2000 mm-ig terjed, a {{ui:workspace.width}} és a {{ui:workspace.length}} mezőbe pedig legfeljebb 5000 mm-t írhatsz. Nyomtatáshoz először készíts másolatot a kezdőlapon, a terv menüjében: {{ui:dashboard.openCopy}}, mert a következő lépések széthúzzák az alkatrészeket. A másolatban ugyanitt, a {{ui:workspace.printer}} mezőben válaszd ki a nyomtatódat: ekkor minden tárgyasztal akkora lesz, mint a nyomtatódé. A túl nagy alkatrészt jelöld ki, és vágd szét a {{ui:editor.tool.split}} eszköz {{ui:split.modeFit}} módjával. Ezután kijelölés nélkül kattints a {{ui:editor.tool.buildPlates}} gombra, majd a sávban az {{ui:plates.arrange}} gombra; ami nem fér el egy tárgyasztalon, a helyén marad, a [[D]] pedig leteszi a kijelölt, levegőben lógó alkatrészeket.

Bővebben: [Tárgyasztalok](chapter:view-and-workplane#targyasztalok)

### Hogyan jutnak el a színeim a szeletelőbe?

Exportálj 3MF-et. Minden test megtartja a színét, a több színnel festett testnél pedig a festés a lapokon marad. A Bambu Studio és az OrcaSlicer megnyitáskor megkérdezi, hogyan rendelje a színeket a filamentjeidhez. Minden test a színe filamentjével érkezik, amelyet a szeletelőben módosíthatsz; a több színű test lapjai a filamentjeikkel is ki vannak festve, így az OrcaSlicer és a rá épülő szeletelők is átveszik ezeket a színeket. Az exportablak a {{ui:export.colors.title}} alatt mutatja a színeket, abban a sorrendben számozva, ahogy a szeletelő 1., 2., 3. … filamentet csinál belőlük: ha a nyomatban felcserélődnek a színek, nézd meg, melyik szám melyik filamentet kapta. Két majdnem egyforma szín mégis két filament lesz; a {{ui:export.colors.merge}} eggyé teszi őket.
Bármely két másik színt a {{ui:export.colors.combine}} alatt vonhatsz össze: válaszd ki a megszűnő színt és azt, amivé válik. Így eltűnik az a szín is, amelyet szinte mindenhol átfestettél, de az utolsó morzsái mégis külön filamentet kaptak.
Egy már megnyitott Bambu Studio projektbe importálod a 3MF-et? Ekkor a Bambu Studio megtartja a projekt filamentjeit, és a festett felületeket a fájl számaival festi: a fájlban 2-es filamentként szereplő rózsaszín a projekt 2-es filamentjére kerül. Ezért az exportálás ablakában minden színhez válaszd ki annak a filamentnek a számát, amelyen a nyomtatódban van. A terv megjegyzi ezeket a számokat; az a szám, amelyet egyik szín sem kap, a fájlban nem használt filament lesz, és a(z) {{ui:export.colors.renumber}} visszaállítja a színek sorrendjét.

Ha a szeletelője, például a Creality Print, nem veszi át a különálló testek színeit, jelölje ki az összes alkatrészt, kattintson a {{ui:editor.tool.group}} gombra, kapcsolja be a {{ui:inspector.multicolor}} beállítást ([[Shift+M]]), és exportálja újra 3MF-ként. Ha lapos színrétegek vannak egymáson, inkább hagyja őket külön testekként vagy kötegként: csoportnál a szín a szeletelőben átütheti az alatta lévő rétegeket. Az STL soha nem tárol színeket; a PrusaSlicer 2.9 beolvassa a 3MF festett színeit (legfeljebb 15 színt), míg a Cura figyelmen kívül hagyja a 3MF színeket, és rétegmagasság szerinti színváltást vagy színenként külön fájlokat igényel.

Bővebben: [Festés több színben](chapter:shapes#festes-toebb-szinben)

### Hogyan nyomtatok két anyagot, például TPU-t és PETG-t úgy, hogy összetartsanak?

Kapcsold be a szeletelőben a **beam interlocking** (gerendás összekapcsolás) beállítást: ahol a két filament összeér, mindkettőből gerendákat nyomtat a másikba, és néhány rétegenként megváltoztatja az irányukat. Az OrcaSlicer, a Bambu Studio és a PrusaSlicer 2.9 tudja; alapból ki van kapcsolva. A layerlingből ehhez két, hézag nélkül érintkező test kell: vágd ketté az alkatrészt a {{ui:editor.tool.split}} eszközzel, a {{ui:split.connectors}} beállítása {{ui:split.connectors.none}} legyen, adj mindkét félnek saját színt, és exportálj 3MF-et. A szeletelőben hagyd meg mindkettőt egyetlen objektum részeként. Ha maga a modell is tartsa őket, válaszd inkább ezt: {{ui:split.connectors.dovetail}}, állítsd a {{ui:split.connectorClearance}} értékét 0-ra, és kapcsold ki ezt: {{ui:split.dovetailChamfers}}. Előbb nyomtass egy kis próbadarabot, mert nem minden anyagpár tart egyformán jól.

Bővebben: [Kettévágás](chapter:solids-and-holes#kettevagas)

### Nem illenek egymásba az alkatrészeim. Mekkora hézag kell nekik?

Általában 0,2–0,4 mm, a nyomtatótól függően. Az illesztési próba megméri: nyomtasd ki a hét lyukas kis lapot, keresd meg a legszűkebb lyukat, amelyben a csap még forog, és ezt az értéket add meg a nyomtatód hézagaként. Az új fedelek, fecskefarkak és menetek ezután ebből indulnak ki. Ha az alkatrészek a tervedben már egymásban vannak, kattints a párra a {{ui:editor.tool.clearance}} listájában, majd erre: {{ui:fitPiece.make}}. Csak az a hely készül el két kis darabként, amelynek illeszkednie kell; ezeket nyomtasd ki először.

Bővebben: [A nyomtatód hézaga: az illesztési próba](chapter:printing#a-nyomtatod-hezaga-az-illesztesi-proba)

### Az építőkockáim túl szorosak vagy túl lazák. Hogyan találom meg a megfelelő illesztést?

Jelölj ki egy kockát, és a beállításaiban kattints erre: {{ui:workspace.fitTestMake}}. Tizenkét kis kocka kerül a tálcára, mindegyik más illesztéssel, a számával az elején. Nyomtasd ki, és próbáld ki őket a meglévő kockáidon. Írd be a legjobban tartó kocka számát egy kocka {{ui:brick.play}} mezőjébe, és kattints erre: {{ui:brick.playForAll}}. A terv minden kockája ezt az illesztést kapja, és az új kockák ezzel indulnak. A zárolt és a csoportban lévő kockák megtartják a sajátjukat. Ha alul egy másik szám tart jobban, kapcsold be ezt: {{ui:brick.playUnderOwn}}, és írd be ide: {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Ha a kockák ott válnak le, ahol csak a szélük ül bütykökön, növeld ezt: {{ui:brick.wall}}.

Bővebben: [Építőkockák](chapter:shapes#epitokockak)

### A csavarom a nyomtatott anyába illik, de a menetes furatba nem. Miért?

A {{ui:thread.bore}} ugyanúgy van kivágva, mint az {{ui:thread.nut}}, de saját beállításai vannak, és nem veszi át az anyáét. A legegyszerűbb: kettőzd meg a jó anyát, állítsd a {{ui:inspector.threadRole}} mezőt erre: {{ui:thread.bore}}, így a {{ui:prop.clearance}} és a tengelyirányú hézag megmarad, majd add meg a hosszt. Ezután használd az alkatrészen a {{ui:editor.tool.ungroup}} gombot, cseréld a régi menetet erre, majd újra a {{ui:editor.tool.group}} gombot. A vastag alkatrészen átmenő menet hosszabb, mint az anyában, és nehezebben forog; ha még mindig elakad, adj 0,1 mm-t a {{ui:prop.clearance}} értékhez.

Bővebben: [Menetek 3D nyomtatáshoz](chapter:threads-and-mechanics#menetek-3d-nyomtatashoz)

### Ellenőrizhetem a mozgó alkatrészeket nyomtatás előtt?

A layerling nem szimulál mozgást, csuklókat vagy áramlást, de az alkatrészeket állásonként ellenőrizheted. A(z) {{ui:editor.tool.clearance}} minden párnál megmutatja, hogy az alkatrészek átfedik vagy érintik-e egymást, vagy túl szorosan állnak-e. Forgó alkatrésznél tedd a forgatási pontot a tengelyre ezzel: {{ui:editor.tool.rotationPivot}}, írj be egy szöget itt: {{ui:inspector.rotation}}, majd ellenőrizd újra. Így csak azokban az állásokban találod meg az ütközéseket, amelyeket kipróbálsz.

Bővebben: [Hézag ellenőrzése](chapter:measuring-and-notes#hezag-ellenorzese), [Forgatás és a forgatási pont megadása](chapter:select-and-arrange#forgatas-es-a-forgatasi-pont-megadasa)

### Hogyan ellenőrizhetem nyomtatás előtt, hogy a fedél illik-e a dobozára?

Jelöld ki a fedelet vagy a dobozát, és kattints a(z) {{ui:editor.tool.clearance}} gombra. A(z) {{ui:editor.tool.lid}} eszközzel készült fedél saját sort kap, akkor is, ha a doboz mellett fekszik: az ellenőrzés gondolatban zárva a dobozra teszi, és megmutatja a legszűkebb rést oldalt. Ha a fedél nem megy rá, pirossal jelenik meg, ami útjában van. Ha a rés túl szűk, készítsd el újra a fedelet nagyobb {{ui:lid.gap}} értékkel. A csavaros, bajonettzáras, becsúsztatható, zsanéros, záras, pántos vagy felosztott fedelek {{ui:clearance.kind.unchecked}} jelzéssel szerepelnek a listában; ezekhez nyomtass egy kis próbapárt.

Bővebben: [Hézag ellenőrzése](chapter:measuring-and-notes#hezag-ellenorzese)


### Hogyan módosítsak egy fedelet, miután már megváltoztattam a dobozt?

Jelöld ki a dobozt vagy a csoportot, amelyben van, és nyisd meg újra a {{ui:editor.tool.lid}} eszközt: a panel a fedél beállításaival indul. Változtasd meg, amit szeretnél, például a {{ui:lid.slideSide}} beállítást, és kattints a {{ui:lid.apply}} gombra: a fedél a helyén frissül, a lyukak és más részek megmaradnak, és nem készül második fedél. Csak ha magának a doboznak a csoportját is felbontod, készül új fedél.

Bővebben: [Fedél nyitott testhez](chapter:edges-and-hollowing#fedel-nyitott-testhez)

### Fedélzsanérok és zárak: melyiket válasszam?

A {{ui:lid.hingeStyle}} zsanérjai közül a {{ui:lid.hingeStyle.outside}} nyílik a legszélesebbre és támogatja a csap nélküli {{ui:lid.hingeSnap}} pattintást meg az osztott fedeleket, a {{ui:lid.hingeStyle.flush}} a falba rejti a zsanért (kb. 140°-ig nyílik), a {{ui:lid.hingeStyle.pivot}} pedig oldalsó csapokon fordítja a süllyesztett fedelet (kb. 95°). Kis doboznál a(z) {{ui:lid.hingeDots}} nem igényel csapot, ami eltörhetne: két bütyök pattan be a fedélbe. A {{ui:lid.latchStyle}} zárak közül a {{ui:lid.latchStyle.draw}} szorít legerősebben ({{ui:lid.gasket}} mellé ideális), a {{ui:lid.latchStyle.snap}} külön alkatrészek nélkül közvetlenül a fedélre nyomtatódik, a kapcsok pedig {{ui:lid.latchInPlace}} opcióval egyben is nyomtathatók. Ha PLA-ból nyomtatsz és gyakran nyitod a dobozt, válaszd a {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} vagy {{ui:lid.latchStyle.hook}} megoldást, ahol nem hajlik a műanyag.

Bővebben: [Fedél nyitott testhez](chapter:edges-and-hollowing#fedel-nyitott-testhez)

### Miért mondja a layerling, hogy egy alkatrész nem fér el a nyomtatóban?

Az alkatrész túlnyúlik a tárgyasztal szélén, vagy magasabb, mint amit a kiválasztott nyomtató nyomtatni tud. Ez csak egy figyelmeztetés, és bezárható. Válaszd ki a nyomtatódat a beállításokban, vagy vágd szét a túl nagy alkatrészt ezzel: {{ui:editor.tool.split}}. Ha nem kéred az üzenetet, kattints benne erre: {{ui:status.bedOverhangOff}}.

Bővebben: [Ha valami nem fér el](chapter:printing#ha-valami-nem-fer-el)

### Hogyan illeszthetek és oszthatok fel egy Gridfinity alaplapot a fiókomhoz és a nyomtatómhoz?

Válaszd ki a nyomtatódat a {{ui:workspace.title}} ablakban, kapcsold be a {{ui:prop.gridfinityLargePlate}} opciót (akár 16 × 16 egységig), és add meg a fiók belső méretét a {{ui:prop.gridfinityDrawerWidth}} és {{ui:prop.gridfinityDrawerDepth}} mezőkben: a layerling teljes 42 mm-es egységekkel és tömör kerettel tölti ki, 0,5 mm játékkal. Ezután kattints az {{ui:inspector.gridfinitySplit}} gombra, amely a cellavonalak mentén a legkevesebb nyomtatható darabra vágja, {{ui:prop.gridfinitySwallowtail}} ékekkel, {{ui:prop.gridfinityClipNotches}} kapcsokkal vagy külön alkatrész nélküli {{ui:prop.gridfinityPuzzle}} fülekkel összeillesztve. Jelöld be az {{ui:inspector.gridfinitySplitOwnPlates}} opciót, hogy minden darab saját tárgyasztalra kerüljön, valamint ahol elérhető, a {{ui:inspector.gridfinitySplitStaggered}} vagy {{ui:inspector.gridfinitySplitStrips}} kapcsolót.

Bővebben: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Miért lóg be felül a nyomat oldalán lévő lyuk?

A vízszintes lyukat felül át kell hidalni, és ott a filament belóg. A felül csúcsos lyuk ezt elkerüli, mert minden réteg az alatta lévőn nyugszik. Egyetlen lyukhoz add hozzá a(z) {{ui:shape.teardrop}} alakzatot, tedd kivágássá, és csoportosítsd az alkatrésszel. Sok lyukhoz nyisd meg a(z) {{ui:holePattern.title}} eszközt, és a(z) {{ui:holePattern.form}} alatt válaszd a(z) {{ui:holePattern.form.teardrop}} elemet.

Bővebben: [Csepp alakú lyuk](chapter:threads-and-mechanics#csepp-alaku-lyuk)

### Hogyan tehetek erősebbé egy vékony csapot vagy csavarlyukat?

Egy vékony csap gyakran ott törik le, ahol az alkatrésszel találkozik, mert a szeletelő falai ott véget érnek, és csak a kitöltés folytatódik. Az alkatrész belsejében lévő nagyon keskeny rések segítenek: a szeletelő plusz falakat tesz köréjük, kívülről pedig semmi sem látszik. Csap esetén adj hozzá két 0,3 mm vastag {{ui:shape.box}} alakzatot, keresztezd őket a csap közepén, és engedd őket körülbelül 10 mm-re felfelé a csapba és ugyanennyire lefelé az alkatrészbe. Tedd mindkettőt lyukká, és csoportosítsd őket a csappal és az alkatrésszel. Csavarlyuk köré tegyél egy 0,3 mm falvastagságú {{ui:shape.tube}} alakzatot, tedd lyukká, és csoportosítsd ezt is. Hagyj körülbelül 0,8 mm anyagot a rés és a külső felület vagy a csavarlyuk között, ez egy 0,4 mm-es fúvóka két vonala. A réseknek belül zárva kell maradniuk: minden felület előtt legalább 1 mm-rel érjenek véget, mert egy teljesen átmenő cső laza hüvelyt vág ki az alkatrészből. Az, hogy milyen szélesnek kell lennie egy résnek, a szeletelőtől és a fúvókától függ, ezért előbb nézd meg a réteg-előnézetet. Ha ott nem jelennek meg plusz falak, tedd a réseket egy kicsit szélesebbre.

Bővebben: [Csoportosítás](chapter:solids-and-holes#csoportositas)

### Miért figyelmeztet az öntőforma-eszköz alámetszésekre, és mit tehetek?

Alámetszés ott keletkezik, ahol a minta az osztóvonal felett szélesebb, mint alatta, így a merev öntvény nem jön ki a merev formából. A {{ui:editor.tool.mold}} pirossal jelöli az alámetszéseket, a {{ui:mold.direction.auto}} pedig a legkevesebb alámetszéssel járó nyitási irányt választja ({{ui:mold.direction.free}} móddal szabadon is dönthető). Ha a {{ui:mold.kind.twoPart}} így is beszorul, told a {{ui:mold.parting}} vonalat a legszélesebb részre, forgasd el a mintát, minden oldalról bemélyedő formánál válts {{ui:mold.pieces.four}} módra, vagy válassz rugalmas szilikonformát ({{ui:mold.kind.box}} vagy {{ui:mold.kind.skin}}).

Bővebben: [Öntőformák és matricák](chapter:edges-and-hollowing#oentoformak-es-matricak)

## A layerlingről

### Hogyan készül a layerling, és mennyibe kerül?

A layerlinget teljes munkaidőben fejlesztik, minden nap, MI-ügynökökkel együtt. Az egyik ügynök elkészít egy módosítást, más ügynökök függetlenül megnézik, hibákat keresnek benne és tesztelik, majd visszakerül az elsőhöz javításra. Ez sok körön át megy oda-vissza, és minden kör sokáig tart, mert minden lépést alaposan ellenőriznek, mielőtt bármi kikerülne. A layerlingbe mások által készített modulok pontosan ugyanezeken az ellenőrzéseken mennek át, ahogy a felhasználók hibabejelentései és pull requestjei is: az MI mindezen dolgozik.

A layerling ingyenes, nem kér fiókot, és ingyenes is marad. Elkészíteni viszont nem ingyen lehet: a mögötte álló MI-ügynökök havonta sok pénzbe kerülnek, és a layerling teljes munkaidős munka, amelyből a fejlesztőnek meg is kell élnie. Egy [kis adomány](support:) segít mindezt kifizetni: az MI munkáját, a szervert és a fejlesztő idejét.

Bővebben: [Saját üzemeltetés](chapter:offline-and-install#sajat-uezemeltetes)

### Ingyenes a layerling, és eladhatom, amit benne tervezek?

A layerling az AGPL-3.0 licenc alatt kiadott szabad szoftver, fiók nélkül. A licenc a programra vonatkozik: aki módosítja a layerlinget, és hálózaton keresztül mások rendelkezésére bocsátja, annak a forráskódot is elérhetővé kell tennie. Az általad készített modellekre nem szab feltételeket. Az importált betűtípusok és modellek megtartják a saját licencüket.

Ha szeretnéd támogatni a projektet, egy [kis adomány](support:) segít a szerver és a fejlesztés költségeiben. Önkéntes, és a layerlingben semmi sem függ tőle.

Bővebben: [Saját üzemeltetés](chapter:offline-and-install#sajat-uezemeltetes)

### Használhatom a layerlinget egy iskolai osztállyal?

Igen. A layerling.com oldalon vagy offline alkalmazásként telepítve az osztály fiókok és bejelentkezés nélkül kezdheti a munkát; a(z) {{ui:workspace.simpleMode}} (`?mode=simple`) szűkíti az eszköztárat a fiatalabb tanulóknak, a(z) {{ui:workspace.classicLook}} a Tinkercad rácsát és megvilágítását adja, a kiinduló `.lyl` fájlok pedig lépésről lépésre követhető [jegyzeteket](chapter:measuring-and-notes#notes) és [{{ui:editor.attachments}}](chapter:files-and-saving#attachments) elemeit vihetik magukkal. Ha iskolai hálózaton vagy felhőszerveren saját magad üzemelteted a layerlinget, a `LAYERLING_SHARED_PROJECTS_DIR` a `LAYERLING_NEW_DESIGNS_ON_SERVER=always` beállítással minden tervet a szerveren tart, a diákok a sablonokat a(z) {{ui:dashboard.openCopy}} paranccsal nyithatják meg, a Basic Auth vagy iskolai SSO mögötti `LAYERLING_USER_HEADER` pedig minden tanulót külön `.users/<user>/` mappába választ el a szerveren.
A `LAYERLING_TEACHERS` beállításban megnevezett tanárok ezen felül egy {{ui:shared.studentsFolder}} mappát is látnak, és minden tanuló tervét másolatként nyitják meg, a tanuló fájljának módosítása nélkül.

Bővebben: [A layerling használata iskolákban és tanórákon](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Hogyan jelenthetek hibát, vagy kérhetek valamit?

A láblécben lévő {{ui:editor.bugReport}} egy ZIP-et ment a tervvel és egy rövid szöveggel a verzióról, a webcímről és a böngészőről; személyes adat nincs benne, de saját példány esetén annak a webcíme szerepel benne. Csatold a fórumon vagy a GitHub beszélgetéseiben. Mindkét helyen szívesen látják a kérdéseket és kéréseket.

Bővebben: [Hiba jelentése](chapter:files-and-saving#hiba-jelentese) és [Segítség és visszajelzés](chapter:offline-and-install#segitseg-es-visszajelzes)

### Honnan tölthetem le a layerling logóját?

A képjel, a szóvédjegy világos és sötét háttérre, valamint az alkalmazásikon SVG-ként, átlátszó PNG-ként és egyetlen ZIP-archívumban is letölthető a [logók oldaláról](/logos.html?lang=hu). Nyugodtan használd őket a layerlingről szóló videókban, útmutatókban, cikkekben vagy fórumbejegyzésekben. Ugyanott profilbannerek is vannak, például a MakerWorldhöz, és „Made in layerling.com” jelvények a modellfotók sarkába.

Bővebben: [Segítség és visszajelzés](chapter:offline-and-install#segitseg-es-visszajelzes)
