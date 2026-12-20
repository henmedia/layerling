---
title: Ansicht und Arbeitsebene
summary: Sich in der Szene bewegen, gerade von vorn schauen und neue Formen auf jede beliebige Fläche setzen.
---

## Sich bewegen

Mit der Maus:

| Was du tust | Was passiert |
| --- | --- |
| rechte Maustaste ziehen | die Ansicht drehen |
| rechte Maustaste kurz klicken | auf einem Körper ein Menü mit den häufigsten Befehlen: duplizieren, Aussparung oder Körper, gruppieren, ausblenden, sperren, löschen und mehr; auf leerer Fläche Einfügen und Alle auswählen |
| mittlere Maustaste ziehen | die Ansicht verschieben |
| Mausrad | hinein- und herauszoomen |
| [[Strg]] / [[Cmd]] halten und mit links ziehen | ebenfalls verschieben (auf dem Trackpad eines MacBooks: [[Cmd]] halten, drücken und ziehen); auf dem Mac dreht Control statt Cmd die Ansicht, denn Control-Klick ist dort der Rechtsklick |
| Doppelklick auf eine leere Stelle der Arbeitsebene oder neben die Platte | verschiebt die Ansicht, bis diese Stelle in der Mitte liegt; die Ansicht dreht sich dann um sie |
| Rechtsklick, dann {{ui:contextMenu.centreView}} | verschiebt die Ansicht so, dass die Stelle unter dem Zeiger, auf einem Körper oder auf der Arbeitsebene, in die Mitte kommt; die Ansicht dreht sich danach um sie |

Das sind layerlings eigene Maustasten; mit {{ui:workspace.mouseScheme}} in den Einstellungen stellst du sie auf die Art von Fusion, SolidWorks oder deinem Slicer um (siehe unten).

Wie schnell das Mausrad zoomt, stellst du in den Einstellungen unter {{ui:workspace.controls}} mit {{ui:workspace.zoomSpeed}} ein: ein Regler von 1 bis 14, zu Beginn 5. Er gilt nur für Mausrad und Trackpad: die Knöpfe und die Tasten [[+]] und [[−]] zoomen immer in denselben kleinen Schritten. Eine Raste des Mausrads zoomt in jedem Browser gleich stark, ein Trackpad zoomt danach, wie weit du streichst. {{ui:workspace.panSpeed}} darunter stellt ein, wie schnell die Ansicht beim Verschieben der Maus folgt, ein Regler von 1 bis 9: bei 5, wo er beginnt, bleibt der gegriffene Punkt unter dem Mauszeiger.

**Maustasten wie im Slicer.** Bist du Bambu Studio oder OrcaSlicer gewohnt, stellst du in den Einstellungen unter {{ui:workspace.controls}} die {{ui:workspace.mouseScheme}} auf {{ui:workspace.mouseSchemeSlicer}}. Ziehen mit links auf leerer Fläche dreht dann die Ansicht, die rechte Taste verschiebt sie wie die mittlere, und Umschalt mit Ziehen links spannt den Auswahlrahmen. Ziehen an einem Körper verschiebt ihn weiter, und ein kurzer Rechtsklick öffnet weiter das Menü. In einer Skizze verschiebt die rechte Taste die Ansicht ebenfalls.

**Maustasten wie im CAD-Programm.** Die eigene Belegung von layerling ist die von Tinkercad und Onshape: Die rechte Taste dreht die Ansicht, die mittlere verschiebt sie. Mit {{ui:workspace.mouseSchemeFusion}} verschiebt die mittlere Taste die Ansicht, dreht sie mit Umschalt und zoomt mit Strg und Umschalt. Mit {{ui:workspace.mouseSchemeSolidWorks}} dreht die mittlere Taste die Ansicht, verschiebt sie mit Strg und zoomt mit Umschalt. Zum Zoomen ziehst du nach oben, um näher heranzukommen, und nach unten, um dich zu entfernen. Die rechte Taste dreht in beiden, das Rad zoomt wie immer, und die linke Taste wählt aus und verschiebt. Eine Skizze liegt flach, dort verschiebt die mittlere Taste immer.

**3D-Maus.** Eine SpaceMouse oder eine andere 3D-Maus dreht, verschiebt und zoomt die 3D-Ansicht: Kappe wegdrücken zoomt hinein, Schieben verschiebt die Ansicht, Kippen kippt sie, und Verdrehen dreht sie herum. In den Einstellungen unter {{ui:workspace.controls}} klickst du auf {{ui:workspace.spaceMouseConnect}} und wählst das Gerät in dem Fenster, das der Browser öffnet; er merkt sich die Wahl, das ist also nur einmal nötig. Das geht in Chrome und Edge, die solche Geräte erreichen; Firefox und Safari können es nicht. Fühlt sich eine Richtung verkehrt herum an, hake sie unter dem Knopf an: seitlich schieben, hoch und runter schieben, zoomen, kippen oder drehen. Manche 3D-Mäuse findet der Browser auch als Spielcontroller; layerling nimmt eine solche Maus dann von selbst auf, sobald du die Kappe bewegst, ganz ohne Klick auf {{ui:workspace.spaceMouseConnect}} nach einem Neustart. Eine als Spielcontroller aufgenommene Maus merkt sich ihre angehakten Richtungen getrennt von denen nach {{ui:workspace.spaceMouseConnect}}, weil manche Geräte dort andersherum laufen; eine Zeile unter den Kästchen sagt, wenn die Maus gerade so gelesen wird. Wie schnell sie die Ansicht bewegt, stellst du mit dem Regler {{ui:workspace.spaceMouseSpeed}} unter den Kästchen ein; {{ui:workspace.zoomSpeed}} und {{ui:workspace.panSpeed}} gelten nur für die normale Maus.

**3D-Maus über 3DxWare.** Mit 3DxWare, dem Treiber von 3Dconnexion, arbeitet die 3D-Maus in jedem Browser, auch in Firefox und Safari. Hake dazu {{ui:workspace.spaceMouse3dx}} unter {{ui:workspace.controls}} an; in Firefox und Safari ist es von Anfang an angehakt. Die Zeile darunter sagt, ob 3DxWare gefunden wurde; läuft es und wird trotzdem nicht gefunden, öffne einmal die Seite, die diese Zeile nennt, und akzeptiere ihr Zertifikat. Solange 3DxWare verbunden ist, bewegt es die Ansicht, und die Maus wird nicht zusätzlich auf den anderen Wegen gelesen. Die umgekehrten Richtungen und {{ui:workspace.spaceMouseSpeed}} wirken zusätzlich zu den Einstellungen von 3DxWare und gelten für diesen Weg getrennt. Die Tasten der Maus können Befehle von layerling ausführen: Du legst sie in den Einstellungen von 3DxWare unter Layerling fest, wo die Befehle der Werkzeugleiste und die Ansichten wie die Ansicht von oben angeboten werden. Die eigenen Ansichtstasten von 3DxWare drehen die Ansicht wie der Ansichtswürfel.

Auf einem Tablet oder Handy zoomen zwei Finger (spreizen und zusammenziehen) und verschieben die Ansicht (gemeinsam schieben). Ein Finger auf leerer Fläche dreht die Ansicht, und ein Antippen dort hebt die Auswahl auf; auf einer Form oder einem Griff arbeitet er am Entwurf, so wie die linke Maustaste. Wer auch mit einem Finger drehen möchte, der auf einer Form beginnt, schaltet in der Ansichtsleiste {{ui:camera.touchRotate}} ein. Der Schalter erscheint auf Geräten mit Touchscreen.

Ein Grafiktablett mit Stift verhält sich wie eine Maus: Die Spitze ist die linke Taste, die Seitentaste am Stift die rechte, zum Drehen der Ansicht und für das Menü. Die Schnelltasten des Tabletts belegst du in dessen Treiber mit layerlings [Tastenkürzeln](chapter:tastenkuerzel).

**Arbeite auf einem Tablet möglichst mit einem Stift.** Seine Spitze ist viel feiner als eine Fingerkuppe und verdeckt nicht, was du treffen willst: kleine Punkte, dünne Linien und Griffe in einer Skizze, Messpunkte und Kanten sitzen genau, und längeres Arbeiten ermüdet weniger. layerling lässt einen Finger zu Punkten, Linien, Griffen und Kanten schon etwas weiter greifen als einen Mauszeiger, aber mit einem Stift bleibt es genauer. Das gilt für einen Stift, den das Tablet als Stift kennt (S Pen, Apple Pencil und ähnliche). Ein einfacher Stift mit Gummispitze zählt für den Bildschirm wie ein Finger und ist nicht feiner als einer. Ein solcher Stift fasst die Griffe an einer Auswahl nur dort, wo sie sind, wie eine Maus, nicht schon aus der Entfernung eines Fingers. Mit Finger oder Stift bewegt sich ein Schieberegler nur, wenn du seinen Knopf greifst und seitwärts ziehst: Ein Wisch, der woanders auf der Leiste beginnt, blättert das Fenster und lässt den Wert, wie er ist.

Eine rechte Maustaste gibt es auf einem Tablet nicht: Halte einen Finger eine halbe Sekunde ruhig auf eine Form oder auf die leere Fläche, dann öffnet sich das Menü, das ein Rechtsklick öffnet, auf der leeren Fläche mit **Alles auswählen**. **Mehrere auswählen** im selben Menü ersetzt auf dem Tablet die Umschalttaste: Jedes Tippen auf einen Körper nimmt ihn dann zur Auswahl dazu oder wieder heraus, bis du auf die leere Fläche tippst oder [[Esc]] drückst; ein Finger auf der leeren Fläche dreht weiterhin die Ansicht. Die Griffe um eine gewählte Form lassen sich mit dem Finger auch ein Stück neben ihnen fassen.

### Der Ansichtswürfel

