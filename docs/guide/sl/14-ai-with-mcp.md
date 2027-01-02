---
title: Gradnja z umetno inteligenco (MCP)
summary: Kako pomočnik z umetno inteligenco, kot je Claude ali Codex, v tvojem odprtem urejevalniku ustvarja, spreminja in združuje oblike ter posname slike pogleda.
---

layerling prinaša strežnik MCP. MCP je standard, prek katerega lahko pomočnik z umetno inteligenco uporablja orodja v drugih programih. S tem odjemalec z umetno inteligenco, kot je Claude ali Codex, vidi odprt zavihek urejevalnika in v njem dela: ustvarja oblike, spreminja mere, združuje v skupine, reže, zaokroža robove, bere prizor in snema slike pogleda. Ti opišeš del, umetna inteligenca ga zgradi, ti gledaš in kadarkoli posežeš vmes.

Most med odjemalcem z umetno inteligenco in urejevalnikom teče **lokalno na tvojem računalniku**. Vseeno upoštevaj: kar umetna inteligenca prebere, torej prizor in slike pogleda, gre ponudniku tvojega odjemalca z umetno inteligenco, tako kot vsak drug vnos tam.

> **Pomembno:** Most MCP je v razvojnem strežniku, ki ga sam zaženeš na svojem računalniku. Na layerling.com in v namestitvah s statičnim gostovanjem je izklopljen. Kopija, ki jo upravljaš sam, na primer slika Docker na NAS, ga lahko vklopi z dostopnim ključem; glej »Kopija na NAS ali strežniku« spodaj.

> **Najlažje: vprašaj svojo umetno inteligenco.** Svojemu pomočniku z umetno inteligenco daj naslov tega projekta, `https://github.com/henmedia/layerling`, in napiši: »S tabo bi rad gradil 3D-modele v layerlingu prek njegovega strežnika MCP. Prosim, vse nastavi na mojem računalniku.« Prenese in namesti layerling, se sama poveže s strežnikom MCP in ti pove, ko je vse pripravljeno. Za to potrebuješ umetno inteligenco, ki lahko dela na tvojem računalniku, na primer zavihek Code v aplikaciji Claude, Claude Code, Codex, Antigravity ali Grok Build; klepet v brskalniku ne more ničesar namestiti. Če ne gre, sledi spodnjim korakom.

## Korak za korakom za začetnike

Za to ti ni treba znati programirati.

**Ali pa to narediš sam, v sistemu Windows z aplikacijo Claude, v petih korakih:**

**1. Namesti layerling.** Odpri meni Start, vtipkaj `PowerShell` in odpri Windows PowerShell. Kopiraj to vrstico, jo z desnim klikom prilepi v okno in pritisni Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Namesti, kar layerling potrebuje, prenese layerling v mapo `layerling` v tvoji uporabniški mapi (`C:\Users\<tvoje ime>\layerling`) in ga odpre v brskalniku. Prvič to traja nekaj minut.

![Windows PowerShell s prilepljeno vrstico. Pritisni Enter in začne se.](still:ai-quickstart-powershell)

**2. Pusti layerling teči.** layerling teče, dokler je okno PowerShell odprto, in umetna inteligenca lahko gradi samo, ko teče. Naslednjič namesto tega dvakrat klikni »Start layerling« na namizju.

**3. Namesti aplikacijo Claude.** Namesti aplikacijo Claude za Windows in se prijavi. Zavihek Code iz naslednjega koraka je del plačljivih paketov Claude.

**4. Odpri mapo layerling v zavihku Code.** V aplikaciji Claude zgoraj preklopi na Code in kot delovno mapo izberi mapo `layerling` v svoji uporabniški mapi. layerling že prinaša vse, kar Claude potrebuje, da najde njegova orodja. Če Claude vpraša, ali sme uporabljati strežnik MCP »layerling« iz te mape, mu to dovoli.

**5. Povej Claudu, kaj naj zgradi.** Na primer: »Uporabi orodja layerling in mi zgradi okroglo škatlo s premerom 60 mm in višino 40 mm, s steno 2,5 mm.« Če noben urejevalnik ni odprt, ga Claude odpre v tvojem brskalniku, tam korak za korakom zgradi škatlo in dela slike, da preveri svoje delo. Ti gledaš in lahko kadar koli sam kaj spremeniš.

**Na Macu** gre enako, s temi spremembami. V 1. koraku odpri aplikacijo Terminal (pritisni Cmd+preslednica, vpiši `Terminal` in pritisni Enter), prilepi to vrstico in pritisni Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Če manjka Git ali Node.js, ti skript pove, kaj naj namestiš (Git ponudi macOS v oknu, Node.js je namestitveni program na nodejs.org); nato isto vrstico zaženi še enkrat. V 2. koraku se bližnjica na namizju prav tako imenuje »Start layerling«. V 3. koraku namesti aplikacijo Claude za Mac.

