---
title: Tabletă și atingere
summary: Lucrul cu degetele sau cu un stylus: selectarea mai multor corpuri, rotirea și mărirea vederii, meniul apăsării lungi și ce trebuie să știi pe un iPad.
---

## Degete și stylus

layerling rulează în browserul unei tablete și ca aplicație de pe ecranul de pornire. Un deget face ce face butonul stâng al mouse-ului. Trei lucruri pe care o tabletă nu le are, butonul drept al mouse-ului, tasta Shift și rotița, au o variantă proprie:

| Vrei să | Pe o tabletă |
| --- | --- |
| Selectezi un corp | Atinge-l. |
| Selectezi mai multe corpuri | Atinge un corp: în stânga jos apare un buton rotund. Atinge-l, iar fiecare corp pe care îl atingi de acum încolo se adaugă la selecție; o atingere pe un corp selectat îl scoate din nou. O atingere pe spațiul gol nu schimbă nimic; a doua atingere pe buton încheie modul și șterge selecția. Sau ține un deget nemișcat o jumătate de secundă, alege {{ui:contextMenu.selectMultiple}}, apoi atinge un corp după altul. |
| Selectezi toate corpurile | Ține un deget nemișcat pe spațiul gol o jumătate de secundă, alege {{ui:contextMenu.selectAll}}. |
| Deschizi meniul clicului dreapta | Ține un deget nemișcat pe un corp sau pe spațiul gol o jumătate de secundă. |
| Muți un corp | Trage-l. |
| Redimensionezi, rotești sau ridici un corp | Trage de mânerele lui, pătrățelele și săgețile din jurul lui. Un deget le prinde și de puțin mai alături. |
| Rotești vederea | Un deget pe spațiul gol sau trage cubul vederii. |
| Mărești sau micșorezi vederea | Două degete: depărtează-le ca să te apropii, apropie-le ca să te îndepărtezi. |
| Muți vederea | Alunecă cu două degete împreună. |
| Ștergi selecția | Atinge spațiul gol. Nu cât timp {{ui:camera.touchRotate}} este activat, caz în care un deget rotește vederea; iar în {{ui:contextMenu.selectMultiple}} prima atingere pe spațiul gol doar încheie modul și lasă selecția așa cum este, următoarea o șterge. Când proprietățile sunt fixate ({{ui:inspector.keepOpen}}), atingerea spațiului gol păstrează selecția până le desprinzi. |

## Selectarea mai multor corpuri

Fără o tastă Shift, {{ui:contextMenu.selectMultiple}} din meniul apăsării lungi face ce face Shift+clic pe un calculator. Cât timp este activat, un mesaj spune asta, iar fiecare atingere pe un corp îl adaugă la selecție sau îl scoate din nou. O atingere pe spațiul gol, sau [[Esc]] pe o tastatură, îl încheie și lasă selecția așa cum este. Între timp, un deget pe spațiul gol tot rotește vederea. Apoi {{ui:editor.tool.group}}, {{ui:editor.tool.align}} sau o mutare acționează asupra tuturor corpurilor alese de tine.

Același meniu conține {{ui:contextMenu.carry}}, tasta [[C]] pentru un ecran tactil. Selecția urmărește apoi degetul peste fețele altor corpuri; o atingere o așază pe fața pe care o atingi, chiar și pe una înclinată, iar prima atingere este suficientă. Intrarea din meniu se găsește și căutând „așezare” sau „cruise” (căutarea de comenzi, [[Ctrl]]+[[K]] pe o tastatură).

## Rotirea și mărirea vederii

Un deget pe spațiul gol rotește vederea, două degete o măresc și o mută. Un deget care începe pe un corp acționează asupra corpului, nu asupra vederii. Dacă preferi să rotească vederea, activează {{ui:camera.touchRotate}} în bara de vizualizare: un deget rotește atunci vederea în loc să selecteze, oriunde ar începe. Comutatorul apare doar pe un dispozitiv cu ecran tactil.

Cubul vederii din stânga sus rotește vederea când îl tragi, iar o atingere pe una dintre fețele, colțurile sau muchiile lui sare la acea vedere. Vezi [Vedere și plan de lucru](chapter:view-and-workplane).

## Mânere, puncte mici și stylus

Vârful degetului acoperă ceea ce ochește. layerling lasă degetul să ajungă puțin mai departe la mânere, puncte, linii și muchii decât un cursor de mouse, dar un stylus este mai fin. Aceasta este valabil pentru un creion pe care tableta îl recunoaște ca pe un creion, cum ar fi un Apple Pencil sau un S Pen. Un stylus simplu cu vârf de cauciuc contează pentru ecran ca un deget și nu este mai fin decât unul, așa că lucrează cu el ca cu un deget. Un Apple Pencil ținut deasupra ecranului pe un iPad arată, de asemenea, după un moment numele unui control, într-un mic balon, așa cum face cursorul mouse-ului cu o sugestie. Un astfel de creion prinde mânerele de la o selecție doar acolo unde se află ele, ca un mouse, nu de la distanța unui deget. Cu un deget sau cu un creion, un glisor se mișcă doar când îi prinzi butonul și îl tragi lateral: o mișcare care începe în altă parte a barei derulează panoul și lasă valoarea așa cum este.

