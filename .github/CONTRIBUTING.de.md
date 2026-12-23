# Mitmachen

*[English](CONTRIBUTING.md) · **Deutsch***

Danke, dass du layerling besser machen willst.

## Lokal einrichten

```bash
npm install
npm run dev
```

Die App läuft standardmäßig unter `http://127.0.0.1:3000/`.

## Bevor du einen Pull Request öffnest

- Halte Änderungen auf ein Thema begrenzt.
- Vermeide Umbauten, die nichts damit zu tun haben.
- Führe `npm run typecheck` und `npm test` (die Unit-Tests) aus. Die CI prüft beides, danach `npm run test:e2e`, den
  Produktions-Build und den statischen Export, und schlägt fehl, wenn ein Build-Schritt eine eingecheckte Datei geändert hat.
- Texte der Oberfläche oder der Anleitung geändert: Führe `npm run guide` und `npm run i18n:status` aus. Das Graphit-Design
  wird bei jedem Start des Entwicklungsservers und jedem Build aus `globals.css` erzeugt; bei laufendem Server zeigt
  `npm run theme:graphite` eine geänderte Farbe in Graphit.
- Teste den Editor-Ablauf, den du geändert hast, von Hand.
- Füge bei Änderungen an der Oberfläche nach Möglichkeit Bildschirmfotos oder kurze Aufnahmen bei.
- Weise auf Änderungen an Speicherung, Import, Export, Gruppierung oder Rückgängig/Wiederholen ausdrücklich hin.

## Neue Funktionen

- **Exakte CAD-Körper.** Eine neue Form oder ein Werkzeug, das Körper erzeugt, baut wo immer möglich einen exakten
  B-Rep-Körper, nicht nur ein Anzeigenetz.
- **Der STEP-Export klappt.** Die neue Form oder das Ergebnis steht mit echten Flächen in der exportierten STEP-Datei,
  und ein Test zeigt es. Ein Netz ist nur der Rückfall, wenn der CAD-Kern es nicht kann; schreib das dann in den Pull
  Request.
- **Über MCP verfügbar.** Jede neue Funktion lässt sich auch über den MCP-Server nutzen
  (`scripts/layerling-mcp-tools.mjs`), mit dort beschriebenen Einstellungen.
- **Sprachen.** Englische Texte genügen. Übersetzungen und die Anleitung in weiteren Sprachen sind willkommen, aber
  nicht verlangt; sonst ergänzt sie der Maintainer. Typprüfung und Unit-Tests melden einen Text, der in einer anderen
  Sprache fehlt. Bei neuen Texten ist das zu erwarten und hält deinen Pull Request nicht auf.

## Editor-Profile für Werkzeuge

Wenn ein Betreiber ein Werkzeug für einen Workshop oder einen ähnlichen Einsatz anpassen möchte,
kann das Werkzeug seine Einstellungen über ein [Editor-Profil](../README.md#editor-profiles)
anbieten. Als Vorlage dient [Abrunden im Beispielprofil](../docs/examples/editor-profile.json).

## Bereiche, die Sorgfalt verlangen

- STL-Import und -Export
- Transformationen importierter Netze
- Gruppieren, Abziehen von Löchern und Auflösen
- Rückgängig-Verlauf
- Projektspeicherung und Vorschaubilder im Dashboard
- Anfasser an Formen, Einrasten und Maße gedrehter Objekte

## Stil

- Nutze vorhandene Muster des Projekts, bevor du neue Abstraktionen einführst.
- Halte Verhalten der Oberfläche in der zuständigen Komponente, solange es nicht geteilt wird.
- Verwende TypeScript-Typen statt lose geformter Objekte, wo es sinnvoll ist.
- Halte Kommentare kurz und nützlich.

## Lizenz für Beiträge

Sofern nicht ausdrücklich schriftlich anders vereinbart, lizenzierst du deinen Beitrag mit dem Einreichen unter der GNU Affero General Public License v3.0 only (`AGPL-3.0-only`). Siehe [LICENSE](../LICENSE).
