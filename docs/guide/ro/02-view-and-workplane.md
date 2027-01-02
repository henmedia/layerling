---
title: Vizualizare și plan de lucru
summary: Cum te deplasezi prin scenă, cum privești drept în față și cum plasezi formele noi pe orice suprafață dorești.
---

## Deplasarea prin scenă

Cu mouse-ul:

| Ce faci | Ce se întâmplă |
| --- | --- |
| tragi cu butonul din dreapta | rotești vizualizarea |
| faci clic cu butonul din dreapta | pe un corp, un meniu cu cele mai folosite comenzi: duplicare, gaură sau solid, grupare, ascundere, blocare, ștergere și altele; pe spațiu gol, Lipește și Selectează tot |
| tragi cu butonul din mijloc | muți vizualizarea |
| rotița mouse-ului | mărești și micșorezi |
| ții apăsat [[Ctrl]] / [[Cmd]] și tragi cu butonul din stânga | mută de asemenea vizualizarea (pe trackpadul unui MacBook: ține apăsat [[Cmd]], apasă și trage); pe un Mac, dacă ții apăsat Control, vizualizarea se rotește, deoarece Control-clic este clicul din dreapta al Mac-ului |
| dublu clic pe planul de lucru gol sau lângă platformă | mută vizualizarea astfel încât locul respectiv să ajungă în mijloc; vizualizarea se rotește apoi în jurul lui |
| clic dreapta, apoi {{ui:contextMenu.centreView}} | mută vizualizarea astfel încât locul de sub cursor, pe un corp sau pe planul de lucru, să ajungă în mijloc; vizualizarea se rotește apoi în jurul lui |

Acestea sunt butoanele proprii ale layerling; cu {{ui:workspace.mouseScheme}} din setări le treci pe stilul Fusion, SolidWorks sau al slicerului tău (vezi mai jos).

Cât de repede mărește rotița se stabilește cu {{ui:workspace.zoomSpeed}} în setări, la {{ui:workspace.controls}}: un cursor de la 1 la 14, inițial 5. Acesta reglează rotița, trackpadul, mărirea cu două degete pe un ecran tactil și mărirea prin tragere; butoanele și tastele [[+]] și [[−]] măresc întotdeauna în aceiași pași mici. Un clic al rotiței unui mouse mărește la fel în orice browser, iar un trackpad mărește în funcție de cât de departe mături cu degetul. {{ui:workspace.panSpeed}}, de sub el, stabilește cât de repede urmează vizualizarea mouse-ul când o muți, un cursor de la 1 la 9: la 5, valoarea inițială, punctul pe care îl apuci rămâne sub cursor.

**Butoanele mouse-ului ca în slicerul tău.** Dacă ești obișnuit cu Bambu Studio sau OrcaSlicer, setează {{ui:workspace.mouseScheme}} în setări, la {{ui:workspace.controls}}, pe {{ui:workspace.mouseSchemeSlicer}}. O tragere cu stânga pe spațiu gol rotește atunci vizualizarea, butonul din dreapta o mută așa cum o face cel din mijloc, iar Shift cu o tragere cu stânga desenează caseta de selecție. O tragere pe un corp îl mută în continuare, iar un clic scurt cu dreapta deschide în continuare meniul. Într-o schiță, butonul din dreapta mută și el vizualizarea.

**Butoanele mouse-ului ca în programul tău CAD.** Schema proprie layerling este cea din Tinkercad și Onshape: butonul din dreapta rotește vederea, cel din mijloc o mută. Cu {{ui:workspace.mouseSchemeFusion}}, butonul din mijloc mută vederea, o rotește cu Shift și mărește sau micșorează cu Ctrl și Shift. Cu {{ui:workspace.mouseSchemeSolidWorks}}, butonul din mijloc rotește vederea, o mută cu Ctrl și mărește sau micșorează cu Shift. Trage în sus ca să te apropii și în jos ca să te depărtezi. Butonul din dreapta rotește vederea în ambele, rotița mărește ca întotdeauna, iar butonul stâng selectează și mută. O schiță este plană, așa că acolo butonul din mijloc o mută mereu.

**Mouse 3D.** Un SpaceMouse sau un alt mouse 3D rotește, mută și mărește vizualizarea 3D: împinge capacul în față pentru a mări, alunecă-l pentru a muta vizualizarea, înclină-l înainte sau înapoi pentru a înclina vizualizarea și răsucește-l pentru a roti vizualizarea. Vizualizarea rămâne mereu orizontală, așa că înclinarea capacului spre stânga sau dreapta nu o mișcă. În setări, la {{ui:workspace.controls}}, fă clic pe {{ui:workspace.spaceMouseConnect}} și alege dispozitivul în fereastra pe care o deschide browserul; acesta reține alegerea, deci e nevoie de ea o singură dată. Funcționează în Chrome și Edge, care pot accesa astfel de dispozitive; Firefox și Safari nu pot. Dacă o direcție pare inversată, bifeaz-o sub buton: deplasare lateral, deplasare sus și jos, mărire, înclinare sau răsucire. Unele mouse-uri 3D sunt recunoscute de browser și ca gamepad; layerling îl preia atunci singur, de îndată ce miști capacul, fără clic pe {{ui:workspace.spaceMouseConnect}} după o repornire. Un mouse preluat ca gamepad își păstrează direcțiile bifate separat de cele de după {{ui:workspace.spaceMouseConnect}}, deoarece unele dispozitive merg acolo în sens invers; un rând sub casete spune când mouse-ul este citit în acest mod. Cât de repede mișcă vizualizarea se stabilește cu cursorul {{ui:workspace.spaceMouseSpeed}} de sub casete; {{ui:workspace.zoomSpeed}} și {{ui:workspace.panSpeed}} sunt doar pentru mouse-ul obișnuit.

**Mouse 3D prin 3DxWare.** Cu 3DxWare, driverul 3Dconnexion, mouse-ul 3D funcționează în orice browser, inclusiv în Firefox și Safari. Bifează {{ui:workspace.spaceMouse3dx}} la {{ui:workspace.controls}}; în Firefox și Safari este bifat de la început. Rândul de dedesubt spune dacă 3DxWare a fost găsit; dacă rulează, dar nu este găsit, deschide o dată pagina dată de acel rând și acceptă certificatul ei. Cât timp 3DxWare este conectat, el mișcă vederea, iar mouse-ul nu mai este citit și pe celelalte căi. Direcțiile inversate și {{ui:workspace.spaceMouseSpeed}} se adaugă setărilor proprii ale 3DxWare; direcțiile inversate sunt păstrate separat pentru această cale. Butoanele mouse-ului pot rula comenzi layerling: setează-le în setările 3DxWare, la Layerling, unde sunt oferite comenzile barei de instrumente și vederile, cum ar fi vederea de sus. Butoanele de vedere proprii ale 3DxWare rotesc vederea ca și cubul de vedere. Dacă ceva nu este în regulă cu mișcarea, ajută {{ui:workspace.spaceMouseReport}} din același loc: apasă {{ui:workspace.spaceMouseReportRecord}}, mișcă mouse-ul 10 secunde, apoi {{ui:workspace.spaceMouseReportSave}} și atașează fișierul la raportul de eroare, înregistrat o dată cu {{ui:workspace.spaceMouse3dx}} bifat și o dată fără. În setările 3DxWare pentru Layerling, Object Mode este modul de navigare potrivit pentru lucrul la piese: celelalte moduri fac camera să zboare prin scenă și pot fi mult prea rapide. Dacă 3DxWare mișcă vederea prea repede, un mesaj te anunță. Înclinarea continuă peste punctul cel mai înalt; cu {{ui:workspace.spaceMouseStopAtTop}} bifat, se oprește la verticală, de sus și de jos, ca la mouse.

![Pagina Comenzi din setări, derulată până la mouse-ul 3D: „Raport despre o problemă” spune ce va conține fișierul, cu butonul Înregistrează dedesubt.](shot:space-mouse-report)

Pe o tabletă sau un telefon, două degete măresc (depărtează și apropie) și mută vizualizarea (alunecă împreună). Un deget pe spațiu gol rotește vizualizarea, iar o atingere acolo șterge selecția; pe o formă sau pe un mâner acționează asupra proiectului, exact ca butonul din stânga al mouse-ului. Pentru a roti vizualizarea și cu un deget care pornește pe o formă, pornește {{ui:camera.touchRotate}} în bara de vizualizare. Comutatorul apare pe dispozitivele cu ecran tactil.

O tabletă grafică cu stilou se comportă ca un mouse: vârful este butonul din stânga, butonul de pe corpul stiloului este cel din dreapta, pentru rotirea vizualizării și pentru meniu. Tastele rapide ale tabletei pot fi setate în driverul ei la [comenzile rapide de la tastatură](chapter:shortcuts) ale layerling.

**Pe o tabletă, lucrează cu un stilou, dacă poți.** Vârful lui este mult mai fin decât un vârf de deget și nu acoperă ținta, așa că punctele mici, liniile subțiri și mânerele dintr-o schiță, punctele de măsurare și muchiile sunt atinse exact, iar munca îndelungată e mai puțin obositoare. layerling lasă deja un deget să ajungă puțin mai departe spre puncte, linii, mânere și muchii decât un cursor de mouse, dar stiloul rămâne varianta mai precisă. Acest lucru este valabil pentru un stilou pe care tableta îl recunoaște ca stilou (un S Pen, un Apple Pencil și altele asemenea). Un stilou simplu cu vârf de cauciuc contează pentru ecran ca un deget și nu este mai fin decât acesta. Un astfel de stilou apucă mânerele unei selecții doar acolo unde se află, ca un mouse, nu de la distanța unui deget. Cu un deget sau cu un stilou, un cursor se mișcă doar când îi apuci butonul și îl tragi lateral: o mișcare care începe în altă parte a barei derulează panoul și lasă valoarea neschimbată.