Der Würfel links oben zeigt, wohin du gerade schaust. Ein Klick auf eine seiner Seiten springt in die gerade Ansicht von oben, unten, vorn, hinten, links oder rechts. Ein Klick auf eine Ecke des Würfels schaut schräg von dieser Ecke auf das Modell, ein Klick nahe einer Kante von dieser Kante, also zwischen zwei Seiten hindurch; die Stelle färbt sich, sobald der Zeiger darüber steht. Die geraden Ansichten gehen auch mit den Zifferntasten [[1]] bis [[6]]. Hältst du dabei [[Umschalt]] gedrückt, zoomt die Ansicht zugleich auf die Auswahl, wie mit [[Umschalt]]+[[F]].

Ziehst du am Würfel, drehst du die Ansicht, genau wie beim Ziehen mit der rechten Maustaste. Ist nichts ausgewählt, drehen auch die Pfeiltasten die Ansicht: 15° pro Druck, 90° mit [[Umschalt]]. Sie drehen das Modell in ihre Richtung – [[→]] dreht seine Vorderseite nach rechts, [[↑]] kippt seine Vorderseite nach oben. Mit gehaltener [[Strg]]-Taste verschieben die Pfeile die Ansicht stattdessen über den Bildschirm: ein Zehntel des Bildes pro Druck, mit [[Umschalt]] dazu die Hälfte. Das Modell wandert in ihre Richtung. Ist etwas ausgewählt, klicke zuerst ins Leere; sonst verschieben die Pfeile die Auswahl. Auf einem Touchscreen geht das mit einem Finger, auch ohne {{ui:camera.touchRotate}} einzuschalten.

Ein Klick auf eine Seite des Würfels oder eine der Tasten [[1]] bis [[6]] hält die Ansicht außerdem auf dieser Seite fest, zum Ausrichten von Teilen: Die Seite erscheint flach, ohne Perspektive, und die Ansicht dreht sich nicht mehr; Verschieben und Zoomen gehen weiter. Ein Schloss an der Ecke des Würfels zeigt das an. [[Esc]], ein Klick auf das Schloss oder dieselbe Seite noch einmal führen zurück zur Ansicht, die du vorher hattest. {{ui:camera.home}}, eine Ecke oder Kante des Würfels, Ziehen am Würfel und die Pfeiltasten beenden es ebenfalls, ohne zurückzugehen.

### Die Ansichtsleiste

Am linken Rand liegt eine schmale Leiste. Alle ihre Knöpfe von oben nach unten auf einen Blick; der Knopf über der Tabelle druckt die Tabelle auf ein Blatt, das neben dem Rechner liegen kann, oder speichert sie als PDF:

{{print-table}}

