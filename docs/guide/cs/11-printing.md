---
title: Příprava pro 3D tisk
summary: Výběr tiskárny, upozornění na příliš velký díl a správná orientace na podložce.
---

## Výběr tiskárny

Otevřete nastavení ozubeným kolem v titulním řádku, {{ui:editor.workspaceSettings}}, a přejděte do části {{ui:workspace.workplane}}. V nabídce {{ui:workspace.printer}} vyberte tiskárnu ze seznamu více než 230 běžných modelů značek Bambu Lab, Prusa, Creality, Anycubic, Elegoo a dalších.

![Nastavení pracovní roviny s vybranou tiskárnou. Rozměry podložky a maximální výška tisku vycházejí z profilu sliceru.](shot:settings-workplane)

Projeví se tři změny:

- Pracovní rovina získá rozměry tiskové podložky.
- V jejím rohu se zobrazí název tiskárny a tiskový prostor. Pokud popisky překážejí, vypněte {{ui:workspace.showPlateLabels}} v části {{ui:workspace.workplane}}. Platí to i pro název projektu vlevo vpředu. U tiskáren Bambu Lab H2D, H2D Pro, H2C a X2D jsou na podložce navíc stínované pruhy, kam dosáhne jen jedna ze dvou trysek.
- layerling **upozorní**, když se díl nevejde. Chcete-li odkládat díly vedle podložky bez zprávy, vypněte pod {{ui:workspace.workplane}} volbu {{ui:workspace.warnBedOverhang}}; export přesto varuje. Totéž udělá tlačítko {{ui:status.bedOverhangOff}} přímo ve zprávě.

Většina profilů tiskáren pochází z OrcaSliceru. Pro práci bez konkrétní tiskárny zvolte {{ui:workspace.printerNone}}. Velikost pracovní roviny lze zadat i ručně.

Delta tiskárny, například od FLSun nebo SeeMeCNC či Anycubic Predator, tisknou na kulatou podložku. S některou z nich je kulatá i pracovní plocha, stejně široká jako podložka, a těleso je příliš velké, jakmile přesahuje okraj. Kulaté těleso se měří podle vlastního obrysu, ne podle kvádru kolem něj, takže se vejde i válec skoro tak široký jako podložka.

## Když se díl nevejde

Těleso přesahující podložku se označí. Zpráva uvede, přes které strany přesahuje a o kolik. Stejně se kontroluje **příliš vysoký** díl. Výška se počítá od nejnižší části modelu, stejně jako při položení do sliceru.

![Kvádr je širší než podložka Bambu Lab A1 mini. Zpráva dole uvádí velikost přesahu.](shot:printer-overhang)

Upozornění nebrání další práci. Pomáhá zjistit problém ještě před otevřením sliceru. Příliš velký díl lze často rozdělit pomocí {{ui:editor.tool.split}} a poloviny vytisknout samostatně.

Tlačítko {{ui:status.bedOverhangMove}} ve zprávě vrátí tělesa přesahující přes bok zpět na desku, kolem všeho ostatního; [[Ctrl+Z]] to vrátí zpět.

Pokud díly odkládáte vedle podložky záměrně, klikněte na malý křížek ve zprávě. Upozornění pak pro tato konkrétní tělesa zmizí. Jakmile se jedno z nich znovu vejde a vy ho později přesunete ven, nebo začne přesahovat jiné těleso, zpráva se vrátí. Skrytá tělesa se nikdy nepočítají, takže funguje i skrytí odložených dílů.

## Správná orientace dílu

Poloha na podložce ovlivňuje pevnost i vzhled výtisku. V části {{ui:editor.group.arrange}} pomohou dva nástroje:

- {{ui:editor.tool.layFlat}}: klikněte na plochu a díl se touto stranou položí dolů. Orientaci pro tisk tak zvolíte jediným kliknutím.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): položí na pracovní rovinu díl, který se vznáší nad ní.

Několik praktických pravidel:

- Velké rovné plochy pokládejte dolů. Nejlépe přilnou.
- Dlouhé namáhané díly orientujte tak, aby vrstvy nebyly kolmé ke směru zatížení. Spojení mezi vrstvami bývá nejslabším místem.
- Vyhněte se převisům přes 45°, případně ve sliceru zapněte podpěry.

## Zobrazení převisů

