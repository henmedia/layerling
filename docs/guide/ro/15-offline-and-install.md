---
title: Instalarea ca aplicație, lucrul offline și găzduirea proprie
summary: Pornește layerling ca un program obișnuit, chiar și fără rețea, și află cum îl rulezi pe propriul calculator.
---

## Instalarea ca aplicație

layerling poate fi instalat ca un program obișnuit. Primește atunci o pictogramă și o fereastră proprie, fără bară de adrese. După prima vizită pornește chiar și **fără internet**. Proiectele tale rămân pe calculatorul tău. Merită să-l instalezi: aplicația pornește mai repede, pentru că nu trebuie încărcată din nou de fiecare dată, funcționează fără internet și ușurează sarcina serverului. Nu pierzi nimic, pentru că layerling îți spune în continuare când apare o versiune nouă. Asta îți protejează și proiectele: Safari pe Mac, iPhone și iPad șterge datele stocate ale unui site web care nu a fost vizitat de șapte zile, dar nu și pe cele ale unei aplicații instalate.

Prima dată, layerling stochează în fundal copia sa offline (aproximativ 100 MB). De îndată ce este completă, un card din dreapta jos spune {{ui:offlineReady.title}}. Așteaptă-l înainte să te deconectezi pentru prima oară. Dintre limbile interfeței, copia offline conține engleza și pe cele pe care le folosești aici; alege alta o dată cât timp ești conectat și funcționează și ea offline.

Pe pagina de start apare un indiciu cu {{ui:installHint.install}} dacă browserul tău poate face acest lucru. Altfel:

- **Chrome și Edge:** Fă clic pe pictograma de instalare din dreapta barei de adrese sau alege „Instalează ca aplicație” din meniul browserului.
- **Safari pe Mac:** Meniul „Fișier”, apoi „Adaugă în Dock”.
- **Safari pe iPhone și iPad:** Pictograma Partajare, apoi „Adaugă pe ecranul de pornire”.
- **Firefox:** Pe Windows, începând cu versiunea 143, fă clic pe pictograma „Adaugă fila în bara de activități” din dreapta barei de adrese; o fereastră privată nu o are. Proiectele tale rămân neschimbate. În alte sisteme, layerling pornește oricum offline într-o filă.

Poți închide indiciul de pe pagina de start cu {{ui:installHint.dismiss}}. Dacă pornești aplicația instalată a doua oară în Chrome sau Edge, fereastra deja deschisă este adusă în față, în loc să se deschidă alta.

Pe un calculator, un layerling instalat în Chrome sau Edge se înregistrează și ca program pentru fișierele `.lyl`: un dublu clic pe un proiect în managerul de fișiere îl deschide în layerling, iar [[Ctrl]]+[[S]] salvează înapoi în acel fișier. Face același lucru pentru fișierele `.stl` și `.3mf`, care se deschid ca proiect nou, la fel ca prin {{ui:dashboard.importGeometry}} pe pagina de start. Ca să faci din layerling programul implicit pentru ele, alege-l la Deschide cu și lasă sistemul să-l folosească mereu. Pe Android acest lucru nu funcționează, deoarece browserul nu oferă asocieri de fișiere pentru aplicațiile web instalate; deschide un proiect cu {{ui:dashboard.importGeometry}} pe pagina de start.

## Actualizări

Când există o versiune mai nouă, layerling o arată pe pagina de start. Prin {{ui:dashboard.updateBannerLink}} citești ce s-a schimbat. Numărul versiunii se află în dreapta jos. Pe layerling.com ai versiunea nouă după reîncărcarea paginii. O copie care rulează pe propriul tău calculator afișează în schimb {{ui:dashboard.updateBannerLocalLink}}: închide fereastra „layerling server” și pornește din nou layerling cu „Start layerling”, iar aceasta preia singură actualizarea.

Pe layerling.com și pe alte servere web, o pagină deschisă observă singură o actualizare. Întreabă din când în când serverul care este versiunea lui, când revii la filă și imediat dacă un fișier de program de care are nevoie a dispărut. Când între timp a fost instalat ceva nou, un card din dreapta jos o spune și enumeră ce este nou. {{ui:newVersion.reload}} scrie mai întâi în browser proiectul pe care îl ai deschis și apoi încarcă pagina din nou; proiectul revine așa cum l-ai lăsat. {{ui:newVersion.later}} amână cardul pentru 15 minute. Reîncarcă curând: o pagină care rămâne pe versiunea veche poate încărca părți ale celei noi care nu se potrivesc. Același card apare și când asta s-a întâmplat deja: procesele de lucru CAD, care se încarcă doar când ai nevoie de ele prima dată, spun din ce versiune de build provin, iar dacă aceasta nu este cea a paginii - după o actualizare sau cu o copie stocată a unei versiuni mai vechi - cardul cere o reîncărcare înainte ca cele două să se înțeleagă greșit.

