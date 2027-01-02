---
title: Valmistautuminen 3D-tulostukseen
summary: Oman tulostimen valitseminen, varoitus jos jokin ei mahdu alustalle ja osan asettaminen oikeaan asentoon.
---

## Tulostimen valitseminen

Avaa asetukset (otsikkorivin hammasratas, {{ui:editor.workspaceSettings}}) ja siirry kohtaan {{ui:workspace.workplane}}. Kohdasta {{ui:workspace.printer}} valitset tulostimesi yli 230 yleisen mallin luettelosta – mukana ovat muun muassa Bambu Lab, Prusa, Creality, Anycubic, Elegoo ja monet muut.

![Työtason asetukset, kun tulostin on valittu. Tulostusalustan koko ja suurin tulostuskorkeus tulevat viipalointiohjelman profiilista.](shot:settings-workplane)

Tällöin tapahtuu kolme asiaa:

- Työtaso saa tulostusalustan koon.
- Työtason kulmaan ilmestyvät tulostimen nimi ja tulostustilavuus. Jos teksti on tiellä, kytke se pois päältä asetuksella {{ui:workspace.showPlateLabels}} kohdassa {{ui:workspace.workplane}}; sama koskee suunnitelman nimeä vasemmassa etukulmassa. Bambu Lab H2D-, H2D Pro-, H2C- ja X2D-tulostimilla levyllä näkyvät lisäksi varjostettuina kaistat, joille vain toinen kahdesta suuttimesta yltää.
- layerling **varoittaa**, kun jokin ei mahdu. Jos haluat säilyttää osia levyn vieressä ilman ilmoitusta, poista {{ui:workspace.warnBedOverhang}} käytöstä kohdassa {{ui:workspace.workplane}}; vienti varoittaa silti. Ilmoituksen {{ui:status.bedOverhangOff}} tekee saman.

Useimmat tulostinprofiilit tulevat OrcaSlicerista. Jos työskentelet mieluummin ilman tulostinta, valitse vaihtoehto {{ui:workspace.printerNone}}. Voit myös asettaa työtason koon käsin.

Deltatulostimet, kuten FLSunin tai SeeMeCNC:n mallit sekä Anycubic Predator, tulostavat pyöreälle alustalle. Niitä käytettäessä myös työtaso on pyöreä ja yhtä leveä kuin alusta, ja kappale on liian suuri heti kun se ulottuu reunan yli. Pyöreä kappale mitataan sen oman ääriviivan eikä sen ympärillä olevan laatikon mukaan, joten lähes alustan levyinen sylinteri mahtuu edelleen.

## Kun jokin ei mahdu

Tulostusalustan reunan yli työntyvä kappale merkitään. Ilmoitus kertoo, miltä sivuilta se ylittää reunan ja kuinka paljon. Sama koskee tilannetta, jossa osa on **liian korkea**: korkeus lasketaan alimmasta kappaleesta alkaen, aivan kuten viipalointiohjelma asettaa mallin alustalle.

![Laatikko on leveämpi kuin Bambu Lab A1 mini -tulostimen tulostusalusta. Alareunan ilmoitus kertoo, kuinka paljon se menee yli.](shot:printer-overhang)

Varoitus ei estä sinua jatkamasta työskentelyä. Se on vihje, ettet huomaisi vasta viipalointiohjelmassa osan olevan liian suuri. Liian suuren osan voi usein jakaa: halkaise se kahtia työkalulla {{ui:editor.tool.split}} ja tulosta molemmat puoliskot erikseen.

Ilmoituksen painike {{ui:status.bedOverhangMove}} siirtää reunan yli ulottuvat kappaleet takaisin levylle muiden ympärille; [[Ctrl+Z]] kumoaa.

