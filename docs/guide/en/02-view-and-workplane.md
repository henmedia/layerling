---
title: View and workplane
summary: Moving around the scene, looking straight on, and placing new shapes on any surface you like.
---

## Moving around

With the mouse:

| What you do | What happens |
| --- | --- |
| drag with the right button | rotate the view |
| click the right button | on a body, a menu with the most used commands: duplicate, hole or solid, group, hide, lock, delete and more; on empty space Paste and Select all |
| drag with the middle button | move the view |
| mouse wheel | zoom in and out |
| hold [[Ctrl]] / [[Cmd]] and drag with the left button | also moves the view (on a MacBook trackpad: hold [[Cmd]], press and drag); on a Mac, holding Control instead turns the view, as Control-click is the Mac's right click |
| double-click on empty workplane or beside the plate | moves the view so that the spot comes to the middle; the view then turns around it |
| right-click, then {{ui:contextMenu.centreView}} | moves the view so that the spot under the pointer, on a body or on the workplane, comes to the middle; the view then turns around it |

These are layerling's own mouse buttons; with {{ui:workspace.mouseScheme}} in the settings you switch them to the way of Fusion, SolidWorks or your slicer (see below).

How fast the wheel zooms is set with {{ui:workspace.zoomSpeed}} in the settings, under {{ui:workspace.controls}}: a slider from 1 to 14, 5 to begin with. It sets the wheel, the trackpad, two fingers on a touch screen and zooming by dragging; the buttons and the keys [[+]] and [[−]] always zoom in the same small steps. One notch of a mouse wheel zooms alike in every browser, a trackpad zooms with how far you stroke. {{ui:workspace.panSpeed}} below it sets how fast the view follows the mouse when you shift it, a slider from 1 to 9: at 5, where it begins, the point you grab stays under the cursor.

**Mouse buttons as in your slicer.** If you are used to Bambu Studio or OrcaSlicer, set {{ui:workspace.mouseScheme}} in the settings, under {{ui:workspace.controls}}, to {{ui:workspace.mouseSchemeSlicer}}. A left drag on empty space then turns the view, the right button shifts it as the middle one does, and Shift with a left drag draws the selection box. A drag on a body still moves it, and a short right click still opens the menu. In a sketch the right button shifts the view too.

**Mouse buttons as in your CAD program.** layerling's own scheme is the one of Tinkercad and Onshape: the right button turns the view, the middle one shifts it. With {{ui:workspace.mouseSchemeFusion}}, the middle button shifts the view, turns it with Shift and zooms with Ctrl and Shift. With {{ui:workspace.mouseSchemeSolidWorks}}, the middle button turns the view, shifts it with Ctrl and zooms with Shift. To zoom, drag up to come closer and down to move away. The right button turns the view in both, the wheel zooms as ever, and the left button selects and moves. A sketch lies flat, so there the middle button always shifts it.

**3D mouse.** A SpaceMouse or another 3D mouse turns, shifts and zooms the 3D view: push the cap away to zoom in, slide it to shift the view, tilt it forward or back to tilt the view and twist it to turn the view round. The view always stays level, so tilting the cap to the left or right does not move it. In the settings, under {{ui:workspace.controls}}, click {{ui:workspace.spaceMouseConnect}} and choose the device in the window the browser opens; it remembers the choice, so this is needed only once. This works in Chrome and Edge, which can reach such devices; Firefox and Safari cannot. If a direction feels the wrong way round, tick it under the button: shifting sideways, shifting up and down, zooming, tilting or twisting. Some 3D mice are also found by the browser as a game controller; layerling then takes such a mouse up by itself as soon as you move the cap, with no click on {{ui:workspace.spaceMouseConnect}} after a restart. A mouse taken up as a game controller keeps its ticked directions apart from those after {{ui:workspace.spaceMouseConnect}}, because some devices run the other way round there; a line under the boxes says when the mouse is read that way. How fast it moves the view is set with the slider {{ui:workspace.spaceMouseSpeed}} beneath the boxes; {{ui:workspace.zoomSpeed}} and {{ui:workspace.panSpeed}} are for the regular mouse only.

**3D mouse through 3DxWare.** With 3DxWare, 3Dconnexion's driver, the 3D mouse works in every browser, Firefox and Safari too. Tick {{ui:workspace.spaceMouse3dx}} under {{ui:workspace.controls}}; in Firefox and Safari it is ticked from the start. The line beneath it says whether 3DxWare was found; if it runs but is not found, open the page that line gives once and accept its certificate. While 3DxWare is connected, it moves the view, and the mouse is not read the other ways as well. The reversed directions and {{ui:workspace.spaceMouseSpeed}} work on top of 3DxWare's own settings; the reversed directions are kept apart for this way. The mouse's buttons can run layerling's commands: set them in 3DxWare's settings, under Layerling, which offers the toolbar's commands and the views, such as Top view. 3DxWare's own view buttons turn the view as the view cube does. If something about the movement is wrong, {{ui:workspace.spaceMouseReport}} in the same place helps: with a design open (the settings of the start page have no recording), press {{ui:workspace.spaceMouseReportRecord}}, move the mouse for 10 seconds, then {{ui:workspace.spaceMouseReportSave}} and attach the file to your bug report, once recorded with {{ui:workspace.spaceMouse3dx}} ticked and once without. The file also names your browser, its language, your operating system, your screen and window size, your 3D mouse and the size of the design; the design itself and the names you gave are not in it. In 3DxWare's settings for Layerling, Object Mode is the right navigation mode for working on parts: the other modes fly the camera through the scene and can be much too fast. When 3DxWare moves the view too fast, a notice says so. Tilting goes on over the top; with {{ui:workspace.spaceMouseStopAtTop}} ticked it ends at straight down and straight up, as with the mouse.

![The Controls page of the settings, scrolled down to the 3D mouse: "Report for a problem" says what the file will hold, with the Record button below it.](shot:space-mouse-report)

On a tablet or phone, two fingers zoom (spread and pinch) and move the view (slide together). One finger on empty space turns the view, and a tap there clears the selection; on a shape or a handle it works on the design, just like the left mouse button. To turn the view with a finger that starts on a shape too, switch on {{ui:camera.touchRotate}} in the view bar. That switch shows on devices with a touch screen.

A graphics tablet with a pen behaves like a mouse: the tip is the left button, the barrel button on the pen the right one, for turning the view and for the menu. The tablet's hotkeys can be set in its driver to layerling's [keyboard shortcuts](chapter:shortcuts).

**On a tablet, work with a stylus if you can.** Its tip is far finer than a fingertip and does not cover what you aim at, so small points, thin lines and handles in a sketch, measuring points and edges are hit exactly, and longer work is less tiring. layerling already lets a finger reach a little further to points, lines, handles and edges than a mouse pointer does, but a stylus remains the more precise way. This holds for a pen that the tablet knows as a pen (an S Pen, an Apple Pencil and the like). A plain stylus with a rubber tip counts as a finger for the screen and is not finer than one. Such a pen takes the handles at a selection only where they are, as a mouse does, not from a finger's distance. With a finger or a pen, a slider moves only when you take its knob and drag it sideways: a swipe that starts elsewhere on the bar scrolls the panel and leaves the value as it is.

There is no right mouse button on a tablet: hold a finger still on a shape or on empty space for half a second, and the menu opens that a right click opens, with **Select all** on empty space. **Select multiple** in the same menu stands in for Shift on a tablet: each tap on a body then adds it to the selection or takes it out again, until you tap empty space or press [[Esc]]; a finger on empty space still turns the view. The handles around a selected shape can be caught by a finger from a little beside them.

### The view cube

