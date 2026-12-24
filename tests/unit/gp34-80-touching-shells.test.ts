// @vitest-environment node
import { beforeAll, describe, expect, it, vi } from "vitest";
import type { ManifoldToplevel } from "manifold-3d";
import { buildGroupedShapeFromSelection, buildIntersectionShapeFromSelection, groupedShape, manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import { drawnMeshVolume, meshWithShellsApart } from "@/lib/touchingShells";
import type { WorkplaneShape } from "@/types/layerling";

type MeshData = ReturnType<typeof meshForShape>;
const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;

const kernel = vi.hoisted(() => ({ runtime: null as unknown as ManifoldToplevel }));
vi.mock("@/lib/editorMeshCore", async (original) => ({
  ...(await original<typeof import("@/lib/editorMeshCore")>()),
  getManifoldRuntime: async () => kernel.runtime,
}));
beforeAll(async () => {
  const { default: loadManifold } = await import("manifold-3d");
  kernel.runtime = await loadManifold();
  kernel.runtime.setup();
});

const LIMIT = 200_000;
const box = (id: string, width: number, depth: number, height: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 }, { width, depth, height }), id, ...more });

/** The volume the triangles enclose as they are drawn, without the kernel. */
function drawnVolume(mesh: MeshData) {
  let sum = 0;
  for (const [i, j, k] of mesh.faces) {
    const [a, b, c] = [mesh.vertices[i], mesh.vertices[j], mesh.vertices[k]];
    sum += a[0] * (b[1] * c[2] - b[2] * c[1]) + a[1] * (b[2] * c[0] - b[0] * c[2]) + a[2] * (b[0] * c[1] - b[1] * c[0]);
  }
  return sum / 6;
}

function readVolume(mesh: MeshData) {
  const solid = manifoldFromMeshData(kernel.runtime, mesh);
  try {
    expect(solid.status()).toBe("NoError");
    return solid.volume();
  } finally {
    solid.delete();
  }
}

/** Two boxes standing side by side, turned, and what they have in common with a third. */
async function common(rotation: number) {
  const pair = canonicalizeShape({ ...groupedShape([box("a", 40, 40, 30), box("b", 20, 20, 30, { x: 30 })])!, groupOperation: "bundle", rotation, x: 12, z: -7 });
  const other = box("c", 25, 25, 25, { x: 21, z: -2, elevation: 9, rotation: 17 });
  return (await buildIntersectionShapeFromSelection([pair, other], LIMIT)).group!;
}

/** A mesh of cubes that share faces, edges and corners only, each cube with triangles of its own. */
function cubes(places: [number, number, number][]): MeshData {
  const cube = meshForShape(box("cube", 10, 10, 10));
  const mesh: MeshData = { name: "cubes", vertices: [], faces: [] };
  for (const [x, y, z] of places) {
    const start = mesh.vertices.length;
    mesh.vertices.push(...cube.vertices.map(([a, b, c]): [number, number, number] => [a + x * 10, b + y * 10, c + z * 10]));
    mesh.faces.push(...cube.faces.map(([a, b, c]): [number, number, number] => [a + start, b + start, c + start]));
  }
  return mesh;
}

