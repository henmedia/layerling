---
title: Näkymä ja työtaso
summary: Näkymässä liikkuminen, suoraan edestä katsominen ja uusien muotojen asettaminen mille tahansa pinnalle.
---

## Liikkuminen näkymässä

Hiirellä:

| Mitä teet | Mitä tapahtuu |
| --- | --- |
| vedä oikealla painikkeella | kääntää näkymää |
| napsauta oikeaa painiketta | kappaleen päällä avaa valikon, jossa on käytetyimmät komennot: monista, muuta reiäksi tai kiinteäksi, ryhmitä, piilota, lukitse, poista ja paljon muuta; tyhjällä alueella ”Liitä” ja ”Valitse kaikki” |
| vedä keskipainikkeella | siirtää näkymää |
| hiiren rulla | lähentää ja loitontaa |
| pidä [[Ctrl]] / [[Cmd]] pohjassa ja vedä vasemmalla painikkeella | siirtää myös näkymää (MacBookin ohjauslevyllä: pidä [[Cmd]] pohjassa, paina ja vedä); Macilla Control-näppäimen pitäminen pohjassa puolestaan kääntää näkymää, koska Control-napsautus vastaa Macissa oikeaa napsautusta |
| kaksoisnapsauta tyhjää työtasoa tai tulostusalustan vierestä | siirtää näkymää niin, että kyseinen kohta tulee keskelle; sen jälkeen näkymä kääntyy sen ympäri |
| napsauta oikealla painikkeella ja valitse {{ui:contextMenu.centreView}} | siirtää näkymää niin, että osoittimen alla oleva kohta – kappaleessa tai työtasolla – tulee keskelle; sen jälkeen näkymä kääntyy sen ympäri |

Nämä ovat layerlingin omat hiiren painikkeet; asetuksissa kohdassa {{ui:workspace.mouseScheme}} vaihdat ne toimimaan kuten Fusionissa, SolidWorksissa tai viipalointiohjelmassasi (katso alta).

Kuinka nopeasti rulla zoomaa, asetetaan asetuksissa kohdassa {{ui:workspace.controls}} säätimellä {{ui:workspace.zoomSpeed}}: liukusäädin on 1–14, aluksi 5. Se vaikuttaa hiiren rullaan, ohjauslevyyn, kahden sormen eleeseen kosketusnäytöllä ja vetämällä zoomaamiseen; painikkeet sekä näppäimet [[+]] ja [[−]] zoomaavat aina samoin pienin askelin. Hiiren rullan yksi pykälä zoomaa kaikissa selaimissa saman verran, kun taas ohjauslevy zoomaa sen mukaan, kuinka pitkän vedon teet. Sen alapuolella oleva {{ui:workspace.panSpeed}} määrittää, kuinka nopeasti näkymä seuraa hiirtä siirtäessäsi sitä; liukusäädin on 1–9, ja alkuarvossa 5 tarttumasi piste pysyy osoittimen alla.

**Hiiren painikkeet kuten viipalointiohjelmassa.** Jos olet tottunut Bambu Studioon tai OrcaSliceriin, aseta asetuksissa kohdassa {{ui:workspace.controls}} asetuksen {{ui:workspace.mouseScheme}} arvoksi {{ui:workspace.mouseSchemeSlicer}}. Vasemmalla vetäminen tyhjässä tilassa kääntää tällöin näkymää, oikea painike siirtää sitä kuten keskipainike, ja Shift-näppäin yhdessä vasemmalla vetämisen kanssa piirtää valintakehyksen. Kappaleesta vetäminen siirtää edelleen kappaletta, ja lyhyt oikea napsautus avaa yhä valikon. Myös luonnoksessa oikea painike siirtää näkymää.

**Hiiren painikkeet kuten CAD-ohjelmassasi.** layerlingin oma tapa on sama kuin Tinkercadissa ja Onshapessa: oikea painike kääntää näkymää ja keskipainike siirtää sitä. Kun valittuna on {{ui:workspace.mouseSchemeFusion}}, keskipainike siirtää näkymää, kääntää sitä Shiftin kanssa ja zoomaa Ctrlin ja Shiftin kanssa. Kun valittuna on {{ui:workspace.mouseSchemeSolidWorks}}, keskipainike kääntää näkymää, siirtää sitä Ctrlin kanssa ja zoomaa Shiftin kanssa. Vedä ylös päästäksesi lähemmäs ja alas päästäksesi kauemmas. Oikea painike kääntää näkymää molemmissa, rulla zoomaa kuten aina ja vasen painike valitsee ja siirtää. Luonnos on tasossa, joten siellä keskipainike aina siirtää sitä.

**3D-hiiri.** SpaceMouse tai muu 3D-hiiri kääntää, siirtää ja zoomaa 3D-näkymää: työnnä nuppia poispäin lähentääksesi, liu'uta sitä siirtääksesi näkymää, kallista sitä eteen- tai taaksepäin kallistaaksesi näkymää ja kierrä sitä kääntääksesi näkymää ympäri. Näkymä pysyy aina vaakasuorassa, joten nupin kallistaminen vasemmalle tai oikealle ei liikuta sitä. Napsauta asetuksissa kohdassa {{ui:workspace.controls}} painiketta {{ui:workspace.spaceMouseConnect}} ja valitse laite selaimen avaamasta ikkunasta; selain muistaa valinnan, joten tämä tarvitaan vain kerran. Tämä toimii Chromessa ja Edgessä, jotka pääsevät käsiksi tällaisiin laitteisiin; Firefox ja Safari eivät pysty siihen. Jos jokin suunta tuntuu toimivan väärinpäin, rastita se painikkeen alta: siirto sivulle, siirto ylös ja alas, zoomaus, kallistus tai kierto. Selain tunnistaa jotkin 3D-hiiret myös peliohjaimeksi; tällöin layerling ottaa tällaisen hiiren käyttöön automaattisesti heti kun liikutat nuppia, ilman että painiketta {{ui:workspace.spaceMouseConnect}} tarvitsee napsauttaa uudelleenkäynnistyksen jälkeen. Peliohjaimena käyttöön otettu hiiri säilyttää valitut suunnat erillään niistä, jotka on asetettu painikkeen {{ui:workspace.spaceMouseConnect}} jälkeen, koska osa laitteista toimii siinä tilassa toisinpäin; ruutujen alla oleva rivi kertoo, milloin hiirtä luetaan sillä tavoin. Näkymän liikkumisnopeus asetetaan ruutujen alla olevalla liukusäätimellä {{ui:workspace.spaceMouseSpeed}}; {{ui:workspace.zoomSpeed}} ja {{ui:workspace.panSpeed}} koskevat vain tavallista hiirtä.

**3D-hiiri 3DxWaren kautta.** 3DxWarella, 3Dconnexionin ajurilla, 3D-hiiri toimii kaikissa selaimissa, myös Firefoxissa ja Safarissa. Valitse {{ui:workspace.spaceMouse3dx}} kohdassa {{ui:workspace.controls}}; Firefoxissa ja Safarissa se on valittuna alusta asti. Alla oleva rivi kertoo, löytyikö 3DxWare; jos se on käynnissä mutta ei löydy, avaa rivin antama sivu kerran ja hyväksy sen varmenne. Kun 3DxWare on yhdistetty, se liikuttaa näkymää, eikä hiirtä lueta lisäksi muilla tavoilla. Käännetyt suunnat ja {{ui:workspace.spaceMouseSpeed}} toimivat 3DxWaren omien asetusten lisäksi; käännetyt suunnat pidetään tälle tavalle erikseen. Hiiren painikkeet voivat suorittaa layerlingin komentoja: aseta ne 3DxWaren asetuksissa kohdassa Layerling, jossa tarjotaan työkalurivin komennot ja näkymät, kuten näkymä ylhäältä. 3DxWaren omat näkymäpainikkeet kääntävät näkymää kuten näkymäkuutio. Jos liikkeessä on jotain vialla, apua on samassa kohdassa: {{ui:workspace.spaceMouseReport}}. Paina {{ui:workspace.spaceMouseReportRecord}}, liikuta hiirtä 10 sekuntia, sitten {{ui:workspace.spaceMouseReportSave}} ja liitä tiedosto virheraporttiin, kerran nauhoitettuna {{ui:workspace.spaceMouse3dx}} valittuna ja kerran ilman. 3DxWaren Layerling-asetuksissa Object Mode on oikea navigointitila osien työstämiseen: muut tilat lennättävät kameraa näkymän läpi ja voivat olla aivan liian nopeita. Jos 3DxWare liikuttaa näkymää liian nopeasti, ilmoitus kertoo siitä. Kallistus jatkuu huipun yli; kun {{ui:workspace.spaceMouseStopAtTop}} on valittu, se päättyy suoraan ylhäältä ja suoraan alhaalta, kuten hiirellä.

![Asetusten sivu Ohjaus vieritettynä 3D-hiiren kohdalle: ”Raportti ongelmasta” kertoo, mitä tiedostoon tulee, ja sen alla on painike Tallenna.](shot:space-mouse-report)

Tabletilla tai puhelimella kaksi sormea zoomaa (levittämällä ja nipistämällä) ja siirtää näkymää (liikuttamalla sormia yhdessä). Yksi sormi tyhjässä tilassa kääntää näkymää, ja napautus siellä poistaa valinnan; muodon tai kahvan päällä se toimii suunnitelmassa aivan kuten hiiren vasen painike. Jos haluat kääntää näkymää myös muodon päältä aloittavalla sormella, kytke näkymäpalkista päälle asetus {{ui:camera.touchRotate}}. Tämä kytkin näkyy laitteissa, joissa on kosketusnäyttö.

Piirtopöytä kynän kanssa käyttäytyy kuten hiiri: kärki on vasen painike ja kynän kylkipainike oikea painike, jolla käännetään näkymää ja avataan valikko. Piirtopöydän pikapainikkeet voi määrittää sen ajurissa vastaamaan layerling-ohjelman [pikanäppäimiä](chapter:shortcuts).

**Käytä tabletilla kynää, jos suinkin voit.** Sen kärki on paljon sormenpäätä tarkempi eikä peitä kohtaa, johon tähtäät, joten osut luonnoksen pieniin pisteisiin, ohuisiin viivoihin ja kahvoihin sekä mittauspisteisiin ja särmiin tarkasti, ja pidempi työskentely väsyttää vähemmän. layerling antaa jo valmiiksi sormen tarttua pisteisiin, viivoihin, kahvoihin ja särmiin hieman kauempaa kuin hiiren osoitin, mutta kynä on silti tarkempi tapa. Tämä koskee kynää, jonka tabletti tunnistaa kynäksi (kuten S Pen, Apple Pencil ja vastaavat). Tavallinen kumikärkinen osoitinkynä on näytön kannalta kuin sormi eikä ole sitä tarkempi. Sellainen kynä tarttuu valinnan kahvoihin vain niiden kohdalta, kuten hiiri, ei sormen etäisyydeltä. Sormella tai kynällä liukusäädin liikkuu vain silloin, kun tartut sen nuppiin ja vedät sivusuunnassa: muualta palkista alkava pyyhkäisy vierittää paneelia ja jättää arvon ennalleen.

Tabletilla ei ole hiiren oikeaa painiketta: pidä sormea paikallaan muodon tai tyhjän tilan päällä puoli sekuntia, niin avautuu sama valikko kuin oikealla napsautuksella, ja tyhjässä tilassa siinä on **Valitse kaikki**. Saman valikon **Monivalinta** korvaa tabletilla Shift-näppäimen: jokainen kappaleen napautus lisää sen valintaan tai poistaa sen siitä, kunnes napautat tyhjää tilaa tai painat [[Esc]]-näppäintä; sormi tyhjässä tilassa kääntää edelleen näkymää. Valitun muodon ympärillä oleviin kahvoihin voi tarttua sormella myös hieman niiden vierestä.

