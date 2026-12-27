import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths, orientedOpenPath, preserveOpenPathDirections } from "@/lib/sketchCadProfile";
import { sampledPath } from "@/lib/sketchStroke";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp40-02: preserveOpenPathDirections keeps direction on multi-curve open paths", () => {
  it("preserves path direction and exact curve geometry when deleting an anchor line leaves backwards curves", () => {
    // Open path running p0 -> p1 -> p2 -> p3, anchored by forward straight s0 (p0->p1),
    // while curves c1 and c2 were stored backwards (p2->p1 and p3->p2).
    const before: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 10, z: 0, handleIn: { x: 13, z: 4 } },
        { id: "p2", x: 20, z: 5, handleOut: { x: 17, z: 2 }, handleIn: { x: 24, z: 9 } },
        { id: "p3", x: 30, z: 0, handleOut: { x: 27, z: -3 } },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "c1", startId: "p2", endId: "p1", kind: "bezier" },
        { id: "c2", startId: "p3", endId: "p2", kind: "bezier" },
      ],
      stroke: { width: 3, align: "center", join: "round", cap: "flat", side: "left" },
    };

    const beforeOriented = orientedOpenPath(orderedCadSketchPaths(before)[0], before.segments);
    expect(beforeOriented.points.map((p) => p.id)).toEqual(["p0", "p1", "p2", "p3"]);

    // Sample the original c1 + c2 portion in forward direction (p1 -> p2 -> p3) before editing.
    const expectedTail = sampledPath({
      id: "tail",
      points: beforeOriented.points.slice(1),
      steps: beforeOriented.steps.slice(1),
      closed: false,
    });

    // Delete s0 and p0.
    const afterRaw: SketchProfile = {
      ...before,
      points: before.points.slice(1),
      segments: before.segments.slice(1),
    };
    const preserved = preserveOpenPathDirections(before, afterRaw);
    const afterOriented = orientedOpenPath(orderedCadSketchPaths(preserved)[0], preserved.segments);

    // Direction must stay p1 -> p2 -> p3 so the one-sided stroke does not flip left <-> right.
    expect(afterOriented.points.map((p) => p.id)).toEqual(["p1", "p2", "p3"]);

    // Sampled curve geometry must match the original curves bit-for-bit (within float64 tolerance).
    const actualTail = sampledPath(afterOriented);
    expect(actualTail.length).toBe(expectedTail.length);
    for (let i = 0; i < expectedTail.length; i += 1) {
      expect(actualTail[i].x).toBeCloseTo(expectedTail[i].x, 9);
      expect(actualTail[i].z).toBeCloseTo(expectedTail[i].z, 9);
    }
  });

  it("does not mutate handles on a locked point in a multi-curve open path", () => {
    const before: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 10, z: 0, handleIn: { x: 13, z: 4 } },
        { id: "p2", x: 20, z: 5, locked: true, handleOut: { x: 17, z: 2 }, handleIn: { x: 24, z: 9 } },
        { id: "p3", x: 30, z: 0, handleOut: { x: 27, z: -3 } },
      ],
      segments: [
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "c1", startId: "p2", endId: "p1", kind: "bezier" },
        { id: "c2", startId: "p3", endId: "p2", kind: "bezier" },
      ],
      stroke: { width: 3, align: "center", join: "round", cap: "flat", side: "left" },
    };
    const afterRaw: SketchProfile = {
      ...before,
      points: before.points.slice(1),
      segments: before.segments.slice(1),
    };
    const preserved = preserveOpenPathDirections(before, afterRaw);
    const p2 = preserved.points.find((p) => p.id === "p2")!;
    expect(p2.handleOut).toEqual({ x: 17, z: 2 });
    expect(p2.handleIn).toEqual({ x: 24, z: 9 });
  });
});
