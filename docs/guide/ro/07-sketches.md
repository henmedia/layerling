---
title: "Schițe: de la contur la corp"
summary: Desenează un contur plat, rotunjește-i sau teșește-i colțurile și trage-l sau rotește-l până devine un corp.
---

Nu orice se poate construi din forme de bază. Pentru piese cu un contur propriu, cum ar fi un suport, un profil de dinte sau o vază, desenezi mai întâi **conturul** și apoi creezi din el un corp. Pentru asta există modul schiță.

## Pornirea unei schițe

Sus, comută de la {{ui:editor.modeGeometry}} la {{ui:editor.modeSketch}}. În grupul {{ui:sketch.group.create}} al benzii de unelte, trei butoane stau unul lângă altul, după ce ar trebui să devină conturul:

- **{{ui:sketch.extrude}}:** Conturul este tras în sus, ca o tăietoare de biscuiți.
- **{{ui:sketch.revolve}}:** Conturul este rotit în jurul unei axe, ca pe un strung. Rezultă vaze, căni, conuri și tot ce este rotund.
- **{{ui:sketch.sweep}}:** Conturul este tras de-a lungul unui traseu: un canal de cabluri care face un colț, o conductă, un inel în jurul unei forme. Vezi mai jos Baleierea de-a lungul unui traseu.

Editorul afișează apoi o coală cu o grilă. Aceasta este suprafața ta de desen.

Schița se află pe planul de lucru. Ca să desenezi pe o față a unui corp, de exemplu pentru un contur care trebuie să înceapă mai sus, așază mai întâi planul de lucru pe acea față cu [[W]] (vezi [Vizualizare și plan de lucru](chapter:view-and-workplane)), apoi pornește schița.

## Desenarea

Banda de unelte din modul schiță este împărțită în zone. Mai jos, fiecare unealtă are o fișă proprie: ce faci, un pas pe rând, și după o săgeată ce se întâmplă apoi. Tasta din dreapta fișei alege unealta.

### Unelte de desen

