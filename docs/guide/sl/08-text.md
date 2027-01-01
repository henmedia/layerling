---
title: Besedilo in ukrivljen napis
summary: Napisi dvignjeni ali vdolbeni, s sedmimi pisavami ali z lastno – in po želji vzdolž lastne krivulje ali krožnega loka, na primer na kovancu, pokrovu ali obroču.
---

## Dodajanje besedila

V knjižnici oblik izberi {{ui:shape.text}} in ga odloži. V polje {{ui:prop.text}} desno vpišeš, kaj naj tam piše. Nastavitve pod njim:

- **{{ui:prop.font}}:** Na voljo je osem pisav: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (črke iz ravnih črt) in Japanese (Zen Maru Gothic). Novo besedilo se začne v Sans. Šumniki in znaki € so v vsaki pisavi, prav tako japonski znaki kana, običajni kanji in veliko redkih za imena, kot so 澤, 槇 in 檜: japonsko ime deluje v vsaki pisavi in na imenski tablici. Japonski znaki se prenesejo, ko jih besedilo prvič potrebuje (redki kanji v drugi datoteki, le ko jih besedilo vsebuje), zato tako besedilo za trenutek pokaže vprašaje; nato ostanejo shranjeni na računalniku in delujejo tudi brez povezave. Deluje tudi kitajščina: poenostavljeni in tradicionalni znaki, kot sta 说明书 in 說明書, prihajajo iz pisave Resource Han Rounded v dodatnih datotekah, ki se prenesejo na enak način, le tiste, ki jih besedilo potrebuje. Lastne pisave se dodajo, glej [Lastne pisave](#lastne-pisave) spodaj. Če naj se vsako novo besedilo začne v drugi pisavi, tudi v lastni, jo izberi pri besedilu in klikni {{ui:inspector.saveDefaults}}.
Če izbrana pisava nima katerega znaka in namesto njega nariše vprašaj, opozorilo pod {{ui:prop.font}} našteje manjkajoče znake.
- **{{ui:nameTag.letterSize}}:** Kako velike so črke na plošči, v X in Y, gledano od zgoraj; meri se od spodnjega do zgornjega roba velike črke. Velikost je zapisana tudi ob izbranem besedilu: klikni jo tam in vpiši drugo. Drsnik sega do 60 mm; večje črke do 400 mm lahko vpišeš neposredno.
- **{{ui:prop.height}}:** Kako debele so črke, v Z: toliko štrlijo iz ploskve.
- **{{ui:prop.bevel}}:** Zaobli robove črk, da delujejo mehkeje. Z {{ui:prop.segments}} določiš, v koliko stopnjah.
- **{{ui:nameTag.letterEdge}}:** zaobli ali posname zgornji rob črk, kakor pri imenski tablici: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ali {{ui:nameTag.edge.chamfer}}, z velikostjo {{ui:nameTag.letterEdgeSize}} (na začetku 0,4 mm, največ tako visoka kot besedilo in do 5 mm). Gre dlje kot {{ui:prop.bevel}}, a le toliko, kolikor so črte široke: kjer je črta tanjša od dvakratne velikosti, se rob konča z ožjo zgornjo ploskvijo. Spodnja stran ostane ravna, zato lahko posamezne črke pozneje prilepiš. V datoteki STEP tak rob sestavljajo majhne ravne ploskve. Dokler je rob izbran, nadomesti {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** se prikaže, ko je rob izbran: {{ui:prop.textEdgeSide.top}} (privzeto, spodnja stran ravna kot zgoraj), {{ui:prop.textEdgeSide.bottom}} ali {{ui:prop.textEdgeSide.both}}. Spodaj je za besedilo, ki ga uporabiš kot luknjo, da z njim izrežeš vdolbene črke iz drugega telesa: {{ui:nameTag.edge.chamfer}}, velik kot globina reza, da vsaki črki utor v obliki črke V, ki se natisne brez mostov tudi na stranski steni. Kjer je črta tanjša od dvakratne velikosti, njen rez preprosto ostane plitvejši, kot pri V-rezkarju; pri polnem besedilu na plošči bi se taka črta začela v zraku in polje to pove. Pri {{ui:prop.textEdgeSide.both}} je vsak rob največ pol višine besedila (še vedno do 5 mm). Zaobljenje spodaj pri plošči visi v zraku, zato se tam {{ui:nameTag.edge.chamfer}} natisne čisteje. Plasti imenske tablice obdržijo rob zgoraj.
- **Dolžina:** Besedilo ima lahko do 250 znakov. Črke ohranijo velikost, vrstica pa postane tako dolga, kot je treba; krajšo naredi z manjšimi črkami. {{ui:nameTag.letterEdge}} deluje pri besedilu do 40 znakov, ker bi se pri daljšem računal več minut.
- **Velikost:** Dolžino in širino vrstice nastaviš kot pri vsaki obliki. Povleci ročice ali vpiši mere.
- **{{ui:prop.textSpacing}}:** Prostor med črkami poleg tistega, ki ga ima pisava, v odstotkih velikosti črk: 0 ga pusti, kot ga je naredila pisava, nad tem stojijo črke bolj narazen, pod tem (do -50) tesneje, kar lastna pisava pogosto potrebuje. Črke obdržijo velikost in okvir sledi vrstici, pri ravnem in ukrivljenem besedilu. Razmik se ne uporabi za arabščino in hebrejščino, katerih črke se povezujejo.
- **{{ui:prop.textStretch}}:** Na začetku izklopljeno: črke obdržijo razmerja in stojijo na sredini okvirja, zato okvir, ki je razvlečen širše ali globlje, kot besedilo potrebuje, ostane večji od črk. Če vklopiš, se črke raztegnejo v obe smeri čez ves okvir: veliko črko lahko narediš nižjo ali ožjo, kot v Tinkercadu. Velja za ravno besedilo; ukrivljeno besedilo ima svojo velikost črk.
- **{{ui:prop.textKerning}}:** Približa pare črk, med katerimi ostane preveč prostora, na primer AY, AV, LT ali To, izmerjeno po oblikah samih črk, v vsaki pisavi, tudi v lastnih. Nova besedila ga imajo vklopljenega; besedila, narejena prej, izklopljenega, da se v shranjenem načrtu nič ne premakne. Črke ohranijo velikost, okvir se prilagodi. Deluje pri ravnem in ukrivljenem besedilu, ne pri navpičnem besedilu, arabščini, hebrejščini, japonščini, kitajščini ali korejščini.
- **{{ui:prop.textVertical}}:** Zloži črke od zgoraj navzdol, vsako na sredino ene pokončne vrstice, za napis na podboju vrat ali ime vzdolž pisala. Okvir se postavi pokonci in črke obdržijo velikost; {{ui:prop.textSpacing}} nastavi razmik med njimi. Pri ukrivljenem besedilu črke tvorijo stolpec ob levi strani kroga, vsaka stoji pokonci; {{ui:prop.textInwardColumn}} postavi stolpec na desno stran.

![Nastavitve besedila: besedilo samo, pisava, velikost in višina črk, spodaj še več polj.](shot:text-settings)

Besedilo je sprva eno samo telo. Če želiš črke obravnavati posamezno, klikni {{ui:inspector.separateParts}}. Potem je vsaka črka lastna oblika.

**Posamezne črke na eni črti:** {{ui:nameTag.letterSize}} je višina velike črke, mere na delovni ravnini pa pripadajo okviru okoli črk. Pri isti velikosti ima zato »a« nižji okvir kot »b« ali »g«. Če se morajo črke, ki so samostojna besedila, ujemati, izberi vse in na plošči na desni nastavi {{ui:nameTag.letterSize}}, namesto da njihovim okvirom daš enako mero. {{ui:inspector.alignBaseline}} na isti plošči nato postavi izbrana besedila na eno pisalno črto, repek črke »g« pa visi pod njo. Zaklenjeno besedilo ostane na mestu, sicer tisto, ki je bilo izbrano prvo. Naredi to za vsako vrsto posebej.

**Več vrstic:** Besedilo ima eno vrstico. Za tablo ali ploščo z več vrsticami pod nastavitvami odpri kartico {{ui:textBlock.title}}: vnesi vrstice v {{ui:textBlock.lines}}, izberi {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} ali {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} in {{ui:textBlock.step}} - pri 80 % je vsaka vrstica za petino manjša od zgornje. Gumb naredi iz vsake vrstice samostojno besedilo pod zgornjo, v pisavi, višini in polnilu tega besedila; prva zasede mesto tega besedila. Nato lahko vsaka vrstica dobi svojo velikost, pisavo ali barvo. Hitreje: [[Alt]]+[[Enter]] v polju {{ui:prop.text}} odpre kartico z novo vrstico na mestu kazalca. Ena sama vrstica v kartici spremeni samo besedilo z gumbom {{ui:textBlock.changeText}}.

Tudi robove pisave lahko posnameš ali zaobliš, ravno ali ukrivljeno, glej [Posnetje robov in izdolbljenje teles](chapter:edges-and-hollowing). Vzemi majhne mere, kot 0,2 do 0,5 mm, saj so poteze črk ozke.

## Lastne pisave

Seznam pod {{ui:prop.font}} vsako pisavo nariše v njenih lastnih črkah, z besedami tvojega besedila, tako da vidiš, kako bo videti, preden izbereš. V oknu spodaj pisave pokažejo svoja imena v svojih lastnih črkah. Na seznamu delujejo smerne tipke in [[Enter]], črka pa skoči na naslednjo pisavo, ki se začne z njo.

Poleg osmih priloženih pisav lahko vzameš katerokoli lastno pisavo: datoteko pisave z računalnika ali, v Chromu in Edgeu, pisavo, ki je nameščena na tvojem računalniku. Za to pod {{ui:prop.font}} čisto spodaj izberi {{ui:font.manage}}. Odpre se okno {{ui:font.title}}.

- **{{ui:font.addFile}}** sprejme datoteko TrueType (`.ttf`), datoteko OpenType (`.otf`) ali datoteko WOFF (`.woff`). Datoteko lahko tudi preprosto povlečeš v okno.
- **V Windowsih** so nameščene pisave v mapi »Pisave« (`C:\Windows\Fonts`). Pogovorno okno za datoteke v brskalniku jo skrije. Namesto tega jo odpri v Raziskovalcu in povleci želeno pisavo v okno {{ui:font.title}}. Pisave, ki so nameščene samo zate, ležijo v `%LOCALAPPDATA%\Microsoft\Windows\Fonts`; to mapo pokaže tudi pogovorno okno za datoteke. Na Macu so pisave v `/Library/Fonts` in `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** našteje pisave, nameščene na tvojem računalniku. Prvič brskalnik vpraša, ali jih sme layerling brati. Prek iskalnega polja hitro najdeš pisavo, klik jo prevzame.

Če je ravno izbrano besedilo, takoj dobi novo pisavo. Sicer je potem pod {{ui:prop.font}} v skupini {{ui:font.customGroup}}, z {{ui:font.use}} v oknu pa jo nastaviš na izbrana besedila. Lastne pisave se obnašajo kot priložene: besedilo na krožnem loku, posnetja in zaokrožitve na robovih ter izvoz STEP delujejo enako. Črke, ki jih pisava nima, layerling vzame iz Sans.

### Arabščina in hebrejščina

Arabščina, perzijščina, urdujščina in hebrejščina se pišejo od desne proti levi: prva črka stoji na desni, pri mešanem besedilu, kot je »Name عربي«, pa teče nazaj samo arabska beseda, števke ostanejo kot običajno. Arabske črke se povezujejo s sosednjimi, kot zahteva pisava, lam-alef pa postane ligatura. Za to je potrebna pisava, ki te črke ima; vgrajene je nimajo. Dodaj svojo, na primer Arial, Tahoma ali Segoe UI v Windowsih, ali prosto pisavo, kot so Noto Naskh Arabic, Noto Sans Arabic ali Amiri. Samoglasniški znaki sedijo na črki, ki jim pripada. Besedilo na krožnem loku, kontura, silhueta, plasti in napisi z imenom delujejo z njo kot z vsakim drugim besedilom.

### Kaj gre v katerem brskalniku

| Brskalnik | Izbira datoteke pisave | Pisava z računalnika |
| --- | --- | --- |
| Chrome in Edge na računalniku, tudi nameščena aplikacija layerling | da | da, po vprašanju brskalnika |
| Firefox | da | ne |
| Safari na Macu | da | ne |
| Tablica in telefon | da, iz datotek naprave | ne |

Spletne strani ne smejo kar brati nameščenih pisav. Samo Chrome in Edge imata za to lastno dovoljenje, in še to samo na varnih straneh, torej prek `https`, kot pri layerling.com. Če layerling teče prek `http`, na primer na lastnem strežniku ali kot namestitev Docker v domačem omrežju, {{ui:font.fromSystem}} manjka; potem pisavo povlečeš iz Raziskovalca. V drugih brskalnikih izbereš datoteko pisave iz mape s pisavami, rezultat je enak. Če si vprašanje v Chromu ali Edgeu zavrnil, dostop spet omogočiš v nastavitvah spletnega mesta, prek ključavnice levo od naslova.

Česar layerling ne zna brati, so datoteke WOFF2 (za to skoraj vedno obstaja različica TTF ali OTF), zbirke pisav (`.ttc`, vsebujejo več pisav v eni datoteki) in barvne pisave emojijev. Pri zelo velikih pisavah, na primer za kitajščino, layerling vzame 8000 znakov, najprej pogoste za jezik pisave: znake GB2312 iz pisave za poenostavljeno kitajščino, znake Big5 iz pisave za tradicionalno kitajščino, kanji iz japonske pisave. Pisava za obe vrsti kitajščine se ravna po jeziku brskalnika. Pri spremenljivih pisavah velja osnovna nastavitev pisave, običajno normalna različica.

Nekatere pisave, predvsem pisane in spremenljive, črko narišejo iz potez, ki se prekrivajo. layerling jih ob branju združi v čist obris, da telo ostane tiskljivo. Take črke potem sestojijo iz zelo kratkih ravnih kosov namesto iz krivulj; vidi se ne.

### Kje ostanejo pisave

Lastna pisava ostane **v tem brskalniku na tem računalniku**. Drug brskalnik ali drug računalnik je ne pozna, dokler je tam prav tako ne dodaš. Kdor izbriše podatke spletnih mest v brskalniku, izbriše tudi pisave. V oknu {{ui:font.title}} pisavo odstraniš iz brskalnika s košem. Tvoji načrti pri tem nič ne izgubijo, kot pokaže naslednji razdelek.

### Posredovanje načrtov z lastno pisavo

Načrt **ne shrani datoteke pisave**, ampak samo obrise od A do Z in od a do z, po katerih se merijo velikost in razmiki njegovih črk, ter obrise drugih znakov, ki jih njegova besedila uporabljajo, tudi tiste iz prejšnjih korakov v zgodovini. Če v besedilu piše »Čaj 2«, potujejo zraven latinične črke, Č in 2. To velja za vsak način, kako je načrt shranjen: v brskalniku, na lastnem strežniku, kot datoteka `.lyl` in v {{ui:myShapes.title}}.

Iz tega sledi:

- **Načrt se povsod odpre pravilno**, tudi na računalniku brez pisave. Besedila izgledajo enako in jih lahko premikaš, vrtiš, povečuješ in zaokrožaš.
- **Nove črke potrebujejo pisavo.** Če kdo brez pisave vtipka črko, ki je načrt ni prinesel, jo layerling nariše iz Sans. Pod {{ui:prop.font}} potem piše pisava z dodatkom {{ui:font.fromDesign}}. Kdor doda datoteko pisave, spet dobi vse črke.
- **Izvozi vsebujejo samo geometrijo.** STL, 3MF, OBJ, STEP in SVG vsebujejo telesa in obrise, ne pisave.
- **Starejše različice programa layerling** lastnih pisav še ne poznajo in taka besedila narišejo v Multilanguage.

**Licence:** Pisave so zaščitene z avtorskimi pravicami in njihova licenca ureja, kaj smeš z njimi početi. Vdelani obrisi črk so isto, kar datoteke PDF vzamejo od pisave, in to večina licenc dovoljuje. Zasnova vedno nosi A do Z in a do z, PDF pa običajno obdrži le uporabljene črke. Nekatere pisave, ki jih lahko kupiš, pa prepovedujejo vsako posredovanje, tudi posameznih črk. Preden načrt z lastno pisavo posreduješ ali objaviš, zato preveri licenco pisave. Proste pisave, kot so tiste iz Google Fonts (običajno pod licenco SIL Open Font License), smeš brez pomislekov posredovati. Za natisnjen del ali izvožen STL to ni pomembno: v njem ni več pisave, samo še geometrija.

## Dvignjeno ali vdolbeno

- **Dvignjeno:** Besedilo postavi na ploskev in ga združi v skupino s telesom. Zraste kot reliefen napis.
- **Vdolbeno:** Besedilo preklopi na {{ui:inspector.hole}}, pusti, da malo sega v ploskev, in ga združi v skupino s telesom. Črke so potem vgravirane.

Za napise na stranski ploskvi najprej položi delovno ravnino na to ploskev, glej [Pogled in delovna ravnina](chapter:view-and-workplane).

## Šablone: mostički za sredino črk

Ko besedilo izrežeš skozi ploščo, črke, kot so O, A in B, izgubijo sredino: ohlapno leži v črki in izpade. {{ui:stencilBridges.title}} jo z majhnimi mostički drži na plošči, kot pri šabloni.

![Šablona: majhni mostički držijo sredino črk B, O in A.](shot:stencil)

1. Besedilo preklopi na {{ui:inspector.hole}}, naj gre skozi ploščo, in izberi oboje, združeno ali ne.
2. Klikni {{ui:stencilBridges.title}} v skupini {{ui:editor.section.splitShape}} na traku, desno klikni izbor ali ga poišči z [[Ctrl]]+[[K]]. Mostički se oranžno pokažejo tam, kamor pridejo.
3. Nastavi {{ui:stencilBridges.width}} in {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} se začne pri debelini plošče; nižji mostički so poravnani s spodnjo stranjo, na sredini ali poravnani z zgornjo stranjo plošče, kot pove {{ui:stencilBridges.position}}. Pri šabloni za razpršilno barvo mostički zgoraj pod seboj pustijo prostor za barvo.
4. {{ui:stencilBridges.apply}} združi mostičke s ploščo.

Vsak mostiček je navaden kvader: odpri skupino, da enega premakneš, izbrišeš ali dodaš svojega. Če besedilo pozneje spremeniš, izberi skupino in znova klikni {{ui:stencilBridges.title}}; novi mostički nadomestijo stare. Besedilo, ki je le vgravirano in ne gre skozi, ne dobi mostičkov, saj tam nič ne izpade. Za laser ali risalnik izvoz DXF in SVG doda enake mostičke, glej [Datoteke, shranjevanje in deljenje](chapter:files-and-saving).

## Kontura, silhueta in širše

Besedila ni treba zgraditi kot napolnjene črke. {{ui:prop.textFill}} v lastnostih ponuja isto izbiro kot Tinkercad:

- **{{ui:prop.textFill.filled}}:** črke, kot so.
- **{{ui:prop.textFill.outline}}:** črta vzdolž obrisa črk, pol znotraj in pol zunaj.
- **{{ui:prop.textFill.outer}}:** črta zunaj okoli črk.
- **{{ui:prop.textFill.inner}}:** črta znotraj v črkah.
- **{{ui:prop.sketchFill.grow}}:** napolnjene črke, povsod debelejše za širino črte; črke, ki se pri tem dotaknejo, zrastejo v en kos.
- **{{ui:prop.sketchFill.shrink}}:** napolnjene črke, povsod tanjše za širino črte, na primer kot zračnost za vložek.

Pri vsem razen {{ui:prop.textFill.filled}} se tik pod seznamom pokažeta dve nastavitvi: {{ui:prop.sketchLineWidth}} določa, kako debela je črta ali za koliko se črke razširijo oziroma zožijo, {{ui:sketch.strokeJoin}}, kako teče okoli vogalov ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} ali {{ui:sketch.strokeJoin.miter}}). Pod njima {{ui:prop.sketchSilhouette}} izpusti luknje v O, A ali e.

S črto zunaj, sredinsko črto ali {{ui:prop.sketchFill.grow}} raste tudi okvir besedila, črke pa obdržijo svojo velikost. Če {{ui:prop.sketchFill.shrink}} od črk ne pusti ničesar, na to opozori vrstica pod {{ui:prop.textFill}}; prazno besedilo ničesar ne izreže in se pri izvozu izpusti. {{ui:prop.bevel}} in {{ui:prop.segments}} sta samo za napolnjene črke.

## Plasti in napisi z imenom

Napis z imenom za večbarvni tisk je besedilo v plasteh: zgoraj črke, pod njimi isto besedilo malo širše v drugi barvi, čisto spodaj plošča brez lukenj v tretji. layerling to naredi z enim klikom:

- **Nov napis z imenom:** V knjižnici oblik izberi {{ui:shape.nameTag}} in ga odloži. Na njem piše »Ime« z belimi črkami na rdečem robu in temni plošči.
- **Iz besedila:** Izberi besedilo in zgoraj v njegovih nastavitvah klikni {{ui:nameTag.makeLayers}}.

Vse nastavitve napisa so v kartici {{ui:nameTag.title}}, čisto na vrhu nastavitev:

- **{{ui:prop.text}}** in **{{ui:prop.font}}**, tudi lastne pisave. Napis raste z besedami.
- **{{ui:nameTag.letterSize}}:** kako visoke so velike črke, v mm. Vse plasti gredo zraven in ostanejo prekrite. Drsnik sega do 60 mm; večje črke do 400 mm lahko vpišeš neposredno.
- **{{ui:iconTag.iconWidth}}:** kako široka je končana ploščica na najširšem mestu, brez ušesca za obroček, v mm. Črke se temu primerno povečajo ali zmanjšajo; dodatna širina plasti črk ne spremeni. Ukrivljeno, raztegnjeno in navpično postavljeno besedilo tega polja nima. Vrstica nižje na kartici pokaže {{ui:iconTag.finishedSize}}, skupaj z ušescem.
- **{{ui:nameTag.logo}}:** logotip podjetja ali društva ob črkah, na primer za priponko z imenom. Klikni {{ui:nameTag.logoAdd}} in izberi datoteko SVG, PNG ali JPG; slika se obriše kot pri tablici s simbolom. {{ui:nameTag.logoPlace}} ga postavi {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} ali {{ui:nameTag.logoPlace.top}} črk, {{ui:nameTag.logoSize}} določi njegovo daljšo stranico v mm. Logotip se natisne v eni barvi, ima pod črkami svojo vrstico v {{ui:nameTag.layers}} in je enako visok kot črke; plasti pod njimi obkrožajo črke in logotip skupaj, končna širina pa logotip všteje. Samo ravno besedilo, ne pokončno ali ukrivljeno.
- **{{ui:prop.textVertical}}:** postavi ploščico pokonci s črkami druga pod drugo, z vsemi plastmi.
- **{{ui:nameTag.twoLines}}:** ime prelomi pri prvem presledku in postavi besedi eno pod drugo, vsaka vrstica je središčena. Črke ohranijo velikost; ime iz ene besede ostane v eni vrstici. Ne velja za pokončno ali ukrivljeno besedilo.
- **{{ui:nameTag.plate}}:** vsako plast pod črkami spremeni v pravokotnik okoli vsega besedila in logotipa, namesto da sledi obrisu črk. Dodatna širina plasti določa rob in zaobli vogale. Samo ravno besedilo.
- **{{ui:nameTag.cable}}:** kanal na spodnji strani, da lahko tablico pritisneš na kabel (USB, omrežni) in ostane na njem kot oznaka kabla (Discussion #2887). {{ui:nameTag.cableDiameter}} je premer kabla, izmerjen s kljunastim merilom; doda se zračnost tiskalnika. {{ui:nameTag.cableGrip}} pove, za koliko je odprtina spodaj ožja od kabla: več drži močneje, a se težje natakne. Kanal teče po vsej dolžini pod sredino črk, zgoraj s konico 45°, zato se tablica tiska s črkami navzgor brez podpor; spodnja plast je tako debela, kot kanal potrebuje, vrstica pod premerom pa pove debelino in širino odprtine. Samo za raven besedilo in ne skupaj z besedilom na hrbtni strani.
- **{{ui:nameTag.layers}}:** ena vrstica na plast, od zgoraj navzdol. Vsaka vrstica ima barvo (klikni na barvno polje), za koliko je plast širša od črk, svojo višino in {{ui:nameTag.noHoles}}, ki zapolni luknje v črkah, kot sta O in A. {{ui:nameTag.corners}} določa, kako širša plast teče okoli vogalov črk: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} ali {{ui:nameTag.corner.miter}}. Zgornja vrstica so same črke. **+** doda plast spodaj, **–** odvzame zadnjo. Napis ima od dveh do šest plasti. Barvno polje pod svojo vrstico odpre osnovne barve; {{ui:inspector.custom}} je tam brskalnikov izbirnik barv.
- **{{ui:nameTag.keyring}}:** da najnižji plasti raven jeziček z okroglim koncem in luknjo za obesek za ključe; jeziček raste z luknjo. Luknja 3 mm, privzeta vrednost, da 6,5 mm širok jeziček, ki sega 6,75 mm čez; rob luknje leži 2 mm od roba najnižje plasti. Izberi {{ui:nameTag.keyringDiameter}} in {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} ali {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} sname luknjo z napisne ploščice in ob njej postavi lasten {{ui:nameTag.keyringTab}} v barvi in višini najnižje plasti: navadno obliko, ki jo z njenimi ročicami premakneš in zavrtiš, kamor jo ploščica potrebuje. Ko je na mestu, ga {{ui:nameTag.keyringTabFix}} v njegovih lastnostih naredi del najbližje ploščice, natanko tam, kjer stoji: luknja gre skozi vsako plast, ki jo doseže, uho se poveže z najnižjo plastjo, oboje pa ostane ob tem vogalu črk, ko se spremenijo besede ali velikost. {{ui:nameTag.side.free}} jeziček znova postavi ven, kjer je bil, da ga lahko še enkrat premakneš. Luknja gre skozi vsako plast, ki se je dotika, jeziček pa se premika zraven, če spremeniš besede, velikost črk ali pisavo. {{ui:nameTag.keyringAlong}} premakne jeziček ob njegovi strani navzgor ali navzdol (zgoraj: levo ali desno), do mesta, kjer bi zapustil stran; 0 je sredina. Pomaga, ko sredina strani naleti na vrzel, na primer ob črki J: premakni jeziček tja, kjer črka sega ven. {{ui:nameTag.keyring2}} doda drugi jeziček z luknjo na drugi strani za obešanje tablice na obeh koncih; začne na nasprotni strani in ima svoje nastavitve za {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} in {{ui:nameTag.keyringAlong}}. Oba jezička lahko ležita tudi na isti strani, na primer zgoraj: za drugo luknjo izberi isto {{ui:nameTag.keyringSide}}, prvi jeziček se premakne na začetek strani, drugi na njen konec, tablica pa visi ravno; drsniki {{ui:nameTag.keyringAlong}} se ustavijo tam, kjer bi se jezička dotaknila.
- **{{ui:nameTag.letterEdge}}:** zaobli ali poševno odreže zgornji rob črk na vrhnji plasti, tako kot se natisnjen napis dokonča: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} ali {{ui:nameTag.edge.chamfer}}, z {{ui:nameTag.letterEdgeSize}} (sprva 0,4 mm, največ tako visoko kot plast in do 5 mm). To gre za vsako pisavo, pri besedilu do 40 znakov. Rob spada k mreži črk; robno orodje zato tako besedilo vzame kot mrežo, kar je pri tako fini pisavi težko - rob raje izberi tu. V datoteki STEP ga sestavljajo majhne ravne ploskve.
- **{{ui:nameTag.flush}}:** črke in rob potopi v spodnjo plast, tako da se vse barve končajo na eni ravni ploskvi; ploščico natisni s to stranjo navzdol na ploščo. Spodnja plast je nosilec: njena višina je debelina cele ploščice. {{ui:nameTag.flushDepth}} določa, kako globoko segajo plasti nad njo, vse skupaj, na začetku 0,8 mm, za večino PLA dovolj; bolj prosojen filament (PETG, nekateri beli) potrebuje več, zato natisni preizkus. Dokler je možnost vklopljena, so višine zgornjih plasti zasivljene.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** stikalo na vrhu kartice. {{ui:tagBack.back}} doda besedilo na spodnjo stran, na primer telefonsko številko ali e-poštni naslov za izgubljene ključe: Enter začne novo vrstico, vrstice so na sredini, videz pa določajo {{ui:tagBack.size}}, {{ui:tagBack.depth}} in {{ui:tagBack.fill}}. Črke so vgreznjene v spodnjo plast in prezrcaljene, da se pravilno berejo, ko ploščico obrneš vstran; ob izbiri {{ui:tagBack.back}} se pogled obrne na spodnjo stran. Z možnostjo {{ui:tagBack.fill}} jih poravnano zapolni poseben del v tej barvi; v 3MF je to samostojen del s svojo barvo. Ena sama vrstica ostane točno na sredini; dve ali več vrstic, ki tam ne gredo, se premaknejo gor ali dol. Če to ni dovolj, se črke pomanjšajo, vse do 2,5 mm, in kartica pove višino; {{ui:tagBack.size}} je takrat največja. Le to, kar ne gre niti pri 2,5 mm, se odreže 1 mm od roba in kartica to pove. Z možnostjo {{ui:tagBack.font}} lahko hrbtna stran dobi svojo pisavo; pri imenski ploščici prevzame pisavo ploščice, dokler ne izbereš druge ({{ui:tagBack.fontSame}} je prva izbira). Preprosta pisava zadaj pomaga, ko zaradi pisane pisave postane e-poštni naslov preširok. Ukrivljeno besedilo nima hrbtne strani.

![Ime na tabličkah v dveh vrsticah na pravokotni plošči in poleg nastavitve kartice Tablička z imenom.](shot:name-tag-plate)

![Ploščica z imenom od zadaj: stran Zadnja stran na kartici s telefonsko številko in e-poštnim naslovom, besedilo je vgreznjeno v spodnjo stran.](shot:name-tag-back)

![Obrnjena ploščica z imenom: kanal za kabel teče po vsej dolžini spodnje strani; stikalo Kanal za kabel in premer kabla sta na kartici na desni.](shot:name-tag-cable)

Vsako spremembo vidiš takoj. Napis je sveženj: premika se kot celota, vsaka plast pa ostane svoje telo v svoji barvi, tako kot jo rezalnik potrebuje za večbarvni tisk. Da robove plasti zaobliš ali poševno odrežeš, klikni {{ui:group.editBundle}} in izberi plast, glej [Posnetje robov in izdolbljenje teles](chapter:edges-and-hollowing).

### Veliko napisov z imenom naenkrat

Imena vpiši v {{ui:textLayers.names}}, eno na vrstico, do sto. Gumb pod njim pove, koliko napisov naredi, na primer »Naredi 12 napisov z imenom«. Vsak napis dobi iste plasti, isto velikost črk in isto luknjo in je lasten objekt; ležijo v vrstah pod prvim, 5 mm narazen. Tudi preprosto besedilo ima seznam imen, nižje v svojih nastavitvah.

## Simbolne oznake

Simbolna oznaka je ista oznaka s simbolom SVG namesto črk: srček, oblak, logotip društva. Zgoraj simbol, pod njim isti obris malo širši v drugi barvi, čisto spodaj plošča brez lukenj.

![Simbolna oznaka: zgoraj srček, širši rob v drugi barvi in plošča z luknjo za obroček za ključe.](shot:icon-tag)

- **Nova simbolna oznaka:** v knjižnici oblik izberi {{ui:shape.iconTag}}. Odpre se majhno okno: klikni {{ui:iconTag.browse}}, izberi datoteko SVG, PNG ali JPG, preveri sliko, vpiši {{ui:iconTag.width}} oznake (na najširšem mestu, brez jezička: simbol se izračuna iz nje) in klikni {{ui:iconTag.ok}}. Oznaka stoji na sredini plošče, v enakih plasteh kot nov napis z imenom.
- **Iz telesa skice:** uvožena datoteka SVG ali skica, ki si jo narisal, ima na vrhu nastavitev {{ui:nameTag.makeLayers}}.

Kartica {{ui:iconTag.title}} na vrhu nastavitev vsebuje:

- **{{ui:iconTag.replace}}:** na oznako postavi simbol druge datoteke (SVG, PNG ali JPG); plasti in širina ostanejo, kot so.
- **{{ui:iconTag.iconWidth}}:** kako široka je končana ploščica na najširšem mestu, brez jezička za obroček, v mm. Simbol in plasti nad spodnjo sledijo in ostanejo poravnani; širša plast pomanjša simbol, ne razširi ploščice.
- **{{ui:nameTag.layers}}:** vrstice kot pri napisu z imenom – barva, za koliko širše, {{ui:nameTag.corners}}, višina in {{ui:nameTag.noHoles}}, **+** in **–**, od dve do šest plasti. Zgornja vrstica je simbol sam.
- **{{ui:nameTag.flush}}** in **{{ui:nameTag.flushDepth}}:** kot pri ploščici z imenom: ikona in rob se potopita v spodnjo plast in vse barve se končajo na eni ravni ploskvi.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** kot pri imenski ploščici: besedilo na spodnji strani, na primer telefonska številka.
- **{{ui:nameTag.keyring}}:** kot pri napisni ploščici: luknja za obesek za ključe skozi vsako plast, z jezičkom z okroglim koncem na najnižji plasti, zunaj ikone. {{ui:nameTag.keyringDiameter}} in {{ui:nameTag.keyringSide}} izbereta njegovo velikost in mesto; {{ui:nameTag.side.free}} da lasten jeziček, kot pri napisni ploščici. Jeziček je narejen za obris ikone, zato pri zelo razčlenjeni ikoni preveri, kje se je dotika. {{ui:nameTag.keyringAlong}} premakne jeziček vzdolž njegove strani, kot pri napisni ploščici.
- **{{ui:iconTag.count}}:** koliko oznak želiš, od 1 do 100. {{ui:iconTag.fill}} izračuna število iz plošče tiskalnika, izbranega v nastavitvah; pri majhnih logotipih polna plošča. Gumb spodaj jih naredi, 5 mm narazen, razporejene na sredini plošče; prva je oznaka sama.

SVG potrebuje sklenjene obrise; risba samo iz odprtih črt ne more postati oznaka. Telo skice, katerega polnilo je črta, jo obdrži: ploščina te črte je simbol.

**Slika (PNG ali JPG)** se izsledi v obris in predogled pokaže obris. Pod {{ui:iconTag.part}} izbereš, ali simbol postane {{ui:iconTag.part.dark}} ali {{ui:iconTag.part.light}}; na začetku je to del, ki ni ozadje. Pri prozornem ozadju je na voljo tretja izbira, {{ui:iconTag.part.whole}}: vse, kar ni prozorno, ne glede na barvo, kot ena polna oblika brez črt v njej. Če slika nima prozornih delov, je izbira siva. Prozorne točke nikoli ne spadajo k simbolu. SVG, ki vsebuje samo eno sliko, kot ga shrani Inkscape po uvozu bitne slike, se izsledi enako. Obris sledi točkam, zato majhna slika da hrapav rob: najbolje delujejo slike z nekaj sto točkami ali več. {{ui:iconTag.replace}} odpre isto okno s sliko, zato del izbereš tudi tam; narisan SVG gre na oznako takoj.

## Kode QR

Koda QR iz besedila ali spletnega naslova naredi vzorec, ki ga prebere kamera telefona: povezava do tvoje trgovine na tablici, ime omrežja Wi-Fi na podstavku, telefonska številka na obesku za ključe.

V knjižnici oblik izberi {{ui:shape.qrCode}}. Odpre se okno; kazalec je že v polju za besedilo:

- **{{ui:qrCode.text}}:** kaj koda pove. Enter ustvari kodo, Shift+Enter začne novo vrstico. Pod poljem vidiš, koliko prostora je porabljenega; črke s strešicami in drugi posebni znaki zasedejo dva bajta. Če je besedilo predolgo, ti polje to pove.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q ali H. Višjo stopnjo je še mogoče prebrati, ko je del kode umazan ali opraskan (L približno 7 %, M 15 %, Q 25 %, H 30 %), vendar za isto besedilo potrebuje več modulov, zato je vsak modul manjši. Najprej je izbrana M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} zgradi samo kodo, visoko 4 mm. {{ui:qrCode.style.raised}} jo postavi 1 mm visoko na belo ploščo debeline 3 mm, kot sveženj dveh barv, tako da večbarvni tisk natisne kodo temno in ploščo svetlo. {{ui:qrCode.style.engraved}} kodo vreže 1 mm globoko v ploščo.
- **{{ui:qrCode.sizeBy}}:** vnesi {{ui:qrCode.sizeBy.width}} cele kode (najprej 40 mm) ali velikost enega modula; drugo število je zapisano spodaj. Moduli, manjši od 0,8 mm, dobijo opozorilo. To je okvirno pravilo za šobo 0,4 mm, ne zagotovilo: vlogo igrajo tiskalnik, material, barve in telefon.
- **{{ui:qrCode.quietZone}}:** čitalniki potrebujejo okoli kode prazen rob širine štirih modulov. Na plošči je rob del plošče; izklopi ga le, če plošča leži na večji svetli površini. Koda sama nima svojega roba: prostor okoli nje pusti prazen.
- **Višine:** višina kode, na plošči višina kode ali globina gravure, in debelina plošče.

![Okno Koda QR: vpisani naslov, pod njim končna koda in raven popravljanja napak.](shot:qr-code)

Za kodo Wi-Fi, s katero se gostje s skeniranjem povežejo v omrežje, vpiši omrežje v {{ui:qrCode.text}} takole: `WIFI:T:WPA;S:name;P:password;;`, za S: ime omrežja in za P: njegovo geslo. WPA velja tudi za WPA2 in WPA3; za odprto omrežje napiši `T:nopass` in izpusti del P:. Če ime ali geslo vsebuje `\`, `;`, `,`, `:` ali `"`, pred ta znak postavi poševnico nazaj.

Predogled pokaže kodo, kot bo zgrajena. {{ui:qrCode.ok}} jo postavi na sredino plošče.

Koda je telo kot vsako drugo: premakni jo, zavrti, povečaj (širino in globino ohrani enaki, sicer se koda popači), združi jo, ali jo spremeni v luknjo in jo združi v svoj del, da jo tam vgraviraš. Povečava poveča celo kodo; vsak modul ostane kvadraten.

Kartica {{ui:qrCode.title}} na vrhu njenih nastavitev vsebuje besedilo. Spremeni ga in klikni {{ui:qrCode.regenerate}}: koda se zgradi znova tam, kjer stoji, in tako široka, kot je zdaj. Popravek napak, tiho območje in izvedba ostanejo, kot so bili izbrani; za druge izbire ustvari novo kodo iz knjižnice.

Kodo pred tiskom skeniraj s telefonom, in po tisku še enkrat. Temno na svetlem se bere najbolje; svetle kode na temni plošči ne prebere vsak telefon.

## Svetlobne črke

{{ui:shape.lightLetters}} so deli svetlobnega napisa: ime trgovine, OPEN za kavarno, otrokovo ime nad posteljo. Iz vsake črke nastaneta ohišje, znotraj votlo in s prostorom za LED-trak, ter svetel pokrov, ki pride na sprednjo stran.

V knjižnici oblik izberi {{ui:shape.lightLetters}}, v polje {{ui:lightLetters.text}} vpiši besede in izberi pisavo. Delujejo tudi tvoje lastne pisave, za novo vrstico pa pritisni Enter. Slika kaže prižgan napis: pike so lučke LED, skozi prehode med črkami gre kabel, poteze, ki so za tvoj trak preozke, pa postanejo rdeče. Opomba pod sliko te črke našteje in pove, od katere višine črk naprej gre trak povsod.

![Okno za svetlobne črke: vpisana beseda in na sliki prižgan napis s potjo LED-traku.](shot:light-letters)

Namesto besedila lahko vzameš {{ui:lightLetters.source.outline}}: najprej izberi plosko telo, na primer srce, skico ali uvožen logotip, in klikni {{ui:lightLetters.useSelection}} ali pa izberi datoteko SVG.

- **{{ui:lightLetters.depth}}:** če so lučke preblizu pokrovu, se vidijo kot posamezne pike. Za občutek: pokrov naj bo od lučk oddaljen vsaj toliko, kolikor so lučke med seboj, torej približno 17 mm pri 60 lučkah na meter in 8 mm pri 120. Trakovi COB nimajo vidnih pik in so lahko bliže. Opomba pod sliko to izračuna za tvoj napis.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, tako da sveti tudi njegov rob, ali {{ui:lightLetters.cover.in}}, poravnan s steno in s temnim robom. Natisni ga 1 do 2 mm na debelo, iz belega ali prosojnega filamenta. {{ui:lightLetters.cover.fused}} je za tiskalnike z več barvami: pokrov in stena nastaneta kot en del, zadnjo steno s trakom pa vtisneš od zadaj.
- **{{ui:lightLetters.clearance}}** in **{{ui:lightLetters.grip}}:** začetna vrednost je zračnost tvojega tiskalnika, ko jo enkrat izmeriš s [preizkusom ujemanja](chapter:printing). Majhna rebra na pokrovu ga držijo brez lepila. Najprej natisni eno črko: če gre pokrov pretežko noter, mu daj več zračnosti, če je ohlapen, pa večji stisk.
- **{{ui:lightLetters.section.strip}}:** izberi njegovo širino; večina meri 8 ali 10 mm. Plosko položen sveti naravnost v pokrov, vendar se navaden trak ne upogne vstran, zato ga v zavojih prereži na oznakah. {{ui:lightLetters.stripPlace.wall}} sledi vsakemu zavoju in gre tudi v tanjše črke. Kam pride, lahko pokaže utor ali nizka vodila. V široki obliki, kot je srce, teče v več vrstah.
- **{{ui:lightLetters.section.mounting}}:** luknja za kabel v prvi ali v vsaki črki, prehodi od črke do črke ter luknje za vijake ali ključavnične luknje v zadnji steni. {{ui:lightLetters.base}} drži črke skupaj z letvijo za njimi, s ploščo, ki sledi njihovi konturi, ali s pravokotnikom; brez nje je vsaka črka svoje telo, kar pride prav pri napisih, večjih od tiskalne plošče.
- **Tvoja lastna mesta:** modre pike na sliki so luknja za kabel in luknje za obešanje. Povleci piko tja, kjer jo želiš imeti, ali jo izberi in uporabi smerne tipke. Luknja za kabel, ki jo povlečeš na steno, gre ven skozi to steno, tako da lahko kabel izstopi tudi ob strani ali spodaj. {{ui:lightLetters.addCable}} in {{ui:lightLetters.addMount}} dodata po eno luknjo, dvoklik jo odstrani, {{ui:lightLetters.placesReset}} pa mesta spet prepusti programu.
- **{{ui:lightLetters.section.stand}}:** za napis, ki stoji na polici ali pultu. Z možnostjo {{ui:lightLetters.stand.each}} lahko črke razporediš poljubno, {{ui:lightLetters.stand.linked}} se ob straneh spojijo z lastovičjimi repi, {{ui:lightLetters.stand.whole}} pa nosi celo besedo. Črke se potisnejo noter od zadaj na lastovičji rep, z enako zračnostjo kot pokrovi. Podstavek je votel: kabel gre skozi spodnji del črke navzdol in ven skozi zarezo v spodnjem robu. Z možnostjo {{ui:lightLetters.standScrews}} dobi luknje, s katerimi ga pritrdiš na desko. Majhna slika ga kaže od zgoraj in tudi tam lahko vlečeš pike.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} položi vsak del plosko, pripravljen za rezalnik. {{ui:lightLetters.layout.assembled}} pokaže končan napis.

{{ui:lightLetters.ok}} zgradi dele kot natančna telesa CAD v enem svežnju. V datoteki 3MF ali STEP so to ločena telesa, ohišja temna in pokrovi svetli. Napis obdrži svoje nastavitve: {{ui:lightLetters.edit}} v njegovih lastnostih znova odpre okno in ga naredi na novo tam, kjer stoji.

Nekaj nasvetov za izdelavo: temno ali črno ohišje zadrži svetlobo v sebi, najsvetleje pa sveti bel trak pod belim pokrovom. Trak vstavi, preden pritisneš pokrove na mesto, in ga prej preizkusi. Uporabljaj samo trakove na malo napetost (5, 12 ali 24 V) z ustreznim napajalnikom; omrežne napetosti nikoli ne napelji v natisnjeno ohišje. PLA se zmehča pri približno 55 °C; za močne trakove, vročo izložbo ali uporabo na prostem je boljša izbira PETG ali ASA.

## Držalo za LED-cev

{{ui:shape.tubeHolder}} odpre isto okno za napis brez pokrovov: odprt žleb, v katerega potisneš LED-cev, upogljivo silikonsko, ki se prodaja kot neon flex. Pod {{ui:lightLetters.form}} preklapljaš med obema, zato lahko vsako besedo narediš na oba načina.

Vzemi plosko telo, SVG ali besedilo. Deluje tudi črta, ki ni sklenjena: SVG brez polnila ali skica, v kateri je vklopljeno {{ui:sketch.strokeOn}}. {{ui:lightLetters.way}} določa, ali žleb sledi robu oblike ali sredini njenih potez.

- **{{ui:lightLetters.tubeSize}}** in **{{ui:lightLetters.proud}}:** 12 mm visoka cev, ki gleda ven 4 mm, sedi v žlebu 8 mm globoko.
- **{{ui:lightLetters.bend}}** in **{{ui:lightLetters.corners}}:** pretesno upognjena cev se prelomi in tam ostane temna. Žleb se zanjo zaobli ali pa se cev v vogalu prereže. Kjer nič od tega ne pomaga, je slika rdeča, opomba pod njo pa pove, od katere velikosti gre cev noter.
- **{{ui:lightLetters.endRoom}}** in **{{ui:lightLetters.cutStep}}:** okno našteje kose za rezanje, črko za črko. Cev nima vej: kjer se poteze srečajo, gre en kos naravnost naprej, drugi pa se konča ob njem.
- **{{ui:lightLetters.tubeClearance}}** in **{{ui:lightLetters.grip}}:** najprej natisni kratek kos in ga preizkusi s svojo cevjo; razlikujejo se za nekaj desetink milimetra.

Vsak kos potrebuje svoje žice. Ven gredo skozi luknje na koncih, povežeš pa jih za napisom. Najprej kupi cev: v opisu so njena velikost, polmer upogiba in mesta, kjer jo lahko režeš.

## Besedilo na krožnem loku

Naj napis ne teče naravnost, ampak sledi robu kovanca, pokrova ali obroča? Za to je nastavitev {{ui:prop.textCurved}}.

![Besedilo sledi krogu. Vse črke stojijo na skupni črti.](shot:curved-text)

Takoj ko jo vklopiš, besedilo teče vzdolž kroga. Vse črke stojijo na isti osnovni črti, tako enakomerno kot pri običajnem besedilu. Poleg je pet nastavitev:

- **{{ui:prop.textRadius}}** (5 do 5000 mm): Polmer kroga, na katerem teče osnovna črta črk. Črke ostanejo na svojem mestu, spremeni se le njihova ukrivljenost. Drsnik sega do 500 mm, večje vrednosti vpiši v polje.
- **{{ui:prop.textLetterWidth}}** (25 do 400 %): Kako široko je narisana vsaka črka, v odstotkih njene lastne širine. Pod 100 so črke ožje, nad 100 širše; njihova višina ostane, lok, ki ga zasedajo, pa se z njimi podaljša ali skrajša. Na primer za visok, ozek napis na kovancu. Pri ravnem besedilu to naredi {{ui:prop.textStretch}} z okvirjem.
- **{{ui:prop.textFullCircle}}:** Sklene krog: črke se enakomerno razporedijo okrog celega kroga, tako da je razmik med zadnjo in prvo črko enak kot med drugimi. Na primer za datumski obroč (»1 2 3 … 31«), številčnico ali merilo. Če ima besedilo presledke, je presledek tudi na stiku. Stik leži nasproti sredine besedila; zavrti besedilo, da ga premakneš. Črke ohranijo velikost, zmanjša se le besedilo, ki je za krog predolgo. Brez te nastavitve besedilo zavzame največ 84 % kroga. Ni na voljo pri {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Preklopi besedilo z zgornje strani kroga na spodnjo. Črke potem kažejo z glavo proti središču.
- **{{ui:prop.textFlipped}}:** Obrne samo črke, da jih lahko bereš z druge strani. Besedilo pri tem ostane na svojem mestu na krogu.

Dokler je besedilo izbrano, tanek moder krog kaže krožnico, po kateri teče osnovnica, z majhnim križcem na sredini. Pomaga pri središčenju besedila na okrogel predmet in pri iskanju primernega polmera. Sledi polmeru in je le pomoč za oko, nikoli del modela.

**Okvir se prilega črkam.** Njegova velikost in sredina sta velikost in sredina napisa, zato se mere, ročaji, poravnava in preverjanje delovnega prostora tiskalnika nanašajo na to, kar bo natisnjeno. Besedilo, ki sklene svoj krog ({{ui:prop.textFullCircle}}), obdrži središče kroga kot svojo sredino: poravnano na sredino z valjem ali obročem sede nanj koncentrično. Ko povlečeš ročaj, polmer in velikost črk rasteta skupaj, zato se napis ne popači. Ukrivljeno besedilo iz prej shranjenih načrtov se odpre s tem okvirom; njegove črke ostanejo, kjer so bile. Vsako drugo ukrivljeno besedilo obkroži disk ali obroč z gumbom {{ui:inspector.textCentreOnCircle}} v svojih nastavitvah: položi besedilo na telo, klikni in besedilo se premakne tako, da je njegov krog centriran na to telo.

> **Namig:** Zgoraj na krogu stojijo črke zunaj osnovne črte, z {{ui:prop.textInward}} znotraj, z glavami proti središču. Da pisava ustreza plošči, naj bo polmer plus velikost pisave manjši od polmera plošče.

## Besedilo po lastni krivulji

Naj napis namesto krogu sledi valu ali obrisu dela? V nastavitvah besedila vklopi {{ui:prop.textPath}}. Besedilo najprej sledi blagemu valu. Klikni {{ui:inspector.editTextPath}} ali dvoklikni besedilo in črta se odpre v pogledu skice, z drugimi telesi okoli nje. Nariši jo po želji, z ravnimi črtami, loki ali krivuljami, in zaključi skico.

![Besedilo, ki sledi svoji valoviti črti, pogled od zgoraj, v nastavitvah je vklopljeno stikalo Na lastni krivulji.](shot:text-path)

- Biti mora ena sama črta, odprta ali zaprta.
- Besedilo stoji na sredini črte in se bere od leve proti desni. Na zaprti črti teče po zunanji strani v smeri urinega kazalca, s sredino zgoraj.
- **{{ui:prop.textPathUpright}}:** Črke ostanejo pokončne, namesto da bi se nagibale s črto.
- **{{ui:prop.textPathOtherSide}}:** Postavi besedilo na drugo stran črte; takrat teče v nasprotno smer.
- Besedilo, ki je za črto predolgo, dobi manjše črke. V ostrih zavojih se črke lahko dotikajo ali prekrivajo; pomaga širši zavoj ali večji {{ui:prop.textSpacing}}.

Črta ostane na mestu, ko spremeniš besede ali velikost črk. Vidna je le, dokler je besedilo izbrano, in nikoli ni del modela.

## Braillova pisava

{{ui:shape.braille}} pretvori besedilo v izbočene pike angleške Braillove pisave po standardu ISO 17049. V polju {{ui:braille.grade}} izberi {{ui:braille.grade1}} (privzeto, črko po črko) ali {{ui:braille.grade2}} (angleški kratkopis UEB, naloži se po potrebi). Vnesi eno ali več vrstic v {{ui:braille.text}}: znaki za velike črke, številke, črke za števkami in ločila se dodajo samodejno. Pri vsaki izbiri lahko neposredno prilepiš tudi 6-točkovne znake Unicode Braille (`U+2800`–`U+283F`, pri čemer je `U+2800` prazna celica), samostojno ali pomešane z običajnim besedilom. 8-točkovni vzorci (`U+2840`–`U+28FF`) in drugi nepodprti znaki se izpustijo in navedejo tik pod poljem. Besedilo, ki je že brajica v obliki ASCII (BRF), kot ga zapiše program za prepis ali brajična pisava, vneseš z izbiro {{ui:braille.gradeAscii}}: vsak znak postane ena celica in nič se ne prevaja.

![Plošča z brajico: besedilo kot pike na podložni ploščici, v nastavitvah besedilo, stopnja in podložna ploščica.](shot:braille)

Privzete mere sledijo standardu ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} in 10,0 mm {{ui:braille.lineSpacing}}. Vrednost zunaj območja ISO 17049 prikaže tih namig brez blokiranja, gumb {{ui:braille.resetIso}} pa vse pet vrednosti povrne na standard.

Z vključeno možnostjo {{ui:braille.plate}} (privzeto) pike sedijo na ravni ploščici (debelina 2 mm, rob 3 mm), ki jo kot zadnji korak položiš na model. Izklopi {{ui:braille.plate}}, če želiš le pike na delovni ravnini, pripravljene za združitev s površino.

Za ohranitev standarda brajice ročice za velikost nikoli ne raztegnejo pik: z vključeno {{ui:braille.plate}} vlečenje ali vnos širine oziroma globine spremeni samo ploščo vzdolž te osi (nikoli manj od mreže pik, pike ostanejo na sredini), ročica za višino pa spremeni le {{ui:braille.plateThickness}}. Urejanje {{ui:braille.text}} ohrani lastno velikost plošče, dokler pike ustrezajo, in jo po potrebi poveča; sprememba {{ui:braille.margin}} povrne enakomeren rob na vseh štirih straneh. Z izključeno {{ui:braille.plate}} ročice za velikost niso prikazane. Do 1200 pik je telo natančno CAD-telo s sferičnimi kupolami, zato izvoz STEP in orodja za robove delujejo neposredno.

> **Namig:** Tiskaj s šobo 0,4 mm in položi ploščico ravno na podlago s pikami navzgor — tako bodo kupole najbolj gladke in najbolje berljive.
