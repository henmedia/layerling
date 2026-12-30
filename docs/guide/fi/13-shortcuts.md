---
title: Pikanäppäimet
summary: Kaikki näppäimet yhdellä silmäyksellä – suoraan ohjelmasta haettuina, jotta luettelo pitää aina paikkansa.
---

Pikanäppäimet toimivat niin kauan kuin työtaso on aktiivinen. Kun kirjoitat kenttään, ne pysyvät poissa tieltä. Macissa käytetään näppäintä [[Cmd]] kaikkialla, missä tässä mainitaan [[Ctrl]]. Näppäinten nimet vastaavat oman kielesi näppäimistöä. Kirjain on näppäimistösi kyseinen kirjain; toista kirjaimistoa (kyrillistä, kreikkalaista, arabialaista tai heprealaista) käyttävällä näppäimistöllä ratkaisee latinalaisen kirjaimen paikalla oleva näppäin.

Editorissa ryhmän {{ui:editor.group.help}} painike {{ui:editor.keyboardShortcuts}} avaa saman luettelon ikkunana. Ikkunan tulostuspainike ({{ui:shortcuts.print}}) tulostaa pelkän luettelon mustana valkoiselle, koko luettelon yhdelle A4- tai Letter-arkin puolelle kolmessa palstassa pikaoppaaksi käden ulottuville; selaimen tulostusikkunassa voit myös tallentaa sen PDF-tiedostona.

Ikkunan yläreunan kentällä haet luettelosta: se näyttää vain ne pikanäppäimet, joiden selityksessä, ryhmässä tai näppäimissä on jokainen kirjoittamasi sana, joten ”pyöristys” tai ”ctrl+z” jättää jäljelle vain kyseiset rivit. Isoilla ja pienillä kirjaimilla sekä tarkemerkeillä ei ole merkitystä, ja yksittäinen kirjain tai numero löytää kyseisen näppäimen ja sillä alkavat sanat. Kentän lopussa oleva X tyhjentää sen; kun kenttä on tyhjä, koko luettelo palaa näkyviin. Tulostuspainike tulostaa sen, mitä ikkunassa näkyy, joten haun jälkeen se tulostaa vain löydetyt pikanäppäimet.

![Pikanäppäimet-ikkuna editorissa.](shot:shortcuts)

## Komentohaku

Etkö löydä työkalua? Paina [[Ctrl]]+[[K]] tai napsauta suurennuslasia ryhmässä {{ui:editor.group.help}} ja kirjoita sitten etsimäsi: työkalu (”pyöristys”, ”peilaa”), muoto (”sylinteri”) tai komento (”vie”, ”kumoa”). Liiku nuolinäppäimillä ja paina [[Enter]], tai napsauta kohdetta.

![Komentohaku avattuna editorin päällä.](shot:command-search)

- Haku ymmärtää englannin- ja saksankieliset sanat yhtä lailla ja jättää isot ja pienet kirjaimet sekä umlaut-merkit huomiotta: ”aushoehlen” löytää työkalun {{ui:editor.tool.hollow}}. Haku toimii kaikilla kirjaimistoilla: nimi löytyy sellaisena kuin se näkyy käyttöliittymän kielellä (”円柱” japaniksi). Täysileveät ja puolileveät merkit, katakana ja hiragana sekä tarkemerkit katsotaan samoiksi.
- Jokainen kohde näyttää saman tekevät näppäimet sekä valintanauhan ryhmän, jossa se sijaitsee, joten opit, missä työkalu on.
- Harmaana olevia kohteita ei voi suorittaa juuri nyt, useimmiten siksi, ettei mitään ole valittu. Ne jäävät kuitenkin luetteloon, jotta haku kertoo yhä, missä työkalu sijaitsee.
- Muodon nimi lisää kyseisen muodon työtasolle, aivan kuten napsauttaisit sitä muotovalikossa.
- Kun kenttä on tyhjä, haku näyttää viimeksi käyttämäsi komennot ylimpänä.
- Suunnitelmassasi olevan kappaleen nimi löytää kyseisen kappaleen ja valitsee sen, mikä auttaa moniosaisessa suunnitelmassa. Kappaleet tulevat näkyviin vasta, kun kirjoitat.
- Myös tallentamasi oma muoto löytyy nimellään, kun kirjoitat, ja napsautus lisää sen suunnitelmaan samoin kuin muotopaneelista.
- Se toimii myös luonnostilassa luonnostyökaluilla.

Myös tässä lukemassasi oppaassa on hakukenttä jokaisen sivun yläreunassa: kirjoita sana tai pari, niin se luettelee osiot, joissa ne kaikki esiintyvät, ja korostaa täsmäävät sanat. Napsauta yhtä niistä tai paina [[Enter]] avataksesi ensimmäisen, niin hyppäät suoraan sinne. Avautuva sivu merkitsee kaikki kohdat, joissa sanasi esiintyvät, ja vierittää kyseisen osion ensimmäiseen osumaan; [[Esc]] tai merkinnän napsautus poistaa ne. Lainausmerkeissä olevia sanoja haetaan tarkkana ilmauksena: ”ympyrän kaarella” luettelee vain ne osiot, joissa nämä sanat ovat peräkkäin tässä järjestyksessä, ja yksittäinen sana lainausmerkeissä löytyy vain kokonaisena sanana, ei pidemmän sanan osana.

## Omat pikanäppäimet

