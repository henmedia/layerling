---
title: Text și scris curbat
summary: Litere în relief sau gravate în opt fonturi sau într-unul al tău și, dacă vrei, de-a lungul unei curbe proprii sau al unui arc de cerc, de exemplu pe o monedă, pe un capac sau pe un inel.
---

## Adăugarea textului

Alege {{ui:shape.text}} în biblioteca de forme și așază-l. În câmpul {{ui:prop.text}} din dreapta scrie ce trebuie să spună. Setările de mai jos:

- **{{ui:prop.font}}:** Sunt disponibile opt fonturi: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (litere făcute din linii drepte) și Japanese (Zen Maru Gothic). Un text nou începe în Sans. Literele cu accente, cum ar fi ä, ö, ü, é, și semnul € există în fiecare font, la fel kana, kanji uzuali și multe dintre cele rare din nume precum 澤, 槇 și 檜: un nume japonez funcționează în orice font și pe o etichetă cu nume. Literele japoneze se descarcă prima dată când un text are nevoie de ele (kanji rare într-un al doilea fișier, doar când textul conține unul), așa că un astfel de text arată pentru o clipă semne de întrebare. După aceea rămân păstrate pe computer, deci japoneza funcționează de atunci și offline. Chineza funcționează și ea: caracterele simplificate și tradiționale, precum 说明书 și 說明書, vin din Resource Han Rounded, în alte fișiere care se descarcă la fel, doar cele de care are nevoie un text. Fonturile tale proprii se adaugă peste acestea, vezi [Fonturile tale proprii](#your-own-fonts) mai jos. Ca fiecare text nou să înceapă cu alt font, chiar și unul propriu, alege-l la un text și dă clic pe {{ui:inspector.saveDefaults}}.
Dacă fontului ales îi lipsește un caracter și desenează un semn de întrebare în locul lui, o notă sub {{ui:prop.font}} enumeră caracterele lipsă.
- **{{ui:nameTag.letterSize}}:** Cât de mari sunt literele pe platformă, în X și Y, văzute de sus; se măsoară de la baza până la vârful unei majuscule. Mărimea apare și lângă textul selectat: dă clic pe ea acolo ca să tastezi alta. Glisorul merge până la 60 mm; litere mai mari, de până la 400 mm, pot fi tastate direct.
- **{{ui:prop.height}}:** Cât de groase sunt literele, în Z: atât ies în afara suprafeței.
- **{{ui:prop.bevel}}:** Rotunjește muchiile literelor ca să arate mai moi. Cu {{ui:prop.segments}} decizi în câți pași.
- **{{ui:nameTag.letterEdge}}:** rotunjește sau teșește muchia de sus a literelor, ca pe o etichetă cu nume: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} sau {{ui:nameTag.edge.chamfer}}, cu {{ui:nameTag.letterEdgeSize}} (la început 0,4 mm, cel mult cât înălțimea textului și până la 5 mm). Merge mai departe decât {{ui:prop.bevel}}, dar doar atât cât sunt de late tușele: acolo unde o tușă este mai subțire decât dublul mărimii, muchia se termină într-o parte de sus mai îngustă. Fața de dedesubt rămâne plată, așa că literele singure pot fi lipite ulterior. Într-un fișier STEP, o astfel de muchie este formată din fețe plane mici. Cât timp este aleasă o muchie, ea ia locul lui {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** apare după ce a fost aleasă o muchie: {{ui:prop.textEdgeSide.top}} (implicit, fața de dedesubt plată, ca mai sus), {{ui:prop.textEdgeSide.bottom}} sau {{ui:prop.textEdgeSide.both}}. Partea de jos este pentru un text folosit ca gaură, ca să decupezi litere scufundate în alt corp: o {{ui:nameTag.edge.chamfer}} la fel de mare cât este adâncă decuparea dă fiecărei litere un canal în V, care se printează fără punți chiar și pe un perete lateral. Acolo unde o tușă este mai subțire decât dublul mărimii, decuparea ei rămâne pur și simplu mai puțin adâncă, ca la un cuțit de frezare în V; pe un text plin, așezat pe platformă, o astfel de tușă ar începe în aer, iar câmpul o spune. Cu {{ui:prop.textEdgeSide.both}} fiecare muchie are cel mult jumătate din înălțimea textului (tot până la 5 mm). O rotunjire pe partea de jos atârnă în aer la platformă, deci o {{ui:nameTag.edge.chamfer}} se printează mai curat acolo. Straturile unei etichete cu nume își păstrează muchia sus.
- **Lungimea:** Un text poate avea până la 250 de caractere. Literele își păstrează mărimea, iar linia devine cât de lungă trebuie; ca s-o scurtezi, micșorează literele. {{ui:nameTag.letterEdge}} funcționează la un text de cel mult 40 de caractere, pentru că la unul mai lung construirea ar dura minute.
- **Dimensiunea:** Stabilești lungimea și lățimea liniei ca la orice formă. Trage de mânere sau scrie dimensiunile.
- **{{ui:prop.textSpacing}}:** Spațiul dintre litere, în plus față de cel pe care îl are fontul, în procente din mărimea literei: 0 îl lasă așa cum l-a făcut fontul, peste 0 literele stau mai depărtate, sub 0 (până la -50) mai strânse, ceea ce un font propriu are adesea nevoie. Literele își păstrează mărimea, iar caseta urmează linia, la text drept și la text curbat. Spațierea nu se aplică la arabă și ebraică, ale căror litere se leagă între ele.
- **{{ui:prop.textStretch}}:** La început dezactivat: literele își păstrează proporțiile și stau în mijlocul cadrului, deci un cadru tras mai lat sau mai adânc decât are nevoie cuvântul rămâne mai mare decât literele. Activează-l și literele se întind ca să umple tot cadrul pe ambele direcții: o majusculă poate fi făcută mai joasă sau mai îngustă, ca în Tinkercad. Este pentru text drept; textul curbat are propria mărime a literelor.
- **{{ui:prop.textKerning}}:** Apropie perechile de litere care lasă prea mult loc între ele, cum ar fi AY, AV, LT sau To, măsurat după formele literelor, în orice font, și în al tău. Textele noi încep cu el activat; textele făcute înainte să existe îl au dezactivat, așa că nimic nu se mișcă într-un proiect salvat. Literele își păstrează mărimea, iar caseta urmează. Funcționează la text drept și curbat, nu la text vertical, arabă, ebraică, japoneză, chineză sau coreeană.
- **{{ui:prop.textVertical}}:** Așază literele una sub alta, fiecare în mijlocul unei linii verticale, pentru o plăcuță de pe un toc de ușă sau un nume pe lungul unui pix. Caseta se pune în picioare, iar literele își păstrează mărimea; {{ui:prop.textSpacing}} stabilește distanța dintre ele. La text curbat literele formează o coloană pe partea stângă a cercului, fiecare stând în picioare; {{ui:prop.textInwardColumn}} pune coloana pe partea dreaptă.

![Setările unui text: textul însuși, fontul, mărimea și înălțimea literelor, cu alte câmpuri mai jos.](shot:text-settings)

Textul este la început un singur corp. Dacă vrei să tratezi literele individual, fă clic pe {{ui:inspector.separateParts}}. Atunci fiecare literă este o formă de sine stătătoare.

**Litere separate pe o singură linie:** {{ui:nameTag.letterSize}} este înălțimea unei majuscule, pe când dimensiunile de pe planul de lucru sunt cele ale cadrului din jurul literelor. La aceeași mărime, un „a” are deci un cadru mai scund decât un „b” sau un „g”. Dacă literele care sunt texte separate trebuie să se potrivească, selectează-le pe toate și setează {{ui:nameTag.letterSize}} în panoul din dreapta, în loc să dai cadrelor aceeași dimensiune. {{ui:inspector.alignBaseline}}, în același panou, așază apoi textele selectate pe aceeași linie de scriere, cu coada lui „g” sub ea. Un text blocat rămâne pe loc, altfel primul selectat. Lucrează cu câte un rând.

**Mai multe rânduri:** Un text conține un singur rând. Pentru o plăcuță sau o placă cu mai multe rânduri, deschide cardul {{ui:textBlock.title}} de sub setări: scrie rândurile la {{ui:textBlock.lines}}, alege {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} sau {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} și {{ui:textBlock.step}} - la 80 % fiecare rând este cu o cincime mai mic decât cel de deasupra. Butonul face din fiecare rând un text de sine stătător sub cel de deasupra, în fontul, înălțimea și umplerea acestui text; primul ia locul acestui text. Apoi fiecare rând poate primi propria mărime, propriul font sau propria culoare. Mai rapid: [[Alt]]+[[Enter]] în câmpul {{ui:prop.text}} deschide cardul, cu un rând nou în locul cursorului. Un singur rând în card schimbă textul însuși, cu {{ui:textBlock.changeText}}.

Muchiile textului pot fi și ele teșite sau rotunjite, drepte sau curbe, vezi [Teșirea muchiilor și scobirea corpurilor](chapter:edges-and-hollowing). Folosește dimensiuni mici, cum ar fi 0,2 până la 0,5 mm, pentru că tușele literelor sunt înguste.

## Fonturile tale proprii

Lista de sub {{ui:prop.font}} desenează fiecare font cu propriile litere, cu cuvintele textului tău, așa că vezi cum vor arăta înainte să alegi. În fereastra de mai jos, fonturile își arată numele cu propriile litere. Tastele săgeți și [[Enter]] funcționează în listă, iar o literă sare la următorul font care începe cu ea.

Pe lângă cele opt fonturi încorporate poți folosi orice font propriu: un fișier de font de pe computer sau, în Chrome și Edge, un font instalat pe computer. Alege {{ui:font.manage}} la baza listei {{ui:prop.font}}. Se deschide fereastra {{ui:font.title}}.

- **{{ui:font.addFile}}** primește un fișier TrueType (`.ttf`), un fișier OpenType (`.otf`) sau un fișier WOFF (`.woff`). Poți pur și simplu să tragi fișierul în fereastră.
- **Pe Windows** fonturile instalate se află în folderul Fonts (`C:\Windows\Fonts`). Fereastra de fișiere a browserului îl ascunde. Deschide-l în schimb în Explorer și trage fontul în fereastra {{ui:font.title}}. Fonturile instalate doar pentru tine se află în `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, pe care îl arată și fereastra de fișiere. Pe un Mac fonturile se află în `/Library/Fonts` și `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** listează fonturile instalate pe computerul tău. Prima dată, browserul întreabă dacă layerling are voie să le citească. Câmpul de căutare găsește rapid un font, un clic îl alege.

Dacă un text este selectat, primește imediat noul font. Altfel fontul apare sub {{ui:prop.font}} în grupul {{ui:font.customGroup}}, iar {{ui:font.use}} din fereastră îl pune pe textele selectate. Fonturile proprii funcționează ca cele încorporate: textul pe un arc de cerc, teșiturile și rotunjirile pe muchii și exportul STEP funcționează la fel. Literele pe care un font nu le are se iau din Sans.

### Arabă și ebraică

Araba, persana, urdu și ebraica se scriu de la dreapta la stânga: prima literă stă în dreapta, iar într-un text amestecat, cum ar fi „Name عربي”, doar cuvântul arab merge invers, cifrele rămân ca de obicei. Literele arabe se leagă de vecine așa cum cere scrierea, iar lam-alef devine o ligatură. Pentru asta este nevoie de un font care are aceste litere; cele încorporate nu le au. Adaugă unul propriu, cum ar fi Arial, Tahoma sau Segoe UI pe Windows, sau unul gratuit, cum ar fi Noto Naskh Arabic, Noto Sans Arabic sau Amiri. Semnele vocalice stau pe litera căreia îi aparțin. Textul pe arc de cerc, conturul, silueta, straturile și etichetele cu nume funcționează cu el ca cu orice alt text.

### Ce funcționează în ce browser

| Browser | Alege un fișier de font | Font de pe computer |
| --- | --- | --- |
| Chrome și Edge pe un computer, și aplicația layerling instalată | da | da, după ce browserul întreabă |
| Firefox | da | nu |
| Safari pe un Mac | da | nu |
| Tabletă și telefon | da, din fișierele dispozitivului | nu |

Paginile web nu au voie să citească pur și simplu fonturile instalate. Doar Chrome și Edge au o permisiune pentru asta, și doar pe pagini securizate, prin `https`, ca pe layerling.com. Când layerling rulează prin `http`, de exemplu pe propriul server sau ca instalare Docker în rețeaua ta de acasă, {{ui:font.fromSystem}} lipsește; trage atunci fontul din Explorer. În celelalte browsere alegi fișierul de font din folderul de fonturi, cu același rezultat. Dacă ai refuzat întrebarea în Chrome sau Edge, permite-o din nou în setările site-ului, în spatele lacătului din stânga adresei.

layerling nu poate citi fișiere WOFF2 (aproape întotdeauna există o versiune TTF sau OTF), colecții de fonturi (`.ttc`, mai multe fonturi într-un fișier) sau fonturi emoji color. Din fonturile foarte mari layerling ia 8000 de caractere, întâi cele uzuale pentru limba fontului: caracterele din GB2312 dintr-un font de chineză simplificată, cele din Big5 dintr-unul de chineză tradițională, kanji dintr-unul japonez. Un font făcut pentru ambele feluri de chineză merge după limba browserului. Un font variabil este citit în setarea lui implicită, de obicei grosimea normală.

Unele fonturi, mai ales cele script și cele variabile, desenează o literă din tușe care se suprapun. layerling le unește într-un contur curat când citește fontul, astfel încât corpul rămâne printabil. Astfel de litere sunt apoi făcute din bucăți drepte foarte scurte în loc de curbe; nu se vede.

### Unde se păstrează fonturile

Un font propriu rămâne **în acest browser, pe acest computer**. Alt browser sau alt computer nu îl cunoaște până nu îl adaugi și acolo. Dacă ștergi datele site-ului din browser, se șterg și fonturile. În fereastra {{ui:font.title}} coșul elimină un font din browser. Proiectele tale nu pierd nimic din cauza asta, după cum arată secțiunea următoare.

### Transmiterea proiectelor cu un font propriu

Un proiect **nu păstrează fișierul de font**, ci doar contururile literelor de la A la Z și de la a la z, după care sunt dimensionate și spațiate literele, precum și ale celorlalte caractere folosite de textele lui, inclusiv cele din pașii anteriori ai istoricului. Dacă un text spune „Café 2”, merg odată cu el literele latine, é și 2. Asta este valabil pentru orice mod de salvare a unui proiect: în browser, pe propriul server, ca fișier `.lyl` și în {{ui:myShapes.title}}.

Deci:

- **Proiectul se deschide corect oriunde**, și pe un computer fără font. Textele arată la fel și pot fi mutate, rotite, scalate și rotunjite.
- **Literele noi au nevoie de font.** Dacă cineva fără font scrie o literă pe care proiectul nu a adus-o cu el, layerling o desenează din Sans. Sub {{ui:prop.font}} fontul este atunci marcat {{ui:font.fromDesign}}. Adăugarea fișierului de font readuce fiecare literă.
- **Exporturile conțin doar geometrie.** STL, 3MF, OBJ, STEP și SVG conțin corpuri și contururi, nu un font.
- **Versiunile mai vechi de layerling** nu cunosc încă fonturile proprii și desenează astfel de texte în Multilanguage.

**Licențe:** Fonturile sunt protejate prin drepturi de autor, iar licența lor spune ce ai voie să faci cu ele. Contururile literelor încorporate sunt ceea ce preiau fișierele PDF dintr-un font, iar majoritatea licențelor permit asta. Un proiect poartă mereu A–Z și a–z, în timp ce un PDF păstrează de obicei doar literele folosite. Unele fonturi comerciale interzic însă transmiterea chiar și a unor litere singure. Înainte să transmiți sau să publici un proiect cu un font propriu, verifică licența fontului. Fonturile gratuite, cum sunt cele de la Google Fonts (în mare parte sub SIL Open Font License), pot fi transmise fără griji. Pentru o piesă printată sau un STL exportat nu contează: ele nu mai conțin niciun font, doar geometrie.

## În relief sau gravat

- **În relief:** Așază textul pe suprafață și grupează-l cu corpul. Crește ca un relief.
- **Gravat:** Comută textul pe {{ui:inspector.hole}}, lasă-l să pătrundă puțin în suprafață și grupează-l cu corpul. Literele sunt atunci gravate.

Pentru scris pe o față laterală, pune mai întâi planul de lucru pe acea față, vezi [Vizualizarea și planul de lucru](chapter:view-and-workplane).

## Șabloane: punți pentru mijlocul literelor

Când sunt decupate printr-o placă, litere ca O, A și B își pierd mijlocul: acesta stă liber în interiorul literei și cade. {{ui:stencilBridges.title}} îl ține de placă cu punți mici, ca pe un șablon.

![Un șablon: punți mici țin mijlocul literelor B, O și A.](shot:stencil)

1. Comută textul pe {{ui:inspector.hole}}, lasă-l să treacă prin placă și selectează-le pe amândouă, grupate sau nu.
2. Fă clic pe {{ui:stencilBridges.title}} în grupul {{ui:editor.section.splitShape}} al panglicii, fă clic dreapta pe selecție sau caută-l cu [[Ctrl]]+[[K]]. Punțile apar în portocaliu acolo unde vor ajunge.
3. Setează {{ui:stencilBridges.width}} și {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} începe la grosimea plăcii; punțile mai joase stau la nivelul de jos, la mijloc sau la nivelul de sus al plăcii, după cum spune {{ui:stencilBridges.position}}. La un șablon pentru spray, punțile de sus lasă sub ele loc pentru vopsea.
4. {{ui:stencilBridges.apply}} grupează punțile cu placa.

Fiecare punte este o cutie obișnuită: deschide grupul ca să muți una, să ștergi una sau să adaugi una proprie. Dacă schimbi textul mai târziu, selectează grupul și fă din nou clic pe {{ui:stencilBridges.title}}; punțile noi iau locul celor vechi. Un text care este gravat și nu trece prin placă nu primește punți, pentru că acolo nu cade nimic. Pentru un laser sau un plotter, exportul DXF și SVG adaugă aceleași punți, vezi [Fișiere, salvare și partajare](chapter:files-and-saving).

## Contur, siluetă și mai lat

Un text nu trebuie construit din litere pline. {{ui:prop.textFill}} din proprietăți oferă aceeași alegere ca Tinkercad:

- **{{ui:prop.textFill.filled}}:** literele așa cum sunt.
- **{{ui:prop.textFill.outline}}:** o linie de-a lungul conturului literelor, pe jumătate în interior și pe jumătate în exterior.
- **{{ui:prop.textFill.outer}}:** o linie în jurul exteriorului literelor.
- **{{ui:prop.textFill.inner}}:** o linie în interiorul literelor.
- **{{ui:prop.sketchFill.grow}}:** literele pline, îngroșate cu lățimea liniei peste tot în jur; literele care se ating se unesc într-o singură piesă.
- **{{ui:prop.sketchFill.shrink}}:** literele pline, subțiate cu lățimea liniei peste tot în jur, de exemplu ca joc pentru o incrustație.

Cu orice altă alegere decât {{ui:prop.textFill.filled}}, apar două setări chiar sub listă: {{ui:prop.sketchLineWidth}} stabilește cât de groasă este linia sau cu cât se lățesc ori se îngustează literele, {{ui:sketch.strokeJoin}} cum ocolește colțurile ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} sau {{ui:sketch.strokeJoin.miter}}). Sub ele, {{ui:prop.sketchSilhouette}} omite găurile din O, A sau e.

