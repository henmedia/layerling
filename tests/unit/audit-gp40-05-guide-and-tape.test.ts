import { describe, expect, it } from "vitest";
import { guideLineIntersections, noteToGuideLine } from "@/lib/guideLines";
import { distanceBetweenElements } from "@/lib/tapeElements";

describe("guideLines & tapeElements audit gp40-05", () => {
  it("finds crossings of short valid perpendicular guide lines and skips long nearly-parallel ones", () => {
    const shortA = { x: 0, y: 0, z: -1e-5, x2: 0, y2: 0, z2: 1e-5 };
    const shortB = { x: -1e-5, y: 0, z: 0, x2: 1e-5, y2: 0, z2: 0 };
    expect(noteToGuideLine({ kind: "line", ...shortA })).not.toBeNull();
    expect(guideLineIntersections([shortA, shortB])).toEqual([{ x: 0, y: 0, z: 0 }]);

    // Long segments tilted by 1e-12 rad (~nearly collinear) must not yield a spurious crossing.
    const longA = { x: 0, y: 0, z: -1000, x2: 0, y2: 0, z2: 1000 };
    const longB = { x: 0, y: 0, z: -1000, x2: 1e-9, y2: 0, z2: 1000 };
    expect(guideLineIntersections([longA, longB])).toEqual([]);
  });

  it("handles an empty line path in distanceBetweenElements without throwing", () => {
    const result = distanceBetweenElements(
      { kind: "line", at: [0, 0, 0], path: [] },
      { kind: "line", at: [3, 4, 0], path: [[3, 4, 0], [3, 4, 10]] },
    );
    expect(result.distance).toBe(0);
    expect(result.to).toEqual([3, 4, 0]);
  });
});
