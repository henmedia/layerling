---
title: Teksti ja kaareva teksti
summary: Kohotettua tai kaiverrettua tekstiä kahdeksalla fontilla tai omallasi – ja halutessasi omaa käyrää tai ympyrän kaarta pitkin, esimerkiksi kolikossa, kannessa tai sormuksessa.
---

## Tekstin lisääminen

Valitse muotokirjastosta {{ui:shape.text}} ja aseta se paikalleen. Kirjoita oikealla olevaan kenttään {{ui:prop.text}} haluamasi teksti. Sen alla olevat asetukset:

- **{{ui:prop.font}}:** Käytettävissä on kahdeksan fonttia: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (suorista viivoista muodostuvat kirjaimet) ja Japanese (Zen Maru Gothic). Uusi teksti alkaa fontilla Sans. Kirjaimet, kuten ä, ö, ü ja é, sekä €-merkki löytyvät jokaisesta fontista, samoin kana-merkit, yleiset kanjit ja monet harvinaiset nimissä esiintyvät kanjit, kuten 澤, 槇 ja 檜: japanilainen nimi toimii jokaisessa fontissa ja nimikyltissä. Japanilaiset merkit haetaan ensimmäisellä kerralla, kun teksti tarvitsee niitä (harvinaiset kanjit toisesta tiedostosta vain silloin, kun tekstissä on sellainen), joten tällainen teksti näyttää hetken aikaa kysymysmerkkejä. Sen jälkeen merkit säilyvät tietokoneella, joten japani toimii jatkossa myös ilman verkkoyhteyttä. Myös kiina toimii: yksinkertaistetut ja perinteiset merkit, kuten 说明书 ja 說明書, tulevat Resource Han Rounded -fontista lisätiedostoina, jotka haetaan samalla tavalla – vain ne, joita teksti tarvitsee. Näiden lisäksi voit käyttää omia fonttejasi, katso alta [Omat fontit](#your-own-fonts). Jos haluat jokaisen uuden tekstin alkavan toisella fontilla, myös omallasi, valitse se jollekin tekstille ja napsauta {{ui:inspector.saveDefaults}}.
Jos valitusta fontista puuttuu merkki ja sen tilalle piirtyy kysymysmerkki, {{ui:prop.font}}-kentän alla oleva huomautus kertoo puuttuvat merkit.
- **{{ui:nameTag.letterSize}}:** Kuinka suuria kirjaimet ovat tulostusalustalla X- ja Y-suunnassa, ylhäältä katsottuna; mitattuna ison kirjaimen alareunasta yläreunaan. Koko näkyy myös valitun tekstin vieressä: napsauta sitä siinä ja kirjoita toinen koko. Liukusäädin ulottuu 60 mm:iin; suurempia kirjaimia 400 mm:iin asti voi kirjoittaa suoraan.
- **{{ui:prop.height}}:** Kuinka paksuja kirjaimet ovat Z-suunnassa: näin paljon ne kohoavat pinnasta.
- **{{ui:prop.bevel}}:** Pyöristää kirjainten reunat, jotta ne näyttävät pehmeämmiltä. Asetuksella {{ui:prop.segments}} päätät, kuinka monessa portaassa.
- **{{ui:nameTag.letterEdge}}:** pyöristää tai viistää kirjainten yläreunan nimikyltin tapaan: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} tai {{ui:nameTag.edge.chamfer}}, ja säätönä on {{ui:nameTag.letterEdgeSize}} (aluksi 0,4 mm, enintään tekstin korkuinen ja korkeintaan 5 mm). Se ulottuu pidemmälle kuin {{ui:prop.bevel}}, mutta vain niin pitkälle kuin kirjainten viivat ovat leveitä: kohdassa, jossa viiva on kapeampi kuin kaksinkertainen reunan koko, reuna päättyy kapeampaan yläpintaan. Alapuoli pysyy tasaisena, joten yksittäiset kirjaimet voi liimata paikalleen jälkikäteen. STEP-tiedostossa tällainen reuna koostuu pienistä tasopinnoista. Kun jokin reuna on valittuna, se korvaa asetuksen {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** tulee näkyviin, kun jokin reuna on valittuna: {{ui:prop.textEdgeSide.top}} (oletus, alapuoli tasainen kuten edellä), {{ui:prop.textEdgeSide.bottom}} tai {{ui:prop.textEdgeSide.both}}. Alapuoli on tarkoitettu tekstille, jota käytät reikänä upotettujen kirjainten leikkaamiseen toisesta kappaleesta: leikkauksen syvyyden kokoinen {{ui:nameTag.edge.chamfer}} antaa jokaiselle kirjaimelle V-muotoisen uran, joka tulostuu ilman siltoja jopa pystysuoralla sivupinnalla. Kohdassa, jossa viiva on kapeampi kuin kaksinkertainen reunan koko, leikkaus jää vain matalammaksi – aivan kuten V-muotoisella jyrsinterällä; tulostusalustalla seisovassa kiinteässä tekstissä tällainen viiva alkaisi ilmassa, ja kenttä huomauttaa siitä. Valinnalla {{ui:prop.textEdgeSide.both}} kumpikin reuna on enintään puolet tekstin korkeudesta (silti korkeintaan 5 mm). Alapuolen pyöristys tekee tulostusalustaa vasten ylityksen, joten {{ui:nameTag.edge.chamfer}} tulostuu siinä siistimmin. Nimikyltin kerrokset säilyttävät reunansa yläpuolella.
- **Pituus:** Tekstiin mahtuu enintään 250 merkkiä. Kirjaimet säilyttävät kokonsa ja rivi pitenee tarpeen mukaan; jos haluat rivistä lyhyemmän, pienennä kirjaimia. Asetus {{ui:nameTag.letterEdge}} toimii enintään 40 merkin pituisessa tekstissä, koska pidemmän tekstin rakentaminen kestäisi minuutteja.
- **Koko:** Asetat rivin pituuden ja leveyden kuten missä tahansa muodossa. Vedä kahvoista tai kirjoita mitat.
- **{{ui:prop.textSpacing}}:** Kirjainten välinen lisätila fontin oman välistyksen lisäksi prosentteina kirjainkoosta: arvo 0 jättää välin fontin mukaiseksi, sitä suuremmat arvot vievät kirjaimia kauemmas toisistaan ja pienemmät (aina lukuun -50 asti) tiivistävät niitä, mitä oma fontti usein kaipaa. Kirjaimet säilyttävät kokonsa ja kehys seuraa riviä sekä suorassa että kaarevassa tekstissä. Välistystä ei käytetä arabiassa ja hepreassa, joiden kirjaimet liittyvät toisiinsa.
- **{{ui:prop.textStretch}}:** Aluksi pois päältä: kirjaimet säilyttävät mittasuhteensa ja pysyvät kehyksen keskellä, joten sanaa leveämmäksi tai syvemmäksi vedetty kehys jää kirjaimia suuremmaksi. Kun kytket asetuksen päälle, kirjaimet venyvät täyttämään koko kehyksen molempiin suuntiin: ison kirjaimen voi tehdä matalammaksi tai kapeammaksi, kuten Tinkercadissa. Tämä koskee suoraa tekstiä; kaarevalla tekstillä on oma kirjainkokonsa.
- **{{ui:prop.textKerning}}:** Siirtää lähemmäs toisiaan kirjainpareja, joiden väliin jää liikaa tyhjää tilaa – kuten AY, AV, LT tai To – kirjainten muodoista mitattuna jokaisessa fontissa, myös omissasi. Uusissa teksteissä se on oletuksena päällä; ennen tätä ominaisuutta tehdyissä teksteissä se on pois päältä, jotta mikään ei siirry tallennetussa suunnitelmassa. Kirjaimet säilyttävät kokonsa ja kehys mukautuu. Se toimii suorassa ja kaarevassa tekstissä, ei pystysuorassa tekstissä eikä arabiassa, hepreassa, japanissa, kiinassa tai koreassa.
- **{{ui:prop.textVertical}}:** Pinoaa kirjaimet ylhäältä alas, kunkin keskelle pystysuoraa riviä – esimerkiksi ovenpieleen tulevaa kylttiä tai kynän kylkeen kirjoitettua nimeä varten. Kehys kääntyy pystyyn ja kirjaimet säilyttävät kokonsa; asetus {{ui:prop.textSpacing}} määrää niiden välisen etäisyyden. Kaarevassa tekstissä kirjaimet muodostavat pystysarakkeen ympyrän vasemmalle puolelle kukin pystyasennossa; valinta {{ui:prop.textInwardColumn}} siirtää sarakkeen oikealle puolelle.

![Tekstin asetukset: itse teksti, kirjasin, kirjainten koko ja korkeus sekä lisää kenttiä alempana.](shot:text-settings)

Teksti on aluksi yksi kappale. Jos haluat käsitellä kirjaimia erikseen, napsauta {{ui:inspector.separateParts}}. Silloin jokainen kirjain on oma muotonsa.

**Yksittäiset kirjaimet samalle linjalle:** {{ui:nameTag.letterSize}} on ison kirjaimen korkeus, kun taas työtason mitat ovat kirjaimia ympäröivän kehyksen mittoja. Samalla kirjainkoolla ”a”-kirjaimen kehys on siksi matalampi kuin ”b”- tai ”g”-kirjaimen. Jos erillisinä teksteinä olevien kirjainten pitää sopia yhteen, valitse ne kaikki ja aseta {{ui:nameTag.letterSize}} oikealla olevassa paneelissa sen sijaan, että antaisit kehyksille saman mitan. Saman paneelin {{ui:inspector.alignBaseline}} asettaa sitten valitut tekstit samalle kirjoituslinjalle, ja ”g”-kirjaimen häntä jää sen alle. Lukittu teksti pysyy paikallaan, muuten ensimmäisenä valittu. Käsittele yksi rivi kerrallaan.

**Monta riviä:** Yhdessä tekstissä on yksi rivi. Jos haluat tehdä monirivisen kyltin tai laatan, avaa asetusten alla oleva kortti {{ui:textBlock.title}}: kirjoita rivit kohtaan {{ui:textBlock.lines}} ja valitse {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} tai {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} sekä {{ui:textBlock.step}} – arvolla 80 % jokainen rivi on viidenneksen pienempi kuin yläpuolellaan oleva. Painike luo jokaisesta rivistä oman tekstinsä edellisen alle samalla fontilla, korkeudella ja täytöllä kuin tämä teksti; ensimmäinen rivi ottaa tämän tekstin paikan. Sen jälkeen jokaiselle riville voi antaa oman koon, fontin tai värin. Nopeammin: [[Alt]]+[[Enter]] kentässä {{ui:prop.text}} avaa kortin, jossa uusi rivi alkaa kohdistimen kohdalta. Yksi ainoa rivi kortissa muuttaa itse tekstiä painikkeella {{ui:textBlock.changeText}}.

Myös suoran tai kaarevan tekstin särmiä voi viistää ja pyöristää, katso [Särmien viimeistely ja kappaleiden kovertaminen ontoksi](chapter:edges-and-hollowing). Käytä pieniä mittoja, kuten 0,2–0,5 mm, koska kirjainten viivat ovat kapeita.

## Omat fontit

Kohdan {{ui:prop.font}} alla oleva luettelo piirtää jokaisen fontin sen omilla kirjaimilla ja oman tekstisi sanoilla, joten näet etukäteen, miltä teksti tulee näyttämään. Alla olevassa ikkunassa fontit näyttävät nimensä omilla kirjaimillaan. Luettelossa toimivat nuolinäppäimet ja [[Enter]], ja kirjainta painamalla siirryt seuraavaan sillä alkavaan fonttiin.

Kahdeksan sisäänrakennetun fontin lisäksi voit käyttää mitä tahansa omaa fonttia: tietokoneellasi olevaa fonttitiedostoa tai Chromessa ja Edgessä koneelle asennettua fonttia. Valitse valikon {{ui:prop.font}} alareunasta {{ui:font.manage}}. Ikkuna {{ui:font.title}} avautuu.

- **{{ui:font.addFile}}** hyväksyy TrueType-tiedoston (`.ttf`), OpenType-tiedoston (`.otf`) tai WOFF-tiedoston (`.woff`). Voit myös yksinkertaisesti vetää tiedoston ikkunaan.
- **Windowsissa** asennetut fontit sijaitsevat Fonts-kansiossa (`C:\Windows\Fonts`). Selaimen tiedostoikkuna piilottaa sen. Avaa kansio sen sijaan Resurssienhallinnassa ja vedä fontti ikkunaan {{ui:font.title}}. Vain sinulle asennetut fontit sijaitsevat kansiossa `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, jonka myös tiedostoikkuna näyttää. Macilla fontit ovat kansioissa `/Library/Fonts` ja `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** listaa tietokoneellesi asennetut fontit. Ensimmäisellä kerralla selain kysyy, saako layerling lukea niitä. Hakukentällä löydät fontin nopeasti, ja napsautus ottaa sen käyttöön.

Jos jokin teksti on valittuna, se saa uuden fontin heti. Muussa tapauksessa fontti ilmestyy valikon {{ui:prop.font}} alle ryhmään {{ui:font.customGroup}}, ja ikkunassa oleva painike {{ui:font.use}} asettaa sen valituille teksteille. Omat fontit toimivat kuten sisäänrakennetutkin: teksti ympyrän kaarella, särmien viisteet ja pyöristykset sekä STEP-vienti toimivat kaikki samalla tavalla. Kirjaimet, jotka fontista puuttuvat, otetaan Sans-fontista.

### Arabia ja heprea

Arabiaa, persiaa, urdua ja hepreaa kirjoitetaan oikealta vasemmalle: ensimmäinen kirjain on oikealla, ja sekatekstissä kuten ”Name عربي” vain arabiankielinen sana kulkee takaperin, numerot pysyvät tavalliseen tapaan. Arabian kirjaimet liittyvät viereisiinsä kirjoitusjärjestelmän vaatimalla tavalla, ja lam-alifista tulee ligatuuri. Tämä vaatii fontin, jossa nämä merkit ovat; sisäänrakennetuissa fonteissa niitä ei ole. Lisää oma fontti, kuten Windowsin Arial, Tahoma tai Segoe UI, tai ilmainen fontti kuten Noto Naskh Arabic, Noto Sans Arabic tai Amiri. Vokaalimerkit asettuvat sen kirjaimen päälle, johon ne kuuluvat. Teksti ympyrän kaarella, ääriviiva, siluetti, kerrokset ja nimikyltit toimivat niiden kanssa samoin kuin muunkin tekstin.

### Mikä toimii missäkin selaimessa

| Selain | Valitse fonttitiedosto | Fontti tietokoneelta |
| --- | --- | --- |
| Chrome ja Edge tietokoneella, myös asennettu layerling-sovellus | kyllä | kyllä, selaimen kysymyksen jälkeen |
| Firefox | kyllä | ei |
| Safari Macilla | kyllä | ei |
| Tabletti ja puhelin | kyllä, laitteen tiedostoista | ei |

Verkkosivut eivät saa lukea asennettuja fontteja tuosta vain. Vain Chromessa ja Edgessä on siihen erillinen lupa, ja silloinkin vain suojatuilla sivuilla, eli `https`-yhteydellä kuten osoitteessa layerling.com. Kun layerling toimii `http`-yhteydellä – esimerkiksi omalla palvelimellasi tai Docker-asennuksena kotiverkossa – valinta {{ui:font.fromSystem}} puuttuu; vedä fontti silloin Resurssienhallinnasta. Muissa selaimissa valitset fonttitiedoston fonttikansiosta, ja lopputulos on sama. Jos kielsit luvan Chromessa tai Edgessä, salli se uudelleen sivuston asetuksista, osoiterivin vasemmalla puolella olevan lukon takaa.

layerling ei osaa lukea WOFF2-tiedostoja (useimmiten saatavilla on myös TTF- tai OTF-versio), fonttikokoelmia (`.ttc`, useita fontteja yhdessä tiedostossa) eikä värillisiä emojifontteja. Hyvin suurista fonteista layerling ottaa 8000 merkkiä, fontin kielen yleisimmät merkit ensin: yksinkertaistetun kiinan fontista GB2312-merkit, perinteisen kiinan fontista Big5-merkit ja japanilaisesta fontista kanjit. Molemmille kiinan muodoille tehty fontti määräytyy selaimen kielen mukaan. Muuttuvista fonteista (variable font) luetaan oletusasetus, yleensä normaali leikkaus.

Jotkin fontit, erityisesti kaunokirjoitus- ja muuttuvat fontit, piirtävät kirjaimen päällekkäisistä viivoista. layerling yhdistää ne yhtenäiseksi, siistiksi ääriviivaksi fonttia lukiessaan, jotta kappale pysyy tulostettavana. Tällaiset kirjaimet koostuvat silloin kaarien sijaan hyvin lyhyistä suorista paloista; sitä ei huomaa ulospäin.

### Missä fontit säilyvät

Oma fontti säilyy **tässä selaimessa tällä tietokoneella**. Toinen selain tai toinen tietokone ei tunne sitä ennen kuin lisäät sen sinnekin. Selaimen sivustotietojen tyhjentäminen poistaa myös fontit. Ikkunassa {{ui:font.title}} roskakori poistaa fontin selaimesta. Suunnitelmasi eivät menetä siinä mitään, kuten seuraavasta kohdasta käy ilmi.

### Suunnitelmien jakaminen oman fontin kanssa

Suunnitelma **ei tallenna fonttitiedostoa**, vaan ainoastaan kirjainten A–Z ja a–z ääriviivat, joiden mukaan kirjaimet mitoitetaan ja välistetään, sekä muiden sen tekstien käyttämien merkkien ääriviivat – myös historian aiemmissa vaiheissa olleet. Jos tekstissä lukee ”Café 2”, mukana kulkevat latinalaiset kirjaimet, é ja 2. Tämä pätee kaikkiin tallennustapoihin: selaimeen, omalle palvelimelle, `.lyl`-tiedostoon sekä kohtaan {{ui:myShapes.title}}.

Tästä seuraa:

- **Suunnitelma avautuu oikein kaikkialla**, myös tietokoneella, jolla kyseistä fonttia ei ole. Tekstit näyttävät samalta, ja niitä voi siirtää, kiertää, skaalata ja pyöristää.
- **Uudet kirjaimet vaativat fontin.** Jos joku ilman fonttia kirjoittaa kirjaimen, jota suunnitelma ei tuonut mukanaan, layerling piirtää sen Sans-fontilla. Luettelossa {{ui:prop.font}} fontti saa silloin merkinnän {{ui:font.fromDesign}}. Fonttitiedoston lisääminen tuo kaikki kirjaimet takaisin.
- **Vientitiedostot sisältävät vain geometriaa.** STL, 3MF, OBJ, STEP ja SVG sisältävät kappaleita ja ääriviivoja, eivät fonttia.
- **Vanhemmat layerling-versiot** eivät vielä tunne omia fontteja ja piirtävät tällaiset tekstit Multilanguage-fontilla.

**Lisenssit:** Fontit ovat tekijänoikeudella suojattuja, ja niiden lisenssi kertoo, mitä niillä saa tehdä. Upotetut kirjainten ääriviivat ovat sama asia kuin mitä PDF-tiedostot ottavat mukaansa fontista, ja useimmat lisenssit sallivat sen. Suunnitelma kantaa aina mukanaan A–Z ja a–z, kun taas PDF säilyttää yleensä vain käytetyt kirjaimet. Jotkin kaupalliset fontit kuitenkin kieltävät jopa yksittäisten kirjainten välittämisen eteenpäin. Ennen kuin jaat tai julkaiset omaa fonttia käyttävän suunnitelman, tarkista fontin lisenssi. Ilmaisia fontteja, kuten Google Fontsin fontteja (yleensä SIL Open Font License -lisenssillä), voi jakaa huoletta. Tulostetun osan tai viedyn STL-tiedoston kohdalla sillä ei ole väliä: niissä ei enää ole fonttia, ainoastaan geometriaa.

## Kohotettu tai kaiverrettu

- **Kohotettu:** Aseta teksti pinnalle ja ryhmitä se kappaleen kanssa. Se kohoaa pinnasta reliefinä.
- **Kaiverrettu:** Vaihda tekstin tilaksi {{ui:inspector.hole}}, upota sitä hieman pinnan sisään ja ryhmitä se kappaleen kanssa. Silloin kirjaimet kaivertuvat pintaan.

Jos haluat tekstiä sivupinnalle, aseta ensin työtaso kyseiselle pinnalle, katso [Näkymä ja työtaso](chapter:view-and-workplane).

## Sapluunat: sillat kirjainten keskiosille

Kun teksti leikataan levyn läpi, O:n, A:n ja B:n kaltaisten kirjainten keskiosa irtoaa: se jää irralleen kirjaimen sisään ja putoaa pois. Työkalu {{ui:stencilBridges.title}} pitää sen kiinni levyssä pienillä silloilla sapluunan tapaan.

![Sapluuna: pienet sillat pitävät kirjainten B, O ja A keskiosat paikoillaan.](shot:stencil)

1. Vaihda tekstin tilaksi {{ui:inspector.hole}}, anna sen ulottua levyn läpi ja valitse molemmat – olivatpa ne ryhmitettyjä tai eivät.
2. Napsauta valintanauhan ryhmässä {{ui:editor.section.splitShape}} työkalua {{ui:stencilBridges.title}}, napsauta valintaa hiiren oikealla painikkeella tai etsi se pikanäppäimellä [[Ctrl]]+[[K]]. Sillat näkyvät oranssina tulevilla paikoillaan.
3. Aseta {{ui:stencilBridges.width}} ja {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} alkaa levyn paksuudesta; matalammat sillat asettuvat tasan levyn alareunan kanssa, keskelle tai tasan yläreunan kanssa sen mukaan, mitä {{ui:stencilBridges.position}} sanoo. Maalaussapluunassa ylhäällä olevat sillat jättävät alapuolelleen tilaa maalille.
4. Painike {{ui:stencilBridges.apply}} ryhmittää sillat levyn kanssa.

Jokainen silta on tavallinen laatikko: avaa ryhmä, jos haluat siirtää siltaa, poistaa sellaisen tai lisätä oman. Jos muutat tekstiä myöhemmin, valitse ryhmä ja napsauta uudelleen {{ui:stencilBridges.title}}; uudet sillat korvaavat vanhat. Pelkästään kaiverrettuun tekstiin, joka ei mene läpi, ei tule siltoja, koska siitä ei putoa mitään pois. Laseria tai leikkuria varten DXF- ja SVG-vienti lisäävät samat sillat, katso [Tiedostot, tallentaminen ja jakaminen](chapter:files-and-saving).

## Ääriviiva, siluetti ja leveämpi

Tekstiä ei tarvitse rakentaa täytettyinä kirjaimina. Ominaisuuksien asetus {{ui:prop.textFill}} tarjoaa samat vaihtoehdot kuin Tinkercad:

- **{{ui:prop.textFill.filled}}:** kirjaimet sellaisinaan.
- **{{ui:prop.textFill.outline}}:** viiva kirjainten ääriviivaa pitkin, puoliksi sisä- ja puoliksi ulkopuolella.
- **{{ui:prop.textFill.outer}}:** viiva kirjainten ulkopuolella.
- **{{ui:prop.textFill.inner}}:** viiva kirjainten sisäpuolella.
- **{{ui:prop.sketchFill.grow}}:** täytetyt kirjaimet, kauttaaltaan viivan leveyden verran paksumpina; toisiaan koskettavat kirjaimet kasvavat yhdeksi kappaleeksi.
- **{{ui:prop.sketchFill.shrink}}:** täytetyt kirjaimet, kauttaaltaan viivan leveyden verran ohuempina, esimerkiksi upotuksen välykseksi.

Kun valittuna on jokin muu kuin {{ui:prop.textFill.filled}}, luettelon alle ilmestyy kaksi asetusta: {{ui:prop.sketchLineWidth}} määrää viivan paksuuden tai sen, kuinka paljon kirjaimet levenevät tai kapenevat, ja {{ui:sketch.strokeJoin}} sen, miten viiva kiertää kulmat ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} tai {{ui:sketch.strokeJoin.miter}}). Niiden alla {{ui:prop.sketchSilhouette}} jättää pois O-, A- tai e-kirjainten reiät.

