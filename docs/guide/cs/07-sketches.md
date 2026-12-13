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

## Kreslení

Pás nástrojů má tyto části:

- **Kreslení:** {{ui:sketch.line}} vytváří úsečky klikáním na další body; [[Shift]] přichytává směr nové čáry po 15° včetně vodorovného a svislého. U ukazatele vidíte délku a úhel nové čáry; délku lze také zadat, viz [Číselné zadání úseček](#ciselne-zadani-usecek). {{ui:sketch.arc}} kreslí skutečný kruhový oblouk třemi body: nejdřív klikněte na jeho dva konce, pak na třetí bod, kterým oblouk prochází; do třetího kliknutí sleduje ukazatel náhled a zpráva uvádí poloměr. Konec kliknutý na existující bod se k němu připojí, takže oblouk může uzavřít obrys. [[Esc]] zahodí dosud kliknuté body a vrátí se k {{ui:sketch.select}}. Potom je oblouk běžná geometrie z bodů a křivek: posouvejte, řežte nebo mažte ho jako každou jinou čáru. {{ui:sketch.bezier}} se tvaruje úchyty: bod položte kliknutím a tažením určete další směr jako perem v Illustratoru či Inkscapu. Delší tažení znamená větší prohnutí, které se průběžně zobrazuje. Tažení při kladení bodu křivku ohýbá; chcete-li jen klikat na body jako v Tinkercadu, použijte {{ui:sketch.smooth}}. {{ui:sketch.smooth}} vede plynulou křivku kliknutými body. Obrys uzavřete posledním kliknutím na první bod. Řadu bodů ukončíte bez uzavření obrysu pravým kliknutím bez pohybu myši nebo dvojklikem na poslední bod. Když uprostřed řady přepnete na {{ui:sketch.line}}, {{ui:sketch.bezier}} nebo {{ui:sketch.smooth}}, čára pokračuje od posledního bodu. U nástroje {{ui:sketch.line}} každý kliknutý bod padne na rastr nastavený v {{ui:inspector.snapGrid}}; s podrženou [[Shift]] má přednost krok po 15°: délka dál roste po krocích rastru, konec ale může ležet mezi čarami rastru. U {{ui:sketch.bezier}} se první úsek ohne na svém začátku jen tehdy, když táhnete i u prvního bodu; jen kliknutá čára z něj vychází rovně, a chcete-li ji ohnout později, vyberte bod nástrojem {{ui:sketch.select}} a táhněte za jeho úchyt. U {{ui:sketch.smooth}} míří křivka na obou koncích otevřené čáry přímo k dalšímu bodu, takže první a poslední úsek se ohýbají méně než ostatní; chcete-li některý ohnout víc, vyberte jeho koncový bod nástrojem {{ui:sketch.select}} a táhněte za jeho úchyt. V uzavřeném obrysu se ohýbají všechny body stejně. Při kreslení čáry, křivky nebo oblouku posouvají šipky další bod o krok mřížky (se [[Shift]] o větší krok, s [[Alt]] o jemný krok) včetně náhledu, délky a úhlu; [[Enter]] bod umístí a pohnutím myši převezme řízení znovu ukazatel. S zapnutým přepínačem {{ui:sketch.bezierSplit}} ve skupině kreslení dostávají nové tažené Bézierovy body rovnou rozdělená táhla: při tažení vyjíždějí obě souměrně jako obvykle, potom se každá strana upravuje zvlášť; layerling si přepínač pamatuje.
- **{{ui:sketch.freehand}}:** kreslete perem, prstem nebo myší jako na papír. Když je zvednete, z čáry se stanou obyčejné body: roh tam, kde se ostře stočila, mezi nimi hladké body, jen tolik, kolik tvar potřebuje, takže každý jde potom přetáhnout. Pro jemné detaily přibližte: čím blíž se díváte, tím věrněji čára sleduje vaši ruku. Čára, která skončí tam, kde začala, se uzavře do obrysu, z něhož může vzniknout těleso; otevřená zůstane čárou, pro {{ui:sketch.stroke}} nebo jako dráha pro tažení. Začít jde i na čárách a na předlohovém obrázku, takže obrázek lze obkreslit rukou. Tah, který začne nebo skončí na otevřeném konci, tuto čáru prodlouží, takže tvar lze nakreslit několika tahy. Tah se nedrží rastru, aby sledoval vaši ruku. Bod, který potom táhnete, se na něj ale přichytí, pokud není {{ui:inspector.snapGrid}} vypnutý.
- **Tvary:** {{ui:sketch.addShape}} nabízí {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} jako kotouč s otvory, {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} a {{ui:sketch.star}}. Kliknutím tvar přenesete na ukazatel a dalším kliknutím jej položíte (při vypnutém {{ui:workspace.cruise}} se vloží do počátku náčrtu; [[Esc]] zruší), nebo jej přetáhněte z nabídky na zvolené místo. Nový tvar zůstane rovnou vybraný. Dole {{ui:sketch.polygonSides}} nastaví počet stran mnohoúhelníku i cípů hvězdy. {{ui:sketch.starInner}} nastaví hloubku mezer hvězdy v rozsahu 10 až 90 % vnějšího poloměru. Obě volby platí pro další vložený tvar. Pak už jde o běžné body, které můžete posouvat, zaoblovat a zkosovat. Obdélník začíná šířkou a hloubkou nastavenou pro kvádr v nastavení pod {{ui:workspace.shapeDefaults}}, kruh a elipsa šířkou válce; bez vlastní hodnoty a u ostatních tvarů mají 20 mm.
- **{{ui:sketch.importSvg}}:** Vložte soubor SVG přímo do skici jako čáry a Bézierovy křivky ze skupiny {{ui:sketch.group.draw}} – fungují uzavřené obrysy i otevřené čáry ve velikosti ze souboru. Zvolte {{ui:sketch.importSvgConstruction}}, pokud chcete všechny importované čáry vložit v jednom kroku jako konstrukční čáry, připravené jako dráha pro tažení. Importované čáry zůstanou vybrané, takže je můžete hned posunout, změnit velikost nebo umístit, a [[Ctrl]]+[[Z]] vrátí celý import v jednom kroku.
- **Překryvy:** dva překrývající se uzavřené obrysy zůstávají dvěma tělesy, která se spojí až ve 3D editoru. Překryv sám nevytváří otvor. Ten vzniká obrysem ležícím celý uvnitř jiného. Posouvání nespojuje křížící se čáry, takže tvary lze znovu oddělit. Při kreslení nové čáry přes existující se však v průsečících vytvoří body.
- **Výběr:** {{ui:sketch.select}} přesouvá body a čáry. Kliknutí dovnitř uzavřeného obrysu vybere celý obrys, takže ho můžete hned táhnout nebo měnit jeho velikost; uvnitř otvoru vybere otvor. Rámeček kolem výběru má osm úchytů: rohy mění šířku a výšku zároveň, se [[Shift]] zachovávají poměr a s [[Alt]] mění velikost souměrně kolem středu (lze kombinovat se [[Shift]]); boční úchyty mění jen jeden směr (s [[Alt]] kolem středu). {{ui:sketch.keepProportions}} v liště, která se objeví, zachová poměr i bez [[Shift]]: rohy i strany pak táhnou oběma směry stejně a zadaná šířka nebo výška změní i druhý rozměr. layerling si přepínač pamatuje. {{ui:sketch.lockOutline}} vedle něj zamkne vybraný obrys jako zamčené těleso ve 3D editoru ([[Ctrl]]+[[L]] dělá totéž): už ho nelze posunout, zvětšit, otočit ani změnit, jeho čáry zblednou, body zešednou a úchyty rámečku zešednou a nereagují. Dokud je vybraný, odemkne ho klik na zámek v jeho rohu. Čáry mohou v jeho rozích dál začínat. {{ui:sketch.unlockOutline}} nebo znovu [[Ctrl]]+[[L]] ho uvolní. Zahnuté šipky za rohy rámečku otáčejí celý výběr kolem jeho středu: číslo nad ukazatelem ukazuje úhel a se [[Shift]] se otáčí po 15°. Při otáčení se objeví kruh: s ukazatelem uvnitř se otočení přichytává po 22,5°, venku jde po celých stupních, bez ohledu na mřížku. [[R]] otočí celý uzavřený obrys při každém stisku o 45°. Kliknutím na šířku nebo výšku zadáte novou velikost, i jako součet („60+12.5“) nebo v procentech („150%“). Pole X a Y v liště nad náčrtem ukazují, kde leží střed výběru, v mm od počátku náčrtu; zadejte hodnotu a výběr se přesune tam, třeba otvor přesně 12 mm od středu. Y roste nahoru, stejně jako ve 3D editoru. Se [[Shift]] kliknutí na bod, čáru nebo dovnitř uzavřeného obrysu je přidá do výběru nebo z něj odebere, takže jich můžete vybrat víc a posouvat je spolu. Tažením rámečku na prázdné ploše vyberete vše uvnitř; se [[Shift]] se obsah rámečku k výběru přidá. Se dvěma a více vybranými obrysy je lišta také zarovná: vlevo, na střed nebo vpravo a nahoru, na střed nebo dolů, podle rámečku kolem všech. Každý obrys se posune jako celek a zachová svůj tvar; vystředěné oběma směry se ze dvou kruhů stane mezikruží. Zamčený obrys zůstane na místě a ostatní se zarovnají k němu. Táhnout lze i čáru (posune se za oba konce, nebo celý výběr, je-li jeho součástí). Šipky posouvají výběr o krok mřížky, se [[Shift]] o větší krok, a [[Shift]] držený při tažení omezí pohyb na jednu osu. {{ui:sketch.refine}}: kliknutí na úsek přidá bod, kliknutí na bod ho odstraní. Dále jsou dostupné {{ui:sketch.erase}} (klik na bod nebo čáru ho odstraní, okno přetažené přes více prvků odstraní vše uvnitř a s výběrem tlačítko výběr smaže) a vložení podkladového obrázku ({{ui:sketch.addImage}}). Když bod odstraníte, layerling spojí jeho dva sousedy, aby obrys zůstal uzavřený. Mezeru uzavřete, například po smazání jedné strany šestiúhelníku, přetažením jednoho otevřeného konce na druhý: přichytí se a oba se stanou jedním bodem, takže je obrys znovu uzavřený. Na křížení, třeba tam, kde čára protíná kruh, se spojí strany, které pokračují rovně: oblouk s obloukem, čára s čárou, a kruh zůstane kulatý. Chcete-li odstranit jen kus kruhu, třeba pro zaoblený roh, klikněte gumou přesně na ten kus oblouku mezi dvěma body; zbytek zůstane. S nástrojem {{ui:sketch.select}} přidá bod i dvojité kliknutí na čáru.
- **Schránka:** {{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} a {{ui:editor.tool.delete}} pracují s vybranými body, čarami a obrázky jako ve 3D. [[Ctrl]]+[[X]] vyjme výběr. Kopie se vloží na volné místo vedle originálu s mezerou 10 mm a bez dotyku s existujícími čarami, aby se automaticky nespojila. Zůstává vybraná pro okamžitý přesun.
- **Historie:** {{ui:sketch.undo}} a {{ui:sketch.redo}}.
- **{{ui:sketch.viewControls}}:** {{ui:editor.tool.note}} (nebo [[N]]) vloží do náčrtu poznámku jako ve 3D editoru: další kliknutí ji umístí, kamkoli, i na čáru. Tažením za špendlík ji přesunete, kliknutím na špendlík kartu sbalíte. Poznámky náčrtu patří k jeho tělesu: ve 3D zobrazení sedí nahoře na tělese vytvořeném přes {{ui:sketch.extrude}} nebo {{ui:sketch.sweep}} a na nakresleném profilu tělesa vytvořeného přes {{ui:sketch.revolve}} a pohybují se s ním. Po novém otevření náčrtu se zobrazí všechny poznámky tělesa, i ty vložené ve 3D. {{ui:sketch.undo}} vezme poznámku zpět stejně jako čáru a {{ui:sketch.cancel}} zahodí změny poznámek. Více v kapitole Měření a poznámky.
- **Pohled:** posun prostředním tlačítkem nebo pravým s [[Shift]] či [[Ctrl]]. Bez prostředního tlačítka, třeba na touchpadu notebooku, dá {{ui:camera.showScrollbars}} v panelu {{ui:camera.controls}} náčrtu stejné dva posuvníky jako ve 3D editoru: jeden dole, druhý u pravého okraje. Když není nic vybráno, posouvá pohled i [[Ctrl]] se šipkami: o desetinu obrazu na stisknutí, se [[Shift]] navíc o polovinu; náčrt se posouvá ve směru šipky. [[Home]] zobrazí celý náčrt, [[F]] výběr (bez výběru celý náčrt), [[+]] a [[−]] mění přiblížení. Bez výběru posune dvojklik na prázdné místo zobrazení tak, aby se to místo dostalo doprostřed, jako v 3D editoru; {{ui:workspace.doubleClickCentersView}} v nastavení to vypíná. {{ui:camera.tapeTools}} měří mezi dvěma body. Po výběru čáry se zobrazí její délka, u bodu délky navazujících čar. {{ui:sketch.showMeasurements}} v liště náčrtu kóty skryje či zobrazí; samostatné měření zůstává funkční. Když ukazatel spočívá na bodu, malý štítek vedle něj ukazuje X a Y bodu v mm od počátku náčrtu a při tažení bodu ho sleduje; tlačítko skryje i tento štítek. Délku přímé čáry změníte kliknutím na údaj a zadáním mm. [[Enter]] potvrdí, [[Esc]] zruší. Směr i počátek se zachovají, čáry připojené na druhém konci se přizpůsobí. Je-li vybrán koncový bod, pohybuje se právě on. [[Alt]]+[[Enter]] mění délku souměrně kolem středu. U křivek údaj pouze zobrazuje délku.

Těleso vzniká pouze z **uzavřeného** obrysu.

![Obrys tvaru L. U vybraného levého horního rohu jsou délky obou úseček v mm a jejich úhel ve stupních.](shot:sketch-outline)

Klávesy [[1]] až [[4]] vybírají kreslicí nástroje v pořadí lišty: {{ui:sketch.line}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} a {{ui:sketch.refine}}. Fungují, dokud se nekreslí úsečka; během úsečky jsou číslice její délka (viz níže).
[[5]] vybere {{ui:sketch.freehand}}.

## Číselné zadání úseček

Po prvním bodu nástroje {{ui:sketch.line}} nebo {{ui:sketch.smooth}} začněte psát číslo. Otevřou se {{ui:sketch.typedLength}} v mm a {{ui:sketch.typedAngle}} ve stupních. [[<]] nebo [[Tab]] přepne na úhel. Zápis „50<30“ vytvoří úsečku délky 50 mm pod úhlem 30° jako v AutoCADu. [[Enter]] položí bod a můžete zadávat další úsek. [[Esc]] zavře pole, ale neukončí kreslení řetězce.

Úhel se měří proti směru hodinových ručiček od pravé strany: 0° doprava, 90° nahoru, 180° doleva a 270° dolů. Prázdný úhel ponechá směr podle ukazatele, takže určíte jen délku. Obě pole přijímají výrazy jako „40+12.5“. Pokud by bod skončil mimo list, pole upozorní a čeká na jinou hodnotu.

## Prohnutí přímé strany

Vyberte úsečku a v zobrazené liště zvolte {{ui:sketch.curveLine}}. Změní se na křivku se dvěma úchyty. Jejich tažením řídíte prohnutí; vzdálenější úchyt ohýbá více. Pod ukazatelem se úchyt zbarví oranžově a zachytí i kliknutí těsně vedle, takže se obrázek předlohy pod ním omylem neposune. {{ui:sketch.straightenLine}} obnoví přímku. Vybraný bod lze převést na plynulý pomocí {{ui:sketch.smooth}}; dostane úchyty a okolní úseky se stanou křivkami. Když vyberete tři nebo více bodů, {{ui:sketch.curveThroughPoints}} v liště proloží jednu plynulou křivku od prvního z nich k poslednímu, přes všechny body mezi nimi, stejně jako ji kreslí nástroj {{ui:sketch.smooth}}; úseky za oběma konci zůstanou beze změny. V jiných programech se tato funkce jmenuje „Fit curve“ nebo „Fit point spline“. Rozdíl: {{ui:sketch.curveLine}} ohne každou vybranou úsečku zvlášť a rohy mezi nimi ponechá, hodí se tedy na oblouk na jedné straně; {{ui:sketch.curveThroughPoints}} vede body jednu křivku bez rohů, hodí se tedy k vyhlazení zubatého obkresleného okraje. Klikněte na úchyt a rozsvítí se: šipky ho pak posunou o krok mřížky, se [[Shift]] o větší krok, takže křivku nastavíte přesně. Tlačítko {{ui:sketch.flipCurve}} přehodí vyklenutí zakřivené strany na druhou stranu přímky mezi jejími konci, když se vyklenuje špatným směrem. {{ui:sketch.splitHandles}} v liště rozdělí táhla jednoho zakřiveného bodu i více vybraných bodů nebo čar najednou v jednom kroku zpět bez změny tvaru; ostré rohy bez táhel a zamčené body zůstanou beze změny.

Bod ukazuje svůj druh tvarem: **kruh** je hladký bod, **čtverec** je bod, jehož úchyty se hýbou samostatně (rozdělené úchyty), **kosočtverec** je roh bez úchytů.

Hodnoty lze i zadat. Vybraný bod ukazuje na liště {{ui:sketch.selectionX}} a {{ui:sketch.selectionY}}: kde leží, v mm od počátku náčrtu, Y se počítá nahoru. Klikněte na úchyt a lišta místo toho ukáže {{ui:sketch.handleX}} a {{ui:sketch.handleY}}: kde úchyt leží vůči svému bodu. U hladkého bodu se protější úchyt otočí s ním. Dejte odpovídajícímu úchytu na druhé straně stejné Y a X s opačným znaménkem a křivka vyjde přesně zrcadlově; {{ui:sketch.mirror}} zrcadlí celou polovinu najednou.

Chceš-li dvě přímé čáry vyrovnat, vyber tu, která se má otočit, klikni v liště na {{ui:sketch.makeParallel}} nebo {{ui:sketch.makePerpendicular}} a pak na druhou čáru. Vybraná čára se otočí kolem jednoho svého konce, až bude s druhou rovnoběžná nebo na ni kolmá, v jakémkoli úhlu, a zachová si délku; druhá čára zůstane na místě. U přímé strany uzavřeného obrysu se otočí celý tvar kolem tohoto konce, takže si zachová podobu. Pokud se obě čáry stýkají v rohu, otočí se kolem tohoto rohu. Je to jednorázový krok: nic nezůstane propojené, takže s oběma čarami lze potom volně pohybovat.

![Spodní strana obrysu L je prohnutá a má úchyty u obou konců.](shot:sketch-curve)

## Zobrazení a zadávání úhlů

U bodu spojujícího **dvě úsečky** se vedle délek zobrazuje **úhel** s malým obloukem. Na uzavřeném obrysu jde o vnitřní úhel, proto může být v prohlubni větší než 180°. Kliknutím zadáte nový. Jedna úsečka se otočí kolem rohu se zachováním délky, druhá zůstane. Pohyblivá se kreslí čárkovaně; [[Tab]] je prohodí, [[Enter]] potvrdí a [[Esc]] zruší. Geometrie připojená na vzdáleném konci se posune spolu s ním.

Zamčený bod zůstává na místě a zadaná hodnota se tomu přizpůsobí: délka posune volný konec čáry a úhel otočí tu čáru, jejíž vzdálený konec je volný. Zamknout lze i jediný bod: vyberte ho a stiskněte [[Ctrl]]+[[L]]. Tak lze obrys zpřesnit roh po rohu: zamkněte roh, zadejte délku a úhel další čáry, zamkněte její konec a pokračujte.

Posun bodu mění úhel v něm i ve dvou sousedních rozích. Zobrazují se proto všechny tři a každý lze zadat. Můžete například nastavit levý spodní roh na 75,5°, i když vybíráte levý horní bod, který se tím posune. Fungují i výpočty, například „90-14.5“.

Úhel se nezobrazuje, když do rohu vstupuje křivka nebo více než dvě čáry. {{ui:sketch.showMeasurements}} jej skryje spolu s délkami.

## Zaoblení a zkosení rohů

Vyberte rohový bod a {{ui:sketch.filletCorner}} nebo {{ui:sketch.chamferCorner}}. Zadejte {{ui:sketch.filletRadius}} či {{ui:sketch.chamferDistance}} a potvrďte zaškrtnutím. Funguje pro rohy mezi dvěma úsečkami. Pole začíná naposledy použitou hodnotou, zvlášť pro zaoblení a zkosení, takže další roh dostane totéž kliknutím a klávesou [[Enter]].

Více rohů vyberte pomocí [[Shift]]+klik nebo rámečkem a zvolte {{ui:sketch.filletCorner}} či {{ui:sketch.chamferCorner}} v liště. Všechny dostanou stejnou hodnotu. Sdílejí-li dva vybrané rohy stranu, každý použije nejvýše 45 % její délky, aby například celý obdélník měl stejná zaoblení. Nevhodné body se vynechají a hlášení uvede jejich počet. Výběr celého tvaru rámečkem nebo kliknutím dovnitř zahrne body i čáry; vedle úprav rohů pak lišta nabízí {{ui:sketch.curveLine}} a {{ui:sketch.straightenLine}} pro všechny vybrané čáry.

![Levý horní roh zaoblený poloměrem 12 mm.](shot:sketch-fillet)

## Zrcadlení

Vyberte body a čáry (kliknutím, [[Shift]] a kliknutím nebo rámečkem kolem nich) a v liště klikněte na {{ui:sketch.mirror}}. Pak zvolte osu: {{ui:sketch.mirrorLeftRight}} zrcadlí podle svislé osy středem desky, {{ui:sketch.mirrorTopBottom}} podle vodorovné a {{ui:sketch.mirrorAcrossLine}} podle přímé čáry skici, na kterou poté kliknete. Kopie se objeví na druhé straně a originál zůstane; nic není propojené, takže každý můžete měnit zvlášť. Body na ose jsou společné, takže poloviční obrys s konci na ose se stane uzavřeným obrysem: nakreslete polovinu držáku, vyberte ji, zrcadlete a vytvořte těleso. Dobrou osou je pomocná čára. [[Esc]] zruší.

## Pomocné konstrukční čáry

Konstrukční čára pomáhá umísťovat body, ale netvoří těleso. Kreslí se čárkovaně a není částí obrysu, takže může přesahovat libovolně daleko.

- {{ui:sketch.construction}} v {{ui:sketch.group.draw}} přepne nové čáry, včetně číselně zadávaných, na konstrukční. Dalším stiskem se vrátíte k běžným.
- Existující čáru převedete přes {{ui:sketch.makeConstruction}}, zpět přes {{ui:sketch.makeSolid}}. Funguje to i pro více vybraných čar nebo celý vybraný tvar (přetažením rámečku nebo [[Ctrl]]+[[A]]): jedno kliknutí převede všechny vybrané čáry v jediném kroku zpět.
- {{ui:sketch.fromMiddle}} ve skupině {{ui:sketch.group.draw}} kreslí čáru od jejího středu: nejdřív klikněte na střed, pak na konec, a čára vede stejně daleko na druhou stranu. Střed se stane samostatným bodem. Dalším kliknutím na tlačítko budete kreslit obvyklé čáry.
- Nové body se přichytávají ke koncům a průsečíkům konstrukčních čar, označeným modrým kroužkem. Snadno tak umístíte roh do středu, známé vzdálenosti nebo průsečíku bez výpočtu.
- Konstrukční čára nerozdělí obrys v místě křížení. U rotačního profilu smí ležet i napravo od osy.

## Vytvoření tělesa

{{ui:sketch.finishSketch}} vytvoří těleso na pracovní rovině. Výšku, barvu a další parametry upravujete jako u jiného tvaru. Po změně velikosti se těleso znovu sestaví a spolu s ním se zvětší i náčrt. Přesná geometrie tak nadále podporuje úpravy hran a při opětovném otevření odpovídá náčrt tělesu.
Náčrt, ve kterém nic není, {{ui:sketch.finishSketch}} prostě zavře, stejně jako {{ui:sketch.cancel}}. Pokud jsi otevřel náčrt tělesa a vše v něm smazal, {{ui:sketch.finishSketch}} těleso odstraní; Zpět ho vrátí. Není-li obrys uzavřený, řekne to hlášení a otevřené konce jsou červeně zakroužkované, dokud náčrt nezměníš.

Každý uzavřený obrys musí být jednoznačný. Pokud se tři nebo více čar setkají tak, že to jasné není, třeba dva rohy obdélníku spojené ještě druhou cestou, {{ui:sketch.finishSketch}} nic nevytvoří: tyto body jsou zakroužkované červeně, dokud tam nesmažete nepotřebné čáry. Dva obrysy, které sdílejí jen jeden bod, nevadí. Čáry mimo uzavřený obrys, třeba přečnívající konec, k tělesu nepatří a zpráva řekne, kolik jich bylo. Strana bez délky, která vznikne přetažením bodu na sousední, se prostě vypustí.

Je-li pracovní rovina na boční ploše, kreslíte při pohledu na ni a horní směr náčrtu bude horním směrem hotového dílu. Jemný obrys ukazuje polohu původního tělesa. Prochází-li rovina tělesem, zobrazí se jeho řez; duté těleso tak vypadá jako prstenec a náčrt můžete srovnat se stěnami. Nový nebo přesouvaný bod poblíž rohu obrysu se k němu přichytí, což ukáže modrý kroužek. Do náčrtu tak převezmete polohu hran i mimo přesný povrch původního tělesa. Pro obkreslení existujících dílů zapněte {{ui:sketch.showPartEdges}}, tlačítko s vrstvami mezi ovládacími prvky pohledu vlevo. Všechny hrany těles se pak jemně promítnou do roviny náčrtu bez ohledu na jejich výšku, jako při pohledu skrz tělesa. Na svislé rovině položené na přední stěnu tak uvidíte nárys dílu. Volba se pamatuje v prohlížeči.
Tlačítko s vrstvami v liště pohledu má tři stavy: díly se všemi hranami, jen jejich bledé obrysy, nebo úplně skryté, když jen překážejí; ke skrytým dílům se nic nepřichytává. Bod, který kreslíš nebo táhneš blízko výšky nebo strany jiného bodu náčrtu, se s ním zarovná a ukáže to čárkovaná modrá čára; [[Alt]] drží bod jen na mřížce. Kliknutí do rámečku výběru, mimo jeho čáry, výběr zruší, takže nemusíš oddalovat, abys našel volné místo.

![Z obrysu vzniklo těleso se zaobleným rohem.](shot:sketch-result)

{{ui:inspector.editSketch}} vás kdykoliv vrátí k náčrtu. Totéž dělá dvojklik jako v Tinkercadu; zamčené těleso se neotevře. Dvojklik lze vypnout přes {{ui:workspace.doubleClickOpensSketch}}. Těleso se přitom vytvoří znovu, s novými hranami. Jeho zkosení a zaoblení se znovu vytvoří na hranách, které leží tam, kde ležely jejich, pokud má nové těleso tolik hran jako staré: posunutý bod, prodloužená strana. S rohem navíc nebo méně se vynechají a zpráva uvede počet; vydutí, odsazení a smazané plochy zaniknou vždy. Zpět vše vrátí. Těleso, které jste v 3D editoru otočili nebo posunuli, se otevře tam, kde stojí na desce, otočené tak, jak ho tam vidíte, a na mřížce desky; jen naklopené nebo zrcadlené těleso se otevře ve své vlastní poloze.

Náčrt s několika obrysy dává jedno těleso a obrysy, které se překrývají, v něm splynou. Chcete-li mít každý obrys zvlášť, vyberte těleso a klikněte na {{ui:inspector.separateParts}}: každý vnější obrys se stane samostatným tělesem s otvory, které v něm leží, a zachová si výšku, barvu a místo tělesa. Každá část má vlastní náčrt k úpravám, i s pomocnými čarami, takže můžete části zvedat nebo snižovat jednotlivě a potom je spojit nebo odečíst. Úpravy hran tomu brání: těleso se pak rozdělí jako síť.

**Jiný druh tělesa ze stejného náčrtu:** štítek nahoře v náčrtu říká, čím se stane: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} nebo {{ui:sketch.modeBadgeSweep}}. Klikni na něj a vyber jiný, i když upravuješ existující těleso: importované SVG, které přijde vysunuté, se po přepnutí na {{ui:sketch.modeBadgeRevolve}} stane vázou nebo knoflíkem. Obrys, který přesahuje přes osu, se posune doleva, až jeho pravý okraj leží na ose; [[Ctrl]]+[[Z]] posun vrátí. Po dokončení nastoupí nové těleso na místo starého, se stejným jménem a barvou a patou ve stejné výšce. Úpravy hran se ztratí, jako při každé změně náčrtu.

### Rotace profilu

Nakreslete polovinu průřezu **nalevo od zobrazené osy**. Vedle náčrtu uvidíte průběžný 3D náhled. Obrys musí být uzavřený, nebo můžete použít otevřenou čáru rozšířenou na pás, viz níže. Dokončíte jej přes {{ui:sketch.finishRevolve}}. Ostatní tělesa návrhu jsou zobrazena zepředu, ve stejném pohledu jako profil, s osou uprostřed: kreslete profil vedle nich nebo nad nimi. Těleso stojí tam, kde jste ho nakreslili, a vodorovná čára uprostřed skici je podlaha: profil nad ní dá těleso, které stojí výš, a jeho nejnižší bod je pata tělesa.

Rotační těleso má přesnou geometrii stejně jako vysunuté. Podporuje zaoblení, zkosení a dutiny pro nádoby či vázy. Starší verze vytvářely síť; otevřením {{ui:inspector.editSketch}} a opětovným dokončením získáte přesné těleso. Profil přesahující přes osu zůstává sítí, protože jej nelze přesně sestavit. Když rotační těleso ve 3D editoru zvětšíte nebo zmenšíte dokola nebo do výšky, převezme jeho náčrt novou velikost: profil se změní napříč osou a do výšky od své paty, takže těleso zůstane tak velké, jak jste ho udělali, i když náčrt znovu upravíte. Změna měřítka, kterou profil nemůže následovat, například oválná, nechá těleso tak, jak je, a hlášení to oznámí.

**Hladší kulaté plochy: {{ui:prop.revolveSmoothness}}.** Přesné rotační těleso se pro zobrazení, export a tisk dělí na malé rovné fazety a na velkém květináči mohou být na výtisku vidět. Vyberte těleso a v panelu vlastností nastavte {{ui:prop.revolveSmoothness}} na {{ui:prop.revolveSmoothnessFine}} nebo {{ui:prop.revolveSmoothnessExtraFine}}: kulaté plochy se dělí jemněji, za cenu více trojúhelníků a pomalejšího návrhu. Šroubovice nebo rotace ze sítě má k tomu {{ui:prop.sides}}.

**Jedno souvislé vlákno: {{ui:prop.pitch}}.** Rotace udělá z obrysu uzavřené prstence. Vyberte rotační těleso a v panelu vlastností mu nastavte {{ui:prop.pitch}} větší než 0, tedy o kolik stoupne za jednu otáčku, a obrys se navine do šroubovice: jedno souvislé vlákno jako filament na cívce nebo pružina. Z {{ui:prop.sweep}} se pak stane {{ui:prop.turns}}, až 200; záporné číslo navíjí doleva. Závity bližší, než je výška obrysu, splynou v jedno těleso, takže funguje i plné jádro s jemnou roztečí. Šroubovice se staví jako síť, zaoblení, zkosení ani dutina na ni nefungují; při mnoha závitech držte {{ui:prop.sides}} nízko. Rozteč 0 dělá opět prstence.

## Protažení podél dráhy

{{ui:sketch.sweep}} protáhne obrys podél dráhy: kabelový žlab, který zahýbá za roh, potrubí, kryt kolem řemene, prstenec kolem šestiúhelníku. Tlačítko je vedle {{ui:sketch.extrude}} a {{ui:sketch.revolve}} ve skupině {{ui:sketch.group.create}}.

Na stejný list kreslíte dvě věci:

- **Průřez** jako uzavřený obrys, jako obvykle. Nakreslete ho tak, jak byste ho viděli při pohledu podél dráhy od jejího začátku: napříč dráhou je levá a pravá strana náčrtu, nahoře je nahoře na hotovém tělese. Dutý průřez, žlab nebo trubka, je obrys s jiným uvnitř. Ve výchozím stavu je průřez vystředěný na dráze. Nabídka vedle odznaku režimu nahoře umožní místo toho položit na dráhu jeho levý nebo pravý okraj ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, při pohledu podél dráhy), takže lišta může sedět na jedné straně čáry nebo sledovat okraj dílu. Těleso stojí na rovině náčrtu nejnižším bodem průřezu.

