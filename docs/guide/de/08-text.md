---
title: Text und gebogene Schrift
summary: Beschriftungen erhaben oder vertieft, mit acht Schriftarten oder einer eigenen – und auf Wunsch entlang einer eigenen Kurve oder eines Kreisbogens, etwa auf einer Münze, einem Deckel oder einem Ring.
---

## Text hinzufügen

Wähle in der Formenbibliothek {{ui:shape.text}} und setze ihn ab. Im Feld {{ui:prop.text}} rechts tippst du, was da stehen soll. Die Einstellungen darunter:

- **{{ui:prop.font}}:** Acht Schriftarten stehen bereit: Multilanguage, Sans, Serif, Script, Monospace, Rounded, Stencil (Buchstaben aus geraden Linien) und Japanese (Zen Maru Gothic). Neuer Text beginnt in Sans. Umlaute, ß und € gibt es in jeder Schrift, ebenso Kana, die gebräuchlichen Kanji und viele seltene aus Namen wie 澤, 槇 und 檜: ein japanischer Name geht in jeder Schrift und auf einem Namensschild. Die japanischen Zeichen werden geholt, sobald ein Text sie zum ersten Mal braucht (die seltenen Kanji in einer zweiten Datei, nur wenn ein Text eines hat), darum zeigt so ein Text einen Moment lang Fragezeichen. Danach bleiben sie auf dem Computer, sodass Japanisch von da an auch ohne Internet geht. Auch Chinesisch geht: vereinfachte und traditionelle Zeichen wie 说明书 und 說明書 kommen aus Resource Han Rounded, in weiteren Dateien, die genauso geholt werden, nur die, die ein Text braucht. Eigene Schriften kommen dazu, siehe [Eigene Schriften](#eigene-schriften) weiter unten. Soll jeder neue Text in einer anderen Schrift beginnen, auch in einer eigenen, wähle sie bei einem Text und klick auf {{ui:inspector.saveDefaults}}.
Fehlt der gewählten Schrift ein Zeichen und es erscheint ein Fragezeichen, nennt ein Hinweis unter {{ui:prop.font}} die fehlenden Zeichen.
- **{{ui:nameTag.letterSize}}:** Wie groß die Buchstaben auf der Platte sind, also in X und Y, von oben gesehen; gemessen wird ein Großbuchstabe von unten bis oben. Die Größe steht auch direkt am ausgewählten Text: Klick sie dort an, um eine andere einzutippen. Der Regler geht bis 60 mm; größere Buchstaben bis 400 mm lassen sich eintippen.
- **{{ui:prop.height}}:** Wie dick die Buchstaben sind, also in Z: So weit ragen sie aus der Fläche.
- **{{ui:prop.bevel}}:** Rundet die Buchstabenkanten ab, damit sie weicher wirken. Mit {{ui:prop.segments}} bestimmst du, in wie vielen Stufen.
- **{{ui:nameTag.letterEdge}}:** rundet die obere Kante der Buchstaben ab oder setzt eine Fase an, wie bei einem Namensschild: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} oder {{ui:nameTag.edge.chamfer}}, mit der {{ui:nameTag.letterEdgeSize}} (zu Beginn 0,4 mm, höchstens so hoch wie der Text, bis zu 5 mm). Sie geht weiter als die {{ui:prop.bevel}}, aber nur so weit, wie die Striche breit sind: wo ein Strich dünner ist als die doppelte Größe, endet die Kante in einer schmaleren Oberseite. Die Unterseite bleibt flach, einzelne Buchstaben lassen sich also nachher aufkleben. In einer STEP-Datei besteht eine solche Kante aus kleinen ebenen Flächen. Solange eine Kante gewählt ist, ersetzt sie die {{ui:prop.bevel}}.
- **{{ui:prop.textEdgeSide}}:** erscheint, sobald eine Kante gewählt ist: {{ui:prop.textEdgeSide.top}} (zuerst, die Unterseite wie oben flach), {{ui:prop.textEdgeSide.bottom}} oder {{ui:prop.textEdgeSide.both}}. Unten ist für einen Text, den du als Loch nimmst, um vertiefte Buchstaben aus einem anderen Körper zu schneiden: Eine {{ui:nameTag.edge.chamfer}} so groß wie die Schnitttiefe gibt jedem Buchstaben eine V-förmige Rille, die auch an einer Seitenwand ohne Brücken druckt. Wo ein Strich dünner ist als die doppelte Größe, bleibt sein Schnitt einfach flacher, wie bei einem V-Fräser; bei einem festen Text auf dem Druckbett würde ein solcher Strich in der Luft beginnen, und das Feld sagt es. Bei {{ui:prop.textEdgeSide.both}} ist jede Kante höchstens halb so hoch wie der Text (weiterhin bis zu 5 mm). Eine Rundung unten hängt am Druckbett über, eine {{ui:nameTag.edge.chamfer}} druckt dort sauberer. Die Schichten eines Namensschilds behalten ihre Kante oben.
- **Länge:** Ein Text fasst bis zu 250 Zeichen. Die Buchstaben behalten ihre Größe, und die Zeile wird so lang, wie sie sein muss; kürzer wird sie mit kleineren Buchstaben. Die {{ui:nameTag.letterEdge}} gibt es bei Texten bis 40 Zeichen, weil sie bei längeren minutenlang rechnen würde.
- **Größe:** Länge und Breite der Zeile stellst du wie bei jeder Form ein. Zieh an den Griffen oder tippe die Maße ein.
- **{{ui:prop.textSpacing}}:** Der Abstand zwischen den Buchstaben zusätzlich zu dem, den die Schrift hat, in Prozent der Buchstabengröße: 0 lässt ihn, wie die Schrift ihn gemacht hat, darüber stehen die Buchstaben weiter auseinander, darunter (bis -50) enger, was eine eigene Schrift oft braucht. Die Buchstaben behalten ihre Größe, der Rahmen folgt der Zeile, bei geradem wie bei gebogenem Text. Bei Arabisch und Hebräisch wirkt der Abstand nicht, weil ihre Buchstaben sich verbinden.
- **{{ui:prop.textStretch}}:** Zuerst aus: Die Buchstaben behalten ihre Proportionen und sitzen in der Mitte des Rahmens, ein Rahmen, der breiter oder tiefer gezogen ist, als das Wort braucht, bleibt also größer als die Buchstaben. Schaltest du es ein, werden die Buchstaben in beide Richtungen auf den ganzen Rahmen gestreckt: Ein Großbuchstabe lässt sich niedriger oder schmaler machen, wie in Tinkercad. Es gilt für gerade Schrift; gebogene Schrift hat ihre eigene Buchstabengröße.
- **{{ui:prop.textKerning}}:** Rückt Buchstabenpaare zusammen, zwischen denen zu viel Platz bleibt, etwa AY, AV, LT oder To, gemessen an den Formen der Buchstaben, in jeder Schrift, auch in eigenen. Neue Texte haben es eingeschaltet; Texte von vorher haben es aus, damit in gespeicherten Entwürfen nichts verrutscht. Die Buchstaben behalten ihre Größe, der Rahmen passt sich an. Es wirkt bei geradem und gebogenem Text, nicht bei senkrechtem Text, Arabisch, Hebräisch, Japanisch, Chinesisch oder Koreanisch.
- **{{ui:prop.textVertical}}:** Stellt die Buchstaben von oben nach unten untereinander, jeden mittig auf einer senkrechten Linie, etwa für ein Schild am Türrahmen oder einen Namen längs auf einem Stift. Der Rahmen stellt sich hochkant, die Buchstaben behalten ihre Größe; {{ui:prop.textSpacing}} bestimmt den Abstand zwischen ihnen. Bei gebogenem Text laufen die Buchstaben als Spalte am linken Rand des Kreises entlang und bleiben aufrecht; {{ui:prop.textInwardColumn}} legt die Spalte auf die rechte Seite.

![Die Einstellungen eines Textes: der Text selbst, die Schriftart, Buchstabengröße und Höhe, weitere Felder darunter.](shot:text-settings)

Ein Text ist zunächst ein einzelner Körper. Willst du die Buchstaben einzeln behandeln, klicke auf {{ui:inspector.separateParts}}. Dann ist jeder Buchstabe eine eigene Form.

