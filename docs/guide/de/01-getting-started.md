---
title: Erste Schritte
summary: Vom leeren Blatt zum ersten Teil für den 3D-Drucker – in fünf Minuten, ohne Konto und ohne Installation.
---

layerling ist ein Konstruktionsprogramm für den 3D-Druck, das direkt im Browser läuft. Du baust ein Teil aus einfachen Formen, schneidest Löcher hinein, rundest die Kanten und schickst es an den Slicer. Es gibt nichts zu installieren und nichts anzumelden. Was du baust, bleibt auf deinem Rechner.

![Die Startseite von layerling: oben „Neuen 3D-Entwurf anlegen“, darunter die eigenen Entwürfe und die Kurzanleitung.](shot:start-page)

## Einen Entwurf anlegen

Öffne [layerling.com](https://layerling.com/). Auf der Startseite klickst du auf {{ui:dashboard.createDesign}}. Damit öffnet sich der Editor mit einer leeren Arbeitsebene, dem Gitter, auf dem alles entsteht.

Hast du schon eine Datei, die du weiterbearbeiten willst, nimmst du {{ui:dashboard.importGeometry}}. Das geht mit layerling-Entwürfen (`.lyl`) genauso wie mit STL-, OBJ-, 3MF-, STEP-, SVG-, DXF-, PNG- oder JPG-Dateien. Du kannst die Datei auch aus dem Dateimanager auf die Startseite ziehen.

Alle deine Entwürfe erscheinen später auf der Startseite mit einem Vorschaubild. Sie liegen im Speicher deines Browsers und werden bei jeder Änderung automatisch gesichert. Einen Knopf zum Speichern gibt es deshalb nicht. **layerling übernimmt keine Verantwortung für Entwürfe, die im Browser gespeichert sind.** Ein Browser kann Fehler machen, und ein Update kann Probleme bereiten. Sichere deine Entwürfe deshalb von Zeit zu Zeit mit {{ui:dashboard.backupAll}} auf der Startseite oder speichere sie als Dateien. Eine Sicherung holst du mit {{ui:dashboard.restoreBackup}} zurück. Wie du Entwürfe in eine Datei packst und weitergibst, steht im Kapitel [Dateien und Speichern](chapter:files-and-saving). Wenn du eine Gedächtnisstütze möchtest, schalte in den Einstellungen (Zahnrad in der Titelzeile) {{ui:workspace.confirmTabClose}} ein: Der Browser fragt dann, bevor ein Tab mit offenem Entwurf geschlossen oder neu geladen wird. Die Einstellung gilt für jeden Entwurf in diesem Browser.

## Der Editor im Überblick

![Der Editor mit seinen beschrifteten Bereichen: oben das Menüband, links der Ansichtswürfel und darunter die Ansichtsleiste, daneben die Statusmeldung und die Objektliste, rechts die Eigenschaften der ausgewählten Form.](shot:editor-areas)

- **Oben** steht das **Menüband**. Es ist nach Aufgaben sortiert: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} und {{ui:editor.group.file}}; {{ui:editor.group.help}} steht darüber in der Titelzeile, und das Haus neben den Reitern führt zurück zur Startseite; direkt daneben startet der Plus-Knopf ({{ui:dashboard.createDesign}}) sofort einen neuen Entwurf. Ist das Fenster für alle Gruppen zu schmal, klappen die seltener gebrauchten zu einem Knopf unter ihrem Namen zusammen, an dem unten ein kleiner Pfeil in der Farbe der Gruppe hängt: Zeigst du darauf oder tippst ihn an, öffnen sich ihre Werkzeuge darunter. Bei {{ui:editor.group.history}} ist der Knopf selbst {{ui:editor.tool.undo}}, und erst der Pfeil darunter öffnet {{ui:editor.tool.redo}} und den Rest. Der Knopf von {{ui:editor.group.shapes}} trägt denselben Pfeil: Ruht die Maus darauf, öffnet sich die Formenbibliothek, und sie schließt sich kurz nachdem die Maus sie verlassen hat, außer du klickst den Knopf, arbeitest in der Bibliothek oder heftest sie an. Die Stecknadel oben rechts, links neben der Lupe, hält stattdessen alle Gruppen offen. Wenn du mit der Maus über ein Symbol fährst, steht sein Name da, auch bei einem ausgegrauten; die {{ui:interactiveHelp.title}} (das Fragezeichen unter {{ui:editor.group.help}}, oder [[Umschalt]]+[[F1]]) erklärt jedes mit einem Klick und führt zu seinem Abschnitt in dieser Anleitung. Wo du ein kleines Fragezeichen siehst, etwa in den Eigenschaften einer Form, in der Formenbibliothek oder in den Werkzeugfenstern, führt es direkt zum passenden Kapitel dieser Anleitung. Ein ausgegrautes Symbol sagt dazu, worauf es wartet, etwa {{ui:editor.needs.oneBody}} oder {{ui:editor.needs.locked}}. Findest du ein Werkzeug nicht? Drücke [[Strg]]+[[K]] und tippe seinen Namen; ein leerer Entwurf erinnert unten in der Ansicht daran.
- **In der Mitte** liegt die Arbeitsebene. Hier stellst du Formen hin, ziehst sie zurecht und siehst das Ergebnis.
- **Rechts** stehen die **Eigenschaften** der ausgewählten Form: Farbe, Maße, Lage und alles, was die Form sonst noch ausmacht. Zahlen tippen ist genauer als ziehen.
- **Links** liegt die **Ansichtsleiste** mit dem **Ansichtswürfel** darüber. Mit ihr bewegst du dich durch die Szene, mehr dazu im Kapitel [Ansicht und Arbeitsebene](chapter:view-and-workplane).
- **Neben der Ansichtsleiste** öffnet sich die **Objektliste** ([[Strg]]+[[Umschalt]]+[[O]]) mit allen Formen des Entwurfs. Mehr dazu in [Auswählen und anordnen](chapter:select-and-arrange).
- **Oben links in der Ansicht** erscheint die **Statusmeldung**, wenn layerling dir etwas mitzuteilen hat, etwa was ein Werkzeug gerade von dir erwartet. Gibt es nichts zu sagen, ist sie nicht da. Nach einem Schritt wie Vereinen sagt sie kurz, was geschehen ist, und bietet {{ui:shortcuts.undo}} an; {{ui:workspace.showStepNotices}} in den Einstellungen schaltet diese Meldungen ab.
- **Werkzeugfenster** öffnen sich über der Arbeitsebene, wenn du ein Werkzeug wie Verrunden, Muster oder Aushöhlen startest. An ihrer Titelleiste schiebst du sie beiseite, wenn sie etwas verdecken.
- **Ganz oben** wechselst du zwischen {{ui:editor.modeGeometry}} und {{ui:editor.modeSketch}}, benennst den Entwurf um und stellst Sprache und Farbschema ein.

