import manifoldModule from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { buildGroupedShapeFromSelection, widenedCutterMesh } from "@/lib/editorBooleans";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { analyzeTriangleSoup } from "@/lib/svgImport";
import type { MeshData } from "@/lib/editorMeshCore";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Discussion #2904: a curved body copied, the copy cut at its ends and set to hole, then moved back flush and grouped with
 * the original, left skins of no thickness along the old walls: the copy's walls lay exactly on the original's, and the
 * two meshes differ in the last digits. A hole of that kind now stands a thousandth of a millimetre proud of its walls.
 */

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
  kernel.runtime = Promise.resolve(runtime);
});

function shape(id: string, kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id, name: id, kind, color: "#888888", x: 0, z: 0, elevation: 0, size: 6, width: 6, depth: 6, height: 10, rotation: 0, ...extra } as WorkplaneShape;
}
async function group(parts: WorkplaneShape[]) {
  const result = await buildGroupedShapeFromSelection(parts, 400_000);
  expect(result.group).toBeTruthy();
  return result.group!;
}
const analyse = (s: WorkplaneShape) => analyzeTriangleSoup(Array.from(s.importedMesh!.positions));

describe("a copy of a body, cut and set to hole, laid back on the body (#2904)", () => {
  it("leaves no skin and no broken edge along the old walls", async () => {
    const tube = shape("tube", "cylinder", { sides: 48, width: 10, depth: 10, size: 10, height: 30, rotationX: 90, elevation: 5 });
    const rib = shape("rib", "box", { width: 3, depth: 22, height: 4, size: 22, x: 4, z: 0, elevation: 8 });
    const body = await group([tube, rib]);
    const endCutter = shape("cutter", "box", { hole: true, width: 40, depth: 10, height: 40, size: 40, elevation: -5, z: 12 });
    const copy = await group([{ ...body, id: "copy" }, endCutter]);
    // The copy is what is left of the body once its end is cut; as a hole it takes that off the body again.
    // Kept and read back in another place, the copy's mesh differs from the body's in the last digits.
    const source = Array.from(copy.importedMesh!.positions);
    const worn = source.map((v, index) => v + ((Math.round(source[index - (index % 3)] * 1e4) * 31 + Math.round(source[index - (index % 3) + 1] * 1e4) * 17 + Math.round(source[index - (index % 3) + 2] * 1e4) * 13 + (index % 3) * 5) % 13 - 6) * 1e-7);
    const final = await group([{ ...body, id: "original" }, { ...copy, id: "hole", hole: true, importedMesh: { ...copy.importedMesh!, positions: worn as never } }]);
    const clean = analyse(final);
    expect(clean.degenerateTriangles).toBe(0);
    expect(clean.nonManifoldEdges).toBe(0);
    expect(clean.boundaryEdges).toBe(0);
    // What is left is the end of the body, the part of it in the cutter's box: about 8 mm of a 10 mm tube and a bit of rib.
    expect(clean.volume).toBeGreaterThan(560);
    expect(clean.volume).toBeLessThan(720);
  });

  it("also on export, where the hole is still loose beside the body", async () => {
    const tube = shape("tube", "cylinder", { sides: 48, width: 10, depth: 10, size: 10, height: 30, rotationX: 90, elevation: 5 });
    const body = await group([tube, shape("rib", "box", { width: 3, depth: 22, height: 4, size: 22, x: 4, z: 0, elevation: 8 })]);
    const endCutter = shape("cutter", "box", { hole: true, width: 40, depth: 10, height: 40, size: 40, elevation: -5, z: 12 });
    const copy = await group([{ ...body, id: "copy" }, endCutter]);
    const source = Array.from(copy.importedMesh!.positions);
    const worn = source.map((v, index) => v + ((Math.round(source[index - (index % 3)] * 1e4) * 31 + Math.round(source[index - (index % 3) + 1] * 1e4) * 17 + Math.round(source[index - (index % 3) + 2] * 1e4) * 13 + (index % 3) * 5) % 13 - 6) * 1e-7);
    const { exportBodiesWithLooseHoles } = await import("@/lib/editorBooleans");
    const solid = { ...body, id: "solid" };
    const hole = { ...copy, id: "hole", hole: true, importedMesh: { ...copy.importedMesh!, positions: worn as never } };
    const out = await exportBodiesWithLooseHoles([solid, hole]);
    expect(out.holeCutsFailed).toBe(0);
    const mesh = out.meshes[0];
    const stats = analyzeTriangleSoup(mesh.faces.flatMap((f) => f.flatMap((i) => mesh.vertices[i])));
    expect(stats.degenerateTriangles).toBe(0);
    expect(stats.nonManifoldEdges).toBe(0);
  });
});

describe("widenedCutterMesh", () => {
  const cube: MeshData = {
    name: "cube",
    vertices: [[0, 0, 0], [1, 0, 0], [1, 1, 0], [0, 1, 0], [0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]],
    faces: [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7], [0, 1, 5], [0, 5, 4], [2, 3, 7], [2, 7, 6], [1, 2, 6], [1, 6, 5], [3, 0, 4], [3, 4, 7]],
  };
  it("moves every wall of a closed mesh outward, and every corner by the same distance", () => {
    const wide = widenedCutterMesh(cube, 0.01);
    const xs = wide.vertices.map((v) => v[0]);
    expect(Math.min(...xs)).toBeLessThan(0);
    expect(Math.max(...xs)).toBeGreaterThan(1);
    wide.vertices.forEach((v, index) => expect(Math.hypot(v[0] - cube.vertices[index][0], v[1] - cube.vertices[index][1], v[2] - cube.vertices[index][2])).toBeCloseTo(0.01, 6));
  });
  it("keeps a mesh made of separate triangles joined at its corners", () => {
    const soup: MeshData = { name: "soup", vertices: cube.faces.flatMap((face) => face.map((i) => cube.vertices[i])), faces: cube.faces.map((_, f) => [f * 3, f * 3 + 1, f * 3 + 2] as [number, number, number]) };
    const wide = widenedCutterMesh(soup, 0.01);
    const lowest = wide.vertices.filter((v) => v[0] < 0);
    expect(lowest.length).toBeGreaterThan(0);
    expect(new Set(lowest.filter((v) => Math.abs(v[1] + 0.00577) < 1e-3 && Math.abs(v[2] + 0.00577) < 1e-3).map((v) => v.join())).size).toBe(1);
  });
});
