---
title: Tekst i napisy na łuku
summary: Wypukłe albo grawerowane napisy w ośmiu krojach pisma lub we własnej czcionce, a jeśli chcesz, także wzdłuż własnej krzywej lub łuku okręgu, na przykład na monecie, pokrywce albo pierścieniu.
---

## Dodawanie tekstu

Wybierz {{ui:shape.text}} w bibliotece kształtów i umieść go. W polu {{ui:prop.text}} po prawej wpisz, co ma tam być napisane. Ustawienia poniżej:

- **{{ui:prop.font}}:** dostępnych jest osiem krojów: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (litery z prostych linii) i Japanese (Zen Maru Gothic). Nowy tekst zaczyna w kroju Sans. Polskie litery, takie jak ą, ę, ł, ż, a także litery z akcentami i znak € są w każdym kroju, podobnie jak kana, popularne kanji i wiele rzadkich z nazwisk, takich jak 澤, 槇 i 檜: japońskie imię działa w każdym kroju i na plakietce z imieniem. Japońskie litery są pobierane, gdy tekst potrzebuje ich po raz pierwszy (rzadkie kanji w drugim pliku, tylko gdy tekst któreś zawiera), więc taki tekst przez chwilę pokazuje znaki zapytania. Potem zostają na komputerze, więc od tej chwili japoński działa także offline. Działa też chiński: znaki uproszczone i tradycyjne, takie jak 说明书 i 說明書, pochodzą z Resource Han Rounded, z kolejnych plików pobieranych w ten sam sposób, tylko tych, których tekst potrzebuje. Do tego dochodzą Twoje własne czcionki, zobacz niżej [Twoje czcionki](#twoje-czcionki). Aby każdy nowy tekst zaczynał się inną czcionką, także własną, wybierz ją w jakimś tekście i kliknij {{ui:inspector.saveDefaults}}.
Jeśli wybranej czcionce brakuje znaku i rysuje zamiast niego znak zapytania, komunikat pod {{ui:prop.font}} wskazuje brakujące znaki.
- **{{ui:nameTag.letterSize}}:** jak duże są litery na płycie, w X i Y, patrząc z góry; mierzy się od dołu do góry wielkiej litery. Wielkość widać też przy zaznaczonym tekście: kliknij ją tam, aby wpisać inną. Suwak sięga do 60 mm; większe litery, aż do 400 mm, można wpisać ręcznie.
- **{{ui:prop.height}}:** jak grube są litery, w Z: tak daleko wystają z powierzchni.
- **{{ui:prop.bevel}}:** zaokrągla krawędzie liter, żeby wyglądały łagodniej. {{ui:prop.segments}} decydują, w ilu krokach.
- **{{ui:nameTag.letterEdge}}:** zaokrągla albo fazuje górną krawędź liter, jak na plakietce z imieniem: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} albo {{ui:nameTag.edge.chamfer}}, z {{ui:nameTag.letterEdgeSize}} (na początek 0,4 mm, najwyżej tyle, ile wysokość tekstu, do 5 mm). Sięga dalej niż {{ui:prop.bevel}}, ale tylko na szerokość kresek: tam, gdzie kreska jest cieńsza niż dwa razy rozmiar, krawędź kończy się węższą górą. Spód zostaje płaski, więc pojedyncze litery można potem przykleić. W pliku STEP taka krawędź składa się z małych płaskich ścian. Gdy krawędź jest wybrana, zastępuje {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** pojawia się po wybraniu krawędzi: {{ui:prop.textEdgeSide.top}} (domyślnie, spód płaski jak wyżej), {{ui:prop.textEdgeSide.bottom}} albo {{ui:prop.textEdgeSide.both}}. Dół jest dla tekstu, którego używasz jako otworu, by wyciąć wgłębione litery w innej bryle: {{ui:nameTag.edge.chamfer}} tak duże jak głębokość cięcia daje każdej literze rowek w kształcie V, który drukuje się bez mostów, także na ściance bocznej. Tam, gdzie kreska jest cieńsza niż dwa razy rozmiar, jej cięcie po prostu zostaje płytsze, jak przy frezie V; w pełnym tekście stojącym na stole taka kreska zaczynałaby się w powietrzu i pole o tym mówi. Przy {{ui:prop.textEdgeSide.both}} każda krawędź ma najwyżej połowę wysokości tekstu (nadal do 5 mm). Zaokrąglenie u dołu tworzy nawis przy stole, więc tam czyściej drukuje się {{ui:nameTag.edge.chamfer}}. Warstwy plakietki z imieniem zachowują krawędź u góry.
- **Długość:** Tekst może mieć do 250 znaków. Litery zachowują swój rozmiar, a wiersz staje się tak długi, jak trzeba; aby go skrócić, zmniejsz litery. {{ui:nameTag.letterEdge}} działa dla tekstu do 40 znaków, bo przy dłuższym obliczenia trwałyby minuty.
- **Rozmiar:** długość i szerokość wiersza ustawiasz jak przy każdym kształcie. Przeciągnij uchwyty albo wpisz wymiary.
- **{{ui:prop.textSpacing}}:** odstęp między literami ponad ten, który ma czcionka, w procentach wielkości liter: 0 zostawia go tak, jak zrobiła go czcionka, powyżej litery stoją dalej od siebie, poniżej (do -50) ciaśniej, czego często potrzebuje własna czcionka. Litery zachowują rozmiar, a ramka podąża za wierszem, w tekście prostym i na łuku. Odstęp nie jest stosowany do arabskiego i hebrajskiego, których litery się łączą.
- **{{ui:prop.textStretch}}:** na początku wyłączone: litery zachowują proporcje i stoją na środku ramki, więc ramka rozciągnięta szerzej lub głębiej, niż potrzebuje słowo, zostaje większa od liter. Włącz to, a litery zostaną rozciągnięte na całą ramkę w obu kierunkach: wielką literę można obniżyć albo zwęzić, jak w Tinkercadzie. Dotyczy to prostego tekstu. Tekst na łuku ma własną wielkość liter.
- **{{ui:prop.textKerning}}:** przysuwa do siebie pary liter, między którymi zostaje za dużo miejsca, jak AY, AV, LT czy To, mierząc kształty samych liter, w każdej czcionce, także we własnych. Nowe teksty mają go włączonego; teksty utworzone wcześniej mają go wyłączonego, żeby w zapisanym projekcie nic się nie przesunęło. Litery zachowują swoją wielkość, a ramka się dopasowuje. Działa przy tekście prostym i wygiętym, nie przy tekście pionowym, arabskim, hebrajskim, japońskim, chińskim ani koreańskim.
- **{{ui:prop.textVertical}}:** układa litery od góry do dołu, każdą na środku jednej pionowej linii, na tabliczkę na framudze drzwi albo imię wzdłuż długopisu. Ramka staje pionowo, a litery zachowują rozmiar. {{ui:prop.textSpacing}} ustawia odstęp między nimi. W tekście na łuku litery tworzą kolumnę wzdłuż lewej strony okręgu, każda stoi prosto. {{ui:prop.textInwardColumn}} przenosi kolumnę na prawą stronę.

![Ustawienia tekstu: sam tekst, krój pisma, rozmiar i wysokość liter oraz dalsze pola poniżej.](shot:text-settings)

Tekst jest na początku jedną bryłą. Jeśli chcesz obrabiać litery osobno, kliknij {{ui:inspector.separateParts}}. Wtedy każda litera jest osobnym kształtem.

**Pojedyncze litery w jednej linii:** {{ui:nameTag.letterSize}} to wysokość wielkiej litery, a wymiary na płaszczyźnie roboczej dotyczą ramki wokół liter. Przy tej samej wielkości liter „a” ma więc niższą ramkę niż „b” lub „g”. Jeśli litery będące osobnymi tekstami mają do siebie pasować, zaznacz je wszystkie i ustaw {{ui:nameTag.letterSize}} w panelu po prawej, zamiast nadawać ich ramkom ten sam wymiar. {{ui:inspector.alignBaseline}} w tym samym panelu ustawia potem zaznaczone teksty na jednej linii pisma, a ogonek „g” zwisa pod nią. Zablokowany tekst zostaje na miejscu, w przeciwnym razie ten zaznaczony jako pierwszy. Rób to po jednym rzędzie.

**Kilka wierszy:** Tekst ma jeden wiersz. Na szyld lub tabliczkę z kilkoma wierszami otwórz pod ustawieniami kartę {{ui:textBlock.title}}: wpisz wiersze w {{ui:textBlock.lines}}, wybierz {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} lub {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} i {{ui:textBlock.step}} - przy 80 % każdy wiersz jest o jedną piątą mniejszy od poprzedniego. Przycisk robi z każdego wiersza osobny tekst pod poprzednim, w czcionce, wysokości i wypełnieniu tego tekstu; pierwszy zajmuje miejsce tego tekstu. Potem każdy wiersz może dostać własny rozmiar, czcionkę lub kolor. Szybciej: [[Alt]]+[[Enter]] w polu {{ui:prop.text}} otwiera kartę z nowym wierszem w miejscu kursora. Pojedynczy wiersz w karcie zmienia sam tekst przyciskiem {{ui:textBlock.changeText}}.

Krawędzie tekstu też można fazować albo zaokrąglać, prostego i na łuku, zobacz [Łamanie krawędzi i drążenie brył](chapter:edges-and-hollowing). Używaj małych rozmiarów, takich jak od 0,2 do 0,5 mm, bo kreski liter są wąskie.

## Twoje czcionki

Lista {{ui:prop.font}} rysuje każdą czcionkę jej własnymi literami, słowami twojego tekstu, więc widzisz, jak będzie wyglądać, zanim ją wybierzesz. Najedź wskaźnikiem na pozycję albo przejdź do niej strzałkami, a tekst w widoku 3D na ten czas przybierze tę czcionkę; nic się nie zmienia, dopóki jej nie wybierzesz, a zamknięcie listy przywraca poprzednią czcionkę. W oknie opisanym niżej wszystkie czcionki pokazują swoje nazwy własnymi literami. Na liście działają strzałki i [[Enter]], a litera przeskakuje do następnej czcionki, która się od niej zaczyna.

Oprócz ośmiu wbudowanych krojów możesz użyć dowolnej własnej czcionki: pliku czcionki z komputera albo, w Chrome i Edge, czcionki zainstalowanej na komputerze. Wybierz {{ui:font.manage}} na dole listy {{ui:prop.font}}. Otworzy się okno {{ui:font.title}}.

- **{{ui:font.addFile}}** przyjmuje plik TrueType (`.ttf`), OpenType (`.otf`) albo WOFF (`.woff`). Plik możesz też po prostu przeciągnąć do okna.
- **W Windows** zainstalowane czcionki są w folderze Czcionki (`C:\Windows\Fonts`). Okno wyboru plików w przeglądarce go ukrywa. Otwórz go zamiast tego w Eksploratorze i przeciągnij czcionkę do okna {{ui:font.title}}. Czcionki zainstalowane tylko dla Ciebie są w `%LOCALAPPDATA%\Microsoft\Windows\Fonts`, który okno wyboru plików pokazuje. Na Macu czcionki są w `/Library/Fonts` i `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** pokazuje listę czcionek zainstalowanych na komputerze. Za pierwszym razem przeglądarka zapyta, czy layerling może je odczytać. Pole wyszukiwania szybko znajduje czcionkę, a kliknięcie ją bierze.

Jeśli zaznaczony jest tekst, od razu dostaje nową czcionkę. W przeciwnym razie czcionka pojawia się na liście {{ui:prop.font}} w grupie {{ui:font.customGroup}}, a {{ui:font.use}} w oknie nakłada ją na zaznaczone teksty. Własne czcionki działają jak wbudowane: tekst na łuku okręgu, fazki i zaokrąglenia krawędzi oraz eksport STEP działają tak samo. Litery, których czcionce brakuje, są brane z kroju Sans.

### Arabski i hebrajski

Arabski, perski, urdu i hebrajski pisze się od prawej do lewej: pierwsza litera stoi po prawej, a w tekście mieszanym, takim jak „Name عربي”, wstecz biegnie tylko arabskie słowo, cyfry zostają jak zwykle. Litery arabskie łączą się z sąsiednimi tak, jak wymaga tego pismo, a lam-alef staje się ligaturą. Potrzebna jest do tego czcionka, która ma te litery. Wbudowane ich nie mają. Dodaj własną, taką jak Arial, Tahoma albo Segoe UI w Windows, albo darmową, taką jak Noto Naskh Arabic, Noto Sans Arabic albo Amiri. Znaki samogłosek siedzą na literze, do której należą. Tekst na łuku okręgu, kontur, sylwetka, warstwy i plakietki z imieniem działają z nią jak z każdym innym tekstem.

### Co działa w której przeglądarce

| Przeglądarka | Wybór pliku czcionki | Czcionka z komputera |
| --- | --- | --- |
| Chrome i Edge na komputerze, także zainstalowana aplikacja layerling | tak | tak, po pytaniu przeglądarki |
| Firefox | tak | nie |
| Safari na Macu | tak | nie |
| Tablet i telefon | tak, z plików urządzenia | nie |

Strony internetowe nie mogą tak po prostu odczytywać zainstalowanych czcionek. Tylko Chrome i Edge mają na to zgodę, i to tylko na bezpiecznych stronach, przez `https`, jak na layerling.com. Gdy layerling działa przez `http`, na przykład na Twoim własnym serwerze albo jako instalacja Docker w sieci domowej, {{ui:font.fromSystem}} nie ma. Wtedy przeciągnij czcionkę z Eksploratora. W innych przeglądarkach wybierasz plik czcionki z folderu czcionek, z tym samym wynikiem. Jeśli w Chrome albo Edge odmówiłeś na pytanie, zezwól ponownie w ustawieniach witryny, za kłódką na lewo od adresu.

layerling nie odczytuje plików WOFF2 (prawie zawsze jest wersja TTF albo OTF), kolekcji czcionek (`.ttc`, kilka czcionek w jednym pliku) ani kolorowych czcionek emoji. Z bardzo dużych czcionek layerling bierze 8000 znaków, najpierw popularne znaki języka, dla którego czcionka powstała: znaki GB2312 z czcionki dla chińskiego uproszczonego, znaki Big5 z czcionki dla tradycyjnego, kanji z japońskiej. Czcionka dla obu odmian chińskiego kieruje się językiem przeglądarki. Czcionka zmienna jest odczytywana w ustawieniu domyślnym, zwykle w zwykłej grubości.

Niektóre czcionki, przede wszystkim pisane i zmienne, rysują literę z nakładających się kresek. layerling łączy je przy odczycie czcionki w jeden czysty kontur, więc bryła nadaje się do druku. Takie litery składają się wtedy z bardzo krótkich prostych odcinków zamiast krzywych, czego nie widać.

### Gdzie przechowywane są czcionki

Własna czcionka zostaje **w tej przeglądarce na tym komputerze**. Inna przeglądarka ani inny komputer jej nie znają, dopóki nie dodasz jej także tam. Wyczyszczenie danych witryny w przeglądarce usuwa też czcionki. W oknie {{ui:font.title}} kosz usuwa czcionkę z przeglądarki. Twoje projekty nic na tym nie tracą, jak pokazuje następna część.

### Przekazywanie projektów z własną czcionką

Projekt **nie przechowuje pliku czcionki**, tylko kontury liter od A do Z i od a do z, według których mierzy się wielkość i odstępy jego liter, oraz pozostałych znaków, których używają jego teksty, także we wcześniejszych krokach historii. Jeśli tekst brzmi „Cześć 2”, razem z nim wędrują litery łacińskie, ś, ć i 2. Dotyczy to każdego sposobu zapisu projektu: w przeglądarce, na Twoim własnym serwerze, jako plik `.lyl` i w sekcji {{ui:myShapes.title}}.

Zatem:

- **Projekt otwiera się poprawnie wszędzie**, także na komputerze bez tej czcionki. Teksty wyglądają tak samo i da się je przesuwać, obracać, skalować i zaokrąglać.
- **Nowe litery wymagają czcionki.** Jeśli ktoś bez czcionki wpisze literę, której projekt nie przyniósł ze sobą, layerling narysuje ją krojem Sans. Na liście {{ui:prop.font}} czcionka jest wtedy oznaczona jako {{ui:font.fromDesign}}. Dodanie pliku czcionki przywraca wszystkie litery.
- **Eksporty zawierają tylko geometrię.** STL, 3MF, OBJ, STEP i SVG zawierają bryły i kontury, bez czcionki.
- **Starsze wersje layerling** nie znają jeszcze własnych czcionek i rysują takie teksty krojem Multilanguage.

**Licencje:** czcionki są chronione prawem autorskim, a ich licencja mówi, co wolno z nimi robić. Osadzone kontury liter to to, co z czcionki zabierają pliki PDF, a większość licencji na to pozwala. Projekt zawsze zabiera A–Z i a–z, a PDF zwykle tylko użyte litery. Niektóre czcionki komercyjne zabraniają jednak przekazywania nawet pojedynczych liter. Zanim przekażesz albo opublikujesz projekt z własną czcionką, sprawdź licencję czcionki. Darmowe czcionki, takie jak te z Google Fonts (przeważnie na licencji SIL Open Font License), możesz przekazywać bez obaw. Dla wydrukowanej części albo wyeksportowanego STL nie ma to znaczenia: nie zawierają już czcionki, tylko geometrię.

## Wypukły czy grawerowany

- **Wypukły:** postaw tekst na powierzchni i zgrupuj go z bryłą. Wyrośnie z niej jako relief.
- **Grawerowany:** przełącz tekst na {{ui:inspector.hole}}, wsuń go trochę w powierzchnię i zgrupuj z bryłą. Litery zostaną wtedy wygrawerowane.

Aby umieścić napis na bocznej ścianie, najpierw połóż na niej płaszczyznę roboczą, zobacz [Widok i płaszczyzna robocza](chapter:view-and-workplane).

## Szablony: mostki dla środka liter

Po przecięciu płyty litery takie jak O, A i B tracą środek: leży luźno w literze i wypada. {{ui:stencilBridges.title}} utrzymuje go przy płycie małymi mostkami, jak w szablonie.

![Szablon: małe mostki utrzymują środki liter B, O i A.](shot:stencil)

1. Przełącz tekst na {{ui:inspector.hole}}, niech przechodzi przez płytę, i zaznacz oba obiekty, zgrupowane lub nie.
2. Kliknij {{ui:stencilBridges.title}} w grupie {{ui:editor.section.splitShape}} na wstążce, kliknij prawym przyciskiem zaznaczenie albo znajdź to przez [[Ctrl]]+[[K]]. Mostki pojawiają się na pomarańczowo tam, gdzie będą.
3. Ustaw {{ui:stencilBridges.width}} i {{ui:stencilBridges.count}}. {{ui:stencilBridges.height}} zaczyna się od grubości płyty; niższe mostki leżą równo z dołem, pośrodku albo równo z górą płyty, zgodnie z {{ui:stencilBridges.position}}. W szablonie do malowania sprayem mostki u góry zostawiają pod sobą miejsce na farbę.
4. {{ui:stencilBridges.apply}} grupuje mostki z płytą.

Każdy mostek to zwykły prostopadłościan: otwórz grupę, aby jakiś przesunąć, usunąć albo dodać własny. Jeśli później zmienisz tekst, zaznacz grupę i kliknij ponownie {{ui:stencilBridges.title}}; nowe mostki zajmą miejsce starych. Tekst tylko grawerowany, który nie przechodzi na wylot, nie dostaje mostków, bo nic tam nie wypada. Dla lasera lub plotera eksport DXF i SVG dodaje te same mostki, zobacz [Pliki, zapis i udostępnianie](chapter:files-and-saving).

## Kontur, sylwetka i poszerzenie

Tekst nie musi być budowany jako wypełnione litery. {{ui:prop.textFill}} we właściwościach oferuje ten sam wybór co Tinkercad:

- **{{ui:prop.textFill.filled}}:** litery takie, jakie są.
- **{{ui:prop.textFill.outline}}:** linia wzdłuż konturu liter, w połowie wewnątrz, w połowie na zewnątrz.
- **{{ui:prop.textFill.outer}}:** linia wokół liter od zewnątrz.
- **{{ui:prop.textFill.inner}}:** linia po wewnętrznej stronie liter.
- **{{ui:prop.sketchFill.grow}}:** wypełnione litery, pogrubione dookoła o szerokość linii. Stykające się litery zrastają się w jeden kawałek.
- **{{ui:prop.sketchFill.shrink}}:** wypełnione litery, zwężone dookoła o szerokość linii, na przykład jako luz dla wkładki.

Przy każdym wyborze innym niż {{ui:prop.textFill.filled}} tuż pod listą pojawiają się dwa ustawienia: {{ui:prop.sketchLineWidth}} ustawia grubość linii albo to, o ile litery się poszerzą lub zwężą, a {{ui:sketch.strokeJoin}} to, jak obchodzi narożniki ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} albo {{ui:sketch.strokeJoin.miter}}). Pod nimi {{ui:prop.sketchSilhouette}} pomija otwory w literach O, A albo e.

Przy linii zewnętrznej, linii na środku albo {{ui:prop.sketchFill.grow}} prostokąt otaczający tekstu rośnie, a litery zachowują rozmiar. Jeśli {{ui:prop.sketchFill.shrink}} nie zostawi nic z liter, ostrzeżenie pod {{ui:prop.textFill}} o tym informuje; pusty tekst niczego nie wycina i jest pomijany przy eksporcie. {{ui:prop.bevel}} i {{ui:prop.segments}} istnieją tylko dla wypełnionych liter.

## Warstwy i plakietki z imieniem

Plakietka z imieniem do druku wielokolorowego to tekst w warstwach: litery na górze, pod nimi ten sam tekst trochę szerszy w drugim kolorze, a na dole płytka bez otworów w trzecim. layerling robi ją jednym kliknięciem:

- **Nowa plakietka:** wybierz {{ui:shape.nameTag}} w bibliotece kształtów i umieść ją. Ma napis „Imię” białymi literami na czerwonym obrzeżu i ciemnej płytce.
- **Z tekstu:** zaznacz tekst i kliknij {{ui:nameTag.makeLayers}} na górze jego ustawień.

Wszystkie ustawienia plakietki są na karcie {{ui:nameTag.title}}, na górze ustawień:

- **{{ui:prop.text}}** i **{{ui:prop.font}}**, także własne czcionki. Plakietka rośnie razem z napisem.
- **{{ui:nameTag.letterSize}}:** jak wysokie są wielkie litery, w mm. Wszystkie warstwy podążają za tym i zostają wyrównane. Suwak sięga do 60 mm; większe litery, aż do 400 mm, można wpisać ręcznie.
- **{{ui:iconTag.iconWidth}}:** szerokość gotowej plakietki w najszerszym miejscu, bez uszka na kółko, w mm. Litery stają się odpowiednio większe lub mniejsze; dodatkowa szerokość warstwy nie zmienia liter. Tekst wygięty, rozciągnięty i pisany z góry na dół nie ma tego pola. Wiersz niżej na karcie pokazuje {{ui:iconTag.finishedSize}} razem z uszkiem.
- **{{ui:nameTag.logo}}:** logo firmy lub klubu obok liter, na przykład na identyfikator. Kliknij {{ui:nameTag.logoAdd}} i wybierz plik SVG, PNG lub JPG; obraz jest wektoryzowany jak przy tabliczce z ikoną. {{ui:nameTag.logoPlace}} ustawia je {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} lub {{ui:nameTag.logoPlace.top}} liter, a {{ui:nameTag.logoSize}} ustala jego dłuższy bok w mm. Logo drukuje się w jednym kolorze, ma własny wiersz pod literami w {{ui:nameTag.layers}} i taką samą wysokość jak litery; warstwy pod spodem obiegają litery i logo razem, a gotowa szerokość liczy logo. Tylko prosty tekst, nie pionowy ani wygięty.
- **{{ui:prop.textVertical}}:** stawia plakietkę pionowo, z literami jedna pod drugą, razem ze wszystkimi warstwami.
- **{{ui:nameTag.twoLines}}:** dzieli imię przy pierwszej spacji i ustawia słowa jedno pod drugim, każdy wiersz wyśrodkowany. Litery zachowują rozmiar; imię z jednego słowa zostaje w jednym wierszu. Nie dla tekstu pionowego ani zakrzywionego.
- **{{ui:nameTag.plate}}:** zamienia każdą warstwę pod literami w prostokąt wokół całego tekstu i logo zamiast podążać za konturem liter. Dodatkowa szerokość warstwy ustala margines i zaokrągla narożniki. Tylko tekst prosty.
- **{{ui:nameTag.cable}}:** kanał na spodzie, aby tabliczkę można było wcisnąć na kabel (USB, sieciowy) i została na nim jako oznaczenie kabla (Discussion #2887). {{ui:nameTag.cableDiameter}} to średnica kabla zmierzona suwmiarką; dodawany jest luz drukarki. {{ui:nameTag.cableGrip}} mówi, o ile otwór na spodzie jest węższy od kabla: więcej trzyma mocniej, ale trudniej wcisnąć. Kanał biegnie na całej długości pod środkiem liter, z czubkiem 45° u góry, więc tabliczka drukuje się literami do góry bez podpór; dolna warstwa jest tak gruba, jak wymaga kanał, a wiersz pod średnicą podaje grubość i szerokość otworu. Tylko prosty tekst i nie razem z tekstem z tyłu.
- **{{ui:nameTag.layers}}:** jeden wiersz na warstwę, od góry w dół. Każdy wiersz ma kolor (kliknij kolorowy kwadrat), to, o ile warstwa jest szersza od liter, jej wysokość oraz {{ui:nameTag.noHoles}}, co wypełnia otwory w literach takich jak O i A. {{ui:nameTag.corners}} ustawia, jak szersza warstwa obchodzi narożniki liter: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} albo {{ui:nameTag.corner.miter}}. Najwyższy wiersz to same litery. **+** dodaje warstwę na dole, **–** usuwa dolną warstwę. Plakietka ma od dwóch do sześciu warstw. Kolorowy kwadrat otwiera pod swoim wierszem kolory podstawowe; {{ui:inspector.custom}} to tam własny selektor kolorów przeglądarki.
- **{{ui:nameTag.keyring}}:** daje dolnej warstwie prosty występ z zaokrąglonym końcem i otworem na kółko do kluczy. Występ rośnie razem z otworem. Otwór 3 mm, domyślny, daje występ szeroki na 6,5 mm, wystający na 6,75 mm, z brzegiem otworu 2 mm od krawędzi dolnej warstwy. Wybierz {{ui:nameTag.keyringDiameter}} i {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} albo {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} zdejmuje otwór z plakietki i stawia obok niej osobny {{ui:nameTag.keyringTab}} w kolorze i wysokości dolnej warstwy: zwykły kształt, który przesuwasz i obracasz uchwytami tam, gdzie plakietka go potrzebuje. Gdy stoi na miejscu, {{ui:nameTag.keyringTabFix}} w jego właściwościach robi z niego część najbliższej plakietki, dokładnie tam, gdzie jest: otwór przechodzi przez każdą warstwę, do której sięga, uszko dołącza do dolnej warstwy, a oba trzymają się tego miejsca przy literach, gdy zmieniasz napis albo rozmiar. {{ui:nameTag.side.free}} wyodrębnia uszko z powrotem tam, gdzie było, żeby znów je przesunąć. Otwór przechodzi przez każdą warstwę, której dotyka, a występ przesuwa się, gdy zmieniasz napis, wielkość liter albo czcionkę. {{ui:nameTag.keyringAlong}} przesuwa uszko w górę lub w dół wzdłuż jego boku (u góry: w lewo lub w prawo), aż do miejsca, w którym opuściłoby bok; 0 to środek. Przydaje się, gdy środek boku trafia na lukę, na przykład obok litery J: przesuń uszko tam, gdzie litera wystaje. {{ui:nameTag.keyring2}} dodaje drugie uszko z otworem po innej stronie, aby zawiesić tabliczkę za oba końce; zaczyna po przeciwnej stronie i ma własne {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} oraz {{ui:nameTag.keyringAlong}}. Oba uszka mogą też leżeć po tej samej stronie, na przykład u góry: wybierz dla drugiego otworu tę samą {{ui:nameTag.keyringSide}}, a pierwsze uszko przesunie się na początek boku, drugie na jego koniec i tabliczka zawiśnie równo; suwaki {{ui:nameTag.keyringAlong}} zatrzymują się wtedy tam, gdzie uszka by się zetknęły.
- **{{ui:nameTag.letterEdge}}:** zaokrągla albo fazuje górną krawędź liter na najwyższej warstwie, tak jak wykańcza się wydrukowaną plakietkę: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} albo {{ui:nameTag.edge.chamfer}}, z {{ui:nameTag.letterEdgeSize}} (na początek 0,4 mm, najwyżej tyle, ile wysokość warstwy, do 5 mm). Działa dla każdej czcionki, na tekście do 40 znaków. Krawędź jest częścią siatki liter, więc narzędzie krawędzi bierze taki tekst jako siatkę, co przy tak drobnym tekście jest ciężkie. Wybierz krawędź tutaj. W pliku STEP składa się ona z małych płaskich ścian.
- **{{ui:nameTag.flush}}:** zatapia litery i obramowanie w dolnej warstwie, tak że wszystkie kolory kończą się na jednej płaskiej powierzchni; plakietkę drukuj tą stroną do płyty. Dolna warstwa jest nośnikiem: jej wysokość to grubość całej plakietki. {{ui:nameTag.flushDepth}} określa, jak głęboko sięgają warstwy nad nią, wszystkie razem, na początku 0,8 mm, dla większości PLA wystarczy; bardziej półprzezroczysty filament (PETG, niektóre biele) potrzebuje więcej, więc wydrukuj próbkę. Gdy opcja jest włączona, wysokości górnych warstw są wyszarzone.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** przełącznik na górze karty. {{ui:tagBack.back}} dodaje tekst na spodzie, na przykład numer telefonu albo e-mail na wypadek zgubienia kluczy: Enter zaczyna nowy wiersz, wiersze są wyśrodkowane, a wygląd ustalają {{ui:tagBack.size}}, {{ui:tagBack.depth}} i {{ui:tagBack.fill}}. Litery są zagłębione w dolnej warstwie i odbite lustrzanie, aby po obróceniu plakietki na bok czytało się je poprawnie; po wybraniu {{ui:tagBack.back}} plakietka jest pokazana odwrócona na swoim miejscu, a stół i widok zostają bez zmian. Z opcją {{ui:tagBack.fill}} osobna część w tym kolorze wypełnia je na równo; w 3MF to osobna część z własnym kolorem. Pojedynczy wiersz zostaje dokładnie pośrodku; dwa lub więcej wierszy, które się tam nie mieszczą, przesuwa się w górę lub w dół. Jeśli to nie wystarcza, litery maleją, aż do 2,5 mm, a karta podaje wysokość; {{ui:tagBack.size}} jest wtedy wartością największą. Tylko to, co nie mieści się nawet przy 2,5 mm, jest obcinane 1 mm od krawędzi, a karta o tym informuje. W polu {{ui:tagBack.font}} spód może dostać własną czcionkę; przy plakietce z imieniem spód używa czcionki plakietki, dopóki nie wybierzesz innej ({{ui:tagBack.fontSame}} to pierwsza pozycja). Prosta czcionka na spodzie pomaga, gdy czcionka odręczna sprawia, że adres e-mail jest zbyt szeroki. Wygięty tekst nie ma spodu.

![Identyfikator z imieniem w dwóch wierszach na prostokątnej płytce, a obok ustawienia karty Identyfikator.](shot:name-tag-plate)

![Plakietka z imieniem od tyłu: strona Tył na karcie z numerem telefonu i adresem e-mail, tekst jest zagłębiony w spodzie.](shot:name-tag-back)

![Odwrócona plakietka z imieniem: kanał na kabel biegnie przez całą długość spodu; przełącznik Kanał na kabel i średnica kabla są na karcie po prawej.](shot:name-tag-cable)

Każdą zmianę widać od razu. Plakietka jest zestawem: porusza się jako całość, a każda warstwa zostaje osobną bryłą we własnym kolorze, tak jak slicer potrzebuje ich do druku wielokolorowego. Aby zaokrąglić albo ściąć krawędzie jednej warstwy, kliknij {{ui:group.editBundle}} i wybierz warstwę, zobacz [Łamanie krawędzi i drążenie brył](chapter:edges-and-hollowing).

### Wiele plakietek naraz

Wpisz imiona w {{ui:textLayers.names}}, jedno w wierszu, do stu. Przycisk poniżej mówi, ile plakietek zrobi, na przykład „Utwórz plakietki: 12”. Każda plakietka dostaje te same warstwy, wielkość liter i otwór na kółko do kluczy i jest osobnym obiektem. Są układane w rzędach pod pierwszą, co 5 mm. Zwykły tekst też ma listę imion, niżej w swoich ustawieniach.

## Plakietki z ikoną

Plakietka z ikoną to ta sama plakietka, ale z ikoną SVG zamiast liter: serce, chmurka, logo klubu. Ikona na górze, pod nią ten sam kontur trochę szerszy w drugim kolorze, na dole płytka bez otworów.

![Plakietka z ikoną: serce na górze, szersze obramowanie w drugim kolorze i płytka z otworem na kółko do kluczy.](shot:icon-tag)

- **Nowa plakietka z ikoną:** wybierz {{ui:shape.iconTag}} w bibliotece kształtów. Otworzy się małe okno: kliknij {{ui:iconTag.browse}}, wybierz plik SVG, PNG albo JPG, sprawdź obraz, wpisz {{ui:iconTag.width}} plakietki (w najszerszym miejscu, bez uszka) i kliknij {{ui:iconTag.ok}}. Plakietka stanie na środku płyty, w tych samych warstwach co nowa plakietka z imieniem.
- **Z bryły ze szkicu:** zaimportowany SVG albo narysowany szkic ma {{ui:nameTag.makeLayers}} na górze swoich ustawień.

Karta {{ui:iconTag.title}} na górze ustawień zawiera:

- **{{ui:iconTag.replace}}:** kładzie na plakietkę ikonę z innego pliku (SVG, PNG albo JPG). Warstwy i szerokość zostają bez zmian.
- **{{ui:iconTag.iconWidth}}:** szerokość gotowej plakietki w najszerszym miejscu, bez uszka na kółko, w mm. Ikona i warstwy nad dolną dopasowują się i zostają wyrównane; szersza warstwa zmniejsza ikonę, a nie poszerza plakietki.
- **{{ui:nameTag.layers}}:** wiersze jak przy plakietce z imieniem: kolor, o ile szersza, {{ui:nameTag.corners}}, wysokość i {{ui:nameTag.noHoles}}, **+** i **–**, od dwóch do sześciu warstw. Najwyższy wiersz to sama ikona.
- **{{ui:nameTag.flush}}** i **{{ui:nameTag.flushDepth}}:** jak przy zawieszce z imieniem: ikona i obramowanie zatapiają się w dolnej warstwie, a wszystkie kolory kończą się na jednej płaskiej powierzchni.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** jak przy zawieszce z imieniem: tekst na spodzie, na przykład numer telefonu.
- **{{ui:nameTag.keyring}}:** jak przy plakietce z imieniem: otwór na kółko do kluczy przez każdą warstwę, z występem z zaokrąglonym końcem na dolnej warstwie, poza ikoną. {{ui:nameTag.keyringDiameter}} i {{ui:nameTag.keyringSide}} wybierają jego rozmiar i miejsce, a {{ui:nameTag.side.free}} daje osobne uszko, jak przy plakietce z imieniem. Występ jest robiony pod kontur ikony, więc przy bardzo poszarpanej ikonie sprawdź, gdzie styka się z płytką. {{ui:nameTag.keyringAlong}} przesuwa uszko wzdłuż jego boku, tak jak na plakietce z imieniem.
- **{{ui:iconTag.count}}:** ile plakietek chcesz, od 1 do 100. {{ui:iconTag.fill}} wylicza to z płyty drukarki wybranej w ustawieniach, dla małych logo cała płyta. Przycisk poniżej je tworzy, co 5 mm, ułożone na środku płyty. Pierwsza to sama plakietka.

SVG potrzebuje zamkniętych konturów. Rysunek z samych otwartych linii nie może stać się plakietką. Bryła ze szkicu, której wypełnieniem jest linia, zachowuje to: ikoną jest powierzchnia tej linii.

**Obraz (PNG albo JPG)** zostaje obrysowany konturem, a podgląd pokazuje kontur. W {{ui:iconTag.part}} wybierasz, czy ikoną ma być {{ui:iconTag.part.dark}}, czy {{ui:iconTag.part.light}}. Na początku jest to część, która nie jest tłem. Przy przezroczystym tle jest trzecia możliwość, {{ui:iconTag.part.whole}}: wszystko, co nie jest przezroczyste, bez względu na kolor, jako jeden pełny kształt bez linii w środku. Jeśli obraz nie ma przezroczystości, ta możliwość jest wyszarzona. Przezroczyste piksele nigdy nie należą do ikony. SVG, który zawiera tylko jeden obraz, tak jak Inkscape zapisuje zaimportowaną bitmapę, jest obrysowywany tak samo. Kontur podąża za pikselami, więc mały obraz daje poszarpaną krawędź. Najlepiej działają obrazy od kilkuset pikseli w górę. {{ui:iconTag.replace}} otwiera to samo okno z obrazem, więc tam też wybierasz część; narysowany SVG trafia na plakietkę od razu.

## Kody QR

Kod QR zamienia tekst lub adres strony we wzór, który odczytuje aparat telefonu: link do twojego sklepu na tabliczce, nazwa Wi-Fi na podkładce, numer telefonu na breloku.

Wybierz {{ui:shape.qrCode}} w bibliotece kształtów. Otworzy się okno; kursor stoi już w polu tekstowym:

- **{{ui:qrCode.text}}:** co mówi kod. Enter tworzy kod, Shift+Enter zaczyna nowy wiersz. Pod polem widać, ile miejsca jest zajęte; polskie litery i inne znaki specjalne zajmują dwa bajty. Gdy tekst jest za długi, pole o tym powie.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q lub H. Wyższy poziom da się odczytać, nawet gdy część kodu jest brudna lub porysowana (L około 7 %, M 15 %, Q 25 %, H 30 %), ale dla tego samego tekstu potrzebuje więcej modułów, więc każdy moduł jest mniejszy. Na początku wybrane jest M.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} buduje sam kod, wysoki na 4 mm. {{ui:qrCode.style.raised}} stawia go na wysokość 1 mm na białej płytce grubości 3 mm, jako pakiet dwóch kolorów, żeby druk wielokolorowy wydrukował kod ciemno, a płytkę jasno. {{ui:qrCode.style.engraved}} wycina kod na 1 mm w płytce.
- **{{ui:qrCode.sizeBy}}:** wpisz {{ui:qrCode.sizeBy.width}} całego kodu (na początku 40 mm) albo rozmiar jednego modułu; druga liczba jest podana poniżej. Moduły mniejsze niż 0,8 mm dostają ostrzeżenie. To reguła orientacyjna dla dyszy 0,4 mm, nie gwarancja: znaczenie mają drukarka, materiał, kolory i telefon.
- **{{ui:qrCode.quietZone}}:** skanery potrzebują wokół kodu pustego marginesu o szerokości czterech modułów. Na płytce margines jest częścią płytki; wyłącz go tylko wtedy, gdy płytka leży na większej jasnej powierzchni. Sam kod nie ma własnego marginesu: zostaw wokół niego wolne miejsce.
- **Wysokości:** wysokość kodu, na płytce wysokość kodu lub głębokość grawerunku, oraz grubość płytki.

![Okno Kod QR: wpisany adres, pod nim gotowy kod i poziom korekcji błędów.](shot:qr-code)

Aby zrobić kod Wi-Fi, po zeskanowaniu którego goście łączą się z siecią, wpisz sieć w {{ui:qrCode.text}} tak: `WIFI:T:WPA;S:name;P:password;;`, z nazwą sieci po S: i hasłem po P:. WPA oznacza też WPA2 i WPA3; dla sieci otwartej wpisz `T:nopass` i pomiń część P:. Jeśli nazwa lub hasło zawiera `\`, `;`, `,`, `:` lub `"`, postaw przed tym znakiem ukośnik wsteczny.

Podgląd pokazuje kod tak, jak zostanie zbudowany. {{ui:qrCode.ok}} stawia go na środku stołu.

Kod jest bryłą jak każda inna: przesuwaj go, obracaj, skaluj (szerokość i głębokość zostaw równe, inaczej kod się zniekształci), grupuj, albo zamień go w otwór i zgrupuj z własną częścią, żeby go w niej wygrawerować. Skalowanie skaluje cały kod; każdy moduł pozostaje kwadratowy.

Karta {{ui:qrCode.title}} na górze jego ustawień zawiera tekst. Zmień go i kliknij {{ui:qrCode.regenerate}}: kod zostanie zbudowany od nowa tam, gdzie stoi, i tak szeroki, jak jest teraz. Korekcja błędów, strefa ciszy i wykonanie zostają takie, jak je wybrano; dla innych ustawień utwórz nowy kod z biblioteki.

Zeskanuj kod telefonem przed drukiem i jeszcze raz po nim. Najlepiej czyta się ciemne na jasnym; jasnego kodu na ciemnej płytce nie odczyta każdy telefon.

## Litery świetlne

{{ui:shape.lightLetters}} to gotowe do druku części świecącego napisu, na przykład nazwy sklepu, słowa OPEN do kawiarni albo imienia dziecka nad łóżko. Z każdej litery powstaje obudowa, pusta w środku, z miejscem na taśmę LED, i jasna osłona, która zamyka ją od przodu.

Wybierz {{ui:shape.lightLetters}} w bibliotece kształtów, wpisz słowa w polu {{ui:lightLetters.text}} i dobierz czcionkę. Możesz użyć też własnych czcionek, a Enter zaczyna nowy wiersz. Obrazek pokazuje zapalony napis: kropki to diody LED, przez przejścia między literami idzie kabel, a kreski za wąskie na twoją taśmę robią się czerwone. Informacja pod obrazkiem wymienia te litery i mówi, od jakiej wysokości liter taśma mieści się wszędzie.

![Okno liter świetlnych: wpisane słowo, a na obrazku świecący napis z przebiegiem taśmy LED.](shot:light-letters)

Zamiast tekstu możesz wziąć {{ui:lightLetters.source.outline}}: najpierw zaznacz płaską bryłę, na przykład serce, szkic albo zaimportowane logo, i kliknij {{ui:lightLetters.useSelection}}, albo wybierz plik SVG.

- **{{ui:lightLetters.depth}}:** gdy diody są za blisko osłony, widać je jako pojedyncze punkty. Orientacyjnie osłona powinna być od diod co najmniej tak daleko, jak daleko są one od siebie: około 17 mm przy 60 diodach na metr, 8 mm przy 120. Taśmy COB nie mają widocznych punktów i mogą być bliżej. Informacja pod obrazkiem podaje, ile to jest dla twojego napisu.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, wtedy świeci też jej krawędź, albo {{ui:lightLetters.cover.in}}, równo ze ścianką i z ciemną obwódką. Wydrukuj ją z białego lub półprzezroczystego filamentu, grubą na 1 do 2 mm. {{ui:lightLetters.cover.fused}} jest dla drukarek wielokolorowych: osłona i ścianka wychodzą jako jedna część, a tylną ściankę z taśmą wciska się od tyłu.
- **{{ui:lightLetters.clearance}}** i **{{ui:lightLetters.grip}}:** wartością początkową jest luz twojej drukarki, gdy tylko zmierzysz go [testem pasowania](chapter:printing). Małe żeberka na osłonie trzymają ją bez kleju. Najpierw wydrukuj jedną literę: jeśli osłona wchodzi za ciasno, daj jej więcej luzu, a jeśli jest za luźna, zwiększ docisk.
- **{{ui:lightLetters.section.strip}}:** wybierz jej szerokość; większość ma 8 lub 10 mm. Ułożona płasko świeci prosto na osłonę, ale zwykła taśma nie zgina się na boki, więc na łukach potnij ją w oznaczonych miejscach. {{ui:lightLetters.stripPlace.wall}} podąża za każdym łukiem i mieści się w cieńszych literach. Rowek albo niskie prowadnice mogą pokazać, gdzie ma leżeć. W szerokim kształcie, takim jak serce, biegnie w kilku rzędach.
- **{{ui:lightLetters.section.mounting}}:** otwór na kabel w pierwszej literze albo w każdej, przejścia od litery do litery oraz otwory na wkręty lub dziurki od klucza w tylnej ściance. {{ui:lightLetters.base}} spina je listwą z tyłu, płytką powtarzającą ich kontur albo prostokątem; bez niego każda litera jest osobną bryłą, co pasuje do napisów większych niż stół drukarki.
- **Własne miejsca:** niebieskie punkty na obrazku to otwór na kabel i otwory mocujące. Przeciągnij punkt tam, gdzie chcesz, albo zaznacz go i użyj klawiszy strzałek. Otwór na kabel przeciągnięty na ściankę przechodzi przez tę ściankę, więc kabel może wyjść także z boku lub od dołu. {{ui:lightLetters.addCable}} i {{ui:lightLetters.addMount}} dodają po jednym, dwukrotne kliknięcie usuwa otwór, a {{ui:lightLetters.placesReset}} znów zostawia wybór miejsc programowi.
- **{{ui:lightLetters.section.stand}}:** do napisu, który stoi na półce lub ladzie. {{ui:lightLetters.stand.each}} pozwala dowolnie ustawiać litery, {{ui:lightLetters.stand.linked}} zaczepiają się o siebie bokami na jaskółcze ogony, a {{ui:lightLetters.stand.whole}} niesie całe słowo. Litery wsuwa się od tyłu na jaskółczy ogon z takim samym luzem jak przy osłonach. Podstawa jest pusta w środku: kabel biegnie w dół przez dolną część litery i wychodzi przez wycięcie w dolnej krawędzi. Z opcją {{ui:lightLetters.standScrews}} dostaje otwory do przymocowania jej do deski. Mały obrazek pokazuje ją z góry i tam też przeciąga się punkty.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} kładzie każdą część płasko, gotową do slicera. {{ui:lightLetters.layout.assembled}} pokazuje skończony napis.

