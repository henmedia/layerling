---
title: Preparing for 3D printing
summary: Choosing your own printer, being warned when something does not fit, and laying the part the right way.
---

## Choosing your printer

Open the settings (the cogwheel in the title row, {{ui:editor.workspaceSettings}}) and switch to the area {{ui:workspace.workplane}}. Under {{ui:workspace.printer}} you pick your printer from a list of over 230 common models, including Bambu Lab, Prusa, Creality, Anycubic, Elegoo and many more.

![The workplane settings with a printer chosen. Print bed and maximum print height come from the slicer profile.](shot:settings-workplane)

Three things happen:

- The workplane takes the size of the print bed.
- In the corner of the workplane appear the printer's name and its build volume. If the writing gets in the way, switch it off with {{ui:workspace.showPlateLabels}} under {{ui:workspace.workplane}}; that also goes for the design's name at the front left. With a Bambu Lab H2D, H2D Pro, H2C or X2D the plate also shades the strips that only one of the two nozzles reaches.
- layerling **warns** when something does not fit. To park parts beside the plate without the message, clear {{ui:workspace.warnBedOverhang}} under {{ui:workspace.workplane}}; the export still warns. {{ui:status.bedOverhangOff}} in the message itself does the same.

Most printer profiles come from OrcaSlicer. If you would rather work without a printer, choose {{ui:workspace.printerNone}}. You can also set the size of the workplane by hand.

Delta printers such as those by FLSun or SeeMeCNC, or the Anycubic Predator, print on a round plate. With one of them the workplane is round too, as wide as the plate, and a body is too large as soon as it reaches past the rim. A round body is measured by its own outline, not by the box round it, so a cylinder nearly as wide as the plate still fits.

## When something does not fit

A body that sticks out over the edge of the print plate is marked. A message tells you which sides overhang and by how much. It is the same if the part is **too tall**: the height counts from the lowest body, just as the slicer sets the model down.

![The box is wider than the print bed of the Bambu Lab A1 mini. The message at the bottom says by how much.](shot:printer-overhang)

The warning does not stop you from working on. It is a hint so you do not find out only in the slicer that the part is too big. A part that is too big can often be split: cut it in two with {{ui:editor.tool.split}} and print both halves separately.

The button {{ui:status.bedOverhangMove}} in the message lays the bodies that reach past the side back onto the plate, round everything else there; [[Ctrl+Z]] takes it back.

If you park parts beside the plate on purpose, click the small cross in the message. The warning is then gone for exactly these bodies. Once one of them fits again and you move it out later, or another body sticks out, the message comes back. Hidden bodies never count, so hiding the parked parts works as well.

## Laying the part right

How a part lies on the plate decides its strength and looks. Two tools in the {{ui:editor.group.arrange}} area help:

- {{ui:editor.tool.layFlat}}: click a face and the part lies with that side down. The best print direction in one click.
- {{ui:editor.tool.dropToWorkplane}} ([[D]]): sets the part on the workplane when it floats somewhere in the air.

A few rules of thumb for direction:

- Large flat faces down. They stick best.
- Lay long, loaded parts so the layers do not run perpendicular to the load. Layers are the weakest direction.
- Avoid overhangs steeper than 45°, or give them supports in the slicer.

## Finding overhangs

In the menu next to the eye ({{ui:editor.visibilityOptions}}), **Show overhangs** switches the overhangs on. Every face that points down more steeply than 45° is then hatched red and white - that is where the printer would need supports. What rests on the plate stays clear. So you see while designing whether a sphere, an arch or a horizontal hole prints without supports; the [teardrop hole](chapter:threads-and-mechanics) is made for exactly that. Turn the part or lay it on another face with {{ui:editor.tool.layFlat}}, and the hatching follows at once.

How steep your printer manages is set in the settings under {{ui:workspace.appearance}}: from 30° (careful) to 70° (for printers with good part cooling). A face that lies inside another body or rests on one may still be hatched, but it does not count in the figures under the view or in the print check: it prints as the inside of that body.

## Support ribs for a tilted part

A part printed tilted on one edge, at 45° say, often needs no supports: its faces are steep enough. But it stands on a thin edge and can fall over. The {{ui:supportRib.title}} holds it: a thin rib stands under its lower face a small gap away, on an oval foot, and tiny bridges hold the part to it. Turn the part onto its edge first and let it stand on the plate.

![A plate printed standing at 45°, held by a support rib under its lower face.](shot:support-rib)