- **Dráhu** jako {{ui:sketch.construction}}: zapněte ji a kreslete úsečky nebo křivky, jediný řetězec, otevřený nebo uzavřený (uzavřený řetězec dá prstenec). Dráha leží naplocho v rovině náčrtu.

Nakreslete průřez u toho konce dráhy, kde má začínat; dráha začíná od nejbližšího konce. Pak klikněte na {{ui:sketch.finishSweep}}. Roh z rovných kousků se stane pokosem, křivka zůstane hladká a průřez zůstává po celé délce svislý. Těleso je přesné jako vytažené: zaoblení, zkosení a export STEP fungují. Chybí-li uzavřený obrys nebo dráha, nebo je několik oddělených drah, layerling to řekne. Přes {{ui:inspector.editSketch}} se vrátíte do náčrtu a změníte průřez nebo dráhu. Dráhu můžete také importovat přímo ze souboru SVG pomocí {{ui:sketch.importSvgConstruction}} (otevřené čáry jsou povoleny) a průřez pomocí {{ui:sketch.importSvg}}, obojí ve velikosti ze souboru.

**Průřez, který mění velikost: {{ui:sketch.sweepEndSize}}.** Pole nahoře, vedle nabídky pro okraj na dráze, říká, jak velký je průřez na konci dráhy, v procentech velikosti na začátku. 30 se zužuje do tenka, pro roh, háček nebo větev; 150 se rozšiřuje, pro trychtýř nebo trysku; 100 si velikost zachová. Průřez se mění rovnoměrně podél dráhy a kolem svého středu, takže kulatá trubka zůstává vystředěná na své dráze; je-li na dráze jeho levý nebo pravý okraj, tento okraj tam zůstane. Stěna dutého průřezu se mění ve stejném poměru. Dráha musí být otevřená a skládá se buď jen z úseček, jejichž rohy se stanou pokosy, nebo z úseček a křivek, které na sebe navazují bez ostrého rohu. Podél oblouku se velikost řídí přesně délkou; podél jiné křivky může mezi konci mírně předbíhat nebo zaostávat a na konci je opět správná.

