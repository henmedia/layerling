---
title: Für den 3D-Druck vorbereiten
summary: Den eigenen Drucker wählen, gewarnt werden, wenn etwas nicht passt, und das Teil richtig hinlegen.
---

## Den Drucker wählen

Öffne die Einstellungen (das Zahnrad in der Titelzeile, {{ui:editor.workspaceSettings}}) und wechsle zum Bereich {{ui:workspace.workplane}}. Bei {{ui:workspace.printer}} suchst du deinen Drucker aus einer Liste von über 230 gängigen Modellen aus, darunter Bambu Lab, Prusa, Creality, Anycubic, Elegoo und viele mehr.

![Die Einstellungen der Arbeitsebene mit gewähltem Drucker. Druckbett und maximale Druckhöhe stammen aus dem Slicer-Profil.](shot:settings-workplane)

Damit passiert dreierlei:

- Die Arbeitsebene bekommt die Größe des Druckbetts.
- In der Ecke der Arbeitsebene stehen der Name des Druckers und sein Bauraum. Wen die Beschriftung stört, schaltet sie unter {{ui:workspace.workplane}} mit {{ui:workspace.showPlateLabels}} ab; das gilt auch für den Namen des Entwurfs vorne links. Bei einem Bambu Lab H2D, H2D Pro, H2C oder X2D sind auf der Platte außerdem die Streifen schattiert, die nur eine der beiden Düsen erreicht.
- layerling **warnt**, wenn etwas nicht passt. Willst du Teile neben der Platte ablegen, ohne dass die Meldung erscheint, schalte unter {{ui:workspace.workplane}} {{ui:workspace.warnBedOverhang}} aus; der Export warnt trotzdem. Dasselbe macht {{ui:status.bedOverhangOff}} in der Meldung selbst.

Die meisten Druckerprofile stammen aus OrcaSlicer. Möchtest du ohne Drucker arbeiten, wählst du {{ui:workspace.printerNone}}. Die Größe der Arbeitsebene kannst du auch von Hand einstellen.

Delta-Drucker wie die von FLSun oder SeeMeCNC oder der Anycubic Predator drucken auf einer runden Platte. Mit einem von ihnen ist auch die Arbeitsebene rund, so breit wie die Platte, und ein Körper ist zu groß, sobald er über den Rand ragt. Ein runder Körper wird an seinem eigenen Umriss gemessen, nicht an dem Kasten um ihn, so passt auch ein Zylinder, der fast so breit ist wie die Platte.

## Wenn etwas nicht passt

Ein Körper, der über den Rand der Druckplatte hinausragt, wird markiert. Dazu erscheint eine Meldung, welche Seiten wie weit überstehen. Genauso ist es, wenn das Teil **zu hoch** ist: Die Höhe zählt vom untersten Körper aus, so wie der Slicer das Modell absetzt.

![Der Quader ist breiter als das Druckbett des Bambu Lab A1 mini. Die Meldung unten sagt, um wie viel.](shot:printer-overhang)

Die Warnung hindert dich nicht am Weiterarbeiten. Sie ist ein Hinweis, damit du nicht erst im Slicer feststellst, dass das Teil zu groß ist. Ein zu großes Teil lässt sich oft aufteilen: schneide es mit {{ui:editor.tool.split}} in zwei Hälften und drucke beide getrennt.

Der Knopf {{ui:status.bedOverhangMove}} in der Meldung legt die Körper, die seitlich hinausragen, wieder auf die Platte, um alles andere herum; [[Strg+Z]] nimmt das zurück.

Legst du Teile absichtlich neben der Platte ab, klick auf das kleine Kreuz in der Meldung. Dann ist die Warnung für genau diese Körper weg. Passt einer davon wieder und du schiebst ihn später erneut hinaus, oder ragt ein anderer Körper über, erscheint die Meldung wieder. Ausgeblendete Körper zählen nie mit, das Ausblenden der abgelegten Teile hilft also auch.

## Das Teil richtig hinlegen

Wie ein Teil auf der Platte liegt, entscheidet über Festigkeit und Aussehen. Dabei helfen zwei Werkzeuge im Bereich {{ui:editor.group.arrange}}:

