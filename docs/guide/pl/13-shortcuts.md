---
title: Skróty klawiszowe
summary: Wszystkie klawisze w jednym miejscu, pobrane prosto z programu, więc lista zawsze się zgadza.
---

Skróty działają, dopóki płaszczyzna robocza jest aktywna. Gdy piszesz w polu, nie przeszkadzają. Na Macu [[Cmd]] działa wszędzie tam, gdzie wymieniony jest [[Ctrl]]. Klawisze noszą nazwy z klawiatury twojego języka. Litera to litera na twojej klawiaturze; na klawiaturze z innym pismem (cyrylica, greckie, arabskie, hebrajskie) liczy się klawisz w miejscu litery łacińskiej.

W edytorze {{ui:editor.keyboardShortcuts}} w sekcji {{ui:editor.group.help}} otwiera tę samą listę jako okno. Przycisk drukarki w oknie ({{ui:shortcuts.print}}) drukuje samą listę, czarno na białym, całą na jednej stronie arkusza A4 albo Letter w trzech kolumnach, żeby mieć ją pod ręką jako ściągę. Okno drukowania przeglądarki pozwala też zapisać ją jako PDF.

Pole u góry okna przeszukuje listę: zostawia tylko skróty, których zdanie, grupa lub klawisze zawierają każde wpisane słowo, więc "ctrl+z" zostawia tylko te wiersze. Wielkość liter i znaki diakrytyczne nie mają znaczenia, a pojedyncza litera lub cyfra znajduje ten klawisz i słowa, które się od niej zaczynają. X na końcu pola je czyści; przy pustym polu wraca cała lista. Przycisk drukarki drukuje to, co pokazuje okno, więc po wyszukiwaniu drukuje tylko znalezione skróty.

![Okno skrótów klawiszowych w edytorze.](shot:shortcuts)

## Wyszukiwanie poleceń

Nie możesz znaleźć narzędzia? Naciśnij [[Ctrl]]+[[K]] albo kliknij lupę w sekcji {{ui:editor.group.help}}, a potem wpisz, czego szukasz: narzędzie („zaokrąglenie”, „odbicie”), kształt („walec”) albo polecenie („eksport”, „cofnij”). Poruszaj się strzałkami i naciśnij [[Enter]] albo kliknij wpis.

![Wyszukiwanie poleceń, otwarte nad edytorem.](shot:command-search)

- Wyszukiwanie rozumie nazwy w języku interfejsu oraz słowa angielskie i niemieckie, a wielkość liter i znaki diakrytyczne pomija: „wydraz” znajdzie {{ui:editor.tool.hollow}}. Wyszukiwanie działa w każdym piśmie: nazwa jest znajdowana tak, jak stoi w języku interfejsu („円柱” po japońsku). Znaki pełnej i połowicznej szerokości, katakana i hiragana oraz akcenty są traktowane jak takie same.
- Każdy wpis pokazuje klawisze, które robią to samo, i sekcję paska narzędzi, w której się znajduje, więc uczysz się, gdzie to jest.
- Wpisy wyszarzone nie mogą się teraz wykonać, najczęściej dlatego, że nic nie jest zaznaczone. Zostają na liście, żeby wyszukiwanie i tak mówiło, gdzie jest narzędzie.
- Nazwa kształtu dodaje ten kształt na płaszczyznę roboczą, tak jak kliknięcie go w menu kształtów.
- Przy pustym polu wyszukiwanie pokazuje na górze ostatnio używane polecenia.
- Nazwa bryły w Twoim projekcie znajduje tę bryłę i ją zaznacza, co pomaga w projekcie z wieloma częściami. Bryły pojawiają się dopiero, gdy zaczniesz pisać.
- Zapisany własny kształt też można znaleźć po nazwie, gdy tylko zaczniesz pisać, a kliknięcie wstawia go do projektu jak w panelu kształtów.
- Działa też w trybie szkicu, z narzędziami szkicu.

Instrukcja, którą czytasz, też ma pole wyszukiwania, na górze każdej strony: wpisz słowo albo dwa, a pokaże części, które zawierają je wszystkie, z zaznaczonymi pasującymi słowami. Kliknij jedną albo naciśnij [[Enter]] dla pierwszej, aby od razu tam przejść. Otwarta strona zaznacza każde miejsce, w którym występują twoje słowa, i przewija do pierwszego w wybranej części; [[Esc]] albo kliknięcie zaznaczenia je usuwa. Słowa w cudzysłowie są wyszukiwane jako dokładna fraza: pokazują się tylko części, w których stoją obok siebie w tej kolejności, a pojedyncze słowo w cudzysłowie jest znajdowane tylko jako całe słowo, nie jako część dłuższego.