| | Knopf | Was er tut | Taste |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | Die ganze Szene ins Bild | [[Pos1]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zoomt auf die Auswahl; ohne Auswahl die ganze Szene | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zoomt einen Schritt hinein | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zoomt einen Schritt heraus | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | Ein Finger dreht die Ansicht, auch auf einem Körper (nur auf Touchscreens) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Welche Griffe ein Finger erreicht: alle, Verschieben, Größe, Drehen oder keine (nur auf Touchscreens) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Flache Ansicht ohne Perspektive, oder zurück | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | Eine zweite Ansicht im eigenen Fenster |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Bildlaufleisten, die die Ansicht verschieben |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Blendet die Platte mit ihrem Gitter aus, um von unten zu schauen |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | Wie viel rund um das Modell gezeichnet wird: Notizen, Maße, Gitter und mehr | [[V]] gehalten zeigt alles |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Legt die Arbeitsebene auf eine Fläche | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | Eine Skizze aus dem Umriss einer angeklickten Fläche |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | Eine Skizze aus dem Umriss der Auswahl |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Dreht die Ansicht gerade auf die Arbeitsebene | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Blendet die Arbeitsebene auf einer Fläche aus (nur solange sie auf einer liegt) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Legt die Arbeitsebene zurück auf die Grundplatte (nur solange sie auf einer Fläche liegt) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Schneidet die Ansicht auf, um hineinzuschauen |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Misst zwischen Punkten und Kanten |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Legt einen Anschlagwinkel mit Maßstab an eine Ecke |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Misst einen Winkel zwischen Punkten oder Flächen, oder einer Linie gegen die Achsen |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Setzt eine Notiz an den Entwurf | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Zeigt oder verbirgt die Notizen und Bezugspunkte | [[Umschalt]]+[[N]] |

Manche Knöpfe stehen nur da, wo sie gehen: die beiden für Finger auf einem Touchscreen, die zweite Ansicht am Computer, und das Auge und der Pfeil der Arbeitsebene, solange sie auf einer Fläche liegt. Ist {{ui:workspace.measureBar}} an, stehen Maßband, Anschlagwinkel und Winkelmesser stattdessen in einer eigenen Leiste (die Schnittansicht wechselt erst dorthin, wenn die Ansichtsleiste ausgeblendet ist).

Genauer:

- {{ui:camera.home}} holt die ganze Szene wieder ins Bild. Die Taste dazu ist [[Pos1]]; [[F]] tut es auch, wenn nichts ausgewählt ist.
- {{ui:camera.focusSelection}} zoomt auf die Auswahl ([[F]] oder [[Umschalt]]+[[F]]); ist nichts ausgewählt, holt er wie [[F]] die ganze Szene ins Bild.
- {{ui:camera.zoomIn}} und {{ui:camera.zoomOut}} zoomen schrittweise, ebenso die Tasten [[+]] und [[−]].
- {{ui:camera.orthographic}} schaltet auf eine flache Ansicht um, in der parallele Kanten parallel bleiben. Das ist zum Messen und zum Ausrichten von Kanten oft angenehmer als die perspektivische Ansicht. Mit [[O]] wechselst du hin und her, ein zweiter Klick geht zurück.
- {{ui:camera.secondView}} öffnet eine zweite Ansicht des Entwurfs in einem eigenen Fenster, siehe unten. Ein zweiter Klick schließt es.
- {{ui:camera.showScrollbars}} blendet unten und am rechten Rand der Ansicht je eine Bildlaufleiste ein. Ziehst du den Balken, gleitet die Ansicht stufenlos mit; ein Klick auf einen Pfeil am Ende schiebt sie ein kleines Stück (gehalten läuft sie weiter), ein Klick neben den Balken fast um eine ganze Bildbreite. Dabei dreht sich nichts, und anders als die Pfeiltasten gehen die Leisten auch, während ein Teil ausgewählt ist - praktisch, wenn du nah an kleinen Details arbeitest. Ein zweiter Klick blendet sie aus; ob ein Entwurf mit ihnen öffnet, entscheidet {{ui:workspace.startWithScrollbars}} in den Einstellungen. Dieser Browser merkt sich den Schalter außerdem.
- {{ui:camera.hideWorkplane}} (das Auge über dem Gitter) blendet die Platte mit ihrem Gitter aus, damit du die Unterseite eines Entwurfs von unten ansehen kannst. Es ändert sich nur die Ansicht: Neue Formen landen weiter auf der Arbeitsebene. Ein zweiter Klick blendet sie wieder ein. Liegt eine Arbeitsebene auf einer Fläche, heißt er {{ui:camera.hideBuildPlate}} und blendet nur die Druckplatte aus: Die Arbeitsebene auf der Fläche bleibt, sie hat ihr eigenes Auge, {{ui:camera.hideFaceWorkplane}}. Es ist auch ein Befehl der Befehlssuche, also kann eine eigene Taste es umschalten.
- {{ui:camera.placeWorkplane}}, das Maßband und das Winkellineal sind eigene Werkzeuge, sie kommen weiter unten und im Kapitel [Messen und Notizen](chapter:messen-und-notizen) vor.

Über den kleinen Pfeil ganz oben in der Leiste kannst du sie ausblenden, wenn sie stört. Derselbe Knopf, gezogen, verschiebt die Leiste an eine beliebige Stelle im Editor, auch in einer Skizze; ein Doppelklick stellt sie zurück. Die 3D-Vorschau einer gedrehten Skizze verschiebst du ebenso an ihrer Titelzeile.

{{ui:workspace.viewBarButtons}} in den Einstellungen nimmt Knöpfe, die du nie brauchst, aus der Leiste: ein Haken für jeden Knopf, und {{ui:workspace.ribbonShowAll}} holt alle zurück. Die Tasten und die Befehlssuche führen weiter aus, was du herausgenommen hast.

Ist die Ansicht für die Leiste in einer Spalte nicht hoch genug, stellt sie sich zweispaltig, damit kein Knopf unter den unteren Rand rutscht. Größere Bedienelemente ({{ui:workspace.toolbarSize}}) brauchen mehr Höhe; ist {{ui:workspace.measureBar}} eingeschaltet, ist die Leiste drei Knöpfe kürzer und bleibt auch auf einer niedrigeren Ansicht einspaltig.

Ein Entwurf öffnet sich so, wie du ihn verlassen hast: Blickwinkel, Zoom und Ausschnitt der Ansicht bleiben mit ihm in diesem Browser erhalten, du machst also dort weiter, wo du aufgehört hast, auch nach „Home“ oder dem Schließen der Seite. Eine gespeicherte Datei (.lyl) nimmt die Ansicht mit, sie öffnet sich also auch anderswo darin. Die Ansicht gehört nicht zum Rückgängig-Verlauf.

Du kannst in jedem Entwurf außerdem vier eigene Ansichten festhalten. [[Umschalt]]+[[7]], [[Umschalt]]+[[8]], [[Umschalt]]+[[9]] oder [[Umschalt]]+[[0]] speichert die Ansicht genau so, wie sie ist - Blickwinkel, Ausschnitt, Zoom und flach oder perspektivisch - unter dieser Taste, und die Taste allein ([[7]], [[8]], [[9]] oder [[0]]) holt sie zurück. Eine Meldung oben links bestätigt das Speichern; speicherst du erneut unter derselben Taste, ersetzt das die Ansicht. Wie die Ansicht oben bleiben die gespeicherten Ansichten mit dem Entwurf in diesem Browser und reisen in einer gespeicherten Datei (.lyl) mit; zum Rückgängig-Verlauf gehören sie nicht.

### Detailgrad

{{ui:detail.title}} in der Ansichtsleiste öffnet einen Regler dafür, wie viel rund um dein Modell gezeichnet wird, von {{ui:detail.level5}} bis {{ui:detail.level1}}. {{ui:detail.level4}} lässt die Notizen und die Beschriftung der Platte weg, {{ui:detail.level3}} auch die Bezugspunkte, die Abstände beim Verschieben und zum Ursprung sowie die Höhe über der Platte, {{ui:detail.level2}} auch die Maße an der Auswahl, die Fanglinien und die Achsenpfeile und {{ui:detail.level1}} auch das Gitter. {{ui:detail.distances}} umfasst die Abstände beim Verschieben, zum Ursprung und die Höhe über der Platte, während {{ui:detail.dimensions}} die Maßfelder der Auswahl (Breite, Tiefe, Höhe) und die Winkel umfasst.

Unter dem Regler hat jedes davon einen eigenen Schalter; änderst du einen, heißt die Stufe {{ui:detail.own}}. {{ui:detail.handles}}, die Quadrate und Pfeile an der Auswahl, bleiben auf jeder Stufe, bis du sie hier ausschaltest. Was du in den Einstellungen ausschaltest, bleibt auf jeder Stufe aus. Gehaltenes [[V]] zeigt kurz alles, auch was [[Q]] und [[Umschalt+Q]] ausgeblendet haben. Ein Feld, das du dabei anklickst, bleibt nach dem Loslassen offen. Es ändert sich nur die Ansicht: Fangen und Messen gehen weiter, Messungen des Maßbands bleiben immer stehen, und weder der Entwurf noch ein Export ändert sich. Die Skizze hat ihren eigenen Regler, für Notizen, Kanten anderer Teile, Maße und Gitter, und dieser Browser merkt sich beide.

### Eine zweite Ansicht im eigenen Fenster

{{ui:camera.secondView}} öffnet ein Fenster, das denselben Entwurf durch eine eigene Kamera zeigt. So siehst du ihn von zwei Seiten zugleich - etwa von vorn, während du von oben arbeitest. Jede Änderung im Editor erscheint dort sofort; geändert wird der Entwurf nur im Hauptfenster, und auch die Griffe bleiben dort. Im zweiten Fenster drehen die Maus und der Ansichtswürfel dessen Ansicht wie hier, ebenso die Tasten: [[1]] bis [[6]], [[F]], [[Pos1]], [[O]], [[+]] und [[−]], die Pfeiltasten zum Drehen und [[Strg]] mit den Pfeilen zum Verschieben. [[F]] zoomt dort auf das, was im Editor ausgewählt ist. Auch die vier gespeicherten Ansichten des Entwurfs gelten dort: [[7]], [[8]], [[9]] und [[0]] holen sie zurück, und [[Umschalt]] mit einer dieser Tasten speichert die Ansicht dieses Fensters darunter - für beide Fenster. Seine eigene Ansichtsleiste hat {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} und {{ui:camera.hideWorkplane}}, und sie wirken nur auf dieses Fenster. Das Fenster öffnet sich dort, wo du es verlassen hast, in derselben Größe, und schließt sich mit dem Editor. Auf Handys und Tablets wird der Knopf nicht angezeigt.

## Ins Innere schauen: die Schnittansicht

{{ui:camera.sectionView}}, das Schnittwerkzeug unter den Knöpfen der Arbeitsebene, schneidet die Ansicht entlang einer Ebene auf. So prüfst du Wände, Hohlräume und Teile, die ineinandergreifen. Geschnitten wird nur die Ansicht: Entwurf, Dateien und jeder Export bleiben vollständig. Wo die Ebene durch einen Körper geht, ist der Schnitt in der etwas dunkleren Farbe des Körpers gefüllt, und eine Aussparung darin bleibt leer, so erkennst du Massives und Hohles; die gefüllte Fläche erscheint einen Moment, nachdem die Ebene stillsteht. Unter {{ui:camera.sectionCutFace}} wählst du, wie der Schnitt aussieht: {{ui:camera.sectionCutFaceHatch}}, die Vorgabe, schraffiert ihn wie eine Zeichnung, und ein Körper, der in einem anderen liegt, ist andersherum schraffiert, so heben sich die beiden ab; {{ui:camera.sectionCutFaceFill}} füllt ihn einfarbig; {{ui:camera.sectionCutFaceOpen}} lässt ihn offen, und du siehst in die Hülle des Körpers hinein. Die Wahl gilt für jeden Entwurf.

![Das Fenster der Schnittansicht neben einem Körper, der entlang der X-Achse aufgeschnitten ist: der Schnitt zeigt das Loch im Inneren.](shot:section-view)

- Wähle die Achse, quer zu der die Ebene steht: X (Breite), Y (Tiefe) oder Z (Höhe), wie bei den Positionsfeldern. Sie beginnt in der Mitte deines Entwurfs.
- {{ui:camera.sectionOrientation}} legt fest, wonach sich diese Achsen richten. {{ui:camera.sectionOrientationWorld}} nimmt die Achsen des Entwurfs. {{ui:camera.sectionOrientationWorkplane}} nimmt die der Arbeitsebene: Z schneidet dann parallel zu ihr, X und Y quer dazu, und die Lage zählt ab ihrem Ursprung. Liegt die Arbeitsebene auf einer schrägen Fläche, schneidest du so parallel zu dieser Fläche, und der Schnitt wandert mit, wenn du die Arbeitsebene umsetzt. {{ui:camera.sectionOrientationView}} stellt die Ebene zum Bildschirm: Sie nimmt weg, was vor ihr liegt, und mit dem Regler schiebst du sie in Blickrichtung tiefer in den Entwurf, etwa um an ein verdecktes Teil zu kommen und es anzuklicken. Drehst du danach die Ansicht, dreht sich der Schnitt mit; Zoomen und Verschieben der Ansicht lassen ihn, wo er ist. Schalte {{ui:camera.sectionFollowView}} aus, um den Schnitt festzuhalten und die Schnittfläche von der Seite anzusehen.
- {{ui:camera.sectionCoarse}} schiebt die Ebene über den ganzen Entwurf, {{ui:camera.sectionFine}} nur ein Stück um ihre aktuelle Stelle, für Zehntelmillimeter. Die Position kannst du auch eintippen.
- {{ui:camera.sectionTop}} und {{ui:camera.sectionBottom}} neben der Position legen die Ebene knapp unter die Oberkante oder über die Unterkante der Auswahl, ohne Auswahl des ganzen Entwurfs, etwa um genau an einem Rand zu messen. Bei X und Y und mit den Achsen der Ansicht heißen sie {{ui:camera.sectionMax}} und {{ui:camera.sectionMin}}.
- Der Knopf neben den Achsen zeigt die andere Seite des Schnitts, {{ui:camera.sectionReset}} setzt die Ebene zurück in die Mitte, {{ui:camera.sectionShowPlane}} blendet die blaue Ebene aus.
- Was der Schnitt freilegt, kannst du anklicken und auswählen, auch innere Wände.
- {{ui:camera.sectionWorkplane}} legt die Arbeitsebene auf den Schnitt. Sie liegt auf der Schnittebene und zeigt aus dem Körper heraus, der stehen bleibt, so wie bei der Fläche, die ein Schnitt hinterlässt. Wechselst du dann in die Skizze, beginnt sie genau dort, und der blasse Umriss zeigt die Kontur des Schnitts, an der du zeichnen und einrasten kannst. So skizzierst du etwa einen Deckel passend zum Innenraum, den du mit dem Schnitt freigelegt hast. Mit dem Knopf neben den Achsen wählst du, welche Seite stehen bleibt, und damit, in welche Richtung die Arbeitsebene zeigt. Die Arbeitsebene setzt du wie sonst auf die Grundplatte zurück.
- {{ui:camera.sectionSketch}} beginnt eine neue Skizze direkt auf dem Schnitt, in der die Umrisse des Schnitts schon als Linien liegen: Ein Loch kommt als echter Kreis, eine gerundete Ecke als Bogen. Ändere sie, lösche, was du nicht brauchst, zeichne weiter und stelle fertig: Der Körper wächst aus dem Schnitt zu der Seite, die weggeschnitten ist. So beginnt ein Teil, das an ein anderes passen muss, etwa ein Deckel, ein Einsatz oder eine Dichtung, mit dem Umriss genau dieses Teils. Welche Seite das ist, wählst du mit dem Knopf neben den Achsen. Wie beim SVG zählen nur sichtbare Körper, und Aussparungen sind schon abgezogen.
- {{ui:camera.sketchFromFace}}, der Knopf neben {{ui:camera.placeWorkplane}}, macht dasselbe mit einem Klick, ohne Schnittansicht: Klicke ihn an und dann eine ebene Fläche eines Teils. Auf dieser Fläche beginnt eine neue Skizze mit ihrem Umriss und jedem Loch darin, die Löcher als echte Kreise; nur das angeklickte Teil zählt. Stellst du sie fertig, wächst der Körper aus der Fläche heraus. So beginnt eine Platte oder ein Deckel, der zu den Schraubenlöchern eines anderen Teils passen muss, bei genau diesen Löchern. [[Esc]] oder ein zweiter Klick auf den Knopf bricht ab. Zur Fläche gehört, was über Kanten zusammenhängt: Was sonst in derselben Ebene liegt, etwa eine zweite Fläche, die sie nur an einer Ecke berührt, oder ein Schnitt, den die Ebene weiter innen durch das Teil legen würde, bleibt draußen.
- {{ui:camera.sketchFromOutline}}, daneben, nimmt ganze Objekte statt einer Fläche: Wähle eines oder mehrere aus und klicke darauf. Ihr Umriss, gerade auf die Arbeitsebene gesehen, wird eine neue Skizze auf der Arbeitsebene, mit den Löchern, die ganz durchgehen. Liegt die Arbeitsebene auf der Platte, ist das der Umriss von oben; für die Ansicht von der Seite lege die Arbeitsebene vorher auf eine Seitenfläche. Ausgeblendete Objekte bleiben draußen, und ein ausgewähltes Loch schneidet die anderen wie beim Export.
- {{ui:camera.sectionMeasure}} misst direkt auf dem Schnitt: Der Umriss erscheint blau, und zwei Klicks darauf ergeben den Abstand, dazu seine Anteile entlang der beiden Achsen der Ebene. Beide Punkte rasten am Umriss ein, an Ecken bevorzugt. Liegt der zweite Klick irgendwo an der gegenüberliegenden Wand, rastet er im rechten Winkel zum ersten Punkt ein – so liest du Wandstärken, Spalte und Spiel ab, ohne genau zielen zu müssen. Ein dritter Klick beginnt die nächste Messung, [[Esc]] beendet das Messen. Dabei verschwinden auch die Punkte und kommen beim nächsten Mal nicht wieder; der Knopf mit dem Papierkorb neben der Zahl löscht die Punkte, ohne das Messen zu beenden. Verschiebst du die Ebene, verschwindet die Messung. Auf einem runden Umriss, etwa dem Schnitt durch einen Zylinder oder ein Loch, markiert ein kleines Kreuz die Mitte, und die Mitte rastet ebenfalls ein. Klicke einen Punkt auf dem Kreis an und gehe dann in die Nähe des gegenüberliegenden Punkts: Der zweite Klick landet genau gegenüber der Mitte, und die Zahl trägt ein Ø, es ist der Durchmesser. Von der Mitte zu einem Punkt auf dem Kreis erhältst du R, den Radius. Liegt der erste Punkt auf einem Kreis, zeigt ein gestrichelter Ring den Gegenpunkt, und er rastet schon aus etwas größerer Entfernung ein.
- {{ui:camera.sectionExportSvg}} speichert die Umrisse auf der Schnittebene als SVG im Maßstab 1:1, für Laser, Plotter, Schablonen oder Dichtungen. Ein X-Schnitt ist von rechts gesehen, ein Y-Schnitt von vorn, ein Z-Schnitt von oben. Wie beim Export kommen nur sichtbare Körper hinein, Aussparungen sind schon abgezogen, und Körper gleicher Farbe sind zu einem Umriss vereinigt. Jede Farbe bleibt ein eigener Pfad ohne Füllung, so dass eine Lasersoftware sie als Ebenen trennt.

Das Fenster hängt an seinem Knopf. Verdeckt es etwas, ziehst du es an seiner Titelleiste frei über die Arbeitsfläche; dort öffnet es sich auch beim nächsten Mal. Ein Doppelklick auf die Titelleiste oder das Ablegen am Knopf bringt es zurück.

Das X und [[Esc]] schließen das Werkzeugfenster; läuft gerade eine Messung, beendet [[Esc]] zuerst sie. Der Schnitt bleibt, bis du ihn mit {{ui:camera.sectionActive}} ausschaltest, bei offenem Fenster seinen Knopf in der Leiste anklickst oder zur Entwurfsübersicht zurückgehst. Solange er an ist, ist der Knopf hervorgehoben. Was du dann auf der weggeschnittenen Seite ablegst, siehst du erst, wenn du den Schnitt ausschaltest. Ein Tablet hat kein [[Esc]], deshalb hat das Werkzeugfenster dort zwei Knöpfe mehr: {{ui:camera.sectionBack}} beendet die Messung, falls eine läuft, und schließt sonst das Fenster, {{ui:camera.sectionConfirm}} schließt das Fenster in einem Schritt. Ein Computer zeigt sie nicht.

## Die Arbeitsebene

Neue Formen richten sich nach der Arbeitsebene. Anfangs ist das die Grundplatte mit dem Gitter. Du kannst sie aber auf jede Fläche legen, um etwas seitlich oder auf eine schräge Fläche zu setzen.

1. Drücke [[W]] oder klicke auf {{ui:camera.placeWorkplane}}.
2. Fahre mit der Maus über eine Fläche eines Körpers. Sie wird hervorgehoben.
3. Ein Klick legt die Arbeitsebene dorthin. Alles, was du jetzt hinzufügst, sitzt auf dieser Fläche.

Klickst du dabei auf die freie Platte, ist die Arbeitsebene wieder die normale: die ganze Platte mit ihrem Raster, der Ursprung in der Mitte. Hältst du beim Klicken [[Alt]] gedrückt, liegt die Arbeitsebene flach an der Stelle, auf die du geklickt hast, am Raster eingerastet. Neue Formen und eine fertige Skizze, auch ein Drehkörper, entstehen dann dort statt in der Mitte der Platte. Solange die Arbeitsebene so flach auf der Platte liegt, zeigt die Grundplatte nur noch ihren Rand: Zwei Gitter in derselben Ebene würden ein flimmerndes Muster ergeben.

Auf einer Fläche rastet der Ursprung der Arbeitsebene sonst am Raster ein. Klickst du nahe an eine Ecke der Fläche, sitzt er genau auf dieser Ecke. Nahe an einer Kante liegt er auf der Kante, und das Raster richtet sich nach ihr aus; so wählst du den Winkel des Rasters bewusst. Ohne Ecke oder Kante läuft das Raster auf einer liegenden Fläche parallel zum Körper, bei einem gedrehten Quader also mit ihm gedreht.

Beim Ablegen holt ein Klick neben die Platte oder [[Esc]] die Arbeitsebene zurück auf die Grundplatte. Schneller geht es mit {{ui:camera.resetWorkplane}}: Der Knopf mit dem Pfeil nach unten steht in der Ansichtsleiste unter dem Auge, solange die Ebene auf einer Fläche liegt. Mit [[Umschalt]]+[[W]] legst du sie direkt auf die Oberseite des ausgewählten Körpers. [[Alt]]+[[W]] legt sie jederzeit zurück auf die Grundplatte, ob etwas ausgewählt ist oder nicht. Hältst du beim Klicken [[Umschalt]] gedrückt, zeigt die Ebene in die andere Richtung.

Solange die Arbeitsebene auf einer Fläche liegt, erscheint neben {{ui:camera.placeWorkplane}} ein Auge. Es blendet die Ebene aus, ohne sie aufzuheben, damit du freie Sicht auf den Entwurf hast: Neue Formen landen weiter auf dieser Fläche, und gedreht wird weiter um sie. Ein Klick auf das Auge blendet sie wieder ein, ebenso das Setzen einer neuen Arbeitsebene. Die Größengriffe eines Quaders folgen auch einer Arbeitsebene, die auf einer seiner Seiten steht: Die Eck- und Kantengriffe liegen auf dieser Fläche, und jeder ändert die eigene Breite, Länge oder Höhe des Quaders, die an ihm entlangläuft. Der Griff in der Mitte der Fläche ändert das Maß quer dazu.

Um gerade auf die Arbeitsebene zu schauen, drücke [[P]] oder klicke in der Ansichtsleiste neben {{ui:camera.placeWorkplane}} auf {{ui:camera.lookOntoWorkplane}}. Die Ansicht dreht sich, bis du die Ebene von vorn siehst, von der Seite, zu der neue Formen wachsen, mit ihrem Ursprung in der Mitte. Auf der Grundplatte ist das die Ansicht von oben.

## Druckplatten

Passt ein Entwurf nicht auf eine Platte, etwa eine Dose mit Deckel und Einsätzen, bekommt er mehrere Druckplatten. Klicke {{ui:editor.tool.buildPlates}} in der Gruppe {{ui:editor.group.arrange}} oder wähle {{ui:plates.moveTo}} im Menü eines Rechtsklicks auf einen Körper. Am unteren Rand der Ansicht erscheint eine Leiste mit einem Knopf je Platte; die Zahl darauf sagt, wie viele Körper auf der Platte stehen.

![Zwei Druckplatten nebeneinander, auf jeder ein Körper.](shot:build-plates)

- Jede Platte ist so groß wie die Arbeitsfläche, die Platten liegen rechts neben der ersten, 20 mm auseinander. Ein Körper gehört zu der Platte, auf der die Mitte seiner Grundfläche steht; zieht man ihn hinüber, steht er auf der anderen Platte. Ein Entwurf hat bis zu 12 Platten.
- Ein Klick auf eine Platte in der Leiste zeigt sie, und neue Formen, importierte Dateien und eingefügte Teile landen dann auf ihr. {{ui:plates.showAll}} zeigt alle. Ein Doppelklick auf eine Platte oder {{ui:plates.rename}} gibt ihr einen Namen wie „Deckel“, der auf der Platte steht. Ein Doppelklick auf eine andere Platte in der 3D-Ansicht oder {{ui:contextMenu.centreView}} macht sie zur aktiven Platte.
- {{ui:plates.selectBodies}}, der Knopf hinter {{ui:plates.remove}}, wählt jeden sichtbaren Körper auf der aktiven Platte aus. So kommt eine ganze Platte in einen anderen Entwurf: auswählen, mit [[Strg]]+[[C]] kopieren oder mit [[Strg]]+[[X]] herausnehmen, den anderen Entwurf öffnen, die Platte anklicken, auf die sie soll, und [[Strg]]+[[V]] drücken. Die Teile landen auf dieser Platte, so angeordnet wie vorher. Mit [[Entf]] leerst du die Platte stattdessen.
- Auch eine neue Skizze auf der Platte beginnt auf der aktiven Platte: Die Skizzenfläche zeigt diese Platte mit den Körpern darauf, und der fertige Körper steht dort.
- {{ui:plates.moveLeft}} und {{ui:plates.moveRight}} ändern die Reihenfolge, die Körper wandern mit ihrer Platte. {{ui:plates.remove}} nimmt die aktive Platte weg; ihre Körper kommen an derselben Stelle auf die erste Platte. Die nächste Platte wird aktiv und die Ansicht dreht sich zu ihr.
- {{ui:plates.arrange}} legt die ausgewählten Körper, oder alle, Reihe für Reihe auf die Platten, die größten zuerst, 5 mm auseinander, und fügt Platten hinzu, solange sie gebraucht werden. Ein Körper, der größer als eine Platte ist, bleibt stehen.
  Eine Auswahl beginnt auf der Platte, auf der sie steht, oder auf der aktiven Platte, wenn sie über mehrere verteilt ist, und geht auf den folgenden Platten weiter, nie zurück auf frühere; was dort keinen Platz findet, bleibt stehen.
- {{ui:plates.perRow}}, die Liste daneben, legt fest, wie viele Platten in einer Reihe stehen: Acht Platten können in zwei Reihen zu vier stehen. Die nächste Reihe liegt davor, und die Körper wandern mit ihrer Platte; Rückgängig stellt Reihen und Körper gemeinsam wieder her.
- {{ui:plates.export}} schreibt die aktive Platte mit einem Klick als 3MF, unter dem Namen der Platte und egal, was ausgewählt ist. [[Umschalt]] und ein Klick öffnet das Exportfenster mit dieser Platte, für ein anderes Format.
- Mit gewähltem Drucker wird jeder Körper gegen seine eigene Platte geprüft, und die Bauhöhe zählt ab dem tiefsten Körper dieser Platte. Eine Platte mit einem Körper, der nicht passt, zeigt ihre Zahl rot.
- In den Eigenschaften zählen X und Y ab der Mitte der eigenen Platte des Körpers.

Das Exportfenster bietet dann {{ui:export.plates}}: alle Platten in einer Datei, nebeneinander wie im Entwurf; je Platte eine Datei, zusammen in einer ZIP (STL, 3MF und OBJ); oder eine einzelne Platte, an die Stelle der ersten gesetzt. Ein Slicer öffnet jede Datei als eine Platte; wer die Platten nacheinander druckt, nimmt also die Dateien je Platte. In OrcaSlicer legt „Anordnen“ in einer 3MF-Datei mit allen Platten Körper, die nicht zusammen auf eine Platte passen, auf je eine eigene Platte. Körper zwischen Platten verschieben und verteilen sowie Platten umsortieren und entfernen lässt sich rückgängig machen; eine leere Platte hinzufügen und Platten benennen wird mit dem Entwurf gespeichert, ohne eigenen Rückgängig-Schritt.

## Gitter und Raster

Das Gitter zeigt die Größe der Platte. Unten rechts steht das **Raster**: Verschieben und Skalieren rasten in Schritten dieser Größe ein, zum Beispiel 1 mm. Für Feinarbeit stellst du es kleiner, für grobes Anordnen größer. {{ui:editor.tool.snapToGrid}} im Menüband rückt die ausgewählten Formen nachträglich auf das nächste Rasterkreuz. Beim Verschieben rasten Formen außerdem an anderen Formen ein, siehe [Auswählen und Anordnen](chapter:auswaehlen-und-anordnen). Ohne Maus: [[Alt]]+[[1]] bis [[Alt]]+[[0]] wählen den Eintrag mit dieser Nummer im Menü ([[Alt]]+[[1]] schaltet das Einrasten aus), [[,]] und [[.]] machen den Schritt eine Stufe feiner oder gröber. Das geht auch in einer Skizze.
Ein kurzer Klick mit der mittleren Maustaste, ohne die Maus zu bewegen, öffnet das Rastermenü direkt am Mauszeiger, auch in einer Skizze; Ziehen mit gedrückter mittlerer Taste verschiebt die Ansicht wie bisher. Im 3D-Editor hat seine Titelzeile auch den Schalter mm / in: Du wechselst zwischen Millimetern und Zoll, ohne dass es sich schließt.

> **Tipp:** Dreh die Ansicht nicht mehr, wenn du Teile genau aneinander setzt. Wechsle mit den Zifferntasten in die gerade Ansicht von oben oder von vorn und schalte mit [[O]] auf die flache Darstellung um. So erkennst du sofort, ob zwei Kanten wirklich bündig sind.

### Das Einstellungsfenster

Das Zahnrad in der Titelzeile ({{ui:editor.workspaceSettings}}) öffnet die Einstellungen. Links liegen neun Bereiche: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} und {{ui:backups.settingsTitle}}. Eine Änderung gilt sofort. {{ui:workspace.makeDefault}} unten sichert die aktuellen Einstellungen als Vorgabe, sodass ein neues Design mit ihnen beginnt. Eine geöffnete Datei bringt ihre eigenen Einstellungen mit; {{ui:workspace.useMyDefault}} daneben legt deine gesicherten Farben, das Raster, Genauigkeit, Einrastraster und das Übrige auf den offenen Entwurf und lässt Einheiten und Maßstab unberührt (Genauigkeit und Einrastraster kommen bei gleichen Einheiten mit). Steht in deiner Vorgabe ein Drucker, kommt er mit seiner Plattengröße mit; sonst behält der Entwurf seine Platte und seinen Drucker. {{ui:workspace.close}} oben rechts schließt das Fenster. Dieser Teil geht die Einstellungen eine nach der anderen durch. Auf der Startseite öffnet {{ui:dashboard.settings}} oben dasselbe Fenster ohne Entwurf: Dort geht jede Änderung gleich in deine Vorgabe für neue Entwürfe, und die Knöpfe, die Einstellungen zwischen einem Entwurf und der Vorgabe hin und her tragen, fehlen. Die Bereiche, die zu diesem Browser gehören, etwa {{ui:backups.settingsTitle}}, sind in beiden gleich.

