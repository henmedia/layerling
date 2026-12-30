import * as THREE from "three";
import { describe, expect, it } from "vitest";
import {
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeShapeAlongFrameNormal,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragItem,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { framePoint } from "@/components/workplane/viewportTransformOverlays";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { brickSizedPatch } from "@/lib/brickResize";
import { shelfConnectorSizedPatch } from "@/lib/shelfConnector";
import { horizontalPlacementWorkplane, type PlacementWorkplane } from "@/lib/placementWorkplane";
import {
  makeShapeFromAsset,
  skadisBinAsset,
  skadisBoardAsset,
  skadisCupAsset,
  skadisOpenGridAsset,
  skadisRailAsset,
  toolbarShapeAssets,
} from "@/lib/shapeCatalog";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const wp = horizontalPlacementWorkplane();
const wallWp: PlacementWorkplane = {
  origin: { x: 0, y: 20, z: 0 },
  normal: { x: 1, y: 0, z: 0 },
  xAxis: { x: 0, y: 0, z: -1 },
  zAxis: { x: 0, y: 1, z: 0 },
};

function make(kind: string, overrides: Partial<WorkplaneShape> = {}): WorkplaneShape {
  const asset = toolbarShapeAssets.find((a) => a.kind === kind)!;
  return canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 10, z: -5, elevation: 0 }), id: `s-${kind}`, ...overrides });
}

function dragSide(
  shape: WorkplaneShape,
  handleKey: string,
  delta: { x?: number; z?: number },
  opts: { shift?: boolean; alt?: boolean; keep?: boolean; workplane?: PlacementWorkplane } = {},
) {
  const plane = opts.workplane ?? wp;
  const startFrame = selectionFrameForShapes([shape], [shape.id], plane)!;
  const signs = resizeSignsForHandle(handleKey);
  const startPt = startFrame.center.clone()
    .addScaledVector(startFrame.xAxis, (signs.x * startFrame.width) / 2)
    .addScaledVector(startFrame.zAxis, (signs.z * startFrame.depth) / 2);
  const endPt = startPt.clone()
    .addScaledVector(startFrame.xAxis, signs.x * (delta.x ?? 0))
    .addScaledVector(startFrame.zAxis, signs.z * (delta.z ?? 0));
  const drag: TransformDragState = {
    id: shape.id,
    ids: [shape.id],
    kind: "scale",
    handleKey,
    rotationAxis: "y",
    pointerId: 1,
    startShape: shape,
    items: [{ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) }],
    selectionFrame: startFrame,
    startScreenAngle: 0,
    startClientX: 0,
    startClientY: 0,
    scalePlaneY: 0,
    scaleStartPoint: startPt,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(startFrame, signs),
  };
  const patch = resizeShapeFromFrameHandle(drag, endPt, handleKey, Boolean(opts.shift), Boolean(opts.alt), 0, 500, [], Boolean(opts.keep), plane);
  const after = canonicalizeShape({ ...shape, ...patch });
  const afterFrame = selectionFrameForShapes([after], [after.id], plane)!;
  return { startFrame, after, afterFrame, signs };
}

function dragHeight(
  shape: WorkplaneShape,
  targetHeight: number,
  fromBottom: boolean,
  keep = false,
  plane: PlacementWorkplane = wp,
) {
  const startFrame = selectionFrameForShapes([shape], [shape.id], plane)!;
  const item: TransformDragItem = {
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  };
  const kept = keep ? resizeKeepingProportionsFromHeight([item], startFrame, targetHeight, fromBottom, 500, 500, [], plane) : null;
  const patch = kept ? kept[0].patch : resizeShapeAlongFrameNormal(shape, startFrame, targetHeight, fromBottom, true);
  const after = canonicalizeShape({ ...shape, ...patch });
  const afterFrame = selectionFrameForShapes([after], [after.id], plane)!;
  return { startFrame, after, afterFrame, kept };
}

function anchorDriftX(startFrame: ReturnType<typeof selectionFrameForShapes>, afterFrame: ReturnType<typeof selectionFrameForShapes>) {
  const a = startFrame!.center.dot(startFrame!.xAxis) - startFrame!.width / 2;
  const b = afterFrame!.center.dot(startFrame!.xAxis) - afterFrame!.width / 2;
  return Math.abs(b - a);
}

