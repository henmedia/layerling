---
title: Telesa in luknje
summary: Kako iz preprostih oblik nastanejo izvrtine, utori in žepi – in kako skupino pozneje še enkrat spremeniš.
---

To je najpomembnejša zamisel v programu layerling in se je hitro naučiš: **Vsaka oblika je ali telo ali luknja.** Telo ostane. Luknja je orodje, ki odvzema material.

## Telo ali luknja

Izberi obliko in v njenih nastavitvah klikni {{ui:inspector.solid}} ali {{ui:inspector.hole}}. Hitreje gre s tipkovnico: [[H]] naredi izbor za luknjo, [[S]] spet za telo. Oboje je tudi v meniju, ki ga odpre desni klik na telo. Luknja je prosojna, da vidiš, kje sedi. [[T]] naredi telo prosojno, na primer da pogledaš v ohišje; drugi pritisk ga spet naredi neprosojnega. Deluje na celoten izbor: če je katero telo že prosojno, postanejo vsa neprosojna, sicer vsa prosojna.

Dokler ni nič združeno v skupino, se z luknjo ne zgodi nič. Samo leži tam in kaže, kje naj pozneje nekaj odpade.

![Valj je luknja. Gleda iz kocke navzgor, da jo povsem prereže.](shot:hole-before)

### Prostor za ostre vogale v luknji iz kvadra

Tiskalnik ne more natisniti ostrega notranjega vogala pravokotne luknje: šoba je okrogla, zato vsak vogal pride nekoliko zaobljen, in del z ostrimi vogali, na primer kvadraten čep ali vložek, ne gre noter. Nastavi {{ui:shape.box}} kot luknjo in vklopi {{ui:prop.cornerRelief}}: na vsakem vogalu je potem majhna okrogla luknja, ki da vogalom dela prostor. {{ui:prop.cornerReliefDiameter}} se začne pri 0,5 mm, kar ustreza šobi 0,4 mm; vzemi približno velikost šobe plus 0,1 mm. Premer ostane enak, ko spremeniš velikost kvadra, luknja pa je natančno telo. Poln kvader obdrži ostre vogale.

## Združevanje v skupino

Označi telo in luknje ter klikni {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]). Zdaj luknje odvzamejo material telesom, ki se jih dotikajo. Ostane ena sama nova oblika.

![Rezultat: kocka z izvrtino.](shot:hole-after)

Tako nastanejo:

- **Izvrtine:** valj kot luknja skozi telo.
- **Utori:** podolgovat kvader kot luknja ob robu.
- **Žepi:** luknja, ki ne gre čisto skozi.
- **Navoji v delu:** navojna luknja kot luknja, glej [Navoji in mehanika](chapter:threads-and-mechanics).

Če je v skupini več teles, se povežejo. Dve telesi, ki se dotikata, postaneta torej en sam del.

Pri velikih mrežah, na primer pri uvoženem STL s stotisoči trikotnikov, rez traja nekaj sekund. layerling potem dela v ozadju in kaže »{{ui:status.computing}}«; medtem lahko vrtiš pogled in uporabljaš vmesnik. Če v tem času spremeniš sceno, se rezultat zavrže in layerling ti to pove. Enako velja za {{ui:editor.tool.split}}.

Skupino smeš obravnavati naprej kot obliko: premikati, vrteti, barvati, spet združevati. Z {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) jo razdružiš in posamezni deli so spet tu. Če so v skupini še druge skupine, jih {{ui:contextMenu.ungroupAll}} v meniju desnega klika ali v iskanju ukazov ([[Ctrl]]+[[K]]) razdruži vse v enem koraku; svežnji in zaklenjene skupine ostanejo celi.

Ko je skupina končana in se ne bo več spreminjala, jo klikni z desnim gumbom in izberi **{{ui:contextMenu.mergeGroup}}**: videti je enaka, z barvami vred, vendar je zdaj eno telo brez delov. Poznejši izrezi in združevanja izhajajo iz tega telesa, veliki osnutki pa imajo manj računanja. Razdružiti ni več česa; {{ui:editor.tool.undo}} vrne skupino.

### Zaobljeno vznožje, ki ostane pri obliki

Kadar na plošči stoji čep, lahko orodje za robove po združitvi zaobli rob med njima, vendar to zaobljenje pripada skupini in izgine, ko skupino razdružiš. Namesto tega daj samemu čepu {{ui:prop.flareBottom}}: njegovo vznožje se nato v vbočenem loku izteče v ploskev, na kateri stoji, in ostane pri čepu, ko združiš, razdružiš, kopiraš ali spremeniš velikost. {{ui:prop.flareTop}} naredi enako zgoraj; pri luknji, katere vrh je poravnan s ploskvijo, zaobli rob luknje. Z {{ui:prop.flareStyle}} postaneta obe posnetje pod 45°. Imajo ga kvader, valj, elipsa, mnogokotnik, kapsula in zaobljen kvader z ravnim vrhom in dnom. Velikost oblike ostane velikost njenega telesa; zaobljenje sega čez. Obe nastavitvi se prikažeta, ko vklopiš {{ui:prop.flare}}.

Zaobljena {{ui:prop.flareTop}} na telesu je štrleči rob: večina njene širine je strmejša od 45° in potrebuje podpore, kar povedo lastnosti. Kot posnetje se natisne brez podpor. Ob vznožju zaobljena razširitev ni težava, saj leži na plošči.

### Skupino spremeniti v luknjo

Tudi cela skupina je lahko telo ali luknja. Pri tem velja preprosto pravilo:

- Če skupina vsebuje samo telesa (ali samo luknje), jo preklopiš kot celoto in njeni deli gredo zraven.
- Če vsebuje oboje, na primer kocko z izvrtino, vsak del obdrži svoje stanje. Cela skupina potem postane orodje, a izvrtina ostane izvrtina.

### Spreminjanje velikosti skupine: luknje in majhni deli ostanejo

Ko skupino podaljšaš, razširiš ali zvišaš, se njeni deli raztegnejo z njo, kot bi bili narisani na gumi: okrogle luknje v plošči postanejo ovalne in se pomaknejo navznoter. Da ostanejo take, kot so, v nastavitvah skupine pri {{ui:inspector.groupResize}} izberi {{ui:inspector.groupResizeKeepParts}}; brez te izbire velja {{ui:inspector.groupResizeStretch}}, kot doslej pri vsaki skupini. Odtlej se skupina ob vsaki spremembi velikosti - z ročaji, v poljih za mere ali s {{ui:scalePercent.title}} - znova sestavi iz svojih delov po enem samem pravilu, za vsako smer posebej:

- Del, ki sega skoraj čez vso skupino, devet desetin ali več, raste ali se krči z njo in ohrani razdaljo do obeh stranic: sama plošča, stena ali notranjost škatle, katere stene ostanejo enako debele.
- Vsak drug del ohrani svojo velikost in razdaljo do bližje stranice. Del na sredini ostane na sredini.

Plošča z luknjo 5 mm od vsakega vogala in utorom na sredini, podaljšana za 40 mm, tako obdrži luknje okrogle in 5 mm od vogalov ter utor na sredini. Za tem ni nobenega reševalnika omejitev in ničesar ti ni treba nastavljati del za delom: za vse dele velja isto pravilo, zato vnaprej veš, kaj se bo zgodilo. Zavrten del šteje s kvadrom, ki ga zavzema v skupini, in ostane zavrten; skupina v skupini šteje kot en del. Kadar se taka notranja skupina raztegne, ker sega čez celoto, v njej velja isto pravilo, zato tudi skupaj združene izvrtine ostanejo okrogle. Medtem ko vlečeš ročaj, se skupina raztegne kot celota; ko spustiš, se znova sestavi, v istem koraku razveljavitve. Če skupino zmanjšaš pod to, kar del s svojo razdaljo potrebuje, se ta del kot doslej skrči z njo in sporočilo te na to opozori. Zrcaljena, zožena ali zasukana skupina in skupina z lastnimi zaokrožitvami, posnetji ali teksturo vedno raztegne vse. Če nastavitev izbereš za skupino, ki je že raztegnjena, se njeni deli takoj znova razporedijo.

Navoji v skupini pri spremembi velikosti sledijo svojemu pravilu, ne glede na to, ali se skupina raztegne ali ohrani svoje dele. Navoj na steni okroglega telesa, na primer posode ali pokrova, se po premeru poveča ali zmanjša skupaj z njim, kadar se obe smeri prečno na os spremenita enako. Njegov korak ostane enak. Obe polovici (posodo in pokrov) povečaj ali zmanjšaj enako, da se bosta še naprej prilegali. Navoj v plošči ali brez takšne okrogle stene ohrani svojo velikost, da se vijak še vedno prilega.

