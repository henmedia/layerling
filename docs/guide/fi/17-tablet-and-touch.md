---
title: Tabletti ja kosketus
summary: Työskentely sormilla tai kynällä: usean kappaleen valitseminen, näkymän kääntäminen ja zoomaaminen, pitkän painalluksen valikko ja mitä iPadilla on hyvä tietää.
---

## Sormet ja kynä

layerling toimii tabletin selaimessa sekä sovelluksena sen aloitusnäytöltä. Sormi tekee saman kuin hiiren vasen painike. Kolme asiaa, joita tabletissa ei ole – hiiren oikea painike, Shift-näppäin ja hiiren rulla – toimivat kukin omalla tavallaan:

| Haluat | Tabletilla |
| --- | --- |
| Valita kappaleen | Napauta sitä. |
| Valita useita kappaleita | Napauta kappaletta: vasempaan alakulmaan ilmestyy pyöreä painike. Napauta sitä, niin jokainen sen jälkeen napauttamasi kappale liittyy valintaan; valitun kappaleen napautus poistaa sen taas valinnasta. Tyhjän tilan napautus ei muuta mitään; painikkeen toinen napautus lopettaa tilan ja poistaa valinnan. Tai pidä sormea paikallaan puolen sekunnin ajan, valitse {{ui:contextMenu.selectMultiple}} ja napauta sitten kappaleita yksi toisensa jälkeen. |
| Valita kaikki kappaleet | Pidä sormea paikallaan tyhjässä tilassa puolen sekunnin ajan ja valitse {{ui:contextMenu.selectAll}}. |
| Avata hiiren oikean painikkeen valikon | Pidä sormea paikallaan kappaleen päällä tai tyhjässä tilassa puolen sekunnin ajan. |
| Siirtää kappaletta | Vedä sitä. |
| Muuttaa kappaleen kokoa, kääntää tai nostaa sitä | Vedä sen kahvoista, eli sen ympärillä olevista pienistä neliöistä ja nuolista. Sormi tarttuu niihin myös hieman niiden vierestä. |
| Kääntää näkymää | Yksi sormi tyhjässä tilassa, tai vedä näkymäkuutiosta. |
| Zoomata näkymää | Kaksi sormea: levitä päästäksesi lähemmäs, nipistä mennäksesi kauemmas. |
| Siirtää näkymää | Liu’uta kahta sormea yhdessä. |
| Poistaa valinnan | Napauta tyhjää tilaa. Ei kuitenkaan silloin, kun asetus {{ui:camera.touchRotate}} on päällä, sillä silloin yksi sormi kääntää näkymää; ja tilassa {{ui:contextMenu.selectMultiple}} ensimmäinen tyhjän tilan napautus vain lopettaa tilan ja jättää valinnan ennalleen, vasta seuraava poistaa sen. Kun ominaisuudet on kiinnitetty ({{ui:inspector.keepOpen}}), tyhjän tilan napautus säilyttää valinnan, kunnes irrotat kiinnityksen. |

## Usean kappaleen valitseminen

Ilman Shift-näppäintä pitkän painalluksen valikon toiminto {{ui:contextMenu.selectMultiple}} tekee saman kuin Shift+napsautus tietokoneella. Kun se on päällä, viesti kertoo siitä, ja jokainen kappaleen napautus lisää sen valintaan tai poistaa sen taas siitä. Napautus tyhjään tilaan tai näppäimistöllä [[Esc]] lopettaa tilan ja jättää valinnan ennalleen. Yksi sormi tyhjässä tilassa kääntää kuitenkin edelleen näkymää. Sen jälkeen {{ui:editor.tool.group}}, {{ui:editor.tool.align}} tai siirtäminen vaikuttaa kaikkiin valitsemiisi kappaleisiin.

Samassa valikossa on {{ui:contextMenu.carry}}, eli kosketusnäytön vastine näppäimelle [[C]]. Valinta seuraa tällöin sormea muiden kappaleiden pintojen yli; napautus laskee sen napauttamallesi pinnalle, myös kaltevalle, ja jo ensimmäinen napautus riittää. Valikkorivi löytyy myös hakemalla sanoilla ”aseta pinnalle” tai ”cruise” (komentohaku, näppäimistöllä [[Ctrl]]+[[K]]).

