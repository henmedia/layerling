---
title: Mit einer KI bauen (MCP)
summary: Wie ein KI-Assistent wie Antigravity, Claude oder Codex in deinem geöffneten Editor Formen anlegt, ändert, gruppiert und Bilder der Ansicht aufnimmt.
---

layerling bringt einen MCP-Server mit. MCP ist ein Standard, über den ein KI-Assistent Werkzeuge in anderen Programmen benutzen kann. Damit sieht ein KI-Client wie Antigravity, Claude oder Codex einen offenen Editor-Tab und arbeitet darin: Er legt Formen an, ändert Maße, gruppiert, schneidet, rundet Kanten, liest die Szene aus und nimmt Bilder der Ansicht auf. Du beschreibst das Teil, die KI baut es, du siehst zu und greifst jederzeit ein.

Die Brücke zwischen KI-Client und Editor läuft **lokal auf deinem Rechner**. Bedenke aber: Was die KI liest, also die Szene und die Bilder der Ansicht, geht an den Anbieter deines KI-Clients, so wie jede andere Eingabe dort auch.

> **Wichtig:** Die MCP-Brücke gibt es im Entwicklungsserver, den du selbst auf deinem Rechner startest. Auf layerling.com und in Installationen mit statischem Hosting ist sie abgeschaltet. Eine Kopie, die du selbst betreibst, etwa das Docker-Image auf einer NAS, kann sie mit einem Zugriffsschlüssel einschalten; siehe „Eine Kopie auf NAS oder Server“ unten.

> **Am einfachsten: Frag deine KI.** Gib deiner KI die Adresse dieses Projekts, `https://github.com/henmedia/layerling`, und schreib: „Ich möchte mit dir in layerling über seinen MCP-Server 3D-Modelle bauen. Bitte richte alles auf meinem Computer ein.“ Sie lädt und installiert layerling, verbindet sich selbst mit dem MCP-Server und sagt dir, wenn alles bereit ist. Das braucht eine KI, die auf deinem Computer arbeiten kann, etwa den Code-Tab der Claude-App, Claude Code, Codex, Antigravity oder Grok Build; ein Chat im Browser kann nichts installieren. Klappt es nicht, folge den Schritten unten.

## Schritt für Schritt für Einsteiger

Programmieren musst du dafür nicht können.

**Oder mach es selbst, unter Windows mit der Claude-App, in fünf Schritten:**

**1. layerling installieren.** Öffne das Startmenü, tippe `PowerShell` und öffne Windows PowerShell. Kopiere diese Zeile, füge sie mit einem Rechtsklick in das Fenster ein und drücke Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

Sie installiert, was layerling braucht, lädt layerling in den Ordner `layerling` in deinem Benutzerordner (`C:\Users\<dein Name>\layerling`) und öffnet es im Browser. Beim ersten Mal dauert das ein paar Minuten.

![Windows PowerShell mit der eingefügten Zeile. Enter drücken, und es geht los.](still:ai-quickstart-powershell)

**2. layerling laufen lassen.** layerling läuft, solange das PowerShell-Fenster offen bleibt, und die KI kann nur bauen, während es läuft. Beim nächsten Mal doppelklickst du stattdessen auf „Start layerling“ auf dem Desktop.

**3. Die Claude-App installieren.** Installiere die Claude-App für Windows und melde dich an. Der Code-Tab aus dem nächsten Schritt gehört zu den bezahlten Claude-Tarifen.

**4. Den layerling-Ordner im Code-Tab öffnen.** Wechsle in der Claude-App oben zu Code und wähle den Ordner `layerling` in deinem Benutzerordner als Arbeitsordner. layerling bringt schon alles mit, was Claude braucht, um seine Werkzeuge zu finden. Fragt Claude, ob es den MCP-Server „layerling“ dieses Ordners benutzen darf, erlaube es.

**5. Claude sagen, was es bauen soll.** Zum Beispiel: „Nutze die layerling-Werkzeuge und bau mir eine runde Dose, 60 mm Durchmesser und 40 mm hoch, mit 2,5 mm Wand.“ Ist kein Editor offen, öffnet Claude einen in deinem Browser, baut die Dose dort Schritt für Schritt und macht Bilder, um seine Arbeit zu prüfen. Du schaust zu und kannst jederzeit selbst etwas ändern.

**Auf dem Mac** geht es genauso, mit diesen Änderungen. Öffne in Schritt 1 die App Terminal (Cmd+Leertaste drücken, `Terminal` tippen und Enter drücken), füge diese Zeile ein und drücke Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

Fehlt Git oder Node.js, sagt sie dir, was du installieren sollst (Git bietet macOS in einem Fenster an, Node.js gibt es als Installer auf nodejs.org); danach führst du dieselbe Zeile noch einmal aus. In Schritt 2 heißt die Verknüpfung auf dem Schreibtisch ebenfalls „Start layerling“. Installiere in Schritt 3 die Claude-App für den Mac.

> **Tipp:** Wenn etwas nicht klappt, sag Claude, was du siehst. Es kann den Fehler lesen und behebt ihn meist selbst. Passiert im Editor nichts, prüfe zuerst, ob layerling noch läuft (Schritt 2).

## Einrichten

Versuch zuerst den einfachsten Weg oben in diesem Kapitel: Gib deiner KI die Adresse des Projekts und lass sie alles einrichten. Die Schritte unten sind für das Einrichten von Hand oder für den Fall, dass das nicht klappt.

