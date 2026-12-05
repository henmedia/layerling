import { beforeAll, describe, expect, it, vi } from "vitest";
import manifoldModule from "manifold-3d";
import { strFromU8 } from "fflate";
import { colorSeparatedExportMeshes, exportBodiesWithLooseHoles, joinColorBodiesForObj } from "@/lib/editorBooleans";
import { meshExportFile } from "@/lib/meshExportFile";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

const kernel = vi.hoisted(() => ({ runtime: null as Promise<unknown> | null }));
vi.mock("@/lib/editorMeshCore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: () => kernel.runtime,
}));
beforeAll(async () => {
  kernel.runtime = manifoldModule().then((runtime) => { runtime.setup(); rememberManifoldRuntime(runtime); return runtime; });
  await kernel.runtime;
});

/*
 * Issue #2435: a sign in four colours, exported as an OBJ. The colour bodies, cut apart, touch along their borders; a
 * slicer reads an OBJ as one mesh, kept their shared walls as walls and broke the infill along every colour border.
 * Touching colour bodies now go as one closed body, each face in the colour of the body it came from.
 */

const box = (id: string, patch: Record<string, unknown> = {}) => ({ id, name: id, kind: "box", color: "#cc3300", x: 0, z: 0, elevation: 0, size: 40, width: 40, depth: 40, height: 4, rotation: 0, ...patch }) as unknown as WorkplaneShape;
// A plate the full height, an inlay in another colour standing in it, as the sign maker builds them.
const design = [box("plate"), box("inlay", { color: "#0055aa", width: 10, depth: 10, size: 10 })];

type Obj = { objects: number; vertices: number[][]; faces: number[][] };
function readObj(text: string): Obj {
  const vertices: number[][] = [];
  const faces: number[][] = [];
  let objects = 0;
  text.split("\n").forEach((line) => {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "o") objects += 1;
    if (parts[0] === "v") vertices.push(parts.slice(1).map(Number));
    if (parts[0] === "f") faces.push(parts.slice(1).map((part) => Number(part.split("/")[0]) - 1));
  });
  return { objects, vertices, faces };
}

const middle = (obj: Obj, face: number[]) => [0, 1, 2].map((axis) => face.reduce((sum, index) => sum + obj.vertices[index][axis], 0) / face.length);

describe("an OBJ of colour bodies that touch (Issue #2435)", () => {
  it("writes them as one closed body without walls inside", async () => {
    const file = await meshExportFile(design, "obj", "Sign");
    const obj = readObj(strFromU8(file.bytes));
    expect(obj.objects).toBe(1);
    expect(file.bodies).toBe(1);
    // Closed: every edge is used by exactly two faces.
    const edges = new Map<string, number>();
    obj.faces.forEach((face) => face.forEach((a, corner) => {
      const b = face[(corner + 1) % face.length];
      const key = a < b ? `${a},${b}` : `${b},${a}`;
      edges.set(key, (edges.get(key) ?? 0) + 1);
    }));
    expect([...edges.values()].every((count) => count === 2)).toBe(true);
    // No face inside the plate: the inlay's side walls were such faces. The file is Z-up.
    const inside = obj.faces.filter((face) => {
      const [x, y, z] = middle(obj, face);
      return Math.abs(x) < 19.99 && Math.abs(y) < 19.99 && z > 0.01 && z < 3.99;
    });
    expect(inside).toEqual([]);
  });

  it("gives every face the colour of the body it came from", async () => {
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(design, { painted: true });
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    expect(separated.meshes).toHaveLength(2);
    const [joined] = await joinColorBodiesForObj(separated.meshes.map((mesh, index) => ({ ...mesh, color: solids[separated.quellen[index]].color })));
    expect(joined.faceColors).toHaveLength(joined.faces.length);
    // Shapes are Y-up in the editor: the top of the inlay is at y = 4 inside |x|, |z| <= 5.
    joined.faces.forEach((face, index) => {
      const [x, y, z] = [0, 1, 2].map((axis) => face.reduce((sum, point) => sum + joined.vertices[point][axis], 0) / 3);
      const onInlay = Math.abs(x) < 5 && Math.abs(z) < 5;
      if (Math.abs(y - 4) < 1e-6 || Math.abs(y) < 1e-6) expect(joined.faceColors![index]).toBe(onInlay ? "#0055aa" : "#cc3300");
    });
    expect(new Set(joined.faceColors)).toEqual(new Set(["#0055aa", "#cc3300"]));
  });

  it("leaves bodies that do not touch apart", async () => {
    const apart = [box("plate"), box("other", { x: 80, color: "#0055aa" })];
    const file = await meshExportFile(apart, "obj", "Apart");
    expect(readObj(strFromU8(file.bytes)).objects).toBe(2);
    expect(file.bodies).toBe(2);
  });
});
