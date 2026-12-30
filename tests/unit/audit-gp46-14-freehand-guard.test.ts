import { describe, expect, it } from "vitest";
import { freehandStroke } from "@/lib/sketchFreehand";

function makeIdGen() {
  let n = 0;
  return (prefix: string) => `${prefix}-${++n}`;
}

describe("Audit gp46-14: freehandStroke resampling cap prevents OOM/hang when zoomed far in", () => {
  it("handles huge strokes at minimum tolerance quickly without exhausting memory", () => {
    const start = performance.now();
    const stroke = freehandStroke(
      [
        { x: 0, z: 0 },
        { x: 500, z: 0 },
        { x: 500, z: 500 },
      ],
      { tolerance: 1e-4, closeReach: 0.01 },
      makeIdGen(),
    );
    const elapsedMs = performance.now() - start;
    expect(stroke).not.toBeNull();
    expect(stroke!.points.length).toBeGreaterThanOrEqual(3);
    expect(stroke!.segments.length).toBe(stroke!.points.length - 1);
    expect(elapsedMs).toBeLessThan(1000);
  });

  it("handles NaN/negative tolerance and non-finite stroke lengths safely", () => {
    const res = freehandStroke(
      [{ x: 0, z: 0 }, { x: 20, z: 0 }, { x: 20, z: 20 }],
      { tolerance: Number.NaN, closeReach: Number.NaN },
      makeIdGen(),
    );
    expect(res).not.toBeNull();
    expect(res!.points.every((p) => Number.isFinite(p.x) && Number.isFinite(p.z))).toBe(true);

    const huge = freehandStroke(
      [{ x: -1e308, z: 0 }, { x: 1e308, z: 0 }],
      { tolerance: 0.5, closeReach: 3 },
      makeIdGen(),
    );
    expect(huge).toBeNull();
  });
});
