import { afterEach, describe, expect, it, vi } from "vitest";
import { solveOnto } from "@/lib/meshSurfaceTopology";
import type { AnalyticSurface, V3 } from "@/lib/meshSurfaceFit";

/*
 * Audit gp33-11: the tip of a cone that stands on a plane (or on a second tip, or on a ball) lies on the common axis.
 * The two surfaces were replaced by the curve they touch along, a cylinder round the axis and a plane square to it;
 * with no distance from the axis that pair looked as if it touched too, and was replaced by itself without end.
 *
 * An endless loop in one call cannot be stopped by the test's own time limit, so the count of its comparisons is capped.
 */
const abs = Math.abs;
function capped<T>(run: () => T, limit = 100_000): T {
  let calls = 0;
  vi.spyOn(Math, "abs").mockImplementation((value: number) => {
    calls += 1;
    if (calls > limit) throw new Error("solveOnto does not end");
    return abs(value);
  });
  return run();
}

afterEach(() => vi.restoreAllMocks());

const Z: V3 = [0, 0, 1];
const cone = (axis: V3, degrees: number): AnalyticSurface => ({ kind: "cone", apex: [0, 0, 0], axis, halfAngle: (degrees * Math.PI) / 180 });
const plane: AnalyticSurface = { kind: "plane", normal: Z, offset: 0 };

describe("audit gp33-11: a cone's tip on another surface", () => {
  const pairs: Record<string, AnalyticSurface[]> = {
    "a cone standing on a plane": [cone(Z, 30), plane],
    "a plane under a cone": [plane, cone(Z, 30)],
    "two cones tip to tip": [cone(Z, 35), cone([0, 0, -1], 20)],
    "a cone standing on a ball": [cone(Z, 30), { kind: "sphere", center: [0, 0, -10], radius: 10 }],
    "a cone on a plane with the two cuts of its side": [plane, cone(Z, 30), { kind: "plane", normal: [1, 0, 0], offset: 0 }, { kind: "plane", normal: [0, 1, 0], offset: 0 }],
  };
  for (const [name, surfaces] of Object.entries(pairs)) {
    it(`comes to an end for ${name} and keeps the tip where it is`, () => {
      const solved = capped(() => solveOnto([0, 0, 0], surfaces, 0.002));
      expect(solved).not.toBeNull();
      expect(Math.max(...solved!.map(abs))).toBeLessThan(1e-9);
    });
  }

  it.each([
    ["a plane", plane],
    ["a second tip", cone([0, 0, -1], 20)],
    ["a ball", { kind: "sphere", center: [0, 0, -10], radius: 10 }],
  ] as [string, AnalyticSurface][])("sets a point on the axis a hair above or below a tip on %s onto the tip", (_, other) => {
    for (const height of [0.0015, -0.0015, 0.0019]) expect(capped(() => solveOnto([0, 0, height], [cone(Z, 30), other], 0.002))).toEqual([0, 0, 0]);
    // Not from further off than a point may move.
    expect(capped(() => solveOnto([0, 0, 0.0015], [cone(Z, 30), other], 0.002, 0.001))).not.toEqual([0, 0, 0]);
  });

  it("does not take a point on the axis to a tip the other surface does not pass through", () => {
    const solved = capped(() => solveOnto([0, 0, 0.5], [cone(Z, 30), { kind: "plane", normal: Z, offset: 0.5 }], 0.002));
    expect(solved === null || abs(solved[2] - 0.5) < 1e-6).toBe(true);
  });

  it("still moves a point onto the circle where a rounded edge runs into the flat beside it", () => {
    // A torus of 10/3 lies on the plane at its top along the circle of radius 10: the point keeps its distance from the
    // axis, and its height is the plane's.
    const ring: AnalyticSurface = { kind: "torus", center: [0, 0, 0], axis: Z, major: 10, minor: 3 };
    const top: AnalyticSurface = { kind: "plane", normal: Z, offset: 3 };
    const solved = capped(() => solveOnto([10.0005, 0, 3], [ring, top], 0.002));
    expect(solved).toEqual([10.0005, 0, 3]);
    // And a cylinder still meets the plane square to it in its circle.
    const wall: AnalyticSurface = { kind: "cylinder", origin: [0, 0, 0], axis: Z, radius: 10 };
    const corner = capped(() => solveOnto([10.001, 0, 3.001], [wall, top], 0.002));
    expect(corner![0]).toBeCloseTo(10, 6);
    expect(corner![2]).toBeCloseTo(3, 6);
  });
});
