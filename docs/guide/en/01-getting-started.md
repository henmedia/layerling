---
title: Getting started
summary: From a blank sheet to your first part for the 3D printer, in five minutes, with no account and nothing to install.
---

layerling is a design program for 3D printing that runs right in your browser. You build a part from simple shapes, cut holes into it, round the edges and send it to your slicer. There is nothing to install and nothing to sign up for. What you build stays on your computer.

![The start page of layerling: "Create new 3D design" at the top, your designs and the quick guide below.](shot:start-page)

## Creating a design

Open [layerling.com](https://layerling.com/). On the start page click {{ui:dashboard.createDesign}}. The editor opens with an empty workplane, the grid on which everything takes shape.

If you already have a file to continue with, use {{ui:dashboard.importGeometry}}. That works for layerling designs (`.lyl`) as well as STL, OBJ, 3MF, STEP, SVG, DXF, PNG or JPG files. You can also drag the file from your file manager onto the start page.

All your designs later appear on the start page with a preview picture. They are kept in your browser's storage and saved automatically after every change, so there is no save button. **layerling takes no responsibility for designs kept in the browser.** A browser can fail, or a browser update can cause problems, so back up your designs from time to time with {{ui:dashboard.backupAll}} on the start page, or save them as files. A backup comes back with {{ui:dashboard.restoreBackup}}. How to pack designs into a file and pass them on is covered in [Files and saving](chapter:files-and-saving). If you would like a reminder, switch on {{ui:workspace.confirmTabClose}} in the settings (the cogwheel in the title row): the browser then asks before a tab with an open design is closed or reloaded. The setting holds for every design in this browser.

## The editor at a glance

![The editor with its areas labelled: the ribbon on top, the view cube on the left with the view bar below it, the status message and the object list beside them, the properties of the selected shape on the right.](shot:editor-areas)

- **On top** is the **ribbon**. It is sorted by task: {{ui:editor.group.clipboard}}, {{ui:editor.group.history}}, {{ui:editor.group.shapes}}, {{ui:editor.group.visibility}}, {{ui:editor.group.combine}}, {{ui:editor.section.mirrorPattern}}, {{ui:editor.section.splitShape}}, {{ui:editor.section.edgesWalls}}, {{ui:editor.section.surface}}, {{ui:editor.group.arrange}}, {{ui:editor.group.print}} and {{ui:editor.group.file}}; {{ui:editor.group.help}} sits above it in the title row, and the house beside the tabs leads back to the start page, with the plus button ({{ui:dashboard.createDesign}}) beside it to start a new design right away. When the window is too narrow for all groups, the ones used least fold into one button under their name, with a small arrow in the group's colour hanging beneath it: point at it or tap it, and its tools open beneath it. Folded {{ui:editor.group.history}} is the exception: its button is {{ui:editor.tool.undo}} itself, and only the arrow beneath it opens {{ui:editor.tool.redo}} and the rest. The button of {{ui:editor.group.shapes}} carries the same arrow: rest the mouse on it and the shape library opens, and it closes again shortly after the mouse has left it, unless you click the button, work in the library or pin it. The pin at the top right, left of the magnifying glass, keeps all groups open instead. Hover over an icon to see its name, a greyed-out one too; {{ui:interactiveHelp.title}} (the question mark under {{ui:editor.group.help}}, or Shift+F1) explains any of them with a click and leads to its section of this guide. Wherever you see a small question mark, for example in a shape's properties, in the shape library or in the tool windows, it leads straight to the matching chapter of this guide. A greyed-out icon also says what it is waiting for, such as {{ui:editor.needs.oneBody}}, or {{ui:editor.needs.locked}}. Can't find a tool? Press [[Ctrl]]+[[K]] and type its name; an empty design reminds you of this at the bottom of the view.
- **In the middle** lies the workplane. This is where you place shapes, pull them into form and see the result.
- **On the right** is the **properties panel** of the selected shape: colour, dimensions, position and whatever else makes up the shape. Typing numbers is more exact than dragging.
- **On the left** is the **view bar** with the **view cube** above it. They move you around the scene, more in [View and workplane](chapter:view-and-workplane).
- **Beside the view bar** the **object list** opens ([[Ctrl]]+[[Shift]]+[[O]]), with every shape of the design. More in [Select and arrange](chapter:select-and-arrange).
- **At the top left of the view** the **status message** appears when layerling has something to tell you, such as what a tool expects from you next. When there is nothing to say, it is not there. After a step such as a union it says briefly what was done and offers {{ui:shortcuts.undo}}; {{ui:workspace.showStepNotices}} in the settings switches these messages off.
- **Tool windows** open over the workplane when you start a tool such as fillet, pattern or hollow. Drag one aside by its title bar when it covers something.
- **At the very top** you switch between {{ui:editor.modeGeometry}} and {{ui:editor.modeSketch}}, rename the design and choose language and colour scheme.

## The buttons around the work area

Hover over a button to see its name. If you are not sure what a button does, click {{ui:interactiveHelp.title}} in the {{ui:editor.group.help}} area ([[Shift]]+[[F1]]) and then the button. These are the ones asked about most.

### Paste

{{ui:editor.tool.paste}} ([[Ctrl]]+[[V]]) adds what you copied with {{ui:editor.tool.copy}} to the design. {{ui:common.duplicate}} copies and pastes in one step. A paste puts each part a little beside where it was. Parts that come from another program can land far from the plate, and for those there is {{ui:workspace.pasteCentered}} in the settings, under {{ui:workspace.controls}}: a paste then sets the parts together in the middle of the workplane and drops them onto it. To paste at a certain spot, right-click there and pick {{ui:contextMenu.pasteHere}}, or point at the spot and press [[Ctrl]]+[[Shift]]+[[V]]. The parts then come together with their middle to that spot and stand on the workplane. With a {{ui:inspector.snapGrid}} set, both keep to its steps: the copy of a part that lies on the grid lies on it too.

### Delete

{{ui:common.delete}} ([[Delete]]) removes the selected shapes. {{ui:editor.tool.undo}} brings them back.

### Ungroup

{{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) takes the selected group apart again into the shapes it was made of. It also takes apart a body made from a sketch with several separate outlines into one body per outline, each with its own sketch.

### Workspace settings

{{ui:editor.workspaceSettings}} opens the settings of the work area: unit, size of the plate, printer, grid, colours, light and more. More in [View and workplane](chapter:view-and-workplane).

### Theme

{{ui:common.theme}} at the very top chooses how layerling looks: as your system, light, silver, dark or graphite.

### Rename design

= {{ui:dashboard.nameAndDescription}} opens one window for both the name and the description of the design.

{{ui:editor.renameProject}}: the pencil beside the name at the very top. Type the new name and press [[Enter]]. The button beside it, {{ui:dashboard.nameAndDescription}}, opens one window for both, the name and the description.

### Design name

The name of the design ({{ui:confirm.projectName}}) stands at the very top. Click it, type, and [[Enter]] keeps the name.

### Visibility options

{{ui:editor.visibilityOptions}}, the arrow beside the eye icon, holds what you can show or hide: the list of objects, everything you hid, everything but the selection ({{ui:contextMenu.hideOthers}}), the notes and the overhangs of the print. More in [Select and arrange](chapter:select-and-arrange).

### Hide selected

{{ui:editor.tool.hideSelected}} ([[Ctrl]]+[[H]]) hides the selected shapes. They stay in the design and in the object list; {{ui:editor.visibilityOptions}} shows them again.

### Search commands

{{ui:palette.open}}: type what you look for, a tool, a shape or a setting, and click the result.

### Hide the view bar

{{ui:camera.hide}} folds the view bar on the left away and gives the work area more room; {{ui:camera.show}} brings them back.

### Snap Grid

{{ui:inspector.snapGrid}}, at the bottom of the properties, is the step that moving and resizing snaps to. Beside it the small switch **mm | in** changes the unit. More in [View and workplane](chapter:view-and-workplane).

### Unit and scale

The switch **mm | in** beside {{ui:inspector.snapGrid}} changes the unit, the plate's grid and the snap step, for this design. When the design holds building bricks or uses **stud** units, a third button {{icon:BrickUnitIcon}} appears beside them. The button of the unit in use names the scale you chose in the settings (cm, m or ft instead of mm or in), and its tooltip gives the whole scale, for example 1:10 (centimeters).

### The footer

At the foot of the window: {{ui:dashboard.sponsor}} leads to the page where you can support the project; {{ui:dashboard.userGuide}} opens this guide; {{ui:dashboard.faq}} opens its page of frequent questions; {{ui:dashboard.forum}} leads to the place for questions, ideas and bug reports (the discussions on GitHub, in German the forum of drucktipps3d); **Facebook** leads to the user group there; {{ui:editor.bugReport}} makes a ZIP for a bug report; **GitHub** leads to the project on GitHub, and the version number opens the release notes. The links to the imprint and the privacy policy belong to whoever runs the copy of layerling you use. On the start page, {{ui:dashboard.shortcutsLink}} opens the list of keyboard shortcuts, and the imprint and privacy policy sit in the small line below, beside the trademark note. **Logos**, beside **Facebook** on the start page, leads to the logos, profile banners and badges for download.

### Focus mode

= Gives more room to the work by hiding the title row and the footer; click the exit button in the compact focus bar or press [[Ctrl]]+[[Shift]]+[[F]] to return.

On a small screen, {{ui:focusMode.enter}} gives the title row and the footer to the work: the button with the two arrows pointing outwards at the top right, [[Ctrl]]+[[Shift]]+[[F]] or the command search switch it on. The ribbon moves up and the view reaches down to the edge of the window. A small bar below the ribbon keeps the house for the start page, the plus button for {{ui:dashboard.createDesign}}, the tabs {{ui:editor.modeGeometry}} and {{ui:editor.modeSketch}}, the magnifying glass, the settings and the button with the two arrows pointing inwards, which ends focus mode; drag the bar by its grip to another spot, a double click on the grip puts it back. layerling remembers the choice in this browser, and while the browser fills the whole screen (F11) it switches to focus mode by itself.
The bar also shows the design's name; click it to rename the design without leaving focus mode.
Rest the mouse pointer at the bottom edge of the window to slide the footer back in over the view; it disappears again shortly after you move away.

### Preview and presentation

To look at the model without the editor around it, [[Ctrl]]+[[Alt]]+[[P]] switches on the {{ui:viewMode.preview}}: the ribbon, the title row, the footer, the object list, the properties and the camera bar go away, and the workplane with its grid and the view cube stay. [[Ctrl]]+[[Alt]]+[[F]] switches on the {{ui:viewMode.presentation}}: only the model is left, without workplane and selection, and the browser fills the screen, for showing a design or for a clean screenshot. The same key, [[Esc]] or the button at the top right brings everything back as it was; both are in the command search as well. They work in an open sketch too: in the preview you go on drawing, and [[Esc]] first ends the line, the tool and the selection, then the view; the presentation shows the drawing alone, to move and zoom, without the turntable. In the presentation [[T]] or the {{ui:viewMode.turntable}} button turns the view slowly round the model, for showing it or a short screen video; dragging with the mouse holds it. With several build plates the turntable turns round the parts of the current plate, and leaving the presentation brings back the view and zoom you came from. {{ui:viewMode.save}} beside it makes a file of one whole turn to send on, for example to a customer: a video of 12 seconds, or an animated GIF that plays by itself in many emails and forums. It starts from the angle and zoom you see, shows nothing but the model and is named after the design; [[Esc]] cancels it. {{ui:viewMode.background}} gives the presentation a colour of its own, so that white or very light parts stand out: one of the ready colours, any colour from the colour field or a hex value. It stays chosen for the next time and is in the saved file as well, while the editor keeps its background; {{ui:viewMode.backgroundEditor}} takes it back. A sketch is shown on the colour of its sheet. {{ui:viewMode.text}} puts a few lines into a corner beside the model, for example its name, the customer and the date, in colours of your own and with or without a box behind them. They are in the saved file as well. They belong to the design and go along in its `.lyl` file, where whoever you pass it to can read them. {{ui:viewMode.explode}} pulls the parts apart with a slider and shows how they fit together: with {{ui:viewMode.explodeAll}} away from the middle, otherwise along X, Y or Z. Along an axis the first part stays where it is and the others move away in the order they lie on each other; for a case that is Z, with the board, the lid and the screws above it. The parts of a bundle move separately, a group moves as one. The saved file shows the parts as the slider has them. The design does not change, and every presentation starts at 0 %.

![The preview mode: only the workplane with its grid, the view cube and the model are left, and the button Leave preview at the top right.](shot:preview-mode)

## Your first part

As an example, we build a cube with a hole.

1. Click {{ui:editor.addShape}} in the ribbon and pick {{ui:shape.box}}. The shape now hangs on your mouse pointer. A click on the workplane sets it down.
2. On the right, set the dimensions, for example 40 mm long, 40 mm wide and 20 mm high.
3. Place a {{ui:shape.cylinder}} in the middle the same way, 14 mm across and 30 mm high. It should be taller than the cube so it reaches all the way through.
4. Select the cylinder and click {{ui:inspector.hole}} on the right. It turns see-through: the solid has become a tool that takes material away.
5. Select both shapes and click {{ui:editor.tool.group}}. The cube now has a hole.

![The cylinder is a hole and sticks out of the top of the cube.](shot:hole-before)

![After grouping, the cube has a bore.](shot:hole-after)

This is how bores, slots and pockets are made. The chapter [Solids and holes](chapter:solids-and-holes) explains it in detail.

## New since your last visit

= Opens the list of what is new in each version, newest first.

When you open layerling again after an update, a card on the start page lists what has been added since you were last here: every version since then, the newest first. After a long absence you scroll down inside the card. Below them, {{ui:whatsNew.earlier}} adds the versions from before your last visit too. Close it with {{ui:whatsNew.dismiss}} and it stays away until the next update. {{ui:whatsNew.footerLink}} in the footer of the start page shows the latest additions again at any time. In the editor, the {{ui:whatsNew.footerLink}} button next to {{ui:editor.guide}} at the top right, or the command search, opens the same list; it stays open beside your design while you try out what is new. The browser remembers the last version you saw, and nothing about you leaves it.

Now and then a second card stands above it: a notice from the author of layerling, for example about a break in which answers come more slowly. It shows only for the days it is meant for, and {{ui:announcement.hide}} puts it away. Some, such as a holiday greeting, stay for their first days and can only be hidden after that.

On a copy of layerling on your own computer or server, the notice "Update available" has a button, {{ui:update.previewShow}}, that lists what the update brings before you install it. The list is fetched from GitHub only when you press the button.

## From design to print

When your part is done, click {{ui:editor.export}}, choose STL or 3MF and download the file. Open it in your slicer, for example Bambu Studio, PrusaSlicer, OrcaSlicer or Cura. If you choose your printer in the settings, you can see while building whether the part fits on the print bed. More in [Printing](chapter:printing).

> **Tip:** If you come from Tinkercad you will find your way quickly: plate, shapes, solid and hole, group, align and mirror work almost the same. What is new is mostly chamfer and fillet, hollowing, threads and sketches. Your own Tinkercad designs can come along too, see [Files, saving and sharing](chapter:files-and-saving).