Când layerling este deschis în mai multe file, acestea au grijă una de alta: dacă o altă filă rulează deja o versiune mai nouă, o notă din partea de jos a filei vechi te roagă să o reîncarci. Iar dacă același proiect este deschis în două file, ambele te avertizează, deoarece salvează automat și s-ar suprascrie reciproc. Dacă deschizi layerling într-o filă în plus, în timp ce una este deja deschisă, fila nouă sugerează să continui în cea veche și se oferă să se închidă singură. Dacă vrei două file intenționat, de exemplu pentru două proiecte alăturate, fă clic acolo pe {{ui:tabs.keepHere}}. Acest ghid se deschide și el într-o filă proprie: cât timp layerling este deschis alături, butonul lui din dreapta sus scrie „Înapoi la editor” și închide ghidul, în loc să deschidă editorul a doua oară.

## Limba și aspectul

Alegi limba în dreapta sus, din lista de limbi. Schema de culori de alături oferă {{ui:theme.short.system}} (urmează sistemul de operare), {{ui:theme.short.light}}, {{ui:theme.short.silver}}, {{ui:theme.short.dark}} și {{ui:theme.short.graphite}}, un gri închis neutru.

Dacă ai nevoie doar de câteva, {{ui:common.languageChoose}} de la finalul listei păstrează doar limbile bifate; {{ui:common.languageShowAll}} le readuce pe toate.

## Rularea pe cont propriu

