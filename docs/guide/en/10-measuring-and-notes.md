---
title: Measuring and notes
summary: Tape measure, ruler and framing square, distances to the origin, notes that stay attached to a part, and reference points that things snap to.
---

To build a part exactly, you need to measure. layerling has several tools for that. None of them ends up in an export. Wall thickness and gaps inside a part are best measured in the [section view](chapter:view-and-workplane) with {{ui:camera.sectionMeasure}}.

## The tape measure

The tape measure sits at the lower end of the view bar on the left edge ({{ui:camera.tapeTools}}). It measures distances between corners, edges and faces. A click on it opens seven buttons. {{ui:camera.addMeasurement}} is switched on straight away, so the next two clicks in the view measure; another click on that button puts the tool down and leaves the buttons open. If the measurements are hidden, it stays off until you click it. If they cover what you want to measure, drag them by the grip on the left anywhere on the workplane; a double-click on the grip puts them back:

![The tape measure with its buttons: add measurement, move measuring points, remove measurement, whole edges, distance between two elements, show or hide measurements, delete all measurements.](shot:tape-menu)

1. **{{ui:camera.addMeasurement}}:** Click one point, drag to the next and click it. The distance is labelled, with the axes it runs along in front: X, Y or Z for a straight one, XY, XZ or YZ across a plane, 3D for all three. Hover over the label to see how far it reaches along each axis, over a point to see its coordinates. While you place the second point, the axes, the distance and the reach along each axis show beside the pointer. A measurement that lies mostly behind another body fades; hovering its line or label brings it back. On an opposing edge or face, the second point snaps in at a right angle to the first when the pointer comes near - or anywhere on that edge or face while you hold [[Shift]]. Along the same face or on the workplane, [[Shift]] keeps the measurement straight along the main axis. Without [[Shift]], the second point also snaps in straight along X, Y or Z from the first one when the pointer comes near that spot on an edge or a face of another part: from the end of one part to the end of another, the measurement then reads along that one axis. A corner closer to the pointer still wins, so a slanted measurement from corner to corner stays possible. Besides corners and edges, a point snaps to the middle of the flat face under the pointer and to the centre of a round edge, such as the rim of a hole or of a cylinder: a small cross in a circle marks the centre on offer, and when the pointer comes near, the point snaps in and a hint says what it is the centre of ({{ui:camera.tapeCentreFace}}, {{ui:camera.tapeCentreHole}} or {{ui:camera.tapeCentreCircle}}). A hole that is only a few pixels wide in the view, such as a 3 mm bolt hole in a large part seen whole, gives its centre a wider catch than its rim, so you can measure hole to hole without zooming in; to click the rim itself, for the diameter, zoom in a little.
   The centre of a hexagon, square or other regular polygon hole is offered too. Corners and edges a body hides are left out: on a part full of holes, the holes in a wall behind no longer take the click, and a corner deep down no longer takes it from the rim of a wide hole in front. Measurements are drawn thin, like pinned sizes, so they can stay on screen while you design; their points grow while the tape measure is open.
2. **{{ui:camera.moveMeasurement}}:** Grab the points and move them, the number follows.
3. **{{ui:camera.deleteMeasurement}}:** Afterwards click a measurement to remove it. While **{{ui:camera.addMeasurement}}** is active, holding [[Shift]] or [[Ctrl]] ([[Cmd]] on a Mac) and clicking a measurement point or line deletes it right away without switching modes.
4. **{{ui:camera.tapeWholeEdges}}:** A click on an edge measures all of it. A round edge says its diameter (Ø), the rim of a hole or of a cylinder for example, and an arc its radius (R); point at the number to see the length along the edge. With this switched off, a click puts a point on the edge instead, and the second point goes anywhere, so you can measure the diameter or any other distance. [[Alt]] turns the switch round for one click. On a circle, the point across from the first one snaps in when the pointer comes near, and the points sit on the true circle, so the diameter comes out exact. A diameter measured on the whole edge stays when the hole or cylinder gets another diameter round the same middle, with a group's hole diameter for example: it moves to the new edge and shows the new value.

   **{{ui:camera.tapeElements}}:** With it on, the first click picks an edge, a face, a corner or a centre and the second click the other, and the measurement is the shortest distance between them – no [[Alt]] or [[Shift]] needed. A round rim stands for its centre. What a click would take, and what has been picked already, is highlighted in light blue; a light blue line shows where the distance is taken.