V nabídce vedle oka ({{ui:editor.visibilityOptions}}) zapněte **Zobrazit převisy**. Plochy mířící dolů pod úhlem větším než 45° se červenobíle vyšrafují. Zde by tiskárna potřebovala podpěry. Plochy ležící na podložce se neoznačují. Už při návrhu tak vidíte, zda se koule, oblouk nebo vodorovný otvor vytiskne bez podpěr. Právě k tomu slouží [kapkovitý otvor](chapter:threads-and-mechanics). Po otočení dílu nebo položení na jinou plochu pomocí {{ui:editor.tool.layFlat}} se šrafování okamžitě přepočítá.

Mezní úhel nastavíte v části {{ui:workspace.appearance}}, od 30° pro opatrnější tisk po 70° pro tiskárny s dobrým chlazením výtisku. Plocha, která leží uvnitř jiného tělesa nebo se o něj opírá, může zůstat šrafovaná, ale nezapočítává se do údajů pod pohledem ani do kontroly tisku: vytiskne se jako vnitřek toho tělesa.

## Podpěrná žebra pro šikmý díl

Díl tištěný šikmo na hraně, třeba pod 45°, často žádné podpěry nepotřebuje: jeho plochy jsou dost strmé. Stojí ale na úzké hraně a může se převrhnout. {{ui:supportRib.title}} ho drží: pod jeho spodní plochou stojí s malou mezerou tenké žebro na oválné patce a drobné můstky díl přidržují. Díl nejdřív otočte na hranu a nechte ho stát na podložce.

![Deska tištěná nastojato pod 45°, držená podpěrným žebrem pod svou spodní plochou.](shot:support-rib)

1. Vyberte díl a klikněte na {{ui:supportRib.title}} ve skupině {{ui:editor.section.splitShape}} na pásu, klikněte na díl pravým tlačítkem nebo nástroj najděte přes [[Ctrl]]+[[K]].
2. Klikněte na spodní plochu tam, kde má žebro stát. Plocha musí mířit dolů, být skloněná mezi 15° a 75° a sahat až na podložku; žebro vede od místa kliknutí rovně dolů po ploše. Je-li spodní hrana dílu zaoblená nebo zkosená, smí plocha končit až 3 mm nad podložkou: klikněte na rovnou plochu nad zaoblením.
3. Nastavte {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} a {{ui:supportRib.firstLayer}} jako ve svém sliceru. Žebro je silné dvě dráhy trysky, mezera k dílu půl dráhy; každý můstek je široký jednu dráhu a vysoký přesně jednu vrstvu a leží na vrstvě tisku, takže ho slicer vytiskne jako jednu tenkou dráhu, která se čistě odlomí. {{ui:supportRib.height}} udává, jak vysoko žebro sahá po ploše (zpočátku do poloviny), {{ui:supportRib.bridgeSpacing}}, jak daleko od sebe jsou můstky, v celých vrstvách.
4. V {{ui:supportRib.more}} lze ručně nastavit tloušťku, mezeru, šířku můstků a tloušťku patky (do té doby se řídí tryskou a vrstvami), a také šířku patky a zaoblení u patky a nahoře. Když je {{ui:supportRib.bridgeGap}} větší než 0, můstky už nezasahují do dílu, ale končí o tolik před ním, měřeno ve vrstvě: slicer pak každý vytiskne jako samostatnou dráhu, která drží díl rozmáčknutou linkou a oddělí se beze stopy (polovina linky, 0,2 mm u trysky 0,4 mm, je dobrý začátek). Zvětšete k tomu {{ui:supportRib.gap}}, aby můstky stále překlenuly její část.
5. {{ui:supportRib.apply}} žebro přidá. S {{ui:supportRib.bundle}} (zpočátku zapnuto) jsou žebro a díl seskupené: pohybují se spolu a jdou do sliceru jako dvě tělesa vedle sebe, při tisku spojená můstky.

Žebro je síťové těleso: chcete-li ho změnit, smažte ho a vytvořte znovu. Každé použití vytvoří jedno žebro; před jeho vytvořením můžete zvolit jinou plochu tlačítkem {{ui:supportRib.repick}}, pro další žebra otevřete nástroj znovu nebo žebro opakujte pomocí {{ui:editor.tool.array}}. Žebro nesmí nikde vniknout do dílu a díl musí stát na podložce - jinak okno řekne proč. Nastavení si tento prohlížeč pamatuje pro další žebro.

{{ui:clearance.title}} a {{ui:printCheck.title}} žebro znají: to, že jeho můstky zasahují do dílu a že žebro i můstky jsou tenké a leží jednu vrstvu vysoko přes mezeru, je záměr a nehlásí se. Žebro vytvořené v layerling 1.148.0 toto označení ještě nemá; vytvořte ho znovu a kontroly ho vynechají.

