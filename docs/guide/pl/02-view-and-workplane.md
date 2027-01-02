---
title: Widok i płaszczyzna robocza
summary: Poruszanie się po scenie, patrzenie na wprost i umieszczanie nowych kształtów na dowolnej powierzchni.
---

## Poruszanie się

Myszą:

| Co robisz | Co się dzieje |
| --- | --- |
| przeciągasz prawym przyciskiem | obracasz widok |
| klikasz prawym przyciskiem | na bryle menu z najczęstszymi poleceniami: duplikuj, otwór lub bryła, grupuj, ukryj, zablokuj, usuń i inne; na pustym miejscu Wklej i Zaznacz wszystko |
| przeciągasz środkowym przyciskiem | przesuwasz widok |
| kręcisz kółkiem myszy | przybliżasz i oddalasz |
| trzymasz [[Ctrl]] / [[Cmd]] i przeciągasz lewym przyciskiem | też przesuwasz widok (na touchpadzie MacBooka: przytrzymaj [[Cmd]], dociśnij i przeciągnij). Na Macu przytrzymanie zamiast tego Control obraca widok, bo Control-klik to na Macu prawy klik |
| klikasz dwukrotnie pustą płaszczyznę roboczą albo obok płyty | przesuwasz widok tak, żeby to miejsce znalazło się na środku, a widok obraca się potem wokół niego |
| klikasz prawym przyciskiem, potem {{ui:contextMenu.centreView}} | przesuwa widok tak, że miejsce pod wskaźnikiem, na bryle albo na płaszczyźnie roboczej, trafia na środek; widok obraca się potem wokół niego |

To są własne przyciski myszy layerlinga; za pomocą {{ui:workspace.mouseScheme}} w ustawieniach przełączysz je na styl Fusion, SolidWorks albo twojego slicera (zob. niżej).

Szybkość przybliżania kółkiem ustawia {{ui:workspace.zoomSpeed}} w ustawieniach, w sekcji {{ui:workspace.controls}}: suwak od 1 do 14, na początek 5. Ustawia on kółko, touchpad, dwa palce na ekranie dotykowym i przybliżanie przez przeciąganie; przyciski oraz klawisze [[+]] i [[−]] zawsze przybliżają tymi samymi małymi krokami. Jeden ząbek kółka myszy przybliża tak samo w każdej przeglądarce, a touchpad przybliża zależnie od tego, jak daleko przesuniesz palce. Tuż pod nim {{ui:workspace.panSpeed}} ustawia, jak szybko widok podąża za myszą przy przesuwaniu: suwak od 1 do 9; przy 5, od czego zaczyna, chwycony punkt zostaje pod kursorem.

**Przyciski myszy jak w slicerze.** Jeśli przywykłeś do Bambu Studio albo OrcaSlicer, ustaw w ustawieniach, w sekcji {{ui:workspace.controls}}, {{ui:workspace.mouseScheme}} na {{ui:workspace.mouseSchemeSlicer}}. Przeciągnięcie lewym przyciskiem po pustym miejscu obraca wtedy widok, prawy przycisk przesuwa go tak jak środkowy, a [[Shift]] z przeciągnięciem lewym rysuje ramkę zaznaczenia. Przeciągnięcie bryły nadal ją przesuwa, a krótkie kliknięcie prawym nadal otwiera menu. W szkicu prawy przycisk też przesuwa widok.

**Przyciski myszy jak w twoim programie CAD.** Własny układ layerling jest taki jak w Tinkercadzie i Onshape: prawy przycisk obraca widok, środkowy go przesuwa. Po wybraniu {{ui:workspace.mouseSchemeFusion}} środkowy przycisk przesuwa widok, z Shiftem go obraca, a z Ctrl i Shiftem przybliża i oddala. Po wybraniu {{ui:workspace.mouseSchemeSolidWorks}} środkowy przycisk obraca widok, z Ctrl go przesuwa, a z Shiftem przybliża i oddala. Przeciągnij w górę, aby się zbliżyć, a w dół, aby się oddalić. Prawy przycisk obraca widok w obu układach, kółko przybliża jak zawsze, a lewy przycisk zaznacza i przesuwa. Szkic jest płaski, więc tam środkowy przycisk zawsze go przesuwa.

**Mysz 3D.** SpaceMouse albo inna mysz 3D obraca, przesuwa i przybliża widok 3D: odepchnij nakładkę od siebie, aby przybliżyć, przesuń ją, aby przesunąć widok, przechyl ją do przodu lub do tyłu, aby pochylić widok, i przekręć ją, aby obrócić widok dookoła. Widok pozostaje zawsze poziomy, więc przechylanie nakładki w lewo lub w prawo go nie porusza. W ustawieniach, w sekcji {{ui:workspace.controls}}, kliknij {{ui:workspace.spaceMouseConnect}} i wybierz urządzenie w oknie, które otworzy przeglądarka. Przeglądarka zapamiętuje ten wybór, więc trzeba to zrobić tylko raz. Działa to w Chrome i Edge, które mają dostęp do takich urządzeń. Firefox i Safari go nie mają. Jeśli któryś kierunek działa odwrotnie, zaznacz go pod przyciskiem: przesunięcie na boki, przesunięcie w górę i w dół, powiększenie, pochylenie lub obrót. Niektóre myszy 3D przeglądarka znajduje także jako kontroler do gier; layerling używa wtedy takiej myszy samodzielnie, gdy tylko poruszysz kapslem, bez klikania {{ui:workspace.spaceMouseConnect}} po ponownym uruchomieniu. Mysz używana jako kontroler do gier pamięta zaznaczone kierunki osobno od tych, które obowiązują po {{ui:workspace.spaceMouseConnect}}, bo niektóre urządzenia działają tam odwrotnie; wiersz pod polami mówi, kiedy mysz jest odczytywana w ten sposób. To, jak szybko porusza widokiem, ustawiasz suwakiem {{ui:workspace.spaceMouseSpeed}} pod polami; {{ui:workspace.zoomSpeed}} i {{ui:workspace.panSpeed}} dotyczą tylko zwykłej myszy.

**Mysz 3D przez 3DxWare.** Z 3DxWare, sterownikiem firmy 3Dconnexion, mysz 3D działa w każdej przeglądarce, także w Firefoksie i Safari. Zaznacz {{ui:workspace.spaceMouse3dx}} w sekcji {{ui:workspace.controls}}; w Firefoksie i Safari jest to zaznaczone od początku. Wiersz pod spodem mówi, czy znaleziono 3DxWare; jeśli działa, ale nie zostało znalezione, otwórz raz stronę podaną w tym wierszu i zaakceptuj jej certyfikat. Dopóki 3DxWare jest połączone, to ono porusza widokiem, a mysz nie jest dodatkowo odczytywana innymi sposobami. Odwrócone kierunki i {{ui:workspace.spaceMouseSpeed}} działają na dodatek do ustawień samego 3DxWare; odwrócone kierunki są zapamiętywane osobno dla tego sposobu. Przyciski myszy mogą uruchamiać polecenia layerlinga: ustawisz je w ustawieniach 3DxWare, w pozycji Layerling, gdzie dostępne są polecenia paska narzędzi i widoki, na przykład widok z góry. Własne przyciski widoków 3DxWare obracają widok tak jak kostka widoku. Jeśli coś jest nie tak z ruchem, w tym samym miejscu pomoże {{ui:workspace.spaceMouseReport}}: naciśnij {{ui:workspace.spaceMouseReportRecord}}, poruszaj myszą przez 10 sekund, potem {{ui:workspace.spaceMouseReportSave}} i dołącz plik do zgłoszenia błędu, nagrany raz z zaznaczonym {{ui:workspace.spaceMouse3dx}} i raz bez. W ustawieniach 3DxWare dla Layerling właściwym trybem nawigacji do pracy nad częściami jest Object Mode: pozostałe tryby przelatują kamerą przez scenę i mogą być o wiele za szybkie. Gdy 3DxWare porusza widokiem za szybko, pojawia się komunikat. Pochylanie biegnie dalej ponad najwyższym punktem; gdy zaznaczone jest {{ui:workspace.spaceMouseStopAtTop}}, kończy się pionowo z góry i z dołu, jak przy myszy.

![Strona Sterowanie w ustawieniach, przewinięta do myszy 3D: „Raport o problemie” mówi, co znajdzie się w pliku, a pod spodem jest przycisk Nagraj.](shot:space-mouse-report)

Na tablecie lub telefonie dwa palce przybliżają (rozsuwanie i ściąganie) i przesuwają widok (przesuwanie razem). Jeden palec na pustym miejscu obraca widok, a stuknięcie tam czyści zaznaczenie. Na kształcie lub uchwycie palec działa na projekt, tak jak lewy przycisk myszy. Aby obracać widok palcem, który zaczyna ruch także na kształcie, włącz {{ui:camera.touchRotate}} na pasku widoku. Ten przełącznik pojawia się na urządzeniach z ekranem dotykowym.

Tablet graficzny z piórkiem zachowuje się jak mysz: końcówka to lewy przycisk, a przycisk na obudowie piórka prawy, do obracania widoku i do menu. Klawisze skrótów tabletu można w jego sterowniku przypisać do [skrótów klawiszowych](chapter:shortcuts) layerling.

**Na tablecie pracuj rysikiem, jeśli tylko możesz.** Jego końcówka jest dużo cieńsza od opuszka palca i nie zasłania tego, w co celujesz. Małe punkty, cienkie linie i uchwyty w szkicu, punkty pomiaru i krawędzie trafiasz więc dokładnie, a dłuższa praca mniej męczy. layerling już teraz pozwala palcowi sięgać do punktów, linii, uchwytów i krawędzi nieco dalej niż wskaźnikowi myszy, ale rysik pozostaje dokładniejszy. Dotyczy to piórka, które tablet rozpoznaje jako piórko (S Pen, Apple Pencil i podobne). Zwykły rysik z gumową końcówką ekran traktuje jak palec i nie jest od niego dokładniejszy. Takie pióro chwyta uchwyty zaznaczenia tylko tam, gdzie są, jak mysz, a nie już z odległości palca. Palcem lub piórem suwak przesuwa się tylko wtedy, gdy chwycisz jego gałkę i przeciągniesz w bok: przesunięcie zaczęte w innym miejscu paska przewija panel i zostawia wartość bez zmian.

Tablet nie ma prawego przycisku myszy: przytrzymaj nieruchomo palec przez pół sekundy na kształcie albo na pustym miejscu, a otworzy się to samo menu, co po kliknięciu prawym przyciskiem, na pustym miejscu z poleceniem **Zaznacz wszystko**. **Zaznacz kilka** w tym samym menu zastępuje na tablecie klawisz Shift: każde stuknięcie w bryłę dodaje ją do zaznaczenia albo ją z niego usuwa, aż stukniesz w puste miejsce albo naciśniesz [[Esc]]. Palec na pustym miejscu dalej obraca widok. Uchwyty wokół zaznaczonego kształtu da się złapać palcem także trochę obok nich.