### Näkymäkuutio

Vasemmassa yläkulmassa oleva kuutio näyttää, mistä suunnasta katsot. Napsautus jollekin sen sivuista hyppää suoraan näkymään ylhäältä, alhaalta, edestä, takaa, vasemmalta tai oikealta. Kuution kulman napsautus näyttää mallin vinosti kyseisestä kulmasta, ja särmän lähellä napsauttaminen näyttää sen kyseiseltä särmältä kahden sivun välistä; kohta syttyy valoon, kun osoitin on sen päällä. Numeronäppäimet [[1]]–[[6]] antavat myös suorat näkymät. Kun pidät niiden kanssa [[Shift]]-näppäintä pohjassa, näkymä zoomaa lisäksi valintaan, aivan kuten [[Shift]]+[[F]].

Kuutiota vetämällä voit kääntää näkymää ympäri, aivan kuten vetämällä hiiren oikealla painikkeella. Kun mitään ei ole valittuna, myös nuolinäppäimet kääntävät näkymää: 15° kerrallaan ja [[Shift]]-näppäimen kanssa 90°, [[Alt]]-näppäimen kanssa 1°. Ne kääntävät mallia osoittamaansa suuntaan – [[→]] kääntää sen etupuolen oikealle ja [[↑]] kallistaa etupuolta ylöspäin. Kun [[Ctrl]] on pohjassa, nuolet siirtävät sen sijaan näkymää näytöllä: kymmenesosan kuvasta painalluksella, ja [[Shift]]-näppäimen kanssa puolet siitä. Malli liikkuu nuolten osoittamaan suuntaan. Jos jotain on valittuna, nuolet siirtävät valittua kohdetta; napsauta ensin tyhjää tilaa kääntääksesi näkymää. Kosketusnäytöllä tämä toimii yhdellä sormella ilman, että asetus {{ui:camera.touchRotate}} täytyy kytkeä päälle.

Seuraava pätee, kun {{ui:workspace.viewCubeLocksSideView}} on käytössä asetusten kohdassa {{ui:workspace.appearance}}; aluksi se on pois päältä. Napsautus kuution sivuun tai jokin näppäimistä [[1]]–[[6]] myös lukitsee näkymän siihen sivuun osien kohdistamista varten: sivu näkyy tasaisena ilman perspektiiviä, eikä näkymä enää käänny; siirtäminen ja zoomaus toimivat yhä. Lukko kuution kulmassa näyttää tämän. [[Esc]], napsautus lukkoon tai saman sivun valitseminen uudelleen palauttaa aiemman näkymän. {{ui:camera.home}}, kuution kulma tai reuna, kuution vetäminen ja nuolinäppäimet poistavat lukituksen myös, mutta eivät palaa takaisin.

### Näkymäpalkki

Vasemmassa reunassa on kapea palkki. Kaikki painikkeet ylhäältä alkaen yhdellä silmäyksellä; taulukon yläpuolella oleva painike tulostaa taulukon yhdelle arkille tietokoneen viereen pidettäväksi tai tallentaa sen PDF-tiedostona:

{{print-table}}

| | Painike | Toiminto | Näppäin |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Koko näkymä näkyviin | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomaa valintaan; jos mitään ei ole valittuna, koko näkymään | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Lähentää yhden askeleen | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Loitontaa yhden askeleen | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Yksi sormi kääntää näkymää, myös muodon päällä (vain kosketusnäytöillä) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Mihin kahvoihin sormi tarttuu: kaikki, siirto, koko, kääntö tai ei mitään (vain kosketusnäytöillä) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Litteä näkymä ilman perspektiiviä, tai takaisin | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Toinen näkymä omassa ikkunassaan |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Vierityspalkit, jotka liu'uttavat näkymää |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Piilottaa alustan ja sen ruudukon, jotta voit katsoa altapäin |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Kuinka paljon mallin ympärille piirretään: muistiinpanot, mitat, ruudukko ja muut | [[V]] pohjassa näyttää kaiken |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Asettaa työtason pinnalle | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Luonnos napsauttamasi pinnan ääriviivasta |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Luonnos valinnan ääriviivasta |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Kääntää näkymän suoraan työtasoa kohti | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Piilottaa pinnalla olevan työtason (vain silloin, kun se ei ole tavallisella paikallaan perusalustalla) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Palauttaa työtason perusalustalle (vain silloin, kun se ei ole siellä tavallisella paikallaan) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Leikkaa näkymän auki sisälle katsomista varten |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mittaa pisteiden ja särmien välejä |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Asettaa asteikolla varustetun suorakulman kulmaan |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mittaa kulman pisteiden tai pintojen välillä, tai viivan kulman akseleita vasten |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Lisää muistiinpanon suunnitelmaan | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Näyttää tai piilottaa muistiinpanot ja vertailupisteet | [[Shift]]+[[N]] |

Osa painikkeista näkyy vain siellä, missä niitä voi käyttää: kaksi sormiohjausta kosketusnäytöllä, toinen näkymä tietokoneella sekä työtason silmä ja nuoli silloin, kun työtaso ei ole tavallisella paikallaan perusalustalla. Kun asetus {{ui:workspace.measureBar}} on päällä, mittanauha, suorakulma ja kulmamitta ovat sen sijaan omassa palkissaan (leikkauskuva siirtyy sinne vain silloin, kun näkymäpalkki on piilotettuna).

Tarkemmin:

- {{ui:camera.home}} tuo koko näkymän takaisin ruutuun. Näppäin on [[Home]]; myös [[F]] tekee saman, kun mitään ei ole valittuna.
- {{ui:camera.focusSelection}} zoomaa valintaan ([[F]] tai [[Shift]]+[[F]]); kun mitään ei ole valittuna, se tuo koko näkymän näkyviin, kuten [[F]].
- {{ui:camera.zoomIn}} ja {{ui:camera.zoomOut}} zoomaavat askel kerrallaan, samoin kuin näppäimet [[+]] ja [[−]].
- {{ui:camera.orthographic}} vaihtaa litteään näkymään, jossa yhdensuuntaiset särmät pysyvät yhdensuuntaisina. Mittauksessa ja särmien kohdistuksessa se on usein perspektiivinäkymää mukavampi. [[O]] vaihtaa näkymien välillä, ja toinen napsautus palauttaa takaisin.
- {{ui:camera.secondView}} avaa suunnitelmasta toisen näkymän omassa ikkunassaan, josta kerrotaan alla. Toinen napsautus sulkee sen.
- {{ui:camera.showScrollbars}} lisää vierityspalkin näkymän alareunaan ja toisen sen oikeaan reunaan. Kumpikin palkki näkyy vain silloin, kun tulostusalusta tai osa ulottuu näkymän ulkopuolelle sen suunnassa. Vedä palkkia liu'uttaaksesi näkymää tasaisesti, napsauta päässä olevaa nuolta siirtyäksesi hieman (pidä painettuna jatkaaksesi) tai napsauta palkin vierestä siirtyäksesi lähes koko näkymän verran. Mikään ei käänny, ja toisin kuin nuolinäppäimet, palkit toimivat myös osan ollessa valittuna – kätevää lähellä pieniä yksityiskohtia. Toinen napsautus piilottaa ne; asetuksissa oleva {{ui:workspace.startWithScrollbars}} päättää, avautuuko suunnitelma niiden kanssa. Tämä selain muistaa myös kytkimen tilan.
- {{ui:camera.hideWorkplane}} (silmä ruudukon päällä) piilottaa tulostusalustan ruudukkoineen, jotta voit katsoa suunnitelman alapuolta altapäin. Vain näkymä muuttuu: uudet muodot laskeutuvat edelleen työtasolle. Toinen napsautus tuo sen takaisin näkyviin. Kun työtaso on pinnalla, painikkeen nimi on {{ui:camera.hideBuildPlate}} ja se piilottaa vain tulostusalustan: pinnalla oleva työtaso pysyy, ja sillä on oma silmänsä, {{ui:camera.hideFaceWorkplane}}. Se on myös komento komentohaussa, joten oma näppäin voi vaihtaa sen päälle ja pois.
- {{ui:camera.placeWorkplane}}, mittanauha ja suorakulma ovat omia työkalujaan, joita käsitellään alla ja luvussa [Mittaus ja muistiinpanot](chapter:measuring-and-notes).

Palkin yläpäässä oleva pieni nuoli piilottaa palkin, jos se on tiellä. Samaa painiketta vetämällä voit siirtää palkin minne tahansa muokkaimessa, myös luonnoksessa; kaksoisnapsautus palauttaa sen paikalleen. Pyöräytetyn luonnoksen 3D-esikatselua voi siirtää samalla tavoin sen otsikosta.

{{ui:workspace.viewBarButtons}} asetuksissa ottaa palkista pois painikkeet, joita et koskaan käytä: rasti jokaiselle painikkeelle, ja {{ui:workspace.ribbonShowAll}} tuo kaikki takaisin. Pikanäppäimet ja komentohaku suorittavat edelleen sen, minkä otit pois.

Jos näkymä ei ole tarpeeksi korkea yksirivistä palkkia varten, palkki asettuu kahteen sarakkeeseen, jottei mikään painike jää alareunan alle. Suuremmat säätimet ({{ui:workspace.toolbarSize}}) vaativat enemmän korkeutta; kun asetus {{ui:workspace.measureBar}} on päällä, palkki on kolme painiketta lyhyempi ja pysyy yhdessä sarakkeessa matalammassakin näkymässä.

Suunnitelma avautuu sellaisena kuin sen jätit: näkymän kulma, zoomaus ja sijainti tallentuvat suunnitelman mukana tähän selaimeen, joten jatkat siitä mihin jäit, myös käytyäsi Aloitussivulla tai suljettuasi sivun. Tallennettu tiedosto (.lyl) kuljettaa näkymän mukanaan, joten se avautuu samassa näkymässä muuallakin. Näkymä ei kuulu Kumoa-historiaan.

Voit myös tallentaa kuhunkin suunnitelmaan neljä omaa näkymää. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] tai [[Shift]]+[[0]] tallentaa näkymän täsmälleen sellaisena kuin se on – kulman, sijainnin, zoomauksen sekä litteän tai perspektiivitilan – kyseiselle näppäimelle, ja pelkkä näppäin ([[7]], [[8]], [[9]] tai [[0]]) tuo sen takaisin. Vasempaan yläkulmaan ilmestyvä viesti vahvistaa tallennuksen; uuden näkymän tallentaminen samalle näppäimelle korvaa aiemman. Kuten edellä mainittu näkymä, tallennetut näkymät säilyvät suunnitelman mukana tässä selaimessa ja kulkevat tallennetussa tiedostossa (.lyl), eivätkä ne kuulu Kumoa-historiaan.

### Yksityiskohtaisuus

Näkymäpalkin painike {{ui:detail.title}} avaa liukusäätimen sille, kuinka paljon mallisi ympärille piirretään tasolta {{ui:detail.level5}} tasolle {{ui:detail.level1}}. Taso {{ui:detail.level4}} jättää pois muistiinpanot ja alustan tekstit, taso {{ui:detail.level3}} lisäksi vertailupisteet, siirron aikaiset ja origon etäisyydet sekä korkeuden alustasta, taso {{ui:detail.level2}} lisäksi valinnan mitat, kohdistuksen apuviivat ja akselinuolet, ja taso {{ui:detail.level1}} vielä ruudukonkin. {{ui:detail.distances}} kattaa siirron aikaiset etäisyydet, etäisyydet origoon ja korkeuden alustasta, kun taas {{ui:detail.dimensions}} kattaa valinnan mittakentät (leveys, syvyys, korkeus) ja kulmat.