function anchorDriftZ(startFrame: ReturnType<typeof selectionFrameForShapes>, afterFrame: ReturnType<typeof selectionFrameForShapes>) {
  const a = startFrame!.center.dot(startFrame!.zAxis) - startFrame!.depth / 2;
  const b = afterFrame!.center.dot(startFrame!.zAxis) - afterFrame!.depth / 2;
  return Math.abs(b - a);
}

function heightAnchorDrift(startFrame: ReturnType<typeof selectionFrameForShapes>, afterFrame: ReturnType<typeof selectionFrameForShapes>, fromBottom: boolean) {
  const a = framePoint(startFrame!, 0, fromBottom ? startFrame!.max.y : startFrame!.min.y, 0);
  const b = framePoint(afterFrame!, 0, fromBottom ? afterFrame!.max.y : afterFrame!.min.y, 0);
  return Math.abs(b.clone().sub(a).dot(startFrame!.yAxis));
}

describe("audit gp44-09: viewportResize keeps opposite side and center pinned across parametric and lying shapes", () => {
  it("turningKnob (star, fluted, wing, pointer) keeps opposite side and face pinned on shrink and star grow", () => {
    for (const grip of ["star", "fluted", "wing", "pointer"] as const) {
      for (const orient of [{}, { rotationX: 90 }] as Partial<WorkplaneShape>[]) {
        const knob = make("turningKnob", { turningKnobGrip: grip, ...orient });
        const f = selectionFrameForShapes([knob], [knob.id], wp)!;
        const shrunkX = dragSide(knob, "right-mid", { x: -f.width + 0.5 });
        expect(anchorDriftX(shrunkX.startFrame, shrunkX.afterFrame)).toBeLessThan(0.01);
        const shrunkKeep = dragSide(knob, "right-mid", { x: -f.width + 0.5 }, { keep: true });
        expect(anchorDriftX(shrunkKeep.startFrame, shrunkKeep.afterFrame)).toBeLessThan(0.01);
        const shrunkBot = dragHeight(knob, 0.5, true, false);
        expect(heightAnchorDrift(shrunkBot.startFrame, shrunkBot.afterFrame, true)).toBeLessThan(0.01);
        const shrunkKeepH = dragHeight(knob, 0.5, true, true);
        expect(heightAnchorDrift(shrunkKeepH.startFrame, shrunkKeepH.afterFrame, true)).toBeLessThan(0.01);
      }
    }
    // 5-lobe star knob asymmetric depth grow upright and lying
    const star = make("turningKnob", { turningKnobGrip: "star" });
    const growZ = dragSide(star, "near-mid", { z: 15 });
    expect(anchorDriftZ(growZ.startFrame, growZ.afterFrame)).toBeLessThan(0.01);
    const lyingStar = make("turningKnob", { turningKnobGrip: "star", rotationX: 90 });
    const growH = dragHeight(lyingStar, 50.85, false, false);
    expect(heightAnchorDrift(growH.startFrame, growH.afterFrame, false)).toBeLessThan(0.01);
  });

  it("shelfConnector (corner2d, corner3d, t, cross) pins opposite side, Alt center, lying height, and wall base", () => {
    for (const type of ["corner2d", "corner3d", "t", "cross"] as const) {
      const sc = make("shelfConnector", { shelfConnectorType: type });
      const f = selectionFrameForShapes([sc], [sc.id], wp)!;
      const shrunkX = dragSide(sc, "right-mid", { x: -f.width + 0.5 });
      expect(anchorDriftX(shrunkX.startFrame, shrunkX.afterFrame)).toBeLessThan(0.01);
      const shrunkBot = dragHeight(sc, 0.5, true, false);
      expect(heightAnchorDrift(shrunkBot.startFrame, shrunkBot.afterFrame, true)).toBeLessThan(0.01);
    }
    // corner3d Alt+grow keeps center Y put even as coupled height grows
    const c3 = make("shelfConnector", { shelfConnectorType: "corner3d" });
    const altC3 = dragSide(c3, "right-mid", { x: 10 }, { alt: true });
    expect(altC3.afterFrame.center.distanceTo(altC3.startFrame.center)).toBeLessThan(0.01);
    // corner3d lying height grow keeps bottom face put
    const c3Lying = make("shelfConnector", { shelfConnectorType: "corner3d", rotationX: 90 });
    const hLying = dragHeight(c3Lying, selectionFrameForShapes([c3Lying], [c3Lying.id], wp)!.height + 15, false, false);
    expect(heightAnchorDrift(hLying.startFrame, hLying.afterFrame, false)).toBeLessThan(0.01);
    // corner3d on vertical wall keeps wall face and horizontal anchor put
    const c3Wall = make("shelfConnector", { shelfConnectorType: "corner3d", x: 0, z: 0, elevation: 10, rotationZ: -90 });
    const wGrow = dragSide(c3Wall, "near-right", { x: 15, z: 15 }, { workplane: wallWp });
    const dWall = Math.abs((wGrow.afterFrame.center.dot(wGrow.startFrame.yAxis) - wGrow.afterFrame.height / 2) - (wGrow.startFrame.center.dot(wGrow.startFrame.yAxis) - wGrow.startFrame.height / 2));
    expect(dWall).toBeLessThan(0.01);
    expect(anchorDriftX(wGrow.startFrame, wGrow.afterFrame)).toBeLessThan(0.01);
  });

  it("SKADIS openGrid, board, bin, cup, and rail pin opposite side and fixed thickness upright and lying", () => {
    const og = canonicalizeShape({ ...makeShapeFromAsset(skadisOpenGridAsset, { x: 10, z: -5, elevation: 0 }), id: "og" });
    const ogGrow = dragSide(og, "right-mid", { x: 15 });
    expect(ogGrow.afterFrame.width).toBeCloseTo(140, 4);
    expect(anchorDriftX(ogGrow.startFrame, ogGrow.afterFrame)).toBeLessThan(0.01);

    // Lying openGrid dragging fixed depth axis stays Full (6.8 mm) and does not drift
    const ogLying = canonicalizeShape({ ...og, rotationZ: 90 });
    const ogFixed = dragSide(ogLying, "near-mid", { z: -6.3 });
    expect(ogFixed.afterFrame.depth).toBeCloseTo(6.8, 4);
    expect(anchorDriftZ(ogFixed.startFrame, ogFixed.afterFrame)).toBeLessThan(0.01);

    // Board, bin, cup, rail shrinkMin and proportional height
    for (const asset of [skadisBoardAsset, skadisBinAsset, skadisCupAsset, skadisRailAsset]) {
      const part = canonicalizeShape({ ...makeShapeFromAsset(asset, { x: 10, z: -5, elevation: 0 }), id: asset.id });
      const f = selectionFrameForShapes([part], [part.id], wp)!;
      const sx = dragSide(part, "right-mid", { x: -f.width + 0.5 });
      expect(anchorDriftX(sx.startFrame, sx.afterFrame)).toBeLessThan(0.01);
      const sz = dragSide(part, "near-mid", { z: -f.depth + 0.5 });
      expect(anchorDriftZ(sz.startFrame, sz.afterFrame)).toBeLessThan(0.01);
      const sh = dragHeight(part, 0.5, true, true);
      expect(heightAnchorDrift(sh.startFrame, sh.afterFrame, true)).toBeLessThan(0.01);
    }
  });

  it("thread reaches dragged side/height handle and keeps opposite side pinned upright and lying", () => {
    const bolt = make("thread");
    const grow = dragSide(bolt, "right-mid", { x: 15 });
    expect(grow.afterFrame.width).toBeCloseTo(21, 3);
    expect(anchorDriftX(grow.startFrame, grow.afterFrame)).toBeLessThan(0.01);

    const lyingBolt = make("thread", { rotationX: 90 });
    const growH = dragHeight(lyingBolt, 21, false, false);
    expect(growH.afterFrame.height).toBeCloseTo(21, 3);
    expect(heightAnchorDrift(growH.startFrame, growH.afterFrame, false)).toBeLessThan(0.01);
    const keepShrinkH = dragHeight(lyingBolt, 0.5, true, true);
    expect(heightAnchorDrift(keepShrinkH.startFrame, keepShrinkH.afterFrame, true)).toBeLessThan(0.01);
  });

  it("lying pulley and lying Gridfinity keep opposite side, center, and bottom pinned", () => {
    for (const groove of ["gt2", "v", "round"] as const) {
      const p = make("pulley", { pulleyGroove: groove, rotationX: 90 });
      const f = selectionFrameForShapes([p], [p.id], wp)!;
      const sx = dragSide(p, "right-mid", { x: -f.width + 0.5 }, { keep: true });
      expect(anchorDriftX(sx.startFrame, sx.afterFrame)).toBeLessThan(0.01);
      const sz = dragSide(p, "near-mid", { z: -f.depth + 0.5 });
      expect(anchorDriftZ(sz.startFrame, sz.afterFrame)).toBeLessThan(0.01);
    }

    for (const type of ["bin", "baseplate", "tray"] as const) {
      const g = make("gridfinity", { gridfinityType: type, rotationX: 90 });
      const growX = dragSide(g, "right-mid", { x: 15 });
      expect(anchorDriftX(growX.startFrame, growX.afterFrame)).toBeLessThan(0.01);
      const altZ = dragSide(g, "near-mid", { z: 10 }, { alt: true });
      expect(altZ.afterFrame.center.distanceTo(altZ.startFrame.center)).toBeLessThan(0.01);
      const keepX = dragSide(g, "right-mid", { x: 15 }, { keep: true });
      expect(Math.abs((keepX.afterFrame.center.y - keepX.afterFrame.height / 2) - (keepX.startFrame.center.y - keepX.startFrame.height / 2))).toBeLessThan(0.01);
    }
  });

  it("latch keeps Alt center and lying height anchor; plateless braille refuses proportional height; lying sloped brick keeps anchor", () => {
    const latch = make("latch");
    const altLatch = dragSide(latch, "right-mid", { x: 10 }, { alt: true });
    expect(altLatch.afterFrame.center.distanceTo(altLatch.startFrame.center)).toBeLessThan(0.01);

    const lyingLatch = make("latch", { rotationZ: 90 });
    const hLatch = dragHeight(lyingLatch, selectionFrameForShapes([lyingLatch], [lyingLatch.id], wp)!.height + 15, false, false);
    expect(heightAnchorDrift(hLatch.startFrame, hLatch.afterFrame, false)).toBeLessThan(0.01);

    const platelessBraille = make("braille", { braillePlate: false });
    const brFrame = selectionFrameForShapes([platelessBraille], [platelessBraille.id], wp)!;
    expect(resizeKeepingProportionsFromHeight(
      [{ id: platelessBraille.id, startShape: platelessBraille, startCenter: shapeCenter(platelessBraille), startQuaternion: quaternionForShape(platelessBraille) }],
      brFrame, 15, true, 500, 500, [], wp,
    )).toBeNull();

    const baseSlope = make("brick", { brickType: "slope" });
    const slope = canonicalizeShape({ ...baseSlope, ...brickSizedPatch(baseSlope, { width: baseSlope.width }), rotationX: 90 });
    const sf = selectionFrameForShapes([slope], [slope.id], wp)!;
    const slopeShrink = dragSide(slope, "near-mid", { z: -sf.depth + 0.5 }, { keep: true });
    expect(anchorDriftZ(slopeShrink.startFrame, slopeShrink.afterFrame)).toBeLessThan(0.01);
  });

  it("a straight shelf connector shrinks with the height arrow under Keep proportions, its fixed depth holds nothing back", () => {
    const base = make("shelfConnector");
    const straight = canonicalizeShape({ ...base, ...shelfConnectorSizedPatch({ ...base, shelfConnectorType: "straight" }, { width: 60, height: 28 }), shelfConnectorType: "straight" });
    const small = dragHeight(straight, straight.height * 0.6, false, true);
    expect(small.after.height).toBeLessThan(straight.height * 0.7);
    expect(small.after.width!).toBeLessThan(straight.width! * 0.8);
    expect(small.after.depth!).toBeCloseTo(straight.depth!, 4);
  });

  it("no lying body grows along one side alone when the pulled side cannot follow", () => {
    const openGrid = canonicalizeShape({ ...makeShapeFromAsset(skadisOpenGridAsset, { x: 0, z: 0, elevation: 0 }), id: "og" });
    const own = (shape: WorkplaneShape) => [shape.width!, shape.depth!, shape.height];
    for (const base of [openGrid, canonicalizeShape({ ...openGrid, width: 56, height: 224 }), make("gridfinity"), make("brick")]) {
      for (const turn of [{ rotationX: 90 }, { rotationZ: 90 }] as Partial<WorkplaneShape>[]) {
        const shape = canonicalizeShape({ ...base, ...turn });
        const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
        for (const [handle, delta] of [0.1, 0.4].flatMap((share) => [["right-mid", { x: frame.width * share }], ["near-mid", { z: frame.depth * share }]] as const)) {
          const { after, afterFrame } = dragSide(shape, handle, delta, { keep: true });
          const pulled = handle === "right-mid" ? [frame.width, afterFrame.width] : [frame.depth, afterFrame.depth];
          if (Math.abs(pulled[1] - pulled[0]) > 1e-6) continue;
          own(after).forEach((size, index) => expect(size, `${base.kind} ${JSON.stringify(turn)} ${handle}`).toBeCloseTo(own(shape)[index], 4));
        }
      }
    }
  });
});
