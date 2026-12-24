import { describe, expect, it } from "vitest";
import { tapeLengthMoverOf, tapeLengthRefusalText, tapeSegmentLengths, type TapeModel, type ThreeState } from "@/components/workplane/ViewportOverlays";
import { tapeLengthMcpRefusal, tapeLengthMover } from "@/lib/tapeLengthEdit";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, more: Partial<WorkplaneShape> = {}): WorkplaneShape => ({
  id, name: id, kind: "box", color: "#d41721", x: 0, z: 0, elevation: 0, size: 20, width: 20, depth: 20, height: 20, rotation: 0, ...more,
});
const bodies = (...shapes: WorkplaneShape[]) => ({ shapes, selectedIds: [] as string[] });
const model: TapeModel = {
  points: [
    { id: "p1", x: 0, y: 20, z: 0, attachment: { shapeId: "a", normalized: [0, 0.5, 0] } },
    { id: "p2", x: 40, y: 20, z: 0, attachment: { shapeId: "b", normalized: [0, 0.5, 0] } },
  ],
  segments: [{ id: "s", startId: "p1", endId: "p2" }],
  startPointId: null,
  hover: null,
};

/** A body hidden after it was measured: its measurement still stands in the view, and a typed length moved it unseen. */
describe("Package 85: a typed tape length and a hidden body", () => {
  it("does not move the hidden body, and says which one it is", () => {
    const hidden = bodies(box("a"), box("b", { hidden: true }));
    expect(tapeLengthMoverOf(model, "s", hidden)).toEqual({ refusal: "hidden", shapeId: "b" });
    // The one at the first point moves when only that is selected, as with a locked body.
    expect(tapeLengthMoverOf(model, "s", { ...hidden, selectedIds: ["a"] })).toEqual({ shapeId: "a", movesEnd: false });
    // And a body that is locked as well is named as that: showing it would not be enough.
    expect(tapeLengthMoverOf(model, "s", bodies(box("a"), box("b", { hidden: true, locked: true })))).toEqual({ refusal: "locked", shapeId: "b" });
  });

  it("still measures from a hidden body to one that shows", () => {
    expect(tapeLengthMoverOf(model, "s", bodies(box("a", { hidden: true }), box("b")))).toEqual({ shapeId: "b", movesEnd: true });
    expect(tapeLengthMover({ startShapeId: "a", endShapeId: null, wholeEdge: false }, () => ({ hidden: true }), [])).toEqual({ refusal: "hidden", shapeId: "a" });
  });

  it("says so at the label, and to MCP in English, which is not told that anything would move", () => {
    expect(tapeLengthRefusalText("hidden", "Lid")).toBe("“Lid” is hidden, so a typed length does not move it. Show it first.");
    expect(tapeLengthMcpRefusal("hidden", "Lid")).toBe('"Lid" is hidden, so a typed length does not move it; show it first');
    const state = { shapeGroup: { children: [] }, shapeMeshes: new Map() } as unknown as ThreeState;
    const free = { ...model, points: model.points.map(({ attachment, ...point }) => (void attachment, point)) };
    expect(tapeSegmentLengths(state, free, bodies(box("b", { hidden: true })))[0]).toEqual({ id: "s", length: 40 });
  });
});
