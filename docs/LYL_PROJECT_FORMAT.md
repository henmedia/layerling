# layerling project files (`.lyl`)

`.lyl` is layerling's native, editable project format. It is an additional backup, transfer, and sharing mechanism; IndexedDB autosave remains the normal local persistence system, and STL, 3MF, OBJ, STEP, SVG, and DXF remain geometry exports.

## Architecture decision

layerling uses a packaged container (format option B). A `.lyl` file is a ZIP archive containing `project.json` and deduplicated files below `assets/`.

This was selected over pure JSON because imported STL/STEP data and exact B-Rep can be large, Base64 would add size and parsing overhead, and an archive lets layerling validate and hash each asset independently. The editable model is still JSON and can be inspected by opening `project.json` from the package.

## Version 2 layout

```text
project.lyl
├── project.json
├── thumbnail.png        Picture of the design, as its card shows it (optional)
└── assets/
    ├── source/          Original imported STL, OBJ, 3MF, SVG, or STEP files
    ├── derived-mesh/    Exact caches for baked operations or legacy imports
    ├── brep/            Exact STEP/B-Rep payloads
    ├── display-edges/   Deduplicated display-edge polylines of CAD objects
    └── image/           Deduplicated sketch/reference images
```

`project.json` contains these top-level sections:

