---
title: Pomiary i notatki
summary: Narzędzie Zmierz, linijka i kątownik, odległości od początku układu, notatki przypięte do części i punkty odniesienia, do których wszystko się przyciąga.
---

Aby zbudować część dokładnie, trzeba mierzyć. layerling ma do tego kilka narzędzi. Żadne z nich nie trafia do eksportu. Grubość ścianek i szczeliny wewnątrz części najlepiej mierzyć w [widoku przekroju](chapter:view-and-workplane) przyciskiem {{ui:camera.sectionMeasure}}.

## Narzędzie Zmierz

Narzędzie Zmierz jest na dolnym końcu paska widoku przy lewej krawędzi ({{ui:camera.tapeTools}}). Mierzy odległości między narożnikami, krawędziami i ścianami. Kliknięcie go otwiera siedem przycisków. {{ui:camera.addMeasurement}} jest od razu włączone, więc dwa następne kliknięcia w widoku już mierzą; kolejne kliknięcie tego przycisku odkłada narzędzie, a przyciski zostają otwarte. Jeśli pomiary są ukryte, pozostaje wyłączone, dopóki go nie klikniesz. Jeśli zasłaniają to, co chcesz zmierzyć, przeciągnij je za uchwyt po lewej w dowolne miejsce na płaszczyźnie roboczej. Dwukrotne kliknięcie uchwytu odkłada je na miejsce:

![Narzędzie Zmierz z przyciskami: dodaj pomiar, przesuń punkty pomiaru, usuń pomiar, całe krawędzie, odległość między dwoma elementami, pokaż lub ukryj pomiary, usuń wszystkie pomiary.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** kliknij jeden punkt, przeciągnij do następnego i kliknij go. Odległość zostanie opisana, a przed nią osie, wzdłuż których biegnie: X, Y albo Z dla prostego pomiaru, XY, XZ albo YZ w poprzek płaszczyzny, 3D dla wszystkich trzech. Najedź na opis, by zobaczyć, ile pomiar sięga wzdłuż każdej osi, a na punkt, by zobaczyć jego współrzędne. Gdy stawiasz drugi punkt, osie, odległość i zasięg wzdłuż każdej osi widać obok wskaźnika. Pomiar, który leży w większości za innym ciałem, blednie; po najechaniu na jego linię albo opis znów widać go w pełni. Na przeciwległej krawędzi albo ścianie drugi punkt przyciąga się pod kątem prostym do pierwszego, gdy wskaźnik się zbliży, albo w dowolnym miejscu tej krawędzi lub ściany, gdy trzymasz [[Shift]]. Wzdłuż tej samej ściany albo na płaszczyźnie roboczej [[Shift]] utrzymuje pomiar prosto wzdłuż głównej osi; także bez [[Shift]] punkt przyciąga się prosto wzdłuż X, Y lub Z, gdy wskaźnik się zbliży, chyba że bliżej jest narożnik. Oprócz narożników i krawędzi punkt przyciąga się też do środka płaskiej ściany pod wskaźnikiem i do środka okrągłej krawędzi, na przykład brzegu otworu albo walca: proponowany środek oznacza mały krzyżyk w kółku; gdy wskaźnik się zbliży, punkt przyciąga się do niego, a podpowiedź mówi, czego to środek ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} albo {{ui:camera.tapeCentreCircle}}). Mały otwór, taki jak otwór na śrubę 3 mm, chwyta wskaźnik w swoim środku z nieco większej odległości, dzięki czemu łatwiej go trafić niż jego krawędź.
   Oferowany jest też środek otworu sześciokątnego, kwadratowego lub innego foremnego wielokąta. Narożniki i krawędzie zasłonięte przez bryłę nie są brane pod uwagę: na części pełnej otworów otwory w ściance z tyłu nie przejmują już kliknięcia, a narożnik głęboko w dole nie odbiera go krawędzi szerokiego otworu z przodu. Pomiary są rysowane cienko, jak przypięte wymiary, więc mogą zostać na ekranie podczas projektowania; ich punkty powiększają się, gdy taśma miernicza jest otwarta.