Jos pysäköit osia alustan viereen tarkoituksella, napsauta ilmoituksen pientä rastia. Varoitus poistuu tällöin juuri näiltä kappaleilta. Heti kun jokin niistä mahtuu jälleen ja siirrät sen myöhemmin ulos, tai jokin toinen kappale työntyy reunan yli, ilmoitus palaa. Piilotettuja kappaleita ei koskaan lasketa mukaan, joten pysäköityjen osien piilottaminen toimii myös.

## Osan asettaminen oikein päin

Se, miten osa makaa alustalla, ratkaisee sen kestävyyden ja ulkonäön. Kaksi työkalua kohdassa {{ui:editor.group.arrange}} auttaa:

- {{ui:editor.tool.layFlat}}: napsauta pintaa, niin osa asettuu kyseinen puoli alaspäin. Paras tulostussuunta yhdellä napsautuksella.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): laskee osan työtasolle, kun se leijuu ilmassa.

Muutama nyrkkisääntö tulostussuunnalle:

- Suuret tasaiset pinnat alaspäin. Ne tarttuvat parhaiten.
- Aseta pitkät, kuormitetut osat niin, etteivät kerrokset kulje kohtisuoraan kuormitukseen nähden. Kerrokset ovat heikoin suunta.
- Vältä 45° jyrkempiä ylityksiä tai lisää niille tuet viipalointiohjelmassa.

## Ylitysten etsiminen

Silmän vieressä olevassa valikossa ({{ui:editor.visibilityOptions}}) valinta **Näytä ylitykset** kytkee ylitykset päälle. Jokainen pinta, joka osoittaa alaspäin jyrkemmin kuin 45°, raidoitetaan tällöin punavalkoiseksi – juuri näissä kohdissa tulostin tarvitsisi tukia. Alustalla lepäävät kohdat jäävät raidoittamatta. Näin näet jo suunnitellessasi, tulostuuko pallo, kaari tai vaakasuora reikä ilman tukia; [pisaranmuotoinen reikä](chapter:threads-and-mechanics) on tehty juuri sitä varten. Käännä osaa tai aseta se toiselle pinnalleen työkalulla {{ui:editor.tool.layFlat}}, niin raidoitus seuraa heti mukana.

Se, kuinka jyrkän ylityksen tulostimesi selvittää, asetetaan asetuksissa kohdassa {{ui:workspace.appearance}}: 30°:sta (varovainen) 70°:een (tulostimille, joissa on hyvä kappaleen jäähdytys). Toisen kappaleen sisällä tai päällä oleva pinta saattaa yhä näkyä raidoitettuna, mutta sitä ei lasketa mukaan näkymän alla oleviin lukuihin eikä tulostustarkistukseen: se tulostuu kyseisen kappaleen sisäosana.

## Tukirivat kallistetulle osalle

Reunalleen kallistettuna, esimerkiksi 45°:n kulmassa, tulostettava osa ei usein tarvitse lainkaan tukia: sen pinnat ovat tarpeeksi jyrkkiä. Se seisoo kuitenkin kapealla reunalla ja voi kaatua. Työkalu {{ui:supportRib.title}} pitää sen pystyssä: sen alapinnan alle jää kapean välin päähän ohut ripa soikealla jalalla, ja pienet sillat pitävät osan kiinni rivassa. Käännä osa ensin reunalleen ja anna sen seistä alustalla.

![Pystyssä 45°:n kulmassa tulostettava levy, jota tukiripa pitää pystyssä sen alapinnan alla.](shot:support-rib)