## Těleso z rozšířené čáry

Běžně se vyplňuje plocha uzavřeného obrysu. {{ui:sketch.stroke}} v {{ui:sketch.group.finish}} místo toho vytvoří samotnou čáru se zadanou šířkou. Zapněte {{ui:sketch.strokeOn}} a náhled se ihned změní.
Tlačítko obrys zapne hned při otevření okna, zatržítko je tedy už nastavené; zruš ho, chceš-li znovu stavět plochu.

- **Uzavřený obrys** vytvoří rám. {{ui:sketch.strokeAlign}} umístí stěnu {{ui:sketch.strokeAlign.center}}, {{ui:sketch.strokeAlign.inside}} nebo {{ui:sketch.strokeAlign.outside}}. Vnější rozšíření se hodí pro vůli: obrys otvoru, například rybiny, rozšíříte ven o 0,2 mm.
- **Otevřená čára** vytvoří pás souměrný kolem ní. {{ui:sketch.strokeCap}} určí zakončení {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}}, delší o polovinu šířky, nebo {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} určuje rohy obou typů: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} nebo {{ui:sketch.strokeJoin.bevel}}.

Původní čára zůstává upravitelná. Po otevření měníte čáru i rozšíření; vypnutím volby se opět vyplní plocha. Křivky se pro tuto operaci převádějí na krátké úsečky. Při rotaci vytvoří rozšířená čára tenkou stěnu: nakreslete stěnu vázy či nádoby jako **jednu otevřenou čáru nalevo od osy**, zapněte {{ui:sketch.stroke}} a nastavte šířku. Rotací vzniklého pásu se vytvoří stěna. Část pásu přesahující přes osu se ořízne.

