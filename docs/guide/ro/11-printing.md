---
title: Pregătirea pentru printarea 3D
summary: Alegerea propriei imprimante, avertizarea când ceva nu încape și așezarea corectă a piesei.
---

## Alegerea imprimantei

Deschide setările (rotița dințată din rândul de titlu, {{ui:editor.workspaceSettings}}) și treci la zona {{ui:workspace.workplane}}. Sub {{ui:workspace.printer}} îți alegi imprimanta dintr-o listă de peste 230 de modele des întâlnite, printre care Bambu Lab, Prusa, Creality, Anycubic, Elegoo și multe altele.

![Setările planului de lucru cu o imprimantă aleasă. Patul de printare și înălțimea maximă de printare provin din profilul slicerului.](shot:settings-workplane)

Se întâmplă trei lucruri:

- Planul de lucru preia dimensiunea patului de printare.
- În colțul planului de lucru apar numele imprimantei și volumul ei de printare. Dacă textul te încurcă, dezactivează-l cu {{ui:workspace.showPlateLabels}} sub {{ui:workspace.workplane}}; asta se aplică și numelui proiectului din stânga-față. La Bambu Lab H2D, H2D Pro, H2C sau X2D, placa umbrește și benzile la care ajunge doar una dintre cele două duze.
- layerling te **avertizează** când ceva nu încape. Pentru a lăsa piese lângă placă fără mesaj, dezactivează {{ui:workspace.warnBedOverhang}} la {{ui:workspace.workplane}}; exportul tot avertizează. {{ui:status.bedOverhangOff}} din mesaj face același lucru.

Cele mai multe profiluri de imprimantă provin din OrcaSlicer. Dacă preferi să lucrezi fără o imprimantă, alege {{ui:workspace.printerNone}}. Poți seta și manual dimensiunea planului de lucru.

Imprimantele delta, cum sunt cele de la FLSun sau SeeMeCNC, sau Anycubic Predator, printează pe o platformă rotundă. Cu una dintre ele, planul de lucru este și el rotund, la fel de lat ca platforma, iar un corp este prea mare de îndată ce depășește marginea. Un corp rotund este măsurat după propriul contur, nu după cutia din jurul lui, așa că un cilindru aproape la fel de lat ca platforma încape totuși.

## Când ceva nu încape

Un corp care iese peste marginea platformei de printare este marcat. Un mesaj îți spune care laturi depășesc și cu cât. La fel este și dacă piesa este **prea înaltă**: înălțimea se socotește de la cel mai de jos corp, exact cum așază slicerul modelul.

![Cutia este mai lată decât platforma de printare a lui Bambu Lab A1 mini. Mesajul din partea de jos spune cu cât.](shot:printer-overhang)

Avertismentul nu te oprește din lucru. Este un indiciu, ca să nu afli abia în slicer că piesa este prea mare. O piesă prea mare poate fi adesea împărțită: taie-o în două cu {{ui:editor.tool.split}} și printează cele două jumătăți separat.

Butonul {{ui:status.bedOverhangMove}} din mesaj pune corpurile care depășesc lateral înapoi pe placă, în jurul a tot restului; [[Ctrl+Z]] anulează.

Dacă îți pui piesele intenționat lângă platformă, fă clic pe cruciulița din mesaj. Avertismentul dispare atunci exact pentru aceste corpuri. Dacă unul dintre ele încape din nou și îl muți afară mai târziu, sau dacă iese un alt corp, mesajul revine. Corpurile ascunse nu se iau niciodată în calcul, așa că și ascunderea pieselor parcate funcționează.

## Așezarea corectă a piesei

Felul în care stă o piesă pe platformă îi decide rezistența și aspectul. Două instrumente din zona {{ui:editor.group.arrange}} te ajută:

- {{ui:editor.tool.layFlat}}: fă clic pe o față și piesa se așază cu acea parte în jos. Cea mai bună direcție de printare cu un singur clic.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): așază piesa pe planul de lucru când plutește undeva în aer.

Câteva reguli practice pentru direcție:

- Fețele plate și mari în jos. Acestea aderă cel mai bine.
- Așază piesele lungi și solicitate astfel încât straturile să nu fie perpendiculare pe sarcină. Straturile sunt direcția cea mai slabă.
- Evită surplombele mai abrupte de 45° sau dă-le suporturi în slicer.

## Găsirea surplombelor

