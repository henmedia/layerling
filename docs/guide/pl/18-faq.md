---
title: Częste pytania
summary: Krótkie odpowiedzi na najczęstsze pytania o zapisywanie, duże modele, zaokrąglenia, AI i druk, każda z drogą do pełnego wyjaśnienia.
contents: questions
---

Każda odpowiedź jest krótka i kończy się wskazaniem miejsca w tym przewodniku, które wyjaśnia wszystko w całości. Pole wyszukiwania na górze znajdzie pytanie po dowolnym słowie, które w nim jest.

## Zapisywanie i kopie zapasowe

### Gdzie są zapisane moje projekty i czy jest chmura?

W przeglądarce na Twoim własnym komputerze. Nie ma konta ani chmury, nic nie jest wysyłane, a każda zmiana zapisuje się sama. Kto uruchamia layerling na własnym serwerze, może też trzymać tam projekty we wspólnym folderze.

Więcej: [Gdzie mieszkają Twoje projekty](chapter:files-and-saving#gdzie-mieszkaja-twoje-projekty)

### Moje projekty zniknęły. Co się stało?

Projekty są w jednej przeglądarce na jednym komputerze. Znikają, gdy wyczyszczono dane przeglądarki dla tej strony, i nie pojawiają się w innej przeglądarce ani na innym komputerze. Chrome robi to przy każdym zamknięciu wszystkich okien, także w zainstalowanej aplikacji, jeśli ma ustawione usuwanie danych witryn przy zamykaniu; wyłączysz to w `chrome://settings/content/siteData`. Wtedy motyw i pozostałe ustawienia również wracają do domyślnych. Safari na Macu, iPhonie i iPadzie usuwa dane strony po siedmiu dniach bez odwiedzin, chyba że layerling jest zainstalowany jako aplikacja. Jeśli masz kopię zapasową, {{ui:dashboard.restoreBackup}} na stronie startowej przywraca projekty razem z folderami i obrazami. Jeśli karta projektu nadal jest, ale jego zawartość zniknęła, layerling nie otwiera go pustego, żeby nic go nie nadpisało; przywróć go przez {{ui:dashboard.restoreBackup}} lub {{ui:backups.title}}. Jeśli projekty straciły zawartość, {{ui:dashboard.backupAll}} wymienia je przed utworzeniem kopii, a folder kopii zapasowych zostaje bez zmian, aby starsza kopia, która je jeszcze zawiera, nie została nadpisana.

Więcej: [Twoje projekty, twoja kopia](chapter:files-and-saving#twoje-projekty-twoja-kopia)

### Jak zrobić kopię wszystkiego, także automatycznie do folderu?

{{ui:dashboard.backupAll}} na stronie startowej pakuje wszystkie projekty do jednego pliku ZIP. Poza tym layerling sam przechowuje wcześniejsze wersje każdego projektu, a w Chrome i Edge może zapisywać każdą z nich jako plik .lyl w wybranym przez Ciebie folderze. Wersje przechowywane w przeglądarce znikają razem z danymi przeglądarki, więc nie zastępują pliku ZIP ani folderu.

Więcej: [Wcześniejsze wersje](chapter:files-and-saving#wczesniejsze-wersje)

### Dlaczego przeglądarka informuje, że mój folder kopii zawiera pliki systemowe?

Komunikat pochodzi z przeglądarki, nie z layerlinga, i nie oznacza, że z plikami jest coś nie tak. Chrome i Edge nie udostępniają żadnej stronie internetowej samych folderów Pobrane, Dokumenty ani Pulpit, niezależnie od ich zawartości. Utwórz w środku podfolder, na przykład „layerling backups” w folderze Pobrane, i wybierz go w {{ui:backups.folder}}. Folder na innym dysku lub synchronizowany z chmurą jest jeszcze bezpieczniejszy, bo przetrwa awarię dysku.

Więcej: [Wcześniejsze wersje](chapter:files-and-saving#wczesniejsze-wersje)

### Jak zrobić kopię zapasową do folderu na iPhonie lub iPadzie?

Na iPhonie i iPadzie {{ui:dashboard.backupAll}} przekazuje plik ZIP do menu udostępniania. Wybierz tam „Zachowaj w Plikach” i folder, na przykład na iPadzie lub w iCloud Drive. Jeśli pakowanie trwa dłużej, menu otwiera dopiero stuknięcie {{ui:status.backupShareNow}} w komunikacie, bo Safari wymaga do tego świeżego stuknięcia. Jeśli zamkniesz menu bez zapisania, komunikat zaproponuje {{ui:status.saveAsDownload}}. Przy pobieraniu Safari pyta, czy pobrać plik „na layerling.com”; chodzi o pobranie z layerling.com.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#backing-up-and-passing-on)

### Plików z Dropboksa brakuje w layerling na iPadzie. Co zrobić?

layerling widzi tylko to, co pokazuje aplikacja Pliki, bo okno plików na iPadzie jest oknem systemu. Jeśli brakuje tam folderów lub plików, choć aplikacja Dropbox je pokazuje, otwórz Dropbox na iPadzie, wejdź w Account → Settings → Files i wybierz „Convert all to classic integration”. Potem otwórz Pliki i sprawdź Dropbox jeszcze raz.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#backing-up-and-passing-on)

### Które pliki ZIP z kopią zapasową muszę zachować?

Każdy ZIP z {{ui:dashboard.backupAll}} zawiera wszystkie projekty tej przeglądarki z danej chwili, z ich folderami i Twoimi własnymi kształtami, więc najnowszy sam przywraca wszystko. Starsze ZIP-y są potrzebne tylko dla projektu usuniętego w międzyczasie albo dla wcześniejszego stanu projektu. Zachowanie kilku ostatnich i jednego na miesiąc w zupełności wystarczy.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#backing-up-and-passing-on)

### Jak przenieść projekt na inny komputer lub do innej przeglądarki?

Zapisz go w oknie eksportu jako plik .lyl i otwórz ten plik na drugim komputerze ze strony startowej. Aby przenieść wszystkie projekty naraz, użyj tutaj {{ui:dashboard.backupAll}}, a tam {{ui:dashboard.restoreBackup}}; projekty, które już tam są, nie zostaną dodane drugi raz. Gdy kopia ma nowszą wersję projektu, który już tu jest, pojawi się pytanie: {{ui:backupDiffers.replace}} albo {{ui:backupDiffers.copy}}. Tak dwa komputery pozostają zgodne: na jednym {{ui:dashboard.backupAll}}, na drugim {{ui:dashboard.restoreBackup}}.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie)

### Co się stanie, gdy wyczyszczę dane przeglądarki?

Projekty zapisane w tej przeglądarce zostaną usunięte, a także wcześniejsze wersje, które layerling tam przechowywał. Plik ZIP z {{ui:dashboard.backupAll}}, Twoje pliki .lyl i folder kopii na dysku pozostają nietknięte. Najpierw zrób kopię, potem czyść.

Więcej: [Twoje projekty, twoja kopia](chapter:files-and-saving#twoje-projekty-twoja-kopia)

### Moje ustawienia nie zostają dla nowych projektów. Co robić?

Zmiany w oknie ustawień dotyczą otwartego projektu. Aby każdy nowy projekt i każdy otwierany plik STL lub 3MF zaczynał się z nimi, naciśnij {{ui:workspace.makeDefault}} na dole okna ustawień; przycisk pokaże wtedy {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} we właściwościach kształtu zapamiętuje tylko rozmiar, ustawienia i kolor tego rodzaju kształtu. Plik .lyl ma własne ustawienia; {{ui:workspace.useMyDefault}} nadaje takiemu projektowi twoje. Na layerling.com ustawienia domyślne są w pamięci przeglądarki, więc wyczyszczenie danych przeglądarki, także przy zamykaniu, je usuwa.

Więcej: [Okno ustawień](chapter:view-and-workplane#okno-ustawien)

### Jak użyć części ponownie w innych projektach?

Część, która ma trafiać do wielu projektów, zapisz w sekcji {{ui:myShapes.title}}: zaznacz ją, otwórz bibliotekę kształtów i kliknij {{ui:myShapes.saveSelection}}. Potem wstawisz ją do dowolnego projektu kliknięciem lub przeciągnięciem. Jeśli zaznaczone części mają raczej stać się osobnym projektem, od którego zaczniesz coś nowego, użyj {{ui:newFromSelection.command}} (albo [[Shift]]/[[Ctrl]]+kliknięcia przycisku plusa); możesz zostawić otwarty projekt bez zmian, usunąć z niego skopiowane części lub od razu otworzyć nowy projekt.

Więcej: [Własne kształty](chapter:shapes#wlasne-ksztalty), [Nowy projekt z zaznaczenia](chapter:shapes#nowy-projekt-z-zaznaczenia)

### Jak wrócić do wcześniejszego stanu?

Cofanie idzie krok po kroku. Widok historii pokazuje suwakiem każdy krok bez zmieniania projektu i z każdego z nich potrafi zrobić nowy projekt. Gdy potrzebujesz stanu z dzisiejszego poranka albo z zeszłego tygodnia, lista wcześniejszych wersji otwiera starą wersję jako nowy projekt, a obecny zostawia bez zmian.

Więcej: [Spojrzenie wstecz: widok historii](chapter:select-and-arrange#spojrzenie-wstecz-widok-historii) i [Wcześniejsze wersje](chapter:files-and-saving#wczesniejsze-wersje)

### Czy STL i 3MF mogą trafiać prosto do folderu mojego projektu? I jak znów dostać zwykłe pobieranie?

W Chrome i Edge pierwszy eksport projektu pyta, gdzie zapisać, a kolejne eksporty bez pytania zapisują do tego samego pliku. Tak samo działa sam projekt (LYL), a [[Ctrl]]+[[S]] zapisuje ponownie do jego pliku. Firefox i Safari zawsze pobierają; w ustawieniach przeglądarki możesz jednak włączyć pytanie o miejsce zapisu każdego pliku. Jeśli chcesz za każdym razem pobierać plik, włącz w ustawieniach {{ui:workspace.stlAsDownload}} dla STL i 3MF, a {{ui:workspace.lylAsDownload}} dla projektu.

Więcej: [Eksport](chapter:files-and-saving#eksport) i [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie)

### Okno zapisu się zamknęło, a pliku nie ma. Dlaczego?

Okno, którego przeglądarka nie mogła użyć, zgłasza ona tak samo jak okno, które anulujesz. Nie da się też zapisać pliku, który blokuje program antywirusowy. Komunikat u góry proponuje wtedy {{ui:status.saveAsDownload}}, co umieszcza plik w pobranych. Aby całkiem pominąć to okno, włącz w ustawieniach {{ui:workspace.lylAsDownload}} i {{ui:workspace.stlAsDownload}}.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie)

## Instalacja i aktualizacje

### Czy jest aplikacja do pobrania?

layerling instaluje się z przeglądarki: ma wtedy własną ikonę i własne okno i uruchamia się bez sieci. Nie ma instalatora do pobrania i nie będzie go ani dla Windows, macOS, iOS, iPadOS, Linuksa, ani dla żadnego innego systemu: wersja w przeglądarce działa już prawie na każdej platformie, wersję dla każdego systemu trzeba by budować od nowa przy każdej aktualizacji, to kosztuje, a aplikacje na urządzenia Apple można budować tylko na urządzeniach Apple. Takie wersje nie przyniosłyby żadnej korzyści pod względem wydajności, bezpieczeństwa ani niczego innego, raczej przeciwnie: wnosiłyby dodatkowy balast, bo każda musiałaby dostarczać własny serwer WWW. Oryginał jest tylko na layerling.com. **Nie pobieraj ani nie uruchamiaj instalatora „layerling” dla żadnego systemu z żadnej innej strony:** nie pochodzi od layerlinga i może zawierać złośliwe oprogramowanie. Dla bezpieczeństwa pobieraj layerling zawsze tylko z layerling.com. Do uruchomienia własnej kopii służy szybki start dla Windows, szybki start dla Maca i obraz Docker.

Więcej: [Instalacja jako aplikacja](chapter:offline-and-install#instalacja-jako-aplikacja) i [Własna instalacja](chapter:offline-and-install#wlasna-instalacja)

### Czy layerling działa bez internetu?

Tak, po pierwszej wizycie uruchamia się bez sieci, najlepiej zainstalowany jako aplikacja — gdy kopia offline zapisze się w tle, na komputerze jest też jądro CAD. Dopiero w razie potrzeby pobierane są wyłącznie zestawy znaków japońskich i chińskich oraz ilustracje podręcznika. Spośród języków interfejsu kopia offline zawiera angielski i te, których tu używasz; wybierz inny język raz, gdy masz połączenie, a będzie działał także offline.

Więcej: [Instalacja jako aplikacja](chapter:offline-and-install#instalacja-jako-aplikacja)

### Jak dostać aktualizację?

Sama przychodzi. Otwarta strona zauważa nową wersję i pokazuje kartę z nowościami; {{ui:newVersion.reload}} najpierw zapisuje otwarty projekt, a potem wczytuje nową wersję. Nowszą wersję pokazuje też strona startowa.

Więcej: [Aktualizacje](chapter:offline-and-install#aktualizacje)

### Jak uruchomić layerling na własnym komputerze lub serwerze?

Dostępny jest jednoliniowy szybki start dla Windows i Mac, gotowy obraz Docker (`henmedia/layerling` w Docker Hub i `ghcr.io/henmedia/layerling` dla amd64 i arm64) oraz statyczny eksport na dowolny serwer WWW. Eksport statyczny należy umieścić w katalogu głównym adresu (nie w podfolderze i nie otwierać go bezpośrednio z dysku); z zapisywalnym folderem `store` i PHP daje też wspólne przechowywanie projektów. W Dockerze lub Node zmienna `LAYERLING_SHARED_PROJECTS_DIR` włącza wspólny magazyn na serwerze, a lokalna kopia udostępnia także mostek MCP dla narzędzi AI.

Więcej: [Własna instalacja](chapter:offline-and-install#wlasna-instalacja)

### Moja własna kopia kończy pracę z komunikatem „JavaScript heap out of memory”. Co teraz?

Małemu serwerowi na twoim komputerze zabrakło pamięci, gdy przygotowywał layerling. Zdarzało się to na komputerach z około 8 GB pamięci; nowsze wersje potrzebują jej znacznie mniej. Zamknij okno „layerling server” i uruchom layerling skrótem „Start layerling”: najpierw pobierze on aktualizację. Jeśli layerling został pobrany jako plik ZIP, pobierz aktualny. Dopóki twoja kopia nie działa, możesz używać layerling.com, które nie potrzebuje serwera na twoim komputerze. Projekty z własnej kopii tam się nie pojawią, bo przeglądarka przechowuje je osobno dla każdego adresu; nie są stracone.

Więcej: [Własna instalacja](chapter:offline-and-install#wlasna-instalacja)

### Jakie przeglądarki i tablety działają?

Chrome, Edge, Firefox i Safari, na komputerze, tablecie lub telefonie; widok 3D wymaga WebGL. Kilka rzeczy potrafią tylko Chrome i Edge: zapisywanie do Twoich własnych plików i folderów, folder kopii oraz otwieranie plików .lyl dwukrotnym kliknięciem. Na tablecie palec robi to, co lewy przycisk myszy. Brave też potrafi zapisywać do twoich plików i folderu kopii zapasowych, gdy otworzysz `brave://flags`, ustawisz **File System Access API** na Enabled i uruchomisz Brave ponownie; domyślnie jest to tam wyłączone. Na tablecie długie przytrzymanie otwiera menu kontekstowe wraz z {{ui:contextMenu.selectMultiple}}, dwa palce powiększają i przesuwają widok, a {{ui:camera.touchRotate}} oraz przycisk uchwytów dotykowych na pasku widoku chronią przed przypadkowym przesuwaniem; rysik Apple Pencil lub S Pen działa dokładniej niż palec. Na iPadzie lub iPhonie zainstaluj layerling przez Udostępnij → „Dodaj do ekranu początkowego”, aby siedmiodniowa reguła Safari nie usunęła projektów.

Więcej: [Palce i rysik](chapter:tablet-and-touch#palce-i-rysik)

### Dlaczego mój pasek widoku stoi w dwóch kolumnach?

Bo widok 3D nie jest dość wysoki na jedną kolumnę; w dwóch żaden przycisk nie znika pod dolną krawędzią. Większe elementy sterujące ({{ui:workspace.toolbarSize}}) potrzebują więcej wysokości: w jednej kolumnie pasek chce okna przeglądarki o wysokości około 1030 px przy średnich elementach i około 1430 px przy dużych. Gdy włączone jest {{ui:workspace.measureBar}}, pasek jest krótszy o trzy przyciski i zostaje w jednej kolumnie już od około 920 px (średnie) lub 1270 px (duże).

Więcej: [Pasek widoku](chapter:view-and-workplane#the-view-bar)

### Moja mysz 3D nie jest wykrywana albo obraca w złą stronę. Co mogę zrobić?

W Chrome lub Edge otwórz ustawienia, w sekcji {{ui:workspace.controls}} kliknij {{ui:workspace.spaceMouseConnect}} i wybierz urządzenie; wystarczy to zrobić raz. Niektóre myszy 3D przeglądarka znajduje także jako kontroler do gier: layerling używa wtedy takiej myszy, gdy tylko poruszysz kapslem, bez tego kliknięcia. Kierunek działający odwrotnie zaznacz pod przyciskiem; oba sposoby pamiętają zaznaczenia osobno. Dodatkowe przyciski myszy nie są używane. W Firefoksie i Safari albo z 3DxWare, sterownikiem firmy 3Dconnexion, zaznacz zamiast tego {{ui:workspace.spaceMouse3dx}}: wtedy 3DxWare porusza widokiem w każdej przeglądarce, a przyciski myszy mogą uruchamiać polecenia layerlinga, ustawione w ustawieniach 3DxWare. Widok pozostaje zawsze poziomy, więc przechylanie kapsla w lewo lub w prawo go nie porusza.

Więcej: [Poruszanie się](chapter:view-and-workplane#moving-around)

### Gdy przesuwam widok, projekt się zamyka i pojawia się strona startowa. Dlaczego?

Mysz z przechylanym kółkiem może wysłać do przeglądarki „Wstecz”, gdy naciśniesz kółko lekko w bok. Dopóki trzymasz środkowy przycisk, layerling ignoruje Wstecz. Jeśli przechylenie lub boczny przycisk nadal wyrzuca Cię z projektu, otwórz ustawienia i w {{ui:workspace.controls}} wyłącz {{ui:workspace.browserBackLeaves}}.

Więcej: [Poruszanie się](chapter:view-and-workplane#moving-around)

### Kliknięcie Góra na kostce widoku obraca cały mój projekt. Dlaczego?

Góra zawsze obraca widok tak, żeby przód płyty był na dole. Jeśli wcześniej patrzyłeś z tyłu albo z boku, projekt obraca się, żeby tam dojść. Aby widok został obrócony tak, jak stoi, otwórz ustawienia i w sekcji {{ui:workspace.appearance}} włącz {{ui:workspace.viewCubeKeepsTurn}}: Góra i Dół oraz klawisze [[5]] i [[6]] patrzą wtedy prosto w dół lub w górę i zachowują obrót, zaokrąglony do najbliższej ćwiartki obrotu.

Więcej: [Wygląd: widok](chapter:view-and-workplane#appearance-the-view)

### Kliknięcie ściany kostki widoku blokuje widok. Jak obracać go swobodnie?

Przy włączonej opcji {{ui:workspace.viewCubeLocksSideView}} (domyślnie jest wyłączona) kliknięcie ściany kostki widoku lub naciśnięcie [[1]]–[[6]] utrzymuje widok na płasko z tej strony, dopóki nie zwolnisz go klawiszem [[Esc]], kłódką na kostce lub ponownym kliknięciem tej samej ściany. Aby od razu swobodnie obracać widok, otwórz ustawienia i w sekcji {{ui:workspace.appearance}} wyłącz {{ui:workspace.viewCubeLocksSideView}}. Obowiązuje dla wszystkich projektów w tej przeglądarce.

Więcej: [Wygląd: widok](chapter:view-and-workplane#appearance-the-view)

### Dlaczego dwie zlicowane ściany migoczą lub jak sprawdzić, czy leżą w jednej płaszczyźnie?

Otwórz ustawienia i w sekcji {{ui:workspace.appearance}} znajdź {{ui:workspace.flushFaces}}. Domyślnie wybrane jest {{ui:workspace.flushFacesHatch}}, co zapobiega migotaniu zlicowanych ścian i spokojnym ukośnym kreskowaniem oznacza nakładające się płaskie ściany wybranych brył względem pozostałych widocznych brył (bardzo gęste siatki powyżej 20 000 trójkątów są pomijane). Wybierz {{ui:workspace.flushFacesCalm}}, jeśli wolisz spokojny widok bez żadnych oznaczeń, albo {{ui:workspace.flushFacesFlicker}}, aby przywrócić dawne migotanie (zależne od karty graficznej i przeglądarki).

Więcej: [Wygląd: strzałki osi i krawędzie](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Wymiary albo uchwyty zasłaniają mój mały element. Jak je ukryć?

[[Q]] ukrywa wymiary, a [[Shift+Q]] uchwyty wokół zaznaczenia; ten sam klawisz je przywraca. Strzałki i przeciąganie nadal działają, a przytrzymanie [[V]] na chwilę pokazuje wszystko. Aby schować więcej, np. siatkę czy linie pomocnicze, użyj {{ui:detail.title}} na pasku widoku.

Więcej: [Poziom szczegółów](chapter:view-and-workplane#poziom-szczegolow)

### Jak przesunąć kształt pionowo w górę lub w dół za pomocą klawiszy strzałek?

Zaznacz kształt i naciśnij [[Ctrl]]+[[↑]] lub [[Ctrl]]+[[↓]] (na Macu [[Cmd]]), aby podnieść go lub opuścić, niezależnie od widoku. Na płycie bazowej ruch odbywa się pionowo w górę i w dół; na położonej przez Ciebie płaszczyźnie roboczej — prostopadle do tej płaszczyzny. Klawisze strzałek bez [[Ctrl]] przesuwają kształt po płaszczyźnie roboczej i podążają za widokiem: [[↑]] zawsze przesuwa od Ciebie. W widoku z góry (kostka widoku w lewym górnym rogu, „Góra”) odpowiadają dokładnie kierunkom na ekranie.

Więcej: [Przesuwanie klawiaturą](chapter:shapes#przesuwanie-klawiatura)

### Czy mogę przenieść panele narzędzi lub menu na drugi monitor?

Nie. Ponieważ layerling działa w przeglądarce, a nie jako natywna aplikacja komputerowa, przeglądarki nie pozwalają przeciągać paneli poza okno przeglądarki na inny ekran i ograniczają wyskakujące oraz osobne okna, bo bywają nadużywane — a każda przeglądarka obsługuje je inaczej. Przeniesienie interaktywnych menu do osobnych okien przeglądarki utrudniłoby też przeciąganie kształtów na płaszczyznę roboczą, odbierało fokus klawiatury skrótom i wprowadzało błędy zależne od przeglądarki. Przy dwóch monitorach użyj {{ui:camera.secondView}} na pasku widoku, aby otworzyć drugi widok 3D projektu we własnym oknie; w głównym oknie panele narzędzi można swobodnie przesuwać lub zwijać, aby zostawić miejsce na płaszczyznę roboczą.

Więcej: [Drugi widok we własnym oknie](chapter:view-and-workplane#drugi-widok-we-wlasnym-oknie)

## AI

### Jak najprościej skonfigurować AI?

Podaj AI, która potrafi pracować na Twoim komputerze, adres `https://github.com/henmedia/layerling` i poproś, żeby skonfigurowała dla Ciebie layerling z jego serwerem MCP. Potrzebuje do tego programu, na przykład karty Code w aplikacji Claude, Claude Code, Codex, Antigravity albo Grok Build. Dla Windows i Maca przewodnik zawiera też poszczególne kroki.

Więcej: [Krok po kroku dla początkujących](chapter:ai-with-mcp#krok-po-kroku-dla-poczatkujacych)

### Dlaczego AI nie może się połączyć z layerling.com?

Most między AI a edytorem istnieje tylko w kopii layerlinga, która działa na Twoim własnym komputerze. Na layerling.com jest zawsze wyłączony, a czat w przeglądarce niczego nie zainstaluje. AI potrzebuje więc layerlinga uruchomionego lokalnie i programu, który obsługuje MCP.

Więcej: [Konfiguracja](chapter:ai-with-mcp#konfiguracja)

### Czy zainstalowana aplikacja to kopia lokalna?

Nie, jeśli zainstalowano ją z layerling.com: to nadal layerling.com we własnym oknie, nawet jeśli uruchamia się też bez internetu. Przy kopii lokalnej na Twoim komputerze działa mały serwer i to przez niego AI rozmawia z edytorem po MCP; aplikacja webowa takiego serwera nie ma. Po szybkim starcie Twoja własna kopia działa pod adresem `http://127.0.0.1:3000/`.

Więcej: [Konfiguracja](chapter:ai-with-mcp#konfiguracja)

### Która AI działa i ile to kosztuje?

Każdy program, który obsługuje MCP; przewodnik opisuje Claude, Codex, Antigravity i Grok Build. Czat na stronie internetowej lub w aplikacji na telefon nie dotrze do layerlinga, bo nie może niczego uruchomić na Twoim komputerze. Sam layerling nic nie kosztuje. O cenie AI decyduje jej dostawca: na przykład karta Code w aplikacji Claude należy do płatnych planów Claude.

Więcej: [Konfiguracja](chapter:ai-with-mcp#konfiguracja)

### Gemini CLI już nie działa – co teraz?

Od czerwca 2026 Google nie pozwala już używać Gemini CLI z prywatnymi kontami. Zamiast tego użyj Google Antigravity, aplikacji lub jej narzędzia wiersza poleceń `agy`: sam znajduje umiejętność layerlinga w folderze projektu, a serwer MCP wpisuje się do jego globalnej konfiguracji.

Więcej: [Antigravity](chapter:ai-with-mcp#antigravity)

### Jak moja własna kopia dostaje aktualizacje?

Jeśli uruchamiasz ją skrótem „Start layerling”, przy każdym starcie pobiera najnowszą wersję, razem z serwerem MCP. Jeśli została uruchomiona inaczej, na przykład przez AI poleceniem `npm run dev`, zostaje taka, jaka jest: uruchamiaj ją odtąd skrótem albo poproś AI, żeby zaktualizowała layerling (`git pull` i `npm install`) i uruchomiła go ponownie. Potem uruchom ponownie także klienta AI, żeby widział nowe narzędzia. Dopóki layerling działa, skrót tylko otwiera go ponownie: najpierw zamknij okno „layerling server”. Okno otwierane przez skrót mówi, czy zaktualizował, czy dlaczego pominął aktualizację, na przykład bo pliki w folderze zostały zmienione. Jeśli chcesz zostawić wersję bez zmian i pominąć aktualizację, utwórz w folderze layerling pusty plik o nazwie no-update.txt; usuń go, aby aktualizacje wróciły. Plik zip z informacji o wydaniu nie jest potrzebny.

Więcej: [Konfiguracja](chapter:ai-with-mcp#konfiguracja)

### Jakie dane trafiają do dostawcy AI?

To, co AI czyta: obiekty otwartego projektu i zdjęcia widoku, które robi. Trafiają one do dostawcy Twojego programu AI tak samo jak wszystko inne, co tam wpisujesz. Sam most działa na Twoim komputerze, a bez AI nic go nie opuszcza.

Więcej: [Co potrafi AI](chapter:ai-with-mcp#co-potrafi-ai)

## Pamięć, szybkość i historia

### Dlaczego layerling zwalnia przy moim STL?

STL to siatka z trójkątów, a bardzo duża siatka spowalnia edytor, zajmuje dużo pamięci i spowalnia zapisywanie. layerling mówi o tym po imporcie, od 400 000 trójkątów w jednej siatce lub od miliona w całym projekcie. Najpierw uprość siatkę, importuj tylko potrzebne części albo zbuduj część z własnych kształtów layerlinga.

Więcej: [Duże siatki](chapter:files-and-saving#duze-siatki)

### Dlaczego tekstury powierzchni liczą się długo lub spowalniają projekt?

{{ui:inspector.surfaceTexture}} dzieli bryłę na gęstą siatkę trójkątów (do 600 000 trójkątów), a każdy krok historii trzyma kopię tej siatki w pamięci. Nakładaj teksturę tylko na widoczne ściany przez {{ui:inspector.surfaceFacesPick}} (pozostałe zachowują mało trójkątów), ustaw większy {{ui:inspector.surfaceSpacing}} lub mniejszą {{ui:inspector.surfaceDetail}} i nakładaj teksturę na samym końcu po cięciach i zaokrągleniach. Aby widok 3D był płynniejszy, włącz {{ui:workspace.fastMode}} w ustawieniach.

Więcej: [Tekstura powierzchni](chapter:shapes#tekstura-powierzchni)

### Dlaczego w mojej historii brakuje kroków?

Skracają ją dwie rzeczy. Ustawienie {{ui:workspace.savedHistory}} zachowuje 100 kroków na projekt, dopóki go nie zmienisz, a starsze są odrzucane. A gdy projekt jest za duży, żeby zapisać go z całą historią, layerling zapisuje go z połową kroków, potem znów z połową, i informuje Cię o tym. Sam projekt zawsze zapisuje się w całości.

Więcej: [Zapisana historia](chapter:view-and-workplane#zapisana-historia)

### Co zrobić, gdy pamięć przeglądarki jest pełna?

Nie zamykaj ani nie odświeżaj karty: Twoje najnowsze zmiany są tylko w niej. Najpierw zachowaj kopię, eksportując jako .lyl. Czerwony komunikat w edytorze ma do tego przycisk {{ui:notice.designNotSavedSaveCopy}}: pobiera projekt w obecnym stanie, bez historii, i działa nawet wtedy, gdy pamięć jest pełna. Potem zrób miejsce: usuń kroki w widoku historii, usuń projekty, których już nie potrzebujesz, albo zrób ich kopię i usuń je.

Więcej: [Twoje projekty, twoja kopia](chapter:files-and-saving#twoje-projekty-twoja-kopia)

### Projekt się nie zapisuje, chociaż pamięć jest prawie pusta. Co teraz?

Przeglądarka często ma ustawione usuwanie danych witryn przy zamykaniu: daje wtedy layerling.com tylko około 300 MB, mimo że zgłasza znacznie więcej wolnego miejsca, po zapełnieniu odmawia zapisu i przy zamykaniu wszystkich okien może też usunąć twoje projekty. Najpierw zabezpiecz projekty: ten, eksportując go jako .lyl, pozostałe przyciskiem {{ui:dashboard.backupAll}} na stronie startowej. Potem zezwól witrynom na zapisywanie danych na urządzeniu (w Chrome w `chrome://settings/content/siteData`; dotyczy to też zainstalowanej aplikacji). Dopiero jeśli to nie było przyczyną, usuń dane witryny layerling.com w ustawieniach przeglądarki (w Chrome w `chrome://settings/content/all`), otwórz layerling ponownie i przywróć wszystko przyciskiem {{ui:dashboard.restoreBackup}}. Jeśli komunikat wróci, sprawdź, ile wolnego miejsca zostało na dysku. Czerwony komunikat można zwinąć do małego paska strzałką w prawym górnym rogu i przesunąć za jego pasek tytułu.

Więcej: [Twoje projekty, twoja kopia](chapter:files-and-saving#twoje-projekty-twoja-kopia)

### Jak duży może być projekt?

Nie ma jednej liczby; zależy to od tego, gdzie projekt jest przechowywany. W przeglądarce limit ustala przeglądarka, nie layerling: Chrome i Edge pozwalają stronie zająć do 60 % dysku, zwykle wiele gigabajtów na wszystkie projekty razem. Jeden projekt, jako .lyl lub zapisany w jednym kawałku, może mieć do 512 MB spakowany i 1 GB rozpakowany, a pojedyncza zaimportowana siatka do około 3,3 miliona trójkątów. Z pamięcią na własnym serwerze także 512 MB na projekt. Projekt rośnie głównie przez historię, bo każdy krok zachowuje swoje siatki. Mały pasek na dole, pośrodku okna, pokazuje, jak blisko tego jest projekt: wypełnia się od zieleni przez żółć i pomarańcz do czerwieni, po wskazaniu podaje rozmiar historii i zapełnienie pamięci przeglądarki, a kliknięcie otwiera kroki historii z ich rozmiarem.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie)

### Mój projekt jest za duży, żeby go zapisać. Co teraz?

Jego historia i siatki razem zajmują za dużo miejsca. Limit wynosi 64 MB dla danych projektu jako zwykłego tekstu, zanim zostaną spakowane; nie jest to rozmiar pliku na dysku, który spakowany może mieć do 512 MB. Tekst musi zostać wczytany do karty przeglądarki w jednym kawałku i zamieniony na obiekty, co zajmuje w pamięci wielokrotność jego rozmiaru, a karta dostaje tylko kilka GB bez względu na to, ile RAM-u ma komputer. Zanim layerling o tym powie, próbował już z mniejszą liczbą kroków historii. Usuń historię w widoku historii, uprość najcięższe zaimportowane siatki albo zapisz .lyl tylko z obecnym stanem. Czerwona informacja w edytorze ma przycisk {{ui:historyView.delete}}, więc nie trzeba w tym celu otwierać widoku historii. Jeśli komunikat mówi, że jeden obiekt jest zbyt duży, to pojedyncza siatka lub zaimportowany plik jest większy, niż mieści plik projektu: wtedy to nie historia przeszkadza i pomaga tylko uproszczenie tej siatki albo usunięcie obiektu.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie) i [Upraszczanie zaimportowanej siatki](chapter:files-and-saving#upraszczanie-zaimportowanej-siatki)

### Przeglądarce zabrakło pamięci. Co pomaga?

Dzieje się tak przy siatkach z milionami trójkątów, gdy jeden krok potrzebuje więcej pamięci, niż dostaje karta przeglądarki. Zmniejsz liczbę trójkątów w zaimportowanych siatkach za pomocą {{ui:editor.tool.simplify}}, zamknij inne karty i spróbuj ponownie. Jeśli dzieje się to przy zapisywaniu, pomaga też krótsza historia. Czerwona informacja w edytorze oferuje do tego {{ui:historyView.delete}}.

Więcej: [Duże siatki](chapter:files-and-saving#duze-siatki)

### Projekt otwiera się bardzo wolno albo wcale. Co mogę zrobić?

Najczęściej jego historia kroków cofania bardzo się rozrosła. {{ui:dashboard.openWithoutHistory}} w menu projektu na stronie startowej wczytuje tylko obecny stan; wcześniejsze kroki usuwa na stałe, więc jeśli chcesz je zachować, najpierw zrób kopię projektu. Wcześniejsza wersja z kopii zapasowych otwiera się jako nowy projekt.

Więcej: [Kopie zapasowe i przekazywanie](chapter:files-and-saving#kopie-zapasowe-i-przekazywanie)

### layerling się przycina. Które ustawienia pomagają?

{{ui:workspace.fastMode}} w ustawieniach wyłącza cienie, linie krawędzi na wszystkich bryłach i bezwładność kamery oraz rysuje widok tylko w rozdzielczości ekranu. Sprawdź, czy przeglądarka używa karty graficznej: na stronie `chrome://gpu` lub `edge://gpu` obok WebGL powinno być „Hardware accelerated”. Drugą częstą przyczyną są duże zaimportowane siatki.

Więcej: [Gdy layerling działa wolno](chapter:view-and-workplane#gdy-layerling-dziala-wolno)

### Edytor stoi w miejscu albo długo liczy. Czekać czy odświeżyć?

Najpierw poczekaj. Cięcia, grupowanie i obróbka krawędzi są liczone w tle, a w tym czasie widać {{ui:status.computing}}; długie zadania, takie jak drążenie, same się przerywają z komunikatem i niczego nie zmieniają. Jeśli jądro CAD trzeba było uruchomić ponownie, komunikat o tym mówi i nie trzeba odświeżać strony. Odświeżenie jest bezpieczne, bo każda zmiana zapisuje się sama, z jednym wyjątkiem: dopóki widać czerwone ostrzeżenie {{ui:notice.designNotSavedTitle}}, najpierw wyeksportuj .lyl.

Więcej: [Gdy layerling działa wolno](chapter:view-and-workplane#gdy-layerling-dziala-wolno)

### layerling mówi, że nie udało się wczytać jego części. Co teraz?

Plik programu nie dotarł albo jego kopia na Twoim komputerze jest uszkodzona. Twoich zapisanych projektów to nie dotyczy. Mając połączenie z internetem, wróć na stronę startową i otwórz projekt ponownie: layerling sam pobierze wtedy uszkodzony plik z serwera. Jeśli komunikat się powtarza, zamknij layerling całkowicie i uruchom go ponownie po kilku minutach. Nie czyść z tego powodu danych przeglądarki: usunęłoby to też Twoje projekty.

Więcej: [Aktualizacje](chapter:offline-and-install#aktualizacje)

### Widok 3D pozostaje pusty albo komunikat mówi, że nie udało się go uruchomić. Co teraz?

Przeglądarka nie mogła uruchomić WebGL, które rysuje widok 3D. Przyczyna leży w przeglądarce albo w sterowniku karty graficznej, a nie w Twoim projekcie, i Twoje zapisane projekty nie są usuwane. Zamknij inne karty z treścią 3D i uruchom przeglądarkę ponownie, włącz przyspieszenie sprzętowe, zezwól na WebGL, jeśli blokuje je ustawienie prywatności lub rozszerzenie, oraz zaktualizuj przeglądarkę i sterownik karty graficznej. Szybkim testem jest inna przeglądarka.

Więcej: [Gdy layerling działa wolno](chapter:view-and-workplane#gdy-layerling-dziala-wolno)

## Zaimportowane modele

### Przechodzę z innego programu CAD: jakie formaty mogę zaimportować i co się przenosi?

Importuj STEP zawsze, gdy Twój program CAD go eksportuje: STEP przenosi dokładną geometrię CAD (zaokrąglenia, fazy i powierzchnie zakrzywione działają od razu), nazwy części, kolory i złożenia jako zagnieżdżone pakiety. STL, OBJ i 3MF wchodzą jako siatki trójkątów (3MF oraz OBJ z `.mtl` lub ZIP zachowują kolory, a ściany pomalowane w slicerze pozostają pomalowane); na siatkach technicznych użyj {{ui:editor.tool.makeExact}}, aby odtworzyć dokładne ściany. Dla konturów 2D DXF importuje zamknięte kształty o wysokości 4 mm z osobnymi otworami i prawdziwymi łukami, SVG staje się edytowalną bryłą szkicu 4 mm, a obrazy PNG/JPG są wektoryzowane do szkicu.

Więcej: [Import](chapter:files-and-saving#import)

### „Uprość siatkę” czy „Uczyń dokładnym”: co wybrać?

{{ui:editor.tool.simplify}} zachowuje część trójkątów, więc ciężki model staje się lżejszy; nadal jest siatką. {{ui:editor.tool.makeExact}} odbudowuje model złożony z płaszczyzn, walców, stożków i kul jako prawdziwą bryłę CAD, dzięki czemu zaokrąglenia i fazki idą po czystych krawędziach, a eksport STEP zawiera prawdziwe powierzchnie. Przyjmuje do 400 000 trójkątów; figurka albo skan zostaje siatką. Przy dużej części technicznej: najpierw uprość z włączoną opcją {{ui:simplify.keepEdges}}, a potem uczyń ją dokładną.

Więcej: [Upraszczanie zaimportowanej siatki](chapter:files-and-saving#upraszczanie-zaimportowanej-siatki) i [Zamiana zaimportowanej siatki na dokładną bryłę](chapter:files-and-saving#zamiana-zaimportowanej-siatki-na-dokladna-bryle)

### Moja siatka ma za dużo trójkątów, żeby ją ciąć. Czy to stały limit?

Nie. 250 000 trójkątów to tylko wartość domyślna dla cięcia zaimportowanych siatek, żeby wolniejsze komputery się nie zawieszały. Zapisz projekt, a potem kliknij w komunikacie przycisk, który podnosi limit; po grupowaniu od razu grupuje jeszcze raz. Możesz też samodzielnie ustawić {{ui:workspace.booleanTriangleLimit}} w ustawieniach, w części {{ui:workspace.appearance}}, nawet do 5 milionów. Na szybkim komputerze otwór w siatce z 600 000 trójkątów zajmuje kilka sekund; przy 2 milionach może to być 20 sekund lub więcej i kilka GB pamięci. Jeśli to za dużo dla twojego komputera, najpierw zmniejsz siatkę narzędziem {{ui:editor.tool.simplify}}.

Często w ogóle nie trzeba grupować: otwór pozostawiony bez grupowania jest przy eksporcie wycinany z każdej bryły osobno. Tak jest szybciej, a wielokolorowy model, na przykład litofania, zachowuje warstwy kolorów, które grupowanie połączyłoby w jedną bryłę. Jeśli eksport nadal trwa długo, a bryły tylko się stykają, zaznacz {{ui:export.keepOverlaps}} w oknie eksportu.

Więcej: [Upraszczanie zaimportowanej siatki](chapter:files-and-saving#upraszczanie-zaimportowanej-siatki)

### Dlaczego cięcie się nie udaje albo dlaczego moja siatka „nie jest szczelna”?

Bryłę można ciąć tylko wtedy, gdy jej powierzchnia jest zamknięta. Jeśli zaimportowana siatka ma luki, layerling podaje nazwę części i liczbę otwartych krawędzi i ją pomija. Małe dziury zamyka sam; większe trzeba naprawić w programie, z którego pochodzi model, albo w narzędziu do naprawy siatek. Sprawdzanie wydruku pokazuje, która bryła jest otwarta.

Więcej: [Sprawdzanie wydruku](chapter:printing#sprawdzanie-wydruku)

### Jak poprawnie zaimportować SVG?

SVG trafia do projektu jako bryła ze szkicu o wysokości 4 mm, a jej punkty można zmieniać w trybie szkicu. Przed importem wpisz w oknie importu szerokość w milimetrach; bez liczby zachowa własny rozmiar. Kontur, który przecina sam siebie, zostaje zaimportowany z luką tam, gdzie nachodzi sam na siebie, jak środek pięcioramiennej gwiazdy narysowanej jedną linią; kształt, z którego nie da się zbudować bryły, jest pomijany i liczony. Połącz wtedy kawałki i zamknij kontury w programie graficznym, a potem zaimportuj ponownie. Jeśli z konturów nie da się zbudować dokładnej bryły, SVG wczytuje się jako siatka, a edytor o tym mówi: siatka nie ma ustawień wypełnienia ani opcji {{ui:nameTag.makeLayers}}. Najpierw zamień tekst na ścieżki w programie graficznym: litery, które pozostały tekstem, nie są odczytywane.

Więcej: [Import](chapter:files-and-saving#import)

### Jak uzyskać obrys lub sylwetkę wielokolorowego SVG?

Wielokolorowy SVG wchodzi jako jedna bryła na każdy kolor, więc jego wypełnienia nie da się ustawić wszystkim naraz. Zaznacz wszystkie jego części i kliknij {{ui:camera.sketchFromOutline}} na pasku widoku: ich wspólny obrys widziany z góry staje się nowym szkicem, a {{ui:sketch.finishSketch}} robi z niego bryłę. W jej właściwościach {{ui:prop.sketchSilhouette}} pomija otwory, a {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} zamienia ją w linię zewnętrzną. Kolorowe części zostają bez zmian.

Więcej: [Wypełnienie i sylwetka](chapter:sketches#fill-and-silhouette)

### Jak zrobić z pustego w środku zaimportowanego modelu bryłę pełną?

Model wyeksportowany ze ścianką i pustym wnętrzem składa się z dwóch powierzchni: zewnętrznej i wewnętrznej powłoki. Należą do siebie, więc {{ui:inspector.separateParts}} ich nie rozdziela. Wstaw do modelu prosty kształt, na przykład prostopadłościan albo kulę, tak aby zakrył całe puste wnętrze i nie wystawał ze ścianki, zaznacz oba i kliknij {{ui:editor.tool.group}}: model jest wtedy pełny.

Więcej: [Grupowanie](chapter:solids-and-holes#grupowanie)

### Czy mogę wygładzić siatkę albo przesuwać pojedyncze punkty?

Nie. layerling służy do pracy z dokładnymi bryłami, dlatego nie ma narzędzia do wygładzania ani rzeźbienia powierzchni, ani do przeciągania pojedynczych punktów. Skan lub figurkę wygładź przed importem w MeshLabie albo Blenderze. Miejsce na części można jednak naprawić tutaj: {{ui:editor.tool.deleteFace}} usuwa wybrzuszenie lub zaokrąglenie z bryły o dokładnych ścianach, {{ui:faceTool.title}} wypycha płaską ścianę na zewnątrz lub do środka, a {{ui:editor.tool.hull}} na dwóch małych pudełkach, po jednym z każdej strony stopnia, wypełnia stopień. To, co wystaje, odetniesz kształtem ustawionym na {{ui:inspector.hole}}.

Więcej: [Usuwanie ścian](chapter:edges-and-hollowing#usuwanie-scian) i [Wypychanie ściany na zewnątrz lub do środka](chapter:select-and-arrange#wypychanie-sciany-na-zewnatrz-lub-do-srodka)

## Zaokrąglenia i fazki

### Jak zaokrąglić narożniki pudełka albo płytki?

Do nowej części weź {{ui:shape.roundedBox}} z {{ui:library.section.basic}} albo {{ui:shape.box}}, który staje się takim, gdy tylko go zaokrąglisz. {{ui:prop.cornerFillet}} we właściwościach albo punkt na modelu ustawia promień czterech pionowych narożników, a te zostają okrągłe, gdy zmieniasz rozmiar. {{ui:prop.topBottomFillet}} zaokrągla też krawędzie u góry i u dołu; dla płaskiej płytki zostaw 0. W bryle, która już istnieje: zaznacz ją, kliknij {{ui:editor.tool.fillet}}, potem {{ui:edge.verticalEdges}}, ustaw rozmiar i kliknij {{ui:edge.apply}}.

Więcej: [Fazowanie i zaokrąglanie krawędzi](chapter:edges-and-hollowing#fazowanie-i-zaokraglanie-krawedzi)

### Dlaczego nie można zastosować zaokrąglenia?

Najczęściej jest za duże dla tego miejsca: weszłoby w sąsiednie powierzchnie albo krawędź zakręca ciaśniej niż promień. Często wystarcza o jeden lub dwa milimetry mniej, a przy ostrych kątach zaokrąglenie potrzebuje więcej miejsca, niż sugeruje jego promień. Jeśli krawędzi nie da się zaokrąglić razem, bierz ich mniej naraz; krawędź, która przeszkadza, jest rysowana na czerwono. {{ui:edge.findLargest}} szuka rozmiaru za Ciebie.

Dla krawędzi zewnętrznych jest też obejście: zbuduj prosty kształt o tym samym obrysie i tych samych wymiarach, na przykład pudełko lub kapsułę, sfazuj go lub zaokrąglij, ułóż dokładnie na swojej części, zaznacz oba i kliknij {{ui:editor.tool.intersect}}. Zostaje tylko to, co mają wspólne, więc twoja część dostaje takie same krawędzie. W ten sposób można tylko usuwać materiał.

Więcej: [Fazowanie i zaokrąglanie krawędzi](chapter:edges-and-hollowing#fazowanie-i-zaokraglanie-krawedzi)

### Dlaczego po zmianie szkicu zniknęły moje zaokrąglenia?

Jeśli zmienisz szkic przez {{ui:inspector.editSketch}}, bryła jest budowana od nowa i ma nowe krawędzie. layerling nakłada zaokrąglenia i fazki ponownie na krawędzie leżące tam, gdzie leżały stare, o ile bryła ma tyle samo krawędzi co wcześniej. Gdy ma o jeden narożnik więcej lub mniej, są pomijane, a komunikat mówi, ile ich jest. Cofnięcie przywraca wszystko.

Więcej: [Robienie z tego bryły](chapter:sketches#robienie-z-tego-bryly)

### Dlaczego nie mogę wybrać niektórych krawędzi zaimportowanego modelu?

STL, OBJ i 3MF zawierają tylko trójkąty, a narzędzia krawędzi działają na siatkach do 4 000 trójkątów. {{ui:editor.tool.makeExact}} zamienia część techniczną w prawdziwą bryłę CAD, na której otwór ma jedną okrągłą krawędź, za którą może pójść zaokrąglenie. Plik STEP od początku zawiera dokładną geometrię.

Więcej: [Zamiana zaimportowanej siatki na dokładną bryłę](chapter:files-and-saving#zamiana-zaimportowanej-siatki-na-dokladna-bryle)

### Jak sfazować lub zaokrąglić otwory w bryle z teksturą powierzchni lub gęstą siatką?

{{ui:inspector.surfaceTexture}} zamienia kształt w gęstą siatkę trójkątów powyżej limitu 4000 trójkątów narzędzi {{ui:editor.tool.chamfer}} i {{ui:editor.tool.fillet}}, a uproszczenie przez {{ui:editor.tool.simplify}} do 4000 trójkątów zniszczyłoby drobne rowki lub wzory. Nałóż teksturę dopiero na końcu: rozgrupuj, kliknij {{ui:inspector.surfaceRemove}} ([[Alt+X]]), aby odzyskać gładką dokładną bryłę, zgrupuj ją z otworami, użyj {{ui:editor.tool.chamfer}} lub {{ui:editor.tool.fillet}} na krawędziach i dopiero na sam koniec ponownie zastosuj {{ui:inspector.surfaceTexture}} (zostaw {{ui:inspector.surfaceInside}} wyłączone lub przez {{ui:inspector.surfaceFacesPick}} wskaż tylko ścianki zewnętrzne). Na zaimportowanej siatce STL ustaw {{ui:shape.cylinder}} jako otwór równo z górą otworu o wysokości fazy, pod {{ui:inspector.taper}} włącz {{ui:inspector.keepProportions}}, ustaw {{ui:prop.topWidth}} większe od {{ui:prop.bottomWidth}} o podwójną fazę i zgrupuj, aby wyciąć fazę 45° bezpośrednio w siatce.

Więcej: [Tekstura powierzchni](chapter:shapes#tekstura-powierzchni) i [Fazowanie i zaokrąglanie krawędzi](chapter:edges-and-hollowing#fazowanie-i-zaokraglanie-krawedzi)

## Grupy, otwory i wymiary

### Dlaczego otwory robią się owalne, gdy rozciągam grupę?

Grupa, której zmieniasz rozmiar, rozciąga wszystko, co w niej jest, jakby było narysowane na gumie. W ustawieniach grupy, w polu {{ui:inspector.groupResize}}, wybierz {{ui:inspector.groupResizeKeepParts}}: części sięgające przez całą grupę się rozciągają, a otwory i małe części zachowują rozmiar i odległość od bliższego boku.

Więcej: [Zmiana rozmiaru grupy: otwory i małe części zostają](chapter:solids-and-holes#zmiana-rozmiaru-grupy-otwory-i-male-czesci-zostaja)

### Dlaczego mój jaskółczy ogon robi się większy, gdy zmieniam go w otwór?

Żeby druga połowa mogła się wsunąć: jako otwór {{ui:shape.dovetail}} powiększa się z każdej strony o wartość {{ui:prop.dovetailClearance}}, na początku 0,2 mm. Pokazywana szerokość i długość pozostają takie jak dla bryły. Tak samo działa {{ui:shape.profileBar}}. Jeśli potrzebujesz tylko trapezu, ustaw {{ui:prop.dovetailClearance}} na 0, a otwór będzie dokładnie tak duży jak bryła. Jeśli część jest w grupie, otwórz ją przyciskiem {{ui:group.edit}} i zaznacz tę część.

Więcej: [Jaskółczy ogon](chapter:threads-and-mechanics#jaskolczy-ogon)

### Jak obrócić jaskółcze ogony przy dzieleniu części?

W ustawieniach jaskółczego ogona, nie płaszczyzną: przy wybranym {{ui:split.connectors.dovetail}} wyłącz {{ui:split.dovetailAutoTurn}} i ustaw {{ui:split.dovetailTurn}}. 0 układa pióra wzdłuż, 90 w poprzek, a kąt pośredni obraca je o tyle. {{ui:split.connectorCount}} określa, ile piór stoi obok siebie. Obracanie całego projektu nie pomaga, bo kierunek automatyczny dopasowuje się do powierzchni cięcia.

Więcej: [Dzielenie](chapter:solids-and-holes#dzielenie)

### Dlaczego mój gwint zachowuje ten sam rozmiar, gdy powiększam grupę?

Gwint w płycie lub bez okrągłej ścianki wokół niego zachowuje swój rozmiar, aby śruba nadal pasowała. Gwint na ściance okrągłego ciała, na przykład słoika lub pokrywki, rośnie na średnicy razem z nim, gdy powiększasz grupę równo w obu kierunkach w poprzek osi. Jego skok pozostaje bez zmian. Zmień rozmiar obu połówek (słoika i pokrywki) tak samo, aby nadal do siebie pasowały. Jeśli chcesz ustawić średnicę ręcznie, otwórz grupę lub ją rozgrupuj, wybierz gwint i wpisz średnicę. Otwór gwintowany wycięty wprost w cienkim okrągłym pierścieniu, bez własnego otworu, także rośnie razem z pierścieniem.

Więcej: [Zmiana rozmiaru grupy: otwory i małe części zostają](chapter:solids-and-holes#zmiana-rozmiaru-grupy-otwory-i-male-czesci-zostaja)

### Dlaczego mój otwór gwintowany jest mniejszy niż wpisany rozmiar?

Szerokość pokazywana w widoku przy otworze gwintowanym obejmuje fazkę u wlotu, a ta jest szersza niż sam gwint. Jeśli wpiszesz tam 97,5 mm, gwint o skoku 2 mm będzie miał około 95,3 mm, a skok też się trochę zmieni. Wpisz rozmiar raczej w polu {{ui:prop.diameter}} w panelu właściwości, dla otworu i dla pasującej do niego śruby, a w polu {{ui:prop.pitch}} ustaw dla obu tę samą wartość. Wartość {{ui:prop.clearance}} zostanie wtedy dodana do otworu i go poszerzy, nigdy nie zwęzi. Mierzony między wierzchołkami gwintu każdy otwór gwintowany jest węższy niż jego średnica. Jeśli otwór jest z jednej strony węższy niż z drugiej, gwint jest stożkowy, często po rozmiarze rury NPT, którego wymiary później zmieniono. Kliknij {{ui:inspector.threadMakeStraight}} we właściwościach, dla otworu i dla śruby. {{ui:prop.clearance}} liczy się tylko dla typu {{ui:thread.bore}}: {{ui:thread.rod}} użyty jako otwór nie ma luzu. Wiersz pod polem {{ui:prop.diameter}} pokazuje obie szerokości, a {{ui:thread.counterpart}} dodaje pasującą część razem z luzem.

Więcej: [Gwinty do druku 3D](chapter:threads-and-mechanics#gwinty-do-druku-3d)

### Dlaczego mój walec zostaje okrągły, gdy ciągnę za jeden bok?

Walec ma jedną średnicę, więc każdy uchwyt zmienia oba boki naraz, niezależnie od tego, czy {{ui:inspector.keepProportions}} jest włączone. Aby uzyskać owal, zaznacz walec i kliknij {{ui:inspector.makeEllipse}} w jego właściwościach: staje się {{ui:shape.ellipse}}, tą samą bryłą, której długość i szerokość ustawiasz potem osobno. Walca z fazą, zaokrągleniem lub ścianką, owiniętego, przyciętego lub zgrupowanego, a także zamienionego już w siatkę, nie da się tak zmienić; w takim przypadku od razu użyj {{ui:shape.ellipse}}.

Więcej: [Ustawienia kształtu](chapter:shapes#ustawienia-ksztaltu)

### Rozmiar mojej części zmienia się, gdy kręcę kółkiem myszy. Jak temu zapobiec?

Po kliknięciu w pole liczbowe kółko myszy zmienia jego wartość, dopóki wskaźnik jest nad polem, a z [[Ctrl]] małymi krokami. Po wpisaniu kliknij puste miejsce, a pole przestanie reagować. Aby chronić rozmiar na stałe, zaznacz część i kliknij tarczę na górze ustawień ({{ui:contextMenu.lockShape}}) lub naciśnij [[Ctrl]]+[[Shift]]+[[L]]: część nadal można przesuwać, obracać i grupować, ale zachowuje swój rozmiar. To samo kliknięcie lub ten sam skrót ją odblokowuje. Przytrzymanie [[Ctrl]] (lub [[Cmd]] na Macu) podczas kręcenia kółkiem myszy nigdzie w edytorze nie powiększa strony przeglądarki; aby zmienić powiększenie samej strony, użyj [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] i [[Ctrl]]+[[0]].

Więcej: [Zaznaczanie](chapter:select-and-arrange#selecting)

### Dlaczego grupowanie się nie udaje albo dlaczego wynik ma luki?

Albo któraś część nie jest zamknięta, o czym mówi komunikat, podając jej nazwę, albo dwie części prawie się spotykają, ale tak naprawdę się nie stykają. Rozgrupuj, wyrównaj części dokładnie albo trochę zmień rozmiar lub położenie i zgrupuj ponownie. Bardzo gęste siatki powyżej limitu cięcia zaimportowanych siatek w ogóle nie są łączone.

Więcej: [Grupowanie](chapter:solids-and-holes#grupowanie)

### Dlaczego po zgrupowaniu zniknęła jedna z części?

W grupie otwory wycinają każdą pełną bryłę z tej grupy, której dotykają. Część, która ma siedzieć w otworze, na przykład tulejka w wierceniu, też zostaje wycięta, jeśli zgrupujesz wszystko naraz. Rozgrupuj ponownie skrótem [[Ctrl]]+[[Shift]]+[[G]], najpierw zgrupuj bryłę z jej otworami, potem zaznacz tę grupę razem z częścią i zgrupuj jeszcze raz. Otwory pierwszej grupy wycinają wtedy tylko to, co w niej jest.

Więcej: [Grupowanie](chapter:solids-and-holes#grupowanie)

### Dlaczego nie mogę rozgrupować grupy?

Grupa lub pakiet jest zablokowany albo zablokowany jest jego kształt (kłódka lub tarcza na górze ustawień świeci, a przy uchwytach widać kłódkę). Odblokuj go skrótem [[Ctrl]]+[[L]] (albo [[Ctrl]]+[[Shift]]+[[L]] dla blokady kształtu) lub kliknij kłódkę bądź tarczę w ustawieniach lub na liście obiektów; wtedy {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) i {{ui:inspector.separateParts}} znów działają.

Jeśli dzielenie, skalowanie lub edycja grupy zostaje odrzucona z komunikatem podającym nazwę części w środku, ta część ma zablokowany kształt (jej tarcza jest widoczna po rozwinięciu grupy na liście obiektów). Zaznacz grupę i naciśnij [[Ctrl]]+[[Shift]]+[[L]] lub kliknij jej tarczę, aby naraz odblokować grupę i wszystkie zablokowane w niej części.

Więcej: [Grupowanie](chapter:solids-and-holes#grupowanie)

### Jak zmienić jedną część wewnątrz grupy?

Zaznacz grupę i naciśnij [[E]] albo kliknij ją dwukrotnie. Części leżą wtedy osobno i można je zmieniać; po zakończeniu grupa jest budowana od nowa. Zaokrąglenia i fazki nałożone na całą grupę przepadają przy jej ponownym budowaniu.

Więcej: [Edycja grupy](chapter:solids-and-holes#edycja-grupy)

### Czy mogę połączyć kopie tak, żeby zmiana jednej zmieniała wszystkie?

Nie, i to celowo. W layerling pracujesz bezpośrednio na bryłach: masz to, co widzisz, a zmiana jednej części nigdy nie zmienia po cichu innej. layerling nie jest programem CAD parametrycznym i nie chce się nim stać. Powiązania między częściami rodziłyby pytania niemal w każdym narzędziu (otwory w grupach, odbicie lustrzane, zaokrąglenie tylko jednej kopii, eksport), utrudniłyby korzystanie z layerlinga, zwłaszcza początkującym, a ich zbudowanie i utrzymanie wymagałoby ogromnej pracy. Aby zmienić wiele kopii naraz, zaznacz je wszystkie: rozmiar wpisany w ich ustawieniach dotyczy każdej z nich, a każda zostaje na swoim miejscu.

Więcej: [Zmiana kilku części naraz](chapter:select-and-arrange#zmiana-kilku-czesci-naraz)

### Dlaczego strefa ochronna nie działa, gdy zmieniam rozmiar części uchwytami?

Strefa ochronna działa tylko z poleceniami, które skalują lub odkształcają część wokół niej: {{ui:scalePercent.title}} (kliknij część prawym przyciskiem), rozciąganie oraz {{ui:inspector.deformKeepingZones}} dla zwężenia, skręcenia lub pochylenia. Jeśli przeciągasz uchwyt albo wpisujesz rozmiar, layerling jak zwykle skaluje całą część, a strefa nie ma wpływu. Sprawdź też, czy strefa zachodzi na część i czy w jej właściwościach zaznaczono {{ui:inspector.keepShapeZone}}.

Więcej: [Skalowanie o procent](chapter:select-and-arrange#skalowanie-o-procent)

### Jak odzyskać jedną część z wcześniejszego stanu?

Otwórz widok historii, przesuń suwak na stan, w którym ta część jeszcze była, kliknij ją i wybierz {{ui:historyView.bringBack}}. W obecnym projekcie pojawia się jej kopia, taka jaka była i tam, gdzie była, z godziną w nazwie.

Więcej: [Spojrzenie wstecz: widok historii](chapter:select-and-arrange#spojrzenie-wstecz-widok-historii)

### Jak wypełnić otwór, którego już nie potrzebuję?

Jeśli otwór jest jeszcze częścią grupy, rozdziel ją poleceniem {{ui:editor.tool.ungroup}}, usuń bryłę tworzącą otwór i zgrupuj resztę ponownie. Jeśli należy do samej bryły, zaznacz ją, kliknij {{ui:editor.tool.deleteFace}}, przytrzymaj [[Shift]] i kliknij wewnątrz otworu, aby zaznaczyć całą jego ściankę, a następnie naciśnij [[Delete]]: sąsiednie ściany zamkną lukę. W otworze z narożnikami kliknij każdą ściankę, a w otworze z dnem także dno. Zaimportowany plik STL, OBJ lub 3MF wymaga najpierw polecenia {{ui:editor.tool.makeExact}}. Jeśli layerling informuje, że luki nie da się zamknąć, wstaw w otwór własną bryłę i zgrupuj oba elementy.

Więcej: [Usuwanie ścian](chapter:edges-and-hollowing#usuwanie-scian)

### Jak umieścić otwór na środku trójkąta?

{{ui:editor.tool.align}} już wyśrodkowuje trzyboczny kształt {{ui:shape.polygon}} względem jego naturalnego środka geometrycznego — punktu równo oddalonego od wszystkich trzech rogów, gdzie powinien trafić wałek lub śruba. Wyśrodkuj otwór za pomocą {{ui:editor.tool.align}} od lewej do prawej i od przodu do tyłu, a znajdzie się dokładnie na środku bez dodatkowego przesuwania. Boki kształtu {{ui:shape.polygon}} są równe, gdy {{ui:prop.length}} to {{ui:prop.width}} razy 0,866: przy szerokości 30 mm długość wynosi 25,98 mm.

Więcej: [Umieszczanie i dopasowywanie kształtów](chapter:shapes#dodawanie-ksztaltu)

### Dlaczego linie w moim szkicu są cienkie i przerywane i dlaczego nie powstaje z nich bryła?

W grupie {{ui:sketch.group.draw}} włączone jest {{ui:sketch.construction}}: nowe linie są wtedy liniami konstrukcyjnymi, rysowanymi cienko i przerywaną kreską, i nigdy nie należą do bryły. Wyłącz to przyciskiem lub klawiszem [[6]] (gdy nie rysujesz akurat linii). Narysowana już linia znów będzie zwykła, gdy ją klikniesz i wybierzesz {{ui:sketch.makeSolid}}; dla kilku linii najpierw obrysuj je ramką narzędziem {{ui:sketch.select}}. Potem zamknij kontur i kliknij {{ui:sketch.finishSketch}}.

Więcej: [Linie konstrukcyjne](chapter:sketches#linie-konstrukcyjne)

### Jak wysoka jest bryła ze szkicu i jak to zmienić?

Ustaw {{ui:sketch.extrudeHeight}} bezpośrednio na górnym pasku szkicu (domyślnie 10 mm), zanim klikniesz {{ui:sketch.finishSketch}}. Później możesz też zaznaczyć bryłę i zmienić {{ui:prop.height}} w jej właściwościach, tak jak w przypadku każdego innego kształtu.

Więcej: [Robienie z tego bryły](chapter:sketches#robienie-z-tego-bryly)

### Jak zrobić obwódkę wokół imienia, jak odsunięcie w LightBurn?

Zaznacz tekst i kliknij {{ui:nameTag.makeLayers}} u góry jego ustawień: litery zostają na wierzchu, a pod nimi powstają szersze warstwy we własnych kolorach. Ustaw, jak daleko każda warstwa wystaje poza litery, usuń warstwy przyciskiem **–**, zaznacz {{ui:nameTag.noHoles}}, aby uzyskać podkład bez otworów, i w razie potrzeby dodaj {{ui:nameTag.keyring}}. Przy innych bryłach {{ui:editor.tool.offset}} z zaznaczoną opcją {{ui:offset.sideways}} powiększa tylko obrys, a wysokość zostaje.

Więcej: [Warstwy i plakietki z imieniem](chapter:text#warstwy-i-plakietki-z-imieniem)

### Jak uzyskać równe odstępy między częściami?

Zaznacz co najmniej trzy części, naciśnij [[L]] ({{ui:editor.tool.align}}) i obok środkowej kropki na jednej z linii kliknij szerszą kropkę z kreską po obu stronach. Odstęp między sąsiednimi krawędziami jest wtedy wszędzie taki sam, nawet gdy części różnią się wielkością; pierwsza i ostatnia zostają na miejscu. Jeśli zaznaczony jest też płaski prostopadłościan, na którym stoją, i jest w tym kierunku dłuższy od wszystkich, taki sam jest również odstęp od jego brzegów. Aby powtórzyć jedną część z wpisanym rozstawem, użyj narzędzia {{ui:editor.tool.array}}.

Więcej: [Równe odstępy](chapter:select-and-arrange#rowne-odstepy)

### Jak zrobić dno wydrążonej bryły grubsze niż jej ściany?

W oknie {{ui:editor.tool.hollow}} włącz {{ui:shell.floorOwn}} i ustaw {{ui:shell.floorThickness}}, na przykład 4 mm pod ściankami o grubości 2 mm. Jeśli bryła jest już wydrążona, zaznacz ją i otwórz {{ui:faceTool.title}} w grupie {{ui:editor.section.mirrorPattern}}, kliknij wnętrze dna, wybierz {{ui:faceTool.direction.out}}, zostaw {{ui:faceTool.inset}} na 0 i ustaw {{ui:faceTool.depth}} na dodatkową grubość, na przykład 2 mm dla dna o grubości 4 mm pod ściankami o grubości 2 mm. Potem kliknij {{ui:faceTool.apply}}. Wymiary zewnętrzne pozostają bez zmian.

Więcej: [Wypychanie ściany na zewnątrz lub do środka](chapter:select-and-arrange#wypychanie-sciany-na-zewnatrz-lub-do-srodka)

### Jak zrobić wkład z przegródkami do szuflady?

Dodaj pudełko nieco mniejsze niż wnętrze szuflady, kliknij {{ui:editor.tool.hollow}} i zostaw otwartą tylko ściankę {{ui:shell.side.top}}. Rozwiń {{ui:shell.extras}} i włącz {{ui:shell.dividers}}: w trybie {{ui:shell.dividersGrid}} ustawiasz, ile przegród idzie w poprzek i wzdłuż, w trybie {{ui:shell.dividersManual}} sam ustawiasz każdą ściankę, więc przegródki mogą mieć różne rozmiary. Potem kliknij {{ui:shell.apply}}. Aby później zmienić przegrody, ponownie otwórz {{ui:editor.tool.hollow}} na tym pudełku.

Jeśli zaczynasz od pudełka zewnętrznego, zaznacz {{ui:shell.insert}}: przegrody stają się osobną tacką, która mieści się w środku. Szuflada z otwartym bokiem dostaje tylko luźną tackę bez przegród, dlatego do dzielonej szuflady wydrukuj wkład jako osobną część i włóż go do środka.

Więcej: [Drążenie brył](chapter:edges-and-hollowing#drazenie-bryl)

### Dlaczego kopie szyku kołowego leżą tak daleko od siebie?

Szyk kołowy obraca kopie wokół środka, a odległość elementu od tego środka to promień. Jeśli nie ustawisz punktu obrotu, środkiem jest środek płyty. Element stojący z dala od środka dostaje więc duży okrąg. Dla ciasnego pierścienia ustaw {{ui:array.centerX}} i {{ui:array.centerY}} w szyku na punkt obok elementu, oddalony od niego o tyle, ile ma wynosić promień pierścienia, albo przed otwarciem szyku kliknij ścianę w pobliżu tego punktu narzędziem {{ui:editor.tool.rotationPivot}}.

Więcej: [Szyki: rząd i okrąg](chapter:select-and-arrange#szyki-rzad-i-okrag)

### Jak podzielić element na więcej niż dwie części?

Zaznacz element, otwórz {{ui:split.title}}, zostań przy {{ui:split.modeSplit}} i ustaw {{ui:split.pieces}} na liczbę od 2 do 10. Wszystkie cięcia powstaną naraz w równych odstępach, a każde otrzyma ustawione łączniki. Jeśli element jest za duży dla twojej drukarki, wybierz zamiast tego {{ui:split.modeFit}}: tnie naraz w X, Y i Z na możliwie najmniej części mieszczących się na płycie.

Przy więcej niż dwóch częściach nie można ustawić każdego cięcia ręcznie. Aby wykonać cięcia we własnych miejscach, zostaw {{ui:split.pieces}} na 2 i podziel, a następnie zaznacz część, którą chcesz rozciąć dalej, i podziel ją w kolejnym miejscu.

Więcej: [Dzielenie](chapter:solids-and-holes#dzielenie)

### Jak podzielić tylko część modelu, na przykład ściany domu bez dachu?

{{ui:split.title}} tnie tylko to, co jest zaznaczone, a płaszczyzna zawsze przechodzi przez całość. Jeśli dach jest osobnym obiektem, zaznacz same ściany i je podziel; dach pozostanie w całości. Jeśli oba są w grupie, najpierw kliknij {{ui:editor.tool.ungroup}}.

Jeśli dom jest jedną bryłą, najpierw odetnij dach: ustaw {{ui:split.orientation}} na **Z**, przesuń płaszczyznę tuż pod dach i podziel. Potem zaznacz tylko dolną część i podziel ją tam, gdzie chcesz. Aby wykonać drugie cięcie w poprzek pierwszego, zaznacz obie połowy.

Aby ciąć tylko w jednym miejscu, na przykład odciąć figurce palec, użyj kształtu {{ui:shape.box}} jako narzędzia tnącego. Dodaj go, ustaw jako {{ui:inspector.hole}}, a potem umieść i obróć tak, by zakrywał wszystko poza cięciem i nic więcej: jego ściana jest płaszczyzną cięcia. Zaznacz model i {{ui:shape.box}} i kliknij {{ui:editor.tool.group}}. Aby zachować odcięty kawałek jako osobną część, zostaw {{ui:shape.box}} jako {{ui:inspector.solid}}, zaznacz oba, kliknij {{ui:editor.tool.cutOut}} z modelem jako {{ui:cutOut.host}}, włącz {{ui:cutOut.keepBoth}} i ustaw {{ui:cutOut.clearance}} na 0.

Więcej: [Dzielenie](chapter:solids-and-holes#dzielenie)

### Jak wybrać, która połowa po podziale dostanie kołki?

Przy {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} i {{ui:split.connectors.snaps}} kołki, kołnierz, pióro lub żeberka zawsze znajdują się na połowie za strzałką płaszczyzny cięcia (połowie minus), a otwory, wycięcie, wpust lub szczelina w połowie, na którą wskazuje strzałka (połowie plus). Kliknij {{ui:split.swapSides}} w oknie {{ui:split.title}}, aby obrócić płaszczyznę o 180° w miejscu — połowy zamienią się rolami bez przesuwania cięcia. Jaskółczy ogon sam je zamienia przy cięciu, w którym połowa z minusem ma miejsce na więcej jego rowków niż połowa z plusem, jak w części pogrubionej tylko po jednej stronie cięcia; dzięki temu każde cięcie zachowuje swoje wpusty.

Więcej: [Dzielenie](chapter:solids-and-holes#dzielenie)

### Jak zrobić lejek lub pusty stożek?

Weź {{ui:shape.loft}} z biblioteki kształtów (w {{ui:library.section.vessels}}). Ustaw oba kontury na {{ui:loft.round}}, nadaj dołowi i górze własną szerokość i długość (twoje dwie średnice), ustaw wysokość i {{ui:prop.loftWall}}, na przykład 3 mm: bryła stanie się rurą otwartą z obu stron. {{ui:prop.loftTopWall}} nadaje górze własną ściankę, przesunięcie i pochylenie góry odchylają ją na bok, jak przy dzióbku do nalewania, a {{ui:prop.loftSegments}} określa, jak okrągły będzie kształt.

Więcej: [Przejście profili](chapter:threads-and-mechanics#przejscie-profili)

### Jak uzyskać wzór Woronoja na dowolnej bryle?

Zaznacz bryłę, kliknij {{ui:editor.tool.hollow}}, pozostaw kierunek {{ui:shell.direction.inward}} i włącz {{ui:shell.openWall}}: komórki Woronoja zostaną wycięte przez całą ściankę. {{ui:shell.openWallCell}} i {{ui:shell.openWallWeb}} określają, jak drobny jest wzór. Jeśli komórek nie da się wyciąć, na przykład w małej lub płaskiej bryle, zmniejsz je. {{ui:shape.vase}} i otwierane {{ui:shape.egg}} mają ten sam przełącznik we własnych ustawieniach.

Jeśli wzór ma leżeć tylko na powierzchni, użyj {{ui:inspector.surfaceTexture}} ze wzorem {{ui:surfaceTexture.cells}}. Do płaskiej płytki z komórkami użyj {{ui:shape.patties}} ze wzorem {{ui:patties.pattern.cells}}; gdy {{ui:prop.pattiesMode}} to {{ui:patties.mode.pieces}}, a całość ustawisz jako {{ui:inspector.hole}}, po zgrupowaniu wytną one komórki w innej bryle.

Więcej: [Drążenie brył](chapter:edges-and-hollowing#drazenie-bryl)

### Jak uzyskać wzór Woronoja na otwieranym jajku?

Dodaj {{ui:shape.egg}}, w {{ui:prop.eggParts}} wybierz połówki na zawiasie, skręcane, wsuwane, na zatrzask lub rozbite, a następnie włącz {{ui:shell.openWall}} bezpośrednio w ustawieniach jajka — narzędzie {{ui:editor.tool.hollow}} nie jest potrzebne, bo połówki są już puste w środku. Pierścień łączenia, złącze, zawiasy, uchwyt, płaskie dno i otwór na sznurek pozostają pełne, a {{ui:shell.openWallSupportFree}} zapewnia druk bez podpór.

Więcej: [Jajko](chapter:shapes#jajko)

### Jak zmienić tekst po owinięciu go wokół walca?

Owijanie zamienia tekst w siatkę: jego ustawienia tekstu znikają i nie można go już edytować. Cofnij owijanie przyciskiem {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), zmień płaski tekst i owiń go ponownie z tą samą średnicą; widok historii pozwala sięgnąć dalej wstecz. Dla pewności zduplikuj płaski tekst przed owinięciem i ukryj kopię: zawsze będzie można do niego wrócić.

Więcej: [Owijanie wokół walca](chapter:shapes#owijanie-wokol-walca)

### Nie mogę znaleźć jednej części. Gdzie ona jest?

Prawdopodobnie leży daleko obok płyty. Otwórz listę obiektów ({{ui:editor.tool.showOutliner}} lub [[Ctrl]]+[[Shift]]+[[O]]), kliknij część i naciśnij [[F]]: widok przejdzie do niej, bez względu na odległość. Aby przenieść ją z powrotem na płytę, w jej ustawieniach w sekcji {{ui:inspector.position}} wpisz 0 w polach {{ui:prop.positionX}} i {{ui:prop.positionY}}. Jeśli oko obok nazwy jest przekreślone, część jest tylko ukryta; kliknięcie oka pokaże ją ponownie.

Więcej: [Lista obiektów](chapter:select-and-arrange#the-object-list)

### Jak wpisać jednostkę lub procent w polu wymiaru?

Każde pole długości rozpoznaje jednostkę po liczbie (`mm`, `cm`, `m`, `in` lub `"`, `ft` lub `'`, `stud`) i przelicza ją na jednostkę pola — także ułamki calowe (`1 5/8 in`), kilka jednostek (`1 ft 2 in`) i sumy (`1 in + 3 mm`). W polach szerokości, długości, wysokości i średnicy procent odnosi się do bieżącej wartości: `50%` dzieli ją na pół, `110%` dodaje jedną dziesiątą, działa też `(40+10)%`. Suma ze znakiem procenta, jak `10+10%`, jest pomijana, bo mogłaby oznaczać 10,1 albo 11 — wpisz zamiast tego `110%` lub `10*1.1`.

Więcej: [Kształty](chapter:shapes#ustawienia-ksztaltu)

### Jak położyć tekst lub część na innej części?

Zaznacz ją i naciśnij [[C]] albo kliknij ją prawym przyciskiem i wybierz {{ui:contextMenu.carry}}. Podąża wtedy za wskaźnikiem myszy i kładzie się na ścianie pod nim, także na dnie pudełka lub na skośnej, jak Cruise w Tinkercadzie. Kliknięcie ją odkłada, a [[Esc]] zostawia tam, gdzie była. {{ui:editor.tool.layFlat}} robi coś innego: obraca część tak, by kliknięta ściana leżała na płaszczyźnie roboczej.

Więcej: [Kładzenie płasko na ścianie](chapter:select-and-arrange#kladzenie-plasko-na-scianie)

### Jak wpuścić tekst równo w inną część?

Ustaw tekst tak, aby sięgał w głąb części tak głęboko, jak ma być wpuszczony, a jego górna powierzchnia leżała równo z powierzchnią. Zaznacz tekst i część, kliknij {{ui:editor.tool.cutOut}}, zostaw {{ui:cutOut.clearance}} na 0 i kliknij {{ui:cutOut.apply}}: część dostaje kieszeń w kształcie liter, a tekst zostaje w niej równo z powierzchnią jako osobna bryła, której możesz nadać inny kolor albo wydrukować z innego filamentu. Logo lub dowolna inna bryła pełna działa tak samo.

Więcej: [Wycinanie jednej bryły z drugiej](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Czy jest lista wszystkich kształtów i ich ustawień?

Tak. [Katalog kształtów (PDF)](https://layerling.com/downloads/layerling-shapes-pl.pdf) zawiera każdy kształt z biblioteki ze wszystkimi ustawieniami: wartością początkową, zakresem i działaniem. Powstaje od nowa przy każdym wydaniu.

Więcej: [Wszystkie kształty na jednym arkuszu](chapter:shapes#wszystkie-ksztalty-na-jednym-arkuszu)

### Jak zagłębić logo w części na zadaną głębokość?

Ustaw logo, na przykład szkic albo zaimportowany plik SVG, przed ścianką, w którą ma wejść, na przykład nad pokrywką; nie muszą się stykać. Zaznacz najpierw logo, potem część i kliknij {{ui:editor.tool.punch}}. Wybierz {{ui:punch.depthLimit}}, ustaw {{ui:punch.depth}}, na przykład 1 mm, i kliknij {{ui:punch.apply}}: część dostaje kieszeń z płaskim dnem w kształcie logo. Logo zostaje na miejscu; usuń je lub ukryj, jeśli nie jest już potrzebne. Jeśli w kieszeni ma leżeć wkładka w drugim kolorze, ustaw {{ui:punch.clearance}}, aby się zmieściła.

Więcej: [Wykrawanie zarysu przez bryłę](chapter:solids-and-holes#wykrawanie-zarysu-przez-bryle)

### Jak zbudować kadłub statku lub samolotu z jego przekrojów poprzecznych?

Narysuj każdy przekrój poprzeczny (wręgę) jako osobny szkic albo zaimportuj go jako SVG, każdy z jednym zarysem. Ułóż je płasko jeden nad drugim, każdy na wysokości, na której wypada wzdłuż kadłuba, zaznacz wszystkie, do dwunastu, i kliknij {{ui:editor.tool.loftSketches}}. Opcja {{ui:inspector.loftSmooth}} w ustawieniach poprowadzi ścianki jedną krzywą przez wszystkie przekroje. Potem obróć gotową bryłę, aby położyć kadłub. Jeśli później zechcesz zmienić któryś przekrój, otwórz bryłę za pomocą {{ui:group.edit}}.

Więcej: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#czesc-wspolna)

### Jak zrobić puzzle z obrazka?

Połóż obrazek jako obraz referencyjny na płaskiej płytce i kliknij {{ui:referenceImage.paint}} na jego karcie. Potem zaznacz płytkę i kliknij {{ui:editor.tool.jigsaw}}. Kolory zostają na elementach; dla kilku kolorów eksportuj jako 3MF.

Więcej: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Czy mogę wydrukować bibliotekę kształtów?

Tak. Sekcja [Wszystkie kształty na jednym arkuszu](chapter:shapes#wszystkie-ksztalty-na-jednym-arkuszu) pokazuje wszystkie kształty z biblioteki w ich działach, wraz z obrazkiem i nazwą. Przycisk nad nią drukuje samo zestawienie albo zapisuje je jako PDF, z linią pod każdym kształtem na własne notatki.

Więcej: [Wszystkie kształty na jednym arkuszu](chapter:shapes#wszystkie-ksztalty-na-jednym-arkuszu)

### Jak sprawić, by dwie skręcane części pokrywały się po dokręceniu?

Ustaw obie części na płaszczyźnie roboczej dokładnie tak, jak mają siedzieć po dokręceniu, ze znakami w jednej linii i stykającymi się czołami. Zaznacz obie części i uruchom {{ui:inspector.matchThreads}} z panelu właściwości, menu kontekstowego lub wyszukiwarki poleceń: layerling dostosuje {{ui:prop.threadStartAngle}} jednego gwintu tak, aby nośne boki zwojów stykały się po skasowaniu luzu. Po krótkim wydruku próbnym skoryguj {{ui:prop.threadStartAngle}} o pozostałe stopnie, jeśli wydrukowane powierzchnie lub stopa słonia lekko przesuną opór.

Więcej: [Gwinty do druku 3D](chapter:threads-and-mechanics#gwinty-do-druku-3d)

## Druk i eksport

### STL, 3MF, OBJ czy STEP: co wybrać?

Dla drukarki 3MF albo STL. 3MF zachowuje każdą bryłę jako część z nazwą i kolorem; STL to jedna siatka w jednym kolorze. OBJ też przenosi kolory. STEP jest dla innych programów CAD: zawiera dokładną geometrię z zaokrągleniami i fazkami.

Więcej: [Eksport](chapter:files-and-saving#eksport)

### Dlaczego mój STL jest dziesięć razy za duży lub za mały?

Plik STL nie zawiera jednostki, tylko same liczby. layerling zapisuje je w milimetrach. Program, który odczytuje je jako centymetry, pokazuje model dziesięć razy za duży. Wybierz tam milimetry przy imporcie albo wyeksportuj 3MF, który podaje swoją jednostkę. Jeśli 3MF też jest za duży, sprawdź jednostkę w layerlingu: przy {{ui:scale.centimeters}} w {{ui:workspace.title}} liczba 10 oznacza 100 mm. Jeśli program odczytuje liczby jako cale, model wygląda na 25,4 razy za duży: część o wysokości 3,5 cala (88,9 mm) wchodzi jako około 90 cali. Wybierz tam również milimetry.

Więcej: [Eksport](chapter:files-and-saving#eksport)

### Moje 3MF otwiera się w slicerze na jednej płycie. Jak dostać osobną płytę dla każdej części?

3MF z layerlinga nie niesie własnych płyt: Bambu Studio i OrcaSlicer czytają płyty z 3MF tylko razem z ustawieniami projektu, a te zastąpiłyby twoje profile drukarki, filamentu i procesu, dlatego eksport je pomija. Po otwarciu pliku naciśnij w slicerze **Arrange** (A): części zajmujące większość stołu trafią po jednej na płytę. Albo wybierz przy eksporcie w {{ui:export.plates}} opcję {{ui:export.platesEach}}: dostaniesz ZIP z jednym 3MF na płytę albo, z {{ui:export.saveToShared}}, pojedyncze pliki w folderze na serwerze.

Więcej: [Eksport](chapter:files-and-saving#eksport)

### Czy mogę zaprojektować coś większego niż stół mojej drukarki?

Tak: w oknie {{ui:workspace.title}}, w części {{ui:workspace.workplane}}, lista {{ui:workspace.size}} sięga 2000 × 2000 mm, a w polach {{ui:workspace.width}} i {{ui:workspace.length}} możesz wpisać do 5000 mm. Aby to wydrukować, najpierw utwórz kopię poleceniem {{ui:dashboard.openCopy}} w menu projektu na stronie startowej, bo następne kroki rozsuwają części. W kopii wybierz w tym samym miejscu, w polu {{ui:workspace.printer}}, swoją drukarkę: każdy stół roboczy ma wtedy rozmiar jej stołu. Zaznacz część, która jest za duża, i potnij ją w trybie {{ui:split.modeFit}} narzędzia {{ui:editor.tool.split}}. Potem, gdy nic nie jest zaznaczone, kliknij {{ui:editor.tool.buildPlates}}, a na pasku {{ui:plates.arrange}}; co nie mieści się na stole, zostaje na miejscu, a [[D]] opuszcza zaznaczone części wiszące w powietrzu.

Więcej: [Stoły robocze](chapter:view-and-workplane#stoly-robocze)

### Jak przenieść moje kolory do slicera?

Wyeksportuj 3MF. Każda bryła zachowuje swój kolor, a bryła pomalowana w kilku kolorach ma te kolory na swoich powierzchniach. Bambu Studio i OrcaSlicer pytają przy otwieraniu, jak przypisać kolory do Twoich filamentów. Każda bryła trafia do slicera z filamentem swojego koloru, który możesz tam zmienić; bryła w kilku kolorach ma też ściany pomalowane ich filamentami, dzięki czemu te kolory przejmują także OrcaSlicer i slicery na nim oparte. Okno eksportu pokazuje kolory w sekcji {{ui:export.colors.title}}, ponumerowane w kolejności, w jakiej slicer zrobi z nich filamenty 1, 2, 3 …: jeśli na wydruku kolory wyjdą zamienione, sprawdź, jaki filament dostał każdy numer. Dwa prawie takie same kolory to nadal dwa filamenty; {{ui:export.colors.merge}} łączy je w jeden.
Dowolne dwa inne połączysz w {{ui:export.colors.combine}}: wybierz kolor, który znika, i ten, którym się stanie. Tak znika też kolor zamalowany prawie wszędzie, którego ostatnie okruchy i tak stawały się osobnym filamentem.
Importujesz 3MF do projektu Bambu Studio, który jest już otwarty? Wtedy Bambu Studio zachowuje filamenty projektu i maluje pomalowane ściany numerami z pliku: róż, który w pliku jest filamentem 2, trafia na filament 2 projektu. Dlatego w oknie eksportu wybierz dla każdego koloru numer filamentu, na którym jest w twojej drukarce. Projekt zapamiętuje te numery; numer, którego nie ma żaden kolor, staje się w pliku nieużywanym filamentem, a {{ui:export.colors.renumber}} przywraca kolory do ich kolejności.

Jeśli twój slicer, na przykład Creality Print, nie przejmuje kolorów osobnych brył, zaznacz wszystkie części, kliknij {{ui:editor.tool.group}}, włącz {{ui:inspector.multicolor}} ([[Shift+M]]) i wyeksportuj ponownie do 3MF. Jeśli płaskie warstwy kolorów leżą jedna na drugiej, lepiej zostaw je jako osobne bryły lub pakiet: w grupie kolor może w slicerze przenikać do warstw poniżej. STL nigdy nie przechowuje kolorów; PrusaSlicer 2.9 odczytuje pomalowane kolory 3MF (do 15), natomiast Cura ignoruje kolory 3MF i wymaga zmiany filamentu na wysokości warstwy lub osobnych plików dla każdego koloru.

Więcej: [Malowanie w wielu kolorach](chapter:shapes#malowanie-w-wielu-kolorach)

### Jak wydrukować dwa materiały, na przykład TPU i PETG, żeby trzymały się razem?

Włącz w slicerze **beam interlocking** (zazębianie belkami): tam, gdzie stykają się oba filamenty, drukuje belki jednego w drugim i co kilka warstw zmienia ich kierunek. Mają to OrcaSlicer, Bambu Studio i PrusaSlicer 2.9; domyślnie jest wyłączone. Z layerlinga potrzebne są dwie bryły stykające się bez szczeliny: podziel część narzędziem {{ui:editor.tool.split}}, z ustawieniem {{ui:split.connectors}} na {{ui:split.connectors.none}}, nadaj każdej połowie własny kolor i wyeksportuj 3MF. W slicerze zostaw obie jako części jednego obiektu. Jeśli ma je trzymać także sam model, wybierz zamiast tego {{ui:split.connectors.dovetail}}, ustaw {{ui:split.connectorClearance}} na 0 i wyłącz {{ui:split.dovetailChamfers}}. Najpierw wydrukuj małą próbkę, bo nie każda para materiałów trzyma się równie dobrze.

Więcej: [Dzielenie](chapter:solids-and-holes#dzielenie)

### Moje części nie pasują do siebie. Ile luzu potrzebują?

Zwykle od 0,2 do 0,4 mm, zależnie od drukarki. Mierzy to test pasowania: wydrukuj małą płytkę z siedmioma otworami, znajdź najciaśniejszy otwór, w którym trzpień jeszcze się obraca, i wpisz tę wartość jako luz swojej drukarki. Nowe pokrywki, jaskółcze ogony i gwinty zaczynają wtedy od niej. Jeśli części w projekcie już wchodzą w siebie, kliknij parę na liście {{ui:editor.tool.clearance}}, a potem {{ui:fitPiece.make}}: powstanie tylko miejsce, które ma pasować, jako dwa małe kawałki do wydrukowania najpierw.

Więcej: [Luz twojej drukarki: test pasowania](chapter:printing#luz-twojej-drukarki-test-pasowania)

### Moje klocki trzymają za mocno albo za luźno. Jak znaleźć właściwe pasowanie?

Zaznacz klocek i kliknij {{ui:workspace.fitTestMake}} w jego ustawieniach. Na płycie pojawi się dwanaście małych klocków, każdy z innym pasowaniem i jego liczbą z przodu. Wydrukuj je i wypróbuj na klockach, które masz. Wpisz liczbę tego, który trzyma najlepiej, w polu {{ui:brick.play}} dowolnego klocka i kliknij {{ui:brick.playForAll}}: wszystkie klocki w projekcie dostaną to pasowanie, a nowe będą od niego zaczynać. Zablokowane klocki i klocki w grupach zachowują swoje. Jeśli od spodu lepiej trzyma inna liczba, włącz {{ui:brick.playUnderOwn}} i wpisz ją w polu {{ui:brick.playTubes}} / {{ui:brick.playPins}}. Jeśli klocki odczepiają się tam, gdzie na wypustkach opiera się tylko ich krawędź, zwiększ {{ui:brick.wall}}.

Więcej: [Klocki](chapter:shapes#klocki)

### Śruba pasuje do wydrukowanej nakrętki, ale nie do otworu gwintowanego. Dlaczego?

{{ui:thread.bore}} jest nacinany tak samo jak {{ui:thread.nut}}, ale ma własne ustawienia i nie przejmuje ustawień nakrętki. Najprościej: zduplikuj pasującą nakrętkę, ustaw {{ui:inspector.threadRole}} na {{ui:thread.bore}}, dzięki czemu {{ui:prop.clearance}} i luz osiowy zostają, i ustaw długość. Następnie użyj {{ui:editor.tool.ungroup}} na części, wymień stary gwint na ten i ponownie {{ui:editor.tool.group}}. Gwint przez grubą część jest dłuższy niż w nakrętce i obraca się ciężej; jeśli nadal się zacina, dodaj 0,1 mm do {{ui:prop.clearance}}.

Więcej: [Gwinty do druku 3D](chapter:threads-and-mechanics#gwinty-do-druku-3d)

### Czy mogę sprawdzić ruchome części przed drukiem?

layerling nie symuluje ruchu, przegubów ani przepływu, ale możesz sprawdzać części położenie po położeniu. {{ui:editor.tool.clearance}} pokazuje dla każdej pary, czy części nachodzą na siebie, stykają się lub są zbyt ciasno. W przypadku części, która się obraca, ustaw punkt obrotu na osi za pomocą {{ui:editor.tool.rotationPivot}}, wpisz kąt w sekcji {{ui:inspector.rotation}} i sprawdź ponownie. W ten sposób znajdziesz kolizje tylko w położeniach, które wypróbujesz.

Więcej: [Sprawdzanie luzu](chapter:measuring-and-notes#sprawdzanie-luzu), [Obracanie i ustawianie punktu obrotu](chapter:select-and-arrange#obracanie-i-ustawianie-punktu-obrotu)

### Jak przed drukiem sprawdzić, czy pokrywka pasuje na swoje pudełko?

Zaznacz pokrywkę albo jej pudełko i kliknij {{ui:editor.tool.clearance}}. Pokrywka utworzona narzędziem {{ui:editor.tool.lid}} dostaje własny wiersz, nawet gdy leży obok pudełka: kontrola nakłada ją w myślach zamkniętą na pudełko i pokazuje najwęższą szczelinę z boku. Jeśli pokrywka nie wchodzi, na czerwono widać to, co przeszkadza. Jeśli szczelina jest za ciasna, utwórz pokrywkę ponownie z większą wartością {{ui:lid.gap}}. Pokrywki zakręcane, bagnetowe, wsuwane, z zawiasem, z zamkami, z paskiem oraz podzielone widnieją na liście jako {{ui:clearance.kind.unchecked}}; dla nich wydrukuj małą parę próbną.

Więcej: [Sprawdzanie luzu](chapter:measuring-and-notes#sprawdzanie-luzu)


### Jak zmienić pokrywkę po tym, jak pudełko zostało już zmienione?

Zaznacz pudełko lub grupę, w której się znajduje, i otwórz ponownie {{ui:editor.tool.lid}}: panel zacznie od ustawień tej pokrywki. Zmień to, co chcesz, na przykład {{ui:lid.slideSide}}, i naciśnij {{ui:lid.apply}}: pokrywka zostanie zmieniona na swoim miejscu, otwory i inne części pozostaną, a druga pokrywka nie powstanie. Tylko jeśli rozgrupujesz samą grupę pudełka, pokrywka powstanie jako nowa.

Więcej: [Pokrywka do otwartej bryły](chapter:edges-and-hollowing#pokrywka-do-otwartej-bryly)

### Zawiasy i zatrzaski pokrywy: który wybrać?

Wśród zawiasów pod {{ui:lid.hingeStyle}} najszerzej otwiera się {{ui:lid.hingeStyle.outside}} i obsługuje bezsworzniowe klipsy {{ui:lid.hingeSnap}} oraz dzielone pokrywy, {{ui:lid.hingeStyle.flush}} chowa przeguby w ściance (otwarcie ok. 140°), a {{ui:lid.hingeStyle.pivot}} obraca wpuszczaną pokrywę na bocznych sworzniach (ok. 95°). W małym pudełku {{ui:lid.hingeDots}} obywa się bez sworznia, który mógłby się złamać: dwie wypustki zatrzaskują się w pokrywce. Wśród zamknięć pod {{ui:lid.latchStyle}} najmocniej dociska {{ui:lid.latchStyle.draw}} (najlepsze do {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} drukuje się na pokrywie bez luźnych elementów, a klipsy także drukują się w miejscu z {{ui:lid.latchInPlace}}. Jeśli drukujesz z PLA i często otwierasz pudełko, wybierz {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} lub {{ui:lid.latchStyle.hook}}, które trzymają bez zginania plastiku.

Więcej: [Pokrywka do otwartej bryły](chapter:edges-and-hollowing#pokrywka-do-otwartej-bryly)

### Dlaczego layerling mówi, że część nie mieści się w drukarce?

Część wystaje poza krawędź płyty albo jest wyższa, niż potrafi wydrukować wybrana drukarka. To tylko wskazówka i można ją zamknąć. Wybierz swoją drukarkę w ustawieniach albo przetnij zbyt dużą część za pomocą {{ui:editor.tool.split}}. Jeśli nie chcesz komunikatu, kliknij w nim {{ui:status.bedOverhangOff}}.

Więcej: [Gdy coś się nie mieści](chapter:printing#gdy-cos-sie-nie-miesci)

### Jak dopasować i podzielić płytę bazową Gridfinity do szuflady i drukarki?

Wybierz swoją drukarkę w {{ui:workspace.title}}, włącz {{ui:prop.gridfinityLargePlate}} (do 16 × 16 jednostek) i wpisz wewnętrzne wymiary szuflady w {{ui:prop.gridfinityDrawerWidth}} oraz {{ui:prop.gridfinityDrawerDepth}}: layerling wypełni ją pełnymi jednostkami 42 mm i litym marginesem minus 0,5 mm luzu. Następnie kliknij {{ui:inspector.gridfinitySplit}}, aby pociąć płytę wzdłuż linii komórek na jak najmniej części mieszczących się na stole, łączonych klinami {{ui:prop.gridfinitySwallowtail}}, klipsami {{ui:prop.gridfinityClipNotches}} lub zaczepami {{ui:prop.gridfinityPuzzle}} bez luźnych części. Zaznacz {{ui:inspector.gridfinitySplitOwnPlates}}, aby umieścić każdą część na osobnej płycie roboczej, oraz {{ui:inspector.gridfinitySplitStaggered}} lub {{ui:inspector.gridfinitySplitStrips}}, gdy są dostępne.

Więcej: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Dlaczego otwory w boku wydruku zwisają u góry?

Poziomy otwór trzeba u góry przerzucić mostem i właśnie tam filament zwisa. Otwór z czubkiem u góry tego unika, bo każda warstwa leży na tej poniżej. Dla pojedynczego otworu dodaj kształt {{ui:shape.teardrop}}, zrób z niego otwór i zgrupuj z częścią. Dla wielu otworów otwórz {{ui:holePattern.title}} i w {{ui:holePattern.form}} wybierz {{ui:holePattern.form.teardrop}}.

Więcej: [Otwór łezkowy](chapter:threads-and-mechanics#otwor-lezkowy)

### Jak wzmocnić cienki trzpień albo otwór na śrubę?

Cienki trzpień często odłamuje się w miejscu, gdzie styka się z częścią, ponieważ ścianki slicera tam się kończą i dalej idzie tylko wypełnienie. Pomagają bardzo wąskie szczeliny wewnątrz części: slicer układa wokół nich dodatkowe ścianki, a z zewnątrz nic nie widać. Dla trzpienia dodaj dwa kształty {{ui:shape.box}} o grubości 0,3 mm, skrzyżuj je w środku trzpienia i pozwól im sięgać około 10 mm w górę w głąb trzpienia i tyle samo w dół w głąb części. Zmień oba na otwory i zgrupuj je z trzpieniem oraz częścią. Wokół otworu na śrubę umieść {{ui:shape.tube}} ze ścianką 0,3 mm, zmień na otwór i również zgrupuj. Zostaw około 0,8 mm materiału między szczeliną a zewnętrzną stroną lub otworem na śrubę, czyli dwie ścieżki z dyszy 0,4 mm. Szczeliny muszą pozostać zamknięte w środku: zakończ je co najmniej 1 mm przed każdą ścianą, ponieważ rura przechodząca na wylot wytnie z części luźną tuleję. To, jak szeroka musi być szczelina, zależy od slicera i dyszy, więc najpierw sprawdź podgląd warstw. Jeśli nie pojawią się tam dodatkowe ścianki, poszerz nieco szczeliny.

Więcej: [Grupowanie](chapter:solids-and-holes#grupowanie)

### Dlaczego narzędzie form ostrzega przed podcięciami i co mogę zrobić?

Podcięcie to miejsce, w którym model jest szerszy powyżej linii podziału niż poniżej, więc sztywny odlew nie wyjdzie ze sztywnej formy. {{ui:editor.tool.mold}} zaznacza podcięcia na czerwono, a {{ui:mold.direction.auto}} wybiera kierunek otwierania z najmniejszym podcięciem (można też swobodnie pochylić kierunek przez {{ui:mold.direction.free}}). Jeśli {{ui:mold.kind.twoPart}} nadal się klinuje, przesuń {{ui:mold.parting}} w najszersze miejsce, obróć model, przełącz na {{ui:mold.pieces.four}} przy wgłębieniach ze wszystkich stron lub wybierz elastyczną formę silikonową ({{ui:mold.kind.box}} albo {{ui:mold.kind.skin}}).

Więcej: [Formy i matryce](chapter:edges-and-hollowing#formy-i-matryce)

## O layerlingu

### Jak powstaje layerling i ile kosztuje?

layerling jest rozwijany na pełny etat, codziennie, razem z agentami AI. Jeden agent buduje zmianę, inni agenci oglądają ją niezależnie, szukają błędów i ją testują, a potem wraca do pierwszego, żeby ją poprawił. Tak toczy się to tam i z powrotem przez wiele rund, a każda runda trwa długo, bo każdy krok jest porządnie sprawdzany, zanim cokolwiek wyjdzie na zewnątrz. Moduły, które inni wnieśli do layerlinga, przechodzą dokładnie te same kontrole, tak samo jak zgłoszenia i pull requesty od użytkowników: nad wszystkim pracuje AI.

layerling jest darmowy, nie wymaga konta i takim pozostanie. Jego tworzenie darmowe nie jest: agenci AI, którzy za nim stoją, kosztują co miesiąc dużo pieniędzy, a layerling to praca na pełny etat, która musi też zapewniać utrzymanie. [Drobna wpłata](support:) pomaga to wszystko pokryć: pracę AI, serwer i czas dewelopera.

Więcej: [Własna instalacja](chapter:offline-and-install#wlasna-instalacja)

### Czy layerling jest darmowy i czy mogę sprzedawać to, co w nim zaprojektuję?

layerling to wolne oprogramowanie na licencji AGPL-3.0, bez konta. Licencja dotyczy programu: kto zmienia layerling i udostępnia go innym przez sieć, musi udostępnić też kod źródłowy. Dla modeli, które tworzysz, nie stawia żadnych warunków. Czcionki i modele, które importujesz, zachowują własne licencje.

Jeśli chcesz wesprzeć projekt, [drobna wpłata](support:) pomaga pokryć koszty serwera i rozwoju. Jest dobrowolna i nic w layerlingu od niej nie zależy.

Więcej: [Własna instalacja](chapter:offline-and-install#wlasna-instalacja)

### Czy mogę używać layerlinga z klasą szkolną?

Tak. Na layerling.com lub po zainstalowaniu jako aplikacja offline klasa zaczyna pracę bez kont i bez logowania; {{ui:workspace.simpleMode}} (`?mode=simple`) zawęża pasek narzędzi dla młodszych uczniów, {{ui:workspace.classicLook}} odwzorowuje siatkę i oświetlenie Tinkercada, a startowe pliki `.lyl` mogą zawierać prowadzące krok po kroku [notatki](chapter:measuring-and-notes#notes) oraz [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). Jeśli hostujesz layerling samodzielnie w sieci szkolnej lub na serwerze w chmurze, `LAYERLING_SHARED_PROJECTS_DIR` z `LAYERLING_NEW_DESIGNS_ON_SERVER=always` trzyma wszystkie projekty na serwerze, uczniowie mogą otwierać szablony przez {{ui:dashboard.openCopy}}, a `LAYERLING_USER_HEADER` za Basic Auth lub szkolnym SSO izoluje każdego ucznia w katalogu `.users/<user>/` na serwerze.
Dzięki `LAYERLING_TEACHERS` wymienieni tam nauczyciele widzą dodatkowo folder {{ui:shared.studentsFolder}} i otwierają projekt każdego ucznia jako kopię, bez zmiany pliku ucznia.

Więcej: [layerling w szkołach i na zajęciach](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### Jak zgłosić błąd albo o coś poprosić?

{{ui:editor.bugReport}} w stopce zapisuje plik ZIP z projektem i krótkim tekstem o wersji, adresie strony i przeglądarce; nie ma w nim nic osobistego, poza adresem strony, jeśli korzystasz z własnej kopii. Dołącz go na forum albo w dyskusjach na GitHubie. Pytania i życzenia są mile widziane w obu miejscach.

Więcej: [Zgłaszanie błędu](chapter:files-and-saving#zglaszanie-bledu) i [Pomoc i opinie](chapter:offline-and-install#pomoc-i-opinie)

### Skąd mogę pobrać logo layerling?

Sygnet, logotyp na jasne i ciemne tło oraz ikonę aplikacji znajdziesz na [stronie z logo](/logos.html?lang=pl) jako SVG, przezroczyste PNG i w jednym archiwum ZIP. Możesz ich swobodnie używać w filmach, poradnikach, artykułach i wpisach na forach o layerling. Na tej samej stronie są też banery profilowe, na przykład na MakerWorld, oraz odznaki „Made in layerling.com” do rogu zdjęć modeli.

Więcej: [Pomoc i opinie](chapter:offline-and-install#pomoc-i-opinie)
