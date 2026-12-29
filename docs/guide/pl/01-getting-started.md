---
title: Pierwsze kroki
summary: Od pustej kartki do pierwszej części na drukarkę 3D w pięć minut, bez konta i bez instalowania czegokolwiek.
---

layerling to program do projektowania na potrzeby druku 3D, który działa wprost w przeglądarce. Część budujesz z prostych kształtów, wycinasz w niej otwory, zaokrąglasz krawędzie i wysyłasz ją do slicera. Niczego nie trzeba instalować ani zakładać konta. To, co zbudujesz, zostaje na Twoim komputerze.

![Strona startowa layerling: na górze przycisk nowego projektu 3D, poniżej Twoje projekty i krótki przewodnik.](shot:start-page)

## Tworzenie projektu

Otwórz [layerling.com](https://layerling.com/). Na stronie startowej kliknij {{ui:dashboard.createDesign}}. Otworzy się edytor z pustą płaszczyzną roboczą, czyli siatką, na której wszystko nabiera kształtu.

Jeśli masz już plik, nad którym chcesz pracować dalej, użyj {{ui:dashboard.importGeometry}}. Działa to z projektami layerling (`.lyl`), a także z plikami STL, OBJ, 3MF, STEP, SVG, DXF, PNG i JPG. Plik możesz też przeciągnąć z menedżera plików na stronę startową.

Wszystkie Twoje projekty pojawiają się potem na stronie startowej z obrazkiem podglądu. Są przechowywane w pamięci przeglądarki i zapisywane automatycznie po każdej zmianie, dlatego nie ma przycisku zapisu. **layerling nie ponosi odpowiedzialności za projekty przechowywane w przeglądarce.** Przeglądarka może zawieść, a jej aktualizacja może narobić kłopotów, więc co jakiś czas rób kopię zapasową projektów przyciskiem {{ui:dashboard.backupAll}} na stronie startowej albo zapisuj je jako pliki. Kopię przywraca {{ui:dashboard.restoreBackup}}. Jak spakować projekty do pliku i komuś je przekazać, opisuje rozdział [Pliki i zapis](chapter:files-and-saving). Jeśli chcesz mieć przypomnienie, włącz {{ui:workspace.confirmTabClose}} w ustawieniach (koło zębate w wierszu tytułu): przeglądarka zapyta wtedy przed zamknięciem lub odświeżeniem karty z otwartym projektem. To ustawienie obowiązuje dla każdego projektu w tej przeglądarce.

## Edytor w skrócie

![Edytor z podpisanymi obszarami: na górze wstążka, po lewej kostka widoku, a pod nią pasek widoku, obok komunikat stanu i lista obiektów, po prawej właściwości zaznaczonego kształtu.](shot:editor-areas)

- **Na górze** jest **wstążka**. Jest podzielona według zadań: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} i {{ui:editor.group.file}}. {{ui:editor.group.help}} jest nad nią w wierszu tytułu, a domek obok kart prowadzi z powrotem na stronę startową; tuż obok przycisk plusa ({{ui:dashboard.createDesign}}) od razu otwiera nowy projekt. Gdy okno jest za wąskie na wszystkie grupy, najrzadziej używane zwijają się do jednego przycisku pod swoją nazwą, z małą strzałką w kolorze grupy pod spodem: wskaż go albo stuknij, a jego narzędzia otworzą się pod nim. Wyjątkiem jest zwinięta grupa {{ui:editor.group.history}}: jej przyciskiem jest samo {{ui:editor.tool.undo}}, a dopiero strzałka pod nim otwiera {{ui:editor.tool.redo}} i resztę. Przycisk {{ui:editor.group.shapes}} ma tę samą strzałkę: zatrzymaj na niej mysz, a otworzy się biblioteka kształtów; zamknie się chwilę po tym, jak mysz ją opuści, chyba że klikniesz przycisk, zaczniesz pracę w bibliotece albo ją przypniesz. Pinezka w prawym górnym rogu, na lewo od lupy, trzyma zamiast tego wszystkie grupy otwarte. Najedź na ikonę, aby zobaczyć jej nazwę, także na wyszarzoną. {{ui:interactiveHelp.title}} (znak zapytania pod {{ui:editor.group.help}} albo Shift+F1) objaśnia każdą z nich jednym kliknięciem i prowadzi do jej części tej instrukcji. Gdziekolwiek widzisz mały znak zapytania, na przykład we właściwościach kształtu, w bibliotece kształtów albo w oknach narzędzi, prowadzi on prosto do pasującego rozdziału tej instrukcji. Szara ikona mówi też, na co czeka, na przykład {{ui:editor.needs.oneBody}} albo {{ui:editor.needs.locked}}. Nie możesz znaleźć narzędzia? Naciśnij [[Ctrl]]+[[K]] i wpisz jego nazwę; pusty projekt przypomina o tym na dole widoku.
- **Na środku** leży płaszczyzna robocza. Tu umieszczasz kształty, nadajesz im formę i oglądasz wynik.
- **Po prawej** pojawiają się **właściwości** zaznaczonego kształtu: kolor, wymiary, pozycja i wszystko inne, co go tworzy. Wpisywanie liczb jest dokładniejsze niż przeciąganie.
- **Po lewej** jest **pasek widoku**, a nad nim **kostka widoku**. Służą do poruszania się po scenie, więcej w rozdziale [Widok i płaszczyzna robocza](chapter:view-and-workplane).
- **Obok paska widoku** otwiera się **lista obiektów** ([[Ctrl]]+[[Shift]]+[[O]]) ze wszystkimi kształtami projektu. Więcej w rozdziale [Zaznaczanie i rozmieszczanie](chapter:select-and-arrange).
- **W lewym górnym rogu widoku** pojawia się **komunikat stanu**, gdy layerling ma ci coś do powiedzenia, na przykład czego narzędzie od ciebie oczekuje. Gdy nie ma nic do powiedzenia, nie ma go. Po kroku takim jak połączenie krótko mówi, co zrobiono, i proponuje {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} w ustawieniach wyłącza te komunikaty.
- **Okna narzędzi** otwierają się nad płaszczyzną roboczą, gdy uruchamiasz narzędzie takie jak zaokrąglenie, szyk albo drążenie. Gdy coś zasłaniają, odsuń je za pasek tytułu.
- **Na samej górze** przełączasz między {{ui:editor.modeGeometry}} a {{ui:editor.modeSketch}}, zmieniasz nazwę projektu oraz wybierasz język i motyw kolorów.

