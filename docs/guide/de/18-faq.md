---
title: Häufige Fragen
summary: Kurze Antworten auf das, was am häufigsten gefragt wird, zu Speichern, großen Modellen, Verrundungen, KI und Druck, jeweils mit dem Weg zur ausführlichen Erklärung.
contents: questions
---

Jede Antwort ist kurz und nennt am Ende die Stelle in dieser Anleitung, die es ausführlich erklärt. Das Suchfeld oben findet eine Frage über jedes Wort darin.

## Speichern und Sicherungen

### Wo liegen meine Entwürfe, und gibt es eine Cloud?

Im Browser auf deinem eigenen Rechner. Es gibt kein Konto und keine Cloud, nichts wird hochgeladen, und jede Änderung speichert sich von selbst. Wer layerling auf einem eigenen Server betreibt, kann Entwürfe zusätzlich dort in einem gemeinsamen Ordner ablegen.

Mehr dazu: [Wo deine Entwürfe liegen](chapter:files-and-saving#wo-deine-entwuerfe-liegen)

### Meine Entwürfe sind weg. Was ist passiert?

Entwürfe liegen in einem Browser auf einem Rechner. Sie sind weg, wenn die Daten des Browsers für die Seite gelöscht wurden, und in einem anderen Browser oder auf einem anderen Rechner erscheinen sie nicht. Chrome tut das bei jedem Schließen aller Fenster, auch in der installierten App, wenn es Websitedaten beim Schließen löschen soll; das lässt sich unter `chrome://settings/content/siteData` abschalten. Dann springen auch das Farbschema und die übrigen Einstellungen auf ihre Vorgaben zurück. Safari auf Mac, iPhone und iPad löscht die Daten einer Seite nach sieben Tagen ohne Besuch, außer layerling ist als App installiert. Hast du eine Sicherung, holt {{ui:dashboard.restoreBackup}} auf der Startseite die Entwürfe zurück, mit Ordnern und Bildern. Steht die Karte eines Entwurfs noch da, sein Inhalt aber fehlt, öffnet layerling ihn nicht leer, damit nichts darübergespeichert wird; hol ihn mit {{ui:dashboard.restoreBackup}} oder {{ui:backups.title}} zurück. Haben Entwürfe ihren Inhalt verloren, nennt {{ui:dashboard.backupAll}} sie vor dem Sichern, und der Sicherungsordner bleibt, wie er ist, damit eine ältere Sicherung, die sie noch enthält, nicht überschrieben wird.

Mehr dazu: [Deine Daten, deine Sicherung](chapter:files-and-saving#deine-daten-deine-sicherung)

### Wie sichere ich alles, auch von selbst in einen Ordner?

{{ui:dashboard.backupAll}} auf der Startseite packt alle Entwürfe in eine ZIP-Datei. Daneben hebt layerling von jedem Entwurf selbst frühere Fassungen auf, und in Chrome und Edge kann es jede davon als .lyl-Datei in einen Ordner deiner Wahl schreiben. Die Fassungen im Browser gehen mit den Daten des Browsers verloren, sie ersetzen also weder die ZIP-Datei noch den Ordner.

Mehr dazu: [Frühere Fassungen](chapter:files-and-saving#fruehere-fassungen)

### Warum sagt der Browser, mein Sicherungsordner enthalte Systemdateien?

Die Meldung kommt vom Browser, nicht von layerling, und bedeutet nicht, dass mit deinen Dateien etwas nicht stimmt. Chrome und Edge geben Downloads, Dokumente und Desktop selbst für keine Webseite frei, ganz gleich, was darin liegt. Erstelle einen Ordner darin, zum Beispiel „layerling-Sicherungen“ in Downloads, und wähle diesen unter {{ui:backups.folder}}. Noch sicherer ist ein Ordner auf einem anderen Laufwerk oder mit Cloud-Abgleich, weil er auch eine defekte Festplatte übersteht.

Mehr dazu: [Frühere Fassungen](chapter:files-and-saving#fruehere-fassungen)

### Wie sichere ich auf iPhone oder iPad in einen Ordner?

Auf iPhone und iPad gibt {{ui:dashboard.backupAll}} die ZIP-Datei an das Teilen-Menü. Wähle dort „In Dateien sichern“ und einen Ordner, etwa auf dem iPad oder in iCloud Drive. Dauert das Packen länger, öffnet erst ein Tipp auf {{ui:status.backupShareNow}} in der Meldung das Menü, denn Safari verlangt dafür einen frischen Tipp. Schließt du das Menü, ohne zu sichern, bietet die Meldung {{ui:status.saveAsDownload}} an. Als Download fragt Safari „… auf layerling.com laden?“; gemeint ist: von layerling.com herunterladen.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Dateien aus Dropbox fehlen in layerling auf dem iPad. Was tun?

layerling sieht nur, was die Dateien-App zeigt, denn das Dateifenster auf dem iPad ist das des Systems. Fehlen dort Ordner oder Dateien, obwohl die Dropbox-App sie zeigt, öffne Dropbox auf dem iPad, gehe zu Account → Settings → Files und wähle „Convert all to classic integration“. Öffne danach die Dateien-App und sieh dir Dropbox noch einmal an.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Welche Sicherungs-ZIPs muss ich aufheben?

Jede ZIP aus {{ui:dashboard.backupAll}} enthält alle Entwürfe dieses Browsers zu diesem Zeitpunkt, mit ihren Ordnern und deinen eigenen Formen; die neueste allein holt also alles zurück. Ältere ZIPs braucht man nur für einen Entwurf, den du seitdem gelöscht hast, oder für einen älteren Stand eines Entwurfs. Die letzten paar und eine pro Monat aufzuheben, reicht reichlich.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Wie bekomme ich einen Entwurf auf einen anderen Rechner oder in einen anderen Browser?

Speichere ihn im Exportfenster als .lyl-Datei und öffne diese Datei auf dem anderen Rechner von der Startseite aus. Für alle Entwürfe auf einmal: hier {{ui:dashboard.backupAll}}, dort {{ui:dashboard.restoreBackup}}; Entwürfe, die schon da sind, kommen nicht doppelt. Hat die Sicherung von einem schon vorhandenen Entwurf eine neuere Fassung, wirst du gefragt: {{ui:backupDiffers.replace}} oder {{ui:backupDiffers.copy}}. So bleiben zwei Rechner auf demselben Stand: auf dem einen {{ui:dashboard.backupAll}}, auf dem anderen {{ui:dashboard.restoreBackup}}.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Was passiert, wenn ich die Browserdaten lösche?

Die Entwürfe in diesem Browser werden gelöscht, ebenso die früheren Fassungen, die layerling dort aufgehoben hat. Eine ZIP-Datei aus {{ui:dashboard.backupAll}}, deine .lyl-Dateien und ein Sicherungsordner auf deiner Festplatte bleiben unberührt. Also erst sichern, dann löschen.

Mehr dazu: [Deine Daten, deine Sicherung](chapter:files-and-saving#deine-daten-deine-sicherung)

### Meine Einstellungen gelten nicht für neue Entwürfe. Was tun?

Änderungen im Einstellungsfenster gelten für den offenen Entwurf. Damit jeder neue Entwurf und jede geöffnete STL- oder 3MF-Datei damit beginnt, drücke unten im Einstellungsfenster {{ui:workspace.makeDefault}}; der Knopf zeigt dann {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} in den Eigenschaften einer Form merkt nur Größe, Einstellungen und Farbe dieser Formart. Eine .lyl-Datei bringt ihre eigenen Einstellungen mit; {{ui:workspace.useMyDefault}} gibt so einem Entwurf deine. Auf layerling.com liegt die Vorgabe im Speicher des Browsers: Löscht er seine Daten, auch beim Schließen, ist sie weg.

Mehr dazu: [Das Einstellungsfenster](chapter:view-and-workplane#das-einstellungsfenster)

### Wie verwende ich Teile in anderen Entwürfen wieder?

Ein Teil, das in viele Entwürfe soll, gehört in die {{ui:myShapes.title}}: markieren, die Formenliste öffnen und auf {{ui:myShapes.saveSelection}} klicken. In jedem Entwurf setzt du es dann mit einem Klick oder durch Ziehen ein. Sollen die ausgewählten Teile lieber ein eigener Entwurf werden, um darauf Neues aufzubauen, nimm {{ui:newFromSelection.command}} (oder [[Umschalt]]/[[Strg]]+Klick auf den Plus-Knopf); der offene Entwurf kann unverändert bleiben, die kopierten Teile lassen sich entfernen und der neue Entwurf sofort öffnen.

Mehr dazu: [Eigene Formen](chapter:shapes#eigene-formen), [Neuer Entwurf aus der Auswahl](chapter:shapes#neuer-entwurf-aus-der-auswahl)

### Wie komme ich zu einem früheren Stand zurück?

Rückgängig geht Schritt für Schritt zurück. Die Verlaufsansicht zeigt jeden Schritt mit einem Schieberegler, ohne den Entwurf zu ändern, und macht aus jedem Stand einen neuen Entwurf. Für einen Stand von heute früh oder letzter Woche öffnet die Liste der früheren Fassungen eine alte Fassung als neuen Entwurf; der aktuelle bleibt, wie er ist.

Mehr dazu: [Zurückschauen: die Verlaufsansicht](chapter:select-and-arrange#zurueckschauen-die-verlaufsansicht) und [Frühere Fassungen](chapter:files-and-saving#fruehere-fassungen)

### Können STL und 3MF direkt in meinen Projektordner? Und wie bekomme ich wieder einen Download?

In Chrome und Edge fragt der erste Export eines Entwurfs, wohin er speichern soll, und spätere Exporte schreiben ohne Nachfrage in dieselbe Datei. Beim Entwurf selbst (LYL) ist es genauso, und [[Strg]]+[[S]] speichert wieder in seine Datei. Firefox und Safari laden immer herunter; in den Einstellungen des Browsers kannst du aber festlegen, dass er bei jeder Datei nach dem Speicherort fragt. Willst du jedes Mal einen Download, schalte in den Einstellungen für STL und 3MF {{ui:workspace.stlAsDownload}} und für den Entwurf {{ui:workspace.lylAsDownload}} ein.

Mehr dazu: [Exportieren](chapter:files-and-saving#exportieren) und [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Der Speichern-Dialog ging zu, und es gibt keine Datei. Warum?

Der Browser meldet einen Dialog, den er nicht nutzen konnte, genauso wie einen abgebrochenen, und eine Datei, die ein Virenscanner sperrt, lässt sich auch nicht schreiben. Die Meldung oben bietet dann {{ui:status.saveAsDownload}} an, das legt die Datei in deine Downloads. Um den Dialog ganz zu umgehen, schalte in den Einstellungen {{ui:workspace.lylAsDownload}} und {{ui:workspace.stlAsDownload}} ein.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

## Installieren und Aktualisieren

### Gibt es eine App zum Herunterladen?

layerling wird aus dem Browser heraus installiert: Es hat dann ein eigenes Symbol und ein eigenes Fenster und startet ohne Netz. Ein Installationsprogramm zum Herunterladen gibt es nicht, und es wird auch keines für Windows, macOS, iOS, iPadOS, Linux oder ein anderes System geben: Die Browser-Version läuft schon auf fast jeder Plattform, für jedes System müsste bei jedem Update eine eigene Version neu gebaut werden, das kostet Geld, und Apps für Apple-Geräte lassen sich nur auf Apple-Geräten bauen. Solche Versionen brächten weder bei der Geschwindigkeit noch bei der Sicherheit oder sonst irgendeinen Vorteil, eher das Gegenteil: Sie brächten zusätzlichen Ballast mit, weil jede einen eigenen Webserver mitliefern müsste. Das Original gibt es nur auf layerling.com. **Lade kein „layerling“-Installationsprogramm für irgendein System von einer anderen Seite herunter und führe keines aus:** Es stammt nicht von layerling und kann Schadsoftware enthalten. Um auf der sicheren Seite zu sein, beziehe layerling immer nur von layerling.com. Für eine eigene Kopie gibt es einen Schnellstart für Windows, einen für den Mac und ein Docker-Image.

Mehr dazu: [Als App installieren](chapter:offline-and-install#als-app-installieren) und [Selbst betreiben](chapter:offline-and-install#selbst-betreiben)

### Läuft layerling ohne Internet?

Ja, nach dem ersten Besuch startet es ohne Netz, am besten als App installiert – sobald die Offline-Kopie im Hintergrund gespeichert ist, liegt auch der CAD-Kern auf dem Rechner. Erst bei Bedarf geholt werden nur die japanischen und chinesischen Zeichensätze und die Bilder der Anleitung. Von den Sprachen der Oberfläche enthält die Offline-Kopie Englisch und die, die du hier benutzt; wähle eine andere einmal, solange du verbunden bist, dann geht auch sie ohne Netz.

Mehr dazu: [Als App installieren](chapter:offline-and-install#als-app-installieren)

### Wie bekomme ich ein Update?

Von selbst. Eine offene Seite bemerkt eine neue Version und zeigt eine Karte mit dem, was neu ist; {{ui:newVersion.reload}} speichert erst den offenen Entwurf und lädt dann die neue Version. Auch die Startseite zeigt eine neuere Version an.

Mehr dazu: [Aktualisierungen](chapter:offline-and-install#aktualisierungen)

### Wie betreibe ich layerling auf meinem eigenen Rechner oder Server?

Es gibt einen einzeiligen Schnellstart für Windows und Mac, ein fertiges Docker-Image (`henmedia/layerling` auf Docker Hub und `ghcr.io/henmedia/layerling` für amd64 und arm64) sowie einen statischen Export für jeden Webserver. Ein statischer Export gehört in den Wurzelordner einer Adresse (nicht in einen Unterordner und nicht direkt von der Festplatte geöffnet); mit einem beschreibbaren Ordner `store` und PHP bietet er auch gemeinsamen Projektspeicher. Unter Docker oder Node schaltet `LAYERLING_SHARED_PROJECTS_DIR` den gemeinsamen Serverspeicher ein, und eine lokale Kopie bringt außerdem die MCP-Brücke für KI-Werkzeuge mit.

Mehr dazu: [Selbst betreiben](chapter:offline-and-install#selbst-betreiben)

### Meine eigene Kopie bricht mit „JavaScript heap out of memory“ ab. Was nun?

Dem kleinen Server auf deinem Rechner ging der Arbeitsspeicher aus, während er layerling vorbereitet hat. Das kam auf Rechnern mit etwa 8 GB Arbeitsspeicher vor; neuere Versionen brauchen viel weniger. Schließe das Fenster „layerling server“ und starte layerling über die Verknüpfung „Start layerling“: Sie holt zuerst das Update. Hast du layerling als ZIP-Datei heruntergeladen, lade die aktuelle herunter. Bis deine Kopie wieder läuft, kannst du layerling.com benutzen, das braucht keinen Server auf deinem Rechner. Die Entwürfe aus deiner eigenen Kopie erscheinen dort nicht, weil der Browser sie für jede Adresse getrennt aufbewahrt; verloren sind sie nicht.

Mehr dazu: [Selbst betreiben](chapter:offline-and-install#selbst-betreiben)

### Welche Browser und Tablets gehen?

Chrome, Edge, Firefox und Safari, am Rechner, auf dem Tablet oder dem Telefon; die 3D-Ansicht braucht WebGL. Ein paar Dinge können nur Chrome und Edge: in eigene Dateien und Ordner schreiben, der Sicherungsordner und das Öffnen von .lyl-Dateien per Doppelklick. Auf dem Tablet tut ein Finger, was sonst die linke Maustaste tut. Brave kann auch in deine Dateien und den Sicherungsordner schreiben, wenn du `brave://flags` öffnest, **File System Access API** auf Enabled stellst und Brave neu startest; dort ist es anfangs ausgeschaltet. Auf dem Tablet öffnet ein langes Drücken das Rechtsklick-Menü samt {{ui:contextMenu.selectMultiple}}, zwei Finger zoomen und verschieben, und {{ui:camera.touchRotate}} sowie der Griff-Knopf in der Ansichtsleiste verhindern versehentliches Verschieben; ein Apple Pencil oder S Pen arbeitet feiner als ein Finger. Installiere layerling auf iPad oder iPhone über Teilen → „Zum Home-Bildschirm“, damit Safaris Sieben-Tage-Regel deine Entwürfe nicht löscht.

Mehr dazu: [Finger und Stift](chapter:tablet-and-touch#finger-und-stift)

### Warum steht meine Ansichtsleiste in zwei Spalten?

Weil die 3D-Ansicht für eine Spalte nicht hoch genug ist; in zwei Spalten rutscht keiner ihrer Knöpfe unter den unteren Rand. Größere Bedienelemente ({{ui:workspace.toolbarSize}}) brauchen mehr Höhe: Einspaltig will die Leiste ein Browserfenster von etwa 1030 px Höhe bei mittleren Bedienelementen und etwa 1430 px bei großen. Ist {{ui:workspace.measureBar}} eingeschaltet, ist die Leiste drei Knöpfe kürzer und bleibt schon ab etwa 920 px (mittel) bzw. 1270 px (groß) einspaltig.

Mehr dazu: [Die Ansichtsleiste](chapter:view-and-workplane#die-ansichtsleiste)

### Meine 3D-Maus wird nicht erkannt oder dreht falsch herum. Was kann ich tun?

Klicke in Chrome oder Edge in den Einstellungen unter {{ui:workspace.controls}} auf {{ui:workspace.spaceMouseConnect}} und wähle das Gerät; das ist nur einmal nötig. Manche 3D-Mäuse findet der Browser auch als Spielcontroller: Dann nimmt layerling die Maus auf, sobald du die Kappe bewegst, ohne diesen Klick. Eine verkehrte Richtung hakst du unter dem Knopf an; beide Wege merken sich ihre Haken getrennt. Die Zusatztasten der Maus werden nicht ausgewertet. In Firefox und Safari oder mit 3DxWare, dem Treiber von 3Dconnexion, hakst du stattdessen {{ui:workspace.spaceMouse3dx}} an: Dann bewegt 3DxWare die Ansicht in jedem Browser, und die Tasten der Maus können Befehle von layerling ausführen, festgelegt in den Einstellungen von 3DxWare. Die Ansicht bleibt dabei immer waagerecht; die Kappe nach links oder rechts zu kippen bewegt sie deshalb nicht.

Mehr dazu: [Sich bewegen](chapter:view-and-workplane#sich-bewegen)

### Beim Verschieben der Ansicht geht mein Entwurf zu und die Startseite erscheint. Warum?

Eine Maus mit Kipprad kann „Zurück“ an den Browser senden, wenn du das Rad leicht schräg drückst. Solange du die mittlere Taste hältst, beachtet layerling Zurück nicht. Wirft dich ein Kippen oder eine Seitentaste trotzdem hinaus, öffne die Einstellungen und schalte unter {{ui:workspace.controls}} {{ui:workspace.browserBackLeaves}} aus.

Mehr dazu: [Sich bewegen](chapter:view-and-workplane#sich-bewegen)

### Ein Klick auf Oben im Ansichtswürfel dreht meinen ganzen Entwurf. Warum?

Oben dreht die Ansicht immer so, dass die Vorderseite der Platte unten liegt. Hast du vorher von hinten oder von der Seite geschaut, schwenkt der Entwurf dafür herum. Soll die Ansicht so gedreht bleiben, wie sie steht, öffne die Einstellungen und schalte unter {{ui:workspace.appearance}} {{ui:workspace.viewCubeKeepsTurn}} ein: Oben und Unten, auch die Tasten [[5]] und [[6]], schauen dann gerade hinunter oder hinauf und behalten die Drehung, auf die nächste Vierteldrehung gerundet.

Mehr dazu: [Darstellung: die Ansicht](chapter:view-and-workplane#darstellung-die-ansicht)

### Ein Klick auf eine Seite des Ansichtswürfels sperrt die Ansicht. Wie drehe ich wieder frei?

Mit eingeschalteter Option {{ui:workspace.viewCubeLocksSideView}} (anfangs ist sie aus) hält ein Klick auf eine Seite des Ansichtswürfels oder die Tasten [[1]] bis [[6]] die Ansicht flach auf dieser Seite fest, bis du sie mit [[Esc]], dem Schloss am Würfel oder derselben Seite wieder löst. Wenn sich die Ansicht stattdessen sofort frei drehen lassen soll, öffne die Einstellungen und schalte unter {{ui:workspace.appearance}} die Option {{ui:workspace.viewCubeLocksSideView}} aus. Gilt für alle Entwürfe in diesem Browser.

Mehr dazu: [Darstellung: die Ansicht](chapter:view-and-workplane#darstellung-die-ansicht)

### Warum flackern zwei bündige Flächen, oder wie sehe ich, dass zwei Flächen bündig liegen?

Öffne die Einstellungen und wähle unter {{ui:workspace.appearance}} die Einstellung {{ui:workspace.flushFaces}}. Standardmäßig steht sie auf {{ui:workspace.flushFacesHatch}}: Bündige Flächen flackern nicht, und überlappende ebene Flächen ausgewählter Körper werden gegen alle anderen sichtbaren Körper ruhig diagonal schraffiert (sehr feine Netze über 20.000 Dreiecke werden ausgelassen). Wer lieber ganz ohne Zeichen arbeitet, wählt {{ui:workspace.flushFacesCalm}}; {{ui:workspace.flushFacesFlicker}} schaltet das frühere Flackern wieder ein (je nach Grafikkarte und Browser unterschiedlich).

Mehr dazu: [Darstellung: Achsenpfeile und Kantenlinien](chapter:view-and-workplane#darstellung-achsenpfeile-und-kantenlinien)

### Maße oder Griffe verdecken mein kleines Teil. Wie blende ich sie aus?

[[Q]] blendet die Maße aus und [[Umschalt+Q]] die Griffe um die Auswahl; dieselbe Taste holt sie zurück. Pfeiltasten und Ziehen gehen weiter, und wer [[V]] gedrückt hält, sieht kurz wieder alles. Soll mehr verschwinden, etwa das Raster oder die Hilfslinien, nimm {{ui:detail.title}} in der Ansichtsleiste.

Mehr dazu: [Detailgrad](chapter:view-and-workplane#detailgrad)

### Wie verschiebe ich eine Form mit den Pfeiltasten senkrecht nach oben oder unten?

Wähle die Form aus und drücke [[Strg]]+[[↑]] oder [[Strg]]+[[↓]] (auf dem Mac [[Cmd]]), um sie unabhängig von der Ansicht anzuheben oder abzusenken. Auf der Grundplatte ist das gerade hoch und runter; auf einer Arbeitsebene, die du gelegt hast, geht es senkrecht zu dieser Arbeitsebene. Ohne [[Strg]] verschieben die Pfeiltasten die Form auf der Arbeitsebene und folgen der Ansicht: [[↑]] schiebt immer von dir weg. Von oben gesehen (Ansichtswürfel oben links, „Oben“) passen sie genau zu den Richtungen auf dem Bildschirm.

Mehr dazu: [Mit der Tastatur verschieben](chapter:shapes#mit-der-tastatur-verschieben)

### Kann ich Werkzeugfenster oder Menüs auf einen zweiten Monitor verschieben?

Nein. Weil layerling im Browser statt als reine Desktop-Anwendung läuft, erlauben Browser es nicht, Bedienfelder aus dem Browserfenster auf einen anderen Bildschirm zu ziehen, und blockieren oder begrenzen Pop-ups und neue Fenster, da diese oft missbraucht werden – zudem verhält sich jeder Browser dabei anders. Interaktive Menüs in eigene Browserfenster auszulagern, würde außerdem das Ziehen von Formen auf die Arbeitsebene stören, den Tastaturfokus von den Kurzbefehlen abziehen und viele browserspezifische Fehler erzeugen. Für zwei Monitore gibt es stattdessen {{ui:camera.secondView}} in der Ansichtsleiste, das eine zweite 3D-Ansicht des Entwurfs in einem eigenen Fenster öffnet; im Hauptfenster lassen sich die Werkzeugfenster frei verschieben oder einklappen, damit die Arbeitsebene frei bleibt.

Mehr dazu: [Eine zweite Ansicht im eigenen Fenster](chapter:view-and-workplane#eine-zweite-ansicht-im-eigenen-fenster)

## KI

### Wie richte ich eine KI am einfachsten ein?

Gib einer KI, die auf deinem Rechner arbeiten kann, die Adresse `https://github.com/henmedia/layerling` und bitte sie, layerling mit seinem MCP-Server für dich einzurichten. Dafür braucht es ein Programm wie den Code-Tab der Claude-App, Claude Code, Codex, Antigravity oder Grok Build. Für Windows und Mac stehen die Schritte auch einzeln in der Anleitung.

Mehr dazu: [Schritt für Schritt für Einsteiger](chapter:ai-with-mcp#schritt-fuer-schritt-fuer-einsteiger)

### Warum erreicht die KI layerling.com nicht?

Die Brücke zwischen KI und Editor gibt es nur in einer Kopie von layerling, die auf deinem eigenen Rechner läuft. Auf layerling.com ist sie immer ausgeschaltet, und ein Chat im Browser kann nichts installieren. Die KI braucht also ein lokal gestartetes layerling und ein Programm, das MCP spricht.

Mehr dazu: [Einrichten](chapter:ai-with-mcp#einrichten)

### Ist die installierte App eine lokale Kopie?

Nein, wenn du sie von layerling.com installiert hast: Sie ist weiterhin layerling.com in einem eigenen Fenster, auch wenn sie ohne Internet startet. Bei einer lokalen Kopie läuft auf deinem Rechner ein kleiner Server, über den die KI per MCP mit dem Editor spricht; die Web-App hat keinen solchen Server. Nach dem Schnellstart läuft deine eigene Kopie unter `http://127.0.0.1:3000/`.

Mehr dazu: [Einrichten](chapter:ai-with-mcp#einrichten)

### Welche KI geht, und was kostet das?

Jedes Programm, das MCP spricht; die Anleitung beschreibt Claude, Codex, Antigravity und Grok Build. Ein Chat auf einer Website oder in einer Handy-App erreicht layerling nicht, weil er auf deinem Rechner nichts starten kann. layerling selbst kostet nichts. Was die KI kostet, bestimmt ihr Anbieter: Der Code-Tab der Claude-App zum Beispiel gehört zu den bezahlten Claude-Tarifen.

Mehr dazu: [Einrichten](chapter:ai-with-mcp#einrichten)

### Die Gemini CLI geht nicht mehr – was nun?

Seit Juni 2026 lässt Google private Konten die Gemini CLI nicht mehr nutzen. Nimm stattdessen Google Antigravity, die App oder ihr Kommandozeilenprogramm `agy`: Es findet den layerling-Skill im Projektordner von selbst, der MCP-Server kommt in seine globale Konfiguration.

Mehr dazu: [Antigravity](chapter:ai-with-mcp#antigravity)

### Wie bekommt meine eigene Kopie Updates?

Startest du sie über die Verknüpfung „Start layerling“, holt sie bei jedem Start die neueste Version, samt MCP-Server. Wurde sie anders gestartet, etwa von der KI mit `npm run dev`, bleibt sie, wie sie ist: Starte sie dann künftig über die Verknüpfung, oder bitte die KI, layerling zu aktualisieren (`git pull` und `npm install`) und neu zu starten. Starte danach auch den KI-Client neu, damit er neue Werkzeuge sieht. Läuft layerling noch, öffnet die Verknüpfung es nur wieder: Schließe zuerst das Fenster „layerling server“. Das Fenster, das die Verknüpfung öffnet, sagt, ob es aktualisiert hat oder warum es das Update übersprungen hat, etwa weil Dateien im Ordner geändert wurden. Willst du die Version behalten und nicht aktualisieren, lege im layerling-Ordner eine leere Datei namens no-update.txt an; löschst du sie, kommen die Updates wieder. Die ZIP-Datei aus den Versionshinweisen brauchst du nicht.

Mehr dazu: [Einrichten](chapter:ai-with-mcp#einrichten)

### Welche Daten gehen an den Anbieter der KI?

Was die KI liest: die Objekte des offenen Entwurfs und die Bilder der Ansicht, die sie aufnimmt. Das geht an den Anbieter deines KI-Programms wie alles andere, was du dort eingibst. Die Brücke selbst läuft auf deinem Rechner, und ohne KI verlässt nichts den Rechner.

Mehr dazu: [Was die KI kann](chapter:ai-with-mcp#was-die-ki-kann)

## Speicher, Tempo und Verlauf

### Warum wird layerling mit meiner STL langsam?

Eine STL ist ein Netz aus Dreiecken, und ein sehr großes macht den Editor langsamer, braucht viel Arbeitsspeicher und macht das Speichern langsam. layerling sagt das nach dem Import, ab 400.000 Dreiecken in einem Netz oder einer Million im ganzen Entwurf. Vereinfache das Netz zuerst, importiere nur die Teile, die du brauchst, oder baue das Teil aus layerlings eigenen Formen.

Mehr dazu: [Große Netze](chapter:files-and-saving#grosse-netze)

### Warum dauern Oberflächen lange oder machen meinen Entwurf langsam?

{{ui:inspector.surfaceTexture}} zerlegt den Körper in ein feines Dreiecksnetz (bis zu 600.000 Dreiecke), und jeder Schritt im Verlauf behält eine Kopie dieses Netzes im Speicher. Lege die Oberfläche mit {{ui:inspector.surfaceFacesPick}} nur auf die sichtbaren Flächen (alle anderen behalten wenige Dreiecke), wähle einen gröberen {{ui:inspector.surfaceSpacing}} oder geringere {{ui:inspector.surfaceDetail}} und bringe die Oberfläche erst ganz zum Schluss nach Schnitten und Verrundungen auf. Für eine flüssige 3D-Ansicht hilft zusätzlich der {{ui:workspace.fastMode}} in den Einstellungen.

Mehr dazu: [Eine Oberfläche aufbringen](chapter:shapes#eine-oberflaeche-aufbringen)

### Warum fehlen Schritte in meinem Verlauf?

Zwei Dinge kürzen ihn. Die Einstellung {{ui:workspace.savedHistory}} behält 100 Schritte je Entwurf, solange du sie nicht änderst, ältere fallen weg. Und wenn ein Entwurf zu groß ist, um mit dem ganzen Verlauf gespeichert zu werden, speichert layerling ihn mit der Hälfte der Schritte, dann wieder der Hälfte, und sagt es dir. Der Entwurf selbst wird immer vollständig gespeichert.

Mehr dazu: [Gespeicherter Verlauf](chapter:view-and-workplane#gespeicherter-verlauf)

### Was tue ich, wenn der Speicher des Browsers voll ist?

Den Tab nicht schließen und nicht neu laden: Deine neuesten Änderungen liegen nur dort. Sichere zuerst eine Kopie über den Export als .lyl. Die rote Meldung im Editor hat dafür den Knopf {{ui:notice.designNotSavedSaveCopy}}: Er lädt den Entwurf, wie er jetzt ist, ohne seinen Verlauf herunter, und das klappt auch, wenn der Speicher voll ist. Dann schaffe Platz: Schritte in der Verlaufsansicht löschen, Entwürfe entfernen, die du nicht mehr brauchst, oder sie sichern und dann löschen.

Mehr dazu: [Deine Daten, deine Sicherung](chapter:files-and-saving#deine-daten-deine-sicherung)

### Der Entwurf wird nicht gespeichert, obwohl der Speicher fast leer ist. Was nun?

Oft ist der Browser so eingestellt, dass er Websitedaten beim Schließen löscht: Er gibt layerling.com dann nur rund 300 MB, obwohl er viel mehr freien Platz meldet, verweigert ab da das Speichern und löscht beim Schließen aller Fenster womöglich auch deine Entwürfe. Sichere zuerst deine Entwürfe: diesen über den Export als .lyl, die anderen mit {{ui:dashboard.backupAll}} auf der Startseite. Erlaube Websites danach das Speichern von Daten auf deinem Gerät (in Chrome unter `chrome://settings/content/siteData`; das gilt auch für die installierte App). Nur wenn das nicht die Ursache war, lösche in den Einstellungen des Browsers die Websitedaten von layerling.com (in Chrome unter `chrome://settings/content/all`), öffne layerling wieder und hole alles mit {{ui:dashboard.restoreBackup}} zurück. Kommt die Meldung wieder, sieh nach, wie viel Platz auf der Festplatte noch frei ist. Die rote Meldung lässt sich mit dem Pfeil oben rechts zu einem schmalen Streifen zuklappen und an ihrer Titelleiste verschieben.

Mehr dazu: [Deine Daten, deine Sicherung](chapter:files-and-saving#deine-daten-deine-sicherung)

### Wie groß darf ein Entwurf sein?

Eine einzige Zahl gibt es nicht; es kommt darauf an, wo der Entwurf liegt. Im Browser setzt der Browser die Grenze, nicht layerling: Chrome und Edge geben einer Seite bis zu 60 % der Festplatte, meist viele Gigabyte für alle Entwürfe zusammen. Ein einzelner Entwurf, als .lyl oder in einem Stück gespeichert, darf gepackt bis 512 MB und entpackt bis 1 GB groß sein, ein einzelnes importiertes Netz bis rund 3,3 Millionen Dreiecke. Mit Serverspeicher auf deinem eigenen Server sind es ebenfalls 512 MB je Entwurf. Groß wird ein Entwurf meist durch seinen Verlauf, denn jeder Schritt behält seine Netze. Wie nah dein Entwurf daran ist, zeigt der kleine Balken unten in der Mitte des Fensters: Er füllt sich von Grün über Gelb und Orange bis Rot, zeigst du darauf, nennt er die Größe des Verlaufs und wie voll der Speicher des Browsers ist, und ein Klick öffnet die Schritte des Verlaufs mit ihrer Größe.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### Mein Entwurf ist zu groß zum Speichern. Was nun?

Sein Verlauf und seine Netze brauchen zusammen zu viel Platz. Das Limit liegt bei 64 MB für die Projektdaten als reiner Text, vor dem Packen; es ist nicht die Größe der Datei auf der Platte, die gepackt bis 512 MB groß sein darf. Der Text muss in einem Stück in den Browser-Tab gelesen und zu Objekten gemacht werden, das braucht ein Mehrfaches seiner Größe an Speicher, und ein Tab bekommt nur wenige GB, egal wie viel RAM der Rechner hat. layerling hat es schon mit weniger Verlaufsschritten versucht, bevor es das meldet. Lösche den Verlauf in der Verlaufsansicht, vereinfache die schwersten importierten Netze, oder speichere eine .lyl nur mit dem aktuellen Stand. Der rote Hinweis dazu im Editor hat den Knopf {{ui:historyView.delete}}, du musst die Verlaufsansicht dafür nicht öffnen. Sagt die Meldung, dass ein Objekt zu groß ist, dann ist ein einzelnes Netz oder eine importierte Datei mehr, als eine Projektdatei fassen kann: Dann steht nicht der Verlauf im Weg, und es hilft nur, dieses Netz zu vereinfachen oder das Objekt herauszunehmen.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben) und [Ein importiertes Netz vereinfachen](chapter:files-and-saving#ein-importiertes-netz-vereinfachen)

### Dem Browser geht der Arbeitsspeicher aus. Was hilft?

Das passiert bei Netzen mit Millionen von Dreiecken, bei denen ein Schritt mehr Speicher braucht, als ein Browser-Tab bekommt. Verringere die Dreiecke importierter Netze mit {{ui:editor.tool.simplify}}, schließe andere Tabs und versuche es noch einmal. Passiert es beim Speichern, hilft auch ein kürzerer Verlauf. Der rote Hinweis im Editor bietet dafür {{ui:historyView.delete}} an.

Mehr dazu: [Große Netze](chapter:files-and-saving#grosse-netze)

### Ein Entwurf öffnet sehr langsam oder gar nicht. Was kann ich tun?

Meist ist sein Verlauf aus Rückgängig-Schritten sehr groß geworden. {{ui:dashboard.openWithoutHistory}} im Menü des Entwurfs auf der Startseite liest nur den aktuellen Stand; die früheren Schritte werden dabei endgültig gelöscht, sichere den Entwurf also vorher, wenn du sie behalten willst. Eine frühere Fassung aus den Sicherungen öffnet sich als neuer Entwurf.

Mehr dazu: [Sichern und Weitergeben](chapter:files-and-saving#sichern-und-weitergeben)

### layerling ruckelt. Welche Einstellungen helfen?

Der {{ui:workspace.fastMode}} in den Einstellungen schaltet Schatten, die Kantenlinien an allen Körpern und das Nachlaufen der Kamera ab und zeichnet die Ansicht nur in Bildschirmauflösung. Prüfe, ob der Browser die Grafikkarte nutzt: Unter `chrome://gpu` oder `edge://gpu` sollte neben WebGL „Hardware accelerated“ stehen. Große importierte Netze sind die andere häufige Ursache.

Mehr dazu: [Wenn sich layerling langsam anfühlt](chapter:view-and-workplane#wenn-sich-layerling-langsam-anfuehlt)

### Der Editor bleibt stehen oder rechnet lange. Warten oder neu laden?

Erst warten. Schnitte, Gruppen und Kantenarbeit werden im Hintergrund gerechnet, solange steht dort {{ui:status.computing}}; lange Aufgaben wie das Aushöhlen brechen von selbst mit einer Meldung ab und ändern nichts. Musste der CAD-Kern neu gestartet werden, sagt die Meldung das, und ein Neuladen ist nicht nötig. Neu laden ist sicher, weil sich jede Änderung von selbst speichert, mit einer Ausnahme: Solange der rote Hinweis {{ui:notice.designNotSavedTitle}} steht, exportiere erst eine .lyl.

Mehr dazu: [Wenn sich layerling langsam anfühlt](chapter:view-and-workplane#wenn-sich-layerling-langsam-anfuehlt)

### layerling sagt, ein Teil ließ sich nicht laden. Was nun?

Eine Datei des Programms ist nicht angekommen, oder ihre Kopie auf deinem Computer ist beschädigt. Deine gespeicherten Entwürfe sind nicht betroffen. Geh mit bestehender Internetverbindung zurück zur Startseite und öffne den Entwurf noch einmal: Eine beschädigte Datei holt layerling dann selbst neu vom Server. Bleibt die Meldung, schließe layerling ganz und starte es ein paar Minuten später neu. Lösche dafür nicht die Browserdaten: Damit wären auch deine Entwürfe weg.

Mehr dazu: [Aktualisierungen](chapter:offline-and-install#aktualisierungen)

### Die 3D-Ansicht bleibt leer, oder eine Meldung sagt, sie konnte nicht starten. Was nun?

Der Browser konnte WebGL nicht starten, das die 3D-Ansicht zeichnet. Die Ursache liegt im Browser oder im Grafiktreiber, nicht in deinem Entwurf, und deine gespeicherten Entwürfe werden nicht gelöscht. Schließe andere Tabs mit 3D-Inhalten und starte den Browser neu, schalte die Hardwarebeschleunigung ein, erlaube WebGL, falls eine Datenschutz-Einstellung oder eine Erweiterung es sperrt, und aktualisiere Browser und Grafiktreiber. Ein anderer Browser ist ein schneller Test.

Mehr dazu: [Wenn sich layerling langsam anfühlt](chapter:view-and-workplane#wenn-sich-layerling-langsam-anfuehlt)

## Importierte Modelle

### Umstieg von einem anderen CAD-Programm: Welche Dateiformate kann ich importieren, und was kommt mit?

Importiere möglichst STEP, wenn dein CAD-Programm es exportiert: STEP bringt exakte CAD-Geometrie (Verrundungen, Fasen und runde Flächen arbeiten direkt sauber), Teilenamen, Farben und Baugruppen als verschachtelte Bündel mit. STL, OBJ und 3MF kommen als Dreiecksnetze herein (3MF sowie OBJ mit `.mtl` oder ZIP behalten Farben, und im Slicer bemalte 3MF-Flächen bleiben bemalt); auf technischen Netzen baut {{ui:editor.tool.makeExact}} wieder exakte Flächen auf. Für 2D-Umrisse importiert DXF geschlossene Formen 4 mm hoch mit eigenen Löchern und echten Bögen, SVG wird ein bearbeitbarer 4-mm-Skizzenkörper, und PNG/JPG-Bilder werden als Skizze nachgezeichnet.

Mehr dazu: [Importieren](chapter:files-and-saving#importieren)

### „Netz vereinfachen“ oder „Exakt machen“: Was nehme ich?

{{ui:editor.tool.simplify}} behält einen Teil der Dreiecke, ein schweres Modell wird also leichter; es bleibt ein Netz. {{ui:editor.tool.makeExact}} baut ein Modell aus Ebenen, Zylindern, Kegeln und Kugeln als echten CAD-Körper nach, sodass Verrundungen und Fasen sauberen Kanten folgen und ein STEP-Export echte Flächen enthält. Es nimmt bis zu 400.000 Dreiecke; eine Figur oder ein Scan bleibt ein Netz. Bei einem großen technischen Teil: erst vereinfachen, mit {{ui:simplify.keepEdges}} eingeschaltet, dann exakt machen.

Mehr dazu: [Ein importiertes Netz vereinfachen](chapter:files-and-saving#ein-importiertes-netz-vereinfachen) und [Ein importiertes Netz exakt machen](chapter:files-and-saving#ein-importiertes-netz-exakt-machen)

### Mein Netz hat zu viele Dreiecke zum Schneiden. Ist das eine feste Grenze?

Nein. Die 250.000 Dreiecke sind nur die Voreinstellung für das Schneiden importierter Netze, damit langsamere Rechner nicht stehen bleiben. Speichere deinen Entwurf und klicke dann in der Meldung auf den Knopf, der die Grenze anhebt; nach dem Gruppieren gruppiert er gleich noch einmal. Du kannst {{ui:workspace.booleanTriangleLimit}} auch selbst einstellen, in den Einstellungen unter {{ui:workspace.appearance}}, bis 5 Millionen. Auf einem schnellen Rechner dauert ein Loch in einem Netz mit 600.000 Dreiecken ein paar Sekunden; bei 2 Millionen können es 20 Sekunden oder mehr und mehrere GB Arbeitsspeicher sein. Ist das für deinen Rechner zu viel, verkleinere das Netz zuerst mit {{ui:editor.tool.simplify}}.

Oft musst du gar nicht gruppieren: Eine Aussparung, die du ungruppiert lässt, schneidet der Export aus jedem Körper einzeln heraus. Das geht schneller, und ein mehrfarbiges Modell wie eine Lithophanie behält seine Farbschichten, die das Gruppieren zu einem Körper verbinden würde. Dauert der Export trotzdem lange und berühren sich die Körper nur, setze im Exportfenster das Häkchen bei {{ui:export.keepOverlaps}}.

Mehr dazu: [Ein importiertes Netz vereinfachen](chapter:files-and-saving#ein-importiertes-netz-vereinfachen)

### Warum klappt ein Schnitt nicht, oder warum ist mein Netz „nicht dicht“?

Ein Körper lässt sich nur schneiden, wenn seine Oberfläche geschlossen ist. Hat ein importiertes Netz Lücken, nennt layerling das Teil und die Zahl der offenen Kanten und lässt es aus. Kleine Löcher schließt es selbst; größere müssen in dem Programm repariert werden, aus dem das Modell stammt, oder in einem Werkzeug zur Netzreparatur. Die Druckprüfung zeigt, welcher Körper offen ist.

Mehr dazu: [Druck prüfen](chapter:printing#druck-pruefen)

### Wie importiere ich eine SVG richtig?

Eine SVG kommt als Skizzenkörper herein, 4 mm hoch, und ihre Punkte lassen sich im Skizzenmodus ändern. Trage vor dem Import im Importfenster die Breite in Millimetern ein; ohne Zahl behält sie ihre eigene Größe. Ein Umriss, der sich selbst kreuzt, kommt mit einer Lücke dort herein, wo er sich selbst überdeckt, wie die Mitte eines fünfzackigen Sterns, der in einem Zug gezeichnet ist; eine Form, die sich nicht zu einem Körper bauen lässt, wird ausgelassen und gezählt. Füge dann im Zeichenprogramm die Stücke zusammen, schließe die Umrisse und importiere erneut. Lassen sich die Umrisse nicht zu einem exakten Körper bauen, kommt die SVG als Netz herein, und der Editor sagt es: Ein Netz hat keine Füllung zum Einstellen und kein {{ui:nameTag.makeLayers}}. Wandle Text vorher im Zeichenprogramm in Pfade um: Buchstaben, die Text geblieben sind, werden nicht gelesen.

Mehr dazu: [Importieren](chapter:files-and-saving#importieren)

### Wie bekomme ich den Umriss oder die Silhouette einer mehrfarbigen SVG?

Eine SVG in mehreren Farben kommt als ein Körper je Farbe herein, deshalb lässt sich ihre Füllung nicht für alle auf einmal einstellen. Wähle alle ihre Teile aus und klicke in der Ansichtsleiste auf {{ui:camera.sketchFromOutline}}: Ihr gemeinsamer Umriss von oben wird eine neue Skizze, und {{ui:sketch.finishSketch}} macht daraus einen Körper. In seinen Eigenschaften lässt {{ui:prop.sketchSilhouette}} die Löcher weg, und {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} macht daraus eine äußere Linie. Die Farbteile bleiben, wie sie sind.

Mehr dazu: [Füllung und Silhouette](chapter:sketches#fuellung-und-silhouette)

### Wie mache ich ein hohles importiertes Modell massiv?

Ein Modell, das mit Wand und leerem Innenraum exportiert wurde, besteht aus zwei Oberflächen: der äußeren und der inneren Schale. Beide gehören zusammen, {{ui:inspector.separateParts}} nimmt sie deshalb nicht auseinander. Setze eine einfache Form, etwa einen Quader oder eine Kugel, so in das Modell, dass sie den ganzen leeren Innenraum überdeckt, ohne außen aus der Wand zu ragen, wähle beide aus und klicke auf {{ui:editor.tool.group}}: Dann ist das Modell massiv.

Mehr dazu: [Gruppieren](chapter:solids-and-holes#gruppieren)

### Kann ich ein Netz glätten oder einzelne Punkte verschieben?

Nein. layerling ist für exakte Körper gemacht, deshalb gibt es kein Werkzeug, mit dem man eine Oberfläche glättet, modelliert oder einzelne Punkte zieht. Glätte einen Scan oder eine Figur vor dem Import in MeshLab oder Blender. Eine Stelle an einem Teil lässt sich trotzdem hier ausbessern: {{ui:editor.tool.deleteFace}} nimmt eine Beule oder Rundung von einem Körper mit exakten Flächen ab, {{ui:faceTool.title}} zieht eine ebene Fläche heraus oder hinein, und {{ui:editor.tool.hull}} über zwei kleine Quader, einen auf jeder Seite einer Stufe, füllt die Stufe. Was heraussteht, schneidest du mit einer Form weg, die auf {{ui:inspector.hole}} gestellt ist.

Mehr dazu: [Flächen löschen](chapter:edges-and-hollowing#flaechen-loeschen) und [Eine Fläche heraus- oder hineinziehen](chapter:select-and-arrange#eine-flaeche-heraus-oder-hineinziehen)

## Verrunden und Fasen

### Wie runde ich die Ecken eines Quaders oder einer Platte ab?

Für ein neues Teil nimm {{ui:shape.roundedBox}} aus {{ui:library.section.basic}} oder einen {{ui:shape.box}}, der dazu wird, sobald du ihn rundest. {{ui:prop.cornerFillet}} in den Eigenschaften oder der Punkt am Modell stellt den Radius der vier senkrechten Ecken ein, und sie bleiben rund, wenn du die Größe änderst. {{ui:prop.topBottomFillet}} rundet auch die Kanten oben und unten; für eine flache Platte lass es auf 0. Bei einem Körper, den es schon gibt: wähle ihn, klicke {{ui:editor.tool.fillet}}, dann {{ui:edge.verticalEdges}}, stelle die Größe ein und klicke {{ui:edge.apply}}.

Mehr dazu: [Kanten fasen und verrunden](chapter:edges-and-hollowing#kanten-fasen-und-verrunden)

### Warum lässt sich eine Verrundung nicht anwenden?

Meist ist sie für die Stelle zu groß: Sie würde in die Nachbarflächen laufen, oder die Kante biegt enger, als der Radius ist. Oft reichen ein oder zwei Millimeter weniger, und an spitzen Winkeln braucht eine Verrundung mehr Platz, als ihr Radius vermuten lässt. Lassen sich die Kanten nicht zusammen verrunden, nimm weniger auf einmal; die Kante, die im Weg ist, wird rot gezeichnet. {{ui:edge.findLargest}} sucht die Größe für dich.

Für Außenkanten gibt es auch einen Umweg: Baue eine einfache Form mit demselben Umriss und denselben Maßen, etwa einen Quader oder eine Kapsel, fase oder verrunde sie, lege sie genau über dein Teil, wähle beide aus und klicke {{ui:editor.tool.intersect}}. Übrig bleibt nur, was beide gemeinsam haben, so bekommt dein Teil dieselben Kanten. Damit lässt sich nur Material wegnehmen.

Mehr dazu: [Kanten fasen und verrunden](chapter:edges-and-hollowing#kanten-fasen-und-verrunden)

### Warum sind meine Verrundungen weg, nachdem ich die Skizze geändert habe?

Änderst du die Skizze mit {{ui:inspector.editSketch}}, wird der Körper neu gebaut und hat neue Kanten. layerling legt Verrundungen und Fasen wieder auf die Kanten, die dort liegen, wo die alten lagen, solange der Körper so viele Kanten hat wie vorher. Mit einer Ecke mehr oder weniger bleiben sie weg, und die Meldung sagt, wie viele. Rückgängig holt alles zurück.

Mehr dazu: [Ein Körper daraus machen](chapter:sketches#ein-koerper-daraus-machen)

### Warum kann ich manche Kanten eines importierten Modells nicht wählen?

STL, OBJ und 3MF bringen nur Dreiecke mit, und die Kantenwerkzeuge arbeiten an Netzen bis 4.000 Dreiecke. {{ui:editor.tool.makeExact}} macht aus einem technischen Teil einen echten CAD-Körper, an dem eine Bohrung einen runden Rand hat, dem eine Verrundung folgen kann. Eine STEP-Datei bringt die exakte Geometrie von Anfang an mit.

Mehr dazu: [Ein importiertes Netz exakt machen](chapter:files-and-saving#ein-importiertes-netz-exakt-machen)

### Wie fase oder runde ich Öffnungen an einem Körper mit Oberfläche oder dichtem Netz?

{{ui:inspector.surfaceTexture}} verwandelt eine Form in ein dichtes Dreiecksnetz oberhalb der 4.000-Dreiecke-Grenze von {{ui:editor.tool.chamfer}} und {{ui:editor.tool.fillet}}, und {{ui:editor.tool.simplify}} bis unter 4.000 Dreiecke würde feine Rillen oder Muster zerstören. Bringe die Oberfläche stattdessen ganz zum Schluss auf: Gruppierung aufheben, mit {{ui:inspector.surfaceRemove}} ([[Alt+X]]) die glatte exakte Form zurückholen, sie mit den Aussparungen gruppieren, die Ränder mit {{ui:editor.tool.chamfer}} oder {{ui:editor.tool.fillet}} bearbeiten und erst am Ende {{ui:inspector.surfaceTexture}} wieder aufbringen ({{ui:inspector.surfaceInside}} auslassen oder mit {{ui:inspector.surfaceFacesPick}} nur die Außenwände wählen). Bei einem importierten STL-Netz setzt du einen {{ui:shape.cylinder}} als Aussparung bündig in die Öffnung, gibst ihm die Fasenhöhe, schaltest unter {{ui:inspector.taper}} {{ui:inspector.keepProportions}} ein, machst {{ui:prop.topWidth}} um die doppelte Fase größer als {{ui:prop.bottomWidth}} und gruppierst – das schneidet eine saubere 45°-Fase direkt ins Netz.

Mehr dazu: [Eine Oberfläche aufbringen](chapter:shapes#eine-oberflaeche-aufbringen) und [Kanten fasen und verrunden](chapter:edges-and-hollowing#kanten-fasen-und-verrunden)

## Gruppen, Löcher und Maße

### Warum werden Löcher oval, wenn ich eine Gruppe in die Länge ziehe?

Eine Gruppe, deren Größe geändert wird, streckt alles in ihr, als wäre es auf Gummi gezeichnet. Wähle in den Einstellungen der Gruppe unter {{ui:inspector.groupResize}} den Punkt {{ui:inspector.groupResizeKeepParts}}: Teile, die über die ganze Gruppe reichen, werden gestreckt, Löcher und kleine Teile behalten ihre Größe und ihren Abstand zur näheren Seite.

Mehr dazu: [Größe ändern: Aussparungen und kleine Teile behalten](chapter:solids-and-holes#groesse-aendern-aussparungen-und-kleine-teile-behalten)

### Warum wird mein Schwalbenschwanz größer, wenn ich ihn zur Aussparung mache?

Damit das Gegenstück hineinpasst: Als Aussparung wird ein {{ui:shape.dovetail}} auf jeder Seite um {{ui:prop.dovetailClearance}} größer, anfangs 0,2 mm. Die angezeigte Breite und Länge bleiben die des Körpers. Beim {{ui:shape.profileBar}} ist es genauso. Brauchst du nur ein Trapez, stelle {{ui:prop.dovetailClearance}} auf 0, dann ist die Aussparung genau so groß wie der Körper. Steckt das Teil in einer Gruppe, öffne sie mit {{ui:group.edit}} und wähle es dort aus.

Mehr dazu: [Schwalbenschwanz](chapter:threads-and-mechanics#schwalbenschwanz)

### Wie drehe ich die Schwalbenschwänze beim Teilen?

In den Einstellungen des Schwalbenschwanzes, nicht mit der Ebene: Schalte bei {{ui:split.connectors.dovetail}} {{ui:split.dovetailAutoTurn}} aus und stelle {{ui:split.dovetailTurn}} ein. 0 führt die Federn längs, 90 quer, ein Winkel dazwischen dreht sie entsprechend. {{ui:split.connectorCount}} bestimmt, wie viele Federn nebeneinander stehen. Den ganzen Entwurf zu drehen hilft nicht, weil sich die automatische Richtung nach der Schnittfläche richtet.

Mehr dazu: [Teilen](chapter:solids-and-holes#teilen)

### Warum bleibt mein Gewinde gleich groß, wenn ich eine Gruppe größer mache?

Ein Gewinde in einer Platte oder ohne runde Wand darum herum behält seine Größe, damit die Schraube weiter passt. Ein Gewinde an der Wand eines runden Körpers, etwa einer Dose oder eines Deckels, wächst im Durchmesser mit, wenn du die Gruppe quer zur Achse gleichmäßig vergrößerst. Die Steigung bleibt gleich. Ändere beide Hälften (Dose und Deckel) gleichermaßen, damit sie weiter zusammenpassen. Wenn du den Durchmesser selbst festlegen willst, öffne die Gruppe oder hebe die Gruppierung auf, wähle das Gewinde und tippe den Durchmesser ein. Auch ein Gewindeloch, das ohne eigene Bohrung direkt in einen dünnen runden Ring geschnitten ist, wächst mit dem Ring mit.

Mehr dazu: [Größe ändern: Aussparungen und kleine Teile behalten](chapter:solids-and-holes#groesse-aendern-aussparungen-und-kleine-teile-behalten)

### Warum misst mein Gewindeloch weniger, als ich eingetippt habe?

Die Breite, die im Bild an einem Gewindeloch steht, zählt die Fase an der Mündung mit, und die ist weiter als das Gewinde selbst. Tippst du dort 97,5 mm ein, wird ein Gewinde mit 2 mm Steigung etwa 95,3 mm weit, und auch die Steigung ändert sich ein wenig. Tippe das Maß stattdessen in den Eigenschaften bei {{ui:prop.diameter}} ein, beim Loch und beim passenden Bolzen, und gib beiden denselben Wert bei {{ui:prop.pitch}}. {{ui:prop.clearance}} kommt beim Loch dann noch dazu und macht es weiter, nie enger. Über die Gewindespitzen gemessen ist jedes Gewindeloch enger als sein Durchmesser. Ist das Loch an einem Ende enger als am anderen, ist das Gewinde kegelig, oft noch von einer NPT-Rohrgröße, deren Maße später geändert wurden. Klicke in den Eigenschaften auf {{ui:inspector.threadMakeStraight}}, beim Loch und beim Bolzen. {{ui:prop.clearance}} zählt nur beim {{ui:thread.bore}}: Eine {{ui:thread.rod}} als Loch hat kein Spiel. Die Zeile unter {{ui:prop.diameter}} zeigt beide Maße, und {{ui:thread.counterpart}} legt ein passendes Teil dazu, Spiel inbegriffen.

Mehr dazu: [Gewinde für den 3D-Druck](chapter:threads-and-mechanics#gewinde-fuer-den-3d-druck)

### Warum bleibt mein Zylinder rund, wenn ich an einer Seite ziehe?

Ein Zylinder hat nur einen Durchmesser, darum ändert jeder Griff beide Seiten zugleich, ob {{ui:inspector.keepProportions}} an ist oder nicht. Für ein Oval wähle den Zylinder und klicke in seinen Eigenschaften auf {{ui:inspector.makeEllipse}}: Er wird zur {{ui:shape.ellipse}}, derselbe Körper, deren Länge und Breite du dann einzeln einstellst. Ein Zylinder mit Fase, Verrundung oder Wand, ein gewickelter, angeschnittener oder gruppierter oder einer, der schon zu einem Netz geworden ist, lässt sich so nicht umwandeln; nimm dafür gleich die {{ui:shape.ellipse}}.

Mehr dazu: [Die Einstellungen der Form](chapter:shapes#die-einstellungen-der-form)

### Beim Drehen am Mausrad ändert sich die Größe meines Teils. Wie verhindere ich das?

Hast du in ein Zahlenfeld geklickt, ändert das Mausrad die Zahl, solange der Mauszeiger über dem Feld steht, mit [[Strg]] in kleinen Schritten. Klicke nach dem Eintippen auf eine leere Stelle, dann reagiert das Feld nicht mehr. Soll die Größe dauerhaft geschützt sein, wähle das Teil aus und klicke auf den Schild oben in den Einstellungen ({{ui:contextMenu.lockShape}}) oder drücke [[Strg]]+[[Umschalt]]+[[L]]: Das Teil lässt sich weiter verschieben, drehen und gruppieren, behält aber seine Größe. Derselbe Klick oder dieselbe Taste entsperrt es wieder. [[Strg]] (auf dem Mac [[Cmd]]) mit dem Mausrad zoomt im Editor nirgends die Browserseite; für den Seitenzoom des Browsers nutze [[Strg]]+[[+]], [[Strg]]+[[−]] und [[Strg]]+[[0]].

Mehr dazu: [Auswählen](chapter:select-and-arrange#auswaehlen)

### Warum klappt das Gruppieren nicht, oder warum hat das Ergebnis Lücken?

Entweder ist ein Teil nicht geschlossen, das nennt die Meldung, oder zwei Teile treffen sich fast, ohne sich wirklich zu berühren. Löse die Gruppe auf, richte die Teile genau aus oder ändere eine Größe oder Position ein wenig, und gruppiere erneut. Sehr dichte Netze über der Grenze für das Schneiden importierter Netze werden gar nicht vereint.

Mehr dazu: [Gruppieren](chapter:solids-and-holes#gruppieren)

### Warum ist beim Gruppieren ein Teil verschwunden?

In einer Gruppe schneiden die Löcher jeden Körper darin, den sie berühren. Ein Teil, das in ein Loch gehört, etwa eine Buchse in eine Bohrung, wird mit weggeschnitten, wenn du alles in einem Schritt gruppierst. Löse die Gruppe mit [[Strg]]+[[Umschalt]]+[[G]] wieder auf, gruppiere zuerst den Körper mit seinen Löchern, wähle dann diese Gruppe zusammen mit dem Teil aus und gruppiere noch einmal. Die Löcher der ersten Gruppe schneiden dann nur, was in ihr ist.

Mehr dazu: [Gruppieren](chapter:solids-and-holes#gruppieren)

### Warum kann ich eine Gruppe nicht auflösen?

Die Gruppe oder das Bündel ist gesperrt oder die Form ist gesperrt (das Schloss oder der Schild oben in den Einstellungen leuchtet, und neben den Griffen sitzt ein Schloss). Entsperre sie mit [[Strg]]+[[L]] (oder [[Strg]]+[[Umschalt]]+[[L]] für die Formsperre) oder über das Schloss oder den Schild in den Einstellungen oder in der Objektliste; danach gehen {{ui:editor.tool.ungroup}} ([[Strg]]+[[Umschalt]]+[[G]]) und {{ui:inspector.separateParts}} wieder.

Wird Teilen, Skalieren oder Bearbeiten einer Gruppe mit einer Meldung abgelehnt, die ein Teil darin nennt, ist die Form dieses Teils gesperrt (sein Schild erscheint beim Aufklappen der Gruppe in der Objektliste). Wähle die Gruppe aus und drücke [[Strg]]+[[Umschalt]]+[[L]] oder klicke auf ihr Schild, um die Gruppe und alle formgesperrten Teile darin auf einmal zu entsperren.

Mehr dazu: [Gruppieren](chapter:solids-and-holes#gruppieren)

### Wie ändere ich ein einzelnes Teil in einer Gruppe?

Wähle die Gruppe und drücke [[E]], oder klicke sie doppelt an. Die Teile liegen dann einzeln da und lassen sich ändern; beim Beenden wird die Gruppe neu gebaut. Verrundungen und Fasen, die auf der ganzen Gruppe lagen, gehen beim Neubau verloren.

Mehr dazu: [Eine Gruppe bearbeiten](chapter:solids-and-holes#eine-gruppe-bearbeiten)

### Kann ich Kopien verknüpfen, sodass eine Änderung alle ändert?

Nein, und das ist Absicht. In layerling arbeitest du direkt mit den Körpern: Was du siehst, ist, was du hast, und eine Änderung an einem Teil ändert nie heimlich ein anderes. layerling ist kein parametrisches CAD-Programm und möchte auch keins werden. Verknüpfungen zwischen Teilen würden in fast jedem Werkzeug Fragen aufwerfen (Bohrungen in Gruppen, Spiegeln, nur eine Kopie abrunden, Export), layerling vor allem für Einsteiger schwerer machen und wären sehr aufwendig zu bauen und zu pflegen. Um viele Kopien auf einmal zu ändern, wähle sie alle aus: Eine Größe, die du in ihren Einstellungen eintippst, gilt dann für jede, und jede bleibt, wo sie ist.

Mehr dazu: [Mehrere Teile auf einmal ändern](chapter:select-and-arrange#mehrere-teile-auf-einmal-aendern)

### Warum wirkt ein Schutzkörper nicht, wenn ich ein Teil an den Griffen vergrößere?

Ein Schutzkörper wirkt nur bei den Befehlen, die ein Teil um ihn herum skalieren oder verformen: {{ui:scalePercent.title}} (Rechtsklick auf das Teil), Dehnen und {{ui:inspector.deformKeepingZones}} für Verjüngen, Verdrehen oder Neigen. Wenn du einen Griff ziehst oder eine Größe eintippst, skaliert layerling wie immer das ganze Teil, und der Schutzkörper bleibt ohne Wirkung. Prüfe außerdem, dass der Schutzkörper das Teil überlappt und dass {{ui:inspector.keepShapeZone}} in seinen Eigenschaften angehakt ist.

Mehr dazu: [Um Prozent skalieren](chapter:select-and-arrange#um-prozent-skalieren)

### Wie hole ich ein einzelnes Teil aus einem früheren Stand zurück?

Öffne die Verlaufsansicht, schiebe den Regler auf den Stand, der das Teil noch hatte, klicke das Teil an und wähle {{ui:historyView.bringBack}}. Eine Kopie landet im aktuellen Entwurf, so wie sie war und wo sie war, mit der Uhrzeit im Namen.

Mehr dazu: [Zurückschauen: die Verlaufsansicht](chapter:select-and-arrange#zurueckschauen-die-verlaufsansicht)

### Wie fülle ich ein Loch, das ich nicht mehr brauche?

Ist das Loch noch ein Teil einer Gruppe, löse sie mit {{ui:editor.tool.ungroup}} auf, lösche den Körper, der das Loch macht, und gruppiere den Rest wieder. Gehört es zum Körper selbst, wähle den Körper aus, klicke auf {{ui:editor.tool.deleteFace}}, halte [[Umschalt]] und klicke in das Loch, damit seine ganze Wand gewählt ist, und drücke [[Entf]]: Die Flächen ringsum schließen die Lücke. Klicke bei einem eckigen Loch jede Wand an und bei einem Loch mit Boden auch den Boden. Eine importierte STL-, OBJ- oder 3MF-Datei braucht vorher {{ui:editor.tool.makeExact}}. Sagt layerling, dass sich die Lücke nicht schließen lässt, setze einen eigenen Körper in das Loch und gruppiere beide.

Mehr dazu: [Flächen löschen](chapter:edges-and-hollowing#flaechen-loeschen)

### Wie setze ich ein Loch in die Mitte eines Dreiecks?

{{ui:editor.tool.align}} zentriert ein dreiseitiges {{ui:shape.polygon}} bereits auf seinen natürlichen geometrischen Mittelpunkt - also den Punkt, der von allen drei Ecken gleich weit entfernt ist und an den eine Welle oder Schraube gehört. Zentriere das Loch einfach mit {{ui:editor.tool.align}} von links nach rechts und von vorn nach hinten, dann sitzt es ohne weitere Verschiebung genau in der Mitte. Alle drei Seiten eines {{ui:shape.polygon}} sind gleich lang, wenn die {{ui:prop.length}} das 0,866-Fache der {{ui:prop.width}} ist: Bei 30 mm Breite ergibt das eine Länge von 25,98 mm.

Mehr dazu: [Formen setzen und einstellen](chapter:shapes#eine-form-hinzufuegen)

### Warum sind meine Skizzenlinien dünn und gestrichelt, und warum entsteht daraus kein Körper?

In der Gruppe {{ui:sketch.group.draw}} ist {{ui:sketch.construction}} eingeschaltet: Neue Linien sind dann Hilfslinien. Sie werden dünn und gestrichelt gezeichnet und gehören nie zum Körper. Schalte das mit dem Knopf oder mit [[6]] wieder aus (solange keine Linie gezeichnet wird). Eine schon gezeichnete Linie wird wieder normal, wenn du sie anklickst und {{ui:sketch.makeSolid}} wählst; für mehrere Linien ziehst du vorher mit {{ui:sketch.select}} einen Rahmen darum. Schließe dann den Umriss und klicke auf {{ui:sketch.finishSketch}}.

Mehr dazu: [Hilfslinien](chapter:sketches#hilfslinien)

### Wie hoch wird ein Körper aus einer Skizze, und wie ändere ich das?

Stelle {{ui:sketch.extrudeHeight}} direkt oben in der Leiste der Skizze ein (standardmäßig 10 mm), bevor du auf {{ui:sketch.finishSketch}} klickst. Danach kannst du den Körper auch jederzeit auswählen und in seinen Eigenschaften {{ui:prop.height}} ändern, wie bei jeder anderen Form.

Mehr dazu: [Ein Körper daraus machen](chapter:sketches#ein-koerper-daraus-machen)

### Wie bekomme ich einen Rand um einen Namen, wie mit dem Versatz in LightBurn?

Markiere den Text und klicke oben in seinen Einstellungen auf {{ui:nameTag.makeLayers}}: Die Buchstaben bleiben oben, darunter liegen breitere Schichten in eigenen Farben. Stelle ein, wie weit jede Schicht über die Buchstaben hinausreicht, nimm mit **–** Schichten weg, setze {{ui:nameTag.noHoles}} für eine Unterlage ohne Öffnungen und schalte bei Bedarf {{ui:nameTag.keyring}} dazu. Bei anderen Körpern vergrößert {{ui:editor.tool.offset}} mit dem Haken {{ui:offset.sideways}} nur den Umriss, die Höhe bleibt.

Mehr dazu: [Schichten und Namensschilder](chapter:text#schichten-und-namensschilder)

### Wie bekomme ich gleiche Abstände zwischen meinen Teilen?

Wähle mindestens drei Teile aus, drücke [[L]] ({{ui:editor.tool.align}}) und klicke neben dem mittleren Punkt einer Linie auf den breiteren Punkt mit den Strichen an beiden Seiten. Dann ist der Platz zwischen benachbarten Kanten überall gleich, auch wenn die Teile verschieden groß sind; das erste und das letzte bleiben stehen. Ist der flache Quader, auf dem sie stehen, mit ausgewählt und in dieser Richtung länger als alle, ist auch der Abstand zu seinen Rändern gleich groß. Um ein Teil mit einem eingetippten Abstand zu wiederholen, nimmst du {{ui:editor.tool.array}}.

Mehr dazu: [Gleiche Abstände](chapter:select-and-arrange#gleiche-abstaende)

### Wie mache ich den Boden eines ausgehöhlten Körpers dicker als die Wände?

Schalte im Fenster {{ui:editor.tool.hollow}} die Option {{ui:shell.floorOwn}} ein und stelle {{ui:shell.floorThickness}} ein, zum Beispiel 4 mm unter 2 mm Wänden. Ist der Körper schon ausgehöhlt, wähle ihn aus und öffne {{ui:faceTool.title}} in der Gruppe {{ui:editor.section.mirrorPattern}}, klicke auf die Innenseite des Bodens, wähle {{ui:faceTool.direction.out}}, lass {{ui:faceTool.inset}} auf 0 und stelle {{ui:faceTool.depth}} auf die zusätzliche Dicke ein, zum Beispiel 2 mm für einen 4 mm dicken Boden unter 2 mm Wänden. Klicke dann auf {{ui:faceTool.apply}}. Die Außenmaße bleiben, wie sie sind.

Mehr dazu: [Eine Fläche heraus- oder hineinziehen](chapter:select-and-arrange#eine-flaeche-heraus-oder-hineinziehen)

### Wie mache ich einen Einsatz mit Fächern für eine Schublade?

Lege einen Quader an, der etwas kleiner ist als das Innere der Schublade, klicke auf {{ui:editor.tool.hollow}} und lass nur die Seite {{ui:shell.side.top}} offen. Klappe {{ui:shell.extras}} auf und schalte {{ui:shell.dividers}} ein: Mit {{ui:shell.dividersGrid}} stellst du ein, wie viele quer und längs stehen, mit {{ui:shell.dividersManual}} setzt du jede Wand selbst, sodass die Fächer verschieden groß sein können. Klicke dann auf {{ui:shell.apply}}. Um die Trennwände später zu ändern, öffnest du {{ui:editor.tool.hollow}} bei diesem Quader noch einmal.

Gehst du stattdessen von der äußeren Kiste aus, setze den Haken bei {{ui:shell.insert}}: Dann werden die Trennwände zu einer eigenen Schale, die hineinpasst. Eine Schublade mit offener Seite bekommt nur eine lose Schale ohne Trennwände. Für eine unterteilte Schublade druckst du den Einsatz deshalb als eigenes Teil und legst ihn hinein.

Mehr dazu: [Körper aushöhlen](chapter:edges-and-hollowing#koerper-aushoehlen)

### Warum liegen die Kopien eines Kreismusters so weit auseinander?

Ein Kreismuster dreht die Kopien um einen Mittelpunkt, und der Abstand des Teils zu diesem Mittelpunkt ist der Radius. Ohne gesetzten Drehpunkt ist der Mittelpunkt die Mitte der Platte, ein Teil abseits der Mitte bekommt also einen weiten Kreis. Für einen engen Ring setze {{ui:array.centerX}} und {{ui:array.centerY}} im Muster auf einen Punkt neben dem Teil, so weit von ihm entfernt, wie der Radius des Rings sein soll, oder klicke vor dem Öffnen des Musters mit {{ui:editor.tool.rotationPivot}} eine Fläche nahe diesem Punkt an.

Mehr dazu: [Muster: Reihe und Kreis](chapter:select-and-arrange#muster-reihe-und-kreis)

### Wie teile ich ein Teil in mehr als zwei Stücke?

Wähle das Teil aus, öffne {{ui:split.title}}, bleib bei {{ui:split.modeSplit}} und stelle {{ui:split.pieces}} auf eine Zahl von 2 bis 10. Alle Schnitte entstehen auf einmal in gleichen Abständen, und jeder bekommt die eingestellten Verbinder. Ist das Teil zu groß für deinen Drucker, nimm stattdessen {{ui:split.modeFit}}: Das schneidet in X, Y und Z zugleich, in so wenige Stücke, wie auf die Druckplatte passen.

Bei mehr als zwei Stücken lassen sich die Schnitte nicht einzeln platzieren. Für Schnitte an eigenen Stellen lass {{ui:split.pieces}} auf 2 und teile, wähle dann das Stück aus, das du weiter teilen willst, und teile es an der nächsten Stelle.

Mehr dazu: [Teilen](chapter:solids-and-holes#teilen)

### Wie teile ich nur einen Teil eines Modells, etwa die Wände eines Hauses ohne das Dach?

{{ui:split.title}} schneidet nur, was ausgewählt ist, und die Ebene geht immer ganz hindurch. Ist das Dach ein eigenes Objekt, wähle nur die Wände aus und teile sie; das Dach bleibt ganz. Stecken beide in einer Gruppe, klicke zuerst auf {{ui:editor.tool.ungroup}}.

Ist das Haus ein einziger Körper, trenne zuerst das Dach ab: Stelle {{ui:split.orientation}} auf **Z**, schiebe die Ebene knapp unter das Dach und teile. Wähle dann nur den unteren Teil aus und teile ihn, wo du willst. Für einen zweiten Schnitt quer zum ersten wähle beide Hälften aus.

Soll nur an einer Stelle geschnitten werden, etwa ein Finger von einer Figur, nimm den {{ui:shape.box}} als Schnittwerkzeug. Füge ihn ein, stelle ihn auf {{ui:inspector.hole}} und schiebe und drehe ihn so, dass er alles jenseits des Schnitts bedeckt und sonst nichts: Seine Fläche ist die Schnittebene. Wähle Modell und {{ui:shape.box}} aus und klicke auf {{ui:editor.tool.group}}. Soll das abgeschnittene Stück als eigenes Teil erhalten bleiben, lass den {{ui:shape.box}} auf {{ui:inspector.solid}}, wähle beide aus, klicke auf {{ui:editor.tool.cutOut}} mit dem Modell als {{ui:cutOut.host}}, schalte {{ui:cutOut.keepBoth}} ein und setze {{ui:cutOut.clearance}} auf 0.

Mehr dazu: [Teilen](chapter:solids-and-holes#teilen)

### Wie wähle ich, welche Hälfte beim Teilen die Zapfen bekommt?

Bei {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} und {{ui:split.connectors.snaps}} sitzen Zapfen, Kragen, Feder oder Finnen immer auf der Hälfte hinter dem Pfeil der Schnittebene (der Minus-Hälfte), und Löcher, Aussparung, Nut oder Schlitz in der Hälfte, auf die der Pfeil zeigt (der Plus-Hälfte). Klicke im Fenster {{ui:split.title}} auf {{ui:split.swapSides}}, um die Ebene an Ort und Stelle um 180° zu drehen – die Hälften tauschen die Rollen, ohne dass der Schnitt sich verschiebt. Ein Schwalbenschwanz tauscht sie bei einem Schnitt von selbst, wenn die Minus-Hälfte für mehr seiner Nuten Platz hat als die Plus-Hälfte, etwa bei einem Teil, das nur auf einer Seite des Schnitts verdickt ist; so behält jeder Schnitt seine Leisten.

Mehr dazu: [Teilen](chapter:solids-and-holes#teilen)

### Wie baue ich einen Trichter oder einen hohlen Kegel?

Nimm den {{ui:shape.loft}} aus der Formenbibliothek (unter {{ui:library.section.vessels}}). Stelle beide Umrisse auf {{ui:loft.round}}, gib Unter- und Oberseite je eine eigene Breite und Länge (deine beiden Durchmesser), stelle die Höhe und eine {{ui:prop.loftWall}} ein, etwa 3 mm: Der Körper wird zu einem Rohr, das an beiden Enden offen ist. {{ui:prop.loftTopWall}} gibt der Oberseite eine eigene Wand, Versatz und Neigung der Oberseite lehnen sie zur Seite, etwa für einen Gießschnabel, und {{ui:prop.loftSegments}} bestimmt, wie rund er wird.

Mehr dazu: [Übergang](chapter:threads-and-mechanics#uebergang)

### Wie bekomme ich ein Voronoi-Muster auf einen beliebigen Körper?

Wähle den Körper aus, klicke auf {{ui:editor.tool.hollow}}, lass die Richtung auf {{ui:shell.direction.inward}} und schalte {{ui:shell.openWall}} ein: Voronoi-Zellen werden ganz durch die Wand geschnitten. {{ui:shell.openWallCell}} und {{ui:shell.openWallWeb}} bestimmen, wie fein das Muster wird. Lassen sich die Zellen nicht schneiden, etwa bei einem kleinen oder flachen Körper, stelle sie kleiner. {{ui:shape.vase}} und ein {{ui:shape.egg}}, das sich öffnen lässt, haben denselben Schalter in ihren eigenen Einstellungen.

Soll das Muster nur auf der Oberfläche liegen, nimm {{ui:inspector.surfaceTexture}} mit dem Muster {{ui:surfaceTexture.cells}}. Für eine flache Platte mit Zellen nimm {{ui:shape.patties}} mit dem Muster {{ui:patties.pattern.cells}}; mit {{ui:prop.pattiesMode}} auf {{ui:patties.mode.pieces}} und als {{ui:inspector.hole}} schneiden sie die Zellen in einen anderen Körper, sobald beide gruppiert sind.

Mehr dazu: [Körper aushöhlen](chapter:edges-and-hollowing#koerper-aushoehlen)

### Wie bekomme ich ein Voronoi-Muster auf ein Ei, das sich öffnen lässt?

Lege ein {{ui:shape.egg}} auf die Platte, wähle unter {{ui:prop.eggParts}} aufklappbare, schraubbare, steckbare, klickbare oder aufgebrochene Hälften und schalte {{ui:shell.openWall}} direkt in den Einstellungen des Eis ein – {{ui:editor.tool.hollow}} brauchst du dafür nicht, weil die Hälften schon hohl sind. Nahtring, Verbindung, Scharniergelenke, Griffzunge, flacher Boden und Fadenloch bleiben geschlossen, damit das Ei sauber schließt. {{ui:shell.openWallSupportFree}} ist von Anfang an aktiv, sodass die Zellen ohne Stützen drucken.

Mehr dazu: [Ei](chapter:shapes#ei)

### Wie ändere ich einen Text, nachdem ich ihn um einen Zylinder gewickelt habe?

Das Wickeln backt den Text zu einem Netz: Seine Texteinstellungen sind danach weg, und er lässt sich nicht mehr bearbeiten. Mach das Wickeln mit {{ui:editor.tool.undo}} ([[Strg]]+[[Z]]) rückgängig, ändere den flachen Text und wickle ihn mit demselben Durchmesser erneut; weiter zurück führt die Verlaufsansicht. Zur Sicherheit: Dupliziere den flachen Text vor dem Wickeln und blende die Kopie aus, dann kommst du jederzeit zu ihm zurück.

Mehr dazu: [Um einen Zylinder wickeln](chapter:shapes#um-einen-zylinder-wickeln)

### Ich finde ein Teil nicht mehr. Wo ist es?

Wahrscheinlich liegt es weit neben der Platte. Öffne die Objektliste ({{ui:editor.tool.showOutliner}} oder [[Strg]]+[[Umschalt]]+[[O]]), klicke das Teil an und drücke [[F]]: Die Ansicht springt zu ihm, egal wie weit es weg ist. Um es auf die Platte zurückzuholen, trage in seinen Eigenschaften unter {{ui:inspector.position}} bei {{ui:prop.positionX}} und {{ui:prop.positionY}} eine 0 ein. Ist das Auge neben dem Namen durchgestrichen, ist das Teil nur ausgeblendet; ein Klick auf das Auge zeigt es wieder.

Mehr dazu: [Die Objektliste](chapter:select-and-arrange#die-objektliste)

### Wie tippe ich eine Einheit oder Prozent in ein Maßfeld ein?

Jedes Längenfeld versteht eine Einheit hinter der Zahl (`mm`, `cm`, `m`, `in` oder `"`, `ft` oder `'`, `stud`) und rechnet sie in die Einheit des Feldes um – auch mit Zollbrüchen (`1 5/8 in`), mehreren Einheiten (`1 ft 2 in`) und in Summen (`1 in + 3 mm`). Bei Breite, Länge, Höhe und Durchmesser gilt eine Prozentzahl vom aktuellen Wert: `50%` halbiert ihn, `110%` schlägt ein Zehntel drauf, auch `(40+10)%` geht. Eine Summe mit Prozentzeichen wie `10+10%` bleibt ungelesen, weil sie 10,1 oder 11 meinen könnte – tippe stattdessen `110%` oder `10*1.1`.

Mehr dazu: [Formen](chapter:shapes#die-einstellungen-der-form)

### Wie setze ich einen Text oder ein Teil auf ein anderes Teil?

Wähle es aus und drücke [[C]], oder klicke es mit der rechten Maustaste an und wähle {{ui:contextMenu.carry}}. Es hängt dann am Mauszeiger und legt sich auf die Fläche darunter, auch auf den Boden einer Box oder eine Schräge, wie mit Cruise in Tinkercad. Ein Klick setzt es ab, [[Esc]] lässt es, wo es war. {{ui:editor.tool.layFlat}} macht etwas anderes: Es dreht ein Teil so, dass die angeklickte Fläche auf der Arbeitsebene liegt.

Mehr dazu: [Auf eine Fläche legen](chapter:select-and-arrange#auf-eine-flaeche-legen)

### Wie lasse ich einen Text bündig in ein anderes Teil ein?

Setze den Text so, dass er so tief in das Teil reicht, wie er eingelassen sein soll, und seine Oberseite mit der Fläche abschließt. Wähle Text und Teil aus, klicke auf {{ui:editor.tool.cutOut}}, lass {{ui:cutOut.clearance}} auf 0 und klicke auf {{ui:cutOut.apply}}: Das Teil bekommt eine Tasche in der Form der Buchstaben, und der Text bleibt bündig darin stehen, als eigener Körper, den du anders einfärben oder in einem anderen Filament drucken kannst. Ein Logo oder jeder andere Volumenkörper geht genauso.

Mehr dazu: [Körper ausschneiden](chapter:solids-and-holes#koerper-ausschneiden)

### Gibt es eine Liste aller Formen mit ihren Einstellungen?

Ja. Der [Formenkatalog (PDF)](https://layerling.com/downloads/layerling-shapes-de.pdf) führt jede Form der Bibliothek mit allen Einstellungen auf: womit sie beginnt, wie weit sie reicht und was sie bewirkt. Er wird bei jedem Release neu erzeugt.

Mehr dazu: [Alle Formen auf einen Blick](chapter:shapes#alle-formen-auf-einen-blick)

### Wie lasse ich ein Logo bis zu einer bestimmten Tiefe in ein Teil ein?

Setze das Logo, etwa eine Skizze oder eine importierte SVG, vor die Fläche, in die es soll, zum Beispiel über einen Deckel; berühren müssen sich die beiden nicht. Wähle zuerst das Logo, dann das Teil und klicke auf {{ui:editor.tool.punch}}. Wähle {{ui:punch.depthLimit}}, stelle {{ui:punch.depth}} ein, zum Beispiel 1 mm, und klicke auf {{ui:punch.apply}}: Das Teil bekommt eine Tasche mit ebenem Boden in Form des Logos. Das Logo bleibt, wo es ist; lösche es oder blende es aus, wenn du es nicht mehr brauchst. Soll ein Stück in einer zweiten Farbe in der Tasche liegen, stelle ein {{ui:punch.clearance}} ein, damit es hineinpasst.

Mehr dazu: [Einen Umriss durch einen Körper stanzen](chapter:solids-and-holes#einen-umriss-durch-einen-koerper-stanzen)

### Wie baue ich einen Schiffs- oder Flugzeugrumpf aus seinen Querschnitten?

Zeichne jeden Querschnitt (Spant) als eigene Skizze oder importiere ihn als SVG, jeweils mit einem Umriss. Staple sie flach liegend, jeden auf der Höhe, auf der er im Rumpf sitzt, wähle alle aus, bis zu zwölf, und klicke auf {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} in den Einstellungen führt die Wände in einer Kurve durch alle hindurch. Drehe danach den fertigen Körper, um den Rumpf hinzulegen. Willst du später einen Querschnitt ändern, öffne den Körper mit {{ui:group.edit}}.

Mehr dazu: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#schnittmenge)

### Wie mache ich aus einem Bild ein Puzzle?

Lege das Bild als Referenzbild über eine flache Platte und klicke auf seiner Karte auf {{ui:referenceImage.paint}}. Wähle dann die Platte aus und klicke auf {{ui:editor.tool.jigsaw}}. Die Farben bleiben auf den Teilen; für mehrere Farben exportierst du als 3MF.

Mehr dazu: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#puzzle)

### Kann ich die Formenbibliothek ausdrucken?

Ja. Im Abschnitt [Alle Formen auf einen Blick](chapter:shapes#alle-formen-auf-einen-blick) stehen alle Formen der Bibliothek in ihren Abschnitten mit Bild und Namen. Der Knopf darüber druckt die Übersicht für sich allein oder speichert sie als PDF, mit einer Linie unter jeder Form für eigene Notizen.

Mehr dazu: [Alle Formen auf einen Blick](chapter:shapes#alle-formen-auf-einen-blick)

### Wie richte ich zwei verschraubte Teile so aus, dass sie festgezogen fluchten?

Stelle beide Teile auf der Arbeitsfläche genau so zusammen, wie sie festgezogen sitzen sollen, mit fluchtenden Markierungen und aneinanderliegenden Stirnflächen. Wähle beide Teile aus und starte {{ui:inspector.matchThreads}} im Eigenschaftenfenster, im Kontextmenü oder in der Befehlssuche: layerling setzt {{ui:prop.threadStartAngle}} an einem Gewinde so, dass die tragenden Flanken mit aufgebrauchtem Spiel sauber anliegen. Nach einem kurzen Probedruck lässt sich {{ui:prop.threadStartAngle}} um die letzten Grad fein nachstellen, falls gedruckte Flächen oder Elefantenfuß den Anschlag leicht versetzen.

Mehr dazu: [Gewinde für den 3D-Druck](chapter:threads-and-mechanics#gewinde-fuer-den-3d-druck)

## Drucken und Export

### STL, 3MF, OBJ oder STEP: Was nehme ich?

Für den Drucker 3MF oder STL. 3MF behält jeden Körper als Teil mit Namen und Farbe; STL ist ein einziges Netz in einer Farbe. OBJ trägt ebenfalls Farben. STEP ist für andere CAD-Programme: Es enthält die exakte Geometrie mit Verrundungen und Fasen.

Mehr dazu: [Exportieren](chapter:files-and-saving#exportieren)

### Warum ist meine STL zehnmal zu groß oder zu klein?

Eine STL-Datei kennt keine Einheit, nur nackte Zahlen. layerling schreibt sie in Millimetern. Ein Programm, das sie als Zentimeter liest, zeigt das Modell zehnmal zu groß. Wähle dort beim Import Millimeter, oder exportiere 3MF, denn darin steht die Einheit. Ist auch das 3MF zu groß, sieh nach der Einheit in layerling: Mit {{ui:scale.centimeters}} unter {{ui:workspace.title}} bedeutet 10 also 100 mm. Liest ein Programm die Zahlen als Zoll, erscheint das Modell 25,4-mal zu groß: Ein Teil von 3,5 Zoll (88,9 mm) Höhe kommt mit etwa 90 Zoll an. Wähle auch dort Millimeter.

Mehr dazu: [Exportieren](chapter:files-and-saving#exportieren)

### Mein 3MF öffnet sich im Slicer auf einer Platte. Wie bekomme ich eine Platte je Teil?

Das 3MF von layerling enthält keine eigenen Platten: Bambu Studio und OrcaSlicer lesen die Platten aus einem 3MF nur zusammen mit dessen Projekteinstellungen, und die würden deine eigenen Drucker-, Filament- und Prozessprofile ersetzen, deshalb lässt der Export sie weg. Drücke nach dem Öffnen im Slicer **Anordnen** (Arrange, A): Teile, die den größten Teil des Druckbetts brauchen, kommen je eines auf eine Platte. Oder wähle im Export unter {{ui:export.plates}} {{ui:export.platesEach}}: Du bekommst eine ZIP-Datei mit einem 3MF je Platte, mit {{ui:export.saveToShared}} die einzelnen Dateien im Serverordner.

Mehr dazu: [Exportieren](chapter:files-and-saving#exportieren)

### Kann ich etwas entwerfen, das größer ist als mein Druckbett?

Ja: In {{ui:workspace.title}} unter {{ui:workspace.workplane}} geht die Liste {{ui:workspace.size}} bis 2000 × 2000 mm, und bei {{ui:workspace.width}} und {{ui:workspace.length}} kannst du je bis zu 5000 mm eingeben. Zum Drucken legst du zuerst mit {{ui:dashboard.openCopy}} im Menü des Entwurfs auf der Startseite eine Kopie an, denn die nächsten Schritte rücken die Teile auseinander. In der Kopie wählst du an derselben Stelle unter {{ui:workspace.printer}} deinen Drucker: Jede Druckplatte ist dann so groß wie sein Druckbett. Ein Teil, das dafür zu groß ist, wählst du aus und zerlegst es mit {{ui:split.modeFit}} in {{ui:editor.tool.split}}. Klicke dann, ohne etwas auszuwählen, auf {{ui:editor.tool.buildPlates}} und in der Leiste auf {{ui:plates.arrange}}; was auf keine Platte passt, bleibt stehen, und [[D]] setzt ausgewählte Teile ab, die in der Luft hängen.

Mehr dazu: [Druckplatten](chapter:view-and-workplane#druckplatten)

### Wie kommen meine Farben in den Slicer?

Exportiere 3MF. Jeder Körper behält seine Farbe, und ein Körper, der in mehreren Farben bemalt ist, trägt die Bemalung auf seinen Flächen. Bambu Studio und OrcaSlicer fragen beim Öffnen, wie die Farben deinen Filamenten zugeordnet werden. Jeder Körper kommt mit dem Filament seiner Farbe an, das du im Slicer ändern kannst; bei einem Körper mit mehreren Farben sind zusätzlich die Flächen mit ihren Filamenten bemalt, damit auch OrcaSlicer und die darauf aufbauenden Slicer diese Farben übernehmen. Das Exportfenster zeigt die Farben unter {{ui:export.colors.title}}, nummeriert in der Reihenfolge, in der der Slicer daraus die Filamente 1, 2, 3 … macht: Kommen im Druck Farben vertauscht heraus, sieh nach, welches Filament jede Nummer bekommen hat. Zwei fast gleiche Farben werden trotzdem zwei Filamente; {{ui:export.colors.merge}} macht eine daraus.
Zwei beliebige andere legst du unter {{ui:export.colors.combine}} zusammen: Wähle die Farbe, die wegfällt, und die, zu der sie wird. So verschwindet auch eine Farbe, die du fast überall übermalt hast und deren letzte Krümel trotzdem ein eigenes Filament wurden.
Importierst du die 3MF in ein Bambu-Studio-Projekt, das schon offen ist? Dann behält Bambu Studio die Filamente des Projekts und bemalt die bemalten Flächen mit den Nummern der Datei: Ein Pink, das in der Datei Filament 2 ist, kommt auf Filament 2 des Projekts an. Wähle deshalb im Exportfenster für jede Farbe die Nummer des Filaments, auf dem sie in deinem Drucker liegt. Der Entwurf behält diese Nummern; eine Nummer, die keine Farbe hat, wird in der Datei ein ungenutztes Filament, und {{ui:export.colors.renumber}} bringt die Farben wieder in ihre Reihenfolge.

Übernimmt dein Slicer, zum Beispiel Creality Print, die Farben einzelner Körper nicht, wähle alle Teile aus, klicke {{ui:editor.tool.group}}, schalte {{ui:inspector.multicolor}} ein ([[Umschalt+M]]) und exportiere noch einmal als 3MF. Liegen flache Farbschichten übereinander, lass sie besser getrennt oder als Bündel: Bei einer Gruppe kann die Farbe im Slicer in die Schichten darunter durchschlagen. STL trägt nie Farben; PrusaSlicer 2.9 liest bemalte 3MF-Farben (bis zu 15), während Cura 3MF-Farben ignoriert und einen Farbwechsel nach Schichthöhe oder getrennte Dateien je Farbe braucht.

Mehr dazu: [In mehreren Farben bemalen](chapter:shapes#in-mehreren-farben-bemalen)

### Wie drucke ich zwei Materialien, etwa TPU und PETG, so dass sie zusammenhalten?

Schalte im Slicer **Beam Interlocking** (Strahlverzahnung) ein: Wo sich die beiden Filamente berühren, druckt er Stege des einen in das andere und wechselt alle paar Schichten ihre Richtung. OrcaSlicer, Bambu Studio und PrusaSlicer 2.9 können das; ab Werk ist es aus. Aus layerling brauchst du dafür zwei Körper, die sich ohne Spalt berühren: Zerlege das Teil mit {{ui:editor.tool.split}}, {{ui:split.connectors}} auf {{ui:split.connectors.none}}, gib jeder Hälfte eine eigene Farbe und exportiere 3MF. Lass im Slicer beide als Teile eines Objekts zusammen. Soll es auch im Modell selbst halten, wähle stattdessen {{ui:split.connectors.dovetail}}, stelle {{ui:split.connectorClearance}} auf 0 und schalte {{ui:split.dovetailChamfers}} aus. Drucke zuerst ein kleines Probestück, denn nicht jedes Materialpaar hält gleich gut.

Mehr dazu: [Teilen](chapter:solids-and-holes#teilen)

### Meine Teile passen nicht ineinander. Wie viel Spiel brauchen sie?

Meist 0,2 bis 0,4 mm, je nach Drucker. Die Passprobe misst es: Drucke die kleine Platte mit sieben Löchern, suche das engste Loch, in dem sich der Stift noch dreht, und trage diesen Wert als Spiel deines Druckers ein. Neue Deckel, Schwalbenschwänze und Gewinde gehen dann von ihm aus. Stecken die Teile in deinem Entwurf schon ineinander, klicke das Paar in der Liste von {{ui:editor.tool.clearance}} an und dann auf {{ui:fitPiece.make}}: Nur die Stelle, die passen muss, kommt als zwei kleine Stücke heraus, die du zuerst druckst.

Mehr dazu: [Spiel deines Druckers: die Passprobe](chapter:printing#spiel-deines-druckers-die-passprobe)

### Meine Bausteine sitzen zu fest oder zu locker. Wie finde ich die richtige Passung?

Wähle einen Baustein aus und klicke in seinen Einstellungen auf {{ui:workspace.fitTestMake}}. Das legt zwölf kleine Steine auf die Platte, sechs zwei Noppen und sechs eine Noppe breit, jeder mit seiner Passung als Zahl auf der Vorderseite. Drucke sie aus und probiere sie an Steinen, die du hast. Trag die Zahl des Steins, der am besten hält, bei einem Baustein unter {{ui:brick.play}} ein und klicke auf {{ui:brick.playForAll}}: Alle Bausteine im Entwurf bekommen diese Passung, und neue Steine fangen damit an. Gesperrte Steine und Steine in Gruppen behalten ihre. Hält unten eine andere Zahl besser, schalte {{ui:brick.playUnderOwn}} ein und trag sie dort ein: bei einem breiten Stein unter {{ui:brick.playTubes}}, bei einem schmalen unter {{ui:brick.playPins}}. Lösen sich Steine, die nur mit dem Rand auf Noppen sitzen, erhöhe {{ui:brick.wall}}.

Mehr dazu: [Bausteine](chapter:shapes#bausteine)

### Meine Schraube passt in die gedruckte Mutter, aber nicht ins Gewindeloch. Warum?

Ein {{ui:thread.bore}} wird genauso geschnitten wie eine {{ui:thread.nut}}, hat aber eigene Einstellungen und übernimmt die deiner Mutter nicht. Am einfachsten: die passende Mutter duplizieren, {{ui:inspector.threadRole}} auf {{ui:thread.bore}} stellen, dabei bleiben {{ui:prop.clearance}} und {{ui:prop.axialClearance}} erhalten, und die Länge einstellen. Dann beim Teil {{ui:editor.tool.ungroup}} wählen, das alte Gewinde gegen dieses tauschen und wieder {{ui:editor.tool.group}} wählen. Ein Gewinde durch ein dickes Teil ist länger als in einer Mutter und dreht schwerer; bleibt es stecken, gib 0,1 mm mehr {{ui:prop.clearance}}.

Mehr dazu: [Gewinde für den 3D-Druck](chapter:threads-and-mechanics#gewinde-fuer-den-3d-druck)

### Kann ich bewegliche Teile vor dem Drucken prüfen?

layerling simuliert keine Bewegungen, Gelenke oder Strömungen, aber du kannst die Teile Stellung für Stellung prüfen. {{ui:editor.tool.clearance}} zeigt für jedes Paar, ob sich die Teile überlappen, berühren oder zu eng stehen. Setze bei einem Teil, das sich dreht, mit {{ui:editor.tool.rotationPivot}} den Drehpunkt auf die Achse, gib unter {{ui:inspector.rotation}} einen Winkel ein und prüfe erneut. So findest du Kollisionen nur in den Stellungen, die du ausprobierst.

Mehr dazu: [Spiel prüfen](chapter:measuring-and-notes#spiel-pruefen), [Drehen und den Drehpunkt setzen](chapter:select-and-arrange#drehen-und-den-drehpunkt-setzen)

### Wie prüfe ich vor dem Drucken, ob ein Deckel auf seine Box passt?

Wähle den Deckel oder seine Box und klicke auf {{ui:editor.tool.clearance}}. Ein Deckel aus {{ui:editor.tool.lid}} bekommt eine eigene Zeile, auch wenn er neben der Box liegt: Die Prüfung setzt ihn in Gedanken geschlossen auf die Box und zeigt den engsten Spalt an der Seite. Geht der Deckel nicht drauf, erscheint rot, was im Weg ist. Ist der Spalt zu eng, mach den Deckel neu mit einem größeren Wert bei {{ui:lid.gap}}. Deckel, die gedreht oder eingeschoben werden, und solche mit Scharnier, Verschlüssen oder Band sowie geteilte stehen als {{ui:clearance.kind.unchecked}} in der Liste; drucke dafür ein kleines Probepaar.

Mehr dazu: [Spiel prüfen](chapter:measuring-and-notes#spiel-pruefen)


### Wie ändere ich einen Deckel, wenn ich die Box schon verändert habe?

Wähle die Box oder die Gruppe aus, in der sie steckt, und öffne {{ui:editor.tool.lid}} noch einmal: Das Fenster beginnt mit den Einstellungen des Deckels. Ändere, was du möchtest, zum Beispiel {{ui:lid.slideSide}}, und drücke {{ui:lid.apply}}: Der Deckel wird an seinem Platz geändert, Löcher und andere Teile bleiben erhalten, und es entsteht kein zweiter Deckel. Nur wenn du die eigene Gruppe der Box selbst auflöst, wird der Deckel als neuer gemacht.

Mehr dazu: [Ein Deckel für einen offenen Körper](chapter:edges-and-hollowing#ein-deckel-fuer-einen-offenen-koerper)

### Deckelscharniere und -verschlüsse: Welchen nehme ich?

Bei den Scharnieren unter {{ui:lid.hingeStyle}} öffnet {{ui:lid.hingeStyle.outside}} am weitesten und unterstützt das stiftlose {{ui:lid.hingeSnap}} sowie geteilte Deckel, {{ui:lid.hingeStyle.flush}} versenkt die Gelenke bündig in der Wand (öffnet bis etwa 140°) und {{ui:lid.hingeStyle.pivot}} lässt einen eingelegten Deckel auf seitlichen Stiften drehen (etwa 95°). Bei einer kleinen Box kommt {{ui:lid.hingeDots}} ohne einen Stift aus, der brechen könnte: Zwei Noppen rasten in den Deckel ein. Bei den Verschlüssen unter {{ui:lid.latchStyle}} ziehen {{ui:lid.latchStyle.draw}} am kräftigsten zu (am besten mit {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} drucken ohne lose Teile direkt am Deckel, und Clip-Verschlüsse lassen sich mit {{ui:lid.latchInPlace}} ebenfalls am Stück drucken. Druckst du in PLA und öffnest die Box oft, wähle {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} oder {{ui:lid.latchStyle.hook}} – dort biegt sich kein Kunststoff.

Mehr dazu: [Ein Deckel für einen offenen Körper](chapter:edges-and-hollowing#ein-deckel-fuer-einen-offenen-koerper)

### Warum sagt layerling, ein Teil passe nicht in den Drucker?

Das Teil ragt über den Rand der Platte oder ist höher, als der gewählte Drucker bauen kann. Es ist nur ein Hinweis und lässt sich schließen. Wähle deinen Drucker in den Einstellungen, oder zerlege ein zu großes Teil mit {{ui:editor.tool.split}}. Willst du die Meldung nicht sehen, klicke darin auf {{ui:status.bedOverhangOff}}.

Mehr dazu: [Wenn etwas nicht passt](chapter:printing#wenn-etwas-nicht-passt)

### Wie passe ich eine Gridfinity-Grundplatte an Schublade und Drucker an und teile sie?

Wähle deinen Drucker unter {{ui:workspace.title}}, schalte {{ui:prop.gridfinityLargePlate}} ein (bis 16 × 16 Einheiten) und trage die Innenmaße der Schublade unter {{ui:prop.gridfinityDrawerWidth}} und {{ui:prop.gridfinityDrawerDepth}} ein: layerling füllt die Schublade mit ganzen 42-mm-Einheiten und festem Rand abzüglich 0,5 mm Spiel. Klicke dann auf {{ui:inspector.gridfinitySplit}}, um die Platte entlang der Zelllinien in möglichst wenige druckbare Stücke zu zerlegen – verbunden mit {{ui:prop.gridfinitySwallowtail}}-Keilen, {{ui:prop.gridfinityClipNotches}} oder {{ui:prop.gridfinityPuzzle}} ohne lose Teile. Mit {{ui:inspector.gridfinitySplitOwnPlates}} landet jedes Stück auf einer eigenen Druckplatte; wo verfügbar, lassen sich auch {{ui:inspector.gridfinitySplitStaggered}} und {{ui:inspector.gridfinitySplitStrips}} zuschalten.

Mehr dazu: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Warum hängen seitliche Löcher beim Drucken oben durch?

Ein waagerecht liegendes Loch muss oben überbrückt werden, und dort hängt das Filament durch. Ein Loch mit einer Spitze oben vermeidet das, weil jede Schicht auf der darunter liegt. Für ein einzelnes Loch fügst du die Form {{ui:shape.teardrop}} hinzu, machst sie zur Aussparung und gruppierst sie mit dem Teil. Für viele Löcher öffnest du {{ui:holePattern.title}} und wählst bei {{ui:holePattern.form}} den Eintrag {{ui:holePattern.form.teardrop}}.

Mehr dazu: [Tropfenbohrung](chapter:threads-and-mechanics#tropfenbohrung)

### Wie mache ich einen dünnen Stift oder ein Schraubenloch stabiler?

Ein dünner Stift bricht oft dort ab, wo er auf das Teil trifft, weil die Wände des Slicers dort enden und nur die Füllung weitergeht. Dagegen helfen sehr schmale Schlitze im Inneren: Der Slicer legt zusätzliche Wände um sie herum, und von außen sieht man nichts. Für einen Stift fügst du zwei Formen {{ui:shape.box}} mit 0,3 mm Dicke hinzu, kreuzt sie in der Mitte des Stifts und lässt sie etwa 10 mm nach oben in den Stift und ebenso weit nach unten in das Teil reichen. Mach beide zur Aussparung und gruppiere sie mit dem Stift und dem Teil. Um ein Schraubenloch setzt du ein {{ui:shape.tube}} mit 0,3 mm Wandstärke, machst es zur Aussparung und gruppierst es ebenfalls. Lass zwischen einem Schlitz und der Außenseite oder dem Schraubenloch etwa 0,8 mm Material stehen, das sind zwei Linien einer 0,4-mm-Düse. Die Schlitze müssen innen geschlossen bleiben: Lass sie mindestens 1 mm vor jeder Fläche enden, denn ein Rohr, das ganz hindurchgeht, schneidet eine lose Hülse aus dem Teil. Wie breit ein Schlitz sein muss, hängt von Slicer und Düse ab, sieh dir deshalb vorher die Schichtvorschau an. Erscheinen dort keine zusätzlichen Wände, mach die Schlitze etwas breiter.

Mehr dazu: [Gruppieren](chapter:solids-and-holes#gruppieren)

### Warum warnt das Gussform-Werkzeug vor Hinterschnitten, und was kann ich tun?

Ein Hinterschnitt ist eine Stelle, an der das Modell oberhalb der Trennlinie breiter ist als darunter, sodass sich ein starrer Abguss nicht aus einer starren Form lösen lässt. {{ui:editor.tool.mold}} färbt Hinterschnitte am Modell rot und {{ui:mold.direction.auto}} wählt die Öffnungsrichtung mit dem geringsten Hinterschnitt (mit {{ui:mold.direction.free}} lässt sich auch schräg öffnen). Klemmt eine {{ui:mold.kind.twoPart}} trotzdem, verschiebe {{ui:mold.parting}} an die breiteste Stelle, drehe das Modell, wechsle bei Vertiefungen rundum auf {{ui:mold.pieces.four}} oder wähle eine biegsame Silikonform ({{ui:mold.kind.box}} oder {{ui:mold.kind.skin}}).

Mehr dazu: [Gussformen und Stanzwerkzeuge](chapter:edges-and-hollowing#gussformen-und-stanzwerkzeuge)

## Rund um layerling

### Wie wird layerling gebaut, und was kostet das?

layerling wird Vollzeit und jeden Tag gemeinsam mit KI-Agenten entwickelt. Ein Agent baut eine Änderung, andere sehen sie unabhängig an, suchen Fehler und testen sie, und danach geht sie zur Korrektur zurück an den ersten. Das läuft in vielen Runden hin und her, und jede Runde dauert lange, weil jeder Schritt gründlich geprüft wird, bevor etwas veröffentlicht wird. Module, die andere zu layerling beigesteuert haben, durchlaufen genau dieselben Prüfungen, ebenso Meldungen und Pull Requests von Nutzern: Die KI arbeitet an allem mit.

layerling ist kostenlos, braucht kein Konto und bleibt es auch. Kostenlos zu entwickeln ist es nicht: Die KI-Agenten dahinter kosten jeden Monat viel Geld, und layerling ist ein Vollzeitjob, der auch den Lebensunterhalt tragen muss. Eine [kleine Spende](support:) hilft, das alles zu bezahlen: die KI-Arbeit, den Server und die Arbeitszeit des Entwicklers.

Mehr dazu: [Selbst betreiben](chapter:offline-and-install#selbst-betreiben)

### Ist layerling kostenlos, und darf ich verkaufen, was ich damit entwerfe?

layerling ist freie Software unter der Lizenz AGPL-3.0, ohne Konto. Die Lizenz betrifft das Programm: Wer layerling ändert und anderen über ein Netz anbietet, muss auch den Quelltext anbieten. Für die Modelle, die du baust, stellt sie keine Bedingungen. Schriften und Modelle, die du importierst, behalten ihre eigenen Lizenzen.

Wenn du das Projekt unterstützen möchtest: Eine [kleine Spende](support:) hilft bei den Server- und Entwicklungskosten. Sie ist freiwillig, und nichts in layerling hängt davon ab.

Mehr dazu: [Selbst betreiben](chapter:offline-and-install#selbst-betreiben)

### Kann ich layerling mit einer Schulklasse nutzen?

Ja. Auf layerling.com oder als installierte Offline-App legt eine Klasse ohne Konten und Anmeldung sofort los; {{ui:workspace.simpleMode}} (`?mode=simple`) reduziert die Leiste für jüngere Klassen, {{ui:workspace.classicLook}} übernimmt Raster und Beleuchtung wie in Tinkercad, und halbfertige `.lyl`-Vorlagen können [Notizen](chapter:measuring-and-notes#notizen) und [{{ui:editor.attachments}}](chapter:files-and-saving#anhaenge) mit Aufgabenstellungen enthalten. Auf einem eigenen Schul- oder Cloud-Server legt `LAYERLING_SHARED_PROJECTS_DIR` zusammen mit `LAYERLING_NEW_DESIGNS_ON_SERVER=always` alle Entwürfe zentral ab, Vorlagen öffnen Schülerinnen und Schüler über {{ui:dashboard.openCopy}}, und `LAYERLING_USER_HEADER` hinter Basic Auth oder Schul-SSO trennt die Entwürfe pro Anmeldung in `.users/<Benutzer>/`.
Mit `LAYERLING_TEACHERS` sehen die dort genannten Lehrkräfte zusätzlich einen Ordner {{ui:shared.studentsFolder}} und öffnen jeden Schülerentwurf als Kopie, ohne die Datei des Schülers zu ändern.

Mehr dazu: [layerling in Schule und Unterricht](chapter:offline-and-install#layerling-in-schule-und-unterricht)

### Wie melde ich einen Fehler oder wünsche mir etwas?

{{ui:editor.bugReport}} in der Fußzeile speichert eine ZIP-Datei mit dem Entwurf und einem kurzen Text zu Version, Webadresse und Browser; Persönliches steht nicht darin, bei einer eigenen Kopie allerdings deren Webadresse. Hänge sie im Forum oder in den Diskussionen auf GitHub an. Fragen und Wünsche sind an beiden Orten willkommen.

Mehr dazu: [Einen Fehler melden](chapter:files-and-saving#einen-fehler-melden) und [Hilfe und Rückmeldung](chapter:offline-and-install#hilfe-und-rueckmeldung)

### Wo kann ich das layerling-Logo herunterladen?

Die Bildmarke, die Wortmarke für helle und dunkle Hintergründe sowie das App-Symbol gibt es als SVG, transparentes PNG und als Komplettpaket (ZIP) auf der [Logo-Seite](/logos.html?lang=de). Du kannst sie gerne in Videos, Anleitungen, Artikeln oder Forenbeiträgen zu layerling verwenden. Dort liegen auch Profilbanner, zum Beispiel für MakerWorld, und „Made in layerling.com“-Badges für die Ecke deiner Modellfotos.

Mehr dazu: [Hilfe und Rückmeldung](chapter:offline-and-install#hilfe-und-rueckmeldung)
