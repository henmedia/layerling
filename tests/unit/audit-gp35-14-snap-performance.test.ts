import { describe, expect, it } from "vitest";
import { constructionCrossings } from "@/lib/sketchConstruction";
import type { SketchPoint, SketchProfile, SketchSegment } from "@/types/layerling";

describe("Audit gp35-14: constructionCrossings fast path", () => {
  it("returns empty immediately when there are no straight construction segments", () => {
    const n = 500;
    const points: SketchPoint[] = Array.from({ length: n }, (_, i) => {
      const a = (i * 2 * Math.PI) / n;
      return { id: `p${i}`, x: Math.cos(a) * 50, z: Math.sin(a) * 50 };
    });
    const segments: SketchSegment[] = Array.from({ length: n }, (_, i) => ({
      id: `s${i}`,
      startId: `p${i}`,
      endId: `p${(i + 1) % n}`,
      kind: "line",
    }));
    let pointReads = 0;
    const countedPoints = new Proxy(points, {
      get(target, prop, receiver) {
        if (typeof prop === "string" && /^\d+$/.test(prop)) pointReads += 1;
        return Reflect.get(target, prop, receiver);
      },
    });
    expect(constructionCrossings({ points: countedPoints, segments })).toEqual([]);
    // Without the early check in 26469f020b, constructionCrossings maps all 500 points into pointById first.
    expect(pointReads).toBe(0);

    // Curved construction segments alone also produce no straight crossings.
    const curvedConstruction: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 0, handleOut: { x: 0, z: 5 } },
        { id: "b", x: 10, z: 0, handleIn: { x: 0, z: 5 } },
        { id: "c", x: 0, z: -10 },
        { id: "d", x: 0, z: 10 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "bezier", construction: true },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
    };
    expect(constructionCrossings(curvedConstruction)).toEqual([]);

    // A single straight construction segment with no other straight lines produces no crossings.
    const singleConstruction: SketchProfile = {
      points: [{ id: "a", x: 0, z: 0 }, { id: "b", x: 10, z: 0 }],
      segments: [{ id: "s1", startId: "a", endId: "b", kind: "line", construction: true }],
    };
    expect(constructionCrossings(singleConstruction)).toEqual([]);
  });

  it("still finds crossings when a straight construction segment crosses a solid or construction line", () => {
    const profile: SketchProfile = {
      points: [
        { id: "a", x: -10, z: 0 },
        { id: "b", x: 10, z: 0 },
        { id: "c", x: 0, z: -10 },
        { id: "d", x: 0, z: 10 },
      ],
      segments: [
        { id: "s1", startId: "a", endId: "b", kind: "line", construction: true },
        { id: "s2", startId: "c", endId: "d", kind: "line" },
      ],
    };
    expect(constructionCrossings(profile)).toEqual([{ x: 0, z: 0 }]);
  });
});
