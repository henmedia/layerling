import { describe, expect, it } from "vitest";
import { arrowMeasures, arrowOutlinePoints, arrowStylePatch, createArrowGeometry, maxArrowHead, maxArrowHeadWidth } from "@/lib/arrowShape";
import { libraryShapeAssets, makeShapeFromAsset } from "@/lib/shapeCatalog";
import { guideSectionForShape } from "@/lib/guideLinks";
import { mcpArrowStyleChange } from "@/lib/mcpShapeSettings";
import { shapeDefaultsFromShape } from "@/lib/shapeDefaults";
import type { WorkplaneShape } from "@/types/layerling";

/** The arrow (Discussion #2961): its outline fills its box, stays one closed simple piece at any setting. */

const asset = libraryShapeAssets.find((entry) => entry.kind === "arrow")!;
const arrow = (fields: Partial<WorkplaneShape> = {}) => ({ ...makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }), ...fields }) as WorkplaneShape;

function extent(points: Array<{ x: number; y: number }>) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minY: Math.min(...ys), maxY: Math.max(...ys) };
}

/** Whether two sides of the closed outline cross. */
function crosses(points: Array<{ x: number; y: number }>) {
  const side = (a: number, b: number, c: number) => (points[b].x - points[a].x) * (points[c].y - points[a].y) - (points[b].y - points[a].y) * (points[c].x - points[a].x);
  const n = points.length;
  for (let i = 0; i < n; i += 1) {
    for (let j = i + 2; j < n; j += 1) {
      if (i === 0 && j === n - 1) continue;
      const a = i;
      const b = (i + 1) % n;
      const c = j;
      const d = (j + 1) % n;
      if (side(a, b, c) * side(a, b, d) < -1e-9 && side(c, d, a) * side(c, d, b) < -1e-9) return true;
    }
  }
  return false;
}

/** Every edge of the mesh is shared by two triangles. */
function watertight(shape: WorkplaneShape) {
  const position = createArrowGeometry(shape).getAttribute("position");
  const key = (i: number) => [position.getX(i), position.getY(i), position.getZ(i)].map((v) => v.toFixed(4)).join();
  const edges = new Map<string, number>();
  for (let i = 0; i < position.count; i += 3) {
    for (const [a, b] of [[i, i + 1], [i + 1, i + 2], [i + 2, i]]) {
      const name = [key(a), key(b)].sort().join("|");
      edges.set(name, (edges.get(name) ?? 0) + 1);
    }
  }
  return [...edges.values()].every((count) => count === 2);
}