5. **{{ui:camera.hideMeasurements}} / {{ui:camera.showMeasurements}}:** Hides the placed measurements without deleting them, or brings them back.
6. **{{ui:camera.deleteAllMeasurements}}:** Removes every measurement at once. Because this cannot be undone, layerling asks first; with no measurements there is nothing to do.
7. **{{ui:camera.tapeMarkMiddle}}:** In the middle of every measurement sits a small round mark, its lower half filled. It puts a [reference point](#reference-points) in the middle of the measurement: after a click on a round edge, such as the rim of a hole, in the centre of that circle - on an imported mesh too, where nothing else marks the middle of a hole - and for a diameter or any straight measurement halfway along it. A shape you drag then snaps to the point with its centre. A point that is there already is not made twice. The tape measure snaps to a reference point like to a corner, so you can measure from the centre of a circle or from the middle of a line: mark it, then click the point.
8. **{{ui:camera.tapeTypeLength}}:** When at least one end of a straight measurement sits on a body, its number can be clicked. Type a new length and press [[Enter]]: the body at the second point moves along the measured line until the distance is exactly that, as with the ruler in Tinkercad. If only the body at the first point is selected, that one moves instead. The measuring points stay on the body, so the measurement follows. Measure from a corner, an edge or the centre of a face or a hole to place parts at an exact distance: from the centre of a hole to the middle of a cylinder's top, the cylinder moves centre to centre. A negative length takes it that far past the first point, say 5 mm inside the edge of a box. A [reference point](#reference-points) belongs to no body, so between two of them nothing moves. When the measurement runs along two or three axes, the field also has a box under the length for each of them (ΔX, ΔY, ΔZ, the reach shown when you point at the number): type there instead, and the body moves along that axis only. [[Tab]] goes from box to box, [[Esc]] closes the field without moving anything. Pointing at the number tells which body will move, or why none can: it is locked, both points lie on the same body, or neither lies on a body. The message afterwards says what moved and how far; one undo takes it back.
9. **Thickness under the pointer:** While **{{ui:camera.addMeasurement}}** is active and no point is placed yet, pointing at a face shows how thick the body is there: measured straight in, square to the face, to where the material ends, with a dashed line through the body. On a hollowed box that is the wall, on a solid block all of the block, on the side of a cylinder its diameter. Move the pointer over the part to check its walls without placing a measurement.

[[Esc]] leaves measuring mode.

## The ruler

You fetch the {{ui:shape.ruler}} from the shape library. It is purely a measuring tool: it appears in no export and can neither be grouped nor cut. For every body that touches or overlaps the ruler, it shows the extent as a floating number right in the view. You can change that number right there, and the body follows. Stand the ruler up or tip it, and it measures along its own direction: upright beside a body it shows the body's height. The floating plus symbol creates a copy of the measured shape; it is there while the ruler lies flat. Its printed scale is in millimetres along one long edge, with the tens numbered, and in inches along the other, with a line every sixteenth of an inch and the whole inches numbered. The scale of the unit you work in (the switch at the bottom right) runs along the top edge; a ruler narrower than 15 mm carries only that one.

## The framing square

Sometimes you measure better at a right angle. Click {{ui:camera.cornerRulerTool}} in the view bar and then the workplane. A framing square with two arms at a right angle, with tick marks like a try square, is placed there. It has no body of its own either. Click close to the corner of a body, and its corner snaps exactly there. The design keeps the square where you set it, also in a saved .lyl file: when you open the design again, it is in the same place, turned the same way and measuring from the same points, until you remove it. If you need it in almost every design, switch on {{ui:workspace.startWithCornerRuler}} under {{ui:workspace.measurement}} in the settings: every new design then starts with a framing square at the origin.

![A framing square on the workplane beside a body: two arms at a right angle with tick marks, and the handle with its small buttons.](shot:framing-square)

The framing square lies on the workplane. If that sits on the side of a body, the square lies on that side too, see [View and workplane](chapter:view-and-workplane). That is how you dimension on a vertical wall: put the workplane on the wall, place the square at its top left corner and click the handle until the arms point right and down.

- **Dragging the handle** moves it.
- **A short click on the handle** turns it by 90°.
- **The ×** beside it removes it.
- **Dragging the small circle at the end of an arm** makes that arm longer or shorter, in whole millimetres. The lowest button under the handle, {{ui:ruler.armsToPlate}}, makes both arms as long as the build plate is wide and deep, for the printer set in the settings. The square keeps its arms' lengths with the design, and a square set again takes them over.
- **{{ui:ruler.arms}}** (the button with three axes, just above) opens a switch for each arm, named after the axis it runs along. Besides the two arms in the plane there is a third that stands up from the corner, square to the workplane: on the plate it points up along Z, with its own ticks, for a cylinder or anything you build upwards. It is off to begin with: click its letter to show it, and drag the small circle at its end to make it longer or shorter. The arms in the plane can be switched off the same way when they get in the way; one arm always stays. The green numbers of a selected body stay whichever arms are shown, and the design keeps which ones are.
- **The small button left of the handle** switches what is measured from: the outside of a body (endpoint, an icon with lines) or its middle (midpoint, a crosshair). A small switch of the same kind sits beside each green number and sets that number alone: for a standing cylinder the middle in the two arms and the bottom in height, for a lying one the middle across and an end along. When all three agree again, the button at the handle shows the common mode.

If bodies stand at one of the arms, the framing square shows their dimensions automatically, selected or not: bodies inside the square, beside an arm or across it. A body outside it, behind the corner or beside an arm from the outside, gets none. That works on the base plate only, not on the side of a body. The button with the arrow under the square's handle switches that off, so that only the selected bodies show their dimensions; it is kept with the design.

When you select a body, the framing square shows in green how far it is from the corner, along both arms and in height. Click a green number to type a distance, and the body moves exactly there. With several bodies selected, they count as one: the ruler measures their shared outline, and a typed value moves them all together without changing their positions relative to each other.

The guide lines of the green numbers run along the floor, the plane the framing square lies in, to the point below or beside the body; the height has its own arrow. The switch of each number sits in the frame of the number. The arms and the ticks are lines in the room: a body in front of them hides them, as a real square would be hidden. The small eye below the handle switches that: with the eye struck through, bodies hide the square (the start); with the eye open, the square stays in view over everything. The numbers on the arms fade where a body stands in front of them.

With the midpoint, the green numbers count to the middle of the body, in height as well. That way you place a sphere with its centre exactly 15 mm from an edge, without subtracting the radius. On a wall you place a hole 40 mm from the left and 190 mm from the top like this: select the hole, switch to midpoint, type 40 and 190. The height there counts outward from the wall.

Both the tape measure and the framing square stay where they are while you sketch and come back to the 3D view. Neither is in the history. The framing square is kept with the design, and so are the measurements of the tape measure, in the browser and in the .lyl file: they are there again when you open the design. The eye button among the tape measure's buttons hides all measurements and shows them again; whether they are hidden is kept as well, and adding, moving or deleting a measurement shows them first.

## The protractor

Click {{ui:camera.protractor}} in the view bar to measure an angle. A row of buttons opens beside it, and until you click the button again or press [[Esc]], a click in the view measures with the protractor. Like the tape measure, it snaps to the corners and edges of bodies; beside the bodies it sets a point on the plate.

![The protractor measuring an angle seen from above: three clicked points, the arc between the sides, the angle in degrees and the row of buttons beside the tool.](shot:protractor)

- {{ui:camera.protractorPoints}}: click the corner of the angle first, then a point on each side. While you place the last point, the angle shows already; after the third click it stays, with an arc between the sides. It is the angle at the corner, from 0° to 180°. Seen straight from the top, the front or a side, it measures the angle as it shows there: a top corner and the bottom corner right below it are the same spot. In a tilted view it is the angle in space.
- {{ui:camera.protractorFaces}}: click two flat faces. A short blue line on each shows which way it faces, and the label gives both angles the faces make, the smaller first: a 45° chamfer against the top reads 45° · 135°, two sides of a box just 90°. A curved face has no single direction, so the protractor asks for a flat one.
- {{ui:camera.protractorAxes}}: click the start and the end of a line, along an edge for example. The label gives its angles against X, Y and Z, from the first point towards the second: a line rising at 30° to the right reads X 30° · Y 90° · Z 60°. Over 90° the line points towards minus, so a line falling straight down reads Z 180°.

The next click after a finished angle starts a new one, and {{ui:camera.protractorClear}} removes it. The angle follows the bodies when they move or turn. Nothing of it is saved or goes into the history: it is gone when you put the protractor away.

## Distances to the origin and while moving

In the settings under {{ui:workspace.appearance}} there are two switches for live dimensions:

- {{ui:workspace.showMoveDimensions}} shows by how much you move while dragging. That includes lifting with the blue arrow above a body; the way up or down shows at its front corner. The arrow keys show their way as well: the presses add up until you select something else or drag, and [[Ctrl]]+[[↑]] and [[Ctrl]]+[[↓]] show the way up or down. Once you let go, click such a number and type the exact distance; a minus goes down.
- {{ui:workspace.showOriginDimensions}} shows the distances of the selection to the origin of the plate, also with several selected bodies. A selection that does not stand on the plate or the workplane also shows its height above it, from where the two distances meet. Below it the number is negative: how deep its top lies, or its bottom when it reaches through.

With {{ui:workspace.dimensionsAlwaysVisible}} the dimensions stay visible permanently. A body that does not stand on the workplane also shows its height above it; click the number to type a new one. In {{ui:detail.title}} that height belongs to {{ui:detail.distances}}.
Beside each size of a selected body sits a small pin. Click it and the size stays on screen when the body is not selected, follows the body when you change it, and is saved with the design. Click the number of a pinned size to select its body, or the orange pin to let the size go. [[Q]] hides pinned sizes as well. A round tube or ring also shows its inner diameter across the opening, with a pin of its own.
With several bodies selected, the pins beside the sizes of the box round them pin its overall size: it stays on screen as long as two or more of them stand in the design. A size pinned on a part inside a group, the diameter of a hole for example, stays on screen when you close the group; click its number to open the group with that part selected.
With {{ui:workspace.dimensionAxisColors}} each box takes the colour of its axis, as the handles do: red for X, green for Y and blue for Z. So on a small part you see at a glance which number is which.

For a moment without them, press [[Q]]: the sizes and distances around the selection disappear, so a part you move is easy to see. [[Q]] again brings them back. A handle you point at still shows its size.

On a very small part the handles themselves can be in the way. [[Shift+Q]] hides them all - the squares for the size and the arrows for lifting, sliding and turning - and [[Shift+Q]] again brings them back. Without them you can still drag the part and type its sizes at the right, and the list of objects shows which part is selected.

## Checking clearance

Parts that should move after printing - a flexi dragon, a hinge printed in place, a box and its lid, an axle in its bore - need a gap between them. Too little, and they stick together; overlapping, they print as one piece. {{ui:editor.tool.clearance}}, in {{ui:editor.group.print}}, checks that before you print. It takes the selected objects, or every visible object when nothing is selected (the same ones an export takes), and checks each pair:

- **{{ui:clearance.kind.overlap}}** (red): the two share a volume. It shows red inside the bodies, which turn see-through, and the list says how large it is.
- **{{ui:clearance.kind.touching}}** (red): they touch and fuse when printed.
- **{{ui:clearance.kind.tight}}** (orange): the narrowest gap is smaller than {{ui:clearance.threshold}}.
- **{{ui:clearance.kind.fine}}** (green): the narrowest gap is at least that wide.

Each row names the two parts and, for a gap, its width and where it lies: {{ui:clearance.direction.side}} (within one layer) or {{ui:clearance.direction.layer}} (above or below: there the slicer can only leave whole layers free, so a gap thinner than one layer closes). Click a row: the camera goes there, both parts are outlined, and a line with the number marks the narrowest place. Pairs further apart than 5 mm are not listed. Nothing in the design changes: the check saves nothing and leaves nothing to undo.

{{ui:clearance.threshold}} starts at 0.3 mm; 0.3 is tight, 0.4 usual for a print in place. Changing it sorts the list again at once, without a new check, and the browser keeps the value. {{ui:clearance.splitParts}} (on to start) checks the separate parts of one object against each other too: a flexi dragon or a hinge imported as one STL is one object, but its links are separate parts. They are listed as "Name · Part 2". A part inside a cavity of another, a ball in a cage, is a part of its own.

If you change the design while the panel is open, it shows {{ui:clearance.stale}}; click that or {{ui:clearance.checkAgain}}. [[Esc]] or {{ui:clearance.close}} closes the panel. Scaling changes the gaps too: a flexi model scaled to 70 % keeps 70 % of its gaps, so check again after scaling.

The check measures the triangle mesh the slicer gets. A round axle and its bore are polygons with their corners on the circle, so a gap can come out a few hundredths smaller than the round numbers. A pair with too many triangles is listed as {{ui:clearance.kind.unchecked}}. An AI runs the same check with `layerling_check_clearance`.

## Notes

A note records what the geometry does not say: "This screw is 0.3 mm too tight", "print the lid yet", "dimension from Peter". Place one with {{ui:editor.tool.note}} or the [[N]] key.

![A note pinned to a body shows as a numbered pin.](shot:notes)

- If you place the note **on a body**, it travels with it.
- If you place it **beside**, it stays on the workplane ({{ui:note.free}}).
- {{ui:note.detach}} releases an attached note from the body.
- {{ui:note.forAi}} turns a note into a request for an AI agent on the MCP bridge (see [Building with an AI (MCP)](chapter:ai-with-mcp)): the agent reads it with `layerling_list_notes`, does the work and answers in the same note, under your text. It can also put notes of its own on the model, to ask or report something at a spot. Ask the agent to watch your notes, and it waits for them with `layerling_wait_for_notes`: you then only work on the model, and every new request is picked up as soon as you tick the box, without going back to the agent's window.
- {{ui:editor.tool.group}} takes an attached note into the group; {{ui:editor.tool.ungroup}} hands it to the visible part under it, a group inside included. While a group is open with {{ui:group.edit}}, its notes move with the part under them and go back to the group with {{ui:group.done}}; cancelling puts them back as they were.
- If its body is deleted, or no visible body is under it any more, the note stays where it stood, on the workplane.
- Dragging the pin moves the note. A click on the pin folds the card away, only the small number stays; another click opens it again. A click into the text edits it.
- While you write, [[Enter]] keeps the text and [[Esc]] puts it back to how it was before you started; [[Shift]]+[[Enter]] starts a new line.
- **In a sketch**, {{ui:editor.tool.note}} or [[N]] places a note too, anywhere on the sketch. All of a sketch's notes belong to its body: in the 3D view they sit on it, on the top of an extruded or swept body and on the drawn profile of a revolved one, and move with it. When you open the sketch again it shows the body's notes, including those placed in 3D. In the sketch, Undo takes back a note like a line, and {{ui:sketch.cancel}} discards what you changed in the notes. [[Shift]]+[[N]] shows or hides the notes here too.

Notes are saved in the design, appear in no export and can be shown or hidden with {{ui:visibility.notes}} (in {{ui:editor.visibilityOptions}}, the arrow beside the eye icon) or with [[Shift]]+[[N]]. While they are hidden, the eye button below the note button in the bar on the left shows how many there are, so you don't miss them.

## Reference points

A reference point is a bare mark in space, like a pencil mark or a layout point in a workshop: it belongs to no body, is never printed, and other things snap to it. Right-click a body and choose {{ui:contextMenu.markCenter}}, {{ui:contextMenu.markCorners}} or {{ui:contextMenu.markMidpoints}}: the points appear on the top face of the body (of the whole selection, if you selected several). {{ui:contextMenu.markFaceCenter}} puts one in the middle of the flat face you right-clicked instead, on a side or an end, say. With a pivot set, {{ui:contextMenu.markPivot}} puts one exactly on it, so another part's centre snaps to the point the selection turns about.

- Drag a point to move it: it snaps to the corners, the middles of the edges and faces of bodies, to their real corners and to other points; hold [[Alt]] to let it go free. Or click it to see its coordinates and type new ones; they use the unit you set. Each card can be dragged away by its title if it covers something, on its own: the others stay where they are, and a double-click on the title puts it back. The card you touched last stands in front of the others. **Delete all** in a card, or **Delete all reference points** in the right-click menu (of a body, or of an empty spot of the 3D view), deletes every point at once. {{ui:common.delete}} removes it.
- The tape measure can mark a point too: {{ui:camera.tapeMarkMiddle}}, the half-filled mark in the middle of a measurement, puts one in its middle, in the centre of a round hole for example. And it measures from a point: the tape snaps to reference points like to corners.
- When you drag a shape, its edges and its centre snap to a point, like they snap to other shapes ({{ui:workspace.objectSnap}}). The framing square snaps to points too.
- Points are saved in the design, appear in no export, and are shown or hidden together with the notes by {{ui:visibility.notes}} ([[Shift]]+[[N]]).
- An AI can mark, list and remove them with `layerling_add_reference_points`, `layerling_list_reference_points` and `layerling_remove_reference_points`.

**Guide lines:** Right-click a body and choose {{ui:contextMenu.guideLine}} to place dashed construction lines parallel to one or more edges of its top face box, with an offset in mm (positive = inwards, negative = outwards, 0 = on the edge). Each line stretches across the active plate, is never printed, and is shown or hidden together with reference points ({{ui:visibility.notes}}). Dragged and resized shapes snap with their edges and middle onto guide lines, and where two guide lines cross, that crossing acts as a snap point too. Click a guide line's orange handle to inspect or delete it, or use {{ui:contextMenu.removeAllGuideLines}}. An AI can add, list and remove them with `layerling_add_guide_lines`, `layerling_list_guide_lines` and `layerling_remove_guide_lines`.

## Reference images

A reference image is a picture to line parts up on: lay a photo of a circuit board on the floor of its case, and place the standoffs, holes and connector cut-outs right on it. It is a guide, not a body: it is never printed, never exported (STL, 3MF, OBJ, STEP, SVG), never part of a group, a bundle or a cut, and the print estimate leaves it out.

- Open {{ui:editor.import}} and choose {{ui:import.referenceImage}}, then a PNG, JPG, WebP, GIF or BMP picture. It lands on the workplane - on the plate, or on the face you set the workplane on - with its longer side 100 mm, 40 % see-through.
- Move, turn and resize it with its handles like any shape. A body in front of it is picked first, so working on top of it does not grab the picture.
- {{ui:referenceImage.seeThrough}} in its settings fades it from solid to barely there.
- {{ui:referenceImage.calibrate}} gives it its true size, as in the sketch: click two points on the picture whose real distance you know - two mounting holes of the board, say - and type that distance in {{ui:referenceImage.distance}}. The picture keeps its proportions and its middle.
- In a sketch on the plate, the picture shows under your drawing: at its place, size and turn, mirrored if you mirrored it, and with its {{ui:referenceImage.seeThrough}} setting, so you can draw over it. A picture that is tilted or mirrored up/down, and any picture in a sketch on a face, shows its outline only.
- Lock it with the lock in the header of its settings, and it stays put: clicks then go through it to the plate. Pick it in the object list to unlock it.
- The picture is saved once in the design file, however often it is copied or undone. A large picture makes the file larger by as much; the message when you add it says how large it is.
- An AI adds, moves, calibrates, fades and locks one with `layerling_reference_image`. With `trace` it traces the picture into a sketch body standing on it, as the sketch's {{ui:sketch.traceImage}} does.
