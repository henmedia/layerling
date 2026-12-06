---
title: Măsurare și notițe
summary: Ruletă, riglă și echer, distanțe față de origine, notițe care rămân atașate de o piesă și puncte de referință la care se fixează lucrurile.
---

Ca să construiești o piesă exact, trebuie să măsori. layerling are mai multe unelte pentru asta. Niciuna nu ajunge într-un export. Grosimea pereților și golurile din interiorul unei piese se măsoară cel mai bine în [vederea în secțiune](chapter:view-and-workplane) cu {{ui:camera.sectionMeasure}}.

## Ruleta

Ruleta se află în partea de jos a barei de vizualizare de pe marginea din stânga ({{ui:camera.tapeTools}}). Ea măsoară distanțe între colțuri, muchii și fețe. Un clic pe ea deschide cinci butoane. {{ui:camera.addMeasurement}} este pornit imediat, deci următoarele două clicuri în vizualizare măsoară; un alt clic pe acel buton lasă unealta jos și păstrează butoanele deschise. Dacă măsurătorile sunt ascunse, butonul rămâne oprit până când faci clic pe el. Dacă acoperă ce vrei să măsori, trage-le de mânerul din stânga oriunde pe planul de lucru; un dublu clic pe mâner le aduce înapoi:

![Ruleta cu butoanele ei: adaugă măsurătoare, mută punctele de măsurare, șterge măsurătoarea, muchii întregi, șterge toate măsurătorile.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Fă clic pe un punct, trage până la următorul și fă clic pe el. Distanța este etichetată, cu axele pe care se întinde în față: X, Y sau Z pentru una dreaptă, XY, XZ sau YZ în diagonală pe un plan, 3D pentru toate trei. Ține cursorul deasupra etichetei ca să vezi cât se întinde pe fiecare axă, iar deasupra unui punct ca să vezi coordonatele lui. Cât timp plasezi al doilea punct, axele, distanța și întinderea pe fiecare axă apar lângă cursor. O măsurătoare care se află în mare parte în spatele altui corp se estompează; dacă ții cursorul deasupra liniei sau etichetei ei, revine. Pe o muchie sau o față opusă, al doilea punct se fixează în unghi drept față de primul când cursorul se apropie - sau oriunde pe acea muchie sau față cât ții apăsat [[Shift]]. Pe aceeași față sau pe planul de lucru, [[Shift]] păstrează măsurătoarea dreaptă pe axa principală. Pe lângă colțuri și muchii, un punct se fixează în mijlocul feței plane de sub cursor și în centrul unei muchii rotunde, cum este marginea unei găuri sau a unui cilindru: o cruciuliță într-un cerc marchează centrul disponibil, iar când cursorul se apropie, punctul se fixează și un indiciu spune al cui centru este ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} sau {{ui:camera.tapeCentreCircle}}).
2. **{{ui:camera.moveMeasurement}}:** Prinde punctele și mută-le, numărul le urmează.
3. **{{ui:camera.deleteMeasurement}}:** Apoi fă clic pe o măsurătoare ca să o elimini. Cât timp **{{ui:camera.addMeasurement}}** este activ, dacă ții apăsat [[Shift]] sau [[Ctrl]] ([[Cmd]] pe Mac) și faci clic pe un punct sau pe o linie de măsurare, o ștergi pe loc, fără să schimbi modul.
4. **{{ui:camera.tapeWholeEdges}}:** Un clic pe o muchie o măsoară în întregime. O muchie rotundă îți spune diametrul (Ø), de exemplu marginea unei găuri sau a unui cilindru, iar un arc îți spune raza (R); ține cursorul deasupra numărului ca să vezi lungimea de-a lungul muchiei. Cu acest comutator oprit, un clic pune în schimb un punct pe muchie, iar al doilea punct poate fi oriunde, așa că poți măsura diametrul sau orice altă distanță. [[Alt]] inversează comutatorul pentru un clic. Pe un cerc, punctul opus primului se fixează când cursorul se apropie, iar punctele stau pe cercul adevărat, deci diametrul iese exact. Un diametru măsurat pe muchia întreagă rămâne atunci când gaura sau cilindrul primește alt diametru în jurul aceluiași centru, de exemplu cu diametrul găurii unui grup: se mută pe noua muchie și arată noua valoare.
5. **{{ui:camera.deleteAllMeasurements}}:** Elimină toate măsurătorile deodată. Fiindcă acest lucru nu poate fi anulat, layerling întreabă mai întâi; dacă nu există măsurători, nu are ce face.
6. **{{ui:camera.tapeMarkMiddle}}:** În mijlocul fiecărei măsurători se află un mic semn rotund, cu jumătatea de jos umplută. Acesta pune un [punct de referință](#reference-points) în mijlocul măsurătorii: după un clic pe o muchie rotundă, cum este marginea unei găuri, în centrul acelui cerc - și pe o plasă (mesh) importată, unde nimic altceva nu marchează mijlocul unei găuri - iar pentru un diametru sau orice măsurătoare dreaptă, la jumătatea ei. O formă pe care o tragi se fixează apoi pe punct cu centrul ei. Un punct care există deja nu se face de două ori. Ruleta se fixează pe un punct de referință ca pe un colț, așa că poți măsura din centrul unui cerc sau din mijlocul unei linii: marchează-l, apoi fă clic pe punct.
7. **{{ui:camera.tapeTypeLength}}:** Când cel puțin un capăt al unei măsurători drepte se află pe un corp, numărul ei poate fi apăsat. Scrie o lungime nouă și apasă [[Enter]]: corpul de la al doilea punct se mută de-a lungul liniei măsurate până când distanța este exact aceea, ca la rigla din Tinkercad. Dacă este selectat doar corpul de la primul punct, se mută acela. Punctele de măsurare rămân pe corp, deci măsurătoarea îl urmează. Măsoară dintr-un colț, dintr-o muchie sau din centrul unei fețe ori al unei găuri ca să plasezi piesele la o distanță exactă: din centrul unei găuri până la mijlocul părții de sus a unui cilindru, cilindrul se mută centru la centru. O lungime negativă îl duce atât de departe dincolo de primul punct, de exemplu 5 mm în interiorul muchiei unei cutii. Un [punct de referință](#reference-points) nu aparține niciunui corp, deci între două astfel de puncte nu se mută nimic. Când măsurătoarea se întinde pe două sau trei axe, câmpul are sub lungime și câte o casetă pentru fiecare dintre ele (ΔX, ΔY, ΔZ, întinderea afișată când ții cursorul deasupra numărului): scrie acolo, iar corpul se mută doar pe acea axă. [[Tab]] trece de la o casetă la alta, [[Esc]] închide câmpul fără să mute nimic. Dacă ții cursorul deasupra numărului, afli care corp se va muta sau de ce nu poate niciunul: este blocat, ambele puncte se află pe același corp sau niciunul nu se află pe un corp. Mesajul de după spune ce s-a mutat și cu cât; o anulare îl aduce înapoi.
8. **Grosimea sub cursor:** Cât timp **{{ui:camera.addMeasurement}}** este activ și nu este plasat încă niciun punct, dacă ții cursorul deasupra unei fețe, vezi cât de gros este corpul acolo: măsurat drept spre interior, perpendicular pe față, până unde se termină materialul, cu o linie întreruptă prin corp. La o cutie scobită este peretele, la un bloc plin tot blocul, pe latura unui cilindru diametrul lui. Mișcă cursorul peste piesă ca să-i verifici pereții fără să plasezi o măsurătoare.

[[Esc]] părăsește modul de măsurare.

## Rigla

Iei {{ui:shape.ruler}} din biblioteca de forme. Este strict o unealtă de măsurare: nu apare în niciun export și nu poate fi nici grupată, nici decupată. Pentru fiecare corp care atinge sau se suprapune cu rigla, ea arată dimensiunea ca un număr plutitor chiar în vizualizare. Poți schimba acel număr chiar acolo, iar corpul îl urmează. Ridic-o în picioare sau înclin-o, și ea măsoară pe propria direcție: în picioare lângă un corp, arată înălțimea corpului. Simbolul plus plutitor creează o copie a formei măsurate; apare cât timp rigla stă culcată. Scala ei imprimată este în milimetri de-a lungul unei muchii lungi, cu zecile numerotate, și în inci de-a lungul celeilalte, cu o linie la fiecare șaisprezecime de inch și cu inchii întregi numerotați. Scala unității în care lucrezi (comutatorul din dreapta jos) rulează de-a lungul muchiei de sus; o riglă mai îngustă de 15 mm o poartă doar pe aceasta.

## Echerul

Uneori măsori mai bine în unghi drept. Fă clic pe {{ui:camera.cornerRulerTool}} în bara de vizualizare și apoi pe planul de lucru. Acolo este plasat un echer cu două brațe în unghi drept, cu gradații ca la un echer de tâmplar. Nici el nu are un corp al lui. Fă clic aproape de colțul unui corp, iar colțul echerului se fixează exact acolo. Proiectul păstrează echerul acolo unde l-ai pus, și într-un fișier .lyl salvat: când deschizi din nou proiectul, el se află în același loc, întors în același fel și măsoară din aceleași puncte, până îl elimini. Dacă ai nevoie de el în aproape fiecare proiect, pornește {{ui:workspace.startWithCornerRuler}} sub {{ui:workspace.measurement}} în setări: fiecare proiect nou începe atunci cu un echer în origine.

Echerul stă pe planul de lucru. Dacă acesta se află pe latura unui corp, echerul stă și el pe acea latură, vezi [Vizualizare și plan de lucru](chapter:view-and-workplane). Așa cotezi pe un perete vertical: pune planul de lucru pe perete, plasează echerul în colțul lui din stânga sus și fă clic pe mâner până când brațele arată spre dreapta și în jos.

- **Tragerea mânerului** îl mută.
- **Un clic scurt pe mâner** îl rotește cu 90°.
- **×-ul** de lângă el îl elimină.
- **Tragerea cercului mic de la capătul unui braț** face brațul mai lung sau mai scurt, în milimetri întregi. Cel mai de jos buton de sub mâner, {{ui:ruler.armsToPlate}}, face ambele brațe cât lățimea și adâncimea platformei de printare, pentru imprimanta aleasă în setări. Echerul păstrează lungimile brațelor odată cu proiectul, iar un echer plasat din nou le preia.
- **{{ui:ruler.arms}}** (butonul cu trei axe, chiar deasupra) deschide un comutator pentru fiecare braț, numit după axa pe care se întinde. Pe lângă cele două brațe din plan, există un al treilea care se ridică din colț, perpendicular pe planul de lucru: pe platformă arată în sus de-a lungul lui Z, cu gradații proprii, pentru un cilindru sau orice construiești în sus. Este oprit la început: fă clic pe litera lui ca să-l arăți și trage cercul mic de la capătul lui ca să-l faci mai lung sau mai scurt. Brațele din plan pot fi oprite la fel când incomodează; un braț rămâne mereu. Numerele verzi ale unui corp selectat rămân indiferent ce brațe sunt afișate, iar proiectul păstrează care sunt acelea.
- **Butonul mic din stânga mânerului** schimbă punctul din care se măsoară: exteriorul unui corp (punct final, o pictogramă cu linii) sau mijlocul lui (punct de mijloc, un reticul). Un mic comutator de același fel se află lângă fiecare număr verde și îl stabilește doar pe acela: pentru un cilindru în picioare, mijlocul pe cele două brațe și baza la înălțime, pentru unul culcat, mijlocul pe lățime și un capăt pe lungime. Când toate trei sunt din nou la fel, butonul de la mâner arată modul comun.

Dacă niște corpuri stau lângă unul dintre brațe, echerul le arată automat dimensiunile, selectate sau nu: corpuri din interiorul echerului, lângă un braț sau peste el. Un corp aflat în afara lui, în spatele colțului sau lângă un braț, dinspre exterior, nu primește niciuna. Asta funcționează doar pe placa de bază, nu pe latura unui corp. Butonul cu săgeată de sub mânerul echerului dezactivează asta, astfel încât doar corpurile selectate să-și arate dimensiunile; se păstrează cu proiectul.

Când selectezi un corp, echerul arată cu verde cât de departe se află de colț, de-a lungul ambelor brațe și în înălțime. Fă clic pe un număr verde ca să scrii o distanță, iar corpul se mută exact acolo. Cu mai multe corpuri selectate, ele contează ca unul singur: rigla măsoară conturul lor comun, iar o valoare scrisă le mută pe toate împreună, fără să schimbe pozițiile lor unele față de altele.

Liniile de ghidare ale numerelor verzi merg de-a lungul podelei, planul în care se află echerul, până la punctul de sub corp sau de lângă el; înălțimea are propria săgeată. Comutatorul fiecărui număr se află în cadrul numărului. Brațele și gradațiile sunt linii în spațiu: un corp aflat în fața lor le ascunde, așa cum ar fi ascuns un echer adevărat. Ochiul mic de sub mâner comută asta: cu ochiul tăiat, corpurile ascund echerul (starea de la început); cu ochiul deschis, echerul rămâne vizibil peste tot. Numerele de pe brațe se estompează acolo unde un corp se află în fața lor.

Cu punctul de mijloc, numerele verzi numără până la mijlocul corpului, și în înălțime. Astfel plasezi o sferă cu centrul exact la 15 mm de o muchie, fără să scazi raza. Pe un perete plasezi așa o gaură la 40 mm de la stânga și la 190 mm de sus: selectează gaura, comută pe punctul de mijloc, scrie 40 și 190. Înălțimea de acolo se numără spre exterior față de perete.

Atât ruleta, cât și echerul rămân unde sunt cât timp faci o schiță și te întorci la vizualizarea 3D. Niciunul nu intră în istoric. Echerul se păstrează cu proiectul, la fel și măsurătorile ruletei, în browser și în fișierul .lyl: sunt din nou acolo când deschizi proiectul. Butonul cu ochi dintre butoanele ruletei ascunde toate măsurătorile și le arată din nou; și dacă sunt ascunse se păstrează, iar adăugarea, mutarea sau ștergerea unei măsurători le arată mai întâi.

## Raportorul

Fă clic pe {{ui:camera.protractor}} în bara de vizualizare ca să măsori un unghi. Lângă el se deschide un rând de butoane, iar până faci din nou clic pe buton sau apeși [[Esc]], un clic în vizualizare măsoară cu raportorul. Ca ruleta, se fixează pe colțurile și muchiile corpurilor; lângă corpuri, plasează un punct pe platformă.

- {{ui:camera.protractorPoints}}: fă clic mai întâi pe vârful unghiului, apoi pe câte un punct de pe fiecare latură. Cât timp plasezi ultimul punct, unghiul se arată deja; după al treilea clic rămâne, cu un arc între laturi. Este unghiul de la vârf, de la 0° la 180°. Văzut direct de sus, din față sau dintr-o parte, măsoară unghiul așa cum se arată acolo: un colț de sus și colțul de jos chiar sub el sunt același loc. Într-o vedere înclinată este unghiul din spațiu.
- {{ui:camera.protractorFaces}}: fă clic pe două fețe plane. O scurtă linie albastră pe fiecare arată încotro este orientată, iar eticheta dă ambele unghiuri pe care le fac fețele, cel mai mic primul: o teșitură de 45° față de partea de sus arată 45° · 135°, două laturi ale unei cutii doar 90°. O față curbată nu are o direcție unică, așa că raportorul cere una plană.

Următorul clic după un unghi terminat începe unul nou, iar {{ui:camera.protractorClear}} îl elimină. Unghiul urmează corpurile când ele se mută sau se rotesc. Nimic din el nu se salvează și nu intră în istoric: dispare când lași raportorul jos.

## Distanțe față de origine și în timpul mutării

În setări, sub {{ui:workspace.appearance}}, există două comutatoare pentru dimensiuni în direct:

- {{ui:workspace.showMoveDimensions}} arată cu cât te muți în timp ce tragi. Asta include ridicarea cu săgeata albastră de deasupra unui corp; drumul în sus sau în jos apare la colțul din față. Tastele săgeți își arată și ele drumul: apăsările se adună până selectezi altceva sau tragi, iar [[Ctrl]]+[[↑]] și [[Ctrl]]+[[↓]] arată drumul în sus sau în jos. După ce dai drumul, fă clic pe un astfel de număr și scrie distanța exactă; un minus merge în jos.
- {{ui:workspace.showOriginDimensions}} arată distanțele selecției față de originea platformei, și cu mai multe corpuri selectate.

Cu {{ui:workspace.dimensionsAlwaysVisible}}, dimensiunile rămân vizibile permanent. Un corp care nu stă pe planul de lucru își arată și înălțimea deasupra lui; fă clic pe număr ca să scrii una nouă.
Lângă fiecare cotă a unui corp selectat se află un mic ac. Faceți clic pe el și cota rămâne pe ecran chiar și când corpul nu este selectat, urmează corpul când îl modificați și se salvează odată cu proiectul. Un clic pe numărul unei cote fixate selectează corpul ei, un clic pe acul portocaliu eliberează cota. [[Q]] ascunde și cotele fixate.
Cu {{ui:workspace.dimensionAxisColors}}, fiecare casetă ia culoarea axei ei, ca mânerele: roșu pentru X, verde pentru Y și albastru pentru Z. Astfel, pe o piesă mică vezi dintr-o privire care număr care este.

Pentru un moment fără ele, apasă [[Q]]: dimensiunile și distanțele din jurul selecției dispar, așa că o piesă pe care o muți se vede ușor. [[Q]] din nou le aduce înapoi. Un mâner pe care ții cursorul își arată în continuare dimensiunea.

Pe o piesă foarte mică, mânerele însele pot incomoda. [[Shift+Q]] le ascunde pe toate - pătratele pentru dimensiune și săgețile pentru ridicare, glisare și rotire - iar [[Shift+Q]] din nou le aduce înapoi. Fără ele poți totuși să tragi piesa și să scrii dimensiunile ei în dreapta, iar lista de obiecte arată care piesă este selectată.

## Verificarea jocului

Piesele care trebuie să se miște după printare - un dragon flexi, o balama printată pe loc, o cutie și capacul ei, o axă în alezajul ei - au nevoie de un spațiu între ele. Prea puțin, și se lipesc; dacă se suprapun, se printează ca o singură piesă. {{ui:editor.tool.clearance}}, lângă {{ui:editor.tool.loftSketches}}, verifică asta înainte de printare. Ia obiectele selectate sau toate obiectele vizibile când nu este selectat nimic (aceleași pe care le ia un export) și verifică fiecare pereche:

- **{{ui:clearance.kind.overlap}}** (roșu): cele două au un volum comun. Se arată cu roșu în interiorul corpurilor, care devin transparente, iar lista spune cât de mare este.
- **{{ui:clearance.kind.touching}}** (roșu): se ating și se sudează la printare.
- **{{ui:clearance.kind.tight}}** (portocaliu): cel mai îngust spațiu este mai mic decât {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (verde): cel mai îngust spațiu este cel puțin atât de lat.

Fiecare rând numește cele două piese și, pentru un spațiu, lățimea lui și unde se află: {{ui:clearance.direction.side}} (în cadrul unui strat) sau {{ui:clearance.direction.layer}} (deasupra sau dedesubt: acolo slicerul poate lăsa libere doar straturi întregi, deci un spațiu mai subțire decât un strat se închide). Fă clic pe un rând: camera merge acolo, ambele piese sunt conturate, iar o linie cu număr marchează locul cel mai îngust. Perechile mai îndepărtate de 5 mm nu sunt listate. Nimic din proiect nu se schimbă: verificarea nu salvează nimic și nu lasă nimic de anulat.

{{ui:clearance.threshold}} începe la 0,3 mm; 0,3 este strâns, 0,4 este uzual pentru o printare pe loc. Schimbarea lui sortează lista din nou imediat, fără o nouă verificare, iar browserul păstrează valoarea. {{ui:clearance.splitParts}} (pornit la început) verifică între ele și piesele separate ale unui singur obiect: un dragon flexi sau o balama importată ca un singur STL este un singur obiect, dar zalele lui sunt piese separate. Ele sunt listate ca „Nume · Part 2”. O piesă din interiorul unei cavități a alteia, o bilă într-o colivie, este o piesă de sine stătătoare.

Dacă schimbi proiectul cât timp panoul este deschis, acesta arată {{ui:clearance.stale}}; fă clic pe asta sau pe {{ui:clearance.checkAgain}}. [[Esc]] sau {{ui:clearance.close}} închide panoul. Scalarea schimbă și golurile: un model flexi scalat la 70 % păstrează 70 % din golurile lui, așa că verifică din nou după scalare.

Verificarea măsoară plasa de triunghiuri pe care o primește slicerul. O axă rotundă și alezajul ei sunt poligoane cu colțurile pe cerc, deci un gol poate ieși cu câteva sutimi mai mic decât numerele rotunde. O pereche cu prea multe triunghiuri este listată ca {{ui:clearance.kind.unchecked}}. Un AI rulează aceeași verificare cu `layerling_check_clearance`.

## Notițe

O notiță consemnează ce nu spune geometria: „Acest șurub este cu 0,3 mm prea strâns”, „printează capacul încă o dată”, „cotează de la Peter”. Plasează una cu {{ui:editor.tool.note}} sau cu tasta [[N]].

- Dacă plasezi notița **pe un corp**, ea îl însoțește.
- Dacă o plasezi **alături**, rămâne pe planul de lucru ({{ui:note.free}}).
- {{ui:note.detach}} eliberează o notiță atașată de corp.
- {{ui:note.forAi}} transformă o notiță într-o cerere pentru un agent AI de pe puntea MCP (vezi „AI cu MCP”): agentul o citește cu `layerling_list_notes`, face lucrarea și răspunde în aceeași notiță, sub textul tău. El poate pune și notițe proprii pe model, ca să întrebe sau să raporteze ceva într-un loc. Cere-i agentului să-ți urmărească notițele și el le așteaptă cu `layerling_wait_for_notes`: tu lucrezi doar pe model, iar fiecare cerere nouă este preluată imediat ce bifezi caseta, fără să te întorci la fereastra agentului.
- {{ui:editor.tool.group}} preia o notiță atașată în grup; {{ui:editor.tool.ungroup}} o dă piesei vizibile de sub ea, inclusiv unui grup din interior. Cât timp un grup este deschis cu {{ui:group.edit}}, notițele lui se mută odată cu piesa de sub ele și revin la grup cu {{ui:group.done}}; anularea le pune la loc așa cum erau.
- Dacă corpul ei este șters sau nu mai există niciun corp vizibil sub ea, notița rămâne unde se afla, pe planul de lucru.
- Tragerea acului mută notița. Un clic pe ac pliază cartonașul, rămâne doar numărul mic; încă un clic îl deschide din nou. Un clic în text îl editează.
- Cât timp scrii, [[Enter]] păstrează textul, iar [[Esc]] îl readuce la cum era înainte să începi; [[Shift]]+[[Enter]] începe o linie nouă.
- **Într-o schiță**, {{ui:editor.tool.note}} sau [[N]] plasează tot o notiță, oriunde pe schiță. Toate notițele unei schițe aparțin corpului ei: în vizualizarea 3D stau pe el, pe partea de sus a unui corp extrudat sau măturat și pe profilul desenat al unuia de revoluție, și se mută odată cu el. Când deschizi din nou schița, ea arată notițele corpului, inclusiv pe cele plasate în 3D. În schiță, Anulare retrage o notiță ca pe o linie, iar {{ui:sketch.cancel}} renunță la ce ai schimbat în notițe. [[Shift]]+[[N]] arată sau ascunde notițele și aici.

Notițele se salvează în proiect, nu apar în niciun export și pot fi arătate sau ascunse cu {{ui:visibility.notes}} (în {{ui:editor.visibilityOptions}}, săgeata de lângă pictograma ochiului) sau cu [[Shift]]+[[N]]. Cât timp sunt ascunse, butonul cu ochi de sub butonul de notițe din bara din stânga arată câte sunt, ca să nu le ratezi.

## Puncte de referință

Un punct de referință este un semn gol în spațiu, ca un semn de creion sau un punct de trasare într-un atelier: nu aparține niciunui corp, nu se printează niciodată, iar alte lucruri se fixează pe el. Fă clic dreapta pe un corp și alege {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} sau {{ui:contextMenu.markMidpoints}}: punctele apar pe fața de sus a corpului (a întregii selecții, dacă ai selectat mai multe). {{ui:contextMenu.markFaceCenter}} pune în schimb unul în mijlocul feței plane pe care ai făcut clic dreapta, de exemplu pe o latură sau la un capăt. Cu un pivot stabilit, {{ui:contextMenu.markPivot}} pune unul exact pe el, astfel încât centrul altei piese să se fixeze pe punctul în jurul căruia se rotește selecția.

- Trage un punct ca să-l muți: se fixează pe colțurile, mijloacele muchiilor și fețelor corpurilor, pe colțurile lor reale și pe alte puncte; ține apăsat [[Alt]] ca să-l lași liber. Sau fă clic pe el ca să vezi coordonatele lui și să scrii altele noi; ele folosesc unitatea pe care ai stabilit-o. Fiecare cartonaș poate fi tras în lături de titlu dacă acoperă ceva, de unul singur: celelalte rămân unde sunt, iar un dublu clic pe titlu îl aduce înapoi. Cartonașul pe care l-ai atins ultimul stă în fața celorlalte. **Șterge tot** într-un cartonaș sau **Șterge toate punctele de referință** în meniul clic dreapta (al unui corp sau al unui loc gol din vizualizarea 3D) șterge toate punctele deodată. {{ui:common.delete}} îl elimină.
- Ruleta poate marca și ea un punct: {{ui:camera.tapeMarkMiddle}}, semnul pe jumătate umplut din mijlocul unei măsurători, pune unul în mijlocul ei, de exemplu în centrul unei găuri rotunde. Și măsoară dintr-un punct: ruleta se fixează pe punctele de referință ca pe colțuri.
- Când tragi o formă, muchiile și centrul ei se fixează pe un punct, ca pe alte forme ({{ui:workspace.objectSnap}}). Echerul se fixează și el pe puncte.
- Punctele se salvează în proiect, nu apar în niciun export și sunt arătate sau ascunse împreună cu notițele prin {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- Un AI le poate marca, lista și elimina cu `layerling_add_reference_points`, `layerling_list_reference_points` și `layerling_remove_reference_points`.

## Imagini de referință

O imagine de referință este o poză pe care aliniezi piese: așază fotografia unei plăci cu circuite pe podeaua carcasei ei și plasează distanțierele, găurile și decupările conectorilor chiar pe ea. Este un ghid, nu un corp: nu se printează niciodată, nu se exportă niciodată (STL, 3MF, OBJ, STEP, SVG), nu face niciodată parte dintr-un grup, un pachet sau o decupare, iar estimarea printării o lasă deoparte.

- Deschide {{ui:editor.import}} și alege {{ui:import.referenceImage}}, apoi o imagine PNG, JPG, WebP, GIF sau BMP. Ea ajunge pe planul de lucru - pe platformă sau pe fața pe care ai pus planul de lucru - cu latura mai lungă de 100 mm, pe jumătate transparentă.
- Mut-o, rotește-o și redimensionează-o cu mânerele ei ca pe orice formă. Un corp aflat în fața ei este ales primul, așa că lucrul deasupra ei nu prinde imaginea.
- {{ui:referenceImage.seeThrough}} din setările ei o estompează de la plină până la abia vizibilă.
- {{ui:referenceImage.calibrate}} îi dă dimensiunea adevărată, ca în schiță: fă clic pe două puncte de pe imagine a căror distanță reală o cunoști - de exemplu două găuri de montaj ale plăcii - și scrie acea distanță în {{ui:referenceImage.distance}}. Imaginea își păstrează proporțiile și mijlocul.
- Într-o schiță pe platformă, imaginea se vede sub desenul tău: la locul, dimensiunea și rotația ei, oglindită dacă ai oglindit-o, și cu setarea ei {{ui:referenceImage.seeThrough}}, așa că poți desena peste ea. O imagine înclinată sau oglindită sus/jos, și orice imagine dintr-o schiță pe o față, arată doar conturul.
- Blochează-o cu lacătul din antetul setărilor ei și rămâne pe loc: clicurile trec atunci prin ea până la platformă. Alege-o în lista de obiecte ca s-o deblochezi.
- Imaginea se salvează o singură dată în fișierul proiectului, oricât de des este copiată sau anulată. O imagine mare mărește fișierul cu tot atât; mesajul de la adăugarea ei spune cât de mare este.
- Un AI adaugă, mută, calibrează, estompează și blochează una cu `layerling_reference_image`. Cu `trace` o trasează într-un corp de schiță aflat pe ea, ca {{ui:sketch.traceImage}} al schiței.