{{ui:lightLetters.ok}} buduje części jako dokładne bryły CAD w jednym zestawie. W pliku 3MF lub STEP są to osobne bryły, obudowy ciemne, a osłony jasne. Napis zachowuje swoje ustawienia: {{ui:lightLetters.edit}} w jego właściwościach ponownie otwiera okno, a napis powstaje od nowa tam, gdzie stoi.

Kilka wskazówek do składania: ciemna lub czarna obudowa zatrzymuje światło w środku, a najjaśniej świeci biała taśma pod białą osłoną. Włóż taśmę, zanim wciśniesz osłony, i najpierw ją wypróbuj. Używaj tylko taśm na niskie napięcie (5, 12 lub 24 V) z pasującym zasilaczem i nigdy nie doprowadzaj napięcia sieciowego do drukowanej obudowy. PLA mięknie przy około 55 °C; przy mocnych taśmach, w nagrzanej witrynie i na zewnątrz lepiej sprawdzi się PETG albo ASA.

## Uchwyt na wąż LED

{{ui:shape.tubeHolder}} otwiera to samo okno dla napisu bez osłon: otwarta rynienka, w którą wciska się wąż LED, giętki, silikonowy, sprzedawany jako neon flex. W {{ui:lightLetters.form}} przełączasz między nimi, więc każde słowo można zrobić na oba sposoby.

