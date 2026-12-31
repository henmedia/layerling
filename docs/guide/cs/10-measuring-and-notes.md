---
title: Měření a poznámky
summary: Měření vzdáleností, pravítko a úhelník, vzdálenosti od počátku, poznámky připojené k dílu a referenční body pro přichytávání.
---

Přesné modelování vyžaduje měření. layerling nabízí několik nástrojů, které se do exportu nezahrnují. Tloušťku stěn a mezery uvnitř dílu nejsnáze změříte v [pohledu v řezu](chapter:view-and-workplane) pomocí {{ui:camera.sectionMeasure}}.

## Měření vzdáleností

Nástroj je ve spodní části levé lišty pohledu, {{ui:camera.tapeTools}}. Měří vzdálenosti mezi rohy, hranami a plochami. Kliknutím otevřete nabídku osmi tlačítek. {{ui:camera.addMeasurement}} je hned zapnuté, takže další dvě kliknutí v pohledu už měří; druhé kliknutí na toto tlačítko nástroj odloží a nabídka zůstane otevřená. Jsou-li měření skrytá, zůstane vypnuté, dokud na něj nekliknete. Překáží-li, přetáhněte ji za úchyt vlevo na jiné místo. Dvojklik na úchyt ji vrátí.

![Nabídka měření: přidání, přesunutí bodů, odebrání, tyč podél měření, celé hrany, vzdálenost mezi dvěma prvky, zobrazení nebo skrytí měření a odstranění všech měření.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Klikněte na první bod, přesuňte ukazatel k druhému a znovu klikněte. Zobrazí se vzdálenost a před ní osy, podél kterých měření vede: X, Y nebo Z u přímého, XY, XZ nebo YZ napříč rovinou, 3D pro všechny tři. Najeďte na popisek a uvidíte, jak daleko měření sahá podél každé osy; na bodu uvidíte jeho souřadnice. Při umisťování druhého bodu se osy, vzdálenost a rozsah podél každé osy zobrazují vedle ukazatele. Měření, které leží většinou za jiným tělesem, zbledne; po najetí na jeho čáru nebo popisek se znovu zobrazí naplno. Na protější hraně nebo ploše se druhý bod při přiblížení ukazatele přichytí kolmo k prvnímu – nebo kdekoli na této hraně či ploše, když držíte [[Shift]]. Podél téže plochy nebo na pracovní rovině drží [[Shift]] měření rovně podél hlavní osy. Bez [[Shift]] se druhý bod přichytí i rovně podél X, Y nebo Z od prvního, když se ukazatel přiblíží k tomu místu na hraně nebo ploše jiného dílu: od konce jednoho dílu ke konci druhého tak měření vede podél jediné osy. Roh bližší ukazateli má stále přednost, takže šikmé měření z rohu do rohu zůstává možné. Kromě rohů a hran se bod přichytí také ke středu rovné plochy pod ukazatelem a ke středu kruhové hrany, například okraje otvoru nebo válce: nabízený střed označuje malý křížek v kroužku; když se k němu ukazatel přiblíží, bod se na něj přichytí a nápověda řekne, čeho je to střed ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} nebo {{ui:camera.tapeCentreCircle}}). Otvor široký v pohledu jen pár pixelů, třeba 3mm otvor pro šroub na velkém dílu viděném celém, dává svému středu širší záchyt než svému okraji, takže můžete měřit od otvoru k otvoru bez přibližování; pro kliknutí na samotný okraj kvůli průměru pohled trochu přibližte.
   Nabízí se i střed šestihranného, čtvercového nebo jiného pravidelného mnohoúhelníkového otvoru. Rohy a hrany, které zakrývá těleso, se nepočítají: na dílu plném otvorů už otvory ve stěně vzadu neberou kliknutí a roh hluboko dole ho už nebere okraji širokého otvoru vpředu. Měření jsou kreslena tence, jako připnuté rozměry, takže mohou zůstat na obrazovce při navrhování; jejich body se zvětší, dokud je pásmo otevřené.
   Po prvním kliknutí drží klepnutí na [[X]], [[Y]] nebo [[Z]] druhý bod na této ose procházející prvním, jako v Blenderu; ukazuje to barevná čára a hlášení nahoře a stejná klávesa znovu ho uvolní. Plochy pak ukazatel nezachytávají: roh nebo hrana pod ukazatelem dál udává svou polohu podél osy a jinde bod sleduje ukazatel podél čáry, v mřížce. Chcete-li změřit výšku dílu, klikněte na jeho horní roh, klepněte na [[Z]] a klikněte na podložku.
