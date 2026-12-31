---
title: Instalace, práce bez internetu a vlastní hosting
summary: Spouštění layerlingu jako běžné aplikace, práce bez připojení a provoz na vlastním počítači či serveru.
---

## Instalace jako aplikace

layerling lze nainstalovat jako běžný program. Získá vlastní ikonu a okno bez adresního řádku. Po první návštěvě se spustí i **bez internetu**. Projekty zůstávají na vašem počítači. Instalace se vyplatí: aplikace se spouští rychleji, protože se nemusí pokaždé znovu stahovat, funguje bez internetu a odlehčuje serveru. Nic neztratíte, protože layerling vám dál oznámí, když vyjde nová verze. To chrání i vaše návrhy: Safari na Macu, iPhonu a iPadu maže uložená data webu, který se sedm dní nenavštívil, ale ne data nainstalované aplikace.

Poprvé si layerling na pozadí uloží svou kopii pro práci offline (asi 100 MB). Jakmile je hotová, ohlásí to vpravo dole karta {{ui:offlineReady.title}}. Než poprvé odpojíte připojení, počkejte na ni. Z jazyků rozhraní obsahuje offline kopie angličtinu a ty, které zde používáte; jiný jazyk vyberte jednou, dokud jste připojeni, a bude fungovat i offline.

Podporuje-li to prohlížeč, zobrazí se na úvodní stránce nabídka {{ui:installHint.install}}. Jinak postupujte takto:

- **Chrome a Edge:** klikněte na instalační ikonu vpravo v adresním řádku nebo zvolte instalaci aplikace v nabídce prohlížeče.
- **Safari na Macu:** nabídka Soubor, potom Přidat do Docku.
- **Safari na iPhonu a iPadu:** ikona sdílení, potom Přidat na plochu.
- **Firefox:** ve Windows od verze 143 klikněte vpravo v adresním řádku na ikonu „Přidat panel na systémový hlavní panel“; v anonymním okně chybí. Vaše projekty zůstanou. Jinde layerling funguje bez připojení v běžné kartě.

Nabídku instalace zavřete pomocí {{ui:installHint.dismiss}}. Opětovné spuštění nainstalované aplikace v Chrome nebo Edge přenese dopředu její otevřené okno místo vytváření dalšího.

Na počítači se nainstalovaný layerling v Chrome nebo Edge také zaregistruje jako program pro soubory `.lyl`: dvojklik na projekt ve správci souborů ho otevře v layerlingu a [[Ctrl]]+[[S]] ukládá zpět do tohoto souboru. Totéž dělá pro soubory `.stl` a `.3mf`, které se otevřou jako nový návrh, stejně jako přes {{ui:dashboard.importGeometry}} na úvodní stránce. Chcete-li nastavit layerling jako výchozí aplikaci pro tyto soubory, vyberte ho v nabídce Otevřít v programu a nechte systém jej používat vždy. Na Androidu to nefunguje, tam prohlížeč pro nainstalované webové aplikace přiřazení souborů nenabízí; projekt otevřete přes {{ui:dashboard.importGeometry}} na úvodní stránce.

## Aktualizace

Novou verzi layerling oznámí na úvodní stránce. Přes {{ui:dashboard.updateBannerLink}} si přečtete změny. Číslo verze je vpravo dole. Na layerling.com získáte novou verzi po obnovení stránky. Kopie běžící na vašem vlastním počítači místo toho zobrazí {{ui:dashboard.updateBannerLocalLink}}: zavřete okno „layerling server“ a spusťte layerling znovu pomocí „Start layerling“ a aktualizaci si stáhne sama.

Na layerling.com i jiných webových serverech otevřená stránka rozpoznává aktualizace sama. Verzi ověřuje průběžně, při návratu do karty i tehdy, když zmizí potřebný programový soubor. Pokud se mezitím instalovala nová verze, karta vpravo dole ukáže její novinky. {{ui:newVersion.reload}} nejprve uloží otevřený projekt do prohlížeče a potom stránku obnoví. Projekt se vrátí do původního stavu. {{ui:newVersion.later}} oznámení odloží o 15 minut. Obnovení příliš neodkládejte: stará stránka by mohla načíst nekompatibilní součást nové verze. Stejné oznámení se objeví i při takovém nesouladu. CAD workery načítané až při prvním použití sdělují své sestavení; liší-li se od stránky, vyžádá si aplikace obnovení dříve, než spolu začnou chybně komunikovat.