> **Namig:** Če kaj ne deluje, povej Claudu, kaj vidiš. Napako zna prebrati in jo večinoma odpravi sam. Če se v urejevalniku nič ne zgodi, najprej preveri, ali layerling še teče (korak 2).

## Nastavitev

Najprej poskusi najlažjo pot z začetka tega poglavja: svoji umetni inteligenci daj naslov projekta in naj vse nastavi sama. Spodnji koraki so za ročno nastavitev ali za primer, ko to ne gre.

1. Prenesi layerling z [GitHuba](https://github.com/henmedia/layerling) in ga v mapi projekta zaženi z `npm run dev`. Nameščen mora biti Node.js. V Windowsih to opravi hitra vrstica za začetek v README.
2. Odpri zavihek urejevalnika, na primer `http://127.0.0.1:3000/?editor=1`. To lahko prepustiš umetni inteligenci: ko urejevalnik ni odprt, prvo orodje, ki ga potrebuje, zažene brskalnik z urejevalnikom in počaka, da se poveže. To velja za layerling na tvojem računalniku; kopija na NAS-u ali strežniku zahteva, da urejevalnik odpreš sam. Z `LAYERLING_MCP_OPEN_EDITOR=0` za strežnik MCP to izklopiš.
3. Poveži svojega odjemalca z umetno inteligenco s strežnikom MCP. Odjemalec ga zažene sam z `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Nič ni treba nameščati: projekt prinaša `.mcp.json`, ki vpiše strežnik, in veščino v `.claude/skills/layerling-mcp-skill`. Odpri mapo layerling v Claude Code in na primer prosi: »Uporabi orodja layerling MCP, naštej moje odprte urejevalnike in poglej prizor.«

### Claude Desktop

Claude Desktop ne bere datotek projekta. Strežnik vpiši v njegovo lastno konfiguracijo. Za predlogo služi `docs/mcp/claude-desktop-config.example.json` v projektu, v kateri pot do skripte zamenjaš z absolutno potjo na svojem računalniku. Potem Claude Desktop znova zaženi.

### Codex

Veščino iz `docs/skills/layerling-mcp-skill` kopiraj v svojo mapo veščin Codex, strežnik vpiši v svojo konfiguracijo Codex po `docs/mcp/codex-config.example.toml` in Codex znova zaženi.

### Antigravity

Google Antigravity (aplikacija in v ukazni vrstici `agy`) sam najde veščino v mapi projekta, v `.agents/skills/layerling-mcp-skill`. Strežnik vpiši v globalne nastavitve Antigravity, `~/.gemini/config/mcp_config.json` (v aplikaciji pod Customizations › Installed › MCP Servers), po predlogi `docs/mcp/antigravity-config.example.json` z absolutno potjo do skripta na tvojem računalniku; datoteke s strežnikom v mapi projekta Antigravity ne prebere. Nato začni nov pogovor, in če se orodja ne pokažejo, Antigravity znova zaženi. Gemini CLI od junija 2026 ne deluje več z osebnimi računi Google; nadomešča ga Antigravity.

### Grok Build

Grok Build, orodje za ukazno vrstico podjetja xAI (`grok`), prebere tudi datoteko `.mcp.json` projekta: zaženi ga v mapi layerling in strežnik je tam. Drugje ga dodaš z ukazom `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, s polno potjo na tvojem računalniku. Klepet Grok na spletni strani, v njegovi aplikaciji ali na X tega ne zmore, ker na tvojem računalniku ne more ničesar zagnati. Sami Grok Build še nismo preizkusili.

Podrobna navodila za vsak odjemalec so v [README na GitHubu](https://github.com/henmedia/layerling/blob/main/README.sl.md#spretnost-layerling-mcp).

## Kopija na NAS ali strežniku

Kopija, ki jo upravljaš sam, lahko dovoli odjemalcu z umetno inteligenco, da njene odprte urejevalnike upravlja prek omrežja. To je privzeto izklopljeno, saj lahko kdor upravlja most, bere in spreminja odprte načrte. Na strežniku nastavi `LAYERLING_MCP_REMOTE` na `true` in `LAYERLING_MCP_TOKEN` na skrivnost z vsaj 16 znaki (pri sliki Docker pod `environment:` v datoteki Compose; nova gradnja ni potrebna). Odpri zavihek urejevalnika te kopije in ga pusti odprtega, odjemalcu MCP pa daj naslov in isti ključ: `LAYERLING_URL=http://nas:3000` in `LAYERLING_MCP_TOKEN=<ključ>`.

Samo odjemalec s ključem lahko našteje ali upravlja urejevalnike. Strani urejevalnika ga ne potrebujejo, štejejo pa samo pod naslovom ali imenom, ki ga lahko uporablja samo tvoje lastno omrežje (naslov IP, ime brez pike ali tako na `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` ali `.localhost`); prava domena za povratnim posrednikom pride v `LAYERLING_MCP_ALLOWED_HOSTS`. Uporabljaj ga v omrežju, ki mu zaupaš, in HTTPS čez to. Podrobnosti so v README.

## Kaj zna umetna inteligenca

Umetna inteligenca dela z istimi funkcijami kot ti, teče po isti poti kot tvoje upravljanje v urejevalniku. Nove funkcije programa layerling dobijo svoje dejanje MCP kar zraven. Orodja:

| Orodje | Kaj naredi |
| --- | --- |
| `layerling_list_editors` | našteje odprte zavihke urejevalnika |
| `layerling_rename_project` | projektu da ime, kot svinčnik ob imenu projekta |
| `layerling_open_editor` | odpre nov zavihek urejevalnika v privzetem brskalniku in počaka, da se poveže (samo na tvojem računalniku) |
| `layerling_read_scene` | prebere prizor, izbor, enote in natančne mere vseh objektov |
| `layerling_list_objects` | našteje vse objekte z merami, lego, zasukom in oznako |
| `layerling_select_objects` | izbere objekte |
| `layerling_hide_others` | skrije vse razen izbora ali navedenih objektov, v enem koraku razveljavitve |
| `layerling_delete_objects` | izbriše objekte |
| `layerling_move_object` | premakne objekt na drugo mesto na seznamu objektov |
| `layerling_shape_settings` | vrne nastavitve ene ali več vrst oblik z enotami in mejami; umetna inteligenca jih poišče, preden jih nastavi |
| `layerling_create_shape` | ustvari obliko: kvader, valj, besedilo (tudi ukrivljeno), navoj, zobnik, skicirano telo in vse druge. Z `wheelCompanion` dobi pnevmatika platišče, ki se ji prilega, ali platišče svojo pnevmatiko. |
| `layerling_import_file` | uvozi datoteko kot okno za uvoz, barvni OBJ ali 3MF kot eno telo na barvo, 3MF z več objekti kot eno telo na objekt, telo, ki je zaprto šele z vsemi svojimi barvami skupaj, kot eno pobarvano telo |
| `layerling_add_font` | doda lastno pisavo za besedilo, iz datoteke TrueType, OpenType ali WOFF; ostane v brskalniku, načrt obdrži samo črke od A do Z, od a do z in druge uporabljene črke |
| `layerling_list_fonts` | našteje priložene in lastne pisave, z oznako in imenom |
| `layerling_import_mesh` | prinese mrežo trikotnikov v načrt |
| `layerling_update_object` | spremeni mere, lego, barvo, ime, telo ali luknjo in vse, kar oblika še ima, pri besedilu tudi rob črk; mapa na seznamu predmetov |
| `layerling_align_objects` | poravna objekte drug z drugim |
| `layerling_scale_objects` | poveča objekte za odstotno vrednost, skupaj ali vsak zase ali v modelarsko merilo, npr. 1:87 |
| `layerling_lay_flat` | položi objekt s ploskvijo na ploščo |
| `layerling_place_on_face` | postavi objekte na ploskev drugega, tudi poševno, kot tipka C |
| `layerling_perforate_face` | vreže vzorec lukenj v ravno ploskev ali okrog stene valja, cevi ali izvrtine, luknje ostanejo kot luknje, združene v skupino s telesom |
| `layerling_thread_insert` | naredi luknjo za vtisnjeni navojni vložek (M2 do M8, 1/4-20 ali lastna velikost) v ravno ploskev ali v zunanjo steno valja ali cevi, potem ko preveri, da sta stena ob luknji in globina za njo dovolj veliki; luknja ostane kot luknja, združena v skupino s telesom; `spots` jih naredi več naenkrat, v vrsti, v krogu, ob robu, v kotih ali okoli stene, in enako na drugi strani |
| `layerling_magnet_pocket` | izreže ležišče za okrogel magnet (od 2 × 1 do 12 × 3 mm ali lastna velikost) z ožjo jamico za lepilo pod njim v ravno ploskev ali zunanjo steno valja ali cevi, po enakem preverjanju, in enako ležišče nasproti v delu, ki se tam dotika; vsako ostane luknja, združena s svojim delom; `spots` jih naredi več naenkrat, kot pri navojnem vložku |
| `layerling_drilling_jig` | naredi natisnjeno vrtalno šablono za ploskev: vodilne luknje na mestih, ki jih razporediš, ali pri okroglih luknjah, ki jih ploskev že ima, za M2 do M8, palčne in lesne vijake ali lasten sveder, s prisloni, čepom ali ovratnikom, ki določijo lego, in po želji s prostorom za jeklene puše; na okrogli steni kot sedlo ali tulec. Telo se ne spremeni |
| `layerling_sweep_sketch` | povleče pravokoten ali okrogel prerez vzdolž poti iz točk kot eno natančno telo; sklenjena pot da obroč |
| `layerling_push_face` | ravno ploskev potegne navzven ali vanjo izreže žep, ali več ploskev enega telesa hkrati (`targetFaces`), z odmikom od roba in polmerom vogalov; nov del je telo iz skice, združeno v skupino s telesom, ali samostojno telo s `separate` |
| `layerling_paint` | pobarva dele telesa v lastnih barvah za tisk v več barvah (Barvanje): zapolni ploskev do ostrih robov, okrogla lisa, poteza čopiča vzdolž poti, vodoraven pas na višini, laso v ravnem pogledu ali zapolni majhne zatavane vrzeli; radiranje, odstrani vse; shrani se s telesom in se v 3MF zapiše kot pobarvane ploskve; povsod zamenja eno barvo z drugo; zgladi robove barv in potezo zrcali tudi na drugo stran telesa |
| `layerling_support_rib` | postavi tanko podporno rebro pod spodnjo ploskev dela, natisnjenega poševno na robu, z mostički, visokimi eno plast (Podporno rebro) |
| `layerling_stencil_bridges` | drži dele plošče z besedilom, izrezanim skoznjo, ki bi izpadli, z mostički, združenimi s ploščo, v podani širini in višini (Mostički šablone) |
| `layerling_mate_faces` | položi ploskev enega objekta na ploskev drugega, drugo proti drugemu ali poravnano, postavi dve okrogli ploskvi na eno os ali premakne točko (ali do tri pare točk) na ciljne točke |
| `layerling_open_group` | odpre skupino, da so njeni deli posamezno spremenljivi, tudi skupino v odprti |
| `layerling_close_group` | jo spet zapre (»Končano«) ali prekine |
| `layerling_add_to_group` | doda samostojne predmete v skupino, ne da bi jo odprl |
| `layerling_take_out_of_group` | vzame en del iz skupine, ne da bi jo odprl |
| `layerling_group_objects` | združi objekte v skupino |
| `layerling_ungroup_objects` | razpusti skupine |
| `layerling_boolean_cut` | reže telesa z luknjami |
| `layerling_intersect_objects` | obdrži samo to, kar imajo objekti skupnega (presek) |
| `layerling_hull_objects` | ovije objekte v eno izbočeno telo, kot bi jih skrčili v folijo (ovojnica) |
| `layerling_blend_objects` | poskrbi, da predmeti mehko prehajajo drug v drugega, z zaobljenim polnilom (Zlij) |
| `layerling_make_adapter` | ustvari adapter med dvema telesoma: novo telo od konca enega do konca drugega, polno ali s prehodom (Adapter) |
| `layerling_cookie_cutter` | iz predmetov naredi modelček za piškote: steno z rezilnim robom in rob okoli zrcaljenega obrisa (Modelček); ali odprt modelček z ločeno ploščo štampiljke in ročajem (`stamp: true`) |
| `layerling_flexi_joints` | razreže plosko telo na člene z zgibi, natisnjenimi na mestu, ki se gibljejo vstran ali zlagajo gor in dol (Flexi zgibi) |
| `layerling_jigsaw_puzzle` | razreže ploščato telo s poljubnim obrisom na koščke sestavljanke, z barvami in izbočenimi deli, po želji z okvirjem in številkami na hrbtni strani (Sestavljanka) |
| `layerling_make_lid` | naredi pokrov za telo, odprto zgoraj: vstavljen, poveznjen ali raven, z izbranim ujemom in po želji z magneti (Pokrov) |
| `layerling_make_mold` | naredi kalup ali matrico iz modela: dvodelni kalup za ulivanje (tudi štiridelni, ulit skozi šiv, z luknjo za stenj), okvir za vlivanje silikona, tanek silikonski kalup z lupino, kalup z jedrom za posodo, dve ohišji za ulivanje polovic kalupa, mavčni kalup iz delov za vlivanje livne mase z natisnjenimi škatlami za njihovo vlivanje, odprt kalup ali žig in matrico za pločevino; pove, kaj zmešati (Kalup in matrica) |
| `layerling_bar_between_points` | naredi palico med dvema točkama, valj s premerom in dolžino, za katero sega čez vsako točko (Palica vzdolž meritve) |
| `layerling_make_cable_channel` | spelje okrogel kanal za kabel skozi telo od vstopa do izstopa in sam najde pot z blagimi ovinki (Kabelski kanal) |
| `layerling_loft_sketches` | združi od 2 do 12 teles iz skice v prehod, raven od obrisa do obrisa ali gladek skozi vse (Prehod med skicama) |
| `layerling_separate_parts` | razstavi obliko z ločenimi deli, telo iz skice na eno telo za vsak obris |
| `layerling_split_objects` | razdeli telesa ali luknje z ravnino na dva dela |
| `layerling_list_edges` | našteje prave robove CAD objekta |
| `layerling_apply_edge_treatment` | posname ali zaobli izbrane robove |
| `layerling_change_edge_treatment` | da obstoječemu posnetju ali zaokrožitvi drugo mero; novejše se znova nanesejo |
| `layerling_add_moulding` | ob izbranih robovih položi venec, talno letev ali okvir kot samostojno telo |
| `layerling_hollow_object` | izdolbe telo z enakomerno steno |
| `layerling_cut_out` | izreže eno ali več teles iz drugega, da si ustrezajo: deli ostanejo (`partId` ali `partIds`), kopije, povečane za zračnost, se odštejejo od drugega telesa; s `keepBoth` (za en del) je del rezalna oblika, telo pa se na mestu razreže na dva kosa; `removeLoose` odstrani tudi proste kose, ki ostanejo znotraj votle rezalne oblike |
| `layerling_punch` | izseka obris enega telesa, gledan vzdolž x, y ali z, naravnost skozi drugo ali do globine `depth` mm; pečat ostane in se ga ne rabi dotikati; pri preboju skozi `removeLoose` odstrani prosta jedra znotraj votlega obrisa |
| `layerling_break_bricks` | podre zid iz ločenih opek tam, kjer ga prekriva drugo telo, vse do ruševine |
| `layerling_offset_object` | odmakne vse ploskve telesa za zračnost nasedanja: telo poveča ali zmanjša ali doda povečano kopijo kot luknjo ali premakne le stranice |
| `layerling_list_faces` | našteje ploskve natančnega telesa |
| `layerling_delete_faces` | izbriše ploskve in zapre vrzel |
| `layerling_array_objects` | pomnoži v vrsti, v mreži ali na krogu |
| `layerling_bundle_objects` | poveže objekte v sveženj kot Ctrl+B: premikajo se skupaj, obdržijo barvo in vrsto ter gredo posamezno v izvoz |
| `layerling_layer_text` | iz besedila naredi sklad plasti za večbarvni tisk (črke, širši robovi, plošča brez lukenj) ali sklad zgradi znova, z luknjo za obesek za ključe, vogali za vsako plast in zaobljenim ali poševno odrezanim robom črk; s seznamom imen en napis na ime; `flush` potopi plasti v spodnjo, tako da se vse barve končajo na eni ravni ploskvi (true, false ali globina od 0,2 do 5 mm) |
| `layerling_text_block` | naredi blok besedila: besedilo postane prva od več vrstic, vsaka samostojno besedilo pod zgornjo, poravnane levo, na sredino ali desno, vsaka vrstica enako velika ali manjša |
| `layerling_layer_icon` | iz simbola SVG (besedilo datoteke ali iztisnjeno telo skice) naredi simbolno oznako v plasteh za večbarvni tisk – simbol, širši robovi, plošča brez lukenj – ali jo zgradi znova z novo širino ali plastmi; s številom napolni ploščo s kopijami; `flush` potopi plasti v spodnjo, tako da se vse barve končajo na eni ravni ploskvi (true, false ali globina od 0,2 do 5 mm) |
| `layerling_create_qr_code` | iz besedila ali spletnega naslova naredi kodo QR kot {{ui:shape.qrCode}} v knjižnici oblik – samo kodo, dvignjeno na plošči ali vgravirano, s popravkom napak, širino, višino, tihim območjem in po želji kot luknjo; opozori, ko je modul manjši od 0,8 mm |
| `layerling_create_light_letters` | naredi dele svetlobnega napisa kot {{ui:shape.lightLetters}} v knjižnici oblik – iz besedila v poljubni pisavi, iz risbe SVG ali iz obrisa telesa, z višino črk, globino, pokrovom, LED-trakom, prehodi za kabel, luknjami za obešanje in letvijo ali ploščo; pove, katere črke so za trak preozke in od katere višine naprej gre vanje, in napis naredi na novo, če dobi njegov ID; s `form` "channel" namesto tega naredi odprte žlebove za LED-cev in našteje kose za rezanje |
| `layerling_create_tool_insert` | naredi pladenj z ležišči po meri orodij kot {{ui:shape.toolInsert}} v knjižnici oblik – iz fotografije orodij na listu papirja (A4, Letter in druge velikosti ali s podanimi vogali lista) ali iz risbe SVG, s prostorom okoli orodij, globino ležišč, dnom, vdolbinami za prste, in kot blok za škatlo ali predal ali kot posodo Gridfinity |
| `layerling_create_sbc_board` | postavi ploščo SBC v pravi velikosti kot {{ui:shape.sbcBoard}} v knjižnici oblik – 27 plošč, med njimi Raspberry Pi, Pico, Arduino, ESP32 in BIGTREETECH Pi, z luknjami in priključki, zračnostjo okoli robnih priključkov, položajem in kot luknjo za izrez ohišja |
| `layerling_create_fan` | postavi ventilator v pravi velikosti kot {{ui:shape.fan}} v knjižnici oblik – 16 radialnih puhal in aksialnih ventilatorjev (na primer radialni 5015 ali aksialni 30 × 10); vstop, izstop in luknje za vijake lahko segajo ven, da prerežejo steno |
| `layerling_create_stepper_motor` | postavi koračni motor v pravi velikosti kot {{ui:shape.stepperMotor}} v knjižnici oblik – NEMA 17 s telesom, dolgim 20, 34, 40, 48 ali 60 mm; centrirni rob, luknje za vijake in priključek lahko segajo ven, da prerežejo steno |
| `layerling_create_linear_rail` | postavi linearno vodilo v resnični velikosti, kot {{ui:shape.linearRail}} v knjižnici oblik - MGN9 ali MGN12, dolgo od 50 do 1500 mm; kot luknja izreže svoje ležišče in luknje za vijake |
| `layerling_create_linear_carriage` | postavi voziček takega vodila - MGN9C, MGN9H, MGN12C ali MGN12H; z `rail` sedi na tem vodilu in drsi vzdolž njega |
| `layerling_create_folding_handle` | postavi zložljiv ročaj za nošenje, kot {{ui:shape.foldingHandle}} v knjižnici oblik: natisnjen že sestavljen z nosilcema in zatičema, na ploskvi ali pogreznjen v lastno korito |
| `layerling_create_french_cleat` | postavi French cleat, kot {{ui:shape.frenchCleat}} v knjižnici oblik: letev za steno, letev za predmet ali obe, s poševnino in stožčasto ugreznjenimi luknjami za vijake |
| `layerling_create_energy_chain` | postavi energijsko verigo, kot {{ui:shape.energyChain}} v knjižnici oblik: členi v spirali, natisnjeni v enem kosu, 10 × 15 ali 15 × 20, po želji s končniki in vratci |
| `layerling_create_drawer_cabinet` | postavi predalnik, kot je {{ui:shape.drawerCabinet}} v knjižnici oblik: ploske stene, ki se vtaknejo druga v drugo, in predal, ki se prilega, ali vse sestavljeno za ogled |
| `layerling_reference_image` | doda referenčno sliko iz slike kot {{ui:import.referenceImage}} ali eno premakne, zavrti, umeri (dve točki slike in njuna prava razdalja), zbledi ali zaklene - pomoč, ki se nikoli ne izvozi ali natisne; `trace` iz temnega ali svetlega dela naredi telo skice, ki stoji na njej; s `paint` naslika sliko na telesa |
| `layerling_measure_section` | meri na ravnini prereza med dvema točkama, ki se zaskočita na obris – debeline sten, reže, prileganja |
| `layerling_show_overhangs` | vklopi ali izklopi šrafuro previsov, nastavi kot in za vsako telo navede ploskev, ki bi potrebovala podpore |
| `layerling_estimate_print` | oceni prostornino, težo in filament za izbor ali celoten načrt: za polno telo in kot grobo oceno s stenami in polnilom kot v oknu za izvoz |
| `layerling_check_clearance` | pred tiskanjem preveri, kateri deli se prekrivajo, dotikajo ali so bližje od najmanjše zračnosti (Preveri zračnost), tudi ločene dele enega predmeta, in koliko prostora ima ob strani zaprt pokrov |
| `layerling_fit_piece` | iz dveh delov izreže mesto, kjer gresta drug v drugega, kot dva majhna kosa za predhodni tisk (Naredi preizkusni kos) |
| `layerling_printer_play` | prebere, nastavi ali izbriše zračnost tiskalnika ({{ui:workspace.printerPlay}} v nastavitvah) in položi preizkus ujemanja, ki jo izmeri |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | pred tiskanjem preveri, kaj bi šlo narobe: pretanke stene za šobo, lebdeče dele, majhen stik s ploščo, previse in odprte mreže (Preveri tisk) |
| `layerling_check_layers` | razreže tisk na plasti in po plasteh našteje, kaj bi šlo narobe: previsi, mesta brez podpore, mostovi, tanke stene, majhni otočki, del v podlagi (Analiza tiska) |
| `layerling_final_check` | zadnji korak, preden UI reče, da je načrt končan: zažene tri preverjanja (zračnost, tisk, plasti) na vseh vidnih predmetih, primerja zahtevane mere in našteje, kaj je narobe, o čem je treba odločiti in kaj ni bilo preverjeno |
| `layerling_split_bolt` | razdeli vijak ali navojno palico po dolžini skozi os in obe polovici položi na rezno ploskev za tisk, po želji s centrirnimi zatiči |
| `layerling_add_reference_points` | postavi referenčne točke - na sredine, vogale ali sredine robov objektov ali na natančna mesta -, na katere se oblike zaskočijo |
| `layerling_list_reference_points` | našteje referenčne točke z oznako in lego |
| `layerling_remove_reference_points` | izbriše referenčne točke po oznaki ali vse |
| `layerling_add_guide_lines` | doda črtkana vodila vzporedno z robovi zgornje ploskve (z odmikom v mm) ali med točnimi koordinatami |
| `layerling_list_guide_lines` | izpiše vodila z njihovimi id-ji in krajišči |
| `layerling_remove_guide_lines` | izbriše vodila po id-ju ali vsa hkrati |
| `layerling_list_notes` | prebere uporabnikove zapiske z besedilom, telesom, na katero je vsak pripet, in ali je naloga za UI |
| `layerling_wait_for_notes` | počaka, da pri opombi označiš {{ui:note.forAi}}, in zahtevo takoj preda |
| `layerling_add_note` | postavi zapisek na model, pripet na predmet ali prost na plošči |
| `layerling_update_note` | spremeni zapisek ali nanj odgovori; odgovor nalogo zaključi |
| `layerling_remove_notes` | izbriše zapiske po id |
| `layerling_inspect_errors` | pokaže zadnje sporočilo in zadnjo napako, poleg tega sporočila in napake seje |
| `layerling_wrap_around_cylinder` | ovije ležeče telo, na primer SVG ali besedilo, okoli valja, navzven ali kot gravuro navznotraj; z `ids` več teles skupaj okoli ene osi |
| `layerling_take_rotation_as_zero` | vzame trenutno lego zasukane mreže kot 0: telo ostane na mestu, njegovi koti so 0; navadna skupina se znova združi tam, kjer stoji, njeni deli obdržijo mere; s `point` in `normal` ravne ploskve namesto tega poravna okvir po tej ploskvi, ne da bi premaknil telo (tudi pri 0°) |
| `layerling_texture_surface` | nanese na telo površinsko teksturo: utore, narebričenje, satovje ali izbokline, za boljši oprijem ali za videz, pozneje pa jo tudi spremeni ali odstrani |
| `layerling_simplify_mesh` | zmanjša število trikotnikov uvožene mreže, na delež v odstotkih ali na število trikotnikov |
| `layerling_make_exact` | uvoženo mrežo spremeni v natančno telo CAD: ravnine, valji, stožci, krogle in torusi postanejo prave ploskve, da se robovi čisto zaokrožijo in jih STEP nosi |
| `layerling_save_custom_shape` | shrani telesa kot lastno obliko, na strežniku ali v brskalniku, da jih vstavi v druge načrte |
| `layerling_new_design_from_selection` | ustvari nov načrt samo iz izbranih teles (ali `ids`), z ohranjenim trenutnim pogledom; izbirni `remove: true` po shranjevanju odstrani kopirana telesa iz odprtega načrta v enem koraku razveljavitve |
| `layerling_list_custom_shapes` | našteje lastne oblike na strežniku in v brskalniku |
| `layerling_insert_custom_shape` | vstavi lastno obliko v odprti načrt, po želji na mesto x/z |
| `layerling_delete_custom_shape` | odstrani lastno obliko; vstavljena telesa ostanejo |
| `layerling_show_workplane` | skrije ploščo z njeno mrežo in jo spet prikaže, na primer za sliko spodnje strani (samo pogled) |
| `layerling_focus_mode` | vklopi in izklopi način osredotočenja: skrije naslovno vrstico in nogo za več prostora (le okvir urejevalnika) |
| `layerling_view_mode` | vklopi in izklopi predogled (vrstice in plošče skrite, delovna ravnina ostane) ali predstavitev (samo model, cel zaslon); shrani en obrat kot video ali animirani GIF; da predstavitvi lastno ozadje; pokaže besedilo ob modelu; razmakne dele v razstavljenem pogledu |
| `layerling_detail_level` | prebere ali nastavi raven podrobnosti urejevalnika ali skice: koliko pomožnih prikazov se riše okoli modela (samo pogled) |
| `layerling_set_section_view` | prereže pogled vzdolž ravnine, da se vidi notranjost (samo pogled, nič se ne razreže) |
| `layerling_measurements` | prikaže ali skrije meritve merilnega traku in jih našteje z njihovimi dolžinami, ter skrije ali prikaže mere okoli izbora kot [[Q]], in vnese dolžino za eno od njih, kar premakne telo na njenem koncu kot klik na število |
| `layerling_measure_angle` | izmeri kot, kakor kotomer: v oglišču treh točk, med dvema ravnima ploskvama ali črte glede na osi, in ga pokaže v pogledu |
| `layerling_saved_view` | shrani trenutni pogled pod tipko 7, 8, 9 ali 0 in se vrne nanj, kot Shift+tipka in tipka (samo pogled); nastavi tudi začetni pogled novih osnutkov; s frame približa ali oddalji pogled, da ga izbrani predmeti ali vsi vidni zapolnijo, kot F |
| `layerling_build_plates` | našteje, doda, poimenuje, razvrsti in odstrani tiskalne plošče, premakne predmete na ploščo in jih razporedi po ploščah, kot vrstica plošč |
| `layerling_clear_history` | za vedno izbriše vse korake razveljavitve, kot gumb »Izbriši zgodovino« v pogledu zgodovine; potrebuje `confirm: true` |
| `layerling_delete_history_steps` | trajno izbriše posamezna stanja zgodovine, nikoli trenutnega, kot koš ob koraku na seznamu pogleda zgodovine; potrebuje `steps` in `confirm: true` |
| `layerling_list_backups` | navede samodejne varnostne kopije (Prejšnje različice) odprtega projekta, z `all: true` pa vseh projektov v tem brskalniku |
| `layerling_open_backup` | odpre varnostno kopijo po njenem `id` kot nov projekt, nikoli vezan na izvirno datoteko |
| `layerling_set_history_view` | pogleda nazaj na prejšnje stanje projekta, kot pogled zgodovine (pravi načrt ostane nedotaknjen; orodja, ki spreminjajo, vrnejo napako, dokler ni zaprt) |
| `layerling_restore_from_history` | vrne objekte (tudi dele v skupinah) iz prejšnjega stanja v načrt kot kopije, kot »Vrni v načrt« v pogledu zgodovine - en korak, ki ga razveljavitev vzame nazaj |
| `layerling_export_section_svg` | izda obrise na ravnini prereza kot SVG v merilu 1:1, iz istih teles kot izvoz |
| `layerling_sketch_from_section` | naredi skico iz obrisov na ravnini prereza, ki leži na prerezu: odprto v urejevalniku za spreminjanje ali takoj zgrajeno v telo podane višine |
| `layerling_sketch_from_face` | naredi skico iz obrisa ravne strani predmeta, skupaj z luknjami, ki leži na tej strani: odprto v urejevalniku za spreminjanje ali takoj zgrajeno v telo podane višine |
| `layerling_sketch_from_outline` | naredi skico iz obrisa celih predmetov, gledanih naravnost na trenutno delovno ravnino, ki leži na njej: odprto v urejevalniku za spreminjanje ali takoj zgrajeno v telo dane višine |
| `layerling_export_drawing` | naredi delavniško risbo izvoza »2D«: trije pogledi v merilu 1:1 na listu ISO s skupnimi merami in tabelo okroglih izvrtin, kot besedilo SVG ali PDF |
| `layerling_export_mesh` | zapiše datoteko izvoznega okna kot STL, 3MF, OBJ, STEP, SVG (tloris, odtis, vidni robovi ali trenutni pogled kot črte) ali DXF za lasersko rezanje iz istih teles; na pot v tem računalniku ali kot base64; obstoječa datoteka se zamenja le z `overwrite` |
| `layerling_save_project` | shrani celoten urejevalni načrt kot datoteko .lyl na pot v računalniku, na katerem teče strežnik MCP, brez pogovornega okna; obstoječa datoteka se zamenja le z `overwrite`, piše se prek začasne datoteke, cilj Ctrl+S v urejevalniku pa ostane, kakršen je bil |
| `layerling_open_project` | odpre shranjeno datoteko .lyl s poti v računalniku, na katerem teče strežnik MCP, kot nov načrt, tako kot če datoteko odpreš sam; nov načrt ni povezan z datoteko, spremembe zapiše nazaj `layerling_save_project` na isto pot z `overwrite` |
| `layerling_list_attachments` | našteje datoteke, priložene načrtu (ime, vrsta, velikost), kot jih kaže plošča Priloge |
| `layerling_get_attachment` | prebere eno priloženo datoteko, njene bajte kot base64, kot Prenesi na plošči |
| `layerling_add_attachment` | priloži datoteko, podano kot base64, s preverjanji plošče; že priloženo ime prepiše le z `replace` |
| `layerling_rename_attachment` | priloženi datoteki da drugo ime; vsebina ostane |
| `layerling_remove_attachment` | priloženo datoteko trajno odstrani; zahteva `confirm: true` |
| `layerling_set_workplane` | položi delovno ravnino na stran telesa, jo ponastavi na osnovno ploščo ali jo skrije in prikaže |
| `layerling_capture_image` | posname sliko pogleda, od spredaj, zgoraj, s strani, poševno z vogala in več |

Umetna inteligenca se tako lahko sama preverja: nekaj ustvari, posname sliko, pogleda in izboljša.

## Primer

Rečeš: »Zgradi mi okroglo škatlo s premerom 60 mm, višino 40 mm in steno 2,5 mm, zgoraj odprto, poleg tega ploski pokrov, na katerem je v loku napisano ›Čaj‹.« Umetna inteligenca ustvari valje, enega izdolbe, ukrivljeno besedilo postavi na pokrov in na koncu posname slike, da vidi, ali ustreza.

> **Namig:** Umetni inteligenci daj konkretne mere in ji povej, čemu je del namenjen (»držalo za palico 12 mm, ustreza Bambu Lab A1«). Potem sprejema smiselnejše odločitve. In ji pri gradnji gledaj: kadarkoli lahko posežeš sam, saj je to isti urejevalnik.