## Przyciski wokół obszaru roboczego

Najedź na przycisk, aby zobaczyć jego nazwę. Jeśli nie wiesz, co robi dany przycisk, kliknij {{ui:interactiveHelp.title}} w sekcji {{ui:editor.group.help}} ([[Shift]]+[[F1]]), a potem ten przycisk. Oto te, o które ludzie pytają najczęściej.

### Wklej

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) dodaje do projektu to, co skopiowałeś przyciskiem {{ui:editor.tool.copy}}. {{ui:common.duplicate}} kopiuje i wkleja w jednym kroku. Wklejenie stawia każdą część trochę obok miejsca, w którym była. Części pochodzące z innego programu mogą wylądować daleko od płyty i dla nich jest w ustawieniach, w sekcji {{ui:workspace.controls}}, opcja {{ui:workspace.pasteCentered}}: wklejenie stawia wtedy części razem na środku płaszczyzny roboczej i opuszcza je na nią. Aby wkleić w określonym miejscu, kliknij tam prawym przyciskiem i wybierz {{ui:contextMenu.pasteHere}} albo wskaż to miejsce i naciśnij [[Ctrl]]+[[Shift]]+[[V]]. Części trafiają razem, środkiem, w to miejsce i stają na płaszczyźnie roboczej. Gdy włączona jest {{ui:inspector.snapGrid}}, oba sposoby trzymają się jej kroków: kopia części leżącej na siatce też leży na siatce.

### Usuń

{{ui:common.delete}} ([[Delete]]) usuwa zaznaczone kształty. {{ui:editor.tool.undo}} je przywraca.

### Rozgrupuj

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) rozkłada zaznaczoną grupę z powrotem na kształty, z których powstała. Rozkłada także bryłę ze szkicu o kilku osobnych konturach na jedną bryłę dla każdego konturu, każdą z własnym szkicem.

### Ustawienia obszaru roboczego

{{ui:editor.workspaceSettings}} otwiera ustawienia obszaru roboczego: jednostkę, rozmiar płyty, drukarkę, siatkę, kolory, światło i więcej. Więcej w rozdziale [Widok i płaszczyzna robocza](chapter:view-and-workplane).

