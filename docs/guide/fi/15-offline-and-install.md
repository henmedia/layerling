---
title: Asentaminen sovellukseksi, työskentely ilman verkkoyhteyttä ja oma isännöinti
summary: Näin käynnistät layerling-ohjelman tavallisen ohjelman tavoin myös ilman verkkoyhteyttä ja ajat sitä omalla tietokoneellasi.
---

## Asentaminen sovellukseksi

layerling voidaan asentaa kuten tavallinen ohjelma. Silloin se saa oman kuvakkeen ja oman ikkunan ilman osoitepalkkia. Ensimmäisen käynnin jälkeen se käynnistyy myös **ilman verkkoyhteyttä**. Suunnitelmasi säilyvät omalla tietokoneellasi. Asentaminen kannattaa: sovellus käynnistyy nopeammin, koska sitä ei tarvitse ladata joka kerta uudelleen, se toimii ilman verkkoyhteyttä ja säästää palvelinta. Et menetä mitään, sillä layerling ilmoittaa silti, kun uusi versio on saatavilla. Tämä myös suojaa suunnitelmiasi: Macin sekä iPhonen ja iPadin Safari tyhjentää sellaisen verkkosivuston tallennetut tiedot, jolla ei ole käyty seitsemään päivään – mutta ei asennetun sovelluksen tietoja.

Ensimmäisellä kerralla layerling tallentaa taustalla paikallisen kopion (noin 100 Mt). Heti kun se on valmis, oikeaan alakulmaan ilmestyy ilmoitus {{ui:offlineReady.title}}. Odota sitä, ennen kuin katkaiset verkkoyhteyden ensimmäisen kerran. Käyttöliittymän kielistä offline-kopiossa ovat englanti ja täällä käyttämäsi kielet; valitse muu kieli kerran verkkoyhteyden aikana, niin sekin toimii ilman yhteyttä.

Aloitussivulla näkyy vihje, jossa on painike {{ui:installHint.install}}, jos selaimesi tukee asentamista. Muussa tapauksessa:

- **Chrome ja Edge:** Napsauta osoitepalkin oikeassa reunassa olevaa asennuskuvaketta tai valitse selaimen valikosta ”Asenna sovellukseksi”.
- **Safari Macilla:** Valitse valikko ”Arkisto” ja sitten ”Lisää Dockiin”.
- **Safari iPhonella ja iPadilla:** Napauta Jaa-kuvaketta ja valitse sitten ”Lisää Koti-valikkoon”.
- **Firefox:** Windowsissa versiosta 143 alkaen napsauta osoitepalkin oikeassa reunassa olevaa ”Lisää välilehti tehtäväpalkkiin” -kuvaketta; yksityisessä ikkunassa sitä ei ole. Suunnitelmasi säilyvät ennallaan. Muualla layerling käynnistyy silti välilehdessä ilman verkkoyhteyttä.

Aloitussivun vihjeen voit sulkea painikkeella {{ui:installHint.dismiss}}. Kun asennetun sovelluksen käynnistää Chromessa tai Edgessä toisen kerran, avoinna oleva ikkuna nousee etualalle uuden ikkunan avaamisen sijaan.

Tietokoneella Chromeen tai Edgeen asennettu layerling rekisteröityy myös ohjelmaksi `.lyl`-tiedostoille: tiedostonhallinnassa oleva suunnitelma avautuu kaksoisnapsautuksella layerling-ohjelmassa, ja [[Ctrl]]+[[S]] tallentaa takaisin samaan tiedostoon. Sama pätee `.stl`- ja `.3mf`-tiedostoihin, jotka avautuvat uutena suunnitelmana samaan tapaan kuin aloitussivun toiminnolla {{ui:dashboard.importGeometry}}. Jos haluat tehdä layerling-ohjelmasta niiden oletusohjelman, valitse se Avaa sovelluksessa -valikosta ja aseta järjestelmä käyttämään sitä aina. Androidilla tämä ei toimi, koska selain ei tarjoa asennetuille verkkosovelluksille tiedostosidoksia; avaa suunnitelma silloin aloitussivun toiminnolla {{ui:dashboard.importGeometry}}.

