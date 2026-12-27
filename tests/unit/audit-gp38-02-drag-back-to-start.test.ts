import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import * as THREE from "three";
import { companionItems, transformDragItem } from "@/components/workplane/transformPatches";
import {
  companionsOfLoneResize,
  patchesFromDragStart,
  resizeAnchorPointForFrame,
  resizeKeepingProportionsFromHeight,
  resizeSelectionFromHandle,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

const make = (kind: WorkplaneShape["kind"], id: string, fields: Partial<WorkplaneShape>) =>
  canonicalizeShape({ ...makeShapeFromAsset(shapeDefaultsAsset(kind)!), id, x: 0, z: 0, elevation: 0, ...fields } as WorkplaneShape);

type Move = { by: number; shift?: boolean; keep?: boolean };

/** Drags as the 3D view does: each move is worked out from the start and laid onto the shapes as they are by then. */
function drag(start: WorkplaneShape[], handleKey: string, moves: Move[]) {
  const ids = start.map((shape) => shape.id);
  const items = start.filter((shape) => !shape.hidden).map(transformDragItem);
  const frame = selectionFrameForShapes(items.map((item) => item.startShape), items.map((item) => item.id))!;
  const signs = resizeSignsForHandle(handleKey);
  const transform = {
    startShape: items[0].startShape,
    items,
    companions: companionItems(start, ids),
    selectionFrame: frame,
    handleKey,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
    scaleStartPoint: new THREE.Vector3(),
  } as unknown as TransformDragState;
  let shapes = start;
  for (const { by, shift = false, keep = false } of moves) {
    let patches: { id: string; patch: Partial<WorkplaneShape> }[];
    if (handleKey === "top-height") {
      patches = resizeKeepingProportionsFromHeight(items, frame, frame.height * by, false, 2000, 2000, transform.companions)!;
    } else {
      const to = new THREE.Vector3(signs.x * frame.width * (by - 1), 0, signs.z * frame.depth * (by - 1));
      if (items.length === 1) {
        const patch = resizeShapeFromFrameHandle(transform, to, handleKey, shift || keep, false, 0, 2000, [], keep);
        patches = [{ id: items[0].id, patch }, ...companionsOfLoneResize(transform, patch, undefined, shift || keep)];
      } else {
        patches = resizeSelectionFromHandle(transform, to, handleKey, shift || keep, false, 0, 2000, [], keep);
      }
    }
    patches = patchesFromDragStart(transform, patches);
    shapes = shapes.map((shape) => {
      const own = patches.find((entry) => entry.id === shape.id);
      return own ? canonicalizeShape({ ...shape, ...own.patch } as WorkplaneShape) : shape;
    });
  }
  return shapes;
}

const measures = (shape: WorkplaneShape) => Object.fromEntries(Object.entries(shape).filter(([, value]) => typeof value === "number").map(([key, value]) => [key, Math.round((value as number) * 1000) / 1000]));

describe("Audit gp38-02: what a size handle did on the way does not stay", () => {
  const box = make("box", "a", { width: 20, depth: 14, height: 10 });
  const sheet = make("corrugatedSheet", "a", { width: 60, depth: 40, height: 3, corrugatedThickness: 0.8, corrugatedPitch: 7.5 });
  const second = make("profileBar", "b", { width: 24, depth: 50, height: 20, profileBarWeb: 3, size: 50, x: 80 });
  const scenes: [string, WorkplaneShape[]][] = [
    ["one box", [box]],
    ["one corrugated sheet", [sheet]],
    ["two bodies", [box, second]],
    ["a hidden body beside a visible one", [box, { ...second, hidden: true }]],
  ];

  it.each(scenes)("%s is back at its sizes when a drag in proportion ends where it began", (_label, start) => {
    for (const [handleKey, move] of [["near-right", { shift: true }], ["right", { keep: true }], ["top-height", { keep: true }]] as const) {
      const back = drag(start, handleKey, [{ by: 2, ...move }, { by: 1.4, ...move }, { by: 1, ...move }]);
      expect(back.map(measures), handleKey).toEqual(start.map(measures));
    }
  });

  it.each(scenes)("%s is only pulled across once Shift is let go", (_label, start) => {
    const after = drag(start, "near-right", [{ by: 2, shift: true }, { by: 1.5 }]);
    expect(after.map(measures)).toEqual(drag(start, "near-right", [{ by: 1.5 }]).map(measures));
    expect(after[0].height).toBeCloseTo(start[0].height, 3);
    expect(after[0].width).toBeCloseTo(drag(start, "near-right", [{ by: 1.5 }])[0].width!, 3);
  });

  it("is what the viewport gives the shapes at every size handle, one body, several and hidden ones", () => {
    const viewport = readFileSync(new URL("../../apps/web/src/components/WorkplaneViewport.tsx", import.meta.url), "utf8");
    expect(viewport.match(/patchesFromDragStart\(transform, /g)).toHaveLength(4);
  });

  it("leaves a move that changes everything as it is", () => {
    const patches = [{ id: "a", patch: { width: 40, height: 20 } }];
    const transform = { items: [transformDragItem(box)], companions: [] };
    expect(patchesFromDragStart(transform, patches)).toEqual(patches);
    expect(patchesFromDragStart(transform, [{ id: "a", patch: { width: 30 } }])).toEqual([{ id: "a", patch: { height: 10, width: 30 } }]);
  });
});
