import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { edgeTreatmentAppliedFrame, restoreShapeBeforeEdgeTreatment } from "@/lib/edgeTreatmentHistory";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { quaternionForShape } from "@/lib/geometryRotation";
import { pipeFittingResolvedPatch } from "@/lib/pipeFittingPlan";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { EdgeTreatmentHistoryEntry, ShapeKind, WorkplaneShape } from "@/types/layerling";

const allAssets = [...toolbarShapeAssets, ...libraryShapeAssets];

function makeShape(kind: ShapeKind, patch: Partial<WorkplaneShape> = {}, id = `s-${kind}`): WorkplaneShape {
  const asset = allAssets.find((entry) => entry.kind === kind)!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, 0, 0),
    id,
    x: 0,
    z: 0,
    elevation: 0,
    ...patch,
  });
}

function lowestPoint(body: WorkplaneShape, centerY: number, size: { width: number; height: number; depth: number }) {
  const turn = new THREE.Matrix4().makeRotationFromQuaternion(quaternionForShape(body)).elements;
  return centerY - (Math.abs(turn[1]) * size.width + Math.abs(turn[5]) * size.height + Math.abs(turn[9]) * size.depth) / 2;
}

function standAtZero(shape: WorkplaneShape): WorkplaneShape {
  const lp = lowestPoint(shape, (shape.elevation ?? 0) + shape.height / 2, {
    width: shapeWidth(shape),
    height: shape.height,
    depth: shapeDepth(shape),
  });
  return canonicalizeShape({ ...shape, elevation: (shape.elevation ?? 0) - lp });
}

function makeTreated(before: WorkplaneShape, sx: number, sy: number, sz: number) {
  const entry: EdgeTreatmentHistoryEntry = {
    id: "et-1",
    feature: { id: "f-1", kind: "fillet", radius: 1, edgeIds: [1] } as unknown as EdgeTreatmentHistoryEntry["feature"],
    before,
    appliedFrame: edgeTreatmentAppliedFrame(before),
  };
  const newW = shapeWidth(before) * sx;
  const newD = shapeDepth(before) * sz;
  const newH = before.height * sy;
  const centerY = (before.elevation ?? 0) + before.height / 2;
  const treated: WorkplaneShape = {
    ...before,
    kind: "mesh",
    width: newW,
    depth: newD,
    height: newH,
    size: Math.max(newW, newD),
    elevation: centerY - newH / 2,
    importedMesh: {
      positions: [0, 0, 0, 1, 0, 0, 0, 1, 0],
      baseWidth: shapeWidth(before),
      baseDepth: shapeDepth(before),
      baseHeight: before.height,
      triangleCount: 1,
      sourceFormat: "json",
    },
    edgeTreatments: [entry.feature],
    edgeTreatmentHistory: [entry],
  };
  return { treated, entry, drawn: { width: newW, height: newH, depth: newD }, centerY };
}