![Plošča z luknjo 5 mm od vsakega vogala in utorom na sredini, z izbiro »Ohrani luknje in majhne dele« podaljšana za 40 mm: luknje so še vedno okrogle in 5 mm od vogalov, utor je še vedno na sredini.](shot:group-keep-parts)

## Povezovanje v sveženj

Včasih naj deli samo ostanejo skupaj, ne da bi postali eno – na primer bel logotip na črni plošči za večbarvni tisk. Za to je {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), kot v Tinkercadu. Sveženj lahko premikaš, vrtiš in mu spreminjaš velikost kot obliki, a nič se ne izračuna:

- Vsak del obdrži svojo barvo in ostane telo ali luknja. Nastavitve svežnja imajo iste kartice kot skupina: {{ui:inspector.solid}} in {{ui:inspector.hole}} za cel sveženj (ki obdržita barve delov), {{ui:inspector.transparent}} ([[T]]) in {{ui:inspector.multicolor}} ([[Shift]]+[[M]]); z izklopljeno večbarvnostjo se sveženj prikaže in izvozi v eni barvi. {{ui:inspector.separateParts}} sveženj razdre, kot [[Ctrl]]+[[Shift]]+[[G]].
- Luknje ne režejo. Ko sveženj združiš v skupino z drugimi deli, njegove luknje režejo te dele, še vedno pa ne lastnih teles svežnja, kot v Tinkercadu. Tako lahko na primer čep z luknjo ob sebi kot sveženj uporabljaš znova in znova.
- Pri izvozu kot STL, 3MF ali OBJ je vsak del svoje telo; v 3MF in OBJ s svojo barvo.

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) sveženj spet razdruži, [[E]] ga odpre za urejanje kot skupino. Posnetja, zaokrožitve in izdolbljenje na svežnju ne gredo, ker ni eno samo telo: za to ga združi v skupino ali urejaj njegove dele posamezno. Če naj luknja v svežnju reže tudi lastna telesa svežnja, sveženj razdruži in njegove dele združi v skupino ([[Ctrl]]+[[G]]).

## Presek

{{ui:editor.tool.intersect}} obdrži samo to, kar imata dve ali več teles skupnega. Gumb je na traku v skupini {{ui:editor.group.combine}} in ostane siv, dokler ne označiš vsaj dveh oblik. Položi dve prekrivajoči se obliki drugo čez drugo, označi obe in klikni nanj. Tako na primer iz valja in kvadra nastane kos z okroglo in ravno stranjo. Skupina pri tem šteje tako, kot izgleda, torej z izvrtinami. Če je označena tudi luknja, ostane to, kar imajo vsa telesa skupnega z vsemi luknjami. Če si obliki ne delita ničesar, se nič ne spremeni in sporočilo to pove. Prvi klik pokaže skupni del, preden se uveljavi: izbrani obliki postaneta prosojni, skupni del pa je narisan zeleno. Vsako obliko lahko izbereš in premakneš posebej, zeleni del pa ji sledi; drugi klik na {{ui:editor.tool.intersect}} ga uveljavi, [[Esc]] zapre predogled. Oblike s preveč trikotniki za predogled, na primer velike uvožene mreže, se presekajo že ob prvem kliku.

![Presek škatle in krogle: ostane le skupni del, tu še skupaj z obema prosojnima izvirnikoma.](shot:intersect)

{{ui:editor.tool.hull}} ovije izbrane oblike v eno konveksno telo, kot bi jih zavil v skrčljivo folijo: najmanjše telo brez vdolbin, ki jih vse zajame. Polkrogla na valju postane kupola brez stopnice, štirje valji v vogalih škatla z zaobljenimi vogali, dve krogli kapsula. Luknje v izboru se iz ovojnice izrežejo potem. Deli ostanejo v njej: {{ui:group.edit}} odpre ovojnico kot skupino, premik dela v njej in zaprtje pa ovojnico zgradi na novo. Ovojnica je mreža, zato so na okroglih oblikah vidne ploskvice, orodja za robove pa z njo delajo kot z vsako mrežo. Če so izbrane samo luknje, je ovojnica sama luknja: dve valjasti luknji izrežeta režo. Ovojnica zapolni vse, kar je v njenih delih votlo: cev, valj, izvotljen z orodjem {{ui:editor.tool.hollow}}, del, združen s svojimi luknjami. V Lastnostih vklopi {{ui:inspector.hullKeepHoles}}, da ostanejo odprte: ovojnica tedaj zapolni le prostor med deli, vdolbina ob strani dela pa prav tako ostane.

![{{ui:editor.tool.hull}}](shot:tool-hull)

{{ui:editor.tool.blend}} poskrbi, da izbrane oblike mehko prehajajo druga v drugo, kot bi bile iz gline: nos na glavi, gumb na pokrovu. Izberi dve ali več teles, ki se dotikajo ali so blizu, in klikni orodje. {{ui:inspector.blendRadius}} med lastnostmi pove, kako blizu morajo biti ploskve, da preidejo druga v drugo, {{ui:inspector.surfaceDetail}} pa, kako natančno se to izračuna. Oblike se združijo, dokler vrzel med njimi ni večja od polovice te razdalje. Zunaj prehoda vse ohrani ravne ploskve in ostre robove. Deli ostanejo v njem: {{ui:group.edit}} jih odpre, in ko del premakneš in zapreš, se zlijejo na novo. Luknje v izboru se izrežejo na koncu. Rezultat je mreža brez natančnih ploskev za zaokrožitev ali izvoz STEP, in kjer oster rob teče skozi prehod, je polnilo lahko videti nekoliko neravno.

![Krogla na stebričku na plošči, zlite skupaj: prehodi so mehki, robovi plošče ostanejo ostri.](shot:blend)

{{ui:editor.tool.adapter}} poveže dve telesi s tretjim: izberi dve s prostorom med njima in novo telo teče od obrisa konca enega do obrisa konca drugega. Okrogel priključek na kvadraten kanal, zobnik na gred, katerega zobje se nadaljujejo v adapter, lok od zgornje ploskve do strani. Drugače kot {{ui:editor.tool.hull}} teles ne ovije: ostaneta, kot sta, adapter pa je samostojno telo. Okno najde konca, ki sta obrnjena drug proti drugemu, in pokaže adapter, preden ga ustvariš; za vsako telo lahko izbereš tudi drugo stran. Če želiš stran izbrati kar na modelu, pritisni {{ui:adapter.pick}} in jo klikni na enem od obeh teles; poševna ali okrogla ploskev vzame stran, ki ji je najbližja. Znotraj je zapolnjen, ima prehod s steno ({{ui:adapter.inside.wall}}) ali prehod od odprtine enega telesa do odprtine drugega ({{ui:adapter.inside.openings}}). {{ui:adapter.smooth}} ravne stene spremeni v krivulje, {{ui:adapter.reach}} pa pusti adapterju, da se začne znotraj teles, pri zaobljenih koncih ali da ju poznejša skupina dobro poveže. {{ui:adapter.keepSize}} vodi adapter po krivulji in ga v zavoju ohrani enako debelega kot na koncih, za cev ali gibko cev; brez tega se poševen ali ukrivljen del stanjša. Med dvema različnima koncema se velikost takrat spreminja enakomerno. Tako kot ovojnica je adapter mreža, zato imajo okrogle oblike vidne ploskvice.

Konec se lahko na svoje telo tudi natakne, tako da se adapter da spet sneti. Za vsako telo izberi {{ui:adapter.join.plug}} ali {{ui:adapter.join.sleeve}}: čep gre v odprtino telesa, objemka čez njegovo zunanjo stran, oba pa sledita tamkajšnjemu obrisu, okroglemu ali ne. {{ui:adapter.joinDepth}} je na začetku 10 mm, {{ui:adapter.joinGap}} 0,2 mm na vsaki strani ali zračnost tvojega tiskalnika, ko jo izmeriš s preizkusom prileganja. Telo mora po tej globini ohraniti svojo širino; okno pove, kjer je ne.

![{{ui:editor.tool.adapter}}](shot:tool-adapter)