- {{ui:editor.tool.layFlat}}: eine Fläche anklicken, und das Teil liegt mit dieser Seite unten. Die beste Druckrichtung mit einem Klick.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): setzt das Teil auf die Arbeitsebene, wenn es irgendwo in der Luft hängt.

Ein paar Faustregeln für die Richtung:

- Flache, große Flächen nach unten. Sie haften am besten.
- Lange Teile, die belastet werden, so legen, dass die Schichten nicht senkrecht zur Belastung verlaufen. Schichten sind die schwächste Richtung.
- Überhänge über 45° vermeiden oder mit Stützen im Slicer versehen.

## Überhänge finden

Im Menü neben dem Auge ({{ui:editor.visibilityOptions}}) schaltet **Überhänge zeigen** die Überhänge ein. Jede Fläche, die steiler als 45° nach unten zeigt, erscheint dann rot-weiß schraffiert – dort bräuchte der Drucker Stützen. Was auf der Platte aufliegt, bleibt frei. So siehst du schon beim Konstruieren, ob eine Kugel, ein Bogen oder eine waagerechte Bohrung ohne Stützen geht; die [Tropfenbohrung](chapter:threads-and-mechanics) ist genau dafür da. Drehst du das Teil oder legst es mit {{ui:editor.tool.layFlat}} anders hin, wandert die Schraffur sofort mit.

Wie steil dein Drucker schafft, stellst du in den Einstellungen unter {{ui:workspace.appearance}} ein: von 30° (vorsichtig) bis 70° (für Drucker mit guter Bauteilkühlung). Eine Fläche, die in einem anderen Körper liegt oder auf ihm aufliegt, kann noch schraffiert sein, zählt aber nicht in den Zahlen unter der Ansicht und nicht in der Druck-Prüfung: Sie wird als das Innere des anderen Körpers gedruckt.

## Stützrippen für ein schräges Teil

Ein Teil, das schräg auf einer Kante gedruckt wird, etwa mit 45°, braucht oft gar keine Stützen: Seine Flächen sind steil genug. Es steht aber auf einer schmalen Kante und kann umkippen. Die {{ui:supportRib.title}} hält es: Unter seiner unteren Fläche steht mit etwas Abstand eine dünne Rippe auf einem ovalen Fuß, und winzige Brücken halten das Teil an ihr fest. Dreh das Teil vorher auf seine Kante und lass es auf der Platte stehen.

![Eine Platte, die unter 45° stehend gedruckt wird, gehalten von einer Stützrippe unter ihrer unteren Fläche.](shot:support-rib)

1. Wähle das Teil und klicke im Menüband in der Gruppe {{ui:editor.section.splitShape}} auf {{ui:supportRib.title}}, mach einen Rechtsklick auf das Teil oder finde es mit [[Strg]]+[[K]].
2. Klicke die untere Fläche dort an, wo die Rippe stehen soll. Die Fläche muss nach unten zeigen, zwischen 15° und 75° geneigt sein und bis zur Platte hinunterreichen; die Rippe steht von deinem Klick aus gerade die Fläche hinunter. Ist die Unterkante des Teils gerundet oder gefast, darf die Fläche bis zu 3 mm über der Platte enden: Klicke die ebene Fläche über der Rundung an.
3. Stelle {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} und {{ui:supportRib.firstLayer}} so ein wie in deinem Slicer. Die Rippe ist zwei Düsenbahnen dick, der Spalt zum Teil eine halbe Bahn; jede Brücke ist eine Bahn breit und genau eine Schicht hoch und liegt auf einer Schicht des Drucks, damit der Slicer sie als eine dünne Bahn druckt, die sich sauber abbrechen lässt. {{ui:supportRib.height}} sagt, wie weit die Rippe an der Fläche hinaufreicht (zu Beginn bis zur Hälfte), {{ui:supportRib.bridgeSpacing}}, wie weit die Brücken auseinanderliegen, in ganzen Schichten.
4. Unter {{ui:supportRib.more}} lassen sich Dicke, Spalt, Breite der Brücken und Dicke des Fußes von Hand einstellen (bis dahin folgen sie Düse und Schichten), dazu die Breite des Fußes und die Rundungen am Fuß und oben an der Rippe. Mit {{ui:supportRib.bridgeGap}} über 0 reichen die Brücken nicht mehr ins Teil, sondern enden so weit davor, gemessen in der Schicht: Der Slicer druckt dann jede als eigene Bahn, die das Teil über die gequetschte Linie hält und sich ohne Spur löst (eine halbe Linie, 0,2 mm bei einer 0,4-mm-Düse, ist ein guter Anfang). Mach dazu den {{ui:supportRib.gap}} breiter, damit die Brücken noch ein Stück davon überspannen.
5. {{ui:supportRib.apply}} legt die Rippe an. Mit {{ui:supportRib.bundle}} (zu Beginn an) sind Rippe und Teil gebündelt: Sie bewegen sich zusammen und kommen als zwei Körper nebeneinander in den Slicer, im Druck durch die Brücken verbunden.

