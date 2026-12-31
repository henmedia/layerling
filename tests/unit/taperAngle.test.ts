import { describe, expect, it } from "vitest";
import { withExtrudeDeformsKept } from "@/lib/editorSketchCad";
import { UNDEFORMED_PATCH } from "@/lib/keepShapeZone";
import { groupDeformOf } from "@/lib/groupMarks";
import { scaledHorizontalShapePatch } from "@/lib/scaleByPercent";
import { reconcileTubeBellPatch, tubeBellPlan } from "@/lib/tubeBell";
import { heldTaperAngle, minTaperAngle, shownTaperAngle, taperAngleRequest, withTaperAngles } from "@/lib/taperAngle";
import { canonicalizeShape, shapeHasTaper, shapeOverallFootprintDimensions, shapeTaperDimensions, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** Discussion #3292: the sides of a box at a typed angle; the bottom stays, the top follows. */
const box = (extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "a", name: "Box", kind: "box", x: 0, z: 0, elevation: 0, width: 30, depth: 20, height: 20, size: 30, rotation: 0, color: "#ff0000", hole: false, ...extra,
} as WorkplaneShape);
const change = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...withTaperAngles(shape, patch) });
const tan = (degrees: number) => Math.tan((degrees * Math.PI) / 180);
const ends = (shape: WorkplaneShape) => shapeTaperDimensions(shape);

