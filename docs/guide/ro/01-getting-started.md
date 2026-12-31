---
title: Primii pași
summary: De la o foaie goală la prima ta piesă pentru imprimanta 3D, în cinci minute, fără cont și fără nimic de instalat.
---

layerling este un program de proiectare pentru printare 3D care rulează direct în browser. Construiești o piesă din forme simple, practici găuri în ea, rotunjești muchiile și o trimiți către slicer. Nu trebuie să instalezi nimic și nu trebuie să te înregistrezi nicăieri. Ceea ce construiești rămâne pe calculatorul tău.

![Pagina de start din layerling: „Creează un proiect 3D nou” sus, proiectele tale și ghidul rapid dedesubt.](shot:start-page)

## Crearea unui proiect

Deschide [layerling.com](https://layerling.com/). Pe pagina de start fă clic pe {{ui:dashboard.createDesign}}. Se deschide editorul cu un plan de lucru gol, grila pe care prinde formă totul.

Dacă ai deja un fișier cu care vrei să continui, folosește {{ui:dashboard.importGeometry}}. Aceasta funcționează pentru proiecte layerling (`.lyl`), dar și pentru fișiere STL, OBJ, 3MF, STEP, SVG, DXF, PNG sau JPG. Poți, de asemenea, să tragi fișierul din managerul de fișiere pe pagina de start.

Toate proiectele tale apar mai târziu pe pagina de start, cu o imagine de previzualizare. Sunt păstrate în spațiul de stocare al browserului și se salvează automat după fiecare modificare, deci nu există un buton de salvare. **layerling nu își asumă nicio responsabilitate pentru proiectele păstrate în browser.** Un browser poate ceda sau o actualizare a browserului poate cauza probleme, așa că fă din când în când o copie de siguranță a proiectelor cu {{ui:dashboard.backupAll}} pe pagina de start sau salvează-le ca fișiere. O copie de siguranță se readuce cu {{ui:dashboard.restoreBackup}}. Cum împachetezi proiectele într-un fișier și cum le dai mai departe găsești în [Fișiere și salvare](chapter:files-and-saving). Dacă vrei un memento, activează {{ui:workspace.confirmTabClose}} în setări (roata dințată din rândul de titlu): browserul te întreabă atunci înainte de a închide sau a reîncărca o filă cu un proiect deschis. Setarea se aplică fiecărui proiect din acest browser.

## Editorul dintr-o privire

![Editorul cu zonele etichetate: panglica sus, cubul de vizualizare în stânga cu bara de vizualizare sub el, mesajul de stare și lista de obiecte lângă ele, proprietățile formei selectate în dreapta.](shot:editor-areas)

- **Sus** se află **panglica**. Este ordonată pe sarcini: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} și {{ui:editor.group.file}}; {{ui:editor.group.help}} se află deasupra, în rândul de titlu, iar căsuța de lângă file duce înapoi la pagina de start, având lângă ea butonul plus ({{ui:dashboard.createDesign}}) pentru a începe imediat un proiect nou. Când fereastra este prea îngustă pentru toate grupurile, cele folosite cel mai puțin se strâng într-un singur buton cu numele lor, cu o săgeată mică în culoarea grupului atârnând dedesubt: ține cursorul peste ea sau atinge-o, iar uneltele se deschid sub ea. {{ui:editor.group.history}} strâns este o excepție: butonul lui este chiar {{ui:editor.tool.undo}}, iar doar săgeata de dedesubt deschide {{ui:editor.tool.redo}} și restul. Butonul {{ui:editor.group.shapes}} are aceeași săgeată: ține mouse-ul pe el și se deschide biblioteca de forme, care se închide la scurt timp după ce mouse-ul a plecat, cu excepția cazului în care faci clic pe buton, lucrezi în bibliotecă sau o fixezi. Piuneza din dreapta sus, în stânga lupei, ține în schimb toate grupurile deschise. Ține cursorul peste o pictogramă ca să vezi numele ei, chiar și la una estompată; {{ui:interactiveHelp.title}} (semnul întrebării de sub {{ui:editor.group.help}}, sau Shift+F1) îți explică oricare dintre ele cu un clic și duce la secțiunea ei din acest ghid. Oriunde vezi un semn de întrebare mic, de exemplu în proprietățile unei forme, în biblioteca de forme sau în ferestrele de unelte, el duce direct la capitolul potrivit din acest ghid. O pictogramă estompată spune și ce așteaptă, de exemplu {{ui:editor.needs.oneBody}} sau {{ui:editor.needs.locked}}. Nu găsești o unealtă? Apasă [[Ctrl]]+[[K]] și scrie numele ei; un proiect gol îți amintește de acest lucru în partea de jos a vizualizării.
- **La mijloc** se află planul de lucru. Aici așezi formele, le modelezi și vezi rezultatul.
- **În dreapta** se află **panoul de proprietăți** al formei selectate: culoare, dimensiuni, poziție și tot ce mai definește forma. Introducerea numerelor este mai exactă decât tragerea.
- **În stânga** se află **bara de vizualizare** cu **cubul de vizualizare** deasupra ei. Te mută prin scenă, mai multe în [Vizualizare și plan de lucru](chapter:view-and-workplane).
- **Lângă bara de vizualizare** se deschide **lista de obiecte** ([[Ctrl]]+[[Shift]]+[[O]]), cu toate formele proiectului. Mai multe în [Selectare și aranjare](chapter:select-and-arrange).
- **În colțul din stânga sus al vizualizării** apare **mesajul de stare** când layerling are ceva să-ți spună, de exemplu ce așteaptă o unealtă de la tine în continuare. Când nu e nimic de spus, el nu apare. După un pas precum o reunire, spune pe scurt ce s-a făcut și oferă {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} din setări dezactivează aceste mesaje.
- **Ferestrele de unelte** se deschid peste planul de lucru când pornești o unealtă precum rotunjirea, modelul repetat sau scobirea. Trage una într-o parte de bara ei de titlu când acoperă ceva.
- **În partea cea mai de sus** treci între {{ui:editor.modeGeometry}} și {{ui:editor.modeSketch}}, redenumești proiectul și alegi limba și schema de culori.

