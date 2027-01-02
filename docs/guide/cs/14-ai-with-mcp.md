---
title: Modelování s AI pomocí MCP
summary: Jak AI asistent, například Claude nebo Codex, vytváří a upravuje tvary, slučuje je a pořizuje snímky v otevřeném editoru.
---

layerling obsahuje MCP server. MCP je standard, který umožňuje AI asistentovi používat nástroje jiných programů. Claude, Codex a další klienti tak mohou pracovat v otevřeném editoru: vytvářet tvary, měnit rozměry, slučovat, odečítat, zaoblovat hrany, číst scénu a pořizovat snímky. Vy popíšete díl, AI jej sestavuje a vy můžete postup sledovat a kdykoliv zasáhnout.

Most mezi AI klientem a editorem běží **lokálně na vašem počítači**. Co však AI přečte, tedy scénu a snímky, se odesílá poskytovateli AI stejně jako ostatní vstupy v daném klientovi.

> **Důležité:** MCP je dostupné ve vývojovém serveru, který si spustíte sami. Na layerling.com a statickém hostingu je vypnuté. Vlastní server, například Docker na NASu, jej může zpřístupnit s přístupovým tokenem; viz část o instalaci na NASu níže.

> **Nejjednodušší cesta: zeptejte se své AI.** Dejte svému AI asistentovi adresu tohoto projektu, `https://github.com/henmedia/layerling`, a napište: „Chci s tebou stavět 3D modely v layerlingu přes jeho MCP server. Prosím, nastav všechno na mém počítači.“ AI stáhne a nainstaluje layerling, sama se připojí k MCP serveru a řekne vám, až bude vše připravené. Potřebujete k tomu AI, která umí pracovat na vašem počítači, například záložku Code v aplikaci Claude, Claude Code, Codex, Antigravity nebo Grok Build; chat v prohlížeči nic nainstalovat nemůže. Pokud to nevyjde, postupujte podle kroků níže.

## Krok za krokem pro začátečníky

Nemusíte k tomu umět programovat.

**Nebo to udělejte sami, ve Windows s aplikací Claude, v pěti krocích:**

**1. Nainstalujte layerling.** Otevřete nabídku Start, napište `PowerShell` a otevřete Windows PowerShell. Zkopírujte tento řádek, vložte ho do okna pravým tlačítkem myši a stiskněte Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Nainstaluje, co layerling potřebuje, stáhne layerling do složky `layerling` ve vaší uživatelské složce (`C:\Users\<vaše jméno>\layerling`) a otevře ho v prohlížeči. Poprvé to trvá několik minut.

![Windows PowerShell s vloženým řádkem. Stiskněte Enter a začne to.](still:ai-quickstart-powershell)

**2. Nechte layerling běžet.** layerling běží, dokud je okno PowerShellu otevřené, a AI může stavět jen tehdy, když běží. Příště místo toho poklepejte na „Start layerling“ na ploše.

**3. Nainstalujte aplikaci Claude.** Nainstalujte aplikaci Claude pro Windows a přihlaste se. Záložka Code z dalšího kroku je součástí placených tarifů Claude.

**4. Otevřete složku layerling v záložce Code.** V aplikaci Claude se nahoře přepněte na Code a jako pracovní složku zvolte složku `layerling` ve své uživatelské složce. layerling už obsahuje vše, co Claude potřebuje, aby našel jeho nástroje. Pokud se Claude zeptá, zda smí použít MCP server „layerling“ z této složky, povolte to.

**5. Řekněte Claudovi, co má postavit.** Například: „Použij nástroje layerlingu a postav mi kulatou krabičku o průměru 60 mm a výšce 40 mm se stěnou 2,5 mm.“ Pokud není otevřený žádný editor, Claude ho otevře ve vašem prohlížeči, postaví tam krabičku krok za krokem a pořizuje snímky, aby svou práci zkontroloval. Vy se díváte a kdykoli můžete sami něco změnit.

**Na Macu** to jde stejně, s těmito změnami. V kroku 1 otevřete aplikaci Terminál (stiskněte Cmd+mezerník, napište `Terminal` a stiskněte Enter), vložte tento řádek a stiskněte Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Pokud chybí Git nebo Node.js, řekne vám, co nainstalovat (Git nabídne macOS v okně, Node.js je instalační program na nodejs.org); potom spusťte stejný řádek znovu. V kroku 2 se zástupce na ploše také jmenuje „Start layerling“. V kroku 3 nainstalujte aplikaci Claude pro Mac.

> **Tip:** Když něco nefunguje, řekněte Claudovi, co vidíte. Umí chybu přečíst a většinou ji sám opraví. Pokud se v editoru nic neděje, nejdřív zkontrolujte, zda layerling stále běží (krok 2).

