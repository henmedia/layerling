import { describe, expect, it } from "vitest";
import { normalizeLidOptions, slidePlan, slidePlate, slideWall } from "@/lib/lidTool";

type Point = [number, number];

describe("audit gp30-02: slidePlate stays inside concave outline recesses", () => {
  it("does not expand the plate outside a concave corner cutout that worked before PR #2945", () => {
    // 60x40 box with an 8x8 back-right corner cutout; convex 5-sided opening 2 mm inside every wall.
    const outline: Point[][] = [[[-30, -20], [30, -20], [30, 12], [22, 12], [22, 20], [-30, 20]]];
    const opening: Point[] = [[-28, -18], [28, -18], [28, 3], [13, 18], [-28, 18]];
    expect(slideWall(outline, opening, -18)).toBeCloseTo(2, 6);

    const plate = slidePlate(opening, outline);
    expect(slideWall(outline, plate, -18)).toBeGreaterThanOrEqual(2 - 1e-3);

    const plan = slidePlan(
      (z) => ({ outline, opening: z > 2 ? [opening] : [] }),
      normalizeLidOptions({ type: "slide" }),
      30,
      29.7,
    );
    expect("error" in plan).toBe(false);
    if (!("error" in plan)) {
      expect(plan.wall).toBeCloseTo(2, 6);
      expect(plan.depth).toBeGreaterThan(0.8);
    }
  });

  it("does not thin the wall at a concave side recess when pockets stay clear of it", () => {
    // 60x40 box with a 3 mm back-right recess (x > 27, y > 12); two pockets whose hull keeps >= 2 mm wall everywhere.
    const outline: Point[][] = [[[-30, -20], [30, -20], [30, 12], [27, 12], [27, 20], [-30, 20]]];
    const pockets: Point[][] = [[[-28, -18], [28, -18], [28, 6], [-28, 6]], [[-28, 10], [20, 10], [20, 18], [-28, 18]]];
    const plan = slidePlan(
      (z) => ({ outline, opening: z > 2 ? pockets : [] }),
      normalizeLidOptions({ type: "slide" }),
      30,
      29.7,
    );
    expect("error" in plan).toBe(false);
    if (!("error" in plan)) {
      expect(plan.wall).toBeGreaterThanOrEqual(2 - 1e-3);
    }
  });

  it("still squares shaped pockets inside convex boxes and keeps clockwise hulls stable", () => {
    const boxOutline: Point[][] = [[[-30, -20], [30, -20], [30, 20], [-30, 20]]];
    const pocketHull: Point[] = [[-26, -12], [-22, -16], [26, -15], [26, 12], [-26, 16]];
    const plate = slidePlate(pocketHull, boxOutline);
    // Squared to [-26..26] x [-16..16]
    expect(plate).toHaveLength(4);
    expect(slideWall(boxOutline, plate, -16)).toBeCloseTo(4, 6);

    // Clockwise circle passed directly to slidePlate does not falsely trigger the >2% expansion threshold.
    const circle = (r: number) => Array.from({ length: 48 }, (_, i): Point => {
      const a = (2 * Math.PI * i) / 48;
      return [r * Math.cos(a), r * Math.sin(a)];
    });
    const cw = [...circle(23)].reverse();
    expect(slidePlate(cw, [circle(25)])).toEqual(cw);
  });
});
