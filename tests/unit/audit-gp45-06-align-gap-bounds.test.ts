import { describe, expect, it } from "vitest";
import { distributedShapesForSelection } from "@/lib/alignDistribute";
import type { WorkplaneShape } from "@/types/layerling";

const box = (id: string, x: number): WorkplaneShape => ({
  id,
  name: id,
  kind: "box",
  color: "#0098c7",
  hole: false,
  x,
  z: 0,
  elevation: 0,
  size: 20,
  width: 20,
  depth: 20,
  height: 20,
  rotation: 0,
  rotationX: 0,
  rotationZ: 0,
});

describe("GP45-06: align equal-gaps keeps shape coordinates finite and bounded", () => {
  it("refuses non-finite or overflowing gaps instead of setting shape positions to Infinity", () => {
    const shapes = [box("a", 0), box("b", 30), box("c", 60)];
    for (const badGap of [1e308, Number.POSITIVE_INFINITY, Number.NaN, -1]) {
      const result = distributedShapesForSelection(shapes, shapes, null, "x", null, badGap);
      expect(result.moved, `gap=${badGap}`).toBe(0);
      expect(result.nextShapes.every((s) => Number.isFinite(s.x) && Number.isFinite(s.z) && Number.isFinite(s.elevation ?? 0))).toBe(true);
    }

    // Normal gaps still work identically.
    const normal = distributedShapesForSelection(shapes, shapes, null, "x", null, 5);
    expect(normal.moved).toBe(2);
    expect(normal.nextShapes.map((s) => s.x)).toEqual([0, 25, 50]);
  });
});
