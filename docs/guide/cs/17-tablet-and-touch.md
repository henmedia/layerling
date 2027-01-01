---
title: Tablet a dotyk
summary: Práce prsty nebo stylusem: výběr více těles, otáčení a přibližování pohledu, nabídka dlouhého stisku a co je dobré vědět na iPadu.
---

## Prsty a stylus

layerling běží v prohlížeči tabletu i jako aplikace z domovské obrazovky. Prst dělá to, co levé tlačítko myši. Tři věci, které tablet nemá, pravé tlačítko myši, klávesu Shift a kolečko, mají vlastní cestu:

| Chcete | Na tabletu |
| --- | --- |
| Vybrat těleso | Klepnout na něj. |
| Vybrat více těles | Klepněte na těleso: vlevo dole se objeví kulaté tlačítko. Klepněte na něj a každé další těleso, na které klepnete, se přidá do výběru; klepnutí na vybrané těleso ho z výběru zase vyjme. Klepnutí na prázdné místo nic nezmění; druhé klepnutí na tlačítko režim ukončí a zruší výběr. Nebo podržte prst půl sekundy nehybně, zvolte {{ui:contextMenu.selectMultiple}} a pak klepejte na jedno těleso po druhém. |
| Vybrat všechna tělesa | Podržte prst půl sekundy nehybně na prázdném místě a zvolte {{ui:contextMenu.selectAll}}. |
| Otevřít nabídku pravého kliknutí | Podržte prst půl sekundy nehybně na tělese nebo na prázdném místě. |
| Přesunout těleso | Přetáhnout ho. |
| Změnit velikost, otočit nebo zvednout těleso | Táhnout za jeho úchyty, malé čtverečky a šipky kolem něj. Prst je zachytí i kousek vedle. |
| Otočit pohled | Jeden prst na prázdném místě, nebo táhnout za krychli pohledu. |
| Přiblížit pohled | Dva prsty: roztažením se přiblížíte, stažením oddálíte. |
| Posunout pohled | Posuňte dva prsty společně. |
| Zrušit výběr | Klepnout na prázdné místo. Ne při zapnutém {{ui:camera.touchRotate}}, kdy jeden prst otáčí pohled; a v {{ui:contextMenu.selectMultiple}} první klepnutí na prázdné místo jen ukončí režim a výběr nechá, jaký je, teprve další ho zruší. Pokud jsou vlastnosti připnuté ({{ui:inspector.keepOpen}}), klepnutí do prázdného prostoru výběr ponechá, dokud je neuvolníte. |

## Výběr více těles

Bez klávesy Shift dělá {{ui:contextMenu.selectMultiple}} v nabídce dlouhého stisku to, co na počítači Shift+kliknutí. Dokud je zapnuto, hlásí to zpráva a každé klepnutí na těleso ho přidá do výběru nebo z něj vyjme. Klepnutí na prázdné místo, na klávesnici [[Esc]], ho ukončí a výběr nechá, jaký je. Prst na prázdném místě mezitím dál otáčí pohled. Potom působí {{ui:editor.tool.group}}, {{ui:editor.tool.align}} nebo přesun na všechna vybraná tělesa.

Stejná nabídka má {{ui:contextMenu.carry}}, klávesu [[C]] pro dotykovou obrazovku. Výběr pak sleduje prst přes plochy jiných těles; klepnutí ho položí na plochu, na kterou klepnete, i na šikmou, a stačí první klepnutí. Položku nabídky najdete i hledáním „položit“ nebo „cruise“ (hledání příkazů, na klávesnici [[Ctrl]]+[[K]]).

## Otáčení a přibližování pohledu

Jeden prst na prázdném místě otáčí pohled, dva prsty ho přibližují a posouvají. Prst, který začne na tělese, pracuje s tělesem, ne s pohledem. Pokud chcete, aby místo toho otáčel pohled, zapněte {{ui:camera.touchRotate}} v liště pohledu: jeden prst pak otáčí pohled místo výběru, ať začne kdekoli. Tento přepínač se zobrazuje jen na zařízení s dotykovou obrazovkou.

Krychle pohledu vlevo nahoře otáčí pohled, když za ni táhnete, a klepnutí na některou její stranu, roh nebo hranu skočí na tento pohled. Viz [Pohled a pracovní rovina](chapter:view-and-workplane).

## Úchyty, malé body a stylus

Špička prstu zakrývá to, na co míří. layerling nechá prst dosáhnout na úchyty, body, čáry a hrany o kousek dál než ukazatel myši, ale stylus je jemnější. To platí pro pero, které tablet zná jako pero, například Apple Pencil nebo S Pen. Obyčejný stylus s gumovým hrotem se pro obrazovku počítá jako prst a není jemnější než on, pracujte s ním tedy jako s prstem. Když se Apple Pencil na iPadu vznáší nad tlačítkem, po chvíli se v malé bublině objeví jeho název, jako nápověda u myši. Takové pero chytá úchyty u výběru jen tam, kde jsou, jako myš, ne už ze vzdálenosti prstu. Prstem nebo perem se posuvník pohne, jen když uchopíte jeho jezdec a táhnete do strany: tah, který začne jinde na liště, posune panel a hodnotu nechá, jak je.

