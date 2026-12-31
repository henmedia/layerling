---
title: Aloitus
summary: Tyhjältä sivulta ensimmäiseen 3D-tulostettavaan osaan viidessä minuutissa, ilman tiliä ja asennusta.
---

layerling on suoraan selaimessa toimiva suunnitteluohjelma 3D-tulostukseen. Rakennat osan yksinkertaisista muodoista, leikkaat siihen reikiä, pyöristät särmät ja lähetät sen viipalointiohjelmaasi. Mitään ei tarvitse asentaa eikä mihinkään tarvitse rekisteröityä. Kaikki tekemäsi pysyy omalla tietokoneellasi.

![layerling-ohjelman aloitussivu: ylhäällä ”Luo uusi 3D-suunnitelma”, sen alla omat suunnitelmasi ja pikaopas.](shot:start-page)

## Suunnitelman luominen

Avaa [layerling.com](https://layerling.com/). Napsauta aloitussivulla painiketta {{ui:dashboard.createDesign}}. Editori avautuu tyhjän työtason kanssa – se on ruudukko, jolla kaikki muotoutuu.

Jos sinulla on jo tiedosto, jolla haluat jatkaa, valitse toiminto {{ui:dashboard.importGeometry}}. Se toimii sekä layerling-suunnitelmien (`.lyl`) että STL-, OBJ-, 3MF-, STEP-, SVG-, DXF-, PNG- ja JPG-tiedostojen kanssa. Voit myös vetää tiedoston tiedostonhallinnasta aloitussivulle.

Kaikki suunnitelmasi näkyvät myöhemmin aloitussivulla esikatselukuvan kera. Ne pysyvät selaimesi tallennustilassa ja tallentuvat automaattisesti jokaisen muutoksen jälkeen, joten tallennuspainiketta ei ole. **layerling ei vastaa selaimessa säilytettävistä suunnitelmista.** Selain voi kaatua tai selaimen päivitys voi aiheuttaa ongelmia, joten varmuuskopioi suunnitelmasi ajoittain aloitussivun toiminnolla {{ui:dashboard.backupAll}} tai tallenna ne tiedostoina. Varmuuskopion palautat toiminnolla {{ui:dashboard.restoreBackup}}. Suunnitelmien pakkaaminen tiedostoon ja jakaminen eteenpäin käsitellään luvussa [Tiedostot ja tallentaminen](chapter:files-and-saving). Jos kaipaat muistutusta, ota asetuksissa (otsikkorivin hammasratas) käyttöön valinta {{ui:workspace.confirmTabClose}}: selain kysyy tällöin vahvistuksen, ennen kuin avoinna olevan suunnitelman sisältävä välilehti suljetaan tai ladataan uudelleen. Asetus koskee jokaista tämän selaimen suunnitelmaa.

## Editori yhdellä silmäyksellä

![Editori ja sen nimetyt alueet: ylhäällä valintanauha, vasemmalla näkymäkuutio ja sen alla näkymäpalkki, niiden vieressä tilailmoitus ja kohdeluettelo sekä oikealla valitun muodon ominaisuudet.](shot:editor-areas)

- **Ylhäällä** on **valintanauha**. Se on ryhmitelty tehtävittäin: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} ja {{ui:editor.group.file}}; ryhmä {{ui:editor.group.help}} on sen yläpuolella otsikkorivillä, ja välilehtien vieressä oleva talokuvake vie takaisin aloitussivulle, ja sen vieressä oleva pluspainike ({{ui:dashboard.createDesign}}) aloittaa uuden suunnitelman suoraan. Kun ikkuna on liian kapea kaikille ryhmille, vähiten käytetyt kutistuvat yhdeksi painikkeeksi nimensä alle, ja sen alla roikkuu pieni ryhmän värinen nuoli: vie osoitin sen päälle tai napauta sitä, niin ryhmän työkalut avautuvat alle. Kutistettu ryhmä {{ui:editor.group.history}} on poikkeus: sen painike on itse toiminto {{ui:editor.tool.undo}}, ja vasta sen alla oleva nuoli avaa toiminnon {{ui:editor.tool.redo}} ja muut työkalut. Ryhmän {{ui:editor.group.shapes}} painikkeessa on sama nuoli: pidä hiirtä sen päällä, niin muotokirjasto avautuu, ja se sulkeutuu pian hiiren siirryttyä pois, ellet napsauta painiketta, työskentele kirjastossa tai kiinnitä sitä nastalla. Oikeassa yläkulmassa suurennuslasin vasemmalla puolella oleva nasta pitää sen sijaan kaikki ryhmät avoinna. Vie osoitin kuvakkeen päälle nähdäksesi sen nimen – myös harmaana olevan; {{ui:interactiveHelp.title}} (kysymysmerkki kohdassa {{ui:editor.group.help}} tai Shift+F1) selittää minkä tahansa niistä yhdellä napsautuksella ja vie tämän oppaan vastaavaan kohtaan. Missä tahansa näet pienen kysymysmerkin – esimerkiksi muodon ominaisuuksissa, muotokirjastossa tai työkaluikkunoissa – se vie suoraan tämän oppaan oikeaan lukuun. Harmaana oleva kuvake kertoo myös, mitä se odottaa, esimerkiksi {{ui:editor.needs.oneBody}} tai {{ui:editor.needs.locked}}. Etkö löydä työkalua? Paina [[Ctrl]]+[[K]] ja kirjoita sen nimi; tyhjä suunnitelma muistuttaa tästä näkymän alareunassa.
- **Keskellä** on työtaso. Tähän asetat muodot, muokkaat niitä vetämällä ja näet tuloksen.
- **Oikealla** on valitun muodon **ominaisuuspaneeli**: väri, mitat, sijainti ja kaikki muu, mikä muotoon kuuluu. Numeroiden kirjoittaminen on tarkempaa kuin vetäminen.
- **Vasemmalla** on **näkymäpalkki** ja sen yläpuolella **näkymäkuutio**. Niiden avulla liikut näkymässä; lue lisää luvusta [Näkymä ja työtaso](chapter:view-and-workplane).
- **Näkymäpalkin vierestä** avautuu **kohdeluettelo** ([[Ctrl]]+[[Shift]]+[[O]]), jossa näkyvät suunnitelman kaikki muodot. Lisätietoja on luvussa [Valinta ja järjestäminen](chapter:select-and-arrange).
- **Näkymän vasempaan yläkulmaan** ilmestyy **tilailmoitus**, kun layerling-ohjelmalla on sinulle kerrottavaa, kuten mitä työkalu odottaa sinulta seuraavaksi. Kun ilmoitettavaa ei ole, sitä ei näy. Esimerkiksi yhdistämisen jälkeen se kertoo lyhyesti, mitä tehtiin, ja tarjoaa painikkeen {{ui:shortcuts.undo}}; asetusten valinta {{ui:workspace.showStepNotices}} poistaa nämä ilmoitukset käytöstä.
- **Työkaluikkunat** avautuvat työtason päälle, kun käynnistät jonkin työkalun, kuten Pyöristys-, Kuvio- tai Ontoksi-työkalun. Siirrä ikkuna sivuun vetämällä sen otsikkopalkista, jos se peittää jotakin.
- **Aivan ylhäällä** vaihdat tilojen {{ui:editor.modeGeometry}} ja {{ui:editor.modeSketch}} välillä, nimeät suunnitelman uudelleen sekä valitset kielen ja väriteeman.