## Die Knöpfe rund um die Arbeitsfläche

Fahre mit der Maus über einen Knopf, dann siehst du seinen Namen. Wenn du nicht sicher bist, was ein Knopf tut, klicke im Bereich {{ui:editor.group.help}} auf {{ui:interactiveHelp.title}} ([[Umschalt]]+[[F1]]) und dann auf den Knopf. Hier stehen die, nach denen am häufigsten gefragt wird.

### Einfügen

{{ui:editor.tool.paste}} ([[Strg]]+[[V]]) fügt in den Entwurf ein, was du mit {{ui:editor.tool.copy}} kopiert hast. {{ui:common.duplicate}} kopiert und fügt in einem Schritt ein. Beim Einfügen liegt jedes Teil ein Stück neben seiner alten Stelle. Teile aus einem anderen Programm können weit weg von der Platte landen, dafür gibt es in den Einstellungen unter {{ui:workspace.controls}} {{ui:workspace.pasteCentered}}: Beim Einfügen kommen die Teile dann zusammen in die Mitte der Arbeitsebene und werden darauf abgesetzt. Willst du an eine bestimmte Stelle einfügen, klicke dort mit rechts und wähle {{ui:contextMenu.pasteHere}}, oder zeige auf die Stelle und drücke [[Strg]]+[[Umschalt]]+[[V]]. Die Teile kommen dann zusammen mit ihrer Mitte an diese Stelle und stehen auf der Arbeitsebene. Ist ein {{ui:inspector.snapGrid}} eingestellt, halten sich beide daran: Die Kopie eines Teils, das auf dem Raster liegt, liegt auch darauf.