describe("gp34-80: bodies that touch in one mesh", () => {
  it("gp34-80 reads a mesh of two bodies standing side by side with all its volume, at any turn", async () => {
    const lost: string[] = [];
    for (let rotation = 0; rotation < 180; rotation += 3) {
      const mesh = meshForShape(await common(rotation));
      const drawn = drawnVolume(mesh);
      const read = readVolume(mesh);
      if (Math.abs(read - drawn) > 1) lost.push(`${rotation}: ${read.toFixed(1)} of ${drawn.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp34-80 also with a round hole along both", async () => {
    const lost: string[] = [];
    // At other angles the kernel had joined the two boxes, wholly or in part, before the mesh was drawn.
    for (const rotation of [87, 99, 171]) {
      const pair = canonicalizeShape({ ...groupedShape([box("a", 40, 40, 30), box("b", 20, 20, 30, { x: 30 })])!, groupOperation: "bundle", rotation, x: 12, z: -7 });
      const rod = canonicalizeShape({ ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === "cylinder")!, { x: 12, z: -7, elevation: 0 }, { width: 4, depth: 4, height: 120 }), id: "rod", rotation, rotationZ: 90, elevation: -45, hole: true });
      const mesh = meshForShape((await buildGroupedShapeFromSelection([pair, rod], LIMIT)).group!);
      const drawn = drawnVolume(mesh);
      expect(drawn).toBeLessThan(60_000 - 300);
      const read = readVolume(mesh);
      if (Math.abs(read - drawn) > 3) lost.push(`${rotation}: ${read.toFixed(1)} of ${drawn.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp34-80 a hole through the result takes away the hole and nothing else", async () => {
    const body = await common(33);
    const hole = withHoleMode(box("h", 4, 4, 60, { x: body.x - 6, z: body.z, elevation: -10 }), true);
    const cut = (await buildGroupedShapeFromSelection([body, hole], LIMIT)).group!;
    const removed = drawnVolume(meshForShape(body)) - drawnVolume(meshForShape(cut));
    expect(removed).toBeGreaterThan(0);
    expect(removed).toBeLessThanOrEqual(4 * 4 * 21 + 1);
  });

  it("gp34-80 tells cubes apart that meet at a face, an edge or a corner, and leaves an open mesh alone", () => {
    const places: [number, number, number][] = [[0, 0, 0], [1, 0, 0], [1, 0, 1], [2, 1, 1], [0, 1, 1]];
    const mesh = cubes(places);
    const apart = meshWithShellsApart(mesh)!;
    expect(apart.vertices).toHaveLength(places.length * 8);
    expect(apart.faces).toHaveLength(mesh.faces.length);
    expect(drawnMeshVolume(apart)).toBeCloseTo(places.length * 1000, 3);
    expect(readVolume(mesh)).toBeCloseTo(places.length * 1000, 1);
    expect(meshWithShellsApart({ ...mesh, faces: mesh.faces.slice(1) })).toBeNull();
  });

  it("gp34-80 keeps to the angle where it is sure: a thin frame round a body, and very narrow fins of one body", () => {
    const { Manifold } = kernel.runtime;
    const data = (solids: InstanceType<typeof Manifold>[]): MeshData => {
      const mesh: MeshData = { name: "solids", vertices: [], faces: [] };
      for (const solid of solids) {
        const own = solid.getMesh();
        const start = mesh.vertices.length;
        for (let at = 0; at < own.numVert; at += 1) mesh.vertices.push([own.vertProperties[at * own.numProp], own.vertProperties[at * own.numProp + 1], own.vertProperties[at * own.numProp + 2]]);
        for (let at = 0; at < own.numTri; at += 1) mesh.faces.push([own.triVerts[at * 3] + start, own.triVerts[at * 3 + 1] + start, own.triVerts[at * 3 + 2] + start]);
      }
      return mesh;
    };
    const atOrigin = (mesh: MeshData) => mesh.vertices.filter(([x, y]) => Math.abs(x) < 1e-6 && Math.abs(y) < 1e-6).length;
    // The frame's two ends and the body in it meet in one upright edge: three corners, so three points above and below.
    for (const height of [2, 10]) {
      const frame = Manifold.extrude([[[0, -5], [15, -5], [15, 15], [-5, 15], [-5, 0], [0, 0], [0, 10], [10, 10], [10, 0], [0, 0]]], height);
      expect(atOrigin(meshWithShellsApart(data([frame, Manifold.cube([10, 10, height])]))!), `height ${height}`).toBe(6);
    }
    // Two fins of a third of a degree, joined at their far ends, meet in one edge: two corners.
    const fins = Manifold.extrude([[[0, 0], [20, 0], [20, 0.12]], [[0, 0], [-20, 0], [-20, -0.12]]], 10);
    const yoke = Manifold.extrude([[[18, -10], [25, -10], [25, 5], [18, 5]], [[-25, -10], [-18, -10], [-18, 5], [-25, 5]], [[-19, -10], [19, -10], [19, -8], [-19, -8]]], 10);
    expect(atOrigin(meshWithShellsApart(data([fins.add(yoke)]))!)).toBe(4);
  });
});