{{ui:editor.tool.cookieCutter}} v skupini {{ui:editor.section.splitShape}} naredi iz izbora modelček za piškote: tanko steno okoli obrisa, visoko 15 mm, in raven rob, širok 4 mm in visok 2 mm, okoli njenega vznožja, tako da modelček stoji na robu in ima palec na kaj pritisniti. Izberi en uvožen SVG ali eno telo iz skice in uporabi se njegov lastni obris. Ležeče besedilo da lastne krivulje svojih črk. Vsaka druga oblika, sestavljena, uvožena mreža ali več delov, da tisto, na čemer stoji: obris, ki ga delovna ravnina prereže skozi njo, zato jo najprej postavi na delovno ravnino. Deli, ki se prekrivajo, dajo en obris okoli vseh, kot bi bili združeni v skupino; ločeni deli dajo vsak svoj modelček v istem svežnju. Obris se zrcali z leve na desno: modelček se natisne stoječ na robu in se za rezanje obrne, tako da besedilo ali logotip pride na testo pravilno obrnjen. Vrh stene se zoži v rezilni rob, širok 0,4 mm. Luknje v obrisu, notranjost črke e ali a, dobijo lastne stene, tako da se tudi izrežejo iz piškota. So lastno telo v svežnju, {{ui:cookieCutter.part.innerWalls}}: če naj se besedilo ali vzorec v testo le vtisne namesto izreže, jih v Lastnostih naredi nižje. S steno 15 mm in testom debeline 5 mm notranje stene 12 mm vtisnejo 2 mm globoko. Notranje stene, nižje od zunanje, imajo namesto rezilnega roba raven vrh: samo pritiskajo, rob pa bi pustil tanke konice, ki se odlomijo, in žlebove, v katerih se ujame testo. Če želiš rob, jim ga daj v Lastnostih. Dva mostička ob robu, na strani, na katero pritiska roka, držita vsako notranjo steno ob steni okoli nje, razporejena naokoli, široka 4 mm in visoka 3 mm. Vsak mostiček stoji s celo širino na stenah, na sredini stranice, ki teče vzdolž obrisa, in nikoli čez drug del. Deli drug ob drugem, na primer črke imena, se povežejo tudi med sabo, najbližji najprej, tako da mostički tečejo kot mreža skozi vse in je držana tudi črka sredi besede. Klik na orodje odpre majhno okno: tam namesto mostičkov izbereš {{ui:cookieCutter.support.plate}}, ki zapolni cel obris na strani, kjer pritiskaš, je stabilnejša in se bolje drži tiskalne plošče, a ne dovoli več iztisniti testa od zadaj. {{ui:cookieCutter.fillet}} doda majhne naklone 45° tam, kjer stene stojijo na robu, mostičkih ali plošči, da se tanki deli, kot pika nad i, ne odlomijo; so lastno telo v svežnju. Tam nastaviš tudi, za koliko so notranje stene nižje in ali se obris zrcali; vrednosti ostanejo za naslednji modelček. Njihovo višino spreminjaj v Lastnostih kot višino roba. Modelček nadomesti izbor s svežnjem teles iz skice, {{ui:group.edit}} ga odpre. Stena, notranje stene in rob so načini polnila skice, črta zunaj silhuete: debelino, višino ali barvo vsakega spreminjaj v Lastnostih, tam tudi {{ui:prop.sketchCuttingEdge}} stene (0 za raven vrh). Kjer ostra krivina ne pusti prostora za posnetje z obeh strani, se stena posname samo zunaj, do istega roba. Kjer obrisa sploh ni mogoče posneti - logotip z ostrimi konicami, obris, izrezan iz trikotnikov telesa -, se rob namesto tega zgradi v drobnih stopnicah po 0,1 mm, ki jih tiskalna plast 0,2 mm ne loči od naklona; taka stena je mreža trikotnikov, ne natančno telo. Če želiš obris ohraniti, kot je narisan, modelček zrcali nazaj z {{ui:editor.tool.mirror}}, {{ui:mirror.leftRight}}. Deluje tudi slika PNG ali JPG: ob uvozu se obriše v telo iz skice in modelček sledi temu.

![{{ui:editor.tool.cookieCutter}}](shot:tool-cookie-cutter)

{{ui:editor.tool.loftSketches}} poveže dve telesi iz skice ali uvožena SVG v eno telo: obris spodnjega spodaj, obris zgornjega zgoraj, z ravnimi stenami vmes. Tako nastane lijak, prehodni kos iz kvadrata v krog ali okvir, ki se navzgor oži. Postavi telesi drugo nad drugo, kamor spadata, premaknjeni in zavrteni, kot želiš, izberi obe in klikni orodje. Prehod sega od dna spodnjega telesa do vrha zgornjega.

Vsako od obeh potrebuje natanko en obris. Če ima luknjo, na primer obroč, jih potrebuje drugo prav toliko, in tudi luknje dobijo prehod: dva obroča dasta votlo steno. Skica, zgrajena kot črta (črta zunaj, znotraj ali na sredini pod Lastnosti), šteje kot tak obroč. Uvožen SVG pride zapolnjen; da postane obroč, mu pod Lastnosti daj črto. Obe telesi morata ležati ravno; nagnjenih orodje ne sprejme.

Prehod je natančno telo CAD; orodja za robove in izvoz STEP ga vzamejo kot eno telo. Obe skici ostaneta v njem: {{ui:group.edit}} ju odpre kot skupino, in če tam eno premakneš ali spremeniš ali urediš njeno skico in zapreš, se prehod zgradi na novo. {{ui:editor.tool.ungroup}} obe skici spet sprosti. Za dva pravokotnika, kroga ali večkotnika je med oblikami tudi oblika Prehod, katere konca nastaviš s številkami.

S tremi do dvanajstimi skicami gre prehod skozi vse: na primer ladijski trup skozi rebra ali trup letala. Zloži jih ležeče drugo nad drugo, vsako na svoji višini in z enim obrisom; tiste vmes dajo svoj obris na polovici višine. {{ui:inspector.loftSmooth}} v nastavitvah vodi stene v eni krivulji skozi vse obrise; brez tega gredo naravnost od vsake skice do naslednje. Končano telo zavrti, da trup leže.

Ko skupina ali skupina znotraj nje vsebuje okrogle luknje (valje kot luknje), njeno okno pokaže drsnik {{ui:inspector.groupHoleDiameter}} za vse hkrati in stikalo {{ui:inspector.groupHolesOneByOne}}, ki našteje vsako luknjo z njenim lastnim premerom. Vsaka luknja obdrži svoje središče in svojo globino; skupine se zgradijo na novo od znotraj navzven, tako kot to storita {{ui:group.edit}} in {{ui:group.done}}, v enem koraku razveljavitve. Plošče, oznake, kode QR, ventilatorji, zložljivi ročaji, letve French cleat, energijske verige, vložki za orodje in svežnji ostanejo nespremenjeni, štejejo pa samo okrogle luknje: kvadratne ali ovalne se ne spremenijo. Drsnik deluje, ko ga spustiš ali vpišeš vrednost, ne pa pri vsakem vmesnem koraku. Luknje iste velikosti, enakomerno razporejene po enem krogu, na primer luknje za vijake prirobnice, narejene s krožnim vzorcem, dobijo še {{ui:inspector.groupHoleCircle}}: premakne jih proti središču kroga ali stran od njega, tako da ima krog nov premer, luknje pa obdržijo velikost. Luknja v sredini, luknje druge velikosti, vogali podolgovatega pravokotnika in mreže lukenj so izpuščeni; štirje vogali kvadrata štejejo. Lok potrebuje vsaj štiri luknje.

## Izrezovanje enega telesa iz drugega

Pri delih, ki morajo ustrezati drug drugemu, gred v puši ali vijak v ohišju, narediš en del in ga izrežeš iz drugega. Izberi obe telesi in klikni {{ui:editor.tool.cutOut}} v območju {{ui:editor.group.combine}} ali klikni z desno tipko in ga izberi tam. Okno navede del, ki ostane, in telo, ki dobi votlino; layerling vzame manjše telo za del, {{ui:cutOut.swap}} pa ju zamenja. {{ui:cutOut.clearance}} naredi votlino okoli dela toliko večjo: 0 ustreza natančno, 0,2 mm je običajna zračnost za natisnjeno ujemanje. {{ui:cutOut.apply}} izreže kopijo dela iz drugega telesa in pusti sam del tam, kjer je. Rezultat je skupina: {{ui:editor.tool.ungroup}} rez spet razstavi. Kadar jedro CAD dela ne zmore povečati, na primer mreže ali vdolbine z najmanjšim polmerom, ga poveča kot mrežo: vdolbina ima tedaj zaobljene robove in je sestavljena iz trikotnikov. To deluje pri delih z največ 3000 trikotniki. Če jih ima del več, je v oknu orodja gumb {{ui:contextMenu.simplify}}. Besedilo, skica, SVG ali njihova skupina običajno namesto tega raste prek svojih obrisov, ne glede na to, koliko trikotnikov ima.