## Työalueen ympärillä olevat painikkeet

Vie osoitin painikkeen päälle nähdäksesi sen nimen. Jos et ole varma, mitä jokin painike tekee, napsauta kohdassa {{ui:editor.group.help}} painiketta {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) ja sitten kyseistä painiketta. Tässä ovat useimmin kysytyt painikkeet.

### Liitä

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) lisää suunnitelmaan sen, minkä kopioit toiminnolla {{ui:editor.tool.copy}}. {{ui:common.duplicate}} kopioi ja liittää yhdessä vaiheessa. Liittäminen asettaa jokaisen osan hieman sivuun sen aiemmasta paikasta. Toisesta ohjelmasta tuodut osat voivat päätyä kauas tulostusalustasta, ja niitä varten asetuksissa kohdassa {{ui:workspace.controls}} on valinta {{ui:workspace.pasteCentered}}: tällöin liittäminen tuo osat yhdessä työtason keskelle ja pudottaa ne sille. Jos haluat liittää tiettyyn kohtaan, napsauta sitä hiiren oikealla painikkeella ja valitse {{ui:contextMenu.pasteHere}}, tai osoita kohtaa ja paina [[Ctrl]]+[[Shift]]+[[V]]. Osat asettuvat silloin yhdessä keskipisteellään kyseiseen kohtaan ja seisovat työtasolla. Kun {{ui:inspector.snapGrid}} on käytössä, molemmat noudattavat sen askelia: ruudukolla olevan osan kopio on myös ruudukolla.

