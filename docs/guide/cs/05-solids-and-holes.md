---
title: Tělesa a výřezy
summary: Jak z jednoduchých tvarů vznikají otvory, drážky a kapsy a jak později upravit sloučený celek.
---

Nejdůležitější princip layerlingu je jednoduchý: **Každý tvar je buď plné těleso, nebo výřez.** Plné těleso zůstává. Výřez slouží jako nástroj pro odebrání materiálu.

## Plné těleso nebo výřez

Vyberte tvar a v jeho nastavení klikněte na {{ui:inspector.solid}} nebo {{ui:inspector.hole}}. Rychlejší jsou klávesy: [[H]] změní výběr na výřez a [[S]] zpět na plné těleso. Obě volby najdete také v nabídce po kliknutí pravým tlačítkem na těleso. Výřez se zobrazuje průhledně, abyste viděli jeho polohu. Klávesa [[T]] zprůhlední běžné těleso, například pro nahlédnutí do krytu; dalším stisknutím průhlednost vypnete. Platí pro celý výběr: pokud je alespoň jedno těleso průhledné, všechna se stanou neprůhlednými, jinak se zprůhlední všechna.

Dokud tvary nesloučíte, výřez nic neodebírá. Jen ukazuje, kde později zmizí materiál.

![Válec je výřez a vyčnívá nad kvádr, aby jej prořízl v celé výšce.](shot:hole-before)

### Místo pro ostré rohy v kvádrovém otvoru

Ostrý vnitřní roh obdélníkového otvoru tiskárna vytisknout nedokáže: tryska je kulatá, takže každý roh vyjde trochu zaoblený a díl s ostrými rohy, třeba čtvercový čep nebo vložka, nejde dovnitř. Nastavte {{ui:shape.box}} jako otvor a zapněte {{ui:prop.cornerRelief}}: na každém rohu pak sedí malý kulatý otvor a dává rohům dílu místo. {{ui:prop.cornerReliefDiameter}} začíná na 0,5 mm, což sedí pro trysku 0,4 mm; berte zhruba velikost trysky plus 0,1 mm. Průměr zůstává stejný, když měníte velikost kvádru, a otvor je přesné těleso. Plný kvádr si své ostré rohy ponechá.

## Sloučení

Vyberte plná tělesa i výřezy a zvolte {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]). Výřezy odeberou materiál z těles, která protínají. Výsledek tvoří jeden nový tvar.

![Výsledek: kvádr s otvorem.](shot:hole-after)

Tímto způsobem vznikají:

- **Otvory:** válec nastavený jako výřez prochází skrz těleso.
- **Drážky:** podlouhlý kvádr jako výřez u okraje.
- **Kapsy:** výřez, který neprochází celým tělesem.
- **Závity v dílu:** závitový otvor jako výřez, viz [Závity a mechanické díly](chapter:threads-and-mechanics).

Pokud sloučení obsahuje více plných těles, spojí se. Dvě dotýkající se tělesa vytvoří jediný díl.

U velkých sítí, například u importovaného STL se stovkami tisíc trojúhelníků, trvá řez několik sekund. layerling pak pracuje na pozadí a ukazuje „{{ui:status.computing}}“; mezitím můžete otáčet pohledem a používat rozhraní. Změníte-li v té době scénu, výsledek se zahodí a layerling vám to oznámí. Totéž platí pro {{ui:editor.tool.split}}.

Se sloučeným celkem pracujete jako s běžným tvarem: přesouváte ho, otáčíte, měníte barvu nebo znovu slučujete. Příkaz {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) sloučení rozloží na původní části. Jsou-li uvnitř další sloučení, {{ui:contextMenu.ungroupAll}} v nabídce pravého tlačítka nebo ve vyhledávání příkazů ([[Ctrl]]+[[K]]) rozloží všechna v jednom kroku; seskupení a zamčená sloučení zůstanou celá.

Když je skupina hotová a už se nebude měnit, klikněte na ni pravým tlačítkem a zvolte **{{ui:contextMenu.mergeGroup}}**: vypadá stejně, včetně barev, ale je to teď jedno těleso bez dílů. Pozdější výřezy a seskupení vycházejí z tohoto tělesa a velké návrhy mají méně co počítat. Rozdělovat už není co; {{ui:editor.tool.undo}} vrátí skupinu.

### Zaoblená pata, která zůstane u tvaru

Když na desce stojí čep, nástroj hran může po sloučení zaoblit hranu mezi nimi, ale to zaoblení patří skupině a po zrušení skupiny zmizí. Dejte místo toho samotnému čepu {{ui:prop.flareBottom}}: jeho pata pak vybíhá vydutým obloukem do plochy, na které stojí, a zůstane u čepu, když sloučíte, zrušíte skupinu, zkopírujete nebo změníte velikost. {{ui:prop.flareTop}} dělá totéž nahoře; u díry, jejíž horní okraj lícuje s plochou, zaoblí okraj díry. S {{ui:prop.flareStyle}} se z obou stane zkosení 45°. Má ho kvádr, válec, elipsa, mnohoúhelník, kapsle a zaoblený kvádr s plochým vrchem i spodkem. Velikost tvaru zůstává velikostí jeho tělesa; zaoblení přesahuje ven. Obě nastavení se objeví po zapnutí přepínače {{ui:prop.flare}}.

Zaoblené {{ui:prop.flareTop}} na tělese je přečnívající okraj: většina jeho šířky je strmější než 45° a potřebuje podpěry, a vlastnosti to řeknou. Jako zkosení se tiskne bez podpěr. U paty zaoblené rozšíření nevadí, leží na podložce.

### Změna sloučeného celku na výřez

I celý sloučený tvar může být plným tělesem nebo výřezem. Platí jednoduché pravidlo:

- Obsahuje-li pouze plná tělesa nebo pouze výřezy, změna se provede u celku i všech jeho částí.
- Obsahuje-li obojí, například kvádr s otvorem, každá část si zachová svůj režim. Celek se změní na odečítací nástroj, ale jeho otvor zůstane otvorem.

### Změna velikosti sloučení: výřezy a malé díly zůstanou

Když sloučení prodloužíte, rozšíříte nebo zvýšíte, jeho díly se roztáhnou s ním, jako by byly nakreslené na gumě: kulaté otvory v desce se změní v ovály a posunou se dovnitř. Aby zůstaly takové, jaké jsou, zvolte v nastavení sloučení u {{ui:inspector.groupResize}} možnost {{ui:inspector.groupResizeKeepParts}}; bez této volby platí {{ui:inspector.groupResizeStretch}}, jako dosud u každého sloučení. Od té chvíle se sloučení při každé změně velikosti - úchyty, v polích rozměrů nebo pomocí {{ui:scalePercent.title}} - znovu sestaví ze svých dílů podle jediného pravidla, pro každý směr zvlášť:

- Díl, který sahá téměř přes celé sloučení, z devíti desetin nebo víc, roste nebo se zmenšuje s ním a drží si vzdálenost k oběma stranám: samotná deska, stěna nebo vnitřek krabičky, jejíž stěny zůstanou stejně silné.
- Každý jiný díl si zachová vlastní velikost i vzdálenost k bližší straně. Díl uprostřed zůstane uprostřed.

Deska s otvorem 5 mm od každého rohu a drážkou uprostřed, prodloužená o 40 mm, si tedy zachová kulaté otvory 5 mm od rohů a drážku uprostřed. Nestojí za tím žádný řešič vazeb a nic nenastavujete díl po dílu: pro všechny díly platí stejné pravidlo, takže předem víte, co se stane. Otočený díl se počítá podle kvádru, který ve sloučení zabírá, a zůstane otočený; sloučení uvnitř sloučení se počítá jako jeden díl. Když se taková vnitřní skupina natáhne, protože sahá napříč, platí uvnitř ní stejné pravidlo, takže i sloučené otvory zůstanou kulaté. Zatímco táhnete úchytem, sloučení se roztahuje jako celek; jakmile pustíte, sestaví se znovu, v tomtéž kroku zpět. Zmenšíte-li sloučení pod to, co díl se svou vzdáleností potřebuje, zmenší se tento díl s ním jako dřív a zpráva vás na to upozorní. Zrcadlené, zúžené nebo zkroucené sloučení a sloučení s vlastním zaoblením, zkosením nebo texturou roztáhne vždy vše. Zvolíte-li toto nastavení u sloučení, které už je roztažené, jeho díly se hned rozmístí znovu.

