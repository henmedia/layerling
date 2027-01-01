---
title: Pohled a pracovní rovina
summary: Pohyb ve scéně, kolmé pohledy a umísťování nových tvarů na libovolnou plochu.
---

## Pohyb ve scéně

Ovládání myší:

| Ovládání | Výsledek |
| --- | --- |
| tažení pravým tlačítkem | otáčení pohledu |
| kliknutí pravým tlačítkem | na tělese nabídka nejčastějších příkazů: duplikování, plné těleso/výřez, sloučení, skrytí, zamknutí, smazání a další; na prázdném místě vložení a výběr všeho |
| tažení prostředním tlačítkem | posun pohledu |
| kolečko | přiblížení a oddálení |
| [[Ctrl]] / [[Cmd]] a tažení levým tlačítkem | také posun pohledu (na trackpadu MacBooku podržte [[Cmd]], stiskněte a táhněte); na Macu podržení Control místo toho otáčí pohledem, protože Control-klik je pravé kliknutí Macu |
| dvojklik na prázdné místo pracovní roviny nebo mimo podložku | posune pohled tak, aby to místo bylo uprostřed; pohled se pak otáčí kolem něj |
| pravé tlačítko, pak {{ui:contextMenu.centreView}} | posune pohled tak, aby místo pod ukazatelem, na tělese nebo na pracovní rovině, bylo uprostřed; pohled se pak otáčí kolem něj |

Toto je výchozí rozložení tlačítek layerlingu; pomocí {{ui:workspace.mouseScheme}} v nastavení je přepnete na styl Fusion, SolidWorks nebo vašeho sliceru (viz níže).

Rychlost přiblížení nastavuje {{ui:workspace.zoomSpeed}} v části {{ui:workspace.controls}}: posuvník má rozsah 1 až 14, výchozí je 5. Ovlivňuje kolečko, trackpad, dva prsty na dotykové obrazovce a přibližování tažením; tlačítka a klávesy [[+]] a [[−]] přibližují vždy stejnými malými kroky. Jeden zub kolečka myši přibližuje stejně v každém prohlížeči, trackpad přibližuje podle délky tahu. Hned pod ním {{ui:workspace.panSpeed}} nastavuje, jak rychle pohled při posouvání sleduje myš: posuvník od 1 do 9; na výchozí hodnotě 5 zůstává uchopený bod pod kurzorem.

**Tlačítka myši jako ve sliceru.** Pokud jste zvyklí na Bambu Studio nebo OrcaSlicer, nastavte v nastavení, v {{ui:workspace.controls}}, {{ui:workspace.mouseScheme}} na {{ui:workspace.mouseSchemeSlicer}}. Tažení levým tlačítkem po prázdném místě pak otáčí pohled, pravé tlačítko ho posouvá jako prostřední a Shift s tažením levým kreslí výběrový rámeček. Tažení tělesa ho stále posouvá a krátké kliknutí pravým stále otevře nabídku. V náčrtu posouvá pohled i pravé tlačítko.

**Tlačítka myši jako ve vašem CAD programu.** Vlastní rozložení layerlingu je stejné jako v Tinkercadu a Onshape: pravé tlačítko otáčí pohled, prostřední ho posouvá. S volbou {{ui:workspace.mouseSchemeFusion}} prostřední tlačítko pohled posouvá, se Shiftem ho otáčí a s Ctrl a Shiftem přibližuje a oddaluje. S volbou {{ui:workspace.mouseSchemeSolidWorks}} prostřední tlačítko pohled otáčí, s Ctrl ho posouvá a se Shiftem přibližuje a oddaluje. Tažením nahoru se přiblížíte, tažením dolů oddálíte. Pravé tlačítko otáčí pohled v obou případech, kolečko přibližuje jako vždy a levé tlačítko vybírá a přesouvá. Náčrt leží naplocho, proto ho prostřední tlačítko vždy posouvá.

**3D myš.** SpaceMouse nebo jiná 3D myš otáčí, posouvá a přibližuje 3D pohled: odtlačte čepičku od sebe pro přiblížení, posuňte ji pro posun pohledu, nakloňte ji dopředu nebo dozadu pro naklonění pohledu a otočte ji pro otočení pohledu. Pohled přitom zůstává vždy vodorovný, takže naklonění čepičky doleva nebo doprava jím nepohybuje. V nastavení, v {{ui:workspace.controls}}, klikněte na {{ui:workspace.spaceMouseConnect}} a vyberte zařízení v okně, které prohlížeč otevře; volbu si zapamatuje, takže to stačí udělat jednou. Funguje to v Chrome a Edge, které k takovým zařízením mají přístup; Firefox a Safari ne. Pokud je některý směr obráceně, zaškrtněte ho pod tlačítkem: posun do stran, posun nahoru a dolů, přiblížení, náklon nebo otočení. Některé 3D myši prohlížeč najde i jako herní ovladač; layerling si takovou myš pak převezme sám, jakmile pohnete hlavicí, bez kliknutí na {{ui:workspace.spaceMouseConnect}} po restartu. Myš převzatá jako herní ovladač si pamatuje zaškrtnuté směry zvlášť od těch, které platí po {{ui:workspace.spaceMouseConnect}}, protože některá zařízení tam běží obráceně; řádek pod políčky říká, kdy se myš čte tímto způsobem. Jak rychle pohybuje pohledem, nastavíte posuvníkem {{ui:workspace.spaceMouseSpeed}} pod políčky; {{ui:workspace.zoomSpeed}} a {{ui:workspace.panSpeed}} platí jen pro běžnou myš.

**3D myš přes 3DxWare.** S 3DxWare, ovladačem od 3Dconnexion, funguje 3D myš v každém prohlížeči, i ve Firefoxu a Safari. Zaškrtněte {{ui:workspace.spaceMouse3dx}} v části {{ui:workspace.controls}}; ve Firefoxu a Safari je zaškrtnuto od začátku. Řádek pod tím říká, zda byl 3DxWare nalezen; pokud běží, ale nalezen nebyl, otevřete jednou stránku uvedenou v tom řádku a přijměte její certifikát. Dokud je 3DxWare připojen, pohybuje pohledem on a myš se navíc nečte ostatními způsoby. Obrácené směry a {{ui:workspace.spaceMouseSpeed}} působí navíc k vlastnímu nastavení 3DxWare; obrácené směry se pro tento způsob ukládají zvlášť. Tlačítka myši mohou spouštět příkazy layerlingu: nastavte je v nastavení 3DxWare u položky Layerling, kde se nabízejí příkazy panelu nástrojů a pohledy, například pohled shora. Vlastní tlačítka pohledů 3DxWare otáčejí pohledem jako orientační krychle. Když je s pohybem něco špatně, pomůže {{ui:workspace.spaceMouseReport}} na stejném místě: stiskněte {{ui:workspace.spaceMouseReportRecord}}, 10 sekund hýbejte myší, pak {{ui:workspace.spaceMouseReportSave}} a soubor připojte k hlášení chyby, jednou nahraný se zaškrtnutým {{ui:workspace.spaceMouse3dx}} a jednou bez. V nastavení 3DxWare pro Layerling je pro práci na dílech správný režim navigace Object Mode: ostatní režimy prolétávají kamerou scénou a mohou být příliš rychlé. Když 3DxWare pohybuje pohledem příliš rychle, upozorní na to zpráva. Naklánění pokračuje přes nejvyšší bod; se zaškrtnutým {{ui:workspace.spaceMouseStopAtTop}} končí přímo shora a přímo zdola, jako s myší.

![Stránka Ovládání v nastavení, posunutá k 3D myši: „Hlášení problému“ říká, co bude v souboru, pod tím tlačítko Nahrát.](shot:space-mouse-report)

Na tabletu nebo telefonu dvěma prsty přibližujete a oddalujete a společným posunem prstů posouváte pohled. Jeden prst na prázdném místě otáčí pohledem a klepnutí tam zruší výběr; na tvaru nebo úchytu pracuje s modelem jako levé tlačítko myši. Chcete-li otáčet pohledem i prstem, který začíná na tvaru, zapněte {{ui:camera.touchRotate}} v liště pohledu. Volba se zobrazuje jen na dotykových zařízeních.

Grafický tablet s perem se chová jako myš: hrot zastupuje levé tlačítko, boční tlačítko pravé, tedy otáčení a místní nabídku. Tlačítkům tabletu lze v jeho ovladači přiřadit [klávesové zkratky](chapter:shortcuts) layerlingu.

**Na tabletu používejte pokud možno dotykové pero.** Jeho hrot je přesnější než prst a nezakrývá cíl. Snáze tak zasáhnete malé body, tenké čáry, úchyty náčrtu, měřicí body i hrany a delší práce je méně únavná. layerling sice pro prst zvětšuje oblast, ve které se tyto prvky dají zachytit, pero však zůstává přesnější. Platí to pro pero, které tablet rozpozná jako pero (S Pen, Apple Pencil a podobně); obyčejný stylus s gumovou špičkou se pro obrazovku počítá jako prst a není přesnější. Takové pero chytá úchyty u výběru jen tam, kde jsou, jako myš, ne už ze vzdálenosti prstu. Prstem nebo perem se posuvník pohne, jen když uchopíte jeho jezdec a táhnete do strany: tah, který začne jinde na liště, posune panel a hodnotu nechá, jak je.

Na tabletu není pravé tlačítko myši: podržte prst půl sekundy v klidu na tvaru nebo na prázdném místě a otevře se stejná nabídka jako po pravém kliknutí, na prázdném místě s volbou **Vybrat vše**. Volba **Vybrat více** ve stejné nabídce zastupuje na tabletu klávesu Shift: každé klepnutí na těleso ho pak přidá do výběru nebo z něj odebere, dokud neklepnete na prázdné místo nebo nestisknete [[Esc]]; prst na prázdném místě dál otáčí pohledem. Úchyty kolem vybraného tvaru lze prstem zachytit i z malého odstupu vedle nich.