## Výplň a silueta

Obrys nastavíte i bez otevření náčrtu: ve vlastnostech tělesa z náčrtu vyberte v {{ui:prop.sketchFill}} {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} nebo {{ui:prop.sketchFill.center}} a nastavte {{ui:prop.sketchLineWidth}} a {{ui:sketch.strokeJoin}}. Těleso se hned přestaví na místě, kde stojí. Volby odpovídají režimům výplně importu SVG v Tinkercadu: výchozí, vnější čára a vnitřní čára. {{ui:prop.sketchFill.grow}} zachová plnou plochu a rozšíří ji o šířku čáry do všech stran, s ostrými, oblými nebo zkosenými rohy: podkladová vrstva pod logem pro vícebarevný tisk, kterou by samotná vnější čára dala jen jako prstenec. {{ui:prop.sketchFill.shrink}} dělá opak: plocha zůstane plná a její okraj se posune o šířku čáry dovnitř ze všech stran, včetně otvorů (ty se zvětší). Použijte obojí na kopiích jednoho náčrtu pro lícování: otvor v nakreslené velikosti, díl, který jím prochází, {{ui:prop.sketchFill.shrink}} o 0,5 mm, nebo stěna uvnitř tvaru vyříznutého ze stejného obrysu. Šířka větší, než obrys dovolí, nenechá nic. V okně obrysu náčrtu jsou tytéž dvě volby v {{ui:sketch.strokeAlign}}. S čárou vně, uvnitř nebo na středu udělá {{ui:prop.sketchCuttingEdge}} stěnu nahoře ostrou: její vršek se sbíhá do této šířky se zkosením 45° z obou stran, jako u vykrajovátka. 0 nechá vršek plochý; hrana zůstane i při změně šířky čáry.

