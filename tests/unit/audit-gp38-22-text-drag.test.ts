import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import { patchesFromDragStart, resizeAnchorPointForFrame, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { transformDragItem } from "@/components/workplane/transformPatches";
import { cleanShapePatch } from "@/lib/editorBooleans";
import { textShrinkPatch } from "@/lib/nameTag";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Browser check of 27.12.2026: a straight text made smaller by its handle took its box round the letters or left it
 * loose, by whether the pointer moved once more at the same place, and dragged back to the start it stayed small.
 */
const text = (fields: Partial<WorkplaneShape> = {}) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset("text")!), id: "t", text: "Abc", width: 86, depth: 28, height: 10, x: 3, z: -7, elevation: 0, ...fields } as WorkplaneShape);

type Move = { x: number; z: number; shift?: boolean; alt?: boolean };

function drag(start: WorkplaneShape, handleKey: string, moves: Move[]) {
  const items = [transformDragItem(start)];
  const frame = selectionFrameForShapes([start], [start.id])!;
  const signs = resizeSignsForHandle(handleKey);
  const transform = { startShape: start, items, companions: [], selectionFrame: frame, handleKey, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs), scaleStartPoint: new THREE.Vector3() } as unknown as TransformDragState;
  let shape = start;
  for (const { x, z, shift = false, alt = false } of moves) {
    const to = frame.xAxis.clone().multiplyScalar(signs.x * frame.width * (x - 1)).addScaledVector(frame.zAxis, signs.z * frame.depth * (z - 1));
    const next = resizeShapeFromFrameHandle(transform, to, handleKey, shift, alt, 0, 2000, [], false);
    const { patch } = patchesFromDragStart(transform, [{ id: start.id, patch: next }])[0];
    // As the editor lays it on (shapeWithInspectorPatch).
    const cleaned = cleanShapePatch(patch);
    expect(cleaned).not.toHaveProperty("textBoxDone");
    shape = canonicalizeShape({ ...shape, ...(patch.textBoxDone ? cleaned : textShrinkPatch(shape, cleaned)) } as WorkplaneShape);
  }
  return shape;
}

/** The corner across from the dragged one, in the plan. */
function heldCorner(shape: WorkplaneShape, handleKey: string) {
  const signs = resizeSignsForHandle(handleKey);
  const turn = THREE.MathUtils.degToRad(shape.rotation ?? 0);
  const [x, z] = [(-signs.x * shape.width) / 2, (-signs.z * shape.depth) / 2];
  return [shape.x + x * Math.cos(turn) + z * Math.sin(turn), shape.z - x * Math.sin(turn) + z * Math.cos(turn)];
}

const measures = (shape: WorkplaneShape) => [shape.width, shape.depth, shape.height, shape.x, shape.z];
const CORNERS = ["near-right", "far-left"];

describe("a text dragged smaller at its handle", () => {
  beforeAll(() => loadTextFonts());

  it.each([0, 30, -115])("is the same at the same place of the pointer, whatever way it came (turned by %d degrees)", (rotation) => {
    for (const handle of CORNERS) {
      const start = text({ rotation });
      const once = drag(start, handle, [{ x: 0.8, z: 0.5 }]);
      const twice = drag(start, handle, [{ x: 0.8, z: 0.5 }, { x: 0.8, z: 0.5 }]);
      const roundabout = drag(start, handle, [{ x: 1.3, z: 0.4 }, { x: 0.4, z: 0.9 }, { x: 0.75, z: 0.45 }, { x: 0.8, z: 0.5 }]);
      expect(once.width).toBeLessThan(start.width * 0.8 - 1);
      measures(twice).forEach((value, index) => expect(value).toBeCloseTo(measures(once)[index], 4));
      measures(roundabout).forEach((value, index) => expect(value).toBeCloseTo(measures(once)[index], 4));
      heldCorner(once, handle).forEach((value, index) => expect(value).toBeCloseTo(heldCorner(start, handle)[index], 3));
    }
  });

  it("is what it was once the pointer is back at the start, to the last digit", () => {
    for (const handle of CORNERS) for (const shift of [false, true]) {
      const start = text({ rotation: 30 });
      const back = drag(start, handle, [{ x: 0.6, z: 0.5, shift }, { x: 1.2, z: 1.1, shift }, { x: 1, z: 1 }]);
      expect(measures(back)).toEqual(measures(start));
    }
  });

  it("stays about its middle with Alt, and a text made larger keeps its loose box", () => {
    const start = text();
    const small = drag(start, "near-right", [{ x: 0.7, z: 0.5, alt: true }]);
    expect([small.x, small.z]).toEqual([start.x, start.z]);
    const large = drag(start, "near-right", [{ x: 0.5, z: 0.5 }, { x: 1.5, z: 1.2 }]);
    expect(large.width).toBeCloseTo(129, 2);
    expect(large.depth).toBeCloseTo(33.6, 2);
  });
});