### Orientační krychle

Krychle vlevo nahoře ukazuje směr pohledu. Kliknutí na její stranu přepne na pohled shora, zdola, zepředu, zezadu, zleva nebo zprava. Kliknutí na roh zobrazí šikmý pohled z tohoto rohu, kliknutí u hrany pohled mezi dvěma stranami. Místo pod ukazatelem se zvýrazňuje. Kolmé pohledy mají také klávesy [[1]] až [[6]]. Se [[Shift]] se navíc přiblíží výběr, stejně jako při [[Shift]]+[[F]].

Tažením krychle otáčíte pohledem jako pravým tlačítkem myši. Není-li nic vybráno, otáčejí pohledem i šipky: o 15° na stisknutí, se [[Shift]] o 90°, s [[Alt]] o 1°. Model se otáčí ve směru šipky, tedy [[→]] obrací přední stranu doprava a [[↑]] ji naklání vzhůru. S podrženou klávesou [[Ctrl]] šipky místo toho posouvají pohled po obrazovce: o desetinu obrazu na stisknutí, se [[Shift]] navíc o polovinu. Model se posouvá ve směru šipky. Při aktivním výběru šipky přesouvají objekty; pro otáčení nejprve klikněte na prázdné místo. Dotykem lze krychli otáčet jedním prstem i bez {{ui:camera.touchRotate}}.

Následující platí jen se zapnutou volbou {{ui:workspace.viewCubeLocksSideView}} v nastavení v části {{ui:workspace.appearance}}; na začátku je vypnutá. Kliknutí na stranu krychle nebo jedna z kláves [[1]] až [[6]] také uzamkne pohled na tuto stranu, aby šly díly zarovnat: strana se zobrazí naplocho, bez perspektivy, a pohled se už neotáčí; posouvání a zoom fungují dál. Ukazuje to zámek v rohu krychle. [[Esc]], kliknutí na zámek nebo na stejnou stranu znovu vrátí předchozí pohled. {{ui:camera.home}}, roh nebo hrana krychle, tažení krychle a šipky zámek také zruší, ale bez návratu.

### Lišta pohledu

U levého okraje je úzká lišta. Všechna její tlačítka shora dolů na jeden pohled; tlačítko nad tabulkou ji vytiskne na jeden list k počítači, nebo ji uloží jako PDF:

{{print-table}}

| | Tlačítko | Co dělá | Klávesa |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Celá scéna v zobrazení | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Přiblíží výběr; bez výběru celou scénu | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Přiblíží o krok | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Oddálí o krok | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Jeden prst otáčí pohledem, i na tvaru (jen dotykové obrazovky) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Které úchyty prst zasáhne: všechny, posun, velikost, otáčení nebo žádné (jen dotykové obrazovky) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Plochý pohled bez perspektivy, nebo zpět | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Druhý pohled ve vlastním okně |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Posuvníky, které posouvají pohled |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Skryje desku s mřížkou, aby šlo hledět zespodu |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Kolik se kreslí kolem modelu: poznámky, kóty, mřížka a další | [[V]] podržená ukáže vše |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Položí pracovní rovinu na plochu | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Náčrt z obrysu plochy, na kterou klepnete |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Náčrt z obrysu výběru |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Natočí pohled kolmo na pracovní rovinu | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Skryje pracovní rovinu na ploše (jen když není na svém obvyklém místě na základní desce) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Vrátí pracovní rovinu na základní desku (jen když tam není na svém obvyklém místě) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Rozřízne pohled, aby šlo nahlédnout dovnitř |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Měří mezi body a hranami |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Přiloží úhelník se stupnicí k rohu |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Měří úhel mezi body nebo plochami, nebo čáry vůči osám |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Umístí poznámku k návrhu | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Zobrazí nebo skryje poznámky a referenční body | [[Shift]]+[[N]] |

Některá tlačítka jsou jen tam, kde fungují: dvě pro prsty na dotykové obrazovce, druhý pohled na počítači a oko a šipka pracovní roviny, když rovina není na svém obvyklém místě na základní desce. Se zapnutým {{ui:workspace.measureBar}} stojí metr, úhelník a úhloměr místo toho ve vlastní liště (řez se tam přesune jen tehdy, když je lišta pohledu skrytá).

Podrobněji:

- {{ui:camera.home}} zobrazí celou scénu; klávesa [[Home]]; [[F]] to udělá také, když není nic vybráno.
- {{ui:camera.focusSelection}} přiblíží výběr ([[F]] nebo [[Shift]]+[[F]]); bez výběru zobrazí celou scénu, stejně jako [[F]].
- {{ui:camera.zoomIn}} a {{ui:camera.zoomOut}} mění přiblížení po krocích, stejně jako [[+]] a [[−]].
- {{ui:camera.orthographic}} zapne rovnoběžné promítání bez perspektivy. Rovnoběžné hrany zůstávají rovnoběžné, což usnadňuje měření a zarovnávání. Přepíná je i [[O]]; dalším kliknutím se vrátíte.
- {{ui:camera.secondView}} otevře druhý pohled na projekt ve vlastním okně, popsaném níže. Druhé kliknutí ho zavře.
- {{ui:camera.showScrollbars}} zobrazí posuvník u dolního okraje pohledu a druhý podél pravého okraje. Každý posuvník se zobrazí jen tehdy, když podložka nebo díl v jeho směru přesahuje pohled. Tažením posuvníku se pohled plynule posouvá, klik na šipku na jeho konci jím posune o kousek (podržením pokračuje) a klik vedle posuvníku o téměř celý pohled. Nic se neotáčí a na rozdíl od šipek na klávesnici posuvníky fungují i s vybraným dílem - šikovné zblízka u drobných detailů. Druhý klik je skryje; zda se návrh otevře s nimi, určuje {{ui:workspace.startWithScrollbars}} v nastavení. Tento prohlížeč si volbu navíc pamatuje.
- {{ui:camera.hideWorkplane}}, oko nad mřížkou, skryje podložku, aby bylo vidět spodní strany modelu. Mění pouze zobrazení; nové tvary stále dopadají na pracovní rovinu. Další kliknutí ji ukáže. S pracovní rovinou na ploše se jmenuje {{ui:camera.hideBuildPlate}} a skryje jen tiskovou podložku: pracovní rovina na ploše zůstane, má vlastní oko, {{ui:camera.hideFaceWorkplane}}. Je to také příkaz ve vyhledávání příkazů, takže ho může přepínat vlastní klávesa.
- {{ui:camera.placeWorkplane}}, měření vzdáleností a úhelník jsou samostatné nástroje popsané níže a v kapitole [Měření a poznámky](chapter:measuring-and-notes).

Malá šipka úplně nahoře lištu skryje, pokud překáží. Stejné tlačítko, když jím táhnete, přesune lištu kamkoli v editoru, i v náčrtu; dvojklik ji vrátí zpět. Stejně se za svůj titulek přesouvá 3D náhled rotovaného náčrtu.

{{ui:workspace.viewBarButtons}} v nastavení odebere z lišty tlačítka, která nikdy nepoužíváte: u každého tlačítka je zaškrtávací políčko a {{ui:workspace.ribbonShowAll}} vrátí všechna zpět. Klávesy a vyhledávání příkazů dál spouštějí to, co jste odebrali.

Když pohled není na lištu v jednom sloupci dost vysoký, postaví se lišta do dvou sloupců, aby žádné tlačítko nezmizelo pod spodním okrajem. Větší ovládací prvky ({{ui:workspace.toolbarSize}}) potřebují víc výšky; se zapnutým {{ui:workspace.measureBar}} je lišta o tři tlačítka kratší a zůstane v jednom sloupci i na nižším pohledu.

Projekt se otevírá s naposledy použitým úhlem, přiblížením a polohou pohledu. Pokračujete tak na stejném místě i po návratu na přehled projektů či zavření stránky. Pohled se přenáší také v souboru `.lyl`. Není součástí historie kroků zpět.

V každém projektu si také můžete uložit čtyři vlastní pohledy. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] nebo [[Shift]]+[[0]] uloží pohled přesně tak, jak je - úhel, polohu, přiblížení a kolmé či perspektivní zobrazení - pod tuto klávesu, a samotná klávesa ([[7]], [[8]], [[9]] nebo [[0]]) ho vrátí. Uložení potvrdí zpráva vlevo nahoře; nové uložení pod stejnou klávesu pohled nahradí. Stejně jako pohled výše zůstávají uložené pohledy s projektem v tomto prohlížeči a přenášejí se v uloženém souboru `.lyl`. Nejsou součástí historie kroků zpět.

### Úroveň detailů

{{ui:detail.title}} v liště pohledu otevře posuvník, který určuje, kolik se kolem modelu kreslí, od {{ui:detail.level5}} po {{ui:detail.level1}}. {{ui:detail.level4}} vynechá poznámky a popisky podložky, {{ui:detail.level3}} také referenční body, vzdálenosti při posunu a k počátku a výšku nad podložkou, {{ui:detail.level2}} také rozměry u výběru, přichytávací čáry a šipky os a {{ui:detail.level1}} také mřížku. {{ui:detail.distances}} zahrnuje vzdálenosti při posunu, k počátku a výšku nad podložkou, zatímco {{ui:detail.dimensions}} zahrnuje pole rozměrů výběru (šířku, hloubku, výšku) a úhly.

![Okno úrovně detailů: nahoře posuvník, pod ním vlastní přepínač pro každý prvek, který se kreslí kolem modelu.](shot:detail-level)