Cu o linie în exterior, o linie centrată sau {{ui:prop.sketchFill.grow}}, caseta textului crește, în timp ce literele își păstrează mărimea. Dacă {{ui:prop.sketchFill.shrink}} nu lasă nimic din litere, un avertisment sub {{ui:prop.textFill}} spune acest lucru; un text gol nu taie nimic și este omis la export. {{ui:prop.bevel}} și {{ui:prop.segments}} există doar pentru litere pline.

## Straturi și etichete cu nume

O etichetă cu nume pentru o printare multicoloră este un text în straturi: literele deasupra, sub ele același text puțin mai lat într-o a doua culoare, jos o placă fără găuri într-a treia. layerling o face dintr-un clic:

- **O etichetă nouă cu nume:** alege {{ui:shape.nameTag}} în biblioteca de forme și așaz-o. Scrie „Name” cu litere albe pe un chenar roșu și o placă închisă la culoare.
- **Dintr-un text:** selectează textul și fă clic pe {{ui:nameTag.makeLayers}} în partea de sus a setărilor lui.

Toate setările etichetei sunt în cardul {{ui:nameTag.title}}, în partea de sus a setărilor:

- **{{ui:prop.text}}** și **{{ui:prop.font}}**, și fonturi proprii. Eticheta crește odată cu cuvintele.
- **{{ui:nameTag.letterSize}}:** cât de înalte sunt majusculele, în mm. Toate straturile urmează și rămân aliniate. Glisorul merge până la 60 mm; litere mai mari, de până la 400 mm, pot fi tastate direct.
- **{{ui:iconTag.iconWidth}}:** cât de lată este eticheta gata în cel mai lat punct al ei, fără urechea pentru breloc, în mm. Literele devin mai mari sau mai mici ca să se potrivească; lățimea în plus a unui strat lasă literele neschimbate. Textul curbat, întins și cel de sus în jos nu au un astfel de câmp. O linie mai jos în card arată {{ui:iconTag.finishedSize}}, cu ureche.
- **{{ui:nameTag.logo}}:** un logo de firmă sau de club lângă litere, de exemplu pentru un ecuson. Apasă {{ui:nameTag.logoAdd}} și alege un fișier SVG, PNG sau JPG; o imagine este vectorizată ca la eticheta cu pictogramă. {{ui:nameTag.logoPlace}} îl pune {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} sau {{ui:nameTag.logoPlace.top}} literelor, iar {{ui:nameTag.logoSize}} stabilește latura lui mai lungă în mm. Logoul se tipărește într-o singură culoare, are un rând propriu sub litere în {{ui:nameTag.layers}} și aceeași înălțime ca ele; straturile de dedesubt înconjoară literele și logoul împreună, iar lățimea finală numără și logoul. Doar text drept, nu vertical sau curbat.
- **{{ui:prop.textVertical}}:** pune eticheta în picioare, cu literele una sub alta, toate straturile odată cu ea.
- **{{ui:nameTag.twoLines}}:** desparte numele la primul spațiu și așază cuvintele unul sub altul, fiecare rând centrat. Literele își păstrează mărimea; un nume dintr-un singur cuvânt rămâne pe un rând. Nu pentru text vertical sau curbat.
- **{{ui:nameTag.plate}}:** face din fiecare strat de sub litere un dreptunghi în jurul întregului text și al siglei, în loc să urmeze conturul literelor. Lățimea în plus a unui strat stabilește marginea și rotunjește colțurile. Doar text drept.
- **{{ui:nameTag.cable}}:** un canal pe partea de jos, ca eticheta să poată fi apăsată pe un cablu (USB, de rețea) și să rămână pe el ca marcaj de cablu (Discussion #2887). {{ui:nameTag.cableDiameter}} este al cablului, măsurat cu șublerul; se adaugă jocul imprimantei. {{ui:nameTag.cableGrip}} spune cu cât e mai îngustă deschiderea de jos decât cablul: mai mult ține mai strâns, dar se apasă mai greu. Canalul trece pe toată lungimea sub mijlocul literelor, cu un vârf de 45° sus, astfel că eticheta se printează cu literele în sus fără suporturi; stratul de jos devine atât de gros cât cere canalul, iar rândul de sub diametru spune grosimea și lățimea deschiderii. Doar text drept și nu împreună cu text pe spate.
- **{{ui:nameTag.layers}}:** câte un rând pentru fiecare strat, de sus în jos. Fiecare rând are culoarea (fă clic pe pătratul colorat), cu cât este stratul mai lat decât literele, înălțimea lui și {{ui:nameTag.noHoles}}, care umple găurile din litere ca O și A. {{ui:nameTag.corners}} stabilește cum ocolește un strat mai lat colțurile literelor: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} sau {{ui:nameTag.corner.miter}}. Rândul de sus este chiar literele. **+** adaugă un strat jos, **–** scoate stratul de jos. O etichetă are între două și șase straturi. Pătratul colorat deschide culorile de bază sub rândul lui; {{ui:inspector.custom}} de acolo este selectorul de culori propriu al browserului.
- **{{ui:nameTag.keyring}}:** dă stratului de jos o ureche dreaptă cu capăt rotund și o gaură pentru breloc; urechea crește odată cu gaura. O gaură de 3 mm, implicită, face o ureche lată de 6,5 mm care iese 6,75 mm, cu marginea găurii la 2 mm de marginea stratului de jos. Alege {{ui:nameTag.keyringDiameter}} și {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} sau {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} scoate gaura de pe etichetă și pune alături o {{ui:nameTag.keyringTab}} proprie, în culoarea și înălțimea stratului de jos: o formă obișnuită pe care o muți și o rotești cu mânerele ei oriunde are nevoie eticheta. După ce este la locul ei, {{ui:nameTag.keyringTabFix}} din proprietățile ei o face parte din cea mai apropiată etichetă, exact acolo unde este: gaura trece prin fiecare strat pe care îl atinge, urechea se unește cu stratul de jos, iar amândouă rămân la același colț al literelor când se schimbă cuvintele sau mărimea. {{ui:nameTag.side.free}} scoate urechea din nou acolo unde era, ca s-o muți încă o dată. Gaura trece prin fiecare strat pe care îl atinge, iar urechea se mută odată cu schimbarea cuvintelor, a mărimii literelor sau a fontului. {{ui:nameTag.keyringAlong}} mută urechea în sus sau în jos de-a lungul laturii ei (de-a lungul laturii de sus: la stânga sau la dreapta), până unde ar ieși de pe latură; 0 este mijlocul. Folosește-l când mijlocul laturii dă peste un gol, ca lângă un J, și mută urechea spre partea literei care iese în afară. {{ui:nameTag.keyring2}} adaugă o a doua ureche cu gaură pe o altă latură pentru a agăța plăcuța de ambele capete; pornește pe latura opusă și are propriile {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} și {{ui:nameTag.keyringAlong}}. Cele două urechi pot sta și pe aceeași latură, de exemplu sus: alege aceeași {{ui:nameTag.keyringSide}} pentru a doua gaură, iar prima ureche trece la începutul laturii și a doua la capătul ei, astfel încât plăcuța atârnă drept; cursoarele {{ui:nameTag.keyringAlong}} se opresc acolo unde cele două urechi s-ar atinge.
- **{{ui:nameTag.letterEdge}}:** rotunjește sau teșește muchia de sus a literelor de pe stratul de sus, așa cum se finisează o etichetă printată: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} sau {{ui:nameTag.edge.chamfer}}, cu {{ui:nameTag.letterEdgeSize}} (la început 0,4 mm, cel mult cât înălțimea stratului și până la 5 mm). Funcționează pentru orice font, la un text de până la 40 de caractere. Muchia face parte din plasa literelor, deci instrumentul pentru muchii ia un astfel de text ca plasă, ceea ce pentru un text atât de fin este greu; alege muchia aici în schimb. Într-un fișier STEP, muchia este formată din fețe plane mici.
- **{{ui:nameTag.flush}}:** scufundă literele și chenarul în stratul de jos, astfel încât toate culorile să se termine pe o singură față plată; printează eticheta cu fața în jos pe platformă. Stratul de jos este purtătorul: înălțimea lui este grosimea întregii etichete. {{ui:nameTag.flushDepth}} stabilește cât de adânc merg straturile de deasupra, toate împreună, la început 0,8 mm, suficient pentru majoritatea PLA; un filament mai translucid (PETG, unele albe) are nevoie de mai mult, deci printează un test. Cât timp este activat, înălțimile straturilor de sus sunt gri.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** comutatorul din partea de sus a cardului. {{ui:tagBack.back}} pune text pe fața de dedesubt, cum ar fi un număr de telefon sau o adresă de e-mail pentru un breloc pierdut: Enter începe un rând nou, rândurile sunt centrate, iar {{ui:tagBack.size}}, {{ui:tagBack.depth}} și {{ui:tagBack.fill}} stabilesc cum arată. Literele sunt scufundate în stratul de jos, în oglindă, ca să se citească corect când întorci eticheta pe lateral, iar alegerea {{ui:tagBack.back}} arată eticheta întoarsă pe loc, în timp ce placa și vizualizarea rămân cum sunt. Cu {{ui:tagBack.fill}} o piesă separată în acea culoare le umple la nivel; într-un 3MF este o piesă și o culoare separate. Un singur rând rămâne exact la mijloc; două sau mai multe rânduri care nu încap acolo sunt mutate în sus sau în jos. Dacă tot nu încap, literele sunt făcute mai mici, până la 2,5 mm, iar cardul spune la ce înălțime; {{ui:tagBack.size}} este atunci cea mai mare. Doar ce nu încape nici la 2,5 mm este tăiat la 1 mm în interiorul marginii, iar cardul spune asta. Sub {{ui:tagBack.font}} spatele poate avea un font propriu; spatele unei etichete cu nume ia fontul etichetei, dacă nu alegi unul ({{ui:tagBack.fontSame}} este prima alegere). Un font simplu pe spate ajută când un font script face o adresă de e-mail prea lată. Textul curbat nu are spate.

