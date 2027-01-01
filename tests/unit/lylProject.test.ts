import { afterEach, describe, expect, it, vi } from "vitest";
import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import { editorHistoryEntry } from "@/lib/editorHistory";
import { placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { projectAssetFromBytes } from "@/lib/projectAssets";
import { shapePivotWorld } from "@/lib/rotationPivot";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import {
  exportLylProject,
  importLylProject,
  inspectLylProjectPackage,
  LYL_FORMAT_VERSION,
  LYL_LIMITS,
  LYL_NEWEST_READABLE_FORMAT_VERSION,
  LYL_SCHEMA_ID,
  type LylProjectDocumentV1,
  type LylProjectExportInput,
} from "@/lib/lylProject";
import { DEFAULT_SNAP_GRID, DEFAULT_WORKPLANE_WORKSPACE } from "@/lib/workplaneSettings";
import type { CadDisplayEdge, ShapeKind, WorkplaneShape } from "@/types/layerling";

function shape(kind: ShapeKind, id = `${kind}-1`, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: kind,
    kind,
    color: "#12a4cc",
    x: 1,
    z: 2,
    elevation: 3,
    size: 20,
    width: 20,
    depth: 18,
    height: 16,
    rotation: 15,
    rotationX: 5,
    rotationZ: 10,
    locked: false,
    hidden: false,
    ...overrides,
  };
}

function displayEdges(count: number): CadDisplayEdge[] {
  return Array.from({ length: count }, (_unused, index) => ({
    points: [index, 0, 0, index, 5, 0, index, 5, 5],
  }));
}

function input(shapes: WorkplaneShape[], overrides: Partial<LylProjectExportInput> = {}): LylProjectExportInput {
  const history = [editorHistoryEntry(shapes, [])];
  return {
    projectId: "project-original",
    projectName: "Round trip",
    createdAt: 1_700_000_000_000,
    modifiedAt: 1_700_000_100_000,
    shapes,
    history,
    historyIndex: 0,
    assets: [],
    workspace: DEFAULT_WORKPLANE_WORKSPACE,
    snapGrid: DEFAULT_SNAP_GRID,
    placementElevation: 12.5,
    ...overrides,
  };
}

function packageDocument(bytes: Uint8Array) {
  const files = unzipSync(bytes);
  return { files, document: JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1 };
}

function mutateProject(bytes: Uint8Array, mutate: (document: LylProjectDocumentV1) => void) {
  const files = unzipSync(bytes);
  const document = JSON.parse(strFromU8(files["project.json"])) as LylProjectDocumentV1;
  mutate(document);
  files["project.json"] = strToU8(JSON.stringify(document));
  return zipSync(files);
}

