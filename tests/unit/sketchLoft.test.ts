import { describe, expect, it, vi } from "vitest";
import { canSketchLoft, MAX_LOFT_SKETCHES, offersSmoothLoft, rebuildSketchLoft, sketchLoftParts } from "@/lib/sketchLoft";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import { colorForParts, canToggleGroupColors, groupShowsPartColors } from "@/lib/groupColors";
import { guideSectionForShape } from "@/lib/guideLinks";
import { cloneAsGroupChild, restoreGroupedChildren, restoreGroupedChildrenForEdges } from "@/lib/editorBooleans";
import type { WorkplaneShape } from "@/types/layerling";

const built = vi.hoisted(() => ({ heights: [] as number[] }));
// The kernel's part is tests/e2e/cadSketchLoftThrough.e2e.ts; here only where the body goes.
vi.mock("@/lib/editorSketchCad", () => ({
  cadShapeFromSketchLoft: async (sections: Array<{ place: { x: number; z: number; y: number } }>) => {
    built.heights = sections.map(({ place }) => place.y);
    const [low, high] = [Math.min(...built.heights), Math.max(...built.heights)];
    return { id: "body", name: "body", kind: "mesh", color: "#888888", x: sections[0].place.x, z: sections[0].place.z, elevation: low, size: 10, width: 10, depth: 10, height: high - low, rotation: 0 };
  },
}));

const square = {
  points: [[0, 0], [10, 0], [10, 10], [0, 10]].map(([x, z], index) => ({ id: `p${index}`, x, z })),
  segments: [0, 1, 2, 3].map((index) => ({ id: `s${index}`, kind: "line" as const, startId: `p${index}`, endId: `p${(index + 1) % 4}` })),
};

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

  it("builds a loft that was laid down since again where it lies (Discussion #3164)", async () => {
    const ribs = [sketch("a", 0), sketch("b", 20), sketch("c", 58)].map((part) => canonicalizeShape({ ...part, sketchProfile: square } as WorkplaneShape));
    for (const turn of [{ rotationX: 90 }, { rotationX: 270, rotation: 30 }, { rotationZ: 90 }, { rotationX: 180 }, { rotationX: 40, rotation: 10, rotationZ: 25 }]) {
      const loft = canonicalizeShape({
        ...sketch("loft", 12, 60), x: 7, z: -5, sketchProfile: undefined, sketchOperation: undefined, groupOperation: "loft", sketchLoftSmooth: true,
        groupedBaseWidth: 10, groupedBaseDepth: 10, groupedBaseHeight: 60, groupedShapes: ribs.map((part) => cloneAsGroupChild(part, 0, 0, 0)), ...turn,
      } as WorkplaneShape);
      const parts = restoreGroupedChildren(loft);
      const again = await rebuildSketchLoft(loft, parts);
      expect(again.failureNotice, JSON.stringify(turn)).toBeUndefined();
      expect(built.heights.map((y) => y - built.heights[0])).toEqual([0, 21, 60].map((y) => expect.closeTo(y, 3)));
      expect(again.group?.sketchLoftSmooth).toBe(true);
      const places = (shapes: WorkplaneShape[]) => shapes.map((part) => [part.x, (part.elevation ?? 0) + part.height / 2, part.z]);
      expect(places([again.group!])).toEqual(places([loft]).map((spot) => spot.map((value) => expect.closeTo(value, 2))));
      expect(places(restoreGroupedChildren(again.group!))).toEqual(places(parts).map((spot) => spot.map((value) => expect.closeTo(value, 2))));
    }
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
