import { describe, expect, it } from "vitest";
import { canSketchLoft, MAX_LOFT_SKETCHES, offersSmoothLoft, sketchLoftParts } from "@/lib/sketchLoft";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { colorForParts, canToggleGroupColors, groupShowsPartColors } from "@/lib/groupColors";
import { guideSectionForShape } from "@/lib/guideLinks";
import { restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

function sketch(id: string, elevation: number, height = 2, extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return {
    id,
    name: id,
    kind: "mesh",
    color: "#888888",
    x: 0,
    z: 0,
    elevation,
    size: 10,
    width: 10,
    depth: 10,
    height,
    rotation: 0,
    sketchProfile: { points: [], segments: [] },
    sketchOperation: "extrude",
    ...extra,
  } as WorkplaneShape;
}

describe("loft between two sketches", () => {
  it("takes two sketch bodies, the lower one first, whichever way they were selected", () => {
    const pair = sketchLoftParts([sketch("top", 30), sketch("bottom", 0)]);
    expect(pair.ok && pair.sections.map(({ body, y }) => [body.id, y])).toEqual([["bottom", 0], ["top", 32]]);
    // Standing on the same height, the one reaching higher is the top.
    const level = sketchLoftParts([sketch("tall", 0, 20), sketch("flat", 0, 2)]);
    expect(level.ok && level.sections.map(({ body }) => body.id)).toEqual(["flat", "tall"]);
  });

  it("goes through three or more from the lowest up, those between at half their height", () => {
    const parts = sketchLoftParts([sketch("top", 60), sketch("bottom", 0), sketch("rib", 20, 4), sketch("next", 40)]);
    expect(parts.ok && parts.sections.map(({ body, y }) => [body.id, y])).toEqual([["bottom", 0], ["rib", 22], ["next", 41], ["top", 62]]);
    const many = Array.from({ length: MAX_LOFT_SKETCHES + 1 }, (_, index) => sketch(`s${index}`, index * 10));
    expect(canSketchLoft(many.slice(1))).toBe(true);
    expect(canSketchLoft(many)).toBe(false);
  });

  it("refuses two of three at the same height, and says so", () => {
    const parts = sketchLoftParts([sketch("a", 0), sketch("b", 10), sketch("c", 9, 4), sketch("d", 30)]);
    expect(parts).toEqual({ ok: false, reason: expect.stringMatching(/height/) });
  });

  it("offers smooth walls from three sketches on, and keeps the choice only on a loft", () => {
    const loft = (count: number, extra: Partial<WorkplaneShape> = {}) => canonicalizeShape({ ...sketch("loft", 0, 30), sketchProfile: undefined, sketchOperation: undefined, groupOperation: "loft", groupedShapes: Array.from({ length: count }, (_, index) => sketch(`p${index}`, index * 10)), ...extra } as WorkplaneShape);
    expect([2, 3].map((count) => offersSmoothLoft(loft(count)))).toEqual([false, true]);
    expect(loft(3, { sketchLoftSmooth: true }).sketchLoftSmooth).toBe(true);
    expect("sketchLoftSmooth" in loft(3, { sketchLoftSmooth: false })).toBe(false);
    expect("sketchLoftSmooth" in loft(3, { sketchLoftSmooth: true, groupOperation: "hull" })).toBe(false);
  });

  it("refuses anything but sketch bodies lying flat", () => {
    expect(canSketchLoft([sketch("a", 0)])).toBe(false);
    expect(canSketchLoft([sketch("a", 0), { ...sketch("b", 10), sketchProfile: undefined }])).toBe(false);
    expect(canSketchLoft([sketch("a", 0), sketch("b", 10, 2, { sketchOperation: "revolve" })])).toBe(false);
    expect(canSketchLoft([sketch("a", 0), sketch("b", 10, 2, { hole: true })])).toBe(false);
    const tipped = sketchLoftParts([sketch("a", 0), sketch("b", 10, 2, { rotationX: 90 })]);
    expect(tipped.ok).toBe(false);
    // A small tilt counts either way round, what many turns leave over does not (#3012).
    for (const rotationX of [0.3, 359.7]) expect(canSketchLoft([sketch("a", 0), sketch("b", 10, 2, { rotationX })])).toBe(false);
    for (const rotationX of [0.06, 359.94]) expect(canSketchLoft([sketch("a", 0), sketch("b", 10, 2, { rotationX })])).toBe(true);
    // Turned about the vertical is fine.
    expect(canSketchLoft([sketch("a", 0), sketch("b", 10, 2, { rotation: 45 })])).toBe(true);
  });

  it("treats the loft as one body, as a hull: one colour, the hull's guide section, not opened for the edge tool", () => {
    const loft = { ...sketch("loft", 0, 30), sketchProfile: undefined, groupOperation: "loft", groupedShapes: [sketch("a", 0), sketch("b", 28)] } as WorkplaneShape;
    expect(groupShowsPartColors(loft)).toBe(false);
    expect(canToggleGroupColors(loft)).toBe(false);
    expect(colorForParts(loft, "#ff0000")).toBe("#ff0000");
    expect(guideSectionForShape(loft)).toBe("intersection");
    expect(restoreGroupedChildrenForEdges(loft)).toEqual([{ shape: loft, scope: [] }]);
  });
});