Pe o tabletă nu există buton drept al mouse-ului: ține un deget nemișcat pe o formă sau pe spațiu gol timp de o jumătate de secundă și se deschide meniul pe care îl deschide un clic dreapta, cu **Selectează tot** pe spațiu gol. **Selectează mai multe** din același meniu ține locul tastei Shift pe o tabletă: fiecare atingere a unui corp îl adaugă atunci la selecție sau îl scoate din ea, până când atingi spațiu gol sau apeși [[Esc]]; un deget pe spațiu gol rotește în continuare vizualizarea. Mânerele din jurul unei forme selectate pot fi prinse de un deget și de puțin lângă ele.

### Cubul de vizualizare

Cubul din stânga sus arată încotro privești. Un clic pe una dintre fețele lui sare la vederea dreaptă de sus, de jos, din față, din spate, din stânga sau din dreapta. Un clic pe un colț al cubului privește modelul oblic dinspre acel colț, iar un clic lângă o muchie privește dinspre muchia respectivă, între două fețe; locul se luminează cât timp cursorul se află pe el. Tastele numerice [[1]] până la [[6]] dau, de asemenea, vederile drepte. Ține apăsat [[Shift]] odată cu ele și vizualizarea se mărește și pe selecție, ca și cu [[Shift]]+[[F]].

Trage cubul pentru a roti vizualizarea, exact ca la tragerea cu butonul din dreapta al mouse-ului. Când nu este nimic selectat, tastele săgeți rotesc și ele vizualizarea: 15° la o apăsare, 90° cu [[Shift]], 1° cu [[Alt]]. Ele rotesc modelul în direcția în care arată - [[→]] întoarce fața din față spre dreapta, [[↑]] înclină fața din față în sus. Cu [[Ctrl]] apăsat, săgețile alunecă în schimb vizualizarea pe ecran: o zecime din imagine la o apăsare, jumătate din ea și cu [[Shift]]. Modelul se mișcă în direcția în care arată ele. Dacă ceva este selectat, săgețile îl mută; fă mai întâi clic pe spațiu gol pentru a roti vizualizarea. Pe un ecran tactil, aceasta funcționează cu un deget, fără a porni {{ui:camera.touchRotate}}.

Cele de mai jos se aplică atunci când {{ui:workspace.viewCubeLocksSideView}} este pornit în setări, la {{ui:workspace.appearance}}; la început este oprit. Un clic pe o față a cubului, sau una dintre tastele [[1]] – [[6]], fixează totodată vederea pe acea parte, pentru alinierea pieselor: partea apare plată, fără perspectivă, iar vederea nu se mai rotește; deplasarea și zoomul funcționează în continuare. Un lacăt în colțul cubului arată asta. [[Esc]], un clic pe lacăt sau aceeași față încă o dată revin la vederea pe care o aveai înainte. {{ui:camera.home}}, un colț sau o muchie a cubului, tragerea cubului și tastele săgeți o eliberează și ele, fără a reveni.

### Bara de vizualizare

La marginea din stânga se află o bară îngustă. Fiecare buton, de sus în jos, dintr-o privire; butonul de deasupra tabelului tipărește tabelul pe o singură foaie, ca să-l ții lângă calculator, sau îl salvează ca PDF:

{{print-table}}

| | Buton | Ce face | Tastă |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Întreaga scenă în vizualizare | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Mărește pe selecție; fără nicio selecție, pe întreaga scenă | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Mărește cu un pas | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Micșorează cu un pas | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Un deget rotește vizualizarea, și pe o formă (doar ecrane tactile) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Ce mânere ajunge un deget să atingă: toate, de mutare, de dimensiune, de rotire sau niciunul (doar ecrane tactile) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Vizualizare plată, fără perspectivă, sau înapoi | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | O a doua vizualizare, într-o fereastră separată |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Bare de derulare care alunecă vizualizarea |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Ascunde platforma și grila ei, pentru a privi de dedesubt |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Cât se desenează în jurul modelului: notițe, cote, grilă și altele | [[V]] ținut apăsat arată tot |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Pune planul de lucru pe o față | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | O schiță din conturul unei fețe pe care faci clic |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | O schiță din conturul selecției |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Întoarce vizualizarea perpendicular pe planul de lucru | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Ascunde planul de lucru de pe o față (doar cât timp nu se află la locul lui obișnuit pe placa de bază) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Pune planul de lucru la loc pe placa de bază (doar cât timp nu se află acolo la locul lui obișnuit) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Taie vizualizarea pentru a privi înăuntru |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Măsoară între puncte și muchii |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Așază o echeră cu scară într-un colț |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Măsoară un unghi între puncte sau fețe, sau al unei linii față de axe |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Plasează o notiță pe proiect | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Arată sau ascunde notițele și punctele de reper | [[Shift]]+[[N]] |

Unele butoane apar doar acolo unde pot fi folosite: cele două pentru degete pe un ecran tactil, a doua vizualizare pe un calculator, iar ochiul și săgeata planului de lucru cât timp acesta nu se află la locul lui obișnuit pe placa de bază. Cu {{ui:workspace.measureBar}} pornit, ruleta, echera și raportorul stau în schimb într-o bară proprie (vederea în secțiune se mută și ea acolo doar când bara de vizualizare este ascunsă).

Mai în detaliu:

- {{ui:camera.home}} readuce întreaga scenă în vizualizare. Tasta este [[Home]]; [[F]] face același lucru când nu este nimic selectat.
- {{ui:camera.focusSelection}} mărește pe selecție ([[F]] sau [[Shift]]+[[F]]); fără nicio selecție aduce întreaga scenă în vizualizare, ca [[F]].
- {{ui:camera.zoomIn}} și {{ui:camera.zoomOut}} măresc și micșorează pas cu pas, la fel ca tastele [[+]] și [[−]].
- {{ui:camera.orthographic}} trece la o vizualizare plată, în care muchiile paralele rămân paralele. Pentru măsurat și pentru alinierea muchiilor, aceasta este adesea mai comodă decât vizualizarea în perspectivă. [[O]] comută încoace și încolo, iar un al doilea clic revine.
- {{ui:camera.secondView}} deschide o a doua vizualizare a proiectului într-o fereastră separată, descrisă mai jos. Un al doilea clic o închide.
- {{ui:camera.showScrollbars}} pune o bară de derulare de-a lungul marginii de jos a vizualizării și una pe marginea ei din dreapta. Fiecare bară apare doar când platforma sau o piesă depășește vizualizarea pe direcția ei. Trage o bară pentru a aluneca vizualizarea lin, fă clic pe o săgeată de la capătul ei pentru a o muta puțin (ține apăsat pentru a continua) sau fă clic lângă bară pentru a o muta cu cea mai mare parte a vizualizării. Nu se rotește nimic și, spre deosebire de tastele săgeți, barele funcționează și cât timp o piesă este selectată - util de aproape, la detalii mici. Un al doilea clic le ascunde; {{ui:workspace.startWithScrollbars}} din setări stabilește dacă un proiect se deschide cu ele. Acest browser reține și el comutatorul.
- {{ui:camera.hideWorkplane}} (ochiul de deasupra unei grile) ascunde platforma cu grila ei, ca să poți privi partea de dedesubt a unui proiect din partea de jos. Se schimbă doar vizualizarea: formele noi aterizează în continuare pe planul de lucru. Un al doilea clic o arată din nou. Cu un plan de lucru pe o față, butonul se numește {{ui:camera.hideBuildPlate}} și ascunde doar platforma de printare: planul de lucru de pe față rămâne, el are ochiul lui, {{ui:camera.hideFaceWorkplane}}. Este și o comandă în căutarea de comenzi, deci o tastă proprie o poate comuta.
- {{ui:camera.placeWorkplane}}, ruleta și echera sunt instrumente aparte, tratate mai jos și în [Măsurare și notițe](chapter:measuring-and-notes).

Săgeata mică din capătul de sus al barei o ascunde dacă te încurcă. Același buton, tras, mută bara oriunde în editor, și într-o schiță; un dublu clic o pune la loc. Previzualizarea 3D a unei schițe revoluționate se mută în același fel, de titlul ei.

{{ui:workspace.viewBarButtons}} din setări scoate din bară butoanele pe care nu le folosești niciodată: o bifă pentru fiecare buton, iar {{ui:workspace.ribbonShowAll}} le aduce înapoi pe toate. Tastele și căutarea de comenzi execută în continuare ce ai scos.

Când vizualizarea nu este destul de înaltă pentru bară într-o singură coloană, bara se așază pe două, astfel încât niciun buton să nu ajungă sub marginea de jos. Controalele mai mari ({{ui:workspace.toolbarSize}}) au nevoie de mai multă înălțime; cu {{ui:workspace.measureBar}} pornit, bara este mai scurtă cu trei butoane și rămâne pe o singură coloană la o vizualizare mai joasă.

Un proiect se deschide așa cum l-ai lăsat: unghiul, mărirea și poziția vizualizării sunt păstrate odată cu el în acest browser, așa că continui de unde ai rămas, și după ce ai apăsat Home sau ai închis pagina. Un fișier salvat (.lyl) poartă vizualizarea cu el, deci se deschide în ea și în altă parte. Vizualizarea nu face parte din istoricul de anulare.

În fiecare proiect poți păstra și patru vizualizări proprii. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] sau [[Shift]]+[[0]] salvează vizualizarea exact așa cum este - unghi, poziție, mărire și plată sau în perspectivă - sub acea tastă, iar tasta singură ([[7]], [[8]], [[9]] sau [[0]]) o readuce. Un mesaj din stânga sus confirmă salvarea; o nouă salvare sub aceeași tastă înlocuiește vizualizarea. Ca vizualizarea de mai sus, vizualizările salvate rămân cu proiectul în acest browser și călătoresc într-un fișier salvat (.lyl), iar ele nu fac parte din istoricul de anulare.

### Nivelul de detaliu