## Päivitykset

Kun uudempi versio on saatavilla, layerling näyttää siitä ilmoituksen aloitussivulla. Linkin {{ui:dashboard.updateBannerLink}} kautta voit lukea, mikä on muuttunut. Versionumero näkyy oikeassa alakulmassa. Sivustolla layerling.com käytössäsi on uusi versio, kun lataat sivun uudelleen. Omalla tietokoneellasi pyörivä kopio näyttää sen sijaan linkin {{ui:dashboard.updateBannerLocalLink}}: sulje ”layerling server” -ikkuna ja käynnistä layerling uudelleen ”Start layerling” -pikakuvakkeella, niin se hakee päivityksen itse.

Sivustolla layerling.com ja muilla verkkopalvelimilla avoinna oleva sivu huomaa päivityksen itsestään. Se kysyy palvelimelta versiota silloin tällöin, kun palaat välilehdelle, sekä heti, jos jokin sen tarvitsema ohjelmatiedosto on kadonnut. Jos sillä välin on asennettu jotakin uutta, oikeaan alakulmaan ilmestyvä kortti kertoo siitä ja luettelee uudet asiat. Painike {{ui:newVersion.reload}} tallentaa ensin avoinna olevan suunnitelmasi selaimeen ja lataa sitten sivun uudelleen; suunnitelma palautuu juuri sellaisena kuin sen jätit. Painike {{ui:newVersion.later}} piilottaa kortin 15 minuutiksi. Lataa sivu pian uudelleen: vanhaan versioon jäänyt sivu saattaa ladata uuden version osia, jotka eivät sovi yhteen sen kanssa. Sama kortti ilmestyy myös silloin, kun näin on jo päässyt käymään: CAD-taustaprosessit, jotka latautuvat vasta kun niitä ensimmäisen kerran tarvitaan, kertovat mistä koontiversiosta ne ovat peräisin – ja jos se ei ole sivun oma päivityksen jälkeen tai vanhemman version tallennetun kopion vuoksi, kortti pyytää lataamaan sivun uudelleen, ennen kuin osapuolet ymmärtävät toisiaan väärin.

Kun layerling on avoinna useammassa välilehdessä, ne pitävät huolta toisistaan: jos toisessa välilehdessä on jo käynnissä uudempi versio, vanhan välilehden alareunassa oleva ilmoitus pyytää lataamaan sen uudelleen. Jos sama suunnitelma on auki kahdessa välilehdessä, molemmat varoittavat sinua, sillä ne tallentavat automaattisesti ja kirjoittaisivat toistensa päälle. Jos avaat layerling-ohjelman vielä yhteen välilehteen, kun yksi on jo auki, uusi välilehti ehdottaa työskentelyn jatkamista vanhassa ja tarjoutuu sulkemaan itsensä. Jos haluat tarkoituksella kaksi välilehteä – esimerkiksi kahta suunnitelmaa varten vierekkäin – napsauta siellä painiketta {{ui:tabs.keepHere}}. Myös tämä opas avautuu omassa välilehdessään: kun layerling on auki sen rinnalla, oppaan oikean yläkulman painikkeessa lukee ”Takaisin editoriin”, ja se sulkee oppaan sen sijaan, että avaisi editorin toistamiseen.

## Kieli ja ulkoasu

Kielen valitset oikean yläkulman kieliluettelosta. Sen vieressä oleva väriteema tarjoaa vaihtoehdot {{ui:theme.short.system}} (noudattaa käyttöjärjestelmää), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} ja {{ui:theme.short.graphite}}, joka on neutraali tummanharmaa.

Jos tarvitset vain muutaman, luettelon lopussa oleva {{ui:common.languageChoose}} jättää vain valitsemasi kielet; {{ui:common.languageShowAll}} tuo ne kaikki takaisin.

## Oma isännöinti