### Kostka widoku

Kostka w lewym górnym rogu pokazuje, skąd patrzysz. Kliknięcie jednej z jej ścian przeskakuje do widoku na wprost z góry, z dołu, z przodu, z tyłu, z lewej albo z prawej. Kliknięcie narożnika kostki pokazuje model ukośnie od tego narożnika, a kliknięcie blisko krawędzi pokazuje go od tej krawędzi, między dwiema ścianami. Miejsce pod wskaźnikiem się podświetla. Widoki na wprost dają też klawisze cyfr od [[1]] do [[6]]. Z wciśniętym [[Shift]] widok dodatkowo przybliża się do zaznaczenia, tak jak po [[Shift]]+[[F]].

Przeciągnij kostkę, aby obrócić widok, tak samo jak przeciąganiem prawym przyciskiem myszy. Gdy nic nie jest zaznaczone, widok obracają też klawisze strzałek: 15° na naciśnięcie, 90° z [[Shift]], 1° z [[Alt]]. Obracają model w stronę, w którą wskazują: [[→]] obraca jego przód w prawo, [[↑]] przechyla jego przód w górę. Z wciśniętym [[Ctrl]] strzałki zamiast tego przesuwają widok po ekranie: o jedną dziesiątą obrazu na naciśnięcie, o połowę z dodatkowym [[Shift]]. Model przesuwa się w stronę, w którą wskazują. Gdy coś jest zaznaczone, strzałki to przesuwają, więc aby obrócić widok, najpierw kliknij puste miejsce. Na ekranie dotykowym działa to jednym palcem, bez włączania {{ui:camera.touchRotate}}.

Poniższe działa, gdy w ustawieniach w sekcji {{ui:workspace.appearance}} włączone jest {{ui:workspace.viewCubeLocksSideView}}; na początku jest wyłączone. Kliknięcie boku kostki lub jeden z klawiszy od [[1]] do [[6]] także blokuje widok na tej stronie, aby wyrównać części: strona jest pokazana płasko, bez perspektywy, a widok przestaje się obracać; przesuwanie i powiększanie nadal działają. Pokazuje to kłódka w rogu kostki. [[Esc]], kliknięcie kłódki lub tej samej strony jeszcze raz wraca do widoku, który był wcześniej. {{ui:camera.home}}, róg lub krawędź kostki, przeciągnięcie kostki i klawisze strzałek też kończą blokadę, ale bez powrotu.

### Pasek widoku

Przy lewej krawędzi jest wąski pasek. Wszystkie jego przyciski od góry na jednym obrazku; przycisk nad tabelą drukuje ją na jednej kartce do położenia obok komputera albo zapisuje jako PDF:

{{print-table}}

| | Przycisk | Co robi | Klawisz |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Cała scena w widoku | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Przybliża do zaznaczenia; bez zaznaczenia cała scena | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Przybliża o krok | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Oddala o krok | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Jeden palec obraca widok, także na kształcie (tylko ekrany dotykowe) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Które uchwyty sięga palec: wszystkie, przesuwanie, rozmiar, obrót albo żadne (tylko ekrany dotykowe) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Płaski widok bez perspektywy albo z powrotem | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Drugi widok we własnym oknie |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Paski przewijania, które przesuwają widok |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Ukrywa płytę z siatką, by spojrzeć od spodu |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Ile rysuje się wokół modelu: notatki, wymiary, siatka i więcej | [[V]] przytrzymany pokazuje wszystko |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Kładzie płaszczyznę roboczą na ścianie | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Szkic z obrysu klikniętej ściany |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Szkic z obrysu zaznaczenia |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Obraca widok prosto na płaszczyznę roboczą | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Ukrywa płaszczyznę roboczą na ścianie (tylko gdy nie jest na swoim zwykłym miejscu na płycie bazowej) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Odkłada płaszczyznę roboczą z powrotem na płytę (tylko gdy nie jest tam na swoim zwykłym miejscu) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Rozcina widok, by zajrzeć do środka |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Mierzy między punktami i krawędziami |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Przykłada kątownik z podziałką do narożnika |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Mierzy kąt między punktami lub ścianami albo linii względem osi |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Umieszcza notatkę w projekcie | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Pokazuje lub ukrywa notatki i punkty odniesienia | [[Shift]]+[[N]] |

Niektóre przyciski są tylko tam, gdzie działają: dwa dla palców na ekranie dotykowym, drugi widok na komputerze, a oko i strzałka płaszczyzny roboczej, gdy nie jest ona na swoim zwykłym miejscu na płycie bazowej. Gdy {{ui:workspace.measureBar}} jest włączone, miarka, kątownik i kątomierz stoją we własnym pasku (przekrój przenosi się tam również tylko wtedy, gdy pasek widoku jest ukryty).

Dokładniej:

- {{ui:camera.home}} pokazuje z powrotem całą scenę. Klawisz to [[Home]], a gdy nic nie jest zaznaczone, robi to też [[F]].
- {{ui:camera.focusSelection}} przybliża do zaznaczenia ([[F]] lub [[Shift]]+[[F]]). Gdy nic nie jest zaznaczone, mieści w widoku całą scenę, tak jak [[F]].
- {{ui:camera.zoomIn}} i {{ui:camera.zoomOut}} przybliżają krok po kroku, podobnie jak klawisze [[+]] i [[−]].
- {{ui:camera.orthographic}} przełącza na płaski widok, w którym równoległe krawędzie zostają równoległe. Do mierzenia i wyrównywania krawędzi bywa wygodniejszy od widoku perspektywicznego. [[O]] przełącza w obie strony, a drugie kliknięcie przywraca poprzedni widok.
- {{ui:camera.secondView}} otwiera drugi widok projektu we własnym oknie, opisanym niżej. Drugie kliknięcie je zamyka.
- {{ui:camera.showScrollbars}} pokazuje pasek przewijania u dołu widoku i drugi wzdłuż jego prawej krawędzi. Każdy pasek pojawia się tylko wtedy, gdy płyta lub część wykracza poza widok w jego kierunku. Przeciągnij pasek, aby płynnie przesuwać widok, kliknij strzałkę na jego końcu, aby przesunąć go odrobinę (przytrzymaj, aby przesuwać dalej), albo kliknij obok paska, aby przesunąć o prawie cały widok. Nic się nie obraca, a w przeciwieństwie do klawiszy strzałek paski działają także przy zaznaczonej części - przydatne z bliska przy drobnych szczegółach. Drugie kliknięcie je ukrywa; to, czy projekt otwiera się z nimi, decyduje {{ui:workspace.startWithScrollbars}} w ustawieniach. Ta przeglądarka dodatkowo zapamiętuje wybór.
- {{ui:camera.hideWorkplane}} (oko nad siatką) ukrywa płytę z siatką, żeby obejrzeć projekt od spodu. Zmienia się tylko widok: nowe kształty dalej trafiają na płaszczyznę roboczą. Drugie kliknięcie pokazuje ją z powrotem. Gdy płaszczyzna robocza leży na ścianie, nazywa się {{ui:camera.hideBuildPlate}} i ukrywa tylko stół roboczy: płaszczyzna robocza na ścianie zostaje, ma własne oko, {{ui:camera.hideFaceWorkplane}}. To także polecenie w wyszukiwarce poleceń, więc własny skrót klawiszowy może je przełączać.
- {{ui:camera.placeWorkplane}}, narzędzie Zmierz i kątownik to osobne narzędzia, opisane niżej i w rozdziale [Pomiary i notatki](chapter:measuring-and-notes).

Mała strzałka na samej górze paska ukrywa go, jeśli przeszkadza. Ten sam przycisk, przeciągnięty, przenosi pasek w dowolne miejsce edytora, także w szkicu, a dwukrotne kliknięcie odkłada go z powrotem. Podgląd 3D obracanego szkicu przesuwa się tak samo za swój tytuł.

{{ui:workspace.viewBarButtons}} w ustawieniach zdejmuje z paska przyciski, których nigdy nie używasz: jedno pole wyboru przy każdym przycisku, a {{ui:workspace.ribbonShowAll}} przywraca wszystkie. Klawisze i wyszukiwanie poleceń nadal uruchamiają to, co zostało zdjęte.

Gdy widok nie jest dość wysoki na pasek w jednej kolumnie, pasek ustawia się w dwóch, żeby żaden przycisk nie zniknął pod dolną krawędzią. Większe elementy sterujące ({{ui:workspace.toolbarSize}}) potrzebują więcej wysokości; z włączonym {{ui:workspace.measureBar}} pasek jest krótszy o trzy przyciski i zostaje w jednej kolumnie także w niższym widoku.

Projekt otwiera się tak, jak go zostawiłeś: kąt, przybliżenie i położenie widoku zapamiętuje ta przeglądarka, więc kontynuujesz tam, gdzie skończyłeś, także po powrocie do strony startowej albo zamknięciu strony. Zapisany plik (.lyl) zabiera widok ze sobą, więc także gdzie indziej otworzy się w tym widoku. Widok nie należy do historii cofania.

W każdym projekcie możesz też zachować cztery własne widoki. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] lub [[Shift]]+[[0]] zapisuje widok dokładnie taki, jaki jest - kąt, położenie, przybliżenie oraz widok płaski albo perspektywiczny - pod tym klawiszem, a sam klawisz ([[7]], [[8]], [[9]] lub [[0]]) przywraca go. Komunikat w lewym górnym rogu potwierdza zapis; ponowny zapis pod tym samym klawiszem zastępuje widok. Tak jak widok opisany wyżej, zapisane widoki zostają z projektem w tej przeglądarce i są zabierane w zapisanym pliku (.lyl). Nie należą do historii cofania.

### Poziom szczegółów

{{ui:detail.title}} na pasku widoku otwiera suwak określający, ile jest rysowane wokół modelu, od {{ui:detail.level5}} do {{ui:detail.level1}}. {{ui:detail.level4}} pomija notatki i etykiety płyty, {{ui:detail.level3}} także punkty odniesienia, odległości przy przesuwaniu i od początku układu oraz wysokość nad płytą, {{ui:detail.level2}} także wymiary zaznaczenia, linie przyciągania i strzałki osi, a {{ui:detail.level1}} także siatkę. {{ui:detail.distances}} obejmuje odległości przy przesuwaniu, od początku układu i wysokość nad płytą, natomiast {{ui:detail.dimensions}} obejmuje pola wymiarów zaznaczenia (szerokość, głębokość, wysokość) oraz kąty.