Ulkoviiva, keskitetty ääriviiva ja {{ui:prop.sketchFill.grow}} kasvattavat tekstin kehystä, mutta kirjaimet säilyttävät kokonsa. Jos {{ui:prop.sketchFill.shrink}} ei jätä kirjaimista mitään jäljelle, {{ui:prop.textFill}}-kohdan alla näkyy varoitus; tyhjä teksti ei leikkaa mitään ja jää pois viennistä. Asetukset {{ui:prop.bevel}} ja {{ui:prop.segments}} ovat saatavilla vain täytetyille kirjaimille.

## Kerrokset ja nimikyltit

Moniväritulostukseen tarkoitettu nimikyltti on kerrostettu teksti: päällä ovat kirjaimet, niiden alla sama teksti hieman leveämpänä toisella värillä ja alimpana reiätön levy kolmannella värillä. layerling tekee sen yhdellä napsautuksella:

- **Uusi nimikyltti:** valitse muotokirjastosta {{ui:shape.nameTag}} ja aseta se paikalleen. Siinä lukee ”Nimi” valkoisin kirjaimin punaisella reunuksella ja tummalla pohjalevyllä.
- **Tekstistä:** valitse teksti ja napsauta sen asetusten yläreunassa {{ui:nameTag.makeLayers}}.