1. Valitse osa ja napsauta valintanauhan ryhmässä {{ui:editor.section.splitShape}} painiketta {{ui:supportRib.title}}, napsauta osaa hiiren oikealla painikkeella tai etsi toiminto näppäinyhdistelmällä [[Ctrl]]+[[K]].
2. Napsauta alapintaa, jonka alle rivan tulee asettua. Pinnan on osoitettava alaspäin, oltava 15°–75°:n kulmassa ja ulotuttava alas alustaan asti; ripa asettuu suoraan alaspäin napsauttamastasi kohdasta. Jos osan alareuna on pyöristetty tai viistetty, pinta saa päättyä enintään 3 mm alustan yläpuolelle: napsauta pyöristyksen yläpuolella olevaa tasaista pintaa.
3. Aseta arvot {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} ja {{ui:supportRib.firstLayer}} viipalointiohjelmasi mukaisiksi. Ripa on kahden suuttimen linjan paksuinen ja väli osaan puolen linjan levyinen; kukin silta on yhden linjan levyinen ja tasan yhden kerroksen korkuinen ja osuu tulosteen omaan kerrokseen, joten viipalointiohjelma tulostaa sen yhtenä ohuena linjana, joka napsahtaa siististi irti. Asetus {{ui:supportRib.height}} määrittää, kuinka korkealle pintaa pitkin ripa ulottuu (aluksi puoleenväliin), ja {{ui:supportRib.bridgeSpacing}} määrittää siltojen välisen etäisyyden kokonaisina kerroksina.
4. Kohdassa {{ui:supportRib.more}} voit asettaa käsin paksuuden, välin, siltojen leveyden ja jalan paksuuden (muuten ne seuraavat suutinta ja kerroksia) sekä jalan leveyden ja pyöristykset rivan ja jalan liitoskohdassa sekä rivan yläreunassa. Kun {{ui:supportRib.bridgeGap}} on yli 0, sillat eivät enää ulotu osan sisään, vaan pysähtyvät tämän matkan päähän ennen osaa kerroksessa mitattuna: viipalointiohjelma tulostaa tällöin kunkin sillan omana polkunaan, joka pitää osan paikallaan linjansa puristumisen varassa ja irtoaa jälkiä jättämättä (puoli linjaa eli 0,2 mm 0,4 mm:n suuttimella on hyvä lähtöarvo). Kasvata samalla asetusta {{ui:supportRib.gap}}, jotta sillat kulkevat edelleen osan matkaa välin yli.
5. Painike {{ui:supportRib.apply}} lisää rivan. Kun valinta {{ui:supportRib.bundle}} on päällä (oletuksena päällä), ripa ja osa niputetaan yhteen: ne liikkuvat yhdessä ja menevät viipalointiohjelmaan kahtena rinnakkaisena kappaleena, jotka sillat yhdistävät tulosteessa.

Ripa on verkkokappale: jos haluat muuttaa sitä, poista se ja tee se uudelleen. Jokainen käyttökerta luo yhden rivan; jos haluat vaihtaa pinnan ennen luomista, napsauta painiketta {{ui:supportRib.repick}}, ja jos tarvitset lisää ripoja, avaa työkalu uudelleen tai toista ripa työkalulla {{ui:editor.tool.array}}. Ripa ei saa osua osaan missään kohdassa, ja osan on seisottava alustalla – muuten ikkuna kertoo syyn. Asetuksesi tallentuvat tähän selaimeen seuraavaa ripaa varten.

Työkalut {{ui:clearance.title}} ja {{ui:printCheck.title}} tunnistavat rivan: se, että sen sillat ulottuvat osan sisään ja että ripa siltoineen on ohut sekä kulkee yhden kerroksen korkuisena välin poikki, on tarkoituksellista eikä aiheuta huomautusta. Versiolla layerling 1.148.0 tehdyssä rivassa ei vielä ole tätä merkintää; tee se uudelleen, niin tarkistukset jättävät sen huomiotta.

## Seinämän paksuus, välys ja viisteet

- Seinämien tulisi olla vähintään kahden pursotuslinjan levyisiä, eli 0,8 mm 0,4 mm:n suuttimella. Tukevat osat vaativat 1,2–2 mm.
- Kun kaksi osaa sopii toisiinsa, tarvitaan välys: yleensä 0,2–0,4 mm tulostimen mukaan. Tee pieni koepari ennen kuin tulostat suuren osan.
- Monet viistävät kevyesti alustaa vasten olevan alareunan. Se estää ensimmäistä kerrosta leviämästä (”elefantinjalka”).