2. **{{ui:camera.moveMeasurement}}:** chwyć punkty i przesuń je, a liczba podąży za nimi.
3. **{{ui:camera.deleteMeasurement}}:** potem kliknij pomiar, aby go usunąć. Gdy aktywne jest **{{ui:camera.addMeasurement}}**, kliknięcie punktu albo linii pomiaru z wciśniętym [[Shift]] albo [[Ctrl]] ([[Cmd]] na Macu) od razu je usuwa, bez przełączania trybu.
4. **{{ui:camera.tapeWholeEdges}}:** kliknięcie krawędzi mierzy ją w całości. Okrągła krawędź, na przykład brzeg otworu albo walca, podaje swoją średnicę (Ø), a łuk swój promień (R). Wskaż liczbę, aby zobaczyć długość wzdłuż krawędzi. Gdy to jest wyłączone, kliknięcie stawia zamiast tego punkt na krawędzi, a drugi punkt idzie w dowolne miejsce, więc możesz zmierzyć średnicę albo dowolną inną odległość. [[Alt]] odwraca ten przełącznik na jedno kliknięcie. Na okręgu punkt naprzeciwko pierwszego przyciąga się, gdy wskaźnik się do niego zbliży, a punkty leżą na prawdziwym okręgu, więc średnica wychodzi dokładnie. Średnica zmierzona na całej krawędzi zostaje, gdy otwór lub walec dostanie inną średnicę wokół tego samego środka, na przykład przez średnicę otworów grupy: przechodzi na nową krawędź i pokazuje nową wartość.

   **{{ui:camera.tapeElements}}:** Po włączeniu pierwsze kliknięcie wybiera krawędź, ścianę, narożnik lub środek, a drugie ten drugi element, i mierzona jest najmniejsza odległość między nimi, bez [[Alt]] i [[Shift]]. Okrągła krawędź oznacza swój środek. To, co wziąłby klik, i to, co już wybrane, jest podświetlone na jasnoniebiesko; jasnoniebieska linia pokazuje, gdzie mierzona jest odległość.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** ukrywa postawione pomiary bez ich usuwania albo przywraca je z powrotem.