Závity ve skupině se při změně velikosti řídí vlastním pravidlem, ať se skupina roztahuje, nebo zachovává své díly. Závit na stěně kulatého tělesa, například dózy nebo víčka, roste či se zmenšuje v průměru spolu s ním, když se oba směry napříč osou mění stejně. Jeho stoupání zůstává stejné. Změňte velikost obou polovin (dózy i víčka) stejně, aby k sobě dál pasovaly. Závit v desce nebo bez takové kulaté stěny si zachová velikost, aby šroub dál seděl. S prstencem roste i závitový otvor vyříznutý přímo do tenkého kulatého prstence bez vlastního vrtání.

![Deska s otvorem 5 mm od každého rohu a drážkou uprostřed, prodloužená o 40 mm s volbou „Zachovat výřezy a malé díly“: otvory jsou stále kulaté a 5 mm od rohů, drážka je stále uprostřed.](shot:group-keep-parts)

## Seskupení

Někdy mají díly jen držet pohromadě, aniž by se spojila jejich geometrie. Příkladem je bílé logo na černé destičce pro vícebarevný tisk. K tomu slouží {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), podobně jako v Tinkercadu. Seskupení se přesouvá, otáčí a mění velikost jako jeden tvar, ale jeho části se neslučují:

- Každá část si zachová barvu i režim plného tělesa nebo výřezu. Nastavení seskupení má stejné karty jako sloučení: {{ui:inspector.solid}} a {{ui:inspector.hole}} pro celé seskupení (barvy částí zůstanou), {{ui:inspector.transparent}} ([[T]]) a {{ui:inspector.multicolor}} ([[Shift]]+[[M]]); s vypnutou vícebarevností se seskupení zobrazuje i exportuje jednou barvou. {{ui:inspector.separateParts}} seskupení rozloží, stejně jako [[Ctrl]]+[[Shift]]+[[G]].
- Výřezy nic neodebírají. Když seskupení sloučíte s jinými díly, jeho výřezy je proříznou, ale vlastní plná tělesa seskupení stále ne, jako v Tinkercadu. Kolík s otvorem vedle sebe tak můžete jako seskupení používat stále znovu.
- V exportu STL, 3MF a OBJ zůstává každá část samostatným tělesem; 3MF a OBJ zachovávají také barvy.

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) seskupení znovu rozloží. Klávesa [[E]] ho otevře pro úpravy stejně jako sloučení. Na seskupení nelze použít zkosení, zaoblení ani vytvoření dutiny, protože netvoří jediné těleso. Nejprve ho slučte nebo upravujte jeho části samostatně. Má-li výřez uvnitř seskupení odebrat materiál i z jeho vlastních plných těles, seskupení rozložte a jeho části slučte pomocí [[Ctrl]]+[[G]].

## Průnik

{{ui:editor.tool.intersect}} zachová pouze prostor společný dvěma nebo více tělesům. Tlačítko najdete na pásu nástrojů ve skupině {{ui:editor.group.combine}}; zůstává šedé, dokud nevyberete alespoň dva tvary. Umístěte dva tvary tak, aby se překrývaly, vyberte je a spusťte příkaz. Z válce a kvádru tak vznikne například díl s jednou oblou a jednou rovnou stranou. Sloučený tvar se vyhodnocuje podle skutečné geometrie včetně otvorů. Obsahuje-li výběr i výřez, zachová se společná oblast všech plných těles a všech výřezů. Pokud tvary nemají nic společného, nic se nezmění a zobrazí se zpráva. První kliknutí ukáže společnou část ještě před použitím: vybrané tvary zprůhlední a to, co mají společné, se vykreslí zeleně. Vyberte a posuňte každý tvar zvlášť a zelená část se přizpůsobí; druhé kliknutí na {{ui:editor.tool.intersect}} průnik provede, [[Esc]] náhled zavře. Tvary s příliš mnoha trojúhelníky pro náhled, například velké importované sítě, se protnou hned při prvním kliknutí.

![Průnik kvádru a koule: zůstane jen to, co mají společné; zde ještě s oběma průhlednými originály.](shot:intersect)

{{ui:editor.tool.hull}} obalí vybrané tvary jedním konvexním tělesem, jako by byly zataveny do smršťovací fólie: nejmenším tělesem bez promáčklin, které je všechny pojme. Polokoule na válci se stane kopulí bez schodu, čtyři válce v rozích kvádrem se zaoblenými rohy, dvě koule kapslí. Výřezy ve výběru se z obalu potom vyříznou. Díly v něm zůstanou: {{ui:group.edit}} otevře obal jako sloučení a posunutí dílu v něm a zavření obal postaví znovu. Obal je síť, proto jsou na oblých tvarech vidět plošky a nástroje hran s ním pracují jako s každou sítí. Jsou-li vybrány jen výřezy, je obal sám výřezem: dva válcové výřezy vyříznou drážku. Obal vyplní vše, co je v jeho dílech duté: trubku, válec vydutý nástrojem {{ui:editor.tool.hollow}}, díl sloučený se svými otvory. Zapněte ve Vlastnostech {{ui:inspector.hullKeepHoles}}, aby zůstaly otevřené: obal pak vyplní jen prostor mezi díly a vybrání na boku dílu zůstane také.

![{{ui:editor.tool.hull}}](shot:tool-hull)

{{ui:editor.tool.blend}} nechá vybrané tvary plynule přejít jeden do druhého, jako by byly z hlíny: nos na hlavě, knoflík na víku. Vyberte dvě nebo více těles, která se dotýkají nebo jsou blízko sebe, a klikněte na nástroj. {{ui:inspector.blendRadius}} ve vlastnostech určuje, jak blízko musí plochy být, aby do sebe přešly, a {{ui:inspector.surfaceDetail}}, jak jemně se to počítá. Tvary se spojí, dokud mezera mezi nimi nepřesáhne polovinu této vzdálenosti. Mimo přechod si vše zachová rovné plochy a ostré hrany. Díly zůstávají uvnitř: {{ui:group.edit}} je otevře, a když díl posunete a zavřete, slijí se znovu. Díry ve výběru se vyříznou nakonec. Výsledkem je síť bez přesných ploch pro zaoblení nebo export STEP a tam, kde přechodem vede ostrá hrana, může výplň vypadat trochu nerovně.

![Koule na sloupku na desce, slité dohromady: přechody jsou plynulé, hrany desky zůstávají ostré.](shot:blend)

{{ui:editor.tool.adapter}} spojí dvě tělesa třetím: vyberte dvě s mezerou mezi nimi a nové těleso povede od obrysu konce jednoho k obrysu konce druhého. Kulatá přípojka na hranatý kanál, ozubené kolo na hřídel, jehož zuby pokračují do adaptéru, oblouk z horní strany do boku. Na rozdíl od nástroje {{ui:editor.tool.hull}} obě tělesa neobaluje: zůstanou, jak jsou, a adaptér je samostatné těleso. Okno najde dva konce, které jsou k sobě obrácené, a ukáže adaptér dřív, než ho vytvoříte; pro každé těleso lze zvolit i jinou stranu. Chcete-li vybrat stranu přímo na modelu, stiskněte {{ui:adapter.pick}} a klikněte na ni na jednom z obou těles; šikmá nebo oblá plocha vezme stranu, která je jí nejblíž. Uvnitř je vyplněný, má průchod se stěnou ({{ui:adapter.inside.wall}}), nebo průchod od otvoru jednoho tělesa k otvoru druhého ({{ui:adapter.inside.openings}}). {{ui:adapter.smooth}} změní rovné stěny v křivky a {{ui:adapter.reach}} nechá adaptér začít uvnitř těles, u zaoblených konců nebo aby je pozdější sloučení dobře spojilo. {{ui:adapter.keepSize}} vede adaptér po křivce a v ohybu ho drží stejně tlustý jako na koncích, pro trubku nebo hadici; bez toho se šikmý nebo ohnutý úsek ztenčí. Mezi dvěma různými konci se velikost pak mění rovnoměrně. Stejně jako obal je adaptér síť, takže kulaté tvary mají fasety.

Konec se může na své těleso také nasunout, takže adaptér jde zase sejmout. Pro každé těleso zvolte {{ui:adapter.join.plug}} nebo {{ui:adapter.join.sleeve}}: čep vstupuje do otvoru tělesa, objímka jde přes jeho vnější stranu a oba sledují tamní obrys, ať je kulatý, nebo ne. {{ui:adapter.joinDepth}} je na začátku 10 mm, {{ui:adapter.joinGap}} 0,2 mm na každé straně, nebo vůle vaší tiskárny, jakmile ji změříte zkouškou lícování. Těleso musí po této hloubce držet svou šířku; kde ji nedrží, okno to řekne.