{{ui:profiles.title}} darüber merken sich mehrere Sätze von Einstellungen, zum Beispiel einen je Drucker. {{ui:profiles.save}} speichert die Einstellungen des Fensters unter einem Namen, bis zu zwölf in diesem Browser; {{ui:profiles.apply}} legt sie wie {{ui:workspace.useMyDefault}} auf den offenen Entwurf, samt Drucker mit seiner Platte und Fangschritt. Die Einstellungsdatei nimmt sie mit.

{{ui:workspace.exportSettings}} daneben speichert die Einstellungen des Fensters in einer Datei (layerling-settings-<Datum>.json): die Farben, das Raster, die Schatten, die Kamera und die Formvorgaben, dazu das Design, die Größe der Symbolleiste, die Ecke des Ansichtswürfels, die Formfarben und das Spiel jedes Druckers. Auf einem anderen Rechner oder nach einem Datenverlust des Browsers liest {{ui:workspace.importSettings}} die Datei wieder ein: Sie wird deine Vorgabe für neue Entwürfe und kommt wie bei {{ui:workspace.useMyDefault}} auf den offenen Entwurf. Deine eigenen Tasten aus den Tastenkürzeln wandern mit.

{{ui:workspace.search}} über den Bereichen findet eine Einstellung, ohne dass du ihren Bereich kennst. Tippe **Zoom**, und rechts stehen alle Einstellungen, die damit zu tun haben, aus allen Bereichen untereinander. Du kannst sie dort gleich ändern. Gesucht wird in Beschriftungen, Hinweisen und den Auswahlmöglichkeiten der Menüs, und auch gängige andere Wörter führen zum Ziel (Mausrad, Dunkelmodus). Die Zahl neben einem Bereich sagt, wie viele Einstellungen dort gefunden wurden; ein Klick auf den Bereich öffnet ihn ganz, die Treffer sind markiert. [[Esc]] oder das Kreuz leert die Suche.