### Poista

{{ui:common.delete}} ([[Delete]]) poistaa valitut muodot. {{ui:editor.tool.undo}} tuo ne takaisin.

### Pura ryhmä

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) purkaa valitun ryhmän takaisin niihin muotoihin, joista se on tehty. Se purkaa myös useasta erillisestä ääriviivasta piirretystä luonnoksesta tehdyn kappaleen yhdeksi kappaleeksi kutakin ääriviivaa kohti, jokaiselle oman luonnoksensa.

### Työtilan asetukset

{{ui:editor.workspaceSettings}} avaa työalueen asetukset: yksikön, tulostusalustan koon, tulostimen, ruudukon, värit, valaistuksen ja muuta. Lue lisää luvusta [Näkymä ja työtaso](chapter:view-and-workplane).

### Teema

Aivan ylhäällä oleva {{ui:common.theme}} määrittää, miltä layerling näyttää: järjestelmän mukainen, vaalea, hopea, tumma vai grafiitti.

### Nimeä suunnitelma uudelleen

= {{ui:dashboard.nameAndDescription}} avaa yhden ikkunan sekä mallin nimelle että kuvaukselle.

{{ui:editor.renameProject}}: kynäkuvake nimen vieressä aivan ylhäällä. Kirjoita uusi nimi ja paina [[Enter]]. Sen vieressä oleva painike {{ui:dashboard.nameAndDescription}} avaa yhden ikkunan, jossa ovat molemmat, nimi ja kuvaus.

### Suunnitelman nimi

Suunnitelman nimi ({{ui:confirm.projectName}}) on aivan ylhäällä. Napsauta sitä, kirjoita nimi, ja [[Enter]] säilyttää sen.

### Näkyvyysasetukset

{{ui:editor.visibilityOptions}}, eli silmäkuvakkeen vieressä oleva nuoli, sisältää kaiken näytettävän ja piilotettavan: kohdeluettelon, kaikki piilottamasi kohteet, kaiken muun paitsi valinnan ({{ui:contextMenu.hideOthers}}), muistiinpanot ja tulosteen ylitykset. Lue lisää luvusta [Valinta ja järjestäminen](chapter:select-and-arrange).

### Piilota valitut

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) piilottaa valitut muodot. Ne säilyvät suunnitelmassa ja kohdeluettelossa; valikko {{ui:editor.visibilityOptions}} tuo ne takaisin näkyviin.

### Hae komentoja

{{ui:palette.open}}: kirjoita etsimäsi – työkalu, muoto tai asetus – ja napsauta tulosta.

### Piilota näkymäpalkki

{{ui:camera.hide}} taittaa vasemmalla olevan näkymäpalkin pois ja antaa työalueelle lisää tilaa; {{ui:camera.show}} tuo sen takaisin.

### Kohdistusruudukko

Ominaisuuksien alareunassa oleva {{ui:inspector.snapGrid}} määrittää askeleen, johon siirtäminen ja koon muuttaminen kohdistuvat. Sen vieressä oleva pieni **mm | in** -kytkin vaihtaa yksikön. Lue lisää luvusta [Näkymä ja työtaso](chapter:view-and-workplane).

### Yksikkö ja mittakaava

