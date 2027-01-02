---
title: Întrebări frecvente
summary: Răspunsuri scurte la ce se întreabă cel mai des, despre salvare, modele mari, rotunjiri, IA și printare, fiecare cu trimiterea către explicația completă.
contents: questions
---

Fiecare răspuns este scurt și se încheie cu locul din acest ghid unde este explicat pe larg. Caseta de căutare din partea de sus găsește o întrebare după oricare cuvânt din ea.

## Salvare și copii de siguranță

### Unde sunt stocate proiectele mele și există un cloud?

În browser, pe propriul tău calculator. Nu există cont și nici cloud, nu se încarcă nimic, iar fiecare modificare se salvează singură. Cine rulează layerling pe un server propriu poate păstra proiectele și într-un dosar partajat de acolo.

Mai mult: [Unde se află proiectele tale](chapter:files-and-saving#where-your-designs-live)

### Proiectele mele au dispărut. Ce s-a întâmplat?

Proiectele se află într-un singur browser, pe un singur calculator. Ele dispar când datele browserului pentru pagină au fost șterse și nu apar în alt browser sau pe alt calculator. Chrome face asta de fiecare dată când se închid toate ferestrele, inclusiv în aplicația instalată, dacă este setat să șteargă datele site-urilor la închidere; dezactivează asta în `chrome://settings/content/siteData`. Atunci și tema și celelalte setări revin la valorile implicite. Safari pe Mac, iPhone și iPad șterge datele unei pagini după șapte zile fără vreo vizită, dacă layerling nu este instalat ca aplicație. Dacă ai o copie de siguranță, {{ui:dashboard.restoreBackup}} din pagina de start readuce proiectele, cu dosarele și imaginile lor. Dacă fișa unui proiect este încă acolo, dar conținutul a dispărut, layerling nu îl deschide gol, ca să nu se salveze nimic peste el; adu-l înapoi cu {{ui:dashboard.restoreBackup}} sau {{ui:backups.title}}. Dacă unele proiecte și-au pierdut conținutul, {{ui:dashboard.backupAll}} le numește înainte de copiere, iar dosarul de copii rămâne cum este, ca o copie mai veche care încă le conține să nu fie suprascrisă.

Mai mult: [Proiectele tale, copia ta de siguranță](chapter:files-and-saving#your-designs-your-backup)

### Cum fac o copie de siguranță a tuturor proiectelor, inclusiv automat într-un dosar?

{{ui:dashboard.backupAll}} din pagina de start împachetează toate proiectele într-un singur fișier ZIP. În plus, layerling păstrează singur versiunile anterioare ale fiecărui proiect, iar în Chrome și Edge poate scrie fiecare dintre ele într-un dosar ales de tine, ca fișier .lyl. Versiunile păstrate în browser dispar odată cu datele browserului, deci nu înlocuiesc ZIP-ul sau dosarul.

Mai mult: [Versiuni anterioare](chapter:files-and-saving#earlier-versions)

### De ce spune browserul că dosarul meu de backup conține fișiere de sistem?

Mesajul vine de la browser, nu de la layerling, și nu înseamnă că este ceva în neregulă cu fișierele tale. Chrome și Edge nu deschid dosarele Descărcări, Documente și Desktop în sine niciunei pagini web, indiferent ce conțin. Creează un dosar în interior, de exemplu „layerling backups” în Descărcări, și alege-l la {{ui:backups.folder}}. Un dosar de pe alt disc sau sincronizat cu cloudul este și mai sigur, deoarece rezistă și la defectarea discului.

Mai mult: [Versiuni anterioare](chapter:files-and-saving#earlier-versions)

### Cum fac o copie de siguranță într-un dosar pe iPhone sau iPad?

Pe iPhone sau iPad, {{ui:dashboard.backupAll}} trimite fișierul ZIP către meniul de partajare. Alege acolo „Save to Files” și un dosar, de exemplu pe iPad sau în iCloud Drive. Dacă împachetarea durează mai mult, o atingere pe {{ui:status.backupShareNow}} din mesaj deschide meniul, deoarece Safari cere pentru asta o atingere nouă. Dacă închizi meniul fără să salvezi, mesajul oferă {{ui:status.saveAsDownload}}. Ca descărcare, Safari întreabă „Do you want to download … on layerling.com?”; asta înseamnă descărcare de la layerling.com.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Fișierele din Dropbox lipsesc în layerling pe un iPad. Ce fac?

layerling vede doar ce arată aplicația Fișiere, pentru că fereastra de fișiere de pe un iPad este cea a sistemului. Dacă acolo lipsesc foldere sau fișiere, deși aplicația Dropbox le arată, deschide Dropbox pe iPad, mergi la Account → Settings → Files și alege „Convert all to classic integration”. Apoi deschide Fișiere și uită-te din nou la Dropbox.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Ce ZIP-uri de copie de siguranță trebuie să păstrez?

Fiecare ZIP de la {{ui:dashboard.backupAll}} conține toate proiectele acestui browser din momentul respectiv, cu dosarele lor și cu formele tale personalizate, deci cel mai nou ZIP singur readuce totul. ZIP-urile mai vechi sunt necesare doar pentru un proiect șters între timp sau pentru o stare mai veche a unui proiect. Ajung ultimele câteva și unul pe lună.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Cum duc un proiect pe alt calculator sau în alt browser?

Salvează-l ca fișier .lyl din fereastra de export și deschide acel fișier pe celălalt calculator din pagina de start. Pentru toate proiectele odată, folosește {{ui:dashboard.backupAll}} aici și {{ui:dashboard.restoreBackup}} acolo; proiectele care există deja nu sunt adăugate de două ori. Dacă copia de siguranță conține o versiune mai nouă a unui proiect care există deja, ești întrebat: {{ui:backupDiffers.replace}} sau {{ui:backupDiffers.copy}}. Astfel două calculatoare rămân sincronizate: {{ui:dashboard.backupAll}} pe unul, {{ui:dashboard.restoreBackup}} pe celălalt.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Ce se întâmplă când șterg datele browserului?

Proiectele stocate în acel browser sunt șterse, la fel și versiunile anterioare păstrate acolo de layerling. Un ZIP de la {{ui:dashboard.backupAll}}, fișierele tale .lyl și un dosar de copii de siguranță de pe disc nu sunt afectate. Fă mai întâi o copie de siguranță, apoi șterge.

Mai mult: [Proiectele tale, copia ta de siguranță](chapter:files-and-saving#your-designs-your-backup)

### Setările mele nu rămân pentru proiectele noi. Ce fac?

Modificările din fereastra de setări se aplică proiectului deschis. Ca fiecare proiect nou și fiecare fișier STL sau 3MF pe care îl deschizi să înceapă cu ele, apasă {{ui:workspace.makeDefault}} jos în fereastra de setări; butonul arată apoi {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} din proprietățile unei forme păstrează doar mărimea, setările și culoarea acelui tip de formă. Un fișier .lyl își aduce propriile setări; {{ui:workspace.useMyDefault}} îi dă unui astfel de proiect setările tale. Pe layerling.com implicitul stă în stocarea browserului, așa că ștergerea datelor browserului, și la închidere, îl elimină.

Mai mult: [Fereastra de setări](chapter:view-and-workplane#fereastra-de-setari)

### Cum refolosesc piese în alte proiecte?

O piesă pe care o vrei în multe proiecte se păstrează la {{ui:myShapes.title}}: selecteaz-o, deschide biblioteca de forme și apasă {{ui:myShapes.saveSelection}}. Apoi o pui în orice proiect cu un clic sau prin tragere. Dacă piesele selectate trebuie mai degrabă să devină un proiect separat, de la care pornești ceva nou, folosește {{ui:newFromSelection.command}} (sau [[Shift]]/[[Ctrl]]+clic pe butonul plus); poți lăsa proiectul deschis neschimbat, poți elimina piesele copiate din el sau poți deschide imediat proiectul nou.

Mai mult: [Forme proprii](chapter:shapes#forme-proprii), [Proiect nou din selecție](chapter:shapes#proiect-nou-din-selectie)

### Cum mă întorc la o stare anterioară?

Anularea merge înapoi pas cu pas. Vederea istoricului arată fiecare pas cu un cursor, fără să modifice proiectul, și poate crea un proiect nou din oricare dintre ei. Pentru o stare de mai devreme azi sau de săptămâna trecută, lista versiunilor anterioare deschide o versiune veche ca proiect nou și lasă proiectul curent neschimbat.

Mai mult: [Privire înapoi: vederea istoricului](chapter:select-and-arrange#looking-back-the-history-view) și [Versiuni anterioare](chapter:files-and-saving#earlier-versions)

### Pot salva STL și 3MF direct în dosarul proiectului meu? Și cum primesc din nou o descărcare?

În Chrome și Edge, prima exportare a unui proiect întreabă unde să salveze, iar exporturile următoare scriu în același fișier fără să mai întrebe. Proiectul în sine (LYL) funcționează la fel, iar [[Ctrl]]+[[S]] salvează din nou în fișierul lui. Firefox și Safari descarcă întotdeauna; în setările browserului poți însă să îl faci să întrebe unde să salveze fiecare fișier. Dacă vrei o descărcare de fiecare dată, activează în setări {{ui:workspace.stlAsDownload}} pentru STL și 3MF, iar {{ui:workspace.lylAsDownload}} pentru proiect.

Mai mult: [Exportul](chapter:files-and-saving#exporting) și [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Dialogul de salvare s-a închis și nu există niciun fișier. De ce?

Browserul raportează un dialog pe care nu l-a putut folosi la fel ca unul anulat de tine, iar un fișier blocat de un program antivirus nu poate fi scris nici el. Mesajul de sus oferă atunci {{ui:status.saveAsDownload}}, care pune fișierul în descărcările tale. Ca să sari definitiv peste dialog, activează {{ui:workspace.lylAsDownload}} și {{ui:workspace.stlAsDownload}} în setări.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

## Instalare și actualizări

### Există o aplicație de descărcat?

layerling se instalează din browser: apoi are o pictogramă și o fereastră proprie și pornește fără rețea. Nu există niciun program de instalare de descărcat și nici nu va exista unul pentru Windows, macOS, iOS, iPadOS, Linux sau alt sistem: versiunea din browser rulează deja aproape pe orice platformă, pentru fiecare sistem ar trebui construită din nou câte o versiune la fiecare actualizare, asta costă bani, iar aplicațiile pentru dispozitivele Apple se pot construi doar pe echipamente Apple. Asemenea versiuni nu ar aduce niciun avantaj la performanță, la securitate sau în alt fel, mai degrabă contrariul: ar aduce o povară în plus, pentru că fiecare ar trebui să includă propriul server web. Originalul se află doar la layerling.com. **Nu descărca și nu rula un program de instalare „layerling”, pentru niciun sistem, de pe alt site:** nu provine de la layerling și poate conține malware. Ca să fii în siguranță, ia layerling întotdeauna numai de la layerling.com. Pentru a-ți rula propria copie există o pornire rapidă pentru Windows, una pentru Mac și o imagine Docker.

Mai mult: [Instalarea ca aplicație](chapter:offline-and-install#installing-as-an-app) și [Rularea pe cont propriu](chapter:offline-and-install#running-it-yourself)

### Funcționează layerling fără internet?

Da, după prima vizită pornește fără rețea, cel mai bine instalat ca aplicație — odată ce copia offline a fost salvată în fundal, și nucleul CAD rămâne pe computerul tău. Doar seturile de caractere japoneze și chinezești și imaginile ghidului se descarcă la nevoie. Dintre limbile interfeței, copia offline conține engleza și pe cele pe care le folosești aici; alege alta o dată cât timp ești conectat și funcționează și ea offline.

Mai mult: [Instalarea ca aplicație](chapter:offline-and-install#installing-as-an-app)

### Cum primesc o actualizare?

Singură. O pagină deschisă observă o versiune nouă și afișează un card cu noutățile; {{ui:newVersion.reload}} salvează mai întâi proiectul deschis și apoi încarcă versiunea nouă. Și pagina de start arată o versiune mai nouă.

Mai mult: [Actualizări](chapter:offline-and-install#updates)

### Cum rulez layerling pe propriul calculator sau server?

Există o pornire rapidă într-o singură linie pentru Windows și Mac, o imagine Docker gata făcută (`henmedia/layerling` pe Docker Hub și `ghcr.io/henmedia/layerling` pentru amd64 și arm64) și un export static pentru orice server web. Exportul static trebuie servit din rădăcina unei adrese (nu dintr-un subdosar și nu deschis direct de pe disc); cu un dosar `store` cu drept de scriere și PHP oferă și stocare partajată a proiectelor. În Docker sau Node, `LAYERLING_SHARED_PROJECTS_DIR` activează stocarea partajată pe server, iar o copie locală include și puntea MCP pentru instrumente AI.

Mai mult: [Rularea pe cont propriu](chapter:offline-and-install#rularea-pe-cont-propriu)

### Copia mea se oprește cu „JavaScript heap out of memory”. Ce fac acum?

Micul server de pe calculatorul tău a rămas fără memorie în timp ce pregătea layerling. Se întâmpla pe calculatoare cu aproximativ 8 GB de memorie; versiunile mai noi au nevoie de mult mai puțină. Închide fereastra „layerling server” și pornește layerling cu scurtătura „Start layerling”: mai întâi descarcă actualizarea. Dacă ai descărcat layerling ca fișier ZIP, descarcă-l pe cel actual. Până când copia ta merge din nou, poți folosi layerling.com, care nu are nevoie de un server pe calculatorul tău. Proiectele din copia ta nu apar acolo, pentru că browserul le păstrează separat pentru fiecare adresă; nu sunt pierdute.

Mai mult: [Rularea pe cont propriu](chapter:offline-and-install#rularea-pe-cont-propriu)

### Ce browsere și tablete funcționează?

Chrome, Edge, Firefox și Safari, pe calculator, tabletă sau telefon; vederea 3D are nevoie de WebGL. Câteva lucruri le pot face doar Chrome și Edge: scrierea în propriile fișiere și dosare, dosarul de copii de siguranță și deschiderea fișierelor .lyl cu dublu clic. Pe tabletă, degetul face ce face butonul stâng al mouse-ului. Brave poate scrie și el în propriile fișiere și în dosarul de copii de siguranță, după ce deschizi `brave://flags`, setezi **File System Access API** pe Enabled și repornești Brave; acolo este dezactivat de la început. Pe tabletă, o apăsare lungă deschide meniul de clic dreapta cu {{ui:contextMenu.selectMultiple}}, două degete fac zoom și deplasează vederea, iar {{ui:camera.touchRotate}} și butonul de mânere tactile din bara de vizualizare previn mutările accidentale; un Apple Pencil sau S Pen lucrează mai precis decât degetul. Pe iPad sau iPhone, instalează layerling prin Partajare → „Adăugați la ecranul principal” ca regula de șapte zile a Safari să nu îți șteargă proiectele.

Mai mult: [Degete și stylus](chapter:tablet-and-touch#fingers-and-a-stylus)

### De ce bara mea de vizualizare este pe două coloane?

Pentru că vederea 3D nu este destul de înaltă pentru ea pe o singură coloană; pe două, niciunul dintre butoane nu ajunge sub marginea de jos. Comenzile mai mari ({{ui:workspace.toolbarSize}}) cer mai multă înălțime: pe o singură coloană, bara are nevoie de o fereastră de browser înaltă de circa 1030 px cu comenzi medii și de circa 1430 px cu comenzi mari. Cu {{ui:workspace.measureBar}} activat, bara are cu trei butoane mai puțin și rămâne pe o coloană de la circa 920 px cu comenzi medii și de la circa 1270 px cu comenzi mari.

Mai mult: [Bara de vizualizare](chapter:view-and-workplane#the-view-bar)

### Mouse-ul meu 3D nu este recunoscut sau se mișcă în sens greșit. Ce pot face?

În Chrome sau Edge, deschide setările și, la {{ui:workspace.controls}}, fă clic pe {{ui:workspace.spaceMouseConnect}}, apoi alege dispozitivul; asta este necesar o singură dată. Browserul găsește unele mouse-uri 3D și ca dispozitiv de joc: layerling preia atunci un astfel de mouse îndată ce miști capacul, fără acel clic. O direcție care se simte inversată o bifezi sub buton; cele două sensuri își păstrează separat direcțiile bifate. Butoanele suplimentare ale mouse-ului nu sunt folosite. În Firefox și Safari sau cu 3DxWare, driverul 3Dconnexion, bifează în schimb {{ui:workspace.spaceMouse3dx}}: atunci 3DxWare mișcă vederea în orice browser, iar butoanele mouse-ului pot rula comenzi layerling, setate în setările 3DxWare. Vederea rămâne mereu orizontală, așa că înclinarea capacului spre stânga sau dreapta nu o mișcă.

Mai mult: [Deplasarea prin scenă](chapter:view-and-workplane#moving-around)

### Când mut vederea, proiectul se închide și apare pagina de start. De ce?

Un mouse cu rotiță care se înclină poate trimite „Înapoi” browserului când apeși rotița puțin într-o parte. Cât timp ții apăsat butonul din mijloc, layerling ignoră Înapoi. Dacă o înclinare sau un buton lateral te scoate totuși, deschide setările și dezactivează {{ui:workspace.browserBackLeaves}} la {{ui:workspace.controls}}.

Mai mult: [Deplasarea prin scenă](chapter:view-and-workplane#moving-around)

### Un clic pe Sus la cubul de vizualizare rotește tot proiectul meu. De ce?

Sus rotește întotdeauna vederea astfel încât partea din față a platformei să fie jos. Dacă te uitai din spate sau dintr-o parte, proiectul se rotește ca să ajungă acolo. Ca să păstrezi vederea rotită așa cum este, deschide setările și, la {{ui:workspace.appearance}}, activează {{ui:workspace.viewCubeKeepsTurn}}: Sus și Jos, precum și tastele [[5]] și [[6]], privesc atunci drept în jos sau în sus și păstrează rotația, rotunjită la cel mai apropiat sfert de tură.

Mai mult: [Aspect: vederea](chapter:view-and-workplane#appearance-the-view)

### Un clic pe o față a cubului de vizualizare blochează vederea. Cum o rotesc liber?

Cu {{ui:workspace.viewCubeLocksSideView}} pornit (implicit este oprit), un clic pe o față a cubului de vizualizare sau tastele [[1]]–[[6]] mențin vederea plană pe acea latură până o eliberezi cu [[Esc]], lacătul de pe cub sau aceeași față din nou. Dacă preferi să rotești vederea liber imediat, deschide setările și la {{ui:workspace.appearance}} dezactivează {{ui:workspace.viewCubeLocksSideView}}. Se aplică tuturor proiectelor din acest browser.

Mai mult: [Aspect: vederea](chapter:view-and-workplane#appearance-the-view)

### De ce pâlpâie două fețe la același nivel sau cum văd că două fețe sunt la același nivel?

Deschide setările și caută {{ui:workspace.flushFaces}} sub {{ui:workspace.appearance}}. Implicit este setată pe {{ui:workspace.flushFacesHatch}}, ceea ce împiedică pâlpâirea fețelor la același nivel și evidențiază printr-o hașurare diagonală calmă fețele plane suprapuse ale corpurilor selectate față de toate celelalte corpuri vizibile (plasele foarte fine de peste 20.000 de triunghiuri sunt omise). Alege {{ui:workspace.flushFacesCalm}} dacă preferi o vedere calmă fără niciun marcaj, sau {{ui:workspace.flushFacesFlicker}} pentru a readuce pâlpâirea de dinainte (care diferă în funcție de placa video și browser).

Mai mult: [Aspect: săgeți de axe și linii de muchie](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Cotele sau mânerele acoperă piesa mea mică. Cum le ascund?

[[Q]] ascunde dimensiunile, iar [[Shift+Q]] mânerele din jurul selecției; aceeași tastă le aduce înapoi. Săgețile și tragerea funcționează în continuare, iar ținând [[V]] apăsat se vede totul o clipă. Pentru a ascunde mai mult, de exemplu grila sau liniile de ghidare, folosește {{ui:detail.title}} din bara de vizualizare.

Mai mult: [Nivelul de detaliu](chapter:view-and-workplane#nivelul-de-detaliu)

### Cum mut o formă drept în sus sau în jos cu tastele săgeată?

Selectează forma și apasă [[Ctrl]]+[[↑]] sau [[Ctrl]]+[[↓]] ([[Cmd]] pe Mac) ca s-o ridici sau s-o cobori, indiferent de vizualizare. Pe placa de bază se mișcă drept în sus și în jos; pe un plan de lucru pe care l-ai pus, se mișcă perpendicular pe acel plan de lucru. Fără [[Ctrl]], tastele săgeată mută forma pe planul de lucru și urmează vizualizarea: [[↑]] mută mereu în depărtare de tine. Privind de sus (cubul de vizualizare în stânga sus, „Sus”), se potrivesc exact cu direcțiile de pe ecran.

Mai mult: [Mutarea cu tastatura](chapter:shapes#mutarea-cu-tastatura)

### Pot muta panourile de instrumente sau meniurile pe un al doilea monitor?

Nu. Deoarece layerling rulează în browser și nu ca aplicație desktop nativă, browserele nu permit tragerea panourilor în afara ferestrei browserului pe un alt ecran și restricționează ferestrele pop-up și ferestrele separate, deoarece acestea sunt adesea folosite abuziv — iar fiecare browser le gestionează diferit. Mutarea meniurilor interactive în ferestre separate ar bloca și tragerea formelor pe planul de lucru, ar lua focalizarea tastaturii de la scurtături și ar introduce erori specifice fiecărui browser. Pentru două monitoare, folosește {{ui:camera.secondView}} din bara de vizualizare pentru a deschide o a doua vizualizare 3D a proiectului în propria fereastră; în fereastra principală, panourile de instrumente pot fi mutate liber sau restrânse pentru a lăsa loc planului de lucru.

Mai mult: [O a doua vizualizare în propria fereastră](chapter:view-and-workplane#o-a-doua-vizualizare-in-propria-fereastra)

## IA

### Care este cea mai simplă cale de a configura o IA?

Dă unei IA care poate lucra pe calculatorul tău adresa `https://github.com/henmedia/layerling` și cere-i să configureze layerling cu serverul lui MCP pentru tine. Are nevoie de un program precum fila Code din aplicația Claude, Claude Code, Codex, Antigravity sau Grok Build. Pentru Windows și Mac, ghidul are și pașii unul câte unul.

Mai mult: [Pas cu pas pentru începători](chapter:ai-with-mcp#step-by-step-for-beginners)

### De ce nu poate IA să ajungă la layerling.com?

Puntea dintre IA și editor există doar într-o copie de layerling care rulează pe propriul tău calculator. Pe layerling.com este mereu dezactivată, iar un chat din browser nu poate instala nimic. Deci IA are nevoie de layerling pornit local și de un program care vorbește MCP.

Mai mult: [Configurarea](chapter:ai-with-mcp#setting-up)

### Este aplicația instalată o copie locală?

Nu, dacă ai instalat-o de la layerling.com: este în continuare layerling.com, într-o fereastră proprie, chiar dacă pornește și fără internet. O copie locală are un mic server care rulează pe calculatorul tău, iar IA vorbește cu editorul prin el folosind MCP; aplicația web nu are un astfel de server. După pornirea rapidă, propria ta copie rulează la `http://127.0.0.1:3000/`.

Mai mult: [Configurarea](chapter:ai-with-mcp#setting-up)

### Care IA funcționează și cât costă?

Orice program care vorbește MCP; ghidul descrie Claude, Codex, Antigravity și Grok Build. Un chat de pe un site web sau dintr-o aplicație de telefon nu poate ajunge la layerling, fiindcă nu poate porni nimic pe calculatorul tău. layerling în sine nu costă nimic. Cât costă IA depinde de furnizorul ei: fila Code din aplicația Claude, de exemplu, face parte din planurile Claude cu plată.

Mai mult: [Configurarea](chapter:ai-with-mcp#setting-up)

### Gemini CLI nu mai funcționează – ce fac acum?

Din iunie 2026, Google nu mai permite conturilor personale să folosească Gemini CLI. Alege în schimb Google Antigravity, aplicația sau instrumentul ei din linia de comandă `agy`: găsește singur skill-ul layerling în dosarul proiectului, iar serverul MCP se pune în configurația lui globală.

Mai mult: [Antigravity](chapter:ai-with-mcp#antigravity)

### Cum primește propria mea copie actualizări?

Dacă o pornești cu scurtătura „Start layerling”, ea aduce de fiecare dată la pornire versiunea cea mai nouă, inclusiv serverul MCP. Dacă a fost pornită altfel, de exemplu de IA cu `npm run dev`, rămâne așa cum este: de acum înainte pornește-o cu scurtătura sau cere IA să actualizeze layerling (`git pull` și `npm install`) și pornește-o din nou. Repornește apoi clientul IA, ca să vadă instrumentele noi. Cât timp layerling încă rulează, scurtătura doar îl deschide din nou: închide mai întâi fereastra „layerling server”. Fereastra pe care o deschide scurtătura spune dacă s-a actualizat sau de ce a sărit peste actualizare, de exemplu pentru că fișierele din dosar au fost modificate. Ca să păstrezi versiunea așa cum este și să sari peste actualizare, creează un fișier gol numit no-update.txt în dosarul layerling; șterge-l ca să primești din nou actualizări. Nu ai nevoie de fișierul zip din notele de lansare.

Mai mult: [Configurarea](chapter:ai-with-mcp#setting-up)

### Ce date ajung la furnizorul IA?

Ce citește IA: obiectele proiectului deschis și imaginile vederii pe care le face. Acestea ajung la furnizorul programului tău de IA, ca orice altceva scrii acolo. Puntea în sine rulează pe calculatorul tău, iar fără o IA nimic nu pleacă de pe el.

Mai mult: [Ce poate face IA](chapter:ai-with-mcp#what-the-ai-can-do)

## Memorie, viteză și istoric

### De ce devine layerling lent cu STL-ul meu?

Un STL este o plasă (mesh) de triunghiuri, iar una foarte mare încetinește editorul, consumă multă memorie și face salvarea lentă. layerling spune asta după import, de la 400.000 de triunghiuri într-o singură plasă sau un milion în tot proiectul. Simplifică mai întâi plasa, importă doar piesele de care ai nevoie sau construiește piesa din formele proprii ale layerling.

Mai mult: [Plase mari](chapter:files-and-saving#large-meshes)

### De ce durează mult texturile de suprafață sau îmi încetinesc proiectul?

{{ui:inspector.surfaceTexture}} împarte corpul într-o plasă fină de triunghiuri (până la 600.000 de triunghiuri), iar fiecare pas de anulare păstrează o copie a acelei plase în memorie. Aplică textura doar pe fețele vizibile cu {{ui:inspector.surfaceFacesPick}} (celelalte păstrează puține triunghiuri), alege un {{ui:inspector.surfaceSpacing}} mai mare sau un {{ui:inspector.surfaceDetail}} mai mic și aplic-o ultima, după tăieri și rotunjiri. Pentru o vedere 3D fluentă, activează {{ui:workspace.fastMode}} în setări.

Mai mult: [O textură de suprafață](chapter:shapes#o-textura-de-suprafata)

### De ce lipsesc pași din istoricul meu?

Două lucruri îl scurtează. Setarea {{ui:workspace.savedHistory}} păstrează 100 de pași per proiect, dacă nu o schimbi, iar cei mai vechi sunt eliminați. Și când un proiect este prea mare ca să fie salvat cu tot istoricul, layerling îl salvează cu jumătate din pași, apoi din nou cu jumătate, și te anunță. Proiectul în sine este întotdeauna salvat întreg.

Mai mult: [Istoric salvat](chapter:view-and-workplane#saved-history)

### Ce fac când spațiul de stocare al browserului este plin?

Nu închide și nu reîncărca fila: cele mai noi modificări ale tale se află doar acolo. Păstrează mai întâi o copie cu exportul ca .lyl. Mesajul roșu din editor are pentru asta butonul {{ui:notice.designNotSavedSaveCopy}}: descarcă proiectul așa cum este acum, fără istoric, și funcționează chiar și când spațiul de stocare este plin. Apoi fă loc: șterge pași în vederea istoricului, elimină proiectele de care nu mai ai nevoie sau fă-le copii de siguranță și șterge-le.

Mai mult: [Proiectele tale, copia ta de siguranță](chapter:files-and-saving#your-designs-your-backup)

### Proiectul nu se salvează, deși spațiul de stocare este aproape gol. Ce fac?

Adesea browserul este setat să șteargă datele site-urilor la închidere: atunci îi oferă lui layerling.com doar aproximativ 300 MB, deși raportează mult mai mult spațiu liber, refuză să salveze odată ce se umple și poate șterge și proiectele când se închid toate ferestrele. Păstrează mai întâi proiectele: pe acesta cu exportul ca .lyl, pe celelalte cu {{ui:dashboard.backupAll}} din pagina de start. Apoi permite site-urilor să salveze date pe dispozitiv (în Chrome la `chrome://settings/content/siteData`; asta acoperă și aplicația instalată). Doar dacă nu aceasta era cauza, șterge datele site-ului layerling.com din setările browserului (în Chrome la `chrome://settings/content/all`), deschide din nou layerling și readu totul cu {{ui:dashboard.restoreBackup}}. Dacă mesajul revine, verifică cât spațiu liber a rămas pe disc. Mesajul roșu poate fi restrâns într-o bandă mică cu săgeata din dreapta sus și mutat de bara sa de titlu.

Mai mult: [Proiectele tale, copia ta de siguranță](chapter:files-and-saving#your-designs-your-backup)

### Cât de mare poate fi un proiect?

Nu există un singur număr; depinde de locul unde este păstrat proiectul. În browser, limita o stabilește browserul, nu layerling: Chrome și Edge lasă un site să folosească până la 60 % din disc, de obicei mulți gigaocteți pentru toate proiectele tale la un loc. Un proiect, ca .lyl sau salvat dintr-o bucată, poate avea până la 512 MB împachetat și 1 GB despachetat, iar o singură plasă importată până la circa 3,3 milioane de triunghiuri. Cu stocare pe server, pe propriul tău server, 512 MB per proiect. Ceea ce face un proiect mare este mai ales istoricul lui, deoarece fiecare pas își păstrează plasele. Bara mică de jos, din mijlocul ferestrei, arată cât de aproape este proiectul de această limită: se umple de la verde prin galben și portocaliu până la roșu, când arăți spre ea afișează mărimea istoricului și cât de plin este spațiul browserului, iar un clic deschide pașii istoricului cu mărimea lor.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### Proiectul meu este prea mare ca să se salveze. Ce fac?

Istoricul și plasele lui ocupă împreună prea mult loc. Limita este de 64 MB pentru datele proiectului ca text simplu, înainte de a fi împachetate; nu este dimensiunea fișierului de pe disc, care poate avea până la 512 MB împachetat. Textul trebuie citit în fila browserului dintr-o singură bucată și transformat în obiecte, ceea ce ocupă de câteva ori dimensiunea lui în memorie, iar o filă primește doar câțiva GB, indiferent câtă memorie RAM are calculatorul. layerling a încercat deja cu mai puțini pași de istoric înainte să spună asta. Șterge istoricul în vederea istoricului, simplifică cele mai grele plase importate sau salvează un .lyl doar cu starea curentă. Nota roșie despre asta din editor are butonul {{ui:historyView.delete}}, deci nu e nevoie să deschizi vederea istoricului pentru asta. Dacă mesajul spune că un obiect este prea mare, o singură plasă sau un fișier importat depășește ce poate conține un fișier de proiect: atunci istoricul nu este de vină, iar singurul ajutor este simplificarea acelei plase sau scoaterea obiectului.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on) și [Simplificarea unei plase importate](chapter:files-and-saving#simplifying-an-imported-mesh)

### Browserul a rămas fără memorie. Ce ajută?

Se întâmplă cu plase de milioane de triunghiuri, unde un pas are nevoie de mai multă memorie decât primește o filă de browser. Redu triunghiurile plaselor importate cu {{ui:editor.tool.simplify}}, închide alte file și încearcă din nou. Un istoric mai scurt ajută și el, când se întâmplă la salvare. Nota roșie din editor oferă {{ui:historyView.delete}} pentru asta.

Mai mult: [Plase mari](chapter:files-and-saving#large-meshes)

### Un proiect se deschide foarte încet sau deloc. Ce pot face?

De obicei istoricul lui de pași de anulare a crescut foarte mult. {{ui:dashboard.openWithoutHistory}} din meniul proiectului, în pagina de start, citește doar starea curentă; șterge definitiv pașii anteriori, așa că fă mai întâi o copie de siguranță a proiectului, dacă vrei să-i păstrezi. O versiune anterioară din copiile de siguranță se deschide ca proiect nou.

Mai mult: [Copii de siguranță și transmitere](chapter:files-and-saving#backing-up-and-passing-on)

### layerling se sacadează. Ce setări ajută?

{{ui:workspace.fastMode}} din setări dezactivează umbrele, liniile de muchii de pe toate corpurile și inerția camerei și desenează vederea doar la rezoluția ecranului. Verifică dacă browserul folosește placa video: `chrome://gpu` sau `edge://gpu` ar trebui să spună „Hardware accelerated” lângă WebGL. Plasele mari importate sunt cealaltă cauză frecventă.

Mai mult: [Când layerling pare lent](chapter:view-and-workplane#when-layerling-feels-slow)

### Editorul stă pe loc sau calculează mult timp. Aștept sau reîncarc?

Așteaptă mai întâi. Tăierile, grupurile și lucrul cu muchiile se calculează în fundal, iar {{ui:status.computing}} apare cât timp rulează; lucrările lungi, cum ar fi scobirea, se opresc singure cu un mesaj și nu modifică nimic. Dacă nucleul CAD a trebuit repornit, mesajul spune asta și nu este nevoie de reîncărcare. Reîncărcarea este sigură, deoarece fiecare modificare se salvează singură, cu o excepție: cât timp apare notificarea roșie {{ui:notice.designNotSavedTitle}}, exportă mai întâi un .lyl.

Mai mult: [Când layerling pare lent](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling spune că o parte din el nu a putut fi încărcată. Ce fac?

Un fișier al programului nu a ajuns sau copia lui de pe calculatorul tău este deteriorată. Proiectele tale stocate nu sunt afectate. Cu o conexiune la internet, întoarce-te la pagina de start și deschide din nou proiectul: layerling aduce atunci singur fișierul deteriorat de pe server. Dacă mesajul rămâne, închide complet layerling și pornește-l din nou după câteva minute. Nu șterge datele browserului pentru asta: s-ar șterge și proiectele tale.

Mai mult: [Actualizări](chapter:offline-and-install#updates)

### Vederea 3D rămâne goală sau un mesaj spune că nu a putut porni. Ce fac?

Browserul nu a putut porni WebGL, care desenează vederea 3D. Cauza se află în browser sau în driverul plăcii video, nu în proiectul tău, iar proiectele tale stocate nu sunt șterse. Închide alte file cu conținut 3D și repornește browserul, activează accelerarea hardware, permite WebGL dacă o setare de confidențialitate sau o extensie îl blochează și actualizează browserul și driverul plăcii video. Alt browser este un test rapid.

Mai mult: [Când layerling pare lent](chapter:view-and-workplane#when-layerling-feels-slow)

## Modele importate

### Vin dintr-un alt program CAD: ce tipuri de fișiere pot importa și ce se păstrează?

Importă STEP ori de câte ori programul tău CAD îl exportă: STEP aduce geometrie CAD exactă (rotunjirile, teșiturile și fețele curbe funcționează direct), numele pieselor, culorile și ansamblurile ca pachete imbricate. STL, OBJ și 3MF intră ca plase de triunghiuri (3MF și OBJ cu `.mtl` sau ZIP păstrează culorile, iar fețele pictate în slicer rămân pictate); rulează {{ui:editor.tool.makeExact}} pe plase tehnice pentru a reconstrui fețe exacte. Pentru contururi 2D, DXF importă forme închise de 4 mm înălțime cu găuri separate și arce reale, SVG devine un corp de schiță editabil de 4 mm, iar imaginile PNG/JPG sunt trasate în schițe.

Mai mult: [Importul](chapter:files-and-saving#importul)

### „Simplificare plasă” sau „Fă exact”: care dintre ele?

{{ui:editor.tool.simplify}} păstrează o parte din triunghiuri, deci un model greu devine mai ușor; rămâne o plasă. {{ui:editor.tool.makeExact}} reconstruiește un model făcut din plane, cilindri, conuri și sfere ca un corp CAD real, astfel încât rotunjirile și teșiturile urmează muchii curate, iar o exportare STEP conține fețe reale. Acceptă până la 400.000 de triunghiuri; o figurină sau o scanare rămâne plasă. Pentru o piesă tehnică mare: simplifică mai întâi, cu {{ui:simplify.keepEdges}} activat, apoi fă-o exactă.

Mai mult: [Simplificarea unei plase importate](chapter:files-and-saving#simplifying-an-imported-mesh) și [Transformarea unei plase importate în corp exact](chapter:files-and-saving#making-an-imported-mesh-exact)

### Plasa mea are prea multe triunghiuri pentru a fi tăiată. Este o limită fixă?

Nu. Cele 250.000 de triunghiuri sunt doar valoarea implicită pentru tăierea plaselor importate, ca să nu se blocheze calculatoarele mai lente. Salvează proiectul, apoi apasă în mesaj butonul care mărește limita; după o grupare, grupează imediat din nou. Poți seta și singur {{ui:workspace.booleanTriangleLimit}}, în setări, la {{ui:workspace.appearance}}, până la 5 milioane. Pe un calculator rapid, o gaură într-o plasă de 600.000 de triunghiuri durează câteva secunde; la 2 milioane pot fi 20 de secunde sau mai mult și mai mulți GB de memorie. Dacă este prea mult pentru calculatorul tău, redu mai întâi plasa cu {{ui:editor.tool.simplify}}.

De multe ori nu trebuie să grupezi deloc: o gaură lăsată negrupată este scoasă la export din fiecare corp separat. Este mai rapid, iar un model în mai multe culori, cum ar fi o litofanie, își păstrează straturile de culoare, pe care gruparea le-ar uni într-un singur corp. Dacă exportul durează tot mult și corpurile doar se ating, bifează {{ui:export.keepOverlaps}} în fereastra de export.

Mai mult: [Simplificarea unei plase importate](chapter:files-and-saving#simplifying-an-imported-mesh)

### De ce eșuează o tăiere sau de ce plasa mea „nu este etanșă”?

Un corp poate fi tăiat doar dacă suprafața lui este închisă. Dacă o plasă importată are goluri, layerling numește piesa și numărul de muchii deschise și o lasă deoparte. Găurile mici le închide singur; cele mai mari trebuie reparate în programul din care provine modelul sau într-un instrument de reparare a plaselor. Verificarea la printare arată care corp este deschis.

Mai mult: [Verificarea printării](chapter:printing#checking-the-print)

### Cum import corect un SVG?

Un SVG intră ca un corp de schiță, înalt de 4 mm, iar punctele lui pot fi modificate în modul schiță. Scrie lățimea în milimetri în fereastra de import înainte de a importa; fără un număr, își păstrează propria dimensiune. Un contur care se intersectează cu el însuși intră cu un gol acolo unde se acoperă pe sine, ca mijlocul unei stele în cinci colțuri desenate dintr-o singură linie; o formă din care nu se poate construi un corp solid este lăsată deoparte și numărată. Atunci unește piesele și închide contururile în programul de desen, apoi importă din nou. Contururile care nu se construiesc într-un corp exact aduc SVG-ul ca plasă, iar editorul spune asta: o plasă nu are setări de umplere și nici {{ui:nameTag.makeLayers}}. Transformă mai întâi textul în trasee în programul de desen: literele rămase text nu sunt citite.

Mai mult: [Importul](chapter:files-and-saving#importing)

### Cum obțin conturul sau silueta unui SVG în mai multe culori?

Un SVG în mai multe culori intră ca un corp pentru fiecare culoare, deci umplerea lui nu poate fi setată pentru toate odată. Selectează toate piesele lui și fă clic pe {{ui:camera.sketchFromOutline}} în bara de vizualizare: conturul lor unit, văzut de sus, devine o schiță nouă, iar {{ui:sketch.finishSketch}} o face corp. În proprietățile ei, {{ui:prop.sketchSilhouette}} lasă găurile deoparte, iar {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} o transformă într-o linie exterioară. Piesele colorate rămân așa cum sunt.

Mai mult: [Umplere și siluetă](chapter:sketches#fill-and-silhouette)

### Cum fac plin un model importat gol pe dinăuntru?

Un model exportat cu perete și interior gol are două suprafețe: învelișul exterior și cel interior. Ele formează un întreg, așa că {{ui:inspector.separateParts}} nu le desparte. Pune în model o formă simplă, de exemplu o cutie sau o sferă, astfel încât să acopere tot golul din interior fără să iasă din perete, selectează-le pe amândouă și fă clic pe {{ui:editor.tool.group}}: modelul este atunci plin.

Mai mult: [Gruparea](chapter:solids-and-holes#gruparea)

### Pot să netezesc o plasă sau să mut puncte separate?

Nu. layerling este făcut pentru corpuri exacte, așa că nu are un instrument pentru netezirea sau sculptarea unei suprafețe ori pentru tragerea unor puncte separate. Netezește o scanare sau o figurină în MeshLab sau Blender înainte de import. Un loc de pe o piesă se poate totuși repara aici: {{ui:editor.tool.deleteFace}} scoate o umflătură sau o rotunjire de pe un corp cu fețe exacte, {{ui:faceTool.title}} împinge o față plană în afară sau înăuntru, iar {{ui:editor.tool.hull}} peste două cutii mici, câte una de fiecare parte a unei trepte, umple treapta. Ce iese în afară tai cu o formă setată ca {{ui:inspector.hole}}.

Mai mult: [Ștergerea fețelor](chapter:edges-and-hollowing#deleting-faces) și [Împingerea unei fețe în afară sau înăuntru](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Rotunjiri și teșituri

### Cum rotunjesc colțurile unei cutii sau ale unei plăci?

Pentru o piesă nouă, ia {{ui:shape.roundedBox}} din {{ui:library.section.basic}}, sau o {{ui:shape.box}}, care devine una de îndată ce o rotunjești. {{ui:prop.cornerFillet}} din proprietăți, sau punctul de pe model, stabilește raza celor patru colțuri verticale, iar ele rămân rotunde când schimbi dimensiunea. {{ui:prop.topBottomFillet}} rotunjește și muchiile de sus și de jos; las-o pe 0 pentru o placă plată. Pe un corp care există deja, selectează-l, fă clic pe {{ui:editor.tool.fillet}}, apoi pe {{ui:edge.verticalEdges}}, stabilește dimensiunea și fă clic pe {{ui:edge.apply}}.

Mai mult: [Teșirea și rotunjirea muchiilor](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### De ce nu se poate aplica o rotunjire?

De obicei este prea mare pentru acel loc: ar intra în fețele vecine sau muchia se curbează mai strâns decât raza. Un milimetru sau doi mai puțin ajută adesea, iar la unghiuri ascuțite o rotunjire are nevoie de mai mult loc decât sugerează raza ei. Dacă muchiile nu pot fi rotunjite împreună, ia mai puține odată; muchia care încurcă este desenată în roșu. {{ui:edge.findLargest}} caută dimensiunea pentru tine.

Pentru muchiile exterioare există și o cale ocolitoare: construiește o formă simplă cu același contur și aceeași dimensiune, cum ar fi o cutie sau o capsulă, teșește-o sau rotunjește-o, așază-o exact peste piesa ta, selectează-le pe amândouă și fă clic pe {{ui:editor.tool.intersect}}. Rămâne doar ce au ele în comun, deci piesa ta primește aceleași muchii. Aceasta poate doar să scoată material.

Mai mult: [Teșirea și rotunjirea muchiilor](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### De ce au dispărut rotunjirile mele după ce am schimbat schița?

Dacă modifici schița cu {{ui:inspector.editSketch}}, corpul este construit din nou și are muchii noi. layerling pune din nou rotunjirile și teșiturile pe muchiile care se află unde se aflau cele vechi, atâta timp cât corpul are tot atâtea muchii ca înainte. Cu un colț în plus sau în minus, ele sunt lăsate deoparte, iar mesajul spune câte. Anularea aduce totul înapoi.

Mai mult: [Transformarea ei în corp](chapter:sketches#making-a-body-from-it)

### De ce nu pot alege unele muchii ale unui model importat?

STL, OBJ și 3MF aduc doar triunghiuri, iar instrumentele pentru muchii lucrează pe plase de până la 4.000 de triunghiuri. {{ui:editor.tool.makeExact}} transformă o piesă tehnică într-un corp CAD real, la care o alezare are o margine rotundă unică pe care o rotunjire o poate urma. Un fișier STEP aduce geometrie exactă de la început.

Mai mult: [Transformarea unei plase importate în corp exact](chapter:files-and-saving#making-an-imported-mesh-exact)

### Cum teșesc sau rotunjesc deschiderile unui corp cu textură de suprafață sau plasă densă?

{{ui:inspector.surfaceTexture}} transformă forma într-o plasă densă de triunghiuri peste limita de 4.000 de triunghiuri a instrumentelor {{ui:editor.tool.chamfer}} și {{ui:editor.tool.fillet}}, iar reducerea cu {{ui:editor.tool.simplify}} sub 4.000 de triunghiuri ar strica striațiile sau modelele fine. Aplică textura la urmă: degrupează, apasă {{ui:inspector.surfaceRemove}} ([[Alt+X]]) pentru a recupera forma exactă netedă, grupeaz-o cu găurile, aplică {{ui:editor.tool.chamfer}} sau {{ui:editor.tool.fillet}} pe margini și pune {{ui:inspector.surfaceTexture}} înapoi la final (lasă {{ui:inspector.surfaceInside}} oprit sau folosește {{ui:inspector.surfaceFacesPick}} ca modelul să meargă doar pe pereții exteriori). Pe o plasă STL importată, așază un {{ui:shape.cylinder}} ca gaură la nivel cu deschiderea și cu înălțimea teșiturii, activează {{ui:inspector.keepProportions}} sub {{ui:inspector.taper}}, fă {{ui:prop.topWidth}} mai lat decât {{ui:prop.bottomWidth}} cu dublul teșiturii și grupează pentru a tăia o teșitură la 45° direct în plasă.

Mai mult: [O textură de suprafață](chapter:shapes#o-textura-de-suprafata) și [Teșirea și rotunjirea muchiilor](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Grupuri, găuri și dimensiuni

### De ce devin găurile ovale când întind un grup?

Un grup redimensionat întinde tot ce conține, ca și cum ar fi desenat pe cauciuc. Alege {{ui:inspector.groupResizeKeepParts}} la {{ui:inspector.groupResize}} în setările grupului: piesele care străbat grupul se întind, iar găurile și piesele mici își păstrează dimensiunea și distanța față de latura mai apropiată.

Mai mult: [Redimensionarea unui grup: păstrarea găurilor și a pieselor mici](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### De ce se mărește coada de rândunică atunci când o transform în gaură?

Pentru ca cealaltă jumătate să poată aluneca înăuntru: ca gaură, o {{ui:shape.dovetail}} crește pe fiecare latură cu valoarea {{ui:prop.dovetailClearance}}, la început 0,2 mm. Lățimea și lungimea afișate rămân cele ale solidului. La fel se comportă și {{ui:shape.profileBar}}. Dacă vrei doar un trapez, setează {{ui:prop.dovetailClearance}} la 0, iar gaura va fi exact cât solidul. Dacă piesa se află într-un grup, deschide-l cu {{ui:group.edit}} și selectează piesa pentru a o modifica.

Mai mult: [Coadă de rândunică](chapter:threads-and-mechanics#coada-de-randunica)

### Cum rotesc îmbinările coadă de rândunică la divizarea unei piese?

Din setările cozii de rândunică, nu din plan: cu {{ui:split.connectors.dovetail}} ales, dezactivează {{ui:split.dovetailAutoTurn}} și setează {{ui:split.dovetailTurn}}. 0 așază limbile pe lungime, 90 pe lățime, iar un unghi între ele le rotește cu atât. {{ui:split.connectorCount}} stabilește câte limbi stau una lângă alta. Rotirea întregului proiect nu ajută, deoarece direcția automată urmează fața de tăiere.

Mai multe: [Divizare](chapter:solids-and-holes#divizare)

### De ce își păstrează filetul meu aceeași mărime când măresc un grup?

Un filet într-o placă sau fără un perete rotund în jurul lui își păstrează mărimea, ca șurubul să se potrivească în continuare. Un filet aflat pe peretele unui corp rotund, cum ar fi un borcan sau un capac, crește în diametru odată cu el când mărești grupul la fel în ambele direcții transversale pe axă. Pasul rămâne același. Redimensionează ambele jumătăți (borcanul și capacul) la fel, ca să se potrivească în continuare. Dacă vrei să alegi tu diametrul, deschide grupul sau degrupează-l, selectează filetul și scrie diametrul. O gaură filetată tăiată direct într-un inel rotund și subțire, fără alezaj propriu, crește și ea odată cu inelul.

Mai mult: [Redimensionarea unui grup: păstrarea găurilor și a pieselor mici](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### De ce gaura mea filetată este mai mică decât mărimea pe care am scris-o?

Lățimea afișată în vedere la o gaură filetată include teșitura de la gură, care este mai largă decât filetul însuși. Dacă scrii acolo 97,5 mm, un filet cu pasul de 2 mm iese de aproximativ 95,3 mm, iar pasul se schimbă și el puțin. Scrie în schimb mărimea la {{ui:prop.diameter}} în panoul de proprietăți, pentru gaură și pentru șurubul potrivit, și dă-le amândurora aceeași valoare la {{ui:prop.pitch}}. Valoarea {{ui:prop.clearance}} se adaugă apoi la gaură și o face mai largă, niciodată mai îngustă. Măsurată între vârfurile filetului, orice gaură filetată este mai îngustă decât diametrul ei. Dacă gaura este mai îngustă la un capăt decât la celălalt, filetul este conic, adesea rămas de la o mărime de țeavă NPT ale cărei dimensiuni au fost schimbate ulterior. Apasă {{ui:inspector.threadMakeStraight}} în proprietăți, atât la gaură, cât și la șurub. {{ui:prop.clearance}} contează doar pentru {{ui:thread.bore}}: o {{ui:thread.rod}} folosită ca gaură nu are joc. Rândul de sub {{ui:prop.diameter}} arată ambele lățimi, iar {{ui:thread.counterpart}} adaugă o piesă potrivită, cu jocul inclus.

Mai mult: [Filete pentru printare 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### De ce cilindrul meu rămâne rotund când trag de o latură?

Un cilindru are un singur diametru, deci orice mâner schimbă ambele laturi odată, indiferent dacă {{ui:inspector.keepProportions}} este activat sau nu. Pentru un oval, selectează cilindrul și fă clic pe {{ui:inspector.makeEllipse}} în proprietățile lui: devine o {{ui:shape.ellipse}}, același corp, a cărui lungime și lățime le stabilești apoi separat. Un cilindru cu teșitură, rotunjire sau perete, unul înfășurat, tăiat în felie sau grupat, ori unul transformat deja într-o plasă, nu poate fi schimbat astfel; pentru acestea ia {{ui:shape.ellipse}} de la început.

Mai mult: [Setările formei](chapter:shapes#the-shape-s-settings)

### Dimensiunea piesei se schimbă când rotesc rotița mouse-ului. Cum împiedic asta?

După ce ai făcut clic într-un câmp numeric, rotița mouse-ului îi schimbă valoarea cât timp cursorul este deasupra câmpului, cu [[Ctrl]] în pași mici. Fă clic pe un spațiu gol după ce ai tastat, iar câmpul nu mai reacționează. Pentru a proteja permanent dimensiunea, selectează piesa și fă clic pe scutul din partea de sus a setărilor ({{ui:contextMenu.lockShape}}) sau apasă [[Ctrl]]+[[Shift]]+[[L]]: piesa poate fi în continuare mutată, rotită și grupată, dar își păstrează dimensiunea. Același clic sau aceeași comandă rapidă o deblochează. Menținerea tastei [[Ctrl]] (sau [[Cmd]] pe Mac) la rotirea rotiței mouse-ului nu mărește pagina browserului nicăieri în editor; folosește [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] și [[Ctrl]]+[[0]] dacă vrei să modifici zoomul paginii.

Mai mult: [Selectarea](chapter:select-and-arrange#selecting)

### De ce eșuează gruparea sau de ce rezultatul are goluri?

Fie o piesă nu este închisă, lucru pe care mesajul îl numește, fie două piese aproape se ating fără să se atingă cu adevărat. Desparte grupul, aliniază exact piesele sau schimbă puțin o dimensiune ori o poziție și grupează din nou. Plasele foarte dense, peste limita pentru tăierea plaselor importate, nu sunt unite deloc.

Mai mult: [Gruparea](chapter:solids-and-holes#grouping)

### De ce a dispărut o piesă când am grupat-o?

Într-un grup, găurile taie fiecare corp solid din el pe care îl ating. O piesă care aparține în interiorul unei găuri, de exemplu o bucșă într-o alezare, este tăiată și ea dacă grupezi totul într-un singur pas. Desfă din nou grupul cu [[Ctrl]]+[[Shift]]+[[G]], grupează mai întâi corpul cu găurile lui, apoi selectează acel grup împreună cu piesa și grupează din nou. Găurile primului grup taie atunci doar ce se află în el.

Mai mult: [Gruparea](chapter:solids-and-holes#grouping)

### De ce nu pot degrupa un grup?

Grupul sau pachetul este blocat, ori forma sa este blocată (lacătul sau scutul din partea de sus a setărilor este aprins, iar lângă mânere apare un lacăt). Deblochează-l cu [[Ctrl]]+[[L]] (sau [[Ctrl]]+[[Shift]]+[[L]] pentru blocarea formei), ori fă clic pe lacăt sau scut în setări sau în lista de obiecte; apoi {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) și {{ui:inspector.separateParts}} funcționează din nou.

Dacă împărțirea, scalarea sau editarea unui grup este refuzată cu un mesaj care indică numele unei piese din interior, acea piesă are forma blocată (scutul ei apare când extinzi grupul în lista de obiecte). Selectează grupul și apasă [[Ctrl]]+[[Shift]]+[[L]] ori fă clic pe scutul său pentru a debloca dintr-odată grupul și toate piesele cu forma blocată din interior.

Mai mult: [Gruparea](chapter:solids-and-holes#grouping)

### Cum schimb o piesă din interiorul unui grup?

Selectează grupul și apasă [[E]] sau fă dublu clic pe el. Piesele stau atunci separat și pot fi modificate; la terminare, grupul este construit din nou. Rotunjirile și teșiturile aplicate întregului grup se pierd când acesta este reconstruit.

Mai mult: [Editarea unui grup](chapter:solids-and-holes#editing-a-group)

### Pot lega copiile astfel încât schimbarea uneia să le schimbe pe toate?

Nu, și e intenționat. În layerling lucrezi direct cu corpurile: ce vezi e ce ai, iar schimbarea unei piese nu schimbă niciodată pe ascuns alta. layerling nu este un program CAD parametric și nu vrea să devină unul. Legăturile dintre piese ar ridica întrebări în aproape fiecare unealtă (găuri în grupuri, oglindire, rotunjirea unei singure copii, export), ar face layerling mai greu de folosit, mai ales pentru începători, și ar cere foarte multă muncă pentru a fi construite și întreținute. Ca să schimbi multe copii deodată, selectează-le pe toate: o dimensiune scrisă în setările lor se aplică fiecăreia, iar fiecare rămâne unde este.

Mai mult: [Modificarea mai multor piese deodată](chapter:select-and-arrange#modificarea-mai-multor-piese-deodata)

### De ce nu funcționează o zonă protejată când redimensionez o piesă cu mânerele?

O zonă protejată funcționează doar cu comenzile care scalează sau deformează o piesă în jurul ei: {{ui:scalePercent.title}} (clic dreapta pe piesă), întinderea și {{ui:inspector.deformKeepingZones}} pentru o îngustare, o răsucire sau o înclinare. Dacă tragi de un mâner sau tastezi o dimensiune, layerling scalează toată piesa ca de obicei, iar zona nu are niciun efect. Verifică și dacă zona se suprapune cu piesa și dacă {{ui:inspector.keepShapeZone}} este bifat în proprietățile zonei.

Mai mult: [Scalare în procente](chapter:select-and-arrange#scalare-in-procente)

### Cum readuc o piesă dintr-o stare anterioară?

Deschide vederea istoricului, mută cursorul la starea în care piesa mai exista, fă clic pe piesă și alege {{ui:historyView.bringBack}}. O copie ajunge în proiectul curent așa cum era și unde era, cu ora în nume.

Mai mult: [Privire înapoi: vederea istoricului](chapter:select-and-arrange#looking-back-the-history-view)

### Cum umplu o gaură de care nu mai am nevoie?

Dacă gaura face încă parte dintr-un grup, desparte grupul cu {{ui:editor.tool.ungroup}}, șterge corpul care face gaura și grupează din nou restul. Dacă aparține corpului însuși, selectează corpul, fă clic pe {{ui:editor.tool.deleteFace}}, ține apăsat [[Shift]] și fă clic în interiorul găurii ca să fie ales întregul ei perete, apoi apasă [[Delete]]: fețele din jur închid golul. La o gaură cu colțuri, fă clic pe fiecare perete, iar la o gaură cu fund, și pe fund. Un fișier STL, OBJ sau 3MF importat are nevoie mai întâi de {{ui:editor.tool.makeExact}}. Dacă layerling spune că golul nu se închide, pune un corp al tău în gaură și grupează cele două.

Mai mult: [Ștergerea fețelor](chapter:edges-and-hollowing#stergerea-fetelor)

### Cum fac o gaură exact în mijlocul unui triunghi?

{{ui:editor.tool.align}} centrează deja un {{ui:shape.polygon}} cu trei laturi pe centrul său geometric natural — punctul aflat la aceeași distanță de toate trei colțurile, unde îi este locul unui ax sau unui șurub. Centrează gaura cu {{ui:editor.tool.align}} de la stânga la dreapta și din față în spate și va sta exact în mijloc, fără nicio mutare suplimentară. Toate cele trei laturi ale unui {{ui:shape.polygon}} sunt egale când {{ui:prop.length}} este {{ui:prop.width}} înmulțit cu 0,866: la o lățime de 30 mm, lungimea este de 25,98 mm.

Mai mult: [Plasarea și ajustarea formelor](chapter:shapes#adding-a-shape)

### De ce liniile schiței mele sunt subțiri și întrerupte și de ce nu rezultă din ele niciun corp?

{{ui:sketch.construction}} este activat în grupul {{ui:sketch.group.draw}}: liniile noi sunt atunci linii de construcție, desenate subțiri și întrerupte, și nu fac niciodată parte din corp. Dezactivați-l din butonul său sau cu [[6]] (cât timp nu desenați o linie). O linie deja desenată redevine normală dacă faceți clic pe ea și alegeți {{ui:sketch.makeSolid}}; pentru mai multe linii, trageți mai întâi un cadru în jurul lor cu {{ui:sketch.select}}. Apoi închideți conturul și faceți clic pe {{ui:sketch.finishSketch}}.

Mai mult: [Linii de construcție](chapter:sketches#construction-lines)

### Cât de înalt este un corp dintr-o schiță și cum schimb asta?

Setează {{ui:sketch.extrudeHeight}} direct în bara din partea de sus a schiței (implicit 10 mm) înainte să faci clic pe {{ui:sketch.finishSketch}}. După aceea poți selecta oricând corpul și să modifici {{ui:prop.height}} în proprietățile lui, ca la orice altă formă.

Mai mult: [Transformarea ei în corp](chapter:sketches#making-a-body-from-it)

### Cum obțin un chenar în jurul unui nume, ca o decalare în LightBurn?

Selectează textul și fă clic pe {{ui:nameTag.makeLayers}} în partea de sus a setărilor lui: literele rămân deasupra, iar sub ele se află straturi mai late, în culori proprii. Stabilește cât depășește fiecare strat literele, scoate straturi cu **–**, bifează {{ui:nameTag.noHoles}} pentru un suport fără deschideri și adaugă un {{ui:nameTag.keyring}} dacă ai nevoie de unul. Pentru alte corpuri, {{ui:editor.tool.offset}} cu {{ui:offset.sideways}} bifat mărește doar conturul și păstrează înălțimea.

Mai mult: [Straturi și etichete cu nume](chapter:text#layers-and-name-tags)

### Cum obțin același spațiu între piesele mele?

Selectează trei sau mai multe piese, apasă [[L]] ({{ui:editor.tool.align}}) și fă clic pe punctul mai lat cu o bară pe fiecare parte, lângă punctul din mijloc al unei linii. Spațiul dintre muchiile vecine este atunci același peste tot, chiar dacă piesele diferă ca dimensiune; prima și ultima rămân unde sunt. Dacă este selectată și caseta plată pe care stau și ea este mai lungă în acea direcție decât toate, și distanța până la marginile ei este aceeași. Pentru a repeta o piesă la o distanță pe care o scrii tu, folosește {{ui:editor.tool.array}}.

Mai mult: [Goluri egale](chapter:select-and-arrange#equal-gaps)

### Cum fac fundul unui corp scobit mai gros decât pereții lui?

În fereastra {{ui:editor.tool.hollow}} activează {{ui:shell.floorOwn}} și stabilește {{ui:shell.floorThickness}}, de exemplu 4 mm sub pereți de 2 mm. Când corpul este deja gol în interior, selectează-l și deschide {{ui:faceTool.title}} din grupul {{ui:editor.section.mirrorPattern}}, fă clic pe interiorul fundului, alege {{ui:faceTool.direction.out}}, lasă {{ui:faceTool.inset}} la 0 și stabilește {{ui:faceTool.depth}} la grosimea suplimentară, de exemplu 2 mm pentru un fund de 4 mm sub pereți de 2 mm. Apoi fă clic pe {{ui:faceTool.apply}}. Dimensiunea exterioară rămâne neschimbată.

Mai mult: [Împingerea unei fețe în afară sau înăuntru](chapter:select-and-arrange#pushing-a-face-out-or-in)

### Cum fac un organizator cu compartimente pentru un sertar?

Adaugă o cutie puțin mai mică decât interiorul sertarului, dă clic pe {{ui:editor.tool.hollow}} și lasă deschisă doar fața {{ui:shell.side.top}}. Desfă {{ui:shell.extras}} și activează {{ui:shell.dividers}}: cu {{ui:shell.dividersGrid}} stabilești câte merg în lățime și în lungime, cu {{ui:shell.dividersManual}} pui tu fiecare perete, astfel compartimentele pot avea mărimi diferite. Apoi dă clic pe {{ui:shell.apply}}. Pentru a schimba separatoarele mai târziu, deschide din nou {{ui:editor.tool.hollow}} pe acea cutie.

Dacă pornești de la cutia exterioară, bifează {{ui:shell.insert}}: separatoarele devin o tavă separată care intră în interior. Un sertar cu o latură deschisă primește doar o tavă liberă fără separatoare, așa că pentru un sertar compartimentat tipărește inserția ca piesă separată și pune-o înăuntru.

Mai mult: [Scobirea corpurilor](chapter:edges-and-hollowing#scobirea-corpurilor)

### De ce sunt copiile unui model circular atât de departe una de alta?

Un model circular rotește copiile în jurul unui centru, iar distanța piesei față de acest centru este raza. Dacă nu setezi un pivot de rotire, centrul este mijlocul platformei. O piesă aflată departe de mijloc primește de aceea un cerc mare. Pentru un inel strâns setează {{ui:array.centerX}} și {{ui:array.centerY}} ale modelului la un punct de lângă piesă, la o distanță de ea egală cu raza dorită a inelului, sau fă clic pe o față din apropierea acelui punct cu {{ui:editor.tool.rotationPivot}} înainte de a deschide modelul.

Mai mult: [Modele repetate: rând și cerc](chapter:select-and-arrange#modele-repetate-rand-si-cerc)

### Cum împart o piesă în mai mult de două bucăți?

Selectează piesa, deschide {{ui:split.title}}, rămâi pe {{ui:split.modeSplit}} și setează {{ui:split.pieces}} la un număr de la 2 la 10. Toate tăieturile se fac deodată, la distanțe egale, și fiecare primește conectorii pe care i-ai ales. Dacă piesa este prea mare pentru imprimanta ta, alege în schimb {{ui:split.modeFit}}: taie în X, Y și Z deodată, în cât mai puține bucăți care încap pe platformă.

Cu mai mult de două bucăți nu poți așeza fiecare tăietură manual. Pentru tăieturi în locurile dorite de tine, lasă {{ui:split.pieces}} la 2 și împarte, apoi selectează bucata pe care vrei s-o tai din nou și împarte-o în locul următor.

Mai mult: [Divizare](chapter:solids-and-holes#divizare)

### Cum împart doar o parte dintr-un model, de exemplu pereții unei case fără acoperiș?

{{ui:split.title}} taie doar ce este selectat, iar planul trece întotdeauna complet prin selecție. Dacă acoperișul este un obiect separat, selectează doar pereții și împarte-i; acoperișul rămâne întreg. Dacă ambele sunt într-un grup, fă clic mai întâi pe {{ui:editor.tool.ungroup}}.

Dacă toată casa este un singur corp, desprinde mai întâi acoperișul: setează {{ui:split.orientation}} la **Z**, mută planul chiar sub acoperiș și împarte. Apoi selectează doar partea de jos și împarte-o unde vrei. Pentru o a doua tăietură care o intersectează pe prima, selectează ambele jumătăți.

Pentru a tăia într-un singur loc, de exemplu un deget de la o figurină, folosește forma {{ui:shape.box}} ca unealtă de tăiere. Adaug-o, seteaz-o pe {{ui:inspector.hole}}, apoi așaz-o și rotește-o astfel încât să acopere tot ce este dincolo de tăietură și nimic altceva: fața ei este planul de tăiere. Selectează modelul și forma {{ui:shape.box}} și fă clic pe {{ui:editor.tool.group}}. Pentru a păstra bucata tăiată ca piesă separată, lasă forma {{ui:shape.box}} pe {{ui:inspector.solid}}, selectează-le pe amândouă, fă clic pe {{ui:editor.tool.cutOut}} cu modelul ca {{ui:cutOut.host}}, activează {{ui:cutOut.keepBoth}} și setează {{ui:cutOut.clearance}} la 0.

Mai mult: [Divizare](chapter:solids-and-holes#divizare)

### Cum aleg ce jumătate a unei divizări primește știfturile?

La {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} și {{ui:split.connectors.snaps}}, cepurile, buza, pana sau lamelele stau întotdeauna pe jumătatea din spatele săgeții planului de tăiere (jumătatea minus), iar găurile, locașul, canalul sau fanta intră în jumătatea spre care arată săgeata (jumătatea plus). Apasă {{ui:split.swapSides}} în fereastra {{ui:split.title}} pentru a întoarce planul cu 180° pe loc — cele două jumătăți își schimbă rolurile fără a muta tăietura. O coadă de rândunică le schimbă singură la o tăietură în care jumătatea cu minus are loc pentru mai multe șanțuri decât jumătatea cu plus, ca la o piesă îngroșată doar pe o parte a tăieturii; așa fiecare tăietură își păstrează limbile.

Mai mult: [Divizare](chapter:solids-and-holes#divizare)

### Cum fac o pâlnie sau un con gol pe dinăuntru?

Alege {{ui:shape.loft}} din biblioteca de forme (în {{ui:library.section.vessels}}). Setează ambele contururi pe {{ui:loft.round}}, dă bazei și părții de sus câte o lățime și o lungime proprii (cele două diametre ale tale), setează înălțimea și o {{ui:prop.loftWall}}, de exemplu 3 mm: corpul devine un tub deschis la ambele capete. {{ui:prop.loftTopWall}} dă părții de sus un perete propriu, decalajul și înclinarea părții de sus o înclină într-o parte, ca la un cioc de turnare, iar {{ui:prop.loftSegments}} stabilește cât de rotundă este.

Mai mult: [Loft](chapter:threads-and-mechanics#loft)

### Cum pun un model Voronoi pe orice corp?

Selectează corpul, apasă pe {{ui:editor.tool.hollow}}, lasă direcția pe {{ui:shell.direction.inward}} și activează {{ui:shell.openWall}}: celulele Voronoi sunt tăiate prin tot peretele. {{ui:shell.openWallCell}} și {{ui:shell.openWallWeb}} stabilesc cât de fin este modelul. Dacă celulele nu pot fi tăiate, de exemplu la un corp mic sau plat, micșorează-le. {{ui:shape.vase}} și un {{ui:shape.egg}} care se deschide au același comutator în propriile setări.

Dacă modelul trebuie să stea doar pe suprafață, folosește {{ui:inspector.surfaceTexture}} cu modelul {{ui:surfaceTexture.cells}}. Pentru o placă plată cu celule, folosește {{ui:shape.patties}} cu modelul {{ui:patties.pattern.cells}}; cu {{ui:prop.pattiesMode}} pe {{ui:patties.mode.pieces}} și transformate în {{ui:inspector.hole}}, taie celulele în alt corp după ce le grupezi.

Mai mult: [Scobirea corpurilor](chapter:edges-and-hollowing#scobirea-corpurilor)

### Cum pun un model Voronoi pe un ou care se deschide?

Așază un {{ui:shape.egg}}, alege jumătăți cu balama, filet, glisare, clic sau sparte la {{ui:prop.eggParts}} și activează {{ui:shell.openWall}} direct din setările oului — nu ai nevoie de {{ui:editor.tool.hollow}} deoarece jumătățile sunt deja goale. Inelul de îmbinare, prinderea, balamalele, limba, baza plată și gaura pentru șnur rămân pline, iar {{ui:shell.openWallSupportFree}} este activat implicit pentru printare fără suporturi.

Mai mult: [Ou](chapter:shapes#ou)

### Cum modific un text după ce l-am înfășurat în jurul unui cilindru?

Înfășurarea transformă textul într-o plasă: setările lui de text dispar și nu mai poate fi editat. Anulează înfășurarea cu {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), modifică textul plat și înfășoară-l din nou cu același diametru; vizualizarea istoricului permite să te uiți mai în urmă. Pentru siguranță, dublează textul plat înainte de înfășurare și ascunde copia: te poți întoarce oricând la el.

Mai mult: [Înfășurarea în jurul unui cilindru](chapter:shapes#infasurarea-in-jurul-unui-cilindru)

### Nu mai găsesc o piesă. Unde este?

Probabil se află departe, în afara plăcii. Deschide lista de obiecte ({{ui:editor.tool.showOutliner}} sau [[Ctrl]]+[[Shift]]+[[O]]), fă clic pe piesă și apasă [[F]]: vederea ajunge la ea, oricât de departe ar fi. Pentru a o aduce înapoi pe placă, scrie 0 la {{ui:prop.positionX}} și {{ui:prop.positionY}}, sub {{ui:inspector.position}} în setările ei. Dacă ochiul de lângă nume este tăiat, piesa este doar ascunsă; un clic pe ochi o arată din nou.

Mai mult: [Lista de obiecte](chapter:select-and-arrange#the-object-list)

### Cum introduc o unitate sau un procent într-un câmp de dimensiune?

Orice câmp de lungime acceptă o unitate după număr (`mm`, `cm`, `m`, `in` sau `"`, `ft` sau `'`, `stud`) și o convertește în unitatea câmpului — inclusiv fracții de inch (`1 5/8 in`), mai multe unități (`1 ft 2 in`) și sume (`1 in + 3 mm`). La lățime, lungime, înălțime și diametru, un procent se aplică valorii curente: `50%` o înjumătățește, `110%` adaugă o zecime și `(40+10)%` funcționează la fel. O sumă cu semnul procent precum `10+10%` rămâne necitită deoarece poate însemna 10,1 sau 11 — tastează `110%` sau `10*1.1`.

Mai mult: [Forme](chapter:shapes#setarile-formei)

### Cum așez un text sau o piesă pe altă piesă?

Selecteaz-o și apasă [[C]] sau dă clic dreapta pe ea și alege {{ui:contextMenu.carry}}. Ea urmează atunci cursorul mausului și se așază pe fața de sub el, inclusiv pe fundul unei cutii sau pe o față înclinată, ca Cruise din Tinkercad. Un clic o așază, [[Esc]] o lasă unde era. {{ui:editor.tool.layFlat}} face altceva: rotește o piesă astfel încât fața pe care dai clic să stea pe planul de lucru.

Mai mult: [Așezarea pe o față](chapter:select-and-arrange#asezarea-pe-o-fata)

### Cum înglobez un text la nivel într-o altă piesă?

Așază textul astfel încât să pătrundă în piesă cât de adânc vrei să fie înglobat, cu fața de sus la nivelul suprafeței. Selectează textul și piesa, apasă {{ui:editor.tool.cutOut}}, lasă {{ui:cutOut.clearance}} la 0 și apasă {{ui:cutOut.apply}}: piesa primește un buzunar în forma literelor, iar textul rămâne în el la nivel cu suprafața, ca un corp separat pe care îl poți colora altfel sau tipări cu alt filament. Un logo sau orice alt solid funcționează la fel.

Mai mult: [Tăierea unui corp din altul](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Există o listă cu toate formele și setările lor?

Da. [Catalogul de forme (PDF)](https://layerling.com/downloads/layerling-shapes-ro.pdf) prezintă fiecare formă din bibliotecă cu toate setările: valoarea inițială, până unde merge și ce face. Este generat din nou la fiecare versiune.

Mai mult: [Toate formele dintr-o privire](chapter:shapes#toate-formele-dintr-o-privire)

### Cum îngrop un logo într-o piesă până la o anumită adâncime?

Așază logo-ul, de exemplu o schiță sau un SVG importat, în fața feței în care trebuie să intre, deasupra unui capac de pildă; cele două nu trebuie să se atingă. Selectează mai întâi logo-ul, apoi piesa și fă clic pe {{ui:editor.tool.punch}}. Alege {{ui:punch.depthLimit}}, setează {{ui:punch.depth}}, de exemplu 1 mm, și fă clic pe {{ui:punch.apply}}: piesa primește un locaș cu fund plat în forma logo-ului. Logo-ul rămâne unde este; șterge-l sau ascunde-l dacă nu mai ai nevoie de el. Dacă în locaș trebuie să intre o piesă de altă culoare, setează un {{ui:punch.clearance}} ca să încapă.

Mai mult: [Ștanțarea unui contur printr-un corp](chapter:solids-and-holes#stantarea-unui-contur-printr-un-corp)

### Cum construiesc coca unei nave sau fuzelajul unui avion din secțiunile sale transversale?

Desenează fiecare secțiune transversală (coastă) ca schiță separată sau import-o ca SVG, fiecare cu un singur contur. Așază-le una peste alta culcate, fiecare la înălțimea unde stă de-a lungul cocii, selectează-le pe toate, până la douăsprezece, și fă clic pe {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} din setări duce pereții într-o singură curbă prin toate. Rotește apoi corpul terminat ca să culci coca. Dacă vrei să modifici o secțiune mai târziu, deschide corpul cu {{ui:group.edit}}.

Mai mult: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersectia)

### Cum fac un puzzle dintr-o imagine?

Pune imaginea ca imagine de referință peste o placă plată și fă clic pe {{ui:referenceImage.paint}} pe cardul ei. Apoi selectează placa și fă clic pe {{ui:editor.tool.jigsaw}}. Culorile rămân pe piese; pentru mai multe culori exportă ca 3MF.

Mai mult: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Pot tipări biblioteca de forme?

Da. Secțiunea [Toate formele dintr-o privire](chapter:shapes#toate-formele-dintr-o-privire) enumeră toate formele din bibliotecă, pe secțiuni, cu imaginea și numele lor. Butonul de deasupra tipărește fișa separat sau o salvează ca PDF, cu o linie sub fiecare formă pentru propriile notițe.

Mai mult: [Toate formele dintr-o privire](chapter:shapes#toate-formele-dintr-o-privire)

### Cum fac două piese înșurubate să se alinieze când sunt strânse?

Așază ambele piese pe planul de lucru exact așa cum trebuie să stea când sunt înșurubate strâns, cu marcajele aliniate și fețele în contact. Selectează ambele piese și rulează {{ui:inspector.matchThreads}} din panoul de proprietăți, meniul contextual sau căutarea de comenzi: layerling reglează {{ui:prop.threadStartAngle}} pe unul dintre filete astfel încât flancurile active să se atingă cu jocul preluat. După o scurtă imprimare de probă, ajustează fin {{ui:prop.threadStartAngle}} cu gradele rămase dacă fețele imprimate sau piciorul de elefant deplasează ușor oprirea.

Mai mult: [Filete pentru printare 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

## Printare și export

### STL, 3MF, OBJ sau STEP: pe care să-l aleg?

Pentru imprimantă, 3MF sau STL. 3MF păstrează fiecare corp ca piesă separată, cu numele și culoarea ei; STL este o singură plasă (mesh) într-o singură culoare. OBJ poartă și el culorile. STEP este pentru alte programe CAD: conține geometria exactă, cu rotunjiri și teșituri.

Mai mult: [Exportul](chapter:files-and-saving#exporting)

### De ce este STL-ul meu de zece ori prea mare sau prea mic?

Un fișier STL nu conține nicio unitate, doar numere. layerling le scrie în milimetri. Un program care le citește ca centimetri arată modelul de zece ori prea mare. Alege milimetri la import în acel program sau exportă 3MF, care își precizează unitatea. Dacă și 3MF-ul este prea mare, verifică unitatea în layerling: cu {{ui:scale.centimeters}} în {{ui:workspace.title}}, 10 înseamnă 100 mm. Dacă un program citește numerele ca inci, modelul apare de 25,4 ori prea mare: o piesă înaltă de 3,5 inci (88,9 mm) intră la aproximativ 90 de inci. Alegeți și acolo milimetri.

Mai mult: [Exportul](chapter:files-and-saving#exporting)

### 3MF-ul meu se deschide în slicer pe o singură placă. Cum obțin câte o placă pentru fiecare piesă?

3MF-ul din layerling nu conține plăci proprii: Bambu Studio și OrcaSlicer citesc plăcile dintr-un 3MF doar împreună cu setările proiectului, iar acelea ți-ar înlocui propriile profiluri de imprimantă, filament și proces, de aceea exportul le omite. După ce deschizi fișierul, apasă **Arrange** (A) în slicer: piesele care ocupă aproape tot patul merg câte una pe placă. Sau alege la export, sub {{ui:export.plates}}, {{ui:export.platesEach}}: primești un ZIP cu un 3MF pe platformă, sau cu {{ui:export.saveToShared}} fișierele individuale în dosarul de pe server.

Mai mult: [Exportul](chapter:files-and-saving#exporting)

### Pot proiecta ceva mai mare decât platforma imprimantei mele?

Da: în {{ui:workspace.title}}, la {{ui:workspace.workplane}}, lista {{ui:workspace.size}} ajunge până la 2000 × 2000 mm, iar la {{ui:workspace.width}} și {{ui:workspace.length}} poți introduce până la 5000 mm. Pentru printare, fă mai întâi o copie cu {{ui:dashboard.openCopy}} din meniul proiectului de pe pagina de start, pentru că pașii următori îndepărtează piesele unele de altele. În copie, alege-ți imprimanta în același loc, la {{ui:workspace.printer}}: fiecare platformă de printare are atunci mărimea platformei ei. Selectează o piesă prea mare și taie-o cu {{ui:split.modeFit}} din {{ui:editor.tool.split}}. Apoi, fără nimic selectat, fă clic pe {{ui:editor.tool.buildPlates}} și, în bară, pe {{ui:plates.arrange}}; ce nu încape pe o platformă rămâne unde este, iar [[D]] coboară piesele selectate care atârnă în aer.

Mai mult: [Platforme de printare](chapter:view-and-workplane#platforme-de-printare)

### Cum ajung culorile mele în slicer?

Exportă 3MF. Fiecare corp își păstrează culoarea, iar un corp pictat în mai multe culori poartă vopseaua pe fețele sale. Bambu Studio și OrcaSlicer te întreabă la deschidere cum se asociază culorile cu filamentele tale. Fiecare corp intră pe filamentul culorii sale, pe care îl poți schimba în slicer; un corp cu mai multe culori are, în plus, fețele pictate cu filamentele lor, așa că OrcaSlicer și slicerele construite pe el preiau și aceste culori. Fereastra de export listează culorile sub {{ui:export.colors.title}}, numerotate în ordinea în care slicerul le face filamentele 1, 2, 3 …: dacă la printare culorile ies inversate, verifică ce filament a primit fiecare număr. Două culori care arată aproape la fel devin totuși două filamente; {{ui:export.colors.merge}} le face una singură.
Orice alte două se pot uni sub {{ui:export.colors.combine}}: alege culoarea care dispare și pe cea în care se transformă. Asta elimină și o culoare pe care ai acoperit-o aproape peste tot, dar ale cărei ultime puncte rămase tot formau un filament separat.
Imporți fișierul 3MF într-un proiect Bambu Studio deja deschis? Atunci Bambu Studio păstrează filamentele proiectului și pictează fețele pictate cu numerele din fișier: un roz care e filamentul 2 în fișier ajunge pe filamentul 2 al proiectului. De aceea, în fereastra de export alege pentru fiecare culoare numărul filamentului pe care se află în imprimanta ta. Designul păstrează aceste numere; un număr pe care nu îl ia nicio culoare devine în fișier un filament nefolosit, iar {{ui:export.colors.renumber}} readuce culorile în ordinea lor.

Dacă slicerul tău, de exemplu Creality Print, nu preia culorile corpurilor separate, selectează toate piesele, fă clic pe {{ui:editor.tool.group}}, activează {{ui:inspector.multicolor}} ([[Shift+M]]) și exportă din nou 3MF. Dacă straturi plate de culoare stau unul peste altul, mai bine le păstrați ca obiecte separate sau ca pachet: într-un grup, culoarea poate pătrunde în slicer în straturile de dedesubt. STL nu conține niciodată culori; PrusaSlicer 2.9 citește culorile pictate din 3MF (până la 15), în timp ce Cura ignoră culorile 3MF și necesită schimbarea culorii la înălțimea stratului sau fișiere separate pentru fiecare culoare.

Mai mult: [Pictarea în mai multe culori](chapter:shapes#painting-in-several-colours)

### Cum imprim două materiale, de exemplu TPU și PETG, ca să țină împreună?

Activează în slicer **beam interlocking** (îmbinare cu grinzi): acolo unde se ating cele două filamente, imprimă grinzi din fiecare în celălalt și le schimbă direcția la fiecare câteva straturi. Îl au OrcaSlicer, Bambu Studio și PrusaSlicer 2.9; implicit este dezactivat. Din layerling are nevoie de două corpuri care se ating fără spațiu: taie piesa cu {{ui:editor.tool.split}}, cu {{ui:split.connectors}} pe {{ui:split.connectors.none}}, dă fiecărei jumătăți o culoare proprie și exportă 3MF. În slicer, păstrează-le pe amândouă ca părți ale unui singur obiect. Dacă vrei să le țină și modelul însuși, alege în schimb {{ui:split.connectors.dovetail}}, pune {{ui:split.connectorClearance}} pe 0 și dezactivează {{ui:split.dovetailChamfers}}. Imprimă mai întâi o mică piesă de probă, fiindcă nu toate perechile de materiale țin la fel de bine.

Mai mult: [Divizare](chapter:solids-and-holes#divizare)

### Piesele mele nu se potrivesc una în alta. Cât joc au nevoie?

De obicei 0,2 până la 0,4 mm, în funcție de imprimantă. Testul de potrivire îl măsoară: printează placa mică cu șapte găuri, găsește cea mai strâmtă gaură în care știftul încă se rotește și introdu această valoare ca joc al imprimantei tale. Capacele, cozile de rândunică și filetele noi pornesc apoi de la ea. Dacă piesele stau deja una în alta în proiectul tău, alege perechea din lista {{ui:editor.tool.clearance}} și fă clic pe {{ui:fitPiece.make}}: se decupează doar locul care trebuie să se potrivească, ca două piese mici de printat mai întâi.

Mai mult: [Jocul imprimantei tale: testul de potrivire](chapter:printing#your-printer-s-play-the-fit-test)

### Cărămizile mele de construcție se prind prea strâns sau prea slab. Cum găsesc ajustajul potrivit?

Selectează o cărămidă și dă clic pe {{ui:workspace.fitTestMake}} în setările ei. Pe placă apar douăsprezece cărămizi mici, fiecare cu alt ajustaj și cu numărul lui pe față. Tipărește-le și încearcă-le pe cărămizi pe care le ai. Introdu numărul celei care ține cel mai bine la {{ui:brick.play}} al unei cărămizi și dă clic pe {{ui:brick.playForAll}}: toate cărămizile din proiect primesc acest ajustaj, iar cele noi încep cu el. Cărămizile blocate și cele din grupuri îl păstrează pe al lor. Dacă dedesubt ține mai bine alt număr, activează {{ui:brick.playUnderOwn}} și introdu-l la {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Dacă cărămizile se desprind acolo unde doar marginea lor stă pe nopi, mărește {{ui:brick.wall}}.

Mai mult: [Cărămizi de construcție](chapter:shapes#caramizi-de-constructie)

### Șurubul se potrivește în piulița printată, dar nu în gaura filetată. De ce?

O {{ui:thread.bore}} este tăiată la fel ca o {{ui:thread.nut}}, dar are setări proprii și nu le preia pe cele ale piuliței. Cel mai simplu: duplică piulița care se potrivește, pune {{ui:inspector.threadRole}} pe {{ui:thread.bore}}, ceea ce păstrează {{ui:prop.clearance}} și jocul axial, apoi setează lungimea. După aceea {{ui:editor.tool.ungroup}} la piesă, înlocuiește filetul vechi cu acesta și {{ui:editor.tool.group}} din nou. Un filet printr-o piesă groasă este mai lung decât într-o piuliță și se rotește mai greu; dacă tot se blochează, adaugă 0,1 mm la {{ui:prop.clearance}}.

Mai mult: [Filete pentru printare 3D](chapter:threads-and-mechanics#threads-for-3d-printing)

### Pot verifica piesele mobile înainte de a le printa?

layerling nu simulează mișcări, articulații sau curgeri, dar poți verifica piesele poziție cu poziție. {{ui:editor.tool.clearance}} arată pentru fiecare pereche dacă piesele se suprapun, se ating sau sunt prea strânse. La o piesă care se rotește, pune pivotul pe axă cu {{ui:editor.tool.rotationPivot}}, scrie un unghi la {{ui:inspector.rotation}} și verifică din nou. Așa găsești coliziuni doar în pozițiile pe care le încerci.

Mai mult: [Verificarea jocului](chapter:measuring-and-notes#verificarea-jocului), [Rotirea și setarea pivotului](chapter:select-and-arrange#rotirea-si-setarea-pivotului)

### Cum verific înainte de printare dacă un capac se potrivește pe cutia lui?

Selectează capacul sau cutia lui și fă clic pe {{ui:editor.tool.clearance}}. Un capac făcut cu {{ui:editor.tool.lid}} primește propriul rând, chiar dacă stă lângă cutie: verificarea îl așază în gând închis pe cutie și arată cel mai îngust spațiu pe lateral. Dacă capacul nu intră, apare cu roșu ce îl încurcă. Dacă spațiul este prea strâns, fă capacul din nou cu o valoare mai mare la {{ui:lid.gap}}. Capacele înșurubate, cu baionetă, glisante, cu balama, cu închizători, cu bandă sau împărțite apar în listă ca {{ui:clearance.kind.unchecked}}; pentru ele printează o mică pereche de probă.

Mai mult: [Verificarea jocului](chapter:measuring-and-notes#verificarea-jocului)


### Cum schimb un capac după ce am modificat deja cutia?

Selectează cutia sau grupul în care se află și deschide din nou {{ui:editor.tool.lid}}: panoul pornește de la setările capacului. Schimbă ce dorești, de exemplu {{ui:lid.slideSide}}, și apasă {{ui:lid.apply}}: capacul este modificat în locul lui, găurile și celelalte piese rămân și nu se face un al doilea capac. Doar dacă degrupezi chiar grupul propriu al cutiei, capacul este făcut ca unul nou.

Mai mult: [Un capac pentru un corp deschis](chapter:edges-and-hollowing#un-capac-pentru-un-corp-deschis)

### Balamale și încuietori pentru capace: pe care să o aleg?

La balamalele din {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} se deschide cel mai mult și suportă cleme fără ax {{ui:lid.hingeSnap}} și capace împărțite, {{ui:lid.hingeStyle.flush}} ascunde balamaua în perete (deschidere de cca. 140°), iar {{ui:lid.hingeStyle.pivot}} rotește un capac încastrat pe pini laterali (cca. 95°). La o cutie mică, {{ui:lid.hingeDots}} nu are nevoie de un ax care s-ar putea rupe: două proeminențe se prind cu un clic în capac. La încuietorile din {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} strânge cel mai ferm (ideal cu {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} se imprimă direct pe capac fără piese separate, iar clemele se imprimă și pe poziție cu {{ui:lid.latchInPlace}}. Dacă imprimi în PLA și deschizi des cutia, alege {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} sau {{ui:lid.latchStyle.hook}}, unde plasticul nu se îndoaie.

Mai mult: [Un capac pentru un corp deschis](chapter:edges-and-hollowing#un-capac-pentru-un-corp-deschis)

### De ce spune layerling că o piesă nu încape în imprimantă?

Piesa iese peste marginea platformei sau este mai înaltă decât poate construi imprimanta aleasă. Este doar un avertisment și poate fi închis. Alege-ți imprimanta în setări sau taie o piesă prea mare cu {{ui:editor.tool.split}}. Dacă nu vrei mesajul, apasă {{ui:status.bedOverhangOff}} în el.

Mai mult: [Când ceva nu încape](chapter:printing#when-something-does-not-fit)

### Cum potrivesc și împart o placă de bază Gridfinity pentru sertarul și imprimanta mea?

Alege imprimanta în {{ui:workspace.title}}, activează {{ui:prop.gridfinityLargePlate}} (până la 16 × 16 unități) și introdu dimensiunile interioare ale sertarului la {{ui:prop.gridfinityDrawerWidth}} și {{ui:prop.gridfinityDrawerDepth}}: layerling umple sertarul cu unități întregi de 42 mm și margine plină minus 0,5 mm joc. Apoi apasă {{ui:inspector.gridfinitySplit}} pentru a tăia placa pe liniile celulelor în cât mai puține piese care încap pe pat, unite prin chei {{ui:prop.gridfinitySwallowtail}}, cleme {{ui:prop.gridfinityClipNotches}} sau îmbinări {{ui:prop.gridfinityPuzzle}} fără piese separate. Bifează {{ui:inspector.gridfinitySplitOwnPlates}} pentru a pune fiecare piesă pe propria placă și {{ui:inspector.gridfinitySplitStaggered}} sau {{ui:inspector.gridfinitySplitStrips}} acolo unde sunt disponibile.

Mai mult: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### De ce se lasă în sus găurile din lateralul unei piese printate?

O gaură așezată orizontal trebuie acoperită printr-un pod la partea de sus, iar filamentul se lasă acolo. O gaură cu vârf în partea de sus evită asta, fiindcă fiecare strat se sprijină pe cel de dedesubt. Pentru o singură gaură, adaugă forma {{ui:shape.teardrop}}, transform-o în gaură și grupeaz-o cu piesa. Pentru multe găuri, deschide {{ui:holePattern.title}} și alege {{ui:holePattern.form.teardrop}} la {{ui:holePattern.form}}.

Mai mult: [Gaura în formă de picătură](chapter:threads-and-mechanics#teardrop-hole)

### Cum fac mai rezistent un știft subțire sau o gaură pentru șurub?

Un știft subțire se rupe adesea acolo unde întâlnește piesa, deoarece pereții slicerului se opresc acolo și continuă doar umplerea. Fantele foarte înguste în interiorul piesei ajută: slicerul așază pereți suplimentari în jurul lor, iar din exterior nu se vede nimic. Pentru un știft, adaugă două forme {{ui:shape.box}} groase de 0,3 mm, încrucișează-le în mijlocul știftului și lasă-le să intre aproximativ 10 mm în sus în știft și la fel de mult în jos în piesă. Transformă-le pe amândouă în găuri și grupează-le cu știftul și piesa. Pentru o gaură de șurub, pune în jurul ei un {{ui:shape.tube}} cu peretele de 0,3 mm, transformă-l în gaură și grupează-l și pe acesta. Lasă aproximativ 0,8 mm de material între o fantă și exterior sau gaura de șurub, adică două linii ale unei duze de 0,4 mm. Fantele trebuie să rămână închise la interior: oprește-le cu cel puțin 1 mm înainte de fiecare față, deoarece un tub care trece dintr-o parte în alta decupează o bucșă liberă din piesă. Cât de lată trebuie să fie o fantă depinde de slicer și de duză, așa că verifică mai întâi previzualizarea straturilor. Dacă nu apar pereți suplimentari acolo, lărgește puțin fantele.

Mai mult: [Gruparea](chapter:solids-and-holes#gruparea)

### De ce avertizează unealta de matrițe despre decupări inverse (undercuts) și ce pot face?

O decupare inversă este un loc unde modelul este mai lat deasupra liniei de separație decât dedesubt, astfel că o piesă rigidă nu poate ieși dintr-o matriță rigidă. {{ui:editor.tool.mold}} colorează aceste zone cu roșu pe model și {{ui:mold.direction.auto}} alege direcția de deschidere cu cele mai puține blocaje (poți înclina și liber cu {{ui:mold.direction.free}}). Dacă un {{ui:mold.kind.twoPart}} tot se blochează, mută {{ui:mold.parting}} în zona cea mai lată, rotește modelul, treci la {{ui:mold.pieces.four}} pentru adâncituri pe toate laturile sau alege o matriță flexibilă din silicon ({{ui:mold.kind.box}} sau {{ui:mold.kind.skin}}).

Mai mult: [Matrițe și matrițe de ștanțare](chapter:edges-and-hollowing#matrite-si-matrite-de-stantare)

## Despre layerling

### Cum este construit layerling și cât costă?

layerling este dezvoltat cu normă întreagă, în fiecare zi, împreună cu agenți AI. Un agent construiește o modificare, alți agenți o privesc independent, încearcă să găsească greșeli și o testează, apoi ea se întoarce la primul ca să fie corectată. Asta se repetă prin multe runde, iar fiecare rundă durează mult, pentru că fiecare pas este verificat temeinic înainte să iasă ceva. Modulele pe care alții le-au adus în layerling trec prin exact aceleași verificări, la fel și rapoartele și pull requests ale utilizatorilor: AI-ul lucrează la toate acestea.

layerling este gratuit, nu cere cont și va rămâne gratuit. Dar a-l face nu este gratuit: agenții AI din spatele lui costă foarte mulți bani în fiecare lună, iar layerling este o muncă cu normă întreagă, care trebuie să aducă și un trai. O [mică donație](support:) ajută să se plătească toate acestea: munca AI-ului, serverul și timpul dezvoltatorului.

Mai mult: [Rularea pe cont propriu](chapter:offline-and-install#running-it-yourself)

### Este layerling gratuit și pot vinde ce proiectez cu el?

layerling este software liber, sub licența AGPL-3.0, fără cont. Licența privește programul: cine modifică layerling și îl oferă altora printr-o rețea trebuie să ofere și codul sursă. Nu impune nicio condiție pentru modelele pe care le creezi. Fonturile și modelele pe care le imporți își păstrează propriile licențe.

Dacă vrei să sprijini proiectul, o [mică donație](support:) ajută la costurile serverului și ale dezvoltării. Este voluntară și nimic din layerling nu depinde de ea.

Mai mult: [Rularea pe cont propriu](chapter:offline-and-install#running-it-yourself)

### Pot folosi layerling cu o clasă de elevi?

Da. Pe layerling.com sau instalat ca aplicație offline, o clasă pornește fără conturi și fără autentificare; {{ui:workspace.simpleMode}} (`?mode=simple`) restrânge bara de instrumente pentru elevii mai mici, {{ui:workspace.classicLook}} reproduce grila și iluminarea din Tinkercad, iar fișierele `.lyl` de pornire pot conține [note](chapter:measuring-and-notes#notes) pas cu pas și [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Dacă găzduiești layerling pe cont propriu într-o rețea școlară sau pe un server în cloud, `LAYERLING_SHARED_PROJECTS_DIR` împreună cu `LAYERLING_NEW_DESIGNS_ON_SERVER=always` păstrează toate proiectele pe server, elevii pot deschide șabloane prin {{ui:dashboard.openCopy}}, iar `LAYERLING_USER_HEADER` în spatele Basic Auth sau al unui SSO școlar izolează fiecare elev în `.users/<user>/` pe server.
Cu `LAYERLING_TEACHERS`, profesorii numiți acolo văd și un dosar {{ui:shared.studentsFolder}} și deschid proiectul fiecărui elev ca o copie, fără să schimbe fișierul elevului.

Mai mult: [Folosirea layerling în școli și la clasă](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Cum raportez o eroare sau cer o funcție?

{{ui:editor.bugReport}} din subsol salvează un ZIP cu proiectul și un scurt text despre versiune, adresa web și browser; nu conține nimic personal, cu excepția adresei web dacă rulezi propria ta copie. Atașează-l pe forum sau în discuțiile de pe GitHub. Întrebările și dorințele sunt binevenite în ambele locuri.

Mai mult: [Raportarea unei erori](chapter:files-and-saving#reporting-a-bug) și [Ajutor și feedback](chapter:offline-and-install#help-and-feedback)

### De unde pot descărca logoul layerling?

Simbolul, logoul cu nume pentru fundaluri deschise și închise și pictograma aplicației sunt disponibile ca SVG, PNG transparent și într-o singură arhivă ZIP pe [pagina cu logouri](/logos.html?lang=ro). Le poți folosi în videoclipuri, tutoriale, articole sau postări pe forumuri despre layerling. Pe aceeași pagină sunt și bannere de profil, de exemplu pentru MakerWorld, și insigne „Made in layerling.com” pentru colțul fotografiilor cu modele.

Mai mult: [Ajutor și feedback](chapter:offline-and-install#help-and-feedback)
