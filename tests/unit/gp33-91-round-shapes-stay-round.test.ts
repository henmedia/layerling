import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { quaternionForShape, shapeCenter } from "@/components/workplane/ViewportOverlays";
import { cornerKeepsBothSides, resizeAnchorPointForFrame, resizeKeepingProportionsFromHeight, resizeSelectionFromHandle, resizeShapeAlongFrameNormal, resizeShapeFromFrameHandle, resizeSignsForHandle, type TransformDragState } from "@/components/workplane/viewportResize";
import { rulerMarkSizePatch, selectionFrameForShapes } from "@/components/workplane/viewportShapeObjects";
import { computePinnedSizeOverlay } from "@/components/workplane/viewportTransformOverlays";
import { horizontalPlacementWorkplane } from "@/lib/placementWorkplane";
import { toolbarShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { canonicalizeShape, shapeDepth, shapeWidth, staysRoundWhenSized } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * A screw hole, a sector and a curved arrow are a circle seen from above, and their panel has one row for it. Pulled at
 * one side they became an oval all the same, and the row showed the width alone (package 91).
 */
const plate = horizontalPlacementWorkplane();
const made = (kind: string, more: Partial<WorkplaneShape> = {}) => canonicalizeShape({
  ...makeShapeFromAsset(toolbarShapeAssets.find((entry) => entry.kind === kind)!, { x: 0, z: 0 } as never), id: "part", x: 0, z: 0, elevation: 0, ...more,
} as WorkplaneShape);
const round = (kind: string, more: Partial<WorkplaneShape> = {}) => made(kind, { width: 20, depth: 20, size: 20, ...more });
const oval = (kind: string, more: Partial<WorkplaneShape> = {}) => round(kind, { depth: 12, ...more });
const KINDS: Array<[string, Partial<WorkplaneShape>]> = [
  ["counterbore", {}], ["countersink", {}], ["doubleCountersink", {}], ["sector", {}], ["arrow", { arrowStyle: "curved" }],
];
const measures = (shape: WorkplaneShape) => [shapeWidth(shape), shapeDepth(shape), shape.height].map((value) => Math.round(value * 1e4) / 1e4);
const footprint = (shape: WorkplaneShape) => measures(shape).slice(0, 2);

type Pull = { key: string; by: [number, number, number]; shift?: boolean; alt?: boolean; keep?: boolean };
/** Pulled at a handle as the view does it; `many` goes the way a selection goes. */
function drag(shapes: WorkplaneShape[], { key, by, shift = false, alt = false, keep = false }: Pull) {
  const frame = selectionFrameForShapes(shapes, shapes.map((shape) => shape.id), plate)!;
  if (key === "top") {
    if (keep) return shapes.map((shape, index) => canonicalizeShape({ ...shape, ...resizeKeepingProportionsFromHeight(items(shapes), frame, frame.height + by[1], false, 1000, 1000)![index].patch }));
    return shapes.map((shape) => canonicalizeShape({ ...shape, ...resizeShapeAlongFrameNormal(shape, frame, frame.height + by[1], false, shapes.length === 1) } as WorkplaneShape));
  }
  const signs = resizeSignsForHandle(key);
  const start = frame.center.clone().addScaledVector(frame.xAxis, (signs.x * frame.width) / 2).addScaledVector(frame.zAxis, (signs.z * frame.depth) / 2);
  const transform = { startShape: shapes[0], items: items(shapes), selectionFrame: frame, scaleStartPoint: start, scaleSigns: signs, scaleAnchorPoint: resizeAnchorPointForFrame(frame, signs) } as unknown as TransformDragState;
  const point = start.clone().addScaledVector(frame.xAxis, by[0]).addScaledVector(frame.zAxis, by[2]);
  if (shapes.length === 1) return [canonicalizeShape({ ...shapes[0], ...resizeShapeFromFrameHandle(transform, point, key, shift, alt, 0, 1000, [], keep) } as WorkplaneShape)];
  const patches = resizeSelectionFromHandle(transform, point, key, shift, alt, 0, 1000, [], keep);
  return shapes.map((shape) => canonicalizeShape({ ...shape, ...patches.find((entry) => entry.id === shape.id)!.patch } as WorkplaneShape));
}
const items = (shapes: WorkplaneShape[]) => shapes.map((shape) => ({ id: shape.id, startShape: shape, startCenter: shapeCenter(shape), startQuaternion: quaternionForShape(shape) }));
const pull = (shape: WorkplaneShape, how: Pull) => drag([shape], how)[0];
const box = (shape: WorkplaneShape) => {
  const frame = selectionFrameForShapes([shape], [shape.id], plate)!;
  return { left: frame.center.x - frame.width / 2, right: frame.center.x + frame.width / 2, far: frame.center.z - frame.depth / 2, near: frame.center.z + frame.depth / 2, bottom: frame.center.y - frame.height / 2 };
};

describe("one body pulled at a side stays round", () => {
  it.each(KINDS)("%s, standing: the side across stays where it is", (kind, more) => {
    const start = round(kind, more);
    const wider = pull(start, { key: "right-mid", by: [6, 0, 0] });
    expect(measures(wider)).toEqual([26, 26, measures(start)[2]]);
    expect(box(wider).left).toBeCloseTo(-10, 4);
    expect(box(wider).near).toBeCloseTo(13, 4);
    const longer = pull(start, { key: "near-mid", by: [0, 0, 5] });
    expect(footprint(longer)).toEqual([25, 25]);
    expect(box(longer).far).toBeCloseTo(-10, 4);
    expect(footprint(pull(start, { key: "near-right", by: [6, 0, 2] }))).toEqual([24, 24]);
    expect(footprint(pull(start, { key: "right-mid", by: [3, 0, 0], alt: true }))).toEqual([26, 26]);
    expect(footprint(pull(start, { key: "far-mid", by: [0, 0, -4], keep: true }))).toEqual([24, 24]);
    // A corner has no two sizes to snap to, as on a cylinder.
    expect(cornerKeepsBothSides(start)).toBe(false);
    // Taller only.
    expect(measures(pull(start, { key: "top", by: [0, 4, 0] }))).toEqual([20, 20, measures(start)[2] + 4]);
  });

  it.each(KINDS)("%s, lying on its side: length and diameter, each on its own", (kind, more) => {
    for (const turn of [{ rotationX: 90 }, { rotationX: -90 }, { rotationZ: 90 }] as Partial<WorkplaneShape>[]) {
      const start = round(kind, { height: 30, ...more, ...turn });
      const across = turn.rotationX ? { key: "right-mid", by: [6, 0, 0] as [number, number, number] } : { key: "near-mid", by: [0, 0, 6] as [number, number, number] };
      const along = turn.rotationX ? { key: "near-mid", by: [0, 0, 6] as [number, number, number] } : { key: "right-mid", by: [6, 0, 0] as [number, number, number] };
      const thicker = pull(start, across);
      expect(measures(thicker)).toEqual([26, 26, 30]);
      expect(box(thicker).bottom).toBeCloseTo(box(start).bottom, 3);
      expect(measures(pull(start, along))).toEqual([20, 20, 36]);
      const higher = pull(start, { key: "top", by: [0, 5, 0] });
      expect(measures(higher)).toEqual([25, 25, 30]);
      expect(box(higher).bottom).toBeCloseTo(box(start).bottom, 3);
    }
  });

  it("a slotted screw hole, a straight arrow and an ellipse still take one side alone", () => {
    for (const shape of [oval("countersink", { screwHoleSlot: true }), oval("counterbore", { screwHoleSlot: true }), oval("arrow", { arrowStyle: "straight" }), oval("ellipse")]) {
      expect(staysRoundWhenSized(shape)).toBe(false);
      expect(footprint(pull(shape, { key: "right-mid", by: [6, 0, 0] }))).toEqual([26, 12]);
      expect(footprint(pull(shape, { key: "near-mid", by: [0, 0, 6] }))).toEqual([20, 18]);
      expect(cornerKeepsBothSides(shape)).toBe(true);
    }
  });

  it("a sector's taper stays round with it", () => {
    const start = round("sector", { taperTopWidth: 10, taperTopDepth: 10, taperBottomWidth: 20, taperBottomDepth: 20 });
    const wider = pull(start, { key: "right-mid", by: [10, 0, 0] });
    expect([wider.taperTopWidth, wider.taperTopDepth, wider.taperBottomWidth, wider.taperBottomDepth].map((value) => Math.round(value! * 1e6) / 1e6)).toEqual([15, 15, 30, 30]);
  });

  it("a mesh made of such a kind keeps the box it has, unless it is round", () => {
    const positions = [0, 0, 0, 1, 0, 0, 0, 1, 0];
    const baked = (shape: WorkplaneShape) => ({ ...shape, importedMesh: { positions, baseWidth: 20, baseDepth: 12, baseHeight: 5, triangleCount: 1 } }) as unknown as WorkplaneShape;
    expect(staysRoundWhenSized(baked(oval("countersink")))).toBe(false);
    expect(staysRoundWhenSized(baked(round("countersink")))).toBe(true);
    expect(staysRoundWhenSized({ ...round("sector"), groupedShapes: [round("sector")] })).toBe(false);
  });
});

describe("one that a design holds as an oval", () => {
  it.each(KINDS)("%s: opens as it is and shows both its sizes", (kind, more) => {
    const start = oval(kind, more);
    expect(footprint(start)).toEqual([20, 12]);
    expect(footprint(canonicalizeShape({ ...start }))).toEqual([20, 12]);
    expect(footprint(canonicalizeShape({ ...start, color: "#123456" }))).toEqual([20, 12]);
    const pinned = (shape: WorkplaneShape) => {
      const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 1000);
      camera.position.set(60, 60, 60);
      camera.lookAt(0, 0, 0);
      camera.updateMatrixWorld();
      const state = { camera, renderer: { domElement: { getBoundingClientRect: () => ({ width: 800, height: 800, left: 0, top: 0 }), clientWidth: 800, clientHeight: 800 } } };
      return computePinnedSizeOverlay(state as never, [{ ...shape, pinnedSizes: ["width", "depth"] } as WorkplaneShape], [], plate, 2 as never)?.marks.map((entry) => `${entry.pinAxis} ${entry.label}`);
    };
    expect(pinned(start)).toEqual(["width 20", "depth 12"]);
    expect(pinned(round(kind, more))).toEqual(["width 20"]);
  });

  it.each(KINDS)("%s: a handle pressed but not pulled, and the height, leave it an oval", (kind, more) => {
    const start = oval(kind, more);
    for (const key of ["right-mid", "near-mid", "near-right"]) expect(measures(pull(start, { key, by: [0, 0, 0] })), key).toEqual(measures(start));
    expect(measures(pull(start, { key: "top", by: [0, 4, 0] }))).toEqual([20, 12, measures(start)[2] + 4]);
    const lying = oval(kind, { ...more, height: 30, rotationX: 90 });
    for (const key of ["right-mid", "near-mid", "near-right", "top"]) expect(measures(pull(lying, { key, by: [0, 0, 0] })), key).toEqual([20, 12, 30]);
    expect(measures(pull(lying, { key: "near-mid", by: [0, 0, 6] }))).toEqual([20, 12, 36]);
  });

  it.each(KINDS)("%s: the next pull makes it round at the size of the side that is pulled", (kind, more) => {
    const start = oval(kind, more);
    expect(footprint(pull(start, { key: "right-mid", by: [6, 0, 0] }))).toEqual([26, 26]);
    const longer = pull(start, { key: "near-mid", by: [0, 0, 3] });
    expect(footprint(longer)).toEqual([15, 15]);
    expect(box(longer).far).toBeCloseTo(-6, 4);
    expect(footprint(pull(start, { key: "near-right", by: [4, 0, 4] }))).toEqual([20, 20]);
    const lying = oval(kind, { ...more, height: 30, rotationX: 90 });
    expect(measures(pull(lying, { key: "right-mid", by: [6, 0, 0] }))).toEqual([26, 26, 30]);
    expect(measures(pull(lying, { key: "top", by: [0, 3, 0] }))).toEqual([15, 15, 30]);
  });

  it.each(KINDS)("%s: Shift on a corner and Keep proportions keep it an oval", (kind, more) => {
    const start = oval(kind, more);
    for (const how of [{ key: "near-right", by: [20, 0, 12], shift: true }, { key: "right-mid", by: [20, 0, 0], keep: true }, { key: "near-mid", by: [0, 0, 12], keep: true }, { key: "top", by: [0, start.height, 0], keep: true }] as Pull[]) {
      expect(footprint(pull(start, how)), how.key).toEqual([40, 24]);
      const lying = pull(oval(kind, { ...more, height: 30, rotationX: 90 }), { ...how, by: how.key === "near-right" ? [20, 0, 30] : how.key === "near-mid" ? [0, 0, 30] : how.key === "top" ? [0, 12, 0] : how.by });
      expect(measures(lying), `lying, ${how.key}`).toEqual([40, 24, 60]);
    }
  });
});