{{ui:detail.title}} din bara de vizualizare deschide un cursor pentru cât se desenează în jurul modelului tău, de la {{ui:detail.level5}} la {{ui:detail.level1}}. {{ui:detail.level4}} omite notițele și etichetele platformei, {{ui:detail.level3}} și punctele de reper, distanțele de la mutare și până la origine, precum și înălțimea deasupra platformei, {{ui:detail.level2}} și cotele de la selecție, liniile ajutătoare de fixare și săgețile axelor, iar {{ui:detail.level1}} și grila. {{ui:detail.distances}} cuprinde distanțele la mutare, până la origine și înălțimea deasupra platformei, iar {{ui:detail.dimensions}} cuprinde casetele cu dimensiunile selecției (lățime, adâncime, înălțime) și unghiurile.

![Fereastra nivelului de detaliu: sus cursorul, iar sub el câte un comutator pentru fiecare element desenat în jurul modelului.](shot:detail-level)

Sub cursor, fiecare dintre acestea are propriul comutator; schimbă unul și nivelul se numește {{ui:detail.own}}. {{ui:detail.handles}}, pătratele și săgețile de la selecție, rămân la fiecare nivel până le oprești aici. Ce oprești în setări rămâne oprit la fiecare nivel. Ținând apăsat [[V]], se arată totul pentru un moment, inclusiv ce au ascuns [[Q]] și [[Shift+Q]]. Un câmp pe care faci clic între timp rămâne deschis după ce îl dai drumul. Se schimbă doar vizualizarea: fixarea și măsurarea merg mai departe, o măsurătoare a ruletei rămâne mereu, iar nici proiectul, nici o exportare nu se schimbă. Schița are propriul cursor, pentru notițe, muchiile altor piese, cote și grilă, iar acest browser le reține pe amândouă.

### O a doua vizualizare în propria fereastră

{{ui:camera.secondView}} deschide o fereastră care arată același proiect printr-o cameră proprie, astfel încât să-l vezi din două părți deodată - din față, de exemplu, în timp ce lucrezi de sus. Fiecare modificare pe care o faci în editor apare acolo imediat; proiectul se modifică doar în fereastra principală, iar mânerele rămân și ele acolo. În a doua fereastră, mouse-ul și cubul de vizualizare rotesc vizualizarea ei ca aici, și tot așa și tastele: [[1]] până la [[6]], [[F]], [[Home]], [[O]], [[+]] și [[−]], tastele săgeți pentru rotire ([[Alt]]: 1°) și [[Ctrl]] cu săgețile pentru alunecare. [[F]] acolo mărește pe ce este selectat în editor. Cele patru vizualizări salvate ale proiectului funcționează și acolo: [[7]], [[8]], [[9]] și [[0]] le readuc, iar [[Shift]] cu una dintre aceste taste salvează sub ea vizualizarea ferestrei respective - pentru ambele ferestre. Propria ei bară de vizualizare are {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} și {{ui:camera.hideWorkplane}}, iar ele acționează doar asupra acelei ferestre. Fereastra se deschide unde ai lăsat-o, la aceeași dimensiune, și se închide odată cu editorul. Pe telefoane și tablete butonul nu este afișat.

## Privind înăuntru: vederea în secțiune

{{ui:camera.sectionView}}, instrumentul de tăiere de sub butoanele planului de lucru, taie vizualizarea de-a lungul unui plan, ca să poți verifica pereți, cavități și piese care se potrivesc una în alta. Nu se taie nimic în realitate: proiectul, fișierele lui și fiecare exportare rămân întregi. Acolo unde planul trece printr-un solid, tăietura este umplută cu culoarea corpului, puțin mai închisă, iar o gaură din ea rămâne goală, ca să deosebești plinul de gol; fața umplută apare la o clipă după ce planul se oprește din mișcare. La {{ui:camera.sectionCutFace}} alegi cum arată tăietura: {{ui:camera.sectionCutFaceHatch}}, cea inițială, o hașurează ca pe un desen, iar un corp aflat în interiorul altuia este hașurat în sens invers, ca cele două să se deosebească; {{ui:camera.sectionCutFaceFill}} o umple uniform; {{ui:camera.sectionCutFaceOpen}} o lasă deschisă, iar tu privești în pielea corpului. Alegerea este valabilă pentru fiecare proiect.

![Fereastra instrumentului Vedere în secțiune lângă un corp tăiat de-a lungul axei X: secțiunea arată gaura din interior.](shot:section-view)

- Alege axa peste care stă planul: X (lățime), Y (adâncime) sau Z (înălțime), ca în câmpurile de poziție. Planul pornește la mijlocul proiectului tău.
- {{ui:camera.sectionOrientation}} stabilește ce urmează aceste axe. {{ui:camera.sectionOrientationWorld}} ia axele proiectului. {{ui:camera.sectionOrientationWorkplane}} le ia pe cele ale planului de lucru: Z taie atunci paralel cu el, X și Y perpendicular pe el, iar poziția se măsoară de la originea lui. Cu planul de lucru pe o față înclinată, tai paralel cu acea față, iar tăietura se mută odată cu planul de lucru când îl muți. {{ui:camera.sectionOrientationView}} întoarce planul cu fața spre ecran: ia ce se află în față, iar cursorul îl împinge mai adânc în proiect de-a lungul liniei tale de privire, de exemplu pentru a ajunge la o piesă îngropată și a face clic pe ea. Când rotești vizualizarea, tăietura se rotește odată cu ea; mărirea și mutarea vizualizării o lasă unde este. Oprește {{ui:camera.sectionFollowView}} pentru a ține tăietura pe loc și a privi fața tăiată din lateral.
- {{ui:camera.sectionMoveWithCamera}}, sub {{ui:camera.sectionFollowView}} și oprit la început, mișcă tăietura ca în Blender: își păstrează distanța în fața camerei, astfel că apropierea taie mai adânc, iar poziția este acea distanță. Cât timp o tăietură este activă, tastele `[` / `]` o mută cu 1 mm înapoi sau mai adânc ([[Shift]] / `{` `}`: 10 mm), iar [[Alt]] cu rotița mouse-ului face la fel, cu panoul deschis sau închis; cât timp folosești pensula de vopsit, tastele rămân ale pensulei.
- {{ui:camera.sectionCoarse}} mută planul de-a lungul întregului proiect, {{ui:camera.sectionFine}} îl mută puțin de o parte și de alta a locului unde se află, pentru zecimi de milimetru. Poți și să tastezi poziția.
- {{ui:camera.sectionTop}} și {{ui:camera.sectionBottom}} de lângă poziție pun planul chiar în interiorul părții de sus sau de jos a ceea ce ai selectat, sau a întregului proiect dacă nu este nimic selectat, de exemplu pentru a măsura chiar la o margine. Pe X și Y, și cu axele vizualizării, ele se citesc {{ui:camera.sectionMax}} și {{ui:camera.sectionMin}}.
- Butonul de lângă axe arată cealaltă parte a tăieturii, {{ui:camera.sectionReset}} pune planul la loc la mijloc, iar {{ui:camera.sectionShowPlane}} ascunde planul albastru.
- Poți face clic și selecta ce deschide tăietura, inclusiv pereții interiori.
- {{ui:camera.sectionWorkplane}} pune planul de lucru pe tăietură. Acesta se așază pe planul secțiunii și este întors în afara corpului care rămâne, ca fața pe care o lasă o tăietură. Dacă treci apoi la schiță, aceasta pornește exact de acolo, iar conturul slab arată tăietura, de-a lungul căreia poți desena și la care te poți fixa. Așa schițezi, de exemplu, un capac care se potrivește în cavitatea pe care ai deschis-o cu secțiunea. Butonul de lângă axe alege care parte rămâne și, odată cu ea, încotro este întors planul de lucru. Pui planul de lucru la loc pe placa de bază ca de obicei.
- {{ui:camera.sectionSketch}} pornește o schiță nouă chiar pe tăietură, cu contururile tăieturii deja în ea ca linii: o gaură intră ca un cerc adevărat, un colț rotunjit ca un arc. Modifică-le, șterge ce nu-ți trebuie, desenează mai mult și termină: corpul crește din tăietură spre partea care este tăiată, astfel încât o piesă care trebuie să se potrivească cu alta, cum ar fi un capac, o inserție sau o garnitură, pornește din conturul propriu al acelei piese. Butonul de lângă axe alege acea parte. Pentru SVG, contează doar corpurile vizibile, iar găurile sunt deja scăzute.
- {{ui:camera.sketchFromFace}}, butonul de lângă {{ui:camera.placeWorkplane}}, face același lucru dintr-un singur clic, fără vederea în secțiune: fă clic pe el, apoi fă clic pe o față plană a unei piese. O schiță nouă pornește pe acea față cu conturul ei și cu fiecare gaură din ea, găurile ca cercuri adevărate; contează doar piesa pe care ai făcut clic. Termin-o și corpul crește din față, astfel încât o placă sau un capac care trebuie să se alinieze cu găurile pentru șuruburi ale altei piese pornește chiar din acele găuri. [[Esc]] sau un al doilea clic pe buton anulează. Fața este ceea ce se ține laolaltă peste muchii: ce se mai află în același plan, cum ar fi o a doua față care o atinge doar într-un colț, sau o tăietură pe care planul ar face-o mai adânc în piesă, rămâne în afară.
- {{ui:camera.sketchFromOutline}}, lângă el, ia obiecte întregi în loc de o singură față: selectează unul sau mai multe și fă clic pe el. Conturul lor, privit drept spre planul de lucru, devine o schiță nouă care se află pe planul de lucru, cu găurile care trec de-a dreptul. Cu planul de lucru pe platformă, acesta este conturul văzut de sus; pune mai întâi planul de lucru pe o față laterală pentru vederea din acea parte. Obiectele ascunse rămân în afară, iar o gaură selectată le taie pe celelalte ca la exportare.
- {{ui:camera.sectionMeasure}} măsoară chiar pe tăietură: conturul apare în albastru, iar două clicuri pe el dau distanța, plus părțile ei de-a lungul celor două axe ale planului. Ambele puncte se fixează pe contur, mai întâi pe colțuri. Când al doilea clic cade oriunde pe peretele opus, se fixează perpendicular pe primul punct - așa citești grosimea peretelui, spațiile și jocul fără să țintești exact. Un al treilea clic începe următoarea măsurătoare, [[Esc]] încheie măsurarea. Aceasta șterge și punctele, ca să nu revină data viitoare; butonul cu coșul de gunoi de lângă număr le șterge fără a încheia măsurarea. Mutarea planului șterge măsurătoarea. Pe un contur rotund, cum este tăietura printr-un cilindru sau o gaură, o cruciuliță mică marchează centrul, iar și centrul se fixează. Fă clic pe un punct de pe cerc, apoi apropie-te de punctul opus: al doilea clic cade exact de cealaltă parte a centrului, iar numărul se citește Ø, diametrul. De la centru la un punct de pe cerc obții R, raza. După un prim punct pe un cerc, un inel întrerupt marchează punctul opus și prinde cursorul de la o distanță puțin mai mare.
- {{ui:camera.sectionExportSvg}} salvează contururile de pe planul de tăiere ca SVG la scara 1:1, pentru un laser, un plotter, un șablon sau o garnitură. O tăietură pe X se vede din dreapta, una pe Y din față, una pe Z de sus. Ca la exportare, intră doar corpurile vizibile, găurile sunt deja scăzute, iar corpurile de aceeași culoare sunt unite într-un singur contur. Fiecare culoare rămâne un traseu propriu, fără umplere, astfel încât software-ul pentru laser le păstrează separate ca straturi.

