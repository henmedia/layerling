import { hollowGridSettings } from "@/lib/hollowGridLimits";
import { shownVersion } from "@/lib/shownVersion.mjs";
import { getLanguage, isInterfaceSentence, numberLocale, shownNumber, t } from "@/lib/i18n";
import { formatCurrentLengthWithUnit } from "@/lib/measurementUnits";
import type { MessageKey } from "@/lib/messages.en";
import { isProgramLoadError, isProgramLoadErrorMessage } from "@/lib/programLoadError";

/*
 * Many errors are thrown deep in a worker or a library as plain English text
 * and reach the screen as they are. Every message a person can see has to be
 * in their language, so the known ones are matched here and shown from the
 * message tables. A technical text that is not known yet still gets a
 * sentence in the person's language around it, instead of standing alone.
 */

function denseTriangleCounts(match: RegExpMatchArray) {
  const format = new Intl.NumberFormat(numberLocale());
  return { triangles: format.format(Number(match[1])), limit: format.format(Number(match[2])) };
}

type ErrorRule = {
  pattern: RegExp;
  key: MessageKey;
  values?: (match: RegExpMatchArray) => Record<string, string | number>;
};

export const ERROR_RULES: ErrorRule[] = [
  // A design from a newer layerling with something this one does not know yet (lylProject.ts).
  { pattern: /^This design was saved with layerling ([\d.]+), newer than this layerling ([\d.]+)/, key: "error.newerDesign", values: (m) => ({ saved: shownVersion(m[1]), current: shownVersion(m[2]) }) },
  // A .lyl file that cannot be opened (lylProject.ts): saved by a newer layerling, something else altogether, or cut short.
  { pattern: /^This project is nested too deeply$/, key: "error.lylTooDeep" },
  { pattern: /requires a newer layerling/, key: "error.lylNewer" },
  { pattern: /^This file is not a layerling project$|^\.lyl file is not a valid package$|^\.lyl package is missing project\.json$/, key: "error.lylForeign" },
  { pattern: /^\.lyl file is empty$|^\.lyl package (is missing its ZIP directory$|directory (is|entry is) (truncated|malformed)$)|^(project\.json|Legacy JSON project) is malformed$|^project\.json has an invalid |^Could not expand \.lyl package:|^'[^']+' (is damaged|holds more than its directory says)$|failed its integrity check$|^State '[^']+' references a missing node$|^Duplicate (?:asset|state|feature|attachment) ID\b|^Project has too many stored objects for the project format$|^Imported mesh contains an invalid |^A (?:derived mesh|display edge) (?:asset )?(?:has an invalid|exceeds the supported|is truncated or malformed|contains an invalid|is missing)/, key: "error.lylDamaged" },
  // Saving a design in the browser (page.tsx): too big for the project file, or no room left
  { pattern: /exceeds the (?:64 MB|512 MB|1 GB) project file limit|too many stored assets for the project format|too many undo states for the project format/i, key: "error.projectTooLarge" },
  // One mesh, one body's edges or one stored file too big for the format: the history is not what is in the way.
  { pattern: /(Imported mesh|Display edges) (is|are) too large for a layerling project file|exceeds the per-asset size limit/i, key: "error.projectPartTooLarge" },
  { pattern: /quota/i, key: "error.storageFull" },
  // Drawing export (drawingExport.ts, drawingProjection.ts)
  { pattern: /more than 200 circular holes/i, key: "error.drawingTooManyHoles" },
  { pattern: /drawing exceeds 5,080 mm/i, key: "error.drawingTooLarge" },
  {
    pattern: /Drawing views support up to ([\d,]+) triangles; these views have ([\d,]+)/i,
    key: "error.drawingTooManyTriangles",
    values: (m) => {
      const format = new Intl.NumberFormat(numberLocale());
      return { limit: format.format(Number(m[1].replace(/,/g, ""))), count: format.format(Number(m[2].replace(/,/g, ""))) };
    },
  },
  { pattern: /view has too many drawing edges/i, key: "error.drawingTooManyEdges" },
  // SVG of the current view (svgExport.ts): nothing of the chosen objects can be seen.
  { pattern: /SVG view contains no visible edges/i, key: "error.svgViewEmpty" },
  { pattern: /view has no solid geometry/i, key: "error.drawingNoGeometry" },
  // History view (also the answers the AI bridge gives while it is open)
  { pattern: /The history view is open/i, key: "error.historyViewOpen" },
  { pattern: /no earlier state to look at/i, key: "error.noEarlierState" },
  { pattern: /Finish the current action before opening the history view/i, key: "error.finishBeforeHistory" },
  // CAD kernel: stored and rebuilt bodies
  { pattern: /could not be restored as a valid solid|Stored B-Rep data is truncated or incomplete/i, key: "error.storedBodyRestore" },
  { pattern: /The exact (profile body|thread body|spring body|gear body|Hirth joint|Gridfinity body|screw boss|snap-fit|latch|rib|pipe clamp|grating platform|lattice tower|panel scale|lithophane stand|tyre|rim|entry stairs|caged ladder|picture frame|pattern plate|wall hook(?:, slot back, slot peg or snap peg)?|building part|building brick|egg|braille|energy chain piece|shaped cylinder|turning knob|shelf connector|pipe fitting|marble track) (is not|does not)|The pulley body is not a valid solid|The imported STEP body does not match/i, key: "error.exactBodyInvalid" },
  // No exact body, and the mesh too dense to stand in for it (cadModifier.worker.ts).
  // Not "change the measures and try again" alone: the mesh that would stand in is too fine (champierre, review of PR #37).
  { pattern: /could not be (re)?built as an exact( CAD)? body, and its mesh is too dense|could not be restored for edge treatment, and its mesh is too dense/i, key: "error.meshTooDenseForEdges" },
  { pattern: /The (thread|gear|ring gear|rack|spring) body is not a valid solid|The (Hirth joint|Gridfinity body) is not a valid solid/i, key: "error.solidNotValid" },
  // Enclosure parts (enclosureSolid.ts): screw boss, snap-fit and rib.
  { pattern: /The rounded ends of the box frame are not valid|The bore's (flat lies|splines lie) outside it|The bore's keyway does not leave it|The splined (or keyed )?bore did not close into a valid solid|The bore came out as \d+ solids/i, key: "error.solidNotValid" },
  { pattern: /The (grating platform|lattice tower|entry stairs|caged ladder|picture frame|pattern plate|wall hook|snap peg|building part) (has no pieces|came out as no solid|is not a valid solid)/i, key: "error.solidNotValid" },
  // Building bricks (brickSolid.ts) and the Wall-System slot back and slot peg (skadisSolid.ts)
  { pattern: /The braille (text has no dots and no plate|(dots|plate) came out as no solid)/i, key: "error.solidNotValid" },
  { pattern: /The (brick|gear) (has no outline|came out as no solid)|The slot back's slot is not a valid solid|The slot (back(?:'s slot)?|peg) came out as \d+ solids|The [\w' -]{1,40} came out as \d+ solids or is not valid/i, key: "error.solidNotValid" },
  { pattern: /The (screw boss|snap-fit|latch|rib|pipe clamp|wall hook, slot back, slot peg or snap peg|building brick|egg|braille|shaped cylinder|turning knob|shelf connector|pipe fitting[\w' -]{0,40}|marble track|panel scale|lithophane stand|tyre|rim) is not a valid solid|The tyre (sewed into \d+ shells|came out as \d+ solids|has a ring with no skin under it)|Two rings of the tyre stand on the same place|A block of the tyre's tread could not be sloped|The blocks of the tyre's tread could not be joined to it|The rim came out as \d+ solids|The panel scale (has no height|has no solids|arc could not be joined)|The (lattice tower|lithophane stand) came out as \d+ solids|The marble track (sewed into \d+ shells|came out as \d+ solids)|The (screw boss|rib|gusset|pipe clamp|latch|shelf connector|pipe fitting)[\w' -]{0,40} came out (?:as \d+ solids|with \d+ (?:collar|joint) faces)|The snap-fit has neither hook nor catch/i, key: "error.solidNotValid" },
  // Energy chain exact pieces (energyChainSolid.ts)
  { pattern: /An energy chain layer has no height/i, key: "error.primitiveDimensions" },
  { pattern: /The egg's [\w' -]{1,40} (came out as \d+ (?:shells|solids)|has no single cone for its thread|is not a valid solid)|The egg's open wall has too many cells for an exact CAD body|A half of the egg is not a valid solid/i, key: "error.solidNotValid" },
  { pattern: /The energy chain piece (came out as \d+ solids|is not a valid solid)/i, key: "error.solidNotValid" },
  { pattern: /The (thread|gear|ring gear|spring|Hirth joint)'s .* (came out as|sewed into|did not close|did not sweep)/i, key: "error.solidNotValid" },
  { pattern: /The (thread|gear|rack|spring|Hirth joint|pulley)'s measures are out of range|The worm wheel's throat measures are out of range|The ring gear's rim does not reach round its teeth/i, key: "error.measuresOutOfRange" },
  { pattern: /(gear|rack|Hirth joint)( with its bore)? came out as|The throated worm wheel came out as|The pulley body with its shaft bore is not a valid solid|The bored thread body is not a valid solid|The pulley [\w -]{1,40} came out as/i, key: "error.solidNotValid" },
  // Measures a profile cannot be built from (cadProfileSolid.ts): an outline, a loft, a sweep path or a polyhedron that does not hold together.
  { pattern: /The profile (has no height|has no outline|outline (is incomplete|has an invalid|has a zero-length|is not closed))|A profile arc does not meet|The loft's (point is not a number|top does not match|(bottom|top) lip is not valid)|A section of the loft does not match|A loft to a point (needs|cannot)|The sweep has no centre line|A sweep (piece|bend)|A (?:straight|revolved|faced) sweep piece has (?:no length|an invalid (?:outer profile|face))|The polyhedron needs at least four faces|A polyhedron face (needs at least three corners|has an invalid corner)/i, key: "error.primitiveDimensions" },
  { pattern: /(loft|sweep|swept|tapered)[\w' ]{0,40} did not (become|close|make)|moved outlines are not a valid face|The moved surfaces do not close|(elliptical arc|half ellipse) differently than expected|The profile did not become one solid|^sweep:invalid|letter could not be widened|moved curve of the widened text|widened text(?:'s curves did not keep| (has no letters|is not a valid solid|does not keep))/i, key: "error.solidNotValid" },
  { pattern: /Gridfinity [\w' ]+ came out as|Gridfinity bin's [\w ]+ could not be (cut|joined)/i, key: "error.solidNotValid" },
  { pattern: /thread's \w+ has no tiers|tapered thread narrows to its axis/i, key: "error.measuresOutOfRange" },
  { pattern: /The lid cannot be built as an exact body/i, key: "lid.error.kernelUnknown" },
  { pattern: /Drawing source contains/i, key: "error.drawingNoGeometry" },
  // Profiles turned, swept, lofted, trimmed or with rounded or chamfered ends (cadProfileSolid.ts), lofts and polyhedra.
  { pattern: /profile solid (is not valid|is inside out|are not valid|does not keep)|A loft through its sections did not become one solid|A profile layer (did not become one solid|has invalid bounds or no outline)|Profile layers require an extrusion|The layered profile did not become one solid|The polyhedron faces did not (close into one shell|make a valid solid)/i, key: "error.solidNotValid" },
  // A slotted hole's straight section and a sloped profile's rounded rims (cadProfileSolid.ts).
  { pattern: /A slotted hole's section has no width/i, key: "error.measuresOutOfRange" },
  { pattern: /A slotted hole needs one section of straight lines|The slotted hole (did not become one solid|is not a valid solid)|The sloped profile solid has no edges to round/i, key: "error.solidNotValid" },
  // A flared shape's foot or top flare (cadFlare.ts).
  { pattern: /The flared body (.* is not one solid|has no wall at its end to round|is not valid)/i, key: "error.solidNotValid" },
  { pattern: /thread's chamfer reaches its axis/i, key: "error.threadChamferAxis" },
  { pattern: /gear's centre hole reaches its teeth/i, key: "error.gearHoleTeeth" },
  { pattern: /crescent horn rounding does not fit/i, key: "error.crescentRounding" },
  { pattern: /glyph uses a curve the exact outline does not know/i, key: "error.glyphCurve" },
  { pattern: /selected primitive has invalid dimensions/i, key: "error.primitiveDimensions" },
  { pattern: /could not be prepared as a valid CAD solid/i, key: "error.primitiveNotSolid" },
  { pattern: /selected object has no mesh data|The body has no usable triangles/i, key: "error.noMeshData" },
  { pattern: /selected object has no closed faces/i, key: "error.noClosedFaces" },
  { pattern: /^Not ?manifold$/i, key: "error.meshOpen" },
  { pattern: /open or non-manifold\. Repair/i, key: "error.meshOpen" },
  { pattern: /grouped solid could not be repaired/i, key: "error.groupRepair" },
  { pattern: /contains no closed solid components/i, key: "error.noSolidComponents" },
  { pattern: /could not be mapped to its solid component/i, key: "error.edgeNotMapped" },
  { pattern: /Prepare an object before previewing/i, key: "error.prepareFirst" },
  { pattern: /isValid is not a function/i, key: "edge.errorKernelFailed" },
  { pattern: /CAD kernel needs WebAssembly SIMD/i, key: "error.kernelNeedsSimd" },
  // The browser has no room left for a step on a very large design: the allocation of a big buffer fails (#383).
  { pattern: /Array buffer allocation failed|Invalid array length|Invalid typed array length|Out of memory|Cannot allocate memory|allocation failed|Failed to allocate/i, key: "error.outOfMemory" },
  { pattern: /does not leave a closed solid/i, key: "edge.errorNoSolidResult" },
  // As the edge panel says them (cadModifierUserErrorMessage), also where the AI bridge passes them on.
  { pattern: /The time ran out before the round faces of this mesh were found/i, key: "edge.errorMeshTimeUp", values: () => ({ command: t("contextMenu.makeExact") }) },
  { pattern: /creates invalid or overlapping edge geometry/i, key: "edge.errorOverlappingGeometry" },
  { pattern: /The kernel lost part of the body at this size/i, key: "edge.errorLostFaces" },
  { pattern: /A hole of the group could not be cut cleanly/i, key: "edge.errorHoleCut" },
  { pattern: /The parts of the group could not be joined cleanly/i, key: "edge.errorPartLost" },
  { pattern: /The group has no solid body to modify/i, key: "edge.errorNoSolidBody" },
  { pattern: /Edge preparation timed out/i, key: "edge.errorPrepareTimeout" },
  { pattern: /The edge preview timed out/i, key: "edge.errorPreviewTimeout" },
  { pattern: /Select at least one highlighted edge/i, key: "edge.selectAtLeastOne" },
  { pattern: /A variable radius works on one edge at a time/i, key: "edge.variableOneEdge" },
  { pattern: /A concave fillet works on straight edges only/i, key: "edge.concaveStraightOnly" },
  { pattern: /The CAD worker was restarted; try again/i, key: "edge.errorWorkerRestarted" },
  { pattern: /Timed out waiting for the CAD worker/i, key: "status.computeTimedOut" },
  { pattern: /The CAD worker could not start|The CAD worker was closed|The CAD worker is not ready|The CAD worker rejected the request|CAD worker could not start/i, key: "edge.errorWorkerFailed" },
  { pattern: /The surface texture took too long/i, key: "status.computeTimedOut" },
  { pattern: /Compressing the design timed out/i, key: "status.computeTimedOut" },
  { pattern: /The surface texture worker stopped/i, key: "edge.errorWorkerRestarted" },
  { pattern: /^The selected edges bend tighter than the fillet radius:.*radius of ([\d.]+) mm/, key: "edge.errorTightBend", values: (m) => ({ bend: formatCurrentLengthWithUnit(Number(m[1]), 2) }) },
  { pattern: /cannot be filleted together/i, key: "edge.errorFilletTogether" },
  { pattern: /cannot be chamfered together/i, key: "edge.errorChamferTogether" },
  { pattern: /The CAD kernel could not complete this edge treatment/i, key: "edge.errorKernelFailed" },
  { pattern: /could not be converted into a closed CAD solid/i, key: "edge.errorMeshNotSolid" },
  { pattern: /memory fault and reset|incomplete validation function/i, key: "edge.errorKernelMemoryFault" },
  { pattern: /ran out of room and was restarted/i, key: "edge.errorKernelRestart" },
  // The kernel's memory gave out elsewhere, as in a STEP export: the browsers' own words for it (Chrome, Safari, Firefox,
  // then the C++ library's). They came up raw; the sentence above speaks of the edge tool. "Aborted()" without a reason is
  // the solid kernel's own word for an allocation that failed; with one it is a load that did.
  { pattern: /memory access out of bounds|out of bounds memory access|\bindex (?:is )?out of bounds|cannot enlarge memory|\bbad_alloc\b|^Aborted\((?:OOM)?\)/i, key: "error.outOfMemory" },
  // A wall with loose bricks that cannot be broken off (Discussion #3107, editorBrickRuin.ts).
  { pattern: /bricks with plaster over them cannot be broken off/i, key: "ruin.errorPlaster" },
  { pattern: /the shape covers no bricks/i, key: "ruin.errorMiss" },
  { pattern: /nothing would be left of the wall/i, key: "ruin.errorNothingLeft" },
  // An outward fillet or chamfer (Discussion #2775, cadOutwardEdge.ts); the edge panel says the same (cadModifierRuntime).
  { pattern: /uneven fillet needs one flat face/i, key: "edge.unevenFlatFaceOnly" },
  { pattern: /uneven fillet cannot be built on these edges/i, key: "edge.unevenFailed" },
  { pattern: /outward fillet or chamfer needs a flat face/i, key: "edge.outwardFlatFaceOnly" },
  { pattern: /outward fillet or chamfer cannot be built/i, key: "edge.outwardFailed" },
  // A moulding along edges (Discussion #3106, cadMoulding.ts); the edge panel says the same (cadModifierRuntime).
  { pattern: /moulding goes along straight edges and arcs/i, key: "moulding.errorCurve" },
  { pattern: /gutter hangs along level edges where a roof ends/i, key: "moulding.errorGutterEdge" },
  { pattern: /moulding is too large for the picked edges/i, key: "moulding.errorTooLarge" },
  { pattern: /moulding cannot be built along these edges/i, key: "moulding.errorFailed" },
  { pattern: /sketch has no closed outline to use as a profile/i, key: "moulding.errorNoOutline" },
  { pattern: /choose the sketch whose outline is the profile/i, key: "moulding.errorNoSketch" },
  // The kernel's concave fillet on curved edges (andymai/occt-wasm#540); the edge panel says the same (cadModifierRuntime).
  { pattern: /filletConcave: (the scoop would cross itself|the radius is too large)/i, key: "edge.concaveTooLarge" },
  { pattern: /filletConcave: (edge \d|an edge|the edges do not make one chain)/i, key: "edge.concaveEdgeNotSupported" },
  { pattern: /filletConcave:.*(too small|positive number)/i, key: "edge.concaveTooSmall" },
  // Anything else the kernel says about a scoop (could not sweep the circle, could not cut it to its end face, removed nothing).
  { pattern: /filletConcave:/i, key: "edge.errorFilletTogether" },
  // Since occt-wasm 5.24.1 a shell that only works much thinner says so (andymai/occt-wasm#586); our hollowing reports
  // its own messages, this catches the kernel's text should it reach a person.
  { pattern: /shell\w*: operation failed, the depth is too large for this solid/i, key: "shell.errorTooThick" },
  { pattern: /stored STEP body holds no solid/i, key: "error.storedStepNoSolid" },
  { pattern: /Text fonts are not loaded yet/i, key: "error.fontsNotLoaded" },
  // sketch
  { pattern: /Draw at least one closed profile on the left side|profile crosses the revolve axis|profile lies right of the revolve axis/i, key: "error.revolveNoProfile" },
  // Thrown for an extrusion too, which has no axis: it used to read "... on the left side of the revolve axis" there.
  { pattern: /No closed profile found/i, key: "status.closeProfile" },
  // Thrown for an extrusion as well, which revolves nothing (#2305): it read "could not be revolved" there.
  { pattern: /OpenCascade produced invalid sketch topology/i, key: "error.sketchNotValid" },
  { pattern: /revolve profile has no filled area/i, key: "error.revolveNoArea" },
  { pattern: /profile could not be revolved into a valid solid/i, key: "error.revolveNotValid" },
  { pattern: /All profile paths are open/i, key: "error.sketchOpenPaths" },
  // SVG import and export
  { pattern: /SVG file is empty/i, key: "error.svgEmpty" },
  { pattern: /SVG is too large\. The maximum supported size is ([\d.]+) MB/i, key: "error.svgTooLarge", values: (m) => ({ size: shownNumber(m[1]) }) },
  { pattern: /SVG entities are not supported|plain SVG document type/i, key: "error.svgEntities" },
  { pattern: /SVG contains invalid NaN geometry/i, key: "error.svgNaN" },
  { pattern: /SVG is too complex|SVG has too many/i, key: "error.svgTooComplex" },
  { pattern: /SVG external references/i, key: "error.svgExternal" },
  { pattern: /SVG embedded pictures are not drawings/i, key: "error.svgPicture" },
  // pictures traced as an outline (#359)
  { pattern: /The picture could not be read|Image could not be (?:read|decoded|prepared)|Image has no readable dimensions|source image cannot be decoded|^(?:Invalid image request|(?:Loading|Decoding) error)\.?$/i, key: "error.pictureUnreadable" },
  { pattern: /The picture has no shape to trace/i, key: "error.pictureEmpty" },
  { pattern: /SVG contains only open strokes/i, key: "error.svgOpenStrokes" },
  { pattern: /SVG contains only text/i, key: "error.svgTextOnly" },
  { pattern: /SVG has no (readable|filled)/i, key: "error.svgNoPaths" },
  { pattern: /SVG is not valid XML/i, key: "error.svgInvalidXml" },
  { pattern: /Mesh does not contain complete triangles|(?:Mesh|3MF export) contains (?:a )?non-finite|^Mesh coordinates are out of range$/i, key: "error.meshBroken" },
  { pattern: /is too complex \(\d+ triangles/i, key: "error.meshTooComplex" },
  // Too many triangles for hollowing or edge treatment (LayerlingEditor prepareCadModifierForMcp); a vase is told its own way (#1153).
  { pattern: /This vase has (\d+) triangles; .*? stop at (\d+)/, key: "status.vaseTooDense", values: (m) => denseTriangleCounts(m) },
  { pattern: /This mesh has (\d+) triangles; interactive edge treatment stops at (\d+)/, key: "status.meshTooDense", values: (m) => denseTriangleCounts(m) },
  // The same for a body that has no mesh of its own to simplify (meshTooDense.ts).
  { pattern: /This text has (\d+) triangles; interactive edge treatment stops at (\d+)/, key: "status.textTooDense", values: (m) => denseTriangleCounts(m) },
  { pattern: /This shape has (\d+) triangles; interactive edge treatment stops at (\d+)/, key: "status.shapeTooDense", values: (m) => denseTriangleCounts(m) },
  { pattern: /contains \d+ zero-area triangle/i, key: "error.meshDegenerate" },
  { pattern: /is not a watertight manifold/i, key: "error.meshNotWatertight" },
  { pattern: /does not enclose a non-zero volume/i, key: "error.meshNoVolume" },
  { pattern: /SVG projection (contains no readable contours|does not enclose)|DXF export contains no readable contours|SVG top view contains no visible edges/i, key: "error.svgProjectionEmpty" },
  { pattern: /Top view of (.+) has no exportable area/i, key: "error.svgProjectionBodyEmpty", values: (m) => ({ name: m[1] }) },
  // OBJ, STL, 3MF, STEP export & import
  { pattern: /(STL|OBJ) export needs at least one body/i, key: "error.meshExportEmpty", values: (m) => ({ format: m[1].toUpperCase() }) },
  { pattern: /3MF export needs at least one body/i, key: "error.threemfExportEmpty" },
  { pattern: /^OBJ (has no readable mesh geometry|geometry is empty)/i, key: "error.objEmpty" },
  { pattern: /^OBJ /i, key: "error.objBroken" },
  { pattern: /^STL (has no readable geometry|geometry is empty)/i, key: "error.stlEmpty" },
  { pattern: /STL file is empty \(0 bytes\)/i, key: "error.stlZeroBytes" },
  { pattern: /STL file is truncated or corrupt/i, key: "error.stlTruncated" },
  { pattern: /3MF file could not be unzipped/i, key: "error.threemfUnzip" },
  { pattern: /3MF file is empty \(0 bytes\)/i, key: "error.threemfZeroBytes" },
  { pattern: /3MF file (does not contain|contains no readable)/i, key: "error.threemfEmpty" },
  { pattern: /^3MF /i, key: "error.threemfBroken" },
  { pattern: /^(?:Binary DXF files are not supported|A binary DXF cannot be read\b)/i, key: "status.importDxfBinary" },
  { pattern: /^The DXF holds no closed outline$/i, key: "status.importDxfEmpty" },
  { pattern: /^(?:The DXF file is too complex|The DXF has too many lines and curves for a sketch)$/i, key: "status.importDxfTooComplex" },
  { pattern: /^(?:The DXF file could not be read|The DXF holds coordinates too large to read)$/i, key: "status.importUnreadable" },
  { pattern: /The requested file could not be read|^NotReadableError$/i, key: "status.importUnreadable" },
  { pattern: /Could not read STEP/i, key: "error.stepRead" },
  { pattern: /STEP file has no solid geometry/i, key: "error.stepNoSolid" },
  { pattern: /STEP export failed/i, key: "error.stepExport" },
  { pattern: /STL export exceeds/i, key: "error.stlExportLimit" },
  { pattern: /could not be built as one body/i, key: "error.notOneBody" },
  { pattern: /Unsupported project asset type/i, key: "error.projectAssetType" },
  // my shapes and storage
  { pattern: /This browser keeps no local database/i, key: "error.noLocalDatabase" },
  { pattern: /Could not open the shape library/i, key: "error.libraryOpen" },
  { pattern: /shape library is busy in another tab/i, key: "error.libraryBusy" },
  { pattern: /shape library could not be written/i, key: "error.libraryWrite" },
  { pattern: /shape is no longer in the library/i, key: "error.libraryMissing" },
  { pattern: /Could not save the shape on the server/i, key: "error.serverShapeSave" },
  { pattern: /Could not delete the shape on the server/i, key: "error.serverShapeDelete" },
  { pattern: /Could not rename the shape on the server/i, key: "error.serverShapeRename" },
  { pattern: /Could not move the shape on the server/i, key: "error.serverShapeMove" },
  { pattern: /This shape is no longer on the server/i, key: "status.myShapeGone" },
  { pattern: /Could not create the (?:custom shapes )?folder on the server/i, key: "notice.folderCreateFailed" },
  { pattern: /Could not rename the folder on the server/i, key: "notice.folderRenameFailed" },
  { pattern: /Could not delete the folder on the server/i, key: "notice.folderDeleteFailed" },
  { pattern: /Could not list the custom shapes on the server/i, key: "notice.sharedLoadFailed" },
  { pattern: /Project shape storage is unavailable|Could not (open|load|save|delete) project shape/i, key: "error.projectStorage" },
  // the server: the shared project store and thumbnails
  { pattern: /^The shared folder ([\s\S]+?) from (\S+) cannot be created \(([\s\S]*)\)\. Mount/, key: "error.storeFolderCreate", values: (m) => ({ folder: m[1], setting: m[2], reason: m[3] }) },
  { pattern: /That folder name is not allowed/i, key: "error.folderNameNotAllowed" },
  { pattern: /Designs of students can only be read/i, key: "error.studentsReadOnly" },
  { pattern: /That folder is not allowed/i, key: "error.folderNotAllowed" },
  { pattern: /That folder is not on the server/i, key: "error.folderNotOnServer" },
  { pattern: /A folder of that name is already there/i, key: "error.folderExists" },
  { pattern: /That folder is already called that/i, key: "error.folderSameName" },
  { pattern: /That folder is not empty/i, key: "error.folderNotEmpty" },
  { pattern: /store folder itself cannot be renamed/i, key: "error.storeFolderRename" },
  { pattern: /store folder itself cannot be removed/i, key: "error.storeFolderRemove" },
  { pattern: /store folder itself cannot be moved/i, key: "error.storeFolderMove" },
  { pattern: /custom shapes folder cannot be renamed/i, key: "error.shapesFolderRename" },
  { pattern: /custom shapes folder cannot be removed/i, key: "error.shapesFolderRemove" },
  { pattern: /custom shapes folder cannot be moved/i, key: "error.shapesFolderMove" },
  { pattern: /folder cannot be moved into itself/i, key: "error.folderMoveIntoSelf" },
  { pattern: /That folder is already in this folder/i, key: "error.folderAlreadyHere" },
  { pattern: /cannot list all of its designs/i, key: "error.serverListAll" },
  { pattern: /currently being changed by someone else/i, key: "error.sharedBusy" },
  { pattern: /Shared project was not found/i, key: "error.sharedNotFound" },
  { pattern: /Invalid shared project name/i, key: "error.sharedNameInvalid" },
  { pattern: /Shared project name is required/i, key: "error.sharedNameRequired" },
  { pattern: /A project of that name is already in (?:that|this) folder/i, key: "error.sharedNameTaken" },
  { pattern: /That project is already in this folder/i, key: "error.sharedAlreadyHere" },
  { pattern: /The project already has that name/i, key: "error.sharedSameName" },
  { pattern: /copy needs a name of its own/i, key: "error.sharedCopyName" },
  { pattern: /Reload shared projects before/i, key: "error.sharedReloadFirst" },
  { pattern: /shared project changed after you loaded it/i, key: "error.sharedChanged" },
  { pattern: /shared project changed after you opened it/i, key: "error.sharedChangedSave" },
  { pattern: /shared project no longer exists/i, key: "error.sharedGone" },
  { pattern: /Shared project storage is disabled/i, key: "error.sharedDisabled" },
  { pattern: /Shared projects only accept same-origin/i, key: "error.sharedSameOrigin" },
  { pattern: /exceeds the shared storage size limit/i, key: "error.sharedTooLarge" },
  { pattern: /Shared project (upload is missing|thumbnail (exceeds|must be))/i, key: "error.sharedUpload" },
  { pattern: /Could not read shared projects/i, key: "error.sharedFailRead" },
  { pattern: /Could not delete shared project/i, key: "error.sharedFailDelete" },
  { pattern: /Could not save shared project/i, key: "error.sharedFailSave" },
  { pattern: /Could not download shared project/i, key: "error.sharedFailDownload" },
  { pattern: /Could not open layerling project/i, key: "error.openProject" },
  { pattern: /Invalid (thumbnail|project id)/i, key: "error.thumbnailInvalid" },
  { pattern: /Thumbnail image is too large/i, key: "error.thumbnailTooLarge" },
  { pattern: /Project thumbnails require a same-origin/i, key: "error.thumbnailSameOrigin" },
  // The picture of a design for the server, taken in the editor and made ready in the overview (Antigravity round 37).
  { pattern: /Could not save (project )?thumbnail|Could not capture the current project preview|Could not prepare the shared project thumbnail/i, key: "error.thumbnailSave" },
  // Hollow and Offset from MCP and the editor's own paths say what the panels say (cadShell.ts, cadShellGrid.ts, cadModifierRuntime.ts).
  { pattern: /as a mesh it only gets plain walls inward/i, key: "shell.errorHollowGrid", values: (m) => ({ settings: hollowGridSettings(m.input ?? "") }) },
  { pattern: /Hollowing this body took too long/i, key: "shell.errorTooSlow" },
  { pattern: /The walls cannot be this thick for this body|Choose a thinner wall/i, key: "shell.errorTooThick" },
  { pattern: /This body cannot be hollowed with any wall thickness/i, key: "shell.errorCannotHollow" },
  { pattern: /The halves of this egg are hollow already/i, key: "shell.errorHalvesHollow", values: () => ({ field: t("prop.bentTubeWall"), openWall: t("shell.openWall") }) },
  { pattern: /The sketch is read otherwise than when this body was built/i, key: "status.revolveSettingsFailed" },
  { pattern: /The wall cannot be built outward on this body/i, key: "shell.errorOutward" },
  { pattern: /The wall cannot be built round this body with this clearance/i, key: "shell.errorClearance" },
  { pattern: /The finger scoops could not be built on this body/i, key: "shell.errorScoopsFailed" },
  { pattern: /Drawer rails need a body hollowed with one side open/i, key: "shell.errorRailsNeedSide" },
  { pattern: /The drawer rails do not fit into this box/i, key: "shell.errorRailsNoRoom" },
  { pattern: /The drawer rails could not be built on this body/i, key: "shell.errorRailsFailed" },
  { pattern: /This body cannot be grown or shrunk by this distance/i, key: "offset.errorFailed" },
  { pattern: /This revolved body is a helix and only a mesh/i, key: "edge.errorHelixMesh" },
  { pattern: /A Gridfinity floor needs a body hollowed/i, key: "shell.errorGridNeedsTop" },
  { pattern: /The body is too low for a Gridfinity floor/i, key: "shell.errorGridTooLow" },
  { pattern: /Not even one whole Gridfinity cell fits/i, key: "shell.errorGridNoCell" },
  { pattern: /The Gridfinity floor could not be built on this body/i, key: "shell.errorGridFailed" },
  { pattern: /Dividers need a body hollowed/i, key: "shell.errorDividersNeedsTop" },
  { pattern: /Dividers do not go with a Gridfinity floor/i, key: "shell.dividersNoGrid" },
  { pattern: /The dividers could not be built on this body/i, key: "shell.errorDividersFailed" },
  { pattern: /The shaped pockets could not be built on this body/i, key: "shell.errorPocketsFailed" },
  { pattern: /A shelf ledge needs a body hollowed/i, key: "shell.errorShelfNeedsTop" },
  { pattern: /The shelf ledge does not fit at this height/i, key: "shell.errorShelfHeight" },
  { pattern: /so the shelf ledge would not sit evenly/i, key: "shell.errorShelfNotStraight" },
  { pattern: /The shelf ledge could not be built on this body/i, key: "shell.errorShelfFailed" },
  { pattern: /A floor of its own needs a body whose bottom stays closed/i, key: "shell.errorFloorNeedsBottom" },
  { pattern: /The floor cannot be this thick for this body/i, key: "shell.errorFloorTooThick" },
  { pattern: /The floor could not be made this thick on this body/i, key: "shell.errorFloorFailed" },
  { pattern: /Stacking needs a body hollowed/i, key: "shell.errorStackNeedsTop" },
  { pattern: /The wall is too thin to stack\. Choose/i, key: "shell.errorStackWallThin" },
  { pattern: /The body is too low for a foot/i, key: "shell.errorStackTooLow" },
  { pattern: /so one box would not fit into the next/i, key: "shell.errorStackNotStraight" },
  { pattern: /The foot could not be built on this body/i, key: "shell.errorStackFailed" },
  { pattern: /no flat bottom face to leave open/i, key: "shell.errorNoFlatBottom" },
  { pattern: /no flat (?:front|back|left|right) face to leave open/i, key: "shell.errorNoFlatSide" },
  { pattern: /no flat (?:top )?face to leave open/i, key: "shell.errorNoFlatTop" },
  { pattern: /The object or project changed while it was being hollowed/i, key: "shell.errorProjectChanged" },
  { pattern: /The CAD worker did not return a hollowed body|The CAD kernel returned an empty body|invalid shell/i, key: "shell.errorFailed" },
  { pattern: /This revolved body is a mesh from an older layerling/i, key: "edge.errorOldRevolve" },
  { pattern: /These faces cannot be deleted/i, key: "deleteFace.errorUnchanged" },
  { pattern: /has no exact faces to delete/i, key: "deleteFace.errorMesh" },
  { pattern: /has no exact faces at this size; undo/i, key: "deleteFace.errorResized" },
  { pattern: /changed while the faces were being deleted/i, key: "deleteFace.errorProjectChanged" },
  { pattern: /Deleting these faces took too long/i, key: "deleteFace.errorTooSlow" },
  { pattern: /The faces of this body could not be read/i, key: "deleteFace.errorNoFaces" },
  { pattern: /The CAD worker did not return a body without the faces|Select at least one face/i, key: "deleteFace.errorFailed" },
  // A program part or WebAssembly engine could not be fetched/compiled (also when handed on as its English sentence).
  { pattern: /A part of layerling could not be loaded\. Check the connection and try again\./, key: "error.programPartLoadFailed" },
  // Since occt-wasm 5.24.1 a kernel failure without text names its OCCT exception (andymai/occt-wasm#583), such as
  // "makeBox: Standard_DomainError": no English words around it, so it gets the sentence for an unknown error here.
  { pattern: /\b(?:Standard|StdFail)_[A-Za-z]\w*/, key: "error.unknown", values: (m) => ({ detail: m.input ?? m[0] }) },
];

const GERMAN_HINT = /\b(der|die|das|dem|den|nicht|und|ein|eine|einen|wurde|konnte|bitte|keine|kein|wird|ist|mit|für)\b|[äöüß]/i;
const ENGLISH_HINT = /\b(the|is|are|not|could|cannot|must|has|have|no|contains|invalid|failed|unable|file|too|was|were|to|of|and|or|missing|unexpected)\b/i;

const ENGLISH_WORDS = new RegExp(ENGLISH_HINT.source, "gi");

/**
 * Whether a text reads as English: plain ASCII with at least two of the usual English words. For
 * the languages that have no word list of their own here; a text in a language with its own
 * letters is never taken for English, and one that already is an interface sentence is not
 * wrapped again.
 */
export function looksEnglish(text: string): boolean {
  if (/[^\x00-\x7F]/.test(text)) return false;
  return new Set((text.match(ENGLISH_WORDS) ?? []).map((word) => word.toLowerCase())).size >= 2;
}

/**
 * Translates a known technical error for embedding inside a sentence that already says what failed
 * (e.g. "The lid could not be made: {message}"), without wrapping an unknown text a second time in
 * "Something went wrong: ...".
 */
export function localizedErrorDetail(raw: string): string {
  const text = String(raw ?? "").trim();
  if (!text) return text;
  if (isProgramLoadErrorMessage(text)) return t("error.programPartLoadFailed");
  for (const rule of ERROR_RULES) {
    if (rule.key === "error.unknown") continue;
    const match = text.match(rule.pattern);
    if (match) return t(rule.key, rule.values?.(match));
  }
  return text;
}

/** Why a picture was not taken. One that cannot be read says so by itself: "could not be read: could not be read" said it twice. */
export function pictureFailure(error: unknown): string {
  const detail = localizedErrorDetail(error instanceof Error ? error.message : String(error));
  return detail === t("error.pictureUnreadable") ? detail : t("status.surfaceImageFailed", { error: detail });
}

/** A message for a person: known texts come from the message tables, unknown English ones get a sentence around them. */
export function localizedError(raw: string): string {
  const text = String(raw ?? "").trim();
  if (!text) return text;
  if (isProgramLoadErrorMessage(text)) return t("error.programPartLoadFailed");
  // Already worded as an unknown error: several panels word a message a second time, and the rule for a named OCCT
  // exception or the English fallback would wrap the sentence round itself again. The rules for known texts still
  // come first, so a raw English text that happens to begin the same way is still worded.
  const unknownPrefix = t("error.unknown", { detail: "" }).trim();
  const wrapped = Boolean(unknownPrefix) && text.startsWith(unknownPrefix);
  for (const rule of ERROR_RULES) {
    if (wrapped && rule.key === "error.unknown") continue;
    const match = text.match(rule.pattern);
    if (match) return t(rule.key, rule.values?.(match));
  }
  if (wrapped) return text;
  const language = getLanguage();
  if (language === "de") {
    if (ENGLISH_HINT.test(text) && !GERMAN_HINT.test(text)) return t("error.unknown", { detail: text });
  } else if (language !== "en" && looksEnglish(text) && !isInterfaceSentence(text, language)) {
    // Any other language: a raw English text still gets a sentence in the person's language around it.
    return t("error.unknown", { detail: text });
  }
  return text;
}

/**
 * Formats any thrown value for display to the user: preserves `QuotaExceededError` when the browser
 * omits "quota" from `error.message` (or leaves `message` empty) so `localizedError` still maps it
 * to `error.storageFull`, and falls back to `error.name` or `fallback` rather than returning "".
 */
export function localizedThrownError(error: unknown, fallback?: string): string {
  if (isProgramLoadError(error)) return t("error.programPartLoadFailed");
  if (error instanceof Error || (typeof error === "object" && error !== null && (typeof (error as { name?: unknown }).name === "string" || typeof (error as { message?: unknown }).message === "string"))) {
    const name = (error as { name?: string }).name ?? "";
    const message = typeof (error as { message?: unknown }).message === "string" ? (error as { message: string }).message : "";
    const raw = name === "QuotaExceededError" && !/quota/i.test(message)
      ? (message ? `${name}: ${message}` : name)
      : (message || name);
    const localized = localizedError(raw);
    if (localized) return localized;
  }
  const text = typeof error === "string" ? localizedError(error) : (fallback ?? localizedError(String(error ?? "")));
  return text || fallback || "";
}
