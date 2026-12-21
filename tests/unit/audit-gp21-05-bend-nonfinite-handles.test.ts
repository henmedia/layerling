import { describe, expect, it } from "vitest";
import { bendSegmentHandles, bendSketchSegment } from "@/lib/sketchSegmentBend";
import type { SketchProfile } from "@/types/layerling";

describe("Audit gp21-05: bendSegmentHandles rejects non-finite handle inputs", () => {
  it("returns null instead of NaN handles when handleOut or handleIn is non-finite", () => {
    expect(
      bendSegmentHandles(
        { x: 0, z: 0 },
        { x: 10, z: 0 },
        { x: 5, z: 4 },
        { handleOut: { x: Number.NaN, z: 0 }, handleIn: { x: 7, z: 0 }, t: 0.5 },
      ),
    ).toBeNull();
    expect(
      bendSegmentHandles(
        { x: 0, z: 0 },
        { x: 10, z: 0 },
        { x: 5, z: 4 },
        { handleOut: { x: 3, z: 0 }, handleIn: { x: 7, z: Number.POSITIVE_INFINITY }, t: 0.5 },
      ),
    ).toBeNull();
  });

  it("returns null from bendSketchSegment when an already-curved segment has a non-finite handle", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner", handleOut: { x: Number.NaN, z: 0 } },
        { id: "b", x: 10, z: 0, mode: "corner", handleIn: { x: 7, z: 0 } },
      ],
      segments: [{ id: "s1", startId: "a", endId: "b", kind: "bezier" }],
    };
    expect(bendSketchSegment(profile, "s1", { x: 5, z: 4 }, 0.5)).toBeNull();
  });

  it("still bends valid curved segments identically", () => {
    const res = bendSegmentHandles(
      { x: 0, z: 0 },
      { x: 12, z: 0 },
      { x: 6, z: 6 },
      { handleOut: { x: 4, z: 0 }, handleIn: { x: 8, z: 0 }, t: 0.5 },
    );
    expect(res).not.toBeNull();
    expect(res!.handleOut.x).toBeCloseTo(4, 9);
    expect(res!.handleOut.z).toBeCloseTo(8, 9);
    expect(res!.handleIn.x).toBeCloseTo(8, 9);
    expect(res!.handleIn.z).toBeCloseTo(8, 9);
  });
});
