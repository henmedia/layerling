---
title: Frequent questions
summary: Short answers to what people ask most, about saving, large models, fillets, AI and printing, each with the way to the full explanation.
contents: questions
---

Each answer is short and ends with the place in this guide that explains it in full. The search box at the top finds a question by any word in it.

## Saving and backups

### Where are my designs stored, and is there a cloud?

In the browser on your own computer. There is no account and no cloud, and nothing is uploaded; every change saves itself. Whoever runs layerling on a server of their own can also keep designs in a shared folder there.

More: [Where your designs live](chapter:files-and-saving#where-your-designs-live)

### My designs are gone. What happened?

Designs live in one browser on one computer. They are gone when the browser's data for the page was cleared, and they do not show in another browser or on another computer. Chrome does that each time all its windows close, the installed app included, if it is set to delete site data on closing; switch that off under `chrome://settings/content/siteData`. The theme and other settings then go back to their defaults as well. Safari on Mac, iPhone and iPad deletes a page's data after seven days without a visit, unless layerling is installed as an app. If you have a backup, {{ui:dashboard.restoreBackup}} on the start page brings the designs back, with their folders and pictures. If a design's card is still there but its content is gone, layerling does not open it empty, so nothing is saved over it; bring it back with {{ui:dashboard.restoreBackup}} or {{ui:backups.title}}. If designs have lost their content, {{ui:dashboard.backupAll}} names them before it backs up, and the backup folder is left as it is, so an older backup that still holds them is not written over.

More: [Your designs, your backup](chapter:files-and-saving#your-designs-your-backup)

### How do I back up everything, also by itself into a folder?

{{ui:dashboard.backupAll}} on the start page packs all designs into one ZIP file. Besides that, layerling keeps earlier versions of each design by itself, and in Chrome and Edge it can write each of them into a folder you choose, as a .lyl file. The versions kept in the browser go when the browser's data goes, so they do not replace the ZIP or the folder.

More: [Earlier versions](chapter:files-and-saving#earlier-versions)

### Why does the browser say my backup folder contains system files?

The message comes from the browser, not from layerling, and does not mean that anything is wrong with your files. Chrome and Edge do not open Downloads, Documents and Desktop themselves to any web page, whatever is in them. Make a folder inside, for example "layerling backups" in Downloads, and choose that one under {{ui:backups.folder}}. A folder on another drive or one synced to the cloud is safer still, because it survives a failing drive.

More: [Earlier versions](chapter:files-and-saving#earlier-versions)

### How do I back up into a folder on an iPhone or iPad?

On an iPhone or iPad, {{ui:dashboard.backupAll}} hands the ZIP file to the share menu. Choose "Save to Files" there and a folder, on the iPad or in iCloud Drive for example. If packing takes longer, a tap on {{ui:status.backupShareNow}} in the message opens the menu, since Safari wants a fresh tap for it. If you close the menu without saving, the message offers {{ui:status.saveAsDownload}}. As a download, Safari asks "Do you want to download … on layerling.com?"; it means downloading from layerling.com.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Files from Dropbox are missing in layerling on an iPad. What now?

layerling only sees what the Files app shows, because the file window on an iPad is the one of the system. If folders or files are missing there although the Dropbox app shows them, open Dropbox on the iPad, go to Account → Settings → Files and choose “Convert all to classic integration”. Then open Files and look at Dropbox again.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### Which backup ZIPs do I need to keep?

Each ZIP from {{ui:dashboard.backupAll}} holds every design of this browser at that moment, with its folders and your custom shapes, so the newest one alone brings everything back. Older ZIPs are only needed for a design you have deleted since or for an older state of a design. Keeping the last few and one per month is plenty.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### How do I take a design to another computer or browser?

Save it as a .lyl file from the export window and open that file on the other computer from the start page. For all designs at once, use {{ui:dashboard.backupAll}} here and {{ui:dashboard.restoreBackup}} there; designs that are already present are not added twice. Where the backup has a newer version of a design that is already there, you are asked: {{ui:backupDiffers.replace}} or {{ui:backupDiffers.copy}}. That way two computers stay in step: {{ui:dashboard.backupAll}} on one, {{ui:dashboard.restoreBackup}} on the other.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### What happens when I clear the browser's data?

The designs stored in that browser are deleted, and so are the earlier versions layerling kept there. A ZIP from {{ui:dashboard.backupAll}}, your .lyl files and a backup folder on your disk are not touched. Back up first, then clear.

More: [Your designs, your backup](chapter:files-and-saving#your-designs-your-backup)

### My settings do not stick for new designs. What do I do?

Changes in the settings window apply to the design that is open. To start every new design with them, and every STL or 3MF file you open, press {{ui:workspace.makeDefault}} at the bottom of the settings window; the button then shows {{ui:workspace.defaultSaved}}. {{ui:inspector.saveDefaults}} in a shape's properties keeps only the size, settings and colour of that kind of shape. A .lyl file brings its own settings; {{ui:workspace.useMyDefault}} gives such a design yours. On layerling.com the default is kept in the browser's storage, so clearing the browser's data, also when it closes, takes it away.

More: [The settings window](chapter:view-and-workplane#the-settings-window)

### How do I reuse parts in other designs?

For a part you want to put into many designs, keep it in the {{ui:myShapes.title}}: select it, open the shape library and click {{ui:myShapes.saveSelection}}. In any design one click or a drag puts it in. If the selected parts should rather become a design of their own, to start something new from them, use {{ui:newFromSelection.command}} (or [[Shift]]/[[Ctrl]]+click on the plus button); you can leave the current design unchanged, remove the copied parts from it, or open the new design right away.

More: [Custom shapes](chapter:shapes#custom-shapes), [New design from selection](chapter:shapes#new-design-from-selection)

### How do I get back to an earlier state?

Undo goes back step by step. The history view shows every step with a slider without changing the design, and can make a new design from any of them. For a state from earlier today or last week, the list of earlier versions opens an old version as a new design and leaves the current one as it is.

More: [Looking back: the history view](chapter:select-and-arrange#looking-back-the-history-view) and [Earlier versions](chapter:files-and-saving#earlier-versions)

### Can STL and 3MF go straight into my project folder? And how do I get a download again?

In Chrome and Edge the first export of a design asks where to save, and later exports write into that same file without asking. The design itself (LYL) works the same way, and [[Ctrl]]+[[S]] saves into its file again. Firefox and Safari always download; in the browser's own settings you can have it ask where to save each file. If you want a download every time, switch on {{ui:workspace.stlAsDownload}} for STL and 3MF, and {{ui:workspace.lylAsDownload}} for the design, in the settings.

More: [Exporting](chapter:files-and-saving#exporting) and [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### The save dialog closed and there is no file. Why?

The browser reports a dialog it could not use the same way as one you cancelled, and a file that a virus scanner blocks cannot be written either. The message at the top then offers {{ui:status.saveAsDownload}}, which puts the file into your downloads. To skip the dialog for good, switch on {{ui:workspace.lylAsDownload}} and {{ui:workspace.stlAsDownload}} in the settings.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

## Installing and updates

### Is there an app to download?

layerling installs from the browser: it then has an icon and a window of its own and starts without a network. There is no installer to download, and there will be none for Windows, macOS, iOS, iPadOS, Linux or any other system: the browser version already runs on almost every platform, a version for each system would have to be built again with every update and costs money, and apps for Apple devices can only be built on Apple hardware. Such versions would bring no advantage in performance, security or anything else; if anything, the opposite: they would bring extra ballast, because each one would have to ship its own web server. The original is only at layerling.com. **Do not download or run a "layerling" installer for any system from any other site:** it does not come from layerling and may contain malware. To be on the safe side, always get layerling only from layerling.com. To run your own copy there is a quick start for Windows, one for the Mac and a Docker image.

More: [Installing as an app](chapter:offline-and-install#installing-as-an-app) and [Running it yourself](chapter:offline-and-install#running-it-yourself)

### Does layerling work without internet?

Yes, after the first visit it starts without a network, best installed as an app — once the offline copy is stored in the background, the CAD kernel is kept on your computer too. Only the Japanese and Chinese character sets and the guide's pictures are fetched on demand. Of the interface languages, the offline copy holds English and those you use here; choose another one once while you are connected, and it works offline too.

More: [Installing as an app](chapter:offline-and-install#installing-as-an-app)

### How do I get an update?

By itself. An open page notices a new version and shows a card with what is new; {{ui:newVersion.reload}} stores the open design first and then loads the new version. The start page shows a newer version too.

More: [Updates](chapter:offline-and-install#updates)

### How do I run layerling on my own computer or server?

There is a one-line quick start for Windows and Mac, a ready-made Docker image (`henmedia/layerling` on Docker Hub and `ghcr.io/henmedia/layerling` for amd64 and arm64), and a static export for any web server. Serve a static export at the root of an address (not in a subfolder and not opened directly from disk); with a writable `store` folder and PHP it also offers shared project storage. On Docker or Node, `LAYERLING_SHARED_PROJECTS_DIR` enables shared server storage, and a local copy also provides the MCP bridge for AI tools.

More: [Running it yourself](chapter:offline-and-install#running-it-yourself)

### My own copy stops with "JavaScript heap out of memory". What now?

The small server on your computer ran out of memory while it was getting layerling ready. This happened on computers with about 8 GB of memory; newer versions need much less. Close the "layerling server" window and start layerling with the "Start layerling" shortcut: it fetches the update first. If you downloaded layerling as a ZIP file, download the current one. Until your copy runs again, you can use layerling.com, which needs no server on your computer. The designs from your own copy do not appear there, because the browser keeps them separately for each address; they are not lost.

More: [Running it yourself](chapter:offline-and-install#running-it-yourself)

### Which browsers and tablets work?

Chrome, Edge, Firefox and Safari, on a computer, a tablet or a phone; the 3D view needs WebGL. A few things only Chrome and Edge can do: writing into your own files and folders, the backup folder and opening .lyl files with a double-click. On a tablet a finger does what the left mouse button does. Brave can write into your own files and the backup folder too once you open `brave://flags`, set **File System Access API** to Enabled and relaunch Brave; it is switched off there to begin with. On a tablet, a long press opens the right-click menu and {{ui:contextMenu.selectMultiple}}, two fingers zoom and pan, and {{ui:camera.touchRotate}} and the touch-handles button in the view bar keep accidental moves away; an Apple Pencil or S Pen works with finer precision than a finger. On an iPad or iPhone, install layerling via Share → “Add to Home Screen” so Safari's seven-day site-data rule does not delete your designs.

More: [Fingers and a stylus](chapter:tablet-and-touch#fingers-and-a-stylus)

### Why is my view bar in two columns?

Because the 3D view is not tall enough for it in one column; in two, none of its buttons ends up under the bottom edge. Larger controls ({{ui:workspace.toolbarSize}}) need more height: in one column the bar wants a browser window about 1030 px tall with medium controls and about 1430 px with large ones. With {{ui:workspace.measureBar}} switched on, the bar is three buttons shorter and stays in one column from about 920 px with medium controls and about 1270 px with large ones.

More: [The view bar](chapter:view-and-workplane#the-view-bar)

### My 3D mouse is not picked up or turns the wrong way. What can I do?

In Chrome or Edge, open the settings and under {{ui:workspace.controls}} click {{ui:workspace.spaceMouseConnect}}, then choose the device; this is needed only once. The browser also finds some 3D mice as a game controller: layerling then takes such a mouse up as soon as you move the cap, without that click. A direction that feels the wrong way round you tick under the button; both ways keep their ticked directions apart. The extra buttons of the mouse are not used. In Firefox and Safari, or with 3Dconnexion's driver 3DxWare, tick {{ui:workspace.spaceMouse3dx}} instead: 3DxWare then moves the view in every browser, and the mouse's buttons can run layerling's commands, set in 3DxWare's own settings. The view always stays level, so tilting the cap to the left or right does not move it.

More: [Moving around](chapter:view-and-workplane#moving-around)

### My design closes and the start page appears while I move the view. Why?

A mouse whose wheel tilts can send the browser's Back when you push the wheel slightly sideways. layerling ignores Back while you hold the middle button. If a tilt or a side button still throws you out, open the settings and under {{ui:workspace.controls}} switch off {{ui:workspace.browserBackLeaves}}.

More: [Moving around](chapter:view-and-workplane#moving-around)

### Clicking Top on the view cube spins my whole design. Why?

Top always turns the view so the front of the plate is at the bottom. If you were looking from the back or a side, the design swings round to get there. To keep the view turned as it stands, open the settings and under {{ui:workspace.appearance}} switch on {{ui:workspace.viewCubeKeepsTurn}}: Top and Bottom, and the keys [[5]] and [[6]], then look straight down or up and keep the turn, rounded to the nearest quarter turn.

More: [Appearance: the view](chapter:view-and-workplane#appearance-the-view)

### Clicking a side of the view cube locks the view. How do I turn it freely?

With {{ui:workspace.viewCubeLocksSideView}} switched on (it is off by default), clicking a side of the view cube, or pressing [[1]] to [[6]], holds the view flat to that side until you release it with [[Esc]], the padlock on the cube or the same side again. To turn the view freely right away instead, open the settings and under {{ui:workspace.appearance}} switch off {{ui:workspace.viewCubeLocksSideView}}. This holds for every design in this browser.

More: [Appearance: the view](chapter:view-and-workplane#appearance-the-view)

### Why do two flush faces flicker, or how do I see that two faces are flush?

Open the settings and look under {{ui:workspace.appearance}} for {{ui:workspace.flushFaces}}. By default it is set to {{ui:workspace.flushFacesHatch}}, which keeps flush faces from flickering and marks overlapping flat faces of selected bodies against all other visible bodies with calm diagonal hatching (very fine meshes over 20,000 triangles are skipped). Choose {{ui:workspace.flushFacesCalm}} if you prefer a calm view without any marks, or {{ui:workspace.flushFacesFlicker}} to bring back the classic depth flicker (which varies by graphics card and browser).

More: [Appearance: axis arrows and edge lines](chapter:view-and-workplane#appearance-axis-arrows-and-edge-lines)

### Measurements or handles cover my small part. How do I hide them?

[[Q]] hides the measurements and [[Shift+Q]] the handles around the selection; the same key brings them back. The arrow keys and dragging still work meanwhile, and holding [[V]] shows everything for a moment. To put away more, such as the grid or the guide lines, use {{ui:detail.title}} in the view bar.

More: [Detail level](chapter:view-and-workplane#detail-level)

### How do I move a shape straight up or down with the arrow keys?

Select the shape and press [[Ctrl]]+[[↑]] or [[Ctrl]]+[[↓]] ([[Cmd]] on a Mac) to raise or lower it, regardless of the view. On the build plate that is straight up and down; on a workplane you have placed, it goes at right angles to that workplane. The arrow keys without [[Ctrl]] move the shape on the workplane and follow the view: [[↑]] always moves away from you. Seen from above (view cube at the top left, “Top”), they match the screen directions exactly.

More: [Moving with the keyboard](chapter:shapes#moving-with-the-keyboard)

### Can I move tool panels or menus onto a second monitor?

No. Because layerling runs in the browser rather than as a native desktop app, browsers do not allow dragging panels outside the browser window onto another screen, and they restrict pop-ups and separate windows because those mechanisms are often abused — with each browser handling them differently. Putting interactive menus into separate browser windows would also break dragging shapes onto the workplane, take keyboard focus away from shortcuts and introduce browser-specific bugs. For two monitors, use {{ui:camera.secondView}} in the view bar to open a second 3D view of your design in its own window; inside the main window, the tool panels can be moved freely or collapsed to leave room for the workplane.

More: [A second view in its own window](chapter:view-and-workplane#a-second-view-in-its-own-window)

## AI

### What is the easiest way to set up an AI?

Give an AI that can work on your computer the address `https://github.com/henmedia/layerling` and ask it to set up layerling with its MCP server for you. It needs a program such as the Code tab of the Claude app, Claude Code, Codex, Antigravity or Grok Build. For Windows and Mac the guide also has the steps one by one.

More: [Step by step for beginners](chapter:ai-with-mcp#step-by-step-for-beginners)

### Why can the AI not reach layerling.com?

The bridge between the AI and the editor only exists in a copy of layerling that runs on your own computer. On layerling.com it is always switched off, and a chat in the browser cannot install anything. So the AI needs layerling started locally and a program that speaks MCP.

More: [Setting up](chapter:ai-with-mcp#setting-up)

### Is the installed app a local copy?

Not if you installed it from layerling.com: it is still layerling.com in a window of its own, even though it also starts without internet. A local copy has a small server running on your computer, and the AI talks to the editor through it using MCP; the web app has no such server. After the quick start your own copy runs at `http://127.0.0.1:3000/`.

More: [Setting up](chapter:ai-with-mcp#setting-up)

### Which AI works, and what does it cost?

Any program that speaks MCP; the guide describes Claude, Codex, Antigravity and Grok Build. A chat on a website or in a phone app cannot reach layerling, as it cannot start anything on your computer. layerling itself costs nothing. What the AI costs is up to its provider: the Code tab of the Claude app, for one, is part of the paid Claude plans.

More: [Setting up](chapter:ai-with-mcp#setting-up)

### Gemini CLI no longer works – what now?

Since June 2026 Google no longer lets personal accounts use Gemini CLI. Take Google Antigravity instead, the app or its command-line tool `agy`: it finds the layerling skill in the project folder by itself, and the MCP server goes into its global configuration.

More: [Antigravity](chapter:ai-with-mcp#antigravity)

### How does my own copy get updates?

If you start it with the "Start layerling" shortcut, it fetches the newest version each time it starts, the MCP server included. If it was started another way, for example by the AI with `npm run dev`, it stays as it is: start it with the shortcut from then on, or ask the AI to update layerling (`git pull` and `npm install`) and start it again. Restart the AI client afterwards so it sees new tools. While layerling is still running, the shortcut only opens it again: close the "layerling server" window first. The window that the shortcut opens says whether it updated, or why it skipped the update, for example because files in the folder were changed. To keep the version as it is and skip the update, create an empty file named no-update.txt in the layerling folder; delete it to get updates again. You do not need the zip from the release notes.

More: [Setting up](chapter:ai-with-mcp#setting-up)

### Which data goes to the AI's provider?

What the AI reads: the objects of the open design and the pictures of the view it takes. That goes to the provider of your AI program like anything else you type there. The bridge itself runs on your computer, and without an AI nothing leaves it.

More: [What the AI can do](chapter:ai-with-mcp#what-the-ai-can-do)

## Memory, speed and history

### Why does layerling get slow with my STL?

An STL is a mesh of triangles, and a very large one makes the editor slower, takes a lot of memory and makes saving slow. layerling says so after the import from 400,000 triangles in one mesh, or a million in the whole design. Simplify the mesh first, import only the parts you need, or build the part from layerling's own shapes.

More: [Large meshes](chapter:files-and-saving#large-meshes)

### Why do surface textures take long or slow down my design?

{{ui:inspector.surfaceTexture}} subdivides the body into a fine triangle mesh (up to 600,000 triangles), and every undo step keeps a copy of that mesh in memory. Put the texture only on the faces that show with {{ui:inspector.surfaceFacesPick}} (untouched faces keep few triangles), use a coarser {{ui:inspector.surfaceSpacing}} or {{ui:inspector.surfaceDetail}}, and apply the texture last after cutting and rounding. To keep the 3D view responsive, switch on {{ui:workspace.fastMode}} in the settings.

More: [A surface texture](chapter:shapes#a-surface-texture)

### Why are steps missing from my history?

Two things shorten it. The setting {{ui:workspace.savedHistory}} keeps 100 steps per design unless you change it, and older ones are dropped. And when a design is too big to be saved with its whole history, layerling saves it with half the steps, then half again, and tells you. The design itself is always saved whole.

More: [Saved history](chapter:view-and-workplane#saved-history)

### What do I do when the browser's storage is full?

Do not close or reload the tab: your newest changes are only there. Keep a copy first with the export as .lyl. The red note in the editor has the button {{ui:notice.designNotSavedSaveCopy}} for this: it downloads the design as it is now, without its history, so it works even when the storage is full. Then make room: delete steps in the history view, remove designs you no longer need, or back them up and delete them.

More: [Your designs, your backup](chapter:files-and-saving#your-designs-your-backup)

### The design is not saved, although the storage is nearly empty. What now?

Often the browser is set to delete site data when it closes: it then gives layerling.com only about 300 MB even though it reports much more free room, refuses to store once that is full, and may also delete your designs when all windows close. Keep your designs first: this one with the export as .lyl, the others with {{ui:dashboard.backupAll}} on the start page. Then allow sites to save data on your device (in Chrome under `chrome://settings/content/siteData`; that also covers the installed app). Only if that was not the cause, delete the site data of layerling.com in the browser's settings (in Chrome under `chrome://settings/content/all`), open layerling again and bring everything back with {{ui:dashboard.restoreBackup}}. If the message comes back, check how much free space is left on the disk. The red note can be folded to a small strip with the arrow at its top right, and moved by its title bar.

More: [Your designs, your backup](chapter:files-and-saving#your-designs-your-backup)

### How large can a design be?

There is no single number; it depends on where the design is kept. In the browser, the browser sets the limit, not layerling: Chrome and Edge let a site use up to 60 % of the disk, usually many gigabytes for all your designs together. One design, as a .lyl or saved in one piece, can be up to 512 MB packed and 1 GB unpacked, and a single imported mesh up to about 3.3 million triangles. With server storage on your own server, 512 MB per design. What makes a design big is mostly its history, as every step keeps its meshes. The small bar at the bottom in the middle of the window shows how far your design is from that: it fills from green through yellow and orange to red, pointing at it tells the size of the history and how full the browser's storage is, and a click opens the history's steps with their sizes.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### My design is too large to save. What now?

Its history and its meshes take too much room together. The limit is 64 MB for the project's data as plain text, before it is packed; it is not the size of the file on disk, which can be up to 512 MB packed. The text has to be read into the browser tab in one piece and turned into objects, which takes a multiple of its size in memory, and a tab only gets a few GB however much RAM the computer has. layerling has already tried with fewer history steps before it says so. Delete the history in the history view, simplify the heaviest imported meshes, or save a .lyl with the current state only. The red note about it in the editor has the button {{ui:historyView.delete}}, so you need not open the history view for it. If the message says that one object is too big, a single mesh or an imported file is more than a project file can hold: then the history is not in the way, and only simplifying that mesh or taking the object out helps.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on) and [Simplifying an imported mesh](chapter:files-and-saving#simplifying-an-imported-mesh)

### The browser has run out of memory. What helps?

This happens with meshes of millions of triangles, where one step needs more memory than a browser tab gets. Reduce the triangles of imported meshes with {{ui:editor.tool.simplify}}, close other tabs and try again. A shorter history helps as well when it happens while saving. The red note in the editor offers {{ui:historyView.delete}} for that.

More: [Large meshes](chapter:files-and-saving#large-meshes)

### A design opens very slowly or not at all. What can I do?

Mostly its history of undo steps has grown very large. {{ui:dashboard.openWithoutHistory}} in the design's menu on the start page reads only the current state; it deletes the earlier steps for good, so back the design up first if you want to keep them. An earlier version from the backups opens as a new design.

More: [Backing up and passing on](chapter:files-and-saving#backing-up-and-passing-on)

### layerling stutters. Which settings help?

{{ui:workspace.fastMode}} in the settings switches off shadows, the edge lines on all bodies and the camera's inertia, and draws the view at screen resolution only. Check that the browser uses the graphics card: `chrome://gpu` or `edge://gpu` should say "Hardware accelerated" next to WebGL. Large imported meshes are the other common cause.

More: [When layerling feels slow](chapter:view-and-workplane#when-layerling-feels-slow)

### The editor stands still or computes for a long time. Wait or reload?

Wait first. Cuts, groups and edge work are computed in the background, and {{ui:status.computing}} shows while they run; long jobs such as hollowing stop by themselves with a message and change nothing. If the CAD kernel had to be restarted, the message says so and no reload is needed. Reloading is safe, because every change saves itself, with one exception: while the red notice {{ui:notice.designNotSavedTitle}} shows, export a .lyl first.

More: [When layerling feels slow](chapter:view-and-workplane#when-layerling-feels-slow)

### layerling says a part of it could not be loaded. What now?

A file of the program did not arrive, or its copy on your computer is damaged. Your stored designs are not affected. With an internet connection, go back to the start page and open the design again: layerling then gets a damaged file from the server by itself. If the message stays, close layerling completely and start it again a few minutes later. Do not clear the browser's data for this: that would delete your designs too.

More: [Updates](chapter:offline-and-install#updates)

### The 3D view stays empty, or a message says it could not start. What now?

The browser could not start WebGL, which draws the 3D view. The cause lies in the browser or the graphics driver, not in your design, and your stored designs are not deleted. Close other tabs with 3D content and restart the browser, switch on hardware acceleration, allow WebGL if a privacy setting or an extension blocks it, and update the browser and the graphics driver. Another browser is a quick test.

More: [When layerling feels slow](chapter:view-and-workplane#when-layerling-feels-slow)

## Imported models

### Coming from another CAD program: which file types can I import, and what comes along?

Import STEP whenever your CAD program exports it: STEP brings exact CAD geometry (so fillets, chamfers and curved faces work cleanly), part names, colours and assemblies as nested bundles. STL, OBJ and 3MF come in as triangle meshes (3MF and OBJ with its `.mtl` or ZIP keep colours, and slicer-painted 3MF faces keep their paint); run {{ui:editor.tool.makeExact}} on technical meshes to rebuild exact faces. For 2D outlines, DXF imports closed shapes 4 mm high with separate holes and true arcs, SVG comes in as an editable 4 mm sketch body, and PNG/JPG pictures are traced into sketches.

More: [Importing](chapter:files-and-saving#importing)

### "Simplify mesh" or "Make exact": which one?

{{ui:editor.tool.simplify}} keeps a share of the triangles, so a heavy model gets lighter; it stays a mesh. {{ui:editor.tool.makeExact}} rebuilds a model made of planes, cylinders, cones and spheres as a real CAD body, so fillets and chamfers follow clean edges and a STEP export carries real faces. It takes up to 400,000 triangles; a figure or a scan stays a mesh. For a large technical part: simplify first, with {{ui:simplify.keepEdges}} on, then make it exact.

More: [Simplifying an imported mesh](chapter:files-and-saving#simplifying-an-imported-mesh) and [Making an imported mesh exact](chapter:files-and-saving#making-an-imported-mesh-exact)

### My mesh has too many triangles to cut. Is that a fixed limit?

No. The 250,000 triangles are only the default for cutting imported meshes, so that slower computers do not freeze. Save your design, then click the button in the message that raises the limit; after grouping, it groups again right away. You can also set {{ui:workspace.booleanTriangleLimit}} yourself, in the settings under {{ui:workspace.appearance}}, to as much as 5 million. On a fast computer, a hole in a mesh of 600,000 triangles takes a few seconds; with 2 million it can be 20 seconds or more and several GB of memory. If that is too much for your computer, reduce the mesh with {{ui:editor.tool.simplify}} first.

Often you do not need to group at all: a hole you leave ungrouped is cut out of each body on its own when you export. That is quicker, and a multicolour model such as a lithophane keeps its colour layers, which grouping would join into one body. If the export still takes long and the bodies only touch each other, tick {{ui:export.keepOverlaps}} in the export window.

More: [Simplifying an imported mesh](chapter:files-and-saving#simplifying-an-imported-mesh)

### Why does a cut fail, or why is my mesh "not watertight"?

A body can only be cut when its surface is closed. If an imported mesh has gaps, layerling names the part and the number of open edges and leaves it out. Small holes it closes itself; larger ones have to be repaired in the program the model came from or in a mesh repair tool. The print check shows which body is open.

More: [Checking the print](chapter:printing#checking-the-print)

### How do I import an SVG the right way?

An SVG comes in as a sketch body, 4 mm high, and its points can be changed in sketch mode. Type the width in millimetres into the import window before importing; without a number it keeps its own size. An outline that crosses itself comes in with a gap where it covers itself, like the middle of a five-pointed star drawn in one line; a shape that does not build into a solid is left out and counted. Then join the pieces and close the outlines in the drawing program and import again. Outlines that do not build into an exact body bring the SVG in as a mesh, and the editor says so: a mesh has no fill settings and no {{ui:nameTag.makeLayers}}. Convert text to paths in the drawing program first: letters kept as text are not read.

More: [Importing](chapter:files-and-saving#importing)

### How do I get the outline or silhouette of an SVG in several colours?

An SVG in several colours comes in as one body per colour, so its fill cannot be set for all of them at once. Select all its parts and click {{ui:camera.sketchFromOutline}} in the view bar: their joined outline seen from above becomes one new sketch, and {{ui:sketch.finishSketch}} makes it a body. In its properties, {{ui:prop.sketchSilhouette}} leaves the holes out, and {{ui:prop.sketchFill}} {{ui:prop.sketchFill.outside}} turns it into an outer line. The colour parts stay as they are.

More: [Fill and silhouette](chapter:sketches#fill-and-silhouette)

### How do I make a hollow imported model solid?

A model exported with a wall and an empty inside consists of two surfaces: the outer shell and the inner one. They belong together, so {{ui:inspector.separateParts}} does not take them apart. Put a plain shape, such as a box or a sphere, into the model so that it covers the whole empty inside without sticking out of the wall, select both and click {{ui:editor.tool.group}}: the model is then solid.

More: [Grouping](chapter:solids-and-holes#grouping)

### Can I smooth a mesh or move single points?

No. layerling is made for exact bodies, so there is no tool to smooth or sculpt a surface or to drag single points. Smooth a scan or a figure in MeshLab or Blender before you import it. A spot on a part can still be repaired here: {{ui:editor.tool.deleteFace}} takes a bump or a rounding off a body with exact faces, {{ui:faceTool.title}} pushes a flat face out or in, and {{ui:editor.tool.hull}} over two small boxes, one on each side of a step, fills the step. What sticks out you cut away with a shape set to {{ui:inspector.hole}}.

More: [Deleting faces](chapter:edges-and-hollowing#deleting-faces) and [Pushing a face out or in](chapter:select-and-arrange#pushing-a-face-out-or-in)

## Fillets and chamfers

### How do I round the corners of a box or plate?

For a new part, take {{ui:shape.roundedBox}} from {{ui:library.section.basic}}, or a {{ui:shape.box}}, which becomes one as soon as you round it. {{ui:prop.cornerFillet}} in the properties, or the dot on the model, sets the radius of the four upright corners, and they stay round when you change the size. {{ui:prop.topBottomFillet}} rounds the top and bottom edges too; leave it at 0 for a flat plate. On a body that already exists, select it, click {{ui:editor.tool.fillet}}, then {{ui:edge.verticalEdges}}, set the size and click {{ui:edge.apply}}.

More: [Chamfering and filleting edges](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Why can a fillet not be applied?

Mostly it is too large for the place: it would run into the neighbouring faces, or the edge bends tighter than the radius. One or two millimetres less often do, and at sharp angles a fillet needs more room than its radius suggests. If the edges cannot be rounded together, take fewer at once; the edge in the way is drawn red. {{ui:edge.findLargest}} searches the size for you.

For outer edges there is also a way round: build a plain shape with the same outline and size, such as a box or a capsule, chamfer or fillet it, lay it exactly over your part, select both and click {{ui:editor.tool.intersect}}. Only what both share remains, so your part gets the same edges. This can only take material away.

More: [Chamfering and filleting edges](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

### Why are my fillets gone after I changed the sketch?

If you change the sketch with {{ui:inspector.editSketch}}, the body is built anew and has new edges. layerling lays fillets and chamfers again on the edges that lie where the old ones lay, as long as the body has as many edges as before. With a corner more or fewer they are left out and the message says how many. Undo brings everything back.

More: [Making a body from it](chapter:sketches#making-a-body-from-it)

### Why can I not pick some edges of an imported model?

STL, OBJ and 3MF bring only triangles, and the edge tools work on meshes of up to 4,000 triangles. {{ui:editor.tool.makeExact}} turns a technical part into a real CAD body, on which a bore has one round rim that a fillet can follow. A STEP file brings exact geometry from the start.

More: [Making an imported mesh exact](chapter:files-and-saving#making-an-imported-mesh-exact)

### How do I chamfer or round openings on a body with a surface texture or a dense mesh?

{{ui:inspector.surfaceTexture}} turns a shape into a dense triangle mesh above the 4,000-triangle limit of {{ui:editor.tool.chamfer}} and {{ui:editor.tool.fillet}}, and {{ui:editor.tool.simplify}} down to 4,000 triangles would ruin fine grooves or patterns. Apply the texture last instead: ungroup, click {{ui:inspector.surfaceRemove}} ([[Alt+X]]) to get the plain exact shape back, group it with the holes, run {{ui:editor.tool.chamfer}} or {{ui:editor.tool.fillet}} on the rims, and put {{ui:inspector.surfaceTexture}} back on at the end (leave {{ui:inspector.surfaceInside}} off or use {{ui:inspector.surfaceFacesPick}} so only the outer walls get the pattern). On an imported STL mesh, place a {{ui:shape.cylinder}} as a hole flush with the opening, set its height to the chamfer size, switch {{ui:inspector.keepProportions}} on under {{ui:inspector.taper}}, make {{ui:prop.topWidth}} wider than {{ui:prop.bottomWidth}} by twice the chamfer, and group to cut a 45° bevel straight into the mesh.

More: [A surface texture](chapter:shapes#a-surface-texture) and [Chamfering and filleting edges](chapter:edges-and-hollowing#chamfering-and-filleting-edges)

## Groups, holes and sizes

### Why do holes become oval when I stretch a group?

A group that is resized stretches everything in it, as if it were drawn on rubber. Choose {{ui:inspector.groupResizeKeepParts}} under {{ui:inspector.groupResize}} in the group's settings: parts that reach across the group stretch, and holes and small parts keep their size and their distance to the nearer side.

More: [Resizing a group: keeping holes and small parts](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Why does my dovetail get larger when I make it a hole?

So the other half slides in: as a hole, a {{ui:shape.dovetail}} grows by its {{ui:prop.dovetailClearance}} on each side, 0.2 mm at first. The width and length shown stay those of the solid. The {{ui:shape.profileBar}} does the same. If you only want a trapezoid, set {{ui:prop.dovetailClearance}} to 0, and the hole is exactly as large as the solid. In a group, open it with {{ui:group.edit}} and select the part to change it.

More: [Dovetail](chapter:threads-and-mechanics#dovetail)

### How do I turn the dovetails when I split a part?

In the dovetail settings, not with the plane: with {{ui:split.connectors.dovetail}} chosen, switch off {{ui:split.dovetailAutoTurn}} and set {{ui:split.dovetailTurn}}. 0 runs the tongues lengthwise, 90 across, and an angle between turns them that far. {{ui:split.connectorCount}} says how many tongues stand side by side. Turning the whole design does not help, because the automatic direction follows the cut face.

More: [Splitting](chapter:solids-and-holes#splitting)

### Why does my thread stay the same size when I make a group larger?

A thread in a plate or without a round wall around it keeps its size so the screw still fits. A thread on the wall of a round body, such as a jar or a lid, grows with it in diameter when you resize the group equally in both directions across its axis. Its pitch stays the same. Resize both halves (jar and lid) alike so they still fit together. To set the diameter yourself, open the group or ungroup it, select the thread and type the diameter. A threaded hole cut straight into a thin round ring, without a bore of its own, grows with the ring too.

More: [Resizing a group: keeping holes and small parts](chapter:solids-and-holes#resizing-a-group-keeping-holes-and-small-parts)

### Why does my threaded hole measure smaller than the size I typed?

The width shown on a threaded hole in the view includes the chamfer at its mouth, which is wider than the thread itself. If you type 97.5 mm there, a thread with a pitch of 2 mm comes out at about 95.3 mm, and the pitch changes a little too. Type the size into {{ui:prop.diameter}} in the properties panel instead, for the hole and for the matching bolt, and give both the same {{ui:prop.pitch}}. The {{ui:prop.clearance}} is then added to the hole and makes it wider, never smaller. Measured across the tips of the thread, every threaded hole is narrower than its diameter. If the hole is narrower at one end than at the other, the thread is tapered, often left over from an NPT pipe size whose measures were changed later. Click {{ui:inspector.threadMakeStraight}} in the properties, for the hole and for the bolt. The {{ui:prop.clearance}} only counts for a {{ui:thread.bore}}: a {{ui:thread.rod}} set as a hole has no play. The line under {{ui:prop.diameter}} shows both widths, and {{ui:thread.counterpart}} adds a part that fits, clearance included.

More: [Threads for 3D printing](chapter:threads-and-mechanics#threads-for-3d-printing)

### Why does my cylinder stay round when I pull one side?

A cylinder has one diameter, so every handle changes both sides together, whether {{ui:inspector.keepProportions}} is on or off. For an oval, select the cylinder and click {{ui:inspector.makeEllipse}} in its properties: it becomes an {{ui:shape.ellipse}}, the same body, whose length and width you then set one by one. A cylinder with a chamfer, a fillet or a wall, a wrapped, sliced or grouped one, or one already turned into a mesh cannot be changed this way; take the {{ui:shape.ellipse}} from the start for those.

More: [The shape's settings](chapter:shapes#the-shape-s-settings)

### The size of my part changes when I turn the mouse wheel. How do I stop that?

Once you have clicked into a number field, the mouse wheel changes its number while the pointer is over the field, with [[Ctrl]] in small steps. Click on empty space after typing, and the field no longer reacts. To protect the size for good, select the part and click the shield at the top of its settings ({{ui:contextMenu.lockShape}}) or press [[Ctrl]]+[[Shift]]+[[L]]: the part can still be moved, turned and grouped, but it keeps its size. The same click or key unlocks it. Holding [[Ctrl]] (or [[Cmd]] on a Mac) while turning the mouse wheel does not zoom the browser page anywhere in the editor; use [[Ctrl]]+[[+]], [[Ctrl]]+[[−]] and [[Ctrl]]+[[0]] if you want to zoom the page itself.

More: [Selecting](chapter:select-and-arrange#selecting)

### Why does grouping fail, or why does the result have gaps?

Either a part is not closed, which the message names, or two parts almost meet without really touching. Ungroup, align the parts exactly or change a size or a position a little, and group again. Very dense meshes above the limit for cutting imported meshes are not joined at all.

More: [Grouping](chapter:solids-and-holes#grouping)

### Why did a part disappear when I grouped it?

In a group, the holes cut every solid in it that they touch. A part that belongs inside a hole, a bushing in a bore say, is cut away too if you group everything in one step. Take the group apart again with [[Ctrl]]+[[Shift]]+[[G]], group the body with its holes first, then select that group together with the part and group again. The holes of the first group then only cut what is in it.

More: [Grouping](chapter:solids-and-holes#grouping)

### Why can I not ungroup a group?

The group or bundle is locked, or its shape is locked (the padlock or shield at the top of its settings is lit, and a padlock sits beside the handles). Unlock it with [[Ctrl]]+[[L]] (or [[Ctrl]]+[[Shift]]+[[L]] for the shape lock), or click the padlock or shield in its settings or in the object list; then {{ui:editor.tool.ungroup}} ([[Ctrl]]+[[Shift]]+[[G]]) and {{ui:inspector.separateParts}} work again.

If splitting, scaling or editing a group is refused with a message naming a part inside it, that part has its shape locked (its shield shows when you expand the group in the object list). Select the group and press [[Ctrl]]+[[Shift]]+[[L]] or click its shield to unlock the group and every shape-locked part inside it at once.

More: [Grouping](chapter:solids-and-holes#grouping)

### How do I change one part inside a group?

Select the group and press [[E]], or double-click it. The parts then lie separately and can be changed; finishing builds the group again. Fillets and chamfers that were put on the whole group are lost when it is rebuilt.

More: [Editing a group](chapter:solids-and-holes#editing-a-group)

### Can I link copies so that changing one changes them all?

No, and that is on purpose. In layerling you work directly with the bodies: what you see is what you have, and changing one part never changes another one behind your back. layerling is not a parametric CAD program and does not want to become one. Links between parts would raise questions in almost every tool (holes in groups, mirroring, rounding just one copy, export), make layerling harder to use, especially for beginners, and would take a great deal of work to build and keep working. To change many copies at once, select them all: a size you type in their settings goes to every one of them, and each stays where it is.

More: [Changing several parts at once](chapter:select-and-arrange#changing-several-parts-at-once)

### Why does a keep-shape zone not work when I resize a part with its handles?

A keep-shape zone only works with the commands that scale or deform a part around it: {{ui:scalePercent.title}} (right-click the part), stretching, and {{ui:inspector.deformKeepingZones}} for a taper, twist or lean. If you drag a handle or type a size, layerling scales the whole part as always and the zone has no effect. Also check that the zone overlaps the part and that {{ui:inspector.keepShapeZone}} is ticked in the zone's properties.

More: [Scaling by percent](chapter:select-and-arrange#scaling-by-percent)

### How do I get one part back from an earlier state?

Open the history view, move the slider to the state that still had the part, click the part and choose {{ui:historyView.bringBack}}. A copy lands in the current design as it was and where it was, with the time in its name.

More: [Looking back: the history view](chapter:select-and-arrange#looking-back-the-history-view)

### How do I fill a hole I no longer need?

If the hole is still a part of a group, take the group apart with {{ui:editor.tool.ungroup}}, delete the body that makes the hole and group the rest again. If it belongs to the body itself, select the body, click {{ui:editor.tool.deleteFace}}, hold [[Shift]] and click inside the hole so that its whole wall is picked, then press [[Delete]]: the faces around it close the gap. In an angular hole, click each wall, and in a hole with a floor, the floor too. An imported STL, OBJ or 3MF needs {{ui:editor.tool.makeExact}} first. If layerling says that the gap does not close, put a solid of your own into the hole and group the two.

More: [Deleting faces](chapter:edges-and-hollowing#deleting-faces)

### How do I put a hole in the middle of a triangle?

{{ui:editor.tool.align}} already centres a three-sided {{ui:shape.polygon}} on its natural geometric centre - the point at equal distance from all three corners, where a shaft or a screw belongs. Centre the hole with {{ui:editor.tool.align}} left to right and front to back, and it sits right in the middle with no extra shift needed. All three sides of a {{ui:shape.polygon}} are equal when {{ui:prop.length}} is {{ui:prop.width}} times 0.866: with a width of 30 mm that is a length of 25.98 mm.

More: [Placing and adjusting shapes](chapter:shapes#adding-a-shape)

### Why are my sketch lines thin and dashed, and why does no body come out of them?

{{ui:sketch.construction}} is switched on in the {{ui:sketch.group.draw}} group: new lines are then construction lines, which are drawn thin and dashed and are never part of the body. Switch it off with its button or with [[6]] (while no line is being drawn). A line you have drawn already becomes a normal one when you click it and choose {{ui:sketch.makeSolid}}; for several lines, first pull a frame round them with {{ui:sketch.select}}. Then close the outline and click {{ui:sketch.finishSketch}}.

More: [Construction lines](chapter:sketches#construction-lines)

### How tall is a body from a sketch, and how do I change that?

Set {{ui:sketch.extrudeHeight}} directly in the bar at the top of the sketch (10 mm by default) before clicking {{ui:sketch.finishSketch}}. Afterwards you can also select the body and change {{ui:prop.height}} in its properties, as with any other shape.

More: [Making a body from it](chapter:sketches#making-a-body-from-it)

### How do I get a border round a name, like an offset in LightBurn?

Select the text and click {{ui:nameTag.makeLayers}} at the top of its settings: the letters stay on top, and under them lie wider layers in colours of their own. Set how far each layer reaches past the letters, take layers away with **–**, tick {{ui:nameTag.noHoles}} for a backing without openings, and add a {{ui:nameTag.keyring}} if you need one. For other bodies, {{ui:editor.tool.offset}} with {{ui:offset.sideways}} ticked grows only the outline and keeps the height.

More: [Layers and name tags](chapter:text#layers-and-name-tags)

### How do I get the same space between my parts?

Select three or more parts, press [[L]] ({{ui:editor.tool.align}}) and click the wider dot with a bar on each side, next to the middle dot of a line. The space between neighbouring edges is then the same everywhere, even if the parts differ in size; the first and the last one stay where they are. If the flat box they stand on is selected too and is longer in that direction than all of them, the gap to its edges is the same as well. To repeat one part at a spacing you type in, use {{ui:editor.tool.array}}.

More: [Equal gaps](chapter:select-and-arrange#equal-gaps)

### How do I make the floor of a hollowed body thicker than its walls?

In the {{ui:editor.tool.hollow}} window switch on {{ui:shell.floorOwn}} and set {{ui:shell.floorThickness}}, for example 4 mm under 2 mm walls. If the body is hollow already, select it and open {{ui:faceTool.title}} in the {{ui:editor.section.mirrorPattern}} group, click the inside of the floor, choose {{ui:faceTool.direction.out}}, leave {{ui:faceTool.inset}} at 0 and set {{ui:faceTool.depth}} to the extra thickness, for example 2 mm for a 4 mm floor under 2 mm walls. Then click {{ui:faceTool.apply}}. The outside size stays as it is.

More: [Pushing a face out or in](chapter:select-and-arrange#pushing-a-face-out-or-in)

### How do I make an insert with compartments for a drawer?

Add a box a little smaller than the inside of the drawer, click {{ui:editor.tool.hollow}} and leave only the {{ui:shell.side.top}} open. Unfold {{ui:shell.extras}} and switch on {{ui:shell.dividers}}: with {{ui:shell.dividersGrid}} you set how many go across and along, with {{ui:shell.dividersManual}} you place each wall yourself, so the compartments can differ in size. Then click {{ui:shell.apply}}. To change the dividers later, open {{ui:editor.tool.hollow}} on that box again.

If you start from the outer box instead, tick {{ui:shell.insert}}: the dividers then become a separate tray that fits inside. A drawer with one side open only takes a loose tray without dividers, so for a divided drawer, print the insert as a part of its own and put it in.

More: [Hollowing bodies](chapter:edges-and-hollowing#hollowing-bodies)

### Why are the copies of a circle pattern so far apart?

A circle pattern turns the copies around a centre, and the distance from the part to that centre is the radius. Unless you set a rotation pivot, the centre is the middle of the plate. A part that stands away from the middle therefore gets a wide circle. For a tight ring set {{ui:array.centerX}} and {{ui:array.centerY}} in the pattern to a point beside the part, as far from it as the ring's radius should be, or click a face near that point with {{ui:editor.tool.rotationPivot}} before opening the pattern.

More: [Patterns: row and circle](chapter:select-and-arrange#patterns-row-and-circle)

### How do I split a part into more than two pieces?

Select the part, open {{ui:split.title}}, stay on {{ui:split.modeSplit}} and set {{ui:split.pieces}} to a number from 2 to 10. All cuts are made at once and evenly spaced, and each one gets the connectors you set. If the part is too big for your printer, choose {{ui:split.modeFit}} instead: it cuts in X, Y and Z at once, into as few pieces as fit the plate.

With more than two pieces you cannot place each cut by hand. For cuts at your own positions, leave {{ui:split.pieces}} at 2 and split, then select the piece you want to cut again and split it at the next place.

More: [Splitting](chapter:solids-and-holes#splitting)

### How do I split only part of a model, such as the walls of a house without the roof?

{{ui:split.title}} only cuts what is selected, and its plane always goes right through it. If the roof is an object of its own, select just the walls and split them; the roof stays whole. If both are in a group, click {{ui:editor.tool.ungroup}} first.

If the house is a single body, take the roof off first: set {{ui:split.orientation}} to **Z**, move the plane to just below the roof and split. Then select only the lower part and split it where you like. For a second cut across the first, select both halves.

To cut in one place only, say a finger off a figure, use a {{ui:shape.box}} as the cutter. Add one, set it to {{ui:inspector.hole}}, then place and turn it so that it covers everything beyond the cut and nothing else: its face is the cut plane. Select the model and the {{ui:shape.box}} and click {{ui:editor.tool.group}}. To keep the cut-off piece as a part of its own, leave the {{ui:shape.box}} a {{ui:inspector.solid}}, select both, click {{ui:editor.tool.cutOut}} with the model as {{ui:cutOut.host}}, switch on {{ui:cutOut.keepBoth}} and set {{ui:cutOut.clearance}} to 0.

More: [Splitting](chapter:solids-and-holes#splitting)

### How do I choose which half of a split gets the pegs?

With {{ui:split.connectors.plugs}}, {{ui:split.connectors.lip}}, {{ui:split.connectors.dovetail}} and {{ui:split.connectors.snaps}}, the pegs, lip, tongue or fins always stand on the half behind the cut plane's arrow (the minus half) and the holes, recess, groove or slot go into the half the arrow points to (the plus half). Click {{ui:split.swapSides}} in the {{ui:split.title}} window to turn the plane round by 180° in place — the two halves swap roles without moving the cut. A dovetail swaps them by itself for a cut where the minus half has room for more of its grooves than the plus half, as on a part made thicker on one side of the cut, so every cut keeps its tongues.

More: [Splitting](chapter:solids-and-holes#splitting)

### How do I make a funnel or a hollow cone?

Take the {{ui:shape.loft}} from the shape library (in {{ui:library.section.vessels}}). Set both outlines to {{ui:loft.round}}, give the bottom and the top their own width and length (your two diameters), set the height and a {{ui:prop.loftWall}}, 3 mm say: the body becomes a tube open at both ends. {{ui:prop.loftTopWall}} gives the top a wall of its own, the offset and the tilt of the top lean it sideways, as for a pour snout, and {{ui:prop.loftSegments}} sets how round it is.

More: [Loft](chapter:threads-and-mechanics#loft)

### How do I get a Voronoi pattern onto any body?

Select the body, click {{ui:editor.tool.hollow}}, leave the direction at {{ui:shell.direction.inward}} and switch on {{ui:shell.openWall}}: Voronoi cells are cut right through the wall. {{ui:shell.openWallCell}} and {{ui:shell.openWallWeb}} set how fine the pattern is. If the cells cannot be cut, as on a small or flat body, make them smaller. A {{ui:shape.vase}} and an {{ui:shape.egg}} that opens have the same switch in their own settings.

For a pattern that only lies on the surface, take {{ui:inspector.surfaceTexture}} with the pattern {{ui:surfaceTexture.cells}}. For a flat plate with cells, take {{ui:shape.patties}} with the pattern {{ui:patties.pattern.cells}}; with {{ui:prop.pattiesMode}} set to {{ui:patties.mode.pieces}} and turned into a {{ui:inspector.hole}}, they cut the cells into another body once both are grouped.

More: [Hollowing bodies](chapter:edges-and-hollowing#hollowing-bodies)

### How do I get a Voronoi pattern onto an egg that opens?

Place an {{ui:shape.egg}}, choose hinged, screwed, slipped, clicked or broken halves under {{ui:prop.eggParts}}, and switch on {{ui:shell.openWall}} directly in the egg's settings — {{ui:editor.tool.hollow}} is not needed because the halves are already hollow. The seam ring, joint, hinge knuckles, pull tab, flat base and string hole stay solid so the egg still closes cleanly. {{ui:shell.openWallSupportFree}} is on by default so the cells print without supports.

More: [Egg](chapter:shapes#egg)

### How do I change a text after I wrapped it around a cylinder?

Wrapping bakes the text into a mesh, so its text settings are gone and it can no longer be edited. Undo the wrapping with {{ui:editor.tool.undo}} ([[Ctrl]]+[[Z]]), change the flat text, and wrap it again with the same diameter; the history view lets you look back further. To be safe, duplicate the flat text before you wrap and hide the copy: then you can always come back to it.

More: [Wrapping around a cylinder](chapter:shapes#wrapping-around-a-cylinder)

### I cannot find a part any more. Where is it?

It is probably lying far beside the plate. Open the object list ({{ui:editor.tool.showOutliner}} or [[Ctrl]]+[[Shift]]+[[O]]), click the part and press [[F]]: the view goes to it, however far away it is. To bring it back to the plate, type 0 for {{ui:prop.positionX}} and {{ui:prop.positionY}} under {{ui:inspector.position}} in its settings. If the eye beside its name is crossed out, the part is only hidden; a click on the eye shows it again.

More: [The object list](chapter:select-and-arrange#the-object-list)

### How do I type a unit or a percentage in a size field?

Any length field accepts a unit after the number (`mm`, `cm`, `m`, `in` or `"`, `ft` or `'`, `stud`) and converts it to the field's unit — including inch fractions (`1 5/8 in`), several units (`1 ft 2 in`) and sums (`1 in + 3 mm`). In width, length, height and diameter a percentage applies to the current value: `50%` halves it, `110%` adds a tenth, `(40+10)%` works too. A sum with a percent sign like `10+10%` is left unread because it could mean 10.1 or 11 — type `110%` or `10*1.1` instead.

More: [Shapes](chapter:shapes#the-shape-s-settings)

### How do I put a text or a part on top of another part?

Select it and press [[C]], or right-click it and choose {{ui:contextMenu.carry}}. It then follows the mouse pointer and lies down on the face under it, the floor of a box or a slope too, like Cruise in Tinkercad. A click sets it down, [[Esc]] leaves it where it was. {{ui:editor.tool.layFlat}} does something else: it turns a part so that the face you click lies on the workplane.

More: [Laying flat on a face](chapter:select-and-arrange#laying-flat-on-a-face)

### How do I sink a text flush into another part?

Put the text so that it reaches into the part as deep as you want it inlaid, its top level with the surface. Select the text and the part, click {{ui:editor.tool.cutOut}}, leave {{ui:cutOut.clearance}} at 0 and click {{ui:cutOut.apply}}: the part gets a pocket in the shape of the letters, and the text stays in it, flush, as a body of its own that you can give another colour or print in another filament. A logo or any other solid works the same way.

More: [Cutting one body out of another](chapter:solids-and-holes#cutting-one-body-out-of-another)

### Is there a list of all shapes and their settings?

Yes. The [shape catalogue (PDF)](https://layerling.com/downloads/layerling-shapes.pdf) lists every shape of the library with every setting, what it starts at, how far it goes and what it does. It is made again with each release.

More: [All shapes at a glance](chapter:shapes#all-shapes-at-a-glance)

### How do I recess a logo into a part to a set depth?

Place the logo, a sketch or an imported SVG for example, in front of the face it should go into, above a lid say; the two need not touch. Select the logo first, then the part, and click {{ui:editor.tool.punch}}. Choose {{ui:punch.depthLimit}}, set {{ui:punch.depth}}, for example 1 mm, and click {{ui:punch.apply}}: the part gets a pocket with a flat floor in the shape of the logo. The logo stays where it is; delete or hide it if you no longer need it. If a piece in a second colour should lie in the pocket, set a {{ui:punch.clearance}} so that it fits.

More: [Punching an outline through a body](chapter:solids-and-holes#punching-an-outline-through-a-body)

### How do I build a ship's hull or a fuselage from its cross-sections?

Draw each cross-section as a sketch of its own, or import it as an SVG, with one outline each. Stack them lying flat, each at the height where it belongs along the hull, select all of them, up to twelve, and click {{ui:editor.tool.loftSketches}}. {{ui:inspector.loftSmooth}} in the settings leads the walls in one curve through all of them. Then turn the finished body to lay the hull down. To change a cross-section later, open the body with {{ui:group.edit}}.

More: [{{ui:editor.tool.loftSketches}}](chapter:solids-and-holes#intersection)

### How do I turn a picture into a jigsaw puzzle?

Lay the picture over a flat plate as a reference image and click {{ui:referenceImage.paint}} on its card. Then select the plate and click {{ui:editor.tool.jigsaw}}. The colours stay on the pieces; for several colours, export as 3MF.

More: [{{ui:editor.tool.jigsaw}}](chapter:solids-and-holes#jigsaw-puzzle)

### Can I print the shape library?

Yes. The section [All shapes at a glance](chapter:shapes#all-shapes-at-a-glance) lists every shape of the library in its sections with its picture and name. The button above it prints the sheet on its own or saves it as a PDF, with a line under each shape for notes of your own.

More: [All shapes at a glance](chapter:shapes#all-shapes-at-a-glance)

### How do I make two screwed parts line up when they are tight?

Place both parts on the workplane exactly as they should sit when screwed tight, with their marks in line and their end faces touching. Select both parts and run {{ui:inspector.matchThreads}} from the properties panel, the context menu or the command search: layerling adjusts {{ui:prop.threadStartAngle}} on one thread so the loaded flanks meet cleanly with the play taken up. After a short test print, fine-tune {{ui:prop.threadStartAngle}} by the remaining degrees if printed faces or elephant's foot shift the stop slightly.

More: [Threads for 3D printing](chapter:threads-and-mechanics#threads-for-3d-printing)

## Printing and export

### STL, 3MF, OBJ or STEP: which one?

For the printer, 3MF or STL. 3MF keeps every body as a part with its name and colour; STL is one mesh in one colour. OBJ carries colours too. STEP is for other CAD programs: it holds the exact geometry with fillets and chamfers.

More: [Exporting](chapter:files-and-saving#exporting)

### Why is my STL ten times too big or too small?

An STL file carries no unit, only plain numbers. layerling writes them in millimetres. A program that reads them as centimetres shows the model ten times too big. Choose millimetres when you import the file there, or export 3MF, which says its unit. If the 3MF is too big as well, check the unit in layerling: with {{ui:scale.centimeters}} under {{ui:workspace.title}}, 10 means 100 mm. A program that reads the numbers as inches shows the model 25.4 times too big: a part 3.5 inches (88.9 mm) high comes in at about 90 inches. Choose millimetres there too.

More: [Exporting](chapter:files-and-saving#exporting)

### My 3MF opens on one plate in the slicer. How do I get one plate for each piece?

layerling's 3MF carries no plates of its own: Bambu Studio and OrcaSlicer read the plates from a 3MF only together with its project settings, and those would replace your own printer, filament and process profiles, so the export leaves them out. After opening the file press **Arrange** (A) in the slicer: pieces that take up most of the bed go one to a plate. Or choose {{ui:export.platesEach}} under {{ui:export.plates}} in the export: you get a ZIP with one 3MF per plate, or with {{ui:export.saveToShared}} the single files in the server folder.

More: [Exporting](chapter:files-and-saving#exporting)

### Can I design something bigger than my printer's bed?

Yes: in {{ui:workspace.title}} under {{ui:workspace.workplane}}, the list {{ui:workspace.size}} goes up to 2000 × 2000 mm, and {{ui:workspace.width}} and {{ui:workspace.length}} take up to 5000 mm each. To print it, first make a copy with {{ui:dashboard.openCopy}} in the design's menu on the start page, because the next steps move the parts apart. In the copy choose your printer under {{ui:workspace.printer}} in the same place: every build plate then has the size of its bed. Select a part that is too big for it and cut it with {{ui:split.modeFit}} in {{ui:editor.tool.split}}. Then, with nothing selected, click {{ui:editor.tool.buildPlates}} and in the bar {{ui:plates.arrange}}; what does not fit on a plate stays where it is, and [[D]] sets selected parts that hang in the air down.

More: [Build plates](chapter:view-and-workplane#build-plates)

### How do my colours get into the slicer?

Export 3MF. Every body keeps its colour, and a body painted in several colours carries the paint on its faces. Bambu Studio and OrcaSlicer ask on opening how the colours map to your filaments. Each body comes in on the filament of its colour, which you can change in the slicer; a body of several colours also has its faces painted with their filaments, so OrcaSlicer and the slicers built on it take those colours as well. The export window lists the colours under {{ui:export.colors.title}}, numbered in the order the slicer makes them filaments 1, 2, 3 …: if colours come out swapped in the print, check which filament each number got. Two colours that look nearly alike still become two filaments; {{ui:export.colors.merge}} makes them one.
Any other two go together under {{ui:export.colors.combine}}: pick the colour that goes and the one it becomes. That also clears a colour you painted over almost everywhere, whose last few specks still made a filament of their own.
Importing the 3MF into a Bambu Studio project that is already open? Then Bambu Studio keeps the project's filaments and paints the painted faces with the file's numbers: a pink that is filament 2 in the file comes in on the project's filament 2. So in the export window, pick for each colour the number of the filament it is on in your printer. The design keeps these numbers; a number no colour takes becomes an unused filament in the file, and {{ui:export.colors.renumber}} puts the colours back in their order.

If your slicer, such as Creality Print, does not take over the colours of separate bodies, select all parts, click {{ui:editor.tool.group}}, switch {{ui:inspector.multicolor}} on ([[Shift+M]]) and export 3MF again. For flat colour layers on top of each other, keep them as separate bodies or a bundle instead: on a group, the paint can bleed into the layers below in the slicer. STL never carries colours; PrusaSlicer 2.9 reads 3MF painted colours (up to 15), while Cura ignores 3MF colours and needs a colour change by layer height or separate files per colour.

More: [Painting in several colours](chapter:shapes#painting-in-several-colours)

### How do I print two materials, such as TPU and PETG, so they hold together?

Switch on **beam interlocking** in the slicer: where the two filaments touch, it prints beams of each into the other and changes their direction every few layers. OrcaSlicer, Bambu Studio and PrusaSlicer 2.9 have it; it is off by default. From layerling it needs two bodies that touch without a gap: cut the part with {{ui:editor.tool.split}}, with {{ui:split.connectors}} set to {{ui:split.connectors.none}}, give each half a colour of its own and export 3MF. In the slicer, keep both as parts of one object. For a hold in the model itself as well, choose {{ui:split.connectors.dovetail}} instead, set {{ui:split.connectorClearance}} to 0 and switch off {{ui:split.dovetailChamfers}}. Print a small test piece first, as not every pair of materials holds equally well.

More: [Splitting](chapter:solids-and-holes#splitting)

### My parts do not fit into each other. How much clearance do they need?

Usually 0.2 to 0.4 mm, depending on the printer. The fit test measures it: print the small plate with seven holes, find the tightest hole the pin still turns in, and enter that value as your printer's play. New lids, dovetails and threads then start from it. If the parts already sit in each other in your design, pick the pair in the list of {{ui:editor.tool.clearance}} and click {{ui:fitPiece.make}}: only the place that has to fit comes out as two small pieces, to print first.

More: [Your printer's play: the fit test](chapter:printing#your-printer-s-play-the-fit-test)

### My building bricks hold too tight or too loose. How do I find the right fit?

Select a brick and click {{ui:workspace.fitTestMake}} in its settings. It puts twelve small bricks on the plate, six two studs wide and six one stud wide, each with its fit as a number on the front. Print them and try them on bricks you have. Enter the number of the one that holds best under {{ui:brick.play}} of a brick and click {{ui:brick.playForAll}}: every brick in the design gets this fit, and new bricks start with it. Locked bricks and bricks in groups keep theirs. If another number holds better underneath, turn on {{ui:brick.playUnderOwn}} and enter it there: under {{ui:brick.playTubes}} if it is a wide brick, under {{ui:brick.playPins}} if it is a narrow one. If bricks come off where only their edge sits on studs, raise {{ui:brick.wall}}.

More: [Building bricks](chapter:shapes#building-bricks)

### My bolt fits the printed nut but not the tapped hole. Why?

A {{ui:thread.bore}} is cut the same way as a {{ui:thread.nut}}, but it has its own settings and does not take over those of your nut. The easiest way: duplicate the nut that fits, set {{ui:inspector.threadRole}} to {{ui:thread.bore}}, which keeps its {{ui:prop.clearance}} and play, and set the length. Then {{ui:editor.tool.ungroup}} the part, swap the old thread for this one and {{ui:editor.tool.group}} again. A thread through a thick part is longer than in a nut and turns harder; if it still stops, add 0.1 mm of {{ui:prop.clearance}}.

More: [Threads for 3D printing](chapter:threads-and-mechanics#threads-for-3d-printing)

### Can I check moving parts before I print them?

layerling does not simulate motion, joints or flow, but you can check the parts one position at a time. {{ui:editor.tool.clearance}} shows for each pair whether the parts overlap, touch or are too tight. For a part that turns, put its pivot on the axis with {{ui:editor.tool.rotationPivot}}, type an angle under {{ui:inspector.rotation}} and check again. This finds collisions only in the positions you try.

More: [Checking clearance](chapter:measuring-and-notes#checking-clearance), [Rotating and setting the pivot](chapter:select-and-arrange#rotating-and-setting-the-pivot)

### How do I check that a lid fits its box before I print them?

Select the lid or its box and click {{ui:editor.tool.clearance}}. A lid made with {{ui:editor.tool.lid}} gets a row of its own, even if it lies beside the box: the check sets it closed on the box in thought and shows the narrowest gap at the side. If the lid does not go on, what is in the way shows red. If the gap is too tight, make the lid again with a larger {{ui:lid.gap}}. Lids that turn, slide in or are hinged, latched, tethered or split are listed as {{ui:clearance.kind.unchecked}}; for those, print a small test pair.

More: [Checking clearance](chapter:measuring-and-notes#checking-clearance)


### How do I change a lid after I have changed the box?

Select the box or the group it is in and open {{ui:editor.tool.lid}} again: the panel starts from the lid's settings. Change what you want, for example {{ui:lid.slideSide}}, and press {{ui:lid.apply}}: the lid is changed in its place, holes and other parts stay, and no second lid is made. Only if you ungroup the box's own group itself is the lid made as a new one.

More: [A lid for an open body](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### Lid hinges and latches: which one should I choose?

For hinges under {{ui:lid.hingeStyle}}, {{ui:lid.hingeStyle.outside}} opens widest and supports the pinless {{ui:lid.hingeSnap}} and split lids, {{ui:lid.hingeStyle.flush}} hides the knuckles inside the wall (opening to about 140°), and {{ui:lid.hingeStyle.pivot}} lets an inset lid turn on side pins (about 95°). On a small box, {{ui:lid.hingeDots}} does without a pin that could break: two dots click into the lid. For latches under {{ui:lid.latchStyle}}, {{ui:lid.latchStyle.draw}} pull hardest (best with {{ui:lid.gasket}}), {{ui:lid.latchStyle.snap}} print directly on the lid with no loose parts, and clip latches also print in place with {{ui:lid.latchInPlace}}. If you print in PLA and open the box often, choose {{ui:lid.latchStyle.turn}}, {{ui:lid.latchStyle.bolt}}, {{ui:lid.latchStyle.slider}} or {{ui:lid.latchStyle.hook}}, which hold without bending plastic.

More: [A lid for an open body](chapter:edges-and-hollowing#a-lid-for-an-open-body)

### Why does layerling say a part does not fit the printer?

The part sticks out over the edge of the plate or is taller than the printer you chose can build. It is a hint only and can be closed. Pick your printer in the settings, or cut a part that is too large with {{ui:editor.tool.split}}. If you do not want the message, click {{ui:status.bedOverhangOff}} in it.

More: [When something does not fit](chapter:printing#when-something-does-not-fit)

### How do I fit and split a Gridfinity baseplate for my drawer and printer?

Choose your printer in {{ui:workspace.title}}, switch on {{ui:prop.gridfinityLargePlate}} (up to 16 × 16 units) and enter the drawer's inside size under {{ui:prop.gridfinityDrawerWidth}} and {{ui:prop.gridfinityDrawerDepth}}: layerling fills the drawer with whole 42 mm units and solid padding, less 0.5 mm clearance. Then click {{ui:inspector.gridfinitySplit}} to cut the plate along cell lines into the fewest pieces that fit your print bed, joined by {{ui:prop.gridfinitySwallowtail}} keys, {{ui:prop.gridfinityClipNotches}} or {{ui:prop.gridfinityPuzzle}} tabs without loose parts. Tick {{ui:inspector.gridfinitySplitOwnPlates}} to place each piece on its own build plate, and {{ui:inspector.gridfinitySplitStaggered}} or {{ui:inspector.gridfinitySplitStrips}} where offered.

More: [Gridfinity](chapter:threads-and-mechanics#gridfinity)

### Why do holes in the side of a print sag at the top?

A hole lying level has to be bridged over its top, and the filament droops there. A hole with a point on top avoids that, because every layer rests on the one below. For a single hole, add the {{ui:shape.teardrop}} shape, make it a hole and group it with the part. For many holes, open {{ui:holePattern.title}} and choose {{ui:holePattern.form.teardrop}} as {{ui:holePattern.form}}.

More: [Teardrop hole](chapter:threads-and-mechanics#teardrop-hole)

### How do I make a thin pin or a screw hole stronger?

A thin pin often breaks off where it meets the part, because the slicer's walls end there and only infill goes on. Very narrow slots inside the part help: the slicer lays extra walls around them, and from the outside nothing shows. For a pin, add two {{ui:shape.box}} shapes 0.3 mm thick, cross them in the middle of the pin and let them reach about 10 mm up into the pin and just as far down into the part. Make both holes and group them with the pin and the part. For a screw hole, put a {{ui:shape.tube}} with a wall of 0.3 mm around it, make it a hole and group it too. Leave about 0.8 mm of material between a slot and the outside or the screw hole, that is two lines of a 0.4 mm nozzle. The slots must stay closed inside: end them at least 1 mm before every face, because a tube that runs right through cuts a loose sleeve out of the part. How wide a slot has to be depends on the slicer and the nozzle, so look at the layer preview first. If no extra walls appear there, make the slots a little wider.

More: [Grouping](chapter:solids-and-holes#grouping)

### Why does the mold tool warn about undercuts, and what can I do?

An undercut is a spot where the master is wider above than below the parting line, so a rigid cast cannot come out of a rigid mold. {{ui:editor.tool.mold}} paints undercuts red on the master and {{ui:mold.direction.auto}} picks the opening direction with the least undercut (you can also tilt freely with {{ui:mold.direction.free}}). If a {{ui:mold.kind.twoPart}} still locks, move {{ui:mold.parting}} to the widest line, turn the master, switch to {{ui:mold.pieces.four}} for recesses on all sides, or choose a flexible silicone mold ({{ui:mold.kind.box}} or {{ui:mold.kind.skin}}).

More: [Molds and dies](chapter:edges-and-hollowing#molds-and-dies)

## About layerling

### How is layerling built, and what does it cost?

layerling is developed full time, every day, together with AI agents. An agent builds a change, other agents look at it independently, try to find mistakes and test it, and then it goes back to the first one to be corrected. That goes back and forth through many rounds, and every round takes a long time, because each step is checked properly before anything goes out. Modules that others have contributed to layerling go through exactly the same checks, and so do reports and pull requests from users: the AI works on all of it.

layerling is free, needs no account and will stay free. It is not free to make: the AI agents behind it cost a lot of money every month, and layerling is a full-time job that has to earn a living as well. A [small donation](support:) helps to pay for all of it: the AI work, the server and the developer's time.

More: [Running it yourself](chapter:offline-and-install#running-it-yourself)

### Is layerling free, and may I sell what I design with it?

layerling is free software under the AGPL-3.0 licence, without an account. The licence is about the program: whoever changes layerling and offers it to others over a network has to offer the source too. It sets no conditions for the models you make. Fonts and models you import keep their own licences.

If you would like to support the project, a [small donation](support:) helps with the server and development costs. It is voluntary, and nothing in layerling depends on it.

More: [Running it yourself](chapter:offline-and-install#running-it-yourself)

### Can I use layerling with a school class?

Yes. On layerling.com or installed as an offline app, a class starts without accounts or sign-in; {{ui:workspace.simpleMode}} (`?mode=simple`) narrows the toolbar for younger students, {{ui:workspace.classicLook}} matches Tinkercad's grid and lighting, and starter `.lyl` files can carry step-by-step [notes](chapter:measuring-and-notes#notes) and [{{ui:editor.attachments}}](chapter:files-and-saving#attachments). If you self-host layerling on a school network or cloud server, `LAYERLING_SHARED_PROJECTS_DIR` with `LAYERLING_NEW_DESIGNS_ON_SERVER=always` keeps all designs on the server, students can open templates via {{ui:dashboard.openCopy}}, and `LAYERLING_USER_HEADER` behind Basic Auth or school SSO isolates each student into `.users/<user>/` on the server.
With `LAYERLING_TEACHERS`, the teachers named there also see a {{ui:shared.studentsFolder}} folder and open each student's design as a copy, without changing the student's file.

More: [Using layerling in schools and classes](chapter:offline-and-install#using-layerling-in-schools-and-classes)

### How do I report a bug or ask for something?

{{ui:editor.bugReport}} in the footer saves a ZIP with the design and a short text about version, web address and browser; nothing personal is in it, except the web address if you run your own copy. Attach it in the forum or in the discussions on GitHub. Questions and wishes are welcome in both.

More: [Reporting a bug](chapter:files-and-saving#reporting-a-bug) and [Help and feedback](chapter:offline-and-install#help-and-feedback)

### Where can I download the layerling logo?

The icon mark, the wordmark for light and dark backgrounds and the app icon are available as SVG, transparent PNG and a single ZIP archive on the [Logos page](/logos.html?lang=en). You are welcome to use them in videos, tutorials, articles or forum posts referring to layerling. The same page has profile banners, for example for MakerWorld, and “Made in layerling.com” badges for the corner of your model photos.

More: [Help and feedback](chapter:offline-and-install#help-and-feedback)
