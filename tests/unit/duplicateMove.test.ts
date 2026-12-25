import * as THREE from "three";
import { describe, expect, it } from "vitest";
import { chainOfDraggedCopies, chainOfDuplicates, nextDuplicateDeltas, type ShapeMoveDelta } from "@/lib/duplicateMove";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, more: Partial<WorkplaneShape> = {}) =>
  ({ id, name: "Box", kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 10, height: 5, size: 20, ...more }) as unknown as WorkplaneShape;
const way = ({ dx, dz, delevation }: ShapeMoveDelta) => [dx, dz, delevation].map((value) => Math.round(value * 1e6) / 1e6 + 0);
const turnAboutVertical = (delta: ShapeMoveDelta) => THREE.MathUtils.radToDeg(2 * Math.atan2(delta.rotationDelta.y, delta.rotationDelta.w));

/** Duplicate pressed `times` times with the last copy selected, as the editor does it for a shape whose turn stays a field. */
function pressDuplicate(chain: ReturnType<typeof chainOfDraggedCopies>, first: WorkplaneShape, times: number) {
  const made: WorkplaneShape[] = [];
  let last = first;
  for (let n = 0; n < times; n += 1) {
    const deltas = nextDuplicateDeltas(chain, [last]);
    const [delta] = deltas;
    last = box(`next${n}`, { x: last.x + delta.dx, z: last.z + delta.dz, elevation: (last.elevation ?? 0) + delta.delevation, rotation: last.rotation + turnAboutVertical(delta) });
    made.push(last);
    chain = chainOfDuplicates([last], deltas);
  }
  return made;
}

describe("Duplicate after a drag with Alt (Discussion #3038)", () => {
  it("repeats the way the copy was dragged, again and again", () => {
    const original = box("a", { x: 5, z: -3, elevation: 1 });
    const copy = box("b", { x: 30, z: 1, elevation: 9 });
    const row = pressDuplicate(chainOfDraggedCopies([copy], [original]), copy, 3);
    expect(row.map((shape) => [shape.x, shape.z, shape.elevation])).toEqual([[55, 5, 17], [80, 9, 25], [105, 13, 33]]);
  });

  it("repeats a turn in place, and lays the copies on a circle after a turn about a point beside them", () => {
    const original = box("a");
    const turned = pressDuplicate(chainOfDraggedCopies([box("b", { rotation: 30 })], [original]), box("b", { rotation: 30 }), 2);
    expect(turned.map((shape) => [shape.x, shape.z])).toEqual([[0, 0], [0, 0]]);
    expect(turned[0].rotation).toBeCloseTo(60, 6);
    expect(turned[1].rotation).toBeCloseTo(90, 6);

    // Turned by 90 degrees about (0, 0): from (10, 0) over (0, -10) and (-10, 0) to (0, 10).
    const copy = box("b", { x: 0, z: -10, rotation: 90 });
    const circle = pressDuplicate(chainOfDraggedCopies([copy], [box("a", { x: 10, z: 0 })]), copy, 2);
    expect(circle[0].x).toBeCloseTo(-10, 6);
    expect(circle[0].z).toBeCloseTo(0, 6);
    expect(circle[1].x).toBeCloseTo(0, 6);
    expect(circle[1].z).toBeCloseTo(10, 6);
  });

  it("sees the turn of a body from an old design, whose earlier turn is baked into its mesh", () => {
    const parametricSource = { kind: "box", width: 20, depth: 10, height: 5, size: 20, rotation: 30, rotationX: 20, rotationZ: 0 } as WorkplaneShape["parametricSource"];
    const original = box("a", { x: 10, parametricSource });
    const copy = box("b", { x: 0, z: -10, rotation: 90, parametricSource });
    const [dragged] = nextDuplicateDeltas(chainOfDraggedCopies([copy], [original]), [copy]);
    expect(turnAboutVertical(dragged)).toBeCloseTo(90, 6);
    expect(way(dragged)).toEqual([-10, 10, 0]);
    // The same after a plain Duplicate and a turn.
    const [turned] = nextDuplicateDeltas(chainOfDuplicates([original], []), [{ ...original, rotation: 45 }]);
    expect(turnAboutVertical(turned)).toBeCloseTo(45, 6);
  });

  it("carries a selection of several parts on, each by its own way", () => {
    const copies = [box("c", { x: 10 }), box("d", { x: 40, elevation: 6 })];
    const chain = chainOfDraggedCopies(copies, [box("a"), box("b", { x: 30 })]);
    expect(nextDuplicateDeltas(chain, copies).map(way)).toEqual([[10, 0, 0], [10, 0, 6]]);
    // In another order of the selection each part still gets its own.
    expect(nextDuplicateDeltas(chain, [copies[1], copies[0]]).map(way)).toEqual([[10, 0, 6], [10, 0, 0]]);
  });

  it("counts from the original also when the copy is moved on before the next Duplicate", () => {
    const chain = chainOfDraggedCopies([box("b", { x: 10 })], [box("a")]);
    expect(way(nextDuplicateDeltas(chain, [box("b", { x: 12 })])[0])).toEqual([12, 0, 0]);
  });

  it("makes a plain copy in place for any other selection, without a chain and after no way at all", () => {
    const copy = box("b", { x: 10 });
    const chain = chainOfDraggedCopies([copy], [box("a")]);
    expect(way(nextDuplicateDeltas(chain, [box("a")])[0])).toEqual([0, 0, 0]);
    expect(nextDuplicateDeltas(chain, [copy, box("a")]).map(way)).toEqual([[0, 0, 0], [0, 0, 0]]);
    expect(way(nextDuplicateDeltas(null, [copy])[0])).toEqual([0, 0, 0]);
    expect(way(nextDuplicateDeltas(chainOfDraggedCopies([box("b")], [box("a")]), [box("b")])[0])).toEqual([0, 0, 0]);
  });

  it("repeats a resize made after the drag, but takes no change of size from the drag itself", () => {
    // The box around a turned mesh is another one; that is no resize.
    const copy = box("b", { x: 10, width: 24, depth: 18 });
    const chain = chainOfDraggedCopies([copy], [box("a")]);
    expect(nextDuplicateDeltas(chain, [copy])[0].sizeFactors).toEqual({ width: 1, depth: 1, height: 1 });
    expect(nextDuplicateDeltas(chain, [{ ...copy, height: 10 }])[0].sizeFactors).toEqual({ width: 1, depth: 1, height: 2 });
  });
});
