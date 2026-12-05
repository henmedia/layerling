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

type Obj = { objects: number; vertices: number[][]; colors: string[]; faces: number[][] };
function readObj(text: string): Obj {
  const vertices: number[][] = [];
  const colors: string[] = [];
  const faces: number[][] = [];
  let objects = 0;
  text.split("\n").forEach((line) => {
    const parts = line.trim().split(/\s+/);
    if (parts[0] === "o") objects += 1;
    if (parts[0] === "v") {
      vertices.push(parts.slice(1, 4).map(Number));
      colors.push(`#${parts.slice(4, 7).map((channel) => Math.round(Number(channel) * 255).toString(16).padStart(2, "0")).join("")}`);
    }
    if (parts[0] === "f") faces.push(parts.slice(1).map((part) => Number(part.split("/")[0]) - 1));
  });
  return { objects, vertices, colors, faces };
}

const middle = (obj: Obj, face: number[]) => [0, 1, 2].map((axis) => face.reduce((sum, index) => sum + obj.vertices[index][axis], 0) / face.length);

describe("an OBJ of colour bodies that touch (Issue #2435)", () => {
  it("writes them as one closed body without walls inside", async () => {
    const file = await meshExportFile(design, "obj", "Sign");
    const obj = readObj(strFromU8(file.bytes));
    expect(obj.objects).toBe(1);
    expect(file.bodies).toBe(1);
    // Closed: every edge is used by exactly two faces, by the corners' numbers, as a slicer chains its slices. With a
    // corner written once per colour the body was open along every colour border, and the slicer drew walls there.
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
    // Every face on top shows its colour on most of its corners and on the first, as slicers read it: blue inside the
    // inlay, red around it. The inlay's corners all lie on the border; shared with the plate they came out red. Only
    // the hair-thin slivers a face keeps along a border edge show the other colour.
    const area = (face: number[]) => {
      const [a, b, c] = face.map((index) => obj.vertices[index]);
      const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
      const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      return Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2;
    };
    const top = obj.faces.filter((face) => face.every((index) => Math.abs(obj.vertices[index][2] - 4) < 1e-6));
    let blue = 0;
    let wrongArea = 0;
    let topArea = 0;
    top.forEach((face) => {
      const [x, y] = middle(obj, face);
      const want = Math.abs(x) < 5 && Math.abs(y) < 5 ? "#0055aa" : "#cc3300";
      const colors = face.map((index) => obj.colors[index]);
      const most = colors.filter((one) => one === want).length >= 2;
      topArea += area(face);
      if (!most) wrongArea += area(face);
      else expect(colors[0]).toBe(want);
      if (most && want === "#0055aa") blue += area(face);
    });
    expect(blue).toBeCloseTo(100, 0);
    expect(wrongArea / topArea).toBeLessThan(0.01);
  });

  it("keeps a painted body's colours on their own faces when it is joined", async () => {
    // A two-colour body (its own colours per face, as paint or a Multicolor group gives) touching a plain one: the
    // tree that finds the nearest face must give the face's own number, not the one it sorted the face to.
    // A round inlay: more triangles than a leaf of the tree holds, so the tree sorts them.
    const round = [box("plate"), box("inlay", { kind: "cylinder", color: "#0055aa", width: 10, depth: 10, size: 10 })];
    const { solids, meshes, cut } = await exportBodiesWithLooseHoles(round, { painted: true });
    const separated = await colorSeparatedExportMeshes(solids, meshes, cut);
    const inlayIndex = separated.quellen.findIndex((source) => solids[source].id === "inlay");
    const inlay = separated.meshes[inlayIndex];
    const centre = (face: readonly number[]) => [0, 1, 2].map((axis) => face.reduce((sum, point) => sum + inlay.vertices[point][axis], 0) / 3);
    // Paint the inlay's faces by side: x < 0 green, x >= 0 yellow; the top and bottom by their own middle.
    const painted = inlay.faces.map((face) => (centre(face)[0] < 0 ? "#00aa00" : "#ffcc00"));
    const bodies = separated.meshes.map((mesh, index) => ({ ...mesh, color: solids[separated.quellen[index]].color, faceColors: index === inlayIndex ? painted : undefined }));
    const [joined] = await joinColorBodiesForObj(bodies);
    expect(inlay.faces.length).toBeGreaterThan(12);
    let checked = 0;
    joined.faces.forEach((face, index) => {
      const [x, y, z] = [0, 1, 2].map((axis) => face.reduce((sum, point) => sum + joined.vertices[point][axis], 0) / 3);
      if (Math.hypot(x, z) < 4.5 && Math.abs(x) > 0.2 && Math.abs(y - 4) < 1e-6) {
        checked += 1;
        expect(joined.faceColors![index]).toBe(x < 0 ? "#00aa00" : "#ffcc00");
      }
    });
    expect(checked).toBeGreaterThan(4);
  });

  it("joins three bodies in a row whose second and third meet beyond the first", async () => {
    // The seam between B and C lies outside A's reach, a hair apart: snapped against A alone it stayed a wall.
    const row = [
      box("a", { width: 10, depth: 10, size: 10, height: 2, x: 5 }),
      box("b", { width: 10, depth: 10, size: 10, height: 4, x: 15, color: "#0055aa" }),
      box("c", { width: 10, depth: 10, size: 10, height: 4, x: 25 + 5e-7, color: "#00aa00" }),
    ];
    const { solids, meshes } = await exportBodiesWithLooseHoles(row, { painted: true });
    const joined = await joinColorBodiesForObj(meshes.map((mesh, index) => ({ ...mesh, color: solids[index].color })));
    expect(joined).toHaveLength(1);
    const walls = joined[0].faces.filter((face) => face.every((point) => Math.abs(joined[0].vertices[point][0] - 20) < 1e-3));
    expect(walls).toEqual([]);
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
