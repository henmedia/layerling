import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { meshForShape } from "@/lib/editorMeshCore";
import { normalizeSurfaceTexture } from "@/lib/surfaceTexture";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, WorkplaneShape } from "@/types/layerling";

function makeShape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    id: "s1",
    name: "Body",
    kind,
    color: "#3b82f6",
    x: 0,
    z: 0,
    elevation: 0,
    width: 20,
    depth: 20,
    height: 20,
    size: 20,
    rotation: 0,
    ...extra,
  });
}

function makeTexturedAndResized(under: WorkplaneShape, overrides: Partial<WorkplaneShape>): WorkplaneShape {
  const baked = canonicalizeShape({
    ...under,
    kind: "mesh",
    rotation: 0,
    rotationX: 0,
    rotationZ: 0,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: under.width,
      baseDepth: under.depth,
      baseHeight: under.height,
      triangleCount: 1,
      sourceFormat: "stl",
    },
    surfaceTexture: normalizeSurfaceTexture({ pattern: "grooves" }),
  });
  const entry: EdgeTreatmentHistoryEntry = {
    id: "t1",
    createdAt: 1,
    feature: { kind: "surfaceTexture", amount: 0.4, edgeCount: 0 },
    before: under,
    appliedFrame: edgeTreatmentAppliedFrame(baked),
  };
  return canonicalizeShape({
    ...baked,
    edgeTreatmentHistory: [entry],
    ...overrides,
  });
}

function meshVolume(shape: WorkplaneShape) {
  const mesh = meshForShape(shape);
  let vol6 = 0;
  for (const [a, b, c] of mesh.faces) {
    const p0 = mesh.vertices[a], p1 = mesh.vertices[b], p2 = mesh.vertices[c];
    vol6 += p0[0] * (p1[1] * p2[2] - p1[2] * p2[1])
      + p0[1] * (p1[2] * p2[0] - p1[0] * p2[2])
      + p0[2] * (p1[0] * p2[1] - p1[1] * p2[0]);
  }
  return Math.abs(vol6) / 6;
}

