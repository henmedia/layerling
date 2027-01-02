---
title: Byg med en AI (MCP)
summary: Hvordan en AI-assistent som Claude eller Codex skaber og ændrer former, grupperer dem og tager billeder af visningen i din åbne editor.
---

layerling leveres med en MCP-server. MCP er en standard hvorigennem en AI-assistent kan bruge værktøjer i andre programmer. Med den ser en AI-klient som Claude eller Codex en åben editor-fane og arbejder i den: den skaber former, ændrer dimensioner, grupperer, skærer, runder kanter, læser scenen op og tager billeder af visningen. Du beskriver delen, AI'en bygger den, du ser med og kan gribe ind når som helst.

Broen mellem AI-klient og editor kører **lokalt på din computer**. Husk dog: hvad AI'en læser, altså scenen og billederne af visningen, går til udbyderen af din AI-klient, som enhver anden input der.

> **Vigtigt:** MCP-broen findes i udviklingsserveren som du selv starter på din computer. På layerling.com og i installationer med statisk hosting er den slået fra. En kopi du selv hoster, såsom Docker-imaget på en NAS, kan slå den til med et adgangstoken; se "En kopi på en NAS eller server" nedenunder.

> **Den nemmeste vej: spørg din AI.** Giv din AI-assistent adressen på dette projekt, `https://github.com/henmedia/layerling`, og skriv: "Jeg vil bygge 3D-modeller med dig i layerling gennem dens MCP-server. Sæt venligst det hele op på min computer." Den henter og installerer layerling, forbinder sig selv til MCP-serveren og siger til, når alt er klar. Det kræver en AI, der kan arbejde på din computer, for eksempel fanen Code i Claude-appen, Claude Code, Codex, Antigravity eller Grok Build; en chat i browseren kan ikke installere noget. Virker det ikke, så følg trinene nedenfor.

## Trin for trin for begyndere

Du behøver ikke at kunne programmere for at gøre det.

**Eller gør det selv, på Windows med Claude-appen, i fem trin:**

**1. Installer layerling.** Åbn startmenuen, skriv `PowerShell` og åbn Windows PowerShell. Kopiér denne linje, indsæt den i vinduet med et højreklik og tryk Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Den installerer det, layerling har brug for, henter layerling ned i mappen `layerling` i din brugermappe (`C:\Users\<dit navn>\layerling`) og åbner det i din browser. Første gang tager det et par minutter.

![Windows PowerShell med linjen indsat. Tryk Enter, så går det i gang.](still:ai-quickstart-powershell)

**2. Lad layerling køre.** layerling kører, så længe PowerShell-vinduet er åbent, og AI'en kan kun bygge, mens det kører. Næste gang dobbeltklikker du i stedet på "Start layerling" på skrivebordet.

**3. Installer Claude-appen.** Installer Claude-appen til Windows og log ind. Fanen Code fra næste trin hører til de betalte Claude-abonnementer.

**4. Åbn layerling-mappen i fanen Code.** Skift øverst i Claude-appen til Code, og vælg mappen `layerling` i din brugermappe som den mappe, der skal arbejdes i. layerling har allerede alt med, som Claude skal bruge for at finde sine værktøjer. Spørger Claude, om den må bruge MCP-serveren "layerling" i denne mappe, så tillad det.

**5. Fortæl Claude, hvad den skal bygge.** For eksempel: "Brug layerling-værktøjerne og byg en rund dåse til mig, 60 mm i diameter og 40 mm høj, med en væg på 2,5 mm." Er der ingen editor åben, åbner Claude en i din browser, bygger dåsen der trin for trin og tager billeder for at tjekke sit arbejde. Du kigger med og kan selv ændre hvad som helst når som helst.

**På en Mac** går det på samme måde med disse ændringer. Åbn i trin 1 appen Terminal (tryk på Cmd+mellemrum, skriv `Terminal` og tryk på Enter), indsæt denne linje og tryk på Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Mangler Git eller Node.js, fortæller den dig, hvad du skal installere (macOS tilbyder Git i et vindue, Node.js findes som installationsprogram på nodejs.org); kør derefter den samme linje igen. I trin 2 hedder genvejen på skrivebordet også „Start layerling“. I trin 3 installerer du Claude-appen til Mac.

> **Tip:** Hvis noget ikke virker, så fortæl Claude, hvad du ser. Den kan læse fejlen og retter den som regel selv. Sker der ikke noget i editoren, så tjek først, at layerling stadig kører (trin 2).

## Opsætning