![Yksityiskohtaisuuden ikkuna: ylhäällä liukusäädin ja sen alla oma kytkin jokaiselle mallin ympärille piirrettävälle asialle.](shot:detail-level)

Liukusäätimen alla jokaisella näistä on oma kytkimensä; jos muutat yhtä niistä, tason nimeksi tulee {{ui:detail.own}}. Valinnan neliöt ja nuolet eli {{ui:detail.handles}} pysyvät kaikilla tasoilla, kunnes kytket ne tästä pois. Asetuksista pois kytketyt asiat pysyvät poissa kaikilla tasoilla. [[V]]-näppäimen pitäminen pohjassa näyttää kaiken hetkeksi, myös sen minkä [[Q]] ja [[Shift+Q]] ovat piilottaneet. Sillä välin napsauttamasi kenttä jää auki, kun päästät näppäimestä irti. Vain näkymä muuttuu: kohdistus ja mittaus toimivat edelleen, mittanauhan mittaus säilyy aina, eikä suunnitelma tai vienti muutu. Luonnoksella on oma liukusäätimensä muistiinpanoille, muiden osien särmille, mitoille ja ruudukolle, ja tämä selain muistaa molemmat.

### Toinen näkymä omassa ikkunassaan

{{ui:camera.secondView}} avaa ikkunan, joka näyttää saman suunnitelman oman kameransa läpi, jotta voit nähdä sen kahdelta puolelta yhtä aikaa – esimerkiksi edestä samalla kun työskentelet ylhäältä. Jokainen muokkaimessa tekemäsi muutos näkyy siellä heti; suunnitelmaa muokataan vain pääikkunassa, ja myös kahvat pysyvät siellä. Toisessa ikkunassa hiiri ja näkymäkuutio kääntävät sen näkymää kuten pääikkunassakin, ja samoin tekevät näppäimet: [[1]]–[[6]], [[F]], [[Home]], [[O]], [[+]] ja [[−]], nuolinäppäimet kääntämiseen ([[Alt]]: 1°) sekä [[Ctrl]] nuolten kanssa siirtämiseen. Näppäin [[F]] zoomaa siellä siihen, mikä on valittuna muokkaimessa. Myös suunnitelman neljä tallennettua näkymää toimivat siellä: [[7]], [[8]], [[9]] ja [[0]] tuovat ne takaisin, ja [[Shift]] yhdessä näppäimen kanssa tallentaa kyseisen ikkunan näkymän sille – molemmille ikkunoille. Sen omassa näkymäpalkissa ovat {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} ja {{ui:camera.hideWorkplane}}, ja ne vaikuttavat vain kyseiseen ikkunaan. Ikkuna avautuu samaan paikkaan ja saman kokoisena kuin sen jätit, ja sulkeutuu muokkaimen mukana. Puhelimilla ja tableteilla painiketta ei näytetä.

## Sisälle katsominen: leikkauskuva

Työtasopainikkeiden alla oleva leikkaustyökalu {{ui:camera.sectionView}} leikkaa näkymän auki tason mukaisesti, jotta voit tarkistaa seinämät, ontelot ja toisiinsa sopivat osat. Mitään ei leikata oikeasti: suunnitelma, sen tiedostot ja kaikki viennit pysyvät kokonaisina. Kohdissa, joissa taso kulkee kiinteän kappaleen läpi, leikkaus täytetään hieman tummemmalla kappaleen värillä, ja sen sisällä oleva reikä jää tyhjäksi, jotta erotat kiinteän ontosta; täytetty pinta ilmestyy hetki sen jälkeen, kun taso pysähtyy. Kohdassa {{ui:camera.sectionCutFace}} valitset, miltä leikkaus näyttää: alkuasetus {{ui:camera.sectionCutFaceHatch}} viivoittaa sen piirustuksen tapaan, ja toisen sisällä oleva kappale viivoitetaan päinvastaiseen suuntaan, jotta osat erottuvat toisistaan; {{ui:camera.sectionCutFaceFill}} täyttää sen tasaisella värillä; {{ui:camera.sectionCutFaceOpen}} jättää sen avoimeksi, jolloin näet kappaleen kuoren sisään. Valinta koskee kaikkia suunnitelmia.

![Leikkausnäkymän työkaluikkuna sellaisen kappaleen vieressä, joka on leikattu auki X-akselia pitkin: leikkaus näyttää sisällä olevan reiän.](shot:section-view)

- Valitse akseli, jonka poikki taso kulkee: X (leveys), Y (syvyys) tai Z (korkeus), kuten sijaintikentissä. Taso alkaa suunnitelmasi keskeltä.
- {{ui:camera.sectionOrientation}} määrittää, mitä nämä akselit seuraavat. {{ui:camera.sectionOrientationWorld}} käyttää suunnitelman akseleita. {{ui:camera.sectionOrientationWorkplane}} käyttää työtason akseleita: tällöin Z leikkaa sen suuntaisesti, X ja Y kohtisuorassa sitä vasten, ja sijainti lasketaan sen origosta. Kun työtaso on kaltevalla pinnalla, leikkaat kyseisen pinnan suuntaisesti, ja leikkaus liikkuu mukana siirtäessäsi työtasoa. {{ui:camera.sectionOrientationView}} kääntää tason kohti näyttöä: se poistaa edessä olevan osan, ja liukusäädin työntää tasoa syvemmälle suunnitelmaan katsesuuntaasi pitkin, esimerkiksi jotta pääset napsauttamaan sisään kätkettyä osaa. Kun käännät näkymää, leikkaus kääntyy sen mukana; zoomaus ja näkymän siirtäminen jättävät sen paikalleen. Kytke {{ui:camera.sectionFollowView}} pois päältä pitääksesi leikkauksen paikallaan ja katsoaksesi leikkauspintaa sivusta.
- {{ui:camera.sectionMoveWithCamera}}, kohdan {{ui:camera.sectionFollowView}} alla ja aluksi pois päältä, siirtää leikkausta Blenderin tapaan: se pitää etäisyytensä kameran edessä, joten lähennys leikkaa syvemmälle, ja sijainti on tämä etäisyys. Kun leikkaus on päällä, näppäimet `[` / `]` siirtävät sitä 1 mm taaksepäin tai syvemmälle ([[Shift]] / `{` `}`: 10 mm), ja [[Alt]] hiiren rullan kanssa tekee saman, olipa paneeli auki tai kiinni; kun maalaussivellin on käytössä, näppäimet kuuluvat siveltimelle.
- {{ui:camera.sectionCoarse}} liikuttaa tasoa koko suunnitelman poikki, ja {{ui:camera.sectionFine}} liikuttaa sitä hieman nykyisen kohdan molemmin puolin millimetrin kymmenesosia varten. Voit myös kirjoittaa sijainnin.
- Sijainnin vieressä olevat {{ui:camera.sectionTop}} ja {{ui:camera.sectionBottom}} vievät tason aivan valitsemasi kohteen – tai koko suunnitelman, jos mitään ei ole valittuna – ylä- tai alareunan sisäpuolelle, esimerkiksi suoraan reunasta mittaamista varten. X- ja Y-akseleilla sekä näkymän akselien kanssa niiden nimet ovat {{ui:camera.sectionMax}} ja {{ui:camera.sectionMin}}.
- Akselien vieressä oleva painike näyttää leikkauksen toisen puolen, {{ui:camera.sectionReset}} palauttaa tason takaisin keskelle ja {{ui:camera.sectionShowPlane}} piilottaa sinisen leikkaustason.
- Voit napsauttaa ja valita sen, minkä leikkaus paljastaa, sisäseinämät mukaan lukien.
- {{ui:camera.sectionWorkplane}} asettaa työtason leikkauksen kohdalle. Se makaa leikkaustasolla ja osoittaa ulos jäljelle jäävästä kappaleesta, kuten leikkauksen jättämä pinta. Jos vaihdat sen jälkeen luonnokseen, se alkaa täsmälleen siitä, ja himmeä ääriviiva näyttää leikkauksen, jota pitkin voit piirtää ja johon voit kohdistaa. Näin luonnostelet esimerkiksi kannen, joka sopii leikkauksella avaamaasi onteloon. Akselien vieressä oleva painike valitsee, kumpi puoli jää jäljelle ja samalla mihin suuntaan työtaso osoittaa. Palautat työtason perusalustalle tavalliseen tapaan.
- {{ui:camera.sectionSketch}} aloittaa uuden luonnoksen suoraan leikkauksesta niin, että leikkauksen ääriviivat ovat siinä jo valmiina viivoina: reikä tulee oikeana ympyränä ja pyöristetty kulma kaarena. Muokkaa niitä, poista tarpeeton, piirrä lisää ja viimeistele: kappale kasvaa leikkauksesta pois leikattua puolta kohti, joten toiseen osaan sopiva osa, kuten kansi, sisäosa tai tiiviste, lähtee kyseisen osan omasta ääriviivasta. Akselien vieressä oleva painike valitsee tuon puolen. Kuten SVG:ssä, vain näkyvät kappaleet otetaan mukaan, ja reiät on jo vähennetty.
- {{ui:camera.sketchFromFace}}, eli painikkeen {{ui:camera.placeWorkplane}} vieressä oleva painike, tekee saman yhdellä napsautuksella ilman leikkauskuvaa: napsauta sitä ja napsauta sitten osan tasaista pintaa. Kyseiselle pinnalle alkaa uusi luonnos sen ääriviivoineen ja reikineen, ja reiät tulevat oikeina ympyröinä; vain napsauttamasi osa otetaan huomioon. Viimeistele luonnos, niin kappale kasvaa ulos pinnasta – näin toisen osan pultinreikiin osuva levy tai kansi lähtee suoraan niistä rei'istä. [[Esc]] tai toinen napsautus painikkeeseen peruu toiminnon. Pinta tarkoittaa aluetta, joka jatkuu yhtenäisenä yli särmien: muu samassa tasossa oleva – kuten toinen pinta, joka koskettaa sitä vain kulmasta, tai leikkaus, jonka taso tekisi syvemmälle osaan – jää ulkopuolelle.
- Sen vieressä oleva {{ui:camera.sketchFromOutline}} ottaa yhden pinnan sijaan kokonaiset kohteet: valitse yksi tai useampi kohde ja napsauta sitä. Niiden suoraan työtasoa kohti nähty ääriviiva muuttuu työtasolla olevaksi uudeksi luonnokseksi läpimenevine reikineen. Kun työtaso on alustalla, tämä on ääriviiva ylhäältä katsottuna; aseta työtaso ensin sivupinnalle saadaksesi näkymän kyseiseltä sivulta. Piilotetut kohteet jäävät pois, ja valittu reikä leikkaa muita kuten viennissä.
- {{ui:camera.sectionMeasure}} mittaa suoraan leikkauspinnasta: ääriviiva näkyy sinisenä, ja kaksi napsautusta siinä antavat etäisyyden sekä sen osuudet tason kahden akselin suunnassa. Molemmat pisteet tarttuvat ääriviivaan, kulmat ensin. Kun toinen napsautus osuu mihin tahansa vastakkaiselle seinämälle, se tarttuu kohtisuoraan ensimmäistä pistettä vasten – näin luet seinämän paksuuden, raot ja välyksen tähtäämättä tarkasti. Kolmas napsautus aloittaa seuraavan mittauksen, ja [[Esc]] lopettaa mittaamisen. Se tyhjentää myös pisteet, jotta ne eivät palaa ensi kerralla; luvun vieressä oleva roskakoripainike tyhjentää ne lopettamatta mittaamista. Tason siirtäminen tyhjentää mittauksen. Pyöreällä ääriviivalla, kuten sylinterin tai reiän läpileikkauksella, pieni risti merkitsee keskipisteen, ja myös keskipisteeseen voi tarttua. Napsauta pistettä ympyrältä ja vie osoitin lähelle vastakkaista pistettä: toinen napsautus osuu täsmälleen keskipisteen kautta vastakkaiselle puolelle, ja luku näyttää halkaisijan merkillä Ø. Keskipisteestä ympyrän kehän pisteeseen saat säteen R. Kun ensimmäinen piste ympyrältä on napsautettu, katkorengas merkitsee vastakkaisen pisteen ja nappaa osoittimen hieman kauempaakin.
- {{ui:camera.sectionExportSvg}} tallentaa leikkaustason ääriviivat SVG-tiedostona 1:1-mittakaavassa laserleikkuria, piirturia, mallinetta tai tiivistettä varten. X-leikkaus nähdään oikealta, Y-leikkaus edestä ja Z-leikkaus ylhäältä. Kuten viennissä, vain näkyvät kappaleet tulevat mukaan, reiät on jo vähennetty ja samanväriset kappaleet yhdistetään yhdeksi ääriviivaksi. Kukin väri pysyy omana polkunaan ilman täyttöä, joten laserleikkurin ohjelma pitää ne erillään omina tasoinaan.

