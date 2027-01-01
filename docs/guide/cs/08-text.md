---
title: Text a nápisy po oblouku
summary: Vystouplé a zahloubené nápisy ve vestavěném či vlastním písmu, případně po vlastní křivce nebo po kružnici, třeba na minci, víčku nebo prstenci.
---

## Vložení textu

V knihovně vyberte {{ui:shape.text}} a položte jej na plochu. Do pole {{ui:prop.text}} vpravo zadejte nápis. Níže jsou nastavení:

- **{{ui:prop.font}}:** osm vestavěných písem: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (písmena z přímých tahů) a Japanese (Zen Maru Gothic). Nový text začíná písmem Sans. Všechna obsahují akcentované znaky jako ä, ö, ü, é a znak €, a také kanu, běžné kandži i mnohé vzácné ve jménech jako 澤, 槇 a 檜: japonské jméno funguje v každém písmu i na jmenovce. Japonské znaky se stáhnou při prvním textu, který je potřebuje (vzácné kandži ve druhém souboru, jen když je text obsahuje), takže takový text na chvíli ukáže otazníky; potom zůstanou v počítači a japonština funguje i offline. Funguje i čínština: zjednodušené i tradiční znaky jako 说明书 a 說明書 pocházejí z písma Resource Han Rounded, z dalších souborů, které se načítají stejně, jen ty, které text potřebuje. Další můžete přidat, viz [Vlastní písma](#vlastni-pisma). Má-li každý nový text začínat jiným písmem, i vlastním, vyberte ho u některého textu a klikněte na {{ui:inspector.saveDefaults}}.
Pokud vybranému písmu některý znak chybí a vykreslí se místo něj otazník, upozornění pod {{ui:prop.font}} chybějící znaky vypíše.
- **{{ui:nameTag.letterSize}}:** velikost písmen na podložce, v osách X a Y, při pohledu shora; měří se od spodního po horní okraj velkého písmene. Je uvedena i u vybraného textu: kliknutím na ni tam zadáte jinou. Posuvník sahá do 60 mm; větší písmena až do 400 mm lze zadat přímo.
- **{{ui:prop.height}}:** tloušťka písmen, v ose Z: o tolik vystupují z povrchu.
- **{{ui:prop.bevel}}:** změkčí hrany písmen. Počet kroků určuje {{ui:prop.segments}}.
- **{{ui:nameTag.letterEdge}}:** zaoblí nebo zkosí horní hranu písmen, jako u jmenovky: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} nebo {{ui:nameTag.edge.chamfer}}, s hodnotou {{ui:nameTag.letterEdgeSize}} (nejdřív 0,4 mm, nejvýš tak vysoká jako text, až do 5 mm). Jde dál než {{ui:prop.bevel}}, ale jen tak daleko, jak jsou tahy široké: kde je tah tenčí než dvojnásobek velikosti, hrana skončí užší horní plochou. Spodek zůstává rovný, takže jednotlivá písmena lze pak nalepit. V souboru STEP se taková hrana skládá z malých rovinných plošek. Dokud je hrana zvolená, nahrazuje {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** objeví se, jakmile je zvolená hrana: {{ui:prop.textEdgeSide.top}} (výchozí, spodek rovný jako výše), {{ui:prop.textEdgeSide.bottom}} nebo {{ui:prop.textEdgeSide.both}}. Dole je pro text, který použijete jako otvor a vyříznete jím zapuštěná písmena z jiného tělesa: {{ui:nameTag.edge.chamfer}} velké jako hloubka řezu dá každému písmenu drážku do V, která se tiskne bez přemostění i na boční stěně. Kde je tah tenčí než dvojnásobek velikosti, jeho řez prostě zůstane mělčí, jako u V-frézy; u plného textu stojícího na podložce by takový tah začínal ve vzduchu a pole na to upozorní. U volby {{ui:prop.textEdgeSide.both}} je každá hrana nejvýš poloviční výšky textu (stále nejvýš 5 mm). Zaoblení dole převisá u podložky, {{ui:nameTag.edge.chamfer}} se tam tiskne čistěji. Vrstvy jmenovky si hranu nechávají nahoře.
- **Délka:** Text pojme až 250 znaků. Písmena si zachovají velikost a řádek bude tak dlouhý, jak je potřeba; kratší ho uděláte menšími písmeny. {{ui:nameTag.letterEdge}} funguje u textu do 40 znaků, protože u delšího by se počítala minuty.
- **Rozměry:** délku a šířku nápisu upravíte úchyty nebo číselně stejně jako u jiných tvarů.
- **{{ui:prop.textSpacing}}:** Mezera mezi písmeny navíc oproti mezeře samotného písma, v procentech velikosti písmen: 0 ji nechá, jak ji písmo má, nad 0 stojí písmena dál od sebe, pod 0 (až do -50) těsněji, což vlastní písmo často potřebuje. Písmena si zachovají velikost a rámeček se přizpůsobí řádku, u rovného i zakřiveného textu. Mezera se neuplatňuje u arabštiny a hebrejštiny, jejichž písmena se spojují.
- **{{ui:prop.textStretch}}:** Zpočátku vypnuto: písmena si drží proporce a stojí uprostřed rámečku, takže rámeček natažený víc do šířky nebo do hloubky, než slovo potřebuje, zůstane větší než písmena. Po zapnutí se písmena natáhnou v obou směrech na celý rámeček: velké písmeno lze udělat nižší nebo užší jako v Tinkercadu. Platí pro rovný text; zakřivený text má vlastní velikost písmen.
- **{{ui:prop.textKerning}}:** Přisune k sobě dvojice písmen, mezi nimiž zůstává příliš mnoho místa, třeba AY, AV, LT nebo To, podle tvarů samotných písmen, v každém písmu, i ve vlastním. Nové texty ho mají zapnuté; texty vytvořené dřív ho mají vypnuté, aby se v uloženém projektu nic neposunulo. Písmena si ponechají velikost a rámeček se přizpůsobí. Funguje u rovného i zakřiveného textu, ne u svislého textu, arabštiny, hebrejštiny, japonštiny, čínštiny ani korejštiny.
- **{{ui:prop.textVertical}}:** Skládá písmena shora dolů pod sebe, každé uprostřed jedné svislé čáry, třeba pro cedulku na zárubni nebo jméno podél pera. Rámeček se postaví na výšku a písmena si zachovají velikost; {{ui:prop.textSpacing}} určuje mezeru mezi nimi. U textu v oblouku tvoří písmena sloupec podél levé strany kružnice a zůstávají vzpřímená; {{ui:prop.textInwardColumn}} ho přesune na pravou stranu.

![Nastavení textu: samotný text, písmo, velikost a výška písmen, níže další pole.](shot:text-settings)

Text začíná jako jediné těleso. Pro samostatnou práci s písmeny použijte {{ui:inspector.separateParts}}. Každé písmeno pak bude vlastním tvarem.

**Jednotlivá písmena na jedné lince:** {{ui:nameTag.letterSize}} je výška velkého písmene, kdežto rozměry na pracovní ploše patří rámu kolem písmen. Při stejné velikosti písmen má proto „a“ nižší rám než „b“ nebo „g“. Mají-li k sobě ladit písmena, která jsou samostatnými texty, vyberte je všechna a v panelu vpravo nastavte {{ui:nameTag.letterSize}}, místo abyste jejich rámům dali stejný rozměr. {{ui:inspector.alignBaseline}} ve stejném panelu pak postaví vybrané texty na jednu linku písma a ocásek „g“ visí pod ní. Zamčený text zůstane na místě, jinak ten, který byl vybrán první. Berte vždy jen jednu řadu.

**Více řádků:** Text má jeden řádek. Pro ceduli nebo tabulku s více řádky otevřete pod nastavením kartu {{ui:textBlock.title}}: zadejte řádky do {{ui:textBlock.lines}}, zvolte {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} nebo {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} a {{ui:textBlock.step}} - při 80 % je každý řádek o pětinu menší než ten nad ním. Tlačítko udělá z každého řádku samostatný text pod tím nad ním, s písmem, výškou a výplní tohoto textu; první zaujme místo tohoto textu. Potom může každý řádek dostat vlastní velikost, písmo nebo barvu. Rychleji: [[Alt]]+[[Enter]] v poli {{ui:prop.text}} otevře kartu s novým řádkem v místě kurzoru. Jediný řádek v kartě změní samotný text tlačítkem {{ui:textBlock.changeText}}.

Hrany přímého i obloukového textu lze zkosit a zaoblit, viz [Úpravy hran a vytváření dutin](chapter:edges-and-hollowing). Kvůli úzkým tahům používejte malé hodnoty, například 0,2 až 0,5 mm.

## Vlastní písma

Seznam pod {{ui:prop.font}} vykresluje každé písmo jeho vlastními znaky se slovy vašeho textu, takže ještě před volbou vidíte, jak bude vypadat. V okně níže zobrazují všechna písma svá jména vlastním písmem. V seznamu fungují šipky a [[Enter]] a písmeno skočí na další písmo, které jím začíná.

K osmi vestavěným písmům můžete přidat soubor z počítače, v Chrome a Edge i přímo nainstalované písmo. Dole v {{ui:prop.font}} zvolte {{ui:font.manage}}. Otevře se {{ui:font.title}}.

- **{{ui:font.addFile}}** načte TrueType `.ttf`, OpenType `.otf` nebo WOFF `.woff`. Soubor můžete do okna také přetáhnout.
- **Ve Windows** jsou systémová písma v `C:\Windows\Fonts`, kterou výběrové okno prohlížeče skrývá. Otevřete ji v Průzkumníku a písmo přetáhněte do {{ui:font.title}}. Uživatelská písma jsou v `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, dostupné i z dialogu. Na Macu jsou v `/Library/Fonts` a `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** vypíše nainstalovaná písma. Poprvé se prohlížeč zeptá na přístup. Písmo vyhledejte a zvolte kliknutím.

Vybraný text dostane nové písmo ihned. Jinak se objeví v {{ui:prop.font}} ve skupině {{ui:font.customGroup}}. Tlačítko {{ui:font.use}} je použije na vybrané texty. Fungují stejně jako vestavěná: text po oblouku, úpravy hran i STEP. Znaky, které písmo nemá, se doplní ze Sans.

### Arabština a hebrejština

Arabština, perština, urdština a hebrejština se píší zprava doleva. První písmeno stojí vpravo. Ve smíšeném textu, například „Name عربي“, se obrací jen příslušné slovo, číslice se zachovávají. Arabská písmena se podle pravidel spojují se sousedy a lám-alif tvoří ligaturu. Je potřeba písmo obsahující dané znaky; vestavěná je nemají. Přidejte například Arial, Tahoma nebo Segoe UI z Windows či volné Noto Naskh Arabic, Noto Sans Arabic nebo Amiri. Vokalizační znaménka se umísťují k odpovídajícím písmenům. Oblouk, obrysy, siluety, vrstvy i jmenovky fungují stejně jako u ostatních textů.

### Podpora v prohlížečích

| Prohlížeč | Soubor písma | Nainstalované písmo |
| --- | --- | --- |
| Chrome a Edge na počítači včetně nainstalovaného layerlingu | ano | ano, po udělení přístupu |
| Firefox | ano | ne |
| Safari na Macu | ano | ne |
| Tablet a telefon | ano, ze souborů zařízení | ne |

Web nemůže libovolně číst nainstalovaná písma. Odpovídající oprávnění mají jen Chrome a Edge na bezpečné stránce přes `https`, jako na layerling.com. Při provozu přes `http`, například na vlastním serveru nebo domácím Dockeru, {{ui:font.fromSystem}} chybí. Písmo pak přetáhněte z Průzkumníku. V ostatních prohlížečích vyberte jeho soubor ze složky písem. Pokud jste přístup v Chrome či Edge odmítli, můžete jej znovu povolit v nastavení webu u adresního řádku.

layerling neumí WOFF2, kolekce `.ttc` ani barevná emoji písma. Pro WOFF2 bývá dostupná varianta TTF nebo OTF. Z velmi velkých písem načítá 8000 znaků, nejdřív ty běžné v jazyce, pro který je písmo určené: z písma pro zjednodušenou čínštinu znaky GB2312, z písma pro tradiční znaky Big5, z japonského kandži. Písmo pro oba druhy čínštiny se řídí jazykem prohlížeče. Proměnné písmo používá výchozí řez, obvykle běžnou tloušťku.

Některá písma, zejména psací a proměnná, skládají znaky z překrývajících se tahů. Při načtení je layerling sjednotí do čistého obrysu, aby bylo těleso tisknutelné. Obrys se pak skládá z krátkých úseček místo křivek, což není běžně vidět.

### Uložení písem

Vlastní písmo zůstává **v tomto prohlížeči na tomto počítači**. Jinde je musíte přidat znovu. Vymazání dat webu odstraní i písma. Koš v {{ui:font.title}} odstraní písmo z prohlížeče; existující projekty tím nepřijdou o uložené tvary písmen.

### Předávání projektů s vlastními písmy

Projekt **neukládá soubor písma**, jen obrysy písmen od A do Z a od a do z, podle nichž se měří velikost a rozestupy písma, a ostatních použitých znaků včetně těch v historii. Pro „Čaj 2“ se přenesou latinská písmena, Č a 2. Platí to pro úložiště prohlížeče, server, `.lyl` i {{ui:myShapes.title}}.

Takže:

- **Projekt se všude zobrazí správně**, i bez nainstalovaného písma. Texty lze přesouvat, otáčet, měnit velikost i zaoblovat.
- **Nové znaky potřebují písmo.** Pokud někdo zadá znak, jehož obrys projekt neobsahuje, použije se Sans. V {{ui:prop.font}} je písmo označené {{ui:font.fromDesign}}. Přidání původního souboru obnoví všechny znaky.
- **Exporty přenášejí geometrii.** STL, 3MF, OBJ, STEP a SVG obsahují tělesa či obrysy, nikoli písmo.
- **Starší verze layerlingu** vlastní písma neznají a takový text zobrazují v Multilanguage.

**Licence:** Písmo je autorské dílo a jeho licence určuje povolené použití. Vložené obrysy jednotlivých znaků se přenášejí podobně jako v PDF a většina licencí to umožňuje. Návrh vždy nese A až Z a a až z, kdežto PDF obvykle jen použité znaky. Některá komerční písma ale zakazují i sdílení jednotlivých znaků. Před zveřejněním projektu licenci ověřte. Volná písma, například z Google Fonts převážně pod SIL Open Font License, takové předávání běžně umožňují. Samotný výtisk či STL už obsahuje pouze geometrii, nikoli soubor písma.

## Vystouplý nebo zahloubený nápis

- **Vystouplý:** položte text na povrch a slučte s tělesem. Vznikne reliéf.
- **Zahloubený:** změňte text na {{ui:inspector.hole}}, mírně jej zasuňte do povrchu a slučte s tělesem. Písmena se vyryjí do materiálu.

Pro nápis na boční stěně nejprve položte pracovní rovinu na tuto plochu, viz [Pohled a pracovní rovina](chapter:view-and-workplane).

## Šablony: můstky pro střed písmen

Když se text prořízne deskou, písmena jako O, A a B ztratí střed: leží volně v písmenu a vypadne. {{ui:stencilBridges.title}} ho přidrží k desce malými můstky, jako u šablony.

![Šablona: malé můstky drží středy písmen B, O a A.](shot:stencil)

1. Přepněte text na {{ui:inspector.hole}}, nechte ho projít deskou a vyberte obojí, sloučené nebo ne.
2. Klikněte na {{ui:stencilBridges.title}} ve skupině {{ui:editor.section.splitShape}} na pásu, klikněte pravým tlačítkem na výběr nebo to najděte přes [[Ctrl]]+[[K]]. Můstky se oranžově ukážou tam, kam přijdou.
3. Nastavte {{ui:stencilBridges.width}} a {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} začíná na tloušťce desky; nižší můstky leží zarovnané se spodkem, uprostřed nebo zarovnané s vrchem desky, podle {{ui:stencilBridges.position}}. U šablony na sprej nechají můstky nahoře pod sebou místo pro barvu.
4. {{ui:stencilBridges.apply}} sloučí můstky s deskou.

Každý můstek je obyčejný kvádr: otevřete skupinu, chcete-li některý posunout, smazat nebo přidat vlastní. Když později změníte text, vyberte skupinu a klikněte znovu na {{ui:stencilBridges.title}}; nové můstky nahradí staré. Text, který je jen vyrytý a neprochází skrz, můstky nedostane, protože tam nic nevypadne. Pro laser nebo plotr přidá stejné můstky export DXF a SVG, viz [Soubory, ukládání a sdílení](chapter:files-and-saving).

## Obrys, silueta a rozšíření

Text nemusí tvořit plná písmena. {{ui:prop.textFill}} nabízí stejné možnosti jako Tinkercad:

- **{{ui:prop.textFill.filled}}:** běžná plná písmena.
- **{{ui:prop.textFill.outline}}:** čára podél obrysu, z poloviny uvnitř a z poloviny vně.
- **{{ui:prop.textFill.outer}}:** čára vně původního obrysu.
- **{{ui:prop.textFill.inner}}:** čára uvnitř obrysu.
- **{{ui:prop.sketchFill.grow}}:** plná písmena rozšířená o šířku čáry do všech stran. Dotýkající se písmena se spojí.
- **{{ui:prop.sketchFill.shrink}}:** plná písmena zúžená o šířku čáry ze všech stran, například jako vůle pro vložku.

U všech voleb kromě {{ui:prop.textFill.filled}} se hned pod seznamem zobrazí {{ui:prop.sketchLineWidth}}, tedy tloušťka čáry nebo to, o kolik se písmena rozšíří či zúží, a {{ui:sketch.strokeJoin}}, tedy napojení rohů {{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} nebo {{ui:sketch.strokeJoin.miter}}. Pod nimi {{ui:prop.sketchSilhouette}} vyplní otvory v O, A či e.

Vnější nebo souměrná čára a {{ui:prop.sketchFill.grow}} zvětší ohraničení textu, ale zachovají velikost původních písmen. Pokud při {{ui:prop.sketchFill.shrink}} z písmen nic nezůstane, zobrazí se pod {{ui:prop.textFill}} upozornění; prázdný text nic nevyřezává a vynechá se z exportu. {{ui:prop.bevel}} a {{ui:prop.segments}} se používají pouze u plných písmen.

## Vrstvy a jmenovky

Vícebarevná jmenovka má nahoře písmena, pod nimi rozšířený text druhé barvy a dole souvislou podložku třetí barvy. layerling ji vytvoří jedním příkazem:

- **Nová jmenovka:** vložte {{ui:shape.nameTag}} z knihovny. Výchozí je „Name“ bílými písmeny na červeném okraji a tmavé podložce.
- **Z existujícího textu:** vyberte jej a zvolte {{ui:nameTag.makeLayers}} nahoře v nastavení.

Karta {{ui:nameTag.title}} obsahuje:

- **{{ui:prop.text}}** a **{{ui:prop.font}}**, včetně vlastních písem. Jmenovka mění velikost podle nápisu.
- **{{ui:nameTag.letterSize}}:** výšku velkých písmen v mm. Všechny vrstvy se přizpůsobují a zůstávají zarovnané. Posuvník sahá do 60 mm; větší písmena až do 400 mm lze zadat přímo.
- **{{ui:iconTag.iconWidth}}:** šířka hotového štítku v nejširším místě bez poutka na klíče, v mm. Písmena se podle toho zvětší nebo zmenší; přídavná šířka vrstvy písmena nemění. U zakřiveného, roztaženého a svisle sázeného textu toto pole není. Řádek níže na kartě ukazuje {{ui:iconTag.finishedSize}} i s poutkem.
- **{{ui:nameTag.logo}}:** firemní nebo klubové logo vedle písmen, například pro jmenovku. Klikněte na {{ui:nameTag.logoAdd}} a vyberte soubor SVG, PNG nebo JPG; obrázek se obkreslí jako u cedulky se symbolem. {{ui:nameTag.logoPlace}} ho umístí {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} nebo {{ui:nameTag.logoPlace.top}} písmen, {{ui:nameTag.logoSize}} nastaví jeho delší stranu v mm. Logo se tiskne jednou barvou, má pod písmeny vlastní řádek v {{ui:nameTag.layers}} a je stejně vysoké jako písmena; vrstvy pod nimi obcházejí písmena i logo společně a hotová šířka logo započítává. Jen rovný text, ne stojatý ani zakřivený.
- **{{ui:prop.textVertical}}:** postaví jmenovku na výšku, písmena pod sebou, i se všemi vrstvami.
- **{{ui:nameTag.twoLines}}:** rozdělí jméno u první mezery a řadí slova pod sebe, každý řádek vystředěný. Písmena si zachovají velikost; jméno z jednoho slova zůstane na jednom řádku. Ne pro stojící nebo zakřivený text.
- **{{ui:nameTag.plate}}:** změní každou vrstvu pod písmeny v obdélník kolem celého textu a loga místo sledování obrysu písmen. Přidaná šířka vrstvy určuje okraj a zaoblí rohy. Jen rovný text.
- **{{ui:nameTag.cable}}:** kanál na spodní straně, aby se štítek dal nasadit na kabel (USB, síťový) a držel na něm jako popisek kabelu (Discussion #2887). {{ui:nameTag.cableDiameter}} je průměr kabelu změřený posuvným měřítkem; přidá se vůle tiskárny. {{ui:nameTag.cableGrip}} udává, o kolik je otvor na spodu užší než kabel: víc drží pevněji, ale hůř se nasazuje. Kanál vede po celé délce pod středem písmen, nahoře s hrotem 45°, takže se štítek tiskne písmeny nahoru bez podpěr; spodní vrstva bude tak silná, jak kanál potřebuje, a řádek pod průměrem říká tloušťku a šířku otvoru. Jen pro rovný text a ne spolu s textem na zadní straně.
- **{{ui:nameTag.layers}}:** řádky vrstev shora dolů. Každý má barvu, rozšíření oproti písmenům, výšku a {{ui:nameTag.noHoles}} pro vyplnění otvorů v O a A. {{ui:nameTag.corners}} určuje rohy rozšířených vrstev: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} nebo {{ui:nameTag.corner.miter}}. Horní řádek představuje písmena. **+** přidá spodní vrstvu a **–** ji odebere. Jmenovka má dvě až šest vrstev. Barevný čtverec otevře pod řádkem základní barvy; {{ui:inspector.custom}} je tam vlastní výběr barev prohlížeče.
- **{{ui:nameTag.keyring}}:** přidá ke spodní vrstvě rovné ouško s oblým koncem a otvorem na kroužek; ouško roste s otvorem. Výchozí otvor 3 mm má ouško široké 6,5 mm s přesahem 6,75 mm; okraj otvoru je 2 mm od okraje spodní vrstvy. Nastavte {{ui:nameTag.keyringDiameter}} a {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} nebo {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} sejme otvor ze jmenovky a postaví vedle ní samostatné {{ui:nameTag.keyringTab}} v barvě a výšce spodní vrstvy: běžný tvar, který posunete a otočíte jeho úchyty tam, kde ho jmenovka potřebuje. Jakmile je na místě, {{ui:nameTag.keyringTabFix}} v jeho vlastnostech z něj udělá součást nejbližší jmenovky přesně tam, kde stojí: otvor prochází každou vrstvou, na kterou dosáhne, ouško se spojí se spodní vrstvou a obojí zůstane u toho rohu písmen, když se změní slova nebo velikost. {{ui:nameTag.side.free}} vytáhne ouško znovu tam, kde bylo, abyste ho mohli zase posunout. Otvor prochází všemi zasaženými vrstvami a ouško se přizpůsobuje textu, velikosti i písmu. {{ui:nameTag.keyringAlong}} posouvá ouško podél jeho strany nahoru nebo dolů (nahoře doleva nebo doprava), až tam, kde by stranu opustilo; 0 je střed. Hodí se, když střed strany narazí na mezeru, třeba vedle písmene J: posuňte ouško tam, kde písmeno sahá ven. {{ui:nameTag.keyring2}} přidá druhé ouško s otvorem na jiné straně pro zavěšení jmenovky za oba konce; začíná na opačné straně a má vlastní {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} a {{ui:nameTag.keyringAlong}}. Obě ouška mohou být i na jedné straně, třeba nahoře: pro druhý otvor zvolte stejnou {{ui:nameTag.keyringSide}}, první ouško se posune na začátek strany a druhé na její konec, takže jmenovka visí rovně; posuvníky {{ui:nameTag.keyringAlong}} se pak zastaví tam, kde by se ouška dotkla.
- **{{ui:nameTag.letterEdge}}:** upraví horní hranu písmen: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} nebo {{ui:nameTag.edge.chamfer}}. {{ui:nameTag.letterEdgeSize}} začíná na 0,4 mm a nepřekročí výšku vrstvy ani 5 mm. Funguje pro libovolné písmo u textu do 40 znaků. Úprava je součástí sítě písmen. Obecný nástroj hran by takový jemný text zpracovával jako náročnou síť, proto použijte tuto volbu. V souboru STEP se hrana skládá z malých rovinných plošek.
- **{{ui:nameTag.flush}}:** zapustí písmena a okraj do spodní vrstvy, takže všechny barvy končí v jedné rovné ploše; štítek tiskněte touto stranou dolů na podložku. Spodní vrstva je nosná: její výška je tloušťka celého štítku. {{ui:nameTag.flushDepth}} určuje, jak hluboko sahají vrstvy nad ní, všechny společně, na začátku 0,8 mm, pro většinu PLA dost; průsvitnější filament (PETG, některé bílé) potřebuje víc, proto vytiskněte zkoušku. Dokud je volba zapnutá, jsou výšky horních vrstev zašedlé.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** přepínač nahoře na kartě. {{ui:tagBack.back}} umístí text na spodní stranu, například telefonní číslo nebo e-mail pro ztracené klíče: Enter začne nový řádek, řádky se vycentrují a vzhled určují {{ui:tagBack.size}}, {{ui:tagBack.depth}} a {{ui:tagBack.fill}}. Písmena jsou zapuštěná do spodní vrstvy a zrcadlená, takže se po otočení štítku do strany čtou správně; po volbě {{ui:tagBack.back}} se štítek na svém místě zobrazí otočený, podložka i pohled zůstanou, jak jsou. S volbou {{ui:tagBack.fill}} je samostatný díl v této barvě vyplní do roviny; v 3MF je to vlastní díl s vlastní barvou. Jediný řádek zůstává přesně uprostřed; dva nebo více řádků, které se tam nevejdou, se posunou nahoru nebo dolů. Pokud to nestačí, písmena se zmenší až na 2,5 mm a karta uvede výšku; {{ui:tagBack.size}} je pak největší hodnota. Jen to, co se nevejde ani při 2,5 mm, se ořízne 1 mm od okraje a karta to oznámí. Volbou {{ui:tagBack.font}} může mít zadní strana vlastní písmo; u jmenovky přebírá písmo štítku, dokud nevyberete jiné ({{ui:tagBack.fontSame}} je první volba). Jednoduché písmo vzadu pomůže, když psací písmo udělá e-mailovou adresu příliš širokou. Zakřivený text zadní stranu nemá.

![Jmenovka se jménem na dvou řádcích na obdélníkové desce a vedle ní nastavení karty Jmenovka.](shot:name-tag-plate)

![Jmenovka zezadu: strana Zadní strana na kartě s telefonním číslem a e-mailovou adresou, text je zapuštěný do spodní strany.](shot:name-tag-back)

![Jmenovka obrácená spodní stranou nahoru: kanál pro kabel vede po celé délce spodní strany; přepínač Kabelový kanál a průměr kabelu jsou na kartě vpravo.](shot:name-tag-cable)

Změny se projeví ihned. Jmenovka je seskupení: pohybuje se společně, ale vrstvy zůstávají samostatnými barevnými tělesy pro vícebarevný slicer. Pro úpravu hran konkrétní vrstvy použijte {{ui:group.editBundle}}, vyberte vrstvu a pokračujte podle [Úprav hran](chapter:edges-and-hollowing).

### Více jmenovek najednou

Do {{ui:textLayers.names}} zadejte nejvýše sto jmen, každé na samostatný řádek. Tlačítko uvede počet vznikajících jmenovek. Všechny mají stejné vrstvy, velikost písmen i otvor na kroužek, ale jsou samostatnými objekty. Rozmístí se do řad pod první s mezerou 5 mm. Seznam jmen má i běžný text níže ve svém nastavení.

## Štítky se symbolem

Štítek používá místo textu SVG symbol, například srdce, mrak nebo logo kroužku. Nahoře je symbol, pod ním širší obrys druhé barvy a dole souvislá podložka.

![Štítek se symbolem: nahoře srdce, širší okraj v druhé barvě a podložka s otvorem pro kroužek na klíče.](shot:icon-tag)

- **Nový štítek:** vyberte {{ui:shape.iconTag}}. V okně zvolte {{ui:iconTag.browse}}, soubor SVG, PNG nebo JPG, zkontrolujte obrázek, nastavte {{ui:iconTag.width}} (v nejširším místě, bez ouška pro kroužek: ikona se z ní dopočítá) a potvrďte {{ui:iconTag.ok}}. Štítek vznikne uprostřed podložky se stejnými vrstvami jako nová jmenovka.
- **Z tělesa náčrtu:** importované SVG i vlastní náčrt nabízí nahoře {{ui:nameTag.makeLayers}}.

Karta {{ui:iconTag.title}} obsahuje:

- **{{ui:iconTag.replace}}:** nahradí symbol jiným souborem SVG, PNG nebo JPG při zachování vrstev a šířky.
- **{{ui:iconTag.iconWidth}}:** šířka hotového štítku v nejširším místě bez očka na klíče, v mm. Symbol a vrstvy nad spodní se přizpůsobí a zůstanou zarovnané; širší vrstva zmenší symbol, štítek se nerozšíří.
- **{{ui:nameTag.layers}}:** stejné řádky jako jmenovka: barva, rozšíření, {{ui:nameTag.corners}}, výška, {{ui:nameTag.noHoles}}, **+** a **–**, dvě až šest vrstev. Horní řádek je samotný symbol.
- **{{ui:nameTag.flush}}** a **{{ui:nameTag.flushDepth}}:** jako u jmenovky: ikona a okraj se zapustí do spodní vrstvy a všechny barvy končí v jedné rovné ploše.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** jako u jmenovky: text na spodní straně, například telefonní číslo.
- **{{ui:nameTag.keyring}}:** jako u jmenovky: otvor na kroužek na klíče přes všechny vrstvy, s ouškem s oblým koncem na spodní vrstvě, mimo ikonu. {{ui:nameTag.keyringDiameter}} a {{ui:nameTag.keyringSide}} určují jeho velikost a místo; {{ui:nameTag.side.free}} dá samostatné ouško, jako u jmenovky. Ouško se tvaruje podle obrysu ikony, takže u velmi členité ikony zkontrolujte, kde se jí dotýká. {{ui:nameTag.keyringAlong}} posouvá ouško podél jeho strany, jako u jmenovky.
- **{{ui:iconTag.count}}:** počet 1 až 100. {{ui:iconTag.fill}} jej vypočte podle podložky vybrané tiskárny. Tlačítko vytvoří kopie s mezerou 5 mm uprostřed podložky; původní štítek tvoří první kopii.

SVG musí obsahovat uzavřené obrysy. Pouhé otevřené čáry nelze převést na štítek. Náčrt s výplní typu čára ji zachová a symbol tvoří plocha rozšířené čáry.

**Obrázek PNG nebo JPG** se převede na obrys, který se zobrazí v náhledu. V {{ui:iconTag.part}} vyberte, zda se symbolem stane {{ui:iconTag.part.dark}}, nebo {{ui:iconTag.part.light}}; výchozí je část, která netvoří pozadí. U průhledného pozadí je k dispozici třetí možnost, {{ui:iconTag.part.whole}}: vše, co není průhledné, bez ohledu na barvu, jako jeden plný tvar bez vnitřních čar. Pokud obrázek nemá nic průhledného, je tato možnost zašedlá. Průhledné pixely do symbolu nikdy nepatří. Stejně se zpracuje SVG obsahující pouze jeden rastrový obrázek, jaké vznikne například při uložení vložené bitmapy v Inkscapu. Obrys sleduje pixely, takže malý obrázek vytvoří hrubé okraje. Nejlépe fungují obrázky o velikosti alespoň několika set pixelů. Při {{ui:iconTag.replace}} se s obrázkem otevře stejné okno, takže část vyberete i tam; nakreslené SVG se na štítek použije hned.

## QR kódy

QR kód udělá z textu nebo webové adresy vzor, který přečte fotoaparát telefonu: odkaz na váš obchod na cedulce, název Wi-Fi na podtácku, telefonní číslo na přívěsku na klíče.

V knihovně tvarů zvolte {{ui:shape.qrCode}}. Otevře se okno; kurzor už stojí v textovém poli:

- **{{ui:qrCode.text}}:** co kód říká. Enter vytvoří kód, Shift+Enter začne nový řádek. Pod polem vidíte, kolik místa je obsazeno; písmena s diakritikou a jiné zvláštní znaky zabírají dva bajty. Je-li text příliš dlouhý, pole to řekne.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q nebo H. Vyšší úroveň se přečte, i když je část kódu špinavá nebo poškrábaná (L asi 7 %, M 15 %, Q 25 %, H 30 %), pro stejný text ale potřebuje více modulů, takže každý modul bude menší. Nejprve je zvoleno M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} vytvoří samotný kód, vysoký 4 mm. {{ui:qrCode.style.raised}} ho postaví 1 mm vysoko na bílou destičku tlustou 3 mm, jako seskupení dvou barev, takže vícebarevný tisk vytiskne kód tmavě a destičku světle. {{ui:qrCode.style.engraved}} vyřízne kód 1 mm hluboko do destičky.
- **{{ui:qrCode.sizeBy}}:** zadejte {{ui:qrCode.sizeBy.width}} celého kódu (nejprve 40 mm) nebo velikost jednoho modulu; druhé číslo je uvedeno pod ním. Moduly menší než 0,8 mm dostanou varování. Je to orientační pravidlo pro trysku 0,4 mm, ne záruka: roli hraje tiskárna, materiál, barvy i telefon.
- **{{ui:qrCode.quietZone}}:** skenery potřebují kolem kódu prázdný okraj široký čtyři moduly. Na destičce je okraj součástí destičky; vypněte ho jen tehdy, když destička leží na větší světlé ploše. Samotný kód nemá vlastní okraj: nechte místo kolem něj volné.
- **Výšky:** výška kódu, na destičce výška kódu nebo hloubka rytí, a tloušťka destičky.