### Darstellung: Thema und Ansichtswürfel

{{ui:workspace.theme}} legt das Farbschema des ganzen Programms fest: {{ui:workspace.themeSystem}} folgt deinem Rechner, dazu kommen {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} und {{ui:workspace.themeGraphite}}. Du kannst es auch oben rechts im Editor ändern.

![Der Editor im Farbschema Silber: neutral graue Flächen und ein heller Arbeitsbereich.](shot:editor-silver)

{{ui:workspace.shapeColors}} zeigt auf den Bildern der Formenbibliothek die Farbe, in der eine neue Form beginnt (die Farbe ihrer Art oder die, die du mit {{ui:inspector.saveDefaults}} gespeichert hast). Schalte es aus, wenn dir graue Bilder lieber sind; dein Browser merkt sich die Wahl.

{{ui:workspace.viewCubePosition}} stellt den Ansichtswürfel in eine andere Ecke der Arbeitsfläche: {{ui:workspace.viewCubePositionTopLeft}} (wie bisher), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} oder {{ui:workspace.viewCubePositionBottomRight}}. In jeder Ecke außer oben links rückt die Ansichtsleiste nach oben an den Platz, den der Würfel frei gemacht hat. Unten rechts steht der Würfel knapp über der Auswahl {{ui:inspector.snapGrid}}. Solange rechts die Eigenschaften einer Form offen sind, weicht ein Würfel auf der rechten Seite links daneben aus. Die Ecke merkt sich dieser Browser, sie gilt für jedes Design. In einem schmalen Fenster, etwa auf dem Handy, ist die Einstellung ausgeblendet und der Würfel bleibt oben links.

### Menüband: Größe und Knöpfe