Pod posuvníkem má každá z těchto věcí vlastní přepínač; po změně se úroveň jmenuje {{ui:detail.own}}. {{ui:detail.handles}}, tedy čtverečky a šipky u výběru, zůstávají na každé úrovni, dokud je zde nevypnete. Co vypnete v nastavení, zůstává vypnuté na každé úrovni. Podržení [[V]] na chvíli ukáže vše, i to, co skryly [[Q]] a [[Shift+Q]]. Pole, do kterého přitom kliknete, zůstane po uvolnění otevřené. Mění se jen zobrazení: přichytávání a měření fungují dál, měření pásmem zůstávají vždy vidět a návrh ani export se nemění. Náčrt má vlastní posuvník pro poznámky, hrany jiných těles, rozměry a mřížku a tento prohlížeč si pamatuje oba.

### Druhý pohled ve vlastním okně

{{ui:camera.secondView}} otevře okno, které ukazuje tentýž projekt vlastní kamerou, takže ho vidíte ze dvou stran naráz - třeba zepředu, zatímco pracujete shora. Každá změna v editoru se tam hned projeví; projekt se mění jen v hlavním okně a úchyty zůstávají také tam. Ve druhém okně myš a pohledová kostka otáčejí jeho pohledem stejně jako zde, a stejně tak klávesy: [[1]] až [[6]], [[F]], [[Home]], [[O]], [[+]] a [[−]], šipky pro otáčení ([[Alt]]: 1°) a [[Ctrl]] se šipkami pro posun. [[F]] tam přiblíží to, co je vybrané v editoru. Fungují tam i čtyři uložené pohledy projektu: [[7]], [[8]], [[9]] a [[0]] je vrátí a [[Shift]] s jednou z těchto kláves pod ni uloží pohled tohoto okna - pro obě okna. Jeho vlastní lišta kamery má {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} a {{ui:camera.hideWorkplane}}, které působí jen na toto okno. Okno se otevře tam, kde jste ho nechali, ve stejné velikosti, a zavře se spolu s editorem. Na telefonech a tabletech se tlačítko nezobrazuje.

## Pohled dovnitř: řez

{{ui:camera.sectionView}}, nástroj řezu pod tlačítky pracovní roviny, zobrazí model proříznutý rovinou. Můžete kontrolovat stěny, dutiny i vzájemné uložení dílů. Skutečnou geometrii nemění: projekt, soubory i exporty zůstávají celé. Tam, kde rovina prochází tělesem, je řez vyplněn o něco tmavší barvou tělesa a otvor v něm zůstane prázdný, takže poznáte plné od dutého; vyplněná plocha se objeví chvíli poté, co se rovina zastaví. V části {{ui:camera.sectionCutFace}} zvolíte, jak řez vypadá: {{ui:camera.sectionCutFaceHatch}}, výchozí volba, ho šrafuje jako výkres a těleso uvnitř jiného je šrafované opačně, takže se od sebe odliší; {{ui:camera.sectionCutFaceFill}} ho vyplní jednou barvou; {{ui:camera.sectionCutFaceOpen}} ho nechá otevřený a díváte se do skořepiny tělesa. Volba platí pro každý návrh.

![Okno nástroje Řez pohledem vedle tělesa rozříznutého podél osy X: řez ukazuje otvor uvnitř.](shot:section-view)

- Zvolte osu kolmou k rovině: X pro šířku, Y pro hloubku a Z pro výšku, stejně jako u polohy. Rovina začíná uprostřed modelu.
- {{ui:camera.sectionOrientation}} určuje, čím se tyto osy řídí. {{ui:camera.sectionOrientationWorld}} bere osy návrhu. {{ui:camera.sectionOrientationWorkplane}} bere osy pracovní roviny: Z pak řeže rovnoběžně s ní, X a Y kolmo na ni a poloha se počítá od jejího počátku. Leží-li pracovní rovina na šikmé ploše, řežete tak rovnoběžně s touto plochou a řez se posune, když pracovní rovinu přemístíte. {{ui:camera.sectionOrientationView}} natočí rovinu k obrazovce: odebere to, co leží před ní, a posuvníkem ji posouváte ve směru pohledu hlouběji do návrhu, třeba abyste dosáhli na zakrytý díl a klikli na něj. Když pak otočíte pohled, řez se otočí s ním; přiblížení a posun pohledu ho nechají na místě. Vypněte {{ui:camera.sectionFollowView}}, chcete-li řez podržet na místě a prohlédnout si řeznou plochu z boku.
- {{ui:camera.sectionMoveWithCamera}}, pod {{ui:camera.sectionFollowView}} a na začátku vypnuté, posouvá řez jako v Blenderu: drží si vzdálenost před kamerou, takže přiblížení řeže hlouběji, a poloha je tato vzdálenost. Dokud je řez zapnutý, klávesy `[` / `]` ho posunou o 1 mm zpět nebo hlouběji ([[Shift]] / `{` `}`: 10 mm) a totéž dělá [[Alt]] s kolečkem myši, s otevřeným i zavřeným panelem; dokud držíte štětec na barvy, patří klávesy štětci.
- {{ui:camera.sectionCoarse}} posouvá rovinu přes celý model, {{ui:camera.sectionFine}} jemně kolem současné polohy po desetinách milimetru. Polohu lze i zadat.
- {{ui:camera.sectionTop}} a {{ui:camera.sectionBottom}} vedle polohy posunou rovinu těsně pod horní nebo nad spodní okraj výběru, bez výběru celého návrhu, třeba pro měření přesně na okraji. U X a Y a s osami pohledu se jmenují {{ui:camera.sectionMax}} a {{ui:camera.sectionMin}}.
- Tlačítko vedle os obrátí zobrazovanou stranu řezu, {{ui:camera.sectionReset}} vrátí rovinu doprostřed a {{ui:camera.sectionShowPlane}} skryje modrou rovinu.
- Odkryté části včetně vnitřních stěn lze vybírat kliknutím.
- {{ui:camera.sectionWorkplane}} umístí pracovní rovinu na rovinu řezu. Leží v rovině řezu a směřuje ven ze zachovaného tělesa, jako plocha po řezu. Když pak přepnete do náčrtu, začne přesně tam a jemný obrys ukáže řez, podle kterého můžete kreslit a přichytávat se k němu. Tak nakreslíte třeba víko, které přesně sedí na dutinu otevřenou řezem. Tlačítko vedle os volí, která strana zůstane, a tím i kam pracovní rovina směřuje. Na základní podložku ji vrátíte jako obvykle.
- {{ui:camera.sectionSketch}} začne nový náčrt přímo na řezu, ve kterém už jsou obrysy řezu jako čáry: díra přijde jako skutečná kružnice, zaoblený roh jako oblouk. Upravte je, smažte, co nepotřebujete, kreslete dál a dokončete: těleso vyroste z řezu na stranu, která je odříznutá, takže díl, který musí sedět na jiný, například víko, vložka nebo těsnění, začíná přímo obrysem toho dílu. Tlačítko vedle os volí tuto stranu. Stejně jako u SVG se počítají jen viditelná tělesa a díry jsou už odečtené.
- {{ui:camera.sketchFromFace}}, tlačítko vedle {{ui:camera.placeWorkplane}}, udělá totéž jedním kliknutím, bez řezu: klikněte na něj a pak na rovnou plochu dílu. Na této ploše začne nový náčrt s jejím obrysem a každým otvorem v ní, otvory jako skutečné kružnice; počítá se jen díl, na který jste klikli. Po dokončení těleso vyroste z plochy ven, takže deska nebo víko, které musí lícovat s otvory pro šrouby jiného dílu, začíná přímo od nich. [[Esc]] nebo druhé kliknutí na tlačítko akci zruší. K ploše patří to, co spolu souvisí přes hrany: co jiného leží ve stejné rovině, třeba druhá plocha, která se jí dotýká jen rohem, nebo řez, který by rovina udělala dál uvnitř dílu, zůstane mimo.
- {{ui:camera.sketchFromOutline}} vedle něj vezme celé objekty místo jedné plochy: vyberte jeden nebo více a klikněte na něj. Jejich obrys při pohledu kolmo na pracovní rovinu se stane novým náčrtem na pracovní rovině, včetně otvorů, které vedou skrz. Leží-li pracovní rovina na podložce, je to obrys shora; pro pohled z boku nejprve položte pracovní rovinu na boční plochu. Skryté objekty zůstanou mimo a vybraný otvor řeže ostatní jako při exportu.
- {{ui:camera.sectionMeasure}} měří přímo v řezu: obrys se ukáže modře a dvě kliknutí dají vzdálenost i její složky podél obou os roviny. Body se přichytávají k obrysu, přednostně k rohům. Druhý bod na protější stěně se umístí kolmo proti prvnímu. Bez přesného míření tak změříte tloušťku stěny, mezeru nebo vůli. Třetí kliknutí začne další měření, [[Esc]] měření ukončí. Tím zmizí i body, a příště se už neobjeví; tlačítko s košem vedle čísla body smaže, aniž by měření skončilo. Posun řezné roviny měření vymaže. Na kulatém obrysu, třeba v řezu válcem nebo otvorem, označí malý křížek střed a přichytává se i ten. Klikněte na bod na kružnici a pak zamiřte k protějšímu bodu: druhé kliknutí padne přesně přes střed a číslo ukáže Ø, tedy průměr. Ze středu na bod kružnice dostanete R, tedy poloměr. Po prvním bodu na kružnici označí přerušovaný kroužek protější bod a přitáhne ukazatel z o něco větší dálky.
- {{ui:camera.sectionExportSvg}} uloží obrysy v řezu jako SVG v měřítku 1:1 pro laser, plotr, šablonu nebo těsnění. Řez X je viděn zprava, Y zepředu a Z shora. Zahrnou se jen viditelná tělesa s již odečtenými výřezy. Tělesa stejné barvy se sjednotí do jednoho obrysu. Každá barva zůstává samostatnou nevyplněnou cestou pro oddělené vrstvy v laserovém programu.