Kohdan {{ui:inspector.snapGrid}} vieressä oleva **mm | in** -kytkin vaihtaa tämän suunnitelman yksikön, tulostusalustan ruudukon ja kohdistusaskeleen. Kun suunnitelmassa on rakennuspalikoita tai käytössä on **stud**-yksikkö, niiden viereen ilmestyy kolmas painike {{icon:BrickUnitIcon}}. Käytössä olevan yksikön painike näyttää asetuksissa valitun mittakaavan (cm, m tai ft yksiköiden mm tai in sijaan) ja sen vihjeteksti kertoo koko mittakaavan, esimerkiksi 1:10 (senttimetrit).

### Alatunniste

Ikkunan alareunassa: {{ui:dashboard.sponsor}} vie sivulle, jolla voit tukea projektia; {{ui:dashboard.userGuide}} avaa tämän oppaan; {{ui:dashboard.faq}} avaa sen usein kysyttyjen kysymysten sivun; {{ui:dashboard.forum}} vie kysymysten, ideoiden ja virheilmoitusten keskustelupaikkaan (GitHub-keskusteluihin, saksaksi drucktipps3d-foorumille); **Facebook** vie sikäläiseen käyttäjäryhmään; {{ui:editor.bugReport}} luo ZIP-paketin virheilmoitusta varten; **GitHub** vie GitHub-projektiin, ja versionumero avaa julkaisutiedot. Oikeudellisiin tietoihin ja tietosuojaselosteeseen johtavat linkit kuuluvat sille, joka ylläpitää käyttämääsi layerling-asennusta. Aloitussivulla {{ui:dashboard.shortcutsLink}} avaa pikanäppäinten luettelon, ja julkaisijatiedot ja tietosuojaseloste ovat pienellä rivillä alla, tavaramerkkihuomautuksen vieressä. **Logos** on aloitussivulla linkin **Facebook** vieressä ja vie ladattaviin logoihin, profiilibannereihin ja merkkeihin.

### Keskittymistila

= Antaa lisää tilaa työlle piilottamalla otsikkorivin ja alatunnisteen; tiiviin keskittymispalkin paluupainike tai [[Ctrl]]+[[Shift]]+[[F]] palauttaa ne.

Pienellä näytöllä {{ui:focusMode.enter}} vapauttaa otsikkorivin ja alatunnisteen työtilan käyttöön: saat sen päälle oikean yläkulman kahdella ulospäin osoittavalla nuolella varustetusta painikkeesta, yhdistelmällä [[Ctrl]]+[[Shift]]+[[F]] tai komentohaulla. Valintanauha siirtyy ylemmäs ja näkymä ulottuu ikkunan alareunaan saakka. Valintanauhan alla olevassa pienessä palkissa säilyvät aloitussivulle vievä talokuvake, pluspainike toiminnolle {{ui:dashboard.createDesign}}, välilehdet {{ui:editor.modeGeometry}} ja {{ui:editor.modeSketch}}, suurennuslasi, asetukset sekä kahdella sisäänpäin osoittavalla nuolella varustettu painike, joka lopettaa keskittymistilan; voit vetää palkin kahvasta toiseen kohtaan, ja kaksoisnapsautus kahvasta palauttaa sen paikalleen. layerling muistaa valinnan tässä selaimessa, ja kun selain on koko näytön tilassa (F11), ohjelma siirtyy keskittymistilaan itsestään.
Palkissa näkyy myös suunnitelman nimi; napsauta sitä nimetäksesi suunnitelman uudelleen poistumatta keskittymistilasta.
Kun pidät hiiren osoitinta hetken ikkunan alareunassa, alatunniste liukuu esiin näkymän päälle ja katoaa taas pian siirtyessäsi pois.

### Esikatselu ja esitys

