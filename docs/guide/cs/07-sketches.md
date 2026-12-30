---
title: "Náčrty: od obrysu k tělesu"
summary: Nakreslete rovinný obrys, zaoblete či zkoste jeho rohy a vytvořte těleso vysunutím nebo rotací.
---

Ne každý díl lze pohodlně sestavit ze základních tvarů. Pro držák, profil zubu nebo vázu s vlastním tvarem nejprve nakreslete **obrys** a z něj vytvořte těleso. K tomu slouží režim náčrtu.

## Zahájení náčrtu

Nahoře přepněte z {{ui:editor.modeGeometry}} na {{ui:editor.modeSketch}}. Ve skupině {{ui:sketch.group.create}} na pásu nástrojů jsou vedle sebe tři tlačítka pro výsledné těleso:

- **{{ui:sketch.extrude}}:** vysune obrys vzhůru, například jako vykrajovátko.
- **{{ui:sketch.revolve}}:** otočí profil kolem osy jako na soustruhu. Vznikají tak vázy, nádoby, kužely a další rotační díly.
- **{{ui:sketch.sweep}}:** protáhne obrys podél dráhy: kabelový žlab se zatáčkou, potrubí, prstenec kolem tvaru. Viz níže Protažení podél dráhy.

Zobrazí se kreslicí list s mřížkou.

Náčrt leží na pracovní rovině. Chcete-li kreslit na ploše tělesa, například pro obrys, který má začínat výš, položte nejprve pracovní rovinu na tuto plochu pomocí [[W]] (viz [Pohled a pracovní rovina](chapter:view-and-workplane)) a poté náčrt spusťte.

## Kreslení

Pás nástrojů v režimu náčrtu je rozdělen do oblastí. Níže má každý nástroj vlastní kartu: co uděláte, jeden krok na řádek, a za šipkou, co se poté stane. Klávesa vpravo na kartě nástroj vybere.

### Kreslicí nástroje

::: icon=line {{ui:sketch.line}} | [[1]]
= Kreslí rovné čáry od bodu k bodu.
Klikejte na body jeden po druhém.
Podržením [[Shift]] přichytíte novou čáru v krocích po 15°, včetně vodorovného a svislého směru.
Klepnutí na [[X]] nebo [[Y]] místo toho drží čáru přesně vodorovně nebo svisle, dokud neklepnete myší; ukazuje to čárkovaná čára a hlášení nahoře a stejná klávesa znovu ji uvolní.
Při kreslení kolečko myši přibližuje a oddaluje. Podržíte-li při otáčení [[Z]], čáru místo toho trochu prodlouží nebo zkrátí: 0,01 mm na cvaknutí, spolu se [[Shift]] 0,1 mm.
=> U ukazatele se zobrazuje délka a úhel nové čáry.
Chcete-li délku zadat číselně, viz [Číselné zadání úseček](#ciselne-zadani-usecek).
> Kliknutý bod padne na rastr nastavený v {{ui:inspector.snapGrid}}, pokud se nepřichytí k blízkému rohu nebo středu. S podrženou [[Shift]] má přednost krok po 15°: délka dál roste po krocích rastru, konec ale může ležet mezi čarami rastru.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Kreslí kruhový oblouk třemi body.
Klikněte na oba konce oblouku.
Klikněte na třetí bod, kterým oblouk prochází.
=> Do třetího kliknutí sleduje ukazatel náhled; po tomto kliknutí zpráva uvede poloměr.
=> Konec kliknutý na existující bod se k němu připojí, takže oblouk může uzavřít obrys.
[[Esc]] zahodí dosud kliknuté body; druhé [[Esc]] se vrátí k {{ui:sketch.select}}.
> Potom je oblouk běžná geometrie z bodů a křivek: posouvejte, řežte nebo mažte ho jako každou jinou čáru.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Kreslí Bézierovy křivky s táhly, která vytáhnete u každého bodu.
Klikněte na bod a táhněte ve směru, kterým má čára pokračovat, jako perem v Illustratoru či Inkscapu.
=> Čím dále táhnete, tím více se ohýbá.
=> Úsek k novému bodu se ohýbá už během tažení, takže hned vidíte výsledek.
=> Po uvolnění tlačítka se ohýbá i čárkovaná čára k ukazateli: ukazuje další úsek tak, jak by ho nakreslilo kliknutí.
> Přicházíte z Tinkercadu a chcete jen klikat na body? Použijte {{ui:sketch.smooth}}.
> První úsek se ohne na svém začátku jen tehdy, když táhnete i u prvního bodu. Pouhým kliknutím z něj čára vychází rovně; chcete-li ji ohnout později, vyberte bod nástrojem {{ui:sketch.select}} a táhněte za jeho úchyt.
> Bod, na který jen kliknete, čáru neohýbá: mezi dvěma jen kliknutými body zůstává čára rovná, jako v Tinkercadu. Jeho úchyty se přesto zobrazují, takže ji můžete ohnout později.
> Se zapnutým přepínačem {{ui:sketch.bezierSplit}} ([[8]]) ve skupině kreslení dostávají nové tažené Bézierovy body rovnou oddělené ovládací body: při tažení vyjíždějí oba souměrně jako obvykle, potom se každá strana upravuje zvlášť; layerling si přepínač pamatuje.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Vede plynulou křivku skrz body, na které kliknete.
Klikejte na body jeden po druhém.
=> Vede plynulou křivku kliknutými body.
> Na obou koncích otevřené čáry míří křivka přímo k dalšímu bodu, takže první a poslední úsek se ohýbají méně než ostatní. Chcete-li některý ohnout víc, vyberte jeho koncový bod nástrojem {{ui:sketch.select}} a táhněte za jeho úchyt. V uzavřeném obrysu se ohýbají všechny body stejně.
:::

::: Uzavření nebo ukončení čáry
Obrys uzavřete posledním kliknutím na první bod.
Řadu čar ukončíte bez uzavření obrysu pravým kliknutím bez pohybu ukazatele nebo dvojklikem na poslední bod.
Řadu ukončí i [[Esc]] a nástroj zůstane aktivní pro další čáru; druhé [[Esc]] se vrátí k {{ui:sketch.select}}.
Když uprostřed řady přepnete na {{ui:sketch.line}}, {{ui:sketch.bezier}} nebo {{ui:sketch.smooth}}, čára pokračuje od posledního bodu.
=> Těleso vzniká pouze z **uzavřeného** obrysu.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Kreslí tahy od ruky, které se převedou na upravitelné body a křivky.
Kreslete perem, prstem nebo myší jako na papír.
=> Když je zvednete, z čáry se stanou obyčejné body: roh tam, kde se ostře stočila, mezi nimi hladké body, jen tolik, kolik tvar potřebuje, takže každý jde potom přetáhnout.
Pro jemné detaily přibližte: čím blíž se díváte, tím věrněji čára sleduje vaši ruku.
=> Čára, která skončí tam, kde začala, se uzavře do obrysu, z něhož může vzniknout těleso; otevřená zůstane čárou, pro {{ui:sketch.stroke}} nebo jako dráha pro tažení.
Začněte na čárách nebo na předlohovém obrázku, chcete-li obrázek obkreslit rukou.
Začněte nebo ukončete tah na otevřeném konci, čímž tuto čáru prodloužíte, takže tvar lze nakreslit několika tahy.
> Tah se nedrží rastru, aby sledoval vaši ruku. Bod, který potom táhnete, se na něj ale přichytí, pokud není {{ui:inspector.snapGrid}} vypnutý.
:::

> Dokud se nekreslí čára, vybírají [[1]] až [[5]] nástroj kreslení a [[6]] až [[8]] zapínají a vypínají {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} a {{ui:sketch.bezierSplit}}; během kreslení čáry zadávají číslice její délku (viz níže). S nástrojem {{ui:sketch.select}} a vybranými čarami nebo body mění [[1]] až [[3]] výběr: [[1]] narovná čáry a udělá z bodů rohy, [[2]] změní čáry na křivky a [[3]] udělá body hladké. [[8]] oddělí ovládací body vybraných hladkých bodů. Bez výběru opět vybírají nástroj jako dřív.

> Při kreslení čáry, křivky nebo oblouku posouvají šipky další bod o krok mřížky (se [[Shift]] o větší krok, s [[Alt]] o jemný krok) a zobrazují obvyklý náhled s délkou a úhlem; [[Enter]] bod umístí a pohnutím myši převezme řízení znovu ukazatel.

### Tvary

::: {{ui:sketch.addShape}}
= Vloží hotový obrys, například obdélník, kruh, mnohoúhelník nebo hvězdu.
Vyberte hotový obrys: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (kotouč s otvory), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} nebo {{ui:sketch.star}}.
Kliknutím tvar přenesete na ukazatel a dalším kliknutím jej položíte (při vypnutém {{ui:workspace.cruise}} se vloží do počátku náčrtu; [[Esc]] zruší), nebo jej přetáhněte z nabídky na zvolené místo. Nový tvar zůstane rovnou vybraný.
Dole v nabídce {{ui:sketch.polygonSides}} nastavuje počet stran mnohoúhelníku i cípů hvězdy a {{ui:sketch.starInner}} hloubku mezer hvězdy směrem ke středu (10 až 90 % vnějšího poloměru).
=> Obě volby platí pro další vložený tvar.
=> Stejně jako u každého tvaru náčrtu jde potom o běžné rohové body, které můžete jeden po druhém posouvat, zaoblovat nebo zkosovat.
> Obdélník začíná šířkou a hloubkou nastavenou pro kvádr v nastavení pod {{ui:workspace.shapeDefaults}}, kruh a elipsa šířkou válce; bez vlastní hodnoty a u ostatních tvarů mají 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Importuje soubor SVG jako čáry a křivky skici ve skutečné velikosti.
Vložte soubor SVG přímo do náčrtu jako čáry a Bézierovy křivky ze skupiny {{ui:sketch.group.draw}} – fungují uzavřené obrysy i otevřené čáry ve velikosti ze souboru. Pokud soubor uvádí velikost stránky v milimetrech, centimetrech, palcích nebo bodech (`width="14.9906mm"`), jak to dělají exporty z CorelDRAW, Illustratoru nebo Inkscapu, dostanete právě tuto velikost, ať je vlastní souřadnicová mřížka souboru jakkoli jemná; soubor bez takové velikosti se čte tak, že jedna jednotka je jeden milimetr.
Zvolte {{ui:sketch.importSvgConstruction}}, pokud chcete všechny importované čáry vložit v jednom kroku jako konstrukční čáry, připravené jako dráha pro tažení.
=> Importované čáry zůstanou vybrané, takže je můžete hned posunout, změnit velikost nebo umístit, a [[Ctrl]]+[[Z]] vrátí celý import v jednom kroku.
:::