![Okno poziomu szczegółów: u góry suwak, a pod nim osobny przełącznik dla każdego elementu rysowanego wokół modelu.](shot:detail-level)

Pod suwakiem każdy z tych elementów ma własny przełącznik; po zmianie któregoś poziom nazywa się {{ui:detail.own}}. {{ui:detail.handles}}, czyli kwadraty i strzałki przy zaznaczeniu, zostają na każdym poziomie, dopóki ich tu nie wyłączysz. To, co wyłączysz w ustawieniach, pozostaje wyłączone na każdym poziomie. Przytrzymanie [[V]] na chwilę pokazuje wszystko, także to, co ukryły [[Q]] i [[Shift+Q]]. Pole kliknięte w tym czasie pozostaje otwarte po puszczeniu klawisza. Zmienia się tylko widok: przyciąganie i pomiary działają dalej, pomiary miarki są zawsze widoczne, a projekt i eksport się nie zmieniają. Szkic ma własny suwak dla notatek, krawędzi innych części, wymiarów i siatki, a ta przeglądarka pamięta oba.

### Drugi widok we własnym oknie

{{ui:camera.secondView}} otwiera okno, które pokazuje ten sam projekt przez własną kamerę, więc widzisz go z dwóch stron naraz - na przykład z przodu, gdy pracujesz od góry. Każda zmiana w edytorze od razu się tam pojawia; sam projekt zmienia się tylko w głównym oknie i tam też zostają uchwyty. W drugim oknie mysz i kostka widoku obracają jego widok tak jak tutaj, podobnie klawisze: [[1]] do [[6]], [[F]], [[Home]], [[O]], [[+]] i [[−]], strzałki do obracania ([[Alt]]: 1°) i [[Ctrl]] ze strzałkami do przesuwania. [[F]] przybliża tam to, co jest zaznaczone w edytorze. Działają tam też cztery zapisane widoki projektu: [[7]], [[8]], [[9]] i [[0]] je przywracają, a [[Shift]] z jednym z tych klawiszy zapisuje pod nim widok tego okna - dla obu okien. Jego własny pasek widoku ma {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} i {{ui:camera.hideWorkplane}}, które działają tylko na to okno. Okno otwiera się tam, gdzie je zostawiłeś, w tym samym rozmiarze, i zamyka się razem z edytorem. Na telefonach i tabletach przycisk się nie pokazuje.

## Zajrzyj do środka: widok przekroju

{{ui:camera.sectionView}}, narzędzie cięcia pod przyciskami płaszczyzny roboczej, rozcina widok wzdłuż płaszczyzny, żeby sprawdzić ścianki, wnęki i części, które w siebie wchodzą. Nic nie jest naprawdę cięte: projekt, jego pliki i każdy eksport zostają całe. Tam, gdzie płaszczyzna przechodzi przez bryłę, przekrój jest wypełniony nieco ciemniejszym kolorem bryły, a otwór w niej zostaje pusty, dzięki czemu widać, co jest pełne, a co puste; wypełniona powierzchnia pojawia się chwilę po zatrzymaniu płaszczyzny. W sekcji {{ui:camera.sectionCutFace}} wybierasz wygląd przekroju: {{ui:camera.sectionCutFaceHatch}}, ustawienie domyślne, kreskuje go jak rysunek, a bryła leżąca wewnątrz innej jest kreskowana w drugą stronę, więc obie się od siebie odróżniają; {{ui:camera.sectionCutFaceFill}} wypełnia go jednym kolorem; {{ui:camera.sectionCutFaceOpen}} zostawia go otwartym i widzisz wnętrze powłoki bryły. Wybór obowiązuje dla każdego projektu.

![Okno narzędzia Widok przekroju obok bryły przeciętej wzdłuż osi X: przekrój pokazuje otwór w środku.](shot:section-view)

- Wybierz oś, w poprzek której stoi płaszczyzna: X (szerokość), Y (głębokość) albo Z (wysokość), tak jak w polach pozycji. Płaszczyzna zaczyna na środku projektu.
- {{ui:camera.sectionOrientation}} określa, czym kierują się te osie. {{ui:camera.sectionOrientationWorld}} bierze osie projektu. {{ui:camera.sectionOrientationWorkplane}} bierze osie płaszczyzny roboczej: Z tnie wtedy równolegle do niej, X i Y prostopadle, a pozycja liczy się od jej początku. Gdy płaszczyzna robocza leży na pochyłej ścianie, tniesz tak równolegle do tej ściany, a przekrój przesuwa się, gdy przestawisz płaszczyznę roboczą. {{ui:camera.sectionOrientationView}} ustawia płaszczyznę przodem do ekranu: usuwa to, co leży przed nią, a suwakiem przesuwasz ją w kierunku patrzenia głębiej w projekt, na przykład aby dotrzeć do zasłoniętej części i ją kliknąć. Gdy obrócisz widok, przekrój obraca się razem z nim; powiększanie i przesuwanie widoku zostawiają go na miejscu. Wyłącz {{ui:camera.sectionFollowView}}, aby zatrzymać przekrój i obejrzeć powierzchnię przekroju z boku.
- {{ui:camera.sectionMoveWithCamera}}, pod {{ui:camera.sectionFollowView}} i początkowo wyłączone, przesuwa przekrój jak w Blenderze: zachowuje swoją odległość przed kamerą, więc przybliżanie tnie głębiej, a położenie to właśnie ta odległość. Gdy przekrój jest włączony, klawisze `[` / `]` przesuwają go o 1 mm w tył lub głębiej ([[Shift]] / `{` `}`: 10 mm), a [[Alt]] z kółkiem myszy robi to samo, przy otwartym lub zamkniętym panelu; gdy używasz pędzla do malowania, klawisze należą do pędzla.
- {{ui:camera.sectionCoarse}} przesuwa płaszczyznę przez cały projekt, {{ui:camera.sectionFine}} przesuwa ją odrobinę w jedną lub drugą stronę od miejsca, w którym stoi, o dziesiąte części milimetra. Położenie możesz też wpisać.
- {{ui:camera.sectionTop}} i {{ui:camera.sectionBottom}} obok pozycji ustawiają płaszczyznę tuż wewnątrz góry lub dołu zaznaczenia, a bez zaznaczenia całego projektu, na przykład by mierzyć dokładnie przy krawędzi. Przy X i Y oraz z osiami widoku nazywają się {{ui:camera.sectionMax}} i {{ui:camera.sectionMin}}.
- Przycisk obok osi pokazuje drugą stronę cięcia, {{ui:camera.sectionReset}} ustawia płaszczyznę z powrotem na środku, a {{ui:camera.sectionShowPlane}} ukrywa niebieską płaszczyznę.
- To, co odsłania cięcie, łącznie z wewnętrznymi ściankami, możesz klikać i zaznaczać.
- {{ui:camera.sectionWorkplane}} kładzie płaszczyznę roboczą na cięciu. Leży ona w płaszczyźnie przekroju i jest zwrócona na zewnątrz bryły, która zostaje, jak ściana zostawiona przez cięcie. Jeśli potem przełączysz się na szkic, zacznie się dokładnie tam, a blady kontur pokaże przekrój, wzdłuż którego możesz rysować i do którego się przyciągać. Tak na przykład naszkicujesz pokrywkę pasującą do wnęki, którą odsłonił przekrój. Przycisk obok osi wybiera, która strona zostaje, a tym samym, w którą stronę zwrócona jest płaszczyzna robocza. Płaszczyznę roboczą przywracasz na płytę bazową jak zwykle.
- {{ui:camera.sectionSketch}} zaczyna nowy szkic bezpośrednio na przekroju, w którym kontury przekroju już leżą jako linie: otwór przychodzi jako prawdziwy okrąg, zaokrąglony narożnik jako łuk. Zmień je, usuń to, czego nie potrzebujesz, rysuj dalej i zakończ: bryła wyrasta z przekroju w stronę, która jest odcięta, więc część, która ma pasować do innej, na przykład pokrywka, wkładka albo uszczelka, zaczyna się od konturu właśnie tej części. Przycisk obok osi wybiera tę stronę. Tak jak przy SVG liczą się tylko widoczne bryły, a otwory są już odjęte.
- {{ui:camera.sketchFromFace}}, przycisk obok {{ui:camera.placeWorkplane}}, robi to samo jednym kliknięciem, bez widoku przekroju: kliknij go, a potem płaską powierzchnię części. Na tej powierzchni zaczyna się nowy szkic z jej obrysem i każdym otworem, otwory jako prawdziwe okręgi; liczy się tylko kliknięta część. Po zakończeniu bryła wyrasta z powierzchni na zewnątrz, więc płyta lub pokrywa, która musi pasować do otworów na śruby innej części, zaczyna się dokładnie od tych otworów. [[Esc]] lub drugie kliknięcie przycisku anuluje. Ściana to to, co łączy się wzdłuż krawędzi: reszta leżąca w tej samej płaszczyźnie, na przykład druga ściana dotykająca jej tylko narożnikiem albo przekrój, który płaszczyzna zrobiłaby dalej w głębi części, zostaje pominięta.
- {{ui:camera.sketchFromOutline}}, obok, bierze całe obiekty zamiast jednej powierzchni: zaznacz jeden lub kilka i kliknij go. Ich obrys, widziany prostopadle do płaszczyzny roboczej, staje się nowym szkicem na płaszczyźnie roboczej, z otworami przelotowymi. Gdy płaszczyzna robocza leży na stole, jest to obrys z góry; dla widoku z boku połóż najpierw płaszczyznę roboczą na bocznej powierzchni. Ukryte obiekty zostają pominięte, a zaznaczony otwór wycina pozostałe jak przy eksporcie.
- {{ui:camera.sectionMeasure}} mierzy bezpośrednio na przekroju: kontur robi się niebieski, a dwa kliknięcia na nim podają odległość oraz jej składowe wzdłuż obu osi płaszczyzny. Oba punkty przyciągają się do konturu, najpierw do narożników. Gdy drugie kliknięcie trafi w dowolne miejsce przeciwległej ścianki, przyciąga się prostopadle do pierwszego punktu, więc grubość ścianek, szczeliny i luzy odczytasz bez dokładnego celowania. Trzecie kliknięcie zaczyna następny pomiar, [[Esc]] kończy mierzenie. Znikają wtedy także punkty i nie wracają następnym razem; przycisk z koszem obok liczby usuwa punkty bez kończenia mierzenia. Przesunięcie płaszczyzny czyści pomiar. Na okrągłym konturze, na przykład przekroju walca lub otworu, mały krzyżyk oznacza środek, który też się przyciąga. Kliknij punkt na okręgu, potem zbliż się do punktu naprzeciwko: drugie kliknięcie trafi dokładnie po drugiej stronie środka, a liczba pokaże Ø, czyli średnicę. Od środka do punktu na okręgu dostaniesz R, czyli promień. Gdy pierwszy punkt leży na okręgu, przerywany pierścień pokazuje punkt naprzeciwko, a przyciąga się on już z nieco większej odległości.
- {{ui:camera.sectionExportSvg}} zapisuje kontury na płaszczyźnie cięcia jako SVG w skali 1:1, dla lasera, plotera, szablonu albo uszczelki. Przekrój X jest widziany z prawej, przekrój Y z przodu, a przekrój Z z góry. Tak jak w eksporcie, trafiają tam tylko widoczne bryły, otwory są już odjęte, a bryły w tym samym kolorze łączą się w jeden kontur. Każdy kolor zostaje osobną ścieżką bez wypełnienia, więc oprogramowanie lasera rozdziela je na warstwy.

