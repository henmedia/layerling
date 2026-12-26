import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { resizeSelectionToSizes } from "@/components/WorkplaneViewport";
import { companionItems, transformDragItem } from "@/components/workplane/transformPatches";
import {
  builtDraft, companionHeights, companionsOfLoneResize, heightPatchesKeepingCenter, resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle,
  resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { canonicalizeShape, shapeDepth, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A selection that is scaled as one takes its hidden bodies along: by the same factors, from the same point. The visible
 * ones are sized exactly as without them (GP 35, S6-8).
 */

const box = (id: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...fields } as WorkplaneShape);
type Patch = { id: string; patch: Partial<WorkplaneShape> };

function drag(shapes: WorkplaneShape[], handleKey: string, x: number, z: number, y = 0) {
  const ids = shapes.map((shape) => shape.id);
  const frame = selectionFrameForShapes(shapes, ids)!;
  const visible = shapes.filter((shape) => !shape.hidden);
  const signs = resizeSignsForHandle(handleKey);
  const start = new THREE.Vector3();
  const transform = {
    startShape: visible[0], items: visible.map(transformDragItem), companions: companionItems(shapes, ids), selectionFrame: frame, handleKey,
    scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs), scaleStartPoint: start,
  } as unknown as TransformDragState;
  const point = start.clone().addScaledVector(frame.xAxis, x).addScaledVector(frame.yAxis, y).addScaledVector(frame.zAxis, z);
  return { frame, transform, point, without: { ...transform, companions: [] } };
}
const lone = (shapes: WorkplaneShape[], handleKey: string, x: number, z: number, shift = false, alt = false) => {
  const { transform, point } = drag(shapes, handleKey, x, z);
  const patch = resizeShapeFromFrameHandle(transform, point, handleKey, shift, alt, 1, 1000);
  return [{ id: transform.startShape.id, patch }, ...companionsOfLoneResize(transform, patch)];
};
const after = (shapes: WorkplaneShape[], patches: Patch[]) => shapes.map((shape) => builtDraft(shape, patches.find((entry) => entry.id === shape.id)?.patch ?? {}));
const size = (shape: WorkplaneShape) => [shapeWidth(shape), shape.height, shapeDepth(shape)];
const near = (got: number[], want: number[]) => want.forEach((value, index) => expect(got[index], JSON.stringify([got, want])).toBeCloseTo(value, 3));

const a = box("a");
const b = box("b", { x: 30, z: 10 });
const hidden = box("hidden", { x: 55, z: -20, elevation: 20, width: 4, height: 6, depth: 8, hidden: true });