::: Překrývající se obrysy
Přesuňte dva uzavřené obrysy přes sebe.
=> Zůstávají dvěma tělesy, která se spojí ve 3D editoru; překryv není otvor.
=> Posouvání nespojuje křížící se čáry, takže tvary lze znovu oddělit.
Nakreslíte-li naopak čáru přes jiné, layerling vloží bod v každém průsečíku.
> Otvor vzniká jen z obrysu ležícího celého uvnitř jiného.
:::

### Výběr a úpravy

::: icon=select {{ui:sketch.select}}
= Vybírá, přesouvá, mění velikost a otáčí body, čáry a obrysy.
Klikněte na bod nebo čáru a táhněte pro jejich přesun.
Kliknutím dovnitř uzavřeného obrysu vyberete celý obrys; uvnitř otvoru vybere otvor.
=> Můžete ho hned táhnout nebo měnit jeho velikost.
Podržením [[Shift]] a kliknutím přidáte bod, čáru nebo uzavřený obrys do výběru nebo je z něj odeberete, takže jich můžete posouvat více najednou.
Tažením rámečku po prázdné ploše vyberete vše uvnitř; podržením [[Shift]] při tažení obsah rámečku k výběru přidáte.
Tažením čáry ji posunete za oba konce, nebo celý výběr, je-li jeho součástí.
Šipky posouvají výběr o krok mřížky, se [[Shift]] o větší krok.
Podržením [[Shift]] při tažení omezíte pohyb na jednu osu.
Klepnutím na [[X]] nebo [[Y]] během tažení podržíte posun na této ose, dokud nepustíte; stejná klávesa znovu ho uvolní.
Otáčením kolečka myši během tažení posunete taženou věc o krok dál ve směru tažení; co kolečko přidá, zůstane, dokud nepustíte.
:::

::: Rámeček kolem výběru
Tažením za rohový úchyt změníte šířku a výšku zároveň; podržením [[Shift]] zachováte poměr stran a s [[Alt]] změníte velikost souměrně kolem středu (lze kombinovat se [[Shift]]).
Tažením za boční úchyt změníte jen jeden směr (s [[Alt]] souměrně kolem středu).
Kliknutím na údaj šířky nebo výšky zadáte novou velikost, i jako součet („60+12,5“) nebo v procentech („150%“).
Tažením za zahnuté šipky za rohy otočíte celý výběr kolem jeho středu.
=> Číslo nad ukazatelem ukazuje úhel; s podrženou [[Shift]] se otáčí po 15°.
=> Při otáčení se objeví kruh: s ukazatelem uvnitř se otočení přichytává po 22,5°, venku jde po celých stupních, bez ohledu na mřížku.
[[R]] otočí celý uzavřený obrys při každém stisku o 45°.
Otáčením kolečka myši při držení úchytu výběr o krok zvětšíte nebo zmenšíte, případně otočíte o krok dál. Při otáčení je jeden zářez 0,1°, s [[Ctrl]] 0,01°, takže jdou i zlomky stupně.
:::

::: Lišta nad náčrtem
{{ui:sketch.keepProportions}} zachová poměr stran i bez [[Shift]]: rohy i strany pak táhnou oběma směry stejně a zadaná šířka nebo výška změní i druhý rozměr.
=> layerling si přepínač pamatuje.
Pole X a Y ukazují, kde leží střed výběru, v jednotce pracovní plochy od počátku náčrtu. Zadejte hodnotu a výběr se přesune tam, třeba otvor přesně 12 mm od středu. Y roste nahoru, stejně jako ve 3D editoru.
Se dvěma a více vybranými obrysy je lišta zarovná: vlevo, na střed nebo vpravo a nahoru, na střed nebo dolů, podle rámečku kolem všech.
=> Každý obrys se posune jako celek a zachová svůj tvar; vystředěné oběma směry se ze dvou kruhů stane mezikruží.
:::

