import { describe, expect, it } from "vitest";
import { boxFrameArcSteps, createBoxFrameGeometry } from "@/lib/boxFrame";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { propertyUsesLengthUnit } from "@/components/workplane/ShapeInspector";
import type { WorkplaneShape } from "@/types/layerling";

/* What Antigravity's review of PR #2442 and #2443 (box frame from 0, frame on a Rounded box) found in the app's own code. */

function shape(kind: WorkplaneShape["kind"], extra: Partial<WorkplaneShape> = {}): WorkplaneShape {
  return { id: `test-${kind}`, name: kind, kind, x: 0, z: 0, elevation: 0, size: 30, width: 30, depth: 30, height: 20, rotation: 0, color: "#ff8800", ...extra } as WorkplaneShape;
}

describe("box frame on a Rounded box, review round 1", () => {
  it("scales the openings of a framed Rounded box by a percentage as it does a Box's", () => {
    const frame = { boxFrame: true, boxFrameX: 20, boxFrameY: 30, boxFrameZ: 12, width: 30, depth: 40, height: 20 };
    for (const kind of ["box", "roundedBox"] as const) {
      const result = scaleShapesByPercent([shape(kind, frame)], 200, "together", () => 1000);
      expect(result.ok).toBe(true);
      if (!result.ok) return;
      expect(result.patches[0].patch).toMatchObject({ boxFrameX: 40, boxFrameY: 60, boxFrameZ: 24 });
    }
  });

  it("shows the four opening-corner sliders in the workspace's length unit", () => {
    for (const key of ["boxFrameX", "boxFrameInnerRadius", "boxFrameInnerTop", "boxFrameInnerFront", "boxFrameInnerSide"]) {
      expect(propertyUsesLengthUnit(key), key).toBe(true);
    }
  });

  it("draws the rounded outer corners of a frame without the mesh kernel by the Rounded box's Quality", () => {
    const frame = { x: 10, y: 10, z: 10, radii: [6, 6, 6, 6] as [number, number, number, number] };
    const low = createBoxFrameGeometry(30, 20, 40, frame, 2).getAttribute("position").count;
    const high = createBoxFrameGeometry(30, 20, 40, frame, 16).getAttribute("position").count;
    expect(high).toBeGreaterThan(low);
    // A plain Box (no Quality) keeps the count from the radius.
    expect(createBoxFrameGeometry(30, 20, 40, frame).getAttribute("position").count).toBeGreaterThan(0);
  });

  it("steps a frame's corner arcs as the Rounded box's own outline does (review round 2)", () => {
    // Flat ends: Quality steps a quarter; rounded ends: twice that, and 1 at Quality 1; no Quality: from the radius.
    expect([2, 4, 8, 16].map((q) => boxFrameArcSteps(6, {}, q))).toEqual([2, 4, 8, 16]);
    expect([2, 4, 8, 16].map((q) => boxFrameArcSteps(6, { ends: [2, 2] }, q))).toEqual([4, 8, 16, 32]);
    expect(boxFrameArcSteps(6, { ends: [2, 2] }, 1)).toBe(1);
    expect(boxFrameArcSteps(6, {})).toBe(12);
  });
});