Kun haluat katsoa mallia ilman editoria ympärillä, [[Ctrl]]+[[Alt]]+[[P]] kytkee päälle {{ui:viewMode.preview}}n: valintanauha, otsikkorivi, alatunniste, objektiluettelo, ominaisuudet ja kamerapalkki katoavat, ja työtaso ruudukkoineen sekä näkymäkuutio jäävät. [[Ctrl]]+[[Alt]]+[[F]] kytkee päälle {{ui:viewMode.presentation}}n: vain malli jää, ilman työtasoa ja valintaa, ja selain täyttää näytön, mallin esittelyyn tai siistiä kuvakaappausta varten. Sama näppäin, [[Esc]] tai painike oikeassa yläkulmassa palauttaa kaiken ennalleen; molemmat löytyvät myös komentohausta. Ne toimivat myös avoimessa luonnoksessa: esikatselussa piirtäminen jatkuu, ja [[Esc]] lopettaa ensin viivan, työkalun ja valinnan, sitten näkymän; esitys näyttää vain piirroksen, jota voi siirtää ja zoomata, ilman pyöritystä. Esityksessä [[T]] tai painike {{ui:viewMode.turntable}} kiertää näkymää hitaasti mallin ympäri esittelyä tai lyhyttä näyttövideota varten; hiirellä vetäminen pysäyttää sen. Kun tulostusalustoja on useita, pyörityslevy kiertää nykyisen alustan kappaleiden ympäri, ja esityksestä poistuttaessa palaavat aiempi näkymä ja zoomaus. Sen vieressä {{ui:viewMode.save}} tekee yhdestä täydestä kierroksesta tiedoston, jonka voi lähettää esimerkiksi asiakkaalle: 12 sekunnin videon tai animoidun GIF-kuvan, joka toistuu itsestään monissa sähköposteissa ja foorumeissa. Se alkaa näkyvästä kulmasta ja zoomauksesta, näyttää vain mallin ja saa suunnitelman nimen; [[Esc]] peruuttaa. {{ui:viewMode.background}} antaa esitykselle oman värin, jotta valkoiset tai hyvin vaaleat osat erottuvat: valmis väri, mikä tahansa väri värikentästä tai heksa-arvo. Valinta säilyy seuraavaan kertaan ja näkyy myös tallennetussa tiedostossa, kun taas editori pitää taustansa; {{ui:viewMode.backgroundEditor}} peruu sen. Luonnos näkyy arkkinsa värillä. {{ui:viewMode.text}} asettaa muutaman rivin kulmaan mallin viereen, esimerkiksi sen nimen, asiakkaan ja päivämäärän, omilla väreilläsi ja taustalaatikon kanssa tai ilman. Rivit näkyvät myös tallennetussa tiedostossa. Ne kuuluvat suunnitelmaan ja kulkevat mukana sen `.lyl`-tiedostossa, josta kuka tahansa tiedoston saanut voi lukea ne. {{ui:viewMode.explode}} vetää osat erilleen liukusäätimellä ja näyttää, miten ne kuuluvat yhteen: valinnalla {{ui:viewMode.explodeAll}} poispäin keskeltä, muuten X-, Y- tai Z-akselia pitkin. Akselia pitkin ensimmäinen osa pysyy paikallaan ja muut siirtyvät siitä pois siinä järjestyksessä, jossa ne ovat päällekkäin; kotelolla se on Z, ja yläpuolella ovat piirilevy, kansi ja ruuvit. Nipun osat liikkuvat erikseen, ryhmä yhtenä osana. Tallennettu tiedosto näyttää osat niin kuin liukusäädin ne asettaa. Malli ei muutu, ja jokainen esitys alkaa kohdasta 0 %.

![Esikatselutila: jäljellä ovat vain työtaso ruudukkoineen, näkymäkuutio ja malli sekä oikeassa yläkulmassa painike Poistu esikatselusta.](shot:preview-mode)

## Ensimmäinen osasi

Esimerkkinä rakennamme kuution, jossa on reikä.