![O etichetă cu numele pe două rânduri pe o placă dreptunghiulară și alături setările cardului Etichetă cu nume.](shot:name-tag-plate)

![O etichetă cu nume întoarsă: partea din spate a cardului cu un număr de telefon și o adresă de e-mail, iar textul scufundat în fața de dedesubt.](shot:name-tag-back)

![O etichetă cu nume întoarsă: canalul pentru cablu străbate toată lungimea feței de dedesubt; comutatorul Canal pentru cablu și diametrul cablului sunt în cardul din dreapta.](shot:name-tag-cable)

Fiecare modificare se vede imediat. Eticheta este un pachet: se mută ca una singură, iar fiecare strat rămâne un corp de sine stătător în propria culoare, așa cum are nevoie un slicer pentru o printare multicoloră. Ca să rotunjești sau să teșești muchiile unui strat, fă clic pe {{ui:group.editBundle}} și alege stratul, vezi [Teșirea muchiilor și scobirea corpurilor](chapter:edges-and-hollowing).

### Mai multe etichete cu nume odată

Scrie numele în {{ui:textLayers.names}}, câte unul pe rând, până la o sută. Butonul de dedesubt spune câte etichete va face, de exemplu „Make 12 name tags”. Fiecare etichetă primește aceleași straturi, aceeași mărime a literelor și aceeași gaură pentru breloc și este un obiect de sine stătător; sunt așezate în rânduri sub prima, la 5 mm distanță. Un text simplu are și el lista de nume, mai jos în setările lui.

