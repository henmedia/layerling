import { beforeAll, describe, expect, it } from "vitest";
import manifoldModule from "manifold-3d";
import { sizedShapesForSelection } from "@/lib/alignSize";
import { meshAabb } from "@/lib/editorMeshCore";
import { rememberManifoldRuntime } from "@/lib/manifoldHandle";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { tubeHasActiveBell } from "@/lib/tubeBell";
import { canonicalizeShape, shapeWidth } from "@/lib/workplaneShapes";
import type { AlignAxis, AlignTarget, ShapeKind, WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  const runtime = await manifoldModule();
  runtime.setup();
  rememberManifoldRuntime(runtime);
});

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

function restingOnPlate(shape: WorkplaneShape): WorkplaneShape {
  const box = meshAabb(shape);
  return { ...shape, elevation: Math.round(((shape.elevation ?? 0) - box.minY) * 1e6) / 1e6 };
}

function floatingAt(shape: WorkplaneShape, minY: number): WorkplaneShape {
  const box = meshAabb(shape);
  return { ...shape, elevation: Math.round(((shape.elevation ?? 0) + (minY - box.minY)) * 1e6) / 1e6 };
}

function alignOne(part: WorkplaneShape, targetSize: number, axis: AlignAxis = "x", target: AlignTarget = "center", axes: Parameters<typeof sizedShapesForSelection>[6] = null) {
  const pBox = meshAabb(part);
  // Place the anchor so "min", "max", and "center" all ask for `targetSize` along `axis`.
  let ax = 400;
  let az = 400;
  let aElev = 0;
  if (target === "max") {
    if (axis === "x") ax = pBox.minX + targetSize - targetSize / 2;
    if (axis === "z") az = pBox.minZ + targetSize - targetSize / 2;
    if (axis === "y") aElev = pBox.minY;
  } else if (target === "min") {
    if (axis === "x") ax = pBox.maxX - targetSize + targetSize / 2;
    if (axis === "z") az = pBox.maxZ - targetSize + targetSize / 2;
    if (axis === "y") aElev = pBox.maxY - targetSize;
  }
  const anchor = makeShape("box", { x: ax, z: az, elevation: aElev, width: targetSize, depth: targetSize, height: targetSize }, "anchor");
  const res = sizedShapesForSelection([part, anchor], [part.id, anchor.id], [part, anchor], anchor.id, axis, target, axes);
  return { ...res, part: res.nextShapes[0] };
}

