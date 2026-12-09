import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { sizedShapesForSelection } from "@/lib/alignSize";
import { packOntoPlates } from "@/lib/buildPlates";
import { decodeClipboardPayload, encodeClipboardPayload } from "@/lib/clipboardPayload";
import { separateParts } from "@/lib/clearanceCheck";
import { cloneJsonShape, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { offersIconLayers, offersTextLayers } from "@/lib/editorTextTags";
import { shapesWithColorReplaced } from "@/lib/exportColors";
import type { MeshData } from "@/lib/editorMeshCore";
import { withCavitiesJoined } from "@/lib/meshPartCount";
import { bedOverhangs } from "@/lib/printBed";
import { canTakeGroupRotationAsZero } from "@/lib/rotationZero";
import { carryPreservedShapeMetadata } from "@/lib/shapeMetadataCarry";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 31, fork F: CAD bodies, plates, separating parts, metadata kept through rebuilds.
 */

const box = (id: string, x: number, z = 0, width = 20, depth = 10, height = 10, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#ff0000", x, z, elevation: 0, size: Math.max(width, depth), width, depth, height, rotation: 0, ...extra,
});

/** An axis-aligned cube's 12 triangles, wound outward (or inward with `inward`), its corners from `offset`. */
function cubeMesh(size: number, centre: [number, number, number], inward = false, offset = 0) {
  const h = size / 2;
  const v: [number, number, number][] = [];
  for (const x of [-h, h]) for (const y of [-h, h]) for (const z of [-h, h]) v.push([centre[0] + x, centre[1] + y, centre[2] + z]);
  // Corners: index = xi*4 + yi*2 + zi.
  const quads = [[0, 1, 3, 2], [4, 6, 7, 5], [0, 4, 5, 1], [2, 3, 7, 6], [0, 2, 6, 4], [1, 5, 7, 3]];
  const faces: [number, number, number][] = [];
  for (const [a, b, c, d] of quads) {
    faces.push([a + offset, b + offset, c + offset], [a + offset, c + offset, d + offset]);
  }
  return { vertices: v, faces: inward ? faces.map(([a, b, c]) => [a, c, b] as [number, number, number]) : faces };
}

function joinMeshes(...parts: Array<{ vertices: [number, number, number][]; faces: [number, number, number][] }>): MeshData {
  const vertices: [number, number, number][] = [];
  const faces: [number, number, number][] = [];
  for (const part of parts) {
    const base = vertices.length;
    vertices.push(...part.vertices);
    faces.push(...part.faces.map(([a, b, c]) => [a + base, b + base, c + base] as [number, number, number]));
  }
  return { name: "test", vertices, faces };
}

const componentsByCube = (mesh: MeshData) => {
  const count = mesh.faces.length / 12;
  return Array.from({ length: count }, (_, cube) => Array.from({ length: 12 }, (_, face) => cube * 12 + face));
};

describe("Round 31, 33.2: Separate parts keeps a closed cavity with its body", () => {
  it("joins an inward-wound inner shell to the body around it", () => {
    const mesh = joinMeshes(cubeMesh(20, [0, 0, 0]), cubeMesh(10, [0, 0, 0], true));
    // A sign check that the outer cube is wound outward: its volume as stored is positive.
    expect(withCavitiesJoined(mesh, componentsByCube(mesh), 1e-4)).toHaveLength(1);
  });

  it("keeps a body lying inside another, wound the same way, as a part of its own", () => {
    const mesh = joinMeshes(cubeMesh(20, [0, 0, 0]), cubeMesh(10, [0, 0, 0]));
    expect(withCavitiesJoined(mesh, componentsByCube(mesh), 1e-4)).toHaveLength(2);
  });

  it("keeps two bodies side by side apart, and an inward shell that lies outside every body alone", () => {
    const apart = joinMeshes(cubeMesh(10, [0, 0, 0]), cubeMesh(10, [30, 0, 0]));
    expect(withCavitiesJoined(apart, componentsByCube(apart), 1e-4)).toHaveLength(2);
    const outside = joinMeshes(cubeMesh(10, [0, 0, 0]), cubeMesh(5, [30, 0, 0], true));
    expect(withCavitiesJoined(outside, componentsByCube(outside), 1e-4)).toHaveLength(2);
  });

  it("gives each hollow body its own cavity", () => {
    const mesh = joinMeshes(cubeMesh(20, [0, 0, 0]), cubeMesh(10, [0, 0, 0], true), cubeMesh(20, [50, 0, 0]), cubeMesh(10, [50, 0, 0], true));
    const groups = withCavitiesJoined(mesh, componentsByCube(mesh), 1e-4);
    expect(groups).toHaveLength(2);
    expect(groups.map((group) => group.length)).toEqual([24, 24]);
    expect(groups[0]).toContain(12);
    expect(groups[1]).toContain(36);
  });
});