describe("layerling .lyl project packages", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("round-trips every supported native shape kind and editable properties", async () => {
    const nativeKinds: ShapeKind[] = [
      "box", "cylinder", "ellipse", "sphere", "sketch", "scribble", "cone", "pyramid", "roof", "text", "roundRoof",
      "halfSphere", "shapedCylinder", "torus", "tube", "gear", "thread", "spring", "ring", "wedge", "cove", "profileBar", "corrugatedSheet", "polygon", "icosahedron", "ruler",
    ];
    const shapes = nativeKinds.map((kind, index) => shape(kind, `${kind}-${index}`, {
      hole: index === 2,
      locked: index === 3,
      hidden: index === 4,
      mirrorX: index === 5,
      sides: index + 3,
      pyramidCentred: kind === "pyramid" ? true : undefined,
      teeth: kind === "gear" ? 18 : undefined,
      toothSize: kind === "gear" ? 3.25 : undefined,
      toothWidth: kind === "gear" ? 2.75 : undefined,
      centerHoleSize: kind === "gear" ? 7.5 : undefined,
      gearType: kind === "gear" ? "helical" : undefined,
      helixAngle: kind === "gear" ? -30 : undefined,
      helixQuality: kind === "gear" ? 24 : undefined,
      text: kind === "text" ? "Editable" : undefined,
      corrugatedType: kind === "corrugatedSheet" ? "rib" : undefined,
      corrugatedThickness: kind === "corrugatedSheet" ? 0.7 : undefined,
      corrugatedPitch: kind === "corrugatedSheet" ? 11 : undefined,
      sketchProfile: kind === "sketch" ? {
        points: [
          { id: "p1", x: 0, z: 0 },
          { id: "p2", x: 10, z: 0 },
          { id: "p3", x: 10, z: 10 },
        ],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "bezier" },
          { id: "s3", startId: "p3", endId: "p1", kind: "line" },
        ],
      } : undefined,
    }));

    const customWorkspace = { ...DEFAULT_WORKPLANE_WORKSPACE, gridColor: "#a34fd1" };
    const exported = await exportLylProject(input(shapes, { workspace: customWorkspace }));
    const { document } = packageDocument(exported);
    const summary = await inspectLylProjectPackage(exported);
    const restored = await importLylProject(exported);

    expect(restored.projectName).toBe("Round trip");
    expect(restored.sourceProjectId).toBe("project-original");
    expect(JSON.stringify(restored.shapes)).toBe(JSON.stringify(shapes.map(canonicalizeShape)));
    expect(restored.workspace).toEqual(customWorkspace);
    expect(restored.snapGrid).toBe(DEFAULT_SNAP_GRID);
    expect(restored.placementElevation).toBe(12.5);
    expect(summary).toEqual({
      projectName: "Round trip",
      createdAt: 1_700_000_000_000,
      modifiedAt: 1_700_000_100_000,
      formatVersion: LYL_FORMAT_VERSION,
    });
    expect(document.assets.filter((entry) => entry.kind === "derived-mesh")).toHaveLength(0);
  });

  it("keeps a sector's side count through saving and opening, and a round one round (Discussion #2687)", async () => {
    const withSides = shape("sector", "sector-sides", { width: 40, depth: 40, sectorAngle: 135, sectorInnerDiameter: 20, sectorEndRadius: 2, sides: 8 });
    const round = shape("sector", "sector-round", { width: 40, depth: 40, sectorAngle: 90 });
    const restored = await importLylProject(await exportLylProject(input([withSides, round])));
    const byId = new Map(restored.shapes.map((item) => [item.id, item]));
    expect(byId.get("sector-sides")?.sides).toBe(8);
    expect(byId.get("sector-sides")?.sectorEndRadius).toBe(2);
    expect(byId.get("sector-round")?.sides).toBeUndefined();
  });

  it("keeps a U channel and its lid through saving and opening (Discussion #2929)", async () => {
    const segments = [{ length: 20, bendAngle: 90, bendRadius: 15, roll: 0 }, { length: 20, bendAngle: 0, bendRadius: 15, roll: 0 }];
    const channel = shape("bentTube", "channel", { bentTubeProfile: "uChannel", bentTubeInnerProfile: "none", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: segments });
    const lid = shape("bentTube", "lid", { bentTubeProfile: "uChannel", bentTubeInnerProfile: "none", bentTubeSize: 10, bentTubeProfileWidth: 20, bentTubeWall: 1.5, bentTubeSegments: [{ ...segments[0], roll: 180 }, segments[1]], bentTubeLid: { of: "channel", play: 0.2 } });
    const restored = await importLylProject(await exportLylProject(input([channel, lid])));
    const byId = new Map(restored.shapes.map((item) => [item.id, item]));
    expect(byId.get("channel")?.bentTubeProfile).toBe("uChannel");
    expect(byId.get("channel")?.bentTubeLid).toBeUndefined();
    expect(byId.get("lid")?.bentTubeLid).toEqual({ of: "channel", play: 0.2 });
    // One that does not follow its channel stays so, also once its channel is gone.
    const own = { ...lid, bentTubeLid: { of: "channel", play: 0.2, own: true as const } };
    for (const shapes of [[channel, own], [own]]) {
      const opened = await importLylProject(await exportLylProject(input(shapes)));
      expect(opened.shapes.find((item) => item.id === "lid")?.bentTubeLid).toMatchObject({ play: 0.2, own: true });
    }
    // A lid on a profile that is no channel is refused.
    const broken = mutateProject(await exportLylProject(input([channel, lid])), (document) => {
      document.states.forEach((state) => state.nodes.forEach((node) => {
        const definition = node.definition as Record<string, unknown>;
        if (definition.bentTubeLid) definition.bentTubeProfile = "round";
      }));
    });
    await expect(importLylProject(broken)).rejects.toThrow(/bentTubeLid/);
  });

  it("keeps a narrowing at both ends through saving and opening, and a one-ended one one-ended (Discussion #2764)", async () => {
    const twoEnds = shape("box", "narrow-both", { width: 30, depth: 40, narrowEnd: 8, narrowSide: "left", narrowStart: 0.4, narrowCurve: 0.5, narrowBoth: true });
    const oneEnd = shape("box", "narrow-one", { width: 30, depth: 40, narrowEnd: 8, narrowSide: "back" });
    const restored = await importLylProject(await exportLylProject(input([twoEnds, oneEnd])));
    const byId = new Map(restored.shapes.map((item) => [item.id, item]));
    expect(byId.get("narrow-both")).toMatchObject({ narrowBoth: true, narrowSide: "left", narrowEnd: 8, narrowStart: 0.4, narrowCurve: 0.5 });
    expect(byId.get("narrow-one")?.narrowBoth).toBeUndefined();
  });

  it("keeps the top edge of a text's letters through saving and opening, and refuses a broken one (#225)", async () => {
    const letters = shape("text", "text-edge", { text: "Ada", textEdge: { kind: "round", size: 0.4 } });
    const bytes = await exportLylProject(input([letters]));
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].textEdge).toEqual({ kind: "round", size: 0.4 });
    const broken = mutateProject(bytes, (document) => {
      const nodes = JSON.stringify(document);
      expect(nodes).toContain("textEdge");
      document.states.forEach((state) => state.nodes.forEach((node) => {
        const definition = node.definition as Record<string, unknown>;
        if (definition.textEdge) definition.textEdge = { kind: "bevel", size: 1 };
      }));
    });
    await expect(importLylProject(broken)).rejects.toThrow(/textEdge/);
  });

  it("keeps a body's paint through saving and opening, and refuses a stroke that is none", async () => {
    const paint = [
      { mode: "fill" as const, color: "#f2cf10", size: [20, 20, 20] as [number, number, number], point: [0, 20, 0] as [number, number, number], normal: [0, 1, 0] as [number, number, number], angle: 30 },
      { mode: "circle" as const, size: [20, 20, 20] as [number, number, number], point: [0, 10, 10] as [number, number, number], normal: [0, 0, 1] as [number, number, number], diameter: 6 },
      { mode: "lasso" as const, color: "#2f9e44", size: [20, 20, 20] as [number, number, number], origin: [0, 10, 80] as [number, number, number], right: [1, 0, 0] as [number, number, number], up: [0, 1, 0] as [number, number, number], forward: [0, 0, -1] as [number, number, number], perspective: true, outline: [[0, 0], [0.1, 0], [0, 0.1]] as Array<[number, number]> },
    ];
    const painted = shape("box", "painted", { paint });
    const bytes = await exportLylProject(input([painted]));
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].paint).toEqual(paint);
    const broken = mutateProject(bytes, (document) => {
      document.states.forEach((state) => state.nodes.forEach((node) => {
        const definition = node.definition as Record<string, unknown>;
        if (definition.paint) definition.paint = [{ mode: "spray", size: [1, 1, 1] }];
      }));
    });
    await expect(importLylProject(broken)).rejects.toThrow(/paint/);
  });

  it("keeps a group's Multicolor choice through saving and opening", async () => {
    const group = shape("box", "group-1", { multicolor: false });
    const other = shape("box", "group-2", { multicolor: true, multicolorFromPaint: true });
    const restored = await importLylProject(await exportLylProject(input([group, other])));
    expect(restored.shapes.map((entry) => entry.multicolor)).toEqual([false, true]);
    expect(restored.shapes.map((entry) => entry.multicolorFromPaint)).toEqual([undefined, true]);
  });

  it("keeps a body's own pivot through saving and opening, on the same spot, and opens a design whose pivot is damaged (Discussion #140)", async () => {
    const pivot: [number, number, number] = [0.5, -0.5, 0.25];
    const hinged = shape("box", "hinged", { rotationPivot: pivot });
    const plain = shape("box", "plain");
    const bytes = await exportLylProject(input([hinged, plain]));
    const restored = await importLylProject(bytes);
    expect(restored.shapes[0].rotationPivot).toEqual(pivot);
    expect(restored.shapes[1].rotationPivot).toBeUndefined();
    const before = shapePivotWorld(hinged)!;
    const after = shapePivotWorld(restored.shapes[0])!;
    expect(after.x).toBeCloseTo(before.x, 9);
    expect(after.y).toBeCloseTo(before.y, 9);
    expect(after.z).toBeCloseTo(before.z, 9);
    // The undo states carry it too.
    expect(restored.history.every((entry) => entry.shapes.find((item) => item.id === "hinged")?.rotationPivot?.join() === pivot.join())).toBe(true);
    // A pivot that is no point (a number that could not be written is null in JSON) does not keep the design shut: the body just has none.
    const damaged = mutateProject(bytes, (document) => {
      document.states.forEach((state) => state.nodes.forEach((node) => {
        const definition = node.definition as Record<string, unknown>;
        if (definition.rotationPivot) definition.rotationPivot = [null, 1, 2];
      }));
    });
    const opened = await importLylProject(damaged);
    expect(shapePivotWorld(opened.shapes[0])).toBeNull();
  });

  it("keeps what a group does with its parts when it is resized, and refuses another word (#526)", async () => {
    const keeping = shape("box", "group-1", { groupResize: "keepParts" });
    const stretching = shape("box", "group-2");
    const bytes = await exportLylProject(input([keeping, stretching]));
    const restored = await importLylProject(bytes);
    expect(restored.shapes.map((entry) => entry.groupResize)).toEqual(["keepParts", undefined]);
    const broken = mutateProject(bytes, (document) => {
      expect(JSON.stringify(document)).toContain("keepParts");
      document.states.forEach((state) => state.nodes.forEach((node) => {
        const definition = node.definition as Record<string, unknown>;
        if (definition.groupResize) definition.groupResize = "sideways";
      }));
    });
    await expect(importLylProject(broken)).rejects.toThrow(/groupResize/);
  });

  it("loads an old cylinder with mismatched width and depth as circular instead of refusing it", async () => {
    const legacyCylinder = shape("cylinder", "legacy-cylinder", { width: 24, depth: 15 });
    const exported = await exportLylProject(input([legacyCylinder]));
    const restored = await importLylProject(exported);

    expect(restored.shapes[0].width).toBe(24);
    expect(restored.shapes[0].depth).toBe(24);
  });

  it("preserves an oriented placement workplane", async () => {
    const placementWorkplane = placementWorkplaneFromSurface(
      { x: 12, y: 8, z: -3 },
      { x: 1, y: 0, z: 0 },
      { x: 0, y: 1, z: 0 },
    );
    const sketchPlacementWorkplane = placementWorkplaneFromSurface(
      { x: -4, y: 6, z: 9 },
      { x: 0, y: 0, z: -1 },
      { x: 1, y: 0, z: 0 },
    );
    const exported = await exportLylProject(input([shape("box")], {
      placementElevation: 0,
      placementWorkplane,
      sketchPlacementWorkplane,
    }));
    const restored = await importLylProject(exported);

    expect(restored.placementWorkplane).toEqual(placementWorkplane);
    expect(restored.sketchPlacementWorkplane).toEqual(sketchPlacementWorkplane);
  });

  it("preserves editable revolve sketch settings and generated geometry", async () => {
    const revolve = shape("mesh", "revolve-sketch", {
      name: "Sketch revolve",
      sketchOperation: "revolve",
      sketchRevolve: { startAngle: 25, sweepAngle: -220, sides: 48, quality: 8 },
      sketchProfile: {
        points: [{ id: "p1", x: -4, z: 0 }, { id: "p2", x: -8, z: 0 }, { id: "p3", x: -8, z: 16 }, { id: "p4", x: -4, z: 16 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p4", kind: "line" },
          { id: "s4", startId: "p4", endId: "p1", kind: "line" },
        ],
      },
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 16,
        baseDepth: 16,
        baseHeight: 16,
        triangleCount: 1,
        sourceFormat: "json",
      },
    });
    const restored = await importLylProject(await exportLylProject(input([revolve])));
    expect(restored.shapes[0].sketchOperation).toBe("revolve");
    expect(restored.shapes[0].sketchRevolve).toEqual(revolve.sketchRevolve);
    expect(restored.shapes[0].sketchProfile).toEqual(revolve.sketchProfile);
    expect(restored.shapes[0].importedMesh?.positions).toEqual(revolve.importedMesh?.positions);
  });

  it("keeps the inset of a face tool body and refuses a negative one", async () => {
    const pad = shape("mesh", "face-pad", {
      name: "Face extrusion",
      sketchOperation: "extrude",
      sketchProfile: {
        points: [{ id: "p1", x: 0, z: 0 }, { id: "p2", x: 40, z: 0 }, { id: "p3", x: 40, z: 30 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p1", kind: "line" },
        ],
        inset: { distance: 3, radius: 1.5 },
      },
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 40, baseDepth: 30, baseHeight: 3, triangleCount: 1, sourceFormat: "json" },
    });
    const restored = await importLylProject(await exportLylProject(input([pad])));
    expect(restored.shapes[0].sketchProfile?.inset).toEqual({ distance: 3, radius: 1.5 });
    const broken = { ...pad, sketchProfile: { ...pad.sketchProfile!, inset: { distance: -1, radius: 0 } } };
    await expect(importLylProject(await exportLylProject(input([broken])))).rejects.toThrow(/inset/);
  });

  it("opens a project whose sketch has a line without its point, and leaves that line out (#2259)", async () => {
    const plate = shape("mesh", "plate", {
      name: "Sketch extrusion",
      sketchOperation: "extrude",
      sketchProfile: {
        points: [{ id: "p1", x: 0, z: 0 }, { id: "p2", x: 40, z: 0 }, { id: "p3", x: 40, z: 30 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p1", kind: "line" },
          // What the editor saved after a click on a locked line: a start that was never added.
          { id: "s4", startId: "gone", endId: "p2", kind: "line" },
        ],
      },
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 40, baseDepth: 30, baseHeight: 3, triangleCount: 1, sourceFormat: "json" },
    });
    const restored = await importLylProject(await exportLylProject(input([plate])));
    expect(restored.shapes[0].sketchProfile?.points).toHaveLength(3);
    expect(restored.shapes[0].sketchProfile?.segments.map((segment) => segment.id)).toEqual(["s1", "s2", "s3"]);
  });

  it("keeps the side of a swept section on the path (#732) and its end size (#2263), and refuses what is neither", async () => {
    const sweep = shape("mesh", "rail", {
      name: "Sketch sweep",
      sketchOperation: "sweep",
      sketchProfile: {
        points: [{ id: "p1", x: 0, z: 0 }, { id: "p2", x: 10, z: 0 }, { id: "p3", x: 10, z: 6 }],
        segments: [
          { id: "s1", startId: "p1", endId: "p2", kind: "line" },
          { id: "s2", startId: "p2", endId: "p3", kind: "line" },
          { id: "s3", startId: "p3", endId: "p1", kind: "line" },
        ],
        sweepAnchor: "left",
      },
      importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: 10, baseDepth: 6, baseHeight: 3, triangleCount: 1, sourceFormat: "json" },
    });
    const restored = await importLylProject(await exportLylProject(input([sweep])));
    expect(restored.shapes[0].sketchProfile?.sweepAnchor).toBe("left");
    const middle = { ...sweep, sketchProfile: { ...sweep.sketchProfile!, sweepAnchor: "center" as const } };
    expect((await importLylProject(await exportLylProject(input([middle])))).shapes[0].sketchProfile?.sweepAnchor).toBeUndefined();
    const broken = { ...sweep, sketchProfile: { ...sweep.sketchProfile!, sweepAnchor: "top" as never } };
    await expect(importLylProject(await exportLylProject(input([broken])))).rejects.toThrow(/sweepAnchor/);
    const horn = { ...sweep, sketchProfile: { ...sweep.sketchProfile!, sweepEndSize: 30 } };
    expect((await importLylProject(await exportLylProject(input([horn])))).shapes[0].sketchProfile?.sweepEndSize).toBe(30);
    const same = { ...sweep, sketchProfile: { ...sweep.sketchProfile!, sweepEndSize: 100 } };
    expect((await importLylProject(await exportLylProject(input([same])))).shapes[0].sketchProfile?.sweepEndSize).toBeUndefined();
    const huge = { ...sweep, sketchProfile: { ...sweep.sketchProfile!, sweepEndSize: 900 } };
    await expect(importLylProject(await exportLylProject(input([huge])))).rejects.toThrow(/sweepEndSize/);
  });

  it("preserves nested groups, holes, intersection metadata, edge history, B-Rep, and undo/redo", async () => {
    const solid = shape("box", "solid", { x: 0 });
    // Ein Zylinder bleibt beim Laden immer kreisrund (canonicalizeShape) - die
    // sonst hier ueblichen ungleichen Breiten-/Tiefen-Vorgaben wuerden sonst
    // beim Rundreise-Vergleich stillschweigend angeglichen.
    const hole = shape("cylinder", "hole", { hole: true, color: "#b8c2cc", x: 4, depth: 20 });
    const group = shape("mesh", "group", {
      name: "Intersection",
      groupOperation: "intersection",
      groupedBaseWidth: 30,
      groupedBaseDepth: 30,
      groupedBaseHeight: 20,
      groupedShapes: [solid, hole],
      importedMesh: {
        positions: [0, 0, 0, 2, 0, 0, 0, 2, 0],
        normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
        baseWidth: 2,
        baseDepth: 1,
        baseHeight: 2,
        triangleCount: 1,
        sourceFormat: "json",
      },
      cadBrep: "BREP exact payload",
      edgeTreatments: [{ kind: "fillet", amount: 1.25, edgeCount: 3 }],
      edgeTreatmentHistory: [{
        id: "edge-history-1",
        createdAt: 1_700_000_050_000,
        feature: { kind: "fillet", amount: 1.25, edgeCount: 3 },
        before: shape("box", "group", { width: 30, depth: 30, height: 20 }),
      }],
    });
    const before = editorHistoryEntry([solid, hole], ["solid", "hole"]);
    const after = editorHistoryEntry([group], ["group"]);
    const exported = await exportLylProject(input([group], { history: [before, after], historyIndex: 1 }));
    const { document } = packageDocument(exported);

    expect(document.groups[0].operation).toBe("boolean-intersection");
    expect(document.features.some((feature) => feature.type === "fillet")).toBe(true);
    expect(document.exactCad).toHaveLength(1);

    const restored = await importLylProject(exported);
    expect(restored.history).toHaveLength(2);
    expect(restored.historyIndex).toBe(1);
    expect(restored.shapes[0].groupedShapes).toEqual([solid, hole]);
    expect(restored.shapes[0].groupOperation).toBe("intersection");
    expect(restored.shapes[0].cadBrep).toBe("BREP exact payload");
    expect(restored.shapes[0].edgeTreatmentHistory?.[0].before.kind).toBe("box");
  });

  it("saves deleted faces as their own operation and reads them back", async () => {
    const body = shape("box", "body", {
      cadBrep: "BREP exact payload",
      edgeTreatments: [{ kind: "deleteFace", amount: 0, edgeCount: 0, faceIds: [6], faceCount: 1 }],
    });
    const exported = await exportLylProject(input([body]));
    const { document } = packageDocument(exported);

    expect(document.features.map((feature) => feature.type)).toEqual(["delete-face"]);
    const restored = await importLylProject(exported);
    expect(restored.shapes[0].edgeTreatments).toEqual([{ kind: "deleteFace", amount: 0, edgeCount: 0, faceIds: [6], faceCount: 1 }]);
  });

  it("keeps a bundle a bundle, with its hole as a part and no cut", async () => {
    const plate = shape("box", "plate", { color: "#222222" });
    const logo = shape("box", "logo", { color: "#ffffff", width: 10, depth: 10 });
    const hole = shape("box", "bore", { hole: true, color: "#b8c2cc", x: 12, width: 6, depth: 6 });
    const bundle = shape("mesh", "bundle", {
      name: "Bundle",
      groupOperation: "bundle",
      groupedBaseWidth: 30,
      groupedBaseDepth: 30,
      groupedBaseHeight: 20,
      groupedShapes: [plate, logo, hole],
    });
    const exported = await exportLylProject(input([bundle]));
    // An index that says "subtraction" would promise a cut the bundle never makes.
    expect(packageDocument(exported).document.groups[0].operation).toBe("group");
    const restored = await importLylProject(exported);
    expect(restored.shapes[0].groupOperation).toBe("bundle");
    expect(restored.shapes[0].groupedShapes).toEqual([plate, logo, hole]);
    expect(restored.shapes[0].importedMesh).toBeUndefined();
  });

  it("repairs duplicate descendant IDs from legacy shallow-copied groups during export", async () => {
    const roof = shape("roundRoof", "round-roof-shared-child");
    const box = shape("box", "box-shared-child");
    const original = shape("mesh", "group-original", { groupedShapes: [roof, box] });
    const duplicate = { ...original, id: "group-copy", x: 30 };
    const history = [
      editorHistoryEntry([original], [original.id]),
      editorHistoryEntry([original, duplicate], [duplicate.id]),
    ];

    const exported = await exportLylProject(input([original, duplicate], { history, historyIndex: 1 }));
    const restored = await importLylProject(exported);
    const collectIds = (entry: WorkplaneShape): string[] => [
      entry.id,
      ...(entry.groupedShapes ?? []).flatMap(collectIds),
    ];
    const restoredIds = restored.shapes.flatMap(collectIds);

    expect(original.groupedShapes?.[0].id).toBe(duplicate.groupedShapes?.[0].id);
    expect(restored.shapes.map((entry) => entry.id)).toEqual(["group-original", "group-copy"]);
    expect(new Set(restoredIds).size).toBe(restoredIds.length);
    expect(restored.history).toHaveLength(2);
    expect(restored.historyIndex).toBe(1);
  });

  it("preserves every silently packaged undo and redo action", async () => {
    const created = shape("box", "history-box", { width: 20, depth: 20, x: 0 });
    const resized = { ...created, width: 30 };
    const moved = { ...resized, x: 18 };
    const history = [
      editorHistoryEntry([created], ["history-box"]),
      editorHistoryEntry([resized], ["history-box"]),
      editorHistoryEntry([moved], ["history-box"]),
    ];

    const restored = await importLylProject(await exportLylProject(input([resized], {
      history,
      historyIndex: 1,
      compressionLevel: 1,
    })));

    expect(restored.history).toHaveLength(3);
    expect(restored.historyIndex).toBe(1);
    expect(restored.history[0].shapes[0]).toMatchObject({ width: 20, x: 0 });
    expect(restored.history[1].shapes[0]).toMatchObject({ width: 30, x: 0 });
    expect(restored.history[2].shapes[0]).toMatchObject({ width: 30, x: 18 });
    expect(restored.shapes[0]).toMatchObject({ width: 30, x: 0 });
  });

  it("reopens a project that holds an imported 3MF source", async () => {
    const asset = await projectAssetFromBytes("plate.3mf", "3mf", strToU8("PK 3mf source"));
    const importedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat: "3mf",
      assetId: asset.id,
    };
    const exported = await exportLylProject(input([shape("mesh", "plate", { importedMesh })], { assets: [asset] }));
    const restored = await importLylProject(exported, {
      sourceImporter: async () => ({ ...importedMesh, assetId: undefined }),
    });

    expect(restored.assets.map((entry) => entry.sourceFormat)).toContain("3mf");
    expect(restored.shapes).toHaveLength(1);
  });

  it("stores one original source asset for repeated imported instances and regenerates it once", async () => {
    const sourceBytes = strToU8("solid source");
    const asset = await projectAssetFromBytes("shared.stl", "stl", sourceBytes);
    const importedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat: "stl",
      assetId: asset.id,
    };
    const instances = [
      shape("mesh", "instance-a", { importedMesh, x: 0 }),
      shape("mesh", "instance-b", { importedMesh, x: 30 }),
    ];
    const exported = await exportLylProject(input(instances, { assets: [asset] }));
    const { document } = packageDocument(exported);
    let importCalls = 0;
    const restored = await importLylProject(exported, {
      sourceImporter: async () => {
        importCalls += 1;
        return { ...importedMesh, assetId: undefined };
      },
    });

    expect(document.assets.filter((entry) => entry.kind === "source")).toHaveLength(1);
    expect(document.assets.filter((entry) => entry.kind === "derived-mesh")).toHaveLength(0);
    expect(restored.assets).toHaveLength(1);
    expect(restored.shapes[0].importedMesh?.assetId).toBe(restored.shapes[1].importedMesh?.assetId);
    expect(importCalls).toBe(1);
  });

  it("exports and imports source-backed projects without Web Crypto", async () => {
    const sourceBytes = strToU8("solid http source");
    const asset = await projectAssetFromBytes("http.stl", "stl", sourceBytes);
    const importedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat: "stl",
      assetId: asset.id,
    };
    vi.stubGlobal("crypto", {});

    const exported = await exportLylProject(input([shape("mesh", "http-object", { importedMesh })], { assets: [asset] }));
    const restored = await importLylProject(exported, {
      sourceImporter: async () => ({ ...importedMesh, assetId: undefined }),
    });

    expect(packageDocument(exported).document.assets[0].sha256).toBe(asset.sha256);
    expect(restored.assets[0].sha256).toBe(asset.sha256);
    expect(restored.shapes[0].importedMesh?.assetId).toBe(restored.assets[0].id);
  });

  it("shares decoded derived-mesh arrays across restored history states", async () => {
    const importedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      normals: [0, 0, 1, 0, 0, 1, 0, 0, 1],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat: "json",
    };
    const before = shape("mesh", "derived-history", { importedMesh, x: 0 });
    const after = { ...before, x: 20 };
    const history = [editorHistoryEntry([before], []), editorHistoryEntry([after], [after.id])];

    const restored = await importLylProject(await exportLylProject(input([after], { history, historyIndex: 1 })));
    const firstPositions = restored.history[0].shapes[0].importedMesh?.positions;
    const secondPositions = restored.history[1].shapes[0].importedMesh?.positions;

    expect(firstPositions).toBe(secondPositions);
    expect(restored.shapes[0].importedMesh?.positions).toBe(secondPositions);
  });

  it.each(["svg", "step"] as const)("stores and restores original %s sources", async (sourceFormat) => {
    const asset = await projectAssetFromBytes(`source.${sourceFormat}`, sourceFormat, strToU8(`${sourceFormat} source`));
    const importedMesh: NonNullable<WorkplaneShape["importedMesh"]> = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat,
      assetId: asset.id,
      ...(sourceFormat === "step" ? { brepStep: "exact STEP" } : {}),
    };
    const exported = await exportLylProject(input([shape("mesh", `${sourceFormat}-object`, { importedMesh })], { assets: [asset] }));
    const { document } = packageDocument(exported);
    const restored = await importLylProject(exported, { sourceImporter: async () => importedMesh });

    expect(document.assets.filter((entry) => entry.kind === "source")).toHaveLength(1);
    expect(document.assets.filter((entry) => entry.kind === "derived-mesh")).toHaveLength(0);
    expect(restored.assets[0].sourceFormat).toBe(sourceFormat);
    expect(restored.shapes[0].importedMesh?.sourceFormat).toBe(sourceFormat);
    if (sourceFormat === "step") expect(document.exactCad[0].importedStepAssetId).toBeTruthy();
  });

  it("deduplicates and restores reference images stored in sketches and image plates", async () => {
    const dataUrl = "data:image/png;base64,AAECAwQ=";
    const imageShape = shape("sketch", "sketch-images", {
      imagePlate: { dataUrl, mimeType: "image/png", pixelWidth: 2, pixelHeight: 2 },
      sketchProfile: {
        points: [
          { id: "p1", x: 0, z: 0 },
          { id: "p2", x: 10, z: 0 },
          { id: "p3", x: 0, z: 10 },
        ],
        segments: [
          { id: "s1", startId: "p1", endId: "p2" },
          { id: "s2", startId: "p2", endId: "p3" },
          { id: "s3", startId: "p3", endId: "p1" },
        ],
        images: [{
          id: "image-1",
          name: "Reference",
          dataUrl,
          mimeType: "image/png",
          pixelWidth: 2,
          pixelHeight: 2,
          x: 0,
          z: 0,
          width: 10,
          depth: 10,
          lockAspect: true,
          locked: true,
        }],
      },
    });
    const exported = await exportLylProject(input([imageShape]));
    const { document } = packageDocument(exported);
    const restored = await importLylProject(exported);

    expect(document.assets.filter((entry) => entry.kind === "image")).toHaveLength(1);
    expect(restored.shapes[0].imagePlate?.dataUrl).toBe(dataUrl);
    expect(restored.shapes[0].sketchProfile?.images?.[0].dataUrl).toBe(dataUrl);
    expect(restored.shapes[0].sketchProfile?.images?.[0].locked).toBe(true);
  });

  it("deduplicates derived geometry when legacy imported objects share one mesh", async () => {
    const mesh = {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: 1,
      baseDepth: 1,
      baseHeight: 1,
      triangleCount: 1,
      sourceFormat: "json" as const,
    };
    const exported = await exportLylProject(input([
      shape("mesh", "legacy-a", { importedMesh: mesh }),
      shape("mesh", "legacy-b", { importedMesh: mesh }),
    ]));
    const { document } = packageDocument(exported);
    const restored = await importLylProject(exported);

    expect(document.assets.filter((entry) => entry.kind === "derived-mesh")).toHaveLength(1);
    expect(restored.shapes[0].importedMesh?.positions).toEqual(mesh.positions);
    expect(restored.shapes[1].importedMesh?.positions).toEqual(mesh.positions);
  });

  it("exports in a far-western timezone without underflowing the ZIP 1980 date floor", async () => {
    // ZIP stores entry mtimes as DOS dates, and fflate encodes them with local-time
    // getters, rejecting years outside 1980-2099 with "date not in range 1980-2099".
    // A UTC-pinned epoch rolls back to 1979 west of UTC, so exercise the fix under the
    // most extreme western offset. Node re-reads process.env.TZ per Date operation.
    const originalTz = process.env.TZ;
    process.env.TZ = "Etc/GMT+12";
    try {
      const exported = await exportLylProject(input([shape("box")]));
      const restored = await importLylProject(exported);
      expect(restored.shapes[0].kind).toBe("box");
    } finally {
      if (originalTz === undefined) delete process.env.TZ;
      else process.env.TZ = originalTz;
    }
  });

  it("writes compact project data that stays compatible with the reader limit", async () => {
    const exported = await exportLylProject(input([shape("box")]));
    const { files, document } = packageDocument(exported);
    const projectJson = strFromU8(files["project.json"]);

    expect(projectJson).toBe(JSON.stringify(document));
    await expect(importLylProject(exported)).resolves.toMatchObject({ projectName: "Round trip" });
  });

  it("refuses to create an .lyl package that its reader cannot reopen", async () => {
    const oversizedName = "x".repeat(LYL_LIMITS.projectJsonBytes);

    await expect(exportLylProject(input([shape("box")], { projectName: oversizedName })))
      .rejects.toThrow("Project data exceeds the 64 MB project file limit");
  });

  it("migrates the documented v0 JSON project without changing IDs", async () => {
    const box = shape("box", "legacy-box");
    const legacy = strToU8(JSON.stringify({
      schema: LYL_SCHEMA_ID,
      formatVersion: 0,
      project: { id: "legacy-project", name: "Legacy", createdAt: 100, modifiedAt: 200 },
      shapes: [box],
      workspace: DEFAULT_WORKPLANE_WORKSPACE,
      snapGrid: "0.5 mm",
    }));

    const restored = await importLylProject(legacy);

    expect(restored.migratedFromVersion).toBe(0);
    expect(restored.sourceProjectId).toBe("legacy-project");
    expect(restored.shapes[0].id).toBe("legacy-box");
    expect(restored.snapGrid).toBe("0.5 mm");
  });

  it("rejects unsupported future versions before restoring any state", async () => {
    const exported = await exportLylProject(input([shape("box")]));
    const future = mutateProject(exported, (document) => {
      (document as { formatVersion: number }).formatVersion = LYL_NEWEST_READABLE_FORMAT_VERSION + 1;
    });

    await expect(importLylProject(future)).rejects.toThrow("requires a newer layerling version");
  });

  it("rejects missing references, duplicate IDs, cyclic groups, unknown operations, and corrupt assets", async () => {
    const twoShapes = await exportLylProject(input([shape("box", "one"), shape("box", "two")]));
    const missing = mutateProject(twoShapes, (document) => {
      document.states[0].rootNodeIds[0] = "missing-node";
    });
    await expect(importLylProject(missing)).rejects.toThrow("missing node");

    const duplicate = mutateProject(twoShapes, (document) => {
      const [first, second] = document.states[0].nodes;
      second.objectId = first.objectId;
      second.definition.id = first.objectId;
    });
    await expect(importLylProject(duplicate)).rejects.toThrow("duplicate object ID");

    const grouped = await exportLylProject(input([shape("mesh", "group-cycle", {
      groupedShapes: [shape("box", "child-a"), shape("box", "child-b")],
    })]));
    const cyclic = mutateProject(grouped, (document) => {
      const root = document.states[0].nodes.find((node) => node.objectId === "group-cycle")!;
      root.groupedShapeNodeIds = [root.nodeId];
    });
    await expect(importLylProject(cyclic)).rejects.toThrow("Cyclic group");

    const unknownOperation = mutateProject(grouped, (document) => {
      document.features[0].type = "unsupported-operation";
    });
    await expect(importLylProject(unknownOperation)).rejects.toThrow("Unknown operation type");

    const legacyMesh = await exportLylProject(input([shape("mesh", "mesh", {
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 1,
        baseDepth: 1,
        baseHeight: 1,
        triangleCount: 1,
        sourceFormat: "json",
      },
    })]));
    const { files, document } = packageDocument(legacyMesh);
    const asset = document.assets.find((entry) => entry.kind === "derived-mesh")!;
    files[asset.path][20] ^= 0xff;
    await expect(importLylProject(zipSync(files))).rejects.toThrow("integrity check");
  });

  it("stores display edges once instead of repeating them in every undo state", async () => {
    const edges = displayEdges(4);
    const placed = shape("box", "cad-box", { cadDisplayEdges: edges, cadDisplayEdgesVersion: 2 });
    const moved = { ...placed, x: placed.x + 5 };
    const movedAgain = { ...moved, x: moved.x + 5 };
    const history = [placed, moved, movedAgain].map((state) => editorHistoryEntry([state], []));

    const exported = await exportLylProject(input([movedAgain], { history, historyIndex: 2 }));
    const { document } = packageDocument(exported);
    const edgeAssets = document.assets.filter((entry) => entry.kind === "display-edges");

    expect(document.states).toHaveLength(3);
    expect(edgeAssets).toHaveLength(1);
    document.states.forEach((state) => state.nodes.forEach((node) => {
      expect(node.definition.cadDisplayEdges).toBeUndefined();
      expect(node.cadDisplayEdgesAssetId).toBe(edgeAssets[0].id);
    }));

    const restored = await importLylProject(exported);
    expect(restored.shapes[0].cadDisplayEdges).toEqual(edges);
    expect(restored.shapes[0].cadDisplayEdgesVersion).toBe(2);
    expect(restored.history).toHaveLength(3);
    restored.history.forEach((entry) => {
      expect(entry.shapes[0].cadDisplayEdges).toBe(restored.shapes[0].cadDisplayEdges);
    });
  });

  it("keeps an empty display edge list inline and restores it unchanged", async () => {
    const exported = await exportLylProject(input([shape("box", "cad-box", { cadDisplayEdges: [], cadDisplayEdgesVersion: 2 })]));
    const { document } = packageDocument(exported);

    expect(document.assets.filter((entry) => entry.kind === "display-edges")).toHaveLength(0);
    expect((await importLylProject(exported)).shapes[0].cadDisplayEdges).toEqual([]);
  });

  it("encodes and hashes unchanged resources only once across repeated saves", async () => {
    const project = input([shape("box", "cad-box", { cadDisplayEdges: displayEdges(6), cadDisplayEdgesVersion: 2 })], {
      assets: [await projectAssetFromBytes("cube.stl", "stl", strToU8("solid cube\nendsolid cube\n"))],
    });
    const meshed = shape("mesh", "baked", {
      importedMesh: {
        positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
        baseWidth: 1,
        baseDepth: 1,
        baseHeight: 1,
        triangleCount: 1,
        sourceFormat: "json",
      },
    });
    const shapes = [...project.shapes, meshed];
    const repeated = { ...project, shapes, history: [editorHistoryEntry(shapes, [])], historyIndex: 0 };

    const first = await exportLylProject(repeated);
    const digest = vi.spyOn(globalThis.crypto.subtle, "digest");
    try {
      const second = await exportLylProject(repeated);
      expect(digest).not.toHaveBeenCalled();
      expect(strFromU8(packageDocument(second).files["project.json"])).toBe(strFromU8(packageDocument(first).files["project.json"]));
    } finally {
      digest.mockRestore();
    }
  });

  /*
   * Notizen sind kein Koerper: Sie stehen neben den Knoten eines Standes, nicht
   * darin. Ein Leser, der sie nicht kennt, uebergeht das Feld und oeffnet die
   * Datei trotzdem - das ist der Preis dafuer, dass die Formatnummer bleibt.
   */
  it("carries notes through a round trip, pinned and free", async () => {
    const pinned = { id: "note-1", text: "Hier 4,2 aufreiben", x: 4, y: 6, z: 8, anchor: { shapeId: "box-1", normalized: [0.5, 0.5, 0.5] as [number, number, number] } };
    const free = { id: "note-2", text: "Stützen nicht vergessen", x: -20, y: 0, z: 12, collapsed: true };
    const shapes = [shape("box")];
    const exported = await exportLylProject(input(shapes, {
      notes: [pinned, free],
      history: [editorHistoryEntry(shapes, [], [pinned, free])],
    }));

    const { document } = packageDocument(exported);
    expect(document.states[0].notes).toEqual([pinned, free]);

    const restored = await importLylProject(exported);
    expect(restored.notes).toEqual([pinned, free]);
    expect(restored.history[restored.historyIndex].notes).toEqual([pinned, free]);
  });

  it("carries a reference point through a round trip next to a note", async () => {
    const note = { id: "note-1", text: "Hier", x: 1, y: 2, z: 3 };
    const point = { id: "note-2", text: "", x: 10, y: 8, z: -20, kind: "point" as const };
    const shapes = [shape("box")];
    const exported = await exportLylProject(input(shapes, {
      notes: [note, point],
      history: [editorHistoryEntry(shapes, [], [note, point])],
    }));
    const restored = await importLylProject(exported);
    expect(restored.notes).toEqual([note, point]);
    expect(restored.history[restored.historyIndex].notes).toEqual([note, point]);
  });

  it("writes no note field into a design that has none", async () => {
    const { document } = packageDocument(await exportLylProject(input([shape("box")])));
    expect(document.states[0]).not.toHaveProperty("notes");
  });

  it("keeps two states apart that differ only in a note", async () => {
    const shapes = [shape("box")];
    const first = editorHistoryEntry(shapes, []);
    const second = editorHistoryEntry(shapes, [], [{ id: "note-1", text: "Zweiter Stand", x: 0, y: 0, z: 0 }]);
    const exported = await exportLylProject(input(shapes, {
      notes: second.notes,
      history: [first, second],
      historyIndex: 1,
    }));

    const { document } = packageDocument(exported);
    // Gleiche Koerper, aber zwei Staende - sonst faende das Rueckgaengig zurueck
    // in einen Stand, in dem die Notiz schon da ist.
    expect(document.states).toHaveLength(2);
    const restored = await importLylProject(exported);
    expect(restored.history[0].notes).toBeUndefined();
    expect(restored.history[1].notes).toHaveLength(1);
  });

  it("opens a design whose notes are damaged instead of refusing it", async () => {
    const shapes = [shape("box")];
    const exported = await exportLylProject(input(shapes, {
      notes: [{ id: "note-1", text: "gut", x: 0, y: 0, z: 0 }],
      history: [editorHistoryEntry(shapes, [], [{ id: "note-1", text: "gut", x: 0, y: 0, z: 0 }])],
    }));
    const broken = mutateProject(exported, (document) => {
      (document.states[0] as { notes?: unknown }).notes = [{ id: "note-1", text: "gut", x: 0, y: 0, z: 0 }, 42, null];
    });

    const restored = await importLylProject(broken);
    expect(restored.notes).toHaveLength(1);
  });

  it("rejects a display edge reference that does not resolve to an edge asset", async () => {
    const exported = await exportLylProject(input([shape("box", "cad-box", { cadDisplayEdges: displayEdges(3), cadDisplayEdgesVersion: 2 })]));
    const broken = mutateProject(exported, (document) => {
      document.states[0].nodes[0].cadDisplayEdgesAssetId = "display-edges-missing";
    });

    await expect(importLylProject(broken)).rejects.toThrow("missing display edge asset");
  });
});

