import { beforeAll, describe, expect, it } from "vitest";
import * as THREE from "three";
import {
  companionsOfLoneResize,
  patchesFromDragStart,
  resizeAnchorPointForFrame,
  resizeSelectionFromHandle,
  resizeShapeFromFrameHandle,
  resizeSignsForHandle,
  type TransformDragState,
} from "@/components/workplane/viewportResize";
import { selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { transformDragItem } from "@/components/workplane/transformPatches";
import { cleanShapePatch } from "@/lib/editorBooleans";
import { textShrinkPatch } from "@/lib/nameTag";
import { heightPatchKeepingBase } from "@/lib/rotationPivot";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { loadTextFonts } from "@/lib/textFonts";
import { curvedTextPatch, startingTextPath } from "@/lib/textGeometry";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import type { PlacementWorkplane } from "@/lib/placementWorkplane";
import type { WorkplaneShape } from "@/types/layerling";

const makeText = (fields: Partial<WorkplaneShape> = {}) => {
  const width = fields.width ?? 86;
  const depth = fields.depth ?? 28;
  return canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset("text")!),
    id: "t",
    text: "Abc",
    width,
    depth,
    size: Math.max(width, depth),
    height: 10,
    x: 3,
    z: -7,
    elevation: 0,
    ...fields,
  } as WorkplaneShape);
};

const makeBox = (fields: Partial<WorkplaneShape> = {}) => {
  const width = fields.width ?? 40;
  const depth = fields.depth ?? 40;
  return canonicalizeShape({
    ...makeShapeFromAsset(shapeDefaultsAsset("box")!),
    id: "b",
    width,
    depth,
    size: Math.max(width, depth),
    height: 10,
    x: 0,
    z: 0,
    elevation: 0,
    ...fields,
  } as WorkplaneShape);
};

function applyEditorPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape> & { textBoxDone?: boolean }) {
  const cleaned = cleanShapePatch(patch);
  expect(cleaned).not.toHaveProperty("textBoxDone");
  const boxed = curvedTextPatch(shape, heightPatchKeepingBase(shape, cleaned));
  const patched = { ...shape, ...(patch.textBoxDone ? boxed : textShrinkPatch(shape, boxed)) } as WorkplaneShape;
  const canonical = canonicalizeShape(patched);
  expect(canonical).not.toHaveProperty("textBoxDone");
  return canonical;
}

function heldPoint(shape: WorkplaneShape, handleKey: string, wp?: PlacementWorkplane) {
  const frame = selectionFrameForShapes([shape], [shape.id], wp)!;
  return resizeAnchorPointForFrame(frame, resizeSignsForHandle(handleKey));
}

function dragSingle(
  start: WorkplaneShape,
  handleKey: string,
  moves: Array<{ x: number; z: number; shift?: boolean; alt?: boolean; step?: number; keepOnSides?: boolean }>,
  wp?: PlacementWorkplane,
) {
  const frame = selectionFrameForShapes([start], [start.id], wp)!;
  const signs = resizeSignsForHandle(handleKey);
  const transform = {
    id: start.id,
    ids: [start.id],
    kind: "scale",
    startShape: start,
    items: [transformDragItem(start)],
    companions: [],
    selectionFrame: frame,
    handleKey,
    scaleSigns: signs,
    scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
    scaleStartPoint: new THREE.Vector3(),
  } as unknown as TransformDragState;
  let shape = start;
  for (const { x, z, shift = false, alt = false, step = 0, keepOnSides = false } of moves) {
    const to = frame.xAxis
      .clone()
      .multiplyScalar(signs.x * frame.width * (x - 1))
      .addScaledVector(frame.zAxis, signs.z * frame.depth * (z - 1));
    const next = resizeShapeFromFrameHandle(transform, to, handleKey, shift, alt, step, 2000, [], keepOnSides, wp);
    const { patch } = patchesFromDragStart(transform, [{ id: start.id, patch: next }])[0];
    shape = applyEditorPatch(shape, patch);
  }
  return shape;
}