Die Rippe ist ein Netzkörper: Um sie zu ändern, lösche sie und leg sie neu an. Jeder Durchgang macht eine Rippe; für eine andere Fläche vor dem Erstellen klicke {{ui:supportRib.repick}}, für weitere Rippen rufe das Werkzeug neu auf oder wiederhole die Rippe mit {{ui:editor.tool.array}}. Die Rippe darf nirgends in das Teil laufen, und das Teil muss auf der Platte stehen - sonst sagt das Fenster, warum es nicht geht. Deine Einstellungen merkt sich dieser Browser für die nächste Rippe.

{{ui:clearance.title}} und {{ui:printCheck.title}} kennen die Rippe: Dass ihre Brücken ins Teil reichen und dass Rippe und Brücken dünn sind und eine Schicht hoch über dem Spalt liegen, ist so gewollt und wird nicht gemeldet. Eine Rippe aus layerling 1.148.0 trägt diese Kennung noch nicht; leg sie neu an, dann lassen die Prüfungen sie aus.

## Wandstärke, Spiel und Fasen

- Wände sollten mindestens zwei Druckbahnen breit sein, bei einer 0,4-mm-Düse also 0,8 mm. Robuste Teile brauchen 1,2 bis 2 mm.
- Wo zwei Teile ineinanderpassen, brauchst du Spiel: meist 0,2 bis 0,4 mm, je nach Drucker. Baue ein kleines Test-Paar, bevor du das große Teil druckst.
- Die untere Kante, die auf der Platte aufliegt, fasen viele Leute leicht. Das verhindert, dass sich die erste Schicht ausbreitet („Elefantenfuß“).

## Spiel deines Druckers: die Passprobe

Jeder Drucker druckt Löcher etwas kleiner und Stifte etwas dicker, als sie gezeichnet sind, jeder um sein eigenes Maß. Das Spiel, das zwei gedruckte Teile brauchen, ist darum anfangs geraten. Miss es stattdessen einmal: In den Einstellungen unter {{ui:workspace.workplane}} legt {{ui:workspace.fitTestMake}} eine Passprobe auf die Platte. Das ist eine Platte von 60 × 20 × 4 mm mit sieben Löchern für einen 5-mm-Stift, jedes 5 mm plus zweimal 0,05, 0,10, 0,15, 0,20, 0,25, 0,30 oder 0,40 mm groß gezeichnet, der Wert erhaben daneben, und dazu der 5-mm-Stift selbst, der neben der Platte steht, oben mit einer kleinen Fase. Sie besteht aus gewöhnlichen Formen, wird also mit dem Rest der Platte gedruckt, ohne Stützen.

![{{ui:fitTest.name}}](shot:tool-fit-test)

Auf einem Drucker, dessen Bett sich vor und zurück bewegt, kann der hohe, dünne Stift wackeln, sich lösen oder unten wellig werden, mit Brim oder ohne. Setze dann vor dem Anlegen den Haken bei {{ui:workspace.fitTestBase}}: Der Stift steht so auf einer kleinen 10-mm-Platte, die am Bett hält. Die Wand ihrer Fassung berührt er nicht, er steht auf einem kleinen Steg in deren Boden; nach dem Druck biegst du ihn hin und her, und er bricht ab.

