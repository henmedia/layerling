---
title: Usein kysytyt kysymykset
summary: Lyhyet vastaukset kysytyimpiin kysymyksiin tallentamisesta, suurista malleista, pyöristyksistä, tekoälystä ja tulostamisesta – jokaisen perässä linkki tarkempaan ohjeeseen.
contents: questions
---

Jokainen vastaus on lyhyt ja päättyy linkkiin, joka vie tämän oppaan tarkempaan selitykseen. Yläreunan hakukentästä löydät kysymyksen millä tahansa siihen sisältyvällä sanalla.

## Tallentaminen ja varmuuskopiot

### Minne suunnitelmani tallentuvat, ja onko käytössä pilvipalvelua?

Oman tietokoneesi selaimeen. Käyttäjätiliä tai pilvipalvelua ei ole, mitään ei lähetetä verkkoon, ja jokainen muutos tallentuu itsestään. Jos pyörität layerling-ohjelmaa omalla palvelimella, voit säilyttää suunnitelmia myös siellä jaetussa kansiossa.

Lisätietoja: [Missä suunnitelmasi sijaitsevat](chapter:files-and-saving#where-your-designs-live)

### Suunnitelmani ovat kadonneet. Mitä tapahtui?

Suunnitelmat sijaitsevat yhden tietokoneen yhdessä selaimessa. Ne katoavat, jos selaimen sivustotiedot on tyhjennetty, eivätkä ne näy toisessa selaimessa tai toisella tietokoneella. Chrome tekee niin aina, kun kaikki sen ikkunat suljetaan, myös asennetussa sovelluksessa, jos se on asetettu poistamaan sivustojen tiedot suljettaessa; kytke se pois kohdassa `chrome://settings/content/siteData`. Silloin myös teema ja muut asetukset palaavat oletuksiin. Macin, iPhonen ja iPadin Safari poistaa sivuston tiedot seitsemän päivän kuluttua ilman käyntiä, ellei layerling ole asennettuna sovelluksena. Jos sinulla on varmuuskopio, aloitussivun toiminto {{ui:dashboard.restoreBackup}} tuo suunnitelmat takaisin kansioineen ja kuvineen. Jos suunnitelman kortti on yhä paikallaan mutta sen sisältö puuttuu, layerling ei avaa sitä tyhjänä, jotta mitään ei tallenneta sen päälle; palauta se toiminnolla {{ui:dashboard.restoreBackup}} tai {{ui:backups.title}}. Jos suunnitelmat ovat menettäneet sisältönsä, {{ui:dashboard.backupAll}} luettelee ne ennen varmuuskopiointia, ja varmuuskopiokansio jää ennalleen, jotta vanhempaa varmuuskopiota, jossa ne vielä ovat, ei korvata.

Lisätietoja: [Omat suunnitelmat, oma varmuuskopio](chapter:files-and-saving#your-designs-your-backup)

### Miten varmuuskopioin kaiken ja myös automaattisesti kansioon?

Aloitussivun toiminto {{ui:dashboard.backupAll}} pakkaa kaikki suunnitelmat yhdeksi ZIP-tiedostoksi. Lisäksi layerling säilyttää jokaisesta suunnitelmasta aiempia versioita automaattisesti, ja Chromessa ja Edgessä se voi tallentaa ne .lyl-tiedostoina valitsemaasi kansioon. Selaimessa säilytetyt versiot katoavat selaimen tietojen mukana, joten ne eivät korvaa ZIP-pakettia tai varmuuskopiokansiota.

Lisätietoja: [Aiemmat versiot](chapter:files-and-saving#earlier-versions)

### Miksi selain sanoo varmuuskopiokansion sisältävän järjestelmätiedostoja?

Ilmoitus tulee selaimelta, ei layerlingiltä, eikä se tarkoita, että tiedostoissasi olisi mitään vialla. Chrome ja Edge eivät avaa itse Ladatut tiedostot-, Tiedostot- tai Työpöytä-kansioita yhdellekään verkkosivulle niiden sisällöstä riippumatta. Luo kansio niiden sisälle, esimerkiksi "layerling backups" kansioon Ladatut tiedostot, ja valitse se kohdassa {{ui:backups.folder}}. Toisella levyllä oleva tai pilveen synkronoitu kansio on silti turvallisempi, koska se kestää levyn rikkoutumisen.

Lisätietoja: [Aiemmat versiot](chapter:files-and-saving#earlier-versions)

### Miten varmuuskopioin kansioon iPhonella tai iPadilla?

iPhonella ja iPadilla toiminto {{ui:dashboard.backupAll}} välittää ZIP-tiedoston jakovalikkoon. Valitse sieltä ”Tallenna Tiedostoihin” ja kansio, esimerkiksi iPadin muistista tai iCloud Drivesta. Jos pakkaaminen kestää kauemmin, napauta ilmoituksen painiketta {{ui:status.backupShareNow}}, niin valikko avautuu, sillä Safari vaatii siihen uuden napautuksen. Jos suljet valikon tallentamatta, ilmoitus tarjoaa vaihtoehdon {{ui:status.saveAsDownload}}. Ladattaessa Safari kysyy ”Haluatko ladata … sivustossa layerling.com?” – tällä tarkoitetaan lataamista osoitteesta layerling.com.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Dropbox-tiedostot puuttuvat layerlingistä iPadilla. Mitä teen?

layerling näkee vain sen, minkä Tiedostot-sovellus näyttää, koska iPadin tiedostoikkuna on järjestelmän oma. Jos kansioita tai tiedostoja puuttuu siellä, vaikka Dropbox-sovellus näyttää ne, avaa Dropbox iPadilla, mene kohtaan Account → Settings → Files ja valitse ”Convert all to classic integration”. Avaa sen jälkeen Tiedostot ja katso Dropboxia uudelleen.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Mitkä varmuuskopio-ZIP-tiedostot minun kannattaa säilyttää?

Jokainen toiminnolla {{ui:dashboard.backupAll}} luotu ZIP-tiedosto sisältää kaikki kyseisen selaimen suunnitelmat sillä hetellä kansioineen ja omine muotoinesi, joten pelkkä uusin paketti tuo kaiken takaisin. Vanhempia ZIP-tiedostoja tarvitaan vain, jos olet poistanut jonkin suunnitelman sen jälkeen tai haluat palata suunnitelman aiempaan tilaan. Muutaman viimeisimmän ja yhden kuukausittaisen kopion säilyttäminen riittää hyvin.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Miten siirrän suunnitelman toiselle tietokoneelle tai toiseen selaimeen?

Tallenna se .lyl-tiedostona vienti-ikkunasta ja avaa tiedosto toisella tietokoneella aloitussivulta. Jos haluat siirtää kaikki suunnitelmat kerralla, käytä täällä toimintoa {{ui:dashboard.backupAll}} ja toisella koneella toimintoa {{ui:dashboard.restoreBackup}}; jo olemassa olevia suunnitelmia ei lisätä kahteen kertaan. Jos varmuuskopiossa on uudempi versio jo olemassa olevasta suunnitelmasta, sinulta kysytään valinta: {{ui:backupDiffers.replace}} vai {{ui:backupDiffers.copy}}. Näin kaksi tietokonetta pysyy ajan tasalla: yhdellä {{ui:dashboard.backupAll}}, toisella {{ui:dashboard.restoreBackup}}.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Mitä tapahtuu, kun tyhjennän selaimen tiedot?

Kyseiseen selaimeen tallennetut suunnitelmat poistuvat, ja samoin katoavat sinne tallennetut layerling-ohjelman aiemmat versiot. Toiminnolla {{ui:dashboard.backupAll}} tehty ZIP-paketti, .lyl-tiedostosi ja kiintolevyllä oleva varmuuskopiokansio pysyvät koskemattomina. Varmuuskopioi ensin ja tyhjennä vasta sitten.

Lisätietoja: [Omat suunnitelmat, oma varmuuskopio](chapter:files-and-saving#your-designs-your-backup)

### Asetukseni eivät pysy uusissa suunnitelmissa. Mitä teen?

Asetusikkunan muutokset koskevat avointa suunnitelmaa. Jotta jokainen uusi suunnitelma ja jokainen avaamasi STL- tai 3MF-tiedosto alkaisi niillä, paina asetusikkunan alareunassa {{ui:workspace.makeDefault}}; painike näyttää sen jälkeen {{ui:workspace.defaultSaved}}. Muodon ominaisuuksien {{ui:inspector.saveDefaults}} muistaa vain sen muotolajin koon, asetukset ja värin. .lyl-tiedosto tuo omat asetuksensa; {{ui:workspace.useMyDefault}} antaa sellaiselle suunnitelmalle sinun asetuksesi. layerling.comissa oletus on selaimen tallennustilassa, joten selaimen tietojen tyhjentäminen, myös sulkemisen yhteydessä, poistaa sen.

Lisätietoja: [Asetusikkuna](chapter:view-and-workplane#asetusikkuna)

### Miten käytän osia uudelleen muissa malleissa?

Osa, jonka haluat moneen malliin, kannattaa tallentaa kohtaan {{ui:myShapes.title}}: valitse se, avaa muotokirjasto ja napsauta {{ui:myShapes.saveSelection}}. Sen jälkeen lisäät sen mihin tahansa malliin napsauttamalla tai vetämällä. Jos valituista osista pitää tulla oma mallinsa, josta aloitat jotain uutta, käytä toimintoa {{ui:newFromSelection.command}} (tai [[Shift]]/[[Ctrl]]+napsautusta pluspainikkeesta); voit jättää avoimen mallin ennalleen, poistaa kopioidut osat siitä tai avata uuden mallin heti.

Lisätietoja: [Omat muodot](chapter:shapes#omat-muodot), [Uusi malli valinnasta](chapter:shapes#uusi-malli-valinnasta)

### Miten palaan aiempaan tilaan?

Kumoaminen siirtyy askel kerrallaan taaksepäin. Historianäkymä esittää kaikki vaiheet liukusäätimellä muuttamatta suunnitelmaa, ja mistä tahansa niistä voi luoda uuden suunnitelman. Jos haluat palata aiemmin tänään tai viime viikolla olleeseen tilaan, aiempien versioiden luettelo avaa vanhan version uutena suunnitelmana ja jättää nykyisen ennalleen.

Lisätietoja: [Palaaminen taaksepäin: historianäkymä](chapter:select-and-arrange#looking-back-the-history-view) ja [Aiemmat versiot](chapter:files-and-saving#earlier-versions)

### Voivatko STL ja 3MF mennä suoraan projektikansiooni? Ja miten saan taas tavallisen latauksen?

Chromessa ja Edgessä suunnitelman ensimmäinen vienti kysyy tallennuspaikan, ja myöhemmät viennit kirjoittavat suoraan samaan tiedostoon kysymättä. Itse suunnitelma (LYL) toimii samoin, ja [[Ctrl]]+[[S]] tallentaa taas sen tiedostoon. Firefox ja Safari lataavat tiedoston aina; selaimen asetuksissa voit kuitenkin valita, että se kysyy jokaisen tiedoston tallennuspaikan. Jos haluat latauksen joka kerta, ota asetuksissa käyttöön {{ui:workspace.stlAsDownload}} STL- ja 3MF-tiedostoille ja {{ui:workspace.lylAsDownload}} suunnitelmalle.

Lisätietoja: [Vienti](chapter:files-and-saving#exporting) ja [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Tallennusikkuna sulkeutui eikä tiedostoa näy. Miksi?

Selain ilmoittaa käyttökelvottomasta tallennusikkunasta samalla tavalla kuin peruutetusta ikkunasta, eikä tiedostoa voi kirjoittaa silloinkaan, jos virustorjunta estää sen. Yläreunan ilmoitus tarjoaa silloin painikkeen {{ui:status.saveAsDownload}}, joka siirtää tiedoston latauksiisi. Jos haluat ohittaa tallennusikkunan pysyvästi, ota asetuksissa käyttöön valinnat {{ui:workspace.lylAsDownload}} ja {{ui:workspace.stlAsDownload}}.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

## Asentaminen ja päivitykset

### Onko ladattavaa sovellusta?

layerling asennetaan selaimesta: silloin sillä on oma kuvake ja oma ikkuna, ja se käynnistyy myös ilman verkkoyhteyttä. Ladattavaa asennusohjelmaa ei ole, eikä sellaista tule Windowsille, macOS:lle, iOS:lle, iPadOS:lle, Linuxille eikä millekään muulle järjestelmälle: selainversio toimii jo lähes kaikilla alustoilla, jokaiselle järjestelmälle pitäisi rakentaa oma versio uudelleen jokaisen päivityksen yhteydessä, se maksaa rahaa, ja Apple-laitteiden sovelluksia voi rakentaa vain Apple-laitteilla. Tällaiset versiot eivät toisi mitään etua nopeuteen, turvallisuuteen tai muuhunkaan, pikemminkin päinvastoin: ne toisivat mukanaan ylimääräistä painolastia, koska jokaisen mukana pitäisi toimittaa oma verkkopalvelin. Alkuperäinen on vain osoitteessa layerling.com. **Älä lataa tai suorita ”layerling”-asennusohjelmaa miltään järjestelmältä miltään muulta sivustolta:** se ei ole peräisin layerling-ohjelmasta ja saattaa sisältää haittaohjelmia. Ollaksesi turvassa hanki layerling aina vain osoitteesta layerling.com. Oman kopion ajamiseen on olemassa pika-aloitus Windowsille, yksi Macille ja Docker-levykuva.

Lisätietoja: [Asentaminen sovellukseksi](chapter:offline-and-install#installing-as-an-app) ja [Ajaminen omalla koneella tai palvelimella](chapter:offline-and-install#running-it-yourself)

### Toimiiko layerling ilman internetiä?

Kyllä, ensimmäisen käynnin jälkeen se käynnistyy ilman verkkoyhteyttä, ja se toimii parhaiten sovelluksena asennettuna – kun offline-kopio on tallennettu taustalla, myös CAD-ydin pysyy tietokoneella. Vain japanin- ja kiinankieliset merkistöt sekä oppaan kuvat haetaan vasta tarvittaessa. Käyttöliittymän kielistä offline-kopiossa ovat englanti ja täällä käyttämäsi kielet; valitse muu kieli kerran verkkoyhteyden aikana, niin sekin toimii ilman yhteyttä.

Lisätietoja: [Asentaminen sovellukseksi](chapter:offline-and-install#installing-as-an-app)

### Miten saan päivityksen?

Automaattisesti. Avoinna oleva sivu huomaa uuden version ja näyttää kortin uudistuksista; painike {{ui:newVersion.reload}} tallentaa ensin avoimen suunnitelman ja lataa sitten uuden version. Myös aloitussivu ilmoittaa uudemmasta versiosta.

Lisätietoja: [Päivitykset](chapter:offline-and-install#updates)

### Miten käytän layerlingiä omalla tietokoneella tai palvelimella?

Käytettävissä on yksirivinen pika-aloitus Windowsille ja Macille, valmis Docker-kuva (`henmedia/layerling` Docker Hubissa ja `ghcr.io/henmedia/layerling` amd64- ja arm64-arkkitehtuureille) sekä staattinen vienti mille tahansa verkkopalvelimelle. Staattinen vienti on sijoitettava osoitteen juureen (ei alikansioon eikä avattuna suoraan levyltä); kirjoitettavan `store`-kansion ja PHP:n kanssa se tarjoaa myös jaetun projektitallennuksen. Dockerissa tai Nodessa `LAYERLING_SHARED_PROJECTS_DIR` ottaa käyttöön jaetun palvelintallennuksen, ja paikallinen kopio sisältää myös MCP-sillan tekoälytyökaluille.

Lisätietoja: [Oma isännöinti](chapter:offline-and-install#oma-isaennoeinti)

### Oma kopioni pysähtyy virheeseen ”JavaScript heap out of memory”. Mitä nyt?

Tietokoneesi pieneltä palvelimelta loppui muisti, kun se valmisteli layerlingiä. Näin kävi tietokoneissa, joissa on noin 8 GB muistia; uudemmat versiot tarvitsevat paljon vähemmän. Sulje ”layerling server” -ikkuna ja käynnistä layerling pikakuvakkeesta ”Start layerling”: se hakee ensin päivityksen. Jos latasit layerlingin ZIP-tiedostona, lataa nykyinen. Kunnes kopiosi toimii taas, voit käyttää osoitetta layerling.com, joka ei tarvitse palvelinta tietokoneellesi. Oman kopiosi suunnitelmat eivät näy siellä, koska selain säilyttää ne erikseen joka osoitteelle; ne eivät ole kadonneet.

Lisätietoja: [Oma isännöinti](chapter:offline-and-install#oma-isaennoeinti)

### Mitkä selaimet ja tabletit toimivat?

Chrome, Edge, Firefox ja Safari tietokoneella, tabletilla tai puhelimella; 3D-näkymä edellyttää WebGL-tukea. Muutamat toiminnot onnistuvat vain Chromessa ja Edgessä: kirjoittaminen suoraan omiin tiedostoihin ja kansioihin, varmuuskopiokansio sekä .lyl-tiedostojen avaaminen kaksoisnapsautuksella. Tabletilla sormi vastaa hiiren vasenta painiketta. Myös Brave pystyy kirjoittamaan omiin tiedostoihin ja varmuuskopiokansioon, kun avaat osoitteen `brave://flags`, asetat kohdan **File System Access API** tilaan Enabled ja käynnistät Braven uudelleen; oletuksena se on pois päältä. Tabletilla pitkä painallus avaa kontekstivalikon ja {{ui:contextMenu.selectMultiple}}-tilan, kaksi sormea zoomaa ja siirtää näkymää, ja näkymäpalkin {{ui:camera.touchRotate}} sekä kosketuskahvapainike estävät vahingossa siirtämisen; Apple Pencil tai S Pen toimii sormea tarkemmin. Asenna layerling iPadilla tai iPhonella valitsemalla Jaa → ”Lisää Koti-valikkoon”, jotta Safarin seitsemän päivän sääntö ei poista mallejasi.

Lisätietoja: [Sormet ja kynä](chapter:tablet-and-touch#fingers-and-a-stylus)

### Miksi näkymäpalkkini on kahdessa sarakkeessa?

Koska 3D-näkymä ei ole riittävän korkea yhdelle sarakkeelle; kahdessa sarakkeessa yksikään sen painikkeista ei jää alareunan alle. Suuremmat säätimet ({{ui:workspace.toolbarSize}}) vaativat enemmän korkeutta: yhteen sarakkeeseen palkki tarvitsee keskikokoisilla säätimillä noin 1030 px ja suurilla noin 1430 px korkean selainikkunan. Kun asetus {{ui:workspace.measureBar}} on käytössä, palkki on kolme painiketta lyhyempi ja pysyy yhdessä sarakkeessa keskikokoisilla säätimillä noin 920 px:n ja suurilla noin 1270 px:n korkeudesta alkaen.

Lisätietoja: [Näkymäpalkki](chapter:view-and-workplane#the-view-bar)

### 3D-hiirtäni ei tunnisteta tai se kääntää väärään suuntaan. Mitä voin tehdä?

Avaa Chromessa tai Edgessä asetukset, napsauta kohdassa {{ui:workspace.controls}} painiketta {{ui:workspace.spaceMouseConnect}} ja valitse laite; tämä tarvitsee tehdä vain kerran. Selain tunnistaa osan 3D-hiiristä myös peliohjaimena: silloin layerling ottaa tällaisen hiiren käyttöön heti kun liikutat sen nuppia ilman tuota napsautusta. Väärin päin toimivan suunnan voit kääntää rastimalla valinnan painikkeen alta; molemmat yhteystavat säilyttävät rastitut suunnat erillään toisistaan. Hiiren lisäpainikkeet eivät ole käytössä. Firefoxissa ja Safarissa tai 3Dconnexionin ajurin 3DxWaren kanssa valitse sen sijaan {{ui:workspace.spaceMouse3dx}}: silloin 3DxWare liikuttaa näkymää kaikissa selaimissa, ja hiiren painikkeet voivat suorittaa layerlingin komentoja, jotka asetetaan 3DxWaren asetuksissa. Näkymä pysyy aina vaakasuorassa, joten nupin kallistaminen vasemmalle tai oikealle ei liikuta sitä.

Lisätietoja: [Liikkuminen näkymässä](chapter:view-and-workplane#moving-around)

### Suunnitelmani sulkeutuu ja aloitussivu tulee näkyviin, kun siirrän näkymää. Miksi?

Kallistuvalla rullalla varustettu hiiri voi lähettää selaimelle Takaisin-komennon, kun painat rullaa hieman vinoon. Kun pidät keskipainiketta pohjassa, layerling ohittaa Takaisin-komennon. Jos kallistus tai sivupainike silti heittää sinut ulos, avaa asetukset ja kytke kohdassa {{ui:workspace.controls}} pois {{ui:workspace.browserBackLeaves}}.

Lisätietoja: [Liikkuminen näkymässä](chapter:view-and-workplane#moving-around)

### Näkymäkuution yläpinnan napsauttaminen pyöräyttää koko suunnitelman. Miksi?

Ylä-näkymä kääntää katselusuunnan aina niin, että tulostusalustan etureuna on alhaalla. Jos katsoit takaa tai sivulta, suunnitelma kääntyy sen mukana. Jos haluat säilyttää näkymän nykyisen kierron, avaa asetukset ja ota kohdassa {{ui:workspace.appearance}} käyttöön asetus {{ui:workspace.viewCubeKeepsTurn}}: silloin Ylä- ja Alanäkymä sekä näppäimet [[5]] ja [[6]] katsovat suoraan alas tai ylös säilyttäen kierron lähimpään neljänneskierrokseen pyöristettynä.

Lisätietoja: [Ulkoasu: näkymä](chapter:view-and-workplane#appearance-the-view)

### Näkymäkuution sivun napsauttaminen lukitsee näkymän. Miten käännän sitä vapaasti?

Kun {{ui:workspace.viewCubeLocksSideView}} on käytössä (oletuksena se ei ole), näkymäkuution sivun napsautus tai näppäimet [[1]]–[[6]] pitävät näkymän tasaisena kyseisellä sivulla, kunnes vapautat sen [[Esc]]-näppäimellä, kuution lukosta tai samalta sivulta uudelleen. Jos haluat kääntää näkymää heti vapaasti, avaa asetukset ja poista {{ui:workspace.viewCubeLocksSideView}} käytöstä kohdassa {{ui:workspace.appearance}}. Koskee kaikkia tämän selaimen malleja.

Lisätietoja: [Ulkoasu: näkymä](chapter:view-and-workplane#appearance-the-view)

### Miksi kaksi samassa tasossa olevaa pintaa välkkyy, tai miten näen, että ne ovat samassa tasossa?

Avaa asetukset ja etsi kohdasta {{ui:workspace.appearance}} asetus {{ui:workspace.flushFaces}}. Oletuksena se on {{ui:workspace.flushFacesHatch}}, joka estää tasopintojen välkkymisen ja korostaa valittujen kappaleiden sekä muiden näkyvien kappaleiden päällekkäiset tasopinnat rauhallisella vinoviivoituksella (hyvin tiheät yli 20 000 kolmion verkot ohitetaan). Valitse {{ui:workspace.flushFacesCalm}}, jos haluat rauhallisen näkymän ilman merkintöjä, tai {{ui:workspace.flushFacesFlicker}} palauttaaksesi aiemman välkkymisen (joka vaihtelee näytönohjaimen ja selaimen mukaan).

Lisätietoja: [Ulkoasu: akselinuolet ja reunaviivat](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Mitat tai kahvat peittävät pienen osani. Miten piilotan ne?

[[Q]] piilottaa mitat ja [[Shift+Q]] valinnan ympärillä olevat kahvat; sama näppäin tuo ne takaisin. Nuolinäppäimet ja vetäminen toimivat edelleen, ja [[V]]-näppäintä pitämällä näet hetken kaiken. Jos haluat piilottaa enemmän, kuten ruudukon tai apuviivat, käytä näkymäpalkin valintaa {{ui:detail.title}}.

Lisätietoja: [Yksityiskohtaisuus](chapter:view-and-workplane#yksityiskohtaisuus)

### Miten siirrän muotoa nuolinäppäimillä pystysuunnassa ylös tai alas?

Valitse muoto ja paina [[Ctrl]]+[[↑]] tai [[Ctrl]]+[[↓]] (Macilla [[Cmd]]) nostaaksesi tai laskeaksesi sitä näkymästä riippumatta. Perusalustalla se liikkuu suoraan ylös ja alas; asettamallasi työtasolla liike kulkee kohtisuorassa kyseistä työtasoa vastaan. Ilman [[Ctrl]]-näppäintä nuolinäppäimet siirtävät muotoa työtasolla ja seuraavat näkymää: [[↑]] siirtää aina poispäin sinusta. Ylhäältä katsottuna (näkymäkuutio vasemmassa yläkulmassa, ”Ylä”) ne vastaavat tarkalleen näytön suuntia.

Lisätietoja: [Siirtäminen näppäimistöllä](chapter:shapes#siirtaeminen-naeppaeimistoellae)

### Voinko siirtää työkalupaneelit tai valikot toiselle näytölle?

Et. Koska layerling toimii selaimessa eikä erillisenä työpöytäsovelluksena, selaimet eivät salli paneelien vetämistä selainikkunan ulkopuolelle toiselle näytölle ja rajoittavat ponnahdus- ja lisäikkunoita väärinkäytösten vuoksi – lisäksi jokainen selain käsittelee niitä eri tavalla. Interaktiivisten valikoiden siirtäminen erillisiin selainikkunoihin rikkoisi myös muotojen vetämisen työtasolle, veisi näppäimistöfokuksen pikanäppäimiltä ja aiheuttaisi selainkohtaisia virheitä. Kahdella näytöllä voit käyttää näkymäpalkin {{ui:camera.secondView}}-painiketta, joka avaa mallistasi toisen 3D-näkymän omaan ikkunaansa; pääikkunan sisällä työkalupaneeleja voi siirtää vapaasti tai pienentää, jotta työtasolle jää tilaa.

Lisätietoja: [Toinen näkymä omassa ikkunassaan](chapter:view-and-workplane#toinen-naekymae-omassa-ikkunassaan)

## Tekoäly

### Mikä on helpoin tapa ottaa tekoäly käyttöön?

Anna tietokoneellasi toimivalle tekoälylle osoite `https://github.com/henmedia/layerling` ja pyydä sitä asentamaan layerling ja sen MCP-palvelin puolestasi. Tähän tarvitaan jokin sopiva ohjelma, kuten Claude-sovelluksen Code-välilehti, Claude Code, Codex, Antigravity tai Grok Build. Oppaasta löydät myös vaiheittaiset ohjeet Windowsille ja Macille.

Lisätietoja: [Vaihe vaiheelta aloittelijoille](chapter:ai-with-mcp#step-by-step-for-beginners)

### Miksi tekoäly ei tavoita sivustoa layerling.com?

Silta tekoälyn ja editorin välillä on käytettävissä vain omalla tietokoneellasi ajettavassa layerling-versiossa. Sivustolla layerling.com se on aina pois päältä, eikä selaimessa toimiva keskustelu voi asentaa mitään. Tekoäly tarvitsee siis paikallisesti käynnistetyn layerling-ohjelman sekä MCP-protokollaa tukevan ohjelman.

Lisätietoja: [Käyttöönotto](chapter:ai-with-mcp#setting-up)

### Onko asennettu sovellus paikallinen kopio?

Ei, jos asensit sen osoitteesta layerling.com: kyseessä on edelleen layerling.com omassa ikkunassaan, vaikka se käynnistyykin myös ilman verkkoyhteyttä. Paikallisessa kopiossa tietokoneellasi pyörii pieni palvelin, jonka kautta tekoäly keskustelee editorin kanssa MCP:n avulla; verkkosovelluksessa tällaista palvelinta ei ole. Pika-aloituksen jälkeen oma kopiosi toimii osoitteessa `http://127.0.0.1:3000/`.

Lisätietoja: [Käyttöönotto](chapter:ai-with-mcp#setting-up)

### Mikä tekoäly toimii, ja mitä se maksaa?

Mikä tahansa MCP-protokollaa tukeva ohjelma; oppaassa käsitellään Claude, Codex, Antigravity ja Grok Build. Verkkosivulla tai puhelinsovelluksessa toimiva chat ei tavoita layerling-ohjelmaa, koska se ei voi käynnistää mitään tietokoneellasi. Itse layerling ei maksa mitään. Tekoälyn hinta riippuu sen tarjoajasta: esimerkiksi Claude-sovelluksen Code-välilehti kuuluu maksullisiin Claude-tilauksiin.

Lisätietoja: [Käyttöönotto](chapter:ai-with-mcp#setting-up)

### Gemini CLI ei enää toimi – mitä nyt?

Kesäkuusta 2026 alkaen Google ei enää salli henkilökohtaisten tilien käyttää Gemini CLI:tä. Käytä sen sijaan Google Antigravity -sovellusta tai sen komentorivityökalua `agy`: se löytää layerling-taidon projektikansiosta itsestään, ja MCP-palvelin lisätään sen yleisiin asetuksiin.

Lisätietoja: [Antigravity](chapter:ai-with-mcp#antigravity)

### Miten oma paikallinen kopioni saa päivitykset?

Jos käynnistät sen pikakuvakkeesta ”Start layerling”, se hakee uusimman version jokaisella käynnistyskerralla, MCP-palvelin mukaan lukien. Jos se on käynnistetty muulla tavalla, esimerkiksi tekoälyn toimesta komennolla `npm run dev`, se pysyy sellaisenaan: käynnistä se jatkossa pikakuvakkeesta tai pyydä tekoälyä päivittämään layerling (`git pull` ja `npm install`) ja käynnistämään se uudelleen. Käynnistä myös tekoälyasiakasohjelma sen jälkeen uudelleen, jotta se näkee uudet työkalut. Kun layerling on vielä käynnissä, pikakuvake vain avaa sen uudelleen: sulje ensin ”layerling server” -ikkuna. Pikakuvakkeen avaama ikkuna kertoo, päivittikö se vai miksi päivitys ohitettiin, esimerkiksi jos kansion tiedostoja oli muutettu. Jos haluat pitää nykyisen version etkä päivittää sitä, luo layerling-kansioon tyhjä tiedosto nimeltä no-update.txt; poista se, kun haluat taas päivityksiä. Julkaisutiedotteiden zip-tiedostoa et tarvitse.

Lisätietoja: [Käyttöönotto](chapter:ai-with-mcp#setting-up)

### Mitä tietoja tekoälyn tarjoajalle lähetetään?

Ne tiedot, jotka tekoäly lukee: avoinna olevan suunnitelman kohteet ja näkymästä otetut kuvat. Ne lähetetään tekoälyohjelmasi tarjoajalle samalla tavalla kuin kaikki muu sinne kirjoittamasi. Itse silta toimii tietokoneellasi, eikä ilman tekoälyä mikään poistu sieltä.

Lisätietoja: [Mitä tekoäly osaa tehdä](chapter:ai-with-mcp#what-the-ai-can-do)

## Muisti, nopeus ja historia

### Miksi layerling hidastuu STL-tiedostoni kanssa?

STL on kolmioverkko, ja hyvin suuri verkko hidastaa editoria, kuluttaa paljon muistia ja tekee tallentamisesta hidasta. layerling varoittaa tästä tuonnin jälkeen, kun yhdessä verkossa on vähintään 400 000 kolmiota tai koko suunnitelmassa miljoona kolmiota. Yksinkertaista verkko ensin, tuo vain tarvitsemasi osat tai rakenna osa layerling-ohjelman omista muodoista.

Lisätietoja: [Suuret verkot](chapter:files-and-saving#large-meshes)

### Miksi pintakuviot kestävät kauan tai hidastavat mallia?

{{ui:inspector.surfaceTexture}} jakaa kappaleen tiheäksi kolmioverkoksi (jopa 600 000 kolmiota), ja jokainen kumoamisaskel säilyttää kopiosta version muistissa. Lisää kuvio vain näkyville pinnoille työkalulla {{ui:inspector.surfaceFacesPick}} (muut pinnat säilyttävät vain vähän kolmioita), käytä harvempaa arvoa {{ui:inspector.surfaceSpacing}} tai pienempää arvoa {{ui:inspector.surfaceDetail}}, ja lisää pintakuvio vasta viimeiseksi leikkausten ja pyöristysten jälkeen. Ota asetuksista käyttöön {{ui:workspace.fastMode}}, jotta 3D-näkymä pysyy sujuvana.

Lisätietoja: [Pintakuviointi](chapter:shapes#pintakuviointi)

### Miksi historiastani puuttuu vaiheita?

Kaksi asiaa lyhentää sitä. Asetus {{ui:workspace.savedHistory}} säilyttää 100 vaihetta suunnitelmaa kohden, ellet muuta sitä, ja vanhemmat pudotetaan pois. Lisäksi kun suunnitelma on liian suuri tallennettavaksi koko historiansa kanssa, layerling tallentaa siitä ensin puolet vaiheista, sitten jälleen puolet, ja ilmoittaa tästä sinulle. Itse suunnitelma tallentuu aina kokonaisena.

Lisätietoja: [Tallennettu historia](chapter:view-and-workplane#saved-history)

### Mitä teen, kun selaimen tallennustila on täynnä?

Älä sulje äläkä lataa välilehteä uudelleen: uusimmat muutoksesi ovat vain siellä. Ota ensin kopio viemällä suunnitelma .lyl-tiedostona. Editorin punaisessa ilmoituksessa on tätä varten painike {{ui:notice.designNotSavedSaveCopy}}: se lataa suunnitelman sellaisena kuin se on nyt, ilman historiaa, ja se toimii myös, kun tallennustila on täynnä. Vapauta sitten tilaa: poista vaiheita historianäkymässä, poista tarpeettomat suunnitelmat tai varmuuskopioi ja poista ne.

Lisätietoja: [Omat suunnitelmat, oma varmuuskopio](chapter:files-and-saving#your-designs-your-backup)

### Suunnitelma ei tallennu, vaikka tallennustila on lähes tyhjä. Mitä nyt?

Usein selain on asetettu poistamaan sivustojen tiedot suljettaessa: silloin se antaa sivustolle layerling.com vain noin 300 MB, vaikka se ilmoittaa paljon enemmän vapaata tilaa, kieltäytyy tallentamasta tuon rajan täyttyessä ja saattaa myös poistaa suunnitelmasi kaikkien ikkunoiden sulkeutuessa. Ota suunnitelmasi ensin talteen: tämä suunnitelma viemällä se .lyl-tiedostona ja muut aloitussivun toiminnolla {{ui:dashboard.backupAll}}. Salli sitten sivustojen tallentaa tietoja laitteellesi (Chromessa kohdasta `chrome://settings/content/siteData`; tämä koskee myös asennettua sovellusta). Vain jos se ei ollut syynä, poista sivuston layerling.com tiedot selaimen asetuksista (Chromessa kohdasta `chrome://settings/content/all`), avaa layerling uudelleen ja tuo kaikki takaisin toiminnolla {{ui:dashboard.restoreBackup}}. Jos ilmoitus palaa, tarkista, paljonko kiintolevyllä on vapaata tilaa. Punaisen ilmoituksen voi pienentää kapeaksi kaistaksi oikean yläkulman nuolella ja siirtää otsikkopalkista.

Lisätietoja: [Omat suunnitelmat, oma varmuuskopio](chapter:files-and-saving#your-designs-your-backup)

### Kuinka suuri suunnitelma voi olla?

Yhtä yksittäistä rajaa ei ole; se riippuu siitä, missä suunnitelmaa säilytetään. Selaimessa rajan asettaa selain, ei layerling: Chrome ja Edge sallivat sivuston käyttää enintään 60 % levystä, eli yleensä monta gigatavua kaikille suunnitelmillesi yhteensä. Yksi suunnitelma .lyl-tiedostona tai yhtenä kokonaisuutena tallennettuna voi olla pakattuna enintään 512 MB ja purettuna 1 GB, ja yksittäinen tuotu verkko enintään noin 3,3 miljoonaa kolmiota. Omalla palvelimella palvelintallennustilassa raja on 512 MB suunnitelmaa kohden. Suunnitelmaa kasvattaa eniten sen historia, sillä jokainen vaihe säilyttää verkkonsa. Ikkunan alareunan keskellä oleva pieni palkki näyttää, kuinka lähellä suunnitelmasi on sitä: se täyttyy vihreästä keltaisen ja oranssin kautta punaiseen, osoittamalla näet historian koon ja selaimen tallennustilan täyttöasteen, ja napsautus avaa historian vaiheet kokoineen.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### Suunnitelmani on liian suuri tallennettavaksi. Mitä nyt?

Sen historia ja verkot vievät yhdessä liikaa tilaa. Raja on 64 MB projektin tiedoille selväkielisenä tekstinä ennen pakkaamista; kyse ei ole tiedoston koosta levyllä, joka voi olla pakattuna enintään 512 MB. Teksti on luettava selainvälilehteen yhtenä kokonaisuutena ja muutettava olioiksi, mikä vie muistia moninkertaisesti kokoonsa nähden, ja yksittäinen välilehti saa käyttöönsä vain muutaman gigatavun riippumatta siitä, kuinka paljon tietokoneessa on RAM-muistia. layerling on jo kokeillut tallentamista pienemmällä määrällä historiavaiheita ennen kuin se ilmoittaa tästä. Poista historia historianäkymässä, yksinkertaista raskaimmat tuodut verkot tai tallenna .lyl-tiedosto pelkästä nykyisestä tilasta. Editorissa näkyvässä punaisessa ilmoituksessa on suoraan painike {{ui:historyView.delete}}, joten sinun ei tarvitse avata historianäkymää sitä varten. Jos viesti kertoo, että yksi kohde on liian suuri, yksittäinen verkko tai tuotu tiedosto ylittää projektitiedoston enimmäiskoon: silloin historia ei ole tiellä, vaan vain kyseisen verkon yksinkertaistaminen tai kohteen poistaminen auttaa.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on) ja [Tuodun verkon yksinkertaistaminen](chapter:files-and-saving#simplifying-an-imported-mesh)

### Selaimen muisti on loppunut. Mikä auttaa?

Näin käy miljoonien kolmioiden verkoilla, kun yksi vaihe vaatii enemmän muistia kuin selainvälilehdelle on varattu. Vähennä tuotujen verkkojen kolmioita työkalulla {{ui:editor.tool.simplify}}, sulje muut välilehdet ja yritä uudelleen. Lyhyempi historia auttaa myös, jos muisti loppuu tallennettaessa. Editorin punainen ilmoitus tarjoaa sitä varten painikkeen {{ui:historyView.delete}}.

Lisätietoja: [Suuret verkot](chapter:files-and-saving#large-meshes)

### Suunnitelma avautuu hyvin hitaasti tai ei lainkaan. Mitä voin tehdä?

Useimmiten sen kumoamisaskelten historia on kasvanut hyvin suureksi. Aloitussivun suunnitelmavalikon toiminto {{ui:dashboard.openWithoutHistory}} lukee vain nykyisen tilan; se poistaa aiemmat vaiheet pysyvästi, joten varmuuskopioi suunnitelma ensin, jos haluat säilyttää ne. Varmuuskopioista löytyvä aiempi versio avautuu uutena suunnitelmana.

Lisätietoja: [Varmuuskopiointi ja jakaminen](chapter:files-and-saving#backing-up-and-passing-on)

### layerling nykii. Mitkä asetukset auttavat?

Asetusten valinta {{ui:workspace.fastMode}} kytkee pois varjot, kaikkien kappaleiden särmäviivat ja kameran hitausliikkeen sekä piirtää näkymän vain näytön tarkkuudella. Tarkista, että selain käyttää näytönohjainta: sivulla `chrome://gpu` tai `edge://gpu` tulisi WebGL:n kohdalla lukea ”Hardware accelerated”. Suuret tuodut verkot ovat toinen yleinen syy.

Lisätietoja: [Kun layerling tuntuu hitaalta](chapter:view-and-workplane#when-layerling-feels-slow)

### Editori pysähtyy tai laskee pitkään. Odottaisinko vai lataisinko sivun uudelleen?

Odota ensin. Leikkaukset, ryhmät ja särmäkäsittelyt lasketaan taustalla, ja niiden aikana näkyy ilmoitus {{ui:status.computing}}; pitkät työt, kuten ontoksi kovertaminen, pysähtyvät itsestään ilmoituksen kera eivätkä muuta mitään. Jos CAD-ydin piti käynnistää uudelleen, viesti kertoo siitä, eikä sivua tarvitse ladata uudelleen. Uudelleenlataus on turvallista, sillä jokainen muutos tallentuu itsestään – yhtä poikkeusta lukuun ottamatta: jos punainen ilmoitus {{ui:notice.designNotSavedTitle}} on näkyvissä, vie ensin .lyl-tiedosto.

Lisätietoja: [Kun layerling tuntuu hitaalta](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling sanoo, ettei osaa siitä voitu ladata. Mitä nyt?

Jokin ohjelman tiedosto ei tullut perille, tai sen kopio tietokoneellasi on vioittunut. Tallennetut suunnitelmasi ovat kunnossa. Palaa aloitussivulle internetyhteyden ollessa päällä ja avaa suunnitelma uudelleen: layerling hakee silloin vioittuneen tiedoston itse palvelimelta. Jos ilmoitus ei katoa, sulje layerling kokonaan ja käynnistä se uudelleen muutaman minuutin kuluttua. Älä tyhjennä selaimen tietoja tämän takia: se poistaisi myös suunnitelmasi.

Lisätietoja: [Päivitykset](chapter:offline-and-install#updates)

### 3D-näkymä jää tyhjäksi tai ilmoitus sanoo, ettei se käynnistynyt. Mitä nyt?

Selain ei pystynyt käynnistämään WebGL:ää, joka piirtää 3D-näkymän. Syy on selaimessa tai näytönohjaimen ajurissa, ei suunnitelmassasi, eivätkä tallennetut suunnitelmasi poistu. Sulje muut 3D-sisältöä sisältävät välilehdet ja käynnistä selain uudelleen, ota laitteistokiihdytys käyttöön, salli WebGL jos tietosuoja-asetus tai laajennus estää sen, ja päivitä selain sekä näytönohjainajuri. Toisen selaimen kokeileminen on nopea testi.

Lisätietoja: [Kun layerling tuntuu hitaalta](chapter:view-and-workplane#when-layerling-feels-slow)

## Tuodut mallit

### Siirryn toisesta CAD-ohjelmasta: mitä tiedostomuotoja voin tuoda ja mitä mukana tulee?

Tuo STEP aina kun CAD-ohjelmasi vie sitä: STEP tuo tarkan CAD-geometrian (pyöristykset, viisteet ja kaarevat pinnat toimivat suoraan), osien nimet, värit ja kokoonpanot sisäkkäisinä nippuina. STL, OBJ ja 3MF tulevat kolmioverkkoina (3MF ja OBJ `.mtl`- tai ZIP-tiedostonsa kanssa säilyttävät värit, ja viipalointiohjelmassa maalatut 3MF-pinnat säilyvät); käytä teknisille verkoille {{ui:editor.tool.makeExact}} tarkkojen pintojen palauttamiseen. 2D-ääriviivoissa DXF tuo suljetut muodot 4 mm korkeina erillisine reikineen ja aitoine kaarineen, SVG tulee muokattavana 4 mm luonnoskappaleena, ja PNG/JPG-kuvat jäljennetään luonnoksiksi.

Lisätietoja: [Tuonti](chapter:files-and-saving#tuonti)

### ”Yksinkertaista verkko” vai ”Tee tarkaksi”: kumpi valitaan?

Työkalu {{ui:editor.tool.simplify}} säilyttää osan kolmioista, jolloin raskas malli kevenee; se pysyy kuitenkin verkkona. Työkalu {{ui:editor.tool.makeExact}} rakentaa tasoista, sylintereistä, kartioista ja palloista koostuvan mallin uudelleen aidoksi CAD-kappaleeksi, jolloin pyöristykset ja viisteet seuraavat puhtaita särmiä ja STEP-vienti sisältää aidot pinnat. Se käsittelee enintään 400 000 kolmiota; hahmot tai 3D-skannaukset jäävät verkoiksi. Suurelle tekniselle osalle: yksinkertaista ensin niin, että valinta {{ui:simplify.keepEdges}} on päällä, ja tee siitä sitten tarkka.

Lisätietoja: [Tuodun verkon yksinkertaistaminen](chapter:files-and-saving#simplifying-an-imported-mesh) ja [Tuodun verkon muuttaminen tarkaksi](chapter:files-and-saving#making-an-imported-mesh-exact)

### Verkossani on liikaa kolmioita leikattavaksi. Onko raja kiinteä?

Ei. 250 000 kolmiota on vain oletusarvo tuotujen verkkojen leikkaamiselle, jotta hitaammat tietokoneet eivät jumiudu. Tallenna suunnitelmasi ja napsauta sitten viestissä painiketta, joka nostaa rajan; ryhmittelyn jälkeen se ryhmittelee heti uudelleen. Voit myös säätää kohtaa {{ui:workspace.booleanTriangleLimit}} itse asetuksissa kohdassa {{ui:workspace.appearance}}, enintään 5 miljoonaan. Nopealla tietokoneella reikä 600 000 kolmion verkkoon vie muutaman sekunnin; 2 miljoonalla se voi viedä 20 sekuntia tai enemmän ja useita gigatavuja muistia. Jos se on tietokoneellesi liikaa, kevennä verkkoa ensin toiminnolla {{ui:editor.tool.simplify}}.

Usein ryhmittelyä ei tarvita lainkaan: ryhmittämättä jätetty reikä leikataan viennissä jokaisesta kappaleesta erikseen. Se on nopeampaa, ja monivärinen malli, kuten litofania, säilyttää värikerroksensa, jotka ryhmittely yhdistäisi yhdeksi kappaleeksi. Jos vienti kestää silti kauan ja kappaleet vain koskettavat toisiaan, valitse vienti-ikkunassa {{ui:export.keepOverlaps}}.

Lisätietoja: [Tuodun verkon yksinkertaistaminen](chapter:files-and-saving#simplifying-an-imported-mesh)

### Miksi leikkaus epäonnistuu tai verkko on ”ei vesitiivis”?

Kappaletta voi leikata vain, kun sen pinta on suljettu. Jos tuodussa verkossa on aukkoja, layerling ilmoittaa osan nimen ja avointen särmien määrän ja jättää sen pois. Pienet reiät se sulkee itse; suuremmat on korjattava ohjelmassa, josta malli on peräisin, tai verkonkorjaustyökalulla. Tulostustarkistus näyttää, mikä kappale on avoin.

Lisätietoja: [Tulostuksen tarkistaminen](chapter:printing#checking-the-print)

### Miten tuon SVG-tiedoston oikein?

SVG tuodaan 4 mm korkeana luonnoskappaleena, jonka pisteitä voi muokata luonnostilassa. Kirjoita leveys millimetreinä tuonti-ikkunaan ennen tuontia; ilman lukua se säilyttää oman kokonsa. Itsensä leikkaava ääriviiva tuodaan niin, että siihen jää aukko kohtaan, jossa se peittää itsensä, kuten yhdellä vedolla piirretyn viisisakaraisen tähden keskelle; muoto, josta ei voi rakentaa kiinteää kappaletta, jätetään pois ja lasketaan. Yhdistä silloin osat ja sulje ääriviivat piirto-ohjelmassa ja tuo tiedosto uudelleen. Jos ääriviivoista ei pystytä rakentamaan tarkkaa kappaletta, SVG tuodaan verkkona, ja editori ilmoittaa siitä: verkossa ei ole täyttöasetuksia eikä toimintoa {{ui:nameTag.makeLayers}}. Muunna teksti ensin poluiksi piirto-ohjelmassa: tekstinä säilyneitä kirjaimia ei lueta.

Lisätietoja: [Tuonti](chapter:files-and-saving#importing)

### Miten saan monivärisen SVG-kuvan ääriviivan tai siluetin?

Monivärinen SVG tuodaan yhtenä kappaleena kutakin väriä kohden, joten sen täyttöä ei voi asettaa kaikille osille kerralla. Valitse kaikki osat ja napsauta näkymäpalkissa painiketta {{ui:camera.sketchFromOutline}}: niiden yhdistetystä ylhäältä nähdystä ääriviivasta syntyy yksi uusi luonnos, ja {{ui:sketch.finishSketch}} tekee siitä kappaleen. Ominaisuuksissa valinta {{ui:prop.sketchSilhouette}} jättää reiät pois, ja asetuksen {{ui:prop.sketchFill}} arvo {{ui:prop.sketchFill.outside}} muuttaa sen ulkoviivaksi. Väriosat pysyvät ennallaan.

Lisätietoja: [Täyttö ja siluetti](chapter:sketches#fill-and-silhouette)

### Miten teen ontosta tuodusta mallista umpinaisen?

Malli, joka on viety seinämän ja tyhjän sisätilan kanssa, koostuu kahdesta pinnasta: ulommasta ja sisemmästä kuoresta. Ne kuuluvat yhteen, joten {{ui:inspector.separateParts}} ei erota niitä toisistaan. Aseta mallin sisään yksinkertainen muoto, kuten laatikko tai pallo, niin että se peittää koko tyhjän sisätilan työntymättä ulos seinämästä, valitse molemmat ja napsauta {{ui:editor.tool.group}}: malli on silloin umpinainen.

Lisätietoja: [Ryhmittely](chapter:solids-and-holes#ryhmittely)

### Voinko tasoittaa verkkoa tai siirtää yksittäisiä pisteitä?

Et. layerling on tehty tarkoille kappaleille, joten siinä ei ole työkalua pinnan tasoittamiseen tai muovailuun eikä yksittäisten pisteiden vetämiseen. Tasoita skannaus tai hahmo MeshLabissa tai Blenderissä ennen tuontia. Yksittäisen kohdan voi silti korjata täällä: {{ui:editor.tool.deleteFace}} poistaa kohouman tai pyöristyksen kappaleesta, jolla on tarkat pinnat, {{ui:faceTool.title}} työntää tasaisen pinnan ulos tai sisään, ja {{ui:editor.tool.hull}} kahden pienen laatikon yli, yksi askelman kummallakin puolella, täyttää askelman. Ulos jäävän osan leikkaat pois muodolla, jonka asetus on {{ui:inspector.hole}}.

Lisätietoja: [Pintojen poistaminen](chapter:edges-and-hollowing#deleting-faces) ja [Pinnan työntäminen ulos tai sisään](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Pyöristykset ja viisteet

### Miten pyöristän laatikon tai levyn kulmat?

Uutta osaa varten ota ryhmästä {{ui:library.section.basic}} muoto {{ui:shape.roundedBox}} tai muoto {{ui:shape.box}}, josta tulee sellainen heti kun pyöristät sitä. Ominaisuuksien kenttä {{ui:prop.cornerFillet}} – tai mallissa oleva piste – määrittää neljän pystykulman säteen, ja kulmat pysyvät pyöreinä myös kokoa muutettaessa. {{ui:prop.topBottomFillet}} pyöristää myös ylä- ja alareunat; jätä se arvoon 0 tasaista levyä varten. Jos kappale on jo olemassa, valitse se, napsauta työkalua {{ui:editor.tool.fillet}} ja sitten painiketta {{ui:edge.verticalEdges}}, aseta koko ja napsauta {{ui:edge.apply}}.

Lisätietoja: [Särmien viistäminen ja pyöristäminen](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Miksi pyöristystä ei voi tehdä?

Useimmiten se on liian suuri kyseiseen kohtaan: se törmäisi viereisiin pintoihin tai särmä kaartuu sädettä jyrkemmin. Yksi tai kaksi millimetriä pienempi säde auttaa usein, ja terävissä kulmissa pyöristys vaatii enemmän tilaa kuin säteen lukema antaa ymmärtää. Jos särmiä ei voi pyöristää yhdellä kertaa, valitse vähemmän särmiä kerrallaan; tiellä oleva särmä piirretään punaisella. Toiminto {{ui:edge.findLargest}} etsii sopivan koon puolestasi.

Ulkoreunoille on myös kiertotie: tee samankokoinen ja samanmuotoinen yksinkertainen kappale, kuten laatikko tai kapseli, viistä tai pyöristä se, aseta se tarkasti osasi päälle, valitse molemmat ja napsauta työkalua {{ui:editor.tool.intersect}}. Vain kappaleiden yhteinen osa jää jäljelle, joten osasi saa samat reunat. Tämä voi vain poistaa materiaalia.

Lisätietoja: [Särmien viistäminen ja pyöristäminen](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Miksi pyöristykseni katosivat luonnoksen muokkauksen jälkeen?

Jos muutat luonnosta toiminnolla {{ui:inspector.editSketch}}, kappale rakennetaan uudelleen ja se saa uudet särmät. layerling asettaa pyöristykset ja viisteet uudelleen niille särmille, jotka sijaitsevat samoissa paikoissa kuin vanhat, kunhan kappaleessa on yhtä monta särmää kuin ennenkin. Jos kulmia on yksi enemmän tai vähemmän, ne jätetään pois ja ilmoitus kertoo kuinka monta. Kumoaminen tuo kaiken takaisin.

Lisätietoja: [Kappaleen tekeminen luonnoksesta](chapter:sketches#making-a-body-from-it)

### Miksi en voi valita joitakin tuodun mallin särmiä?

STL, OBJ ja 3MF tuovat mukanaan vain kolmioita, ja särmätyökalut toimivat enintään 4 000 kolmion verkoilla. Työkalu {{ui:editor.tool.makeExact}} muuttaa teknisen osan aidoksi CAD-kappaleeksi, jossa reiällä on yksi yhtenäinen pyöreä reuna, jota pyöristys pystyy seuraamaan. STEP-tiedosto tuo tarkan geometrian mukanaan alusta alkaen.

Lisätietoja: [Tuodun verkon muuttaminen tarkaksi](chapter:files-and-saving#making-an-imported-mesh-exact)

### Miten viistän tai pyöristän aukkojen reunat kappaleessa, jossa on pintakuviointi tai tiheä verkko?

{{ui:inspector.surfaceTexture}} muuttaa muodon tiheäksi kolmioverkoksi yli työkalujen {{ui:editor.tool.chamfer}} ja {{ui:editor.tool.fillet}} 4 000 kolmion rajan, ja {{ui:editor.tool.simplify}} 4 000 kolmioon pilaisi hienot urat tai kuviot. Lisää pintakuviointi sen sijaan vasta viimeisenä: pura ryhmä, palauta sileä tarkka muoto napsauttamalla {{ui:inspector.surfaceRemove}} ([[Alt+X]]), ryhmittele se reikien kanssa, viistä tai pyöristä reunat työkaluilla {{ui:editor.tool.chamfer}} tai {{ui:editor.tool.fillet}} ja lisää {{ui:inspector.surfaceTexture}} lopuksi (jätä {{ui:inspector.surfaceInside}} pois päältä tai valitse {{ui:inspector.surfaceFacesPick}} -toiminnolla vain ulkoseinät). Tuodussa STL-verkossa aseta {{ui:shape.cylinder}} reikänä aukon yläpinnan tasalle viisteen korkuisena, kytke {{ui:inspector.taper}} -kohdasta {{ui:inspector.keepProportions}} päälle, aseta {{ui:prop.topWidth}} kahta viistettä leveämmäksi kuin {{ui:prop.bottomWidth}} ja ryhmittele leikataksesi 45° viisteen suoraan verkkoon.

Lisätietoja: [Pintakuviointi](chapter:shapes#pintakuviointi) ja [Särmien viistäminen ja pyöristäminen](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Ryhmät, reiät ja mitat

### Miksi reiät venyvät soikeiksi, kun venytän ryhmää?

Ryhmän koon muuttaminen venyttää kaikkea sen sisällä ikään kuin kappale olisi piirretty kumille. Valitse ryhmän asetuksissa kohdassa {{ui:inspector.groupResize}} vaihtoehto {{ui:inspector.groupResizeKeepParts}}: ryhmän poikki ulottuvat osat venyvät, mutta reiät ja pienet osat säilyttävät kokonsa ja etäisyytensä lähempään reunaan.

Lisätietoja: [Ryhmän koon muuttaminen: reikien ja pienten osien säilyttäminen](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Miksi lohenpyrstöni suurenee, kun teen siitä reiän?

Jotta toinen puolisko liukuu sisään: reikänä {{ui:shape.dovetail}} kasvaa joka sivulta asetuksen {{ui:prop.dovetailClearance}} verran, aluksi 0,2 mm. Näytetty leveys ja pituus ovat edelleen kiinteän kappaleen mitat. Sama koskee muotoa {{ui:shape.profileBar}}. Jos tarvitset vain puolisuunnikkaan, aseta {{ui:prop.dovetailClearance}} arvoon 0, niin reikä on täsmälleen kiinteän kappaleen kokoinen. Jos osa on ryhmässä, avaa ryhmä valinnalla {{ui:group.edit}} ja valitse osa.

Lisätietoja: [Lohenpyrstö](chapter:threads-and-mechanics#lohenpyrstoe)

### Miten käännän lohenpyrstöliitokset, kun jaan osan?

Lohenpyrstön asetuksissa, ei tasolla: kun {{ui:split.connectors.dovetail}} on valittu, kytke {{ui:split.dovetailAutoTurn}} pois ja aseta {{ui:split.dovetailTurn}}. 0 ohjaa kielekkeet pituussuuntaan, 90 poikittain, ja väliin jäävä kulma kääntää niitä sen verran. {{ui:split.connectorCount}} määrää, montako kielekettä on vierekkäin. Koko suunnitelman kääntäminen ei auta, koska automaattinen suunta seuraa leikkauspintaa.

Lisää: [Jakaminen](chapter:solids-and-holes#jakaminen)

### Miksi kierteeni pysyy samankokoisena, kun suurennan ryhmää?

Levyssä oleva kierre tai kierre ilman ympäröivää pyöreää seinämää säilyttää kokonsa, jotta ruuvi sopii edelleen. Pyöreän kappaleen, kuten purkin tai kannen, seinämällä oleva kierre kasvaa halkaisijaltaan mukana, kun suurennat ryhmää yhtä paljon molempiin akselin poikittaissuuntiin. Sen nousu pysyy samana. Muuta molempien puoliskojen (purkin ja kannen) kokoa samalla tavalla, jotta ne sopivat yhä yhteen. Jos haluat asettaa halkaisijan itse, avaa ryhmä tai pura se, valitse kierre ja kirjoita halkaisija. Myös ohueen pyöreään renkaaseen suoraan leikattu kierteitetty reikä, jolla ei ole omaa porausta, kasvaa renkaan mukana.

Lisätietoja: [Ryhmän koon muuttaminen: reikien ja pienten osien säilyttäminen](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Miksi kierteitetty reikäni on pienempi kuin kirjoittamani mitta?

Näkymässä kierteitetyn reiän kohdalla näkyvä leveys sisältää suuaukon viisteen, joka on leveämpi kuin itse kierre. Jos kirjoitat siihen 97,5 mm, kierteestä, jonka nousu on 2 mm, tulee noin 95,3 mm, ja myös nousu muuttuu hieman. Kirjoita mitta sen sijaan ominaisuuspaneelin kenttään {{ui:prop.diameter}} sekä reiälle että siihen sopivalle pultille, ja anna molemmille sama arvo kentässä {{ui:prop.pitch}}. Kentän {{ui:prop.clearance}} arvo lisätään silloin reikään ja tekee siitä leveämmän, ei koskaan kapeampaa. Kierteen kärkien välistä mitattuna jokainen kierteitetty reikä on halkaisijaansa kapeampi. Jos reikä on toisesta päästä kapeampi kuin toisesta, kierre on kartiomainen. Usein se on jäänyt NPT-putkikoosta, jonka mittoja on muutettu myöhemmin. Napsauta ominaisuuksissa {{ui:inspector.threadMakeStraight}} sekä reiälle että pultille. {{ui:prop.clearance}} vaikuttaa vain tyyppiin {{ui:thread.bore}}: reikänä käytetyllä tyypillä {{ui:thread.rod}} ei ole välystä. Kentän {{ui:prop.diameter}} alla oleva rivi näyttää molemmat leveydet, ja {{ui:thread.counterpart}} lisää sopivan osan välyksineen.

Lisätietoja: [Kierteet 3D-tulostukseen](chapter:threads-and-mechanics#threads-for-3d-printing)

### Miksi sylinterini pysyy pyöreänä, kun vedän yhdestä reunasta?

Sylinterillä on yksi halkaisija, joten jokainen kahva muuttaa molempia puolia yhdessä riippumatta siitä, onko valinta {{ui:inspector.keepProportions}} päällä vai pois. Jos haluat soikion, valitse sylinteri ja napsauta sen ominaisuuksissa painiketta {{ui:inspector.makeEllipse}}: siitä tulee muoto {{ui:shape.ellipse}}, sama kappale, jonka pituuden ja leveyden voit asettaa erikseen. Jos sylinterissä on viiste, pyöristys tai seinämä, jos se on ympärille kierretty, palaksi leikattu tai ryhmitetty tai jos se on jo muutettu verkoksi, sitä ei voi muuttaa näin; käytä sellaisissa tapauksissa muotoa {{ui:shape.ellipse}} alusta alkaen.

Lisätietoja: [Muodon asetukset](chapter:shapes#the-shape-s-settings)

### Osani koko muuttuu, kun pyöritän hiiren rullaa. Miten estän sen?

Kun olet napsauttanut numerokenttää, hiiren rulla muuttaa sen lukua niin kauan kuin osoitin on kentän päällä, [[Ctrl]] pohjassa pienin askelin. Napsauta kirjoittamisen jälkeen tyhjää kohtaa, niin kenttä ei enää reagoi. Jos haluat suojata koon pysyvästi, valitse osa ja napsauta kilpeä asetusten yläreunassa ({{ui:contextMenu.lockShape}}) tai paina [[Ctrl]]+[[Shift]]+[[L]]: osaa voi yhä siirtää, kiertää ja ryhmitellä, mutta sen koko säilyy. Sama napsautus tai pikanäppäin avaa lukituksen. [[Ctrl]] (Macilla [[Cmd]]) ja hiiren rulla eivät zoomaa selainsivua missään editorin kohdassa; jos haluat zoomata itse sivua, käytä näppäimiä [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] ja [[Ctrl]]+[[0]].

Lisätietoja: [Valitseminen](chapter:select-and-arrange#selecting)

### Miksi ryhmittely epäonnistuu tai tulokseen jää rakoja?

Joko jokin osa ei ole suljettu, minkä ilmoitus nimeää, tai kaksi osaa melkein kohtaa toisensa koskettamatta kunnolla. Pura ryhmä, tasaa osat tarkasti tai muuta kokoa tai sijaintia hieman ja ryhmitä uudelleen. Hyvin tiheitä verkkoja, jotka ylittävät tuotujen verkkojen leikkausrajan, ei yhdistetä lainkaan.

Lisätietoja: [Ryhmittely](chapter:solids-and-holes#grouping)

### Miksi osa katosi, kun ryhmitin sen?

Ryhmässä reiät leikkaavat jokaista koskettamaansa kiinteää kappaletta. Myös reiän sisään kuuluva osa – esimerkiksi holkki porauksessa – leikkautuu pois, jos ryhmität kaiken yhdellä kertaa. Pura ryhmä yhdistelmällä [[Ctrl]]+[[Shift]]+[[G]], ryhmitä ensin kappale ja sen reiät keskenään, valitse sitten tuo ryhmä yhdessä sisäosan kanssa ja ryhmitä uudelleen. Ensimmäisen ryhmän reiät leikkaavat silloin vain siinä olevia osia.

Lisätietoja: [Ryhmittely](chapter:solids-and-holes#grouping)

### Miksi en voi purkaa ryhmää?

Ryhmä tai nippu on lukittu, tai sen muoto on lukittu (asetusten yläreunan lukko tai kilpi palaa, ja kahvojen vieressä näkyy lukko). Avaa lukitus painamalla [[Ctrl]]+[[L]] (tai [[Ctrl]]+[[Shift]]+[[L]] muotolukolle) tai napsauttamalla lukkoa tai kilpeä asetuksissa tai kohdeluettelossa; sen jälkeen {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) ja {{ui:inspector.separateParts}} toimivat taas.

Jos ryhmän jakaminen, skaalaaminen tai muokkaaminen estetään ja ilmoitus mainitsee sen sisällä olevan osan nimen, kyseisen osan muoto on lukittu (sen kilpi näkyy, kun avaat ryhmän kohdeluettelossa). Valitse ryhmä ja paina [[Ctrl]]+[[Shift]]+[[L]] tai napsauta sen kilpeä avataksesi ryhmän ja kaikki sen sisällä olevat muotolukitut osat kerralla.

Lisätietoja: [Ryhmittely](chapter:solids-and-holes#grouping)

### Miten muokkaan yhtä osaa ryhmän sisällä?

Valitse ryhmä ja paina [[E]], tai kaksoisnapsauta sitä. Osat näkyvät silloin erillisinä ja niitä voi muuttaa; lopettaminen rakentaa ryhmän uudelleen. Koko ryhmään tehdyt pyöristykset ja viisteet katoavat, kun ryhmä rakennetaan uudelleen.

Lisätietoja: [Ryhmän muokkaaminen](chapter:solids-and-holes#editing-a-group)

### Voinko linkittää kopiot niin, että yhden muuttaminen muuttaa kaikki?

Et, ja se on tarkoituksellista. layerlingissa työskentelet suoraan kappaleilla: näet sen, mitä sinulla on, eikä yhden osan muuttaminen koskaan muuta toista salaa. layerling ei ole parametrinen CAD-ohjelma eikä halua sellaiseksi. Osien väliset linkit herättäisivät kysymyksiä lähes jokaisessa työkalussa (reiät ryhmissä, peilaus, vain yhden kopion pyöristys, vienti), tekisivät layerlingista vaikeamman käyttää etenkin aloittelijoille, ja niiden rakentaminen ja ylläpito olisi hyvin työlästä. Jos haluat muuttaa monta kopiota kerralla, valitse ne kaikki: asetuksiin kirjoittamasi mitta koskee jokaista, ja jokainen pysyy paikallaan.

Lisätietoja: [Useiden osien muuttaminen kerralla](chapter:select-and-arrange#useiden-osien-muuttaminen-kerralla)

### Miksi suojattu alue ei toimi, kun muutan kappaleen kokoa kahvoista?

Suojattu alue toimii vain komennoilla, jotka skaalaavat tai muokkaavat kappaletta sen ympärillä: {{ui:scalePercent.title}} (napsauta kappaletta hiiren oikealla), venytys ja {{ui:inspector.deformKeepingZones}} kapenemiselle, kierrolle tai kallistukselle. Jos vedät kahvaa tai kirjoitat koon, layerling skaalaa koko kappaleen kuten aina, eikä alueella ole vaikutusta. Tarkista myös, että alue limittyy kappaleen kanssa ja että alueen ominaisuuksissa {{ui:inspector.keepShapeZone}} on valittuna.

Lisätietoja: [Skaalaaminen prosenteilla](chapter:select-and-arrange#skaalaaminen-prosenteilla)

### Miten saan yhden osan takaisin aiemmasta tilasta?

Avaa historianäkymä, siirrä liukusäädin tilaan, jossa osa vielä oli mukana, napsauta osaa ja valitse {{ui:historyView.bringBack}}. Kopio ilmestyy nykyiseen suunnitelmaan samanlaisena ja samaan paikkaan kuin aiemmin, ja sen nimessä näkyy kellonaika.

Lisätietoja: [Palaaminen taaksepäin: historianäkymä](chapter:select-and-arrange#looking-back-the-history-view)

### Miten täytän reiän, jota en enää tarvitse?

Jos reikä on yhä osa ryhmää, pura ryhmä komennolla {{ui:editor.tool.ungroup}}, poista reiän tekevä kappale ja ryhmittele loput uudelleen. Jos reikä kuuluu itse kappaleeseen, valitse kappale, napsauta työkalua {{ui:editor.tool.deleteFace}}, pidä näppäintä [[Shift]] pohjassa ja napsauta reiän sisällä, jotta sen koko seinämä valitaan, ja paina sitten [[Delete]]: ympäröivät pinnat sulkevat aukon. Kulmikkaassa reiässä napsauta jokaista seinämää ja pohjallisessa reiässä myös pohjaa. Tuotu STL-, OBJ- tai 3MF-tiedosto vaatii ensin työkalun {{ui:editor.tool.makeExact}}. Jos layerling ilmoittaa, ettei aukkoa voi sulkea, aseta oma kiinteä kappale reikään ja ryhmittele ne keskenään.

Lisätietoja: [Pintojen poistaminen](chapter:edges-and-hollowing#pintojen-poistaminen)

### Miten sijoitan reiän kolmion keskelle?

Työkalu {{ui:editor.tool.align}} keskittää kolmesivuisen {{ui:shape.polygon}}-muodon jo valmiiksi sen luonnolliseen geometriseen keskipisteeseen – pisteeseen, joka on yhtä kaukana kaikista kolmesta kärjestä ja johon akseli tai ruuvi kuuluu. Keskitä reikä työkalulla {{ui:editor.tool.align}} vasemmalta oikealle ja edestä taakse, niin se osuu suoraan keskelle ilman lisäsiirtoa. Muodon {{ui:shape.polygon}} kaikki kolme sivua ovat yhtä pitkiä, kun {{ui:prop.length}} on {{ui:prop.width}} kerrottuna luvulla 0,866: kun leveys on 30 mm, pituus on 25,98 mm.

Lisätietoja: [Muotojen asettaminen ja säätäminen](chapter:shapes#adding-a-shape)

### Miksi luonnoksen viivat ovat ohuita katkoviivoja, eikä niistä synny kappaletta?

{{ui:sketch.construction}} on päällä ryhmässä {{ui:sketch.group.draw}}: uudet viivat ovat silloin apuviivoja, jotka piirretään ohuina katkoviivoina eivätkä koskaan kuulu kappaleeseen. Kytke se pois sen painikkeella tai näppäimellä [[6]] (kun viivaa ei olla piirtämässä). Jo piirretty viiva muuttuu tavalliseksi, kun napsautat sitä ja valitset {{ui:sketch.makeSolid}}; useaa viivaa varten vedä ensin kehys niiden ympärille työkalulla {{ui:sketch.select}}. Sulje sitten ääriviiva ja napsauta {{ui:sketch.finishSketch}}.

Lisätietoja: [Apuviivat](chapter:sketches#construction-lines)

### Kuinka korkea luonnoksesta tehty kappale on, ja miten muutan sitä?

Aseta {{ui:sketch.extrudeHeight}} suoraan luonnoksen yläpalkissa (oletuksena 10 mm) ennen kuin napsautat {{ui:sketch.finishSketch}}. Sen jälkeen voit myös valita kappaleen ja muuttaa kenttää {{ui:prop.height}} sen ominaisuuksissa, kuten missä tahansa muussa muodossa.

Lisätietoja: [Kappaleen tekeminen luonnoksesta](chapter:sketches#making-a-body-from-it)

### Miten saan nimen ympärille reunuksen, kuten LightBurnin offset-toiminnolla?

Valitse teksti ja napsauta sen asetusten yläosasta painiketta {{ui:nameTag.makeLayers}}: kirjaimet jäävät päällimmäisiksi, ja niiden alle tulee leveämpiä kerroksia omissa väreissään. Säädä, kuinka pitkälle kukin kerros ulottuu kirjainten yli, poista kerroksia painikkeella **–**, rastita {{ui:nameTag.noHoles}} umpinaista taustaa varten ja lisää {{ui:nameTag.keyring}}, jos tarvitset sellaisen. Muilla kappaleilla työkalu {{ui:editor.tool.offset}}, jossa on rastittu valinta {{ui:offset.sideways}}, kasvattaa vain ääriviivaa ja säilyttää korkeuden.

Lisätietoja: [Kerrokset ja nimikyltit](chapter:text#layers-and-name-tags)

### Miten saan yhtä suuret välit osieni väliin?

Valitse vähintään kolme osaa, paina [[L]] ({{ui:editor.tool.align}}) ja napsauta rivin keskipisteen vieressä olevaa leveämpää pistettä, jonka kummallakin puolella on viiva. Vierekkäisten reunojen väli on silloin kaikkialla sama, vaikka osat olisivat erikokoisia; ensimmäinen ja viimeinen pysyvät paikoillaan. Jos myös litteä pohjalevy, jonka päällä ne seisovat, on valittuna ja se on kyseisessä suunnassa pitempi kuin kaikki osat yhteensä, myös väli sen reunoihin on yhtä suuri. Jos haluat toistaa yhtä osaa määrittämälläsi välillä, käytä työkalua {{ui:editor.tool.array}}.

Lisätietoja: [Tasaiset välit](chapter:select-and-arrange#equal-gaps)

### Miten teen ontoksi koverretun kappaleen pohjasta seinämiä paksumman?

Kytke ikkunassa {{ui:editor.tool.hollow}} päälle {{ui:shell.floorOwn}} ja aseta kenttään {{ui:shell.floorThickness}} esimerkiksi 4 mm, kun seinämät ovat 2 mm. Jos kappale on jo ontto, valitse se ja avaa ryhmästä {{ui:editor.section.mirrorPattern}} työkalu {{ui:faceTool.title}}, napsauta pohjan sisäpintaa, valitse {{ui:faceTool.direction.out}}, jätä kenttä {{ui:faceTool.inset}} arvoon 0 ja aseta kenttään {{ui:faceTool.depth}} tarvittava lisäpaksuus, esimerkiksi 2 mm, jos haluat 4 mm paksun pohjan 2 mm seinämien alle. Napsauta lopuksi {{ui:faceTool.apply}}. Ulkomitat pysyvät ennallaan.

Lisätietoja: [Pinnan työntäminen ulos tai sisään](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Miten teen lokerikon laatikon sisään?

Lisää laatikko, joka on hieman vetolaatikon sisämittaa pienempi, napsauta {{ui:editor.tool.hollow}} ja jätä auki vain {{ui:shell.side.top}}. Avaa {{ui:shell.extras}} ja ota käyttöön {{ui:shell.dividers}}: {{ui:shell.dividersGrid}}-tilassa asetat, montako seinää tulee poikittain ja pitkittäin, {{ui:shell.dividersManual}}-tilassa sijoitat jokaisen seinän itse, joten lokerot voivat olla erikokoisia. Napsauta sitten {{ui:shell.apply}}. Jos haluat muuttaa väliseiniä myöhemmin, avaa {{ui:editor.tool.hollow}} samalle laatikolle uudelleen.

Jos aloitat ulommasta laatikosta, valitse {{ui:shell.insert}}: väliseinistä tulee erillinen kaukalo, joka mahtuu sisään. Yhdeltä sivulta avoimeen vetolaatikkoon saa vain irtokaukalon ilman väliseiniä, joten jaettua vetolaatikkoa varten tulosta lokerikko omana osanaan ja aseta se sisään.

Lisätietoja: [Kappaleiden kovertaminen ontoksi](chapter:edges-and-hollowing#kappaleiden-kovertaminen-ontoksi)

### Miksi ympyräkuvion kopiot ovat niin kaukana toisistaan?

Ympyräkuvio kääntää kopioita keskipisteen ympäri, ja kappaleen etäisyys keskipisteeseen on säde. Jos et aseta kiertopistettä, keskipiste on alustan keskellä. Keskeltä sivussa oleva kappale saa siksi suuren ympyrän. Tiiviin renkaan saat asettamalla kuvion kentät {{ui:array.centerX}} ja {{ui:array.centerY}} kappaleen vieressä olevaan pisteeseen, joka on renkaan halutun säteen päässä kappaleesta, tai napsauttamalla lähellä tätä pistettä olevaa pintaa työkalulla {{ui:editor.tool.rotationPivot}} ennen kuvion avaamista.

Lisää: [Kuviot: rivi ja ympyrä](chapter:select-and-arrange#kuviot-rivi-ja-ympyrae)

### Miten jaan kappaleen useampaan kuin kahteen palaan?

Valitse kappale, avaa {{ui:split.title}}, pysy tilassa {{ui:split.modeSplit}} ja aseta kenttään {{ui:split.pieces}} luku 2–10. Kaikki leikkaukset tehdään kerralla tasavälein, ja jokainen saa asettamasi liittimet. Jos kappale on liian suuri tulostimellesi, valitse sen sijaan {{ui:split.modeFit}}: se leikkaa X-, Y- ja Z-suunnassa kerralla niin harvaan palaan kuin alustalle mahtuu.

Useammalla kuin kahdella palalla et voi sijoittaa jokaista leikkausta käsin. Jos haluat leikkaukset omiin kohtiisi, jätä {{ui:split.pieces}} arvoon 2 ja jaa, valitse sitten pala, jonka haluat jakaa uudelleen, ja jaa se seuraavasta kohdasta.

Lisätietoja: [Jakaminen](chapter:solids-and-holes#jakaminen)

### Miten jaan vain osan mallista, esimerkiksi talon seinät ilman kattoa?

{{ui:split.title}} leikkaa vain sen, mikä on valittuna, ja taso kulkee aina koko valinnan läpi. Jos katto on oma kappaleensa, valitse vain seinät ja jaa ne; katto pysyy ehjänä. Jos molemmat ovat ryhmässä, napsauta ensin {{ui:editor.tool.ungroup}}.

Jos talo on yksi ainoa kappale, irrota katto ensin: aseta {{ui:split.orientation}} arvoon **Z**, siirrä taso juuri katon alapuolelle ja jaa. Valitse sitten vain alaosa ja jaa se haluamastasi kohdasta. Jos haluat toisen leikkauksen ensimmäisen poikki, valitse molemmat puoliskot.

Jos haluat leikata vain yhdestä kohdasta, esimerkiksi sormen hahmolta, käytä leikkurina muotoa {{ui:shape.box}}. Lisää se, aseta se tilaan {{ui:inspector.hole}} ja sijoita ja käännä se niin, että se peittää kaiken leikkauksen takana olevan eikä muuta: sen sivu on leikkaustaso. Valitse malli ja {{ui:shape.box}} ja napsauta {{ui:editor.tool.group}}. Jos irtileikattu pala halutaan säilyttää omana osanaan, jätä {{ui:shape.box}} tilaan {{ui:inspector.solid}}, valitse molemmat, napsauta {{ui:editor.tool.cutOut}} niin että malli on {{ui:cutOut.host}}, ota {{ui:cutOut.keepBoth}} käyttöön ja aseta {{ui:cutOut.clearance}} arvoon 0.

Lisätietoja: [Jakaminen](chapter:solids-and-holes#jakaminen)

### Miten valitsen, kumpi puolisko saa tapit jaettaessa?

Liittimillä {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} ja {{ui:split.connectors.snaps}} tapit, huullos, kieleke tai evät tulevat aina leikkaustason nuolen takana olevalle puoliskolle (miinuspuoliskolle) ja reiät, syvennys, ura tai lovi puoliskolle, johon nuoli osoittaa (pluspuoliskolle). Napsauta {{ui:split.swapSides}} ikkunassa {{ui:split.title}} kääntääksesi tason 180° paikallaan — puoliskot vaihtavat rooleja leikkauksen siirtymättä. Lohenpyrstö vaihtaa ne itse sellaisessa leikkauksessa, jossa miinuspuoliskoon mahtuu enemmän sen uria kuin pluspuoliskoon, kuten osassa, jota on paksunnettu vain leikkauksen toiselta puolelta; näin jokainen leikkaus säilyttää kielensä.

Lisätietoja: [Jakaminen](chapter:solids-and-holes#jakaminen)

### Miten teen suppilon tai ontelon kartion?

Ota {{ui:shape.loft}} muotokirjastosta (kohdasta {{ui:library.section.vessels}}). Aseta molemmat ääriviivat arvoon {{ui:loft.round}}, anna pohjalle ja yläosalle omat leveytensä ja pituutensa (kaksi halkaisijaasi), aseta korkeus ja {{ui:prop.loftWall}}, esimerkiksi 3 mm: kappaleesta tulee putki, joka on auki molemmista päistä. {{ui:prop.loftTopWall}} antaa yläosalle oman seinämän, yläosan siirto ja kallistus kallistavat sen sivulle, kuten kaatonokassa, ja {{ui:prop.loftSegments}} määrää, kuinka pyöreä se on.

Lisätietoja: [Loft](chapter:threads-and-mechanics#loft)

### Miten saan Voronoi-kuvion mihin tahansa kappaleeseen?

Valitse kappale, napsauta {{ui:editor.tool.hollow}}, jätä suunnaksi {{ui:shell.direction.inward}} ja kytke {{ui:shell.openWall}} päälle: Voronoi-solut leikataan koko seinämän läpi. {{ui:shell.openWallCell}} ja {{ui:shell.openWallWeb}} määräävät, kuinka hieno kuviosta tulee. Jos soluja ei voi leikata, esimerkiksi pieneen tai litteään kappaleeseen, pienennä niitä. Muodolla {{ui:shape.vase}} ja avattavalla muodolla {{ui:shape.egg}} on sama kytkin omissa asetuksissaan.

Jos kuvion pitää olla vain pinnalla, käytä työkalua {{ui:inspector.surfaceTexture}} ja kuviota {{ui:surfaceTexture.cells}}. Litteään solulevyyn käytä muotoa {{ui:shape.patties}} ja kuviota {{ui:patties.pattern.cells}}; kun {{ui:prop.pattiesMode}} on {{ui:patties.mode.pieces}} ja muodoksi on valittu {{ui:inspector.hole}}, se leikkaa solut toiseen kappaleeseen, kun molemmat ryhmitetään.

Lisätietoja: [Kappaleiden kovertaminen ontoksi](chapter:edges-and-hollowing#kappaleiden-kovertaminen-ontoksi)

### Miten saan Voronoi-kuvion avattavaan munaan?

Lisää {{ui:shape.egg}}, valitse {{ui:prop.eggParts}}-asetuksesta saranoitu, kierteinen, liukuva, napsahtava tai rikkoutunut muna ja kytke {{ui:shell.openWall}} päälle suoraan munan asetuksista — {{ui:editor.tool.hollow}}-työkalua ei tarvita, koska puolikkaat ovat jo onttoja. Saumarengas, liitos, sarananivelet, avauslippa, tasainen pohja ja narureikä pysyvät umpinaisina, ja {{ui:shell.openWallSupportFree}} pitää solut tulostettavina ilman tukia.

Lisätietoja: [Muna](chapter:shapes#muna)

### Miten muutan tekstiä sen jälkeen, kun olen kiertänyt sen sylinterin ympärille?

Kiertäminen leipoo tekstin verkoksi, joten sen tekstiasetukset häviävät eikä sitä voi enää muokata. Kumoa kiertäminen painikkeella {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), muuta litteää tekstiä ja kierrä se uudelleen samalla halkaisijalla; historianäkymällä pääsee katsomaan kauemmas taaksepäin. Varmuuden vuoksi monista litteä teksti ennen kiertämistä ja piilota kopio: silloin voit aina palata siihen.

Lisätietoja: [Kiertäminen sylinterin ympärille](chapter:shapes#kiertaeminen-sylinterin-ympaerille)

### En löydä enää yhtä osaa. Missä se on?

Se on luultavasti kaukana alustan vieressä. Avaa kohdeluettelo ({{ui:editor.tool.showOutliner}} tai [[Ctrl]]+[[Shift]]+[[O]]), napsauta osaa ja paina [[F]]: näkymä siirtyy sen luo, olipa se kuinka kaukana tahansa. Palauta osa alustalle kirjoittamalla sen asetuksissa kohdassa {{ui:inspector.position}} kenttiin {{ui:prop.positionX}} ja {{ui:prop.positionY}} arvo 0. Jos nimen vieressä oleva silmä on yliviivattu, osa on vain piilotettu; silmän napsautus tuo sen taas näkyviin.

Lisätietoja: [Kohdeluettelo](chapter:select-and-arrange#the-object-list)

### Miten kirjoitan yksikön tai prosentin mittakenttään?

Jokainen pituuskenttä hyväksyy yksikön luvun perässä (`mm`, `cm`, `m`, `in` tai `"`, `ft` tai `'`, `stud`) ja muuntaa sen kentän yksikköön – myös tuumamurtoluvut (`1 5/8 in`), useat yksiköt (`1 ft 2 in`) ja laskutoimitukset (`1 in + 3 mm`). Leveydessä, pituudessa, korkeudessa ja halkaisijassa prosenttiluku lasketaan nykyisestä arvosta: `50%` puolittaa sen, `110%` lisää kymmenyksen ja `(40+10)%` toimii myös. Summa, jossa on prosenttimerkki (kuten `10+10%`), jätetään lukematta, koska se voi tarkoittaa 10,1 tai 11 – kirjoita sen sijaan `110%` tai `10*1.1`.

Lisätietoja: [Muodot](chapter:shapes#muodon-asetukset)

### Miten asetan tekstin tai osan toisen osan päälle?

Valitse se ja paina [[C]], tai napsauta sitä hiiren oikealla painikkeella ja valitse {{ui:contextMenu.carry}}. Se seuraa silloin hiiren osoitinta ja asettuu sen alla olevalle pinnalle, myös laatikon pohjalle tai kaltevalle pinnalle, kuin Tinkercadin Cruise-toiminto. Napsautus laskee sen siihen, [[Esc]] jättää sen paikalleen. {{ui:editor.tool.layFlat}} tekee muuta: se kääntää osan niin, että napsauttamasi pinta on työtasolla.

Lisätietoja: [Asettaminen pinnalleen](chapter:select-and-arrange#asettaminen-pinnalleen)

### Miten upotan tekstin tasaisesti toiseen kappaleeseen?

Aseta teksti niin, että se ulottuu kappaleeseen niin syvälle kuin haluat sen upotettavan ja sen yläpinta on tasan pinnan kanssa. Valitse teksti ja kappale, napsauta {{ui:editor.tool.cutOut}}, jätä {{ui:cutOut.clearance}} arvoon 0 ja napsauta {{ui:cutOut.apply}}: kappaleeseen tulee kirjainten muotoinen tasku, ja teksti jää siihen tasan pinnan kanssa omana kappaleenaan, jolle voit antaa toisen värin tai jonka voit tulostaa toisella filamentilla. Logo tai mikä tahansa muu umpikappale toimii samoin.

Lisätietoja: [Kappaleen leikkaaminen pois toisesta](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Onko olemassa luetteloa kaikista muodoista ja niiden asetuksista?

Kyllä. [Muotoluettelo (PDF)](https://layerling.com/downloads/layerling-shapes-fi.pdf) esittelee kirjaston jokaisen muodon kaikkine asetuksineen: alkuarvon, arvoalueen ja vaikutuksen. Se tehdään uudelleen jokaisen julkaisun yhteydessä.

Lisätietoja: [Kaikki muodot yhdellä silmäyksellä](chapter:shapes#kaikki-muodot-yhdellae-silmaeyksellae)

### Miten upotan logon kappaleeseen tiettyyn syvyyteen?

Aseta logo, esimerkiksi luonnos tai tuotu SVG, sen pinnan eteen, johon sen pitää tulla, vaikkapa kannen yläpuolelle; kappaleiden ei tarvitse koskettaa toisiaan. Valitse ensin logo, sitten kappale, ja napsauta työkalua {{ui:editor.tool.punch}}. Valitse {{ui:punch.depthLimit}}, aseta {{ui:punch.depth}}, esimerkiksi 1 mm, ja napsauta {{ui:punch.apply}}: kappaleeseen tulee logon muotoinen tasapohjainen tasku. Logo jää paikalleen; poista tai piilota se, jos et enää tarvitse sitä. Jos taskuun tulee toisen värinen osa, aseta {{ui:punch.clearance}}, jotta se mahtuu sisään.

Lisätietoja: [Ääriviivan lävistäminen kappaleen läpi](chapter:solids-and-holes#aeaeriviivan-laevistaeminen-kappaleen-laepi)

### Miten rakennan laivan tai lentokoneen rungon sen poikkileikkauksista?

Piirrä jokainen poikkileikkaus (kaari) omana luonnoksenaan tai tuo se SVG-tiedostona, jokaisessa yksi ääriviiva. Pinoa ne vaakatasoon, kukin sille korkeudelle, jolle se rungossa kuuluu, valitse kaikki, enintään kaksitoista, ja napsauta työkalua {{ui:editor.tool.loftSketches}}. Asetusten valinta {{ui:inspector.loftSmooth}} ohjaa seinämät yhtenä kaarena kaikkien läpi. Käännä lopuksi valmis kappale, jotta runko asettuu makuulle. Jos haluat myöhemmin muuttaa poikkileikkausta, avaa kappale komennolla {{ui:group.edit}}.

Lisätietoja: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#leikkaus)

### Miten teen kuvasta palapelin?

Aseta kuva viitekuvaksi litteän levyn päälle ja napsauta sen kortissa {{ui:referenceImage.paint}}. Valitse sitten levy ja napsauta {{ui:editor.tool.jigsaw}}. Värit säilyvät paloissa; jos värejä on useita, vie 3MF-tiedostona.

Lisätietoja: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#palapeli)

### Voinko tulostaa muotokirjaston?

Kyllä. Osiossa [Kaikki muodot yhdellä silmäyksellä](chapter:shapes#kaikki-muodot-yhdellae-silmaeyksellae) on lueteltu kaikki kirjaston muodot omissa osioissaan kuvineen ja nimineen. Sen yläpuolella oleva painike tulostaa yleiskatsauksen erikseen tai tallentaa sen PDF-tiedostona, ja tulosteessa jokaisen muodon alla on viiva omia muistiinpanoja varten.

Lisätietoja: [Kaikki muodot yhdellä silmäyksellä](chapter:shapes#kaikki-muodot-yhdellae-silmaeyksellae)

### Miten saan kaksi yhteen ruuvattavaa osaa kohdakkain kiristettynä?

Aseta molemmat osat työtasolle juuri siihen asentoon, jossa niiden pitää olla kiristettynä, merkit samassa linjassa ja päätypinnat vastakkain. Valitse molemmat osat ja suorita {{ui:inspector.matchThreads}} ominaisuuspaneelista, pikavalikosta tai komentohausta: layerling säätää toisen kierteen {{ui:prop.threadStartAngle}}-arvon niin, että kuormitetut kyljet kohtaavat välyksen poistuessa. Hienosäädä {{ui:prop.threadStartAngle}}-arvoa lyhyen koetulosteen jälkeen jäljelle jäävien asteiden verran, jos tulostetut pinnat tai elefantinjalka siirtävät pysähdyskohtaa hieman.

Lisätietoja: [Kierteet 3D-tulostukseen](chapter:threads-and-mechanics#threads-for-3d-printing)

## Tulostaminen ja vienti

### STL, 3MF, OBJ vai STEP: minkä valitsen?

Tulostimelle 3MF tai STL. 3MF säilyttää jokaisen kappaleen omana osanaan nimineen ja väreineen; STL on yksi verkko yhdessä värissä. Myös OBJ säilyttää värit. STEP on tarkoitettu muihin CAD-ohjelmiin: se sisältää tarkan geometrian pyöristyksineen ja viisteineen.

Lisätietoja: [Vienti](chapter:files-and-saving#exporting)

### Miksi STL-tiedostoni on kymmenen kertaa liian suuri tai pieni?

STL-tiedostossa ei ole yksikköä, vain pelkkiä lukuja. layerling kirjoittaa ne millimetreinä. Ohjelma, joka lukee ne senttimetreinä, näyttää mallin kymmenen kertaa liian suurena. Valitse millimetrit, kun tuot tiedoston siihen, tai vie 3MF, joka kertoo yksikkönsä. Jos 3MF:kin on liian suuri, tarkista yksikkö layerlingissä: kun {{ui:workspace.title}} on {{ui:scale.centimeters}}, luku 10 tarkoittaa 100 mm. Jos ohjelma lukee luvut tuumina, malli näkyy 25,4 kertaa liian suurena: 3,5 tuumaa (88,9 mm) korkea kappale tulee sisään noin 90 tuumana. Valitse sielläkin millimetrit.

Lisätietoja: [Vienti](chapter:files-and-saving#exporting)

### 3MF avautuu viipalointiohjelmassa yhdelle alustalle. Miten saan jokaisen kappaleen omalle alustalleen?

layerlingin 3MF ei sisällä omia alustoja: Bambu Studio ja OrcaSlicer lukevat alustat 3MF-tiedostosta vain yhdessä sen projektiasetusten kanssa, ja ne korvaisivat omat tulostin-, filamentti- ja prosessiprofiilisi, joten vienti jättää ne pois. Paina tiedoston avaamisen jälkeen viipalointiohjelmassa **Arrange** (A): kappaleet, jotka vievät suurimman osan pöydästä, menevät yksi kullekin alustalle. Tai valitse viennissä kohdassa {{ui:export.plates}} {{ui:export.platesEach}}: saat ZIP-tiedoston, jossa on yksi 3MF alustaa kohden, tai toiminnolla {{ui:export.saveToShared}} yksittäiset tiedostot palvelinkansioon.

Lisätietoja: [Vienti](chapter:files-and-saving#exporting)

### Voinko suunnitella jotain tulostimeni alustaa suurempaa?

Kyllä: ikkunan {{ui:workspace.title}} osiossa {{ui:workspace.workplane}} luettelo {{ui:workspace.size}} ulottuu kokoon 2000 × 2000 mm, ja kenttiin {{ui:workspace.width}} ja {{ui:workspace.length}} voit kirjoittaa enintään 5000 mm. Kun haluat tulostaa, tee ensin kopio aloitussivulla suunnitelman valikon kohdasta {{ui:dashboard.openCopy}}, sillä seuraavat vaiheet siirtävät osat erilleen. Valitse kopiossa tulostimesi samassa paikassa kohdasta {{ui:workspace.printer}}: jokainen tulostusalusta on silloin tulostimesi alustan kokoinen. Valitse liian suuri osa ja leikkaa se työkalun {{ui:editor.tool.split}} tilassa {{ui:split.modeFit}}. Napsauta sitten, kun mitään ei ole valittuna, painiketta {{ui:editor.tool.buildPlates}} ja palkissa painiketta {{ui:plates.arrange}}; se, mikä ei mahdu alustalle, jää paikalleen, ja [[D]] laskee alas valitut osat, jotka jäävät ilmaan.

Lisätietoja: [Tulostusalustat](chapter:view-and-workplane#tulostusalustat)

### Miten värini siirtyvät viipalointiohjelmaan?

Vie 3MF-muodossa. Jokainen kappale säilyttää värinsä, ja usealla värillä maalattu kappale kuljettaa maalauksen pinnoillaan. Bambu Studio ja OrcaSlicer kysyvät avattaessa, miten värit vastaavat filamenttejasi. Jokainen kappale tuodaan oman värinsä filamentille, jonka voit vaihtaa viipalointiohjelmassa; useampivärisen kappaleen pinnat on lisäksi maalattu omilla filamenteillaan, joten OrcaSlicer ja siihen pohjautuvat viipalointiohjelmat ottavat myös nuo värit mukaan. Vienti-ikkuna luettelee värit otsikon {{ui:export.colors.title}} alla numeroituina siinä järjestyksessä, jossa viipalointiohjelma tekee niistä filamentit 1, 2, 3 …: jos värit menevät tulosteessa sekaisin, tarkista minkä filamentin kukin numero sai. Kaksi lähes samanlaista väriä muuttuu silti kahdeksi eri filamentiksi; painike {{ui:export.colors.merge}} yhdistää ne yhdeksi.
Mitkä tahansa kaksi muuta väriä voit yhdistää kohdassa {{ui:export.colors.combine}}, jossa valitset poistuvan värin ja värin, joksi se muuttuu. Samalla pääset eroon myös melkein kokonaan päällemaalatusta väristä, jonka viimeiset pilkut muodostivat yhä oman filamentin.
Tuotko 3MF:n Bambu Studion projektiin, joka on jo auki? Silloin Bambu Studio pitää projektin filamentit ja maalaa maalatut pinnat tiedoston numeroilla: pinkki, joka on tiedostossa filamentti 2, tulee projektin filamentille 2. Valitse siksi vientiikkunassa jokaiselle värille sen filamentin numero, jolla väri on tulostimessasi. Malli muistaa numerot; numero, jota millään värillä ei ole, on tiedostossa käyttämätön filamentti, ja {{ui:export.colors.renumber}} palauttaa värit järjestykseensä.

Jos viipalointiohjelmasi, kuten Creality Print, ei ota erillisten kappaleiden värejä suoraan mukaan, valitse kaikki osat, napsauta työkalua {{ui:editor.tool.group}}, kytke asetus {{ui:inspector.multicolor}} päälle ([[Shift+M]]) ja vie 3MF uudelleen. Jos litteät värikerrokset ovat päällekkäin, pidä ne mieluummin erillisinä kappaleina tai nippuna: ryhmässä väri voi viipalointiohjelmassa valua alla oleviin kerroksiin. STL ei koskaan sisällä värejä; PrusaSlicer 2.9 lukee 3MF:n maalatut värit (enintään 15), kun taas Cura ohittaa 3MF-värit ja tarvitsee värinvaihdon kerroskorkeuden mukaan tai erilliset tiedostot kullekin värille.

Lisätietoja: [Maalaaminen usealla värillä](chapter:shapes#painting-in-several-colours)

### Miten tulostan kaksi materiaalia, esimerkiksi TPU:n ja PETG:n, niin että ne pysyvät yhdessä?

Ota viipalointiohjelmassa käyttöön **beam interlocking** (palkkilukitus): siinä, missä kaksi filamenttia koskettavat, se tulostaa palkkeja kummastakin toisen sisään ja vaihtaa niiden suuntaa muutaman kerroksen välein. Se on OrcaSlicerissa, Bambu Studiossa ja PrusaSlicer 2.9:ssä; oletuksena se on pois päältä. layerlingistä siihen tarvitaan kaksi kappaletta, jotka koskettavat toisiaan ilman rakoa: jaa osa työkalulla {{ui:editor.tool.split}}, kun {{ui:split.connectors}} on {{ui:split.connectors.none}}, anna kummallekin puolikkaalle oma väri ja vie 3MF. Pidä molemmat viipalointiohjelmassa saman objektin osina. Jos haluat, että myös itse malli pitää ne yhdessä, valitse sen sijaan {{ui:split.connectors.dovetail}}, aseta {{ui:split.connectorClearance}} arvoon 0 ja poista {{ui:split.dovetailChamfers}} käytöstä. Tulosta ensin pieni koekappale, sillä kaikki materiaaliparit eivät pidä yhtä hyvin.

Lisätietoja: [Jakaminen](chapter:solids-and-holes#jakaminen)

### Osani eivät mahdu toisiinsa. Paljonko välystä ne tarvitsevat?

Yleensä 0,2–0,4 mm tulostimesta riippuen. Sovitustesti mittaa sen: tulosta pieni seitsemän reiän levy, etsi tiukin reikä, jossa tappi vielä pyörii, ja syötä kyseinen arvo tulostimesi välykseksi. Uudet kannet, lohenpyrstöt ja kierteet alkavat sen jälkeen tästä arvosta. Jos osat ovat suunnitelmassasi jo sisäkkäin, valitse pari toiminnon {{ui:editor.tool.clearance}} luettelosta ja napsauta {{ui:fitPiece.make}}: vain sovitettava kohta tulee kahtena pienenä palana, jotka tulostat ensin.

Lisätietoja: [Tulostimesi välys: sovitustesti](chapter:printing#your-printer-s-play-the-fit-test)

### Rakennuspalikkani ovat liian tiukkoja tai liian löysiä. Miten löydän oikean sovitteen?

Valitse palikka ja napsauta sen asetuksissa {{ui:workspace.fitTestMake}}. Alustalle tulee kaksitoista pientä palikkaa, joissa jokaisessa on eri sovite ja sen luku etupuolella. Tulosta ne ja kokeile niitä omiin palikoihisi. Kirjoita parhaiten pitävän luku jonkin palikan kenttään {{ui:brick.play}} ja napsauta {{ui:brick.playForAll}}: kaikki mallin palikat saavat tämän sovitteen, ja uudet palikat alkavat sillä. Lukitut ja ryhmissä olevat palikat pitävät omansa. Jos jokin toinen luku pitää alapuolella paremmin, ota käyttöön {{ui:brick.playUnderOwn}} ja kirjoita se kohtaan {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Jos palikat irtoavat kohdista, joissa vain niiden reuna lepää nuppien päällä, kasvata arvoa {{ui:brick.wall}}.

Lisätietoja: [Rakennuspalikat](chapter:shapes#rakennuspalikat)

### Ruuvi sopii tulostettuun mutteriin, mutta ei kierrereikään. Miksi?

{{ui:thread.bore}} leikataan samalla tavalla kuin {{ui:thread.nut}}, mutta sillä on omat asetuksensa eikä se peri mutterin asetuksia. Helpoin tapa: kopioi sopiva mutteri, vaihda {{ui:inspector.threadRole}} arvoon {{ui:thread.bore}}, jolloin {{ui:prop.clearance}} ja aksiaalivälys säilyvät, ja aseta pituus. Sen jälkeen {{ui:editor.tool.ungroup}} kappaleelle, vaihda vanha kierre tähän ja {{ui:editor.tool.group}} uudelleen. Paksun kappaleen läpi menevä kierre on pidempi kuin mutterissa ja pyörii raskaammin; jos se yhä jumittuu, lisää {{ui:prop.clearance}}-arvoon 0,1 mm.

Lisätietoja: [Kierteet 3D-tulostukseen](chapter:threads-and-mechanics#threads-for-3d-printing)

### Voinko tarkistaa liikkuvat osat ennen tulostamista?

layerling ei simuloi liikettä, niveliä eikä virtausta, mutta voit tarkistaa osat asento kerrallaan. {{ui:editor.tool.clearance}} näyttää jokaisesta parista, menevätkö osat päällekkäin, koskettavatko ne toisiaan vai ovatko ne liian lähekkäin. Aseta pyörivän osan kiertopiste akselille työkalulla {{ui:editor.tool.rotationPivot}}, kirjoita kulma kohtaan {{ui:inspector.rotation}} ja tarkista uudelleen. Näin löydät törmäykset vain niistä asennoista, joita kokeilet.

Lisätietoja: [Väljyyden tarkistaminen](chapter:measuring-and-notes#vaeljyyden-tarkistaminen), [Kiertäminen ja kiertopisteen asettaminen](chapter:select-and-arrange#kiertaeminen-ja-kiertopisteen-asettaminen)

### Miten tarkistan ennen tulostamista, sopiiko kansi laatikkoonsa?

Valitse kansi tai sen laatikko ja napsauta työkalua {{ui:editor.tool.clearance}}. Työkalulla {{ui:editor.tool.lid}} tehty kansi saa oman rivinsä, vaikka se olisi laatikon vieressä: tarkistus asettaa sen ajatuksissa suljettuna laatikon päälle ja näyttää kapeimman raon sivulla. Jos kansi ei mene paikalleen, tiellä oleva kohta näkyy punaisena. Jos rako on liian ahdas, tee kansi uudelleen suuremmalla arvolla kohdassa {{ui:lid.gap}}. Kierrettävät, bajonetti-, liuku-, saranoitu, salvalliset, hihnalliset ja jaetut kannet näkyvät luettelossa merkinnällä {{ui:clearance.kind.unchecked}}; tulosta niitä varten pieni koepari.

Lisätietoja: [Väljyyden tarkistaminen](chapter:measuring-and-notes#vaeljyyden-tarkistaminen)


### Miten muutan kantta, kun olen jo muuttanut laatikkoa?

Valitse laatikko tai ryhmä, jossa se on, ja avaa {{ui:editor.tool.lid}} uudelleen: paneeli alkaa kannen asetuksista. Muuta haluamasi asetukset, esimerkiksi {{ui:lid.slideSide}}, ja paina {{ui:lid.apply}}: kansi päivittyy paikallaan, reiät ja muut osat säilyvät eikä toista kantta luoda. Vain jos purat itse laatikon oman ryhmän, kansi tehdään uutena.

Lisätietoja: [Kansi avoimelle kappaleelle](chapter:edges-and-hollowing#kansi-avoimelle-kappaleelle)

### Kannen saranat ja salvat: minkä valitsen?

Saranoista kohdassa {{ui:lid.hingeStyle}} {{ui:lid.hingeStyle.outside}} avautuu leveimmälle ja tukee tapittomia {{ui:lid.hingeSnap}}-klipsejä ja jaettuja kansia, {{ui:lid.hingeStyle.flush}} upottaa nivelet seinämään (avautuu noin 140°) ja {{ui:lid.hingeStyle.pivot}} kääntää upotetun kannen sivutapeilla (noin 95°). Pienessä laatikossa {{ui:lid.hingeDots}} pärjää ilman tappia, joka voisi katketa: kaksi nystyrää napsahtaa kanteen. Salvoista kohdassa {{ui:lid.latchStyle}} {{ui:lid.latchStyle.draw}} kiristää tiukimmin (paras tiivisteen {{ui:lid.gasket}} kanssa), {{ui:lid.latchStyle.snap}} tulostuu suoraan kanteen ilman irto-osia ja klipsisalvat tulostuvat myös paikoilleen asetuksella {{ui:lid.latchInPlace}}. Jos tulostat PLA:sta ja avaat laatikkoa usein, valitse {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} tai {{ui:lid.latchStyle.hook}}, joissa muovi ei taivu.

Lisätietoja: [Kansi avoimelle kappaleelle](chapter:edges-and-hollowing#kansi-avoimelle-kappaleelle)

### Miksi layerling sanoo, että osa ei mahdu tulostimeen?

Osa ulottuu tulostusalustan reunan yli tai on korkeampi kuin valitsemasi tulostin pystyy tulostamaan. Kyseessä on vain huomautus, jonka voi sulkea. Valitse oma tulostimesi asetuksista tai katkaise liian suuri osa työkalulla {{ui:editor.tool.split}}. Jos et halua ilmoitusta, napsauta siinä {{ui:status.bedOverhangOff}}.

Lisätietoja: [Kun jokin ei mahdu](chapter:printing#when-something-does-not-fit)

### Miten sovitan ja jaan Gridfinity-pohjalevyn laatikkoon ja tulostimelle?

Valitse tulostimesi kohdassa {{ui:workspace.title}}, kytke {{ui:prop.gridfinityLargePlate}} päälle (enintään 16 × 16 yksikköä) ja syötä laatikon sisämitat kohtiin {{ui:prop.gridfinityDrawerWidth}} ja {{ui:prop.gridfinityDrawerDepth}}: layerling täyttää laatikon kokonaisilla 42 mm yksiköillä ja kiinteällä reunuksella vähentäen 0,5 mm välystä. Napsauta sitten {{ui:inspector.gridfinitySplit}} leikataksesi levyn ruutulinjoja pitkin mahdollisimman harvaan tulostusalustalle mahtuvaan palaan, jotka yhdistetään {{ui:prop.gridfinitySwallowtail}}-kiiloilla, {{ui:prop.gridfinityClipNotches}}-klipseillä tai {{ui:prop.gridfinityPuzzle}}-liitoksilla ilman irto-osia. Valitse {{ui:inspector.gridfinitySplitOwnPlates}} jokaisen palan asettamiseksi omalle tulostusalustalleen sekä {{ui:inspector.gridfinitySplitStaggered}} tai {{ui:inspector.gridfinitySplitStrips}}, kun ne ovat käytettävissä.

Lisätietoja: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Miksi tulosteen kyljessä olevien reikien yläreuna painuu kasaan?

Vaakasuorassa oleva reikä joudutaan silloittamaan yläreunastaan, jolloin filamentti notkahtaa alaspäin. Yläreunastaan teräväkärkinen reikä välttää tämän, koska jokainen kerros lepää alemman kerroksen päällä. Yksittäistä reikää varten lisää muoto {{ui:shape.teardrop}}, muuta se reiäksi ja ryhmitä osan kanssa. Useita reikiä varten avaa työkalu {{ui:holePattern.title}} ja valitse kenttään {{ui:holePattern.form}} vaihtoehto {{ui:holePattern.form.teardrop}}.

Lisätietoja: [Pisaranmuotoinen reikä](chapter:threads-and-mechanics#teardrop-hole)

### Miten teen ohuesta tapista tai ruuvinreiästä kestävämmän?

Ohut tappi katkeaa usein kohdasta, jossa se liittyy kappaleeseen, koska viipalointiohjelman seinämät päättyvät siihen ja vain täyttö jatkuu. Hyvin kapeat raot kappaleen sisällä auttavat: viipalointiohjelma tekee niiden ympärille ylimääräisiä seinämiä, eikä ulkopuolelta näy mitään. Tappia varten lisää kaksi 0,3 mm paksua {{ui:shape.box}}-muotoa, risti ne tapin keskellä ja anna niiden ulottua noin 10 mm ylös tappiin ja yhtä pitkälle alas kappaleeseen. Muuta molemmat rei'iksi ja ryhmitä ne tapin ja kappaleen kanssa. Ruuvinreiän ympärille aseta {{ui:shape.tube}}, jonka seinämä on 0,3 mm, muuta se reiäksi ja ryhmitä sekin. Jätä raon ja ulkopinnan tai ruuvinreiän väliin noin 0,8 mm materiaalia, mikä vastaa kahta 0,4 mm:n suuttimen linjaa. Rakojen on pysyttävä sisällä suljettuina: päätä ne vähintään 1 mm ennen jokaista pintaa, koska läpi asti ulottuva putki leikkaa kappaleesta irti irrallisen holkin. Raon tarvittava leveys riippuu viipalointiohjelmasta ja suuttimesta, joten katso ensin kerrosesikatselua. Jos siellä ei näy ylimääräisiä seinämiä, levennä rakoja hieman.

Lisätietoja: [Ryhmittely](chapter:solids-and-holes#ryhmittely)

### Miksi muottityökalu varoittaa päästöesteistä, ja mitä voin tehdä?

Päästöeste (undercut) on kohta, jossa malli on jakolinjan yläpuolella leveämpi kuin alapuolella, jolloin jäykkä valu ei irtoa jäykästä muotista. {{ui:editor.tool.mold}} värjää päästöesteet punaisiksi ja {{ui:mold.direction.auto}} valitsee avautumissuunnan, jossa niitä on vähiten (voit myös kallistaa vapaasti asetuksella {{ui:mold.direction.free}}). Jos {{ui:mold.kind.twoPart}} jää silti kiinni, siirrä {{ui:mold.parting}} leveimpään kohtaan, käännä mallia, vaihda joka puolelta syvennetyille muodoille {{ui:mold.pieces.four}} tai valitse joustava silikonimuotti ({{ui:mold.kind.box}} tai {{ui:mold.kind.skin}}).

Lisätietoja: [Muotit ja leimasimet](chapter:edges-and-hollowing#muotit-ja-leimasimet)

## Tietoja layerling-ohjelmasta

### Miten layerling tehdään, ja paljonko se maksaa?

layerlingiä kehitetään kokopäiväisesti, joka päivä, yhdessä tekoälyagenttien kanssa. Yksi agentti rakentaa muutoksen, muut agentit tarkastelevat sitä itsenäisesti, yrittävät löytää virheitä ja testaavat sen, ja sitten se palaa ensimmäiselle agentille korjattavaksi. Tämä käy edestakaisin monen kierroksen ajan, ja jokainen kierros vie paljon aikaa, koska jokainen vaihe tarkistetaan kunnolla ennen kuin mitään julkaistaan. Muiden layerlingiin tekemät moduulit käyvät läpi täsmälleen samat tarkistukset, samoin käyttäjien ilmoitukset ja pull requestit: tekoäly työstää kaiken tämän.

layerling on ilmainen, ei vaadi käyttäjätiliä ja pysyy ilmaisena. Sen tekeminen ei kuitenkaan ole ilmaista: sen takana olevat tekoälyagentit maksavat joka kuukausi paljon rahaa, ja layerling on kokopäivätyö, jonka on myös elätettävä tekijänsä. [Pieni lahjoitus](support:) auttaa maksamaan kaiken tämän: tekoälytyön, palvelimen ja kehittäjän ajan.

Lisätietoja: [Ajaminen omalla koneella tai palvelimella](chapter:offline-and-install#running-it-yourself)

### Onko layerling ilmainen, ja saanko myydä sillä suunnittelemiani malleja?

layerling on AGPL-3.0-lisenssillä julkaistu vapaa ohjelmisto ilman käyttäjätiliä. Lisenssi koskee itse ohjelmaa: jokaisen, joka muuttaa layerling-ohjelmaa ja tarjoaa sitä muille verkon yli, on tarjottava myös lähdekoodi. Se ei aseta ehtoja suunnittelemillesi malleille. Tuomasi fontit ja mallit säilyttävät omat lisenssinsä.

Jos haluat tukea projektia, [pieni lahjoitus](support:) auttaa kattamaan palvelin- ja kehityskuluja. Se on täysin vapaaehtoista, eikä mikään layerling-ohjelmassa riipu siitä.

Lisätietoja: [Ajaminen omalla koneella tai palvelimella](chapter:offline-and-install#running-it-yourself)

### Voinko käyttää layerlingiä koululuokan kanssa?

Kyllä. Osoitteessa layerling.com tai offline-sovellukseksi asennettuna luokka pääsee alkuun ilman käyttäjätilejä tai kirjautumista; tila {{ui:workspace.simpleMode}} (`?mode=simple`) karsii työkaluriviä nuoremmille oppilaille, asetus {{ui:workspace.classicLook}} vastaa Tinkercadin ruudukkoa ja valaistusta, ja aloitusmalleina jaettavat `.lyl`-tiedostot voivat sisältää vaiheittaiset [muistiinpanot](chapter:measuring-and-notes#notes) sekä [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Jos ylläpidät layerlingiä itse koulun verkossa tai pilvipalvelimella, `LAYERLING_SHARED_PROJECTS_DIR` yhdessä asetuksen `LAYERLING_NEW_DESIGNS_ON_SERVER=always` kanssa pitää kaikki suunnitelmat palvelimella, oppilaat voivat avata mallipohjia toiminnolla {{ui:dashboard.openCopy}}, ja `LAYERLING_USER_HEADER` Basic Auth -tunnistuksen tai koulun kertakirjautumisen takana eristää kunkin oppilaan omaan `.users/<user>/`-kansioonsa palvelimella.
`LAYERLING_TEACHERS`-asetuksessa nimetyt opettajat näkevät lisäksi kansion {{ui:shared.studentsFolder}} ja avaavat jokaisen oppilaan mallin kopiona muuttamatta oppilaan tiedostoa.

Lisätietoja: [layerlingin käyttö kouluissa ja oppitunneilla](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Miten ilmoitan virheestä tai esitän toiveen?

Alatunnisteen toiminto {{ui:editor.bugReport}} tallentaa ZIP-tiedoston, joka sisältää suunnitelman sekä lyhyen tekstin versiosta, verkko-osoitteesta ja selaimesta; mitään henkilökohtaista ei ole mukana, mutta oman kopion kohdalla sen verkko-osoite on mukana. Liitä se viestiin foorumilla tai GitHub-keskusteluissa. Kysymykset ja toiveet ovat tervetulleita molemmissa.

Lisätietoja: [Virheestä ilmoittaminen](chapter:files-and-saving#reporting-a-bug) ja [Ohje ja palaute](chapter:offline-and-install#help-and-feedback)

### Mistä voin ladata layerling-logon?

Kuvamerkki, sanamerkki vaalealle ja tummalle taustalle sekä sovelluskuvake ovat saatavilla [logosivulla](/logos.html?lang=fi) SVG-tiedostoina, läpinäkyvinä PNG-kuvina ja yhtenä ZIP-pakettina. Voit käyttää niitä vapaasti layerlingistä kertovissa videoissa, ohjeissa, artikkeleissa ja foorumiviesteissä. Samalla sivulla on myös profiilibannereita, esimerkiksi MakerWorldiin, ja ”Made in layerling.com” -merkkejä mallikuvien kulmaan.

Lisätietoja: [Ohje ja palaute](chapter:offline-and-install#help-and-feedback)