Kaikki kyltin asetukset ovat asetusten yläreunassa olevassa kortissa {{ui:nameTag.title}}:

- **{{ui:prop.text}}** ja **{{ui:prop.font}}**, myös omat fontit. Kyltti kasvaa sanojen mukana.
- **{{ui:nameTag.letterSize}}:** kuinka korkeita isot kirjaimet ovat millimetreinä. Kaikki kerrokset mukautuvat ja pysyvät kohdakkain. Liukusäädin ulottuu 60 mm:iin; suurempia kirjaimia 400 mm:iin asti voi kirjoittaa suoraan.
- **{{ui:iconTag.iconWidth}}:** kuinka leveä valmis kyltti on leveimmästä kohdastaan ilman avaimenperän korvaketta, millimetreinä. Kirjaimet suurenevat tai pienenevät sen mukaan; kerroksen lisäleveys jättää kirjaimet ennalleen. Kaarevalla, venytetyllä tai pystysuoralla tekstillä tätä kenttää ei ole. Alempi rivi kortissa näyttää kohdan {{ui:iconTag.finishedSize}} korvakkeen kanssa.
- **{{ui:nameTag.logo}}:** yrityksen tai seuran logo kirjainten vieressä, esimerkiksi nimikylttiin. Napsauta {{ui:nameTag.logoAdd}} ja valitse SVG-, PNG- tai JPG-tiedosto; kuva jäljennetään kuten kuvakekyltissä. {{ui:nameTag.logoPlace}} asettaa sen kirjainten {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} tai {{ui:nameTag.logoPlace.top}}, {{ui:nameTag.logoSize}} asettaa sen pidemmän sivun millimetreinä. Logo tulostetaan yhdellä värillä, sillä on oma rivinsä kirjainten alla kohdassa {{ui:nameTag.layers}} ja se on yhtä korkea kuin kirjaimet; alemmat kerrokset kiertävät kirjaimet ja logon yhdessä, ja valmis leveys sisältää logon. Vain suora teksti, ei pystyyn käännetty eikä kaareva.
- **{{ui:prop.textVertical}}:** nostaa kyltin pystysuuntaiseksi niin, että kirjaimet ovat allekkain ja kaikki kerrokset seuraavat mukana.
- **{{ui:nameTag.twoLines}}:** katkaisee nimen ensimmäisestä välilyönnistä ja asettaa sanat allekkain, kumpikin rivi keskitettynä. Kirjaimet säilyttävät kokonsa; yhden sanan nimi pysyy yhdellä rivillä. Ei pystysuoralle eikä kaarevalle tekstille.
- **{{ui:nameTag.plate}}:** muuttaa jokaisen kirjainten alla olevan kerroksen suorakulmioksi koko tekstin ja logon ympärille sen sijaan, että se seuraisi kirjainten ääriviivaa. Kerroksen lisäleveys määrää reunuksen ja pyöristää kulmat. Vain suora teksti.
- **{{ui:nameTag.cable}}:** kouru alapinnassa, jotta kyltin voi painaa kaapeliin (USB, verkko) ja se pysyy siinä kaapelimerkkinä (Discussion #2887). {{ui:nameTag.cableDiameter}} on kaapelin, työntömitalla mitattuna; tulostimen välys lisätään. {{ui:nameTag.cableGrip}} kertoo, kuinka paljon kaapelia kapeampi aukko alapinnassa on: enemmän pitää tiukemmin, mutta on vaikeampi painaa paikalleen. Kouru kulkee koko pituudelta kirjainten keskikohdan alla, ylhäällä 45°:n kärki, joten kyltti tulostuu kirjaimet ylöspäin ilman tukia; alin kerros tehdään niin paksuksi kuin kouru vaatii, ja halkaisijan alla oleva rivi kertoo paksuuden ja aukon leveyden. Vain suoralle tekstille eikä yhdessä takapuolen tekstin kanssa.
- **{{ui:nameTag.layers}}:** yksi rivi kerrosta kohden, ylhäältä alas. Jokaisella rivillä on väri (napsauta värillistä neliötä), kuinka paljon kerros on kirjaimia leveämpi, sen korkeus sekä {{ui:nameTag.noHoles}}, joka täyttää O:n ja A:n kaltaisten kirjainten reiät. Asetus {{ui:nameTag.corners}} määrää, miten leveämpi kerros kiertää kirjainten kulmat: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} tai {{ui:nameTag.corner.miter}}. Ylin rivi on itse kirjaimet. **+** lisää kerroksen pohjalle, **–** poistaa alimman kerroksen. Kyltissä on kahdesta kuuteen kerrosta. Värillinen neliö avaa perusvärit rivinsä alle; valinta {{ui:inspector.custom}} on selaimen oma värivalitsin.
- **{{ui:nameTag.keyring}}:** lisää alimpaan kerrokseen suoran, pyöreäpäisen korvakkeen, jossa on reikä avaimenperälle; korvake kasvaa reiän mukana. Oletuksena oleva 3 mm reikä tekee 6,5 mm leveän korvakkeen, joka ulottuu 6,75 mm ulospäin niin, että reiän reuna on 2 mm päässä alimman kerroksen reunasta. Valitse {{ui:nameTag.keyringDiameter}} ja {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} tai {{ui:nameTag.side.top}}. Valinta {{ui:nameTag.side.free}} irrottaa reiän kyltistä ja laittaa sen viereen oman muodon {{ui:nameTag.keyringTab}} alimman kerroksen värisenä ja korkuisena: tavallisen muodon, jota voit siirtää ja kiertää kahvoistaan juuri sinne, missä kyltti sitä tarvitsee. Kun korvake on paikallaan, sen ominaisuuksissa oleva {{ui:nameTag.keyringTabFix}} tekee siitä osan lähintä kylttiä juuri siihen kohtaan: reikä lävistää jokaisen kerroksen, johon se ulottuu, korvake liittyy alimpaan kerrokseen ja molemmat pysyvät kirjainten kyseisessä kulmassa, kun sanat tai koko muuttuvat. Valinta {{ui:nameTag.side.free}} tuo korvakkeen takaisin esiin siihen kohtaan missä se oli, jotta voit siirtää sitä uudelleen. Reikä lävistää jokaisen kerroksen, jota se koskettaa, ja korvake liikkuu mukana, kun muutat sanoja, kirjainkokoa tai fonttia. Asetus {{ui:nameTag.keyringAlong}} siirtää korvaketta ylös tai alas sivuansa pitkin (yläreunassa vasemmalle tai oikealle) aina siihen asti, mistä se alkaisi ylittää sivun; 0 on keskellä. Käytä sitä, kun sivun keskikohta osuu tyhjään kohtaan – kuten J-kirjaimen vieressä – ja siirrä korvake ulospäin työntyvän kirjaimen osan kohdalle. {{ui:nameTag.keyring2}} lisää toisen korvakkeen ja reiän toiselle sivulle kyltin ripustamiseksi molemmista päistä; se alkaa vastakkaiselta sivulta ja sillä on oma {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} ja {{ui:nameTag.keyringAlong}}. Molemmat korvakkeet voivat olla myös samalla sivulla, esimerkiksi ylhäällä: valitse toiselle reiälle sama {{ui:nameTag.keyringSide}}, jolloin ensimmäinen korvake siirtyy sivun alkuun ja toinen sen loppuun ja kyltti roikkuu suorassa; {{ui:nameTag.keyringAlong}}-liukusäätimet pysähtyvät, kun korvakkeet koskettaisivat toisiaan.
- **{{ui:nameTag.letterEdge}}:** pyöristää tai viistää ylimmän kerroksen kirjainten yläreunan niin kuin tulostettu kyltti viimeistellään: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} tai {{ui:nameTag.edge.chamfer}}, ja säätönä on {{ui:nameTag.letterEdgeSize}} (aluksi 0,4 mm, enintään kerroksen korkuinen ja korkeintaan 5 mm). Se toimii jokaisella fontilla enintään 40 merkin tekstissä. Reuna on osa kirjainten kolmioverkkoa, joten särmätyökalu käsittelee tällaista tekstiä verkkona, mikä on näin hienolle tekstille raskasta; valitse reuna sen sijaan täältä. STEP-tiedostossa se koostuu pienistä tasopinnoista.
- **{{ui:nameTag.flush}}:** upottaa kirjaimet ja reunuksen alimpaan kerrokseen niin, että kaikki värit päättyvät samalle tasaiselle pinnalle; tulosta kyltti etupuoli alaspäin tulostusalustaa vasten. Alin kerros on pohjarunko: sen korkeus on koko kyltin paksuus. {{ui:nameTag.flushDepth}} määrää, kuinka syvälle sen yläpuoliset kerrokset menevät yhteensä – aluksi 0,8 mm, mikä riittää useimmille PLA-muoveille; läpikuultavampi filamentti (PETG, jotkin valkoiset) vaatii enemmän, joten tulosta koekappale. Kun tämä asetus on päällä, ylempien kerrosten korkeudet ovat harmaina.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** kytkin kortin yläosassa. {{ui:tagBack.back}} laittaa alapuolelle tekstin, kuten puhelinnumeron tai sähköpostiosoitteen kadonneen avainnipun varalta: Enter aloittaa uuden rivin, rivit keskitetään, ja {{ui:tagBack.size}}, {{ui:tagBack.depth}} sekä {{ui:tagBack.fill}} määräävät ulkonäön. Kirjaimet upotetaan alimpaan kerrokseen peilikuvana, jotta ne ovat oikein päin luettavissa, kun käännät kyltin sivusuunnassa ympäri; valitsemalla {{ui:tagBack.back}} näet kyltin käännettynä paikallaan samalla kun tulostusalusta ja näkymä pysyvät ennallaan. Valinnalla {{ui:tagBack.fill}} oma kyseisen värinen osansa täyttää kirjaimet tasaisesti; 3MF-tiedostossa se on oma osansa ja värinsä. Yksittäinen rivi pysyy täsmälleen keskellä; kaksi tai useampi rivi, jotka eivät mahdu siihen, siirtyvät ylös tai alas. Jos teksti ei silti mahdu, kirjaimia pienennetään aina 2,5 mm:iin saakka, ja kortti kertoo korkeuden; {{ui:tagBack.size}} on tällöin suurin sallittu koko. Vain se, mikä ei mahdu edes 2,5 mm:n koossa, leikkautuu pois 1 mm reunan sisäpuolelta, ja kortti ilmoittaa siitä. Kohdassa {{ui:tagBack.font}} taustapuolelle voi valita oman fontin; nimikyltin taustapuoli käyttää kyltin fonttia, ellet valitse muuta ({{ui:tagBack.fontSame}} on ensimmäinen vaihtoehto). Yksinkertainen fontti taustapuolella auttaa, jos kaunokirjoitusfontti tekee sähköpostiosoitteesta liian leveän. Kaarevalla tekstillä ei ole taustapuolta.