{{ui:workspace.toolbarSize}} macht die Knöpfe des Menübands, sein Formenmenü, die Ansichtsleiste links und die Eigenschaften rechts kleiner oder größer: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (wie bisher) oder {{ui:workspace.toolbarSizeLarge}}. Klein lässt auf einem Laptop mehr Platz für die Arbeitsebene, groß trifft sich leichter auf einem großen Bildschirm oder mit dem Finger. Mit großen Knöpfen gehen die Gruppen des Menübands in eine zweite Zeile, wenn das Fenster für sie zu schmal ist. Die Größe steht im Reiter {{ui:workspace.ribbon}} der Einstellungen; sie merkt sich dieser Browser, und sie gilt für jedes Design.

{{ui:workspace.ribbonButtons}} nimmt Gruppen und Knöpfe, die du nie brauchst, aus dem Menüband. Ein Klick auf eine Gruppe öffnet ihre Liste: {{ui:workspace.ribbonGroupShown}} nimmt die ganze Gruppe heraus, das Häkchen neben einem Knopf nur diesen Knopf. {{ui:workspace.ribbonShowAll}} holt alles zurück. Eine Gruppe ohne Knopf verschwindet, und die anderen rücken auf, so passt mehr vom Menüband in eine Zeile.

![Die Seite Menüband in den Arbeitsbereich-Einstellungen mit der Liste der Gruppen und Knöpfe, die sich aus dem Menüband nehmen lassen.](shot:settings-ribbon)

Was du herausnimmst, fehlt nur im Menüband: Die Befehlssuche ([[Strg]]+[[K]]) findet es weiter, und seine Taste führt es weiter aus. Die Pfeile neben einer Gruppe schieben sie in der Liste nach oben oder unten und damit im Menüband nach links oder rechts; {{ui:workspace.ribbonResetOrder}} stellt die Reihenfolge von Anfang an wieder her. Die Pfeile neben einem Knopf verschieben ihn ebenso innerhalb seiner Gruppe. Die Hilfe bleibt immer. Die Gruppe Formen lässt sich wie jede andere verschieben und herausnehmen; ihr Fenster öffnet sich dann weiter über die Befehlssuche. Die Wahl merkt sich dieser Browser, und sie geht mit in die Datei von {{ui:workspace.exportSettings}}. Sie gilt für den 3D-Editor; die Skizze hat eine eigene Leiste. Dort stehen {{ui:editor.group.clipboard}} und {{ui:editor.group.history}} vorne, solange sie in der 3D-Leiste vor {{ui:editor.group.shapes}} stehen; hinter {{ui:editor.group.shapes}} verschoben, bleiben sie hinter {{ui:sketch.group.select}}.

{{ui:workspace.ribbonFold}}, unter {{ui:workspace.ribbonGroupShown}} in der Liste einer Gruppe, legt fest, was die Gruppe tut, wenn das Fenster nicht für alle Platz hat. {{ui:workspace.ribbonFoldAuto}} ist die Vorgabe: Die am wenigsten genutzten Gruppen klappen zuerst ein. {{ui:workspace.ribbonFoldAlways}} hält die Gruppe auch im breiten Fenster in ihrem einen Knopf, so braucht sie wenig Platz und ist trotzdem zur Hand. {{ui:workspace.ribbonFoldKeep}} lässt sie erst nach allen anderen einklappen. {{ui:workspace.ribbonResetOrder}} setzt auch diese Wahl zurück. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} und {{ui:editor.section.surface}} sind vier eigene Gruppen: Jede lässt sich für sich verschieben, einklappen und herausnehmen. {{ui:workspace.ribbonFoldAll}} oben in der Liste klappt alle Gruppen auf einmal ein, sodass das Menüband kurz bleibt und jede Gruppe sich unter der Maus öffnet; {{ui:workspace.ribbonUnfoldAll}} nimmt das zurück.

{{ui:favorites.title}} sammelt die Werkzeuge, die du am meisten brauchst, aus allen Gruppen an einer Stelle. Klicke mit der rechten Maustaste auf einen Knopf des Menübands oder eine Form der Bibliothek und wähle {{ui:favorites.add}}; auf dem Tablet hältst du ihn dafür einen Moment gedrückt. Der Stern neben einem Knopf in der Liste oben tut dasselbe. Die Favoriten stehen als eigene Gruppe neben {{ui:editor.group.file}}. Ziehst du ihren Namen nach unten in die Ansicht, schweben sie als Leiste über der Ansicht, wie die Messleiste: Ihr erster Knopf klappt sie ein, Ziehen an diesem Knopf verschiebt sie, und über dem Menüband losgelassen geht sie wieder dorthin. Der Griff unten rechts legt fest, wie viele Knöpfe nebeneinander stehen, von einer Spalte bis zu einer Zeile. Ziehe einen Favoriten auf einen anderen, um die Reihenfolge zu ändern (auf dem Tablet hältst du ihn einen Moment gedrückt und verschiebst ihn dann), oder klicke ihn mit der rechten Maustaste an. Ein Favorit bleibt, auch wenn du seinen Knopf aus seiner eigenen Gruppe nimmst. Alles bleibt in diesem Browser und kommt in die Datei von {{ui:workspace.exportSettings}}.

### Darstellung: Schnellmodus

{{ui:workspace.fastMode}} ist für langsamere Rechner. Er schaltet Schatten, Kantenlinien an allen Körpern und das Nachlaufen der Kamera aus und zeichnet die Ansicht nur in Bildschirmauflösung. Deine eigenen Einstellungen bleiben für später erhalten, und die Schalter, die er überstimmt, zeigen {{ui:workspace.offInFastMode}}, solange er an ist. Was sonst auf einem langsamen Rechner hilft, steht unten unter „Wenn sich layerling langsam anfühlt“.

### Darstellung: Farben des Arbeitsbereichs und der Skizze

Die Farben des Arbeitsbereichs stellst du unter {{ui:workspace.appearance}} ein: {{ui:workspace.backgroundColor}} und {{ui:workspace.surfaceColor}} für das helle Thema (die dunklen Themen behalten ihre eigenen), die Rasterfarbe liegt unter {{ui:workspace.workplane}}. Jede Farbe ist ein Knopf, der die Farbe zeigt. Ein Klick öffnet ein kleines Fenster mit dem Farbfeld, einer Reihe fertiger Farben, einem Feld für den Hex-Wert und einem Pfeil, der die Farbe auf den Start von layerling zurückstellt. [[Enter]] übernimmt einen eingetippten Hex-Wert, ein Klick außerhalb des Fensters ebenso.

Die Skizzenansicht hat eigene Farben: {{ui:workspace.sketchBackground}} für das Fenster rund um die Fläche, {{ui:workspace.sketchPlateColor}} für die Fläche unter dem Raster und {{ui:workspace.sketchGridColor}}, alle für das helle Thema. {{ui:workspace.sketchGridMajorColor}} gibt den dunkleren Rasterlinien der Skizze eine eigene Farbe; ohne sie werden sie aus der Rasterfarbe gezeichnet. {{ui:workspace.sketchMatch}} übernimmt die Farben des Arbeitsbereichs mit einem Klick, auch die der dunkleren Linien. Das Einstellungsfenster öffnet sich auch beim Zeichnen einer Skizze, dort siehst du die neuen Farben sofort.

{{ui:workspace.classicLook}} stellt den Arbeitsbereich so ein, wie Tinkercad ihn zeigt: weißer Hintergrund, hellblaues Raster im Millimeterabstand mit einer kräftigen Linie jeden Zentimeter, schwarze Kantenlinien, Licht von oben mit weichen Schatten. Danach lässt sich jeder Wert weiter einzeln ändern. Alle starten so, wie layerling immer aussah, und was passt, hängt auch von deinem Monitor ab.

![Die Einstellungen unter Darstellung: Hintergrund- und Arbeitsebenenfarbe für das helle Thema und der Schalter für Kantenlinien an allen Körpern.](shot:settings-appearance)

![Der Editor im dunklen Farbschema. Das Farbschema stellst du oben rechts ein: System, Hell, Silber, Dunkel oder Graphit.](shot:editor-dark)

### Darstellung: Achsenpfeile und Kantenlinien

{{ui:workspace.showAxes}} (zunächst an) zeichnet am vorderen linken Eck der Platte drei Pfeile: **X** in Rot nach rechts, **Y** in Grün nach hinten und **Z** in Blau nach oben, so wie die Positionsfelder zählen. Das ist die Rechte-Hand-Regel, die auch Tinkercad, CAD-Programme und die Slicer nutzen. Liegt die Arbeitsebene auf einer Fläche, wandern sie mit. Hier schaltest du sie aus, wenn sie stören. Solange die Pfeile an sind, trägt auch das Mittelkreuz des Rasters ihre Farben: die Linie entlang X rot, die entlang Y grün. So siehst du auch an einem kleinen Teil sofort, wohin welche Achse läuft. Auch in der Skizze bekommen die beiden Nulllinien diese Farben.

{{ui:workspace.edgeLines}} zeichnet an jedem Körper eine Umrisslinie in der Farbe von {{ui:workspace.edgeColor}} (zunächst Schwarz, wie bei Tinkercad): Das hilft, wenn dunkle Farben ineinander verschwimmen. Es ist zunächst aus, und sehr große importierte Netze bleiben ausgenommen.

![Drei dunkle Körper mit eingeschalteten Kantenlinien: Die Umrisse halten sie auseinander.](shot:edge-lines)

{{ui:workspace.strongHoles}} zeichnet Löcher in dunklerem Grau, weniger durchsichtig und mit einer dunklen Linie drumherum. Das hilft, wenn ein Loch zwischen durchsichtigen Körpern schwer zu finden ist. Anders als die Kantenlinien bleibt es auch im Schnellmodus an.

{{ui:workspace.holeOpacity}} darunter legt fest, wie dicht Löcher gezeichnet werden, von 10 bis 90 Prozent. Weniger zeigt besser, wo ein Loch einen Körper berührt. Anfangs steht der Regler auf automatisch: 52 Prozent, mit {{ui:workspace.strongHoles}} 72; ein Doppelklick auf den Regler stellt das wieder her.