## Tloušťka stěn, vůle a zkosení

- Stěna by měla mít nejméně dvě šířky extruzní čáry, tedy přibližně 0,8 mm při trysce 0,4 mm. Pevnější díly potřebují 1,2 až 2 mm.
- Mezi vzájemně zasouvanými díly je potřeba vůle, obvykle 0,2 až 0,4 mm podle tiskárny. Před velkým výtiskem zkuste malý zkušební pár.
- Spodní hranu položenou na podložce lze lehce zkosit, aby první vrstva nepřesahovala do stran, tedy nevznikala „sloní noha“.

## Vůle vaší tiskárny: test vůle

Každá tiskárna tiskne otvory o něco menší a čepy o něco silnější, než jsou nakreslené, každá o jinou hodnotu. Vůle, kterou dva vytištěné díly potřebují, je proto zpočátku odhad. Změřte ji raději jednou: v nastavení v části {{ui:workspace.workplane}} položí {{ui:workspace.fitTestMake}} na podložku test vůle. Je to destička 60 × 20 × 4 mm se sedmi otvory pro jeden čep 5 mm, každý nakreslený jako 5 mm plus dvakrát 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 nebo 0,40 mm, s vystouplou hodnotou vedle, a k tomu samotný čep 5 mm, který stojí vedle destičky a nahoře má malé zkosení. Skládá se z běžných tvarů, takže se tiskne se zbytkem podložky, bez podpěr.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Na tiskárně, jejíž podložka jezdí dopředu a dozadu, se vysoký tenký čep může rozkývat, uvolnit nebo vyjít dole zvlněný, s límcem i bez. Před vytvořením zkoušky lícování zaškrtněte {{ui:workspace.fitTestBase}}: čep pak stojí na malé 10mm destičce, která drží na podložce. Stěny jejího lůžka se nedotýká, stojí na malém výstupku v jeho dně; po tisku čepem zakývejte a odlomí se.

Vytiskněte ho tak, jak leží, a pak zasouvejte čep zkoseným koncem napřed do otvorů, od nejužšího. **Nejužší otvor, ve kterém se čep ještě otáčí,** udává vůli vaší tiskárny. Zadejte jeho číslo do pole {{ui:workspace.printerPlay}} nebo ho klikněte mezi hodnotami pod polem. Vůle platí na stranu, v milimetrech, a prohlížeč si ji pamatuje pro všechny projekty; prázdné pole znamená neměřeno.
S více tiskárnami nejprve v {{ui:workspace.printer}} vyberte tu, na které tisknete: každá tiskárna si pamatuje vlastní vůli a nová použití vycházejí z vůle tiskárny nastavené pro návrh. Tiskárna bez vlastní vůle použije vůli nastavenou, když nebyla vybrána žádná tiskárna.

Od té chvíle začínají nová použití s vůlí místo vestavěné hodnoty: {{ui:lid.gap}} a {{ui:lid.hingePinPlay}} v nástroji {{ui:editor.tool.lid}}, vůle nových tvarů {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} a {{ui:shape.energyChain}} a také {{ui:prop.uChannelLid}} u U-kanálu, {{ui:prop.clearance}} nové matice nebo závitového otvoru – dvojnásobek vůle, protože jde o místo přes celý průměr – a {{ui:clearance.threshold}} v nástroji {{ui:editor.tool.clearance}}. Stejně tak {{ui:split.connectorClearance}} všech spojek v nástroji {{ui:editor.tool.split}}. Také {{ui:jigsaw.play}} v nástroji {{ui:editor.tool.jigsaw}} začíná vůlí tiskárny. Stejně tak {{ui:adapter.joinGap}} v nástroji {{ui:editor.tool.adapter}} a {{ui:lightLetters.clearance}} u tvaru {{ui:shape.lightLetters}}. Začíná jí i {{ui:cutOut.clearance}} v nástroji {{ui:editor.tool.hollow}} se stěnami {{ui:shell.direction.outward}}. Dokud takové pole tuto hodnotu drží, říká „{{ui:printerPlay.fromFitTest}}“ vedle něj, odkud číslo pochází. Pant tištěný vcelku a klouby nástroje {{ui:editor.tool.flexi}} si nechávají svých 0,4 mm: při tisku v jednom kuse musí jejich mezery zůstat otevřené i mezi vrstvami, a to čep vytištěný zvlášť neměří. Místo pro zalisování magnetu (kromě magnetů nástroje {{ui:editor.tool.split}}) nebo klíče Gridfinity a místo pro koupenou zásuvku či desku si také nechávají své vlastní hodnoty. Tělesa, která už v projektu jsou, se nikdy nezmění, a stejně tak projekt, který otevřete.

