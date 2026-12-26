import { beforeAll, describe, expect, it } from "vitest";
import { shapePlacementOf } from "@/lib/editorMeshCore";
import { textBaselineZ, textLetterSize, textLetterSizePatch } from "@/lib/nameTag";
import { selectionSizeFields } from "@/lib/selectionSizes";
import { selectionTakesBaseline, sizesKeepingBaseline, textHasBaseline, textsOnOneBaseline } from "@/lib/textBaselineAlign";
import { loadTextFonts } from "@/lib/textFonts";
import type { WorkplaneShape } from "@/types/layerling";

beforeAll(async () => {
  await loadTextFonts();
});

const letter = (text: string, size: number, extra: Partial<WorkplaneShape> = {}): WorkplaneShape => {
  const shape = { id: text, name: text, kind: "text", color: "#fff", x: 0, z: 0, elevation: 0, rotation: 0, width: 20, depth: 20, height: 2, size: 20, text, font: "Sans", ...extra } as WorkplaneShape;
  return { ...shape, ...textLetterSizePatch(shape, size) };
};
const line = (shape: WorkplaneShape) => shapePlacementOf(shape).place([0, shape.height / 2, textBaselineZ(shape)]);
const row = (extra: Partial<WorkplaneShape> = {}) => ["a", "b", "g", "j", "Ä"].map((text, index) => letter(text, 10, { x: index * 15, z: index * 1.7, ...extra }));
const ids = (shapes: WorkplaneShape[]) => shapes.map((shape) => shape.id);

describe("texts on one baseline (drucktipps3d forum 632966)", () => {
  it("lines up letters whose boxes differ, and leaves them where they are along the line", () => {
    const shapes = row();
    const { nextShapes, moved, skipped, referenceId } = textsOnOneBaseline(shapes, ids(shapes));
    expect([moved, skipped, referenceId]).toEqual([4, 0, "a"]);
    nextShapes.forEach((shape, index) => {
      expect(line(shape)[2]).toBeCloseTo(line(shapes[0])[2], 2);
      expect(shape.x).toBe(shapes[index].x);
      expect(shape.elevation).toBe(0);
    });
    // Their boxes do not line up: the g hangs below the line.
    expect(Math.abs(nextShapes[2].z - nextShapes[0].z)).toBeGreaterThan(1);
    expect(textsOnOneBaseline(nextShapes, ids(shapes)).moved).toBe(0);
  });

  it("works for different letter sizes, stretched frames, and texts turned by 90 degrees or mirrored", () => {
    for (const extra of [{ rotation: 90 }, { rotation: 37 }, { mirrorZ: true }, { mirrorX: true }] as Partial<WorkplaneShape>[]) {
      const shapes = [letter("a", 10, extra), letter("g", 14, { ...extra, x: 20, z: 6 }), { ...letter("b", 8, { ...extra, x: 40, z: -3 }), depth: 25, textStretch: true }];
      const { nextShapes, moved } = textsOnOneBaseline(shapes, ids(shapes));
      expect(moved).toBe(2);
      const { place } = shapePlacementOf({ ...shapes[0], x: 0, z: 0 });
      const from = place([0, 0, 0]);
      const to = place([0, 0, -1]);
      const across = (point: readonly number[]) => point[0] * (to[0] - from[0]) + point[2] * (to[2] - from[2]);
      nextShapes.forEach((shape) => expect(across(line(shape))).toBeCloseTo(across(line(shapes[0])), 1));
    }
  });

  it("lines up texts standing upright by their height", () => {
    const shapes = [letter("a", 10, { rotationX: 90, elevation: 10 }), letter("g", 10, { rotationX: 90, elevation: 14, x: 20 })];
    const { nextShapes, moved } = textsOnOneBaseline(shapes, ids(shapes));
    expect(moved).toBe(1);
    expect(line(nextShapes[1])[1]).toBeCloseTo(line(shapes[0])[1], 2);
    expect(nextShapes[1].z).toBe(shapes[1].z);
  });

  it("keeps a locked text, else the first selected one, and an anchor before both", () => {
    const shapes = row();
    expect(textsOnOneBaseline(shapes, ["g", "a", "b"]).referenceId).toBe("g");
    const locked = shapes.map((shape) => (shape.id === "b" ? { ...shape, locked: true } : shape));
    const result = textsOnOneBaseline(locked, ids(locked));
    expect(result.referenceId).toBe("b");
    expect(result.nextShapes[1]).toBe(locked[1]);
    expect(textsOnOneBaseline(shapes, ids(shapes), "j").referenceId).toBe("j");
  });

  it("takes no hidden text for the line, a locked one either, and moves the hidden ones along", () => {
    const shapes = row().map((shape, index) => (index === 0 ? { ...shape, hidden: true, locked: true } : index === 1 ? { ...shape, hidden: true } : shape));
    const result = textsOnOneBaseline(shapes, ids(shapes));
    expect(result.referenceId).toBe("g");
    expect(result.nextShapes[0]).toBe(shapes[0]);
    expect(line(result.nextShapes[1])[2]).toBeCloseTo(line(shapes[2])[2], 2);
    // Named, a hidden one is it; and all hidden, the locked one of them.
    expect(textsOnOneBaseline(shapes, ids(shapes), "a").referenceId).toBe("a");
    expect(textsOnOneBaseline(shapes.map((shape) => ({ ...shape, hidden: true })), ["g", "b", "a"]).referenceId).toBe("a");
  });

  it("leaves texts turned another way and everything that is no straight text", () => {
    const box = { ...letter("x", 10), id: "box", kind: "box", z: 30 } as WorkplaneShape;
    const shapes = [letter("a", 10), letter("b", 10, { rotation: 90, x: 20 }), letter("g", 10, { x: 40 }), box];
    const result = textsOnOneBaseline(shapes, ids(shapes));
    expect([result.moved, result.skipped]).toEqual([1, 1]);
    expect(result.nextShapes[1]).toBe(shapes[1]);
    expect(result.nextShapes[3]).toBe(box);
    // A turn baked into the mesh of an old design: the box no longer says where the letters stand.
    const { kind, width, depth, height, size, text, font } = shapes[0];
    const baked = (rotation: number) => ({ ...shapes[0], kind: "imported", parametricSource: { kind, width, depth, height, size, text, font, rotation } }) as unknown as WorkplaneShape;
    expect([textHasBaseline(baked(0)), textHasBaseline(baked(90))]).toEqual([true, false]);
    for (const extra of [{ textCurved: true }, { textVertical: true }, { textTwoLines: true }, { text: "  " }, { cylinderWrap: { diameter: 40 } }] as Partial<WorkplaneShape>[]) {
      expect(textHasBaseline({ ...shapes[0], ...extra })).toBe(false);
    }
  });

  it("offers the button for two texts, one of them free", () => {
    const [a, b] = row();
    expect(selectionTakesBaseline([a, b])).toBe(true);
    expect(selectionTakesBaseline([a])).toBe(false);
    expect(selectionTakesBaseline([{ ...a, locked: true }, { ...b, locked: true }])).toBe(false);
    // The one free text is the line itself: nothing would move.
    expect(selectionTakesBaseline([{ ...a, locked: true, hidden: true }, b])).toBe(false);
    expect(selectionTakesBaseline([{ ...a, locked: true }, { ...b, hidden: true }])).toBe(true);
  });
});