## Etichete cu pictogramă

O etichetă cu pictogramă este aceeași etichetă, cu o pictogramă SVG în loc de litere: o inimă, un nor, sigla unui club. Pictograma deasupra, sub ea același contur puțin mai lat într-o a doua culoare, jos o placă fără găuri.

![O etichetă cu pictogramă: o inimă deasupra, o margine mai lată într-o a doua culoare și placa cu gaură pentru inelul de chei.](shot:icon-tag)

- **O etichetă nouă cu pictogramă:** alege {{ui:shape.iconTag}} în biblioteca de forme. Se deschide o fereastră mică: fă clic pe {{ui:iconTag.browse}}, alege un fișier SVG, PNG sau JPG, verifică imaginea, scrie {{ui:iconTag.width}} etichetei (în cel mai lat punct al ei, fără urechea pentru breloc: pictograma se calculează după ea) și fă clic pe {{ui:iconTag.ok}}. Eticheta stă în mijlocul plăcii, în aceleași straturi ca o etichetă nouă cu nume.
- **Dintr-un corp de schiță:** un SVG importat sau o schiță desenată de tine are {{ui:nameTag.makeLayers}} în partea de sus a setărilor.

Cardul {{ui:iconTag.title}} din partea de sus a setărilor conține:

- **{{ui:iconTag.replace}}:** pune pe etichetă pictograma altui fișier (SVG, PNG sau JPG); straturile și lățimea rămân cum sunt.
- **{{ui:iconTag.iconWidth}}:** cât de lată este eticheta gata în cel mai lat punct al ei, fără urechea pentru breloc, în mm. Pictograma și straturile de deasupra celui de jos urmează și rămân aliniate; un strat mai lat face pictograma mai mică, nu eticheta mai lată.
- **{{ui:nameTag.layers}}:** rândurile ca la o etichetă cu nume - culoare, cu cât mai lat, {{ui:nameTag.corners}}, înălțime și {{ui:nameTag.noHoles}}, **+** și **–**, între două și șase straturi. Rândul de sus este chiar pictograma.
- **{{ui:nameTag.flush}}** și **{{ui:nameTag.flushDepth}}:** ca la o etichetă cu nume: pictograma și chenarul se scufundă în stratul de jos, iar toate culorile se termină pe o singură față plată.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** ca la o etichetă cu nume: text pe fața de dedesubt, de exemplu un număr de telefon.
- **{{ui:nameTag.keyring}}:** ca la o etichetă cu nume: o gaură pentru breloc prin fiecare strat, cu o ureche cu capăt rotund pe stratul de jos, dincolo de pictogramă. {{ui:nameTag.keyringDiameter}} și {{ui:nameTag.keyringSide}} aleg mărimea ei și unde stă; {{ui:nameTag.side.free}} dă o ureche proprie, ca la o etichetă cu nume. Urechea este făcută pentru conturul pictogramei, deci la o pictogramă foarte zimțată verifică unde se întâlnește cu placa. {{ui:nameTag.keyringAlong}} mută urechea de-a lungul laturii ei, ca la eticheta cu nume.
- **{{ui:iconTag.count}}:** câte etichete vrei, de la 1 la 100. {{ui:iconTag.fill}} calculează după platforma imprimantei aleasă în setări, pentru sigle mici o platformă plină. Butonul de dedesubt le face, la 5 mm distanță, așezate în mijlocul platformei; prima este chiar eticheta.