Minkä tahansa komentohaun komennon voit liittää omalle näppäimellesi: työkalun, jota käytät jatkuvasti, muodon, toiminnon {{ui:editor.tool.centerOnWorkplane}} tai toiminnon {{ui:palette.openShapes}}.

1. Avaa ikkuna {{ui:editor.keyboardShortcuts}} ja napsauta painiketta {{ui:customKeys.add}} ikkunan yläosassa kohdassa {{ui:customKeys.title}}.
2. Kirjoita muutama kirjain komennosta ja napsauta sitä, tai paina [[Enter]] valitaksesi ensimmäisen.
3. Paina haluamaasi näppäintä, yksinään tai yhdessä näppäinten [[Ctrl]], [[Alt]] tai [[Shift]] kanssa. Komennon voi liittää kirjaimiin, numeroihin sekä näppäimiin F1–F12.

Editorin jo käyttämä näppäin, selaimen itselleen varaama näppäin (kuten [[Ctrl]]+[[W]]) tai jokin omista näppäimistäsi hylätään, ja ikkuna kertoo, mitä se tekee. Napsauta luettelossa olevaa näppäintä vaihtaaksesi sen, sen vieressä olevaa X-merkkiä poistaaksesi sen tai painiketta {{ui:customKeys.removeAll}} aloittaaksesi alusta.

- Näppäin suorittaa komennon samalla tavalla kuin komentohaku. Jos komentoa ei voi suorittaa juuri nyt – yleensä siksi, ettei mitään ole valittu – tilarivi ilmoittaa siitä.
- Kiertosäätimillä varustettua ohjainta tai makronäppäimiä varten on pieniä askelia komentoina: kirjoita ”käännä”, ”siirrä” tai ”näkymää”. Ne kääntävät valintaa X-, Y- tai Z-akselin ympäri 1° tai 45° sen nykyisestä asennosta, siirtävät sitä yhden ruudukkoaskeleen akselin suunnassa tai kääntävät ja siirtävät näkymää valinnan säilyessä. Yksi painallus on yksi askel.
- Omat näppäimesi näkyvät komentojensa vieressä komentohaussa ja tulostetussa luettelossa.
- Ne säilyvät tässä selaimessa, aivan kuten väriteemakin. Luonnostyökalun näppäin toimii luonnostilassa ja 3D-editorin näppäin sen ulkopuolella.
- Kun kirjoitat kenttään, omat näppäimesi pysyvät poissa tieltä kuten kaikki muutkin.

## Interaktiivinen ohje

= Napsauta mitä tahansa painiketta, kenttää tai kahvaa nähdäksesi lyhyen selityksen ja avataksesi ohjeen kohdan ([[Shift]]+[[F1]]).

Etkö löydä, missä kerrotaan tietystä painikkeesta tai kentästä? Anna ohjelman viedä sinut sinne. Napsauta kysymysmerkkiä ryhmässä {{ui:editor.group.help}} tai paina [[Shift]]+[[F1]]. Osoitin muuttuu kysymysmerkiksi, ja sen alla oleva kohde saa kehyksen.

- Napsauta painiketta, kenttää, kytkintä, kahvaa, valintanauhan ryhmää tai ikkunan otsikkopalkkia. Se **ei** tee tällöin sitä, mitä se tavallisesti tekee. Sen sijaan avautuu pieni ikkuna, jossa on kohteen nimi, lyhyt tiivistelmä sitä käsittelevästä käyttöoppaan kohdasta, enintään kaksi muuta paikkaa, joissa se mainitaan, sekä painike {{ui:interactiveHelp.open}}.
- Ohje koskee osoittamaasi kohdetta, ei koko sitä ympäröivää ikkunaa. Kohde, jolla ei ole omaa nimeä, käyttää lähintä ympäröivää nimeä; ikkunan sisällä se turvautuu kyseisen ikkunan kysymysmerkkiin.
- Painike {{ui:interactiveHelp.open}} avaa käyttöoppaan kyseisen osion kohdalta uudelle välilehdelle. Siellä osio on kehystetty värillä otsikostaan loppuun saakka, joten näet, missä se alkaa ja päättyy.
- Jos käyttöoppaassa ei kerrota kohteesta mitään, ikkuna ilmoittaa siitä ja tarjoaa painikkeen {{ui:interactiveHelp.search}}.
- Näppäimellä [[Esc]] tai napsauttamalla kysymysmerkkiä uudelleen poistut tilasta. Kosketusnäytöllä osoitinta ei voi viedä päälle: kohteen napautus avaa ikkunan heti.
- Ikkuna {{ui:whatsNew.footerLink}} toimii tavalliseen tapaan myös tilan ollessa päällä: voit vierittää sitä, avata sen linkkejä ja sulkea sen. [[Esc]] sulkee ensin ikkunan ja poistuu tilasta vasta sen jälkeen.

Ikkunaa voi siirtää sen otsikkopalkista kuten muitakin ikkunoita. Ohjelma löytää oikean osion kohteen nimen perusteella – painikkeen tekstin tai kentän nimen avulla – koska tämä opas kirjoittaa jokaisen painikkeen juuri sellaisena kuin se ohjelmassa on. Se hakee osion samalla haulla kuin jokaisen opassivun yläreunassa oleva hakukenttä, käyttämälläsi kielellä, ja kaikki toimii kokonaan omassa selaimessasi.

{{shortcuts}}