## Kontrola rozměrů na papíře

Díl, který má k něčemu pasovat - k ventilátoru, desce plošných spojů, rozteči otvorů - rychle ověříte na papíře před 3D tiskem. List papíru zabere vteřiny; zkušební výtisk stojí čas a filament, a když rozměr nesedí, musí se tisknout znovu.

1. Vyberte díl, klikněte na {{ui:editor.export}} a zvolte formát **2D**, potom PDF.
2. V poli {{ui:export.drawing.paper}} vyberte papír v tiskárně, A4, A3, US Letter nebo US Tabloid. Větší výkres se rozdělí na více stránek.
3. Tiskněte na 100 % nebo ve „skutečné velikosti“, nikdy „přizpůsobit stránce“.
4. Změřte na listu pravítkem jeden celkový rozměr. Souhlasí-li s uvedeným číslem, je výtisk v měřítku: přiložte skutečný díl.

Papír neukáže odchylky vaší 3D tiskárny: plast se trochu smrští a otvory vyjdou těsnější. To ukáže test lícování výše. Více o výkresu je v kapitole [Soubory, ukládání a sdílení](chapter:files-and-saving).

## Kontrola tisku

{{ui:editor.tool.printCheck}} vedle {{ui:editor.tool.clearance}} ve skupině {{ui:editor.group.print}} projde vybrané objekty, nebo všechny viditelné, když není nic vybráno, a v jednom okně řekne, co by se při tisku pokazilo. Každý z pěti řádků je zelený, když nic nenašel, a oranžový s tím, co a kde, když ano:

- **{{ui:printCheck.thin.title}}**: místa tenčí než dvě linky trysky - 0,8 mm u trysky 0,4 mm. Slicer takovou stěnu vynechá, nebo ji vytiskne jako jednu slabou linku. Nahoře v okně v části {{ui:printCheck.nozzle}} vyberte svou trysku (0,2 až 0,8 jedním kliknutím, jinou do pole). Tenká místa se na tělesech obarví červeně se světlou mřížkou a řádek uvede nejtenčí místo a kolik plochy je příliš tenké. Místa pod 1 mm² a ostré hrany, například hrana klínu, se nepočítají.
- **{{ui:printCheck.floating.title}}**: těleso nebo oddělený díl tělesa, který se nedotýká podložky ani jiného dílu (s tolerancí 0,05 mm). Tiskl by se ve vzduchu. Díl, který leží na stojícím dílu, je v pořádku. Uvádí se tu i díl, který leží celý pod pracovní rovinou: nevytiskne se z něj nic.
- **{{ui:printCheck.contact.title}}**: díl na podložce, jehož první vrstva je na jeho výšku velmi malá, například koule nebo kužel na špičce. Během tisku se může uvolnit. Upozornění přijde pod 0,5 mm² dosedací plochy, měřené 0,1 mm nad podložkou, na každý milimetr výšky: koule je vždy pod tím, krychle 10 mm má 10.
- **{{ui:printCheck.overhang.title}}**: stejná čísla jako u **Zobrazit převisy**, s úhlem, který je tam nastavený.
- **{{ui:printCheck.openMesh.title}}**: importovaná síť s otevřenými hranami nebo s hranami, které sdílejí tři a více ploch. Slicer pak musí hádat, kde je u takové sítě vnitřek.
  Jsou-li otvory malé nebo jde o malé rovinné mezery, tlačítko {{ui:printCheck.openMesh.closeHoles}} je uzavře v jednom kroku zpět a ověří uzavření sítě; velké otvory zůstávají otevřené.

![Miska, jejíž pravá stěna má jen 0,6 mm: Zkontrolovat tisk ji obarví červeně a uvede ji v okně.](shot:print-check)