::: Zamknutí obrysu | [[Ctrl]]+[[L]]
Kliknutím na {{ui:sketch.lockOutline}} v liště zamknete vybraný obrys, stejně jako zamčené těleso ve 3D editoru.
=> Už ho nelze posunout, změnit jeho velikost, otočit ani upravit. Jeho čáry zblednou, body zešednou a úchyty rámečku zešednou a nereagují.
=> Čáry mohou v jeho rozích dál začínat.
=> Při zarovnávání obrysů zůstane zamčený obrys na místě a ostatní se zarovnají k němu.
Odemknete ho kliknutím na zámek v jeho rohu, dokud je vybraný, nebo kliknutím na {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Přidává body na čáru nebo je odebírá, přičemž obrys zůstává uzavřený.
Kliknutím na úsek přidáte bod.
=> Nástroj zůstane vybraný, takže můžete přidat více bodů po sobě.
S nástrojem {{ui:sketch.select}} přidá bod i dvojité kliknutí na čáru.
Kliknutím na bod ho odstraníte.
=> layerling spojí jeho dva sousedy, aby obrys zůstal uzavřený.
=> Na křížení, třeba tam, kde čára protíná kruh, se spojí strany, které pokračují rovně: oblouk s obloukem, čára s čárou, a kruh zůstane kulatý.
:::

::: icon=erase {{ui:sketch.erase}}
= Odstraňuje body, čáry nebo jednotlivé části oblouku kliknutím či tažením.
Kliknutím na bod nebo čáru je odstraníte.
Přetažením okna přes více prvků odstraníte vše uvnitř.
Je-li něco vybráno, tlačítko výběr smaže.
Chcete-li odstranit jen kus kruhu, třeba pro zaoblený roh, klikněte přesně na ten kus oblouku mezi dvěma body.
=> Zbytek zůstane.
:::

::: Uzavření mezery
Přetáhněte jeden otevřený konec na druhý, například po smazání jedné strany šestiúhelníku.
=> Přichytí se a oba se stanou jedním bodem, takže je obrys znovu uzavřený.
:::

::: icon=image {{ui:sketch.addImage}}
= Vloží pod skicu předlohový obrázek k obkreslení.
Vložte pod náčrt předlohový obrázek k obkreslení, viz [Obrázek jako předloha](#obrazek-jako-predloha).
:::

### Schránka a historie

::: Kopírování, vložení, duplikování, smazání
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} a {{ui:editor.tool.delete}} pracují s vybranými body, čarami a obrázky jako ve 3D editoru; [[Ctrl]]+[[X]] vyjme.
=> Vložená a duplikovaná geometrie se umístí vedle originálu s mezerou alespoň 10 mm, v celých krocích rastru, na volné místo, kde se nedotýká žádné existující čáry, takže se nikdy nespojí s tím, co už v náčrtu je.
=> Zůstává vybraná, takže ji můžete hned přetáhnout na místo.
=> Kopii umístíte přesně tam, kam chcete, když vyberete více částí (nebo obrázek předlohy), podržíte [[Alt]] (na Macu [[Option]]) a táhnete za některou z jejich čar, uvnitř jejich rámečku nebo za obrázek. Jediná vybraná čára se tímto tahem místo toho ohne.
=> Když pak stisknete [[Ctrl]]+[[D]], další kopie se posune o stejný kus dál, jako ve 3D editoru: jedno tažení a pár stisknutí vytvoří celou řadu. Totéž platí pro kopii, kterou jste po duplikování posunuli. Takové kopie se mohou i dotýkat jiných čar nebo je křížit. Jakmile vyberete něco jiného nebo kopii otočíte či změníte její velikost, další se zase umístí na volné místo.
{{ui:sketch.undo}} a {{ui:sketch.redo}} vrátí krok zpět a znovu vpřed.
:::

### Poznámky

::: {{ui:editor.tool.note}} | [[N]]
Klikněte na {{ui:editor.tool.note}} v {{ui:sketch.viewControls}} a pak na místo, kam má poznámka přijít: kamkoli, i na čáru.
Tažením za špendlík ji přesunete; kliknutím na špendlík kartu sbalíte.
=> Poznámky náčrtu patří k jeho tělesu: ve 3D zobrazení sedí nahoře na vysunutém nebo protaženém tělese a na nakresleném profilu rotačního tělesa a pohybují se s ním.
=> Po novém otevření náčrtu se zobrazí všechny poznámky tělesa, i ty vložené ve 3D.
{{ui:sketch.undo}} vezme poznámku zpět stejně jako čáru a {{ui:sketch.cancel}} zahodí změny v poznámkách.
> Více v kapitole [Měření a poznámky](chapter:measuring-and-notes).
:::

### Pohled a kóty

::: Posun pohledu
Posouvejte prostředním tlačítkem myši nebo pravým tlačítkem se [[Shift]] či [[Ctrl]], jako ve 3D editoru. Posouvat jde také tažením levým tlačítkem se stisknutou klávesou [[Ctrl]].
Bez prostředního tlačítka, třeba na touchpadu notebooku, dá {{ui:camera.showScrollbars}} v panelu {{ui:camera.controls}} náčrtu stejné dva posuvníky jako ve 3D editoru: jeden dole, druhý u pravého okraje.
Když není nic vybráno, posouvají pohled i [[Ctrl]] se šipkami: o desetinu obrazu na stisknutí, se [[Shift]] navíc o polovinu; náčrt se posouvá ve směru šipek.
[[Home]] zobrazí opět celou pracovní rovinu, [[F]] přiblíží výběr (bez výběru udělá totéž co [[Home]]) a [[+]] a [[−]] přibližují a oddalují, jako ve 3D editoru.
Bez výběru posune dvojklik na prázdné místo toto místo doprostřed pohledu.
> {{ui:workspace.doubleClickCentersView}} v nastavení dvojklik vypíná.
:::

= {{ui:sketch.showMeasurements}} skrývá a zobrazuje délky čar, úhly a souřadnice bodů v náčrtu.

::: Kóty
Klikněte na čáru nebo bod.
=> Náčrt zobrazí délku čáry, nebo u bodu délky čar, které se v něm stýkají.
{{ui:sketch.showMeasurements}} v liště pohledu vlevo tyto kóty skryje a znovu zobrazí, když překážejí, například při tvarování křivek. Když ukazatel spočívá na bodu, malý štítek vedle něj ukazuje X a Y bodu v jednotce pracovní plochy od počátku náčrtu a při tažení bodu ho sleduje; tlačítko skryje i tento štítek.
Nástroj {{ui:camera.tapeTools}} v liště pohledu vlevo měří vzdálenost mezi dvěma body; funguje i při skrytých kótách.
:::

![Obrys tvaru L. U vybraného levého horního rohu jsou délky obou úseček v mm a jejich úhel ve stupních.](shot:sketch-outline)

::: Zadání délky
Klikněte na údaj délky přímé čáry a zadejte délku.
[[Enter]] hodnotu potvrdí, [[Esc]] zruší.
=> Čára si zachová směr, její počáteční bod zůstane na místě a čáry na druhém konci se přizpůsobí. Je-li vybrán koncový bod, pohybuje se právě on.
[[Alt]]+[[Enter]] místo toho prodlouží čáru na obě strany kolem jejího středu.
=> U křivek údaj pouze zobrazuje délku.
:::

## Číselné zadání úseček

Po prvním bodu nástroje {{ui:sketch.line}} nebo {{ui:sketch.smooth}} začněte psát číslo. Otevřou se {{ui:sketch.typedLength}} v jednotce pracovní plochy a {{ui:sketch.typedAngle}} ve stupních. [[<]] nebo [[Tab]] přepne na úhel. Zápis „50<30“ vytvoří úsečku délky 50 mm pod úhlem 30° jako v AutoCADu. [[Enter]] položí bod a můžete zadávat další úsek. [[Esc]] zavře pole, ale neukončí kreslení řetězce.

Úhel se měří proti směru hodinových ručiček od pravé strany: 0° doprava, 90° nahoru, 180° doleva a 270° dolů. Prázdný úhel ponechá směr podle ukazatele, takže určíte jen délku. Obě pole přijímají výrazy jako „40+12,5“. Pokud by bod skončil příliš daleko mimo podložku, pole upozorní a čeká na jinou hodnotu.

## Prohnutí přímé strany

Vyberte úsečku a v zobrazené liště zvolte {{ui:sketch.curveLine}}. Změní se na křivku se dvěma úchyty. Jejich tažením řídíte prohnutí; vzdálenější úchyt ohýbá více. Pod ukazatelem se úchyt zbarví oranžově a zachytí i kliknutí těsně vedle, takže se obrázek předlohy pod ním omylem neposune. {{ui:sketch.straightenLine}} obnoví přímku. Vybraný bod lze převést na plynulý pomocí {{ui:sketch.smooth}}; dostane úchyty a okolní úseky se stanou křivkami. Když vyberete tři nebo více bodů, {{ui:sketch.curveThroughPoints}} v liště proloží jednu plynulou křivku od prvního z nich k poslednímu, přes všechny body mezi nimi, stejně jako ji kreslí nástroj {{ui:sketch.smooth}}; úseky za oběma konci zůstanou beze změny. V jiných programech se tato funkce jmenuje „Fit curve“ nebo „Fit point spline“. Rozdíl: {{ui:sketch.curveLine}} ohne každou vybranou úsečku zvlášť a rohy mezi nimi ponechá, hodí se tedy na oblouk na jedné straně; {{ui:sketch.curveThroughPoints}} vede body jednu křivku bez rohů, hodí se tedy k vyhlazení zubatého obkresleného okraje. Klikněte na úchyt a rozsvítí se: šipky ho pak posunou o krok mřížky, se [[Shift]] o větší krok, takže křivku nastavíte přesně. Tlačítko {{ui:sketch.flipCurve}} přehodí vyklenutí zakřivené strany na druhou stranu přímky mezi jejími konci, když se vyklenuje špatným směrem. {{ui:sketch.splitHandles}} v liště oddělí ovládací body jednoho zakřiveného bodu i více vybraných bodů nebo čar najednou v jednom kroku zpět bez změny tvaru; ostré rohy bez ovládacích bodů a zamčené body zůstanou beze změny.

Bod ukazuje svůj druh tvarem: **kruh** je hladký bod, **čtverec** je bod, jehož úchyty se hýbou samostatně (rozdělené úchyty), **kosočtverec** je roh bez úchytů.

S nástrojem {{ui:sketch.select}} změní [[Alt]] a kliknutí na bod roh na hladký bod a hladký nebo rozdělený bod zase na roh. Podržte [[Alt]] při uchopení ovládacího bodu: oba body se oddělí a pohne se jen tato strana. [[8]] oddělí ovládací body vybraných hladkých bodů.

S nástrojem {{ui:sketch.select}} podržte [[Alt]] a táhněte kdekoli podél čáry, čímž rovnou stranu ohnete do křivky nebo rovnou přetvarujete stávající křivku s živým náhledem; koncové body zůstanou na místě a ovládací body se přizpůsobí automaticky (u hladkých bodů zůstávají v jedné přímce). Tah se uloží jako jeden krok zpět, [[Esc]] jej zruší a běžné tažení čáru dál posouvá.

Hodnoty lze i zadat. Vybraný bod ukazuje na liště {{ui:sketch.selectionX}} a {{ui:sketch.selectionY}}: kde leží, v jednotce pracovní plochy od počátku náčrtu, Y se počítá nahoru. Klikněte na úchyt a lišta místo toho ukáže {{ui:sketch.handleX}} a {{ui:sketch.handleY}}: kde úchyt leží vůči svému bodu. U hladkého bodu se protější úchyt otočí s ním. Dejte odpovídajícímu úchytu na druhé straně stejné Y a X s opačným znaménkem a křivka vyjde přesně zrcadlově; {{ui:sketch.mirror}} zrcadlí celou polovinu najednou.

Chcete-li dvě přímé čáry vyrovnat, vyberte tu, která se má otočit, klikněte v liště na {{ui:sketch.makeParallel}} nebo {{ui:sketch.makePerpendicular}} a pak na druhou čáru. Vybraná čára se otočí kolem jednoho svého konce, až bude s druhou rovnoběžná nebo na ni kolmá, v jakémkoli úhlu, a zachová si délku; druhá čára zůstane na místě. U přímé strany uzavřeného obrysu se otočí celý tvar kolem tohoto konce, takže si zachová podobu, ledaže je druhá čára stranou téhož tvaru: pak se otočí jen vybraná strana. Pokud se obě čáry stýkají v rohu, otočí se kolem tohoto rohu. Je to jednorázový krok: nic nezůstane propojené, takže s oběma čarami lze potom volně pohybovat.

![Spodní strana obrysu L je prohnutá a má úchyty u obou konců.](shot:sketch-curve)

## Zobrazení a zadávání úhlů

U bodu spojujícího **dvě úsečky** se vedle délek zobrazuje **úhel** s malým obloukem. Na uzavřeném obrysu jde o vnitřní úhel, proto může být v prohlubni větší než 180°. Kliknutím zadáte nový. Jedna úsečka se otočí kolem rohu se zachováním délky, druhá zůstane. Pohyblivá se kreslí čárkovaně; [[Tab]] je prohodí, [[Enter]] potvrdí a [[Esc]] zruší. Geometrie připojená na vzdáleném konci se posune spolu s ním.

Zamčený bod zůstává na místě a zadaná hodnota se tomu přizpůsobí: délka posune volný konec čáry a úhel otočí tu čáru, jejíž vzdálený konec je volný. Zamknout lze i jediný bod: vyberte ho a stiskněte [[Ctrl]]+[[L]]. Tak lze obrys zpřesnit roh po rohu: zamkněte roh, zadejte délku a úhel další čáry, zamkněte její konec a pokračujte.

Posun bodu mění úhel v něm i ve dvou sousedních rozích. Zobrazují se proto všechny tři a každý lze zadat. Můžete například nastavit levý spodní roh na 75,5°, i když vybíráte levý horní bod, který se tím posune. Fungují i výpočty, například „90-14,5“.

Úhel se nezobrazuje, když do rohu vstupuje křivka nebo více než dvě čáry. Tlačítko {{ui:sketch.showMeasurements}} v liště pohledu vlevo jej skryje spolu s délkami.

## Zaoblení a zkosení rohů

= {{ui:sketch.chamferCorner}}: zkoseně seřízne roh obrysu.
= {{ui:sketch.filletCorner}}: zaoblí roh obrysu nastaveným poloměrem.

Vyberte rohový bod a {{ui:sketch.filletCorner}} nebo {{ui:sketch.chamferCorner}}. Zadejte {{ui:sketch.filletRadius}} či {{ui:sketch.chamferDistance}} a potvrďte zaškrtnutím. Funguje pro rohy mezi dvěma úsečkami. Pole začíná naposledy použitou hodnotou, zvlášť pro zaoblení a zkosení, takže další roh dostane totéž kliknutím a klávesou [[Enter]].

Více rohů vyberte pomocí [[Shift]]+klik nebo rámečkem a zvolte {{ui:sketch.filletCorner}} či {{ui:sketch.chamferCorner}} v liště. Všechny dostanou stejnou hodnotu. Sdílejí-li dva vybrané rohy stranu, každý použije nejvýše 45 % její délky, aby například celý obdélník měl stejná zaoblení. Nevhodné body se vynechají a hlášení uvede jejich počet. Výběr celého tvaru rámečkem nebo kliknutím dovnitř zahrne body i čáry; vedle úprav rohů pak lišta nabízí {{ui:sketch.curveLine}} a {{ui:sketch.straightenLine}} pro všechny vybrané čáry.

![Levý horní roh zaoblený poloměrem 12 mm.](shot:sketch-fillet)

## Zrcadlení

= Zrcadlí kopii vybraných bodů a čar podle svislé nebo vodorovné osy, případně podle přímky.

Vyberte body a čáry (kliknutím, [[Shift]] a kliknutím nebo rámečkem kolem nich) a v liště klikněte na {{ui:sketch.mirror}}. Pak zvolte osu: {{ui:sketch.mirrorLeftRight}} zrcadlí podle svislé osy středem podložky, {{ui:sketch.mirrorTopBottom}} podle vodorovné a {{ui:sketch.mirrorAcrossLine}} podle přímé čáry náčrtu, na kterou poté kliknete. Kopie se objeví na druhé straně a originál zůstane; nic není propojené, takže každý můžete měnit zvlášť. Body na ose jsou společné, takže poloviční obrys s konci na ose se stane uzavřeným obrysem: nakreslete polovinu držáku, vyberte ji, zrcadlete a vytvořte těleso. Dobrou osou je pomocná čára. [[Esc]] zruší.

## Pomocné konstrukční čáry

Konstrukční čára pomáhá umísťovat body, ale netvoří těleso. Kreslí se čárkovaně a není částí obrysu, takže může přesahovat libovolně daleko.

- {{ui:sketch.construction}} ([[6]]) v {{ui:sketch.group.draw}} přepne nové čáry, včetně číselně zadávaných, na konstrukční. Dalším stiskem se vrátíte k běžným.
- Existující čáru převedete přes {{ui:sketch.makeConstruction}}, zpět přes {{ui:sketch.makeSolid}}. Funguje to i pro více vybraných čar nebo celý vybraný tvar (přetažením rámečku nebo [[Ctrl]]+[[A]]): jedno kliknutí převede všechny vybrané čáry v jediném kroku zpět. Nakreslíte-li běžnou čáru od jednoho konce konstrukční čáry k druhému, nahradí ji.
- Nové body se přichytávají ke koncům a průsečíkům konstrukčních čar, označeným modrým kroužkem. Snadno tak umístíte roh do středu, známé vzdálenosti nebo průsečíku bez výpočtu.
- Nové body se přichytávají také ke středu každé přímé čáry náčrtu, ke středu každého kruhu a zaobleného rohu a ke středům stran kvádru zobrazeného pod náčrtem. Bod, který právě táhnete, střed svých vlastních čar ignoruje.
- Tažený výběr se přichytává svým středem i vlastními body: dosedají na konce, rohy a středy ostatních čar, na středy kruhů a dalších uzavřených obrysů, na průsečíky konstrukčních čar a na rohy tělesa pod náčrtem; místo ukazuje modrý kroužek. Tvar přenesený nebo přetažený z {{ui:sketch.addShape}} dosedá na tyto body svým středem také. Podržením [[Alt]] se přichytávání omezí jen na mřížku.
- {{ui:sketch.fromMiddle}} ([[7]]) ve skupině {{ui:sketch.group.draw}} kreslí čáru od jejího středu: nejdřív klikněte na střed, pak na konec, a čára vede stejně daleko na druhou stranu. Střed se stane samostatným bodem. Dalším kliknutím na tlačítko budete kreslit obvyklé čáry.
- Konstrukční čára nerozdělí obrys v místě křížení. U rotačního profilu smí ležet i napravo od osy.

## Vytvoření tělesa

U vytažení můžete {{ui:sketch.extrudeHeight}} nastavit už předem v horní liště (ve výchozím stavu 10 mm, při úpravě existujícího tělesa je tam jeho aktuální výška). {{ui:sketch.finishSketch}} vytvoří těleso na pracovní rovině. Výšku, barvu a další parametry upravujete jako u jiného tvaru. Po změně velikosti se těleso znovu sestaví a spolu s ním se zvětší i náčrt. Přesná geometrie tak nadále podporuje úpravy hran a při opětovném otevření odpovídá náčrt tělesu.
Náčrt, ve kterém nic není, {{ui:sketch.finishSketch}} prostě zavře, stejně jako {{ui:sketch.cancel}}. Pokud jste otevřeli náčrt tělesa a vše v něm smazali, {{ui:sketch.finishSketch}} těleso odstraní; Zpět ho vrátí. Není-li obrys uzavřený, řekne to hlášení a otevřené konce jsou červeně zakroužkované, dokud náčrt nezměníte.

Několik obrysů v jednom náčrtu vytvoří jedno těleso; {{ui:editor.tool.ungroup}} nebo {{ui:inspector.separateParts}} udělá z každého obrysu samostatné těleso. Nejlépe to udělejte ještě před zaoblením hran, aby každé části zůstal vlastní náčrt.

Každý uzavřený obrys musí být jednoznačný. Pokud se tři nebo více čar setkají tak, že to jasné není, třeba dva rohy obdélníku spojené ještě druhou cestou, {{ui:sketch.finishSketch}} nic nevytvoří: tyto body jsou zakroužkované červeně, dokud tam nesmažete nepotřebné čáry. Dva obrysy, které sdílejí jen jeden bod, nevadí. Čáry mimo uzavřený obrys, třeba přečnívající konec, k tělesu nepatří a zpráva řekne, kolik jich bylo. Strana bez délky, která vznikne přetažením bodu na sousední, se prostě vypustí.

= {{ui:sketch.showPartEdges}} přepíná mezi zobrazením všech hran ostatních těles v rovině náčrtu, pouze bledými obrysy nebo jejich skrytím.

Je-li pracovní rovina na boční ploše, kreslíte při pohledu na ni a horní směr náčrtu bude horním směrem hotového dílu. Jemný obrys ukazuje polohu původního tělesa. Prochází-li rovina tělesem, zobrazí se jeho řez; duté těleso tak vypadá jako prstenec a náčrt můžete srovnat se stěnami. Nový nebo přesouvaný bod poblíž rohu obrysu se k němu přichytí, což ukáže modrý kroužek. Do náčrtu tak převezmete polohu hran i mimo přesný povrch původního tělesa. Pro obkreslení existujících dílů zapněte {{ui:sketch.showPartEdges}}, tlačítko s vrstvami mezi ovládacími prvky pohledu vlevo. Všechny hrany těles se pak jemně promítnou do roviny náčrtu bez ohledu na jejich výšku, jako při pohledu skrz tělesa. Na svislé rovině položené na přední stěnu tak uvidíte nárys dílu. Volba se pamatuje v prohlížeči.
Tlačítko s vrstvami v liště pohledu má tři stavy: díly se všemi hranami, jen jejich bledé obrysy, nebo úplně skryté, když jen překážejí; ke skrytým dílům se nic nepřichytává. Bod, který kreslíte nebo táhnete blízko výšky nebo strany jiného bodu náčrtu, se s ním zarovná a ukáže to čárkovaná modrá čára; [[Alt]] drží bod jen na mřížce. Kliknutí do rámečku výběru, mimo jeho čáry, výběr zruší, takže nemusíte oddalovat, abyste našli volné místo.

![Z obrysu vzniklo těleso se zaobleným rohem.](shot:sketch-result)

{{ui:inspector.editSketch}} vás kdykoliv vrátí k náčrtu. Totéž dělá dvojklik jako v Tinkercadu; zamčené těleso se neotevře. Dvojklik lze vypnout přes {{ui:workspace.doubleClickOpensSketch}}. Když náčrt dokončíte beze změny, těleso zůstane, jak je. Jinak se vytvoří znovu, s novými hranami. Jeho zkosení a zaoblení se znovu vytvoří na hranách, které leží tam, kde ležely jejich, pokud má nové těleso tolik hran jako staré: posunutý bod, prodloužená strana. S rohem navíc nebo méně se vynechají a zpráva uvede počet; dutina, odsazení a smazané plochy zaniknou vždy a s nimi i zaoblení a zkosení takového tělesa. Zpět vše vrátí. Těleso, které jste v 3D editoru otočili nebo posunuli, se otevře tam, kde stojí na desce, otočené tak, jak ho tam vidíte, a na mřížce desky; jen naklopené nebo zrcadlené těleso se otevře ve své vlastní poloze.

Náčrt s několika obrysy dává jedno těleso a obrysy, které se překrývají, v něm splynou. Chcete-li mít každý obrys zvlášť, vyberte těleso a klikněte na {{ui:inspector.separateParts}}: každý vnější obrys se stane samostatným tělesem s otvory, které v něm leží, a zachová si výšku, barvu a místo tělesa. Každá část má vlastní náčrt k úpravám, i s pomocnými čarami, takže můžete části zvedat nebo snižovat jednotlivě a potom je spojit nebo odečíst. Úpravy hran tomu brání: těleso se pak rozdělí jako síť.

**Jiný druh tělesa ze stejného náčrtu:** štítek nahoře v náčrtu říká, čím se stane: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} nebo {{ui:sketch.modeBadgeSweep}}. Klikněte na něj a vyberte jiný, i když upravujete existující těleso: importované SVG, které přijde vysunuté, se po přepnutí na {{ui:sketch.modeBadgeRevolve}} stane vázou nebo knoflíkem. Obrys, který přesahuje přes osu, se posune doleva, až jeho pravý okraj leží na ose; [[Ctrl]]+[[Z]] posun vrátí. Po dokončení nastoupí nové těleso na místo starého, se stejným jménem a barvou a patou ve stejné výšce. Úpravy hran se ztratí.