{{ui:workspace.flushFlicker}} schaltet die Tiefenverschiebung ab, die bündige Flächen von Löchern, gewählten und ungewählten Körpern sonst ruhig hält. Eingeschaltet flackern bündige Flächen wie in Tinkercad — praktisch, wenn du das Flackern als schnellen Hinweis darauf nutzt, dass zwei Flächen in derselben Ebene liegen. Standardmäßig ist der Schalter aus.

### Darstellung: Licht und Schatten

{{ui:workspace.showShadows}} schaltet die Schlagschatten ein und aus. Zwei Regler bestimmen, wie die Körper beleuchtet sind. {{ui:workspace.shadowStrength}} sagt, wie dunkel die Schlagschatten sind, und {{ui:workspace.shadeContrast}} schiebt Licht vom gleichmäßigen Umgebungslicht zum Hauptlicht: Richtung „kräftig“ werden die Schattenseiten dunkler und die Schatten besser sichtbar, Richtung „weich“ wird alles flacher. Am oberen Ende wird der Kontrast sehr kräftig, sodass Schattenseiten und Schatten richtig dunkel werden. {{ui:workspace.shadowSoftness}} macht die Ränder der Schatten weich statt scharf. {{ui:workspace.lightAzimuth}} dreht das Hauptlicht um die Platte (0° von vorn, 90° von rechts), und {{ui:workspace.lightElevation}} hebt es an, bei 90° steht es wie bei Tinkercad senkrecht über der Platte, und die Schatten fallen genau unter die Körper. {{ui:workspace.softLighting}} holt das meiste Licht aus deiner Blickrichtung, es dreht mit der Ansicht: Keine Fläche bleibt dunkel, und eine nach oben gerichtete Fläche einer dunklen Farbe wird nicht mehr weiß überstrahlt. Das Hauptlicht bleibt schwach für die Schatten, und der Kontrastregler wirkt weiter. Zeigt sich bei tief stehendem Licht doch noch ein heller Fleck, hebe {{ui:workspace.lightElevation}} auf 90°: Dann sieht es aus wie bei Tinkercad. {{ui:workspace.lightReset}} stellt alles zurück.

### Darstellung: Maße auf der Arbeitsebene

{{ui:workspace.showMoveDimensions}} zeigt beim Verschieben mit der Maus oder den Pfeiltasten, um wie viel du dich bewegst, {{ui:workspace.showOriginDimensions}} die Abstände der Auswahl zum Nullpunkt der Platte, auch bei mehreren markierten Körpern. Mit {{ui:workspace.dimensionsAlwaysVisible}} bleiben diese Maße – ebenso die Höhe über der Platte, wenn ein Körper nicht darauf steht – dauerhaft sichtbar und nicht nur, solange du ziehst. Ist ein gedrehter Körper ausgewählt, stehen seine Winkel unter ihm auf der Arbeitsebene; {{ui:workspace.showRotationAngles}} schaltet das aus. Mehr unter [Messen und Notizen](chapter:messen-und-notizen).

### Bedienung: Auswählen und Verschieben

{{ui:workspace.selectBeforeMoving}}: Ein Körper muss dann zuerst ausgewählt werden, und erst das nächste Ziehen verschiebt ihn. Das hilft, wenn Kinder oder hastige Hände Körper anfassen, und auf einem Touchscreen.

{{ui:workspace.frameByDirection}}: Ein nach rechts gezogener Rahmen nimmt nur, was ganz in ihm liegt, ein nach links gezogener alles, was er berührt (gestrichelt gezeichnet), wie in SketchUp.

{{ui:workspace.doubleClickOpensSketch}} bestimmt, ob ein Doppelklick auf eine extrudierte Skizze die Skizze wieder öffnet, wie in Tinkercad, und {{ui:workspace.doubleClickOpensGroup}}, ob ein Doppelklick auf eine Gruppe oder ein Bündel sie zum Bearbeiten öffnet. {{ui:workspace.doubleClickCentersView}} bestimmt, ob ein Doppelklick auf eine leere Stelle der Arbeitsebene die Ansicht dorthin verschiebt.

{{ui:workspace.objectSnap}} lässt die Kanten und die Mitte einer Form beim Ziehen an anderen Formen einrasten; das Rastermenü unten rechts hat denselben Schalter. {{ui:workspace.cruise}} lässt eine neue Form am Mauszeiger hängen und auf der Fläche darunter landen, wie Cruise in Tinkercad; ausgeschaltet erscheint eine neue Form in der Mitte der Platte. Mehr unter [Auswählen und Anordnen](chapter:auswaehlen-und-anordnen).
{{ui:workspace.snapHighlight}} (im Rastermenü: {{ui:inspector.snapHighlight}}) lässt beim Ziehen oder Größenändern auf jeder Linie, an der eine Form einrastet, eine dünne, durchsichtige Scheibe stehen, kräftiger dort, wo eine ganze Fläche fluchtet. Es ist aus, bis du es einschaltest.

### Bedienung: Maus und Kamera

{{ui:workspace.zoomSpeed}} ist ein Regler von langsam bis schnell: wie schnell Rad und Trackpad zoomen; die Zoomknöpfe und -tasten behalten ihre eigenen kleinen Schritte. {{ui:workspace.panSpeed}} ist ebenfalls ein Regler von langsam bis schnell: wie schnell die Ansicht beim Verschieben der Maus folgt; in der Mitte bleibt der gegriffene Punkt unter dem Mauszeiger. {{ui:workspace.cameraInertia}}: Lässt du die Maus nach dem Drehen oder Verschieben los, läuft die Ansicht noch kurz weiter und bremst sanft ab. Ausgeschaltet bleibt sie sofort stehen, wie in Tinkercad und Fusion 360.

### Darstellung: die Ansicht

{{ui:workspace.startInPerspective}}: Der Editor öffnet dann in der perspektivischen Ansicht, nicht in der flachen.

{{ui:workspace.startWithScrollbars}}: Ein Entwurf öffnet dann mit den Bildlaufleisten der Ansicht. Die Einstellung wird mit dem Entwurf und mit {{ui:workspace.makeDefault}} gespeichert.

{{ui:workspace.showViewBar}}: Ausgeschaltet fehlt die Ansichtsleiste im 3D-Editor; die Skizze behält ihre. Die Messwerkzeuge verschwinden mit, außer {{ui:workspace.measureBar}} ist an: Dann stehen Maßband, Winkellineal, Winkelmesser und Schnittansicht in einer eigenen Leiste, die sich am Pfeil ziehen und mit einem Klick darauf einklappen lässt. Beides merkt sich dieser Browser, nicht der Entwurf.

{{ui:workspace.viewBarOpensOnHover}}: Eine eingeklappte Ansichtsleiste klappt auf, solange die Maus über ihrem Pfeil ist, und kurz nachdem die Maus sie verlassen hat wieder zu, außer eines ihrer Werkzeuge ist in Gebrauch. Ein Klick auf den Pfeil, während sie so offen ist, lässt sie offen. Das gilt nur für die Maus; auf einem Touchscreen öffnet ein Tippen die Leiste wie bisher.

{{ui:workspace.showStepNotices}}: Nach einem Schritt wie Vereinen sagt eine kurze Meldung oben links in der Ansicht, was geschehen ist, und bietet {{ui:shortcuts.undo}} an. Ausgeschaltet bleiben diese Meldungen weg; Meldungen, die etwas von dir wollen oder ein Problem melden, erscheinen weiter, und {{ui:editor.tool.undo}} im Menüband nennt den Schritt weiterhin, wenn du darauf zeigst.

{{ui:workspace.showHoverHints}}: die kleinen Schilder, die erscheinen, wenn die Maus auf einem Knopf, einem Griff oder einem Pfeil ruht. Ausgeschaltet bleiben sie überall weg; die Fragezeichen und die Befehlssuche ([[Strg]]+[[K]]) erklären die Werkzeuge weiterhin. Sind sie aus, behält {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} darunter die Schilder im Menüband, in der Ansichtsleiste und in den Fenstern und nimmt sie nur über der 3D-Ansicht und der Skizze weg.

{{ui:workspace.viewCubeKeepsTurn}}: Ein Klick auf Oben oder Unten im Ansichtswürfel, oder die Tasten 5 und 6, schaut gerade hinunter oder hinauf und lässt die Ansicht so gedreht, wie sie steht, auf die nächste Vierteldrehung gerundet. Hast du die Platte von rechts angeschaut, bleibt die rechte Seite unten. Aus, wie zu Beginn, liegt die Vorderseite immer unten.

{{ui:workspace.startView}} legt den Blickwinkel fest, in dem ein neuer Entwurf öffnet und zu dem {{ui:camera.home}} zurückkehrt. Dreh und zoome die Ansicht, wie du sie magst, und klicke dann {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} bringt den gewohnten Blick von vorne rechts zurück. Das gilt für alle Entwürfe in diesem Browser. Ein Entwurf, den du wieder öffnest, öffnet weiter so, wie du ihn verlassen hast.

{{ui:workspace.overhangAngle}} ist der Winkel, ab dem eine Fläche als Überhang gilt, wenn du im Sichtbarkeitsmenü Überhänge zeigen einschaltest: Diese Flächen sind rot und weiß schraffiert. 30° ist vorsichtig, 70° rechnet mit guter Kühlung des Drucks; 45° ist der übliche Start. Solange sie gezeigt werden, nennt eine Zeile unter der Ansicht den steilsten Überhang und wie viele cm² Stützen brauchen.

{{ui:workspace.booleanTriangleLimit}} begrenzt, wie viele Dreiecke ein importiertes Netz haben darf, wenn du es schneidest, verschmilzt oder zu einer Schnittmenge machst, denn das wird in deinem Browser gerechnet. Ein Netz über dem Limit wird nicht verarbeitet; vereinfache es zuerst oder hebe das Limit an, wenn dein Rechner es verträgt. Ein höheres Limit kann den Editor für einige Sekunden einfrieren.