Prøv først den nemmeste vej øverst i dette kapitel: giv din AI projektets adresse, og lad den sætte det hele op. Trinene nedenfor er til at gøre det i hånden, eller hvis det ikke virker.

1. Hent layerling fra [GitHub](https://github.com/henmedia/layerling) og start det i projektmappen med `npm run dev`. Node.js skal være installeret. På Windows tager hurtigstart-linjen i README sig af det.
2. Åbn en editor-fane, for eksempel `http://127.0.0.1:3000/?editor=1`. Du kan lade AI'en gøre det: når ingen editor er åben, starter det første værktøj der har brug for en din browser med en editor og venter indtil den har forbundet. Det virker for en layerling på din egen computer; en kopi på en NAS eller server kræver at du åbner editoren. Sæt `LAYERLING_MCP_OPEN_EDITOR=0` for at slå det fra i MCP-serveren.
3. Forbind din AI-klient til MCP-serveren. Klienten starter den selv med `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Intet at installere: projektet bringer en `.mcp.json` der registrerer serveren, og skillen under `.claude/skills/layerling-mcp-skill`. Åbn layerling-mappen i Claude Code og spørg for eksempel: "Brug layerling MCP-værktøjerne til at liste mine åbne editorer og inspicere scenen."

### Claude Desktop

Claude Desktop læser ikke projektfiler. Indtast serveren i dens egen konfiguration. Som skabelon brug `docs/mcp/claude-desktop-config.example.json` i projektet, og erstat scriptstien med den absolutte sti på din computer. Genstart så Claude Desktop.

### Codex

Kopiér skillen fra `docs/skills/layerling-mcp-skill` ind i din Codex skills-mappe, indtast serveren i din Codex-konfiguration ved hjælp af `docs/mcp/codex-config.example.toml`, og genstart Codex.

### Antigravity

Google Antigravity (appen, og `agy` på kommandolinjen) finder selv skillen i projektmappen under `.agents/skills/layerling-mcp-skill`. Serveren skriver du ind i Antigravitys globale konfiguration, `~/.gemini/config/mcp_config.json` (i appen under Customizations › Installed › MCP Servers), med `docs/mcp/antigravity-config.example.json` som skabelon og den absolutte sti til scriptet på din computer; en serverfil i projektmappen læser Antigravity ikke. Start derefter en ny samtale, og genstart Antigravity, hvis værktøjerne ikke dukker op. Gemini CLI virker siden juni 2026 ikke længere med private Google-konti; Antigravity afløser det.

### Grok Build

Grok Build, xAI's kommandolinjeværktøj (`grok`), læser også projektets `.mcp.json`: start det i layerling-mappen, så er serveren der. Andre steder tilføjer du den med `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs` med den fulde sti på din computer. Grok-chatten på hjemmesiden, i dens app eller på X kan ikke det, fordi den ikke kan starte noget på din computer. Vi har ikke selv prøvet Grok Build endnu.

De detaljerede instruktioner for hver klient er i [README på GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## En kopi på en NAS eller server

En kopi du selv hoster kan lade en AI-klient drive dens åbne editorer over netværket. Det er slået fra som standard, fordi den der kan drive broen også kan læse og ændre de åbne designs. På serveren, sæt `LAYERLING_MCP_REMOTE` til `true` og `LAYERLING_MCP_TOKEN` til en hemmelighed på mindst 16 tegn (for Docker-imaget i `environment:` af compose-filen; intet rebuild nødvendigt). Åbn en editor-fane af den kopi og hold den åben, og giv MCP-klienten adressen og den samme token: `LAYERLING_URL=http://nas:3000` og `LAYERLING_MCP_TOKEN=<tokenen>`.

Kun en klient med tokenen kan liste eller drive editorerne. Editor-siderne har ikke brug for nogen, men de tæller kun under en adresse eller et navn som kun dit eget netværk kan bruge (en IP-adresse, et navn uden et punktum, eller et der ender på `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` eller `.localhost`); et rigtigt domæne bag en reverse proxy kommer i `LAYERLING_MCP_ALLOWED_HOSTS`. Brug det på et netværk du stoler på, og HTTPS ud over det. README har detaljerne.

## Hvad AI'en kan gøre

AI'en arbejder med de samme funktioner som dig, gennem den samme vej som din handling i editoren. Nye layerling-funktioner får deres MCP-handling med det samme. Værktøjerne:

| Værktøj | Hvad det gør |
| --- | --- |
| `layerling_list_editors` | lister de åbne editor-faner |
| `layerling_rename_project` | giver projektet et navn, som blyanten ved siden af projektnavnet |
| `layerling_open_editor` | åbner en ny editor-fane i din standardbrowser og venter indtil den har forbundet (kun på din egen computer) |
| `layerling_read_scene` | læser scene, markering, enheder og de nøjagtige dimensioner af alle objekter |
| `layerling_list_objects` | lister alle objekter med dimensioner, position, rotation og id |
| `layerling_select_objects` | vælger objekter |
| `layerling_hide_others` | skjuler alt undtagen markeringen eller de angivne objekter, i ét fortryd-trin |
| `layerling_delete_objects` | sletter objekter |
| `layerling_move_object` | flytter et objekt til et andet sted i objektlisten |
| `layerling_shape_settings` | giver indstillingerne for en eller flere slags former med enheder og grænser; AI'en slår dem op, før den sætter dem |
| `layerling_create_shape` | skaber en form: kasse, cylinder, tekst (også buet), gevind, tandhjul, skitseform og alle de andre. Med `wheelCompanion` får et dæk den fælg med, der passer til det, eller en fælg sit dæk. |
| `layerling_import_file` | importerer en fil som importvinduet gør, en farvet OBJ eller 3MF som én form pr. farve, en 3MF med flere objekter som én form pr. objekt, et legeme, der først er lukket med alle sine farver tilsammen, som ét malet legeme |
| `layerling_add_font` | tilføjer en font du selv har til tekst fra en TrueType-, OpenType- eller WOFF-fil; den bliver i browseren, et design beholder kun A til Z, a til z og de andre bogstaver det bruger |
| `layerling_list_fonts` | lister de indbyggede fonte og dine egne fonte, med id og navn |
| `layerling_import_mesh` | bringer et trekantsmesh ind i designet |
| `layerling_update_object` | ændrer dimensioner, position, farve, navn, solid eller hul og alt andet der udgør formen, en teksts bogstavkant inkluderet; mappen i objektlisten |
| `layerling_align_objects` | justerer objekter med hinanden |
| `layerling_scale_objects` | skalerer objekter med en procent, sammen eller hver på stedet, eller til en modelskala som 1:87 |
| `layerling_lay_flat` | lægger et objekt med én flade på pladen |
| `layerling_place_on_face` | sætter objekter ned på en flade af en anden, også skrå, som C-tasten |
| `layerling_perforate_face` | skærer et hulmønster ind i en flad flade eller rundt om væggen på en cylinder, et rør eller en boring; hullerne bliver som huller grupperet med formen |
| `layerling_thread_insert` | laver hullet til en varmeindsat med gevind (M2 til M8, 1/4-20 eller din egen størrelse) i en flad flade eller på ydersiden af væggen på en cylinder eller et rør, efter at have kontrolleret, at væggen ved siden af hullet og dybden bagved er nok; hullet bliver som hul grupperet med formen; `spots` laver flere på én gang, på en række, i en cirkel, langs kanten, i hjørnerne eller rundt om en væg, og det samme på en anden side |
| `layerling_magnet_pocket` | skærer en lomme til en rund magnet (2 × 1 til 12 × 3 mm eller egen størrelse) med en smallere limbrønd under i en plan flade eller ydervæggen på en cylinder eller et rør, efter samme kontrol, og samme lomme lige overfor i den del, der ligger op ad; hver forbliver et hul grupperet med sin del; `spots` laver flere på én gang, som ved gevindindsatsen |
| `layerling_drilling_jig` | laver en printet boreskabelon til en flade: styrehuller på steder, du fordeler, eller ved de runde huller, fladen har, for M2 til M8, skruer i tommemål, træskruer eller et bor efter eget valg, med anslag, en tap eller en krave, der finder pladsen, og plads til stålbøsninger, hvis du vil; på en rund væg en sadel eller en muffe. Formen ændres ikke |
| `layerling_sweep_sketch` | trækker et rektangulært eller rundt tværsnit langs en sti af punkter som ét eksakt legeme; en lukket sti giver en ring |
| `layerling_push_face` | skubber en flad flade ud eller skærer en lomme ind i den, eller flere flader på samme form på én gang (`targetFaces`), med en indrykning fra kanten og en hjørneradius; den nye del er en skitseform grupperet med formen, eller et frit legeme for sig med `separate` |
| `layerling_paint` | maler dele af et legeme i egne farver til print i flere farver (Mal): fyld en flade ud til de skarpe kanter, en rund plet, et penselstrøg langs en sti, et vandret bånd i en højde, en lasso i en flad visning eller fyld små løse huller; viskelæder, fjern alt; gemt med legemet og skrevet til 3MF som malede flader; erstat én farve med en anden overalt; udglat kanterne mellem farverne, og spejl et strøg over på den anden side af legemet |
| `layerling_support_rib` | stiller en tynd støtteribbe under den nederste flade på en del, der printes skråt på en kant, med broer ét lag høje (Støtteribbe) |
| `layerling_stencil_bridges` | holder de dele af en plade med tekst skåret igennem, der ville falde ud, med broer grupperet med pladen, så brede og høje som angivet (Stencilbroer) |
| `layerling_mate_faces` | bringer en flade på et objekt mod en flade på et andet, flade mod flade eller flugtende, lægger to runde flader på én akse eller flytter et punkt (eller op til tre punktpar) hen på målpunkter |
| `layerling_open_group` | åbner en gruppe så dens dele kan ændres én ad gangen, også en gruppe inden i en åben |
| `layerling_close_group` | lukker den igen ("Udført") eller annullerer |
| `layerling_add_to_group` | lægger løse objekter i en gruppe uden at åbne den |
| `layerling_take_out_of_group` | tager én del ud af en gruppe uden at åbne den |
| `layerling_group_objects` | grupperer objekter |
| `layerling_ungroup_objects` | opløser grupper |
| `layerling_boolean_cut` | skærer solider med huller |
| `layerling_intersect_objects` | beholder kun hvad objekterne har til fælles (Fælles) |
| `layerling_hull_objects` | pakker objekterne ind i ét konvekst legeme, som var de krympefolieret (Hylster) |
| `layerling_blend_objects` | lader objekterne glide blødt over i hinanden med en rund udfyldning imellem (Sammensmelt) |
| `layerling_make_adapter` | laver en adapter mellem to legemer: et nyt legeme fra enden af det ene til enden af det andet, massivt eller med gennemgang (Adapter) |
| `layerling_cookie_cutter` | laver en småkageudstikker af objekterne: en væg med en skærekant og en kant rundt om det spejlede omrids (Småkageudstikker); eller en åben udstikker med separat stempelplade og håndtag (`stamp: true`) |
| `layerling_flexi_joints` | skærer et fladt legeme i stykker med led, der er printet på plads og svinger ud til siden eller folder op og ned (Flexi-led) |
| `layerling_jigsaw_puzzle` | skærer et fladt legeme med et hvilket som helst omrids i brikkerne til et puslespil, med maling og hævede dele, efter ønske med bakke og numre på bagsiden (Puslespil) |
| `layerling_make_lid` | laver et låg til et legeme, der er åbent foroven: skubbet ind, over ydersiden eller fladt, med den pasning du vælger og magneter, hvis du vil (Låg) |
| `layerling_make_mold` | laver en form eller en stans ud fra en original: en todelt form at støbe i (også i fire dele, støbt gennem samlingen, med et vægehul), en støbekasse til silikone, en tynd silikonehudform med skal, en kerneform til en beholder, to bakker til at støbe en forms halvdele i, en gipsform i dele til støbeler med printede forskalinger at hælde dem i, en åben form eller et stempel og en matrice til tyndt materiale; den svarer med, hvad der skal blandes (Støbeform & stans) |
| `layerling_bar_between_points` | laver en stang mellem to punkter, en cylinder med en diameter og en længde, som den fortsætter forbi hvert punkt (Stang langs en måling) |
| `layerling_make_cable_channel` | lægger en rund kanal til et kabel gennem et legeme fra en indgang til en udgang og finder selv vejen med bløde bøjninger (Kabelkanal) |
| `layerling_loft_sketches` | forbinder 2 til 12 skitselegemer til en overgang, lige fra kontur til kontur eller jævnt gennem dem alle (Overgang mellem skitser) |
| `layerling_separate_parts` | adskiller en form i dens løse dele, et skitselegeme i ét legeme pr. omrids |
| `layerling_split_objects` | skærer solider eller huller over med et plan |
| `layerling_list_edges` | lister objektets rigtige CAD-kanter |
| `layerling_apply_edge_treatment` | faser eller runder valgte kanter |
| `layerling_change_edge_treatment` | giver en eksisterende affasning eller afrunding et andet mål; de nyere lægges på igen |
| `layerling_add_moulding` | lægger en gesims, fodliste eller ramme langs valgte kanter, som et legeme for sig selv |
| `layerling_hollow_object` | udhuler en form med jævn væg |
| `layerling_cut_out` | skærer ét eller flere massive legemer ud af et andet, så de passer sammen: delene bliver (`partId` eller `partIds`), kopier forstørret med spillerummet trækkes fra det andet legeme; med `keepBoth` (til én del) er delen en skæreform, og legemet skæres i to stykker på stedet; `removeLoose` fjerner også løse stykker inde i en hul skæreform |
| `layerling_punch` | udstanser omridset af et legeme, set langs x, y eller z, lige gennem et andet eller til `depth` mm; stemplet bliver og behøver ikke at røre det; ved gennemgående udstansning fjerner `removeLoose` løse kerner i et hult omrids |
| `layerling_break_bricks` | bryder en mur af løse mursten ned, hvor et andet legeme dækker den, til en ruin |
| `layerling_offset_object` | forskyder alle flader på et legeme til spillerummet i en pasning: forstørrer eller formindsker det, eller tilføjer den forstørrede kopi som hul, eller flytter kun siderne |
| `layerling_list_faces` | lister fladerne på en eksakt form |
| `layerling_delete_faces` | sletter flader og lukker åbningen |
| `layerling_array_objects` | mangfoldiggør i en række, et gitter eller på en cirkel |
| `layerling_bundle_objects` | bundter objekter som Ctrl+B: de flytter sammen, beholder deres farve og slags og går ud hver for sig i en eksport |
| `layerling_layer_text` | laver en tekst om til en stak lag til et flerfarvet print (bogstaver, bredere kanter, en plade uden huller) eller bygger en stak igen, med et nøgleringshul, hjørnerne pr. lag og en rundet eller faset bogstavkant; med en navneliste, ét skilt pr. navn; `flush` sænker lagene ned i det nederste, så alle farver ender i én plan flade (true, false eller en dybde på 0,2 til 5 mm) |
| `layerling_text_block` | laver en tekstblok: en tekst bliver den første af flere linjer, hver en tekst for sig under den ovenover, venstre-, midter- eller højrejusteret, hver linje lige stor eller mindre |
| `layerling_layer_icon` | laver et SVG-ikon (filens tekst, eller en udtrukket skitseform) til et lagdelt ikonskilt til et flerfarvet print - ikonet, bredere kanter, en plade uden huller - eller bygger et igen med en ny bredde eller lag; med et antal fylder den pladen med kopier; `flush` sænker lagene ned i det nederste, så alle farver ender i én plan flade (true, false eller en dybde på 0,2 til 5 mm) |
| `layerling_create_qr_code` | laver en QR-kode af en tekst eller webadresse som {{ui:shape.qrCode}} i formbiblioteket - koden alene, hævet på en plade eller graveret, med fejlkorrektion, bredde, højde, stillezone og som hul, hvis du vil; advarer, når et modul kommer under 0,8 mm |
| `layerling_create_light_letters` | laver delene til et lysskilt, som {{ui:shape.lightLetters}} i formbiblioteket - af en tekst i en hvilken som helst font, en SVG-tegning eller omridset af et legeme, med bogstavhøjde, dybde, låg, LED-bånd, kabelåbninger, huller til ophæng og en skinne eller plade; siger, hvilke bogstaver der er for smalle til båndet, og fra hvilken højde det passer, og laver et skilt på ny, når det får skiltets id; med `form` "channel" laver den i stedet åbne render til en LED-slange og viser de stykker, der skal klippes |
| `layerling_create_tool_insert` | laver en indsats med lommer tilpasset værktøj som {{ui:shape.toolInsert}} i formbiblioteket - fra et foto af værktøjet på et ark papir (A4, Letter og andre størrelser, eller med arkets hjørner angivet) eller fra en SVG-tegning, med plads rundt om værktøjet, lommernes dybde, bund, fingergreb, og som blok til en kasse eller skuffe eller som Gridfinity-bakke |
| `layerling_create_sbc_board` | sætter et SBC-print i fuld størrelse ind som {{ui:shape.sbcBoard}} i formbiblioteket - 27 printkort herunder Raspberry Pi, Pico, Arduino, ESP32 og BIGTREETECH Pi, med huller og stik, frigang om kantstikkene, placering og som hul til at skære en kasse |
| `layerling_create_fan` | sætter en blæser i fuld størrelse ind som {{ui:shape.fan}} i formbiblioteket - 16 radialblæsere og aksialblæsere (såsom 5015-radialblæseren eller 30 x 10 aksialblæseren); indløb, udløb og skruehuller kan nå ud og skære gennem en væg |
| `layerling_create_stepper_motor` | sætter en stepmotor i fuld størrelse ind som {{ui:shape.stepperMotor}} i formbiblioteket - NEMA 17 med en krop på 20, 34, 40, 48 eller 60 mm; centreringskraven, skruehullerne og stikket kan nå ud og skære gennem en væg |
| `layerling_create_linear_rail` | placerer en lineær skinne i fuld størrelse, som {{ui:shape.linearRail}} i formbiblioteket - MGN9 eller MGN12, 50 til 1500 mm lang; som hul skærer den sin plads og sine skruehuller |
| `layerling_create_linear_carriage` | placerer vognen til sådan en skinne - MGN9C, MGN9H, MGN12C eller MGN12H; med `rail` sidder den på skinnen og glider langs den |
| `layerling_create_folding_handle` | indsætter et klaphåndtag, som {{ui:shape.foldingHandle}} i formbiblioteket: printet færdigsamlet med beslag og tappe, på en flade eller forsænket i en egen skål |
| `layerling_create_french_cleat` | indsætter en French cleat, som {{ui:shape.frenchCleat}} i formbiblioteket: en liste til væggen, en til genstanden eller begge, med skrå kant og undersænkede skruehuller |
| `layerling_create_energy_chain` | placerer en kabelkæde, som {{ui:shape.energyChain}} i formbiblioteket: leddene i en spiral printet i ét stykke, 10 × 15 eller 15 × 20, med endestykker og låger hvis ønsket |
| `layerling_create_drawer_cabinet` | placerer et skuffeskab, som {{ui:shape.drawerCabinet}} i formbiblioteket: flade vægge, der sættes ind i hinanden, og en skuffe, der passer, eller det hele samlet til at se på |
| `layerling_reference_image` | tilføjer et referencebillede fra et billede som {{ui:import.referenceImage}}, eller flytter, drejer, kalibrerer (to punkter på billedet og deres virkelige afstand), toner eller låser et - en hjælp, der aldrig eksporteres eller printes; `trace` gør den mørke eller lyse del til et skitselegeme, der står på det; med `paint` maler den billedet på legemerne |
| `layerling_measure_section` | måler på et skæreplan mellem to punkter der snapper til omridset - vægtykkelse, mellemrum, pasninger |
| `layerling_show_overhangs` | slår overhængsskraveringen til eller fra, sætter vinklen og rapporterer for hver form det areal der ville have brug for støtte |
| `layerling_estimate_print` | estimerer volumen, vægt og filament for markeringen eller hele designet: for en solid form, og som et groft gæt med vægge og fyldning som eksportvinduet |
| `layerling_check_clearance` | tjekker før print, hvilke dele der overlapper, rører hinanden eller kommer tættere på end et mindste spillerum (Tjek spillerum), også de adskilte dele af ét objekt, og hvor meget plads et lukket låg har i siden |
| `layerling_fit_piece` | skærer det sted, hvor to dele går ind i hinanden, ud af begge, som to små stykker til at printe først (Lav prøvestykke) |
| `layerling_printer_play` | læser, sætter eller sletter printerens spillerum ({{ui:workspace.printerPlay}} i indstillingerne) og lægger pasprøven, der måler det |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | tjekker før print, hvad der ville gå galt: for tynde vægge til dysen, svævende dele, lille kontakt med pladen, overhæng og åbne mesh (Tjek print) |
| `layerling_check_layers` | skærer printet i lag og viser lag for lag, hvad der ville gå galt: overhæng, steder uden støtte, broer, tynde vægge, små øer, en del i pladen (Printanalyse) |
| `layerling_final_check` | det sidste trin, før AI'en kalder et design færdigt: kører de tre tjek (spillerum, print, lag) på alle synlige objekter, sammenligner de mål, du bad om, og viser, hvad der er galt, hvad du skal beslutte, og hvad der ikke blev tjekket |
| `layerling_split_bolt` | deler en skrue eller gevindstang på langs gennem aksen og lægger begge halvdele på snitfladen til print, valgfrit med styrestifter |
| `layerling_add_reference_points` | markerer referencepunkter - på formens centrum, hjørner eller kantmidtpunkter, eller ved præcise positioner - som former snapper til |
| `layerling_list_reference_points` | lister referencepunkterne med deres id'er og positioner |
| `layerling_remove_reference_points` | sletter referencepunkter efter id, eller alle sammen |
| `layerling_add_guide_lines` | tilføjer stiplede hjælpelinjer parallelt med kanter på oversiden (med afstand i mm) eller mellem præcise koordinater, som former fanger på |
| `layerling_list_guide_lines` | lister hjælpelinjerne med id og endepunkter |
| `layerling_remove_guide_lines` | sletter hjælpelinjer efter id eller alle på én gang |
| `layerling_list_notes` | læser brugerens noter med tekst, det legeme hver er fæstnet til, og om den er en opgave til AI'en |
| `layerling_wait_for_notes` | venter, til du sætter flueben i {{ui:note.forAi}} på en note, og giver straks opgaven videre |
| `layerling_add_note` | sætter en note på modellen, fæstnet til et objekt eller frit på pladen |
| `layerling_update_note` | ændrer en note eller svarer på den; et svar lukker opgaven |
| `layerling_remove_notes` | sletter noter efter id |
| `layerling_inspect_errors` | viser den seneste besked og den seneste fejl, plus sessionens beskeder og fejl |
| `layerling_wrap_around_cylinder` | vikler en form der ligger fladt, for eksempel en SVG eller tekst, rundt om en cylinder, udad eller indad som gravering; med `ids` flere former sammen om én akse |
| `layerling_take_rotation_as_zero` | bruger et drejet nets stilling som 0: formen bliver stående, dens vinkler er 0; en almindelig gruppe grupperes igen, hvor den står, dens dele beholder deres mål; med `point` og `normal` for en plan flade rettes rammen i stedet ind efter fladen uden at flytte formen (også ved 0°) |
| `layerling_texture_surface` | lægger en overfladestruktur på en form: riller, riflinger, bikager eller knopper, for bedre greb eller for udseendet, og ændrer eller fjerner den senere |
| `layerling_simplify_mesh` | reducerer trekantsantallet i et importeret mesh, til en andel i procent eller til et antal trekanter |
| `layerling_make_exact` | gør et importeret mesh til en eksakt CAD-form: planer, cylindre, kegler, kugler og tori bliver rigtige flader, så kanter rundes rent, og STEP bærer dem |
| `layerling_save_custom_shape` | beholder former som en egen form, på serveren eller i browseren, for at indsætte dem i andre designs |
| `layerling_new_design_from_selection` | opretter et nyt design med kun de markerede legemer (eller `ids`) med den aktuelle visning; valgfrit `remove: true` fjerner de kopierede legemer fra det åbne design i ét fortrydelsestrin efter lagring |
| `layerling_list_custom_shapes` | lister de egne former på serveren og i browseren |
| `layerling_insert_custom_shape` | indsætter en egen form i det åbne design, evt. på en position x/z |
| `layerling_delete_custom_shape` | fjerner en egen form; indsatte former bevares |
| `layerling_show_workplane` | skjuler og viser pladen med sit gitter, for et billede af undersiden for eksempel (kun visningen) |
| `layerling_focus_mode` | slår fokustilstand til og fra: skjuler titellinjen og sidefoden for mere plads (kun editorens ramme) |
| `layerling_view_mode` | tænder og slukker for eksemplet (bjælker og paneler væk, arbejdsplanet bliver) eller præsentationen (kun modellen, fuld skærm); gemmer én omdrejning som video eller animeret GIF; giver præsentationen sin egen baggrund; viser en tekst ved siden af modellen; trækker delene fra hinanden i en eksploderet visning |
| `layerling_detail_level` | læser eller sætter detaljeniveauet for editoren eller skitsen: hvor mange hjælpevisninger der tegnes omkring modellen (kun visningen) |
| `layerling_set_section_view` | skærer visningen op langs et plan for at kigge indeni (kun visningen, intet skæres fra hinanden) |
| `layerling_measurements` | viser eller skjuler målebåndets målinger og viser dem med deres længder, og skjuler eller viser målene omkring markeringen som [[Q]], og skriver en længde for en af dem, som flytter legemet i dens ende som et klik på tallet |
| `layerling_measure_angle` | måler en vinkel som gradskiven: i hjørnet af tre punkter, mellem to plane flader eller for en linje mod akserne, og viser den i visningen |
| `layerling_saved_view` | gemmer den aktuelle visning under tasten 7, 8, 9 eller 0 og går tilbage til den, som Shift+tast og tasten (kun visningen); sætter også startvisningen for nye designs; med frame zoomer den, så de angivne objekter eller alle synlige fylder visningen, som F |
| `layerling_build_plates` | viser, tilføjer, navngiver, ordner og fjerner byggepladerne, flytter objekter til en plade og fordeler dem på pladerne, som pladelinjen |
| `layerling_clear_history` | sletter hvert fortryd-trin for evigt, som historikvisningens "Slet historik"-knap; kræver `confirm: true` |
| `layerling_delete_history_steps` | sletter enkelte tilstande i historikken for altid, aldrig den aktuelle, som skraldespanden ved et trin i historikvisningens liste; kræver `steps` og `confirm: true` |
| `layerling_list_backups` | viser de automatiske sikkerhedskopier (Tidligere versioner) af det åbne design, eller med `all: true` af alle designs i denne browser |
| `layerling_open_backup` | åbner en sikkerhedskopi via dens `id` som et nyt design, aldrig knyttet til den oprindelige fil |
| `layerling_set_history_view` | ser tilbage på en tidligere tilstand af projektet, som historikvisningen (det rigtige design forbliver urørt; ændringsværktøjer afviser med en fejl, indtil den er lukket) |
| `layerling_restore_from_history` | henter objekter (også dele i grupper) fra en tidligere tilstand tilbage i designet som kopier, som historikvisningens knap til at hente ind i designet - ét trin, som fortryd tager tilbage |
| `layerling_export_section_svg` | returnerer omridsene på et skæreplan som en SVG i 1:1, fra de samme former som eksporten |
| `layerling_sketch_from_section` | laver en skitse ud fra omridsene på et skæreplan, liggende på snittet: åbnet i editoren til at rette, eller bygget med det samme som en form med en given højde |
| `layerling_sketch_from_face` | laver en skitse ud fra omridset af en plan side af et objekt, med dens huller, liggende på den side: åbnet i editoren til at rette, eller bygget med det samme som en form med en given højde |
| `layerling_sketch_from_outline` | laver en skitse af omridset af hele objekter set lige ned på det aktuelle arbejdsplan, liggende på det: åbnet i editoren til ændring eller bygget med det samme som et legeme i en given højde |
| `layerling_export_drawing` | laver værkstedstegningen fra "2D"-eksporten: tre visninger i 1:1 på et ISO-ark med samlede størrelser og en tabel over de runde boringer, som SVG-tekst eller PDF |
| `layerling_export_mesh` | skriver eksportvinduets fil som STL, 3MF, OBJ, STEP, SVG (topvisning, fodaftryk, synlige kanter eller den aktuelle visning som linjer) eller DXF til laserskæring af de samme legemer; til en sti på denne computer eller som base64; en eksisterende fil erstattes kun med `overwrite` |
| `layerling_save_project` | gemmer hele det redigerbare design som en .lyl-fil på en sti på den computer, hvor MCP-serveren kører, uden dialog; en eksisterende fil erstattes kun med `overwrite`, der skrives via en midlertidig fil, og målet for Ctrl+S i editoren bliver, som det var |
| `layerling_open_project` | åbner en gemt .lyl-fil fra en sti på den computer, hvor MCP-serveren kører, som et nyt design, ligesom når du selv åbner filen; det nye design er ikke knyttet til filen, så ændringer skrives tilbage med `layerling_save_project` til samme sti med `overwrite` |
| `layerling_list_attachments` | viser filerne, der er vedhæftet designet (navn, type, størrelse), som panelet Vedhæftninger viser dem |
| `layerling_get_attachment` | læser én vedhæftet fil, dens bytes som base64, som Download i panelet |
| `layerling_add_attachment` | vedhæfter en fil givet som base64, med panelets kontroller; et navn, der allerede er vedhæftet, overskrives kun med `replace` |
| `layerling_rename_attachment` | giver en vedhæftet fil et andet navn; indholdet bliver |
| `layerling_remove_attachment` | fjerner en vedhæftet fil for altid; kræver `confirm: true` |
| `layerling_set_workplane` | lægger arbejdsplanet på en side af en form eller tilbage på grundpladen, og skjuler eller viser det |
| `layerling_capture_image` | tager et billede af visningen: forfra, oppefra, fra siden, diagonalt fra et hjørne og mere |

Det lader AI'en tjekke sig selv: den skaber noget, tager et billede, kigger og forbedrer.

## Et eksempel

Du siger: "Byg en rund kasse 60 mm tværs over, 40 mm høj med 2,5 mm væg, åben foroven, plus et fladt låg med 'Te' skrevet i en bue." AI'en skaber cylindre, udhuler den ene, lægger den buede tekst på låget og tager billeder til sidst for at se om det passer.

> **Tip:** Giv AI'en konkrete dimensioner og fortæl hvad delen er til ("holder til en 12 mm stang, passer til en Bambu Lab A1"). Så træffer den bedre beslutninger. Og se den bygge: du kan selv gribe ind når som helst, fordi det er den samme editor.