Více otevřených karet se navzájem kontroluje. Pokud jiná karta běží na novější verzi, starší vyzve k obnovení. Při současném otevření stejného projektu varují obě, protože automatickým ukládáním by přepisovaly změny té druhé. Nová karta nabídne pokračování v již otevřené a vlastní zavření. Chcete-li dvě karty záměrně, například pro dva projekty vedle sebe, zvolte {{ui:tabs.keepHere}}. Příručka se otevírá v samostatné kartě. Běží-li editor vedle ní, tlačítko vpravo nahoře nabízí návrat do editoru a zavře příručku místo opětovného otevření editoru.

## Jazyk a vzhled

Jazyk se volí vpravo nahoře. Vedle něj je barevný motiv: {{ui:theme.short.system}} podle operačního systému, {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} a neutrálně tmavošedý {{ui:theme.short.graphite}}.

Pokud potřebujete jen několik, ponechá {{ui:common.languageChoose}} na konci seznamu jen zaškrtnuté jazyky; {{ui:common.languageShowAll}} vrátí všechny.

## Vlastní provoz

layerling je svobodný software pod licencí AGPL-3.0. Můžete jej provozovat na vlastním počítači nebo serveru, například v dílně, kroužku či škole. Možnosti podrobně popisuje [README na GitHubu](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Rychlé spuštění ve Windows:** jediný příkaz PowerShellu nainstaluje potřebné součásti a vytvoří zástupce na ploše. Pokud už server běží, další dvojklik otevře pouze stránku, nikoli druhý server.
- **Docker:** pro NAS a domácí servery bez samostatné instalace Node.js. Každé vydání má připravený obraz `henmedia/layerling` na Docker Hubu i `ghcr.io/henmedia/layerling`, pro amd64 a arm64. Spustíte jej příkazem `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest`; na NASu jej vyhledejte v registru správce kontejnerů. Svazek `layerling-thumbnails` uchovává náhledové obrázky úvodní stránky i přes aktualizaci; bez něj po každém novém vytvoření kontejneru chybí, dokud návrh neotevřete.
- **Statický export:** výsledkem jsou běžné soubory pro webový server. Patří do kořene adresy, například `https://layerling.example.com/` nebo `http://192.168.0.5:8080/`, nikoli do podsložky a nikoli k přímému otevření z disku. Postup je v README. Se zapisovatelnou složkou `store` vedle `index.html` a podporou PHP lze používat i sdílené ukládání projektů.

Most MCP pro AI asistenty je dostupný pouze ve vývojovém serveru nebo v kopii, kterou provozujete sami a ve které ho zapnete, viz [Modelování s AI](chapter:ai-with-mcp).

## Použití layerlingu ve školách a ve výuce

layerling nevyžaduje účet ani registraci, takže třída může začít hned v prohlížeči nebo v nainstalované offline aplikaci. Vestavěné kódy tříd, přihlašování žáků ani kontrolní seznamy splněných cvičení nejsou záměrně součástí layerlingu, jeho nastavení a serverové volby ale pokrývají běžné školní scénáře:

- **Známé ovládání a přehledná lišta nástrojů:** {{ui:workspace.classicLook}} nastaví bílou pracovní rovinu, milimetrovou mřížku, linie hran a horní osvětlení známé z Tinkercadu a {{ui:workspace.selectBeforeMoving}} zabrání nechtěnému posunutí. Pro mladší žáky zúží {{ui:workspace.simpleMode}} (odkaz končící na `?mode=simple` nebo `LAYERLING_SIMPLE_MODE=always` na serveru) pás nástrojů i knihovnu tvarů na základní nástroje, zvětší tlačítka a odstraní z úvodní stránky externí odkazy. Na vlastním serveru lze pomocí `LAYERLING_EDITOR_PROFILE` přizpůsobit jednotlivé nástroje na pásu nástrojů a výchozí hodnoty pro každou třídu.
- **Výchozí návrhy a zadání úloh:** Soubor `.lyl` nenese jen 3D tělesa a jejich historii, ale také připnuté [poznámky](chapter:measuring-and-notes) na pracovní rovině nebo na dílech a [{{ui:editor.attachments}}](chapter:files-and-saving) (pracovní listy jako `.md`, `.txt`, obrázky nebo PDF). Rozdejte žákům rozpracovaný soubor `.lyl`, který si otevřou, nebo jej uložte do sdílené složky na serveru, kde žáci zvolí {{ui:dashboard.openCopy}}, takže každý pracuje ve vlastní kopii a šablonu nezmění.
- **Centrální úložiště ve školní síti nebo na serveru:** Na sdílených počítačích v učebně, kde se úložiště prohlížeče maže nebo kde si žáci střídají místa, spusťte layerling s `LAYERLING_SHARED_PROJECTS_DIR` a `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (viz [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)), aby volba {{ui:dashboard.newOnServer}} zůstala trvale zapnutá a každý návrh se ukládal jako soubor `.lyl` na server.
- **Samostatné složky pro žáky a přehled pro učitele:** V důvěryhodné místní síti učebny umožní podsložky pro jednotlivé třídy nebo žáky ve sdílené složce serveru učiteli otevřít libovolný návrh přímo z úvodní stránky, když někdo potřebuje pomoci. Tam, kde se mají žáci přihlašovat a vidět jen své vlastní soubory, předřaďte před layerling ověřovací reverzní proxy (HTTP Basic Auth nebo školní SSO, například Authelia, oauth2-proxy či Cloudflare Access) a nastavte `LAYERLING_USER_HEADER`: každý žák dostane oddělenou složku `.users/<user>/`, zatímco učitel může v adresáři serveru prohlížet, doplňovat nebo otevírat libovolné soubory `.users/<user>/*.lyl`.
- **Přístup pro učitele:** Do `LAYERLING_TEACHERS` zapište přihlašovací jména učitelů oddělená čárkami (například `LAYERLING_TEACHERS=ucitel@skola.cz`). Jejich karta serveru pak ukáže složku {{ui:shared.studentsFolder}} se složkami všech studentů, jen pro čtení: otevření návrhu studenta vytvoří kopii ve vlastní složce učitele a soubor studenta zůstane, jak je.
- **Hotový nástroj pro třídy:** [classling](https://github.com/ProggroP/classling) je nezávislý projekt (AGPL-3.0), není součástí layerlingu a sami jsme ho netestovali. Učitelé vytvářejí třídy s kódem, žáci se přihlašují kódem třídy a přezdívkou bez e-mailu a učitelé rozdávají výchozí návrhy a vidí práci všech. Běží na běžném PHP hostingu před nezměněným exportem layerlingu a používá `LAYERLING_USER_HEADER` a `LAYERLING_TEACHERS`.

## Pomoc a zpětná vazba

- V části {{ui:editor.group.help}} najdete {{ui:editor.guide}} s nejdůležitějšími postupy a přehled [klávesových zkratek](chapter:shortcuts). Otazník u každé části stručného průvodce vede do příslušné kapitoly této příručky. Nahoře ve stručném průvodci otevře {{ui:guide.fullGuide}} tuto příručku; najde ji i vyhledávání příkazů ([[Ctrl]]+[[K]]).

![Stručný průvodce v editoru. Nahoře jsou videa dalších autorů a u každé části otazník.](shot:quick-guide)

- Dotazy, přání a hlášení chyb jsou vítány na [fóru](https://forum.drucktipps3d.de/forum/board/127-layerling/) a na [GitHubu](https://github.com/henmedia/layerling/discussions).
- Změny jednotlivých verzí najdete v poznámkách k vydání dole na úvodní stránce i v editoru.
