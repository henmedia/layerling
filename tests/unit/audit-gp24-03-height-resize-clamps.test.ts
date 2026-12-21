import { describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  builtDraft,
  heightPatchesKeepingCenter,
  resizeShapeAlongFrameNormal,
  selectionWorldYBounds,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { pipeClampPlan } from "@/lib/pipeClampPlan";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_EDGE_JOINER_HEIGHT, MIN_SKADIS_HEIGHT, MIN_SKADIS_JOINER } from "@/lib/skadisGeometry";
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

function worldYRange(shape: WorkplaneShape) {
  const box = worldBoxOfShapes([shape]);
  return { min: box.min.y, max: box.max.y, center: (box.min.y + box.max.y) / 2, height: box.max.y - box.min.y };
}

describe("Audit gp24-03: height handle flip sign and parametric clamp anchoring", () => {
  it("stops on the original side below least height and flips past the opposite face once |next| reaches least height", () => {
    const wp = horizontalPlacementWorkplane();
    const clamp = makeAsset("pipeClamp", { height: 20, elevation: 0 });
    const clampMin = pipeClampPlan(clamp).minHeight;
    const cases: Array<{ label: string; shape: WorkplaneShape; least: number; past: number }> = [
      { label: "gridfinity bin", shape: makeAsset("gridfinity", { gridfinityType: "bin", elevation: 0 }), least: 11.4, past: -30 },
      { label: "pipeClamp", shape: clamp, least: clampMin, past: -25 },
      { label: "skadis joiner", shape: makeAsset("skadisJoiner", { height: 60, elevation: 0 }), least: MIN_SKADIS_JOINER, past: -50 },
      { label: "skadis edgeJoiner", shape: makeAsset("skadisEdgeJoiner", { height: 30, elevation: 0 }), least: MIN_SKADIS_EDGE_JOINER_HEIGHT, past: -30 },
      { label: "skadis board", shape: makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 }), least: 30, past: -40 },
      { label: "bearing", shape: makeAsset("bearing", { elevation: 0 }), least: 2, past: -10 },
    ];
    for (const { label, shape, least, past } of cases) {
      const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
      const before = selectionWorldYBounds(frame);

      // Below least height (both -0.5 and just short of -least): stops at least height on the original side [0..least].
      for (const stayTarget of [-0.5, -(least - 0.5)]) {
        const stayAfter = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, stayTarget, false) });
        const stayRange = worldYRange(stayAfter);
        expect(stayRange.min, `${label} @ ${stayTarget}: stays on original side bottom`).toBeCloseTo(before.min, 3);
        expect(stayRange.max, `${label} @ ${stayTarget}: stops at least height on original side`).toBeCloseTo(before.min + least, 3);
      }

      // At -least and further past (-past): flips cleanly across the opposite face.
      for (const flipTarget of [-least, past]) {
        const flipAfter = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, flipTarget, false) });
        const flipRange = worldYRange(flipAfter);
        expect(flipRange.max, `${label} @ ${flipTarget}: flipped top sits at original bottom`).toBeCloseTo(before.min, 3);
        expect(flipRange.min, `${label} @ ${flipTarget}: flipped body extends below original bottom`).toBeLessThanOrEqual(before.min - least + 1e-3);
      }
    }

    // Bottom handle drag on skadis joiner (0..60): -0.5 stays on original side [17..60], -43 flips to [60..103].
    const joiner = makeAsset("skadisJoiner", { height: 60, elevation: 0 });
    const joinerFrame = selectionFrameForShapes([joiner], [joiner.id], wp)!;
    const bottomStay = canonicalizeShape({ ...joiner, ...resizeShapeAlongFrameNormal(joiner, joinerFrame, -0.5, true) });
    expect(worldYRange(bottomStay).min).toBeCloseTo(60 - MIN_SKADIS_JOINER, 3);
    expect(worldYRange(bottomStay).max).toBeCloseTo(60, 3);
    const bottomFlip = canonicalizeShape({ ...joiner, ...resizeShapeAlongFrameNormal(joiner, joinerFrame, -MIN_SKADIS_JOINER, true) });
    expect(worldYRange(bottomFlip).min).toBeCloseTo(60, 3);
    expect(worldYRange(bottomFlip).max).toBeCloseTo(60 + MIN_SKADIS_JOINER, 3);
  });

  it("keeps Wall-System board, openGrid, and bin anchored on bottom-height and Alt symmetric drags at limits", () => {
    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });
    const boardFrame = selectionFrameForShapes([board], [board.id], horizontalPlacementWorkplane())!;
    const boardBottomClamped = canonicalizeShape({
      ...board,
      ...resizeShapeAlongFrameNormal(board, boardFrame, 10, true),
    });
    expect(boardBottomClamped.height).toBe(30);
    expect(worldYRange(boardBottomClamped).max).toBeCloseTo(40, 3);
    expect(worldYRange(boardBottomClamped).min).toBeCloseTo(10, 3);

    const boardAltPatches = heightPatchesKeepingCenter(
      [dragItem(board)],
      boardFrame,
      [{ id: board.id, patch: resizeShapeAlongFrameNormal(board, boardFrame, 10, false) }],
      horizontalPlacementWorkplane(),
    );
    const boardAlt = canonicalizeShape({ ...board, ...boardAltPatches[0].patch });
    expect(boardAlt.height).toBe(30);
    expect(worldYRange(boardAlt).center).toBeCloseTo(20, 3);

    const openGrid = makeAsset("skadisOpenGrid", { width: 56, height: 56, elevation: 0 });
    const ogFrame = selectionFrameForShapes([openGrid], [openGrid.id], horizontalPlacementWorkplane())!;
    const ogBottom = canonicalizeShape({
      ...openGrid,
      ...resizeShapeAlongFrameNormal(openGrid, ogFrame, 45, true),
    });
    expect(ogBottom.height).toBe(56);
    expect(worldYRange(ogBottom).max).toBeCloseTo(56, 3);
    expect(worldYRange(ogBottom).min).toBeCloseTo(0, 3);

    const ogAltPatches = heightPatchesKeepingCenter(
      [dragItem(openGrid)],
      ogFrame,
      [{ id: openGrid.id, patch: resizeShapeAlongFrameNormal(openGrid, ogFrame, 45, false) }],
      horizontalPlacementWorkplane(),
    );
    const ogAlt = canonicalizeShape({ ...openGrid, ...ogAltPatches[0].patch });
    expect(worldYRange(ogAlt).center).toBeCloseTo(28, 3);

    const bin = makeAsset("skadisBin", { width: 60, height: 40, elevation: 0 });
    const binFrame = selectionFrameForShapes([bin], [bin.id], horizontalPlacementWorkplane())!;
    const binBottom = canonicalizeShape({
      ...bin,
      ...resizeShapeAlongFrameNormal(bin, binFrame, 5, true),
    });
    expect(binBottom.height).toBe(MIN_SKADIS_HEIGHT);
    expect(worldYRange(binBottom).max).toBeCloseTo(40, 3);

    expect(builtDraft(board, { height: 10 }).height).toBe(30);
    expect(builtDraft(openGrid, { height: 45 }).height).toBe(56);
  });

  it("keeps lying GT2 pulley and lying Gridfinity bin anchored on height handle drags", () => {
    const basePulley = makeAsset("pulley");
    const lyingPulley = canonicalizeShape({ ...basePulley, rotationX: 90, elevation: (basePulley.width - basePulley.height) / 2 });
    const pulleyBefore = worldYRange(lyingPulley);
    expect(pulleyBefore.min).toBeCloseTo(0, 3);
    const pulleyFrame = selectionFrameForShapes([lyingPulley], [lyingPulley.id], horizontalPlacementWorkplane())!;

    const pulleyTop = canonicalizeShape({
      ...lyingPulley,
      ...resizeShapeAlongFrameNormal(lyingPulley, pulleyFrame, 10, false),
    });
    expect(worldYRange(pulleyTop).min).toBeCloseTo(0, 3);

    const pulleyBottom = canonicalizeShape({
      ...lyingPulley,
      ...resizeShapeAlongFrameNormal(lyingPulley, pulleyFrame, 10, true),
    });
    expect(worldYRange(pulleyBottom).max).toBeCloseTo(pulleyBefore.max, 3);

    const baseBin = makeAsset("gridfinity", { gridfinityType: "bin" });
    const lyingBin = canonicalizeShape({ ...baseBin, rotationX: 90, elevation: ((baseBin.depth ?? baseBin.width) - baseBin.height) / 2 });
    const binBefore = worldYRange(lyingBin);
    expect(binBefore.min).toBeCloseTo(0, 3);
    const binFrame = selectionFrameForShapes([lyingBin], [lyingBin.id], horizontalPlacementWorkplane())!;

    const binTop = canonicalizeShape({
      ...lyingBin,
      ...resizeShapeAlongFrameNormal(lyingBin, binFrame, 55, false),
    });
    expect(worldYRange(binTop).min).toBeCloseTo(0, 3);
  });

  it("leaves valid positive in-range height drags unchanged for box, gear, board, and pulley, and snaps a brick to whole plates", () => {
    const box = makeAsset("box", { height: 20, elevation: 0 });
    const brick = makeAsset("brick", { elevation: 0 });
    const gear = makeAsset("gear", { height: 10, elevation: 0 });
    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });

    for (const [shape, target] of [[box, 35], [gear, 18], [board, 65]] as const) {
      const frame = selectionFrameForShapes([shape], [shape.id], horizontalPlacementWorkplane())!;
      const top = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, target, false) });
      expect(top.height).toBeCloseTo(target, 4);
      expect(top.elevation ?? 0).toBeCloseTo(0, 4);
    }

    // A brick takes the nearest whole plates instead of stretching: 25 mm lands on 7 plates plus studs (24.2 mm), bottom kept.
    const brickFrame = selectionFrameForShapes([brick], [brick.id], horizontalPlacementWorkplane())!;
    const brickTop = canonicalizeShape({ ...brick, ...resizeShapeAlongFrameNormal(brick, brickFrame, 25, false) });
    expect(brickTop.height).toBeCloseTo(7 * 3.2 + 1.8, 4);
    expect(brickTop.elevation ?? 0).toBeCloseTo(0, 4);
  });

  it("scales pulley (lying and upright), bearing, gridfinity, Wall-System board, and pipeClamp proportionally in multi-selection with a 150 mm box", () => {
    const wp = horizontalPlacementWorkplane();
    const tallBox = makeAsset("box", { id: "tall-box", x: 120, height: 150, elevation: 0 });
    const multiResize = (part: WorkplaneShape, nextFrameHeight: number) => {
      const frame = selectionFrameForShapes([part, tallBox], [part.id, tallBox.id], wp)!;
      expect(frame.height).toBeCloseTo(150, 3);
      return canonicalizeShape({ ...part, ...resizeShapeAlongFrameNormal(part, frame, nextFrameHeight, false) });
    };

    // Lying GT2 pulley (20 teeth, diameter ~15.22) + 150 mm box: grows proportionally at 160 and 200, shrinks at 140, clamps at -20.
    const basePulley = makeAsset("pulley");
    const lyingPulley = canonicalizeShape({ ...basePulley, rotationX: 90, elevation: (basePulley.width - basePulley.height) / 2 });
    const lp140 = multiResize(lyingPulley, 140);
    const lp160 = multiResize(lyingPulley, 160);
    const lp200 = multiResize(lyingPulley, 200);
    const lpNeg20 = multiResize(lyingPulley, -20);
    expect(lp140.teeth!).toBeLessThan(lyingPulley.teeth!);
    expect(lp160.teeth!).toBeGreaterThan(lyingPulley.teeth!);
    expect(lp160.width).toBeGreaterThan(lyingPulley.width);
    expect(lp200.teeth!).toBeGreaterThan(lp160.teeth!);
    expect(lp200.width).toBeCloseTo(lyingPulley.width * (200 / 150), 0);
    expect(worldYRange(lp140).min).toBeCloseTo(0, 3);
    expect(worldYRange(lp160).min).toBeCloseTo(0, 3);
    expect(worldYRange(lp200).min).toBeCloseTo(0, 3);
    expect(lpNeg20.teeth).toBe(10);
    expect(worldYRange(lpNeg20).max).toBeCloseTo(0, 3);

    // Upright GT2 pulley (height 15) + 150 mm box: grows from 15 to 16 at 160 and 20 at 200.
    const uprightPulley = makeAsset("pulley", { elevation: 0 });
    const up160 = multiResize(uprightPulley, 160);
    const up200 = multiResize(uprightPulley, 200);
    expect(up160.height).toBeCloseTo(uprightPulley.height * (160 / 150), 3);
    expect(up200.height).toBeCloseTo(uprightPulley.height * (200 / 150), 3);
    expect(worldYRange(up160).min).toBeCloseTo(0, 3);
    expect(worldYRange(up200).min).toBeCloseTo(0, 3);

    // Upright and lying bearing + 150 mm box.
    const uprightBearing = makeAsset("bearing", { elevation: 0 }); // height 7
    const ub160 = multiResize(uprightBearing, 160);
    const ub20 = multiResize(uprightBearing, 20);
    expect(ub160.height).toBeCloseTo(uprightBearing.height * (160 / 150), 3);
    expect(worldYRange(ub160).min).toBeCloseTo(0, 3);
    expect(ub20.height).toBeCloseTo(2, 3);
    expect(worldYRange(ub20).min).toBeCloseTo(0, 3);

    const lyingBearing = makeAsset("bearing", { rotationX: 90, elevation: 7.5 }); // diameter 22, y = 0..22
    const lb200 = multiResize(lyingBearing, 200);
    const lb30 = multiResize(lyingBearing, 30);
    expect(lb200.bearingOuterDiameter).toBeCloseTo(22 * (200 / 150), 3);
    expect(worldYRange(lb200).min).toBeCloseTo(0, 3);
    expect(lb30.bearingOuterDiameter).toBeCloseTo(8, 3);
    expect(worldYRange(lb30).min).toBeCloseTo(0, 3);

    // Upright Gridfinity bin + 150 mm box.
    const bin = makeAsset("gridfinity", { gridfinityType: "bin", elevation: 0 }); // 25.4 mm
    const bin200 = multiResize(bin, 200);
    const bin30 = multiResize(bin, 30);
    expect(bin200.height).toBeGreaterThan(bin.height);
    expect(worldYRange(bin200).min).toBeCloseTo(0, 3);
    expect(bin30.height).toBeCloseTo(11.4, 3);
    expect(worldYRange(bin30).min).toBeCloseTo(0, 3);

    // Upright Wall-System board + 150 mm box.
    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });
    const board200 = multiResize(board, 200);
    const board60 = multiResize(board, 60);
    expect(board200.height).toBeCloseTo(40 * (200 / 150), 3);
    expect(worldYRange(board200).min).toBeCloseTo(0, 3);
    expect(board60.height).toBeCloseTo(30, 3);
    expect(worldYRange(board60).min).toBeCloseTo(0, 3);

    // Upright pipeClamp + 150 mm box.
    const clamp = makeAsset("pipeClamp", { height: 20, elevation: 0 });
    const clampMin = pipeClampPlan(clamp).minHeight;
    const clamp200 = multiResize(clamp, 200);
    const clamp40 = multiResize(clamp, 40);
    expect(clamp200.height).toBeCloseTo(20 * (200 / 150), 3);
    expect(worldYRange(clamp200).min).toBeCloseTo(0, 3);
    expect(clamp40.height).toBeCloseTo(clampMin, 3);
    expect(worldYRange(clamp40).min).toBeCloseTo(0, 3);
  });
});