describe("Round 31, 33.3: the clearance check's parts", () => {
  it("puts a cavity in the body it lies in, not in a smaller body whose box holds it", async () => {
    const runtime = await Module();
    runtime.setup();
    const created: Array<{ delete(): void }> = [];
    const cube = (size: number, at: [number, number, number]) => {
      const solid = runtime.Manifold.cube([size, size, size], true).translate(at);
      created.push(solid);
      return solid;
    };
    // A hollow box 40 mm, and an L of two bars whose box holds the cavity but which does not hold it.
    const hollow = cube(40, [0, 0, 0]).subtract(cube(10, [8, 8, 8]));
    created.push(hollow);
    const lBar1 = runtime.Manifold.cube([60, 4, 4], false).translate([-30, -30, -30]);
    const lBar2 = runtime.Manifold.cube([4, 60, 60], false).translate([-30, -30, -30]);
    const l = lBar1.add(lBar2);
    created.push(lBar1, lBar2, l);
    const both = runtime.Manifold.compose([hollow, l]);
    created.push(both);
    const parts = separateParts(runtime as never, both as never, created as never);
    expect(parts).toHaveLength(2);
    // The L keeps its 32 triangles; the hollow box's 12 take the cavity's 12 (by its box alone the L got it).
    expect(parts.map((part) => part.numTri()).sort((a, b) => a - b)).toEqual([24, 32]);
    created.forEach((each) => each.delete());
  });
});

describe("Round 31, 34: plates", () => {
  it("does not warn an upright box as too tall beside a turned ball whose box sinks below the plate", () => {
    const ball: WorkplaneShape = { ...box("ball", 0, 0, 100, 100, 100), kind: "sphere", rotationX: 45 };
    const tower: WorkplaneShape = box("tower", 120, 0, 10, 10, 100);
    expect(bedOverhangs([ball, tower], 300, 300, 105)).toEqual([]);
    expect(bedOverhangs([ball, tower], 300, 300, 95).map((overhang) => overhang.shape.id).sort()).toEqual(["ball", "tower"]);
  });

  it("packs a loose hole reaching past its body with it, so no neighbour lands in it", () => {
    const workspace = { width: 200, depth: 200, plates: 1, platesPerRow: 1 } as never;
    const body = box("body", 0, 0, 40, 40, 10);
    // The hole stands 15 mm out of the body's right side.
    const hole = box("hole", 25, 0, 20, 10, 20, { hole: true });
    const other = box("other", 60, 60, 40, 40, 10);
    const ids = new Set(["body", "hole", "other"]);
    const packed = packOntoPlates(workspace, [body, hole, other], ids);
    const byId = new Map(packed.shapes.map((shape) => [shape.id, shape]));
    const movedHole = byId.get("hole")!;
    const movedBody = byId.get("body")!;
    expect(movedHole.x - movedBody.x).toBeCloseTo(25, 6);
    expect(movedHole.z - movedBody.z).toBeCloseTo(0, 6);
    const otherBox = byId.get("other")!;
    const holeBox = { minX: movedHole.x - 10, maxX: movedHole.x + 10, minZ: movedHole.z - 5, maxZ: movedHole.z + 5 };
    const otherFoot = { minX: otherBox.x - 20, maxX: otherBox.x + 20, minZ: otherBox.z - 20, maxZ: otherBox.z + 20 };
    const overlaps = holeBox.minX < otherFoot.maxX && holeBox.maxX > otherFoot.minX && holeBox.minZ < otherFoot.maxZ && holeBox.maxZ > otherFoot.minZ;
    expect(overlaps).toBe(false);
  });
});