### Rotace profilu

Nakreslete polovinu průřezu **nalevo od zobrazené osy**. Vedle náčrtu uvidíte průběžný 3D náhled. Myší jím můžete otáčet, posouvat a přibližovat; malé tlačítko v pravém horním rohu nebo dvojklik na něj vrátí původní pohled. Obrys musí být uzavřený, nebo můžete použít otevřenou čáru rozšířenou na pás, viz níže. Dokončíte jej přes {{ui:sketch.finishRevolve}}. Ostatní tělesa návrhu jsou zobrazena zepředu, ve stejném pohledu jako profil, s osou uprostřed: kreslete profil vedle nich nebo nad nimi. Těleso stojí tam, kde jste ho nakreslili, a vodorovná čára uprostřed náčrtu je podlaha: profil nad ní dá těleso, které stojí výš, a jeho nejnižší bod je pata tělesa. Pro větší poloměr posuňte profil dál od osy, třeba i za okraj podložky: podložka roste s náčrtem, mřížka se po uvolnění přizpůsobí a tlačítko mínus oddálí pohled, až se vše vejde.

Rotační těleso má přesnou geometrii stejně jako vysunuté. Podporuje zaoblení, zkosení a dutiny pro nádoby či vázy. Starší verze vytvářely síť; otevřením {{ui:inspector.editSketch}} a opětovným dokončením získáte přesné těleso. Profil přesahující přes osu zůstává sítí, protože jej nelze přesně sestavit. Když rotační těleso ve 3D editoru zvětšíte nebo zmenšíte dokola nebo do výšky, převezme jeho náčrt novou velikost: profil se změní napříč osou a do výšky od své paty, takže těleso zůstane tak velké, jak jste ho udělali, i když náčrt znovu upravíte. Změna měřítka, kterou profil nemůže následovat, například oválná, se ztratí, když náčrt změníte a dokončíte; hlášení to oznámí, když náčrt otevřete.