layerling on vapaa ohjelmisto (AGPL-3.0), ja sitä voi ajaa omalla tietokoneella tai palvelimella – esimerkiksi työpajassa, kerhossa tai koulussa. Tapoja on useita, ja ne kuvataan [GitHubin README-tiedostossa](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Pika-aloitus Windowsissa:** Yksi rivi PowerShellissä asentaa kaiken tarvittavan ja luo pikakuvakkeen työpöydälle. Jos layerling on jo käynnissä, uusi kaksoisnapsautus ei käynnistä toista palvelinta vaan ainoastaan avaa sivun.
- **Docker:** NAS-laitteille ja kotipalvelimille ilman, että Node.js-ympäristöä tarvitsee asentaa. Jokainen julkaisu toimitetaan valmiina näköistiedostona `henmedia/layerling` Docker Hubissa (myös `ghcr.io/henmedia/layerling`) amd64- ja arm64-arkkitehtuureille; komento `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` käynnistää sen, ja NAS-laitteella haet sen konttihallinnan rekisteristä. Taltio `layerling-thumbnails` säilyttää aloitussivun esikatselukuvat päivityksen yli; ilman sitä ne puuttuvat aina, kun kontti luodaan uudelleen, kunnes avaat suunnitelman.
- **Staattinen vienti:** Lopputuloksena syntyy tavallisia tiedostoja, joita mikä tahansa verkkopalvelin voi jakaa. Ne kuuluvat osoitteen juureen (`https://layerling.example.com/` tai `http://192.168.0.5:8080/`), eivät alikansioon eivätkä suoraan levyltä avattaviksi; ohjeet ovat README-tiedostossa. Kun `index.html`-tiedoston vieressä on kirjoitusoikeuksin varustettu `store`-kansio ja palvelimella toimii PHP, siitä tulee myös suunnitelmien yhteinen tallennustila.

Tekoälyavustajien MCP-silta on olemassa vain kehityspalvelimessa tai itse ylläpitämässäsi kopiossa, jossa se on kytketty päälle – katso luku [Rakentaminen tekoälyn kanssa](chapter:ai-with-mcp).

## layerlingin käyttö kouluissa ja oppitunneilla

layerling ei vaadi käyttäjätiliä eikä rekisteröitymistä, joten luokka voi aloittaa työskentelyn heti selaimessa tai asennetussa offline-sovelluksessa. Sisäänrakennetut luokkakoodit, oppilastunnukset tai opetusohjelmien suoritusten tarkistuslistat on jätetty layerlingistä tarkoituksella pois, mutta sen asetukset ja palvelinvalinnat kattavat tyypilliset luokkahuonekäytännöt:

- **Tuttu ohjaus ja selkeä työkalurivi:** Asetus {{ui:workspace.classicLook}} ottaa käyttöön Tinkercadista tutun valkoisen työtason, millimetriruudukon, särmäviivat ja ylävalon, ja valinta {{ui:workspace.selectBeforeMoving}} estää vahinkosiirrot. Nuoremmille luokille tila {{ui:workspace.simpleMode}} (linkki, jonka lopussa on `?mode=simple`, tai palvelimella `LAYERLING_SIMPLE_MODE=always`) karsii valintanauhan ja muotokirjaston ydintyökaluihin, suurentaa painikkeita ja poistaa aloitussivulta ulkoiset linkit. Omalla palvelimella `LAYERLING_EDITOR_PROFILE` mahdollistaa yksittäisten valintanauhan työkalujen ja oletusarvojen räätälöinnin luokkakohtaisesti.
- **Aloitusmallit ja tehtäväohjeet:** `.lyl`-tiedosto sisältää 3D-kappaleiden ja niiden historian lisäksi myös työtasoon tai osiin kiinnitetyt [muistiinpanot](chapter:measuring-and-notes) sekä [{{ui:editor.attachments}}](chapter:files-and-saving) (työmonisteet `.md`-, `.txt`-, kuva- tai PDF-muodossa). Voit jakaa oppilaille avattavaksi valmiiksi aloitetun `.lyl`-tiedoston tai sijoittaa sen palvelimen jaettuun kansioon, josta oppilaat valitsevat toiminnon {{ui:dashboard.openCopy}} – näin jokainen työskentelee omassa kopiossaan muuttamatta pohjatiedostoa.
- **Keskitetty tallennus koulun verkossa tai palvelimella:** Luokan yhteiskäyttökoneilla, joissa selaimen tallennustila tyhjenee tai oppilaat vaihtavat paikkaa, aja layerlingiä asetuksilla `LAYERLING_SHARED_PROJECTS_DIR` ja `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (katso [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)), jolloin valinta {{ui:dashboard.newOnServer}} pysyy lukittuna päälle ja jokainen suunnitelma tallentuu `.lyl`-tiedostona palvelimelle.
- **Oppilaskohtaiset kansiot ja opettajan tarkistus:** Luotetussa luokkahuoneen lähiverkossa palvelimen jaetun kansion luokka- tai oppilaskohtaiset alikansiot antavat opettajan avata minkä tahansa suunnitelman suoraan aloitussivulta, kun joku tarvitsee apua. Jos oppilaiden tulee kirjautua sisään ja nähdä vain omat tiedostonsa, aseta layerlingin eteen tunnistava käänteisvälityspalvelin (HTTP Basic Auth tai koulun kertakirjautuminen, kuten Authelia, oauth2-proxy tai Cloudflare Access) ja määritä `LAYERLING_USER_HEADER`: jokainen oppilas saa eristetyn `.users/<user>/`-kansion, kun taas opettaja voi tarkastella, täydentää tai avata mitä tahansa `.users/<user>/*.lyl`-tiedostoa palvelimen hakemistosta.
- **Opettajan pääsy:** Kirjoita `LAYERLING_TEACHERS`-asetukseen opettajien kirjautumisnimet pilkuilla erotettuina (esimerkiksi `LAYERLING_TEACHERS=opettaja@koulu.fi`). Heidän palvelinvälilehdellään näkyy silloin kansio {{ui:shared.studentsFolder}}, jossa ovat kaikkien oppilaiden kansiot vain luettavina: oppilaan mallin avaaminen tekee kopion opettajan omaan kansioon, ja oppilaan tiedosto pysyy ennallaan.
- **Valmis luokkatyökalu:** [classling](https://github.com/ProggroP/classling) on itsenäinen projekti (AGPL-3.0), ei osa layerlingiä, eikä sitä ole testattu meillä. Opettajat luovat luokkia koodilla, oppilaat kirjautuvat luokkakoodilla ja nimimerkillä ilman sähköpostia, ja opettajat jakavat aloitussuunnitelmat ja näkevät kaikkien työt. Se toimii tavallisessa PHP-webhotellissa muuttamattoman layerling-viennin edessä ja käyttää muuttujia `LAYERLING_USER_HEADER` ja `LAYERLING_TEACHERS`.

## Ohje ja palaute

- Editorissa alueelta {{ui:editor.group.help}} löytyy {{ui:editor.guide}}, joka sisältää tärkeimmät liikkeet sekä yhteenvedon [pikanäppäimistä](chapter:shortcuts). Jokaisessa pikaoppaan osiossa on kysymysmerkki, joka vie tämän oppaan vastaavaan lukuun. Pikaoppaan yläosassa painike {{ui:guide.fullGuide}} avaa tämän oppaan; myös komentohaku ([[Ctrl]]+[[K]]) löytää sen.

![Editorin pikaopas. Yläosassa on lueteltu muiden tekemiä videoita, ja jokaisessa osiossa on kysymysmerkki.](shot:quick-guide)

- Kysymykset, toiveet ja virheilmoitukset ovat tervetulleita [foorumilla](https://forum.drucktipps3d.de/forum/board/127-layerling/) ja [GitHubissa](https://github.com/henmedia/layerling/discussions).
- Kussakin versiossa tehdyt muutokset näkyvät julkaisutiedoissa, jotka löydät aloitussivun ja editorin alareunasta.