## Butoanele din jurul zonei de lucru

Ține cursorul peste un buton ca să vezi numele lui. Dacă nu ești sigur ce face un buton, fă clic pe {{ui:interactiveHelp.title}} în zona {{ui:editor.group.help}} ([[Shift]]+[[F1]]) și apoi pe buton. Acestea sunt cele despre care se întreabă cel mai des.

### Lipire

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) adaugă la proiect ceea ce ai copiat cu {{ui:editor.tool.copy}}. {{ui:common.duplicate}} copiază și lipește dintr-un singur pas. O lipire așază fiecare piesă puțin lângă locul unde se afla. Piesele care vin din alt program pot ateriza departe de platformă, iar pentru ele există {{ui:workspace.pasteCentered}} în setări, sub {{ui:workspace.controls}}: o lipire adună atunci piesele la mijlocul planului de lucru și le așază pe el. Ca să lipești într-un anumit loc, fă clic dreapta acolo și alege {{ui:contextMenu.pasteHere}}, sau arată locul și apasă [[Ctrl]]+[[Shift]]+[[V]]. Piesele ajung atunci cu mijlocul lor în acel loc și stau pe planul de lucru. Cu {{ui:inspector.snapGrid}} activată, ambele îi respectă pașii: copia unei piese aflate pe grilă stă și ea pe grilă.

### Ștergere

{{ui:common.delete}} ([[Delete]]) elimină formele selectate. {{ui:editor.tool.undo}} le readuce.

### Desfacere grup

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) desface din nou grupul selectat în formele din care a fost alcătuit. De asemenea, desface un corp creat dintr-o schiță cu mai multe contururi separate într-un corp pentru fiecare contur, fiecare cu propria schiță.

### Setările spațiului de lucru

{{ui:editor.workspaceSettings}} deschide setările zonei de lucru: unitatea, dimensiunea platformei, imprimanta, grila, culorile, lumina și altele. Mai multe în [Vizualizare și plan de lucru](chapter:view-and-workplane).