The cube in the top left shows where you are looking. A click on one of its sides jumps to the straight view from top, bottom, front, back, left or right. A click on a corner of the cube looks at the model diagonally from that corner, and a click near an edge looks from that edge, between two sides; the spot lights up while the pointer is on it. The number keys [[1]] to [[6]] give the straight views too. Hold [[Shift]] with them and the view also zooms to the selection, as [[Shift]]+[[F]] does.

Drag the cube to turn the view around, just like dragging with the right mouse button. With nothing selected, the arrow keys turn the view as well: 15° a press, 90° with [[Shift]], 1° with [[Alt]]. They turn the model the way they point - [[→]] turns its front to the right, [[↑]] tilts its front upwards. With [[Ctrl]] held, the arrows slide the view across the screen instead: a tenth of the picture a press, half of it with [[Shift]] as well. The model moves the way they point. If something is selected, the arrows move it; click on empty space first to turn the view. On a touch screen this works with one finger, without switching on {{ui:camera.touchRotate}}.

What follows applies with {{ui:workspace.viewCubeLocksSideView}} switched on in the settings under {{ui:workspace.appearance}}; it is off at first. A click on a side of the cube, or one of the keys [[1]] to [[6]], also holds the view to that side, for lining parts up: the side is shown flat, without perspective, and the view does not turn; sliding and zooming still work. A lock on the corner of the cube shows it. [[Esc]], a click on the lock or the same side once more go back to the view you had before. {{ui:camera.home}}, a corner or an edge of the cube, a drag on the cube and the arrow keys end it too, without going back.

### The view bar

At the left edge is a narrow bar. Every button, from the top, at a glance; the button above the table prints the table on one sheet to keep next to the computer, or saves it as a PDF:

{{print-table}}

| | Button | What it does | Key |
|---|---|---|---|
| {{icon:house}} | {{ui:camera.home}} | The whole scene in view | [[Home]] |
| {{icon:crosshair}} | {{ui:camera.focusSelection}} | Zooms to the selection; with nothing selected, the whole scene | [[F]] |
| {{icon:plus}} | {{ui:camera.zoomIn}} | Zooms in a step | [[+]] |
| {{icon:minus}} | {{ui:camera.zoomOut}} | Zooms out a step | [[−]] |
| {{icon:rotate-3d}} | {{ui:camera.touchRotate}} | One finger turns the view, also on a shape (touch screens only) |  |
| {{icon:pointer}} | {{ui:camera.touchHandles.all}} | Which handles a finger reaches: all, moving, size, turning or none (touch screens only) |  |
| {{icon:cuboid}} | {{ui:camera.orthographic}} | Flat view without perspective, or back | [[O]] |
| {{icon:picture-in-picture-2}} | {{ui:camera.secondView}} | A second view in a window of its own |  |
| {{icon:ViewScrollbarsIcon}} | {{ui:camera.showScrollbars}} | Scrollbars that slide the view |  |
| {{icon:GridEyeIcon}} | {{ui:camera.hideWorkplane}} | Hides the plate and its grid, to look from below |  |
| {{icon:sliders-vertical}} | {{ui:detail.title}} | How much is drawn around the model: notes, dimensions, grid and more | [[V]] held shows all |
| {{icon:panels-top-left}} | {{ui:camera.placeWorkplane}} | Puts the workplane on a face | [[W]] |
| {{icon:square-dashed-mouse-pointer}} | {{ui:camera.sketchFromFace}} | A sketch from the outline of a face you click |  |
| {{icon:scan}} | {{ui:camera.sketchFromOutline}} | A sketch from the outline of the selection |  |
| {{icon:scan-eye}} | {{ui:camera.lookOntoWorkplane}} | Turns the view square onto the workplane | [[P]] |
| {{icon:eye}} | {{ui:camera.hideFaceWorkplane}} | Hides the workplane on a face (only while it is not in its normal place on the base plate) |  |
| {{icon:arrow-down-to-line}} | {{ui:camera.resetWorkplane}} | Puts the workplane back on the base plate (only while it is not in its normal place there) | [[Alt]]+[[W]] |
| {{icon:slice}} | {{ui:camera.sectionView}} | Cuts the view open to look inside |  |
| {{icon:ruler-dimension-line}} | {{ui:camera.tapeTools}} | Measures between points and edges |  |
| {{icon:FramingSquareIcon}} | {{ui:camera.cornerRulerTool}} | Lays a framing square with a scale at a corner |  |
| {{icon:ProtractorIcon}} | {{ui:camera.protractor}} | Measures an angle between points or faces, or of a line against the axes |  |
| {{icon:ToolbarNoteIcon}} | {{ui:editor.tool.note}} | Places a note on the design | [[N]] |
| {{icon:eye}} | {{ui:visibility.notes}} | Shows or hides the notes and reference points | [[Shift]]+[[N]] |

Some buttons show only where they can be used: the two for fingers on a touch screen, the second view on a computer, and the eye and the arrow of the workplane while it is not in its normal place on the base plate. With {{ui:workspace.measureBar}} on, the tape measure, the framing square and the protractor stand in a bar of their own instead (the section view moves there too only when the view bar is hidden).

In more detail:

- {{ui:camera.home}} brings the whole scene back into view. The key is [[Home]]; [[F]] does it too when nothing is selected.
- {{ui:camera.focusSelection}} zooms to the selection ([[F]] or [[Shift]]+[[F]]); with nothing selected it brings the whole scene into view, as [[F]] does.
- {{ui:camera.zoomIn}} and {{ui:camera.zoomOut}} zoom step by step, as do the keys [[+]] and [[−]].
- {{ui:camera.orthographic}} switches to a flat view in which parallel edges stay parallel. For measuring and lining up edges that is often more comfortable than the perspective view. [[O]] switches back and forth, and a second click returns.
- {{ui:camera.secondView}} opens a second view of the design in a window of its own, described below. A second click closes it.
- {{ui:camera.showScrollbars}} puts a scrollbar along the bottom of the view and one down its right edge. Each bar appears only when the plate or a body reaches past the view in its direction. Drag a bar to slide the view smoothly, click an arrow at its end to move it a little (hold it to keep going), or click beside the bar to move by most of the view. Nothing turns, and unlike the arrow keys the bars work while a part is selected - handy close up on small details. A second click hides them; {{ui:workspace.startWithScrollbars}} in the settings decides whether a design opens with them. This browser also remembers the switch.
- {{ui:camera.hideWorkplane}} (the eye over a grid) hides the plate with its grid, so you can look at the underside of a design from below. Only the view changes: new shapes still land on the workplane. A second click shows it again. With a workplane on a face it is called {{ui:camera.hideBuildPlate}} and hides only the build plate: the workplane on the face stays, it has its own eye, {{ui:camera.hideFaceWorkplane}}. It is also a command in the command search, so a key of your own can switch it.
- {{ui:camera.placeWorkplane}}, the tape measure and the framing square are tools of their own, covered below and in [Measuring and notes](chapter:measuring-and-notes).

The small arrow at the very top of the bar hides it if it gets in the way. That same button, dragged, moves the bar anywhere in the editor, in a sketch too; a double click puts it back. The 3D preview of a revolved sketch moves by its title in the same way.

{{ui:workspace.viewBarButtons}} in the settings takes the buttons you never use out of the bar: a tick for each button, and {{ui:workspace.ribbonShowAll}} brings them all back. The keys and the command search still run what you took out.

When the view is not tall enough for the bar in one column, the bar stands in two, so no button ends up under the bottom edge. Larger controls ({{ui:workspace.toolbarSize}}) need more height; with {{ui:workspace.measureBar}} on, the bar is three buttons shorter and stays in one column on a lower view.

A design opens the way you left it: the angle, zoom and position of the view are kept with it in this browser, so you continue where you stopped, also after going Home or closing the page. A saved file (.lyl) carries the view along, so it opens in it elsewhere too. The view is not part of the undo history.