În meniul de lângă ochi ({{ui:editor.visibilityOptions}}), **Arată surplombele** activează afișarea surplombelor. Fiecare față care este orientată în jos mai abrupt de 45° este atunci hașurată în roșu și alb - acolo ar avea nevoie imprimanta de suporturi. Ce se sprijină pe platformă rămâne neacoperit. Astfel vezi încă din proiectare dacă o sferă, o arcadă sau o gaură orizontală se printează fără suporturi; [gaura în formă de picătură](chapter:threads-and-mechanics) este făcută tocmai pentru asta. Rotește piesa sau așază-o pe o altă față cu {{ui:editor.tool.layFlat}}, iar hașurile o urmează imediat.

Cât de abrupt reușește imprimanta ta se stabilește în setări, sub {{ui:workspace.appearance}}: de la 30° (prudent) la 70° (pentru imprimante cu răcire bună a piesei). O față care se află în interiorul altui corp sau se sprijină pe unul poate fi totuși hașurată, dar nu se numără în cifrele de sub vedere sau în verificarea la printare: se printează ca interior al acelui corp.

## Nervuri de sprijin pentru o piesă înclinată

O piesă printată înclinată pe o muchie, de pildă la 45°, nu are adesea nevoie de suporturi: fețele ei sunt suficient de abrupte. Dar stă pe o muchie subțire și se poate răsturna. {{ui:supportRib.title}} o ține: o nervură subțire stă sub fața ei inferioară, la mică distanță, pe un picior oval, iar punți minuscule țin piesa de ea. Rotește mai întâi piesa pe muchie și lasă-o să stea pe platformă.

![O placă printată înclinată la 45°, ținută de o nervură de sprijin sub fața ei inferioară.](shot:support-rib)

1. Selectează piesa și fă clic pe {{ui:supportRib.title}} în grupul {{ui:editor.section.splitShape}} din panglică, fă clic dreapta pe piesă sau caută-o cu [[Ctrl]]+[[K]].
2. Fă clic pe fața inferioară unde ar trebui să stea nervura. Fața trebuie să privească în jos, să aibă o pantă între 15° și 75° și să ajungă până la platformă; nervura stă drept în jos de-a lungul feței, pornind de la clicul tău. Dacă muchia de jos a piesei este rotunjită sau teșită, fața se poate opri până la 3 mm deasupra platformei: fă clic pe fața plată de deasupra rotunjirii.
3. Setează {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} și {{ui:supportRib.firstLayer}} ca în slicerul tău. Nervura are grosimea a două linii ale duzei, distanța până la piesă este o jumătate de linie; fiecare punte are lățimea unei linii și exact un strat înălțime și se află pe un strat al printării, astfel încât slicerul o printează ca o singură linie subțire care se rupe curat. {{ui:supportRib.height}} este cât de sus urcă nervura pe față (la jumătate la început), {{ui:supportRib.bridgeSpacing}} cât de departe sunt punțile una de alta, în straturi întregi.
4. Sub {{ui:supportRib.more}} se pot seta manual grosimea, distanța, lățimea punților și grosimea piciorului (până atunci ele urmează duza și straturile), la fel ca lățimea piciorului și rotunjirile acolo unde nervura întâlnește piciorul și în vârful ei. Cu {{ui:supportRib.bridgeGap}} peste 0, punțile nu mai pătrund în piesă, ci se opresc la acea distanță înaintea ei, măsurată în strat: slicerul printează atunci fiecare punte ca o traiectorie proprie, care ține piesa prin turtirea liniei sale și se desprinde fără urmă (o jumătate de linie, 0,2 mm pentru o duză de 0,4 mm, este un bun punct de plecare). Mărește odată cu asta {{ui:supportRib.gap}}, ca punțile să treacă totuși peste o parte din ea.
5. {{ui:supportRib.apply}} adaugă nervura. Cu {{ui:supportRib.bundle}} (activat la început), nervura și piesa sunt grupate într-un pachet: se mișcă împreună și ajung în slicer ca două corpuri alăturate, unite prin punți în timpul printării.

Nervura este un corp de tip plasă (mesh): pentru a o modifica, șterge-o și fă-o din nou. Fiecare utilizare face o nervură; pentru a alege altă față înainte de creare, fă clic pe {{ui:supportRib.repick}}, iar pentru mai multe nervuri deschide din nou instrumentul sau repetă nervura cu {{ui:editor.tool.array}}. Nervura nu trebuie să intre în piesă nicăieri, iar piesa trebuie să stea pe platformă - altfel fereastra spune de ce. Setările tale sunt păstrate în acest browser pentru următoarea nervură.

{{ui:clearance.title}} și {{ui:printCheck.title}} cunosc nervura: faptul că punțile ei pătrund în piesă și că nervura și punțile ei sunt subțiri și au un strat înălțime peste distanță este intenționat și nu se raportează. O nervură făcută cu layerling 1.148.0 nu poartă încă acest marcaj; fă-o din nou și verificările o vor omite.