- `schema`, `formatVersion`, `minimumReaderVersion`, `createdWithVersion`, and `sceneStateId`
- `metadata`: project name, source project ID, units, timestamps, and the design's description from the start page when it has one (`description`, optional; older readers pass over it)
- `assets`: path, type, byte length, SHA-256, source format, and media type
- `fonts`: embedded custom font glyph subsets (up to 64 fonts, optional; see below)
- `states`: explicit root node IDs, editable object graphs, and per-state notes (`notes`, optional) for the active scene and undo/redo states. Entries in `notes` may carry `kind: "point"` for a reference point at `(x, y, z)`, or `kind: "line"` with a second endpoint (`x2`, `y2`, `z2`) for a guide line (Discussion #128); both have no text or anchor, travel with the undo history and state fingerprint, and older readers pass over the unknown fields safely.
- `nodePool` (version 7 only): the different object nodes of all states, each once (see below)
- `history`: ordered state references, selection and workplane (`workplane`, optional) per state, the time each state was recorded (`recordedAt`, ISO 8601, optional - older packages carry none), for a step that changed the build plates or their layout together with the bodies the plate state before and after it (`plates: { before, after, layoutBefore?, layoutAfter? }`, optional - a step without it leaves the plates, as in older packages), and current undo/redo index
- `sketches`: sketch/extrusion indexes
- `features`: supported group, subtraction, intersection, mirror, sketch-extrusion, sketch-revolve, sketch-sweep, fillet, chamfer, chamfillet, shell, offset, and delete-face operations used by the active project
- `groups`: explicit parent/member references and operation type
- `workplanes`: base and selected offset workplanes
- `exactCad`: objects with exact B-Rep or imported STEP sources
- `editor`: workspace dimensions, units, snap grid, selected workplane elevation, active placement workplanes (`placementWorkplane`, `sketchPlacementWorkplane`), drawing metadata (`drawingInfo`), the text shown in the presentation (`presentationText`: `on`, `text`, `color`, `box` - a colour or `""` for none -, `corner`), framing squares (`cornerRulers`), and optional view/measurement state (see below)

`thumbnail.png` is a PNG of the design as the card on the start page shows it, all its bodies framed from the side the view looked from, at most 512 × 320 pixels. It is there for other programs, a file manager or a library of models, to show the design without building it; layerling writes it when it saves or downloads a design, or puts one on the server, and does not read it. It is not listed in `project.json` and has no hash there. A file written by an older version, through an AI agent while the view has no size, or from the start page's backup has none.

Object nodes keep stable layerling object IDs. Groups refer to child node IDs instead of array positions. Fillet/chamfer history refers to explicit “before” nodes. Feature dependencies are explicit and checked for cycles.

Large object data lives in `assets/` and is referenced by content hash, never repeated per state. Imported and baked meshes use `importedMesh.meshAssetId` (`LYLMSH1` little-endian binary), exact CAD uses `cadBrepAssetId`, and the display edges of a CAD object use `cadDisplayEdgesAssetId` (`LYLEDG1` little-endian binary: an 8-byte magic, the edge count, the total coordinate count, one 32-bit length per edge, then the coordinates as doubles). Undo states that share an object therefore share one stored copy of its geometry, which keeps autosave proportional to what actually changed rather than to the whole history.

## Version 3: attachments

A design can carry files - its instructions, a parts list - which are saved with it (#820). They are the only addition of version 3, and they are written **only for a design that has some**: such a design is a `formatVersion` 3 package with `minimumReaderVersion` 3, and every other design is written as version 2, byte for byte as before. A layerling that knows version 2 only refuses a version 3 package with its usual "requires a newer layerling" message, instead of opening it and dropping the files at its next save.

```text
project.lyl
├── project.json          "attachments": [ { "id", "fileName", "assetId" }, ... ]
└── assets/
    └── attachment/       The files themselves: <sha256>.md or <sha256>.txt
```

- Each file is an asset of the kind `attachment`, so it is checked like every other asset: safe path, size, and SHA-256 against its record. Bytes that are the same are stored once, however many names they have.
- The list `attachments` in `project.json` holds the name each file goes by (`fileName`) and the asset that holds its bytes (`assetId`). Its `id` is what the file is known by inside the design; it stays the same when the file is replaced or renamed in the editor. The list keeps the order the files are shown in.
- What may be attached is one table in the code (`ATTACHMENT_TYPES` in `lib/projectAttachments.ts`): `.md` (`text/markdown`) and `.txt` (`text/plain`), both UTF-8 text without NUL bytes. A file is checked by its content, not only by its name, on the way in and on the way out. A package that holds anything else under `attachment` is refused.
- Limits: 2 MB a file, 16 files and 8 MB together (version 4 raises them, see below); a name has at most 120 characters, no folder and no control characters, and no two names are the same without regard to case. A package that breaks one of them is refused.
- A list in a package of version 2 or older is refused: the list belongs to version 3.
- Attachments are not part of the undo history: they belong to the design, not to one of its states. A file added or removed is saved like any change to the design, in the browser and, for a design in a shared folder, on the server.
- They are not carried by custom shapes or by "Insert into this design", and the bug report does not contain them.

## Version 4: pictures and PDF attachments

Version 4 adds more types of attachment and larger limits for them, and nothing else (#820): pictures, `.png` (`image/png`), `.jpg` or `.jpeg` (`image/jpeg`) and `.webp` (`image/webp`), and `.pdf` (`application/pdf`). The layout is the layout of version 3; the files are stored under `assets/attachment/` as `<sha256>.png`, `.jpg`, `.webp` or `.pdf`.

- Version 4 is written **only for a design that needs it**: one that has one of these files, or more attachments than version 3 allowed (more than 16 files or 8 MB together). Such a design is a `formatVersion` 4 package with `minimumReaderVersion` 4. A design whose attachments are all text and within those limits is still written as version 3, and a design without attachments as version 2. Each row of `ATTACHMENT_TYPES` says which version first carries it (`formatVersion`), and the package takes the newest version its files need.
- The reason is the same as for version 3: a layerling that knows version 3 refuses an attachment type it does not know, and a list over its limits, so it must be told with its usual "requires a newer layerling" message instead of failing on the file.
- A version 3 package that holds a picture or a PDF, or more files or bytes than version 3 allowed, is refused.
- A file is checked by its first bytes, which every file of its type starts with: PNG by its eight-byte signature, JPEG by `FF D8 FF`, WebP by `RIFF` and, from byte 8, `WEBP`, PDF by `%PDF-`. A file with another type's name, or a text file renamed to `.png`, is refused on the way in and on the way out.
- SVG is not a type that may be attached: it is a document that can carry scripts and links to other servers. GIF, BMP and HEIC are not either.
- Each type has its own size limit: 16 MB for a picture and 32 MB for a PDF, while `.md` and `.txt` keep their 2 MB. A design holds up to 32 files and 64 MB together.
- Pictures and PDF files are compressed already, so they are stored in the ZIP as they are (method 0, `compressed` in the type table); text is deflated as before. A reader takes either method.


## Version 5: one's own height pictures as files

A surface texture or a vase can take its relief from a picture of one's own. The settings keep it as its size and the Base64 text of its grey values (`imageOwn` of a surface texture and of each of its layers, `patternImage` of a vase), up to 350 KB of text. Up to version 4 that text stood in `project.json` wherever the settings stand: on the body, on the history step of its texture, in each layer, and all of that again in every undo state - 70 MB for a hundred states of one textured body, past the limit of `project.json`.

- In a version 5 package the text is a file under `assets/image/<sha256>.lylpicture` (media type `application/vnd.layerling.setting-picture`, asset kind `image`), stored once however many settings hold it. The setting keeps everything but `data` and names the file with `dataAssetId` instead. This goes for `imageOwn` and `patternImage` anywhere in a node's `definition` and in the `feature` of its `edgeTreatmentHistory` entries. A text shorter than 2048 characters stays inline.
- Version 5 is written **only for a design that has such a picture**: it is a `formatVersion` 5 package with `minimumReaderVersion` 5, and every other design is written as before. A layerling that reads version 4 refuses it with its usual "requires a newer layerling" message instead of opening the settings without their picture.
- A reader puts the file's text back as `data`. A `dataAssetId` that names no such asset refuses the package. Packages of version 4 and below with the text inline are read as written.

## Version 6: the paint of finely painted bodies in files

The paint on a body is a list of strokes (`paint` in a node's `definition`, at most 1000: 500 laid by hand, and those a step makes from the colours of the parts beside them). A model imported in colours has one stroke for each colour, with a list of the triangles it covers - some megabytes of text for a million triangles - and up to version 5 all of it stood in `project.json` in every undo state again, and was packed again at every save.

- In a version 6 package strokes that follow each other share a file under `assets/paint/<sha256>.lylpaint` (JSON, the list of the strokes; media type `application/vnd.layerling.paint-strokes`, asset kind `paint`), stored once however many states and bodies hold them. In `paint` the entry `{ "strokesAssetId": "..." }` stands for the strokes of that file, in their order; other entries are strokes as before. A file is full from 32,768 characters on, divided from the first stroke, so a stroke painted on top leaves the full files as they are; the strokes left over at the end stay inline. Past 1,000 such files the rest stays inline too.
- Version 6 is written **only for a design with much paint**: 2 MB of it or more in all undo states together. It is a `formatVersion` 6 package with `minimumReaderVersion` 6; every other design is written as before, and so is one passed on with its current state only when that state alone has less. A layerling that reads version 5 refuses the package with its usual "requires a newer layerling" message.
- A reader puts the strokes back in their place. An entry that names no such asset, a file that is not a list of strokes, or such an entry in a package of version 5 or below refuses the package. Packages of version 5 and below with all paint inline are read as written, whatever their size.

## What is preserved

- All current native shape kinds and their editable parameters (including `bearing` with `bearingBore`, `bearingOuterDiameter`, `bearingWidth`, `bearingClearance`, and `bearingRidgeDepth`, and `egg` with `eggParts`, `eggWidth`, `eggHeight`, `eggWidest`, `eggBase`, `eggHole`, `eggWall`, `eggPointedCeiling` (default `true`, tapers the inside ceiling of hollow halves/shells for support-free 3D printing), `eggGap`, `eggNeck`, `eggPitch`, `eggBead` (absent in eggs made before it existed, which keep their 0.25 mm), `eggOpenWall`, `eggOpenWallCell`, `eggOpenWallWeb`, `eggOpenWallSeed`, `eggOpenWallSupportFree` (open Voronoi wall on hollow halves and broken shells; off when absent), `eggV2` (`true` on new eggs, whose halves and shells have a 45 degree ceiling and steeper cell tops; absent in eggs made before it existed, which keep their body), `eggTeeth`, `eggToothHeight`, `eggCrackAt`, `eggCrackWidth`, and `eggCrackDepth`)
- Position, rotation, dimensions, mirrors, colour, solid/hole role, visibility, and lock state
- A body's own pivot point for turning (Discussion #140), `rotationPivot` in its definition: three numbers, the point as fractions of the body's own size from its middle, along its own width, height and depth, so it moves, turns and scales with the body. It is left out when the body has none, is part of the undo history, and a value that is not three numbers is passed over: the body then has no pivot
- Nested groups, boolean operands, subtraction results, and intersection metadata
- Sketch points, lines, Bezier/smooth handles, disjoint profiles, reference images, and extrusion depth
- Imported STL, OBJ, 3MF, SVG, and STEP sources, stored once and reused by instances
- Exact imported STEP data, current exact CAD B-Rep, display edges, chamfer/fillet settings, and reversible edge-treatment history
- Attachments, the files kept with the design (version 3), in the order they are listed, with their names and their exact bytes
- Custom fonts used by texts, tag backs, the texts of surface textures and Gridfinity bins' letters, embedded in `project.json` (at most 64 fonts) as a subset of the characters they use and of A to Z and a to z, on which their letters are sized and spaced, so the file opens with its lettering on another computer; 1.145.0 does not open a design with a bin in such a font
- Undo and redo states according to the export choice: Unlimited, 100, 50, or 30 recent actions, the custom limit set in the workspace settings, or None (the current state only, for sharing a file without its steps). Unlimited means every state still retained by the editor, including available redo states.
- Workspace units, grid/snap settings, dimensions, and active offset workplane

Native primitives are regenerated from definitions and do not receive mesh assets. Source-backed STL, SVG, and STEP objects are regenerated from their original asset. Derived mesh assets are written only when the current editor has genuinely baked geometry (for example a boolean or edge treatment), or when an older local project no longer has its original imported source.

## Version 7: one list of nodes for all states

A state used to hold every object node of the design again. 28 history steps of a design of 800 parts were 45 MB of `project.json`, although only 850 of its 23,000 nodes were different, and all of it was packed again at every save (Discussion #3224).

- In a version 7 package `nodePool` lists the different nodes once. Their `nodeId`, `groupedShapeNodeIds` and `edgeTreatmentHistory[].beforeNodeId` begin with `/object/...`, without the state they belong to.
- `states[].nodes` is a list of numbers into `nodePool`, and `states[].rootNodeIds` are written without the state as well. A reader puts the state's id in front of them and then has the same state as in an older package.
- Version 7 is written **only for a long history of a large design**: more than one state and more than 8 MB of states in all. It is a `formatVersion` 7 package with `minimumReaderVersion` 7; every other design, and one passed on with its current state only, is written as before. A layerling that reads version 6 refuses the package with its usual "requires a newer layerling" message.
- All states of such a package together may list at most 150,000 nodes, and those listings may come to at most 9,600,000 fields (the fields of a node, of its `definition` and of its `edgeTreatmentHistory` entries), since each is restored on opening. A history past that is written as before, with its nodes in every state, when it fits the 64 MB of `project.json` so; otherwise it is saved with fewer steps.

## Opening safely

The reader accepts up to 500 nested objects and arrays in `project.json` or a legacy JSON project. The root counts as level one. The check covers the entire document even when opening only the current state. Groups in the current format refer to other nodes by ID, so nesting groups does not add JSON levels.

layerling inspects ZIP metadata before expansion and validates the entire project before changing local state. It rejects unsafe paths, encrypted or unsupported compression, excessive expansion, malformed shapes/sketches, duplicate IDs, missing assets, hash mismatches, invalid transforms, unknown shape or operation types, cyclic groups/features, and unsupported versions.

Opening a valid project file creates a new local project. It does not overwrite the project that is currently open. The imported project is then saved through the existing dashboard, thumbnail, IndexedDB, history, and editor lifecycle.

The attachments are checked as well: every attachment asset must be of an allowed type and be what its type says (UTF-8 text for `.md` and `.txt`, the right first bytes for a picture or a PDF), carried by the package's version, the list must refer only to attachment assets and keep to its limits, and its names must be usable and different. Current safety limits are 512 MB compressed, 1 GB expanded, 256 MB per asset, 64 MB for `project.json`, 4,096 archive entries, 100,000 object nodes per state, 150,000 node entries in all states of a version 7 package, and 5,001 distinct states. The live editor retains at most 5,000 history entries, and packing trims stored history steps when needed to stay within the 64 MB `project.json` limit, so Unlimited means all history currently available inside those safety limits.

## Files from before the rename

The format used to be called `.skf`, with `com.sketchforge.project` as its schema
identifier and `SKFMSH1` / `SKFEDG1` as the headers of its embedded mesh and edge
assets. Those files are still opened, whatever their format version. Nothing is
written under the old names any more: a project opened from an `.skf` is saved as
a `.lyl` with the current identifier, so the old file stays where it is and the
new one appears beside it. The same holds in a shared project folder - an `.skf`
there stays listed, downloadable, and deletable under its own name, and saving it
back writes a `.lyl`.

## Compatibility and migrations

A design is written as version 2, as version 3 when it has text attachments, as version 4 when it has a picture or a PDF attached, as version 5 when a surface texture or a vase in it has a picture of one's own, as version 6 when it has much paint, or as version 7 when it is large and has a long history (see above); the newest version this layerling reads is 7. Readers refuse a higher `formatVersion` or `minimumReaderVersion` instead of partially loading it. Version 2 moves display edges out of every state into deduplicated `display-edges` assets; version 1 packages are still opened, and their inline `definition.cadDisplayEdges` is read as written. The importer also contains an explicit migration for the documented version 0 pure-JSON prototype and preserves its object IDs and valid history. An installation that only knows version 1 refuses a version 2 package, so a project shared with an older installation has to be exported from that older installation. In the same way an installation that knows version 2 only refuses a version 3 package: a design with attachments has to be opened in a current layerling, and its attachments removed, before an older one can open it. Likewise a layerling that knows version 3 only refuses a version 4 package, until its pictures and PDF files are removed.

Future schema changes should add a version-to-version migration, run validation after every migration, and never mutate the user's original file.

## Current limitations

- Projects created before source-asset tracking cannot recover the exact original STL/SVG file. Their existing normalized editable mesh is preserved as a deduplicated legacy cache and is identified by the absence of a source asset.
- layerling currently bakes the displayed result of booleans and edge treatments. `.lyl` preserves the operands, group hierarchy, feature metadata, reversible history, exact B-Rep where available, and a derived-result cache; it does not add a new live parametric feature editor that the application does not yet have.
- The current workplane system stores a base plane plus numeric offset. It does not expose persistent associative face-workplane references, so `.lyl` cannot preserve an association that the editor itself does not model.
- Geometric sketch constraints and dimensions are not yet part of layerling's sketch data model. Existing points, segments, curve handles, profiles, and extrusion depth are preserved exactly.
- The camera is stored as optional editor state, `editor.view` (#220): `orthographic`, `position`, `target`, `up` and `zoom`. It is not part of the undo history; a reader that does not know it passes over it, and a file without it opens in the standard view.
- OBJ and 3MF are import formats as well as export formats; their source files are kept like STL ones and the bodies are rebuilt from them on load.
- The named selections (Discussion #1472) are stored as optional editor state, `editor.selectionSets`: an array of at most 50 entries, each with a `name` (unique, up to 60 characters) and `ids`, the ids of the objects that belong to it. An id may name an object that is not in the scene. It is left out when there is none, is not part of the undo history, and a reader that does not know it passes over it.
- The views saved under the keys 7, 8, 9 and 0 are stored as optional editor state too, `editor.savedViews`: an array of four entries in that order, each a view like `editor.view` or `null` for an empty slot. It is left out when no slot holds a view, is not part of the undo history, and a reader that does not know it passes over it.
- The measurements of the tape measure are stored as optional editor state, `editor.tapeMeasurements` (#881): `points` (each with `id`, a world position `x`, `y`, `z` and, for a point fixed to a body, an `attachment` with the body's `shapeId` and a `normalized` place measured against its box) and `segments` (each `id`, `startId`, `endId` and, for a measured edge, an `edge`), plus `hidden: true` when the measurements are kept but not shown. It is left out when there is no measurement, is not part of the undo history, and a reader that does not know it passes over it; the format version stays as it is. A point whose body is gone, or whose edge no longer fits the body, is dropped when the design is opened.