2. **{{ui:camera.moveMeasurement}}:** Přetáhněte měřicí body; hodnota se průběžně mění. Klepnutí na [[X]], [[Y]] nebo [[Z]] během tažení drží bod na této ose procházející místem, kde začal.
3. **{{ui:camera.deleteMeasurement}}:** Po zapnutí klikněte na měření, které chcete odstranit. Dokud je aktivní **{{ui:camera.addMeasurement}}**, podržením [[Shift]] nebo [[Ctrl]] (na Macu [[Cmd]]) a kliknutím na měřicí bod nebo čáru ji odstraníte hned bez přepínání režimu.
4. **{{ui:camera.tapeWholeEdges}}:** Kliknutí na hranu změří celou její délku. Kulatá hrana ukáže svůj průměr (Ø), například okraj otvoru nebo válce, a oblouk svůj poloměr (R); najetím na číslo zobrazíte délku podél hrany. Při vypnutí se na hranu umístí bod a druhý můžete zvolit kdekoliv. Změříte tak průměr i jiné vzdálenosti. [[Alt]] režim pro jedno kliknutí obrátí. Na kružnici se při přiblížení ukazatele přichytí bod protilehlý prvnímu. Body leží na skutečné kružnici, takže průměr vyjde přesně. Průměr změřený na celé hraně zůstane, i když otvor nebo válec dostane jiný průměr kolem téhož středu, třeba přes průměr otvorů skupiny: přesune se na novou hranu a ukáže novou hodnotu. Také míry na rozích a rovných hranách jdou s tělesem, když změníte jeho velikost nebo nastavení, dokud tento roh nebo hranu ještě má.

   **{{ui:camera.tapeElements}}:** Je-li zapnuto, první kliknutí vybere hranu, plochu, roh nebo střed a druhé ten druhý prvek a změří se nejkratší vzdálenost mezi nimi, bez [[Alt]] a [[Shift]]. Kruhový okraj zastupuje svůj střed. Co by kliknutí vzalo a co už je vybráno, svítí světle modře; světle modrá čára ukazuje, kde se měří.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** Skryje umístěná měření bez jejich smazání, nebo je znovu zobrazí.