Fereastra instrumentului atârnă de butonul ei. Dacă acoperă ceva, trage-o de bara ei de titlu oriunde pe planul de lucru; data viitoare se deschide tot acolo. Dublu clic pe bara de titlu sau lasă-o pe buton pentru a o pune la loc.

X-ul și [[Esc]] închid fereastra instrumentului; cu o măsurare în curs, [[Esc]] o încheie mai întâi. Tăietura rămâne până o oprești cu {{ui:camera.sectionActive}}, faci clic pe butonul ei din bară cât timp fereastra este deschisă sau te întorci la prezentarea generală a proiectelor. Cât timp este pornită, butonul ei rămâne evidențiat. Orice plasezi pe partea care este tăiată se arată abia după ce oprești tăietura. O tabletă nu are [[Esc]], așa că acolo fereastra instrumentului are încă două butoane: {{ui:camera.sectionBack}} încheie măsurarea dacă una este în curs și altfel închide fereastra instrumentului, iar {{ui:camera.sectionConfirm}} închide fereastra instrumentului dintr-un singur pas. Un calculator nu le afișează.

## Planul de lucru

Formele noi se aliniază cu planul de lucru. Inițial acesta este placa de bază cu grila. Dar îl poți pune pe orice suprafață, pentru a plasa ceva pe o latură sau pe o față înclinată.

1. Apasă [[W]] sau fă clic pe {{ui:camera.placeWorkplane}}.
2. Mută mouse-ul peste o față a unui corp. Aceasta se luminează.
3. Un clic pune planul de lucru acolo. Tot ce adaugi acum stă pe acea față.

![Planul de lucru pe panta unei pene: grila lui urmează înclinarea, iar noul cilindru stă perpendicular pe ea.](shot:workplane-on-slope)

Fă în schimb clic pe platforma goală, iar planul de lucru este din nou cel normal: toată platforma cu grila ei, originea la mijloc. Ține apăsat [[Alt]] când faci clic, iar planul de lucru se așază plat în locul pe care ai făcut clic, pe grila de fixare. Formele noi și o schiță terminată, și una revoluționată, apar atunci acolo, nu la mijlocul platformei. Cât timp planul de lucru stă plat pe platformă în acest fel, platforma își arată doar conturul: două grile în același plan ar face un model care pâlpâie.

Pe o față, originea planului de lucru se fixează altfel pe grilă. Fă clic aproape de un colț al feței și ea se așază exact pe acel colț. Aproape de o muchie, se așază pe muchie, iar grila se aliniază cu ea; așa alegi intenționat unghiul grilei. Fără un colț sau o muchie, grila de pe o față așezată merge paralel cu corpul, deci pe o cutie întoarsă este întoarsă odată cu ea.

În timpul plasării, un clic lângă platformă sau [[Esc]] readuce planul de lucru pe placa de bază. Și mai rapid este {{ui:camera.resetWorkplane}}: butonul cu săgeata în jos se află în bara de vizualizare sub ochi cât timp planul de lucru nu se află la locul lui obișnuit. [[Shift]]+[[W]] îl pune direct pe fața superioară a corpului selectat. [[Alt]]+[[W]] îl pune la loc pe placa de bază oricând, fie că ceva este selectat sau nu. Dacă ții apăsat [[Shift]] în timp ce faci clic, planul arată în sens opus.

Cât timp un plan de lucru stă pe o față, lângă {{ui:camera.placeWorkplane}} apare un ochi. Acesta ascunde planul de lucru fără a-l renunța, pentru o privire limpede asupra proiectului: formele noi aterizează în continuare pe acea față, iar rotirea se face în continuare în jurul ei. Un clic pe ochi îl arată din nou, și la fel face și setarea unui plan de lucru nou. Mânerele de dimensiune ale unei cutii urmează și ele un plan de lucru care stă pe una dintre laturile ei: mânerele de colț și de muchie se află pe acea față, iar fiecare schimbă lățimea, lungimea sau înălțimea proprie a cutiei care merge de-a lungul ei. Mânerul din mijlocul feței schimbă dimensiunea transversală. Mai multe corpuri selectate urmează și ele un plan de lucru pus pe un perete, pe o față inferioară, pe o pantă sau rotit pe o față: cresc de-a lungul axelor lui așa cum tragi de mâner și rămân pe fața pe care stau, inclusiv la dimensiunile tastate.

Pentru a privi drept spre planul de lucru, apasă [[P]] sau fă clic pe {{ui:camera.lookOntoWorkplane}} de lângă {{ui:camera.placeWorkplane}} în bara de vizualizare. Vizualizarea se întoarce până vezi planul de lucru perpendicular, dinspre partea spre care cresc formele noi, cu originea lui la mijloc. Pe placa de bază, aceasta este vederea de sus.

## Platforme de printare

Când un proiect conține mai mult decât poate printa o platformă, de exemplu o cutie cu capacul și inserțiile ei, el poate avea mai multe platforme de printare. Fă clic pe {{ui:editor.tool.buildPlates}} în grupul {{ui:editor.group.arrange}} sau alege {{ui:plates.moveTo}} în meniul unui clic dreapta pe un corp. O bară apare la baza vizualizării, cu câte un buton pentru fiecare platformă; numărul de pe el spune câte corpuri stau pe platformă.

![Două platforme de printare una lângă alta, cu câte un corp pe fiecare.](shot:build-plates)

- Fiecare platformă este la fel de mare ca planul de lucru, iar platformele stau una lângă alta, la dreapta primei, la 20 mm distanță. Un corp aparține platformei pe care stă mijlocul amprentei sale, așa că tragerea lui peste granița dintre platforme îl pune pe cealaltă platformă. Un proiect conține până la 12 platforme.
- Un clic pe o platformă din bară o privește, iar formele noi, fișierele importate și piesele lipite aterizează atunci pe ea. {{ui:plates.showAll}} le privește pe toate. Un dublu clic pe o platformă sau {{ui:plates.rename}} îi dă un nume, cum ar fi „Capac”, care se scrie pe platformă. Un dublu clic pe o altă platformă în vederea 3D sau {{ui:contextMenu.centreView}} o face platforma activă.
- {{ui:plates.selectBodies}}, butonul de după {{ui:plates.remove}}, selectează fiecare corp vizibil de pe platforma activă. Așa ajunge o platformă întreagă într-un alt proiect: selecteaz-o, apasă [[Ctrl]]+[[C]] pentru a o copia sau [[Ctrl]]+[[X]] pentru a o scoate, deschide celălalt proiect, fă clic pe platforma pe care trebuie să ajungă și apasă [[Ctrl]]+[[V]]. Piesele aterizează pe acea platformă așezate cum erau. [[Delete]] golește în schimb platforma.
- O schiță nouă pe platformă pornește tot pe platforma activă: zona schiței arată acea platformă cu corpurile de pe ea, iar corpul terminat stă acolo.
- {{ui:plates.moveLeft}} și {{ui:plates.moveRight}} schimbă ordinea, corpurile mutându-se odată cu platforma lor. {{ui:plates.remove}} scoate platforma activă; corpurile ei trec pe prima platformă în același loc. Devine activă platforma următoare sau, dacă cea scoasă era ultima, cea dinaintea ei, iar vederea se întoarce spre ea.
- {{ui:plates.hide}} ascunde sau arată toate corpurile de pe platforma activă împreună cu suprafața ei când există mai multe platforme, într-un singur pas de anulare ([[Ctrl]]+[[Z]]). [[Shift]] și clic ascunde toate celelalte platforme sau le aduce înapoi; corpurile ascunse nu sunt exportate.
- {{ui:plates.arrange}} așază corpurile selectate, sau pe toate, rând cu rând pe platforme, cel mai mare primul, la 5 mm distanță, și adaugă platforme cât timp este nevoie. Un corp mai mare decât o platformă rămâne unde este.
  O selecție începe pe platforma pe care stă, sau pe platforma activă când se întinde pe mai multe, și continuă pe platformele următoare, niciodată înapoi pe cele anterioare; ce nu găsește loc acolo rămâne unde este.
- {{ui:plates.perRow}}, lista de lângă el, stabilește câte platforme stau într-un rând: opt platforme pot sta ca două rânduri de câte patru. Rândul următor se află în față, iar corpurile se mută odată cu platformele lor; Anularea readuce împreună atât rândurile, cât și corpurile.
- {{ui:plates.export}} scrie platforma activă ca 3MF dintr-un singur clic, sub numele platformei și ce este selectat. [[Shift]] și un clic deschide fereastra de exportare cu acea platformă aleasă, pentru un alt format.
- Cu o imprimantă aleasă, fiecare corp este verificat față de propria platformă, iar înălțimea de construcție se numără de la cel mai de jos corp de pe acea platformă. O platformă cu un corp care nu încape își arată numărul în roșu.
- În proprietăți, X și Y se numără de la mijlocul platformei proprii a corpului.