**Hladší kulaté plochy: {{ui:prop.revolveSmoothness}}.** Přesné rotační těleso se pro zobrazení, export a tisk dělí na malé rovné fazety a na velkém květináči mohou být na výtisku vidět. Vyberte těleso a v panelu vlastností nastavte {{ui:prop.revolveSmoothness}} na {{ui:prop.revolveSmoothnessFine}} nebo {{ui:prop.revolveSmoothnessExtraFine}}: kulaté plochy se dělí jemněji, za cenu více trojúhelníků a pomalejšího návrhu. Šroubovice nebo rotace ze sítě má k tomu {{ui:prop.sides}}.

**Jedno souvislé vlákno: {{ui:prop.pitch}}.** Rotace udělá z obrysu uzavřené prstence. Vyberte rotační těleso a v panelu vlastností mu nastavte {{ui:prop.pitch}} větší než 0, tedy o kolik stoupne za jednu otáčku, a obrys se navine do šroubovice: jedno souvislé vlákno jako filament na cívce nebo pružina. Z {{ui:prop.sweep}} se pak stane {{ui:prop.turns}}, až 200; záporné číslo navíjí doleva. Závity bližší, než je výška obrysu, splynou v jedno těleso, takže funguje i plné jádro s jemnou roztečí. Šroubovice se staví jako síť, zaoblení, zkosení ani dutina na ni nefungují; při mnoha závitech držte {{ui:prop.sides}} nízko. Rozteč 0 dělá opět prstence.

