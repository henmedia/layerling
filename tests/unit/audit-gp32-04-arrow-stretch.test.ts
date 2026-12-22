import { describe, expect, it } from "vitest";
import { arrowOutlinePoints } from "@/lib/arrowShape";
import { groupedShape, restoreGroupedChildren } from "@/lib/editorBooleans";
import { scaleShapesByPercent } from "@/lib/scaleByPercent";
import { canonicalizeShape } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/** An arrow is its shaft and head in millimetres: stretched with a group or scaled, they have to go with the box. */
const arrow = (more: Partial<WorkplaneShape> = {}): WorkplaneShape => canonicalizeShape({
  id: "arrow-1", name: "Arrow", kind: "arrow", color: "#d97706", x: 5, z: -4, elevation: 0, size: 40, width: 40, depth: 20, height: 3, rotation: 0, ...more,
} as WorkplaneShape);
const plate = canonicalizeShape({ id: "plate-1", name: "Box", kind: "box", color: "#336699", x: 0, z: 0, elevation: 0, size: 80, width: 80, depth: 70, height: 3, rotation: 0 } as WorkplaneShape);

const cases: Record<string, Partial<WorkplaneShape>> = {
  straight: {},
  double: { arrowDouble: true, arrowShaft: 5, arrowHead: 9 },
  curved: { arrowStyle: "curved", depth: 40 },
  oval: { arrowStyle: "curved", depth: 26, arrowShaft: 5, arrowHead: 9, arrowHeadWidth: 11, arrowReverse: true },
};
const expectOutline = (shape: WorkplaneShape, from: WorkplaneShape, sx: number, sz: number) => {
  const wanted = arrowOutlinePoints(from);
  const got = arrowOutlinePoints(shape);
  expect(got.length).toBe(wanted.length);
  got.forEach((point, index) => {
    expect(point.x).toBeCloseTo(wanted[index].x * sx, 6);
    expect(point.y).toBeCloseTo(wanted[index].y * sz, 6);
  });
};

describe("Audit gp32-04: an arrow keeps its form when its group or itself is resized", () => {
  for (const [name, fields] of Object.entries(cases)) {
    it(`${name}: opened out of a stretched group it is the arrow the group showed`, () => {
      const start = arrow(fields);
      const group = groupedShape([plate, start])!;
      for (const [sx, sz] of [[1.5, 1.5], [1.5, 1.4], [0.6, 1.3]]) {
        const opened = restoreGroupedChildren({ ...group, width: group.width * sx, depth: group.depth * sz });
        expectOutline(opened.find((shape) => shape.kind === "arrow")!, start, sx, sz);
      }
      // Turned a quarter, its length lies along the group's depth.
      const turned = groupedShape([plate, arrow({ ...fields, rotation: 90 })])!;
      const opened = restoreGroupedChildren({ ...turned, width: turned.width * 1.5, depth: turned.depth * 0.8 });
      expectOutline(opened.find((shape) => shape.kind === "arrow")!, start, 0.8, 1.5);
      // An untouched group gives back the settings as they were.
      const same = restoreGroupedChildren(group).find((shape) => shape.kind === "arrow")!;
      expect([same.arrowShaft, same.arrowHead, same.arrowHeadWidth]).toEqual([start.arrowShaft, start.arrowHead, start.arrowHeadWidth]);
    });

    it(`${name}: scaled by a percentage it is the same arrow, larger or smaller`, () => {
      const start = arrow(fields);
      for (const percent of [50, 150]) {
        const result = scaleShapesByPercent([start], percent, "each", () => 1000);
        if (!result.ok) throw new Error(result.reason);
        expectOutline(canonicalizeShape({ ...start, ...result.patches[0].patch }), start, percent / 100, percent / 100);
      }
    });
  }
});