describe("Audit gp48-23: alignSize stretchedTo keeps standing bodies on the plate", () => {
  it("keeps upright 3D shelf connector on the plate when aligned along X or Z, and keeps middle when floating", () => {
    const onPlate = restingOnPlate(makeShape("shelfConnector", { shelfConnectorType: "corner3d" }));
    expect(meshAabb(onPlate).minY).toBeCloseTo(0, 4);

    for (const axis of ["x", "z"] as const) {
      for (const factor of [2.5, 0.5]) {
        for (const target of ["center", "min", "max"] as const) {
          const grown = alignOne(onPlate, shapeWidth(onPlate) * factor, axis, target);
          expect(grown.resized, `${axis} ${factor} ${target}`).toBe(1);
          expect(meshAabb(grown.part).minY, `${axis} ${factor} ${target}`).toBeCloseTo(0, 3);
        }
      }
    }

    // Floating body (not on the plate) keeps its vertical middle.
    const floating = floatingAt(makeShape("shelfConnector", { shelfConnectorType: "corner3d" }), 20);
    const before = meshAabb(floating);
    const beforeMidY = (before.minY + before.maxY) / 2;
    const afterFloat = alignOne(floating, shapeWidth(floating) * 2.5, "x", "center");
    expect(afterFloat.resized).toBe(1);
    const afterBox = meshAabb(afterFloat.part);
    expect((afterBox.minY + afterBox.maxY) / 2).toBeCloseTo(beforeMidY, 3);
  });

  it("keeps lying coupled shapes (turningKnob, pulley, bearing, egg, belled tube) on the plate when aligned along width/depth, and keeps middle when floating", () => {
    const belledTube = makeShape("tube", { bellEnd: "end", rotationX: 90 });
    expect(tubeHasActiveBell(belledTube)).toBe(true);
    const lyingCases: Array<[string, WorkplaneShape]> = [
      ["turningKnob", makeShape("turningKnob", { rotationX: 90 })],
      ["pulley", makeShape("pulley", { rotationX: 90 })],
      ["bearing", makeShape("bearing", { rotationX: 90 })],
      ["egg-whole", makeShape("egg", { rotationX: 90 })],
      ["tube-bell", belledTube],
    ];

    for (const [label, base] of lyingCases) {
      const onPlate = restingOnPlate(base);
      expect(meshAabb(onPlate).minY, `${label} start`).toBeCloseTo(0, 4);

      const grown = alignOne(onPlate, shapeWidth(onPlate) * 2.5, "x", "center");
      expect(grown.resized, `${label} grow resized`).toBe(1);
      expect(meshAabb(grown.part).minY, `${label} grow minY`).toBeCloseTo(0, 3);

      const shrunk = alignOne(onPlate, Math.max(10, shapeWidth(onPlate) * 0.5), "x", "center");
      if (shrunk.resized === 1) {
        expect(meshAabb(shrunk.part).minY, `${label} shrink minY`).toBeCloseTo(0, 3);
      }

      // Floating lying body keeps its vertical middle.
      const floating = floatingAt(base, 25);
      const before = meshAabb(floating);
      const beforeMidY = (before.minY + before.maxY) / 2;
      const afterFloat = alignOne(floating, shapeWidth(floating) * 2.5, "x", "center");
      expect(afterFloat.resized, `${label} float resized`).toBe(1);
      const afterBox = meshAabb(afterFloat.part);
      expect((afterBox.minY + afterBox.maxY) / 2, `${label} float midY`).toBeCloseTo(beforeMidY, 3);
    }

    // rotationZ: 90 aligned along Z also keeps standing body on the plate.
    const lyingZ = restingOnPlate(makeShape("bearing", { rotationZ: 90 }));
    const grownZ = alignOne(lyingZ, shapeWidth(lyingZ) * 2.5, "z", "center");
    expect(grownZ.resized).toBe(1);
    expect(meshAabb(grownZ.part).minY).toBeCloseTo(0, 3);
  });

  it("keeps standing body on the plate along a yaw-rotated horizontal workplane", () => {
    const half = Math.SQRT1_2;
    const axes = { x: { x: half, y: 0, z: -half }, y: { x: 0, y: 1, z: 0 }, z: { x: half, y: 0, z: half } };
    const onPlate = restingOnPlate(makeShape("shelfConnector", { shelfConnectorType: "corner3d", rotation: 45 }));
    const anchor = makeShape("box", { x: 400, z: 400, width: shapeWidth(onPlate) * 2.5, depth: 20, height: 20, rotation: 45 }, "anchor");
    const grown = sizedShapesForSelection([onPlate, anchor], [onPlate.id, anchor.id], [onPlate, anchor], anchor.id, "x", "center", axes);
    expect(grown.resized).toBe(1);
    expect(meshAabb(grown.nextShapes[0]).minY).toBeCloseTo(0, 3);
  });

  it("leaves shapes whose vertical height does not follow bit-identical to release c940bff0b2 (and vertical center alignment keeps middle)", () => {
    const nonCoupled: Array<[string, WorkplaneShape]> = [
      ["box-upright", makeShape("box", { width: 20, depth: 15, height: 12 })],
      ["cylinder-upright", makeShape("cylinder", { width: 20, depth: 20, height: 16 })],
      ["tube-plain", makeShape("tube", { width: 20, depth: 20, height: 30 })],
      ["turningKnob-upright", makeShape("turningKnob")],
      ["pulley-upright", makeShape("pulley")],
      ["bearing-upright", makeShape("bearing")],
      ["box-lying", restingOnPlate(makeShape("box", { width: 20, depth: 15, height: 30, rotationX: 90 }))],
    ];
    for (const [label, part] of nonCoupled) {
      const before = meshAabb(part);
      const res = alignOne(part, 50, "x", "center");
      expect(res.resized, label).toBe(1);
      const after = meshAabb(res.part);
      expect(after.minY, `${label} minY`).toBeCloseTo(before.minY, 6);
      expect(after.maxY, `${label} maxY`).toBeCloseTo(before.maxY, 6);
      expect(res.part.elevation, `${label} elevation`).toBe(part.elevation);
    }

    // Aligning along Y with target="center" still keeps vertical middle even when standing on the plate.
    const standingBox = makeShape("box", { width: 20, depth: 20, height: 10, elevation: 0 });
    const yCentered = alignOne(standingBox, 30, "y", "center");
    expect(yCentered.resized).toBe(1);
    const yBox = meshAabb(yCentered.part);
    expect((yBox.minY + yBox.maxY) / 2).toBeCloseTo(5, 6);
    expect(yCentered.part.elevation).toBeCloseTo(-10, 6);
  });
});