describe("history timestamps", () => {
  it("keeps what a lid remembers of its body, and refuses a link that is none", async () => {
    const link = { body: "box-1", options: { type: "plug", labelSide: "inside", labels: ["M3", "", "M5"] }, parts: ["pin-1"], rooms: [[-20, -10], [20, -10], [0, 15]] as [number, number][], up: [0, -1, 0] as [number, number, number] };
    const lid = shape("box", "lid-1", { lidFor: link });
    const restored = await importLylProject(await exportLylProject(input([shape("box", "box-1"), lid])));
    expect(restored.shapes[1].lidFor).toEqual(link);
    expect(restored.shapes[0].lidFor).toBeUndefined();
    for (const broken of [
      { body: "", options: {} },
      { body: "box-1", options: [] },
      { body: "box-1", options: {}, parts: [1] },
      { body: "box-1", options: {}, rooms: [[1, "a"]] },
      { body: "box-1", options: {}, up: [0, 1] },
      { body: "box-1", options: {}, up: [0, 2, 0] },
      "box-1",
    ]) {
      await expect(importLylProject(await exportLylProject(input([{ ...lid, lidFor: broken as unknown as WorkplaneShape["lidFor"] }])))).rejects.toThrow(/lidFor/);
    }
  });

  it("keeps the box a loose insert belongs to, and refuses a link that is none", async () => {
    const insert = shape("box", "insert-1", { insertFor: { body: "box-1" } });
    const restored = await importLylProject(await exportLylProject(input([shape("box", "box-1"), insert])));
    expect(restored.shapes[1].insertFor).toEqual({ body: "box-1" });
    for (const broken of [{ body: "" }, { body: 4 }, "box-1", []]) {
      await expect(importLylProject(await exportLylProject(input([{ ...insert, insertFor: broken as unknown as WorkplaneShape["insertFor"] }])))).rejects.toThrow(/insertFor/);
    }
  });

  it("round-trips the time a state was recorded and tolerates states without one", async () => {
    const before = editorHistoryEntry([shape("box")], []);
    const after = editorHistoryEntry([shape("box", "box-1", { x: 40 })], [], [], undefined, Date.UTC(2026, 9, 7, 12, 30));
    const exported = await exportLylProject(input([shape("box", "box-1", { x: 40 })], { history: [before, after], historyIndex: 1 }));
    const document = JSON.parse(strFromU8(unzipSync(exported)["project.json"])) as LylProjectDocumentV1;

    expect(document.history.entries[0].recordedAt).toBeUndefined();
    expect(document.history.entries[1].recordedAt).toBe("2026-10-07T12:30:00.000Z");

    const restored = await importLylProject(exported);
    expect(restored.history[0].at).toBeUndefined();
    expect(restored.history[1].at).toBe(Date.UTC(2026, 9, 7, 12, 30));
  });
});