1. Select the part and click {{ui:supportRib.title}} in the {{ui:editor.section.splitShape}} group of the ribbon, right-click the part, or find it with [[Ctrl]]+[[K]].
2. Click the lower face where the rib should stand. The face must look down, slope between 15° and 75° and reach down to the plate; the rib stands straight down the face from your click. If the part's bottom edge is rounded or chamfered, the face may stop up to 3 mm above the plate: click the flat face above the rounding.
3. Set {{ui:supportRib.nozzle}}, {{ui:supportRib.layerHeight}} and {{ui:supportRib.firstLayer}} as in your slicer. The rib is two lines of the nozzle thick, the gap to the part half a line; each bridge is one line wide and exactly one layer high and lies on a layer of the print, so the slicer prints it as one thin line that breaks off cleanly. {{ui:supportRib.height}} is how high the rib reaches up the face (half way to start), {{ui:supportRib.bridgeSpacing}} how far apart the bridges are, in whole layers.
4. Under {{ui:supportRib.more}} the thickness, the gap, the bridges' width and the foot's thickness can be set by hand (until then they follow the nozzle and the layers), as can the foot's width and the roundings where the rib meets the foot and at its top. With {{ui:supportRib.bridgeGap}} above 0 the bridges no longer reach into the part but stop that far before it, measured in the layer: the slicer then prints each as a path of its own, which holds the part by the squash of its line and comes off without a mark (half a line, 0.2 mm for a 0.4 mm nozzle, is a good start). Make {{ui:supportRib.gap}} wider with it, so the bridges still cross part of it.
5. {{ui:supportRib.apply}} adds the rib. With {{ui:supportRib.bundle}} (on to start) rib and part are bundled: they move together and go to the slicer as two bodies side by side, joined by the bridges in the print.

The rib is a mesh body: to change it, delete it and make it again. Each use makes one rib; to pick a different face before creating it, click {{ui:supportRib.repick}}, and for more ribs open the tool again or repeat the rib with {{ui:editor.tool.array}}. The rib must not run into the part anywhere, and the part must stand on the plate - otherwise the window says why. Your settings are kept in this browser for the next rib.

{{ui:clearance.title}} and {{ui:printCheck.title}} know the rib: that its bridges reach into the part, and that the rib and its bridges are thin and lie one layer high across the gap, is meant to be so and is not reported. A rib made with layerling 1.148.0 does not carry this mark yet; make it again and the checks leave it out.

## Wall thickness, clearance and chamfers

- Walls should be at least two extrusion lines wide, so 0.8 mm with a 0.4 mm nozzle. Sturdy parts need 1.2 to 2 mm.
- Where two parts fit into each other you need clearance: usually 0.2 to 0.4 mm, depending on the printer. Make a small test pair before you print the big part.
- Many people lightly chamfer the lower edge that sits on the plate. That keeps the first layer from spreading ("elephant foot").

## Your printer's play: the fit test

Every printer prints holes a little smaller and pins a little thicker than they are drawn, each by its own amount, so the clearance two printed parts need is a guess at first. Measure it once instead. In the settings under {{ui:workspace.workplane}}, {{ui:workspace.fitTestMake}} puts a fit test on the plate: a 60 × 20 × 4 mm plate with seven holes for one 5 mm pin, each drawn 5 mm plus twice 0.05, 0.10, 0.15, 0.20, 0.25, 0.30 or 0.40 mm, the value raised beside it, and the 5 mm pin itself, standing beside the plate with a small chamfer on top. It is made of ordinary shapes, so it prints with the rest of the plate, without supports.

![{{ui:fitTest.name}}](shot:tool-fit-test)

On a printer whose bed moves back and forth, the tall, thin pin can wobble loose or come out wavy at its foot, brim or not. Tick {{ui:workspace.fitTestBase}} before you make the fit test: the pin then stands on a small 10 mm plate that holds on to the bed. It does not touch the plate's socket but rests on a small nub in its floor; once printed, bend the pin to and fro and it snaps off.

Print it as it lies, then push the pin, chamfered end first, into the holes from the tightest on. **The snuggest hole the pin still turns in** gives your printer's play. Type its number under {{ui:workspace.printerPlay}}, or click it among the values below the field. The play is per side, in millimetres, and the browser keeps it for every design; an empty field means not measured.
With several printers, choose the one you print on under {{ui:workspace.printer}} first: each printer keeps a play of its own, and new uses start from the play of the printer the design is set to. A printer without one uses the play set while no printer was chosen.