## Grosimea pereților, jocul și teșiturile

- Pereții ar trebui să fie late de cel puțin două linii de extrudare, deci 0,8 mm cu o duză de 0,4 mm. Piesele robuste au nevoie de 1,2 până la 2 mm.
- Acolo unde două piese se potrivesc una în alta ai nevoie de joc: de obicei 0,2 până la 0,4 mm, în funcție de imprimantă. Fă o mică pereche de test înainte de a printa piesa mare.
- Mulți oameni teșesc ușor muchia de jos care stă pe platformă. Asta împiedică primul strat să se întindă („picior de elefant”).

## Jocul imprimantei tale: testul de potrivire

Fiecare imprimantă printează găurile puțin mai mici și bolțurile puțin mai groase decât sunt desenate, fiecare cu propria abatere, așa că jocul de care au nevoie două piese printate este la început o presupunere. Măsoară-l o dată în schimb. În setări, sub {{ui:workspace.workplane}}, {{ui:workspace.fitTestMake}} pune pe platformă un test de potrivire: o placă de 60 × 20 × 4 mm cu șapte găuri pentru un bolț de 5 mm, fiecare desenată la 5 mm plus de două ori 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 sau 0,40 mm, cu valoarea în relief alături, și bolțul de 5 mm în sine, stând lângă placă, cu o mică teșitură deasupra. Este făcut din forme obișnuite, așa că se printează cu restul platformei, fără suporturi.

![{{ui:fitTest.name}}](shot:tool-fit-test)

La o imprimantă al cărei pat se mișcă înainte și înapoi, bolțul înalt și subțire se poate clătina sau poate ieși ondulat la bază, cu sau fără brim. Bifează {{ui:workspace.fitTestBase}} înainte de a face testul de potrivire: bolțul stă atunci pe o mică placă de 10 mm care se prinde de pat. Nu atinge locașul plăcii, ci se sprijină pe un mic nub din fundul acestuia; după printare, îndoaie bolțul încoace și încolo și se rupe.

Printează-l așa cum stă, apoi împinge bolțul, cu capătul teșit înainte, în găuri, începând de la cea mai strânsă. **Cea mai strânsă gaură în care bolțul se mai rotește** dă jocul imprimantei tale. Introdu numărul ei sub {{ui:workspace.printerPlay}} sau fă clic pe el printre valorile de sub câmp. Jocul este pe fiecare parte, în milimetri, iar browserul îl păstrează pentru fiecare proiect; un câmp gol înseamnă nemăsurat.
Dacă ai mai multe imprimante, alege mai întâi cea pe care printezi sub {{ui:workspace.printer}}: fiecare imprimantă păstrează un joc propriu, iar utilizările noi pornesc de la jocul imprimantei setate pentru proiect. O imprimantă fără joc folosește jocul setat cât timp nu era aleasă nicio imprimantă.

De atunci, utilizările noi pornesc de la joc în loc de valoarea implicită: {{ui:lid.gap}} și {{ui:lid.hingePinPlay}} în instrumentul {{ui:editor.tool.lid}}, jocul unei noi {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} și {{ui:shape.energyChain}} și al {{ui:prop.uChannelLid}} unui profil U, {{ui:prop.clearance}} al unei noi piulițe sau găuri filetate - de două ori jocul, deoarece acesta este spațiul pe tot diametrul - și {{ui:clearance.threshold}} în {{ui:editor.tool.clearance}}. La fel se aplică pentru {{ui:split.connectorClearance}} al tuturor conectorilor din {{ui:editor.tool.split}}. În {{ui:editor.tool.jigsaw}}, {{ui:jigsaw.play}} pornește tot de la această valoare. La fel și {{ui:adapter.joinGap}} în {{ui:editor.tool.adapter}} și {{ui:lightLetters.clearance}} în {{ui:shape.lightLetters}}. Și {{ui:cutOut.clearance}} din {{ui:editor.tool.hollow}} cu pereții {{ui:shell.direction.outward}} pornește de la el. Cât timp un asemenea câmp încă are această valoare, „{{ui:printerPlay.fromFitTest}}” de lângă el spune de unde vine numărul. O balama printată în loc și îmbinările instrumentului {{ui:editor.tool.flexi}} își păstrează cei 0,4 mm: printate dintr-o bucată, golurile lor trebuie să rămână deschise și între straturi, lucru pe care un bolț printat separat nu îl măsoară. Spațiul pentru presarea unui magnet (cu excepția magneților din {{ui:editor.tool.split}}) sau a unei chei Gridfinity și spațiul pentru o mufă sau o placă cumpărată își păstrează și ele propriile valori. Corpurile deja existente într-un proiect nu se schimbă niciodată, nici un proiect pe care îl deschizi.