Okno narzędzia jest przypięte do swojego przycisku. Jeśli coś zasłania, przeciągnij je za pasek tytułu w dowolne miejsce na płaszczyźnie roboczej, a następnym razem otworzy się tam. Dwukrotne kliknięcie paska tytułu albo upuszczenie okna przy przycisku odkłada je na miejsce.

X i [[Esc]] zamykają okno, a gdy trwa pomiar, [[Esc]] najpierw go kończy. Przekrój zostaje, dopóki nie wyłączysz go przyciskiem {{ui:camera.sectionActive}}, nie klikniesz jego przycisku na pasku, gdy okno jest otwarte, albo nie wrócisz do przeglądu projektów. Dopóki jest włączony, jego przycisk pozostaje podświetlony. Wszystko, co umieścisz po odciętej stronie, pokaże się dopiero po wyłączeniu przekroju. Tablet nie ma klawisza [[Esc]], dlatego okno ma tam dwa dodatkowe przyciski: {{ui:camera.sectionBack}} kończy trwający pomiar, a jeśli żaden nie trwa, zamyka okno, a {{ui:camera.sectionConfirm}} zamyka okno jednym krokiem. Na komputerze ich nie widać.

## Płaszczyzna robocza

Nowe kształty ustawiają się na płaszczyźnie roboczej. Na początku to płyta bazowa z siatką. Możesz ją jednak położyć na dowolnej powierzchni, żeby umieścić coś na boku albo na skośnej ścianie.

1. Naciśnij [[W]] albo kliknij {{ui:camera.placeWorkplane}}.
2. Najedź myszą na ścianę bryły. Podświetli się.
3. Kliknięcie kładzie tam płaszczyznę roboczą. Wszystko, co teraz dodasz, stanie na tej ścianie.

![Płaszczyzna robocza na pochyłości klina: jej siatka biegnie wzdłuż pochyłości, a nowy walec stoi na niej prostopadle.](shot:workplane-on-slope)

Jeśli zamiast tego klikniesz pustą płytę, płaszczyzna robocza znów będzie zwykła: cała płyta z siatką, początek układu pośrodku. Jeśli podczas klikania przytrzymasz [[Alt]], płaszczyzna robocza położy się płasko w klikniętym miejscu, na siatce przyciągania. Nowe kształty i zakończony szkic, także obrotowy, pojawią się wtedy tam, a nie na środku płyty. Dopóki płaszczyzna robocza leży tak płasko na płycie, płyta pokazuje tylko swój obrys: dwie siatki w tej samej płaszczyźnie dawałyby migoczący wzór.

Na ścianie początek płaszczyzny roboczej przyciąga się zwykle do siatki. Kliknij blisko narożnika ściany, a usiądzie dokładnie na tym narożniku. Blisko krawędzi położy się na krawędzi, a siatka ustawi się wzdłuż niej. Tak celowo wybierasz kąt siatki. Bez narożnika i krawędzi siatka na leżącej ścianie biegnie równolegle do bryły, więc na obróconym prostopadłościanie jest obrócona razem z nim.

Podczas umieszczania kliknięcie obok płyty albo [[Esc]] przywraca płaszczyznę roboczą na płytę bazową. Jeszcze szybciej działa {{ui:camera.resetWorkplane}}: przycisk ze strzałką w dół na pasku widoku pod okiem, widoczny, dopóki płaszczyzna robocza nie jest na swoim zwykłym miejscu. [[Shift]]+[[W]] kładzie ją od razu na górnej ścianie zaznaczonej bryły. [[Alt]]+[[W]] w każdej chwili przywraca ją na płytę bazową, niezależnie od tego, czy coś jest zaznaczone. Jeśli podczas klikania przytrzymasz [[Shift]], płaszczyzna będzie zwrócona w przeciwną stronę.

Dopóki płaszczyzna robocza leży na ścianie, obok {{ui:camera.placeWorkplane}} pojawia się oko. Ukrywa ono płaszczyznę roboczą, nie zdejmując jej, żeby projekt był lepiej widoczny: nowe kształty dalej trafiają na tę ścianę, a obracanie dalej odbywa się wokół niej. Kliknięcie oka pokazuje ją z powrotem, podobnie jak położenie nowej płaszczyzny roboczej. Uchwyty rozmiaru prostopadłościanu też podążają za płaszczyzną roboczą, która stoi na jednym z jego boków: uchwyty narożne i krawędziowe leżą na tej ścianie, a każdy zmienia tę szerokość, długość albo wysokość prostopadłościanu, która biegnie wzdłuż niego. Uchwyt na środku ściany zmienia wymiar w poprzek niej. Kilka zaznaczonych brył również podąża za płaszczyzną roboczą na ścianie, spodzie, skosie albo obróconą na powierzchni: rosną wzdłuż jej osi tak, jak ciągniesz za uchwyt, i pozostają na ścianie, na której stoją, także przy wpisywaniu wymiarów.

Aby spojrzeć prostopadle na płaszczyznę roboczą, naciśnij [[P]] albo kliknij {{ui:camera.lookOntoWorkplane}} obok {{ui:camera.placeWorkplane}} na pasku widoku. Widok obraca się, aż zobaczysz płaszczyznę na wprost, od strony, w którą rosną nowe kształty, z jej początkiem pośrodku. Na płycie bazowej to widok z góry.

## Stoły robocze

Gdy projekt zawiera więcej, niż zmieści jeden stół, na przykład pudełko z pokrywką i wkładkami, może mieć kilka stołów roboczych. Kliknij {{ui:editor.tool.buildPlates}} w grupie {{ui:editor.group.arrange}} albo wybierz {{ui:plates.moveTo}} w menu prawego kliknięcia na bryłę. U dołu widoku pojawia się pasek z jednym przyciskiem na stół; liczba na nim mówi, ile brył stoi na stole.

![Dwa stoły robocze obok siebie, na każdym po jednej bryle.](shot:build-plates)

- Każdy stół jest tak duży jak płaszczyzna robocza, a stoły leżą obok siebie na prawo od pierwszego, 20 mm od siebie. Bryła należy do stołu, na którym stoi środek jej podstawy, więc po przeciągnięciu na drugą stronę trafia na inny stół. Projekt ma do 12 stołów.
- Kliknięcie stołu na pasku pokazuje go, a nowe kształty, importowane pliki i wklejone części trafiają potem na niego. {{ui:plates.showAll}} pokazuje wszystkie. Dwukrotne kliknięcie stołu lub {{ui:plates.rename}} nadaje mu nazwę, np. „Pokrywka”, która jest napisana na stole. Dwukrotne kliknięcie innego stołu w widoku 3D lub {{ui:contextMenu.centreView}} czyni go aktywnym stołem.
- {{ui:plates.selectBodies}}, przycisk za {{ui:plates.remove}}, zaznacza wszystkie widoczne bryły na aktywnej płycie. Tak cała płyta trafia do innego projektu: zaznacz ją, naciśnij [[Ctrl]]+[[C]], aby skopiować, lub [[Ctrl]]+[[X]], aby wyjąć, otwórz drugi projekt, kliknij płytę, na którą ma trafić, i naciśnij [[Ctrl]]+[[V]]. Części lądują na tej płycie ułożone jak wcześniej. [[Delete]] zamiast tego opróżnia płytę.
- Nowy szkic na stole też zaczyna się na aktywnym stole: obszar szkicu pokazuje ten stół z jego bryłami, a gotowa bryła stoi właśnie tam.
- {{ui:plates.moveLeft}} i {{ui:plates.moveRight}} zmieniają kolejność, a bryły przesuwają się ze swoim stołem. {{ui:plates.remove}} usuwa aktywny stół; jego bryły trafiają na pierwszy stół w to samo miejsce. Aktywny staje się następny stół albo poprzedni, jeśli usunięty był ostatni, a widok obraca się ku niemu.
- {{ui:plates.hide}} ukrywa lub pokazuje wszystkie bryły na aktywnym stole wraz z jego powierzchnią przy wielu stołach, w jednym kroku cofania ([[Ctrl]]+[[Z]]). [[Shift]] i kliknięcie ukrywa pozostałe stoły lub przywraca je; ukryte bryły nie są eksportowane.
- {{ui:plates.arrange}} układa zaznaczone bryły, albo wszystkie, rząd po rzędzie na stołach, największe najpierw, 5 mm od siebie, i dodaje stoły, dopóki są potrzebne. Bryła większa niż stół zostaje na miejscu.
  Zaznaczenie zaczyna na stole, na którym stoi, albo na aktywnym stole, gdy leży na kilku, i idzie dalej na kolejne stoły, nigdy z powrotem na wcześniejsze; co nie znajdzie tam miejsca, zostaje na miejscu.
- {{ui:plates.perRow}}, lista obok, ustala, ile stołów stoi w rzędzie: osiem stołów może stać w dwóch rzędach po cztery. Następny rząd leży przed nim, a bryły przesuwają się ze swoim stołem; Cofnij przywraca rzędy i bryły razem.
- {{ui:plates.export}} zapisuje aktywny stół jednym kliknięciem jako 3MF, pod nazwą stołu i niezależnie od zaznaczenia. [[Shift]] i kliknięcie otwiera okno eksportu z wybranym stołem, dla innego formatu.
- Przy wybranej drukarce każda bryła jest sprawdzana względem własnego stołu, a wysokość druku liczy się od najniższej bryły na tym stole. Stół z bryłą, która się nie mieści, pokazuje swoją liczbę na czerwono.
- We właściwościach X i Y liczą się od środka własnego stołu bryły.

Okno eksportu oferuje wtedy {{ui:export.plates}}: wszystkie stoły w jednym pliku, obok siebie jak w projekcie; jeden plik na stół (STL, 3MF i OBJ), pobierane spakowane w ZIP, a przez {{ui:export.saveToShared}} zapisywane w folderze jako osobne pliki; albo pojedynczy stół, ustawiony w miejscu pierwszego. Slicer otwiera każdy plik jako jeden stół, więc aby drukować stoły po kolei, użyj plików na stół. W OrcaSlicerze polecenie „Ustaw” w pliku 3MF wszystkich stołów kładzie bryły, które nie mieszczą się razem na jednym stole, po jednej na stół. Przenoszenie brył między stołami, ich rozkładanie, porządkowanie stołów i usuwanie stołu można cofnąć; dodawanie pustego stołu i nazywanie stołu zapisują się z projektem bez kroku cofania.