![Nimikilpi, jossa nimi on kahdella rivillä suorakulmaisella levyllä, ja vieressä Nimikilpi-kortin asetukset.](shot:name-tag-plate)

![Nimikyltti käännettynä ympäri: kortin Taustapuoli-näkymä puhelinnumeron ja sähköpostiosoitteen kanssa, ja teksti upotettuna alapuolelle.](shot:name-tag-back)

![Nimikyltti ylösalaisin käännettynä: kaapelin kouru kulkee alapinnan koko pituudelta; kytkin Kaapelikouru ja kaapelin halkaisija ovat oikealla olevassa kortissa.](shot:name-tag-cable)

Jokainen muutos näkyy heti. Kyltti on nippu: se liikkuu yhtenä kokonaisuutena, ja jokainen kerros pysyy omana kappaleenaan omassa värissään juuri niin kuin viipalointiohjelma vaatii ne moniväritulostusta varten. Jos haluat pyöristää tai viistää yhden kerroksen särmät, napsauta {{ui:group.editBundle}} ja valitse kerros, katso [Särmien viimeistely ja kappaleiden kovertaminen ontoksi](chapter:edges-and-hollowing).

### Monta nimikylttiä kerralla

Kirjoita nimet kenttään {{ui:textLayers.names}}, yksi riviä kohden, enintään sata nimeä. Alla oleva painike kertoo, kuinka monta kylttiä se tekee, esimerkiksi ”Luo 12 nimikylttiä”. Jokainen kyltti saa samat kerrokset, kirjainkoon ja avaimenperän reiän ja on oma kohteensa; ne asetellaan riveihin ensimmäisen alle 5 mm välein. Myös tavallisella tekstillä on nimiluettelo alempana asetuksissaan.