## Näkymän kääntäminen ja zoomaaminen

Yksi sormi tyhjässä tilassa kääntää näkymää, kaksi sormea zoomaa ja siirtää sitä. Kappaleen päältä aloittava sormi vaikuttaa kappaleeseen, ei näkymään. Jos haluat sen mieluummin kääntävän näkymää, kytke näkymäpalkista päälle asetus {{ui:camera.touchRotate}}: silloin yksi sormi kääntää näkymää valitsemisen sijaan, mistä kohtaa se alkaakin. Tämä kytkin näkyy vain laitteessa, jossa on kosketusnäyttö.

Vasemmassa yläkulmassa oleva näkymäkuutio kääntää näkymää, kun vedät sitä, ja sen sivun, kulman tai särmän napautus hyppää kyseiseen näkymään. Katso luku [Näkymä ja työtaso](chapter:view-and-workplane).

## Kahvat, pienet pisteet ja kynä

Sormenpää peittää sen, mihin se tähtää. layerling antaa sormen tarttua kahvoihin, pisteisiin, viivoihin ja särmiin hieman kauempaa kuin hiiren osoitin, mutta kynä on tarkempi. Tämä koskee kynää, jonka tabletti tunnistaa kynäksi, kuten Apple Penciliä tai S Peniä. Tavallinen kumikärkinen osoitinkynä lasketaan näytöllä sormeksi eikä ole sitä tarkempi, joten työskentele sillä kuin sormella. Kun Apple Pencil leijuu iPadin näytön yläpuolella, se näyttää hetken kuluttua myös säätimen nimen pienessä kuplassa, kuten hiiren osoitin työkaluvihjeessä. Tällainen kynä tarttuu valinnan kahvoihin vain niiden kohdalta kuten hiiri, ei sormen etäisyydeltä. Sormella tai kynällä liukusäädin liikkuu vain silloin, kun tartut sen nuppiin ja vedät sivusuunnassa: muualta palkista alkava pyyhkäisy vierittää paneelia ja jättää arvon ennalleen.

Valinnan ympärillä koon kahvat, kääntönuolet ja siirtonuolet ovat lähellä toisiaan, joten sormi osuu helposti väärään. Näkymäpalkin osoittavaa kättä esittävä painike valitsee, mitä sormi voi tehdä: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} tai {{ui:camera.touchHandles.off}}, napautus kerrallaan seuraavaan. Muut kahvat piilotetaan; kun tilana on koko tai kääntö, kappaleen päällä oleva sormi vain valitsee sen eikä enää siirrä sitä. Asetus {{ui:camera.touchHandles.off}} piilottaa ne kaikki, jottei mikään tartu vahingossa: kappaleen päällä oleva sormi siirtää sitä silti, ja mitat kirjoitat oikealla oleviin kenttiin. Selain muistaa valinnan. Kuten asetus {{ui:camera.touchRotate}}, myös tämä painike näkyy vain laitteessa, jossa on kosketusnäyttö.

Luonnostilassa työkalu {{ui:sketch.freehand}} piirtää kynällä tai sormella kuin paperille; kun nostat sen, viiva muuttuu muokattaviksi luonnospisteiksi, katso luku [Luonnokset](chapter:sketches).

Jos kappaleet luiskahtavat paikoiltaan lasten tai kiireisten käsien kosketuksesta, ota asetuksissa käyttöön valinta {{ui:workspace.selectBeforeMoving}}: tällöin kappale on ensin valittava, ja vasta seuraava veto siirtää sitä.

## iPadilla tai iPhonella