Weź płaską bryłę, plik SVG albo tekst. Linia, która nie jest zamknięta, też działa: plik SVG bez wypełnienia albo szkic z włączoną opcją {{ui:sketch.strokeOn}}. {{ui:lightLetters.way}} decyduje, czy rynienka idzie brzegiem kształtu, czy środkiem jego kresek.

- **{{ui:lightLetters.tubeSize}}** i **{{ui:lightLetters.proud}}:** wąż o wysokości 12 mm, który wystaje 4 mm, siedzi w rynience na 8 mm.
- **{{ui:lightLetters.bend}}** i **{{ui:lightLetters.corners}}:** wąż zgięty zbyt ciasno załamuje się i w tym miejscu nie świeci. Rynienka zaokrągla się dla niego albo wąż przecina się w rogu. Gdzie to nie pomaga, obrazek jest czerwony, a uwaga pod nim podaje rozmiar, od którego wąż się mieści.
- **{{ui:lightLetters.endRoom}}** i **{{ui:lightLetters.cutStep}}:** okno wylicza kawałki do przycięcia, litera po literze. Wąż nie ma odgałęzień: gdzie kreski się spotykają, jeden kawałek biegnie dalej, a drugi kończy się obok.
- **{{ui:lightLetters.tubeClearance}}** i **{{ui:lightLetters.grip}}:** najpierw wydrukuj krótki kawałek i wypróbuj go ze swoim wężem; różnią się o kilka dziesiątych milimetra.