## Kuvakekyltit

Kuvakekyltti on sama kyltti, mutta kirjainten sijaan siinä on SVG-kuvake: sydän, pilvi tai seuran logo. Päällä on kuvake, sen alla sama ääriviiva hieman leveämpänä toisella värillä ja alimpana reiätön levy.

![Kuvakekyltti: päällä sydän, leveämpi reuna toisella värillä ja levy, jossa on reikä avainrenkaalle.](shot:icon-tag)

- **Uusi kuvakekyltti:** valitse muotokirjastosta {{ui:shape.iconTag}}. Pieni ikkuna avautuu: napsauta {{ui:iconTag.browse}}, valitse SVG-, PNG- tai JPG-tiedosto, tarkista kuva, kirjoita kyltin {{ui:iconTag.width}} (leveimmästä kohdasta ilman avaimenperän korvaketta: kuvakkeen koko lasketaan siitä) ja napsauta {{ui:iconTag.ok}}. Kyltti asetetaan tulostusalustan keskelle samoilla kerroksilla kuin uusi nimikyltti.
- **Luonnoskappaleesta:** tuodun SVG-tiedoston tai itse piirtämäsi luonnoksen asetusten yläosassa on painike {{ui:nameTag.makeLayers}}.

Asetusten yläosassa oleva kortti {{ui:iconTag.title}} sisältää:

- **{{ui:iconTag.replace}}:** asettaa kylttiin toisen tiedoston (SVG, PNG tai JPG) kuvakkeen; kerrokset ja leveys pysyvät ennallaan.
- **{{ui:iconTag.iconWidth}}:** kuinka leveä valmis kyltti on leveimmästä kohdastaan ilman avaimenperän korvaketta, millimetreinä. Kuvake ja alimman yläpuolella olevat kerrokset seuraavat mukana ja pysyvät kohdakkain; leveämpi kerros pienentää kuvaketta, ei levennä kylttiä.
- **{{ui:nameTag.layers}}:** samat rivit kuin nimikyltissä – väri, kuinka paljon leveämpi, {{ui:nameTag.corners}}, korkeus ja {{ui:nameTag.noHoles}}, **+** ja **–**, kahdesta kuuteen kerrosta. Ylin rivi on itse kuvake.
- **{{ui:nameTag.flush}}** ja **{{ui:nameTag.flushDepth}}:** kuten nimikyltissä: kuvake ja reunus uppoavat alimpaan kerrokseen ja kaikki värit päättyvät yhdelle tasaiselle pinnalle.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** kuten nimikyltissä: tekstiä alapuolelle, esimerkiksi puhelinnumero.
- **{{ui:nameTag.keyring}}:** kuten nimikyltissä: avaimenperän reikä jokaisen kerroksen läpi, sekä alimmassa kerroksessa pyöreäpäinen korvake kuvakkeen ulkopuolella. {{ui:nameTag.keyringDiameter}} ja {{ui:nameTag.keyringSide}} määräävät sen koon ja sijainnin; {{ui:nameTag.side.free}} luo oman erillisen korvakkeen kuten nimikyltissä. Korvake tehdään kuvakkeen ääriviivan mukaan, joten hyvin rosoisessa kuvakkeessa kannattaa tarkistaa, missä se kohtaa pohjalevyn. {{ui:nameTag.keyringAlong}} siirtää korvaketta sivuansa pitkin kuten nimikyltissä.
- **{{ui:iconTag.count}}:** kuinka monta kylttiä haluat, 1–100. Painike {{ui:iconTag.fill}} laskee määrän asetuksissa valitun tulostimen tulostusalustan perusteella, pienille logoille täyden alustallisen. Alla oleva painike luo kyltit 5 mm välein aseteltuina tulostusalustan keskelle; ensimmäinen on itse alkuperäinen kyltti.