{{ui:prop.sketchSilhouette}} vynechá všechny vnitřní obrysy, tedy otvory i prvky uvnitř nich, a zachová jen vnější siluetu. S {{ui:prop.sketchFill.outside}} vytvoří vykrajovátko: importujte SVG dvakrát, jednou jako vyplněnou siluetu pro základnu a podruhé jako siluetu s vnější čárou 1 až 2 mm pro stěnu. Přepínač je i v okně {{ui:sketch.stroke}} v náčrtu.

Přestavění tělesa zruší předchozí zkosení a zaoblení hran stejně jako úprava samotného náčrtu. {{ui:inspector.taper}} a {{ui:inspector.twist}} zůstávají; zúžení se zvětší nebo zmenší spolu s obrysem.

## Šikmé stěny pro razítka

Vysunutý náčrt má svislé stěny. Razítko, raznice či lisovací nástroj někdy potřebuje sklon vnějších i vnitřních stěn se stejnou tloušťkou. Samostatný úkos vysunutí Layerling nemá, ale u jednoduchých obrysů lze použít {{ui:inspector.taper}}:

1. Nakreslete obrys s otvorem, vytvořte těleso a duplikujte je pomocí [[Ctrl]]+[[D]].
2. Na prvním zapněte {{ui:prop.sketchSilhouette}}, aby se otvor vyplnil, a přes {{ui:inspector.taper}} nastavte širší spodek než vršek.
3. U kopie otevřete náčrt a smažte vnější obrys. Zůstane jen obrys otvoru. Dokončete, přepněte na {{ui:inspector.hole}} a přes {{ui:inspector.taper}} nastavte užší spodek než vršek.
4. Vraťte výřez do původní polohy otvoru a slučte oba tvary.

