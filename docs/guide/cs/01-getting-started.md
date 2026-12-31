---
title: Začínáme
summary: Od prázdné plochy k prvnímu dílu pro 3D tiskárnu za pět minut, bez účtu a instalace.
---

layerling je modelovací program pro 3D tisk, který běží přímo v prohlížeči. Díly sestavujete z jednoduchých tvarů, vytváříte v nich otvory, zaoblujete hrany a výsledek předáte sliceru. Není potřeba nic instalovat ani se registrovat. Vaše modely zůstávají na vašem počítači.

![Úvodní stránka layerlingu: nahoře vytvoření nového projektu, pod ním uložené projekty a stručný průvodce.](shot:start-page)

## Vytvoření projektu

Otevřete [layerling.com](https://layerling.com/) a na úvodní stránce klikněte na {{ui:dashboard.createDesign}}. Editor otevře prázdnou pracovní rovinu, tedy podložku s mřížkou, na které budete modelovat.

Máte-li soubor, ve kterém chcete pokračovat, zvolte {{ui:dashboard.importGeometry}}. Otevřít lze projekty layerlingu (`.lyl`) i soubory STL, OBJ, 3MF, STEP, SVG, DXF, PNG nebo JPG. Soubor můžete také přetáhnout ze správce souborů na úvodní stránku.

Všechny projekty se později zobrazují na úvodní stránce s náhledem. Uchovávají se v úložišti prohlížeče a ukládají automaticky po každé změně, proto zde není tlačítko pro ukládání. **layerling nenese odpovědnost za projekty uložené v prohlížeči.** Prohlížeč může selhat nebo jeho aktualizace může způsobit potíže, proto si projekty čas od času zálohujte tlačítkem {{ui:dashboard.backupAll}} na úvodní stránce, nebo je uložte jako soubory. Záloha se vrátí tlačítkem {{ui:dashboard.restoreBackup}}. Jak projekty zabalit do souboru a předat dál, vysvětluje kapitola [Soubory a ukládání](chapter:files-and-saving). Pokud chcete připomínku, zapněte v nastavení (ozubené kolo v titulním řádku) {{ui:workspace.confirmTabClose}}: prohlížeč se pak zeptá, než se karta s otevřeným návrhem zavře nebo obnoví. Toto nastavení platí pro každý návrh v tomto prohlížeči.

## Přehled editoru

![Editor s popsanými oblastmi: nahoře pás nástrojů, vlevo orientační krychle a pod ní lišta pohledu, vedle nich stavová zpráva a seznam objektů, vpravo vlastnosti vybraného tvaru.](shot:editor-areas)

- **Nahoře** je **pás nástrojů** rozdělený podle činností: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} a {{ui:editor.group.file}}; {{ui:editor.group.help}} je nad ním v titulním řádku a domeček vedle karet vede zpět na úvodní stránku; hned vedle něj je tlačítko plus ({{ui:dashboard.createDesign}}) pro okamžité založení nového projektu. Když je okno pro všechny skupiny příliš úzké, nejméně používané se sbalí do jednoho tlačítka pod svým názvem, pod nímž visí malá šipka v barvě skupiny: najeďte na ni nebo na ni klepněte a její nástroje se otevřou pod ní. Sbalená skupina {{ui:editor.group.history}} je výjimkou: jejím tlačítkem je přímo {{ui:editor.tool.undo}} a teprve šipka pod ním otevře {{ui:editor.tool.redo}} a ostatní. Tlačítko {{ui:editor.group.shapes}} nese stejnou šipku: když na ní myš chvíli zůstane, otevře se knihovna tvarů a krátce poté, co ji myš opustí, se zase zavře, pokud na tlačítko neklepnete, nepracujete v knihovně nebo ji nepřipnete. Špendlík vpravo nahoře, vlevo od lupy, naopak drží všechny skupiny otevřené. Najetím na ikonu zobrazíte její název, i u zašedlé; {{ui:interactiveHelp.title}} (otazník pod {{ui:editor.group.help}} nebo Shift+F1) kteroukoli z nich vysvětlí kliknutím a zavede vás do její části této příručky. Kdekoli uvidíte malý otazník, například ve vlastnostech tvaru, v knihovně tvarů nebo v oknech nástrojů, vede přímo do odpovídající kapitoly této příručky. Zašedlá ikona také říká, na co čeká, například {{ui:editor.needs.oneBody}} nebo {{ui:editor.needs.locked}}. Nemůžete najít nástroj? Stiskněte [[Ctrl]]+[[K]] a napište jeho název; prázdný projekt vám to připomene dole v pohledu.
- **Uprostřed** leží pracovní rovina. Sem pokládáte tvary, upravujete je a sledujete výsledek.
- **Vpravo** se zobrazují **vlastnosti** vybraného tvaru: barva, rozměry, poloha a další vlastnosti. Zadání čísla je přesnější než tažení myší.
- **Vlevo** najdete **lištu pohledu** a nad ní **orientační krychli**. Jejich použití popisuje kapitola [Pohled a pracovní rovina](chapter:view-and-workplane).
- **Vedle lišty pohledu** se otevírá **seznam objektů** ([[Ctrl]]+[[Shift]]+[[O]]) se všemi tvary návrhu. Víc v kapitole [Výběr a uspořádání](chapter:select-and-arrange).
- **Vlevo nahoře v pohledu** se objeví **stavová zpráva**, když vám layerling chce něco sdělit, třeba co nástroj právě očekává. Když není co říct, není vidět. Po kroku, jako je sjednocení, krátce řekne, co se stalo, a nabídne {{ui:shortcuts.undo}}; volba {{ui:workspace.showStepNotices}} v nastavení tyto zprávy vypne.
- **Okna nástrojů** se otevírají nad pracovní rovinou, když spustíte nástroj jako zaoblení, pole nebo vydlabání. Za záhlaví je odsunete stranou, když něco zakrývají.
- **Úplně nahoře** přepínáte mezi {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}, přejmenováváte projekt a volíte jazyk a barevný motiv.