Työkaluikkuna riippuu painikkeessaan. Jos se peittää jotain, vedä se otsikkopalkista minne tahansa työtasolle; se avautuu siellä seuraavallakin kerralla. Kaksoisnapsauta otsikkopalkkia tai pudota se painikkeen kohdalle palauttaaksesi sen paikalleen.

X ja [[Esc]] sulkevat työkaluikkunan; jos mittaus on käynnissä, [[Esc]] lopettaa ensin sen. Leikkaus pysyy, kunnes kytket sen pois kytkimellä {{ui:camera.sectionActive}}, napsautat sen painiketta palkissa ikkunan ollessa auki tai palaat suunnitelmien yleisnäkymään. Kun leikkaus on päällä, sen painike pysyy korostettuna. Kaikki, mitä asetat pois leikatulle puolelle, näkyy vasta kun kytket leikkauksen pois. Tabletilla ei ole [[Esc]]-näppäintä, joten siellä työkaluikkunassa on kaksi lisäpainiketta: {{ui:camera.sectionBack}} lopettaa mittauksen, jos sellainen on käynnissä, ja muussa tapauksessa sulkee työkaluikkunan, ja {{ui:camera.sectionConfirm}} sulkee työkaluikkunan yhdellä kertaa. Tietokoneella niitä ei näytetä.

## Työtaso

Uudet muodot kohdistuvat työtasoon. Aluksi se on ruudukkoinen perusalusta. Voit kuitenkin asettaa sen mille tahansa pinnalle lisätäksesi jotain sivulle tai kaltevalle pinnalle.

1. Paina [[W]]-näppäintä tai napsauta {{ui:camera.placeWorkplane}}.
2. Vie hiiri jonkin kappaleen pinnan päälle. Se syttyy valoon.
3. Napsautus asettaa työtason siihen. Kaikki, mitä nyt lisäät, asettuu kyseiselle pinnalle.

![Työtaso kiilan vinolla pinnalla: sen ruudukko seuraa kaltevuutta, ja uusi sylinteri seisoo kohtisuorassa siihen nähden.](shot:workplane-on-slope)

Jos napsautat sen sijaan tyhjää alustaa, työtaso on taas normaali: koko alusta ruudukkoineen, origo keskellä. Pidä [[Alt]] painettuna napsauttaessasi, niin työtaso asettuu litteästi napsauttamaasi kohtaan kohdistusruudukossa. Uudet muodot ja viimeistelty luonnos – myös pyöräytetty – ilmestyvät silloin siihen eivätkä alustan keskelle. Kun työtaso makaa näin litteänä alustan päällä, alustasta näkyy vain sen ääriviiva: kaksi samassa tasossa olevaa ruudukkoa muodostaisi välkkyvän kuvion.

Pinnalla työtason origo kohdistuu muuten ruudukkoon. Napsauta läheltä pinnan kulmaa, niin se asettuu täsmälleen kyseiseen kulmaan. Lähellä reunaa se asettuu reunalle, ja ruudukko suuntautuu reunan mukaan; näin voit valita ruudukon kulman tarkoituksella. Ilman kulmaa tai reunaa vaakasuoran pinnan ruudukko kulkee kappaleen suuntaisesti, joten käännetyssä laatikossa se on kääntynyt sen mukana.

Asettamisen aikana napsautus alustan viereen tai [[Esc]] palauttaa työtason perusalustalle. Vielä nopeampi on {{ui:camera.resetWorkplane}}: alaspäin osoittava nuolipainike on näkymäpalkissa silmän alla silloin, kun työtaso ei ole tavallisella paikallaan. [[Shift]]+[[W]] asettaa sen suoraan valitun kappaleen yläpinnalle. [[Alt]]+[[W]] palauttaa sen perusalustalle milloin tahansa, olipa jotain valittuna tai ei. Jos pidät [[Shift]]-näppäintä pohjassa napsauttaessasi, taso osoittaa vastakkaiseen suuntaan.

Kun työtaso on pinnalla, painikkeen {{ui:camera.placeWorkplane}} viereen ilmestyy silmä. Se piilottaa työtason pudottamatta sitä, jotta näet suunnitelman selvästi: uudet muodot laskeutuvat edelleen kyseiselle pinnalle, ja pyörittäminen kääntyy yhä sen ympäri. Silmän napsautus tuo sen taas näkyviin, samoin uuden työtason asettaminen. Laatikon kokokahvat seuraavat myös sen sivulla olevaa työtasoa: kulma- ja reunakahvat ovat kyseisellä pinnalla, ja kukin niistä muuttaa laatikon omaa leveyttä, pituutta tai korkeutta, joka kulkee sen suuntaisesti. Pinnan keskellä oleva kahva muuttaa kokoa pintaa vastaan kohtisuorassa suunnassa. Useat valitut kappaleet seuraavat myös seinälle, alapinnalle, kaltevalle pinnalle tai pinnalle käännettyä työtasoa: ne kasvavat sen akseleiden suuntaisesti kahvaa vedettäessä ja pysyvät pinnallaan, myös numeroin syötetyillä mitoilla.

Katsoaksesi suoraan työtasoon paina [[P]]-näppäintä tai napsauta näkymäpalkissa painiketta {{ui:camera.lookOntoWorkplane}}, joka on painikkeen {{ui:camera.placeWorkplane}} vieressä. Näkymä kääntyy, kunnes näet työtason suoraan edestä, siitä suunnasta, jota kohti uudet muodot kasvavat, ja sen origo on keskellä. Perusalustalla tämä on näkymä ylhäältä.

## Tulostusalustat

Kun suunnitelmassa on enemmän kuin yhdelle alustalle mahtuu tulostumaan – esimerkiksi laatikko kansineen ja sisäosineen – siinä voi olla useita tulostusalustoja. Napsauta painiketta {{ui:editor.tool.buildPlates}} ryhmässä {{ui:editor.group.arrange}}, tai valitse {{ui:plates.moveTo}} kappaleen päällä oikealla painikkeella avautuvasta valikosta. Näkymän alareunaan ilmestyy palkki, jossa on yksi painike kullekin tulostusalustalle; siinä oleva numero kertoo, kuinka monta kappaletta alustalla on.

![Kaksi tulostusalustaa vierekkäin, kummallakin yksi kappale.](shot:build-plates)

- Jokainen alusta on yhtä suuri kuin työtaso, ja alustat sijaitsevat rinnakkain ensimmäisen oikealla puolella 20 mm:n välein. Kappale kuuluu alustalle, jonka päällä sen pohjan keskikohta on, joten vetämällä sen rajan yli se siirtyy toiselle alustalle. Suunnitelmassa voi olla enintään 12 alustaa.
- Alustan napsautus palkissa kääntää näkymän siihen, ja uudet muodot, tuodut tiedostot ja liitetyt osat laskeutuvat tällöin sille. {{ui:plates.showAll}} näyttää ne kaikki. Kaksoisnapsautus alustaan tai {{ui:plates.rename}} antaa sille nimen, kuten ”Kansi”, joka kirjoitetaan alustaan. Toisen alustan kaksoisnapsautus 3D-näkymässä tai {{ui:contextMenu.centreView}} tekee siitä aktiivisen alustan.
- Painikkeen {{ui:plates.remove}} jäljessä oleva painike {{ui:plates.selectBodies}} valitsee kaikki näkyvät kappaleet aktiiviselta alustalta. Näin koko alustan voi viedä toiseen suunnitelmaan: valitse se, kopioi painamalla [[Ctrl]]+[[C]] tai leikkaa painamalla [[Ctrl]]+[[X]], avaa toinen suunnitelma, napsauta alustaa, jolle osat halutaan, ja paina [[Ctrl]]+[[V]]. Osat laskeutuvat sille samassa järjestyksessä kuin ne olivat. [[Delete]] puolestaan tyhjentää alustan.
- Uusi luonnos alustalla alkaa myös aktiivisella alustalla: luonnosalue näyttää kyseisen alustan kappaleineen, ja valmis kappale jää siihen.
- {{ui:plates.moveLeft}} ja {{ui:plates.moveRight}} muuttavat järjestystä, ja kappaleet siirtyvät alustansa mukana. {{ui:plates.remove}} poistaa aktiivisen alustan; sen kappaleet siirtyvät ensimmäiselle alustalle samaan kohtaan. Seuraavasta alustasta – tai edellisestä, jos poistettu oli viimeinen – tulee aktiivinen ja näkymä kääntyy siihen.
- {{ui:plates.arrange}} asettelee valitut kappaleet – tai kaikki kappaleet – rivi riviltä alustoille suurimmasta alkaen 5 mm:n välein ja lisää alustoja tarpeen mukaan. Alustaa suurempi kappale jää paikalleen.
  Valinta alkaa alustalta, jolla se on, tai aktiiviselta alustalta, jos se on usealla, ja jatkuu seuraaville alustoille, ei koskaan takaisin aiemmille; mille ei löydy tilaa, jää paikalleen.
- Sen vieressä oleva lista {{ui:plates.perRow}} määrittää, kuinka monta alustaa on yhdessä rivissä: kahdeksan alustaa voi olla kahdessa neljän alustan rivissä. Seuraava rivi tulee etupuolelle, ja kappaleet liikkuvat alustojensa mukana; Kumoa palauttaa rivit ja kappaleet yhdessä.
- {{ui:plates.export}} tallentaa aktiivisen alustan 3MF-tiedostona yhdellä napsautuksella alustan nimellä valinnasta riippumatta. [[Shift]] ja napsautus avaa vienti-ikkunan kyseinen alusta valittuna toista tiedostomuotoa varten.
- Kun tulostin on valittuna, jokainen kappale tarkistetaan omaa alustaansa vasten, ja tulostuskorkeus lasketaan kyseisen alustan alimmasta kappaleesta. Alusta, jolla on mahtumaton kappale, näyttää numeronsa punaisena.
- Ominaisuuksissa X ja Y lasketaan kappaleen oman alustan keskeltä.

Vienti-ikkuna tarjoaa tällöin valinnan {{ui:export.plates}}: kaikki alustat samassa tiedostossa rinnakkain kuten suunnitelmassa; yksi tiedosto alustaa kohden (STL, 3MF ja OBJ), ladattuna ZIP-pakettina ja toiminnolla {{ui:export.saveToShared}} erillisinä tiedostoina kansioon; tai yksi alusta ensimmäisen alustan paikalle asetettuna. Viipalointiohjelma avaa kunkin tiedoston yhtenä alustana, joten jos haluat tulostaa alustat peräkkäin, valitse tiedostot alustoittain. OrcaSlicerissa ”Arrange” sijoittaa kaikkien alustojen 3MF-tiedostossa kappaleet, jotka eivät mahdu yhdessä samalle alustalle, kunkin omalle alustalleen. Kappaleiden siirtämisen alustalta toiselle, niiden asettelun, alustojen järjestämisen ja alustan poistamisen voi kumota; tyhjän alustan lisääminen ja alustan nimeäminen tallentuvat suunnitelman mukana ilman kumoamisaskelta.

