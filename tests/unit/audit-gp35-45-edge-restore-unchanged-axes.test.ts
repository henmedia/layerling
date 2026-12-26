import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { profileBarStartFields, profileBarStartSize } from "@/lib/profileBar";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

const made = (kind: string, more: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset(kind as never)!), id: "body", x: 0, z: 0, elevation: 0, hole: false, ...more } as WorkplaneShape);

function takenBack(shape: WorkplaneShape, [w, h, d]: readonly [number, number, number]) {
  const [width, depth] = [shapeWidth(shape), shapeDepth(shape)];
  const baked = canonicalizeShape({
    ...shape, kind: "mesh",
    importedMesh: { positions: [0, 0, 0, 1, 0, 0, 0, 1, 0], baseWidth: width, baseDepth: depth, baseHeight: shape.height, triangleCount: 1, sourceFormat: "stl" },
  } as WorkplaneShape);
  const entry: EdgeTreatmentHistoryEntry = { id: "e", createdAt: 1, feature: { kind: "fillet", amount: 0.5, edgeCount: 1 }, before: shape, appliedFrame: edgeTreatmentAppliedFrame(baked) };
  const pulled = canonicalizeShape({ ...baked, edgeTreatmentHistory: [entry], width: width * w, height: shape.height * h, depth: depth * d, size: Math.max(width * w, depth * d) });
  return restoreShapeBeforeEdgeTreatment(pulled, entry);
}

/*
 * Audit gp35-45 (follow-up of gp35-02 finding 3): resizing a filleted profile bar along its length (depth) alone ran
 * profileBarScaledPatch(before, 1, 1) and overwrote stored section values above maxRadius (e.g. 99 -> 6.95). Same twin
 * for arrow resized along height alone.
 */
describe("audit gp35-45: restoring edge treatments keeps stored values on unchanged section axes", () => {
  it("profile bar resized along depth alone keeps its stored radius", () => {
    const { width, height } = profileBarStartSize({ profileBarType: "i" });
    const bar = made("profileBar", { width, height, depth: 60, size: 60, ...profileBarStartFields("i", width, height), profileBarRadius: 99 });
    const restored = takenBack(bar, [1, 1, 2]);
    expect(shapeDepth(restored)).toBeCloseTo(120, 6);
    expect(restored.profileBarRadius).toBe(99);
  });

  it("profile bar resized across its section still scales section parameters", () => {
    const { width, height } = profileBarStartSize({ profileBarType: "i" });
    const bar = made("profileBar", { width, height, depth: 60, size: 60, ...profileBarStartFields("i", width, height), profileBarWeb: 3, profileBarFlange: 3, profileBarRadius: 2 });
    const restored = takenBack(bar, [2, 1, 1]);
    expect(restored.profileBarWeb).toBeCloseTo(6, 6);
    expect(restored.profileBarFlange).toBeCloseTo(3, 6);
  });

  it("arrow resized along height alone keeps its stored shaft width", () => {
    const arrow = made("arrow", { arrowShaft: 99 });
    const restored = takenBack(arrow, [1, 2, 1]);
    expect(restored.height).toBeCloseTo(arrow.height * 2, 6);
    expect(restored.arrowShaft).toBe(99);
  });

  it("arrow resized in plan still scales shaft and head", () => {
    const arrow = made("arrow", { arrowStyle: "straight", width: 40, depth: 20, arrowHead: 14, arrowShaft: 8 });
    const restored = takenBack(arrow, [2, 1, 1.5]);
    expect(restored.arrowHead).toBeCloseTo(28, 6);
    expect(restored.arrowShaft).toBeCloseTo(12, 6);
  });
});