![{{ui:editor.tool.cutOut}}](shot:tool-cut-out)

Z možnostjo {{ui:cutOut.keepBoth}} je del samo rezalna oblika: telo pride ven v dveh kosih na svojem mestu, tisti z vdolbino in kos, ki je ležal v rezalni obliki, rezalna oblika pa se izbriše. Tako v enem koraku pride ven odsek trupa ali pokrov škatle. Rezalna oblika je lahko katero koli telo, tudi skupina ali uvožena mreža. Z zračnostjo kos ohrani velikost, vdolbina pa se poveča, tako da med njima ostane prostor.

Ko izbereš tri ali več trdnih teles, layerling izbere telo, ki se prekriva z največ drugimi, in izreže vse votline v enem koraku; drugo lahko izbereš pod {{ui:cutOut.host}}. Deli ostanejo, kakršni so, {{ui:cutOut.clearance}} velja za vse, {{ui:editor.tool.ungroup}} pa loči vsako votlino posebej; {{ui:cutOut.keepBoth}} je na voljo samo za dve telesi.

Kadar votla rezalna oblika, na primer cev ali izdolbeno telo, znotraj pusti prosto jedro, vklopi {{ui:cutOut.removeLoose}}, da odstraniš tudi ta kos; telo ostane ena skupina in povsod, kjer je mogoče, ohrani natančno obliko.

## Izsekovanje obrisa skozi telo

Če želiš izrezati obris enega telesa naravnost skozi drugo ali do izbrane globine, najprej izberi pečat, nato telo za izsekanje, in klikni {{ui:editor.tool.punch}} v območju {{ui:editor.group.combine}} ali ga izberi z desnim klikom. Telesi se ne rabita dotikati: pečat lahko stoji kjer koli pred telesom, šteje le njegov obris, gledan v smeri ({{ui:punch.axis}}). Čajnik nad ploščo tako v njej pusti odprtino ali žep v obliki čajnika. layerling začne z osjo, vzdolž katere pečat stoji najdlje od telesa; X poteka od leve proti desni, Y od spredaj nazaj, Z navzgor. Izberi {{ui:punch.depthThrough}} za rez popolnoma skozi, ali {{ui:punch.depthLimit}} in nastavi {{ui:punch.depth}} za vdolbino z ravnim dnom, merjeno s strani, na kateri stoji pečat, od najbolj zunanje točke telesa pod obrisom. {{ui:punch.swap}} zamenja vlogi, {{ui:punch.clearance}} pa odprtino stransko naokoli poveča, 0,2 mm za natisnjen del, ki se mora prilegati. {{ui:punch.apply}} združi odprtino s telesom kot natančno telo skice, nastavljeno kot luknja, zato jo {{ui:editor.tool.ungroup}} spet odstrani; pečat ostane, kjer je. Premakni ali zavrti ga in izsekaj znova za drugo odprtino.

![{{ui:editor.tool.punch}}](shot:tool-punch)

Pri {{ui:punch.depthThrough}} možnost {{ui:cutOut.removeLoose}} zapolni tudi notranje obroče votlega obrisa, tako da v izrezu ne ostane prosto jedro.

## Podiranje opečnega zidu v ruševino

{{ui:editor.tool.ruin}} poruši del opečnega zidu. Drugo telo pokaže, kateri.

![Okno Ruševina na zidu iz ohlapnih opek s kroglo nad delom, ki se podre: predogled kaže, kaj ostane, z razcefranim robom, polomljenimi opekami, Še en zlom in Podri.](shot:ruin)

1. Zidu ali hiši dodaj ločene opeke: površinsko teksturo {{ui:surfaceTexture.bricks}} z vklopljenima {{ui:inspector.surfacePatternPart}} in {{ui:inspector.surfaceBrickLoose}}, glej [Postavljanje in nastavljanje oblik](chapter:shapes).
2. Postavi poljubno obliko, na primer kroglo ali škatlo, čez porušeni del.
3. Izberi obe in klikni {{ui:editor.tool.ruin}}. Predogled pokaže, kaj ostane; obliko lahko še premikaš.
4. Klikni {{ui:ruin.apply}}.

Opeke znotraj oblike padejo. Padejo tudi tiste, ki izgubijo večino opore, in vse, kar ostane viseti prosto. Zid za njimi se zlomi ob fugah, stopničasto, kot pravo zidovje. {{ui:ruin.ragged}} določa, kako neraven je rob, z {{ui:ruin.another}} pa ob njem padejo druge opeke.

- {{ui:ruin.rough}} naredi rob manj urejen: pri 0 ostanejo opeke cele in zid se zlomi stopničasto, pri višjih vrednostih se opeke ob robu prelomijo na pol in zid se kruši neenakomerno. V obeh primerih ostane natančno telo.
- Brez {{ui:ruin.wall}} odpadejo le opeke, za star zid, ki je izgubil del lica.
- Oblika ostane. Premakni jo in jo uporabi znova ali jo izbriši.
- Zid ostane natančno telo: zaokrožitve še delujejo in v izvozu STEP je z vsako preostalo opeko.
- Nastavitve površinske teksture potem izginejo, ker bi spreminjanje znova položilo ves zid. [[Ctrl]]+[[Z]] jih vrne.
- Opek, prekritih z ometom, še ni mogoče odlomiti. Najprej odstrani omet.

## Urejanje skupine

Če je izvrtina ratala premajhna, skupine ni treba razdružiti in zgraditi znova. Izberi skupino in v njenih nastavitvah klikni {{ui:group.edit}}, v seznamu objektov ikono mape, ali pritisni [[E]]. Dvoklik na skupino naredi isto, kot v Tinkercadu, tudi pri svežnju; kdor tega ne mara, izklopi {{ui:workspace.doubleClickOpensGroup}} v nastavitvah. Del se sicer premakne šele, ko je kazalec potegnjen nekaj pikslov daleč, tako da nespretni klik ali dvoklik nič ne premakne. Deli zdaj ležijo posamezno in jih spreminjaš z vsemi orodji: luknjo povečaš, telo premakneš, luknjo dodaš.

![Skupina v urejanju: spodaj je vrstica z Prekliči in Končano, seznam objektov kaže dele.](shot:open-group)

Spodaj v sliki se pokaže vrstica. {{ui:group.done}} skupino ponovno izračuna, z njenim imenom, barvo in stanjem kot telo ali luknja. {{ui:common.cancel}} jo vrne nespremenjeno.

Če je eden od delov sam skupina, ga urejaš prav tako, in tako naprej, tako globoko, kot sega tvoj načrt. Vrstica kaže, kje si, na primer »Držalo › Vijačni steber«. {{ui:group.done}} in {{ui:common.cancel}} vedno zaključita najnotranjejšo skupino in te vrneta eno raven nazaj. Dokler si v skupini, lahko urejaš samo skupine pod njenimi deli; za drugo najprej zaključi.

Za razliko od {{ui:editor.tool.ungroup}}, ki skupino dokončno razpusti, urejanje skupino ohrani: ime in nastavitve ostanejo, z {{ui:common.cancel}} pa se lahko kadarkoli vrneš.

Opomba: posnetja in zaokrožitve, ki si jih položil na **celotno** skupino, se pri ponovnem izračunu izgubijo. Na to opozori vrstica.

## Rezanje

{{ui:editor.tool.split}} v področju {{ui:editor.section.splitShape}} razreže izbor z ravnino na dva dela – na primer del, ki je prevelik za tiskalno posteljo, ali takega, v katerega želiš pogledati. Označi eno ali več teles ali lukenj in klikni nanj. Prosojna ravnina kaže natanko, kje je rez; spremeni se šele, ko ga uporabiš.

![{{ui:editor.tool.split}}](shot:tool-split)