You can also keep four views of your own in each design. [[Shift]]+[[7]], [[Shift]]+[[8]], [[Shift]]+[[9]] or [[Shift]]+[[0]] saves the view exactly as it is - angle, position, zoom, and flat or perspective - under that key, and the key alone ([[7]], [[8]], [[9]] or [[0]]) brings it back. A message at the top left confirms the save; saving again under the same key replaces the view. Like the view above, the saved views stay with the design in this browser and travel in a saved file (.lyl), and they are not part of the undo history.

### Detail level

{{ui:detail.title}} in the view bar opens a slider for how much is drawn around your model, from {{ui:detail.level5}} to {{ui:detail.level1}}. {{ui:detail.level4}} leaves out the notes and the plate labels, {{ui:detail.level3}} also the reference points, the distances while moving and to the origin, and the height above the plate, {{ui:detail.level2}} also the dimensions at the selection, the snap guide lines and the axis arrows, and {{ui:detail.level1}} also the grid. {{ui:detail.distances}} covers the distances while moving, to the origin and the height above the plate, while {{ui:detail.dimensions}} covers the size boxes of the selection (width, depth, height) and the angles.

![The detail level window: the slider at the top, and below it a switch for each thing drawn around the model.](shot:detail-level)

Below the slider every one of these has its own switch; change one, and the level is called {{ui:detail.own}}. {{ui:detail.handles}}, the squares and arrows at the selection, stay at every level until you switch them off here. What you switch off in the settings stays off at every level. Holding [[V]] shows everything for a moment, also what [[Q]] and [[Shift+Q]] have hidden. A field you click meanwhile stays open after you let go. Only the view changes: snapping and measuring work on, a measurement of the tape measure always stays, and neither the design nor an export changes. The sketch has its own slider, for notes, the edges of other parts, dimensions and grid, and this browser remembers both.

### A second view in its own window

{{ui:camera.secondView}} opens a window that shows the same design through a camera of its own, so you can see it from two sides at once - from the front, say, while you work from above. Every change you make in the editor shows there straight away; the design is only changed in the main window, and the handles stay there too. In the second window the mouse and the view cube turn its view as they do here, and so do the keys: [[1]] to [[6]], [[F]], [[Home]], [[O]], [[+]] and [[−]], the arrow keys to turn ([[Alt]]: 1°) and [[Ctrl]] with the arrows to slide. [[F]] there zooms to what is selected in the editor. The design's four saved views work there too: [[7]], [[8]], [[9]] and [[0]] bring them back, and [[Shift]] with one of these keys saves that window's view under it - for both windows. Its own view bar has {{ui:camera.home}}, {{ui:camera.focusSelection}}, {{ui:camera.zoomIn}}, {{ui:camera.zoomOut}}, {{ui:camera.orthographic}} and {{ui:camera.hideWorkplane}}, and they act on that window alone. The window opens where you left it, at the same size, and closes with the editor. On phones and tablets the button is not shown.

## Looking inside: the section view

{{ui:camera.sectionView}}, the cut tool below the workplane buttons, cuts the view open along a plane so you can check walls, cavities and parts that fit into each other. Nothing is cut for real: the design, its files and every export stay whole. Where the plane goes through a solid, the cut is filled with the colour of the body a little darker, and a hole inside it stays empty, so you can tell solid from hollow; the filled face appears a moment after the plane stops moving. Under {{ui:camera.sectionCutFace}} you choose how the cut looks: {{ui:camera.sectionCutFaceHatch}}, the start, hatches it like a drawing, and a body that lies inside another is hatched the other way, so the two stand apart; {{ui:camera.sectionCutFaceFill}} fills it plain; {{ui:camera.sectionCutFaceOpen}} leaves it open, and you look into the skin of the body. The choice holds for every design.

![The Section view tool window beside a body cut open along the X axis: the cut shows the hole inside.](shot:section-view)

- Choose the axis the plane stands across: X (width), Y (depth) or Z (height), as in the position fields. The plane starts in the middle of your design.
- {{ui:camera.sectionOrientation}} sets what these axes follow. {{ui:camera.sectionOrientationWorld}} takes the design's axes. {{ui:camera.sectionOrientationWorkplane}} takes the workplane's: Z then cuts parallel to it, X and Y square to it, and the position counts from its origin. With the workplane on a sloped face you cut parallel to that face, and the cut moves along when you move the workplane. {{ui:camera.sectionOrientationView}} turns the plane to face the screen: it takes away what lies in front, and the slider pushes it deeper into the design along your line of sight, for example to reach a buried part and click it. When you turn the view, the cut turns with it; zooming and moving the view leave it where it is. Switch off {{ui:camera.sectionFollowView}} to hold the cut still and look at the cut face from the side.
- {{ui:camera.sectionMoveWithCamera}}, under {{ui:camera.sectionFollowView}} and off to begin with, moves the cut the way Blender does: it keeps its distance in front of the camera, so zooming in cuts deeper, and the position is that distance. While a cut is on, the keys `[` / `]` move it 1 mm back or deeper ([[Shift]] / `{` `}`: 10 mm), and [[Alt]] with the mouse wheel does the same, with the panel open or closed; while the paint brush is out, the keys stay with the brush.
- {{ui:camera.sectionCoarse}} moves the plane across the whole design, {{ui:camera.sectionFine}} moves it a little either side of where it stands, for tenths of a millimetre. You can also type the position.
- {{ui:camera.sectionTop}} and {{ui:camera.sectionBottom}} beside the position put the plane just inside the top or the bottom of what you have selected, or of the whole design if nothing is selected, for example to measure right at a rim. On X and Y, and with the axes of the view, they read {{ui:camera.sectionMax}} and {{ui:camera.sectionMin}}.
- The button beside the axes shows the other side of the cut, {{ui:camera.sectionReset}} puts the plane back in the middle, and {{ui:camera.sectionShowPlane}} hides the blue plane.
- You can click and select what the cut lays open, inner walls included.
- {{ui:camera.sectionWorkplane}} puts the workplane on the cut. It lies on the plane of the section and faces out of the body that stays, like the face a cut leaves. If you then switch to the sketch, it starts exactly there, and the faint outline shows the cut, which you can draw along and snap to. That is how you sketch a lid that fits the cavity you opened with the section, for example. The button beside the axes chooses which side stays, and with it which way the workplane faces. You put the workplane back on the base plate as usual.
- {{ui:camera.sectionSketch}} starts a new sketch right on the cut, with the cut's outlines already in it as lines: a hole comes in as a true circle, a rounded corner as an arc. Change them, delete what you don't need, draw more, and finish: the body grows out of the cut towards the side that is cut away, so a part that has to fit another one, such as a lid, an insert or a gasket, starts from that part's own outline. The button beside the axes chooses that side. As for the SVG, only visible bodies count and holes are already taken off.
- {{ui:camera.sketchFromFace}}, the button next to {{ui:camera.placeWorkplane}}, does the same in one click, without the section view: click it, then click a flat face of a part. A new sketch starts on that face with its outline and every hole in it, the holes as true circles; only the part you clicked counts. Finish it and the body grows out of the face, so a plate or a lid that has to line up with the bolt holes of another part starts from those holes. [[Esc]] or a second click on the button cancels. The face is what hangs together over edges: what else lies in the same plane, such as a second face touching it only at a corner, or a cut the plane would make further into the part, stays out.
- {{ui:camera.sketchFromOutline}}, next to it, takes whole objects instead of one face: select one or more and click it. Their outline, seen straight onto the workplane, becomes a new sketch lying on the workplane, with the holes that go right through. With the workplane on the plate that is the outline from above; put the workplane on a side face first for the view from that side. Hidden objects stay out, and a selected hole cuts the others as in the export.
- {{ui:camera.sectionMeasure}} measures right on the cut: the outline shows in blue, and two clicks on it give the distance, plus its parts along the plane's two axes. Both points snap to the outline, corners first. When the second click lands anywhere on the opposite wall, it snaps square to the first point - so you read wall thickness, gaps and clearance without aiming exactly. A third click starts the next measurement, [[Esc]] ends measuring. That clears the points too, so they don't come back next time; the button with the bin beside the number clears them without ending measuring. Moving the plane clears the measurement. On a round outline, such as the cut through a cylinder or a hole, a small cross marks the centre and the centre snaps too. Click a point on the circle, then go near the point across from it: the second click lands exactly across the centre, and the number reads Ø, the diameter. From the centre to a point on the circle you get R, the radius. After a first point on a circle, a dashed ring marks the point across, and it catches the pointer from a little farther away.
- {{ui:camera.sectionExportSvg}} saves the outlines on the cutting plane as an SVG at 1:1, for a laser, a plotter, a template or a gasket. An X cut is seen from the right, a Y cut from the front, a Z cut from above. As in the export, only visible bodies go in, holes are already taken off, and bodies of the same colour are joined into one outline. Each colour stays its own path without a fill, so laser software keeps them apart as layers.

