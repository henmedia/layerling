import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { moveDimensionHolds } from "@/lib/moveDimensionLines";

const body = (id: string, x: number, z: number, elevation = 0) => ({ id, x, z, elevation, height: 20 });

describe("the way shown at a moved body (gp35-07)", () => {
  const way = { deltaX: 9, deltaZ: -4, items: [{ id: "a", startX: 1, startZ: 0 }, { id: "b", startX: 40, startZ: 5 }] };

  it("holds while every body stands at its end, whatever else changed", () => {
    expect(moveDimensionHolds(way, [body("a", 10, -4), body("b", 49, 1), body("c", 0, 0)])).toBe(true);
    // Coordinates are tidied when they are kept, and a body may grow on the spot.
    expect(moveDimensionHolds(way, [{ ...body("a", 10.0004, -4), height: 30 }, body("b", 49, 1)])).toBe(true);
  });

  it("goes once the move is undone, a body was moved otherwise, or is gone", () => {
    expect(moveDimensionHolds(way, [body("a", 1, 0), body("b", 40, 5)])).toBe(false);
    expect(moveDimensionHolds(way, [body("a", 10, -4), body("b", 50, 1)])).toBe(false);
    expect(moveDimensionHolds(way, [body("a", 10, -4)])).toBe(false);
  });

  it("measures a lift along its axis, at the middle of the body", () => {
    const lift = { deltaX: 0, deltaZ: 0, items: [], lift: { axis: { x: 0.6, y: 0.8, z: 0 }, delta: 10, items: [{ id: "a", centerX: 1, centerY: 10, centerZ: 0 }] } };
    expect(moveDimensionHolds(lift, [body("a", 7, 0, 8)])).toBe(true);
    expect(moveDimensionHolds(lift, [body("a", 1, 0, 0)])).toBe(false);
  });

  it("is asked by the view each time the bodies change, before the page is drawn", () => {
    const view = readFileSync(resolve(__dirname, "../../apps/web/src/components/WorkplaneViewport.tsx"), "utf8");
    const at = view.indexOf("!moveDimensionHolds(session, shapes)");
    expect(at).toBeGreaterThan(0);
    expect(view.slice(at - 200, at)).toContain("useLayoutEffect(");
    expect(view.slice(at, at + 120)).toContain("[clearMoveDimensions, shapes]");
  });
});