## Verificarea dimensiunii pe hârtie

O piesă care trebuie să se potrivească cu ceva - un ventilator, o placă electronică, un model de găuri pentru șuruburi - se verifică repede pe hârtie înainte de a o printa în 3D. O foaie de hârtie durează secunde; o printare de test costă timp și filament, iar dacă o cotă nu este corectă, trebuie printată din nou.

1. Selectează piesa, fă clic pe {{ui:editor.export}} și alege formatul **2D**, apoi PDF.
2. Sub {{ui:export.drawing.paper}} alege hârtia din imprimanta ta, A4, A3, US Letter sau US Tabloid. Un desen mai mare este împărțit pe mai multe pagini ale acesteia.
3. Printează la 100 % sau „dimensiune reală”, niciodată „potrivire la pagină”.
4. Măsoară cu o riglă o dimensiune totală pe foaie. Când se potrivește cu numărul de lângă ea, printarea este la dimensiunea reală: așază piesa reală pe ea.

Ce nu poate arăta hârtia este cum deviază imprimanta ta: plasticul se contractă puțin, iar găurile ies mai strânse. Testul de potrivire de mai sus arată asta. Mai multe despre desen în [Fișiere, salvare și partajare](chapter:files-and-saving).

## Verificarea printării

{{ui:editor.tool.printCheck}}, lângă {{ui:editor.tool.clearance}} în {{ui:editor.group.print}}, se uită la obiectele selectate, sau la toate obiectele vizibile când nu este selectat nimic, și spune într-o singură fereastră ce ar merge prost la printare. Fiecare dintre cele cinci linii ale sale este verde când nu a găsit nimic și portocalie, cu ce și unde, când a găsit:

- **{{ui:printCheck.thin.title}}**: locuri mai subțiri decât două linii ale duzei - 0,8 mm cu o duză de 0,4 mm. Slicerul omite un asemenea perete sau îl printează ca o singură linie slabă. Alege duza sub {{ui:printCheck.nozzle}} în partea de sus a ferestrei (de la 0,2 la 0,8 cu un clic, oricare alta în câmp). Locurile subțiri sunt colorate în roșu cu o grilă deschisă pe corpuri, iar linia numește cel mai subțire loc și cât de multă suprafață este prea subțire. Locurile mai mici de 1 mm² și muchiile ascuțite, cum este muchia unei pene, sunt omise.
- **{{ui:printCheck.floating.title}}**: un corp, sau o parte separată a unuia, care nu atinge nici platforma, nici o altă piesă (în limita a 0,05 mm). Ar fi printat în aer. O piesă care se sprijină pe o piesă care stă este în regulă. O piesă aflată în întregime sub planul de lucru apare tot aici: nimic din ea nu se printează.
- **{{ui:printCheck.contact.title}}**: o piesă pe platformă al cărei prim strat este foarte mic pentru înălțimea ei, cum ar fi o sferă sau un con pe vârf. Se poate desprinde în timpul printării. Verificarea avertizează sub 0,5 mm² de amprentă, măsurată la 0,1 mm deasupra platformei, pentru fiecare milimetru de înălțime: o sferă este mereu sub aceasta, un cub de 10 mm are 10.
- **{{ui:printCheck.overhang.title}}**: aceleași cifre ca la **Arată surplombele**, la unghiul setat acolo.
- **{{ui:printCheck.openMesh.title}}**: o plasă (mesh) importată cu muchii deschise sau cu muchii pe care le împart trei sau mai multe fețe. Slicerul trebuie să ghicească unde este interiorul unei asemenea plase.
  Când deschiderile sunt mici sau goluri plane mici, {{ui:printCheck.openMesh.closeHoles}} le închide într-un singur pas de anulare și verifică dacă plasa este închisă; deschiderile mari rămân deschise.

![O tavă al cărei perete drept are doar 0,6 mm grosime: Verificarea la printare îl colorează în roșu și îl numește în fereastră.](shot:print-check)

