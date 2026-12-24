import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  heightPatchesKeepingCenter,
  heightResizeLandedFaceY,
  resizeShapeAlongFrameNormal,
  selectionWorldYBounds,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { heightSnapOffset, type HeightSnapBox } from "@/lib/objectSnap";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

function makeAsset(id: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = libraryShapeAssets.find((entry) => entry.id === id) ?? toolbarShapeAssets.find((entry) => entry.id === id);
  if (!asset) throw new Error(`Missing shape asset ${id}`);
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }),
    id: `${id}-1`,
    ...overrides,
  });
}

function dragItem(shape: WorkplaneShape) {
  return {
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  };
}

function runHeightDrag(
  shapes: WorkplaneShape[],
  nextFrameHeight: number,
  resizingFromBottom: boolean,
  centred = false,
) {
  const wp = horizontalPlacementWorkplane();
  const ids = shapes.map((s) => s.id);
  const frame = selectionFrameForShapes(shapes, ids, wp)!;
  const items = shapes.map(dragItem);
  const rawPatches = items.map((item) => ({
    id: item.id,
    patch: resizeShapeAlongFrameNormal(item.startShape, frame, nextFrameHeight, resizingFromBottom),
  }));
  const finalPatches = centred ? heightPatchesKeepingCenter(items, frame, rawPatches, wp) : rawPatches;
  return {
    frame,
    bounds: selectionWorldYBounds(frame),
    landedFace: heightResizeLandedFaceY(items, finalPatches, nextFrameHeight, resizingFromBottom),
  };
}