![Okno QR kód: zadaná adresa, pod ní hotový kód a úroveň opravy chyb.](shot:qr-code)

Pro kód Wi-Fi, kterým se hosté připojí k síti naskenováním, napište síť do {{ui:qrCode.text}} takto: `WIFI:T:WPA;S:name;P:password;;`, za S: název sítě a za P: její heslo. WPA platí i pro WPA2 a WPA3; pro otevřenou síť napište `T:nopass` a část P: vynechte. Obsahuje-li název nebo heslo `\`, `;`, `,`, `:` nebo `"`, napište před tento znak zpětné lomítko.

Náhled ukazuje kód tak, jak bude vytvořen. {{ui:qrCode.ok}} ho postaví doprostřed podložky.

Kód je těleso jako každé jiné: posuňte ho, otočte, změňte velikost (šířku a hloubku nechte stejné, jinak se kód zdeformuje), slučte ho, nebo z něj udělejte otvor a slučte ho s vlastním dílem, abyste ho do něj vyryli. Změna velikosti mění celý kód; každý modul zůstane čtvercový.

Karta {{ui:qrCode.title}} nahoře v jeho nastavení obsahuje text. Změňte ho a klikněte na {{ui:qrCode.regenerate}}: kód se vytvoří znovu tam, kde stojí, a tak široký, jaký je teď. Oprava chyb, klidová zóna a provedení zůstanou, jak byly zvoleny; pro jiné volby vytvořte nový kód z knihovny.