describe("Audit gp38-22: textShrunkInDrag and patchesFromDragStart edge cases", () => {
  beforeAll(() => loadTextFonts());

  it("holds the anchored corner when one corner axis stays equal to the start width", () => {
    const start = makeText({ rotation: 0 });
    const anchor0 = heldPoint(start, "near-right");
    const shrunk = dragSingle(start, "near-right", [{ x: 1, z: 0.5 }]);
    expect(heldPoint(shrunk, "near-right").distanceTo(anchor0)).toBeLessThan(1e-3);
  });

  it("keeps the anchor edge when a corner drag flips past the opposite side", () => {
    const start = makeText({ rotation: 0, x: 0, z: 0 });
    const anchor0 = heldPoint(start, "near-right"); // (-43, 0, -14)
    const flipped = dragSingle(start, "near-right", [{ x: -0.6, z: 0.5 }]);
    expect(flipped.x + flipped.width / 2).toBeCloseTo(anchor0.x, 3);
    expect(flipped.z - flipped.depth / 2).toBeCloseTo(anchor0.z, 3);
  });

  it("does not treat a hidden companion text as dragged alone during a lone visible resize", () => {
    const box = makeBox({ id: "b", x: 0, z: 0, width: 40, depth: 40 });
    const hiddenText = makeText({ id: "ht", x: 60, z: 0, width: 86, depth: 28, hidden: true });
    const frame = selectionFrameForShapes([box, hiddenText], ["b", "ht"])!;
    const signs = resizeSignsForHandle("near-right");
    const transform = {
      id: "b",
      ids: ["b"],
      kind: "scale",
      startShape: box,
      items: [transformDragItem(box)],
      companions: [transformDragItem(hiddenText)],
      selectionFrame: frame,
      handleKey: "near-right",
      scaleSigns: signs,
      scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      scaleStartPoint: new THREE.Vector3(),
    } as unknown as TransformDragState;
    const to = frame.xAxis.clone().multiplyScalar(signs.x * frame.width * (0.8 - 1)).addScaledVector(frame.zAxis, signs.z * frame.depth * (0.5 - 1));
    const next = resizeShapeFromFrameHandle(transform, to, "near-right", false, false, 0, 2000, [], false);
    const along = companionsOfLoneResize(transform, next, undefined, false);
    const patched = patchesFromDragStart(transform, along)[0].patch;
    // Companion text center scales around box anchor without lone-handle anchor shifting.
    expect(patched.x).toBeCloseTo(along[0].patch.x!, 3);
    expect(patched.z).toBeCloseTo(along[0].patch.z!, 3);
  });

  it("holds the anchored corner for straight text on a wall, on a slope, upside down, and keeps standing text on the plate", () => {
    const wallWp: PlacementWorkplane = {
      origin: { x: 0, y: 20, z: 0 },
      normal: { x: 0, y: 0, z: 1 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: -1, z: 0 },
    };
    const onWall = makeText({ rotationX: 90, x: 0, z: 5, elevation: 15 });
    const wallShrunk = dragSingle(onWall, "near-right", [{ x: 0.8, z: 0.5 }], wallWp);
    expect(heldPoint(wallShrunk, "near-right", wallWp).distanceTo(heldPoint(onWall, "near-right", wallWp))).toBeLessThan(1e-3);

    const c = Math.SQRT1_2;
    const slopeWp: PlacementWorkplane = {
      origin: { x: 0, y: 20, z: 0 },
      normal: { x: 0, y: c, z: c },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: -c, z: c },
    };
    const onSlope = makeText({ rotationX: 45, x: 0, z: 0, elevation: 20 });
    const slopeShrunk = dragSingle(onSlope, "near-right", [{ x: 0.8, z: 0.5 }], slopeWp);
    expect(heldPoint(slopeShrunk, "near-right", slopeWp).distanceTo(heldPoint(onSlope, "near-right", slopeWp))).toBeLessThan(1e-3);

    const upsideDown = makeText({ rotationX: 180, x: 3, z: -7, elevation: 0 });
    const upsideShrunk = dragSingle(upsideDown, "near-right", [{ x: 0.8, z: 0.5 }]);
    expect(heldPoint(upsideShrunk, "near-right").distanceTo(heldPoint(upsideDown, "near-right"))).toBeLessThan(1e-3);

    const baseWp: PlacementWorkplane = {
      origin: { x: 0, y: 0, z: 0 },
      normal: { x: 0, y: 1, z: 0 },
      xAxis: { x: 1, y: 0, z: 0 },
      zAxis: { x: 0, y: 0, z: 1 },
    };
    const standing = makeText({ rotationX: 90, x: 0, z: 0, elevation: 9 });
    const standingShrunk = dragSingle(standing, "right", [{ x: 0.3, z: 1 }], baseWp);
    const standingFrame = selectionFrameForShapes([standingShrunk], [standingShrunk.id], baseWp)!;
    expect(standingFrame.center.y - standingFrame.height / 2).toBeCloseTo(0, 3);
  });

  it("keeps Alt/centred, curved text, text on path, raised/sunk text, and multi-selection roundtrips intact", () => {
    const plain = makeText({ rotation: 30 });
    const centred = dragSingle(plain, "near-right", [{ x: 1, z: 0.5, alt: true }]);
    expect([centred.x, centred.z]).toEqual([plain.x, plain.z]);

    const curved = canonicalizeShape({ ...plain, ...curvedTextPatch(plain, { textCurved: true, textRadius: 25, textSize: 10 }) } as WorkplaneShape);
    const curvedBack = dragSingle(curved, "near-right", [{ x: 0.5, z: 0.5 }, { x: 1, z: 1 }]);
    expect(workplaneShapesEqual(curved, curvedBack)).toBe(true);

    const onPath = canonicalizeShape({ ...plain, ...curvedTextPatch(plain, { textPath: startingTextPath(plain) }) } as WorkplaneShape);
    const pathBack = dragSingle(onPath, "near-right", [{ x: 0.5, z: 0.5 }, { x: 1, z: 1 }]);
    expect(pathBack.textSize).toBeCloseTo(onPath.textSize!, 2);
    expect(pathBack.width).toBeCloseTo(onPath.width, 2);
    expect(pathBack.depth).toBeCloseTo(onPath.depth, 2);

    const sunk = makeText({ hole: true, textFlush: { depth: 1.5, pocket: true, height: 4 } });
    const sunkBack = dragSingle(sunk, "near-right", [{ x: 0.6, z: 0.5 }, { x: 1, z: 1 }]);
    expect(workplaneShapesEqual(sunk, sunkBack)).toBe(true);

    const box = makeBox({ id: "b", x: -40, z: 0, width: 30, depth: 20 });
    const txt = makeText({ id: "t", x: 30, z: 0, width: 86, depth: 28 });
    const frame = selectionFrameForShapes([box, txt], ["b", "t"])!;
    const signs = resizeSignsForHandle("near-right");
    const transform = {
      id: "b",
      ids: ["b", "t"],
      kind: "scale",
      startShape: box,
      items: [transformDragItem(box), transformDragItem(txt)],
      companions: [],
      selectionFrame: frame,
      handleKey: "near-right",
      scaleSigns: signs,
      scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs),
      scaleStartPoint: new THREE.Vector3(),
    } as unknown as TransformDragState;
    let cur = [box, txt];
    for (const m of [{ x: 0.5, z: 0.5, shift: true }, { x: 1, z: 1, shift: false }]) {
      const to = frame.xAxis.clone().multiplyScalar(signs.x * frame.width * (m.x - 1)).addScaledVector(frame.zAxis, signs.z * frame.depth * (m.z - 1));
      const patches = patchesFromDragStart(transform, resizeSelectionFromHandle(transform, to, "near-right", m.shift, false, 0, 2000, [], false));
      cur = cur.map((s) => {
        const p = patches.find((e) => e.id === s.id)?.patch;
        return p ? applyEditorPatch(s, p) : s;
      });
    }
    expect(workplaneShapesEqual(box, cur[0])).toBe(true);
    expect(workplaneShapesEqual(txt, cur[1])).toBe(true);
  });
});