describe("Audit gp24-03: height handle snap landed face after parametric clamps", () => {
  it("detects when parametric clamps or quantization stop the dragged face short of the snapped target", () => {
    // Bearing upright: min width = 2 mm; dragging top to target at y = 1 stops at 2 mm.
    const bearing = makeAsset("bearing", { elevation: 0 }); // y = 0..7
    const bearingLow = runHeightDrag([bearing], 1, false);
    expect(bearingLow.landedFace).toBeCloseTo(2, 3);
    expect(Math.abs(bearingLow.landedFace! - 1)).toBeGreaterThan(0.5);

    // Bearing lying on side: min outer diameter = 8 mm; dragging top to y = 5 stops at 8 mm.
    const lyingBearing = makeAsset("bearing", { rotationX: 90, elevation: 7.5 }); // y = 0..22
    const lyingLow = runHeightDrag([lyingBearing], 5, false);
    expect(lyingLow.landedFace).toBeCloseTo(8, 3);
    expect(Math.abs(lyingLow.landedFace! - 5)).toBeGreaterThan(0.5);

    // Wall-System board: min height = 30 mm; dragging top to y = 10 stops at 30 mm.
    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });
    const boardLow = runHeightDrag([board], 10, false);
    expect(boardLow.landedFace).toBeCloseTo(30, 3);
    expect(Math.abs(boardLow.landedFace! - 10)).toBeGreaterThan(0.5);

    // Wall-System board with Alt symmetric resize down toward target y = 25 (wants height 10, clamps to 30 -> top at 35).
    const boardAlt = runHeightDrag([board], 10, false, true);
    expect(boardAlt.landedFace).toBeCloseTo(35, 3);
    expect(Math.abs(boardAlt.landedFace! - 25)).toBeGreaterThan(0.5);

    // Wall-System openGrid: quantized to 28 mm cells; dragging to y = 45 stays at 56 mm.
    const openGrid = makeAsset("skadisOpenGrid", { width: 56, height: 56, elevation: 0 });
    const ogQuant = runHeightDrag([openGrid], 45, false);
    expect(ogQuant.landedFace).toBeCloseTo(56, 3);
    expect(Math.abs(ogQuant.landedFace! - 45)).toBeGreaterThan(0.5);

    // Gridfinity bin: quantized to 7 mm height units; dragging to y = 10 lands at 11.4 mm (or 1u), not 10.
    const bin = makeAsset("gridfinity", { gridfinityType: "bin", elevation: 0 });
    const binQuant = runHeightDrag([bin], 10, false);
    expect(Math.abs(binQuant.landedFace! - 10)).toBeGreaterThan(0.5);

    // Pipe clamp lying on its side: fixed along width/depth; height drag changes nothing.
    const lyingClamp = makeAsset("pipeClamp", { rotationX: 90, elevation: 10 });
    const clampBefore = selectionWorldYBounds(selectionFrameForShapes([lyingClamp], [lyingClamp.id], horizontalPlacementWorkplane())!);
    const clampDrag = runHeightDrag([lyingClamp], clampBefore.height + 15, false);
    expect(clampDrag.landedFace).toBeCloseTo(clampBefore.max, 3);
    expect(Math.abs(clampDrag.landedFace! - (clampBefore.max + 15))).toBeGreaterThan(10);

    // Pulley standing: min height = fixedHeight + MIN_PULLEY_BELT_WIDTH; dragging to y = 1 stops above 1.
    const pulley = makeAsset("pulley", { elevation: 0 });
    const pulleyLow = runHeightDrag([pulley], 1, false);
    expect(pulleyLow.landedFace!).toBeGreaterThan(2);
    expect(Math.abs(pulleyLow.landedFace! - 1)).toBeGreaterThan(0.5);

    // Multi-selection containing a clamped shape: box [0..10] + skadisBoard [0..40] dragged to y = 15 stops at 30.
    const smallBox = makeAsset("box", { id: "small-box", x: 100, height: 10, elevation: 0 });
    const multiClamped = runHeightDrag([smallBox, board], 15, false);
    expect(multiClamped.landedFace).toBeCloseTo(30, 3);
    expect(Math.abs(multiClamped.landedFace! - 15)).toBeGreaterThan(10);
  });

  it("reports exact landed face for unclamped shapes (box, snapped brick, gear, in-range bearing/board), Alt symmetric, negative flip, and multi-plate", () => {
    const box = makeAsset("box", { height: 10, elevation: 0 });
    expect(runHeightDrag([box], 20, false).landedFace).toBeCloseTo(20, 4);
    expect(runHeightDrag([box], 20, false, true).landedFace).toBeCloseTo(15, 4); // center 5, height 20 -> [-5, 15]
    expect(runHeightDrag([box], -10, false).landedFace).toBeCloseTo(-10, 4); // flipped below 0 -> [-10, 0]
    expect(runHeightDrag([box], -10, true).landedFace).toBeCloseTo(20, 4); // bottom dragged above top 10 -> [10, 20]

    const brick = makeAsset("brick", { elevation: 0 });
    // A brick snaps to whole plates (18 mm -> 5 plates plus studs, 17.8 mm); the reported face is where it really lands.
    expect(runHeightDrag([brick], 18, false).landedFace).toBeCloseTo(5 * 3.2 + 1.8, 4);

    const gear = makeAsset("gear", { height: 10, elevation: 0 });
    expect(runHeightDrag([gear], 16, false).landedFace).toBeCloseTo(16, 4);

    const bearing = makeAsset("bearing", { elevation: 0 });
    expect(runHeightDrag([bearing], 12, false).landedFace).toBeCloseTo(12, 4);

    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });
    expect(runHeightDrag([board], 55, false).landedFace).toBeCloseTo(55, 4);

    // Multi-plate bed: box on plate 2 (x = 220) snapping to box on plate 1 (x = 0, top = 25)
    const plate2Box = makeAsset("box", { id: "p2", x: 220, height: 10, elevation: 0 });
    const plate1Target: HeightSnapBox = { minY: 0, maxY: 25, minX: -10, maxX: 10, minZ: -10, maxZ: 10 };
    const snap = heightSnapOffset({ minY: 24.7, maxY: 24.7, minX: 210, maxX: 230, minZ: -10, maxZ: 10 }, [plate1Target], 1);
    expect(snap.dy).toBeCloseTo(0.3, 6);
    expect(snap.guides[0]).toMatchObject({ value: 25, face: true, minX: -10, maxX: 230 });
    expect(runHeightDrag([plate2Box], 25, false).landedFace).toBeCloseTo(25, 4);
  });

  it("wires post-clamp landed check, lift nudge/clamp guard, and start-shape moving bounds in WorkplaneViewport", () => {
    const source = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");

    const heightStart = source.indexOf('const resizingFromBottom = transform.handleKey === "bottom-height"');
    expect(heightStart).toBeGreaterThan(-1);
    const heightEnd = source.indexOf('if (transform.kind === "lift")', heightStart);
    expect(heightEnd).toBeGreaterThan(heightStart);
    const heightBody = source.slice(heightStart, heightEnd);

    // Moving bounds come from transform.items startShape, not live mutated shapesRef.current.
    expect(heightBody).toContain("liftHeightSnapFor(shapesRef.current, transform.ids, transform.items.map((item) => item.startShape))");
    // Landed face is computed from canonicalized patches only when height snap is active (objectSnap on, Keep proportions off).
    const landedGuardIdx = heightBody.indexOf("transform.heightResizeSnap && workspaceRef.current.objectSnap && !proportionLockRef.current");
    const landedCalcIdx = heightBody.indexOf("heightResizeLandedFaceY(");
    const syncGuidesIdx = heightBody.indexOf("syncHeightSnapGuides(");
    expect(landedGuardIdx).toBeGreaterThan(-1);
    expect(landedCalcIdx).toBeGreaterThan(landedGuardIdx);
    expect(syncGuidesIdx).toBeGreaterThan(landedCalcIdx);
    expect(heightBody).toContain("faceLanded");

    const liftStart = heightEnd;
    const liftEnd = source.indexOf('if (transform.kind === "slide")', liftStart);
    expect(liftEnd).toBeGreaterThan(liftStart);
    const liftBody = source.slice(liftStart, liftEnd);

    // Lift height snap also uses startShape moving bounds, and syncs guides AFTER wheel nudge and elevation clamp.
    expect(liftBody).toContain("liftHeightSnapFor(shapesRef.current, transform.ids, transform.items.map((item) => item.startShape), measuredHeightBox)");
    const nudgeIdx = liftBody.indexOf("delta += nudge;");
    const liftGuidesIdx = liftBody.indexOf("syncHeightSnapGuides(");
    expect(nudgeIdx).toBeGreaterThan(-1);
    expect(liftGuidesIdx).toBeGreaterThan(nudgeIdx);
    expect(liftBody).toContain("Math.abs(nudge) < 1e-6");
    expect(liftBody).toContain("liftElevationClamped");
  });
});