## Siatka i przyciąganie

Siatka pokazuje rozmiar płyty. W prawym dolnym rogu jest **krok przyciągania**: przesuwanie i skalowanie przyciągają się co tyle, na przykład co 1 mm. Zmniejsz go do precyzyjnej pracy, zwiększ do zgrubnego rozmieszczania. {{ui:editor.tool.snapToGrid}} na wstążce przesuwa potem zaznaczone kształty na najbliższe przecięcie siatki. Podczas przesuwania kształty przyciągają się też do innych kształtów, zobacz [Zaznaczanie i rozmieszczanie](chapter:select-and-arrange). Bez myszy: [[Alt]]+[[1]] do [[Alt]]+[[0]] wybierają tę pozycję menu ([[Alt]]+[[1]] wyłącza przyciąganie), a [[,]] i [[.]] zmieniają krok o jeden rozmiar na drobniejszy albo grubszy. Działa to też w szkicu.
Krótkie kliknięcie środkowym przyciskiem myszy, bez ruszania myszą, otwiera menu kroku przyciągania tuż przy wskaźniku, także w szkicu; przeciąganie z wciśniętym środkowym przyciskiem nadal przesuwa widok. W edytorze 3D jego wiersz tytułu ma też przełącznik mm / in, więc przełączasz między milimetrami a calami, a menu się nie zamyka.

> **Wskazówka:** Gdy dokładnie dopasowujesz części, przestań obracać widok. Klawiszami cyfr przejdź do widoku na wprost z góry albo z przodu i naciśnij [[O]], aby włączyć płaski widok. Wtedy od razu widać, czy dwie krawędzie naprawdę są na równo.

### Okno ustawień

Koło zębate w wierszu tytułu ({{ui:editor.workspaceSettings}}) otwiera ustawienia. Po lewej jest dziewięć sekcji: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} i {{ui:backups.settingsTitle}}. Każda zmiana działa od razu. {{ui:workspace.makeDefault}} na dole zapisuje bieżące ustawienia jako domyślne, żeby nowy projekt z nimi zaczynał. Otwierany plik przynosi własne ustawienia, a {{ui:workspace.useMyDefault}} obok nakłada na otwarty projekt Twoje zapisane kolory, siatkę, dokładność, siatkę przyciągania i resztę, zachowując jego jednostki i skalę (dokładność i siatka przyciągania przechodzą przy tych samych jednostkach). Jeśli Twoje ustawienia domyślne mają drukarkę, przychodzi ona razem z rozmiarem swojego stołu, a bez niej projekt zachowuje swoją płytę i drukarkę. {{ui:workspace.close}} w prawym górnym rogu zamyka okno. Ta część omawia ustawienia po kolei. Na stronie startowej {{ui:dashboard.settings}} u góry otwiera to samo okno bez projektu: tam każda zmiana trafia od razu do twoich domyślnych ustawień nowych projektów, a przycisków przenoszących ustawienia między projektem a domyślnymi nie ma. Obszary należące do tej przeglądarki, np. {{ui:backups.settingsTitle}}, też tam są; brakuje tylko tego, co wymaga otwartego projektu: listy wcześniejszych wersji, list przycisków wstążki i ulubionych, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} oraz nagrywania myszy 3D.

{{ui:profiles.title}} powyżej przechowują kilka zestawów ustawień, na przykład po jednym dla każdej drukarki. {{ui:profiles.save}} zapisuje ustawienia okna pod nazwą, do dwunastu w tej przeglądarce; {{ui:profiles.apply}} nakłada je na otwarty projekt jak {{ui:workspace.useMyDefault}}, razem z drukarką, jej stołem i krokiem przyciągania. Plik ustawień zabiera je ze sobą.

{{ui:workspace.exportSettings}} zapisuje ustawienia okna w pliku (layerling-settings-<data>.json): kolory, siatkę, cienie, kamerę i domyślne wartości kształtów, razem z motywem, rozmiarem paska narzędzi, rogiem kostki widoku, kolorami kształtów i luzem każdej drukarki. Na innym komputerze lub po utracie danych przeglądarki {{ui:workspace.importSettings}} wczytuje plik ponownie: staje się Twoją wartością domyślną dla nowych projektów i jest nakładany na otwarty projekt jak {{ui:workspace.useMyDefault}}. Twoje własne klawisze ze skrótów klawiszowych też trafiają do pliku.

{{ui:workspace.search}} nad działami znajduje ustawienie, nawet jeśli nie wiesz, w którym jest dziale. Wpisz **zoom**, a ustawienia, które go dotyczą, pojawią się po prawej, ze wszystkich działów jedno pod drugim, i możesz je tam od razu zmienić. Przeszukiwane są nazwy, opisy i pozycje menu, a ustawienie znajdują też popularne inne słowa (kółko myszy, tryb ciemny). Liczba obok działu mówi, ile ustawień w nim znaleziono, a kliknięcie działu otwiera go w całości z zaznaczonymi trafieniami. [[Esc]] albo krzyżyk czyści wyszukiwanie.

### Wygląd: motyw i kostka widoku

{{ui:workspace.theme}} ustawia kolory całego programu: {{ui:workspace.themeSystem}} podąża za komputerem, pozostałe to {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} i {{ui:workspace.themeGraphite}}. Możesz go też zmienić w prawym górnym rogu edytora.

![Edytor w schemacie kolorów Srebrny: neutralne szare powierzchnie i jasny obszar roboczy.](shot:editor-silver)

{{ui:workspace.shapeColors}} pokazuje na obrazkach biblioteki kształtów kolor, z jakim startuje nowy kształt (kolor jego rodzaju albo ten, który zapisałeś przyciskiem {{ui:inspector.saveDefaults}}). Wyłącz to, jeśli wolisz szare obrazki. Przeglądarka zapamiętuje ten wybór.

{{ui:workspace.viewCubePosition}} przenosi kostkę widoku w inny róg obszaru roboczego: {{ui:workspace.viewCubePositionTopLeft}} (jak zawsze), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} albo {{ui:workspace.viewCubePositionBottomRight}}. W każdym rogu poza lewym górnym pasek widoku przesuwa się w górę, na miejsce zwolnione przez kostkę. W prawym dolnym rogu kostka stoi tuż nad przełącznikiem {{ui:inspector.snapGrid}}. Dopóki po prawej są otwarte właściwości kształtu, kostka po prawej stronie odsuwa się na lewo od nich. Róg zapamiętuje ta przeglądarka i obowiązuje on w każdym projekcie. W wąskim oknie, na przykład na telefonie, ustawienie jest ukryte, a kostka zostaje w lewym górnym rogu.

{{ui:workspace.viewCentredOnOpenArea}} (włączone od początku) wyśrodkowuje widok 3D na części, którą panel właściwości po prawej zostawia wolną. Przy wyśrodkowaniu na całą szerokość model leży na lewo od środka, a jego linie biegną do punktu za panelem, więc horyzont może wyglądać na przechylony, choć widok nie jest obrócony. Miejsce na panel pozostaje wolne także wtedy, gdy nic nie jest zaznaczone, więc przy zaznaczaniu nic się nie przesuwa; widok przesuwa się tylko wtedy, gdy panel zostaje zminimalizowany, odczepiony lub ponownie zadokowany. Wybór obowiązuje dla wszystkich projektów w tej przeglądarce.

### Wstążka: rozmiar i przyciski

{{ui:workspace.toolbarSize}} zmniejsza lub powiększa przyciski wstążki na górze, jej menu kształtów, pasek widoku po lewej i panel właściwości po prawej: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (jak zawsze) albo {{ui:workspace.toolbarSizeLarge}}. Mały zostawia na laptopie więcej miejsca na płaszczyznę roboczą, duży łatwiej trafić na dużym ekranie albo palcem. Przy dużych przyciskach więcej grup wstążki zwija się, każda do jednego przycisku, gdy okno jest dla nich za wąskie; dopiero gdy to nie wystarcza albo przy włączonej opcji {{ui:editor.ribbonPin}} przechodzą do drugiego rzędu. Rozmiar jest na karcie {{ui:workspace.ribbon}} w ustawieniach; zapamiętuje go ta przeglądarka i obowiązuje on w każdym projekcie.

{{ui:workspace.ribbonButtons}} usuwa ze wstążki grupy i przyciski, których nigdy nie używasz. Kliknij grupę, aby otworzyć jej listę: {{ui:workspace.ribbonGroupShown}} usuwa całą grupę, znacznik przy przycisku tylko ten przycisk. {{ui:workspace.ribbonShowAll}} przywraca wszystko. Grupa bez przycisków znika, a pozostałe się przesuwają, więc w jednym rzędzie mieści się więcej wstążki.

![Strona Wstążka w ustawieniach obszaru roboczego z listą grup i przycisków, które można usunąć ze wstążki.](shot:settings-ribbon)

To, co usuniesz, znika tylko ze wstążki: wyszukiwanie poleceń ([[Ctrl]]+[[K]]) nadal to znajduje, a klawisz nadal to uruchamia. Strzałki przy grupie przesuwają ją na liście w górę lub w dół, a tym samym wzdłuż wstążki; {{ui:workspace.ribbonResetOrder}} przywraca kolejność fabryczną. Strzałki przy przycisku przesuwają go tak samo w jego grupie. Pomoc zostaje zawsze. Grupę Kształty można przesuwać i usuwać jak każdą inną; jej panel nadal otwiera się z wyszukiwania poleceń. Wybór zapamiętuje ta przeglądarka i trafia on też do pliku z {{ui:workspace.exportSettings}}. Dotyczy edytora 3D; szkic ma własny pasek. Tam {{ui:editor.group.clipboard}} i {{ui:editor.group.history}} stoją na początku, dopóki na wstążce 3D stoją przed {{ui:editor.group.shapes}}; przesunięte za {{ui:editor.group.shapes}}, zostają za {{ui:sketch.group.select}}.

Grupa, z której usunięto przyciski, pokazuje małą strzałkę przy dolnej krawędzi. Zatrzymaj na niej mysz lub dotknij jej, a te przyciski otworzą się pod nią, gotowe do użycia. W zwiniętej grupie strzałka jest przy krawędzi otwartego pola. {{ui:workspace.ribbonMore}} nad listą wyłącza strzałkę. Grupa usunięta w całości nie ma strzałki, tryb prosty też nie.

