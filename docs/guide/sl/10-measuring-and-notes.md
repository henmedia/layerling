---
title: Merjenje in opombe
summary: Merilni trak, ravnilo in kotno ravnilo, razdalje do ničle – in opombe, ki visijo na delu.
---

Kdor želi del zgraditi natančno, mora znati meriti. layerling ima za to več orodij. Nobeno ne pride v izvoz. Debeline sten in reže v notranjosti najbolje izmeriš v [prereznem pogledu](chapter:view-and-workplane) z {{ui:camera.sectionMeasure}}.

## Merilni trak

Merilni trak je na spodnjem koncu vrstice pogleda ob levem robu ({{ui:camera.tapeTools}}). Meri razdalje med vogali, robovi in ploskvami. Klik nanj odpre osem gumbov. {{ui:camera.addMeasurement}} je takoj vklopljen, zato naslednja dva klika v pogledu že merita; še en klik na ta gumb orodje odloži, gumbi pa ostanejo odprti. Če so mere skrite, ostane izklopljen, dokler ga ne klikneš. Če zakrivajo tisto, kar želiš izmeriti, jih za ročaj levo prosto povlečeš po delovni površini; dvoklik na ročaj jih vrne nazaj:

![Merilni trak z gumbi: Dodaj mero, Premakni merilne točke, Odstrani mero, Palica vzdolž meritve, Cele robove, Razdalja med dvema elementoma, Pokaži ali skrij mere, Odstrani vse mere.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Klikni točko, povleci do naslednje in jo klikni. Razdalja se označi, pred njo pa osi, vzdolž katerih poteka: X, Y ali Z za ravno, XY, XZ ali YZ prek ravnine, 3D za vse tri. S kazalcem nad oznako vidiš, kako daleč meritev seže vzdolž vsake osi, nad točko pa njene koordinate. Medtem ko postavljaš drugo točko, so osi, razdalja in doseg vzdolž vsake osi prikazani ob kazalcu. Meritev, ki leži večinoma za drugim telesom, zbledi; ko s kazalcem greš nad njeno črto ali oznako, je spet v celoti vidna. Na nasprotnem robu ali ploskvi se druga točka zaskoči pod pravim kotom na prvo, ko se kazalec približa – ali kjerkoli na tem robu ali ploskvi, dokler držiš [[Shift]]. Vzdolž iste ploskve ali na delovni ravnini [[Shift]] drži meritev naravnost vzdolž glavne osi. Brez [[Shift]] se druga točka zaskoči tudi naravnost vzdolž X, Y ali Z od prve, ko se kazalec približa temu mestu na robu ali ploskvi drugega dela: od konca enega dela do konca drugega se meritev tedaj bere vzdolž te ene osi. Oglišče, ki je bliže kazalcu, še vedno zmaga, zato poševna meritev od oglišča do oglišča ostaja mogoča. Poleg oglišč in robov se točka zaskoči tudi na sredino ravne ploskve pod kazalcem in na središče okroglega roba, na primer roba luknje ali valja: ponujeno središče označuje majhen križec v krogu; ko se mu kazalec približa, se točka zaskoči nanj in namig pove, središče česa je ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} ali {{ui:camera.tapeCentreCircle}}). Luknja, ki je v pogledu široka le nekaj slikovnih pik, na primer 3-mm luknja za vijak v velikem delu, gledanem v celoti, daje svojemu središču širši ujem kot svojemu robu, da lahko meriš od luknje do luknje brez približevanja; za klik na sam rob, za premer, se nekoliko približaj.
   Ponujeno je tudi središče šestkotne, kvadratne ali druge pravilne mnogokotne luknje. Oglišča in robovi, ki jih telo zakriva, ne štejejo: na delu, polnem lukenj, luknje v steni zadaj ne prevzamejo več klika, oglišče globoko spodaj pa ga ne vzame več robu široke luknje spredaj. Meritve so narisane tanko, kot pripete mere, zato lahko med oblikovanjem ostanejo na zaslonu; njihove točke se povečajo, dokler je merilni trak odprt.
   Po prvem kliku tap na [[X]], [[Y]] ali [[Z]] drži drugo točko na tej osi skozi prvo, kot v Blenderju; to kažeta barvna črta in obvestilo zgoraj, ista tipka znova pa jo sprosti. Ploskve tedaj ne lovijo več kazalca: oglišče ali rob pod kazalcem še vedno da svoj položaj vzdolž osi, drugje pa točka sledi kazalcu vzdolž črte, po mreži. Če želiš izmeriti, kako visok je del, klikni njegovo zgornje oglišče, tapni [[Z]] in klikni na ploščo.