## Tulostimesi välys: sovitustesti

Jokainen tulostin tulostaa reiät hieman pienempinä ja tapit hieman paksumpina kuin ne on piirretty, kukin oman määränsä verran, joten kahden tulostetun osan tarvitsema välys on aluksi arvaus. Mittaa se sen sijaan kerran. Asetuksissa kohdassa {{ui:workspace.workplane}} painike {{ui:workspace.fitTestMake}} asettaa tulostusalustalle sovitustestin: 60 × 20 × 4 mm:n levyn, jossa on seitsemän reikää yhtä 5 mm:n tappia varten – jokainen piirretty 5 mm plus kahdesti 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 tai 0,40 mm, ja vastaava arvo kohokirjoitettuna vieressä – sekä itse 5 mm:n tapin, joka seisoo levyn vieressä pieni viiste yläpäässään. Testi koostuu tavallisista muodoista, joten se tulostuu muun alustan mukana ilman tukia.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Tulostimessa, jonka tulostusalusta liikkuu edestakaisin, korkea ja ohut tappi voi huojua irti tai jäädä alaosastaan aaltoilevaksi, olipa reunus (brim) käytössä tai ei. Valitse {{ui:workspace.fitTestBase}} ennen kuin luot sovitustestin: tappi seisoo tällöin pienen 10 mm:n levyn päällä, joka pitää sen kiinni alustassa. Se ei kosketa levyn syvennystä, vaan lepää sen pohjassa olevan pienen nystyrän päällä; tulostuksen jälkeen taita tappia edestakaisin, niin se napsahtaa irti.

Tulosta testi sellaisenaan ja työnnä sitten tappi viistetty pää edellä reikiin tiukimmasta alkaen. **Tiukin reikä, jossa tappi vielä kiertyy**, kertoo tulostimesi välyksen. Kirjoita sen luku kohtaan {{ui:workspace.printerPlay}} tai napsauta sitä kentän alla olevista arvoista. Välys on per puoli ja millimetreinä, ja selain säilyttää sen kaikkia suunnitelmia varten; tyhjä kenttä tarkoittaa, ettei välystä ole mitattu.
Jos sinulla on useita tulostimia, valitse ensin kohdasta {{ui:workspace.printer}} se tulostin, jolla tulostat: jokainen tulostin säilyttää oman välyksensä, ja uusissa kohteissa lähtöarvona käytetään sen tulostimen välystä, johon suunnitelma on asetettu. Tulostin, jolla ei ole omaa välystä, käyttää ilman tulostinta asetettua välystä.

Siitä eteenpäin uudet kohteet käyttävät sisäänrakennetun arvon sijaan tätä välystä lähtöarvonaan: {{ui:lid.gap}} ja {{ui:lid.hingePinPlay}} työkalussa {{ui:editor.tool.lid}}, uusien muotojen {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} ja {{ui:shape.energyChain}} sekä U-kanavan kannen {{ui:prop.uChannelLid}} välys, uuden mutterin tai kierteitetyn reiän asetus {{ui:prop.clearance}} – kaksinkertainen välys, koska tila lasketaan koko halkaisijan yli – sekä {{ui:clearance.threshold}} työkalussa {{ui:editor.tool.clearance}}. Sama koskee työkalun {{ui:editor.tool.split}} kaikkien liittimien arvoa {{ui:split.connectorClearance}}. Työkalun {{ui:editor.tool.jigsaw}} arvo {{ui:jigsaw.play}} alkaa siitä sekin. Samoin {{ui:adapter.joinGap}} ({{ui:editor.tool.adapter}}) ja {{ui:lightLetters.clearance}} ({{ui:shape.lightLetters}}). Myös työkalun {{ui:editor.tool.hollow}} arvo {{ui:cutOut.clearance}} alkaa siitä, kun seinämät kasvavat suuntaan {{ui:shell.direction.outward}}. Niin kauan kuin kentässä on yhä tämä arvo, sen vieressä oleva huomautus {{ui:printerPlay.fromFitTest}} kertoo, mistä luku tulee. Paikallaan tulostettava sarana ja työkalun {{ui:editor.tool.flexi}} nivelet säilyttävät arvonsa 0,4 mm: yhtenä kappaleena tulostettaessa niiden välien on pysyttävä auki myös kerrosten välissä, mitä erillään tulostettu tappi ei mittaa. Myös magneetin (lukuun ottamatta työkalun {{ui:editor.tool.split}} magneetteja) tai Gridfinity-avaimen puristussovituksen tila sekä ostetun liittimen tai piirilevyn tila säilyttävät omat arvonsa. Suunnitelmassa jo olevat kappaleet eivät koskaan muutu, eikä myöskään avaamaasi suunnitelmaa muuteta.

