import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { shapePivotFromWorld, shapePivotWorld } from "@/lib/rotationPivot";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { shapeUnderSurfaceTexture, surfaceTexturedShape } from "@/lib/surfaceTextureShape";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

function makeBox(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "box-1",
    name: "Box",
    kind: "box",
    color: "#d41721",
    x: 10,
    z: -4,
    elevation: 2,
    size: 30,
    width: 30,
    depth: 20,
    height: 16,
    rotation: 15,
    rotationX: 0,
    rotationZ: 0,
    locked: false,
    hidden: false,
    ...overrides,
  });
}

function expectSameWorldPivot(actual: WorkplaneShape, expected: { x: number; y: number; z: number }) {
  const world = shapePivotWorld(actual);
  expect(world).not.toBeNull();
  expect(world!.x).toBeCloseTo(expected.x, 5);
  expect(world!.y).toBeCloseTo(expected.y, 5);
  expect(world!.z).toBeCloseTo(expected.z, 5);
}

describe("audit gp19-01: restoreShapeBeforeEdgeTreatment preserves current rotationPivot", () => {
  it("keeps the pivot moved after a treatment instead of reverting to before's pivot", () => {
    const oldPivot = { x: 15, y: 10, z: 0 };
    const newPivot = { x: -12, y: 8, z: 5 };
    const rawBefore = makeBox();
    const before = canonicalizeShape({ ...rawBefore, rotationPivot: shapePivotFromWorld(rawBefore, oldPivot) });
    const rawTreated = makeBox({
      kind: "mesh",
      x: 18,
      z: 3,
      elevation: 4,
      width: 32,
      depth: 22,
      height: 18,
      size: 32,
      rotation: 0,
    });
    const entry: EdgeTreatmentHistoryEntry = {
      id: "h-1",
      createdAt: 1,
      feature: { kind: "chamfer", amount: 1, edgeCount: 1 },
      before,
      appliedFrame: edgeTreatmentAppliedFrame(rawTreated),
    };
    const treated = canonicalizeShape({
      ...rawTreated,
      rotationPivot: shapePivotFromWorld(rawTreated, newPivot),
      edgeTreatmentHistory: [entry],
    });

    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expectSameWorldPivot(restored, newPivot);
  });

  it("keeps the current world pivot through laidTurned multi-step restoration", () => {
    const newPivot = { x: 24, y: 14, z: -9 };
    const rawStart = makeBox({ rotation: 20, rotationX: 0 });
    const start = canonicalizeShape({ ...rawStart, rotationPivot: shapePivotFromWorld(rawStart, { x: 11, y: 5, z: -3 }) });
    // Entry 1: turned on X and baked upright with swapped depth/height.
    const mid = makeBox({ kind: "mesh", rotation: 0, rotationX: 0, width: 30, depth: 16, height: 20, size: 30 });
    const entry1: EdgeTreatmentHistoryEntry = {
      id: "h-1",
      createdAt: 1,
      feature: { kind: "fillet", amount: 1, edgeCount: 4 },
      before: start,
      appliedFrame: edgeTreatmentAppliedFrame(mid),
    };
    // Entry 2: turned on Y and baked upright after entry 1, then moved.
    const turnedMid = canonicalizeShape({ ...mid, rotation: 35 });
    const finalFrame = makeBox({
      kind: "mesh",
      x: 20,
      z: -10,
      elevation: 5,
      width: 34,
      depth: 28,
      height: 20,
      size: 34,
      rotation: 0,
      rotationX: 0,
    });
    const entry2: EdgeTreatmentHistoryEntry = {
      id: "h-2",
      createdAt: 2,
      feature: { kind: "chamfer", amount: 0.5, edgeCount: 2 },
      before: turnedMid,
      appliedFrame: edgeTreatmentAppliedFrame(finalFrame),
    };
    const current = canonicalizeShape({
      ...finalFrame,
      rotationPivot: shapePivotFromWorld(finalFrame, newPivot),
      edgeTreatmentHistory: [entry1, entry2],
    });

    const restored = restoreShapeBeforeEdgeTreatment(current, entry1);
    expectSameWorldPivot(restored, newPivot);
  });

  it("clears rotationPivot on restore when the user cleared it after the treatment", () => {
    const rawBefore = makeBox();
    const before = canonicalizeShape({ ...rawBefore, rotationPivot: shapePivotFromWorld(rawBefore, { x: 15, y: 10, z: 0 }) });
    const treatedBase = makeBox({ kind: "mesh", rotation: 0 });
    const entry: EdgeTreatmentHistoryEntry = {
      id: "h-1",
      createdAt: 1,
      feature: { kind: "chamfer", amount: 1, edgeCount: 1 },
      before,
      appliedFrame: edgeTreatmentAppliedFrame(treatedBase),
    };
    const treated = canonicalizeShape({ ...treatedBase, edgeTreatmentHistory: [entry] });

    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(restored.rotationPivot).toBeUndefined();
  });

  it("keeps a pivot moved after texturing when shapeUnderSurfaceTexture restores the source body", () => {
    const sourceBase = makeBox();
    const source = canonicalizeShape({ ...sourceBase, rotationPivot: shapePivotFromWorld(sourceBase, { x: 15, y: 10, z: 0 }) });
    const settings = normalizeSurfaceTexture({ pattern: "knurl", direction: "outward", depth: 0.5, detail: "coarse" });
    const tri = [0, 0, 0, 10, 0, 0, 0, 10, 0, 0, 0, 0, 0, 10, 0, 0, 0, 10];
    const texturedBase = surfaceTexturedShape(source, tri, settings, 1)!;
    const movedPivot = { x: -12, y: 8, z: 5 };
    const textured = canonicalizeShape({ ...texturedBase, rotationPivot: shapePivotFromWorld(texturedBase, movedPivot) });

    const under = shapeUnderSurfaceTexture(textured);
    expect(under).not.toBeNull();
    expectSameWorldPivot(under!, movedPivot);
  });

  it("does not add rotationPivot when neither before nor current has one", () => {
    const before = makeBox();
    const treatedBase = makeBox({ kind: "mesh", rotation: 0 });
    const entry: EdgeTreatmentHistoryEntry = {
      id: "h-1",
      createdAt: 1,
      feature: { kind: "chamfer", amount: 1, edgeCount: 1 },
      before,
      appliedFrame: edgeTreatmentAppliedFrame(treatedBase),
    };
    const treated = canonicalizeShape({ ...treatedBase, edgeTreatmentHistory: [entry] });

    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect("rotationPivot" in restored).toBe(false);
  });
});