## Tlačítka kolem pracovní plochy

Najeďte myší na tlačítko a uvidíte jeho název. Pokud si nejste jistí, co tlačítko dělá, klikněte v oblasti {{ui:editor.group.help}} na {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) a pak na tlačítko. Tady jsou ta, na která se ptá nejvíc lidí.

### Vložit

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) přidá do projektu to, co jste zkopírovali pomocí {{ui:editor.tool.copy}}. {{ui:common.duplicate}} kopíruje a vkládá v jednom kroku. Vložení položí každý díl kousek vedle místa, kde byl. Díly z jiného programu mohou přistát daleko od podložky; pro ně je v nastavení, v {{ui:workspace.controls}}, {{ui:workspace.pasteCentered}}: vložení pak díly postaví společně doprostřed pracovní roviny a položí je na ni. Chcete-li vložit na určité místo, klikněte tam pravým tlačítkem a vyberte {{ui:contextMenu.pasteHere}}, nebo na místo ukažte a stiskněte [[Ctrl]]+[[Shift]]+[[V]]. Díly přijdou společně svým středem na to místo a postaví se na pracovní rovinu. Je-li zapnutý {{ui:inspector.snapGrid}}, drží se ho obojí: kopie dílu, který leží na mřížce, leží na mřížce také.

### Smazat

{{ui:common.delete}} ([[Delete]]) odstraní vybrané tvary. {{ui:editor.tool.undo}} je vrátí.

### Rozdělit sloučení

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) rozloží vybranou skupinu zpět na tvary, z nichž vznikla. Stejně tak rozdělí těleso z náčrtu s několika oddělenými obrysy na jedno těleso pro každý obrys, každé s vlastním náčrtem.

### Nastavení pracovní plochy

{{ui:editor.workspaceSettings}} otevře nastavení pracovní plochy: jednotky, velikost desky, tiskárnu, mřížku, barvy, světlo a další. Víc v kapitole [Pohled a pracovní rovina](chapter:view-and-workplane).

