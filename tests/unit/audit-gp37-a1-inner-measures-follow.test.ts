import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { patchFromInspector, resizeSelectionToSizes } from "@/components/WorkplaneViewport";
import { companionItems, transformDragItem } from "@/components/workplane/transformPatches";
import {
  companionsOfLoneResize, companionsOfTypedSize, resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle, resizeShapeFromFrameHandle, resizeSignsForHandle, selectionHeightAnchor,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { corrugatedLayout } from "@/lib/corrugatedSheet";
import { meshForShape } from "@/lib/editorMeshCore";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Thirty-seventh whole-project check, A1: dragged or typed larger with its proportions kept, a body takes the measures it
 * keeps in millimetres along, as Scale by percent does. A corrugated sheet at twice its size had 16 waves instead of 8, and
 * a shaped cylinder with an opening came out 23.85 mm high instead of 20 at half its size.
 */

const make = (kind: string, id: string, fields: Partial<WorkplaneShape>) => canonicalizeShape({
  ...makeShapeFromAsset(shapeDefaultsAsset(kind as WorkplaneShape["kind"])!), id, x: 0, z: 0, elevation: 0, ...fields,
} as WorkplaneShape);
const BODIES: Record<string, () => WorkplaneShape> = {
  "corrugated sheet": () => make("corrugatedSheet", "a", { width: 60, depth: 60, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 7.5 }),
  "profile bar": () => make("profileBar", "a", { width: 20, depth: 60, height: 24, profileBarType: "u", profileBarWeb: 3, profileBarFlange: 2.5, profileBarRadius: 2 }),
  "straight arrow": () => make("arrow", "a", { width: 20, depth: 50, height: 6 }),
  "house roof": () => make("houseRoof", "a", {}),
  "shaped cylinder": () => make("shapedCylinder", "a", { width: 60, depth: 40, height: 40, shapedTop: 10, shapedTopRim: 2 }),
  "shaped cylinder with an opening": () => make("shapedCylinder", "a", { width: 100, depth: 100, height: 40, shapedTop: 25, shapedWall: 12 }),
  "sloped box": () => make("box", "a", { width: 40, depth: 30, height: 20, slopeSide: "right", slopeEnd: 10 }),
};
const INNER = [
  "corrugatedThickness", "corrugatedPitch", "profileBarWeb", "profileBarFlange", "profileBarRadius", "arrowShaft", "arrowHead", "arrowHeadWidth",
  "houseRoofOverhang", "houseRoofEdge", "shapedTop", "shapedBottom", "shapedTopRim", "shapedBottomRim", "shapedWall", "slopeEnd",
] as const;
const measures = (shape: WorkplaneShape) => [shapeWidth(shape), shapeDepth(shape), shape.height, ...INNER.map((key) => (typeof shape[key] === "number" ? (shape[key] as number) : -1))];
const near = (got: number[], want: number[], digits = 3) => want.forEach((value, index) => expect(got[index], JSON.stringify({ got, want })).toBeCloseTo(value, digits));
const lowest = (shape: WorkplaneShape) => meshForShape(shape).vertices.reduce((low, v) => Math.min(low, v[1]), Infinity);
const byPercent = (shape: WorkplaneShape, factor: number) => {
  const result = scaleShapesByPercent([shape], factor * 100, "each", () => 10000);
  if (!result.ok) throw new Error(result.reason);
  return canonicalizeShape({ ...shape, ...result.patches[0].patch } as WorkplaneShape);
};

type Patches = { id: string; patch: Partial<WorkplaneShape> }[];
const applied = (shape: WorkplaneShape, patches: Patches) => canonicalizeShape({ ...shape, ...patches.find((entry) => entry.id === shape.id)!.patch } as WorkplaneShape);
function drag(shapes: WorkplaneShape[], handleKey: string) {
  const ids = shapes.map((shape) => shape.id);
  const frame = selectionFrameForShapes(shapes, ids)!;
  const visible = shapes.filter((shape) => !shape.hidden);
  const signs = resizeSignsForHandle(handleKey);
  const start = new THREE.Vector3();
  const transform = {
    startShape: visible[0], items: visible.map(transformDragItem), companions: companionItems(shapes, ids), selectionFrame: frame, handleKey,
    scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs), scaleStartPoint: start,
  } as unknown as TransformDragState;
  /** The pointer where both dragged sides are `factor` times as long. */
  const to = (factor: number) => start.clone()
    .addScaledVector(frame.xAxis, signs.x * frame.width * (factor - 1))
    .addScaledVector(frame.zAxis, signs.z * frame.depth * (factor - 1));
  return { frame, transform, to };
}
const lone = (shape: WorkplaneShape, handleKey: string, factor: number, shift: boolean, keep: boolean) => {
  const { transform, to } = drag([shape], handleKey);
  return applied(shape, [{ id: shape.id, patch: resizeShapeFromFrameHandle(transform, to(factor), handleKey, shift, false, 0, 2000, [], keep) }]);
};
const several = (shapes: WorkplaneShape[], handleKey: string, factor: number, shift: boolean, keep: boolean, step = 0) => {
  const { transform, to } = drag(shapes, handleKey);
  return resizeSelectionFromHandle(transform, to(factor), handleKey, shift, false, step, 2000, [], keep);
};
const heightHandle = (shapes: WorkplaneShape[], factor: number) => {
  const { frame, transform } = drag(shapes, "near");
  return resizeKeepingProportionsFromHeight(transform.items, frame, frame.height * factor, false, 2000, 2000)!;
};
const typed = (shape: WorkplaneShape, axis: "width" | "depth" | "height", factor: number, keep = true) => {
  const now = axis === "width" ? shapeWidth(shape) : axis === "depth" ? shapeDepth(shape) : shape.height;
  return applied(shape, [{ id: shape.id, patch: patchFromInspector(shape, { [axis]: now * factor }, { resizeAxis: axis }, keep, null) }]);
};
const besides = make("box", "b", { x: 90, z: 10, width: 20, depth: 20, height: 20 });