From then on, new uses start from the play instead of the built-in value: {{ui:lid.gap}} and {{ui:lid.hingePinPlay}} in the {{ui:editor.tool.lid}} tool, the clearance of a new {{ui:shape.dovetail}}, {{ui:shape.profileBar}}, {{ui:shape.snapFit}}, {{ui:shape.bearing}}, {{ui:shape.egg}}, {{ui:shape.foldingHandle}}, {{ui:shape.frenchCleat}}, {{ui:shape.drawerCabinet}} and {{ui:shape.energyChain}} and of the {{ui:prop.uChannelLid}} of a U channel, {{ui:prop.clearance}} of a new nut or tapped hole - twice the play, as that is the room across the whole diameter - and {{ui:clearance.threshold}} in {{ui:editor.tool.clearance}}. The same goes for {{ui:split.connectorClearance}} of all connectors in {{ui:editor.tool.split}}. {{ui:jigsaw.play}} in {{ui:editor.tool.jigsaw}} starts from it too. So do {{ui:adapter.joinGap}} in {{ui:editor.tool.adapter}} and {{ui:lightLetters.clearance}} in {{ui:shape.lightLetters}}. {{ui:cutOut.clearance}} in {{ui:editor.tool.hollow}} with the walls {{ui:shell.direction.outward}} starts from it as well. While such a field still holds that value, "{{ui:printerPlay.fromFitTest}}" beside it says where the number comes from. A hinge printed in place and the joints of the {{ui:editor.tool.flexi}} tool keep their 0.4 mm: printed in one piece, their gaps also have to stay open between the layers, which a pin printed apart does not measure. Room for pressing in a magnet (except the magnets of {{ui:editor.tool.split}}) or a Gridfinity key, and room for a bought socket or board, keep their own values too. Bodies already in a design never change, nor does a design you open.

## Checking the size on paper

A part that has to fit something - a fan, a circuit board, a pattern of screw holes - is quickly checked on paper before you print it in 3D. A sheet of paper takes seconds; a test print costs time and filament, and if a measure is off, it has to be printed again.

1. Select the part, click {{ui:editor.export}} and choose the format **2D**, then PDF.
2. Under {{ui:export.drawing.paper}} pick the paper in your printer, A4, A3, US Letter or US Tabloid. A bigger drawing is split over several pages of it.
3. Print at 100 % or "actual size", never "fit to page".
4. Measure one overall size on the sheet with a ruler. When it matches the number beside it, the print is at its true size: lay the real part on it.

What the paper cannot show is how your printer deviates: the plastic shrinks a little and holes come out tighter. The fit test above shows that. More about the drawing in [Files, saving and sharing](chapter:files-and-saving).

## Checking the print

{{ui:editor.tool.printCheck}}, next to {{ui:editor.tool.clearance}} in {{ui:editor.group.print}}, looks at the selected objects, or at every visible object when nothing is selected, and says in one window what would go wrong when printing. Each of its five lines is green when it found nothing, and orange with what and where when it did:

- **{{ui:printCheck.thin.title}}**: places thinner than two lines of the nozzle - 0.8 mm with a 0.4 mm nozzle. The slicer leaves such a wall out or prints it as one weak line. Choose your nozzle under {{ui:printCheck.nozzle}} at the top of the window (0.2 to 0.8 with one click, any other in the field). The thin places are painted red with a light grid on the bodies, and the line names the thinnest place and how much surface is too thin. Places smaller than 1 mm² and sharp edges, such as the edge of a wedge, are left out.
- **{{ui:printCheck.floating.title}}**: a body, or a separate part of one, that touches neither the plate nor another part (within 0.05 mm). It would be printed in the air. A part resting on a part that stands is fine. A part that lies entirely below the workplane is listed here too: nothing of it is printed.
- **{{ui:printCheck.contact.title}}**: a part on the plate whose first layer is very small for its height, such as a sphere or a cone on its tip. It can come loose while it prints. The check warns below 0.5 mm² of footprint, measured 0.1 mm above the plate, for each millimetre of height: a sphere is always below that, a cube of 10 mm has 10.
- **{{ui:printCheck.overhang.title}}**: the same figures as **Show overhangs**, at the angle set there.
- **{{ui:printCheck.openMesh.title}}**: an imported mesh with open edges, or edges that three or more faces share. The slicer has to guess where such a mesh is inside.
  Where the openings are small or small flat gaps, {{ui:printCheck.openMesh.closeHoles}} closes them in one undo step and checks that the mesh is closed; large openings stay open.