### Temă

{{ui:common.theme}} din partea cea mai de sus alege cum arată layerling: ca sistemul tău, luminos, argintiu, întunecat sau grafit.

### Redenumire proiect

= {{ui:dashboard.nameAndDescription}} deschide o singură fereastră atât pentru numele, cât și pentru descrierea proiectului.

{{ui:editor.renameProject}}: creionul de lângă nume, în partea cea mai de sus. Scrie noul nume și apasă [[Enter]]. Butonul de lângă el, {{ui:dashboard.nameAndDescription}}, deschide o singură fereastră pentru amândouă, numele și descrierea.

### Numele proiectului

Numele proiectului ({{ui:confirm.projectName}}) se află în partea cea mai de sus. Fă clic pe el, scrie, iar [[Enter]] păstrează numele.

### Opțiuni de vizibilitate

{{ui:editor.visibilityOptions}}, săgeata de lângă pictograma ochiului, cuprinde ce poți afișa sau ascunde: lista de obiecte, tot ce ai ascuns, totul în afară de selecție ({{ui:contextMenu.hideOthers}}), notele și surplombele printării. Mai multe în [Selectare și aranjare](chapter:select-and-arrange).

### Ascundere selecție

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) ascunde formele selectate. Ele rămân în proiect și în lista de obiecte; {{ui:editor.visibilityOptions}} le afișează din nou.

### Căutare comenzi

{{ui:palette.open}}: scrie ce cauți, o unealtă, o formă sau o setare, și fă clic pe rezultat.

### Ascunderea barei de vizualizare

{{ui:camera.hide}} strânge bara de vizualizare din stânga și dă mai mult loc zonei de lucru; {{ui:camera.show}} le aduce înapoi.

### Grilă de fixare

{{ui:inspector.snapGrid}}, în partea de jos a proprietăților, este pasul la care se fixează mutarea și redimensionarea. Lângă el, comutatorul mic **mm | in** schimbă unitatea. Mai multe în [Vizualizare și plan de lucru](chapter:view-and-workplane).

### Unitate și scară

Comutatorul **mm | in** de lângă {{ui:inspector.snapGrid}} schimbă unitatea, grila platformei și pasul de fixare, pentru acest proiect. Când proiectul conține piese de construcție sau folosește unitatea **stud**, lângă ele apare al treilea buton {{icon:BrickUnitIcon}}. Butonul unității active afișează scara aleasă în setări (cm, m sau ft în loc de mm sau in), iar balonul explicativ indică scara completă, de exemplu 1:10 (centimetri).

### Subsolul paginii

În josul ferestrei: {{ui:dashboard.sponsor}} duce la pagina unde poți sprijini proiectul; {{ui:dashboard.userGuide}} deschide acest ghid; {{ui:dashboard.faq}} deschide pagina de întrebări frecvente; {{ui:dashboard.forum}} duce la locul pentru întrebări, idei și rapoarte de erori (discuțiile de pe GitHub, iar în germană forumul drucktipps3d); **Facebook** duce la grupul de utilizatori de acolo; {{ui:editor.bugReport}} creează un ZIP pentru un raport de eroare; **GitHub** duce la proiectul de pe GitHub, iar numărul versiunii deschide notele de lansare. Legăturile către datele de identificare a operatorului și către politica de confidențialitate aparțin celui care operează copia de layerling pe care o folosești. Pe pagina de start, {{ui:dashboard.shortcutsLink}} deschide lista scurtăturilor de tastatură, iar datele de identificare și politica de confidențialitate stau în rândul mic de dedesubt, lângă nota despre marcă. **Logos**, lângă **Facebook** pe pagina de start, duce la logourile, bannerele de profil și insignele de descărcat.

### Modul de concentrare

= Oferă mai mult spațiu de lucru ascunzând bara de titlu și subsolul; apasă butonul de ieșire din bara compactă de focalizare sau [[Ctrl]]+[[Shift]]+[[F]] pentru a reveni.

