---
title: Budowanie z AI (MCP)
summary: Jak asystent AI, taki jak Antigravity, Claude albo Codex, tworzy i zmienia kształty, grupuje je i robi zdjęcia widoku w Twoim otwartym edytorze.
---

layerling ma wbudowany serwer MCP. MCP to standard, przez który asystent AI może używać narzędzi w innych programach. Dzięki niemu klient AI, taki jak Antigravity, Claude albo Codex, widzi otwartą kartę edytora i w niej pracuje: tworzy kształty, zmienia wymiary, grupuje, tnie, zaokrągla krawędzie, odczytuje scenę i robi zdjęcia widoku. Ty opisujesz część, AI ją buduje, a Ty patrzysz i w każdej chwili możesz się wtrącić.

Most między klientem AI a edytorem działa **lokalnie na Twoim komputerze**. Pamiętaj jednak: to, co odczytuje AI, czyli scena i zdjęcia widoku, trafia do dostawcy Twojego klienta AI, jak każde inne dane, które tam wpisujesz.

> **Ważne:** most MCP istnieje w serwerze deweloperskim, który uruchamiasz sam na swoim komputerze. Na layerling.com i w instalacjach ze statycznym hostingiem jest wyłączony. Kopia, którą hostujesz sam, na przykład obraz Docker na NAS-ie, może go włączyć z tokenem dostępu. Zobacz niżej „Kopia na NAS-ie albo serwerze”.

> **Najprościej: poproś swoją AI.** Podaj swojemu asystentowi AI adres tego projektu, `https://github.com/henmedia/layerling`, i napisz: „Chcę budować z tobą modele 3D w layerlingu przez jego serwer MCP. Skonfiguruj proszę wszystko na moim komputerze”. AI pobierze i zainstaluje layerling, sama połączy się z serwerem MCP i powie, kiedy wszystko będzie gotowe. Potrzebna jest do tego AI, która potrafi pracować na Twoim komputerze, na przykład karta Code w aplikacji Claude, Claude Code, Codex, Antigravity albo Grok Build; czat w przeglądarce niczego nie zainstaluje. Jeśli to nie zadziała, wykonaj kroki poniżej.

## Krok po kroku dla początkujących

Nie musisz w tym celu nic wiedzieć o programowaniu.

**Albo zrób to sam, w Windows z aplikacją Claude, w pięciu krokach:**

**1. Zainstaluj layerling.** Otwórz menu Start, wpisz `PowerShell` i otwórz Windows PowerShell. Skopiuj ten wiersz, wklej go do okna prawym przyciskiem myszy i naciśnij Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Instaluje to, czego potrzebuje layerling, pobiera layerling do folderu `layerling` w Twoim folderze użytkownika (`C:\Users\<Twoja nazwa>\layerling`) i otwiera go w przeglądarce. Za pierwszym razem trwa to kilka minut.

![Windows PowerShell z wklejonym wierszem. Naciśnij Enter i gotowe.](still:ai-quickstart-powershell)

**2. Zostaw layerling uruchomiony.** layerling działa, dopóki okno PowerShella jest otwarte, a AI może budować tylko wtedy, gdy działa. Następnym razem kliknij zamiast tego dwukrotnie „Start layerling” na pulpicie.

**3. Zainstaluj aplikację Claude.** Zainstaluj aplikację Claude dla Windows i zaloguj się. Karta Code z następnego kroku należy do płatnych planów Claude.

**4. Otwórz folder layerling na karcie Code.** W aplikacji Claude przełącz się u góry na Code i wybierz folder `layerling` w swoim folderze użytkownika jako folder roboczy. layerling ma już wszystko, czego Claude potrzebuje, żeby znaleźć jego narzędzia. Jeśli Claude zapyta, czy może używać serwera MCP „layerling” z tego folderu, zezwól na to.

**5. Powiedz Claude, co ma zbudować.** Na przykład: „Użyj narzędzi layerlinga i zbuduj mi okrągłe pudełko o średnicy 60 mm i wysokości 40 mm, ze ścianką 2,5 mm”. Jeśli żaden edytor nie jest otwarty, Claude otworzy go w przeglądarce, zbuduje tam pudełko krok po kroku i zrobi zdjęcia, żeby sprawdzić swoją pracę. Ty patrzysz i w każdej chwili możesz sam coś zmienić.

**Na Macu** wygląda to tak samo, z tymi zmianami. W kroku 1 otwórz aplikację Terminal (naciśnij Cmd+spację, wpisz `Terminal` i naciśnij Enter), wklej ten wiersz i naciśnij Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Jeśli brakuje Gita lub Node.js, skrypt powie ci, co zainstalować (Gita oferuje macOS w oknie, Node.js jest instalatorem na nodejs.org); potem uruchom ten sam wiersz jeszcze raz. W kroku 2 skrót na pulpicie też nazywa się „Start layerling”. W kroku 3 zainstaluj aplikację Claude na Maca.

> **Wskazówka:** Jeśli coś nie działa, powiedz Claude, co widzisz. Potrafi odczytać błąd i zwykle sam go naprawia. Jeśli w edytorze nic się nie dzieje, najpierw sprawdź, czy layerling nadal działa (krok 2).