2. **{{ui:camera.moveMeasurement}}:** Primi točke in jih premakni, številka sledi. Tap na [[X]], [[Y]] ali [[Z]] med vlečenjem drži točko na tej osi skozi mesto, kjer se je začela.
3. **{{ui:camera.deleteMeasurement}}:** Potem klikneš mero, da jo odstraniš. Dokler je dejaven **{{ui:camera.addMeasurement}}**, mero takoj izbrišeš brez preklopa načina, če držiš [[Shift]] ali [[Ctrl]] ([[Cmd]] na Macu) in klikneš njeno merilno točko ali črto.
4. **{{ui:camera.tapeWholeEdges}}:** Klik na rob izmeri ves rob, na primer obseg kroga. Ko je to stikalo izklopljeno, klik namesto tega postavi točko na rob, druga točka pa je lahko kjer koli, tako da lahko izmeriš premer ali katero koli drugo razdaljo. [[Alt]] stikalo obrne za en klik. Pri krogu se točka čez, nasproti prve, pripne, ko se kazalec približa, točki pa ležita na pravem krogu, zato je premer natančen. Premer, izmerjen na celotnem robu, ostane, ko izvrtina ali valj dobi drug premer okoli istega središča, na primer s premerom izvrtin skupine: premakne se na novi rob in pokaže novo vrednost. Tudi mere na vogalih in ravnih robovih gredo s telesom, ko mu spremeniš velikost ali nastavitve, dokler ima ta vogal ali rob.

   **{{ui:camera.tapeElements}}:** Ko je vklopljeno, prvi klik izbere rob, ploskev, vogal ali središče, drugi pa drugi element, in mera je najkrajša razdalja med njima, brez [[Alt]] ali [[Shift]]. Okrogel rob pomeni svoje središče. Kar bi klik vzel in kar je že izbrano, je poudarjeno svetlo modro; svetlo modra črta kaže, kje se meri.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** Skrije postavljene meritve, ne da bi jih izbrisal, ali jih spet prikaže.
