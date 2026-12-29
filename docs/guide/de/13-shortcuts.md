---
title: Tastenkürzel
summary: Alle Tasten auf einen Blick – direkt aus dem Programm übernommen, damit die Liste immer stimmt.
---

Die Kürzel wirken, solange die Arbeitsebene den Fokus hat. Beim Tippen in einem Feld halten sie sich heraus. Auf dem Mac gilt überall dort [[Cmd]], wo hier [[Strg]] steht. Die Tasten heißen wie auf der Tastatur deiner Sprache. Ein Buchstabe ist der Buchstabe auf deiner Tastatur; auf einer Tastatur mit anderer Schrift (kyrillisch, griechisch, arabisch, hebräisch) zählt die Taste an der Stelle des lateinischen Buchstabens.

Im Editor öffnet {{ui:editor.keyboardShortcuts}} im Bereich {{ui:editor.group.help}} dieselbe Liste als Fenster. Der Druckerknopf im Fenster ({{ui:shortcuts.print}}) druckt die Liste für sich, schwarz auf weiß, die ganze Liste auf einer Seite A4 oder Letter in drei Spalten, als Kurzübersicht zum Hinlegen; der Druckdialog des Browsers bietet auch an, sie als PDF zu speichern.

Das Feld oben im Fenster durchsucht die Liste: Es lässt nur die Kürzel stehen, in deren Satz, Gruppe oder Tasten jedes eingetippte Wort vorkommt, so lässt "verrundung" oder "ctrl+z" nur diese Zeilen übrig. Groß- und Kleinschreibung und Akzente spielen keine Rolle, und ein einzelner Buchstabe oder eine Ziffer findet diese Taste und die Wörter, die damit beginnen. Das X am Ende des Feldes leert es; mit leerem Feld ist die ganze Liste wieder da. Der Druckerknopf druckt, was das Fenster zeigt, nach einer Suche also nur die gefundenen Kürzel.

![Das Fenster mit den Tastenkürzeln im Editor.](shot:shortcuts)

## Befehlssuche

Du findest ein Werkzeug nicht? Drücke [[Strg]]+[[K]] oder klicke auf die Lupe im Bereich {{ui:editor.group.help}} und tippe, was du suchst: ein Werkzeug („Verrunden“, „Spiegeln“), eine Form („Zylinder“) oder einen Befehl („Exportieren“, „Rückgängig“). Mit den Pfeiltasten wählst du, [[Enter]] führt aus; ein Klick auf den Eintrag geht auch.

![Die Befehlssuche, über dem Editor geöffnet.](shot:command-search)

- Die Suche versteht das deutsche und das englische Wort und ignoriert Groß- und Kleinschreibung und Umlaute: „aushoehlen“ findet {{ui:editor.tool.hollow}}. Die Suche funktioniert in jeder Schrift: Ein Name wird so gefunden, wie er in der Sprache der Oberfläche steht („円柱“ auf Japanisch). Voll- und Halbbreite, Katakana und Hiragana sowie Akzente gelten als gleich.
- Jeder Eintrag zeigt die Tasten, die dasselbe tun, und die Gruppe des Menübands, in der er liegt, so lernst du, wo er sitzt.
- Ausgegraute Einträge lassen sich gerade nicht ausführen, meist weil nichts ausgewählt ist. Sie bleiben in der Liste, damit die Suche trotzdem verrät, wo das Werkzeug liegt.
- Der Name einer Form fügt diese Form auf die Arbeitsebene ein, genau wie ein Klick im Formenmenü.
- Bei leerem Feld stehen die zuletzt benutzten Befehle oben.
- Der Name eines Körpers in deinem Entwurf findet diesen Körper und wählt ihn aus, praktisch bei Entwürfen mit vielen Teilen. Körper erscheinen erst, sobald du etwas tippst.
- Eine selbst gespeicherte eigene Form findest du ebenfalls über ihren Namen, sobald du etwas tippst, und ein Klick fügt sie ein wie im Formenfenster.
- Sie funktioniert auch im Skizzenmodus, dort mit den Skizzenwerkzeugen.

Auch diese Anleitung hat oben auf jeder Seite ein Suchfeld: Tippe ein oder zwei Wörter, und es listet die Abschnitte auf, in denen alle vorkommen, die Treffer hervorgehoben. Ein Klick, oder [[Enter]] für den ersten, springt direkt dorthin. Die Seite, die sich öffnet, markiert jede Stelle, an der deine Wörter stehen, und rollt zur ersten im gewählten Abschnitt; [[Esc]] oder ein Klick auf eine Markierung nimmt sie wieder weg. Wörter in Anführungszeichen sucht es als genaue Wortfolge: "auf dem Kreisbogen" listet nur die Abschnitte auf, in denen diese Wörter genau so hintereinander stehen, und ein einzelnes Wort in Anführungszeichen wird nur als ganzes Wort gefunden, nicht als Teil eines längeren.