### Löschen

{{ui:common.delete}} ([[Entf]]) entfernt die gewählten Formen. {{ui:editor.tool.undo}} holt sie zurück.

### Gruppierung aufheben

{{ui:editor.tool.ungroup}} ([[Strg]]+[[Umschalt]]+[[G]]) zerlegt die gewählte Gruppe wieder in die Formen, aus denen sie gemacht wurde. Auch ein Körper aus einer Skizze mit mehreren getrennten Umrissen zerfällt so in je einen eigenen Körper pro Umriss mit eigener Skizze.

### Arbeitsbereich-Einstellungen

{{ui:editor.workspaceSettings}} öffnet die Arbeitsbereich-Einstellungen: Einheit, Größe der Platte, Drucker, Raster, Farben, Licht und mehr. Mehr dazu in [Ansicht und Arbeitsebene](chapter:view-and-workplane).

### Farbschema

{{ui:common.theme}} ganz oben bestimmt, wie layerling aussieht: wie dein System, hell, Silber, dunkel oder Graphit.

### Entwurf umbenennen

= {{ui:dashboard.nameAndDescription}} öffnet ein gemeinsames Fenster für den Namen und die Beschreibung des Entwurfs.

{{ui:editor.renameProject}}: der Stift neben dem Namen ganz oben. Tippe den neuen Namen und drücke [[Enter]]. Der Knopf daneben, {{ui:dashboard.nameAndDescription}}, öffnet ein Fenster für beides, den Namen und die Beschreibung.

### Entwurfsname

Der Name des Entwurfs ({{ui:confirm.projectName}}) steht ganz oben. Klicke ihn an, tippe, und [[Enter]] behält den Namen.

### Sichtbarkeitsoptionen

{{ui:editor.visibilityOptions}}, der Pfeil neben dem Augensymbol, enthält, was du ein- oder ausblenden kannst: die Objektliste, alles, was du ausgeblendet hast, alles außer der Auswahl ({{ui:contextMenu.hideOthers}}), die Notizen und die Überhänge des Drucks. Mehr dazu in [Auswählen und anordnen](chapter:select-and-arrange).

### Auswahl ausblenden

{{ui:editor.tool.hideSelected}} ([[Strg]]+[[H]]) blendet die gewählten Formen aus. Sie bleiben im Entwurf und in der Objektliste; {{ui:editor.visibilityOptions}} zeigt sie wieder.

### Befehle suchen

{{ui:palette.open}}: Tippe, was du suchst, ein Werkzeug, eine Form oder eine Einstellung, und klicke auf das Ergebnis.

### Ansichtsleiste ausblenden

{{ui:camera.hide}} klappt die Ansichtsleiste links weg und gibt der Arbeitsfläche mehr Platz; {{ui:camera.show}} holt sie zurück.

### Raster

{{ui:inspector.snapGrid}}, unten in den Eigenschaften, ist die Stufe, auf die Verschieben und Größenändern einrasten. Daneben ändert der kleine Schalter **mm | in** die Einheit. Mehr dazu in [Ansicht und Arbeitsebene](chapter:view-and-workplane).