Před tiskem kód naskenujte telefonem a po tisku ještě jednou. Nejlépe se čte tmavé na světlém; světlý kód na tmavé destičce nepřečte každý telefon.

## Světelná písmena

{{ui:shape.lightLetters}} vytvoří díly světelného nápisu: název obchodu, OPEN pro kavárnu, jméno dítěte nad postel. Z každého písmene vznikne pouzdro, uvnitř duté, s místem na LED pásek, a světlý kryt, který přijde na přední stranu.

V knihovně tvarů zvolte {{ui:shape.lightLetters}}, do pole {{ui:lightLetters.text}} napište svá slova a vyberte písmo. Fungují i vaše vlastní písma a nový řádek začnete klávesou Enter. Obrázek ukazuje rozsvícený nápis: tečky jsou LED, průchody mezi písmeny vede kabel a tahy, které jsou pro váš pásek příliš úzké, zčervenají. Poznámka pod obrázkem tato písmena vyjmenuje a řekne, od jaké výšky písmen se pásek vejde všude.

![Okno světelných písmen: napsané slovo a na obrázku rozsvícený nápis s vedením LED pásku.](shot:light-letters)

Místo textu můžete použít {{ui:lightLetters.source.outline}}: nejdřív vyberte ploché těleso, například srdce, náčrt nebo importované logo, a klikněte na {{ui:lightLetters.useSelection}}, nebo vyberte soubor SVG.