## Protažení podél dráhy

{{ui:sketch.sweep}} protáhne obrys podél dráhy: kabelový žlab, který zahýbá za roh, potrubí, kryt kolem řemene, prstenec kolem šestiúhelníku. Tlačítko je vedle {{ui:sketch.extrude}} a {{ui:sketch.revolve}} ve skupině {{ui:sketch.group.create}}.

Na stejný list kreslíte dvě věci:

- **Průřez** jako uzavřený obrys, jako obvykle. Nakreslete ho tak, jak byste ho viděli při pohledu podél dráhy od jejího začátku: napříč dráhou je levá a pravá strana náčrtu, nahoře je nahoře na hotovém tělese. Dutý průřez, žlab nebo trubka, je obrys s jiným uvnitř. Ve výchozím stavu je průřez vystředěný na dráze. Nabídka vedle odznaku režimu nahoře umožní místo toho položit na dráhu jeho levý nebo pravý okraj ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, při pohledu podél dráhy), takže lišta může sedět na jedné straně čáry nebo sledovat okraj dílu. Těleso stojí na rovině náčrtu nejnižším bodem průřezu.

- **Dráhu** jako {{ui:sketch.construction}}: zapněte ji a kreslete úsečky nebo křivky, jediný řetězec, otevřený nebo uzavřený (uzavřený řetězec dá prstenec). Dráha leží naplocho v rovině náčrtu.

![Náčrt pro protažení podél dráhy: průřez jako uzavřený obrys, dráha jako čárkovaná konstrukční čára.](shot:sweep-sketch)

Nakreslete průřez u toho konce dráhy, kde má začínat; dráha začíná od nejbližšího konce. Pak klikněte na {{ui:sketch.finishSweep}}. Roh z rovných kousků se stane pokosem, křivka zůstane hladká a průřez zůstává po celé délce svislý. Těleso je přesné jako vytažené: zaoblení, zkosení a export STEP fungují. Chybí-li uzavřený obrys nebo dráha, nebo je několik oddělených drah, layerling to řekne. Přes {{ui:inspector.editSketch}} se vrátíte do náčrtu a změníte průřez nebo dráhu. Dráhu můžete také importovat přímo ze souboru SVG pomocí {{ui:sketch.importSvgConstruction}} (otevřené čáry jsou povoleny) a průřez pomocí {{ui:sketch.importSvg}}, obojí ve velikosti ze souboru.

![Hotové těleso: dutý profil sleduje dráhu, s pokosem v každém rohu.](shot:sweep-body)