### Motyw

{{ui:common.theme}} na samej górze wybiera wygląd layerling: jak w systemie, jasny, srebrny, ciemny albo grafitowy.

### Zmiana nazwy projektu

= {{ui:dashboard.nameAndDescription}} otwiera jedno okno do edycji nazwy i opisu projektu.

{{ui:editor.renameProject}}: ołówek obok nazwy na samej górze. Wpisz nową nazwę i naciśnij [[Enter]]. Przycisk obok, {{ui:dashboard.nameAndDescription}}, otwiera jedno okno na jedno i drugie: nazwę i opis.

### Nazwa projektu

Nazwa projektu ({{ui:confirm.projectName}}) stoi na samej górze. Kliknij ją, wpisz nową, a [[Enter]] ją zachowa.

### Opcje widoczności

{{ui:editor.visibilityOptions}}, czyli strzałka obok ikony oka, zawiera to, co możesz pokazać lub ukryć: listę obiektów, wszystko, co ukryłeś, wszystko poza zaznaczeniem ({{ui:contextMenu.hideOthers}}), notatki i nawisy wydruku. Więcej w rozdziale [Zaznaczanie i rozmieszczanie](chapter:select-and-arrange).

### Ukryj zaznaczone

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) ukrywa zaznaczone kształty. Zostają w projekcie i na liście obiektów, a {{ui:editor.visibilityOptions}} pokazuje je z powrotem.

### Szukaj poleceń

{{ui:palette.open}}: wpisz, czego szukasz, narzędzie, kształt albo ustawienie, i kliknij wynik.

### Ukryj pasek widoku

{{ui:camera.hide}} chowa pasek widoku po lewej i daje obszarowi roboczemu więcej miejsca. {{ui:camera.show}} przywraca je z powrotem.

### Siatka przyciągania

{{ui:inspector.snapGrid}} na dole właściwości to krok, do którego przyciąga się przesuwanie i zmiana rozmiaru. Obok niej mały przełącznik **mm | in** zmienia jednostkę. Więcej w rozdziale [Widok i płaszczyzna robocza](chapter:view-and-workplane).

### Jednostka i skala

Przełącznik **mm | in** obok {{ui:inspector.snapGrid}} zmienia dla tego projektu jednostkę, siatkę płyty i krok przyciągania. Gdy projekt zawiera klocki lub używa jednostki **stud**, obok pojawia się trzeci przycisk {{icon:BrickUnitIcon}}. Przycisk wybranej jednostki pokazuje skalę ustawioną w ustawieniach (cm, m lub ft zamiast mm lub in), a jego podpowiedź podaje pełną skalę, na przykład 1:10 (centymetry).

### Stopka

Na dole okna: {{ui:dashboard.sponsor}} prowadzi do strony, na której możesz wesprzeć projekt; {{ui:dashboard.userGuide}} otwiera tę instrukcję; {{ui:dashboard.faq}} otwiera w niej stronę z częstymi pytaniami; {{ui:dashboard.forum}} prowadzi do miejsca na pytania, pomysły i zgłoszenia błędów (dyskusje na GitHubie, a po niemiecku forum drucktipps3d); **Facebook** prowadzi do tamtejszej grupy użytkowników; {{ui:editor.bugReport}} tworzy plik ZIP do zgłoszenia błędu; **GitHub** prowadzi do projektu na GitHubie, a numer wersji otwiera listę zmian. Odnośniki do noty prawnej i polityki prywatności należą do tego, kto prowadzi używaną przez Ciebie kopię layerling. Na stronie startowej {{ui:dashboard.shortcutsLink}} otwiera listę skrótów klawiszowych, a nota prawna i polityka prywatności są w małym wierszu poniżej, obok informacji o znaku towarowym. **Logos** znajduje się na stronie startowej obok linku **Facebook** i prowadzi do logo, banerów profilowych i odznak do pobrania.

### Tryb skupienia

= Daje więcej miejsca na pracę, ukrywając pasek tytułu i stopkę; przycisk wyjścia na kompaktowym pasku skupienia lub [[Ctrl]]+[[Shift]]+[[F]] przywracają je.