describe.each(Object.entries(BODIES))("%s with its proportions kept", (_name, body) => {
  const LONE: Record<string, (shape: WorkplaneShape, factor: number) => WorkplaneShape> = {
    "corner with Shift": (shape, factor) => lone(shape, "near-right", factor, true, false),
    "side handle": (shape, factor) => lone(shape, "right", factor, false, true),
    "height handle": (shape, factor) => applied(shape, heightHandle([shape], factor)),
    "typed width": (shape, factor) => typed(shape, "width", factor),
    "typed length": (shape, factor) => typed(shape, "depth", factor),
    "typed height": (shape, factor) => typed(shape, "height", factor),
  };
  it.each(Object.keys(LONE))("grows as with Scale by percent: %s", (way) => {
    for (const factor of [2, 0.5]) {
      for (const turn of [{}, { rotation: 30 }, { rotationX: 90 }, { rotationZ: -90 }]) {
        const start = canonicalizeShape({ ...body(), ...turn } as WorkplaneShape);
        const shape = { ...start, elevation: (start.elevation ?? 0) - lowest(start) };
        const next = LONE[way](shape, factor);
        near(measures(next), measures(byPercent(shape, factor)));
        // A lying body's own handles hold the opposite side, wherever that is; the others leave it on the plate.
        if (!("rotationX" in turn || "rotationZ" in turn)) expect(lowest(next)).toBeCloseTo(0, 1);
      }
    }
  });

  const SEVERAL: Record<string, (shapes: WorkplaneShape[], factor: number) => Patches> = {
    "corner with Shift": (shapes, factor) => several(shapes, "near-right", factor, true, false),
    "side handle": (shapes, factor) => several(shapes, "right", factor, false, true),
    "height handle": heightHandle,
    "typed size": (shapes, factor) => {
      const frame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id))!;
      return resizeSelectionToSizes(frame, shapes.map(transformDragItem), { width: frame.width * factor, depth: frame.depth * factor }, { x: 1, z: 1 }, 2000, factor, selectionHeightAnchor(frame));
    },
  };
  it.each(Object.keys(SEVERAL))("does so among several bodies: %s", (way) => {
    for (const factor of [2, 0.5]) {
      for (const turn of [{}, { rotationX: 90 }]) {
        const start = canonicalizeShape({ ...body(), ...turn } as WorkplaneShape);
        const shape = { ...start, elevation: (start.elevation ?? 0) - lowest(start) };
        const next = applied(shape, SEVERAL[way]([shape, besides], factor));
        near(measures(next), measures(byPercent(shape, factor)));
        expect(lowest(next)).toBeCloseTo(0, 1);
      }
    }
  });
});