1. Lade layerling von [GitHub](https://github.com/henmedia/layerling) und starte es im Projektordner mit `npm run dev`. Node.js muss installiert sein. Unter Windows erledigt das die Schnellstart-Zeile in der README.
2. Öffne einen Editor-Tab, zum Beispiel `http://127.0.0.1:3000/?editor=1`. Das kannst du auch der KI überlassen: Ist kein Editor offen, startet das erste Werkzeug, das einen braucht, deinen Browser mit einem Editor und wartet, bis er verbunden ist. Das geht bei einem layerling auf deinem eigenen Rechner; bei einer Kopie auf einem NAS oder Server öffnest du den Editor selbst. Mit `LAYERLING_MCP_OPEN_EDITOR=0` am MCP-Server schaltest du es ab.
3. Verbinde deinen KI-Client mit dem MCP-Server. Er wird vom Client selbst mit `node scripts/layerling-mcp-server.mjs` gestartet.

### Claude Code

Nichts zu installieren: Das Projekt bringt eine `.mcp.json` mit, die den Server einträgt, und den Skill unter `.claude/skills/layerling-mcp-skill`. Öffne den layerling-Ordner in Claude Code und bitte zum Beispiel: „Nutze die layerling-MCP-Werkzeuge, liste meine offenen Editoren auf und sieh dir die Szene an.“

### Claude Desktop

Claude Desktop liest keine Projektdateien. Trage den Server in seiner eigenen Konfiguration ein. Als Vorlage dient `docs/mcp/claude-desktop-config.example.json` im Projekt, in der du den Skriptpfad durch den absoluten Pfad auf deinem Rechner ersetzt. Danach Claude Desktop neu starten.

### Codex

Kopiere den Skill aus `docs/skills/layerling-mcp-skill` in deinen Codex-Skill-Ordner, trage den Server anhand von `docs/mcp/codex-config.example.toml` in deine Codex-Konfiguration ein und starte Codex neu.

### Antigravity

Google Antigravity (die App und auf der Kommandozeile `agy`) findet den Skill im Projektordner unter `.agents/skills/layerling-mcp-skill` von selbst. Den Server trägst du in die globale Konfiguration von Antigravity ein, `~/.gemini/config/mcp_config.json` (in der App unter Customizations › Installed › MCP Servers); als Vorlage dient `docs/mcp/antigravity-config.example.json`, mit dem absoluten Pfad zum Skript auf deinem Rechner. Eine Server-Datei im Projektordner liest Antigravity nicht. Starte danach eine neue Unterhaltung; tauchen die Werkzeuge nicht auf, starte Antigravity neu. Die Gemini CLI geht seit Juni 2026 mit privaten Google-Konten nicht mehr; Antigravity ersetzt sie.

### Grok Build

Grok Build, das Kommandozeilenprogramm von xAI (`grok`), liest auch die `.mcp.json` des Projekts: Startest du es im layerling-Ordner, ist der Server da. Anderswo trägst du ihn mit `grok mcp add layerling -- node /pfad/zu/layerling/scripts/layerling-mcp-server.mjs` ein, mit dem vollständigen Pfad auf deinem Rechner. Der Grok-Chat auf der Website, in seiner App oder auf X kann das nicht, weil er auf deinem Rechner nichts starten kann. Selbst ausprobiert haben wir Grok Build noch nicht.

Die ausführliche Anleitung für jeden Client steht in der [README auf GitHub](https://github.com/henmedia/layerling/blob/main/README.de.md#layerling-mcp-skill).

## Eine Kopie auf NAS oder Server

Eine Kopie, die du selbst betreibst, kann einen KI-Client ihre offenen Editoren übers Netz steuern lassen. Das ist standardmäßig aus, denn wer die Brücke steuern kann, kann die offenen Entwürfe lesen und ändern. Setze auf dem Server `LAYERLING_MCP_REMOTE` auf `true` und `LAYERLING_MCP_TOKEN` auf ein Geheimnis von mindestens 16 Zeichen (beim Docker-Image unter `environment:` der Compose-Datei; ein Neubau ist nicht nötig). Öffne einen Editor-Tab dieser Kopie und lass ihn offen, und gib dem MCP-Client die Adresse und denselben Schlüssel: `LAYERLING_URL=http://nas:3000` und `LAYERLING_MCP_TOKEN=<der Schlüssel>`.

Nur ein Client mit dem Schlüssel kann die Editoren auflisten oder steuern. Die Editor-Seiten brauchen keinen, zählen aber nur unter einer Adresse oder einem Namen, den nur dein eigenes Netz benutzen kann (eine IP-Adresse, ein Name ohne Punkt oder einer auf `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` oder `.localhost`); eine echte Domain hinter einem Reverse-Proxy kommt in `LAYERLING_MCP_ALLOWED_HOSTS`. Nutze es in einem Netz, dem du vertraust, und HTTPS darüber hinaus. Die Einzelheiten stehen in der README.

## Was die KI kann

Die KI arbeitet mit denselben Funktionen wie du, sie läuft über denselben Weg wie deine Bedienung im Editor. Neue Funktionen von layerling bekommen ihre MCP-Aktion gleich mit. Die Werkzeuge:

| Werkzeug | Was es tut |
| --- | --- |
| `layerling_list_editors` | listet die offenen Editor-Tabs auf |
| `layerling_rename_project` | gibt dem Projekt einen Namen, wie der Stift neben dem Projektnamen |
| `layerling_open_editor` | öffnet einen neuen Editor-Tab in deinem Standardbrowser und wartet, bis er verbunden ist (nur auf deinem eigenen Rechner) |
| `layerling_read_scene` | liest Szene, Auswahl, Einheiten und die genauen Maße aller Objekte |
| `layerling_list_objects` | listet alle Objekte mit Maßen, Lage, Drehung und Kennung |
| `layerling_select_objects` | wählt Objekte aus |
| `layerling_hide_others` | blendet alles außer der Auswahl oder den genannten Objekten aus, in einem Rückgängig-Schritt |
| `layerling_delete_objects` | löscht Objekte |
| `layerling_move_object` | verschiebt ein Objekt an eine andere Stelle der Objektliste |
| `layerling_shape_settings` | nennt die Einstellungen einer oder mehrerer Formarten mit Einheiten und Grenzen; die KI schlägt sie nach, bevor sie sie setzt |
| `layerling_create_shape` | legt eine Form an: Quader, Zylinder, Text (auch gebogen), Gewinde, Zahnrad, Skizzenkörper und alle anderen. Mit `wheelCompanion` kommt ein Reifen gleich mit der passenden Felge, oder eine Felge mit ihrem Reifen. |
| `layerling_import_file` | importiert eine Datei wie das Importfenster, eine farbige OBJ oder 3MF als ein Körper je Farbe, eine 3MF mit mehreren Objekten als ein Körper je Objekt, ein Körper, der erst mit allen Farben zusammen geschlossen ist, als ein bemalter Körper |
| `layerling_add_font` | fügt eine eigene Schrift für Text hinzu, aus einer TrueType-, OpenType- oder WOFF-Datei; sie bleibt im Browser, ein Entwurf behält nur A bis Z, a bis z und die übrigen benutzten Buchstaben |
| `layerling_list_fonts` | listet die mitgelieferten und die eigenen Schriften, mit Id und Name |
| `layerling_import_mesh` | bringt ein Dreiecksnetz in den Entwurf |
| `layerling_update_object` | ändert Maße, Lage, Farbe, Name, Körper oder Aussparung und alles, was die Form sonst ausmacht, bei einem Text auch die Buchstabenkante; der Ordner in der Objektliste |
| `layerling_align_objects` | richtet Objekte aneinander aus |
| `layerling_scale_objects` | skaliert Objekte um einen Prozentwert, zusammen oder jedes für sich, oder auf einen Modellbau-Maßstab wie 1:87 |
| `layerling_lay_flat` | legt ein Objekt mit einer Fläche auf die Platte |
| `layerling_place_on_face` | setzt Objekte auf eine Fläche eines anderen, auch schräg, wie die Taste C |
| `layerling_perforate_face` | schneidet ein Lochmuster in eine ebene Fläche oder rund um die Wand eines Zylinders, Rohrs oder einer Bohrung, die Löcher bleiben als Aussparungen mit dem Körper gruppiert |
| `layerling_thread_insert` | erzeugt das Loch für einen einzuschmelzenden Gewindeeinsatz (M2 bis M8, 1/4-20 oder eigene Größe) in einer ebenen Fläche oder der Außenwand eines Zylinders oder Rohrs, nachdem geprüft wurde, ob die Wand neben dem Loch und die Tiefe dahinter ausreichen; das Loch bleibt als Aussparung mit dem Körper gruppiert; `spots` macht mehrere auf einmal, in einer Reihe, im Kreis, am Rand entlang, in den Ecken oder rund um eine Wand, und dasselbe auf einer anderen Seite |
| `layerling_magnet_pocket` | schneidet eine Tasche für einen runden Magneten (2 × 1 bis 12 × 3 mm oder eigene Größe) mit einer schmaleren Klebermulde darunter in eine ebene Fläche oder die Außenwand eines Zylinders oder Rohrs, nach derselben Prüfung, und dieselbe Tasche gegenüber im Teil, das dort anliegt; jede bleibt eine mit ihrem Teil gruppierte Aussparung; `spots` macht mehrere auf einmal, wie beim Gewindeeinsatz |
| `layerling_drilling_jig` | macht eine gedruckte Bohrschablone für eine Fläche: Führungslöcher an Stellen, die du anordnest, oder an den runden Löchern der Fläche, für M2 bis M8, Zoll- und Holzschrauben oder einen eigenen Bohrer, mit Anschlägen, einem Zapfen oder einem Kragen, die den Platz finden, und auf Wunsch Platz für Buchsen aus Stahl; an einer runden Wand ein Sattel oder eine Hülse. Der Körper bleibt unverändert |
| `layerling_sweep_sketch` | zieht einen rechteckigen oder runden Querschnitt entlang eines Pfades aus Punkten als einen exakten Körper; ein geschlossener Pfad ergibt einen Ring |
| `layerling_push_face` | zieht eine ebene Fläche heraus oder schneidet eine Tasche hinein, oder mehrere Flächen eines Körpers zugleich (`targetFaces`), mit Rand zur Kante und Eckenradius; das neue Teil ist ein Skizzenkörper, mit dem Körper gruppiert, oder mit `separate` ein freier eigener Körper |
| `layerling_paint` | bemalt Teile eines Körpers in eigenen Farben für den Mehrfarbdruck (Bemalen): eine Fläche bis an ihre scharfen Kanten füllen, ein runder Fleck, ein Pinselstrich entlang eines Pfads, ein waagerechtes Band auf einer Höhe, ein Lasso in einer flachen Ansicht oder kleine verstreute Lücken füllen; radieren, alles abnehmen; mit dem Körper gespeichert und im 3MF als bemalte Flächen; eine Farbe überall durch eine andere ersetzen; die Ränder zwischen den Farben glätten und einen Strich auch auf die andere Seite des Körpers spiegeln |
| `layerling_support_rib` | stellt eine dünne Stützrippe unter die untere Fläche eines schräg auf einer Kante gedruckten Teils, mit Brücken von einer Schicht Höhe (Stützrippe) |
| `layerling_stencil_bridges` | hält die Teile einer Platte mit durchgehendem Text, die herausfallen würden, mit Stegen, die mit der Platte gruppiert werden, so breit und hoch wie angegeben (Schablonenstege) |
| `layerling_mate_faces` | legt eine Fläche eines Objekts an die Fläche eines anderen, gegeneinander oder bündig, bringt zwei runde Flächen auf eine Achse oder setzt einen Punkt (oder bis zu drei Punktpaare) auf Zielpunkte |
| `layerling_open_group` | öffnet eine Gruppe, damit ihre Teile einzeln änderbar sind, auch eine Gruppe in einer geöffneten |
| `layerling_close_group` | schließt sie wieder („Fertig“) oder bricht ab |
| `layerling_add_to_group` | legt einzelne Objekte in eine Gruppe, ohne sie zu öffnen |
| `layerling_take_out_of_group` | nimmt ein Teil aus einer Gruppe, ohne sie zu öffnen |
| `layerling_group_objects` | gruppiert Objekte |
| `layerling_ungroup_objects` | löst Gruppen auf |
| `layerling_boolean_cut` | schneidet Körper mit Aussparungen |
| `layerling_intersect_objects` | behält nur, was die Objekte gemeinsam haben (Schnittmenge) |
| `layerling_hull_objects` | hüllt die Objekte in einen konvexen Körper, wie in Schrumpffolie (Hülle) |
| `layerling_blend_objects` | lässt die Objekte weich ineinander übergehen, mit einer runden Füllung dazwischen (Verschmelzen) |
| `layerling_make_adapter` | macht einen Adapter zwischen zwei Körpern: einen neuen Körper vom Ende des einen zum Ende des anderen, voll oder mit Durchgang (Adapter) |
| `layerling_cookie_cutter` | baut aus den Objekten eine Ausstechform: Wand mit Schneidkante und Rand um den gespiegelten Umriss (Ausstechform); oder einen offenen Ausstecher mit separater Stempelplatte und Griff (`stamp: true`) |
| `layerling_flexi_joints` | teilt einen flachen Körper in Glieder mit mitgedruckten Gelenken, die zur Seite schwenken oder nach oben und unten klappen (Flexi-Gelenke) |
| `layerling_jigsaw_puzzle` | schneidet einen flachen Körper mit beliebigem Umriss in Puzzleteile, mit Farben und erhabenen Teilen, auf Wunsch mit Rahmen und Nummern auf der Rückseite (Puzzle) |
| `layerling_make_lid` | macht einen Deckel für einen oben offenen Körper: eingesteckt, übergestülpt oder flach, mit wählbarer Passung und auf Wunsch mit Magneten (Deckel) |
| `layerling_make_mold` | macht aus einem Urmodell eine Gussform oder einen Prägestempel mit Matrize: zweiteilige Form (auch in vier Teilen, stehend durch die Trennfuge gegossen, mit Dochtloch), Silikon-Gießrahmen, Silikon-Hautform mit Stützschale, Kernform für ein Gefäß, zwei Wannen für Formhälften, Schlickergussform aus Gipsteilen mit gedruckten Kästen zum Gießen, offene Form oder Stempel und Matrize; die Antwort sagt, was anzumischen ist (Gussform & Stanze) |
| `layerling_bar_between_points` | macht einen Stab zwischen zwei Punkten, einen Zylinder mit einem Durchmesser und einer Länge, um die er über jeden Punkt hinausgeht (Stab entlang eines Maßes) |
| `layerling_make_cable_channel` | legt einen runden Kanal für ein Kabel durch einen Körper, von einem Eingang zu einem Ausgang, und sucht den Weg mit sanften Bögen selbst (Kabelkanal) |
| `layerling_loft_sketches` | verbindet 2 bis 12 Skizzenkörper zu einem Übergang, gerade von Umriss zu Umriss oder glatt durch alle (Übergang aus Skizzen) |
| `layerling_separate_parts` | zerlegt eine Form mit losen Teilen, einen Skizzenkörper in einen Körper je Umriss |
| `layerling_split_objects` | teilt Körper oder Aussparungen mit einer Ebene in zwei |
| `layerling_list_edges` | listet die echten CAD-Kanten eines Objekts |
| `layerling_apply_edge_treatment` | fast oder verrundet ausgewählte Kanten |
| `layerling_change_edge_treatment` | gibt einer vorhandenen Fase oder Verrundung ein anderes Maß; die neueren werden neu angelegt |
| `layerling_add_moulding` | legt ein Gesims, eine Sockelleiste oder einen Rahmen an gewählte Kanten, als eigenen Körper |
| `layerling_hollow_object` | höhlt einen Körper mit gleichmäßiger Wand aus |
| `layerling_cut_out` | schneidet einen oder mehrere Körper aus einem anderen aus, damit sie passen: die Teile bleiben (`partId` oder `partIds`), um das Spiel vergrößerte Kopien werden vom anderen Körper abgezogen; mit `keepBoth` (bei einem Teil) ist das Teil eine Schneidform, und der Körper wird an seinem Platz in zwei Teile geschnitten; `removeLoose` entfernt zudem lose Teile, die in einer hohlen Schnittform zurückbleiben |
| `layerling_punch` | stanzt den Umriss eines Körpers entlang x, y oder z ganz durch einen anderen oder `depth` mm tief hinein; der Stempel bleibt und muss ihn nicht berühren; beim Durchstanzen entfernt `removeLoose` lose Kerne aus hohlen Umrissen |
| `layerling_break_bricks` | bricht eine Mauer aus losen Ziegeln dort auf, wo ein anderer Körper sie überdeckt, bis zur Ruine |
| `layerling_offset_object` | versetzt alle Flächen eines Körpers, für das Spiel einer Passung: vergrößert oder verkleinert ihn, oder legt die vergrößerte Kopie als Loch an, oder verschiebt nur die Seiten |
| `layerling_list_faces` | listet die Flächen eines exakten Körpers |
| `layerling_delete_faces` | löscht Flächen und schließt die Lücke |
| `layerling_array_objects` | vervielfältigt in einer Reihe, einem Raster oder auf einem Kreis |
| `layerling_bundle_objects` | bündelt Objekte wie Strg+B: sie bewegen sich zusammen, behalten Farbe und Art und gehen einzeln in den Export |
| `layerling_layer_text` | macht aus einem Text einen Stapel aus Schichten für den Mehrfarbdruck (Buchstaben, breitere Ränder, Platte ohne Löcher) oder baut einen Stapel neu, mit Loch für den Schlüsselring, Ecken je Schicht und gerundeter oder abgeschrägter Buchstabenkante; mit einer Namensliste ein Schild je Name; `flush` senkt die Schichten in die unterste ein, sodass alle Farben auf einer ebenen Fläche enden (true, false oder eine Tiefe von 0,2 bis 5 mm) |
| `layerling_text_block` | macht einen Textblock: Ein Text wird die erste von mehreren Zeilen, jede ein eigener Text unter der darüber, links, mittig oder rechts ausgerichtet, jede Zeile gleich groß oder kleiner |
| `layerling_layer_icon` | macht aus einem SVG-Symbol (dem Text der Datei oder einem extrudierten Skizzenkörper) ein Symbolschild in Schichten für den Mehrfarbdruck - Symbol, breitere Ränder, Platte ohne Löcher - oder baut eines mit neuer Breite oder neuen Schichten neu; mit einer Anzahl füllt es die Platte mit Kopien; `flush` senkt die Schichten in die unterste ein, sodass alle Farben auf einer ebenen Fläche enden (true, false oder eine Tiefe von 0,2 bis 5 mm) |
| `layerling_create_qr_code` | erzeugt aus einem Text oder einer Webadresse einen QR-Code wie {{ui:shape.qrCode}} in der Formenbibliothek - den Code allein, erhaben auf einer Platte oder graviert, mit Fehlerkorrektur, Breite, Höhe, Ruhezone und auf Wunsch als Aussparung; warnt, wenn ein Modul unter 0,8 mm kommt |
| `layerling_create_light_letters` | macht die Teile einer Leuchtschrift, wie {{ui:shape.lightLetters}} in der Formenbibliothek - aus einem Text in jeder Schriftart, einer SVG-Zeichnung oder dem Umriss eines Körpers, mit Buchstabenhöhe, Tiefe, Abdeckung, LED-Streifen, Kabelöffnungen, Löchern zum Aufhängen und einer Leiste oder Platte; es sagt, welche Buchstaben für den Streifen zu schmal sind und ab welcher Höhe er passt, und macht eine Schrift neu, wenn es ihre ID bekommt; mit `form` "channel" macht es stattdessen offene Rinnen für einen LED-Schlauch und zählt die Stücke zum Zuschneiden auf |
| `layerling_create_tool_insert` | baut eine Einlage mit passenden Mulden für Werkzeuge, wie {{ui:shape.toolInsert}} in der Formenbibliothek - aus einem Foto der Werkzeuge auf einem Blatt Papier (A4, Letter und andere Formate, oder mit angegebenen Ecken des Blatts) oder aus einer SVG-Zeichnung, mit Platz rundum, Tiefe der Mulden, Boden, Griffmulden, und als Block für Kiste oder Schublade oder als Gridfinity-Behälter |
| `layerling_create_sbc_board` | setzt eine SBC-Platine in echter Größe, wie {{ui:shape.sbcBoard}} in der Formenbibliothek - 27 Platinen wie Raspberry Pi, Pico, Arduino, ESP32 und BIGTREETECH Pi, mit Löchern und Anschlüssen, dem Spiel um die Randanschlüsse, der Position und als Aussparung für ein Gehäuse |
| `layerling_create_fan` | setzt einen Lüfter in echter Größe, wie {{ui:shape.fan}} in der Formenbibliothek - 16 Radial- und Axiallüfter (etwa 5015-Radiallüfter oder 30 x 10 Axiallüfter); Einlass, Auslass und Schraubenlöcher können hinausreichen, um eine Wand zu durchschneiden |
| `layerling_create_stepper_motor` | setzt einen Schrittmotor in echter Größe, wie {{ui:shape.stepperMotor}} in der Formenbibliothek - NEMA 17 mit 20, 34, 40, 48 oder 60 mm langem Körper; Zentrierbund, Schraubenlöcher und Stecker können hinausreichen, um eine Wand zu durchschneiden |
| `layerling_create_linear_rail` | setzt eine Linearschiene in echter Größe, wie {{ui:shape.linearRail}} in der Formenbibliothek - MGN9 oder MGN12, 50 bis 1500 mm lang; als Loch schneidet sie ihren Sitz und ihre Schraubenlöcher aus |
| `layerling_create_linear_carriage` | setzt den Wagen einer solchen Schiene - MGN9C, MGN9H, MGN12C oder MGN12H; mit `rail` sitzt er auf dieser Schiene und gleitet an ihr entlang |
| `layerling_create_folding_handle` | setzt einen Klappgriff, wie {{ui:shape.foldingHandle}} in der Formenbibliothek: mit Lagern und Stiften fertig gedruckt, auf einer Fläche oder versenkt in einer eigenen Mulde |
| `layerling_create_french_cleat` | setzt einen French Cleat, wie {{ui:shape.frenchCleat}} in der Formenbibliothek: eine Leiste für die Wand, eine für den Gegenstand oder beide, mit Schräge und gesenkten Schraubenlöchern |
| `layerling_create_energy_chain` | setzt eine Energiekette, wie {{ui:shape.energyChain}} in der Formenbibliothek: ihre Glieder in einer Spirale in einem Stück gedruckt, 10 × 15 oder 15 × 20, auf Wunsch mit Endstücken und Türen |
| `layerling_create_drawer_cabinet` | setzt einen Schubladenschrank, wie {{ui:shape.drawerCabinet}} in der Formenbibliothek: flache Wände zum Zusammenstecken und eine passende Schublade, oder alles zusammengebaut zum Ansehen |
| `layerling_reference_image` | legt ein Referenzbild aus einem Bild an wie {{ui:import.referenceImage}} oder verschiebt, dreht, kalibriert (zwei Punkte des Bildes und ihr wirklicher Abstand), blendet oder sperrt eines - eine Hilfe, die nie exportiert oder gedruckt wird; `trace` macht aus dem dunklen oder hellen Teil einen Skizzenkörper, der darauf steht; mit `paint` malt sie das Bild auf die Körper |
| `layerling_measure_section` | misst auf einer Schnittebene zwischen zwei Punkten, die am Umriss einrasten – Wandstärken, Spalte, Passungen |
| `layerling_show_overhangs` | schaltet die Überhang-Schraffur ein oder aus, setzt den Winkel und nennt je Körper die Fläche, die Stützen bräuchte |
| `layerling_estimate_print` | schätzt Volumen, Gewicht und Filament für die Auswahl oder den ganzen Entwurf: für einen massiven Körper und als grobe Schätzung mit Wänden und Füllung wie im Exportfenster |
| `layerling_check_clearance` | prüft vor dem Druck, welche Teile sich überschneiden, berühren oder näher kommen als ein Mindestspiel (Spiel prüfen), auch die getrennten Teile eines Objekts, und wie viel Platz ein geschlossener Deckel an der Seite hat |
| `layerling_fit_piece` | schneidet die Stelle, an der zwei Teile ineinandergehen, aus beiden heraus, als zwei kleine Stücke zum Vorabdruck (Passprobe erstellen) |
| `layerling_printer_play` | liest, setzt oder löscht das Spiel deines Druckers ({{ui:workspace.printerPlay}} in den Einstellungen) und legt die Passprobe an, die es misst |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | prüft vor dem Druck, was schiefginge: zu dünne Wände für die Düse, schwebende Teile, wenig Halt auf der Platte, Überhänge und offene Netze (Druck prüfen) |
| `layerling_check_layers` | zerlegt den Druck in Schichten und listet Schicht für Schicht, was schiefginge: Überhänge, Bereiche ohne Auflage, Brücken, dünne Wände, kleine Inseln, ein Teil im Druckbett (Druckanalyse) |
| `layerling_final_check` | der letzte Schritt, bevor die KI einen Entwurf fertig nennt: führt die drei Prüfungen (Spiel, Druck, Schichten) an jedem sichtbaren Objekt aus, vergleicht die Maße, die du verlangt hast, und listet auf, was nicht stimmt, was du entscheiden musst und was nicht geprüft wurde |
| `layerling_split_bolt` | teilt eine Schraube oder Gewindestange längs durch die Achse und legt beide Hälften für den Druck auf die Schnittfläche, auf Wunsch mit Zentrierstiften |
| `layerling_add_reference_points` | setzt Bezugspunkte - auf Mitte, Ecken oder Kantenmitten von Objekten oder an genauen Stellen -, an denen Formen einrasten |
| `layerling_list_reference_points` | listet die Bezugspunkte mit Kennung und Lage auf |
| `layerling_remove_reference_points` | löscht Bezugspunkte nach Kennung oder alle |
| `layerling_add_guide_lines` | setzt gestrichelte Hilfslinien parallel zu Kanten der Oberseite (mit Abstand in mm) oder zwischen genauen Koordinaten, an denen Formen einrasten |
| `layerling_list_guide_lines` | listet die Hilfslinien mit ihren Kennungen und Endpunkten auf |
| `layerling_remove_guide_lines` | löscht Hilfslinien anhand ihrer Kennung oder alle auf einmal |
| `layerling_list_notes` | liest die Notizen des Nutzers mit Text, dem Körper, an dem jede hängt, und ob sie ein Auftrag für die KI ist |
| `layerling_wait_for_notes` | wartet, bis du an einer Notiz {{ui:note.forAi}} ankreuzt, und gibt den Auftrag sofort weiter |
| `layerling_add_note` | setzt eine Notiz ans Modell, an einen Körper geheftet oder frei auf der Arbeitsebene |
| `layerling_update_note` | ändert eine Notiz oder beantwortet sie; eine Antwort schließt den Auftrag |
| `layerling_remove_notes` | löscht Notizen nach Kennung |
| `layerling_inspect_errors` | zeigt die letzte Meldung und den letzten Fehler, dazu die Meldungen und Fehler der Sitzung |
| `layerling_wrap_around_cylinder` | wickelt einen flach liegenden Körper, etwa ein SVG oder Text, um einen Zylinder, nach außen oder als Gravur nach innen; mit `ids` mehrere Körper gemeinsam um eine Achse |
| `layerling_take_rotation_as_zero` | nimmt die jetzige Lage eines gedrehten Netzes als 0: der Körper bleibt stehen, seine Winkel sind 0; eine einfache Gruppe wird dort, wo sie steht, neu gruppiert, ihre Teile behalten ihre Maße; mit `point` und `normal` einer ebenen Fläche richtet es stattdessen den Rahmen nach dieser Fläche aus, ohne den Körper zu bewegen (auch bei 0°) |
| `layerling_texture_surface` | bringt eine Oberfläche auf einen Körper: Rillen, Rändel, Waben oder Noppen, für besseren Halt oder fürs Auge, und ändert oder entfernt sie später |
| `layerling_simplify_mesh` | verringert die Dreieckszahl eines importierten Netzes, auf einen Anteil in Prozent oder auf eine Anzahl Dreiecke |
| `layerling_make_exact` | macht aus einem importierten Netz einen exakten CAD-Körper: Ebenen, Zylinder, Kegel, Kugeln und Tori werden echte Flächen, damit Kanten sauber abrunden und STEP sie trägt |
| `layerling_save_custom_shape` | legt Körper als eigene Form ab, auf dem Server oder im Browser, um sie in andere Entwürfe einzusetzen |
| `layerling_new_design_from_selection` | legt einen neuen Entwurf nur aus den ausgewählten Körpern (oder `ids`) samt aktueller Ansicht an; optionales `remove: true` entfernt die kopierten Körper nach dem Speichern in einem Rückgängig-Schritt aus dem offenen Entwurf |
| `layerling_list_custom_shapes` | listet die eigenen Formen auf dem Server und im Browser |
| `layerling_insert_custom_shape` | setzt eine eigene Form in den offenen Entwurf, wahlweise an eine Stelle x/z |
| `layerling_delete_custom_shape` | entfernt eine eigene Form; eingesetzte Körper bleiben |
| `layerling_show_workplane` | blendet die Platte mit ihrem Gitter aus und wieder ein, etwa für ein Bild der Unterseite (nur die Ansicht) |
| `layerling_focus_mode` | schaltet den Fokusmodus ein und aus: blendet Titel- und Fußzeile für mehr Platz aus (nur der Rahmen des Editors) |
| `layerling_view_mode` | schaltet die Vorschau (Leisten und Fenster weg, Arbeitsebene bleibt) oder die Präsentation (nur das Modell, Vollbild) ein und aus; speichert eine Umdrehung als Video oder bewegtes GIF; gibt der Präsentation einen eigenen Hintergrund; zeigt einen Text neben dem Modell; zieht die Teile in einer Explosionsansicht auseinander |
| `layerling_detail_level` | liest oder setzt den Detailgrad von Editor oder Skizze: wie viele Hilfsanzeigen rund um das Modell gezeichnet werden (nur die Ansicht) |
| `layerling_set_section_view` | schneidet die Ansicht entlang einer Ebene auf, um ins Innere zu sehen (nur die Ansicht, nichts wird zerteilt) |
| `layerling_measurements` | blendet die Messungen des Maßbands ein oder aus und listet sie mit ihren Längen auf; dazu die Maße um die Auswahl, wie [[Q]]; tippt auch eine Länge für eine Messung ein, die den Körper an ihrem Ende verschiebt wie ein Klick auf ihre Zahl |
| `layerling_measure_angle` | misst einen Winkel wie der Winkelmesser: an der Ecke von drei Punkten, zwischen zwei ebenen Flächen oder einer Linie gegen die Achsen, und zeigt ihn in der Ansicht |
| `layerling_saved_view` | speichert die aktuelle Ansicht unter der Taste 7, 8, 9 oder 0 und holt sie zurück, wie Umschalt+Taste und die Taste (nur die Ansicht); setzt auch die Startansicht neuer Entwürfe; mit frame zoomt sie so, dass die genannten Objekte oder alle sichtbaren die Ansicht füllen, wie F |
| `layerling_build_plates` | listet, fügt hinzu, benennt, sortiert und entfernt die Druckplatten, setzt Objekte auf eine Platte und verteilt sie auf die Platten, wie die Plattenleiste |
| `layerling_clear_history` | löscht jeden Rückgängig-Schritt endgültig, wie der Knopf „Verlauf löschen“ im Verlaufsblick; verlangt `confirm: true` |
| `layerling_delete_history_steps` | löscht einzelne Stände des Verlaufs endgültig, nie den aktuellen, wie der Papierkorb neben einem Schritt in der Liste der Verlaufsansicht; braucht `steps` und `confirm: true` |
| `layerling_list_backups` | listet die automatischen Sicherungen (Frühere Fassungen) des offenen Entwurfs, mit `all: true` aller Entwürfe in diesem Browser |
| `layerling_open_backup` | öffnet eine Sicherung über ihre `id` als neuen Entwurf, nie an die ursprüngliche Datei gebunden |
| `layerling_set_history_view` | schaut auf einen früheren Stand des Projekts zurück, wie die Verlaufsansicht (der echte Entwurf bleibt unberührt; ändernde Werkzeuge antworten mit einem Fehler, bis sie geschlossen ist) |
| `layerling_restore_from_history` | holt Objekte (auch Teile in Gruppen) aus einem früheren Stand als Kopien in den Entwurf zurück, wie „In den Entwurf holen“ in der Verlaufsansicht - ein Schritt, den Rückgängig zurücknimmt |
| `layerling_export_section_svg` | liefert die Umrisse auf einer Schnittebene als SVG im Maßstab 1:1, aus denselben Körpern wie der Export |
| `layerling_sketch_from_section` | macht aus den Umrissen auf einer Schnittebene eine Skizze, die auf dem Schnitt liegt: im Editor geöffnet zum Ändern, oder gleich als Körper mit einer angegebenen Höhe gebaut |
| `layerling_sketch_from_face` | macht aus dem Umriss einer ebenen Seite eines Objekts, mit ihren Löchern, eine Skizze, die auf dieser Seite liegt: im Editor geöffnet zum Ändern, oder gleich als Körper mit einer angegebenen Höhe gebaut |
| `layerling_sketch_from_outline` | macht aus dem Umriss ganzer Objekte, gerade auf die aktuelle Arbeitsebene gesehen, eine Skizze darauf: im Editor geöffnet zum Ändern oder gleich als Körper in einer angegebenen Höhe gebaut |
| `layerling_export_drawing` | macht die Werkstattzeichnung des Exports „2D“: drei Ansichten im Maßstab 1:1 auf einem ISO-Blatt mit Gesamtmaßen und einer Tabelle der runden Bohrungen, als SVG-Text oder PDF |
| `layerling_export_mesh` | schreibt die Datei des Exportfensters als STL, 3MF, OBJ, STEP, SVG (Draufsicht, Aufstandsfläche, sichtbare Kanten oder die aktuelle Ansicht als Linien) oder DXF für den Laserschnitt, aus denselben Körpern; an einen Pfad auf diesem Rechner oder als Base64; eine vorhandene Datei wird nur mit `overwrite` ersetzt |
| `layerling_save_project` | speichert den ganzen bearbeitbaren Entwurf als .lyl-Datei an einem Pfad auf dem Rechner, auf dem der MCP-Server läuft, ohne Dialog; eine vorhandene Datei wird nur mit `overwrite` ersetzt, geschrieben wird über eine temporäre Datei, und das Ziel von Strg+S im Editor bleibt, wie es war |
| `layerling_open_project` | öffnet eine gespeicherte .lyl-Datei von einem Pfad auf dem Rechner, auf dem der MCP-Server läuft, als neuen Entwurf, so wie wenn du die Datei selbst öffnest; der neue Entwurf ist nicht mit der Datei verbunden, Änderungen schreibt `layerling_save_project` mit demselben Pfad und `overwrite` zurück |
| `layerling_list_attachments` | listet die an den Entwurf angehängten Dateien (Name, Art, Größe), wie das Fenster Anhänge sie zeigt |
| `layerling_get_attachment` | liest eine angehängte Datei, ihre Bytes als base64, wie Herunterladen im Fenster |
| `layerling_add_attachment` | hängt eine als base64 übergebene Datei an, mit den Prüfungen des Fensters; ein schon vorhandener Name wird nur mit `replace` überschrieben |
| `layerling_rename_attachment` | gibt einer angehängten Datei einen anderen Namen; der Inhalt bleibt |
| `layerling_remove_attachment` | entfernt eine angehängte Datei endgültig; braucht `confirm: true` |
| `layerling_set_workplane` | legt die Arbeitsebene auf eine Seite eines Körpers, setzt sie auf die Grundplatte zurück oder blendet sie aus und ein |
| `layerling_capture_image` | nimmt ein Bild der Ansicht auf, von vorn, oben, seitlich, schräg von einer Ecke und mehr |

Die KI kann sich damit selbst kontrollieren: Sie legt etwas an, macht ein Bild, sieht nach und verbessert.

## Ein Beispiel

Du sagst: „Baue mir eine runde Dose mit 60 mm Durchmesser, 40 mm Höhe und 2,5 mm Wand, oben offen, dazu einen flachen Deckel, auf dem ‚Tee‘ im Bogen steht.“ Die KI legt Zylinder an, höhlt einen aus, setzt den gebogenen Text auf den Deckel und nimmt zum Schluss Bilder auf, damit sie sieht, ob es passt.

> **Tipp:** Gib der KI konkrete Maße und sag ihr, wofür das Teil gedacht ist („Halter für eine 12-mm-Stange, passt auf ein Bambu Lab A1“). Dann trifft sie sinnvollere Entscheidungen. Und schau ihr beim Bauen zu: Du kannst jederzeit selbst eingreifen, denn es ist derselbe Editor.
