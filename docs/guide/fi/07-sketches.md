---
title: "Luonnokset: ääriviivasta kappaleeksi"
summary: Piirrä ääriviiva tasolle, pyöristä tai viistä sen kulmat ja pursota tai pyöräytä se kappaleeksi.
---

Kaikkea ei voi koota perusmuodoista. Jos osa vaatii oman muotonsa – kuten kulmakannake, hammasprofiili tai maljakko – piirrä ensin **ääriviiva** ja tee siitä sitten kappale. Sitä varten on luonnostila.

## Luonnoksen aloittaminen

Vaihda ylhäällä tilasta {{ui:editor.modeGeometry}} tilaan {{ui:editor.modeSketch}}. Valintanauhan ryhmässä {{ui:sketch.group.create}} on kolme painiketta vierekkäin sen mukaan, millainen kappale ääriviivasta tehdään:

- **{{ui:sketch.extrude}}:** Ääriviiva vedetään ylöspäin, kuin piparkakkumuotti.
- **{{ui:sketch.revolve}}:** Ääriviivaa pyöräytetään akselin ympäri, kuten sorvissa. Näin syntyvät maljakot, mukit, kartiot ja kaikki pyöreät muodot.
- **{{ui:sketch.sweep}}:** Ääriviiva vedetään polkua pitkin: kulman kiertävä kaapelikanava, suojaputki tai muodon ympäri kulkeva rengas. Katso jäljempänä osio Pyyhkäisy polkua pitkin.

Muokkain näyttää tämän jälkeen ruudukolla varustetun arkin. Se on piirtopintasi.

Luonnos sijaitsee työtasolla. Jos haluat piirtää kappaleen pinnalle – esimerkiksi kun ääriviivan pitää alkaa ylempää – aseta työtaso ensin kyseiselle pinnalle näppäimellä [[W]] (katso luku [Näkymä ja työtaso](chapter:view-and-workplane)) ja aloita sitten luonnos.

## Piirtäminen

Luonnostilan valintanauha on jaettu osa-alueisiin. Alla jokaisella työkalulla on oma korttinsa: ensin kerrotaan vaihe kerrallaan mitä teet, ja nuolen jälkeen mitä silloin tapahtuu. Kortin oikeassa reunassa oleva näppäin valitsee työkalun.

### Piirtotyökalut

