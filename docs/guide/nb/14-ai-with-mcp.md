---
title: Bygge med en KI (MCP)
summary: Hvordan en KI-assistent som Antigravity, Claude eller Codex oppretter og endrer former, grupperer dem og tar bilder av visningen i den åpne editoren din.
---

layerling leveres med en MCP-server. MCP er en standard som lar en KI-assistent bruke verktøy i andre programmer. Med den ser en KI-klient som Antigravity, Claude eller Codex en åpen editorfane og arbeider i den: den oppretter former, endrer mål, grupperer, skjærer, runder av kanter, leser av scenen og tar bilder av visningen. Du beskriver delen, KI-en bygger den, og du ser på og kan gripe inn når som helst.

Broen mellom KI-klienten og editoren kjører **lokalt på datamaskinen din**. Husk likevel at det KI-en leser – altså scenen og bildene av visningen – sendes til leverandøren av KI-klienten din, på samme måte som annen inndata der.

> **Viktig:** MCP-broen finnes i utviklingsserveren som du starter selv på datamaskinen din. På layerling.com og i installasjoner med statisk hosting er den slått av. En kopi du kjører selv, for eksempel Docker-bildet på en NAS, kan slå den på med en tilgangsnøkkel; se «En kopi på en NAS eller server» nedenfor.

> **Den enkleste måten: spør KI-en din.** Gi KI-assistenten adressen til dette prosjektet, `https://github.com/henmedia/layerling`, og skriv: «Jeg vil bygge 3D-modeller sammen med deg i layerling gjennom MCP-serveren. Kan du sette opp alt på datamaskinen min?» Den laster ned og installerer layerling, kobler seg til MCP-serveren og sier fra når den er klar. Dette krever en KI som kan jobbe på datamaskinen din, som Code-fanen i Claude-appen, Claude Code, Codex, Antigravity eller Grok Build; en chat i nettleseren kan ikke installere noe. Hvis det ikke fungerer, følger du trinnene nedenfor.

## Trinn for trinn for nybegynnere

Du trenger ikke kunne noe om programmering for dette.

**Eller gjør det selv, på Windows med Claude-appen, i fem trinn:**

**1. Installer layerling.** Åpne Start-menyen, skriv `PowerShell` og åpne Windows PowerShell. Kopier denne linjen, lim den inn i vinduet med et høyreklikk og trykk Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Den installerer det layerling trenger, laster ned layerling til mappen `layerling` i brukermappen din (`C:\Users\<navnet ditt>\layerling`) og åpner programmet i nettleseren. Første gang tar dette noen minutter.

![Windows PowerShell med linjen limt inn. Trykk Enter, så starter det.](still:ai-quickstart-powershell)

**2. La layerling kjøre.** layerling kjører så lenge PowerShell-vinduet er åpent, og KI-en kan bare bygge mens det kjører. Neste gang dobbeltklikker du heller på «Start layerling» på skrivebordet.

**3. Installer Claude-appen.** Installer Claude-appen for Windows og logg inn. Code-fanen som brukes i neste trinn, er en del av de betalte Claude-abonnementene.

**4. Åpne layerling-mappen i Code-fanen.** I Claude-appen bytter du til Code øverst og velger mappen `layerling` i brukermappen din som arbeidsmappe. layerling har allerede med alt Claude trenger for å finne verktøyene sine. Hvis Claude spør om den får bruke MCP-serveren «layerling» i denne mappen, tillater du det.

**5. Fortell Claude hva den skal bygge.** For eksempel: «Bruk layerling-verktøyene og bygg meg en rund boks, 60 mm i diameter og 40 mm høy, med 2,5 mm vegg.» Hvis ingen editor er åpen, åpner Claude en i nettleseren din, bygger boksen der trinn for trinn og tar bilder for å kontrollere arbeidet sitt. Du ser på og kan endre hva som helst selv når som helst.

**På Mac** foregår det på samme måte, med disse endringene. I trinn 1 åpner du Terminal-appen (trykk Cmd+Mellomrom, skriv `Terminal` og trykk Enter), limer inn denne linjen og trykker Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Hvis Git eller Node.js mangler, får du beskjed om hva du skal installere (macOS tilbyr Git i et vindu, og Node.js kommer som et installasjonsprogram fra nodejs.org); deretter kjører du den samme linjen én gang til. I trinn 2 heter snarveien på skrivebordet også «Start layerling». I trinn 3 installerer du Claude-appen for Mac.

> **Tips:** Hvis noe ikke fungerer, fortell Claude hva du ser. Den kan lese feilen og fikser den som regel selv. Hvis ingenting skjer i editoren, sjekker du først at layerling fortsatt kjører (trinn 2).

## Oppsett