### Barevný motiv

{{ui:common.theme}} úplně nahoře určuje vzhled layerlingu: podle systému, světlý, stříbrný, tmavý nebo grafitový.

### Přejmenovat projekt

= {{ui:dashboard.nameAndDescription}} otevře jedno okno pro název i popis návrhu.

{{ui:editor.renameProject}}: tužka vedle názvu úplně nahoře. Napište nový název a stiskněte [[Enter]]. Tlačítko vedle ní, {{ui:dashboard.nameAndDescription}}, otevře jedno okno pro obojí, název i popis.

### Název projektu

Název projektu ({{ui:confirm.projectName}}) je úplně nahoře. Klikněte na něj, pište a [[Enter]] název potvrdí.

### Možnosti viditelnosti

{{ui:editor.visibilityOptions}}, šipka vedle ikony oka, obsahuje, co můžete zobrazit nebo skrýt: seznam objektů, vše skryté, vše kromě výběru ({{ui:contextMenu.hideOthers}}), poznámky a převisy tisku. Víc v kapitole [Výběr a uspořádání](chapter:select-and-arrange).

### Skrýt vybrané

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) skryje vybrané tvary. Zůstanou v projektu i v seznamu objektů; {{ui:editor.visibilityOptions}} je znovu zobrazí.

### Hledat příkazy

{{ui:palette.open}}: napište, co hledáte, nástroj, tvar nebo nastavení, a klikněte na výsledek.

### Skrýt ovládání pohledu

{{ui:camera.hide}} sbalí lištu pohledu vlevo a dá pracovní ploše víc místa; {{ui:camera.show}} ho vrátí.

### Krok přichytávání

{{ui:inspector.snapGrid}} dole ve vlastnostech je krok, ke kterému se přichytává přesouvání a změna velikosti. Vedle něj malý přepínač **mm | in** mění jednotku. Víc v kapitole [Pohled a pracovní rovina](chapter:view-and-workplane).

### Jednotka a měřítko

Přepínač **mm | in** vedle {{ui:inspector.snapGrid}} mění jednotku, mřížku desky a krok přichytávání pro tento projekt. Pokud projekt obsahuje stavebnicové kostky nebo používá jednotku **stud**, objeví se vedle nich třetí tlačítko {{icon:BrickUnitIcon}}. Tlačítko právě používané jednotky zobrazuje měřítko zvolené v nastavení (cm, m nebo ft místo mm nebo in) a jeho popisek uvádí celé měřítko, například 1:10 (centimetry).

### Zápatí

Dole v okně: {{ui:dashboard.sponsor}} vede na stránku, kde můžete projekt podpořit; {{ui:dashboard.userGuide}} otevře tuto příručku; {{ui:dashboard.faq}} otevře její stránku s častými dotazy; {{ui:dashboard.forum}} vede na místo pro otázky, nápady a hlášení chyb (diskuse na GitHubu, v němčině fórum drucktipps3d); **Facebook** vede do tamní uživatelské skupiny; {{ui:editor.bugReport}} vytvoří ZIP pro hlášení chyby; **GitHub** vede na projekt na GitHubu a číslo verze otevře poznámky k vydání. Odkazy na provozovatele a ochranu osobních údajů patří tomu, kdo provozuje kopii layerlingu, kterou používáte. Na úvodní stránce otevře {{ui:dashboard.shortcutsLink}} seznam klávesových zkratek a tiráž a zásady ochrany soukromí jsou v malém řádku pod tím, vedle poznámky o ochranné známce. **Logos** je na úvodní stránce vedle odkazu **Facebook** a vede k logům, profilovým bannerům a odznakům ke stažení.

### Režim soustředění

= Přidá více místa pro práci skrytím titulkového řádku a zápatí; tlačítko v kompaktní liště soustředění nebo [[Ctrl]]+[[Shift]]+[[F]] je vrátí zpět.