6. **{{ui:camera.deleteAllMeasurements}}:** usuwa naraz wszystkie pomiary. Ponieważ tego nie da się cofnąć, layerling najpierw pyta. Gdy nie ma pomiarów, nie ma czego robić.
7. **{{ui:camera.tapeMarkMiddle}}:** w środku każdego pomiaru jest mały okrągły znacznik z wypełnioną dolną połową. Stawia on [punkt odniesienia](#punkty-odniesienia) w środku pomiaru: po kliknięciu okrągłej krawędzi, takiej jak brzeg otworu, w środku tego okręgu (także na zaimportowanej siatce, gdzie nic innego nie oznacza środka otworu), a dla średnicy albo dowolnego prostego pomiaru w połowie jego długości. Przeciągany kształt przyciąga się wtedy do punktu swoim środkiem. Punkt, który już istnieje, nie powstaje drugi raz. Narzędzie Zmierz przyciąga się do punktu odniesienia jak do narożnika, więc możesz mierzyć od środka okręgu albo od środka linii: zaznacz go, a potem kliknij punkt.
8. **{{ui:camera.tapeTypeLength}}:** Gdy co najmniej jeden koniec prostego pomiaru leży na bryle, jego liczbę można kliknąć. Wpisz nową długość i naciśnij [[Enter]]: bryła przy drugim punkcie przesuwa się wzdłuż zmierzonej linii, aż odległość będzie dokładnie taka, jak przy linijce w Tinkercad. Jeśli zaznaczona jest tylko bryła przy pierwszym punkcie, przesuwa się ona. Punkty pomiaru zostają na bryle, więc pomiar podąża za nią. Mierz od narożnika, krawędzi albo środka ściany lub otworu, aby ustawić części w dokładnej odległości: od środka otworu do środka górnej ściany walca walec przesuwa się środkiem do środka. Ujemna długość przesuwa ją o tyle za pierwszy punkt, na przykład 5 mm do wewnątrz od krawędzi pudełka. [Punkt odniesienia](#punkty-odniesienia) nie należy do żadnej bryły, więc między dwoma punktami odniesienia nic się nie przesuwa. Gdy pomiar biegnie wzdłuż dwóch lub trzech osi, pole ma pod długością jeszcze okienko dla każdej z nich (ΔX, ΔY, ΔZ, odległości widoczne po wskazaniu liczby): wpisz wartość tam, a bryła przesunie się tylko wzdłuż tej osi. [[Tab]] przechodzi z okienka do okienka, [[Esc]] zamyka pole bez przesuwania. Po wskazaniu liczby widać, która bryła się przesunie albo dlaczego żadna nie może: jest zablokowana, oba punkty leżą na tej samej bryle albo żaden nie leży na bryle. Komunikat potem mówi, co i o ile się przesunęło; jedno cofnięcie to odwraca.
9. **Grubość pod wskaźnikiem:** Dopóki **{{ui:camera.addMeasurement}}** jest aktywne i nie postawiono jeszcze żadnego punktu, wskazanie ściany pokazuje, jak gruba jest tam bryła: mierzone prosto w głąb, prostopadle do ściany, do miejsca, gdzie kończy się materiał, z linią przerywaną przez bryłę. W wydrążonym pudełku to ścianka, w pełnym klocku cały klocek, na boku walca jego średnica. Przesuwaj wskaźnik po części, aby sprawdzić jej ścianki bez stawiania pomiaru.

[[Esc]] wychodzi z trybu mierzenia.

## Linijka

{{ui:shape.ruler}} bierzesz z biblioteki kształtów. To wyłącznie narzędzie pomiarowe: nie pojawia się w żadnym eksporcie i nie można jej ani grupować, ani ciąć. Dla każdej bryły, która dotyka linijki albo na nią nachodzi, pokazuje wymiar jako unoszącą się liczbę wprost w widoku. Tę liczbę możesz zmienić na miejscu, a bryła za nią podąży. Postaw linijkę pionowo albo ją przechyl, a mierzy wzdłuż własnego kierunku: stojąc pionowo obok bryły, pokazuje jej wysokość. Unoszący się znak plus tworzy kopię mierzonego kształtu; jest widoczny, gdy linijka leży płasko. Jej podziałka jest w milimetrach wzdłuż jednej długiej krawędzi, z ponumerowanymi dziesiątkami, a wzdłuż drugiej w calach, z kreską co jedną szesnastą cala i ponumerowanymi pełnymi calami. Podziałka jednostki, w której pracujesz (przełącznik w prawym dolnym rogu), biegnie wzdłuż górnej krawędzi. Linijka węższa niż 15 mm ma tylko tę jedną.

## Kątownik

Czasem lepiej mierzyć pod kątem prostym. Kliknij {{ui:camera.cornerRulerTool}} na pasku widoku, a potem płaszczyznę roboczą. Zostanie tam położony kątownik z dwoma ramionami pod kątem prostym, z podziałką jak na kątowniku stolarskim. On też nie ma własnej bryły. Kliknij blisko narożnika bryły, a jego narożnik przyciągnie się dokładnie tam. Projekt zachowuje kątownik tam, gdzie go ustawiłeś, także w zapisanym pliku .lyl: po ponownym otwarciu projektu jest w tym samym miejscu, tak samo obrócony i mierzy od tych samych punktów, dopóki go nie usuniesz. Jeśli potrzebujesz go prawie w każdym projekcie, włącz w ustawieniach w {{ui:workspace.measurement}} opcję {{ui:workspace.startWithCornerRuler}}: każdy nowy projekt zacznie się wtedy z kątownikiem w początku układu.

![Kątownik na płaszczyźnie roboczej obok bryły: dwa ramiona pod kątem prostym z podziałką i uchwyt z małymi przyciskami.](shot:framing-square)

Kątownik leży na płaszczyźnie roboczej. Jeśli ta leży na boku bryły, kątownik też leży na tym boku, zobacz [Widok i płaszczyzna robocza](chapter:view-and-workplane). Tak wymiarujesz na pionowej ściance: połóż płaszczyznę roboczą na ściance, postaw kątownik w jej lewym górnym narożniku i klikaj uchwyt, aż ramiona wskażą w prawo i w dół.

- **Przeciąganie uchwytu** przesuwa kątownik.
- **Krótkie kliknięcie uchwytu** obraca go o 90°.
- **×** obok go usuwa.
- **Przeciągnięcie kółka na końcu ramienia** wydłuża lub skraca to ramię, o pełne milimetry. Najniższy przycisk pod uchwytem, {{ui:ruler.armsToPlate}}, ustawia oba ramiona na szerokość i głębokość stołu drukarki wybranej w ustawieniach. Kątownik zapamiętuje długość ramion razem z projektem, a nowo postawiony ją przejmuje.
- **{{ui:ruler.arms}}** (przycisk z trzema osiami, tuż nad nim) otwiera przełącznik dla każdego ramienia, nazwany od osi, wzdłuż której biegnie. Oprócz dwóch ramion w płaszczyźnie jest trzecie, które wznosi się z narożnika prostopadle do płaszczyzny roboczej: na stole wskazuje w górę wzdłuż Z, z własną podziałką, do walca lub wszystkiego, co budujesz w górę. Na początku jest wyłączone: kliknij jego literę, aby je pokazać, i przeciągnij kółko na jego końcu, aby je wydłużyć lub skrócić. Ramiona w płaszczyźnie wyłącza się tak samo, gdy przeszkadzają; jedno ramię zostaje zawsze. Zielone liczby zaznaczonej bryły zostają bez względu na to, które ramiona są widoczne, a projekt pamięta, które to są.
- **Mały przycisk na lewo od uchwytu** przełącza, od czego się mierzy: od zewnętrznej strony bryły (punkt końcowy, ikona z liniami) albo od jej środka (punkt środkowy, celownik). Mały przełącznik tego samego rodzaju stoi przy każdej zielonej liczbie i ustawia tylko tę jedną liczbę: dla stojącego walca środek w obu ramionach i spód w wysokości, dla leżącego środek w poprzek i koniec wzdłuż. Gdy wszystkie trzy znów się zgadzają, przycisk przy uchwycie pokazuje wspólny tryb.

Jeśli przy jednym z ramion stoją bryły, kątownik automatycznie pokazuje ich wymiary, zaznaczone czy nie: bryły wewnątrz kątownika, obok ramienia albo w poprzek niego. Bryła poza nim, za narożnikiem albo obok ramienia od zewnątrz, nie dostaje wymiarów. Działa to tylko na płycie bazowej, a nie na boku bryły. Przycisk ze strzałką pod uchwytem kątownika to wyłącza, więc wymiary pokazują tylko zaznaczone bryły; zapisuje się razem z projektem.

Gdy zaznaczysz bryłę, kątownik pokazuje na zielono, jak daleko jest ona od narożnika, wzdłuż obu ramion i w wysokości. Kliknij zieloną liczbę, aby wpisać odległość, a bryła przesunie się dokładnie tam. Gdy zaznaczonych jest kilka brył, liczą się jako jedna: kątownik mierzy ich wspólny obrys, a wpisana wartość przesuwa je wszystkie razem, nie zmieniając ich położenia względem siebie.

Linie pomocnicze zielonych liczb biegną po podłodze, czyli w płaszczyźnie, w której leży kątownik, do punktu pod bryłą albo obok niej. Wysokość ma własną strzałkę. Przełącznik każdej liczby siedzi w jej ramce. Ramiona i podziałka to linie w przestrzeni: bryła przed nimi je zasłania, tak jak zasłoniłaby prawdziwy kątownik. Małe oko pod uchwytem to przełącza: z przekreślonym okiem bryły zasłaniają kątownik (tak jest na początku), z otwartym okiem kątownik zostaje widoczny ponad wszystkim. Liczby na ramionach bledną tam, gdzie przed nimi stoi bryła.

Przy punkcie środkowym zielone liczby liczą do środka bryły, także w wysokości. Tak ustawisz kulę środkiem dokładnie 15 mm od krawędzi, bez odejmowania promienia. Na ściance otwór 40 mm od lewej i 190 mm od góry ustawisz tak: zaznacz otwór, przełącz na punkt środkowy, wpisz 40 i 190. Wysokość liczy się tam od ścianki na zewnątrz.

Zarówno narzędzie Zmierz, jak i kątownik zostają tam, gdzie są, gdy szkicujesz i wracasz do widoku 3D. Żadne z nich nie trafia do historii. Kątownik jest zapisywany z projektem, tak samo jak pomiary narzędzia Zmierz, w przeglądarce i w pliku .lyl: po otwarciu projektu znowu tam są. Przycisk z okiem wśród przycisków narzędzia Zmierz ukrywa wszystkie pomiary i znowu je pokazuje; zapisywane jest też to, czy są ukryte, a dodanie, przesunięcie lub usunięcie pomiaru najpierw je pokazuje.

## Kątomierz

Kliknij {{ui:camera.protractor}} na pasku widoku, aby zmierzyć kąt. Obok otworzy się rząd przycisków i dopóki nie klikniesz przycisku ponownie albo nie naciśniesz [[Esc]], każde kliknięcie w widoku mierzy kątomierzem. Podobnie jak narzędzie Zmierz przyciąga się do narożników i krawędzi brył; obok brył stawia punkt na płycie.

![Kątomierz mierzy kąt widziany z góry: trzy kliknięte punkty, łuk między ramionami, kąt w stopniach i rząd przycisków obok narzędzia.](shot:protractor)

- {{ui:camera.protractorPoints}}: najpierw kliknij wierzchołek kąta, potem punkt na każdym ramieniu. Podczas stawiania ostatniego punktu kąt już widać; po trzecim kliknięciu zostaje, z łukiem między ramionami. To kąt w wierzchołku, od 0° do 180°. Patrząc prosto z góry, z przodu lub z boku, mierzy kąt tak, jak go tam widać: górny narożnik i dolny tuż pod nim to ten sam punkt. W widoku pochylonym jest to kąt w przestrzeni.
- {{ui:camera.protractorFaces}}: kliknij dwie płaskie ściany. Krótka niebieska kreska na każdej pokazuje, w którą stronę jest zwrócona, a etykieta podaje oba kąty, jakie tworzą ściany, najpierw mniejszy: fazka 45° względem góry daje 45° · 135°, dwa boki prostopadłościanu tylko 90°. Zakrzywiona ściana nie ma jednego kierunku, dlatego kątomierz prosi o płaską.
- {{ui:camera.protractorAxes}}: kliknij początek i koniec linii, na przykład wzdłuż krawędzi. Etykieta podaje jej kąty względem X, Y i Z, od pierwszego punktu w stronę drugiego: linia wznosząca się pod kątem 30° w prawo daje X 30° · Y 90° · Z 60°. Powyżej 90° linia wskazuje w stronę minusa, więc linia opadająca pionowo w dół daje Z 180°.

Następne kliknięcie po gotowym kącie zaczyna nowy, a {{ui:camera.protractorClear}} go usuwa. Kąt podąża za bryłami, gdy się je przesuwa lub obraca. Nic z niego nie jest zapisywane ani nie trafia do historii: znika, gdy odłożysz kątomierz.

## Odległości od początku układu i podczas przesuwania

W ustawieniach w sekcji {{ui:workspace.appearance}} są dwa przełączniki wymiarów na żywo:

- {{ui:workspace.showMoveDimensions}} pokazuje podczas przeciągania, o ile przesuwasz. Dotyczy to też podnoszenia niebieską strzałką nad bryłą; droga pokazuje się przy jej przednim narożniku. Klawisze strzałek też pokazują swoją drogę: naciśnięcia sumują się, dopóki nie zaznaczysz czegoś innego albo nie zaczniesz przeciągać, a [[Ctrl]]+[[↑]] i [[Ctrl]]+[[↓]] pokazują drogę w górę albo w dół. Po puszczeniu kliknij taką liczbę i wpisz dokładną odległość; wartość ujemna idzie w dół.
- {{ui:workspace.showOriginDimensions}} pokazuje odległości zaznaczenia od początku układu płyty, także przy kilku zaznaczonych bryłach. Zaznaczenie, które nie stoi na płycie ani na płaszczyźnie roboczej, pokazuje też swoją wysokość nad nią, w miejscu, gdzie spotykają się obie odległości. Poniżej liczba jest ujemna: jak głęboko leży jego wierzch albo spód, gdy przechodzi na wylot.

Z {{ui:workspace.dimensionsAlwaysVisible}} wymiary są widoczne cały czas. Bryła, która nie stoi na płaszczyźnie roboczej, pokazuje też swoją wysokość nad nią; kliknij liczbę, by wpisać nową. W {{ui:detail.title}} ta wysokość należy do {{ui:detail.distances}}.
Obok każdego wymiaru zaznaczonej bryły jest mała pinezka. Kliknij ją, a wymiar pozostanie na ekranie także wtedy, gdy bryła nie jest zaznaczona, będzie podążał za bryłą przy każdej zmianie i zapisze się razem z projektem. Kliknięcie liczby przypiętego wymiaru zaznacza jego bryłę, a kliknięcie pomarańczowej pinezki odpina wymiar. [[Q]] ukrywa także przypięte wymiary.
Okrągła rura lub pierścień pokazuje też swoją średnicę wewnętrzną w poprzek otworu, z własną pinezką. Przy kilku zaznaczonych bryłach pinezki obok wymiarów otaczającego je pudełka przypinają jego całkowity rozmiar: zostaje na ekranie, dopóki dwie lub więcej z nich są w projekcie. Wymiar przypięty do części wewnątrz grupy, na przykład średnica otworu, zostaje na ekranie po zamknięciu grupy; kliknij jego liczbę, aby otworzyć grupę z zaznaczoną tą częścią.
Z opcją {{ui:workspace.dimensionAxisColors}} każde pole ma kolor swojej osi, jak uchwyty: czerwony dla X, zielony dla Y i niebieski dla Z. Dzięki temu nawet przy małej części od razu widzisz, która liczba jest która.

Jeśli na chwilę przeszkadzają, naciśnij [[Q]]: wymiary i odległości wokół zaznaczenia znikają, a przesuwana część jest dobrze widoczna. Ponowne [[Q]] przywraca je. Uchwyt, na który wskazujesz, nadal pokazuje swój wymiar.

Przy bardzo małej części przeszkadzać mogą same uchwyty. [[Shift+Q]] ukrywa je wszystkie - kwadraty rozmiaru oraz strzałki podnoszenia, przesuwania i obracania - a ponowne [[Shift+Q]] je przywraca. Bez nich nadal możesz przeciągać część i wpisywać jej wymiary po prawej, a lista obiektów pokazuje, która część jest zaznaczona.

## Sprawdzanie luzu

Części, które po druku mają się ruszać - smok flexi, zawias drukowany w całości, pudełko z pokrywką, oś w otworze - potrzebują luzu między sobą. Za mały i sklejają się; jeśli nachodzą na siebie, drukują się jako jeden kawałek. {{ui:editor.tool.clearance}} obok {{ui:editor.tool.loftSketches}} sprawdza to przed drukiem. Bierze zaznaczone obiekty albo, gdy nic nie jest zaznaczone, wszystkie widoczne (te same, które bierze eksport), i sprawdza każdą parę:

- **{{ui:clearance.kind.overlap}}** (czerwony): obie części mają wspólną objętość. Widać ją na czerwono wewnątrz brył, które stają się przezroczyste, a lista podaje jej wielkość.
- **{{ui:clearance.kind.touching}}** (czerwony): stykają się i zleją się podczas druku.
- **{{ui:clearance.kind.tight}}** (pomarańczowy): najwęższa szczelina jest mniejsza niż {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (zielony): najwęższa szczelina jest co najmniej tak szeroka.

Każdy wiersz podaje obie części, a dla szczeliny jej szerokość i położenie: {{ui:clearance.direction.side}} (w tej samej warstwie) lub {{ui:clearance.direction.layer}} (nad lub pod: tam slicer może zostawić wolne tylko całe warstwy, więc szczelina cieńsza niż jedna warstwa się zamknie). Kliknięcie wiersza przenosi tam kamerę, obrysowuje obie części i zaznacza najwęższe miejsce linią z liczbą. Pary oddalone o więcej niż 5 mm nie są wymieniane. Projekt się nie zmienia: sprawdzenie niczego nie zapisuje i nie zostawia niczego do cofnięcia.

{{ui:clearance.threshold}} zaczyna się od 0,3 mm; 0,3 to ciasno, 0,4 to typowo przy druku w całości. Zmiana od razu przestawia listę bez nowego sprawdzania, a przeglądarka zapamiętuje wartość. {{ui:clearance.splitParts}} (na początku włączone) sprawdza też względem siebie osobne części jednego obiektu: smok flexi lub zawias zaimportowany jako jeden plik STL to jeden obiekt, ale jego ogniwa to osobne części. Na liście mają postać "Nazwa · Część 2". Część we wnęce innej, kulka w klatce, jest osobną częścią.

Jeśli zmienisz projekt przy otwartym oknie, pojawi się {{ui:clearance.stale}}; kliknij to lub {{ui:clearance.checkAgain}}. [[Esc]] lub {{ui:clearance.close}} zamyka okno. Skalowanie też zmienia szczeliny: model flexi zmniejszony do 70 % zachowuje tylko 70 % swojego luzu, więc po skalowaniu sprawdź ponownie.

Sprawdzenie mierzy siatkę trójkątów, którą dostaje też slicer. Okrągła oś i jej otwór to wielokąty z wierzchołkami na okręgu, więc szczelina może wyjść o kilka setnych mniejsza od okrągłych wymiarów. Para ze zbyt wieloma trójkątami jest oznaczona jako {{ui:clearance.kind.unchecked}}. AI wykonuje to samo sprawdzenie za pomocą `layerling_check_clearance`.

## Notatki

Notatka zapisuje to, czego geometria nie mówi: „Ta śruba jest o 0,3 mm za ciasna”, „jeszcze wydrukować pokrywkę”, „wymiar od Piotra”. Umieść ją przez {{ui:editor.tool.note}} albo klawiszem [[N]].

![Notatka przypięta do bryły wyświetla się jako ponumerowana pinezka.](shot:notes)

- Jeśli umieścisz notatkę **na bryle**, porusza się razem z nią.
- Jeśli umieścisz ją **obok**, zostaje na płaszczyźnie roboczej ({{ui:note.free}}).
- {{ui:note.detach}} odpina przypiętą notatkę od bryły.
- {{ui:note.forAi}} zamienia notatkę w prośbę do agenta AI na moście MCP (zob. [Budowanie z AI (MCP)](chapter:ai-with-mcp)): agent czyta ją przez `layerling_list_notes`, wykonuje pracę i odpowiada w tej samej notatce, pod twoim tekstem. Może też stawiać na modelu własne notatki, żeby w jakimś miejscu o coś zapytać lub coś zgłosić. Poproś agenta, by pilnował twoich notatek, a będzie na nie czekał za pomocą `layerling_wait_for_notes`: wtedy pracujesz już tylko na modelu, a każda nowa prośba zostaje podjęta, gdy tylko zaznaczysz pole, bez wracania do okna agenta.
- {{ui:editor.tool.group}} zabiera przypiętą notatkę do grupy; {{ui:editor.tool.ungroup}} przekazuje ją widocznej części pod nią, także grupie w środku. Dopóki grupa jest otwarta przez {{ui:group.edit}}, jej notatki poruszają się z częścią pod nimi i wracają do grupy po {{ui:group.done}}; anulowanie przywraca je do stanu sprzed edycji.
- Gdy jej bryła zostanie usunięta albo pod nią nie ma już widocznej bryły, notatka zostaje tam, gdzie stała, na płaszczyźnie roboczej.
- Przeciągnięcie pinezki przesuwa notatkę. Kliknięcie pinezki zwija kartę, zostaje tylko mały numer; kolejne kliknięcie znów ją rozwija. Kliknięcie w tekst pozwala go edytować.
- Podczas pisania [[Enter]] zachowuje tekst, a [[Esc]] przywraca go do stanu sprzed rozpoczęcia. [[Shift]]+[[Enter]] zaczyna nowy wiersz.
- **W szkicu** notatkę umieszcza też {{ui:editor.tool.note}} lub klawisz [[N]], w dowolnym miejscu szkicu. Wszystkie notatki szkicu należą do jego bryły: w widoku 3D siedzą na niej, na wierzchu wyciągniętej lub przeciągniętej bryły i na narysowanym profilu bryły obrotowej, i przesuwają się razem z nią. Po ponownym otwarciu szkic pokazuje notatki bryły, także te umieszczone w 3D. W szkicu Cofnij cofa notatkę tak jak linię, a {{ui:sketch.cancel}} odrzuca zmiany w notatkach. [[Shift]]+[[N]] także tu pokazuje albo ukrywa notatki.

Notatki zapisują się w projekcie, nie pojawiają się w żadnym eksporcie i można je pokazać albo ukryć przez {{ui:visibility.notes}} (w {{ui:editor.visibilityOptions}}, strzałce obok ikony oka) albo skrótem [[Shift]]+[[N]]. Gdy są ukryte, przycisk z okiem pod przyciskiem notatki na pasku po lewej pokazuje ich liczbę, żeby ich nie przeoczyć.

## Punkty odniesienia

Punkt odniesienia to sam znak w przestrzeni, jak kreska ołówkiem albo punkt trasowania w warsztacie: nie należy do żadnej bryły, nigdy nie jest drukowany, a inne rzeczy się do niego przyciągają. Kliknij bryłę prawym przyciskiem i wybierz {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} albo {{ui:contextMenu.markMidpoints}}: punkty pojawią się na górnej ścianie bryły (całego zaznaczenia, jeśli zaznaczyłeś kilka). {{ui:contextMenu.markFaceCenter}} ustawia natomiast punkt na środku płaskiej ściany, na którą kliknięto prawym przyciskiem, na przykład z boku lub na końcu. Gdy ustawiono punkt obrotu, {{ui:contextMenu.markPivot}} stawia punkt dokładnie na nim, więc środek innej części przyciąga się do punktu, wokół którego obraca się zaznaczenie.

- Przeciągnij punkt, aby go przesunąć: przyciąga się do narożników, środków krawędzi i ścian brył, do ich rzeczywistych narożników i do innych punktów. Przytrzymaj [[Alt]], aby przesuwać go swobodnie. Albo kliknij go, aby zobaczyć jego współrzędne i wpisać nowe. Są w ustawionej jednostce. Każdą kartę można odsunąć za tytuł, jeśli coś zasłania, osobno: pozostałe zostają na miejscu, a dwukrotne kliknięcie tytułu odkłada ją z powrotem. Karta dotknięta ostatnio stoi przed pozostałymi. **Usuń wszystkie** w karcie albo **Usuń wszystkie punkty odniesienia** w menu prawego przycisku (na bryle albo na pustym miejscu widoku 3D) usuwa naraz wszystkie punkty. {{ui:common.delete}} usuwa punkt.
- Narzędzie Zmierz też potrafi postawić punkt: {{ui:camera.tapeMarkMiddle}}, do połowy wypełniony znacznik w środku pomiaru, stawia go w jego środku, na przykład w środku okrągłego otworu. Mierzy też od punktu: przyciąga się do punktów odniesienia jak do narożników.
- Gdy przeciągasz kształt, jego krawędzie i środek przyciągają się do punktu, tak jak do innych kształtów ({{ui:workspace.objectSnap}}). Kątownik też przyciąga się do punktów.
- Punkty zapisują się w projekcie, nie pojawiają się w żadnym eksporcie i są pokazywane albo ukrywane razem z notatkami przez {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- AI może je stawiać, wypisywać i usuwać poleceniami `layerling_add_reference_points`, `layerling_list_reference_points` i `layerling_remove_reference_points`.

## Obrazy referencyjne

Obraz referencyjny to obraz, do którego wyrównujesz części: połóż zdjęcie płytki drukowanej na dnie jej obudowy i ustaw na nim dystanse, otwory i wycięcia na złącza. To pomoc, a nie bryła: nigdy nie jest drukowany ani eksportowany (STL, 3MF, OBJ, STEP, SVG), nigdy nie wchodzi do grupy, pakietu ani cięcia, a szacunek wydruku go pomija.

- Otwórz {{ui:editor.import}} i wybierz {{ui:import.referenceImage}}, a potem obraz PNG, JPG, WebP, GIF lub BMP. Trafia na płaszczyznę roboczą - na płytę albo na ścianę, na której ustawiono płaszczyznę roboczą - z dłuższym bokiem 100 mm, w 40 % przezroczysty.
- Przesuwaj go, obracaj i zmieniaj jego rozmiar uchwytami jak każdy kształt. Bryła przed nim jest wybierana pierwsza, więc praca na nim nie chwyta obrazu.
- {{ui:referenceImage.seeThrough}} w jego ustawieniach rozjaśnia go od pełnego do ledwo widocznego.
- {{ui:referenceImage.calibrate}} nadaje mu prawdziwy rozmiar, jak w szkicu: kliknij dwa punkty na obrazie, których rzeczywistą odległość znasz - na przykład dwa otwory montażowe płytki - i wpisz tę odległość w {{ui:referenceImage.distance}}. Obraz zachowuje proporcje i środek.
- W szkicu na płycie obraz widać pod rysunkiem: na jego miejscu, w jego rozmiarze i obrocie, odbity, jeśli go odbito, i z ustawieniem {{ui:referenceImage.seeThrough}}, więc można po nim rysować. Obraz pochylony lub odbity góra-dół oraz każdy obraz w szkicu na ścianie pokazuje tylko swój obrys.
- Zablokuj go kłódką w nagłówku jego ustawień, a zostanie na miejscu: kliknięcia przechodzą przez niego na płytę. Wybierz go na liście obiektów, aby go odblokować.
- Obraz jest zapisany w pliku projektu tylko raz, niezależnie od tego, ile razy go skopiujesz lub cofniesz. Duży obraz powiększa plik o tyle samo; komunikat przy dodawaniu podaje jego rozmiar.
- AI dodaje, przesuwa, kalibruje, rozjaśnia i blokuje go za pomocą `layerling_reference_image`. Z `trace` obrysowuje obraz w bryłę szkicu stojącą na nim, jak {{ui:sketch.traceImage}} w szkicu.