SVG-tiedostossa on oltava suljettuja ääriviivoja; pelkistä avoimista viivoista koostuvasta piirroksesta ei voi tehdä kylttiä. Luonnoskappale, jonka täyttönä on viiva, säilyttää sen: tuon viivan alue toimii kuvakkeena.

**Kuva (PNG tai JPG)** jäljitetään ääriviivaksi, ja esikatselu näyttää ääriviivan. Kohdassa {{ui:iconTag.part}} valitset, tuleeko kuvakkeeksi {{ui:iconTag.part.dark}} vai {{ui:iconTag.part.light}}; oletuksena valitaan osa, joka ei ole taustaa. Läpinäkyvällä taustalla on kolmas vaihtoehto, {{ui:iconTag.part.whole}}: kaikki, mikä ei ole läpinäkyvää, väristä riippumatta, yhtenä umpinaisena muotona ilman sen sisällä olevia viivoja. Jos kuvassa ei ole läpinäkyvyyttä, vaihtoehto näkyy harmaana. Läpinäkyvät pikselit eivät koskaan kuulu kuvakkeeseen. SVG, joka sisältää vain yhden kuvan – kuten Inkscape tallentaa tuodun bittikarttakuvan – jäljitetään samalla tavalla. Ääriviiva seuraa pikseleitä, joten pienestä kuvasta tulee rosoinen reuna: vähintään muutaman sadan pikselin kokoiset kuvat toimivat parhaiten. Painike {{ui:iconTag.replace}} avaa saman ikkunan kuvan kanssa, joten valitset osan sielläkin; piirretty SVG tulee kylttiin heti.

## QR-koodit

QR-koodi muuttaa tekstin tai verkko-osoitteen kuvioksi, jonka puhelimen kamera pystyy lukemaan: linkki verkkokauppaasi kyltissä, Wi-Fi-verkon nimi lasinalusessa tai puhelinnumero avaimenperässä.

Valitse muotokirjastosta {{ui:shape.qrCode}}. Ikkuna avautuu, ja kohdistin on jo valmiiksi tekstikentässä:

- **{{ui:qrCode.text}}:** koodin sisältö. Enter luo koodin, Shift+Enter aloittaa uuden rivin. Kentän alla näet, kuinka paljon tilasta on käytetty; ääkköset ja muut erikoismerkit vievät kaksi tavua. Jos teksti on liian pitkä, kenttä ilmoittaa siitä.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q tai H. Korkeampi taso on yhä luettavissa, vaikka osa koodista likaantuisi tai naarmuuntuisi (L noin 7 %, M 15 %, Q 25 %, H 30 %), mutta vaatii samalle tekstille enemmän moduuleja, jolloin jokaisesta moduulista tulee pienempi. Oletuksena on valittuna M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} luo pelkän koodin, 4 mm korkeana. {{ui:qrCode.style.raised}} nostaa sen 1 mm korkeuteen 3 mm paksulle valkoiselle laatalle kaksivärisenä nippuna, jolloin moniväritulostus tulostaa koodin tummana ja laatan vaaleana. {{ui:qrCode.style.engraved}} kaivertaa koodin 1 mm syvyyteen laattaan.
- **{{ui:qrCode.sizeBy}}:** kirjoita koko koodin {{ui:qrCode.sizeBy.width}} (aluksi 40 mm) tai yhden moduulin koko; toinen lukema näkyy alla. Alle 0,8 mm moduuleista tulee varoitus. Se on nyrkkisääntö 0,4 mm:n suuttimelle, ei tae: tulostin, materiaali, värit ja puhelin vaikuttavat kaikki lopputulokseen.
- **{{ui:qrCode.quietZone}}:** skannerit tarvitsevat koodin ympärille neljän moduulin levyisen tyhjän reunuksen. Laatalla reunus on osa laattaa; kytke se pois päältä vain, jos laatta tulee suuremman vaalean pinnan päälle. Pelkässä koodissa ei ole omaa reunusta: jätä tilaa vapaaksi sen ympärille.
- **Korkeudet:** koodin korkeus, tai laatalla koodin korkeus tai kaiverrussyvyys sekä laatan paksuus.

![QR-koodi-ikkuna: kirjoitettu osoite, sen alla valmis koodi ja virheenkorjauksen taso.](shot:qr-code)

Wi-Fi-koodiin, jolla vieraat pääsevät verkkoon skannaamalla, kirjoita verkko kenttään {{ui:qrCode.text}} näin: `WIFI:T:WPA;S:name;P:password;;`, S: jälkeen verkon nimi ja P: jälkeen sen salasana. WPA tarkoittaa myös WPA2:ta ja WPA3:a; avoimelle verkolle kirjoita `T:nopass` ja jätä P:-osa pois. Jos nimessä tai salasanassa on `\`, `;`, `,`, `:` tai `"`, kirjoita merkin eteen kenoviiva.

Esikatselu näyttää koodin sellaisena kuin se rakennetaan. Painike {{ui:qrCode.ok}} asettaa sen tulostusalustan keskelle.

Koodi on kappale siinä missä muutkin: siirrä sitä, kierrä sitä, skaalaa sitä (pidä leveys ja syvyys samassa suhteessa, muuten koodi venyy), ryhmitä se tai tee siitä reikä ja ryhmitä se omaan osaasi kaivertaaksesi sen siihen. Skaalaaminen skaalaa koko koodin; jokainen moduuli pysyy neliönä.

Koodin asetusten yläreunassa olevassa kortissa {{ui:qrCode.title}} on sen teksti. Muuta tekstiä ja napsauta {{ui:qrCode.regenerate}}: koodi rakennetaan uudelleen paikoilleen ja nykyisen levyisenä. Virheenkorjaus, suoja-alue ja rakenne pysyvät aiempien valintojen mukaisina; muita muutoksia varten luo uusi koodi kirjastosta.

Skannaa koodi puhelimellasi ennen tulostusta ja vielä uudelleen tulostuksen jälkeen. Tumma kuvio vaalealla pohjalla luetaan parhaiten; kaikki puhelimet eivät osaa lukea vaaleaa koodia tummalla laatalla.

## Valokirjaimet

Muotokirjaston {{ui:shape.lightLetters}} tuottaa valokyltin osat: kaupan nimen, kahvilan OPEN-kyltin tai lapsen nimen sängyn yläpuolelle. Jokaisesta kirjaimesta tulee ontto kotelo, jonka sisällä on tilaa LED-nauhalle, ja vaalea kansi, joka asetetaan sen etupuolelle.

Valitse muotokirjastosta {{ui:shape.lightLetters}}, kirjoita sanasi kohtaan {{ui:lightLetters.text}} ja valitse fontti. Myös omat fonttisi toimivat, ja Enter aloittaa uuden rivin. Kuva näyttää kyltin valaistuna: pisteet ovat ledejä, kaapeli kulkee kirjainten välisten aukkojen läpi, ja nauhallesi liian kapeat viivat muuttuvat punaisiksi. Kuvan alla oleva huomautus nimeää nämä kirjaimet ja kertoo, mistä kirjainkorkeudesta alkaen nauha mahtuu kaikkialle.

![Valokirjainten ikkuna: kirjoitettu sana ja kuvassa valaistu kyltti, jossa näkyy LED-nauhan reitti.](shot:light-letters)

Tekstin sijasta voit valita kohdan {{ui:lightLetters.source.outline}}: valitse ensin litteä kappale, kuten sydän, luonnos tai tuotu logo, ja napsauta {{ui:lightLetters.useSelection}}, tai valitse SVG-tiedosto.