- **{{ui:lightLetters.depth}}:** jsou-li LED příliš blízko krytu, je vidět každá jako samostatný bod. Orientačně by měl být kryt od LED aspoň tak daleko, jak daleko jsou LED od sebe: asi 17 mm při 60 LED na metr, 8 mm při 120. COB pásky žádné viditelné body nemají a mohou být blíž. Poznámka pod obrázkem to pro váš nápis spočítá.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, pak svítí i jeho hrana, nebo {{ui:lightLetters.cover.in}}, v rovině se stěnou a s tmavým okrajem. Vytiskněte ho z bílého nebo průsvitného filamentu, silný 1 až 2 mm. {{ui:lightLetters.cover.fused}} je pro tiskárny s více barvami: kryt a stěna vyjdou jako jeden díl a zadní stěna s páskem se zatlačí zezadu.
- **{{ui:lightLetters.clearance}}** a **{{ui:lightLetters.grip}}:** výchozí hodnotou je vůle vaší tiskárny, jakmile ji změříte [testem vůle](chapter:printing). Malá žebra na krytu ho drží bez lepidla. Nejdřív vytiskněte jedno písmeno: jde-li kryt příliš ztuha, dejte mu větší vůli, je-li volný, větší přítlak.
- **{{ui:lightLetters.section.strip}}:** zvolte jeho šířku; většina má 8 nebo 10 mm. Naplocho svítí přímo na kryt, běžný pásek se ale do strany neohne, proto ho v obloucích rozstřihněte na značkách. {{ui:lightLetters.stripPlace.wall}} kopíruje každý oblouk a vejde se i do tenčích písmen. Kudy povede, může ukázat drážka nebo nízká vodítka. V širokém tvaru, jako je srdce, vede v několika řadách.
- **{{ui:lightLetters.section.mounting}}:** otvor pro kabel v prvním písmenu nebo v každém, průchody od písmene k písmenu a v zadní stěně otvory pro šrouby nebo klíčové dírky. {{ui:lightLetters.base}} drží písmena pohromadě lištou za nimi, deskou, která kopíruje jejich konturu, nebo obdélníkem; bez něj je každé písmeno samostatné těleso, což se hodí pro nápisy větší než tisková podložka.
- **Vlastní umístění:** modré body v obrázku jsou otvor pro kabel a otvory k zavěšení. Přetáhněte bod tam, kde ho chcete mít, nebo ho vyberte a použijte klávesy se šipkami. Otvor pro kabel přetažený na stěnu vede ven touto stěnou, takže kabel může vyjít i do strany nebo dolů. {{ui:lightLetters.addCable}} a {{ui:lightLetters.addMount}} přidají další otvor, dvojklik otvor odstraní a {{ui:lightLetters.placesReset}} přenechá umístění zase programu.
- **{{ui:lightLetters.section.stand}}:** pro nápis, který stojí na polici nebo na pultu. S volbou {{ui:lightLetters.stand.each}} můžete písmena rozestavit libovolně, {{ui:lightLetters.stand.linked}} do sebe po stranách zapadají rybinami a {{ui:lightLetters.stand.whole}} nese celé slovo. Písmena se zasouvají zezadu na rybině, se stejnou vůlí jako kryty. Podstavec je dutý: kabel vede patou písmene dolů a ven zářezem ve spodním okraji. S volbou {{ui:lightLetters.standScrews}} dostane otvory, kterými ho připevníte k desce. Malý obrázek ho ukazuje shora a body přetahujete i tam.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} položí každý díl naplocho, připravený pro slicer. {{ui:lightLetters.layout.assembled}} ukáže hotový nápis.