describe("the arrow (Discussion #2961)", () => {
  it("starts straight, 40 x 20 x 3, filling its box", () => {
    const shape = arrow();
    expect([shape.width, shape.depth, shape.height]).toEqual([40, 20, 3]);
    expect(extent(arrowOutlinePoints(shape))).toEqual({ minX: -20, maxX: 20, minY: -10, maxY: 10 });
    expect(guideSectionForShape(shape)).toBe("arrow");
  });

  it("stays one closed, simple piece over the settings, straight and curved", () => {
    for (const double of [false, true]) {
      for (const reverse of [false, true]) {
        for (const fields of [{}, { arrowStyle: "curved" as const, depth: 20, width: 20 }, { arrowStyle: "curved" as const, width: 60, depth: 60 }]) {
          for (const arrowAngle of [10, 90, 180, 340]) {
            for (const [arrowShaft, arrowHead, arrowHeadWidth] of [[0.1, 0.5, 0.2], [8, 12, 10], [1000, 1000, 1000]]) {
              const shape = arrow({ ...fields, arrowDouble: double, arrowReverse: reverse, arrowAngle, arrowShaft, arrowHead, arrowHeadWidth });
              const points = arrowOutlinePoints(shape);
              expect(crosses(points), JSON.stringify({ fields, double, reverse, arrowAngle, arrowShaft })).toBe(false);
              expect(watertight(shape)).toBe(true);
              const { minX, maxX, minY, maxY } = extent(points);
              expect(maxX - minX).toBeLessThanOrEqual(shape.width + 1e-6);
              expect(maxY - minY).toBeLessThanOrEqual(shape.depth! + 1e-6);
            }
          }
        }
      }
    }
  });

  it("keeps the head of a curved arrow inside the circle and its bore open", () => {
    const shape = arrow({ arrowStyle: "curved", width: 40, depth: 40, arrowHeadWidth: 100 });
    expect(arrowMeasures(shape).headWidth).toBe(maxArrowHeadWidth(40));
    const radii = arrowOutlinePoints(shape).map((p) => Math.hypot(p.x, p.y));
    expect(Math.max(...radii)).toBeCloseTo(20, 6);
    expect(Math.min(...radii)).toBeGreaterThan(0);
  });

  it("keeps the arrow's size when it switches style and back", () => {
    const straight = arrow();
    const curved = arrow(arrowStylePatch(straight, "curved"));
    expect(curved.arrowStyle).toBe("curved");
    expect([curved.width, curved.depth]).toEqual([40, 40]);
    expect(arrowMeasures(curved).shaft).toBeLessThan(arrowMeasures(curved).headWidth);
    const back = { ...curved, ...arrowStylePatch(curved, "straight") };
    expect(back.width).toBe(40);
    expect(back.depth).toBe(arrowMeasures(curved).headWidth);
  });

  it("starts a curved arrow as a circle from whatever single size is asked for", () => {
    const start = (fields: Record<string, unknown>) => {
      const shape = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, { arrowStyle: "curved", ...fields });
      return [shape.width, shape.depth];
    };
    expect(start({})).toEqual([40, 40]);
    expect(start({ width: 50 })).toEqual([50, 50]);
    expect(start({ depth: 30 })).toEqual([30, 30]);
    expect(start({ width: 50, depth: 30 })).toEqual([50, 30]);
  });

  it("moves the box along when update_object changes the style, and keeps what the request names", () => {
    const straight = arrow();
    expect(mcpArrowStyleChange(straight, { arrowStyle: "curved" })).toMatchObject({ width: 40, depth: 40 });
    expect(mcpArrowStyleChange(straight, { arrowStyle: "curved", width: 6 })).toMatchObject({ width: 6, depth: 6 });
    expect(mcpArrowStyleChange(straight, { arrowStyle: "curved", arrowShaft: 2 }).arrowShaft).toBe(2);
    const curved = arrow(arrowStylePatch(straight, "curved"));
    expect(mcpArrowStyleChange(curved, { arrowStyle: "straight" }).depth).toBe(arrowMeasures(curved).headWidth);
    expect(mcpArrowStyleChange(curved, { arrowStyle: "curved" })).toEqual({});
    expect(mcpArrowStyleChange(curved, {})).toEqual({});
  });

  it("ends the head's slider where the head stops growing", () => {
    for (const fields of [{ arrowDouble: true }, { arrowStyle: "curved" as const, width: 40, depth: 40, arrowDouble: true, arrowAngle: 40 }]) {
      const shape = arrow(fields);
      expect(arrowMeasures({ ...shape, arrowHead: 1000 }).head).toBeCloseTo(maxArrowHead(shape), 9);
    }
  });

  it("comes back from its shape defaults in the size it was saved with, a circle and an oval", () => {
    for (const arrowStyle of ["straight", "curved"] as const) {
      for (const [width, depth] of [[40, 20], [40, 40], [40, 30], [40, 60], [60, 20], [60, 60], [60, 40]]) {
        const saved = shapeDefaultsFromShape(arrow({ arrowStyle, width, depth })) ?? {};
        const next = makeShapeFromAsset(asset, { x: 0, z: 0, elevation: 0 }, saved);
        expect([next.arrowStyle, next.width, next.depth]).toEqual([arrowStyle, width, depth]);
      }
    }
    // The circle every curved arrow starts as needs no size of its own.
    expect(shapeDefaultsFromShape(arrow({ arrowStyle: "curved", width: 40, depth: 40 }))).toEqual({ arrowStyle: "curved" });
  });
});
