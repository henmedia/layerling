import { describe, expect, it } from "vitest";
import { shapeMeshFootprint } from "@/components/SketchWorkspace";
import { makeShapeFromAsset } from "@/lib/shapeCatalog";
import { shapeDefaultsAsset } from "@/lib/shapeDefaults";
import { createShapedCylinderGeometry, rimArc, shapedCylinderPlan, shapedHeightForEdge, type ShapedCylinderFields } from "@/lib/shapedCylinder";
import type { WorkplaneShape } from "@/types/layerling";

/** Thirty-fifth whole-project check, package 01: the shaped cylinder (Discussion #3065). */

/** The box of a mesh, and how much of its two faces, seen from above, lies folded over. */
function measured(width: number, depth: number, height: number, fields: ShapedCylinderFields) {
  const geometry = createShapedCylinderGeometry(width, height, depth, fields);
  geometry.computeBoundingBox();
  const { min, max } = geometry.boundingBox!;
  const at = geometry.getAttribute("position");
  const n = geometry.getAttribute("normal");
  let folded = 0;
  for (let i = 0; i < at.count; i += 3) {
    const area = ((at.getZ(i + 1) - at.getZ(i)) * (at.getX(i + 2) - at.getX(i)) - (at.getX(i + 1) - at.getX(i)) * (at.getZ(i + 2) - at.getZ(i))) / 2;
    const up = n.getY(i) + n.getY(i + 1) + n.getY(i + 2);
    if (Math.abs(up) > 1e-3 && area * up < 0) folded += Math.abs(area);
  }
  return { width: max.x - min.x, depth: max.z - min.z, height: max.y - min.y, folded: folded / (width * depth) };
}

describe("a long shaped cylinder", () => {
  it.each([
    ["a tapered oval", 209.76, 35.17, 15.35, { shapedTop: -4.13, shapedTopRim: 1.37, shapedSide: 84, shapedWidest: 88 }],
    ["a long full one", 31.65, 272.51, 9.4, { shapedTop: 0.48, shapedTopRim: 3.6, shapedBottomRim: 3.5, shapedSide: -7, shapedWidest: 80, shapedFullness: 85 }],
    ["a dome with a flat back", 93.66, 19.59, 3.7, { shapedBottomMode: "mirror", shapedTopRim: 1.23, shapedBottomRim: 0.15, shapedSide: 58, shapedWidest: 77 }],
    ["a plain long oval", 29.96, 285.45, 22.92, { shapedTop: 6.16, shapedTopRim: 2.67 }],
    ["a long bean", 11.75, 116.57, 4.43, { shapedTopRim: 0.33, shapedBottomRim: 0.22, shapedSide: -47, shapedWidest: 56, shapedFullness: 48 }],
  ] as const)("fills its box at its tight ends, and no face folds over there: %s", (_, width, depth, edge, fields) => {
    const height = shapedHeightForEdge({ width, depth }, fields, edge);
    const body = measured(width, depth, height, fields);
    expect(Math.abs(body.width - width)).toBeLessThan(0.02);
    expect(Math.abs(body.depth - depth)).toBeLessThan(0.02);
    expect(Math.abs(body.height - height)).toBeLessThan(0.01);
    expect(body.folded).toBeLessThan(1e-5);
  });
});

describe("the rim of a deep dish", () => {
  it("touches the face: the search for the place no longer swings past it to and fro", () => {
    const fields = { shapedTop: -59.55, shapedTopRim: 32.93, shapedBottomRim: 40.08 };
    const plan = shapedCylinderPlan({ width: 85, depth: 85.62, height: 69 }, { ...fields, shapedBottom: 29.24 });
    const face = { bulge: plan.top, outline: plan.outline };
    for (const r of [plan.topRim, 25, 33]) for (const p of plan.outer) {
      const arc = rimArc(face, p, p.into, r);
      expect(Math.hypot(arc.x - arc.cx - r * arc.nx, arc.z - arc.cz - r * arc.nz)).toBeLessThan(1e-5);
    }
  });
});