## Nastavení

Nejdřív zkuste nejjednodušší cestu na začátku této kapitoly: dejte své AI adresu projektu a nechte ji vše nastavit. Kroky níže jsou pro ruční nastavení, nebo když to nevyjde.

1. Stáhněte layerling z [GitHubu](https://github.com/henmedia/layerling) a ve složce projektu spusťte `npm run dev`. Je potřeba Node.js. Ve Windows jeho instalaci zajistí příkaz pro rychlé spuštění z README.
2. Otevřete editor, například `http://127.0.0.1:3000/?editor=1`. Může to udělat i AI: první nástroj vyžadující editor otevře prohlížeč a počká na připojení. Funguje to pro místní instalaci; na NASu či serveru musíte editor otevřít sami. Automatické otevření vypnete nastavením `LAYERLING_MCP_OPEN_EDITOR=0` pro MCP server.
3. Připojte AI klienta k MCP serveru. Klient jej spouští příkazem `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Projekt obsahuje registraci serveru v `.mcp.json` i dovednost v `.claude/skills/layerling-mcp-skill`. Stačí otevřít jeho složku v Claude Code a požádat například: „Pomocí nástrojů layerling MCP vypiš otevřené editory a prohlédni scénu.“

### Claude Desktop

Claude Desktop nečte konfiguraci projektu. Zapište server do jeho vlastní konfigurace podle `docs/mcp/claude-desktop-config.example.json`. Cestu ke skriptu nahraďte absolutní cestou na svém počítači. Potom Claude Desktop restartujte.

### Codex

Zkopírujte dovednost z `docs/skills/layerling-mcp-skill` do složky dovedností Codexu, zaregistrujte server podle `docs/mcp/codex-config.example.toml` a Codex restartujte.

### Antigravity

Google Antigravity (aplikace a v příkazovém řádku `agy`) najde skill ve složce projektu v `.agents/skills/layerling-mcp-skill` sám. Server zapište do globální konfigurace Antigravity, `~/.gemini/config/mcp_config.json` (v aplikaci v Customizations › Installed › MCP Servers), podle šablony `docs/mcp/antigravity-config.example.json` s absolutní cestou ke skriptu na vašem počítači; soubor se serverem ve složce projektu Antigravity nečte. Pak začněte novou konverzaci, a pokud se nástroje neobjeví, Antigravity restartujte. Gemini CLI od června 2026 s osobními účty Google nefunguje; nahrazuje ho Antigravity.

### Grok Build

Grok Build, nástroj příkazové řádky od xAI (`grok`), čte také soubor `.mcp.json` projektu: spusťte ho ve složce layerling a server je k dispozici. Jinde ho přidáte příkazem `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` s úplnou cestou na vašem počítači. Chat Grok na webu, v jeho aplikaci nebo na X to neumí, protože na vašem počítači nemůže nic spustit. Sami jsme Grok Build zatím nevyzkoušeli.

Podrobné návody pro každého klienta jsou v [README na GitHubu](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Instalace na NASu nebo serveru

Vlastní instalace může dovolit AI klientovi ovládat otevřené editory přes síť. Výchozí stav je vypnuto, protože přístup k mostu umožňuje číst a měnit otevřené projekty. Na serveru nastavte `LAYERLING_MCP_REMOTE` na `true` a `LAYERLING_MCP_TOKEN` na tajný řetězec alespoň 16 znaků. V Dockeru patří do `environment:` souboru Compose a není nutné znovu sestavovat obraz. Otevřete editor této instalace a ponechte kartu otevřenou. Klientovi nastavte adresu a stejný token: `LAYERLING_URL=http://nas:3000` a `LAYERLING_MCP_TOKEN=<token>`.

Editory může vypisovat a ovládat jen klient se správným tokenem. Samotné stránky editoru jej nepotřebují, ale automaticky se přijímají jen místní adresy: IP adresa, název bez tečky nebo s koncovkou `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` či `.localhost`. Skutečnou doménu za reverzním proxy je nutné přidat do `LAYERLING_MCP_ALLOWED_HOSTS`. Používejte důvěryhodnou síť, mimo ni HTTPS. Podrobnosti jsou v README.

## Co AI dokáže

AI používá stejné funkce a stejné zpracování příkazů jako ruční ovládání editoru. Nové funkce layerlingu dostávají odpovídající akce MCP. Dostupné nástroje:

| Nástroj | Funkce |
| --- | --- |
| `layerling_list_editors` | vypíše otevřené editory |
| `layerling_rename_project` | pojmenuje projekt, stejně jako tužka vedle názvu projektu |
| `layerling_open_editor` | otevře editor ve výchozím prohlížeči a počká na připojení, pouze na místním počítači |
| `layerling_read_scene` | přečte scénu, výběr, jednotky a přesné rozměry objektů |
| `layerling_list_objects` | vypíše objekty s rozměry, polohou, natočením a identifikátorem |
| `layerling_select_objects` | vybere objekty |
| `layerling_hide_others` | skryje vše kromě výběru nebo zadaných objektů, v jednom kroku zpět |
| `layerling_delete_objects` | odstraní objekty |
| `layerling_move_object` | přesune objekt na jiné místo v seznamu objektů |
| `layerling_shape_settings` | vrátí nastavení jednoho nebo více druhů tvarů s jednotkami a mezemi; AI se na ně zeptá, než je nastaví |
| `layerling_create_shape` | vytvoří kvádr, válec, text i po oblouku, závit, ozubené kolo, těleso z náčrtu a další tvary. S `wheelCompanion` dostane pneumatika ráfek, který k ní pasuje, nebo ráfek svou pneumatiku. |
| `layerling_import_file` | importuje soubor stejně jako okno importu; barevné OBJ či 3MF po barvách, víceobjektové 3MF po objektech; těleso uzavřené teprve se všemi barvami dohromady jako jedno pomalované těleso |
| `layerling_add_font` | přidá vlastní písmo TrueType, OpenType nebo WOFF; zůstane v prohlížeči, projekt uchová jen A až Z, a až z a ostatní použité znaky |
| `layerling_list_fonts` | vypíše vestavěná i vlastní písma s názvy a identifikátory |
| `layerling_import_mesh` | vloží trojúhelníkovou síť |
| `layerling_update_object` | změní rozměry, polohu, barvu, název, režim tělesa/výřezu a další vlastnosti včetně hran písmen; složka v seznamu objektů |
| `layerling_align_objects` | vzájemně zarovná objekty |
| `layerling_scale_objects` | změní velikost o procenta společně nebo samostatně na místě nebo na modelářské měřítko, třeba 1:87 |
| `layerling_lay_flat` | položí objekt vybranou plochou na podložku |
| `layerling_place_on_face` | umístí objekty na plochu jiného tělesa, i šikmou, jako klávesa C |
| `layerling_perforate_face` | vytvoří rastr otvorů na rovinné ploše nebo dokola na stěně válce, trubky či díry; výřezy zůstanou sloučené s tělesem |
| `layerling_thread_insert` | vytvoří otvor pro zatavovací závitovou vložku (M2 až M8, 1/4-20 nebo vlastní velikost) na rovinné ploše nebo na vnější stěně válce či trubky poté, co ověří, že stěna vedle otvoru i hloubka za ním stačí; výřez zůstane sloučený s tělesem; `spots` jich udělá několik najednou, v řadě, v kruhu, po okraji, v rozích nebo kolem stěny, a totéž na jiné straně |
| `layerling_magnet_pocket` | vyřízne kapsu na kulatý magnet (2 × 1 až 12 × 3 mm nebo vlastní velikost) s užší jamkou na lepidlo pod ní do rovné plochy nebo vnější stěny válce či trubky, po stejné kontrole, a stejnou kapsu naproti v přiléhajícím dílu; každá zůstane otvorem sloučeným se svým dílem; `spots` jich udělá několik najednou, jako u závitové vložky |
| `layerling_drilling_jig` | vytvoří tištěnou vrtací šablonu k ploše: vodicí otvory na místech, která rozmístíte, nebo u kulatých otvorů, které plocha má, pro M2 až M8, palcové šrouby a vruty do dřeva nebo vlastní vrták, s dorazy, čepem nebo límcem, které ji ustaví na místo, a na přání s místem pro ocelová pouzdra; na kulaté stěně jako sedlo nebo objímka. Těleso se nezmění |
| `layerling_sweep_sketch` | protáhne obdélníkový nebo kruhový průřez podél dráhy z bodů jako jedno přesné těleso; uzavřená dráha dá prstenec |
| `layerling_push_face` | vysune rovinnou plochu ven nebo do ní vyřízne kapsu, nebo několik ploch jednoho tělesa najednou (`targetFaces`), s odsazením od okraje a poloměrem rohů; nový díl je těleso z náčrtu sloučené s tělesem |
| `layerling_paint` | obarví části tělesa vlastními barvami pro tisk více barvami (Malování): vyplnit plochu k ostrým hranám, kulatá skvrna, tah štětcem po dráze, vodorovný pás v dané výšce, laso v rovinném pohledu nebo vyplnění drobných zbloudilých mezer; gumovat, smazat vše; uloží se s tělesem a do 3MF se zapíše jako obarvené plochy; nahradit jednu barvu všude jinou; vyhladit okraje barev a zrcadlit tah i na druhou stranu tělesa |
| `layerling_support_rib` | postaví tenké podpěrné žebro pod spodní plochu dílu tištěného šikmo na hraně, s můstky vysokými jednu vrstvu (Podpěrné žebro) |
| `layerling_stencil_bridges` | drží části desky s textem prořezaným skrz, které by vypadly, můstky sloučenými s deskou, o zadané šířce a výšce (Můstky šablony) |
| `layerling_mate_faces` | přiloží plochy dvou objektů proti sobě nebo do společné roviny, srovná dvě kulaté plochy na jednu osu nebo přesune bod (či až tři dvojice bodů) na cílové body |
| `layerling_open_group` | otevře sloučený celek k úpravě částí, i uvnitř jiného otevřeného celku |
| `layerling_close_group` | potvrdí úpravu celku nebo ji zruší |
| `layerling_add_to_group` | vloží samostatné objekty do skupiny, aniž by ji otevřel |
| `layerling_take_out_of_group` | vyjme jeden díl ze skupiny, aniž by ji otevřel |
| `layerling_group_objects` | sloučí objekty |
| `layerling_ungroup_objects` | rozloží sloučení |
| `layerling_boolean_cut` | odečte výřezy od plných těles |
| `layerling_intersect_objects` | zachová pouze společný průnik objektů |
| `layerling_hull_objects` | obalí objekty jedním vypouklým tělesem, jako by byly zataveny ve fólii (obal) |
| `layerling_blend_objects` | nechá objekty plynule přejít jeden do druhého, se zaoblenou výplní (Slít) |
| `layerling_make_adapter` | vytvoří adaptér mezi dvěma tělesy: nové těleso od konce jednoho ke konci druhého, plné nebo s průchodem (Adaptér) |
| `layerling_cookie_cutter` | vytvoří z objektů vykrajovátko: stěnu s řeznou hranou a lem kolem zrcadleného obrysu (Vykrajovátko); nebo otevřené vykrajovátko se samostatným razítkem a rukojetí (`stamp: true`) |
| `layerling_flexi_joints` | rozřeže ploché těleso na články s klouby tištěnými na místě, které se ohýbají do stran nebo nahoru a dolů (Flexi klouby) |
| `layerling_jigsaw_puzzle` | rozřeže ploché těleso s libovolným obrysem na dílky puzzle, i s barvami a vystouplými částmi, na přání s rámečkem a čísly na zadní straně (Puzzle) |
| `layerling_make_lid` | vytvoří víko pro těleso otevřené nahoře: vkládací, nasazené nebo ploché, se zvoleným lícováním a případně magnety (Víko) |
| `layerling_make_mold` | vytvoří ze vzoru formu nebo raznici: dvoudílnou formu k odlévání (také ve čtyřech částech, litou spárou, s otvorem pro knot), rámeček na silikon, tenkou silikonovou formu se skořepinou, formu s jádrem pro nádobu, dvě vaničky pro lití polovin formy, sádrovou licí formu z dílů s tištěnými krabicemi k jejich lití, otevřenou formu nebo razník s matricí pro tenký materiál; odpoví, kolik materiálu namíchat (Formy a raznice) |
| `layerling_bar_between_points` | vytvoří tyč mezi dvěma body, válec s průměrem a délkou, o kterou přesahuje za každý bod (Tyč podél měření) |
| `layerling_make_cable_channel` | vede kulatý kanál pro kabel tělesem od vstupu k výstupu a sám najde cestu s plynulými ohyby (Kabelový kanál) |
| `layerling_loft_sketches` | spojí 2 až 12 těles z náčrtu do přechodu, rovně od obrysu k obrysu nebo hladce skrz všechny (Přechod mezi náčrty) |
| `layerling_separate_parts` | rozdělí tvar na jeho nespojené části, těleso z náčrtu na jedno těleso za každý obrys |
| `layerling_split_objects` | rozdělí tělesa nebo výřezy rovinou na dvě části |
| `layerling_list_edges` | vypíše skutečné CAD hrany objektu |
| `layerling_apply_edge_treatment` | zkosí nebo zaoblí vybrané hrany |
| `layerling_change_edge_treatment` | dá existujícímu zkosení nebo zaoblení jiný rozměr; novější se vytvoří znovu |
| `layerling_add_moulding` | položí římsu, soklovou lištu nebo rám podél vybraných hran jako samostatné těleso |
| `layerling_hollow_object` | vytvoří dutinu s rovnoměrnou stěnou |
| `layerling_cut_out` | vyřízne jedno nebo více těles z jiného, aby k sobě pasovala: díly zůstanou (`partId` nebo `partIds`), kopie zvětšené o vůli se odečtou od druhého tělesa; s `keepBoth` (pro jeden díl) je díl řezným tvarem a těleso se na místě rozřízne na dvě části; `removeLoose` navíc odstraní uvolněné díly zanechané uvnitř dutého řezacího tvaru |
| `layerling_punch` | prorazí obrys jednoho tělesa, při pohledu podél x, y nebo z, skrz druhé nebo do hloubky `depth` mm; razník zůstane a nemusí se ho dotýkat; při průrazu skrz odstraní `removeLoose` uvolněná jádra uvnitř dutého obrysu |
| `layerling_break_bricks` | zboří zeď s volnými cihlami tam, kde ji zakrývá jiné těleso, až na ruinu |
| `layerling_offset_object` | odsadí všechny plochy tělesa pro vůli lícovaného spoje: zvětší nebo zmenší těleso, nebo přidá zvětšenou kopii jako díru, nebo posune jen boky |
| `layerling_list_faces` | vypíše plochy přesného tělesa |
| `layerling_delete_faces` | smaže plochy a uzavře mezeru |
| `layerling_array_objects` | opakuje objekty v řadě, v mřížce nebo po kružnici |
| `layerling_bundle_objects` | seskupí objekty jako Ctrl+B: společný pohyb, zachované barvy a typy, samostatná tělesa při exportu |
| `layerling_layer_text` | vytvoří vrstvenou jmenovku: písmena, širší okraje a souvislou podložku; podporuje otvor na kroužek, rohy po vrstvách, úpravu hran písmen a seznam jmen; `flush` zapustí vrstvy do spodní, takže všechny barvy končí v jedné rovné ploše (true, false nebo hloubka 0,2 až 5 mm) |
| `layerling_text_block` | vytvoří textový blok: text se stane prvním z několika řádků, každý samostatným textem pod tím nad ním, zarovnaných vlevo, na střed nebo vpravo, každý řádek stejně velký nebo menší |
| `layerling_layer_icon` | vytvoří vrstvený štítek ze SVG nebo vysunutého náčrtu, s rozšířenými okraji a souvislou podložkou; umožní změnit šířku a vrstvy i rozmístit více kopií na podložku; `flush` zapustí vrstvy do spodní, takže všechny barvy končí v jedné rovné ploše (true, false nebo hloubka 0,2 až 5 mm) |
| `layerling_create_qr_code` | vytvoří z textu nebo webové adresy QR kód jako {{ui:shape.qrCode}} v knihovně tvarů – samotný kód, vystouplý na destičce nebo vyrytý, s opravou chyb, šířkou, výškou, klidovou zónou a na přání jako otvor; varuje, když modul klesne pod 0,8 mm |
| `layerling_create_light_letters` | vytvoří díly světelného nápisu jako {{ui:shape.lightLetters}} v knihovně tvarů – z textu v libovolném písmu, z kresby SVG nebo z obrysu tělesa, s výškou písmen, hloubkou, krytem, LED páskem, průchody pro kabel, otvory k zavěšení a lištou nebo deskou; řekne, která písmena jsou pro pásek příliš úzká a od jaké výšky se vejde, a když dostane ID nápisu, vytvoří ho znovu; s `form` "channel" místo toho vytvoří otevřené žlábky na LED trubici a vypíše kusy k nařezání |
| `layerling_create_tool_insert` | vytvoří podnos s lůžky přesně podle nástrojů jako {{ui:shape.toolInsert}} v knihovně tvarů – z fotografie nástrojů na listu papíru (A4, Letter a další formáty, nebo se zadanými rohy listu) nebo z kresby SVG, s místem kolem nástrojů, hloubkou lůžek, dnem, prohlubněmi pro prsty, a jako blok do krabice nebo zásuvky nebo jako krabičku Gridfinity |
| `layerling_create_sbc_board` | vloží desku SBC ve skutečné velikosti jako {{ui:shape.sbcBoard}} v knihovně tvarů – 27 desek včetně Raspberry Pi, Pico, Arduino, ESP32 a BIGTREETECH Pi, s otvory a konektory, vůlí kolem okrajových konektorů, polohou a jako výřez pro krabičku |
| `layerling_create_fan` | vloží ventilátor ve skutečné velikosti jako {{ui:shape.fan}} v knihovně tvarů – 16 radiálních dmychadel a axiálních ventilátorů (například radiální 5015 nebo axiální 30 x 10); sání, výfuk a otvory pro šrouby mohou vyčnívat a prořezat stěnu |
| `layerling_create_stepper_motor` | vloží krokový motor ve skutečné velikosti jako {{ui:shape.stepperMotor}} v knihovně tvarů – NEMA 17 s tělem dlouhým 20, 34, 40, 48 nebo 60 mm; středicí osazení, otvory pro šrouby a konektor mohou vyčnívat a prořezat stěnu |
| `layerling_create_linear_rail` | umístí lineární kolejnici ve skutečné velikosti, jako {{ui:shape.linearRail}} v knihovně tvarů - MGN9 nebo MGN12, dlouhou 50 až 1500 mm; jako otvor vyřízne své lůžko a otvory pro šrouby |
| `layerling_create_linear_carriage` | umístí vozík takové kolejnice - MGN9C, MGN9H, MGN12C nebo MGN12H; s `rail` sedí na této kolejnici a klouže po ní |
| `layerling_create_folding_handle` | vloží sklopné držadlo, jako {{ui:shape.foldingHandle}} v knihovně tvarů: vytištěné rovnou smontované s držáky a čepy, na ploše nebo zapuštěné ve vlastní misce |
| `layerling_create_french_cleat` | vloží French cleat, jako {{ui:shape.frenchCleat}} v knihovně tvarů: lištu na zeď, lištu na předmět nebo obě, se šikminou a zahloubenými otvory pro šrouby |
| `layerling_create_energy_chain` | vloží energetický řetěz, jako {{ui:shape.energyChain}} v knihovně tvarů: články ve spirále tištěné v jednom kuse, 10 × 15 nebo 15 × 20, na přání s koncovými díly a dvířky |
| `layerling_create_drawer_cabinet` | vloží skříňku se zásuvkami jako {{ui:shape.drawerCabinet}} v knihovně tvarů: ploché stěny, které se zasouvají do sebe, a odpovídající zásuvku, nebo vše složené k prohlížení |
| `layerling_reference_image` | přidá referenční obrázek z obrázku jako {{ui:import.referenceImage}}, nebo jeden posune, otočí, kalibruje (dva body obrázku a jejich skutečná vzdálenost), zprůhlední nebo zamkne - pomůcka, která se nikdy neexportuje ani netiskne; `trace` udělá z tmavé nebo světlé části těleso náčrtu, které na něm stojí; s `paint` namaluje obrázek na tělesa |
| `layerling_measure_section` | změří tloušťku stěny, mezeru či vůli v řezu mezi body přichycenými k obrysu |
| `layerling_show_overhangs` | zapne šrafování převisů, nastaví úhel a oznámí plochu vyžadující podpěry pro každé těleso |
| `layerling_estimate_print` | odhadne objem, hmotnost a délku filamentu výběru nebo projektu, pro plný tisk i přibližně se stěnami a výplní |
| `layerling_check_clearance` | před tiskem zkontroluje, které díly se překrývají, dotýkají nebo jsou blíž než minimální vůle (Zkontrolovat vůli), i oddělené díly jednoho objektu, a kolik místa má po straně zavřené víko |
| `layerling_fit_piece` | vyřízne ze dvou dílů místo, kde do sebe zapadají, jako dva malé kusy k vytištění předem (Vytvořit zkušební kus) |
| `layerling_printer_play` | načte, nastaví nebo smaže vůli tiskárny ({{ui:workspace.printerPlay}} v nastavení) a položí test vůle, který ji změří |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | před tiskem zkontroluje, co by se pokazilo: příliš tenké stěny pro trysku, díly ve vzduchu, malou opěru na podložce, převisy a otevřené sítě (Zkontrolovat tisk) |
| `layerling_check_layers` | rozřeže tisk na vrstvy a po vrstvách vypíše, co by se pokazilo: převisy, místa bez opory, mosty, tenké stěny, malé ostrůvky, díl v podložce (Analýza tisku) |
| `layerling_final_check` | poslední krok, než AI prohlásí návrh za hotový: spustí tři kontroly (vůle, tisk, vrstvy) na všech viditelných objektech, porovná požadované rozměry a vypíše, co je špatně, o čem je třeba rozhodnout a co zkontrolováno nebylo |
| `layerling_split_bolt` | rozdělí šroub nebo závitovou tyč podélně osou a položí obě poloviny na řezné plochy k tisku, volitelně se středicími kolíky |
| `layerling_add_reference_points` | vytvoří referenční body na středech, rozích, středech hran nebo zadaných souřadnicích |
| `layerling_list_reference_points` | vypíše referenční body s identifikátory a polohami |
| `layerling_remove_reference_points` | odstraní vybrané nebo všechny referenční body |
| `layerling_add_guide_lines` | přidá přerušované vodicí čáry rovnoběžné s hranami horní plochy (s odsazením v mm) nebo mezi přesnými souřadnicemi |
| `layerling_list_guide_lines` | vypíše vodicí čáry s jejich id a koncovými body |
| `layerling_remove_guide_lines` | smaže vodicí čáry podle id nebo všechny najednou |
| `layerling_list_notes` | čte poznámky uživatele s textem, tělesem, ke kterému je každá připnutá, a zda jde o zadání pro AI |
| `layerling_wait_for_notes` | čeká, až u poznámky zaškrtnete {{ui:note.forAi}}, a požadavek hned předá |
| `layerling_add_note` | dá na model poznámku, připnutou k objektu nebo volnou na desce |
| `layerling_update_note` | změní poznámku nebo na ni odpoví; odpověď zadání uzavře |
| `layerling_remove_notes` | smaže poznámky podle id |
| `layerling_inspect_errors` | přečte poslední hlášení a chybu i zprávy z celé relace |
| `layerling_wrap_around_cylinder` | obtočí rovinné těleso, SVG nebo text kolem válce jako reliéf či rytinu; s `ids` několik těles společně kolem jedné osy |
| `layerling_take_rotation_as_zero` | vezme současné natočení sítě jako 0: těleso zůstane stát, jeho úhly jsou 0; obyčejná skupina se sloučí znovu tam, kde stojí, její díly si ponechají rozměry; s `point` a `normal` rovné plochy místo toho zarovná rám podle této plochy bez pohybu tělesa (i při 0°) |
| `layerling_texture_surface` | nanese na těleso povrchovou texturu: drážky, vroubkování, plástev nebo výstupky; později ji také změní nebo odebere |
| `layerling_simplify_mesh` | sníží počet trojúhelníků sítě na zadané procento nebo počet |
| `layerling_make_exact` | převede importovanou síť na přesné CAD těleso: roviny, válce, kužele, koule a toroidy se stanou skutečnými plochami, hrany se čistě zaoblí a STEP je ponese |
| `layerling_save_custom_shape` | uloží tělesa jako vlastní tvar na serveru nebo v prohlížeči pro další projekty |
| `layerling_new_design_from_selection` | vytvoří nový návrh jen z vybraných těles (nebo `ids`) s aktuálním pohledem; volitelné `remove: true` po uložení odstraní zkopírovaná tělesa z otevřeného návrhu v jednom kroku zpět |
| `layerling_list_custom_shapes` | vypíše vlastní tvary na serveru i v prohlížeči |
| `layerling_insert_custom_shape` | vloží vlastní tvar do otevřeného projektu, případně na zadanou polohu x/z |
| `layerling_delete_custom_shape` | odstraní uložený vlastní tvar; vložená tělesa zůstanou |
| `layerling_show_workplane` | skryje nebo zobrazí podložku s mřížkou, pouze změna pohledu |
| `layerling_focus_mode` | zapne a vypne režim soustředění: skryje titulní řádek a zápatí pro více místa (jen rámec editoru) |
| `layerling_view_mode` | zapíná a vypíná náhled (lišty a panely pryč, pracovní rovina zůstane) nebo prezentaci (jen model, na celou obrazovku); uloží jednu otáčku jako video nebo animovaný GIF; dá prezentaci vlastní pozadí; zobrazí text vedle modelu; rozloží díly od sebe |
| `layerling_detail_level` | přečte nebo nastaví úroveň detailů editoru či náčrtu: kolik pomůcek se kolem modelu kreslí (jen zobrazení) |
| `layerling_set_section_view` | zapne pohled v řezu, aniž by skutečně rozdělil tělesa |
| `layerling_measurements` | zobrazí nebo skryje měření měřicího nástroje a vypíše je s jejich délkami, a skryje nebo zobrazí rozměry kolem výběru jako [[Q]], a zadá délku pro jedno z nich, což posune těleso na jeho konci jako kliknutí na číslo |
| `layerling_measure_angle` | měří úhel jako úhloměr: ve vrcholu ze tří bodů, mezi dvěma rovnými plochami nebo čáry vůči osám, a ukáže ho v pohledu |
| `layerling_saved_view` | uloží aktuální pohled pod klávesu 7, 8, 9 nebo 0 a vrátí se k němu, jako Shift+klávesa a klávesa (jen pohled); nastaví také úvodní pohled nových návrhů; s frame přiblíží pohled tak, aby zadané objekty nebo všechny viditelné vyplnily pohled, jako F |
| `layerling_build_plates` | vypíše, přidá, pojmenuje, seřadí a odebere tiskové podložky, přesune objekty na podložku a rozmístí je na podložky, jako lišta podložek |
| `layerling_clear_history` | trvale vymaže historii kroků zpět, vyžaduje `confirm: true` |
| `layerling_delete_history_steps` | natrvalo smaže jednotlivé stavy historie, nikdy ten aktuální, jako koš vedle kroku v seznamu zobrazení historie; potřebuje `steps` a `confirm: true` |
| `layerling_list_backups` | vypíše automatické zálohy (Dřívější verze) otevřeného návrhu, s `all: true` všech návrhů v tomto prohlížeči |
| `layerling_open_backup` | otevře zálohu podle jejího `id` jako nový návrh, nikdy nesvázaný s původním souborem |
| `layerling_set_history_view` | zobrazí starší stav projektu bez změny současného; editační nástroje do zavření historie odmítnou s chybou |
| `layerling_restore_from_history` | vrátí objekty (i díly ve skupinách) ze staršího stavu do návrhu jako kopie, jako tlačítko „Vrátit do návrhu“ v historii - jeden krok, který Zpět vrátí |
| `layerling_export_section_svg` | vrátí obrysy řezu jako SVG v měřítku 1:1 ze stejných těles jako běžný export |
| `layerling_sketch_from_section` | vytvoří z obrysů na rovině řezu náčrt ležící na řezu: otevřený v editoru k úpravě, nebo rovnou postavený jako těleso zadané výšky |
| `layerling_sketch_from_face` | vytvoří z obrysu rovné strany objektu, včetně otvorů, náčrt ležící na této straně: otevřený v editoru k úpravě, nebo rovnou postavený jako těleso zadané výšky |
| `layerling_sketch_from_outline` | vytvoří z obrysu celých objektů při pohledu kolmo na aktuální pracovní rovinu náčrt na ní: otevřený v editoru k úpravě, nebo rovnou postavený jako těleso zadané výšky |
| `layerling_export_drawing` | vytvoří technický výkres tří pohledů v měřítku 1:1 na listu ISO s celkovými rozměry a tabulkou kruhových otvorů, jako SVG nebo PDF |
| `layerling_export_mesh` | zapíše soubor exportního okna jako STL, 3MF, OBJ, STEP, SVG (pohled shora, půdorys, viditelné hrany nebo aktuální pohled jako čáry) nebo DXF pro laserové řezání ze stejných těles; na cestu v tomto počítači nebo jako base64; existující soubor se nahradí jen s `overwrite` |
| `layerling_save_project` | uloží celý upravitelný návrh jako soubor .lyl na cestu v počítači, kde běží server MCP, bez dialogu; existující soubor se nahradí jen s `overwrite`, zapisuje se přes dočasný soubor a cíl Ctrl+S v editoru zůstává, jaký byl |
| `layerling_open_project` | otevře uložený soubor .lyl z cesty v počítači, kde běží server MCP, jako nový návrh, stejně jako když soubor otevřete sami; nový návrh není se souborem spojený, změny zapíšete zpět pomocí `layerling_save_project` na stejnou cestu s `overwrite` |
| `layerling_list_attachments` | vypíše soubory připojené k návrhu (název, typ, velikost), jak je ukazuje panel Přílohy |
| `layerling_get_attachment` | přečte jeden připojený soubor, jeho bajty jako base64, jako Stáhnout v panelu |
| `layerling_add_attachment` | připojí soubor zadaný jako base64, s kontrolami panelu; už připojený název přepíše jen s `replace` |
| `layerling_rename_attachment` | dá připojenému souboru jiný název; obsah zůstane |
| `layerling_remove_attachment` | natrvalo odebere připojený soubor; vyžaduje `confirm: true` |
| `layerling_set_workplane` | položí pracovní rovinu na plochu tělesa nebo zpět na podložku a přepíná její viditelnost |
| `layerling_capture_image` | pořídí snímek zepředu, shora, z boku, šikmo z rohu a z dalších pohledů |

AI tak může kontrolovat vlastní práci: něco vytvoří, pořídí snímek, vyhodnotí ho a návrh upraví.

## Příklad

Můžete zadat: „Vytvoř kulatou krabičku o průměru 60 mm a výšce 40 mm, se stěnou 2,5 mm a otevřeným vrškem. Přidej ploché víčko s nápisem Čaj po oblouku.“ AI vytvoří válce, v jednom udělá dutinu, na víčko umístí obloukový text a snímky zkontroluje výsledek.

> **Tip:** Zadávejte konkrétní rozměry a účel dílu, například „držák na tyč 12 mm, musí se vejít na Bambu Lab A1“. AI tak může lépe rozhodovat. Sledujte postup: kdykoliv můžete zasáhnout, protože pracujete ve stejném editoru.
