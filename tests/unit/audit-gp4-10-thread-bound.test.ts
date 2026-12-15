import { describe, expect, it } from "vitest";
import { outsideThreadBoundOutline } from "@/lib/threadSolid";

function isNonDecreasingZ(points: Array<[number, number]>) {
  // Points from index 1 (bottom-right) up to length - 2 (top-right) must climb monotonically in z.
  for (let i = 1; i < points.length - 2; i += 1) {
    if (points[i + 1][1] < points[i][1] - 1e-9) return false;
  }
  return true;
}

describe("audit gp4-10: outsideThreadBoundOutline on short chamfered threads", () => {
  it("intersects both chamfers cleanly when zLow >= zHigh on a short rod", () => {
    const outline = outsideThreadBoundOutline(
      { major: 3, height: 3, chamfer: 1, chamferLow: 1, pitch: 1, shaftBottom: 0 },
      0,
      true,
    );
    expect(isNonDecreasingZ(outline)).toBe(true);
    expect(outline).toEqual([
      [0, 0],
      [2, 0],
      [3.5, 1.5],
      [2, 3],
      [0, 3],
    ]);
  });

  it("clamps a single top chamfer that reaches past bottom on a short screw shaft", () => {
    const outline = outsideThreadBoundOutline(
      { major: 3, height: 1.5, chamfer: 1, chamferLow: 0, pitch: 1, shaftBottom: 0 },
      0,
      false,
    );
    expect(isNonDecreasingZ(outline)).toBe(true);
    expect(outline).toEqual([
      [0, 0],
      [3.5, 0],
      [2, 1.5],
      [0, 1.5],
    ]);
  });

  it("matches the previous outline on a normal tall rod with both chamfers", () => {
    const outline = outsideThreadBoundOutline(
      { major: 3, height: 12, chamfer: 1, chamferLow: 1, pitch: 1, shaftBottom: 0 },
      0,
      true,
    );
    expect(outline).toEqual([
      [0, 0],
      [2, 0],
      [4, 2],
      [4, 10],
      [2, 12],
      [0, 12],
    ]);
  });
});
