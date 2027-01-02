---
title: Rakentaminen tekoälyn kanssa (MCP)
summary: Miten tekoälyavustaja, kuten Antigravity, Claude tai Codex, luo ja muokkaa muotoja, ryhmittelee niitä ja ottaa kuvia näkymästä avoinna olevassa editorissasi.
---

layerling-ohjelmassa on mukana MCP-palvelin. MCP on standardi, jonka avulla tekoälyavustaja voi käyttää muiden ohjelmien työkaluja. Sen avulla tekoälyasiakas, kuten Antigravity, Claude tai Codex, näkee avoinna olevan editorivälilehden ja työskentelee siinä: se luo muotoja, muuttaa mittoja, ryhmittelee, leikkaa, pyöristää särmiä, lukee näkymän sisällön ja ottaa kuvia näkymästä. Kuvailet osan, tekoäly rakentaa sen, ja sinä seuraat vierestä ja voit puuttua työhön milloin tahansa.

Tekoälyasiakkaan ja editorin välinen silta toimii **paikallisesti omalla tietokoneellasi**. Muista kuitenkin: kaikki, mitä tekoäly lukee – eli näkymän sisältö ja siitä otetut kuvat – lähetetään tekoälyasiakkaasi palveluntarjoajalle samoin kuin muutkin sinne antamasi syötteet.

> **Tärkeää:** MCP-silta on käytettävissä kehityspalvelimessa, jonka käynnistät itse omalla tietokoneellasi. Osoitteessa layerling.com ja staattisesti jaetuissa asennuksissa se on kytketty pois päältä. Itse ylläpitämässäsi kopiossa, kuten NAS-laitteella toimivassa Docker-versiossa, sen voi kytkeä päälle pääsytunnuksella; katso alta kohta ”Kopio NAS-laitteella tai palvelimella”.

> **Helpoin tapa: pyydä tekoälyäsi.** Anna tekoälyavustajallesi tämän projektin osoite, `https://github.com/henmedia/layerling`, ja kirjoita: ”Haluan rakentaa kanssasi 3D-malleja layerling-ohjelmassa sen MCP-palvelimen kautta. Asenna ja ota kaikki käyttöön tietokoneellani.” Se lataa ja asentaa layerling-ohjelman, yhdistää itsensä MCP-palvelimeen ja kertoo, kun kaikki on valmista. Tämä vaatii tekoälyn, joka pystyy työskentelemään tietokoneellasi, kuten Claude-sovelluksen Code-välilehden, Claude Coden, Codexin, Antigravityn tai Grok Buildin; selaimessa toimiva keskustelu ei voi asentaa mitään. Jos se ei onnistu, noudata alla olevia ohjeita.

## Vaihe vaiheelta aloittelijoille

Sinun ei tarvitse osata ohjelmoida tätä varten.

**Tai tee se itse Windowsissa Claude-sovelluksella viidessä vaiheessa:**

**1. Asenna layerling.** Avaa Käynnistä-valikko, kirjoita `PowerShell` ja avaa Windows PowerShell. Kopioi tämä rivi, liitä se ikkunaan hiiren oikealla painikkeella ja paina Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Se asentaa layerling-ohjelman tarvitsemat osat, lataa sen käyttäjäkansiosi kansioon `layerling` (`C:\Users\<oma nimesi>\layerling`) ja avaa sen selaimessasi. Ensimmäisellä kerralla tämä kestää muutaman minuutin.

![Windows PowerShell, johon rivi on liitetty. Paina Enter, niin asennus alkaa.](still:ai-quickstart-powershell)

**2. Pidä layerling käynnissä.** layerling toimii niin kauan kuin PowerShell-ikkuna pysyy auki, ja tekoäly voi rakentaa vain sen ollessa käynnissä. Seuraavalla kerralla voit sen sijaan kaksoisnapsauttaa työpöydällä olevaa pikakuvaketta ”Start layerling”.

**3. Asenna Claude-sovellus.** Asenna Claude-sovellus Windowsille ja kirjaudu sisään. Seuraavassa vaiheessa käytettävä Code-välilehti kuuluu maksullisiin Claude-tilauksiin.

**4. Avaa layerling-kansio Code-välilehdellä.** Vaihda Claude-sovelluksessa ylhäältä Code-näkymään ja valitse työkansioksi käyttäjäkansiossasi oleva kansio `layerling`. layerling sisältää jo kaiken, mitä Claude tarvitsee työkalujensa löytämiseen. Jos Claude kysyy, saako se käyttää tämän kansion MCP-palvelinta ”layerling”, salli se.

**5. Kerro Claudelle, mitä rakentaa.** Esimerkiksi: ”Käytä layerling-työkaluja ja rakenna minulle pyöreä rasia, halkaisijaltaan 60 mm ja korkeudeltaan 40 mm, 2,5 mm:n seinämällä.” Jos editori ei ole auki, Claude avaa sellaisen selaimessasi, rakentaa rasian siihen vaihe vaiheelta ja ottaa kuvia tarkistaakseen työnsä. Voit seurata mukana ja muuttaa itse mitä tahansa milloin vain.

**Macilla** homma toimii samalla tavalla näillä poikkeuksilla. Avaa vaiheessa 1 Pääte-sovellus (paina Cmd+välilyönti, kirjoita `Terminal` ja paina Enter), liitä tämä rivi ja paina Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Jos Git tai Node.js puuttuu, komento kertoo mitä asentaa (macOS tarjoaa Gitiä ikkunassa, ja Node.js:n asennusohjelma löytyy osoitteesta nodejs.org); aja sen jälkeen sama rivi uudelleen. Vaiheessa 2 työpöydän pikakuvakkeen nimi on myös ”Start layerling”. Asenna vaiheessa 3 Claude-sovellus Macille.