## Ruudukko ja kohdistus

Ruudukko näyttää alustan koon. Oikeassa alakulmassa on **kohdistusaskel**: siirtäminen ja koon muuttaminen napsahtavat tämän kokoisina askelina, esimerkiksi 1 mm. Pienennä sitä tarkkaa työtä varten ja suurenna karkeampaa järjestelyä varten. Valintanauhan työkalu {{ui:editor.tool.snapToGrid}} siirtää valitut muodot jälkikäteen lähimpään ruudukon risteykseen. Siirtämisen aikana muodot tarttuvat myös muihin muotoihin, katso [Valitseminen ja järjestäminen](chapter:select-and-arrange). Ilman hiirtä: [[Alt]]+[[1]] – [[Alt]]+[[0]] valitsevat kyseisen kohdan valikosta ([[Alt]]+[[1]] poistaa kohdistuksen käytöstä), ja [[,]] sekä [[.]] tekevät askeleesta yhtä kokoa hienomman tai karkeamman. Tämä toimii myös luonnoksessa.
Lyhyt napsautus hiiren keskipainikkeella hiirtä liikuttamatta avaa kohdistusaskelvalikon suoraan osoittimen kohdalle, myös luonnoksessa; keskipainikkeen pohjassa pitäminen ja vetäminen siirtää edelleen näkymää. 3D-muokkaimessa sen otsikkorivillä on myös mm / in -kytkin, joten vaihdat millimetrien ja tuumien välillä valikkoa sulkematta.

> **Vinkki:** Lopeta näkymän pyörittäminen, kun sovitat osia täsmälleen yhteen. Siirry numeronäppäimillä suoraan ylä- tai etunäkymään ja paina [[O]]-näppäintä litteää näkymää varten. Näet heti, ovatko kaksi reunaa todella tasan.

### Asetusikkuna

Otsikkorivin hammasratas ({{ui:editor.workspaceSettings}}) avaa asetukset. Vasemmalla on yhdeksän aluetta: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} ja {{ui:backups.settingsTitle}}. Muutos tulee voimaan heti. Alareunan {{ui:workspace.makeDefault}} tallentaa nykyiset asetukset oletukseksi, jolloin uusi suunnitelma alkaa niillä. Avaamasi tiedosto tuo mukanaan omat asetuksensa; sen vieressä oleva {{ui:workspace.useMyDefault}} ottaa tallentamasi värit, ruudukon, tarkkuuden, kohdistusruudukon ja muut asetukset käyttöön avoimessa suunnitelmassa säilyttäen sen yksiköt ja mittakaavan (tarkkuus ja kohdistusruudukko tulevat mukaan, kun yksiköt ovat samat). Jos oletuksessasi on tulostin, se tulee alustakokoineen mukaan; ilman tulostinta suunnitelma säilyttää oman alustansa ja tulostimensa. Oikean yläkulman {{ui:workspace.close}} sulkee ikkunan. Tässä osassa käydään asetukset läpi yksi kerrallaan. Aloitussivulla ylhäällä oleva {{ui:dashboard.settings}} avaa saman ikkunan ilman suunnitelmaa: siellä jokainen muutos menee suoraan uusien suunnitelmien oletukseesi, ja painikkeet, jotka siirtävät asetuksia suunnitelman ja oletuksen välillä, puuttuvat. Tämän selaimen alueet, kuten {{ui:backups.settingsTitle}}, ovat sielläkin; vain avointa suunnitelmaa tarvitsevat puuttuvat: aiempien versioiden luettelo, valintanauhan painikkeiden ja suosikkien luettelot, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} ja 3D-hiiren tallennus.

Sen yläpuolella olevat {{ui:profiles.title}} säilyttävät useita asetusryhmiä, esimerkiksi yhden kullekin tulostimelle. {{ui:profiles.save}} tallentaa ikkunan asetukset nimellä, enintään kaksitoista tähän selaimeen; {{ui:profiles.apply}} ottaa ne käyttöön avoimessa suunnitelmassa kuten toiminto {{ui:workspace.useMyDefault}}, tulostimen alustoineen ja kohdistusaskelineen mukaan lukien. Asetustiedosto kuljettaa ne mukanaan.

Sen vieressä oleva {{ui:workspace.exportSettings}} tallentaa ikkunan asetukset tiedostoon (layerling-settings-<pvm>.json): värit, ruudukon, varjot, kameran ja muotojen oletukset sekä teeman, valintanauhan koon, näkymäkuution kulman, muotojen värit ja kunkin tulostimen välyksen. Toisella tietokoneella tai selaimen tietojen kadottua {{ui:workspace.importSettings}} lukee tiedoston jälleen: siitä tulee oletuksesi uusille suunnitelmille, ja se otetaan käyttöön avoimessa suunnitelmassa kuten toiminnolla {{ui:workspace.useMyDefault}}. Myös omat pikanäppäimesi kulkevat mukana.

Alueiden yläpuolella oleva {{ui:workspace.search}} löytää asetuksen ilman, että tiedät sen aluetta. Kirjoita **zoom**, ja siihen liittyvät asetukset ilmestyvät oikealle kaikilta alueilta allekkain, ja niitä voi muuttaa siellä heti. Haku etsii nimikkeistä, vihjeistä ja valikoiden vaihtoehdoista, ja yleiset muutkin sanat löytävät asetuksen (hiiren rulla, tumma tila). Alueen vieressä oleva numero kertoo, kuinka monta asetusta sieltä löytyi; alueen napsautus avaa sen kokonaan osumat merkittyinä. [[Esc]] tai rasti tyhjentää haun.

### Ulkoasu: teema ja näkymäkuutio

{{ui:workspace.theme}} asettaa koko ohjelman värityksen: {{ui:workspace.themeSystem}} noudattaa tietokoneesi asetusta, ja muut vaihtoehdot ovat {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} ja {{ui:workspace.themeGraphite}}. Voit vaihtaa sen myös muokkaimen oikeassa yläkulmassa.

![Editori Hopea-värimaailmassa: neutraalit harmaat pinnat ja vaalea työalue.](shot:editor-silver)

{{ui:workspace.shapeColors}} näyttää muotokirjaston kuvissa värin, jolla uusi muoto alkaa (sen oman tyypin värin tai sen, jonka tallensit painikkeella {{ui:inspector.saveDefaults}}). Kytke se pois päältä, jos haluat mieluummin harmaat kuvat; selaimesi muistaa valinnan.

{{ui:workspace.viewCubePosition}} siirtää näkymäkuution toiseen työtason kulmaan: {{ui:workspace.viewCubePositionTopLeft}} (kuten aina ennenkin), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} tai {{ui:workspace.viewCubePositionBottomRight}}. Kaikissa muissa kulmissa paitsi ylhäällä vasemmalla näkymäpalkki siirtyy ylös kuution jättämälle paikalle. Alhaalla oikealla kuutio seisoo aivan säätimen {{ui:inspector.snapGrid}} yläpuolella. Kun muodon ominaisuudet ovat auki oikealla, oikealla puolella oleva kuutio väistyy niiden vasemmalle puolelle. Kulma tallentuu tähän selaimeen ja koskee jokaista suunnitelmaa. Kapeassa ikkunassa, kuten puhelimessa, asetus on piilotettu ja kuutio pysyy ylhäällä vasemmalla.

{{ui:workspace.viewCentredOnOpenArea}} (päällä alusta asti) keskittää 3D-näkymän siihen osaan, jonka oikean reunan ominaisuuspaneeli jättää vapaaksi. Koko leveydelle keskitettynä malli on keskikohdan vasemmalla puolella ja sen viivat suuntaavat paneelin takana olevaan pisteeseen, joten horisontti voi näyttää vinolta, vaikka näkymää ei ole kallistettu. Paneelin tila pidetään vapaana myös silloin, kun mitään ei ole valittu, joten näkymä ei liiku valitessa; se liukuu vain, kun paneeli pienennetään, irrotetaan tai telakoidaan uudelleen. Valinta koskee kaikkia tämän selaimen malleja.

### Valintanauha: koko ja painikkeet

{{ui:workspace.toolbarSize}} muuttaa ylhäällä olevan valintanauhan painikkeet, sen muotovalikon, vasemmalla olevan näkymäpalkin ja oikealla olevan ominaisuuspaneelin pienemmiksi tai suuremmiksi: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (kuten aina ennenkin) tai {{ui:workspace.toolbarSizeLarge}}. Pieni jättää kannettavalla tietokoneella enemmän tilaa työtasolle; suureen on helpompi osua isolla näytöllä tai sormella. Suurilla painikkeilla useammat valintanauhan ryhmät supistuvat kukin yhdeksi painikkeeksi, kun ikkuna on niille liian kapea; vasta kun sekään ei riitä tai kun {{ui:editor.ribbonPin}} on käytössä, ne siirtyvät toiselle riville. Koko löytyy asetusten välilehdeltä {{ui:workspace.ribbon}}, säilyy tässä selaimessa ja koskee jokaista suunnitelmaa.

{{ui:workspace.ribbonButtons}} poistaa valintanauhasta ryhmät ja painikkeet, joita et koskaan käytä. Avaa ryhmän lista napsauttamalla sitä: {{ui:workspace.ribbonGroupShown}} poistaa koko ryhmän, painikkeen vieressä oleva valintaruutu vain kyseisen painikkeen. {{ui:workspace.ribbonShowAll}} tuo kaiken takaisin. Ryhmä, johon ei jää yhtään painiketta, katoaa ja muut siirtyvät tiiviimmäksi, joten valintanauhaan mahtuu enemmän samalle riville.

![Työtilan asetusten Valintanauha-sivu, jossa on luettelo ryhmistä ja painikkeista, jotka voi ottaa pois valintanauhasta.](shot:settings-ribbon)

Poistamasi asiat häviävät vain valintanauhasta: komentohaku ([[Ctrl]]+[[K]]) löytää ne yhä, ja niiden pikanäppäin suorittaa ne edelleen. Ryhmän vieressä olevat nuolet siirtävät sitä listassa ylös- tai alaspäin ja samalla valintanauhassa; {{ui:workspace.ribbonResetOrder}} palauttaa alkuperäisen järjestyksen. Painikkeen vieressä olevat nuolet siirtävät sitä samoin ryhmänsä sisällä. Ohje pysyy aina paikallaan. Muodot-ryhmä liikkuu ja on poistettavissa siinä missä muutkin; sen paneeli avautuu yhä komentohausta. Valinta tallentuu tähän selaimeen ja kulkee tiedostossa, jonka {{ui:workspace.exportSettings}} luo. Tämä koskee 3D-muokkainta; luonnoksella on oma palkkinsa. Siellä {{ui:editor.group.clipboard}} ja {{ui:editor.group.history}} ovat alussa niin kauan kuin ne ovat 3D-valintanauhassa ennen ryhmää {{ui:editor.group.shapes}}; jos ne siirretään ryhmän {{ui:editor.group.shapes}} taakse, ne pysyvät ryhmän {{ui:sketch.group.select}} takana.

Ryhmä, josta olet poistanut painikkeita, näyttää alareunassaan pienen nuolen. Pidä hiirtä sen päällä tai napauta sitä, niin painikkeet avautuvat sen alle käyttövalmiina. Supistetussa ryhmässä nuoli on avatun laatikon reunassa. {{ui:workspace.ribbonMore}} luettelon yläpuolella poistaa nuolen käytöstä. Kokonaan poistetulla ryhmällä ei ole nuolta, eikä yksinkertaisessa tilassa ole sitä.