Okno nástroje je u svého tlačítka. Přetažením záhlaví ho přesunete kamkoliv na pracovní plochu a příště se tam otevře znovu. Dvojklik nebo vrácení k tlačítku obnoví jeho ukotvení.

Křížek a [[Esc]] zavřou okno nástroje; probíhá-li měření, [[Esc]] nejdřív ukončí to. Řez zůstane, dokud ho nevypnete přes {{ui:camera.sectionActive}}, nekliknete na jeho tlačítko v liště, zatímco je okno otevřené, nebo se nevrátíte do přehledu projektů. Dokud je zapnutý, jeho tlačítko zůstává zvýrazněné. Co postavíte na odříznuté straně, se ukáže až po vypnutí řezu. Tablet nemá [[Esc]], proto má okno nástroje na něm dvě tlačítka navíc: {{ui:camera.sectionBack}} ukončí měření, pokud probíhá, a jinak zavře okno nástroje, a {{ui:camera.sectionConfirm}} zavře okno nástroje jedním krokem. Počítač je nezobrazuje.

## Pracovní rovina

Nové tvary se orientují podle pracovní roviny. Zpočátku jde o základní podložku s mřížkou, ale můžete ji položit na libovolnou plochu a modelovat na boku či šikmé stěně.

1. Stiskněte [[W]] nebo zvolte {{ui:camera.placeWorkplane}}.
2. Najeďte na plochu tělesa; zvýrazní se.
3. Kliknutím na ni položíte pracovní rovinu. Nové tvary budou umístěny na této ploše.

![Pracovní rovina na šikmé ploše klínu: její mřížka sleduje sklon a nový válec na ní stojí kolmo.](shot:workplane-on-slope)

Kliknete-li místo toho na prázdnou podložku, rovina je zase normální: celá podložka s mřížkou, počátek uprostřed. Podržíte-li při kliknutí [[Alt]], rovina se vodorovně položí do zvoleného místa přichyceného k mřížce. Nové tvary i dokončený náčrt, včetně rotačního, se pak objeví tam místo středu podložky. Při takto vodorovně položené rovině se u původní podložky zobrazí jen obrys, protože dvě překryté mřížky by blikaly.

Na ploše se počátek roviny běžně přichytává k mřížce. Kliknutím poblíž rohu jej umístíte přesně do rohu. U hrany se přichytí na hranu a mřížka se s ní zarovná. Tak můžete záměrně zvolit její natočení. Mimo rohy a hrany je mřížka vodorovné plochy rovnoběžná s tělesem; natočení kvádru tedy přebírá.

Během umisťování vrátí kliknutí mimo podložku nebo [[Esc]] rovinu na základní podložku. Rychlejší je {{ui:camera.resetWorkplane}}, tlačítko se šipkou dolů pod okem, dostupné, když rovina není na svém obvyklém místě. [[Shift]]+[[W]] ji položí přímo na horní plochu vybraného tělesa. [[Alt]]+[[W]] ji kdykoli vrátí na základní podložku, ať je něco vybráno, nebo ne. Přidržení [[Shift]] při kliknutí obrátí směr roviny.

Při umístění na ploše se vedle {{ui:camera.placeWorkplane}} objeví oko. Skryje rovinu bez zrušení jejího umístění: nové tvary dál dopadají na příslušnou plochu a otáčení používá její orientaci. Znovu ji ukáže oko nebo nastavení nové roviny. Pracovní rovinou na jedné ze svých bočních stěn se řídí i úchyty velikosti kvádru: rohové a hranové úchyty leží na této ploše a každý mění šířku, délku nebo výšku kvádru, která podél ní běží. Úchyt uprostřed plochy mění rozměr kolmo k ní. Pracovní rovinou na stěně, spodní straně, šikmé ploše nebo pootočené na ploše se řídí i několik vybraných těles: rostou podél jejích os tak, jak táhnete za úchyt, a zůstávají na ploše, na které stojí, a to i při zadání rozměrů číslem.

Chcete-li se na pracovní rovinu podívat kolmo, stiskněte [[P]] nebo klikněte na {{ui:camera.lookOntoWorkplane}} vedle {{ui:camera.placeWorkplane}} v liště pohledu. Pohled se otočí, až rovinu vidíte zpříma, ze strany, kam rostou nové tvary, s jejím počátkem uprostřed. Na základní desce je to pohled shora.

## Tiskové podložky

Když se návrh nevejde na jednu podložku, třeba krabička s víkem a vložkami, může mít více tiskových podložek. Klikněte na {{ui:editor.tool.buildPlates}} ve skupině {{ui:editor.group.arrange}} nebo zvolte {{ui:plates.moveTo}} v nabídce pravého kliknutí na těleso. Dole v pohledu se objeví lišta s tlačítkem pro každou podložku; číslo na něm udává, kolik těles na podložce stojí.

![Dvě tiskové podložky vedle sebe, na každé jedno těleso.](shot:build-plates)

- Každá podložka je velká jako pracovní plocha a podložky leží vedle sebe vpravo od první, 20 mm od sebe. Těleso patří k podložce, na které stojí střed jeho půdorysu, takže přetažením na druhou stranu se dostane na jinou podložku. Návrh má nejvýše 12 podložek.
- Kliknutí na podložku v liště ji ukáže a nové tvary, importované soubory i vložené díly pak přistanou na ní. {{ui:plates.showAll}} ukáže všechny. Dvojklik na podložku nebo {{ui:plates.rename}} jí dá název, třeba „Víko“, který je na podložce napsán. Dvojklik na jinou podložku ve 3D pohledu nebo {{ui:contextMenu.centreView}} z ní udělá aktivní podložku.
- {{ui:plates.selectBodies}}, tlačítko za {{ui:plates.remove}}, vybere všechna viditelná tělesa na aktivní desce. Tak se celá deska dostane do jiného návrhu: vyberte ji, stiskněte [[Ctrl]]+[[C]] pro kopírování nebo [[Ctrl]]+[[X]] pro vyjmutí, otevřete druhý návrh, klikněte na desku, kam má jít, a stiskněte [[Ctrl]]+[[V]]. Díly přistanou na té desce rozložené jako předtím. [[Delete]] desku místo toho vyprázdní.
- I nový náčrt na podložce začíná na aktivní podložce: plocha náčrtu ukazuje tuto podložku s tělesy na ní a hotové těleso stojí tam.
- {{ui:plates.moveLeft}} a {{ui:plates.moveRight}} mění pořadí, tělesa se posouvají se svou podložkou. {{ui:plates.remove}} odebere aktivní podložku; její tělesa přejdou na první podložku na stejné místo. Aktivní se stane následující podložka, nebo předchozí, pokud byla odebraná poslední, a pohled se na ni natočí.
- {{ui:plates.hide}} skryje nebo znovu zobrazí všechna tělesa na aktivní podložce včetně její plochy při více podložkách, v jednom kroku historie ([[Ctrl]]+[[Z]]). [[Shift]] a kliknutí skryje všechny ostatní podložky nebo je vrátí zpět; skrytá tělesa se neexportují.
- {{ui:plates.arrange}} rozloží vybraná tělesa, nebo všechna, řadu po řadě na podložky, největší první, 5 mm od sebe, a přidává podložky, dokud jsou potřeba. Těleso větší než podložka zůstane na místě.
  Výběr začíná na podložce, na které stojí, nebo na aktivní podložce, když leží na několika, a pokračuje na dalších podložkách, nikdy zpět na dřívější; co tam nenajde místo, zůstane na místě.
- {{ui:plates.perRow}}, seznam vedle, určuje, kolik podložek stojí v řadě: osm podložek může stát ve dvou řadách po čtyřech. Další řada leží před ní a tělesa se posouvají se svou podložkou; Zpět vrátí řady i tělesa dohromady.
- {{ui:plates.export}} zapíše aktivní podložku jedním kliknutím jako 3MF, pod jménem podložky a bez ohledu na výběr. [[Shift]] a kliknutí otevře okno exportu s touto podložkou, pro jiný formát.
- Se zvolenou tiskárnou se každé těleso kontroluje proti své podložce a výška tisku se počítá od nejnižšího tělesa na ní. Podložka s tělesem, které se nevejde, ukáže své číslo červeně.
- Ve vlastnostech se X i Y počítají od středu vlastní podložky tělesa.

Okno exportu pak nabízí {{ui:export.plates}}: všechny podložky v jednom souboru, vedle sebe jako v návrhu; jeden soubor na podložku (STL, 3MF a OBJ), při stažení zabalené v ZIP a s {{ui:export.saveToShared}} zapsané do složky jako samostatné soubory; nebo jedinou podložku, umístěnou na místo první. Slicer otevře každý soubor jako jednu podložku, takže pro tisk podložek jedné po druhé použijte soubory po podložkách. V OrcaSliceru rozmístí příkaz „Rozložit“ v souboru 3MF všech podložek tělesa, která se nevejdou společně na jednu podložku, po jednom na podložku. Přesun těles mezi podložkami, jejich rozmístění, změnu pořadí podložek a odebrání podložky lze vrátit zpět; přidání prázdné podložky a pojmenování podložky se ukládá s návrhem bez kroku zpět.

## Mřížka a přichytávání