Stěny nyní mají sklon zvenku i zevnitř. Zúžení škáluje celý obrys, proto je řešení přesné pro jednoduché tvary s vhodně zvolenými rozměry, ale u jemných detailů, například písmen, jen přibližné.

## Obrázek jako předloha

{{ui:sketch.addImage}} vloží fotografii či kresbu pod náčrt pro obkreslení. Nastavte rozměry, průhlednost a polohu. Poté ji zamkněte [[Ctrl]]+[[L]], abyste ji nechtěně neposouvali. Kliknutí i rámeček procházejí zamčeným obrázkem a vybírají body a čáry nad ním. Klik na zámek v jeho rohu ho odemkne; [[Alt]]+klik ho vybere bez odemknutí. Překážející pravý panel lze přesunout za záhlaví a dvojklikem znovu ukotvit.

{{ui:sketch.imageAlign}} upravuje nepřesně vyfotografovaný podklad:

- **{{ui:sketch.imageRotation}}:** otáčí kolem středu zahnutými šipkami u rohů nebo číselně; [[Shift]] přichytává po 15°. Uvnitř kruhu, který se při otáčení objeví, se přichytávají po 22,5°, venku po celých stupních.
- **{{ui:sketch.centreImageX}}** a **{{ui:sketch.centreImageY}}:** přesunou střed na X = 0 nebo Y = 0. U rotace je X = 0 osou, takže obrázek bude vůči ní souměrný.
- **{{ui:sketch.calibrateImage}}:** tlačítko je nahoře hned pod náhledem; označte dva body se známou vzdáleností, například konce pravítka nebo průměru, a zadejte skutečný rozměr. Obrázek se rovnoměrně přepočte, první bod zůstane na místě.
- **{{ui:sketch.cropImage}}:** úchyty místo změny velikosti ořezávají. Odříznutá část zůstává uložená a vrátí se přes {{ui:sketch.uncropImage}} nebo vytažením úchytu zpět ven.