The tool window hangs on its button. If it covers something, drag it by its title bar anywhere on the workplane; it opens there next time too. Double-click the title bar or drop it at the button to put it back.

The X and [[Esc]] close the tool window; with a measuring running, [[Esc]] ends it first. The cut stays until you switch it off with {{ui:camera.sectionActive}}, click its button in the bar while the window is open, or go back to the design overview. While it is on, its button stays highlighted. Anything you place on the side that is cut away only shows once you switch the cut off. A tablet has no [[Esc]], so there the tool window has two more buttons: {{ui:camera.sectionBack}} ends the measuring if one is running and otherwise closes the tool window, and {{ui:camera.sectionConfirm}} closes the tool window in one step. A computer does not show them.

## The workplane

New shapes align with the workplane. At first that is the base plate with the grid. But you can put it on any surface, to place something on a side or a sloped face.

1. Press [[W]] or click {{ui:camera.placeWorkplane}}.
2. Move the mouse over a face of a body. It lights up.
3. A click puts the workplane there. Everything you add now sits on that face.

![The workplane on the slope of a wedge: its grid follows the slope, and the new cylinder stands upright on it.](shot:workplane-on-slope)

Click on the empty plate instead, and the workplane is the normal one again: the whole plate with its grid, the origin in the middle. Hold [[Alt]] while you click, and the workplane lies flat at the spot you clicked, on the snap grid. New shapes and a finished sketch, a revolved one too, then appear there rather than in the middle of the plate. While the workplane lies flat on the plate like this, the plate shows only its outline: two grids in the same plane would make a flickering pattern.

On a face the origin of the workplane otherwise snaps to the grid. Click close to a corner of the face and it sits exactly on that corner. Close to an edge it lies on the edge, and the grid lines up with it; that is how you choose the angle of the grid on purpose. Without a corner or an edge, the grid on a lying face runs parallel to the body, so on a turned box it is turned with it.

While placing, a click beside the plate or [[Esc]] returns the workplane to the base plate. Quicker still is {{ui:camera.resetWorkplane}}: the button with the downward arrow sits in the view bar below the eye while the workplane is not in its normal place. [[Shift]]+[[W]] puts it directly on the top face of the selected body. [[Alt]]+[[W]] puts it back on the base plate at any time, whether something is selected or not. If you hold [[Shift]] while clicking, the plane points the other way.

While a workplane sits on a face, an eye appears next to {{ui:camera.placeWorkplane}}. It hides the workplane without dropping it, for a clear look at the design: new shapes still land on that face, and rotating still turns about it. A click on the eye shows it again, and so does setting a new workplane. A box's size handles follow a workplane that stands on one of its sides too: the corner and edge handles lie on that face, and each one changes the box's own width, length or height that runs along it. The handle in the middle of the face changes the size across it. Several selected bodies follow a workplane on a wall, an underside, a slope or turned on a face too: they grow along its axes the way you pull a handle and stay on the face they stand on, with typed sizes as well.

To look straight at the workplane, press [[P]] or click {{ui:camera.lookOntoWorkplane}} next to {{ui:camera.placeWorkplane}} in the view bar. The view turns until you see the workplane square, from the side new shapes grow towards, with its origin in the middle. On the base plate that is the view from above.

## Build plates

When a design holds more than one plate can print, a box with its lid and inserts for example, it can have several build plates. Click {{ui:editor.tool.buildPlates}} in the {{ui:editor.group.arrange}} group, or choose {{ui:plates.moveTo}} in the menu of a right click on a body. A bar appears at the foot of the view with one button per plate; the number on it says how many bodies stand on the plate.

![Two build plates side by side, with one body on each.](shot:build-plates)

- Every plate is as large as the workplane, and the plates lie side by side to the right of the first one, 20 mm apart. A body belongs to the plate the middle of its footprint stands on, so dragging it across puts it on the other plate. A design holds up to 12 plates.
- A click on a plate in the bar looks at it, and new shapes, imported files and pasted parts then land on it. {{ui:plates.showAll}} looks at all of them. A double click on a plate, or {{ui:plates.rename}}, gives it a name such as "Lid", which is written on the plate. Double-clicking another plate in the 3D view, or {{ui:contextMenu.centreView}}, makes it the active plate.
- {{ui:plates.selectBodies}}, the button after {{ui:plates.remove}}, selects every visible body on the active plate. That is how a whole plate goes into another design: select it, press [[Ctrl]]+[[C]] to copy it or [[Ctrl]]+[[X]] to take it out, open the other design, click the plate it should go on and press [[Ctrl]]+[[V]]. The parts land on that plate laid out as they were. [[Delete]] empties the plate instead.
- A new sketch on the plate starts on the active plate too: the sketch area shows that plate with the bodies on it, and the finished body stands there.
- {{ui:plates.moveLeft}} and {{ui:plates.moveRight}} change the order, the bodies moving with their plate. {{ui:plates.remove}} takes the active plate away; its bodies go onto the first plate at the same spot. The next plate, or the one before it if it was the last, becomes active and the view turns to it.
- {{ui:plates.hide}} hides or shows every body on the active plate together with its plate surface when there are several plates, in one undo step ([[Ctrl]]+[[Z]]). [[Shift]] and a click hides all other plates or brings them back; hidden bodies are not exported.
- {{ui:plates.arrange}} lays the selected bodies, or all of them, out row by row on the plates, the largest first, 5 mm apart, and adds plates while they are needed. A body larger than a plate stays where it is.
  A selection starts on the plate it stands on, or on the active plate when it spans several, and goes on onto the following plates, never back onto earlier ones; what finds no room there stays where it is.
- {{ui:plates.perRow}}, the list beside it, sets how many plates stand in a row: eight plates can stand as two rows of four. The next row lies in front, and the bodies move with their plates; Undo restores the rows and the bodies together.
- {{ui:plates.export}} writes the active plate as a 3MF in one click, under the plate's name and whatever is selected. [[Shift]] and a click opens the export window with that plate chosen, for another format.
- With a printer chosen, every body is checked against its own plate, and the build height counts from the lowest body on that plate. A plate with a body that does not fit shows its number in red.
- In the properties, X and Y count from the middle of the body's own plate.

The export window then offers {{ui:export.plates}}: all plates in one file, side by side as in the design; one file per plate (STL, 3MF and OBJ), downloaded packed in a ZIP and with {{ui:export.saveToShared}} written into the folder as separate files; or a single plate, set where the first plate is. A slicer opens every file as one plate, so to print the plates one after another, take the files per plate. In OrcaSlicer, Arrange on a 3MF of all plates puts bodies too large to share a plate one to a plate. Moving bodies between plates, arranging them, ordering plates and removing a plate can be undone; adding an empty plate and naming a plate are kept with the design without an undo step.