6. **{{ui:camera.deleteAllMeasurements}}:** Odstraní všechna měření. Protože operaci nelze vrátit, program si vyžádá potvrzení. Bez měření nemá příkaz co odstranit.
7. **{{ui:camera.tapeMarkMiddle}}:** Uprostřed každého měření je malá kulatá značka se spodní polovinou vyplněnou. Vytvoří [referenční bod](#referencni-body) ve středu měření. U kruhové hrany, například okraje otvoru, je to střed kružnice, a to i u importované sítě. U průměru nebo přímého měření vznikne bod v polovině úsečky. Přetahovaný tvar se na něj přichytí svým středem. Již existující bod se nevytváří znovu. Měřicí pásmo se k referenčním bodům přichytává stejně jako k rohům. Chcete-li měřit od středu kružnice nebo úsečky, nejprve jej označte a potom na bod klikněte.
8. **{{ui:camera.tapeTypeLength}}:** Leží-li aspoň jeden konec přímého měření na tělese, lze na jeho číslo kliknout. Zadejte novou délku a stiskněte [[Enter]]: těleso u druhého bodu se posune podél změřené čáry, až je vzdálenost přesně taková, jako u pravítka v Tinkercadu. Je-li vybráno jen těleso u prvního bodu, posune se to. Měřicí body zůstávají na tělese, takže měření jde s ním. Měřte od rohu, hrany nebo středu plochy či otvoru, a díly tak umístíte na přesnou vzdálenost: od středu otvoru ke středu horní plochy válce se válec posune střed na střed. Záporná délka ho posune o tolik za první bod, třeba 5 mm dovnitř za hranu kvádru. [Referenční bod](#referencni-body) nepatří k žádnému tělesu, mezi dvěma referenčními body se proto nic neposune. Vede-li měření podél dvou nebo tří os, má pole pod délkou ještě políčko pro každou z nich (ΔX, ΔY, ΔZ, vzdálenosti, které se ukážou při najetí na číslo): zadejte hodnotu tam a těleso se posune jen podél této osy. [[Tab]] přechází z políčka na políčko, [[Esc]] pole zavře a nic neposune. Při najetí na číslo uvidíte, které těleso se posune, nebo proč žádné nemůže: je zamčené nebo skryté, oba body leží na stejném tělese, žádný neleží na tělese, nebo byla změřena celá hrana. Hlášení potom řekne, co se posunulo a o kolik; jedno Zpět to vrátí.
9. **Tloušťka pod ukazatelem:** Dokud je aktivní **{{ui:camera.addMeasurement}}** a ještě není umístěn žádný bod, ukáže najetí na plochu, jak je tam těleso tlusté: měřeno kolmo k ploše přímo dovnitř až tam, kde materiál končí, s čárkovanou čarou skrz těleso. U vydutého boxu je to stěna, u plného kvádru celý kvádr, na boku válce jeho průměr. Přejíždějte ukazatelem po dílu a zkontrolujte jeho stěny, aniž byste umístili měření.
10. **{{ui:camera.tapeBar}}:** Vytvoří tyč s konci ve dvou bodech měření: vzpěru, táhlo nebo příhradový nosník, aniž byste počítali úhel. Nejprve změřte, pak klikněte na tlačítko a potom na čáru nebo číslo měření; kliknutí na další měření vytvoří další tyč. Dvě pole vedle tlačítka nastavují průměr, který začíná průměrem vaší poslední tyče, a jak daleko tyč přesahuje za každý bod. Na začátku je to 0, tyč tedy končí přesně v bodech: pokud přesahuje, může u tenké stěny vyjít na druhé straně. Je to běžný {{ui:shape.cylinder}} z knihovny tvarů, takže s ním funguje každý nástroj. Měření zůstane a jedno vrácení zpět odebere jen tyč. Tyč se neposune se stěnou, o kterou se opírá. Podél zakřivené hrany tyč vytvořit nelze.

[[Esc]] ukončí režim měření.

## Pravítko

{{ui:shape.ruler}} vložíte z knihovny tvarů. Je to pouze měřicí pomůcka: neexportuje se a nelze ji slučovat ani odečítat. U těles dotýkajících se pravítka nebo zasahujících přes něj zobrazí rozměr přímo v pohledu. Číselný údaj lze upravit a těleso se podle něj změní. Postavte pravítko na výšku nebo ho nakloňte a měří ve svém směru: svisle vedle tělesa ukazuje jeho výšku. Plovoucí tlačítko plus vytvoří kopii měřeného tvaru; zobrazuje se, když pravítko leží naplocho. Natištěná stupnice je v milimetrech podél jedné dlouhé hrany s očíslovanými desítkami a v palcích podél druhé, s čárkou na každou šestnáctinu palce a očíslovanými celými palci. Stupnice jednotky, ve které pracujete (přepínač vpravo dole), běží podél horní hrany; pravítko užší než 15 mm nese jen tu.

## Úhelník

Pro měření v pravém úhlu použijte {{ui:camera.cornerRulerTool}} v liště pohledu a klikněte na pracovní rovinu. Vloží se dvě kolmá ramena s ryskami. Ani úhelník není tělesem. Kliknete-li blízko rohu objektu, jeho počátek se přesně přichytí k tomuto rohu. Projekt si úhelník uchovává tam, kam jste ho položili, i v uloženém souboru `.lyl`: při dalším otevření je na stejném místě, stejně natočený a měří od stejných bodů, dokud ho neodstraníte. Pokud ho potřebujete skoro v každém návrhu, zapněte v nastavení pod {{ui:workspace.measurement}} volbu {{ui:workspace.startWithCornerRuler}}: každý nový návrh pak začne s úhelníkem a {{ui:workspace.startCornerRulerPlace}} ho umístí do počátku souřadnic nebo do levého předního rohu tiskové podložky, s rameny dlouhými jako podložka.

![Úhelník na pracovní rovině vedle tělesa: dvě ramena v pravém úhlu s ryskami a držadlo s malými tlačítky.](shot:framing-square)

Úhelník leží na pracovní rovině. Je-li rovina umístěna na boku tělesa, leží tam i úhelník, viz [Pohled a pracovní rovina](chapter:view-and-workplane). Pro kótování na svislé stěně na ni nejprve položte pracovní rovinu, úhelník přiložte k levému hornímu rohu a klikáním na úchyt natočte ramena doprava a dolů.

- **Tažením úchytu** měníte polohu.
- **Krátkým kliknutím na úchyt** otočíte úhelník o 90°.
- **×** vedle úhelníku jej odstraní.
- **Tažením malého kroužku na konci ramene** rameno prodloužíte nebo zkrátíte, po celých milimetrech. Nejspodnější tlačítko pod úchytem, {{ui:ruler.armsToPlate}}, nastaví obě ramena na šířku a hloubku tiskové podložky tiskárny zvolené v nastavení. Úhelník si délky ramen pamatuje s návrhem a nově umístěný je převezme.
- **{{ui:ruler.arms}}** (tlačítko se třemi osami, hned nad ním) otevře přepínač pro každé rameno, pojmenovaný podle osy, podél které vede. Kromě dvou ramen v rovině je tu třetí, které stojí v rohu kolmo k pracovní rovině: na podložce míří nahoru podél Z, s vlastní stupnicí, pro válec nebo cokoli, co stavíte do výšky. Na začátku je vypnuté: klikněte na jeho písmeno a zobrazí se, a tažením malého kroužku na jeho konci ho prodloužíte nebo zkrátíte. Ramena v rovině se stejně vypínají, když překážejí; jedno rameno zůstane vždy. Zelená čísla vybraného tělesa zůstávají, ať jsou vidět kterákoli ramena, a návrh si pamatuje, která to jsou.
- **Malé tlačítko vlevo od úchytu** přepíná měření od vnějšího okraje tělesa, se symbolem čar, nebo od jeho středu, se zaměřovacím křížem. Stejný malý přepínač je i u každého zeleného čísla a nastavuje pouze danou kótu. U stojícího válce tak můžete měřit v obou ramenech ke středu a ve výšce ke spodní straně, u ležícího napříč ke středu a podélně ke konci. Pokud se všechna tři nastavení shodují, tlačítko u úchytu ukáže společný režim.

U těles umístěných u ramen úhelník automaticky ukazuje rozměry, ať jsou vybraná, nebo ne: u těles uvnitř úhelníku, vedle ramene nebo přes něj. Těleso mimo něj, za rohem nebo vedle ramene zvenku rozměry neukazuje. To funguje pouze na základní podložce, nikoli na boční stěně. Tlačítko se šipkou pod úchytem úhelníku to vypne, takže míry ukazují jen vybraná tělesa; ukládá se s projektem.

Po výběru tělesa se zeleně zobrazí vzdálenosti od rohu podél obou ramen i výškově. Kliknutím na zelené číslo zadáte požadovanou vzdálenost a těleso se přesune. Více vybraných těles se posuzuje jako celek: měří se společný obrys a zadaná hodnota přesune celý výběr bez změny vzájemných poloh.

Vodicí čáry zelených čísel vedou po podložce, tedy po rovině, ve které úhelník leží, k bodu pod tělesem nebo vedle něj; výška má vlastní šipku. Přepínač každého čísla sedí přímo v jeho rámečku. Ramena i rysky jsou čáry v prostoru: těleso před nimi je zakrývá, jako by zakrývalo skutečný úhelník. Malé oko pod úchytem to přepíná: s přeškrtnutým okem tělesa úhelník zakrývají (výchozí stav); s otevřeným okem zůstává úhelník viditelný přes vše. Čísla na ramenech zblednou tam, kde před nimi stojí těleso.

V režimu středu vedou zelené rozměry do středu tělesa, včetně výšky. Střed koule tak umístíte přesně 15 mm od okraje bez odečítání poloměru. Otvor na stěně umístíte například 40 mm zleva a 190 mm shora tak, že jej vyberete, zapnete měření od středu a zadáte 40 a 190. Výška v tomto případě směřuje ven ze stěny.

Měřicí nástroj i úhelník zůstávají na místě při přechodu do náčrtu a zpět do 3D. Ani jeden se neukládá do historie. Úhelník se s projektem ukládá, stejně jako měření měřicího nástroje, v prohlížeči i v souboru .lyl: po otevření projektu jsou zase tam. Tlačítko s okem mezi tlačítky měřicího nástroje všechna měření skryje a znovu zobrazí; uloží se i to, zda jsou skrytá, a kdo měření přidá, posune nebo smaže, uvidí je předtím znovu.

## Úhloměr

Úhel změříte tlačítkem {{ui:camera.protractor}} v liště pohledu. Vedle něj se otevře řada tlačítek, a dokud na tlačítko znovu nekliknete nebo nestisknete [[Esc]], měří každé kliknutí do pohledu úhloměrem. Stejně jako měření vzdáleností se přichytává k rohům a hranám těles; vedle těles položí bod na podložku.

![Úhloměr měří úhel shora: tři kliknuté body, oblouk mezi rameny, úhel ve stupních a řada tlačítek vedle nástroje.](shot:protractor)

- {{ui:camera.protractorPoints}}: nejprve klikněte na vrchol úhlu, pak na bod na každém rameni. Už při umisťování posledního bodu se úhel zobrazuje; po třetím kliknutí zůstane, s obloukem mezi rameny. Je to úhel ve vrcholu, od 0° do 180°. Při pohledu přímo shora, zepředu nebo z boku měří úhel tak, jak je tam vidět: horní roh a dolní roh přímo pod ním jsou tentýž bod. V šikmém pohledu je to úhel v prostoru.
- {{ui:camera.protractorFaces}}: klikněte na dvě rovné plochy. Krátká modrá čárka na každé ukazuje, kam plocha směřuje, a popisek uvádí oba úhly, které plochy svírají, menší jako první: zkosení 45° proti horní ploše dá 45° · 135°, dvě stěny kvádru jen 90°. Zakřivená plocha nemá jediný směr, proto úhloměr žádá rovnou plochu.
- {{ui:camera.protractorAxes}}: klikněte na začátek a konec čáry, třeba podél hrany. Popisek uvádí její úhly vůči X, Y a Z, od prvního bodu ke druhému: čára stoupající pod 30° doprava dá X 30° · Y 90° · Z 60°. Nad 90° míří čára k minusu, takže čára klesající svisle dolů dá Z 180°.

Další kliknutí po hotovém úhlu začne nový a {{ui:camera.protractorClear}} jej odstraní. Úhel sleduje tělesa, když je posunete nebo otočíte. Nic z něj se neukládá ani nejde do historie: zmizí, jakmile úhloměr odložíte.

## Vzdálenosti od počátku a při přesouvání

V nastavení {{ui:workspace.appearance}} jsou dva přepínače průběžného kótování:

- {{ui:workspace.showMoveDimensions}} zobrazuje posunutí během tažení. Patří sem i zvedání modrou šipkou nad tělesem, měřené podél jeho přední hrany. Svůj posun ukazují i klávesy se šipkami: stisky se sčítají, dokud nevyberete něco jiného nebo nezačnete táhnout, a [[Ctrl]]+[[↑]] a [[Ctrl]]+[[↓]] ukazují posun nahoru nebo dolů. Po puštění klikněte na takové číslo a napište přesnou vzdálenost; záporná hodnota jde dolů.
- {{ui:workspace.showOriginDimensions}} zobrazuje vzdálenosti výběru od počátku podložky, i při výběru více těles. Výběr, který nestojí na podložce ani na pracovní rovině, ukazuje navíc svou výšku nad ní, v místě, kde se obě vzdálenosti setkávají. Pod ní je číslo záporné: jak hluboko leží jeho horní strana, nebo spodní strana, když jí prochází skrz.

{{ui:workspace.dimensionsAlwaysVisible}} ponechá rozměry zobrazené trvale. Když těleso nestojí na pracovní rovině, zobrazí se i jeho výška nad ní; kliknutím na číslo zadáte novou. V {{ui:detail.title}} patří tato výška pod {{ui:detail.distances}}.
Vedle každého rozměru vybraného tělesa je malá připínačka. Klikněte na ni a rozměr zůstane na obrazovce, i když těleso není vybrané, sleduje těleso při každé změně a ukládá se s návrhem. Kliknutí na číslo připnutého rozměru vybere jeho těleso, kliknutí na oranžovou připínačku rozměr uvolní. [[Q]] skryje i připnuté rozměry.
Kulatá trubka nebo kroužek ukazuje také svůj vnitřní průměr přes otvor, s vlastním špendlíkem. Když je vybráno více těles, špendlíky u rozměrů rámečku kolem nich připnou jeho celkovou velikost: zůstane na obrazovce, dokud v návrhu stojí dvě nebo více z nich. Rozměr připnutý na díl uvnitř skupiny, například průměr díry, zůstane na obrazovce i po zavření skupiny; kliknutím na jeho číslo otevřete skupinu s tímto dílem vybraným.
S volbou {{ui:workspace.dimensionAxisColors}} dostane každé políčko barvu své osy jako úchyty: červenou pro X, zelenou pro Y a modrou pro Z. I u malého dílu tak hned vidíte, které číslo je které.
Čárkovaný okraj a písmeno před číslem, například **X** 58,55, označují polohu: vzdálenost od počátku, výšku nad pracovní rovinou nebo dráhu posunu. Políčko s plným okrajem a pouze číslem je rozměr.

Když na chvíli překážejí, stiskněte [[Q]]: rozměry a vzdálenosti kolem výběru zmizí a díl, který posouváte, je dobře vidět. Další [[Q]] je vrátí. Úchyt, na který ukážete, svůj rozměr ukáže i tak.

U velmi malého dílu mohou překážet i samotné úchyty. [[Shift+Q]] je všechny skryje - čtverečky pro velikost i šipky pro zvednutí, posun a otočení - a další [[Shift+Q]] je vrátí. I bez nich lze díl táhnout a jeho rozměry psát vpravo a seznam objektů ukazuje, který díl je vybrán.

## Kontrola vůle

Díly, které se mají po tisku pohybovat - flexi drak, pant tištěný vcelku, krabička s víkem, osa v otvoru - potřebují mezi sebou mezeru. Když je příliš malá, slepí se; když se překrývají, vytisknou se jako jeden kus. {{ui:editor.tool.clearance}} ve skupině {{ui:editor.group.print}} to zkontroluje před tiskem. Vezme vybrané objekty, nebo všechny viditelné, když není nic vybráno (tytéž, které bere export), a zkontroluje každou dvojici:

- **{{ui:clearance.kind.overlap}}** (červeně): oba díly sdílejí objem. Ten se ukáže červeně uvnitř těles, která zprůhlední, a seznam uvede jeho velikost.
- **{{ui:clearance.kind.touching}}** (červeně): díly se dotýkají a při tisku se spojí.
- **{{ui:clearance.kind.tight}}** (oranžově): nejužší mezera je menší než {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (zeleně): nejužší mezera je alespoň tak široká.

Každý řádek jmenuje oba díly a u mezery její šířku a polohu: {{ui:clearance.direction.side}} (ve stejné vrstvě) nebo {{ui:clearance.direction.layer}} (nad nebo pod: tam může slicer nechat volné jen celé vrstvy, takže mezera tenčí než jedna vrstva se zavře). Klepnutí na řádek přesune kameru na místo, orámuje oba díly a vyznačí nejužší místo čárou s číslem. Dvojice vzdálené víc než 5 mm se neuvádějí. Na návrhu se nic nemění: kontrola nic neukládá a nezanechává nic k vrácení.

![Kontrola vůle: jeden čep má jen 0,20 mm místa a je příliš těsný, druhý je v pořádku.](shot:clearance-check)

{{ui:clearance.threshold}} začíná na 0,3 mm; 0,3 je těsné, 0,4 obvyklé pro tisk vcelku. Změna hned znovu seřadí seznam bez nové kontroly a prohlížeč si hodnotu zapamatuje. {{ui:clearance.splitParts}} (na začátku zapnuto) kontroluje proti sobě i oddělené díly jednoho objektu: flexi drak nebo pant importovaný jako jedno STL je jeden objekt, ale jeho články jsou oddělené díly. V seznamu jsou jako „Název · Díl 2“. Díl v dutině jiného, třeba kulička v kleci, je samostatný díl.

Víko vytvořené nástrojem {{ui:editor.tool.lid}} má vlastní řádek, ať leží kdekoli, i když je vybrané jen víko nebo jen jeho krabička. Kontrola je v myšlenkách nasadí zavřené na krabičku a změří nejužší mezeru vedle něj; to, že leží na okraji, se nepočítá. Mezera je příliš těsná, když je menší než vůle vaší tiskárny, nebo menší než 0,1 mm, pokud vůle nebyla změřena. Až o 0,03 mm méně ještě projde, protože kulaté víko je mnohoúhelník. {{ui:clearance.threshold}} se tu nepoužije, protože se obě části tisknou zvlášť. Klepnutí na řádek ukáže místo na krabičce; co víku překáží v nasazení, je červené. Měří se jen víko, které se nasazuje rovně dolů. Víko šroubovací, bajonetové, posuvné, s pantem, se zámky, s poutkem nebo rozdělené je uvedeno jako {{ui:clearance.kind.unchecked}}, stejně jako víko, které už neodpovídá nynější podobě své krabičky: pak je vytvořte znovu.

Chcete-li uložení vyzkoušet dřív, než díly vytisknete, klepněte na jeho řádek a pak na {{ui:fitPiece.make}}: z obou se vyřízne jen místo, kde do sebe zapadají, jako dva malé kusy vedle návrhu se stejnou vůlí mezi nimi. Víko se vyřízne tak, jak zavírá svou krabičku. Uložení, které funguje jen celé, jako kulatý čep nebo průřez rybiny, se navrhne celé a stejně tak uložení do 30 mm; z delšího navrhne panel jeden konec dlouhý asi 20 mm. {{ui:fitPiece.size}} to změní a panel upozorní, když délka uložení přeřízne. Jedno vrácení zpět odstraní oba kusy. Šroubovací víko, volné části jednoho objektu a těleso, které není uzavřené, zkušební kus nemají; panel to řekne. AI používá `layerling_fit_piece`.

Když návrh změníte, zatímco je okno otevřené, ukáže se {{ui:clearance.stale}}; klepněte na to nebo na {{ui:clearance.checkAgain}}. [[Esc]] nebo {{ui:clearance.close}} okno zavře. Mezery mění i změna velikosti: flexi model zmenšený na 70 % má jen 70 % své vůle, po změně velikosti proto kontrolujte znovu.

Kontrola měří trojúhelníkovou síť, kterou dostane i slicer. Kulatá osa a její otvor jsou mnohoúhelníky s vrcholy na kružnici, takže mezera může vyjít o několik setin menší než kulaté rozměry. Dvojice s příliš mnoha trojúhelníky je uvedena jako {{ui:clearance.kind.unchecked}}. AI provede stejnou kontrolu pomocí `layerling_check_clearance`.

## Poznámky

Poznámka zachytí informace, které geometrie nevyjadřuje: „Šroub je o 0,3 mm těsný“, „Ještě vytisknout víko“ nebo „Rozměr od Petra“. Vložíte ji pomocí {{ui:editor.tool.note}} nebo klávesy [[N]].

![Poznámka připnutá k tělesu se zobrazí jako očíslovaný špendlík.](shot:notes)

- Poznámka umístěná **na těleso** se pohybuje spolu s ním.
- Poznámka **vedle tělesa** zůstává na pracovní rovině, {{ui:note.free}}.
- {{ui:note.detach}} odpojí poznámku od tělesa.
- {{ui:note.forAi}} změní poznámku v zadání pro AI agenta na mostu MCP (viz [Modelování s AI pomocí MCP](chapter:ai-with-mcp)): agent ji přečte přes `layerling_list_notes`, udělá práci a odpoví ve stejné poznámce, pod vaším textem. Může také na model dávat vlastní poznámky, aby se na místě na něco zeptal nebo něco ohlásil. Požádejte agenta, aby hlídal vaše poznámky, a bude na ně čekat pomocí `layerling_wait_for_notes`: pak pracujete jen na modelu a každý nový požadavek se převezme, jakmile políčko zaškrtnete, bez návratu do okna agenta.
- {{ui:editor.tool.group}} vezme připojenou poznámku do skupiny; {{ui:editor.tool.ungroup}} ji předá viditelné části pod ní, i vnořené skupině. Dokud je skupina otevřená přes {{ui:group.edit}}, její poznámky se pohybují s částí pod nimi a tlačítkem {{ui:group.done}} se vrátí ke skupině; zrušení je vrátí do původního stavu.
- Když je její těleso smazáno nebo pod ní už není žádné viditelné těleso, poznámka zůstane, kde byla, na pracovní rovině.
- Tažením za špendlík poznámku přesunete. Kliknutím na špendlík kartu sbalíte, zůstane jen malé číslo; dalším kliknutím ji zase otevřete. Kliknutím do textu ho upravíte.
- [[Enter]] potvrdí text, [[Esc]] vrátí podobu před zahájením úpravy. [[Shift]]+[[Enter]] vloží nový řádek.
- **V náčrtu** vložíte poznámku také pomocí {{ui:editor.tool.note}} nebo klávesy [[N]], kamkoli do náčrtu. Všechny poznámky náčrtu patří k jeho tělesu: ve 3D zobrazení na něm sedí, nahoře na vysunutém nebo taženém tělese a na nakresleném profilu rotačního tělesa, a pohybují se s ním. Když náčrt znovu otevřete, ukáže poznámky tělesa, i ty vložené ve 3D. V náčrtu vezme Zpět poznámku zpět stejně jako čáru a {{ui:sketch.cancel}} zahodí, co jste na poznámkách změnili. [[Shift]]+[[N]] poznámky i zde zobrazí nebo skryje.

Poznámky se ukládají v projektu, do exportu se nezahrnují a jejich viditelnost přepíná {{ui:visibility.notes}} (v {{ui:editor.visibilityOptions}}, šipce vedle ikony oka) nebo zkratka [[Shift]]+[[N]]. Když jsou skryté, ukazuje tlačítko s okem pod tlačítkem poznámky v liště vlevo jejich počet, abyste je nepřehlédli.

## Referenční body

Referenční bod je samostatná značka v prostoru, podobná rysce při práci v dílně. Nepatří žádnému tělesu, netiskne se a ostatní objekty se na něj přichytávají. Klikněte pravým tlačítkem na těleso a vyberte {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} nebo {{ui:contextMenu.markMidpoints}}. Body vzniknou na horní ploše tělesa, případně celého výběru. {{ui:contextMenu.markFaceCenter}} místo toho umístí bod doprostřed rovné stěny, na kterou jste klikli pravým tlačítkem, třeba na boku nebo na konci. Je-li nastaven střed otáčení, {{ui:contextMenu.markPivot}} umístí bod přesně na něj, takže se střed jiného dílu zachytí v bodě, kolem kterého se výběr otáčí.

![{{ui:detail.referencePoints}}](shot:tool-reference-points)

- Bod přesunete tažením: přichytává se k rohům, středům hran a ploch těles, k jejich skutečným rohům a k dalším bodům; podržením [[Alt]] jej uvolníte. Nebo na něj klikněte, abyste viděli souřadnice a zadali nové v nastavených jednotkách. Každou kartu lze přetáhnout za záhlaví samostatně; ostatní zůstanou na místě. Dvojklik ji vrátí a naposledy použitá karta se zobrazí vpředu. **Odstranit všechny** na kartě nebo v nabídce pravého tlačítka odstraní všechny body najednou. {{ui:common.delete}} odstraní jednotlivý bod.
- Bod vytvoří i měřicí nástroj: {{ui:camera.tapeMarkMiddle}}, napůl vyplněná značka uprostřed měření, označí jeho střed, například střed kruhového otvoru. Měřit lze také od takového bodu: pásmo se k referenčním bodům přichytává stejně jako k rohům.
- Při tažení se na body přichytávají hrany i středy tvarů, stejně jako na jiná tělesa při {{ui:workspace.objectSnap}}. Přichytává se i úhelník.
- Body se ukládají do projektu, neexportují se a zobrazují či skrývají se společně s poznámkami přes {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- AI je může vytvářet, vypisovat a odstraňovat pomocí `layerling_add_reference_points`, `layerling_list_reference_points` a `layerling_remove_reference_points`.

**Vodicí čáry:** Klikněte pravým tlačítkem na těleso a zvolte {{ui:contextMenu.guideLine}}, abyste umístili přerušované konstrukční čáry rovnoběžné s jednou nebo více hranami horní plochy, s odsazením v mm (kladné = dovnitř, záporné = ven, 0 = na hraně). Každá čára sahá k okrajům aktivní podložky, nikdy se netiskne a zobrazuje či skrývá se společně s referenčními body ({{ui:visibility.notes}}). Přetahované a škálované tvary se okraji i středem přichytávají k vodicím čarám a křížení dvou čar funguje rovněž jako záchytný bod. Kliknutím na oranžový úchyt čáry ji zobrazíte nebo smažete, případně použijte {{ui:contextMenu.removeAllGuideLines}}. AI je umí přidávat, vypisovat a mazat pomocí `layerling_add_guide_lines`, `layerling_list_guide_lines` a `layerling_remove_guide_lines`.

![{{ui:guideLine.cardTitle}}](shot:tool-guide-lines)

## Referenční obrázky

Referenční obrázek je obrázek, podle kterého zarovnáte díly: položte fotku desky plošných spojů na dno její krabičky a usaďte distanční sloupky, otvory a výřezy pro konektory přesně na ni. Je to pomůcka, ne těleso: nikdy se netiskne, nikdy neexportuje (STL, 3MF, OBJ, STEP, SVG), nikdy není součástí skupiny, seskupení ani řezu a odhad tisku ho vynechává.

![Obrázek desky plošných spojů jako referenční obrázek na pracovní rovině, se čtyřmi distančními sloupky v rozích.](shot:reference-image)

- Otevřete {{ui:editor.import}} a zvolte {{ui:import.referenceImage}}, pak obrázek PNG, JPG, WebP, GIF nebo BMP. Položí se na pracovní rovinu - na podložku, nebo na plochu, na kterou jste pracovní rovinu položili -, delší stranou 100 mm a ze 40 % průhledný.
- Posouvejte, otáčejte a měňte ho úchyty jako každý tvar. Těleso před ním se vybere jako první, takže při práci na něm obrázek omylem nechytnete.
- {{ui:referenceImage.seeThrough}} v jeho nastavení ho zeslabí od plně viditelného po sotva patrný.
- {{ui:referenceImage.calibrate}} mu dá skutečnou velikost jako v náčrtu: klikněte na dva body obrázku, jejichž skutečnou vzdálenost znáte - třeba dva montážní otvory desky - a zadejte tuto vzdálenost do pole {{ui:referenceImage.distance}}. Obrázek si zachová proporce i střed.
- V náčrtu na podložce je obrázek vidět pod vaší kresbou: na svém místě, ve své velikosti a natočení, zrcadlený, pokud jste ho zrcadlili, a s nastavením {{ui:referenceImage.seeThrough}}, takže ho můžete obkreslit. Stojící obrázek, třeba fotka průčelí domu, je stejně vidět v náčrtu na stěně, se kterou je rovnoběžný: nejdřív na tu stěnu položte pracovní rovinu klávesou [[W]]. Při pohledu šikmo nebo zezadu ukáže obrázek jen svůj obrys.
- Zamkněte ho zámkem v záhlaví jeho nastavení a zůstane na místě: kliknutí pak jím procházejí na podložku. K odemčení ho vyberte v seznamu objektů.
- Obrázek je v souboru návrhu uložen jednou, ať se kopíruje nebo vrací kolikrát chce. Velký obrázek zvětší soubor o tolik; hlášení při přidání uvede jeho velikost.
- {{ui:referenceImage.paint}} namaluje obrázek na tělesa, nad kterými leží, při pohledu přímo na něj: třeba logo přes zeď z kostek. Každá kostka zůstane samostatným tělesem a svou část loga si odnese do 3MF. {{ui:referenceImage.paintColors}} říká, na kolik barev se obrázek zredukuje; jednotná barva kolem jeho okraje se vynechá, pokud není zapnuto {{ui:referenceImage.paintBackground}}. Co stojí za jiným tělesem — celé těleso i zakrytá část — zůstane nenamalované; zamčená tělesa, svazky a vícebarevné skupiny se vynechají. Potom je to barva jako každá jiná a jedno [[Ctrl]]+[[Z]] ji vrátí zpět.
- AI ho přidá, posune, kalibruje, zeslabí a zamkne pomocí `layerling_reference_image`. S `trace` obrázek obkreslí do tělesa náčrtu, které na něm stojí, jako {{ui:sketch.traceImage}} v náčrtu. S `paint` namaluje obrázek na tělesa.