Mřížka usnadňuje odhad rozměrů podložky. Vpravo dole se nastavuje **krok přichytávání**: posun a změna velikosti se provádějí v násobcích tohoto rozměru, například 1 mm. Pro jemnou práci krok zmenšete, pro hrubé rozmístění zvětšete. {{ui:editor.tool.snapToGrid}} dodatečně přesune vybrané tvary na nejbližší průsečík mřížky. Při přesouvání se přichytávají také k jiným tvarům, viz [Výběr a uspořádání](chapter:select-and-arrange). Bez myši: [[Alt]]+[[1]] až [[Alt]]+[[0]] vyberou položku s tímto číslem v nabídce ([[Alt]]+[[1]] přichytávání vypne) a [[,]] a [[.]] krok o stupeň zjemní nebo zhrubí. Funguje to i v náčrtu.
Krátké kliknutí prostředním tlačítkem myši, bez pohybu myší, otevře nabídku kroku přichytávání přímo u ukazatele, i v náčrtu; tažení se stisknutým prostředním tlačítkem dál posouvá pohled. Ve 3D editoru má její záhlaví i přepínač mm / in, takže přepnete milimetry a palce, aniž by se zavřela.

> **Tip:** Při přesném lícování dílů přestaňte pohledem otáčet. Číselnou klávesou zvolte pohled shora nebo zepředu a [[O]] přepněte na rovnoběžné promítání. Snadněji pak poznáte, zda jsou hrany skutečně v jedné rovině.

### Okno nastavení

Ozubené kolo v titulním řádku ({{ui:editor.workspaceSettings}}) otevře nastavení. Vlevo je devět oblastí: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} a {{ui:backups.settingsTitle}}. Změna platí okamžitě. {{ui:workspace.makeDefault}} dole uloží současné nastavení jako výchozí, takže nový projekt začne s ním. Otevřený soubor si přinese vlastní nastavení; {{ui:workspace.useMyDefault}} vedle něj použije na otevřený projekt vaše uložené barvy, mřížku, přesnost, krok přichytávání a ostatní, přičemž zachová jeho jednotky a měřítko (přesnost a krok přichytávání se převezmou při stejných jednotkách). Pokud vaše výchozí nastavení obsahuje tiskárnu, přijde i s velikostí své podložky; bez tiskárny si projekt ponechá svou podložku a tiskárnu. {{ui:workspace.close}} vpravo nahoře okno zavře. Tato část prochází nastavení jedno po druhém. Na úvodní stránce otevře {{ui:dashboard.settings}} nahoře stejné okno bez návrhu: tam jde každá změna rovnou do vašeho výchozího nastavení pro nové návrhy a tlačítka, která přenášejí nastavení mezi návrhem a výchozím nastavením, chybí. Oblasti, které patří tomuto prohlížeči, například {{ui:backups.settingsTitle}}, jsou tam také; chybí jen to, co vyžaduje otevřený návrh: seznam dřívějších verzí, seznamy tlačítek pásu nástrojů a oblíbených, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} a záznam 3D myši.

{{ui:profiles.title}} nad tím uchovávají několik sad nastavení, například jednu pro každou tiskárnu. {{ui:profiles.save}} uloží nastavení okna pod názvem, v tomto prohlížeči až dvanáct; {{ui:profiles.apply}} je použije na otevřený návrh jako {{ui:workspace.useMyDefault}}, včetně tiskárny s podložkou a kroku přichytávání. Soubor nastavení je nese s sebou.

{{ui:workspace.exportSettings}} uloží nastavení okna do souboru (layerling-settings-<datum>.json): barvy, mřížku, stíny, kameru a výchozí hodnoty tvarů spolu s motivem, velikostí panelu nástrojů, rohem orientační krychle, barvami tvarů a vůlí každé tiskárny. Na jiném počítači nebo po ztrátě dat prohlížeče {{ui:workspace.importSettings}} soubor znovu načte: stane se vaším výchozím nastavením pro nové návrhy a použije se na otevřený návrh jako {{ui:workspace.useMyDefault}}. Vaše vlastní klávesy z klávesových zkratek jdou do souboru také.

{{ui:workspace.search}} nad oblastmi najde nastavení, i když nevíte, ve které oblasti je. Napište **zoom** a vpravo se objeví všechna související nastavení ze všech oblastí; můžete je tam rovnou změnit. Hledá se v názvech, vysvětlivkách a položkách nabídek. Číslo vedle oblasti říká, kolik nastavení se v ní našlo; kliknutí na oblast ji otevře celou a nalezená nastavení jsou vyznačená. [[Esc]] nebo křížek hledání vymaže.

### Vzhled: motiv a krychle

{{ui:workspace.theme}} určuje barevné schéma celého programu: {{ui:workspace.themeSystem}} se řídí počítačem, další jsou {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} a {{ui:workspace.themeGraphite}}. Změnit ho lze i vpravo nahoře v editoru.

![Editor ve barevném schématu Stříbrné: neutrální šedé plochy a světlá pracovní plocha.](shot:editor-silver)

{{ui:workspace.shapeColors}} zobrazí na obrázcích knihovny tvarů barvu, se kterou nový tvar začíná (barvu jeho druhu, nebo tu, kterou jste uložili přes {{ui:inspector.saveDefaults}}). Pokud dáváte přednost šedým obrázkům, vypněte to; prohlížeč si volbu zapamatuje.

{{ui:workspace.viewCubePosition}} v {{ui:workspace.appearance}} přesune orientační krychli do jiného rohu pracovní plochy: {{ui:workspace.viewCubePositionTopLeft}} (jako dosud), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} nebo {{ui:workspace.viewCubePositionBottomRight}}. V každém rohu kromě levého horního se lišta pohledu posune nahoru na místo, které krychle uvolnila. Vpravo dole stojí krychle těsně nad ovládáním {{ui:inspector.snapGrid}}. Dokud jsou vpravo otevřené vlastnosti tvaru, krychle na pravé straně uhne vlevo od nich. Roh se uchovává v tomto prohlížeči pro všechny projekty. V úzkém okně, třeba na telefonu, je nastavení skryté a krychle zůstává vlevo nahoře.

{{ui:workspace.viewCentredOnOpenArea}} (zapnuto od začátku) vystředí 3D pohled na část, kterou panel vlastností vpravo nechává volnou. Při vystředění na celou šířku leží model vlevo od středu a jeho čáry míří k bodu za panelem, takže obzor může vypadat nakloněně, i když pohled natočený není. Místo pro panel zůstává volné, i když není nic vybráno, takže se při výběru nic nepohne; pohled se plynule posune jen tehdy, když se panel minimalizuje, odtáhne nebo znovu připne. Volba platí pro všechny návrhy v tomto prohlížeči.

### Pás nástrojů: velikost a tlačítka

{{ui:workspace.toolbarSize}} v {{ui:workspace.ribbon}} mění velikost pásu nástrojů, nabídky tvarů, lišty pohledu vlevo a panelu vlastností vpravo: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} nebo {{ui:workspace.toolbarSizeLarge}}. Malé ovládání nechá více místa na notebooku, velké usnadňuje dotyk i použití na velké obrazovce. S velkými tlačítky se víc skupin pásu sbalí, každá do jednoho tlačítka, když je pro ně okno příliš úzké; do druhého řádku se zalomí teprve tehdy, když to nestačí, nebo při zapnuté volbě {{ui:editor.ribbonPin}}. Nastavení je na kartě {{ui:workspace.ribbon}} v nastavení, uchovává se v tomto prohlížeči a platí pro všechny projekty.

{{ui:workspace.ribbonButtons}} odebere z pásu nástrojů skupiny a tlačítka, které nikdy nepoužíváte. Kliknutím na skupinu otevřete její seznam: {{ui:workspace.ribbonGroupShown}} odebere celou skupinu, zaškrtnutí u tlačítka jen to tlačítko. {{ui:workspace.ribbonShowAll}} vrátí vše zpět. Skupina bez tlačítek zmizí a ostatní se posunou, takže se do jednoho řádku vejde víc pásu.

![Stránka Pás nástrojů v nastavení pracovní plochy se seznamem skupin a tlačítek, které lze z pásu nástrojů odebrat.](shot:settings-ribbon)

Co odeberete, chybí jen na pásu: vyhledávání příkazů ([[Ctrl]]+[[K]]) to dál najde a jeho klávesa to dál spustí. Šipky u skupiny ji posouvají v seznamu nahoru nebo dolů, a tím i po pásu; {{ui:workspace.ribbonResetOrder}} vrátí pořadí z výroby. Šipky u tlačítka ho posouvají stejně uvnitř jeho skupiny. Nápověda zůstane vždy. Skupinu Tvary lze posouvat a odebrat jako každou jinou; její panel se dál otevře z vyhledávání příkazů. Volbu si pamatuje tento prohlížeč a jde i do souboru z {{ui:workspace.exportSettings}}. Platí pro 3D editor; náčrt má vlastní lištu. Tam stojí {{ui:editor.group.clipboard}} a {{ui:editor.group.history}} vpředu, dokud jsou v 3D liště před {{ui:editor.group.shapes}}; posunuté za {{ui:editor.group.shapes}} zůstanou za {{ui:sketch.group.select}}.

Skupina, ze které jste odebrali tlačítka, má u dolního okraje malou šipku. Najeďte na ni myší nebo na ni klepněte a tlačítka se otevřou pod ní, hned připravená k použití. U sbalené skupiny je šipka na okraji otevřeného rámečku. {{ui:workspace.ribbonMore}} nad seznamem šipku vypne. Skupina odebraná celá šipku nemá, jednoduchý režim také ne.