Pe un ecran mic, {{ui:focusMode.enter}} dă lucrului rândul de titlu și subsolul: butonul cu cele două săgeți îndreptate spre exterior din dreapta sus, [[Ctrl]]+[[Shift]]+[[F]] sau căutarea de comenzi îl pornesc. Panglica urcă, iar vizualizarea ajunge până la marginea ferestrei. O bară mică sub panglică păstrează căsuța pentru pagina de start, butonul plus pentru {{ui:dashboard.createDesign}}, filele {{ui:editor.modeGeometry}} și {{ui:editor.modeSketch}}, lupa, setările și butonul cu cele două săgeți îndreptate spre interior, care încheie modul de concentrare; trage bara de mâner în alt loc, iar un dublu clic pe mâner o pune la loc. layerling ține minte alegerea în acest browser, iar când browserul umple tot ecranul (F11), trece singur în modul de concentrare.
Bara arată și numele proiectului; fă clic pe el ca să redenumești proiectul fără a părăsi modul de concentrare.
Ține scurt cursorul mouse-ului la marginea de jos a ferestrei pentru a afișa subsolul peste vedere; acesta dispare din nou la scurt timp după ce îl muți.

### Previzualizare și prezentare

Ca să privești modelul fără editorul din jur, [[Ctrl]]+[[Alt]]+[[P]] pornește {{ui:viewMode.preview}}: dispar panglica, rândul de titlu, subsolul, lista de obiecte, proprietățile și bara camerei, iar planul de lucru cu grila lui și cubul de vizualizare rămân. [[Ctrl]]+[[Alt]]+[[F]] pornește {{ui:viewMode.presentation}}: rămâne doar modelul, fără plan de lucru și selecție, iar browserul umple ecranul, pentru a arăta un proiect sau pentru o captură de ecran curată. Aceeași tastă, [[Esc]] sau butonul din dreapta sus readuce totul cum era; ambele sunt și în căutarea comenzilor. Funcționează și într-o schiță deschisă: în previzualizare desenezi mai departe, iar [[Esc]] încheie întâi linia, unealta și selecția, apoi vederea; prezentarea arată doar desenul, de mutat și de mărit, fără rotire. În prezentare, [[T]] sau butonul {{ui:viewMode.turntable}} rotește vederea încet în jurul modelului, pentru a-l arăta sau pentru un scurt video al ecranului; tragerea cu mouse-ul o oprește. Cu mai multe plăci de printare, platanul rotativ se rotește în jurul pieselor de pe placa curentă, iar la ieșirea din prezentare revin vederea și zoomul de dinainte. {{ui:viewMode.save}}, alături, face dintr-o rotație completă un fișier de trimis, de exemplu unui client: un video de 12 secunde sau un GIF animat care pornește singur în multe e-mailuri și forumuri. Începe cu unghiul și zoomul pe care le vezi, arată doar modelul și poartă numele proiectului; [[Esc]] anulează. {{ui:viewMode.background}} dă prezentării o culoare proprie, ca piesele albe sau foarte deschise să iasă în evidență: una dintre culorile gata făcute, oricare din câmpul de culori sau o valoare hexazecimală. Alegerea rămâne pentru data viitoare și este valabilă și în fișierul salvat, iar editorul își păstrează fundalul; {{ui:viewMode.backgroundEditor}} o anulează. O schiță apare pe culoarea foii ei. {{ui:viewMode.text}} pune câteva rânduri într-un colț lângă model, de exemplu numele lui, clientul și data, în culorile dorite și cu sau fără o casetă în spate. Apar și în fișierul salvat. Țin de proiect și merg cu el în fișierul `.lyl`, unde le poate citi oricine îl primește de la tine. {{ui:viewMode.explode}} depărtează piesele cu un glisor și arată cum se îmbină: cu {{ui:viewMode.explodeAll}} dinspre mijloc spre exterior, altfel de-a lungul axei X, Y sau Z. De-a lungul unei axe, prima piesă rămâne pe loc, iar celelalte se depărtează de ea în ordinea în care stau una peste alta; la o carcasă este Z, cu placa, capacul și șuruburile deasupra. Piesele unui pachet se mișcă separat, un grup ca o singură piesă. Fișierul salvat arată piesele așa cum le așază glisorul. Proiectul nu se schimbă, iar fiecare prezentare începe de la 0 %.

