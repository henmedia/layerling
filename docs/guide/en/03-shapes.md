---
title: Placing and adjusting shapes
summary: The shape library, dimensions by number and by handle, colour, rotating, tapering and twisting.
---

Every part in layerling starts with a shape. From them you build everything else: shapes complement each other, cut each other out or are joined into a new shape.

## Adding a shape

Click {{ui:editor.addShape}} in the ribbon. The shape library opens.

![The shape library. Every little picture is rendered from the shape's real geometry.](shot:shape-menu)

The library is one list in sections, from {{ui:library.section.basic}} to {{ui:library.section.bricksAdapter}}, each with the number of shapes in it. A click on a section's name folds it away, and the browser keeps what you folded; the first time, all of them are open. On top, {{ui:library.recent}} holds the last four shapes you put in. The search field finds a shape by its name and by other words for it, in English and German too: "USB" finds the {{ui:shape.port}}. While you type, only the sections with a match show; an empty field brings your folded sections back as they were. {{ui:myShapes.title}} on top is a single line until you keep a shape there. {{ui:library.foldAll}}, under the search field, folds all sections at once and becomes {{ui:library.openAll}}; {{ui:library.chooseSections}} lets you tick which sections the library shows at all, for the ones you never use. A hidden section stays in the search, so its shapes are still easy to find, and the line at the bottom says how many are hidden and brings the choice back. Shapes marked as favourites also appear under {{ui:library.favorites}} right after {{ui:library.recent}}; {{ui:myShapes.title}}, {{ui:library.recent}} and {{ui:library.favorites}} can also be folded and hidden in {{ui:library.chooseSections}}, and folding {{ui:myShapes.title}} by hand hides its buttons too. For a printable overview of every shape with space for notes, see [All shapes at a glance](#all-shapes-at-a-glance).

The library closes after each shape you pick. Its title bar moves it, so you can put it where it does not cover the spot you are aiming at, over the properties panel for example; a double-click on the title bar puts it back under its button, and where you left it is kept in the browser. The pin in the title bar keeps the library open while you put several shapes one after the other. Its left, right and bottom edges and its two bottom corners pull its size, as wide and as high as your screen allows; the size is kept in the browser too, and a double-click on an edge sets it back. Pulled narrow, the library leaves out the names and shows only the pictures; the name appears when you point at a shape.

Pick a shape. It now hangs on the mouse pointer and lands where you click. Move it over a body and it lies down on the face under the pointer, sloped ones too, like Cruise in Tinkercad; over the empty plate it lands on the workplane. [[Esc]] cancels placing. A tool that waits for a click, such as the tape measure, the framing square, a note, {{ui:camera.placeWorkplane}}, {{ui:editor.tool.layFlat}} or the edge tools, is switched off when you pick a shape, so the click places the shape. The other way round, switching one of those tools on puts the shape down again. If you would rather have the shape appear in the middle of the plate, you can switch off placing by click in the settings (area {{ui:workspace.controls}}, switch {{ui:workspace.cruise}}).

On a face the shape snaps to the middle of that face when the pointer comes near it, as a corner or an edge snaps; hold [[Alt]] to set it down anywhere. Dragged from the library onto a face instead, it always lands in the middle of the face, or with [[Alt]] where you let go. The middle of a hole catches it the same way.

What the library offers:

- **{{ui:library.section.basic}}:** {{ui:shape.box}}, {{ui:shape.roundedBox}}, {{ui:shape.cylinder}}, {{ui:shape.shapedCylinder}}, {{ui:shape.slot}}, {{ui:shape.ellipse}}, {{ui:shape.polygon}} (three to twenty-four sides), {{ui:shape.wedge}}, {{ui:shape.cove}}, {{ui:shape.profileBar}}, {{ui:shape.roof}}, {{ui:shape.sphere}}, {{ui:shape.cone}}, {{ui:shape.curvedCone}} (its side bends inward into a trumpet like a pseudosphere or outward into a dome; {{ui:prop.curvedConeTop}} and {{ui:prop.curvedConeBend}} set it, and it can be hollowed out and filleted like any exact body), {{ui:shape.pyramid}} (with three to twenty-four sides, so three-sided too), {{ui:shape.trapezohedron}} (3 to 24 sides with twice as many flat kite faces; default 5 gives a ten-sided die, and with 3 sides and the height about 1.0607 times the width it forms a cube standing on its corner; {{ui:prop.trapezohedronTopFlat}} and {{ui:prop.trapezohedronBottomFlat}} cut either or both tips flat for diamond or gem shapes), {{ui:shape.gemstone}}, {{ui:shape.roundRoof}}, {{ui:shape.halfSphere}}, {{ui:shape.paraboloid}} (a dome that narrows to a rounded tip, its height falling with the square of the distance from the axis), {{ui:shape.head}} (a plain, smooth head or helmet blank without face, visor or eyeholes, to build a cosplay helmet or a mannequin from; {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} and {{ui:prop.headTop}} take it from an egg over a bell to a straight tube, it is as long as you make it, and it can be hollowed out, offset and cut with like any exact body), {{ui:shape.egg}} (one solid egg, or with {{ui:prop.eggParts}} two hollow halves to fill with sweets, which screw, slip or click together and stand side by side ready to print; {{ui:prop.eggWidest}}, {{ui:prop.eggBase}} and {{ui:prop.eggHole}} shape it further; {{ui:eggParts.crack}} and {{ui:eggParts.broken}} give it a jagged crack, as a groove round it or as two shells), {{ui:shape.torus}}, {{ui:shape.sector}} and {{ui:shape.arrow}}.
- **{{ui:library.section.vessels}}:** the {{ui:shape.loft}} from one outline to another, say from square to round, the {{ui:shape.tube}}, the {{ui:shape.bentTube}}, made of up to twelve straight pieces with bends in between, the {{ui:shape.vase}}, the {{ui:vase.purposePot}} and the {{ui:prop.vaseLamp}}.
- **{{ui:library.section.holes}}:** the {{ui:shape.counterbore}} and {{ui:shape.countersink}} for screw heads, the {{ui:shape.teardrop}} for horizontal holes and the {{ui:shape.port}} for USB, HDMI, DisplayPort and RJ45 sockets. The {{ui:threadInsert.title}} and {{ui:magnetPocket.title}} cut their holes directly into the body you selected; they are not dragged into the design. With the {{ui:shape.keyhole}} a part hangs on a nail or a screw in the wall.
- **{{ui:library.section.connections}}:** {{ui:shape.thread}} (threaded rod, screw, nut and tapped hole), the {{ui:shape.washer}} (ISO 7089), the {{ui:shape.finishingWasher}} under a countersunk screw, the {{ui:shape.turningKnob}} (star, wing, pointer or fluted grip for a bought bolt, nut, insert or shaft), the print-in-place {{ui:shape.hinge}}, the {{ui:shape.foldingHandle}} (a carry handle that folds flat, printed in place), the {{ui:shape.dovetail}} and the {{ui:shape.pipeClamp}}. More in [Threads and mechanics](chapter:threads-and-mechanics).
- **{{ui:library.section.enclosure}}:** the {{ui:shape.screwBoss}} for heat-set inserts and self-tapping screws, the {{ui:shape.snapFit}} with its catch, the {{ui:shape.latch}} and the {{ui:shape.rib}} or gusset. More in [Threads and mechanics](chapter:threads-and-mechanics).
- **{{ui:library.section.mechanics}}:** {{ui:shape.spring}}, {{ui:shape.gear}}, {{ui:shape.wormGearSet}}, the {{ui:shape.hirth}}, the {{ui:shape.pulley}}, the {{ui:shape.ropePulley}}, the {{ui:shape.knurl}} for grips and the {{ui:shape.bearing}}.
- **{{ui:library.section.machineParts}}:** The {{ui:shape.stepperMotor}} is a NEMA 17 motor true to size, to build a mount or a case around. The {{ui:shape.linearRail}} is an MGN9 or MGN12 rail true to size with its carriage.
- **{{ui:library.section.systems}}:** {{ui:shape.gridfinity}} bins and baseplates, the {{ui:shape.toolInsert}}, the {{ui:shape.sbcBoard}}, a single-board computer true to size to build a case around, the {{ui:shape.fan}}, radial blowers and axial fans whose screw holes and air openings can reach through a wall, the {{ui:shape.vesaPlate75}}, the {{ui:shape.energyChain}} and the {{ui:shape.marbleTrack}} for marble runs.
- **{{ui:library.section.wallSystem}}:** the {{ui:shape.skadis}}, {{ui:shape.skadisBin}}, {{ui:shape.skadisCup}} and {{ui:shape.skadisBoard}} for pegboards with 5 × 15 mm slots on a 40 mm grid, plus {{ui:shape.skadisRail}}, {{ui:shape.skadisRailPeg}}, {{ui:shape.skadisOpenGrid}}, {{ui:shape.skadisOpenGridSnap}}, {{ui:shape.skadisOpenGridConnector}}, {{ui:shape.skadisTClip}}, {{ui:shape.skadisTClipSeat}}, {{ui:shape.skadisJoiner}}, {{ui:shape.skadisEdgeJoiner}} and {{ui:shape.skadisSnapPeg}}, and the {{ui:shape.frenchCleat}} for any wall and the {{ui:shape.shelfConnector}} for joining boards into a shelf unit. More in [Threads and mechanics](chapter:threads-and-mechanics).
- **{{ui:library.section.lettering}}:** {{ui:shape.text}}, also along a circular arc or a curve of your own, {{ui:shape.braille}}, the {{ui:shape.nameTag}}, the {{ui:shape.iconTag}} and the {{ui:shape.qrCode}}. More in [Text](chapter:text).
- **{{ui:library.section.decorative}}:** {{ui:shape.star}}, {{ui:shape.heart}}, {{ui:shape.crescent}}, {{ui:shape.patties}}, a plate with a pattern for stencils and stamps, and the {{ui:shape.pictureFrame}}. {{ui:shape.lithophane}} shows a photo when light shines through it, and {{ui:shape.lithophaneStand}} holds it up.
- **{{ui:library.section.helpers}}:** the {{ui:shape.ruler}}, which is only a measuring tool and never shows up in an export.
- **{{ui:library.section.architecture}}:** {{ui:shape.archPart}} (in nine styles for windows, doors, roofs and signs), {{ui:shape.houseRoof}}, {{ui:shape.corrugatedSheet}}, {{ui:shape.windowFrame}}, {{ui:shape.cagedLadder}}, {{ui:shape.latticeTower}}, {{ui:shape.entryStairs}} and {{ui:shape.gratingPlatform}}.
- **{{ui:library.section.bricks}}:** clamping bricks of the common stud system in every size: {{ui:brick.entry.plate}}, {{ui:brick.entry.tile}}, {{ui:brick.entry.jumper}}, {{ui:brick.entry.corner}}, {{ui:brick.entry.baseplate}}, {{ui:shape.brick}}, slopes, {{ui:brick.entry.ridge}}, {{ui:brick.entry.round}}, {{ui:brick.entry.cone}}, {{ui:brick.entry.arch}}, {{ui:brick.entry.steps}}, {{ui:brick.entry.gutter}}, {{ui:brick.type.figure}}, {{ui:brick.type.movingFigure}}, {{ui:brick.entry.pinHole}}, and large and mini bricks.

You get a triangle in two ways: the {{ui:shape.polygon}} with three sides is an isosceles triangle, the "Roof" of Tinkercad, and the {{ui:shape.wedge}} is a right triangle. Both are true triangular prisms. For a triangular hole, copy the shape, make the copy smaller, mark it as a hole and line it up with {{ui:editor.tool.centerOnWorkplane}} or {{ui:editor.tool.align}}. {{ui:editor.tool.align}} centres a three-sided {{ui:shape.polygon}} on its own geometric centre rather than its bounding box, while {{ui:editor.tool.centerOnWorkplane}} and {{ui:shape.wedge}} use the bounding box, the smallest box that encloses the shape, so a halved square still counts as a whole square. The command search ([[Ctrl]]+[[K]]) also finds both shapes under "triangle", and the polygon under "roof". The wedge's properties also show {{ui:prop.wedgeAngle}}, the angle of its slope to the plate. Type an angle and the height changes to match at the same width, which is handy for setting a face workplane at an angle.

The {{ui:shape.cove}} is a strip for an inside corner: two flat sides lie against the walls, and the side between them is hollow. With {{ui:prop.width}} and {{ui:prop.height}} equal the hollow is a quarter circle that runs into both walls smoothly, as a rounded inside edge does; {{ui:prop.coveRadius}} makes it flatter. Left to itself the hollow runs out to nothing at both ends; {{ui:prop.coveLand}} cuts the two thin ends square, so they can be printed and a fillet has an edge to take. It lies along its length like the {{ui:shape.wedge}} and is an exact body, so chamfers, fillets and the STEP export work on it.

The {{ui:shape.roof}} in the library is that polygon with three sides, put in already lying on one flat side like a roof, with the corner on top. The handle on top changes the height of the triangle while its base stays on the plate, the handles at the bottom its width and length. Its three sides stay as they are; for another number of sides take the {{ui:shape.polygon}}.

On the {{ui:shape.pyramid}}, {{ui:prop.length}} and {{ui:prop.width}} follow when you change {{ui:prop.sides}}, so a base with equal sides keeps them equal: 20 mm wide with three sides, every side of the triangle is 20 mm long. The tip, or the flat top, stands over the middle of the base. A pyramid with an odd number of sides from an older design keeps its look until you change {{ui:prop.sides}} once.

The {{ui:shape.slot}} can be narrower at one end than at the other, say for a guard over a belt between two pulleys. Under {{ui:inspector.properties}} set {{ui:prop.slotSmallEnd}}; the large end is as wide as the capsule, and the sides run straight from one arc to the other. {{ui:prop.slotCentreDistance}} is the distance between the two arcs' centres, that is how far apart the pulleys are. Change the small end and the centre distance stays, the capsule getting longer or shorter. The tapered capsule stays an exact body too, for fillets and STEP.

The {{ui:shape.sector}} is a disc that you cut back with the {{ui:prop.sectorAngle}} (1 to 360°) like a clock hand, from twelve o'clock clockwise. The {{ui:prop.innerDiameter}} turns it into a ring or a ring segment (at 0 the piece stays solid), and {{ui:prop.sectorEndRadius}} rounds the two ends up to a half circle: that gives a curved slot, for example for monitor mounts and other parts that turn and get clamped. Switch {{ui:prop.sectorRound}} off and the circles become polygons with the number of {{ui:prop.sides}} you set (3 to 64, a corner at twelve o'clock), for example a slice of a hexagon. You set the diameter and the height as on the cylinder. The frame stays the full circle, so the shape turns about the circle's middle.

The {{ui:shape.cylinder}} can be cut back the same way: below 360° its {{ui:prop.cylinderAngle}} leaves a slice like a piece of cake, from twelve o'clock clockwise. The settings that do not apply to a slice, such as the sides, are hidden then. The slice stays an exact body.

{{ui:prop.boxFrame}} turns the {{ui:shape.box}} into an open frame in one step: only the bars along its twelve edges stay. {{ui:prop.boxFrameX}}, {{ui:prop.boxFrameY}} and {{ui:prop.boxFrameZ}} set the opening, which goes through in all three directions; what is left of the width, length and height makes the bars, 2 mm thick to start with. A box that is sloped, narrowed or tapered cannot be a frame, so the switch is greyed out there. The frame stays an exact body for fillets and STEP. An opening of 0 leaves out the cuts that need it: with {{ui:prop.boxFrameZ}} at 0 the box becomes a square tube. A {{ui:shape.roundedBox}} can be a frame too: its corner rounding rounds the frame's upright outer edges, its top and bottom rounding the outer edges round the top and the bottom, and every opening stays at least that far from the sides, the top and the bottom. Besides the corner dot, a dot on the front sets the rounding of the top edges; on a plain {{ui:shape.box}} its first pull makes a {{ui:shape.roundedBox}} of it. In the properties of a plain {{ui:shape.box}}, {{ui:prop.cornerFillet}} and {{ui:prop.topBottomFillet}} do the same as the two dots, with a number. The corners of all three openings, on all six faces, round at once: like the outside corners while {{ui:prop.boxFrameInnerLinked}} is on; switched off, {{ui:prop.boxFrameInnerRadius}} rounds them on their own, each opening up to half its narrower side. With {{ui:prop.boxFrameInnerEach}} each opening gets its own slider: top and bottom, front and back, left and right. On a square tube, with {{ui:prop.boxFrameZ}} at 0 and rounded corners, {{ui:prop.boxFrameEven}} keeps the wall as thick at the corners as along the sides, and the wall may then be thinner than the {{ui:prop.cornerFillet}}; switched off, it is never thinner than that.

The {{ui:shape.polygon}} has the {{ui:prop.cornerFillet}} slider under {{ui:prop.sides}} and a drag dot on the model, like the {{ui:shape.roundedBox}}. One radius applies to every corner, for any number of sides. It is given in millimetres, so a stretched polygon keeps round corners; the largest value is where neighbouring roundings meet, and 0 is the plain polygon.

{{ui:prop.polygonFlat}} turns the polygon by half a side, so that a flat side faces the front instead of a corner. Length and width are measured over the frame round the polygon: an octagon normally touches it with four corners, so both read from corner to corner; with the switch on it touches it with four flat sides and both read from flat to flat, the measure a wrench has. A hexagon then has its flat sides in front and behind instead of left and right. Turning the switch keeps the body as it is and changes the two numbers with it.

## All shapes at a glance

Every shape of the library in its sections, with its picture and name. The button above the list prints this overview on its own or saves it as a PDF; on the printout there is a line under each shape for notes of your own.

Every shape with every setting, its range and what it does is also in the [shape catalogue (PDF)](https://layerling.com/downloads/layerling-shapes.pdf).

{{shape-sheet}}

**{{ui:library.section.basic}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.box}} | A rectangular block for walls, plates and housings. Switch on {{ui:prop.boxFrame}} for an open 12-bar frame, or round the edges with {{ui:prop.cornerFillet}}. |
| {{ui:shape.roundedBox}} | A box whose side, top and bottom edges are already rounded. Use {{ui:prop.cornerFillet}} and {{ui:prop.topBottomFillet}} for softer edges, or switch on {{ui:prop.boxFrame}} for a rounded frame. |
| {{ui:shape.cylinder}} | A round column, disc or peg. Lower {{ui:prop.cylinderAngle}} below 360° to cut a pie slice out of it. |
| {{ui:shape.shapedCylinder}} | A cylinder whose top and bottom bulge outward or curve inward into domes, bowls or lenses. {{ui:prop.shapedOpening}} turns it into a ring. |
| {{ui:shape.slot}} | A rounded bar or long hole with half-round ends, also handy for belt guards. {{ui:prop.slotSmallEnd}} makes one end narrower while keeping {{ui:prop.slotCentreDistance}}. |
| {{ui:shape.ellipse}} | An oval column or disc whose length and width can be set separately. |
| {{ui:shape.polygon}} | An even-sided column with 3 to 24 sides for triangles, hex nut pockets and multi-sided posts. {{ui:prop.polygonFlat}} turns a flat side to the front. |
| {{ui:shape.wedge}} | A right-angled triangle block for ramps, braces and angled mounts. Type a {{ui:prop.wedgeAngle}} and the height adjusts automatically at the same width. |
| {{ui:shape.cove}} | A hollow curved strip that rounds an inside corner where two walls meet. {{ui:prop.coveLand}} squares off the thin edges so they print cleanly. |
| {{ui:shape.profileBar}} | A beam with an I, T, U, C, Z, L, DIN rail, slotted extrusion or slot-insert cross-section, chosen under {{ui:prop.profileBarType}}. |
| {{ui:shape.sphere}} | A full ball for knobs, ball joints and round caps. |
| {{ui:shape.cone}} | A pointed or flat-topped cone for funnels, feet and nozzles. Keep {{ui:prop.topRadius}} at 0 for a sharp tip, or raise it for a flat top. |
| {{ui:shape.curvedCone}} | A cone whose side curves inward like a trumpet or outward like a dome, shaped with {{ui:prop.curvedConeBend}}. |
| {{ui:shape.pyramid}} | A 3- to 24-sided pyramid whose base stays even-sided when you change {{ui:prop.sides}}. Raise {{ui:prop.topWidth}} above 0 for a flat top. |
| {{ui:shape.trapezohedron}} | A 6- to 48-sided gem or game-die shape with diamond-shaped faces, starting as a ten-sided die. {{ui:prop.trapezohedronTopFlat}} and {{ui:prop.trapezohedronBottomFlat}} cut either tip flat. |
| {{ui:shape.gemstone}} | A decorative stone in round, emerald, princess, pear, marquise or cabochon cut. Switch on {{ui:prop.gemFlatBack}} to cut the bottom flat for glue-on printing. |
| {{ui:shape.roof}} | A pitched roof block lying flat on its base. Drag the top handle to change its peak height while the base stays on the plate. |
| {{ui:shape.roundRoof}} | A half-cylinder lying on its flat side for arches, tunnels and rounded lids. |
| {{ui:shape.halfSphere}} | A dome resting on its flat base for feet, buttons and rounded caps. |
| {{ui:shape.paraboloid}} | A smooth dome that narrows to a rounded tip, useful for reflectors, nose cones and feet. |
| {{ui:shape.head}} | A smooth head and helmet blank without facial features for cosplay helmets or stands. {{ui:prop.headCrown}}, {{ui:prop.headJaw}}, {{ui:prop.headNeck}} and {{ui:prop.headTop}} shape it from an egg to a tube. |
| {{ui:shape.egg}} | A solid egg or two hollow printable halves that screw, slip, click, hinge or crack apart under {{ui:prop.eggParts}}. {{ui:prop.eggBase}} lets it stand upright. |
| {{ui:shape.torus}} | A round ring or doughnut for handles, seals and loops. {{ui:prop.torusTube}} sets how thick the ring is, and {{ui:prop.torusHollow}} makes it a hollow pipe ring. |
| {{ui:shape.sector}} | A flat pie slice, ring arc or curved slot cut by {{ui:prop.sectorAngle}}. Add {{ui:prop.innerDiameter}} for a ring segment and {{ui:prop.sectorEndRadius}} to round the ends. |
| {{ui:shape.arrow}} | A flat arrow for marking direction on knobs, lids and housings. Switch {{ui:prop.arrowStyle}} between {{ui:arrow.straight}} and {{ui:arrow.curved}}, or add {{ui:prop.arrowDouble}}. |