{{ui:workspace.ribbonFold}} pod volbou {{ui:workspace.ribbonGroupShown}} v seznamu skupiny určuje, co skupina udělá, když okno nemá místo pro všechny. {{ui:workspace.ribbonFoldAuto}} je výchozí: jako první se sbalí nejméně používané skupiny. {{ui:workspace.ribbonFoldAlways}} drží skupinu sbalenou do jednoho tlačítka i v širokém okně, takže zabírá málo místa a je stále po ruce. {{ui:workspace.ribbonFoldKeep}} ji sbalí až po všech ostatních. {{ui:workspace.ribbonResetOrder}} vrátí i tuto volbu. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} a {{ui:editor.section.surface}} jsou čtyři samostatné skupiny: každou lze posouvat, sbalit a odebrat zvlášť. {{ui:workspace.ribbonFoldAll}} nahoře v seznamu sbalí všechny skupiny najednou, takže pás nástrojů zůstane krátký a každá skupina se otevře pod myší; {{ui:workspace.ribbonUnfoldAll}} to vrátí.

Totéž jde i přímo v pásu: klikněte pravým tlačítkem na název skupiny (na tabletu ho chvíli podržte). V nabídce zvolíte, jak se sbaluje, posunete ji doleva nebo doprava, odeberete ji z pásu nebo otevřete {{ui:ribbonMenu.settings}} Odebranou skupinu vrátíte v nastavení. V jednoduchém režimu tato nabídka není.

{{ui:favorites.title}} shromáždí nástroje, které používáte nejvíc, z libovolných skupin na jednom místě. Klikněte pravým tlačítkem na tlačítko pásu nástrojů nebo na tvar knihovny a zvolte {{ui:favorites.add}}; na tabletu ho místo toho chvíli podržte. Totéž udělá hvězdička u tlačítka v seznamu výše. Oblíbené stojí jako vlastní skupina vedle {{ui:editor.group.file}}. Přetáhněte její název dolů do pohledu a budou plavat nad pohledem jako lišta, podobně jako lišta měření: první tlačítko ji sbalí, tažením za něj ji přesunete a puštěná nad pásem nástrojů se do něj vrátí. Úchyt vpravo dole určuje, kolik tlačítek stojí vedle sebe, od jednoho sloupce po jeden řádek. Pořadí změníte přetažením oblíbeného na jiné (na tabletu ho chvíli podržte a pak přesuňte) nebo pravým kliknutím. Oblíbené zůstane, i když jeho tlačítko odeberete z jeho skupiny. Vše se uchovává v tomto prohlížeči a ukládá se do souboru {{ui:workspace.exportSettings}}. Když v nastavení pod {{ui:favorites.title}} vypnete {{ui:workspace.ribbonGroupShown}}, oblíbené zmizí z pásu i jako plovoucí lišta; knihovna si své oblíbené ponechá a označené položky zůstanou v seznamu v nastavení.

### Vzhled: rychlý režim

{{ui:workspace.fastMode}} je pro pomalejší počítače. Vypne stíny, obrysy na všech tělesech a setrvačnost kamery a vykresluje pohled jen v rozlišení obrazovky. Vaše vlastní nastavení zůstanou uložená na později a přepínače, které přebírá, ukazují {{ui:workspace.offInFastMode}}, dokud je zapnutý. Co dalšího pomáhá na pomalém počítači, najdete níže v části „Když je layerling pomalý“.

### Vzhled: barvy pracovní plochy a náčrtu

Barvy pracovní plochy se nastavují v {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} a {{ui:workspace.surfaceColor}} pro světlý motiv (tmavé motivy mají vlastní), vedle barvy mřížky v {{ui:workspace.workplane}}. Každá barva je tlačítko, které ji ukazuje. Kliknutí otevře malé okno s barevným polem, řadou hotových barev, polem pro hexadecimální hodnotu a šipkou, která barvu vrátí na výchozí hodnotu layerlingu. [[Enter]] převezme zadanou hexadecimální hodnotu, stejně jako kliknutí mimo okno.

Pohled náčrtu má vlastní barvy: {{ui:workspace.sketchBackground}} pro okno kolem listu, {{ui:workspace.sketchPlateColor}} pro list pod mřížkou a {{ui:workspace.sketchGridColor}}, vše pro světlý motiv. {{ui:workspace.sketchGridMajorColor}} dá tmavším čarám mřížky náčrtu vlastní barvu; bez ní se kreslí z barvy mřížky. {{ui:workspace.sketchMatch}} převezme jedním kliknutím barvy pracovní plochy, i barvu tmavších čar. Okno nastavení lze otevřít i při kreslení náčrtu, nové barvy tam uvidíte ihned.

{{ui:workspace.classicLook}} nastaví pracovní plochu tak, jak ji ukazuje Tinkercad: bílý podklad, světle modrá milimetrová mřížka s tmavší čarou po každém centimetru, černé obrysy, světlo shora s měkkými stíny. Každou hodnotu lze potom ještě změnit zvlášť. Všechny začínají tak, jak layerling vždy vypadal, a co vám vyhovuje, záleží na vašem monitoru.

![Nastavení vzhledu: barvy pozadí a pracovní roviny pro světlý motiv a zapnutí obrysů těles.](shot:settings-appearance)

![Editor v tmavém motivu. Vpravo nahoře lze vybrat systémový, světlý, stříbrný, tmavý nebo grafitový motiv.](shot:editor-dark)

### Vzhled: šipky os a obrysy

{{ui:workspace.showAxes}}, výchozí zapnuto, kreslí v levém předním rohu podložky tři šipky: **X** červeně doprava, **Y** zeleně dozadu a **Z** modře vzhůru, podle údajů polohy. Jde o pravotočivou soustavu jako v Tinkercadu, CAD programech a slicerech. Na pracovní rovině umístěné na ploše se osy přizpůsobí její orientaci. Pokud překážejí, vypněte je. Dokud jsou šipky zapnuté, nese jejich barvy i středový kříž mřížky: čára podél X červenou, čára podél Y zelenou, takže i u malého dílu hned vidíte, kam která osa vede. V náčrtu mají tyto barvy i obě nulové linie.

{{ui:workspace.edgeLines}} kreslí obrys na každém tělese barvou {{ui:workspace.edgeColor}} (nejprve černou, jako v Tinkercadu): pomáhá, když tmavé barvy splývají. Ve výchozím stavu je vypnuto a velmi velké importované sítě se vynechávají.

![Tři tmavá tělesa se zapnutými obrysy, které je navzájem oddělují.](shot:edge-lines)

{{ui:workspace.strongHoles}} vykreslí díry tmavší šedou, méně průhledně a s tmavou čarou kolem. Pomůže, když se díra mezi průhlednými tělesy špatně hledá. Na rozdíl od hran zůstává zapnuté i v rychlém režimu.

{{ui:workspace.holeOpacity}} pod ní určuje, jak hustě se díry kreslí, od 10 do 90 procent. Menší hodnota lépe ukáže, kde se díra dotýká tělesa. Zpočátku je nastavení automatické: 52 procent, nebo 72 se zapnutou volbou {{ui:workspace.strongHoles}}; dvojklik na posuvník ho vrátí zpět.

{{ui:workspace.holeColor}} nahrazuje šedou u děr, které ještě nejsou seskupené. {{ui:workspace.holeColorBody}} vykreslí každou díru v barvě, kterou má jako plné těleso, {{ui:workspace.holeColorCustom}} je vykreslí všechny v barvě, kterou zvolíte v poli {{ui:workspace.holeColorOwn}}. Barevné díry mají kolem sebe vždy tmavou čáru, abyste je nepovažovali za průhledná tělesa, a {{ui:workspace.strongHoles}} je pak už jen udělá hustšími. Mění se jen zobrazení, ne tělesa ani to, co exportujete.

{{ui:workspace.surfaceOpacityBelow}} zprůhlední pracovní rovinu jen tehdy, když se na ni díváte zespodu: od 100 procent (jako shora) po 0 procent, kdy zůstane jen mřížka. Dvojklik na posuvník vrátí 100.

{{ui:workspace.flushFaces}} určuje, jak se vykreslují plochy ležící ve stejné rovině. {{ui:workspace.flushFacesHatch}} (výchozí) ponechává zobrazení klidné a překrývající se rovinné plochy vybraných těles vůči všem ostatním viditelným tělesům vyznačí diagonálním šrafováním; zakřivené plochy a velmi jemné sítě s více než 20 000 trojúhelníky se přeskakují. {{ui:workspace.flushFacesCalm}} používá stejné malé hloubkové posuny, aby zarovnané plochy děr, vybraných i nevybraných těles zůstaly klidné bez blikání a bez značek. {{ui:workspace.flushFacesFlicker}} hloubkový posun vypne, takže zarovnané plochy blikají (vzhled se liší podle grafické karty a prohlížeče). Platí pro všechny návrhy v tomto prohlížeči. Kde plochy dvou těles lícují, klepnutí na to místo vybere menší těleso; přednost před ním má jen díra, a není-li tam, těleso už vybrané. Totéž těleso je tam také vykresleno (kromě volby {{ui:workspace.flushFacesFlicker}}).

### Vzhled: světlo a stíny