describe("letter size of several texts", () => {
  const field = (shape: WorkplaneShape, onChange: (value: number) => void = () => {}) => [{ id: "letterSize", label: "Letter size", value: textLetterSize(shape), min: 2, max: 60, typedMax: 500, onChange }];

  it("makes letters of different frames one size, no longer mixed", () => {
    const shapes = [letter("a", 7), letter("b", 9), letter("g", 12), letter("j", 5)];
    const next = [...shapes];
    const [size] = selectionSizeFields(shapes.map((shape, index) => field(shape, (value) => { next[index] = { ...shape, ...textLetterSizePatch(shape, value) }; })));
    if (size?.type !== "range") throw new Error("a range");
    expect(size.mixed).toBe(true);
    size.apply(10);
    next.forEach((shape) => expect(textLetterSize(shape)).toBeCloseTo(10, 3));
    const [after] = selectionSizeFields(next.map((shape) => field(shape)));
    expect(after.mixed).toBe(false);
  });

  it("takes typed sizes and percentages past the end of the slider", () => {
    const seen: number[] = [];
    const [size] = selectionSizeFields([80, 90].map((value) => field(letter("a", value), (set) => seen.push(set))));
    if (size?.type !== "range") throw new Error("a range");
    expect(size.typedMax).toBe(500);
    size.applyPercent(110);
    expect(seen[0]).toBeCloseTo(88, 1);
    expect(seen[1]).toBeCloseTo(99, 1);
  });

  it("keeps a row standing on one baseline on it, and centred texts centred", () => {
    const shapes = textsOnOneBaseline(row(), ids(row())).nextShapes;
    const grow = (list: WorkplaneShape[]) => {
      const changes = sizesKeepingBaseline(list, list.map((shape) => ({ id: shape.id, patch: textLetterSizePatch(shape, 16) as Partial<WorkplaneShape> })));
      return list.map((shape, index) => ({ ...shape, ...changes[index].patch }));
    };
    grow(shapes).forEach((shape) => expect(line(shape)[2]).toBeCloseTo(line(shapes[0])[2], 1));
    // Upright texts stand on their line by their height.
    const upright = [letter("a", 10, { rotationX: 90, elevation: 10 }), letter("g", 10, { rotationX: 90, elevation: 14, x: 20 })];
    const standing = grow(textsOnOneBaseline(upright, ids(upright)).nextShapes);
    expect(line(standing[1])[1]).toBeCloseTo(line(standing[0])[1], 2);
    expect(line(standing[0])[1]).toBeCloseTo(line(upright[0])[1], 2);
    // Tilted ones stay in their common plane, whatever lift the panel gives each of them to keep its lowest point.
    for (const tilt of [{ rotationX: 30 }, { rotationX: 45 }, { rotationZ: 30 }, { rotationZ: 45 }]) {
      const tilted = ["a", "g", "W"].map((text) => letter(text, 10, { ...tilt, elevation: 20 }));
      const { nextShapes } = textsOnOneBaseline(tilted, ids(tilted));
      const changes = sizesKeepingBaseline(nextShapes, nextShapes.map((shape, index) => ({ id: shape.id, patch: { ...textLetterSizePatch(shape, 16), elevation: (shape.elevation ?? 0) + 1 + index } as Partial<WorkplaneShape> })));
      nextShapes.forEach((shape, index) => {
        const after = line({ ...shape, ...changes[index].patch });
        line(shape).forEach((value, axis) => expect(Math.abs(after[axis] - value)).toBeLessThan(0.02));
      });
    }
    const loose = row();
    grow(loose).forEach((shape, index) => expect(shape.z).toBe(loose[index].z));
  });
});