### Einheit und Maßstab

Der Schalter **mm | in** neben {{ui:inspector.snapGrid}} ändert die Einheit, das Raster der Platte und die Fangstufe, für diesen Entwurf. Enthält der Entwurf Bausteine oder nutzt er die Einheit **stud**, erscheint daneben eine dritte Taste {{icon:BrickUnitIcon}}. Die Taste der gewählten Einheit nennt den Maßstab aus den Einstellungen (cm, m oder ft statt mm oder in), ihr Hinweistext den ganzen Maßstab, zum Beispiel 1:10 (Zentimeter).

### Die Fußzeile

Am Fuß des Fensters: {{ui:dashboard.sponsor}} führt zur Seite, auf der du das Projekt unterstützen kannst; {{ui:dashboard.userGuide}} öffnet diese Anleitung; {{ui:dashboard.faq}} öffnet darin die häufigen Fragen; {{ui:dashboard.forum}} führt zum Ort für Fragen, Ideen und Fehlermeldungen (die Diskussionen auf GitHub, auf Deutsch das Forum von drucktipps3d); **Facebook** führt zur Nutzergruppe dort; {{ui:editor.bugReport}} macht ein ZIP für eine Fehlermeldung; **GitHub** führt zum Projekt auf GitHub, und die Versionsnummer öffnet die Versionshinweise. Die Links zu Impressum und Datenschutz gehören dem, der die Kopie von layerling betreibt, die du benutzt. Auf der Startseite öffnet {{ui:dashboard.shortcutsLink}} die Liste der Tastenkürzel, und Impressum und Datenschutz stehen in der kleinen Zeile darunter, neben dem Markenhinweis. **Logos** steht auf der Startseite neben **Facebook** und führt zu den Logos, Profilbannern und Badges zum Herunterladen.

### Fokusmodus

= Schafft mehr Platz für die Arbeit, indem Titelzeile und Fußzeile ausgeblendet werden; der Knopf in der kleinen Fokusleiste oder [[Strg]]+[[Umschalt]]+[[F]] holen sie zurück.

Auf einem kleinen Bildschirm gibt der {{ui:focusMode.enter}} die Titelzeile und die Fußzeile an die Arbeit ab: Der Knopf mit den zwei nach außen zeigenden Pfeilen oben rechts, [[Strg]]+[[Umschalt]]+[[F]] oder die Befehlssuche schalten ihn ein. Das Menüband rückt nach oben, und die Ansicht reicht bis an den unteren Fensterrand. Eine kleine Leiste unter dem Menüband behält das Haus zur Startseite, den Plus-Knopf für {{ui:dashboard.createDesign}}, die Reiter {{ui:editor.modeGeometry}} und {{ui:editor.modeSketch}}, die Lupe, die Einstellungen und den Knopf mit den zwei nach innen zeigenden Pfeilen, der den Fokusmodus beendet; am Griff lässt sich die Leiste an eine andere Stelle ziehen, ein Doppelklick auf den Griff stellt sie zurück. layerling merkt sich die Wahl in diesem Browser, und solange der Browser den ganzen Bildschirm füllt (F11), schaltet es von selbst in den Fokusmodus.
Die Leiste zeigt auch den Namen des Entwurfs; ein Klick darauf benennt ihn um, ohne den Fokusmodus zu verlassen.
Ruht der Mauszeiger kurz am unteren Fensterrand, blendet sich die Fußzeile darüber ein und verschwindet wieder, sobald du ihn wegziehst.

### Vorschau und Präsentation