Prøv den enkleste måten øverst i dette kapittelet først: gi KI-en adressen til prosjektet og la den sette opp alt. Trinnene nedenfor er for å gjøre det manuelt, eller hvis det ikke fungerer.

1. Hent layerling fra [GitHub](https://github.com/henmedia/layerling) og start det i prosjektmappen med `npm run dev`. Node.js må være installert. På Windows ordner hurtigstart-linjen i README-en dette.
2. Åpne en editorfane, for eksempel `http://127.0.0.1:3000/?editor=1`. Du kan også overlate det til KI-en: når ingen editor er åpen, starter det første verktøyet som trenger en, nettleseren din med en editor og venter til den har koblet seg til. Det fungerer for en kopi av layerling på din egen datamaskin; med en kopi på en NAS eller server må du åpne editoren selv. Sett `LAYERLING_MCP_OPEN_EDITOR=0` på MCP-serveren for å slå dette av.
3. Koble KI-klienten din til MCP-serveren. Klienten starter den selv med `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Ingenting å installere: prosjektet har med en `.mcp.json` som registrerer serveren, og skill-en under `.claude/skills/layerling-mcp-skill`. Åpne layerling-mappen i Claude Code og spør for eksempel: «Bruk MCP-verktøyene til layerling til å liste opp de åpne editorene mine og inspisere scenen.»

### Claude Desktop

Claude Desktop leser ikke prosjektfiler. Legg inn serveren i programmets egen konfigurasjon. Bruk `docs/mcp/claude-desktop-config.example.json` i prosjektet som mal, og bytt ut skriptstien med den absolutte stien på datamaskinen din. Start deretter Claude Desktop på nytt.

### Codex

Kopier skill-en fra `docs/skills/layerling-mcp-skill` til Codex sin skills-mappe, legg inn serveren i Codex-konfigurasjonen din ved hjelp av `docs/mcp/codex-config.example.toml`, og start Codex på nytt.

### Antigravity

Google Antigravity (appen, og `agy` på kommandolinjen) finner skill-en i prosjektmappen under `.agents/skills/layerling-mcp-skill` av seg selv. Legg inn serveren i Antigravitys globale konfigurasjon `~/.gemini/config/mcp_config.json` (i appen under Customizations › Installed › MCP Servers), med `docs/mcp/antigravity-config.example.json` som mal og den absolutte stien til skriptet på datamaskinen din; Antigravity leser ikke en serverfil fra prosjektmappen. Start deretter en ny samtale, og start Antigravity på nytt hvis verktøyene ikke dukker opp. Gemini CLI fungerer ikke lenger for personlige Google-kontoer siden juni 2026; Antigravity erstatter den.

### Grok Build

Grok Build, xAIs kommandolinjeverktøy (`grok`), leser også prosjektets `.mcp.json`: start det i layerling-mappen, så er serveren der. Alle andre steder legger du den til med `grok mcp add layerling -- node /sti/til/layerling/scripts/layerling-mcp-server.mjs`, med den absolutte stien på datamaskinen din. Grok-chatten på nettstedet, i appen eller på X kan ikke gjøre dette, fordi den ikke kan starte noe på datamaskinen din. Vi har ikke prøvd Grok Build selv ennå.

Den detaljerte veiledningen for hver klient står i [README på GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## En kopi på en NAS eller server

En kopi du kjører selv, kan la en KI-klient styre de åpne editorene sine over nettverket. Dette er slått av som standard, for den som kan styre broen, kan lese og endre de åpne designene. På serveren setter du `LAYERLING_MCP_REMOTE` til `true` og `LAYERLING_MCP_TOKEN` til en hemmelighet på minst 16 tegn (for Docker-bildet under `environment:` i Compose-filen; du trenger ikke bygge på nytt). Åpne en editorfane fra den kopien og hold den åpen, og gi MCP-klienten adressen og den samme nøkkelen: `LAYERLING_URL=http://nas:3000` og `LAYERLING_MCP_TOKEN=<nøkkelen>`.

Bare en klient med nøkkelen kan liste opp eller styre editorene. Editorsidene trenger ingen nøkkel, men de teller bare under en adresse eller et navn som bare ditt eget nettverk kan bruke (en IP-adresse, et navn uten punktum, eller et som slutter på `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` eller `.localhost`); et ekte domene bak en omvendt proxy (reverse proxy) legges i `LAYERLING_MCP_ALLOWED_HOSTS`. Bruk dette på et nettverk du stoler på, og bruk HTTPS utenfor det. README-en har detaljene.

## Hva KI-en kan gjøre

KI-en arbeider med de samme funksjonene som deg, gjennom den samme veien som når du bruker editoren selv. Nye funksjoner i layerling får sin MCP-handling med én gang. Verktøyene:

| Verktøy | Hva det gjør |
| --- | --- |
| `layerling_list_editors` | lister opp de åpne editorfanene |
| `layerling_rename_project` | gir prosjektet et navn, slik blyanten ved siden av prosjektnavnet gjør |
| `layerling_open_editor` | åpner en ny editorfane i standardnettleseren din og venter til den har koblet seg til (bare på din egen datamaskin) |
| `layerling_read_scene` | leser scenen, utvalget, enheter og de nøyaktige målene på alle objekter |
| `layerling_list_objects` | lister opp alle objekter med mål, plassering, dreiing og id |
| `layerling_select_objects` | velger objekter |
| `layerling_hide_others` | skjuler alt unntatt utvalget eller de oppgitte objektene, i ett angretrinn |
| `layerling_delete_objects` | sletter objekter |
| `layerling_move_object` | flytter et objekt til en annen plass i objektlisten |
| `layerling_shape_settings` | gir innstillingene for én eller flere typer former, med enheter og grenser; KI-en slår dem opp før den setter dem |
| `layerling_create_shape` | oppretter en form: boks, sylinder, tekst (også buet), gjenge, tannhjul, skisselegeme og alle de andre. Med `wheelCompanion` får et dekk med seg felgen som passer, eller en felg dekket sitt. |
| `layerling_import_file` | importerer en fil slik importvinduet gjør, en farget OBJ eller 3MF som ett legeme per farge, og en 3MF med flere objekter som ett legeme per objekt, et legeme som først er lukket med alle fargene sine samlet, som ett malt legeme |
| `layerling_add_font` | legger til en egen skrifttype for tekst fra en TrueType-, OpenType- eller WOFF-fil; den blir i nettleseren, og et design beholder bare bokstavene det bruker |
| `layerling_list_fonts` | lister opp de innebygde skrifttypene og dine egne, med id og navn |
| `layerling_import_mesh` | legger et trekantnett inn i designet |
| `layerling_update_object` | endrer mål, plassering, farge, navn, massiv eller hull og alt annet som utgjør formen, inkludert bokstavkanten på en tekst; mappen i objektlisten |
| `layerling_align_objects` | justerer objekter i forhold til hverandre |
| `layerling_scale_objects` | skalerer objekter med en prosentverdi, samlet eller hvert på stedet, eller til en modellskala som 1:87 |
| `layerling_lay_flat` | legger et objekt med én flate ned på platen |
| `layerling_place_on_face` | setter objekter ned på en flate på et annet, også skrå flater, som tasten C |
| `layerling_perforate_face` | skjærer et hullmønster i en plan flate eller rundt veggen på en sylinder, et rør eller en boring; hullene blir værende som hull gruppert med legemet |
| `layerling_thread_insert` | lager hullet for en varmepresset gjengeinnsats (M2 til M8, 1/4-20 eller egen størrelse) i en plan flate eller ytterveggen på en sylinder eller et rør, etter å ha kontrollert at veggen ved siden av hullet og dybden bak det er tilstrekkelig; hullet blir værende som et hull gruppert med legemet; `spots` lager flere på én gang, i en rad, i en sirkel, langs kanten, i hjørnene eller rundt en vegg, og det samme på en annen side |
| `layerling_magnet_pocket` | skjærer en lomme for en rund magnet (2 × 1 til 12 × 3 mm eller egen størrelse) med en smalere limbrønn under i en plan flate eller ytterveggen på en sylinder eller et rør, etter den samme kontrollen, og den samme lommen mot den i delen som møter flaten der; hver lomme blir værende som et hull gruppert med delen sin; `spots` lager flere på én gang, som for gjengeinnsatsen |
| `layerling_drilling_jig` | lager en utskrevet boremal for en flate: styrehull på steder du legger ut, eller ved de runde hullene flaten har, for M2 til M8, tommeskruer og treskruer eller et eget bor, med anslag, en tapp eller en krage som gir riktig plassering, og plass til stålbøssinger om du vil; på en rund vegg en sadel eller en hylse. Legemet endres ikke |
| `layerling_sweep_sketch` | drar et rektangulært eller rundt tverrsnitt langs en bane av punkter som ett eksakt legeme; en lukket bane gir en ring |
| `layerling_push_face` | trekker en plan flate ut eller skjærer en lomme inn i den, eller flere flater på ett legeme samtidig (`targetFaces`), med innrykk fra kanten og hjørneradius; den nye delen er et skisselegeme gruppert med legemet, eller et eget fritt legeme med `separate` |
| `layerling_paint` | maler deler av et legeme i egne farger for flerfarget utskrift (Maling): fyll en flate helt ut til de skarpe kantene, en rund flekk, et penselstrøk langs en bane, et vannrett bånd i en bestemt høyde, en lasso tegnet i en flat visning, eller fyll små løse flekker; visk ut, tøm; lagres med legemet og skrives til en 3MF-fil som malte flater; erstatt én farge med en annen overalt; jevn ut grensene mellom fargene, og speil et strøk over på den andre siden av legemet |
| `layerling_support_rib` | setter en tynn støtteribbe under den nedre flaten til en del som skrives ut på skrå på én kant, med broer som er ett lag høye (Støtteribbe) |
| `layerling_stencil_bridges` | holder på plass delene av en plate med gjennomskåret tekst som ellers ville falt ut, med broer gruppert med platen, i den bredden og høyden som er angitt (Sjablongbroer) |
| `layerling_mate_faces` | legger en flate på ett objekt inntil en flate på et annet, flate mot flate eller kant i kant, legger to runde flater på samme akse, eller flytter et punkt (eller opptil tre punktpar) til målpunkter |
| `layerling_open_group` | åpner en gruppe slik at delene i den kan endres én etter én, også en gruppe inni en åpen gruppe |
| `layerling_close_group` | lukker den igjen («Ferdig») eller avbryter |
| `layerling_add_to_group` | legger løse objekter inn i en gruppe uten å åpne den |
| `layerling_take_out_of_group` | tar én del ut av en gruppe uten å åpne den |
| `layerling_group_objects` | grupperer objekter |
| `layerling_ungroup_objects` | løser opp grupper |
| `layerling_boolean_cut` | skjærer massive former med hull |
| `layerling_intersect_objects` | beholder bare det objektene har felles (Skjæring) |
| `layerling_hull_objects` | pakker objektene inn i ett konvekst legeme, som med krympeplast (Konveks innhylling) |
| `layerling_blend_objects` | lar objektene gå mykt over i hverandre, med en rund utfylling mellom (Smelt sammen) |
| `layerling_make_adapter` | lager en adapter mellom to legemer: et nytt legeme fra enden av det ene til enden av det andre, massivt eller med gjennomgang (Adapter) |
| `layerling_cookie_cutter` | lager en pepperkakeform av objektene: en vegg med skjærekant og en kant rundt det speilvendte omrisset (Pepperkakeform); eller en åpen utstikker med egen stempelplate og håndtak (`stamp: true`) |
| `layerling_flexi_joints` | deler et flatt legeme inn i deler med ledd som skrives ut ferdig på plass og svinger til sidene eller brettes opp og ned (Flexi-ledd) |
| `layerling_jigsaw_puzzle` | skjærer et flatt legeme med hvilket som helst omriss opp i brikkene til et puslespill, med maling og opphøyde deler, og om ønskelig brett og nummer på baksiden (Puslespill) |
| `layerling_make_lid` | lager et lokk til et legeme som er åpent øverst: innstikk, over toppen eller flatt, med den passformen du velger og magneter hvis du vil (Lokk) |
| `layerling_make_mold` | lager en støpeform eller et stempel og matrise fra en originalmodell: en todelt form å støpe i (også i fire deler, støpt gjennom skjøten, med vekehull), en støpekasse for silikon, en silikonhinneform med skall, en kjerneform til en beholder, to kasser til å støpe formhalvdelene i, en gipsform i deler for støpeleire med utskrevne støpekasser å helle dem i, en åpen form, eller et stempel og matrise for plate; verktøyet svarer med hva som skal blandes (Form og stempel) |
| `layerling_bar_between_points` | lager en stang mellom to punkter, en sylinder med en diameter og en lengde den fortsetter forbi hvert punkt (Stang langs en måling) |
| `layerling_make_cable_channel` | fører en rund kanal for en kabel gjennom et legeme fra en inngang til en utgang, og finner veien selv med myke bøyer (Kabelkanal) |
| `layerling_loft_sketches` | forbinder 2 til 12 skisselegemer til en loft, rett fra kontur til kontur eller jevnt gjennom alle (Loft skisser) |
| `layerling_separate_parts` | deler en form opp i de løse delene sine, og et skisselegeme i ett legeme per omriss |
| `layerling_split_objects` | deler massive former eller hull i to med et plan |
| `layerling_list_edges` | lister opp de ekte CAD-kantene på et objekt |
| `layerling_apply_edge_treatment` | faser eller avrunder valgte kanter |
| `layerling_change_edge_treatment` | gir en fas eller avrunding som legemet allerede har, en annen størrelse; de nyere legges på nytt |
| `layerling_add_moulding` | legger en gesims, fotlist eller ramme langs valgte kanter, som et eget legeme |
| `layerling_hollow_object` | huler ut et legeme med jevn veggtykkelse |
| `layerling_cut_out` | skjærer én eller flere massive former ut av en annen slik at de passer sammen: delene blir værende (`partId` eller `partIds`), og kopier utvidet med klaringen trekkes fra det andre legemet; med `keepBoth` (for én del) er delen en skjæreform, og legemet skjæres i to stykker på stedet; `removeLoose` fjerner også løse biter som blir igjen inne i en hul skjæreform |
| `layerling_punch` | stanser omrisset av én massiv form, sett langs x, y eller z, rett gjennom en annen eller `depth` mm dypt; stanseformen blir værende og trenger ikke berøre den; ved gjennomgående stansing fjerner `removeLoose` løse kjerner inne i et hult omriss |
| `layerling_break_bricks` | bryter ned en vegg av løse murstein der et annet legeme dekker den, til en ruin |
| `layerling_offset_object` | bygger klaringen for en presspasning: utvider eller krymper en massiv form, legger den utvidede kopien til som et hull, eller flytter bare sidene |
| `layerling_list_faces` | lister opp flatene til et eksakt legeme |
| `layerling_delete_faces` | sletter flater og lukker åpningen |
| `layerling_array_objects` | mangfoldiggjør på rekke, i et rutenett eller i en sirkel |
| `layerling_bundle_objects` | bunter sammen objekter som Ctrl+B: de flytter seg sammen, beholder fargen og typen sin, og eksporteres hver for seg |
| `layerling_layer_text` | gjør om en tekst til en stabel av lag for flerfarget utskrift (bokstaver, bredere kanter, en plate uten hull) eller bygger en stabel på nytt, med hull til nøkkelring, hjørner per lag og en avrundet eller faset bokstavkant; med en navneliste blir det ett skilt per navn; `flush` senker lagene ned i det nederste slik at alle fargene ender på én plan flate (true, false eller en dybde på 0,2 til 5 mm) |
| `layerling_text_block` | lager en tekstblokk: en tekst blir den første av flere linjer, hver som en egen tekst under linjen over, venstrejustert, midtstilt eller høyrejustert, der hver linje er like stor eller mindre |
| `layerling_layer_icon` | gjør om et SVG-ikon (teksten i filen eller et ekstrudert skisselegeme) til et lagdelt ikonskilt for flerfarget utskrift – ikonet, bredere kanter, en plate uten hull – eller bygger ett på nytt med ny bredde eller nye lag; med et antall fylles platen med kopier; `flush` senker lagene ned i det nederste slik at alle fargene ender på én plan flate (true, false eller en dybde på 0,2 til 5 mm) |
| `layerling_create_qr_code` | lager en QR-kode fra en tekst eller nettadresse, som {{ui:shape.qrCode}} i formbiblioteket – selve koden alene, opphøyd på en plate eller gravert, med feilkorreksjon, bredde, høyde, frisone og som hull ved behov; verktøyet advarer når en modul blir mindre enn 0,8 mm |
| `layerling_create_light_letters` | lager delene til et lysskilt, som {{ui:shape.lightLetters}} i formbiblioteket – fra en tekst i hvilken som helst skrifttype, en SVG-tegning eller omrisset av et legeme, med bokstavhøyde, dybde, deksel, LED-stripe, kabelåpninger, hull til oppheng og en skinne eller plate; sier hvilke bokstaver som er for smale for stripen og fra hvilken høyde den får plass, og lager et skilt på nytt når det får id-en til skiltet; med `form` "channel" lager den i stedet åpne renner for en LED-slange og lister opp stykkene som skal kuttes |
| `layerling_create_tool_insert` | lager en innsats med lommer formet etter verktøy, som {{ui:shape.toolInsert}} i formbiblioteket – fra et foto av verktøyene på et papirark (A4, Letter og andre størrelser, eller med hjørnene av arket oppgitt) eller fra en SVG-tegning, med klaringen rundt verktøyene, lommedybde, bunn og fingergrep, og som en blokk til en boks eller skuff eller som en Gridfinity-boks |
| `layerling_create_sbc_board` | plasserer et SBC-kort i virkelig størrelse, som {{ui:shape.sbcBoard}} i formbiblioteket – 27 kort inkludert Raspberry Pi, Pico, Arduino, ESP32 og BIGTREETECH Pi, med hullene og kontaktene sine, klaringen rundt kantkontaktene, plasseringen og som et hull for å skjære ut et kabinett |
| `layerling_create_fan` | plasserer en vifte i virkelig størrelse, som {{ui:shape.fan}} i formbiblioteket – 16 radialvifter og aksialvifter (for eksempel 5015-radialviften eller 30 x 10-aksialviften); innløpet, utløpet og skruehullene kan rekke utover for å skjære gjennom en vegg |
| `layerling_create_stepper_motor` | plasserer en steppermotor i virkelig størrelse, som {{ui:shape.stepperMotor}} i formbiblioteket – NEMA 17 med en kropp på 20, 34, 40, 48 eller 60 mm; sentreringskragen, skruehullene og kontakten kan rekke utover for å skjære gjennom en vegg |
| `layerling_create_linear_rail` | plasserer en lineærskinne i virkelig størrelse, som {{ui:shape.linearRail}} i formbiblioteket - MGN9 eller MGN12, 50 til 1500 mm lang; som hull skjærer den ut plassen og skruehullene sine |
| `layerling_create_linear_carriage` | plasserer vognen til en slik skinne - MGN9C, MGN9H, MGN12C eller MGN12H; med `rail` sitter den på skinnen og glir langs den |
| `layerling_create_folding_handle` | plasserer et sammenleggbart bærehåndtak, som {{ui:shape.foldingHandle}} i formbiblioteket: skrives ut ferdig på plass med fester og pinner, på en flate eller nedsenket i en egen fordypning |
| `layerling_create_french_cleat` | plasserer en French cleat, som {{ui:shape.frenchCleat}} i formbiblioteket: en list til veggen, en til gjenstanden eller begge, med skrå kant og konisk senkede skruehull |
| `layerling_create_energy_chain` | plasserer en kabelkjede, som {{ui:shape.energyChain}} i formbiblioteket: leddene i en spiral skrevet ut i ett stykke, 10 × 15 eller 15 × 20, med endestykker og luker om ønsket |
| `layerling_create_drawer_cabinet` | plasserer et skuffeskap, som {{ui:shape.drawerCabinet}} i formbiblioteket: flate vegger som settes inn i hverandre, og en skuff som passer, eller alt satt sammen til å se på |
| `layerling_reference_image` | legger til et referansebilde fra en bildefil, slik {{ui:import.referenceImage}} gjør, eller flytter, dreier, kalibrerer (to punkter på bildet og den virkelige avstanden mellom dem), demper eller låser et – et hjelpemiddel som aldri eksporteres eller skrives ut; `trace` gjør den mørke eller lyse delen om til et skisselegeme som står oppå det; med `paint` maler den bildet på legemene |
| `layerling_measure_section` | måler på et snittplan mellom to punkter som fester seg til omrisset – veggtykkelser, spalter, pasninger |
| `layerling_show_overhangs` | slår overhengsskraveringen av eller på, stiller inn vinkelen og oppgir for hvert legeme hvor stort område som ville trengt støtte |
| `layerling_estimate_print` | beregner volum, vekt og filament for utvalget eller hele designet: for et massivt legeme, og som et grovt anslag med vegger og fyll slik som i eksportvinduet |
| `layerling_check_clearance` | kontrollerer før utskrift hvilke deler som overlapper, berører hverandre eller kommer nærmere enn en minste klaring (Kontroller klaring), også de adskilte delene i ett og samme objekt, og hvor mye plass et lukket lokk har på siden |
| `layerling_fit_piece` | skjærer stedet der to deler går inn i hverandre, ut av begge, som to små stykker å skrive ut først (Lag prøvestykke) |
| `layerling_printer_play` | leser av, setter eller nullstiller skriverens spillerom (innstillingen {{ui:workspace.printerPlay}}) og plasserer passprøven som måler det |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | kontrollerer før utskrift hva som ville gått galt: vegger som er for tynne for dysen, svevende deler, liten kontakt mot utskriftsplaten, overheng og åpne nett (Utskriftskontroll) |
| `layerling_check_layers` | deler utskriften inn i lag og lister opp hva som ville gått galt lag for lag: overheng, steder uten støtte, broer, tynne vegger, små øyer, eller en del nede i utskriftsplaten (Utskriftsanalyse) |
| `layerling_final_check` | det siste trinnet før KI-en kaller et design ferdig: kjører de tre kontrollene (klaring, utskrift, lag) på alle synlige objekter, sammenligner målene du ba om, og viser hva som er galt, hva du må bestemme, og hva som ikke ble kontrollert |
| `layerling_split_bolt` | deler en skrue eller gjengestang på langs gjennom aksen og legger begge halvdelene på snittflaten for utskrift, eventuelt med sentreringspinner |
| `layerling_add_reference_points` | setter referansepunkter – på midten, hjørnene eller midten av kanter på objekter, eller på nøyaktige koordinater – som former fester seg til |
| `layerling_list_reference_points` | lister opp referansepunktene med id og plassering |
| `layerling_remove_reference_points` | sletter referansepunkter etter id, eller alle sammen |
| `layerling_add_guide_lines` | legger til stiplede hjelpelinjer parallelt med oversidens kanter (med avstand i mm) eller mellom nøyaktige koordinater |
| `layerling_list_guide_lines` | lister hjelpelinjene med id og endepunkter |
| `layerling_remove_guide_lines` | sletter hjelpelinjer etter id eller alle samtidig |
| `layerling_list_notes` | leser brukerens notater med teksten deres, hvilket legeme hvert notat er festet til, og om det er en forespørsel til KI-en |
| `layerling_wait_for_notes` | venter til du krysser av for {{ui:note.forAi}} på et notat, og sender forespørselen videre med én gang |
| `layerling_add_note` | setter et notat på modellen, festet til et objekt eller fritt på platen |
| `layerling_update_note` | endrer et notat eller svarer på det; et svar avslutter forespørselen |
| `layerling_remove_notes` | sletter notater etter id |
| `layerling_inspect_errors` | viser den siste meldingen og den siste feilen, i tillegg til meldingene og feilene fra økten |
| `layerling_wrap_around_cylinder` | legger et flatt liggende legeme, for eksempel en SVG eller tekst, rundt en sylinder – utover eller innover som en gravering; med `ids` flere legemer sammen rundt én akse |
| `layerling_take_rotation_as_zero` | tar den nåværende stillingen til et dreid nett som null: legemet blir stående der det er, med vinklene satt til 0; en vanlig gruppe grupperes på nytt der den står, og delene beholder målene sine; med `point` og `normal` for en plan flate rettes rammen i stedet inn etter flaten uten å flytte kroppen (også ved 0°) |
| `layerling_texture_surface` | legger en overflatestruktur på et legeme: riller, rifling, bikube eller nupper, for bedre grep eller utseende, og endrer eller fjerner den senere |
| `layerling_simplify_mesh` | reduserer antall trekanter i et importert nett, til en andel i prosent eller til et bestemt antall trekanter |
| `layerling_make_exact` | gjør om et importert nett til et eksakt CAD-legeme: plan, sylindere, kjegler, kuler og toruser blir ekte flater, slik at kanter avrundes rent og STEP tar dem med |
| `layerling_save_custom_shape` | lagrer legemer som en egen form, på serveren eller i nettleseren, for å sette dem inn i andre design |
| `layerling_new_design_from_selection` | oppretter et nytt design med bare de valgte legemene (eller `ids`), med gjeldende visning; valgfritt `remove: true` fjerner de kopierte legemene fra det åpne designet i ett angretrinn etter lagring |
| `layerling_list_custom_shapes` | lister opp egne former på serveren og i nettleseren |
| `layerling_insert_custom_shape` | setter inn en egen form i det åpne designet, eventuelt på et punkt x/z |
| `layerling_delete_custom_shape` | fjerner en egen form; legemer som allerede er satt inn, blir værende |
| `layerling_show_workplane` | skjuler og viser platen med rutenettet sitt, for eksempel for et bilde av undersiden (bare visningen) |
| `layerling_focus_mode` | slår fokusmodus av og på: skjuler tittelraden og bunnteksten for å gi mer plass (bare rammen rundt editoren) |
| `layerling_view_mode` | slår forhåndsvisningen (linjer og paneler borte, arbeidsplanet blir) eller presentasjonen (bare modellen, fullskjerm) av og på; lagrer én omdreining som video eller animert GIF; gir presentasjonen sin egen bakgrunn; viser en tekst ved siden av modellen; trekker delene fra hverandre i en sprengskisse |
| `layerling_detail_level` | leser av eller stiller inn detaljnivået i editoren eller skissen: hvor mange hjelpevisninger som tegnes rundt modellen (bare visningen) |
| `layerling_set_section_view` | skjærer visningen åpen langs et plan for å se innvendig (bare visningen, ingenting blir delt opp) |
| `layerling_measurements` | viser eller skjuler målingene til målebåndet og lister dem opp med lengdene sine, skjuler eller viser målene rundt utvalget som [[Q]], og skriver inn en lengde for én av dem, noe som flytter legemet i enden akkurat som et klikk på tallet |
| `layerling_measure_angle` | måler en vinkel som vinkelmåleren: i hjørnet mellom tre punkter, mellom to plane flater eller for en linje mot aksene, og viser den i visningen |
| `layerling_saved_view` | lagrer den gjeldende visningen under tasten 7, 8, 9 eller 0 og går tilbake til den, som Shift+tast og selve tasten (bare visningen); angir også startvisningen for nye design; med frame zoomer den slik at de angitte objektene, eller alle synlige, fyller visningen, som F |
| `layerling_build_plates` | lister opp, legger til, gir navn til, ordner og fjerner utskriftsplater, flytter objekter til en plate og plasserer dem utover platene, som platelinjen |
| `layerling_clear_history` | sletter alle angretrinn for godt, slik knappen «Slett historikk» i historikkvisningen gjør; krever `confirm: true` |
| `layerling_delete_history_steps` | sletter enkelttilstander i historikken for godt, aldri den nåværende, slik søppelbøtten ved siden av et trinn i listen i historikkvisningen gjør; krever `steps` og `confirm: true` |
| `layerling_list_backups` | lister opp de automatiske sikkerhetskopiene (Tidligere versjoner) av det åpne designet, eller av alle design i denne nettleseren med `all: true` |
| `layerling_open_backup` | åpner en sikkerhetskopi ved hjelp av `id`-en dens som et nytt design, aldri knyttet til den opprinnelige filen |
| `layerling_set_history_view` | ser tilbake på en tidligere tilstand av prosjektet, som historikkvisningen (selve designet forblir urørt; verktøy som gjør endringer, svarer med en feil til visningen er lukket) |
| `layerling_restore_from_history` | henter objekter (også deler inni grupper) tilbake fra en tidligere tilstand inn i designet som kopier, slik «Hent inn i designet» i historikkvisningen gjør – ett trinn som angre tar tilbake |
| `layerling_export_section_svg` | returnerer omrissene på et snittplan som en SVG i 1:1, fra de samme legemene som eksporten |
| `layerling_sketch_from_section` | lager en skisse av omrissene på et snittplan, liggende på snittet: åpnet i editoren for å endres, eller bygget med én gang til et legeme med en oppgitt høyde |
| `layerling_sketch_from_face` | lager en skisse av omrisset til én plan side av et objekt, inkludert hull, liggende på den siden: åpnet i editoren for å endres, eller bygget med én gang til et legeme med en oppgitt høyde |
| `layerling_sketch_from_outline` | lager en skisse av omrisset til hele objekter sett rett ned på det gjeldende arbeidsplanet, liggende på det: åpnet i editoren for å endres, eller bygget med én gang til et legeme med en oppgitt høyde |
| `layerling_export_drawing` | lager verkstedtegningen fra «2D»-eksporten: tre visninger i 1:1 på et ISO-ark med totalmål og en tabell over de runde boringene, som SVG-tekst eller PDF |
| `layerling_export_mesh` | skriver filen fra eksportvinduet som STL, 3MF, OBJ, STEP, SVG (ovenfra, fotavtrykk, synlige kanter eller gjeldende visning som linjer) eller DXF for laserskjæring, fra de samme legemene; til en sti på denne datamaskinen eller som base64; en eksisterende fil erstattes bare med `overwrite` |
| `layerling_save_project` | lagrer hele det redigerbare designet som en .lyl-fil på en sti på datamaskinen der MCP-serveren kjører, uten dialogvindu; en eksisterende fil erstattes bare med `overwrite`, den skrives via en midlertidig fil, og målet for Ctrl+S i editoren forblir som det er |
| `layerling_open_project` | åpner en lagret .lyl-fil fra en sti på datamaskinen der MCP-serveren kjører som et nytt design, akkurat som når du åpner filen selv; det nye designet er ikke knyttet til filen, så endringer skrives tilbake med `layerling_save_project` til den samme stien med `overwrite` |
| `layerling_list_attachments` | lister opp filene som er lagt ved designet (navn, type, størrelse), slik panelet Vedlegg viser dem |
| `layerling_get_attachment` | leser én vedlagt fil, bytene som base64, slik Last ned i panelet gjør |
| `layerling_add_attachment` | legger ved en fil oppgitt som base64, med kontrollene fra panelet; et navn som allerede er vedlagt, overskrives bare med `replace` |
| `layerling_rename_attachment` | gir en vedlagt fil et annet navn; innholdet blir værende |
| `layerling_remove_attachment` | fjerner en vedlagt fil for godt; krever `confirm: true` |
| `layerling_set_workplane` | legger arbeidsplanet på en side av et legeme eller tilbake på grunnplaten, og skjuler eller viser det |
| `layerling_capture_image` | tar et bilde av visningen: forfra, ovenfra, fra siden, skrått fra et hjørne og mer |

Det lar KI-en kontrollere seg selv: den oppretter noe, tar et bilde, ser etter og forbedrer.

## Et eksempel

Du sier: «Bygg meg en rund boks på 60 mm i diameter, 40 mm høy og med 2,5 mm vegg, åpen øverst, pluss et flatt lokk med 'Te' skrevet i en bue.» KI-en oppretter sylindrene, huler ut én, legger den buede teksten på lokket og tar bilder til slutt for å se om det passer.

> **Tips:** Gi KI-en konkrete mål og fortell den hva delen skal brukes til («holder til en 12 mm stang, passer på en Bambu Lab A1»). Da tar den mer fornuftige valg. Og følg med mens den bygger: du kan gripe inn selv når som helst, for det er den samme editoren.