- {{ui:split.orientation}}: **X** reže navpično med levo in desno, **Y** med spredaj in zadaj, **Z** vodoravno med zgoraj in spodaj. Osi se imenujejo kot v kartici lege, Z kaže navzgor; ravnina se začne z Z.
- {{ui:split.workplane}}: {{ui:split.workplaneParallel}} položi ravnino vzporedno z delovno ravnino, {{ui:split.workplaneAcrossX}} in {{ui:split.workplaneAcrossY}} jo postavita pravokotno nanjo, prečno na njeno smer X ali Y. Če izhodišče delovne ravnine seka izbor, gre ravnina skozenj, sicer skozi sredino. Vrstica se prikaže le, ko delovno ravnino premakneš ali zasukaš: na osnovni plošči bi naredila isto kot X, Y in Z. Tako z [[W]] postaviš delovno ravnino na poševno ploskev in režeš natanko tam, brez vrtenja drsnikov.
- {{ui:split.position}}: kje gre ravnina skozi, z drsnikom ali kot številka. Začne se na sredini. Lahko tudi povlečeš puščično konico na ravnini; ravnina se potem premika po korakih po 0,1 mm vzdolž puščice.
- {{ui:split.seeThrough}}: Prikaži dele za razdelitev prosojno, samo v pogledu: projekt se ne spremeni. Tipka [[T]].
- Puščične tipke [[←]], [[→]], [[↑]], [[↓]] prav tako premikajo ravnino za enak korak mreže kot pri premiku telesa ([[Shift]] grobo, [[Alt]] fino), tako pri {{ui:split.modeSplit}} kot pri {{ui:split.modeStretch}}.
- {{ui:split.pickFace}}, gumb pod lego, položi ravnino na ploskev: klikni nanj in nato na ploskev. Smer, oba zasuka in lega se nastavijo ustrezno. Medtem ko izbiraš, modra ravnina pod kazalcem kaže, katero ploskev prevzame. Gre tudi ploskev neoznačenega telesa, da po njej poravnaš rez – ravnina pa ostane znotraj izbora. [[Esc]] konča izbiranje in pusti ravnino, kjer je bila.
- Po {{ui:split.pickFace}} se pod gumbom pojavi polje {{ui:split.fromFace}} z 0: pove, kako daleč je ravnina od izbrane ploskve. Vpiši -25 in ravnina se pomakne 25 mm pod ploskev, 10 in se pomakne 10 mm nadnjo, tako da rez na stalni razdalji od ploskve ne zahteva računanja. Lega ravnine zgoraj še naprej kaže pravo višino. Polje izgine, takoj ko ravnina dobi drugo usmeritev ali zasuk.
- Dokler vlečeš puščico ravnine, oznaka ob kazalcu kaže, za koliko si jo premaknil od prijema, na primer +12,50 mm; v nasprotni smeri puščice ima število minus. Pri {{ui:split.modeStretch}} deluje enako, ob spustu pa oznaka izgine.
- Dva vrtljiva drsnika spodaj vrtita ravnino okoli drugih dveh osi, do 180° v vsako smer, za poševen rez. Lahko ju kombiniraš.

{{ui:split.apply}} ali [[Enter]] razreže, [[Esc]] prekine (pri izbiranju ploskve prvi [[Esc]] konča samo izbiranje). Vsak predmet, skozi katerega gre ravnina, postane dve zaprti telesi, poimenovani po svoji strani, na primer »Kvader (Z+)« in »Kvader (Z-)«; predmeti, ki jih zgreši, ostanejo, kot so. Iz luknje nastaneta dve luknji, izdolbeno telo pa obdrži svojo votlino. Obe polovici ostaneta, kjer sta bili – za tisk vsako z {{ui:editor.tool.layFlat}} položiš na njeno ploskev reza.

{{ui:split.pieces}} razreže naenkrat na več kot dva kosa, do 10: ravnine stojijo v enakih razmikih v smeri ravnine čez ves izbor, zato 4 pri 100 mm visokem kvadru, razrezanem vodoravno, da štiri 25 mm visoke kose. Enaka dolžina pomeni enak razmik med ravninami, ne enake prostornine. Lega se takrat ne uporabi, izbrana ploskev določi le smer, prikažejo pa se vse ravnine. Vsak rez dobi spojnike, nastavljene spodaj, kosi se imenujejo po telesu in so šteti v smeri ravnine, od »Kvader (1/4)« do »Kvader (4/4)«, en Razveljavi pa vrne vse rezanje.

{{ui:split.modeFit}}, tretji način, razreže del, ki je prevelik za tvoj tiskalnik, na čim manj kosov, da vsak pride na podlogo, hkrati v X, Y in Z. Podloga se vzame iz tiskalnika, izbranega v nastavitvah načrta (brez tiskalnika iz delovne ravnine, brez višine tiska); {{ui:split.fitWidth}}, {{ui:split.fitDepth}} in {{ui:split.fitHeight}} jo spremenijo za ta rez. Vsak kos ohrani {{ui:split.fitMargin}} od robov podloge, čep, lastovičji rep, nasadni spoj, zob ali oprijemno rebro, ki štrli iz kosa, pa šteje k njegovi dolžini, tako da pride na podlogo tudi kos, ki ga nosi. Plošča pokaže mrežo in največji kos, še preden režeš. Spojniki se držijo stran od rezov, ki križajo njihovo ploskev, zato noben čep ni prerezan; lastovičji rep, nasadni spoj in ozobje gredo le pri delu, rezanem v eni smeri. Pri rezu v eni smeri so kosi oštevilčeni kot zgoraj, v več smereh pa poimenovani po svoji legi, na primer »Box (X2 Y1)«. Nato se vsak kos znova izmeri in vrstica stanja pove, ali vsi pridejo na podlogo, ali našteje tiste, ki ne. Na pravokotni podlogi se del preizkusi tudi zasukan za 90° in izbere se način z manj kosi; plošča takrat pove, naj kose položiš na podlogo zasukane.

{{ui:split.modeColors}}, četrti način, razreže pobarvano ali večbarvno telo na en poln kos za vsako barvo, za tiskalnik brez menjalnika filamenta: vsak kos natisni v njegovem filamentu in jih nato zlepi. Barve pridejo iz orodja {{ui:paint.title}} na enem telesu ali iz delov enega modela v lastnih barvah, izbranih skupaj. Skupina, izrezana v eno telo, z vklopljenim stikalom {{ui:inspector.multicolor}} se razreže enako, njene luknje pa ostanejo v kosih. Plošča našteje najdene barve; tista z največjo površino je ostanek telesa, druge se izrežejo iz njega. Vsaka barva seže v telo tako globoko, kot nakazuje njena velikost: napis milimeter ali dva, madež nekaj, pobarvana glava do sredine. Znotraj vsaka točka dobi barvo najbližje površine, zato madež postane čep, ki sedi v ležišču ostanka. {{ui:split.colorDepth}} določa, kako globoko lahko barva seže največ. Z vklopljenim {{ui:split.colorFit}} gre vsak kos, ki je še vedno prevelik za ploščo, naprej skozi {{ui:split.modeFit}}, z njegovo ploščo, robom in spojniki; barvni kosi sami ne dobijo spojnikov, na mesto jih postavi njihova oblika. Barva, premajhna ali pretanka za rez, ostane pri kosu okoli nje, in vrstica stanja to pove. Barvanje iz rezalnika, ki ga prinese 3MF, šteje prav tako: pride kot barvanje na telesu. Več teles, ki je vsako zase zaprto, na primer škatla, postavljena na drugo, ohrani svojo obliko: vsako se razdeli samo po svoji poslikavi, kjer pa se dve prekrivata, prekrivanje dobi barva z manjšo površino.

Telo, pobarvano samo z {{ui:paint.mode.height}}, se pri samodejni globini razdeli naravnost po ravninah svojih pasov: pas okoli sredine kvadra postane raven obroč med dvema ploskima polovicama, ne piramida tam, kjer se srečajo šivi s štirih strani. Barvni kosi ne dobijo spojnikov; dobijo jih le rezi iz {{ui:split.colorFit}}. Če se vsak kos prilega na ploščo, se nič ne reže, zato spojnikov ni, in vrstica stanja to pove.

![Plošča Razdeli s 4 kosi: tri ravnine razrežejo visok kvader na štiri enako visoke kose.](shot:split-pieces)