6. **{{ui:camera.deleteAllMeasurements}}:** Odstrani vse mere naenkrat. Ker se tega ne da razveljaviti, layerling prej vpraša; če mer ni, se nič ne zgodi.
7. **{{ui:camera.tapeMarkMiddle}}:** Na sredini vsake meritve je majhna okrogla oznaka s polno spodnjo polovico. Na sredino meritve postavi [referenčno točko](#referencne-tocke): po kliku na okrogli rob, na primer rob luknje, v središče tega kroga – tudi pri uvoženi mreži, kjer sicer nič ne označuje sredine luknje –, pri premeru ali kateri koli ravni meritvi pa na sredino poti. Oblika, ki jo potem vlečeš, se s sredino zaskoči na točko. Točke, ki že obstaja, ne naredi dvakrat. Merilni trak se zaskoči na referenčno točko kakor na oglišče, zato lahko meriš od središča kroga ali od sredine črte: označi jo, nato klikni točko.
8. **{{ui:camera.tapeTypeLength}}:** Ko vsaj en konec ravne meritve leži na telesu, lahko klikneš njeno število. Vnesi novo dolžino in pritisni [[Enter]]: telo pri drugi točki se premakne vzdolž izmerjene črte, dokler razdalja ni točno taka, kot pri ravnilu v Tinkercadu. Če je izbrano le telo pri prvi točki, se premakne to. Merilne točke ostanejo na telesu, zato meritev sledi. Meri od vogala, roba ali središča ploskve ali luknje, da dele postaviš na točno razdaljo: od središča luknje do središča zgornje ploskve valja se valj premakne od središča do središča. Negativna dolžina ga premakne toliko čez prvo točko, na primer 5 mm navznoter od roba škatle. [Referenčna točka](#referencne-tocke) ne pripada nobenemu telesu, zato se med dvema referenčnima točkama nič ne premakne. Če meritev poteka vzdolž dveh ali treh osi, ima polje pod dolžino še okence za vsako od njih (ΔX, ΔY, ΔZ, razdalje, ki se pokažejo, ko pokažeš na število): vnesi vrednost tja in telo se premakne samo vzdolž te osi. [[Tab]] skoči iz okenca v okence, [[Esc]] zapre polje in nič ne premakne. Ko pokažeš na število, piše, katero telo se bo premaknilo ali zakaj se nobeno ne more: zaklenjeno ali skrito je, obe točki ležita na istem telesu, nobena ne leži na telesu ali pa je bil izmerjen cel rob. Sporočilo nato pove, kaj se je premaknilo in za koliko; ena razveljavitev to vrne.
9. **Debelina pod kazalcem:** Dokler je **{{ui:camera.addMeasurement}}** dejaven in še ni postavljena nobena točka, kazanje na ploskev pokaže, kako debelo je telo na tem mestu: merjeno naravnost navznoter, pravokotno na ploskev, do tja, kjer se material konča, s črtkano črto skozi telo. Pri izdolbeni škatli je to stena, pri polnem kvadru ves kvader, na strani valja njegov premer. Premikaj kazalec po delu in preveri njegove stene, ne da bi postavil meritev.
10. **{{ui:camera.tapeBar}}:** Naredi palico s koncema na dveh točkah meritve: opornik, natezno palico ali paličje, brez računanja kota. Najprej izmeri, nato klikni gumb in potem črto ali številko meritve; klik na naslednjo naredi naslednjo palico. Polji ob gumbu nastavita premer, ki se začne s premerom tvoje zadnje palice, in kako daleč palica sega čez vsako točko. Na začetku je to 0, zato se palica konča natanko na točkah: če sega čez, lahko pri tanki steni pride ven na drugi strani. To je običajen {{ui:shape.cylinder}} iz knjižnice oblik, zato z njim deluje vsako orodje. Meritev ostane, ena razveljavitev pa odstrani samo palico. Palica se ne premakne skupaj s steno, ob kateri stoji. Vzdolž ukrivljenega roba palice ni mogoče narediti.

S [[Esc]] zapustiš način merjenja.

## Ravnilo

Iz knjižnice oblik vzameš {{ui:shape.ruler}}. To je čisto merilno orodje: ne pojavi se v nobenem izvozu in ga ni mogoče združiti v skupino ali presekati. Za vsako telo, ki se ravnila dotika ali se z njim prekriva, pokaže razsežnost kot lebdečo številko neposredno v pogledu. To številko lahko spremeniš kar tam in telo se prilagodi. Postavi ravnilo pokonci ali ga nagni in merilo bo vzdolž svoje smeri: pokonci ob telesu pokaže višino telesa. Prek lebdečega simbola plus ustvariš kopijo izmerjene oblike; prikazan je, kadar ravnilo leži ravno. Natisnjena lestvica je vzdolž enega dolgega roba v milimetrih z oštevilčenimi deseticami, vzdolž drugega pa v palcih, s črtico na vsak šestnajstinski palec in oštevilčenimi celimi palci. Lestvica enote, v kateri delaš (stikalo spodaj desno), teče vzdolž zgornjega roba; ravnilo, ožje od 15 mm, nosi samo to.

## Kotno ravnilo

Včasih je bolje meriti ob pravem kotu. V vrstici pogleda klikni {{ui:camera.cornerRulerTool}} in nato na delovno površino. Tam se odloži kotno ravnilo z dvema krakoma v pravem kotu, s črticami, kot kotnik. Tudi to nima lastnega telesa. Če klikneš blizu vogala telesa, se njegov vogal tam natanko zaskoči. Če ga potrebuješ skoraj v vsakem osnutku, v nastavitvah pod {{ui:workspace.measurement}} vklopi {{ui:workspace.startWithCornerRuler}}: vsak nov osnutek se potem začne s kotnikom, {{ui:workspace.startCornerRulerPlace}} pa ga postavi v izhodišče ali v sprednji levi vogal tiskalne plošče, s krakoma, dolgima kot plošča.

![Kotnik na delovni ravnini ob telesu: dve rami pod pravim kotom z merilno skalo in ročaj z majhnimi gumbi.](shot:framing-square)

Kotno ravnilo se položi na delovno ravnino. Če leži na strani telesa, torej leži tudi ono na tej strani, glej [Pogled in delovna ravnina](chapter:view-and-workplane). Tako izmeriš na navpični steni: položi delovno ravnino na steno, kotno ravnilo postavi v njen zgornji levi vogal in toliko krat klikni na ročaj, da kraka kažeta v desno in navzdol.

- **Vlečenje za ročaj** ga premakne.
- **Kratek klik na ročaj** ga zavrti za 90°.
- **×** ob njem ga odstrani.
- **Vlečenje krožca na koncu kraka** ta krak podaljša ali skrajša, po celih milimetrih. Najnižji gumb pod ročajem, {{ui:ruler.armsToPlate}}, naredi oba kraka dolga, kot je tiskalna plošča tiskalnika iz nastavitev široka in globoka. Kotnik si dolžini krakov zapomni z modelom, na novo postavljen pa ju prevzame.
- **{{ui:ruler.arms}}** (gumb s tremi osmi, tik nad njim) odpre stikalo za vsak krak, poimenovano po osi, ob kateri teče. Poleg dveh krakov v ravnini je še tretji, ki v kotu stoji pravokotno na delovno ravnino: na plošči kaže navzgor vzdolž Z, z lastnimi črticami, za valj ali karkoli, kar gradiš v višino. Na začetku je izklopljen: klikni njegovo črko, da ga pokažeš, in povleci krožec na njegovem koncu, da ga podaljšaš ali skrajšaš. Kraka v ravnini izklopiš enako, kadar sta v napoto; en krak vedno ostane. Zelene številke izbranega telesa ostanejo, ne glede na to, kateri kraki so vidni, in načrt si zapomni, kateri so.
- **Majhen gumb levo od ročaja** preklopi, od kod se meri: od zunanjega roba telesa (oglišče, simbol s črtami) ali od njegove sredine (središče, nitni križ). Majhno stikalo iste vrste je ob vsaki zeleni številki in nastavi samo to številko: pri stoječem valju sredino v obeh krakih in dno po višini, pri ležečem sredino počez in konec po dolžini. Ko se vse tri spet ujemajo, gumb pri ročaju pokaže skupni način.

Če ob enem od krakov stojijo telesa, kotno ravnilo samodejno pokaže njihove mere. To gre samo na osnovni plošči, ne na strani telesa. Gumb s puščico pod ročico kotnega ravnila to izklopi, tako da mere kažejo samo izbrana telesa; shrani se z načrtom.

Če označiš telo, kotno ravnilo zeleno pokaže, kako daleč je od vogala, vzdolž obeh krakov in v višino. Klik na zeleno številko odpre vnosno polje: vpiši želeno razdaljo in telo se premakne natanko tja. Če je označenih več teles, štejejo skupaj kot eno. Meri se njihov skupni obris in vpisana vrednost premakne vse skupaj, ne da bi se njihova lega drugo glede na drugo spremenila.

Pomožne črte zelenih številk tečejo po tleh, ravnini, v kateri leži kotno ravnilo, do točke pod telesom ali ob njem; višina ima svojo puščico. Stikalo vsake številke je v okvirju številke. Kraka in oznake so črte v prostoru: telo pred njimi jih zakrije, kot bi zakrilo pravo kotno ravnilo. Majhno oko pod ročajem to preklopi: s prečrtanim očesom telesa zakrijejo ravnilo (začetno stanje), z odprtim očesom ostane ravnilo vidno nad vsem. Številke na krakih zbledijo, kjer pred njimi stoji telo.

S središčem zelene številke štejejo do sredine telesa, tudi v višini. Tako na primer postaviš kroglo s sredino natanko 15 mm ob rob, ne da bi odštel polmer. Na steni tako postaviš luknjo 40 mm z leve in 190 mm od zgoraj: označi luknjo, vklopi središče, vpiši 40 in 190. Višina tam šteje od stene navzven.

Merilni trak in kotno ravnilo ostaneta tam, kjer sta, ko skiciraš in se vrneš v 3D pogled. Nobenega ni v zgodovini. Kotno ravnilo se shrani z načrtom, prav tako meritve merilnega traku, v brskalniku in v datoteki .lyl: ko načrt odpreš, so spet tam. Gumb z očesom med gumbi merilnega traku skrije vse meritve in jih spet pokaže; shrani se tudi, ali so skrite, in kdor meritev doda, premakne ali izbriše, jih najprej spet vidi.

## Kotomer

Kot izmeriš z gumbom {{ui:camera.protractor}} v vrstici pogleda. Ob njem se odpre vrsta gumbov, in dokler gumba ne klikneš znova ali ne pritisneš [[Esc]], vsak klik v pogled meri s kotomerom. Kot merilni trak se pripne na oglišča in robove teles; ob telesih postavi točko na ploščo.

![Kotomer meri kot, gledano od zgoraj: tri kliknjene točke, lok med kraki, kot v stopinjah in vrsta gumbov ob orodju.](shot:protractor)

- {{ui:camera.protractorPoints}}: najprej klikni oglišče kota, nato točko na vsakem kraku. Že med postavljanjem zadnje točke se kot prikaže; po tretjem kliku ostane, z lokom med krakoma. To je kot v oglišču, od 0° do 180°. Pri pogledu naravnost od zgoraj, spredaj ali s strani meri kot tako, kot je tam viden: zgornji vogal in spodnji vogal tik pod njim sta ista točka. V nagnjenem pogledu je to kot v prostoru.
- {{ui:camera.protractorFaces}}: klikni dve ravni ploskvi. Kratka modra črta na vsaki pokaže, kam je obrnjena, oznaka pa navede oba kota, ki ju ploskvi oklepata, najprej manjšega: 45° posnetje proti zgornji ploskvi da 45° · 135°, dve stranici kvadra le 90°. Ukrivljena ploskev nima ene same smeri, zato kotomer zahteva ravno.
- {{ui:camera.protractorAxes}}: klikni začetek in konec črte, na primer vzdolž roba. Oznaka navede njene kote glede na X, Y in Z, od prve točke proti drugi: črta, ki se pod 30° dviga v desno, da X 30° · Y 90° · Z 60°. Nad 90° črta kaže proti minusu, zato črta, ki se spušča navpično navzdol, da Z 180°.

Naslednji klik po končanem kotu začne novega, {{ui:camera.protractorClear}} pa ga odstrani. Kot sledi telesom, ko jih premakneš ali zavrtiš. Nič od tega se ne shrani in ne gre v zgodovino: ko kotomer odložiš, ga ni več.

## Razdalje do ničle in pri premikanju

V nastavitvah pod {{ui:workspace.appearance}} sta dve stikali za tekoče mere:

- {{ui:workspace.showMoveDimensions}} pri premikanju pokaže, za koliko se premikaš. To velja tudi pri dvigovanju z modro puščico nad telesom; pot se pokaže ob njegovem sprednjem vogalu. Svojo pot pokažejo tudi smerne tipke: pritiski se seštevajo, dokler ne izbereš česa drugega ali ne vlečeš, [[Ctrl]]+[[↑]] in [[Ctrl]]+[[↓]] pa pokažeta pot navzgor ali navzdol. Ko spustiš, klikni takšno število in vpiši natančno razdaljo; minus gre navzdol.
- {{ui:workspace.showOriginDimensions}} pokaže razdalje izbora do ničle plošče, tudi pri več označenih telesih. Izbor, ki ne stoji na plošči ali delovni ravnini, pokaže še svojo višino nad njo, tam, kjer se razdalji srečata. Pod njo je število negativno: kako globoko leži njegova zgornja stran ali spodnja, kadar sega skozi.

Z {{ui:workspace.dimensionsAlwaysVisible}} mere ostanejo trajno vidne. Če telo ne stoji na delovni ravnini, je prikazana tudi njegova višina nad njo; klikni številko, da vneseš novo. V {{ui:detail.title}} ta višina spada pod {{ui:detail.distances}}.
Ob vsaki meri izbranega telesa je majhen žebljiček. Klikni nanj in mera ostane na zaslonu, tudi ko telo ni izbrano, sledi telesu, ko ga spremeniš, in se shrani z osnutkom. Klik na število pripete mere izbere njeno telo, klik na oranžni žebljiček pa mero spet odpne. [[Q]] skrije tudi pripete mere.
Okrogla cev ali obroč prikaže tudi notranji premer čez odprtino, z lastno bucko. Ko je izbranih več teles, bucke ob merah okvirja okoli njih pripnejo njegovo skupno velikost: ostane na zaslonu, dokler sta v načrtu dve ali več od njih. Mera, pripeta na del v skupini, na primer premer luknje, ostane na zaslonu, ko skupino zapreš; klik na njeno število odpre skupino s tem delom izbranim.
Z {{ui:workspace.dimensionAxisColors}} dobi vsako polje barvo svoje osi, kot ročaji: rdečo za X, zeleno za Y in modro za Z. Tako tudi pri majhnem delu na prvi pogled vidiš, katero število je katero.
Črtkan rob in črka pred številom, na primer **X** 58,55, označujeta položaj: razdaljo do izhodišča, višino nad delovno ravnino ali pot premika. Polje s polnim robom in samo številom je mera.

Če te za trenutek motijo, pritisni [[Q]]: mere in razdalje okoli izbora izginejo, zato je del, ki ga premikaš, dobro viden. Ponovni [[Q]] jih vrne. Ročica, na katero pokažeš, svojo mero vseeno pokaže.

Pri zelo majhnem delu so lahko v napoto same ročice. [[Shift+Q]] skrije vse - kvadratke za velikost ter puščice za dvig, premik in vrtenje - ponovni [[Shift+Q]] pa jih vrne. Tudi brez njih lahko del vlečeš in njegove mere vpisuješ na desni, seznam predmetov pa pokaže, kateri del je izbran.

## Preverjanje zračnosti

Deli, ki se morajo po tiskanju premikati - fleksi zmaj, tečaj, natisnjen v kosu, škatla s pokrovom, os v izvrtini - potrebujejo razmik med seboj. Če je premajhen, se zlepijo; če se prekrivajo, se natisnejo kot en kos. {{ui:editor.tool.clearance}} v skupini {{ui:editor.group.print}} to preveri pred tiskanjem. Vzame izbrane predmete ali, če ni izbrano nič, vse vidne (iste kot izvoz) in preveri vsak par:

- **{{ui:clearance.kind.overlap}}** (rdeče): dela si delita prostornino. Ta se pokaže rdeče v telesih, ki postanejo prosojna, seznam pa navede njeno velikost.
- **{{ui:clearance.kind.touching}}** (rdeče): dela se dotikata in se pri tiskanju zlijeta.
- **{{ui:clearance.kind.tight}}** (oranžno): najožji razmik je manjši od vrednosti {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (zeleno): najožji razmik je vsaj tako širok.

Vsaka vrstica navede oba dela in pri razmiku njegovo širino in lego: {{ui:clearance.direction.side}} (v isti plasti) ali {{ui:clearance.direction.layer}} (zgoraj ali spodaj: tam lahko rezalnik pusti proste le cele plasti, zato se razmik, tanjši od ene plasti, zapre). Klik na vrstico pripelje kamero tja, obrobi oba dela in označi najožje mesto s črto in številom. Pari, ki so narazen več kot 5 mm, niso navedeni. Načrt se ne spremeni: preverjanje ničesar ne shrani in ne pusti ničesar za razveljavitev.

![Preverjanje zračnosti: en zatič ima le 0,20 mm prostora in je pretesen, drugi je v redu.](shot:clearance-check)

{{ui:clearance.threshold}} se začne pri 0,3 mm; 0,3 je tesno, 0,4 običajno za tiskanje v kosu. Sprememba takoj znova razvrsti seznam brez novega preverjanja, brskalnik pa si vrednost zapomni. {{ui:clearance.splitParts}} (na začetku vklopljeno) med seboj preveri tudi ločene dele enega predmeta: fleksi zmaj ali tečaj, uvožen kot en STL, je en predmet, njegovi členi pa so ločeni deli. V seznamu so kot »Ime · Del 2«. Del v votlini drugega, kroglica v kletki, je samostojen del.

Pokrov, narejen z orodjem {{ui:editor.tool.lid}}, dobi svojo vrstico, kjerkoli leži, tudi če je izbran samo pokrov ali samo njegova škatla. Preverjanje ga v mislih postavi zaprtega na škatlo in izmeri najožjo režo ob njem; to, da leži na robu, ne šteje. Reža je pretesna, če je manjša od zračnosti tvojega tiskalnika ali, če ta ni izmerjena, manjša od 0,1 mm. Do 0,03 mm manj je še v redu, saj je okrogel pokrov mnogokotnik. {{ui:clearance.threshold}} tu ne velja, ker se dela tiskata ločeno. Klik na vrstico pokaže mesto na škatli; kar je v napoto pokrovu, ki ne gre na škatlo, je rdeče. Izmeri se samo pokrov, ki gre naravnost navzdol. Privit, bajonetni, drsni ali razdeljen pokrov ter pokrov s tečajem, zaponkami ali trakom je naveden kot {{ui:clearance.kind.unchecked}}, prav tako pokrov, ki ne ustreza več svoji škatli, kakršna je zdaj: takrat ga naredi znova.

Če želiš prileganje preizkusiti, preden natisneš dele, klikni njegovo vrstico in nato {{ui:fitPiece.make}}: iz obeh se izreže samo mesto, kjer gresta drug v drugega, kot dva majhna kosa ob modelu z enako zračnostjo med njima. Pokrov se izreže tako, kot zapira svojo škatlo. Prileganje, ki deluje samo celo, na primer okrogel čep ali prerez lastovičjega repa, je predlagano celo, prav tako prileganje do 30 mm; od daljšega plošča predlaga en konec dolžine približno 20 mm. {{ui:fitPiece.size}} to spremeni, plošča pa pove, kdaj dolžina prereže prileganje. Ena razveljavitev odstrani oba kosa. Navojni pokrov, ločeni deli enega predmeta in telo, ki ni zaprto, nimajo preizkusnega kosa; plošča to pove. UI uporablja `layerling_fit_piece`.

Če načrt spremeniš, medtem ko je okno odprto, se prikaže {{ui:clearance.stale}}; klikni to ali {{ui:clearance.checkAgain}}. [[Esc]] ali {{ui:clearance.close}} zapre okno. Tudi povečava spremeni razmike: fleksi model, pomanjšan na 70 %, ohrani le 70 % svoje zračnosti, zato po povečavi preveri znova.

Preverjanje meri trikotniško mrežo, ki jo dobi tudi rezalnik. Okrogla os in njena izvrtina sta mnogokotnika z oglišči na krogu, zato je razmik lahko za nekaj stotink manjši od okroglih mer. Par s preveč trikotniki je naveden kot {{ui:clearance.kind.unchecked}}. Umetna inteligenca opravi isto preverjanje z `layerling_check_clearance`.

## Opombe

Opomba zabeleži, česar geometrija ne pove: »Tu je vijak 0,3 mm preozek«, »Pokrov še natisniti«, »Mera od Petra«. Postaviš jo z {{ui:editor.tool.note}} ali s tipko [[N]].

![Opomba, pripeta na telo, se pokaže kot oštevilčena bucika.](shot:notes)

- Če opombo postaviš **na telo**, potuje z njim.
- Če jo postaviš **zraven**, ostane na delovni ravnini ({{ui:note.free}}).
- {{ui:note.detach}} prikovano opombo loči od telesa.
- {{ui:note.forAi}} spremeni zapisek v nalogo za agenta UI na mostu MCP (glej [UI z MCP](chapter:ai-with-mcp)): agent ga prebere z `layerling_list_notes`, opravi delo in odgovori v istem zapisku, pod tvojim besedilom. Na model lahko postavi tudi svoje zapiske, da na nekem mestu kaj vpraša ali sporoči. Prosi agenta, naj spremlja tvoje opombe, in nanje bo čakal z `layerling_wait_for_notes`: potem delaš samo na modelu, vsaka nova zahteva pa se prevzame takoj, ko označiš polje, brez vračanja v okno agenta.
- {{ui:editor.tool.group}} prikovano opombo vzame v skupino; {{ui:editor.tool.ungroup}} jo preda vidnemu delu pod njo, tudi skupini v njej. Dokler je skupina odprta z {{ui:group.edit}}, se njene opombe premikajo z delom pod njimi in se z {{ui:group.done}} vrnejo k skupini; preklic jih vrne, kakršne so bile.
- Če je njeno telo izbrisano ali pod njo ni več vidnega telesa, opomba ostane, kjer je stala, na delovni ravnini.
- Vlečenje bucike premakne opombo. Klik na buciko kartico zloži, ostane le majhna številka; še en klik jo spet odpre. Klik v besedilo ga uredi.
- Med pisanjem [[Enter]] obdrži besedilo, [[Esc]] ga vrne, kot je bilo pred začetkom, [[Shift]]+[[Enter]] pa začne novo vrstico.
- **V skici** opombo postavi tudi {{ui:editor.tool.note}} ali tipka [[N]], kamor koli na skico. Vse opombe skice pripadajo njenemu telesu: v 3D pogledu sedijo na njem, na vrhu izvlečenega ali vzdolž poti povlečenega telesa in na narisanem profilu zavrtenega telesa, ter se premikajo z njim. Ko skico znova odpreš, pokaže opombe telesa, tudi tiste, postavljene v 3D. V skici Razveljavi prekliče opombo tako kot črto, {{ui:sketch.cancel}} pa zavrže, kar si spremenil pri opombah. [[Shift]]+[[N]] tudi tukaj prikaže ali skrije opombe.

Opombe se shranijo v načrtu, ne pojavijo se v nobenem izvozu in jih lahko prikažeš ali skriješ prek {{ui:visibility.notes}} (v {{ui:editor.visibilityOptions}}, puščici poleg ikone očesa) ali s [[Shift]]+[[N]]. Ko so skrite, gumb z očesom pod gumbom za opombo v vrstici na levi pokaže, koliko jih je, da jih ne spregledaš.

## Referenčne točke

Referenčna točka je zgolj oznaka v prostoru, kot svinčnikova črta ali točka za zarisovanje v delavnici: ne spada k nobenemu telesu, nikoli se ne natisne in druge stvari se nanjo zaskočijo. Z desnim gumbom klikni na telo in izberi {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} ali {{ui:contextMenu.markMidpoints}}: točke se pokažejo na zgornji strani telesa (celotnega izbora, če si jih izbral več). {{ui:contextMenu.markFaceCenter}} namesto tega postavi točko na sredino ravne ploskve, na katero si kliknil z desno tipko, na primer na stranski ali čelni. Če je vrtišče nastavljeno, {{ui:contextMenu.markPivot}} postavi točko natanko nanj, da se sredina drugega dela zaskoči v točko, okoli katere se vrti izbor.

![{{ui:detail.referencePoints}}](shot:tool-reference-points)

- Povleci točko, da jo premakneš: zaskoči se na oglišča, sredine robov in ploskev teles, na njihova prava oglišča in na druge točke; drži [[Alt]], da jo pustiš prosto. Ali jo klikni, da vidiš njene koordinate in vpišeš nove; veljajo v nastavljeni enoti. Vsako kartico lahko za naslov povlečeš stran, če kaj zakriva, samo zase: druge ostanejo, kjer so, dvoklik na naslov pa jo vrne nazaj. Kartica, katere si se nazadnje dotaknil, stoji pred drugimi. **Izbriši vse** v kartici ali **Izbriši vse referenčne točke** v meniju z desnim klikom (na telesu ali na praznem mestu v 3D-pogledu) izbriše vse točke naenkrat. {{ui:common.delete}} jo odstrani.
- Tudi merilni trak lahko označi točko: {{ui:camera.tapeMarkMiddle}}, napol polna oznaka na sredini meritve, jo postavi na njeno sredino, na primer v središče okrogle luknje. Od točke tudi meri: trak se zaskoči na referenčne točke kakor na oglišča.
- Ko vlečeš obliko, se njeni robovi in sredina zaskočijo na točko, kot se zaskočijo na druge oblike ({{ui:workspace.objectSnap}}). Tudi kotno ravnilo se zaskoči na točke.
- Točke se shranijo v načrtu, ne pojavijo se v nobenem izvozu in se skupaj z opombami prikažejo ali skrijejo prek {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- Umetna inteligenca jih lahko postavi, našteje in odstrani z `layerling_add_reference_points`, `layerling_list_reference_points` in `layerling_remove_reference_points`.

**Vodila:** Z desnim klikom na telo izberi {{ui:contextMenu.guideLine}}, da postaviš črtkane konstrukcijske črte vzporedno z enim ali več robovi zgornje ploskve, z odmikom v mm (pozitivno = navznoter, negativno = navzven, 0 = na robu). Vsako vodilo sega do robov aktivne plošče, se nikoli ne tiska in se prikaže ali skrije skupaj z referenčnimi točkami ({{ui:visibility.notes}}). Oblike med vlečenjem in spreminjanjem velikosti se z robovi in sredino pripnejo na vodila, presečišče dveh vodil pa deluje tudi kot točka pripenjanja. Klikni oranžno ročico vodila za ogled ali izbris, ali uporabi {{ui:contextMenu.removeAllGuideLines}}. AI jih lahko doda, prikaže in odstrani z `layerling_add_guide_lines`, `layerling_list_guide_lines` in `layerling_remove_guide_lines`.

![{{ui:guideLine.cardTitle}}](shot:tool-guide-lines)

## Referenčne slike

Referenčna slika je slika, po kateri poravnaš dele: položi fotografijo tiskanega vezja na dno njegovega ohišja in postavi distančnike, luknje in izreze za priključke natanko nanjo. Je pomoč, ne telo: nikoli se ne natisne, nikoli ne izvozi (STL, 3MF, OBJ, STEP, SVG), nikoli ni del skupine, svežnja ali reza, in ocena tiskanja jo izpusti.

![Fotografija tiskanega vezja kot referenčna slika na delovni ravnini, s štirimi distančniki v vogalih.](shot:reference-image)

- Odpri {{ui:editor.import}} in izberi {{ui:import.referenceImage}}, nato sliko PNG, JPG, WebP, GIF ali BMP. Pristane na delovni ravnini - na plošči ali na ploskvi, na katero si položil delovno ravnino -, z daljšo stranico 100 mm in 40 % prosojna.
- Premikaj, vrti in spreminjaj jo z ročaji kot vsako obliko. Telo pred njo je izbrano prvo, zato pri delu na njej ne zgrabiš slike po nesreči.
- {{ui:referenceImage.seeThrough}} v njenih nastavitvah jo zbledi od povsem vidne do komaj vidne.
- {{ui:referenceImage.calibrate}} ji da pravo velikost kot v skici: klikni dve točki na sliki, katerih pravo razdaljo poznaš - na primer dve pritrdilni luknji vezja - in vpiši to razdaljo v {{ui:referenceImage.distance}}. Slika ohrani razmerja in sredino.
- V skici na plošči je slika vidna pod tvojo risbo: na svojem mestu, v svoji velikosti in zasuku, zrcaljena, če si jo zrcalil, in z nastavitvijo {{ui:referenceImage.seeThrough}}, zato lahko rišeš čeznjo. Pokončna slika, na primer fotografija pročelja hiše, je enako vidna v skici na steni, s katero je vzporedna: najprej z [[W]] položi delovno ravnino na to steno. Gledana poševno ali od zadaj slika pokaže le svoj obris.
- Zakleni jo s ključavnico v glavi njenih nastavitev in ostane na mestu: kliki gredo tedaj skozi njo na ploščo. Za odklepanje jo izberi v seznamu objektov.
- Slika je v datoteki načrta shranjena enkrat, kolikorkrat jo kopiraš ali razveljaviš. Velika slika poveča datoteko za toliko; sporočilo ob dodajanju pove njeno velikost.
- {{ui:referenceImage.paint}} naslika sliko na telesa, nad katerimi leži, gledano naravnost nanjo: na primer logotip čez zid iz kock. Vsaka kocka ostane samostojno telo in svoj del logotipa odnese v 3MF. {{ui:referenceImage.paintColors}} pove, na koliko barv se slika zmanjša; enotna barva ob njenem robu se izpusti, razen če je vklopljeno {{ui:referenceImage.paintBackground}}. Vse, kar je skrito za drugim telesom — cela telesa ali zakriti deli telesa — ostane nepobarvano; zaklenjena telesa, svežnji in večbarvne skupine se izpustijo. Potem je to barva kot vsaka druga in en [[Ctrl]]+[[Z]] jo razveljavi.
- UI jo doda, premakne, umeri, zbledi in zaklene z `layerling_reference_image`. S `trace` sliko obriše v telo skice, ki stoji na njej, kot {{ui:sketch.traceImage}} v skici. S `paint` naslika sliko na telesa.
