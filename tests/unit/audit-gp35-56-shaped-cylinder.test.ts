import { describe, expect, it } from "vitest";
import { createShapedCylinderGeometry, rimArc, shapedCylinderPlan, shapedHeightForEdge, type ShapedCylinderFields } from "@/lib/shapedCylinder";

/** Thirty-fifth whole-project check, package 56: shaped cylinder mesh triangle cap, rim smoothness, and exact-solid height alignment. */

function build(width: number, depth: number, edge: number, fields: ShapedCylinderFields) {
  const height = shapedHeightForEdge({ width, depth }, fields, edge);
  const plan = shapedCylinderPlan({ width, depth, height }, fields);
  const geometry = createShapedCylinderGeometry(width, height, depth, fields);
  geometry.computeBoundingBox();
  const triangles = geometry.getAttribute("position").count / 3;
  return { height, plan, geometry, triangles };
}

function arcTop(arc: ReturnType<typeof rimArc>, into: { x: number; z: number }, r: number) {
  const back = arc.nx * into.x + arc.nz * into.z;
  if (r === 0 || back <= 0) return arc.lift;
  const ex = arc.nx - back * into.x;
  const ez = arc.nz - back * into.z;
  return arc.middle + (r * arc.ny) / Math.hypot(ex, arc.ny, ez);
}

describe("Audit gp35-56: shaped cylinder mesh cap, smoothness, and exact-height alignment", () => {
  it("keeps written-out triangles under 20,000 on large rings, thin walls, and 400-500 mm bodies", () => {
    for (const rim of [0, 0.1, 0.5, 2.5, 3.0, 20.0]) {
      const made = build(160, 140, 50, {
        shapedTop: 20, shapedBottomMode: "mirror", shapedWall: 25, shapedSide: -60, shapedTopRim: rim, shapedBottomRim: rim,
      });
      expect(made.triangles, `160x140 bean ring rim=${rim}`).toBeLessThan(20_000);
    }
    expect(build(160, 160, 50, {
      shapedTop: 20, shapedBottomMode: "mirror", shapedWall: 0.5, shapedSide: -30, shapedTopRim: 8, shapedBottomRim: 8,
    }).triangles).toBeLessThan(20_000);
    expect(build(400, 400, 120, {
      shapedTop: 120, shapedBottomMode: "mirror", shapedWall: 60, shapedSide: -50, shapedTopRim: 40, shapedBottomRim: 40,
    }).triangles).toBeLessThan(20_000);
    expect(build(500, 500, 150, {
      shapedTop: 150, shapedBottomMode: "mirror", shapedWall: 75, shapedSide: 100, shapedTopRim: 50, shapedBottomRim: 50,
    }).triangles).toBeLessThan(20_000);
  }, 30_000);

  it("changes mesh fineness by less than 12% per 0.1 mm rim step, including across rim 0 -> 0.1", () => {
    const planFor = (width: number, depth: number, edge: number, fields: ShapedCylinderFields) => {
      const height = shapedHeightForEdge({ width, depth }, fields, edge);
      return shapedCylinderPlan({ width, depth, height }, fields);
    };
    const sweeps = [
      Array.from({ length: 41 }, (_, i) => planFor(160, 140, 50, {
        shapedTop: 20, shapedBottomMode: "mirror", shapedWall: 25, shapedSide: -60, shapedTopRim: i / 10, shapedBottomRim: i / 10,
      })),
      Array.from({ length: 21 }, (_, i) => planFor(500, 450, 150, {
        shapedTop: 50, shapedBottomMode: "mirror", shapedWall: 60, shapedSide: -50, shapedTopRim: i / 10, shapedBottomRim: i / 10,
      })),
    ];
    for (const plans of sweeps) {
      for (let i = 1; i < plans.length; i += 1) {
        expect(Math.abs(Math.log(plans[i].chord / plans[i - 1].chord)), `rim step ${(i - 1) / 10} -> ${i / 10}`).toBeLessThan(0.12);
        expect(Math.abs(plans[i].outer.length - plans[i - 1].outer.length), `outer step ${(i - 1) / 10} -> ${i / 10}`).toBeLessThanOrEqual(8);
      }
    }
  }, 30_000);

  it("keeps plan and mesh height aligned with the continuous outline peak when coarsened or off-corner", () => {
    const cases: Array<[string, number, number, number, ShapedCylinderFields]> = [
      ["300x200 s-50 ring", 300, 200, 90, {
        shapedTop: 90, shapedBottomMode: "mirror", shapedWall: 45, shapedSide: -50, shapedTopRim: 30, shapedBottomRim: 30,
      }],
      ["399.8x399.8 bean ring", 399.8, 399.8, 150, {
        shapedTop: 156.1, shapedBottomMode: "mirror", shapedWall: 119.4, shapedSide: -59.4, shapedWidest: 76.1, shapedTopRim: 98.2, shapedBottomRim: 2.1,
      }],
      ["349.7x349.7 bean ring rim=0", 349.7, 349.7, 80, {
        shapedTop: 149, shapedBottomMode: "mirror", shapedWall: 50.7, shapedSide: -40.6, shapedFullness: 12.5, shapedTopRim: 57.8, shapedBottomRim: 0,
      }],
    ];
    for (const [label, w, d, edge, fields] of cases) {
      const { height, plan, geometry, triangles } = build(w, d, edge, fields);
      expect(triangles, label).toBeLessThan(20_000);
      const bb = geometry.boundingBox!;
      const dense = Array.from({ length: 1801 }, (_, i) => {
        const p = plan.outline.at(i * 0.1);
        const len = Math.hypot(p.dx, p.dz) || 1;
        const into = { x: -p.dz / len, z: p.dx / len };
        const outer = { x: p.x, z: p.z, into };
        return plan.wall === null
          ? [outer]
          : [outer, { x: p.x + into.x * plan.wall, z: p.z + into.z * plan.wall, into: { x: -into.x, z: -into.z } }];
      }).flat();
      const topFace = { bulge: plan.top, outline: plan.outline };
      const bottomFace = { bulge: plan.bottom, outline: plan.outline };
      const trueTop = Math.max(...dense.map((p) => plan.edge + arcTop(rimArc(topFace, p, p.into, plan.topRim), p.into, plan.topRim)));
      const trueBottom = Math.min(...dense.map((p) => plan.foot - arcTop(rimArc(bottomFace, p, p.into, plan.bottomRim), p.into, plan.bottomRim)));
      expect(Math.abs(trueTop - trueBottom - height), `${label} plan vs dense`).toBeLessThan(0.02);
      expect(Math.abs(bb.max.y - bb.min.y - height), `${label} mesh vs plan`).toBeLessThan(0.02);
      expect(Math.abs(bb.max.y - bb.min.y - (trueTop - trueBottom)), `${label} mesh vs dense`).toBeLessThan(0.02);
    }
  }, 30_000);
});
