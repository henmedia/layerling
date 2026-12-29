import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { unevenFilletSolid } from "@/lib/cadUnevenFillet";
import { UNEVEN_FILLET_FAILED_MESSAGE, UNEVEN_FILLET_FLAT_FACE_MESSAGE } from "@/lib/cadUnevenFilletMessages";

/* A fillet that reaches further along one face than along the other (Issue #198), on the real kernel. y is up. */
describe("an uneven fillet", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const near = (a: number, b: number) => Math.abs(a - b) < 1e-3;
  const box = (shape: ShapeHandle) => cad.getBoundingBox(shape, false);
  const edgesWhere = (solid: ShapeHandle, test: (b: ReturnType<typeof box>) => boolean) => cad.getSubShapes(solid, "edge").filter((edge) => test(box(edge)));
  const top = (solid: ShapeHandle) => { const y = box(solid).ymax; return edgesWhere(solid, (b) => near(b.ymin, y)); };
  const upright = (solid: ShapeHandle) => edgesWhere(solid, (b) => near(b.xmin, b.xmax) && near(b.zmin, b.zmax));
  const only = (shape: ShapeHandle) => cad.getSubShapes(shape, "solid")[0];
  const kinds = (solid: ShapeHandle) => cad.getSubShapes(solid, "face").map((face) => cad.surfaceType(face));
  // A cylinder standing up: the kernel makes it along z.
  const standing = (radius: number, height: number) => cad.transform(cad.makeCylinder(radius, height), [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0]);
  const corner = 1 - Math.PI / 4;

  function sound(solid: ShapeHandle) {
    expect(cad.isValid(solid)).toBe(true);
    expect(cad.isSolid(solid)).toBe(true);
  }

  it("takes away the corner outside a quarter ellipse, the first size on the flat face, the second down the wall", () => {
    const solid = cad.makeBox(40, 20, 30);
    const front = edgesWhere(solid, (b) => near(b.ymin, 20) && near(b.zmax, 0));
    expect(front).toHaveLength(1);
    const made = unevenFilletSolid(cad, solid, front, 2, 6);
    sound(made);
    expect(cad.getVolume(solid) - cad.getVolume(made)).toBeCloseTo(corner * 2 * 6 * 40, 2);
    expect(kinds(made).filter((kind) => kind === "plane")).toHaveLength(6);
    // The top starts 2 mm in, the front ends 6 mm down.
    expect(edgesWhere(made, (b) => near(b.ymin, 20) && near(b.ymax, 20) && near(b.zmin, 2) && near(b.zmax, 2))).toHaveLength(1);
    expect(edgesWhere(made, (b) => near(b.ymin, 14) && near(b.ymax, 14) && near(b.zmin, 0) && near(b.zmax, 0))).toHaveLength(1);
  });

  it("goes round corners, rims and holes, and leaves a body that takes the next fillet", () => {
    const bodies: [string, () => ShapeHandle, (solid: ShapeHandle) => ShapeHandle[]][] = [
      ["box", () => cad.makeBox(40, 20, 30), top],
      ["cylinder", () => standing(15, 20), top],
      ["hole", () => only(cad.cut(cad.makeBox(40, 20, 40), cad.translate(standing(8, 60), 20, -20, 20))), (solid) => edgesWhere(solid, (b) => near(b.ymin, 20) && b.xmin > 5 && b.xmax < 35)],
      ["L", () => only(cad.cut(cad.makeBox(40, 20, 40), cad.translate(cad.makeBox(20, 20, 20), 20, 0, 20))), top],
      ["rounded box", () => { const solid = cad.makeBox(40, 20, 30); return cad.fillet(solid, upright(solid), 8); }, top],
    ];
    for (const [name, make, pick] of bodies) for (const [amount, side] of [[2, 6], [3, 3.5]]) {
      const solid = make();
      const edges = pick(solid);
      expect(edges.length, name).toBeGreaterThan(0);
      const made = unevenFilletSolid(cad, solid, edges, amount, side);
      sound(made);
      expect(cad.getVolume(made), name).toBeLessThan(cad.getVolume(solid));
      const foot = edgesWhere(made, (b) => near(b.ymax, box(made).ymin));
      sound(only(cad.fillet(made, foot, 1)));
    }
  }, 60_000);

  it("rounds the upright edges with the first size when they are picked with the top ones", () => {
    const solid = cad.makeBox(40, 20, 30);
    const made = unevenFilletSolid(cad, solid, [...top(solid), ...upright(solid)], 3, 5);
    sound(made);
    // At the foot the outline is a 40 by 30 rectangle with corners of 3 mm.
    const foot = cad.getSubShapes(made, "face").filter((face) => near(box(face).ymax, 0))[0];
    expect(cad.getSurfaceArea(foot)).toBeCloseTo(40 * 30 - 4 * corner * 9, 2);
  });

  it("measures on the front face when its four edges are picked", () => {
    const solid = cad.makeBox(40, 20, 30);
    const front = edgesWhere(solid, (b) => near(b.zmax, 0));
    expect(front).toHaveLength(4);
    const made = unevenFilletSolid(cad, solid, front, 2, 6);
    sound(made);
    // The same as a body that lies on its back, with the front as its top.
    const lying = cad.makeBox(40, 30, 20);
    expect(cad.getVolume(made)).toBeCloseTo(cad.getVolume(unevenFilletSolid(cad, lying, top(lying), 2, 6)), 2);
    expect(edgesWhere(made, (b) => near(b.zmin, 0) && near(b.zmax, 0) && near(b.ymin, 2) && near(b.ymax, 2))).toHaveLength(1);
  });

  it("fills an inner corner in, and keeps its faces whole", () => {
    const solid = only(cad.cut(cad.makeBox(40, 20, 40), cad.translate(cad.makeBox(40, 15, 30), 0, 5, 10)));
    const inner = edgesWhere(solid, (b) => near(b.ymin, 5) && near(b.ymax, 5) && near(b.zmin, 10) && near(b.zmax, 10));
    expect(inner).toHaveLength(1);
    const made = unevenFilletSolid(cad, solid, inner, 6, 3);
    sound(made);
    expect(cad.getVolume(made) - cad.getVolume(solid)).toBeCloseTo(corner * 6 * 3 * 40, 2);
    expect(cad.getSubShapes(made, "face")).toHaveLength(cad.getSubShapes(solid, "face").length + 1);
  });

  it("measures from the turned face of a turned body", () => {
    const turn = Math.PI / 6;
    const matrix = [Math.cos(turn), -Math.sin(turn), 0, 100, Math.sin(turn), Math.cos(turn), 0, 50, 0, 0, 1, -30];
    const solid = cad.makeBox(40, 20, 30);
    const edges = top(solid);
    const straight = cad.getVolume(unevenFilletSolid(cad, solid, edges, 2, 5));
    const turned = cad.transform(solid, matrix);
    const picked = edges.map((edge) => cad.getSubShapes(turned, "edge")[cad.subShapesIndexed(solid, edge, "edge")[0]]);
    const made = unevenFilletSolid(cad, turned, picked, 2, 5);
    sound(made);
    expect(cad.getVolume(made)).toBeCloseTo(straight, 2);
  });

  it("is the plain fillet with two equal sizes, runs check on it, and refuses edges with no flat face in common", () => {
    const solid = cad.makeBox(40, 20, 30);
    const edges = top(solid);
    let checked = false;
    expect(cad.getVolume(unevenFilletSolid(cad, solid, edges, 3, 3, () => { checked = true; }))).toBeCloseTo(cad.getVolume(cad.fillet(solid, edges, 3)), 6);
    expect(checked).toBe(true);
    const before = cad.shapeCount;
    expect(() => unevenFilletSolid(cad, solid, edges, 3, 3, () => { throw new Error("rejected"); })).toThrow("rejected");
    expect(cad.shapeCount).toBe(before);
    // One edge along each axis, from three different corners: no direction serves all three.
    const cross = cad.fuse(cad.makeCylinder(5, 40), cad.transform(cad.makeCylinder(5, 40), [0, 0, 1, -20, 0, 1, 0, 0, -1, 0, 0, 20]));
    const seam = cad.getSubShapes(cross, "edge").filter((edge) => cad.curveType(edge) !== "line" && cad.curveType(edge) !== "circle");
    expect(seam.length).toBeGreaterThan(0);
    expect(() => unevenFilletSolid(cad, cross, seam, 1, 2)).toThrow(UNEVEN_FILLET_FLAT_FACE_MESSAGE);
  });

  it("says so in its own words where the kernel cannot stretch the body", () => {
    const solid = cad.makeBox(40, 20, 30);
    const edges = top(solid);
    const before = cad.shapeCount;
    const stretch = vi.spyOn(cad, "generalTransform").mockImplementation(() => { throw new Error("generalTransform: Geom_TrimmedCurve::U1 == U2"); });
    try {
      expect(() => unevenFilletSolid(cad, solid, edges, 1, 2)).toThrow(UNEVEN_FILLET_FAILED_MESSAGE);
    } finally {
      stretch.mockRestore();
    }
    expect(cad.shapeCount).toBe(before);
  });
});
