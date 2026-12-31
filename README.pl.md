<div align="center">
  <table>
    <tr>
      <td width="145" align="center">
        <img src="apps/web/public/assets/layerling/layerling-logo.svg" width="110" alt="logo layerling">
      </td>
      <td>
        <h1 align="right">layerling</h1>
        <h3 align="right">Prosty CAD 3D do druku 3D</h3>
        <p align="right">
          CAD, który widać: budujesz bezpośrednio z brył, bez wcześniejszej wiedzy, a wynik i tak jest dokładny. W przeglądarce, bez konta.
        </p>
      </td>
    </tr>
  </table>

  <p>
    <a href="LICENSE"><img alt="Licencja GNU AGPLv3" src="https://img.shields.io/badge/license-AGPLv3-663399"></a>
    <img alt="Bez konta" src="https://img.shields.io/badge/no%20account-nothing%20to%20sign%20up%20for-dd7906">
    <img alt="Stworzony do druku 3D" src="https://img.shields.io/badge/made%20for-3D%20printing-ff9e2c">
    <a href="#skill-mcp-layerling"><img alt="Może nim sterować AI" src="https://img.shields.io/badge/AI--drivable-MCP%20server-16c0d4"></a>
  </p>

  <p><a href="README.md">English</a> · <a href="README.ms.md">Bahasa Melayu</a> · <a href="README.cs.md">Čeština</a> · <a href="README.da.md">Dansk</a> · <a href="README.de.md">Deutsch</a> · <a href="README.es.md">Español</a> · <a href="README.fr.md">Français</a> · <a href="README.it.md">Italiano</a> · <a href="README.hu.md">Magyar</a> · <a href="README.nl.md">Nederlands</a> · <a href="README.nb.md">Norsk</a> · <strong>Polski</strong> · <a href="README.pt-br.md">Português (Brasil)</a> · <a href="README.pt-pt.md">Português (Portugal)</a> · <a href="README.ro.md">Română</a> · <a href="README.sl.md">Slovenščina</a> · <a href="README.fi.md">Suomi</a> · <a href="README.sv.md">Svenska</a> · <a href="README.tr.md">Türkçe</a> · <a href="README.ru.md">Русский</a> · <a href="README.uk.md">Українська</a> · <a href="README.he.md">עברית</a> · <a href="README.ar.md">العربية</a> · <a href="README.th.md">ไทย</a> · <a href="README.ko.md">한국어</a> · <a href="README.ja.md">日本語</a> · <a href="README.zh-cn.md">简体中文</a> · <a href="README.zh-tw.md">繁體中文</a></p>
</div>

<p align="center">
  <img src="docs/media/ready-to-use.webp" width="800" alt="Sześć rzeczy zrobionych w layerling: pojemniki Gridfinity, obudowa Raspberry Pi z pokrywką, koło zębate ze śrubą i sprężyną, klocki z figurką, dom z cegły i dwa wazony">
</p>

<p align="center"><em>Wszystko to powstało w layerling</em></p>

<p align="center"><a href="https://layerling.com/guide/pl/index.html"><strong>Instrukcja</strong></a>, krok po kroku i z obrazkami</p>

## Dla kogo

Masz drukarkę 3D i chcesz części, która pasuje, a nie kariery w CAD. layerling jest łatwy do nauczenia, nawet jeśli nigdy nie używałeś programu CAD. Nie zaczynasz od płaskiego rysunku i listy więzów: stawiasz bryły na płycie, łączysz je, wycinasz otwory i widzisz, jak Twoja część powstaje na Twoich oczach.

<p align="center">
  <img src="docs/media/four-steps.webp" width="800" alt="Od bryły do pudełka w czterech krokach: prostopadłościan, zaokrąglone narożniki, wydrążenie z przegródkami, pokrywka z napisem">
</p>

Rzadko zaczynasz od zera: gwinty, pokrywki, części obudów, pojemniki Gridfinity, klocki i wiele innych rzeczy są już gotowe, wystarczy ustawić własne wymiary. Do całej reszty są szkice, zaokrąglenia i wydrążanie. Geometria pozostaje dokładna i możesz ją wyeksportować jako STEP. To nie jest pełny pakiet CAD: nie ma parametrycznej osi czasu ani złożeń. Dzięki temu pozostaje prosty.

Za darmo, bez konta, bez instalacji: otwórz **https://layerling.com/** i buduj. Twoje projekty zostają w Twojej przeglądarce – albo, jeśli uruchamiasz własną kopię, na Twoim serwerze.