![{{ui:editor.tool.adapter}}](shot:tool-adapter)

{{ui:editor.tool.cookieCutter}} ve skupině {{ui:editor.section.splitShape}} udělá z výběru vykrajovátko: tenkou stěnu kolem obrysu vysokou 15 mm a plochý lem široký 4 mm a vysoký 2 mm kolem její paty, takže vykrajovátko stojí na lemu a palec má na co tlačit. Vyberte jeden importovaný SVG nebo jedno těleso z náčrtu a použije se jeho vlastní obrys. Ležící text dá vlastní křivky svých písmen. Každý jiný tvar, sestavený, importovaná síť nebo více dílů, dá to, na čem stojí: obrys, který jím prořízne pracovní rovina, takže ho nejdřív postavte na pracovní rovinu. Díly, které se překrývají, dají jeden obrys kolem všech, jako by byly sloučené; díly od sebe oddělené dají každý vlastní vykrajovátko ve stejném seskupení. Obrys se zrcadlí zleva doprava: vykrajovátko se tiskne stojící na lemu a k vykrajování se obrátí, takže text nebo logo vyjde na těstě správně. Vršek stěny se sbíhá do řezné hrany široké 0,4 mm. Otvory v obrysu, vnitřek písmene e nebo a, dostanou vlastní stěny, takže se z sušenky také vykrojí. Jsou samostatným tělesem v seskupení, {{ui:cookieCutter.part.innerWalls}}: chcete-li text nebo vzor do těsta jen vtisknout místo vykrojení, snižte je ve Vlastnostech. Se stěnou 15 mm a těstem tlustým 5 mm vtisknou vnitřní stěny 12 mm do hloubky 2 mm. Vnitřní stěny nižší než vnější stěna mají místo řezné hrany plochý vršek: jen tlačí, a hrana by nechala tenké špičky, které se ulomí, a rýhy, ve kterých uvízne těsto. Pokud hranu chcete, dejte jim ji ve Vlastnostech. Dva můstky u lemu, na straně, na kterou tlačí ruka, drží každou vnitřní stěnu u stěny kolem ní, rozmístěné dokola, široké 4 mm a vysoké 3 mm. Každý můstek stojí celou šířkou na stěnách, uprostřed strany, která vede podél obrysu, a nikdy přes jiný díl. Díly vedle sebe, třeba písmena jména, se také spojí navzájem, nejbližší nejdřív, takže můstky vedou sítí přes všechny a drží i písmeno uprostřed slova. Kliknutí na nástroj otevře malé okno: tam místo můstků zvolíte {{ui:cookieCutter.support.plate}}, která vyplní celý obrys na straně, kam tlačíte, je stabilnější a lépe drží na tiskové podložce, ale už nedovolí vytlačit těsto zezadu. {{ui:cookieCutter.fillet}} přidá malé svahy 45° tam, kde stěny stojí na lemu, můstcích nebo desce, aby se tenké díly jako tečka nad i neulomily; jsou samostatným tělesem v seskupení. Tam také nastavíte, o kolik jsou vnitřní stěny nižší a zda se obrys zrcadlí; hodnoty zůstanou pro další vykrajovátko. Jejich výšku měňte ve Vlastnostech jako výšku lemu. Vykrajovátko nahradí výběr seskupením těles z náčrtu, {{ui:group.edit}} ho otevře. Stěna, vnitřní stěny a lem jsou režimy výplně náčrtu, čára vně siluety: tloušťku, výšku nebo barvu každého měňte ve Vlastnostech, a tam i {{ui:prop.sketchCuttingEdge}} stěny (0 pro plochý vršek). Kde ostrý ohyb nenechá místo na zkosení z obou stran, zkosí se stěna jen zvenku, na stejnou hranu. Kde obrys zkosit vůbec nejde - logo s ostrými hroty, obrys vyříznutý z trojúhelníků tělesa -, postaví se hrana místo toho z jemných schodů po 0,1 mm, které tisková vrstva 0,2 mm od svahu nerozliší; taková stěna je síť trojúhelníků, ne přesné těleso. Chcete-li obrys zachovat tak, jak je nakreslený, zrcadlete vykrajovátko zpět nástrojem {{ui:editor.tool.mirror}}, {{ui:mirror.leftRight}}. Funguje i obrázek PNG nebo JPG: při importu se obtáhne na těleso z náčrtu a vykrajovátko sleduje to.

![{{ui:editor.tool.cookieCutter}}](shot:tool-cookie-cutter)

{{ui:editor.tool.loftSketches}} spojí dvě tělesa z náčrtu nebo importované SVG do jednoho tělesa: obrys spodního dole, obrys horního nahoře, s rovnými stěnami mezi nimi. Tak vznikne trychtýř, přechodový kus ze čtverce na kruh nebo rámeček, který se nahoru zužuje. Postavte obě tělesa nad sebe tam, kam patří, posunutá a pootočená, jak chcete, vyberte obě a klikněte na nástroj. Loft sahá od spodku spodního tělesa po vršek horního.

Každé z obou těles potřebuje právě jeden obrys. Pokud má otvor, například prstenec, potřebuje jich druhé stejně tolik a otvory se přechodem propojí také: dva prstence dají dutou stěnu. Náčrt postavený jako čára (vně, uvnitř nebo na střed ve Vlastnostech) se počítá jako takový prstenec. Importované SVG přichází vyplněné; chcete-li z něj prstenec, nastavte mu ve Vlastnostech čáru. Obě tělesa musí ležet vodorovně; nakloněná nástroj odmítne.

Přechod je přesné CAD těleso; nástroje hran i export STEP s ním tak pracují. Oba náčrty v něm zůstanou: {{ui:group.edit}} je otevře jako sloučení a posunutí či změna jednoho z nich, nebo úprava jeho náčrtu, a zavření přechod postaví znovu. {{ui:editor.tool.ungroup}} oba náčrty zase uvolní. Pro dva obdélníky, kruhy nebo mnohoúhelníky je mezi tvary také tvar Přechod, jehož konce zadáváte čísly.

Se třemi až dvanácti náčrty vede přechod skrz všechny: třeba trup lodi skrz její žebra nebo trup letadla. Naskládejte je naplocho nad sebe, každý v jiné výšce a s jedním obrysem; ty mezi nimi dávají svůj obrys v polovině výšky. {{ui:inspector.loftSmooth}} v nastavení vede stěny jednou křivkou skrz všechny obrysy; bez toho jdou rovně od každého náčrtu k dalšímu. Hotové těleso otočte, aby trup ležel.

Obsahuje-li sloučený celek nebo celek v něm kulaté otvory (válce jako otvory), zobrazí jeho okno posuvník {{ui:inspector.groupHoleDiameter}} pro všechny najednou a přepínač {{ui:inspector.groupHolesOneByOne}}, který vypíše každý otvor s vlastním průměrem. Každý otvor si ponechá svůj střed a hloubku; celky se postaví znovu zevnitř ven, stejně jako to dělají {{ui:group.edit}} a {{ui:group.done}}, a to v jednom kroku zpět. Desky, štítky, QR kódy, ventilátory, sklopná držadla, French cleats, energetické řetězy, vložky na nářadí a seskupení zůstanou beze změny a počítají se jen kulaté otvory: čtvercové nebo oválné se nezmění. Posuvník působí, když ho pustíte nebo zadáte hodnotu, ne při každém mezikroku. Otvory jedné velikosti rovnoměrně rozložené na jedné kružnici, třeba otvory pro šrouby příruby vytvořené kruhovým vzorem, mají navíc {{ui:inspector.groupHoleCircle}}: posune je ke středu kružnice nebo od něj, takže kružnice má nový průměr a otvory si zachovají velikost. Otvor uprostřed, otvory jiné velikosti, rohy podlouhlého obdélníku a mřížky otvorů se vynechají; čtyři rohy čtverce se počítají. Oblouk potřebuje alespoň čtyři otvory.

## Vyříznutí jednoho tělesa z druhého

