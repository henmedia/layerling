import { afterEach, describe, expect, it, vi } from "vitest";
import { cloneWorkplaneShapeSnapshot } from "@/lib/edgeTreatmentHistory";
import { canonicalShapeList, editorHistoryEntry, projectShapesFingerprint, serializedSceneSignature } from "@/lib/editorHistory";
import { importedMeshPlateReach, meshForShape } from "@/lib/editorMeshCore";
import { exportMeshesToObj, exportMeshesToObjBytes } from "@/lib/objExport";
import { keepReferencedProjectAssets } from "@/lib/projectAssetPruning";
import { idleStoredProjectIds } from "@/lib/projectShapePersistence";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { TextChunks } from "@/lib/textChunks";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { ProjectAsset, WorkplaneShape } from "@/types/layerling";

/*
 * Large meshes and heavy designs (29.11.2026): what used to copy a whole mesh, write it out as text or keep it
 * for good now works on it in place, shares it or lets it go. Each test holds one of those in place.
 */

/** A closed tetrahedron-like soup, repeated: `triangles` triangles of plain numbers. */
function soup(triangles: number) {
  const positions: number[] = [];
  for (let index = 0; index < triangles; index += 1) {
    const x = (index % 97) * 0.37;
    const y = (index % 31) * 0.53;
    const z = (index % 53) * 0.41;
    positions.push(x, y, z, x + 1.25, y, z, x, y + 0.75, z + 1.5);
  }
  return positions;
}