Fereastra de exportare oferă atunci {{ui:export.plates}}: toate platformele într-un singur fișier, una lângă alta ca în proiect; câte un fișier pe platformă (STL, 3MF și OBJ), descărcate împachetate într-un ZIP, iar cu {{ui:export.saveToShared}} scrise în dosar ca fișiere separate; sau o singură platformă, setată acolo unde se află prima platformă. Un slicer deschide fiecare fișier ca pe o singură platformă, așa că pentru a printa platformele una după alta, ia fișierele pe platformă. În OrcaSlicer, „Arrange” într-un 3MF cu toate platformele pune corpurile care nu încap împreună pe o platformă, câte unul pe platformă. Mutarea corpurilor între platforme, aranjarea lor, ordonarea platformelor și eliminarea unei platforme pot fi anulate; adăugarea unei platforme goale și denumirea unei platforme se păstrează cu proiectul fără un pas de anulare.

## Grila și fixarea

Grila arată dimensiunea platformei. În dreapta jos se află **pasul de fixare**: mutarea și scalarea se fixează în pași de acea mărime, de exemplu 1 mm. Fă-l mai mic pentru lucru fin și mai mare pentru aranjări grosiere. {{ui:editor.tool.snapToGrid}} din panglică mută apoi formele selectate pe cea mai apropiată intersecție a grilei. La mutare, formele se fixează și pe alte forme, vezi [Selectarea și aranjarea](chapter:select-and-arrange). Fără mouse: [[Alt]]+[[1]] până la [[Alt]]+[[0]] aleg acea intrare din meniu ([[Alt]]+[[1]] oprește fixarea), iar [[,]] și [[.]] fac pasul cu o treaptă mai fin sau mai grosier. Funcționează și într-o schiță.
Un clic scurt cu butonul din mijloc al mouse-ului, fără a mișca mouse-ul, deschide meniul pasului de fixare chiar la indicator, și într-o schiță; dacă ții apăsat butonul din mijloc și tragi, vederea se mută în continuare. În editorul 3D, rândul de titlu al meniului are și comutatorul mm / in, așa că poți trece între milimetri și inci fără ca meniul să se închidă.

> **Sfat:** Nu mai roti vederea când potrivești piesele exact. Folosește tastele numerice pentru vederea dreaptă de sus sau din față și apasă [[O]] pentru afișarea plată. Astfel vezi imediat dacă două muchii sunt cu adevărat la același nivel.

### Fereastra de setări

Roata dințată din rândul de titlu ({{ui:editor.workspaceSettings}}) deschide setările. În stânga sunt nouă zone: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} și {{ui:backups.settingsTitle}}. O modificare se aplică imediat. {{ui:workspace.makeDefault}} din partea de jos salvează setările curente ca implicite, astfel încât un proiect nou să pornească cu ele. Un fișier pe care îl deschizi își aduce propriile setări; {{ui:workspace.useMyDefault}} de lângă el aplică pe proiectul deschis culorile, grila, precizia, grila de fixare și restul salvate de tine, păstrând unitățile și scara proiectului (precizia și grila de fixare vin împreună când unitățile coincid). Dacă setările tale implicite au o imprimantă, aceasta vine cu dimensiunea platformei ei; dacă nu, proiectul își păstrează platforma și imprimanta. {{ui:workspace.close}} din dreapta sus închide fereastra. Această parte trece prin setări una câte una. Pe pagina de start, {{ui:dashboard.settings}} de sus deschide aceeași fereastră fără proiect: acolo fiecare schimbare merge direct în setările tale implicite pentru proiectele noi, iar butoanele care mută setările între un proiect și setările implicite lipsesc. Zonele care țin de acest browser, de exemplu {{ui:backups.settingsTitle}}, sunt și ele acolo; lipsește doar ceea ce are nevoie de un proiect deschis: lista versiunilor anterioare, listele cu butoanele panglicii și cu favoritele, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} și înregistrarea mouse-ului 3D.

{{ui:profiles.title}} de deasupra păstrează mai multe seturi de setări, de exemplu câte unul pentru fiecare imprimantă. {{ui:profiles.save}} salvează setările ferestrei sub un nume, până la douăsprezece în acest browser; {{ui:profiles.apply}} le aplică pe proiectul deschis, ca {{ui:workspace.useMyDefault}}, inclusiv imprimanta cu platforma ei și pasul de fixare. Fișierul de setări le conține și pe ele.

{{ui:workspace.exportSettings}} de lângă el salvează setările ferestrei într-un fișier (layerling-settings-<data>.json): culorile, grila, umbrele, camera și valorile implicite ale formelor, împreună cu tema, mărimea barei de instrumente, colțul cubului de vizualizare, culorile formelor și jocul fiecărei imprimante. Pe alt calculator, sau după ce browserul și-a pierdut datele, {{ui:workspace.importSettings}} citește din nou fișierul: acesta devine setarea ta implicită pentru proiectele noi și se aplică pe proiectul deschis ca {{ui:workspace.useMyDefault}}. Se transferă și tastele tale proprii din scurtăturile de tastatură.

{{ui:workspace.search}} de deasupra zonelor găsește o setare fără să știi în ce zonă se află. Scrie **zoom** și setările care au legătură cu el apar în dreapta, din toate zonele una sub alta, și pot fi modificate chiar acolo. Se caută în etichete, indicii și în opțiunile meniurilor, iar și alte cuvinte uzuale găsesc o setare (rotița mouse-ului, mod întunecat). Numărul de lângă o zonă spune câte setări din ea au fost găsite; un clic pe zonă o deschide întreagă, cu acele setări marcate. [[Esc]] sau crucea golește căutarea.

### Aspect: temă și cub de vizualizare

{{ui:workspace.theme}} stabilește schema de culori a întregului program: {{ui:workspace.themeSystem}} urmează calculatorul tău, celelalte sunt {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} și {{ui:workspace.themeGraphite}}. O poți schimba și în dreapta sus în editor.

![Editorul în schema de culori Argintiu: suprafețe gri neutre și o zonă de lucru deschisă.](shot:editor-silver)

{{ui:workspace.shapeColors}} pune culoarea cu care pornește o formă nouă pe imaginile din biblioteca de forme (culoarea tipului ei sau cea salvată cu {{ui:inspector.saveDefaults}}). Oprește-l dacă preferi imagini gri; browserul își amintește alegerea.

{{ui:workspace.viewCubePosition}} pune cubul de vizualizare într-un alt colț al planului de lucru: {{ui:workspace.viewCubePositionTopLeft}} (ca întotdeauna până acum), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} sau {{ui:workspace.viewCubePositionBottomRight}}. În orice colț în afară de stânga sus, bara de vizualizare urcă în locul lăsat liber de cub. În dreapta jos, cubul stă chiar deasupra controlului {{ui:inspector.snapGrid}}. Cât timp proprietățile unei forme sunt deschise în dreapta, un cub din dreapta se mută în stânga lor. Colțul se păstrează în acest browser și este valabil pentru toate proiectele. Pe o fereastră îngustă, de exemplu pe un telefon, setarea este ascunsă, iar cubul rămâne în stânga sus.

{{ui:workspace.viewCentredOnOpenArea}} (pornit de la început) centrează vederea 3D pe partea lăsată liberă de panoul de proprietăți din dreapta. Centrată pe toată lățimea, modelul stă la stânga mijlocului, iar liniile lui fug spre un punct din spatele panoului, așa că orizontul poate părea înclinat deși vederea nu e rotită. Locul panoului rămâne liber și când nu este selectat nimic, așa că vederea nu se mișcă la selectare; alunecă doar când panoul se minimizează, se desprinde sau este andocat la loc. Alegerea se aplică tuturor proiectelor din acest browser.

### Panglică: mărime și butoane

{{ui:workspace.toolbarSize}} face mai mici sau mai mari butoanele panglicii de sus, meniul ei de forme, bara de vizualizare din stânga și panoul de proprietăți din dreapta: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (ca întotdeauna până acum) sau {{ui:workspace.toolbarSizeLarge}}. Mic lasă mai mult loc planului de lucru pe un laptop; mare se nimerește mai ușor pe un ecran mare sau cu degetul. Cu butoane mari, mai multe grupuri ale panglicii se strâng fiecare într-un singur buton când fereastra este prea îngustă pentru ele; trec pe un al doilea rând doar când nici asta nu ajunge sau cu {{ui:editor.ribbonPin}}. Mărimea se află în fila {{ui:workspace.ribbon}} a setărilor, se păstrează în acest browser și este valabilă pentru toate proiectele.

{{ui:workspace.ribbonButtons}} scoate din panglică grupurile și butoanele pe care nu le folosești niciodată. Fă clic pe un grup ca să îi deschizi lista: {{ui:workspace.ribbonGroupShown}} scoate tot grupul, bifa de lângă un buton doar acel buton. {{ui:workspace.ribbonShowAll}} aduce totul înapoi. Un grup fără niciun buton rămas dispare, iar celelalte urcă, așa că încape mai mult din panglică pe un singur rând.

![Pagina Panglică din setările spațiului de lucru, cu lista grupurilor și a butoanelor care pot fi scoase din panglică.](shot:settings-ribbon)

Ce scoți doar iese din panglică: căutarea de comenzi ([[Ctrl]]+[[K]]) tot îl găsește, iar tasta lui tot îl execută. Săgețile de lângă un grup îl mută în sus sau în jos în listă, și deci de-a lungul panglicii; {{ui:workspace.ribbonResetOrder}} readuce ordinea cu care a venit. Săgețile de lângă un buton îl mută la fel în interiorul grupului său. Ajutorul rămâne mereu. Grupul Forme se mută și poate fi scos ca oricare altul; panoul lui se deschide în continuare din căutarea de comenzi. Alegerea se păstrează în acest browser și intră în fișierul din {{ui:workspace.exportSettings}}. Se aplică editorului 3D; schița are o bară proprie. Acolo {{ui:editor.group.clipboard}} și {{ui:editor.group.history}} stau în față, atâta timp cât stau înaintea lui {{ui:editor.group.shapes}} în panglica 3D; mutate după {{ui:editor.group.shapes}}, rămân după {{ui:sketch.group.select}}.