> **Vinkki:** Jos jokin ei toimi, kerro Claudelle, mitä näet. Se pystyy lukemaan virheen ja korjaa sen yleensä itse. Jos editorissa ei tapahdu mitään, tarkista ensin, että layerling on yhä käynnissä (vaihe 2).

## Käyttöönotto

Kokeile ensin tämän luvun alussa olevaa helpointa tapaa: anna tekoälyllesi projektin osoite ja anna sen hoitaa kaikki kuntoon. Alla olevat vaiheet ovat käsin asentamista varten tai siltä varalta, ettei se onnistu.

1. Lataa layerling [GitHubista](https://github.com/henmedia/layerling) ja käynnistä se projektikansiossa komennolla `npm run dev`. Node.js:n on oltava asennettuna. Windowsissa README:n pika-aloitusrivi hoitaa tämän puolestasi.
2. Avaa editorivälilehti, esimerkiksi `http://127.0.0.1:3000/?editor=1`. Voit jättää tämän myös tekoälyn tehtäväksi: kun yhtään editoria ei ole auki, ensimmäinen sitä tarvitseva työkalu avaa selaimeesi editorin ja odottaa, kunnes se on yhdistetty. Tämä toimii omalla tietokoneellasi olevassa layerling-asennuksessa; NAS-laitteella tai palvelimella olevassa kopiossa sinun on avattava editori itse. Aseta MCP-palvelimelle `LAYERLING_MCP_OPEN_EDITOR=0`, jos haluat kytkeä automaattisen avaamisen pois päältä.
3. Yhdistä tekoälyasiakas MCP-palvelimeen. Asiakas käynnistää sen itse komennolla `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Mitään ei tarvitse asentaa: projektissa on valmiina `.mcp.json`, joka rekisteröi palvelimen, sekä taito polussa `.claude/skills/layerling-mcp-skill`. Avaa layerling-kansio Claude Codessa ja pyydä esimerkiksi: ”Käytä layerling-MCP-työkaluja, luettele avoimet editorini ja tutki näkymää.”

### Claude Desktop

Claude Desktop ei lue projektitiedostoja. Lisää palvelin sen omaan määritystiedostoon. Käytä mallina projektin tiedostoa `docs/mcp/claude-desktop-config.example.json` ja korvaa skriptin polku oman tietokoneesi absoluuttisella polulla. Käynnistä sen jälkeen Claude Desktop uudelleen.

### Codex

Kopioi taito kansiosta `docs/skills/layerling-mcp-skill` Codexin taitokansioon, lisää palvelin Codexin määrityksiin tiedoston `docs/mcp/codex-config.example.toml` mukaisesti ja käynnistä Codex uudelleen.

### Antigravity

Google Antigravity (sovellus sekä komentorivillä `agy`) löytää projektikansiosta taidon polusta `.agents/skills/layerling-mcp-skill` itsestään. Lisää palvelin Antigravityn yleiseen määritystiedostoon `~/.gemini/config/mcp_config.json` (sovelluksessa kohdassa Customizations › Installed › MCP Servers) käyttäen mallina tiedostoa `docs/mcp/antigravity-config.example.json`, jossa skriptin polku on korvattu tietokoneesi absoluuttisella polulla; Antigravity ei lue palvelintiedostoa projektikansiosta. Aloita sitten uusi keskustelu, ja jos työkaluja ei näy, käynnistä Antigravity uudelleen. Gemini CLI ei ole enää toiminut henkilökohtaisilla Google-tileillä kesäkuun 2026 jälkeen; Antigravity korvaa sen.

### Grok Build

Grok Build, xAI:n komentoriviohjelma (`grok`), lukee myös projektin `.mcp.json`-tiedoston: käynnistä se layerling-kansiossa, niin palvelin on käytettävissä. Muualta käsin lisää se komennolla `grok mcp add layerling -- node /polku/kansioon/layerling/scripts/layerling-mcp-server.mjs` käyttäen omaa absoluuttista polkuasi. Verkkosivulla, sovelluksessa tai X:ssä toimiva Grok-keskustelu ei pysty tähän, koska se ei voi käynnistää mitään tietokoneellasi. Emme ole vielä kokeilleet Grok Buildia itse.

Yksityiskohtaiset ohjeet kullekin asiakkaalle löytyvät [README-tiedostosta GitHubissa](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Kopio NAS-laitteella tai palvelimella

Itse ylläpitämäsi kopio voi antaa tekoälyasiakkaan ohjata avoinna olevia editorejaan verkon yli. Tämä on oletuksena pois päältä, koska jokainen siltaa ohjaava pääsee lukemaan ja muokkaamaan avoinna olevia suunnitelmia. Aseta palvelimella `LAYERLING_MCP_REMOTE` arvoon `true` ja `LAYERLING_MCP_TOKEN` vähintään 16 merkkiä pitkäksi salaiseksi tunnukseksi (Docker-versiossa compose-tiedoston `environment:`-kohtaan; uudelleenrakennusta ei tarvita). Avaa tämän kopion editorivälilehti ja pidä se auki, ja anna MCP-asiakkaalle osoite sekä sama tunnus: `LAYERLING_URL=http://nas:3000` ja `LAYERLING_MCP_TOKEN=<tunnus>`.

Vain tunnuksen tietävä asiakas voi luetella tai ohjata editoreja. Editorisivut eivät tarvitse tunnusta, mutta ne kelpaavat vain osoitteessa tai nimessä, jota vain oma verkkosi voi käyttää (IP-osoite, pisteetön nimi tai `.local`-, `.lan`-, `.home`-, `.internal`-, `.localdomain`-, `.home.arpa`- tai `.localhost`-päätteinen nimi); varsinainen toimialue käänteisen välityspalvelimen takana lisätään muuttujaan `LAYERLING_MCP_ALLOWED_HOSTS`. Käytä sitä vain verkossa, johon luotat, ja sen ulkopuolella HTTPS-yhteydellä. Yksityiskohdat löytyvät README-tiedostosta.

## Mitä tekoäly osaa

Tekoäly toimii samoilla toiminnoilla kuin sinä ja kulkee samaa reittiä kuin oma työskentelysi editorissa. Uudet layerling-ominaisuudet saavat MCP-toimintonsa saman tien. Työkalut:

| Työkalu | Mitä se tekee |
| --- | --- |
| `layerling_list_editors` | luettelee avoinna olevat editorivälilehdet |
| `layerling_rename_project` | antaa projektille nimen samalla tavalla kuin projektin nimen vieressä oleva kynäkuvake |
| `layerling_open_editor` | avaa uuden editorivälilehden oletusselaimeesi ja odottaa, kunnes se on yhdistetty (vain omalla tietokoneellasi) |
| `layerling_read_scene` | lukee näkymän sisällön, valinnan, yksiköt ja kaikkien kohteiden tarkat mitat |
| `layerling_list_objects` | luettelee kaikki kohteet mittoineen, sijainteineen, kiertoineen ja tunnisteineen |
| `layerling_select_objects` | valitsee kohteita |
| `layerling_hide_others` | piilottaa kaiken muun paitsi valinnan tai annetut kohteet yhdessä kumousaskeleessa |
| `layerling_delete_objects` | poistaa kohteita |
| `layerling_move_object` | siirtää kohteen toiseen paikkaan kohdeluettelossa |
| `layerling_shape_settings` | antaa yhden tai useamman muototyypin asetukset yksiköineen ja rajoineen; tekoäly tarkistaa ne ennen arvojen asettamista |
| `layerling_create_shape` | luo muodon: laatikon, sylinterin, tekstin (myös kaarevan), kierteen, hammaspyörän, luonnoskappaleen ja kaikki muut muodot. Asetuksella `wheelCompanion` rengas saa mukaansa siihen sopivan vanteen tai vanne renkaansa. |
| `layerling_import_file` | tuo tiedoston samalla tavalla kuin tuonti-ikkuna: värillisen OBJ- tai 3MF-tiedoston yksi kappale väriä kohden ja useita kohteita sisältävän 3MF-tiedoston yksi kappale kohdetta kohden; kappale, joka on suljettu vasta kaikkien väriensä kanssa yhdessä, tulee yhtenä maalattuna kappaleena |
| `layerling_add_font` | lisää oman fontin tekstiä varten TrueType-, OpenType- tai WOFF-tiedostosta; fontti säilyy selaimessa, ja suunnitelma säilyttää vain käyttämänsä kirjaimet |
| `layerling_list_fonts` | luettelee sisäänrakennetut ja omat fontit tunnisteineen ja nimineen |
| `layerling_import_mesh` | tuo kolmioverkon suunnitelmaan |
| `layerling_update_object` | muuttaa mittoja, sijaintia, väriä, nimeä, tilaa (kiinteä tai reikä) ja kaikkea muuta, mikä muotoon kuuluu, myös tekstin kirjainreunan; kappaleluettelon kansio |
| `layerling_align_objects` | tasaa kohteita toisiinsa nähden |
| `layerling_scale_objects` | skaalaa kohteita prosenttiarvolla, yhdessä tai kunkin paikallaan, tai pienoismallin mittakaavaan kuten 1:87 |
| `layerling_lay_flat` | asettaa kohteen yhdellä pinnallaan tulostusalustalle |
| `layerling_place_on_face` | asettaa kohteet toisen kohteen pinnalle, myös vinoille pinnoille, kuten näppäin C |
| `layerling_perforate_face` | leikkaa reikäkuvion tasaiseen pintaan tai sylinterin, putken tai porauksen seinämän ympäri; reiät jäävät reikinä kappaleen kanssa ryhmitetyiksi |
| `layerling_thread_insert` | tekee reiän kuumasulatettavalle kierreholkille (M2–M8, 1/4-20 tai oma koko) tasaiseen pintaan tai sylinterin tai putken ulkoseinämään tarkistettuaan ensin, että seinämä reiän vieressä ja syvyys sen takana riittävät; reikä jää reikänä kappaleen kanssa ryhmitetyksi; `spots` tekee useita kerralla riviin, ympyrään, reunaa pitkin, kulmiin tai seinämän ympäri, ja samat myös toiselle puolelle |
| `layerling_magnet_pocket` | leikkaa kolon pyöreälle magneetille (2 × 1 – 12 × 3 mm tai oma koko) ja sen alle kapeamman liimakuopan tasaiseen pintaan tai sylinterin tai putken ulkoseinämään saman tarkistuksen jälkeen, sekä saman kolon vastakkain siihen osaan, joka koskettaa pintaa kyseisessä kohdassa; kumpikin jää reikänä oman osansa kanssa ryhmitetyksi; `spots` tekee useita kerralla kuten kierreholkilla |
| `layerling_drilling_jig` | tekee pinnalle tulostettavan porausmallineen: ohjausreiät asettelemiisi paikkoihin tai pinnan pyöreiden reikien kohdalle, kokoihin M2–M8, tuuma- ja puuruuveille tai omalle terälle, kohdistukseen vasteet, tappi tai kaulus ja haluttaessa tila teräsholkeille; pyöreällä seinämällä satula tai hylsy. Kappale ei muutu |
| `layerling_sweep_sketch` | pyyhkäisee suorakulmaisen tai pyöreän poikkileikkauksen pistepolkua pitkin yhdeksi tarkaksi kappaleeksi; suljetusta polusta syntyy rengas |
| `layerling_push_face` | työntää tasaista pintaa ulos tai leikkaa siihen taskun, tai käsittelee useita saman kappaleen pintoja kerralla (`targetFaces`), reunavaralla ja kulmasäteellä; uusi osa on kappaleen kanssa ryhmitetty luonnoskappale tai valinnalla `separate` oma erillinen kappaleensa |
| `layerling_paint` | maalaa kappaleen osia omilla väreillään moniväritulostusta varten (Maalaus): täyttää pinnan sen teräviin särmiin saakka, maalaa pyöreän täplän, siveltimenvedon polkua pitkin, vaakasuoran vyöhykkeen tietyllä korkeudella tai litteässä näkymässä piirretyn lasson, tai täyttää pienet hajanaiset aukot; pyyhkii ja tyhjentää; tallentuu kappaleen mukana ja kirjoitetaan 3MF-tiedostoon maalattuina pintoina; korvaa yhden värin toisella kaikkialla; tasoittaa värien väliset rajat ja peilaa vedon kappaleen toiselle puolelle |
| `layerling_support_rib` | pystyttää ohuen tukirivan yhden särmänsä varassa vinoon tulostettavan osan alapinnan alle yhden kerroksen korkuisilla silloilla (Tukiripa) |
| `layerling_stencil_bridges` | pitää läpi leikatulla tekstillä varustetun levyn muuten irtoavat osat paikallaan silloilla, jotka ryhmitetään levyn kanssa annetun levyisinä ja korkuisina (Sapluunan sillat) |
| `layerling_mate_faces` | tuo kohteen pinnan toisen kohteen pintaa vasten, pinnat vastakkain tai tasan, asettaa kaksi pyöreää pintaa samalle akselille tai siirtää pisteen (tai enintään kolme pisteparia) kohdepisteisiin |
| `layerling_open_group` | avaa ryhmän, jotta sen osia voidaan muokata yksitellen, myös avoimen ryhmän sisällä olevan ryhmän |
| `layerling_close_group` | sulkee ryhmän jälleen (”Valmis”) tai peruuttaa |
| `layerling_add_to_group` | lisää irrallisia kohteita ryhmään avaamatta sitä |
| `layerling_take_out_of_group` | ottaa yhden osan ulos ryhmästä avaamatta sitä |
| `layerling_group_objects` | ryhmittelee kohteet |
| `layerling_ungroup_objects` | purkaa ryhmät |
| `layerling_boolean_cut` | leikkaa kiinteitä kappaleita rei’illä |
| `layerling_intersect_objects` | säilyttää vain sen, mikä on kohteille yhteistä (Leikkaus) |
| `layerling_hull_objects` | kietoo kohteet yhdeksi kuperaksi kappaleeksi kuin kutistemuovilla (Kupera verho) |
| `layerling_blend_objects` | antaa kohteiden sulautua pehmeästi toisiinsa pyöristetyllä täytteellä (Sulauta yhteen) |
| `layerling_make_adapter` | tekee sovittimen kahden kappaleen väliin: uuden kappaleen yhden päästä toisen päähän, umpinaisen tai läpiviennillä (Sovitin) |
| `layerling_cookie_cutter` | tekee kohteista piparkakkumuotin: seinämä leikkuureunalla ja reunus peilatun ääriviivan ympärillä (Piparkakkumuotti); tai avoimen muotin erillisellä leimasinlevyllä ja kahvalla (`stamp: true`) |
| `layerling_flexi_joints` | leikkaa litteän kappaleen paloiksi paikoillaan tulostettavilla nivelillä, jotka kääntyvät sivuille tai taittuvat ylös ja alas (Flexi-nivelet) |
| `layerling_jigsaw_puzzle` | leikkaa minkä muotoisen litteän kappaleen tahansa palapelin paloiksi maalauksineen ja koholla olevine osineen, haluttaessa mukana kehys ja numerot takapuolella (Palapeli) |
| `layerling_make_lid` | tekee kannen päältä avoimelle kappaleelle: sisään painettavan, päälle asetettavan tai litteän, valitsemallasi sovitteella ja halutessasi magneeteilla (Kansi) |
| `layerling_make_mold` | tekee mallikappaleesta muotin tai leimasimen: kaksiosaisen valumuotin (myös neljässä osassa, sauman kautta valettavan, sydänlangan reiällä), silikonivalukehyksen, silikonisen nahkamuotin tukikuorineen, keernamuotin astialle, kaksi koteloa muotin puolikkaiden valamista varten, osista koostuvan kipsisen valumassamuotin tulostettuine valulaatikoineen, avoimen muotin tai leimasimen ja vastinkappaleen levylle; vastaus kertoo sekoitettavat määrät (Muotti ja leimasin) |
| `layerling_bar_between_points` | tekee tangon kahden pisteen väliin: sylinterin, jolla on halkaisija ja pituus, jonka se jatkuu kummankin pisteen ohi (Tanko mittausta pitkin) |
| `layerling_make_cable_channel` | vetää pyöreän kaapelikanavan kappaleen läpi sisääntulosta ulostuloon ja etsii reitin itse loivin kaartein (Kaapelikanava) |
| `layerling_loft_sketches` | yhdistää 2–12 luonnoskappaletta loft-muodoksi, suoraan ääriviivasta toiseen tai pehmeästi kaikkien läpi (Loft luonnoksista) |
| `layerling_separate_parts` | jakaa muodon irrallisiin osiinsa, luonnoskappaleen yhdeksi kappaleeksi ääriviivaa kohden |
| `layerling_split_objects` | jakaa kiinteät kappaleet tai reiät kahtia tasolla |
| `layerling_list_edges` | luettelee kohteen oikeat CAD-särmät |
| `layerling_apply_edge_treatment` | viistää tai pyöristää valitut särmät |
| `layerling_change_edge_treatment` | antaa kappaleessa jo olevalle viisteelle tai pyöristykselle uuden koon; uudemmat asetetaan uudelleen |
| `layerling_add_moulding` | asettaa räystäslistan, jalkalistan tai kehyksen valittuja särmiä pitkin omaksi kappaleekseen |
| `layerling_hollow_object` | kovertaa kappaleen ontoksi tasapaksuisella seinämällä |
| `layerling_cut_out` | leikkaa yhden tai useamman kiinteän kappaleen pois toisesta niin, että ne sopivat yhteen: osat jäävät paikalleen (`partId` tai `partIds`), ja välyksen verran kasvatetut kopiot vähennetään toisesta kappaleesta; asetuksella `keepBoth` (yhdelle osalle) osa toimii leikkausmuotona ja kappale leikataan paikalleen kahteen osaan; `removeLoose` poistaa myös onton leikkurin sisälle jäävät irralliset palat |
| `layerling_punch` | lävistää yhden kiinteän kappaleen x-, y- tai z-suunnassa nähdyn ääriviivan suoraan toisen kappaleen läpi tai syvyyteen `depth` mm; lävistin jää paikalleen eikä sen tarvitse koskettaa toista kappaletta; läpileikkauksessa `removeLoose` poistaa onton ääriviivan sisälle jäävät irralliset ytimet |
| `layerling_break_bricks` | rikkoo irtotiiliseinän raunioksi kohdasta, jonka toinen kappale peittää |
| `layerling_offset_object` | rakentaa puristussovitteen välyksen: kasvattaa tai kutistaa kiinteää kappaletta, lisää kasvatetun kopion reikänä tai siirtää vain sivuja |
| `layerling_list_faces` | luettelee tarkan kappaleen pinnat |
| `layerling_delete_faces` | poistaa pinnat ja sulkee aukon |
| `layerling_array_objects` | monistaa riveihin, ruudukkoon tai ympyrälle |
| `layerling_bundle_objects` | niputtaa kohteet kuten Ctrl+B: ne liikkuvat yhdessä, säilyttävät värinsä ja tilansa ja menevät vientiin erillisinä |
| `layerling_layer_text` | tekee tekstistä kerrospinon moniväritulostusta varten (kirjaimet, leveämmät reunukset, reiätön pohjalevy) tai rakentaa pinon uudelleen avaimenperän reiällä, kerroskohtaisilla kulmilla ja pyöristetyllä tai viistetyllä kirjainreunalla; nimilistalla syntyy yksi kyltti nimeä kohden; `flush` upottaa kerrokset alimpaan kerrokseen niin, että kaikki värit päättyvät samalle tasaiselle pinnalle (true, false tai syvyys 0,2–5 mm) |
| `layerling_text_block` | tekee tekstilohkon: tekstistä tulee ensimmäinen useammasta rivistä, joista jokainen on oma tekstinsä edellisen alla, tasattuna vasemmalle, keskelle tai oikealle, ja kukin rivi saman kokoisena tai pienempänä |
| `layerling_layer_icon` | tekee SVG-kuvakkeesta (tiedoston tekstistä tai pursotetusta luonnoskappaleesta) kerrostetun kuvakekyltin moniväritulostukseen – kuvakkeen, leveämmät reunukset ja reiättömän pohjalevyn – tai rakentaa sellaisen uudelleen uudella leveydellä tai uusilla kerroksilla; määrän avulla se täyttää tulostusalustan kopioilla; `flush` upottaa kerrokset alimpaan kerrokseen niin, että kaikki värit päättyvät samalle tasaiselle pinnalle (true, false tai syvyys 0,2–5 mm) |
| `layerling_create_qr_code` | luo tekstistä tai verkko-osoitteesta QR-koodin, kuten muotokirjaston muoto {{ui:shape.qrCode}} – pelkän koodin, kohokuviona laatalla tai kaiverrettuna – virheenkorjauksella, leveydellä, korkeudella, suoja-alueella ja pyydettäessä reikänä; varoittaa, jos moduuli jää alle 0,8 mm:n |
| `layerling_create_light_letters` | luo valokyltin osat, kuten muotokirjaston {{ui:shape.lightLetters}} – millä tahansa fontilla kirjoitetusta tekstistä, SVG-piirroksesta tai kappaleen ääriviivasta – ja asettaa kirjainten korkeuden, syvyyden, kannen, LED-nauhan, kaapeliaukot, ripustusreiät sekä kiskon tai levyn; kertoo, mitkä kirjaimet ovat liian kapeita nauhalle ja mistä korkeudesta alkaen se mahtuu, ja luo kyltin uudelleen, kun sille annetaan kyltin tunnus; kun `form` on "channel", se tekee sen sijaan avoimet urat LED-letkulle ja luettelee leikattavat palat |
| `layerling_create_tool_insert` | tekee kaukalon, jossa on työkaluihin sovitetut taskut, kuten muotokirjaston muoto {{ui:shape.toolInsert}} – paperiarkilla olevien työkalujen valokuvasta (A4, Letter ja muut koot tai annetut arkin kulmat) tai SVG-piirroksesta, väljyydellä työkalujen ympärillä, taskujen syvyydellä, pohjalla ja sormikoloilla sekä umpinaisena kappaleena laatikkoon tai vetolaatikkoon tai Gridfinity-rasiana |
| `layerling_create_sbc_board` | asettaa SBC-piirilevyn todellisessa koossaan, kuten muotokirjaston muoto {{ui:shape.sbcBoard}} – 27 piirilevyä, mukaan lukien Raspberry Pi, Pico, Arduino, ESP32 ja BIGTREETECH Pi – reikineen ja liittimineen, reunaliittimien välyksineen, annettuun paikkaan sekä tarvittaessa reikänä kotelon leikkaamista varten |
| `layerling_create_fan` | asettaa tuulettimen todellisessa koossaan, kuten muotokirjaston muoto {{ui:shape.fan}} – 16 radiaalipuhallinta ja aksiaalituuletinta (kuten 5015-radiaalipuhallin tai 30 x 10 -aksiaalituuletin); sen imuaukko, poistoaukko ja ruuvinreiät voivat ulottua ulos leikkaamaan seinämän läpi |
| `layerling_create_stepper_motor` | asettaa askelmoottorin todellisessa koossaan, kuten muotokirjaston muoto {{ui:shape.stepperMotor}} – NEMA 17, jonka runko on 20, 34, 40, 48 tai 60 mm pitkä; sen ohjausolake, ruuvinreiät ja liitin voivat ulottua ulos leikkaamaan seinämän läpi |
| `layerling_create_linear_rail` | asettaa oikean kokoisen lineaarijohteen, kuten {{ui:shape.linearRail}} muotokirjastossa - MGN9 tai MGN12, pituus 50–1500 mm; reikänä se leikkaa paikkansa ja ruuvinreikänsä |
| `layerling_create_linear_carriage` | asettaa tällaisen johteen vaunun - MGN9C, MGN9H, MGN12C tai MGN12H; parametrilla `rail` se istuu kyseisellä johteella ja liukuu sitä pitkin |
| `layerling_create_folding_handle` | asettaa taittuvan kantokahvan, kuten muotokirjaston muoto {{ui:shape.foldingHandle}}: paikalleen tulostuvana korvakkeineen ja tappeineen, pinnalle tai omaan kaukaloonsa upotettuna |
| `layerling_create_french_cleat` | asettaa French cleatin, kuten {{ui:shape.frenchCleat}} muotokirjastossa: listan seinään, listan esineeseen tai molemmat, vinolla reunalla ja kartioupotetuilla ruuvinrei'illä |
| `layerling_create_energy_chain` | asettaa kaapeliketjun, kuten {{ui:shape.energyChain}} muotokirjastossa: lenkit spiraalissa yhtenä kappaleena tulostettuina, 10 × 15 tai 15 × 20, haluttaessa päätekappaleineen ja luukkuineen |
| `layerling_create_drawer_cabinet` | lisää laatikoston, kuten {{ui:shape.drawerCabinet}} muotokirjastossa: toisiinsa liitettävät tasaiset seinät ja sopiva vetolaatikko, tai kaikki koottuna katseltavaksi |
| `layerling_reference_image` | lisää viitekuvan kuvatiedostosta kuten toiminto {{ui:import.referenceImage}}, tai siirtää, kääntää, kalibroi (kaksi kuvan pistettä ja niiden todellinen etäisyys), häivyttää tai lukitsee sen – apukuva, jota ei koskaan viedä tai tulosteta; `trace` muuntaa kuvan tumman tai vaalean osan sen päällä seisovaksi luonnoskappaleeksi; valinnalla `paint` se maalaa kuvan kappaleisiin |
| `layerling_measure_section` | mittaa leikkaustasolla kahden ääriviivaan tarttuvan pisteen välistä etäisyyttä – seinämän paksuuksia, rakoja ja sovitteita |
| `layerling_show_overhangs` | kytkee ylitysten viivoituksen päälle tai pois, asettaa kulman ja kertoo jokaisen kappaleen osalta tukia tarvitsevan pinta-alan |
| `layerling_estimate_print` | arvioi valinnan tai koko suunnitelman tilavuuden, painon ja filamentin kulutuksen: sekä umpinaisena kappaleena että karkeana arviona seinämien ja täytön kanssa kuten vienti-ikkunassa |
| `layerling_check_clearance` | tarkistaa ennen tulostusta, mitkä osat menevät päällekkäin, koskettavat toisiaan tai jäävät vähimmäisrakoa lähemmäs (Tarkista väljyys), mukaan lukien saman kohteen erilliset osat, sekä kuinka paljon tilaa suljetulla kannella on sivulla |
| `layerling_fit_piece` | leikkaa kahdesta osasta kohdan, jossa ne menevät toisiinsa, kahdeksi pieneksi palaksi ensin tulostettavaksi (Tee sovituspala) |
| `layerling_printer_play` | lukee, asettaa tai tyhjentää tulostimesi välyksen (asetusten kohta {{ui:workspace.printerPlay}}) ja asettaa sen mittaavan sovitustestin |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | tarkistaa ennen tulostusta, mikä menisi pieleen: suuttimelle liian ohuet seinämät, ilmassa leijuvat osat, pieni kosketuspinta tulostusalustaan, ylitykset ja avoimet verkot (Tulostustarkistus) |
| `layerling_check_layers` | leikkaa tulosteen kerroksiin ja luettelee kerros kerrokselta, mikä menisi pieleen: ylitykset, ilman tukea jäävät kohdat, sillat, ohuet seinämät, pienet saarekkeet ja osa tulostusalustan sisällä (Tulostusanalyysi) |
| `layerling_final_check` | viimeinen vaihe ennen kuin tekoäly sanoo mallin olevan valmis: ajaa kolme tarkistusta (väljyys, tuloste, kerrokset) jokaiselle näkyvälle kohteelle, vertaa pyydettyjä mittoja ja kertoo, mikä on vialla, mitä jää päätettäväksi ja mitä ei tarkistettu |
| `layerling_split_bolt` | halkaisee ruuvin tai kierretangon pituussuunnassa akselin läpi ja asettaa molemmat puoliskot leikkuupinnoilleen tulostusta varten, halutessasi keskitystapeilla |
| `layerling_add_reference_points` | merkitsee vertailupisteitä – kohteiden keskikohtaan, kulmiin tai särmien keskikohtiin tai tarkkoihin paikkoihin – joihin muodot tarttuvat |
| `layerling_list_reference_points` | luettelee vertailupisteet tunnisteineen ja sijainteineen |
| `layerling_remove_reference_points` | poistaa vertailupisteitä tunnisteen mukaan tai kaikki kerralla |
| `layerling_add_guide_lines` | lisää katkoviivaisia apuviivoja yläpinnan reunojen suuntaisesti (etäisyydellä mm) tai tarkkojen koordinaattien välille |
| `layerling_list_guide_lines` | listaa apuviivat tunnuksineen ja päätepisteineen |
| `layerling_remove_guide_lines` | poistaa apuviivoja tunnuksen mukaan tai kaikki kerralla |
| `layerling_list_notes` | lukee käyttäjän muistiinpanot teksteineen, kappaleineen, johon kukin on kiinnitetty, ja tietoineen siitä, onko se pyyntö tekoälylle |
| `layerling_wait_for_notes` | odottaa, kunnes rastitat muistiinpanossa valinnan {{ui:note.forAi}}, ja välittää pyynnön heti eteenpäin |
| `layerling_add_note` | lisää malliin muistiinpanon joko kappaleeseen kiinnitettynä tai vapaasti tulostusalustalle |
| `layerling_update_note` | muokkaa muistiinpanoa tai vastaa siihen; vastaus sulkee pyynnön |
| `layerling_remove_notes` | poistaa muistiinpanoja tunnisteen mukaan |
| `layerling_inspect_errors` | näyttää viimeisimmän ilmoituksen ja viimeisimmän virheen sekä istunnon ilmoitukset ja virheet |
| `layerling_wrap_around_cylinder` | kiertää vaakatasossa makaavan kappaleen, esimerkiksi SVG-kuvan tai tekstin, sylinterin ympärille ulospäin tai sisäänpäin kaiverruksena; `ids` kiertää useita kappaleita yhdessä saman akselin ympäri |
| `layerling_take_rotation_as_zero` | ottaa käännetyn verkon nykyisen asennon nollaksi: kappale jää paikalleen, ja sen kulmat ovat 0; tavallinen ryhmä ryhmitellään uudelleen paikallaan, ja sen osat säilyttävät mittansa; tasaisen pinnan `point`- ja `normal`-arvoilla kohdistaa kehyksen sen sijaan tuohon pintaan kappaletta liikuttamatta (myös 0°:ssa) |
| `layerling_texture_surface` | lisää kappaleen pintaan pintakuvioinnin: urat, uurteituksen, kennoston tai nypyt parempaa pitoa tai ulkonäköä varten, ja muuttaa tai poistaa sen myöhemmin |
| `layerling_simplify_mesh` | vähentää tuodun verkon kolmiomäärää prosenttiosuuteen tai tiettyyn kolmiomäärään |
| `layerling_make_exact` | muuntaa tuodun verkon tarkaksi CAD-kappaleeksi: tasoista, sylintereistä, kartioista, palloista ja toruksista tulee oikeita pintoja, jotta särmät pyöristyvät siististi ja STEP-vienti säilyttää ne |
| `layerling_save_custom_shape` | tallentaa kappaleita omaksi muodoksi palvelimelle tai selaimeen muihin suunnitelmiin lisättäväksi |
| `layerling_new_design_from_selection` | luo uuden mallin vain valituista kappaleista (tai `ids`) nykyisellä näkymällä; valinnainen `remove: true` poistaa kopioidut kappaleet avoimesta mallista yhdellä kumoamisaskeleella tallennuksen jälkeen |
| `layerling_list_custom_shapes` | luettelee palvelimella ja selaimessa olevat omat muodot |
| `layerling_insert_custom_shape` | lisää oman muodon avoinna olevaan suunnitelmaan, halutessasi tiettyyn x/z-kohtaan |
| `layerling_delete_custom_shape` | poistaa oman muodon; suunnitelmiin lisätyt kappaleet säilyvät |
| `layerling_show_workplane` | piilottaa ja näyttää tulostusalustan ruudukkoineen esimerkiksi alapuolen kuvaa varten (koskee vain näkymää) |
| `layerling_focus_mode` | kytkee keskittymistilan päälle ja pois: piilottaa otsikkorivin ja alatunnisteen lisätilaa varten (koskee vain editorin kehystä) |
| `layerling_view_mode` | kytkee esikatselun (palkit ja paneelit pois, työtaso jää) tai esityksen (vain malli, koko näyttö) päälle ja pois; tallentaa yhden kierroksen videona tai animoituna GIF-kuvana; antaa esitykselle oman taustan; näyttää tekstin mallin vieressä; vetää osat erilleen räjäytyskuvaksi |
| `layerling_detail_level` | lukee tai asettaa editorin tai luonnoksen yksityiskohtaisuuden: kuinka paljon apumerkintöjä mallin ympärille piirretään (koskee vain näkymää) |
| `layerling_set_section_view` | leikkaa näkymän auki tasoa pitkin sisään katsomista varten (koskee vain näkymää, mitään ei leikata poikki) |
| `layerling_measurements` | näyttää tai piilottaa mittanauhan mittaukset ja luettelee ne pituuksineen, piilottaa tai näyttää valinnan ympärillä olevat mitat kuten [[Q]] ja kirjoittaa johonkin niistä pituuden, mikä siirtää sen päässä olevaa kappaletta samalla tavalla kuin luvun napsauttaminen |
| `layerling_measure_angle` | mittaa kulman kuten kulmamitta: kolmen pisteen kärjestä, kahden tasaisen pinnan väliltä tai viivan akseleita vasten, ja näyttää sen näkymässä |
| `layerling_saved_view` | tallentaa nykyisen näkymän numeronäppäimeen 7, 8, 9 tai 0 ja palaa siihen kuten Shift+näppäin ja kyseinen näppäin (koskee vain näkymää); asettaa myös uusien suunnitelmien aloitusnäkymän; frame zoomaa näkymää niin, että annetut objektit tai kaikki näkyvät täyttävät sen, kuten F |
| `layerling_build_plates` | luettelee, lisää, nimeää, järjestää ja poistaa tulostusalustoja, siirtää kohteita tulostusalustalle ja järjestelee niitä alustoille kuten tulostusalustapalkki |
| `layerling_clear_history` | poistaa jokaisen kumousaskeleen lopullisesti kuten Historia-näkymän ”Poista historia” -painike; vaatii arvon `confirm: true` |
| `layerling_delete_history_steps` | poistaa yksittäisiä historian tiloja lopullisesti, ei koskaan nykyistä, kuten Historia-näkymän luettelossa askeleen vieressä oleva roskakori; vaatii parametrin `steps` ja arvon `confirm: true` |
| `layerling_list_backups` | luettelee avoinna olevan suunnitelman automaattiset varmuuskopiot (Aiemmat versiot), tai parametrilla `all: true` tämän selaimen kaikkien suunnitelmien varmuuskopiot |
| `layerling_open_backup` | avaa varmuuskopion sen tunnisteella `id` uutena suunnitelmana, ei koskaan alkuperäiseen tiedostoon sidottuna |
| `layerling_set_history_view` | katsoo taaksepäin projektin aiempaan tilaan kuten Historia-näkymä (varsinainen suunnitelma pysyy koskemattomana; muokkaavat työkalut palauttavat virheen, kunnes näkymä suljetaan) |
| `layerling_restore_from_history` | tuo kohteita (myös ryhmien sisällä olevia osia) aiemmasta tilasta takaisin suunnitelmaan kopioina, kuten Historia-näkymän ”Tuo suunnitelmaan” – yhdessä askeleessa, jonka kumoa peruu |
| `layerling_export_section_svg` | palauttaa leikkaustasolla olevat ääriviivat SVG-muodossa mittakaavassa 1:1 samoista kappaleista kuin vienti |
| `layerling_sketch_from_section` | tekee leikkaustasolla olevista ääriviivoista leikkauksessa makaavan luonnoksen: avattuna editoriin muokkausta varten tai suoraan annetun korkuiseksi kappaleeksi rakennettuna |
| `layerling_sketch_from_face` | tekee kohteen yhden tasaisen sivun ääriviivasta, reikiä myöten, kyseisellä sivulla makaavan luonnoksen: avattuna editoriin muokkausta varten tai suoraan annetun korkuiseksi kappaleeksi rakennettuna |
| `layerling_sketch_from_outline` | tekee suoraan nykyiselle työtasolle katsotusta kokonaisten kohteiden ääriviivasta työtasolla makaavan luonnoksen: avattuna editoriin muokkausta varten tai suoraan annetun korkuiseksi kappaleeksi rakennettuna |
| `layerling_export_drawing` | tekee ”2D”-viennin työpiirustuksen: kolme kuvantoa mittakaavassa 1:1 ISO-arkilla ulkomittoineen ja pyöreiden porausten taulukkoineen, SVG-tekstinä tai PDF:nä |
| `layerling_export_mesh` | kirjoittaa vienti-ikkunan tiedoston muodossa STL, 3MF, OBJ, STEP, SVG (ylänäkymä, pohjajälki, näkyvät särmät tai nykyinen näkymä viivoina) tai DXF laserleikkausta varten samoista kappaleista; polkuun tälle tietokoneelle tai base64-muodossa; olemassa oleva tiedosto korvataan vain parametrilla `overwrite` |
| `layerling_save_project` | tallentaa koko muokattavan suunnitelman .lyl-tiedostona polkuun sillä tietokoneella, jolla MCP-palvelin toimii, ilman valintaikkunaa; olemassa oleva tiedosto korvataan vain parametrilla `overwrite`, kirjoitus tapahtuu väliaikaisen tiedoston kautta, ja editorin Ctrl+S-komennon kohde pysyy ennallaan |
| `layerling_open_project` | avaa tallennetun .lyl-tiedoston polusta sillä tietokoneella, jolla MCP-palvelin toimii, uutena suunnitelmana samalla tavalla kuin avatessasi tiedoston itse; uusi suunnitelma ei ole sidottu tiedostoon, joten muutokset kirjoitetaan takaisin työkalulla `layerling_save_project` samaan polkuun parametrilla `overwrite` |
| `layerling_list_attachments` | luettelee suunnitelmaan liitetyt tiedostot (nimi, tyyppi, koko) kuten Liitteet-paneeli ne näyttää |
| `layerling_get_attachment` | lukee yhden liitetyn tiedoston tavut base64-muodossa samalla tavalla kuin paneelin ”Lataa”-toiminto |
| `layerling_add_attachment` | liittää base64-muodossa annetun tiedoston paneelin tarkistuksilla; jo liitetty nimi ylikirjoitetaan vain parametrilla `replace` |
| `layerling_rename_attachment` | antaa liitetylle tiedostolle toisen nimen; sen sisältö säilyy |
| `layerling_remove_attachment` | poistaa liitetyn tiedoston lopullisesti; vaatii arvon `confirm: true` |
| `layerling_set_workplane` | asettaa työtason kappaleen sivulle tai takaisin perusalustalle sekä piilottaa tai näyttää sen |
| `layerling_capture_image` | ottaa kuvan näkymästä: edestä, ylhäältä, sivulta, vinosti kulmasta ja muista kulmista |

Näin tekoäly voi tarkistaa oman työnsä: se luo jotakin, ottaa kuvan, katsoo ja parantaa.

## Esimerkki

Sanot: ”Rakenna minulle pyöreä rasia, halkaisijaltaan 60 mm, korkeudeltaan 40 mm ja 2,5 mm:n seinämällä, päältä avoin, sekä litteä kansi, jossa lukee kaarella ’Tee’.” Tekoäly luo sylinterit, kovertaa yhden ontoksi, asettaa kaarevan tekstin kannelle ja ottaa lopuksi kuvia nähdäkseen, sopiiko se.

> **Vinkki:** Anna tekoälylle tarkat mitat ja kerro sille, mihin osa on tarkoitettu (”pidike 12 mm:n tangolle, sopii Bambu Lab A1:een”). Silloin se tekee järkevämpiä ratkaisuja. Ja seuraa sen rakentamista: voit puuttua työhön itse milloin tahansa, koska kyseessä on sama editori.