![Modul de previzualizare: rămân doar planul de lucru cu grila, cubul de vizualizare și modelul, iar sus în dreapta butonul Ieși din previzualizare.](shot:preview-mode)

## Prima ta piesă

Ca exemplu, construim un cub cu o gaură.

1. Fă clic pe {{ui:editor.addShape}} în panglică și alege {{ui:shape.box}}. Forma atârnă acum de cursorul mouse-ului. Un clic pe planul de lucru o așază.
2. În dreapta, setează dimensiunile, de exemplu 40 mm lungime, 40 mm lățime și 20 mm înălțime.
3. Așază în același fel un {{ui:shape.cylinder}} la mijloc, de 14 mm diametru și 30 mm înălțime. Trebuie să fie mai înalt decât cubul, ca să treacă complet prin el.
4. Selectează cilindrul și fă clic pe {{ui:inspector.hole}} în dreapta. Devine transparent: corpul a devenit o unealtă care îndepărtează material.
5. Selectează ambele forme și fă clic pe {{ui:editor.tool.group}}. Cubul are acum o gaură.

![Cilindrul este o gaură și iese pe partea de sus a cubului.](shot:hole-before)

![După grupare, cubul are un alezaj.](shot:hole-after)

Așa se fac alezajele, canalele și buzunarele. Capitolul [Corpuri și găuri](chapter:solids-and-holes) îl explică în detaliu.

## Noutăți de la ultima ta vizită

= Deschide lista noutăților din fiecare versiune, începând cu cea mai recentă.

Când deschizi din nou layerling după o actualizare, un card de pe pagina de start enumeră ce s-a adăugat de la ultima ta vizită: fiecare versiune de atunci, cea mai nouă prima. După o lungă absență derulezi în jos în interiorul cardului. Sub ele, {{ui:whatsNew.earlier}} adaugă și versiunile dinainte de ultima ta vizită. Închide-l cu {{ui:whatsNew.dismiss}} și rămâne închis până la următoarea actualizare. {{ui:whatsNew.footerLink}} din subsolul paginii de start arată din nou ultimele adăugiri oricând. În editor, butonul {{ui:whatsNew.footerLink}} de lângă {{ui:editor.guide}} din dreapta sus, sau căutarea de comenzi, deschide aceeași listă; rămâne deschisă lângă proiectul tău cât timp încerci noutățile. Browserul ține minte ultima versiune pe care ai văzut-o, iar nimic despre tine nu pleacă din el.

Din când în când, deasupra lui apare un al doilea card: o înștiințare de la autorul layerling, de exemplu despre o pauză în care răspunsurile vin mai încet. Se arată doar în zilele pentru care este menită, iar {{ui:announcement.hide}} o dă la o parte. Unele, cum ar fi o urare de sărbători, rămân afișate în primele zile și pot fi ascunse abia după aceea.

Pe o copie de layerling de pe propriul calculator sau server, înștiințarea „Update available” are un buton, {{ui:update.previewShow}}, care enumeră ce aduce actualizarea înainte să o instalezi. Lista este preluată de pe GitHub doar când apeși butonul.

## De la proiect la printare

Când piesa ta este gata, fă clic pe {{ui:editor.export}}, alege STL sau 3MF și descarcă fișierul. Deschide-l în slicer, de exemplu Bambu Studio, PrusaSlicer, OrcaSlicer sau Cura. Dacă alegi imprimanta în setări, poți vedea în timpul construirii dacă piesa încape pe platforma de printare. Mai multe în [Printare](chapter:printing).

> **Sfat:** Dacă vii de la Tinkercad, te vei descurca repede: platforma, formele, corpul și gaura, gruparea, alinierea și oglindirea funcționează aproape la fel. Noutățile sunt mai ales teșitura și rotunjirea, scobirea, filetele și schițele. Proiectele tale Tinkercad pot veni și ele, vezi [Fișiere, salvare și partajare](chapter:files-and-saving).