## Eigene Tasten

Jeden Befehl der Befehlssuche kannst du auf eine eigene Taste legen: ein Werkzeug, das du ständig brauchst, eine Form, {{ui:editor.tool.centerOnWorkplane}} oder {{ui:palette.openShapes}}.

1. Öffne {{ui:editor.keyboardShortcuts}} und klicke oben im Fenster unter {{ui:customKeys.title}} auf {{ui:customKeys.add}}.
2. Tippe ein paar Buchstaben des Befehls und klicke ihn an, oder drück [[Enter]] für den ersten.
3. Drück die gewünschte Taste, allein oder mit [[Strg]], [[Alt]] oder [[Umschalt]]. Buchstaben, Ziffern und F1 bis F12 können einen Befehl tragen.

Eine Taste, die der Editor schon nutzt, eine, die der Browser für sich behält (etwa [[Strg]]+[[W]]), oder eine deiner eigenen Tasten wird abgelehnt, und das Fenster sagt, wofür sie belegt ist. Ein Klick auf eine Taste in der Liste ändert sie, das X daneben entfernt sie, {{ui:customKeys.removeAll}} fängt von vorn an.

- Die Taste startet den Befehl genau wie die Befehlssuche. Geht er gerade nicht, meist weil nichts ausgewählt ist, sagt es die Statuszeile.
- Für ein Steuerpult mit Drehreglern oder für Makrotasten gibt es kleine Schritte als Befehle: Tippe „drehen“, „verschieben“ oder „Ansicht“. Sie drehen die Auswahl um X, Y oder Z um 1° oder 45° von ihrer jetzigen Lage aus, verschieben sie um einen Rasterschritt entlang einer Achse oder drehen und verschieben die Ansicht, während die Auswahl bleibt. Ein Druck ist ein Schritt.
- Deine Tasten stehen in der Befehlssuche neben ihren Befehlen und auf der gedruckten Liste.
- Sie bleiben in diesem Browser, wie das Farbschema. Eine Taste für ein Skizzenwerkzeug wirkt im Skizzenmodus, eine für den 3D-Editor außerhalb.
- Während du in ein Feld tippst, halten sich deine Tasten zurück wie alle anderen.

## Interaktive Hilfe

= Klicke auf einen beliebigen Knopf, ein Feld oder einen Griff, um eine kurze Erklärung zu sehen und den passenden Abschnitt im Handbuch zu öffnen ([[Umschalt]]+[[F1]]).

Du findest nicht, wo etwas über einen Knopf oder ein Feld steht? Lass dich vom Programm hinführen. Klicke auf das Fragezeichen im Bereich {{ui:editor.group.help}} oder drücke [[Umschalt]]+[[F1]]. Der Mauszeiger wird zum Fragezeichen, und was darunter liegt, bekommt einen Rahmen.

- Klicke auf einen Knopf, ein Feld, einen Schalter, einen Griff, eine Gruppe des Menübands oder die Titelleiste eines Fensters. Es tut dann **nicht**, was es sonst tut. Stattdessen öffnet sich ein kleines Fenster mit dem Namen des Elements, einer kurzen Zusammenfassung des Teils dieser Anleitung, der davon handelt, bis zu zwei weiteren Stellen, die es erwähnen, und {{ui:interactiveHelp.open}}.
- Die Hilfe gilt für das Element, auf das du gezeigt hast, nicht für das ganze Fenster darum herum. Ein Element ohne eigenen Namen nimmt das nächste um sich herum; in einem Fenster fällt es auf das Fragezeichen dieses Fensters zurück.
- {{ui:interactiveHelp.open}} öffnet die Anleitung an dieser Stelle in einem neuen Tab. Dort ist der Abschnitt farbig umrandet, von seiner Überschrift bis zu seinem Ende, so siehst du, wo er beginnt und aufhört.
- Steht in der Anleitung nichts über das Element, sagt das Fenster es und bietet {{ui:interactiveHelp.search}} an.
- [[Esc]] oder noch einmal das Fragezeichen beendet den Modus. Auf einem Touchscreen gibt es kein Darüberfahren: Ein Tippen auf ein Element öffnet das Fenster gleich.
- Das Fenster {{ui:whatsNew.footerLink}} bleibt im Modus wie gewohnt bedienbar: Du kannst darin scrollen, Links öffnen und es schließen. [[Esc]] schließt zuerst dieses Fenster und beendet erst danach den Modus.

Das Fenster lässt sich wie die anderen an seiner Titelleiste verschieben. Das Programm findet den Abschnitt über den Namen des Elements - die Beschriftung eines Knopfes, den Namen eines Feldes -, weil diese Anleitung jeden Knopf so schreibt, wie er im Programm heißt. Es schlägt ihn in derselben Suche nach wie das Suchfeld oben auf jeder Seite der Anleitung, in der Sprache, die du benutzt, und alles läuft in deinem Browser.

{{shortcuts}}
