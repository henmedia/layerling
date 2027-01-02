---
title: Časté otázky
summary: Krátké odpovědi na nejčastější otázky o ukládání, velkých modelech, zaobleních, AI a tisku, vždy s cestou k podrobnému vysvětlení.
contents: questions
---

Každá odpověď je krátká a na konci uvádí místo v této příručce, kde je vše vysvětleno podrobně. Vyhledávací pole nahoře najde otázku podle kteréhokoli slova v ní.

## Ukládání a zálohy

### Kde jsou moje návrhy uložené a existuje cloud?

V prohlížeči na vašem vlastním počítači. Neexistuje účet ani cloud, nic se nikam nenahrává a každá změna se ukládá sama. Kdo provozuje layerling na vlastním serveru, může návrhy ukládat také tam do sdílené složky.

Více: [Kde jsou projekty uložené](chapter:files-and-saving#kde-jsou-projekty-ulozene)

### Moje návrhy zmizely. Co se stalo?

Návrhy jsou uložené v jednom prohlížeči na jednom počítači. Zmizí, když se smažou data prohlížeče pro tuto stránku, a v jiném prohlížeči ani na jiném počítači se neobjeví. Chrome to dělá při každém zavření všech oken, i v nainstalované aplikaci, pokud má nastaveno mazat data webů při zavření; vypnete to v `chrome://settings/content/siteData`. Pak se na výchozí hodnoty vrátí i motiv a ostatní nastavení. Safari na Macu, iPhonu a iPadu maže data stránky po sedmi dnech bez návštěvy, pokud layerling není nainstalovaný jako aplikace. Máte-li zálohu, {{ui:dashboard.restoreBackup}} na úvodní stránce vrátí návrhy zpět i se složkami a obrázky. Pokud karta návrhu zůstala, ale jeho obsah zmizel, layerling ho neotevře prázdný, aby se přes něj nic neuložilo; vraťte ho pomocí {{ui:dashboard.restoreBackup}} nebo {{ui:backups.title}}. Pokud návrhy přišly o obsah, {{ui:dashboard.backupAll}} je před zálohováním vyjmenuje a složka záloh zůstane, jak je, aby se starší záloha, která je ještě obsahuje, nepřepsala.

Více: [Vaše návrhy, vaše záloha](chapter:files-and-saving#vase-navrhy-vase-zaloha)

### Jak zálohuji všechno, i automaticky do složky?

{{ui:dashboard.backupAll}} na úvodní stránce zabalí všechny návrhy do jednoho souboru ZIP. Kromě toho layerling sám uchovává dřívější verze každého návrhu a v Chrome a Edge dokáže každou z nich zapsat jako soubor .lyl do složky, kterou si zvolíte. Verze uložené v prohlížeči zmizí spolu s daty prohlížeče, takže nenahrazují ZIP ani složku.

Více: [Dřívější verze](chapter:files-and-saving#drivejsi-verze)

### Proč prohlížeč hlásí, že moje složka záloh obsahuje systémové soubory?

Zpráva pochází od prohlížeče, nikoli od layerlingu, a neznamená, že by s vašimi soubory bylo něco v nepořádku. Chrome a Edge žádné webové stránce neotevřou samotné složky Stažené soubory, Dokumenty ani Plocha, bez ohledu na to, co v nich je. Vytvořte složku uvnitř, například „layerling zálohy“ ve složce Stažené soubory, a zvolte ji v {{ui:backups.folder}}. Ještě bezpečnější je složka na jiném disku nebo synchronizovaná s cloudem, protože přežije i poruchu disku.

Více: [Dřívější verze](chapter:files-and-saving#drivejsi-verze)

### Jak zálohovat do složky na iPhonu nebo iPadu?

Na iPhonu a iPadu předá {{ui:dashboard.backupAll}} soubor ZIP nabídce sdílení. Zvolte v ní „Uložit do Souborů“ a složku, například na iPadu nebo na iCloud Drive. Pokud balení trvá déle, otevře nabídku až klepnutí na {{ui:status.backupShareNow}} ve zprávě, protože Safari k tomu vyžaduje čerstvé klepnutí. Zavřete-li nabídku bez uložení, zpráva nabídne {{ui:status.saveAsDownload}}. Při stahování se Safari ptá, zda soubor stáhnout „na layerling.com“; myslí se tím: z layerling.com.

Více: [Zálohování a předávání](chapter:files-and-saving#backing-up-and-passing-on)

### Soubory z Dropboxu chybí v layerlingu na iPadu. Co dělat?

layerling vidí jen to, co ukazuje aplikace Soubory, protože okno souborů na iPadu je okno systému. Chybí-li tam složky nebo soubory, ačkoli je aplikace Dropbox ukazuje, otevřete na iPadu Dropbox, přejděte do Account → Settings → Files a zvolte „Convert all to classic integration“. Potom otevřete Soubory a podívejte se na Dropbox znovu.

Více: [Zálohování a předávání](chapter:files-and-saving#backing-up-and-passing-on)

### Které záložní soubory ZIP si musím nechat?

Každý ZIP z {{ui:dashboard.backupAll}} obsahuje všechny návrhy tohoto prohlížeče v daném okamžiku, s jejich složkami a vašimi vlastními tvary, takže nejnovější sám vrátí všechno. Starší ZIPy potřebujete jen pro návrh, který jste mezitím smazali, nebo pro starší stav návrhu. Nechat si posledních pár a jeden za měsíc bohatě stačí.

Více: [Zálohování a předávání](chapter:files-and-saving#backing-up-and-passing-on)

### Jak přenesu návrh na jiný počítač nebo do jiného prohlížeče?

V exportním okně ho uložte jako soubor .lyl a tento soubor otevřete na druhém počítači z úvodní stránky. Pro všechny návrhy najednou použijte zde {{ui:dashboard.backupAll}} a tam {{ui:dashboard.restoreBackup}}; návrhy, které už tam jsou, se nepřidají podruhé. Má-li záloha novější verzi návrhu, který tu už je, budete dotázáni: {{ui:backupDiffers.replace}}, nebo {{ui:backupDiffers.copy}}. Tak zůstanou dva počítače sladěné: na jednom {{ui:dashboard.backupAll}}, na druhém {{ui:dashboard.restoreBackup}}.

Více: [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani)

### Co se stane, když smažu data prohlížeče?

Smažou se návrhy uložené v tomto prohlížeči a také dřívější verze, které tam layerling uchovával. Souboru ZIP z {{ui:dashboard.backupAll}}, vašich souborů .lyl ani složky se zálohami na disku se to nedotkne. Nejdřív zálohujte, potom mažte.

Více: [Vaše návrhy, vaše záloha](chapter:files-and-saving#vase-navrhy-vase-zaloha)

### Moje nastavení se nedrží u nových návrhů. Co dělat?

Změny v okně nastavení platí pro otevřený návrh. Aby s nimi začínal každý nový návrh i každý otevřený soubor STL nebo 3MF, stiskněte dole v okně nastavení {{ui:workspace.makeDefault}}; tlačítko pak ukáže {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} ve vlastnostech tvaru si pamatuje jen velikost, nastavení a barvu tohoto druhu tvaru. Soubor .lyl si nese vlastní nastavení; {{ui:workspace.useMyDefault}} dá takovému návrhu to vaše. Na layerling.com je výchozí nastavení uložené v úložišti prohlížeče, takže smazání dat prohlížeče, i při jeho zavření, ho odstraní.

Více: [Okno nastavení](chapter:view-and-workplane#okno-nastaveni)

### Jak použiji díly znovu v jiných návrzích?

Díl, který chcete dávat do mnoha návrhů, uložte mezi {{ui:myShapes.title}}: označte ho, otevřete knihovnu tvarů a klikněte na {{ui:myShapes.saveSelection}}. V každém návrhu ho pak vložíte kliknutím nebo přetažením. Pokud se mají vybrané díly raději stát samostatným návrhem, ze kterého začnete něco nového, použijte {{ui:newFromSelection.command}} (nebo [[Shift]]/[[Ctrl]]+kliknutí na tlačítko plus); otevřený návrh můžete ponechat beze změny, zkopírované díly z něj odstranit nebo nový návrh hned otevřít.

Více: [Vlastní tvary](chapter:shapes#vlastni-tvary), [Nový návrh z výběru](chapter:shapes#novy-navrh-z-vyberu)

### Jak se vrátím k dřívějšímu stavu?

Funkce Zpět se vrací krok za krokem. Prohlížení historie ukazuje pomocí posuvníku každý krok, aniž by návrh měnilo, a z kteréhokoli z nich umí vytvořit nový návrh. Pro stav z dnešního rána nebo z minulého týdne slouží seznam dřívějších verzí: otevře starou verzi jako nový návrh a ten současný nechá tak, jak je.

Více: [Prohlížení historie](chapter:select-and-arrange#prohlizeni-historie) a [Dřívější verze](chapter:files-and-saving#drivejsi-verze)

### Mohou STL a 3MF jít přímo do složky mého projektu? A jak dostanu zase obyčejné stažení?

V Chrome a Edge se první export návrhu zeptá, kam uložit, a další exporty zapisují bez ptaní do stejného souboru. Stejně je to se samotným návrhem (LYL) a [[Ctrl]]+[[S]] ukládá znovu do jeho souboru. Firefox a Safari vždy stahují; v nastavení prohlížeče ale můžete zvolit, aby se u každého souboru ptal, kam ho uložit. Chcete-li pokaždé stažení, zapněte v nastavení {{ui:workspace.stlAsDownload}} pro STL a 3MF a {{ui:workspace.lylAsDownload}} pro návrh.

Více: [Export](chapter:files-and-saving#export) a [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani)

### Dialog pro uložení se zavřel a žádný soubor nevznikl. Proč?

Dialog, který prohlížeč nemohl použít, hlásí stejně jako dialog, který jste zrušili. Zapsat nelze ani soubor, který zablokuje antivirus. Hlášení nahoře pak nabídne {{ui:status.saveAsDownload}}, čímž se soubor uloží mezi stažené soubory. Chcete-li dialog vynechat úplně, zapněte v nastavení {{ui:workspace.lylAsDownload}} a {{ui:workspace.stlAsDownload}}.

Více: [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani)

## Instalace a aktualizace

### Existuje aplikace ke stažení?

layerling se instaluje z prohlížeče: potom má vlastní ikonu a vlastní okno a spustí se i bez sítě. Žádný instalační program ke stažení neexistuje a nebude ani pro Windows, macOS, iOS, iPadOS, Linux ani žádný jiný systém: verze v prohlížeči už běží téměř na každé platformě, verzi pro každý systém by bylo nutné při každé aktualizaci sestavovat znovu, stálo by to peníze a aplikace pro zařízení Apple lze sestavit jen na zařízeních Apple. Takové verze by nepřinesly žádnou výhodu ve výkonu, bezpečnosti ani v čemkoli jiném, spíše naopak: přinesly by zbytečnou zátěž navíc, protože každá by musela dodávat vlastní webový server. Originál najdete jen na layerling.com. **Nestahujte ani nespouštějte instalační program „layerling“ pro žádný systém z žádného jiného webu:** nepochází od layerlingu a může obsahovat škodlivý software. Abyste byli na bezpečné straně, získávejte layerling vždy jen z layerling.com. Pro provoz vlastní kopie je k dispozici rychlé spuštění pro Windows, jedno pro Mac a obraz Docker.

Více: [Instalace jako aplikace](chapter:offline-and-install#instalace-jako-aplikace) a [Vlastní provoz](chapter:offline-and-install#vlastni-provoz)

### Funguje layerling bez internetu?

Ano, po první návštěvě se spustí i bez sítě, nejlépe nainstalovaný jako aplikace – jakmile se na pozadí uloží offline kopie, zůstane v počítači i jádro CAD. Až při potřebě se stahují jen japonské a čínské znaky a obrázky příručky. Z jazyků rozhraní obsahuje offline kopie angličtinu a ty, které zde používáte; jiný jazyk vyberte jednou, dokud jste připojeni, a bude fungovat i offline.

Více: [Instalace jako aplikace](chapter:offline-and-install#instalace-jako-aplikace)

### Jak získám aktualizaci?

Sama. Otevřená stránka si všimne nové verze a ukáže kartu s novinkami; {{ui:newVersion.reload}} nejprve uloží otevřený návrh a potom načte novou verzi. Novější verzi ukáže i úvodní stránka.

Více: [Aktualizace](chapter:offline-and-install#aktualizace)

### Jak spustím layerling na vlastním počítači nebo serveru?

K dispozici je jednořádkový rychlý start pro Windows a Mac, hotový Docker obraz (`henmedia/layerling` na Docker Hubu a `ghcr.io/henmedia/layerling` pro amd64 a arm64) i statický export pro jakýkoli webový server. Statický export patří do kořene adresy (ne do podsložky a neotevírá se přímo z disku); se zapisovatelnou složkou `store` a PHP nabízí i sdílené úložiště návrhů. V Dockeru nebo Node zapíná sdílené úložiště proměnná `LAYERLING_SHARED_PROJECTS_DIR` a místní kopie navíc poskytuje most MCP pro AI nástroje.

Více: [Vlastní provoz](chapter:offline-and-install#vlastni-provoz)

### Moje vlastní kopie skončí s hlášením „JavaScript heap out of memory“. Co teď?

Malému serveru na vašem počítači došla paměť, když připravoval layerling. Stávalo se to na počítačích s přibližně 8 GB paměti; novější verze jí potřebují mnohem méně. Zavřete okno „layerling server“ a spusťte layerling zástupcem „Start layerling“: nejdřív stáhne aktualizaci. Pokud jste si layerling stáhli jako soubor ZIP, stáhněte si aktuální. Než vaše kopie zase poběží, můžete používat layerling.com, které na vašem počítači žádný server nepotřebuje. Návrhy z vlastní kopie se tam neobjeví, protože je prohlížeč uchovává pro každou adresu zvlášť; ztracené nejsou.

Více: [Vlastní provoz](chapter:offline-and-install#vlastni-provoz)

### Které prohlížeče a tablety fungují?

Chrome, Edge, Firefox a Safari, na počítači, tabletu nebo telefonu; 3D zobrazení potřebuje WebGL. Několik věcí umějí jen Chrome a Edge: zapisovat do vašich souborů a složek, složku pro zálohy a otevírání souborů .lyl dvojklikem. Na tabletu dělá prst to, co levé tlačítko myši. Brave umí také zapisovat do vašich souborů a do složky záloh, když otevřete `brave://flags`, nastavíte **File System Access API** na Enabled a Brave restartujete; ve výchozím stavu je to tam vypnuté. Na tabletu otevře dlouhé podržení nabídku pravého tlačítka včetně {{ui:contextMenu.selectMultiple}}, dva prsty přibližují a posouvají pohled a {{ui:camera.touchRotate}} s tlačítkem dotykových úchytů v liště pohledu brání nechtěnému posunutí; Apple Pencil nebo S Pen pracují přesněji než prst. Na iPadu nebo iPhonu nainstalujte layerling přes Sdílet → „Přidat na plochu“, aby sedmidenní pravidlo Safari nesmazalo vaše návrhy.

Více: [Prsty a stylus](chapter:tablet-and-touch#prsty-a-stylus)

### Proč je moje lišta pohledu ve dvou sloupcích?

Protože 3D pohled není na jeden sloupec dost vysoký; ve dvou sloupcích žádné tlačítko nezmizí pod spodním okrajem. Větší ovládací prvky ({{ui:workspace.toolbarSize}}) potřebují víc výšky: v jednom sloupci chce lišta okno prohlížeče vysoké asi 1030 px u středních prvků a asi 1430 px u velkých. Když je zapnuto {{ui:workspace.measureBar}}, je lišta o tři tlačítka kratší a zůstane v jednom sloupci už od asi 920 px (střední) nebo 1270 px (velké).

Více: [Lišta pohledu](chapter:view-and-workplane#the-view-bar)

### Moje 3D myš se nerozpozná nebo se otáčí obráceně. Co s tím?

V Chrome nebo Edge otevřete nastavení, v {{ui:workspace.controls}} klikněte na {{ui:workspace.spaceMouseConnect}} a vyberte zařízení; stačí to udělat jednou. Některé 3D myši prohlížeč najde i jako herní ovladač: layerling si pak takovou myš převezme, jakmile pohnete hlavicí, i bez tohoto kliknutí. Obrácený směr zaškrtnete pod tlačítkem; oba způsoby si zaškrtnuté směry pamatují zvlášť. Přídavná tlačítka myši se nepoužívají. Ve Firefoxu a Safari nebo s 3DxWare, ovladačem od 3Dconnexion, zaškrtněte místo toho {{ui:workspace.spaceMouse3dx}}: 3DxWare pak pohybuje pohledem v každém prohlížeči a tlačítka myši mohou spouštět příkazy layerlingu, nastavené v nastavení 3DxWare. Pohled přitom zůstává vždy vodorovný, takže naklonění hlavice doleva nebo doprava jím nepohybuje.

Více: [Pohyb ve scéně](chapter:view-and-workplane#moving-around)

### Při posouvání pohledu se můj návrh zavře a objeví se úvodní stránka. Proč?

Myš s naklápěcím kolečkem může prohlížeči poslat „Zpět“, když kolečko stisknete trochu do strany. Dokud držíte prostřední tlačítko, layerling Zpět ignoruje. Pokud vás naklonění nebo boční tlačítko přesto vyhodí, otevřete nastavení a v části {{ui:workspace.controls}} vypněte {{ui:workspace.browserBackLeaves}}.

Více: [Pohyb ve scéně](chapter:view-and-workplane#moving-around)

### Klik na Shora na orientační krychli otočí celý můj návrh. Proč?

Shora vždy otočí pohled tak, aby přední strana desky byla dole. Pokud jste se předtím dívali zezadu nebo z boku, návrh se kvůli tomu otočí. Chcete-li, aby pohled zůstal otočený, jak je, otevřete nastavení a v části {{ui:workspace.appearance}} zapněte {{ui:workspace.viewCubeKeepsTurn}}: Shora a Zdola i klávesy [[5]] a [[6]] se pak podívají přímo dolů nebo nahoru a ponechají otočení, zaokrouhlené na nejbližší čtvrtotáčku.

Více: [Vzhled: pohled](chapter:view-and-workplane#appearance-the-view)

### Kliknutí na stranu orientační krychle pohled zamkne. Jak jím volně otáčet?

Se zapnutou volbou {{ui:workspace.viewCubeLocksSideView}} (na začátku je vypnutá) kliknutí na stranu orientační krychle nebo klávesy [[1]] až [[6]] podrží pohled naplocho na této straně, dokud jej neuvolníte klávesou [[Esc]], zámkem na krychli nebo stejným kliknutím. Chcete-li pohledem hned volně otáčet, otevřete nastavení a v části {{ui:workspace.appearance}} vypněte {{ui:workspace.viewCubeLocksSideView}}. Platí pro všechny návrhy v tomto prohlížeči.

Více: [Vzhled: pohled](chapter:view-and-workplane#appearance-the-view)

### Proč dvě zarovnané plochy blikají, nebo jak poznám, že leží ve stejné rovině?

Otevřete nastavení a pod {{ui:workspace.appearance}} najděte {{ui:workspace.flushFaces}}. Ve výchozím stavu je zvoleno {{ui:workspace.flushFacesHatch}}, které brání blikání zarovnaných ploch a klidně diagonálně vyšrafuje překrývající se rovinné plochy vybraných těles vůči ostatním viditelným tělesům (velmi jemné sítě nad 20 000 trojúhelníků se přeskakují). Pokud dáváte přednost klidnému zobrazení bez jakýchkoli značek, zvolte {{ui:workspace.flushFacesCalm}}, nebo {{ui:workspace.flushFacesFlicker}} pro návrat k dřívějšímu blikání (které se liší podle grafické karty a prohlížeče).

Více: [Vzhled: šipky os a hrany](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Rozměry nebo úchyty zakrývají můj malý díl. Jak je skryju?

[[Q]] skryje rozměry a [[Shift+Q]] úchyty kolem výběru; stejná klávesa je vrátí. Šipky a tažení fungují dál a podržením [[V]] se na chvíli ukáže všechno. Když má zmizet víc, třeba mřížka nebo vodicí čáry, použijte {{ui:detail.title}} v liště zobrazení.

Více: [Úroveň detailů](chapter:view-and-workplane#uroven-detailu)

### Jak posunu tvar pomocí šipek svisle nahoru nebo dolů?

Vyberte tvar a stiskněte [[Ctrl]]+[[↑]] nebo [[Ctrl]]+[[↓]] (na Macu [[Cmd]]), čímž ho zvednete nebo spustíte bez ohledu na pohled. Na základní podložce se pohybuje svisle nahoru a dolů; na pracovní rovině, kterou jste položili, se pohybuje kolmo k této rovině. Šipky bez [[Ctrl]] posouvají tvar po pracovní rovině a řídí se pohledem: [[↑]] vždy posouvá směrem od vás. Při pohledu shora (orientační krychle vlevo nahoře, „Shora“) přesně odpovídají směrům na obrazovce.

Více: [Posouvání klávesnicí](chapter:shapes#posouvani-klavesnici)

### Mohu přesunout panely nástrojů nebo nabídky na druhý monitor?

Ne. Protože layerling běží v prohlížeči a ne jako nativní desktopová aplikace, prohlížeče nedovolují přetahovat panely mimo okno prohlížeče na jinou obrazovku a omezují vyskakovací i samostatná okna, protože bývají zneužívána – navíc se každý prohlížeč chová jinak. Přesunutí interaktivních nabídek do samostatných oken prohlížeče by také narušilo přetahování tvarů na pracovní plochu, odvádělo by fokus klávesnice od klávesových zkratek a přinášelo chyby závislé na prohlížeči. Pro dva monitory použijte {{ui:camera.secondView}} na liště pohledu, které otevře druhý 3D pohled na návrh ve vlastním okně; uvnitř hlavního okna lze panely nástrojů libovolně přesouvat nebo sbalit, aby zůstalo místo pro pracovní plochu.

Více: [Druhý pohled ve vlastním okně](chapter:view-and-workplane#druhy-pohled-ve-vlastnim-okne)

## AI

### Jak AI nastavím nejsnáze?

Dejte AI, která umí pracovat na vašem počítači, adresu `https://github.com/henmedia/layerling` a požádejte ji, aby vám nastavila layerling s jeho MCP serverem. Potřebuje k tomu program, například záložku Code v aplikaci Claude, Claude Code, Codex, Antigravity nebo Grok Build. Pro Windows a Mac najdete v příručce také jednotlivé kroky.

Více: [Krok za krokem pro začátečníky](chapter:ai-with-mcp#krok-za-krokem-pro-zacatecniky)

### Proč se AI nedostane na layerling.com?

Most mezi AI a editorem existuje jen v kopii layerlingu, která běží na vašem vlastním počítači. Na layerling.com je vždy vypnutý a chat v prohlížeči nic nainstalovat nemůže. AI tedy potřebuje lokálně spuštěný layerling a program, který umí MCP.

Více: [Nastavení](chapter:ai-with-mcp#nastaveni)

### Je nainstalovaná aplikace lokální kopie?

Ne, pokud jste ji nainstalovali z layerling.com: pořád je to layerling.com ve vlastním okně, i když se spustí i bez internetu. U lokální kopie běží na vašem počítači malý server a přes něj AI komunikuje s editorem pomocí MCP; webová aplikace takový server nemá. Po rychlém startu běží vaše vlastní kopie na `http://127.0.0.1:3000/`.

Více: [Nastavení](chapter:ai-with-mcp#nastaveni)

### Která AI funguje a kolik to stojí?

Jakýkoli program, který umí MCP; příručka popisuje Claude, Codex, Antigravity a Grok Build. Chat na webu nebo v mobilní aplikaci se k layerlingu nedostane, protože na vašem počítači nemůže nic spustit. Samotný layerling nic nestojí. Cenu AI určuje její poskytovatel: například záložka Code v aplikaci Claude je součástí placených tarifů Claude.

Více: [Nastavení](chapter:ai-with-mcp#nastaveni)

### Gemini CLI už nefunguje – co teď?

Od června 2026 Google nedovoluje používat Gemini CLI s osobními účty. Použijte místo něj Google Antigravity, aplikaci nebo její nástroj příkazového řádku `agy`: skill layerlingu najde ve složce projektu sám a MCP server se zapisuje do jeho globální konfigurace.

Více: [Antigravity](chapter:ai-with-mcp#antigravity)

### Jak se aktualizuje moje vlastní kopie?

Když ji spouštíte zástupcem „Start layerling“, při každém spuštění si stáhne nejnovější verzi, včetně MCP serveru. Pokud byla spuštěna jinak, například AI příkazem `npm run dev`, zůstane, jak je: spouštějte ji od té doby zástupcem, nebo požádejte AI, aby layerling aktualizovala (`git pull` a `npm install`) a znovu spustila. Potom restartujte i AI klienta, aby viděl nové nástroje. Dokud layerling běží, zástupce ho jen znovu otevře: nejdřív zavřete okno „layerling server“. Okno, které zástupce otevře, řekne, zda aktualizoval, nebo proč aktualizaci přeskočil, třeba protože se ve složce změnily soubory. Chcete-li verzi ponechat a neaktualizovat, vytvořte ve složce layerling prázdný soubor s názvem no-update.txt; smažte ho a aktualizace se vrátí. Soubor zip z poznámek k vydání nepotřebujete.

Více: [Nastavení](chapter:ai-with-mcp#nastaveni)

### Jaká data jdou k poskytovateli AI?

To, co AI čte: objekty otevřeného návrhu a snímky zobrazení, které pořídí. Jdou k poskytovateli vašeho AI programu stejně jako cokoli jiného, co tam napíšete. Samotný most běží na vašem počítači a bez AI z něj nic neodchází.

Více: [Co AI dokáže](chapter:ai-with-mcp#co-ai-dokaze)

## Paměť, rychlost a historie

### Proč se layerling s mým STL zpomaluje?

STL je síť z trojúhelníků a velmi velká síť editor zpomaluje, zabírá hodně paměti a zpomaluje ukládání. layerling to po importu oznámí od 400 000 trojúhelníků v jedné síti nebo od milionu v celém návrhu. Nejprve síť zjednodušte, importujte jen díly, které potřebujete, nebo díl postavte z vlastních tvarů layerlingu.

Více: [Velké sítě](chapter:files-and-saving#velke-site)

### Proč povrchové textury trvají dlouho nebo zpomalují návrh?

{{ui:inspector.surfaceTexture}} rozdělí těleso na hustou síť trojúhelníků (až 600 000 trojúhelníků) a každý krok historie drží kopii této sítě v paměti. Nanášejte texturu jen na viditelné plochy pomocí {{ui:inspector.surfaceFacesPick}} (ostatní plochy si nechají málo trojúhelníků), zvolte hrubší {{ui:inspector.surfaceSpacing}} nebo nižší {{ui:inspector.surfaceDetail}} a texturu přidávejte až na konec po řezech a zaobleních. Pro plynulý 3D pohled zapněte v nastavení {{ui:workspace.fastMode}}.

Více: [Povrchová textura](chapter:shapes#povrchova-textura)

### Proč v mé historii chybí kroky?

Zkracují ji dvě věci. Nastavení {{ui:workspace.savedHistory}} uchovává 100 kroků na návrh, pokud ho nezměníte, a starší se zahazují. A když je návrh příliš velký na to, aby se uložil s celou historií, layerling ho uloží s polovinou kroků, potom znovu s polovinou, a řekne vám to. Samotný návrh se vždy uloží celý.

Více: [Uložená historie](chapter:view-and-workplane#ulozena-historie)

### Co dělat, když je úložiště prohlížeče plné?

Nezavírejte kartu ani ji nenačítejte znovu: vaše nejnovější změny jsou jen v ní. Nejprve si uschovejte kopii exportem do .lyl. Červené hlášení v editoru má k tomu tlačítko {{ui:notice.designNotSavedSaveCopy}}: stáhne návrh tak, jak je teď, bez historie, a funguje to i při plném úložišti. Potom uvolněte místo: smažte kroky v prohlížení historie, odstraňte návrhy, které už nepotřebujete, nebo je zálohujte a smažte.

Více: [Vaše návrhy, vaše záloha](chapter:files-and-saving#vase-navrhy-vase-zaloha)

### Návrh se neukládá, i když je úložiště skoro prázdné. Co teď?

Prohlížeč má často nastaveno mazat data webů při zavření: pak dá webu layerling.com jen asi 300 MB, i když hlásí mnohem více volného místa, po zaplnění odmítá ukládat a při zavření všech oken může smazat i vaše návrhy. Nejprve si uschovejte návrhy: tento exportem do .lyl, ostatní pomocí {{ui:dashboard.backupAll}} na úvodní stránce. Pak webům povolte ukládat data do vašeho zařízení (v Chrome pod `chrome://settings/content/siteData`; platí to i pro nainstalovanou aplikaci). Teprve když to nebyla příčina, smažte v nastavení prohlížeče data webu layerling.com (v Chrome pod `chrome://settings/content/all`), znovu otevřete layerling a vše vraťte pomocí {{ui:dashboard.restoreBackup}}. Pokud se hlášení vrátí, zkontrolujte, kolik místa zbývá na disku. Červené hlášení lze šipkou vpravo nahoře sbalit do malého pruhu a přesunout za jeho záhlaví.

Více: [Vaše návrhy, vaše záloha](chapter:files-and-saving#vase-navrhy-vase-zaloha)

### Jak velký může být návrh?

Jedno číslo neexistuje; záleží na tom, kde návrh leží. V prohlížeči určuje hranici prohlížeč, ne layerling: Chrome a Edge dovolí stránce až 60 % disku, obvykle mnoho gigabajtů pro všechny návrhy dohromady. Jeden návrh, jako .lyl nebo uložený vcelku, může mít zabalený až 512 MB a rozbalený až 1 GB, jedna importovaná síť až zhruba 3,3 milionu trojúhelníků. Se serverovým úložištěm na vlastním serveru je to také 512 MB na návrh. Velký bývá návrh hlavně kvůli historii, protože každý krok si drží své sítě. Malý pruh dole uprostřed okna ukazuje, jak blízko tomu váš návrh je: plní se od zelené přes žlutou a oranžovou po červenou, po najetí ukáže velikost historie a zaplnění úložiště prohlížeče a kliknutím otevřete kroky historie s jejich velikostí.

Více: [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani)

### Můj návrh je příliš velký na uložení. Co teď?

Jeho historie a sítě dohromady zabírají příliš mnoho místa. Limit je 64 MB pro data projektu jako prostý text před zabalením; nejde o velikost souboru na disku, který může mít zabalený až 512 MB. Text se musí načíst do karty prohlížeče v jednom kuse a převést na objekty, což v paměti zabere násobek jeho velikosti, a karta dostane jen několik GB bez ohledu na to, kolik RAM počítač má. Než to layerling oznámí, už to zkusil s menším počtem kroků historie. Smažte historii v prohlížení historie, zjednodušte největší importované sítě nebo uložte .lyl jen s aktuálním stavem. Červené upozornění v editoru má tlačítko {{ui:historyView.delete}}, takže kvůli tomu nemusíte otevírat zobrazení historie. Pokud zpráva říká, že je příliš velký jeden objekt, je jediná síť nebo importovaný soubor víc, než soubor projektu pojme: pak nepřekáží historie a pomůže jen tuto síť zjednodušit nebo objekt odebrat.

Více: [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani) a [Zjednodušení importované sítě](chapter:files-and-saving#zjednoduseni-importovane-site)

### Prohlížeči došla paměť. Co pomůže?

To se stává u sítí s miliony trojúhelníků, kdy jeden krok potřebuje víc paměti, než karta prohlížeče dostane. Snižte počet trojúhelníků importovaných sítí pomocí {{ui:editor.tool.simplify}}, zavřete ostatní karty a zkuste to znovu. Stane-li se to při ukládání, pomůže také kratší historie. Červené upozornění v editoru k tomu nabízí {{ui:historyView.delete}}.

Více: [Velké sítě](chapter:files-and-saving#velke-site)

### Návrh se otevírá velmi pomalu nebo vůbec. Co mohu dělat?

Většinou velmi narostla jeho historie kroků zpět. {{ui:dashboard.openWithoutHistory}} v nabídce návrhu na úvodní stránce načte jen aktuální stav; dřívější kroky přitom natrvalo smaže, takže pokud si je chcete ponechat, návrh nejdřív zálohujte. Dřívější verze ze záloh se otevře jako nový návrh.

Více: [Zálohování a předávání](chapter:files-and-saving#zalohovani-a-predavani)

### layerling se seká. Která nastavení pomohou?

{{ui:workspace.fastMode}} v nastavení vypne stíny, linie hran na všech tělesech a setrvačnost kamery a kreslí zobrazení jen v rozlišení obrazovky. Zkontrolujte, zda prohlížeč používá grafickou kartu: na stránce `chrome://gpu` nebo `edge://gpu` má být u WebGL „Hardware accelerated“. Druhou častou příčinou jsou velké importované sítě.

Více: [Když je layerling pomalý](chapter:view-and-workplane#kdyz-je-layerling-pomaly)

### Editor stojí nebo dlouho počítá. Čekat, nebo načíst znovu?

Nejdřív počkejte. Řezy, sloučení a práce s hranami se počítají na pozadí a po tu dobu se zobrazuje {{ui:status.computing}}; dlouhé úlohy, například vydlabání, se samy ukončí s hlášením a nic nezmění. Pokud se muselo restartovat jádro CAD, hlášení to uvede a stránku není třeba načítat znovu. Opětovné načtení je bezpečné, protože každá změna se ukládá sama, s jednou výjimkou: dokud je zobrazené červené upozornění {{ui:notice.designNotSavedTitle}}, nejdřív exportujte .lyl.

Více: [Když je layerling pomalý](chapter:view-and-workplane#kdyz-je-layerling-pomaly)

### layerling hlásí, že se nepodařilo načíst jeho část. Co teď?

Některý soubor programu nedorazil, nebo je jeho kopie ve vašem počítači poškozená. Vašich uložených návrhů se to netýká. S připojením k internetu se vraťte na úvodní stránku a otevřete návrh znovu: poškozený soubor si pak layerling sám stáhne ze serveru. Pokud hlášení zůstane, layerling úplně zavřete a za několik minut ho spusťte znovu. Nemažte kvůli tomu data prohlížeče: smazaly by se i vaše návrhy.

Více: [Aktualizace](chapter:offline-and-install#aktualizace)

### 3D zobrazení zůstává prázdné, nebo hlášení říká, že se nepodařilo spustit. Co teď?

Prohlížeč nedokázal spustit WebGL, které vykresluje 3D zobrazení. Příčina je v prohlížeči nebo ovladači grafické karty, ne ve vašem návrhu, a vaše uložené návrhy se nesmažou. Zavřete ostatní karty s 3D obsahem a restartujte prohlížeč, zapněte hardwarovou akceleraci, povolte WebGL, pokud ho blokuje nastavení soukromí nebo rozšíření, a aktualizujte prohlížeč i ovladač grafické karty. Rychlou zkouškou je jiný prohlížeč.

Více: [Když je layerling pomalý](chapter:view-and-workplane#kdyz-je-layerling-pomaly)

## Importované modely

### Přecházím z jiného CAD programu: jaké soubory mohu importovat a co se přenese?

Pokud váš CAD program umí export STEP, použijte jej: STEP přináší přesnou CAD geometrii (zaoblení, zkosení i oblé plochy fungují čistě), názvy dílů, barvy a sestavy jako vnořené svazky. STL, OBJ a 3MF se načtou jako sítě trojúhelníků (3MF a OBJ s `.mtl` nebo ZIPem zachovají barvy a plochy obarvené ve sliceru zůstanou obarvené); u technických sítí obnoví přesné plochy {{ui:editor.tool.makeExact}}. Pro 2D obrysy načte DXF uzavřené tvary vysoké 4 mm se samostatnými otvory a skutečnými oblouky, SVG jako upravitelný 4mm náčrtový objekt a obrázky PNG/JPG převede na náčrt.

Více: [Import](chapter:files-and-saving#import)

### „Zjednodušit polygonovou síť“, nebo „Udělat přesným“: co zvolit?

{{ui:editor.tool.simplify}} ponechá jen část trojúhelníků, takže se těžký model odlehčí; zůstane sítí. {{ui:editor.tool.makeExact}} znovu postaví model složený z rovin, válců, kuželů a koulí jako skutečné těleso CAD, takže zaoblení a zkosení sledují čisté hrany a export STEP obsahuje skutečné plochy. Přijme až 400 000 trojúhelníků; figurka nebo sken zůstane sítí. U velkého technického dílu: nejprve zjednodušte se zapnutým {{ui:simplify.keepEdges}}, potom ho udělejte přesným.

Více: [Zjednodušení importované sítě](chapter:files-and-saving#zjednoduseni-importovane-site) a [Převod importované sítě na přesné těleso](chapter:files-and-saving#prevod-importovane-site-na-presne-teleso)

### Moje síť má na řezání příliš mnoho trojúhelníků. Je to pevný limit?

Ne. 250 000 trojúhelníků je jen výchozí hodnota pro řezání importovaných sítí, aby se pomalejší počítače nezasekly. Uložte návrh a pak v hlášení klikněte na tlačítko, které limit zvýší; po slučování hned sloučí znovu. Hodnotu {{ui:workspace.booleanTriangleLimit}} můžete nastavit i sami, v nastavení v části {{ui:workspace.appearance}}, až do 5 milionů. Na rychlém počítači trvá otvor v síti s 600 000 trojúhelníky několik sekund; u 2 milionů to může být 20 sekund i více a několik GB paměti. Pokud je to na váš počítač moc, nejprve síť zmenšete pomocí {{ui:editor.tool.simplify}}.

Často není třeba slučovat vůbec: výřez, který necháte nesloučený, export odečte od každého tělesa zvlášť. Je to rychlejší a vícebarevný model, například litofanie, si zachová své barevné vrstvy, které by sloučení spojilo do jednoho tělesa. Pokud export přesto trvá dlouho a tělesa se jen dotýkají, zaškrtněte v okně exportu {{ui:export.keepOverlaps}}.

Více: [Zjednodušení importované sítě](chapter:files-and-saving#zjednoduseni-importovane-site)

### Proč se řez nezdaří, nebo proč moje síť „není uzavřená“?

Těleso lze řezat jen tehdy, když je jeho povrch uzavřený. Má-li importovaná síť mezery, layerling uvede název dílu a počet otevřených hran a díl vynechá. Malé díry uzavře sám; větší je třeba opravit v programu, ze kterého model pochází, nebo v nástroji na opravu sítí. Kontrola tisku ukáže, které těleso je otevřené.

Více: [Kontrola tisku](chapter:printing#kontrola-tisku)

### Jak správně importuji SVG?

SVG se vloží jako těleso z náčrtu o výšce 4 mm a jeho body lze upravovat v režimu náčrtu. Před importem zadejte v importním okně šířku v milimetrech; bez čísla si ponechá vlastní velikost. Obrys, který kříží sám sebe, se vloží s mezerou tam, kde se sám překrývá, jako střed pěticípé hvězdy nakreslené jedním tahem; tvar, ze kterého nelze sestavit těleso, se vynechá a započítá. V kreslicím programu pak spojte části, uzavřete obrysy a importujte znovu. Když se obrysy nedají sestavit do přesného tělesa, načte se SVG jako síť a editor to oznámí: síť nemá nastavení výplně ani {{ui:nameTag.makeLayers}}. Text nejdřív v kreslicím programu převeďte na křivky: písmena, která zůstala textem, se nenačtou.

Více: [Import](chapter:files-and-saving#import)

### Jak získám obrys nebo siluetu vícebarevného SVG?

Vícebarevné SVG se načte jako jedno těleso pro každou barvu, takže jeho výplň nejde nastavit všem najednou. Vyberte všechny jeho části a klikněte na {{ui:camera.sketchFromOutline}} v liště zobrazení: jejich společný obrys při pohledu shora se stane novým náčrtem a {{ui:sketch.finishSketch}} z něj udělá těleso. V jeho vlastnostech {{ui:prop.sketchSilhouette}} vynechá otvory a {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} z něj udělá vnější čáru. Barevné části zůstanou, jak jsou.

Více: [Výplň a silueta](chapter:sketches#vypln-a-silueta)

### Jak udělám dutý importovaný model plný?

Model exportovaný se stěnou a prázdným vnitřkem se skládá ze dvou povrchů: vnější a vnitřní skořepiny. Patří k sobě, takže {{ui:inspector.separateParts}} je od sebe neoddělí. Vložte do modelu jednoduchý tvar, třeba kvádr nebo kouli, tak, aby zakryl celý prázdný vnitřek a nevyčníval ze stěny, vyberte obojí a klikněte na {{ui:editor.tool.group}}: model je pak plný.

Více: [Sloučení](chapter:solids-and-holes#slouceni)

### Mohu vyhladit síť nebo posouvat jednotlivé body?

Ne. layerling je určen pro přesná tělesa, a proto nemá nástroj, kterým by se povrch vyhlazoval, modeloval nebo by se táhly jednotlivé body. Sken nebo figurku vyhlaďte před importem v MeshLabu nebo Blenderu. Místo na dílu se tu přesto dá opravit: {{ui:editor.tool.deleteFace}} odebere hrbolek nebo zaoblení z tělesa s přesnými plochami, {{ui:faceTool.title}} vysune rovnou plochu ven nebo dovnitř a {{ui:editor.tool.hull}} přes dva malé kvádry, jeden na každé straně schodu, schod vyplní. Co vyčnívá, odříznete tvarem nastaveným na {{ui:inspector.hole}}.

Více: [Mazání ploch](chapter:edges-and-hollowing#mazani-ploch) a [Vysunutí plochy ven nebo dovnitř](chapter:select-and-arrange#vysunuti-plochy-ven-nebo-dovnitr)

## Zaoblení a zkosení

### Jak zaoblím rohy kvádru nebo desky?

Pro nový díl vezměte {{ui:shape.roundedBox}} z {{ui:library.section.basic}}, nebo {{ui:shape.box}}, který se jím stane, jakmile ho zaoblíte. {{ui:prop.cornerFillet}} ve vlastnostech, nebo bod na modelu, nastaví poloměr čtyř svislých rohů, a ty zůstanou kulaté, i když změníte velikost. {{ui:prop.topBottomFillet}} zaoblí i horní a dolní hrany; pro plochou desku ho nechte na 0. U tělesa, které už existuje, ho vyberte, klikněte na {{ui:editor.tool.fillet}}, pak na {{ui:edge.verticalEdges}}, nastavte velikost a klikněte na {{ui:edge.apply}}.

Více: [Zkosení a zaoblení hran](chapter:edges-and-hollowing#zkoseni-a-zaobleni-hran)

### Proč nelze použít zaoblení?

Většinou je pro dané místo příliš velké: zasáhlo by do sousedních ploch, nebo se hrana ohýbá těsněji, než je poloměr. Často stačí o jeden nebo dva milimetry méně a v ostrých úhlech potřebuje zaoblení víc místa, než by poloměr napovídal. Pokud hrany nelze zaoblit společně, vezměte jich najednou méně; hrana, která překáží, se vykreslí červeně. {{ui:edge.findLargest}} najde velikost za vás.

Na vnější hrany existuje i oklika: vytvořte jednoduchý tvar se stejným obrysem a stejnými rozměry, například kvádr nebo kapsli, zkoste nebo zaoblete ho, položte ho přesně přes svůj díl, vyberte oba a klikněte na {{ui:editor.tool.intersect}}. Zůstane jen to, co mají oba společné, takže váš díl dostane stejné hrany. Tímto způsobem lze materiál jen ubírat.

Více: [Zkosení a zaoblení hran](chapter:edges-and-hollowing#zkoseni-a-zaobleni-hran)

### Proč po změně náčrtu zmizela moje zaoblení?

Když náčrt přes {{ui:inspector.editSketch}} změníte, těleso se postaví znovu a má nové hrany. layerling znovu použije zaoblení a zkosení na hrany, které leží tam, kde ležely ty staré, pokud má těleso stejný počet hran jako předtím. Je-li v něm o roh víc nebo méně, vynechají se a hlášení uvede, kolik jich je. Funkce Zpět všechno vrátí.

Více: [Vytvoření tělesa](chapter:sketches#vytvoreni-telesa)

### Proč nemohu vybrat některé hrany importovaného modelu?

STL, OBJ a 3MF přinášejí jen trojúhelníky a nástroje pro hrany pracují se sítěmi do 4 000 trojúhelníků. {{ui:editor.tool.makeExact}} udělá z technického dílu skutečné těleso CAD, na kterém má otvor jeden kulatý okraj, který může zaoblení sledovat. Soubor STEP přináší přesnou geometrii od začátku.

Více: [Převod importované sítě na přesné těleso](chapter:files-and-saving#prevod-importovane-site-na-presne-teleso)

### Jak zkosím nebo zaoblím otvory na tělese s povrchovou texturou nebo hustou sítí?

{{ui:inspector.surfaceTexture}} promění tvar v hustou trojúhelníkovou síť nad hranicí 4 000 trojúhelníků nástrojů {{ui:editor.tool.chamfer}} a {{ui:editor.tool.fillet}} a {{ui:editor.tool.simplify}} pod 4 000 trojúhelníků by zničilo jemné drážky či vzory. Naneste proto texturu až nakonec: zrušte sloučení, kliknutím na {{ui:inspector.surfaceRemove}} ([[Alt+X]]) vraťte hladký přesný tvar, slučte jej s otvory, upravte okraje pomocí {{ui:editor.tool.chamfer}} nebo {{ui:editor.tool.fillet}} a teprve na závěr znovu použijte {{ui:inspector.surfaceTexture}} (nechte {{ui:inspector.surfaceInside}} vypnuté nebo přes {{ui:inspector.surfaceFacesPick}} vyberte jen vnější stěny). U importované sítě STL vložte {{ui:shape.cylinder}} jako díru zarovnanou s ústím otvoru, nastavte výšku na velikost zkosení, pod {{ui:inspector.taper}} zapněte {{ui:inspector.keepProportions}}, zvětšete {{ui:prop.topWidth}} oproti {{ui:prop.bottomWidth}} o dvojnásobek zkosení a slučte – tím vyříznete čisté 45° zkosení přímo do sítě.

Více: [Povrchová textura](chapter:shapes#povrchova-textura) a [Zkosení a zaoblení hran](chapter:edges-and-hollowing#zkoseni-a-zaobleni-hran)

## Sloučení, otvory a rozměry

### Proč se z otvorů stanou ovály, když natáhnu sloučení?

Sloučení, jehož velikost měníte, natáhne všechno uvnitř, jako by bylo nakreslené na gumě. V nastavení sloučení zvolte u položky {{ui:inspector.groupResize}} možnost {{ui:inspector.groupResizeKeepParts}}: díly, které sahají přes celé sloučení, se natáhnou, a otvory a malé díly si ponechají velikost i vzdálenost od bližší strany.

Více: [Změna velikosti sloučení: výřezy a malé díly zůstanou](chapter:solids-and-holes#zmena-velikosti-slouceni-vyrezy-a-male-dily-zustanou)

### Proč se rybinový spoj zvětší, když z něj udělám výřez?

Aby do něj zapadla druhá polovina: jako výřez je {{ui:shape.dovetail}} na každé straně větší o hodnotu {{ui:prop.dovetailClearance}}, zpočátku 0,2 mm. Zobrazená šířka a délka zůstávají stejné jako u tělesa. Stejně se chová {{ui:shape.profileBar}}. Pokud potřebujete jen lichoběžník, nastavte {{ui:prop.dovetailClearance}} na 0 a výřez bude přesně stejně velký jako těleso. Je-li díl ve sloučení, otevřete ho pomocí {{ui:group.edit}} a díl vyberte.

Více: [Rybinový spoj](chapter:threads-and-mechanics#rybinovy-spoj)

### Jak při dělení otočím rybinové spoje?

V nastavení rybiny, ne pomocí roviny: při volbě {{ui:split.connectors.dovetail}} vypněte {{ui:split.dovetailAutoTurn}} a nastavte {{ui:split.dovetailTurn}}. Hodnota 0 vede pera podélně, 90 napříč a úhel mezi nimi je o tolik otočí. {{ui:split.connectorCount}} určuje, kolik per stojí vedle sebe. Otočení celého návrhu nepomůže, protože automatický směr se řídí plochou řezu.

Více: [Rozdělení](chapter:solids-and-holes#rozdeleni)

### Proč můj závit zůstává stejně velký, když zvětším skupinu?

Závit v desce nebo bez kulaté stěny kolem sebe si zachová velikost, aby šroub dál seděl. Závit na stěně kulatého tělesa, například dózy nebo víčka, roste v průměru spolu s ním, když skupinu zvětšíte stejně v obou směrech napříč osou. Jeho stoupání zůstává stejné. Změňte velikost obou polovin (dózy i víčka) stejně, aby k sobě dál pasovaly. Chcete-li průměr nastavit ručně, otevřete skupinu nebo ji zrušte, vyberte závit a zadejte průměr. S prstencem roste i závitový otvor vyříznutý přímo do tenkého kulatého prstence bez vlastního vrtání.

Více: [Změna velikosti sloučení: výřezy a malé díly zůstanou](chapter:solids-and-holes#zmena-velikosti-slouceni-vyrezy-a-male-dily-zustanou)

### Proč má můj závitový otvor menší rozměr, než jaký jsem zadal?

Šířka zobrazená u závitového otvoru v pohledu zahrnuje zkosení u ústí, které je širší než samotný závit. Když tam zadáte 97,5 mm, vyjde závit se stoupáním 2 mm asi na 95,3 mm a trochu se změní i stoupání. Zadejte rozměr raději do pole {{ui:prop.diameter}} v panelu vlastností, u otvoru i u příslušného šroubu, a v poli {{ui:prop.pitch}} nastavte u obou stejnou hodnotu. Hodnota {{ui:prop.clearance}} se pak k otvoru přičte a rozšíří ho, nikdy ho nezmenší. Při měření přes hroty závitu je každý závitový otvor užší než jeho průměr. Je-li otvor na jednom konci užší než na druhém, je závit kuželový, často ještě z velikosti trubky NPT, jejíž rozměry se později změnily. Klikněte ve vlastnostech na {{ui:inspector.threadMakeStraight}}, u otvoru i u šroubu. Hodnota {{ui:prop.clearance}} platí jen pro typ {{ui:thread.bore}}: {{ui:thread.rod}} použitá jako otvor nemá žádnou vůli. Řádek pod polem {{ui:prop.diameter}} ukazuje obě šířky a {{ui:thread.counterpart}} přidá pasující díl i s vůlí.

Více: [Závity pro 3D tisk](chapter:threads-and-mechanics#zavity-pro-3d-tisk)

### Proč zůstává můj válec kulatý, když táhnu za jednu stranu?

Válec má jen jeden průměr, takže každé táhlo mění obě strany zároveň, ať je {{ui:inspector.keepProportions}} zapnuté, nebo ne. Pro ovál vyberte válec a ve vlastnostech klikněte na {{ui:inspector.makeEllipse}}: stane se z něj {{ui:shape.ellipse}}, stejné těleso, jehož délku a šířku pak nastavíte zvlášť. Válec se zkosením, zaoblením nebo stěnou, obtočený, zkrácený na dílek či sloučený, ani válec již převedený na síť takto změnit nelze; pro ně rovnou použijte {{ui:shape.ellipse}}.

Více: [Nastavení tvaru](chapter:shapes#nastaveni-tvaru)

### Při otáčení kolečkem myši se mění velikost dílu. Jak tomu zabráním?

Jakmile kliknete do číselného pole, kolečko myši mění jeho hodnotu, dokud je ukazatel nad polem, s [[Ctrl]] po malých krocích. Po zadání klikněte na prázdné místo a pole už nereaguje. Chcete-li velikost chránit trvale, vyberte díl a klikněte na štít nahoře v nastavení ({{ui:contextMenu.lockShape}}) nebo stiskněte [[Ctrl]]+[[Shift]]+[[L]]: díl lze dál přesouvat, otáčet a slučovat, ale velikost si zachová. Stejným kliknutím nebo zkratkou ho odemknete. [[Ctrl]] (na Macu [[Cmd]]) s kolečkem myši v editoru nikde nemění přiblížení stránky prohlížeče; pro přiblížení samotné stránky použijte [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] a [[Ctrl]]+[[0]].

Více: [Výběr](chapter:select-and-arrange#selecting)

### Proč se sloučení nezdaří, nebo proč má výsledek mezery?

Buď některý díl není uzavřený, a hlášení ho jmenuje, nebo se dva díly téměř setkávají, ale ve skutečnosti se nedotýkají. Sloučení zrušte, díly přesně zarovnejte nebo trochu změňte některý rozměr či polohu a slučte znovu. Velmi husté sítě nad limitem pro řezání importovaných sítí se nespojí vůbec.

Více: [Sloučení](chapter:solids-and-holes#slouceni)

### Proč při sloučení zmizel některý díl?

Ve skupině otvory vyřezávají každé plné těleso v ní, kterého se dotýkají. Díl, který patří dovnitř otvoru, třeba pouzdro do díry, se vyřízne také, když sloučíte všechno najednou. Skupinu znovu rozeberte pomocí [[Ctrl]]+[[Shift]]+[[G]], nejprve slučte těleso s jeho otvory, pak vyberte tuto skupinu spolu s dílem a slučte znovu. Otvory první skupiny pak řežou jen to, co je v ní.

Více: [Sloučení](chapter:solids-and-holes#slouceni)

### Proč nemohu rozložit sloučení?

Sloučení nebo seskupení je zamčené, nebo je zamčený jeho tvar (zámek nebo štít nahoře v nastavení svítí a u úchytů je zámek). Odemkněte ho pomocí [[Ctrl]]+[[L]] (nebo [[Ctrl]]+[[Shift]]+[[L]] pro zámek tvaru), případně klikněte na zámek nebo štít v nastavení či v seznamu objektů; pak {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) i {{ui:inspector.separateParts}} znovu fungují.

Pokud je rozdělení, změna měřítka nebo úprava skupiny odmítnuta zprávou se jménem dílu uvnitř, má tento díl zamčený tvar (jeho štít je vidět po rozbalení skupiny v seznamu objektů). Vyberte skupinu a stiskněte [[Ctrl]]+[[Shift]]+[[L]] nebo klikněte na její štít — odemkne se skupina i všechny tvarově zamčené díly v ní najednou.

Více: [Sloučení](chapter:solids-and-holes#slouceni)

### Jak změním jeden díl uvnitř sloučení?

Vyberte sloučení a stiskněte [[E]], nebo na něj dvakrát klikněte. Díly pak leží samostatně a lze je upravovat; po dokončení se sloučení postaví znovu. Zaoblení a zkosení použitá na celé sloučení se při novém sestavení ztratí.

Více: [Úprava sloučení](chapter:solids-and-holes#uprava-slouceni)

### Mohu propojit kopie, aby změna jedné změnila všechny?

Ne, a je to záměr. V layerlingu pracujete přímo s tělesy: co vidíte, to máte, a změna jednoho dílu nikdy potají nezmění jiný. layerling není parametrický CAD program a nechce se jím stát. Propojení mezi díly by vyvolalo otázky téměř v každém nástroji (díry ve skupinách, zrcadlení, zaoblení jen jedné kopie, export), layerling by se hůř používal, hlavně pro začátečníky, a jeho vytvoření a udržování by bylo velmi pracné. Chcete-li změnit mnoho kopií najednou, vyberte je všechny: rozměr zadaný v jejich nastavení platí pro každou z nich a každá zůstane na svém místě.

Více: [Současná změna více dílů](chapter:select-and-arrange#soucasna-zmena-vice-dilu)

### Proč ochranná zóna nefunguje, když měním velikost dílu úchyty?

Ochranná zóna funguje jen s příkazy, které díl kolem ní zvětšují nebo deformují: {{ui:scalePercent.title}} (klikněte na díl pravým tlačítkem), natažení a {{ui:inspector.deformKeepingZones}} pro zúžení, zkroucení nebo naklonění. Když přetáhnete úchyt nebo zadáte velikost, layerling jako vždy změní velikost celého dílu a zóna nemá žádný účinek. Zkontrolujte také, že zóna zasahuje do dílu a že je ve vlastnostech zóny zaškrtnuto {{ui:inspector.keepShapeZone}}.

Více: [Změna velikosti o procenta](chapter:select-and-arrange#zmena-velikosti-o-procenta)

### Jak získám zpět jeden díl z dřívějšího stavu?

Otevřete prohlížení historie, posuňte posuvník na stav, který díl ještě obsahoval, klikněte na díl a zvolte {{ui:historyView.bringBack}}. Do aktuálního návrhu se vloží kopie taková, jaká byla, a tam, kde byla, s časem v názvu.

Více: [Prohlížení historie](chapter:select-and-arrange#prohlizeni-historie)

### Jak vyplním otvor, který už nepotřebuji?

Pokud je otvor stále součástí skupiny, rozdělte ji nástrojem {{ui:editor.tool.ungroup}}, smažte těleso, které tvoří výřez, a zbytek znovu seskupte. Patří-li k samotnému tělesu, vyberte těleso, klikněte na {{ui:editor.tool.deleteFace}}, podržte [[Shift]] a klikněte dovnitř otvoru, aby byla vybraná celá jeho stěna, a pak stiskněte [[Delete]]: okolní plochy mezeru uzavřou. U hranatého otvoru klikněte na každou stěnu a u otvoru se dnem i na dno. Importovaný soubor STL, OBJ nebo 3MF potřebuje nejprve {{ui:editor.tool.makeExact}}. Pokud layerling oznámí, že mezeru nelze uzavřít, vložte do otvoru vlastní plné těleso a obojí seskupte.

Více: [Mazání ploch](chapter:edges-and-hollowing#mazani-ploch)

### Jak umístím díru do středu trojúhelníku?

{{ui:editor.tool.align}} už centruje trojstranný {{ui:shape.polygon}} na jeho přirozený geometrický střed — bod stejně vzdálený od všech tří rohů, kam patří hřídel nebo šroub. Stačí díru vycentrovat pomocí {{ui:editor.tool.align}} zleva doprava a zepředu dozadu a sedí přesně uprostřed bez dalšího posunu. Všechny tři strany tvaru {{ui:shape.polygon}} jsou stejné, když {{ui:prop.length}} je {{ui:prop.width}} krát 0,866: při šířce 30 mm je délka 25,98 mm.

Více: [Vkládání a úpravy tvarů](chapter:shapes#pridani-tvaru)

### Proč jsou čáry mého náčrtu tenké a přerušované a proč z nich nevznikne těleso?

Ve skupině {{ui:sketch.group.draw}} je zapnuté {{ui:sketch.construction}}: nové čáry jsou pak pomocné, kreslí se tence a přerušovaně a nikdy nejsou součástí tělesa. Vypněte to tlačítkem nebo klávesou [[6]] (dokud nekreslíte čáru). Už nakreslená čára bude zase obyčejná, když na ni kliknete a zvolíte {{ui:sketch.makeSolid}}; u více čar je nejprve obtáhněte rámečkem nástrojem {{ui:sketch.select}}. Pak obrys uzavřete a klikněte na {{ui:sketch.finishSketch}}.

Více: [Pomocné konstrukční čáry](chapter:sketches#pomocne-konstrukcni-cary)

### Jak vysoké je těleso z náčrtu a jak to změním?

Nastavte {{ui:sketch.extrudeHeight}} přímo v horní liště náčrtu (výchozí hodnota je 10 mm), než kliknete na {{ui:sketch.finishSketch}}. Později můžete těleso také vybrat a změnit {{ui:prop.height}} v jeho vlastnostech, stejně jako u jiného tvaru.

Více: [Vytvoření tělesa](chapter:sketches#vytvoreni-telesa)

### Jak udělám okraj kolem jména, jako odsazení v LightBurnu?

Vyberte text a nahoře v jeho nastavení klikněte na {{ui:nameTag.makeLayers}}: písmena zůstanou nahoře a pod nimi budou širší vrstvy ve vlastních barvách. Nastavte, jak daleko má každá vrstva přesahovat písmena, vrstvy odeberte tlačítkem **–**, pro podklad bez otvorů zaškrtněte {{ui:nameTag.noHoles}} a podle potřeby přidejte {{ui:nameTag.keyring}}. U jiných těles {{ui:editor.tool.offset}} se zaškrtnutou volbou {{ui:offset.sideways}} zvětší jen obrys a výška zůstane.

Více: [Vrstvy a jmenovky](chapter:text#vrstvy-a-jmenovky)

### Jak udělám mezi díly stejné mezery?

Vyberte tři nebo více dílů, stiskněte [[L]] ({{ui:editor.tool.align}}) a vedle prostřední tečky na některé čáře klikněte na širší tečku s čárkou po obou stranách. Mezera mezi sousedními hranami je pak všude stejná, i když jsou díly různě velké; první a poslední zůstanou na místě. Je-li vybraný i plochý kvádr, na kterém stojí, a ten je v tomto směru delší než všechny, je stejná i mezera k jeho okrajům. K opakování jednoho dílu se zadanou roztečí slouží {{ui:editor.tool.array}}.

Více: [Stejné mezery](chapter:select-and-arrange#stejne-mezery)

### Jak udělám dno vyduté součásti silnější než její stěny?

V okně {{ui:editor.tool.hollow}} zapněte {{ui:shell.floorOwn}} a nastavte {{ui:shell.floorThickness}}, například 4 mm pod 2 mm silnými stěnami. Pokud už je těleso duté, vyberte ho a otevřete {{ui:faceTool.title}} ve skupině {{ui:editor.section.mirrorPattern}}, klikněte na vnitřní stranu dna, zvolte {{ui:faceTool.direction.out}}, {{ui:faceTool.inset}} nechte na 0 a {{ui:faceTool.depth}} nastavte na tloušťku navíc, například 2 mm pro 4 mm silné dno pod 2 mm silnými stěnami. Pak klikněte na {{ui:faceTool.apply}}. Vnější rozměry zůstanou, jaké jsou.

Více: [Vysunutí plochy ven nebo dovnitř](chapter:select-and-arrange#vysunuti-plochy-ven-nebo-dovnitr)

### Jak vyrobím vložku s přihrádkami do šuplíku?

Přidejte kvádr o něco menší než vnitřek šuplíku, klikněte na {{ui:editor.tool.hollow}} a nechte otevřenou jen stranu {{ui:shell.side.top}}. Rozbalte {{ui:shell.extras}} a zapněte {{ui:shell.dividers}}: v režimu {{ui:shell.dividersGrid}} nastavíte, kolik jich jde napříč a podél, v režimu {{ui:shell.dividersManual}} umístíte každou stěnu sami, takže přihrádky mohou být různě velké. Pak klikněte na {{ui:shell.apply}}. Chcete-li přepážky později změnit, otevřete u toho kvádru znovu {{ui:editor.tool.hollow}}.

Pokud místo toho začínáte od vnější krabice, zaškrtněte {{ui:shell.insert}}: z přepážek se stane samostatná miska, která se dovnitř vejde. Šuplík s otevřenou stranou dostane jen volnou misku bez přepážek, proto pro dělený šuplík vytiskněte vložku jako samostatný díl a vložte ji dovnitř.

Více: [Vytváření dutin](chapter:edges-and-hollowing#vytvareni-dutin)

### Proč jsou kopie kruhového vzoru tak daleko od sebe?

Kruhový vzor otáčí kopie kolem středu a vzdálenost dílu od tohoto středu je poloměr. Pokud nenastavíte střed otáčení, je střed uprostřed desky. Díl ležící stranou od středu proto dostane velký kruh. Pro těsný prstenec nastavte {{ui:array.centerX}} a {{ui:array.centerY}} ve vzoru na bod vedle dílu, vzdálený od něj tolik, kolik má být poloměr prstence, nebo před otevřením vzoru klikněte nástrojem {{ui:editor.tool.rotationPivot}} na plochu poblíž tohoto bodu.

Více: [Opakování v řadě a po kružnici](chapter:select-and-arrange#opakovani-v-rade-a-po-kruznici)

### Jak rozdělím díl na víc než dva kusy?

Vyberte díl, otevřete {{ui:split.title}}, zůstaňte u {{ui:split.modeSplit}} a nastavte {{ui:split.pieces}} na číslo od 2 do 10. Všechny řezy vzniknou najednou v rovnoměrných rozestupech a každý dostane nastavené spojky. Pokud je díl pro vaši tiskárnu příliš velký, zvolte místo toho {{ui:split.modeFit}}: řeže v X, Y i Z najednou do co nejmenšího počtu kusů, které se vejdou na desku.

U více než dvou kusů nelze každý řez umístit ručně. Pro řezy na vlastních místech nechte {{ui:split.pieces}} na 2 a rozdělte díl, pak vyberte kus, který chcete dál rozdělit, a rozdělte ho na dalším místě.

Více: [Rozdělení](chapter:solids-and-holes#rozdeleni)

### Jak rozdělím jen část modelu, například stěny domu bez střechy?

{{ui:split.title}} řeže jen to, co je vybrané, a rovina vždy projde celým výběrem. Pokud je střecha samostatný objekt, vyberte jen stěny a rozdělte je; střecha zůstane celá. Pokud jsou obě ve skupině, klikněte nejdřív na {{ui:editor.tool.ungroup}}.

Pokud je dům jediné těleso, nejdřív oddělte střechu: nastavte {{ui:split.orientation}} na **Z**, posuňte rovinu těsně pod střechu a rozdělte. Potom vyberte jen spodní část a rozdělte ji, kde chcete. Pro druhý řez napříč prvním vyberte obě poloviny.

Chcete-li řezat jen na jednom místě, například uříznout figurce prst, použijte jako řezný nástroj tvar {{ui:shape.box}}. Vložte jej, nastavte na {{ui:inspector.hole}} a umístěte a otočte ho tak, aby zakrýval všechno za řezem a nic jiného: jeho stěna je rovina řezu. Vyberte model a {{ui:shape.box}} a klikněte na {{ui:editor.tool.group}}. Má-li uříznutý kus zůstat samostatným dílem, ponechte {{ui:shape.box}} jako {{ui:inspector.solid}}, vyberte oba, klikněte na {{ui:editor.tool.cutOut}} s modelem jako {{ui:cutOut.host}}, zapněte {{ui:cutOut.keepBoth}} a nastavte {{ui:cutOut.clearance}} na 0.

Více: [Rozdělení](chapter:solids-and-holes#rozdeleni)

### Jak zvolím, která polovina po rozdělení dostane kolíky?

U {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} a {{ui:split.connectors.snaps}} stojí kolíky, límec, pero nebo žebra vždy na polovině za šipkou roviny řezu (mínusové polovině) a otvory, vybrání, drážka nebo štěrbina v polovině, kam šipka ukazuje (plusové polovině). Klikněte na {{ui:split.swapSides}} v okně {{ui:split.title}} a rovina se na místě otočí o 180° — poloviny si role vymění, aniž by se řez posunul. Rybinový spoj je u řezu prohodí sám, když má polovina s mínusem místo pro víc jeho drážek než polovina s plusem, například u dílu zesíleného jen na jedné straně řezu; tak si každý řez ponechá své pera.

Více: [Rozdělení](chapter:solids-and-holes#rozdeleni)

### Jak vyrobím trychtýř nebo dutý kužel?

Vezměte {{ui:shape.loft}} z knihovny tvarů (v {{ui:library.section.vessels}}). Nastavte oba obrysy na {{ui:loft.round}}, dejte spodku i horní straně vlastní šířku a délku (vaše dva průměry), nastavte výšku a {{ui:prop.loftWall}}, například 3 mm: těleso se stane trubicí otevřenou na obou koncích. {{ui:prop.loftTopWall}} dá horní straně vlastní stěnu, posun a náklon horní strany ji vychýlí na stranu, například pro nalévací hubici, a {{ui:prop.loftSegments}} určuje, jak kulatý tvar bude.

Více: [Propojení profilů](chapter:threads-and-mechanics#propojeni-profilu)

### Jak dostanu Voronoi vzor na libovolné těleso?

Vyberte těleso, klikněte na {{ui:editor.tool.hollow}}, ponechte směr {{ui:shell.direction.inward}} a zapněte {{ui:shell.openWall}}: Voronoi buňky se vyříznou skrz celou stěnu. {{ui:shell.openWallCell}} a {{ui:shell.openWallWeb}} určují, jak jemný vzor bude. Pokud buňky nejdou vyříznout, třeba u malého nebo plochého tělesa, zmenšete je. {{ui:shape.vase}} a otevírací {{ui:shape.egg}} mají stejný přepínač ve vlastním nastavení.

Má-li vzor ležet jen na povrchu, použijte {{ui:inspector.surfaceTexture}} se vzorem {{ui:surfaceTexture.cells}}. Pro plochou desku s buňkami použijte {{ui:shape.patties}} se vzorem {{ui:patties.pattern.cells}}; když je {{ui:prop.pattiesMode}} nastaveno na {{ui:patties.mode.pieces}} a tvar na {{ui:inspector.hole}}, po seskupení vyříznou buňky do jiného tělesa.

Více: [Vytváření dutin](chapter:edges-and-hollowing#vytvareni-dutin)

### Jak dostanu Voronoi vzor na otevírací vejce?

Vložte {{ui:shape.egg}}, v {{ui:prop.eggParts}} zvolte poloviny s pantem, závitem, nasouvací, zacvakávací nebo rozlomené a zapněte {{ui:shell.openWall}} přímo v nastavení vejce — nástroj {{ui:editor.tool.hollow}} není potřeba, protože poloviny už jsou duté. Prstenec spoje, klouby pantu, jazýček, ploché dno i otvor na provázek zůstávají plné a {{ui:shell.openWallSupportFree}} zajistí tisk bez podpěr.

Více: [Vejce](chapter:shapes#vejce)

### Jak změním text, který jsem už obtočil kolem válce?

Obtočení z textu udělá síť, takže jeho nastavení textu zmizí a už se nedá upravovat. Obtočení vraťte krokem {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), změňte plochý text a obtočte ho znovu se stejným průměrem; dál do minulosti vás dovede zobrazení historie. Pro jistotu si před obtočením plochý text zduplikujte a kopii skryjte: vždy se k němu můžete vrátit.

Více: [Obtočení kolem válce](chapter:shapes#obtoceni-kolem-valce)

### Nemohu najít jeden díl. Kde je?

Nejspíš leží daleko vedle desky. Otevřete seznam objektů ({{ui:editor.tool.showOutliner}} nebo [[Ctrl]]+[[Shift]]+[[O]]), klikněte na díl a stiskněte [[F]]: pohled se k němu přesune, ať je jakkoli daleko. Na desku ho vrátíte tak, že v jeho nastavení v části {{ui:inspector.position}} zadáte u {{ui:prop.positionX}} a {{ui:prop.positionY}} hodnotu 0. Je-li oko vedle názvu přeškrtnuté, je díl jen skrytý; kliknutím na oko se zase ukáže.

Více: [Seznam objektů](chapter:select-and-arrange#the-object-list)

### Jak zadat jednotku nebo procenta do pole rozměru?

Každé délkové pole přijímá jednotku za číslem (`mm`, `cm`, `m`, `in` nebo `"`, `ft` nebo `'`, `stud`) a převede ji na jednotku pole – včetně palcových zlomků (`1 5/8 in`), více jednotek (`1 ft 2 in`) i součtů (`1 in + 3 mm`). U šířky, délky, výšky a průměru se procenta vztahují k aktuální hodnotě: `50%` ji zmenší na polovinu, `110%` přidá desetinu, funguje i `(40+10)%`. Součet se znakem procent jako `10+10%` pole nepřijme, protože by mohl znamenat 10,1 nebo 11 – zadejte raději `110%` nebo `10*1.1`.

Více: [Tvary](chapter:shapes#nastaveni-tvaru)

### Jak položím text nebo díl na jiný díl?

Vyberte ho a stiskněte [[C]], nebo na něj klikněte pravým tlačítkem a zvolte {{ui:contextMenu.carry}}. Pak sleduje ukazatel myši a lehne si na plochu pod ním, i na dno krabičky nebo na šikmou plochu, jako Cruise v Tinkercadu. Kliknutí ho položí, [[Esc]] ho nechá, kde byl. {{ui:editor.tool.layFlat}} dělá něco jiného: otočí díl tak, aby plocha, na kterou kliknete, ležela na pracovní rovině.

Více: [Položení na plochu](chapter:select-and-arrange#polozeni-na-plochu)

### Jak zapustím text do jiného dílu do roviny?

Umístěte text tak, aby zasahoval do dílu tak hluboko, jak má být zapuštěný, a jeho horní strana byla v rovině s povrchem. Vyberte text a díl, klikněte na {{ui:editor.tool.cutOut}}, nechte {{ui:cutOut.clearance}} na 0 a klikněte na {{ui:cutOut.apply}}: díl dostane kapsu ve tvaru písmen a text v ní zůstane v rovině s povrchem jako samostatné těleso, které můžete obarvit jinak nebo vytisknout z jiného filamentu. Logo nebo jakékoli jiné plné těleso funguje stejně.

Více: [Vyříznutí jednoho tělesa z druhého](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Existuje seznam všech tvarů a jejich nastavení?

Ano. [Katalog tvarů (PDF)](https://layerling.com/downloads/layerling-shapes-cs.pdf) uvádí každý tvar z knihovny se všemi nastaveními: výchozí hodnotu, rozsah a účinek. Vytváří se znovu při každém vydání.

Více: [Všechny tvary na jeden pohled](chapter:shapes#vsechny-tvary-na-jeden-pohled)

### Jak zapustím logo do dílu do zvolené hloubky?

Umístěte logo, například náčrt nebo importované SVG, před plochu, do které má přijít, třeba nad víko; obě části se nemusí dotýkat. Vyberte nejprve logo, potom díl a klikněte na {{ui:editor.tool.punch}}. Zvolte {{ui:punch.depthLimit}}, nastavte {{ui:punch.depth}}, například 1 mm, a klikněte na {{ui:punch.apply}}: díl dostane kapsu s rovným dnem ve tvaru loga. Logo zůstane na svém místě; smažte ho nebo skryjte, pokud ho už nepotřebujete. Má-li v kapse ležet díl v druhé barvě, nastavte {{ui:punch.clearance}}, aby se dovnitř vešel.

Více: [Proražení obrysu tělesem](chapter:solids-and-holes#prorazeni-obrysu-telesem)

### Jak postavím trup lodi nebo letadla z jeho příčných řezů?

Nakreslete každý příčný řez jako samostatný náčrt nebo ho importujte jako SVG, každý s jedním obrysem. Naskládejte je naležato, každý ve výšce, kam podél trupu patří, vyberte všechny, až dvanáct, a klikněte na {{ui:editor.tool.loftSketches}}. Volba {{ui:inspector.loftSmooth}} v nastavení povede stěny jednou křivkou skrz všechny řezy. Hotové těleso pak otočte, abyste trup položili. Pokud budete chtít některý řez později upravit, otevřete těleso pomocí {{ui:group.edit}}.

Více: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#prunik)

### Jak udělám z obrázku puzzle?

Položte obrázek jako referenční obrázek přes plochou desku a na jeho kartě klikněte na {{ui:referenceImage.paint}}. Pak vyberte desku a klikněte na {{ui:editor.tool.jigsaw}}. Barvy na dílcích zůstanou; pro více barev exportujte jako 3MF.

Více: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Mohu si knihovnu tvarů vytisknout?

Ano. Oddíl [Všechny tvary na jeden pohled](chapter:shapes#vsechny-tvary-na-jeden-pohled) uvádí všechny tvary z knihovny v jejich oddílech s obrázkem a názvem. Tlačítko nad ním přehled vytiskne samostatně nebo uloží jako PDF, s linkou pod každým tvarem pro vlastní poznámky.

Více: [Všechny tvary na jeden pohled](chapter:shapes#vsechny-tvary-na-jeden-pohled)

### Jak zařídit, aby dva sešroubované díly po utažení lícovaly?

Postavte oba díly na pracovní plochu přesně tak, jak mají sedět po utažení, se značkami v jedné linii a dotýkajícími se čely. Vyberte oba díly a spusťte {{ui:inspector.matchThreads}} z panelu vlastností, kontextové nabídky nebo vyhledávání příkazů: layerling upraví {{ui:prop.threadStartAngle}} u jednoho závitu tak, aby nosné boky dosedly po vymezení vůle. Po krátkém zkušebním tisku dolaďte {{ui:prop.threadStartAngle}} o zbývající stupně, pokud vytištěná čela nebo sloní noha doraz mírně posunou.

Více: [Závity pro 3D tisk](chapter:threads-and-mechanics#zavity-pro-3d-tisk)

## Tisk a export

### STL, 3MF, OBJ, nebo STEP: co zvolit?

Pro tiskárnu 3MF nebo STL. 3MF zachová každé těleso jako díl s názvem a barvou; STL je jedna síť v jedné barvě. Barvy přenáší také OBJ. STEP je pro jiné programy CAD: obsahuje přesnou geometrii se zaobleními a zkoseními.

Více: [Export](chapter:files-and-saving#export)

### Proč je moje STL desetkrát větší nebo menší?

Soubor STL nenese žádnou jednotku, jen holá čísla. layerling je zapisuje v milimetrech. Program, který je čte jako centimetry, ukáže model desetkrát větší. Zvolte v něm při importu milimetry, nebo exportujte 3MF, který jednotku uvádí. Je-li velký i 3MF, zkontrolujte jednotku v layerlingu: při {{ui:scale.centimeters}} v {{ui:workspace.title}} znamená 10 tedy 100 mm. Pokud program čte čísla jako palce, model se zobrazí 25,4krát větší: díl vysoký 3,5 palce (88,9 mm) přijde jako asi 90 palců. Zvolte tam také milimetry.

Více: [Export](chapter:files-and-saving#export)

### Moje 3MF se v slicru otevře na jedné desce. Jak dostanu každý kus na vlastní desku?

3MF z layerlingu nenese vlastní desky: Bambu Studio a OrcaSlicer čtou desky z 3MF jen spolu s nastavením projektu a to by nahradilo vaše vlastní profily tiskárny, filamentu a procesu, proto je export vynechává. Po otevření souboru stiskněte ve slicru **Arrange** (A): kusy, které zabírají většinu podložky, půjdou po jednom na desku. Nebo zvolte při exportu v {{ui:export.plates}} možnost {{ui:export.platesEach}}: dostanete ZIP s jedním 3MF na desku, nebo s {{ui:export.saveToShared}} jednotlivé soubory ve složce na serveru.

Více: [Export](chapter:files-and-saving#export)

### Mohu navrhnout něco většího, než je podložka mé tiskárny?

Ano: v okně {{ui:workspace.title}} v části {{ui:workspace.workplane}} sahá seznam {{ui:workspace.size}} až do 2000 × 2000 mm a do polí {{ui:workspace.width}} a {{ui:workspace.length}} můžete zadat až 5000 mm. Pro tisk si nejdřív vytvořte kopii pomocí {{ui:dashboard.openCopy}} v nabídce návrhu na úvodní stránce, protože další kroky díly od sebe rozestaví. V kopii vyberte na stejném místě v poli {{ui:workspace.printer}} svou tiskárnu: každá tisková podložka pak má velikost její podložky. Díl, který je na ni příliš velký, vyberte a rozřízněte pomocí {{ui:split.modeFit}} v nástroji {{ui:editor.tool.split}}. Potom bez jakéhokoli výběru klikněte na {{ui:editor.tool.buildPlates}} a v liště na {{ui:plates.arrange}}; co se na podložku nevejde, zůstane na místě, a [[D]] položí vybrané díly, které visí ve vzduchu.

Více: [Tiskové podložky](chapter:view-and-workplane#tiskove-podlozky)

### Jak dostanu své barvy do sliceru?

Exportujte 3MF. Každé těleso si ponechá barvu a těleso pomalované více barvami nese malbu na svých plochách. Bambu Studio a OrcaSlicer se při otevření zeptají, jak barvy přiřadit k vašim filamentům. Každé těleso přijde s filamentem své barvy, který ve sliceru můžete změnit; těleso s více barvami má navíc plochy pomalované jejich filamenty, takže tyto barvy převezmou i OrcaSlicer a slicery na něm postavené. Okno exportu ukazuje barvy pod {{ui:export.colors.title}}, očíslované v pořadí, v jakém z nich slicer udělá filamenty 1, 2, 3 …: pokud výtisk vyjde s prohozenými barvami, zkontrolujte, jaký filament dostalo které číslo. Dvě skoro stejné barvy jsou přesto dva filamenty; {{ui:export.colors.merge}} z nich udělá jednu.
Jakékoli jiné dvě barvy spojíte pod {{ui:export.colors.combine}}: vyberte barvu, která zmizí, a tu, kterou se stane. Tak zmizí i barva, kterou jste skoro všude přemalovali a jejíž poslední drobky přesto tvořily vlastní filament.
Importujete 3MF do projektu v Bambu Studiu, který už je otevřený? Pak Bambu Studio ponechá filamenty projektu a namalované plochy maluje čísly ze souboru: růžová, která je v souboru filament 2, přijde na filament 2 projektu. V okně exportu proto u každé barvy vyberte číslo filamentu, na kterém je ve vaší tiskárně. Návrh si tato čísla pamatuje; číslo, které nemá žádná barva, je v souboru nepoužitý filament, a {{ui:export.colors.renumber}} vrátí barvy do jejich pořadí.

Pokud váš slicer, například Creality Print, nepřevezme barvy samostatných těles, vyberte všechny díly, klikněte na {{ui:editor.tool.group}}, zapněte {{ui:inspector.multicolor}} ([[Shift+M]]) a znovu exportujte 3MF. Pokud jsou ploché barevné vrstvy na sobě, ponechte je raději jako samostatná tělesa nebo seskupení: u skupiny může barva ve sliceru prosáknout do vrstev pod nimi. STL nikdy nenese barvy; PrusaSlicer 2.9 čte obarvené 3MF barvy (až 15), zatímco Cura barvy v 3MF ignoruje a potřebuje změnu barvy podle výšky vrstvy nebo samostatné soubory pro každou barvu.

Více: [Malování více barvami](chapter:shapes#malovani-vice-barvami)

### Jak vytisknu dva materiály, například TPU a PETG, aby držely pohromadě?

Zapněte ve sliceru **beam interlocking** (propojení nosníky): tam, kde se oba filamenty dotýkají, tiskne nosníky jednoho do druhého a každých několik vrstev mění jejich směr. Mají ho OrcaSlicer, Bambu Studio a PrusaSlicer 2.9; ve výchozím stavu je vypnuté. Z layerlingu k tomu potřebujete dvě tělesa, která se dotýkají bez mezery: rozdělte díl nástrojem {{ui:editor.tool.split}}, s volbou {{ui:split.connectors}} na {{ui:split.connectors.none}}, dejte každé polovině vlastní barvu a exportujte 3MF. Ve sliceru nechte obě jako části jednoho objektu. Má-li je držet i samotný model, zvolte místo toho {{ui:split.connectors.dovetail}}, nastavte {{ui:split.connectorClearance}} na 0 a vypněte {{ui:split.dovetailChamfers}}. Nejdřív vytiskněte malý zkušební kus, protože ne každá dvojice materiálů drží stejně dobře.

Více: [Rozdělení](chapter:solids-and-holes#rozdeleni)

### Moje díly do sebe nepasují. Jak velkou vůli potřebují?

Obvykle 0,2 až 0,4 mm, podle tiskárny. Změří ji test vůle: vytiskněte malou destičku se sedmi otvory, najděte nejtěsnější otvor, ve kterém se kolík ještě otáčí, a tuto hodnotu zadejte jako vůli své tiskárny. Nová víčka, rybinové spoje a závity z ní pak vycházejí. Pokud díly v návrhu už do sebe zapadají, klikněte na dvojici v seznamu {{ui:editor.tool.clearance}} a pak na {{ui:fitPiece.make}}: vznikne jen místo, které musí pasovat, jako dva malé kusy, které vytisknete nejdřív.

Více: [Vůle vaší tiskárny: test vůle](chapter:printing#vule-vasi-tiskarny-test-vule)

### Moje kostky drží příliš pevně, nebo příliš volně. Jak najdu správnou vůli?

Vyberte kostku a v jejím nastavení klikněte na {{ui:workspace.fitTestMake}}. Na desku se položí dvanáct malých kostek, každá s jinou vůlí a jejím číslem na přední straně. Vytiskněte je a vyzkoušejte na kostkách, které máte. Číslo té, která drží nejlépe, zadejte u některé kostky do pole {{ui:brick.play}} a klikněte na {{ui:brick.playForAll}}: tuto vůli dostanou všechny kostky v návrhu a nové kostky s ní začínají. Zamčené kostky a kostky ve skupinách si nechají svou. Pokud dole drží lépe jiné číslo, zapněte {{ui:brick.playUnderOwn}} a zadejte ho do pole {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Pokud se kostky uvolňují tam, kde na výstupcích sedí jen jejich okraj, zvyšte {{ui:brick.wall}}.

Více: [Stavebnicové kostky](chapter:shapes#stavebnicove-kostky)

### Šroub sedí do vytištěné matice, ale ne do závitové díry. Proč?

{{ui:thread.bore}} se řeže stejně jako {{ui:thread.nut}}, ale má vlastní nastavení a nepřebírá nastavení vaší matice. Nejjednodušší cesta: zduplikujte matici, která sedí, přepněte {{ui:inspector.threadRole}} na {{ui:thread.bore}}, přičemž {{ui:prop.clearance}} a axiální vůle zůstanou, a nastavte délku. Potom u dílu použijte {{ui:editor.tool.ungroup}}, vyměňte starý závit za tento a znovu použijte {{ui:editor.tool.group}}. Závit skrz tlustý díl je delší než v matici a točí se ztuha; pokud se stále zastavuje, přidejte 0,1 mm {{ui:prop.clearance}}.

Více: [Závity pro 3D tisk](chapter:threads-and-mechanics#zavity-pro-3d-tisk)

### Mohu zkontrolovat pohyblivé díly ještě před tiskem?

layerling nesimuluje pohyb, klouby ani proudění, ale díly můžete kontrolovat polohu po poloze. {{ui:editor.tool.clearance}} u každé dvojice ukáže, zda se díly překrývají, dotýkají nebo jsou příliš těsně u sebe. U dílu, který se otáčí, umístěte pomocí {{ui:editor.tool.rotationPivot}} střed otáčení na osu, zadejte úhel v části {{ui:inspector.rotation}} a zkontrolujte znovu. Kolize tak najdete jen v polohách, které vyzkoušíte.

Více: [Kontrola vůle](chapter:measuring-and-notes#kontrola-vule), [Otáčení a střed otáčení](chapter:select-and-arrange#otaceni-a-stred-otaceni)

### Jak před tiskem zkontroluji, zda víko pasuje na svou krabičku?

Vyberte víko nebo jeho krabičku a klikněte na {{ui:editor.tool.clearance}}. Víko vytvořené nástrojem {{ui:editor.tool.lid}} dostane vlastní řádek, i když leží vedle krabičky: kontrola je v myšlenkách nasadí zavřené na krabičku a ukáže nejužší mezeru po straně. Pokud víko nejde nasadit, zobrazí se červeně to, co mu překáží. Je-li mezera příliš těsná, vytvořte víko znovu s větší hodnotou u {{ui:lid.gap}}. Víka šroubovací, bajonetová, posuvná, s pantem, se zámky, s poutkem i rozdělená jsou v seznamu uvedena jako {{ui:clearance.kind.unchecked}}; pro ta vytiskněte malý zkušební pár.

Více: [Kontrola vůle](chapter:measuring-and-notes#kontrola-vule)


### Jak změním víko poté, co jsem už změnil krabičku?

Vyberte krabičku nebo skupinu, ve které se nachází, a otevřete znovu {{ui:editor.tool.lid}}: panel začne s nastavením tohoto víka. Změňte, co potřebujete, například {{ui:lid.slideSide}}, a stiskněte {{ui:lid.apply}}: víko se změní na svém místě, otvory i další části zůstanou a druhé víko se nevytvoří. Jen pokud zrušíte samotnou skupinu krabičky, vytvoří se víko jako nové.

Více: [Víko pro otevřené těleso](chapter:edges-and-hollowing#viko-pro-otevrene-teleso)

### Panty a západky víka: které vybrat?

U pantů pod {{ui:lid.hingeStyle}} se {{ui:lid.hingeStyle.outside}} otevírá nejvíce a podporuje zaklapávací {{ui:lid.hingeSnap}} bez čepu i dělená víka, {{ui:lid.hingeStyle.flush}} schová pant do stěny (otevření asi 140°) a {{ui:lid.hingeStyle.pivot}} otáčí zapuštěné víko na bočních čepech (asi 95°). U malé krabičky se {{ui:lid.hingeDots}} obejde bez čepu, který by se mohl zlomit: dva výstupky zacvaknou do víka. U západek pod {{ui:lid.latchStyle}} přitahuje nejsilněji {{ui:lid.latchStyle.draw}} (ideální k {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} se tiskne přímo na víku bez volných dílů a klipové západky lze tisknout vcelku s {{ui:lid.latchInPlace}}. Pokud tisknete z PLA a krabičku často otevíráte, zvolte {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} nebo {{ui:lid.latchStyle.hook}}, kde se plast neohýbá.

Více: [Víko pro otevřené těleso](chapter:edges-and-hollowing#viko-pro-otevrene-teleso)

### Proč layerling hlásí, že se díl nevejde do tiskárny?

Díl přesahuje okraj podložky nebo je vyšší, než dokáže zvolená tiskárna vytisknout. Je to jen upozornění a lze ho zavřít. Vyberte v nastavení svou tiskárnu, nebo příliš velký díl rozřízněte pomocí {{ui:editor.tool.split}}. Pokud zprávu nechcete, klikněte v ní na {{ui:status.bedOverhangOff}}.

Více: [Když se díl nevejde](chapter:printing#kdyz-se-dil-nevejde)

### Jak přizpůsobím a rozdělím základovou desku Gridfinity pro zásuvku a tiskárnu?

Vyberte tiskárnu v {{ui:workspace.title}}, zapněte {{ui:prop.gridfinityLargePlate}} (až 16 × 16 jednotek) a zadejte vnitřní rozměry zásuvky do {{ui:prop.gridfinityDrawerWidth}} a {{ui:prop.gridfinityDrawerDepth}}: layerling ji vyplní celými 42mm jednotkami a pevným okrajem s vůlí 0,5 mm. Poté klikněte na {{ui:inspector.gridfinitySplit}}, čímž desku rozdělíte po hranicích polí na nejmenší počet tisknutelných dílů spojených klíny {{ui:prop.gridfinitySwallowtail}}, sponami {{ui:prop.gridfinityClipNotches}} nebo zámky {{ui:prop.gridfinityPuzzle}} bez volných dílů. Zaškrtněte {{ui:inspector.gridfinitySplitOwnPlates}}, aby každý díl dostal vlastní tiskovou podložku, a případně {{ui:inspector.gridfinitySplitStaggered}} nebo {{ui:inspector.gridfinitySplitStrips}}.

Více: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Proč se otvory v boku výtisku nahoře prověšují?

Vodorovný otvor se nahoře musí přemostit a filament se tam prověsí. Otvor se špičkou nahoře tomu předejde, protože každá vrstva leží na té pod ní. Pro jeden otvor přidejte tvar {{ui:shape.teardrop}}, udělejte z něj otvor a slučte ho s dílem. Pro mnoho otvorů otevřete {{ui:holePattern.title}} a v poli {{ui:holePattern.form}} zvolte {{ui:holePattern.form.teardrop}}.

Více: [Kapkovitý otvor](chapter:threads-and-mechanics#kapkovity-otvor)

### Jak zpevnit tenký kolík nebo otvor pro šroub?

Tenký kolík se často ulomí v místě, kde navazuje na díl, protože tam končí stěny sliceru a pokračuje jen výplň. Pomohou velmi úzké štěrbiny uvnitř dílu: slicer kolem nich položí další stěny a zvenku není nic vidět. Pro kolík přidejte dva tvary {{ui:shape.box}} o tloušťce 0,3 mm, překřižte je uprostřed kolíku a nechte je zasahovat asi 10 mm nahoru do kolíku a stejně daleko dolů do dílu. Oba přepněte na výřez a slučte je s kolíkem a dílem. Kolem otvoru pro šroub umístěte {{ui:shape.tube}} se stěnou 0,3 mm, přepněte jej na výřez a také slučte. Mezi štěrbinou a vnějším povrchem nebo otvorem pro šroub nechte asi 0,8 mm materiálu, tedy dvě čáry trysky 0,4 mm. Štěrbiny musí zůstat uvnitř uzavřené: ukončete je alespoň 1 mm před každou plochou, protože trubka procházející skrz naskrz vyřízne z dílu volné pouzdro. Jak široká štěrbina musí být, záleží na sliceru a trysce, proto se nejprve podívejte na náhled vrstev. Pokud se tam žádné další stěny neobjeví, udělejte štěrbiny o něco širší.

Více: [Sloučení](chapter:solids-and-holes#slouceni)

### Proč nástroj pro formy varuje před podřezáním a co s tím?

Podřezání vzniká tam, kde je model nad dělicí rovinou širší než pod ní, takže tuhý odlitek nejde z pevné formy vyjmout. {{ui:editor.tool.mold}} označí podřezání červeně a {{ui:mold.direction.auto}} vybere směr otevírání s nejmenším podřezáním (případně lze směr naklonit přes {{ui:mold.direction.free}}). Pokud {{ui:mold.kind.twoPart}} stále drží, posuňte {{ui:mold.parting}} do nejširšího místa, pootočte model, přepněte na {{ui:mold.pieces.four}} při vybráních ze všech stran, nebo zvolte pružnou silikonovou formu ({{ui:mold.kind.box}} či {{ui:mold.kind.skin}}).

Více: [Formy a raznice](chapter:edges-and-hollowing#formy-a-raznice)

## O programu layerling

### Jak se layerling vyvíjí a kolik stojí?

layerling se vyvíjí na plný úvazek, každý den, společně s AI agenty. Jeden agent vytvoří změnu, další agenti ji nezávisle prohlédnou, snaží se najít chyby a otestují ji, a pak se vrací k prvnímu agentovi k opravě. To se opakuje v mnoha kolech a každé kolo trvá dlouho, protože každý krok se pořádně zkontroluje, než cokoli vyjde ven. Moduly, které do layerlingu přispěli jiní, procházejí úplně stejnými kontrolami, a stejně tak hlášení a pull requests od uživatelů: AI pracuje na všem.

layerling je zdarma, nevyžaduje účet a zůstane zdarma. Vytvářet ho ale zdarma není: AI agenti, kteří za ním stojí, stojí každý měsíc hodně peněz a layerling je práce na plný úvazek, která se musí také uživit. [Malý příspěvek](support:) pomáhá zaplatit to všechno: práci AI, server i čas vývojáře.

Více: [Vlastní provoz](chapter:offline-and-install#vlastni-provoz)

### Je layerling zdarma a smím prodávat to, co v něm navrhnu?

layerling je svobodný software pod licencí AGPL-3.0, bez účtu. Licence se týká programu: kdo layerling upraví a nabízí ho ostatním přes síť, musí nabídnout i zdrojový kód. Pro modely, které vytvoříte, nestanoví žádné podmínky. Písma a modely, které importujete, si ponechávají vlastní licence.

Chcete-li projekt podpořit, [malý příspěvek](support:) pomůže s náklady na server a vývoj. Je dobrovolný a nic v layerlingu na něm nezávisí.

Více: [Vlastní provoz](chapter:offline-and-install#vlastni-provoz)

### Mohu layerling používat se školní třídou?

Ano. Na layerling.com nebo v nainstalované offline aplikaci začne třída bez účtů a přihlašování; {{ui:workspace.simpleMode}} (`?mode=simple`) zúží lištu nástrojů pro mladší žáky, {{ui:workspace.classicLook}} odpovídá mřížce a osvětlení Tinkercadu a výchozí soubory `.lyl` mohou obsahovat postupové [poznámky](chapter:measuring-and-notes#notes) i [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Pokud provozujete layerling na vlastním serveru ve školní síti nebo v cloudu, `LAYERLING_SHARED_PROJECTS_DIR` spolu s `LAYERLING_NEW_DESIGNS_ON_SERVER=always` uchovává všechny návrhy na serveru, žáci mohou šablony otevírat přes {{ui:dashboard.openCopy}} a `LAYERLING_USER_HEADER` za Basic Auth nebo školním SSO oddělí každého žáka do složky `.users/<user>/` na serveru.
S `LAYERLING_TEACHERS` vidí v něm uvedení učitelé navíc složku {{ui:shared.studentsFolder}} a otevírají návrh každého studenta jako kopii, aniž by změnili jeho soubor.

Více: [Použití layerlingu ve školách a ve výuce](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Jak nahlásím chybu nebo o něco požádám?

{{ui:editor.bugReport}} v zápatí uloží ZIP s návrhem a krátkým textem o verzi, webové adrese a prohlížeči; nic osobního v něm není, u vlastní kopie je v něm však její webová adresa. Přiložte ho na fóru nebo v diskusích na GitHubu. Dotazy i přání jsou vítány na obou místech.

Více: [Hlášení chyby](chapter:files-and-saving#hlaseni-chyby) a [Pomoc a zpětná vazba](chapter:offline-and-install#pomoc-a-zpetna-vazba)

### Kde si můžu stáhnout logo layerling?

Obrazovou značku, nápis pro světlé i tmavé pozadí a ikonu aplikace najdete na [stránce s logy](/logos.html?lang=cs) jako SVG, průhledné PNG i v jednom archivu ZIP. Klidně je použijte ve videích, návodech, článcích nebo příspěvcích na fórech o layerling. Na stejné stránce jsou i profilové bannery, například pro MakerWorld, a odznaky „Made in layerling.com“ do rohu fotek modelů.

Více: [Pomoc a zpětná vazba](chapter:offline-and-install#pomoc-a-zpetna-vazba)