SVG-ul are nevoie de contururi închise; un desen doar din linii deschise nu poate deveni etichetă. Un corp de schiță a cărui umplere este o linie o păstrează: suprafața acelei linii este pictograma.

**O imagine (PNG sau JPG)** este urmărită într-un contur, iar previzualizarea arată conturul. Sub {{ui:iconTag.part}} alegi dacă {{ui:iconTag.part.dark}} sau {{ui:iconTag.part.light}} devine pictograma; la început este partea care nu este fundalul. Pe un fundal transparent există o a treia opțiune, {{ui:iconTag.part.whole}}: tot ce nu este transparent, indiferent de culoare, ca o singură formă plină, fără liniile din interior. Dacă imaginea nu are transparență, opțiunea este gri. Pixelii transparenți nu aparțin niciodată pictogramei. Un SVG care nu conține decât o imagine, cum salvează Inkscape o imagine bitmap importată, este urmărit la fel. Conturul urmează pixelii, deci o imagine mică dă o margine aspră: imaginile de câteva sute de pixeli sau mai mult merg cel mai bine. {{ui:iconTag.replace}} deschide aceeași fereastră cu imaginea, așa că alegi partea și acolo; un SVG desenat ajunge imediat pe etichetă.

## Coduri QR

Un cod QR transformă un text sau o adresă web într-un model pe care îl citește camera unui telefon: un link către magazinul tău pe o plăcuță, numele rețelei Wi-Fi pe un suport de pahar, un număr de telefon pe o etichetă de chei.