Każdy kawałek potrzebuje własnych przewodów. Wychodzą przez otwory na końcach i łączy się je za napisem. Najpierw kup wąż: w opisie jest jego rozmiar, promień gięcia i to, gdzie można go ciąć.

## Tekst na łuku okręgu

Napis ma biec nie prosto, tylko wzdłuż krawędzi monety, pokrywki albo pierścienia? Do tego służy ustawienie {{ui:prop.textCurved}}.

![Tekst podąża za okręgiem. Wszystkie litery stoją na jednej wspólnej linii.](shot:curved-text)

Gdy je włączysz, tekst biegnie wzdłuż okręgu. Wszystkie litery stoją na tej samej linii bazowej, tak równo jak w zwykłym tekście. Jest pięć ustawień:

- **{{ui:prop.textRadius}}** (od 5 do 5000 mm): promień okręgu, po którym biegnie linia bazowa liter. Litery zostają na swoim miejscu, zmienia się tylko ich wygięcie. Suwak sięga do 500 mm; większe wartości wpisuje się w pole.
- **{{ui:prop.textLetterWidth}}** (od 25 do 400 %): jak szeroko rysowana jest każda litera, w procentach jej własnej szerokości. Poniżej 100 litery są węższe, powyżej szersze; ich wysokość zostaje, a łuk, który zajmują, wydłuża się lub skraca razem z nimi. Na przykład dla wysokiego, wąskiego napisu na monecie. W prostym tekście robi to {{ui:prop.textStretch}} z ramką.
- **{{ui:prop.textFullCircle}}:** Zamyka okrąg: litery są rozłożone równomiernie dookoła, więc odstęp między ostatnią a pierwszą literą jest taki sam jak między pozostałymi. Na przykład do pierścienia z datami („1 2 3 … 31”), tarczy lub podziałki. Jeśli tekst zawiera spacje, spacja znajduje się także w miejscu łączenia. Łączenie leży naprzeciw środka tekstu; obróć tekst, aby je przesunąć. Litery zachowują rozmiar, zmniejsza się tylko tekst zbyt długi dla okręgu. Bez tej opcji tekst zajmuje najwyżej 84 % okręgu. Niedostępne z opcją {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** przenosi tekst z góry okręgu na jego dół. Litery są wtedy zwrócone głowami do środka.
- **{{ui:prop.textFlipped}}:** odwraca tylko litery, żeby dało się je czytać z drugiej strony. Tekst zostaje na swoim miejscu na okręgu.

Dopóki tekst jest zaznaczony, cienkie niebieskie koło pokazuje okrąg, po którym biegnie linia bazowa, z małym krzyżykiem pośrodku. Pomaga wyśrodkować tekst na okrągłym przedmiocie i znaleźć pasujący promień. Podąża za promieniem i jest tylko pomocą dla oka, nigdy częścią modelu.

**Ramka obejmuje litery.** Jej rozmiar i środek to rozmiar i środek napisu, więc wymiary, uchwyty, wyrównywanie i sprawdzanie przestrzeni roboczej drukarki dotyczą tego, co zostanie wydrukowane. Tekst zamykający swój okrąg ({{ui:prop.textFullCircle}}) zachowuje środek okręgu jako swój środek: wyrównany do środka z walcem lub pierścieniem siedzi na nim współśrodkowo. Gdy ciągniesz za uchwyt, promień i rozmiar liter rosną razem, więc napis się nie zniekształca. Zakrzywiony tekst z wcześniej zapisanych projektów otwiera się z tą ramką; jego litery zostają tam, gdzie były. Każdy inny zakrzywiony tekst obiegnie tarczę lub pierścień przyciskiem {{ui:inspector.textCentreOnCircle}} w jego ustawieniach: połóż tekst na bryle, kliknij, a tekst przesunie się tak, by jego okrąg był wyśrodkowany na tej bryle.

> **Wskazówka:** na górze okręgu litery stoją na zewnątrz linii bazowej, a z {{ui:prop.textInward}} stoją wewnątrz, głowami do środka. Aby napis zmieścił się na krążku, promień plus wielkość liter powinny być mniejsze niż promień krążka.

## Tekst na własnej krzywej

Napis ma biec po fali albo po obrysie części zamiast po okręgu? Włącz {{ui:prop.textPath}} w ustawieniach tekstu. Najpierw tekst biegnie po łagodnej fali. Kliknij {{ui:inspector.editTextPath}} albo kliknij dwukrotnie tekst, a linia otworzy się w widoku szkicu, z pozostałymi bryłami dookoła. Narysuj ją, jak chcesz, z odcinków, łuków lub krzywych, i zakończ szkic.

![Tekst biegnący wzdłuż własnej falistej linii, widok z góry, z włączonym w ustawieniach przełącznikiem Na własnej krzywej.](shot:text-path)

- Musi to być jedna linia, otwarta lub zamknięta.
- Tekst stoi na środku linii i czyta się go od lewej do prawej. Na zamkniętej linii biegnie na zewnątrz zgodnie z ruchem wskazówek zegara, ze środkiem u góry.
- **{{ui:prop.textPathUpright}}:** Litery stoją pionowo, zamiast pochylać się wraz z linią.
- **{{ui:prop.textPathOtherSide}}:** Umieszcza tekst po drugiej stronie linii; biegnie on wtedy w przeciwnym kierunku.
- Tekst za długi dla linii dostaje mniejsze litery. Na ciasnych zakrętach litery mogą się stykać lub nachodzić na siebie; pomaga łagodniejszy zakręt albo większy {{ui:prop.textSpacing}}.

Linia zostaje na miejscu, gdy zmieniasz słowa lub wielkość liter. Widać ją tylko, gdy tekst jest zaznaczony, i nigdy nie jest częścią modelu.

## Pismo Braille’a

{{ui:shape.braille}} zamienia tekst w wypukłe punkty angielskiego alfabetu Braille'a zgodne z normą ISO 17049. W polu {{ui:braille.grade}} wybierz {{ui:braille.grade1}} (domyślnie, litera po literze) lub {{ui:braille.grade2}} (angielskie skróty UEB, ładowane w razie potrzeby). Wpisz jedną lub więcej linii w {{ui:braille.text}}: znaki wielkich liter, liczb, liter po cyfrach oraz interpunkcja dodawane są automatycznie. Przy każdym wyborze możesz też bezpośrednio wklejać 6-punktowe znaki Unicode Braille (`U+2800`–`U+283F`, gdzie `U+2800` to pusta komórka), samodzielnie lub razem ze zwykłym tekstem. Wzory 8-punktowe (`U+2840`–`U+28FF`) oraz inne nieobsługiwane znaki są pomijane i wymieniane pod polem. Tekst, który jest już brajlem w postaci ASCII (BRF), tak jak zapisuje go program do transkrypcji lub czcionka brajlowska, wpisujesz z opcją {{ui:braille.gradeAscii}}: każdy znak staje się jednym sześciopunktem i nic nie jest tłumaczone.

![Płytka z pismem Braille'a: tekst jako punkty na płytce bazowej, w ustawieniach tekst, stopień i płytka bazowa.](shot:braille)

Domyślne wymiary odpowiadają normie ISO 17049: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} oraz 10,0 mm {{ui:braille.lineSpacing}}. Wartość spoza zakresu ISO 17049 wyświetla delikatną wskazówkę bez blokowania, a przycisk {{ui:braille.resetIso}} przywraca wszystkie pięć wartości.

Z włączoną opcją {{ui:braille.plate}} (domyślnie) punkty spoczywają na płaskiej płytce (grubość 2 mm, margines 3 mm), którą można położyć na modelu jako ostatni krok. Wyłącz {{ui:braille.plate}}, aby uzyskać same punkty na płaszczyźnie roboczej i zgrupować je bezpośrednio z powierzchnią.

Aby chronić normę pisma Braille'a, uchwyty rozmiaru nigdy nie rozciągają punktów: przy włączonej opcji {{ui:braille.plate}} przeciąganie lub wpisywanie szerokości albo głębokości zmienia tylko płytkę wzdłuż danej osi (nigdy poniżej siatki punktów, a punkty pozostają wyśrodkowane), a uchwyt wysokości zmienia tylko {{ui:braille.plateThickness}}. Edycja {{ui:braille.text}} zachowuje własny rozmiar płytki, dopóki punkty się mieszczą, i w razie potrzeby go powiększa; zmiana {{ui:braille.margin}} przywraca równą ramkę ze wszystkich czterech stron. Bez płytki uchwyty rozmiaru nie są wyświetlane. Do 1200 punktów bryła jest dokładnym obiektem CAD z kulistymi kopułkami, więc eksport STEP i narzędzia krawędzi działają na niej bezpośrednio.

> **Wskazówka:** Drukuj dyszą 0,4 mm z płytką ułożoną płasko, punktami do góry — zapewnia to najgładsze i najbardziej czytelne kopułki.