**Einzelne Buchstaben auf einer Linie:** {{ui:nameTag.letterSize}} ist die Höhe eines Großbuchstabens, die Maße auf der Arbeitsfläche sind dagegen die des Rahmens um die Buchstaben. Bei gleicher Buchstabengröße hat ein „a“ deshalb einen niedrigeren Rahmen als ein „b“ oder ein „g“. Sollen Buchstaben, die eigene Texte sind, zueinander passen, wähle sie alle aus und stelle rechts im Feld {{ui:nameTag.letterSize}} ein, statt ihren Rahmen dasselbe Maß zu geben. {{ui:inspector.alignBaseline}} im selben Feld stellt die gewählten Texte dann auf eine gemeinsame Schreiblinie, der Bogen eines „g“ hängt darunter. Ein gesperrter Text bleibt stehen, sonst der zuerst gewählte. Nimm immer eine Reihe auf einmal.

**Mehrere Zeilen:** Ein Text hat eine Zeile. Für ein Schild oder eine Tafel mit mehreren Zeilen öffnest du unter den Einstellungen die Karte {{ui:textBlock.title}}: Gib die Zeilen unter {{ui:textBlock.lines}} ein, wähle {{ui:textBlock.align}} ({{ui:textBlock.align.left}}, {{ui:textBlock.align.center}} oder {{ui:textBlock.align.right}}), {{ui:textBlock.gap}} und {{ui:textBlock.step}} - bei 80 % ist jede Zeile ein Fünftel kleiner als die darüber. Der Knopf macht jede Zeile zu einem eigenen Text unter der darüber, in Schrift, Höhe und Füllung dieses Textes; die erste nimmt den Platz dieses Textes ein. Danach kann jede Zeile eine eigene Größe, Schrift oder Farbe bekommen. Schneller: [[Alt]]+[[Enter]] im Feld {{ui:prop.text}} öffnet die Karte, mit einer neuen Zeile dort, wo der Cursor steht. Eine einzelne Zeile in der Karte ändert mit {{ui:textBlock.changeText}} den Text selbst.

Auch die Kanten einer Schrift lassen sich fasen oder verrunden, gerade oder gebogen, siehe [Kanten brechen und Körper aushöhlen](chapter:edges-and-hollowing). Nimm dafür kleine Maße wie 0,2 bis 0,5 mm, denn die Striche der Buchstaben sind schmal.

## Eigene Schriften

Die Liste unter {{ui:prop.font}} zeigt jede Schrift in ihren eigenen Buchstaben, mit den Wörtern deines Textes, sodass du vor dem Wählen siehst, wie sie aussehen wird. Fährst du mit der Maus oder den Pfeiltasten über einen Eintrag, trägt der Text in der 3D-Ansicht so lange diese Schrift; geändert wird erst, wenn du eine wählst, und beim Schließen der Liste kommt die alte Schrift zurück. Im Fenster darunter zeigen alle Schriften ihren Namen in ihren eigenen Buchstaben. In der Liste gehen die Pfeiltasten und [[Enter]], und ein Buchstabe springt zur nächsten Schrift, die damit beginnt.

Neben den acht mitgelieferten Schriften kannst du jede eigene Schrift nehmen: eine Schriftdatei von deinem Rechner oder, in Chrome und Edge, eine Schrift, die auf deinem Computer installiert ist. Wähle dazu unter {{ui:prop.font}} ganz unten {{ui:font.manage}}. Es öffnet sich das Fenster {{ui:font.title}}.

- **{{ui:font.addFile}}** nimmt eine TrueType-Datei (`.ttf`), eine OpenType-Datei (`.otf`) oder eine WOFF-Datei (`.woff`). Du kannst die Datei auch einfach in das Fenster ziehen.
- **Unter Windows** liegen die installierten Schriften im Ordner „Schriftarten“ (`C:\Windows\Fonts`). Den blendet der Dateidialog des Browsers aus. Öffne ihn stattdessen im Explorer und zieh die gewünschte Schrift in das Fenster {{ui:font.title}}. Schriften, die nur für dich installiert sind, liegen in `%LOCALAPPDATA%\Microsoft\Windows\Fonts`; diesen Ordner zeigt auch der Dateidialog. Am Mac liegen Schriften in `/Library/Fonts` und `~/Library/Fonts`.
- **{{ui:font.fromSystem}}** listet die Schriften, die auf deinem Computer installiert sind. Beim ersten Mal fragt der Browser, ob layerling sie lesen darf. Über das Suchfeld findest du eine Schrift schnell, ein Klick übernimmt sie.

Ist gerade ein Text ausgewählt, bekommt er die neue Schrift sofort. Sonst steht sie danach unter {{ui:prop.font}} in der Gruppe {{ui:font.customGroup}}, und mit {{ui:font.use}} im Fenster setzt du sie auf die ausgewählten Texte. Eigene Schriften verhalten sich wie die mitgelieferten: Text auf dem Kreisbogen, Fasen und Rundungen an den Kanten und der STEP-Export gehen genauso. Buchstaben, die eine Schrift nicht hat, nimmt layerling aus Sans.

### Arabisch und Hebräisch

Arabisch, Persisch, Urdu und Hebräisch schreibt layerling von rechts nach links: Der erste Buchstabe steht rechts, und in einem gemischten Text wie „Name عربي“ läuft nur das arabische Wort rückwärts, Ziffern bleiben wie gewohnt. Arabische Buchstaben verbinden sich dabei mit ihren Nachbarn, so wie die Schrift es vorsieht, und Lam-Alif wird zur Ligatur. Dafür braucht es eine Schrift, die diese Buchstaben hat; die mitgelieferten haben sie nicht. Füge eine eigene hinzu, etwa Arial, Tahoma oder Segoe UI unter Windows oder eine freie wie Noto Naskh Arabic, Noto Sans Arabic oder Amiri. Vokalzeichen stehen auf dem Buchstaben, zu dem sie gehören. Text auf dem Kreisbogen, Kontur, Silhouette, Schichten und Namensschilder gehen damit wie mit jedem anderen Text.

### Was in welchem Browser geht

| Browser | Schriftdatei wählen | Schrift vom Computer |
| --- | --- | --- |
| Chrome und Edge am Computer, auch die installierte layerling-App | ja | ja, nach einer Rückfrage des Browsers |
| Firefox | ja | nein |
| Safari am Mac | ja | nein |
| Tablet und Handy | ja, aus den Dateien des Geräts | nein |

Webseiten dürfen die installierten Schriften nicht einfach lesen. Nur Chrome und Edge haben dafür eine eigene Erlaubnis, und auch die nur auf sicheren Seiten, also über `https` wie bei layerling.com. Läuft layerling über `http`, etwa auf einem eigenen Server oder als Docker-Installation im Heimnetz, fehlt {{ui:font.fromSystem}}; dann ziehst du die Schrift aus dem Explorer herüber. In den anderen Browsern wählst du die Schriftdatei aus dem Schriftenordner, das Ergebnis ist dasselbe. Hast du die Rückfrage in Chrome oder Edge abgelehnt, gibst du den Zugriff in den Einstellungen der Website wieder frei, über das Schloss links neben der Adresse.

Nicht lesen kann layerling WOFF2-Dateien (dafür gibt es fast immer eine TTF- oder OTF-Fassung), Schriftsammlungen (`.ttc`, sie enthalten mehrere Schriften in einer Datei) und farbige Emoji-Schriften. Aus sehr großen Schriften nimmt layerling 8000 Zeichen, zuerst die gängigen der Sprache, für die die Schrift gemacht ist: aus einer Schrift für vereinfachtes Chinesisch die Zeichen von GB2312, aus einer für traditionelles die von Big5, aus einer japanischen die Kanji. Eine Schrift für beide Arten Chinesisch richtet sich nach der Sprache des Browsers. Bei variablen Schriften gilt die Grundeinstellung der Schrift, meist der normale Schnitt.

Manche Schriften, vor allem Schreibschriften und variable Schriften, zeichnen einen Buchstaben aus Strichen, die sich überlappen. layerling vereinigt sie beim Einlesen zu einem sauberen Umriss, damit der Körper druckbar bleibt. Solche Buchstaben bestehen dann aus sehr kurzen geraden Stücken statt aus Kurven; zu sehen ist das nicht.