describe("Round 31, 35: clipboard fonts and fixed-size parts", () => {
  it("carries the own fonts of a copy and reads them back", () => {
    const text = encodeClipboardPayload("[{\"id\":\"a\"}]", 5, "[{\"id\":\"font-1\"}]");
    expect(decodeClipboardPayload(text)).toEqual({ copiedAt: 5, shapes: [{ id: "a" }], fonts: [{ id: "font-1" }] });
    expect(encodeClipboardPayload("[]", 5, "[]")).toBe("{\"copiedAt\":5,\"shapes\":[]}");
    expect(decodeClipboardPayload(encodeClipboardPayload("[1]", 2))).toEqual({ copiedAt: 2, shapes: [1] });
  });

  it("leaves a pipe clamp where it is when its size cannot follow the others", () => {
    const anchor = box("anchor", 0, 0, 80, 20, 10);
    const clamp: WorkplaneShape = { ...box("clamp", 0, 60, 10, 10, 10), kind: "pipeClamp", pipeClampDiameter: 20 };
    const shapes = [anchor, clamp];
    const result = sizedShapesForSelection(shapes, ["anchor", "clamp"], shapes, "anchor", "x", "center");
    const after = result.nextShapes.find((shape) => shape.id === "clamp")!;
    expect(after.x).toBeCloseTo(clamp.x, 6);
    expect(result.skipped).toBe(1);
  });
});

describe("Round 31, 37.4: replacing a colour leaves a bin's unbuilt label colour alone", () => {
  it("changes only the label colour that is counted", () => {
    const bin: WorkplaneShape = { ...box("bin", 0, 0, 42, 42, 20), kind: "gridfinity", color: "#111111", gridfinityLabelColor: "#ff0000" };
    const [next] = shapesWithColorReplaced([bin], "#ff0000", "#00ff00");
    expect(next.gridfinityLabelColor).toBe("#ff0000");
  });
});

describe("Round 31, 38: metadata through rebuilds and locked tags", () => {
  it("fills what a rebuild left out and keeps what it set", () => {
    const before = box("a", 0, 0, 10, 10, 10, { finish: "metal" as never, transparent: true, listFolder: "Parts", lidFor: { body: "b", options: {} } });
    const rebuilt = box("a", 0, 0, 12, 10, 10, { transparent: false });
    const carried = carryPreservedShapeMetadata(before, rebuilt);
    expect(carried.finish).toBe("metal");
    expect(carried.listFolder).toBe("Parts");
    expect(carried.lidFor).toEqual({ body: "b", options: {} });
    expect(carried.transparent).toBe(false);
    expect(carryPreservedShapeMetadata(box("x", 0), rebuilt)).toBe(rebuilt);
  });

  it("brings an edge step back with how the body is drawn now", () => {
    const before = box("a", 0, 0, 10, 10, 10, { transparent: false });
    const entry = { id: "e1", feature: { id: "f1", kind: "fillet", edgeIds: [1], radius: 1 }, before } as unknown as EdgeTreatmentHistoryEntry;
    const shape = box("a", 0, 0, 10, 10, 10, { transparent: true, finish: "wood" as never, listFolder: "Shelf", edgeTreatmentHistory: [entry] });
    const back = restoreShapeBeforeEdgeTreatment(shape, entry);
    expect(back.transparent).toBe(true);
    expect(back.finish).toBe("wood");
    expect(back.listFolder).toBe("Shelf");
  });

  it("passes a BREP and a picture past the JSON copy, the same text", () => {
    const brep = "B".repeat(1000);
    const shape = box("a", 0, 0, 10, 10, 10, { cadBrep: brep, imagePlate: { dataUrl: "data:image/png;base64,AAAA", mimeType: "image/png", pixelWidth: 2, pixelHeight: 2 } });
    const copy = cloneJsonShape(shape);
    expect(copy.cadBrep).toBe(brep);
    expect(copy.imagePlate).toEqual(shape.imagePlate);
    expect(copy.imagePlate).not.toBe(shape.imagePlate);
    expect(Object.keys(copy).indexOf("cadBrep")).toBeLessThan(Object.keys(copy).indexOf("imagePlate"));
  });

  it("offers no tag cards on a body of locked shape", () => {
    expect(offersTextLayers({ ...box("t", 0), kind: "text", text: "Hi" })).toBe(true);
    expect(offersTextLayers({ ...box("t", 0), kind: "text", text: "Hi", shapeLocked: true })).toBe(false);
    expect(offersIconLayers({ ...box("t", 0), kind: "text", text: "Hi", shapeLocked: true })).toBe(false);
  });

  it("does not offer taking a group's turn as zero when a part's shape is locked", () => {
    const group = box("g", 0, 0, 30, 10, 10, { rotation: 30, groupedShapes: [box("p1", -10), box("p2", 10)] });
    expect(canTakeGroupRotationAsZero(group)).toBe(true);
    expect(canTakeGroupRotationAsZero({ ...group, groupedShapes: [box("p1", -10, 0, 20, 10, 10, { shapeLocked: true }), box("p2", 10)] })).toBe(false);
  });
});