Druck sie, wie sie liegt, und steck dann den Stift mit der Fase voran in die Löcher, das engste zuerst. **Das engste Loch, in dem sich der Stift noch drehen lässt,** nennt das Spiel deines Druckers. Tipp seine Zahl bei {{ui:workspace.printerPlay}} ein oder klick sie unter dem Feld an. Das Spiel gilt je Seite, in Millimetern, und der Browser behält es für alle Entwürfe; ein leeres Feld heißt: nicht gemessen.
Mit mehreren Druckern wähle zuerst unter {{ui:workspace.printer}} den, auf dem du druckst: Jeder Drucker behält sein eigenes Spiel, und Neues startet vom Spiel des Druckers, auf den der Entwurf eingestellt ist. Ein Drucker ohne eigenes Spiel nimmt das Spiel, das ohne gewählten Drucker eingestellt wurde.

Von da an beginnen neue Verwendungen mit dem Spiel statt mit dem eingebauten Wert: {{ui:lid.gap}} und {{ui:lid.hingePinPlay}} im Werkzeug {{ui:editor.tool.lid}}, das Spiel neuer Formen {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} und {{ui:shape.energyChain}} und das der Abdeckung {{ui:prop.uChannelLid}} eines U-Kanals, {{ui:prop.clearance}} einer neuen Mutter oder eines neuen Gewindelochs – das doppelte Spiel, denn das ist der Raum über den ganzen Durchmesser – und {{ui:clearance.threshold}} bei {{ui:editor.tool.clearance}}. Ebenso das {{ui:split.connectorClearance}} aller Verbinder im Werkzeug {{ui:editor.tool.split}}. Damit beginnt auch {{ui:jigsaw.play}} in {{ui:editor.tool.jigsaw}}. Ebenso {{ui:adapter.joinGap}} in {{ui:editor.tool.adapter}} und {{ui:lightLetters.clearance}} in {{ui:shape.lightLetters}}. Auch {{ui:cutOut.clearance}} bei {{ui:editor.tool.hollow}} mit Wänden {{ui:shell.direction.outward}} beginnt damit. Solange so ein Feld noch diesen Wert hat, sagt „{{ui:printerPlay.fromFitTest}}“ daneben, woher die Zahl kommt. Ein Scharnier, das in einem Stück gedruckt wird, und die Gelenke des Werkzeugs {{ui:editor.tool.flexi}} behalten ihre 0,4 mm: In einem Stück gedruckt, müssen ihre Spalte auch zwischen den Schichten offen bleiben, und das misst ein einzeln gedruckter Stift nicht. Raum zum Einpressen eines Magneten (außer bei den Magneten von {{ui:editor.tool.split}}) oder eines Gridfinity-Schlüssels und Raum für eine gekaufte Buchse oder Platine behalten ebenfalls ihre eigenen Werte. Körper, die schon in einem Entwurf sind, ändern sich nie, und ein Entwurf, den du öffnest, auch nicht.

## Maße auf Papier prüfen

Ein Teil, das zu etwas passen muss - einem Lüfter, einer Platine, einem Lochbild -, ist auf Papier schnell geprüft, bevor du es in 3D druckst. Ein Blatt Papier dauert Sekunden; ein Probedruck kostet Zeit und Filament, und stimmt ein Maß nicht, muss er noch einmal gedruckt werden.

1. Wähle das Teil aus, klicke auf {{ui:editor.export}} und nimm das Format **2D**, dann PDF.
2. Wähle unter {{ui:export.drawing.paper}} das Papier in deinem Drucker, A4, A3, US Letter oder US Tabloid. Eine größere Zeichnung wird auf mehrere Seiten davon verteilt.
3. Drucke mit 100 % oder „tatsächlicher Größe“, nie mit „an Seite anpassen“.
4. Miss ein Gesamtmaß auf dem Blatt mit dem Lineal nach. Stimmt es mit der Zahl daneben überein, ist der Ausdruck maßstabsgetreu: Lege das echte Teil darauf.

Was das Papier nicht zeigt, sind die Abweichungen deines 3D-Druckers: Der Kunststoff schrumpft ein wenig, und Löcher werden enger. Das zeigt die Passprobe weiter oben. Mehr zur Zeichnung steht unter [Dateien, Speichern und Weitergeben](chapter:files-and-saving).

## Druck prüfen

{{ui:editor.tool.printCheck}} neben {{ui:editor.tool.clearance}} unter {{ui:editor.group.print}} sieht sich die ausgewählten Objekte an oder, wenn nichts ausgewählt ist, alle sichtbaren, und sagt in einem Fenster, was beim Drucken schiefginge. Jede seiner fünf Zeilen ist grün, wenn sie nichts gefunden hat, und orange mit Was und Wo, wenn doch:

- **{{ui:printCheck.thin.title}}**: Stellen, die dünner sind als zwei Linien der Düse - 0,8 mm bei einer 0,4-mm-Düse. Der Slicer lässt so eine Wand weg oder druckt sie als eine schwache Linie. Oben im Fenster wählst du unter {{ui:printCheck.nozzle}} deine Düse (0,2 bis 0,8 mit einem Klick, jede andere im Feld). Die dünnen Stellen werden rot mit einem hellen Gitter auf die Körper gemalt, und die Zeile nennt die dünnste Stelle und wie viel Fläche zu dünn ist. Stellen unter 1 mm² und scharfe Kanten, etwa die eines Keils, bleiben außen vor.
- **{{ui:printCheck.floating.title}}**: ein Körper oder ein getrenntes Teil davon, das weder die Platte noch ein anderes Teil berührt (bis auf 0,05 mm). Es würde in der Luft gedruckt. Ein Teil, das auf einem stehenden Teil liegt, ist in Ordnung. Auch ein Teil, das ganz unter der Arbeitsebene liegt, steht hier: Von ihm wird nichts gedruckt.
- **{{ui:printCheck.contact.title}}**: ein Teil auf der Platte, dessen erste Schicht für seine Höhe sehr klein ist, etwa eine Kugel oder ein Kegel auf der Spitze. Es kann sich beim Drucken lösen. Gewarnt wird unter 0,5 mm² Standfläche, 0,1 mm über der Platte gemessen, je Millimeter Höhe: Eine Kugel liegt immer darunter, ein Würfel von 10 mm hat 10.
- **{{ui:printCheck.overhang.title}}**: dieselben Zahlen wie bei **Überhänge zeigen**, mit dem dort eingestellten Winkel.
- **{{ui:printCheck.openMesh.title}}**: ein importiertes Netz mit offenen Kanten oder mit Kanten, an denen drei oder mehr Flächen hängen. Bei so einem Netz muss der Slicer raten, wo innen ist.
  Sind die Öffnungen klein oder kleine ebene Lücken, schließt {{ui:printCheck.openMesh.closeHoles}} sie in einem Rückgängig-Schritt und prüft danach, dass das Netz geschlossen ist; große Öffnungen bleiben offen.

![Eine Schale, deren rechte Wand nur 0,6 mm dick ist: Druck prüfen malt sie rot an und nennt sie im Fenster.](shot:print-check)

{{ui:printCheck.show}} an einer Zeile fährt die Kamera hin; es wählt die schwebenden Teile, die mit wenig Halt und die offenen Netze aus, und bei den Überhängen schaltet es **Überhänge zeigen** ein. Solange ein Befund zu sehen ist, steht auf seinem Knopf {{ui:printCheck.hide}}, und ein Klick nimmt ihn wieder weg: So siehst du dir einen Befund allein an. Die dünnen Wände sind von Anfang an zu sehen. Beim Schließen des Fensters ist **Überhänge zeigen** wieder an oder aus wie zuvor (schaltest du es zwischendurch von Hand um, bleibt es so). Körper, die sich überschneiden, werden vereint geprüft, wie der Slicer sie vereint. Änderst du den Entwurf, während das Fenster offen ist, steht dort {{ui:printCheck.stale}}; klicke darauf oder auf {{ui:printCheck.checkAgain}}. [[Esc]] schließt das Fenster. Am Entwurf ändert sich nichts. Eine KI macht dieselbe Prüfung mit `layerling_check_print`. Das Fenster prüft nur, es druckt und speichert nichts: Zum Drucken exportierst du das Modell für deinen Slicer mit {{ui:editor.export}} in der Gruppe {{ui:editor.group.file}}. {{ui:printCheck.openExport}} im Fenster schließt die Prüfung und öffnet den Export.

### Druckanalyse und Schichtansicht

{{ui:editor.tool.layerCheck}} neben {{ui:editor.tool.printCheck}} geht einen Schritt weiter: Sie zerlegt die ausgewählten Objekte (oder alle sichtbaren) in die Schichten, die dein Drucker aufträgt, und vergleicht jede Schicht mit der darunter, alles in einem Durchgang. Du musst nicht durch Schichten blättern, um ein Problem zu finden: Das Fenster listet seine **Befunde**, zuerst die Probleme (rot), dann die Hinweise (gelb), von unten nach oben. Jede Zeile sagt, wo und wie schlimm, zum Beispiel „Schicht 83–97 (16,6–19,4 mm): Überhang 62°, 1,4 cm²“, und was hilft. Aufeinanderfolgende Schichten mit demselben Problem an derselben Stelle ergeben einen Befund.