{{ui:lightLetters.ok}} sestaví díly jako přesná CAD tělesa v jednom seskupení. V souboru 3MF nebo STEP jsou to samostatná tělesa, pouzdra tmavá a kryty světlé. Nápis si pamatuje svá nastavení: {{ui:lightLetters.edit}} v jeho vlastnostech okno znovu otevře a vytvoří ho nově tam, kde stojí.

Pár tipů ke stavbě: tmavé nebo černé pouzdro udrží světlo uvnitř, nejjasněji svítí bílý pásek pod bílým krytem. Pásek vložte dřív, než kryty zatlačíte, a předtím ho vyzkoušejte. Používejte jen pásky na malé napětí (5, 12 nebo 24 V) s vhodným zdrojem; síťové napětí do vytištěného pouzdra nikdy nepatří. PLA měkne asi při 55 °C; pro výkonné pásky, teplou výlohu nebo venkovní použití je lepší volbou PETG nebo ASA.

## Držák na LED trubici

{{ui:shape.tubeHolder}} otevře stejné okno pro nápis bez krytů: otevřený žlábek, do kterého se zatlačí LED trubice, ohebná silikonová, prodávaná jako neon flex. V {{ui:lightLetters.form}} mezi nimi přepínáte, takže každé slovo jde vytvořit oběma způsoby.