## Koon tarkistaminen paperilla

Osa, jonka on sovittava johonkin – tuulettimeen, piirilevyyn tai ruuvinreikien kuvioon – on nopea tarkistaa paperilla ennen 3D-tulostusta. Paperiarkki tulostuu sekunneissa; koetuloste vie aikaa ja filamenttia, ja jos jokin mitta on pielessä, se on tulostettava uudelleen.

1. Valitse osa, napsauta painiketta {{ui:editor.export}} ja valitse muoto **2D** ja sitten PDF.
2. Valitse kohdassa {{ui:export.drawing.paper}} tulostimesi paperikoko: A4, A3, US Letter tai US Tabloid. Suurempi piirustus jaetaan useammalle arkille.
3. Tulosta 100 %:n koossa tai valinnalla ”todellinen koko”, älä koskaan valinnalla ”sovita sivulle”.
4. Mittaa arkista yksi kokonaismitta viivaimella. Kun se vastaa vieressä olevaa lukua, tuloste on oikeassa koossa: aseta oikea osa sen päälle.

Paperi ei kuitenkaan näytä sitä, miten tulostimesi poikkeaa mitoista: muovi kutistuu hieman ja reiät jäävät tiukemmiksi. Edellä mainittu sovitustesti kertoo tämän. Lisää piirustuksesta luvussa [Tiedostot, tallentaminen ja jakaminen](chapter:files-and-saving).

## Tulostuksen tarkistaminen

Ryhmän {{ui:editor.group.print}} työkalu {{ui:editor.tool.printCheck}}, joka sijaitsee toiminnon {{ui:editor.tool.clearance}} vieressä, tutkii valitut kohteet – tai kaikki näkyvät kohteet, kun mitään ei ole valittuna – ja kertoo yhdessä ikkunassa, mikä voisi mennä pieleen tulostuksessa. Sen jokainen viidestä rivistä on vihreä, kun mitään ei löytynyt, ja oranssi kertoen mitä ja missä, kun jotakin löytyi:

