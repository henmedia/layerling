import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth, shellRebuildEntry } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

function makeBearing(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === "bearing")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: "bearing-1",
    x: 10,
    z: -6,
    elevation: 0,
    ...overrides,
  });
}

function makePulley(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "pulley")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: "pulley-1",
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  });
}

function makeHinge(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.kind === "hinge") ?? toolbarShapeAssets.find((entry) => entry.kind === "hinge")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id: "hinge-1",
    x: 0,
    z: 0,
    elevation: 0,
    ...overrides,
  });
}

function makeTreatedShape(before: WorkplaneShape, kind: "shell" | "fillet" = "shell"): { treated: WorkplaneShape; entry: EdgeTreatmentHistoryEntry } {
  const appliedBase = canonicalizeShape({
    ...before,
    kind: "mesh",
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: before.width,
      baseDepth: shapeDepth(before),
      baseHeight: before.height,
      triangleCount: 1,
      sourceFormat: "json",
    },
  });
  const entry: EdgeTreatmentHistoryEntry = {
    id: "et-1",
    createdAt: 1,
    feature: kind === "shell" ? { kind: "shell", amount: 1, openings: "top" } : { kind: "fillet", amount: 0.5, edgeCount: 4 },
    before,
    appliedFrame: edgeTreatmentAppliedFrame(appliedBase),
  };
  const treated = canonicalizeShape({
    ...appliedBase,
    edgeTreatments: [entry.feature],
    edgeTreatmentHistory: [entry],
  });
  return { treated, entry };
}

describe("Audit gp23-07: bearing edge-treatment restore and hollow rebuild", () => {
  it("preserves resized bearing dimensions, elevation, and pivot when restoring before hollow or fillet", () => {
    const before = makeBearing({ x: 12, z: -8, elevation: 4 });
    const { treated, entry } = makeTreatedShape(before, "shell");

    // Uniform 150% scale (OD 22 -> 33, width 7 -> 10.5) with a moved rotation pivot.
    const pivotWorld = { x: 25, y: 12, z: -2 };
    const scaledBase = canonicalizeShape({
      ...treated,
      width: before.width * 1.5,
      depth: shapeDepth(before) * 1.5,
      height: before.height * 1.5,
      size: before.width * 1.5,
    });
    const scaled = canonicalizeShape({
      ...scaledBase,
      rotationPivot: shapePivotFromWorld(scaledBase, pivotWorld),
    });

    const restored = restoreShapeBeforeEdgeTreatment(scaled, entry);
    expect(shapeWidth(restored)).toBeCloseTo(33, 5);
    expect(shapeDepth(restored)).toBeCloseTo(33, 5);
    expect(restored.height).toBeCloseTo(10.5, 5);
    expect(restored.bearingOuterDiameter).toBeCloseTo(33, 5);
    expect(restored.bearingWidth).toBeCloseTo(10.5, 5);
    expect(restored.elevation).toBeCloseTo(4, 5);

    const restoredPivot = shapePivotWorld(restored);
    expect(restoredPivot).not.toBeNull();
    expect(restoredPivot!.x).toBeCloseTo(pivotWorld.x, 5);
    expect(restoredPivot!.y).toBeCloseTo(pivotWorld.y, 5);
    expect(restoredPivot!.z).toBeCloseTo(pivotWorld.z, 5);
  });

  it("preserves height-only bearing resize when restoring before an edge treatment", () => {
    const before = makeBearing();
    const { treated, entry } = makeTreatedShape(before, "fillet");
    const taller = canonicalizeShape({ ...treated, height: 14 });

    const restored = restoreShapeBeforeEdgeTreatment(taller, entry);
    expect(shapeWidth(restored)).toBeCloseTo(22, 5);
    expect(restored.height).toBeCloseTo(14, 5);
    expect(restored.bearingOuterDiameter).toBeCloseTo(22, 5);
    expect(restored.bearingWidth).toBeCloseTo(14, 5);
  });

  it("leaves resized GT2 pulley teeth and hinge pin/leaf settings untouched on restore (same as main)", () => {
    const pulleyBefore = makePulley();
    const { treated: pulleyTreated, entry: pulleyEntry } = makeTreatedShape(pulleyBefore, "fillet");
    const pulleyScaled = canonicalizeShape({
      ...pulleyTreated,
      width: pulleyBefore.width * 1.5,
      depth: shapeDepth(pulleyBefore) * 1.5,
      height: pulleyBefore.height * 1.5,
      size: pulleyBefore.width * 1.5,
    });
    const pulleyRestored = restoreShapeBeforeEdgeTreatment(pulleyScaled, pulleyEntry);
    expect(pulleyRestored.teeth).toBe(pulleyBefore.teeth);
    expect(shapeWidth(pulleyRestored)).toBeCloseTo(shapeWidth(pulleyBefore), 5);

    const hingeBefore = makeHinge({ hingeLeafThickness: 1.2, hingePinDiameter: 1.0, hingeScrewHoles: 2, hingeScrewHead: "nut" });
    const { treated: hingeTreated, entry: hingeEntry } = makeTreatedShape(hingeBefore, "fillet");
    const hingeScaled = canonicalizeShape({
      ...hingeTreated,
      width: hingeBefore.width * 0.8,
      depth: shapeDepth(hingeBefore) * 0.8,
      height: hingeBefore.height * 0.8,
      size: hingeBefore.width * 0.8,
    });
    const hingeRestored = restoreShapeBeforeEdgeTreatment(hingeScaled, hingeEntry);
    expect(hingeRestored.hingeLeafThickness).toBe(1.2);
    expect(hingeRestored.hingePinDiameter).toBe(1.0);
  });

  it("keeps an unresized bearing bit-identical on restore (control case)", () => {
    const before = makeBearing({ x: 5, z: 3, elevation: 2, bearingOuterDiameter: 26, bearingBore: 10, bearingWidth: 8, bearingClearance: 0.35, bearingRidgeDepth: 1.3 });
    const { treated, entry } = makeTreatedShape(before, "fillet");

    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(shapeWidth(restored)).toBe(shapeWidth(before));
    expect(shapeDepth(restored)).toBe(shapeDepth(before));
    expect(restored.height).toBe(before.height);
    expect(restored.bearingOuterDiameter).toBe(before.bearingOuterDiameter);
    expect(restored.bearingBore).toBe(before.bearingBore);
    expect(restored.bearingWidth).toBe(before.bearingWidth);
    expect(restored.bearingClearance).toBe(before.bearingClearance);
    expect(restored.bearingRidgeDepth).toBe(before.bearingRidgeDepth);
    expect(restored.elevation).toBe(before.elevation);
  });

  it("skips hollow rebuild when a hollowed bearing is stretched unevenly, but keeps uniform and height resizes", () => {
    const before = makeBearing();
    const { treated } = makeTreatedShape(before, "shell");

    const uneven = canonicalizeShape({
      ...treated,
      width: before.width * 1.5,
      size: before.width * 1.5,
    });
    expect(shellRebuildEntry(uneven)).toBeNull();

    const uniform = canonicalizeShape({
      ...treated,
      width: before.width * 1.5,
      depth: shapeDepth(before) * 1.5,
      height: before.height * 1.5,
      size: before.width * 1.5,
    });
    expect(shellRebuildEntry(uniform)).not.toBeNull();

    const taller = canonicalizeShape({ ...treated, height: before.height * 1.5 });
    expect(shellRebuildEntry(taller)).not.toBeNull();
  });
});