{{ui:workspace.ribbonFold}}, pod {{ui:workspace.ribbonGroupShown}} na liście grupy, ustala, co robi grupa, gdy w oknie brakuje miejsca na wszystkie. {{ui:workspace.ribbonFoldAuto}} to ustawienie domyślne: najrzadziej używane grupy zwijają się pierwsze. {{ui:workspace.ribbonFoldAlways}} trzyma grupę zwiniętą do jednego przycisku nawet w szerokim oknie, więc zajmuje mało miejsca i nadal jest pod ręką. {{ui:workspace.ribbonFoldKeep}} zwija ją dopiero po wszystkich innych. {{ui:workspace.ribbonResetOrder}} przywraca także ten wybór. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} i {{ui:editor.section.surface}} to cztery osobne grupy: każdą można osobno przesuwać, zwijać i usuwać. {{ui:workspace.ribbonFoldAll}} na górze listy zwija wszystkie grupy naraz, więc wstążka pozostaje krótka, a każda grupa otwiera się pod myszą; {{ui:workspace.ribbonUnfoldAll}} to cofa.

To samo można zrobić na samej wstążce: kliknij prawym przyciskiem nazwę grupy (na tablecie przytrzymaj ją chwilę). W menu wybierzesz sposób zwijania, przesuniesz grupę w lewo lub w prawo, usuniesz ją ze wstążki albo otworzysz {{ui:ribbonMenu.settings}} Usuniętą grupę przywrócisz w ustawieniach. W trybie prostym tego menu nie ma.

{{ui:favorites.title}} zbiera w jednym miejscu narzędzia, których używasz najczęściej, z dowolnych grup. Kliknij prawym przyciskiem przycisk wstążki lub kształt biblioteki i wybierz {{ui:favorites.add}}; na tablecie zamiast tego przytrzymaj go przez chwilę. Gwiazdka obok przycisku na liście powyżej robi to samo. Ulubione stoją jako osobna grupa obok {{ui:editor.group.file}}. Przeciągnij jej nazwę w dół do widoku, a będą unosić się nad widokiem jako pasek, jak pasek pomiarów: pierwszy przycisk go zwija, przeciąganie tego przycisku go przesuwa, a upuszczony nad wstążką wraca na nią. Uchwyt w prawym dolnym rogu ustala, ile przycisków stoi obok siebie, od jednej kolumny do jednego rzędu. Przeciągnij ulubione na inne, aby zmienić kolejność (na tablecie przytrzymaj je przez chwilę, a potem przesuń), albo kliknij je prawym przyciskiem. Ulubione zostaje, nawet gdy usuniesz jego przycisk z jego grupy. Wszystko zostaje w tej przeglądarce i trafia do pliku z {{ui:workspace.exportSettings}}. Odznaczenie {{ui:workspace.ribbonGroupShown}} w ustawieniach pod {{ui:favorites.title}} usuwa ulubione ze wstążki i ukrywa je też jako pływający pasek; biblioteka zachowuje swoje ulubione, a to, co oznaczyłeś, zostaje na liście w ustawieniach.

### Wygląd: tryb szybki

{{ui:workspace.fastMode}} jest dla wolniejszych komputerów. Wyłącza cienie, linie krawędzi na wszystkich bryłach i bezwładność kamery, a widok rysuje tylko w rozdzielczości ekranu. Twoje własne ustawienia zostają zachowane na później, a przełączniki, które nadpisuje, pokazują {{ui:workspace.offInFastMode}}, dopóki jest włączony. Więcej o tym, co pomaga na wolnym komputerze, jest niżej w części „Gdy layerling działa wolno”.

### Wygląd: kolory obszaru roboczego i szkicu

Kolory obszaru roboczego ustawiasz w sekcji {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} i {{ui:workspace.surfaceColor}} dla motywu jasnego (motywy ciemne mają własne), obok koloru siatki w sekcji {{ui:workspace.workplane}}. Każdy kolor to przycisk, który go pokazuje. Kliknięcie otwiera małe okno z polem koloru, rzędem gotowych kolorów, polem na wartość szesnastkową i strzałką, która przywraca kolor, z jakim layerling zaczynał. [[Enter]] przyjmuje wpisaną wartość szesnastkową, podobnie jak kliknięcie poza oknem.

Widok szkicu ma własne kolory: {{ui:workspace.sketchBackground}} dla okna wokół arkusza, {{ui:workspace.sketchPlateColor}} dla arkusza pod siatką oraz {{ui:workspace.sketchGridColor}}, wszystkie dla motywu jasnego. {{ui:workspace.sketchGridMajorColor}} nadaje ciemniejszym liniom siatki szkicu własny kolor; bez niego są rysowane z koloru siatki. {{ui:workspace.sketchMatch}} przejmuje jednym kliknięciem kolory obszaru roboczego, także ciemniejszych linii. Okno ustawień otwiera się także podczas rysowania szkicu, gdzie od razu widać nowe kolory.

{{ui:workspace.classicLook}} ustawia obszar roboczy tak, jak pokazuje go Tinkercad: białe podłoże, bladoniebieska siatka milimetrowa z ciemniejszą linią co centymetr, czarne linie krawędzi, światło z góry z miękkimi cieniami. Każdą wartość możesz potem dalej zmieniać osobno. Wszystkie zaczynają tak, jak layerling wyglądał zawsze, a to, co Ci odpowiada, zależy od monitora.

![Ustawienia w sekcji Wygląd: kolory tła i płaszczyzny roboczej dla motywu jasnego oraz przełącznik linii krawędzi na wszystkich bryłach.](shot:settings-appearance)

![Edytor w ciemnym motywie kolorów. Motyw ustawiasz w prawym górnym rogu: systemowy, jasny, srebrny, ciemny albo grafitowy.](shot:editor-dark)

### Wygląd: strzałki osi i linie krawędzi

{{ui:workspace.showAxes}} (domyślnie włączone) rysuje trzy strzałki w lewym przednim narożniku płyty: **X** na czerwono w prawo, **Y** na zielono do tyłu i **Z** na niebiesko w górę, tak jak liczą pola pozycji. To reguła prawej dłoni, której używają też Tinkercad, programy CAD i slicery. Gdy płaszczyzna robocza leży na ścianie, strzałki podążają za nią. Jeśli przeszkadzają, wyłącz je tutaj. Dopóki strzałki są włączone, krzyż środkowy siatki też przyjmuje ich kolory: linia wzdłuż X jest czerwona, a wzdłuż Y zielona, więc nawet przy małej części od razu widać, w którą stronę biegnie każda oś. Także w szkicu obie linie zerowe przyjmują te kolory.

{{ui:workspace.edgeLines}} rysuje obrys na każdej bryle w kolorze {{ui:workspace.edgeColor}} (na początek czarnym, jak w Tinkercadzie). Pomaga, gdy ciemne kolory zlewają się ze sobą. Domyślnie jest wyłączone, a bardzo duże zaimportowane siatki są pomijane.

![Trzy ciemne bryły z włączonymi liniami krawędzi: obrysy je od siebie oddzielają.](shot:edge-lines)

{{ui:workspace.strongHoles}} rysuje otwory ciemniejszą szarością, mniej przezroczyście i z ciemną linią dookoła. Pomaga, gdy otwór trudno znaleźć wśród przezroczystych brył. W przeciwieństwie do linii krawędzi pozostaje włączone w trybie szybkim.

{{ui:workspace.holeOpacity}} poniżej ustala, jak gęsto rysowane są otwory, od 10 do 90 procent. Niższa wartość lepiej pokazuje, gdzie otwór styka się z bryłą. Na początku ustawienie jest automatyczne: 52 procent albo 72 z opcją {{ui:workspace.strongHoles}}; dwukrotne kliknięcie suwaka przywraca tę wartość.

{{ui:workspace.holeColor}} zastępuje szarość otworów, które nie są jeszcze zgrupowane. {{ui:workspace.holeColorBody}} rysuje każdy otwór w kolorze, jaki ma jako bryła, {{ui:workspace.holeColorCustom}} rysuje wszystkie w kolorze wybranym w polu {{ui:workspace.holeColorOwn}}. Kolorowe otwory zawsze mają ciemną linię dookoła, żeby nie pomylić ich z przezroczystymi bryłami, a {{ui:workspace.strongHoles}} sprawia wtedy tylko, że są gęstsze. Zmienia się tylko widok, nie bryły ani to, co eksportujesz.

{{ui:workspace.surfaceOpacityBelow}} rozrzedza płaszczyznę roboczą tylko wtedy, gdy patrzysz na nią od spodu: od 100 procent (jak z góry) do 0 procent, gdy zostaje sama siatka. Dwukrotne kliknięcie suwaka przywraca 100.

{{ui:workspace.flushFaces}} określa, jak rysowane są ściany leżące w tej samej płaszczyźnie. {{ui:workspace.flushFacesHatch}} (domyślnie) zachowuje spokojny widok i zaznacza ukośnym kreskowaniem nakładające się płaskie ściany wybranych brył względem wszystkich pozostałych widocznych brył; ściany zakrzywione oraz bardzo gęste siatki o ponad 20 000 trójkątów są pomijane. {{ui:workspace.flushFacesCalm}} stosuje te same niewielkie przesunięcia głębi, dzięki czemu zlicowane ściany otworów oraz brył wybranych i niewybranych pozostają spokojne bez migotania i bez oznaczeń. {{ui:workspace.flushFacesFlicker}} wyłącza przesunięcie głębi, przez co zlicowane ściany migoczą (efekt zależy od karty graficznej i przeglądarki). Obowiązuje dla wszystkich projektów w tej przeglądarce. Tam, gdzie ściany dwóch brył leżą równo, kliknięcie w to miejsce zaznacza mniejszą bryłę; pierwszeństwo przed nią ma tylko otwór, a gdy go tam nie ma, bryła już zaznaczona. Ta sama bryła jest tam też rysowana (poza ustawieniem {{ui:workspace.flushFacesFlicker}}).

### Wygląd: światło i cienie

{{ui:workspace.showShadows}} włącza i wyłącza rzucane cienie. Dwa suwaki ustawiają oświetlenie brył. {{ui:workspace.shadowStrength}} określa, jak ciemne są rzucane cienie, a {{ui:workspace.shadeContrast}} przenosi światło z równomiernego światła otoczenia na światło główne: w stronę „wyrazisty” zacienione boki ciemnieją, a cienie są lepiej widoczne, w stronę „łagodny” wszystko robi się bardziej płaskie. Na górnym końcu kontrast jest bardzo mocny, więc zacienione boki i cienie robią się naprawdę ciemne. {{ui:workspace.shadowSoftness}} zmiękcza krawędzie cieni zamiast zostawiać je ostre. {{ui:workspace.lightAzimuth}} obraca światło główne wokół płyty (0° od przodu, 90° z prawej), a {{ui:workspace.lightElevation}} je podnosi. Przy 90° stoi ono prosto nad płytą, jak w Tinkercadzie, a cienie padają dokładnie pod bryłami. {{ui:workspace.softLighting}} sprawia, że większość światła pada stamtąd, skąd patrzysz, i obraca się z widokiem: żadna ściana nie zostaje ciemna, a ciemna ściana zwrócona w górę nie jest już prześwietlona na biało. Światło główne zostaje trochę dla cieni, a suwak kontrastu nadal działa. Jeśli przy nisko ustawionym świetle wciąż widać jasny odblask, podnieś {{ui:workspace.lightElevation}} do 90°: wygląda to wtedy jak w Tinkercadzie. {{ui:workspace.lightReset}} przywraca wszystko.