Ryhmän listassa kohdan {{ui:workspace.ribbonGroupShown}} alla oleva {{ui:workspace.ribbonFold}} määrittää, mitä ryhmä tekee, kun ikkunassa ei ole tilaa niille kaikille. Alkuasetus on {{ui:workspace.ribbonFoldAuto}}: vähiten käytetyt ryhmät supistuvat ensin. {{ui:workspace.ribbonFoldAlways}} pitää ryhmän supistettuna yhdeksi painikkeekseen myös leveässä ikkunassa, joten se vie vähän tilaa ja on silti käden ulottuvilla. {{ui:workspace.ribbonFoldKeep}} antaa sen supistua vasta kaikkien muiden jälkeen. Myös {{ui:workspace.ribbonResetOrder}} palauttaa tämän valinnan. Ryhmät {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} ja {{ui:editor.section.surface}} ovat neljä omaa ryhmäänsä: jokainen siirtyy, supistuu ja voidaan poistaa erikseen. Listan yläosan {{ui:workspace.ribbonFoldAll}} supistaa kaikki ryhmät kerralla, jolloin valintanauha pysyy lyhyenä ja jokainen ryhmä avautuu hiiren alla; {{ui:workspace.ribbonUnfoldAll}} peruu sen.

Saman voi tehdä suoraan valintanauhassa: napsauta ryhmän nimeä hiiren oikealla painikkeella (tabletilla pidä sormea sen päällä). Valikossa valitset, miten ryhmä supistuu, siirrät sen vasemmalle tai oikealle, poistat sen valintanauhalta tai avaat {{ui:ribbonMenu.settings}} Poistetun ryhmän saat takaisin asetuksista. Yksinkertaisessa tilassa valikkoa ei ole.

{{ui:favorites.title}} kokoaa eniten käyttämäsi työkalut mistä tahansa ryhmästä yhteen paikkaan. Napsauta valintanauhan painiketta tai muotokirjaston muotoa oikealla painikkeella ja valitse {{ui:favorites.add}}; tabletilla pidä sitä hetki painettuna. Edellä mainitussa listassa painikkeen vieressä oleva tähti tekee saman. Suosikit näkyvät omana ryhmänään ryhmän {{ui:editor.group.file}} vieressä. Vedä sen nimi alas näkymään, niin ne kelluvat näkymän päällä palkkina mittauspalkin tapaan: sen ensimmäinen painike supistaa palkin, tästä painikkeesta vetäminen siirtää sitä, ja kun päästät irti valintanauhan päällä, se palaa sinne. Oikean alakulman kahva määrittää, kuinka monta painiketta on vierekkäin, yhdestä sarakkeesta yhteen riviin. Vedä suosikki toisen päälle muuttaaksesi järjestystä (tabletilla pidä sitä hetki painettuna ja siirrä sitten) tai napsauta sitä oikealla painikkeella. Suosikki säilyy, vaikka poistaisit sen painikkeen omasta ryhmästään. Kaikki tallentuu tähän selaimeen ja kulkee mukana, kun käytät toimintoa {{ui:workspace.exportSettings}}. Jos poistat asetuksissa kohdan {{ui:favorites.title}} alta valinnan {{ui:workspace.ribbonGroupShown}}, suosikit poistuvat valintanauhasta ja piiloutuvat myös kelluvana palkkina; kirjasto säilyttää suosikkinsa, ja merkitsemäsi kohteet pysyvät asetusten luettelossa.

### Ulkoasu: nopea tila

{{ui:workspace.fastMode}} on tarkoitettu hitaammille tietokoneille. Se kytkee pois päältä varjot, kaikkien kappaleiden särmäviivat sekä kameran liikkeen jatkumisen, ja piirtää näkymän vain näytön omalla tarkkuudella. Omat asetuksesi säilyvät myöhempää käyttöä varten, ja ohitettujen asetusten kohdalla lukee {{ui:workspace.offInFastMode}}, kun tämä tila on päällä. Lisää siitä, mikä auttaa hitaalla tietokoneella, on alla kohdassa ”Kun layerling tuntuu hitaalta”.

### Ulkoasu: työalueen ja luonnoksen värit

Työalueen värit asetetaan kohdassa {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} ja {{ui:workspace.surfaceColor}} vaalealle teemalle (tummilla teemoilla on omat värinsä), yhdessä kohdassa {{ui:workspace.workplane}} olevan ruudukon värin kanssa. Jokainen väri on painike, joka näyttää värin. Napsautus avaa pienen ikkunan, jossa on värikenttä, rivi valmiita värejä, kenttä heksaarvolle sekä nuoli, joka palauttaa värin layerling-ohjelman alkuperäiseen arvoon. [[Enter]] hyväksyy kirjoitetun heksaarvon, samoin kuin napsautus ikkunan ulkopuolella.

Luonnosnäkymällä on omat värinsä: {{ui:workspace.sketchBackground}} arkin ympärillä olevalle ikkunalle, {{ui:workspace.sketchPlateColor}} ruudukon alla olevalle arkille ja {{ui:workspace.sketchGridColor}}, kaikki vaalealle teemalle. {{ui:workspace.sketchGridMajorColor}} antaa luonnoksen tummemmille ruudukkoviivoille oman värin; ilman sitä ne piirretään ruudukon väristä johdettuna. {{ui:workspace.sketchMatch}} ottaa työalueen värit käyttöön yhdellä napsautuksella, myös tummemmat viivat. Asetusikkuna avautuu myös luonnosta piirtäessäsi, jolloin näet uudet värit heti.

Asetus {{ui:workspace.classicLook}} määrittää työalueen samankaltaiseksi kuin Tinkercadissa: valkoinen pohja, vaaleansininen millimetriruudukko ja tummempi viiva joka senttimetrillä, mustat särmäviivat sekä valo ylhäältä pehmeillä varjoilla. Jokaista arvoa voi edelleen muuttaa yksitellen jälkeenpäin. Kaikki alkavat sellaisina kuin layerling on aina näyttänyt, ja sopivin valinta riippuu näytöstäsi.

![Asetukset kohdassa Ulkoasu: taustan ja työtason värit vaalealle teemalle sekä kytkin kaikkien kappaleiden särmäviivoille.](shot:settings-appearance)

![Muokkain tummassa väriteemassa. Väriteema valitaan oikeasta yläkulmasta: Järjestelmä, Vaalea, Hopea, Tumma tai Grafiitti.](shot:editor-dark)

### Ulkoasu: akselinuolet ja särmäviivat

{{ui:workspace.showAxes}} (oletuksena päällä) piirtää kolme nuolta alustan vasempaan etukulmaan: **X** punaisena oikealle, **Y** vihreänä taakse ja **Z** sinisenä ylös sen mukaisesti, miten sijaintikentät laskevat. Se on oikean käden sääntö, jota myös Tinkercad, CAD-ohjelmat ja viipalointiohjelmat käyttävät. Kun työtaso on pinnalla, nuolet seuraavat sitä. Kytke ne tästä pois, jos ne ovat tiellä. Kun nuolet ovat päällä, myös ruudukon keskiristi saa niiden värit: X-suuntainen viiva punaisena ja Y-suuntainen vihreänä, joten näet pienestäkin osasta heti, mihin suuntaan kumpikin akseli kulkee. Luonnoksessa myös molemmat nollaviivat saavat nämä värit.

{{ui:workspace.edgeLines}} piirtää jokaiseen kappaleeseen ääriviivan värillä {{ui:workspace.edgeColor}} (aluksi musta, kuten Tinkercadissa): se auttaa, kun tummat värit sulautuvat toisiinsa. Asetus on oletuksena pois päältä, ja erittäin suuret tuodut verkot jätetään pois.

![Kolme tummaa kappaletta särmäviivat päällä: ääriviivat pitävät ne erillään toisistaan.](shot:edge-lines)

{{ui:workspace.strongHoles}} piirtää reiät tummemman harmaina, vähemmän läpinäkyvinä ja tummalla reunaviivalla ympäröityinä. Se auttaa, kun reikää on vaikea erottaa läpinäkyvien kappaleiden joukosta. Toisin kuin särmäviivat, se pysyy päällä myös nopeassa tilassa.

Sen alla oleva {{ui:workspace.holeOpacity}} määrittää, kuinka peittävinä reiät piirretään, välillä 10–90 prosenttia. Pienempi arvo auttaa näkemään paremmin, missä reikä kohtaa kappaleen. Aluksi se on automaattinen: 52 prosenttia, tai 72 prosenttia asetuksen {{ui:workspace.strongHoles}} kanssa; liukusäätimen kaksoisnapsautus palaa siihen.

{{ui:workspace.holeColor}} korvaa harmaan niissä rei'issä, joita ei ole vielä ryhmitelty. {{ui:workspace.holeColorBody}} piirtää jokaisen reiän siinä värissä, joka sillä on kiinteänä kappaleena, ja {{ui:workspace.holeColorCustom}} piirtää ne kaikki värillä, jonka valitset kohdassa {{ui:workspace.holeColorOwn}}. Värillisillä rei'illä on aina tumma viiva ympärillään, jotta et luule niitä läpinäkyviksi kappaleiksi, ja {{ui:workspace.strongHoles}} tekee niistä silloin vain peittävämpiä. Vain näkymä muuttuu, eivät kappaleet eikä se, mitä viet.

{{ui:workspace.surfaceOpacityBelow}} ohentaa työtasoa vain, kun katsot sitä alta: 100 prosentista (kuten ylhäältä) 0 prosenttiin, jolloin jää vain ruudukko. Liukusäätimen kaksoisnapsautus palauttaa arvon 100.

{{ui:workspace.flushFaces}} määrittää, miten samassa tasossa olevat pinnat piirretään. {{ui:workspace.flushFacesHatch}} (oletus) pitää näkymän rauhallisena ja merkitsee valittujen kappaleiden ja kaikkien muiden näkyvien kappaleiden päällekkäiset tasopinnat vinoviivoituksella; kaarevat pinnat ja hyvin tiheät yli 20 000 kolmion verkot ohitetaan. {{ui:workspace.flushFacesCalm}} käyttää samoja pieniä syvyyssiirtymiä, jotta reikien sekä valittujen ja valitsemattomien kappaleiden samassa tasossa olevat pinnat pysyvät rauhallisina ilman välkkymistä ja merkintöjä. {{ui:workspace.flushFacesFlicker}} poistaa syvyyssiirtymän, jolloin tasopinnat välkkyvät (ulkonäkö vaihtelee näytönohjaimen ja selaimen mukaan). Koskee kaikkia tämän selaimen malleja. Kohdassa, jossa kahden kappaleen pinnat ovat samassa tasossa, napsautus valitsee pienemmän kappaleen; vain reikä tai muuten jo valittuna oleva kappale menee sen edelle. Sama kappale myös piirretään siinä (paitsi asetuksella {{ui:workspace.flushFacesFlicker}}).

### Ulkoasu: valo ja varjot

