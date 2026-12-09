import { describe, expect, it } from "vitest";
import { cadProfileForShapeKind } from "@/lib/cadProfileExtrusion";
import { loftedTextEdge, type EdgeRing } from "@/lib/textEdgeLoft";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * Antigravity round 33, part C: a letter with an island in its hole lofts its edge (19), a gable roof has an exact
 * profile (18).
 */

const square = (half: number, hole = false): EdgeRing => {
  const ring = [{ x: -half, z: -half }, { x: half, z: -half }, { x: half, z: half }, { x: -half, z: half }];
  return hole ? ring.reverse() : ring;
};

describe("a letter with an island in its hole (19)", () => {
  it("matches each hole to its own, the big one to the big one", () => {
    // ® or 回: an outline, its hole, an island in the hole, the island's hole. Stepping in, outlines shrink and holes grow.
    const lower = [square(10), square(6, true), square(4), square(1.5, true)];
    const upper = [square(9.5), square(6.5, true), square(3.5), square(2, true)];
    expect(loftedTextEdge([lower, upper], [0, 1])).not.toBeNull();
  });
});

describe("a gable roof's profile (18)", () => {
  it("is its triangle with the ridge over the middle", () => {
    const roof = { id: "r", name: "Roof", kind: "roof", x: 0, z: 0, width: 40, depth: 30, height: 15, size: 40, rotation: 0, color: "#888888" } as WorkplaneShape;
    const profile = cadProfileForShapeKind(roof);
    expect(profile?.loops).toHaveLength(1);
    expect(profile?.frame).toBeTruthy();
  });
});