Możesz go też **uruchomić sam**: zainstalować jako aplikację (startuje wtedy bez internetu) albo hostować własną kopię w Windows, na NAS-ie albo na serwerze domowym, zobacz [Pierwsze kroki](#pierwsze-kroki).

## Co możesz zrobić

- **Gotowe do użycia** – ponad sto kształtów i narzędzi, każdy w Twoich wymiarach:
  - **Porządek:** pojemniki i podstawki Gridfinity, haki, pudełka i kubki na tablice z podłużnymi otworami, openGrid, French cleat, wkładki na narzędzia na podstawie zdjęcia.
  - **Obudowy i elektronika:** płytki Raspberry Pi i inne, otwory na gniazda USB, HDMI i sieciowe, wentylatory, silniki krokowe, tulejki na wkręty, zatrzaski, pokrywki, wzory otworów.
  - **Mechanika:** gwinty, śruby i nakrętki, koła zębate, koła pasowe, łożyska, sprężyny, zawiasy, prowadniki kabli, belki i profile rowkowe.
  - **Zabawa i majsterkowanie:** klocki pasujące do tych, które już masz, z figurkami, tory kulkowe, figurki flexi, puzzle, foremki do ciastek i formy odlewnicze.
  - **Modelarstwo:** drzwi, okna, dachy, schody i ceglane mury.
  - **Dekoracje i tabliczki:** wazony, abażury, ramki na zdjęcia, kamienie szlachetne, tekstury powierzchni, plakietki z imieniem, kody QR, alfabet Braille'a.
- **Zacznij od prostych kształtów** – przeciągaj kształty na płytę, zamieniaj je w otwory, grupuj, wyrównuj, przyciągaj do innych części, przeciągnięcie z Alt robi kopię. Wpisuj dokładne wymiary i położenia, gdy ich potrzebujesz, ustawiaj płaszczyznę roboczą na dowolnej ścianie, stawiaj kształty na skośnych ścianach. Foldery utrzymują porządek na długiej liście obiektów.
- **Wykończ krawędzie** – sfazuj albo zaokrąglij każdą krawędź, także wklęsło lub dwoma różnymi wymiarami, poprowadź wzdłuż niej listwę ozdobną, a później zmień ją lub usuń. Geometria pozostaje dokładna.
- **Rysuj i formuj** – szkice z dokładnymi długościami i kątami, wyciągane, obracane, prowadzone wzdłuż ścieżki albo łączone przejściem w bryły; zdjęcie odrysowane w linie. Wydrąż bryłę do równej ścianki, podziel ją płaszczyzną albo rozciągnij w tym miejscu, odsuń, wykrój, otocz, stapiaj, połącz dwie bryły adapterem, wyznacz część wspólną.
- **Części, które do siebie pasują** – gwinty (metryczne, UNC/UNF/UNEF/8-UN, G i NPT), śruby, nakrętki i otwory gwintowane, otwory na wkładki wtapiane i magnesy, pokrywki zatrzaskowe, z zaczepem lub z uszczelką, zawiasy i prowadniki kabli drukowane w całości, koła zębate (w tym przekładnie ślimakowe z wklęsłą ślimacznicą), koła pasowe GT2/HTD/T5/AT5, z rowkiem klinowym i linowe (z opcjonalnymi pierścieniami oporowymi lub gniazdami na łożyska kulkowe) oraz sprawdzenie luzów przed drukiem, z małą próbką pasowania do wydrukowania najpierw.
- **Drukuj dobrze** – ponad 230 płyt drukarek, kilka płyt na jeden projekt, zaznaczone nawisy, sprawdzanie wydruku, które znajduje cienkie ścianki i wiszące części, żebra podporowe oraz malowanie kolorami do druku wielokolorowego.
- **Pliki do środka, pliki na zewnątrz** – importuj STL, OBJ, 3MF, STEP, SVG i DXF, a pobraną siatkę zamień w dokładną bryłę. Eksportuj STL, 3MF i OBJ z kolorami, STEP, SVG, DXF oraz rysunek 1:1 jako PDF. Zapisz jeden obrót modelu jako film lub animowany GIF, żeby go pokazać innym, także z rozsuniętymi częściami, jeśli chcesz.
- **Twój sposób pracy** – 28 języków, milimetry lub cale, przyciski myszy jak w Twoim slicerze, mysz 3D, tablet i rysik, wyszukiwanie poleceń (Ctrl+K), własne klawisze i własna wstążka oraz prosty tryb dla klas szkolnych.

**[Wszystko, co potrafi layerling](https://layerling.com/guide/pl/features.html)** – pełna lista ze wszystkimi opcjami, w instrukcji obsługi.

**[Wszystkie kształty i ich ustawienia (PDF)](https://layerling.com/downloads/layerling-shapes-pl.pdf)** – każdy kształt z biblioteki z każdym ustawieniem, jego zakresem i działaniem.

> **AI może budować razem z Tobą.** layerling ma serwer MCP: Claude, Codex, Antigravity i inni klienci AI widzą Twój otwarty
> edytor i budują w nim, a Ty patrzysz – dodają kształty, zmieniają wymiary, zaokrąglają krawędzie, odczytują scenę.
> Działa to na kopii, którą uruchamiasz sam; na layerling.com połączenie z AI jest wyłączone. Konfiguracja: [Skill MCP layerling](#skill-mcp-layerling). Najprościej:
> podaj asystentowi AI link do tego projektu i poproś, żeby wszystko przygotował.

### Znasz Tinkercada?

Rozpoznasz wszystko: płytę, bryły i otwory, grupowanie i rozgrupowywanie, zestaw (Ctrl+B), przeciągnięcie z Alt robi kopię, stawianie kształtów na ścianach jak w Cruise – a jedno kliknięcie w ustawieniach sprawia, że obszar roboczy wygląda też jak w Tinkercadzie. To, co layerling dodaje, jest wymienione wyżej.

### Filmy

Zrobione przez innych, nie przez ten projekt:

<!-- videos:start -->
- [Layerling Tutorials](https://www.youtube.com/playlist?list=PLZ-ZWS0D1JIk) - HL ModTech (po angielsku). Playlista użytkownika Tinkercada, na razie z około 23-minutowym spojrzeniem na layerling (darmowy CAD w przeglądarce, który rozszerza Tinkercada), głębszym omówieniem jego funkcji i krótką aktualizacją o drukowanych gwintach.
- [Layerling - Playlist](https://www.youtube.com/playlist?list=PLCsBmX2kOGWs) - Making Layers (po angielsku). Seria o layerling, na razie z odcinkami „Tinkercad alternative / upgrade? Introducing Layerling!”, czyli przeglądem dla osób przechodzących z Tinkercada, oraz „Layerling Sketch Tools!” o narzędziach szkicu.
- [Layerling](https://www.youtube.com/playlist?list=PLYqVFeqYBrPE) - TECHNOBENTO (po angielsku). Playlista o layerling, na razie z filmem „A new way to sketch in Layerling”.
- [Layerling CAD Videos](https://www.youtube.com/playlist?list=PLc09BHr_6nn8) - Printology (po angielsku). Playlista o layerling, na razie z filmami „I'm 100% In on Layerling - The Next Big Free CAD” i „Layerling Features That Blow Tinkercad Out Of The Water”.
- [I Tried Layerling After Tinkercad… Is It REALLY Better?](https://youtu.be/5DpOxdoNwqs) - Maker Mates Studio 3D Printing (po angielsku). Ktoś, kto przychodzi z Tinkercada, wypróbowuje layerling i porównuje oba programy.
- [Print by Layer](https://www.youtube.com/playlist?list=PLejZBz4L7CGQ) - Print N Repeat (po angielsku). Playlista o layerling, na razie z filmami „The EASIEST Way to Design Hinges in Layerling” i „The EASIEST Way to 3D Model Threads!”.
- [LAYERLING TUTORIAL](https://www.youtube.com/playlist?list=PLeO8WpNAyBw8) - 3D BOE (po niemiecku). Playlista po niemiecku na początek i do ćwiczeń: podstawy i drążenie oraz projekty krok po kroku, takie jak pudełka z pokrywką, zawiasem i zamknięciem, butelki z zakrętką, breloczki, figury szachowe i foremki do ciastek.
- [Começando no Layerling](https://www.youtube.com/playlist?list=PLb1yAFnn3_K0) - Oficina 3D Maker (po portugalsku). Playlista po portugalsku na początek, na razie z pięcioma filmami: pierwsze kroki w modelowaniu 3D, poznawanie layerlinga w przeglądarce, tworzenie wazonu, puste ścianki, pokrywki i fazowania oraz łączenie i wzory otworów.
- [Layerling en español | Del primer contacto al proyecto completo](https://www.youtube.com/playlist?list=PLVWA8wsStnyw) - Random Maker (po hiszpańsku). Playlista po hiszpańsku, od pierwszego spojrzenia na layerling po kompletne projekty: czym różni się od Tinkercada, porównanie punkt po punkcie i przenoszenie projektów z jednego do drugiego.
- [Proyectos en Layerling](https://www.youtube.com/playlist?list=PLTEdmvVC2bxs) - Fulcro 1900 (po hiszpańsku). Playlista z projektami w layerling, na razie z prezentacją layerling jako darmowego narzędzia pełniejszego niż Tinkercad, akcesoriami na biurko (trzy modele), etui na telefon oraz prętem gwintowanym, nakrętką i śrubą.
- [Layerling](https://www.youtube.com/playlist?list=PLQuXPoMXTnRQ) - Werkplaats Marc (po niderlandzku). Playlista o layerling, na razie z pierwszym spojrzeniem dla użytkowników Tinkercada („Layerling - De Gratis Tussenstap van Tinkercad naar Fusion 360”) i poradnikiem o szkicach: odrysowanie zdjęcia, obrót i przeciąganie po ścieżce („Schetsen Uitgelegd”).
<!-- videos:end -->

## Pierwsze kroki

Najkrótsza droga to wersja hostowana. Nic do instalowania, nic do rejestrowania: otwórz i buduj:

**https://layerling.com/**

Reszta tej części dotyczy uruchamiania własnej kopii: na Twoim komputerze albo na maszynie w warsztacie, którą wszyscy otwierają w przeglądarce. Bez względu na to, skąd aplikacja jest serwowana, nic nie jest wysyłane nikomu innemu: projekty zostają w przeglądarce, w której powstały (albo w folderze na serwerze, który sam skonfigurujesz), a eksporty są pobierane prosto na komputer danej osoby.

### Szybki start w Windows

Nigdy nie używałeś terminala? Na komputerze z Windows 11 (albo aktualnym Windows 10), na którym nic jeszcze nie jest zainstalowane, otwórz
**PowerShell** (wyszukaj go w menu Start, uprawnienia administratora nie są potrzebne) i wklej ten jeden wiersz:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Instaluje Git i Node.js, jeśli ich brakuje, pobiera layerling do `%USERPROFILE%\layerling` i otwiera go w
przeglądarce pod adresem `http://127.0.0.1:3000/`. Zostaw okno PowerShell otwarte, dopóki używasz layerling. `Ctrl+C` w tym
oknie go zatrzymuje.

Uruchom ten sam wiersz ponownie, gdy tylko chcesz **zaktualizować** layerling: zauważy istniejący folder i pobierze
najnowszą wersję, zamiast ściągać wszystko drugi raz. Sam skrypt leży w
[`scripts/windows-quickstart.ps1`](scripts/windows-quickstart.ps1), więc możesz przeczytać, co dokładnie robi, zanim
go uruchomisz, albo pobrać go i uruchomić lokalnie, zamiast przekazywać go do PowerShell.

#### Ponowne otwieranie

Powyższy wiersz zostawia też na pulpicie skrót o nazwie **„Start layerling”**. Kliknij go dwukrotnie, gdy tylko
chcesz znowu otworzyć layerling: bez PowerShell, bez ponownej instalacji, bez ponownego pobierania, po prostu serwer się
uruchamia, a przeglądarka otwiera się sama. Skrót **najpierw aktualizuje layerling** (gdy w folderze nie ma Twoich własnych zmian) i otwiera
przeglądarkę dopiero wtedy, gdy serwer naprawdę jest gotowy. W oknie widać, co wykazało sprawdzenie, na przykład „layerling is up to date - version 1.183.0”. Jeśli layerling już działa, nie uruchamia drugiego serwera i nie
aktualizuje działającego, tylko otwiera stronę. Chcesz mieć layerling gdzie indziej, na przykład na innym dysku? Uruchom skrypt z
wybranym folderem:

```powershell
& ([scriptblock]::Create((irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1))) -InstallPath "D:\3DPrinter\Layerling"
```

Jeśli Twój skrót utworzyła starsza wersja skryptu, uruchom wiersz jeszcze raz. Zastąpi skrót nowym.

Wolisz zrobić to ręcznie? Otwórz PowerShell i uruchom:

```powershell
cd -LiteralPath "$env:USERPROFILE\layerling"
npm.cmd run dev
```

potem sam otwórz `http://127.0.0.1:3000/`. `Ctrl+C` w tym oknie zatrzymuje go w obu przypadkach.

### Szybki start w macOS

Na Macu otwórz aplikację **Terminal** (naciśnij Cmd+Spacja, wpisz `Terminal`, naciśnij Enter) i wklej ten jeden wiersz:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Potrzebuje Git i Node.js w wersji 22.18 lub nowszej. Jeśli czegoś brakuje, skrypt mówi, co zainstalować (macOS proponuje narzędzia deweloperskie z Git w okienku, Node.js jest dostępny jako instalator na [nodejs.org](https://nodejs.org), a z Homebrew skrypt instaluje je sam), i kończy pracę, więc możesz uruchomić ten sam wiersz ponownie. Potem pobiera layerling do `~/layerling`, kładzie na pulpicie **„Start layerling”** i otwiera layerling w przeglądarce pod adresem `http://127.0.0.1:3000/`. Zostaw okno Terminala otwarte, dopóki używasz layerling. `Ctrl+C` w tym oknie go zatrzymuje.

Uruchom ten sam wiersz ponownie, gdy chcesz **zaktualizować**: istniejący folder zostaje, a uruchomienie layerling najpierw pobiera najnowszą wersję. Skrypt leży w [`scripts/mac-quickstart.sh`](scripts/mac-quickstart.sh), więc możesz przeczytać, co robi, zanim go uruchomisz. Dla innego folderu: `LAYERLING_DIR=~/3D/layerling sh mac-quickstart.sh` (po pobraniu skryptu). Nie był jeszcze wypróbowany na prawdziwym Macu. Jeśli coś pójdzie nie tak, daj nam znać w dyskusjach.

### Docker

Aby uruchomić layerling na komputerze, NAS-ie (Synology, Unraid itd.) albo serwerze domowym bez instalowania Node.js, użyj gotowego obrazu **`henmedia/layerling`** z Docker Hub (także **`ghcr.io/henmedia/layerling`**, ten sam obraz). Każde wydanie publikuje go dla amd64 i arm64 (Raspberry Pi, NAS z ARM) pod numerem wersji i jako `latest`. Aplikacja nasłuchuje na porcie **3000**.

Pierwszy raz z Dockerem? [layerling w Dockerze krok po kroku (po angielsku)](docs/docker/en/docker-step-by-step.md) zaczyna od zera w Windows, macOS albo Linuksie: instaluje Dockera, uruchamia layerling i zapisuje Twoje projekty jako pliki w folderze na Twoim komputerze.

Najszybciej jednym poleceniem:

```bash
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

Opcja `-v` trzyma obrazki podglądu ze strony startowej w woluminie Dockera o nazwie `layerling-thumbnails`, więc przetrwają aktualizację. Bez niej są wewnątrz kontenera i znikają przy każdym jego ponownym utworzeniu (samych projektów to nie dotyczy: leżą w przeglądarce albo w folderze na serwerze). Na NAS-ie z menedżerem kontenerów (Synology Container Manager, Unraid, Portainer) wyszukaj `henmedia/layerling` w jego rejestrze (Docker Hub) albo wpisz `henmedia/layerling:latest`, zmapuj port 3000 i dodaj wolumin dla `/app/.codex/project-thumbnails`. Aby zaktualizować, pobierz obraz ponownie i utwórz kontener od nowa (albo zostaw to Watchtowerowi). Na **Unraid** layerling jest też w sklepie Community Applications: wyszukaj „Layerling” i zainstaluj go kilkoma kliknięciami. Szablon, utrzymywany przez [jbat66](https://github.com/jbat66/unraid-templates), od razu konfiguruje magazyn na serwerze w udziale Unraid.

Tagi obrazu to same numery wersji **bez „v”**: `ghcr.io/henmedia/layerling:1.42.0`, podczas gdy wydanie na GitHubie nazywa się `v1.42.0`. Polecenie pull pobiera tylko nowy obraz. Kontener, który już istnieje, dalej działa na starym, dopóki nie zostanie usunięty i utworzony ponownie:

```bash
docker pull ghcr.io/henmedia/layerling:latest
docker stop layerling
docker rm layerling
docker run -d --name layerling -p 3000:3000 -v layerling-thumbnails:/app/.codex/project-thumbnails --restart unless-stopped ghcr.io/henmedia/layerling:latest
```

`docker inspect -f '{{index .Config.Labels "org.opencontainers.image.version"}}' layerling` pokazuje, którą wersję naprawdę uruchamia kontener. Jeśli zamontowałeś folder dla magazynu na serwerze, dodaj ponownie tę samą opcję `-v`.

Aby zamiast tego samemu zbudować obraz, użyj dołączonych plików [`Dockerfile`](docker/Dockerfile) i [`compose.yml`](docker/compose.yml):

1. **Zainstaluj Dockera.** W Windows albo macOS zainstaluj i uruchom [Docker Desktop](https://www.docker.com/products/docker-desktop/). W Linuksie albo na NAS-ie potrzebujesz Dockera z Compose (`docker compose` albo samodzielnego `docker-compose`).
2. **Pobierz pliki.** Pobierz repozytorium jako ZIP ([Code → Download ZIP](https://github.com/henmedia/layerling/archive/refs/heads/main.zip)) i je rozpakuj albo je sklonuj:
   ```bash
   git clone https://github.com/henmedia/layerling.git
   cd layerling
   ```
3. **Uruchom.** W folderze projektu otwórz terminal (np. PowerShell w Windows) i uruchom:
   ```bash
   docker compose -f docker/compose.yml up -d --build
   ```
   Ze starszym, samodzielnym programem pisz `docker-compose` zamiast `docker compose`. Docker buduje obraz i uruchamia kontener w tle (`-d`). Pierwsze budowanie trwa około 2-3 minut. Bez `--build` to samo polecenie pobiera zamiast tego gotowy obraz.
4. **Otwórz.** Na tym samym komputerze pod adresem **`http://localhost:3000/`**, z innych urządzeń w Twojej sieci pod adresem **`http://<IP-TWOJEGO-SERWERA>:3000/`**.

Codzienne polecenia:

- **Zatrzymanie:** `docker compose -f docker/compose.yml down`
- **Ponowne uruchomienie:** `docker compose -f docker/compose.yml up -d`
- **Aktualizacja** (po pobraniu nowego kodu albo rozpakowaniu nowego ZIP): `docker compose -f docker/compose.yml up -d --build`, a z gotowym obrazem `docker compose -f docker/compose.yml pull` i potem `up -d`

**Instalacja jako aplikacja i praca offline wymagają https oraz eksportu statycznego.** Przeglądarka instaluje aplikację i zachowuje ją do pracy offline tylko pod adresem `https://` albo na `localhost`. Pod zwykłym adresem `http://192.168.x.x:3000` nie oferuje ani jednego, ani drugiego (layerling ukrywa tam swoją wskazówkę o instalacji). Nawet z https pliki offline (`sw.js`) są zapisywane tylko w eksporcie statycznym (zobacz [Hosting statyczny](#hosting-statyczny-zwykłe-pliki-na-serwerze-www)), a nie w tym obrazie, który uruchamia wersję serwerową. Do instalacji i pracy offline w sieci serwuj eksport statyczny przez https. Aby mieć adres https przed kontenerem, użyj odwrotnego proxy, takiego jak Caddy albo nginx, z certyfikatem (na przykład z mkcert).

Obraz uruchamia `node apps/web/server.js` w trybie produkcyjnym, więc mostek MCP jest tam wyłączony, dopóki go nie włączysz (zobacz [Dostęp klienta AI do kopii na NAS-ie lub serwerze](#dostęp-klienta-ai-do-kopii-na-nas-ie-lub-serwerze)). Aby udostępnić wspólny folder projektów, podepnij katalog z prawem zapisu i ustaw w `compose.yml` zmienną `LAYERLING_SHARED_PROJECTS_DIR` na ścieżkę wewnątrz kontenera, pod którą jest zamontowany, na przykład `./shared-projects:/shared-projects` z `LAYERLING_SHARED_PROJECTS_DIR: "/shared-projects"` (ścieżki względne w `docker/compose.yml` liczą się względem `compose.yml`, więc `./shared-projects` oznacza w repozytorium `docker/shared-projects`; zobacz [Wspólne projekty w sieci](#wspólne-projekty-w-sieci)). Kontener działa jako użytkownik o numerze 999, więc ten użytkownik musi mieć prawo zapisu do folderu: `sudo chown 999:999 docker/shared-projects` albo dodaj do usługi `user: "1000:1000"` (numery Twojego użytkownika i grupy, pokazują je `id -u` i `id -g`), żeby kontener działał jako Ty. Bez tego folder pokazuje się na stronie startowej, ale nic nie da się w nim zapisać. Po zmianie uruchom `docker compose -f docker/compose.yml up -d`: `docker compose -f docker/compose.yml restart` zachowuje stare ustawienie. `docker exec <kontener> printenv LAYERLING_SHARED_PROJECTS_DIR` pokazuje to, które obowiązuje.

Aby trzymać każdy projekt w tym folderze, a żadnego w przeglądarce, jest pełny poradnik po angielsku i niemiecku z własnym plikiem compose i skryptem aktualizacji, który sprawdza konfigurację, robi kopię zapasową folderu i cofa nieudaną aktualizację: [docs/docker](docs/docker/README.md), autorstwa Jürgena Kellera. Z `LAYERLING_NEW_DESIGNS_ON_SERVER: "always"` wszystko, co tworzy projekt, trafia do folderu na serwerze: kafelek, otwarcie albo import pliku, przywrócenie kopii zapasowej (z jej folderami), duplikowanie i stan wzięty z historii, a Nowy folder na stronie startowej tworzy folder na serwerze.

Aby wybrać motyw kolorów, który ludzie dostają przy pierwszej wizycie, ustaw `LAYERLING_DEFAULT_THEME` na `system`, `light`, `dark`, `graphite` albo `silver` (w ten sam sposób, w `compose.yml` albo w środowisku `npm run start`). Kto już kiedyś otworzył layerling, zachowuje motyw, który ma jego przeglądarka, a każdy może go nadal zmienić przełącznikiem motywu. Bez tego ustawienia motyw podąża za systemem. Kopia serwowana jako zwykłe pliki nie ma serwera, który by to odczytał, więc tam to nie działa.

Na zajęcia albo warsztaty z dziećmi `LAYERLING_SIMPLE_MODE` uruchamia layerling w trybie prostym: wstążka zachowuje narzędzia, których używa warsztat, biblioteka kształtów krótką listę, przyciski są większe, a strona startowa pokazuje projekty bez aktualności, bez tekstu powitalnego i bez odnośników poza layerling. `true` to punkt wyjścia dla osób, które nie wybrały same (w ustawieniach jest przełącznik, a wyjście z trybu wymaga przytrzymania przez dwie sekundy), a `always` obowiązuje wszystkich i zabiera przełącznik. Odnośnik zakończony `?mode=simple` włącza go na urządzeniu, które go otworzy, a `?mode=full` wyłącza. Ustawia się go tak samo jak pozostałe, a kopia serwowana jako zwykłe pliki nie ma serwera, który by go odczytał (odnośnik i ustawienie działają tam nadal).

Przy włączonym wspólnym folderze `LAYERLING_NEW_DESIGNS_ON_SERVER` sprawia, że nowe projekty zaczynają się na serwerze: `true` to punkt wyjścia dla osób, które nie wybrały same (mogą odznaczyć **Nowe projekty na serwerze** na stronie startowej), a `always` obowiązuje wszystkich i blokuje zaznaczenie. Ustawia się je tak samo, a kopia serwowana jako zwykłe pliki nie ma serwera, który by je odczytał.

Za odwrotnym proxy z domeną proxy musi przekazywać oryginalne nagłówki `Host` i `X-Forwarded-Proto` (nginx: `proxy_set_header Host $host;` i `proxy_set_header X-Forwarded-Proto $scheme;`), w przeciwnym razie zapis na serwerze jest odrzucany z komunikatem „Shared projects only accept requests from this site.”. Jeśli proxy przepisuje host i nie możesz tego zmienić, wpisz adres, którego ludzie używają, w `LAYERLING_ALLOWED_ORIGINS` (rozdzielone przecinkami, na przykład `https://layerling.example.com`).

### Hosting statyczny: zwykłe pliki na serwerze WWW

Każdy serwer WWW może serwować layerling jako zwykłe pliki. Nie działa na nim żaden Node.js. Zbuduj pliki raz na komputerze, który ma Node.js (zobacz [Czego potrzebujesz](#czego-potrzebujesz)):

```bash
npm install
npm run export
```

Gotowa strona jest w **`apps/web/.next-export/`**. Skopiuj **zawartość** tego folderu (a nie sam folder) do katalogu głównego dokumentów serwera WWW, tak żeby `index.html` leżał bezpośrednio w nim.

Cztery rzeczy, które warto wiedzieć:

- **layerling potrzebuje własnego adresu.** Pliki odwołują się do siebie ścieżkami zaczynającymi się od katalogu głównego (`/_next/...`), więc layerling musi być serwowany w katalogu głównym adresu, takiego jak `https://layerling.example.com/` albo `http://192.168.0.5:8080/`. Nie działa w podfolderze (`https://example.com/layerling/`) i nie da się go otworzyć z dysku (`file://`). Jeśli widzisz tylko blok zwykłego tekstu bez żadnego stylu, pliki skryptów i stylów się nie wczytały: otwórz narzędzia deweloperskie przeglądarki (F12), na karcie Sieć poszukaj czerwonych wpisów `/_next/...` i porównaj ich adres z miejscem, w którym leżą pliki.
- **Foldery zaczynające się od podkreślnika muszą być serwowane.** Niektóre serwery je ukrywają (na przykład GitHub Pages bez pliku `.nojekyll`), a `_next` zawiera cały program.
- **Szybki test na własnym komputerze:** `npx serve apps/web/.next-export` i otwórz adres, który wypisze.
- **Instalacja jako aplikacja i praca offline wymagają https.** Eksport zawiera pliki offline (`sw.js`), ale przeglądarka używa ich tylko pod adresem `https://` albo na `localhost`, a nie pod zwykłym adresem `http://` w Twojej sieci.

### Profile edytora

Opcjonalny profil edytora zmienia wstążkę 3D i wybrane opcje narzędzi dla tej strony. Aby wypróbować [przykładowy profil](docs/examples/editor-profile.json) w lokalnej kopii repozytorium:

```sh
LAYERLING_EDITOR_PROFILE="$(cat docs/examples/editor-profile.json)" npm run dev
```

Otwórz edytor, dodaj prostopadłościan i go zaznacz. Prosta wstążka używa zwykłego rozmiaru ikon. **Sprawdź wydruk** jest widoczne, a **Pokrywka** i **Przeguby flexi** są ukryte. Otwórz **Zaokrąglenie**, aby zobaczyć promień początkowy 2 mm na prostopadłościanie wystarczająco dużym na niego. Opcja **Tylko widoczne krawędzie** jest ukryta i włączona.

- `version` musi wynosić `1`. Opcjonalne `base` o wartości `simple` albo `full` wybiera ten układ dla tej strony, przed wyborem w przeglądarce i domyślną wartością serwera Node. Pomiń je, aby zachować zwykły przełącznik trybu.
- Ustaw `enlargeInSimpleMode: false`, aby używać tego samego paska narzędzi, menu kształtów i rozmiarów elementów sterujących co w trybie pełnym. Wybór rozmiaru paska narzędzi w przeglądarce nadal obowiązuje.
- W `tools` wartość `visible: true` albo `false` nadpisuje układ dla narzędzi w sekcjach schowka, historii, łączenia, modyfikacji, rozmieszczania i druku wstążki 3D, a także dla `import`. Użyj identyfikatora narzędzia (atrybut `data-layerling-tool` na zwykłych przyciskach wstążki). Ustawienia wstążki nadal mogą ukrywać albo zmieniać kolejność narzędzi dostępnych w aktywnym profilu. Widoczne narzędzie nadal wymaga zwykłego zaznaczenia. Nieznane wpisy nie mają żadnego skutku.
- W `tools.fillet.options` wartość `amount.default` to promień w milimetrach. Pierwszeństwo ma prawidłowy zapamiętany promień, a gdy żaden nie pasuje do bryły, używana jest wartość początkowa samego narzędzia. `onlyVisibleEdges` przyjmuje `visible`, logiczne `default` i `locked`. Blokada wymaga wartości domyślnej i ma pierwszeństwo przed zapamiętaną wartością.
- Profile wpływają na wstążkę i powiązane opcje okien. Menu kontekstowe, skróty klawiszowe, kształty i kamera działają normalnie. Do kontroli dostępu do projektów używaj autoryzacji hosta.

`LAYERLING_EDITOR_PROFILE` jest odczytywany przez układ podczas generowania HTML. Ustaw go przed uruchomieniem serwera deweloperskiego albo zbudowaniem produkcyjnego HTML, także eksportu statycznego. Hosty, które same generują HTML, mogą zamiast tego dostarczyć jeden element `<script type="application/json" id="layerling-editor-profile">…</script>` w nagłówku dokumentu przed skryptami layerling. W serializowanym JSON zamieniaj dosłowne `<` na `\u003c`. Profile są niezależne od plików projektów i ustawień przeglądarki i są odczytywane raz przy wczytaniu strony. Dla profili per konto serwuj spersonalizowany HTML z prywatnej, niebuforowanej strony poza pamięcią offline statycznego service workera, na przykład z punktu wejścia w PHP.

### Wspólne projekty w sieci

Sam layerling to tylko pliki, więc wspólny folder wymaga na serwerze czegoś, co potrafi zapisywać. Są dwie drogi i potrzebujesz tylko jednej z nich: **Node albo Docker** (ta część, z `LAYERLING_SHARED_PROJECTS_DIR`) albo **zwykły serwer WWW z PHP** (folder `store`, niżej). Serwer WWW, który serwuje pliki bez żadnego z nich (`npx serve`, nginx albo Apache bez PHP), dobrze pokazuje layerling, ale nie ma folderu na serwerze.

Jeśli uruchamiasz layerling przez `npm run dev` albo `npm run start` na maszynie, którą inni otwierają w przeglądarce, może on oferować
wspólny folder na projekty `.lyl`. `npm run start` serwuje to, co zbudowało `npm run build`, więc najpierw raz to uruchom. Ustaw `LAYERLING_SHARED_PROJECTS_DIR` na katalog, do którego może zapisywać użytkownik uruchamiający layerling (folder w `/srv` często należy do roota, zrób własny albo zmień jego właściciela), i uruchom:

```bash
LAYERLING_SHARED_PROJECTS_DIR=/srv/layerling-projects npm run start
```

Strona startowa pokazuje wtedy projekty na dwóch kartach: **Serwer** dla wspólnego folderu i **Przeglądarka** dla projektów
tej przeglądarki. Przy otwartej karcie Serwer **Utwórz nowy projekt 3D** zaczyna projekt w folderze na serwerze, w którym jesteś, **Nowy
folder** tworzy podfolder, a ścieżka pod kartami mówi, gdzie jesteś, i prowadzi z powrotem. Projekty przenosisz, przeciągając
je na folder albo na krok ścieżki, albo przez **Przenieś do …** w ich menu. Projekt z Twojej przeglądarki trafia
na serwer przez przeciągnięcie jego karty na kartę Serwer albo przez **Wyślij na serwer** w jego menu. Folder wędruje tak
samo, ze wszystkim, co w nim jest, i zostaje folderem na serwerze. Droga powrotna to
**Przenieś do tej przeglądarki** w menu projektu na serwerze albo przeciągnięcie jego karty na kartę Przeglądarka: projekt żyje wtedy
tylko w tej przeglądarce i opuszcza folder na serwerze, także dla innych.

Dwa przyciski na stronie startowej oszczędzają przenoszenia projektów po jednym: **Przenieś wszystkie na serwer** przenosi naraz każdy projekt tej przeglądarki do folderu na serwerze, w tych samych folderach, a zaznaczenie **Nowe projekty na serwerze** sprawia, że każdy nowy projekt zaczyna się w folderze na serwerze, więc zapisuje się tam od pierwszej zmiany. Przy **Przenieś wszystkie na serwer** projekt, którego nazwa jest już zajęta na serwerze, zostaje w przeglądarce; nowy projekt dostaje nazwę, która jest jeszcze wolna.

Pole wyszukiwania na górze przeszukuje cały folder na serwerze, a nie tylko ten, w którym stoisz. Każdy wynik mówi,
który folder go zawiera, a ten folder jest przyciskiem: jedno kliknięcie i jesteś tam, z wyczyszczonym wyszukiwaniem. Foldery też
są znajdowane po nazwie. Podczas wyszukiwania kafelek serwera na stronie startowej mówi, ile wyników na Ciebie tam
czeka.

**Duplikuj** w menu projektu tworzy jego kopię. Na serwerze kopiowany jest sam plik, obok oryginału i
pod wolną nazwą, razem z obrazkiem. Nic nie jest pakowane od nowa, więc kopia niesie dokładnie geometrię oryginału. W
Twojej przeglądarce kopia staje się osobnym projektem, z tymi samymi kształtami, tą samą historią i własnym obrazkiem podglądu,
i nie należy do nikogo na serwerze.

**Otwórz kopię** w tym samym menu robi to samo i od razu otwiera kopię, do wypróbowania czegoś: oryginał
zostaje taki, jaki był, cokolwiek zrobisz w kopii.

Projekt, który żyje na serwerze, zapisuje się tam z powrotem sam, pięć sekund po ostatniej zmianie i gdy wychodzisz z
edytora. Miniatury trafiają obok plików do `.thumbnails`, podobnie jak opisy projektów. Projekty, które są tylko w Twojej przeglądarce, zostają tam nietknięte.

Własne kształty zapisane na serwerze trafiają do folderu o nazwie `Custom shapes` na górze magazynu, każdy jako jeden `.lyl` ze swoim
obrazkiem. layerling tworzy go przy pierwszym takim kształcie. To zwykły folder, więc pokazuje się na stronie startowej, a
kształt w nim otwiera się i zapisuje jak każdy projekt. Ani droga przez Node, ani `store.php` nie potrzebują do tego niczego dodatkowego.

Ustawienia zapisane przyciskiem „Ustaw jako domyślne dla nowych projektów” w ustawieniach obszaru roboczego też są przechowywane w magazynie, jako `.settings/default.json`
(ukryty folder, którego strona startowa nie pokazuje). Przeglądarka, która straciła własne, bo jej dane zostały wyczyszczone albo jest to
inna przeglądarka, pobiera je przy wczytaniu strony startowej, więc nowy projekt znów od nich zaczyna. Jest jedno ustawienie domyślne dla
całego magazynu, a wygrywa ostatnie zapisane w dowolnej przeglądarce. Usuń plik, aby wrócić do własnych ustawień każdej przeglądarki.

Otwarcie projektu z serwera daje Ci prywatną lokalną kopię roboczą. Zapis z powrotem najpierw sprawdza wersję na serwerze.
Jeśli w międzyczasie ktoś inny zmienił plik, layerling odmawia nadpisania go i prosi o przeładowanie albo zapis
pod inną nazwą. Po ponownym otwarciu ze strony startowej projekt ma pliki, notatki i pomiary z obu stron.
Jeśli po obu stronach zmieniły się także bryły, otwiera się wersja z serwera, a Twoja zostaje w przeglądarce jako osobny
projekt, z komunikatem, który podaje jego nazwę. To wspólny magazyn plików, a nie jednoczesna edycja.

Za odwrotnym proxy z uwierzytelnianiem (takim jak Authelia, oauth2-proxy, Cloudflare Access albo HTTP Basic Auth) ustaw `LAYERLING_USER_HEADER` na nagłówek, który ustawia Twoje proxy (np. `LAYERLING_USER_HEADER=X-Forwarded-Email` albo w Apache `SetEnv LAYERLING_USER_HEADER Remote-User`), aby oddzielić projekty każdego użytkownika w `.users/<user>/`. Jest to bezpieczne tylko wtedy, gdy layerling jest osiągalny wyłącznie przez proxy, tak żeby nikt nie mógł wysyłać dowolnych nagłówków bezpośrednio do serwera.

Proste nazwy logowania (`a-z`, `0-9`, `_.-`, do 80 znaków) oraz zwykłe adresy e-mail (`<lokalna>@<domena>`, zapisywane jako `<lokalna>_at_<domena>`) zachowują dotychczasową nazwę folderu bez zmian. Nazwy z innymi znakami (np. znakami diakrytycznymi, pismem niełacińskim, `+` albo kropką na końcu), nazwy urządzeń systemu Windows oraz nazwy dłuższe niż 80 znaków otrzymują nazwę `<czytelna-część>~<suma-kontrolna>` (albo `user~<suma-kontrolna>`, jeśli nie pozostają żadne znaki ASCII), dzięki czemu różne nazwy nigdy nie trafiają do tego samego folderu, a `LAYERLING_TEACHERS` porównuje pełną nazwę logowania. Po aktualizacji istniejące foldery pod wcześniejszą skróconą nazwą nigdy nie są automatycznie przenoszone ani usuwane; przy pierwszym logowaniu takiego użytkownika serwer tworzy nowy folder i zapisuje w dzienniku jedną linię wskazującą `.users/<stary>` oraz `.users/<nowy>`. Sprawdź, do kogo należy wcześniejszy folder, usuń pusty folder `.users/<nowy>` i zmień nazwę `.users/<stary>` na `.users/<nowy>` (albo przenieś pliki do `.users/<nowy>`).

#### Bez Node: folder `store`

Instalacja serwowana jako eksport statyczny, czyli zwykłe pliki na serwerze WWW, sama niczego nie może zapisać. Na ten przypadek
z eksportem dostarczany jest `store.php`. Utwórz obok `index.html` folder o nazwie `store`, do którego serwer WWW może zapisywać,
a layerling zaoferuje ten sam wspólny magazyn co wyżej, razem z folderami. Bez tego folderu funkcja pozostaje niewidoczna,
a krótki poradnik w edytorze wyjaśnia, jak ją włączyć. Serwer WWW potrzebuje PHP.

PHP domyślnie ogranicza wysyłane pliki (`upload_max_filesize` i `post_max_size`, kilka megabajtów), a duży projekt albo kopia zapasowa
wielu projektów może być większa. `store.php` mówi wtedy, na który limit trafił i ile on wynosi. Podnieś oba w `php.ini` albo w
obrazie Dockera plikiem takim jak `uploads.ini` w `/usr/local/etc/php/conf.d/` (`upload_max_filesize = 512M`, `post_max_size = 512M`).

Folder **nie ma logowania**: kto może otworzyć stronę, może czytać, zapisywać i usuwać to, co w nim jest. W sieci domowej albo
w warsztacie o to właśnie chodzi. Na stronie dostępnej publicznie zabezpiecz go albo go pomiń.

Niczego w folderze nie należy otwierać po adresie: layerling czyta go i zapisuje tylko przez `store.php`.
W Apache `store.php` zapisuje w folderze plik `.htaccess`, który odrzuca każde bezpośrednie żądanie. Apache czyta go tylko tam, gdzie
pozwala na to `AllowOverride` (domyślna wartość Debiana dla `/var/www` to `None`, która go ignoruje), a nginx i inne serwery nigdy,
więc zablokuj tam dostęp do `store/` sam (w Apache: `<Directory /var/www/html/store> Require all denied </Directory>`,
w nginx: `location /store/ { deny all; }`). `store.php` sprawdza też każdy zapisywany eksport, więc plik, który mógłby się uruchomić w
przeglądarce, jest odrzucany w każdym przypadku.

Folder może też leżeć poza katalogiem głównym serwera WWW, gdzie nie sięga do niego żaden adres, z `.htaccess` czy bez: ustaw
`LAYERLING_SHARED_PROJECTS_DIR`, to samo ustawienie, które czyta serwer Node, na jego ścieżkę: w Apache przez
`SetEnv LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects`, w nginx przez
`fastcgi_param LAYERLING_SHARED_PROJECTS_DIR /var/layerling-projects;`, w Dockerze jako zmienną środowiskową
kontenera. Ten folder zajmuje wtedy miejsce `store`. On też musi istnieć i mieć prawo zapisu dla serwera WWW.

Jedna rzecz do zapamiętania przy wdrażaniu: jeśli kopiujesz eksport opcją, która usuwa wszystko, co nadmiarowe (`rsync
--delete`, `robocopy /MIR`, WinSCP `-delete`), wyklucz wprost `store`, inaczej każda aktualizacja wymaże projekty.

### Szkoły i zajęcia w klasie

Na lekcjach, warsztatach i w pracowniach makerspace powyższe opcje łączą się w kompletną konfigurację szkolną na własnym serwerze (zobacz też [layerling w szkołach i na zajęciach](https://layerling.com/guide/pl/offline-and-install.html#using-layerling-in-schools-and-classes) w instrukcji):

- **Uproszczony interfejs i widok w stylu Tinkercada:** Ustaw `LAYERLING_SIMPLE_MODE=always` (albo otwórz `?mode=simple`), aby uzyskać okrojony pasek narzędzi z większymi przyciskami i bez zewnętrznych odnośników, albo użyj `LAYERLING_EDITOR_PROFILE` ([Profile edytora](#profile-edytora)), aby dobrać dokładny zestaw narzędzi na wstążce i ustawienia domyślne dla danej klasy. W ustawieniach **Klasyczny wygląd** odwzorowuje siatkę, linie krawędzi i górne oświetlenie z Tinkercada, a **Zaznacz przed przesunięciem** chroni przed przypadkowym przeciągnięciem.
- **Centralny zapis zamiast danych lokalnych w przeglądarce:** Podłącz `LAYERLING_SHARED_PROJECTS_DIR` i ustaw `LAYERLING_NEW_DESIGNS_ON_SERVER=always` ([`docs/docker`](docs/docker/README.md)), aby każdy projekt zapisywał się jako plik `.lyl` na serwerze szkolnym lub w chmurze, a nie w poszczególnych przeglądarkach w pracowni.
- **Lekcje startowe i częściowe projekty:** Umieść częściowy plik `.lyl` – z przypiętymi **Notatkami** na płaszczyźnie roboczej lub bryłach oraz kartami pracy w sekcji **Załączniki** (`.md`, `.txt`, obrazy lub PDF) – we wspólnym folderze, skąd uczniowie wybiorą **Otwórz kopię**, albo rozdaj plik `.lyl` bezpośrednio.
- **Foldery dla poszczególnych uczniów i dostęp dla nauczyciela:** W zaufanej sieci lokalnej w klasie podfoldery dla klas lub uczniów pozwalają nauczycielowi otworzyć dowolny projekt ze strony startowej. Aby uczniowie logowali się indywidualnie, postaw przed layerlingiem odwrotne proxy z uwierzytelnianiem (HTTP Basic Auth albo szkolne SSO, takie jak Authelia, oauth2-proxy czy Cloudflare Access) i ustaw `LAYERLING_USER_HEADER`: każdy uczeń widzi tylko własny folder `.users/<user>/`, a nauczyciel może przeglądać, przygotowywać pliki startowe i otwierać dowolny plik `.users/<user>/*.lyl` na serwerze. Wbudowane kody klas, konta uczniów w samym layerlingu ani listy ukończonych samouczków LMS nie wchodzą w skład programu.
- **Dostęp dla nauczyciela:** Wpisz w `LAYERLING_TEACHERS` nazwy logowania nauczycieli, oddzielone przecinkami (na przykład `LAYERLING_TEACHERS=nauczyciel@szkola.pl`). Ich karta serwera pokaże wtedy folder **Uczniowie** z folderami wszystkich uczniów, tylko do odczytu: otwarcie projektu ucznia tworzy kopię we własnym folderze nauczyciela, a plik ucznia pozostaje bez zmian.
- **Narzędzie klasowe wokół layerling:** Strona osadzająca Twoją kopię w `<iframe>` może otworzyć projekt zalogowanego użytkownika i dowiedzieć się o zapisaniu projektu, jeśli podasz jej adres źródłowy w `LAYERLING_EMBED_HOST_ORIGINS` (na przykład `LAYERLING_EMBED_HOST_ORIGINS=https://klasa.example.org`, kilka oddzielonych przecinkami). Wyłączone, gdy puste; zobacz [`docs/EMBEDDING.md`](docs/EMBEDDING.md).

## Praca nad layerling

Ta droga jest dla Ciebie, jeśli chcesz zmieniać kod.

### Czego potrzebujesz

- Node.js w wersji 22.18 lub nowszej (skrypty instrukcji i czcionek wczytują pliki TypeScript bezpośrednio, czego starsze wersje nie potrafią). Wersja 24 też działa, używa jej obraz Dockera
- npm, dołączony do Node.js

Sprawdź wersje poleceniami `node -v` i `npm -v`. Jeśli te polecenia nie działają, zainstaluj Node.js z oficjalnej
strony Node.js i otwórz terminal ponownie.

### Instalacja i uruchomienie

```bash
git clone https://github.com/henmedia/layerling.git
cd layerling
npm install
npm run dev
```

Nie masz Gita? Naciśnij zielony przycisk **Code** na stronie GitHuba, wybierz **Download ZIP**, rozpakuj, otwórz terminal w
rozpakowanym folderze i zacznij od `npm install`.

Potem otwórz `http://127.0.0.1:3000/`. Zostaw terminal otwarty, dopóki używasz aplikacji. `Ctrl+C` zatrzymuje serwer deweloperski.

Aby otworzyć serwer deweloperski z innego komputera po nazwie, na przykład `http://myhost.local:3000/`, wpisz tę nazwę w zmiennej środowiskowej `LAYERLING_ALLOWED_DEV_ORIGINS` przed uruchomieniem (kilka nazw rozdzielonych przecinkami, `*.local` dla każdej nazwy kończącej się na `.local`). Bez niej serwer deweloperski odpowiada tylko na `localhost` i `127.0.0.1`. Eksport statyczny i `npm run start` jej nie potrzebują.

W Linuksie i macOS `scripts/start-layerling.sh` robi za Ciebie codzienne uruchamianie: najpierw aktualizuje kopię repozytorium (pomija to, jeśli zmieniłeś w niej pliki), uruchamia serwer, czeka, aż odpowie, i potem otwiera przeglądarkę. Uruchom go z dowolnego miejsca, na przykład `~/layerling/scripts/start-layerling.sh`. Potrzebuje Git i Node.js, jak wyżej. Jeśli layerling już działa na tym porcie, tylko otwiera przeglądarkę, zamiast uruchamiać drugi serwer. Port 3000 zajęty przez coś innego? Uruchom go przez `PORT=3100 scripts/start-layerling.sh`. Był wypróbowany w Debianie (bez pulpitu, więc krok z przeglądarką tylko wypisuje adres) i w powłoce Windows. W macOS nie był testowany. Jeśli w Twoim systemie działa źle, daj nam znać w dyskusjach.

### Praca w kontenerze

Wolisz nie instalować Node.js? Pracuj zamiast tego w kontenerze. Potrzebujesz silnika kontenerów z Compose,
czyli `docker compose` albo `podman compose` (bezrootowy Podman z SELinuksem też działa, a flaga `:z` w pliku compose obsługuje
etykiety plików):

```bash
docker compose -f docker/compose.dev.yml up
```

Otwórz `http://127.0.0.1:3000/`. Pierwsze uruchomienie instaluje zależności, a kolejne od razu startują serwer deweloperski z
przeładowaniem na gorąco. Zatrzymaj go przez `Ctrl+C`. Jeśli aktualizujesz zależności i coś wygląda na nieaktualne, usuń `node_modules/` w
folderze projektu i uruchom ponownie.

Uruchamiasz jednocześnie kontener produkcyjny z `docker/compose.yml`? On też używa portu 3000, więc zmień
port po stronie hosta w jednym z nich (np. `"3100:3000"`).

### Przydatne polecenia

| Polecenie | Co robi |
| --- | --- |
| `npm run typecheck` | Sprawdzanie TypeScript |
| `npm run test` | Testy jednostkowe |
| `npm run test:e2e` | Testy end-to-end |
| `npm run build` | Build produkcyjny (`npm run start` go serwuje) |
| `npm run export` | Eksport statyczny do zwykłego hostingu |
| `npm run guide` | Buduje strony instrukcji z `docs/guide` (robią to też eksport i `npm run dev`) |
| `npm run guide:images` | Robi ponownie obrazki instrukcji z działającego programu (wymaga `npm run dev -- -p 3010`; zobacz `docs/guide/README.md`) |
| `npm run printers:update` | Odświeża profile drukarek z profili OrcaSlicer |
| `npm run mcp:layerling` | Uruchamia serwer MCP dla klientów AI (zobacz niżej) |

## Skill MCP layerling

layerling zawiera lokalny serwer MCP dla klientów AI, które obsługują narzędzia MCP. Pozwala agentowi oglądać i sterować działającą
kartą edytora: wypisywać otwarte edytory, odczytywać scenę, tworzyć, zmieniać i zaznaczać obiekty, grupować, ciąć i rozdzielać części, wypisywać
identyfikatory krawędzi CAD, nakładać fazki albo zaokrąglenia, drążyć bryłę, sprawdzać błędy i robić zdjęcia widoku.

**Najprościej: poproś swoją AI.** Podaj swojemu asystentowi AI adres tego projektu, `https://github.com/henmedia/layerling`, i napisz: „Chcę budować z tobą modele 3D w layerlingu przez jego serwer MCP. Skonfiguruj proszę wszystko na moim komputerze”. AI pobierze i zainstaluje layerling, sama połączy się z serwerem MCP i powie, kiedy wszystko będzie gotowe. Potrzebna jest do tego AI, która potrafi pracować na Twoim komputerze, na przykład karta Code w aplikacji Claude, Claude Code, Codex, Antigravity albo Grok Build; czat w przeglądarce niczego nie zainstaluje. Jeśli to nie zadziała, wykonaj kroki poniżej.

Działa z lokalnym serwerem deweloperskim. W buildach produkcyjnych i hostingu statycznym trasa MCP jest wyłączona, chyba że
serwer włączy ją tokenem dostępu ([zobacz niżej](#dostęp-klienta-ai-do-kopii-na-nas-ie-lub-serwerze)). Na layerling.com jest zawsze wyłączona.

1. Uruchom layerling z folderu projektu przez `npm run dev` (zobacz [Instalacja i uruchomienie](#instalacja-i-uruchomienie)).
2. Otwórz kartę edytora, np. `http://127.0.0.1:3000/?editor=1`, albo pomiń ten krok: gdy żaden edytor nie jest otwarty, pierwsze narzędzie, które go potrzebuje, uruchamia przeglądarkę z edytorem (nie dla kopii na NAS-ie albo serwerze; `LAYERLING_MCP_OPEN_EDITOR=0` to wyłącza).
3. Podłącz klienta AI tak, jak opisano niżej. Sam uruchamia serwer MCP przez
   `node scripts/layerling-mcp-server.mjs`.

Najważniejsze narzędzia to `layerling_list_editors`, `layerling_read_scene`, `layerling_list_objects`,
`layerling_shape_settings`, `layerling_create_shape`, `layerling_update_object`, `layerling_list_edges`, `layerling_apply_edge_treatment`,
`layerling_hollow_object`, `layerling_make_lid`, `layerling_make_mold`, `layerling_offset_object`, `layerling_cut_out`, `layerling_punch`, `layerling_array_objects`, `layerling_set_section_view` i `layerling_capture_image`.

### Claude Code

Nic do instalowania: repozytorium zawiera już `.mcp.json`, który rejestruje serwer MCP (stdio) dla tego projektu, więc
Claude Code uruchamia go automatycznie, oraz kopię skilla w `.claude/skills/layerling-mcp-skill/SKILL.md` (Claude Code
szuka skilli w `.claude/skills/<name>/SKILL.md`). Zarówno `.claude/skills/layerling-mcp-skill/SKILL.md`, jak i
`.agents/skills/layerling-mcp-skill/SKILL.md` to prawdziwe kopie `docs/skills/layerling-mcp-skill/SKILL.md`, których
zgodności pilnuje test jednostkowy, a nie dowiązania symboliczne: w systemie Windows bez trybu dewelopera dowiązanie
zapisuje się jako plik tekstowy ze ścieżką. Otwórz folder layerling w Claude Code i poproś:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Claude Desktop

Claude Desktop nie czyta pliku `.mcp.json` ani plików skilli projektu, ale może używać tego samego serwera MCP przez własną
konfigurację. Dodaj tam serwer, biorąc za wzór [`docs/mcp/claude-desktop-config.example.json`](docs/mcp/claude-desktop-config.example.json)
i zastępując ścieżkę skryptu ścieżką bezwzględną na Twoim komputerze. Po ponownym uruchomieniu Claude Desktop poproś:

```text
Use the layerling MCP tools to list open editors, inspect the scene, and modify the selected object.
```

### Codex

Skopiuj skill z `docs/skills/layerling-mcp-skill` do folderu skilli Codex (`~/.codex/skills/layerling-mcp-skill`).

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.codex\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.codex\skills\layerling-mcp-skill"
```

macOS albo Linux:

```bash
mkdir -p ~/.codex/skills
cp -R docs/skills/layerling-mcp-skill ~/.codex/skills/
```

Potem dodaj wpis serwera MCP do konfiguracji Codex, biorąc za wzór [`docs/mcp/codex-config.example.toml`](docs/mcp/codex-config.example.toml)
i zastępując ścieżkę skryptu ścieżką bezwzględną na Twoim komputerze. Uruchom Codex ponownie i poproś:

```text
Use $layerling-mcp-skill to list my open layerling editors and inspect the current scene.
```

### Antigravity

Google Antigravity (aplikacja oraz `agy` w wierszu poleceń) sam znajduje kopię skilla w repozytorium, w `.agents/skills/layerling-mcp-skill`, gdy pracujesz w folderze layerling. Żeby był dostępny w każdym folderze, skopiuj skill do globalnego folderu skilli Antigravity. Od 18 czerwca 2026 Gemini CLI nie działa już z prywatnymi kontami Google (darmowymi, AI Pro i Ultra); zastępuje je Antigravity.

Windows PowerShell:

```powershell
New-Item -ItemType Directory -Force "$env:USERPROFILE\.gemini\config\skills" | Out-Null
Copy-Item -Recurse -Force "docs\skills\layerling-mcp-skill" "$env:USERPROFILE\.gemini\config\skills\layerling-mcp-skill"
```

macOS albo Linux:

```bash
mkdir -p ~/.gemini/config/skills
cp -R docs/skills/layerling-mcp-skill ~/.gemini/config/skills/
```

Potem dodaj serwer do globalnej konfiguracji Antigravity, `~/.gemini/config/mcp_config.json` (w aplikacji: Customizations › Installed › MCP Servers), biorąc za wzór [`docs/mcp/antigravity-config.example.json`](docs/mcp/antigravity-config.example.json) i zastępując ścieżkę skryptu ścieżką bezwzględną na Twoim komputerze. Pliku serwera w folderze projektu Antigravity nie czyta. Zacznij nową rozmowę (jeśli narzędzia się nie pojawią, uruchom Antigravity ponownie) i poproś:

```text
Use the layerling MCP tools to list my open layerling editors and inspect the current scene.
```

### Grok Build

Grok Build, narzędzie wiersza poleceń od xAI (`grok`), odczytuje też plik `.mcp.json` projektu: uruchom je w folderze layerling i serwer jest gotowy. W innym miejscu dodaj go poleceniem `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, podając pełną ścieżkę na Twoim komputerze. Czat Grok na stronie, w aplikacji ani na X tego nie potrafi, bo nie może niczego uruchomić na Twoim komputerze. Sami jeszcze nie testowaliśmy Grok Build.

### For AI assistants setting this up

If a user gave you this repository and asked you to set up layerling so that they can build with you through MCP:

1. Get layerling into a folder `layerling` in the user's home folder: clone `https://github.com/henmedia/layerling` and run `npm install` there. It needs Git and Node.js 22.18 or newer. On Windows, `powershell -ExecutionPolicy Bypass -File scripts/windows-quickstart.ps1 -NoStart` installs both if they are missing, clones, installs and puts a "Start layerling" shortcut on the desktop; on a Mac, `LAYERLING_NO_START=1 sh scripts/mac-quickstart.sh` clones and installs, and names what is missing.
2. Start layerling with `npm run dev` in that folder, as a process that keeps running in the background. It serves `http://127.0.0.1:3000/`, and you can only build while it runs.
3. Register the MCP server in your own client: command `node`, argument the absolute path to `scripts/layerling-mcp-server.mjs`. Claude Code and Grok Build pick up the repo's `.mcp.json` when they work in the layerling folder; for Claude Desktop, Codex and Antigravity use the templates in `docs/mcp/` and the sections above. Antigravity reads MCP servers only from its global `~/.gemini/config/mcp_config.json`, so the path there must be absolute.
4. Install the skill from `docs/skills/layerling-mcp-skill` where your client looks for skills. Claude Code (`.claude/skills`) and Antigravity (`.agents/skills`) find the copies in the repo by themselves.
5. Restart your client if it loads MCP servers only at start, then call `layerling_list_editors`. When no editor is open, the first tool that needs one opens it in the browser.
6. Tell the user that layerling is ready, that layerling has to be running whenever they want to build with you (the desktop shortcut or `npm run dev` starts it), and suggest a first part to build.

### Dostęp klienta AI do kopii na NAS-ie lub serwerze

Kopia, którą hostujesz sam (obraz Dockera na NAS-ie, serwer domowy), może pozwolić klientowi AI sterować jej otwartymi edytorami przez
sieć. Jest to **domyślnie wyłączone**, bo kto może sterować mostkiem, może czytać i zmieniać otwarte projekty. Włącz to
dwoma ustawieniami na serwerze, odczytywanymi przy jego starcie. Gotowy obraz nie wymaga ponownego budowania:

```yaml
environment:
  LAYERLING_MCP_REMOTE: "true"
  LAYERLING_MCP_TOKEN: "a-long-random-secret-of-at-least-16-characters"
```

Bez tokenu o długości co najmniej 16 znaków mostek pozostaje zamknięty. Potem:

1. Otwórz kartę edytora tej kopii w przeglądarce, np. `http://nas:3000/?editor=1`, i zostaw ją otwartą.
2. Podaj klientowi MCP adres i ten sam token: ustaw w jego konfiguracji `LAYERLING_URL=http://nas:3000` i
   `LAYERLING_MCP_TOKEN=<token>` (zobacz przykłady w `docs/mcp`).

Token chroni polecenia: tylko klient, który go wysyła, może wypisywać edytory albo nimi sterować. Strony edytora go nie potrzebują,
ale liczą się tylko wtedy, gdy są stronami tej kopii, otwartymi pod adresem albo nazwą, której może użyć tylko ktoś w Twojej własnej
sieci (adres IP, nazwa bez kropki albo kończąca się na `.local` lub `.lan`). Dzięki temu strona w
internecie nie sięgnie przez Twoją przeglądarkę do Twojego NAS-a. Jeśli otwierasz kopię pod prawdziwą domeną, na przykład za
odwrotnym proxy, wpisz ją w `LAYERLING_MCP_ALLOWED_HOSTS` (rozdzielone przecinkami). Używaj tego w sieci, której ufasz, a poza nią używaj HTTPS:
token jest przesyłany w nagłówku.

## Współpraca

Wkład jest mile widziany i nie musisz zajmować się drukiem 3D, żeby pomóc: liczy się też jaśniejsze zdanie w tym README.
Dobre miejsca na początek:

- poprawki błędów edytora
- przypadki testowe geometrii i operacji logicznych
- przypadki brzegowe importu i eksportu (STL, OBJ, 3MF, STEP, SVG, DXF)
- dopracowanie interfejsu
- zrzuty ekranu i filmy do dokumentacji
- poprawa dostępności i wydajności

Przed otwarciem pull requesta przeczytaj [.github/CONTRIBUTING.md](.github/CONTRIBUTING.md). Co zmieniło się w każdej wersji, opisuje
[lista zmian](docs/CHANGELOG.md).

## Bezpieczeństwo

Nie zgłaszaj problemów związanych z bezpieczeństwem w publicznych zgłoszeniach. Sposób zgłaszania opisuje [.github/SECURITY.md](.github/SECURITY.md).

## Skąd to się wzięło

layerling to fork projektu [SketchForge-3D](https://github.com/Formsmith746/SketchForge-3D) autorstwa Formsmith746 i współtwórców SketchForge.
Fork powstał 16 września 2026 z SketchForge 1.0.9. SketchForge pozostaje świetnym projektem i
powodem, dla którego ten istnieje.

## Znaki towarowe

Tinkercad jest znakiem towarowym firmy Autodesk, Inc. layerling jest niezależnym projektem i nie jest powiązany z Autodesk, popierany ani sponsorowany przez tę firmę.

### Nazwa layerling i oficjalna strona

Kod jest wolnym oprogramowaniem na licencji AGPL: możesz go kopiować, zmieniać i uruchamiać, o ile przestrzegasz licencji.
Licencja nie daje ci prawa do używania nazwy „layerling”, jej logo ani wyglądu dla innego produktu (zob. sekcję 7e
licencji, która dopuszcza to zastrzeżenie). Jeśli publikujesz fork lub kopię, nadaj jej proszę własną nazwę i własne logo
i wyraźnie napisz, że to niezależna wersja, a nie oficjalna.

Jedyną oficjalną stroną jest **https://layerling.com**. Inne strony, które używają tej nazwy lub osadzają edytor, nie są
prowadzone przez ten projekt i nie możemy ręczyć za to, co robią. layerling nie wymaga konta i nie ma kont w mediach
społecznościowych: profil, który nazywa się „layerling official”, to nie my.

## Licencja

Copyright (C) 2026 layerling contributors.
Copyright (C) 2026 SketchForge contributors.

layerling jest zmodyfikowaną wersją SketchForge-3D i jest udostępniany na licencji **GNU Affero General Public License v3.0 only**
(`AGPL-3.0-only`), tej samej co oryginał. Zobacz [LICENSE](LICENSE).

Jeśli modyfikujesz layerling i pozwalasz ludziom korzystać ze zmodyfikowanej wersji przez sieć, sekcja 13 licencji wymaga, abyś
zaoferował im odpowiadający jej kod źródłowy. Panel ma do tego odnośnik **GitHub**: ustaw
`NEXT_PUBLIC_SOURCE_CODE_URL` podczas budowania na publiczny adres źródeł, z których powstał Twój build.

Tłumaczenie angielskiego brajla stopnia 2 (UEB) korzysta z [liblouis](https://github.com/liblouis/liblouis) 3.40.0 (zbudowanego bez zmian do WebAssembly w `apps/web/public/liblouis/`), na licencji **GNU Lesser General Public License v2.1 or later** (`LGPL-2.1-or-later`; zob. `apps/web/public/liblouis/COPYING.LESSER`).