### Wygląd: wymiary na płaszczyźnie roboczej

{{ui:workspace.showMoveDimensions}} pokazuje podczas przeciągania, o ile przesuwasz, a {{ui:workspace.showOriginDimensions}} odległości zaznaczenia od początku układu płyty, także przy kilku zaznaczonych bryłach. Z {{ui:workspace.dimensionsAlwaysVisible}} te wymiary — a dla bryły, która nie stoi na płycie, także wysokość nad płytą — są widoczne cały czas, a nie tylko podczas przeciągania. Dopóki obrócona bryła jest zaznaczona, jej kąty widać pod nią na płaszczyźnie roboczej. {{ui:workspace.showRotationAngles}} to wyłącza. Więcej w rozdziale [Pomiary i notatki](chapter:measuring-and-notes).

### Sterowanie: zaznaczanie i przesuwanie

{{ui:workspace.selectBeforeMoving}}: bryłę trzeba wtedy najpierw zaznaczyć, a dopiero następne przeciągnięcie ją przesuwa. Pomaga to, gdy brył dotykają dzieci albo pośpieszne ręce, a także na ekranie dotykowym.

{{ui:workspace.frameByDirection}}: ramka przeciągnięta w prawo zaznacza tylko to, co leży w niej w całości, a przeciągnięta w lewo wszystko, czego dotyka (rysowana przerywaną linią), jak w SketchUpie.

{{ui:workspace.doubleClickOpensSketch}} decyduje, czy dwukrotne kliknięcie wyciągniętego szkicu otwiera go ponownie, jak w Tinkercadzie, a {{ui:workspace.doubleClickOpensGroup}}, czy dwukrotne kliknięcie grupy albo zestawu otwiera je do edycji. {{ui:workspace.doubleClickCentersView}} decyduje, czy dwukrotne kliknięcie pustego miejsca płaszczyzny roboczej przesuwa tam widok.

{{ui:workspace.objectSnap}} sprawia, że krawędzie i środek kształtu przyciągają się podczas przeciągania do innych kształtów. Menu siatki w prawym dolnym rogu ma ten sam przełącznik. {{ui:workspace.cruise}} sprawia, że nowy kształt wisi na wskaźniku myszy i ląduje na ścianie pod nim, jak Cruise w Tinkercadzie. Po wyłączeniu nowy kształt pojawia się na środku płyty. Więcej w rozdziale [Zaznaczanie i rozmieszczanie](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (w menu siatki: {{ui:inspector.snapHighlight}}) sprawia, że podczas przeciągania lub zmiany rozmiaru na każdej linii, do której kształt się przyciąga, staje cienka, przezroczysta tafla, mocniejsza tam, gdzie wyrównała się cała ściana. Jest wyłączone, dopóki go nie włączysz.

{{ui:workspace.pasteCentered}}: Wklejenie stawia części na środku płaszczyzny roboczej i opuszcza je na nią, razem, zamiast tam, skąd pochodzą. Przydaje się przy częściach skopiowanych z innych programów, które mogą wylądować daleko od płyty.

{{ui:workspace.moveAlongShapeAxes}}: Gdy zaznaczony jest obrócony lub pochylony kształt, klawisze strzałek, przeciąganie oraz uchwyty czerwony, zielony i góra/dół przesuwają go wzdłuż jego własnych osi zamiast wzdłuż siatki, a różowe linie pomocnicze wyrównują go do kształtów obróconych tak samo. Przytrzymaj [[J]], aby zamiast tego przesuwać wzdłuż siatki.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: Gdy obrócony lub pochylony kształt przesuwa się wzdłuż własnych osi (z przytrzymanym [[J]] albo z włączonym {{ui:workspace.moveAlongShapeAxes}}), wyświetlana jest płaszczyzna robocza wyrównana z kształtem. To tylko pomoc: płaszczyzna robocza i miejsce, w które trafiają nowe kształty, pozostają bez zmian.

### Sterowanie: mysz i kamera

{{ui:workspace.zoomSpeed}} to suwak od wolno do szybko: jak szybko przybliżają kółko i touchpad. Przyciski i klawisze przybliżania zachowują własne małe kroki. {{ui:workspace.panSpeed}} to też suwak od wolno do szybko: jak szybko widok podąża za myszą przy przesuwaniu; w środku chwycony punkt zostaje pod kursorem. {{ui:workspace.cameraInertia}}: gdy puścisz mysz, widok jeszcze przez chwilę się obraca lub przesuwa i łagodnie zwalnia. Po wyłączeniu zatrzymuje się od razu, jak w Tinkercadzie i Fusion 360.

### Zapis i eksport

{{ui:workspace.stlAsDownload}}: Chrome i Edge za każdym razem zapisują STL/3MF do tego samego pliku. Włącz to, aby zamiast tego dostać zwykłe pobranie: przeglądarka numeruje wtedy pliki, nazwa (1).stl, nazwa (2).stl.

{{ui:workspace.lylAsDownload}}: Na niektórych komputerach okno zapisu w Chrome i Edge nie zwraca żadnego pliku. Włącz to, aby je pominąć: Eksport > LYL, [[Ctrl]]+[[S]] i Zapisz jako zapisują wtedy projekt zawsze w folderze Pobrane.

{{ui:workspace.confirmTabClose}}: Gdy projekt jest otwarty, zamknięcie albo przeładowanie karty wywołuje pytanie przeglądarki „Opuścić stronę?”. Projekty i tak zapisują się po każdej zmianie, więc to pytanie jest tylko przypomnieniem. Treść pytania pochodzi od przeglądarki.

### Wygląd: widok

{{ui:workspace.startInPerspective}}: edytor otwiera się wtedy w widoku perspektywicznym, a nie płaskim.

{{ui:workspace.startWithScrollbars}}: projekt otwiera się wtedy z paskami przewijania widoku. Ustawienie zapisuje się z projektem i przez {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: wyłączone, paska widoku nie ma w edytorze 3D; szkic zachowuje swój. Narzędzia pomiarowe znikają razem z nim, chyba że włączone jest {{ui:workspace.measureBar}}: wtedy „Zmierz”, kątownik, kątomierz i widok przekroju są na własnym pasku, który przesuwa się, ciągnąc strzałkę, i zwija jej kliknięciem. Oba ustawienia pamięta ta przeglądarka, nie projekt.

{{ui:workspace.viewBarOpensOnHover}}: zwinięty pasek widoku otwiera się, gdy mysz jest nad jego strzałką, i zwija się ponownie chwilę po tym, jak mysz go opuści, chyba że używasz jednego z jego narzędzi. Kliknięcie strzałki, gdy jest tak otwarty, pozostawia go otwartym. Działa tylko z myszą; na ekranie dotykowym pasek otwiera stuknięcie, jak dotąd.

{{ui:workspace.showStepNotices}}: po kroku takim jak połączenie krótki komunikat w lewym górnym rogu widoku mówi, co zrobiono, i proponuje {{ui:shortcuts.undo}}. Po wyłączeniu te komunikaty się nie pojawiają; komunikaty, które czegoś od ciebie chcą lub zgłaszają problem, nadal się pojawiają, a {{ui:editor.tool.undo}} na wstążce nadal podaje krok po najechaniu.

{{ui:workspace.showHoverHints}}: małe etykiety, które pojawiają się, gdy mysz zatrzyma się na przycisku, uchwycie lub strzałce. Po wyłączeniu nie pojawiają się nigdzie; narzędzia nadal objaśniają znaki zapytania i wyszukiwarka poleceń ([[Ctrl]]+[[K]]). Gdy są wyłączone, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} poniżej zostawia podpowiedzi na wstążce, pasku widoku i w oknach, a usuwa je tylko nad widokiem 3D i szkicem.

{{ui:workspace.showToolCards}}: Zatrzymaj mysz na sekundę na narzędziu, a karta powie, co ono robi, przy wielu narzędziach z obrazkiem. Kształty w bibliotece i wiele ustawień też mają kartę. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) pokazuje ten sam tekst i obrazek po kliknięciu, także na tablecie.

{{ui:workspace.viewCubeKeepsTurn}}: kliknięcie Góra lub Dół na kostce widoku albo klawisze 5 i 6 patrzą prosto w dół lub w górę i zostawiają widok obrócony tak, jak stoi, zaokrąglony do najbliższej ćwierci obrotu. Jeśli patrzyłeś na stół z prawej, prawa strona zostaje na dole. Wyłączone, jak na początku: przód jest zawsze na dole.

{{ui:workspace.viewCubeLocksSideView}}: domyślnie wyłączone. Po włączeniu kliknięcie ściany kostki widoku lub klawisze [[1]]–[[6]] utrzymują widok na płasko z tej strony, dopóki nie zwolnisz go klawiszem [[Esc]], kłódką lub ponownym kliknięciem tej samej ściany. Wyłączone obraca widok na tę stronę i pozwala od razu swobodnie go obracać. Obowiązuje dla wszystkich projektów w tej przeglądarce.

{{ui:workspace.startView}} ustawia kąt, pod jakim otwiera się nowy projekt i do którego wraca {{ui:camera.home}}. Obróć i przybliż widok tak, jak lubisz, a potem kliknij {{ui:workspace.startViewUseCurrent}}. {{ui:workspace.startViewStandard}} przywraca zwykły widok z prawego przodu. Obowiązuje dla każdego projektu w tej przeglądarce. Projekt otwierany ponownie nadal otwiera się tak, jak go zostawiłeś.

{{ui:workspace.overhangAngle}} to kąt, od którego ściana liczy się jako nawis, gdy włączysz Pokaż nawisy w menu widoczności: takie ściany są kreskowane na czerwono i biało. 30° to ostrożnie, 70° zakłada dobre chłodzenie wydruku, a 45° to zwykły punkt wyjścia. Dopóki są pokazane, wiersz pod widokiem podaje najbardziej stromy nawis i ile cm² wymaga podpór.

