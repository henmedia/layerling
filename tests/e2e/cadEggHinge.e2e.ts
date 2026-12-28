import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggPlan, type EggFields } from "@/lib/eggPlan";
import { eggHalvesSolid } from "@/lib/eggSolid";

/*
 * The egg that opens on a hinge (Discussion #3161) in the real kernel: each half one valid body, as large as its mesh and
 * flat on the plate, and both put together as printed: closed, on the way round the pin, and laid open.
 */
describe("the egg on a hinge", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const cases: Array<[string, EggFields]> = [
    ["as it comes", { eggWidth: 45, eggHeight: 60, eggBead: 0.15 }],
    ["base and hole", { eggWidth: 45, eggHeight: 60, eggBase: 0.4, eggHole: 4, eggBead: 0.15 }],
    ["the smallest", { eggWidth: 20, eggHeight: 30 }],
    ["the smallest, high widest point, thin", { eggWidth: 20, eggHeight: 30, eggWidest: 0.6, eggWall: 0.8, eggGap: 0.05, eggBead: 0.05 }],
    ["the smallest, low widest point, thick", { eggWidth: 20, eggHeight: 30, eggWidest: 0.3, eggWall: 10, eggGap: 0.6 }],
    ["small, tightest gap", { eggWidth: 25, eggHeight: 35, eggGap: 0.05, eggBead: 0.05 }],
    ["large", { eggWidth: 150, eggHeight: 200, eggWall: 4 }],
    ["flat and wide", { eggWidth: 80, eggHeight: 30 }],
    ["tall and slim", { eggWidth: 30, eggHeight: 120 }],
  ];
  it.each(cases)("%s", { timeout: 240000 }, (_label, extra) => {
    const fields: EggFields = { ...extra, eggParts: "hinge" };
    const plan = eggPlan(fields);
    const hinge = plan.hinge!;
    const solids = cad.getSubShapes(eggHalvesSolid(cad, fields), "solid").map((solid) => ({ solid, box: cad.getBoundingBox(solid) })).sort((a, b) => a.box.xmin - b.box.xmin);
    expect(solids).toHaveLength(2);
    const geometry = createEggGeometry(fields);
    const p = geometry.getAttribute("position");
    let volume = 0;
    // Every edge is there as often one way as the other: closed, and wound outward throughout.
    const edges = new Map<string, number>();
    for (let i = 0; i < p.count; i += 3) {
      const [a, b, c] = [i, i + 1, i + 2].map((k) => [p.getX(k), p.getY(k), p.getZ(k)]);
      volume += (a[0] * (b[1] * c[2] - c[1] * b[2]) - a[1] * (b[0] * c[2] - c[0] * b[2]) + a[2] * (b[0] * c[1] - c[0] * b[1])) / 6;
      const names = [a, b, c].map((point) => point.map((value) => Math.round(value * 1e4)).join());
      names.forEach((name, k) => {
        const next = names[(k + 1) % 3];
        if (name !== next) edges.set(name < next ? `${name} ${next}` : `${next} ${name}`, (edges.get(name < next ? `${name} ${next}` : `${next} ${name}`) ?? 0) + (name < next ? 1 : -1));
      });
    }
    expect([...edges.values()].filter((count) => count !== 0)).toHaveLength(0);
    const exact = solids.reduce((sum, { solid }) => sum + cad.getVolume(solid), 0);
    // The mesh's knuckles reach a little way into the shell, which counts twice there.
    expect(volume / exact).toBeGreaterThan(0.98);
    expect(volume / exact).toBeLessThan(1.03);
    for (const { solid, box } of solids) {
      expect(cad.isValid(solid)).toBe(true);
      expect(box.ymin).toBeCloseTo(0, 3);
    }
    const box = geometry.boundingBox!;
    for (const [mesh, made] of [[box.min.x, solids[0].box.xmin], [box.max.x, solids[1].box.xmax]]) expect(mesh).toBeCloseTo(made, 2);
    expect(box.max.x - box.min.x).toBeCloseTo(plan.frame.width, 2);
    expect(box.max.y).toBeCloseTo(plan.frame.height, 3);

    // z up, the seam at 0. The lower half is turned back over, the upper one swung by `angle` round the pin.
    const lower = cad.transform(solids[0].solid, [1, 0, 0, -plan.lowerX, 0, 0, 1, 0, 0, -1, 0, plan.joint!.neck]);
    const upper = cad.transform(solids[1].solid, [1, 0, 0, -plan.upperX, 0, 0, -1, 0, 0, 1, 0, 0.01]);
    const swung = (angle: number): ShapeHandle => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      // Opening lifts the front, at x below 0, and carries it over the axis.
      return cad.transform(upper, [c, 0, s, hinge.x - c * hinge.x - s * hinge.axis, 0, 1, 0, 0, -s, 0, c, hinge.axis + s * hinge.x - c * hinge.axis]);
    };
    const shared = (angle: number) => cad.getVolume(cad.common(lower, swung(angle)));
    const met = [0, 10, 20, 45, 90, 135, 180].map((angle) => shared((angle * Math.PI) / 180));
    expect(met[0]).toBeLessThan(1e-3);
    // Laid open and on the way there nothing touches; only the ridge has to be pulled out of its groove first.
    for (const volume of met.slice(1)) expect(volume).toBeLessThan(1e-3);
    const { bead } = plan.joint!;
    // Nor does the neck itself touch its socket while it comes out: what lies above the ridge stays clear all the way.
    const above = cad.translate(cad.makeBox(4 * plan.radius, 4 * plan.radius, 20), -2 * plan.radius, -2 * plan.radius, bead!.at + bead!.half + 1e-3);
    const neck = cad.common(lower, above);
    for (const angle of [2, 3, 5, 7]) expect(cad.getVolume(cad.common(neck, swung((angle * Math.PI) / 180)))).toBeLessThan(1e-3);
    const front = 2 * plan.radius + hinge.x - plan.radius;
    expect(Math.max(...[1, 1.5, 2].map((share) => shared((share * bead!.half) / front)))).toBeGreaterThan(1e-3);
  });
});