### Maße: Einheiten, Maßstab und Rasterschritte

Unter {{ui:workspace.measurement}} stellst du die {{ui:workspace.units}} ein, die Einheit, in der Maße erscheinen ({{ui:workspace.scale}}: Millimeter, Zentimeter oder Meter im metrischen System, Zoll oder Fuß im imperialen), wie viele Nachkommastellen eine Zahl zeigt ({{ui:workspace.accuracy}}), das {{ui:workspace.snapGrid}}, in dem Verschieben und Skalieren einrasten, und eigene Rasterschritte unter {{ui:workspace.customSnapGrids}}.

Unter {{ui:workspace.measurement}} in den Einstellungen stellst du die {{ui:workspace.units}} ein. Mit {{ui:units.imperial}} zeigt layerling alle Maße in Zoll, an der Form, im Eigenschaftenfeld, bei Maßband und Lineal. Das Raster bietet dann Schritte von 1/64 bis 1 Zoll, und das Gitter auf der Platte wird in Zoll gezeichnet (1/8 bis 1 Zoll, Vorgabe 1/4 Zoll), mit einer kräftigeren Linie bei jedem vollen Zoll. Bei {{ui:workspace.inchFormat}} wählst du, ob Zoll als Bruch wie in Tinkercad erscheinen (1 5/8, auf 1/64 Zoll gerundet) oder als Dezimalzahl (1.625) mit so vielen Nachkommastellen, wie unter {{ui:workspace.accuracy}} eingestellt ist. Eintippen kannst du beides, auch „1 5/8“. Schneller geht der Wechsel zwischen Millimeter und Zoll mit dem kleinen Schalter **mm | in | stud** neben dem {{ui:inspector.snapGrid}} unten im Eigenschaftenfenster: Er ändert die Einheit, das Raster der Platte und die Fangstufe wie die Einstellungen, für diesen Entwurf.

Unter {{ui:workspace.customSnapGrids}} an derselben Stelle legst du eigene Rasterschritte an: einen Namen und eine Größe in Millimetern, zum Beispiel „Rastermaß 2,54 mm" für den Abstand von DIP-Chips, Stiftleisten und Lochrasterplatinen oder „MX Key Unit" mit 19,05 mm für den Abstand von Tastaturtasten. Das Rastermenü bietet dieses Maß dann ganz, halbiert und geviertelt an (1 ×, ½ × und ¼ ×), sodass sich Formen um ein ganzes, ein halbes oder ein viertel Rastermaß verschieben lassen. Willst du nur das Maß selbst, nimm den Haken bei {{ui:workspace.customSnapGridParts}} daneben weg; das Menü hat dann nur diesen einen Schritt. Eigene Schritte bleiben beim Entwurf und gehen mit {{ui:workspace.makeDefault}} mit. Das Menü zeigt sie nach den festen Schritten, in der Reihenfolge der Liste: Zieh einen Schritt am Griff davor, verschieb ihn mit den Pfeilen neben dem Griff, oder ordne alle auf einmal von klein nach groß mit {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.startWithCornerRuler}}: Jeder neue Entwurf in diesem Browser beginnt dann mit einem Winkellineal im Nullpunkt, siehe [Messen und Notizen](chapter:messen-und-notizen). Vorhandene Entwürfe bleiben, wie sie sind, und ein Winkellineal, das du aus einem Entwurf entfernst, bleibt weg. Darunter wählst du bei {{ui:workspace.startCornerRulerPlace}} {{ui:workspace.startCornerRulerPlace.origin}} oder {{ui:workspace.startCornerRulerPlace.plateCorner}}: Das Winkellineal spannt dann die Bauplatte des Entwurfs auf, mit der Ecke vorne links.

### Arbeitsebene: Platte und Drucker

{{ui:workspace.printer}} stellt die Arbeitsebene auf die Druckplatte deines Druckers ein und markiert Körper, die darüber hinausragen, siehe [Drucken](chapter:drucken). {{ui:workspace.showPlateLabels}} schreibt den Namen des Designs auf die Platte und, wenn ein Drucker gewählt ist, seinen Namen und sein Bauvolumen.

{{ui:workspace.printerPlay}} ist der Raum je Seite, den ein gedruckter Stift braucht, um sich in einem gedruckten Loch deines Druckers zu drehen. {{ui:workspace.fitTestMake}} legt die Passprobe auf die Platte, die es misst; neue Deckel, Schwalbenschwänze, Schnapphaken, Muttern und die Spielprüfung beginnen dann damit, siehe [Drucken](chapter:drucken). Es bleibt in diesem Browser, nicht im Entwurf.

{{ui:workspace.size}} gibt der Platte eine eigene Größe, mit {{ui:workspace.width}} und {{ui:workspace.length}} in Millimetern oder der gewählten Einheit. Das Gitter läuft immer durch den Nullpunkt, sodass die kräftigen Linien auf den Achsen liegen, wie groß die Platte auch ist.

### Arbeitsebene: Gitter

{{ui:workspace.showGrid}} zeigt oder verbirgt das Gitter auf der Platte. {{ui:workspace.gridBlockSize}} legt den Abstand seiner Linien fest, {{ui:workspace.gridMajorEvery}}, ob die kräftige Linie alle 5 oder alle 10 Rasterschritte kommt; {{ui:workspace.gridMajorColor}} gibt ihr eine eigene Farbe, und Mittelkreuz und Plattenrand nehmen sie dann mit. {{ui:workspace.gridColor}} ist die Farbe der gewöhnlichen Linien.

Alle Linien des Rasters werden beim Hineinzoomen breiter, wie in Tinkercad, und bleiben beim Herauszoomen sichtbar. Wem das zu viel ist, schaltet {{ui:workspace.gridLinesGrow}} aus, dann bleiben die Linien bei jedem Zoom einen Pixel breit, wie in der Skizze.

Ist das Raster verschwunden, etwa weil eine Farbe auf die der Platte gestellt wurde, bringt {{ui:workspace.resetGrid}} am Ende des Bereichs {{ui:workspace.workplane}} Sichtbarkeit, Farben, Abstand und Linienstärke auf den Standard zurück, hier und in der mit {{ui:workspace.makeDefault}} gesicherten Vorgabe.

### Formvorgaben

Unter {{ui:workspace.shapeDefaults}} wählst du mit {{ui:workspace.shape}} eine Form und legst fest, wie sie beim Hinzufügen beginnt: ihre Farbe, Breite, Länge und Höhe. Die Farbe ist dieselbe, die {{ui:inspector.saveDefaults}} in den Eigenschaften der Form speichert. {{ui:workspace.useAppDefaults}} stellt die Form auf das zurück, womit die App sie startet. Formen mit eigenen Einstellungen zeigen sie unter {{ui:workspace.shapeDetails}}. Die Werte gelten für neue Formen, nicht für die schon auf der Platte. {{ui:workspace.customLimit}} setzt eine eigene Obergrenze dafür, wie groß die Anfasser und die Eigenschaften diese Form machen dürfen; leer gelassen bleiben die üblichen Grenzen.

### Gespeicherter Verlauf

Unter {{ui:workspace.history}} legt der Regler {{ui:workspace.savedHistory}} fest, wie viele abgeschlossene Aktionen nach dem Speichern oder Wiederöffnen eines Designs für Rückgängig erhalten bleiben. Standard sind 100 Aktionen im Design. Ein niedrigeres Limit verwirft die älteren Rückgängig-Schritte des Designs dauerhaft.

## Wenn sich layerling langsam anfühlt

layerling rechnet und zeichnet alles in deinem Browser. Auf einem älteren Rechner, mit einer schwachen Grafikkarte oder auf mehreren großen Bildschirmen kann die Ansicht deshalb zäh wirken. Das hilft:

- **{{ui:workspace.fastMode}}** unter {{ui:workspace.appearance}} schaltet auf einen Schlag alles ab, was die Ansicht viel Kraft kostet: Schatten, Kantenlinien an allen Körpern und das Nachlaufen der Kamera. Außerdem zeichnet er die Ansicht nur in der Auflösung des Bildschirms, auf hochauflösenden Bildschirmen sind das bis zu viermal weniger Bildpunkte. Deine eigenen Einstellungen bleiben dabei erhalten und gelten wieder, sobald du ihn ausschaltest.
- **Die Kamera läuft nach:** Lässt du die Maus nach dem Drehen los, dreht die Ansicht kurz weiter und bremst sanft ab. Das ist Absicht und kein Ruckeln. Wer es von Tinkercad oder Fusion 360 anders kennt, schaltet {{ui:workspace.cameraInertia}} unter {{ui:workspace.controls}} aus, dann steht die Ansicht sofort.
- **Einzelne Schalter:** Ohne Schnellmodus kannst du auch nur {{ui:workspace.showShadows}} oder {{ui:workspace.edgeLines}} ausschalten.
- **Die Grafikkarte nutzen:** Öffne in Chrome `chrome://gpu` (in Edge `edge://gpu`). Bei „WebGL" sollte „Hardware accelerated" stehen. Steht dort „Software only", ist die Hardwarebeschleunigung in den Browsereinstellungen aus. Unter Windows kannst du außerdem in den Einstellungen unter System → Bildschirm → Grafik für den Browser „Hohe Leistung" wählen, damit er die eigentliche Grafikkarte nimmt und nicht die schwächere im Prozessor.
- **Große importierte Netze vereinfachen:** Ein Modell aus vielen Hunderttausend Dreiecken bremst jede Ansicht. Wie du es ausdünnst, steht im Kapitel über Dateien unter „Ein importiertes Netz vereinfachen".
- **Andere Tabs schließen:** Jeder offene layerling-Tab und jede andere 3D-Seite teilt sich dieselbe Grafikkarte.