Um das Modell ohne den Editor drumherum anzusehen, schaltet [[Strg]]+[[Alt]]+[[P]] die {{ui:viewMode.preview}} ein: Menüband, Titelzeile, Fußzeile, Objektliste, Eigenschaften und Kameraleiste verschwinden, die Arbeitsebene mit ihrem Raster und der Ansichtswürfel bleiben. [[Strg]]+[[Alt]]+[[F]] schaltet die {{ui:viewMode.presentation}} ein: Nur das Modell bleibt, ohne Arbeitsebene und Auswahl, und der Browser füllt den Bildschirm, zum Vorführen eines Entwurfs oder für ein sauberes Bildschirmfoto. Dieselbe Taste, [[Esc]] oder der Knopf oben rechts stellt alles wieder her, wie es war; beide stehen auch in der Befehlssuche. Sie gehen auch in einer offenen Skizze: In der Vorschau zeichnest du weiter, und [[Esc]] beendet erst die Linie, das Werkzeug und die Auswahl, dann die Ansicht; die Präsentation zeigt nur die Zeichnung zum Verschieben und Zoomen, ohne Drehteller. In der Präsentation dreht [[T]] oder der Knopf {{ui:viewMode.turntable}} die Ansicht langsam um das Modell, zum Vorführen oder für ein kurzes Bildschirmvideo; Ziehen mit der Maus hält sie an. Bei mehreren Druckplatten dreht der Drehteller um die Teile der aktuellen Platte, und wer die Präsentation verlässt, bekommt Ansicht und Zoom von vorher zurück. {{ui:viewMode.save}} daneben macht aus einer ganzen Umdrehung eine Datei zum Verschicken, etwa an einen Kunden: ein Video von 12 Sekunden oder ein bewegtes GIF, das in vielen Mails und Foren von selbst läuft. Sie beginnt mit dem Blickwinkel und Zoom, den du gerade siehst, zeigt nur das Modell und heißt wie der Entwurf; [[Esc]] bricht ab. {{ui:viewMode.background}} gibt der Präsentation eine eigene Farbe, damit sich weiße oder sehr helle Teile abheben: eine der fertigen Farben, eine beliebige aus dem Farbfeld oder ein Hex-Wert. Die Wahl bleibt für das nächste Mal und gilt auch für die gespeicherte Datei, der Editor behält seinen Hintergrund; {{ui:viewMode.backgroundEditor}} nimmt sie zurück. Eine Skizze erscheint auf der Farbe ihres Blatts. {{ui:viewMode.text}} setzt ein paar Zeilen in eine Ecke neben das Modell, etwa seinen Namen, den Kunden und das Datum, in eigenen Farben und mit oder ohne Kasten dahinter. Sie stehen auch in der gespeicherten Datei. Sie gehören zum Entwurf und gehen in seiner `.lyl`-Datei mit, wo jeder sie lesen kann, dem du sie gibst. {{ui:viewMode.explode}} zieht die Teile mit einem Schieber auseinander und zeigt, wie sie zusammengehören: mit {{ui:viewMode.explodeAll}} von der Mitte weg, sonst entlang X, Y oder Z. Entlang einer Achse bleibt das erste Teil stehen, und die anderen entfernen sich in der Reihenfolge, in der sie aufeinanderliegen; bei einem Gehäuse ist das Z, darüber die Platine, der Deckel und die Schrauben. Die Teile eines Bündels bewegen sich einzeln, eine Gruppe als ein Teil. Die gespeicherte Datei zeigt die Teile so, wie der Schieber sie hat. Der Entwurf ändert sich nicht, und jede Präsentation beginnt bei 0 %.

![Der Vorschau-Modus: nur die Arbeitsebene mit Raster, der Ansichtswürfel und das Modell bleiben, oben rechts der Knopf zum Verlassen der Vorschau.](shot:preview-mode)

## Dein erstes Teil

Als Beispiel bauen wir einen Würfel mit einer Bohrung.

