---
title: Building with an AI (MCP)
summary: How an AI assistant such as Antigravity, Claude or Codex creates and changes shapes, groups them and takes pictures of the view in your open editor.
---

layerling comes with an MCP server. MCP is a standard through which an AI assistant can use tools in other programs. With it an AI client such as Antigravity, Claude or Codex sees an open editor tab and works in it: it creates shapes, changes dimensions, groups, cuts, rounds edges, reads out the scene and takes pictures of the view. You describe the part, the AI builds it, you watch and can step in at any moment.

The bridge between AI client and editor runs **locally on your computer**. Keep in mind, though: what the AI reads, meaning the scene and the pictures of the view, goes to the provider of your AI client, like any other input there.

> **Important:** The MCP bridge exists in the development server that you start yourself on your computer. On layerling.com and in installations with static hosting it is switched off. A copy you host yourself, such as the Docker image on a NAS, can switch it on with an access token; see "A copy on a NAS or server" below.

> **The easiest way: ask your AI.** Give your AI assistant the address of this project, `https://github.com/henmedia/layerling`, and write: "I want to build 3D models with you in layerling through its MCP server. Please set everything up on my computer." It downloads and installs layerling, connects itself to the MCP server and tells you when it is ready. This needs an AI that can work on your computer, such as the Code tab of the Claude app, Claude Code, Codex, Antigravity or Grok Build; a chat in the browser cannot install anything. If it does not work, follow the steps below.

## Step by step for beginners

You do not need to know anything about programming for this.

**Or do it yourself, on Windows with the Claude app, in five steps:**

**1. Install layerling.** Open the Start menu, type `PowerShell` and open Windows PowerShell. Copy this line, paste it into the window with a right-click and press Enter:

```powershell
irm https://raw.githubusercontent.com/henmedia/layerling/main/scripts/windows-quickstart.ps1 | iex
```

It installs what layerling needs, downloads layerling into the folder `layerling` in your user folder (`C:\Users\<your name>\layerling`) and opens it in your browser. The first time this takes a few minutes.

![Windows PowerShell with the line pasted in. Press Enter, and it starts.](still:ai-quickstart-powershell)

**2. Keep layerling running.** layerling runs as long as the PowerShell window stays open, and the AI can only build while it runs. Next time, double-click "Start layerling" on your desktop instead.

**3. Install the Claude app.** Install the Claude app for Windows and sign in. The Code tab used in the next step is part of the paid Claude plans.

**4. Open the layerling folder in the Code tab.** In the Claude app, switch to Code at the top and choose the folder `layerling` in your user folder as the folder to work in. layerling already brings everything Claude needs to find its tools. If Claude asks whether it may use the MCP server "layerling" of this folder, allow it.

**5. Tell Claude what to build.** For example: "Use the layerling tools and build me a round box, 60 mm across and 40 mm high, with a 2.5 mm wall." If no editor is open, Claude opens one in your browser, builds the box there step by step and takes pictures to check its work. You watch and can change anything yourself at any time.

**On a Mac** it goes the same way, with these changes. In step 1, open the Terminal app (press Cmd+Space, type `Terminal` and press Enter), paste this line and press Enter:

```bash
curl -fsSL https://raw.githubusercontent.com/henmedia/layerling/main/scripts/mac-quickstart.sh | sh
```

If Git or Node.js is missing, it tells you what to install (macOS offers Git in a window, Node.js comes as an installer from nodejs.org); afterwards run the same line again. In step 2, the shortcut on your desktop is also called "Start layerling". In step 3, install the Claude app for Mac.

> **Tip:** If something does not work, tell Claude what you see. It can read the error and usually fixes it itself. If nothing happens in the editor, check first that layerling is still running (step 2).

## Setting up

Try the easiest way at the top of this chapter first: give your AI the project's address and let it set everything up. The steps below are for doing it by hand, or for when that does not work.