![A tray whose right wall is only 0.6 mm thick: Print check paints it red and names it in the window.](shot:print-check)

{{ui:printCheck.show}} on a line takes the camera there; it selects the floating parts, those standing on too little and the open meshes, and for the overhangs it switches **Show overhangs** on. While a finding is in the view, its button says {{ui:printCheck.hide}} and takes it out again, so you can look at one finding alone. The thin walls are in the view from the start. When the window closes, **Show overhangs** is on or off as it was before (switched by hand in the meantime, it stays that way). Bodies that overlap are checked joined, as the slicer joins them. If you change the design while the window is open, it shows {{ui:printCheck.stale}}; click that or {{ui:printCheck.checkAgain}}. [[Esc]] closes the window. Nothing in the design changes. An AI runs the same check with `layerling_check_print`. The window only checks, it does not print or save anything: to print, export the design for your slicer with {{ui:editor.export}} in {{ui:editor.group.file}}. {{ui:printCheck.openExport}} in the window closes the check and opens the export.

### Print analysis and layer view

{{ui:editor.tool.layerCheck}}, next to {{ui:editor.tool.printCheck}}, goes one step further: it cuts the selected objects (or every visible one) into the layers your printer lays down and compares each layer with the one below, all in one go. You do not have to page through layers to find a problem: the window lists its **findings**, problems (red) first, then hints (yellow), from the bottom up. Each line says where and how bad, for example "Layer 83–97 (16.6–19.4 mm): Overhang 62°, 1.4 cm²", and what helps. Layers in a row with the same problem at the same place make one finding.

![The print analysis of a ball.](shot:layer-view)

Before it looks at layers it checks the whole: a part that reaches into the print bed ({{ui:finding.kind.inBed}}; layers below the workplane are not counted), a part that floats above it, a mesh that is not closed, a part larger than the printer chosen in the settings. Then, layer by layer: {{ui:finding.kind.unsupported}} (a place that starts with nothing under it, such as the arms of a T), {{ui:finding.kind.overhang}} (a hint from 45°, a problem from 60° from the vertical), {{ui:finding.kind.bridge}} (a hint from a span of 10 mm), {{ui:finding.kind.thinWall}} (under two lines of the nozzle), {{ui:finding.kind.smallIsland}} (a separate place under 2 mm² that goes on for 2 mm or more) and {{ui:finding.kind.adhesion}}. Choose {{ui:layerCheck.layerHeight}} and {{ui:layerCheck.nozzle}} at the top; the limits are under {{ui:layerCheck.advanced}}. For what hangs over, each part is held against itself: one printed beside it with a gap, such as the socket round a ball, carries nothing. A support counts where it stands directly under a place with less than a layer of air, and so does a support rib, loose or bundled with its part; parts that touch count as one. Places under 0.05 mm², such as a tip or the last layer, are not rated. The check runs in the background with a bar; {{ui:layerCheck.stop}} stops it at once.

Click a finding: the **layer view** opens at the first layer it concerns, the camera goes to the place, the place is painted red or yellow on the layer, and the layers below stay visible. The slider stands upright beside a profile of the cross-section over the height; marks at its side show where findings are, a click on one jumps there. On the slider, [[↑]], [[↓]], [[←]] and [[→]] move one layer, [[Page Up]] and [[Page Down]] ten, [[Home]] and [[End]] go to the ends, [[Space]] plays, [[N]] goes to the next finding and [[Shift+N]] to the one before. {{ui:layerCheck.view.mode}} shows {{ui:layerCheck.view.mode.upTo}}, {{ui:layerCheck.view.mode.only}} or {{ui:layerCheck.view.mode.range}}; the layers still to come can show as a faint shadow. Where layerling has a tool for the finding, a button opens it: {{ui:finding.action.dropToPlate}}, {{ui:finding.action.layFlat}} or {{ui:finding.action.supportRib}}. After a change the list is marked as out of date until you click {{ui:layerCheck.checkAgain}}. Closing the window puts the camera back where it was. This is no slicer preview: supports, infill and print time come from your slicer.

## When you are ready

Choose {{ui:editor.export}} and then **STL** or **3MF**. STL is the simplest format. 3MF keeps names and colours of the individual bodies and is therefore handy when you print in several colours. The export window also estimates how many grams and metres of filament the part would take with walls and infill (and shows the solid weight underneath). More in [Files and saving](chapter:files-and-saving).
