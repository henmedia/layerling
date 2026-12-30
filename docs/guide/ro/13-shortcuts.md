---
title: Comenzi rapide de la tastatură
summary: Toate tastele dintr-o privire, preluate direct din program, astfel încât lista este mereu corectă.
---

Comenzile rapide funcționează cât timp planul de lucru are focalizarea. Cât timp scrii într-un câmp, ele nu interferează. Pe Mac, [[Cmd]] se aplică oriunde este menționat aici [[Ctrl]]. Tastele poartă numele de pe tastatura limbii tale. O literă este litera de pe tastatura ta; pe o tastatură cu alt alfabet (chirilic, grecesc, arab, ebraic) contează tasta aflată în locul literei latine.

În editor, {{ui:editor.keyboardShortcuts}} din zona {{ui:editor.group.help}} deschide aceeași listă ca fereastră. Butonul de imprimantă din fereastră ({{ui:shortcuts.print}}) tipărește lista separat, negru pe alb, întreaga listă pe o singură față a unei coli A4 sau Letter, în trei coloane, pentru a o avea la îndemână ca referință rapidă; dialogul de tipărire al browserului oferă și salvarea ei ca PDF.

Caseta din partea de sus a ferestrei caută în listă: păstrează doar comenzile rapide a căror propoziție, grup sau taste conțin toate cuvintele pe care le scrii, astfel că „rotunjire” sau „ctrl+z” lasă doar acele rânduri. Literele mari și diacriticele nu contează, iar o singură literă sau cifră găsește tasta respectivă și cuvintele care încep cu ea. X-ul de la capătul casetei o golește; cu caseta goală, reapare toată lista. Butonul de imprimantă tipărește ce arată fereastra, deci după o căutare tipărește doar comenzile rapide găsite.

![Fereastra cu comenzile rapide de la tastatură din editor.](shot:shortcuts)

## Căutarea de comenzi

Nu găsești o unealtă? Apasă [[Ctrl]]+[[K]] sau fă clic pe lupa din zona {{ui:editor.group.help}}, apoi scrie ce cauți: o unealtă („rotunjire”, „oglindire”), o formă („cilindru”) sau o comandă („export”, „anulare”). Deplasează-te cu tastele săgeți și apasă [[Enter]], sau fă clic pe intrare.

![Căutarea de comenzi, deschisă peste editor.](shot:command-search)

- Căutarea înțelege deopotrivă cuvântul englezesc și pe cel nemțesc și ignoră literele mari și umlauturile: „aushoehlen” găsește {{ui:editor.tool.hollow}}. Căutarea funcționează în orice scriere: un nume este găsit așa cum este afișat în limba interfeței („円柱” în japoneză). Literele cu lățime completă și cele cu lățime pe jumătate, katakana și hiragana, precum și diacriticele se consideră la fel.
- Fiecare intrare arată tastele care fac același lucru și grupul din panglică în care se află, ca să înveți unde este.
- Intrările estompate nu pot rula acum, de obicei pentru că nu este selectat nimic. Rămân în listă, astfel că și așa căutarea îți spune unde se află unealta.
- Numele unei forme adaugă forma respectivă pe planul de lucru, exact ca un clic pe ea în meniul de forme.
- Cu câmpul gol, căutarea listează sus comenzile folosite ultima dată.
- Numele unui corp din proiectul tău găsește corpul respectiv și îl selectează, ceea ce ajută într-un proiect cu multe piese. Corpurile apar doar după ce începi să scrii.
- O formă personalizată pe care ai salvat-o este găsită și ea după nume, odată ce scrii, iar un clic o introduce în proiect ca în panoul de forme.
- Funcționează și în modul schiță, cu uneltele de schiță.

Ghidul pe care îl citești are și el o casetă de căutare, în partea de sus a fiecărei pagini: scrie un cuvânt sau două și îți listează secțiunile care le conțin pe toate, cu cuvintele potrivite marcate. Fă clic pe una, sau apasă [[Enter]] pentru prima, ca să sari direct acolo. Pagina deschisă marchează fiecare loc în care apar cuvintele tale și derulează la primul din acea secțiune; [[Esc]] sau un clic pe un marcaj le elimină. Cuvintele între ghilimele sunt căutate ca expresie exactă: „arc de cerc” listează doar secțiunile în care aceste cuvinte stau unul lângă altul în această ordine, iar un singur cuvânt între ghilimele este găsit doar ca cuvânt întreg, nu ca parte dintr-unul mai lung. Acest ghid este scris în engleza britanică; căutarea acceptă și ortografia americană, astfel că „color” găsește „colour”, iar „center” găsește „centre”.