{{ui:split.connectors}} spet poravnajo polovici, kot to delajo orodja za rez v PrusaSlicerju, OrcaSlicerju in Bambu Studiu. Z možnostjo {{ui:split.connectors.none}}, ki je privzeta, se razdeli, kot je opisano zgoraj. {{ui:split.connectors.dowels}} naredi luknjo v vsaki polovici in ločene moznike, ki gredo v obe: mozniki pridejo kot tretje telo, ki stoji poleg polovic na njunem dnu, da jih natisneš z njima – stoje so v plasteh okrogli kot njihove luknje, in prav to meri preizkus ujemanja. {{ui:split.connectors.plugs}} postavi okrogle čepe na polovico, katere ime se konča z minusom, luknje zanje pa naredi v drugi polovici. Spojniki gredo noter pravokotno na ravnino, kakorkoli je zasukana, vsak s svojim premerom in 1,2 mm materiala do vsakega roba ploskve reza, dva pa dvakrat toliko narazen. Vsak ločen kos ploskve reza dobi svoje, enakomerno razporejene po njem: {{ui:split.connectorCount}} pove, koliko, 0 pa to prepusti velikosti kosa, vsaj dva. Kos, ki je premajhen za enega, ne dobi nobenega, spojnik pa izpade tam, kjer je polovica tanjša, kot je njegova luknja globoka – ostali pa se najprej razporedijo po mestih, kjer imata obe polovici prostor, tako da dva moznika sedeta drug ob drugem na debelem delu, namesto da bi eden padel na tanko mesto; plošča to pove, preden razdeliš, beli obročki na ravnini pa kažejo, kam pridejo. Če ne gre noben, se deli razdelijo brez njih, in vrstica stanja to pove.

- {{ui:split.connectorDiameter}} je premer moznikov in čepov, na začetku 5 mm.
- {{ui:split.connectorDepth}} pove, kako globoko gre vsaka luknja v svojo polovico. Moznik je dvakrat toliko dolg manj 0,6 mm, čep pa 0,3 mm krajši od svoje luknje, da nikoli ne stojita na dnu luknje in se polovici povsem zapreta. Mozniki in čepi imajo na koncih majhno posnetje, vsaka luknja pa ga ima ob ustju, da je razlezena prva plast ne zoži. Ti odmiki na koncih (0,3 mm, tudi pri obroču in utoru) se pri toleranci pod 0,2 mm manjšajo z njo, pri 0 pa izginejo.
- {{ui:split.dowelBase}} pri {{ui:split.connectors.dowels}} postavi proste moznike na skupno ploščo, ki se drži podlage, za tiskalnike, katerih premična podlaga zamaje stoječe dele. Vsak moznik stoji na majhni izboklini v ležišču plošče; po tisku vsakega zazibaj, dokler se ne odlomi, tako kot zatič preizkusa ujemanja.
- {{ui:split.dowelFilament}}, pri {{ui:split.connectors.dowels}}, vzame za zatiče koščke filamenta 1,75 mm, za ploščo, ki je pretanka za natisnjen moznik. Luknje so narejene za filament in potrebujejo malo prostora, zato jih dobi že plošča od 3 mm, mozniki pa se ne tiskajo. Plošča z nastavitvami pove, kako dolge koščke odrežeš: enega za vsak par lukenj.
- V predogledu vsak moznik, košček filamenta in čep poleg tega leži skozi ravnino kot prosojno telo. Tako vidiš, kje bodo in kako globoko segajo, tudi pri tanki plošči, kjer rezno ploskev gledaš z roba. Ko je {{ui:split.connectorCount}} na 0, se njihovo število ravna po velikosti rezne ploskve: pri krajšem rezu je lahko eden manj. Če želiš število ohraniti, ga nastavi sam.
- {{ui:split.connectorClearance}} je prostor med moznikom ali čepom in njegovo luknjo. Ko izmeriš zračnost svojega tiskalnika s preizkusom ujemanja (v poglavju o tiskanju), se začne z njo, sicer z 0,2 mm.

**{{ui:split.connectors.lip}}** je za votle dele, na primer dolgo cev ali piščal, ki ne gre na tiskalno ploščo. Obroč okoli odprtine stoji na polovici, katere ime se konča z minusom, in sede v poglobitev v drugi: potisni polovici skupaj. Narejen je iz notranjega dela stene, zato notranjost ostane gladka, zunanjost pa ohrani obliko, okroglo ali oglato. {{ui:split.lipDepth}} pove, kako globoka je poglobitev; obroč je 0,3 mm krajši in ima na koncu stopnico, ki ga vodi noter. Pri {{ui:split.lipWidth}} 0 je obroč debel za polovico stene, največ 3 mm; vneseš lahko tudi svojo vrednost. {{ui:split.connectorClearance}} je prostor med obročem in poglobitvijo. Vsak votel kos ploskve reza dobi svoj obroč. Polna ploskev ga ne dobi, prav tako ne taka z manj kot približno 1,8 mm stene okoli odprtine; okno to pove pred rezanjem, bele črte na ravnini pa pokažejo, kje bo obroč. Kjer se zunanja stena za ploskvijo reza zoži (na primer pri votli krogli ali stožcu) ali je druga polovica kratka, se nasadni spoj samodejno naredi bolj plitek do 2 mm, da ob utoru in nad njegovim dnom ostane dovolj stene, plošča pa pokaže uporabljeno globino; če ne gresta niti 2 mm, se izpusti.

{{ui:split.connectors.dovetail}} drži polovici skupaj brez lepila, kot rez z lastovičjim repom v OrcaSlicerju: letev, ki se od ploskve reza navzven širi, stoji na polovici, katere ime se konča z minusom, in teče naravnost čez ploskev reza od roba do roba; druga polovica dobi ustrezen utor, odprt na obeh koncih. Polovici potisneš eno v drugo s strani, vzdolž letve; potem ju prečno na rez ni več mogoče razdvojiti. Letve tečejo vzdolž daljše strani ploskve reza, in če telo seka ravnino v več kosih, tečejo na vseh v isto smer, da polovico nasuneš z enim gibom. {{ui:split.connectorCount}} je število letev drugo ob drugi na vsakem kosu; 0 to prepusti širini kosa, ena na vsakih šest širin letve, vsaj ena. Ob svoji široki zgornji strani letev obdrži polovico svoje širine in še 1,2 mm materiala do roba ploskve reza, dve letvi pa dvakrat toliko druga od druge. Kos, ki je za letev preozek ali v njeni smeri prekratek, ne dobi nobene, letev pa odpade tam, kjer je druga polovica tanjša, kot je globok njen utor. Beli obrisi na ravnini kažejo, kam pridejo: zapolnjeni pas je vznožje letve, črta okoli njega njena široka zgornja stran.

- {{ui:split.dovetailWidth}} je širina letve tam, kjer pride iz ploskve reza, na začetku 6 mm.
- {{ui:split.dovetailDepth}} pove, kako daleč štrli iz ploskve reza v drugo polovico, na začetku 4 mm. Utor je 0,3 mm globlji, da se polovici povsem zapreta. Ti odmiki na koncih (0,3 mm, tudi pri obroču in utoru) se pri toleranci pod 0,2 mm manjšajo z njo, pri 0 pa izginejo.
- {{ui:split.dovetailAngle}} pove, koliko se vsak bok nagne navzven od pravokotnice na ploskev reza, od 0° do 30°, na začetku 15°. Večji ko je, širša je zgornja stran letve in trdneje drži.
- {{ui:split.dovetailChamfers}}, na začetku vklopljeno, da koncema jezička in ustju utora majhen posnetek, da se pri potiskanju polovic najdeta. Izklopi ga za spoj, ki se konča poravnano, kot lastovičji rep v lesu ali izrezan s CNC-rezkalnikom ali plazemskim rezalnikom; posamezne robove lahko pozneje še vedno posnameš z orodjem za posnetje.
- {{ui:split.dovetailStop}}, sprva 0, zapre en konec jezičkov: utori se končajo toliko pred robom ploskve, zato spoja s te strani ni videti - primerno za pokrov ali sprednjo stran s čistim robom. Polovici potisni skupaj z odprtega konca. {{ui:split.dovetailStopEnd}} izbere konec: konec + leži proti +X, +Y ali +Z vzdolž osi, po kateri jezički najbolj tečejo. Predogled pokaže krajše jezičke.
- {{ui:split.dovetailAutoTurn}} je na začetku vklopljena: na stoječi ploskvi reza letve potekajo navzgor, po potrebi manjše, zato se natisnejo brez podpor (prečno čez stoječo ploskev bi štrlele vstran); na ležeči ploskvi reza jih položi vzdolžno, kjer gredo, in prečno, kjer ne, na primer na ozki ploskvi. Ko je izklopljena, velja {{ui:split.dovetailTurn}}: 0 jih položi vzdolžno, 90 prečno, kot vmes pa jih zasuče za toliko.
- Na tanki plošči, od 3 mm naprej, letve tečejo prečno čez ploskev reza, od ene strani plošče do druge, v nastavljeni velikosti: polovici potem potisneš skupaj od zgoraj, kot koščke sestavljanke.
- Če je {{ui:split.connectorCount}} 0, se letev, ki je za ploskev reza preširoka ali pregloboka, pomanjša, dokler ne gre, do 3 mm širine in 1,5 mm globine. Plošča nato pove, kakšno velikost je dobila.
- V predogledu vsaka letev poleg tega štrli iz ravnine kot prosojno telo, puščice na njenih koncih pa kažejo, v katero smer se polovici potisneta skupaj.
- {{ui:split.connectorClearance}} je prostor na vsaki strani med letvijo in njenim utorom, iz tvojega preizkusa ujemanja kot pri moznikih. Konca letve sta naokoli posneta, da najde utor, utor pa ima posnetje ob ustju. Pri 0 ni zračnosti niti na koncu jezička; od 0,2 mm je utor 0,3 mm globlji, kot je jeziček dolg, da jeziček nikoli ne stoji na dnu.
- Podokno si v tem brskalniku zapomni, kar spremeniš v teh nastavitvah (vrsto spoja, mere, posnetja, zračnost), in naslednjič začne z njimi.

