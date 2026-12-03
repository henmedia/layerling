import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel } from "occt-wasm";
import { CONCAVE_FILLET_STRAIGHT_MESSAGE, concaveFilletSolid } from "@/lib/cadConcaveFillet";

describe("a concave fillet scoops an edge out with the real OCCT kernel", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  function edgesAlong(solid: ReturnType<OcctKernel["makeBox"]>, axis: 0 | 1 | 2) {
    return kernel.getSubShapes(solid, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      const span = [b.xmax - b.xmin, b.ymax - b.ymin, b.zmax - b.zmin];
      return span[axis] > 1 && span[(axis + 1) % 3] < 1e-6 && span[(axis + 2) % 3] < 1e-6;
    });
  }

  it("cuts a quarter-round out of each picked edge of a box, whatever way the edge runs", () => {
    for (const axis of [0, 1, 2] as const) {
      const solid = kernel.makeBox(40, 30, 20);
      const edges = edgesAlong(solid, axis);
      expect(edges).toHaveLength(4);
      const result = concaveFilletSolid(kernel, solid, [edges[0]], 5);
      const length = [40, 30, 20][axis];
      expect(kernel.isValid(result)).toBe(true);
      expect(kernel.getSubShapes(result, "solid")).toHaveLength(1);
      expect(kernel.getVolume(solid) - kernel.getVolume(result)).toBeCloseTo(length * Math.PI * 25 / 4, 1);
    }
  });

  it("scoops all four corners of one direction", () => {
    const solid = kernel.makeBox(40, 30, 20);
    const result = concaveFilletSolid(kernel, solid, edgesAlong(solid, 1), 4);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(solid) - kernel.getVolume(result)).toBeCloseTo(4 * 30 * Math.PI * 16 / 4, 1);
  });

  it("scoops the rim of a cylinder with the kernel's filletConcave (Pappus)", () => {
    const cylinder = kernel.makeCylinder(10, 20);
    const rims = kernel.getSubShapes(cylinder, "edge").filter((edge) => kernel.curveType(edge) !== "line");
    expect(rims).toHaveLength(2);
    const result = concaveFilletSolid(kernel, cylinder, [rims[0]], 2);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getSubShapes(result, "solid")).toHaveLength(1);
    // A quarter disc of radius 2 (area pi r^2 / 4, centroid 4r / 3pi in from the rim) swept round the axis.
    const centroid = 10 - (4 * 2) / (3 * Math.PI);
    expect(kernel.getVolume(cylinder) - kernel.getVolume(result)).toBeCloseTo(2 * Math.PI * centroid * Math.PI, 1);
  });

  it("scoops a straight and a curved edge as one chain", () => {
    const slot = kernel.extrude(kernel.makeFace(kernel.makeWire([
      kernel.makeLineEdge({ x: 0, y: 0, z: 0 }, { x: 30, y: 0, z: 0 }),
      kernel.makeArcEdge({ x: 30, y: 0, z: 0 }, { x: 40, y: 10, z: 0 }, { x: 30, y: 20, z: 0 }),
      kernel.makeLineEdge({ x: 30, y: 20, z: 0 }, { x: 0, y: 20, z: 0 }),
      kernel.makeLineEdge({ x: 0, y: 20, z: 0 }, { x: 0, y: 0, z: 0 }),
    ])), 0, 0, 10);
    const top = kernel.getSubShapes(slot, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.zmin > 9.99 && (kernel.curveType(edge) !== "line" || b.ymax - b.ymin < 1e-6) && b.xmax > 29;
    });
    expect(top.length).toBeGreaterThanOrEqual(3);
    const result = concaveFilletSolid(kernel, slot, top, 2);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getSubShapes(result, "solid")).toHaveLength(1);
    expect(kernel.getVolume(result)).toBeLessThan(kernel.getVolume(slot) - 1);
  });

  it("refuses a curved edge bending tighter than the scoop", () => {
    const cylinder = kernel.makeCylinder(10, 20);
    const rim = kernel.getSubShapes(cylinder, "edge").find((edge) => kernel.curveType(edge) !== "line");
    expect(() => concaveFilletSolid(kernel, cylinder, [rim!], 10)).toThrow(/filletConcave: the scoop would cross itself/);
  });

  it("keeps the cylinders on straight edges, so a saved scoop is built again the same", () => {
    // Two box edges meeting at a corner, cut as two cylinders one after the other.
    const solid = kernel.makeBox(40, 30, 20);
    const corner = kernel.getSubShapes(solid, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.zmin > 19.99 && (b.xmin < 1e-6 && b.xmax < 1e-6 || b.ymin < 1e-6 && b.ymax < 1e-6);
    });
    expect(corner).toHaveLength(2);
    const result = concaveFilletSolid(kernel, solid, corner, 4);
    const removed = kernel.getVolume(solid) - kernel.getVolume(result);
    // Measured with the cylinders before occt-wasm 5.23 (1.189.0): a design saved then must come out the same.
    expect(removed).toBeCloseTo(836.979, 2);
    expect(kernel.getSubShapes(result, "face")).toHaveLength(8);
  });
});