{{ui:printCheck.show}} pe o linie duce camera acolo; selectează piesele plutitoare, pe cele care stau pe prea puțin și plasele deschise, iar pentru surplombe activează **Arată surplombele**. Cât timp o constatare este vizibilă, pe butonul ei scrie {{ui:printCheck.hide}}, iar un clic o ascunde din nou, așa că poți privi o singură constatare. Pereții subțiri sunt vizibili de la început. Când fereastra se închide, **Arată surplombele** este din nou activată sau dezactivată ca înainte (dacă o comuți manual între timp, rămâne așa). Corpurile care se suprapun sunt verificate unite, așa cum le unește slicerul. Dacă schimbi proiectul cât timp fereastra este deschisă, aceasta arată {{ui:printCheck.stale}}; fă clic pe acesta sau pe {{ui:printCheck.checkAgain}}. [[Esc]] închide fereastra. Nimic din proiect nu se schimbă. O inteligență artificială rulează aceeași verificare cu `layerling_check_print`. Fereastra doar verifică, nu printează și nu salvează nimic: pentru a printa, exportă proiectul pentru slicer cu {{ui:editor.export}} în {{ui:editor.group.file}}. {{ui:printCheck.openExport}} din fereastră închide verificarea și deschide exportul.

### Analiza printării și vederea pe straturi

{{ui:editor.tool.layerCheck}}, lângă {{ui:editor.tool.printCheck}}, merge un pas mai departe: taie obiectele selectate (sau pe toate cele vizibile) în straturile pe care le depune imprimanta ta și compară fiecare strat cu cel de dedesubt, totul dintr-o dată. Nu trebuie să răsfoiești straturile ca să găsești o problemă: fereastra enumeră **constatările** sale, mai întâi problemele (roșu), apoi indiciile (galben), de jos în sus. Fiecare linie spune unde și cât de grav, de exemplu „Stratul 83–97 (16,6–19,4 mm): Surplomb 62°, 1,4 cm²”, și ce ajută. Straturile consecutive cu aceeași problemă în același loc formează o singură constatare.

![Analiza la printare a unei bile.](shot:layer-view)

Înainte de a se uita la straturi, verifică întregul: o piesă care pătrunde în platforma de printare ({{ui:finding.kind.inBed}}; straturile de sub planul de lucru nu se numără), o piesă care plutește deasupra ei, o plasă care nu este închisă, o piesă mai mare decât imprimanta aleasă în setări. Apoi, strat cu strat: {{ui:finding.kind.unsupported}} (un loc care începe fără nimic sub el, cum sunt brațele unui T), {{ui:finding.kind.overhang}} (un indiciu de la 45°, o problemă de la 60° față de verticală), {{ui:finding.kind.bridge}} (un indiciu de la o deschidere de 10 mm), {{ui:finding.kind.thinWall}} (sub două linii ale duzei), {{ui:finding.kind.smallIsland}} (un loc separat sub 2 mm² care continuă 2 mm sau mai mult) și {{ui:finding.kind.adhesion}}. Alege {{ui:layerCheck.layerHeight}} și {{ui:layerCheck.nozzle}} în partea de sus; limitele se află sub {{ui:layerCheck.advanced}}. Locurile sub 0,05 mm², cum este un vârf sau ultimul strat, nu sunt evaluate. Verificarea rulează în fundal cu o bară; {{ui:layerCheck.stop}} o oprește imediat.

Fă clic pe o constatare: **vederea pe straturi** se deschide la primul strat la care se referă, camera merge la locul respectiv, locul este colorat în roșu sau galben pe strat, iar straturile de dedesubt rămân vizibile. Glisorul stă vertical lângă un profil al secțiunii transversale pe înălțime; marcajele de lângă el arată unde sunt constatările, iar un clic pe unul sare acolo. Pe glisor, [[↑]], [[↓]], [[←]] și [[→]] mută cu un strat, [[Page Up]] și [[Page Down]] cu zece, [[Home]] și [[End]] merg la capete, [[Spațiu]] redă, [[N]] merge la constatarea următoare și [[Shift+N]] la cea dinainte. {{ui:layerCheck.view.mode}} arată {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} sau {{ui:layerCheck.view.mode.range}}; straturile care urmează pot apărea ca o umbră slabă. Acolo unde layerling are un instrument pentru constatare, un buton îl deschide: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} sau {{ui:finding.action.supportRib}}. După o modificare, lista este marcată ca învechită până când faci clic pe {{ui:layerCheck.checkAgain}}. Închiderea ferestrei pune camera înapoi unde era. Aceasta nu este o previzualizare de slicer: suporturile, umplerea și timpul de printare vin de la slicerul tău.

## Când ești gata

Alege {{ui:editor.export}} și apoi **STL** sau **3MF**. STL este cel mai simplu format. 3MF păstrează numele și culorile corpurilor individuale și este de aceea util când printezi în mai multe culori. Fereastra de export estimează și câte grame și metri de filament ar consuma piesa cu pereți și umplere (și arată greutatea plină dedesubt). Mai multe în [Fișiere și salvare](chapter:files-and-saving).
