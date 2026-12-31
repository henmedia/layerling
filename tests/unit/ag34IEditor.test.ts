import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tubeProfileAspect, tubeProfileFootprint, tubeProfileIsRegular, tubeProfileSize } from "@/lib/tubeProfile";

// Antigravity round 34, the editor's part. The editor is not importable in a unit test, so the wiring is read from its
// source; the measures are checked on the library functions it uses.
const editor = readFileSync("apps/web/src/components/LayerlingEditor.tsx", "utf8").replace(/\r\n/g, "\n");

describe("MCP tubes and washers (round 34, 5)", () => {
  it("create_shape marks a tube named by a washer size as a washer", () => {
    expect(editor).toContain('if (washer && shape.kind === "tube") shape = { ...shape, washer: true };');
  });

  it("a size on its own is a profiled tube's size across flats", () => {
    expect(editor).toContain("const sizedTubeBox = sizedTubeProfile ? tubeProfileFootprint(sizedTubeProfile, mcpOptionalNumber(params.size)!) : undefined;");
    expect(editor).toContain("tubeProfileFootprint(tubeProfilesOf({ bentTubeProfile: (params.bentTubeProfile ?? target.bentTubeProfile)");
    const hex = tubeProfileFootprint("hexagon", 30);
    expect(hex.width).toBeCloseTo(34.641, 3);
    expect(hex.depth).toBe(30);
    expect(tubeProfileFootprint("square", 30)).toEqual({ width: 30, depth: 30 });
  });

  it("a profile change keeps a stretched tube's stretch and clamps the wall, as the inspector does", () => {
    expect(editor).toContain("if (tubeProfileIsRegular(prev.profile, width, depth)) {");
    expect(editor).toContain("box = { width: (width / oldAspect.width) * nextAspect.width, depth: (depth / oldAspect.depth) * nextAspect.depth };");
    expect(editor).toContain("patch.bevel = Math.min(limits.max, Math.max(limits.min, wall));");
    // A 40 x 20 round tube is stretched: it stays twice as wide as deep as a square.
    expect(tubeProfileIsRegular("round", 40, 20)).toBe(false);
    const oldAspect = tubeProfileAspect("round");
    const nextAspect = tubeProfileAspect("square");
    expect([(40 / oldAspect.width) * nextAspect.width, (20 / oldAspect.depth) * nextAspect.depth]).toEqual([40, 20]);
    // A regular hexagon of 20 across flats becomes a 20 mm round.
    expect(tubeProfileSize("hexagon", 20 / Math.cos(Math.PI / 6), 20)).toBeCloseTo(20, 9);
  });
});