::: icon=line {{ui:sketch.line}} | [[1]]
= Desenează linii drepte din punct în punct.
Fă clic pe puncte unul după altul.
Ține apăsat [[Shift]] ca să fixezi noua linie în pași de 15°, inclusiv orizontal și vertical.
O apăsare pe [[X]] sau [[Y]] ține în schimb linia exact orizontală sau verticală până dai clic; o linie punctată și un mesaj sus arată asta, iar aceeași tastă din nou o eliberează.
În timp ce desenezi, rotița mouse-ului face zoom. Ține apăsat [[Z]] în timp ce o rotești ca să faci în schimb linia puțin mai lungă sau mai scurtă: 0,01 mm pe treaptă, 0,1 mm împreună cu [[Shift]].
=> Lungimea și unghiul noii linii apar lângă cursor.
Pentru a tasta cât de lungă să fie, vezi [Linii prin numere](#lines-by-numbers).
> Un punct pe care faci clic ajunge pe grila de fixare setată la {{ui:inspector.snapGrid}}, dacă nu se fixează la un colț sau la un mijloc din apropiere. Cu [[Shift]] apăsat, pasul de 15° are prioritate: lungimea merge tot în pași de grilă, dar capătul poate cădea între liniile grilei.
:::

::: icon=arc {{ui:sketch.arc}} | [[2]]
= Desenează un arc de cerc prin trei puncte.
Fă clic pe cele două capete ale arcului.
Fă clic pe un al treilea punct prin care trece arcul.
=> Până la al treilea clic, o previzualizare urmărește cursorul; după acest clic, mesajul indică raza.
=> Un capăt pe care faci clic peste un punct existent se unește cu el, deci un arc poate închide un contur.
[[Esc]] renunță la punctele pe care ai făcut clic până acum; un al doilea [[Esc]] revine la {{ui:sketch.select}}.
> Odată desenat, arcul este geometrie obișnuită, alcătuită din puncte și curbe: mută-l, taie-l sau șterge-l ca pe orice altă linie.
:::

::: icon=bezier {{ui:sketch.bezier}} | [[3]]
= Desenează curbe Bézier cu mânere pe care le tragi la fiecare punct.
Fă clic pe un punct și trage în direcția în care linia să continue, ca la unealta stilou din Illustrator sau Inkscape.
=> Cu cât tragi mai departe, cu atât se curbează mai mult.
=> Porțiunea până la noul punct se curbează odată cu tragerea, așa că vezi ce obții.
=> După ce dai drumul, linia punctată spre cursor se curbează și ea: arată următoarea porțiune așa cum ar desena-o un clic.
> Vii din Tinkercad și vrei doar să faci clic pe puncte? Folosește {{ui:sketch.smooth}}.
> Prima porțiune se curbează la început doar dacă tragi și la primul punct. Dacă faci doar clic, linia pleacă dreaptă din acel punct; ca s-o curbezi mai târziu, selectează punctul cu {{ui:sketch.select}} și trage de mânerul lui.
> Un punct pe care faci doar clic nu trage nimic: între două puncte cu clic, linia rămâne dreaptă, ca în Tinkercad. Mânerele lui sunt totuși afișate, așa că o poți curba mai târziu.
> Cu {{ui:sketch.bezierSplit}} ([[8]]) pornit în grupul de desen, punctele Bézier noi trase primesc din start mânere separate: în timp ce tragi ambele ies simetric ca de obicei, apoi fiecare parte se reglează separat, iar layerling reține comutatorul.
:::

::: icon=smooth {{ui:sketch.smooth}} | [[4]]
= Trasează o curbă lină prin punctele pe care dai clic.
Fă clic pe puncte unul după altul.
=> Trasează un traseu fluent prin punctele pe care faci clic.
> La cele două capete ale unei linii deschise, curba merge direct spre punctul următor, așa că prima și ultima porțiune se curbează mai puțin decât celelalte. Ca s-o curbezi mai mult, selectează punctul ei final cu {{ui:sketch.select}} și trage de mânerul lui. Într-un contur închis, toate punctele se curbează la fel.
:::

::: Închiderea sau încheierea unei linii
Ca să închizi conturul, fă clic din nou pe primul punct la sfârșit.
Ca să încheii lanțul de linii fără a închide conturul, fă clic dreapta fără a mișca cursorul sau fă dublu clic pe ultimul punct.
Și [[Esc]] încheie lanțul, iar instrumentul rămâne activ pentru linia următoare; un al doilea [[Esc]] revine la {{ui:sketch.select}}.
Dacă treci la {{ui:sketch.line}}, {{ui:sketch.bezier}} sau {{ui:sketch.smooth}} în mijlocul unui lanț, linia continuă din ultimul ei punct.
=> Un corp rezultă doar dintr-un contur **închis**.
:::

::: icon=freehand {{ui:sketch.freehand}} | [[5]]
= Desenează linii cu mâna liberă care devin puncte și curbe editabile.
Desenează cu stiloul, cu degetul sau cu mouse-ul, ca pe hârtie.
=> Când îl ridici, linia devine puncte obișnuite: un colț acolo unde a virat brusc, puncte netede între ele, doar cât are nevoie forma, astfel încât fiecare să poată fi trasă ulterior.
Mărește pentru detalii fine: cu cât te uiți mai de aproape, cu atât linia urmează mai fidel mâna ta.
=> O linie care se termină unde a început se închide într-un contur care poate deveni un corp; una deschisă rămâne o linie, pentru {{ui:sketch.stroke}} sau ca traseu de-a lungul căruia să baleiezi.
Începe pe linii sau pe o imagine șablon ca să copiezi o imagine de mână.
Începe sau termină un traseu la un capăt deschis ca să continui acea linie, astfel încât o formă să poată fi desenată din mai multe trasee.
> Traseul nu respectă grila de fixare, ca să urmeze mâna ta. Un punct pe care îl tragi apoi se fixează totuși pe ea, dacă {{ui:inspector.snapGrid}} nu este dezactivat.
:::

> Cât timp nu se desenează nicio linie, [[1]] până la [[5]] aleg o unealtă de desen, iar [[6]] până la [[8]] pornesc și opresc {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} și {{ui:sketch.bezierSplit}}; cât timp se desenează o linie, cifrele îi tastează lungimea (vezi mai jos). Cu {{ui:sketch.select}} și linii sau puncte selectate, [[1]] până la [[3]] le modifică în schimb: [[1]] face liniile drepte și punctele colțuri, [[2]] transformă liniile în curbe, iar [[3]] face punctele netede. [[8]] separă mânerele punctelor netede selectate. Fără nimic selectat, ele aleg unealta ca înainte.

> În timp ce o linie, o curbă sau un arc este în curs de desenare, tastele săgeți mută următorul punct cu un pas de grilă ([[Shift]] pentru un pas mai mare, [[Alt]] pentru un pas fin), afișând previzualizarea, lungimea și unghiul ca de obicei; [[Enter]] plasează punctul acolo, iar mișcarea mouse-ului redă controlul indicatorului.

### Forme

::: {{ui:sketch.addShape}}
= Plasează un contur gata făcut, precum dreptunghi, cerc, poligon sau stea.
Alege un contur gata făcut: {{ui:sketch.rectangle}}, {{ui:sketch.circle}}, {{ui:sketch.ellipse}}, {{ui:sketch.halfCircle}}, {{ui:sketch.pieSlice}}, {{ui:sketch.boltCircle}} (un disc cu găuri), {{ui:sketch.triangle}}, {{ui:sketch.hexagon}}, un {{ui:sketch.polygon}} sau o {{ui:sketch.star}}.
Fă clic pe el ca să-l porți cu indicatorul și fă clic unde vrei să-l așezi (cu {{ui:workspace.cruise}} oprit, ajunge în originea schiței; [[Esc]] anulează), sau trage-l din meniu unde vrei. Forma nouă rămâne selectată imediat.
În partea de jos a meniului, {{ui:sketch.polygonSides}} stabilește numărul de laturi ale poligonului și de vârfuri ale stelei, iar {{ui:sketch.starInner}} cât de adânc ajung văile stelei spre mijloc (10 până la 90 la sută din raza exterioară).
=> Ambele se aplică următoarei forme pe care o adaugi.
=> Ca orice formă de schiță, ele sunt apoi puncte de colț obișnuite, așa că le poți muta, rotunji sau teși una câte una.
> Dreptunghiul pornește cu lățimea și adâncimea setate pentru cutie la {{ui:workspace.shapeDefaults}} în setări, cercul și elipsa cu lățimea cilindrului de acolo; fără o valoare implicită proprie, și pentru celelalte forme, pornesc cu 20 mm în diametru.
:::

::: {{ui:sketch.importSvg}}
= Importă un fișier SVG ca linii și curbe de schiță la dimensiunea reală.
Adu un fișier SVG direct în schiță ca linii și curbe Bézier din grupul {{ui:sketch.group.draw}} — funcționează atât contururile închise, cât și traseele deschise, la dimensiunea din fișier. Dacă fișierul își declară dimensiunea paginii în milimetri, centimetri, inchi sau puncte (`width="14.9906mm"`), cum fac exporturile din CorelDRAW, Illustrator sau Inkscape, primești exact acea dimensiune, oricât de fină ar fi grila de coordonate a fișierului; un fișier fără o astfel de dimensiune este citit cu o unitate drept un milimetru.
Alege {{ui:sketch.importSvgConstruction}} pentru a importa toate liniile ca linii de construcție într-un singur pas, gata de folosit ca traiectorie de extrudare pe traseu.
=> Liniile importate rămân selectate ca să le poți muta, redimensiona sau așeza imediat, iar [[Ctrl]]+[[Z]] anulează tot importul într-un singur pas.
:::

::: Contururi suprapuse
Împinge două contururi închise unul peste altul.
=> Rămân două corpuri, care se îmbină în editorul 3D; suprapunerea nu este o gaură.
=> Mutarea nu unește liniile acolo unde se încrucișează, așa că poți depărta din nou formele.
Desenează în schimb o linie peste altele, iar layerling pune un punct la fiecare intersecție.
> O gaură rezultă doar dintr-un contur aflat în întregime în interiorul altuia.
:::

### Selectare și modificare

::: icon=select {{ui:sketch.select}}
= Selectează, mută, redimensionează și rotește puncte, linii și contururi.
Fă clic pe un punct sau pe o linie și trage-l ca să-l muți.
Fă clic în interiorul unui contur închis ca să selectezi întregul contur; în interiorul unei găuri, alege gaura.
=> Îl poți trage sau redimensiona imediat.
Ține apăsat [[Shift]] și fă clic ca să adaugi un punct, o linie sau un contur închis la selecție sau să-l scoți din nou, astfel încât să poți muta mai multe împreună.
Trage un chenar peste spațiul gol ca să selectezi tot ce se află în el; ține apăsat [[Shift]] în timp ce tragi ca să adaugi la selecție.
Trage o linie ca să o muți de cele două capete ale ei sau, dacă face parte dintr-o selecție, de toată selecția.
Tastele săgeată mută selecția cu un pas de grilă, iar [[Shift]] împreună cu ele cu un pas mai mare.
Ține apăsat [[Shift]] în timp ce tragi ca să menții mutarea pe o singură axă.
Apasă scurt [[X]] sau [[Y]] în timp ce tragi ca să ții mutarea pe acea axă până dai drumul; aceeași tastă din nou o eliberează.
Rotește rotița mouse-ului în timp ce tragi ca să duci elementul un pas mai departe în direcția tragerii; ce adaugă rotița rămâne până când eliberezi.
:::

::: Cadrul din jurul selecției
Trage de un mâner de colț ca să modifici lățimea și înălțimea împreună; ține apăsat [[Shift]] ca să păstrezi proporțiile și [[Alt]] ca să redimensionezi în jurul centrului (combinabil cu [[Shift]]).
Trage de un mâner lateral ca să modifici o singură direcție (cu [[Alt]], simetric în jurul centrului).
Fă clic pe pastila de lățime sau de înălțime ca să tastezi o nouă dimensiune, și ca sumă („60+12,5”) sau în procente („150%”).
Trage săgețile curbe din afara colțurilor ca să rotești întreaga selecție în jurul mijlocului ei.
=> Numărul de deasupra cursorului arată unghiul; cu [[Shift]] apăsat, se mișcă în pași de 15°.
=> În timp ce rotești, apare un inel: cu cursorul în interiorul lui, rotirea se fixează la 22,5°, în afara lui merge în grade întregi, indiferent de grilă.
[[R]] rotește un contur închis întreg cu 45° la fiecare apăsare.
Rotește rotița mouse-ului în timp ce ții un mâner ca să faci selecția cu un pas mai mare sau mai mică ori s-o rotești cu un pas în plus. La rotire, o treaptă înseamnă 0,1°, sau 0,01° cu [[Ctrl]], așa că merg și fracțiuni de grad.
:::

::: Bara de deasupra schiței
{{ui:sketch.keepProportions}} păstrează proporțiile fără [[Shift]]: colțurile și laturile se întind apoi în ambele direcții la fel, iar o lățime sau o înălțime tastată modifică și cealaltă dimensiune.
=> layerling reține comutatorul.
Câmpurile X și Y arată unde se află mijlocul selecției, în unitatea spațiului de lucru, față de originea schiței. Tastează o valoare ca să-l muți acolo, de exemplu pentru o gaură aflată exact la 12 mm de mijloc. Y crește în sus, ca în editorul 3D.
Cu două sau mai multe contururi selectate, bara le aliniază: stânga, centru sau dreapta, și sus, centru sau jos, pe cadrul din jurul tuturor.
=> Fiecare contur se mută ca întreg și își păstrează forma; centrate pe ambele direcții, două cercuri devin un inel.
:::

::: Blocarea unui contur | [[Ctrl]]+[[L]]
Fă clic pe {{ui:sketch.lockOutline}} în bară ca să blochezi conturul selectat, ca un corp blocat din editorul 3D.
=> Nu mai poate fi mutat, redimensionat, rotit sau modificat. Liniile lui devin mai palide, punctele gri, iar mânerele cadrului devin gri și nu mai răspund.
=> Liniile pot începe în continuare din colțurile lui.
=> Când conturile sunt aliniate, cel blocat rămâne pe loc, iar celelalte se aliniază după el.
Ca să-l deblochezi, fă clic pe lăcătul din colțul lui cât timp este selectat sau fă clic pe {{ui:sketch.unlockOutline}}.
:::

::: icon=refine {{ui:sketch.refine}}
= Adaugă puncte pe o linie sau le elimină păstrând conturul închis.
Fă clic pe o porțiune ca să adaugi un punct.
=> Unealta rămâne selectată, așa că poți adăuga mai multe puncte unul după altul.
Cu {{ui:sketch.select}}, un dublu clic pe o linie adaugă și el un punct acolo.
Fă clic pe un punct ca să-l elimini.
=> layerling unește cei doi vecini ai lui, așa că conturul rămâne închis.
=> La o intersecție, cum ar fi acolo unde o linie taie un cerc, laturile care merg drept mai departe sunt unite: arc cu arc, linie cu linie, iar cercul rămâne rotund.
:::

::: icon=erase {{ui:sketch.erase}}
= Elimină puncte, linii sau bucăți de arc pe care dai clic sau tragi.
Fă clic pe un punct sau pe o linie ca să o elimini.
Trage o fereastră peste mai multe ca să elimini tot ce se află în ea.
Cu ceva selectat, butonul șterge selecția.
Ca să scapi doar de o bucată dintr-un cerc, de exemplu pentru un colț rotunjit, fă clic exact pe acea bucată de arc dintre două puncte.
=> Restul rămâne.
:::

::: Închiderea unui gol
Trage un capăt deschis peste celălalt, de exemplu după ce ai șters o latură a unui hexagon.
=> Se fixează acolo și cele două devin un singur punct, deci conturul este din nou închis.
:::

::: icon=image {{ui:sketch.addImage}}
= Plasează o imagine șablon sub schiță pentru a o copia.
Pune o imagine șablon sub schiță ca s-o copiezi, vezi [O imagine ca șablon](#a-picture-as-template).
:::

### Clipboard și istoric

::: Copiere, lipire, duplicare, ștergere
{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}}, {{ui:editor.tool.duplicate}} și {{ui:editor.tool.delete}} lucrează cu punctele, liniile și imaginile selectate, ca în editorul 3D; [[Ctrl]]+[[X]] taie.
=> Geometria lipită și cea duplicată ajunge lângă original, la cel puțin 10 mm distanță, în pași întregi ai grilei de fixare, într-un loc liber unde nu atinge nicio linie existentă, așa că nu se unește niciodată cu ce se află deja acolo.
=> Rămâne selectată, așa că o poți trage direct la locul ei.
=> Ca să pui o copie unde vrei, selectează mai multe părți (sau o imagine șablon), ține apăsat [[Alt]] ([[Option]] pe Mac) și trage una dintre liniile lor, interiorul cadrului sau imaginea. O singură linie selectată se curbează în schimb la această tragere.
=> Dacă apeși apoi [[Ctrl]]+[[D]], copia următoare merge mai departe cu aceeași deplasare, ca în editorul 3D: o tragere și câteva apăsări fac un rând întreg. La fel este și cu o copie pe care ai mutat-o după duplicare. Astfel de copii pot și să atingă sau să traverseze alte linii. De îndată ce selectezi altceva sau rotești ori redimensionezi copia, următoarea ajunge din nou într-un loc liber.
{{ui:sketch.undo}} și {{ui:sketch.redo}} fac un pas înapoi și din nou înainte.
:::

### Note

::: {{ui:editor.tool.note}} | [[N]]
Fă clic pe {{ui:editor.tool.note}} sub {{ui:sketch.viewControls}}, apoi fă clic unde să fie nota: oriunde, și pe o linie.
Trage acul ca să muți nota; un clic pe ac strânge fișa.
=> Notele unei schițe aparțin corpului ei: în vizualizarea 3D ele stau deasupra unui corp extrudat sau baleiat și pe profilul desenat al unuia rotit, și se mută odată cu el.
=> Deschiderea din nou a schiței arată toate notele corpului, și pe cele plasate în 3D.
{{ui:sketch.undo}} anulează o notă ca pe o linie, iar {{ui:sketch.cancel}} renunță la ce s-a modificat în note.
> Mai multe în capitolul [Măsurare și note](chapter:measuring-and-notes).
:::

### Vizualizare și cote

::: Mutarea vizualizării
Deplasează cu butonul din mijloc al mouse-ului sau cu [[Shift]] ori [[Ctrl]] plus butonul drept al mouse-ului, ca în editorul 3D. Vederea se deplasează și dacă trageți cu butonul stâng ținând apăsată tasta [[Ctrl]].
Fără buton de mijloc la mouse, de exemplu pe touchpad-ul unui laptop, {{ui:camera.showScrollbars}} din {{ui:camera.controls}} dă schiței aceleași două bare de derulare ca editorul 3D: una pe margine jos, una pe marginea din dreapta.
Fără nimic selectat, [[Ctrl]] și tastele săgeată o glisează și ele: o zecime din vizualizare la o apăsare, jumătate cu [[Shift]] în plus; schița se mișcă în direcția în care arată ele.
[[Home]] arată din nou întregul plan de lucru, [[F]] mărește la selecție (fără nimic selectat face același lucru ca [[Home]]), iar [[+]] și [[−]] măresc și micșorează, ca în editorul 3D.
Fără nimic selectat, fă dublu clic pe un loc gol ca să-l glisezi în mijlocul vizualizării.
> {{ui:workspace.doubleClickCentersView}} din setări dezactivează dublul clic.
:::

= {{ui:sketch.showMeasurements}} ascunde și afișează lungimile liniilor, unghiurile și coordonatele punctelor din schiță.

::: Cote
Fă clic pe o linie sau pe un punct.
=> Schița arată lungimea liniei sau, pentru un punct, lungimile liniilor care se întâlnesc acolo.
{{ui:sketch.showMeasurements}} din bara de vizualizare din stânga ascunde și arată aceste cote când te încurcă, de exemplu în timp ce modelezi curbe. Cu cursorul oprit pe un punct, o mică etichetă de lângă el arată X și Y ale punctului, în unitatea spațiului de lucru, față de originea schiței, și îl urmează cât timp este tras; butonul ascunde și această etichetă.
{{ui:camera.tapeTools}} din bara de vizualizare din stânga măsoară distanța dintre două puncte; funcționează în continuare cu cotele ascunse.
:::

![Un contur în formă de L. La punctul de colț selectat, sus în stânga, sunt afișate în milimetri lungimile celor două linii și, în grade, unghiul dintre ele.](shot:sketch-outline)

::: Tastarea unei lungimi
Fă clic pe pastila de cotă a unei linii drepte și tastează lungimea.
[[Enter]] o aplică, [[Esc]] o anulează.
=> Linia își păstrează direcția, punctul ei de început rămâne unde este, iar liniile de la celălalt capăt o urmează. Cu un punct final selectat, se mută acela.
[[Alt]]+[[Enter]] prelungește în schimb linia în ambele părți în jurul mijlocului ei.
=> La curbe, pastila arată doar lungimea.
:::

## Linii prin numere

După ce ai stabilit primul punct cu {{ui:sketch.line}} sau {{ui:sketch.smooth}}, tastează pur și simplu un număr: se deschid două câmpuri lângă linie, {{ui:sketch.typedLength}} în unitatea spațiului de lucru și {{ui:sketch.typedAngle}} în grade. [[<]] sau [[Tab]] trece la unghi, așa că „50<30” dă o linie de 50 mm lungime la 30°, ca în AutoCAD. [[Enter]] stabilește punctul și poți tasta imediat următoarea linie; [[Esc]] închide câmpurile fără a încheia lanțul de linii.

Unghiul se măsoară în sens trigonometric (invers acelor de ceasornic) de la dreapta: 0° spre dreapta, 90° în sus, 180° spre stânga, 270° în jos. Lasă-l gol și linia urmează cursorul, așa că dai doar lungimea și arăți direcția cu mouse-ul. Sume ca „40+12,5” merg în ambele câmpuri. Dacă punctul ar ajunge prea departe în afara plăcii, câmpul spune asta și așteaptă o altă valoare.

## Curbarea unei laturi drepte

Selectează o linie dreaptă și fă clic pe {{ui:sketch.curveLine}} în bara care apare: latura se bombează într-o curbă, ca în Tinkercad, și își arată cele două mânere. Trage de ele ca să modelezi curba; cu cât mânerul stă mai departe, cu atât curbura este mai puternică. Sub cursor, un mâner devine portocaliu și prinde și un clic chiar lângă el, așa că o imagine șablon aflată dedesubt nu se mută din greșeală. {{ui:sketch.straightenLine}} face latura din nou dreaptă. Un punct selectat poate fi rotunjit cu {{ui:sketch.smooth}}: primește mânere proprii, iar liniile de lângă el devin curbe. Cu trei sau mai multe puncte selectate, {{ui:sketch.curveThroughPoints}} din bară trasează o singură curbă fluentă de la primul la ultimul, prin fiecare punct dintre ele, așa cum o desenează unealta {{ui:sketch.smooth}}; liniile de dincolo de cele două capete rămân neschimbate. Alte programe numesc asta „Fit curve” sau „Fit point spline”. Cele două diferă: {{ui:sketch.curveLine}} curbează fiecare latură selectată separat și păstrează colțurile dintre ele, pentru un arc pe o latură; {{ui:sketch.curveThroughPoints}} trece o singură curbă prin puncte, fără colțuri rămase, pentru netezirea unei muchii zimțate copiate. Fă clic pe un mâner și se luminează: tastele săgeată îl mută apoi cu un pas de grilă, cu [[Shift]] cu un pas mai mare, așa că poți stabili o curbă cu precizie. {{ui:sketch.flipCurve}} mută bombarea unei laturi curbe pe cealaltă parte a dreptei dintre capetele ei, când se bombează în direcția greșită. {{ui:sketch.splitHandles}} din bară separă mânerele unui punct curb selectat sau ale mai multor puncte și linii selectate odată, într-un singur pas de anulare, fără a schimba forma; colțurile ascuțite fără mânere și punctele blocate rămân neschimbate.

Un punct își arată felul prin formă: un **cerc** este un punct neted, un **pătrat** este un punct ale cărui mânere se mișcă separat (mânere divizate), un **romb** este un colț fără mânere.

Cu {{ui:sketch.select}}, [[Alt]] și un clic pe un punct transformă un colț în punct neted, iar un punct neted sau separat din nou în colț. Țineți [[Alt]] apăsat când prindeți un mâner: cele două mânere se separă și se mișcă doar acea parte. [[8]] separă mânerele punctelor netede selectate.

Cu {{ui:sketch.select}}, ține [[Alt]] și trage oriunde de-a lungul unei linii pentru a îndoi direct o latură dreaptă într-o curbă sau a remodela o curbă cu previzualizare live; capetele rămân pe loc, iar mânerele se ajustează automat (punctele netede își păstrează mânerele opuse coliniare). Eliberarea salvează un singur pas de anulare, [[Esc]] anulează, iar tragerea simplă mută în continuare linia.

Valorile pot fi și tastate. Un punct selectat arată {{ui:sketch.selectionX}} și {{ui:sketch.selectionY}} în bară: unde se află, în unitatea spațiului de lucru, față de originea schiței, cu Y crescând în sus. Fă clic pe un mâner și bara arată în schimb {{ui:sketch.handleX}} și {{ui:sketch.handleY}}: unde se află mânerul față de propriul lui punct. Pe un punct neted, mânerul opus se rotește odată cu el. Dă mânerului corespunzător de pe cealaltă parte același Y și X cu semn opus, iar curba iese exact oglindită; {{ui:sketch.mirror}} oglindește o jumătate întreagă dintr-odată.

Ca să aliniezi două linii drepte, selectează-o pe cea care trebuie să se rotească și fă clic pe {{ui:sketch.makeParallel}} sau {{ui:sketch.makePerpendicular}} în bară, apoi fă clic pe cealaltă linie. Linia selectată se rotește în jurul unuia dintre capetele ei până devine paralelă sau perpendiculară pe cealaltă, oricare ar fi unghiul, și își păstrează lungimea; cealaltă linie rămâne unde este. Pe o latură dreaptă a unui contur închis, întreaga formă se rotește în jurul acelui capăt, păstrându-și forma, în afară de cazul în care cealaltă linie este o latură a aceleiași forme: atunci se rotește doar latura selectată. Unde cele două linii se întâlnesc într-un colț, se rotește în jurul acelui colț. Este un pas unic: nimic nu rămâne legat, așa că oricare dintre linii poate fi mutată ulterior.

![Latura de jos a conturului în formă de L, curbată, cu cele două mânere la capete.](shot:sketch-curve)

## Citirea și tastarea unghiurilor

Fă clic pe un punct de colț unde se întâlnesc **două linii drepte**: lângă lungimi, layerling arată **unghiul** dintre ele în grade, cu un mic arc. Pe un contur închis este unghiul din interiorul formei, deci o adâncitură se citește peste 180°. Fă clic pe valoare și tastează un unghi nou. Una dintre cele două linii se rotește atunci în jurul colțului și își păstrează lungimea, iar cealaltă rămâne unde este. Linia care se rotește este desenată punctat; [[Tab]] trece la cealaltă, [[Enter]] aplică și [[Esc]] anulează. Ce atârnă la capătul îndepărtat al liniei rotite merge odată cu ea.

Un punct blocat rămâne unde este, iar o valoare tastată lucrează în jurul lui: o lungime mută capătul liber al liniei, iar un unghi rotește linia al cărei capăt îndepărtat este liber. Și un singur punct poate fi blocat: selectează-l și apasă [[Ctrl]]+[[L]]. Astfel poți face un contur exact, colț după colț: blochezi un colț, tastezi lungimea și unghiul următoarei linii, blochezi capătul ei și continui.

Mutarea unui punct modifică trei unghiuri: la punctul însuși și la cele două colțuri vecine de la capetele îndepărtate ale liniilor lui. De aceea layerling le arată și pe aceste două, iar fiecare poate fi apăsat și tastat. Astfel poți seta, de exemplu, colțul din stânga jos la 75,5° în timp ce punctul din stânga sus, care se mută pentru el, este selectat. Poți calcula și aici, de exemplu „90-14,5”.

Un colț nu arată unghi acolo unde se întâlnește cu o curbă sau unde se întâlnesc mai mult de două linii. Butonul {{ui:sketch.showMeasurements}} din bara de vizualizare din stânga ascunde unghiul împreună cu lungimile.

## Rotunjirea sau teșirea colțurilor

= {{ui:sketch.chamferCorner}}: taie oblic un colț al conturului.
= {{ui:sketch.filletCorner}}: rotunjește un colț al conturului cu raza aleasă.

Fă clic pe un punct de colț și alege {{ui:sketch.filletCorner}} sau {{ui:sketch.chamferCorner}}. Apare un mic câmp pentru {{ui:sketch.filletRadius}} sau {{ui:sketch.chamferDistance}}. Introdu dimensiunea și confirmă cu bifa. Funcționează pentru colțuri dintre două linii drepte. Câmpul pornește cu ultima mărime folosită, separat pentru rotunjire și teșire, așa că următorul colț primește la fel cu un clic și [[Enter]].

Merg și mai multe colțuri deodată: selectează-le cu [[Shift]] și un clic pe fiecare sau trage un chenar în jurul lor, apoi alege {{ui:sketch.filletCorner}} sau {{ui:sketch.chamferCorner}} din bara care apare. Toate primesc aceeași rază sau distanță. Unde două colțuri selectate au o latură comună, fiecare ia cel mult 45 % din ea, așa că un dreptunghi rotunjit peste tot iese la fel în fiecare colț. Punctele care nu sunt un colț între două linii drepte sunt lăsate deoparte, iar mesajul spune câte. Un chenar în jurul unei forme întregi sau un clic în interiorul ei îi selectează colțurile și liniile împreună, iar bara oferă atunci {{ui:sketch.curveLine}} și {{ui:sketch.straightenLine}} pentru toate liniile selectate, alături de uneltele pentru colțuri.

![Colțul din stânga sus este rotunjit cu o rază de 12 mm.](shot:sketch-fillet)

## Oglindire

= Oglindește o copie a punctelor și liniilor selectate față de o axă verticală sau orizontală ori față de o linie dreaptă.

Selectează puncte și linii (clic, [[Shift]] și clic sau un chenar în jurul lor) și fă clic pe {{ui:sketch.mirror}} în bară. Apoi alege axa: {{ui:sketch.mirrorLeftRight}} oglindește față de axa verticală prin mijlocul plăcii, {{ui:sketch.mirrorTopBottom}} față de cea orizontală, iar {{ui:sketch.mirrorAcrossLine}} față de o linie dreaptă a schiței pe care faci clic apoi. Copia este adăugată pe cealaltă parte, iar originalul rămâne; nimic nu este legat, așa că poți modifica oricare separat. Punctele aflate pe axă sunt comune, așa că un contur pe jumătate, ale cărui capete stau pe axă, devine un singur contur închis: desenează jumătate dintr-un suport, selectează-o, oglindește-o și creează corpul. O linie de construcție face o axă bună. [[Esc]] anulează.

## Linii de construcție

O linie de construcție te ajută să plasezi puncte fără a deveni parte din corp. Este desenată punctat și nu contează niciodată ca contur: o poți trage oricât de departe dincolo de formă și corpul nu crește.

- Activează {{ui:sketch.construction}} ([[6]]) în grupul {{ui:sketch.group.draw}}. Liniile noi, și cele tastate prin măsurare, sunt atunci linii de construcție. Butonul revine la liniile normale.
- O linie pe care ai desenat-o deja devine linie de construcție când faci clic pe ea și alegi {{ui:sketch.makeConstruction}}. {{ui:sketch.makeSolid}} o face din nou linie normală. Funcționează și pentru mai multe linii selectate sau o formă întreagă selectată (trage un chenar sau apasă [[Ctrl]]+[[A]]): un singur clic convertește toate liniile selectate într-un singur pas. Dacă desenezi o linie normală de la un capăt la celălalt al unei linii de construcție, aceasta îi ia locul.
- Punctele noi se fixează acolo unde o linie de construcție se încrucișează cu altă linie, un inel albastru arată asta, și la capetele liniei de construcție. Așa pui un colț la mijloc, la o distanță fixă de o muchie sau la o intersecție, fără calcule.
- Punctele noi se fixează și la mijlocul fiecărei linii drepte a schiței, la centrul fiecărui cerc și colț rotunjit și la mijloacele laturilor unei cutii afișate dedesubt. Un punct care este tras ignoră mijlocul propriilor linii.
- O selecție pe care o tragi se fixează cu mijlocul ei și cu propriile puncte: ajung pe capetele, colțurile și mijloacele celorlalte linii, pe centrele cercurilor și ale altor contururi închise, unde se încrucișează liniile de construcție și pe colțurile unui corp aflat dedesubt; un inel albastru arată unde. O formă așezată sau trasă din {{ui:sketch.addShape}} ajunge cu mijlocul ei și pe aceste puncte. Ține apăsat [[Alt]] ca să rămâi doar pe grilă.
- {{ui:sketch.fromMiddle}} ([[7]]) din grupul {{ui:sketch.group.draw}} desenează o linie din mijlocul ei: fă clic mai întâi pe mijloc, apoi pe capăt, iar linia merge la aceeași lungime spre cealaltă parte. Mijlocul devine un punct de sine stătător. Fă clic din nou pe buton ca să desenezi linii normale.
- O linie de construcție nu taie conturul în bucăți acolo unde îl intersectează. La rotire, poate sta și în dreapta axei.

## Crearea unui corp din ea

Pentru o extrudare poți seta dinainte {{ui:sketch.extrudeHeight}} în bara de sus (implicit 10 mm; la editarea unui corp existent apare înălțimea lui actuală). Fă clic pe {{ui:sketch.finishSketch}}. Conturul stă ca un corp pe planul de lucru. În setările lui modifici înălțimea, culoarea și tot restul ca la orice altă formă. Când îl redimensionezi, layerling îl construiește din nou din schiță un moment mai târziu, iar schița crește odată cu el. Așadar rămâne un corp exact care acceptă teșituri și rotunjiri, iar data viitoare când îl editezi, schița are dimensiunea pe care o are corpul.
O schiță fără nimic în ea este pur și simplu închisă de {{ui:sketch.finishSketch}}, ca de {{ui:sketch.cancel}}. Dacă ai deschis schița unui corp și ai șters tot din ea, {{ui:sketch.finishSketch}} elimină corpul; Anulare îl readuce. Dacă conturul nu este închis, mesajul spune asta, iar capetele deschise sunt încercuite în roșu până modifici schița.

Mai multe contururi într-o singură schiță formează un singur corp; {{ui:editor.tool.ungroup}} sau {{ui:inspector.separateParts}} face câte un corp separat din fiecare contur. Este mai bine să faci asta înainte de rotunjirea muchiilor, ca fiecare piesă să își păstreze propria schiță.

Fiecare contur închis trebuie să fie clar de văzut. Unde trei sau mai multe linii se întâlnesc astfel încât asta nu mai este valabil, de exemplu două colțuri ale unui dreptunghi unite printr-un al doilea drum ocolitor, {{ui:sketch.finishSketch}} nu construiește nimic: acele puncte sunt încercuite în roșu până ștergi liniile de care nu ai nevoie acolo. Două contururi care au în comun un singur punct sunt în regulă. Liniile care nu fac parte din niciun contur închis, cum ar fi un capăt care iese în afară, nu sunt parte din corp, iar mesajul spune câte au fost. O latură fără lungime, rămasă prin tragerea unui punct peste vecinul lui, este eliminată.

= {{ui:sketch.showPartEdges}} comută între afișarea tuturor muchiilor celorlalte corpuri pe planul schiței, doar contururi pale sau ascunderea lor.

Dacă planul de lucru se află pe latura unui corp, desenezi așa cum privești acea latură: sus în schiță este sus și pe corpul finalizat. Conturul slab al corpului din vizualizarea schiței arată unde stă. Dacă planul de lucru taie un corp, vizualizarea schiței arată în schimb conturul acelei tăieturi, așa că un corp scobit apare ca un inel și poți alinia schița cu pereții lui. Un punct pe care îl pui sau îl tragi aproape de un colț al acestor contururi se fixează exact pe el; un mic inel albastru arată asta. Astfel preiei în schiță muchii ale altor corpuri, chiar dacă planul de lucru nu se află exact pe ele. Ca să copiezi în jurul lucrărilor existente, activează {{ui:sketch.showPartEdges}} (butonul cu straturi din butoanele de vizualizare din stânga): toate muchiile corpurilor sunt atunci desenate pe planul schiței, subțiri și șterse, ca și cum te-ai uita prin ele, indiferent la ce înălțime se află. Un plan în picioare, așezat de exemplu pe o față frontală, arată astfel vederea din față. Alegerea este păstrată în browser.
Butonul cu straturile din bara de vizualizare are trei stări: piesele cu toate muchiile lor, doar contururile lor palide sau lăsate complet deoparte, când doar te încurcă; pe piesele lăsate deoparte nu se face fixare. Un punct pe care îl desenezi sau îl tragi aproape de înălțimea sau de latura unui alt punct al schiței se aliniază cu el, iar o linie albastră punctată arată asta; [[Alt]] ține punctul doar pe grilă. Un clic în interiorul cadrului unei selecții, pe niciuna dintre liniile ei, eliberează selecția, așa că nu trebuie să micșorezi vizualizarea ca să găsești un loc gol.

![Conturul a devenit un corp. Colțul este rotunjit.](shot:sketch-result)

Cu {{ui:inspector.editSketch}} poți reveni oricând la schiță ca s-o modifici. Un dublu clic pe corp face același lucru, ca în Tinkercad (un corp blocat rămâne închis); {{ui:workspace.doubleClickOpensSketch}} din setări dezactivează asta. Dacă termini schița fără să schimbi nimic, corpul rămâne așa cum este. Altfel este construit din nou, cu muchii noi. Rotunjirile și teșiturile lui sunt puse din nou pe muchiile aflate acolo unde se aflau ale lor, atât timp cât noul corp are tot atâtea muchii ca vechiul: un punct mutat, o latură făcută mai lungă. Cu un colț în plus sau în minus, sunt omise, iar mesajul spune câte; o scobire, o decalare sau fețe șterse dispar întotdeauna, iar odată cu ele dispar și rotunjirile și teșiturile unui astfel de corp. Anularea readuce totul. Un corp pe care l-ai rotit sau mutat în editorul 3D se deschide unde stă pe placă, rotit așa cum îl vezi acolo și pe grila plăcii; doar un corp înclinat sau oglindit se deschide în propriul cadru.

O schiță cu mai multe contururi creează un singur corp, iar contururile care se suprapun se îmbină în el. Ca să ai fiecare contur separat, selectează corpul și fă clic pe {{ui:inspector.separateParts}}: fiecare contur exterior devine un corp de sine stătător, cu găurile care se află în el, și păstrează înălțimea, culoarea și locul corpului. Fiecare piesă are propria schiță de editat, cu liniile de construcție, așa că poți ridica sau coborî piesele una câte una și le poți uni sau tăia ulterior. Tratamentele de muchii blochează asta: corpul este atunci desfăcut ca plasă.

**Alt fel de corp din aceeași schiță:** insigna din partea de sus a schiței spune ce devine, {{ui:sketch.modeBadgeExtrude}}, {{ui:sketch.modeBadgeRevolve}} sau {{ui:sketch.modeBadgeSweep}}. Fă clic pe ea și alege alta, și în timp ce editezi un corp existent: un SVG importat, care vine extrudat, devine o vază sau un buton când îl comuți la {{ui:sketch.modeBadgeRevolve}}. Un contur care trece peste axă se mută la stânga până când marginea lui din dreapta se află pe axă, așa că jumătatea de secțiune transversală a unui SVG se rotește în jurul laturii ei drepte; [[Ctrl]]+[[Z]] anulează mutarea. Când termini, noul corp preia locul, numele și culoarea celui vechi, cu baza la aceeași înălțime. Tratamentele de muchii dispar.

### Rotirea

La rotire, desenezi jumătate din secțiunea transversală **în stânga axei** afișate în schiță. Lângă ea vezi o previzualizare 3D a rotirii. Arată imediat cum va arăta corpul. O poți roti, deplasa și mări cu mouse-ul; butonul mic din colțul ei din dreapta sus sau un dublu clic pe ea readuce vizualizarea inițială. Conturul trebuie să fie închis, sau construiești o linie deschisă ca traseu, vezi mai jos. La sfârșit fă clic pe {{ui:sketch.finishRevolve}}. Celelalte corpuri ale proiectului sunt afișate din față, în aceeași vizualizare ca profilul, cu axa în mijloc: desenează profilul lângă ele sau deasupra lor. Corpul stă unde l-ai desenat, iar linia orizontală prin mijlocul schiței este solul: un profil desenat deasupra ei dă un corp care stă mai sus, iar punctul lui cel mai de jos este baza corpului. Pentru o rază mai mare, mută profilul mai departe de axă, dincolo de marginea plăcii dacă e nevoie: placa crește odată cu schița, grila ei o urmează când dai drumul, iar butonul minus micșorează până încape totul.

Un corp rotit este un corp exact, ca unul extrudat: acceptă teșituri și rotunjiri și îl poți scobi, pentru o cană sau o vază. Un corp rotit cu un layerling mai vechi este o plasă; deschide {{ui:inspector.editSketch}} și termină-l din nou ca să-l faci exact. Un profil care trece peste axă nu poate fi construit exact și devine o plasă, ca înainte. Dacă scalezi un corp rotit în editorul 3D, de jur împrejur sau pe înălțime, schița lui preia noua mărime: profilul este scalat transversal pe axă și pe înălțime de la baza lui, astfel corpul rămâne atât de mare cât l-ai făcut când editezi din nou schița. O scalare pe care profilul nu o poate urma, de exemplu una ovală, se pierde când modifici schița și o termini; un mesaj spune asta când o deschizi.

**Fețe rotunde mai netede: {{ui:prop.revolveSmoothness}}.** Un corp rotit exact este tăiat în mici fațete plate pentru vizualizare, export și printare, iar pe un ghiveci mare ele pot apărea pe piesa printată. Selectează corpul și setează {{ui:prop.revolveSmoothness}} în panoul de proprietăți la {{ui:prop.revolveSmoothnessFine}} sau {{ui:prop.revolveSmoothnessExtraFine}}: fețele rotunde sunt tăiate mai fin, cu prețul unui număr mai mare de triunghiuri și al unui proiect mai lent. O spirală sau o rotire de tip plasă are în schimb {{ui:prop.sides}} pentru asta.

**Un singur fir continuu: {{ui:prop.pitch}}.** O rotire transformă conturul în inele închise. Selectează corpul rotit și dă-i un {{ui:prop.pitch}} peste 0 în panoul de proprietăți, distanța pe care o urcă la fiecare tură, iar conturul se înfășoară în schimb ca o spirală: un singur fir continuu, ca filamentul pe o bobină sau ca o bobină de sârmă. {{ui:prop.sweep}} devine atunci {{ui:prop.turns}}, până la 200; un număr negativ înfășoară spre stânga. Turele mai apropiate decât înălțimea conturului se topesc într-un singur corp, deci funcționează și un miez plin cu un pas fin. O spirală este construită ca plasă, așa că rotunjirea, teșirea și scobirea nu funcționează; ține {{ui:prop.sides}} mic la multe ture. Un pas de 0 produce din nou inele.

## Baleiere de-a lungul unui traseu

{{ui:sketch.sweep}} trage un contur de-a lungul unui traseu: un canal de cablu care face colț, o conductă, o apărătoare în jurul unei curele, un inel în jurul unui hexagon. Se află lângă {{ui:sketch.extrude}} și {{ui:sketch.revolve}} în grupul {{ui:sketch.group.create}}.

Desenezi două lucruri pe aceeași foaie:

- **Secțiunea transversală** ca un contur închis, ca de obicei. Desenează-o așa cum ai vedea-o privind de-a lungul traseului, de la începutul lui: perpendicular pe traseu sunt stânga și dreapta schiței, iar sus este sus pe corpul finit. O secțiune goală, un canal sau un tub, este un contur cu un altul în interior. Implicit, secțiunea este centrată pe traseu. Meniul de lângă insigna modului, din partea de sus, îți permite să pui în schimb muchia ei stângă sau dreaptă pe traseu ({{ui:sketch.sweepAnchorLeft}}, {{ui:sketch.sweepAnchorRight}}, văzute privind de-a lungul traseului), astfel încât o șină să poată sta pe o parte a liniei sau să urmeze muchia unei piese. Corpul stă pe planul schiței cu punctul cel mai de jos al secțiunii.

- **Traseul** ca {{ui:sketch.construction}}: pornește-l și desenează linii sau curbe, un singur lanț, deschis sau închis (un lanț închis dă un inel). Traseul se află plat în planul schiței.

![Schița pentru baleiere: secțiunea ca un contur închis, traseul ca o linie de construcție întreruptă.](shot:sweep-sketch)

Desenează secțiunea lângă capătul traseului de unde trebuie să înceapă; traseul începe de la capătul cel mai apropiat de ea. Apoi fă clic pe {{ui:sketch.finishSweep}}. Un colț format din bucăți drepte devine o îmbinare în unghi, o curbă rămâne netedă, iar secțiunea rămâne dreaptă pe tot parcursul. Corpul este exact, ca unul extrudat: rotunjirea, teșitura și exportul STEP funcționează pe el. Dacă lipsește un contur închis sau un traseu, sau dacă există mai multe trasee separate, layerling spune acest lucru. Cu {{ui:inspector.editSketch}} poți reveni la schiță și poți schimba secțiunea sau traseul. Poți importa și traiectoria direct dintr-un SVG cu {{ui:sketch.importSvgConstruction}} (liniile deschise sunt permise), iar secțiunea cu {{ui:sketch.importSvg}}, ambele la dimensiunea din fișier.

![Corpul terminat: profilul gol pe dinăuntru urmează traseul, cu o îmbinare în unghi la fiecare colț.](shot:sweep-body)

**O secțiune care își schimbă dimensiunea: {{ui:sketch.sweepEndSize}}.** Câmpul de sus, lângă meniul pentru muchia de pe traseu, spune cât de mare este secțiunea la capătul traseului, în procente din cea de la început. 30 se subțiază spre capăt, pentru un corn, un cârlig sau o ramură; 150 se lărgește, pentru o pâlnie sau o duză; 100 își păstrează dimensiunea. Secțiunea se schimbă uniform de-a lungul traseului și în jurul mijlocului ei, astfel încât un tub rotund rămâne centrat pe traseul lui; dacă muchia ei stângă sau dreaptă este pe traseu, acea muchie rămâne acolo. Peretele unei secțiuni goale se schimbă în aceeași proporție. Traseul trebuie să fie deschis și fie format numai din linii drepte, ale căror colțuri devin îmbinări în unghi, fie din linii și curbe care se unesc fără colț ascuțit. Pe un arc, dimensiunea merge exact după lungime; pe orice altă curbă poate fi puțin înainte sau în urmă pe parcurs, iar la capăt este din nou corectă.

## Construire ca linie groasă

În mod normal, suprafața din interiorul unui contur închis devine corpul. Cu {{ui:sketch.stroke}} din secțiunea {{ui:sketch.group.finish}} construiești în schimb linia însăși, cu o lățime pe care o setezi tu. Bifează {{ui:sketch.strokeOn}} în fereastra liniei groase; schița arată imediat ce rezultă.
Butonul pornește linia groasă în momentul în care deschide fereastra, deci bifa este deja pusă; debifează-o pentru a construi din nou suprafața.

- Un **contur închis** devine un cadru. {{ui:sketch.strokeAlign}} spune unde se află peretele: {{ui:sketch.strokeAlign.center}} pe linia desenată, {{ui:sketch.strokeAlign.inside}} în interiorul ei sau {{ui:sketch.strokeAlign.outside}} în exteriorul ei. Exterior este util pentru o toleranță: desenează conturul unei găuri, de exemplu o coadă de rândunică, și dă-i o linie groasă de 0,2 mm în exterior ca să obții jocul de care are nevoie printarea.
- O **linie deschisă** devine o fâșie, {{ui:sketch.strokeAlign.center}} pe linie sau în întregime pe o parte ({{ui:sketch.strokeSide.left}} ori {{ui:sketch.strokeSide.right}}, văzut în direcția în care a fost trasată linia, astfel încât linia trasată să fie o margine a corpului). {{ui:sketch.strokeCap}} stabilește cum arată capetele ei: {{ui:sketch.strokeCap.flat}}, {{ui:sketch.strokeCap.square}} (mai lungă cu jumătate din lățime) sau {{ui:sketch.strokeCap.round}}.
- {{ui:sketch.strokeJoin}} se aplică ambelor: {{ui:sketch.strokeJoin.miter}}, {{ui:sketch.strokeJoin.round}} sau {{ui:sketch.strokeJoin.bevel}}.

Schița păstrează linia desenată. Deschide-o din nou și poți continua să schimbi linia și grosimea; debifează căsuța și suprafața este construită din nou. Pe un contur închis, curbele rămân în mod normal curbe adevărate; pe o linie deschisă, cu colțuri teșite sau într-o revoluție, ele sunt descompuse în bucăți drepte scurte.

La o revoluție, linia groasă este un perete subțire: desenează peretele unei vaze sau al unei căni ca **o singură linie deschisă** în stânga axei, bifează {{ui:sketch.stroke}} și setează lățimea, iar revoluția rotește acea bandă. Ce trece dincolo de axă este tăiat la axă.

## Umplere și siluetă

Poți seta linia groasă și fără a deschide schița: în proprietățile unui corp din schiță, alege {{ui:prop.sketchFill.area}}, {{ui:prop.sketchFill.outside}}, {{ui:prop.sketchFill.inside}} sau {{ui:prop.sketchFill.center}} la {{ui:prop.sketchFill}}, împreună cu {{ui:prop.sketchLineWidth}} și {{ui:sketch.strokeJoin}}. Corpul este construit din nou imediat, acolo unde se află. Acestea corespund modurilor de umplere ale importului SVG din Tinkercad: implicit, linie exterioară și linie interioară. {{ui:prop.sketchFill.grow}} păstrează suprafața umplută și o mărește cu lățimea liniei peste tot în jur, cu colțuri ascuțite, rotunde sau teșite: un strat de bază sub un logo pentru o printare multicoloră, pe care linia groasă numai în exterior ar da-o doar ca inel. {{ui:prop.sketchFill.shrink}} face invers: suprafața rămâne umplută, iar marginea ei se mută spre interior cu lățimea liniei peste tot în jur, inclusiv la găuri (care se măresc). Folosește-le pe amândouă pe copii ale aceleiași schițe pentru o potrivire: gaura la dimensiunea desenată, piesa care trece prin ea {{ui:prop.sketchFill.shrink}} cu 0,5 mm, sau un perete în interiorul unei forme tăiate din același contur. O lățime mai mare decât permite conturul nu lasă nimic. În fereastra liniei groase din schiță, aceleași două opțiuni se găsesc la {{ui:sketch.strokeAlign}}. Cu o linie în exterior, în interior sau centrată, {{ui:prop.sketchCuttingEdge}} face peretele ascuțit în partea de sus: partea de sus se îngustează până la acea lățime cu o teșitură de 45° pe ambele părți, ca la o tăietoare de fursecuri. 0 lasă partea de sus plată; muchia rămâne când schimbi lățimea liniei.

![{{ui:prop.sketchFill}}](shot:tool-sketch-fill)

{{ui:prop.sketchSilhouette}} omite orice contur aflat în interiorul altuia: găurile și tot ce se află în ele. Rămâne doar conturul exterior. Împreună cu {{ui:prop.sketchFill.outside}} formează o tăietoare de fursecuri: importă un SVG de două ori, o dată cu silueta ca suprafață pentru bază și o dată cu silueta și 1 până la 2 mm de linie groasă în exterior ca perete. Comutatorul se află și în fereastra {{ui:sketch.stroke}} din modul schiță.

Rotunjirile și teșiturile de pe muchii dispar când corpul este construit din nou. {{ui:inspector.taper}} și {{ui:inspector.twist}} rămân; o conicitate crește sau se micșorează odată cu conturul.

## Pereți înclinați, pentru ștampile

O schiță extrudată are pereți verticali. O ștampilă, o matriță de ambosare sau o ștanță cer pereți înclinați, în exterior și în interior, cu aceeași grosime a peretelui pe toată lungimea. layerling nu are unghi de înclinare pentru o extrudare, dar pentru contururi simple {{ui:inspector.taper}} te duce acolo. O metodă care funcționează:

1. Desenează conturul cu gaura de care are nevoie și fă din el un corp. Duplică corpul ([[Ctrl]]+[[D]]).
2. La primul corp, pornește {{ui:prop.sketchSilhouette}}, astfel încât gaura să fie umplută, și dă-i cu {{ui:inspector.taper}} o bază mai lată decât partea de sus.
3. La copie, deschide din nou schița ei și șterge conturul exterior, astfel încât să rămână doar conturul găurii. Termină schița, comută corpul pe {{ui:inspector.hole}} și dă-i cu {{ui:inspector.taper}} o bază mai îngustă decât partea de sus.
4. Mută gaura în primul corp, unde era gaura, și grupează-le pe cele două.

Pereții sunt acum înclinați în exterior și în interior. Conicitatea scalează întregul contur, deci este exactă pentru forme simple, unde poți alege dimensiunile astfel încât pereții să fie paraleli, și doar o aproximare pentru detalii fine, precum literele.

## O imagine ca șablon

Cu {{ui:sketch.addImage}} pui o fotografie sau un desen sub schiță și îl urmărești, oricând, chiar și înainte de prima linie. Îi poți seta dimensiunea, opacitatea și poziția. Când imaginea stă bine, blochează-o cu [[Ctrl]]+[[L]] ca să nu o muți din greșeală în timp ce desenezi. O imagine blocată nu stă în cale: clicurile trec prin ea, deci poți alege linii și puncte deasupra ei și poți trage un cadru peste ele. Lacătul din colțul ei o deblochează cu un singur clic; [[Alt]]+clic o selectează fără a o debloca. Dacă setările ei de la marginea din dreapta acoperă imaginea, trage-le de lângă ea de bara de titlu; un dublu clic pe ea le fixează la loc. O imagine deblocată selectată împreună cu linii sau puncte se mută cu ele (la tragere, cu săgețile sau prin poziția tastată), iar [[Alt]] la tragere scoate o copie.

{{ui:sketch.imageBrightness}} și {{ui:sketch.imageContrast}} ușurează conturarea manuală a unei fotografii șterse sau întunecate. Ele schimbă doar afișarea, nu imaginea în sine și nici ce citește conturarea automată.

La {{ui:sketch.imageAlign}} aliniezi o fotografie care nu a fost făcută drept:

- **{{ui:sketch.imageRotation}}:** Rotește imaginea în jurul centrului ei, cu săgețile curbe de dincolo de colțurile ei sau ca un număr în grade. Cu [[Shift]] săgețile se fixează în pași de 15°. În interiorul inelului care apare în timpul rotirii se fixează la 22,5°, în exteriorul lui la grade întregi.
- **{{ui:sketch.centreImageX}}** și **{{ui:sketch.centreImageY}}:** pun centrul imaginii pe X = 0 sau Y = 0. Pentru o revoluție, X = 0 este axa, deci imaginea stă atunci simetric față de ea.
- **{{ui:sketch.calibrateImage}}:** Butonul ei se află sus, chiar sub previzualizare. Fă clic pe două puncte din imagine a căror distanță o cunoști, capetele unei rigle sau un diametru cunoscut, și tastează distanța reală. Imaginea este scalată uniform astfel încât acea distanță să fie corectă; primul punct rămâne unde era.
- **{{ui:sketch.cropImage}}:** Mânerele de pe cadru acum decupează imaginea în loc să o scaleze; ce este tăiat rămâne memorat și revine cu {{ui:sketch.uncropImage}} sau când un mâner este tras din nou spre exterior.

Toate patru ating doar referința, niciodată schița.

**{{ui:sketch.traceImage}}**, în setările imaginii, setează punctele în locul tău: urmărește conturul formei din imagine – o siluetă, un logo, un cuvânt – și îl arată în roșu peste imagine, cu puncte pătrate pentru colțuri și rotunde pentru punctele netede. {{ui:sketch.traceDark}} sau {{ui:sketch.traceLight}} alege care parte a imaginii este forma, {{ui:sketch.traceThreshold}} unde întunecatul devine luminos, {{ui:sketch.tracePoints}} câte puncte primesc contururile în total (mai puține dau curbe mai netede, mai multe urmăresc mai îndeaproape imaginea), {{ui:sketch.traceCorners}} de la ce cotitură un punct este colț, {{ui:sketch.traceSpeck}} cât de mică trebuie să fie o pată ca să fie lăsată deoparte, iar {{ui:sketch.traceHoles}} păstrează mijlocul unui A sau al unui O. {{ui:sketch.traceApply}} pune contururile în schiță exact acolo unde se află imaginea, la dimensiunea, rotirea și decupajul ei, și le selectează: sunt puncte obișnuite pe care le poți muta, curba sau elimina, iar [[Ctrl]]+[[Z]] le anulează dintr-un singur pas. Funcționează cel mai bine cu un contrast clar; decupează mai întâi o fotografie cu fundal aglomerat. Ce cade – în jurul contururilor, în găuri, ce este decupat – previzualizarea acoperă cu culoarea platformei, astfel încât din imagine se vede doar ce rămâne. Contururile aflate atât de aproape încât curbele libere s-ar încrucișa primesc singure mai multe puncte; cardul spune acest lucru. Pentru o bordură în exteriorul sau în interiorul conturului, dă corpului schiței o linie groasă în exteriorul sau în interiorul liniilor lui, sau decalează corpul finit.

Pentru o fotografie – de pildă o jucărie pe o masă albă – alege **{{ui:sketch.traceObject}}** la {{ui:sketch.tracePart}}: fundalul este culoarea de la marginea imaginii, iar tot ce iese în evidență față de ea devine un singur contur, indiferent de culori; {{ui:sketch.traceThreshold}} stabilește apoi cât de clar trebuie să iasă în evidență. O imagine colorată pe un fundal uniform începe astfel. {{ui:sketch.tracePickAreas}} conturează mai mult: fă clic pe o zonă din imagine, de pildă o fereastră, iar petecul de culoare asemănătoare din jurul punctului este conturat ({{ui:sketch.traceAreaTolerance}} stabilește cât de asemănătoare). Găurile și zonele pe care ai făcut clic sunt listate la {{ui:sketch.traceList}}; dacă îndrepți cursorul spre una, ea apare în previzualizare, ✕ o scoate, iar cu {{ui:sketch.traceCut}} oprit este desenată în schimb ca linie de construcție, nu ca gaură. O zonă care ajunge la marginea imaginii este fundalul și nu este luată. Ceea ce niciun prag și nicio culoare nu pot deosebi – o umbră la fel de întunecată ca roțile de deasupra ei – {{ui:sketch.traceTrim}} îndepărtează: fă clic pe colțuri în jurul ei (un clic pe primul colț, un dublu clic sau [[Enter]] o închide), iar conturul merge de-a lungul tăieturii; este listată ca „Tăiere 1”.

Copacul de lângă o casă, o siluetă în fața unui fundal aglomerat – acolo unde nicio culoare nu deosebește forma de rest, **{{ui:sketch.traceLasso}}** o prinde: fă clic aproximativ de-a lungul marginii ei, iar între două clicuri linia urmează singură marginea, inclusiv curbele ei; în timp ce muți cursorul, previzualizarea arată deja pe unde va merge. Un clic pe primul punct, un dublu clic sau [[Enter]] o închide, [[Esc]] o aruncă. Este listată ca „Lasou 1”, cu alegerea {{ui:sketch.traceRegionAdd}} (zona se alătură formei) sau {{ui:sketch.traceTrim}} (este îndepărtată); fiecare tăietură are aceeași alegere. La {{ui:sketch.tracePart}}, **{{ui:sketch.traceLassoOnly}}** face forma numai din ce prinzi în acest fel – nimic altceva din imagine.

![O casă desenată, urmărită ca obiect, cu pragul coborât pentru peretele ei deschis la culoare: lasoul magnetic a tăiat copacul, iar cele opt geamuri sunt alese ca găuri.](shot:trace-house)

![Casa ca corp: fără copac, cu ferestrele tăiate de-a lungul.](shot:trace-house-body)

## Taste în modul schiță

| Tastă | Efect |
| --- | --- |
| [[Esc]] | lasă jos instrumentul de notițe; altfel încheie linia începută, lasă jos instrumentul (înapoi la {{ui:sketch.select}}), apoi golește selecția |
| [[Delete]], [[Backspace]] | șterge elementul selectat |
| [[Ctrl]]+[[C]] | copiază selecția |
| [[Ctrl]]+[[X]] | taie selecția |
| [[Ctrl]]+[[V]] | lipește |
| [[Ctrl]]+[[D]] | duplică selecția |
| [[Ctrl]]+[[Z]] | anulare |
| [[Ctrl]]+[[Shift]]+[[Z]], [[Ctrl]]+[[Y]] | refacere |
| [[Ctrl]]+[[A]] | selectează fiecare punct și fiecare linie |
| [[Ctrl]]+[[I]] | {{ui:sketch.addImage}} |
| [[Shift]] | la desenare: fixează linia în pași de 15°; la tragere: păstrează mișcarea pe o singură axă |
| [[X]], [[Y]] | la desenare sau tragere: ține linia sau mutarea pe acea axă; aceeași tastă din nou eliberează |
| rotița mouse-ului | la desenare: zoom, cu [[Z]] apăsat puțin mai lung sau mai scurt; la tragere: puțin mai lung sau mai scurt, cu [[Z]] apăsat zoom |
| [[Alt]] | la setarea sau tragerea unui punct: doar pe grilă, fără fixare pe colțuri și mijloace; cu {{ui:sketch.select}}: clic pe un punct comută între colț și punct neted, tragerea unui mâner separă mânerele, tragerea unei linii o îndoaie într-o curbă, tragerea unei selecții din mai multe părți sau a unei imagini trage o copie |
| digit, [[<]], [[Tab]], [[Enter]] | la desenare: tastează și setează lungimea și unghiul următoarei linii |
| [[1]] până la [[5]] | când nu desenezi: alege {{ui:sketch.line}}, {{ui:sketch.arc}}, {{ui:sketch.bezier}}, {{ui:sketch.smooth}} sau {{ui:sketch.freehand}}; cu {{ui:sketch.select}} și o selecție, [[1]]–[[3]] fac drept/colț, curbă sau neted |
| [[6]], [[7]], [[8]] | când nu desenezi: comută {{ui:sketch.construction}}, {{ui:sketch.fromMiddle}} și {{ui:sketch.bezierSplit}}; [[8]] separă mânerele punctelor netede selectate |
| [[R]] | rotește schița închisă cu 45° |
| [[Ctrl]]+[[L]] | blochează sau deblochează conturul selectat sau imaginea-șablon |
| [[N]] | plasează o notiță: următorul clic o pune pe schiță |
| [[Shift]]+[[N]] | arată sau ascunde notițele |

> **Tip:** Desenează cât mai puține puncte necesare. Un contur cu câteva puncte bine plasate dă un corp mai neted decât o încâlceală de multe.
