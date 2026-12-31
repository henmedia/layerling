import { describe, expect, it } from "vitest";
import { withOwnSizeScaled } from "@/lib/alignSize";
import { resizedCopy } from "@/lib/duplicateResize";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { heldTaperAngle, shownTaperAngle, withTaperAngles } from "@/lib/taperAngle";
import { canonicalizeShape, shapeTaperDimensions } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const box = (extra: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id: "a", name: "Box", kind: "box", x: 0, z: 0, elevation: 0, width: 30, depth: 20, height: 20, size: 30, rotation: 0, color: "#ff0000", hole: false, ...extra,
} as WorkplaneShape);
const change = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...withTaperAngles(shape, patch) });
const tan = (deg: number) => Math.tan((deg * Math.PI) / 180);

describe("Audit gp51-19: taper angles preserved across alignSize, duplicateResize, and scaleByPercent", () => {
  it("keeps taper angles when matching height or width in alignSize", () => {
    const angled = change(box(), { taperAngleWidth: 10, taperAngleDepth: -5 });
    const taller = withOwnSizeScaled(angled, "height", 2);
    expect(shapeTaperDimensions(taller).topWidth).toBeCloseTo(30 + 80 * tan(10), 6);
    expect(shapeTaperDimensions(taller).topDepth).toBeCloseTo(20 - 80 * tan(5), 6);
    expect(heldTaperAngle(taller, "width")).toBe(10);
    expect(shownTaperAngle(taller, "width")).toBe(10);
    expect(heldTaperAngle(taller, "depth")).toBe(-5);

    const wider = withOwnSizeScaled(angled, "width", 2);
    expect(heldTaperAngle(wider, "width")).toBe(10);
    expect(shownTaperAngle(wider, "width")).toBe(10);
    expect(shapeTaperDimensions(wider).topWidth).toBeCloseTo(2 * shapeTaperDimensions(angled).topWidth, 6);
    expect(shapeTaperDimensions(wider).bottomWidth).toBeCloseTo(shapeTaperDimensions(wider).topWidth - 40 * tan(10), 6);
  });

  it("keeps taper angles when repeating a resize in resizedCopy (duplicateResize)", () => {
    const angled = change(box(), { taperAngleWidth: 10, taperAngleDepth: -5 });
    const taller = resizedCopy(angled, { width: 1, depth: 1, height: 2 });
    expect(shapeTaperDimensions(taller).topWidth).toBeCloseTo(30 + 80 * tan(10), 6);
    expect(shapeTaperDimensions(taller).topDepth).toBeCloseTo(20 - 80 * tan(5), 6);
    expect(heldTaperAngle(taller, "width")).toBe(10);
    expect(heldTaperAngle(taller, "depth")).toBe(-5);

    const wider = resizedCopy(angled, { width: 1.5, depth: 1, height: 1 });
    expect(heldTaperAngle(wider, "width")).toBe(10);
    expect(shownTaperAngle(wider, "width")).toBe(10);
  });

  it("keeps steep closed-top taper angle when scaling by percent", () => {
    const steep = change(box({ height: 60 }), { taperAngleDepth: -20 });
    expect(shapeTaperDimensions(steep).topDepth).toBeCloseTo(0.01, 6);
    const result = scaleShapesByPercent([steep], 200, "each", () => 1000);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    const scaled = canonicalizeShape({ ...steep, ...result.patches[0]!.patch });
    expect(shapeTaperDimensions(scaled).topDepth).toBeCloseTo(0.01, 6);
    expect(heldTaperAngle(scaled, "depth")).toBe(-20);
    const lowered = change(scaled, { height: 20 });
    expect(shownTaperAngle(lowered, "depth")).toBe(-20);
  });
});