Un grup din care ai scos butoane arată o mică săgeată la marginea de jos. Ține mouse-ul pe ea sau atinge-o, iar acele butoane se deschid dedesubt, gata de folosit. La un grup pliat, săgeata stă la marginea casetei deschise. {{ui:workspace.ribbonMore}}, deasupra listei, oprește săgeata. Un grup scos în întregime nu are săgeată, nici modul simplu.

{{ui:workspace.ribbonFold}}, sub {{ui:workspace.ribbonGroupShown}} în lista unui grup, stabilește ce face grupul când fereastra nu are loc pentru toate. {{ui:workspace.ribbonFoldAuto}} este varianta implicită: grupurile folosite cel mai puțin se strâng primele. {{ui:workspace.ribbonFoldAlways}} ține grupul strâns într-un singur buton chiar și într-o fereastră lată, așa că ocupă puțin loc și rămâne la îndemână. {{ui:workspace.ribbonFoldKeep}} îl lasă să se strângă abia după toate celelalte. {{ui:workspace.ribbonResetOrder}} readuce și această alegere. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} și {{ui:editor.section.surface}} sunt patru grupuri separate: fiecare se mută, se strânge și poate fi scos de sine stătător. {{ui:workspace.ribbonFoldAll}}, sus în listă, pliază toate grupurile deodată, astfel panglica rămâne scurtă și fiecare grup se deschide sub mouse; {{ui:workspace.ribbonUnfoldAll}} anulează asta.

Același lucru se poate face direct în panglică: clic dreapta pe numele unui grup (pe tabletă, ține degetul pe el). Din meniu alegi cum se restrânge grupul, îl muți la stânga sau la dreapta, îl scoți din panglică sau deschizi {{ui:ribbonMenu.settings}} Un grup scos revine din setări. Modul simplu nu are acest meniu.

{{ui:favorites.title}} adună într-un singur loc uneltele pe care le folosești cel mai des, din orice grup. Fă clic dreapta pe un buton al panglicii sau pe o formă din bibliotecă și alege {{ui:favorites.add}}; pe o tabletă, ține-l apăsat un moment. Steaua de lângă un buton din lista de mai sus face același lucru. Favoritele apar ca un grup separat lângă {{ui:editor.group.file}}. Trage numele lui în jos, în vedere, și ele plutesc deasupra vederii ca o bară, asemenea barei de măsurare: primul ei buton o strânge, tragerea de acel buton o mută, iar dacă îl eliberezi deasupra panglicii, se întoarce acolo. Mânerul din colțul ei din dreapta jos stabilește câte butoane stau unul lângă altul, de la o coloană la un rând. Trage un favorit peste altul ca să schimbi ordinea (pe o tabletă, ține-l apăsat un moment, apoi mută-l) sau fă clic dreapta pe el. Un favorit rămâne chiar și când îi scoți butonul din propriul grup. Totul se păstrează în acest browser și intră în fișierul din {{ui:workspace.exportSettings}}. Dacă debifezi {{ui:workspace.ribbonGroupShown}} sub {{ui:favorites.title}} în setări, favoritele dispar din panglică și se ascund și ca bară plutitoare; biblioteca își păstrează favoritele, iar ce ai marcat rămâne în lista din setări.

### Aspect: modul rapid

{{ui:workspace.fastMode}} este pentru calculatoare mai lente. Oprește umbrele, liniile de muchii de pe toate corpurile și inerția camerei și desenează vederea doar la rezoluția ecranului. Setările tale sunt păstrate pentru mai târziu, iar comutatoarele pe care le înlocuiește spun {{ui:workspace.offInFastMode}} cât timp este activ. Mai multe despre ce ajută pe un calculator lent găsești mai jos, la „Când layerling pare lent”.

### Aspect: culorile zonei de lucru și ale schiței

Culorile zonei de lucru se stabilesc sub {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} și {{ui:workspace.surfaceColor}} pentru tema deschisă (temele întunecate le păstrează pe ale lor), alături de culoarea grilei de sub {{ui:workspace.workplane}}. Fiecare culoare este un buton care arată culoarea. Un clic deschide o fereastră mică cu câmpul de culoare, un rând de culori gata făcute, un câmp pentru valoarea hex și o săgeată care readuce culoarea la cea cu care a pornit layerling. [[Enter]] preia o valoare hex tastată, la fel și un clic în afara ferestrei.

Vederea schiței are culorile ei proprii: {{ui:workspace.sketchBackground}} pentru fereastra din jurul foii, {{ui:workspace.sketchPlateColor}} pentru foaia de sub grilă și {{ui:workspace.sketchGridColor}}, toate pentru tema deschisă. {{ui:workspace.sketchGridMajorColor}} dă liniilor mai închise ale grilei schiței o culoare proprie; fără ea, ele se desenează pornind de la culoarea grilei. {{ui:workspace.sketchMatch}} preia dintr-un clic culorile zonei de lucru, inclusiv pe cele ale liniilor mai închise. Fereastra de setări se deschide și în timp ce desenezi o schiță, unde vezi imediat culorile noi.

{{ui:workspace.classicLook}} aranjează zona de lucru așa cum o arată Tinkercad: fundal alb, grilă milimetrică albastru deschis cu o linie mai închisă la fiecare centimetru, linii de muchii negre, lumină de sus cu umbre line. Fiecare valoare poate fi apoi schimbată separat. Toate pornesc așa cum a arătat dintotdeauna layerling, iar ce ți se potrivește depinde de monitorul tău.

![Setările de la Aspect: culorile fundalului și ale planului de lucru pentru tema deschisă și comutatorul pentru liniile de muchii de pe toate corpurile.](shot:settings-appearance)

![Editorul în schema de culori întunecată. Schema de culori o stabilești în dreapta sus: Sistem, Luminos, Argintiu, Întunecat sau Grafit.](shot:editor-dark)

### Aspect: săgețile axelor și liniile de muchii

{{ui:workspace.showAxes}} (activat implicit) desenează trei săgeți în colțul din față stânga al platformei: **X** în roșu spre dreapta, **Y** în verde spre spate și **Z** în albastru în sus, exact cum numără câmpurile de poziție. Aceasta este regula mâinii drepte folosită și de Tinkercad, de programele CAD și de slicere. Cu planul de lucru pe o față, ele îl urmează. Oprește-le aici dacă îți stau în cale. Cât timp săgețile sunt active, crucea centrală a grilei preia și ea culorile lor: linia de-a lungul lui X roșie, cea de-a lungul lui Y verde, astfel încât pe o piesă mică vezi imediat încotro merge fiecare axă. În schiță, cele două linii de zero preiau și ele aceste culori.

{{ui:workspace.edgeLines}} desenează un contur pe fiecare corp, în culoarea din {{ui:workspace.edgeColor}} (inițial negru, ca în Tinkercad): ajută când culorile închise se contopesc. Este oprit implicit, iar plasele importate foarte mari sunt omise.

![Trei corpuri închise cu liniile de muchii activate: conturul le ține separate.](shot:edge-lines)

{{ui:workspace.strongHoles}} desenează găurile într-un gri mai închis, mai puțin transparent și cu o linie închisă în jur. Ajută când o gaură e greu de găsit printre corpuri transparente. Spre deosebire de liniile de muchii, rămâne activ și în modul rapid.

{{ui:workspace.holeOpacity}} de sub el stabilește cât de pline sunt desenate găurile, de la 10 la 90 la sută. Mai jos te lasă să vezi mai bine unde o gaură întâlnește un corp. Inițial este automat: 52 la sută, sau 72 cu {{ui:workspace.strongHoles}}; un dublu clic pe cursor revine la această valoare.

{{ui:workspace.holeColor}} înlocuiește griul găurilor care nu sunt încă grupate. {{ui:workspace.holeColorBody}} desenează fiecare gaură în culoarea pe care o are ca solid, {{ui:workspace.holeColorCustom}} le desenează pe toate în culoarea aleasă la {{ui:workspace.holeColorOwn}}. Găurile colorate au mereu o linie închisă în jur, ca să nu le iei drept corpuri transparente, iar {{ui:workspace.strongHoles}} le face atunci doar mai dense. Se schimbă doar vizualizarea, nu corpurile și nici ce exporți.

{{ui:workspace.surfaceOpacityBelow}} subțiază planul de lucru doar cât îl privești de jos: de la 100 la sută (ca de sus) până la 0 la sută, când rămâne doar grila. Un dublu clic pe cursor revine la 100.

{{ui:workspace.flushFaces}} stabilește cum sunt desenate fețele aflate în același plan. {{ui:workspace.flushFacesHatch}} (implicit) păstrează vederea calmă și marchează prin hașurare diagonală fețele plane suprapuse ale corpurilor selectate față de toate celelalte corpuri vizibile; fețele curbe și plasele foarte fine cu peste 20.000 de triunghiuri sunt omise. {{ui:workspace.flushFacesCalm}} folosește aceleași mici decalaje de adâncime pentru ca fețele la același nivel ale golurilor, corpurilor selectate și neselectate să rămână calme, fără pâlpâire și fără marcaje. {{ui:workspace.flushFacesFlicker}} dezactivează decalajul de adâncime, astfel încât fețele la același nivel pâlpâie (aspectul diferă în funcție de placa video și browser). Se aplică tuturor proiectelor din acest browser. Unde fețele a două corpuri sunt la același nivel, un clic în acel loc selectează corpul mai mic; au prioritate doar o gaură sau, în lipsa ei, corpul deja selectat. Același corp este și cel desenat acolo (cu excepția {{ui:workspace.flushFacesFlicker}}).

### Aspect: lumină și umbre