describe("Audit gp30-04: restoreShapeBeforeEdgeTreatment scales cone, pyramid, taper, lean, and boxFrame on resize", () => {
  it("scales cone baseRadius and topRadius (including tip-down baseRadius=0) when resized", () => {
    const cone = makeShape("cone", { baseRadius: 10, topRadius: 5, sides: 64 });
    const resized = makeTexturedAndResized(cone, { width: 40, depth: 30, height: 40, size: 40 });
    const restored = restoreShapeBeforeEdgeTreatment(resized, resized.edgeTreatmentHistory![0]);
    expect(shapeWidth(restored)).toBeCloseTo(40, 6);
    expect(shapeDepth(restored)).toBeCloseTo(30, 6);
    expect(restored.baseRadius).toBeCloseTo(20, 6);
    expect(restored.topRadius).toBeCloseTo(10, 6);
    expect(meshVolume(restored)).toBeCloseTo(meshVolume(cone) * 2 * 1.5 * 2, 1);

    const tipDown = makeShape("cone", { baseRadius: 0, topRadius: 10, sides: 64 });
    const resizedTip = makeTexturedAndResized(tipDown, { width: 40, depth: 40, height: 20, size: 40 });
    const restoredTip = restoreShapeBeforeEdgeTreatment(resizedTip, resizedTip.edgeTreatmentHistory![0]);
    expect(restoredTip.baseRadius).toBe(0);
    expect(restoredTip.topRadius).toBeCloseTo(20, 6);
  });

  it("scales pyramid topWidth/topDepth, taper dimensions, and extrudeTopOffsetX/Z when resized", () => {
    const pyramid = makeShape("pyramid", { sides: 4, topWidth: 10, topDepth: 8 });
    const resizedPyr = makeTexturedAndResized(pyramid, { width: 40, depth: 30, height: 20, size: 40 });
    const restoredPyr = restoreShapeBeforeEdgeTreatment(resizedPyr, resizedPyr.edgeTreatmentHistory![0]);
    expect(restoredPyr.topWidth).toBeCloseTo(20, 6);
    expect(restoredPyr.topDepth).toBeCloseTo(12, 6);

    const tapered = makeShape("box", { taperTopWidth: 10, taperTopDepth: 8, taperBottomWidth: 20, taperBottomDepth: 20, extrudeTopOffsetX: 4, extrudeTopOffsetZ: -3 });
    const resizedTap = makeTexturedAndResized(tapered, { width: 40, depth: 30, height: 20, size: 40 });
    const restoredTap = restoreShapeBeforeEdgeTreatment(resizedTap, resizedTap.edgeTreatmentHistory![0]);
    expect(restoredTap.taperTopWidth).toBeCloseTo(20, 6);
    expect(restoredTap.taperBottomWidth).toBeCloseTo(40, 6);
    expect(restoredTap.taperTopDepth).toBeCloseTo(12, 6);
    expect(restoredTap.taperBottomDepth).toBeCloseTo(30, 6);
    expect(restoredTap.extrudeTopOffsetX).toBeCloseTo(8, 6);
    expect(restoredTap.extrudeTopOffsetZ).toBeCloseTo(-4.5, 6);
  });

  it("scales boxFrameX/Y/Z on explicit and implicit box frames when resized", () => {
    const explicit = makeShape("box", { width: 30, depth: 30, height: 20, size: 30, boxFrame: true, boxFrameX: 20, boxFrameY: 20, boxFrameZ: 12 });
    const resized = makeTexturedAndResized(explicit, { width: 60, depth: 45, height: 40, size: 60 });
    const restored = restoreShapeBeforeEdgeTreatment(resized, resized.edgeTreatmentHistory![0]);
    expect(restored.boxFrameX).toBeCloseTo(40, 6);
    expect(restored.boxFrameY).toBeCloseTo(30, 6);
    expect(restored.boxFrameZ).toBeCloseTo(24, 6);
    expect(meshVolume(restored)).toBeCloseTo(meshVolume(explicit) * 2 * 1.5 * 2, 1);

    const implicit = makeShape("box", { width: 30, depth: 30, height: 20, size: 30, boxFrame: true });
    const resizedImp = makeTexturedAndResized(implicit, { width: 60, depth: 60, height: 40, size: 60 });
    const restoredImp = restoreShapeBeforeEdgeTreatment(resizedImp, resizedImp.edgeTreatmentHistory![0]);
    expect(restoredImp.boxFrameX).toBeCloseTo(52, 6);
    expect(restoredImp.boxFrameY).toBeCloseTo(52, 6);
    expect(restoredImp.boxFrameZ).toBeCloseTo(32, 6);
    expect(meshVolume(restoredImp)).toBeCloseTo(meshVolume(implicit) * 8, 1);
  });

  it("leaves unresized bodies and plain boxes without extra keys unchanged (control)", () => {
    const cone = makeShape("cone", { baseRadius: 10, topRadius: 5, sides: 64 });
    const moved = makeTexturedAndResized(cone, { x: 25, z: -10, elevation: 5 });
    const restoredMoved = restoreShapeBeforeEdgeTreatment(moved, moved.edgeTreatmentHistory![0]);
    expect(restoredMoved.baseRadius).toBe(10);
    expect(restoredMoved.topRadius).toBe(5);

    const plain = makeShape("box", { width: 20, depth: 20, height: 20 });
    const resizedPlain = makeTexturedAndResized(plain, { width: 40, depth: 30, height: 10, size: 40 });
    const restoredPlain = restoreShapeBeforeEdgeTreatment(resizedPlain, resizedPlain.edgeTreatmentHistory![0]);
    expect("boxFrameX" in restoredPlain).toBe(false);
    expect("taperTopWidth" in restoredPlain).toBe(false);
    expect("extrudeTopOffsetX" in restoredPlain).toBe(false);
  });
});