Alege {{ui:shape.qrCode}} în biblioteca de forme. Se deschide o fereastră; cursorul este deja în câmpul de text:

- **{{ui:qrCode.text}}:** ce spune codul. Enter face codul, Shift+Enter începe un rând nou. Sub câmp vezi cât din spațiu este folosit; literele cu umlaut și alte litere speciale iau doi octeți. Când textul este prea lung, câmpul spune asta.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q sau H. Un nivel mai înalt poate fi citit și când o parte din cod este murdară sau zgâriată (L aproximativ 7 %, M 15 %, Q 25 %, H 30 %), dar are nevoie de mai multe module pentru același text, deci fiecare modul devine mai mic. La început este ales M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} face doar codul, înalt de 4 mm. {{ui:qrCode.style.raised}} îl pune înalt de 1 mm pe o placă albă groasă de 3 mm, ca un pachet de două culori, astfel încât o printare multicoloră printează codul închis la culoare și placa deschisă. {{ui:qrCode.style.engraved}} taie codul 1 mm adânc în placă.
- **{{ui:qrCode.sizeBy}}:** scrie {{ui:qrCode.sizeBy.width}} întregului cod (la început 40 mm) sau mărimea unui modul; celălalt număr este afișat dedesubt. Modulele sub 0,8 mm primesc un avertisment. Aceasta este o regulă empirică pentru o duză de 0,4 mm, nu o garanție: imprimanta, materialul, culorile și telefonul joacă toate un rol.
- **{{ui:qrCode.quietZone}}:** scanerele au nevoie de un chenar gol lat de patru module în jurul codului. Pe o placă, chenarul face parte din placă; dezactivează-l doar dacă placa stă pe o suprafață deschisă mai mare. Codul singur nu are chenar propriu: lasă loc liber în jurul lui.
- **Înălțimile:** înălțimea codului sau, pe o placă, înălțimea codului ori adâncimea gravării, și grosimea plăcii.

![Fereastra Cod QR: adresa scrisă, dedesubt codul gata făcut și nivelul de corecție a erorilor.](shot:qr-code)

Pentru un cod Wi-Fi cu care oaspeții intră în rețea scanându-l, scrie rețeaua în {{ui:qrCode.text}} așa: `WIFI:T:WPA;S:name;P:password;;`, cu numele rețelei după S: și parola după P:. WPA înseamnă și WPA2 și WPA3; pentru o rețea deschisă scrie `T:nopass` și lasă deoparte partea P:. Dacă numele sau parola conține `\`, `;`, `,`, `:` sau `"`, pune o bară inversă înaintea acelui caracter.

Previzualizarea arată codul așa cum va fi construit. {{ui:qrCode.ok}} îl pune în mijlocul platformei.

Codul este un corp ca oricare altul: mută-l, rotește-l, scalează-l (păstrează lățimea și adâncimea egale, altfel codul se deformează), grupează-l sau fă-l gaură și grupează-l într-o piesă proprie ca să-l gravezi acolo. Scalarea lui scalează întregul cod; fiecare modul rămâne pătrat.

Cardul {{ui:qrCode.title}} din partea de sus a setărilor lui conține textul. Schimbă-l și fă clic pe {{ui:qrCode.regenerate}}: codul este construit din nou acolo unde stă și la lățimea pe care o are acum. Corecția de erori, zona liberă și construcția rămân cum au fost alese; pentru alte alegeri fă un cod nou din bibliotecă.

Scanează codul cu telefonul înainte să printezi și încă o dată după printare. Închis pe fond deschis se citește cel mai bine; un cod deschis pe o placă închisă nu este citit de orice telefon.

## Litere luminoase

{{ui:shape.lightLetters}} face piesele unei inscripții luminoase: numele unui magazin, OPEN pentru cafenea, numele unui copil deasupra patului. Din fiecare literă iese o carcasă, goală pe dinăuntru, cu loc pentru o bandă LED, și un capac deschis la culoare care o închide în față.

Alege {{ui:shape.lightLetters}} în biblioteca de forme, scrie cuvintele în {{ui:lightLetters.text}} și alege un font. Merg și fonturile tale, iar cu Enter începi un rând nou. Imaginea arată inscripția aprinsă: punctele sunt LED-urile, prin trecerile dintre litere merge cablul, iar tușele prea înguste pentru banda ta se fac roșii. Nota de sub imagine numește aceste litere și spune de la ce înălțime a literelor încape banda peste tot.

![Fereastra pentru litere luminoase: cuvântul scris și, în imagine, inscripția aprinsă cu drumul benzii LED.](shot:light-letters)

În loc de text poți lua un {{ui:lightLetters.source.outline}}: selectează mai întâi un corp plat, de exemplu o inimă, o schiță sau un logo importat, și fă clic pe {{ui:lightLetters.useSelection}} sau alege un fișier SVG.