## Grid and snapping

The grid shows the size of the plate. At the bottom right is the **snap step**: moving and scaling snap in steps of that size, for example 1 mm. Make it smaller for fine work and larger for rough arranging. {{ui:editor.tool.snapToGrid}} in the ribbon moves the selected shapes afterwards onto the nearest grid crossing. While moving, shapes also snap to other shapes, see [Selecting and arranging](chapter:select-and-arrange). Without the mouse: [[Alt]]+[[1]] to [[Alt]]+[[0]] pick that entry of the menu ([[Alt]]+[[1]] turns snapping off), and [[,]] and [[.]] make the step one size finer or coarser. This works in a sketch too.
A short click with the middle mouse button, without moving the mouse, opens the snap step menu right at the pointer, in a sketch too; holding the middle button and dragging still moves the view. In the 3D editor its title row has the mm / in switch too, so you change between millimetres and inches without it closing.

> **Tip:** Stop rotating the view when you fit parts together exactly. Use the number keys to go to the straight view from top or front and press [[O]] for the flat display. Then you see at once whether two edges are really flush.

### The settings window

The cogwheel in the title row ({{ui:editor.workspaceSettings}}) opens the settings. On the left are nine areas: {{ui:workspace.appearance}}, {{ui:workspace.controls}}, {{ui:workspace.output}}, {{ui:workspace.ribbon}}, {{ui:workspace.measurement}}, {{ui:workspace.workplane}}, {{ui:workspace.shapeDefaults}}, {{ui:workspace.history}} and {{ui:backups.settingsTitle}}. A change counts at once. {{ui:workspace.makeDefault}} at the bottom saves the current settings as the default, so that a new design starts with them. A file you open brings its own settings; {{ui:workspace.useMyDefault}} next to it puts your saved colours, grid, accuracy, snap grid and the rest on the open design, keeping its units and scale (accuracy and snap grid come along when the units match). If your default has a printer, that printer comes along with its plate size; without one the design keeps its plate and printer. {{ui:workspace.close}} at the top right closes the window. This part goes through the settings one by one. On the start page, {{ui:dashboard.settings}} at the top opens the same window without a design: there a change goes straight into your default for new designs, and the buttons that move settings between a design and the default are left out. The areas that belong to this browser, such as {{ui:backups.settingsTitle}}, are there too; only what needs an open design is missing: the list of earlier versions, the lists of ribbon buttons and favourites, {{ui:workspace.startViewUseCurrent}}, {{ui:workspace.fitTestMake}} and the recording of the 3D mouse.

{{ui:profiles.title}} above it keep several sets of settings, one for each printer for example. {{ui:profiles.save}} saves the settings of the window under a name, up to twelve in this browser; {{ui:profiles.apply}} puts them on the open design like {{ui:workspace.useMyDefault}}, the printer with its plate and the snap step included. The settings file carries them along.

{{ui:workspace.exportSettings}} next to it saves the settings of the window in a file (layerling-settings-<date>.json): the colours, grid, shadows, camera and shape defaults, together with the theme, toolbar size, view cube corner, shape colours and the play of each printer. On another computer, or after the browser lost its data, {{ui:workspace.importSettings}} reads the file again: it becomes your default for new designs and goes onto the open design like {{ui:workspace.useMyDefault}}. Your own keys from the keyboard shortcuts go along too.

{{ui:workspace.search}} above the areas finds a setting without knowing its area. Type **zoom**, and the settings that have to do with it stand on the right, from all areas one below the other, and can be changed there at once. Labels, hints and the choices of the menus are searched, and common other words find a setting too (mouse wheel, dark mode). The number beside an area says how many settings of it were found; a click on the area opens all of it with those settings marked. [[Esc]] or the cross empties the search.

### Appearance: theme and view cube

{{ui:workspace.theme}} sets the colour scheme of the whole program: {{ui:workspace.themeSystem}} follows your computer, the others are {{ui:workspace.themeLight}}, {{ui:workspace.themeSilver}}, {{ui:workspace.themeDark}} and {{ui:workspace.themeGraphite}}. You can also change it at the top right of the editor.

![The editor in the Silver colour scheme: neutral grey surfaces and a light work area.](shot:editor-silver)

{{ui:workspace.shapeColors}} puts the colour a new shape starts with on the pictures of the shape library (the colour of its kind, or the one you saved with {{ui:inspector.saveDefaults}}). Switch it off if you prefer grey pictures; your browser remembers the choice.

{{ui:workspace.viewCubePosition}} puts the view cube in another corner of the workplane: {{ui:workspace.viewCubePositionTopLeft}} (as it always was), {{ui:workspace.viewCubePositionTopRight}}, {{ui:workspace.viewCubePositionBottomLeft}} or {{ui:workspace.viewCubePositionBottomRight}}. In any corner but the top left, the view bar moves up into the spot the cube left. In the bottom right the cube stands just above the {{ui:inspector.snapGrid}} control. While the properties of a shape are open on the right, a cube on the right steps to the left of them. The corner is kept in this browser and holds for every design. On a narrow window, such as a phone, the setting is hidden and the cube stays in the top left.

{{ui:workspace.viewCentredOnOpenArea}} (on from the start) centres the 3D view on the part the properties panel on the right leaves open. Centred on the whole width, the model sits left of the middle and its lines run to a point behind the panel, so the horizon can look tilted although the view is not rolled. The panel's room is kept free while nothing is selected too, so selecting moves nothing; the view glides only when the panel is minimized, dragged loose or docked again. The choice holds for every design in this browser.

### Ribbon: size and buttons

{{ui:workspace.toolbarSize}} makes the buttons of the ribbon on top, its shape menu, the view bar on the left and the properties panel on the right smaller or larger: {{ui:workspace.toolbarSizeSmall}}, {{ui:workspace.toolbarSizeMedium}} (as it always was) or {{ui:workspace.toolbarSizeLarge}}. Small leaves more room for the workplane on a laptop; large is easier to hit on a big screen or with a finger. With large buttons more groups of the ribbon fold into one button when the window is too narrow for them; only when that is not enough, or with {{ui:editor.ribbonPin}}, do they go onto a second row. The size sits in the {{ui:workspace.ribbon}} tab of the settings, is kept in this browser and holds for every design.

{{ui:workspace.ribbonButtons}} takes the groups and buttons you never use out of the ribbon. Click a group to open its list: {{ui:workspace.ribbonGroupShown}} takes the whole group out, the tick next to a button just that button. {{ui:workspace.ribbonShowAll}} brings everything back. A group with no button left disappears and the others move up, so more of the ribbon fits in one row.

![The Ribbon page of the workspace settings with the list of groups and buttons that can be taken out of the ribbon.](shot:settings-ribbon)

What you take out only leaves the ribbon: the command search ([[Ctrl]]+[[K]]) still finds it, and its key still runs it. The arrows next to a group move it up or down the list, and so along the ribbon; {{ui:workspace.ribbonResetOrder}} brings back the order it came with. The arrows beside a button move it the same way inside its group. Help always stays. The Shapes group moves and can be taken out like any other; its panel still opens from the command search. The choice is kept in this browser and goes into the file of {{ui:workspace.exportSettings}}. It applies to the 3D editor; the sketch has a bar of its own. There {{ui:editor.group.clipboard}} and {{ui:editor.group.history}} stand at the front, as long as they stand before {{ui:editor.group.shapes}} in the 3D ribbon; moved behind {{ui:editor.group.shapes}}, they stay behind {{ui:sketch.group.select}}.