1. Klicke im Menüband auf {{ui:editor.addShape}} und wähle {{ui:shape.box}}. Die Form hängt jetzt am Mauszeiger. Ein Klick auf die Arbeitsebene setzt sie ab.
2. Rechts stellst du die Maße ein, etwa 40 mm Länge, 40 mm Breite und 20 mm Höhe.
3. Setze auf gleiche Weise einen {{ui:shape.cylinder}} in die Mitte, mit 14 mm Durchmesser und 30 mm Höhe. Er soll höher sein als der Würfel, damit er ganz hindurchreicht.
4. Wähle den Zylinder aus und klicke rechts auf {{ui:inspector.hole}}. Er wird durchscheinend: Aus dem Körper ist ein Werkzeug geworden, das Material wegnimmt.
5. Markiere beide Formen und klicke auf {{ui:editor.tool.group}}. Der Würfel hat jetzt ein Loch.

![Der Zylinder ist eine Aussparung und ragt oben aus dem Würfel heraus.](shot:hole-before)

![Nach dem Gruppieren hat der Würfel eine Bohrung.](shot:hole-after)

Genau so entstehen Bohrungen, Nuten und Taschen. Das Kapitel [Körper und Aussparungen](chapter:solids-and-holes) erklärt das ausführlich.

## Neu seit deinem letzten Besuch

= Öffnet die Liste der Neuerungen jeder Version, die neueste zuerst.

Wenn du layerling nach einer Aktualisierung wieder öffnest, zeigt dir eine Karte auf der Startseite, was seit deinem letzten Besuch dazugekommen ist: jede Version seitdem, die neueste zuerst. Warst du lange weg, rollst du in der Karte nach unten. Darunter holt {{ui:whatsNew.earlier}} auch die Versionen von vor deinem letzten Besuch dazu. Mit {{ui:whatsNew.dismiss}} schließt du sie, und sie bleibt bis zur nächsten Aktualisierung weg. {{ui:whatsNew.footerLink}} in der Fußzeile der Startseite zeigt die letzten Neuerungen jederzeit wieder. Im Editor öffnet der Knopf {{ui:whatsNew.footerLink}} neben {{ui:editor.guide}} oben rechts dieselbe Liste, ebenso die Befehlssuche; sie bleibt neben deinem Entwurf offen, während du das Neue ausprobierst. Der Browser merkt sich die zuletzt gesehene Version, und nichts über dich verlässt ihn.

Ab und zu steht darüber eine zweite Karte: eine Nachricht vom Autor von layerling, etwa zu einer Pause, in der Antworten länger dauern. Sie erscheint nur in den Tagen, für die sie gedacht ist, und {{ui:announcement.hide}} blendet sie aus. Manche, etwa ein Festtagsgruß, bleiben die ersten Tage stehen und lassen sich erst danach ausblenden.

Bei einer Kopie von layerling auf deinem eigenen Rechner oder Server hat der Hinweis „Update verfügbar“ einen Knopf, {{ui:update.previewShow}}, der auflistet, was das Update bringt, bevor du es einspielst. Die Liste wird nur beim Drücken des Knopfs von GitHub geholt.

## Vom Entwurf zum Druck

Wenn dein Teil fertig ist, klickst du auf {{ui:editor.export}}, wählst STL oder 3MF und lädst die Datei herunter. Die öffnest du in deinem Slicer, zum Beispiel in Bambu Studio, PrusaSlicer, OrcaSlicer oder Cura. Wer seinen Drucker in den Einstellungen wählt, sieht schon beim Bauen, ob das Teil auf die Druckplatte passt. Mehr dazu im Kapitel [Drucken](chapter:printing).

> **Tipp:** Wenn du von Tinkercad kommst, wirst du dich schnell zurechtfinden: Platte, Formen, Körper und Aussparung, Gruppieren, Ausrichten und Spiegeln funktionieren fast genauso. Neu sind vor allem Fase und Verrundung, Aushöhlen, Gewinde und Skizzen. Auch deine eigenen Tinkercad-Designs kannst du mitnehmen, siehe [Dateien, Speichern und Weitergeben](chapter:files-and-saving).