În jurul unei selecții, mânerele de dimensiune, săgețile de rotire și săgețile care o mută se află aproape unele de altele, așa că un deget îl prinde ușor pe cel greșit. Butonul cu mâna care arată din bara de vizualizare alege ce poate face un deget: {{ui:camera.touchHandles.all}}, {{ui:camera.touchHandles.move}}, {{ui:camera.touchHandles.size}}, {{ui:camera.touchHandles.turn}} sau {{ui:camera.touchHandles.off}}, câte o atingere până la următorul. Celelalte mânere sunt ascunse; când este setat pe dimensiune sau pe rotire, un deget pe corp doar îl selectează și nu îl mai mută. {{ui:camera.touchHandles.off}} le ascunde pe toate, astfel încât niciunul să nu fie prins din greșeală: un deget pe corp tot îl mută, iar dimensiunile lui le scrii în câmpurile din dreapta. Browserul păstrează alegerea. Ca și {{ui:camera.touchRotate}}, butonul apare doar pe un dispozitiv cu ecran tactil.

În modul schiță, {{ui:sketch.freehand}} desenează cu creionul sau cu degetul ca pe hârtie; când îl ridici, linia devine puncte de schiță pe care le poți edita, vezi [Schițe](chapter:sketches).

Dacă corpurile alunecă când le ating copii sau mâini grăbite, activează {{ui:workspace.selectBeforeMoving}} în setări: un corp trebuie atunci selectat mai întâi, și doar următoarea tragere îl mută.

## Pe un iPad sau iPhone

- **Instalează-l ca aplicație.** În Safari, atinge pictograma Partajare și alege „Adaugă pe ecranul de pornire”. Aplicația se deschide într-o fereastră proprie, fără bara de adrese, și funcționează fără conexiune, vezi [Offline și instalare](chapter:offline-and-install).
- **Proiectele tale se află în browser** (dacă nu găzduiești tu însuți layerling și nu configurezi un dosar de server). Nu există cont și nu se încarcă nimic. Safari are o regulă proprie împotriva urmăririi: șterge ceea ce a stocat un site web după șapte zile în care nu l-ai vizitat în Safari. O aplicație web adăugată pe ecranul de pornire este scutită de această regulă, așa cum documentează WebKit. Este un motiv în plus să folosești aplicația de pe ecranul de pornire și să faci copii de rezervă ale lucrărilor importante: {{ui:dashboard.backupAll}} de pe pagina de start împachetează toate proiectele într-un singur fișier.
- **Fișiere.** Safari lasă o pagină să scrie într-un fișier doar printr-o descărcare, așa că {{ui:editor.export}} pune fișierul în Descărcări din aplicația Fișiere, iar [[Ctrl]]+[[S]] pe o tastatură îl descarcă din nou; vezi [Fișiere și salvare](chapter:files-and-saving).
- **Copii de rezervă.** {{ui:dashboard.backupAll}} predă fișierul ZIP meniului de partajare; „Salvează în Fișiere” îl pune într-un dosar la alegerea ta.
- **Nu e nevoie de tastatură.** Fiecare unealtă are un buton în panglică, iar un câmp numeric deschide tastatura de pe ecran. O tastatură pe iPad adaugă [comenzile rapide de la tastatură](chapter:shortcuts). Un câmp de valoare de lângă un corp își deschide câmpul numeric la a doua atingere: prima atingere doar îl marchează, așa că un deget care ajunge pe el din greșeală nu face să apară tastatura.

## Ateliere cu copii

Degetele și stylusurile cu vârf de cauciuc funcționează la fel aici. Două setări fac o clasă mai ușor de condus: {{ui:workspace.selectBeforeMoving}}, ca o atingere să nu mute un corp din greșeală, și {{ui:camera.touchRotate}}, ca un deget să rotească mereu vederea. Butonul cu semnul întrebării din grupul Ajutor din rândul de titlu activează {{ui:interactiveHelp.title}}: o atingere pe orice buton, câmp sau mâner îl explică atunci, iar același buton, sau [[Esc]], îl părăsește.

Pentru o clasă întreagă, activează {{ui:workspace.simpleMode}} în setări. Panglica păstrează atunci doar uneltele pe care le folosește un atelier (copiere, lipire, duplicare, ștergere, anulare, refacere, grupare, degrupare, oglindire, teșitură, rotunjire, scobire, capac, tăietor de biscuiți, articulații flexi, puzzle, aliniere, export, atașamente), biblioteca de forme devine o listă scurtă, butoanele sunt mai mari, iar pagina de start arată proiectele și nimic altceva: fără noutăți, fără text de bun venit, fără butoane de ajutor și fără legături în afara layerling. Activarea este o atingere; dezactivarea este o apăsare ținută două secunde pe butonul care îi ia atunci locul. O legătură care se termină cu `?mode=simple` îl activează pentru dispozitivul care o deschide, iar `?mode=full` îl dezactivează din nou. Cine rulează layerling pe un server poate porni pe toată lumea în el cu `LAYERLING_SIMPLE_MODE=true`, sau îl poate fixa pentru toți cu `always`, astfel încât programul să nu mai aibă niciun comutator pentru a-l părăsi; vezi README. De asemenea, fiecare câmp numeric din proprietăți afișează butoane − și +, astfel încât valorile pot fi ajustate fără a deschide tastatura de pe ecran.
