import { describe, expect, it } from "vitest";
import { canonicalizeShape, workplaneShapesEqual } from "@/lib/workplaneShapes";
import { shapesWithPatchesInTurn } from "@/lib/shapePatchesInTurn";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number, z: number): WorkplaneShape =>
  canonicalizeShape({ id, name: id, kind: "box", color: "#888888", x, z, elevation: 0, size: 20, width: 20, depth: 20, height: 10, rotation: 0 } as WorkplaneShape);

const apply = (shape: WorkplaneShape, patch: Partial<WorkplaneShape>) => canonicalizeShape({ ...shape, ...patch });

/** As one change at a time did it: the list gone through once for every change, in turn. */
function oneAtATime(current: WorkplaneShape[], changes: { id: string; patch: Partial<WorkplaneShape> }[]) {
  let shapes = current;
  let anyChanged = false;
  changes.forEach(({ id, patch }) => {
    let changed = false;
    const next = shapes.map((shape) => {
      if (shape.id !== id) return shape;
      const canonical = apply(shape, patch);
      if (workplaneShapesEqual(shape, canonical)) return shape;
      changed = true;
      return canonical;
    });
    if (changed) {
      shapes = next;
      anyChanged = true;
    }
  });
  return { changed: anyChanged, next: shapes };
}

function inOnePass(current: WorkplaneShape[], changes: { id: string; patch: Partial<WorkplaneShape> }[]) {
  const byId = new Map<string, Partial<WorkplaneShape>[]>();
  changes.forEach(({ id, patch }) => {
    const list = byId.get(id);
    if (list) list.push(patch);
    else byId.set(id, [patch]);
  });
  return shapesWithPatchesInTurn(current, byId, apply, workplaneShapesEqual);
}

function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

describe("Round 22: a handle moving many bodies gives them in one pass", () => {
  it("comes out as one change at a time did, for repeated, unchanged and missing bodies", () => {
    for (let run = 0; run < 200; run += 1) {
      const next = random(run + 1);
      const count = 1 + Math.floor(next() * 40);
      const shapes = Array.from({ length: count }, (_, index) => box(`s${index}`, Math.round(next() * 100), Math.round(next() * 100)));
      const changes = Array.from({ length: Math.floor(next() * 30) }, () => {
        const pick = next();
        const id = pick < 0.05 ? "missing" : `s${Math.floor(next() * count)}`;
        const shape = shapes.find((entry) => entry.id === id);
        // Some changes leave the body as it is, some move it, some turn it.
        const patch: Partial<WorkplaneShape> = pick < 0.3 && shape
          ? { x: shape.x, z: shape.z }
          : pick < 0.7 ? { x: Math.round(next() * 200) / 2, z: Math.round(next() * 200) / 2, elevation: Math.round(next() * 20) }
            : { rotation: Math.round(next() * 360) };
        return { id, patch };
      });
      const before = oneAtATime(shapes, changes);
      const after = inOnePass(shapes, changes);
      expect(after.changed).toBe(before.changed);
      expect(after.next.length).toBe(before.next.length);
      after.next.forEach((shape, index) => {
        expect(shape).toEqual(before.next[index]);
        // A body nothing changed stays the same object, as before.
        expect(shape === shapes[index]).toBe(before.next[index] === shapes[index]);
      });
    }
  });

  it("goes through 400 bodies once for 150 that move, not 150 times", () => {
    const shapes = Array.from({ length: 400 }, (_, index) => box(`s${index}`, index * 25, 0));
    const changes = shapes.slice(0, 150).map((shape) => ({ id: shape.id, patch: { x: shape.x + 5, z: 3 } }));
    let looked = 0;
    const counting = new Proxy(shapes, {
      get(target, key, receiver) {
        if (key === "map") {
          return (fn: (shape: WorkplaneShape, index: number, list: WorkplaneShape[]) => WorkplaneShape) => target.map((shape, index, list) => {
            looked += 1;
            return fn(shape, index, list);
          });
        }
        return Reflect.get(target, key, receiver);
      },
    });
    const { next } = inOnePass(counting, changes);
    expect(looked).toBe(400);
    expect(next.slice(0, 150).every((shape, index) => shape.x === index * 25 + 5 && shape.z === 3)).toBe(true);
    expect(next.slice(150).every((shape, index) => shape === shapes[150 + index])).toBe(true);
  });
});