Vezměte ploché těleso, SVG nebo text. Funguje i čára, která není uzavřená: SVG bez výplně nebo skica se zapnutou volbou {{ui:sketch.strokeOn}}. {{ui:lightLetters.way}} určuje, zda žlábek vede po okraji tvaru, nebo středem jeho tahů.

- **{{ui:lightLetters.tubeSize}}** a **{{ui:lightLetters.proud}}:** trubice vysoká 12 mm, která vyčnívá 4 mm, sedí ve žlábku 8 mm hluboko.
- **{{ui:lightLetters.bend}}** a **{{ui:lightLetters.corners}}:** příliš ohnutá trubice se zlomí a v tom místě zůstane tmavá. Žlábek se pro ni zaoblí, nebo se trubice v rohu rozřízne. Kde nepomůže ani jedno, je obrázek červený a poznámka pod ním řekne, od jaké velikosti se trubice vejde.
- **{{ui:lightLetters.endRoom}}** a **{{ui:lightLetters.cutStep}}:** okno vypíše kusy k nařezání, písmeno po písmenu. Trubice se nevětví: kde se tahy setkají, jeden kus prochází a druhý končí vedle něj.
- **{{ui:lightLetters.tubeClearance}}** a **{{ui:lightLetters.grip}}:** nejdřív vytiskněte krátký kousek a vyzkoušejte ho se svou trubicí; liší se o pár desetin milimetru.

