import { describe, expect, it } from "vitest";
import { orderedCadSketchPaths, orientedOpenPath } from "@/lib/sketchCadProfile";
import { curveStretches, curveThroughPoints } from "@/lib/sketchCurveThroughPoints";
import type { SketchPoint, SketchProfile } from "@/types/layerling";

describe("Audit gp40-02: curveThroughPoints preserves open-path direction, locked points, and outer curves", () => {
  it("keeps the oriented direction of an open one-sided stroked line instead of flipping the anchor segment", () => {
    const profile: SketchProfile = {
      points: [
        { id: "p0", x: 0, z: 0 },
        { id: "p1", x: 10, z: 0 },
        { id: "p2", x: 20, z: 6 },
        { id: "p3", x: 30, z: 0 },
      ],
      segments: [
        // Anchor segment s0 runs p0 -> p1; s1 and s2 were drawn backwards (majority backwards).
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p2", endId: "p1", kind: "line" },
        { id: "s2", startId: "p3", endId: "p2", kind: "line" },
      ],
      stroke: { width: 3, align: "center", join: "round", cap: "flat", side: "left" },
    };
    const beforeDir = orientedOpenPath(orderedCadSketchPaths(profile)[0], profile.segments).points.map((p) => p.id);
    expect(beforeDir).toEqual(["p0", "p1", "p2", "p3"]);

    const result = curveThroughPoints(profile, ["p0", "p1", "p2", "p3"]);
    expect(result).not.toBeNull();
    const afterDir = orientedOpenPath(orderedCadSketchPaths(result!.profile)[0], result!.profile.segments).points.map((p) => p.id);
    expect(afterDir).toEqual(beforeDir);
    // All drawn points keep their exact coordinates.
    for (const beforePt of profile.points) {
      const afterPt = result!.profile.points.find((p) => p.id === beforePt.id)!;
      expect(afterPt.x).toBe(beforePt.x);
      expect(afterPt.z).toBe(beforePt.z);
    }
  });

  it("skips locked stretches while still curving an unlocked outline selected alongside", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a0", x: 0, z: 0 },
        { id: "a1", x: 10, z: 5, locked: true },
        { id: "a2", x: 20, z: 0 },
        { id: "b0", x: 0, z: 30 },
        { id: "b1", x: 10, z: 35 },
        { id: "b2", x: 20, z: 30 },
      ],
      segments: [
        { id: "sa0", startId: "a0", endId: "a1", kind: "line" },
        { id: "sa1", startId: "a1", endId: "a2", kind: "line" },
        { id: "sb0", startId: "b0", endId: "b1", kind: "line" },
        { id: "sb1", startId: "b1", endId: "b2", kind: "line" },
      ],
    };
    // Only locked stretch selected -> nothing to curve.
    expect(curveStretches(profile, ["a0", "a1", "a2"])).toHaveLength(0);
    expect(curveThroughPoints(profile, ["a0", "a1", "a2"])).toBeNull();

    // Both outlines selected -> locked outline stays untouched, unlocked outline curves.
    const result = curveThroughPoints(profile, ["a0", "a1", "a2", "b0", "b1", "b2"]);
    expect(result).not.toBeNull();
    expect(result!.count).toBe(3);
    const a1 = result!.profile.points.find((p) => p.id === "a1")!;
    expect(a1.handleIn).toBeUndefined();
    expect(a1.handleOut).toBeUndefined();
    expect(result!.profile.segments.find((s) => s.id === "sa0")!.kind).toBe("line");
    expect(result!.profile.segments.find((s) => s.id === "sb0")!.kind).toBe("bezier");
    expect(result!.profile.segments.find((s) => s.id === "sb1")!.kind).toBe("bezier");
  });

  it("does not overwrite outer curves' handles when both ends conflict or a T-junction occupies both slots", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 10, handleIn: { x: -8, z: 5 } },
        { id: "p0", x: 0, z: 0, handleOut: { x: -3, z: 8 } },
        { id: "p1", x: 10, z: 5 },
        { id: "p2", x: 20, z: 0, handleOut: { x: 23, z: 8 } },
        { id: "b", x: 30, z: 10, handleIn: { x: 28, z: 5 } },
      ],
      segments: [
        { id: "outer1", startId: "p0", endId: "a", kind: "bezier" },
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
        { id: "outer2", startId: "p2", endId: "b", kind: "bezier" },
      ],
    };
    const result = curveThroughPoints(profile, ["p0", "p1", "p2"]);
    // Neither forward nor backward can avoid clobbering an outer curve's handle -> must not corrupt either.
    expect(result).toBeNull();

    // T-junction at p0 where two outer curves occupy BOTH handleIn and handleOut of p0:
    const tProfile: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 10, handleIn: { x: -8, z: 5 } },
        { id: "c", x: -10, z: -10, handleOut: { x: -8, z: -5 } },
        { id: "p0", x: 0, z: 0, handleOut: { x: -3, z: 8 }, handleIn: { x: -3, z: -8 } },
        { id: "p1", x: 10, z: 5 },
        { id: "p2", x: 20, z: 0 },
      ],
      segments: [
        { id: "outerOut", startId: "p0", endId: "a", kind: "bezier" },
        { id: "outerIn", startId: "c", endId: "p0", kind: "bezier" },
        { id: "s0", startId: "p0", endId: "p1", kind: "line" },
        { id: "s1", startId: "p1", endId: "p2", kind: "line" },
      ],
    };
    const tResult = curveThroughPoints(tProfile, ["p0", "p1", "p2"]);
    expect(tResult).toBeNull();
  });
});