Na malé obrazovce {{ui:focusMode.enter}} přenechá titulní řádek a zápatí práci: zapne ho tlačítko se dvěma šipkami ven vpravo nahoře, [[Ctrl]]+[[Shift]]+[[F]] nebo hledání příkazů. Pás nástrojů se posune nahoru a pohled sahá až k okraji okna. Malá lišta pod pásem ponechá domeček na úvodní stránku, tlačítko plus pro {{ui:dashboard.createDesign}}, karty {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}, lupu, nastavení a tlačítko se dvěma šipkami dovnitř, které režim ukončí; za úchyt lištu přetáhnete jinam, dvojklik na úchyt ji vrátí. layerling si volbu pamatuje v tomto prohlížeči a dokud prohlížeč vyplňuje celou obrazovku (F11), přepne se do režimu soustředění sám.
Lišta ukazuje také název projektu; kliknutím na něj projekt přejmenujete, aniž byste opustili režim soustředění.
Když podržíte ukazatel myši u spodního okraje okna, zápatí se vysune nad pohled a po oddálení kurzoru zase zmizí.

### Náhled a prezentace

Chcete-li si model prohlédnout bez editoru kolem, zapne [[Ctrl]]+[[Alt]]+[[P]] {{ui:viewMode.preview}}: zmizí pás nástrojů, titulní řádek, zápatí, seznam objektů, vlastnosti a lišta kamery, pracovní rovina s mřížkou a orientační krychle zůstanou. [[Ctrl]]+[[Alt]]+[[F]] zapne {{ui:viewMode.presentation}}: zůstane jen model, bez pracovní roviny a výběru, a prohlížeč vyplní obrazovku, k předvedení návrhu nebo pro čistý snímek obrazovky. Stejná klávesa, [[Esc]] nebo tlačítko vpravo nahoře vrátí vše, jak bylo; obojí je i ve vyhledávání příkazů. Fungují i v otevřeném náčrtu: v náhledu kreslíte dál a [[Esc]] nejprve ukončí čáru, nástroj a výběr, teprve pak zobrazení; prezentace ukáže jen kresbu, kterou lze posouvat a přibližovat, bez otáčení. V prezentaci otáčí [[T]] nebo tlačítko {{ui:viewMode.turntable}} pohled pomalu kolem modelu, pro předvedení nebo krátké video obrazovky; tažení myší jej zastaví. Při více tiskových podložkách se otočný stůl otáčí kolem dílů aktuální podložky a po opuštění prezentace se vrátí pohled a přiblížení, jaké byly předtím. {{ui:viewMode.save}} vedle něj vytvoří z celé otáčky soubor k odeslání, třeba zákazníkovi: video dlouhé 12 sekund, nebo animovaný GIF, který se v mnoha e-mailech a fórech přehrává sám. Začíná úhlem a přiblížením, které právě vidíte, ukazuje jen model a jmenuje se jako projekt; [[Esc]] ukládání zruší. {{ui:viewMode.background}} dá prezentaci vlastní barvu, aby bílé nebo velmi světlé díly vynikly: jednu z hotových barev, libovolnou z barevného pole nebo hexadecimální hodnotu. Volba zůstane i pro příště a platí také pro uložený soubor, editor si své pozadí nechá; {{ui:viewMode.backgroundEditor}} ji vrátí zpět. Skica se ukazuje na barvě svého listu. {{ui:viewMode.text}} umístí do rohu vedle modelu pár řádků, například jeho název, zákazníka a datum, ve vlastních barvách a s rámečkem za nimi nebo bez něj. Jsou i v uloženém souboru. Patří k návrhu a jdou s ním v jeho souboru `.lyl`, kde si je přečte každý, komu ho předáte. {{ui:viewMode.explode}} posuvníkem odsune díly od sebe a ukáže, jak do sebe patří: volba {{ui:viewMode.explodeAll}} od středu, jinak podél X, Y nebo Z. Podél osy zůstane první díl na místě a ostatní se od něj vzdalují v pořadí, v jakém na sobě leží; u krabičky je to Z, nad ní deska, víko a šrouby. Díly seskupení se posouvají zvlášť, sloučené těleso jako jeden díl. Uložený soubor ukazuje díly tak, jak je nastavil posuvník. Návrh se nemění a každá prezentace začíná na 0 %.