layerling este software liber (AGPL-3.0) și poate fi rulat pe propriul calculator sau server, de exemplu într-un atelier, un club sau o școală. Există mai multe modalități, descrise în [README de pe GitHub](https://github.com/henmedia/layerling/blob/main/README.md#getting-started):

- **Pornirea rapidă pe Windows:** O singură linie în PowerShell instalează totul și pune o scurtătură pe desktop. Când layerling rulează deja, un alt dublu clic nu pornește un al doilea server, ci doar deschide pagina.
- **Docker:** Pentru dispozitive NAS și servere de acasă, fără a fi nevoie de Node.js instalat. Fiecare versiune apare ca imagine gata făcută `henmedia/layerling` pe Docker Hub (și `ghcr.io/henmedia/layerling`) pentru amd64 și arm64; `docker run -d -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails henmedia/layerling:latest` o pornește, iar pe un NAS o cauți în registrul managerului de containere. Volumul `layerling-thumbnails` păstrează imaginile de previzualizare ale paginii de start pe durata unei actualizări; fără el lipsesc de fiecare dată când containerul este creat din nou, până când deschizi proiectul.
- **Export static:** Rezultatul sunt fișiere simple pe care le poate servi orice server web. Ele trebuie să se afle la rădăcina unei adrese (`https://layerling.example.com/` sau `http://192.168.0.5:8080/`), nu într-un subdosar și nu deschise de pe disc; README-ul conține pașii. Cu un dosar `store` cu drept de scriere lângă `index.html` și PHP pe server, devine și spațiul de stocare comun pentru proiecte.

Puntea MCP pentru asistenții AI există doar în serverul de dezvoltare sau într-o copie găzduită de tine, care o activează, vezi [Construiește cu o AI](chapter:ai-with-mcp).

## Folosirea layerling în școli și la clasă

layerling nu are nevoie de cont și nici de înregistrare, astfel încât o clasă poate începe imediat în browser sau în aplicația instalată offline. Codurile de clasă integrate, conturile de elev sau listele de bifare a tutorialelor nu fac intenționat parte din layerling, însă setările și opțiunile sale de server acoperă configurațiile obișnuite dintr-o sală de clasă:

- **Comenzi familiare și o bară de instrumente concentrată:** {{ui:workspace.classicLook}} configurează planul de lucru alb, grila milimetrică, liniile muchiilor și lumina de sus cunoscute din Tinkercad, iar {{ui:workspace.selectBeforeMoving}} previne tragerile accidentale. Pentru clasele mai mici, {{ui:workspace.simpleMode}} (un link terminat în `?mode=simple` sau `LAYERLING_SIMPLE_MODE=always` pe un server) restrânge panglica și biblioteca de forme la instrumentele de bază, mărește butoanele și elimină linkurile externe de pe pagina de start. Pe un server găzduit propriu, `LAYERLING_EDITOR_PROFILE` poate adapta instrumentele individuale din panglică și valorile implicite pentru fiecare clasă.
- **Proiecte de pornire și instrucțiuni pentru lecție:** Un fișier `.lyl` poartă nu doar corpurile 3D și istoricul lor, ci și [note](chapter:measuring-and-notes) fixate pe planul de lucru sau pe piese și [{{ui:editor.attachments}}](chapter:files-and-saving) (fișe de lucru ca `.md`, `.txt`, imagini sau PDF). Distribuie un fișier `.lyl` parțial de pornire pe care elevii să îl deschidă sau pune-l într-un dosar partajat pe server, de unde elevii aleg {{ui:dashboard.openCopy}}, astfel încât fiecare să lucreze în propria copie fără a modifica șablonul.
- **Stocare centralizată într-o rețea școlară sau pe un server:** Pe calculatoarele partajate din laborator, unde stocarea browserului se resetează sau elevii își schimbă locurile, rulează layerling cu `LAYERLING_SHARED_PROJECTS_DIR` și `LAYERLING_NEW_DESIGNS_ON_SERVER=always` (vezi [`docs/docker`](https://github.com/henmedia/layerling/blob/main/docs/docker/README.md)), astfel încât {{ui:dashboard.newOnServer}} să rămână blocat activ și fiecare proiect să fie salvat ca fișier `.lyl` pe server.
- **Dosare separate pentru fiecare elev și verificare de către profesor:** Într-o rețea locală de încredere din clasă, subdosarele pe clase sau pe elevi din dosarul partajat de pe server îi permit profesorului să deschidă orice proiect direct din pagina de start atunci când cineva are nevoie de ajutor. Acolo unde elevii trebuie să se autentifice și să își vadă doar propriile fișiere, pune un reverse proxy cu autentificare (HTTP Basic Auth sau SSO școlar precum Authelia, oauth2-proxy ori Cloudflare Access) în fața layerling și setează `LAYERLING_USER_HEADER`: fiecare elev primește un dosar izolat `.users/<user>/`, în timp ce profesorul poate inspecta, copia fișiere în el sau deschide orice fișier `.users/<user>/*.lyl` din directorul de pe server.
- **Acces pentru profesori:** Pune în `LAYERLING_TEACHERS` numele de autentificare ale profesorilor, separate prin virgule (de exemplu `LAYERLING_TEACHERS=profesor@scoala.ro`). Fila serverului lor arată atunci un dosar {{ui:shared.studentsFolder}} cu dosarele tuturor elevilor, doar pentru citire: deschiderea proiectului unui elev face o copie în dosarul propriu al profesorului, iar fișierul elevului rămâne cum este.
- **Un instrument de clasă gata făcut:** [classling](https://github.com/ProggroP/classling) este un proiect independent (AGPL-3.0), nu face parte din layerling și nu l-am testat noi. Profesorii creează clase cu un cod, elevii se conectează cu codul clasei și o poreclă, fără e-mail, iar profesorii împart proiecte de pornire și văd munca tuturor. Rulează pe un hosting PHP obișnuit în fața exportului layerling nemodificat și folosește `LAYERLING_USER_HEADER` și `LAYERLING_TEACHERS`.

## Ajutor și feedback

- În editor, zona {{ui:editor.group.help}} conține {{ui:editor.guide}} cu cele mai importante mișcări și prezentarea generală a [comenzilor rapide de la tastatură](chapter:shortcuts). Fiecare secțiune a ghidului rapid are un semn de întrebare care duce la capitolul corespunzător de aici. În partea de sus a ghidului rapid, {{ui:guide.fullGuide}} deschide acest ghid; îl găsește și căutarea de comenzi ([[Ctrl]]+[[K]]).

![Ghidul rapid din editor. Videoclipurile altora sunt listate în partea de sus, iar fiecare secțiune are un semn de întrebare.](shot:quick-guide)

- Întrebările, dorințele și rapoartele de erori sunt binevenite pe [forum](https://forum.drucktipps3d.de/forum/board/127-layerling/) și pe [GitHub](https://github.com/henmedia/layerling/discussions).
- Ce s-a schimbat în ce versiune se află în notele de lansare, pe care le găsești în partea de jos a paginii de start și a editorului.
