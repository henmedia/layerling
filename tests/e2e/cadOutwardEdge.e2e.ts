import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { OUTWARD_EDGE_FAILED_MESSAGE, OUTWARD_EDGE_FLAT_FACE_MESSAGE, outwardEdgeSolid } from "@/lib/cadOutwardEdge";

describe("an outward fillet or chamfer runs an edge out into a foot with the real OCCT kernel (Discussion #2775)", () => {
  let kernel: OcctKernel;

  beforeAll(async () => {
    const wasm = join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm");
    kernel = await OcctKernel.init({ wasm });
  });

  // The edges of a box lying in the plane y = level.
  function edgesAt(solid: ShapeHandle, level: number) {
    return kernel.getSubShapes(solid, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return Math.abs(b.ymin - level) < 1e-6 && Math.abs(b.ymax - level) < 1e-6;
    });
  }

  function edgeAlongX(solid: ShapeHandle, level: number, z: number) {
    return edgesAt(solid, level).filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.xmax - b.xmin > 1 && Math.abs(b.zmin - z) < 1e-6;
    });
  }

  it("adds a cove of the radius along one bottom edge of a box, out over the plate", () => {
    const box = kernel.makeBox(40, 20, 30);
    const result = outwardEdgeSolid(kernel, box, edgeAlongX(box, 0, 0), 5, false);
    expect(kernel.isValid(result)).toBe(true);
    // A square of the radius less its quarter circle, along the 40 mm edge.
    expect(kernel.getVolume(result) - kernel.getVolume(box)).toBeCloseTo(40 * (25 - (Math.PI * 25) / 4), 1);
    const bounds = kernel.getBoundingBox(result);
    expect(bounds.zmin).toBeCloseTo(-5, 3);
    expect(bounds.ymin).toBeCloseTo(0, 6);
    expect(bounds.xmin).toBeCloseTo(0, 3);
  });

  it("adds a 45 degree wedge along a bottom edge for the outward chamfer", () => {
    const box = kernel.makeBox(40, 20, 30);
    const result = outwardEdgeSolid(kernel, box, edgeAlongX(box, 0, 0), 4, true);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getVolume(result) - kernel.getVolume(box)).toBeCloseTo(40 * 8, 1);
  });

  it("runs all four bottom edges out into one mitred foot", () => {
    const box = kernel.makeBox(40, 20, 30);
    const result = outwardEdgeSolid(kernel, box, edgesAt(box, 0), 3, true);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getSubShapes(result, "solid")).toHaveLength(1);
    const bounds = kernel.getBoundingBox(result);
    expect(bounds.xmin).toBeCloseTo(-3, 3);
    expect(bounds.xmax).toBeCloseTo(43, 3);
    expect(bounds.zmin).toBeCloseTo(-3, 3);
    expect(bounds.zmax).toBeCloseTo(33, 3);
    expect(bounds.ymin).toBeCloseTo(0, 6);
    // The wedge's cross section (4.5 mm^2) swept round the outline: the four sides plus the mitred corners.
    const centroid = 1; // a third of 3 mm out from the wall
    expect(kernel.getVolume(result) - kernel.getVolume(box)).toBeCloseTo(4.5 * (2 * (40 + 30) + 8 * centroid), 0);
  });

  it("runs the top edges out into a brim under the top face", () => {
    const box = kernel.makeBox(40, 20, 30);
    const result = outwardEdgeSolid(kernel, box, edgesAt(box, 20), 2, false);
    expect(kernel.isValid(result)).toBe(true);
    const bounds = kernel.getBoundingBox(result);
    expect(bounds.ymax).toBeCloseTo(20, 6);
    expect(bounds.xmin).toBeCloseTo(-2, 3);
  });

  it("keeps a boss that stands above the face the brim runs out along", () => {
    const boss = kernel.translate(kernel.makeBox(6, 3, 6), 10, 20, 10);
    const body = kernel.getSubShapes(kernel.fuse(kernel.makeBox(40, 20, 30), boss), "solid")[0];
    const rim = edgesAt(body, 20).filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.xmax - b.xmin > 39 || b.zmax - b.zmin > 29;
    });
    expect(rim).toHaveLength(4);
    const result = outwardEdgeSolid(kernel, body, rim, 2, true);
    expect(kernel.isValid(result)).toBe(true);
    expect(kernel.getBoundingBox(result).ymax).toBeCloseTo(23, 6);
    expect(kernel.getVolume(result) - kernel.getVolume(body)).toBeCloseTo(2 * (2 * (40 + 30) + 8 * (2 / 3)), 0);
  });

  it("keeps a tiny boss on a large plate", () => {
    const boss = kernel.translate(kernel.makeBox(2, 1.5, 2), 50, 20, 50);
    const body = kernel.getSubShapes(kernel.fuse(kernel.makeBox(200, 20, 100), boss), "solid")[0];
    const long = edgesAt(body, 20).filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return b.xmax - b.xmin > 199;
    });
    const result = outwardEdgeSolid(kernel, body, long, 2, true);
    expect(kernel.getBoundingBox(result).ymax).toBeCloseTo(21.5, 6);
  });

  it("refuses an edge whose wall goes on flush above, where the run-out would follow it under the step", () => {
    // A 40 x 20 x 30 base with a step on its left half, flush with the front and back walls.
    const step = kernel.translate(kernel.makeBox(20, 10, 30), 0, 20, 0);
    const body = kernel.getSubShapes(kernel.unifySameDomain(kernel.fuse(kernel.makeBox(40, 20, 30), step)), "solid")[0];
    const lower = edgeAlongX(body, 20, 30).filter((edge) => kernel.getBoundingBox(edge, false).xmin > 19);
    expect(lower).toHaveLength(1);
    expect(() => outwardEdgeSolid(kernel, body, lower, 2, true)).toThrow(OUTWARD_EDGE_FAILED_MESSAGE);
  });

  it("follows the chain past the body's own edges to the wall under a step", () => {
    // As above, with the free half's edge split in two: only the outer piece is picked.
    const step = kernel.translate(kernel.makeBox(20, 10, 30), 0, 20, 0);
    const stepped = kernel.unifySameDomain(kernel.fuse(kernel.makeBox(40, 20, 30), step));
    const body = kernel.getSubShapes(kernel.fuse(stepped, kernel.translate(kernel.makeBox(20, 20, 30), 40, 0, 0)), "solid")[0];
    const outer = edgeAlongX(body, 20, 30).filter((edge) => kernel.getBoundingBox(edge, false).xmin > 39);
    expect(outer).toHaveLength(1);
    expect(() => outwardEdgeSolid(kernel, body, outer, 2, true)).toThrow(OUTWARD_EDGE_FAILED_MESSAGE);
  });

  it("flares the foot of a cylinder round its whole rim", () => {
    const cylinder = kernel.makeCylinder(10, 20);
    const rim = kernel.getSubShapes(cylinder, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return kernel.curveType(edge) !== "line" && Math.abs(b.zmax) < 1e-6;
    });
    expect(rim).toHaveLength(1);
    const result = outwardEdgeSolid(kernel, cylinder, rim, 2, false);
    expect(kernel.isValid(result)).toBe(true);
    const bounds = kernel.getBoundingBox(result);
    expect(bounds.xmax).toBeCloseTo(12, 2);
    expect(bounds.zmin).toBeCloseTo(0, 6);
    // Pappus: the square of the radius less its quarter circle, swept round the axis at its centroid's distance.
    const r = 2;
    const area = r * r * (1 - Math.PI / 4);
    const centroid = (r * (5 / 6 - Math.PI / 4)) / (1 - Math.PI / 4);
    expect(kernel.getVolume(result) - kernel.getVolume(cylinder)).toBeCloseTo(2 * Math.PI * (10 + centroid) * area, 1);
  });

  it("finds the outside of a flat face with a hole in it, the foot of a tube, and of a mirrored body", () => {
    // The ring at the tube's foot has its centre of mass in the hole: the side must come from the face itself.
    const tube = kernel.cut(kernel.makeCylinder(10, 20), kernel.makeCylinder(6, 20));
    const outerRim = kernel.getSubShapes(tube, "edge").filter((edge) => {
      const b = kernel.getBoundingBox(edge, false);
      return kernel.curveType(edge) !== "line" && Math.abs(b.zmax) < 1e-6 && b.xmax > 9;
    });
    expect(outerRim).toHaveLength(1);
    const foot = outwardEdgeSolid(kernel, tube, outerRim, 2, true);
    expect(kernel.isValid(foot)).toBe(true);
    const footBounds = kernel.getBoundingBox(foot);
    expect(footBounds.xmax).toBeCloseTo(12, 2);
    expect(footBounds.zmin).toBeCloseTo(0, 6);
    // A mirrored box: its faces come out reversed, and the foot still goes out over the plate.
    const mirrored = kernel.mirror(kernel.makeBoxFromCorners({ x: 0, y: 0, z: 0 }, { x: 30, y: 10, z: 20 }), { x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 });
    const result = outwardEdgeSolid(kernel, mirrored, edgesAt(mirrored, 0), 3, true);
    expect(kernel.isValid(result)).toBe(true);
    const bounds = kernel.getBoundingBox(result);
    expect(bounds.xmin).toBeCloseTo(-33, 2);
    expect(bounds.xmax).toBeCloseTo(3, 2);
    expect(bounds.ymin).toBeCloseTo(0, 6);
  });

  it("refuses an edge with no flat face beside it", () => {
    // A torus has no flat face at all.
    const torus = kernel.makeTorus(10, 3);
    const seam = kernel.getSubShapes(torus, "edge");
    expect(() => outwardEdgeSolid(kernel, torus, seam.slice(0, 1), 1, false)).toThrow(OUTWARD_EDGE_FLAT_FACE_MESSAGE);
  });
});
