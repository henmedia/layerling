// @vitest-environment node
import { readFileSync } from "node:fs";
import path from "node:path";
import type { ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { wrapMeshAroundCylinder } from "@/lib/cylinderWrap";
import { wrapMeshWithKernel } from "@/lib/cylinderWrapSolid";
import { buildIntersectionShapeFromSelection, closedMeshSolid, groupedShape, manifoldFromMeshData } from "@/lib/editorBooleans";
import { meshForShape } from "@/lib/editorMeshCore";
import { meshTopSilhouette } from "@/lib/meshSilhouette";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { drawnMeshVolume } from "@/lib/touchingShells";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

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

const boxAsset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
const box = (id: string, width: number, depth: number, height: number, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(boxAsset, { x: 0, z: 0, elevation: 0 }, { width, depth, height }), id, ...more });

/** Two boxes standing side by side, turned, and what they have in common with a third: a mesh of two touching bodies. */
async function common(rotation: number, tilt = 0) {
  const pair = canonicalizeShape({ ...groupedShape([box("a", 40, 40, 30), box("b", 20, 20, 30, { x: 30 })])!, groupOperation: "bundle", rotation, rotationX: tilt, x: 12, z: -7 });
  const other = box("c", 25, 25, 25, { x: 21, z: -2, elevation: 9, rotation: 17 });
  return meshForShape((await buildIntersectionShapeFromSelection([pair, other], 200_000)).group!);
}
type Mesh = Awaited<ReturnType<typeof common>>;

const volumeOf = (positions: ArrayLike<number>) => {
  const vertices = Array.from({ length: positions.length / 3 }, (_, at): [number, number, number] => [positions[at * 3], positions[at * 3 + 1], positions[at * 3 + 2]]);
  return drawnMeshVolume({ vertices, faces: Array.from({ length: vertices.length / 3 }, (_, at): [number, number, number] => [at * 3, at * 3 + 1, at * 3 + 2]) });
};

/** The area seen from above, from the triangles alone. */
function areaFromAbove(mesh: Mesh) {
  const { CrossSection } = kernel.runtime;
  const flat = mesh.faces.map((face) => new CrossSection([face.map((index) => [mesh.vertices[index][0], mesh.vertices[index][2]] as [number, number])], "NonZero"))
    .concat(mesh.faces.map((face) => new CrossSection([[...face].reverse().map((index) => [mesh.vertices[index][0], mesh.vertices[index][2]] as [number, number])], "NonZero")));
  return CrossSection.union(flat).area();
}

describe("gp33-84: bodies that touch in one mesh, wrapped and drawn", () => {
  it("gp33-84 wrapped round a cylinder they keep all their volume", async () => {
    const lost: string[] = [];
    for (let rotation = 0; rotation < 180; rotation += 6) {
      const mesh = await common(rotation);
      const options = { diameter: 60, inward: false } as Parameters<typeof wrapMeshAroundCylinder>[1];
      const kernelWrap = wrapMeshWithKernel(mesh, options, kernel.runtime, () => undefined);
      const plainWrap = wrapMeshAroundCylinder(mesh, options);
      if ("error" in kernelWrap || "error" in plainWrap) throw new Error("not wrapped");
      const got = volumeOf(kernelWrap.positions);
      const wanted = volumeOf(plainWrap.positions);
      if (Math.abs(got - wanted) > wanted * 0.01) lost.push(`${rotation}: ${got.toFixed(0)} of ${wanted.toFixed(0)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp33-84 seen from above they keep their whole outline, in a sketch and in the SVG and DXF", async () => {
    const lost: string[] = [];
    const turns = [[20, 18], [20, 45], [35, 27], [50, 60], [50, 91.5], [50, 102], [65, 30], [80, 67.5], [90, 3]];
    for (const [tilt, rotation] of turns) {
      const mesh = await common(rotation, tilt);
      const wanted = areaFromAbove(mesh);
      const loops = meshTopSilhouette(kernel.runtime, mesh.faces.flatMap((face) => face.flatMap((index) => mesh.vertices[index])))!;
      const sketch = Math.abs(new kernel.runtime.CrossSection(loops.map((loop) => loop.map(({ x, z }) => [x, z] as [number, number])), "NonZero").area());
      const svg = closedMeshSolid(kernel.runtime, mesh).rotate([-90, 0, 0]).project().area();
      if (Math.abs(sketch - wanted) > 0.5 || Math.abs(svg - wanted) > 0.5) lost.push(`${tilt}/${rotation}: ${sketch.toFixed(1)} and ${svg.toFixed(1)} of ${wanted.toFixed(1)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp33-84 and the next tool cuts them whole where they fold back on each other", async () => {
    const lost: string[] = [];
    for (const [tilt, rotation] of [[20, 18], [20, 45], [35, 27], [50, 60], [65, 30], [90, 3]]) {
      const mesh = await common(rotation, tilt);
      const read = manifoldFromMeshData(kernel.runtime, mesh).volume();
      if (Math.abs(read - drawnMeshVolume(mesh)) > 1) lost.push(`${tilt}/${rotation}: ${read.toFixed(0)} of ${drawnMeshVolume(mesh).toFixed(0)}`);
    }
    expect(lost).toEqual([]);
  }, 60_000);

  it("gp33-84 an open mesh is still refused, not capped", async () => {
    const mesh = meshForShape(box("a", 10, 10, 10));
    expect(() => closedMeshSolid(kernel.runtime, { ...mesh, faces: mesh.faces.slice(1) })).toThrow(/not manifold/i);
  });

  it("gp33-84 the SVG and the DXF read a cut body that way", () => {
    const source = readFileSync(path.resolve("apps/web/src/components/LayerlingEditor.tsx"), "utf8");
    expect(source.match(/solid = closedMeshSolid\(runtime, cut\);/g)).toHaveLength(2);
    expect(source).not.toContain("Manifold.ofMesh(");
  });
});