**{{ui:library.section.vessels}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.loft}} | A smooth transition between two different outlines, such as square to round for hose adapters. Set {{ui:prop.loftWall}} for a hollow duct and {{ui:prop.loftSmooth}} for an S-curve. |
| {{ui:shape.tube}} | A straight hollow pipe or sleeve with round, square, hex or octagon profiles. Enter any two of {{ui:prop.outerDiameter}}, {{ui:prop.innerDiameter}} and {{ui:prop.bentTubeWall}} and the third follows. |
| {{ui:shape.bentTube}} | A pipe or U-channel built from up to twelve straight pieces and bends for ducts and cable runs. A U-channel can also get a {{ui:prop.uChannelLid}}. |
| {{ui:shape.pipeFitting}} | An elbow (15° to 180°), coupler, tee or wye (30° to 60°) for exhaust, dust collection and hose adapters. Each end can be a socket ({{ui:pipeFitting.connection.socket}}) with a stop or a spigot ({{ui:pipeFitting.connection.spigot}}), in any mix of sizes. |
| {{ui:shape.vase}} | A vessel with custom outline, ribs, twist and surface patterns for vases and baskets. Switch on {{ui:prop.vaseVaseMode}} for single-wall spiral printing. |
| {{ui:vase.purposePot}} | A plant pot with {{ui:prop.vaseDrainHoles}} in the bottom and an optional matching {{ui:prop.vaseSaucer}}, inner pot or wall mount. |
| {{ui:prop.vaseLamp}} | A support-free lampshade in cone, bell, dome, lantern or drum form with a socket holder or lamp base. {{ui:prop.vaseLampBulb}} checks whether your bulb fits inside. |

**{{ui:library.section.holes}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.counterbore}} | A stepped {{ui:inspector.hole}} that sinks a socket-head screw (DIN 912) below the surface. Pick {{ui:prop.screwHoleSize}} or switch on {{ui:prop.screwHoleSlot}} for adjustment room. |
| {{ui:shape.countersink}} | A cone-shaped {{ui:inspector.hole}} that seats a countersunk screw (DIN 7991) flush with the surface. Switch on {{ui:prop.screwHoleBothSides}} to countersink a plate from both sides. |
| {{ui:shape.teardrop}} | A sideways screw {{ui:inspector.hole}} with a pointed 45° top so horizontal holes print cleanly without sagging or supports. |
| {{ui:shape.port}} | A panel cutout {{ui:inspector.hole}} for USB, HDMI, DisplayPort, RJ45, audio, panel buttons, XT60 or D-Sub plugs. Pick {{ui:prop.portPreset}} and add {{ui:prop.portClearance}} so plugs fit printed walls. |
| {{ui:shape.keyhole}} | A keyhole {{ui:inspector.hole}} for the back of a part so it slips over a wall screw or nail and hangs flush. |
| {{ui:threadInsert.title}} | Cuts a matching blind hole for a heat-set brass insert straight into the selected body. Pick {{ui:threadInsert.size}} and click a face to place it. |
| {{ui:magnetPocket.title}} | Cuts a recessed pocket with a smaller glue well underneath for a round magnet straight into the selected body. Pick {{ui:magnetPocket.size}} and click a face to place it. |

**{{ui:library.section.connections}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.thread}} | Builds a threaded rod, screw, nut or tapped {{ui:inspector.hole}} in metric, inch, pipe or bottle sizes under {{ui:inspector.threadRole}}. Add {{ui:prop.clearance}} so printed threads turn smoothly. |
| {{ui:shape.washer}} | A flat round washer to ISO 7089 for spreading bolt load or spacing parts apart, sized via {{ui:prop.washerSize}}. |
| {{ui:shape.finishingWasher}} | A domed collar washer that gives a countersunk screw a neat seat on wood or panels, sized with {{ui:prop.screwHoleSize}}. |
| {{ui:shape.turningKnob}} | A hand-tightening knob for a bought bolt, nut, insert or shaft. Pick the outer shape under {{ui:prop.turningKnobGrip}} and the fastener pocket under {{ui:prop.turningKnobCenter}}. |
| {{ui:shape.hinge}} | A print-in-place hinge in pin, pinless, cone, lift-off or snap-on style with optional screw holes. {{ui:prop.hingeClearance}} keeps it moving freely, and {{ui:prop.hingeAngle}} previews how it folds. |
| {{ui:shape.foldingHandle}} | A print-in-place carry handle that folds flat onto a wall or into a recessed tray under {{ui:foldingHandle.mount}}. {{ui:foldingHandle.play}} sets how easily the hinge breaks free. |
| {{ui:shape.dovetail}} | A sliding wedge joint that locks two parts together along one direction. Duplicate it as a {{ui:inspector.hole}} with {{ui:prop.dovetailClearance}} to cut the matching slot. |
| {{ui:shape.pipeClamp}} | A clamp that holds one or two pipes or cables. Switch {{ui:pipeClamp.parts}} between {{ui:pipeClamp.onePiece}}, {{ui:pipeClamp.twoHalves}}, {{ui:pipeClamp.strap}} and {{ui:pipeClamp.pClip}}. |

**{{ui:library.section.enclosure}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.screwBoss}} | A round post with a chamfered screw hole for heat-set inserts or self-tapping screws inside enclosures. Pick {{ui:prop.screwBossFastener}} and add {{ui:prop.screwBossGussets}} to brace tall posts. |
| {{ui:shape.snapFit}} | A springy snap hook with its matching catch so lids click shut without screws. Pick {{ui:prop.snapFitPart}} to place both or either half, and use {{ui:prop.snapFitRetainAngle}} for a permanent or releasable hold. |
| {{ui:shape.latch}} | An external box latch made of two wall pins and a snap-on clip. Choose {{ui:prop.snapFitPart}} for both together or pins and clip separately, and match the lid seam with {{ui:prop.latchSpacing}}. |
| {{ui:shape.rib}} | A straight stiffening rib or triangular corner brace that strengthens thin walls and floors. Switch on {{ui:prop.ribFoot}} for a wider base against warping. |
| {{ui:shape.panelScale}} | Graduated ticks and upright numbers for electronics front panels in {{ui:panelScale.type.dial}} or {{ui:panelScale.type.linear}} style under {{ui:panelScale.type}}. Switch to {{ui:inspector.hole}} to recess it, and use {{ui:panelScale.addShaftHole}} or {{ui:panelScale.addSliderSlot}} for a matching panel cutout. |

**{{ui:library.section.mechanics}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.spring}} | A coil, flat wave or clock-style spiral spring for printed parts that flex, chosen under {{ui:prop.springForm}}. |
| {{ui:shape.gear}} | Builds spur, helical, herringbone, bevel, internal ring, rack, worm, worm wheel and ratchet gears under {{ui:inspector.gearType}}. Mating gears need the same {{ui:prop.gearModule}} to mesh. |
| {{ui:shape.wormGearSet}} | Places a matching worm and curved worm wheel already lined up in mesh for compact right-angle drives with high gear reduction. |
| {{ui:shape.hirth}} | A toothed coupling disc that locks together with a flipped copy of itself at fixed angles. Switch {{ui:prop.hirthProfile}} to {{ui:hirth.profileSaw}} for a one-way ratchet. |
| {{ui:shape.pulley}} | A GT2/HTD/T5/AT5 timing-belt or V-belt pulley with flanges, hub and motor-shaft or bearing bore. Choose the belt type under {{ui:prop.pulleyGroove}} and add a bearing seat under {{ui:prop.pulleyBearing}}. |
| {{ui:shape.ropePulley}} | A grooved pulley wheel with a round channel and side flanges for cords, strings and cables, with an optional {{ui:prop.pulleyBearing}}. |
| {{ui:shape.knurl}} | A round grip cylinder with straight, crossed or soft round grooves for knobs and tool handles, chosen under {{ui:prop.knurlPattern}}. |
| {{ui:shape.bearing}} | A print-in-place plain bearing of two captive rings that turns without supports. Pick a {{ui:prop.bearingPreset}} such as 608 and tune {{ui:prop.bearingClearance}} for your printer. |

**{{ui:library.section.machineParts}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.stepperMotor}} | A true-to-size NEMA 17 stepper motor template for designing mounts and housings. Switch it to a {{ui:inspector.hole}} with {{ui:stepperMotor.clearance}} and {{ui:stepperMotor.pilotReach}} to cut motor openings automatically. |
| {{ui:shape.linearRail}} | A true-to-size MGN9 or MGN12 rail with its carriage for designing printers and other machines. Drag the carriage along the rail, and switch either to a {{ui:inspector.hole}} to cut its seat and screw holes. |

**{{ui:library.section.systems}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.gridfinity}} | Modular Gridfinity storage bins, trays and baseplates on the 42 mm grid, with dividers, labels, scoops and stacking lips, chosen under {{ui:prop.gridfinityType}}. |
| {{ui:shape.toolInsert}} | A custom organiser tray with pockets traced around tools from a photo or SVG, ready for a drawer or a {{ui:toolInsert.base.gridfinity}} base. |
| {{ui:shape.sbcBoard}} | True-to-size templates for Raspberry Pi, ESP32, Arduino and similar boards to build cases around. As a {{ui:inspector.hole}} with {{ui:sbcBoard.reach}}, its connectors cut straight through the case wall. |
| {{ui:shape.fan}} | True-to-size templates for radial blowers and axial fans (such as 5015 or 4010) for ducts and mounts. Set as a {{ui:inspector.hole}} with {{ui:fan.inletReach}} and {{ui:fan.outletReach}} to cut air and screw openings. |
| {{ui:shape.vesaPlate}} | A flat mounting plate with the 75 × 75 mm or 100 × 100 mm VESA four-hole layout for monitors and mini PCs, chosen under {{ui:vesaPlate.pattern}}. |
| {{ui:shape.energyChain}} | A print-in-place drag chain coiled in a spiral for guiding moving cables, with optional mounting ends. Pick {{ui:energyChain.size}} and tune {{ui:energyChain.pinPlay}} so the links move freely. |
| {{ui:shape.marbleTrack}} | Straight, curved or spiral track sections for marble runs and small toy cars, with alignment pin holes sized for filament. |

**{{ui:library.section.wallSystem}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.skadis}} | A pegboard hook plate for 5 × 15 mm slots on a 40 mm grid, plain or with J-hook, double arm, fork, shelf or pins under {{ui:prop.skadisHookStyle}}. {{ui:prop.skadisSnapLock}} keeps it from lifting off. |
| {{ui:shape.skadisBin}} | An open-top pegboard box with back hooks, optional label holder, grip notches and dividers. Switch on {{ui:prop.skadisSnapLock}} so it stays put when you reach in. |
| {{ui:shape.skadisCup}} | A round or oval pegboard cup with back hooks for pens, tools or spray cans. Set {{ui:prop.skadisFloor}} to 0 to turn it into an open ring holder. |
| {{ui:shape.skadisBoard}} | A printable pegboard with 5 × 15 mm slots on a 40 mm grid, wall spacers and lightweight patterns. Use {{ui:prop.skadisSplit}} when a board is larger than your print bed. |
| {{ui:shape.skadisRail}} | A backplate with vertical keyhole slots on a 25 mm grid that slides onto round or octagon wall pegs, chosen under {{ui:prop.skadisRailSlot}}. |
| {{ui:shape.skadisRailPeg}} | A single 20 mm round wall peg with a countersunk screw hole that matches {{ui:shape.skadisRail}}. Screw it to a wall or board to hang accessories. |
| {{ui:shape.skadisOpenGrid}} | A modular openGrid wall tile on a 28 mm cell grid with edge connector pockets. Pick {{ui:skadis.openGridFull}} or {{ui:skadis.openGridLite}} under {{ui:prop.skadisOpenGridType}}. |
| {{ui:shape.skadisOpenGridSnap}} | A flush-front clip that snaps into a 28 mm openGrid cell so you can group your own holder onto it. Match the board under {{ui:prop.skadisOpenGridType}} with {{ui:skadis.openGridSnapFull}} or {{ui:skadis.openGridSnapLite}}. |
| {{ui:shape.skadisOpenGridConnector}} | A double-ended clip that clicks into the edge pockets of two neighbouring openGrid boards to lock them edge to edge. |
| {{ui:shape.skadisTClip}} | A quarter-turn pegboard fastener that locks through a {{ui:shape.skadisTClipSeat}} into a 5 × 15 mm slot without supports. Pick {{ui:skadis.tClipStandard}} or {{ui:skadis.tClipFlush}}. |
| {{ui:shape.skadisTClipSeat}} | The recessed socket that holds a {{ui:shape.skadisTClip}} on your own part. Switch on {{ui:prop.tClipSeatHole}} and set {{ui:prop.tClipSeatWall}} so grouping cuts the round mounting hole automatically. |
| {{ui:shape.skadisJoiner}} | A flat backplate with pegs that bridges the seam behind two pegboards so their 40 mm slot grid stays lined up. |
| {{ui:shape.skadisEdgeJoiner}} | A slim C-clip that slides over the outer rim where two pegboards meet without blocking any slots. |
| {{ui:shape.skadisSnapPeg}} | A single pegboard peg with a built-in top spring that clicks into one 5 × 15 mm slot and stays put when you lift items off. |
| {{ui:shape.frenchCleat}} | A pair of interlocking angled wall rails so heavy items hang securely and lift straight off. Pick both rails or one half under {{ui:frenchCleat.part}}. |
| {{ui:shape.shelfConnector}} | A U-channel bracket that joins wooden or printed boards into a shelf unit in corner, T, cross, straight or 3D-corner form under {{ui:prop.shelfConnectorType}}. |

**{{ui:library.section.lettering}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.text}} | 3D lettering in built-in or your own fonts. Switch on {{ui:prop.textCurved}} for a circular arc or {{ui:prop.textPath}} to wrap text along a free curve. |
| {{ui:shape.braille}} | Raised tactile Braille dots sized to ISO 17049 for labels and signs. Type your text and pick the translation under {{ui:braille.grade}}. |
| {{ui:shape.nameTag}} | A ready-made keyring or luggage tag with raised text, border and eyelet in printable colour layers. Switch on {{ui:nameTag.flush}} to print all colours flat face down. |
| {{ui:shape.iconTag}} | A printable badge or tag built from your own SVG, PNG or JPG icon in coloured layers, with optional count to fill a print plate. |
| {{ui:shape.qrCode}} | A 3D QR code for links, Wi-Fi login or contact cards, ready for two-colour printing. Choose code only, raised or engraved under {{ui:qrCode.style}}. |

**{{ui:library.section.decorative}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.star}} | A multi-pointed star for ornaments, stamps and cutouts. Change {{ui:prop.starPoints}} and {{ui:prop.starInnerSize}} to go from sharp rays to a chunky badge. |
| {{ui:shape.heart}} | A 3D heart for gifts, pendants and inlays. {{ui:prop.heartTipFillet}} softens the sharp bottom tip, and {{ui:editor.tool.cookieCutter}} turns it into a cookie cutter. |
| {{ui:shape.crescent}} | A crescent moon for jewellery, pendants and inlays. {{ui:prop.crescentThickness}} makes the arc thin or full, and {{ui:prop.crescentTipFillet}} softens the two pointed tips. |
| {{ui:shape.patties}} | A plate filled with repeating holes or raised figures (honeycomb, grid, stripes, hearts) for stencils, grilles and stamps. Pick {{ui:prop.pattiesPattern}} and {{ui:prop.pattiesMode}}. |
| {{ui:shape.pictureFrame}} | A printable frame with a back recess, rear plate, stand or wall hanger for photos and lithophanes. |
| {{ui:shape.lithophane}} | A photo as a thin plate that shows the picture when light shines through it: flat, curved, as a round lamp or as a lantern with four sides. {{ui:lithophane.load}} takes your own photo, and the card shows at once what it looks like lit. |
| {{ui:shape.lithophaneStand}} | A bar with a slot for a flat lithophane, or a round or square base for a lamp, with room for an LED tea light or an E27 or E14 socket. |

**{{ui:library.section.helpers}}**

| Shape | What it is for |
| --- | --- |
| {{ui:shape.ruler}} | A live measuring ruler that shows and edits the size of touching shapes right in the view and never exports. Stand it upright to measure heights. |

**{{ui:library.section.architecture}}**

| Shape | What it is for |
| --- | --- |
| {{ui:archPart.cat.cottage}} | English cottage doors, diamond-leaded windows, split stable doors, eyebrow dormers and stone chimneys for model houses, scaled for model-railway gauges. |
| {{ui:archPart.cat.klinker_stadthaus}} | Brick town-house windows, carriage gates, shopfronts, brick arches and wall capping for model layouts. {{ui:archPart.addCutout}} adds the matching wall opening. |
| {{ui:archPart.cat.viktorianisch}} | Victorian twin-arch windows, sash windows, English shopfronts, arcades and box-bay oriels for historic model buildings. |
| {{ui:archPart.cat.industrie}} | Cast-iron factory windows, mill gates, sliding doors, sawtooth skylights and hollow smokestacks for industrial models. {{ui:archPart.addCutout}} adds the matching wall opening. |
| {{ui:archPart.cat.western}} | Old West saloon batwing doors, false-front facades, veranda doors with canopies and pediment windows for Western dioramas. |
| {{ui:archPart.cat.gotik}} | Gothic pointed tracery windows, twin lancets, rose windows, gabled portals, arrow slits and gargoyles for castles and churches. |
| {{ui:archPart.cat.schilder}} | Historic hanging tavern brackets, heraldic shields, Western gallows signs and shop boards with your own text. Switch on {{ui:archPart.textBothSides}} for hanging signs. |
| {{ui:archPart.cat.klassisch}} | Classic European arch windows, shuttered and flower-box windows, round bullseyes, panelled doors, barn doors and bay windows. {{ui:archPart.addCutout}} adds the matching wall opening. |
| {{ui:archPart.cat.dach}} | Gable, triangular, barrel and shed roof dormers plus a hollow chimney that sit straight on sloped roofs. Match the roof slope with {{ui:archPart.roofAngle}}. |
| {{ui:shape.houseRoof}} | A complete model-house roof in gable, hip, half-hip, gambrel, mansard or shed style under {{ui:houseRoof.type}}, designed to print flat without supports. |
| {{ui:shape.corrugatedSheet}} | Corrugated metal roofing and siding in wave, trapezoid, rib, R-panel, Ag-panel or standing-seam form under {{ui:prop.corrugatedType}}. |
| {{ui:shape.windowFrame}} | A flat grid window frame with evenly spaced panes measured in millimetres for model buildings. |
| {{ui:shape.cagedLadder}} | An upright fixed ladder for model silos, tanks and industrial walls, with an optional {{ui:cagedLadder.cage}}. |
| {{ui:shape.entryStairs}} | A short flight of model-building entry steps with a top landing and optional handrails, in solid concrete or open wood under {{ui:entryStairs.style}}. |
| {{ui:shape.gratingPlatform}} | An industrial walkway deck with per-edge railings and optional ladder openings, in relief or open bar style under {{ui:gratingPlatform.grating}}. |
| {{ui:shape.latticeTower}} | The parts of an antenna mast that fit on each other: a lattice section, a top with a sleeve for a pipe, a base plate and a top plate. |

**{{ui:library.section.bricks}}**

| Shape | What it is for |
| --- | --- |
| {{ui:brick.entry.plate}} | A flat 1-plate-high clamping brick (3.2 mm) with studs on top and grip tubes underneath for floors and thin layers. |
| {{ui:brick.entry.tile}} | A smooth 1-plate-high clamping tile without top studs for finished floors, tops and clean borders. |
| {{ui:brick.entry.jumper}} | A flat offset plate whose top studs sit centred between grid spots so upper bricks shift by half a stud. |
| {{ui:brick.entry.corner}} | An L-shaped clamping corner plate that leads walls and trims cleanly around 90° corners. |
| {{ui:brick.entry.baseplate}} | A large flat 16 × 16 stud foundation plate with a solid underside that rests directly on a table. |
| {{ui:shape.brick}} | A standard 3-plate-high clamping brick (9.6 mm) on the 8 mm stud grid. Adjust {{ui:brick.play}} so printed bricks grip just right on your printer. |
| {{ui:brick.entry.slope}} | A classic 45° roof slope brick with one top stud row for pitched roofs and angled trims. |
| {{ui:brick.entry.slopeFlat}} | A gentle low-angle slope brick for shallow roofs, ramps and vehicle hoods. |
| {{ui:brick.entry.slopeSteep}} | A tall 6-plate-high steep slope brick for sharp gables, towers and steep walls. |
| {{ui:brick.entry.slopeInverted}} | An upside-down slope brick whose angled face slopes inward underneath for overhangs, arches and hulls. |
| {{ui:brick.entry.ridge}} | A double-sided pitched ridge brick that caps the peak where two roof slopes meet. |
| {{ui:brick.entry.round}} | A cylindrical 3-plate-high round brick for pillars, towers and tanks. |
| {{ui:brick.entry.roundPlate}} | A thin circular 1-plate-high round plate for lights, buttons and round layers. |
| {{ui:brick.entry.cone}} | A tapered round cone brick with a top stud for spires, rockets, chimneys and noses. |
| {{ui:brick.entry.arch}} | A spanning brick with a curved opening underneath for bridges, gateways and arcades. |
| {{ui:brick.entry.steps}} | A stepped clamping brick that rises one stud row at a time toward the back for miniature staircases. |
| {{ui:brick.entry.gutter}} | A stud-free channel brick with a trough along its top for roof gutters, tracks or cable guides. |
| {{ui:brick.type.figure}} | A one-piece miniature brick figure standing on two studs with a nose marking its front. Change {{ui:brick.plates}} to make a child or an adult. |
| {{ui:brick.type.movingFigure}} | A four-part brick figure laid out flat so its head turns and arms swing after clicking together. Tune {{ui:brick.play}} to make the snap joints tighter or looser. |
| {{ui:brick.entry.pinHole}} | A beam brick with horizontal round pin holes along its side for axles and connector pins. |
| {{ui:brick.entry.large}} | A double-scale clamping brick (16 mm stud spacing) for big, easy-to-grip blocks and sturdy builds. |
| {{ui:brick.entry.mini}} | A half-scale mini clamping brick (4 mm stud spacing) for compact micro models and fine detail. |

**{{ui:library.section.bricksBuild}}**

| Shape | What it is for |
| --- | --- |
| {{ui:brick.entry.window}} | A tall 4-stud-wide clamping window frame (9 plates high) that snaps straight into brick walls. |
| {{ui:brick.entry.windowWide}} | A wide 6-stud clamping window frame (6 plates high) for wide house fronts and shop windows. |
| {{ui:brick.entry.door}} | A full-height 4-stud clamping door frame (18 plates high) sized for brick figures to walk through. |
| {{ui:brick.entry.fence}} | A 4-stud-wide slatted clamping fence (3 plates high) for railings, yards and balconies. |

**{{ui:library.section.bricksMotion}}**

