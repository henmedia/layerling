import { describe, expect, it } from "vitest";
import { LID_DEFAULTS, slidePlan, slideWall } from "@/lib/lidTool";

describe("Audit gp5-33: slideWall collinear disjoint outline edges", () => {
  it("does not treat a disjoint collinear flange edge as crossing the opening hull", () => {
    // 60x40 box with a 10 mm side flange on the right whose back edge lies at y = 17,
    // collinear with the opening's back edge [-27, 17]..[27, 17] but 3 mm outside it.
    const outline: [number, number][] = [
      [-30, -20],
      [30, -20],
      [30, 10],
      [40, 10],
      [40, 17],
      [30, 17],
      [30, 20],
      [-30, 20],
    ];
    const opening: [number, number][] = [
      [-27, -17],
      [27, -17],
      [27, 17],
      [-27, 17],
    ];

    expect(slideWall([outline], opening, -17)).toBeCloseTo(3, 6);

    const plan = slidePlan(
      () => ({ outline: [outline], opening: [opening] }),
      { ...LID_DEFAULTS, type: "slide", thickness: 3, gap: 0.2 },
      30,
      29.7,
    );
    expect("error" in plan).toBe(false);
    if (!("error" in plan)) {
      expect(plan.wall).toBeCloseTo(3, 6);
    }
  });

  it("still returns 0 when an outline edge actually crosses or touches the opening hull", () => {
    const outline: [number, number][] = [
      [-30, -20],
      [30, -20],
      [30, 20],
      [-30, 20],
    ];
    // Opening touches the right outer wall at x = 30
    const touching: [number, number][] = [
      [-27, -17],
      [30, -17],
      [30, 17],
      [-27, 17],
    ];
    expect(slideWall([outline], touching, -17)).toBe(0);
  });
});
