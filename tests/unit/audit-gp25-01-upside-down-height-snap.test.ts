import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  heightPatchesKeepingCenter,
  heightResizeLandedFaceY,
  resizeKeepingProportionsFromHeight,
  resizeShapeAlongFrameNormal,
  selectionWorldYBounds,
  type TransformDragItem,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { projectShapeExtent, quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { plateCenterX, plateCenterZ, plateOfShape, type PlateWorkspace } from "@/lib/buildPlates";
import { heightSnapOffset, type HeightSnapBox, type HeightSnapGuide } from "@/lib/objectSnap";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const WORLD_X = new THREE.Vector3(1, 0, 0);
const WORLD_Y = new THREE.Vector3(0, 1, 0);
const WORLD_Z = new THREE.Vector3(0, 0, 1);
const ORIGIN = new THREE.Vector3();

function makeAsset(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === id) ?? toolbarShapeAssets.find((entry) => entry.id === id);
  if (!asset) throw new Error(`Missing shape asset ${id}`);
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `${id}-1`,
    ...overrides,
  });
}

function dragItem(shape: WorkplaneShape): TransformDragItem {
  return {
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  };
}

function worldBox(shape: WorkplaneShape): HeightSnapBox {
  const { min, max } = projectShapeExtent(shape, WORLD_X, WORLD_Y, WORLD_Z, ORIGIN);
  return { minY: min.y, maxY: max.y, minX: min.x, maxX: max.x, minZ: min.z, maxZ: max.z };
}

function unionHeightBox(shapes: readonly WorkplaneShape[]): HeightSnapBox {
  return shapes.map(worldBox).reduce((all, box) => ({
    minY: Math.min(all.minY, box.minY),
    maxY: Math.max(all.maxY, box.maxY),
    minX: Math.min(all.minX, box.minX),
    maxX: Math.max(all.maxX, box.maxX),
    minZ: Math.min(all.minZ, box.minZ),
    maxZ: Math.max(all.maxZ, box.maxZ),
  }));
}

type HeightSnapDragOptions = {
  handleKey: "top-height" | "bottom-height";
  /** Pointer displacement in world Y (mm). */
  worldDy: number;
  targets: WorkplaneShape[];
  threshold?: number;
  objectSnap?: boolean;
  keepProportions?: boolean;
  centred?: boolean;
  /** Old main behaviour (`frame.yAxis.y > 0` only, no `upSign`) for bit-identical upright comparisons. */
  legacyUprightOnly?: boolean;
};

function simulateHeightSnapDrag(movingShapes: WorkplaneShape[], opts: HeightSnapDragOptions) {
  const wp = horizontalPlacementWorkplane();
  const ids = movingShapes.map((shape) => shape.id);
  const frame = selectionFrameForShapes(movingShapes, ids, wp)!;
  const items = movingShapes.map(dragItem);
  const resizingFromBottom = opts.handleKey === "bottom-height";
  const axis = frame.yAxis.clone().normalize();
  const rawDelta = opts.worldDy * axis.y;
  const objectSnap = opts.objectSnap ?? true;
  const keepProportions = opts.keepProportions ?? false;
  const centred = opts.centred ?? false;
  const threshold = opts.threshold ?? 1.5;

  let heightPull = 0;
  let heightSnapped = false;
  let heightGuides: HeightSnapGuide[] = [];
  const standing = opts.legacyUprightOnly
    ? Math.abs(frame.yAxis.y) > 0.9999 && frame.yAxis.y > 0
    : Math.abs(frame.yAxis.y) > 0.9999;
  const snapBox = objectSnap && !keepProportions && standing && opts.targets.length > 0
    ? { moving: unionHeightBox(movingShapes), targets: opts.targets.map(worldBox) }
    : null;

  if (snapBox) {
    const upSign = opts.legacyUprightOnly ? 1 : Math.sign(frame.yAxis.y);
    const bounds = selectionWorldYBounds(frame);
    const face = opts.legacyUprightOnly
      ? (resizingFromBottom ? bounds.min : bounds.max) + rawDelta
      : (resizingFromBottom === (upSign > 0) ? bounds.min : bounds.max) + rawDelta * upSign;
    const pull = heightSnapOffset({ ...snapBox.moving, minY: face, maxY: face }, snapBox.targets, threshold);
    if (pull.dy !== null) {
      heightPull = opts.legacyUprightOnly ? pull.dy : pull.dy * upSign;
      heightSnapped = true;
      heightGuides = pull.guides;
    }
  }

  const rawFrameHeight = frame.height + (resizingFromBottom ? -(rawDelta + heightPull) : rawDelta + heightPull);
  const snappedHeight = heightSnapped ? rawFrameHeight : rawFrameHeight;
  const gridHeight = centred ? Math.max(0.1, 2 * snappedHeight - frame.height) : snappedHeight;
  const nextFrameHeight = Math.abs(gridHeight) < 0.1 ? 0.1 : gridHeight;

  const kept = keepProportions
    ? resizeKeepingProportionsFromHeight(items, frame, nextFrameHeight, resizingFromBottom, 1000, 1000)
    : null;
  const patches = kept ?? items.map((item) => ({
    id: item.id,
    patch: resizeShapeAlongFrameNormal(item.startShape, frame, nextFrameHeight, resizingFromBottom),
  }));
  const finalPatches = centred ? heightPatchesKeepingCenter(items, frame, patches, wp) : patches;
  const landedFace = snapBox
    ? (opts.legacyUprightOnly
      ? heightResizeLandedFaceY(items, finalPatches, nextFrameHeight, resizingFromBottom)
      : heightResizeLandedFaceY(items, finalPatches, nextFrameHeight, resizingFromBottom, Math.sign(frame.yAxis.y)))
    : null;

  const snappedFace = heightGuides[0]?.value;
  const landedHeight = centred ? 2 * rawFrameHeight - frame.height : rawFrameHeight;
  const faceLanded = snappedFace !== undefined && landedFace !== null && Math.abs(landedFace - snappedFace) < 1e-3;
  const guidesShown = Boolean(snapBox && heightSnapped && Math.abs(nextFrameHeight - landedHeight) < 1e-6 && faceLanded);
  const afterShapes = items.map((item) => {
    const patch = finalPatches.find((entry) => entry.id === item.id)?.patch;
    return canonicalizeShape(patch ? { ...item.startShape, ...patch } : item.startShape);
  });

  return {
    frame,
    standing,
    heightPull,
    heightSnapped,
    heightGuides: guidesShown ? heightGuides : [],
    rawFrameHeight,
    nextFrameHeight,
    landedFace,
    faceLanded,
    guidesShown,
    patches: finalPatches,
    afterShapes,
    afterBox: unionHeightBox(afterShapes),
  };
}