U dílů, které k sobě musí pasovat, hřídele v objímce nebo šroubu ve skříňce, vytvoříte jeden díl a vyříznete ho z druhého. Vyberte obě tělesa a klikněte na {{ui:editor.tool.cutOut}} v oblasti {{ui:editor.group.combine}}, nebo klikněte pravým tlačítkem a vyberte to tam. Okno uvádí díl, který zůstane, a těleso, které dostane dutinu; layerling bere menší těleso jako díl a {{ui:cutOut.swap}} to otočí. {{ui:cutOut.clearance}} udělá dutinu ze všech stran o tolik větší než díl: 0 sedí přesně, 0,2 mm je obvyklá vůle pro tištěné spojení. {{ui:cutOut.apply}} vyřízne kopii dílu z druhého tělesa a samotný díl nechá, kde je. Výsledkem je skupina: {{ui:editor.tool.ungroup}} řez zase rozloží. Pokud CAD jádro díl zvětšit neumí, například síť nebo výžlabek s nejmenším poloměrem, zvětší se jako síť: dutina má pak zaoblené hrany a tvoří ji trojúhelníky. Funguje to u dílů do 3 000 trojúhelníků. Má-li díl více, je v okně nástroje tlačítko {{ui:contextMenu.simplify}}. Text, náčrt, SVG nebo jejich skupina se místo toho obvykle zvětšuje přes své obrysy, bez ohledu na počet trojúhelníků.

![{{ui:editor.tool.cutOut}}](shot:tool-cut-out)

S volbou {{ui:cutOut.keepBoth}} je díl jen řezným tvarem: těleso vyjde na svém místě ve dvou částech, s dutinou a s kusem, který ležel v řezném tvaru, a řezný tvar se smaže. Tak v jednom kroku vyjde sekce z trupu nebo víko z krabičky. Řezným tvarem může být jakékoli těleso, i skupina nebo importovaná síť. S vůlí si kus ponechá velikost a dutina se zvětší, takže mezi nimi zůstane místo.

Když vyberete tři nebo více plných těles, layerling zvolí těleso, které se překrývá s nejvíce ostatními, a vyřízne všechny jejich dutiny v jednom kroku; jiné můžete vybrat u {{ui:cutOut.host}}. Díly zůstanou, jak jsou, {{ui:cutOut.clearance}} platí pro všechny a {{ui:editor.tool.ungroup}} oddělí každou dutinu zvlášť; {{ui:cutOut.keepBoth}} je k dispozici jen pro dvě tělesa.

Pokud dutý řezací tvar, například trubka nebo vydlabané těleso, zanechá uvnitř uvolněné jádro, zapněte {{ui:cutOut.removeLoose}} a odstraňte i tento kus; těleso zůstane jednou skupinou a zachová si přesný tvar všude, kde je to možné.

## Proražení obrysu tělesem

Chcete-li vyříznout obrys jednoho tělesa skrz druhé nebo do zvolené hloubky, vyberte nejprve razník a potom těleso k proražení a klikněte na {{ui:editor.tool.punch}} v oblasti {{ui:editor.group.combine}}, nebo to zvolte po kliknutí pravým tlačítkem. Tělesa se nemusí dotýkat: razník může stát kdekoli před tělesem a počítá se jen jeho obrys při pohledu ve směru ({{ui:punch.axis}}). Konvice držená nad deskou v ní tak zanechá otvor nebo kapsu ve tvaru konvice. layerling začne osou, podél které stojí razník od tělesa nejdál; X vede zleva doprava, Y zepředu dozadu, Z nahoru. Zvolte {{ui:punch.depthThrough}} pro průchozí řez, nebo {{ui:punch.depthLimit}} a nastavte {{ui:punch.depth}} pro kapsu s rovným dnem měřenou ze strany, na které razník stojí, od nejvnějšího bodu tělesa pod obrysem. {{ui:punch.swap}} prohodí role a {{ui:punch.clearance}} zvětší otvor do stran po celém obvodu, 0,2 mm pro tištěný díl, který má zapadnout. {{ui:punch.apply}} sloučí otvor s tělesem jako přesné těleso náčrtu nastavené jako díra, takže {{ui:editor.tool.ungroup}} ho zase odebere; razník zůstane, kde je. Posuňte ho nebo otočte a prorazte znovu pro jiný otvor.

![{{ui:editor.tool.punch}}](shot:tool-punch)

U volby {{ui:punch.depthThrough}} zapnutí {{ui:cutOut.removeLoose}} vyplní také vnitřní prstence dutého obrysu, takže uvnitř řezu nezůstane žádné uvolněné jádro.

## Zboření cihlové zdi na ruinu

{{ui:editor.tool.ruin}} nechá část cihlové zdi spadnout. Která část to bude, ukazuje druhé těleso.

![Okno Zřícenina na cihlové zdi s volnými cihlami a koulí nad částí, která se zřítí: náhled ukazuje, co zůstane, s rozbitým okrajem, rozbitými cihlami, dalším lomem a tlačítkem Rozbít.](shot:ruin)

1. Dejte zdi nebo domu volné cihly: textura povrchu {{ui:surfaceTexture.bricks}} s volbami {{ui:inspector.surfacePatternPart}} a {{ui:inspector.surfaceBrickLoose}}, viz [Tvary](chapter:shapes).
2. Na část, která spadla, položte libovolný tvar, třeba kouli nebo kvádr.
3. Vyberte obojí a klikněte na {{ui:editor.tool.ruin}}. Náhled ukazuje, co zůstane; tvarem lze ještě pohybovat.
4. Klikněte na {{ui:ruin.apply}}.

Cihly uvnitř tvaru spadnou. Spadnou i cihly, které přijdou o většinu toho, na čem ležely, a všechno, co by viselo ve vzduchu. Zeď za nimi se láme po spárách do schodů jako skutečné zdivo. {{ui:ruin.ragged}} určuje, jak hrubý je okraj, a {{ui:ruin.another}} nechá podél něj spadnout jiné cihly.

- {{ui:ruin.rough}} dělá okraj méně uhlazený: při 0 zůstanou cihly celé a zeď se láme do schodů, při vyšší hodnotě se cihly podél okraje lámou napůl a zeď se drolí nerovnoměrně. V obou případech zůstává přesným tělesem.
- Bez volby {{ui:ruin.wall}} opadají jen cihly, jako u staré zdi, která přišla o část líce.
- Po dokončení tvar zůstane. Posuňte ho a použijte znovu, nebo ho smažte.
- Zeď zůstává přesným tělesem: hrany na ní jdou dál zaoblovat a v exportu STEP je s každou zbylou cihlou.
- Nastavení textury povrchu potom zmizí, protože jejich změna by postavila celou zeď znovu. [[Ctrl]]+[[Z]] je vrátí.
- Cihly pod omítkou zatím vybourat nelze. Nejdřív omítku odstraňte.

## Úprava sloučení

Příliš malý otvor nemusíte opravovat rozložením a novým sestavením celého dílu. Vyberte sloučený celek a použijte {{ui:group.edit}} v jeho nastavení, ikonu složky v seznamu objektů nebo klávesu [[E]]. V seznamu objektů můžete sloučený celek také rozbalit šipkou a kliknout na některou jeho část: celek se otevře s touto částí vybranou. Totéž provede dvojklik na celek, stejně jako v Tinkercadu; funguje i pro seskupení. Pokud dvojklik nechcete používat, vypněte {{ui:workspace.doubleClickOpensGroup}}. Těleso se začne přesouvat až po tažení o několik pixelů, takže nepřesný klik ani dvojklik neposune jeho polohu. Jednotlivé části nyní můžete upravovat všemi nástroji: zvětšit otvor, přesunout těleso nebo přidat výřez.

![Úprava sloučení: spodní lišta obsahuje Zrušit a Hotovo, seznam objektů ukazuje jednotlivé části.](shot:open-group)

Ve spodní části plochy se objeví lišta. {{ui:group.done}} sloučení znovu sestaví a zachová jeho název, barvu i režim plného tělesa nebo výřezu. {{ui:common.cancel}} vrátí původní stav.

Je-li některá část sama sloučeným celkem, můžete ji stejným způsobem otevřít a pokračovat do libovolné hloubky. Lišta ukazuje aktuální cestu, například „Držák › Sloupek pro šroub“. {{ui:group.done}} i {{ui:common.cancel}} vždy ukončí nejvnitřnější úpravu a vrátí vás o úroveň výš. Při úpravě jsou dostupné jen sloučené části právě otevřeného celku. Chcete-li otevřít jiný celek, nejprve aktuální úpravu dokončete.

Na rozdíl od {{ui:editor.tool.ungroup}}, které sloučení trvale rozloží, tato úprava zachovává celek, jeho název i nastavení. Pomocí {{ui:common.cancel}} se můžete vždy vrátit.

Upozornění: zkosení a zaoblení provedená na **celém** sloučeném tělese se při opětovném sestavení ztratí. Lišta na to upozorňuje.