Za tisk položi polovico z utorom na njeno ploskev reza, polovico z letvijo pa natisni obrnjeno, s ploskvijo reza zgoraj: boka letve se tedaj nagibata navzven le za svoj kot, kar se natisne brez podpor.

Pri {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} in {{ui:split.connectors.snaps}} stojijo čepi, rob, pero ali rebra vedno na polovici za puščico ravnine (minus polovici), luknje, poglobitev, utor ali reža pa so v polovici, kamor kaže puščica (plus polovici). Klikni {{ui:split.swapSides}}, da ravnino obrneš na mestu in polovici zamenjata vlogi brez premika reza. Lastovičji rep ju pri rezu zamenja sam, kadar ima polovica z minusom prostor za več njegovih utorov kot polovica s plusom, na primer pri delu, odebeljenem le na eni strani reza; tako vsak rez obdrži svoje jezike.

**{{ui:split.connectors.teeth}}** spremeni rez v izmenično vrsto prepletenih zob vzdolž dolge smeri vsakega dela rezne ploskve naravnost skozi vso debelino, zato se polovici ujameta in tiskata plosko brez podpor. Izberi {{ui:split.teethShapeTriangle}} za žagasto ali {{ui:split.teethShapeSquare}} za zobati spoj. {{ui:split.teethDepth}} določa skupno globino zob pravokotno na ravnino (polovica na vsako stran, 1,5 do 20 mm), {{ui:split.connectorCount}} število parov zob (0 samodejno), {{ui:split.teethTurn}} obrne smer, {{ui:split.connectorClearance}} pa nastavi zračnost na stran. Bel valovit trak na ravnini prikaže predogled; premajhni ali pretanki kosi se razrežejo ravno.
{{ui:split.teethEdge}} pusti na vsakem koncu vrste raven odsek brez zob. Kjer sta polovici ob robu okroglega dela prenizki za zob, se vrsta sama ustavi pred robom, da tam ne ostane tanek zob.

{{ui:split.connectors.magnets}} v vsako polovico postavi ležišče za okrogel magnet, nasproti čez rez, vsako z ožjo jamico za lepilo pod njim, kot jih naredi orodje {{ui:magnetPocket.title}}. Polovici držita skupaj in se vseeno razstavita. {{ui:magnetPocket.size}} ponuja običajne magnete od 2 × 1 do 12 × 3 mm, ali nastavi {{ui:magnetPocket.diameter}} in {{ui:magnetPocket.height}}; {{ui:split.connectorClearance}} je zračnost okoli magneta. Mesto brez dovolj stene ali debeline se izpusti. Pred vtiskanjem vsak par sestavi, da se privlači.

{{ui:split.connectors.snaps}} držijo polovici skupaj brez lepila. Dve tanki rebri stojita na minus polovici in gresta v režo v plus polovici; pri vstavljanju se upogneta druga proti drugi, izboklina na vsaki pa zaskoči v vdolbino v steni reže. Rebri ostaneta rahlo napeti ob reži, zato polovici sedita brez zračnosti in prileganje manj zavisi od tvojega tiskalnika. Nastavitve tega spoja so {{ui:split.snapDepth}} (7 do 14 mm), {{ui:split.snapThickness}} (0,8 do 1,6 mm) in {{ui:split.snapHold}} (0,2 do 0,5 mm, koliko zagrabi izboklina); {{ui:split.connectorCount}}, Postavi ročno in {{ui:split.connectorClearance}} delujejo enako kot pri drugih. Zračnost pod 0,1 mm se dvigne na 0,1 mm, sicer bi se rebri zataknili, in plošča to sporoči. Ploskev reza mora biti vzdolž reber nekoliko daljša od dvakratnika dolžine reber, približno 21 mm za 8 mm rebra, najbolje pa se tiskajo pokonci brez podpor; plošča te opozori, če je ploskev premajhna, nagnjena ali če mere napnejo rebri bolj, kot prenesejo PLA in večina filamentov. Zamisel izhaja iz videa Slant 3D o spajanju tiskanih delov.

**{{ui:split.spotsPlace}}**: Pri moznikih, čepih, magnetih, oprijemnih rebrih in lastovičjem repu lahko tudi sam izbereš, kam pridejo spojniki, na primer tja, kjer je del debelejši. Klikni {{ui:split.spotsPlace}} in nato na ravnino: majhen oranžen križec označi točko in spojnik pride tja. Ponovni klik na križec ga odstrani; {{ui:split.spotsClear}} odstrani vse. Del prereza s točko dobi spojnike samo na svojih točkah (jeziček lastovičjega repa teče skozi točko), del brez točke obdrži samodejno razporeditev. Točka se ne premakne: točka preblizu roba ali druge točke ne dobi spojnika, prav tako ne točka, kjer je ena polovica pretanka, in plošča pove, koliko. Točke ostanejo, ko ravnino premakneš, in se izbrišejo, ko jo zavrtiš ali izbereš drugo os. Pri {{ui:split.pieces}} vsaka točka pripada najbližji ravnini.

Oblike, ki so luknje, se razdelijo brez spojnikov.

{{ui:split.modeStretch}} na vrhu okna, ob {{ui:split.modeSplit}}, izbor ob ravnini podaljša, namesto da bi ga prerezal na dvoje - na primer škatlo, preneseno brez datoteke CAD, katere predelek naj bo daljši. Postavi ravnino kot za razdelitev, skozi del, ki sme zrasti, in vnesi {{ui:split.stretchLength}}: del na strani, kamor kaže puščica, se odmakne za toliko, prerez telesa ob ravnini, potegnjen čez to dolžino, pa zapolni vrzel. Ravne stene in dna se podaljšajo; predelki, zaobljenja in luknje na obeh straneh obdržijo velikost. Negativna vrednost ga skrajša: na strani puščice odpade rezina te debeline, preostanek pa se pomakne nazaj. Medtem ko dolžino vnašaš ali vlečeš, črtkan obris na strani puščice pokaže, kam pride premaknjena stran, malo zatem pa se podaljšani del prikaže prosojno čez del, kakršen je zdaj, tako da lahko dolžino preveriš, preden klikneš {{ui:split.stretchApply}}. {{ui:split.stretchApply}} to uporabi; vsak objekt, ki ga ravnina preseka, ostane eno zaprto telo s svojim imenom, mreža kot polovici pri razdelitvi. Če ravnina poteka skozi poševen ali okrogel del, se njen prerez potegne naravnost, zato jo postavi tam, kjer telo poteka naravnost. {{ui:split.stretchFlip}} obrne puščico: premakne se del na drugi strani ravnine, v nasprotno smer, tako da se telo podaljša na primer v levo namesto v desno.