## Własne klawisze

Każde polecenie z wyszukiwania poleceń możesz przypisać do własnego klawisza: narzędzie, którego używasz bez przerwy, kształt, {{ui:editor.tool.centerOnWorkplane}} albo {{ui:palette.openShapes}}.

1. Otwórz {{ui:editor.keyboardShortcuts}} i kliknij {{ui:customKeys.add}} pod {{ui:customKeys.title}} u góry okna.
2. Wpisz kilka liter polecenia i kliknij je albo naciśnij [[Enter]], aby wybrać pierwsze.
3. Naciśnij wybrany klawisz, sam albo z [[Ctrl]], [[Alt]] lub [[Shift]]. Polecenie mogą mieć litery, cyfry oraz F1–F12.

Klawisz, którego edytor już używa, klawisz zarezerwowany przez przeglądarkę (np. [[Ctrl]]+[[W]]) albo jeden z twoich własnych klawiszy zostaje odrzucony, a okno mówi, do czego służy. Kliknij klawisz na liście, aby go zmienić, X obok, aby go usunąć, albo {{ui:customKeys.removeAll}}, aby zacząć od nowa.

- Klawisz uruchamia polecenie dokładnie tak jak wyszukiwanie poleceń. Jeśli teraz nie da się go uruchomić, najczęściej dlatego, że nic nie jest zaznaczone, mówi o tym pasek stanu.
- Dla pulpitu z pokrętłami lub klawiszy makr są małe kroki jako polecenia: wpisz „obróć”, „przesuń” lub „widok”. Obracają zaznaczenie wokół X, Y lub Z o 1° albo 45° od jego obecnego położenia, przesuwają je o jeden krok siatki wzdłuż osi albo obracają i przesuwają widok, a zaznaczenie zostaje. Jedno naciśnięcie to jeden krok.
- Twoje klawisze widać obok poleceń w wyszukiwaniu poleceń i na wydrukowanej liście.
- Zostają w tej przeglądarce, tak jak motyw. Klawisz dla narzędzia szkicu działa w trybie szkicu, klawisz dla edytora 3D poza nim.
- Gdy piszesz w polu, twoje klawisze nie przeszkadzają, tak jak wszystkie inne.

## Pomoc interaktywna

= Kliknij dowolny przycisk, pole lub uchwyt, aby zobaczyć krótkie wyjaśnienie i otworzyć odpowiedni rozdział poradnika ([[Shift]]+[[F1]]).

Nie wiesz, gdzie przeczytać o przycisku albo polu? Niech program sam Cię tam zaprowadzi. Kliknij znak zapytania w sekcji {{ui:editor.group.help}} albo naciśnij [[Shift]]+[[F1]]. Wskaźnik zmienia się w znak zapytania, a to, co leży pod nim, dostaje obramowanie.

- Kliknij przycisk, pole, przełącznik, uchwyt, grupę wstążki albo pasek tytułu okna. **Nie** robi on wtedy tego, co zwykle. Zamiast tego otwiera się małe okno z nazwą elementu, krótkim streszczeniem części tej instrukcji, która go dotyczy, maksymalnie dwoma kolejnymi miejscami, które o nim wspominają, oraz przyciskiem {{ui:interactiveHelp.open}}.
- Pomoc dotyczy elementu, który wskazałeś, a nie całego okna wokół niego. Element bez własnej nazwy korzysta z najbliższej nazwy wokół niego, a wewnątrz okna z jego znaku zapytania.
- {{ui:interactiveHelp.open}} otwiera instrukcję w tej części w nowej karcie. Ta część jest tam obramowana kolorem, od nagłówka do końca, więc widzisz, gdzie się zaczyna i kończy.
- Jeśli instrukcja nic nie mówi o elemencie, okno o tym informuje i oferuje {{ui:interactiveHelp.search}}.
- [[Esc]] albo ponowne kliknięcie znaku zapytania wychodzi z trybu. Na ekranie dotykowym nie ma najeżdżania: stuknięcie elementu od razu otwiera okno.
- Okno {{ui:whatsNew.footerLink}} działa w tym trybie jak zwykle: możesz je przewijać, otwierać odnośniki i je zamknąć. [[Esc]] najpierw zamyka to okno, a dopiero potem wychodzi z trybu.

Okno przesuwa się za pasek tytułu jak inne okna. Program znajduje część instrukcji po nazwie elementu, czyli napisie na przycisku albo nazwie pola, bo ta instrukcja zapisuje każdy przycisk tak, jak nazywa się w programie. Szuka w tym samym wyszukiwaniu co pole na górze każdej strony instrukcji, w języku, którego używasz, i działa w całości w Twojej przeglądarce.

{{shortcuts}}
