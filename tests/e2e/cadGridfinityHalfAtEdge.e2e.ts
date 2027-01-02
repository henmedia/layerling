import { describe, expect, it } from "vitest";
import { gridfinityLabelledTriangles } from "@/lib/gridfinityGeometry";
import { gridfinityPartSolid } from "@/lib/gridfinitySolid";
import { bin, cad, expectBuilt, overlap, plate, runtime } from "./helpers/gridfinityHarness";

/*
 * Half feet only at a bin's edge (Discussion #3249): the exact body against the mesh, and the bins in a baseplate and on
 * one another.
 */

const edge = (x: number, z: number, extra: Parameters<typeof bin>[0] = {}) => bin({ width: 21 * x - 0.5, depth: 21 * z - 0.5, gridfinityHalfGrid: true, gridfinityHalfAtEdge: true, ...extra });
const SIDES = (["left", "right"] as const).flatMap((gridfinityHalfAtEdgeX) => (["back", "front"] as const).map((gridfinityHalfAtEdgeZ) => ({ gridfinityHalfAtEdgeX, gridfinityHalfAtEdgeZ })));

describe("exact Gridfinity bins with half feet only at the edge", () => {
  it.each(SIDES)("builds bins with half feet %o as one valid solid with the mesh's volume", (side) => {
    for (const [x, z] of [[1, 1], [3, 2], [2, 3], [3, 3], [5, 3]]) expectBuilt(edge(x, z, side));
    expectBuilt(edge(3, 3, { ...side, gridfinityMagnets: true }));
    expectBuilt(edge(5, 3, { ...side, gridfinityLipStoppers: true }));
    expectBuilt(edge(3, 3, { ...side, gridfinityLabelBack: true, gridfinityScoopFront: true, gridfinityCompartmentsX: 2 }));
    expectBuilt(edge(3, 3, { ...side, gridfinityBinCornerRadius: 1, gridfinityOpenLeft: true }));
    expectBuilt(edge(3, 3, { ...side, width: 62.5 + 7, gridfinityOverhangLeft: 7 }));
  });

  it("stands two bins of 1½ units side by side in three sockets, their half feet sharing the middle one", () => {
    const sockets = gridfinityPartSolid(cad, plate({ width: 126, depth: 42 }));
    // Seated, a foot's underside is 0.25 mm off the plate's: the sockets' steps are the feet's, set out by the clearance.
    const at = (side: "left" | "right", x: number) => cad.translate(gridfinityPartSolid(cad, edge(3, 2, { gridfinityHalfAtEdgeX: side, gridfinityMagnets: true })), x, 0.25, 0);
    const left = at("right", -31.5);
    const right = at("left", 31.5);
    expect(overlap(left, sockets)).toBeCloseTo(0, 6);
    expect(overlap(right, sockets)).toBeCloseTo(0, 6);
    expect(overlap(left, right)).toBeCloseTo(0, 6);
    // The other side's bin does not go there: its whole foot would stand on the rib between two sockets.
    expect(overlap(at("left", -31.5), sockets)).toBeGreaterThan(50);
  });

  it("stacks on a bin of its own and, with lip stoppers, on one with its half feet on the same side", () => {
    const height = 21;
    const lower = edge(3, 2, { gridfinityLipStoppers: true });
    const { Manifold, Mesh } = runtime;
    const solid = (part: ReturnType<typeof edge>) => {
      const triangles = gridfinityLabelledTriangles(runtime, part);
      const mesh = new Mesh({ numProp: 3, vertProperties: new Float32Array(triangles.flat(2)), triVerts: new Uint32Array(triangles.length * 3).map((_, i) => i) });
      mesh.merge();
      return new Manifold(mesh);
    };
    const stacked = (part: ReturnType<typeof edge>) => solid(lower).intersect(solid(part).translate([0, height, 0])).volume();
    expect(stacked(edge(3, 2))).toBeLessThan(0.01);
    expect(stacked(edge(3, 2, { gridfinityHalfAtEdgeX: "left" }))).toBeGreaterThan(0.5);
  });
});