describe("the triangles of a large shaped cylinder", () => {
  const made = (width: number, depth: number, fields: ShapedCylinderFields) => {
    const height = shapedHeightForEdge({ width, depth }, fields, width * 0.3);
    return { plan: shapedCylinderPlan({ width, depth, height }, fields), count: createShapedCylinderGeometry(width, height, depth, fields).getAttribute("position").count / 3 };
  };
  const ring = (width: number, share = 0.3): ShapedCylinderFields => ({ shapedTop: width * share, shapedBottomMode: "mirror", shapedTopRim: width * 0.1, shapedBottomRim: width * 0.1, shapedWall: width * 0.15 });

  it("stay under the 20,000 that some tools take, and a small body keeps all of its own", () => {
    for (const width of [60, 90, 120, 160, 200]) for (const depth of [width, width * 0.6]) expect(made(width, depth, ring(width)).count).toBeLessThan(20_000);
    expect(made(40, 40, { shapedTop: 4, shapedTopRim: 1.5, shapedBottomRim: 1 }).plan.chord).toBe(0.01);
  });

  it("get fewer little by little while a slider moves, never at once", () => {
    const steps = [
      Array.from({ length: 141 }, (_, i) => made(40 + i, 40 + i, ring(40 + i)).plan),
      Array.from({ length: 121 }, (_, i) => made(120, 120, ring(120, i / 400)).plan),
      Array.from({ length: 61 }, (_, i) => made(120, 100, { shapedTop: -25, shapedTopRim: 3, shapedBottomRim: 3, shapedSide: 10 - i }).plan),
    ];
    for (const plans of steps) {
      expect(Math.max(...plans.map(({ chord }) => chord))).toBeGreaterThan(0.012);
      for (let i = 1; i < plans.length; i += 1) {
        expect(Math.abs(Math.log(plans[i].chord / plans[i - 1].chord))).toBeLessThan(0.12);
        expect(Math.abs(plans[i].outer.length - plans[i - 1].outer.length)).toBeLessThanOrEqual(8);
      }
    }
  }, 60_000);
});

describe("a shaped cylinder under a sketch", () => {
  const asset = shapeDefaultsAsset("shapedCylinder")!;
  const seen = (fields: Partial<WorkplaneShape>) => {
    const outline = shapeMeshFootprint({ ...makeShapeFromAsset(asset), id: "s", x: 0, z: 0, ...fields } as WorkplaneShape);
    if (!outline?.outlineD) return null;
    const loops = outline.outlineD.split("M ").filter(Boolean).map((loop) => (loop.match(/-?\d*\.?\d+(?:e[-+]?\d+)?/gi) ?? []).map(Number));
    const box = (axis: number) => { const values = loops.flat().filter((_, i) => i % 2 === axis); return [Math.min(...values), Math.max(...values)]; };
    return { loops: loops.length, x: box(0), z: box(1) };
  };

  it("is round like a cylinder while its outline is, whatever its bottom does", () => {
    // Before, a bottom bulging out left a dot of 4 mm, one dished in a ring, and a rim took the outline in.
    for (const fields of [{}, { shapedBottom: 3 }, { shapedBottom: -3 }, { shapedBottomRim: 4 }, { width: 160, depth: 160, size: 160, height: 55, shapedTop: 20, shapedBottomMode: "mirror" }] as const) expect(seen(fields)).toBeNull();
  });

  it("shows its own outline and its opening, turned and mirrored as it stands, however large it is", () => {
    const near = (loops: number, x: number[], z: number[], fields: Partial<WorkplaneShape>) => {
      const found = seen(fields)!;
      expect(found.loops).toBe(loops);
      [...x, ...z].forEach((value, i) => expect([...found.x, ...found.z][i]).toBeCloseTo(value, 1));
    };
    near(2, [-60, 60], [-60, 60], { width: 120, depth: 120, size: 120, height: 27, shapedTop: 12, shapedBottomMode: "follow", shapedWall: 20 });
    near(1, [-30, 30], [-20, 20], { width: 60, depth: 40, shapedSide: -60, shapedBottom: 4 });
    near(2, [-5, 25], [-30, 30], { x: 10, width: 60, depth: 30, shapedWall: 5, shapedSide: -30, rotation: 90, mirrorZ: true });
  });
});