## Rozdělení

{{ui:editor.tool.split}} v části {{ui:editor.section.splitShape}} rozdělí výběr rovinou na dvě části. Hodí se pro díl přesahující tiskovou podložku nebo pro prohlédnutí jeho vnitřku. Vyberte jedno či více plných těles nebo výřezů a spusťte nástroj. Průsvitná rovina ukazuje přesně místo řezu a bílá čára ho vyznačuje přímo na tělesech, kde je rovina protíná; do potvrzení se nic nemění.

![{{ui:editor.tool.split}}](shot:tool-split)

- {{ui:split.orientation}}: **X** znamená svislý řez mezi levou a pravou stranou, **Y** mezi přední a zadní stranou a **Z** vodorovný řez mezi horní a spodní částí. Osy odpovídají panelu polohy, Z míří vzhůru. Rovina začíná rovnoběžně s pracovní rovinou, na základní podložce tedy v ose Z.
- {{ui:split.workplane}}: {{ui:split.workplaneParallel}} položí rovinu rovnoběžně s pracovní rovinou, {{ui:split.workplaneAcrossX}} a {{ui:split.workplaneAcrossY}} ji postaví kolmo k ní, napříč jejím směrem X nebo Y. Protíná-li počátek pracovní roviny výběr, vede rovina přes něj, jinak středem. Řada se zobrazí jen tehdy, když pracovní rovinu posunete nebo otočíte: na základní podložce by dělala jen totéž co X, Y a Z. Tak položíte pracovní rovinu pomocí [[W]] na šikmou plochu a říznete přesně tam, bez otáčení posuvníků.
- {{ui:split.position}} určuje polohu roviny pomocí posuvníku nebo číselného zadání. Začíná uprostřed výběru. Rovinou lze také posouvat za hrot šipky, v krocích 0,1 mm.
- {{ui:split.seeThrough}}: Zobrazit dělené díly průhledně, jen v pohledu: projekt se nemění. Klávesa [[T]].
- Šipky [[←]], [[→]], [[↑]], [[↓]] rovinu posouvají také, o stejný krok přichytávací mřížky jako těleso ([[Shift]] hrubě, [[Alt]] jemně), v režimu {{ui:split.modeSplit}} i {{ui:split.modeStretch}}.
- {{ui:split.pickFace}} pod polohou přiloží rovinu na plochu tělesa. Klikněte na tlačítko a pak na požadovanou plochu. Orientace, obě natočení i poloha se přizpůsobí. Během výběru ukazuje modrá rovina pod kurzorem zaměřenou plochu. Lze použít i plochu nevybraného tělesa, rovina však zůstává v rozsahu výběru. [[Esc]] ukončí výběr plochy a ponechá rovinu na místě.
- Po {{ui:split.pickFace}} se pod tlačítkem objeví pole {{ui:split.fromFace}} s 0: říká, jak daleko je rovina od vybrané plochy. Zadejte -25 a rovina se posune 25 mm pod plochu, 10 a posune se 10 mm nad ni, takže řez v dané vzdálenosti od plochy nepotřebuje počítání. Poloha roviny nad ním dál ukazuje skutečnou výšku. Pole zmizí, jakmile rovina dostane jiný směr nebo natočení.
- Dokud táhnete šipku roviny, ukazuje štítek vedle ukazatele, o kolik jste se s ní posunuli od uchopení, třeba +12,50 mm; proti směru šipky má číslo minus. V režimu {{ui:split.modeStretch}} to funguje stejně a po puštění štítek zmizí.
- Dva posuvníky natočení umožňují otáčet rovinou kolem zbývajících os až o 180° na obě strany. Natočení lze kombinovat.

{{ui:split.apply}} nebo [[Enter]] provede řez, [[Esc]] jej zruší. Při vybírání plochy první [[Esc]] ukončí pouze toto vybírání. Každý protnutý objekt se rozdělí na dvě uzavřená tělesa pojmenovaná podle strany, například „Kvádr (Z+)“ a „Kvádr (Z-)“. Neprotnuté objekty se nezmění. Výřez se rozdělí na dva výřezy a duté těleso si zachová dutinu. Obě poloviny zůstanou na původním místě. Pro tisk je položte plochou řezu na podložku pomocí {{ui:editor.tool.layFlat}}.

{{ui:split.pieces}} rozdělí naráz na více než dva kusy, až na 10: roviny stojí ve stejných rozestupech ve směru roviny přes celý výběr, takže 4 u kvádru vysokého 100 mm, řezaného vodorovně, dají čtyři kusy vysoké 25 mm. Stejná délka znamená stejnou vzdálenost rovin, ne stejný objem. Poloha se pak nepoužije, vybraná plocha určí jen směr a zobrazí se všechny roviny. Každý řez dostane spojky nastavené níže, kusy se jmenují podle tělesa a jsou číslované ve směru roviny, „Kvádr (1/4)“ až „Kvádr (4/4)“, a jedno Zpět vrátí celé dělení.

{{ui:split.modeFit}}, třetí režim, rozřeže díl, který je pro vaši tiskárnu příliš velký, na co nejméně kusů, aby se každý vešel na podložku, v X, Y i Z najednou. Podložka se bere z tiskárny zvolené v nastavení návrhu (bez tiskárny z pracovní roviny, bez výšky tisku); {{ui:split.fitWidth}}, {{ui:split.fitDepth}} a {{ui:split.fitHeight}} ji pro tento řez změní. Každý kus drží {{ui:split.fitMargin}} od okrajů podložky a čep, rybina, osazení, zub nebo svěrné žebro, které z kusu vyčnívá, se počítá do jeho délky, takže se vejde i kus, který ho nese. Panel ukáže mřížku a největší kus ještě před řezem. Spojky se drží stranou od řezů, které křižují jejich plochu, takže žádný čep není rozříznut; rybina, osazení a ozubení jdou jen u dílu řezaného v jednom směru. Při řezu v jednom směru se kusy číslují jako výše, ve více směrech se pojmenují podle své polohy, například „Box (X2 Y1)“. Potom se každý kus znovu změří a stavový řádek řekne, zda se všechny vejdou na podložku, nebo vyjmenuje ty, které ne. Na obdélníkové podložce se díl zkusí i otočený o 90° a vezme se způsob s menším počtem kusů; panel pak řekne, ať kusy položíte na podložku otočené.

{{ui:split.modeColors}}, čtvrtý režim, rozřeže natřené nebo vícebarevné těleso na jeden plný díl pro každou barvu, pro tiskárnu bez měniče filamentu: každý díl vytiskněte v jeho filamentu a pak je slepte. Barvy pocházejí z nástroje {{ui:paint.title}} na jednom tělese, nebo z částí jednoho modelu ve vlastních barvách, vybraných dohromady. Skupina vyříznutá do jednoho tělesa se zapnutým přepínačem {{ui:inspector.multicolor}} se rozřeže stejně a její otvory v dílech zůstanou. Panel vypíše nalezené barvy; ta s největší plochou je zbytek tělesa, ostatní se z něj vyříznou. Každá barva sahá do tělesa tak hluboko, jak napovídá její velikost: nápis milimetr či dva, skvrna pár, natřená hlava až do středu. Uvnitř každý bod dostane barvu nejbližšího povrchu, takže ze skvrny se stane čep, který sedí v lůžku zbytku. {{ui:split.colorDepth}} určuje, jak hluboko smí barva nejvýše sahat. Se zapnutým {{ui:split.colorFit}} jde každý díl, který je stále příliš velký pro podložku, dál přes {{ui:split.modeFit}}, s jeho podložkou, okrajem a spojkami; samotné barevné díly spojky nedostanou, na místo je usadí jejich tvar. Barva příliš malá nebo tenká na řez zůstává u dílu kolem ní a stavový řádek to oznámí. Malování ze sliceru, které 3MF nese, se počítá také: přijde jako malování na tělese. Více těles, z nichž každé je samo uzavřené, například krabice položená na jiné, si ponechá svůj tvar: každé se dělí jen podle vlastní malby a tam, kde se dvě překrývají, dostane překryv barva s menší plochou.

Těleso obarvené jen pomocí {{ui:paint.mode.height}} se při automatické hloubce rozdělí rovně podél rovin svých pásů: pás kolem středu kvádru vyjde jako rovný prstenec mezi dvěma plochými polovinami, ne s pyramidou tam, kde se stýkají švy z jeho čtyř stran. Barevné díly nedostávají spojky; dostávají je jen řezy z {{ui:split.colorFit}}. Když se každý díl vejde na podložku, nic se neřeže, spojky tedy nejsou a stavový řádek to řekne.