describe("a selection scaled as one takes its hidden bodies along", () => {
  it("at a side handle of several visible bodies", () => {
    // From -5 to 35, pulled 40 further: twice as wide from the left side.
    const { transform, point, without } = drag([a, b, hidden], "right", 40, 0);
    const patches = resizeSelectionFromHandle(transform, point, "right", false, false, 1, 1000);
    expect(patches.slice(0, 2)).toEqual(resizeSelectionFromHandle(without, point, "right", false, false, 1, 1000));
    const now = after([a, b, hidden], patches)[2];
    near(size(now), [8, 6, 8]);
    near(shapeCenter(now).toArray(), [115, 23, -20]);
  });

  it("with Shift at a corner in all three directions, however large the hidden one is", () => {
    const big = { ...hidden, width: 700 };
    const { transform, point } = drag([a, b, big], "near-right", 40, 20);
    const patches = resizeSelectionFromHandle(transform, point, "near-right", true, false, 1, 260);
    const now = after([a, b, big], patches);
    const factor = shapeWidth(now[0]) / 10;
    expect(factor).toBeGreaterThan(1.5);
    near(size(now[2]), [700 * factor, 6 * factor, 8 * factor]);
    expect(now[2].elevation).toBeCloseTo(20 * factor, 3);
  });

  it("at a handle of one visible body, also past its other side and round its middle", () => {
    for (const [x, alt, width, middle, center] of [[10, false, 20, 5, 115], [-30, false, 20, -15, -125], [5, true, 20, 0, 110]] as const) {
      const [first, , ] = after([a], lone([a, hidden], "right", x, 0, false, alt));
      near([shapeWidth(first), first.x], [width, middle]);
      const now = after([a, hidden], lone([a, hidden], "right", x, 0, false, alt))[1];
      near(size(now), [8, 6, 8]);
      near(shapeCenter(now).toArray(), [center, 23, -20]);
    }
    const all = after([a, hidden], lone([a, hidden], "near-right", 10, 10, true))[1];
    near(size(all), [8, 12, 16]);
    expect(all.elevation).toBeCloseTo(40, 3);
  });

  it("by what one visible body made of the pull, turned or leaning as it stands", () => {
    // A cylinder stays round: pulled at its side it grows both ways.
    const round = box("round", { kind: "cylinder" });
    near(size(after([round, hidden], lone([round, hidden], "right", 10, 0))[1]), [8, 6, 16]);
    for (const turn of [{ rotation: 30 }, { rotation: 30, rotationX: 25 }]) {
      const body = box("body", { ...turn, elevation: 12 });
      const beside = box("beside", { ...turn, x: 40, z: 13, elevation: 5, height: 6, hidden: true });
      const { frame } = drag([body], "right", 10, 0);
      const now = after([body, beside], lone([body, beside], "right", 10, 0));
      // Twice as wide along its own width from its left side, and the space to the hidden one with it.
      const left = frame.center.clone().addScaledVector(frame.xAxis, -5);
      const from = shapeCenter(beside).sub(left);
      const want = left.add(from.clone().addScaledVector(frame.xAxis, from.dot(frame.xAxis)));
      near(size(now[1]), [20, 6, 10]);
      near(shapeCenter(now[1]).toArray(), want.toArray());
    }
    const square = after([box("body", { rotation: 90 }), hidden], lone([box("body", { rotation: 90 }), hidden], "right", 10, 0))[1];
    near(size(square), [4, 6, 16]);
  });

  it("at the height handle, with the proportions kept, and round the middle", () => {
    const visible = [a, b].map(transformDragItem);
    const companions = companionItems([hidden], ["hidden"]);
    const frame = selectionFrameForShapes([a, b, hidden], ["a", "b", "hidden"])!;
    const kept = resizeKeepingProportionsFromHeight(visible, frame, 20, false, 1000, 1000, companions)!;
    expect(kept.slice(0, 2)).toEqual(resizeKeepingProportionsFromHeight(visible, frame, 20, false, 1000, 1000));
    const now = after([a, b, hidden], kept)[2];
    near(size(now), [8, 12, 16]);
    // From the middle of the plate side of the frame, x 15 and z 5.
    near(shapeCenter(now).toArray(), [95, 46, -45]);
    // A hidden body that keeps its height does not take the way from the visible ones.
    const text = box("text", { kind: "text", text: "Ab", hidden: true });
    expect(resizeKeepingProportionsFromHeight(visible, frame, 20, false, 1000, 1000, companionItems([text], ["text"]))).toHaveLength(3);

    const taller = [...visible, ...companions].map((item) => ({ id: item.id, patch: resizeShapeAlongFrameNormal(item.startShape, frame, 20, false) }));
    const centred = after([a, b, hidden], heightPatchesKeepingCenter([...visible, ...companions], frame, taller));
    near([centred[0].elevation!, centred[2].elevation!, centred[2].height], [-5, 35, 12]);
  });

  it("at the height handle alone, pulled at the top or at the bottom", () => {
    const { transform } = drag([a, b, hidden], "top-height", 0, 0);
    for (const [fromBottom, middle] of [[false, 46], [true, 36]] as const) {
      const now = after([hidden], companionHeights(transform, 20, fromBottom))[0];
      near(size(now), [4, 12, 8]);
      near(shapeCenter(now).toArray(), [55, middle, -20]);
      expect(now.hidden).toBe(true);
    }
  });

  it("with a typed size, for one visible body as for several", () => {
    const companions = companionItems([hidden], ["hidden"]);
    for (const [shapes, width, center] of [[[a, b], 80, 115], [[a], 20, 115]] as const) {
      const frame = selectionFrameForShapes([...shapes, hidden], [...shapes.map((shape) => shape.id), "hidden"])!;
      const items = shapes.map(transformDragItem);
      const patches = resizeSelectionToSizes(frame, items, { width }, { x: 1, z: 0 }, 1000, 1, 0, companions);
      expect(patches.slice(0, items.length)).toEqual(resizeSelectionToSizes(frame, items, { width }, { x: 1, z: 0 }, 1000, 1, 0));
      const now = after([hidden], patches)[0];
      near(size(now), [8, 6, 8]);
      near(shapeCenter(now).toArray(), [center, 23, -20]);
    }
  });

  it("is wired into the height handle, one body's handle and the typed size", () => {
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const part = (from: string, to: string) => viewport.slice(viewport.indexOf(from), viewport.indexOf(to, viewport.indexOf(from)));
    const update = part("const updateTransform = useCallback(", 'if (transform.kind === "lift")');
    expect(update).toContain("transform.companions,");
    expect(update).toContain("heightPatchesKeepingCenter(movingItems(transform), ");
    expect(update).toContain("companionHeights(transform, nextFrameHeight, resizingFromBottom)");
    expect(part("const updateTransform = useCallback(", "const suppressLiftEditAfterDrag")).toContain("companionsOfLoneResize(transform, next, placementWorkplaneRef.current, ");
    expect(part("const applyTypedSelectionSize = useCallback(", "const commitDimensionEdit")).toContain("companionItems(shapesRef.current, ids)");
  });
});
