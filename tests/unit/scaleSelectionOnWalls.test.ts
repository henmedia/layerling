import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { resizeSelectionToSizes } from "@/components/WorkplaneViewport";
import { companionItems, transformDragItem } from "@/components/workplane/transformPatches";
import {
  builtDraft, companionsOfLoneResize, resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle, resizeShapeFromFrameHandle, resizeSignsForHandle, selectionHeightAnchor, type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { measuredShapesExtent, shapeCenter } from "@/components/workplane/ViewportOverlays";
import type { PlacementWorkplane } from "@/lib/placementWorkplaneFrame";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Several bodies scaled on a workplane that is not the plate: on a wall a pull down made them reach out of it instead,
 * and with Shift they grew into it; on a workplane turned on a level face width and depth changed places.
 */

const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
/** Workplanes by their x axis and normal, none of them at the origin. */
const plane = (xAxis: THREE.Vector3, normal: THREE.Vector3): PlacementWorkplane => ({ origin: v(3, 40, -7), normal, xAxis, zAxis: xAxis.clone().cross(normal) } as unknown as PlacementWorkplane);
const SQUARE = {
  "front wall": plane(v(1, 0, 0), v(0, 0, 1)),
  "back wall": plane(v(-1, 0, 0), v(0, 0, -1)),
  "right wall": plane(v(0, 0, -1), v(1, 0, 0)),
  "left wall": plane(v(0, 0, 1), v(-1, 0, 0)),
  "front wall, turned on it": plane(v(0, 1, 0), v(0, 0, 1)),
  underside: plane(v(1, 0, 0), v(0, -1, 0)),
  "level, turned a quarter": plane(v(0, 0, 1), v(0, 1, 0)),
  "level, turned half": plane(v(-1, 0, 0), v(0, 1, 0)),
};
const SLANTED = {
  "slope": plane(v(1, 0, 0), v(0, Math.SQRT1_2, Math.SQRT1_2)),
  "overhang": plane(v(0, 0, 1), v(-Math.SQRT1_2, -Math.SQRT1_2, 0)),
  "level, turned 30°": plane(v(Math.cos(Math.PI / 6), 0, -0.5), v(0, 1, 0)),
};

type Block = { at: [number, number, number]; size: [number, number, number]; hidden?: boolean };
/** Side by side, one of them standing off the workplane. */
const BLOCKS: Block[] = [
  { at: [-10, 5, 4], size: [20, 10, 12] },
  { at: [15, 9, -3], size: [10, 6, 8] },
  { at: [30, 3, 12], size: [4, 6, 10], hidden: true },
];
const turnOf = (on: PlacementWorkplane) => new THREE.Matrix4().makeBasis(v(on.xAxis.x, on.xAxis.y, on.xAxis.z), v(on.normal.x, on.normal.y, on.normal.z), v(on.zAxis.x, on.zAxis.y, on.zAxis.z));
/** The blocks as bodies that are not turned, standing on a square workplane as they would on the plate. */
function standing(on: PlacementWorkplane, fields: Partial<WorkplaneShape> = {}) {
  const turn = turnOf(on);
  return BLOCKS.map((block, index) => {
    const center = v(...block.at).applyMatrix4(turn).add(v(on.origin.x, on.origin.y, on.origin.z));
    const size = v(...block.size).applyMatrix4(turn);
    return canonicalizeShape({ id: `b${index}`, name: "b", kind: "box", color: "#d41721", x: center.x, z: center.z, elevation: center.y - Math.abs(size.y) / 2, size: 1, width: Math.abs(size.x), height: Math.abs(size.y), depth: Math.abs(size.z), rotation: 0, hidden: block.hidden, ...fields } as WorkplaneShape);
  });
}
/** Where the bodies stand and how large they are, in the workplane's own directions. */
function seenFrom(on: PlacementWorkplane, shapes: WorkplaneShape[]) {
  const back = turnOf(on).invert();
  return shapes.map((shape) => {
    const center = shapeCenter(shape).sub(v(on.origin.x, on.origin.y, on.origin.z)).applyMatrix4(back);
    const size = v(shapeWidth(shape), shape.height, shapeDepth(shape)).applyMatrix4(back);
    return [center.x, center.y, center.z, Math.abs(size.x), Math.abs(size.y), Math.abs(size.z)];
  });
}
const PLATE = plane(v(1, 0, 0), v(0, 1, 0));
const near = (got: number[][], want: number[][]) => want.forEach((row, index) => row.forEach((value, at) => expect(got[index][at], JSON.stringify({ got, want })).toBeCloseTo(value, 2)));

type Patches = { id: string; patch: Partial<WorkplaneShape> }[];
type Scale = (shapes: WorkplaneShape[], on: PlacementWorkplane) => Patches;
const ids = (shapes: WorkplaneShape[]) => shapes.map((shape) => shape.id);
const done = (shapes: WorkplaneShape[], patches: Patches) => shapes.map((shape) => builtDraft(shape, patches.find((entry) => entry.id === shape.id)?.patch ?? {}));
const pull = (handleKey: string, x: number, z: number, shift = false, alt = false, keepOnSides = false): Scale => (shapes, on) => {
  const frame = selectionFrameForShapes(shapes, ids(shapes), on)!;
  const signs = resizeSignsForHandle(handleKey);
  const start = v(0, 0, 0);
  const transform = {
    items: shapes.filter((shape) => !shape.hidden).map(transformDragItem), companions: companionItems(shapes, ids(shapes)), selectionFrame: frame,
    scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
  } as unknown as TransformDragState;
  return resizeSelectionFromHandle(transform, start.clone().addScaledVector(frame.xAxis, x).addScaledVector(frame.zAxis, z), handleKey, shift, alt, 0, 1000, [], keepOnSides);
};
const heightArrow = (factor: number, fromBottom = false): Scale => (shapes, on) => {
  const frame = selectionFrameForShapes(shapes, ids(shapes), on)!;
  return resizeKeepingProportionsFromHeight(shapes.filter((shape) => !shape.hidden).map(transformDragItem), frame, frame.height * factor, fromBottom, 1000, 1000, companionItems(shapes, ids(shapes)))!;
};
const typed = (sizes: { width?: number; depth?: number }, uniform: number, from: "low" | "middle" | "high"): Scale => (shapes, on) => {
  const frame = selectionFrameForShapes(shapes, ids(shapes), on)!;
  return resizeSelectionToSizes(frame, shapes.filter((shape) => !shape.hidden).map(transformDragItem), sizes, { x: 1, z: -1 }, 1000, uniform, selectionHeightAnchor(frame, from), companionItems(shapes, ids(shapes)));
};
const SCALES: Record<string, Scale> = {
  "near side": pull("near", 0, 10),
  "far side": pull("far", 0, -7),
  "right side": pull("right", 12, 0),
  "left side past the other": pull("left", 70, 0),
  "side with Alt": pull("near", 0, 5, false, true),
  "side with the proportions kept": pull("right", 20, 0, false, false, true),
  corner: pull("near-right", 12, 9),
  "corner with Shift": pull("near-right", 40, 20, true),
  "corner with Shift and Alt": pull("far-left", -20, -10, true, true),
  "corner with Shift, smaller": pull("near-right", -15, -8, true),
  "height arrow with the proportions kept": heightArrow(2),
  "height arrow at the far side": heightArrow(1.5, true),
  "typed width": typed({ width: 80 }, 1, "low"),
  "typed width and depth, taller": typed({ width: 80, depth: 30 }, 2, "low"),
  "typed round the middle": typed({ width: 80, depth: 30 }, 2, "middle"),
  "typed from the far side": typed({ width: 80, depth: 30 }, 2, "high"),
};

describe("several bodies scaled on a workplane that is not the plate", () => {
  for (const [scaleName, scale] of Object.entries(SCALES)) {
    it(`grow there as on the plate: ${scaleName}`, () => {
      const flat = standing(PLATE);
      const want = seenFrom(PLATE, done(flat, scale(flat, PLATE)));
      for (const [name, on] of Object.entries(SQUARE)) {
        const shapes = standing(on);
        near(seenFrom(on, shapes), seenFrom(PLATE, flat));
        try {
          near(seenFrom(on, done(shapes, scale(shapes, on))), want);
        } catch (error) {
          throw new Error(`${name}: ${(error as Error).message}`);
        }
      }
    });
  }

  it("reach down a front wall when their lower side is pulled down, and stand no further out", () => {
    const front = SQUARE["front wall"];
    const pair = [-15, 15].map((x, index) => canonicalizeShape({ id: `p${index}`, name: "p", kind: "box", color: "#d41721", x, z: 0, elevation: 10, size: 10, width: 10, height: 10, depth: 10, rotation: 0 } as WorkplaneShape));
    for (const shape of done(pair, pull("near", 0, 10)(pair, front))) expect([shape.elevation, shape.height, shape.z, shapeDepth(shape), shapeWidth(shape)].map((value) => Math.round(value! * 1000) / 1000)).toEqual([0, 20, 0, 10, 10]);
  });

  it("leave a text over them at its height where it keeps its own, as on the plate", () => {
    const level = (["level, turned a quarter", "level, turned half", "underside"] as const).map((name) => SQUARE[name]);
    const heights = [PLATE, ...level].map((on) => {
      const side = Math.sign(on.normal.y);
      const [block] = standing(on);
      const text = canonicalizeShape({ id: "text", name: "t", kind: "text", text: "Ab", color: "#d41721", x: block.x, z: block.z, elevation: on.origin.y + (side > 0 ? 10 : -14), size: 30, width: 30, depth: 14, height: 4, rotation: 0 } as WorkplaneShape);
      const [, now] = done([block, text], pull("right", 20, 0, false, false, true)([block, text], on));
      expect(now.height).toBe(4);
      return side > 0 ? now.elevation! - on.origin.y : on.origin.y - now.elevation! - now.height;
    });
    heights.forEach((height) => expect(height).toBeCloseTo(10, 3));
  });

  it("stay on it whatever they are and however they are turned", () => {
    const bodies = [
      { kind: "cylinder", width: 16, depth: 16, height: 30 },
      { kind: "cylinder", width: 16, depth: 16, height: 30, rotationX: 90 },
      { kind: "cylinder", width: 16, depth: 16, height: 30, rotationZ: 90 },
      { kind: "box", width: 12, depth: 20, height: 9, rotation: 25, rotationX: 40 },
      { kind: "text", text: "Ab", width: 30, depth: 14, height: 4, rotationX: 90 },
      { kind: "egg", width: 20, depth: 20, height: 28 },
      { kind: "sphere", width: 18, depth: 18, height: 18 },
    ];
    for (const [name, on] of Object.entries({ ...SQUARE, ...SLANTED })) {
      const normal = v(on.normal.x, on.normal.y, on.normal.z).normalize();
      const foot = (shape: WorkplaneShape) => measuredShapesExtent([shape], normal, normal, normal, v(on.origin.x, on.origin.y, on.origin.z)).min.x;
      // Each put down on the workplane, 40 mm from the last.
      const shapes = bodies.map((fields, index) => {
        const shape = canonicalizeShape({ id: `s${index}`, name: "s", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, rotation: 0, ...fields } as WorkplaneShape);
        const target = v(on.origin.x, on.origin.y, on.origin.z).addScaledVector(v(on.xAxis.x, on.xAxis.y, on.xAxis.z), index * 40);
        const placed = { ...shape, x: target.x, z: target.z, elevation: target.y };
        const lift = -foot(placed);
        return { ...placed, x: placed.x + normal.x * lift, z: placed.z + normal.z * lift, elevation: placed.elevation + normal.y * lift };
      });
      for (const [scaleName, scale] of Object.entries(SCALES)) {
        if (/far side|middle|Alt$/.test(scaleName) && scaleName !== "far side" && scaleName !== "side with Alt") continue;
        // The height arrow grows no selection with a text in it all round.
        const patches = scale(shapes, on);
        if (scaleName.startsWith("height arrow")) expect(patches).toBeNull();
        else done(shapes, patches).forEach((shape, index) => expect(Math.abs(foot(shape)), `${name}, ${scaleName}, ${bodies[index].kind} ${index}: ${foot(shape)}`).toBeLessThan(0.02));
      }
    }
  });

  it("take a hidden body along with the one visible one", () => {
    for (const on of Object.values(SQUARE)) {
      const run = (shapes: WorkplaneShape[], where: PlacementWorkplane) => {
        const [visible, , hidden] = shapes;
        const both = [visible, hidden];
        const frame = selectionFrameForShapes(both, ids(both), where)!;
        const signs = resizeSignsForHandle("near-right");
        const start = v(0, 0, 0);
        const transform = { startShape: visible, items: [transformDragItem(visible)], companions: companionItems(both, ids(both)), selectionFrame: frame, handleKey: "near-right", scaleSigns: signs, scaleStartPoint: start, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs) } as unknown as TransformDragState;
        const patch = resizeShapeFromFrameHandle(transform, v(0, 0, 0).addScaledVector(frame.xAxis, 10).addScaledVector(frame.zAxis, 18), "near-right", false, false, 0, 1000);
        return { frame, now: done(both, [{ id: visible.id, patch }, ...companionsOfLoneResize(transform, patch, where)]) };
      };
      const { frame, now } = run(standing(on), on);
      // Its handles follow the workplane or its own axes, whichever: the hidden one grows as the visible one did.
      const before = seenFrom(on, [standing(on)[0], standing(on)[2]]);
      const after = seenFrom(on, now);
      expect(frame.ids).toEqual(["b0"]);
      [3, 4, 5].forEach((at) => expect(after[1][at] / before[1][at], JSON.stringify({ before, after })).toBeCloseTo(after[0][at] / before[0][at], 3));
    }
  });
});