![Panel Rozdělit se 4 kusy: tři roviny rozříznou vysoký kvádr na čtyři stejně vysoké kusy.](shot:split-pieces)

{{ui:split.connectors}} znovu vyrovnají poloviny, jak to dělají nástroje pro řez v PrusaSliceru, OrcaSliceru a Bambu Studiu. S volbou {{ui:split.connectors.none}}, výchozí, se dělí, jak je popsáno výše. {{ui:split.connectors.dowels}} udělají otvor v každé polovině a volné kolíky, které zapadnou do obou: kolíky přibudou jako třetí těleso, stojící vedle polovin na jejich spodku, a tisknou se s nimi – ve stoje vycházejí ve vrstvách kulaté jako jejich otvory, a právě to měří test vůle. {{ui:split.connectors.plugs}} postaví kulaté čepy na polovinu, jejíž název končí mínusem, a otvory pro ně udělají v druhé polovině. Spojovací prvky vedou kolmo k rovině, ať je natočená jakkoli, každý se svým průměrem a 1,2 mm materiálu ke každému okraji plochy řezu a dva od sebe dvakrát tak daleko. Každý samostatný kus plochy řezu dostane vlastní, rovnoměrně po něm rozložené: {{ui:split.connectorCount}} udává kolik a 0 to nechá na velikosti kusu, nejméně dva. Kus, který je i pro jeden příliš malý, nedostane žádný, a spojovací prvek se vynechá tam, kde je polovina tenčí, než je jeho otvor hluboký - ostatní se ale nejprve rozloží na místa, kde mají obě poloviny dost materiálu, takže dva kolíky sednou vedle sebe na silnou část, místo aby jeden padl na tenké místo; panel to řekne ještě před rozdělením a bílé kroužky na rovině ukazují, kam přijdou. Pokud se nevejde žádný, díly se rozdělí bez nich a stavový řádek to oznámí.

- {{ui:split.connectorDiameter}} je průměr kolíků a čepů, zpočátku 5 mm.
- {{ui:split.connectorDepth}} je, jak hluboko jde každý otvor do své poloviny. Kolík je dvakrát tak dlouhý bez 0,6 mm a čep o 0,3 mm kratší než jeho otvor, aby nikdy nestály na dně otvoru a poloviny se úplně dovřely. Kolíky a čepy mají na koncích malé zkosení a každý otvor jedno u svého ústí, aby ho rozteklá první vrstva nezúžila. Tyto vůle na koncích (0,3 mm, také u prstence a drážky) se při toleranci pod 0,2 mm zmenšují spolu s ní, při 0 zmizí.
- {{ui:split.dowelBase}} postaví u {{ui:split.connectors.dowels}} volné kolíky na společnou destičku, která drží na podložce, pro tiskárny, jejichž pohyblivá podložka stojícími kolíky kývá. Každý kolík stojí na malém výstupku v lůžku destičky; po tisku každým zakývejte, až se odlomí, stejně jako zkušební čep.
- {{ui:split.dowelFilament}}, u {{ui:split.connectors.dowels}}, bere jako kolíky kousky filamentu 1,75 mm, pro desku příliš tenkou na tištěný kolík. Otvory jsou dělané na filament a potřebují málo místa, takže je dostane už deska od 3 mm, a žádné kolíky se netisknou. Panel říká, jak dlouhé kousky nastříhat: jeden pro každou dvojici otvorů.
- V náhledu navíc každý kolík, kousek filamentu a čep prochází rovinou jako průsvitné těleso. Vidíte tak, kde budou a jak hluboko sahají, i u tenké desky, na jejíž řeznou plochu se díváte z hrany. Je-li {{ui:split.connectorCount}} na 0, řídí se jejich počet velikostí řezné plochy: na kratším řezu může být o jeden méně. Chcete-li počet zachovat, nastavte ho sami.
- {{ui:split.connectorClearance}} je místo mezi kolíkem nebo čepem a jeho otvorem. Jakmile změříte vůli své tiskárny testem vůle (v kapitole o tisku), začíná od ní, jinak od 0,2 mm.

**{{ui:split.connectors.lip}}** je pro duté díly, třeba dlouhou trubku nebo flétnu, která se nevejde na tiskovou podložku. Prstenec kolem otvoru vystupuje z poloviny, jejíž název končí minusem, a zapadá do vybrání ve druhé: poloviny se zasunou do sebe. Tvoří ho vnitřní část stěny, takže vnitřek zůstane hladký a vnějšek si zachová tvar, kulatý i hranatý. {{ui:split.lipDepth}} určuje, jak hluboké je vybrání; prstenec je o 0,3 mm kratší a na konci má stupínek, který ho navede. Při hodnotě {{ui:split.lipWidth}} 0 je prstenec tlustý jako polovina stěny, nejvýše 3 mm; můžete zadat i vlastní hodnotu. {{ui:split.connectorClearance}} je vůle mezi prstencem a vybráním. Každý dutý kus plochy řezu dostane svůj prstenec. Plná plocha nedostane žádný, stejně jako plocha se stěnou kolem otvoru tenčí než asi 1,8 mm; panel to řekne před rozdělením a bílé čáry na rovině ukazují, kde prstenec bude. Kde se vnější stěna za plochou řezu zužuje (například u duté koule nebo kužele) nebo je druhá polovina krátká, osazení se samo změlčí až na 2 mm, aby vedle vybrání i nad jeho dnem zůstala dostatečná stěna, a panel ukáže použitou hloubku; nevejde-li se ani 2 mm, osazení nevznikne.

{{ui:split.connectors.dovetail}} drží poloviny pohromadě bez lepidla, jako rybinový řez v OrcaSliceru: lišta, která se směrem od plochy řezu rozšiřuje, stojí na polovině, jejíž název končí mínusem, a vede rovně přes plochu řezu od okraje k okraji; druhá polovina dostane odpovídající drážku, otevřenou na obou koncích. Zasuňte poloviny do sebe ze strany, podél lišty; pak už je nelze odtáhnout napříč řezem. Lišty vedou podél delší strany plochy řezu, a když těleso protíná rovinu v několika kusech, vedou na všech stejným směrem, aby se polovina nasunula jedním pohybem. {{ui:split.connectorCount}} je počet lišt vedle sebe na každém kusu; 0 to nechá na šířce kusu, jedna na každých šest šířek lišty, nejméně jedna. Vedle své široké horní strany si lišta nechá polovinu své šířky a dalších 1,2 mm materiálu k okraji plochy řezu a dvě lišty od sebe dvakrát tolik. Kus, který je na lištu příliš úzký nebo v jejím směru příliš krátký, nedostane žádnou, a lišta odpadne tam, kde je druhá polovina tenčí, než je hluboká její drážka. Bílé obrysy na rovině ukazují, kam přijdou: vyplněný pruh je pata lišty, čára kolem ní její široká horní strana.