describe("a size typed at a mark of the ruler", () => {
  it.each(KINDS)("%s: is the diameter", (kind, more) => {
    for (const start of [round(kind, more), oval(kind, more)]) for (const field of ["width", "depth"] as const) {
      expect(footprint(canonicalizeShape({ ...start, ...rulerMarkSizePatch(start, field, 31) } as WorkplaneShape))).toEqual([31, 31]);
    }
    expect(footprint(canonicalizeShape({ ...oval(kind, more), ...rulerMarkSizePatch(oval(kind, more), "height", 9) } as WorkplaneShape))).toEqual([20, 12]);
  });
});

describe("a size typed at a mark on the body", () => {
  const source = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
  it("goes to width and depth alike, and the height handle knows that the body is pulled alone", () => {
    const typed = source.slice(source.indexOf("const dimensionSizePatchFor = useCallback("), source.indexOf("const dimensionPatchFor = useCallback("));
    expect(typed).toContain("const round = staysRoundWhenSized(shape) && !(keepProportions && isOvalFootprint(shape));");
    expect(typed.match(/= round\r?\n\s+\? \{ width: nextValue, depth: nextValue, size: nextValue \}/g)).toHaveLength(2);
    expect(typed).not.toContain("keepsRoundFootprint");
    expect(source).toContain("nextFrameHeight, resizingFromBottom, transform.items.length === 1)");
  });
});

describe("several bodies stretched together", () => {
  it("follow the stretch as they did, standing and lying", () => {
    for (const [kind, more] of KINDS) {
      const pair = (turn: Partial<WorkplaneShape>) => [round(kind, { ...more, ...turn, height: 20, id: "a" }), made("box", { id: "b", x: 40, width: 20, depth: 20, height: 20 })];
      const [standing] = drag(pair({}), { key: "right-mid", by: [60, 0, 0] });
      expect(footprint(standing), kind).toEqual([40, 20]);
      const [lying] = drag(pair({ rotationX: 90 }), { key: "right-mid", by: [60, 0, 0] });
      expect(measures(lying), `${kind}, lying`).toEqual([40, 20, 20]);
      const [higher] = drag(pair({ rotationX: 90 }), { key: "top", by: [0, 20, 0] });
      expect(measures(higher), `${kind}, lying and higher`).toEqual([20, 40, 20]);
    }
  });
});