{{ui:workspace.showShadows}} kytkee lankeavat varjot päälle ja pois. Kaksi liukusäädintä säätää, miten kappaleet valaistaan. {{ui:workspace.shadowStrength}} määrittää, kuinka tummia lankeavat varjot ovat, ja {{ui:workspace.shadeContrast}} siirtää valoa tasaisesta yleisvalosta päävaloon: suuntaan ”voimakas” varjopuolista tulee tummempia ja varjot erottuvat selvemmin, suuntaan ”pehmeä” kaikki muuttuu tasaisemmaksi. Yläpäässä kontrasti kasvaa erittäin suureksi, joten varjopuolet ja varjot muuttuvat todella tummiksi. {{ui:workspace.shadowSoftness}} pehmentää varjojen reunoja terävien sijaan. {{ui:workspace.lightAzimuth}} kiertää päävaloa alustan ympäri (0° edestä, 90° oikealta), ja {{ui:workspace.lightElevation}} nostaa sitä; 90°:ssa se on suoraan alustan yläpuolella kuten Tinkercadissa, ja varjot lankeavat suoraan kappaleiden alle. {{ui:workspace.softLighting}} tuo suurimman osan valosta katselusuunnastasi ja kääntyy näkymän mukana: yksikään pinta ei jää pimeäksi, eikä ylöspäin osoittava tumma pinta enää pala valkoiseksi. Päävalo jää hieman näkyviin varjoja varten, ja kontrastin liukusäädin toimii edelleen. Jos kirkas heijastus näkyy yhä valon ollessa matalalla, nosta asetus {{ui:workspace.lightElevation}} arvoon 90°: silloin näkymä muistuttaa Tinkercadia. {{ui:workspace.lightReset}} palauttaa kaiken ennalleen.

### Ulkoasu: mitat työtasolla

{{ui:workspace.showMoveDimensions}} näyttää vetäessäsi tai nuolinäppäimillä liikuttaessasi, kuinka paljon siirryt, ja {{ui:workspace.showOriginDimensions}} näyttää valinnan etäisyydet alustan origoon, myös silloin kun useampi kappale on valittuna. Asetuksella {{ui:workspace.dimensionsAlwaysVisible}} nämä mitat – ja alustan yläpuolella olevan kappaleen korkeus alustasta – pysyvät näkyvissä pysyvästi eivätkä vain vetämisen aikana. Kun käännetty kappale on valittuna, sen kulmat näkyvät alla työtasolla; {{ui:workspace.showRotationAngles}} kytkee sen pois. Lisää luvussa [Mittaus ja muistiinpanot](chapter:measuring-and-notes).

### Ohjaus: valinta ja siirtäminen

{{ui:workspace.selectBeforeMoving}}: kappale täytyy tällöin ensin valita, ja vasta seuraava veto siirtää sitä. Se auttaa, kun lapset tai kiireiset kädet koskevat kappaleisiin, sekä kosketusnäytöllä.

{{ui:workspace.frameByDirection}}: oikealle vedetty kehys valitsee vain sen, mikä jää kokonaan kehyksen sisälle, ja vasemmalle vedetty kaiken, mitä se koskettaa (piirretään katkoviivalla), kuten SketchUpissa.

{{ui:workspace.doubleClickOpensSketch}} määrittää, avaako pursotetun luonnoksen kaksoisnapsautus luonnoksen uudelleen kuten Tinkercadissa, ja {{ui:workspace.doubleClickOpensGroup}} määrittää, avaako ryhmän tai nipun kaksoisnapsautus sen muokkausta varten. {{ui:workspace.doubleClickCentersView}} päättää, siirtääkö tyhjän työtason kaksoisnapsautus näkymän kyseiseen kohtaan.