A group you have taken buttons out of shows a small arrow at its lower edge. Rest the mouse on it or tap it, and those buttons open below it, ready to use. In a folded group the arrow sits at the edge of the opened box. {{ui:workspace.ribbonMore}} above the list switches the arrow off. A group taken out as a whole has no arrow, nor does the simple mode.

{{ui:workspace.ribbonFold}}, below {{ui:workspace.ribbonGroupShown}} in a group's list, sets what the group does when the window has no room for all of them. {{ui:workspace.ribbonFoldAuto}} is how it comes: the groups used least fold first. {{ui:workspace.ribbonFoldAlways}} keeps the group folded into its one button even in a wide window, so it takes little room and is still at hand. {{ui:workspace.ribbonFoldKeep}} lets it fold only after all the others. {{ui:workspace.ribbonResetOrder}} brings back this choice too. {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}} and {{ui:editor.section.surface}} are four groups of their own: each moves, folds and can be taken out by itself. {{ui:workspace.ribbonFoldAll}} at the top of the list folds every group at once, so the ribbon stays short and each group opens under the mouse; {{ui:workspace.ribbonUnfoldAll}} undoes it.

The same works in the ribbon itself: right-click a group's name (on a tablet, hold it for a moment). The menu sets how the group folds, moves it left or right, takes it out of the ribbon or opens {{ui:ribbonMenu.settings}} A group taken out comes back in the settings. The simple mode has no such menu.

{{ui:favorites.title}} gathers the tools you use most from any group in one place. Right-click a button of the ribbon or a shape of the library and choose {{ui:favorites.add}}; on a tablet, hold it for a moment instead. The star beside a button in the list above does the same. The favourites stand as a group of their own beside {{ui:editor.group.file}}. Drag its name down into the view and they float over the view as a bar like the measure bar: its first button folds it, a drag on that button moves it, and let go over the ribbon it goes back there. The grip at its lower right corner sets how many buttons stand side by side, from one column to one row. Drag a favourite onto another to change the order (on a tablet, hold it for a moment, then move it), or right-click it. A favourite stays even when you take its button out of its own group. Everything is kept in this browser and goes into the file of {{ui:workspace.exportSettings}}. Unticking {{ui:workspace.ribbonGroupShown}} under {{ui:favorites.title}} in the settings takes the favourites out of the ribbon and hides them as a floating bar; the library keeps its favourites, and what you marked stays listed in the settings.

### Appearance: fast mode

{{ui:workspace.fastMode}} is for slower computers. It turns off shadows, edge lines on all bodies and the camera's inertia, and draws the view at screen resolution only. Your own settings are kept for later, and the switches it overrides say {{ui:workspace.offInFastMode}} while it is on. More about what helps on a slow computer is under "When layerling feels slow" below.

### Appearance: colours of the work area and the sketch

The colours of the work area are set under {{ui:workspace.appearance}}: {{ui:workspace.backgroundColor}} and {{ui:workspace.surfaceColor}} for the light theme (the dark themes keep their own), next to the grid colour under {{ui:workspace.workplane}}. Each colour is a button that shows the colour. A click opens a small window with the colour field, a row of ready colours, a field for the hex value and an arrow that puts the colour back to what layerling started with. [[Enter]] takes a typed hex value, and so does a click outside the window.

The sketch view has its own colours: {{ui:workspace.sketchBackground}} for the window round the sheet, {{ui:workspace.sketchPlateColor}} for the sheet under the grid, and {{ui:workspace.sketchGridColor}}, all for the light theme. {{ui:workspace.sketchGridMajorColor}} gives the darker grid lines of the sketch a colour of their own; without one they are drawn from the grid colour. {{ui:workspace.sketchMatch}} takes over the work area's colours in one click, the darker lines' too. The settings window also opens while you draw a sketch, where you see the new colours at once.

{{ui:workspace.classicLook}} sets the work area up as Tinkercad shows it: white ground, a pale blue millimetre grid with a darker line every centimetre, black edge lines, light from above with soft shadows. Every value can still be changed on its own afterwards. All of them start as layerling always looked, and what suits you depends on your monitor.

![The settings under Appearance: background and workplane colours for the light theme, and the switch for edge lines on all bodies.](shot:settings-appearance)

![The editor in the dark colour scheme. You set the colour scheme at the top right: System, Light, Silver, Dark or Graphite.](shot:editor-dark)

### Appearance: axis arrows and edge lines

{{ui:workspace.showAxes}} (on by default) draws three arrows at the front left corner of the plate: **X** in red to the right, **Y** in green to the back and **Z** in blue upwards, the way the position fields count. That is the right-hand rule Tinkercad, CAD programs and the slicers use too. With the workplane on a face they follow it. Switch them off here if they are in your way. While the arrows are on, the centre cross of the grid takes their colours too: the line along X red, the one along Y green, so on a small part you see at once which way each axis runs. In the sketch, the two zero lines take these colours too.

{{ui:workspace.edgeLines}} draws an outline on every body, in the colour of {{ui:workspace.edgeColor}} (black to begin with, as in Tinkercad): it helps when dark colours run into each other. It is off by default, and very large imported meshes are left out.

![Three dark bodies with edge lines switched on: the outlines keep them apart.](shot:edge-lines)

{{ui:workspace.strongHoles}} draws holes in a darker grey, less see-through and with a dark line round them. It helps when a hole is hard to find among see-through bodies. Unlike the edge lines it stays on in fast mode.

{{ui:workspace.holeOpacity}} below it sets how solid holes are drawn, from 10 to 90 percent. Lower lets you see better where a hole meets a body. At first it is automatic: 52 percent, or 72 with {{ui:workspace.strongHoles}}; a double-click on the slider goes back to that.

{{ui:workspace.holeColor}} replaces the grey of holes that are not grouped yet. {{ui:workspace.holeColorBody}} draws each hole in the colour it has as a solid, {{ui:workspace.holeColorCustom}} draws all of them in the colour you choose under {{ui:workspace.holeColorOwn}}. Coloured holes always have a dark line round them, so that you do not take them for see-through bodies, and {{ui:workspace.strongHoles}} then only makes them denser. Only the view changes, not the bodies and not what you export.

{{ui:workspace.surfaceOpacityBelow}} thins the workplane only while you look at it from below, from 100 percent (as from above) down to 0 percent, where only the grid stays. A double-click on the slider goes back to 100.

{{ui:workspace.flushFaces}} controls how faces lying in the same plane are drawn. {{ui:workspace.flushFacesHatch}} (the default) keeps the view calm and marks overlapping flat faces of selected bodies against all other visible bodies with diagonal hatching; curved faces and very fine meshes with more than 20,000 triangles are skipped. {{ui:workspace.flushFacesCalm}} uses the same small depth offsets so flush faces of holes, selected bodies and unselected bodies stay calm without flickering or marks. {{ui:workspace.flushFacesFlicker}} turns the depth offset off so flush faces flicker (the appearance varies by graphics card and browser). Holds for every design in this browser. Where faces of two bodies lie flush, a click on that spot selects the smaller body; only a hole, or else the body already selected, comes before it. The same body is also the one drawn there (except with {{ui:workspace.flushFacesFlicker}}).

### Appearance: light and shadows

{{ui:workspace.showShadows}} switches the cast shadows on and off. Two sliders set how the bodies are lit. {{ui:workspace.shadowStrength}} says how dark the cast shadows are, and {{ui:workspace.shadeContrast}} moves light from the even ambient light to the main light: towards "punchy" the shaded sides get darker and the shadows show more, towards "soft" everything gets flatter. At the top end the contrast gets very strong, so shaded sides and shadows turn really dark. {{ui:workspace.shadowSoftness}} makes the edges of the shadows soft instead of crisp. {{ui:workspace.lightAzimuth}} turns the main light round the plate (0° from the front, 90° from the right), and {{ui:workspace.lightElevation}} lifts it; at 90° it stands straight above the plate as in Tinkercad, and the shadows fall right under the bodies. {{ui:workspace.softLighting}} brings most of the light from where you look, turning with the view: no face is left dark, and a face of a dark colour that points up is no longer burnt out to white. The main light stays a little for the shadows, and the contrast slider still works. If a bright reflection still shows with the light set low, lift {{ui:workspace.lightElevation}} to 90°: it then looks like Tinkercad. {{ui:workspace.lightReset}} puts everything back.

