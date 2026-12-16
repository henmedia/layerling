import { describe, expect, it } from "vitest";
import { addFreehandStroke, freehandStroke } from "@/lib/sketchFreehand";
import { orderedPaths } from "@/lib/sketchPaths";
import type { SketchProfile } from "@/types/layerling";

let counter = 0;
const createId = (prefix: string) => `${prefix}-${(counter += 1)}`;
const options = { tolerance: 0.5, closeReach: 3 };

function along(from: { x: number; z: number }, to: { x: number; z: number }, steps: number) {
  return Array.from({ length: steps + 1 }, (_, index) => ({
    x: from.x + ((to.x - from.x) * index) / steps,
    z: from.z + ((to.z - from.z) * index) / steps,
  }));
}

describe("audit gp5-21: freehand open-end joining respects construction vs outline segments", () => {
  it("joins a solid freehand stroke onto an outline open end that also has a construction line attached", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: 0, z: 0, mode: "corner" },
        { id: "b", x: 40, z: 0, mode: "corner" },
        { id: "c", x: 40, z: 30, mode: "corner" },
        { id: "h", x: 0, z: -20, mode: "corner" },
      ],
      segments: [
        { id: "ab", startId: "a", endId: "b", kind: "line" },
        { id: "bc", startId: "b", endId: "c", kind: "line" },
        // Construction helper meeting open outline end "a".
        { id: "ha", startId: "h", endId: "a", kind: "line", construction: true },
      ],
    };
    const stroke = freehandStroke(along({ x: 40.4, z: 30.2 }, { x: 0.3, z: 0.2 }, 60), options, createId)!;
    expect(stroke.closed).toBe(false);
    const added = addFreehandStroke(profile, stroke, 3);
    expect(added.joined).toBe(2);
    expect(added.closed).toBe(true);
    const closedOutlines = orderedPaths(added.profile).filter((path) => path.closed);
    expect(closedOutlines).toHaveLength(1);
  });

  it("does not snap a solid freehand stroke onto a construction line's free end", () => {
    const profile: SketchProfile = {
      points: [
        { id: "c1", x: 0, z: 0, mode: "corner" },
        { id: "c2", x: 40, z: 0, mode: "corner" },
      ],
      segments: [{ id: "cs", startId: "c1", endId: "c2", kind: "line", construction: true }],
    };
    const stroke = freehandStroke(along({ x: 1.5, z: 1.5 }, { x: 1.5, z: 35 }, 60), options, createId)!;
    const startBefore = { ...stroke.points[0] };
    const added = addFreehandStroke(profile, stroke, 3);
    expect(added.joined).toBe(0);
    const addedStart = added.profile.points.find((point) => point.id === stroke.points[0].id)!;
    expect(addedStart.x).toBeCloseTo(startBefore.x, 3);
    expect(addedStart.z).toBeCloseTo(startBefore.z, 3);
  });

  it("joins a construction freehand stroke onto a construction-only open end, not an outline open end", () => {
    const profile: SketchProfile = {
      points: [
        { id: "s1", x: 0, z: 0, mode: "corner" },
        { id: "s2", x: 30, z: 0, mode: "corner" },
        { id: "c1", x: 2, z: 0, mode: "corner" },
        { id: "c2", x: 2, z: -20, mode: "corner" },
      ],
      segments: [
        { id: "solid", startId: "s1", endId: "s2", kind: "line" },
        { id: "const", startId: "c1", endId: "c2", kind: "line", construction: true },
      ],
    };
    // Starts at (0.5, 0) — closer to outline end s1 (0, 0) than construction end c1 (2, 0), both within reach 3.
    const stroke = freehandStroke(along({ x: 0.5, z: 0 }, { x: 0.5, z: 30 }, 60), { ...options, construction: true }, createId)!;
    const added = addFreehandStroke(profile, stroke, 3);
    expect(added.joined).toBe(1);
    const joinedSegment = added.profile.segments.find((segment) => segment.id === stroke.segments[0].id)!;
    expect([joinedSegment.startId, joinedSegment.endId]).toContain("c1");
  });
});