- {{ui:split.dovetailWidth}} je šířka lišty tam, kde vychází z plochy řezu, zpočátku 6 mm.
- {{ui:split.dovetailDepth}} je, jak daleko vyčnívá z plochy řezu do druhé poloviny, zpočátku 4 mm. Drážka je o 0,3 mm hlubší, aby se poloviny úplně dovřely. Tyto vůle na koncích (0,3 mm, také u prstence a drážky) se při toleranci pod 0,2 mm zmenšují spolu s ní, při 0 zmizí.
- {{ui:split.dovetailAngle}} je, jak moc se každý bok odklání ven od kolmice k ploše řezu, od 0° do 30°, zpočátku 15°. Čím větší, tím širší je horní strana lišty a tím pevněji drží.
- {{ui:split.dovetailChamfers}}, na začátku zapnuto, dává koncům pera a ústí drážky malé zkosení, aby se při zasouvání polovin našly. Vypněte ho pro spoj, který končí zarovnaně, jako rybina ve dřevě nebo vyříznutá CNC frézou či plazmou; jednotlivé hrany můžete i potom zkosit nástrojem pro zkosení.
- {{ui:split.dovetailStop}}, na začátku 0, uzavře jeden konec per: drážky skončí o tuto vzdálenost před hranou plochy, takže spoj z té strany není vidět - hodí se pro víko nebo čelo s čistou hranou. Poloviny zasuňte do sebe od otevřeného konce. {{ui:split.dovetailStopEnd}} volí konec: konec + leží směrem k +X, +Y nebo +Z podél osy, ve které pera vedou nejvíc. Náhled ukazuje kratší pera.
- {{ui:split.dovetailAutoTurn}} je zpočátku zapnuto: na stojící ploše řezu vedou lišty nahoru, v případě potřeby menší, takže se tisknou bez podpěr (napříč stojící plochou by trčely do strany); na ležící ploše řezu vedou podélně, kde se vejdou, a napříč, kde ne, například na úzké ploše. Po vypnutí určuje {{ui:split.dovetailTurn}}: 0 je vede podélně, 90 napříč a úhel mezi tím je natočí o tolik.
- Na tenké desce, od 3 mm, vedou lišty napříč řeznou plochou, z jedné strany desky na druhou, v nastavené velikosti: poloviny pak zasunete do sebe shora, jako dílky skládačky.
- Když je {{ui:split.connectorCount}} na 0, lišta příliš široká nebo hluboká pro plochu řezu se zmenší, až se vejde, nejvýš na 3 mm šířky a 1,5 mm hloubky. Panel pak řekne, jakou velikost dostala.
- V náhledu navíc každá lišta vystupuje z roviny jako průsvitné těleso a šipky na jejích koncích ukazují, kterým směrem se poloviny zasunou do sebe.
- {{ui:split.connectorClearance}} je místo na každé straně mezi lištou a její drážkou, z vašeho testu vůle jako u kolíků. Konce lišty jsou dokola zkosené, aby našla drážku, a drážka má zkosení u svého ústí. Při 0 není žádná vůle ani na konci jazýčku; od 0,2 mm je drážka o 0,3 mm hlubší, než je jazýček dlouhý, aby jazýček nikdy nestál na dně.
- Panel si v tomto prohlížeči pamatuje, co v těchto nastaveních změníte (druh spoje, jeho rozměry, zkosení, vůli), a příště začne s nimi.

Pro tisk položte polovinu s drážkou na její plochu řezu a polovinu s lištou tiskněte obráceně, plochou řezu nahoru: boky lišty se pak odklánějí ven jen o svůj úhel, a to se vytiskne bez podpěr.

U {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} a {{ui:split.connectors.snaps}} stojí kolíky, límec, pero nebo žebra vždy na polovině za šipkou roviny (mínusové polovině), zatímco otvory, vybrání, drážka nebo štěrbina jsou v polovině, kam šipka ukazuje (plusové polovině). Kliknutím na {{ui:split.swapSides}} otočíte rovinu na místě, takže si poloviny role vymění, aniž by se řez posunul. Rybinový spoj je u řezu prohodí sám, když má polovina s mínusem místo pro víc jeho drážek než polovina s plusem, například u dílu zesíleného jen na jedné straně řezu; tak si každý řez ponechá své pera.

**{{ui:split.connectors.teeth}}** promění spáru řezu ve střídavou řadu do sebe zapadajících zubů podél delší strany každého kusu řezné plochy, vedenou rovně skrz tloušťku, takže obě poloviny do sebe zapadnou a tisknou se naplocho bez podpěr. Vyberte {{ui:split.teethShapeTriangle}} pro pilový spoj nebo {{ui:split.teethShapeSquare}} pro cinkování. {{ui:split.teethDepth}} určuje hloubku zubů kolmo k rovině řezu (polovina na každé straně, 1,5 až 20 mm), {{ui:split.connectorCount}} počet párů zubů na kus (0 zvolí podle délky spáry), {{ui:split.teethTurn}} pootočí směr řady a {{ui:split.connectorClearance}} nastaví vůli na každé straně. Bílý vlnitý pás na rovině ukazuje náhled; příliš malé nebo tenké kusy se rozdělí rovně s upozorněním v panelu.
{{ui:split.teethEdge}} nechá na každém konci řady rovný úsek bez zubů. Kde jsou poloviny u okraje kulatého dílu příliš nízké pro zub, řada sama skončí před okrajem, takže tam nezůstane tenký zub.

{{ui:split.connectors.magnets}} dá do každé poloviny kapsu na kulatý magnet, naproti sobě přes řez, každou s užší jamkou na lepidlo pod ní, jak je dělá nástroj {{ui:magnetPocket.title}}. Poloviny drží pohromadě, a přesto jdou rozebrat. {{ui:magnetPocket.size}} nabízí běžné magnety od 2 × 1 do 12 × 3 mm, nebo nastavte {{ui:magnetPocket.diameter}} a {{ui:magnetPocket.height}}; {{ui:split.connectorClearance}} je vůle kolem magnetu. Místo bez dostatečné stěny nebo tloušťky se vynechá. Před vtlačením přiložte každý pár k sobě, aby se přitahoval.

{{ui:split.connectors.snaps}} drží poloviny u sebe bez lepidla. Dvě tenká žebra stojí na mínusové polovině a zasouvají se do drážky v plusové polovině; cestou dovnitř se prohnou k sobě a výstupek na každém z nich zapadne do jamky ve stěně drážky. Žebra zůstávají proti drážce mírně předpjatá, takže poloviny sedí bez vůle a lícování méně závisí na vaší tiskárně. Nastavení tohoto spoje jsou {{ui:split.snapDepth}} (7 až 14 mm), {{ui:split.snapThickness}} (0,8 až 1,6 mm) a {{ui:split.snapHold}} (0,2 až 0,5 mm, jak hluboko výstupek zabírá); {{ui:split.connectorCount}}, Umístit ručně a {{ui:split.connectorClearance}} fungují stejně jako u ostatních. Vůle pod 0,1 mm se zvýší na 0,1 mm, jinak by se žebra zasekla, a panel na to upozorní. Plocha řezu musí být ve směru žeber o něco delší než dvojnásobek délky žebra, u 8 mm žeber asi 21 mm, a nejlépe se tisknou svisle bez podpěr; panel ohlásí, když je plocha příliš malá, šikmá, nebo když rozměry namáhají žebra víc, než unese PLA a většina filamentů. Myšlenka pochází z videa Slant 3D o spojování tištěných dílů.

**{{ui:split.spotsPlace}}**: U kolíků, čepů, magnetů, svěrných žeber a rybinového spoje můžete také určit, kam spojky přijdou, například tam, kde je díl silnější. Klepněte na {{ui:split.spotsPlace}} a pak na rovinu: malý oranžový křížek označí místo a spojka přijde tam. Dalším klepnutím na křížek ho odeberete; {{ui:split.spotsClear}} odebere všechny. Část řezné plochy s bodem dostane spojky jen ve svých bodech (pero rybiny vede bodem), část bez bodu si ponechá automatické rozmístění. Bod se neposouvá: bod příliš blízko okraje nebo jiného bodu nedostane spojku, stejně jako bod, kde je jedna polovina příliš tenká, a panel řekne kolik. Body zůstanou, když rovinu posunete, a smažou se, když ji otočíte nebo zvolíte jinou osu. U {{ui:split.pieces}} patří každý bod k nejbližší rovině.

Výřezy se rozdělují bez spojovacích prvků.

{{ui:split.modeStretch}} nahoře v panelu vedle {{ui:split.modeSplit}} výběr v rovině prodlouží, místo aby ho rozřízl na dvě části - třeba staženou krabičku bez souboru CAD, jejíž přihrádka má být delší. Umístěte rovinu jako při dělení, přes část, která smí narůst, a zadejte {{ui:split.stretchLength}}: část na straně, kam ukazuje šipka, se posune o tuto délku a řez tělesem v rovině, protažený o tuto délku, vyplní mezeru. Rovné stěny a dna se prodlouží; přihrádky, zaoblení a otvory na obou stranách si zachovají velikost. Záporná hodnota ho zkrátí: na straně šipky se odebere plátek této tloušťky a zbytek se přisune. Zatímco délku píšete nebo táhnete, čárkovaný obrys na straně šipky ukáže, kam se posunutá strana dostane, a za chvíli se prodloužený díl zobrazí průhledně přes díl v současné podobě, takže délku zkontrolujete dřív, než kliknete na {{ui:split.stretchApply}}. {{ui:split.stretchApply}} změnu použije; každý objekt, který rovina protne, zůstane jedním uzavřeným tělesem se svým názvem, polygonovou sítí jako poloviny při dělení. Vede-li rovina šikmou nebo zaoblenou částí, její řez se protáhne rovně; umístěte ji proto tam, kde je těleso rovné. {{ui:split.stretchFlip}} otočí šipku: posune se pak část na druhé straně roviny, opačným směrem, takže těleso se prodlouží třeba doleva místo doprava.