![Režim náhledu: zůstane jen pracovní rovina s mřížkou, pohledová kostka a model, vpravo nahoře tlačítko pro opuštění náhledu.](shot:preview-mode)

## První díl

Jako příklad vytvoříme kvádr s otvorem.

1. V pásu nástrojů klikněte na {{ui:editor.addShape}} a vyberte {{ui:shape.box}}. Tvar bude sledovat ukazatel myši. Kliknutím ho položte na pracovní rovinu.
2. Vpravo nastavte rozměry, například délku 40 mm, šířku 40 mm a výšku 20 mm.
3. Stejným způsobem umístěte doprostřed {{ui:shape.cylinder}} o průměru 14 mm a výšce 30 mm. Musí být vyšší než kvádr, aby jím prošel skrz.
4. Vyberte válec a vpravo zvolte {{ui:inspector.hole}}. Zprůhlední: plné těleso se změnilo na nástroj pro odebírání materiálu.
5. Vyberte oba tvary a klikněte na {{ui:editor.tool.group}}. V kvádru vznikne otvor.

![Válec je nastavený jako výřez a vyčnívá nad kvádr.](shot:hole-before)

![Po sloučení vznikne kvádr s otvorem.](shot:hole-after)

Takto se vytvářejí otvory, drážky i kapsy. Podrobnosti najdete v kapitole [Tělesa a výřezy](chapter:solids-and-holes).

## Novinky od poslední návštěvy

= Otevře seznam novinek v jednotlivých verzích, od nejnovější.

Po aktualizaci se na úvodní stránce zobrazí karta s novinkami od vaší poslední návštěvy. Obsahuje jednotlivá vydání od nejnovějšího. Po delší nepřítomnosti můžete uvnitř karty posouvat seznam. Volba {{ui:whatsNew.earlier}} přidá i starší vydání. Kartu zavřete přes {{ui:whatsNew.dismiss}}; znovu se objeví až po další aktualizaci. Poslední novinky lze kdykoliv otevřít pomocí {{ui:whatsNew.footerLink}} v zápatí úvodní stránky. V editoru otevře stejný seznam tlačítko {{ui:whatsNew.footerLink}} vedle {{ui:editor.guide}} vpravo nahoře nebo vyhledávání příkazů; zůstane otevřený vedle vašeho návrhu, zatímco zkoušíte novinky. Poslední zobrazenou verzi si pamatuje prohlížeč a žádné vaše údaje se přitom neodesílají.

Občas nad ní stojí druhá karta: zpráva od autora layerlingu, například o přestávce, kdy odpovědi trvají déle. Zobrazuje se jen ve dnech, pro které je určena, a {{ui:announcement.hide}} ji skryje. Některé, třeba sváteční přání, první dny zůstávají na místě a skrýt je lze až potom.

Ve vlastní instalaci na počítači nebo serveru obsahuje oznámení o dostupné aktualizaci tlačítko {{ui:update.previewShow}}. Zobrazí změny ještě před instalací. Seznam se načte z GitHubu teprve po stisknutí tlačítka.

## Od modelu k tisku

Hotový díl stáhněte přes {{ui:editor.export}} ve formátu STL nebo 3MF. Otevřete ho ve sliceru, například Bambu Studio, PrusaSlicer, OrcaSlicer nebo Cura. Pokud v nastavení vyberete svou tiskárnu, už během modelování uvidíte, zda se díl vejde na podložku. Více v kapitole [Příprava pro tisk](chapter:printing).

> **Tip:** Pokud znáte Tinkercad, rychle se zorientujete. Podložka, tvary, plná tělesa a výřezy, slučování, zarovnávání i zrcadlení fungují velmi podobně. Navíc máte zejména zkosení a zaoblení hran, vytváření dutin, závity a náčrty. Můžete si přenést i vlastní návrhy z Tinkercadu, viz [Soubory, ukládání a sdílení](chapter:files-and-saving).