1. Get layerling from [GitHub](https://github.com/henmedia/layerling) and start it in the project folder with `npm run dev`. Node.js must be installed. On Windows the quick-start line in the README takes care of that.
2. Open an editor tab, for example `http://127.0.0.1:3000/?editor=1`. You can leave that to the AI: when no editor is open, the first tool that needs one starts your browser with an editor and waits until it has connected. That works for a layerling on your own computer; a copy on a NAS or server needs you to open the editor. Set `LAYERLING_MCP_OPEN_EDITOR=0` for the MCP server to switch it off.
3. Connect your AI client to the MCP server. The client starts it itself with `node scripts/layerling-mcp-server.mjs`.

### Claude Code

Nothing to install: the project brings a `.mcp.json` that registers the server, and the skill under `.claude/skills/layerling-mcp-skill`. Open the layerling folder in Claude Code and ask, for example: "Use the layerling MCP tools to list my open editors and inspect the scene."

### Claude Desktop

Claude Desktop does not read project files. Enter the server in its own configuration. As a template use `docs/mcp/claude-desktop-config.example.json` in the project, replacing the script path with the absolute path on your computer. Then restart Claude Desktop.

### Codex

Copy the skill from `docs/skills/layerling-mcp-skill` into your Codex skills folder, enter the server in your Codex configuration using `docs/mcp/codex-config.example.toml`, and restart Codex.

### Antigravity

Google Antigravity (the app, and `agy` on the command line) finds the skill in the project folder under `.agents/skills/layerling-mcp-skill` by itself. Enter the server in Antigravity's global configuration `~/.gemini/config/mcp_config.json` (in the app under Customizations › Installed › MCP Servers), using `docs/mcp/antigravity-config.example.json` as the template with the absolute path to the script on your computer; Antigravity does not read a server file from the project folder. Then start a new conversation, and restart Antigravity if the tools do not show up. Gemini CLI no longer works for personal Google accounts since June 2026; Antigravity replaces it.

### Grok Build

Grok Build, xAI's command-line tool (`grok`), also reads the project's `.mcp.json`: start it in the layerling folder and the server is there. Anywhere else, add it with `grok mcp add layerling -- node /path/to/layerling/scripts/layerling-mcp-server.mjs`, using the absolute path on your computer. The Grok chat on the website, in its app or on X cannot do this, because it cannot start anything on your computer. We have not tried Grok Build ourselves yet.

The detailed instructions for each client are in the [README on GitHub](https://github.com/henmedia/layerling/blob/main/README.md#layerling-mcp-skill).

## A copy on a NAS or server

A copy you host yourself can let an AI client drive its open editors over the network. It is off by default, because whoever can drive the bridge can read and change the open designs. On the server, set `LAYERLING_MCP_REMOTE` to `true` and `LAYERLING_MCP_TOKEN` to a secret of at least 16 characters (for the Docker image in `environment:` of the compose file; no rebuild needed). Open an editor tab of that copy and keep it open, and give the MCP client the address and the same token: `LAYERLING_URL=http://nas:3000` and `LAYERLING_MCP_TOKEN=<the token>`.

Only a client with the token can list or drive the editors. The editor pages need none, but they only count under an address or name that only your own network can use (an IP address, a name without a dot, or one ending in `.local`, `.lan`, `.home`, `.internal`, `.localdomain`, `.home.arpa` or `.localhost`); a real domain behind a reverse proxy goes into `LAYERLING_MCP_ALLOWED_HOSTS`. Use it on a network you trust, and HTTPS beyond it. The README has the details.

## What the AI can do

The AI works with the same functions as you, through the same path as your operation in the editor. New layerling functions get their MCP action right away. The tools:

| Tool | What it does |
| --- | --- |
| `layerling_list_editors` | lists the open editor tabs |
| `layerling_rename_project` | gives the project a name, as the pencil beside the project name does |
| `layerling_open_editor` | opens a new editor tab in your default browser and waits until it has connected (on your own computer only) |
| `layerling_read_scene` | reads scene, selection, units and the exact dimensions of all objects |
| `layerling_list_objects` | lists all objects with dimensions, position, rotation and id |
| `layerling_select_objects` | selects objects |
| `layerling_hide_others` | hides everything but the selection or the given objects, in one undo step |
| `layerling_delete_objects` | deletes objects |
| `layerling_move_object` | moves an object to another place in the object list |
| `layerling_shape_settings` | gives the settings of one or more kinds of shape, with units and limits; the AI looks them up before it sets them |
| `layerling_create_shape` | creates a shape: box, cylinder, text (also curved), thread, gear, sketch body and all the others. With `wheelCompanion` a tyre comes with the rim that fits it, or a rim with its tyre. |
| `layerling_import_file` | imports a file as the import window does, a coloured OBJ or 3MF as one body per colour, a 3MF with several objects as one body per object, a body closed only with all its colours together as one painted body |
| `layerling_add_font` | adds a font of one's own for text from a TrueType, OpenType or WOFF file; it stays in the browser, a design keeps only A to Z, a to z and the other letters it uses |
| `layerling_list_fonts` | lists the built-in fonts and the fonts of one's own, with id and name |
| `layerling_import_mesh` | brings a triangle mesh into the design |
| `layerling_update_object` | changes dimensions, position, colour, name, solid or hole and everything else that makes up the shape, a text's letter edge included; the folder of the object list |
| `layerling_align_objects` | aligns objects with each other |
| `layerling_scale_objects` | scales objects by a percentage, together or each in place, or to a model scale such as 1:87 |
| `layerling_lay_flat` | lays an object with one face on the plate |
| `layerling_place_on_face` | sets objects down on a face of another, sloped ones too, like the C key |
| `layerling_perforate_face` | cuts a hole pattern into a flat face or round the wall of a cylinder, tube or bore; the holes stay as holes grouped with the body |
| `layerling_thread_insert` | makes the hole for a heat-set thread insert (M2 to M8, 1/4-20 or your own size) in a flat face or the outside wall of a cylinder or tube, after checking that the wall beside the hole and the depth behind it are enough; the hole stays a hole grouped with the body; `spots` makes several at once, in a row, in a circle, along the edge, in the corners or round a wall, and the same on another side |
| `layerling_magnet_pocket` | cuts a pocket for a round magnet (2 × 1 to 12 × 3 mm or your own size) with a narrower glue well below it in a flat face or the outside wall of a cylinder or tube, after the same check, and the same pocket facing it in the part that meets the face there; each stays a hole grouped with its part; `spots` makes several at once, as for the thread insert |
| `layerling_drilling_jig` | makes a printed drilling jig for a face: guide holes at spots you lay out or at the round holes the face has, for M2 to M8, inch and wood screws or your own drill, with stops, a pin or a rim that find the place, and room for steel bushings if wanted; on a round wall a saddle or a sleeve. The body is not changed |
| `layerling_sweep_sketch` | pulls a rectangular or round cross-section along a path of points as one exact body; a closed path makes a ring |
| `layerling_push_face` | pushes a flat face out or cuts a pocket into it, or several faces of one body at once (`targetFaces`), with an inset from the edge and a corner radius; the new part is a sketch body grouped with the body, or a free body of its own with `separate` |
| `layerling_paint` | paints parts of a body in colours of their own for printing in several colours (Paint): fill a face up to its sharp edges, a round patch, a brush stroke along a path, a level band at a height, a lasso drawn in a flat view, or fill small stray gaps; erase, clear; saved with the body and written to a 3MF as painted faces; replace one colour by another everywhere; smooth the borders between the colours, and mirror a stroke onto the other side of the body |
| `layerling_support_rib` | stands a thin support rib under the lower face of a part printed tilted on one edge, with bridges one layer high (Support rib) |
| `layerling_stencil_bridges` | holds the parts of a plate with text cut through that would fall out, with bridges grouped with the plate, as wide and high as set (Stencil bridges) |
| `layerling_mate_faces` | brings a face of one object against a face of another, face to face or flush, puts two round faces on one axis, or moves a point (or up to three point pairs) onto target points |
| `layerling_open_group` | opens a group so its parts can be changed one by one, also a group inside an open one |
| `layerling_close_group` | closes it again ("Done") or cancels |
| `layerling_add_to_group` | puts loose objects into a group without opening it |
| `layerling_take_out_of_group` | takes one part out of a group without opening it |
| `layerling_group_objects` | groups objects |
| `layerling_ungroup_objects` | dissolves groups |
| `layerling_boolean_cut` | cuts solids with holes |
| `layerling_intersect_objects` | keeps only what the objects have in common (Intersection) |
| `layerling_hull_objects` | wraps the objects in one convex body, as if shrink-wrapped (Hull) |
| `layerling_blend_objects` | lets the objects flow smoothly into each other, with a rounded fill between them (Blend) |
| `layerling_make_adapter` | makes an adapter between two bodies: a new body from the end of the one to the end of the other, solid or with a passage (Adapter) |
| `layerling_cookie_cutter` | makes a cookie cutter from the objects: a wall with a cutting edge and a rim round the mirrored outline (Cookie cutter); or an open cutter with a separate stamp plate and handle (`stamp: true`) |
| `layerling_flexi_joints` | cuts a flat body into links with joints printed in place that swing to the sides or fold up and down (Flexi joints) |
| `layerling_jigsaw_puzzle` | cuts a flat body of any outline into the pieces of a jigsaw puzzle, with its paint and raised parts, a tray and numbers on the back if wanted (Jigsaw puzzle) |
| `layerling_make_lid` | makes a lid for a body open at the top: pushed in, over the top or flat, with the fit you choose and magnets if you like (Lid) |
| `layerling_make_mold` | makes a mold or a die from a master: a two-part mold to cast in (also in four parts, poured through the seam, with a wick hole), a silicone pour box, a silicone skin mold with its shell, a core mold for a vessel, two cases to pour a mold's halves in, a plaster slip cast mold in pieces with printed cases to pour them in, an open mold, or a stamp and die for sheet; it answers with what to mix (Mold & die) |
| `layerling_bar_between_points` | makes a bar between two points, a cylinder with a diameter and a length by which it runs on past each point (Bar along a measurement) |
| `layerling_make_cable_channel` | runs a round channel for a cable through a body from an entry to an exit, finding the way itself with gentle bends (Cable channel) |
| `layerling_loft_sketches` | joins 2 to 12 sketch bodies into a loft, straight from each outline to the next or smooth through all (Loft sketches) |
| `layerling_separate_parts` | separates a shape into its loose parts, a sketch body into one body per outline |
| `layerling_split_objects` | cuts solids or holes in two with a plane |
| `layerling_list_edges` | lists the real CAD edges of an object |
| `layerling_apply_edge_treatment` | chamfers or fillets chosen edges |
| `layerling_change_edge_treatment` | gives a chamfer or fillet the body already has another size; the newer ones are laid again |
| `layerling_add_moulding` | lays a cornice, skirting board or frame along chosen edges, as a body of its own |
| `layerling_hollow_object` | hollows a body with an even wall |
| `layerling_cut_out` | cuts one or more solids out of another so they fit: the parts stay (`partId` or `partIds`), copies grown by the clearance are subtracted from the other body; with `keepBoth` (for one part) the part is a cutting shape and the body is cut in two pieces in place; `removeLoose` also removes loose pieces left inside a hollow cutter |
| `layerling_punch` | punches the outline of one solid, seen along x, y or z, straight through another or to `depth` mm; the punch stays and need not touch it; for straight-through cuts `removeLoose` removes loose cores left inside a hollow outline |
| `layerling_break_bricks` | breaks a wall with loose bricks where another body covers it, down to a ruin |
| `layerling_offset_object` | builds the clearance of a press fit: grows or shrinks a solid, or adds the grown copy as a hole, or moves only the sides |
| `layerling_list_faces` | lists the faces of an exact body |
| `layerling_delete_faces` | deletes faces and closes the gap |
| `layerling_array_objects` | multiplies in a row, in a grid or on a circle |
| `layerling_bundle_objects` | bundles objects like Ctrl+B: they move together, keep their colour and kind and go out separately in an export |
| `layerling_layer_text` | turns a text into a stack of layers for a multicolour print (letters, wider rims, a plate without holes) or builds a stack again, with a key ring hole, the corners per layer and a rounded or chamfered letter edge; with a name list, one tag per name; `flush` sinks the layers into the bottom one so that all colours end on one flat face (true, false or a depth of 0.2 to 5 mm) |
| `layerling_text_block` | makes a text block: a text becomes the first of several lines, each a text of its own under the one above, aligned left, centred or right, each line the same size or smaller |
| `layerling_layer_icon` | turns an SVG icon (the text of the file, or an extruded sketch body) into a layered icon tag for a multicolour print - the icon, wider rims, a plate without holes - or builds one again with a new width or layers; with a count it fills the plate with copies; `flush` sinks the layers into the bottom one so that all colours end on one flat face (true, false or a depth of 0.2 to 5 mm) |
| `layerling_create_qr_code` | makes a QR code from a text or web address, like {{ui:shape.qrCode}} in the shape library - the code alone, raised on a plate or engraved, with error correction, width, height, quiet zone and as a hole if asked; it warns when a module gets under 0.8 mm |
| `layerling_create_light_letters` | makes the parts of a glowing sign, like {{ui:shape.lightLetters}} in the shape library - from a text in any font, an SVG drawing or the outline of a body, with letter height, depth, cover, LED strip, cable openings, holes to hang it and a bar or plate; it says which letters are too narrow for the strip and from which height on it fits, and makes a sign anew when given its id; with `form` "channel" it makes open channels for an LED tube instead and lists the pieces to cut |
| `layerling_create_tool_insert` | makes a tray with pockets fitted to tools, like {{ui:shape.toolInsert}} in the shape library - from a photo of the tools on a sheet of paper (A4, Letter and other sizes, or the sheet's corners given) or from an SVG drawing, with the room round the tools, pocket depth, floor, grip recesses, and as a block for a box or drawer or as a Gridfinity bin |
| `layerling_create_sbc_board` | places an SBC board true to size, like {{ui:shape.sbcBoard}} in the shape library - 27 boards including Raspberry Pi, Pico, Arduino, ESP32 and BIGTREETECH Pi, with their holes and connectors, the clearance round the edge connectors, the position and as a hole to cut a case |
| `layerling_create_fan` | places a fan true to size, like {{ui:shape.fan}} in the shape library - 16 radial blowers and axial fans (such as the 5015 blower or 30 x 10 axial fan); its inlet, outlet and screw holes can reach out to cut through a wall |
| `layerling_create_stepper_motor` | places a stepper motor true to size, like {{ui:shape.stepperMotor}} in the shape library - NEMA 17 with a body 20, 34, 40, 48 or 60 mm long; its pilot, screw holes and connector can reach out to cut through a wall |
| `layerling_create_linear_rail` | places a linear rail true to size, like {{ui:shape.linearRail}} in the shape library - MGN9 or MGN12, 50 to 1500 mm long; as a hole it cuts its seat and its screw holes |
| `layerling_create_linear_carriage` | places the carriage of such a rail - MGN9C, MGN9H, MGN12C or MGN12H; with `rail` it sits on that rail and slides along it |
| `layerling_create_folding_handle` | places a folding carry handle, like {{ui:shape.foldingHandle}} in the shape library: printed in place with its lugs and pins, on a face or recessed in a tray of its own |
| `layerling_create_french_cleat` | places a French cleat, like {{ui:shape.frenchCleat}} in the shape library: a rail for the wall, one for the object, or both, with a slope and countersunk screw holes |
| `layerling_create_energy_chain` | places an energy chain, like {{ui:shape.energyChain}} in the shape library: its links in a spiral printed in one piece, 10 × 15 or 15 × 20, with end pieces and doors if wanted |
| `layerling_create_drawer_cabinet` | places a drawer cabinet, like {{ui:shape.drawerCabinet}} in the shape library: flat walls that slot together and a drawer that fits, or all of it put together to look at |
| `layerling_reference_image` | adds a reference image from a picture, as {{ui:import.referenceImage}} does, or moves, turns, calibrates (two points of the picture and their real distance), fades or locks one - a guide that is never exported or printed; `trace` turns its dark or light part into a sketch body standing on it; `paint` paints it onto the bodies it lies over |
| `layerling_measure_section` | measures on a cutting plane between two points that snap to the outline - wall thickness, gaps, fits |
| `layerling_show_overhangs` | switches the overhang hatching on or off, sets the angle and reports for each body the area that would need supports |
| `layerling_estimate_print` | estimates volume, weight and filament for the selection or the whole design: for a solid body, and as a rough guess with walls and infill like the export window |
| `layerling_check_clearance` | checks before printing which parts overlap, touch or come closer than a minimum gap (Check clearance), the separate parts of one object too, and how much room a closed lid has at the side |
| `layerling_fit_piece` | cuts the place where two parts go into each other out of both, as two small pieces to print first (Make fit piece) |
| `layerling_printer_play` | reads, sets or clears the printer's play ({{ui:workspace.printerPlay}} in the settings) and places the fit test that measures it |
| `layerling_brick_fit_test` | {{ui:library.section.bricks}}: {{ui:workspace.fitTestMake}} |
| `layerling_pipe_test_rings` | {{ui:shape.pipeFitting}}: {{ui:pipeFitting.testRings}} |
| `layerling_check_print` | checks before printing what would go wrong: walls too thin for the nozzle, floating parts, small contact with the plate, overhangs and open meshes (Print check) |
| `layerling_check_layers` | cuts the print into layers and lists what would go wrong layer by layer: overhangs, places without support, bridges, thin walls, small islands, a part in the plate (Print analysis) |
| `layerling_final_check` | the last step before the AI calls a design finished: runs the three checks (clearance, print, layers) on every visible object, compares the sizes you asked for, and lists what is wrong, what you have to decide and what was not checked |
| `layerling_split_bolt` | splits a screw or threaded rod lengthwise through its axis and lays both halves on their cut faces for printing, optionally with centring pins |
| `layerling_add_reference_points` | marks reference points - on the centre, corners or edge middles of objects, or at exact positions - that shapes snap to |
| `layerling_list_reference_points` | lists the reference points with their ids and positions |
| `layerling_remove_reference_points` | deletes reference points by id, or all of them |
| `layerling_add_guide_lines` | adds dashed construction guide lines parallel to edges of objects' top face (with an offset in mm) or between exact coordinates, that shapes snap to |
| `layerling_list_guide_lines` | lists the guide lines with their ids and endpoints |
| `layerling_remove_guide_lines` | deletes guide lines by id, or all of them |
| `layerling_list_notes` | reads the user's notes with their text, the body each is pinned to and whether it is a request for the AI |
| `layerling_wait_for_notes` | waits until you tick {{ui:note.forAi}} on a note, and hands the request over at once |
| `layerling_add_note` | puts a note on the model, pinned to an object or free on the plate |
| `layerling_update_note` | changes a note or answers it; an answer closes the request |
| `layerling_remove_notes` | deletes notes by id |
| `layerling_inspect_errors` | shows the last message and the last error, plus the messages and errors of the session |
| `layerling_wrap_around_cylinder` | wraps a body lying flat, an SVG or text for example, around a cylinder, outward or inward as an engraving; with `ids` several bodies together around one axis |
| `layerling_take_rotation_as_zero` | takes the current position of a turned mesh as zero: the body stays where it is, its angles are 0; a plain group is grouped again where it stands, its parts keep their measures; with `point` and `normal` of a flat face, aligns the frame to that face instead without moving the body (also at 0°) |
| `layerling_texture_surface` | lays a surface texture onto a body: grooves, knurling, honeycomb or bumps, for grip or for looks, and changes or removes it later |
| `layerling_simplify_mesh` | reduces the triangle count of an imported mesh, to a share in percent or to a number of triangles |
| `layerling_make_exact` | turns an imported mesh into an exact CAD body: planes, cylinders, cones, spheres and tori become real faces, so edges round cleanly and STEP carries them |
| `layerling_save_custom_shape` | keeps bodies as a custom shape, on the server or in the browser, to insert them into other designs |
| `layerling_new_design_from_selection` | creates a new design holding only the selected bodies (or `ids`), keeping the current view; optional `remove: true` removes the copied bodies from the open design in one undo step after saving |
| `layerling_list_custom_shapes` | lists the custom shapes on the server and in the browser |
| `layerling_insert_custom_shape` | inserts a custom shape into the open design, at a spot x/z if you like |
| `layerling_delete_custom_shape` | removes a custom shape; inserted bodies stay |
| `layerling_show_workplane` | hides and shows the plate with its grid, for a picture of the underside for example (only the view) |
| `layerling_focus_mode` | switches focus mode on and off: hides the title row and the footer for more room (only the editor's frame) |
| `layerling_view_mode` | switches the preview (bars and panels away, workplane kept) or the presentation (the model alone, full screen) on and off; saves one turn as a video or an animated GIF; gives the presentation a background of its own; shows a text beside the model; pulls the parts apart in an exploded view |
| `layerling_detail_level` | reads or sets the detail level of the editor or the sketch: how many aids are drawn round the model (only the view) |
| `layerling_set_section_view` | cuts the view open along a plane to look inside (only the view, nothing is cut apart) |
| `layerling_measurements` | shows or hides the measurements of the tape measure and lists them with their lengths, hides or shows the sizes around the selection like [[Q]], and types a length for one of them, which moves the body at its end like a click on its number |
| `layerling_measure_angle` | measures an angle like the protractor: at the corner of three points, between two flat faces, or of a line against the axes, and shows it in the view |
| `layerling_saved_view` | saves the current view under the key 7, 8, 9 or 0 and goes back to it, like Shift+key and the key (only the view); also sets the start view of new designs; with frame, zooms so the given objects, or all visible ones, fill the view, like F |
| `layerling_build_plates` | lists, adds, names, orders and removes the build plates, moves objects onto a plate and arranges them on the plates, like the plate bar |
| `layerling_clear_history` | deletes every undo step for good, as the History view's "Delete history" button does; needs `confirm: true` |
| `layerling_delete_history_steps` | deletes single states of the history for good, never the current one, as the bin beside a step in the History view's list does; needs `steps` and `confirm: true` |
| `layerling_list_backups` | lists the automatic backups (Earlier versions) of the open design, or with `all: true` of every design in this browser |
| `layerling_open_backup` | opens a backup by its `id` as a new design, never tied to the original file |
| `layerling_set_history_view` | looks back at an earlier state of the project, like the History view (the real design stays untouched; tools that change the design refuse with an error until it is closed) |
| `layerling_restore_from_history` | brings objects (also parts inside groups) back from an earlier state into the design as copies, as the History view's Bring into design does - one step that undo takes back |
| `layerling_export_section_svg` | returns the outlines on a cutting plane as an SVG at 1:1, from the same bodies as the export |
| `layerling_sketch_from_section` | makes a sketch from the outlines on a cutting plane, lying on the cut: opened in the editor to change, or built at once into a body of a given height |
| `layerling_sketch_from_face` | makes a sketch from the outline of one flat side of an object, holes included, lying on that side: opened in the editor to change, or built at once into a body of a given height |
| `layerling_sketch_from_outline` | makes a sketch from the outline of whole objects seen straight onto the current workplane, lying on it: opened in the editor to change, or built at once into a body of a given height |
| `layerling_export_drawing` | makes the workshop drawing of the "2D" export: three views at 1:1 on an ISO sheet with overall sizes and a table of the round bores, as SVG text or PDF |
| `layerling_export_mesh` | writes the file of the export window as STL, 3MF, OBJ, STEP, SVG (top view, footprint, visible edges or the current view as lines) or DXF for laser cutting, from the same bodies; to a path on this computer, or as base64; an existing file is only replaced with `overwrite` |
| `layerling_save_project` | saves the whole editable design as a .lyl file at a path on the computer where the MCP server runs, without a dialog; an existing file is only replaced with `overwrite`, it is written through a temporary file, and the target of Ctrl+S in the editor stays as it is |
| `layerling_open_project` | opens a saved .lyl file from a path on the computer where the MCP server runs as a new design, as when you open the file yourself; the new design is not tied to the file, so changes are written back with `layerling_save_project` to the same path with `overwrite` |
| `layerling_list_attachments` | lists the files attached to the design (name, type, size), as the Attachments panel shows them |
| `layerling_get_attachment` | reads one attached file, its bytes as base64, as Download in the panel does |
| `layerling_add_attachment` | attaches a file given as base64, with the panel's checks; a name already attached is only overwritten with `replace` |
| `layerling_rename_attachment` | gives an attached file another name; its content stays |
| `layerling_remove_attachment` | removes an attached file for good; needs `confirm: true` |
| `layerling_set_workplane` | puts the workplane on a side of a body or back on the base plate, and hides or shows it |
| `layerling_capture_image` | takes a picture of the view: front, top, side, diagonally from a corner and more |

That lets the AI check itself: it creates something, takes a picture, looks and improves.

## An example

You say: "Build me a round box 60 mm across, 40 mm high with a 2.5 mm wall, open at the top, plus a flat lid with 'Tea' written in an arc." The AI creates the cylinders, hollows one, puts the curved text on the lid and takes pictures at the end to see whether it fits.

> **Tip:** Give the AI concrete dimensions and tell it what the part is for ("holder for a 12 mm rod, fits a Bambu Lab A1"). Then it makes more sensible decisions. And watch it build: you can step in yourself at any time, because it is the same editor.
