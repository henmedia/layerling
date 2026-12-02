import { describe, expect, it } from "vitest";
import { cad, thread, body } from "./helpers/threadHarness";

/*
 * Round 15, the exact body of a nut with much play: the limits of its chamfers and its collar did not count the play, the
 * bore's mouth came out past the flats or the collar, and the kernel cut the body's ends away with it. And a tapped hole
 * stored with the frame of before (round its top mouth only) is cut as wide as its measures say.
 */
describe("the exact body of a nut with play (round 15)", () => {
  const measures = (shape: ReturnType<typeof thread>) => {
    const solid = body(shape);
    const box = cad.getBoundingBox(solid);
    return { valid: cad.isValid(solid), height: box.ymax - box.ymin, width: box.xmax - box.xmin, depth: box.zmax - box.zmin, solids: Math.max(1, cad.getSubShapes(solid, "solid").length) };
  };

  it("keeps an M2 nut whole at 1.5 mm play with its chamfers at their limit", () => {
    const nut = measures(thread({ threadRole: "nut", threadDiameter: 2, threadPitch: 0.4, threadClearance: 1.5, threadChamfer: 99 }));
    expect(nut.valid).toBe(true);
    expect(nut.solids).toBe(1);
    expect(nut.height).toBeCloseTo(1.6, 6);
    expect(nut.depth).toBeCloseTo(4, 6);
  });

  it("keeps an M3 nut's collar round the bore's mouth", () => {
    const nut = measures(thread({ threadRole: "nut", threadDiameter: 3, threadPitch: 0.5, threadClearance: 1.5, threadChamfer: 99, threadCollarHeight: 2, threadCollarDiameter: 0 }));
    expect(nut.valid).toBe(true);
    expect(nut.solids).toBe(1);
    expect(nut.height).toBeCloseTo(2.4 + 2, 6);
  });

  it("cuts a hole stored with its former frame as wide as its measures say", () => {
    const fields = { threadRole: "bore" as const, hole: true, threadDiameter: 6, threadPitch: 1, threadClearance: 0, threadChamfer: 0.1, threadChamferBottom: 0.9, height: 12 };
    const now = measures(thread(fields));
    const stored = measures({ ...thread(fields), width: 6.2, depth: 6.2, size: 6.2 });
    expect(now.width).toBeCloseTo(6 + 2 * 0.9, 3);
    expect(stored.width).toBeCloseTo(now.width, 6);
    expect(stored.depth).toBeCloseTo(now.depth, 6);
  });
});