{{ui:workspace.showShadows}} zapíná a vypíná vržené stíny. Dva posuvníky určují, jak jsou tělesa osvětlena. {{ui:workspace.shadowStrength}} říká, jak tmavé jsou vržené stíny, a {{ui:workspace.shadeContrast}} přesouvá světlo z rovnoměrného okolního světla na hlavní světlo: směrem k „výraznému“ jsou stinné strany tmavší a stíny výraznější, směrem k „jemnému“ je vše plošší. Úplně nahoře je kontrast velmi silný, takže stinné strany i stíny jsou opravdu tmavé. {{ui:workspace.shadowSoftness}} změkčí okraje stínů místo ostrých. {{ui:workspace.lightAzimuth}} otáčí hlavní světlo kolem podložky (0° zepředu, 90° zprava) a {{ui:workspace.lightElevation}} ho zvedá; při 90° stojí přímo nad podložkou jako v Tinkercadu a stíny padají přímo pod tělesa. {{ui:workspace.softLighting}} přivádí většinu světla odtud, odkud se díváte, a otáčí se s pohledem: žádná plocha nezůstane tmavá a plocha tmavé barvy obrácená vzhůru už se nepřepálí do bílé. Hlavní světlo zůstává trochu pro stíny a posuvník kontrastu stále funguje. Pokud je při nízkém světle ještě vidět jasný odlesk, zvedněte {{ui:workspace.lightElevation}} na 90°: pak to vypadá jako Tinkercad. {{ui:workspace.lightReset}} vše vrátí zpět.

### Vzhled: rozměry na pracovní rovině

{{ui:workspace.showMoveDimensions}} ukazuje, o kolik posouváte při tažení, {{ui:workspace.showOriginDimensions}} vzdálenosti výběru od počátku podložky, i při více vybraných tělesech. S {{ui:workspace.dimensionsAlwaysVisible}} zůstávají tyto rozměry — a u tělesa, které nestojí na podložce, také výška nad podložkou — vidět trvale, ne jen při tažení. Dokud je vybráno natočené těleso, jeho úhly se zobrazují pod ním na pracovní rovině; {{ui:workspace.showRotationAngles}} to vypne. Více v kapitole [Měření a poznámky](chapter:measuring-and-notes).

### Ovládání: výběr a přesouvání

{{ui:workspace.selectBeforeMoving}}: těleso je pak nutné nejprve vybrat a teprve další tažení ho posune. Pomáhá to, když na tělesa sahají děti nebo spěchající ruce, a na dotykové obrazovce.

{{ui:workspace.frameByDirection}}: rámeček tažený doprava vybere jen to, co leží celé uvnitř, tažený doleva vše, čeho se dotkne (kreslí se čárkovaně), jako ve SketchUpu.

{{ui:workspace.doubleClickOpensSketch}} určuje, zda dvojklik na vysunutý náčrt znovu otevře náčrt jako v Tinkercadu, a {{ui:workspace.doubleClickOpensGroup}}, zda dvojklik na skupinu nebo seskupení otevře úpravy. {{ui:workspace.doubleClickCentersView}} určuje, zda dvojklik na prázdnou pracovní rovinu posune pohled na toto místo.

{{ui:workspace.objectSnap}} nechá okraje a střed tvaru při tažení přichytávat k jiným tvarům; nabídka mřížky vpravo dole má stejný přepínač. {{ui:workspace.cruise}} nechá nový tvar viset na ukazateli myši a položí ho na plochu pod ním, jako Cruise v Tinkercadu; vypnuté znamená, že se nový tvar objeví uprostřed podložky. Více v kapitole [Výběr a uspořádání](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (v nabídce mřížky: {{ui:inspector.snapHighlight}}) postaví při tažení nebo změně velikosti na každou čáru, ke které se tvar přichytí, tenkou průhlednou desku, výraznější tam, kde je zarovnaná celá stěna. Dokud ji nezapnete, je vypnuté.

{{ui:workspace.pasteCentered}}: Při vložení se díly společně umístí doprostřed pracovní roviny a položí na ni, místo aby zůstaly tam, odkud přišly. Užitečné pro díly zkopírované z jiných programů, které mohou skončit daleko od podložky.

{{ui:workspace.moveAlongShapeAxes}}: Je-li vybrán otočený nebo nakloněný tvar, šipky, tažení a červený, zelený a svislý ovládací bod (nahoru/dolů) ho posouvají podél jeho vlastních os místo podél mřížky a růžové vodicí čáry ho zarovnávají s tvary otočenými stejně. Podržením [[J]] se místo toho posouvá podél mřížky.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Když se otočený nebo nakloněný tvar posouvá podél vlastních os (při držení [[J]] nebo se zapnutým {{ui:workspace.moveAlongShapeAxes}}), zobrazí se pracovní rovina zarovnaná s tvarem. Slouží jen jako vodítko: pracovní rovina ani místo, kam se umisťují nové tvary, se nemění.

### Ovládání: myš a kamera

{{ui:workspace.zoomSpeed}} je posuvník od pomalého po rychlé: jak rychle přibližuje kolečko a touchpad; tlačítka a klávesy přiblížení si ponechávají vlastní malé kroky. {{ui:workspace.panSpeed}} je také posuvník od pomalého po rychlé: jak rychle pohled při posouvání sleduje myš; uprostřed zůstává uchopený bod pod kurzorem. {{ui:workspace.cameraInertia}}: po puštění myši se pohled ještě chvíli otáčí nebo posouvá a jemně zpomalí. Vypnuté znamená, že se zastaví hned, jako v Tinkercadu a Fusion 360.

### Ukládání a export

{{ui:workspace.stlAsDownload}}: Chrome a Edge zapisují STL/3MF pokaždé do stejného souboru. Zapněte to, aby se místo toho stáhl běžný soubor: prohlížeč pak soubory očísluje, název (1).stl, název (2).stl.

{{ui:workspace.lylAsDownload}}: Na některých počítačích okno pro uložení v Chrome a Edge nevrátí žádný soubor. Zapněte to, aby se vynechalo: Export > LYL, [[Ctrl]]+[[S]] a Uložit jako pak návrh vždy uloží do složky Stažené soubory.

{{ui:workspace.confirmTabClose}}: Je-li otevřený návrh, prohlížeč se při zavření nebo obnovení karty zeptá vlastní otázkou „Opustit stránku?“. Návrhy se ukládají po každé změně tak či tak, otázka je jen připomínka. Znění určuje prohlížeč.

### Vzhled: pohled

{{ui:workspace.startInPerspective}}: editor se pak otevře v perspektivním pohledu, ne v plochém.

{{ui:workspace.startWithScrollbars}}: návrh se pak otevře se zobrazenými posuvníky pohledu. Nastavení se ukládá s návrhem i pomocí {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: vypnuto, lišta pohledu v 3D editoru není; náčrt si svou ponechá. Měřicí nástroje zmizí s ní, pokud není zapnuto {{ui:workspace.measureBar}}: pak stojí ve vlastní liště, která se posouvá tažením za šipku a sbalí kliknutím na ni. Obojí si pamatuje tento prohlížeč, ne návrh.

{{ui:workspace.viewBarOpensOnHover}}: sbalená lišta pohledu se otevře, když je myš nad její šipkou, a krátce poté, co ji myš opustí, se znovu sbalí, pokud se nepoužívá některý z jejích nástrojů. Klik na šipku, dokud je takto otevřená, ji nechá otevřenou. Platí jen pro myš; na dotykové obrazovce lištu otevře klepnutí jako dosud.

{{ui:workspace.showStepNotices}}: po kroku, jako je sjednocení, krátká zpráva vlevo nahoře v pohledu řekne, co se stalo, a nabídne {{ui:shortcuts.undo}}. Po vypnutí se tyto zprávy nezobrazují; zprávy, které od vás něco chtějí nebo hlásí problém, se zobrazují dál a {{ui:editor.tool.undo}} na pásu nástrojů po najetí myší stále uvádí krok.

{{ui:workspace.showHoverHints}}: malé štítky, které se objeví, když myš spočine na tlačítku, úchytu nebo šipce. Po vypnutí se nezobrazují nikde; nástroje dál vysvětlují otazníky a vyhledávání příkazů ([[Ctrl]]+[[K]]). Když jsou vypnuté, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} pod nimi ponechá nápovědy v pásu nástrojů, v liště pohledu a v oknech a odebere je jen nad 3D pohledem a náčrtem.

{{ui:workspace.showToolCards}}: Nechte myš vteřinu na nástroji a karta řekne, co dělá, u mnoha nástrojů i s obrázkem. Kartu mají i tvary v knihovně a mnohá nastavení. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) ukáže stejný text a obrázek po kliknutí, i na tabletu.

{{ui:workspace.viewCubeKeepsTurn}}: klik na Shora nebo Zdola na orientační krychli, nebo klávesy 5 a 6, se podívá přímo dolů nebo nahoru a ponechá pohled natočený tak, jak stojí, zaokrouhleně na nejbližší čtvrtotáčku. Dívali-li jste se na podložku zprava, zůstane pravá strana dole. Vypnuto, jak je na začátku, je přední strana vždy dole.

{{ui:workspace.viewCubeLocksSideView}}: ve výchozím stavu vypnuto. Po zapnutí platí, že klik na stranu orientační krychle nebo klávesy [[1]] až [[6]] podrží pohled naplocho na této straně, dokud jej neuvolníte klávesou [[Esc]], kliknutím na zámek nebo na stejnou stranu. Vypnuto se pohled otočí na danou stranu a lze jím hned volně otáčet. Platí pro všechny návrhy v tomto prohlížeči.

{{ui:workspace.startView}} určuje úhel, ve kterém se otevře nový projekt a ke kterému se vrací {{ui:camera.home}}. Otočte a přibližte pohled, jak se vám líbí, a pak klikněte na {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} vrátí obvyklý pohled zepředu zprava. Platí pro každý projekt v tomto prohlížeči. Projekt, který znovu otevřete, se stále otevře tak, jak jste ho opustili.

{{ui:workspace.overhangAngle}} je úhel, od kterého plocha platí za převis, když v nabídce viditelnosti zapnete zobrazení převisů: takové plochy jsou šrafované červeně a bíle. 30° je opatrné, 70° počítá s dobrým chlazením tisku; 45° je obvyklý začátek. Dokud se zobrazují, řádek pod pohledem uvádí nejstrmější převis a kolik cm² potřebuje podpěry.

