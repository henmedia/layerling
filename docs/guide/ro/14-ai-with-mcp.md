---
title: Construiește cu o IA (MCP)
summary: Cum creează și modifică un asistent IA, precum Antigravity, Claude sau Codex, forme, le grupează și face poze ale vizualizării în editorul tău deschis.
---

layerling vine cu un server MCP. MCP este un standard prin care un asistent IA poate folosi unelte din alte programe. Cu ajutorul lui, un client IA precum Antigravity, Claude sau Codex vede o filă de editor deschisă și lucrează în ea: creează forme, schimbă dimensiuni, grupează, decupează, rotunjește muchii, citește scena și face poze ale vizualizării. Tu descrii piesa, IA o construiește, iar tu urmărești și poți interveni oricând.

Puntea dintre clientul IA și editor rulează **local, pe calculatorul tău**. Ține cont totuși de ceva: ce citește IA, adică scena și pozele vizualizării, ajunge la furnizorul clientului tău IA, ca orice altă intrare de acolo.

> **Important:** Puntea MCP există în serverul de dezvoltare pe care îl pornești tu însuți pe calculatorul tău. Pe layerling.com și în instalările cu găzduire statică este oprită. O copie pe care o găzduiești tu, de exemplu imaginea Docker pe un NAS, o poate porni cu un token de acces; vezi „O copie pe un NAS sau server” mai jos.

> **Cea mai simplă cale: cere-i IA-ului tău.** Dă-i asistentului tău IA adresa acestui proiect, `https://github.com/henmedia/layerling`, și scrie: „Vreau să construiesc modele 3D împreună cu tine în layerling, prin serverul lui MCP. Te rog să configurezi totul pe calculatorul meu.” Descarcă și instalează layerling, se conectează singur la serverul MCP și îți spune când este gata. Pentru asta ai nevoie de o IA care poate lucra pe calculatorul tău, de exemplu fila Code din aplicația Claude, Claude Code, Codex, Antigravity sau Grok Build; un chat în browser nu poate instala nimic. Dacă nu merge, urmează pașii de mai jos.

## Pas cu pas, pentru începători

Nu trebuie să știi nimic despre programare pentru asta.

**Sau fă-o singur, pe Windows cu aplicația Claude, în cinci pași:**

**1. Instalează layerling.** Deschide meniul Start, scrie `PowerShell` și deschide Windows PowerShell. Copiază această linie, lipește-o în fereastră cu clic dreapta și apasă Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Instalează ce are nevoie layerling, descarcă layerling în dosarul `layerling` din dosarul tău de utilizator (`C:\Users\<your name>\layerling`) și îl deschide în browser. Prima dată durează câteva minute.

![Windows PowerShell cu linia lipită. Apasă Enter și pornește.](still:ai-quickstart-powershell)

**2. Lasă layerling să ruleze.** layerling rulează cât timp fereastra PowerShell rămâne deschisă, iar IA poate construi doar cât timp rulează. Data viitoare, fă dublu clic pe „Start layerling” de pe desktop.

**3. Instalează aplicația Claude.** Instalează aplicația Claude pentru Windows și autentifică-te. Fila Code folosită la pasul următor face parte din planurile Claude cu plată.

**4. Deschide dosarul layerling în fila Code.** În aplicația Claude, treci sus la Code și alege dosarul `layerling` din dosarul tău de utilizator ca dosar de lucru. layerling aduce deja tot ce are nevoie Claude ca să-și găsească uneltele. Dacă Claude întreabă dacă are voie să folosească serverul MCP „layerling” al acestui dosar, permite.

**5. Spune-i lui Claude ce să construiască.** De exemplu: „Folosește uneltele layerling și construiește-mi o cutie rotundă, cu diametrul de 60 mm și înălțimea de 40 mm, cu un perete de 2,5 mm.” Dacă nu este deschis niciun editor, Claude deschide unul în browserul tău, construiește acolo cutia pas cu pas și face poze ca să-și verifice munca. Tu urmărești și poți schimba oricând orice, singur.

**Pe un Mac** merge la fel, cu aceste schimbări. La pasul 1, deschide aplicația Terminal (apasă Cmd+Space, scrie `Terminal` și apasă Enter), lipește această linie și apasă Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Dacă lipsește Git sau Node.js, îți spune ce să instalezi (macOS oferă Git într-o fereastră, Node.js vine ca program de instalare de pe nodejs.org); apoi rulează din nou aceeași linie. La pasul 2, scurtătura de pe desktop se numește tot „Start layerling”. La pasul 3, instalează aplicația Claude pentru Mac.

> **Sfat:** Dacă ceva nu merge, spune-i lui Claude ce vezi. Poate citi eroarea și de obicei o rezolvă singur. Dacă nu se întâmplă nimic în editor, verifică mai întâi dacă layerling încă rulează (pasul 2).

## Configurare