| Shape | What it is for |
| --- | --- |
| {{ui:brick.entry.gear}} | A small 2-stud clamping gear (16 teeth) with a cross-axle hole that meshes on the stud grid. Use {{ui:prop.boreRotation}} to line up the teeth on the axle. |
| {{ui:brick.entry.gearMedium}} | A medium 3-stud clamping gear (24 teeth) with a cross-axle hole; two of them mesh cleanly 3 studs apart. |
| {{ui:brick.entry.gearLarge}} | A large 5-stud clamping gear (40 teeth) with a cross-axle hole for slow, high-torque brick drives. |
| {{ui:brick.entry.wheel}} | A 3-stud brick wheel with a cross-axle hole for vehicles and pulleys, shaped to print flat. |
| {{ui:brick.entry.axleHole}} | A 2 × 2 clamping plate with a vertical axle hole centred between four studs so shafts pass straight down. |

**{{ui:library.section.bricksHinge}}**

| Shape | What it is for |
| --- | --- |
| {{ui:brick.entry.hinge}} | A compact 1 × 2 clamping hinge plate; print two, turn one around and push a piece of 1.75 mm filament through as the pin. |
| {{ui:brick.entry.hingeWide}} | A wider 2 × 4 clamping hinge plate for heavier lids, ramps and folding walls, joined with a 1.75 mm filament pin. |

**{{ui:library.section.bricksAdapter}}**

| Shape | What it is for |
| --- | --- |
| {{ui:brick.type.studHoles}} | A grid of stud-hole cutouts to group with any flat underside so your own shape clicks onto bricks. |
| {{ui:brick.type.undersideHole}} | Cuts the full hollow underside with grip tubes of a clamping plate into your own shape in one step. |
| {{ui:brick.type.looseStuds}} | A grid of loose studs without a baseplate to place and group onto any flat top so bricks click on top. |

## The shape's settings

As soon as a shape is selected, its settings appear on the right. At the top is the name; the pencil beside it ({{ui:outliner.rename}}) lets you type a new one. [[Enter]] keeps it, [[Esc]] cancels, and an empty name brings back the shape's default name. Further right, the padlock locks the shape against accidental moving and the eye hides it; a locked or hidden shape shows its button filled in orange, so you see the state at a glance. The arrow on the far left folds the settings down to their title bar. The cards below fold open and shut with a click on their title ({{ui:inspector.properties}}, {{ui:inspector.position}}, {{ui:inspector.rotation}}, {{ui:inspector.taper}}, {{ui:inspector.twist}} and the cards of the special shapes); layerling remembers which ones you left open, for the next shape and the next visit.

The settings sit docked at the right edge. If they cover something you want to see, drag them by their title bar and they float wherever you drop them; they stay there for the next shape too. Drop them back at the top right, or double-click the title bar, and they dock again. While they float or are folded down, the snap step moves from the bottom of the settings to the bottom right of the workplane.

![The settings of a cylinder: solid or hole, diameter and height as a number and as a slider.](shot:editor-overview)