- **{{ui:lightLetters.depth}}:** când LED-urile sunt prea aproape de capac, se văd ca puncte separate. Ca regulă practică, capacul ar trebui să fie cel puțin la fel de departe de LED-uri cât sunt ele unele de altele: circa 17 mm la 60 de LED-uri pe metru, 8 mm la 120. Benzile COB nu au puncte vizibile și pot sta mai aproape. Nota de sub imagine face calculul pentru inscripția ta.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, și atunci luminează și marginea lui, sau {{ui:lightLetters.cover.in}}, la același nivel cu peretele, cu o margine închisă la culoare. Printează-l din filament alb sau translucid, gros de 1 până la 2 mm. {{ui:lightLetters.cover.fused}} este pentru imprimante cu mai multe culori: capacul și peretele ies ca o singură piesă, iar spatele cu banda se apasă la loc din spate.
- **{{ui:lightLetters.clearance}}** și **{{ui:lightLetters.grip}}:** valoarea de pornire este jocul imprimantei tale, după ce l-ai măsurat cu [testul de potrivire](chapter:printing). Nervurile mici de pe capac îl țin fără adeziv. Printează mai întâi o singură literă: când capacul intră prea greu, dă-i mai mult joc, iar când stă prea larg, mărește strângerea.
- **{{ui:lightLetters.section.strip}}:** alege lățimea ei; cele mai multe au 8 sau 10 mm. Așezată plat, luminează drept spre capac, dar o bandă obișnuită nu se îndoaie în lateral, așa că la curbe taie-o la marcaje. {{ui:lightLetters.stripPlace.wall}} urmează orice curbă și încape și în litere mai subțiri. Un canal sau niște șine joase pot arăta pe unde merge. Într-o formă lată, cum ar fi o inimă, trece pe mai multe rânduri.
- **{{ui:lightLetters.section.mounting}}:** o gaură pentru cablu în prima literă sau în fiecare, treceri de la o literă la alta și găuri de șurub sau găuri de cheie în spate. {{ui:lightLetters.base}} leagă literele cu o bară în spatele lor, cu o placă ce le urmează conturul sau cu un dreptunghi; fără legătură, fiecare literă este un corp separat, ceea ce se potrivește inscripțiilor mai mari decât patul de printare.
- **Locuri alese de tine:** punctele albastre din imagine sunt gaura de cablu și găurile de prindere. Trage unul acolo unde îl vrei sau selectează-l și folosește tastele săgeți. O gaură de cablu trasă pe un perete iese prin acel perete, așa că poți scoate cablul și în lateral sau în jos. {{ui:lightLetters.addCable}} și {{ui:lightLetters.addMount}} adaugă câte una, un dublu clic elimină una, iar {{ui:lightLetters.placesReset}} lasă din nou locurile în seama programului.
- **{{ui:lightLetters.section.stand}}:** pentru o inscripție care stă pe un raft sau pe o tejghea. {{ui:lightLetters.stand.each}} te lasă să așezi literele liber, {{ui:lightLetters.stand.linked}} se prind între ele pe laterale cu cozi de rândunică, iar {{ui:lightLetters.stand.whole}} poartă tot cuvântul. Literele intră din spate pe o coadă de rândunică, cu același joc ca al capacelor. Soclul e gol pe dinăuntru: cablul coboară prin baza literei și iese printr-o crestătură din marginea de jos. Cu {{ui:lightLetters.standScrews}} primește găuri pentru fixarea pe o scândură. Imaginea mică îl arată de sus, iar punctele se trag și acolo.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} așază fiecare piesă plat, gata pentru slicer. {{ui:lightLetters.layout.assembled}} arată inscripția terminată.

{{ui:lightLetters.ok}} construiește piesele sub formă de corpuri CAD exacte, într-un singur pachet. Într-un fișier 3MF sau STEP sunt corpuri separate, carcasele de culoare închisă și capacele de culoare deschisă. Inscripția își păstrează setările: {{ui:lightLetters.edit}}, în proprietățile ei, deschide din nou fereastra și o reface acolo unde stă.

Câteva sfaturi pentru montaj: o carcasă închisă la culoare sau neagră ține lumina înăuntru, iar cel mai tare luminează o bandă albă sub un capac alb. Pune banda înainte să apeși capacele la loc și încearc-o mai întâi. Folosește doar benzi de joasă tensiune (5, 12 sau 24 V), cu o sursă de alimentare potrivită, și nu aduce niciodată tensiunea de la rețea într-o carcasă printată. PLA se înmoaie la aproximativ 55 °C; pentru benzi puternice, o vitrină încălzită de soare sau pentru exterior, PETG sau ASA este alegerea mai bună.

## Suport pentru tub LED

{{ui:shape.tubeHolder}} deschide aceeași fereastră pentru o inscripție fără capace: un canal deschis în care se apasă un tub LED, cel flexibil din silicon vândut ca neon flex. La {{ui:lightLetters.form}} treci de la una la alta, așa că orice cuvânt se poate face în ambele feluri.

Ia un corp plat, un SVG sau un text. Merge și o linie care nu e închisă: un SVG fără umplere sau o schiță în care {{ui:sketch.strokeOn}} e pornit. {{ui:lightLetters.way}} hotărăște dacă canalul urmează marginea formei sau mijlocul liniilor ei.

- **{{ui:lightLetters.tubeSize}}** și **{{ui:lightLetters.proud}}:** un tub de 12 mm înălțime care iese 4 mm stă 8 mm în canalul lui.
- **{{ui:lightLetters.bend}}** și **{{ui:lightLetters.corners}}:** un tub îndoit prea strâns se frânge și rămâne întunecat acolo. Canalul se rotunjește pentru el sau tubul se taie în colț. Unde nimic nu ajută, imaginea e roșie, iar nota de sub ea spune de la ce mărime încape tubul.
- **{{ui:lightLetters.endRoom}}** și **{{ui:lightLetters.cutStep}}:** fereastra enumeră bucățile de tăiat, literă cu literă. Un tub nu are ramificații: unde se întâlnesc linii, o bucată trece mai departe, iar cealaltă se termină lângă ea.
- **{{ui:lightLetters.tubeClearance}}** și **{{ui:lightLetters.grip}}:** tipărește întâi o bucată scurtă și încearc-o cu tubul tău; diferă cu câteva zecimi de milimetru.

Fiecare bucată are nevoie de propriile fire. Ele ies prin găurile de la capete și se leagă în spatele inscripției. Cumpără întâi tubul: descrierea lui spune mărimea, raza de îndoire și unde se poate tăia.

## Text pe un arc de cerc

Vrei ca scrisul să nu meargă drept, ci să urmeze marginea unei monede, a unui capac sau a unui inel? Pentru asta există setarea {{ui:prop.textCurved}}.

![Textul urmează un cerc. Toate literele stau pe o linie comună.](shot:curved-text)

Odată ce o activezi, textul merge de-a lungul cercului. Toate literele stau pe aceeași linie de bază, la fel de uniform ca la textul normal. Există cinci setări:

- **{{ui:prop.textRadius}}** (5 până la 5000 mm): Raza cercului pe care merge linia de bază a literelor. Literele rămân unde sunt; se schimbă doar curbura lor. Cursorul merge până la 500 mm; valorile mai mari se tastează în câmp.
- **{{ui:prop.textLetterWidth}}** (25 până la 400 %): Cât de lată este desenată fiecare literă, în procente din propria lățime. Sub 100 literele devin mai înguste, peste 100 mai late; înălțimea lor rămâne, iar arcul pe care îl ocupă crește sau scade odată cu ele. De exemplu pentru un scris înalt și îngust pe o monedă. La textul drept {{ui:prop.textStretch}} face asta prin cadru.
- **{{ui:prop.textFullCircle}}:** Închide cercul: literele sunt răspândite uniform pe tot cercul, deci spațiul dintre ultima literă și prima este același ca între celelalte. Pentru un inel cu date („1 2 3 … 31”), un cadran sau o scală. Dacă textul are spații, și la îmbinare se află un spațiu. Îmbinarea se află în fața mijlocului textului; rotește textul ca s-o muți. Literele își păstrează mărimea, doar un text prea lung pentru cerc devine mai mic. Fără el, un text ocupă cel mult 84 % din cerc. Nu pentru {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Mută textul din partea de sus a cercului în partea de jos. Literele sunt atunci cu capul spre centru.
- **{{ui:prop.textFlipped}}:** Întoarce doar literele ca să le poți citi din cealaltă parte. Textul rămâne la locul lui pe cerc.

Cât timp textul este selectat, un cerc albastru subțire arată cercul pe care merge linia de bază, cu o cruciuliță în mijloc. Ajută la centrarea textului pe un obiect rotund și la găsirea unei raze potrivite. Urmează raza și este doar un ajutor pentru ochi, niciodată parte din model.

**Caseta se potrivește literelor.** Mărimea și mijlocul ei sunt cele ale scrisului, deci măsurile, mânerele, alinierea și verificarea față de volumul de construcție al imprimantei se referă la ce se printează. Un text care își închide cercul ({{ui:prop.textFullCircle}}) păstrează centrul cercului ca mijloc: centrat cu un cilindru sau cu un inel, stă concentric pe el. Când tragi de un mâner, raza și mărimea literelor cresc împreună, deci scrisul nu se deformează. Textul curbat din proiecte salvate mai demult se deschide cu această casetă; literele lui rămân unde erau. Orice alt text curbat merge în jurul unui disc sau inel cu {{ui:inspector.textCentreOnCircle}} din setările lui: așază textul pe corp, fă clic pe el, iar textul se mută astfel încât cercul lui să fie centrat pe acel corp.

> **Sfat:** În partea de sus a cercului literele stau în afara liniei de bază; cu {{ui:prop.textInward}} stau înăuntru, cu capul spre centru. Pentru ca scrisul să încapă pe un disc, raza plus mărimea literelor trebuie să fie mai mică decât raza discului.

## Text pe o curbă proprie

Textul trebuie să urmeze un val sau conturul unei piese în locul unui cerc? Activează {{ui:prop.textPath}} în setările textului. La început textul urmează un val lin. Apasă pe {{ui:inspector.editTextPath}} sau dă dublu clic pe text, iar linia se deschide în vederea schiței, cu celelalte corpuri în jur. Desenează linia cum vrei, cu drepte, arce sau curbe, și încheie schița.

![Un text care urmează propria linie ondulată, văzut de sus, cu comutatorul Pe propria curbă pornit în setări.](shot:text-path)

- Trebuie să fie o singură linie, deschisă sau închisă.
- Textul stă centrat pe linie și se citește de la stânga la dreapta. Pe o linie închisă merge pe exterior, în sensul acelor de ceasornic, cu mijlocul sus.
- **{{ui:prop.textPathUpright}}:** Literele rămân drepte în loc să se încline după linie.
- **{{ui:prop.textPathOtherSide}}:** Pune textul pe partea cealaltă a liniei; atunci merge în sens opus.
- Un text prea lung pentru linie primește litere mai mici. În curbe strânse literele se pot atinge sau suprapune; ajută o curbă mai largă sau mai mult {{ui:prop.textSpacing}}.

Linia rămâne pe loc când schimbi cuvintele sau mărimea literelor. Se vede doar cât timp textul este selectat și nu face niciodată parte din model.

## Braille

{{ui:shape.braille}} transformă textul în puncte în relief de braille englezesc conform ISO 17049. Alege {{ui:braille.grade1}} (implicit, literă cu literă) sau {{ui:braille.grade2}} (prescurtări englezești UEB, încărcat la nevoie) în {{ui:braille.grade}}. Scrie unul sau mai multe rânduri în {{ui:braille.text}}: semnele de majusculă, cifră, literă după cifre și punctuația sunt adăugate automat. Poți lipi direct și caractere braille Unicode cu 6 puncte (`U+2800`–`U+283F`, unde `U+2800` este o celulă goală) la orice alegere, singure sau combinate cu text obișnuit. Modelele cu 8 puncte (`U+2840`–`U+28FF`) și alte caractere neacceptate sunt omise și afișate chiar sub câmp. Un text care este deja braille în formă ASCII (BRF), așa cum îl scrie un program de transcriere sau un font braille, se introduce cu {{ui:braille.gradeAscii}}: fiecare caracter devine o celulă și nu se traduce nimic.

![O placă braille: textul ca puncte pe o placă de bază, cu textul, gradul și placa de bază în setări.](shot:braille)

Valorile implicite respectă ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} și 10,0 mm {{ui:braille.lineSpacing}}. O valoare în afara intervalului ISO 17049 afișează un indiciu discret fără a bloca, iar {{ui:braille.resetIso}} readuce toate cele cinci valori la standard.

Cu {{ui:braille.plate}} activată (implicit), punctele stau pe o placă plană (grosime 2 mm, margine 3 mm) pe care o poți așeza pe un model ca ultim pas. Dezactivează {{ui:braille.plate}} pentru a obține doar punctele pe planul de lucru, gata de grupat cu o suprafață.

Pentru a proteja standardul braille, mânerele de dimensiune nu întind niciodată punctele: cu {{ui:braille.plate}} activată, tragerea sau introducerea lățimii ori adâncimii modifică doar placa pe acea axă (niciodată mai mică decât grila de puncte, punctele rămânând centrate), iar mânerul de înălțime modifică doar {{ui:braille.plateThickness}}. Editarea {{ui:braille.text}} păstrează dimensiunea personalizată a plăcii cât timp punctele încap și o mărește la nevoie; modificarea {{ui:braille.margin}} revine la o bordură uniformă pe toate cele patru laturi. Cu {{ui:braille.plate}} dezactivată, nu se afișează mânere de dimensiune. Până la 1200 de puncte, corpul este un solid CAD exact cu cupole sferice, astfel încât exportul STEP și uneltele pentru muchii funcționează direct.

> **Sfat:** Imprimă cu o duză de 0,4 mm și așază placa plat pe platforma de printare cu punctele în sus — așa ies cele mai fine și mai ușor de citit cupole.