**Průřez, který mění velikost: {{ui:sketch.sweepEndSize}}.** Pole nahoře, vedle nabídky pro okraj na dráze, říká, jak velký je průřez na konci dráhy, v procentech velikosti na začátku. 30 se zužuje do tenka, pro roh, háček nebo větev; 150 se rozšiřuje, pro trychtýř nebo trysku; 100 si velikost zachová. Průřez se mění rovnoměrně podél dráhy a kolem svého středu, takže kulatá trubka zůstává vystředěná na své dráze; je-li na dráze jeho levý nebo pravý okraj, tento okraj tam zůstane. Stěna dutého průřezu se mění ve stejném poměru. Dráha musí být otevřená a skládá se buď jen z úseček, jejichž rohy se stanou pokosy, nebo z úseček a křivek, které na sebe navazují bez ostrého rohu. Podél oblouku se velikost řídí přesně délkou; podél jiné křivky může mezi konci mírně předbíhat nebo zaostávat a na konci je opět správná.

## Těleso z rozšířené čáry

Běžně se vyplňuje plocha uzavřeného obrysu. {{ui:sketch.stroke}} v {{ui:sketch.group.finish}} místo toho vytvoří samotnou čáru se zadanou šířkou. Zapněte {{ui:sketch.strokeOn}} a náhled se ihned změní.
Tlačítko obrys zapne hned při otevření okna, zatržítko je tedy už nastavené; zrušte ho, chcete-li znovu stavět plochu.

- **Uzavřený obrys** vytvoří rám. {{ui:sketch.strokeAlign}} umístí stěnu {{ui:sketch.strokeAlign.center}}, {{ui:sketch.strokeAlign.inside}} nebo {{ui:sketch.strokeAlign.outside}}. Vnější rozšíření se hodí pro vůli: obrys otvoru, například rybiny, rozšíříte ven o 0,2 mm.
- **Otevřená čára** vytvoří pás – {{ui:sketch.strokeAlign.center}} na čáře, nebo celý na jedné straně ({{ui:sketch.strokeSide.left}} či {{ui:sketch.strokeSide.right}}, při pohledu ve směru kreslení čáry, takže nakreslená čára tvoří hranu tělesa). {{ui:sketch.strokeCap}} určí zakončení {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}}, delší o polovinu šířky, nebo {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} určuje rohy obou typů: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} nebo {{ui:sketch.strokeJoin.bevel}}.

Původní čára zůstává upravitelná. Po otevření měníte čáru i rozšíření; vypnutím volby se opět vyplní plocha. U uzavřeného obrysu zůstávají křivky obvykle skutečnými křivkami; u otevřené čáry, se zkosenými rohy nebo při rotaci se rozloží na krátké úsečky.

Při rotaci vytvoří rozšířená čára tenkou stěnu: nakreslete stěnu vázy či nádoby jako **jednu otevřenou čáru nalevo od osy**, zapněte {{ui:sketch.stroke}} a nastavte šířku. Rotací vzniklého pásu se vytvoří stěna. Část pásu přesahující přes osu se ořízne.

## Výplň a silueta

Obrys nastavíte i bez otevření náčrtu: ve vlastnostech tělesa z náčrtu vyberte v {{ui:prop.sketchFill}} {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} nebo {{ui:prop.sketchFill.center}} a nastavte {{ui:prop.sketchLineWidth}} a {{ui:sketch.strokeJoin}}. Těleso se hned přestaví na místě, kde stojí. Volby odpovídají režimům výplně importu SVG v Tinkercadu: výchozí, vnější čára a vnitřní čára. {{ui:prop.sketchFill.grow}} zachová plnou plochu a rozšíří ji o šířku čáry do všech stran, s ostrými, oblými nebo zkosenými rohy: podkladová vrstva pod logem pro vícebarevný tisk, kterou by samotná vnější čára dala jen jako prstenec. {{ui:prop.sketchFill.shrink}} dělá opak: plocha zůstane plná a její okraj se posune o šířku čáry dovnitř ze všech stran, včetně otvorů (ty se zvětší). Použijte obojí na kopiích jednoho náčrtu pro lícování: otvor v nakreslené velikosti, díl, který jím prochází, {{ui:prop.sketchFill.shrink}} o 0,5 mm, nebo stěna uvnitř tvaru vyříznutého ze stejného obrysu. Šířka větší, než obrys dovolí, nenechá nic. V okně obrysu náčrtu jsou tytéž dvě volby v {{ui:sketch.strokeAlign}}. S čárou vně, uvnitř nebo na středu udělá {{ui:prop.sketchCuttingEdge}} stěnu nahoře ostrou: její vršek se sbíhá do této šířky se zkosením 45° z obou stran, jako u vykrajovátka. 0 nechá vršek plochý; hrana zůstane i při změně šířky čáry.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} vynechá všechny vnitřní obrysy, tedy otvory i prvky uvnitř nich, a zachová jen vnější siluetu. S {{ui:prop.sketchFill.outside}} vytvoří vykrajovátko: importujte SVG dvakrát, jednou jako vyplněnou siluetu pro základnu a podruhé jako siluetu s vnější čárou 1 až 2 mm pro stěnu. Přepínač je i v okně {{ui:sketch.stroke}} v náčrtu.

Přestavění tělesa zruší předchozí zkosení a zaoblení hran. {{ui:inspector.taper}} a {{ui:inspector.twist}} zůstávají; zúžení se zvětší nebo zmenší spolu s obrysem.

## Šikmé stěny pro razítka

Vysunutý náčrt má svislé stěny. Razítko, raznice či lisovací nástroj někdy potřebuje sklon vnějších i vnitřních stěn se stejnou tloušťkou. Samostatný úkos vysunutí layerling nemá, ale u jednoduchých obrysů lze použít {{ui:inspector.taper}}:

1. Nakreslete obrys s otvorem, vytvořte těleso a duplikujte je pomocí [[Ctrl]]+[[D]].
2. Na prvním zapněte {{ui:prop.sketchSilhouette}}, aby se otvor vyplnil, a přes {{ui:inspector.taper}} nastavte širší spodek než vršek.
3. U kopie otevřete náčrt a smažte vnější obrys. Zůstane jen obrys otvoru. Dokončete, přepněte na {{ui:inspector.hole}} a přes {{ui:inspector.taper}} nastavte užší spodek než vršek.
4. Vraťte výřez do původní polohy otvoru a slučte oba tvary.

Stěny nyní mají sklon zvenku i zevnitř. Zúžení škáluje celý obrys, proto je řešení přesné pro jednoduché tvary s vhodně zvolenými rozměry, ale u jemných detailů, například písmen, jen přibližné.

## Obrázek jako předloha

{{ui:sketch.addImage}} vloží fotografii či kresbu pod náčrt pro obkreslení. Nastavte rozměry, průhlednost a polohu. Poté ji zamkněte [[Ctrl]]+[[L]], abyste ji nechtěně neposouvali. Kliknutí i rámeček procházejí zamčeným obrázkem a vybírají body a čáry nad ním. Klik na zámek v jeho rohu ho odemkne; [[Alt]]+klik ho vybere bez odemknutí. Překážející pravý panel lze přesunout za záhlaví a dvojklikem znovu ukotvit. Odemčený obrázek vybraný spolu s čarami nebo body se posouvá s nimi (tažením, šipkami i zadanou polohou) a [[Alt]] s tažením z něj odtáhne kopii.

{{ui:sketch.imageBrightness}} a {{ui:sketch.imageContrast}} usnadní ruční obkreslování přesvětlené nebo tmavé fotky. Mění jen zobrazení, ne samotný obrázek ani to, co čte automatické obkreslení.

{{ui:sketch.imageAlign}} upravuje nepřesně vyfotografovaný podklad:

- **{{ui:sketch.imageRotation}}:** otáčí kolem středu zahnutými šipkami u rohů nebo číselně; [[Shift]] přichytává po 15°. Uvnitř kruhu, který se při otáčení objeví, se přichytávají po 22,5°, venku po celých stupních.
- **{{ui:sketch.centreImageX}}** a **{{ui:sketch.centreImageY}}:** přesunou střed na X = 0 nebo Y = 0. U rotace je X = 0 osou, takže obrázek bude vůči ní souměrný.
- **{{ui:sketch.calibrateImage}}:** tlačítko je nahoře hned pod náhledem; označte dva body se známou vzdáleností, například konce pravítka nebo průměru, a zadejte skutečný rozměr. Obrázek se rovnoměrně přepočte, první bod zůstane na místě.
- **{{ui:sketch.cropImage}}:** úchyty místo změny velikosti ořezávají. Odříznutá část zůstává uložená a vrátí se přes {{ui:sketch.uncropImage}} nebo vytažením úchytu zpět ven.

Tyto volby mění pouze podklad, nikoli náčrt.

**{{ui:sketch.traceImage}}** v nastavení obrázku za vás rozmístí body: obkreslí obrys tvaru na obrázku – siluetu, logo, slovo – a ukáže ho červeně přes obrázek, hranaté body pro rohy, kulaté pro hladké body. {{ui:sketch.traceDark}} nebo {{ui:sketch.traceLight}} volí, která část obrázku je tvar, {{ui:sketch.traceThreshold}}, kde tmavá přechází ve světlou, {{ui:sketch.tracePoints}}, kolik bodů dostanou obrysy dohromady (méně dává hladší křivky, více věrněji sleduje obrázek), {{ui:sketch.traceCorners}}, od jakého zlomu je bod rohem, {{ui:sketch.traceSpeck}}, do jaké velikosti se skvrny vynechají, a {{ui:sketch.traceHoles}} zachová střed písmene A nebo O. {{ui:sketch.traceApply}} vloží obrysy do náčrtu přesně tam, kde leží obrázek, v jeho velikosti, otočení a ořezu, a vybere je: jsou to běžné body k posouvání, ohýbání nebo mazání a [[Ctrl]]+[[Z]] je vrátí jedním krokem. Nejlépe to funguje při jasném kontrastu; fotku s neklidným pozadím nejdřív vyřízněte. Co odpadne – kolem obrysů, v otvorech, co je odříznuté –, zakryje náhled barvou podložky, takže z obrázku je vidět jen to, co zůstane. Obrysy, které leží tak blízko, že by se hrubé křivky zkřížily, dostanou samy víc bodů; karta to oznámí. Pro okraj vně nebo uvnitř obrysu dejte tělesu náčrtu obrys vně nebo uvnitř jeho čar, nebo hotové těleso odsaďte.

Pro fotku – třeba hračky na bílém stole – zvolte v {{ui:sketch.tracePart}} **{{ui:sketch.traceObject}}**: pozadí je barva na okraji obrázku a vše, co se od ní odlišuje, se stane jediným obrysem, ať má jakékoli barvy; {{ui:sketch.traceThreshold}} pak určuje, jak zřetelně. Barevný obrázek na jednolitém pozadí tak začíná. {{ui:sketch.tracePickAreas}} obkreslí víc: klikněte v obrázku na plochu, třeba okno, a plocha stejné barvy kolem místa se obkreslí ({{ui:sketch.traceAreaTolerance}} určuje, jak stejné). Otvory a vybrané plochy jsou v {{ui:sketch.traceList}}; když na jednu ukážete, zvýrazní se v náhledu, ✕ ji odebere a s vypnutým {{ui:sketch.traceCut}} se místo otvoru nakreslí jako pomocná čára. Plocha, která sahá k okraji obrázku, je pozadí a nebere se. Co neoddělí žádný práh ani barva – stín tmavý jako kola nad ním –, odstraní {{ui:sketch.traceTrim}}: klikněte kolem něj rohy (klik na první roh, dvojklik nebo [[Enter]] ho uzavře) a obrys povede podél řezu; v seznamu je jako „Řez 1“.

Strom vedle domu, postava před neklidným pozadím – kde žádná barva neoddělí tvar od zbytku, chytí ho **{{ui:sketch.traceLasso}}**: klikejte zhruba podél jeho hrany a mezi dvěma kliky čára sama sleduje hranu, i v obloucích; už při pohybu ukazuje náhled, kudy povede. Klik na první bod, dvojklik nebo [[Enter]] ji uzavře, [[Esc]] ji zahodí. V seznamu je jako „Laso 1“ s volbou {{ui:sketch.traceRegionAdd}} (plocha se přidá k tvaru) nebo {{ui:sketch.traceTrim}} (odebere se); stejnou volbu má každý řez. V {{ui:sketch.tracePart}} udělá **{{ui:sketch.traceLassoOnly}}** tvar jen z toho, co takto chytíte – nic jiného z obrázku.

![Nakreslený dům obkreslený jako objekt, práh snížený kvůli světlé zdi: magnetické laso odřízlo strom a osm okenních tabulek je vybráno jako otvory.](shot:trace-house)

![Dům jako těleso: bez stromu, okna proříznutá skrz.](shot:trace-house-body)

## Klávesy v náčrtu

| Klávesa | Význam |
| --- | --- |
| [[Esc]] | odložení nástroje pro poznámky; jinak ukončení rozkreslené čáry, potom odložení nástroje (zpět na {{ui:sketch.select}}), pak zrušení výběru |
| [[Delete]], [[Backspace]] | odstranění vybraného prvku |
| [[Ctrl]]+[[C]] | kopírování |
| [[Ctrl]]+[[X]] | vyjmutí |
| [[Ctrl]]+[[V]] | vložení |
| [[Ctrl]]+[[D]] | duplikování |
| [[Ctrl]]+[[Z]] | zpět |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | znovu |
| [[Ctrl]]+[[A]] | výběr všech bodů a čar |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | kreslení po 15°, při přesunu omezení na jednu osu |
| [[X]], [[Y]] | při kreslení nebo tažení: držet čáru nebo posun na této ose; stejná klávesa znovu uvolní |
| kolečko myši | při kreslení: přiblížení, s drženým [[Z]] o něco delší nebo kratší; při tažení: o něco delší nebo kratší, s drženým [[Z]] přiblížení |
| [[Alt]] | při kladení nebo tažení bodu: jen na mřížku, bez přichycení k rohům a středům; s nástrojem {{ui:sketch.select}}: kliknutí na bod přepne roh a hladký bod, tažení za ovládací bod oddělí oba ovládací body, tažení čáry ji ohne do křivky, tažení výběru z více částí nebo obrázku jej zkopíruje |
| číslice, [[<]], [[Tab]], [[Enter]] | zadání a potvrzení délky a úhlu další úsečky |
| [[1]] až [[5]] | mimo kreslení: výběr {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} nebo {{ui:sketch.freehand}}; s {{ui:sketch.select}} a výběrem [[1]]–[[3]] udělají přímku/roh, křivku nebo hladký bod |
| [[6]], [[7]], [[8]] | mimo kreslení: přepnutí {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} a {{ui:sketch.bezierSplit}}; [[8]] oddělí ovládací body vybraných hladkých bodů |
| [[R]] | otočení uzavřeného náčrtu o 45° |
| [[Ctrl]]+[[L]] | zamknutí nebo odemknutí vybraného obrysu nebo obrázku předlohy |
| [[N]] | vložení poznámky: další kliknutí ji umístí do náčrtu |
| [[Shift]]+[[N]] | zobrazení nebo skrytí poznámek |

> **Tip:** Používejte jen nezbytné body. Několik dobře umístěných bodů vytvoří hladší tvar než spletitý obrys s mnoha body.