Kolem výběru leží úchyty velikosti, šipky otáčení a šipky posunu těsně u sebe, takže prst snadno chytí ten nesprávný. Tlačítko s ukazující rukou v liště pohledu volí, co prst dělá: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} nebo {{ui:camera.touchHandles.off}}, každé klepnutí přepne na další. Ostatní úchyty zmizí; v režimu velikosti nebo otáčení prst na tělese těleso jen vybere a už ho neposune. {{ui:camera.touchHandles.off}} skryje všechny, aby se žádný nechytil omylem: prst na tělese je dál posouvá a rozměry napíšete do polí vpravo. Prohlížeč si volbu pamatuje. Stejně jako {{ui:camera.touchRotate}} se tlačítko ukazuje jen na zařízení s dotykovou obrazovkou.

V režimu náčrtu kreslí {{ui:sketch.freehand}} perem nebo prstem jako na papír; po zvednutí se z čáry stanou body náčrtu, které můžete upravit, viz [Náčrty](chapter:sketches).

Pokud se tělesa posouvají, protože se jich dotknou děti nebo spěchající ruce, zapněte v nastavení {{ui:workspace.selectBeforeMoving}}: těleso pak musí být nejprve vybráno a teprve další tažení ho přesune.

## Na iPadu nebo iPhonu

- **Nainstalujte jako aplikaci.** V Safari klepněte na ikonu sdílení a zvolte „Přidat na plochu“. Aplikace se otevře ve vlastním okně bez adresního řádku a funguje i bez připojení, viz [Offline a instalace](chapter:offline-and-install).
- **Vaše projekty jsou v prohlížeči** (pokud si layerling neprovozujete sami a nenastavíte serverovou složku). Nemáte účet a nic se nenahrává. Safari má vlastní pravidlo proti sledování: smaže, co si web uložil, pokud jste ho sedm dní nenavštívili v Safari. Webová aplikace na ploše je z tohoto pravidla vyňata, jak ho popisuje WebKit. To je další důvod používat aplikaci z plochy a zálohovat důležitou práci: {{ui:dashboard.backupAll}} na úvodní stránce sbalí všechny projekty do jednoho souboru.
- **Soubory.** Safari nechá stránku zapisovat do souboru jen přes stažení, proto {{ui:editor.export}} uloží soubor do Stažených v aplikaci Soubory a [[Ctrl]]+[[S]] na klávesnici ho stáhne znovu; viz [Soubory a ukládání](chapter:files-and-saving).
- **Zálohy.** {{ui:dashboard.backupAll}} předá soubor ZIP nabídce sdílení; „Uložit do Souborů“ ho uloží do zvolené složky.
- **Klávesnice není potřeba.** Každý nástroj má tlačítko na pásu nástrojů a číselné pole otevře klávesnici na obrazovce. Klávesnice u iPadu přidá [klávesové zkratky](chapter:shortcuts). Políčko s hodnotou vedle tělesa otevře své číselné pole až druhým klepnutím: první ho jen označí, takže prst, který na něj omylem dopadne, nevyvolá klávesnici.

## Dílny s dětmi

Prsty a styly s gumovým hrotem fungují stejně. Dvě nastavení práci třídy usnadní: {{ui:workspace.selectBeforeMoving}}, aby dotyk těleso omylem neposunul, a {{ui:camera.touchRotate}}, aby jeden prst vždy otáčel pohled. Tlačítko s otazníkem ve skupině Nápověda v titulním řádku zapne {{ui:interactiveHelp.title}}: klepnutí na libovolné tlačítko, pole nebo úchyt ho pak vysvětlí a stejné tlačítko nebo [[Esc]] nápovědu ukončí.

Pro celou třídu zapněte v nastavení {{ui:workspace.simpleMode}}. Pás nástrojů si pak ponechá jen nástroje, které dílna používá (kopírovat, vložit, duplikovat, smazat, zpět, znovu, sloučit, oddělit, zrcadlit, zkosit, zaoblit, vytvořit dutinu, víko, vykrajovátko, flexi klouby, puzzle, zarovnat, exportovat, přílohy), knihovna tvarů krátký seznam, tlačítka jsou větší a úvodní stránka ukazuje projekty a nic jiného: žádné novinky, žádný uvítací text, žádná tlačítka nápovědy a žádné odkazy mimo layerling. Zapnutí je jedno klepnutí; vypnutí je stisk podržený dvě sekundy na tlačítku, které pak stojí na jeho místě. Odkaz končící na `?mode=simple` ho zapne pro zařízení, které ho otevře, `?mode=full` ho zase vypne. Kdo provozuje layerling na serveru, může v něm všechny spustit s `LAYERLING_SIMPLE_MODE=true`, nebo ho pro všechny pevně nastavit s `always`, takže program nemá přepínač, jak ho opustit; viz README. Každé číselné pole ve vlastnostech navíc zobrazuje tlačítka − a +, takže hodnoty lze upravovat po krocích bez otevírání klávesnice na obrazovce.