- **Asenna sovellukseksi.** Napauta Safarissa Jaa-kuvaketta ja valitse ”Lisää Koti-valikkoon”. Sovellus avautuu omaan ikkunaansa ilman osoitepalkkia ja toimii myös ilman verkkoyhteyttä, katso luku [Offline-käyttö ja asentaminen](chapter:offline-and-install).
- **Suunnitelmasi säilyvät selaimessa** (ellet ylläpidä layerling-ohjelmaa itse ja ota käyttöön palvelinkansiota). Tiliä ei ole, eikä mitään ladata mihinkään. Safarilla on oma seurantaa estävä sääntönsä: se poistaa verkkosivuston tallentamat tiedot seitsemän päivän kuluttua, jos et ole käynyt sivustolla Safarissa. Koti-valikkoon lisätty verkkosovellus on WebKitin dokumentaation mukaan vapautettu tästä säännöstä. Se on yksi lisäsyy käyttää sovellusta Koti-valikosta ja varmuuskopioida tärkeät työt: aloitussivun toiminto {{ui:dashboard.backupAll}} pakkaa kaikki suunnitelmat yhdeksi tiedostoksi.
- **Tiedostot.** Safari sallii verkkosivun kirjoittaa tiedostoon vain latauksen kautta, joten toiminto {{ui:editor.export}} tallentaa tiedoston Tiedostot-apin Lataukset-kansioon, ja näppäimistön [[Ctrl]]+[[S]] lataa sen uudelleen; katso luku [Tiedostot ja tallentaminen](chapter:files-and-saving).
- **Varmuuskopiot.** Toiminto {{ui:dashboard.backupAll}} välittää ZIP-tiedoston jakovalikkoon; ”Tallenna Tiedostoihin” tallentaa sen valitsemaasi kansioon.
- **Näppäimistöä ei tarvita.** Jokaisella työkalulla on painike valintanauhassa, ja numerokenttä avaa näyttönäppäimistön. iPadiin liitetty näppäimistö tuo lisäksi käyttöön [pikanäppäimet](chapter:shortcuts). Kappaleen vieressä oleva arvoruutu avaa numerokenttänsä vasta toisella napautuksella: ensimmäinen napautus vain merkitsee sen, joten vahingossa siihen osuva sormi ei nosta näppäimistöä esiin.

## Työpajat lasten kanssa

Sormet ja kumikärkiset osoitinkynät toimivat tässä samalla tavalla. Kaksi asetusta helpottaa ryhmän ohjaamista: {{ui:workspace.selectBeforeMoving}}, jotta kosketus ei siirrä kappaletta vahingossa, ja {{ui:camera.touchRotate}}, jotta yksi sormi kääntää aina näkymää. Otsikkorivin Ohje-ryhmässä oleva kysymysmerkkipainike kytkee päälle toiminnon {{ui:interactiveHelp.title}}: tämän jälkeen minkä tahansa painikkeen, kentän tai kahvan napautus selittää sen, ja sama painike tai [[Esc]] lopettaa sen.

Koko luokkaa varten ota asetuksissa käyttöön {{ui:workspace.simpleMode}}. Valintanauhaan jäävät tällöin vain työpajassa tarvittavat työkalut (kopioi, liitä, monista, poista, kumoa, tee uudelleen, ryhmitä, pura ryhmä, peilaa, viiste, pyöristys, ontoksi, kansi, piparkakkumuotti, flexi-nivelet, palapeli, tasaa, vie, liitteet), muotokirjastosta tulee lyhyt luettelo, painikkeet ovat suurempia ja aloitussivulla näkyvät vain suunnitelmat eikä mitään muuta: ei uutisia, ei tervetulotekstiä, ei ohjepainikkeita eikä linkkejä pois layerling-ohjelmasta. Päälle kytkeminen käy napauttamalla; pois kytkeminen tapahtuu pitämällä sen tilalle tulevaa painiketta painettuna kaksi sekuntia. Linkki, jonka lopussa on `?mode=simple`, kytkee tilan päälle sen avaavassa laitteessa, ja `?mode=full` kytkee sen taas pois. Se, joka ylläpitää layerling-ohjelmaa palvelimella, voi käynnistää sen kaikille tässä tilassa asetuksella `LAYERLING_SIMPLE_MODE=true` tai asettaa sen pysyvästi kaikille arvolla `always`, jolloin ohjelmassa ei ole kytkintä siitä poistumiseen; katso README. Ominaisuuksien jokaisessa numerokentässä näkyvät myös −- ja +-painikkeet, joilla arvoja voi säätää avaamatta näyttönäppäimistöä.