### Wo die Schriften bleiben

Eine eigene Schrift bleibt **in diesem Browser auf diesem Computer**. Ein anderer Browser oder ein anderer Rechner kennt sie nicht, bis du sie dort ebenfalls hinzufügst. Wer die Website-Daten des Browsers löscht, löscht auch die Schriften. Im Fenster {{ui:font.title}} entfernst du eine Schrift mit dem Papierkorb aus dem Browser. Deine Entwürfe verlieren dadurch nichts, wie der nächste Abschnitt zeigt.

### Entwürfe mit eigener Schrift weitergeben

Ein Entwurf speichert **nicht die Schriftdatei**, sondern nur die Umrisse von A bis Z und a bis z, an denen seine Buchstaben bemessen und gesetzt werden, und der übrigen Zeichen, die seine Texte benutzen, auch die aus früheren Schritten im Verlauf. Steht in einem Text „Grüße 2“, reisen die lateinischen Buchstaben, ü, ß und 2 mit. Das gilt für jede Art, wie ein Entwurf gespeichert wird: im Browser, auf dem eigenen Server, als `.lyl`-Datei und in {{ui:myShapes.title}}.

Daraus folgt:

- **Der Entwurf öffnet sich überall richtig**, auch auf einem Rechner ohne die Schrift. Die Texte sehen genauso aus und lassen sich verschieben, drehen, skalieren und verrunden.
- **Neue Buchstaben brauchen die Schrift.** Tippt jemand ohne die Schrift einen Buchstaben, den der Entwurf nicht mitgebracht hat, zeichnet layerling ihn aus Sans. Unter {{ui:prop.font}} steht die Schrift dann mit dem Zusatz {{ui:font.fromDesign}}. Wer die Schriftdatei hinzufügt, bekommt wieder alle Buchstaben.
- **Exporte enthalten nur Geometrie.** STL, 3MF, OBJ, STEP und SVG enthalten Körper und Umrisse, keine Schrift.
- **Ältere layerling-Versionen** kennen eigene Schriften noch nicht und zeichnen solche Texte in Multilanguage.

**Lizenzen:** Schriften sind urheberrechtlich geschützt, und ihre Lizenz regelt, was du damit tun darfst. Die eingebetteten Buchstabenumrisse sind dasselbe, was PDF-Dateien von einer Schrift mitnehmen, und das erlauben die meisten Lizenzen. Ein Entwurf nimmt immer A bis Z und a bis z mit, ein PDF meist nur die benutzten Buchstaben. Manche kaufbaren Schriften verbieten aber jede Weitergabe, auch einzelner Buchstaben. Bevor du einen Entwurf mit eigener Schrift weitergibst oder veröffentlichst, prüfe deshalb die Lizenz der Schrift. Freie Schriften wie die von Google Fonts (meist unter der SIL Open Font License) darfst du ohne Bedenken weitergeben. Für ein gedrucktes Teil oder eine exportierte STL spielt das keine Rolle: Die enthalten keine Schrift mehr, nur noch Geometrie.

## Erhaben oder vertieft

- **Erhaben:** Setze den Text auf die Fläche und gruppiere ihn mit dem Körper. Er wächst als Relief heraus.
- **Vertieft:** Schalte den Text auf {{ui:inspector.hole}}, lasse ihn ein Stück in die Fläche ragen und gruppiere ihn mit dem Körper. Die Buchstaben sind dann eingraviert.

Für Beschriftungen auf einer Seitenfläche legst du vorher die Arbeitsebene auf diese Fläche, siehe [Ansicht und Arbeitsebene](chapter:view-and-workplane).

## Schablonen: Stege für die Mitte von Buchstaben

Durch eine Platte geschnitten, verlieren Buchstaben wie O, A und B ihre Mitte: Sie liegt lose im Buchstaben und fällt heraus. {{ui:stencilBridges.title}} hält sie mit kleinen Stegen an der Platte, wie bei einer Schablone.

![Eine Schablone: Kleine Stege halten die Innenteile von B, O und A.](shot:stencil)

1. Schalte den Text auf {{ui:inspector.hole}}, lass ihn durch die Platte reichen und wähle beides aus, gruppiert oder nicht.
2. Klicke im Menüband in der Gruppe {{ui:editor.section.splitShape}} auf {{ui:stencilBridges.title}}, mach einen Rechtsklick auf die Auswahl oder finde es mit [[Strg]]+[[K]]. Die Stege erscheinen orange dort, wo sie hinkommen.
3. Stelle {{ui:stencilBridges.width}} und {{ui:stencilBridges.count}} ein. {{ui:stencilBridges.height}} beginnt bei der Dicke der Platte; niedrigere Stege sitzen bündig unten, in der Mitte oder bündig oben, wie es {{ui:stencilBridges.position}} sagt. Bei einer Sprühschablone lassen Stege oben darunter Platz für die Farbe.
4. {{ui:stencilBridges.apply}} gruppiert die Stege mit der Platte.

Jeder Steg ist ein gewöhnlicher Quader: Öffne die Gruppe, um einen zu verschieben, zu löschen oder einen eigenen dazuzulegen. Änderst du den Text später, wähle die Gruppe und klicke noch einmal auf {{ui:stencilBridges.title}}; neue Stege treten an die Stelle der alten. Ein Text, der nur eingraviert ist und nicht durchgeht, bekommt keine Stege, denn dort fällt nichts heraus. Für einen Laser oder Plotter setzen der DXF- und der SVG-Export dieselben Stege, siehe [Dateien, Speichern und Weitergeben](chapter:files-and-saving).

## Kontur, Silhouette und breiter

Ein Text muss nicht als gefüllte Buchstaben gebaut werden. {{ui:prop.textFill}} in den Eigenschaften bietet dieselbe Auswahl wie Tinkercad:

- **{{ui:prop.textFill.filled}}:** die Buchstaben, wie sie sind.
- **{{ui:prop.textFill.outline}}:** eine Linie entlang des Umrisses der Buchstaben, halb innen und halb außen.
- **{{ui:prop.textFill.outer}}:** eine Linie außen um die Buchstaben.
- **{{ui:prop.textFill.inner}}:** eine Linie innen in den Buchstaben.
- **{{ui:prop.sketchFill.grow}}:** die gefüllten Buchstaben, rundum um die Linienbreite dicker; Buchstaben, die sich dabei berühren, wachsen zu einem Stück zusammen.
- **{{ui:prop.sketchFill.shrink}}:** die gefüllten Buchstaben, rundum um die Linienbreite schmaler, zum Beispiel als Spiel für eine Einlage.

Bei allem außer {{ui:prop.textFill.filled}} erscheinen direkt unter der Liste zwei Einstellungen: {{ui:prop.sketchLineWidth}} bestimmt, wie dick die Linie ist oder um wie viel die Buchstaben breiter oder schmaler werden, {{ui:sketch.strokeJoin}}, wie sie um die Ecken läuft ({{ui:sketch.strokeJoin.round}}, {{ui:sketch.strokeJoin.bevel}} oder {{ui:sketch.strokeJoin.miter}}). Darunter lässt {{ui:prop.sketchSilhouette}} die Löcher in O, A oder e weg.

Mit einer Linie außen, einer mittigen Linie oder {{ui:prop.sketchFill.grow}} wächst der Kasten des Texts mit, die Buchstaben behalten ihre Größe. Lässt {{ui:prop.sketchFill.shrink}} nichts von den Buchstaben übrig, meldet ein Hinweis unter {{ui:prop.textFill}} das; ein leerer Text schneidet nichts und bleibt beim Export weg. {{ui:prop.bevel}} und {{ui:prop.segments}} gibt es nur für gefüllte Buchstaben.

## Schichten und Namensschilder

Ein Namensschild für den Mehrfarbdruck ist ein Text in Schichten: oben die Buchstaben, darunter derselbe Text etwas breiter in einer zweiten Farbe, zuunterst eine Platte ohne Löcher in einer dritten. layerling macht es mit einem Klick:

- **Ein neues Namensschild:** Wähle in der Formenbibliothek {{ui:shape.nameTag}} und setze es ab. Darauf steht „Name“ in weißen Buchstaben auf einem roten Rand und einer dunklen Platte.
- **Aus einem Text:** Wähle den Text aus und klicke oben in seinen Einstellungen auf {{ui:nameTag.makeLayers}}.

Alle Einstellungen des Schilds stehen in der Karte {{ui:nameTag.title}}, ganz oben in den Einstellungen:

- **{{ui:prop.text}}** und **{{ui:prop.font}}**, auch eigene Schriften. Das Schild wächst mit den Wörtern.
- **{{ui:nameTag.letterSize}}:** wie hoch die Großbuchstaben sind, in mm. Alle Schichten gehen mit und bleiben deckungsgleich. Der Regler geht bis 60 mm; größere Buchstaben bis 400 mm lassen sich eintippen.
- **{{ui:iconTag.iconWidth}}:** wie breit das fertige Schild an seiner breitesten Stelle ist, ohne die Lasche, in mm. Die Buchstaben werden entsprechend größer oder kleiner; die zusätzliche Breite einer Schicht lässt die Buchstaben, wie sie sind. Bei gebogenem, gestrecktem und senkrecht gesetztem Text gibt es das Feld nicht. Eine Zeile weiter unten auf der Karte zeigt {{ui:iconTag.finishedSize}}, mit Lasche.
- **{{ui:nameTag.logo}}:** ein Firmen- oder Vereinslogo neben den Buchstaben, etwa für ein Namensschild zum Anstecken. Klicke {{ui:nameTag.logoAdd}} und wähle eine SVG-, PNG- oder JPG-Datei; ein Bild wird wie beim Symbolschild nachgezeichnet. {{ui:nameTag.logoPlace}} setzt es {{ui:nameTag.logoPlace.left}}, {{ui:nameTag.logoPlace.right}} oder {{ui:nameTag.logoPlace.top}} der Buchstaben, {{ui:nameTag.logoSize}} legt seine längere Seite in mm fest. Das Logo wird einfarbig gedruckt, hat in {{ui:nameTag.layers}} eine eigene Zeile unter den Buchstaben und ist so hoch wie diese; die Ebenen darunter gehen um Buchstaben und Logo zusammen herum, und die fertige Breite zählt das Logo mit. Nur gerader Text, nicht stehend oder gebogen.
- **{{ui:prop.textVertical}}:** stellt das Schild hochkant, die Buchstaben untereinander, alle Schichten mit.
- **{{ui:nameTag.twoLines}}:** bricht den Namen am ersten Leerzeichen um und setzt die Wörter untereinander, jede Zeile mittig. Die Buchstaben behalten ihre Größe; ein Name aus einem Wort bleibt einzeilig. Nicht für stehenden oder gebogenen Text.
- **{{ui:nameTag.plate}}:** macht jede Ebene unter den Buchstaben zu einem Rechteck um den ganzen Text und das Logo, statt der Buchstabenkontur zu folgen. Die zusätzliche Breite einer Ebene bestimmt den Rand und rundet die Ecken. Nur für gerade Schrift.
- **{{ui:nameTag.cable}}:** ein Kanal an der Unterseite, damit das Schild auf ein Kabel (USB, Netzwerk) gedrückt werden kann und als Kabelmarkierung daran hält (Discussion #2887). {{ui:nameTag.cableDiameter}} ist der des Kabels, mit dem Messschieber gemessen; das Spiel des Druckers kommt dazu. {{ui:nameTag.cableGrip}} sagt, um wie viel die Öffnung unten schmaler ist als das Kabel: mehr hält fester, lässt sich aber schwerer aufdrücken. Der Kanal läuft unter der Mitte der Buchstaben über die ganze Länge, oben mit einer 45°-Spitze, so dass das Schild mit den Buchstaben nach oben ohne Stützen druckt; die unterste Schicht wird so dick, wie der Kanal es braucht, und die Zeile unter dem Durchmesser nennt die Dicke und die Breite der Öffnung. Nur für geraden Text und nicht zusammen mit Text auf der Rückseite.
- **{{ui:nameTag.layers}}:** eine Zeile je Schicht, von oben nach unten. Jede Zeile hat die Farbe (klicke auf das farbige Feld), um wie viel die Schicht breiter ist als die Buchstaben, ihre Höhe und {{ui:nameTag.noHoles}}, das die Löcher in Buchstaben wie O und A füllt. {{ui:nameTag.corners}} bestimmt, wie eine breitere Schicht um die Ecken der Buchstaben läuft: {{ui:nameTag.corner.round}}, {{ui:nameTag.corner.bevel}} oder {{ui:nameTag.corner.miter}}. Die oberste Zeile sind die Buchstaben selbst. **+** fügt unten eine Schicht an, **–** nimmt die unterste weg. Ein Schild hat zwei bis sechs Schichten. Das farbige Feld öffnet die Grundfarben unter seiner Zeile; {{ui:inspector.custom}} ist dort die Farbauswahl des Browsers.
- **{{ui:nameTag.keyring}}:** gibt der untersten Schicht eine gerade Lasche mit rundem Ende und einem Loch für einen Schlüsselring; die Lasche wächst mit dem Loch. Ein Loch von 3 mm, die Vorgabe, ergibt eine 6,5 mm breite Lasche, die 6,75 mm übersteht; der Rand des Lochs liegt 2 mm vom Rand der untersten Schicht entfernt. Wähle den {{ui:nameTag.keyringDiameter}} und die {{ui:nameTag.keyringSide}}: {{ui:nameTag.side.left}}, {{ui:nameTag.side.right}} oder {{ui:nameTag.side.top}}. {{ui:nameTag.side.free}} nimmt das Loch vom Schild und legt eine eigene {{ui:nameTag.keyringTab}} daneben, in Farbe und Höhe der untersten Schicht: eine ganz gewöhnliche Form, die du mit ihren Griffen verschiebst und drehst, wohin das Schild sie braucht. Sitzt sie, macht {{ui:nameTag.keyringTabFix}} in ihren Eigenschaften sie genau dort zum Teil des nächsten Schilds: Das Loch geht durch jede Schicht, die es erreicht, die Lasche gehört zur untersten Schicht, und beide bleiben an dieser Ecke der Buchstaben, wenn sich Wörter oder Größe ändern. {{ui:nameTag.side.free}} holt die Lasche wieder heraus, dort, wo sie war, um sie noch einmal zu verschieben. Das Loch geht durch jede Schicht, die es berührt, und die Lasche wandert mit, wenn du die Wörter, die Buchstabengröße oder die Schrift änderst. {{ui:nameTag.keyringAlong}} schiebt die Lasche an ihrer Seite nach oben oder unten (oben: nach links oder rechts), bis sie die Seite verlassen würde; 0 ist die Mitte. Das hilft, wenn die Mitte der Seite auf eine Lücke trifft, etwa neben einem J: Schiebe die Lasche dorthin, wo der Buchstabe hinausreicht. {{ui:nameTag.keyring2}} setzt eine zweite Lasche mit Loch an einer anderen Seite, um das Schild an beiden Enden aufzuhängen; sie startet auf der gegenüberliegenden Seite und hat eigene Regler für {{ui:nameTag.keyringDiameter}}, {{ui:nameTag.keyringSide}} und {{ui:nameTag.keyringAlong}}. Beide Laschen dürfen auch an einer Seite liegen, etwa oben: Wähle für das zweite Loch dieselbe {{ui:nameTag.keyringSide}}, dann rückt die erste Lasche an den Anfang der Seite und die zweite ans Ende, und das Schild hängt gerade; die Regler {{ui:nameTag.keyringAlong}} halten dann an, wo sich die beiden Laschen berühren würden.
- **{{ui:nameTag.letterEdge}}:** rundet oder schrägt die obere Kante der Buchstaben auf der obersten Schicht ab, so wie ein gedrucktes Schild vollendet wird: {{ui:nameTag.edge.none}}, {{ui:nameTag.edge.round}} oder {{ui:nameTag.edge.chamfer}}, mit der {{ui:nameTag.letterEdgeSize}} (zuerst 0,4 mm, höchstens so hoch wie die Schicht, bis zu 5 mm). Das geht für jede Schrift, bis zu 40 Zeichen. Die Kante gehört zum Netz der Buchstaben; das Kantenwerkzeug nimmt einen solchen Text daher als Netz, was bei so feiner Schrift schwer ist - wähle die Kante lieber hier. In einer STEP-Datei besteht sie aus kleinen ebenen Flächen.
- **{{ui:nameTag.flush}}:** senkt Buchstaben und Rand in die unterste Schicht ein, sodass alle Farben auf einer ebenen Fläche enden; das Schild mit dieser Seite nach unten auf die Platte drucken. Die unterste Schicht ist der Träger: ihre Höhe ist die Dicke des ganzen Schilds. {{ui:nameTag.flushDepth}} legt fest, wie tief die Schichten darüber reichen, alle zusammen, zu Beginn 0,8 mm, für die meisten PLA genug; durchscheinenderes Filament (PETG, manche Weißtöne) braucht mehr, dann einen Test drucken. Solange sie an ist, sind die Höhen der oberen Schichten ausgegraut.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** der Umschalter oben auf der Karte. Unter {{ui:tagBack.back}} kommt Text auf die Unterseite, etwa eine Telefonnummer oder E-Mail-Adresse für einen verlorenen Schlüsselbund: Enter beginnt eine neue Zeile, die Zeilen werden zentriert, und {{ui:tagBack.size}}, {{ui:tagBack.depth}} und {{ui:tagBack.fill}} bestimmen das Aussehen. Die Buchstaben sind in die unterste Schicht eingelassen, gespiegelt, damit sie richtig herum zu lesen sind, wenn du das Schild seitlich umdrehst; beim Wechsel auf {{ui:tagBack.back}} wird das Schild an seinem Platz umgedreht gezeigt, Druckplatte und Ansicht bleiben, wie sie sind. Mit {{ui:tagBack.fill}} füllt ein eigenes Teil in dieser Farbe die Buchstaben bündig; in einer 3MF ist es ein eigenes Teil mit eigener Farbe. Eine einzelne Zeile bleibt genau in der Mitte; zwei oder mehr Zeilen, die dort nicht passen, rücken nach oben oder unten. Reicht auch das nicht, werden die Buchstaben kleiner, bis 2,5 mm, und die Karte nennt die Höhe; {{ui:tagBack.size}} ist dann das Höchstmaß. Nur was selbst mit 2,5 mm nicht passt, wird 1 mm vor dem Rand abgeschnitten, und die Karte sagt es. Unter {{ui:tagBack.font}} bekommt die Rückseite eine eigene Schrift; beim Namensschild nimmt sie die Schrift des Schilds, solange du keine andere wählst ({{ui:tagBack.fontSame}} steht an erster Stelle). Eine schlichte Schrift auf der Rückseite hilft, wenn eine Schreibschrift eine E-Mail-Adresse zu breit macht. Gebogener Text hat keine Rückseite.

![Ein Namensschild mit dem Namen auf zwei Zeilen auf einer rechteckigen Platte, daneben die Einstellungen der Karte Namensschild.](shot:name-tag-plate)

![Ein Namensschild von hinten: die Seite Rückseite der Karte mit Telefonnummer und E-Mail-Adresse, der Text ist in die Unterseite eingelassen.](shot:name-tag-back)

![Ein umgedrehtes Namensschild: Der Kanal für das Kabel läuft über die ganze Länge der Unterseite; der Schalter Kabelkanal und der Durchmesser des Kabels stehen rechts in der Karte.](shot:name-tag-cable)

Jede Änderung siehst du sofort. Das Schild ist ein Bündel: Es bewegt sich als Ganzes, und jede Schicht bleibt ein eigener Körper in eigener Farbe, so wie der Slicer sie für den Mehrfarbdruck braucht. Um die Kanten einer Schicht abzurunden oder abzuschrägen, klicke auf {{ui:group.editBundle}} und wähle die Schicht, siehe [Kanten brechen und Körper aushöhlen](chapter:edges-and-hollowing).

### Viele Namensschilder auf einmal

Tippe die Namen in die {{ui:textLayers.names}}, einen je Zeile, bis zu hundert. Der Knopf darunter sagt, wie viele Schilder er macht, etwa „12 Namensschilder machen“. Jedes Schild bekommt dieselben Schichten, dieselbe Buchstabengröße und dasselbe Loch und ist ein eigenes Objekt; sie liegen in Reihen unter dem ersten, 5 mm auseinander. Auch ein einfacher Text hat die Namensliste, weiter unten in seinen Einstellungen.

## Symbolschilder

Ein Symbolschild ist dasselbe Schild mit einem SVG-Symbol statt Buchstaben: ein Herz, eine Wolke, das Logo eines Vereins. Oben das Symbol, darunter derselbe Umriss etwas breiter in einer zweiten Farbe, zuunterst eine Platte ohne Löcher.

![Ein Symbolschild: oben ein Herz, darunter ein breiterer Rand in einer zweiten Farbe und die Platte mit Loch für den Schlüsselring.](shot:icon-tag)

- **Ein neues Symbolschild:** Wähle in der Formenbibliothek {{ui:shape.iconTag}}. Ein kleines Fenster öffnet sich: Klicke auf {{ui:iconTag.browse}}, wähle eine SVG-, PNG- oder JPG-Datei, prüfe das Bild, tippe die {{ui:iconTag.width}} des Schilds ein (an der breitesten Stelle, ohne Lasche: das Symbol wird daraus berechnet) und klicke auf {{ui:iconTag.ok}}. Das Schild steht in der Mitte der Platte, in denselben Schichten wie ein neues Namensschild.
- **Aus einem Skizzenkörper:** Eine importierte SVG oder eine selbst gezeichnete Skizze hat oben in ihren Einstellungen {{ui:nameTag.makeLayers}}.

Die Karte {{ui:iconTag.title}} oben in den Einstellungen enthält:

- **{{ui:iconTag.replace}}:** setzt das Symbol einer anderen Datei (SVG, PNG oder JPG) auf das Schild; Schichten und Breite bleiben, wie sie sind.
- **{{ui:iconTag.iconWidth}}:** wie breit das fertige Schild an seiner breitesten Stelle ist, ohne die Lasche für den Schlüsselring, in mm. Das Symbol und die Schichten über der untersten gehen mit und bleiben deckungsgleich; eine breitere Schicht macht das Symbol kleiner, nicht das Schild breiter.
- **{{ui:nameTag.layers}}:** die Zeilen wie beim Namensschild - Farbe, um wie viel breiter, {{ui:nameTag.corners}}, Höhe und {{ui:nameTag.noHoles}}, **+** und **–**, zwei bis sechs Schichten. Die oberste Zeile ist das Symbol selbst.
- **{{ui:nameTag.flush}}** und **{{ui:nameTag.flushDepth}}:** wie beim Namensschild: Symbol und Rand sinken in die unterste Schicht ein, und alle Farben enden auf einer ebenen Fläche.
- **{{ui:tagBack.front}} | {{ui:tagBack.back}}:** wie beim Namensschild: Text auf der Unterseite, zum Beispiel eine Telefonnummer.
- **{{ui:nameTag.keyring}}:** wie beim Namensschild: ein Loch für den Schlüsselring durch jede Schicht, mit einer Lasche mit rundem Ende an der untersten Schicht, außerhalb des Symbols. {{ui:nameTag.keyringDiameter}} und {{ui:nameTag.keyringSide}} bestimmen Größe und Seite; {{ui:nameTag.side.free}} gibt eine eigene Lasche, wie beim Namensschild. Die Lasche richtet sich nach dem Umriss des Symbols; bei einem sehr zerklüfteten Symbol prüfst du, wo sie auf die Platte trifft. {{ui:nameTag.keyringAlong}} schiebt die Lasche an ihrer Seite entlang, wie beim Namensschild.
- **{{ui:iconTag.count}}:** wie viele Schilder du möchtest, 1 bis 100. {{ui:iconTag.fill}} rechnet es aus der Platte des Druckers aus, der in den Einstellungen gewählt ist, für kleine Logos eine volle Platte. Der Knopf darunter erzeugt sie, 5 mm auseinander, in der Mitte der Platte verteilt; das erste ist das Schild selbst.

Die SVG braucht geschlossene Umrisse; eine Zeichnung nur aus offenen Linien wird kein Schild. Ein Skizzenkörper, dessen Füllung eine Linie ist, behält sie: Die Fläche dieser Linie ist das Symbol.

**Ein Bild (PNG oder JPG)** wird zu einem Umriss nachgezeichnet, und die Vorschau zeigt den Umriss. Unter {{ui:iconTag.part}} wählst du, ob der {{ui:iconTag.part.dark}} oder der {{ui:iconTag.part.light}} das Symbol wird; zuerst ist es der Teil, der nicht der Hintergrund ist. Bei durchsichtigem Hintergrund gibt es eine dritte Wahl, {{ui:iconTag.part.whole}}: alles, was nicht durchsichtig ist, gleich in welcher Farbe, als eine volle Form ohne die Linien darin. Hat das Bild nichts Durchsichtiges, ist sie ausgegraut. Durchsichtige Pixel gehören nie zum Symbol. Eine SVG, die nur ein einziges Bild enthält, wie Inkscape eine importierte Bitmap speichert, wird genauso nachgezeichnet. Der Umriss folgt den Pixeln, ein kleines Bild gibt also einen rauen Rand: Bilder ab einigen hundert Pixeln eignen sich am besten. {{ui:iconTag.replace}} öffnet mit einem Bild dasselbe Fenster, dort wählst du den Teil genauso; eine gezeichnete SVG kommt sofort auf das Schild.

## QR-Codes

Ein QR-Code macht aus einem Text oder einer Webadresse ein Muster, das eine Handykamera liest: ein Link zu deinem Shop auf einem Schild, der WLAN-Name auf einem Untersetzer, eine Telefonnummer am Schlüsselanhänger.

Wähle in der Formenbibliothek {{ui:shape.qrCode}}. Ein Fenster öffnet sich; der Cursor steht schon im Textfeld:

- **{{ui:qrCode.text}}:** was der Code sagt. Enter erzeugt den Code, Umschalt+Enter beginnt eine neue Zeile. Unter dem Feld siehst du, wie viel vom Platz belegt ist; Umlaute und andere Sonderzeichen brauchen zwei Byte. Ist der Text zu lang, sagt das Feld es dir.
- **{{ui:qrCode.errorCorrection}}:** L, M, Q oder H. Eine höhere Stufe wird noch gelesen, wenn ein Teil des Codes verschmutzt oder zerkratzt ist (L etwa 7 %, M 15 %, Q 25 %, H 30 %), braucht für denselben Text aber mehr Module, jedes Modul wird also kleiner. Zuerst ist M gewählt.
- **{{ui:qrCode.style}}:** {{ui:qrCode.style.code}} baut den Code allein, 4 mm hoch. {{ui:qrCode.style.raised}} setzt ihn 1 mm hoch auf eine weiße Platte von 3 mm, als Bündel aus zwei Farben, sodass ein Mehrfarbdruck den Code dunkel und die Platte hell druckt. {{ui:qrCode.style.engraved}} schneidet den Code 1 mm tief in die Platte.
- **{{ui:qrCode.sizeBy}}:** Tippe die {{ui:qrCode.sizeBy.width}} des ganzen Codes ein (zuerst 40 mm) oder die Größe eines Moduls; die andere Zahl steht darunter. Module unter 0,8 mm bekommen eine Warnung. Das ist eine Faustregel für eine 0,4-mm-Düse, keine Garantie: Drucker, Material, Farben und das Handy spielen alle mit.
- **{{ui:qrCode.quietZone}}:** Scanner brauchen um den Code einen leeren Rand von vier Modulen. Auf einer Platte gehört der Rand zur Platte; schalte ihn nur ab, wenn die Platte auf einer größeren hellen Fläche sitzt. Der Code allein hat keinen eigenen Rand: Lass den Platz rundherum frei.
- **Höhen:** die Höhe des Codes, auf einer Platte die Codehöhe oder Gravurtiefe, und die Plattendicke.

![Das Fenster QR-Code: die eingetippte Adresse, darunter der fertige Code und die Fehlerkorrektur.](shot:qr-code)

Für einen WLAN-Code, mit dem Gäste per Scan ins Netz kommen, schreibst du das Netz so in {{ui:qrCode.text}}: `WIFI:T:WPA;S:Name;P:Passwort;;`, hinter S: der Name des Netzes, hinter P: sein Passwort. WPA steht auch für WPA2 und WPA3; für ein offenes Netz schreibst du `T:nopass` und lässt den Teil P: weg. Enthält der Name oder das Passwort `\`, `;`, `,`, `:` oder `"`, kommt vor dieses Zeichen ein Backslash.

Die Vorschau zeigt den Code, wie er gebaut wird. {{ui:qrCode.ok}} stellt ihn in die Mitte der Platte.

Der Code ist ein Körper wie jeder andere: Verschiebe ihn, drehe ihn, skaliere ihn (Breite und Tiefe gleich lassen, sonst wird der Code verzerrt), gruppiere ihn, oder mach ihn zur Aussparung und gruppiere ihn in ein eigenes Teil, um ihn dort einzugravieren. Skalieren skaliert den ganzen Code; jedes Modul bleibt quadratisch.

Die Karte {{ui:qrCode.title}} oben in seinen Einstellungen enthält den Text. Ändere ihn und klicke auf {{ui:qrCode.regenerate}}: Der Code wird dort neu gebaut, wo er steht, und so breit, wie er gerade ist. Fehlerkorrektur, Ruhezone und Bauart bleiben, wie sie gewählt wurden; für andere Einstellungen erzeuge einen neuen Code aus der Bibliothek.

Scanne den Code vor dem Druck mit deinem Handy, und nach dem Druck noch einmal. Dunkel auf hell liest sich am besten; einen hellen Code auf dunkler Platte liest nicht jedes Handy.

## Leuchtbuchstaben

{{ui:shape.lightLetters}} macht die Teile einer Leuchtschrift: den Namen eines Ladens, OPEN für das Café, den Namen eines Kindes über dem Bett. Jeder Buchstabe wird ein Gehäuse, innen hohl mit Platz für einen LED-Streifen, und eine helle Abdeckung, die vorne daraufkommt.

Wähle {{ui:shape.lightLetters}} in der Formenbibliothek, tippe deine Wörter unter {{ui:lightLetters.text}} ein und such eine Schriftart aus. Auch deine eigenen Schriftarten gehen, und mit der Eingabetaste beginnt eine neue Zeile. Das Bild zeigt die Schrift beleuchtet: Die Punkte sind die LEDs, durch die Öffnungen zwischen den Buchstaben läuft das Kabel, und Striche, die für deinen Streifen zu schmal sind, werden rot. Ein Hinweis darunter nennt diese Buchstaben und sagt, ab welcher Buchstabenhöhe der Streifen überall passt.

![Das Fenster für Leuchtbuchstaben: das Wort eingetippt, und die Schrift beleuchtet im Bild mit dem Weg ihres LED-Streifens.](shot:light-letters)

Statt eines Textes kannst du einen {{ui:lightLetters.source.outline}} nehmen: Wähle zuerst einen flachen Körper aus, zum Beispiel ein Herz, eine Skizze oder ein importiertes Logo, und klicke auf {{ui:lightLetters.useSelection}}, oder wähle eine SVG-Datei.

- **{{ui:lightLetters.depth}}:** Man sieht die LEDs als einzelne Punkte, wenn sie zu nah an der Abdeckung sind. Als Faustregel sollte die Abdeckung mindestens so weit von den LEDs weg sein wie die LEDs voneinander: etwa 17 mm bei 60 LEDs je Meter, 8 mm bei 120. COB-Streifen haben keine sichtbaren Punkte und dürfen näher sein. Der Hinweis unter dem Bild rechnet es für deine Schrift aus.
- **{{ui:lightLetters.section.cover}}:** {{ui:lightLetters.cover.on}}, dann leuchtet auch ihre Kante, oder bündig {{ui:lightLetters.cover.in}} mit einem dunklen Rand. Drucke sie in weißem oder durchscheinendem Filament, 1 bis 2 mm dick. {{ui:lightLetters.cover.fused}} ist für Drucker mit mehreren Farben: Abdeckung und Wand werden ein Teil, und die Rückwand mit dem Streifen wird von hinten eingedrückt.
- **{{ui:lightLetters.clearance}}** und **{{ui:lightLetters.grip}}:** Der Platz beginnt mit dem Spiel deines Druckers, sobald du es mit der [Passprobe](chapter:printing) gemessen hast. Kleine Rippen an der Abdeckung halten sie ohne Kleber. Drucke zuerst einen Buchstaben: Sitzt die Abdeckung zu fest, gib ihr mehr Platz, ist sie locker, mehr Klemmung.
- **{{ui:lightLetters.section.strip}}:** Wähle seine Breite; die meisten sind 8 oder 10 mm breit. Flach liegend leuchtet er gerade auf die Abdeckung, aber ein gewöhnlicher Streifen biegt sich nicht zur Seite, also schneide ihn in den Bögen an seinen Marken. {{ui:lightLetters.stripPlace.wall}} folgt er jeder Kurve und passt in dünnere Buchstaben. Eine Rille oder niedrige Leisten können zeigen, wo er hinkommt. In einer breiten Form wie einem Herz läuft er in mehreren Reihen.
- **{{ui:lightLetters.section.mounting}}:** Ein Loch für das Kabel im ersten oder in jedem Buchstaben, Öffnungen von Buchstabe zu Buchstabe und Schraub- oder Schlüssellöcher in der Rückwand. {{ui:lightLetters.base}} verbindet die Buchstaben mit einer Leiste dahinter, mit einer Platte, die ihrer Kontur folgt, oder mit einem Rechteck; ohne ist jeder Buchstabe ein eigener Körper, das passt für Schriften, die größer als das Druckbett sind.
- **Eigene Plätze:** Die blauen Punkte im Bild sind das Kabelloch und die Befestigungslöcher. Zieh einen dorthin, wo du ihn willst, oder wähle ihn aus und nimm die Pfeiltasten. Ein Kabelloch auf einer Wand kommt durch diese Wand heraus, so geht das Kabel auch zur Seite oder nach unten. {{ui:lightLetters.addCable}} und {{ui:lightLetters.addMount}} fügen eines hinzu, ein Doppelklick entfernt eines, und {{ui:lightLetters.placesReset}} überlässt die Plätze wieder dem Programm.
- **{{ui:lightLetters.section.stand}}:** für eine Schrift, die auf einem Regal oder einer Theke steht. {{ui:lightLetters.stand.each}} lässt dich die Buchstaben frei aufstellen, {{ui:lightLetters.stand.linked}} greifen seitlich mit Schwalbenschwänzen ineinander, und {{ui:lightLetters.stand.whole}} trägt das ganze Wort. Die Buchstaben werden von hinten mit einem Schwalbenschwanz eingeschoben, mit demselben Spiel wie die Abdeckungen. Der Sockel ist hohl: Das Kabel läuft durch den Fuß des Buchstabens nach unten und durch eine Kerbe am unteren Rand hinaus. Mit {{ui:lightLetters.standScrews}} bekommt er Löcher, um ihn auf einem Brett zu befestigen. Das kleine Bild zeigt ihn von oben, auch dort ziehst du die Punkte.
- **{{ui:lightLetters.layout}}:** {{ui:lightLetters.layout.print}} legt jedes Teil flach hin, fertig für den Slicer. {{ui:lightLetters.layout.assembled}} zeigt die fertige Schrift.

{{ui:lightLetters.ok}} baut die Teile als exakte CAD-Körper in einem Bündel. In einer 3MF- oder STEP-Datei sind es einzelne Körper, die Gehäuse dunkel und die Abdeckungen hell. Die Schrift behält ihre Einstellungen: {{ui:lightLetters.edit}} in ihren Eigenschaften öffnet das Fenster wieder und macht sie an ihrem Platz neu.

Ein paar Tipps zum Bauen: Ein dunkles oder schwarzes Gehäuse hält das Licht drinnen, ein weißer Streifen unter einer weißen Abdeckung ist am hellsten. Lege den Streifen ein, bevor du die Abdeckungen aufdrückst, und probiere ihn vorher aus. Nimm nur Streifen mit Kleinspannung (5, 12 oder 24 V) und ein passendes Netzteil, nie Netzspannung in einem gedruckten Gehäuse. PLA wird bei etwa 55 °C weich; für helle Streifen, ein warmes Schaufenster oder draußen ist PETG oder ASA die bessere Wahl.

## LED-Schlauch-Halterung

{{ui:shape.tubeHolder}} öffnet dasselbe Fenster für ein Schild ohne Abdeckungen: eine offene Rinne, in die du einen LED-Schlauch drückst, den biegsamen aus Silikon, der auch Neon-Flex heißt. Unter {{ui:lightLetters.form}} wechselst du zwischen beidem, jedes Wort geht also auf beide Arten.

Nimm einen flachen Körper, eine SVG oder einen Text. Auch eine offene Linie geht: eine SVG ohne Füllung oder eine Skizze, in der {{ui:sketch.strokeOn}} eingeschaltet ist. {{ui:lightLetters.way}} legt fest, ob die Rinne dem Rand der Form folgt oder der Mitte ihrer Striche.

- **{{ui:lightLetters.tubeSize}}** und **{{ui:lightLetters.proud}}:** Ein 12 mm hoher Schlauch, der 4 mm herausschaut, steckt 8 mm tief in seiner Rinne.
- **{{ui:lightLetters.bend}}** und **{{ui:lightLetters.corners}}:** Ein zu eng gebogener Schlauch knickt und bleibt dort dunkel. Die Rinne wird für ihn abgerundet, oder der Schlauch wird in der Ecke getrennt. Wo beides nicht hilft, ist das Bild rot, und der Hinweis darunter nennt die Größe, ab der der Schlauch passt.
- **{{ui:lightLetters.endRoom}}** und **{{ui:lightLetters.cutStep}}:** Das Fenster zählt die Stücke zum Zuschneiden auf, Buchstabe für Buchstabe. Ein Schlauch hat keine Abzweige: Wo Striche sich treffen, läuft ein Stück durch, und das andere endet daneben.
- **{{ui:lightLetters.tubeClearance}}** und **{{ui:lightLetters.grip}}:** Druck erst ein kurzes Stück und probier es mit deinem Schlauch; sie unterscheiden sich um ein paar Zehntelmillimeter.

Jedes Stück braucht eigene Kabel. Sie gehen durch die Löcher an seinen Enden nach hinten und werden hinter dem Schild verbunden. Kauf zuerst den Schlauch: In seiner Beschreibung stehen die Maße, der Biegeradius und wo man ihn trennen darf.

## Text auf dem Kreisbogen

Soll die Beschriftung nicht gerade laufen, sondern dem Rand einer Münze, eines Deckels oder eines Rings folgen? Dafür gibt es die Einstellung {{ui:prop.textCurved}}.

![Ein Text folgt einem Kreis. Die Buchstaben stehen alle auf einer gemeinsamen Linie.](shot:curved-text)

Sobald du sie einschaltest, läuft der Text am Kreis entlang. Alle Buchstaben stehen auf derselben Grundlinie, so gleichmäßig wie bei normalem Text. Dazu gibt es fünf Einstellungen:

- **{{ui:prop.textRadius}}** (5 bis 5000 mm): Der Radius des Kreises, auf dem die Grundlinie der Buchstaben läuft. Die Buchstaben bleiben dabei an ihrer Stelle, nur ihre Biegung ändert sich. Der Schieberegler geht bis 500 mm, größere Werte tippst du direkt ein.
- **{{ui:prop.textLetterWidth}}** (25 bis 400 %): Wie breit jeder Buchstabe gezeichnet wird, in Prozent seiner eigenen Breite. Unter 100 werden die Buchstaben schmaler, darüber breiter; ihre Höhe bleibt, und der Bogen, den sie einnehmen, wächst oder schrumpft mit. Etwa für eine hohe, schmale Schrift auf einer Münze. Bei gerader Schrift macht das {{ui:prop.textStretch}} mit dem Rahmen.
- **{{ui:prop.textFullCircle}}:** Schließt den Kreis: Die Buchstaben werden gleichmäßig rundherum verteilt, sodass der Abstand zwischen dem letzten und dem ersten Buchstaben derselbe ist wie zwischen den anderen. Etwa für einen Datumsring („1 2 3 … 31“), ein Zifferblatt oder eine Skala. Hat der Text Leerzeichen, liegt auch an der Nahtstelle eines. Die Nahtstelle liegt der Textmitte gegenüber; dreh den Text, um sie zu verschieben. Die Buchstaben behalten ihre Größe, nur ein Text, der für den Kreis zu lang ist, wird kleiner. Ohne die Einstellung nimmt ein Text höchstens 84 % des Kreises ein. Nicht bei {{ui:prop.textVertical}}.
- **{{ui:prop.textInward}}:** Schaltet den Text von der Oberseite des Kreises auf die Unterseite. Die Buchstaben zeigen dann mit dem Kopf zur Mitte.
- **{{ui:prop.textFlipped}}:** Dreht nur die Buchstaben um, damit du sie von der anderen Seite lesen kannst. Der Text bleibt dabei an seiner Stelle auf dem Kreis.

Solange der Text ausgewählt ist, zeigt ein dünner blauer Kreis den Kreis, auf dem die Grundlinie läuft, mit einem kleinen Kreuz in der Mitte. Das hilft, den Text auf einem runden Gegenstand zu zentrieren und einen passenden Radius zu finden. Er folgt dem Radius und ist nur eine Hilfe fürs Auge, nie Teil des Modells.

**Der Rahmen passt um die Buchstaben.** Seine Größe und seine Mitte sind die der Schrift, also beziehen sich Maße, Griffe, Ausrichten und die Prüfung gegen den Bauraum des Druckers auf das, was gedruckt wird. Ein Text, der seinen Kreis schließt ({{ui:prop.textFullCircle}}), behält die Mitte des Kreises als seine Mitte: Mit einem Zylinder oder Ring mittig ausgerichtet, sitzt er konzentrisch darauf. Ziehst du an einem Griff, wachsen Radius und Buchstabengröße gemeinsam, damit die Schrift nicht verzerrt. Gebogener Text aus früher gespeicherten Entwürfen öffnet mit diesem Rahmen; seine Buchstaben bleiben, wo sie waren. Jeder andere gebogene Text läuft mit {{ui:inspector.textCentreOnCircle}} in seinen Einstellungen um eine Scheibe oder einen Ring: Lege den Text auf den Körper, klicke den Knopf, und der Text rückt so, dass sein Kreis auf diesem Körper zentriert ist.

> **Tipp:** Oben am Kreis stehen die Buchstaben außerhalb der Grundlinie, mit {{ui:prop.textInward}} innerhalb, mit den Köpfen zur Mitte. Damit die Schrift auf eine Scheibe passt, sollte der Radius plus die Schriftgröße kleiner sein als der Radius der Scheibe.

## Text auf eigener Kurve

Soll die Schrift einer Welle oder dem Umriss eines Teils folgen statt einem Kreis? Schalte in den Einstellungen des Textes {{ui:prop.textPath}} ein. Der Text folgt zuerst einer sanften Welle. Klicke auf {{ui:inspector.editTextPath}} oder doppelklicke auf den Text: Die Linie öffnet sich in der Skizzenansicht, mit den anderen Körpern drumherum. Zeichne sie, wie du magst, mit Geraden, Bögen oder Kurven, und schließe die Skizze ab.

![Ein Text, der einer eigenen Wellenlinie folgt, von oben gesehen, mit dem eingeschalteten Schalter Auf eigener Kurve in den Einstellungen.](shot:text-path)

- Es muss eine einzige Linie sein, offen oder geschlossen.
- Der Text steht mittig auf der Linie und liest sich von links nach rechts. Auf einer geschlossenen Linie läuft er außen im Uhrzeigersinn, mit seiner Mitte oben.
- **{{ui:prop.textPathUpright}}:** Die Buchstaben bleiben aufrecht, statt sich mit der Linie zu neigen.
- **{{ui:prop.textPathOtherSide}}:** Setzt den Text auf die andere Seite der Linie; er läuft dann in die Gegenrichtung.
- Ein Text, der für die Linie zu lang ist, bekommt kleinere Buchstaben. In engen Biegungen können sich Buchstaben berühren oder überlappen; eine weitere Biegung oder mehr {{ui:prop.textSpacing}} hilft.

Die Linie bleibt an ihrer Stelle, wenn du den Text oder die Buchstabengröße änderst. Sie ist nur zu sehen, solange der Text ausgewählt ist, und nie Teil des Modells.

## Braille

{{ui:shape.braille}} verwandelt Text in erhabene Kuppeln der englischen Brailleschrift nach ISO 17049. Wähle in {{ui:braille.grade}} zwischen {{ui:braille.grade1}} (Standard, Buchstabe für Buchstabe) und {{ui:braille.grade2}} (englische UEB-Kurzschrift, bei Bedarf geladen). Tippe eine oder mehrere Zeilen in {{ui:braille.text}}; Großbuchstaben-, Zahlen- und Buchstabenzeichen nach Ziffern sowie Satzzeichen werden automatisch gesetzt. Außerdem kannst du 6-Punkt-Unicode-Braillezeichen (`U+2800`–`U+283F`, `U+2800` als Leerzelle) bei jeder Wahl direkt einfügen, allein oder gemischt mit normalem Text. 8-Punkt-Muster (`U+2840`–`U+28FF`) und andere nicht unterstützte Zeichen werden ausgelassen und direkt unter dem Feld genannt. Text, der schon Braille in ASCII-Form (BRF) ist, wie ihn ein Braille-Übersetzungsprogramm oder eine Braille-Schriftart schreibt, gibst du mit {{ui:braille.gradeAscii}} ein: Jedes Zeichen wird eine Zelle, nichts wird übersetzt.

![Eine Braille-Platte: der Text als Punkte auf einer Trägerplatte, in den Einstellungen Text, Schriftgrad und Trägerplatte.](shot:braille)

Die Punktmaße starten mit den ISO-17049-Standardwerten: 1,5 mm {{ui:braille.dotDiameter}}, 0,5 mm {{ui:braille.dotHeight}}, 2,5 mm {{ui:braille.dotSpacing}}, 6,0 mm {{ui:braille.cellSpacing}} und 10,0 mm {{ui:braille.lineSpacing}}. Liegt ein Wert außerhalb des ISO-17049-Bereichs, erscheint ein ruhiger Hinweis ohne Sperre, und {{ui:braille.resetIso}} setzt alle fünf Werte auf die Norm zurück.

Mit eingeschalteter {{ui:braille.plate}} (Standard) stehen die Punkte auf einer flachen Platte (2 mm dick, 3 mm Rand), die du als letzten Schritt auf ein Modell setzen kannst. Schalte {{ui:braille.plate}} aus, um nur die Punkte auf der Arbeitsebene zu erhalten und direkt auf eine Fläche zu setzen und zu gruppieren.

Damit die Norm erhalten bleibt, verzerren die Größengriffe niemals die Punkte: Mit {{ui:braille.plate}} ändert Ziehen oder Eintippen von Breite oder Tiefe nur die Platte entlang dieser Achse (nie schmaler als das Punktraster, die Punkte bleiben mittig), und der Höhengriff ändert nur {{ui:braille.plateThickness}}. Beim Ändern von {{ui:braille.text}} bleibt eine eigene Plattengröße erhalten, solange die Punkte passen, und wächst bei Bedarf mit; eine Änderung von {{ui:braille.margin}} stellt wieder einen gleichmäßigen Rand auf allen vier Seiten her. Ohne Platte werden keine Größengriffe angezeigt. Bei bis zu 1200 Punkten ist der Körper ein exakter CAD-Körper mit Kugelkalotten, sodass STEP-Export und Kantenwerkzeuge direkt funktionieren.

> **Tipp:** Drucke mit einer 0,4-mm-Düse und lege die Platte flach mit den Punkten nach oben auf das Druckbett – so werden die Kuppeln am saubersten und am besten lesbar.