describe("round 33 leftovers (round 34, 6)", () => {
  it("a refused sketch step leaves the notes as they were", () => {
    expect(editor).toContain("const notesBefore = notesRef.current;");
    expect(editor).toMatch(/if \(commitRefusalRef\.current !== null\) \{\n\s+notesRef\.current = notesBefore;\n\s+return;\n\s+\}/);
  });

  it("an emptied sketch whose removal is refused stays open", () => {
    expect(editor).toMatch(/commitShapes\(shapes(?:Ref\.current)?\.filter\(\(shape\) => shape\.id !== editedBody\.id\), \[\], t\("status\.sketchEmptiedBodyRemoved"\)\);\n\s+\/\/ Refused[^\n]*\n\s+if \(commitRefusalRef\.current !== null\) return;/);
  });

  it("parts all taken out to the top level take the group out of its folder", () => {
    expect(editor).toContain("const inOnePlace = (list: readonly WorkplaneShape[]) => list.length > 0 && list.every((shape) => shape.listFolder === list[0]!.listFolder);");
    expect(editor).toContain("const moved = inOnePlace(parts) && shared !== original.listFolder && !(inOnePlace(remembered) && remembered[0]!.listFolder === shared);");
  });

  it("the plate resize step is refused while a group is open", () => {
    expect(editor).toMatch(/plateResizeRef\.current = \(before, after\) => \{\n[^\n]*\n\s+if \(refusePlateChangeInOpenGroup\(\)\) return false;/);
  });
});

describe("locks, tools and the History view (round 34, 14, 21, 23, 25, 27)", () => {
  it("the edge tool opens a resized group only where its parts are the body drawn", () => {
    expect(editor.match(/&& groupOpensAsDrawn\((selectedShape|shape)\)\n\s+\? restoreGroupedChildrenForEdges/g)?.length).toBe(2);
  });

  it("a locked body's sketch is not opened", () => {
    expect(editor).toContain("canEditSketch={selectedShapes.length === 1 && Boolean(selectedShape?.sketchProfile || selectedShape?.textPath) && !bodyLocked(selectedShape)}");
    expect(editor).toMatch(/const beginSketchEdit = useCallback\(async \(\) => \{[\s\S]{0,800}if \(bodyLocked\(selectedShape\)\) \{/);
  });

  it("the cable channel respects locks and shares the face clicks with the other face tools", () => {
    expect(editor).toContain("canCableChannel={selectedShapes.length === 1 && !bodyLocked(selectedShapes[0])");
    expect(editor).toContain("if (bodyLocked(target)) throw new Error(bodyLockRefusalMessage([target]));");
    expect(editor.match(/gives way \(Antigravity round 34\)\.\n\s+setCableTool\(\(current\) => \(current && !current\.busy \? null : current\)\);/g)?.length).toBe(4);
    expect(editor).toMatch(/const startCableTool = useCallback\([\s\S]{0,1500}setSupportRibTool\(null\);/);
  });

  it("a face picked before the body changed is picked again", () => {
    expect(editor).toContain('{ ...current, step: "pick", face: null, fingerprint: undefined }');
    expect(editor).toContain('return { ...current, step: "ready", face: read.face, fingerprint, settings };');
    expect(editor).toContain('{ ...current, step: "ready", face: face.face, fingerprint, settings: { ...current.settings, height: null } }');
  });

  it("the History view closes the open modelling windows", () => {
    const start = editor.indexOf("const openHistoryView = useCallback(");
    const body = editor.slice(start, editor.indexOf("setHistoryViewIndex(historyIndexRef.current);", start));
    for (const call of ["setMateTool(null)", "setHolePatternTool(null)", "setFaceTool(null)", "setSupportRibTool(null)", "setThreadInsertTool(null)", "setCableTool(null)", "setScalePercentTool(null)", "setSimplifyToolId(null)", "setLidTool(null)", "setMoldTool(null)", "setFlexiTool(null)", "setJigsawTool(null)", "setToolInsertPanelOpen(false)"]) {
      expect(body).toContain(call);
    }
  });

  it("no plates are written while a group is open", () => {
    expect(editor).toContain('...(selectionLocked || openGroup ? [] : [{ key: "ontoPlate"');
    expect(editor).toContain("if (ownPlates && openNow && refusePlateChangeInOpenGroup())");
  });
});

describe("sketch from face, drawing and selection file (round 34, 29, 31, 36)", () => {
  it("a body that came out of the export under other ids is read on its own", () => {
    expect(editor).toContain("const { visible } = visibleExportShapes(shapesNow.filter((shape) => shape.id === shapeId || shape.hole));");
    expect(editor).toContain("ownMeshes.length ? ownMeshes.flatMap((mesh) => sliceMeshContours(sectionMeshInFrame(mesh, frame), \"y\", offset))");
  });

  it("the drawing joins overlapping bodies", () => {
    expect(editor).toContain("const { meshes } = await unionOverlappingExportMeshes(solids, cutMeshes, cut);");
  });

  it("a selection written as a design file is the design New design from selection makes", () => {
    expect(editor).toMatch(/const partDesign = partShapes \? buildDesignFromSelection\(\{/);
    expect(editor).toContain("shapes: partDesign?.shapes ?? partShapes,");
    expect(editor).toContain("workspace: partDesign?.workspace ?? workspaceNow,");
  });
});