## Tastele tale

Orice comandă din căutarea de comenzi poate primi o tastă proprie: o unealtă pe care o folosești mereu, o formă, {{ui:editor.tool.centerOnWorkplane}} sau {{ui:palette.openShapes}}.

1. Deschide {{ui:editor.keyboardShortcuts}} și fă clic pe {{ui:customKeys.add}} sub {{ui:customKeys.title}}, în partea de sus a ferestrei.
2. Scrie câteva litere din comandă și fă clic pe ea, sau apasă [[Enter]] pentru prima.
3. Apasă tasta dorită, singură sau cu [[Ctrl]], [[Alt]] sau [[Shift]]. Literele, cifrele și F1 până la F12 pot primi o comandă.

O tastă pe care editorul o folosește deja, una pe care browserul și-o rezervă (precum [[Ctrl]]+[[W]]) sau una dintre tastele tale este refuzată, iar fereastra spune ce face. Fă clic pe o tastă din listă ca să o schimbi, pe X de lângă ea ca să o elimini, sau pe {{ui:customKeys.removeAll}} ca să o iei de la capăt.

- Tasta rulează comanda exact ca căutarea de comenzi. Dacă nu poate rula acum, de obicei pentru că nu este selectat nimic, bara de stare spune acest lucru.
- Pentru un panou de control cu butoane rotative sau pentru taste macro există pași mici sub formă de comenzi: scrie „rotește”, „mută” sau „vederea”. Ele rotesc selecția în jurul axei X, Y sau Z cu 1° sau 45° față de poziția ei actuală, o mută cu un pas de grilă de-a lungul unei axe sau rotesc și deplasează vederea, iar selecția rămâne. O apăsare înseamnă un pas.
- Tastele tale apar lângă comenzile lor în căutarea de comenzi și pe lista tipărită.
- Rămân în acest browser, ca tema. O tastă pentru o unealtă de schiță funcționează în modul schiță, o tastă pentru editorul 3D în afara lui.
- Cât timp scrii într-un câmp, tastele tale nu interferează, ca toate celelalte.

## Ajutorul interactiv

= Fă clic pe orice buton, câmp sau mâner pentru a vedea o scurtă explicație și a deschide secțiunea din ghid ([[Shift]]+[[F1]]).

Nu găsești unde să citești despre un buton sau un câmp? Lasă programul să te ducă acolo. Fă clic pe semnul întrebării din zona {{ui:editor.group.help}} sau apasă [[Shift]]+[[F1]]. Cursorul se transformă într-un semn de întrebare, iar tot ce se află sub el este conturat.

- Fă clic pe un buton, un câmp, un comutator, un mâner, un grup din panglică sau bara de titlu a unei ferestre. Elementul **nu** face ce face în mod obișnuit. În schimb se deschide o fereastră mică, cu numele elementului, un scurt rezumat al părții din acest ghid care îl privește, până la alte două locuri care îl menționează și {{ui:interactiveHelp.open}}.
- Ajutorul privește elementul spre care ai arătat, nu întreaga fereastră din jurul lui. Un element fără nume propriu folosește cel mai apropiat nume din jur; în interiorul unei ferestre revine la semnul de întrebare al ferestrei respective.
- {{ui:interactiveHelp.open}} deschide ghidul la acea secțiune într-o filă nouă. Acolo secțiunea este conturată cu culoare, de la titlu până la sfârșit, astfel încât vezi unde începe și unde se termină.
- Dacă ghidul nu spune nimic despre element, fereastra spune acest lucru și oferă {{ui:interactiveHelp.search}}.
- [[Esc]] sau din nou semnul de întrebare părăsește modul. Pe un ecran tactil nu există survolare: o atingere pe un element deschide fereastra imediat.
- Fereastra {{ui:whatsNew.footerLink}} rămâne utilizabilă ca de obicei cât timp modul este activ: o poți derula, îi poți deschide linkurile și o poți închide. [[Esc]] închide întâi această fereastră și abia apoi părăsește modul.

Fereastra se mută de bara ei de titlu, ca celelalte ferestre. Programul găsește secțiunea după numele elementului - eticheta de pe un buton, numele unui câmp - pentru că acest ghid scrie fiecare buton așa cum se numește în program. O caută în aceeași căutare ca și caseta din partea de sus a fiecărei pagini a ghidului, în limba pe care o folosești, și rulează în întregime în browserul tău.

{{shortcuts}}
