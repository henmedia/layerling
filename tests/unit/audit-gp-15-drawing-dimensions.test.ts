import { describe, expect, it } from "vitest";
import {
  dimensionValue,
  drawingDimensionPrimitives,
  drawingSnapTargets,
  type DimensionView,
} from "@/lib/drawingDimensions";

describe("audit-gp-15 drawingDimensions", () => {
  it("drawingSnapTargets skips lines with NaN or Infinity coordinates", () => {
    const view: DimensionView = {
      id: "F",
      projection: {
        width: 20,
        height: 10,
        lines: [
          { a: [-10, -5], b: [10, -5], hidden: false },
          { a: [10, -5], b: [10, 5], hidden: false },
          { a: [Number.NaN, 0], b: [5, 0], hidden: false },
          { a: [0, 0], b: [Number.POSITIVE_INFINITY, 0], hidden: false },
        ],
      },
      holes: [],
    };
    const targets = drawingSnapTargets(view);
    for (const pt of targets.points) {
      expect(Number.isFinite(pt[0])).toBe(true);
      expect(Number.isFinite(pt[1])).toBe(true);
    }
    for (const edge of targets.edges) {
      expect(Number.isFinite(edge.a[0]) && Number.isFinite(edge.a[1])).toBe(true);
      expect(Number.isFinite(edge.b[0]) && Number.isFinite(edge.b[1])).toBe(true);
    }
  });

  it("dimensionValue rejects Infinity", () => {
    expect(dimensionValue({ kind: "horizontal", a: [0, 0], b: [Number.POSITIVE_INFINITY, 0] })).toBeNull();
    expect(dimensionValue({ kind: "diameter", a: [0, 0], b: [5, 0] }, Number.POSITIVE_INFINITY)).toBeNull();
  });

  it("drawingDimensionPrimitives returns empty instead of NaN when aligned a === b or at/value is non-finite", () => {
    const proj = { width: 20, height: 10 };
    expect(
      drawingDimensionPrimitives(proj, {
        id: "d1",
        view: "F",
        kind: "aligned",
        a: [5, 5],
        b: [5, 5],
        at: 4,
        value: 10,
      }),
    ).toEqual([]);
    expect(
      drawingDimensionPrimitives(proj, {
        id: "d2",
        view: "F",
        kind: "horizontal",
        a: [0, 0],
        b: [10, 0],
        at: Number.NaN,
      }),
    ).toEqual([]);
  });
});