{{ui:printCheck.show}} u řádku tam přenese kameru; vybere díly ve vzduchu, díly s malou opěrou a otevřené sítě, a u převisů zapne **Zobrazit převisy**. Dokud je nález vidět, je na jeho tlačítku {{ui:printCheck.hide}} a kliknutí ho zase skryje, takže si můžete prohlédnout jeden nález samostatně. Tenké stěny jsou vidět od začátku. Po zavření okna je **Zobrazit převisy** zapnuté nebo vypnuté jako předtím (když ho mezitím přepnete ručně, zůstane tak). Tělesa, která se překrývají, se kontrolují sloučená, jak je sloučí slicer. Když model změníte, zatímco je okno otevřené, objeví se {{ui:printCheck.stale}}; klikněte na to nebo na {{ui:printCheck.checkAgain}}. [[Esc]] okno zavře. Na modelu se nic nezmění. AI dělá stejnou kontrolu přes `layerling_check_print`. Okno jen kontroluje, nic netiskne ani neukládá: k tisku model exportujte pro slicer pomocí {{ui:editor.export}} ve skupině {{ui:editor.group.file}}. {{ui:printCheck.openExport}} v okně kontrolu zavře a otevře export.

### Analýza tisku a zobrazení vrstev

{{ui:editor.tool.layerCheck}} vedle {{ui:editor.tool.printCheck}} jde o krok dál: rozřeže vybrané objekty (nebo všechny viditelné) na vrstvy, které tiskárna klade, a porovná každou vrstvu s tou pod ní, a to najednou. Nemusíte listovat vrstvami, abyste problém našli: okno vypíše své **nálezy**, nejprve problémy (červeně), pak upozornění (žlutě), odspodu nahoru. Každý řádek říká kde a jak vážné, například „Vrstva 83–97 (16,6–19,4 mm): Převis 62°, 1,4 cm²“, a co pomůže. Vrstvy za sebou se stejným problémem na stejném místě tvoří jeden nález.

![Analýza tisku koule.](shot:layer-view)

Než se podívá na vrstvy, zkontroluje celek: díl, který zasahuje do tiskové podložky ({{ui:finding.kind.inBed}}; vrstvy pod pracovní rovinou se nepočítají), díl, který se nad ní vznáší, síť, která není uzavřená, díl větší než tiskárna zvolená v nastavení. Pak vrstvu po vrstvě: {{ui:finding.kind.unsupported}} (místo, které začíná bez ničeho pod sebou, třeba ramena písmene T), {{ui:finding.kind.overhang}} (upozornění od 45°, problém od 60° od svislice), {{ui:finding.kind.bridge}} (upozornění od rozpětí 10 mm), {{ui:finding.kind.thinWall}} (pod dvě šířky čáry trysky), {{ui:finding.kind.smallIsland}} (samostatné místo pod 2 mm², které pokračuje 2 mm nebo víc) a {{ui:finding.kind.adhesion}}. {{ui:layerCheck.layerHeight}} a {{ui:layerCheck.nozzle}} zvolíte nahoře; meze jsou pod {{ui:layerCheck.advanced}}. Místa pod 0,05 mm², třeba špička nebo poslední vrstva, se nehodnotí. Kontrola běží na pozadí s ukazatelem průběhu; {{ui:layerCheck.stop}} ji hned zastaví.

Klikněte na nález: **zobrazení vrstev** se otevře na první vrstvě, které se týká, kamera přejede k místu, místo se na vrstvě obarví červeně nebo žlutě a vrstvy pod ním zůstanou vidět. Posuvník stojí svisle vedle profilu průřezu po výšce; značky vedle něj ukazují, kde jsou nálezy, a klik na značku tam skočí. Na posuvníku [[↑]], [[↓]], [[←]] a [[→]] posunou o jednu vrstvu, [[Page Up]] a [[Page Down]] o deset, [[Home]] a [[End]] skočí na konce, [[Mezerník]] přehrává, [[N]] přejde na další nález a [[Shift+N]] na předchozí. {{ui:layerCheck.view.mode}} ukazuje {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} nebo {{ui:layerCheck.view.mode.range}}; vrstvy, které teprve přijdou, se mohou zobrazit jako slabý stín. Kde má layerling pro nález nástroj, otevře ho tlačítko: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} nebo {{ui:finding.action.supportRib}}. Po změně se seznam označí jako zastaralý, dokud nekliknete na {{ui:layerCheck.checkAgain}}. Zavření okna vrátí kameru, kde byla. Není to náhled sliceru: podpěry, výplň a čas tisku určuje slicer.

## Dokončení

Zvolte {{ui:editor.export}} a formát **STL** nebo **3MF**. STL je nejjednodušší. 3MF uchovává názvy a barvy jednotlivých těles, a hodí se proto pro vícebarevný tisk. Exportní okno také odhaduje, kolik gramů a metrů filamentu by díl potřeboval se stěnami a výplní (a pod tím ukazuje hmotnost plného dílu). Podrobnosti najdete v kapitole [Soubory a ukládání](chapter:files-and-saving).