function makeLidMesh(overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  // Simple closed box mesh (12 triangles, local y in [0, 12]) standing for a lid laid on its top face.
  const geo = new THREE.BoxGeometry(30, 12, 20).toNonIndexed();
  const pos = geo.getAttribute("position") as THREE.BufferAttribute;
  const positions: number[] = [];
  for (let i = 0; i < pos.count; i += 1) {
    positions.push(pos.getX(i), pos.getY(i) + 6, pos.getZ(i));
  }
  geo.dispose();
  return canonicalizeShape({
    ...makeAsset("box", { width: 30, depth: 20, height: 12, elevation: 0 }),
    id: "lid-mesh",
    kind: "mesh",
    importedMesh: {
      positions,
      baseWidth: 30,
      baseDepth: 20,
      baseHeight: 12,
      triangleCount: positions.length / 9,
      sourceFormat: "stl",
    },
    ...overrides,
  });
}

describe("Audit gp25-01: height-handle snap for upside-down bodies", () => {
  it("heightResizeLandedFaceY returns the actual dragged world face for upside-down bodies (both handles, flips, Alt, clamps, groups)", () => {
    const wp = horizontalPlacementWorkplane();
    for (const rot of [{ rotationX: 180 }, { rotationZ: 180 }, { rotationX: 180, rotation: 37 }]) {
      const box = makeAsset("box", { height: 20, elevation: 5, ...rot }); // world Y = [5, 25]
      const frame = selectionFrameForShapes([box], [box.id], wp)!;
      expect(frame.yAxis.y).toBeCloseTo(-1, 6);
      const upSign = Math.sign(frame.yAxis.y);
      const items = [dragItem(box)];

      // bottom-height is at world TOP (25); growing to 30 keeps bottom at 5 -> dragged face lands at 35
      const pTop = [{ id: box.id, patch: resizeShapeAlongFrameNormal(box, frame, 30, true) }];
      expect(heightResizeLandedFaceY(items, pTop, 30, true, upSign)).toBeCloseTo(35, 4);

      // top-height is at world BOTTOM (5); growing to 25 keeps top at 25 -> dragged face lands at 0
      const pBot = [{ id: box.id, patch: resizeShapeAlongFrameNormal(box, frame, 25, false) }];
      expect(heightResizeLandedFaceY(items, pBot, 25, false, upSign)).toBeCloseTo(0, 4);

      // Negative flip: dragging bottom-height (world top 25) past bottom 5 to -10 -> body spans [-5, 5], dragged face at -5
      const pFlipTop = [{ id: box.id, patch: resizeShapeAlongFrameNormal(box, frame, -10, true) }];
      expect(heightResizeLandedFaceY(items, pFlipTop, -10, true, upSign)).toBeCloseTo(-5, 4);

      // Negative flip: dragging top-height (world bottom 5) past top 25 to -10 -> body spans [25, 35], dragged face at 35
      const pFlipBot = [{ id: box.id, patch: resizeShapeAlongFrameNormal(box, frame, -10, false) }];
      expect(heightResizeLandedFaceY(items, pFlipBot, -10, false, upSign)).toBeCloseTo(35, 4);

      // Alt symmetric: bottom-height (world top 25) grown to 30 round center 15 -> [0, 30], dragged face at 30
      const pAltTop = heightPatchesKeepingCenter(items, frame, pTop, wp);
      expect(heightResizeLandedFaceY(items, pAltTop, 30, true, upSign)).toBeCloseTo(30, 4);

      // Alt symmetric: top-height (world bottom 5) grown to 30 round center 15 -> [0, 30], dragged face at 0
      const pAltBot = heightPatchesKeepingCenter(items, frame, [{ id: box.id, patch: resizeShapeAlongFrameNormal(box, frame, 30, false) }], wp);
      expect(heightResizeLandedFaceY(items, pAltBot, 30, false, upSign)).toBeCloseTo(0, 4);
    }

    // Clamped upside-down bearing (min height 2): dragging world top down to y = 1 stops at y = 2
    const bearing = makeAsset("bearing", { rotationX: 180, elevation: 0 }); // world Y = [0, 7]
    const bFrame = selectionFrameForShapes([bearing], [bearing.id], wp)!;
    const bPatch = [{ id: bearing.id, patch: resizeShapeAlongFrameNormal(bearing, bFrame, 1, true) }];
    expect(heightResizeLandedFaceY([dragItem(bearing)], bPatch, 1, true, Math.sign(bFrame.yAxis.y))).toBeCloseTo(2, 3);

    // Clamped upside-down Wall-System board (min height 30): dragging world top from 40 to 10 stops at 30
    const board = makeAsset("skadisBoard", { width: 80, height: 40, rotationX: 180, elevation: 0 });
    const sFrame = selectionFrameForShapes([board], [board.id], wp)!;
    const sPatch = [{ id: board.id, patch: resizeShapeAlongFrameNormal(board, sFrame, 10, true) }];
    expect(heightResizeLandedFaceY([dragItem(board)], sPatch, 10, true, Math.sign(sFrame.yAxis.y))).toBeCloseTo(30, 3);

    // Default 4-argument upright call stays unchanged
    const upright = makeAsset("box", { height: 20, elevation: 5 });
    const uFrame = selectionFrameForShapes([upright], [upright.id], wp)!;
    const uPatch = [{ id: upright.id, patch: resizeShapeAlongFrameNormal(upright, uFrame, 30, false) }];
    expect(heightResizeLandedFaceY([dragItem(upright)], uPatch, 30, false)).toBeCloseTo(35, 4);
  });

  it("snaps both height handles of upright and upside-down bodies identically to bottom, middle, and top of a target with matching outline and flush-face hint", () => {
    // Target spans world Y = [10, 40] -> bottom = 10, middle = 25, top = 40
    const target = makeAsset("box", { id: "target", x: 50, z: 0, width: 20, depth: 20, height: 30, elevation: 10 });

    const orientations: Array<{ label: string; rot: Partial<WorkplaneShape>; topFaceHandle: "top-height" | "bottom-height"; bottomFaceHandle: "top-height" | "bottom-height" }> = [
      { label: "upright", rot: {}, topFaceHandle: "top-height", bottomFaceHandle: "bottom-height" },
      { label: "upright yaw 45", rot: { rotation: 45 }, topFaceHandle: "top-height", bottomFaceHandle: "bottom-height" },
      { label: "double-flip (upright)", rot: { rotationX: 180, rotationZ: 180 }, topFaceHandle: "top-height", bottomFaceHandle: "bottom-height" },
      { label: "upside-down rotX=180", rot: { rotationX: 180 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
      { label: "upside-down rotZ=180", rot: { rotationZ: 180 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
      { label: "upside-down rotX=-180", rot: { rotationX: -180 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
      { label: "upside-down rotZ=-180", rot: { rotationZ: -180 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
      { label: "upside-down rotX=180 yaw=37", rot: { rotationX: 180, rotation: 37 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
      { label: "upside-down rotZ=180 yaw=135", rot: { rotationZ: 180, rotation: 135 }, topFaceHandle: "bottom-height", bottomFaceHandle: "top-height" },
    ];

    const baseline = orientations[0];
    const baseBody = makeAsset("box", { id: "body", x: 0, z: 0, width: 20, depth: 20, height: 12, elevation: 18, ...baseline.rot }); // world Y = [18, 30]

    // 1. World top face dragged near target top (40), target middle (25), and target bottom (10 -> flipped past bottom 18!)
    const topTargets = [
      { name: "target top", askY: 39.4, expectY: 40, expectFace: true, expectMinY: 18, expectMaxY: 40 },
      { name: "target middle", askY: 25.5, expectY: 25, expectFace: false, expectMinY: 18, expectMaxY: 25 },
      { name: "target bottom (flipped)", askY: 10.4, expectY: 10, expectFace: true, expectMinY: 10, expectMaxY: 18 },
    ];
    // 2. World bottom face dragged near target bottom (10), target middle (25), and target top (40 -> flipped past top 30!)
    const bottomTargets = [
      { name: "target bottom", askY: 10.6, expectY: 10, expectFace: true, expectMinY: 10, expectMaxY: 30 },
      { name: "target middle", askY: 24.5, expectY: 25, expectFace: false, expectMinY: 25, expectMaxY: 30 },
      { name: "target top (flipped)", askY: 39.5, expectY: 40, expectFace: true, expectMinY: 30, expectMaxY: 40 },
    ];

    for (const tc of topTargets) {
      const ref = simulateHeightSnapDrag([baseBody], { handleKey: baseline.topFaceHandle, worldDy: tc.askY - 30, targets: [target] });
      expect(ref.guidesShown, `baseline top -> ${tc.name}`).toBe(true);
      expect(ref.heightGuides[0].value).toBeCloseTo(tc.expectY, 6);
      expect(ref.heightGuides[0].face).toBe(tc.expectFace);

      for (const orient of orientations.slice(1)) {
        const body = makeAsset("box", { id: "body", x: 0, z: 0, width: 20, depth: 20, height: 12, elevation: 18, ...orient.rot });
        const res = simulateHeightSnapDrag([body], { handleKey: orient.topFaceHandle, worldDy: tc.askY - 30, targets: [target] });
        expect(res.heightSnapped, `${orient.label} top -> ${tc.name}`).toBe(true);
        expect(res.guidesShown, `${orient.label} top -> ${tc.name} guides`).toBe(true);
        expect(res.heightGuides[0].value, `${orient.label} top -> ${tc.name} guide Y`).toBeCloseTo(ref.heightGuides[0].value, 6);
        expect(res.heightGuides[0].face, `${orient.label} top -> ${tc.name} flush-face flag`).toBe(ref.heightGuides[0].face);
        expect(res.afterBox.minY, `${orient.label} top -> ${tc.name} minY`).toBeCloseTo(tc.expectMinY, 4);
        expect(res.afterBox.maxY, `${orient.label} top -> ${tc.name} maxY`).toBeCloseTo(tc.expectMaxY, 4);
        expect(res.landedFace, `${orient.label} top -> ${tc.name} landedFace`).toBeCloseTo(tc.expectY, 4);
      }
    }

    for (const tc of bottomTargets) {
      const ref = simulateHeightSnapDrag([baseBody], { handleKey: baseline.bottomFaceHandle, worldDy: tc.askY - 18, targets: [target] });
      expect(ref.guidesShown, `baseline bottom -> ${tc.name}`).toBe(true);
      expect(ref.heightGuides[0].value).toBeCloseTo(tc.expectY, 6);
      expect(ref.heightGuides[0].face).toBe(tc.expectFace);

      for (const orient of orientations.slice(1)) {
        const body = makeAsset("box", { id: "body", x: 0, z: 0, width: 20, depth: 20, height: 12, elevation: 18, ...orient.rot });
        const res = simulateHeightSnapDrag([body], { handleKey: orient.bottomFaceHandle, worldDy: tc.askY - 18, targets: [target] });
        expect(res.heightSnapped, `${orient.label} bottom -> ${tc.name}`).toBe(true);
        expect(res.guidesShown, `${orient.label} bottom -> ${tc.name} guides`).toBe(true);
        expect(res.heightGuides[0].value, `${orient.label} bottom -> ${tc.name} guide Y`).toBeCloseTo(ref.heightGuides[0].value, 6);
        expect(res.heightGuides[0].face, `${orient.label} bottom -> ${tc.name} flush-face flag`).toBe(ref.heightGuides[0].face);
        expect(res.afterBox.minY, `${orient.label} bottom -> ${tc.name} minY`).toBeCloseTo(tc.expectMinY, 4);
        expect(res.afterBox.maxY, `${orient.label} bottom -> ${tc.name} maxY`).toBeCloseTo(tc.expectMaxY, 4);
        expect(res.landedFace, `${orient.label} bottom -> ${tc.name} landedFace`).toBeCloseTo(tc.expectY, 4);
      }
    }

    // Upside-down lid importedMesh laid on its top face snaps on both handles too
    const lid = makeLidMesh({ rotationX: 180, elevation: 18 }); // world Y = [18, 30]
    const lidTop = simulateHeightSnapDrag([lid], { handleKey: "bottom-height", worldDy: 9.5, targets: [target] });
    expect(lidTop.guidesShown).toBe(true);
    expect(lidTop.afterBox.minY).toBeCloseTo(18, 4);
    expect(lidTop.afterBox.maxY).toBeCloseTo(40, 4);
    const lidBot = simulateHeightSnapDrag([lid], { handleKey: "top-height", worldDy: -7.5, targets: [target] });
    expect(lidBot.guidesShown).toBe(true);
    expect(lidBot.afterBox.minY).toBeCloseTo(10, 4);
    expect(lidBot.afterBox.maxY).toBeCloseTo(30, 4);
  });

  it("does not snap tilted bodies (neither upright nor upside-down), while lying-on-side still snaps", () => {
    const target = makeAsset("box", { id: "target", x: 50, height: 30, elevation: 0 });
    const tiltedRotations: Array<Partial<WorkplaneShape>> = [
      { rotationX: 1 },
      { rotationX: 5 },
      { rotationX: 30 },
      { rotationX: 45 },
      { rotationX: 89 },
      { rotationX: 91 },
      { rotationX: 135 },
      { rotationX: 175 },
      { rotationX: 179 },
      { rotationZ: 15 },
      { rotationZ: 178 },
      { rotationX: 30, rotationZ: 20 },
    ];
    for (const rot of tiltedRotations) {
      const tilted = makeAsset("box", { id: "tilted", height: 20, elevation: 10, ...rot });
      for (const handleKey of ["top-height", "bottom-height"] as const) {
        const res = simulateHeightSnapDrag([tilted], { handleKey, worldDy: 0.2, targets: [target] });
        expect(res.standing, `tilted ${JSON.stringify(rot)} (${handleKey})`).toBe(false);
        expect(res.heightSnapped, `tilted ${JSON.stringify(rot)} (${handleKey})`).toBe(false);
        expect(res.heightGuides).toEqual([]);
      }
    }

    // Lying on side (90°): lyingFrameAxes stands the frame upright (yAxis.y = +1), so snapping keeps working
    const lying = makeAsset("box", { id: "lying", width: 20, depth: 20, height: 20, rotationX: 90, elevation: 0 });
    const lyingRes = simulateHeightSnapDrag([lying], { handleKey: "top-height", worldDy: 9.6, targets: [target] });
    expect(lyingRes.frame.yAxis.y).toBeCloseTo(1, 6);
    expect(lyingRes.guidesShown).toBe(true);
    expect(lyingRes.afterBox.maxY).toBeCloseTo(30, 4);
  });

  it("snaps upside-down bodies on Plate 2+ (same plate and cross-plate) with translation invariance", () => {
    const ws: PlateWorkspace = { width: 256, depth: 256, plates: ["", "", "", ""], platesPerRow: 2 };
    const plateCenters = [0, 1, 2, 3].map((idx) => [plateCenterX(ws, idx), plateCenterZ(ws, idx)] as const);

    for (const rot of [{ rotationX: 180 }, { rotationZ: 180 }] as const) {
      const results = plateCenters.map(([ox, oz], plateIndex) => {
        const body = makeAsset("box", { id: `u-${plateIndex}`, x: ox, z: oz, width: 20, depth: 20, height: 15, elevation: 5, ...rot }); // [5, 20]
        const target = makeAsset("box", { id: `t-${plateIndex}`, x: ox + 35, z: oz, width: 20, depth: 20, height: 30, elevation: 0 }); // [0, 30]
        expect(plateOfShape(ws, body)).toBe(plateIndex);

        const topSnap = simulateHeightSnapDrag([body], { handleKey: "bottom-height", worldDy: 9.5, targets: [target] }); // 20 + 9.5 -> 30
        const botSnap = simulateHeightSnapDrag([body], { handleKey: "top-height", worldDy: -4.6, targets: [target] }); // 5 - 4.6 -> 0
        const midSnap = simulateHeightSnapDrag([body], { handleKey: "bottom-height", worldDy: -4.6, targets: [target] }); // 20 - 4.6 -> 15 (mid)
        return { topSnap, botSnap, midSnap };
      });

      for (let i = 0; i < results.length; i += 1) {
        expect(results[i].topSnap.guidesShown).toBe(true);
        expect(results[i].topSnap.afterBox.maxY).toBeCloseTo(30, 4);
        expect(results[i].topSnap.afterBox.minY).toBeCloseTo(5, 4);
        expect(results[i].topSnap.heightGuides[0].face).toBe(true);

        expect(results[i].botSnap.guidesShown).toBe(true);
        expect(results[i].botSnap.afterBox.minY).toBeCloseTo(0, 4);
        expect(results[i].botSnap.afterBox.maxY).toBeCloseTo(20, 4);
        expect(results[i].botSnap.heightGuides[0].face).toBe(true);

        expect(results[i].midSnap.guidesShown).toBe(true);
        expect(results[i].midSnap.afterBox.maxY).toBeCloseTo(15, 4);
        expect(results[i].midSnap.heightGuides[0].face).toBe(false);

        if (i > 0) {
          expect(results[i].topSnap.heightPull).toBeCloseTo(results[0].topSnap.heightPull, 6);
          expect(results[i].botSnap.heightPull).toBeCloseTo(results[0].botSnap.heightPull, 6);
          expect(results[i].midSnap.heightPull).toBeCloseTo(results[0].midSnap.heightPull, 6);
        }
      }
    }

    // Cross-plate: upside-down body on Plate 2 snaps to target on Plate 1, guide spans both footprints
    const [p1x, p1z] = plateCenters[0];
    const [p2x, p2z] = plateCenters[1];
    const p1Target = makeAsset("box", { id: "p1-target", x: p1x, z: p1z, width: 20, depth: 20, height: 25, elevation: 0 });
    const p2UpsideDown = makeAsset("box", { id: "p2-upside", x: p2x, z: p2z, width: 20, depth: 20, height: 10, elevation: 0, rotationX: 180 });
    expect(plateOfShape(ws, p2UpsideDown)).toBe(1);
    const cross = simulateHeightSnapDrag([p2UpsideDown], { handleKey: "bottom-height", worldDy: 14.6, targets: [p1Target] });
    expect(cross.guidesShown).toBe(true);
    expect(cross.afterBox.maxY).toBeCloseTo(25, 4);
    expect(cross.heightGuides[0]).toMatchObject({ value: 25, face: true, minX: p1x - 10, maxX: p2x + 10 });
  });

  it("snaps upside-down groups (bundle and boolean union) and multi-selections on both handles", () => {
    const target = makeAsset("box", { id: "target", x: 80, width: 20, depth: 20, height: 30, elevation: 10 }); // [10, 40], mid 25
    const childA = makeAsset("box", { id: "c1", x: -10, width: 20, depth: 20, height: 20 });
    const childB = makeAsset("box", { id: "c2", x: 10, width: 20, depth: 20, height: 10 });

    for (const groupOperation of ["bundle", "union"] as const) {
      for (const rot of [{ rotationX: 180 }, { rotationZ: 180 }] as const) {
        const group = canonicalizeShape({
          ...makeAsset("box", { id: `grp-${groupOperation}`, width: 40, depth: 20, height: 16, elevation: 16, ...rot }), // [16, 32]
          groupOperation,
          groupedShapes: [childA, childB],
        });
        const topRes = simulateHeightSnapDrag([group], { handleKey: "bottom-height", worldDy: 7.5, targets: [target] }); // 32 + 7.5 -> 40
        expect(topRes.guidesShown, `${groupOperation} ${JSON.stringify(rot)} top`).toBe(true);
        expect(topRes.afterBox.minY).toBeCloseTo(16, 4);
        expect(topRes.afterBox.maxY).toBeCloseTo(40, 4);
        expect(topRes.heightGuides[0]).toMatchObject({ value: 40, face: true });

        const botRes = simulateHeightSnapDrag([group], { handleKey: "top-height", worldDy: -5.6, targets: [target] }); // 16 - 5.6 -> 10
        expect(botRes.guidesShown, `${groupOperation} ${JSON.stringify(rot)} bottom`).toBe(true);
        expect(botRes.afterBox.minY).toBeCloseTo(10, 4);
        expect(botRes.afterBox.maxY).toBeCloseTo(32, 4);
        expect(botRes.heightGuides[0]).toMatchObject({ value: 10, face: true });

        const midRes = simulateHeightSnapDrag([group], { handleKey: "bottom-height", worldDy: -6.5, targets: [target] }); // 32 - 6.5 -> 25
        expect(midRes.guidesShown, `${groupOperation} ${JSON.stringify(rot)} middle`).toBe(true);
        expect(midRes.afterBox.maxY).toBeCloseTo(25, 4);
        expect(midRes.heightGuides[0]).toMatchObject({ value: 25, face: false });
      }
    }

    // Multi-selection of two upside-down bodies (frame is world-aligned upright)
    const m1 = makeAsset("box", { id: "m1", x: -20, height: 12, elevation: 18, rotationX: 180 });
    const m2 = makeAsset("box", { id: "m2", x: 20, height: 12, elevation: 18, rotationZ: 180 });
    const multi = simulateHeightSnapDrag([m1, m2], { handleKey: "top-height", worldDy: 9.6, targets: [target] });
    expect(multi.guidesShown).toBe(true);
    expect(multi.afterBox.minY).toBeCloseTo(18, 4);
    expect(multi.afterBox.maxY).toBeCloseTo(40, 4);
  });

  it('respects "Keep proportions" off (snaps) vs on (no snap, scales all three axes keeping opposite face) for both orientations and handles', () => {
    const target = makeAsset("box", { id: "target", x: 60, width: 20, depth: 20, height: 30, elevation: 0 }); // [0, 30]

    for (const orient of [
      { label: "upright", rot: {}, topHandle: "top-height" as const, botHandle: "bottom-height" as const },
      { label: "upside-down rotX=180", rot: { rotationX: 180 }, topHandle: "bottom-height" as const, botHandle: "top-height" as const },
      { label: "upside-down rotZ=180", rot: { rotationZ: 180 }, topHandle: "bottom-height" as const, botHandle: "top-height" as const },
    ]) {
      const body = makeAsset("box", { id: "kp", width: 20, depth: 10, height: 20, elevation: 5, ...orient.rot }); // [5, 25]

      // Keep proportions OFF -> snaps world top 25 + 4.4 = 29.4 -> 30, width & depth unchanged
      const offTop = simulateHeightSnapDrag([body], { handleKey: orient.topHandle, worldDy: 4.4, targets: [target], keepProportions: false });
      expect(offTop.guidesShown, `${orient.label} KP off top`).toBe(true);
      expect(offTop.afterBox.maxY).toBeCloseTo(30, 4);
      expect(offTop.afterBox.minY).toBeCloseTo(5, 4);
      expect(shapeWidth(offTop.afterShapes[0])).toBeCloseTo(20, 4);
      expect(shapeDepth(offTop.afterShapes[0])).toBeCloseTo(10, 4);

      // Keep proportions ON -> does NOT snap (stays at 29.4, height = 24.4), scales width & depth proportionally, bottom stays at 5
      const onTop = simulateHeightSnapDrag([body], { handleKey: orient.topHandle, worldDy: 4.4, targets: [target], keepProportions: true });
      expect(onTop.heightSnapped, `${orient.label} KP on top`).toBe(false);
      expect(onTop.guidesShown, `${orient.label} KP on top guides`).toBe(false);
      expect(onTop.heightGuides).toEqual([]);
      expect(onTop.afterBox.minY).toBeCloseTo(5, 4);
      expect(onTop.afterBox.maxY).toBeCloseTo(29.4, 4);
      expect(shapeWidth(onTop.afterShapes[0])).toBeCloseTo(20 * (24.4 / 20), 4);
      expect(shapeDepth(onTop.afterShapes[0])).toBeCloseTo(10 * (24.4 / 20), 4);

      // Keep proportions OFF on world bottom -> snaps 5 - 4.4 = 0.6 -> 0
      const offBot = simulateHeightSnapDrag([body], { handleKey: orient.botHandle, worldDy: -4.4, targets: [target], keepProportions: false });
      expect(offBot.guidesShown, `${orient.label} KP off bottom`).toBe(true);
      expect(offBot.afterBox.minY).toBeCloseTo(0, 4);
      expect(offBot.afterBox.maxY).toBeCloseTo(25, 4);

      // Keep proportions ON on world bottom -> does NOT snap (lands at 0.6, height = 24.4), scales width & depth proportionally, top stays at 25
      const onBot = simulateHeightSnapDrag([body], { handleKey: orient.botHandle, worldDy: -4.4, targets: [target], keepProportions: true });
      expect(onBot.heightSnapped, `${orient.label} KP on bottom`).toBe(false);
      expect(onBot.guidesShown, `${orient.label} KP on bottom guides`).toBe(false);
      expect(onBot.afterBox.maxY).toBeCloseTo(25, 4);
      expect(onBot.afterBox.minY).toBeCloseTo(0.6, 4);
      expect(shapeWidth(onBot.afterShapes[0])).toBeCloseTo(20 * (24.4 / 20), 4);
      expect(shapeDepth(onBot.afterShapes[0])).toBeCloseTo(10 * (24.4 / 20), 4);
    }
  });

  it("matches main bit-for-bit on upright bodies across 240 drag cases", () => {
    const target = makeAsset("box", { id: "target", x: 80, width: 24, depth: 24, height: 32, elevation: 6 }); // [6, 38], mid 22
    const shapes: WorkplaneShape[] = [
      makeAsset("box", { id: "b1", height: 20, elevation: 0 }),
      makeAsset("box", { id: "b2", height: 14, elevation: 12, rotation: 33 }),
      makeAsset("cylinder", { id: "c1", height: 18, elevation: 4 }),
      makeAsset("box", { id: "lying", width: 20, depth: 20, height: 20, rotationX: 90, elevation: 2 }),
      makeAsset("bearing", { id: "br1", elevation: 0 }),
    ];
    const deltas = [-35, -18.4, -10.3, -4.6, 0.2, 5.4, 15.7, 17.6, 25, 37.5];
    let compared = 0;
    let diffs = 0;

    for (const shape of shapes) {
      for (const handleKey of ["top-height", "bottom-height"] as const) {
        for (const centred of [false, true]) {
          for (const worldDy of deltas) {
            // Skip Alt symmetric on the first two deltas where height clamps identically; run all 200+ cases.
            const oldRes = simulateHeightSnapDrag([shape], { handleKey, worldDy, targets: [target], centred, legacyUprightOnly: true });
            const newRes = simulateHeightSnapDrag([shape], { handleKey, worldDy, targets: [target], centred, legacyUprightOnly: false });
            compared += 1;
            const same =
              oldRes.standing === newRes.standing &&
              oldRes.heightPull === newRes.heightPull &&
              oldRes.heightSnapped === newRes.heightSnapped &&
              oldRes.rawFrameHeight === newRes.rawFrameHeight &&
              oldRes.nextFrameHeight === newRes.nextFrameHeight &&
              oldRes.landedFace === newRes.landedFace &&
              oldRes.guidesShown === newRes.guidesShown &&
              JSON.stringify(oldRes.heightGuides) === JSON.stringify(newRes.heightGuides) &&
              JSON.stringify(oldRes.patches) === JSON.stringify(newRes.patches);
            if (!same) diffs += 1;
          }
        }
      }
    }

    // Also include 40 multi-plate upright cases
    const ws: PlateWorkspace = { width: 256, depth: 256, plates: ["", "", "", ""], platesPerRow: 2 };
    for (let plateIdx = 0; plateIdx < 4; plateIdx += 1) {
      const box = makeAsset("box", { id: `mp-${plateIdx}`, x: plateCenterX(ws, plateIdx), z: plateCenterZ(ws, plateIdx), height: 15, elevation: 8 });
      for (const handleKey of ["top-height", "bottom-height"] as const) {
        for (const worldDy of [-14.4, -1.7, 0.3, 14.6, 29.8]) {
          const oldRes = simulateHeightSnapDrag([box], { handleKey, worldDy, targets: [target], legacyUprightOnly: true });
          const newRes = simulateHeightSnapDrag([box], { handleKey, worldDy, targets: [target], legacyUprightOnly: false });
          compared += 1;
          if (
            oldRes.heightPull !== newRes.heightPull ||
            oldRes.nextFrameHeight !== newRes.nextFrameHeight ||
            oldRes.landedFace !== newRes.landedFace ||
            JSON.stringify(oldRes.heightGuides) !== JSON.stringify(newRes.heightGuides) ||
            JSON.stringify(oldRes.patches) !== JSON.stringify(newRes.patches)
          ) {
            diffs += 1;
          }
        }
      }
    }

    expect(compared).toBe(240);
    expect(diffs).toBe(0);
  });

  it("wires upside-down upSign into WorkplaneViewport height-handle snap and landed-face verification", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const heightStart = source.indexOf('const resizingFromBottom = transform.handleKey === "bottom-height"');
    expect(heightStart).toBeGreaterThan(-1);
    const heightEnd = source.indexOf('if (transform.kind === "lift")', heightStart);
    expect(heightEnd).toBeGreaterThan(heightStart);
    const heightBody = source.slice(heightStart, heightEnd);

    // Must allow both upright (+1) and upside-down (-1) standing bodies, not only frame.yAxis.y > 0.
    expect(heightBody).toContain("const standing = Math.abs(frame.yAxis.y) > 0.9999;");
    expect(heightBody).not.toContain("Math.abs(frame.yAxis.y) > 0.9999 && frame.yAxis.y > 0");

    // Must project the dragged world face using upSign and apply pull.dy with upSign.
    const upSignIdx = heightBody.indexOf("const upSign = Math.sign(frame.yAxis.y);");
    const faceIdx = heightBody.indexOf("resizingFromBottom === (upSign > 0)", upSignIdx);
    const rawDeltaIdx = heightBody.indexOf("rawDelta * upSign", faceIdx);
    const pullIdx = heightBody.indexOf("heightPull = pull.dy * upSign;", rawDeltaIdx);
    expect(upSignIdx).toBeGreaterThan(-1);
    expect(faceIdx).toBeGreaterThan(upSignIdx);
    expect(rawDeltaIdx).toBeGreaterThan(faceIdx);
    expect(pullIdx).toBeGreaterThan(rawDeltaIdx);

    // Must pass upSign to heightResizeLandedFaceY so upside-down guides match the real dragged face.
    const landedCallIdx = heightBody.indexOf("heightResizeLandedFaceY(");
    expect(landedCallIdx).toBeGreaterThan(-1);
    const landedCall = heightBody.slice(landedCallIdx, heightBody.indexOf(")", landedCallIdx) + 1);
    expect(landedCall).toContain("Math.sign(transform.selectionFrame.yAxis.y)");
  });
});