// A history at its limit drops its oldest step with every new one, and every state moves down a place (29.11.2026).
describe("a history that rolls on", () => {
  const stateOf = (index: number) => [shape("box", "box-1", { x: index }), shape("cylinder", "cylinder-1", { z: index * 2, cadBrep: `BREP of state ${index}` })];
  const serializedStates = (spy: ReturnType<typeof vi.spyOn>) => spy.mock.calls.filter(([value]) => Boolean(value) && typeof value === "object" && "objectType" in (value as object)).length;

  it("serializes only the new state, and writes the very file a first save of that history writes", async () => {
    const entries = [0, 1, 2, 3, 4].map((index) => editorHistoryEntry(stateOf(index), []));
    const first = entries.slice(0, 4);
    await exportLylProject(input(first[3].shapes, { history: first, historyIndex: 3 }));
    // One step on: the oldest is gone, so every state that stays has moved down a place.
    const rolled = entries.slice(1, 5);
    const stringify = vi.spyOn(JSON, "stringify");
    const warm = await exportLylProject(input(rolled[3].shapes, { history: rolled, historyIndex: 3 }));
    // The two bodies of the new state, each written for itself.
    expect(serializedStates(stringify)).toBe(2);
    stringify.mockRestore();
    // The same history from shapes nothing has seen yet: nothing remembered, everything made anew.
    const fresh = [1, 2, 3, 4].map((index) => editorHistoryEntry(stateOf(index), []));
    const cold = await exportLylProject(input(fresh[3].shapes, { history: fresh, historyIndex: 3 }));
    const warmFiles = unzipSync(warm);
    const coldFiles = unzipSync(cold);
    expect(Object.keys(warmFiles).sort()).toEqual(Object.keys(coldFiles).sort());
    expect(strFromU8(warmFiles["project.json"])).toBe(strFromU8(coldFiles["project.json"]));
    const { document } = packageDocument(warm);
    expect(document.states.map((state) => state.id)).toEqual(["state-1", "state-2", "state-3", "state-4"]);
    expect(document.states.every((state) => state.nodes.every((node) => node.nodeId.startsWith(`${state.id}/object/`)))).toBe(true);
    expect(document.sceneStateId).toBe("state-4");
    const restored = await importLylProject(warm);
    expect(restored.history.map((entry) => entry.shapes[0].x)).toEqual([1, 2, 3, 4]);
  });

  it("keeps the indexes of the active state right when it is active again under another id", async () => {
    const sketchState = (index: number) => [shape("box", "box-1", { x: index }), shape("box", "group-1", { groupedShapes: [shape("box", "part-a"), shape("cylinder", "part-b", { hole: true })] })];
    const entries = [0, 1, 2].map((index) => editorHistoryEntry(sketchState(index), []));
    // Active as the third state first, then - one step dropped - as the second.
    await exportLylProject(input(entries[2].shapes, { history: entries, historyIndex: 2 }));
    await exportLylProject(input(entries[2].shapes, { history: entries, historyIndex: 2 }));
    const rolled = entries.slice(1);
    const { document } = packageDocument(await exportLylProject(input(rolled[1].shapes, { history: rolled, historyIndex: 1 })));
    expect(document.sceneStateId).toBe("state-2");
    expect(document.groups.length).toBeGreaterThan(0);
    expect(document.groups.every((group) => group.nodeId.startsWith("state-2/") && group.memberNodeIds.every((id) => id.startsWith("state-2/")))).toBe(true);
  });
});