- **{{ui:lightLetters.depth}}:** ledit näkyvät yksittäisinä pisteinä, jos ne ovat liian lähellä kantta. Nyrkkisääntönä kannen pitäisi olla ledeistä vähintään yhtä kaukana kuin ledit ovat toisistaan: noin 17 mm, kun ledejä on 60 metrillä, ja 8 mm, kun niitä on 120. COB-nauhoissa ei näy pisteitä, joten ne voivat olla lähempänä. Kuvan alla oleva huomautus laskee tämän omalle kyltillesi.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, jolloin myös sen reuna hohtaa, tai reunan tasalla {{ui:lightLetters.cover.in}}, jolloin ympärille jää tumma reuna. Tulosta kansi valkoisesta tai läpikuultavasta filamentista 1–2 mm:n paksuisena. {{ui:lightLetters.cover.fused}} sopii tulostimille, joissa on useita värejä: kannesta ja seinämästä tulee yksi osa, ja takalevy nauhoineen painetaan paikalleen takaapäin.
- **{{ui:lightLetters.clearance}}** ja **{{ui:lightLetters.grip}}:** tilan lähtöarvo on tulostimesi välys, kun olet mitannut sen [sovitustestillä](chapter:printing). Kannen pienet rivat pitävät sen kiinni ilman liimaa. Tulosta ensin yksi kirjain: jos kansi on liian tiukka, anna sille enemmän tilaa, ja jos se on löysä, lisää pitoa.
- **{{ui:lightLetters.section.strip}}:** valitse nauhan leveys; useimmat ovat 8 tai 10 mm leveitä. Litteänä nauha valaisee suoraan kanteen, mutta tavallinen nauha ei taivu sivusuunnassa, joten leikkaa se mutkissa merkkien kohdalta. {{ui:lightLetters.stripPlace.wall}} se seuraa jokaista kaarta ja mahtuu ohuempiin kirjaimiin. Ura tai matalat listat voivat näyttää, mihin nauha tulee. Leveässä muodossa, kuten sydämessä, se kulkee useassa rivissä.
- **{{ui:lightLetters.section.mounting}}:** kaapelireikä ensimmäisessä tai jokaisessa kirjaimessa, aukot kirjaimesta toiseen sekä ruuvinreiät tai avaimenreiät takalevyssä. Kohdassa {{ui:lightLetters.base}} liität kirjaimet toisiinsa niiden takana kulkevalla kiskolla, niiden ääriviivaa seuraavalla levyllä tai suorakulmiolla; muuten jokainen kirjain on oma kappaleensa, mikä sopii tulostusalustaa suuremmille kylteille.
- **Omat paikat:** kuvan siniset pisteet ovat kaapelireikä ja kiinnitysreiät. Vedä piste haluamaasi kohtaan tai valitse se ja käytä nuolinäppäimiä. Seinämälle vedetty kaapelireikä menee kyseisen seinämän läpi, joten kaapeli voi tulla ulos myös sivulta tai alhaalta. {{ui:lightLetters.addCable}} ja {{ui:lightLetters.addMount}} lisäävät reiän, kaksoisnapsautus poistaa sen, ja {{ui:lightLetters.placesReset}} jättää paikat taas ohjelman valittaviksi.
- **{{ui:lightLetters.section.stand}}:** hyllyllä tai tiskillä seisovalle kyltille. {{ui:lightLetters.stand.each}} antaa sinun asetella kirjaimet vapaasti, {{ui:lightLetters.stand.linked}} lukittuvat toisiinsa sivuilta lohenpyrstöillä, ja {{ui:lightLetters.stand.whole}} kannattaa koko sanan. Kirjaimet liukuvat paikalleen takaapäin lohenpyrstöllä, jossa on yhtä paljon tilaa kuin kansien ympärillä. Jalusta on ontto: kaapeli kulkee kirjaimen alaosan läpi alas ja ulos alareunan lovesta. Valinnalla {{ui:lightLetters.standScrews}} siihen tulee reiät, joista sen voi kiinnittää lautaan. Pieni kuva näyttää sen ylhäältä, ja pisteitä vedetään myös siinä.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} asettaa jokaisen osan litteäksi, valmiina viipalointiohjelmaan. {{ui:lightLetters.layout.assembled}} näyttää valmiin kyltin.

{{ui:lightLetters.ok}} rakentaa osat tarkkoina CAD-kappaleina yhteen nippuun. 3MF- tai STEP-tiedostossa ne ovat erillisiä kappaleita, kotelot tummia ja kannet vaaleita. Kyltti säilyttää asetuksensa: sen ominaisuuksissa {{ui:lightLetters.edit}} avaa ikkunan uudelleen ja luo kyltin uudelleen paikoilleen.

Muutama vinkki kokoamiseen: tumma tai musta kotelo pitää valon sisällä, ja valkoinen nauha valkoisen kannen alla on kirkkain. Aseta nauha paikalleen ennen kuin painat kannet kiinni, ja kokeile sitä ensin. Käytä vain pienoisjännitteisiä nauhoja (5, 12 tai 24 V) ja niille sopivaa virtalähdettä, älä koskaan verkkojännitettä tulostetussa kotelossa. PLA pehmenee noin 55 °C:ssa; kirkkaille nauhoille, lämpimään näyteikkunaan tai ulkokäyttöön PETG tai ASA on parempi valinta.

## LED-letkun pidike

{{ui:shape.tubeHolder}} avaa saman ikkunan kylttiä varten, jossa ei ole kansia: avoin ura, johon painetaan LED-letku, taipuisa silikoniletku, jota myydään nimellä neon flex. Kohdassa {{ui:lightLetters.form}} vaihdat näiden välillä, joten jokaisen sanan voi tehdä kummallakin tavalla.

Valitse litteä kappale, SVG tai teksti. Myös avoin viiva käy: SVG ilman täyttöä tai luonnos, jossa {{ui:sketch.strokeOn}} on päällä. {{ui:lightLetters.way}} ratkaisee, seuraako ura muodon reunaa vai sen viivojen keskikohtaa.

- **{{ui:lightLetters.tubeSize}}** ja **{{ui:lightLetters.proud}}:** 12 mm korkea letku, joka työntyy ulos 4 mm, on urassaan 8 mm syvällä.
- **{{ui:lightLetters.bend}}** ja **{{ui:lightLetters.corners}}:** liian tiukasti taivutettu letku taittuu ja jää siitä kohdasta pimeäksi. Ura pyöristetään sitä varten, tai letku katkaistaan kulmassa. Jos kumpikaan ei auta, kuva on punainen, ja sen alla lukee, mistä koosta alkaen letku mahtuu.
- **{{ui:lightLetters.endRoom}}** ja **{{ui:lightLetters.cutStep}}:** ikkuna luettelee leikattavat palat kirjain kirjaimelta. Letkussa ei ole haaroja: missä viivat kohtaavat, yksi pala jatkuu läpi ja toinen päättyy sen viereen.
- **{{ui:lightLetters.tubeClearance}}** ja **{{ui:lightLetters.grip}}:** tulosta ensin lyhyt pala ja kokeile sitä omalla letkullasi; letkuissa on muutaman kymmenesosamillimetrin eroja.

Jokainen pala tarvitsee omat johtonsa. Ne kulkevat ulos päiden rei'istä ja liitetään yhteen kyltin takana. Osta letku ensin: sen kuvauksessa on koko, taivutussäde ja katkaisukohdat.

## Teksti ympyrän kaarella

Haluatko, ettei teksti kulje suorana vaan seuraa kolikon, kannen tai sormuksen reunaa? Sitä varten on asetus {{ui:prop.textCurved}}.

![Teksti seuraa ympyrää. Kaikki kirjaimet ovat samalla yhteisellä viivalla.](shot:curved-text)

Kun kytket asetuksen päälle, teksti kulkee ympyrää pitkin. Kaikki kirjaimet seisovat samalla perusviivalla, yhtä tasaisesti kuin tavallisessa tekstissä. Käytössä on viisi asetusta:

