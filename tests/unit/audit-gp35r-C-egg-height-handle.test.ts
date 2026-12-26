import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import {
  resizeKeepingProportionsFromHeight,
  type TransformDragItem,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { eggFootprint, eggPlan, eggSize, MIN_EGG_HALVES_HEIGHT, type EggParts } from "@/lib/eggPlan";
import { makeShapeFromAsset, toolbarShapeAssets } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { quaternionForShape } from "@/lib/geometryRotation";
import type { WorkplaneShape } from "@/types/layerling";

function makeEgg(over: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset("egg")!, { x: 0, z: 0, elevation: 0 }),
    id: "egg-1",
    ...over,
  } as WorkplaneShape);
}

function makeBox(id: string, x: number, z: number, size = 20): WorkplaneShape {
  const asset = toolbarShapeAssets.find((entry) => entry.kind === "box")!;
  return canonicalizeShape({
    ...makeShapeFromAsset(asset, { x, z, elevation: 0 }),
    id,
    width: size,
    depth: size,
    height: size,
    size,
  } as WorkplaneShape);
}

function dragHeight(shapes: WorkplaneShape[], nextFrameHeight: number, resizingFromBottom = false, maxHeight = 1000, maxAcross = 1000) {
  const frame = selectionFrameForShapes(shapes, shapes.map((s) => s.id))!;
  const items: TransformDragItem[] = shapes.map((shape) => ({
    id: shape.id,
    startShape: shape,
    startCenter: shapeCenter(shape),
    startQuaternion: quaternionForShape(shape),
  }));
  const patches = resizeKeepingProportionsFromHeight(items, frame, nextFrameHeight, resizingFromBottom, maxHeight, maxAcross);
  expect(patches).not.toBeNull();
  const byId = new Map(patches!.map((entry) => [entry.id, entry.patch]));
  return shapes.map((shape) => canonicalizeShape({ ...shape, ...byId.get(shape.id) } as WorkplaneShape));
}

describe("Audit gp35r-C: split egg height handle with Keep proportions preserves egg proportions", () => {
  it.each(["slip", "click", "screw", "broken"] as EggParts[])(
    "keeps exact eggWidth/eggHeight ratio when dragging %s egg halves by the top height handle",
    (eggParts) => {
      const start = makeEgg({ eggParts, eggGap: eggParts === "slip" ? 0.1 : 0.2 });
      const startOwn = eggSize(start);
      const startRatio = startOwn.height / startOwn.width;

      // Test non-power-of-two heights where 1e-6 rounding previously flipped eggFromSize from depth to width.
      for (const targetH of [40, 50, 60, 70, 80]) {
        const [next] = dragHeight([start], targetH);
        const own = eggSize(next);
        expect(own.height / own.width, `${eggParts} targetH=${targetH}`).toBeCloseTo(startRatio, 5);
        expect(next.height, `${eggParts} targetH=${targetH} tracks handle`).toBeCloseTo(targetH, 3);
        expect({ width: next.width, depth: next.depth, height: next.height }).toEqual(eggFootprint(next));
        expect(next.elevation ?? 0, `${eggParts} targetH=${targetH} bottom anchored`).toBeCloseTo(0, 4);
        if (eggParts !== "broken") expect(next.eggGap).toBe(start.eggGap);
      }
    },
  );

  it("keeps exact egg proportions when neck drives split-egg height, on bottom handle, flip, clamp, lying, and multi-selection", () => {
    const neckTall = makeEgg({ eggParts: "screw", eggWidest: 0.55, eggNeck: 8, eggGap: 0.2, elevation: 5 });
    const startOwn = eggSize(neckTall);
    const startRatio = startOwn.height / startOwn.width;

    // Top handle drag up and down
    for (const targetH of [60, 82, 32]) {
      const [next] = dragHeight([neckTall], targetH);
      const own = eggSize(next);
      expect(own.height / own.width, `top targetH=${targetH}`).toBeCloseTo(startRatio, 5);
      expect(next.height, `top targetH=${targetH} height`).toBeCloseTo(targetH, 3);
      expect(next.elevation ?? 0, `top targetH=${targetH} bottom stays at 5`).toBeCloseTo(5, 3);
      expect(next.eggGap).toBe(0.2);
      const joint = eggPlan(next).joint!;
      expect(joint.outer - joint.gap - joint.depth - joint.bore).toBeGreaterThanOrEqual(1.2 - 1e-6);
    }

    // Bottom handle drag: top face stays anchored at elevation + height.
    const startTop = (neckTall.elevation ?? 0) + neckTall.height;
    const [fromBottom] = dragHeight([neckTall], 60, true);
    expect(eggSize(fromBottom).height / eggSize(fromBottom).width).toBeCloseTo(startRatio, 5);
    expect(fromBottom.height).toBeCloseTo(60, 3);
    expect((fromBottom.elevation ?? 0) + fromBottom.height).toBeCloseTo(startTop, 3);

    // Dragging past opposite face (negative height): flips below anchor while keeping proportions.
    const [flipped] = dragHeight([neckTall], -60, false);
    expect(eggSize(flipped).height / eggSize(flipped).width).toBeCloseTo(startRatio, 5);
    expect(flipped.height).toBeCloseTo(60, 3);
    expect((flipped.elevation ?? 0) + flipped.height).toBeCloseTo(5, 3);

    // Shrinking past minimum halves size clamps proportionally at eggHeight = 30, eggWidth = 22.5.
    const [clamped] = dragHeight([neckTall], 10, false);
    expect(eggSize(clamped).height).toBeCloseTo(MIN_EGG_HALVES_HEIGHT, 4);
    expect(eggSize(clamped).height / eggSize(clamped).width).toBeCloseTo(startRatio, 5);

    // Lying on its side (rotationX = 90 and rotationZ = 90).
    for (const rot of [{ rotationX: 90 }, { rotationZ: 90 }]) {
      const lying = makeEgg({ eggParts: "screw", eggWidest: 0.55, eggNeck: 8, ...rot });
      const startFrame = selectionFrameForShapes([lying], [lying.id])!;
      const [grown] = dragHeight([lying], startFrame.height * 1.5, false);
      expect(eggSize(grown).height / eggSize(grown).width, JSON.stringify(rot)).toBeCloseTo(startRatio, 5);
    }

    // Multi-selection with a companion box dragged by height handle.
    const upright = makeEgg({ id: "egg-s", eggParts: "screw", eggWidest: 0.55, eggNeck: 8, x: -60 });
    const companion = makeBox("box-s", 60, 0, 20);
    const multiFrame = selectionFrameForShapes([upright, companion], [upright.id, companion.id])!;
    const [scaledEgg, scaledBox] = dragHeight([upright, companion], multiFrame.height * 1.5, false);
    expect(eggSize(scaledEgg).height / eggSize(scaledEgg).width).toBeCloseTo(startRatio, 5);
    expect(scaledEgg.elevation ?? 0).toBeCloseTo(0, 3);
    expect(scaledBox.height).toBeCloseTo(30, 3);
  });
});