{{ui:split.fill}} izbere, s čim se zapolni dolžina. {{ui:split.fillCut}} je zgoraj opisani potegnjeni prerez. {{ui:split.fillPattern}} je za telo z vzorcem, ki se ponavlja v smeri, v kateri raste, na primer ročaj s satovjem, narebričenje ali rebra: potegnjen prerez bi celice spremenil v dolge proge. Postavi ravnino v vzorec, tako da je za njo vsaj ena njegova ponovitev; layerling najde, v kakšnem razmiku se vzorec ponavlja, tudi kjer so vrste celic zamaknjene, in ga vstavi tolikokrat, kolikor gre v dolžino, vsako kopijo malo raztegnjeno, da dolžina natančno izide. Če vzorca ne najde, vnesi {{ui:split.patternPeriod}} ročno. Da layerling sam najde razmik, potrebuje za ravnino dve ponovitvi; z ročno vnesenim razmikom zadošča ena. {{ui:split.fillReplace}} pa namesto tega odstrani teksturo in pusti dolžino, kakršna je: postavi ravnino na gladek del telesa, na primer gladek obroč pod navojem, s puščico proti teksturi, in nastavi {{ui:split.replaceLength}} na dolžino dela s teksturo. Ta del se zamenja s prerezom ob ravnini, potegnjenim, zato izbočene ali vdolbene podrobnosti izginejo in stena je spet tako gladka kot obroč, z enakim obrisom; nič se ne premakne. To deluje, kjer telo vzdolž puščice poteka naravnost; teksturo, ki jo potem želiš, lahko znova dodaš s površinskimi teksturami. Oboje potrebuje dolžino nad 0.

Skupina ostane skupina: njeni deli, ki jih ravnina preseka, se podaljšajo, deli za ravnino se premaknejo z njimi, tisti pred njo pa ostanejo, kot so. Njene luknje ostanejo luknje, deli, ki se jih ravnina ne dotakne, obdržijo svoje nastavitve, in {{ui:editor.tool.ungroup}} jo še vedno razstavi tudi pozneje. Zrcaljena, zožena, zaobljena ali teksturirana skupina se še vedno raztegne kot eno telo. Predmet, izbran skupaj z drugimi, ki leži v celoti za ravnino, se prav tako premakne, tako da luknja na koncu ohišja ostane na koncu.

Polovici sta preprosti mreži: nastavitve, kot je število stranic valja ali črke besedila, se izgubijo, zato jih nastavi prej. [[Ctrl]]+[[Z]] vrne original v enem koraku. Zaklenjenih in skritih predmetov ni mogoče razrezati.

Skupina je izjema: razdeljena brez spojnikov postane dve skupini. Del, ki ga ravnina preseka, se prereže in postane mreža, vsak drug gre nespremenjen na svojo stran, izvrtina skupine, ki jo ravnina preseka, pa gre cela v obe polovici in tako ostane enaka okrogla izvrtina. {{ui:editor.tool.ungroup}} vrne dele vsake polovice. S spojniki se skupina reže kot eno telo, prav tako ovojnica, presek, prehod in skupina, ki je prezrcaljena ali preoblikovana ali ima lastne zaokrožitve, posnetja, teksturo ali ovoj.

Uvožena mreža potrebuje zaprto površino, da jo je mogoče razrezati, združiti v skupino ali izrezati. Če ima odprtine, na primer odprte oči figure ali razpoko v skenu, jih layerling najprej zapre z ravnim pokrovom in pove, koliko jih je zaprl. Zapre majhne odprtine in ravne odprtine katere koli velikosti; veliko odprtino, katere rob se krivi, prepusti tebi, in sporočilo to pove. Zapri jo v programu, iz katerega je model, ali z orodjem za popravilo mrež in ga znova uvozi.

## Sestavljanka

{{ui:editor.tool.jigsaw}} v področju {{ui:editor.section.splitShape}} razreže ploščato telo na koščke sestavljanke. Telo ima lahko kakršen koli obris: plošča, srce, napis z imenom, uvožena risba. Slika, ki je naslikana na njem, na primer z ukazom {{ui:referenceImage.paint}} na kartici referenčne slike, ter izbočene ali vgravirane črke ostanejo na koščkih, prav tako luknje v telesu.

![Modra plošča z izbočenim srcem, razrezana na koščke sestavljanke, ob njej pa okvir z rezi, zarisanimi na dnu.](shot:jigsaw-puzzle)

Izberi telo (več delov se združi, luknje med njimi se odštejejo) in klikni {{ui:editor.tool.jigsaw}}. Bele črte na telesu kažejo, kje se bo rezalo, in sledijo vsaki nastavitvi:

- {{ui:jigsaw.columns}} in {{ui:jigsaw.rows}}: koliko bo koščkov. Pod tem okno pove, kako velik je vsak. Pri telesu, ki ni pravokotnik, bi bila nekatera mesta ob robu premajhna za svoj košček; zato se pridružijo sosednjemu in srce dobi nekaj koščkov manj kot plošča.
- {{ui:jigsaw.play}}: reža okoli vsakega koščka, na začetku 0,2 mm. Ko s preizkusom ujemanja izmeriš zračnost svojega tiskalnika (v poglavju o tiskanju), se vrednost začne z njo.
- {{ui:jigsaw.tabShape}} in {{ui:jigsaw.tabSize}}: {{ui:jigsaw.tabShape.round}} imajo klasično glavico, {{ui:jigsaw.tabShape.wide}} so nižji in širši, {{ui:jigsaw.tabShape.angular}} so kot pri otroški talni sestavljanki iz pene. Vsaka glavica je širša od svojega vratu, zato se koščki držijo drug drugega. Kjer bi jeziček prišel preblizu robu, luknji ali drugemu jezičku, se sam umakne vstran ali zmanjša.
- {{ui:jigsaw.irregular}}: pri 0 so vsi rezi ravni in koščki so si podobni; višja ko je vrednost, bolj jasno je, da ima vsak košček samo eno mesto.
- {{ui:jigsaw.another}} reze premeša na novo. Številka pod {{ui:jigsaw.seed}} spet vrne isto sestavljanko.
- {{ui:jigsaw.result}}: {{ui:jigsaw.result.place}} pusti koščke ležati kot v zloženi sestavljanki. Zaradi reže med njimi jih lahko tako natisneš vse naenkrat. {{ui:jigsaw.result.apart}} položi vsak košček zase, {{ui:jigsaw.spread}} pa pove, kako daleč.
- {{ui:jigsaw.numbers}}: v spodnjo stran vsakega koščka se vgravira številka, kar pomaga pri sestavljanki brez slike.
- {{ui:jigsaw.tray}}: ob sestavljanki nastane okvir, v katerega jo zložiš. Če vklopiš {{ui:jigsaw.trayLines}}, se v njem vidi, kam sodi kateri košček, kar je dobro za majhne otroke.

{{ui:jigsaw.apply}} postavi koščke na mesto telesa kot sveženj. {{ui:editor.tool.ungroup}} ti omogoči, da premikaš posamezne koščke, en Razveljavi pa vrne telo. Okvir je samostojno telo. Tudi telo, ki stoji ali leži zasukano, se reže pravokotno na svojo ploščato stran.

Če je telo natančno, je tudi vsak košček natančno telo CAD: v datoteko STEP gre z ravnimi in okroglimi stenami, robove pa mu lahko zaobliš ali posnameš. Koščki uvožene mreže, na primer iz datoteke STL, ostanejo mreže, prav tako okvir, ki ima na dnu reze več kot 60 koščkov. Od približno 120 koščkov naprej rezanje traja nekaj časa; največ jih je lahko 400.

> **Namig:** Najprej natisni majhno sestavljanko iz 2 × 2 koščkov in poglej, ali zračnost ustreza tvojemu tiskalniku. Če se koščki držijo skupaj samo spodaj, se je razlezla prva plast: v rezalniku vklopi kompenzacijo slonje noge. Plošča, debela od 3 do 4 mm, dobro leži v roki.

> **Otroci:** Majhni koščki niso za otroke, mlajše od 3 let, ker bi jih lahko pogoltnili. Kar gre skozi kartonski tulec toaletnega papirja, je zanje premajhno.

## Ločevanje delov

Če oblika sestoji iz več med seboj ločenih kosov, na primer besedilo iz posameznih črk, jo lahko z {{ui:inspector.separateParts}} razstaviš v samostojne oblike. Ukaz je tudi v meniju, ki se odpre z desnim klikom na obliko. Deluje tudi za luknjo: luknja iz več ločenih kosov, na primer vdolbinice pokrova, razpade na eno luknjo za vsak kos.

> **Namig:** Luknje vedno naredi malo daljše od dela, ki naj ga prebodejo. Če luknja zaključi natanko s ploskvijo, včasih ostane čisto tanka kožica. En milimeter preseka da varnost.