![Die Druckanalyse einer Kugel.](shot:layer-view)

Bevor sie Schichten ansieht, prüft sie das Ganze: ein Teil, das in die Druckplatte ragt ({{ui:finding.kind.inBed}}; Schichten unter der Arbeitsebene zählen nicht), ein Teil, das darüber schwebt, ein Netz, das nicht geschlossen ist, ein Teil, das größer ist als der in den Einstellungen gewählte Drucker. Dann Schicht für Schicht: {{ui:finding.kind.unsupported}} (eine Stelle, die ohne etwas darunter beginnt, wie die Arme eines T), {{ui:finding.kind.overhang}} (ab 45° zur Senkrechten ein Hinweis, ab 60° ein Problem), {{ui:finding.kind.bridge}} (ab 10 mm Spannweite ein Hinweis), {{ui:finding.kind.thinWall}} (unter zwei Bahnen der Düse), {{ui:finding.kind.smallIsland}} (ein getrennter Bereich unter 2 mm², der 2 mm oder höher geht) und {{ui:finding.kind.adhesion}}. Oben wählst du {{ui:layerCheck.layerHeight}} und {{ui:layerCheck.nozzle}}; die Grenzwerte stehen unter {{ui:layerCheck.advanced}}. Bei Überhängen wird jedes Teil nur an sich selbst gemessen: Ein Teil, das mit einem Spalt daneben gedruckt wird, etwa die Pfanne um eine Kugel, trägt nichts. Eine Stütze zählt, wo sie mit weniger als einer Schicht Luft direkt unter einer Stelle steht, ebenso eine Stützrippe, lose oder mit ihrem Teil gebündelt; Teile, die sich berühren, zählen als eines. Flächen unter 0,05 mm², etwa eine Spitze oder die letzte Schicht, werden nicht bewertet. Die Prüfung läuft im Hintergrund mit einem Balken; {{ui:layerCheck.stop}} beendet sie sofort.

Klick auf einen Befund: Die **Schichtansicht** öffnet sich an der ersten betroffenen Schicht, die Kamera fährt zur Stelle, die Stelle wird auf der Schicht rot oder gelb eingefärbt, und die Schichten darunter bleiben sichtbar. Der Regler steht aufrecht neben einem Profil der Querschnittsfläche über die Höhe; Striche an seiner Seite zeigen, wo Befunde liegen, ein Klick darauf springt dorthin. Am Regler bewegen [[↑]], [[↓]], [[←]] und [[→]] eine Schicht, [[Bild↑]] und [[Bild↓]] zehn, [[Pos1]] und [[Ende]] springen an die Enden, die [[Leertaste]] spielt ab, [[N]] geht zum nächsten Befund und [[Umschalt+N]] zum vorigen. {{ui:layerCheck.view.mode}} zeigt {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} oder {{ui:layerCheck.view.mode.range}}; die kommenden Schichten können als blasser Schatten erscheinen. Wo layerling ein passendes Werkzeug hat, öffnet es ein Knopf: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} oder {{ui:finding.action.supportRib}}. Nach einer Änderung ist die Liste als veraltet gekennzeichnet, bis du auf {{ui:layerCheck.checkAgain}} klickst. Beim Schließen kehrt die Kamera dorthin zurück, wo sie war. Das ist keine Slicer-Vorschau: Stützen, Füllung und Druckzeit kommen vom Slicer.

## Wenn es losgehen soll

Wähle {{ui:editor.export}} und dann **STL** oder **3MF**. STL ist das einfachste Format. 3MF behält Namen und Farben der einzelnen Körper und ist deshalb praktisch, wenn du mehrere Farben druckst. Im Exportfenster siehst du dabei auch eine Schätzung, wie viel Gramm und Meter Filament das Teil mit Wänden und Füllung bräuchte (darunter steht das Gewicht massiv). Mehr im Kapitel [Dateien und Speichern](chapter:files-and-saving).