- **{{ui:inspector.solid}} or {{ui:inspector.hole}}:** A solid stays, a hole takes material away. A click on {{ui:inspector.solid}} opens the colours; colours of your own that you mix there wait under {{ui:inspector.recentColors}} afterwards, the last eight. More in [Solids and holes](chapter:solids-and-holes). The pin in the row {{ui:inspector.keptColors}} keeps the colour you have chosen for good: it stands in a row of its own, newer colours never push it out, and the same pin lets go of it again; up to 21 colours are kept in this browser.
- **{{ui:inspector.transparent}}:** Lets you see through the body, for example to spot a shape behind it.
- **{{ui:inspector.finish}}:** At the bottom of the colours, for mockups: {{ui:finish.matte}}, {{ui:finish.glossy}}, {{ui:finish.metal}}, {{ui:finish.brushed}}, {{ui:finish.wood}} or {{ui:finish.stone}}. The colour stays yours, so grey metal looks like steel and golden metal like brass; wood draws year rings along the length, stone a mottled grain with veins. Below them, {{ui:inspector.finishPresets}} such as {{ui:finishPreset.steel}}, {{ui:finishPreset.brass}} or {{ui:finishPreset.oak}} set the look and a fitting colour in one click. {{ui:finish.standard}} takes the look away. It is only for the view, like {{ui:inspector.transparent}}: the print, the colour in the file and every export stay as they are.
- **{{ui:inspector.multicolor}}:** For a group or a bundle; [[Shift]]+[[M]] switches it. Switched on, every part of the group shows in its own colour, also in a group that was cut with holes into one body (the walls a hole leaves take the colour of the body they were cut into). Where two parts of a group lie flush on top of each other, the part higher in the Objects list gives the overlap its colour; in a bundle the smaller part shows there. Picking a colour for the group switches it off and colours the whole group; the parts keep their own colours underneath, so switching it on again brings them back. A bundle has it switched on to begin with, and when it is switched off the bundle shows and exports in one colour. A group of solids only that you make starts with it switched off and shows as one body; groups made before keep showing their parts' colours. Once you switch it on for a group, the groups you make after that start with it switched on too, until you switch it off for a group again; the browser remembers this. In a 3MF export every part keeps its colour, so the slicer can map the parts onto filaments; OBJ carries the colours on its points, so the border between two colours is a little rougher there. Under the switch, {{ui:inspector.partColors}} lists the solid parts of the group or bundle (with more than 12 there is no list; holes are left out, and a group cut into one mesh has none), each with a colour swatch: one pick recolours that part alone, without opening the group, and is one undo step. A {{ui:editor.tool.bundle}} in several colours that you group with imported bodies or with holes keeps its colours: the group starts with the switch on. So does a group with a painted body in it.
- **{{ui:inspector.properties}}:** The dimensions and everything that belongs to this shape. For a cylinder the diameter, the height and the number of sides. For a round tube or ring the {{ui:prop.outerDiameter}}, the {{ui:prop.innerDiameter}} (for a bushing on a shaft of a known size) and the wall thickness: any two give the third, in whatever order you type them. The one you typed last stays and the third follows: wall 1 mm, then outer diameter 30 mm gives an inner diameter of 28 mm. While you have typed none of them yet, the outer diameter keeps the bore and changes the wall, the inner diameter keeps the outer one and changes the wall, and a bore wider than the tube makes the outer diameter grow by the wall. The tube's length is its height. A tube that is not round, after you pulled one of its sides, has the sides Length and Width instead of the one outer diameter; there the wall stays when you change the width. Under {{ui:prop.bentTubeProfile}} and {{ui:prop.bentTubeInnerProfile}} a straight tube also takes {{ui:bentTube.profileSquare}}, {{ui:bentTube.profileHexagon}} or {{ui:bentTube.profileOctagon}} outside or inside (measured across flats), or {{ui:bentTube.innerNone}} for a solid bar, just like the {{ui:shape.bentTube}}. There as well, an inner size wider than the tube makes the tube grow by the wall. For a gear the teeth, for a spring the turns. A value you have moved away from its default gets a small arrow next to its name: a click takes just that value back, whatever else you did since, unlike Undo. A double click on a slider does the same, here and for the sliders in the workspace settings. Dragged with the mouse, the slider of a length snaps to the snap step, so a height comes out in whole millimetres (not with the grid off, and not on short sliders); a typed value and the arrow keys on the slider stay exact. {{ui:inspector.saveDefaults}} at the bottom makes the current values the start values of this kind of shape (the same as {{ui:workspace.shapeDefaults}} in the settings), and {{ui:inspector.resetDefaults}} goes back to the app's own. With {{ui:prop.tubeBoreHole}} the bore counts as a hole once the tube is grouped: it then also cuts the wall of what the tube is grouped with, so two tubes in a T-junction open into each other. A bent tube with an opening has the same switch. For a round tube with a round opening, {{ui:prop.bellEnd}} widens one or both ends into a push-fit socket for another pipe of the same outside diameter, with {{ui:prop.bellDepth}}, {{ui:prop.bellClearance}} (starting from your printer's measured play) and a 45° stop cone inside. Stand the bell down on the build plate to print without supports — the inner 45° cone bridges cleanly, and a bell on top prints as well; test-print a short piece first to check the fit, and keep in mind that printed push-fit joints are not guaranteed airtight.
- **{{ui:inspector.makeEllipse}}:** Only on a cylinder. A cylinder is always round: it has one diameter, and every handle changes both sides together. For an oval, click this and it becomes an {{ui:shape.ellipse}} - the same body, whose length and width you then set one by one. A cylinder with a chamfer, a fillet or a wall, a wrapped, sliced or grouped one, or one already turned into a mesh cannot be changed this way; take the {{ui:shape.ellipse}} from the start for those.
- **{{ui:inspector.taper}}:** Different sizes at the top and bottom, for example for a slope or a funnel. With {{ui:inspector.keepProportions}} switched on, Length and Width of the same end change together in the ratio they have, so a square top stays square; top and bottom stay separate. In a group the values are for all its parts together; {{ui:group.edit}} shows a single part's own.
- **{{ui:inspector.twist}}:** Twists the top against the bottom or shifts it sideways. That gives twisted columns and leaning towers. {{ui:prop.twistRoundHint}}
- **{{ui:inspector.slope}}:** Runs the top down towards one end. {{ui:prop.slopeSide}} picks the end, {{ui:prop.slopeEnd}} or {{ui:prop.slopeAngle}} how low it goes, and {{ui:prop.slopeCurve}} whether the top runs straight (0), bulges up (above 0) or sags (below 0). The other end keeps the body's height, unless {{ui:prop.slopeFrom}} is set to {{ui:slope.from.middle}}: then both ends go down evenly from the middle. {{ui:prop.sideDrop}} lowers both longer sides, and the middle keeps its height. Once it is set, an orange dot sits on the top of the lower end; drag it up and down like the height. That gives a roof whose height runs down along its length, a ramp or a slanted pipe end.
- **{{ui:inspector.narrow}}:** Seen from above, runs both long sides in evenly towards one end, so that end stays in the middle. {{ui:prop.narrowSide}} picks the end, {{ui:prop.narrowEnd}} its width (0 makes a point), {{ui:prop.narrowStart}} where along the length the narrowing begins (0 % at the wide end, 50 % in the middle), and {{ui:prop.slopeCurve}} whether the sides run straight (0), bulge out like a boat's bow (above 0) or are drawn in (below 0). The last choices of {{ui:prop.narrowSide}}, back and front or left and right, narrow both ends with the same values while the middle keeps its full width; {{ui:prop.narrowStart}} is then measured from the middle (0 % in the middle, 50 % halfway to each end). Its orange dot sits on the side of the narrow end and moves across. Together with {{ui:inspector.slope}} it makes a bow or a ridge that runs down and in at once.

![Two boxes: the top of the blue one slopes down to the front, the orange one narrows towards both ends.](shot:slope-and-narrow)

![A group of an orange block, a blue peg and a hole, cut into one body. With Multicolor switched on, the peg stays blue, the block orange, and the walls of the hole take the block's colour.](shot:group-multicolor)

Taper and twist work on most basic shapes. Specialised shapes such as the gear, thread, spring, Gridfinity, hinge, pyramid, bent tube, teardrop, port opening, screw-head cutters, vase, loft, name tag and ruler leave them out: they have fixed measures of their own or, like the pyramid, a top of their own already.

![A cone whose top radius and height were changed: a small arrow next to each takes the value back, and the two buttons at the bottom save or reset the defaults of the shape.](shot:property-reset)

Next to the name of a setting, a small **i** ({{ui:inspector.showExplanation}}) opens the explanation of that setting and closes it again, so the explanations stay out of the way until you ask for them. Where this guide speaks of the line or the note under a setting, it means this explanation. A Gridfinity bin keeps its size, walls, floor and finger scoops on top and folds the rest into groups that open on their header: {{ui:gridfinity.sectionLip}}, {{ui:gridfinity.sectionLabels}}, {{ui:gridfinity.sectionOpenSides}} and {{ui:gridfinity.sectionOverhang}}.

{{ui:inspector.saveDefaults}} keeps what you changed on this shape as the start of every new shape of its kind: the sizes, the settings of the shape and its colour. Colour a cylinder green, press the button, and every cylinder you add from then on is green; the other kinds keep their own colours. {{ui:inspector.resetDefaults}} takes the kind back to what the app starts it with. The kinds that have defaults of their own are marked in the settings under {{ui:workspace.shapeDefaults}}. A new design that you start from the start page begins with them too; the values are kept in this browser.

A tapered or leaning box, cylinder, ellipse, polygon, tube or ring keeps its exact shape, and so do the capsule, star, heart, crescent, sector, honeycomb, window frame, dovetail, a rounded box without rounded top and bottom edges, and a straight or round knurl (its chamfered ends narrow with it): chamfers and fillets work on it as on the plain shape, and the STEP export writes it. The same holds for a twisted shape: its section turns exactly as it rises, and the sides wind evenly from bottom to top.

{{ui:inspector.slope}} is offered on the box, rounded box, cylinder, ellipse, polygon, tube, ring, wedge and round roof. The wedge and the round roof lie along their depth, so they slope to the front or the back only. The sloped body keeps its exact shape, so chamfers, fillets and the STEP export work on it as on the plain shape; a slope together with a taper, a twist or a lean, a slope from the middle, lowered sides, a cylinder slice, or a rounded box whose low end leaves too little room for its top and bottom rounding stay on the display mesh.

{{ui:inspector.narrow}} is offered on the same shapes except the tube and the ring, whose wall would get thinner across than along. A narrowed box, and a wedge or round roof narrowing, sloping or both, keep their exact shape in the same way. For now the display mesh only covers the rest: a narrowed cylinder, ellipse, polygon or rounded box, and a box that slopes and narrows at once. Chamfers, fillets and the STEP export then work on that mesh rather than on an exact body.

Typing is more exact than dragging. All number fields take a plain number, for a length in millimetres. Width, length, height and diameter also take percentages: type "50 %" into a width of 40 mm and you get 20 mm. A percentage stands alone or behind a bracket ("(40+10) %"); "10+10 %" is not read, as it could mean 10.1 or 11. To make something a tenth larger, type "110 %" or "10*1.1". The fields calculate too: "15*3", "120-2*4" or "(40+2)/2" give 45, 112 and 21; x works instead of *. A length can also be typed or pasted with its unit: "25 mm", "2.5 cm", "5/8 in" or "1 ft 2 in" is converted to the unit of the field, also inside a calculation ("1 in + 3 mm"); a number without a unit is in the unit of the field. The field remembers the calculation, in the properties panel as well as in the dimension boxes around the selected body: click into it again later and the formula stands there instead of the number, as long as the value still matches it, and you change it in place, "(140+2)/2" becoming "(40+6)/2". Drag the body by a handle or scale it and the formula no longer fits, so the field shows just the number again. In a number field you have clicked, the mouse wheel and the keys [[↑]] and [[↓]] change the value by one step, with [[Shift]] a larger step and with [[Alt]] a finer one. In a size or position field [[Shift]] steps by the snap grid instead, and by ten steps when the grid is off. It also works without clicking into a field: hold the mouse button down on the name of a value, say "Width", and drag left or right; the value changes as you drag, with the same keys as the wheel. Under {{ui:workspace.measurement}} in the settings you can also switch on {{ui:workspace.showFieldStepButtons}} for visible − and + buttons beside the number fields in the properties and at the sliders of the tool windows (always shown in {{ui:workspace.simpleMode}}). A click steps a length by 0.1 mm, and other fields such as angles or counts by one step of their own. Hold the button to keep going; one undo takes the whole press back. [[Shift]], [[Ctrl]] and [[Alt]] scale the step just like the arrow keys.

### Choosing colours

A click on {{ui:inspector.solid}} in the properties of a body opens the colour card, headed {{ui:inspector.color}}. On top it shows the hex value of the colour the body has now. Click it to type or paste a colour code such as #5EBDDB (5ebddb and the short #5bd work too) and press [[Enter]]: the body takes that colour, and with several bodies selected all of them do. [[Esc]] keeps the old colour. Under it are the ready colours of the palette; a click on one colours the body and closes the card. Pointing at a swatch in the palette or in your kept or recent colours previews that colour on the body in the view without changing it until you click.

{{ui:inspector.custom}} opens the colour picker of your browser, for a colour of your own. What it offers depends on the browser: in Chrome and Edge it has a colour field, a slider for the hue, an eyedropper that takes a colour from anywhere on the screen, and the value as HEX, RGB or HSL, which you switch with the arrows beside it. The colour counts when you close the picker or click outside it.

A colour of your own that you mix there waits under {{ui:inspector.recentColors}} afterwards, the last eight. The pin in the row {{ui:inspector.keptColors}} keeps the colour you have chosen for good: it stands in a row of its own, newer colours never push it out, and the same pin lets go of it again; up to 21 colours are kept in this browser. The pin is for colours of your own, the ones of the palette are always there. With several colours selected, or with a hole, there is no single colour to keep.

The colours of the work area in the settings have a simpler picker of their own, with a colour field, a row of ready colours and a field for the hex value; see [The settings](chapter:view-and-workplane).

## How round is round? The side count

Round shapes such as cylinder, cone, tube, ellipse or the bores have the switch {{ui:prop.sidesFollowSize}} and the slider {{ui:prop.sides}} in their properties. The {{ui:shape.torus}} has two sliders: {{ui:prop.torusSides}} around the ring and {{ui:prop.torusSteps}} around the tube. They follow the size there too until you hold them, so a large torus shows no facets. The reason: for the view and for STL, 3MF and OBJ, layerling draws a circle as a polygon of many small sides. The more sides, the smoother it is, and the more triangles it takes.

![Two cylinders: the orange one with only 8 sides, the blue one smooth, and the Sides slider in the settings.](shot:side-count)

The {{ui:prop.torusTube}} sets how thick the tube is seen from above. The height only squashes or stretches the tube, so a flat ring keeps its hole; at half the outer size the hole closes. Thicker still, the tube is wider than the ring: the torus stays round outside and keeps a dimple on top and below where the hole was, and at the full outer size it is a sphere. Dragging the handles scales the tube along. Only a torus whose tube is as thick as the torus is high stays an exact body for chamfers, fillets and STEP.

{{ui:prop.torusAngle}} (1 to 360°) keeps only part of the tube: the gap opens at the top and grows down both sides evenly, so at 180° the lower half is left, flat on top. The bottom always stays, so the torus lies on the plate. {{ui:prop.torusRingAngle}} keeps only part of the ring, from twelve o'clock clockwise seen from above, with flat ends; the two angles can be combined. {{ui:prop.torusHollow}} makes the tube hollow like a swim ring, with the wall set by {{ui:prop.torusWall}} (1 mm to start with; greyed out while the tube is solid).

**Where the side count matters**

- **In the export for the slicer** (STL, 3MF, OBJ). A cylinder with few sides arrives there as a polygon.
- **When bodies and holes are combined.** A bore cut by a hole with few sides is angular in the finished part. That includes screw holes.
- **In the view.** Many very fine shapes slow the editor down.

**Where it does not matter**

- **For the STEP export.** It writes the round shape, not the polygon.
- **For chamfers and fillets** ({{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}}) as long as the shape stays round. That is the case when you have not set a side count, when the count is at least the shape's default, or when the polygon strays at most {{value:EXACT_ROUND_TOLERANCE}} mm from the circle. The default is {{value:ROUND_FROM_SIDES}} sides for cylinder, ellipse, tube and cone, {{value:ROUND_FROM_ROOF_SIDES}} for the {{ui:shape.roundRoof}}, {{value:ROUND_FROM_SPHERE_STEPS}} steps for the {{ui:shape.sphere}}, {{value:ROUND_FROM_HALF_SPHERE_STEPS}} for the {{ui:shape.halfSphere}} and the {{ui:shape.paraboloid}}, {{value:ROUND_FROM_TORUS_SIDES}} sides and {{value:ROUND_FROM_TORUS_STEPS}} steps for the {{ui:shape.torus}}, and a {{ui:prop.quality}} of {{value:ROUND_FROM_BENT_TUBE_QUALITY}} for a round {{ui:shape.bentTube}}.
- **For a thread, a spring or a helical or herringbone gear.** The edge tool and the STEP export take its exact body; its {{ui:prop.quality}} only sets how finely it is drawn.

**Where it matters again**

- **For chamfers and fillets on a shape with few sides.** If you set the side count below the default, the edge tool takes the shape as it is drawn: a cylinder with 6 sides stays a hexagonal bar, and the fillet runs round its six edges. That is how you can build, for instance, a nut pocket with rounded corners. For a round shape, leave {{ui:prop.sidesFollowSize}} on.

**How to use it**

- **Leave {{ui:prop.sidesFollowSize}} on.** Then layerling picks the side count from the diameter so that the polygon strays at most {{value:ROUND_DEVIATION_TOLERANCE}} mm from the true circle, far below what a printer resolves. Small shapes get at least {{value:MIN_AUTOMATIC_SIDES}} sides, large ones more.
- **Fewer sides** you take when you want a polygon on purpose (but there is the {{ui:shape.polygon}} for that) or when the editor gets slow with very many round shapes.
- **More sides** you hardly ever need. Only on very large round parts, when you see edges in the STL.
- **For parts you only treat with edges or hand on as STEP,** the side count does not matter.

## Working with the handles

Besides the settings there are handles on the shape itself:

- The **corners and edges** make the shape larger or smaller. Drag one past the opposite side and the shape keeps growing there, on the other side of that edge. The handle on the top face does the same below the base. Hold [[Shift]] while dragging a corner to scale width, depth and height together and keep the proportions; hold [[Alt]] to scale from the center instead of the opposite corner. Without a keyboard, or if you do not want to hold a key, switch on {{ui:inspector.keepProportions}} at the top of the properties: then the corners always keep the proportions, and typing one of width, depth or height scales the other two by the same factor. The setting is remembered. With it on, the handles in the middle of the sides and the one on the top face take the other two dimensions along as well.
- With {{ui:inspector.growFromCenter}} switched on in the properties, the middle of the shape stays in place for every size change, with the sliders, the mouse wheel, typed numbers and the handles, without holding [[Alt]]. The setting is remembered.
- The blue **arrow above** the shape lifts or lowers it; with [[Alt]] held from the start, a copy is made where you let go, so you can stack. The handle **on the top face** changes the height. There is one in the middle of the underside too: it moves the bottom while the top stays. Where there is no room for it, on a thin body or seen straight from above, it stays away. The handles that change one measure carry the colour of its axis, as the curved arrows do: the middle of a side (width red, depth green) and the top (height blue); the corners change two measures and stay white.
- The red and the green **arrows on top** move the shape along X or along Y only. The shape then follows the mouse along that line, even when you look at the plate from low down, where a free drag runs off far. It snaps to other shapes as a drag does, and afterwards you can click the distance moved and type the exact value. With [[Alt]] held from the start, they move a copy and the shape stays where it is, as the blue arrow does; holding [[Alt]] also lets the copy go free of snapping. If they get in the way, switch off {{ui:workspace.showSlideArrows}} in the settings.
- Zoomed in so close that the middle of the top is out of view, these two arrows and the blue one come along: they stand together on the part of the shape you still see, so you can move it without zooming out. The size handles and the arrows for turning stay in their places.
- The **curved arrows** rotate it. With [[Alt]] held from the start, the shape stays as it is and a copy takes the turn, so a bar and its copy turned by 90° make a cross.
- The **numbers** beside the shape show the dimensions. A click on one opens a field in which you type the number you want. With [[Enter]] the shape grows from the edge opposite the number, as when you drag; with [[Alt]]+[[Enter]] it grows round its middle, so a shape that was aligned with another stays aligned. With {{ui:inspector.keepProportions}} ticked in the properties, or with [[Shift]]+[[Enter]], the other two dimensions follow by the same factor. Without [[Alt]] the underside stays where it is and the height grows upward; with [[Alt]]+[[Enter]] the middle stays up and down too, so a shape lying on its side, such as a hole across a tube, stays centred. The fields in the properties on the right keep the middle sideways without a key, and with [[Alt]]+[[Enter]] up and down too. If you have just used a size handle or a size number on the shape itself, the side opposite it stays in place there as well. There too, [[Shift]]+[[Enter]] makes the other two dimensions follow. The diameter of a round shape lying on its side, such as a cylinder, tube, cone or ellipse, grows round its axis in those fields without a key. One resting on the plate stays on it. [[Tab]] keeps the number and opens the next one (width, depth, height); [[Shift]]+[[Tab]] goes back. In a field of the properties that you have clicked, the mouse wheel changes the value as well: a unit a notch, ten times as much with [[Shift]] (in a size or position field the snap grid), a tenth with [[Ctrl]] and a hundredth with [[Alt]]. A field that you have not clicked leaves the wheel to the panel, which scrolls.
- While you hold a handle, the mouse wheel makes the shape a little larger or smaller instead of zooming: 0.01 mm a notch, 0.1 mm with [[Shift]]. A curved arrow turns 0.1° a notch, and a body you drag goes a step further along the way it moves. What the wheel added stays until you let go. The steps are set under {{ui:workspace.measurement}} in the settings, as is a fixed step for number fields that hold a length.
- A **click on a corner** (without dragging) opens width and depth together. Type the first, press [[Tab]] for the second and [[Enter]] to apply both. [[Esc]] cancels.
- While you point at a handle or a number, drag it or type in it, the matching field in the properties on the right gets an orange frame, so you can see which value you are changing. If the card with that field is folded up, its header gets the frame. The panel scrolls to the field when you take the handle or open the number, and the keys stay with the shape. A click (without dragging) on the handle on top, on an edge or on an X or Y arrow puts the cursor into that field with its number selected: the arrow keys [[↑]] and [[↓]] then change the value, with [[Shift]], [[Ctrl]] or [[Alt]] in other steps as with the mouse wheel. [[Esc]] or a click in the view gives the keys back to the shape. The dots on a body for a rounding, a slope or a narrowing lead to their fields in the same way.

![A selected box with its handles: corners and edges, the arrow above, the red and green arrows on top, the curved arrows and the numbers beside the shape.](shot:handles)

Once a shape is turned by right angles, for instance laid on its side with {{ui:editor.tool.layFlat}}, the fields in the properties are named after the direction each measure runs in now: {{ui:prop.height}} is what goes up, {{ui:prop.width}} runs along X and {{ui:prop.length}} along Y. A field with a name of its own, such as a countersink's head diameter, keeps it. Typing the height of a shape lying down therefore changes the vertical measure, and its underside stays on the plate. The handles of a shape lying on its side on the plate or on another level workplane stand upright as well: the one on top pulls it up, and those at the bottom change the measures that run along the workplane, whichever of the shape's own measures that is. A shape tilted at any other angle shows its own measures in the fields, and a note below says so. Under the note it also shows the overall size in space, so you can read how high a tilted shape really stands; it is for reading only.

The handles pull a shape as large as your plate, at least 220 mm wide and deep. Typing a number in the properties goes beyond that, and a shape made that large does not shrink back when you grab it again. A ceiling of your own per shape is set in the settings under {{ui:workspace.shapeDefaults}} with {{ui:workspace.customLimit}}.

## Moving with the keyboard

Without the mouse, use the keyboard: the arrow keys move the selection by one snap step (0.01 mm when the grid is off), with [[Shift]] by five, or by ten if you set {{ui:workspace.gridMajorEvery}} to {{ui:workspace.gridMajorSteps|10}} in the settings under {{ui:workspace.workplane}}: as far as the next darker line, as in Tinkercad. With [[Alt]] they move it by a fifth of a step. They follow the view: [[→]] moves to where the screen's right is, [[↑]] away from you, even after turning the plate. Push a shape out of the picture and the view moves along. **[[Ctrl]]+[[↑]] and [[Ctrl]]+[[↓]] raise and lower the selection**, at right angles to the workplane (on the build plate that is straight up and down), regardless of the view.

A turned or tilted shape moves along the grid this way. Hold [[J]] to move it along its own axes instead: the arrow keys then follow its sides, a tilted shape goes up or down its slope, and [[J]]+[[Ctrl]]+[[↑]] moves it along its own up. Press [[J]] before [[Ctrl]], because [[Ctrl]]+[[J]] opens the browser's downloads. [[J]] also works while you drag with the mouse, and for the red, green and up/down handles, which turn as soon as you press it. The pink guides then line the shape up only with shapes turned the same way and with reference points. A part whose turn was baked into its mesh counts as not turned. With {{ui:workspace.moveAlongShapeAxes}} in the settings under {{ui:workspace.controls}}, moving along the shape's own axes is the normal way and [[J]] moves along the grid. {{ui:workspace.showShapeWorkplaneWhileMoving}} shows a workplane lined up with the shape during such a move, only as a guide.

A run of arrow presses is one step in the history: as long as the next press follows within a second and a half, Undo takes back the whole run, not a press at a time. [[R]] rotates by 45°, [[Shift]]+[[R]] by 22.5°. [[D]] drops the selection onto the workplane.

The snap step is at the bottom right of the editor and can be changed at any time.

## Copying and duplicating

{{ui:editor.tool.copy}}, {{ui:editor.tool.paste}} and {{ui:editor.tool.duplicate}} are in the ribbon ({{ui:editor.group.clipboard}}). [[Ctrl]]+[[D]] duplicates a selection. layerling remembers how you last moved or rotated the copy and applies the same again on the next duplicate. That produces a row of holes or steps in a few key presses. It works with several parts at once too: duplicate a whole layer, lift the copy, and every further [[Ctrl]]+[[D]] stacks the next layer at the same distance. For regular arrangements there is also the pattern, described in [Selecting and arranging](chapter:select-and-arrange). If you also resized the copy, every further copy grows by the same factor again, as in Tinkercad. A shape you gave a name of your own gets a copy that is called after it, "Holder (copy)", then "Holder (copy 2)" and so on, so the object list stays readable; a shape that only has the name layerling handed out ("Box") keeps it. If you move the copy and turn it at the same time, each further copy goes the same way relative to its own turn, so the copies lie on a circle, not on a straight line. The same goes for a copy you dragged off with [[Alt]]: every further [[Ctrl]]+[[D]] repeats that move or turn.

> **Tip:** If a shape refuses to take the size you want, it is often the limits for new shapes. Under {{ui:workspace.shapeDefaults}} in the settings you decide how each shape starts and how large it may get.

## Custom shapes

A holder, a grip or a base plate you need again and again goes into the {{ui:myShapes.title}}. They sit at the top of the shape library, above the {{ui:library.section.basic}}, and fold away with their arrow.

1. Select one or more bodies, holes, groups or an imported model included.
2. Open the shape library and click {{ui:myShapes.saveSelection}}. Enter a name and confirm with {{ui:common.save}}.
3. In any design, a click on the tile inserts the shape, like any other shape. You can also drag the tile onto the workplane; it then lands where you let go. The shape then hangs on the pointer, like any other: it follows it, also over the faces of other bodies, and a click sets it down; [[Esc]] puts it away.

Several bodies come back together, placed as they stood to each other, and stay selectable one by one. [Notes](chapter:measuring-and-notes) pinned to the saved bodies go along and come back closed, pinned to the inserted ones; free notes and reference points stay in the design. The pencil on a tile renames it, the bin removes it after asking. Shapes already inserted into designs stay as they are.

The {{ui:myShapes.title}} live in this browser, apart from the designs, and are there again the next time you start. {{ui:dashboard.backupAll}} on the start page backs them up with the designs, and opening the backup brings both back. To take only the shapes to another browser, {{ui:myShapes.backup}} (the arrow pointing down) saves them as a ZIP file and {{ui:myShapes.load}} (the arrow pointing up) brings them back there. {{ui:myShapes.load}} also takes single `.lyl` designs; each one becomes a shape. Shapes already there under the same name and in the same folder are not added twice.

Typing in the search of the shape library finds your custom shapes by their name too, also those inside folders; they show above the library's own matches. The button with the arrow and the letters A to Z, beside the folder button, puts the custom shapes in order by name instead of by the day they were saved; a second click brings the old order back, and the browser remembers the choice.

### Folders

Many custom shapes sort better into folders. {{ui:myShapes.newFolder}} (the folder with the plus, next to {{ui:myShapes.saveSelection}}) asks for a name and makes a folder at the top; the folder with the plus on a folder, {{ui:myShapes.newSubfolder}}, makes one inside it. Folders go three levels deep: a folder on the third level holds shapes but no further folders. Folders sit above the shapes that are in none, in the order of their names, and open and close with their arrow; the number on a folder counts the shapes in it and in the folders inside it. When saving, choose the folder in the list next to the name; {{ui:myShapes.noFolder}} keeps the shape at the top.

The folder with the arrow on a tile moves that shape into another folder, or back out with {{ui:myShapes.noFolder}}. The pencil on a folder renames it, the bin deletes it after asking, together with the folders and shapes in it. A folder itself cannot be moved: make the new one where it belongs and move the shapes over. A backup keeps the folders, and loading it puts the shapes back in the same place.

### Custom shapes on the server

With the [shared server store](chapter:files-and-saving) switched on, the section shows two groups: {{ui:myShapes.onServer}} and {{ui:myShapes.inBrowser}}. When saving you choose where the shape goes; the server is chosen to start with. There it lives in the folder `Custom shapes`, as a `.lyl` file of its own with a picture, ready on every device that reaches the server; its folders are folders inside `Custom shapes`. Each side has folders of its own, and a shape moves between the folders of its side. The cloud on a browser tile puts that shape on the server; it is then no longer kept twice.

The `Custom shapes` folder shows on the start page as well. Open a shape there like a design, change it, and it is saved automatically like any design on the server; the next insert takes the new version. The server store has no login of its own, so everyone who reaches the server sees the same shapes, unless a sign-in in front of it gives each user a folder of their own (see [Offline and install](chapter:offline-and-install)).

### New design from selection

= {{ui:dashboard.createDesign}} keeps the current design saved and opens a new empty one; [[Shift]]- or [[Ctrl]]-click with a selection takes the selected parts along.

If selected parts should become a design of their own rather than a custom shape, choose {{ui:newFromSelection.command}} in the right-click menu, the title bar of the object list or the command search ([[Ctrl+K]]), or hold [[Shift]] or [[Ctrl]] and click the plus button in the title row or in focus mode. Enter a name and confirm: the new design holds only those bodies as they stand, with their groups, folders, workspace settings, snap grid and the current view, and starts with a fresh history without attachments, notes or reference points. Two options in the window decide what happens next: {{ui:newFromSelection.openRightAway}} saves the current design and opens the new one in the same tab (already ticked when opened from the plus button), and {{ui:newFromSelection.removeFromCurrent}} removes the copied bodies from the current design in one undo step once the new design is saved. With both unticked, the open design stays open and unchanged, and the new one lands where new designs go.

## Wrapping around a cylinder

Should a pattern, a logo or lettering go onto a cup, a can or a tube? First lay it flat on the plate, as an imported SVG or as text for example, the way it should look from above. Then wrap it around a cylinder in the shape's settings under {{ui:inspector.wrapCylinder}}:

1. Open {{ui:inspector.wrapCylinder}} and enter the {{ui:inspector.wrapDiameter}} of the cylinder wall, such as the outside diameter of your cup. Tenths of a millimetre work too, such as 63.5.
2. Click {{ui:inspector.wrapApply}}. What ran from left to right now runs around the cylinder, the back edge becomes the top, and the thickness stands out of the wall.
3. Select the wrapped shape and the cylinder and centre both, left to right and front to back. The middle of the wrapped shape is the cylinder's axis, so it then sits right on its wall.

Every body can be wrapped, a shape from the library too: a round roof, say, that should sit on the wall of a round tower. Lay it on the plate the way it should look on the wall, its round top at the back.

For an engraving, switch on {{ui:inspector.wrapInward}}: the thickness then goes into the wall. Make the shape a hole, centre it and group it with the cylinder.

Is the shape a tall, upright body rather than a flat plate? Switch on {{ui:inspector.wrapStanding}}: its height then stays the height on the wall, left to right still runs around the cylinder, and its depth becomes the thickness, so its front stands out of the wall. Without it, layerling takes the body as a plate lying flat on the plate, and its height becomes the thickness.

Should the shape go exactly once around, as a ring or a band? Switch on {{ui:inspector.wrapFullCircle}}: layerling then takes the diameter from the shape's length, and both ends join into one closed ring. A diameter typed in by hand would leave a hairline slit there.

Several shapes can be wrapped together, such as the colour layers of a lithophane or the letters of a sign: select them all and open {{ui:inspector.wrapCylinder}}. They go around one shared axis, and each keeps its colour, its place and its distance from the wall. Undo lays all of them flat again. Ungroup a bundle first.

![A heart, a star and a hexagon, wrapped together: they stand side by side on the wall of one cylinder, each in its own colour.](shot:wrap-together)

While this card is open, a see-through blue cylinder shows the diameter and where the shape will stand, behind the shape. It follows the slider and the switches. It is only a help for the eye and never part of the model.

A shape that is wrapped already is a mesh of the wrapped thing and cannot be wrapped again: undo the wrapping, or wrap the flat original once more with another diameter.

The result is a mesh like an imported model. The shape's own settings are gone with that, so set everything first and wrap last. Undo lays the shape flat again; for another diameter, undo first and wrap again. It cannot go further than once around the cylinder; then layerling names the smallest diameter that fits.

## A surface texture

Grooves, knurling, honeycomb or bumps on a body, for a better grip or for looks: open {{ui:inspector.surfaceTexture}} in the shape's settings. The button {{ui:inspector.surfaceTexture}} in the {{ui:editor.section.surface}} group at the top does the same: it opens and closes the card for the selected body and stays lit while the card is open. Unlike the other cards it is not kept: when you choose another body, or none, it closes again.

![{{ui:inspector.surfaceTexture}}](shot:tool-surface-texture)

![Two cylinders with a surface texture: honeycomb and knurling.](shot:surface-texture)

Copies stacked in layers along Z, such as a lattice or a stack of rings, are not a surface texture: the {{ui:editor.tool.array}} makes them with {{ui:array.layers}}.

1. Choose the {{ui:inspector.surfacePattern}}, its {{ui:inspector.surfaceSpacing}} and its {{ui:inspector.surfaceDepth}}. {{ui:inspector.surfaceDirection}} says whether it goes into the body or stands out of it. For {{ui:surfaceTexture.bumps}}, {{ui:inspector.surfaceBumpShape}} chooses between {{ui:surfaceTexture.bumpDome}}, {{ui:surfaceTexture.bumpCone}}, {{ui:surfaceTexture.bumpSoft}} and {{ui:surfaceTexture.bumpFlat}}. Under {{ui:inspector.surfaceBumpGrid}} they sit {{ui:surfaceTexture.bumpGridStaggered}}, every other row half a spacing along, or in {{ui:surfaceTexture.bumpGridStraight}}. The list shows the patterns in groups: {{ui:inspector.surfacePatternGroupGrip}}, {{ui:inspector.surfacePatternGroupGeometric}}, {{ui:inspector.surfacePatternGroupFabric}}, {{ui:inspector.surfacePatternGroupMaterial}}, {{ui:inspector.surfacePatternGroupBuilding}} and {{ui:inspector.surfacePatternGroupOwn}}.
2. Under {{ui:inspector.surfaceProjection}}, take {{ui:surfaceTexture.cylinder}} for round bodies such as a cup, a knob or a handle. The pattern runs round the {{ui:inspector.surfaceAxis}}, and the spacing is rounded a little so that a whole number of grooves or cells goes round: the pattern closes without a seam. {{ui:surfaceTexture.allRound}} suits bodies that are not round, {{ui:surfaceTexture.flatProjection}} a lid or a plate seen from above. Leave it at {{ui:surfaceTexture.auto}} and layerling chooses for you: {{ui:surfaceTexture.cylinder}} on round bodies and on angular ones standing upright such as a box - the pattern then follows the outline and runs round the edges without a seam, a pattern standing out bending round them -, {{ui:surfaceTexture.allRound}} on other angular ones. On a box, bricks, half-timbering, stones, squares, triangles, bark, wood and cracks are laid {{ui:surfaceTexture.allRound}} as well. On a ball, or another body round every way, a pattern laid round the axis is squeezed towards the top and meets there in a star. For {{ui:surfaceTexture.honeycomb}}, {{ui:surfaceTexture.bumps}}, {{ui:surfaceTexture.cells}}, {{ui:surfaceTexture.hammered}} and {{ui:surfaceTexture.topographic}} there is {{ui:surfaceTexture.even}} instead, which {{ui:surfaceTexture.auto}} already chooses on a ball and similar domed bodies: the pattern is spread evenly over the surface itself, as large at the top as round the middle. Set {{ui:inspector.surfaceTopFree}} to 0 and it reaches the very top.
3. Click {{ui:inspector.surfaceApply}}. A large body takes a few seconds; you can keep working meanwhile.

The card remembers the texture you made last: the next body starts with the same pattern and all its settings, so one click on {{ui:inspector.surfaceApply}} gives it the same texture. Faces picked, a region drawn and helper bodies belong to the body they were made on and are not taken along. This lasts until the editor is closed or reloaded; then the card starts from the usual settings again.

To keep a texture for good, say the bricks you always use for buildings at 1:87, set it up in the card and click {{ui:inspector.saveDefaults}} below it. Every body without a texture then starts with that pattern and all its settings, in a new design and after a reload too; it is kept in this browser. A texture you make in between still comes first until the editor is closed. {{ui:inspector.resetDefaults}} goes back to the usual settings.

To give a body that has a texture already the texture of another one, as with a format painter: select the body whose texture you want, click {{ui:inspector.surfaceCopy}}, then select the other body and click {{ui:inspector.surfacePaste}}. Its texture is made again at once with the copied pattern and all its settings, on the faces or in the region its own texture had; further texture groups on it stay. A body without a texture needs no pasting: it starts with the copied texture, and {{ui:inspector.surfaceApply}} makes it. Undo takes a pasted texture back.

Quicker, without the card: select the body whose texture you want and press [[Alt+C]], then select one or more other bodies and press [[Alt+V]]. Each of them gets the copied texture: a body with a texture keeps the place its own had, a body without one gets it all over. Both are in the menu of a right click and in the command search too, where you can put them on keys of your own. One undo takes the whole paste back. [[Alt+X]] takes the texture off the selected bodies again, as **Remove texture** in the card does; it is in the right-click menu too.

To give the pattern to only some faces, say only the top of a box, click {{ui:inspector.surfaceFacesPick}} and then the faces in the view: the top, the bottom or a side. A face reaches up to the body's sharp edges; on a cylinder the mantle is one face, and the top and the bottom are one each. Picked faces light up, a second click takes one out again, and {{ui:inspector.surfaceFacesClear}} gives the pattern the whole body again. Once picking is done, {{ui:inspector.surfaceFacesShow}} lights the picked faces of the shown texture group again for a look, without changing them, which helps with several patterns on one body. Only the picked faces get the pattern; all others stay as they were and keep few triangles. On a top or a bottom the pattern lies flat; on a round top, grooves, rope and knitting run in rings round the middle, like a tree's year rings. {{ui:inspector.surfaceFaceTurn}} turns the pattern on the top and bottom: at 0° the rows run along the front edge, at 90° along the side edge. {{ui:inspector.surfaceCapStyle}} switches grooves, rope and knitting there between rows and rings; on an angular body the rings follow its outline. {{ui:inspector.surfaceCapEdge}} says what happens at the edge between the side and a patterned top or bottom: {{ui:surfaceTexture.edgeSharp}} lets both end at the edge. With {{ui:surfaceTexture.edgeOver}} the side's pattern bends round the edge and takes the whole top: rows of rope, knitting and level grooves run on as rings, upright and slanted grooves as rays almost to the middle. {{ui:surfaceTexture.edgeFold}} does the same as a rim only; inside lies the top's own pattern, as {{ui:inspector.surfaceCapStyle}} sets it. {{ui:surfaceTexture.edgeBead}} lays a border round the edge for most of the other patterns too, where they run round the body – a cord, a cast-off chain or a round bead. A tight round (a fillet) ends a face as well: on a cup with rounded rims the outside, the rounds, the rim, the inside and the bottom are faces of their own, so a click on the outside takes only the outside. A wide round, about a quarter of the body or more, belongs to the face, as a sphere is one face. With picked faces, {{ui:inspector.surfaceOutside}} and {{ui:inspector.surfaceInside}} do not count. Picked faces light up in blue; on a blue or turquoise body, such as an import in its first colour, they light up in orange, so they show clearly.

Several patterns on one body – bricks round the sides, knurling on the top – are texture groups: {{ui:inspector.surfaceLayerAddShort}} beside the first adds one, and picking is switched on for it at once; click the faces it should get. Every further texture group goes only on its own faces, the first on all the others. The tabs show one texture group at a time with its number, its pattern and its settings, {{ui:inspector.surfaceLayerRemove}} takes one away. All texture groups are made together on the body under the texture, so changing one or taking the texture off works as for a single pattern. A text needs no faces as a texture group: it goes where it is put.

To give the pattern to just a place on a face, say a round patch of knurling on a lid, click {{ui:inspector.surfaceRegionDraw}}, press on the face in the view and draw round the place with the button held. The pattern then goes only inside the outline you drew and the rest of the face stays smooth; if you press beside the body, the view turns as usual. {{ui:inspector.surfaceRegionAgain}} draws it anew and {{ui:inspector.surfaceRegionClear}} takes it away. Every texture group can have a region of its own, also on the same face.

Under {{ui:inspector.more}} you choose where the pattern goes: outer and inner walls, how far the bottom and the top stay smooth (a smooth bottom keeps the body flat on the bed) and a band of the height. Next to everything that stays smooth, the pattern fades in gently; {{ui:inspector.surfaceFade}} sets over how many millimetres. The smaller it is, the closer the pattern comes to an edge; a pattern standing out runs out right up to it. On the flat sides of an angular body like a cube it ends at a straight border that far away instead: grooves and diamonds stop with a short wall, and only whole bumps stay. Cut in round a body such as a knob, grooves and knurling end at a straight border too, and the knurling looks the same at the top and at the bottom. {{ui:inspector.surfaceProfile}} shapes the cross-section of a groove or joint: pointed and flat come out exactly, round in as many steps as {{ui:inspector.surfaceDetail}} gives it.

{{ui:inspector.surfaceEdgesGroup}} keeps what happens at the edges together and in sight, without {{ui:inspector.more}}: {{ui:inspector.surfaceCapEdge}}, {{ui:inspector.surfaceKeepEdges}}, {{ui:inspector.surfaceMargin}} and {{ui:inspector.surfaceFade}}, and below them {{ui:inspector.surfaceRegionDraw}}. {{ui:inspector.surfaceMargin}} leaves a smooth frame that wide round the pattern next to everything that stays smooth, like a picture in its frame; then the pattern fades in. On a box laid on {{ui:surfaceTexture.allRound}} with sharp edges kept smooth, every side gets a frame of its own. A box textured after it got a lid with a hinge keeps both when you change the lid later: the Lid tool changes the lid on the box under the texture and lays the texture on again with the same settings.

Besides {{ui:surfaceTexture.grooves}}, {{ui:surfaceTexture.knurl}}, {{ui:surfaceTexture.honeycomb}} and {{ui:surfaceTexture.bumps}} there are more patterns. {{ui:surfaceTexture.cells}} are irregular cells like paving stones or dried clay; their joints are cut cleanly as the honeycomb's are, and another {{ui:inspector.surfaceSeed}} lays them out anew. {{ui:surfaceTexture.hammered}} is round, overlapping dents like the hammer strikes on a hand-hammered copper mug, each a little different in size and depth; another {{ui:inspector.surfaceSeed}} lays them out anew too. {{ui:surfaceTexture.topographic}} draws the contour lines of a map over rolling land, raised and closer together where the land is steep; under {{ui:inspector.surfaceCrackStyle}}, {{ui:surfaceTexture.topoStyleTerraces}} builds the land itself in steps instead, and another {{ui:inspector.surfaceSeed}} gives another landscape. {{ui:surfaceTexture.knit}}, {{ui:surfaceTexture.rope}} and {{ui:surfaceTexture.weave}} copy knitted stitches, a wound rope and a basket of stakes and weavers; they start raised and round, at the size of their models. {{ui:surfaceTexture.grain}} roughens the surface finely, as if blasted; the grain lies in space, without a seam or stretching. {{ui:surfaceTexture.wrinkle}} copies the fine, winding ridges wrinkle paint leaves on a valve cover or an old instrument case; it lies in space like the grain, {{ui:inspector.surfaceCoverageWrinkle}} sets how full the ridges are, and another {{ui:inspector.surfaceSeed}} wrinkles them anew. {{ui:surfaceTexture.image}} takes a grey picture as a height map: one of the ready ones such as wood, topography or terrazzo, or your own with {{ui:inspector.surfaceImageLoad}}. Four of them are round: {{ui:surfaceTexture.imageSpiral}}, {{ui:surfaceTexture.imageDartboard}} and {{ui:surfaceTexture.imageCircles}}, round abstract shapes laid over each other; the spiral and the dartboard fill a disc in the middle of the tile, so with {{ui:surfaceTexture.tilingOnce}} they sit once round the spot you put them. {{ui:surfaceTexture.imageTreeRings}} shows the end of a sawn log, its annual rings round the pith with a few drying cracks and the bark round it; it sits in the middle of the tile as well. Light becomes the full depth; {{ui:inspector.surfaceSpacingImage}} sets how wide a tile is, and under {{ui:inspector.surfaceImageTiling}} the tiles repeat, mirror or are staggered. With {{ui:surfaceTexture.tilingKaleidoscope}} the tile is mirrored and folded over its diagonal as well: a small piece of the picture becomes an ornament without a seam, as in a kaleidoscope. A dark drawing on a transparent ground, such as black lines in an SVG, counts by its lines: they become the full depth. With {{ui:surfaceTexture.tilingOnce}} the image is pressed on a single time, like a label: {{ui:inspector.surfaceTextAround}} and {{ui:inspector.surfaceTextHeight}} place its middle as for a text, {{ui:inspector.surfaceImageWidth}} sets its width, and the surface beside it stays smooth. With faces picked, it always lands on them, even where {{ui:inspector.surfaceTextAround}} and {{ui:inspector.surfaceTextHeight}} aim past them. A drawing in two tones (an SVG, PNG or JPEG), pressed on once, is cut along its outlines as a text is, so slanted lines and curves come out clean and not in steps.

{{ui:surfaceTexture.carbon}} lays carbon fibre woven in twill onto the body: upright bands and crossing bands, over and under each other, one band on from band to band, so the familiar diagonal shows. {{ui:inspector.surfaceCarbonWeave}} chooses {{ui:surfaceTexture.carbonTwill22}}, the even weave of most carbon parts, or {{ui:surfaceTexture.carbonTwill21}} and {{ui:surfaceTexture.carbonTwill31}}, where the upright bands show long and the crossing ones short. {{ui:inspector.surfaceSpacingCarbon}} sets how wide the upright bands are; {{ui:inspector.surfaceCarbonCross}} makes the crossing ones wider or narrower for an uneven weave (0: as wide). Round a body the band width is rounded a little so the weave closes without a seam. The single fibres are far too fine for a print: the bands with their crossings are what shows.

{{ui:surfaceTexture.bricks}} lay a brick wall onto the body, with joints sunk in like mortar. {{ui:inspector.surfaceBrickBond}} chooses how the bricks are laid: {{ui:surfaceTexture.bondRunning}} as most walls are, {{ui:surfaceTexture.bondStack}}, or with short bricks between the long ones ({{ui:surfaceTexture.bondEnglish}}, {{ui:surfaceTexture.bondEnglishCross}}, {{ui:surfaceTexture.bondFlemish}}). {{ui:inspector.surfaceSpacingBricks}} and {{ui:inspector.surfaceBrickHeight}} count from joint to joint and are rounded a little so that whole bricks fit: round a cup, from edge to edge of a box's side and from the bottom to the top; {{ui:inspector.surfaceBrickJoint}} says how wide the joints are. Under {{ui:inspector.more}}, {{ui:inspector.surfaceBrickVary}} lets every brick lie a little deeper, as in an old wall.

{{ui:surfaceTexture.squares}} and {{ui:surfaceTexture.triangles}} lay tiles of one size in a grid onto the body, raised or pressed in, their walls cut steep and clean; the triangles stand in rows, pointing up and down in turn. {{ui:inspector.surfaceSpacingSquares}} or {{ui:inspector.surfaceSpacingTriangles}} and {{ui:inspector.surfaceTileGap}} stay exactly as you set them – squares of 3.2 mm, 3.2 mm apart, are eight lines of a 0.4 mm nozzle each and print cleanly. The grid is centred on every face; round a round body the gap is rounded a little so that a whole number goes round. With {{ui:inspector.surfaceTileFromBottom}} the first row starts right at the bottom edge and reaches down into the first layer, where a brim holds it. For tiles on only the lower half of two sides, pick the two faces and put a helper body over the upper half with {{ui:surfaceTexture.maskExclude}} under {{ui:inspector.surfaceMask}} (see below). Under {{ui:inspector.more}}, the {{ui:inspector.surfaceProfile}} {{ui:surfaceTexture.pointed}} makes pyramids of them, {{ui:surfaceTexture.round}} and {{ui:surfaceTexture.dome}} cushions.

For a checkerboard – decoration or a game board – set {{ui:inspector.surfaceTileChecker}} on {{ui:surfaceTexture.squares}}: every other square, as the dark ones of a chessboard, lies that much less deep or high. At 100 % only every other square stands out; with {{ui:inspector.surfacePatternPart}} those squares come as a part of their own, so the board prints in two colours. Round a round body an even number goes round, so the board closes at the back.

With {{ui:surfaceTexture.bricks}} and {{ui:inspector.surfacePatternPart}} switched on, {{ui:inspector.surfaceBrickLoose}} makes every brick a body of its own. The body stays as it was and shows between the bricks as the mortar. Open the bundle to move, colour, round or delete single bricks; they stay exact, in a STEP file too. {{ui:inspector.surfaceBrickSizes}} makes bricks and courses differ in size, as rough stone blocks. Loose bricks lie on flat faces only, at most 1500 of them. If some were changed by hand, the editor asks before it lays them all again.

![A wall with a window and loose bricks: a few taken away at the corner, one pushed out, two in another colour.](shot:loose-bricks)

{{ui:inspector.surfaceBrickPlaster}} lays a layer of old plaster over loose bricks, crumbled away in ragged patches where the bricks show. {{ui:inspector.surfaceBrickPlasterHole}} sets how large the patches are and {{ui:inspector.surfaceBrickPlasterDepth}} how far the plaster stands out over the bricks. The plaster is a part of its own, so it can be printed in another colour.

{{ui:surfaceTexture.timber}} and {{ui:surfaceTexture.stones}} are made for model buildings, such as the houses of a model railway or a diorama. {{ui:surfaceTexture.timber}} raises beams out of the wall, the plaster between them lying lower: posts {{ui:inspector.surfaceSpacingTimber}} apart, a sill and a plate to every storey of {{ui:inspector.surfaceTimberHeight}}, and {{ui:inspector.surfaceTimberRails}} across it. {{ui:inspector.surfaceTimberBracing}} chooses how much wood the panels hold: {{ui:surfaceTexture.timberBraces}} lean towards the middle from both ends, {{ui:surfaceTexture.timberCross}} sit under the lowest rail, {{ui:surfaceTexture.timberKnee}} in the top corners, and {{ui:surfaceTexture.timberMixed}} puts braces at the ends with crosses and corner braces between, as on many old houses. {{ui:inspector.surfaceTimberBeam}} and {{ui:inspector.surfaceDepthTimber}} make the beams wide and deep, {{ui:inspector.surfaceTimberGrain}} gives them a grain: 0 % none, below 50 % more and finer lines, above it two wide, deep grooves – from planed wood to rough planks. As with bricks, panels and storeys are rounded a little so that whole ones fit, from the bottom edge up. {{ui:surfaceTexture.stones}} lays an old wall of stones of different sizes in rough courses, the mortar joints lower and every stone bulging a little by its own amount. {{ui:inspector.surfaceStoneRound}} goes from broken stone with sharp edges (0 %) to rounded field stones (100 %); {{ui:inspector.surfaceStoneVary}}, {{ui:inspector.surfaceBrickJoint}} and {{ui:inspector.surfaceSeed}} say how different the stones are, how wide the joints and how they lie. Both are shape only, in one colour, so {{ui:inspector.surfacePatternPart}} can make the beams or the stones a part of their own in a second colour. On a slightly bent wall with {{ui:surfaceTexture.allRound}}, bricks, half-timbering, stones, squares and triangles are cut cleanly along their joints on faces leaning up to 45° as well; there the pattern is seen straight from the front, so the bricks come out a little longer.

{{ui:surfaceTexture.siding}} clads a wall with boards, for model buildings too. Under {{ui:inspector.surfaceSidingBoards}} they lie one above the other ({{ui:surfaceTexture.sidingLevel}}) or stand side by side ({{ui:surfaceTexture.sidingUpright}}); {{ui:inspector.surfaceSpacingSiding}} says how wide a board is. {{ui:inspector.surfaceSidingLap}} makes the boards lean out over each other: at 100 % every board runs from the wall out to its full depth, as clapboards do, and at 0 % the boards lie flat with only the joint between them, as wide as {{ui:inspector.surfaceSidingGap}} says. Level boards begin at the bottom edge, so a whole board stands on it.

{{ui:surfaceTexture.roof}} covers a roof for model buildings. Under {{ui:inspector.surfaceRoofType}} choose {{ui:surfaceTexture.roofShingles}}, {{ui:surfaceTexture.roofShakes}}, {{ui:surfaceTexture.roofSlate}}, {{ui:surfaceTexture.roofTiles}}, {{ui:surfaceTexture.roofSTile}}, {{ui:surfaceTexture.roofBeaver}} or {{ui:surfaceTexture.roofMetal}}. The pieces are laid in courses from the lowest edge, the eave, up the slope of every face, so both sides of a gable roof have their thick lower ends at the bottom. {{ui:inspector.surfaceSpacingRoof}} is what a piece shows of itself; {{ui:inspector.surfaceRoofWidth}} at 0 takes the covering's own width, and {{ui:inspector.surfaceRoofGap}} is the slit between two pieces. The depth is how far a piece stands out at its lower end. A metal roof has raised seams instead, {{ui:inspector.surfaceSpacingRoof}} apart, or {{ui:inspector.surfaceRoofWidth}} apart when that is set. Faces lying nearly flat stay smooth; round a tower's cone roof a whole number of pieces goes round.

{{ui:archPart.scale}} brings {{ui:surfaceTexture.bricks}}, {{ui:surfaceTexture.siding}}, {{ui:surfaceTexture.timber}}, {{ui:surfaceTexture.stones}} and {{ui:surfaceTexture.roof}} to a model scale such as H0 (1:87), so they fit the windows and doors of the same scale: every size is set to that of the real thing, a brick 2.6 mm long in H0. A brick counts as 225 × 75 mm with its joint. You can still change every size below; your change stays until you choose another scale, pattern or roof covering. Joints and depths are never set finer than 0.2 mm, as they would not show in a print. {{ui:archPart.scaleOwn}} takes any scale from 1:10 to 1:500.

The pattern {{ui:surfaceTexture.cracks}} grows cracks across the surface as in kintsugi, with kinks, branches and a width that tapers towards the end. {{ui:inspector.surfaceCrackStart}} tells where they begin: at the top rim of a vase or a cup, at the bottom, from the rim to the middle of a plate, or anywhere; under {{ui:inspector.surfaceCrackStyle}} they become lightning. With {{ui:inspector.surfaceCrackGold}} the notch is filled by a part of its own in gold, for a second filament; it goes along when you change or remove the texture. Under {{ui:inspector.more}} you set branches, zigzag and chipped edges, and another {{ui:inspector.surfaceCrackSeed}} throws the cracks anew.

{{ui:surfaceTexture.bark}} lays a tree's bark round a log: {{ui:surfaceTexture.barkOak}}, {{ui:surfaceTexture.barkPine}}, {{ui:surfaceTexture.barkSpruce}}, {{ui:surfaceTexture.barkBirch}} or {{ui:surfaceTexture.barkBeech}}, each at its own size and depth. {{ui:surfaceTexture.wood}} makes the body a piece of wood: under {{ui:inspector.surfaceWoodType}} choose oak, ash, beech, pine or walnut, under {{ui:inspector.surfaceWoodCut}} a log without its bark or a board, flat-sawn with its arches or quarter-sawn with straight lines. {{ui:inspector.surfaceRingWidth}} makes the grain fine or coarse. With {{ui:inspector.surfaceEndRings}} the ends of a log show the annual rings, and they match the grain on its sides: the rings run through the whole body as in a real piece of wood. Under {{ui:inspector.more}} you add {{ui:inspector.surfaceWoodKnots}}, and the rings bend round them.

With the pattern {{ui:surfaceTexture.text}} you stick a text onto the body like a label pressed on: the surface is unrolled round the place, so the letters keep their size on a vase's belly, on a slanted wall or over the edge of a box. {{ui:inspector.surfaceTextAround}} (0° is the front, 90° the right) and {{ui:inspector.surfaceTextHeight}} along the axis say where it goes; with the axis on X or Y, 0° is the top - that puts the text on a flat plate. {{ui:inspector.surfaceDirection}} engraves it or raises it. Over a real corner it tears like a sticker; the status message says so then. {{ui:prop.textVertical}} stacks the letters top to bottom here too. With faces picked, the text always lands on them, even where {{ui:inspector.surfaceTextAround}} and {{ui:inspector.surfaceTextHeight}} aim past them.

To keep part of the body smooth, or to texture only a part, use a helper body: put a box, a cylinder or a sphere where it should be, select it and choose under {{ui:inspector.surfaceMask}} either {{ui:surfaceTexture.maskExclude}} or {{ui:surfaceTexture.maskOnly}}. It turns transparent, and it counts when the other body gets its texture, also while it is hidden. Hide or delete it before printing. Other solid bodies can be a mask too, but not an imported model, a bundle, a body with a texture of its own or one with more than 20,000 triangles. A tube or a ring works as well: its bore stays outside the mask, so a tube put over a hollow cylinder textures only its outside wall and leaves the inside and the wall's thickness as they are.

The result is a mesh like an imported model, and it keeps the body it was made on. Select it later, also after saving, and the card shows the settings it was made with: change them and click {{ui:inspector.surfaceChange}}, and the texture is made again on that body, where and as large as the textured body stands now. {{ui:inspector.surfaceRemove}} gives the plain body back. Mask bodies count again when the texture is changed: hide them rather than delete them if you may change it later. Undo takes back each of these steps as well. After {{ui:inspector.surfaceChange}} the card stays on the texture group you were working on, and the button stays in sight at the bottom of the panel while you scroll through the settings. A pattern is hard to make out on a white body: {{ui:inspector.surfaceLook}} shows the body in a plain grey. That is a look only – the body, its colour and what you export stay as they are.
A textured body keeps the slope and the narrowing of the body under it: the {{ui:inspector.slope}} and {{ui:inspector.narrow}} cards show them greyed. To change them, click {{ui:inspector.surfaceRemove}}, change them and put the texture back on.

For a print in two colours, switch on {{ui:inspector.surfacePatternPart}}, with any pattern: the pattern becomes a part of its own, and {{ui:inspector.surfacePatternColor}} gives it its colour – to begin with one that stands out against the body, the next time the one you chose last. Out of the body, the part is what stands out, and the body stays as it was; into the body, the body gets the pattern cut in and the part fills the cut up to the surface, like the gold of the cracks. Both go together in a bundle: they move together, each keeps its colour, and a 3MF has them as two parts for the slicer. Change or remove the texture as before; the pattern part goes along. With several texture groups, all have to go the same way, out of the body or into it; a pattern going both ways stays one with the body.

## Painting in several colours

For a print in several colours, {{ui:paint.title}} colours parts of a body right in the design: a face, a round wall, the inside of a hole, a round patch or an area you draw round. It works like the paint tools of the slicers, but the paint is saved with the design. Select one body and click {{ui:paint.title}} in the {{ui:editor.section.surface}} group, next to {{ui:inspector.surfaceTexture}}. The panel offers the colours of your design, and {{ui:paint.customColor}} mixes one of your own. Under them, {{ui:paint.basicColors}} has the colours of a shape's colour card. Then paint in the view with one of six tools:

![{{ui:paint.title}}](shot:tool-paint)

- {{ui:paint.mode.fill}}: a click fills the face up to its sharp edges, like the bucket of a paint program: the top of a box, the wall of a cylinder, the floor of a pocket or the inside of a hole, each in one click. {{ui:paint.angle}} says how sharp an edge has to be to stop the fill; at 90° it runs over the edges of a box. Before you click, the area it would fill lights up under the pointer; [[Ctrl]] and the mouse wheel make the angle larger or smaller while you look.
- {{ui:paint.mode.circle}}: a click lays a round patch of the {{ui:paint.diameter}} set onto the surface, centred where you click, on a curved surface too. It stops at the body's sharp edges and never comes through on the back of a wall.
- {{ui:paint.mode.brush}}: hold the mouse button or the pen down on the body and paint a line, {{ui:paint.diameter}} wide. It follows the surface over curves and edges and never comes through on the back of a wall. With a pen or a drawing tablet, {{ui:paint.pressure}} makes a light touch paint thinner, down to a fifth of the diameter: good for eyes, teeth and fine lines. [[Ctrl]] and the mouse wheel, or the keys [ and ], make the brush or the circle larger or smaller; a see-through ball on the body shows where it paints. With {{ui:paint.ball}} the circle and the brush paint everything inside the ball, round edges and into hollows too, as the slicers' sphere does.
- {{ui:paint.mode.height}}: a click paints a band {{ui:paint.band}} tall level round the whole body at that height, like a headband; a see-through ring shows where it runs.
- {{ui:paint.mode.lasso}}: hold the mouse button and draw round an area. What you see inside the shape is painted; the back of the body behind it is not.
- {{ui:paint.mode.magnet}}: click roughly along an edge, and the line finds it: where the surface bends, the body's outline against what lies behind it, or the border of paint already on it. Click the first point, double-click or press [[Enter]] to close it; [[Backspace]] takes the last point back, [[Esc]] throws the line away. What you see inside it is painted, as with the lasso: to fill an eye you painted round with the brush, click once round its border. It also feels the gentle bends of a modelled surface, such as the rim of an eye socket. {{ui:paint.smooth}} evens the line out before it is laid, for the lasso too; corners stay where they are.

![A box painted with three of the tools: its top filled in yellow, a white circle on the front and a green star drawn round on the side, the Paint panel beside it.](shot:paint)

Several bodies can be painted at once, a wall of bricks for instance: select them all and open {{ui:paint.title}}. {{ui:paint.mode.lasso}}, {{ui:paint.mode.magnet}}, {{ui:paint.mode.brush}} and {{ui:paint.mode.height}} then paint every selected body they reach, {{ui:paint.mode.fill}} and {{ui:paint.mode.circle}} the one you click. Each body stays a body of its own, and one stroke over all of them is one step for Undo. Drawn over several bodies, the lasso leaves out what another body hides: bodies standing behind, and the faces two bricks touch with.

{{ui:paint.eraser}} takes the paint off again with the same tools, {{ui:paint.clear}} takes all of it off at once. Every stroke is a step of its own, so [[Ctrl]]+[[Z]] takes the last one back. Between strokes the right mouse button turns the view as always; {{ui:paint.done}} or [[Esc]] closes the panel. {{ui:paint.gaps}} tidies up: patches of one colour smaller than {{ui:paint.gapArea}} take the colour round them, so stray specks go and the printer changes colour less often.

{{ui:paint.pick}} takes a colour off any body in the view: click the place that shows it, and you go on painting with that colour. {{ui:paint.replace}} turns one colour into another wherever it shows on the bodies you are painting, their own colour too: choose the colour that goes, then click the button below it. That is one step for Undo.

The edges of a circle or a lasso are cut into the body's mesh, so a circle on the face of a box is round, not a few triangles, and the body stays closed. The paint belongs to the body: it moves and turns with it, stretches with it when you resize it, and a stroke that finds nothing any more after a change is left out. A 3MF export writes the paint as painted faces, which OrcaSlicer, Bambu Studio and PrusaSlicer print with their filaments (see [Files and saving](chapter:files-and-saving)); an OBJ keeps the colours too, an STL stays one colour. The other way round, a 3MF painted in one of these slicers brings its painted faces along as paint on the body, and you can change it like your own.

A group cut into one body, a box with its holes for instance, is painted as one body: paint it after cutting the holes, and its paint stays when you change the group in an open group. The parts of a bundle are painted one by one. A painted body that you group with others or cut a hole into keeps its paint: the group starts with {{ui:inspector.multicolor}} switched on. With {{ui:inspector.multicolor}} switched off the group shows in one colour. A group with {{ui:inspector.multicolor}} switched on keeps its colours when you round or chamfer its edges, hollow it with the walls inward, delete faces, simplify it or split it; after {{ui:editor.tool.offset}}, {{ui:inspector.surfaceTexture}} or hollowing with the walls outward they can be gone, and the status bar then says so. An imported mesh that is not closed is painted on its own triangles.

## A vase

The {{ui:shape.vase}} is a body of its own for vases, pots and lampshades. Its measures are under {{ui:inspector.properties}}, its form on the card {{ui:inspector.vaseForm}} and its pattern on the card {{ui:inspector.vasePattern}}; all of it can be changed at any time, also after saving:

![A vase with its settings: diameter and height first, the form and the pattern on their own cards below.](shot:vase)

- {{ui:prop.vaseProfile}}: bottle, bellied, bowl with neck, barrel, cylinder or funnel. The height and the widest diameter are the shape's own measures: drag the handles, or type {{ui:prop.vaseDiameter}} and {{ui:prop.height}}.
- {{ui:prop.vaseSection}}: a circle, a polygon with rounded corners or a wave (soft, pointed, arches or fins). {{ui:prop.vaseTwist}} turns it up the height, {{ui:prop.vaseSway}} lets it swing back and forth.
- {{ui:prop.vaseVaseMode}}: switched on, the vase is a solid body for the slicer's vase mode (also called spiralize): the slicer prints one wall in a spiral and leaves out the top and the infill. {{ui:prop.vasePrintView}} draws it as it will be printed, a thin vessel open at the top; switched off, you see the solid body. With {{ui:prop.vaseVaseMode}} off the vase gets a real wall and bottom for a normal print. With {{ui:prop.vaseBottom}} at 0 mm the hollow vase has no bottom: a tube open at both ends, for bells, mouthpieces and pipes. {{ui:prop.vaseRimEdge}} and {{ui:prop.vaseBaseEdge}} round or chamfer the rim at the top and the outer edge of the bottom, each with its own {{ui:lid.topEdgeSize}}. On a hollow vase the rim is shaped outside and inside, with at most half the wall from each side, which gives a fully round lip; a pattern on the wall and a surface texture stay as they are.

{{ui:prop.vaseSection2}} blends the cross-section into a second one up the height, say from a circle at the bottom to a hexagon at the top.

A new vase is plain. The card {{ui:inspector.vasePattern}} shows every pattern as a tile with a picture of it, worked out the way the vase gets it. Beside grooves, stripes, Voronoi joints and facets there are raised reliefs such as {{ui:vase.effectPetals}}, {{ui:vase.effectTulipLeaves}}, {{ui:vase.effectScales}} or {{ui:vase.effectHexagons}}, patterns worked out from formulas such as {{ui:vase.effectBricks}}, {{ui:vase.effectKnit}} or {{ui:vase.effectHammered}}, and {{ui:vase.effectLeaves}} with a row of leaf shapes of their own; with {{ui:vase.leafOwn}} you draw half a leaf yourself. {{ui:vase.effectPicture}} puts your own picture or a typed {{ui:prop.vasePatternText}} on the vase as a relief: light places stand out, dark ones lie deeper, all over, as a band round the vase or once. The relief lies on the vase's own form and the ground between is sunk in by {{ui:prop.vaseReliefDepth}}, so nothing stands out of the outline; {{ui:prop.vasePatternCount}} says how often the pattern goes round, {{ui:prop.vaseZoneFrom}} and {{ui:prop.vaseZoneTo}} where it starts and ends. Where the vase narrows, the pattern gets smaller with it; {{ui:prop.vaseLeafFixed}} keeps it the same size and puts fewer round the neck instead. Under {{ui:inspector.more}} are the finer settings and {{ui:prop.vasePrintFriendly}}, which is on to begin with: every lower edge of a relief then rises at 45° at most, so the vase prints without supports. If a pattern reaches into the neck where a lid sits, the card offers to keep the neck smooth. While you drag a slider, the view shows the vase roughly and builds it in full when you let go.

{{ui:inspector.vaseDraw}}, high up in the vase's settings, opens a large window of its own over the work area: in it you draw the vase yourself, in real millimetres. You move it by its title bar and make it larger from its corner; the vase in the view follows every change. {{ui:vaseDraw.tabProfile}} shows it from the side: drag the points, the top one sets the height, the widest one the diameter; {{ui:vaseDraw.handle}} gives a point an angle, {{ui:vaseDraw.corner}} a kink. {{ui:vaseDraw.tabSection}} shows the cross-section from above, and the {{ui:prop.vaseDrawSymmetry}} mirrors or repeats what you draw. {{ui:vaseDraw.tabTwist}} draws the twist as a curve up the height. An SVG file from a drawing program becomes the cross-section or the body form, the mesh of a model vase (STL, 3MF, OBJ) the body form. A photo of a vase can go behind the drawing to trace, or {{ui:vaseDraw.takeOutline}} takes its outline. {{ui:vaseDraw.trace}} does the same with settings: {{ui:vaseDraw.traceThreshold}} for how clearly the object must stand out from the background, {{ui:vaseDraw.tracePoints}} (3 to 40) and {{ui:vaseDraw.traceCorners}}; the new body form shows in red over the photo first and becomes the vase's with {{ui:vaseDraw.traceApply}}. Where the vase stands before a busy background (a shelf, a room), the search does not find it; then the **{{ui:vaseDraw.traceLasso}}** catches it: click roughly round the vase, between two clicks the line follows the edge by itself, and a click on the first point, a double click or [[Enter]] closes it. The body form then comes from the lasso; {{ui:vaseDraw.traceLassoOff}} lets the search look again. One drag of the mouse is one step of undo; while you drag, the view shows the vase roughly. The body form is drawn to the left of the axis, as in a sketch you revolve; the right side is its mirror image. When you are finished, **{{ui:inspector.vaseDrawDone}}** at the bottom closes the window: everything you drew is on the vase already.

![The window for drawing the vase: the outline with its points on millimetre paper, and beside it the fields for the chosen point.](shot:vase-drawing)

The line is edited as in a sketch. Hold [[Alt]] ([[Option]] on a Mac) and drag anywhere along it to bend it; the points stay put. [[Alt]] and a click on a point switches between {{ui:vaseDraw.corner}} and {{ui:vaseDraw.round}}, and [[Alt]] as you grab a handle splits it, so only that side moves. A double click on the line adds a point. With {{ui:sketch.refine}} switched on, a single click on the line adds a point and a click on a point removes it, one after another, until you press [[Esc]]. The buttons for the view stand at the top left, as in the sketch, and {{ui:inspector.snapGrid}} at the bottom right sets the step the points snap to. Under {{ui:vaseDraw.groupPhoto}}, sliders set how tall and how wide the object in the photo really is.

At the top of the card {{ui:inspector.vaseForm}}, {{ui:vase.purpose}} says what the body is for: a {{ui:shape.vase}} or a {{ui:vase.purposePot}} (the library has a tile of its own for the plant pot, too). A plant pot gets body shapes of its own ({{ui:vase.profilePotClassic}}, {{ui:vase.profilePotTub}}, {{ui:vase.profilePotBowl}}), a real wall, drain holes and a saucer, and a card {{ui:vase.purposePot}} with what belongs to it. {{ui:prop.vaseDrainHoles}} switches the drain holes on and off; the rows below it set how many there are and how wide. {{ui:prop.vaseDrainCenter}} puts a hole of its own size in the middle; the {{ui:prop.vaseDrainAround}} stand on a {{ui:prop.vaseDrainRing}} that can be set (0 lets the bottom's size choose it), starting at the {{ui:prop.vaseDrainStartAngle}}. Holes that do not fit are left out, and the check says why. The reason also stands right under the hole rows. {{ui:prop.vaseSaucer}} offers a dish the pot stands in, as a {{ui:vase.saucerFormPlate}} or {{ui:vase.saucerFormHug}}, level or with a {{ui:prop.vaseSaucerRise}} that wraps half round the pot; {{ui:vase.saucerDocked}} is a bowl that sits flush under the pot and carries its outline on downwards, held by pins or by magnets. {{ui:prop.vaseInnerPot}} adds a pot with holes in its bottom to lift out for watering; it keeps its distance from the inner wall also where the pot has fins or arches. {{ui:prop.vaseWallMount}} gives the pot a flat back with a rail and lays out a holder that is screwed to the wall; the pot slides in from above and hides the screws. {{ui:vase.partsAssemble}} puts the saucer, the inner pot, a lid or the holder together round the pot, to look at how they fit, and checks them against each other: the card names every pair that runs into each other, or says {{ui:vase.assemblyFits}} {{ui:inspector.vasePartsMake}} lays them out for printing again.

The third choice under {{ui:vase.purpose}} is a {{ui:prop.vaseLamp}} (the library has a tile of its own for it as well). It gets shade forms that print without supports ({{ui:vase.profileShadeCone}}, {{ui:vase.profileShadeBell}}, {{ui:vase.profileShadeDome}}, {{ui:vase.profileShadeLantern}}, {{ui:vase.profileShadeDrum}}), a thin wall and a carrier for the socket: with {{ui:prop.vaseLampSpokes}} the plate round the socket becomes a ring held by spokes, so light and warm air get through. {{ui:vase.lampOnBase}} stands the shade, without a bottom, on a base of its own with an LED disc or a screw socket in it ({{ui:prop.vaseLampBaseShape}}, {{ui:prop.vaseLampBaseHeight}}, {{ui:prop.vaseLampBaseRibs}}); the cable leaves at the back of the foot. {{ui:vase.lampWall}} makes a wall light: the front half of the shade with a flat back, and a back plate with screw holes as a part of its own. {{ui:prop.vaseLampBulb}} holds a common bulb (or your own measures) against the shade: the print check says whether it fits and how near it comes to the wall. In the slicer's vase mode a shade stands on a base or over an LED puck and is printed with no bottom layers.

The card {{ui:shade.card}} puts photos into the shade's wall: it gets thinner and thicker after them, so they appear when the lamp is on, on a cone, bell, dome or drum as well as on a shade with sides. {{ui:shade.start}} is all it needs. {{ui:shade.addPhoto}} takes up to eight different photos; with more places under {{ui:shade.count}} they take turns. With {{ui:shade.layout.frames}}, the pictures have one size with plain wall around them, and {{ui:shade.fit}} makes them as large as the shade allows. With {{ui:shade.layout.around}}, they share the whole shade, with a plain strip between them. The pictures are measured along the wall, so faces are never squeezed, however slanted the shade is. The relief is on the inside, so the shade looks smooth until the lamp is on; under {{ui:lithophane.relief}} you can put it outside. A pattern of the shade stops at the photos. A hanging shade is printed the other way up, so its photos stand on their heads in the view. Do not print a shade with photos in vase mode, because its wall is not equally thick everywhere.

The card {{ui:inspector.vaseFloor}} holds what the body needs besides its form. On a hollow vase: drain holes with a slope towards them, a hollow foot, an open wall ({{ui:prop.vaseCutout}}: Voronoi, honeycomb, diamonds or circles, for lanterns and baskets) and a {{ui:prop.vaseLamp}}, hanging, standing on a socket, over an LED puck, on a base of its own or on the wall. On a solid vase, {{ui:prop.vaseReinforce}} cuts fine slits through which the slicer prints ribs inside or a double wall in its vase mode, in one go. Recesses for rubber feet go with either. {{ui:prop.vaseRubberFootRing}} and {{ui:prop.vaseRubberFootStartAngle}} set where they stand, like the hole circle of the drain holes; at 0 each sits near the rim. A drain hole that would run into a recess is left out, and the check says so. {{ui:prop.vaseWatertight}} raises the wall and bottom of a hollow vase to at least 1.6 mm.

On the card {{ui:inspector.vaseParts}} the vase gets its accessories. {{ui:prop.vaseLegs}} can be moulded on, so they are part of the vase, or made to plug in, with sockets in the bottom; a stand holds the vase from below. A {{ui:prop.vaseSaucer}} catches the water, or hides in the foot. A hollow vase can take an {{ui:prop.vaseInsert}}: a plant insert, one with a water store for a pot that waters itself, a holder for stems or water tubes. A {{ui:prop.vaseLid}} slips over the rim, snaps into a groove or screws onto a thread in the wall. As a {{ui:vase.lidTeapot}} the top of the vase itself becomes the lid, as on a teapot: {{ui:prop.vaseLidHeight}} (or {{ui:prop.vaseLidJoint}}, from the bottom) sets how much, the pattern and the twist run on across the joint, a lip holds it in the opening, and {{ui:prop.vaseLidKnob}} adds a knob that is glued into a hole on top. {{ui:inspector.vasePartsMake}} lays the parts out beside the vase as objects of their own, ready to print, upside down where that prints better. The vase already has the sockets, groove or thread. With {{ui:prop.vaseVaseMode}} on there are none: legs to plug in and the snap, screw and teapot lids need a hollow vase. After changing a setting, lay them out again: the parts from before are replaced. If a part does not fit this vase, the editor says so, for example when an insert would not get through a narrow neck. Legs come at least three; with legs there are no recesses for rubber feet, and the holes in the bottom are the sockets of legs to plug in – {{ui:vase.legsNone}} under {{ui:prop.vaseLegs}} takes them away.

The card {{ui:inspector.vasePrint}} tells what the vase takes to print: its weight in the chosen {{ui:prop.vaseMaterial}} and the length of filament – for a solid vase worked out for the slicer's vase mode, one line along the wall. Below are notes on printing it: an overhang of more than 45° and where it is, a wall that is too thin, what a lid, a lamp or legs need, and the slicer settings for ribs and a double wall. A teapot lid is checked as it prints, upside down on its top: there a shoulder that narrows towards the rim overhangs. A coloured line at the top sums it up: {{ui:vase.verdictFine}}, {{ui:vase.verdictSupports}} or {{ui:vase.verdictNotes}}. For a relief the notes also name lower edges that overhang and pattern parts too fine to print.

{{ui:prop.vaseQuality}} sets how finely the vase is divided into triangles: finer looks smoother, but makes the editor slower with large vases.

A plain round vase is an exact body, like a revolved sketch: a circle as {{ui:prop.vaseSection}}, no pattern, a straight rim and bottom edge, and nothing cut into it (no drain holes, open wall, lid, lamp, legs, hollow foot, recesses for feet or wall rail). It then takes {{ui:editor.tool.chamfer}}, {{ui:editor.tool.fillet}} and {{ui:editor.tool.deleteFace}}, and the STEP export writes its true curved wall. Any other vase stays a mesh of triangles.

## Patties: a pattern plate

{{ui:shape.patties}} is a flat plate that carries a pattern: a stencil for glaze or paint, a stamp, a mat to roll a texture into clay, a trivet, a vent. You find it in the library under {{ui:library.section.decorative}}. The plate is built from its settings every time, so all of it can be changed at any time, also after saving:

![{{ui:shape.patties}}](shot:tool-shape-patties)

- {{ui:prop.pattiesPattern}}: {{ui:patties.pattern.warp}}, {{ui:patties.pattern.dots}}, {{ui:patties.pattern.petals}}, {{ui:patties.pattern.scales}}, {{ui:patties.pattern.waves}}, {{ui:patties.pattern.cells}}, {{ui:patties.pattern.bricks}}, {{ui:patties.pattern.triangles}}, {{ui:patties.pattern.diamonds}}, {{ui:patties.pattern.weave}}, {{ui:patties.pattern.herringbone}}, {{ui:patties.pattern.rays}}, {{ui:patties.pattern.pegboard}} under {{ui:patties.group.patterns}}, whose shapes fit together; under {{ui:patties.group.figures}} a heart, a drop, a moon, a cross, a leaf, a paw, a hexagon or a star, each a figure of its own. Choosing a pattern sets it to a good start; the rows below then show only what that pattern uses. The line under the field says how many figures the plate has and how much of it they take.
- {{ui:prop.pattiesMode}}: the figures are cut through the plate, stand on it, are pressed into it, or come alone without a plate. Figures alone, turned into a hole and grouped with a body, cut their pattern into that body.
- {{ui:prop.pattiesGap}}: the least width of plate between two figures, in millimetres. No bar between two figures is thinner, so a stencil stays in one piece and its bars print. Between the petals of a flower the bars are half as wide, but at least 0.4 mm, which is one line of a common nozzle. With {{ui:patties.mode.raised}} the bars are only grooves between the figures and are not printed, so they go down to 0.2 mm, in steps of 0.05 mm: fine mortar joints between bricks for a model railway. {{ui:prop.pattiesFrame}} is the solid edge round the pattern.
- {{ui:prop.pattiesBulge}}: above 0 the figures are largest at one point and shrink away from it, below 0 it is the other way round. The two focus rows move that point; in rings there is one row, {{ui:prop.pattiesFocusRing}}.
- {{ui:prop.pattiesLayout}}: {{ui:patties.layout.straight}} or {{ui:patties.layout.polar}}. In rings every figure keeps its shape and grows with its ring, and the bars are as wide at the rim as at the middle.
- {{ui:patties.pattern.pegboard}}: {{ui:patties.pegboardHint}}
- {{ui:prop.pattiesTilt}}: {{ui:patties.tiltHint}}
- {{ui:prop.pattiesShakeMove}}, {{ui:prop.pattiesShakeTurn}}, {{ui:prop.pattiesShakeSize}}: {{ui:patties.shakeHint}} Another {{ui:prop.pattiesSeed}} shakes them anew; the pegboard keeps its measures, so its hooks fit.
- {{ui:prop.pattiesChamfer}}: {{ui:patties.chamferHint}}

Under {{ui:patties.group.figures}} one figure is repeated - one of the ready ones or one of your own. {{ui:inspector.pattiesMotifLoad}}, right under the list, takes it from a drawing (SVG) or a picture (PNG, JPG), whose outline is traced. Holes inside the figure are filled in, so nothing falls out of a stencil. Your own figure sets how close the rows stand. Where its sides are pointed, such as a hexagon lying on its flat side, it comes out a little smaller, so the rows reach into each other as in a honeycomb; with fewer figures across they get larger again. {{ui:prop.pattiesAlternate}}: {{ui:patties.alternateHint}}

{{ui:patties.outline.polygon}} and {{ui:patties.outline.star}} under {{ui:prop.pattiesOutline}} give the plate corners: a hexagon, a triangle, a star. {{ui:prop.pattiesCorners}} or {{ui:prop.pattiesPoints}} sets how many there are, from 3 to 12. The plate starts with all its sides alike; pull it to another size and it is stretched.

{{ui:patties.outline.fan}} under {{ui:prop.pattiesOutline}} makes a stencil for a mug or a flower pot. Measure the vessel's diameter at the top and at the bottom and the length of its side, and type them in: the plate becomes the side of the vessel, unrolled flat. Printed 0.6 to 1 mm thick it bends round the vessel, and the rows of the pattern run level round it. {{ui:prop.pattiesSeamless}} leaves only half a bar at each end, so the pattern runs on where the ends meet.

{{ui:inspector.pattiesSvg}}, below the settings, saves the plate's edge and every figure as a drawing in millimetres, for a laser cutter or a cutting plotter.

A pattern plate is an exact body: it takes fillets, chamfers and holes and goes into STEP exports. Very large patterns stay a mesh, which can still be grouped, cut and exported as STL or 3MF.

## A picture frame

{{ui:shape.pictureFrame}} is a frame for a photo or a print, with a rabbet at the back for glass, picture, mat and backing. You find it in the library under {{ui:library.section.decorative}}. It lies on its back, face up, the way it prints without supports. The frame is built from its settings every time, so all of it can be changed at any time:

![A picture frame lying on its back, face up, the way it prints.](shot:picture-frame)

- {{ui:pictureFrame.pictures}}: {{ui:pictureFrame.pictures.single}}, {{ui:pictureFrame.pictures.joined}} or {{ui:pictureFrame.pictures.hinge}}, for two pictures of the same size. Side by side, both share one bar in the middle, and the frame hangs on the wall as one. With a hinge they are two frames that stand on a shelf like an open book: {{ui:inspector.separateParts}} takes them apart, so each can be printed on its own, on its back. Then push a piece of 1.75 mm filament through each hinge as its pin; the line under the setting says how long. The hinge needs a straight side, so an oval gets the shared bar instead. If it has turn buttons, after separating select each frame together with its buttons and use {{ui:editor.tool.bundle}} ([[Ctrl]]+[[B]]), so that they move together. With {{ui:pictureFrame.hingeFlat}} the two frames close flat, face to face, like a book, and nothing presses on the hinge; it stands out a little at the front for that. Switched off, nothing stands out, but the frames fold only about half way.
- {{ui:pictureFrame.format}}: a common size such as 13 × 18 cm or A4, or {{ui:pictureFrame.formatOwn}} with {{ui:pictureFrame.artWidth}} and {{ui:pictureFrame.artHeight}}. {{ui:pictureFrame.overlap}} is how far the frame reaches over the picture's edge at the front. {{ui:pictureFrame.swap}} turns a portrait picture into a landscape one and back; the hangers stay at the top, so on a landscape picture they are on the long side. {{ui:prop.length}}, {{ui:prop.width}} and {{ui:prop.height}} at the top are the outside size of the whole frame. Changing them only stretches the finished frame, with its moulding and keyholes; {{ui:pictureFrame.artWidth}} and {{ui:pictureFrame.artHeight}} build it anew.
- {{ui:pictureFrame.glass}}, {{ui:pictureFrame.artThickness}} and {{ui:pictureFrame.backerThickness}} set how deep the rabbet is. With {{ui:pictureFrame.mat}} a mat lies in front of the photo; {{ui:pictureFrame.matBorder}} is how wide it shows round the photo, and the frame grows by that much.
- {{ui:pictureFrame.outline}}: {{ui:pictureFrame.outline.rect}}, {{ui:pictureFrame.outline.rounded}} (with {{ui:pictureFrame.cornerRadius}}), {{ui:pictureFrame.outline.arch}} or {{ui:pictureFrame.outline.oval}}.
- {{ui:pictureFrame.profile}}: {{ui:pictureFrame.profile.flat}}, {{ui:pictureFrame.profile.bevel}}, {{ui:pictureFrame.profile.rising}}, {{ui:pictureFrame.profile.cove}}, {{ui:pictureFrame.profile.bead}}, {{ui:pictureFrame.profile.ogee}}, {{ui:pictureFrame.profile.steps}}, {{ui:pictureFrame.profile.astragal}} or {{ui:pictureFrame.profile.channel}}. {{ui:pictureFrame.profileWidth}} and {{ui:pictureFrame.profileHeight}} are the moulding's size, {{ui:pictureFrame.relief}} how deep its shape goes, and {{ui:pictureFrame.edgeBreak}} takes the sharpness off both visible edges.
- {{ui:pictureFrame.edge}}: {{ui:pictureFrame.edge.plain}}, {{ui:pictureFrame.edge.waves}}, {{ui:pictureFrame.edge.scallops}}, {{ui:pictureFrame.edge.pearls}} or {{ui:pictureFrame.edge.zigzag}}, with {{ui:pictureFrame.edgeAmplitude}} and {{ui:pictureFrame.edgePitch}}. The pattern is spaced so that it closes evenly round the frame.
- {{ui:pictureFrame.hangers}}: {{ui:pictureFrame.hangers.center}} or {{ui:pictureFrame.hangers.two}} cuts keyhole slots into the back of the top bar. Put a nail or screw with a head up to 8 mm into the wall, push the head through the round hole and let the frame slide down. The slots open towards the print bed, so the frame still prints without supports.
- {{ui:pictureFrame.turnButtons}}: {{ui:pictureFrame.turnButtons.one}} or {{ui:pictureFrame.turnButtons.two}} puts small turn buttons on the back that hold the backing, so it need not be glued in. They print in place with the frame, each lying in its own pocket beside the rabbet. Put in glass, picture and backing, then turn each button a quarter turn so it reaches over the backing; turn it back to take the picture out.

The line under the settings says what size glass, mat and backing may be at most, how much of the picture shows, and how deep the rabbet is. Where the rabbet needs more room than the moulding has, the moulding is built higher or wider, and the line says so too.

A frame larger than the print bed: {{ui:pictureFrame.split}}, under the frame's settings, opens {{ui:editor.tool.split}} in {{ui:split.modeFit}}, which cuts it into pieces that fit the bed and are joined with connectors. The line above the button says whether the frame fits whole or into how many pieces it is cut. A picture frame with a plain outer edge is an exact body: it takes fillets, chamfers and holes and goes into STEP exports. Frames with a patterned outer edge stay a mesh, which can still be grouped, cut and exported as STL or 3MF.

With one hanger in the middle of the top bar, the cut moves a little to the side of its keyhole slot where the bed has room, so both pieces get their connectors and the slot stays whole.

## A lithophane

{{ui:shape.lithophane}} turns a photo into a thin plate whose thickness follows the picture: hold it against the light and the photo appears. You find it in the library under {{ui:library.section.decorative}}. It stands upright, as it is printed, and shows a sample picture until you choose a photo of your own.

- **{{ui:lithophane.photoCard}}:** {{ui:lithophane.load}} opens a JPG, PNG or WebP file; you can also drop it on the picture. This picture shows what the print looks like with the light on, worked out from the thicknesses, so you can judge it before you print. Below it are {{ui:lithophane.turn}}, {{ui:lithophane.mirror}} and {{ui:lithophane.invert}}, then {{ui:lithophane.zoom}}, {{ui:lithophane.brightness}}, {{ui:lithophane.contrast}} and {{ui:lithophane.sharpness}}. Where the photo is cropped, drag the picture to choose the part shown. The photo stays in the design, in grey and with at most 1024 points on its longer side, so you can change everything later.
- **{{ui:lithophane.form}}:** {{ui:lithophane.form.flat}} suits a stand, a window or a picture frame. {{ui:lithophane.form.curved}} stands by itself; {{ui:lithophane.angle}} sets how far it goes round. {{ui:lithophane.form.lamp}} goes all the way round, and {{ui:lithophane.form.lantern}} has four sides with rounded corners. A lamp shows the photo several times, as set under {{ui:lithophane.count}}. {{ui:lithophane.seam}} parts them; at 0 they blend into each other. {{ui:lithophane.taper}} makes the lamp narrower or wider at the top.
- **{{ui:lithophane.format}}:** as long as the whole photo is shown, width and height follow each other. The list has the usual photo sizes, which fit into a {{ui:shape.pictureFrame}} for that size. At other proportions the photo is cropped: {{ui:lithophane.wholePhoto}} shows all of it again, and {{ui:lithophane.fit.whole}} on the photo card keeps the size and makes the border wider instead.
- **{{ui:lithophane.thicknessSection}}:** {{ui:lithophane.thinnest}} is white in the photo, {{ui:lithophane.thickest}} is black. With {{ui:lithophane.tone.light}}, layerling chooses the thicknesses so that the lit picture looks like the photo. {{ui:lithophane.translucency}} says how much light your filament lets through: if the middle tones of your print come out darker than in the preview, lower it a little.
- **{{ui:lithophane.glow}}** shows the lithophane lit in the 3D view as well. Switch it off to see the relief.

{{ui:lithophane.addStand}}, {{ui:lithophane.addBase}} and {{ui:lithophane.addFrame}} put a matching part beside it, ready to print. A flat lithophane gets a {{ui:shape.lithophaneStand}} with a slot that leans back a little; a lamp gets a base with a groove for its wall and a pocket for an LED tea light. Under {{ui:lithophaneStand.light}} you can choose an E27 or E14 socket instead; the base is then hollow, with a way out for the cable at the back, and prints upside down. The picture frame holds the plate with turn buttons, without glass and backing.

**Printing:** print a lithophane standing, not lying: only then do the tones come out fine and not in steps. Use white filament, 100 % infill and layers of 0.12 mm or thinner, print slowly and add a brim. Use only LED light in a lamp: a candle or a hot bulb melts the plastic.

The photo's surface is a mesh of many small triangles; {{ui:lithophane.detail}} sets how fine it is. You can group and cut it and export it as STL or 3MF. The stand and the picture frame are exact bodies for edge tools and STEP.

A {{ui:prop.vaseLamp}} takes photos in its own wall as well, on every form of shade; the section about the {{ui:shape.vase}} says how.

## Building parts for model houses

Doors, windows, shop fronts, dormers, chimneys, gargoyles and signs for a model house or a railway layout: the library has them under {{ui:library.section.architecture}}, one tile for each style. A tile puts in a part of its style; in the part's card you pick any of the 62 parts under {{ui:archPart.model}}, narrowed down with {{ui:archPart.style}} or with a word in {{ui:archPart.search}}. The part is built from its settings, so all of it can be changed at any time:

![A building part for a model house, an adjustable arch window, with the part search, the style, the part list and the cutout button in the card.](shot:arch-part)

- {{ui:archPart.width}} and {{ui:archPart.height}} build the part anew at that size, so arches and bricks keep their shape. Pulling at the handles only stretches it.
- {{ui:archPart.scale}} sets the model railway scale the part is built in: O, H0, TT, N, or {{ui:archPart.scaleOwn}} for any other, such as 1:100. The catalogue is drawn at O (1:45); at another scale {{ui:archPart.width}}, {{ui:archPart.height}} and {{ui:archPart.relief}} get smaller or larger together, and the next part you take from the library starts in the same scale. With {{ui:inspector.keepProportions}} switched on, a new {{ui:archPart.width}} takes {{ui:archPart.height}} and {{ui:archPart.relief}} along, and the other way round; [[Shift]]+[[Enter]] in the field does the same for one change.
- The rows below show what this part has: {{ui:archPart.relief}}, its divisions (muntins, panels, planks), {{ui:archPart.arch}}, {{ui:archPart.roofAngle}} for a dormer, {{ui:archPart.text}} for a sign, {{ui:archPart.hollow}} with its {{ui:archPart.smokeDia}} for a smoke generator, and {{ui:archPart.openPanes}} to put clear film in from behind.
- {{ui:archPart.bevel}}: sills and ledges are sloped underneath, so the part prints without supports.
- {{ui:archPart.barWidth}} (windows and doors with muntins): how wide the bars are. Without a value of its own they follow the size and get thin on a small window. For a 0.4 mm nozzle set 0.8 to 1 mm, and they print even on a 12 × 8 mm window. Make the window smaller with {{ui:archPart.width}} and {{ui:archPart.height}} for this: pulling at the box stretches the bars too.
- {{ui:archPart.textBothSides}} (hanging signs): the text stands on both sides of the board, readable from either way along the street. The sign still prints flat on its side without supports.

The number on a tile's corner says how many parts its style has; hold the pointer over the tile to see it next to the 62 in all.

For a brick wall with recesses, such as a retaining wall on a railway layout, {{ui:archPart.cat.klinker_stadthaus}} has two parts without a window:

- **Brick Arch (Rowlock)**: an arch of bricks on edge, with one to three rings under **Brick Rings**. {{ui:archPart.width}} is the recess's width and {{ui:archPart.height}} how high the opening rises above its top corners, where the arch sits; the rings go round it. Half the width makes a round arch, less a flat segmental arch, more a pointed arch. {{ui:archPart.addCutout}} puts the recess's arched top in its place as a hole, as deep as {{ui:archPart.wall}}: group it with the wall and the recess gets its round top.
- **Brick Capping Course**: the cap along the top of a wall; put it there with [[C]]. **Length** runs along the wall, {{ui:archPart.height}} is the wall's thickness and {{ui:archPart.relief}} the height of one course. **Brick Courses** sets how many there are: each is offset by half a brick, and the top one is bricks on edge.

A new part lies on its back, the side that is glued on: that is also how it prints best. Move it over a wall and it lands on the wall upright, as every new shape lands on the face under the pointer; a part you already have goes there with [[C]]. A dormer lands on a sloped roof the same way. A hanging sign and a chimney also offer {{ui:archPart.posePrint}} under {{ui:archPart.pose}}.

Place the parts first, then give the wall its surface texture: bricks, stones, boards and half-timbering end cleanly round every part on the wall, the {{ui:archPart.clearance}} further out, and the part sits on a smooth bed. {{ui:archPart.smoothTexture}} switches this off for one part. If you move a part later, make the texture again.

{{ui:archPart.addCutout}} puts the opening that belongs behind the part in its place there, as a hole: the openings behind the panes for a light, the opening under a dormer, the flue of a hollow chimney down through the roof. {{ui:archPart.wall}} sets how deep it reaches. Group it with the wall or the roof and it cuts through.

{{ui:inspector.separateParts}} takes a part apart into its pieces, one body for each colour: frame, door leaf, panels, glass, sign and letters. Every piece stays where it was, in the colour of what it is, so you can paint it, give it a texture of its own, put a hinge on a door, or print the glass and the letters in another filament. The pieces still overlap where they were joined, so together they are the part again. A part taken apart loses its settings: set its size first.

### Step by step: a brick wall with a window

1. Put in a {{ui:shape.box}} as the wall and make it, for example, 100 × 4 × 70 mm.
2. Open {{ui:library.section.architecture}} in the library and drag a window onto the front of the wall. It stands upright on the wall, its back against it.
3. In the window's card, pick another part under {{ui:archPart.model}} if you like, and set {{ui:archPart.width}} and {{ui:archPart.height}}.
4. For a light inside the house, set {{ui:archPart.wall}} to the wall's thickness (4 mm here) and click {{ui:archPart.addCutout}}. Select the wall and the cutout and click {{ui:editor.tool.group}} ([[Ctrl]]+[[G]]): the wall now has the opening behind the panes.
5. Select the wall, open {{ui:inspector.surfaceTexture}} and choose {{ui:surfaceTexture.bricks}}. The bricks stop round the window, and it keeps a smooth bed to be glued on.
6. Print the window on its back, as a new part lies, and glue it onto its bed. Or print it on the wall, with the wall lying on its back: the sloped sills need no supports.

### A house roof

{{ui:shape.houseRoof}} is a finished roof for a model house. You find it under {{ui:library.section.architecture}}. It lies on its flat underside, so it prints without supports, and you set it on top of the walls. {{ui:houseRoof.type}} offers {{ui:houseRoof.type.gable}}, {{ui:houseRoof.type.hip}} (a pyramid over a square house), {{ui:houseRoof.type.halfHip}}, {{ui:houseRoof.type.gambrel}} and {{ui:houseRoof.type.mansard}} with a steep lower part, and {{ui:houseRoof.type.shed}}.

![The six roof types side by side.](shot:house-roofs)

Type the size of your house, measured outside the walls, into {{ui:houseRoof.length}} and {{ui:houseRoof.width}}: {{ui:houseRoof.overhang}} is added all round, and {{ui:houseRoof.pitch}} sets the height. Pulling at the handles changes the roof's size as well, and the pitch follows.

The roof is solid. For a light inside, use {{ui:editor.tool.hollow}} with the underside open. {{ui:inspector.surfaceTexture}} with {{ui:surfaceTexture.roof}} covers it with shingles or tiles, and dormers and chimneys land on its slopes.

### A window frame

{{ui:shape.windowFrame}} is a flat frame with openings of one size, measured in millimetres: an office window in N scale, a row of factory windows, a window with muntins. You find it under {{ui:library.section.architecture}}. {{ui:prop.width}} and {{ui:windowFrame.windowHeight}} are the window's outside size, {{ui:windowFrame.depth}} its thickness. It lies on its back, as it prints.

- {{ui:windowFrame.columns}} and {{ui:windowFrame.rows}}: 3 and 1 are three openings side by side, 1 and 3 three openings one above the other, 2 and 3 a window with six panes.
- {{ui:windowFrame.border}} is the width round the openings, {{ui:windowFrame.divider}} the width of the bars between them.

The openings share what is left and are all the same size. The line under {{ui:windowFrame.divider}} gives the clear size of each opening. When the numbers leave no room, it says how many openings fit, and the frame stays closed until they do. It also warns when a border or bar is thinner than 0.4 mm, one line of a common nozzle. Border and bars keep their width when you change the size later, typed or with the handles.

Example: 18 × 8 mm with 3 openings side by side, a 1 mm border and 0.8 mm dividers gives openings of 4.8 × 6 mm.

### A caged ladder

{{ui:shape.cagedLadder}} is a fixed ladder with a safety cage for model silos, tanks and industrial buildings, built from its measures in millimetres. You find it under {{ui:library.section.architecture}}. It stands upright with the wall behind it and comes out as one joined body. {{ui:cagedLadder.height}} is the ladder's height: a taller ladder gets more rungs, and with {{ui:cagedLadder.cageEnd}} raised as well the cage gets more hoops. {{ui:cagedLadder.cage}} switches the cage on or off; its hoops stand at both ends and evenly between.

The line under {{ui:cagedLadder.firstRung}} gives the clear width, the number of rungs and hoops and the depth from the wall, and warns when something does not fit or is thinner than 0.4 mm.

Example: 45 mm high, 4.8 mm wide, rails and rungs 0.65 mm, rungs every 3 mm from 3 mm gives 14 rungs and 3.5 mm clear; a cage from 15 to 42 mm with hoops at most 9 mm apart has hoops at 15, 24, 33 and 42 mm.

### Entry stairs

{{ui:shape.entryStairs}} is a short flight of steps with a landing for a raised door of a model building, built from its measures in millimetres. You find it under {{ui:library.section.architecture}}. It stands with the wall behind it and comes out as one joined body, a part of its own to print and glue in front of the door. {{ui:entryStairs.rise}} is the height of the landing, the door's threshold: more {{ui:entryStairs.risers}} make each step lower and the flight longer, the landing stays where it is.

{{ui:entryStairs.style}} is solid concrete (closed steps) or open wood (planks between two stringers). {{ui:entryStairs.railing}} puts posts and a handrail on the left, the right or both sides, as seen walking up, with one post at every step. The line under {{ui:entryStairs.landing}} gives the height of each riser, the width over all and how far the stairs reach from the wall.

Example (N scale): 3.6 mm to the threshold in 3 risers, 6.5 mm clear, treads 1.3 mm and a 4 mm landing give three risers of 1.2 mm and stairs reaching 6.6 mm from the wall; with 4 risers the landing stays at 3.6 mm.

### A grating platform

{{ui:shape.gratingPlatform}} is a landing or walkway for model industrial buildings, with a steel bar grating as its deck and railings round it. It goes well with the caged ladder and the entry stairs. You find it under {{ui:library.section.architecture}}. It lies flat as it prints and comes out as one joined body. {{ui:gratingPlatform.length}}, {{ui:gratingPlatform.width}}, {{ui:gratingPlatform.thickness}} and {{ui:gratingPlatform.frame}} set the deck; the grating fills the field inside the frame by itself.

![Three parts for model railways: the caged ladder, the entry stairs and the grating platform with its railings.](shot:model-railway-parts)

{{ui:gratingPlatform.grating}} is a relief on a plate (the bars stand on a solid backing, {{ui:gratingPlatform.reliefDepth}} deep, for very small scales) or open (real openings between the bars, all joined to the frame). Changing one for the other keeps the footprint, the top and the railings. The main bars are spread evenly, so each gap is at least {{ui:gratingPlatform.gap}}; {{ui:gratingPlatform.barsAlong}} turns the pattern by 90°. The line under {{ui:gratingPlatform.minimum}} gives the number of bars, their real gap and the cross bars' distance, and warns when an open grating's bars or gaps, or the railing, are thinner than the print minimum.

Each edge gets its own railing switch. {{ui:gratingPlatform.postSpacing}} is the most the posts stand apart; {{ui:gratingPlatform.midrail}} and {{ui:gratingPlatform.toePlate}} add a middle rail and a plate at the foot. {{ui:gratingPlatform.opening}} leaves a gap in one edge's railing for a ladder or stairs, with a post on each side; {{ui:gratingPlatform.openingOffset}} counts from the left end of the front and back edges and from the back end of the left and right edges.

Example (N scale): 12 × 8 mm with a 0.8 mm frame, railings on all four edges and a 4 mm opening 2 mm from the corner of the left edge, the middle of the short edge. Main bars of 0.3 mm with gaps of at least 0.5 mm give 7 bars with 0.54 mm gaps, and cross bars at most 1.5 mm apart give 6 of them, 1.49 mm apart.

### A lattice tower

{{ui:shape.latticeTower}} gives you the parts of an antenna mast for a model landscape. You find it under {{ui:library.section.architecture}}. {{ui:latticeTower.part}} chooses between {{ui:latticeTower.section}}, {{ui:latticeTower.top}} with a sleeve for the antenna's pipe, {{ui:latticeTower.basePlate}} and {{ui:latticeTower.topPlate}}. A real mast often has legs 30 cm apart: at a scale of 1:10 that is a {{ui:latticeTower.face}} of 30 mm.

![An assembled antenna mast from a base plate, section and top beside single parts on the build plate, with the lattice tower settings on the right.](shot:lattice-tower)

Parts with the same {{ui:latticeTower.plan}}, {{ui:latticeTower.face}}, {{ui:latticeTower.leg}} and pins fit on each other. The pins on the legs of one part go into the holes under the next. Print a base plate, as many sections as you like and a top, and put them together. A {{ui:latticeTower.pin}} of 0 leaves pins and holes out.

For a model railway, first choose the {{ui:archPart.scale}}: every measure of the tower follows it, only {{ui:latticeTower.play}} and {{ui:latticeTower.bolt}} stay. Then type the size you want as the real size divided by the scale, for example `50ft/160` at N. In small scales the rods would be too thin to print, so {{ui:latticeTower.minRod}} then goes to 0.8 mm. The mast turns out a little stouter than the real one, and its legs have no room for pins.

{{ui:latticeTower.bracing}} sets how the legs are joined. The bays are spread evenly, none higher than {{ui:latticeTower.bay}}. A large {{ui:latticeTower.end}} keeps the legs bare at both ends, for example to set them into a foundation.

To put the parts together in the design, align them by their middles and lift each one until its foot stands on the top of the legs under it. The pins then stand in the holes.

## Pipe clamp

{{ui:shape.pipeClamp}} wraps round a pipe or rod and clamps tight with a screw and nut. You find it under {{ui:library.section.connections}}. It lies flat as it prints, with the pipe running straight up and the screw horizontal.

![A pipe clamp in one piece, with the pocket for the nut in one of its ears.](shot:pipe-clamp)

- {{ui:pipeClamp.parts}} switches between {{ui:pipeClamp.onePiece}} and {{ui:pipeClamp.twoHalves}} (two opposite gaps and two screws). {{ui:pipeClamp.strap}} builds one half ring with two flat wall-mounting ears, through holes and an optional head counterbore (no nut pocket, single pipe only). Turn on {{ui:pipeClamp.singleEar}} for a one-hole strap with an ear on one side only. Turn on {{ui:pipeClamp.slots}} (one pipe only) to cut narrow grooves into the bore along the whole width, so the ring bends instead of being stressed when you push it over a large pipe; {{ui:pipeClamp.slotWidth}}, {{ui:pipeClamp.slotPitch}} and {{ui:pipeClamp.slotDepth}} set them, and the outer wall always keeps at least 1.2 mm. {{ui:pipeClamp.pClip}} builds a thin band nearly all the way round a cable or pipe, with both ends running out on the same side as stacked rounded tabs separated by {{ui:pipeClamp.gap}}; one wall screw goes through both tabs into the wall (single pipe only, no head counterbore or nut pocket).
- {{ui:pipeClamp.spacer}} (with {{ui:pipeClamp.strap}} only) adds a separate plate that goes between strap and wall, so the pipe stands off the wall by {{ui:pipeClamp.spacerThickness}}. It has the strap's outline and the same screw holes, and lies beside the strap ready to print. Choose screws that much longer.
- {{ui:pipeClamp.diameter}}, {{ui:pipeClamp.play}} and {{ui:pipeClamp.wall}} set the ring; {{ui:pipeClamp.widthAlongPipe}} is the box height.
- {{ui:pipeClamp.gap}} is the slit the screw closes, and {{ui:pipeClamp.screwSize}} picks the clearance hole, head counterbore and hex nut pocket from M3 to M8.
- {{ui:pipeClamp.earLength}} extends the ears past the ring for washers (not for {{ui:pipeClamp.pClip}}). The hole stays in the middle, and the ear is never shorter than the screw and pockets need.
- {{ui:pipeClamp.sinkHead}} and {{ui:pipeClamp.nutPocket}} can each be turned off for a plain hole on that side.
- {{ui:pipeClamp.diameter2}} above 0 adds a second ring beside the first, with its own diameter, for two pipes side by side: in one piece each ring has its own gap and screw at its end, as two halves one gap runs through both rings and a screw sits at each end. {{ui:pipeClamp.screwRows}} puts several screws side by side on a wide clamp; the width grows to hold them.

The line under {{ui:pipeClamp.parts}} tells you which screw (ISO 4762) and nut to buy, or which wall screws for a strap or a P-clip. {{ui:pipeClamp.widthAlongPipe}} stops at the smallest width that fits the screw head or nut pocket, named under the field, so the body stays closed.

## Keyhole hanger

{{ui:shape.keyhole}} is the picture frame's keyhole slot as a hole of its own, so any part can hang on a nail or a screw in the wall. You find it under {{ui:library.section.holes}}. It opens at the bottom: put it into the back of a part lying on the print bed, its bottom on the bed. The screw's head goes through the round hole, then the part slides down until the head hooks behind the lip.

- {{ui:prop.keyholeHead}} is the round hole for the head; the chamber behind the lip is just as wide. {{ui:prop.keyholeLength}} is the whole keyhole, from the end of the round hole to the end of the slot.
- {{ui:prop.keyholeShank}} is the narrow slot for the screw's shank, {{ui:prop.keyholeLip}} the lip the head hooks behind, and {{ui:prop.keyholeDepth}} how deep the pocket goes. Leave at least 1.5 mm of material above it.

Seen from above, the slot points away from you: turn the shape so it points to the top of the part as it hangs. The chamber's flat ceiling is a short bridge, which prints without supports.

![A keyhole hanger as a hole, with head hole, slot length, shank slot and lip in the properties.](shot:keyhole)

## Building bricks

Under {{ui:library.section.bricks}} the library has clamping bricks that fit the studs of the bricks you already have: plates, bricks, tiles, baseplates, slopes, round bricks, cones, corner plates, arches and bricks with pin holes. Each entry is a starting point; the properties make any size of it. They are built to the measures the system has used for decades: 8 mm from stud to stud, a plate 3.2 mm high and a brick three plates high. Only plain parts are made, without lettering on the studs or a maker's name.

![A 2 × 4 building brick on a plate with studs, and the brick's settings: type, common size, length and width in studs, height in plates.](shot:building-bricks)

{{ui:library.section.bricksBuild}}: {{ui:brick.type.window}}, {{ui:brick.type.door}}, {{ui:brick.type.fence}}. {{ui:library.section.bricksMotion}}: {{ui:brick.type.gear}}, {{ui:brick.type.wheel}}. {{ui:library.section.bricksHinge}}: {{ui:brick.hingeNote}} The gear and wheel turn on a cross axle of your own through their cross hole; a gear has 8 teeth per stud of its size, so two gears mesh when their axles are half the sum of their sizes apart: two of 3 studs at 3 studs. Print gears and wheels lying flat. On a gear, {{ui:prop.boreRotation}} turns the cross hole in degrees without moving the teeth, and the button next to it sets a half-tooth offset in one click.

{{ui:library.section.bricksAdapter}}: three parts that make a shape of your own fit on bricks. {{ui:brick.type.studHoles}} and {{ui:brick.type.undersideHole}} are holes: stand them level with the flat underside of your shape and group both. {{ui:brick.type.studHoles}} cuts one hole for each stud and suits any flat underside, also between slanted walls. {{ui:brick.type.undersideHole}} cuts the whole hollow of a plate at once and leaves its tubes; {{ui:brick.plates}} sets how deep it goes. {{ui:brick.type.looseStuds}} is for a flat top: put them on it and group both, and bricks click on there. {{ui:brick.play}} works for all three.

{{ui:brick.type.axleHole}}: an axle goes straight down through the plate where four studs meet. {{ui:brick.type.gutter}} has a channel along it instead of studs, {{ui:brick.type.steps}} rise a row at a time to the back. {{ui:brick.type.figure}} is a little person in one piece that stands on two studs. {{ui:brick.plates}} makes it a child or an adult, and its nose shows the front. {{ui:brick.type.movingFigure}} is the same person in four parts: print them as they lie, push the head and the arms on until they click, and the head turns and the arms swing. {{ui:brick.play}} makes the joints looser or tighter.
Fits the studs of toy bricks you already have.

- {{ui:brick.type}} changes the kind of part. A plate, a brick, a tile and a baseplate are all {{ui:brick.type.block}}: they differ only in height, studs and underside.
- {{ui:brick.commonSize}} picks a usual size at once. {{ui:brick.length}} and {{ui:brick.width}} count studs, {{ui:brick.plates}} counts plates: 1 is a plate, 3 a brick. The line under it gives the size in mm and, for a slope, its angle.
- {{ui:brick.studs}}: {{ui:brick.studs.none}} makes a tile, {{ui:brick.studs.center}} a jumper plate. {{ui:brick.hollow}} gives the tubes that grip the studs below; switched off, the underside is solid as on a baseplate.
- {{ui:brick.scale}}: {{ui:brick.scale.large}} doubles everything, {{ui:brick.scale.mini}} halves it. {{ui:brick.scale.free}}: {{ui:brick.pitchHint}}
- {{ui:brick.play}} adjusts the fit to your printer: print a 2 × 2 brick first and try it on bricks you have. Too tight, raise it by 0.05; too loose, lower it. {{ui:brick.playForAll}} puts the value you found on every brick in the design and starts new bricks with it, in new designs too. Locked bricks and bricks in groups keep theirs.
- {{ui:brick.playUnderOwn}} is for a printer that needs another value underneath than on the studs: {{ui:brick.playTubes}} then sets the tubes under wider bricks, {{ui:brick.playPins}} the thin pins under bricks one stud wide, and {{ui:brick.play}} only the studs. Until you turn it on, the underside follows {{ui:brick.play}}. The holes for studs and the underside to cut out have no fit for studs, only the one for the underside.
- {{ui:brick.wall}}: {{ui:brick.wallHint}} 1.2 mm is usual at the normal size, and from 1.5 mm on the walls touch the studs below. Try it on one brick first: thicker walls make bricks harder to pull apart. {{ui:brick.playForAll}} hands the wall thickness on as well.
- {{ui:workspace.fitTestMake}}: {{ui:brick.fitTestHint}}

The box follows the settings. Except at the free size, dragging the box or typing a size takes the nearest whole studs and plates, so the part is never stretched and still fits other bricks. Print bricks with the studs up, without supports.

## Arrow

{{ui:shape.arrow}} is a flat arrow for showing a direction, such as which way a knob turns. Lay it on a face and raise or sink it like any shape.

![A straight arrow and a curved one. The curved arrow is selected, its settings stand on the right.](shot:arrow-shape)

- A straight arrow points along its length; {{ui:prop.arrowHeadWidth}} is its width. A curved one runs clockwise round a circle: {{ui:prop.diameter}} is the outer edge of its head, {{ui:prop.arrowAngle}} how far round it goes.
- {{ui:prop.arrowShaft}} and {{ui:prop.arrowHead}} set the shape of the arrow, {{ui:prop.arrowDouble}} adds a second head and {{ui:prop.arrowReverse}} turns a curved arrow the other way.

## Egg

{{ui:shape.egg}} under {{ui:library.section.basic}} is a solid egg to begin with. Under {{ui:prop.eggParts}} you can choose two hollow halves instead, for example to hide sweets in at Easter, or a jagged crack.

- {{ui:prop.width}} and {{ui:prop.height}} are always those of the closed egg; two parts side by side take more room. {{ui:prop.eggWidest}} sets how high above the bottom the egg is widest. {{ui:prop.eggBase}} lets it stand firmly; without one, an egg in one piece hardly touches the print bed. {{ui:prop.eggHole}} is a hole for a string through the tip, in an egg in one piece right through to the bottom.
- The two halves part at the widest point. {{ui:eggParts.screw}}: a thread holds them together ({{ui:prop.pitch}} sets how coarse it is). {{ui:eggParts.slip}}: friction holds them. {{ui:eggParts.click}}: a ridge snaps into a groove. Such an egg is at least 20 mm wide and 30 mm high; a smaller one is enlarged to that size.
- {{ui:eggParts.hinge}}: the egg opens and closes like a box. Print both halves as they stand, put them together and push a piece of 1.75 mm filament through the knuckles as the pin; the line under {{ui:prop.eggParts}} says how long. A ridge at the front snaps shut ({{ui:prop.eggBead}} sets how hard), and the small tab above it opens the egg. The neck has a fixed length here.
- {{ui:prop.eggNeck}} is how far the lower half reaches into the upper one; a longer neck holds better. {{ui:prop.bearingClearance}} is the room between the two on each side: more if the halves are too tight, less if they are too loose. In a new egg it starts from your printer's play once you have measured that with the fit test (in the chapter on printing), otherwise from 0.2 mm. Halves that slip together start from half of that, as only friction holds them. When they click, {{ui:prop.eggBead}} sets how hard they close, not the clearance: less if they will not click together, more if they come apart too easily.
- {{ui:eggParts.crack}}: a groove runs round the egg in a zigzag; {{ui:prop.eggCrackWidth}} and {{ui:prop.eggCrackDepth}} set it. {{ui:eggParts.broken}}: two hollow shells whose jagged edges fit into each other, without a joint that holds them. {{ui:prop.eggTeeth}}, {{ui:prop.eggToothHeight}} and {{ui:prop.eggCrackAt}} shape the crack in both cases.
- The egg is drawn with as many sides as its size asks for. Turn {{ui:prop.sidesFollowSize}} off and you set {{ui:prop.sides}} yourself, from 32 to 512 in steps of four; the number counts round the egg and from bottom to top. Halves that go into each other never get coarser than their size asks for, so the room between them stays. The exact body is always round.

Halves and shells stand side by side, ready to print; {{ui:inspector.separateParts}} makes two objects of them. They are hollow already, and {{ui:prop.bentTubeWall}} sets how thick they are. In all its forms the egg is an exact body, and the STEP export writes it as one. An egg in one piece you hollow with {{ui:editor.tool.hollow}}; if it has a crack and the walls grow {{ui:shell.direction.inward}}, it becomes a mesh of triangles. {{ui:prop.eggPointedCeiling}} is on by default so the inside tapers to a point and the round ends print without supports; turn it off for a round hollow like the outside. A low, wide egg has no room for a ceiling that steep and may still need supports, and so may an egg from an earlier version.

![In front an egg in two halves that screw together, behind it one in one piece with a jagged crack, beside them the settings with width, height, parts and widest point.](shot:egg)

On hollow halves and broken shells, {{ui:shell.openWall}} cuts see-through Voronoi cells right through both parts while keeping the seam ring, the joint (neck, thread, ridge and groove), the hinge knuckles, the pull tab, a flat base and the string hole solid. {{ui:shell.openWallCell}}, {{ui:shell.openWallWeb}} and {{ui:shell.openWallShuffle}} shape the pattern; {{ui:shell.openWallSupportFree}} starts on and points every cell upwards in print orientation so the cells print without supports. Switching {{ui:shell.openWall}} on turns {{ui:prop.eggPointedCeiling}} off for an even wall thickness all the way to the tips (you can still turn it back on; the inside near the tips then prints without supports as well). Very dense open walls stay a triangle mesh; smaller counts keep an exact body for STEP export.

![A hinged egg with an open Voronoi wall, both halves side by side ready to print, beside its open-wall settings.](shot:egg-open-wall)

## Profile bar

{{ui:shape.profileBar}} under {{ui:library.section.basic}} is a straight bar with the cross-section of a structural profile, for frames, rails and stiffeners. {{ui:prop.profileBarType}} picks the section: {{ui:profileBar.i}}, {{ui:profileBar.t}}, {{ui:profileBar.u}}, {{ui:profileBar.c}}, {{ui:profileBar.z}}, {{ui:profileBar.l}}, {{ui:profileBar.omega}}, {{ui:profileBar.slotted}} or {{ui:profileBar.insert}}.

- {{ui:prop.width}} and {{ui:prop.height}} are the outside of the section, {{ui:prop.length}} is how long the bar is. {{ui:prop.profileBarWeb}} is the upright part, {{ui:prop.profileBarFlange}} the plates across it, and {{ui:prop.profileBarRadius}} rounds the corners between them. An I beam as wide as it is high is an H beam. In the U channel the web is the floor and the flanges are the two sides.
- {{ui:profileBar.c}}: a {{ui:profileBar.u}} whose two sides end in short lips that turn back in, as used in metal buildings. {{ui:prop.profileBarLipLength}} is how far a lip reaches in, measured from the outside; the lips are as thick as the sides ({{ui:prop.profileBarFlange}}). It stands on its lips, so only the web on top is bridged when printed.
- {{ui:profileBar.omega}}: {{ui:prop.profileBarSize}} offers the 35 mm DIN rail, 7.5 or 15 mm high. It lies on its two flanges, and {{ui:prop.profileBarHat}} is the outside of the raised part. Keep {{ui:prop.profileBarFlange}} close to the original so that clips still fit, and make {{ui:prop.profileBarWeb}} stronger if the rail has to carry something: plastic bends sooner than steel.
- {{ui:profileBar.slotted}}: {{ui:prop.profileBarSize}} offers 20, 30 and 40 mm with a slot on each side. {{ui:prop.profileBarSlot}}, {{ui:prop.profileBarLip}} and {{ui:prop.profileBarBore}} can be changed. Slots differ from maker to maker, so measure your nuts first. 20 × 40 mm has two slots on each long side and one on each short side.
- {{ui:profileBar.insert}}: slides into the slot of a {{ui:profileBar.slotted}} from the end and closes it flush with the outside. {{ui:prop.profileBarSize}} names the profile it fits, and {{ui:prop.snapFitClearance}} is the gap on each side. It lies on its wide side, so it prints without supports. For other slots, change the width, the height and the two thicknesses.
- {{ui:prop.profileBarFill}} in the settings of a {{ui:profileBar.slotted}} lays a solid bar beside it that fills a slot down to its floor. It follows the bar's size and length, and {{ui:prop.profileBarFillPlay}} is the gap on each side. It slides in from the end and prints without supports. Delete the bar and the filler stays, so it can be printed alone; copy it for more slots.
- {{ui:prop.profileBarSnap}} is a cover that snaps into the slot from outside: its two legs catch behind the lips on both sides. {{ui:prop.profileBarSnapGrip}} is how far they reach behind each lip. Press it in from one end to the other; to take it out, push a small screwdriver between the cover and the lip and lift. It prints lying on its cover, without supports, and can be cut to any length.
- To let a bar slide in another part, copy it, make the copy a hole and group it with that part. {{ui:prop.profileBarClearance}} makes the section of the hole larger on every side; the length stays, so let the hole stick out of the part a little at the ends.

Every profile is an exact body: you can fillet and chamfer its edges, and the STEP export writes it as one.

![The nine profiles side by side: I, T, U, C, Z and L, the DIN rail, the slotted extrusion and the slot insert.](shot:profile-bar)

![A slotted extrusion with its two fillers beside it: the solid one and the cover strip that snaps in.](shot:profile-bar-fillers)

## Corrugated sheet

{{ui:shape.corrugatedSheet}} under {{ui:library.section.architecture}} is roofing and siding for model houses, halls and sheds. {{ui:prop.corrugatedType}} picks the section: {{ui:corrugated.wave}}, {{ui:corrugated.trapezoid}}, {{ui:corrugated.rib}}, {{ui:corrugated.rPanel}}, {{ui:corrugated.agPanel}} or {{ui:corrugated.seam}}.

- {{ui:prop.width}} and {{ui:prop.height}} are the outside of the section, {{ui:prop.length}} runs along the corrugations. {{ui:prop.corrugatedThickness}} is how thick the sheet itself is.
- {{ui:prop.corrugatedPitch}} is the distance from one crest to the next. A whole number always fits across the width, so the sheet is built with the nearest pitch that does; the line below the setting shows it. Both edges end flat: put two sheets side by side and the pattern carries on.
- {{ui:corrugated.rPanel}} and {{ui:corrugated.agPanel}} are the two sheets most metal buildings in North America are clad with. Each starts with the proportions of the real one: a pitch of 9.6 times the height for the R panel (12 to 1 1/4 inches), 12 times for the Ag panel (9 to 3/4 inches). Make the sheet a whole number of pitches wide and they come out exactly.
- Small corrugations print lying flat. Stand a sheet with large ones on its end, or its crests need supports.

The sheet is an exact body: you can cut holes into it and fillet its edges, and the STEP export writes it as one.

![The six corrugated sheets side by side: wave, trapezoidal, ribbed, R panel, Ag panel and standing seam.](shot:corrugated-sheet)

## Gemstone

{{ui:shape.gemstone}} under {{ui:library.section.basic}} builds decorative gemstones for jewellery, ornaments and craft projects. {{ui:prop.gemCut}} picks one of six cuts: {{ui:gem.cut.round}}, {{ui:gem.cut.emerald}}, {{ui:gem.cut.princess}}, {{ui:gem.cut.pear}}, {{ui:gem.cut.marquise}} or the smooth {{ui:gem.cut.cabochon}}.

- {{ui:prop.gemTable}} sets the flat top facet as a share of the stone's width, {{ui:prop.gemGirdle}} sets the vertical rim thickness in millimetres, and {{ui:prop.gemCrown}} splits crown and pavilion height on a full pointed stone.
- {{ui:prop.gemFlatBack}} is on by default: it cuts the underside flat at the girdle for gluing and support-free printing. Turn it off for a full stone with a pointed pavilion, and print the pointed stone with supports or lying upside down on its table.
- For a matching setting, duplicate the stone, make the copy slightly larger, turn it into a hole and group it with your base.

Every cut is an exact body — planar facets on the faceted cuts and a true curved dome on the cabochon — so edges can be filleted and the STEP export writes it cleanly.

![The six cuts side by side.](shot:gemstone)

## Shaped Cylinder

{{ui:shape.shapedCylinder}} under {{ui:library.section.basic}} is a cylinder whose top and bottom bulge out or curve in, each by its own amount. Seen from above it can also be an oval, a D or a bean.

- {{ui:prop.shapedEdge}} is the height of the wall. It stays as it is while {{ui:prop.shapedTop}} and {{ui:prop.shapedBottom}} move the middle of the two faces. You can also drag the dots over the middle.
- {{ui:prop.shapedBottomMode}}: {{ui:shapedBottomMode.own}}, {{ui:shapedBottomMode.follow}} for a dish of even thickness, or {{ui:shapedBottomMode.mirror}} for a lens.
- {{ui:prop.shapedTopRim}} and {{ui:prop.shapedBottomRim}} round the edges. {{ui:prop.shapedOpening}} makes a ring or a sleeve of it, with {{ui:prop.shapedWall}} the same all the way round.
- {{ui:prop.shapedSide}}, {{ui:prop.shapedWidest}} and {{ui:prop.shapedFullness}} shape the outline: 100, 50 and 0 is the plain circle or oval.

It is an exact body: you can hollow it, use it as a hole and fillet its edges, and the STEP export writes it as one.

![Four shaped cylinders: a dome, a dish, a ring and a bean-shaped one.](shot:shaped-cylinder)

## Marble track

{{ui:shape.marbleTrack}} under {{ui:library.section.systems}} is a piece of track for a marble run. {{ui:marbleTrack.type}} is {{ui:marbleTrack.straight}} or {{ui:marbleTrack.curve}}; a curve of more than 360° is a spiral. Print a few pieces and put them together.

- {{ui:marbleTrack.slope}} is how far the track falls, even all the way: 6 % is 6 mm on 100 mm. The line under it gives the fall from one end to the other. A spiral is built steep enough for the marble to pass under the turn above.
- {{ui:marbleTrack.floor}}: {{ui:marbleTrack.round}} for marbles, {{ui:marbleTrack.flat}} for small cars. For a car, type its width into {{ui:marbleTrack.marble}}.
- {{ui:marbleTrack.marble}}, {{ui:marbleTrack.play}} and {{ui:marbleTrack.wall}} make the cross-section. It stands upright at both ends whatever the slope, so all pieces with the same three values fit each other, straight or curved, round or flat.
- {{ui:marbleTrack.pinHole}} are two holes in each end. Push short pieces of 1.75 mm filament into them to join two tracks; the line under the setting says how deep the holes are. If your printer makes small holes tight, make them a little larger.
- {{ui:marbleTrack.solid}} fills the space under the track, so it prints without supports. Up to 350° it can be switched on; a spiral needs supports.

When you change a setting, the upper end stays where it is. Change the size with the settings: pulling at the handles stretches the track, and then its ends no longer fit the others.

To build a run in the editor, move the next piece's upper end against the lower end of the one before, at the same height. It is an exact body: you can fillet its edges, and the STEP export writes it as one.

![Marble tracks: a straight one with a round groove, one with a flat floor, a curve and a spiral.](shot:marble-track)

## Panel scale

{{ui:shape.panelScale}} under {{ui:library.section.enclosure}} builds graduated markings and upright numbers for rotary knobs and linear sliders on electronics front panels. The body consists only of the ticks, optional arc and numbers with no base plate (0.6 mm high by default): keep it solid to print raised or multi-colour on a front panel, or switch to {{ui:inspector.hole}} to recess or engrave it.

- **{{ui:panelScale.type.dial}}:** places ticks on a circular arc around the knob. Set {{ui:panelScale.diameter}} (default 24 mm) and {{ui:panelScale.angle}} (30° to 360°, gap at the bottom; at 360° the duplicate end tick is omitted cleanly), and optionally switch on {{ui:panelScale.arc}} to connect the inner ends of all ticks.
- **{{ui:panelScale.type.linear}}:** lays horizontal ticks along a vertical track of {{ui:panelScale.length}} (default 60 mm), with {{ui:panelScale.numbers}} on the left, on the right or hidden.
- **Values and ticks:** set {{ui:panelScale.from}} and {{ui:panelScale.to}} (including ranges such as 0 to 11 or -20 to 3), {{ui:panelScale.steps}}, {{ui:panelScale.minor}}, {{ui:panelScale.tickLength}}, {{ui:panelScale.tickWidth}} and {{ui:panelScale.textSize}}. Number spacing is calculated from the text height and dense ticks or labels are thinned automatically so nothing overlaps.
- **Panel cutouts:** {{ui:panelScale.addShaftHole}} (default 7 mm cylinder) or {{ui:panelScale.addSliderSlot}} (capsule matching the scale length, default 2 mm wide) adds an ordinary hole aligned to the scale that you group with the front panel.

It is an exact CAD body with planar tick faces, true circular arc faces and the font's exact curves for STEP export and edge tools.
