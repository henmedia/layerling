// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { afterEach, describe, expect, it } from "vitest";
import { buildGroupedShapeFromSelection, groupedShape } from "@/lib/editorBooleans";
import { exportColorKey } from "@/lib/exportColors";
import { multicolorByHand, multicolorChoiceOf, multicolorIsFromPaint } from "@/lib/groupColors";
import { rememberGroupMulticolor, withRememberedMulticolor } from "@/lib/groupColorsMemory";
import { multicolorOfRebuiltGroup, rebuiltMulticolorIsFromPaint } from "@/lib/groupPaint";
import { placeRecutGroup } from "@/lib/groupThreadRecut";
import { groupTakenAsZero } from "@/lib/rotationZero";
import type { WorkplaneShape } from "@/types/layerling";

/** A group remembers that paint switched its Multicolor on (multicolorFromPaint), until the choice is made by hand. */
const [RED, WHITE] = ["#d41721", "#ffffff"];
const paint = [{ mode: "fill", size: [10, 10, 10], point: [0, 10, 0], normal: [0, 1, 0], angle: 30, color: WHITE }] as unknown as WorkplaneShape["paint"];
const box = (id: string, x: number, extra: Partial<WorkplaneShape> = {}) =>
  ({ id, name: id, kind: "box", color: RED, x, z: 0, elevation: 0, size: 10, width: 10, depth: 10, height: 10, rotation: 0, ...extra }) as WorkplaneShape;
const group = async (...shapes: WorkplaneShape[]) => (await buildGroupedShapeFromSelection(shapes, 200_000)).group!;
const made = (extra: Partial<WorkplaneShape>) => ({ ...groupedShape([box("a", 0, { paint }), box("b", 5)])!, ...extra }) as WorkplaneShape;

afterEach(() => rememberGroupMulticolor([made({})], false));

describe("a group knows whether paint switched its Multicolor on", () => {
  it("is marked when a painted body goes into a new group, and not without paint", async () => {
    expect(multicolorIsFromPaint(await group(box("a", 0, { paint }), box("b", 5)))).toBe(true);
    expect((await group(box("a", 0), box("b", 5))).multicolorFromPaint).toBeUndefined();
  });

  it("is not marked when a group set to Multicolor by hand goes in with paint", async () => {
    const byHand = made({ multicolor: true });
    const outer = await group(byHand, box("c", 10));
    expect(outer.multicolor).toBe(true);
    expect(multicolorIsFromPaint(outer)).toBe(false);
    // One that paint switched on brings its mark along.
    expect(multicolorIsFromPaint(await group(made({ multicolor: true, multicolorFromPaint: true }), box("c", 10)))).toBe(true);
  });

  it("loses the mark with a choice by hand, and with the remembered one for new groups", async () => {
    const painted = await group(box("a", 0, { paint }), box("b", 5));
    expect(multicolorIsFromPaint({ ...painted, ...multicolorByHand(true) })).toBe(false);
    expect(multicolorIsFromPaint(withRememberedMulticolor(painted))).toBe(true);
    rememberGroupMulticolor([painted], true);
    expect(multicolorIsFromPaint(withRememberedMulticolor(painted))).toBe(false);
  });

  it("is marked after Done where the paint switched it on, not where it was on by hand", () => {
    const open = (original: WorkplaneShape) => {
      const parts = [box("a", 0, { paint }), box("b", 5)];
      const multicolor = multicolorOfRebuiltGroup(original, parts, [{ id: "a", color: exportColorKey(WHITE)!, before: 0 }]);
      return [multicolor, rebuiltMulticolorIsFromPaint(original, multicolor)];
    };
    const plain = (extra: Partial<WorkplaneShape>) => ({ ...groupedShape([box("a", 0), box("b", 5)])!, ...extra }) as WorkplaneShape;
    expect(open(plain({ multicolor: false }))).toEqual([true, true]);
    // Picking one colour leaves an old mark behind on a group that is off; it says nothing until paint switches it on again.
    expect(open(plain({ multicolor: false, multicolorFromPaint: true }))).toEqual([true, true]);
    expect(open(plain({ multicolor: true }))).toEqual([true, false]);
    expect(open(plain({ multicolor: true, multicolorFromPaint: true }))).toEqual([true, true]);
    // Saved without the choice, it showed its parts' colours before the paint already.
    expect(open(plain({ multicolor: undefined }))).toEqual([true, false]);
    expect(rebuiltMulticolorIsFromPaint(plain({}), false)).toBe(false);
  });

  it("goes along when the group is built again, and a new mark does not stay beside a choice by hand", () => {
    const [marked, byHand] = [made({ multicolor: true, multicolorFromPaint: true }), made({ multicolor: true })];
    for (const again of [placeRecutGroup, (rebuilt: WorkplaneShape, before: WorkplaneShape) => groupTakenAsZero(before, rebuilt)]) {
      expect(multicolorIsFromPaint(again(byHand, marked))).toBe(true);
      expect(multicolorIsFromPaint(again(marked, byHand))).toBe(false);
    }
    expect({ ...marked, ...multicolorChoiceOf(byHand) }.multicolorFromPaint).toBeUndefined();
  });

  it("is asked at every place of the editor that sets the switch", () => {
    const read = (file: string) => readFileSync(`apps/web/src/components/${file}`, "utf8");
    const editor = read("LayerlingEditor.tsx");
    expect(editor).toContain("...shape, ...multicolorByHand(multicolor)");
    expect(editor).toContain("Object.assign(patch, multicolorByHand(params.multicolor))");
    expect(editor).toContain("multicolorFromPaint: rebuiltMulticolorIsFromPaint(original,");
    expect(read("workplane/ShapeInspector.tsx")).toContain("onUpdate(multicolorByHand(multicolor))");
    // Neither copies the switch without its mark.
    expect(editor).not.toMatch(/multicolor: (shape|previous|original)\.multicolor/);
  });
});