## Konfiguracja

Najpierw spróbuj najprostszej drogi z początku tego rozdziału: podaj swojej AI adres projektu i pozwól jej wszystko skonfigurować. Kroki poniżej służą do konfiguracji ręcznej albo na wypadek, gdyby to nie zadziałało.

1. Pobierz layerling z [GitHuba](https://github.com/henmedia/layerling) i uruchom go w folderze projektu poleceniem `npm run dev`. Musi być zainstalowany Node.js. W Windows zajmuje się tym wiersz szybkiego startu z README.
2. Otwórz kartę edytora, na przykład `http://127.0.0.1:3000/?editor=1`. Możesz to zostawić AI: gdy żaden edytor nie jest otwarty, pierwsze narzędzie, które go potrzebuje, uruchamia przeglądarkę z edytorem i czeka, aż się połączy. Działa to dla layerling na Twoim własnym komputerze. Na kopii na NAS-ie albo serwerze edytor otwierasz sam. Ustaw `LAYERLING_MCP_OPEN_EDITOR=0` dla serwera MCP, aby to wyłączyć.
3. Połącz swojego klienta AI z serwerem MCP. Klient uruchamia go sam poleceniem `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Nic do instalowania: projekt zawiera plik `.mcp.json`, który rejestruje serwer, oraz umiejętność w `.claude/skills/layerling-mcp-skill`. Otwórz folder layerling w Claude Code i poproś na przykład: „Use the layerling MCP tools to list my open editors and inspect the scene.”

### Claude Desktop

Claude Desktop nie czyta plików projektu. Wpisz serwer w jego własnej konfiguracji. Jako wzoru użyj `docs/mcp/claude-desktop-config.example.json` z projektu, zastępując ścieżkę do skryptu pełną ścieżką na Twoim komputerze. Potem uruchom Claude Desktop ponownie.

### Codex

Skopiuj umiejętność z `docs/skills/layerling-mcp-skill` do folderu umiejętności Codexa, wpisz serwer w konfiguracji Codexa na podstawie `docs/mcp/codex-config.example.toml` i uruchom Codexa ponownie.

### Antigravity

Google Antigravity (aplikacja oraz `agy` w wierszu poleceń) sam znajduje umiejętność w folderze projektu, w `.agents/skills/layerling-mcp-skill`. Serwer wpisz do globalnej konfiguracji Antigravity, `~/.gemini/config/mcp_config.json` (w aplikacji w Customizations › Installed › MCP Servers), biorąc za wzór `docs/mcp/antigravity-config.example.json` z bezwzględną ścieżką do skryptu na Twoim komputerze; pliku serwera w folderze projektu Antigravity nie czyta. Potem zacznij nową rozmowę, a jeśli narzędzia się nie pojawią, uruchom Antigravity ponownie. Od czerwca 2026 Gemini CLI nie działa już z prywatnymi kontami Google; zastępuje je Antigravity.

### Grok Build

Grok Build, narzędzie wiersza poleceń od xAI (`grok`), odczytuje też plik `.mcp.json` projektu: uruchom je w folderze layerling i serwer jest gotowy. W innym miejscu dodaj go poleceniem `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, podając pełną ścieżkę na Twoim komputerze. Czat Grok na stronie, w aplikacji ani na X tego nie potrafi, bo nie może niczego uruchomić na Twoim komputerze. Sami jeszcze nie testowaliśmy Grok Build.

Szczegółowe instrukcje dla każdego klienta są w [README na GitHubie](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## Kopia na NAS-ie albo serwerze

Kopia, którą hostujesz sam, może pozwolić klientowi AI sterować przez sieć jej otwartymi edytorami. Domyślnie jest to wyłączone, bo kto może sterować mostem, może czytać i zmieniać otwarte projekty. Na serwerze ustaw `LAYERLING_MCP_REMOTE` na `true` i `LAYERLING_MCP_TOKEN` na sekret o długości co najmniej 16 znaków (dla obrazu Docker w `environment:` pliku compose, bez przebudowy). Otwórz kartę edytora tej kopii i zostaw ją otwartą, a klientowi MCP podaj adres i ten sam token: `LAYERLING_URL=http://nas:3000` i `LAYERLING_MCP_TOKEN=<token>`.

Tylko klient z tokenem może wypisywać edytory i nimi sterować. Strony edytora nie potrzebują tokena, ale liczą się tylko pod adresem albo nazwą, której może używać wyłącznie Twoja sieć (adres IP, nazwa bez kropki albo kończąca się na `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` lub `.localhost`). Prawdziwa domena za odwrotnym proxy trafia do `LAYERLING_MCP_ALLOWED_HOSTS`. Używaj tego w sieci, której ufasz, a poza nią przez HTTPS. Szczegóły są w README.

## Co potrafi AI

AI pracuje tymi samymi funkcjami co Ty, tą samą drogą co Twoja praca w edytorze. Nowe funkcje layerling od razu dostają swoje polecenie MCP. Narzędzia:

| Narzędzie | Co robi |
| --- | --- |
| `layerling_list_editors` | wypisuje otwarte karty edytora |
| `layerling_rename_project` | nadaje projektowi nazwę, jak ołówek obok nazwy projektu |
| `layerling_open_editor` | otwiera nową kartę edytora w domyślnej przeglądarce i czeka, aż się połączy (tylko na Twoim własnym komputerze) |
| `layerling_read_scene` | odczytuje scenę, zaznaczenie, jednostki i dokładne wymiary wszystkich obiektów |
| `layerling_list_objects` | wypisuje wszystkie obiekty z wymiarami, pozycją, obrotem i identyfikatorem |
| `layerling_select_objects` | zaznacza obiekty |
| `layerling_hide_others` | ukrywa wszystko poza zaznaczeniem lub podanymi obiektami, w jednym kroku cofania |
| `layerling_delete_objects` | usuwa obiekty |
| `layerling_move_object` | przenosi obiekt w inne miejsce na liście obiektów |
| `layerling_shape_settings` | podaje ustawienia jednego lub kilku rodzajów kształtów wraz z jednostkami i granicami; AI sprawdza je, zanim je ustawi |
| `layerling_create_shape` | tworzy kształt: prostopadłościan, walec, tekst (także na łuku), gwint, koło zębate, bryłę ze szkicu i wszystkie pozostałe. Z `wheelCompanion` opona dostaje pasującą do niej felgę, a felga swoją oponę. |
| `layerling_import_file` | importuje plik tak jak okno importu, kolorowy OBJ albo 3MF jako jedną bryłę na kolor, 3MF z kilkoma obiektami jako jedną bryłę na obiekt, bryłę zamkniętą dopiero ze wszystkimi kolorami razem jako jedną pomalowaną bryłę |
| `layerling_add_font` | dodaje własną czcionkę do tekstu z pliku TrueType, OpenType albo WOFF. Zostaje w przeglądarce, a projekt zachowuje tylko litery od A do Z, od a do z i pozostałe, których używa |
| `layerling_list_fonts` | wypisuje wbudowane i własne czcionki z identyfikatorem i nazwą |
| `layerling_import_mesh` | wprowadza siatkę trójkątów do projektu |
| `layerling_update_object` | zmienia wymiary, pozycję, kolor, nazwę, bryłę albo otwór i wszystko inne, co tworzy kształt, także krawędź liter tekstu; folder na liście obiektów |
| `layerling_align_objects` | wyrównuje obiekty względem siebie |
| `layerling_scale_objects` | skaluje obiekty o procent, razem albo każdy w miejscu albo do skali modelarskiej, np. 1:87 |
| `layerling_lay_flat` | kładzie obiekt jedną ścianą na płycie |
| `layerling_place_on_face` | odkłada obiekty na ścianę innego, także skośną, jak klawisz C |
| `layerling_perforate_face` | wycina wzór otworów w płaskiej ścianie albo dookoła ścianki walca, rury lub otworu. Otwory zostają otworami zgrupowanymi z bryłą |
| `layerling_thread_insert` | wykonuje otwór pod wtapianą wkładkę gwintowaną (od M2 do M8, 1/4-20 lub własny rozmiar) w płaskiej ścianie albo w zewnętrznej ściance walca lub rury, po sprawdzeniu, czy ścianka obok otworu i głębokość za nim wystarczają. Otwór zostaje otworem zgrupowanym z bryłą; `spots` robi kilka naraz, w rzędzie, po okręgu, wzdłuż krawędzi, w rogach lub dookoła ścianki, i to samo po innej stronie |
| `layerling_magnet_pocket` | wycina gniazdo na okrągły magnes (od 2 × 1 do 12 × 3 mm lub własny rozmiar) z węższym wgłębieniem na klej pod spodem w płaskiej ścianie lub zewnętrznej ściance walca albo rury, po tej samej kontroli, oraz to samo gniazdo naprzeciwko w przylegającej części; każde zostaje otworem zgrupowanym ze swoją częścią; `spots` robi kilka naraz, jak przy wkładce gwintowanej |
| `layerling_drilling_jig` | robi drukowany szablon wiertarski do ściany: otwory prowadzące w miejscach, które rozłożysz, albo przy okrągłych otworach tej ściany, dla M2 do M8, śrub calowych i wkrętów do drewna albo własnego wiertła, z ogranicznikami, czopem lub kołnierzem, które ustalają położenie, a w razie potrzeby z miejscem na stalowe tulejki; na okrągłej ściance jako siodełko albo tuleja. Sama bryła się nie zmienia |
| `layerling_sweep_sketch` | prowadzi prostokątny albo okrągły przekrój wzdłuż ścieżki z punktów jako jedną dokładną bryłę. Zamknięta ścieżka daje pierścień |
| `layerling_push_face` | wypycha płaską ścianę na zewnątrz albo wycina w niej kieszeń, albo kilka ścian jednej bryły naraz (`targetFaces`), z odsunięciem od krawędzi i promieniem narożników. Nowa część to bryła ze szkicu zgrupowana z bryłą albo, z `separate`, osobna wolna bryła |
| `layerling_paint` | maluje części bryły własnymi kolorami do druku w wielu kolorach (Malowanie): wypełnienie ściany do ostrych krawędzi, okrągła plama, pociągnięcie pędzlem wzdłuż ścieżki, poziomy pas na wysokości, lasso w płaskim widoku albo wypełnienie drobnych plamek; gumka, usuń wszystko; zapisywane z bryłą i zapisywane w 3MF jako pomalowane ściany; zamiana jednego koloru na inny wszędzie; wygładzanie brzegów kolorów oraz lustrzane odbicie pociągnięcia na drugiej stronie bryły |
| `layerling_support_rib` | stawia cienkie żebro podporowe pod dolną ścianą części drukowanej pochyloną na krawędzi, z mostkami o wysokości jednej warstwy (Żebro podporowe) |
| `layerling_stencil_bridges` | utrzymuje części płyty z tekstem wyciętym na wylot, które by wypadły, mostkami zgrupowanymi z płytą, o podanej szerokości i wysokości (Mostki szablonu) |
| `layerling_mate_faces` | przykłada ścianę jednego obiektu do ściany drugiego, ściana do ściany albo na równo, ustawia dwie okrągłe ściany na jednej osi albo przesuwa punkt (lub do trzech par punktów) na punkty docelowe |
| `layerling_open_group` | otwiera grupę, żeby zmieniać jej części po kolei, także grupę wewnątrz otwartej |
| `layerling_close_group` | zamyka ją z powrotem („Gotowe”) albo anuluje |
| `layerling_add_to_group` | wkłada osobne obiekty do grupy bez jej otwierania |
| `layerling_take_out_of_group` | wyjmuje jedną część z grupy bez jej otwierania |
| `layerling_group_objects` | grupuje obiekty |
| `layerling_ungroup_objects` | rozwiązuje grupy |
| `layerling_boolean_cut` | wycina otworami materiał z brył |
| `layerling_intersect_objects` | zostawia tylko to, co obiekty mają wspólnego (część wspólna) |
| `layerling_hull_objects` | owija obiekty jedną wypukłą bryłą, jak folią termokurczliwą (otoczka) |
| `layerling_blend_objects` | sprawia, że obiekty łagodnie przechodzą jeden w drugi, z zaokrąglonym wypełnieniem (Stapianie) |
| `layerling_make_adapter` | tworzy adapter między dwiema bryłami: nową bryłę od końca jednej do końca drugiej, pełną albo z przelotem (Adapter) |
| `layerling_cookie_cutter` | robi z obiektów foremkę do ciastek: ściankę z ostrzem i kołnierz wokół odbitego konturu (Foremka do ciastek); lub otwartą foremkę z osobną płytką stempla i uchwytem (`stamp: true`) |
| `layerling_flexi_joints` | tnie płaską bryłę na ogniwa z przegubami drukowanymi w miejscu, które wychylają się na boki lub składają w górę i w dół (Przeguby flexi) |
| `layerling_jigsaw_puzzle` | tnie płaską bryłę o dowolnym obrysie na elementy puzzli, razem z kolorami i wypukłymi częściami, na życzenie z ramką i numerami na odwrocie (Puzzle) |
| `layerling_make_lid` | robi pokrywkę do bryły otwartej u góry: wciskaną, nakładaną albo płaską, z wybranym pasowaniem i z magnesami, jeśli chcesz (Pokrywka) |
| `layerling_make_mold` | tworzy formę albo matrycę z wzorca: dwuczęściową formę do odlewania (także w czterech częściach, zalewaną przez podział, z otworem na knot), skrzynkę do silikonu, cienką formę silikonową ze skorupą, formę z rdzeniem do naczynia, dwie wanienki do odlania połówek formy, gipsową formę z części do odlewania z masy lejnej z drukowanymi skrzynkami do ich zalania, formę otwartą albo stempel i matrycę do cienkiego materiału; podaje też proporcje mieszania (Forma i matryca) |
| `layerling_bar_between_points` | tworzy pręt między dwoma punktami, walec o podanej średnicy i długości, o jaką wychodzi poza każdy punkt (Pręt wzdłuż pomiaru) |
| `layerling_make_cable_channel` | prowadzi okrągły kanał na kabel przez bryłę, od wejścia do wyjścia, i sam znajduje drogę łagodnymi łukami (Kanał na kabel) |
| `layerling_loft_sketches` | łączy od 2 do 12 brył ze szkicu w przejście, proste od obrysu do obrysu albo gładkie przez wszystkie (Przejście między szkicami) |
| `layerling_separate_parts` | rozdziela kształt na jego luźne części, bryłę ze szkicu na jedną bryłę na kontur |
| `layerling_split_objects` | przecina bryły albo otwory na dwie części płaszczyzną |
| `layerling_list_edges` | wypisuje prawdziwe krawędzie CAD obiektu |
| `layerling_apply_edge_treatment` | fazuje albo zaokrągla wybrane krawędzie |
| `layerling_change_edge_treatment` | nadaje istniejącej fazie albo zaokrągleniu inny wymiar; nowsze są nakładane ponownie |
| `layerling_add_moulding` | układa gzyms, listwę przypodłogową lub ramę wzdłuż wybranych krawędzi, jako osobną bryłę |
| `layerling_hollow_object` | drąży bryłę z równą ścianką |
| `layerling_cut_out` | wycina jedną lub więcej brył z innej, aby do siebie pasowały: części zostają (`partId` lub `partIds`), a kopie powiększone o luz są odejmowane od drugiej bryły; z `keepBoth` (dla jednej części) część jest kształtem tnącym, a bryła zostaje przecięta na dwie części na miejscu; `removeLoose` usuwa również luźne kawałki pozostawione wewnątrz pustego kształtu tnącego |
| `layerling_punch` | wykrawa zarys jednej bryły, widziany wzdłuż x, y lub z, na wylot przez drugą lub na głębokość `depth` mm; stempel zostaje i nie musi jej dotykać; przy przebijaniu na wylot `removeLoose` usuwa luźne rdzenie wewnątrz pustego obrysu |
| `layerling_break_bricks` | burzy mur z luźnymi cegłami tam, gdzie zakrywa go inna bryła, aż do ruiny |
| `layerling_offset_object` | odsuwa wszystkie ściany bryły na luz pasowania: powiększa lub zmniejsza ją albo dodaje powiększoną kopię jako otwór albo przesuwa tylko boki |
| `layerling_list_faces` | wypisuje ściany dokładnej bryły |
| `layerling_delete_faces` | usuwa ściany i zamyka lukę |
| `layerling_array_objects` | powiela w rzędzie, w siatce albo na okręgu |
| `layerling_bundle_objects` | łączy obiekty w zestaw jak Ctrl+B: poruszają się razem, zachowują kolor i rodzaj, a w eksporcie wychodzą osobno |
| `layerling_layer_text` | zmienia tekst w stos warstw do druku wielokolorowego (litery, szersze obrzeża, płytka bez otworów) albo buduje stos ponownie, z otworem na kółko do kluczy, narożnikami dla każdej warstwy i zaokrągloną lub sfazowaną krawędzią liter. Z listą imion jedna plakietka na imię; `flush` zatapia warstwy w dolnej, tak że wszystkie kolory kończą się na jednej płaskiej powierzchni (true, false lub głębokość 0,2 do 5 mm) |
| `layerling_text_block` | tworzy blok tekstu: tekst staje się pierwszym z kilku wierszy, każdy osobnym tekstem pod poprzednim, wyrównanych do lewej, do środka lub do prawej, każdy wiersz tej samej wielkości lub mniejszy |
| `layerling_layer_icon` | zmienia ikonę SVG (tekst pliku albo wyciągniętą bryłę ze szkicu) w warstwową plakietkę z ikoną do druku wielokolorowego (ikona, szersze obrzeża, płytka bez otworów) albo buduje ją ponownie z nową szerokością lub warstwami. Z liczbą wypełnia płytę kopiami; `flush` zatapia warstwy w dolnej, tak że wszystkie kolory kończą się na jednej płaskiej powierzchni (true, false lub głębokość 0,2 do 5 mm) |
| `layerling_create_qr_code` | tworzy kod QR z tekstu lub adresu strony, jak {{ui:shape.qrCode}} w bibliotece kształtów: sam kod, wypukły na płytce albo grawerowany, z korekcją błędów, szerokością, wysokością, strefą ciszy i na życzenie jako otwór; ostrzega, gdy moduł jest mniejszy niż 0,8 mm |
| `layerling_create_light_letters` | tworzy części świecącego napisu, jak {{ui:shape.lightLetters}} w bibliotece kształtów: z tekstu w dowolnej czcionce, z rysunku SVG albo z obrysu bryły, z wysokością liter, głębokością, osłoną, taśmą LED, przejściami na kabel, otworami do zawieszenia i listwą lub płytką; mówi, które litery są za wąskie na taśmę i od jakiej wysokości się ona mieści, a po podaniu ID napisu tworzy go od nowa; z `form` "channel" tworzy zamiast tego otwarte rynienki na wąż LED i wylicza kawałki do przycięcia |
| `layerling_create_tool_insert` | tworzy tackę z gniazdami dopasowanymi do narzędzi, jak {{ui:shape.toolInsert}} w bibliotece kształtów: ze zdjęcia narzędzi na kartce papieru (A4, Letter i inne rozmiary albo z podanymi rogami kartki) lub z rysunku SVG, z miejscem wokół narzędzi, głębokością gniazd, dnem, wgłębieniami na palec, jako blok do pudełka lub szuflady albo jako pojemnik Gridfinity |
| `layerling_create_sbc_board` | wstawia płytkę SBC w rzeczywistym rozmiarze, jak {{ui:shape.sbcBoard}} w bibliotece kształtów: 27 płytek, w tym Raspberry Pi, Pico, Arduino, ESP32 i BIGTREETECH Pi, z otworami i złączami, luzem wokół złączy na krawędzi, położeniem i jako otwór do wycięcia obudowy |
| `layerling_create_fan` | wstawia wentylator w rzeczywistym rozmiarze, jak {{ui:shape.fan}} w bibliotece kształtów: 16 dmuchaw promieniowych i wentylatorów osiowych (takich jak promieniowy 5015 lub osiowy 30 x 10); wlot, wylot i otwory na śruby mogą wystawać, by przeciąć ścianę |
| `layerling_create_stepper_motor` | wstawia silnik krokowy w rzeczywistym rozmiarze, jak {{ui:shape.stepperMotor}} w bibliotece kształtów: NEMA 17 z korpusem długości 20, 34, 40, 48 lub 60 mm; kołnierz centrujący, otwory na śruby i złącze mogą wystawać, by przeciąć ścianę |
| `layerling_create_linear_rail` | wstawia szynę liniową w rzeczywistym rozmiarze, jak {{ui:shape.linearRail}} w bibliotece kształtów - MGN9 lub MGN12, o długości od 50 do 1500 mm; jako otwór wycina swoje gniazdo i otwory na śruby |
| `layerling_create_linear_carriage` | wstawia wózek takiej szyny - MGN9C, MGN9H, MGN12C lub MGN12H; z `rail` siedzi na tej szynie i ślizga się po niej |
| `layerling_create_folding_handle` | wstawia składany uchwyt do noszenia, jak {{ui:shape.foldingHandle}} w bibliotece kształtów: drukowany od razu z uchami i sworzniami, na ścianie lub wpuszczony we własne korytko |
| `layerling_create_french_cleat` | wstawia French cleat, jak {{ui:shape.frenchCleat}} w bibliotece kształtów: listwę na ścianę, listwę do przedmiotu albo obie, ze skosem i pogłębionymi stożkowo otworami na śruby |
| `layerling_create_energy_chain` | wstawia prowadnik kabli, jak {{ui:shape.energyChain}} w bibliotece kształtów: ogniwa w spirali drukowane w jednym kawałku, 10 × 15 lub 15 × 20, na życzenie z końcówkami i drzwiczkami |
| `layerling_create_drawer_cabinet` | wstawia szafkę z szufladami, jak {{ui:shape.drawerCabinet}} w bibliotece kształtów: płaskie ścianki wsuwane jedna w drugą i pasującą szufladę albo całość złożoną do obejrzenia |
| `layerling_reference_image` | dodaje obraz referencyjny ze zdjęcia, jak {{ui:import.referenceImage}}, albo przesuwa, obraca, kalibruje (dwa punkty obrazu i ich rzeczywista odległość), rozjaśnia lub blokuje go - pomoc, która nigdy nie jest eksportowana ani drukowana; `trace` zamienia jego ciemną lub jasną część w bryłę szkicu stojącą na nim; z `paint` maluje obraz na bryłach |
| `layerling_measure_section` | mierzy na płaszczyźnie cięcia między dwoma punktami przyciąganymi do konturu: grubość ścianek, szczeliny, pasowania |
| `layerling_show_overhangs` | włącza albo wyłącza kreskowanie nawisów, ustawia kąt i podaje dla każdej bryły powierzchnię, która wymagałaby podpór |
| `layerling_estimate_print` | szacuje objętość, masę i filament dla zaznaczenia albo całego projektu: dla pełnej bryły oraz zgrubnie ze ściankami i wypełnieniem, jak okno eksportu |
| `layerling_check_clearance` | sprawdza przed drukiem, które części nachodzą na siebie, stykają się lub są bliżej niż minimalny luz, także osobne części jednego obiektu, a także ile miejsca ma z boku zamknięta pokrywka |
| `layerling_fit_piece` | wycina z dwóch części miejsce, w którym wchodzą w siebie, jako dwa małe kawałki do wydrukowania najpierw (Utwórz próbkę pasowania) |
| `layerling_printer_play` | odczytuje, ustawia lub czyści luz drukarki ({{ui:workspace.printerPlay}} w ustawieniach) i kładzie test pasowania, który go mierzy |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | sprawdza przed drukiem, co poszłoby źle: zbyt cienkie ścianki dla dyszy, części w powietrzu, mały styk z płytą, nawisy i otwarte siatki |
| `layerling_check_layers` | tnie wydruk na warstwy i warstwa po warstwie wymienia, co pójdzie źle: nawisy, miejsca bez podparcia, mosty, cienkie ścianki, małe wyspy, część w stole (Analiza wydruku) |
| `layerling_final_check` | ostatni krok, zanim AI uzna projekt za gotowy: uruchamia trzy kontrole (luz, druk, warstwy) na każdym widocznym obiekcie, porównuje żądane wymiary i wymienia, co jest źle, o czym trzeba zdecydować i czego nie sprawdzono |
| `layerling_split_bolt` | dzieli śrubę lub pręt gwintowany wzdłuż przez oś i kładzie obie połowy na powierzchni cięcia do druku, opcjonalnie z kołkami ustalającymi |
| `layerling_add_reference_points` | stawia punkty odniesienia (na środku, narożnikach albo środkach krawędzi obiektów albo w dokładnych pozycjach), do których przyciągają się kształty |
| `layerling_list_reference_points` | wypisuje punkty odniesienia z identyfikatorami i pozycjami |
| `layerling_remove_reference_points` | usuwa punkty odniesienia według identyfikatora albo wszystkie |
| `layerling_add_guide_lines` | dodaje przerywane linie pomocnicze równoległe do krawędzi górnej ściany (z odsunięciem w mm) lub między dokładnymi współrzędnymi |
| `layerling_list_guide_lines` | wyświetla listę linii pomocniczych z ich identyfikatorami i końcami |
| `layerling_remove_guide_lines` | usuwa linie pomocnicze według identyfikatora lub wszystkie naraz |
| `layerling_list_notes` | czyta notatki użytkownika z ich tekstem, bryłą, do której każda jest przypięta, i informacją, czy to prośba do AI |
| `layerling_wait_for_notes` | czeka, aż zaznaczysz {{ui:note.forAi}} przy notatce, i od razu przekazuje prośbę |
| `layerling_add_note` | stawia notatkę na modelu, przypiętą do obiektu lub swobodnie na płycie |
| `layerling_update_note` | zmienia notatkę lub na nią odpowiada; odpowiedź zamyka prośbę |
| `layerling_remove_notes` | usuwa notatki według identyfikatora |
| `layerling_inspect_errors` | pokazuje ostatni komunikat i ostatni błąd oraz komunikaty i błędy sesji |
| `layerling_wrap_around_cylinder` | owija leżącą płasko bryłę, na przykład SVG albo tekst, wokół walca, na zewnątrz albo do wewnątrz jako grawer; z `ids` kilka brył razem wokół jednej osi |
| `layerling_take_rotation_as_zero` | przyjmuje obecne położenie obróconej siatki jako zero: bryła zostaje na miejscu, jej kąty wynoszą 0; zwykła grupa zostaje zgrupowana na nowo tam, gdzie stoi, jej części zachowują wymiary; z `point` i `normal` płaskiej ściany zamiast tego wyrównuje ramkę do tej ściany bez przesuwania bryły (również przy 0°) |
| `layerling_texture_surface` | nakłada na bryłę teksturę powierzchni: rowki, radełkowanie, plaster miodu albo wypustki, dla lepszego chwytu albo wyglądu, a później ją zmienia albo usuwa |
| `layerling_simplify_mesh` | zmniejsza liczbę trójkątów zaimportowanej siatki, do odsetka w procentach albo do liczby trójkątów |
| `layerling_make_exact` | zamienia zaimportowaną siatkę w dokładną bryłę CAD: płaszczyzny, walce, stożki, kule i torusy stają się prawdziwymi ścianami, krawędzie zaokrąglają się czysto, a STEP je niesie |
| `layerling_save_custom_shape` | zachowuje bryły jako własny kształt, na serwerze albo w przeglądarce, żeby wstawiać je do innych projektów |
| `layerling_new_design_from_selection` | tworzy nowy projekt tylko z zaznaczonych brył (albo `ids`), zachowując bieżący widok; opcjonalne `remove: true` po zapisaniu usuwa skopiowane bryły z otwartego projektu w jednym kroku cofania |
| `layerling_list_custom_shapes` | wypisuje własne kształty na serwerze i w przeglądarce |
| `layerling_insert_custom_shape` | wstawia własny kształt do otwartego projektu, jeśli chcesz, w miejscu x/z |
| `layerling_delete_custom_shape` | usuwa własny kształt. Wstawione bryły zostają |
| `layerling_show_workplane` | ukrywa i pokazuje płytę z siatką, na przykład do zdjęcia spodu (tylko widok) |
| `layerling_focus_mode` | włącza i wyłącza tryb skupienia: ukrywa wiersz tytułu i stopkę, by zyskać miejsce (tylko ramka edytora) |
| `layerling_view_mode` | włącza i wyłącza podgląd (paski i panele znikają, płaszczyzna robocza zostaje) lub prezentację (sam model, pełny ekran); zapisuje jeden obrót jako wideo lub animowany GIF; nadaje prezentacji własne tło; pokazuje tekst obok modelu; rozsuwa części w widoku rozstrzelonym |
| `layerling_detail_level` | odczytuje lub ustawia poziom szczegółów edytora albo szkicu: ile pomocy jest rysowanych wokół modelu (tylko widok) |
| `layerling_set_section_view` | rozcina widok wzdłuż płaszczyzny, żeby zajrzeć do środka (tylko widok, nic nie jest cięte) |
| `layerling_measurements` | pokazuje lub ukrywa pomiary narzędzia Zmierz i wypisuje je z ich długościami, oraz ukrywa lub pokazuje wymiary wokół zaznaczenia jak [[Q]], a także wpisuje długość dla jednego z nich, co przesuwa bryłę na jego końcu jak kliknięcie liczby |
| `layerling_measure_angle` | mierzy kąt jak kątomierz: w wierzchołku z trzech punktów, między dwiema płaskimi ścianami lub linii względem osi, i pokazuje go w widoku |
| `layerling_saved_view` | zapisuje bieżący widok pod klawiszem 7, 8, 9 lub 0 i do niego wraca, jak Shift+klawisz i sam klawisz (tylko widok); ustawia też widok startowy nowych projektów; z frame przybliża lub oddala widok tak, by podane obiekty albo wszystkie widoczne go wypełniły, jak F |
| `layerling_build_plates` | wyświetla, dodaje, nazywa, porządkuje i usuwa stoły robocze, przenosi obiekty na stół i rozkłada je na stołach, jak pasek stołów |
| `layerling_clear_history` | usuwa na dobre wszystkie kroki cofania, tak jak przycisk „Usuń historię” w widoku historii. Wymaga `confirm: true` |
| `layerling_delete_history_steps` | trwale usuwa pojedyncze stany historii, nigdy bieżący, jak kosz obok kroku na liście widoku historii; wymaga `steps` i `confirm: true` |
| `layerling_list_backups` | wyświetla automatyczne kopie (Wcześniejsze wersje) otwartego projektu, a z `all: true` wszystkich projektów w tej przeglądarce |
| `layerling_open_backup` | otwiera kopię po jej `id` jako nowy projekt, nigdy niepowiązany z oryginalnym plikiem |
| `layerling_set_history_view` | pokazuje wcześniejszy stan projektu, jak widok historii (prawdziwy projekt zostaje nietknięty, a narzędzia zmieniające zwracają błąd, dopóki widok jest otwarty) |
| `layerling_restore_from_history` | przywraca obiekty (także części wewnątrz grup) z wcześniejszego stanu do projektu jako kopie, jak przycisk Przywróć do projektu w widoku historii. To jeden krok, który cofanie wycofuje |
| `layerling_export_section_svg` | zwraca kontury na płaszczyźnie cięcia jako SVG w skali 1:1, z tych samych brył co eksport |
| `layerling_sketch_from_section` | tworzy szkic z konturów na płaszczyźnie cięcia, leżący na przekroju: otwarty w edytorze do zmiany albo od razu zbudowany jako bryła o podanej wysokości |
| `layerling_sketch_from_face` | tworzy szkic z obrysu płaskiej strony obiektu, razem z otworami, leżący na tej stronie: otwarty w edytorze do zmiany albo od razu zbudowany jako bryła o podanej wysokości |
| `layerling_sketch_from_outline` | tworzy szkic z obrysu całych obiektów widzianych prostopadle do bieżącej płaszczyzny roboczej, leżący na niej: otwarty w edytorze do zmiany lub od razu zbudowany jako bryła o podanej wysokości |
| `layerling_export_drawing` | tworzy rysunek warsztatowy eksportu „2D”: trzy widoki w skali 1:1 na arkuszu ISO z wymiarami gabarytowymi i tabelą okrągłych otworów, jako tekst SVG albo PDF |
| `layerling_export_mesh` | zapisuje plik okna eksportu jako STL, 3MF, OBJ, STEP, SVG (widok z góry, ślad, widoczne krawędzie albo bieżący widok jako linie) albo DXF do cięcia laserem, z tych samych brył, do ścieżki na tym komputerze albo jako base64; istniejący plik jest zastępowany tylko z `overwrite` |
| `layerling_save_project` | zapisuje cały edytowalny projekt jako plik .lyl pod ścieżką na komputerze, na którym działa serwer MCP, bez okna dialogowego; istniejący plik jest zastępowany tylko z `overwrite`, zapis idzie przez plik tymczasowy, a cel Ctrl+S w edytorze pozostaje bez zmian |
| `layerling_open_project` | otwiera zapisany plik .lyl spod ścieżki na komputerze, na którym działa serwer MCP, jako nowy projekt, tak jak przy samodzielnym otwarciu pliku; nowy projekt nie jest powiązany z plikiem, więc zmiany zapisuje z powrotem `layerling_save_project` pod tę samą ścieżkę z `overwrite` |
| `layerling_list_attachments` | wypisuje pliki dołączone do projektu (nazwa, typ, rozmiar), tak jak pokazuje je panel Załączniki |
| `layerling_get_attachment` | odczytuje jeden załącznik, jego bajty jako base64, jak pobieranie w panelu |
| `layerling_add_attachment` | dołącza plik podany jako base64, z kontrolami panelu; nazwa już dołączona jest nadpisywana tylko z `replace` |
| `layerling_rename_attachment` | nadaje załącznikowi inną nazwę; zawartość zostaje |
| `layerling_remove_attachment` | usuwa załącznik na zawsze; wymaga `confirm: true` |
| `layerling_set_workplane` | kładzie płaszczyznę roboczą na boku bryły albo z powrotem na płycie bazowej oraz ją ukrywa lub pokazuje |
| `layerling_capture_image` | robi zdjęcie widoku: z przodu, z góry, z boku, ukośnie od narożnika i inne |

Dzięki temu AI może sprawdzać samo siebie: tworzy coś, robi zdjęcie, patrzy i poprawia.

## Przykład

Mówisz: „Zbuduj mi okrągłe pudełko o średnicy 60 mm i wysokości 40 mm ze ścianką 2,5 mm, otwarte u góry, oraz płaską pokrywkę z napisem »Herbata« na łuku”. AI tworzy walce, drąży jeden z nich, kładzie napis na łuku na pokrywce, a na końcu robi zdjęcia, żeby sprawdzić, czy pasuje.

> **Wskazówka:** podawaj AI konkretne wymiary i mów, do czego służy część („uchwyt na pręt 12 mm, pasuje do Bambu Lab A1”). Wtedy podejmuje rozsądniejsze decyzje. I patrz, jak buduje: w każdej chwili możesz wtrącić się sam, bo to ten sam edytor.