- **{{ui:printCheck.thin.title}}**: kohdat, jotka ovat ohuempia kuin kaksi suuttimen linjaa – 0,8 mm 0,4 mm:n suuttimella. Viipalointiohjelma jättää tällaisen seinämän pois tai tulostaa sen yhtenä heikkona viivana. Valitse suuttimesi ikkunan yläreunan kohdasta {{ui:printCheck.nozzle}} (0,2–0,8 yhdellä napsautuksella, mikä tahansa muu arvo kenttään kirjoittamalla). Ohuet kohdat maalataan kappaleisiin punaisella kevyellä ruudukolla, ja rivi kertoo ohuimman kohdan sekä sen, kuinka paljon pinta-alaa on liian ohutta. Alle 1 mm²:n kohdat ja terävät särmät, kuten kiilan reuna, jätetään huomiotta.
- **{{ui:printCheck.floating.title}}**: kappale tai sen erillinen osa, joka ei kosketa alustaa eikä toista osaa (0,05 mm:n tarkkuudella). Se tulostuisi ilmaan. Alustalla seisovan osan päällä lepäävä osa on kunnossa. Myös kokonaan työtason alapuolella oleva osa luetellaan tässä: siitä ei tulostu mitään.
- **{{ui:printCheck.contact.title}}**: alustalla oleva osa, jonka ensimmäinen kerros on hyvin pieni sen korkeuteen nähden, kuten pallo tai kärjellään seisova kartio. Se voi irrota tulostuksen aikana. Tarkistus varoittaa, jos 0,1 mm alustan yläpuolelta mitattu kosketuspinta-ala on alle 0,5 mm² korkeuden millimetriä kohti: pallo jää aina sen alle, kun taas 10 mm:n kuutiolla suhde on 10.
- **{{ui:printCheck.overhang.title}}**: samat luvut kuin toiminnossa **Näytä ylitykset**, siellä asetetulla kulmalla.
- **{{ui:printCheck.openMesh.title}}**: tuotu kolmioverkko, jossa on avoimia särmiä tai särmiä, jotka kolme tai useampi pinta jakaa. Viipalointiohjelman on arvattava, missä tällaisen verkon sisäpuoli on.
  Kun aukot ovat pieniä tai pieniä tasaisia rakoja, {{ui:printCheck.openMesh.closeHoles}} sulkee ne yhdellä kumousaskeleella ja tarkistaa, että verkko on suljettu; suuret aukot pysyvät avoimina.

![Tarjotin, jonka oikea seinämä on vain 0,6 mm paksu: Tulostustarkistus maalaa sen punaiseksi ja nimeää sen ikkunassa.](shot:print-check)

Rivillä oleva painike {{ui:printCheck.show}} vie kameran kyseiseen kohtaan; se valitsee ilmassa leijuvat osat, liian pienellä alalla seisovat osat ja avoimet verkot, ja ylitysten kohdalla se kytkee toiminnon **Näytä ylitykset** päälle. Kun havainto on näkyvissä, sen painikkeessa lukee {{ui:printCheck.hide}}, ja napsautus piilottaa havainnon taas, joten voit katsoa yhtä havaintoa kerrallaan. Ohuet seinämät ovat näkyvissä alusta alkaen. Kun ikkuna sulkeutuu, **Näytä ylitykset** on päällä tai pois päältä kuten ennenkin (jos vaihdat sen välillä käsin, se jää niin). Päällekkäiset kappaleet tarkistetaan yhdistettyinä, kuten viipalointiohjelma ne yhdistää. Jos muutat suunnitelmaa ikkunan ollessa auki, ikkunassa näkyy {{ui:printCheck.stale}}; napsauta sitä tai painiketta {{ui:printCheck.checkAgain}}. [[Esc]] sulkee ikkunan. Mikään suunnitelmassa ei muutu. Tekoäly tekee saman tarkistuksen komennolla `layerling_check_print`. Ikkuna vain tarkistaa eikä tulosta tai tallenna mitään: tulostaaksesi vie suunnitelma viipalointiohjelmallesi toiminnolla {{ui:editor.export}} ryhmässä {{ui:editor.group.file}}. Ikkunan painike {{ui:printCheck.openExport}} sulkee tarkistuksen ja avaa viennin.

### Tulostusanalyysi ja kerrosnäkymä

Työkalu {{ui:editor.tool.layerCheck}}, heti toiminnon {{ui:editor.tool.printCheck}} vieressä, menee askeleen pidemmälle: se leikkaa valitut kohteet (tai kaikki näkyvät) tulostimesi tekemiin kerroksiin ja vertaa jokaista kerrosta alla olevaan yhdellä kertaa. Sinun ei tarvitse selata kerroksia yksitellen löytääksesi ongelman: ikkuna luettelee **havainnot**, ongelmat (punaisella) ensin ja vihjeet (keltaisella) niiden jälkeen, alhaalta ylöspäin. Jokainen rivi kertoo missä ja kuinka vakava, esimerkiksi ”Kerrokset 83–97 (16,6–19,4 mm): Ylitys 62°, 1,4 cm²”, sekä mikä auttaa. Peräkkäiset kerrokset, joissa on sama ongelma samassa kohdassa, muodostavat yhden havainnon.