{{ui:workspace.showShadows}} pornește și oprește umbrele aruncate. Două cursoare stabilesc cum sunt luminate corpurile. {{ui:workspace.shadowStrength}} spune cât de închise sunt umbrele aruncate, iar {{ui:workspace.shadeContrast}} mută lumina de la lumina ambientală uniformă spre lumina principală: spre „punchy” părțile umbrite devin mai întunecate și umbrele se văd mai mult, spre „soft” totul devine mai plat. La capătul de sus contrastul devine foarte puternic, așa că părțile umbrite și umbrele devin cu adevărat întunecate. {{ui:workspace.shadowSoftness}} face marginile umbrelor line în loc de ascuțite. {{ui:workspace.lightAzimuth}} rotește lumina principală în jurul platformei (0° din față, 90° din dreapta), iar {{ui:workspace.lightElevation}} o ridică; la 90° stă chiar deasupra platformei ca în Tinkercad, iar umbrele cad exact sub corpuri. {{ui:workspace.softLighting}} aduce cea mai mare parte a luminii din direcția în care te uiți, rotindu-se odată cu vederea: nicio față nu rămâne întunecată, iar o față de culoare închisă îndreptată în sus nu mai este arsă până la alb. Lumina principală rămâne puțin pentru umbre, iar cursorul de contrast tot funcționează. Dacă o reflexie puternică se vede totuși cu lumina setată jos, ridică {{ui:workspace.lightElevation}} la 90°: arată atunci ca în Tinkercad. {{ui:workspace.lightReset}} readuce totul la loc.

### Aspect: cotele pe planul de lucru

{{ui:workspace.showMoveDimensions}} arată cu cât te muți la tragere sau cu tastele săgeți, {{ui:workspace.showOriginDimensions}} distanțele selecției față de originea platformei, și cu mai multe corpuri selectate. Cu {{ui:workspace.dimensionsAlwaysVisible}}, aceste cote — precum și înălțimea deasupra platformei când un corp nu stă pe ea — rămân vizibile permanent, nu doar în timp ce tragi. Cât timp un corp rotit este selectat, unghiurile lui apar sub el pe planul de lucru; {{ui:workspace.showRotationAngles}} oprește asta. Mai multe în [Măsurare și notițe](chapter:measuring-and-notes).

### Comenzi: selectare și mutare

{{ui:workspace.selectBeforeMoving}}: un corp trebuie atunci selectat mai întâi, iar abia următoarea tragere îl mută. Ajută când copiii sau mâinile grăbite ating corpurile, și pe un ecran tactil.

{{ui:workspace.frameByDirection}}: un cadru tras spre dreapta selectează doar ce se află complet în interiorul lui, unul tras spre stânga tot ce atinge (desenat punctat), ca în SketchUp.

{{ui:workspace.doubleClickOpensSketch}} stabilește dacă un dublu clic pe o schiță extrudată deschide din nou schița, ca în Tinkercad, iar {{ui:workspace.doubleClickOpensGroup}} dacă un dublu clic pe un grup sau pe un pachet îl deschide pentru editare. {{ui:workspace.doubleClickCentersView}} stabilește dacă un dublu clic pe planul de lucru gol mută vederea în acel loc.

{{ui:workspace.objectSnap}} lasă muchiile și centrul unei forme să se fixeze pe alte forme în timp ce o tragi; meniul grilei din dreapta jos are același comutator. {{ui:workspace.cruise}} face ca o formă nouă să atârne de indicatorul mouse-ului și să aterizeze pe fața de sub el, ca Cruise în Tinkercad; oprit, o formă nouă apare în mijlocul platformei. Mai multe în [Selectarea și aranjarea](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (în meniul grilei: {{ui:inspector.snapHighlight}}) ridică, în timp ce tragi sau redimensionezi, un panou subțire și transparent pe fiecare linie de care se prinde o formă, mai puternic unde se aliniază o față întreagă. Este oprit până îl pornești.

{{ui:workspace.pasteCentered}}: O lipire așază piesele în mijlocul planului de lucru și le lasă să cadă pe el, împreună, în loc de locul de unde au venit. Util pentru piese copiate din alte programe, care pot ateriza departe de platformă.

{{ui:workspace.moveAlongShapeAxes}}: Cu o formă rotită sau înclinată selectată, tastele săgeți, tragerea și mânerele roșu, verde și sus/jos o mută de-a lungul axelor ei proprii în loc de grilă, iar ghidajele roz o aliniază cu formele rotite la fel. Ține apăsat [[J]] pentru a muta de-a lungul grilei.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Cât timp o formă rotită sau înclinată se mută de-a lungul axelor ei proprii (cu [[J]] apăsat sau cu {{ui:workspace.moveAlongShapeAxes}} activat), se arată un plan de lucru aliniat cu forma. E doar un ghid: planul de lucru și locul unde apar formele noi rămân neschimbate.

### Comenzi: mouse și cameră

{{ui:workspace.zoomSpeed}} este un cursor de la lent la rapid: cât de repede măresc rotița și trackpadul; butoanele și tastele de zoom își păstrează pașii mici proprii. {{ui:workspace.panSpeed}} este tot un cursor de la lent la rapid: cât de repede urmează vederea mouse-ul când o deplasezi; la mijloc, punctul pe care îl prinzi rămâne sub cursor. {{ui:workspace.cameraInertia}}: după ce eliberezi mouse-ul, vederea se rotește sau se deplasează încă puțin și încetinește lin. Oprită, se oprește imediat, ca în Tinkercad și Fusion 360.

### Salvare și export

{{ui:workspace.stlAsDownload}}: Chrome și Edge scriu de fiecare dată un STL sau 3MF în același fișier. Activează aceasta pentru o descărcare obișnuită: browserul numerotează atunci fișierele, nume (1).stl, nume (2).stl.

{{ui:workspace.lylAsDownload}}: Pe unele PC-uri, dialogul de salvare din Chrome și Edge nu returnează niciun fișier. Activează aceasta pentru a-l sări: Exportă > LYL, [[Ctrl]]+[[S]] și Salvează ca pun apoi mereu proiectul în folderul Descărcări.

{{ui:workspace.confirmTabClose}}: Când un proiect e deschis, închiderea sau reîncărcarea filei afișează întrebarea proprie a browserului „Părăsești site-ul?”. Proiectele tale se salvează după fiecare modificare oricum, deci întrebarea e doar o reamintire. Formularea aparține browserului.

### Aspect: vederea

{{ui:workspace.startInPerspective}}: editorul se deschide atunci în vederea în perspectivă, nu în cea plată.

{{ui:workspace.startWithScrollbars}}: un proiect se deschide atunci cu barele de defilare ale vederii afișate. Se salvează cu proiectul și cu {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: oprit, bara de vizualizare este omisă din editorul 3D; schița își păstrează bara ei. Uneltele de măsurare pleacă odată cu ea, dacă nu este activ {{ui:workspace.measureBar}}: atunci ruleta, echerul, raportorul și vederea în secțiune stau într-o bară proprie, care se mută trăgând de săgeata ei și se strânge făcând clic pe ea. Ambele se păstrează în acest browser, nu în proiect.

{{ui:workspace.viewBarOpensOnHover}}: o bară de vizualizare strânsă se deschide cât timp mouse-ul se află deasupra săgeții ei și se strânge din nou la scurt timp după ce mouse-ul a părăsit-o, dacă nu este în uz una dintre uneltele ei. Un clic pe săgeată cât timp este deschisă astfel o ține deschisă. Funcționează doar cu mouse-ul; pe un ecran tactil, o atingere deschide bara ca înainte.

{{ui:workspace.showStepNotices}}: după un pas precum o reuniune, un mesaj scurt din colțul din stânga sus al vizualizării spune ce s-a făcut și oferă {{ui:shortcuts.undo}}. Oprit, aceste mesaje nu mai apar; mesajele care cer ceva de la tine sau raportează o problemă apar în continuare, iar {{ui:editor.tool.undo}} din panglică tot numește pasul când îl indici.

{{ui:workspace.showHoverHints}}: etichetele mici care apar când mouse-ul se oprește pe un buton, un mâner sau o săgeată. Dezactivate, nu apar nicăieri; semnele de întrebare și căutarea de comenzi ([[Ctrl]]+[[K]]) explică în continuare uneltele. Când sunt oprite, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} de dedesubt păstrează sugestiile în panglică, în bara de vizualizare și în ferestre și le scoate doar deasupra vederii 3D și a schiței.

{{ui:workspace.showToolCards}}: Ține mouse-ul o secundă pe un instrument și un card îți spune ce face, la multe instrumente cu o imagine. Și formele din bibliotecă și multe setări au un card. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) arată același text și aceeași imagine la un clic, și pe tabletă.

{{ui:workspace.viewCubeKeepsTurn}}: un clic pe Sus sau Jos pe cubul de vizualizare, sau tastele 5 și 6, privește drept în jos sau în sus și păstrează vederea rotită așa cum stă, rotunjită la cel mai apropiat sfert de tură. Dacă te uitai la platformă din dreapta, partea dreaptă rămâne jos. Oprit, cum pornește, fața din față este mereu jos.

{{ui:workspace.viewCubeLocksSideView}}: oprit implicit. Când este pornit, un clic pe o față a cubului de vizualizare sau tastele [[1]]–[[6]] mențin vederea plană pe acea latură până o eliberezi cu [[Esc]], lacătul sau aceeași față din nou. Oprit, vederea se întoarce spre acea latură și rămâne liberă imediat. Se aplică tuturor proiectelor din acest browser.

{{ui:workspace.startView}} stabilește unghiul în care se deschide un proiect nou și la care revine {{ui:camera.home}}. Rotește și mărește vederea cum îți place, apoi fă clic pe {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} readuce vederea obișnuită din față-dreapta. Este valabilă pentru toate proiectele din acest browser. Un proiect pe care îl redeschizi se deschide în continuare așa cum l-ai lăsat.

{{ui:workspace.overhangAngle}} este unghiul de la care o față contează ca surplomb când activezi Arată surplombul în meniul de vizibilitate: acele fețe sunt hașurate în roșu și alb. 30° este prudent, 70° se bazează pe o răcire bună a printării; 45° este începutul obișnuit. Cât timp sunt afișate, o linie de sub vedere spune cel mai abrupt surplomb și câți cm² au nevoie de suporturi.