- **{{ui:prop.textRadius}}** (5–5000 mm): Sen ympyrän säde, jolla kirjainten perusviiva kulkee. Kirjaimet pysyvät paikoillaan; vain niiden kaarevuus muuttuu. Liukusäädin ulottuu 500 mm:iin; suuremmat arvot kirjoitetaan kenttään.
- **{{ui:prop.textLetterWidth}}** (25–400 %): Kuinka leveänä kukin kirjain piirretään prosentteina sen omasta leveydestä. Alle 100 kaventaa kirjaimia ja yli leventää; niiden korkeus pysyy samana, ja niiden viemä kaari kasvaa tai kutistuu mukana. Kätevä esimerkiksi korkealle, kapealle tekstille kolikossa. Suorassa tekstissä saman tekee kehyksellä asetus {{ui:prop.textStretch}}.
- **{{ui:prop.textFullCircle}}:** Sulkee ympyrän: kirjaimet jakautuvat tasaisesti koko kierrokselle niin, että viimeisen ja ensimmäisen kirjaimen väli on sama kuin muidenkin välissä. Esimerkiksi päivämäärärenkaaseen (”1 2 3 … 31”), kellotauluun tai asteikkoon. Jos tekstissä on välilyöntejä, myös saumakohtaan tulee välilyönti. Saumakohta on vastapäätä tekstin keskikohtaa; kierrä tekstiä siirtääksesi sitä. Kirjaimet säilyttävät kokonsa, ja vain ympyrälle liian pitkä teksti pienenee. Ilman tätä asetusta teksti vie enintään 84 % ympyrästä. Ei toimi asetuksen {{ui:prop.textVertical}} kanssa.
- **{{ui:prop.textInward}}:** Siirtää tekstin ympyrän yläosasta sen alaosaan. Kirjaimet osoittavat silloin yläpäillään kohti keskustaa.
- **{{ui:prop.textFlipped}}:** Kääntää pelkät kirjaimet ympäri niin, että voit lukea ne toiselta puolelta. Teksti pysyy paikallaan ympyrällä.

Kun teksti on valittuna, ohut sininen ympyrä näyttää ympyrän, jolla peruslinja kulkee, keskellä pieni risti. Se auttaa keskittämään tekstin pyöreälle esineelle ja löytämään sopivan säteen. Se seuraa sädettä ja on vain silmän apu, ei koskaan osa mallia.

**Kehys mukautuu kirjaimiin.** Sen koko ja keskipiste ovat tekstin koko ja keskipiste, joten mitat, kahvat, tasaus ja tulostimen tulostustilaa vasten tehtävä tarkistus koskevat kaikki sitä, mitä tulostetaan. Ympyrän sulkeva teksti ({{ui:prop.textFullCircle}}) pitää ympyrän keskipisteen omana keskipisteenään: kun tasaat sen lieriön tai renkaan kanssa keskelle, se asettuu samankeskisesti sen päälle. Kun vedät kahvasta, säde ja kirjainkoko kasvavat yhdessä, jotta teksti ei vääristy. Aiemmin tallennettujen suunnitelmien kaareva teksti avautuu tällä kehyksellä; sen kirjaimet pysyvät paikoillaan. Mikä tahansa muu kaareva teksti asettuu kiekon tai renkaan ympärille asetuksissa olevalla painikkeella {{ui:inspector.textCentreOnCircle}}: aseta teksti kappaleen päälle ja napsauta painiketta, niin teksti siirtyy siten, että sen ympyrän keskipiste on kyseisen kappaleen keskellä.

> **Vinkki:** Ympyrän yläosassa kirjaimet seisovat perusviivan ulkopuolella; asetuksella {{ui:prop.textInward}} ne ovat sisäpuolella yläpäät kohti keskustaa. Jotta teksti mahtuu kiekolle, säteen ja kirjainkoon summan tulee olla pienempi kuin kiekon säde.

## Teksti omalla käyrällä

Pitäisikö tekstin seurata aaltoa tai osan ääriviivaa ympyrän sijaan? Kytke {{ui:prop.textPath}} päälle tekstin asetuksissa. Aluksi teksti seuraa loivaa aaltoa. Napsauta {{ui:inspector.editTextPath}} tai kaksoisnapsauta tekstiä, niin viiva avautuu luonnosnäkymässä muiden kappaleiden keskellä. Piirrä se haluamallasi tavalla suorista, kaarista tai käyristä ja viimeistele luonnos.

![Teksti, joka seuraa omaa aaltoilevaa viivaansa, ylhäältä nähtynä, ja asetuksissa kytkin Omalla käyrällä päällä.](shot:text-path)

- Viivoja saa olla vain yksi, avoin tai suljettu.
- Teksti on viivan keskellä ja luetaan vasemmalta oikealle. Suljetulla viivalla se kulkee ulkopuolella myötäpäivään, keskikohta ylhäällä.
- **{{ui:prop.textPathUpright}}:** Kirjaimet pysyvät pystyssä eivätkä kallistu viivan mukana.
- **{{ui:prop.textPathOtherSide}}:** Siirtää tekstin viivan toiselle puolelle; se kulkee silloin vastakkaiseen suuntaan.
- Viivalle liian pitkä teksti saa pienemmät kirjaimet. Tiukoissa mutkissa kirjaimet voivat koskettaa toisiaan tai mennä päällekkäin; loivempi mutka tai suurempi {{ui:prop.textSpacing}} auttaa.

Viiva pysyy paikallaan, kun muutat sanoja tai kirjainkokoa. Se näkyy vain, kun teksti on valittuna, eikä se ole koskaan osa mallia.

## Pistekirjoitus

{{ui:shape.braille}} muuntaa tekstin ISO 17049 -standardin mukaisiksi englannin pistekirjoituksen kohopisteiksi. Valitse {{ui:braille.grade}}-kohdasta {{ui:braille.grade1}} (oletus, kirjain kerrallaan) tai {{ui:braille.grade2}} (englannin UEB-lyhenteet, ladataan tarvittaessa). Kirjoita yksi tai useampi rivi kenttään {{ui:braille.text}}: isojen kirjainten merkit, numeromerkit, kirjainmerkit numeroiden jälkeen sekä välimerkit lisätään automaattisesti. Voit myös liittää 6-pisteisiä Unicode-pistekirjoitusmerkkejä (`U+2800`–`U+283F`, jossa `U+2800` on tyhjä solu) suoraan kaikilla valinnoilla, yksinään tai tavallisen tekstin seassa. 8-pisteiset kuviot (`U+2840`–`U+28FF`) ja muut tukemattomat merkit jätetään pois ja mainitaan kentän alla. Teksti, joka on jo pistekirjoitusta ASCII-muodossa (BRF), sellaisena kuin muunnosohjelma tai pistekirjoitusfontti sen kirjoittaa, syötetään valinnalla {{ui:braille.gradeAscii}}: jokaisesta merkistä tulee yksi solu eikä mitään käännetä.

![Braille-levy: teksti pisteinä taustalevyllä, asetuksissa teksti, aste ja taustalevy.](shot:braille)

Oletusmitat noudattavat ISO 17049 -standardia: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} ja 10,0 mm {{ui:braille.lineSpacing}}. Alueen ulkopuolinen arvo näyttää hiljaisen vihjeen estämättä käyttöä, ja {{ui:braille.resetIso}} palauttaa kaikki viisi standardiarvoihin.

Kun {{ui:braille.plate}} on päällä (oletus), pisteet lepäävät tasaisella levyllä (paksuus 2 mm, reuna 3 mm), jonka voi lisätä malliin viimeisenä vaiheena. Kytke {{ui:braille.plate}} pois, jos haluat pelkät työtasolla seisovat pisteet pintaan yhdistettäviksi.

Pistekirjoitusstandardin suojelemiseksi kokokahvat eivät koskaan venytä pisteitä: kun {{ui:braille.plate}} on päällä, leveyden tai syvyyden vetäminen tai kirjoittaminen muuttaa vain levyä kyseisellä akselilla (ei koskaan pisteruudukkoa pienemmäksi, pisteet pysyvät keskellä) ja korkeuskahva muuttaa vain asetusta {{ui:braille.plateThickness}}. Asetuksen {{ui:braille.text}} muokkaaminen säilyttää mukautetun levyn koon niin kauan kuin pisteet mahtuvat ja suurentaa sitä tarvittaessa; asetuksen {{ui:braille.margin}} muuttaminen palauttaa tasaisen reunan kaikille neljälle sivulle. Kun {{ui:braille.plate}} on pois päältä, kokokahvoja ei näytetä. Kun pisteitä on enintään 1200, kappale on tarkka CAD-kiintokappale pallomaisilla kuvuilla, joten STEP-vienti ja reunatyökalut toimivat siihen suoraan.

> **Vinkki:** Tulosta 0,4 mm suuttimella levy tasaisena tulostusalustalla pisteet ylöspäin — näin pisteistä tulee sileimmät ja helppolukuisimmat.