describe("sides at an angle (Discussion #3292)", () => {
  it("sets the top over the bottom, and only on the two sides asked for", () => {
    const leaning = change(box(), { taperAngleWidth: 10 });
    expect(ends(leaning).topWidth).toBeCloseTo(30 + 40 * tan(10), 6);
    expect(ends(leaning).bottomWidth).toBeCloseTo(30, 6);
    expect(ends(leaning).topDepth).toBeCloseTo(20, 6);
    expect(shownTaperAngle(leaning, "width")).toBe(10);
    expect(shownTaperAngle(leaning, "depth")).toBe(0);
  });

  it("follows a new height, also over many small steps of a drag", () => {
    let shape = change(box(), { taperAngleWidth: 10, taperAngleDepth: -5 });
    for (let height = 20; height <= 40; height += 0.5) shape = change(shape, { height });
    expect(ends(shape).topWidth).toBeCloseTo(30 + 80 * tan(10), 6);
    expect(ends(shape).topDepth).toBeCloseTo(20 - 80 * tan(5), 6);
    expect(ends(shape).bottomWidth).toBeCloseTo(30, 6);
    expect(shape.taperAngleWidth).toBe(10);
  });

  it("a new width is that of the wider end, and the angle stays", () => {
    for (const angle of [10, -10]) {
      const shape = change(box(), { taperAngleWidth: angle });
      const width = shapeOverallFootprintDimensions(shape).width;
      const wider = change(shape, scaledHorizontalShapePatch(shape, 1.5, 1));
      expect(shapeOverallFootprintDimensions(wider).width).toBeCloseTo(1.5 * width, 6);
      expect(heldTaperAngle(wider, "width")).toBe(angle);
      expect(shownTaperAngle(wider, "width")).toBe(angle);
    }
  });

  it("a new bottom keeps the angle, a new top lets it go on its own side alone", () => {
    const shape = change(box(), { taperAngleWidth: 10, taperAngleDepth: 10 });
    const bottom = change(shape, { taperBottomWidth: 40, taperBottomDepth: ends(shape).bottomDepth });
    expect(ends(bottom).topWidth).toBeCloseTo(40 + 40 * tan(10), 6);
    const top = change(shape, { taperTopWidth: 50, taperTopDepth: ends(shape).topDepth });
    expect(top.taperAngleWidth).toBeUndefined();
    expect(top.taperAngleDepth).toBe(10);
    const higher = change(top, { height: 40 });
    expect(ends(higher).topWidth).toBeCloseTo(50, 6);
    expect(ends(higher).topDepth).toBeCloseTo(20 + 80 * tan(10), 6);
  });

  it("sides that meet below the top end in an edge, and get their angle back on a lower body", () => {
    const steep = change(box(), { taperAngleDepth: -20 });
    const high = change(steep, { height: 60 });
    expect(ends(high).topDepth).toBeCloseTo(0.01, 6);
    expect(shownTaperAngle(high, "depth")).toBeGreaterThan(-20);
    expect(shownTaperAngle(high, "depth")).toBeGreaterThanOrEqual(minTaperAngle(high, "depth") - 0.011);
    const low = change(high, { height: 20 });
    expect(ends(low).topDepth).toBeCloseTo(20 - 40 * tan(20), 6);
    expect(shownTaperAngle(low, "depth")).toBe(-20);
  });

  it("a flaring body pulled too narrow for its angle has it again when pulled back", () => {
    const shape = change(box(), { taperAngleWidth: 30 });
    const start = ends(shape).topWidth;
    const narrow = change(shape, scaledHorizontalShapePatch(shape, 1 / 6, 1));
    expect(ends(narrow).bottomWidth).toBeCloseTo(0.01, 6);
    const higher = change(narrow, { height: 21 });
    expect(ends(higher).topWidth).toBeCloseTo(ends(narrow).topWidth, 6);
    const back = change(higher, scaledHorizontalShapePatch(higher, start / ends(higher).topWidth, 1));
    expect(ends(back).topWidth).toBeCloseTo(start, 6);
    expect(shownTaperAngle(back, "width")).toBe(30);
  });

  it("0 makes a straight body without ends of its own, which a new width does not leave behind", () => {
    const straight = change(change(box(), { taperAngleWidth: 10 }), { taperAngleWidth: 0 });
    expect(shapeHasTaper(straight)).toBe(false);
    expect(straight.taperTopWidth).toBeUndefined();
    expect(shapeHasTaper(change(straight, { width: 60 }))).toBe(false);
  });

  it("a uniform scale keeps angle and form", () => {
    const shape = change(box(), { taperAngleWidth: 12, taperAngleDepth: -7 });
    const twice = change(shape, { ...scaledHorizontalShapePatch(shape, 2, 2), height: 40 });
    expect(ends(twice).topWidth).toBeCloseTo(2 * ends(shape).topWidth, 6);
    expect(ends(twice).topDepth).toBeCloseTo(2 * ends(shape).topDepth, 6);
    expect(heldTaperAngle(twice, "depth")).toBe(-7);
  });

  it("leaves bodies without an angle, and changes that are not of size, alone", () => {
    const patch = { height: 50 };
    expect(withTaperAngles(box({ taperTopWidth: 10 }), patch)).toBe(patch);
    const shape = change(box(), { taperAngleWidth: 10 });
    expect(withTaperAngles(shape, { x: 5 })).toEqual({ x: 5 });
  });

  it("does not taper a body again whose taper went into its mesh", () => {
    const shape = change(box(), { taperAngleWidth: 10 });
    expect(change({ ...shape, ...UNDEFORMED_PATCH }, { height: 40 }).taperTopWidth).toBeUndefined();
    const baked = { ...shape, taperTopWidth: undefined, taperBottomWidth: undefined, taperTopDepth: undefined, taperBottomDepth: undefined };
    expect(shapeHasTaper(change(baked, { height: 40 }))).toBe(false);
  });

  it("stays with a sketch body and a group built again, and with the saved body", () => {
    const shape = change(box(), { taperAngleWidth: 10 });
    const sketch = withExtrudeDeformsKept(box({ width: 60, height: 40 }), shape);
    expect(ends(sketch).topWidth).toBeCloseTo(60 + 80 * tan(10), 2);
    expect(heldTaperAngle(sketch, "width")).toBe(10);
    const group = box({ height: 40 });
    const again = { ...group, ...groupDeformOf(shape, group) };
    expect(ends(again).topWidth).toBeCloseTo(30 + 80 * tan(10), 6);
    expect(heldTaperAngle(again, "width")).toBe(10);
    expect(workplaneShapesEqual(shape, { ...shape, taperAngleWidth: 11 })).toBe(false);
    expect(canonicalizeShape(JSON.parse(JSON.stringify(shape))).taperAngleWidth).toBe(10);
  });

  it("a very low body whose taper went into its mesh is not tapered again either", () => {
    const shape = change(box({ height: 0.1 }), { taperAngleWidth: 1 });
    expect(heldTaperAngle(shape, "width")).toBe(1);
    const baked = { ...shape, taperTopWidth: undefined, taperBottomWidth: undefined, taperTopDepth: undefined, taperBottomDepth: undefined };
    expect(shapeHasTaper(change(baked, { height: 50 }))).toBe(false);
  });

  it("a pipe with a bell keeps its own diameter when its sides get an angle, and has the bell back at 0", () => {
    const tube = box({ kind: "tube", width: 24.4, depth: 24.4, size: 24.4, height: 50, bevel: 2, bellEnd: "start", bellClearance: 0.2 });
    const pipe = tubeBellPlan(tube).pipeOuterDiameter;
    expect(tubeBellPlan(tube).active).toBe(true);
    const typed = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => change(shape, reconcileTubeBellPatch(shape, patch));
    const leaning = typed(tube, { taperAngleWidth: 10 });
    expect(ends(leaning).bottomWidth).toBeCloseTo(pipe, 4);
    expect(ends(leaning).topWidth).toBeCloseTo(pipe + 100 * tan(10), 4);
    expect(ends(leaning).topDepth).toBeCloseTo(pipe, 4);
    const back = typed(leaning, { taperAngleWidth: 0 });
    expect(tubeBellPlan(back).active).toBe(true);
    expect(tubeBellPlan(back).pipeOuterDiameter).toBeCloseTo(pipe, 4);
    expect(shapeHasTaper(back)).toBe(false);
  });

  it("the bell also comes back whole with both sides, a new width in the same call or the old top typed by hand", () => {
    const typed = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => change(shape, reconcileTubeBellPatch(shape, patch));
    for (const kind of ["tube", "ring"] as const) {
      const tube = box({ kind, width: 24.4, depth: 24.4, size: 24.4, height: 30, bevel: 2, bellEnd: "start", bellClearance: 0.2 });
      const both = typed(tube, { taperAngleWidth: 1, taperAngleDepth: 1 });
      expect(ends(both).bottomWidth).toBeCloseTo(20, 4);
      expect(tubeBellPlan(typed(both, { taperAngleWidth: 0, taperAngleDepth: 3.4e-15 })).pipeOuterDiameter).toBeCloseTo(20, 4);
      const one = typed(tube, { taperAngleWidth: 10 });
      const wide = typed(one, { taperAngleWidth: 0, width: 30, depth: 30 });
      expect(tubeBellPlan(wide)).toMatchObject({ active: true, pipeOuterDiameter: 30 });
      const byHand = typed(one, { taperTopWidth: 20, taperTopDepth: 20 });
      expect(tubeBellPlan(byHand)).toMatchObject({ active: true, pipeOuterDiameter: 20 });
      expect(byHand.taperAngleWidth).toBeUndefined();
      // An angle as large as the bell is wider, together with a new wall.
      const wall = typed(tube, { bevel: 4, taperAngleWidth: 4 });
      expect(ends(wall).bottomWidth).toBeCloseTo(20, 4);
    }
  });

  it("an AI's angle 0 sets a side upright that was tapered by its sizes", () => {
    const shape = box({ taperTopWidth: 10, taperBottomWidth: 30 });
    expect(ends(change(shape, taperAngleRequest(shape, { taperAngleWidth: 0 }))).topWidth).toBeCloseTo(30, 6);
    const low = { taperBottomWidth: 10, taperAngleWidth: 0 };
    expect(ends(change(box(), { taperBottomWidth: 10, ...taperAngleRequest(box(), low) })).topWidth).toBeCloseTo(10, 6);
    const both = { taperTopWidth: 10, taperAngleWidth: 0 };
    expect(ends(change(box(), { taperTopWidth: 10, ...taperAngleRequest(box(), both) })).topWidth).toBeCloseTo(30, 6);
  });

  it("an AI's settings block given back changes nothing, a new top lets the angle go, a new bottom keeps it", () => {
    const shape = change(box(), { taperAngleWidth: 10 });
    const block = { taperAngleWidth: 10, taperTopWidth: shape.taperTopWidth, taperBottomWidth: shape.taperBottomWidth };
    const same = change(shape, { ...block, ...taperAngleRequest(shape, block) });
    expect(ends(same).topWidth).toBeCloseTo(ends(shape).topWidth, 6);
    expect(heldTaperAngle(same, "width")).toBe(10);
    const top = change(shape, { taperTopWidth: 33, ...taperAngleRequest(shape, { ...block, taperTopWidth: 33 }) });
    expect(ends(top).topWidth).toBeCloseTo(33, 6);
    expect(top.taperAngleWidth).toBeUndefined();
    const bottom = change(shape, { taperBottomWidth: 40, ...taperAngleRequest(shape, { ...block, taperBottomWidth: 40 }) });
    expect(ends(bottom).topWidth).toBeCloseTo(40 + 40 * tan(10), 6);
    expect(taperAngleRequest({ ...shape, kind: "gear" }, { taperAngleWidth: 5 })).toEqual({});
  });
});