{{ui:workspace.booleanTriangleLimit}} ogranicza, ile trójkątów może mieć zaimportowana siatka przy cięciu, scalaniu albo części wspólnej, bo jest to liczone w przeglądarce. Siatka powyżej limitu nie jest przetwarzana. Najpierw uprość siatkę albo podnieś limit, jeśli Twój komputer to udźwignie. Wyższy limit może zamrozić edytor na kilka sekund.

### Pomiary: jednostki, skala i kroki przyciągania

W sekcji {{ui:workspace.measurement}} ustawiasz {{ui:workspace.units}}, jednostkę, w której pokazywane są wymiary ({{ui:workspace.scale}}: milimetry, centymetry albo metry w układzie metrycznym, cale albo stopy w calowym), liczbę miejsc po przecinku ({{ui:workspace.accuracy}}), {{ui:workspace.snapGrid}}, do której przyciąga się przesuwanie i zmiana rozmiaru, oraz własne kroki przyciągania w {{ui:workspace.customSnapGrids}}.

W sekcji {{ui:workspace.measurement}} w ustawieniach wybierasz {{ui:workspace.units}}. Przy {{ui:units.imperial}} layerling pokazuje każdy wymiar w calach: na kształcie, w panelu właściwości, w narzędziu Zmierz i na linijce. Siatka przyciągania oferuje wtedy kroki od 1/64 do 1 cala, a siatka na płycie jest rysowana w calach (od 1/8 do 1 cala, domyślnie 1/4 cala) z mocniejszą linią co pełny cal (przy siatce co 1 cal: co stopę). W {{ui:workspace.inchFormat}} wybierasz, czy cale mają się pokazywać jako ułamki, jak w Tinkercadzie (1 5/8, zaokrąglone do 1/64 cala), czy jako liczby dziesiętne (1.625) z tyloma miejscami po przecinku, ile ustawiono w {{ui:workspace.accuracy}}. Wpisać możesz jedno i drugie, także „1 5/8”. Szybko przełączysz się między milimetrami a calami małym przełącznikiem **mm | in** (trzeci przycisk {{icon:BrickUnitIcon}} pojawia się, gdy projekt zawiera klocki lub używa jednostki **stud**) obok {{ui:inspector.snapGrid}} na dole okna właściwości: dla tego projektu zmienia jednostkę, siatkę płyty i krok przyciągania tak jak ustawienia.

W {{ui:workspace.customSnapGrids}} w tym samym miejscu dodajesz własne kroki przyciągania: nazwę i rozmiar w milimetrach, na przykład „Raster 2,54 mm” dla rozstawu wyprowadzeń układów DIP, listew goldpin i otworów płytek uniwersalnych albo „MX Key Unit” z 19,05 mm dla rozstawu klawiszy klawiatury. Menu kroku przyciągania oferuje wtedy tę miarę w całości, w połowie i w ćwiartce (1 ×, ½ × i ¼ ×), więc kształty da się przesuwać o cały raster, pół albo ćwierć rastra. Jeśli chcesz tylko samą miarę, odznacz obok {{ui:workspace.customSnapGridParts}}, a menu będzie miało tylko ten jeden krok. Własne kroki zapisują się z projektem i przechodzą dalej przez {{ui:workspace.makeDefault}}. Menu pokazuje je po krokach standardowych, w kolejności z listy: przeciągnij krok za uchwyt przed nim, przesuń go strzałkami obok uchwytu albo ułóż wszystkie naraz od najmniejszego do największego przyciskiem {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: Wstecz w przeglądarce prowadzi z projektu na stronę startową. Wyłącz, jeśli przechylane kółko myszy lub boczny przycisk myszy przypadkiem wyrzuca Cię z projektu; Wstecz zostawia wtedy projekt otwarty, a przycisk strony startowej nadal pozwala wyjść. Dopóki trzymasz środkowy przycisk, aby przesuwać widok, Wstecz i tak jest ignorowane.

{{ui:workspace.cornerRulerColor}}: ramiona, podziałka i uchwyty kątownika przyjmują ten kolor w każdym projekcie w tej przeglądarce. Bez własnego koloru są brązowe w jasnych motywach i pomarańczowe w ciemnych; okrągła strzałka w polu koloru przywraca ten stan.

{{ui:workspace.startWithCornerRuler}}: każdy nowy projekt w tej przeglądarce zaczyna się wtedy z kątownikiem w początku układu, zobacz [Pomiary i notatki](chapter:measuring-and-notes). Istniejące projekty pozostają bez zmian, a kątownik, który usuniesz z projektu, już nie wraca. Pod spodem {{ui:workspace.startCornerRulerPlace}} daje wybór {{ui:workspace.startCornerRulerPlace.origin}} lub {{ui:workspace.startCornerRulerPlace.plateCorner}}: kątownik obejmuje wtedy stół roboczy projektu, z narożnikiem z przodu po lewej.

### Płaszczyzna robocza: płyta i drukarka

{{ui:workspace.printer}} dopasowuje płaszczyznę roboczą do stołu Twojej drukarki i oznacza bryły, które poza niego wystają, zobacz [Drukowanie](chapter:printing). {{ui:workspace.showPlateLabels}} wypisuje na płycie nazwę projektu, a gdy wybrana jest drukarka, także jej nazwę i przestrzeń roboczą.

{{ui:workspace.printerPlay}} to miejsce na stronę, którego wydrukowany sworzeń potrzebuje, by obracać się w wydrukowanym otworze na twojej drukarce. {{ui:workspace.fitTestMake}} kładzie na stole test pasowania, który go mierzy; luz nowych pokrywek, nakrętek, otworów gwintowanych i innych kształtów, które wchodzą w siebie, łączników narzędzia {{ui:editor.tool.split}} oraz sprawdzania luzów zaczyna wtedy od niego, zobacz [Drukowanie](chapter:printing). Jest przechowywany w tej przeglądarce, nie w projekcie.

{{ui:workspace.size}} nadaje płycie własny rozmiar, z {{ui:workspace.width}} i {{ui:workspace.length}} w milimetrach albo w wybranej jednostce. Siatka zawsze przechodzi przez początek układu, więc mocniejsze linie leżą na osiach niezależnie od wymiarów płyty.

### Płaszczyzna robocza: siatka

{{ui:workspace.showGrid}} pokazuje albo ukrywa siatkę na płycie. {{ui:workspace.gridBlockSize}} ustawia odstęp jej linii, a {{ui:workspace.gridMajorEvery}}, czy ciemniejsza linia ma wypadać co 5, czy co 10 oczek. {{ui:workspace.gridMajorColor}} nadaje tej linii własny kolor, który przyjmuje też obrzeże płyty, a gdy {{ui:workspace.showAxes}} są wyłączone, także krzyż środka. {{ui:workspace.gridColor}} to kolor zwykłych linii.

Każda linia siatki grubieje przy przybliżaniu, jak w Tinkercadzie, i pozostaje widoczna przy oddalaniu. Jeśli to dla Ciebie za dużo, wyłącz {{ui:workspace.gridLinesGrow}}, a linie zostaną szerokie na jeden piksel przy każdym przybliżeniu, jak w szkicu.

Jeśli siatka zniknęła, na przykład dlatego, że kolor ustawiono na kolor płyty, {{ui:workspace.resetGrid}} na końcu sekcji {{ui:workspace.workplane}} przywraca jej widoczność, kolory, odstęp i grubość linii do standardu, tutaj i w ustawieniach domyślnych zapisanych przyciskiem {{ui:workspace.makeDefault}}.

### Domyślne kształtów

W sekcji {{ui:workspace.shapeDefaults}} wybierasz kształt w polu {{ui:workspace.shape}} i ustawiasz, z czym startuje, gdy go dodajesz: jego kolor, szerokość, długość i wysokość. Kolor jest tym samym, który zapisuje {{ui:inspector.saveDefaults}} we właściwościach kształtu. {{ui:workspace.useAppDefaults}} przywraca kształtowi wartości, z jakimi startuje w programie. Kształty z własnymi ustawieniami pokazują je w {{ui:workspace.shapeDetails}}. Wartości dotyczą nowych kształtów, a nie tych, które już stoją na płycie. {{ui:workspace.customLimit}} ustawia własny limit tego, jak duży mogą zrobić ten kształt uchwyty i właściwości. Gdy pole jest puste, zostają zwykłe limity.

### Zapisana historia

W sekcji {{ui:workspace.history}} suwak {{ui:workspace.savedHistory}} ustawia, ile wykonanych czynności pozostaje dostępnych dla Cofnij po zapisaniu albo ponownym otwarciu projektu. Domyślnie jest to 100 czynności w projekcie. Niższy limit trwale usuwa starsze kroki cofania projektu.

## Gdy layerling działa wolno

layerling liczy i rysuje wszystko w przeglądarce. Na starszym komputerze, ze słabą kartą graficzną albo na kilku dużych ekranach widok może więc działać ociężale. Pomaga to:

- **{{ui:workspace.fastMode}}** w sekcji {{ui:workspace.appearance}} wyłącza naraz wszystko, co dużo kosztuje widok: cienie, linie krawędzi na wszystkich bryłach i bezwładność kamery. Rysuje też widok tylko w rozdzielczości samego ekranu, co na ekranach o wysokiej rozdzielczości oznacza nawet czterokrotnie mniej pikseli. Twoje własne ustawienia zostają zachowane i wracają, gdy tylko go wyłączysz.
- **Kamera obraca się dalej:** gdy po obracaniu puścisz mysz, widok obraca się jeszcze przez chwilę i łagodnie zwalnia. To celowe, a nie przycinanie. Jeśli przywykłeś do Tinkercada albo Fusion 360, wyłącz {{ui:workspace.cameraInertia}} w sekcji {{ui:workspace.controls}}, a widok zatrzyma się od razu.
- **Pojedyncze przełączniki:** bez trybu szybkiego możesz też wyłączyć tylko {{ui:workspace.showShadows}} albo {{ui:workspace.edgeLines}}.
- **Użyj karty graficznej:** w Chrome otwórz `chrome://gpu` (w Edge `edge://gpu`). Obok „WebGL” powinno być napisane „Hardware accelerated”. Jeśli jest tam „Software only”, przyspieszenie sprzętowe jest wyłączone w ustawieniach przeglądarki. W Windows możesz też w Ustawienia → System → Ekran → Grafika wybrać dla przeglądarki „Wysoka wydajność”, żeby używała prawdziwej karty graficznej, a nie słabszej wbudowanej w procesor.
- **Uprość duże zaimportowane siatki:** model z wieloma setkami tysięcy trójkątów spowalnia każdy widok. Jak go odchudzić, opisuje rozdział o plikach, w części „Upraszczanie zaimportowanej siatki”.
- **Zamknij inne karty:** każda otwarta karta layerling i każda inna strona 3D korzysta z tej samej karty graficznej.
