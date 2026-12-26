import { readFileSync } from "node:fs";
import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { companionItems, liftedPatches, movingItems, slidPatches, transformDragItem, turnedPatches, typedTurnCompanions } from "@/components/workplane/transformPatches";
import { shapeCenter } from "@/components/workplane/ViewportOverlays";
import { quaternionForShape, rotatedGeometryShapePatch } from "@/lib/geometryRotation";
import { hiddenCompanions, measuredOf } from "@/lib/hiddenSelection";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/* A hidden body that is part of the selection takes part in every move and turn of it (GP 35, S6-8). */

const box = (id: string, fields: Partial<WorkplaneShape> = {}) => canonicalizeShape({ id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...fields } as WorkplaneShape);
const seen = box("seen", { x: 5, elevation: 2, rotation: 20, rotationX: 15 });
const other = box("other", { x: 40, z: 8, height: 14 });
const hidden = box("hidden", { x: 30, z: -12, elevation: 6, height: 8, rotationZ: 35, hidden: true });
const held = box("held", { x: -30, hidden: true, locked: true });
const apart = box("apart", { x: -60, hidden: true });
const all = [seen, other, hidden, held, apart];

const drag = (visible: WorkplaneShape[], customPivot = false) => ({
  items: visible.map(transformDragItem),
  companions: companionItems(all, [...visible.map((shape) => shape.id), "hidden", "held"]),
  customPivot,
});
const apply = (changes: Array<{ id: string; patch: Partial<WorkplaneShape> }>) => new Map(all.map((shape) => [shape.id, { ...shape, ...changes.find((change) => change.id === shape.id)?.patch }]));
const pose = (shape: WorkplaneShape) => new THREE.Matrix4().compose(shapeCenter(shape), quaternionForShape(shape), new THREE.Vector3(1, 1, 1));
/** Where `b` stands and points, seen from `a`. */
const seenFrom = (a: WorkplaneShape, b: WorkplaneShape) => pose(a).invert().multiply(pose(b)).elements;
const expectSamePlaceSeenFrom = (now: Map<string, WorkplaneShape>, from: WorkplaneShape) => {
  const before = seenFrom(from, hidden);
  seenFrom(now.get(from.id)!, now.get("hidden")!).forEach((value, index) => expect(value).toBeCloseTo(before[index], 2));
};
const AXIS = new THREE.Vector3(0.2, 1, -0.4).normalize();
const turn = (degrees: number) => new THREE.Quaternion().setFromAxisAngle(AXIS, THREE.MathUtils.degToRad(degrees));

describe("hidden bodies of the selection", () => {
  it("are the selected ones that are not locked", () => {
    expect(hiddenCompanions(all, ["seen", "hidden", "held"]).map((shape) => shape.id)).toEqual(["hidden"]);
    expect(measuredOf([seen, hidden])).toEqual([seen]);
    expect(measuredOf([hidden, held])).toEqual([hidden, held]);
  });

  it("rise with the lift arrow", () => {
    const { changes, clamped } = liftedPatches(drag([seen]), new THREE.Vector3(0, 1, 0), 7.5);
    const now = apply(changes);
    expect(clamped).toBe(false);
    expect([now.get("seen")!.elevation, now.get("hidden")!.elevation]).toEqual([9.5, 13.5]);
    expect([now.get("held"), now.get("apart")]).toEqual([held, apart]);
  });

  it("do not tell the drag that it met the limit of the heights", () => {
    const high = { items: [transformDragItem(seen)], companions: [transformDragItem({ ...hidden, elevation: 1e9 })] };
    expect(liftedPatches(high, new THREE.Vector3(0, 1, 0), 1).clamped).toBe(false);
  });

  it("slide with the sideways arrows, on a flat and on a tilted workplane", () => {
    const flat = apply(slidPatches(drag([seen, other]), new THREE.Vector3(1, 0, 0), -4));
    expect([flat.get("seen")!.x, flat.get("other")!.x, flat.get("hidden")!.x]).toEqual([1, 36, 26]);
    expect(slidPatches(drag([seen]), new THREE.Vector3(1, 0, 0), 1).every(({ patch }) => !("elevation" in patch))).toBe(true);
    const slope = Math.SQRT1_2;
    const tilted = apply(slidPatches(drag([seen]), new THREE.Vector3(0, slope, slope), 10));
    expect(tilted.get("hidden")!.elevation).toBeCloseTo(6 + 10 * slope, 6);
    expect(tilted.get("hidden")!.z).toBeCloseTo(-12 + 10 * slope, 6);
  });

  it("turn round the middle of a lone visible body, which stays where it is", () => {
    const changes = turnedPatches(drag([seen]), turn(33), new THREE.Vector3(500, 500, 500));
    expect(Object.keys(changes[0].patch).sort()).toEqual(["rotation", "rotationX", "rotationZ"]);
    const now = apply(changes);
    expectSamePlaceSeenFrom(now, seen);
    expect(now.get("held")).toEqual(held);
  });

  it("turn with several visible ones, and about a pivot that was set", () => {
    for (const customPivot of [false, true]) {
      const now = apply(turnedPatches(drag([seen, other], customPivot), turn(-71), new THREE.Vector3(12, 3, 4)));
      expectSamePlaceSeenFrom(now, seen);
      expectSamePlaceSeenFrom(now, other);
    }
    expectSamePlaceSeenFrom(apply(turnedPatches(drag([seen], true), turn(48), new THREE.Vector3(12, 3, 4))), seen);
  });

  it("turn with a typed angle and a clicked mark on the wheel", () => {
    const ids = ["seen", "other", "hidden", "held"];
    const lone = typedTurnCompanions(all, ["seen", "hidden", "held"], ["seen"], turn(25), null);
    expect(lone.map((change) => change.id)).toEqual(["hidden"]);
    const spun = turnedPatches({ items: [transformDragItem(seen)] }, turn(25), new THREE.Vector3());
    expectSamePlaceSeenFrom(apply([...spun, ...lone]), seen);

    const centre = new THREE.Vector3(9, 1, -3);
    const several = [seen, other].map((shape) => ({ id: shape.id, patch: rotatedGeometryShapePatch(shape, turn(25), centre) }));
    expectSamePlaceSeenFrom(apply([...several, ...typedTurnCompanions(all, ids, ["seen", "other"], turn(25), centre)]), other);
    expect(typedTurnCompanions(all, ["hidden"], [], turn(25), null)).toEqual([]);
  });

  it("are wired into both starts of a drag, the copy with Alt, the typed way after it and the corner ruler", () => {
    expect(movingItems(drag([seen, other])).map((item) => item.id)).toEqual(["seen", "other", "hidden"]);
    const viewport = readFileSync("apps/web/src/components/WorkplaneViewport.tsx", "utf8");
    const part = (from: string, to: string) => viewport.slice(viewport.indexOf(from), viewport.indexOf(to, viewport.indexOf(from)));
    expect(viewport.match(/companions: companionItems\(shapesRef\.current, /g)).toHaveLength(2);
    expect(part("function liftMoveDimensionSession(", "\n}\n")).toContain("items: movingItems(transform)");
    expect(part("const beginTransform = useCallback(", "const pivotReferenceAt")).toContain("items: movingItems(transformRef.current)");
    expect(part("const settleTransformDuplicate = useCallback(", "const finishTransform")).not.toContain("transform.items.map");
    expect(part("const commitRotationEdit = useCallback(", "const cancelRotationEdit")).toContain("alongTurn.forEach(");
    expect(part("const commitRulerCoordinateEdit = useCallback(", "const cancelRulerCoordinateEdit")).toContain("[...moved, ...along].forEach(");
  });
});