{{ui:workspace.booleanTriangleLimit}} omezuje, kolik trojúhelníků smí mít importovaná síť, když ji řežete, sjednocujete nebo protínáte, protože se to počítá ve vašem prohlížeči. Síť nad limitem se nezpracuje; nejdřív síť zjednodušte, nebo limit zvyšte, pokud to počítač zvládne. Vyšší limit může editor na pár sekund zmrazit.

### Měření: jednotky, měřítko a kroky přichytávání

V {{ui:workspace.measurement}} nastavíte {{ui:workspace.units}}, jednotku, ve které se rozměry zobrazují ({{ui:workspace.scale}}: milimetry, centimetry nebo metry v metrické soustavě, palce nebo stopy v imperiální), kolik desetinných míst číslo ukazuje ({{ui:workspace.accuracy}}), {{ui:workspace.snapGrid}}, ke kterému se přichytává přesouvání a změna velikosti, a vlastní kroky přichytávání v {{ui:workspace.customSnapGrids}}.

V části {{ui:workspace.measurement}} nastavíte {{ui:workspace.units}}. Při {{ui:units.imperial}} se rozměry na tělese, v nastavení, měření i pravítku zobrazují v palcích. Přichytávání nabízí kroky od 1/64 do 1 palce a mřížka rozteče od 1/8 do 1 palce, výchozí 1/4 palce, se silnější čárou po celém palci (u mřížky s roztečí 1 palec po každé stopě). {{ui:workspace.inchFormat}} přepíná zlomky jako v Tinkercadu, například 1 5/8 se zaokrouhlením na 1/64, nebo desetinný zápis 1.625 s přesností {{ui:workspace.accuracy}}. Zadávat lze oba formáty včetně „1 5/8“. Rychleji se mezi milimetry a palci přepíná malým přepínačem **mm | in** (když projekt obsahuje stavebnicové kostky nebo používá jednotku **stud**, objeví se třetí tlačítko {{icon:BrickUnitIcon}}) vedle {{ui:inspector.snapGrid}} dole v okně vlastností: změní jednotku, mřížku desky a krok přichytávání stejně jako nastavení, pro tento projekt.

V {{ui:workspace.customSnapGrids}} přidáte vlastní pojmenovanou rozteč v milimetrech, například „Rozteč vývodů 2,54 mm“ pro pouzdra DIP, kolíkové lišty a univerzální desky nebo „Jednotka klávesy MX“ s 19,05 mm. Nabídka přichytávání pak obsahuje celý krok, polovinu a čtvrtinu, tedy 1 ×, ½ × a ¼ ×. Chcete-li nabízet pouze celý krok, vypněte u příslušné rozteče {{ui:workspace.customSnapGridParts}}. U již uložených roztečí zůstává volba zapnutá. Vlastní kroky se ukládají s projektem i přes {{ui:workspace.makeDefault}}. Nabídka je ukazuje za standardními kroky, v pořadí seznamu: krok přetáhněte za úchyt před ním, posuňte ho šipkami vedle úchytu, nebo je všechny najednou seřaďte od nejmenšího po největší tlačítkem {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Zpět v prohlížeči vede z návrhu na úvodní stránku. Vypněte to, když vás naklápěcí kolečko nebo boční tlačítko myši omylem vyhodí z návrhu; Zpět pak nechá návrh otevřený a tlačítkem domů ho dál opustíte. Dokud držíte prostřední tlačítko a posouváte pohled, Zpět se v každém případě ignoruje.

{{ui:workspace.cornerRulerColor}}: ramena, dílky a úchyty úhelníku dostanou tuto barvu, a to v každém návrhu v tomto prohlížeči. Bez vlastní barvy jsou ve světlých motivech hnědé a v tmavých oranžové; kulatá šipka v poli barvy to vrátí.

{{ui:workspace.startWithCornerRuler}}: každý nový návrh v tomto prohlížeči pak začne s úhelníkem v počátku souřadnic, viz [Měření a poznámky](chapter:measuring-and-notes). Stávající návrhy zůstanou, jak jsou, a úhelník, který z návrhu odstraníte, se už nevrátí. Pod tím nabízí {{ui:workspace.startCornerRulerPlace}} volbu {{ui:workspace.startCornerRulerPlace.origin}} nebo {{ui:workspace.startCornerRulerPlace.plateCorner}}: úhelník pak pokryje podložku návrhu, s rohem vpředu vlevo.

### Pracovní rovina: podložka a tiskárna

{{ui:workspace.printer}} přizpůsobí pracovní rovinu tiskové podložce vaší tiskárny a označí tělesa, která přes ni přesahují, viz [Tisk](chapter:printing). {{ui:workspace.showPlateLabels}} napíše na podložku název projektu, a při zvolené tiskárně i její název a tiskový prostor.

{{ui:workspace.printerPlay}} je místo na stranu, které vytištěný čep potřebuje, aby se otáčel ve vytištěném otvoru na vaší tiskárně. {{ui:workspace.fitTestMake}} položí na podložku test vůle, který ji změří; vůle nových vík, matic, závitových otvorů a dalších tvarů, které do sebe zapadají, spojek nástroje {{ui:editor.tool.split}} a kontroly vůle pak začíná s ní, viz [Tisk](chapter:printing). Ukládá se v tomto prohlížeči, ne v projektu.

{{ui:workspace.size}} dá podložce vlastní velikost, {{ui:workspace.width}} a {{ui:workspace.length}} v milimetrech nebo zvolené jednotce. Mřížka vždy prochází počátkem, takže silnější čáry leží na osách bez ohledu na rozměr podložky.

### Pracovní rovina: mřížka

{{ui:workspace.showGrid}} zobrazí nebo skryje mřížku na podložce. {{ui:workspace.gridBlockSize}} nastavuje rozestup jejích čar a {{ui:workspace.gridMajorEvery}}, zda tmavší čára přijde po každých 5, nebo 10 krocích mřížky; {{ui:workspace.gridMajorColor}} dá této čáře vlastní barvu, kterou převezme i okraj podložky, a když jsou {{ui:workspace.showAxes}} vypnuté, také středový kříž. {{ui:workspace.gridColor}} je barva běžných čar.

Každá čára mřížky se při přiblížení rozšiřuje jako v Tinkercadu a při oddálení zůstává viditelná. Je-li to na vás moc, vypněte {{ui:workspace.gridLinesGrow}} a čáry zůstanou při každém přiblížení široké jeden pixel, jako v náčrtu.

Pokud mřížka zmizela, třeba proto, že byla barva nastavena na barvu podložky, {{ui:workspace.resetGrid}} na konci oblasti {{ui:workspace.workplane}} vrátí její viditelnost, barvy, rozestup a tloušťku čar na standard, zde i ve výchozím nastavení uloženém přes {{ui:workspace.makeDefault}}.

### Výchozí hodnoty tvarů

V {{ui:workspace.shapeDefaults}} vyberete tvar v {{ui:workspace.shape}} a nastavíte, s čím začne, když ho přidáte: jeho barvu, šířku, délku a výšku. Barva je stejná, jakou ukládá {{ui:inspector.saveDefaults}} ve vlastnostech tvaru. {{ui:workspace.useAppDefaults}} vrátí tvar na hodnoty, se kterými ho začíná aplikace. Tvary s vlastním nastavením ho ukazují v {{ui:workspace.shapeDetails}}. Hodnoty platí pro nové tvary, ne pro ty, které už na podložce stojí. {{ui:workspace.customLimit}} nastaví vlastní horní mez toho, jak velký mohou tento tvar udělat úchyty a vlastnosti; ponecháte-li prázdné, platí obvyklé meze.

### Uložená historie

V {{ui:workspace.history}} posuvník {{ui:workspace.savedHistory}} určuje, kolik dokončených akcí zůstane k dispozici pro Zpět po uložení nebo znovuotevření projektu. Výchozí hodnota je 100 akcí na projekt. Nižší limit starší kroky Zpět projektu natrvalo zahodí.

## Když je layerling pomalý

Vše se počítá a vykresluje v prohlížeči. Starší počítač, slabší grafika nebo více velkých monitorů mohou pohled zpomalit. Pomůže:

- **{{ui:workspace.fastMode}}** v {{ui:workspace.appearance}} vypne stíny, obrysy všech těles a setrvačnost kamery. Navíc používá jen základní rozlišení displeje, což může na jemných obrazovkách znamenat až čtyřikrát méně pixelů. Vaše původní nastavení se zachová a po vypnutí rychlého režimu obnoví.
- **Pohled se dál otáčí:** krátké plynulé dobíhání po puštění myši je záměrné. Vypněte {{ui:workspace.cameraInertia}} v {{ui:workspace.controls}}, chcete-li okamžité zastavení jako v Tinkercadu nebo Fusion 360.
- **Jednotlivé volby:** bez rychlého režimu můžete vypnout pouze {{ui:workspace.showShadows}} nebo {{ui:workspace.edgeLines}}.
- **Grafická karta:** v Chrome otevřete `chrome://gpu`, v Edge `edge://gpu`. U WebGL má být „Hardware accelerated“. „Software only“ znamená vypnutou hardwarovou akceleraci. Ve Windows lze také v Nastavení → Systém → Obrazovka → Grafika nastavit pro prohlížeč vysoký výkon, aby používal samostatnou grafiku místo slabší integrované.
- **Zjednodušení importované sítě:** stovky tisíc trojúhelníků zpomalí každý pohled. Postup je v kapitole o souborech v části o zjednodušení sítě.
- **Zavření ostatních karet:** všechny otevřené karty layerlingu i jiné 3D stránky sdílejí stejnou grafickou kartu.