Na małym ekranie {{ui:focusMode.enter}} oddaje pracy wiersz tytułu i stopkę: włącza go przycisk z dwiema strzałkami skierowanymi na zewnątrz w prawym górnym rogu, [[Ctrl]]+[[Shift]]+[[F]] lub wyszukiwanie poleceń. Wstążka przesuwa się w górę, a widok sięga do krawędzi okna. Mały pasek pod wstążką zachowuje domek do strony startowej, przycisk plusa dla {{ui:dashboard.createDesign}}, karty {{ui:editor.modeGeometry}} i {{ui:editor.modeSketch}}, lupę, ustawienia i przycisk z dwiema strzałkami skierowanymi do środka, który kończy tryb; pasek można przeciągnąć za uchwyt w inne miejsce, a dwuklik na uchwycie przywraca go. layerling zapamiętuje wybór w tej przeglądarce, a gdy przeglądarka wypełnia cały ekran (F11), sam przechodzi w tryb skupienia.
Pasek pokazuje też nazwę projektu; kliknij ją, aby zmienić nazwę bez wychodzenia z trybu skupienia.
Przytrzymaj kursor myszy przy dolnej krawędzi okna, aby wysunąć stopkę nad widok; zniknie ponownie chwilę po odsunięciu kursora.

### Podgląd i prezentacja

Aby obejrzeć model bez edytora dookoła, [[Ctrl]]+[[Alt]]+[[P]] włącza {{ui:viewMode.preview}}: znikają wstążka, wiersz tytułu, stopka, lista obiektów, właściwości i pasek kamery, a płaszczyzna robocza z siatką i kostka widoku zostają. [[Ctrl]]+[[Alt]]+[[F]] włącza {{ui:viewMode.presentation}}: zostaje sam model, bez płaszczyzny roboczej i zaznaczenia, a przeglądarka wypełnia ekran, by pokazać projekt albo zrobić czysty zrzut ekranu. Ten sam klawisz, [[Esc]] lub przycisk w prawym górnym rogu przywraca wszystko jak było; oba są też w wyszukiwarce poleceń. Działają też w otwartym szkicu: w podglądzie rysujesz dalej, a [[Esc]] kończy najpierw linię, narzędzie i zaznaczenie, a dopiero potem widok; prezentacja pokazuje sam rysunek, który można przesuwać i powiększać, bez obrotu. W prezentacji [[T]] lub przycisk {{ui:viewMode.turntable}} powoli obraca widok wokół modelu, do pokazania go lub krótkiego nagrania ekranu; przeciąganie myszą go zatrzymuje. Przy kilku płytach roboczych stół obrotowy obraca się wokół części z bieżącej płyty, a po wyjściu z prezentacji wracają wcześniejszy widok i powiększenie. {{ui:viewMode.save}} obok tworzy z pełnego obrotu plik do wysłania, na przykład klientowi: 12-sekundowe wideo lub animowany GIF, który w wielu e-mailach i na forach odtwarza się sam. Zaczyna się od widocznego kąta i powiększenia, pokazuje tylko model i nosi nazwę projektu; [[Esc]] anuluje. {{ui:viewMode.background}} nadaje prezentacji własny kolor, żeby białe lub bardzo jasne części były wyraźne: jeden z gotowych kolorów, dowolny z pola kolorów albo wartość szesnastkową. Wybór zostaje na następny raz i obowiązuje też w zapisanym pliku, a edytor zachowuje swoje tło; {{ui:viewMode.backgroundEditor}} go cofa. Szkic pokazuje się na kolorze swojego arkusza. {{ui:viewMode.text}} umieszcza w rogu obok modelu kilka wierszy, na przykład jego nazwę, klienta i datę, w wybranych kolorach i z ramką w tle lub bez niej. Są też w zapisanym pliku. Należą do projektu i trafiają do jego pliku `.lyl`, gdzie przeczyta je każdy, komu go przekażesz. {{ui:viewMode.explode}} rozsuwa części suwakiem i pokazuje, jak do siebie pasują: opcja {{ui:viewMode.explodeAll}} od środka na zewnątrz, w innym razie wzdłuż X, Y lub Z. Wzdłuż osi pierwsza część zostaje na miejscu, a pozostałe oddalają się od niej w kolejności, w jakiej na sobie leżą; w przypadku obudowy jest to Z, a nad nią płytka, pokrywa i śruby. Części zestawu przesuwają się osobno, a grupa jako jedna część. Zapisany plik pokazuje części tak, jak ustawia je suwak. Projekt się nie zmienia, a każda prezentacja zaczyna się od 0 %.