### Appearance: measures on the workplane

{{ui:workspace.showMoveDimensions}} shows by how much you move while dragging or with the arrow keys, {{ui:workspace.showOriginDimensions}} the distances of the selection to the origin of the plate, also with several bodies selected. With {{ui:workspace.dimensionsAlwaysVisible}} these measures — and the height above the plate when a body does not sit on it — stay visible permanently, and not only while you drag. While a turned body is selected, its angles show below it on the workplane; {{ui:workspace.showRotationAngles}} switches that off. More in [Measuring and notes](chapter:measuring-and-notes).

### Controls: selecting and moving

{{ui:workspace.selectBeforeMoving}}: a body then has to be selected first, and only the next drag moves it. That helps when children or hurried hands touch bodies, and on a touch screen.

{{ui:workspace.frameByDirection}}: a frame dragged to the right selects only what lies completely inside it, one dragged to the left everything it touches (drawn dashed), as in SketchUp.

{{ui:workspace.doubleClickOpensSketch}} decides whether a double click on an extruded sketch opens the sketch again, as in Tinkercad, and {{ui:workspace.doubleClickOpensGroup}} whether a double click on a group or a bundle opens it for editing. {{ui:workspace.doubleClickCentersView}} decides whether a double click on empty workplane moves the view to that spot.

{{ui:workspace.objectSnap}} lets the edges and the centre of a shape snap to other shapes while you drag it; the grid menu at the bottom right has the same switch. {{ui:workspace.cruise}} makes a new shape hang on the mouse pointer and land on the face under it, like Cruise in Tinkercad; switched off, a new shape appears in the middle of the plate. More in [Selecting and arranging](chapter:select-and-arrange).
{{ui:workspace.snapHighlight}} (in the grid menu: {{ui:inspector.snapHighlight}}) makes a thin see-through pane stand on every line a shape snaps to while you drag or resize it, stronger where a whole face lines up. It is off until you switch it on.

{{ui:workspace.pasteCentered}}: A paste sets the parts in the middle of the workplane and drops them onto it, together, instead of where they came from. Useful for parts copied from other programs, which can land far from the plate.

{{ui:workspace.moveAlongShapeAxes}}: With a turned or tilted shape selected, the arrow keys, dragging and the red, green and up/down handles move it along its own axes instead of along the grid, and the pink guides line it up with shapes turned the same way. Hold [[J]] to move along the grid instead.

{{ui:workspace.showShapeWorkplaneWhileMoving}}: While a turned or tilted shape moves along its own axes ([[J]] held, or with {{ui:workspace.moveAlongShapeAxes}} on), a workplane lined up with the shape is shown. It is only a guide: the workplane and where new shapes go stay as they are.

### Controls: mouse and camera

{{ui:workspace.zoomSpeed}} is a slider from slow to fast: how fast the wheel and the trackpad zoom; the zoom buttons and keys keep their own small steps. {{ui:workspace.panSpeed}} is a slider from slow to fast too: how fast the view follows the mouse when you shift it; in the middle the point you grab stays under the cursor. {{ui:workspace.cameraInertia}}: after you let go of the mouse the view turns or shifts on for a moment and slows down gently. Switched off, it stops at once, as in Tinkercad and Fusion 360.

### Saving and export

{{ui:workspace.stlAsDownload}}: Chrome and Edge write an STL or 3MF into the same file each time. Switch this on to get a plain download instead: the browser then numbers the files, name (1).stl, name (2).stl.

{{ui:workspace.lylAsDownload}}: On some PCs the save dialog of Chrome and Edge hands back no file. Switch this on to leave it out: Export > LYL, [[Ctrl]]+[[S]] and Save as then always put the design into the Downloads folder.

{{ui:workspace.confirmTabClose}}: When a design is open, closing or reloading the tab brings up your browser's own question "Leave site?". Your designs are saved after every change either way, so the question is only a reminder. The wording is the browser's.

### Appearance: the view

{{ui:workspace.startInPerspective}}: the editor then opens in the perspective view, not in the flat one.

{{ui:workspace.startWithScrollbars}}: a design then opens with the view's scrollbars shown. It is saved with the design and with {{ui:workspace.makeDefault}}.

{{ui:workspace.showViewBar}}: switched off, the view bar is left out of the 3D editor; the sketch keeps its own. The measuring tools go with it unless {{ui:workspace.measureBar}} is on: then the tape measure, the framing square, the protractor and the section view stand in a bar of their own, which is moved by dragging its arrow and folded by clicking it. Both are kept in this browser, not in the design.

{{ui:workspace.viewBarOpensOnHover}}: a view bar folded away opens while the mouse is over its arrow and folds again shortly after the mouse has left it, unless one of its tools is in use. A click on the arrow while it is open like this keeps it open. It works with the mouse only; on a touch screen a tap opens the bar as before.

{{ui:workspace.showStepNotices}}: after a step such as a union, a short message at the top left of the view says what was done and offers {{ui:shortcuts.undo}}. Switched off, these messages stay away; messages that want something from you or report a problem still appear, and {{ui:editor.tool.undo}} in the ribbon still names the step when you point at it.

{{ui:workspace.showHoverHints}}: the small labels that appear when the mouse rests on a button, a handle or an arrow. Switched off, they stay away everywhere; the question marks and the command search ([[Ctrl]]+[[K]]) still explain the tools. With them off, {{ui:workspace.hoverHintsOffOnWorkplaneOnly}} below keeps the labels in the ribbon, the view bar and the windows and takes them away only over the 3D view and the sketch.

{{ui:workspace.showToolCards}}: Rest the mouse on a tool for a second, and a card says what it does, for many tools with a picture. Shapes in the library and many settings have a card too. {{ui:interactiveHelp.title}} ([[Shift]]+[[F1]]) shows the same text and picture on a click, on a tablet too.

{{ui:workspace.viewCubeKeepsTurn}}: a click on Top or Bottom of the view cube, or the keys 5 and 6, looks straight down or up and keeps the view turned as it stands, rounded to the nearest quarter turn. If you were looking at the plate from the right, the right side stays at the bottom. Off, as it starts, the front is always at the bottom.

{{ui:workspace.viewCubeLocksSideView}}: off by default. Switched on, a click on a side of the view cube, or the keys [[1]] to [[6]], holds the view flat to that side until you release it with [[Esc]], the lock or the same side again. Switched off, the view turns to that side and stays free to orbit right away. Holds for every design in this browser.

{{ui:workspace.startView}} sets the angle a new design opens in and {{ui:camera.home}} goes back to. Turn and zoom the view the way you like it, then click {{ui:workspace.startViewUseCurrent}}; {{ui:workspace.startViewStandard}} brings back the usual view from the front right. It holds for every design in this browser. A design you open again still opens the way you left it.

{{ui:workspace.overhangAngle}} is the angle from which a face counts as an overhang when you switch on Show overhangs in the visibility menu: those faces are hatched red and white. 30° is careful, 70° counts on good cooling of the print; 45° is the usual start. While they are shown, a line under the view says the steepest overhang and how many cm² need supports.

{{ui:workspace.booleanTriangleLimit}} limits how many triangles an imported mesh may have when you cut, merge or intersect it, because that is calculated in your browser. A mesh above the limit is not processed; simplify the mesh first, or raise the limit if your computer can take it. A higher limit can freeze the editor for a few seconds.