describe("Audit gp48-19: restoreGroupedChildren and restoreShapeBeforeEdgeTreatment lowest-point grounding", () => {
  const companion = makeShape("box", { x: -200, z: 40, elevation: 0, width: 12, depth: 12, height: 12 }, "comp");

  it.each([
    ["pulley at 0.4x", () => makeShape("pulley"), 0.4],
    ["pipeClamp at 0.4x", () => makeShape("pipeClamp"), 0.4],
    ["bearing at 0.25x", () => makeShape("bearing"), 0.25],
    ["tube with bell at 0.2x", () => makeShape("tube", { width: 32, depth: 32, height: 50, bellEnd: "start", bellDepth: 10, bellClearance: 0.25 }), 0.2],
  ])("Fault A: keeps upright %s standing at elevation 0 when shrunk in a group", (_label, build, factor) => {
    const part = build();
    for (const pose of [{}, { rotation: 37 }, { mirrorX: true }, { mirrorY: true }, { mirrorZ: true }] as Array<Partial<WorkplaneShape>>) {
      const posed = canonicalizeShape({ ...part, ...pose });
      const group = groupedShape([posed, companion])!;
      const shrunk = canonicalizeShape({
        ...group,
        width: shapeWidth(group) * factor,
        depth: shapeDepth(group) * factor,
        height: group.height * factor,
        size: Math.max(shapeWidth(group) * factor, shapeDepth(group) * factor),
      });
      const restored = restoreGroupedChildren(shrunk)[0];
      expect(restored.elevation ?? 0, JSON.stringify(pose)).toBeCloseTo(0, 4);
    }
  });

  it("Fault A: keeps shrunk treated bearing standing on its lowest point in restoreShapeBeforeEdgeTreatment", () => {
    const bearing = makeShape("bearing");
    const { treated, entry, drawn, centerY } = makeTreated(bearing, 0.25, 0.25, 0.25);
    const restored = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(restored.height).toBe(2);
    expect(restored.elevation ?? 0).toBeCloseTo(centerY - drawn.height / 2, 4);
  });

  it("Fault B: keeps lying pipeFitting tee at 2.5x and lying gridfinity bin at group height 0.4x on their lowest point in groups", () => {
    const rawTee = makeShape("pipeFitting");
    const tee = standAtZero(canonicalizeShape({ ...rawTee, ...pipeFittingResolvedPatch(rawTee, { pipeFittingType: "tee" }), rotationX: 90 }));
    const teeGroup = groupedShape([tee, companion])!;
    const bigTeeGroup = canonicalizeShape({
      ...teeGroup,
      width: shapeWidth(teeGroup) * 2.5,
      depth: shapeDepth(teeGroup) * 2.5,
      height: teeGroup.height * 2.5,
      size: Math.max(shapeWidth(teeGroup) * 2.5, shapeDepth(teeGroup) * 2.5),
    });
    const restoredTee = restoreGroupedChildren(bigTeeGroup)[0];
    const teeLp = lowestPoint(restoredTee, (restoredTee.elevation ?? 0) + restoredTee.height / 2, {
      width: shapeWidth(restoredTee),
      height: restoredTee.height,
      depth: shapeDepth(restoredTee),
    });
    expect(teeLp).toBeCloseTo(0, 2);

    const bin = standAtZero(makeShape("gridfinity", { rotationX: 90 }));
    const binGroup = groupedShape([bin, companion])!;
    const flatBinGroup = canonicalizeShape({
      ...binGroup,
      height: binGroup.height * 0.4,
    });
    const restoredBin = restoreGroupedChildren(flatBinGroup)[0];
    const binLp = lowestPoint(restoredBin, (restoredBin.elevation ?? 0) + restoredBin.height / 2, {
      width: shapeWidth(restoredBin),
      height: restoredBin.height,
      depth: shapeDepth(restoredBin),
    });
    expect(binLp).toBeCloseTo(0, 2);
  });

  it("Fault B: keeps lying and tilted bodies on their lowest point in restoreShapeBeforeEdgeTreatment when only width or depth is clamped", () => {
    const rawTee = makeShape("pipeFitting");
    const tee = standAtZero(canonicalizeShape({ ...rawTee, ...pipeFittingResolvedPatch(rawTee, { pipeFittingType: "tee" }), rotationX: 90 }));
    const { treated: bigTee, entry: teeEntry, drawn: teeDrawn, centerY: teeCenterY } = makeTreated(tee, 2.5, 2.5, 2.5);
    const restoredTee = restoreShapeBeforeEdgeTreatment(bigTee, teeEntry);
    const expTeeLp = lowestPoint(restoredTee, teeCenterY, teeDrawn);
    const actTeeLp = lowestPoint(restoredTee, (restoredTee.elevation ?? 0) + restoredTee.height / 2, {
      width: shapeWidth(restoredTee),
      height: restoredTee.height,
      depth: shapeDepth(restoredTee),
    });
    expect(actTeeLp).toBeCloseTo(expTeeLp, 2);

    const bin = standAtZero(makeShape("gridfinity", { rotationX: 90 }));
    const { treated: flatBin, entry: binEntry, drawn: binDrawn, centerY: binCenterY } = makeTreated(bin, 1, 1, 0.4);
    const restoredBin = restoreShapeBeforeEdgeTreatment(flatBin, binEntry);
    const expBinLp = lowestPoint(restoredBin, binCenterY, binDrawn);
    const actBinLp = lowestPoint(restoredBin, (restoredBin.elevation ?? 0) + restoredBin.height / 2, {
      width: shapeWidth(restoredBin),
      height: restoredBin.height,
      depth: shapeDepth(restoredBin),
    });
    expect(actBinLp).toBeCloseTo(expBinLp, 2);
  });

  it("leaves upright width-only clamps and unscaled bodies completely unchanged (control case)", () => {
    const bin = makeShape("gridfinity", { elevation: 7.5, rotation: 37 });
    const group = groupedShape([bin, companion])!;
    const unscaled = restoreGroupedChildren(group)[0];
    expect(unscaled.elevation).toBeCloseTo(7.5, 6);
    expect(shapeWidth(unscaled)).toBeCloseTo(shapeWidth(bin), 6);
    expect(shapeDepth(unscaled)).toBeCloseTo(shapeDepth(bin), 6);
    expect(unscaled.height).toBeCloseTo(bin.height, 6);

    const narrowed = canonicalizeShape({ ...group, width: shapeWidth(group) * 0.4, size: Math.max(shapeWidth(group) * 0.4, shapeDepth(group)) });
    const restoredNarrow = restoreGroupedChildren(narrowed)[0];
    expect(restoredNarrow.elevation).toBeCloseTo(7.5, 6);

    const { treated, entry } = makeTreated(bin, 0.4, 1, 1);
    const restoredTreated = restoreShapeBeforeEdgeTreatment(treated, entry);
    expect(restoredTreated.elevation).toBeCloseTo(7.5, 6);
  });
});
