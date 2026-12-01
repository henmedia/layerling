import manifoldModule, { type ManifoldToplevel } from "manifold-3d";
import { beforeAll, describe, expect, it } from "vitest";
import { meshTopSilhouette } from "@/lib/meshSilhouette";

let runtime: ManifoldToplevel;

beforeAll(async () => {
  runtime = await manifoldModule();
  runtime.setup();
});

/** A box 20 wide (x), 10 high (y) and 6 deep (z) in small triangles, each with its own corners, as an imported mesh is drawn. */
function boxTriangles() {
  const mesh = runtime.Manifold.cube([20, 10, 6], true).refine(8).getMesh();
  const positions: number[] = [];
  for (const corner of mesh.triVerts) positions.push(mesh.vertProperties[corner * mesh.numProp], mesh.vertProperties[corner * mesh.numProp + 1], mesh.vertProperties[corner * mesh.numProp + 2]);
  return positions;
}

function extent(loop: Array<{ x: number; z: number }>) {
  const xs = loop.map((point) => point.x);
  const zs = loop.map((point) => point.z);
  return { width: Math.max(...xs) - Math.min(...xs), depth: Math.max(...zs) - Math.min(...zs) };
}

describe("the outline of a mesh seen from above", () => {
  it("is the box's rectangle", () => {
    const loops = meshTopSilhouette(runtime, boxTriangles());
    expect(loops).toHaveLength(1);
    expect(extent(loops![0]).width).toBeCloseTo(20, 2);
    expect(extent(loops![0]).depth).toBeCloseTo(6, 2);
  });

  it("is still there when the mesh has a small opening (#791)", () => {
    const loops = meshTopSilhouette(runtime, boxTriangles().slice(9));
    expect(loops).toHaveLength(1);
    expect(extent(loops![0]).width).toBeCloseTo(20, 2);
    expect(extent(loops![0]).depth).toBeCloseTo(6, 2);
  });

  it("is null for a surface that is no body", () => {
    expect(meshTopSilhouette(runtime, boxTriangles().slice(0, 90))).toBeNull();
  });
});