### Measurement: units, scale and snap steps

Under {{ui:workspace.measurement}} you set the {{ui:workspace.units}}, the unit that measures are shown in ({{ui:workspace.scale}}: millimetres, centimetres or metres in metric, inches or feet in imperial), how many decimal places a number shows ({{ui:workspace.accuracy}}), the {{ui:workspace.snapGrid}} that moving and resizing snap to and your own snap steps under {{ui:workspace.customSnapGrids}}.

Under {{ui:workspace.measurement}} in the settings you set the {{ui:workspace.units}}. With {{ui:units.imperial}}, layerling shows every measure in inches, on the shape, in the properties panel, on the tape measure and the ruler. The snap grid then offers steps from 1/64 to 1 inch, and the grid on the plate is drawn in inches (1/8 to 1 inch, 1/4 inch by default) with a stronger line on every whole inch (with the 1 inch grid, on every foot). Under {{ui:workspace.inchFormat}} you choose whether inches appear as fractions like in Tinkercad (1 5/8, rounded to 1/64 inch) or as decimals (1.625) with as many decimal places as set under {{ui:workspace.accuracy}}. You can type either, "1 5/8" included. A quick way between millimetres and inches is the small switch **mm | in** (a third button {{icon:BrickUnitIcon}} appears when the design holds building bricks or uses **stud** units) beside the {{ui:inspector.snapGrid}} at the bottom of the properties window: it changes the unit, the plate's grid and the snap step as the settings do, for this design.

Under {{ui:workspace.customSnapGrids}} in the same place you add snap steps of your own: a name and a size in millimetres, for example "Pin pitch 2.54 mm" for the spacing of DIP chips, pin headers and perfboard holes, or "MX Key Unit" with 19.05 mm for the spacing of keyboard keys. The snap step menu then offers that measure whole, halved and quartered (1 ×, ½ × and ¼ ×), so shapes can be moved by one pitch, half a pitch or a quarter pitch. If you want just the measure itself, untick {{ui:workspace.customSnapGridParts}} beside it; the menu then has only that one step. Custom steps are kept with the design and go along with {{ui:workspace.makeDefault}}. The menu lists them after the standard steps, in the order of the list: drag one by the grip in front of it, move it with the arrows beside the grip, or put them all from small to large at once with {{ui:workspace.customSnapGridSort}}.

{{ui:workspace.browserBackLeaves}}: the browser's Back leads from a design to the start page. Switch it off if a tilting mouse wheel or a side button of the mouse throws you out of a design by accident; Back then keeps the design open, and the Home button still leaves it. While you hold the middle button to move the view, Back is ignored in any case.

{{ui:workspace.cornerRulerColor}}: the arms, ticks and handles of the framing square take this colour, in every design in this browser. Without a colour of your own they are brown in the light colour schemes and orange in the dark ones; the round arrow in the colour field brings that back.

{{ui:workspace.startWithCornerRuler}}: every new design in this browser then starts with a framing square at the origin, see [Measuring and notes](chapter:measuring-and-notes). Designs you already have stay as they are, and a square you remove from a design stays removed. Below it, {{ui:workspace.startCornerRulerPlace}} offers {{ui:workspace.startCornerRulerPlace.origin}} or {{ui:workspace.startCornerRulerPlace.plateCorner}}: the square then spans the design's build plate, with its corner at the front left.

### Workplane: plate and printer

{{ui:workspace.printer}} sizes the workplane to the build plate of your printer and flags bodies that reach past it, see [Printing](chapter:printing). {{ui:workspace.showPlateLabels}} writes the design's name on the plate, and the printer's name and build volume when a printer is chosen.

{{ui:workspace.printerPlay}} is the room per side a printed pin needs to turn in a printed hole on your printer. {{ui:workspace.fitTestMake}} puts the fit test that measures it on the plate, and the clearance of new lids, nuts, tapped holes and other shapes that fit into each other, of the connectors of {{ui:editor.tool.split}} and of the clearance check then starts from it, see [Printing](chapter:printing). It is kept in this browser, not in the design.

{{ui:workspace.size}} gives the plate a size of your own, with {{ui:workspace.width}} and {{ui:workspace.length}} in millimetres or the unit you chose. The grid always runs through the origin, so the stronger lines lie on the axes whatever the plate measures.

### Workplane: grid

{{ui:workspace.showGrid}} shows or hides the grid on the plate. {{ui:workspace.gridBlockSize}} sets the spacing of its lines, and {{ui:workspace.gridMajorEvery}} whether the darker line comes every 5 or every 10 grid steps; {{ui:workspace.gridMajorColor}} gives that line a colour of its own, and the plate border takes it too, as does the centre cross while the {{ui:workspace.showAxes}} are switched off. {{ui:workspace.gridColor}} is the colour of the ordinary lines.

Every line of the grid grows wider as you zoom in, as in Tinkercad, and stays visible as you zoom out. If that is too much for you, switch off {{ui:workspace.gridLinesGrow}} and the lines stay one pixel wide at every zoom, as in the sketch.

If the grid has disappeared, say because a colour was set to that of the plate, {{ui:workspace.resetGrid}} at the end of the {{ui:workspace.workplane}} area brings its visibility, colours, spacing and line weight back to the standard, here and in the default saved with {{ui:workspace.makeDefault}}.

### Shape defaults

Under {{ui:workspace.shapeDefaults}} you choose a shape with {{ui:workspace.shape}} and set how it starts when you add it: its colour, width, length and height. The colour is the same one that {{ui:inspector.saveDefaults}} in the shape's properties keeps. {{ui:workspace.useAppDefaults}} takes the shape back to what the app starts it with. Shapes with settings of their own show them under {{ui:workspace.shapeDetails}}. The values apply to new shapes, not to those already on the plate. {{ui:workspace.customLimit}} sets a ceiling of your own for how large the handles and the properties may make that shape; left blank, the usual limits stay.

### Saved history

Under {{ui:workspace.history}} the slider {{ui:workspace.savedHistory}} sets how many completed actions stay available for Undo after you save or reopen a design. The default is 100 actions in a design. A lower limit permanently discards the older undo steps of the design.

## When layerling feels slow

layerling calculates and draws everything in your browser. On an older computer, with a weak graphics card or on several large screens the view can therefore feel sluggish. This helps:

- **{{ui:workspace.fastMode}}** under {{ui:workspace.appearance}} turns off at once everything that costs the view a lot: shadows, edge lines on all bodies and the camera's inertia. It also draws the view at the screen's own resolution only, which on high-resolution screens is up to four times fewer pixels. Your own settings are kept and apply again as soon as you turn it off.
- **The camera keeps turning:** When you let go of the mouse after turning, the view turns on for a moment and slows down gently. That is on purpose, not stutter. If you are used to Tinkercad or Fusion 360, turn off {{ui:workspace.cameraInertia}} under {{ui:workspace.controls}}, and the view stops at once.
- **Single switches:** Without fast mode you can also turn off just {{ui:workspace.showShadows}} or {{ui:workspace.edgeLines}}.
- **Use the graphics card:** In Chrome open `chrome://gpu` (in Edge `edge://gpu`). Next to "WebGL" it should say "Hardware accelerated". If it says "Software only", hardware acceleration is off in the browser's settings. On Windows you can also pick "High performance" for the browser under Settings → System → Display → Graphics, so it uses the real graphics card and not the weaker one in the processor.
- **Simplify large imported meshes:** A model of many hundred thousand triangles slows any view down. How to thin it out is in the chapter on files, under "Simplifying an imported mesh".
- **Close other tabs:** Every open layerling tab and every other 3D page shares the same graphics card.