![Pallon tulostusanalyysi.](shot:layer-view)

Ennen kerrosten tutkimista työkalu tarkistaa kokonaisuuden: osan, joka ulottuu tulostusalustan sisään ({{ui:finding.kind.inBed}}; työtason alapuolella olevia kerroksia ei lasketa), osan, joka leijuu sen yläpuolella, verkon, joka ei ole suljettu, sekä osan, joka on suurempi kuin asetuksissa valittu tulostin. Sen jälkeen kerros kerrokselta: {{ui:finding.kind.unsupported}} (kohta, joka alkaa tyhjän päältä, kuten T-kirjaimen sakarat), {{ui:finding.kind.overhang}} (vihje 45°:sta ja ongelma 60°:sta alkaen pystysuorasta mitattuna), {{ui:finding.kind.bridge}} (vihje 10 mm:n jännevälistä alkaen), {{ui:finding.kind.thinWall}} (alle kaksi suuttimen linjaa), {{ui:finding.kind.smallIsland}} (erillinen alle 2 mm²:n kohta, joka jatkuu vähintään 2 mm) ja {{ui:finding.kind.adhesion}}. Valitse ylhäältä {{ui:layerCheck.layerHeight}} ja {{ui:layerCheck.nozzle}}; raja-arvot löytyvät kohdasta {{ui:layerCheck.advanced}}. Alle 0,05 mm²:n kohtia, kuten kärkeä tai viimeistä kerrosta, ei arvioida. Tarkistus kulkee taustalla edistymispalkin kera; painike {{ui:layerCheck.stop}} pysäyttää sen heti.

Napsauta havaintoa: **kerrosnäkymä** avautuu ensimmäisestä kerroksesta, jota havainto koskee, kamera siirtyy kohtaan, kohta maalataan kerroksella punaiseksi tai keltaiseksi ja alemmat kerrokset jäävät näkyviin. Liukusäädin seisoo pystysuorassa korkeuden mukaisen poikkileikkausprofiilin vieressä; sen reunassa olevat merkit näyttävät havaintojen kohdat, ja merkin napsautus hyppää sinne. Liukusäätimellä [[↑]], [[↓]], [[←]] ja [[→]] siirtävät yhden kerroksen, [[Page Up]] ja [[Page Down]] kymmenen, [[Home]] ja [[End]] vievät ääripäihin, [[Välilyönti]] toistaa, [[N]] siirtyy seuraavaan havaintoon ja [[Shift+N]] edelliseen. Asetus {{ui:layerCheck.view.mode}} tarjoaa vaihtoehdot {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} ja {{ui:layerCheck.view.mode.range}}; tulevat kerrokset voidaan näyttää himmeänä varjona. Kun layerling tarjoaa havaintoon työkalun, painike avaa sen: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} tai {{ui:finding.action.supportRib}}. Muutoksen jälkeen luettelo merkitään vanhentuneeksi, kunnes napsautat painiketta {{ui:layerCheck.checkAgain}}. Ikkunan sulkeminen palauttaa kameran sinne, missä se oli. Tämä ei ole viipalointiohjelman esikatselu: tuet, täyttö ja tulostusaika tulevat viipalointiohjelmastasi.

## Kun olet valmis

Valitse {{ui:editor.export}} ja sitten **STL** tai **3MF**. STL on yksinkertaisin tiedostomuoto. 3MF säilyttää yksittäisten kappaleiden nimet ja värit ja on siksi kätevä, kun tulostat usealla värillä. Vienti-ikkuna arvioi myös, kuinka monta grammaa ja metriä filamenttia osa veisi seinämillä ja täytöllä (ja näyttää alla umpinaisen painon). Lisää luvussa [Tiedostot ja tallentaminen](chapter:files-and-saving).