1. Napsauta valintanauhassa painiketta {{ui:editor.addShape}} ja valitse muoto {{ui:shape.box}}. Muoto kulkee nyt hiiren osoittimen mukana. Napsautus työtasolla laskee sen paikalleen.
2. Aseta oikealla mitat, esimerkiksi pituudeksi 40 mm, leveydeksi 40 mm ja korkeudeksi 20 mm.
3. Aseta muoto {{ui:shape.cylinder}} keskelle samalla tavalla, halkaisijaltaan 14 mm ja korkeudeltaan 30 mm. Sen tulee olla kuutiota korkeampi, jotta se ulottuu kokonaan läpi.
4. Valitse sylinteri ja napsauta oikealla painiketta {{ui:inspector.hole}}. Se muuttuu läpikuultavaksi: kiinteästä kappaleesta on tullut materiaalia poistava työkalu.
5. Valitse molemmat muodot ja napsauta painiketta {{ui:editor.tool.group}}. Kuutiossa on nyt reikä.

![Sylinteri on reikä ja ulottuu kuution yläpinnan yläpuolelle.](shot:hole-before)

![Ryhmittämisen jälkeen kuutiossa on läpireikä.](shot:hole-after)

Näin tehdään reiät, urat ja taskut. Luvussa [Kiinteät muodot ja reiät](chapter:solids-and-holes) tämä selitetään tarkemmin.

## Uutta edellisen käyntisi jälkeen

= Avaa luettelon kunkin version uudistuksista uusin ensin.

Kun avaat layerling-ohjelman uudelleen päivityksen jälkeen, aloitussivun kortti listaa, mitä on lisätty edellisen käyntisi jälkeen: jokaisen sen jälkeisen version, uusin ensin. Pidemmän tauon jälkeen voit vierittää kortin sisältöä alaspäin. Niiden alla painike {{ui:whatsNew.earlier}} lisää listaan myös edellistä käyntiäsi edeltäneet versiot. Sulje kortti painikkeella {{ui:whatsNew.dismiss}}, niin se pysyy poissa seuraavaan päivitykseen saakka. Aloitussivun alatunnisteen linkki {{ui:whatsNew.footerLink}} näyttää viimeisimmät lisäykset uudelleen milloin tahansa. Editorissa saman listan avaa oikean yläkulman painikkeen {{ui:editor.guide}} vieressä oleva painike {{ui:whatsNew.footerLink}} tai komentohaku; lista pysyy avoinna suunnitelmasi rinnalla samalla, kun kokeilet uusia ominaisuuksia. Selain muistaa viimeksi näkemäsi version, eikä mikään sinua koskeva tieto poistu selaimesta.

Silloin tällöin sen yläpuolella näkyy toinen kortti: tiedote layerling-ohjelman tekijältä, esimerkiksi tauosta, jonka aikana vastaukset viipyvät tavallista pidempään. Se näkyy vain sille tarkoitettuina päivinä, ja painike {{ui:announcement.hide}} sulkee sen. Jotkin, esimerkiksi juhlatervehdys, pysyvät näkyvissä ensimmäiset päivät, ja ne voi piilottaa vasta sen jälkeen.

Omalla tietokoneellasi tai palvelimellasi toimivassa layerling-versiossa ilmoituksessa ”Päivitys saatavilla” on painike {{ui:update.previewShow}}, joka listaa päivityksen tuomat muutokset ennen asennusta. Luettelo haetaan GitHubista vasta, kun painat painiketta.

## Suunnitelmasta tulosteeksi

Kun osasi on valmis, napsauta painiketta {{ui:editor.export}}, valitse STL tai 3MF ja lataa tiedosto. Avaa se viipalointiohjelmassasi, esimerkiksi Bambu Studiossa, PrusaSlicerissa, OrcaSlicerissa tai Curassa. Jos valitset tulostimesi asetuksista, näet jo rakentamisen aikana, mahtuuko osa tulostusalustalle. Lue lisää luvusta [Tulostaminen](chapter:printing).

> **Vinkki:** Jos siirryt Tinkercadista, pääset nopeasti jyvälle: tulostusalusta, muodot, kiinteä ja reikä, ryhmittely, tasaus ja peilaus toimivat lähes samalla tavalla. Uutta ovat lähinnä viiste ja pyöristys, ontoksi tekeminen, kierteet ja luonnokset. Voit tuoda myös omat Tinkercad-suunnitelmasi mukanasi, katso luku [Tiedostot, tallentaminen ja jakaminen](chapter:files-and-saving).
