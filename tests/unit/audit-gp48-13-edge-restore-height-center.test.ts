import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment, type EdgeTreatmentHistoryEntry } from "@/lib/edgeTreatmentHistory";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeBellPlan } from "@/lib/tubeBell";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { ShapeKind, WorkplaneShape } from "@/types/layerling";

const ALL_ASSETS = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = ALL_ASSETS.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 15, -10),
    id,
    x: 15,
    z: -10,
    elevation: 12,
    ...patch,
  });
}

function makeShrunkTreated(shape: WorkplaneShape, factor: number): { treated: WorkplaneShape; entry: EdgeTreatmentHistoryEntry; centerY: number } {
  const entry: EdgeTreatmentHistoryEntry = {
    id: "et-1",
    feature: { id: "f-1", kind: "fillet", radius: 1, edgeIds: [1] },
    before: shape,
    appliedFrame: edgeTreatmentAppliedFrame(shape),
  };
  const centerY = (shape.elevation ?? 0) + shape.height / 2;
  const newW = shapeWidth(shape) * factor;
  const newD = shapeDepth(shape) * factor;
  const newH = shape.height * factor;
  const treated: WorkplaneShape = {
    ...shape,
    importedMesh: { positions: [-1, 0, -1, 1, 0, -1, 0, 1, 1], baseWidth: 2, baseDepth: 2, baseHeight: 1, triangleCount: 1, sourceFormat: "json" },
    width: newW,
    depth: newD,
    height: newH,
    size: Math.max(newW, newD),
    elevation: centerY - newH / 2,
    edgeTreatments: [entry.feature],
    edgeTreatmentHistory: [entry],
  };
  return { treated, entry, centerY };
}

describe("Audit gp48-13: restoreShapeBeforeEdgeTreatment keeps vertical center and clamped dimensions", () => {
  it.each([
    ["pipeFitting elbow at 0.4x", () => {
      const b = makeShape("pipeFitting");
      return canonicalizeShape({
        ...b,
        ...pipeFittingResolvedPatch(b, {
          pipeFittingType: "elbow",
          pipeFittingEndADiameter: 30,
          pipeFittingEndBDiameter: 30,
          pipeFittingEndALength: 15,
          pipeFittingEndBLength: 15,
          pipeFittingAngle: 90,
          pipeFittingBendRadius: 35,
        }),
      });
    }, 0.4],
    ["skadis joiner at 0.4x", () => makeShape("skadis", { skadisPart: "joiner" }), 0.4],
    ["skadis openGrid at 0.4x", () => makeShape("skadis", { skadisPart: "openGrid", width: 112, height: 112 }), 0.4],
    ["gridfinity bin at 0.4x", () => makeShape("gridfinity"), 0.4],
    ["gridfinity baseplate at 0.4x", () => makeShape("gridfinity", { gridfinityType: "baseplate" }), 0.4],
    ["turningKnob at 0.4x", () => makeShape("turningKnob"), 0.4],
  ])("preserves vertical center when restoring shrunk treated %s", (_label, build, factor) => {
    const shape = build();
    const { treated, entry, centerY } = makeShrunkTreated(shape, factor);
    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    const actualCenterY = (restored.elevation ?? 0) + restored.height / 2;
    expect(Math.abs(actualCenterY - centerY)).toBeLessThan(0.01);
  });

  it("keeps clamped height and vertical center when restoring a shrunk treated tube with active bell end", () => {
    const tube = makeShape("tube", { width: 32, depth: 32, height: 50, bellEnd: "start", bellDepth: 10, bellClearance: 0.25 });
    const plan = tubeBellPlan(tube);
    expect(plan.active).toBe(true);
    const { treated, entry, centerY } = makeShrunkTreated(tube, 0.2);
    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(restored.height).toBeGreaterThanOrEqual(plan.limits.minHeight - 1e-4);
    expect(shapeWidth(restored)).toBeGreaterThanOrEqual(plan.limits.minBoxWidth - 1e-4);
    const actualCenterY = (restored.elevation ?? 0) + restored.height / 2;
    expect(Math.abs(actualCenterY - centerY)).toBeLessThan(0.01);
  });

  it("leaves unresized treated shapes unchanged (control case)", () => {
    const joiner = makeShape("skadis", { skadisPart: "joiner" });
    const { treated, entry, centerY } = makeShrunkTreated(joiner, 1);
    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(restored.height).toBeCloseTo(joiner.height, 6);
    expect((restored.elevation ?? 0) + restored.height / 2).toBeCloseTo(centerY, 6);
  });
});