describe("a design read back shares what its history states share", () => {
  it("makes the text of a stored body and the address of a stored picture once, however many states name them", async () => {
    const brep = `BREP ${"exact body ".repeat(4000)}`;
    const dataUrl = `data:image/png;base64,${Buffer.from(Uint8Array.from({ length: 6000 }, (_unused, index) => index % 251)).toString("base64")}`;
    const stateOf = (index: number) => [
      shape("box", "body-1", { x: index, cadBrep: brep }),
      shape("box", "plate-1", { z: index, imagePlate: { dataUrl, mimeType: "image/png", pixelWidth: 2, pixelHeight: 2 } }),
    ];
    const entries = [0, 1, 2, 3, 4, 5].map((index) => editorHistoryEntry(stateOf(index), []));
    const bytes = await exportLylProject(input(entries[5].shapes, { history: entries, historyIndex: 5 }));
    const decode = vi.spyOn(TextDecoder.prototype, "decode");
    const encode = vi.spyOn(globalThis, "btoa");
    const restored = await importLylProject(bytes);
    const brepDecodes = decode.mock.results.filter((result) => result.value === brep).length;
    const pictureEncodes = encode.mock.results.filter((result) => typeof result.value === "string" && dataUrl.endsWith(result.value)).length;
    decode.mockRestore();
    encode.mockRestore();
    expect(restored.history).toHaveLength(6);
    for (const entry of restored.history) {
      expect(entry.shapes[0].cadBrep).toBe(brep);
      expect(entry.shapes[1].imagePlate?.dataUrl).toBe(dataUrl);
    }
    expect(brepDecodes).toBe(1);
    expect(pictureEncodes).toBe(1);
  });
});