function meshShape(triangles = 200, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({ ...importedShapeFromTriangleSoup("part.stl", soup(triangles), undefined), id: "mesh-1", ...overrides });
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("an STL keeps no flat normals of its own", () => {
  it("stores positions only, and the file's normals when it brings them", () => {
    const plain = importedShapeFromTriangleSoup("part.stl", soup(4), undefined);
    expect(plain.importedMesh?.normals).toBeUndefined();
    expect(plain.importedMesh?.positions).toHaveLength(36);
    const normals = Array.from({ length: 36 }, (_unused, index) => (index % 3 === 1 ? 1 : 0));
    const smooth = importedShapeFromTriangleSoup("part.obj", soup(4), normals, "obj");
    expect(smooth.importedMesh?.normals).toEqual(normals);
  });

  it("is measured and placed as before", () => {
    const shape = importedShapeFromTriangleSoup("part.stl", [0, 0, 0, 10, 0, 0, 0, 4, 6], undefined);
    expect([shape.width, shape.height, shape.depth]).toEqual([10, 4, 6]);
    expect(shape.importedMesh?.triangleCount).toBe(1);
  });
});

describe("the round plate reads an imported mesh in place", () => {
  const viaMesh = (shape: WorkplaneShape) => Math.max(...meshForShape(shape).vertices.map(([x, , z]) => Math.hypot(x, z)));

  it("gives the number meshForShape gives, for a mesh moved, turned, mirrored and resized", () => {
    const variants: Partial<WorkplaneShape>[] = [
      {},
      { x: 40, z: -25, elevation: 7 },
      { rotation: 33, rotationX: 12, rotationZ: -48, x: 5 },
      { mirrorX: true, mirrorZ: true, rotation: 90 },
      { mirrorY: true, rotationX: 45 },
      { width: 80, depth: 15, height: 60, size: 80, x: -12, z: 30, rotation: 17 },
    ];
    for (const overrides of variants) {
      const shape = meshShape(300, overrides);
      const direct = importedMeshPlateReach(shape);
      expect(direct).not.toBeNull();
      expect(direct as number).toBeCloseTo(viaMesh(shape), 9);
    }
  });

  it("leaves a body with a taper or a twist to the long way, or agrees with it", () => {
    for (const overrides of [{ extrudeTwist: 45 }, { taperTopWidth: 1, taperTopDepth: 1 }] as Partial<WorkplaneShape>[]) {
      const shape = meshShape(20, overrides);
      const direct = importedMeshPlateReach(shape);
      if (direct !== null) expect(direct).toBeCloseTo(viaMesh(shape), 9);
    }
    expect(importedMeshPlateReach({ ...meshShape(20), kind: "box", importedMesh: undefined })).toBeNull();
  });
});

describe("text written piece by piece into bytes", () => {
  it("gives the bytes of the whole text, across blocks and through characters of several bytes", () => {
    const pieces = Array.from({ length: 9000 }, (_unused, index) => `v ${index} äöü € 日本 ${"x".repeat(index % 700)}\n`);
    const chunks = new TextChunks();
    for (const piece of pieces) chunks.write(piece);
    const bytes = chunks.bytes();
    const expected = new TextEncoder().encode(pieces.join(""));
    expect(bytes.length).toBe(expected.length);
    expect(Buffer.from(bytes).equals(Buffer.from(expected))).toBe(true);
  });

  it("writes an OBJ as the bytes of the text it used to make", () => {
    const vertices = [[0, 0, 0], [10, 0, 0], [0, 10, 0], [0, 0, 10]] as Array<[number, number, number]>;
    const faces = [[0, 2, 1], [0, 1, 3], [1, 2, 3], [0, 3, 2]] as Array<[number, number, number]>;
    const meshes = [
      { name: "Körper 1", vertices, faces, color: "#ff8800" },
      { name: "Body 2", vertices: vertices.map(([x, y, z]) => [x + 20, y, z] as [number, number, number]), faces, color: "#0098c7", faceColors: ["#ff0000", "#00ff00", "#0000ff", "#ffffff"] },
    ];
    const text = exportMeshesToObj(meshes);
    expect(Buffer.from(exportMeshesToObjBytes(meshes)).equals(Buffer.from(new TextEncoder().encode(text)))).toBe(true);
    expect(text.startsWith("# Layerling OBJ export\n# Z-up, millimetres\no Körper 1\nv ")).toBe(true);
  });
});

describe("a remembered 'before' of an edge treatment shares its mesh", () => {
  it("copies everything but the mesh and the display edges, which it takes as they are", () => {
    const part = meshShape(50, { id: "part-1" });
    const edges = [{ points: [0, 0, 0, 1, 0, 0] }];
    const body: WorkplaneShape = canonicalizeShape({
      ...meshShape(80),
      cadDisplayEdges: edges,
      groupedShapes: [part],
      edgeTreatmentHistory: [{ id: "t1", createdAt: 1, feature: { id: "f1", kind: "fillet", amount: 2, edgeIds: ["e1"] }, before: meshShape(60, { id: "before-1" }) }],
    } as WorkplaneShape);
    const stringify = vi.spyOn(JSON, "stringify");
    const copy = cloneWorkplaneShapeSnapshot(body);
    const written = stringify.mock.results.reduce((sum, result) => sum + (typeof result.value === "string" ? result.value.length : 0), 0);
    stringify.mockRestore();
    expect(copy).not.toBe(body);
    expect(copy.importedMesh).toBe(body.importedMesh);
    expect(copy.cadDisplayEdges).toBe(body.cadDisplayEdges);
    expect(copy.groupedShapes?.[0]).not.toBe(body.groupedShapes?.[0]);
    expect(copy.groupedShapes?.[0].importedMesh).toBe(part.importedMesh);
    // Its own history is not part of a snapshot, as before.
    expect(copy.edgeTreatmentHistory).toBeUndefined();
    // The same content as the copy through JSON text gave.
    const old = canonicalizeShape({ ...(JSON.parse(JSON.stringify(canonicalizeShape(body))) as WorkplaneShape), edgeTreatmentHistory: undefined });
    delete old.edgeTreatmentHistory;
    expect(JSON.stringify(copy)).toBe(JSON.stringify(old));
    // None of the positions went through text: 190 triangles would be some 10,000 characters and more.
    expect(written).toBeLessThan(4000);
  });
});

describe("imported files no state of the design names leave memory", () => {
  const asset = (id: string) => ({ id, name: `${id}.stl`, mediaType: "model/stl", sourceFormat: "stl", bytes: new Uint8Array(4) }) as unknown as ProjectAsset;
  const withAsset = (assetId: string) => meshShape(4, { importedMesh: { ...meshShape(4).importedMesh!, assetId } });

  it("keeps a file a body or a history step names, and one that was never named yet", () => {
    const seen = new Set<string>();
    const assets = [asset("a"), asset("b"), asset("fresh")];
    const kept = keepReferencedProjectAssets(assets, [[withAsset("a")], [withAsset("b")]], seen);
    expect(kept).toBe(assets);
    expect([...seen].sort()).toEqual(["a", "b"]);
  });

  it("drops a file once nothing names it any more, also inside groups and remembered 'before' bodies", () => {
    const seen = new Set<string>();
    const assets = [asset("a"), asset("b"), asset("c")];
    const group = { ...meshShape(4), groupedShapes: [withAsset("b")] } as WorkplaneShape;
    const treated = { ...meshShape(4), edgeTreatmentHistory: [{ id: "t", createdAt: 1, feature: { id: "f", kind: "fillet", amount: 1, edgeIds: [] }, before: withAsset("c") }] } as unknown as WorkplaneShape;
    expect(keepReferencedProjectAssets(assets, [[withAsset("a"), group, treated]], seen)).toBe(assets);
    const later = keepReferencedProjectAssets(assets, [[group]], seen);
    expect(later.map((entry) => entry.id)).toEqual(["b"]);
  });
});

describe("designs that are not open leave memory", () => {
  it("lets go only of a design that is stored as it stands, not being saved and not failed", () => {
    const ids = ["open", "stored", "saving", "failed", "new"];
    expect(idleStoredProjectIds(ids, {
      active: "open",
      saving: (id) => id === "saving",
      unsaved: (id) => id === "failed",
      stored: (id) => id !== "new",
    })).toEqual(["stored"]);
  });
});

describe("the fingerprint of a list of shapes is worked out once", () => {
  it("knows a canonical list again and does not walk it a second time", () => {
    const shapes = [meshShape(10), meshShape(10, { id: "mesh-2", x: 30 })];
    const canonical = canonicalShapeList(shapes);
    expect(canonicalShapeList(canonical)).toBe(canonical);
    const entry = editorHistoryEntry(canonical, []);
    expect(entry.shapes).toBe(canonical);
    const stringify = vi.spyOn(JSON, "stringify");
    const fingerprint = projectShapesFingerprint(canonical);
    expect(stringify).not.toHaveBeenCalled();
    stringify.mockRestore();
    expect(fingerprint).toBe(serializedSceneSignature(canonical).fingerprint);
  });

  it("works it out anew for a list that holds other shapes than when it was measured", () => {
    const list = canonicalShapeList([meshShape(10)]);
    const first = projectShapesFingerprint(list);
    list[0] = canonicalizeShape({ ...list[0], x: 99 });
    expect(projectShapesFingerprint(list)).not.toBe(first);
    expect(projectShapesFingerprint(list)).toBe(serializedSceneSignature(list).fingerprint);
  });
});
