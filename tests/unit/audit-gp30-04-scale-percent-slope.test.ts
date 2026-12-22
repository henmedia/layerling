import { describe, expect, it } from "vitest";
import { meshForShape } from "@/lib/editorMeshCore";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { shapeHasNarrow, shapeHasSideDrop, shapeHasSlope } from "@/lib/slopeAlong";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const noLimit = () => 10_000;

function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Body",
    kind,
    color: "#f2b632",
    x: 0,
    z: 0,
    elevation: 0,
    size: 50,
    width: 50,
    depth: 40,
    height: 30,
    rotation: 0,
    ...extra,
  });
}

function applyPercent(shape: WorkplaneShape, percent: number): WorkplaneShape {
  const res = scaleShapesByPercent([shape], percent, "together", noLimit);
  expect(res.ok).toBe(true);
  if (!res.ok) throw new Error(res.reason);
  return canonicalizeShape({ ...shape, ...res.patches[0].patch });
}

describe("Audit gp30-04: scaleShapesByPercent scales slopeEnd, sideDrop, and narrowEnd", () => {
  it("scales slopeEnd, sideDrop, and narrowEnd proportionally when scaling down and up", () => {
    const sloped = makeShape("box", { width: 40, depth: 50, height: 30, size: 50, slopeEnd: 15, sideDrop: 6, narrowSide: "back", narrowEnd: 20 });

    const half = applyPercent(sloped, 50);
    expect(half.height).toBeCloseTo(15, 6);
    expect(half.slopeEnd).toBeCloseTo(7.5, 6);
    expect(half.sideDrop).toBeCloseTo(3, 6);
    expect(half.narrowEnd).toBeCloseTo(10, 6);
    expect(shapeHasSlope(half)).toBe(true);
    expect(shapeHasSideDrop(half)).toBe(true);
    expect(shapeHasNarrow(half)).toBe(true);

    const doubled = applyPercent(sloped, 200);
    expect(doubled.height).toBeCloseTo(60, 6);
    expect(doubled.slopeEnd).toBeCloseTo(30, 6);
    expect(doubled.sideDrop).toBeCloseTo(12, 6);
    expect(doubled.narrowEnd).toBeCloseTo(40, 6);
  });

  it("does not invent a phantom slope on a flat body with explicit slopeEnd === height", () => {
    const flat = makeShape("box", { width: 50, depth: 40, height: 30, slopeEnd: 30, sideDrop: 0 });
    const doubled = applyPercent(flat, 200);
    expect(doubled.height).toBeCloseTo(60, 6);
    expect(doubled.slopeEnd).toBeCloseTo(60, 6);
    expect(doubled.sideDrop).toBe(0);
    expect(shapeHasSlope(doubled)).toBe(false);
    expect(shapeHasSideDrop(doubled)).toBe(false);
  });

  it("scales sloped tubes without touching stray narrowEnd and keeps mesh proportions matching", () => {
    const tube = makeShape("tube", { width: 30, depth: 30, height: 40, bevel: 3, slopeSide: "left", slopeEnd: 20, sideDrop: 4, narrowEnd: 12 });
    const halfTube = applyPercent(tube, 50);
    expect(halfTube.slopeEnd).toBeCloseTo(10, 6);
    expect(halfTube.sideDrop).toBeCloseTo(2, 6);
    expect(halfTube.narrowEnd).toBe(12);

    const box = makeShape("box", { width: 40, depth: 50, height: 30, size: 50, slopeSide: "back", slopeEnd: 15 });
    const halfBox = applyPercent(box, 50);
    const mesh = meshForShape(halfBox);
    const backTopY = Math.max(...mesh.vertices.filter(([, , z]) => z < -12.4).map(([, y]) => y));
    expect(backTopY).toBeCloseTo(7.5, 2);
  });

  it("leaves plain bodies without slope fields and 100% scaling unchanged (control)", () => {
    const plain = makeShape("box", { width: 40, depth: 30, height: 20 });
    const res = scaleShapesByPercent([plain], 150, "together", noLimit);
    expect(res.ok).toBe(true);
    if (!res.ok) return;
    expect(res.patches[0].patch.width).toBeCloseTo(60, 6);
    expect(res.patches[0].patch.depth).toBeCloseTo(45, 6);
    expect(res.patches[0].patch.height).toBeCloseTo(30, 6);
    expect("slopeEnd" in res.patches[0].patch).toBe(false);
    expect("sideDrop" in res.patches[0].patch).toBe(false);
    expect("narrowEnd" in res.patches[0].patch).toBe(false);

    const sloped = makeShape("ellipse", { width: 50, depth: 40, height: 30, slopeEnd: 18, sideDrop: 5, narrowSide: "left", narrowEnd: 16 });
    const same = applyPercent(sloped, 100);
    expect(shapeWidth(same)).toBeCloseTo(50, 6);
    expect(shapeDepth(same)).toBeCloseTo(40, 6);
    expect(same.slopeEnd).toBeCloseTo(18, 6);
    expect(same.sideDrop).toBeCloseTo(5, 6);
    expect(same.narrowEnd).toBeCloseTo(16, 6);
  });
});