Tyto volby mění pouze podklad, nikoli náčrt.

**{{ui:sketch.traceImage}}** v nastavení obrázku za tebe rozmístí body: obkreslí obrys tvaru na obrázku – siluetu, logo, slovo – a ukáže ho červeně přes obrázek, hranaté body pro rohy, kulaté pro hladké body. {{ui:sketch.traceDark}} nebo {{ui:sketch.traceLight}} volí, která část obrázku je tvar, {{ui:sketch.traceThreshold}}, kde tmavá přechází ve světlou, {{ui:sketch.tracePoints}}, kolik bodů dostanou obrysy dohromady (méně dává hladší křivky, více věrněji sleduje obrázek), {{ui:sketch.traceCorners}}, od jakého zlomu je bod rohem, {{ui:sketch.traceSpeck}}, do jaké velikosti se skvrny vynechají, a {{ui:sketch.traceHoles}} zachová střed písmene A nebo O. {{ui:sketch.traceApply}} vloží obrysy do skici přesně tam, kde leží obrázek, v jeho velikosti, otočení a ořezu, a vybere je: jsou to běžné body k posouvání, ohýbání nebo mazání a [[Ctrl]]+[[Z]] je vrátí jedním krokem. Nejlépe to funguje při jasném kontrastu; fotku s neklidným pozadím nejdřív vyřízni. Co odpadne – kolem obrysů, v otvorech, co je odříznuté –, zakryje náhled barvou podložky, takže z obrázku je vidět jen to, co zůstane. Obrysy, které leží tak blízko, že by se hrubé křivky zkřížily, dostanou samy víc bodů; karta to oznámí. Pro okraj vně nebo uvnitř obrysu dejte tělesu náčrtu obrys vně nebo uvnitř jeho čar, nebo hotové těleso odsaďte.