{{ui:split.fill}} určuje, čím se délka vyplní. {{ui:split.fillCut}} je protažený řez popsaný výše. {{ui:split.fillPattern}} je pro těleso s opakujícím se vzorem ve směru, kterým roste, třeba plástvový úchop, vroubkování nebo žebra: protažený řez by z buněk udělal dlouhé pruhy. Umístěte rovinu do vzoru tak, aby za ní bylo alespoň jedno jeho opakování; layerling zjistí, v jaké rozteči se vzor opakuje, i tam, kde jsou řady buněk přesazené, a vloží ho tolikrát, kolikrát se vejde do délky, každou kopii trochu protaženou, aby délka přesně vyšla. Pokud žádný vzor nenajde, zadejte {{ui:split.patternPeriod}} ručně. Aby rozestup našel sám, potřebuje layerling za rovinou dvě opakování; s rozestupem zadaným ručně stačí jedno. {{ui:split.fillReplace}} místo toho strukturu odstraní a délku ponechá: umístěte rovinu na hladké místo tělesa, třeba hladký prstenec pod závitem, se šipkou směrem ke struktuře, a nastavte {{ui:split.replaceLength}} na délku části se strukturou. Tato část se nahradí protaženým řezem v rovině, takže vystouplé nebo zahloubené detaily zmizí a stěna bude opět hladká jako prstenec, se stejným obrysem; nic se neposune. Funguje to tam, kde těleso vede podél šipky rovně; strukturu, kterou pak chcete mít, lze znovu nanést povrchovými texturami. Obě možnosti potřebují délku větší než 0.

Skupina zůstane skupinou: její části, které rovina protíná, se prodlouží, části za rovinou se posunou s nimi a části před ní zůstanou, jak jsou. Její otvory zůstanou otvory, části, kterých se rovina nedotkne, si ponechají své nastavení, a {{ui:editor.tool.ungroup}} ji pak dál rozloží. Zrcadlená, zúžená, zaoblená nebo texturovaná skupina se dál natahuje jako jedno těleso. Objekt vybraný s ostatními, který leží celý za rovinou, se posune také, takže otvor na konci krabičky zůstane na konci.

Poloviny jsou běžné polygonové sítě. Parametry původního tvaru, například počet stran válce nebo text nápisu, už nemají; nastavte je před rozdělením. [[Ctrl]]+[[Z]] obnoví originál jediným krokem. Zamčené a skryté objekty nelze rozdělit.

Skupina je výjimka: rozdělená bez spojovacích prvků se z ní stanou dvě skupiny. Díl, kterým prochází rovina, se rozřízne a stane se sítí, každý jiný přejde na svou stranu beze změny a otvor skupiny, kterým rovina prochází, přejde celý do obou polovin, takže zůstane kulatým otvorem, jakým byl. {{ui:editor.tool.ungroup}} vrátí díly každé poloviny. Se spojovacími prvky se skupina řeže jako jedno těleso, stejně jako obal, průnik, přechod a skupina, která je zrcadlená, zdeformovaná nebo má vlastní zaoblení, zkosení, texturu či ovinutí.

Importovaná síť potřebuje k rozdělení, sloučení nebo řezání uzavřený povrch. Pokud má otvory, například neuzavřené oči figurky nebo prasklinu ze skenu, layerling je nejdříve uzavře plochou záplatou a oznámí, kolik jich uzavřel. Uzavře malé otvory a rovinné otvory libovolné velikosti; velký otvor se zvlněným okrajem nechá na vás a zpráva to sdělí. Uzavřete jej v programu, ze kterého model pochází, nebo v nástroji pro opravu sítí, a importujte jej znovu.

## Puzzle

{{ui:editor.tool.jigsaw}} v části {{ui:editor.section.splitShape}} rozřeže ploché těleso na dílky puzzle. Těleso může mít jakýkoli obrys: deska, srdce, jmenovka, importovaná kresba. Obrázek namalovaný na tělese, třeba pomocí {{ui:referenceImage.paint}} na kartě referenčního obrázku, i vystouplá nebo vyrytá písmena na dílcích zůstanou, a stejně tak otvory v tělese.

![Modrá deska s vystouplým srdcem rozřezaná na dílky puzzle a vedle ní rámeček s řezy vyznačenými na dně.](shot:jigsaw-puzzle)

Vyberte těleso (víc dílů se sloučí, výřezy mezi nimi se odečtou) a klikněte na {{ui:editor.tool.jigsaw}}. Bílé čáry na tělese ukazují, kudy se bude řezat, a řídí se každým nastavením:

- {{ui:jigsaw.columns}} a {{ui:jigsaw.rows}}: kolik dílků bude. Okno pod tím ukazuje, jak je každý velký. U tělesa, které není obdélník, by některá místa na okraji byla na vlastní dílek příliš malá; připojí se proto k sousednímu, takže srdce má o pár dílků méně než deska.
- {{ui:jigsaw.play}}: mezera kolem každého dílku, na začátku 0,2 mm. Jakmile testem vůle změříte vůli své tiskárny (v kapitole o tisku), začíná hodnota s ní.
- {{ui:jigsaw.tabShape}} a {{ui:jigsaw.tabSize}}: {{ui:jigsaw.tabShape.round}} mají klasickou hlavičku, {{ui:jigsaw.tabShape.wide}} jsou nižší a širší, {{ui:jigsaw.tabShape.angular}} vypadají jako dětské pěnové puzzle. Hlavička je vždy širší než krček, takže dílky drží v sobě. Kde by se výstupek dostal příliš blízko k okraji, otvoru nebo jinému výstupku, sám uhne stranou nebo se zmenší.
- {{ui:jigsaw.irregular}}: při 0 vedou všechny řezy rovně a dílky si jsou podobné; čím vyšší hodnota, tím jasnější je, že každý dílek patří jen na jedno místo.
- {{ui:jigsaw.another}} řezy zamíchá nanovo. Číslo v poli {{ui:jigsaw.seed}} vrátí zase totéž puzzle.
- {{ui:jigsaw.result}}: {{ui:jigsaw.result.place}} nechá dílky ležet jako v hotovém puzzle. Díky mezeře mezi nimi je tak můžete vytisknout všechny najednou. {{ui:jigsaw.result.apart}} položí každý dílek zvlášť a {{ui:jigsaw.spread}} určuje, jak daleko.
- {{ui:jigsaw.numbers}}: do spodní strany každého dílku se vyryje číslo, což pomůže u puzzle bez obrázku.
- {{ui:jigsaw.tray}}: vedle puzzle přibude rámeček, do kterého patří. Když zapnete {{ui:jigsaw.trayLines}}, je na jeho dně vidět, kam který dílek přijde, a to se hodí pro malé děti.

{{ui:jigsaw.apply}} dá dílky na místo tělesa jako seskupení. {{ui:editor.tool.ungroup}} vám dovolí hýbat jednotlivými dílky a jedno Zpět vrátí původní těleso. Rámeček je samostatné těleso. I těleso, které stojí nebo leží natočené, se řeže kolmo ke své ploché straně.

Je-li těleso přesné, je i každý dílek přesné CAD těleso: do souboru STEP se uloží s rovnými a oblými stěnami a dá se zaoblit i zkosit. Dílky importované sítě, třeba z STL, zůstanou sítěmi, a stejně tak rámeček, na jehož dně jsou řezy více než 60 dílků. Zhruba od 120 dílků trvá řezání chvíli; víc než 400 jich být nemůže.

> **Tip:** Nejdřív vytiskněte malé puzzle z 2 × 2 dílků a podívejte se, jestli vůle vaší tiskárně sedí. Jsou-li dílky slepené jen dole, první vrstva se rozlila do stran: zapněte ve sliceru kompenzaci sloní nohy. Deska tlustá 3 až 4 mm se dobře drží v ruce.

> **Děti:** Malé dílky nepatří do rukou dětem do 3 let, mohly by je spolknout. Co projde papírovou ruličkou od toaletního papíru, je pro ně příliš malé.

## Oddělení částí

Skládá-li se tvar z více nespojených částí, například text z jednotlivých písmen, {{ui:inspector.separateParts}} je oddělí do samostatných tvarů. Položku najdete také v nabídce, která se otevře pravým kliknutím na tvar. Funguje to i pro výřez: výřez z více volných kusů, například důlky ve víku, se rozpadne na jeden výřez pro každý kus.

> **Tip:** Výřezy dělejte o něco delší než díl, kterým mají projít. Pokud končí přesně na jeho povrchu, může zůstat velmi tenká blána. Přesah o jeden milimetr tomu pomůže předejít.
