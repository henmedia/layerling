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
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { libraryShapeAssets, makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { MIN_SKADIS_HEIGHT } from "@/lib/skadisGeometry";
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
  it("flips Gridfinity bin, pipe clamp, and Wall-System joiners across the fixed face when dragged negative", () => {
    const cases: Array<[string, WorkplaneShape, number]> = [
      ["gridfinity bin", makeAsset("gridfinity", { gridfinityType: "bin", elevation: 0 }), -30],
      ["pipeClamp", makeAsset("pipeClamp", { height: 20, elevation: 0 }), -25],
      ["skadis joiner", makeAsset("skadisJoiner", { height: 40, elevation: 0 }), -35],
      ["skadis edgeJoiner", makeAsset("skadisEdgeJoiner", { height: 30, elevation: 0 }), -30],
    ];
    for (const [label, shape, targetHeight] of cases) {
      const frame = selectionFrameForShapes([shape], [shape.id], horizontalPlacementWorkplane())!;
      const before = selectionWorldYBounds(frame);
      const patch = resizeShapeAlongFrameNormal(shape, frame, targetHeight, false);
      const after = canonicalizeShape({ ...shape, ...patch });
      const range = worldYRange(after);
      expect(range.max, `${label}: flipped top should sit at original bottom`).toBeCloseTo(before.min, 3);
      expect(range.min, `${label}: flipped body should extend below original bottom`).toBeLessThan(before.min - 1);
    }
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

  it("leaves valid positive in-range height drags unchanged for box, brick, gear, board, and pulley", () => {
    const box = makeAsset("box", { height: 20, elevation: 0 });
    const brick = makeAsset("brick", { elevation: 0 });
    const gear = makeAsset("gear", { height: 10, elevation: 0 });
    const board = makeAsset("skadisBoard", { width: 80, height: 40, elevation: 0 });

    for (const [shape, target] of [[box, 35], [brick, 25], [gear, 18], [board, 65]] as const) {
      const frame = selectionFrameForShapes([shape], [shape.id], horizontalPlacementWorkplane())!;
      const top = canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, target, false) });
      expect(top.height).toBeCloseTo(target, 4);
      expect(top.elevation ?? 0).toBeCloseTo(0, 4);
    }
  });
});