Pro fotku – třeba hračky na bílém stole – zvol v {{ui:sketch.tracePart}} **{{ui:sketch.traceObject}}**: pozadí je barva na okraji obrázku a vše, co se od ní odlišuje, se stane jediným obrysem, ať má jakékoli barvy; {{ui:sketch.traceThreshold}} pak určuje, jak zřetelně. Barevný obrázek na jednolitém pozadí tak začíná. {{ui:sketch.tracePickAreas}} obkreslí víc: klikni v obrázku na plochu, třeba okno, a plocha stejné barvy kolem místa se obkreslí ({{ui:sketch.traceAreaTolerance}} určuje, jak stejné). Otvory a vybrané plochy jsou v {{ui:sketch.traceList}}; když na jednu ukážeš, zvýrazní se v náhledu, ✕ ji odebere a s vypnutým {{ui:sketch.traceCut}} se místo otvoru nakreslí jako pomocná čára. Plocha, která sahá k okraji obrázku, je pozadí a nebere se. Co neoddělí žádný práh ani barva – stín tmavý jako kola nad ním –, odstraní {{ui:sketch.traceTrim}}: klikni kolem něj rohy (klik na první roh, dvojklik nebo [[Enter]] ho uzavře) a obrys povede podél řezu; v seznamu je jako „Řez 1“.

Strom vedle domu, postava před neklidným pozadím – kde žádná barva neoddělí tvar od zbytku, chytí ho **{{ui:sketch.traceLasso}}**: klikej zhruba podél jeho hrany a mezi dvěma kliky čára sama sleduje hranu, i v obloucích; už při pohybu ukazuje náhled, kudy povede. Klik na první bod, dvojklik nebo [[Enter]] ji uzavře, [[Esc]] ji zahodí. V seznamu je jako „Laso 1“ s volbou {{ui:sketch.traceRegionAdd}} (plocha se přidá k tvaru) nebo {{ui:sketch.traceTrim}} (odebere se); stejnou volbu má každý řez. V {{ui:sketch.tracePart}} udělá **{{ui:sketch.traceLassoOnly}}** tvar jen z toho, co takto chytíš – nic jiného z obrázku.

![Nakreslený dům obkreslený jako objekt, práh snížený kvůli světlé zdi: magnetické laso odřízlo strom a osm okenních tabulek je vybráno jako otvory.](shot:trace-house)

![Dům jako těleso: bez stromu, okna proříznutá skrz.](shot:trace-house-body)

## Klávesy v náčrtu

| Klávesa | Význam |
| --- | --- |
| [[Esc]] | odložení nástroje pro poznámky; jinak odložení nástroje (zpět na {{ui:sketch.select}}), pak zrušení výběru |
| [[Delete]] | odstranění vybraného prvku |
| [[Ctrl]]+[[C]] | kopírování |
| [[Ctrl]]+[[X]] | vyjmutí |
| [[Ctrl]]+[[V]] | vložení |
| [[Ctrl]]+[[D]] | duplikování |
| [[Ctrl]]+[[Z]] | zpět |
| [[Ctrl]]+[[A]] | výběr všech bodů a čar |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | kreslení po 15°, při přesunu omezení na jednu osu |
| [[Alt]] | při kladení nebo tažení bodu: jen na mřížku, bez přichycení k rohům a středům |
| číslice, [[<]], [[Tab]], [[Enter]] | zadání a potvrzení délky a úhlu další úsečky |
| [[R]] | otočení uzavřeného náčrtu o 45° |
| [[Ctrl]]+[[L]] | zamknutí nebo odemknutí podkladu |
| [[N]] | vložení poznámky: další kliknutí ji umístí do náčrtu |
| [[Shift]]+[[N]] | zobrazení nebo skrytí poznámek |

> **Tip:** Používejte jen nezbytné body. Několik dobře umístěných bodů vytvoří hladší tvar než spletitý obrys s mnoha body.