{{ui:workspace.booleanTriangleLimit}} limitează câte triunghiuri poate avea o plasă importată când o decupezi, o reunești sau o intersectezi, pentru că aceasta se calculează în browserul tău. O plasă peste limită nu este procesată; simplific-o mai întâi sau mărește limita dacă o suportă calculatorul tău. O limită mai mare poate bloca editorul câteva secunde.

### Măsurare: unități, scară și pași de fixare

Sub {{ui:workspace.measurement}} stabilești {{ui:workspace.units}}, unitatea în care sunt afișate cotele ({{ui:workspace.scale}}: milimetri, centimetri sau metri în metric, inci sau picioare în imperial), câte zecimale arată un număr ({{ui:workspace.accuracy}}), {{ui:workspace.snapGrid}} la care se fixează mutarea și redimensionarea și pașii tăi de fixare proprii sub {{ui:workspace.customSnapGrids}}.

Sub {{ui:workspace.measurement}} în setări stabilești {{ui:workspace.units}}. Cu {{ui:units.imperial}}, layerling arată fiecare cotă în inci, pe formă, în panoul de proprietăți, pe ruletă și pe riglă. Grila de fixare oferă atunci pași de la 1/64 la 1 inch, iar grila de pe platformă este desenată în inci (de la 1/8 la 1 inch, implicit 1/4 inch) cu o linie mai puternică la fiecare inch întreg (la grila de 1 inch, la fiecare picior). Sub {{ui:workspace.inchFormat}} alegi dacă incii apar ca fracții, ca în Tinkercad (1 5/8, rotunjit la 1/64 inch), sau ca zecimale (1.625) cu atâtea zecimale câte sunt stabilite sub {{ui:workspace.accuracy}}. Poți tasta oricare dintre ele, inclusiv „1 5/8”. O cale rapidă între milimetri și inci este micul comutator **mm | in** (al treilea buton {{icon:BrickUnitIcon}} apare când proiectul conține piese de construcție sau folosește unitatea **stud**) de lângă {{ui:inspector.snapGrid}} din partea de jos a ferestrei de proprietăți: schimbă unitatea, grila platformei și pasul de fixare ca setările, pentru acest proiect.

Sub {{ui:workspace.customSnapGrids}}, în același loc, adaugi pași de fixare proprii: un nume și o mărime în milimetri, de exemplu „Pin pitch 2,54 mm” pentru distanța dintre pini la cipurile DIP, la barele de pini și la găurile plăcilor perforate, sau „MX Key Unit” cu 19,05 mm pentru distanța dintre tastele unei tastaturi. Meniul pasului de fixare oferă apoi acea măsură întreagă, înjumătățită și împărțită în patru (1 ×, ½ × și ¼ ×), astfel încât formele pot fi mutate cu un pas, o jumătate de pas sau un sfert de pas. Dacă vrei doar măsura în sine, debifează {{ui:workspace.customSnapGridParts}} de lângă ea; meniul are atunci doar acel singur pas. Pașii proprii se păstrează cu proiectul și merg împreună cu {{ui:workspace.makeDefault}}. Meniul îi listează după pașii standard, în ordinea listei: trage unul de mânerul din fața lui, mută-l cu săgețile de lângă mâner sau pune-i pe toți de la mic la mare dintr-odată cu {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Înapoi din browser duce din proiect la pagina de start. Dezactivează-l dacă o rotiță care se înclină sau un buton lateral al mouse-ului te scoate din proiect din greșeală; atunci Înapoi lasă proiectul deschis, iar butonul de start îl părăsește în continuare. Cât timp ții apăsat butonul din mijloc pentru a muta vederea, Înapoi este oricum ignorat.

{{ui:workspace.cornerRulerColor}}: brațele, gradațiile și mânerele echerului iau această culoare, în fiecare proiect din acest browser. Fără o culoare aleasă de tine, sunt maro în temele deschise și portocalii în cele închise; săgeata rotundă din câmpul de culoare readuce această stare.

{{ui:workspace.startWithCornerRuler}}: fiecare proiect nou din acest browser pornește atunci cu un echer la origine, vezi [Măsurare și notițe](chapter:measuring-and-notes). Proiectele pe care le ai deja rămân cum sunt, iar un echer pe care îl scoți dintr-un proiect rămâne scos. Sub el, {{ui:workspace.startCornerRulerPlace}} oferă {{ui:workspace.startCornerRulerPlace.origin}} sau {{ui:workspace.startCornerRulerPlace.plateCorner}}: echerul acoperă atunci platforma proiectului, cu colțul în față-stânga.

### Plan de lucru: platformă și imprimantă

{{ui:workspace.printer}} dimensionează planul de lucru după platforma de printare a imprimantei tale și marchează corpurile care ies dincolo de ea, vezi [Printarea](chapter:printing). {{ui:workspace.showPlateLabels}} scrie numele proiectului pe platformă, iar când este aleasă o imprimantă, și numele și volumul de printare ale acesteia.

{{ui:workspace.printerPlay}} este spațiul pe fiecare parte de care are nevoie un știft printat ca să se rotească într-o gaură printată pe imprimanta ta. {{ui:workspace.fitTestMake}} pune pe platformă testul de potrivire care îl măsoară, iar jocul noilor capace, piulițe, găuri filetate și al altor forme care se îmbină, al conectorilor din {{ui:editor.tool.split}} și al verificării jocului pornește apoi de la el, vezi [Printarea](chapter:printing). Se păstrează în acest browser, nu în proiect.

{{ui:workspace.size}} dă platformei o dimensiune proprie, cu {{ui:workspace.width}} și {{ui:workspace.length}} în milimetri sau în unitatea aleasă. Grila trece întotdeauna prin origine, așa că liniile mai puternice se află pe axe oricât ar măsura platforma.

### Plan de lucru: grilă

{{ui:workspace.showGrid}} arată sau ascunde grila de pe platformă. {{ui:workspace.gridBlockSize}} stabilește distanța dintre liniile ei, iar {{ui:workspace.gridMajorEvery}} dacă linia mai închisă apare la fiecare 5 sau la fiecare 10 pași ai grilei; {{ui:workspace.gridMajorColor}} dă acelei linii o culoare proprie, pe care o preia și marginea platformei, iar cât timp {{ui:workspace.showAxes}} sunt oprite, și crucea centrală. {{ui:workspace.gridColor}} este culoarea liniilor obișnuite.

Fiecare linie a grilei se lărgește pe măsură ce mărești, ca în Tinkercad, și rămâne vizibilă când micșorezi. Dacă este prea mult pentru tine, oprește {{ui:workspace.gridLinesGrow}} și liniile rămân late de un pixel la orice zoom, ca în schiță.

Dacă grila a dispărut, de exemplu pentru că o culoare a fost setată la cea a platformei, {{ui:workspace.resetGrid}} de la sfârșitul zonei {{ui:workspace.workplane}} readuce la standard vizibilitatea, culorile, distanța și grosimea liniilor, aici și în setarea implicită salvată cu {{ui:workspace.makeDefault}}.

### Valori implicite ale formelor

Sub {{ui:workspace.shapeDefaults}} alegi o formă cu {{ui:workspace.shape}} și stabilești cum pornește când o adaugi: culoarea, lățimea, lungimea și înălțimea ei. Culoarea este aceeași pe care o păstrează {{ui:inspector.saveDefaults}} din proprietățile formei. {{ui:workspace.useAppDefaults}} readuce forma la ceea ce o pornește aplicația. Formele cu setări proprii le arată sub {{ui:workspace.shapeDetails}}. Valorile se aplică formelor noi, nu celor deja aflate pe platformă. {{ui:workspace.customLimit}} stabilește o limită superioară proprie pentru cât de mare pot face acea formă mânerele și proprietățile; lăsat gol, rămân limitele obișnuite.

### Istoric salvat

Sub {{ui:workspace.history}}, cursorul {{ui:workspace.savedHistory}} stabilește câte acțiuni încheiate rămân disponibile pentru Anulare după ce salvezi sau redeschizi un proiect. Implicit sunt 100 de acțiuni într-un proiect. O limită mai mică elimină definitiv pașii de anulare mai vechi ai proiectului.

## Când layerling pare lent

layerling calculează și desenează totul în browserul tău. Pe un calculator mai vechi, cu o placă video slabă sau pe mai multe ecrane mari, vederea poate deci părea greoaie. Te ajută următoarele:

- **{{ui:workspace.fastMode}}** de sub {{ui:workspace.appearance}} oprește imediat tot ce costă mult vederea: umbrele, liniile de muchii de pe toate corpurile și inerția camerei. Desenează vederea și doar la rezoluția proprie a ecranului, ceea ce pe ecranele de înaltă rezoluție înseamnă până la de patru ori mai puțini pixeli. Setările tale sunt păstrate și se aplică din nou imediat ce îl oprești.
- **Camera continuă să se rotească:** Când eliberezi mouse-ul după rotire, vederea se rotește încă puțin și încetinește lin. Este intenționat, nu o sacadare. Dacă ești obișnuit cu Tinkercad sau Fusion 360, oprește {{ui:workspace.cameraInertia}} sub {{ui:workspace.controls}}, iar vederea se oprește imediat.
- **Comutatoare separate:** Fără modul rapid, poți opri și doar {{ui:workspace.showShadows}} sau {{ui:workspace.edgeLines}}.
- **Folosește placa video:** În Chrome deschide `chrome://gpu` (în Edge `edge://gpu`). Lângă „WebGL” ar trebui să scrie „Hardware accelerated”. Dacă scrie „Software only”, accelerarea hardware este oprită în setările browserului. Pe Windows poți alege și „High performance” pentru browser la Settings → System → Display → Graphics, ca să folosească placa video reală și nu pe cea mai slabă din procesor.
- **Simplifică plasele importate mari:** Un model de multe sute de mii de triunghiuri încetinește orice vedere. Cum îl rărești găsești în capitolul despre fișiere, la „Simplifying an imported mesh”.
- **Închide alte file:** Fiecare filă layerling deschisă și fiecare altă pagină 3D folosesc aceeași placă video.