describe("the measures inside a body", () => {
  it("keeps the number of waves of a sheet, and the height of a shaped cylinder with an opening at the factor", () => {
    const sheet = BODIES["corrugated sheet"]();
    const count = (shape: WorkplaneShape) => corrugatedLayout({ ...shape, width: shapeWidth(shape) }).count;
    expect([count(sheet), count(lone(sheet, "near-right", 2, true, false))]).toEqual([8, 8]);
    const open = BODIES["shaped cylinder with an opening"]();
    expect(lone(open, "near-right", 0.5, true, false).height).toBeCloseTo(20, 4);
    expect(applied(open, several([open, besides], "near-right", 0.5, true, false)).height).toBeCloseTo(20, 4);
  });

  it("follow where the grid rounds width and depth a little apart", () => {
    const sheet = make("corrugatedSheet", "a", { width: 103, depth: 41, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 10.3 });
    const next = applied(sheet, several([sheet, { ...besides, x: 0, z: 0, width: 10, depth: 10 }], "near-right", 1.5, true, false, 5));
    const factor = shapeWidth(next) / 103;
    expect(factor).toBeGreaterThan(1.3);
    expect(next.corrugatedPitch).toBeCloseTo(10.3 * factor, 3);
    expect(next.corrugatedThickness).toBeCloseTo(0.8 * factor, 3);
    const lying = canonicalizeShape({ ...sheet, rotationX: 90 } as WorkplaneShape);
    const turned = applied(lying, several([lying, { ...besides, x: 0, z: 0, width: 10, depth: 10 }], "near-right", 1.5, true, false, 5));
    expect(turned.corrugatedPitch! / 10.3).toBeCloseTo(shapeWidth(turned) / 103, 3);
  });

  it("follow in a hidden body beside the one that is dragged, and stay where that one grows higher alone", () => {
    const hidden = { ...BODIES["corrugated sheet"](), hidden: true, x: 100 };
    const { transform, to } = drag([besides, hidden], "near-right");
    const along = (patch: Partial<WorkplaneShape>, keep: boolean) => applied(hidden, companionsOfLoneResize(transform, patch, undefined, keep));
    const shifted = along(resizeShapeFromFrameHandle(transform, to(2), "near-right", true, false, 0, 2000), true);
    near([shapeWidth(shifted), shifted.corrugatedPitch!, shifted.corrugatedThickness!], [120, 15, 1.6]);
    const taller = along({ height: 40, elevation: 0 }, false);
    near([shapeWidth(taller), taller.height, taller.corrugatedPitch!, taller.corrugatedThickness!], [60, 6, 7.5, 0.8]);
  });

  it("stay in a hidden body beside a cylinder with an opening, whose own wall changes its height without the proportions", () => {
    const open = BODIES["shaped cylinder with an opening"]();
    const hidden = { ...BODIES["corrugated sheet"](), hidden: true, x: 150 };
    const { transform, to } = drag([open, hidden], "near-right");
    for (const [shift, pitch] of [[false, 7.5], [true, 15]] as const) {
      const patch = resizeShapeFromFrameHandle(transform, to(2), "near-right", shift, false, 0, 2000);
      expect(Math.abs((patch.height ?? open.height) - open.height)).toBeGreaterThan(0.1);
      expect(applied(hidden, companionsOfLoneResize(transform, patch, undefined, shift)).corrugatedPitch).toBeCloseTo(pitch, 3);
    }
    // The same for a typed width.
    for (const [keep, pitch] of [[false, 7.5], [true, 15]] as const) {
      const patch = patchFromInspector(open, { width: 200 }, { resizeAxis: "width" }, keep, null);
      expect(applied(hidden, companionsOfTypedSize(open, patch, transform.companions!, undefined, keep)).corrugatedPitch).toBeCloseTo(pitch, 3);
    }
  });

  it("stay as they are without the proportions kept", () => {
    for (const [name, body] of Object.entries(BODIES)) {
      const shape = body();
      const kept = (next: WorkplaneShape) => near(measures(next).slice(3), measures(shape).slice(3));
      kept(lone(shape, "near-right", 1.5, false, false));
      kept(applied(shape, several([shape, besides], "near-right", 1.5, false, false)));
      if (name !== "sloped box") kept(typed(shape, "width", 1.5, false));
    }
  });

  it("are left alone in a group and a mesh", () => {
    const sheet = { ...BODIES["corrugated sheet"](), groupedShapes: [besides] } as WorkplaneShape;
    const { transform, to } = drag([sheet], "near-right");
    expect(resizeShapeFromFrameHandle(transform, to(2), "near-right", true, false, 0, 2000)).not.toHaveProperty("corrugatedPitch");
  });
});
