import { describe, expect, it } from "vitest";
import { importedMeshesStlFile, joinedMeshExportFile, meshExportFile } from "@/lib/meshExportFile";
import { importedShapeFromTriangleSoup } from "@/lib/stlImport";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The STL of imported meshes that stand apart is written straight off their numbers (importedMeshesStlFile), without
 * the long way's array for every corner and every triangle. It has to be the very file the long way writes: these
 * tests hold the two together, and hold the short way off everything it does not know.
 */

/** A bumpy closed-looking soup of plain, uneven numbers. */
function soup(triangles: number, seed = 1) {
  const positions: number[] = [];
  for (let index = 0; index < triangles; index += 1) {
    const x = ((index * seed) % 97) * 0.37 + Math.fround(index * 0.013);
    const y = (index % 31) * 0.53;
    const z = ((index + seed) % 53) * 0.41;
    positions.push(x, y, z, x + 1.25, y + 0.1 * (index % 3), z, x, y + 0.75, z + 1.5);
  }
  return positions;
}

function mesh(overrides: Partial<WorkplaneShape> = {}, triangles = 300, seed = 1): WorkplaneShape {
  return canonicalizeShape({ ...importedShapeFromTriangleSoup("part.stl", soup(triangles, seed), undefined), id: `mesh-${seed}`, ...overrides });
}

async function bothWays(shapes: WorkplaneShape[]) {
  const short = importedMeshesStlFile(shapes);
  const long = await joinedMeshExportFile(shapes, "stl", "test");
  return { short, long };
}

function expectSameFile(short: Awaited<ReturnType<typeof bothWays>>["short"], long: Awaited<ReturnType<typeof bothWays>>["long"]) {
  expect(short).not.toBeNull();
  expect(short!.bytes.byteLength).toBe(long.bytes.byteLength);
  expect(Buffer.from(short!.bytes).equals(Buffer.from(long.bytes))).toBe(true);
  expect({ ...short!, bytes: null }).toEqual({ ...long, bytes: null });
}

describe("the short way to an STL of imported meshes", () => {
  it("writes the long way's file for a mesh as it was imported", async () => {
    const { short, long } = await bothWays([mesh()]);
    expectSameFile(short, long);
    expect(short!.triangles).toBe(300);
  });

  it("writes it for a mesh that was moved, lifted, turned and stretched", async () => {
    const base = mesh();
    const placed = { ...base, x: -37.25, z: 12.5, elevation: 4.75, rotation: 33, rotationX: 12.5, rotationZ: -71, width: base.width * 1.7, depth: base.depth * 0.6, height: base.height * 2.3 };
    const { short, long } = await bothWays([canonicalizeShape(placed)]);
    expectSameFile(short, long);
  });

  it("turns the triangles of a mesh mirrored on one axis or on all three, and leaves them on two", async () => {
    for (const mirror of [{ mirrorX: true }, { mirrorZ: true }, { mirrorX: true, mirrorY: true }, { mirrorX: true, mirrorY: true, mirrorZ: true }]) {
      const { short, long } = await bothWays([mesh({ ...mirror, rotation: 20 } as Partial<WorkplaneShape>)]);
      expectSameFile(short, long);
    }
  });

  it("writes several meshes that stand apart in their order, and leaves a ruler out", async () => {
    const ruler = { ...mesh({}, 4, 5), id: "ruler", kind: "ruler" } as WorkplaneShape;
    const { short, long } = await bothWays([mesh({ x: -200 }), ruler, mesh({ x: 200, elevation: 3 }, 120, 7)]);
    expectSameFile(short, long);
    expect(short!.bodies).toBe(2);
  });

  it("is the way meshExportFile takes for them", async () => {
    const shapes = [mesh({ x: 5, rotation: 45 })];
    const file = await meshExportFile(shapes, "stl", "test");
    expect(Buffer.from(file.bytes).equals(Buffer.from(importedMeshesStlFile(shapes)!.bytes))).toBe(true);
  });

  it("leaves everything else to the long way", () => {
    const box = canonicalizeShape({ ...mesh(), id: "box", kind: "box", importedMesh: undefined });
    expect(importedMeshesStlFile([])).toBeNull();
    expect(importedMeshesStlFile([box])).toBeNull();
    expect(importedMeshesStlFile([mesh(), box])).toBeNull();
    // A hole, even one that reaches nothing.
    expect(importedMeshesStlFile([mesh(), mesh({ x: 500, hole: true }, 50, 3)])).toBeNull();
    // Two meshes that touch are joined by the long way.
    expect(importedMeshesStlFile([mesh(), mesh({}, 300, 2)])).toBeNull();
    // A twist moves the corners first.
    expect(importedMeshesStlFile([mesh({ extrudeTwist: 30 })])).toBeNull();
    // A mesh whose numbers do not make whole triangles.
    const odd = mesh();
    expect(importedMeshesStlFile([{ ...odd, importedMesh: { ...odd.importedMesh!, positions: odd.importedMesh!.positions.slice(0, -3) } }])).toBeNull();
  });
});