![Tryb podglądu: zostaje tylko płaszczyzna robocza z siatką, kostka widoku i model, a w prawym górnym rogu przycisk Wyjdź z podglądu.](shot:preview-mode)

## Twoja pierwsza część

Jako przykład zbudujemy sześcian z otworem.

1. Kliknij {{ui:editor.addShape}} na wstążce i wybierz {{ui:shape.box}}. Kształt zawiśnie teraz na wskaźniku myszy. Kliknięcie na płaszczyźnie roboczej go odkłada.
2. Po prawej ustaw wymiary, na przykład 40 mm długości, 40 mm szerokości i 20 mm wysokości.
3. W ten sam sposób umieść na środku {{ui:shape.cylinder}} o średnicy 14 mm i wysokości 30 mm. Powinien być wyższy od sześcianu, żeby przechodził przez niego na wylot.
4. Zaznacz walec i kliknij po prawej {{ui:inspector.hole}}. Stanie się przezroczysty: bryła zamieniła się w narzędzie, które usuwa materiał.
5. Zaznacz oba kształty i kliknij {{ui:editor.tool.group}}. Sześcian ma teraz otwór.

![Walec jest otworem i wystaje nad górną ścianę sześcianu.](shot:hole-before)

![Po zgrupowaniu sześcian ma otwór na wylot.](shot:hole-after)

Tak powstają otwory, rowki i kieszenie. Szczegółowo wyjaśnia to rozdział [Bryły i otwory](chapter:solids-and-holes).

## Nowości od ostatniej wizyty

= Otwiera listę nowości w kolejnych wersjach, od najnowszej.

Gdy po aktualizacji znów otworzysz layerling, karta na stronie startowej pokaże, co dodano od Twojej ostatniej wizyty: każdą wersję od tamtego czasu, od najnowszej. Po długiej przerwie przewiniesz listę wewnątrz karty. Pod nimi {{ui:whatsNew.earlier}} dokłada też wersje sprzed Twojej ostatniej wizyty. Zamknij kartę przyciskiem {{ui:whatsNew.dismiss}}, a nie pojawi się do następnej aktualizacji. {{ui:whatsNew.footerLink}} w stopce strony startowej w każdej chwili znów pokaże najnowsze zmiany. W edytorze tę samą listę otwiera przycisk {{ui:whatsNew.footerLink}} obok {{ui:editor.guide}} w prawym górnym rogu albo wyszukiwarka poleceń; zostaje otwarta obok projektu, gdy wypróbowujesz nowości. Przeglądarka zapamiętuje ostatnią wersję, którą widziałeś, i nic o Tobie jej nie opuszcza.

Od czasu do czasu nad nią pojawia się druga karta: wiadomość od autora layerlinga, na przykład o przerwie, w której odpowiedzi trwają dłużej. Widać ją tylko w dniach, dla których jest przeznaczona, a {{ui:announcement.hide}} ją ukrywa. Niektóre, na przykład życzenia świąteczne, przez pierwsze dni pozostają na miejscu i dopiero potem można je ukryć.

W kopii layerling na Twoim własnym komputerze lub serwerze komunikat „Dostępna aktualizacja” ma przycisk {{ui:update.previewShow}}, który przed instalacją pokazuje, co aktualizacja przynosi. Lista jest pobierana z GitHuba dopiero po naciśnięciu przycisku.

## Od projektu do wydruku

Gdy część jest gotowa, kliknij {{ui:editor.export}}, wybierz STL lub 3MF i pobierz plik. Otwórz go w slicerze, na przykład w Bambu Studio, PrusaSlicer, OrcaSlicer albo Cura. Jeśli wybierzesz swoją drukarkę w ustawieniach, już podczas budowania zobaczysz, czy część mieści się na stole drukarki. Więcej w rozdziale [Drukowanie](chapter:printing).

> **Wskazówka:** Jeśli przychodzisz z Tinkercada, szybko się odnajdziesz: płyta, kształty, bryła i otwór, grupowanie, wyrównywanie i odbicie lustrzane działają prawie tak samo. Nowe są głównie fazowanie i zaokrąglanie, drążenie, gwinty i szkice. Własne projekty z Tinkercada też możesz przenieść, zobacz [Pliki, zapis i udostępnianie](chapter:files-and-saving).
