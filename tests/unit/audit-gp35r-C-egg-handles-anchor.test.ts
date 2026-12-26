import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import {
  resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragItem, type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { eggSize, type EggParts } from "@/lib/eggPlan";
import { quaternionForShape } from "@/lib/geometryRotation";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { worldBoxOfShapes } from "@/lib/scaleByPercent";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const made = (kind: "egg" | "box", over: Partial<WorkplaneShape>) => canonicalizeShape({
  ...makeShapeFromAsset(shapeDefaultsAsset(kind)!, { x: 0, z: 0, elevation: 0 }), id: kind, ...over,
} as WorkplaneShape);
/** Its lower half with the neck is the taller one: the box does not grow by the drag's factor. */
const egg = (eggParts: EggParts, over: Partial<WorkplaneShape> = {}) => made("egg", { eggParts, eggWidest: 0.55, eggNeck: 8, ...over });
const itemOf = (shape: WorkplaneShape): TransformDragItem => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) });
const ratio = (shape: WorkplaneShape) => eggSize(shape).height / eggSize(shape).width;
/** From where to where a body turned by quarter turns reaches along an axis. */
function span(shape: WorkplaneShape, axis: THREE.Vector3) {
  const { min, max } = worldBoxOfShapes([shape]);
  const [a, b] = [min.dot(axis), max.dot(axis)];
  return [Math.min(a, b), Math.max(a, b)];
}

describe("Audit gp35r-C: the side of an egg's halves that stays does stay", () => {
  it.each(["slip", "click", "screw", "broken"] as EggParts[])("lying on their side, by the side and corner handles with the proportions kept (%s)", (eggParts) => {
    for (const turn of [{ rotationX: 90 }, { rotationZ: 90 }, { rotationX: 90, rotation: 90 }]) for (const key of ["near-right", "right", "near", "far-left"]) for (const by of [30, -12]) {
      const shape = egg(eggParts, { elevation: 40, ...turn });
      const frame = selectionFrameForShapes([shape], [shape.id], horizontalPlacementWorkplane())!;
      expect(frame.lying).toBeTruthy();
      const signs = resizeSignsForHandle(key);
      const reach = (x: number, z: number) => frame.center.clone().addScaledVector(frame.xAxis, signs.x * x).addScaledVector(frame.zAxis, signs.z * z);
      const transform = {
        startShape: shape, items: [itemOf(shape)], selectionFrame: frame, scaleSigns: signs,
        scaleStartPoint: reach(frame.width / 2, frame.depth / 2), scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      } as unknown as TransformDragState;
      const corner = Boolean(signs.x && signs.z);
      const next = canonicalizeShape({
        ...shape, ...resizeShapeFromFrameHandle(transform, reach(frame.width / 2 + by, frame.depth / 2 + by), key, corner, false, 0, 1000, [], true),
      } as WorkplaneShape);
      const label = `${JSON.stringify(turn)} ${key} ${by}`;
      expect(ratio(next), label).toBeCloseTo(ratio(shape), 4);
      for (const [axis, sign] of [[frame.xAxis, signs.x], [frame.zAxis, signs.z]] as const) {
        const [before, after] = [span(shape, axis), span(next, axis)];
        if (sign) expect(after[sign > 0 ? 0 : 1], label).toBeCloseTo(before[sign > 0 ? 0 : 1], 2);
        // A side handle's own side follows the pointer.
        if (sign && !corner) expect(after[1] - after[0] - before[1] + before[0], label).toBeCloseTo(by, 2);
      }
      expect(span(next, frame.yAxis)[0], label).toBeCloseTo(span(shape, frame.yAxis)[0], 2);
    }
  });

  it.each(["slip", "click", "screw"] as EggParts[])("among other bodies, by the height arrow at the top, at the bottom and past the other face (%s)", (eggParts) => {
    for (const turn of [{}, { rotationX: 180 }]) for (const fromBottom of [false, true]) for (const factor of [2, 0.8, -1.5]) {
      const shape = egg(eggParts, { x: 60, ...turn });
      const shapes = [shape, made("box", { x: -60, width: 10, depth: 10, height: 10, size: 10 })];
      const frame = selectionFrameForShapes(shapes, shapes.map(({ id }) => id))!;
      const patches = resizeKeepingProportionsFromHeight(shapes.map(itemOf), frame, frame.height * factor, fromBottom, 1000, 1000)!;
      const next = canonicalizeShape({ ...shape, ...patches.find(({ id }) => id === shape.id)!.patch } as WorkplaneShape);
      const [before, after] = [worldBoxOfShapes([shape]), worldBoxOfShapes([next])];
      const label = `${JSON.stringify(turn)} ${fromBottom} ${factor}`;
      expect(ratio(next), label).toBeCloseTo(ratio(shape), 4);
      // The egg is the tallest: the face that stays is its own, and past it the egg stands on the other side of it.
      const stays = fromBottom ? before.max.y : before.min.y;
      expect(fromBottom === factor > 0 ? after.max.y : after.min.y, label).toBeCloseTo(stays, 2);
    }
  });
});