::: icon=line {{ui:sketch.line}} | [[1]]
= Piirtää suoria viivoja pisteestä pisteeseen.
Napsauta pisteitä peräkkäin.
Pidä [[Shift]] painettuna kohdistaaksesi uuden viivan 15° askelin, mukaan lukien vaaka- ja pystysuunnat.
Napautus [[X]] tai [[Y]] pitää sen sijaan viivan täsmälleen vaakasuorana tai pystysuorana, kunnes napsautat; katkoviiva ja ilmoitus ylhäällä näyttävät sen, ja sama näppäin uudelleen vapauttaa sen.
Hiiren rulla zoomaa piirtäessäsi. Pidä [[Z]] painettuna pyörittäessäsi, niin viiva sen sijaan pitenee tai lyhenee hieman: 0,01 mm napsahdukselta, 0,1 mm kun myös [[Shift]] on painettuna.
=> Uuden viivan pituus ja kulma näkyvät osoittimen vieressä.
Jos haluat syöttää pituuden numeroina, katso [Viivat numeroilla](#lines-by-numbers).
> Napsauttamasi piste osuu ruudukkoon, joka on valittu asetuksessa {{ui:inspector.snapGrid}}, ellei se tartu lähellä olevaan kulmaan tai keskikohtaan. Kun [[Shift]] on painettuna, 15° askel menee edelle: pituus kulkee yhä ruudukon askelin, mutta päätepiste voi osua ruudukon viivojen väliin.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Piirtää ympyränkaaren kolmen pisteen kautta.
Napsauta kaaren kaksi päätepistettä.
Napsauta kolmas piste, jonka kautta kaari kulkee.
=> Kolmanteen napsautukseen asti esikatselu seuraa osoitinta; sen jälkeen ilmoitus kertoo säteen.
=> Olemassa olevaan pisteeseen napsautettu päätepiste liittyy siihen, joten kaarella voi myös sulkea ääriviivan.
[[Esc]] hylkää tähän mennessä napsautetut pisteet; toinen [[Esc]] palaa työkaluun {{ui:sketch.select}}.
> Piirtämisen jälkeen kaari on tavallista pisteistä ja käyristä koostuvaa geometriaa: siirrä, leikkaa tai pyyhi sitä kuten mitä tahansa muutakin viivaa.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Piirtää Bézier-käyriä kahvoilla, joita vedät jokaisesta pisteestä.
Napsauta pistettä ja vedä suuntaan, johon viivan tulee jatkua, kuten Illustratorin tai Inkscapen kynätyökalulla.
=> Mitä pidemmälle vedät, sitä enemmän viiva kaartuu.
=> Osuus uuteen pisteeseen taipuu mukana vetäessäsi, joten näet heti tuloksen.
=> Kun päästät irti, myös osoittimeen kulkeva katkoviiva kaartuu: se näyttää seuraavan osuuden sellaisena kuin pelkkä napsautus sen piirtäisi.
> Tuletko Tinkercadista ja haluat vain napsautella pisteitä? Valitse silloin työkalu {{ui:sketch.smooth}}.
> Ensimmäinen osuus taipuu alustaan vain, jos vedät myös ensimmäisessä pisteessä. Pelkällä napsautuksella viiva lähtee pisteestä suorana; voit taivuttaa sitä myöhemmin valitsemalla pisteen työkalulla {{ui:sketch.select}} ja vetämällä sen kahvasta.
> Piste, jota vain napsautat, ei vedä lainkaan: kahden napsautetun pisteen välissä viiva pysyy suorana, kuten Tinkercadissa. Sen kahvat näkyvät silti, joten voit taivuttaa sitä myöhemmin.
> Kun {{ui:sketch.bezierSplit}} ([[8]]) on päällä piirtoryhmässä, uudet vedetyt Bézier-pisteet saavat heti erotetut kahvat: vedettäessä molemmat kahvat vetäytyvät symmetrisesti kuten tavallisesti, sen jälkeen kumpaakin puolta voi säätää erikseen, ja layerling muistaa kytkimen.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Piirtää pehmeän, sulavan käyrän napsautettujen pisteiden kautta.
Napsauta pisteitä peräkkäin.
=> Työkalu piirtää sujuvan kaaren napsauttamiesi pisteiden kautta.
> Avoimen viivan molemmissa päissä käyrä suuntautuu suoraan kohti seuraavaa pistettä, joten ensimmäinen ja viimeinen osuus kaartuvat muita vähemmän. Jos haluat taivuttaa jompaakumpaa enemmän, valitse sen päätepiste työkalulla {{ui:sketch.select}} ja vedä sen kahvasta. Suljetussa ääriviivassa jokainen piste taipuu samalla tavoin.
:::

::: Viivan sulkeminen tai päättäminen
Sulje ääriviiva napsauttamalla lopuksi uudelleen ensimmäistä pistettä.
Päätä viivaketju sulkematta ääriviivaa napsauttamalla hiiren oikeaa painiketta liikuttamatta osoitinta tai kaksoisnapsauttamalla viimeistä pistettä.
Myös [[Esc]] päättää ketjun, ja työkalu jää käyttöön seuraavaa viivaa varten; toinen [[Esc]] palaa työkaluun {{ui:sketch.select}}.
Jos vaihdat kesken ketjun työkaluun {{ui:sketch.line}}, {{ui:sketch.bezier}} tai {{ui:sketch.smooth}}, viiva jatkuu viimeisestä pisteestään.
=> Kappale syntyy vain **suljetusta** ääriviivasta.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Piirtää vapaalla kädellä viivoja, jotka muuttuvat muokattaviksi pisteiksi ja käyriksi.
Piirrä kynällä, sormella tai hiirellä kuin paperille.
=> Kun nostat kynän tai päästät irti, viiva muuttuu tavallisiksi pisteiksi: jyrkkiin kohtiin tulee kulmapiste, niiden väliin pehmeitä pisteitä, vain sen verran kuin muoto tarvitsee, joten jokaista voi vetää jälkikäteen.
Lähennä tarkkoja yksityiskohtia varten: mitä lähempää katsot, sitä tarkemmin viiva seuraa kättäsi.
=> Aloituspisteeseen päättyvä viiva sulkeutuu ääriviivaksi, josta voi tulla kappale; avoin jää viivaksi (esimerkiksi asetukselle {{ui:sketch.stroke}} tai poluksi pyyhkäisyyn).
Aloita piirtäminen viivojen tai mallikuvan päällä, jos haluat jäljentää kuvan käsin.
Aloita tai päätä veto avoimesta päästä jatkaaksesi kyseistä viivaa, jolloin muodon voi piirtää usealla vedolla.
> Veto ei noudata kohdistusruudukkoa, jotta se seuraa kättäsi. Jälkikäteen vetämäsi piste sen sijaan tarttuu ruudukkoon, ellei asetus {{ui:inspector.snapGrid}} ole kytketty pois päältä.
:::

> Kun viivaa ei piirretä, [[1]]–[[5]] valitsevat piirtotyökalun ja [[6]]–[[8]] kytkevät asetukset {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} ja {{ui:sketch.bezierSplit}} päälle ja pois; viivaa piirrettäessä numerot syöttävät sen pituuden (katso jäljempänä). Kun työkalu {{ui:sketch.select}} on käytössä ja viivoja tai pisteitä on valittuna, [[1]]–[[3]] muuttavat niitä: [[1]] tekee viivoista suoria ja pisteistä kulmapisteitä, [[2]] muuttaa viivat kaariksi ja [[3]] muuttaa pisteet pehmeiksi. [[8]] erottaa valittujen tasaisten pisteiden kahvat. Kun mitään ei ole valittuna, ne valitsevat työkalun kuten ennenkin.

> Kun viiva, käyrä tai kaari on kesken, nuolinäppäimet siirtävät seuraavaa pistettä yhden ruudukkoaskeleen ([[Shift]] suurempi askel, [[Alt]] hieno askel) ja näyttävät esikatselun, pituuden ja kulman tavalliseen tapaan; [[Enter]] asettaa pisteen, ja hiiren liikuttaminen palauttaa ohjauksen osoittimelle.

### Muodot

::: {{ui:sketch.addShape}}
= Lisää valmiin muodon, kuten suorakulmion, ympyrän, monikulmion tai tähden.
Valitse valmis ääriviiva: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (reikäinen kiekko), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, {{ui:sketch.polygon}} tai {{ui:sketch.star}}.
Napsauta sitä kantaaksesi sitä osoittimen mukana ja napsauta haluamaasi kohtaan (kun {{ui:workspace.cruise}} on pois päältä, se asettuu luonnoksen origoon; [[Esc]] peruuttaa), tai vedä se valikosta haluamaasi kohtaan. Uusi muoto pysyy heti valittuna.
Valikon alaosassa asetus {{ui:sketch.polygonSides}} määrittää monikulmion sivujen ja tähden sakaroiden määrän, ja {{ui:sketch.starInner}} säätää kuinka syvälle sisään tähden lovet ulottuvat (10–90 prosenttia ulkosäteestä).
=> Molemmat vaikuttavat seuraavaan lisäämääsi muotoon.
=> Kuten kaikki luonnosmuodot, ne ovat jälkikäteen tavallisia kulmapisteitä, joten voit siirtää, pyöristää tai viistää niitä yksi kerrallaan.
> Suorakulmio aloittaa sillä leveydellä ja syvyydellä, jotka laatikolle on määritetty asetusten kohdassa {{ui:workspace.shapeDefaults}}, ja ympyrä sekä ellipsi vastaavasti sylinterin leveydellä; ilman omaa oletusarvoa – sekä muilla muodoilla – niiden koko on aluksi 20 mm.
:::

::: {{ui:sketch.importSvg}}
= Tuo SVG-tiedoston luonnokseen viivoina ja käyrinä oikeassa koossaan.
Tuo SVG-tiedosto suoraan luonnokseen viivoina ja Bézier-käyrinä {{ui:sketch.group.draw}}-ryhmästä – sekä suljetut ääriviivat että avoimet viivat toimivat tiedoston antamassa koossa. Jos tiedosto ilmoittaa sivukokonsa millimetreinä, senttimetreinä, tuumina tai pisteinä (`width="14.9906mm"`), kuten CorelDRAW-, Illustrator- ja Inkscape-viennit tekevät, saat juuri sen koon, oli tiedoston oma koordinaattiruudukko kuinka tiheä tahansa; tiedosto ilman tällaista kokoa luetaan niin, että yksi yksikkö on yksi millimetri.
Valitse {{ui:sketch.importSvgConstruction}} tuodaksesi kaikki viivat apuviivoina yhdellä kertaa, valmiina pyyhkäisypoluksi.
=> Tuodut viivat jäävät valituiksi, jotta voit siirtää, skaalata tai sijoittaa ne heti, ja [[Ctrl]]+[[Z]] kumoaa koko tuonnin yhdellä askeleella.
:::

::: Päällekkäiset ääriviivat
Työnnä kaksi suljettua ääriviivaa päällekkäin.
=> Ne pysyvät kahtena kappaleena, jotka yhdistyvät 3D-muokkaimessa; päällekkäinen osa ei muodosta reikää.
=> Siirtäminen ei liitä viivoja risteyskohdistaan, joten voit vetää muodot jälleen erilleen.
Jos sen sijaan piirrät viivan muiden viivojen yli, layerling lisää pisteen jokaiseen risteyskohtaan.
> Reikä syntyy vain, kun ääriviiva on kokonaan toisen ääriviivan sisällä.
:::

### Valinta ja muokkaus

::: icon=select {{ui:sketch.select}}
= Valitsee, siirtää, skaalaa ja kääntää pisteitä, viivoja ja ääriviivoja.
Napsauta pistettä tai viivaa ja siirrä sitä vetämällä.
Napsauta suljetun ääriviivan sisäpuolelta valitaksesi koko ääriviivan; reiän sisällä napsautus valitsee reiän.
=> Voit siirtää sitä tai muuttaa sen kokoa heti.
Pidä [[Shift]] painettuna ja napsauta lisätäksesi pisteen, viivan tai suljetun ääriviivan valintaan tai poistaaksesi sen siitä, jolloin voit siirtää useita yhdessä.
Vedä valintaruutu tyhjän alueen yli valitaksesi kaiken sen sisällä olevan; pidä [[Shift]] painettuna lisätäksesi valintaan.
Vedä viivaa siirtääksesi sitä molemmista päistään – tai koko valintaa, jos viiva kuuluu siihen.
Nuolinäppäimet siirtävät valintaa yhden ruudukkoaskeleen verran, ja yhdessä näppäimen [[Shift]] kanssa suuremman askeleen.
Pidä [[Shift]] painettuna vetämisen aikana pitääksesi liikkeen yhdellä akselilla.
Napauta vetäessäsi [[X]] tai [[Y]], niin siirto pysyy sillä akselilla, kunnes päästät irti; sama näppäin uudelleen vapauttaa sen.
Pyöritä hiiren rullaa vetäessäsi, niin vedettävä siirtyy askeleen pidemmälle vedon suuntaan; rullan lisäys säilyy, kunnes päästät irti.
:::

::: Valinnan ympärillä oleva kehys
Vedä kulmakahvasta muuttaaksesi leveyttä ja korkeutta yhdessä; pidä [[Shift]] painettuna säilyttääksesi mittasuhteet ja [[Alt]] muuttaaksesi kokoa keskikohdan ympäri (voidaan yhdistää [[Shift]]-näppäimeen).
Vedä sivukahvasta muuttaaksesi kokoa vain yhteen suuntaan ([[Alt]]-näppäimellä symmetrisesti keskikohdan ympäri).
Napsauta leveys- tai korkeuskenttää kirjoittaaksesi uuden mitan, myös laskutoimituksena (”60+12,5”) tai prosentteina (”150%”).
Vedä kulmien ulkopuolella olevista kaarevista nuolista kääntääksesi koko valintaa keskikohtansa ympäri.
=> Osoittimen yläpuolella oleva luku näyttää kulman; kun [[Shift]] on painettuna, kierto etenee 15° askelin.
=> Kääntäessä näkyviin tulee rengas: kun osoitin on sen sisällä, kierto kohdistuu 22,5° askelin, ja ulkopuolella kokonaisina asteina ruudukosta riippumatta.
[[R]] kääntää kokonaista suljettua ääriviivaa 45° jokaisella painalluksella.
Pyöritä hiiren rullaa pitäessäsi kahvasta kiinni, niin valinta kasvaa tai pienenee askeleen tai kääntyy askeleen pidemmälle. Käännettäessä yksi pykälä on 0,1°, tai 0,01° kun [[Ctrl]] on pohjassa, joten asteen murto-osatkin onnistuvat.
:::

::: Luonnoksen yläpuolella oleva palkki
Asetus {{ui:sketch.keepProportions}} säilyttää mittasuhteet ilman [[Shift]]-näppäintä: kulma- ja sivukahvat venyttävät tällöin molempiin suuntiin samassa suhteessa, ja syötetty leveys tai korkeus muuttaa myös toista mittaa.
=> layerling muistaa valinnan.
X- ja Y-kentät näyttävät, missä valinnan keskikohta sijaitsee työtilan yksikössä luonnoksen origosta mitattuna. Kirjoita arvo siirtääksesi valinnan siihen – esimerkiksi kun reikä halutaan täsmälleen 12 mm päähän keskikohdasta. Y kasvaa ylöspäin, kuten 3D-muokkaimessa.
Kun kaksi tai useampi ääriviiva on valittuna, palkki tasaa ne kaikkien yhteisen kehyksen mukaan: vasemmalle, keskelle tai oikealle sekä ylös, keskelle tai alas.
=> Kukin ääriviiva liikkuu kokonaisuutena ja säilyttää muotonsa; molempiin suuntiin keskitettyinä kahdesta ympyrästä muodostuu rengas.
:::

::: Ääriviivan lukitseminen | [[Ctrl]]+[[L]]
Napsauta palkissa {{ui:sketch.lockOutline}} lukitaksesi valitun ääriviivan, samoin kuin lukittu kappale 3D-muokkaimessa.
=> Sitä ei voi enää siirtää, muuttaa kooltaan, kääntää eikä muokata. Sen viivat haalenevat, pisteet muuttuvat harmaiksi ja kehyksen kahvat muuttuvat harmaiksi eivätkä enää reagoi.
=> Uusia viivoja voi silti aloittaa sen kulmapisteistä.
=> Kun ääriviivoja tasataan, lukittu ääriviiva pysyy paikallaan ja muut tasataan siihen.
Vapauta se napsauttamalla sen kulmassa olevaa riippulukkoa sen ollessa valittuna tai napsauttamalla {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Lisää pisteitä viivalle tai poistaa pisteitä pitäen ääriviivan suljettuna.
Napsauta viivaosuutta lisätäksesi siihen pisteen.
=> Työkalu pysyy valittuna, joten voit lisätä useita pisteitä peräkkäin.
Kun työkalu {{ui:sketch.select}} on käytössä, myös viivan kaksoisnapsautus lisää siihen pisteen.
Napsauta pistettä poistaaksesi sen.
=> layerling yhdistää sen kaksi naapuripistettä, joten ääriviiva pysyy suljettuna.
=> Risteyskohdassa – esimerkiksi kun viiva leikkaa ympyrän – suoraan jatkuvat puolet liittyvät toisiinsa: kaari kaareen ja viiva viivaan, joten ympyrä pysyy pyöreänä.
:::

::: icon=erase {{ui:sketch.erase}}
= Poistaa pisteitä, viivoja tai yksittäisiä kaaren osia napsauttamalla tai vetämällä.
Napsauta pistettä tai viivaa poistaaksesi sen.
Vedä valintaruutu usean kohteen yli poistaaksesi kaiken sen sisällä olevan.
Kun jotakin on valittuna, painike pyyhkii valinnan pois.
Jos haluat poistaa ympyrästä vain yhden pätkän – esimerkiksi pyöristettyä kulmaa varten – napsauta juuri kyseistä kahden pisteen välistä kaaren osaa.
=> Loppuosa jää jäljelle.
:::

::: Raon sulkeminen
Vedä toinen avoin pää toisen päälle, esimerkiksi kun olet pyyhkinyt yhden sivun kuusikulmiosta.
=> Se napsahtaa kiinni ja päistä tulee yksi piste, jolloin ääriviiva on taas suljettu.
:::

::: icon=image {{ui:sketch.addImage}}
= Asettaa mallikuvan luonnoksen alle piirtämistä varten.
Aseta luonnoksen alle mallikuva jäljentämistä varten, katso [Kuva mallipohjana](#a-picture-as-template).
:::

### Leikepöytä ja historia

::: Kopioi, liitä, monista, poista
Toiminnot {{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} ja {{ui:editor.tool.delete}} toimivat valituille pisteille, viivoille ja kuville samaan tapaan kuin 3D-muokkaimessa; [[Ctrl]]+[[X]] leikkaa.
=> Liitetty ja monistettu geometria asettuu alkuperäisen viereen vähintään 10 mm välin päähän, kohdistusruudukon täysin askelin, vapaaseen kohtaan, jossa se ei kosketa olemassa olevia viivoja, joten se ei koskaan liity jo piirrettyyn muotoon.
=> Se pysyy valittuna, joten voit vetää sen heti paikalleen.
=> Kun haluat sijoittaa kopion haluamaasi kohtaan, valitse useita osia (tai mallikuva), pidä [[Alt]] (Macissa [[Option]]) painettuna ja vedä jotakin niiden viivaa, niiden kehyksen sisältä tai kuvaa. Yksittäinen valittu viiva sen sijaan taipuu tällä vedolla.
=> Jos painat sen jälkeen [[Ctrl]]+[[D]], seuraava kopio jatkaa saman matkan samaan suuntaan, kuten 3D-editorissa: yksi veto ja muutama painallus tekee kokonaisen rivin. Sama koskee kopiota, jota siirsit monistamisen jälkeen. Tällaiset kopiot saavat myös koskettaa tai leikata muita viivoja. Heti kun valitset jotain muuta tai käännät kopiota tai muutat sen kokoa, seuraava menee taas vapaaseen kohtaan.
Painikkeet {{ui:sketch.undo}} ja {{ui:sketch.redo}} siirtyvät askeleen taakse- ja eteenpäin.
:::

### Muistiinpanot

::: {{ui:editor.tool.note}} | [[N]]
Napsauta {{ui:editor.tool.note}} kohdassa {{ui:sketch.viewControls}} ja napsauta sitten kohtaa, johon muistiinpano tulee – minne tahansa, myös viivan päälle.
Siirrä sitä vetämällä nastaa; nastan napsautus taittaa kortin piiloon.
=> Luonnoksen muistiinpanot kuuluvat sen kappaleeseen: 3D-näkymässä ne ovat pursotetun tai pyyhkäistyn kappaleen päällä sekä pyöräytetyn kappaleen piirretyn profiilin päällä, ja ne liikkuvat kappaleen mukana.
=> Kun avaat luonnoksen uudelleen, kaikki kappaleen muistiinpanot näkyvät, myös 3D-näkymässä lisätyt.
Toiminto {{ui:sketch.undo}} peruu muistiinpanon samoin kuin viivan, ja {{ui:sketch.cancel}} hylkää muistiinpanoihin tehdyt muutokset.
> Lisätietoja on luvussa [Mittaaminen ja muistiinpanot](chapter:measuring-and-notes).
:::

### Näkymä ja mitat

::: Näkymän liikuttaminen
Vieritä näkymää hiiren keskipainikkeella tai pitämällä [[Shift]] tai [[Ctrl]] painettuna ja vetämällä hiiren oikealla painikkeella, kuten 3D-muokkaimessa. Näkymä liikkuu myös, kun vedät vasemmalla painikkeella [[Ctrl]] painettuna.
Jos keskipainiketta ei ole – esimerkiksi kannettavan kosketuslevyllä – asetus {{ui:camera.showScrollbars}} palkissa {{ui:camera.controls}} tuo luonnokseen samat kaksi vierityspalkkia kuin 3D-muokkaimessa: toisen alareunaan ja toisen oikeaan reunaan.
Kun mitään ei ole valittuna, myös [[Ctrl]] yhdessä nuolinäppäinten kanssa liikuttaa näkymää: kymmenesosan näkymästä yhdellä painalluksella, ja puolet näkymästä myös [[Shift]] painettuna; luonnos liikkuu nuolten osoittamaan suuntaan.
[[Home]] näyttää jälleen koko työtason, [[F]] tarkentaa valintaan (kun mitään ei ole valittuna, se tekee saman kuin [[Home]]) ja [[+]] sekä [[−]] lähentävät ja loitontavat, kuten 3D-muokkaimessa.
Kun mitään ei ole valittuna, kaksoisnapsauta tyhjää kohtaa liu'uttaaksesi sen näkymän keskelle.
> Asetuksista löytyvä {{ui:workspace.doubleClickCentersView}} poistaa kaksoisnapsautuksen käytöstä.
:::

= {{ui:sketch.showMeasurements}} piilottaa ja näyttää viivojen pituudet, kulmat ja pisteiden koordinaatit luonnoksessa.

::: Mitat
Napsauta viivaa tai pistettä.
=> Luonnos näyttää viivan pituuden – tai pisteen kohdalla siinä kohtaavien viivojen pituudet.
Vasemman reunan näkymäpalkin painike {{ui:sketch.showMeasurements}} piilottaa ja näyttää nämä mitat silloin, kun ne ovat tiellä, esimerkiksi kaaria muotoiltaessa. Kun osoitin lepää pisteen päällä, pieni lappu sen vieressä näyttää pisteen X- ja Y-koordinaatit työtilan yksikössä luonnoksen origosta mitattuna ja seuraa pistettä sitä vedettäessä; sama painike piilottaa myös tämän lapun.
Vasemman reunan näkymäpalkin työkalu {{ui:camera.tapeTools}} mittaa kahden pisteen välisen etäisyyden; se toimii edelleen myös mittojen ollessa piilotettuina.
:::

![L-muotoinen ääriviiva. Valitussa kulmapisteessä ylhäällä vasemmalla näkyvät kahden viivan pituudet millimetreinä ja niiden välinen kulma asteina.](shot:sketch-outline)

::: Pituuden kirjoittaminen
Napsauta suoran viivan mittakenttää ja kirjoita pituus.
[[Enter]] hyväksyy mitan, [[Esc]] peruuttaa.
=> Viiva säilyttää suuntansa, sen alkupiste pysyy paikallaan ja toisessa päässä olevat viivat seuraavat mukana. Jos jompikumpi päätepiste on valittuna, kyseinen pää liikkuu.
[[Alt]]+[[Enter]] kasvattaa viivaa sen sijaan molempiin suuntiin keskikohdastaan.
=> Kaarilla mittakenttä näyttää vain pituuden.
:::

## Viivat numeroilla

Kun olet asettanut ensimmäisen pisteen työkalulla {{ui:sketch.line}} tai {{ui:sketch.smooth}}, kirjoita suoraan numero: viivan viereen avautuu kaksi kenttää, {{ui:sketch.typedLength}} työtilan yksikössä ja {{ui:sketch.typedAngle}} asteina. [[<]] tai [[Tab]] siirtyy kulmaan, joten ”50<30” tekee 50 mm pitkän viivan 30° kulmaan, kuten AutoCADissa. [[Enter]] asettaa pisteen, ja voit heti kirjoittaa seuraavan viivan; [[Esc]] sulkee kentät päättämättä viivaketjua.

Kulma lasketaan vastapäivään oikealta: 0° oikealle, 90° ylös, 180° vasemmalle ja 270° alas. Jos jätät sen tyhjäksi, viiva seuraa osoitinta, jolloin annat vain pituuden ja näytät suunnan hiirellä. Laskutoimitukset, kuten ”40+12,5”, toimivat molemmissa kentissä. Jos piste osuisi liian kauas tulostusalustan ulkopuolelle, kenttä ilmoittaa siitä ja odottaa toista arvoa.

## Suoran sivun taivuttaminen

Valitse suora viiva ja napsauta esiin tulevassa palkissa {{ui:sketch.curveLine}}: sivu kaartuu käyräksi kuten Tinkercadissa ja näyttää kaksi kahvaansa. Muotoile kaarta vetämällä kahvoista; mitä kauemmas kahvan vedät, sitä voimakkaammin viiva kaartuu. Osoittimen alla kahva muuttuu oranssiksi, ja se ottaa vastaan myös hieman viereen osuneen napsautuksen, jottei alla oleva mallikuva siirry vahingossa. Painike {{ui:sketch.straightenLine}} tekee sivusta taas suoran. Valitun pisteen voi pyöristää toiminnolla {{ui:sketch.smooth}}: se saa omat kahvansa ja sen vieressä olevat viivat muuttuvat kaariksi. Kun valittuna on vähintään kolme pistettä, palkin toiminto {{ui:sketch.curveThroughPoints}} piirtää yhden yhtenäisen kaaren ensimmäisestä pisteestä viimeiseen kaikkien väliin jäävien pisteiden kautta samaan tapaan kuin työkalu {{ui:sketch.smooth}}; kahden päätepisteen ulkopuoliset viivat pysyvät ennallaan. Muissa ohjelmissa tätä kutsutaan nimellä ”Fit curve” tai ”Fit point spline”. Näillä kahdella on selvä ero: {{ui:sketch.curveLine}} taivuttaa jokaisen valitun sivun erikseen ja säilyttää kulmat niiden välissä esimerkiksi yhden sivun kaarta varten; {{ui:sketch.curveThroughPoints}} kuljettaa yhden käyrän pisteiden läpi jättämättä kulmia, mikä sopii jäljitetyn sahalaitaisen reunan tasoittamiseen. Napsauta kahvaa, niin se korostuu: nuolinäppäimet siirtävät sitä tällöin yhden ruudukkoaskeleen verran ja yhdessä näppäimen [[Shift]] kanssa suuremman askeleen, joten saat kaaren asetettua tarkasti. Palkin {{ui:sketch.flipCurve}} siirtää käyrän sivun kaaren toiselle puolelle päätepisteiden välistä suoraa, jos se pullistuu väärään suuntaan. {{ui:sketch.splitHandles}} erottaa valitun kaarevan pisteen tai useiden valittujen pisteiden ja viivojen kahvat kerralla yhdessä kumousaskeleessa muotoa muuttamatta; terävät kulmat ilman kahvoja ja lukitut pisteet jätetään koskemattomiksi.

Piste näyttää lajinsa muodollaan: **ympyrä** on pehmeä piste, **neliö** on piste, jonka kahvat liikkuvat erikseen (jaetut kahvat) ja **vinoneliö** on kulma ilman kahvoja.

Kun {{ui:sketch.select}} on valittuna, [[Alt]] ja napsautus pisteessä muuttaa kulman tasaiseksi pisteeksi ja tasaisen tai erotetun pisteen takaisin kulmaksi. Pidä [[Alt]] painettuna, kun tartut kahvaan: kahvat erotetaan ja vain se puoli liikkuu. [[8]] erottaa valittujen tasaisten pisteiden kahvat.

Kun {{ui:sketch.select}} on valittuna, pidä [[Alt]] painettuna ja vedä mistä tahansa viivan kohdalta taivuttaaksesi suoran sivun suoraan kaareksi tai muokataksesi kaarta reaaliaikaisella esikatselulla; päätepisteet pysyvät paikallaan ja kahvat säätyvät automaattisesti (tasaisissa pisteissä vastakkaiset kahvat pysyvät samalla linjalla). Vapautus tallentuu yhtenä kumousaskeleena, [[Esc]] peruuttaa vedon, ja tavallinen veto siirtää viivaa edelleen.

Arvot voi myös kirjoittaa suoraan. Valitun pisteen kohdalla palkissa näkyvät kentät {{ui:sketch.selectionX}} ja {{ui:sketch.selectionY}}: pisteen sijainti työtilan yksikössä luonnoksen origosta mitattuna, ja Y kasvaa ylöspäin. Napsauta kahvaa, niin palkissa näkyvät niiden sijaan kentät {{ui:sketch.handleX}} ja {{ui:sketch.handleY}}: kahvan sijainti omasta pisteestään mitattuna. Pehmeässä pisteessä vastakkainen kahva kääntyy mukana. Anna toisen puolen vastaavalle kahvalle sama Y ja vastakkaismerkkinen X, niin kaaresta tulee täysin peilattu; toiminto {{ui:sketch.mirror}} peilaa koko puoliskon kerralla.

Jos haluat kohdistaa kaksi suoraa viivaa toisiinsa, valitse käännettävä viiva ja napsauta palkissa {{ui:sketch.makeParallel}} tai {{ui:sketch.makePerpendicular}}, ja napsauta sitten toista viivaa. Valittu viiva kääntyy toisen päätepisteensä ympäri, kunnes se on yhdensuuntainen tai suorassa kulmassa toiseen viivaan nähden lähtökulmasta riippumatta, ja säilyttää pituutensa; toinen viiva pysyy paikallaan. Suljetun ääriviivan suoralla sivulla koko muoto kääntyy kyseisen pään ympäri, jotta sen muoto säilyy, ellei toinen viiva ole saman muodon sivu: silloin vain valittu sivu kääntyy. Jos viivat kohtaavat kulmassa, se kääntyy kyseisen kulman ympäri. Tämä on kertaluonteinen vaihe: mitään ei jää linkitetyksi, joten kumpaakin viivaa voi siirtää jälkikäteen.

![L-muotoisen ääriviivan alasivu taivutettuna kaareksi, ja sen molemmat kahvat päissä.](shot:sketch-curve)

## Kulmien lukeminen ja syöttäminen

Napsauta kulmapistettä, jossa **kaksi suoraa viivaa** kohtaa: pituuksien lisäksi layerling näyttää niiden välisen **kulman** asteina pienen kaaren kera. Suljetussa ääriviivassa se on muodon sisäpuolinen kulma, joten sisäänpäin kääntyvä lovi näyttää yli 180°. Napsauta arvoa ja kirjoita uusi kulma. Toinen viivoista kääntyy kulman ympäri säilyttäen pituutensa, ja toinen pysyy paikallaan. Kääntyvä viiva piirretään katkoviivana; [[Tab]] vaihtaa toiseen viivaan, [[Enter]] hyväksyy ja [[Esc]] peruuttaa. Käännetyn viivan toisessa päässä kiinni olevat osat liikkuvat mukana.

Lukittu piste pysyy paikallaan, ja syötetty arvo toimii sen ehdoilla: pituus siirtää viivan vapaata päätä, ja kulma kääntää sitä viivaa, jonka toinen pää on vapaa. Myös yksittäisen pisteen voi lukita: valitse se ja paina [[Ctrl]]+[[L]]. Näin voit tehdä ääriviivasta tarkan kulma kulmalta: lukitse kulma, kirjoita seuraavan viivan pituus ja kulma, lukitse sen päätepiste ja jatka eteenpäin.

Pisteen siirtäminen muuttaa kolmea kulmaa: itse pisteessä sekä sen viivojen toisissa päissä olevissa kahdessa naapurikulmassa. Siksi layerling näyttää myös ne kaksi, ja jokaista voi napsauttaa ja muokata kirjoittamalla. Näin voit asettaa esimerkiksi vasemman alakulman arvoon 75,5° samalla, kun ylhäällä vasemmalla oleva ja sen vuoksi siirtyvä piste on valittuna. Täälläkin voi laskea, esim. ”90-14,5”.

Kulmassa ei näy astelukua, jos siihen liittyy kaari tai jos siinä kohtaa useampi kuin kaksi viivaa. Vasemman reunan näkymäpalkin painike {{ui:sketch.showMeasurements}} piilottaa kulman yhdessä pituuksien kanssa.

## Kulmien pyöristäminen ja viistäminen

= {{ui:sketch.chamferCorner}}: viistää ääriviivan kulman vinoon.
= {{ui:sketch.filletCorner}}: pyöristää ääriviivan kulman asetetulla säteellä.

Napsauta kulmapistettä ja valitse {{ui:sketch.filletCorner}} tai {{ui:sketch.chamferCorner}}. Näkyviin tulee pieni kenttä arvolle {{ui:sketch.filletRadius}} tai {{ui:sketch.chamferDistance}}. Syötä mitta ja vahvista valintamerkillä. Tämä toimii kahden suoran viivan välisissä kulmissa. Kentässä on valmiina viimeksi käytetty mitta, pyöristykselle ja viisteelle erikseen, joten seuraava kulma saa saman napsautuksella ja [[Enter]]-näppäimellä.

Useamman kulman käsittely kerralla onnistuu myös: valitse ne pitämällä [[Shift]] painettuna ja napsauttamalla jokaista, tai vedä kehys niiden ympärille, ja valitse esiin tulevasta palkista {{ui:sketch.filletCorner}} tai {{ui:sketch.chamferCorner}}. Kaikki saavat saman säteen tai etäisyyden. Jos kahdella valitulla kulmalla on yhteinen sivu, kumpikin käyttää siitä enintään 45 %, joten joka kulmasta pyöristetty suorakulmio tulee tasainen kaikista kulmistaan. Pisteet, jotka eivät ole kahden suoran välinen kulma, jätetään väliin, ja ilmoitus kertoo kuinka monta. Koko muodon ympärille vedetty kehys – tai napsautus sen sisäpuolella – valitsee sen kulmat ja viivat yhdessä, ja palkki tarjoaa tällöin kulmatyökalujen rinnalla kaikille valituille viivoille toiminnot {{ui:sketch.curveLine}} ja {{ui:sketch.straightenLine}}.

![Vasemman yläkulman kulma pyöristetään 12 mm säteellä.](shot:sketch-fillet)

## Peilaus

= Peilaa kopion valituista pisteistä ja viivoista pysty- tai vaaka-akselin tai suoran viivan yli.

Valitse pisteet ja viivat (napsauta, pidä [[Shift]] painettuna ja napsauta, tai vedä kehys niiden ympärille) ja napsauta palkissa {{ui:sketch.mirror}}. Valitse sitten akseli: {{ui:sketch.mirrorLeftRight}} peilaa alustan keskikohdan läpi kulkevan pystyakselin suhteen, {{ui:sketch.mirrorTopBottom}} vaaka-akselin suhteen ja {{ui:sketch.mirrorAcrossLine}} peilaa luonnoksen suoran viivan yli, jota napsautat seuraavaksi. Kopio lisätään toiselle puolelle ja alkuperäinen jää paikalleen; mikään ei ole linkitettyä, joten voit muokata kumpaakin erikseen. Akselilla olevat pisteet yhdistyvät, joten puolikas ääriviiva, jonka molemmat päät osuvat akselille, muuttuu yhdeksi suljetuksi ääriviivaksi: piirrä puolikas kulmakannake, valitse se, peilaa se ja tee siitä kappale. Apuviiva toimii hyvin akselina. [[Esc]] peruuttaa.

## Apuviivat

Apuviiva auttaa asettamaan pisteitä muuttumatta osaksi kappaletta. Se piirretään katkoviivana eikä se koskaan kuulu ääriviivaan: voit vetää sen niin kauas muodon ulkopuolelle kuin haluat ilman, että kappale kasvaa.

- Ota ryhmässä {{ui:sketch.group.draw}} käyttöön {{ui:sketch.construction}} ([[6]]). Uudet viivat – myös mitoilla syötetyt – ovat silloin apuviivoja. Sama painike vaihtaa takaisin tavallisiin viivoihin.
- Jo piirtämäsi viiva muuttuu apuviivaksi, kun napsautat sitä ja valitset {{ui:sketch.makeConstruction}}. Painike {{ui:sketch.makeSolid}} muuttaa sen taas tavalliseksi viivaksi. Tämä toimii myös usealle valitulle viivalle tai koko valitulle muodolle (vedä kehys tai paina [[Ctrl]]+[[A]]): yksi napsautus muuntaa kaikki valitut viivat yhdellä kumoamisaskeleella. Jos piirrät tavallisen viivan apuviivan päästä päähän, se korvaa apuviivan.
- Uudet pisteet tarttuvat apuviivan ja toisen viivan leikkauskohtaan – sininen rengas näyttää sen – sekä apuviivan päihin. Näin asetat kulman keskikohtaan, tietylle etäisyydelle reunasta tai leikkauspisteeseen laskematta.
- Uudet pisteet tarttuvat myös luonnoksen jokaisen suoran viivan keskikohtaan, jokaisen ympyrän ja pyöristetyn kulman keskipisteeseen sekä alla näkyvän laatikon sivujen keskikohtiin. Vedettävä piste jättää huomiotta omien viivojensa keskikohdan.
- Vetämäsi valinta tarttuu keskikohdastaan ja omista pisteistään: ne osuvat muiden viivojen päihin, kulmiin ja keskikohtiin, ympyröiden ja muiden suljettujen ääriviivojen keskipisteisiin, apuviivojen leikkauskohtiin sekä alla olevan kappaleen kulmiin; sininen rengas näyttää kohdan. Myös valikosta {{ui:sketch.addShape}} asetettu tai vedetty muoto asettuu keskikohdaltaan näihin pisteisiin. Pidä [[Alt]] painettuna noudattaaksesi vain ruudukkoa.
- Ryhmässä {{ui:sketch.group.draw}} oleva {{ui:sketch.fromMiddle}} ([[7]]) piirtää viivan sen keskeltä: napsauta ensin keskikohtaa ja sitten päätä, niin viiva jatkuu saman verran toiselle puolelle. Keskikohdasta tulee oma pisteensä. Napsauta painiketta uudelleen piirtääksesi taas tavallisia viivoja.
- Apuviiva ei katkaise ääriviivaa kohdassa, jossa se leikkaa sen. Pyöräytyksessä se saa sijaita myös akselin oikealla puolella.

## Kappaleen tekeminen luonnoksesta

Pursotuksessa voit asettaa kentän {{ui:sketch.extrudeHeight}} jo etukäteen yläpalkissa (oletuksena 10 mm; olemassa olevaa kappaletta muokattaessa siinä on sen nykyinen korkeus). Napsauta {{ui:sketch.finishSketch}}. Ääriviiva seisoo nyt kappaleena työtasolla. Sen asetuksista muutat korkeuden, värin ja kaiken muun kuten millä tahansa muulla muodolla. Kun muutat sen kokoa, layerling rakentaa sen hetken kuluttua uudelleen luonnoksesta, ja luonnos kasvaa mukana. Näin se pysyy tarkkana kappaleena, johon voi tehdä viisteitä ja pyöristyksiä, ja seuraavalla muokkauskerralla luonnos on samassa koossa kuin kappale.
Jos luonnoksessa ei ole mitään, {{ui:sketch.finishSketch}} vain sulkee sen samoin kuin {{ui:sketch.cancel}}. Jos avasit kappaleen luonnoksen ja poistit siitä kaiken, {{ui:sketch.finishSketch}} poistaa kappaleen; Kumoa palauttaa sen. Jos ääriviiva ei ole suljettu, ilmoitus kertoo siitä ja avoimet päät ympäröidään punaisella renkaalla, kunnes muutat luonnosta.

Useat ääriviivat samassa luonnoksessa muodostavat yhden kappaleen; {{ui:editor.tool.ungroup}} tai {{ui:inspector.separateParts}} tekee jokaisesta ääriviivasta oman kappaleensa. Tämä kannattaa tehdä ennen reunojen pyöristämistä, jotta jokainen osa säilyttää oman luonnoksensa.

Jokaisen suljetun ääriviivan on oltava yksiselitteinen. Jos kolme tai useampi viiva kohtaa niin, että reitti jää tulkinnanvaraiseksi – esimerkiksi suorakulmion kaksi kulmaa on yhdistetty toista kautta – {{ui:sketch.finishSketch}} ei rakenna mitään: kyseiset pisteet ympäröidään punaisella, kunnes poistat ylimääräiset viivat. Kaksi ääriviivaa, joilla on vain yksi yhteinen piste, ovat kunnossa. Suljettuun ääriviivaan kuulumattomat viivat, kuten yli työntyvä pää, eivät tule osaksi kappaletta, ja ilmoitus kertoo niiden määrän. Pituudeton sivu, joka jää pisteen vetämisestä naapurinsa päälle, poistuu automaattisesti.

= {{ui:sketch.showPartEdges}} vaihtaa muiden kappaleiden kaikkien reunojen näyttämisen luonnostasolla, vain haaleiden ääriviivojen tai piilottamisen välillä.

Jos työtaso on kappaleen kyljellä, piirrät siitä suunnasta, josta katsot kyseistä sivua: ylhäällä luonnoksessa on ylhäällä myös valmiissa kappaleessa. Kappaleen haalea ääriviiva luonnosnäkymässä näyttää, missä se sijaitsee. Jos työtaso leikkaa kappaleen läpi, luonnosnäkymä näyttää sen sijaan kyseisen leikkauksen ääriviivan, joten ontto kappale näkyy renkaana ja voit kohdistaa luonnoksen sen seinämiin. Lähelle näiden ääriviivojen kulmaa asettamasi tai vetämäsi piste tarttuu tarkalleen siihen; pieni sininen rengas näyttää sen. Näin tuot muiden kappaleiden särmiä luonnokseen, vaikka työtaso ei olisikaan täsmälleen niiden kohdalla. Jos haluat piirtää olemassa olevien osien reunoja pitkin, ota käyttöön asetus {{ui:sketch.showPartEdges}} (tasopainike vasemman reunan näkymäpainikkeissa): tällöin kaikki kappaleiden särmät piirretään luonnostasolle ohuina ja haaleina aivan kuin katsoisit niiden läpi, millä korkeudella ne sitten ovatkin. Pystysuorassa oleva taso – esimerkiksi etupinnalle asetettu – näyttää näin etunäkymän. Valinta säilyy selaimessa.
Näkymäpalkin tasopainikkeella on kolme tilaa: osat kaikkine särmineen, vain niiden haaleat ääriviivat tai jätettynä kokonaan pois silloin, kun ne vain ovat tiellä; pois jätettyihin osiin pisteet eivät tartu. Piste, jonka piirrät tai vedät lähelle toisen luonnospisteen korkeutta tai sivua, tasautuu siihen ja sininen katkoviiva näyttää sen; [[Alt]] pitää pisteen pelkästään ruudukolla. Napsautus valinnan kehyksen sisällä – osumatta mihinkään sen viivaan – vapauttaa valinnan, joten sinun ei tarvitse loitontaa tyhjän kohdan löytämiseksi.

![Ääriviivasta on tullut kappale. Kulma on pyöristetty.](shot:sketch-result)

Toiminnolla {{ui:inspector.editSketch}} voit palata luonnokseen milloin tahansa muokkaamaan sitä. Kappaleen kaksoisnapsautus tekee saman kuin Tinkercadissa (lukittu kappale pysyy suljettuna); asetuksissa oleva {{ui:workspace.doubleClickOpensSketch}} kytkee tämän pois päältä. Jos viimeistelet luonnoksen muuttamatta mitään, kappale pysyy ennallaan. Muuten se rakennetaan uudelleen uusilla särmillä. Sen pyöristykset ja viisteet asetetaan uudelleen niihin särmiin, jotka ovat entisillä paikoillaan, kunhan uudessa kappaleessa on yhtä monta särmää kuin vanhassa – esimerkiksi kun pistettä on siirretty tai sivua pidennetty. Jos kulmia on yksi enemmän tai vähemmän, ne jätetään pois ja ilmoitus kertoo kuinka monta; ontoksi teko, siirtymä tai poistetut pinnat katoavat aina, ja niiden mukana myös tällaisen kappaleen pyöristykset ja viisteet. Kumoa palauttaa kaiken. 3D-muokkaimessa kääntämäsi tai siirtämäsi kappale avautuu siinä kohtaa tulostusalustaa missä se seisoo, niin käännettynä kuin sen siellä näet ja alustan ruudukolla; vain kallistettu tai peilattu kappale avautuu omassa kehyksessään.

Useita ääriviivoja sisältävä luonnos muodostaa yhden kappaleen, ja päällekkäiset ääriviivat sulautuvat siinä yhteen. Jos haluat kunkin ääriviivan erilleen, valitse kappale ja napsauta {{ui:inspector.separateParts}}: jokaisesta ulkoääriviivasta tulee oma kappaleensa sisällä olevine reikineen, ja se säilyttää kappaleen korkeuden, värin ja paikan. Jokaisella osalla on oma muokattava luonnoksensa apuviivoineen, joten voit nostaa tai laskea osia yksi kerrallaan ja yhdistää tai leikata niitä jälkikäteen. Särmäkäsittelyt estävät tämän: tällöin kappale irrotetaan verkkona.

**Toisenlainen kappale samasta luonnoksesta:** luonnoksen yläreunan tunnus kertoo, mitä siitä tehdään: {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} tai {{ui:sketch.modeBadgeSweep}}. Napsauta sitä ja valitse toinen, myös muokatessasi olemassa olevaa kappaletta: tuotu SVG, joka tulee pursotettuna, muuttuu maljakoksi tai nupiksi, kun vaihdat tilaksi {{ui:sketch.modeBadgeRevolve}}. Akselin yli ulottuva ääriviiva siirtyy vasemmalle, kunnes sen oikea reuna on akselilla, joten SVG:n puolikas poikkileikkaus pyörähtää suoran sivunsa ympäri; [[Ctrl]]+[[Z]] peruu siirron. Kun viimeistelet, uusi kappale ottaa vanhan paikan, nimen ja värin, ja sen alaosa jää samalle korkeudelle. Särmäkäsittelyt poistuvat.

### Pyöräytys

Pyöräytyksessä piirrät puolet poikkileikkauksesta **luonnoksessa näkyvän akselin vasemmalle puolelle**. Sen vieressä näet pyöräytyksen 3D-esikatselun. Se näyttää heti, miltä kappale tulee näyttämään. Voit pyörittää, siirtää ja zoomata sitä hiirellä; oikeassa yläkulmassa oleva pieni painike tai esikatselun kaksoisnapsautus palauttaa alkunäkymän. Ääriviivan on oltava suljettu, tai voit rakentaa avoimen viivan viivapaksuutena, katso jäljempänä. Napsauta lopuksi {{ui:sketch.finishRevolve}}. Suunnitelman muut kappaleet näkyvät edestäpäin samassa näkymässä kuin profiili, ja akseli seisoo keskellä: piirrä profiili niiden viereen tai yläpuolelle. Kappale seisoo siinä mihin sen piirsit, ja luonnoksen keskellä kulkeva vaakaviiva on maanpinta: sen yläpuolelle piirretty profiili tuottaa korkeammalla seisovan kappaleen, ja sen alin piste on kappaleen pohja. Jos haluat suuremman säteen, siirrä profiilia kauemmas akselista, tarvittaessa tulostusalustan reunan yli: alusta kasvaa luonnoksen mukana, sen ruudukko seuraa kun päästät irti, ja miinuspainike loitontaa kunnes kaikki mahtuu näkyviin.

Pyöräytetty kappale on tarkka kappale aivan kuten pursotettukin: siihen voi tehdä viisteitä ja pyöristyksiä, ja sen voi tehdä ontoksi esimerkiksi mukia tai maljakkoa varten. Vanhemmalla layerlingillä pyöräytetty kappale on verkko; avaa se toiminnolla {{ui:inspector.editSketch}} ja viimeistele uudelleen muuttaaksesi sen tarkaksi. Akselin yli ulottuvaa profiilia ei voi rakentaa tarkkana, vaan siitä tulee verkko kuten ennenkin. Kun skaalaat pyöräytettyä kappaletta 3D-editorissa ympäriinsä tai korkeussuunnassa, sen luonnos saa uuden koon: profiili skaalataan akselin poikki ja korkeussuunnassa jalastaan lähtien, joten kappale pysyy tekemäsi kokoisena, kun muokkaat luonnosta uudelleen. Skaalaus, jota profiili ei voi seurata, esimerkiksi soikea, häviää, kun muutat luonnosta ja viimeistelet sen; ilmoitus kertoo siitä, kun avaat luonnoksen.

**Sileämmät pyöreät pinnat: {{ui:prop.revolveSmoothness}}.** Tarkka pyöräytetty kappale jaetaan näkymää, vientiä ja tulostusta varten pieniin tasaisiin tahkoihin, ja suuressa ruukussa ne voivat erottua tulosteessa. Valitse kappale ja aseta ominaisuuspaneelissa {{ui:prop.revolveSmoothness}} arvoon {{ui:prop.revolveSmoothnessFine}} tai {{ui:prop.revolveSmoothnessExtraFine}}: pyöreät pinnat jaetaan tiheämmin, mikä lisää kolmioiden määrää ja hidastaa suunnitelmaa. Kierukassa tai verkkopyöräytyksessä käytetään tähän sen sijaan asetusta {{ui:prop.sides}}.

**Yksi jatkuva säie: {{ui:prop.pitch}}.** Pyöräytys kiertää ääriviivansa suljetuiksi renkaiksi. Valitse pyöräytetty kappale ja anna ominaisuuspaneelissa asetukselle {{ui:prop.pitch}} nollaa suurempi arvo – matka, jonka se nousee kierrosta kohden – jolloin ääriviiva kiertyy sen sijaan kierukaksi: yhdeksi jatkuvaksi säikeeksi, kuten filamentti kelalla tai jousikierukka. Asetus {{ui:prop.sweep}} muuttuu tällöin asetukseksi {{ui:prop.turns}}, enintään 200; negatiivinen luku kiertyy vasenkätisesti. Ääriviivan korkeutta tiheämmät kierrokset sulautuvat yhdeksi kappaleeksi, joten umpinainen ydin tiheällä nousulla toimii myös. Kierukka rakennetaan verkkona, joten pyöristys, viiste ja ontoksi teko eivät toimi siinä; pidä asetus {{ui:prop.sides}} pienenä, kun kierroksia on paljon. Nousu 0 tekee jälleen renkaita.

## Pyyhkäisy polkua pitkin

Toiminto {{ui:sketch.sweep}} vetää ääriviivaa polkua pitkin: kulman kiertävä kaapelikanava, suojaputki, hihnan suoja tai kuusikulmion ympärillä kulkeva rengas. Se sijaitsee painikkeiden {{ui:sketch.extrude}} ja {{ui:sketch.revolve}} vieressä ryhmässä {{ui:sketch.group.create}}.

Piirrät samalle arkille kaksi asiaa:

- **Poikkileikkaus** suljettuna ääriviivana kuten tavallisesti. Piirrä se sellaisena kuin näkisit sen katsoessasi polkua pitkin sen alusta: polun poikittaissuunta on luonnoksen vasen ja oikea, ja ylös on ylös myös valmiissa kappaleessa. Ontto poikkileikkaus, kuten kouru tai putki, on ääriviiva, jonka sisällä on toinen ääriviiva. Oletuksena poikkileikkaus on keskitetty polulle. Yläreunan tilatunnuksen vieressä olevasta valikosta voit asettaa sen sijaan vasemman tai oikean reunan polulle ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, polun suunnasta katsottuna), jolloin kisko voi kulkea viivan toisella puolella tai seurata osan reunaa. Kappale seisoo luonnostasolla poikkileikkauksen alimmalla kohdalla.

- **Polku** toiminnolla {{ui:sketch.construction}}: kytke se päälle ja piirrä viivoja tai kaaria yhdeksi avoimeksi tai suljetuksi ketjuksi (suljetusta ketjusta tulee rengas). Polku kulkee tasaisena luonnostasossa.

![Pyyhkäisyn luonnos: poikkileikkaus suljettuna ääriviivana, polku katkoviivaisena apuviivana.](shot:sweep-sketch)

Piirrä poikkileikkaus lähelle sitä polun päätä, josta sen tulee alkaa; polku alkaa sitä lähinnä olevasta päästä. Napsauta sitten {{ui:sketch.finishSweep}}. Suorien osuuksien kulmasta tulee jiiri, kaari pysyy tasaisena ja poikkileikkaus pysyy pystyssä koko matkan. Kappale on tarkka kuten pursotettukin: pyöristys, viiste ja STEP-vienti toimivat siinä. Jos suljettu ääriviiva tai polku puuttuu tai erillisiä polkuja on useita, layerling kertoo siitä. Toiminnolla {{ui:inspector.editSketch}} voit palata luonnokseen muuttamaan poikkileikkausta tai polkua. Voit myös tuoda polun suoraan SVG-tiedostosta valinnalla {{ui:sketch.importSvgConstruction}} (avoimet viivat sallitaan) ja poikkileikkauksen valinnalla {{ui:sketch.importSvg}}, molemmat tiedoston koossa.

![Valmis kappale: ontto profiili seuraa polkua, ja jokaisessa kulmassa on jiiri.](shot:sweep-body)

**Kokoaan muuttava poikkileikkaus: {{ui:sketch.sweepEndSize}}.** Yläreunassa polulla kulkevan reunan valikon vieressä oleva kenttä määrittää, kuinka suuri poikkileikkaus on polun päässä prosentteina aloituskokoon nähden. 30 kapenee kärkeä kohti torveksi, koukuksi tai oksaksi; 150 levenee suppiloksi tai suuttimeksi; 100 säilyttää kokonsa. Poikkileikkaus muuttuu tasaisesti polkua pitkin ja keskikohtansa suhteen, joten pyöreä putki pysyy keskitettynä polkuunsa; jos sen vasen tai oikea reuna on polulla, kyseinen reuna pysyy siinä. Onton poikkileikkauksen seinämä muuttuu samassa suhteessa. Polun on oltava avoin ja koostuttava joko pelkistä suorista viivoista, joiden kulmista tulee jiirejä, tai ilman teräviä kulmia toisiinsa liittyvistä viivoista ja kaarista. Ympyränkaarta pitkin koko etenee tarkasti pituuden mukaan; muunlaisella kaarella se voi kulkea välillä hieman edellä tai jäljessä, mutta on lopussa taas täsmälleen oikea.

## Rakentaminen viivana

Tavallisesti suljetun ääriviivan sisään jäävästä alueesta tulee kappale. Osion {{ui:sketch.group.finish}} painikkeella {{ui:sketch.stroke}} rakennat sen sijaan itse viivan määrittämälläsi leveydellä. Valitse viivaikkunassa {{ui:sketch.strokeOn}}; luonnos näyttää heti, millainen kappale siitä syntyy.
Painike kytkee viivan rakentamisen päälle ikkunan avatessaan, joten valintaruutu on jo rastitettuna; poista rasti rakentaaksesi taas pinta-alan.

- **Suljetusta ääriviivasta** tulee kehys. Asetus {{ui:sketch.strokeAlign}} määrittää seinämän sijainnin: {{ui:sketch.strokeAlign.center}} piirretyn viivan päällä, {{ui:sketch.strokeAlign.inside}} sen sisäpuolella tai {{ui:sketch.strokeAlign.outside}} sen ulkopuolella. Ulkopuoli on kätevä välystä varten: piirrä reiän ääriviiva – esimerkiksi lohenpyrstöliitos – ja anna sille 0,2 mm viiva ulkopuolelle saadaksesi tulostuksen vaatiman raon.
- **Avoimesta viivasta** tulee raita joko {{ui:sketch.strokeAlign.center}} viivalle tai kokonaan yhdelle puolelle ({{ui:sketch.strokeSide.left}} tai {{ui:sketch.strokeSide.right}}, viivan piirtosuunnassa katsottuna, jolloin piirretty viiva muodostaa kappaleen reunan). Asetus {{ui:sketch.strokeCap}} määrittää päiden muodon: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (puolen leveyden verran pidempi) tai {{ui:sketch.strokeCap.round}}.
- Asetus {{ui:sketch.strokeJoin}} koskee molempia: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} tai {{ui:sketch.strokeJoin.bevel}}.

Luonnos säilyttää piirretyn viivan. Avaa luonnos uudelleen, niin voit jatkaa viivan ja viivapaksuuden muuttamista; poista rasti ruudusta, niin pinta-ala rakennetaan jälleen. Suljetussa ääriviivassa kaaret pysyvät yleensä aitoina kaarina; avoimessa viivassa, viistetyillä kulmilla tai pyöräytyksessä ne jaetaan lyhyiksi suoriksi pätkiksi.

Pyöräytyksessä viivasta tulee ohut seinämä: piirrä maljakon tai mukin seinämä **yhtenä avoimena viivana** akselin vasemmalle puolelle, kytke {{ui:sketch.stroke}} päälle ja aseta leveys, niin pyöräytys kääntää kyseisen nauhan. Akselin yli ulottuva osa leikkaantuu pois akselin kohdalta.

## Täyttö ja siluetti

Voit asettaa viivan myös avaamatta luonnosta: valitse luonnoskappaleen ominaisuuksissa kohdan {{ui:prop.sketchFill}} alta {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} tai {{ui:prop.sketchFill.center}} ja aseta {{ui:prop.sketchLineWidth}} sekä {{ui:sketch.strokeJoin}}. Kappale rakennetaan heti uudelleen paikallaan. Nämä vastaavat Tinkercadin SVG-tuonnin täyttötapoja: oletus, ulkoviiva ja sisäviiva. Vaihtoehto {{ui:prop.sketchFill.grow}} pitää alueen täytettynä ja kasvattaa sitä viivan leveyden verran joka puolelta terävillä, pyöreillä tai viistetyillä kulmilla: esimerkiksi pohjakerros logon alle moniväritulostusta varten, josta pelkkä viiva ulkopuolella tekisi vain renkaan. Vaihtoehto {{ui:prop.sketchFill.shrink}} toimii päinvastoin: alue pysyy täytettynä ja sen reuna siirtyy viivan leveyden verran sisäänpäin joka puolelta, myös reikien kohdalla (reiät siis suurenevat). Käytä molempia saman luonnoksen kopioissa sovitteen tekemiseen: reikä piirretyssä koossaan ja sen läpi menevä osa asetuksella {{ui:prop.sketchFill.shrink}} 0,5 mm kavennettuna, tai samasta ääriviivasta leikattu seinämä muodon sisällä. Ääriviivan sallimaa suurempi leveys ei jätä jäljelle mitään. Luonnoksen viivaikkunassa samat kaksi valintaa ovat kohdassa {{ui:sketch.strokeAlign}}. Kun viiva on ulkopuolella, sisäpuolella tai keskellä, {{ui:prop.sketchCuttingEdge}} tekee seinämästä ylhäältä terävän: sen yläreuna kapenee kyseiseen leveyteen 45° viisteellä molemmilta puolilta, kuten piparkakkumuotissa. Arvo 0 jättää yläreunan tasaiseksi; leikkuureuna säilyy, kun muutat viivan leveyttä.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

Asetus {{ui:prop.sketchSilhouette}} jättää pois jokaisen toisen sisällä olevan ääriviivan: reiät ja kaiken niiden sisällä olevan. Vain uloin ääriviiva jää jäljelle. Yhdessä valinnan {{ui:prop.sketchFill.outside}} kanssa sillä tehdään piparkakkumuotti: tuo SVG kahdesti – kerran siluettina alueena pohjalevyä varten ja kerran siluettina 1–2 mm ulkopuolisella viivalla seinämää varten. Sama kytkin löytyy myös luonnostilan ikkunasta {{ui:sketch.stroke}}.

Särmien pyöristykset ja viisteet katoavat, kun kappale rakennetaan uudelleen. Toiminnot {{ui:inspector.taper}} ja {{ui:inspector.twist}} säilyvät; kavennus kasvaa tai kapenee ääriviivan mukana.

## Vinot seinämät leimasimia varten

Pursotetulla luonnoksella on pystysuorat seinämät. Leimasin, kohokuviointityökalu tai meisti tarvitsee vinot seinämät sekä ulko- että sisäpuolelle niin, että seinämän paksuus pysyy samana koko matkan. Pursotukselle ei ole layerling-ohjelmassa erillistä päästökulmaa, mutta selkeillä ääriviivoilla toiminto {{ui:inspector.taper}} auttaa pääsemään samaan tulokseen. Yksi toimiva tapa:

1. Piirrä ääriviiva tarvittavine reikineen ja tee siitä kappale. Monista kappale ([[Ctrl]]+[[D]]).
2. Ota ensimmäisessä kappaleessa käyttöön {{ui:prop.sketchSilhouette}}, jolloin reikä täyttyy, ja tee alaosasta yläosaa leveämpi toiminnolla {{ui:inspector.taper}}.
3. Avaa kopion luonnos uudelleen ja poista ulompi ääriviiva niin, että jäljelle jää vain reiän ääriviiva. Viimeistele luonnos, vaihda kappaleen tyypiksi {{ui:inspector.hole}} ja tee alaosasta yläosaa kapeampi toiminnolla {{ui:inspector.taper}}.
4. Siirrä reikä ensimmäisen kappaleen sisään samaan kohtaan missä reikä oli, ja ryhmitä nämä kaksi.

Seinämät viettävät nyt sekä ulko- että sisäpuolelta. Kavennus skaalaa koko ääriviivaa, joten tämä on täysin tarkka yksinkertaisille muodoille, joissa mitat voi valita niin, että seinämät kulkevat yhdensuuntaisina, ja likimääräinen hienoille yksityiskohdille, kuten kirjaimille.

## Kuva mallipohjana

Toiminnolla {{ui:sketch.addImage}} asetat valokuvan tai piirustuksen luonnoksen alle ja jäljennät sen milloin tahansa, myös ennen ensimmäistä viivaa. Voit säätää sen kokoa, peittävyyttä ja sijaintia. Kun kuva on oikealla paikallaan, lukitse se näppäinyhdistelmällä [[Ctrl]]+[[L]], jottet siirrä sitä vahingossa piirtäessäsi. Lukittu kuva ei ole tiellä: napsautukset menevät sen läpi, joten voit valita sen päältä viivoja ja pisteitä sekä vetää niiden yli valintakehyksen. Kulmassa oleva riippulukko avaa lukituksen yhdellä napsautuksella; [[Alt]]+napsautus valitsee kuvan avaamatta lukitusta. Jos oikeassa reunassa olevat kuvan asetukset peittävät kuvaa, vedä ne sivuun otsikkopalkista; otsikkopalkin kaksoisnapsautus telakoi ne takaisin. Lukitsematon kuva, joka on valittu yhdessä viivojen tai pisteiden kanssa, liikkuu niiden mukana (vedettäessä, nuolinäppäimillä ja kirjoitetulla sijainnilla), ja [[Alt]]-veto vetää siitä kopion.

{{ui:sketch.imageBrightness}} ja {{ui:sketch.imageContrast}} helpottavat haalean tai tumman valokuvan jäljentämistä käsin. Ne muuttavat vain näyttöä, eivät itse kuvaa eivätkä sitä, mitä automaattinen jäljitys lukee.

Kohdassa {{ui:sketch.imageAlign}} suoristat valokuvan, jota ei ole otettu kohtisuoraan:

- **{{ui:sketch.imageRotation}}:** Käännä kuvaa sen keskipisteen ympäri kulmien ulkopuolella olevilla kaarevilla nuolilla tai asteina numerona. Näppäimellä [[Shift]] nuolet kohdistuvat 15° askelin. Kääntäessä näkyvän renkaan sisäpuolella ne kohdistuvat 22,5° askelin ja ulkopuolella kokonaisina asteina.
- **{{ui:sketch.centreImageX}}** ja **{{ui:sketch.centreImageY}}:** asettavat kuvan keskipisteen kohtaan X = 0 tai Y = 0. Pyöräytyksessä X = 0 on akseli, joten kuva asettuu silloin symmetrisesti sen molemmin puolin.
- **{{ui:sketch.calibrateImage}}:** Painike on ylhäällä heti esikatselun alla. Napsauta kuvassa kahta pistettä, joiden välisen etäisyyden tiedät – esimerkiksi viivaimen päitä tai tunnettua halkaisijaa – ja kirjoita todellinen etäisyys. Kuva skaalataan tasaisesti niin, että kyseinen etäisyys täsmää; ensimmäinen piste pysyy paikallaan.
- **{{ui:sketch.cropImage}}:** Kehyksen kahvat rajaavat nyt kuvaa skaalaamisen sijaan; pois rajattu osa säilyy tallessa ja tulee takaisin painikkeella {{ui:sketch.uncropImage}} tai kun kahvaa vedetään jälleen ulospäin.

Kaikki neljä vaikuttavat vain mallikuvaan, eivät koskaan itse luonnokseen.

Kuvan asetuksissa oleva **{{ui:sketch.traceImage}}** asettaa pisteet puolestasi: se jäljittää kuvassa olevan muodon ääriviivan – siluetin, logon tai sanan – ja näyttää sen punaisena kuvan päällä: neliöpisteet kulmina ja pyöreät pisteet pehmeinä pisteinä. Valinta {{ui:sketch.traceDark}} tai {{ui:sketch.traceLight}} määrittää, kumpi osa kuvasta on muoto; {{ui:sketch.traceThreshold}} määrittää, missä tumma vaihtuu vaaleaksi; {{ui:sketch.tracePoints}} säätää, kuinka monta pistettä ääriviivat saavat yhteensä (vähemmän tuottaa sileämpiä kaaria, enemmän seuraa kuvaa tarkemmin); {{ui:sketch.traceCorners}} määrittää, kuinka jyrkästä käännöksestä piste on kulma; {{ui:sketch.traceSpeck}} määrittää, kuinka pienet täplät jätetään pois; ja {{ui:sketch.traceHoles}} säilyttää A- tai O-kirjaimen keskustan. Painike {{ui:sketch.traceApply}} lisää ääriviivat luonnokseen täsmälleen siihen missä kuva sijaitsee, sen koossa, asennossa ja rajauksessa, ja valitsee ne: ne ovat tavallisia pisteitä, joita voit siirtää, taivuttaa tai poistaa, ja [[Ctrl]]+[[Z]] peruu ne yhdellä askeleella. Jäljitys toimii parhaiten, kun kontrasti on selkeä; leikkaa rauhaton tausta ensin pois valokuvasta. Pois jäävät alueet – ääriviivojen ulkopuolelta, rei'istä ja pois leikatut osat – esikatselu peittää tulostusalustan värillä, joten kuvasta näkyy vain se mikä jää jäljelle. Jos ääriviivat ovat niin lähellä toisiaan, että loivat kaaret leikkaisivat toisensa, niihin lisätään pisteitä automaattisesti; kortti kertoo siitä. Jos haluat reunan ääriviivan ulko- tai sisäpuolelle, anna luonnoskappaleelle viiva sen viivojen ulko- tai sisäpuolelle tai tee valmiille kappaleelle siirtymä (offset).

Valokuvaa varten – esimerkiksi lelu valkoisella pöydällä – valitse kohdan {{ui:sketch.tracePart}} alta **{{ui:sketch.traceObject}}**: taustana käytetään kuvan reunan väriä, ja kaikki siitä erottuva muodostaa yhden ääriviivan väreistään riippumatta; {{ui:sketch.traceThreshold}} määrittää tällöin, kuinka selvästi kohteen on erotuttava. Värikäs kuva tasaisella taustalla kannattaa aloittaa näin. Toiminnolla {{ui:sketch.tracePickAreas}} saat esiin lisää ääriviivoja: napsauta kuvaa jostakin kohdasta, esimerkiksi ikkunasta, niin samankaltaisen värin alue sen ympäriltä rajataan ääriviivaksi ({{ui:sketch.traceAreaTolerance}} määrittää, kuinka lähellä värin on oltava). Reiät ja napsautetut alueet näkyvät luettelossa {{ui:sketch.traceList}}; yhtä osoittamalla se korostuu esikatselussa, ✕ poistaa sen luettelosta ja kun {{ui:sketch.traceCut}} on pois päältä, se piirretään reiän sijaan apuviivana. Kuvan reunaan asti ulottuva alue tulkitaan taustaksi eikä sitä oteta mukaan. Sen, mitä kynnysarvo tai väri ei pysty erottamaan – kuten yhtä tumman varjon kuin sen yläpuolella olevat pyörät – poistaa työkalu {{ui:sketch.traceTrim}}: napsauta kulmat sen ympäriltä (napsautus ensimmäiseen kulmaan, kaksoisnapsautus tai [[Enter]] sulkee alueen), ja ääriviiva kulkee leikkauslinjaa pitkin; se näkyy luettelossa nimellä ”Leikkaus 1”.

Puu talon vieressä tai hahmo kirjavaa taustaa vasten – kun väri ei erota muotoa muusta kuvasta, **{{ui:sketch.traceLasso}}** poimii sen: napsauta karkeasti sen reunaa pitkin, ja kahden napsautuksen välillä viiva hakeutuu itsestään reunaan myös kaarteissa; osoitinta liikuttaessasi esikatselu näyttää jo, missä viiva tulee kulkemaan. Napsautus ensimmäiseen pisteeseen, kaksoisnapsautus tai [[Enter]] sulkee sen, [[Esc]] hylkää sen. Se näkyy luettelossa nimellä ”Lasso 1”, ja sen valintana on {{ui:sketch.traceRegionAdd}} (alue liittyy muotoon) tai {{ui:sketch.traceTrim}} (alue leikataan pois); jokaisella leikkauksella on sama valinta. Kohdassa {{ui:sketch.tracePart}} oleva **{{ui:sketch.traceLassoOnly}}** muodostaa muodon pelkästään näin poimituista osista – ei mistään muusta kuvasta.

![Piirretty talo jäljitettynä kohteena, kynnysarvoa laskettu vaaleaa seinää varten: magneettilasso on leikannut puun pois ja kahdeksan ikkunaruutua on poimittu rei'iksi.](shot:trace-house)

![Talo kappaleena: ilman puuta, ja ikkunat on leikattu läpi.](shot:trace-house-body)

## Näppäimet luonnostilassa

| Näppäin | Toiminto |
| --- | --- |
| [[Esc]] | lopeta muistiinpanotyökalu; muuten päätä keskeneräinen viiva, poistu sitten työkalusta (takaisin työkaluun {{ui:sketch.select}}) ja tyhjennä sitten valinta |
| [[Delete]], [[Backspace]] | poista valittu kohde |
| [[Ctrl]]+[[C]] | kopioi valinta |
| [[Ctrl]]+[[X]] | leikkaa valinta |
| [[Ctrl]]+[[V]] | liitä |
| [[Ctrl]]+[[D]] | monista valinta |
| [[Ctrl]]+[[Z]] | kumoa |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | tee uudelleen |
| [[Ctrl]]+[[A]] | valitse kaikki pisteet ja viivat |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | piirrettäessä: kohdista viiva 15° askelin; vedettäessä: pidä liike yhdellä akselilla |
| [[X]], [[Y]] | piirrettäessä tai vedettäessä: pidä viiva tai siirto sillä akselilla; sama näppäin uudelleen vapauttaa |
| hiiren rulla | piirrettäessä: zoomaus, [[Z]] painettuna hieman pidempi tai lyhyempi; vedettäessä: hieman pidempi tai lyhyempi, [[Z]] painettuna zoomaus |
| [[Alt]] | pistettä asetettaessa tai vedettäessä: vain ruudukolla, ei tarttumista kulmiin tai keskikohtiin; kun {{ui:sketch.select}} on valittuna: pisteen napsautus vaihtaa kulman ja tasaisen pisteen välillä, kahvan vetäminen erottaa kahvat, viivan vetäminen taivuttaa sen kaareksi, useamman osan valinnan tai kuvan vetäminen vetää kopion |
| numero, [[<]], [[Tab]], [[Enter]] | piirrettäessä: syötä ja vahvista seuraavan viivan pituus ja kulma |
| [[1]]–[[5]] | kun ei piirretä: valitse {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} tai {{ui:sketch.freehand}}; työkalulla {{ui:sketch.select}} valinnan kanssa [[1]]–[[3]] muuttavat suoraksi/kulmaksi, kaareksi tai pehmeäksi |
| [[6]], [[7]], [[8]] | kun ei piirretä: kytke {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} ja {{ui:sketch.bezierSplit}} päälle tai pois; [[8]] erottaa valittujen tasaisten pisteiden kahvat |
| [[R]] | käännä suljettua luonnosta 45° |
| [[Ctrl]]+[[L]] | lukitse tai avaa valitun ääriviivan tai mallikuvan lukitus |
| [[N]] | lisää muistiinpano: seuraava napsautus asettaa sen luonnokseen |
| [[Shift]]+[[N]] | näytä tai piilota muistiinpanot |

> **Vinkki:** Piirrä vain niin monta pistettä kuin on tarpeen. Muutamalla hyvin sijoitetulla pisteellä piirretty ääriviiva tuottaa tasaisemman kappaleen kuin monien pisteiden rykelmä.