Každý kus potřebuje vlastní dráty. Vycházejí otvory na koncích a spojí se za nápisem. Nejdřív kupte trubici: v popisu je její velikost, poloměr ohybu a kde se dá řezat.

## Text po kruhovém oblouku

Pro nápis podél okraje mince, víčka nebo prstence zapněte {{ui:prop.textCurved}}.

![Text po kružnici. Všechna písmena mají společné účaří.](shot:curved-text)

Písmena se rozmístí po kružnici se společným účařím stejně rovnoměrně jako v přímém textu. K dispozici je pět voleb:

- **{{ui:prop.textRadius}}**, 5 až 5000 mm: poloměr kružnice, po níž vede účaří. Písmena přitom zůstávají na svém místě, mění se jen jejich zakřivení. Posuvník sahá do 500 mm, větší hodnoty zadejte do pole.
- **{{ui:prop.textLetterWidth}}**, 25 až 400 %: jak široce se každé písmeno kreslí, v procentech jeho vlastní šířky. Pod 100 jsou písmena užší, nad 100 širší; jejich výška zůstává a oblouk, který zabírají, se s nimi prodlouží nebo zkrátí. Hodí se třeba pro vysoký úzký nápis na minci. U přímého textu to dělá {{ui:prop.textStretch}} s rámečkem.
- **{{ui:prop.textFullCircle}}:** Uzavře kruh: písmena se rovnoměrně rozloží kolem celého kruhu, takže mezera mezi posledním a prvním písmenem je stejná jako mezi ostatními. Například pro datumový kroužek („1 2 3 … 31“), ciferník nebo stupnici. Má-li text mezery, je mezera i ve spoji. Spoj leží naproti středu textu; otočením textu ho posunete. Písmena si zachovají velikost, zmenší se jen text, který je pro kruh příliš dlouhý. Bez této volby zabere text nejvýše 84 % kruhu. Neplatí pro {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** přesune text z horního na spodní oblouk; vršky písmen míří do středu.
- **{{ui:prop.textFlipped}}:** převrátí pouze písmena pro čtení z druhé strany. Poloha textu na kružnici zůstane zachovaná.

Dokud je text vybraný, ukazuje tenký modrý kruh kružnici, po které běží účaří, s malým křížkem uprostřed. Pomáhá vystředit text na kulatém předmětu a najít vhodný poloměr. Řídí se poloměrem a je jen pomůckou pro oko, nikdy není součástí modelu.

**Rámeček obepíná písmena.** Jeho velikost a střed jsou velikostí a středem nápisu, takže míry, úchyty, zarovnání i kontrola tiskového prostoru tiskárny se vztahují k tomu, co se vytiskne. Text, který uzavírá svou kružnici ({{ui:prop.textFullCircle}}), si ponechává střed kružnice jako svůj střed: zarovnaný na střed s válcem nebo prstencem na něm sedí soustředně. Když táhnete za úchyt, roste poloměr i velikost písmen společně, takže se nápis nezkreslí. Zakřivený text z dříve uložených návrhů se otevře s tímto rámečkem; jeho písmena zůstanou, kde byla. Jakýkoli jiný zakřivený text obejde kotouč nebo prstenec tlačítkem {{ui:inspector.textCentreOnCircle}} v nastavení: položte text na těleso, klikněte a text se posune tak, aby jeho kružnice byla na tělese vystředěná.

> **Tip:** Nahoře stojí písmena vně účaří. S {{ui:prop.textInward}} jsou uvnitř a míří hlavami ke středu. Aby se nápis vešel na kotouč, součet poloměru textu a velikosti písmen má být menší než poloměr kotouče.

## Text po vlastní křivce

Má nápis vést po vlně nebo po obrysu dílu místo po kružnici? Zapněte {{ui:prop.textPath}} v nastavení textu. Text nejprve vede po mírné vlně. Klikněte na {{ui:inspector.editTextPath}} nebo na text poklepejte a čára se otevře v pohledu náčrtu s ostatními tělesy okolo. Nakreslete ji, jak chcete, z úseček, oblouků nebo křivek, a náčrt dokončete.

![Text, který sleduje vlastní vlnitou čáru, pohled shora, se zapnutým přepínačem Na vlastní křivce v nastavení.](shot:text-path)

- Musí to být jediná čára, otevřená nebo uzavřená.
- Text stojí uprostřed čáry a čte se zleva doprava. Na uzavřené čáře vede po vnější straně ve směru hodinových ručiček, středem nahoře.
- **{{ui:prop.textPathUpright}}:** Písmena zůstávají svisle, místo aby se nakláněla podle čáry.
- **{{ui:prop.textPathOtherSide}}:** Přesune text na druhou stranu čáry; vede pak opačným směrem.
- Text příliš dlouhý pro čáru dostane menší písmena. V těsných ohybech se písmena mohou dotýkat nebo překrývat; pomůže mírnější ohyb nebo větší {{ui:prop.textSpacing}}.

Čára zůstává na místě, když změníte slova nebo velikost písmen. Je vidět, jen když je text vybraný, a nikdy není součástí modelu.

## Braillovo písmo

{{ui:shape.braille}} převede text na vypouklé body anglického Braillova písma podle normy ISO 17049. V poli {{ui:braille.grade}} vyberte {{ui:braille.grade1}} (výchozí, písmeno po písmenu) nebo {{ui:braille.grade2}} (anglický zkratkopis UEB, načítá se podle potřeby). Zadejte jeden nebo více řádků do {{ui:braille.text}}: znaky velkých písmen, číslic, písmen po číslicích i interpunkce se doplní automaticky. Ve všech volbách můžete také přímo vložit šestibodové znaky Unicode Braille (`U+2800`–`U+283F`, kde `U+2800` je prázdná buňka), samostatně nebo smíchané s běžným textem. Osmibodové vzory (`U+2840`–`U+28FF`) a další nepodporované znaky se vynechají a vypíšou pod polem. Text, který už je v Braillově písmu v podobě ASCII (BRF), jak ho zapisuje převodní program nebo braillský font, zadejte s volbou {{ui:braille.gradeAscii}}: z každého znaku je jedna buňka a nic se nepřekládá.

![Destička s Braillovým písmem: text jako body na podkladové destičce, v nastavení text, stupeň a podkladová destička.](shot:braille)

Výchozí hodnoty odpovídají normě ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} a 10,0 mm {{ui:braille.lineSpacing}}. Hodnota mimo rozsah ISO 17049 zobrazí nenápadné upozornění bez blokování a {{ui:braille.resetIso}} vrátí všech pět hodnot na normu.

Se zapnutou volbou {{ui:braille.plate}} (výchozí) stojí body na ploché destičce (tloušťka 2 mm, okraj 3 mm), kterou můžete jako poslední krok položit na model. Vypnutím {{ui:braille.plate}} získáte jen samotné body na pracovní rovině, připravené ke spojení s povrchem.

Aby byla norma Braillova písma zachována, úchyty velikosti body nikdy neroztahují: při zapnuté {{ui:braille.plate}} mění tažení nebo zadání šířky či hloubky pouze desku v dané ose (nikdy méně než mřížka bodů, body zůstávají uprostřed) a úchyt výšky mění jen {{ui:braille.plateThickness}}. Úprava {{ui:braille.text}} zachová vlastní rozměr desky, dokud se body vejdou, a v případě potřeby jej zvětší; změna {{ui:braille.margin}} vrátí rovnoměrný okraj ze všech čtyř stran. Bez desky se úchyty velikosti nezobrazují. Do 1200 bodů je těleso přesným CAD tělesem s kulovými vrchlíky, takže export STEP a nástroje hran na něm fungují přímo.

> **Tip:** Tiskněte tryskou 0,4 mm s destičkou položenou naplocho body nahoru – tak vyjdou nejhladší a nejlépe čitelné body.