Încearcă mai întâi cea mai simplă cale de la începutul acestui capitol: dă-i IA-ului tău adresa proiectului și lasă-l să configureze totul. Pașii de mai jos sunt pentru a face totul manual sau pentru cazul în care asta nu merge.

1. Ia layerling de pe [GitHub](https://github.com/henmedia/layerling) și pornește-l în dosarul proiectului cu `npm run dev`. Node.js trebuie să fie instalat. Pe Windows, linia de pornire rapidă din README se ocupă de asta.
2. Deschide o filă de editor, de exemplu `http://127.0.0.1:3000/?editor=1`. Poți lăsa asta în seama IA-ului: când nu este deschis niciun editor, prima unealtă care are nevoie de unul pornește browserul tău cu un editor și așteaptă până când acesta s-a conectat. Asta merge pentru un layerling de pe propriul calculator; la o copie pe un NAS sau server trebuie să deschizi tu editorul. Setează `LAYERLING_MCP_OPEN_EDITOR=0` pentru serverul MCP ca să dezactivezi asta.
3. Conectează clientul tău IA la serverul MCP. Clientul îl pornește singur cu `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Nu e nimic de instalat: proiectul aduce un `.mcp.json` care înregistrează serverul și skill-ul din `.claude/skills/layerling-mcp-skill`. Deschide dosarul layerling în Claude Code și cere, de exemplu: „Folosește uneltele layerling MCP ca să listezi editoarele mele deschise și să inspectezi scena.”

### Claude Desktop

Claude Desktop nu citește fișierele proiectului. Introdu serverul în propria lui configurație. Ca model folosește `docs/mcp/claude-desktop-config.example.json` din proiect, înlocuind calea scriptului cu calea absolută de pe calculatorul tău. Apoi repornește Claude Desktop.

### Codex

Copiază skill-ul din `docs/skills/layerling-mcp-skill` în dosarul de skill-uri al lui Codex, introdu serverul în configurația Codex folosind `docs/mcp/codex-config.example.toml` și repornește Codex.

### Antigravity

Google Antigravity (aplicația și `agy` în linia de comandă) găsește singur skill-ul în dosarul proiectului, la `.agents/skills/layerling-mcp-skill`. Introdu serverul în configurația globală a lui Antigravity, `~/.gemini/config/mcp_config.json` (în aplicație la Customizations › Installed › MCP Servers), folosind `docs/mcp/antigravity-config.example.json` ca model, cu calea absolută către script de pe calculatorul tău; Antigravity nu citește un fișier de server din dosarul proiectului. Apoi începe o conversație nouă și repornește Antigravity dacă uneltele nu apar. Gemini CLI nu mai funcționează pentru conturile Google personale din iunie 2026; Antigravity îl înlocuiește.

### Grok Build

Grok Build, unealta în linie de comandă a xAI (`grok`), citește și ea fișierul `.mcp.json` al proiectului: pornește-o în dosarul layerling și serverul este acolo. În orice alt loc, adaugă-l cu `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, folosind calea absolută de pe calculatorul tău. Chatul Grok de pe site, din aplicația lui sau de pe X nu poate face asta, deoarece nu poate porni nimic pe calculatorul tău. Noi înșine nu am încercat încă Grok Build.

Instrucțiunile detaliate pentru fiecare client se găsesc în [README-ul de pe GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## O copie pe un NAS sau server

O copie pe care o găzduiești tu poate lăsa un client IA să conducă, prin rețea, editoarele ei deschise. Este oprită implicit, pentru că oricine poate conduce puntea poate citi și schimba proiectele deschise. Pe server, setează `LAYERLING_MCP_REMOTE` la `true` și `LAYERLING_MCP_TOKEN` la un secret de cel puțin 16 caractere (pentru imaginea Docker în `environment:` din fișierul compose; nu e nevoie de reconstruire). Deschide o filă de editor a acelei copii și ține-o deschisă, apoi dă clientului MCP adresa și același token: `LAYERLING_URL=http://nas:3000` și `LAYERLING_MCP_TOKEN=<the token>`.

Doar un client cu token poate lista sau conduce editoarele. Paginile editorului nu au nevoie de unul, dar contează doar sub o adresă sau un nume pe care îl poate folosi numai propria ta rețea (o adresă IP, un nume fără punct sau unul care se termină în `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` sau `.localhost`); un domeniu real în spatele unui reverse proxy se trece în `LAYERLING_MCP_ALLOWED_HOSTS`. Folosește-l într-o rețea de încredere și HTTPS dincolo de ea. README-ul conține detaliile.

## Ce poate face IA

IA lucrează cu aceleași funcții ca tine, pe aceeași cale ca operarea ta în editor. Funcțiile noi din layerling primesc imediat acțiunea lor MCP. Uneltele:

| Unealtă | Ce face |
| --- | --- |
| `layerling_list_editors` | listează filele de editor deschise |
| `layerling_rename_project` | dă proiectului un nume, ca creionul de lângă numele proiectului |
| `layerling_open_editor` | deschide o filă nouă de editor în browserul tău implicit și așteaptă până când s-a conectat (doar pe propriul calculator) |
| `layerling_read_scene` | citește scena, selecția, unitățile și dimensiunile exacte ale tuturor obiectelor |
| `layerling_list_objects` | listează toate obiectele cu dimensiuni, poziție, rotație și id |
| `layerling_select_objects` | selectează obiecte |
| `layerling_hide_others` | ascunde tot în afară de selecție sau de obiectele date, într-un singur pas de anulare |
| `layerling_delete_objects` | șterge obiecte |
| `layerling_move_object` | mută un obiect în alt loc din lista de obiecte |
| `layerling_shape_settings` | dă setările unuia sau mai multor tipuri de formă, cu unități și limite; IA le consultă înainte să le seteze |
| `layerling_create_shape` | creează o formă: cutie, cilindru, text (și curbat), filet, roată dințată, corp din schiță și toate celelalte. (cu `wheelCompanion`, o anvelopă vine cu janta care i se potrivește, sau o jantă cu anvelopa ei) |
| `layerling_import_file` | importă un fișier ca fereastra de import, un OBJ sau 3MF colorat ca un corp pentru fiecare culoare, un 3MF cu mai multe obiecte ca un corp pentru fiecare obiect, un corp închis abia cu toate culorile lui împreună ca un singur corp pictat |
| `layerling_add_font` | adaugă pentru text un font propriu dintr-un fișier TrueType, OpenType sau WOFF; rămâne în browser, iar un proiect păstrează doar literele pe care le folosește |
| `layerling_list_fonts` | listează fonturile încorporate și fonturile proprii, cu id și nume |
| `layerling_import_mesh` | aduce o plasă de triunghiuri în proiect |
| `layerling_update_object` | schimbă dimensiuni, poziție, culoare, nume, corp sau gaură și tot ce definește forma, inclusiv muchia literelor unui text; dosarul din lista de obiecte |
| `layerling_align_objects` | aliniază obiectele între ele |
| `layerling_scale_objects` | scalează obiecte cu un procent, împreună sau fiecare pe loc, sau la o scară de model precum 1:87 |
| `layerling_lay_flat` | așază un obiect cu o față pe platformă |
| `layerling_place_on_face` | pune obiecte pe o față a altuia, și pe cele înclinate, ca tasta C |
| `layerling_perforate_face` | decupează un model de găuri într-o față plată sau în jurul peretelui unui cilindru, tub sau alezaj; găurile rămân găuri grupate cu corpul |
| `layerling_thread_insert` | face gaura pentru o inserție filetată termică (M2 până la M8, 1/4-20 sau o dimensiune proprie) într-o față plată sau în peretele exterior al unui cilindru sau tub, după ce verifică dacă peretele de lângă gaură și adâncimea din spatele ei sunt suficiente; gaura rămâne o gaură grupată cu corpul; `spots` face mai multe deodată, pe un rând, în cerc, de-a lungul muchiei, în colțuri sau în jurul unui perete, și la fel pe altă parte |
| `layerling_magnet_pocket` | decupează o cavitate pentru un magnet rotund (de la 2 × 1 până la 12 × 3 mm sau o dimensiune proprie), cu un puț de adeziv mai îngust dedesubt, într-o față plată sau în peretele exterior al unui cilindru sau tub, după aceeași verificare, și aceeași cavitate în față, în piesa care se întâlnește cu fața de acolo; fiecare rămâne o gaură grupată cu piesa ei; `spots` face mai multe deodată, ca la inserția filetată |
| `layerling_drilling_jig` | face un șablon de găurire printat pentru o față: găuri de ghidare în locurile pe care le aranjezi sau la găurile rotunde pe care le are fața, pentru șuruburi M2 până la M8, în țoli și pentru lemn sau pentru un burghiu ales de tine, cu opritoare, un cep sau un guler care îl așază la locul lui și, dacă vrei, cu loc pentru bucșe de oțel; pe un perete rotund, o șa sau un manșon. Corpul rămâne neschimbat |
| `layerling_sweep_sketch` | trage o secțiune transversală dreptunghiulară sau rotundă de-a lungul unui traseu de puncte ca un corp exact; un traseu închis face un inel |
| `layerling_push_face` | împinge în afară o față plată sau decupează o cavitate în ea, ori mai multe fețe ale unui corp deodată (`targetFaces`), cu un retragere de la muchie și o rază de colț; partea nouă este un corp din schiță grupat cu corpul, sau un corp liber de sine stătător cu `separate` |
| `layerling_paint` | vopsește părți ale unui corp în culori proprii pentru printarea în mai multe culori (Paint): umple o față până la muchiile ei ascuțite, o pată rotundă, o trăsătură de pensulă de-a lungul unui traseu, o bandă orizontală la o înălțime, un lasou desenat într-o vedere plată sau umple mici goluri rătăcite; șterge, golește; se salvează cu corpul și se scrie într-un 3MF ca fețe vopsite; înlocuiește o culoare cu alta peste tot; netezește marginile dintre culori și oglindește o trăsătură pe cealaltă parte a corpului |
| `layerling_support_rib` | pune o nervură subțire de sprijin sub fața inferioară a unei piese printate înclinat pe o muchie, cu punți înalte de un strat (Support rib) |
| `layerling_stencil_bridges` | ține părțile unei plăci cu text decupat care ar cădea, cu punți grupate cu placa, cât de late și de înalte sunt setate (Stencil bridges) |
| `layerling_mate_faces` | aduce o față a unui obiect lângă o față a altuia, față în față sau la același nivel, pune două fețe rotunde pe aceeași axă, ori mută un punct (sau până la trei perechi de puncte) pe puncte țintă |
| `layerling_open_group` | deschide un grup ca părțile lui să poată fi modificate una câte una, și un grup dintr-unul deschis |
| `layerling_close_group` | îl închide la loc („Done”) sau anulează |
| `layerling_add_to_group` | pune obiecte libere într-un grup fără să-l deschidă |
| `layerling_take_out_of_group` | scoate o parte dintr-un grup fără să-l deschidă |
| `layerling_group_objects` | grupează obiecte |
| `layerling_ungroup_objects` | desface grupuri |
| `layerling_boolean_cut` | decupează corpuri cu găuri |
| `layerling_intersect_objects` | păstrează doar ce au obiectele în comun (Intersection) |
| `layerling_hull_objects` | înfășoară obiectele într-un singur corp convex, ca și cum ar fi învelite în folie (Hull) |
| `layerling_blend_objects` | face ca obiectele să treacă lin unul în altul, cu o umplutură rotunjită (Contopește) |
| `layerling_make_adapter` | creează un adaptor între două corpuri: un corp nou de la capătul unuia la capătul celuilalt, plin sau cu trecere (Adaptor) |
| `layerling_cookie_cutter` | face o tăietoare de biscuiți din obiecte: un perete cu muchie tăietoare și un guler în jurul conturului oglindit (Cookie cutter); sau o formă deschisă cu placă de ștampilă separată și mâner (`stamp: true`) |
| `layerling_flexi_joints` | taie un corp plat în zale cu articulații printate pe loc, care se mișcă în lateral sau se pliază în sus și în jos (Flexi joints) |
| `layerling_jigsaw_puzzle` | taie un corp plat cu orice contur în piese de puzzle, cu culorile și părțile lui în relief, la cerere cu tavă și numere pe spate (Puzzle) |
| `layerling_make_lid` | face un capac pentru un corp deschis în partea de sus: introdus, peste margine sau plat, cu potrivirea pe care o alegi și cu magneți dacă vrei (Lid) |
| `layerling_make_mold` | face o matriță sau o ștanță dintr-un model: o matriță în două părți pentru turnare (și în patru părți, turnată prin linia de îmbinare, cu o gaură pentru fitil), o cutie de turnare pentru silicon, o matriță-piele din silicon cu carcasa ei, o matriță cu miez pentru un vas, două carcase în care se toarnă jumătățile unei matrițe, o matriță de ipsos din bucăți pentru turnarea barbotinei cu cutii tipărite în care se toarnă, o matriță deschisă sau o ștanță și o matriță pentru tablă; răspunde cu ce trebuie amestecat (Matriță și ștanță) |
| `layerling_bar_between_points` | creează o bară între două puncte, un cilindru cu un diametru și o lungime cu care trece dincolo de fiecare punct (Bară de-a lungul unei măsurători) |
| `layerling_make_cable_channel` | trece un canal rotund pentru un cablu prin corp, de la o intrare la o ieșire, găsindu-și singur drumul cu curbe line (Cable channel) |
| `layerling_loft_sketches` | unește între 2 și 12 corpuri de schiță într-o tranziție, dreaptă de la un contur la altul sau netedă prin toate (Loft sketches) |
| `layerling_separate_parts` | desparte o formă în părțile ei libere, un corp din schiță într-un corp pentru fiecare contur |
| `layerling_split_objects` | taie în două corpuri sau găuri cu un plan |
| `layerling_list_edges` | listează muchiile CAD reale ale unui obiect |
| `layerling_apply_edge_treatment` | teșește sau rotunjește muchiile alese |
| `layerling_change_edge_treatment` | dă o altă dimensiune unei teșituri sau rotunjiri pe care corpul o are deja; cele mai noi sunt refăcute |
| `layerling_add_moulding` | așază o cornișă, o plintă sau o ramă de-a lungul muchiilor alese, ca un corp separat |
| `layerling_hollow_object` | scobește un corp cu un perete uniform |
| `layerling_cut_out` | decupează unul sau mai multe corpuri din altul ca să se potrivească: piesele rămân (`partId` sau `partIds`), iar copii mărite cu jocul sunt scăzute din celălalt corp; cu `keepBoth` (pentru o singură piesă) piesa este o formă de tăiere, iar corpul este tăiat în două bucăți pe loc; `removeLoose` elimină și bucățile desprinse rămase într-o formă de tăiere goală |
| `layerling_punch` | ștanțează conturul unui corp, privit de-a lungul lui x, y sau z, complet prin altul sau până la `depth` mm; ștanța rămâne și nu trebuie să-l atingă; la tăierile străpunse, `removeLoose` elimină miezurile desprinse dintr-un contur gol |
| `layerling_break_bricks` | sparge un zid de cărămizi separate acolo unde îl acoperă alt corp, până devine ruină |
| `layerling_offset_object` | construiește jocul unei potriviri presate: mărește sau micșorează un corp, ori adaugă copia mărită ca gaură, ori mută doar laturile |
| `layerling_list_faces` | listează fețele unui corp exact |
| `layerling_delete_faces` | șterge fețe și închide golul |
| `layerling_array_objects` | multiplică într-un rând, într-o grilă sau pe un cerc |
| `layerling_bundle_objects` | grupează obiectele în pachet ca Ctrl+B: se mișcă împreună, își păstrează culoarea și tipul și ies separat la export |
| `layerling_layer_text` | transformă un text într-o stivă de straturi pentru o printare multicoloră (litere, margini mai late, o placă fără găuri) sau reface o stivă, cu o gaură pentru inel de chei, colțurile pe fiecare strat și o muchie a literelor rotunjită sau teșită; cu o listă de nume, o etichetă pentru fiecare nume; `flush` scufundă straturile în cel de jos, astfel încât toate culorile să se termine pe o singură față plată (true, false sau o adâncime de la 0,2 la 5 mm) |
| `layerling_text_block` | face un bloc de text: un text devine primul dintre mai multe rânduri, fiecare un text separat sub cel de deasupra, aliniat la stânga, centrat sau la dreapta, fiecare rând de aceeași mărime sau mai mic |
| `layerling_layer_icon` | transformă o pictogramă SVG (textul fișierului sau un corp din schiță extrudat) într-o etichetă cu pictogramă pe straturi pentru o printare multicoloră - pictograma, margini mai late, o placă fără găuri - sau reface una cu o lățime nouă sau alte straturi; cu un număr, umple placa cu copii; `flush` scufundă straturile în cel de jos, astfel încât toate culorile să se termine pe o singură față plată (true, false sau o adâncime de la 0,2 la 5 mm) |
| `layerling_create_qr_code` | face un cod QR dintr-un text sau o adresă web, ca {{ui:shape.qrCode}} din biblioteca de forme - codul singur, ridicat pe o placă sau gravat, cu corecția erorilor, lățime, înălțime, zonă liberă și ca gaură, dacă se cere; avertizează când un modul ajunge sub 0,8 mm |
| `layerling_create_light_letters` | face piesele unei inscripții luminoase, ca {{ui:shape.lightLetters}} din biblioteca de forme - dintr-un text în orice font, un desen SVG sau conturul unui corp, cu înălțimea literelor, adâncime, capac, bandă LED, treceri pentru cablu, găuri de agățare și o bară sau o placă; spune ce litere sunt prea înguste pentru bandă și de la ce înălțime încape, iar cu ID-ul unei inscripții o face din nou; cu `form` "channel" face în schimb canale deschise pentru un tub LED și enumeră bucățile de tăiat |
| `layerling_create_tool_insert` | face o tavă cu locașuri potrivite după scule, ca {{ui:shape.toolInsert}} din biblioteca de forme - dintr-o fotografie a sculelor pe o foaie de hârtie (A4, Letter și alte mărimi, sau cu colțurile foii date) sau dintr-un desen SVG, cu locul din jurul sculelor, adâncimea locașurilor, fundul, scobiturile pentru deget, și ca bloc pentru o cutie sau un sertar ori ca casetă Gridfinity |
| `layerling_create_sbc_board` | plasează o placă SBC la dimensiunea reală, ca {{ui:shape.sbcBoard}} din biblioteca de forme - 27 de plăci inclusiv Raspberry Pi, Pico, Arduino, ESP32 și BIGTREETECH Pi, cu găurile și conectorii ei, jocul din jurul conectorilor de margine, poziția și ca gaură pentru a decupa o carcasă |
| `layerling_create_fan` | plasează un ventilator la dimensiunea reală, ca {{ui:shape.fan}} din biblioteca de forme - 16 suflante radiale și ventilatoare axiale (cum ar fi suflanta 5015 sau ventilatorul axial 30 × 10); orificiul lui de admisie, cel de evacuare și găurile de șurub pot ieși în afară ca să străpungă un perete |
| `layerling_create_stepper_motor` | plasează un motor pas cu pas la dimensiunea reală, ca {{ui:shape.stepperMotor}} din biblioteca de forme - NEMA 17 cu un corp lung de 20, 34, 40, 48 sau 60 mm; gulerul de centrare, găurile de șurub și conectorul pot ieși în afară ca să străpungă un perete |
| `layerling_create_linear_rail` | plasează o șină liniară la scară reală, ca {{ui:shape.linearRail}} din biblioteca de forme - MGN9 sau MGN12, lungă de 50 până la 1500 mm; ca gaură își taie locașul și găurile pentru șuruburi |
| `layerling_create_linear_carriage` | plasează căruciorul unei astfel de șine - MGN9C, MGN9H, MGN12C sau MGN12H; cu `rail` stă pe acea șină și alunecă de-a lungul ei |
| `layerling_create_folding_handle` | plasează un mâner de transport pliabil, ca {{ui:shape.foldingHandle}} din biblioteca de forme: printat pe loc, cu urechile și bolțurile lui, pe o față sau încastrat într-o tavă proprie |
| `layerling_create_french_cleat` | plasează un French cleat, ca {{ui:shape.frenchCleat}} din biblioteca de forme: o șipcă pentru perete, una pentru obiect sau ambele, cu muchie înclinată și găuri de șurub cu lărgire conică |
| `layerling_create_energy_chain` | așază un lanț portcablu, ca {{ui:shape.energyChain}} din biblioteca de forme: zalele în spirală tipărite dintr-o bucată, 10 × 15 sau 15 × 20, la cerere cu capete și uși |
| `layerling_create_drawer_cabinet` | așază un dulap cu sertare, ca {{ui:shape.drawerCabinet}} din biblioteca de forme: pereți plați care se îmbină și un sertar potrivit, sau totul asamblat, pentru privit |
| `layerling_reference_image` | adaugă o imagine de referință dintr-o poză, ca {{ui:import.referenceImage}}, sau o mută, o rotește, o calibrează (două puncte ale pozei și distanța lor reală), o estompează sau o blochează - un ghid care nu este niciodată exportat sau printat; `trace` transformă partea ei întunecată sau luminoasă într-un corp din schiță așezat pe ea; cu `paint` colorează imaginea pe corpuri |
| `layerling_measure_section` | măsoară pe un plan de secțiune între două puncte care se fixează pe contur - grosimea peretelui, spații, potriviri |
| `layerling_show_overhangs` | pornește sau oprește hașura surplombelor, setează unghiul și raportează pentru fiecare corp suprafața care ar avea nevoie de suporturi |
| `layerling_estimate_print` | estimează volumul, greutatea și filamentul pentru selecție sau pentru tot proiectul: pentru un corp plin și, ca estimare aproximativă, cu pereți și umplere, ca fereastra de export |
| `layerling_check_clearance` | verifică înainte de printare ce piese se suprapun, se ating sau se apropie mai mult decât un spațiu minim (Check clearance), inclusiv piesele separate ale unui singur obiect, și cât spațiu are în lateral un capac închis |
| `layerling_fit_piece` | decupează din două piese locul în care intră una în alta, ca două piese mici de printat mai întâi (Creează piesă de probă) |
| `layerling_printer_play` | citește, setează sau șterge jocul imprimantei ({{ui:workspace.printerPlay}} din setări) și plasează testul de potrivire care îl măsoară |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | verifică înainte de printare ce ar putea merge prost: pereți prea subțiri pentru duză, piese plutitoare, contact mic cu platforma, surplombe și plase deschise (Print check) |
| `layerling_check_layers` | taie printarea în straturi și listează strat cu strat ce ar putea merge prost: surplombe, locuri fără suport, punți, pereți subțiri, insule mici, o piesă în platformă (Print analysis) |
| `layerling_final_check` | ultimul pas înainte ca IA să spună că un proiect este gata: rulează cele trei verificări (spațiu, printare, straturi) pe fiecare obiect vizibil, compară dimensiunile cerute și arată ce nu este în regulă, ce rămâne de decis și ce nu a fost verificat |
| `layerling_split_bolt` | desparte un șurub sau o tijă filetată pe lungime, prin axa ei, și pune ambele jumătăți pe fețele lor de tăiere pentru printare, opțional cu coloane de centrare |
| `layerling_add_reference_points` | marchează puncte de referință - în centrul, colțurile sau mijloacele muchiilor obiectelor, sau în poziții exacte - pe care se fixează formele |
| `layerling_list_reference_points` | listează punctele de referință cu id-urile și pozițiile lor |
| `layerling_remove_reference_points` | șterge puncte de referință după id sau pe toate |
| `layerling_add_guide_lines` | adaugă linii de ghidare punctate paralele cu muchiile feței superioare (cu decalaj în mm) sau între coordonate exacte |
| `layerling_list_guide_lines` | listează liniile de ghidare cu id-urile și capetele lor |
| `layerling_remove_guide_lines` | șterge liniile de ghidare după id sau pe toate odată |
| `layerling_list_notes` | citește notițele utilizatorului cu textul lor, corpul de care este fixată fiecare și dacă este o cerere pentru IA |
| `layerling_wait_for_notes` | așteaptă până când bifezi {{ui:note.forAi}} la o notiță și predă imediat cererea |
| `layerling_add_note` | pune o notiță pe model, fixată de un obiect sau liberă pe platformă |
| `layerling_update_note` | schimbă o notiță sau îi răspunde; un răspuns închide cererea |
| `layerling_remove_notes` | șterge notițe după id |
| `layerling_inspect_errors` | arată ultimul mesaj și ultima eroare, plus mesajele și erorile sesiunii |
| `layerling_wrap_around_cylinder` | înfășoară în jurul unui cilindru un corp așezat plat, de exemplu un SVG sau un text, spre exterior sau spre interior ca gravură; cu `ids`, mai multe corpuri împreună în jurul aceleiași axe |
| `layerling_take_rotation_as_zero` | ia poziția curentă a unei plase rotite drept zero: corpul rămâne unde este, unghiurile lui sunt 0; un grup simplu este grupat din nou unde se află, părțile lui își păstrează dimensiunile; cu `point` și `normal` ale unei fețe plane, aliniază cadrul după acea față fără a mișca corpul (și la 0°) |
| `layerling_texture_surface` | aplică o textură de suprafață pe un corp: caneluri, moletare, fagure sau proeminențe, pentru priză sau pentru aspect, și o schimbă sau o elimină mai târziu |
| `layerling_simplify_mesh` | reduce numărul de triunghiuri al unei plase importate, la o pondere în procente sau la un număr de triunghiuri |
| `layerling_make_exact` | transformă o plasă importată într-un corp CAD exact: planurile, cilindrii, conurile, sferele și torurile devin fețe reale, astfel încât muchiile se rotunjesc curat, iar STEP le păstrează |
| `layerling_save_custom_shape` | păstrează corpuri ca formă proprie, pe server sau în browser, pentru a le insera în alte proiecte |
| `layerling_new_design_from_selection` | creează un proiect nou doar cu corpurile selectate (sau `ids`), păstrând vederea curentă; parametrul opțional `remove: true` elimină corpurile copiate din proiectul deschis într-un singur pas de anulare după salvare |
| `layerling_list_custom_shapes` | listează formele proprii de pe server și din browser |
| `layerling_insert_custom_shape` | inserează o formă proprie în proiectul deschis, într-un loc x/z dacă vrei |
| `layerling_delete_custom_shape` | elimină o formă proprie; corpurile inserate rămân |
| `layerling_show_workplane` | ascunde și arată platforma cu grila ei, de exemplu pentru o poză a părții de dedesubt (doar vizualizarea) |
| `layerling_focus_mode` | pornește și oprește modul de concentrare: ascunde rândul de titlu și subsolul pentru mai mult spațiu (doar cadrul editorului) |
| `layerling_view_mode` | pornește și oprește previzualizarea (bare și panouri ascunse, planul de lucru rămâne) sau prezentarea (doar modelul, ecran complet); salvează o rotație ca video sau GIF animat; dă prezentării un fundal propriu; arată un text lângă model; depărtează piesele într-o vedere explodată |
| `layerling_detail_level` | citește sau setează nivelul de detaliu al editorului sau al schiței: câte ajutoare sunt desenate în jurul modelului (doar vizualizarea) |
| `layerling_set_section_view` | taie vizualizarea de-a lungul unui plan ca să privești înăuntru (doar vizualizarea, nu se taie nimic) |
| `layerling_measurements` | arată sau ascunde măsurătorile ruletei și le listează cu lungimile lor, ascunde sau arată dimensiunile din jurul selecției ca [[Q]] și introduce o lungime pentru una dintre ele, ceea ce mută corpul de la capătul ei ca un clic pe numărul ei |
| `layerling_measure_angle` | măsoară un unghi ca raportorul: la colțul a trei puncte, între două fețe plate sau al unei linii față de axe, și îl arată în vizualizare |
| `layerling_saved_view` | salvează vizualizarea curentă sub tasta 7, 8, 9 sau 0 și revine la ea, ca Shift+tastă și tasta (doar vizualizarea); setează și vizualizarea de start a proiectelor noi; cu frame, apropie sau depărtează vizualizarea până când obiectele date, sau toate cele vizibile, o umplu, ca F |
| `layerling_build_plates` | listează, adaugă, denumește, ordonează și elimină platformele de printare, mută obiecte pe o platformă și le aranjează pe platforme, ca bara de platforme |
| `layerling_clear_history` | șterge definitiv toți pașii de anulare, ca butonul „Șterge istoricul” din vederea Istoric; are nevoie de `confirm: true` |
| `layerling_delete_history_steps` | șterge definitiv stări individuale din istoric, niciodată pe cea curentă, ca coșul de lângă un pas din lista vederii Istoric; are nevoie de `steps` și `confirm: true` |
| `layerling_list_backups` | listează copiile de siguranță automate (Earlier versions) ale proiectului deschis sau, cu `all: true`, ale fiecărui proiect din acest browser |
| `layerling_open_backup` | deschide o copie de siguranță după `id` ca proiect nou, niciodată legat de fișierul original |
| `layerling_set_history_view` | privește înapoi la o stare anterioară a proiectului, ca vederea Istoric (proiectul real rămâne neatins; uneltele de modificare răspund cu o eroare până când este închisă) |
| `layerling_restore_from_history` | readuce obiecte (și părți din interiorul grupurilor) dintr-o stare anterioară în proiect, ca copii, ca „Adu în proiect” din vederea Istoric - un singur pas pe care anularea îl poate desface |
| `layerling_export_section_svg` | returnează contururile de pe un plan de secțiune ca SVG la 1:1, din aceleași corpuri ca exportul |
| `layerling_sketch_from_section` | face o schiță din contururile de pe un plan de secțiune, așezată pe tăietură: deschisă în editor pentru modificare sau construită direct într-un corp de o înălțime dată |
| `layerling_sketch_from_face` | face o schiță din conturul unei laturi plate a unui obiect, cu găurile incluse, așezată pe acea latură: deschisă în editor pentru modificare sau construită direct într-un corp de o înălțime dată |
| `layerling_sketch_from_outline` | face o schiță din conturul unor obiecte întregi, văzute direct spre planul de lucru curent, așezată pe el: deschisă în editor pentru modificare sau construită direct într-un corp de o înălțime dată |
| `layerling_export_drawing` | face desenul de atelier al exportului „2D”: trei vederi la 1:1 pe o coală ISO, cu dimensiunile totale și un tabel al alezajelor rotunde, ca text SVG sau PDF |
| `layerling_export_mesh` | scrie fișierul ferestrei de export ca STL, 3MF, OBJ, STEP, SVG (vedere de sus, amprentă, muchii vizibile sau vizualizarea curentă ca linii) sau DXF pentru tăiere laser, din aceleași corpuri; într-o cale de pe acest calculator sau ca base64; un fișier existent este înlocuit doar cu `overwrite` |
| `layerling_save_project` | salvează întregul proiect editabil ca fișier .lyl, într-o cale de pe calculatorul pe care rulează serverul MCP, fără dialog; un fișier existent este înlocuit doar cu `overwrite`, se scrie printr-un fișier temporar, iar ținta lui Ctrl+S din editor rămâne neschimbată |
| `layerling_open_project` | deschide un fișier .lyl salvat dintr-o cale de pe calculatorul pe care rulează serverul MCP ca proiect nou, ca atunci când deschizi tu fișierul; proiectul nou nu este legat de fișier, așa că modificările se scriu înapoi cu `layerling_save_project` în aceeași cale cu `overwrite` |
| `layerling_list_attachments` | listează fișierele atașate proiectului (nume, tip, dimensiune), așa cum le arată panoul Atașamente |
| `layerling_get_attachment` | citește un fișier atașat, octeții lui ca base64, ca Download din panou |
| `layerling_add_attachment` | atașează un fișier dat ca base64, cu verificările panoului; un nume deja atașat este suprascris doar cu `replace` |
| `layerling_rename_attachment` | dă altă denumire unui fișier atașat; conținutul lui rămâne |
| `layerling_remove_attachment` | elimină definitiv un fișier atașat; are nevoie de `confirm: true` |
| `layerling_set_workplane` | pune planul de lucru pe o latură a unui corp sau înapoi pe placa de bază, și îl ascunde sau îl arată |
| `layerling_capture_image` | face o poză a vizualizării: din față, de sus, din lateral, în diagonală dintr-un colț și altele |

Astfel IA se poate verifica singură: creează ceva, face o poză, se uită și îmbunătățește.

## Un exemplu

Tu spui: „Construiește-mi o cutie rotundă cu diametrul de 60 mm, înălțimea de 40 mm și un perete de 2,5 mm, deschisă în partea de sus, plus un capac plat pe care să scrie „Tea” în arc.” IA creează cilindrii, scobește unul, pune textul curbat pe capac și face poze la sfârșit ca să vadă dacă se potrivește.

> **Sfat:** Dă-i IA-ului dimensiuni concrete și spune-i la ce folosește piesa („suport pentru o tijă de 12 mm, se potrivește pe un Bambu Lab A1”). Atunci ia decizii mai sensibile. Și urmărește-l cum construiește: poți interveni singur oricând, pentru că este același editor.