{{ui:workspace.objectSnap}} antaa muodon särmien ja keskipisteen tarttua muihin muotoihin vetäessäsi sitä; alaoikealla olevassa ruudukkovalikossa on sama kytkin. {{ui:workspace.cruise}} saa uuden muodon kulkemaan hiiren osoittimen mukana ja laskeutumaan alla olevalle pinnalle, kuten Tinkercadin Cruise; pois kytkettynä uusi muoto ilmestyy alustan keskelle. Lisää luvussa [Valitseminen ja järjestäminen](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (ruudukkovalikossa: {{ui:inspector.snapHighlight}}) nostaa vedettäessä tai kokoa muutettaessa jokaiselle viivalle, johon muoto tarttuu, ohuen läpinäkyvän levyn, voimakkaamman siellä, missä koko pinta on kohdakkain. Se on pois päältä, kunnes kytket sen päälle.

{{ui:workspace.pasteCentered}}: Liittäminen asettaa osat työtason keskelle ja pudottaa ne sille yhdessä alkuperäisen sijainnin sijaan. Hyödyllistä muista ohjelmista kopioiduille osille, jotka voivat muuten päätyä kauas tulostusalustasta.

{{ui:workspace.moveAlongShapeAxes}}: Kun käännetty tai kallistettu muoto on valittuna, nuolinäppäimet, vetäminen sekä punainen, vihreä ja ylös/alas-kahva siirtävät sitä sen omia akseleita pitkin ruudukon sijaan, ja vaaleanpunaiset apuviivat tasaavat sen samalla tavalla käännettyjen muotojen kanssa. Pidä [[J]] pohjassa siirtääksesi ruudukon suuntaisesti.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Kun käännetty tai kallistettu muoto liikkuu omia akseleitaan pitkin ([[J]] pohjassa tai kun {{ui:workspace.moveAlongShapeAxes}} on päällä), näytetään muodon suuntainen työtaso. Se on vain apuna: varsinainen työtaso ja uusien muotojen sijoituspaikka pysyvät ennallaan.

### Ohjaus: hiiri ja kamera

{{ui:workspace.zoomSpeed}} on liukusäädin hitaasta nopeaan: kuinka nopeasti rulla ja ohjauslevy zoomaavat; zoomauspainikkeet ja -näppäimet säilyttävät omat pienet askelensa. {{ui:workspace.panSpeed}} on samoin liukusäädin hitaasta nopeaan: kuinka nopeasti näkymä seuraa hiirtä siirtäessäsi sitä; keskiasennossa tarttumasi piste pysyy osoittimen alla. {{ui:workspace.cameraInertia}}: kun päästät hiirestä irti, näkymä jatkaa kääntymistä tai siirtymistä hetken ja hidastuu pehmeästi. Pois kytkettynä se pysähtyy heti, kuten Tinkercadissa ja Fusion 360:ssä.

### Tallennus ja vienti

{{ui:workspace.stlAsDownload}}: Chrome ja Edge kirjoittavat STL- tai 3MF-tiedoston joka kerta samaan tiedostoon. Kytke tämä päälle saadaksesi tavallisen latauksen: selain numeroi tällöin tiedostot muotoon nimi (1).stl, nimi (2).stl.

{{ui:workspace.lylAsDownload}}: Joillakin tietokoneilla Chromen ja Edgen tallennusikkuna ei palauta tiedostoa. Kytke tämä päälle ohittaaksesi ikkunan: Vie > LYL, [[Ctrl]]+[[S]] ja Tallenna nimellä tallentavat tällöin suunnitelman aina Ladatut tiedostot -kansioon.

{{ui:workspace.confirmTabClose}}: Kun suunnitelma on auki, välilehden sulkeminen tai lataaminen uudelleen tuo näkyviin selaimen oman kysymyksen ”Poistutaanko sivustolta?”. Suunnitelmasi tallentuvat joka tapauksessa jokaisen muutoksen jälkeen, joten kysymys on vain muistutus. Teksti tulee selaimelta.

### Ulkoasu: näkymä

{{ui:workspace.startInPerspective}}: muokkain avautuu tällöin perspektiivinäkymässä, ei litteässä näkymässä.

{{ui:workspace.startWithScrollbars}}: suunnitelma avautuu tällöin näkymän vierityspalkit näkyvissä. Tämä tallentuu suunnitelman mukana sekä toiminnolla {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: pois kytkettynä näkymäpalkki jätetään pois 3D-muokkaimesta; luonnoksella säilyy omansa. Mittaustyökalut jäävät sen mukana pois, ellei asetus {{ui:workspace.measureBar}} ole päällä: silloin mittanauha, suorakulma, kulmamitta ja leikkauskuva ovat omassa palkissaan, jota siirretään vetämällä sen nuolesta ja joka supistetaan nuolta napsauttamalla. Molemmat tallentuvat tähän selaimeen, eivät suunnitelmaan.

{{ui:workspace.viewBarOpensOnHover}}: piiloon supistettu näkymäpalkki avautuu, kun hiiri on sen nuolen päällä, ja supistuu jälleen pian hiiren lähdettyä, ellei jokin sen työkaluista ole käytössä. Nuolen napsautus palkin ollessa näin auki pitää sen avoinna. Tämä toimii vain hiirellä; kosketusnäytöllä napautus avaa palkin kuten ennenkin.

{{ui:workspace.showStepNotices}}: vaiheen, kuten yhdistämisen, jälkeen näkymän vasemmassa yläkulmassa oleva lyhyt viesti kertoo, mitä tehtiin, ja tarjoaa painikkeen {{ui:shortcuts.undo}}. Pois kytkettynä nämä viestit pysyvät poissa; viestit, jotka vaativat sinulta jotain tai kertovat ongelmasta, näkyvät yhä, ja valintanauhan {{ui:editor.tool.undo}} nimeää edelleen vaiheen, kun osoitat sitä.

{{ui:workspace.showHoverHints}}: pienet kyltit, jotka ilmestyvät, kun hiiri pysähtyy painikkeen, kahvan tai nuolen päälle. Pois päältä ne eivät näy missään; kysymysmerkit ja komentohaku ([[Ctrl]]+[[K]]) selittävät työkalut edelleen. Kun ne ovat pois päältä, alla oleva {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} pitää vihjeet valintanauhassa, näkymäpalkissa ja ikkunoissa ja poistaa ne vain 3D-näkymän ja luonnoksen päältä.

{{ui:workspace.showToolCards}}: Pidä hiirtä sekunnin ajan työkalun päällä, niin kortti kertoo, mitä se tekee, monista työkaluista myös kuvan kanssa. Myös kirjaston muodoilla ja monilla asetuksilla on kortti. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) näyttää saman tekstin ja kuvan napsautuksella, myös tabletilla.

{{ui:workspace.viewCubeKeepsTurn}}: näkymäkuution Ylhäältä- tai Alhaalta-kohdan napsautus tai näppäimet 5 ja 6 katsovat suoraan alas tai ylös ja pitävät näkymän käännettynä nykyiseen suuntaansa pyöristettynä lähimpään neljänneskierrokseen. Jos katsoit alustaa oikealta, oikea puoli pysyy alareunassa. Pois päältä, kuten oletuksena, etupuoli on aina alareunassa.

{{ui:workspace.viewCubeLocksSideView}}: oletuksena pois päältä. Kun se on käytössä, näkymäkuution sivun napsautus tai näppäimet [[1]]–[[6]] pitävät näkymän tasaisena kyseisellä sivulla, kunnes vapautat sen [[Esc]]-näppäimellä, lukosta tai samalta sivulta uudelleen. Pois päältä näkymä kääntyy kyseiselle sivulle ja sitä voi kääntää heti vapaasti. Koskee kaikkia tämän selaimen malleja.

{{ui:workspace.startView}} määrittää kulman, jossa uusi suunnitelma avautuu ja johon {{ui:camera.home}} palaa. Käännä ja zoomaa näkymä haluamaksesi ja napsauta sitten {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} palauttaa tavanomaisen näkymän edestä oikealta. Se koskee kaikkia suunnitelmia tässä selaimessa. Aiemmin avaamasi suunnitelma avautuu edelleen sellaisena kuin sen jätit.

{{ui:workspace.overhangAngle}} on kulma, josta alkaen pinta lasketaan ylitykseksi, kun kytket näkyvyysvalikosta päälle vaihtoehdon ”Näytä ylitykset”: kyseiset pinnat raidoitetaan punavalkoisiksi. 30° on varovainen, 70° luottaa tulosteen hyvään jäähdytykseen; 45° on tavanomainen alkuarvo. Kun ne ovat näkyvissä, näkymän alla oleva rivi kertoo jyrkimmän ylityksen ja kuinka monta cm² tarvitsee tukia.

{{ui:workspace.booleanTriangleLimit}} rajoittaa, kuinka monta kolmiota tuodussa verkossa saa olla, kun leikkaat, yhdistät tai otat siitä leikkauksen, koska tämä lasketaan selaimessasi. Rajan ylittävää verkkoa ei käsitellä; yksinkertaista verkko ensin tai nosta rajaa, jos tietokoneesi jaksaa sen. Korkeampi raja voi pysäyttää muokkaimen muutamaksi sekunniksi.

### Mittaus: yksiköt, mittakaava ja kohdistusaskeleet

Kohdassa {{ui:workspace.measurement}} asetat kohdan {{ui:workspace.units}} eli yksikön, jossa mitat näytetään ({{ui:workspace.scale}}: millimetrit, senttimetrit tai metrit metrijärjestelmässä, tuumat tai jalat imperiaalisessa järjestelmässä), kuinka monta desimaalia luvussa näytetään ({{ui:workspace.accuracy}}), askeleen {{ui:workspace.snapGrid}}, johon siirtäminen ja koon muuttaminen kohdistuvat, sekä omat kohdistusaskeleesi kohdassa {{ui:workspace.customSnapGrids}}.

Asetusten kohdassa {{ui:workspace.measurement}} määrität asetuksen {{ui:workspace.units}}. Kun käytössä on {{ui:units.imperial}}, layerling näyttää jokaisen mitan tuumina muodon kohdalla, ominaisuuspaneelissa, mittanauhassa ja viivaimessa. Kohdistusruudukko tarjoaa tällöin askeleita välillä 1/64–1 tuuma, ja alustan ruudukko piirretään tuumina (1/8–1 tuuma, oletuksena 1/4 tuumaa) paksummalla viivalla joka täydellä tuumalla (1 tuuman ruudukossa joka jalalla). Kohdassa {{ui:workspace.inchFormat}} valitset, näytetäänkö tuumat murtolukuina kuten Tinkercadissa (1 5/8, pyöristettynä lähimpään 1/64 tuumaan) vai desimaaleina (1.625) niin monella desimaalilla kuin kohdassa {{ui:workspace.accuracy}} on asetettu. Voit syöttää kumman tahansa, myös ”1 5/8”. Nopea tapa vaihtaa millimetrien ja tuumien välillä on pieni **mm | in** -kytkin kohdan {{ui:inspector.snapGrid}} vieressä ominaisuusikkunan alareunassa (kolmas painike {{icon:BrickUnitIcon}} ilmestyy, kun suunnitelmassa on rakennuspalikoita tai käytössä on **stud**-yksikkö): se muuttaa tämän suunnitelman yksikön, alustan ruudukon ja kohdistusaskeleen samoin kuin asetukset.

Kohdassa {{ui:workspace.customSnapGrids}} lisäät samassa paikassa omat kohdistusaskeleet: nimen ja koon millimetreinä, esimerkiksi ”Nastajako 2,54 mm” DIP-piirien, piikkirimojen ja reikälevyjen reikien välille tai ”MX Key Unit” (19,05 mm) näppäimistön näppäinten välille. Kohdistusaskelvalikko tarjoaa sen jälkeen kyseisen mitan kokonaisena, puolitettuna ja neljänneksenä (1 ×, ½ × ja ¼ ×), joten muotoja voi siirtää yhden, puolikkaan tai neljännesjaon verran. Jos haluat vain itse mitan, poista valinta sen vieressä olevasta kohdasta {{ui:workspace.customSnapGridParts}}; valikossa on silloin vain tämä yksi askel. Omat askeleet tallentuvat suunnitelman mukana ja kulkevat toiminnon {{ui:workspace.makeDefault}} mukana. Valikko luettelee ne vakioaskelten jälkeen listan järjestyksessä: vedä askelta sen edessä olevasta kahvasta, siirrä sitä kahvan vieressä olevilla nuolilla tai järjestä ne kaikki kerralla pienimmästä suurimpaan painikkeella {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: selaimen Takaisin vie suunnitelmasta aloitussivulle. Kytke pois, jos kallistuva rulla tai hiiren sivupainike heittää sinut vahingossa ulos suunnitelmasta; silloin Takaisin pitää suunnitelman auki, ja aloitussivun painikkeella pääset yhä ulos. Kun pidät keskipainiketta pohjassa siirtääksesi näkymää, Takaisin ohitetaan joka tapauksessa.

{{ui:workspace.cornerRulerColor}}: suorakulman varret, asteikkoviivat ja kahvat saavat tämän värin kaikissa tämän selaimen suunnitelmissa. Ilman omaa väriä ne ovat vaaleissa väriteemoissa ruskeita ja tummissa oransseja; värikentän pyöreä nuoli palauttaa tämän.

{{ui:workspace.startWithCornerRuler}}: jokainen uusi suunnitelma tässä selaimessa alkaa tällöin suorakulmalla origossa, katso [Mittaus ja muistiinpanot](chapter:measuring-and-notes). Olemassa olevat suunnitelmat jäävät ennalleen, ja suunnitelmasta poistamasi suorakulma pysyy poissa. Sen alla asetus {{ui:workspace.startCornerRulerPlace}} tarjoaa vaihtoehdot {{ui:workspace.startCornerRulerPlace.origin}} ja {{ui:workspace.startCornerRulerPlace.plateCorner}}: suorakulma ulottuu silloin suunnitelman alustan poikki kulma vasemmassa etukulmassa.

### Työtaso: alusta ja tulostin

{{ui:workspace.printer}} mitoittaa työtason tulostimesi tulostusalustan kokoiseksi ja merkitsee kappaleet, jotka yltävät sen yli, katso [Tulostaminen](chapter:printing). {{ui:workspace.showPlateLabels}} kirjoittaa alustalle suunnitelman nimen sekä tulostimen nimen ja tulostustilavuuden, kun tulostin on valittuna.

{{ui:workspace.printerPlay}} on tila sivua kohti, jonka tulostettu tappi tarvitsee kääntyäkseen tulostetussa reiässä tulostimellasi. {{ui:workspace.fitTestMake}} lisää alustalle sovitustestin, joka mittaa sen, ja uusien kansien, muttereiden, kierteitettyjen reikien ja muiden toisiinsa sopivien muotojen, työkalun {{ui:editor.tool.split}} liittimien sekä välystarkistuksen välys lähtee sitten siitä, katso [Tulostaminen](chapter:printing). Se tallentuu tähän selaimeen, ei suunnitelmaan.

{{ui:workspace.size}} antaa alustalle oman kokosi asetuksilla {{ui:workspace.width}} ja {{ui:workspace.length}} millimetreinä tai valitsemassasi yksikössä. Ruudukko kulkee aina origon kautta, joten vahvemmat viivat osuvat akseleille alustan koosta riippumatta.

### Työtaso: ruudukko

{{ui:workspace.showGrid}} näyttää tai piilottaa alustan ruudukon. {{ui:workspace.gridBlockSize}} määrittää sen viivojen välin, ja {{ui:workspace.gridMajorEvery}} sen, tuleeko tummempi viiva 5 tai 10 ruudukkoaskelen välein; {{ui:workspace.gridMajorColor}} antaa kyseiselle viivalle oman värin, ja myös alustan reunus ottaa sen, samoin keskiristi silloin, kun asetus {{ui:workspace.showAxes}} on pois päältä. {{ui:workspace.gridColor}} on tavallisten viivojen väri.

Jokainen ruudukon viiva levenee lähentäessäsi, kuten Tinkercadissa, ja pysyy näkyvissä loitontaessasi. Jos se on sinusta liikaa, kytke {{ui:workspace.gridLinesGrow}} pois päältä, niin viivat pysyvät yhden pikselin levyisinä kaikilla suurennoksilla, kuten luonnoksessa.

Jos ruudukko on kadonnut – esimerkiksi siksi, että väriksi on asetettu sama kuin alustan väri – alueen {{ui:workspace.workplane}} lopussa oleva {{ui:workspace.resetGrid}} palauttaa sen näkyvyyden, värit, välin ja viivanleveyden oletukseksi sekä tässä suunnitelmassa että toiminnolla {{ui:workspace.makeDefault}} tallennetussa oletuksessa.

### Muotojen oletukset

Kohdassa {{ui:workspace.shapeDefaults}} valitset muodon asetuksella {{ui:workspace.shape}} ja määrität, millaisena se alkaa lisätessäsi sen: värin, leveyden, pituuden ja korkeuden. Väri on sama kuin se, minkä muodon ominaisuuksien {{ui:inspector.saveDefaults}} tallentaa. {{ui:workspace.useAppDefaults}} palauttaa muodon sovelluksen alkuarvoihin. Muodot, joilla on omia asetuksia, näyttävät ne kohdassa {{ui:workspace.shapeDetails}}. Arvot koskevat uusia muotoja, eivät jo alustalla olevia. {{ui:workspace.customLimit}} asettaa oman ylärajan sille, kuinka suureksi kahvat ja ominaisuudet saavat kyseisen muodon tehdä; tyhjäksi jätettynä tavalliset rajat jäävät voimaan.

### Tallennettu historia

Kohdassa {{ui:workspace.history}} oleva liukusäädin {{ui:workspace.savedHistory}} määrittää, kuinka monta valmista toimintoa jää Kumoa-toiminnon käytettäväksi suunnitelman tallentamisen tai uudelleen avaamisen jälkeen. Oletus on 100 toimintoa suunnitelmaa kohden. Pienempi raja poistaa pysyvästi suunnitelman vanhemmat kumoamisvaiheet.

## Kun layerling tuntuu hitaalta

layerling laskee ja piirtää kaiken selaimessasi. Vanhemmalla tietokoneella, heikolla näytönohjaimella tai usealla suurella näytöllä näkymä voi siksi tuntua tahmealta. Nämä auttavat:

- **{{ui:workspace.fastMode}}** kohdassa {{ui:workspace.appearance}} kytkee heti pois päältä kaiken, mikä rasittaa näkymää paljon: varjot, kaikkien kappaleiden särmäviivat sekä kameran liikkeen jatkumisen. Se piirtää näkymän myös vain näytön omalla tarkkuudella, mikä on tarkkanäyttöisillä ruuduilla jopa neljä kertaa vähemmän pikseleitä. Omat asetuksesi pysyvät tallessa ja tulevat taas voimaan heti, kun kytket sen pois.
- **Kamera jatkaa kääntymistä:** Kun päästät hiirestä irti kääntämisen jälkeen, näkymä jatkaa kääntymistä hetken ja hidastuu pehmeästi. Tämä on tarkoituksellista, ei nykimistä. Jos olet tottunut Tinkercadiin tai Fusion 360:een, kytke {{ui:workspace.cameraInertia}} pois päältä kohdassa {{ui:workspace.controls}}, niin näkymä pysähtyy heti.
- **Yksittäiset kytkimet:** Ilman nopeaa tilaa voit myös kytkeä pois vain asetuksen {{ui:workspace.showShadows}} tai {{ui:workspace.edgeLines}}.
- **Käytä näytönohjainta:** Avaa Chromessa `chrome://gpu` (Edgessä `edge://gpu`). Kohdan ”WebGL” vieressä pitäisi lukea ”Hardware accelerated”. Jos siinä lukee ”Software only”, laitteistokiihdytys on pois päältä selaimen asetuksissa. Windowsissa voit myös valita selaimelle ”Suuri suorituskyky” kohdasta Asetukset → Järjestelmä → Näyttö → Grafiikka, jotta se käyttää varsinaista näytönohjainta eikä suorittimen heikompaa ohjainta.
- **Yksinkertaista suuret tuodut verkot:** Satojentuhansien kolmioiden malli hidastaa mitä tahansa näkymää. Ohjeet sen harventamiseen ovat tiedostoja käsittelevässä luvussa kohdassa ”Tuodun verkon yksinkertaistaminen”.
- **Sulje muut välilehdet:** Jokainen avoin layerling-välilehti ja jokainen muu 3D-sivu jakaa saman näytönohjaimen.
