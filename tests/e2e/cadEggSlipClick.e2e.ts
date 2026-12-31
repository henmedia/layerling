import { beforeAll, describe, expect, it } from "vitest";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { OcctKernel, type ShapeHandle } from "occt-wasm";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggPlan, type EggFields } from "@/lib/eggPlan";
import { eggHalvesSolid } from "@/lib/eggSolid";

/** Volume, edges left open and the box of a geometry. */
function meshFacts(fields: EggFields) {
  const geometry = createEggGeometry(fields);
  const p = geometry.getAttribute("position");
  const box = geometry.boundingBox!;
  const ids = new Map<string, number>();
  const id = (i: number) => {
    const key = `${Math.round(p.getX(i) * 1e4)},${Math.round(p.getY(i) * 1e4)},${Math.round(p.getZ(i) * 1e4)}`;
    if (!ids.has(key)) ids.set(key, ids.size);
    return ids.get(key)!;
  };
  const edges = new Map<string, number>();
  let volume = 0;
  for (let i = 0; i < p.count; i += 3) {
    const [a, b, c] = [i, i + 1, i + 2];
    volume += (p.getX(a) * (p.getY(b) * p.getZ(c) - p.getZ(b) * p.getY(c)) - p.getY(a) * (p.getX(b) * p.getZ(c) - p.getZ(b) * p.getX(c)) + p.getZ(a) * (p.getX(b) * p.getY(c) - p.getY(b) * p.getX(c))) / 6;
    const t = [id(a), id(b), id(c)];
    if (new Set(t).size < 3) continue;
    for (let k = 0; k < 3; k += 1) {
      const [from, to] = [t[k], t[(k + 1) % 3]];
      const key = from < to ? `${from}_${to}` : `${to}_${from}`;
      edges.set(key, (edges.get(key) ?? 0) + (from < to ? 1 : -1));
    }
  }
  return { volume, open: [...edges.values()].filter((count) => count !== 0).length, box };
}

const halves = (eggWidth: number, eggHeight: number, extra: EggFields): EggFields => ({ ...extra, eggWidth, eggHeight });

describe("the egg as an exact body (slip and click halves)", () => {
  let cad: OcctKernel;
  beforeAll(async () => {
    cad = await OcctKernel.init({ wasm: join(dirname(fileURLToPath(import.meta.resolve("occt-wasm"))), "occt-wasm.wasm") });
  });

  const cases: Array<[string, EggFields]> = [];
  for (const eggParts of ["slip", "click"] as const) {
    cases.push(
      [`${eggParts}: as it comes`, halves(45, 60, { eggParts })],
      [`${eggParts}: base and hole`, halves(45, 60, { eggParts, eggBase: 0.4, eggHole: 4 })],
      [`${eggParts}: the smallest`, halves(20, 30, { eggParts })],
      [`${eggParts}: the smallest with everything large`, halves(20, 30, { eggParts, eggWall: 10, eggGap: 0.6, eggNeck: 40, eggPitch: 8, eggBase: 0.7, eggHole: 20 })],
      [`${eggParts}: the smallest with everything small`, halves(20, 30, { eggParts, eggWall: 0.8, eggGap: 0.05, eggNeck: 4, eggPitch: 1.5 })],
      [`${eggParts}: low widest point`, halves(60, 80, { eggParts, eggWidest: 0.3 })],
      [`${eggParts}: high widest point`, halves(60, 80, { eggParts, eggWidest: 0.6 })],
      [`${eggParts}: large`, halves(150, 200, { eggParts, eggNeck: 25, eggPitch: 6, eggWall: 4 })],
      [`${eggParts}: large with a fine joint`, halves(150, 200, { eggParts, eggNeck: 4, eggPitch: 1.5, eggWall: 0.8 })],
      [`${eggParts}: flat and wide`, halves(80, 40, { eggParts })],
      [`${eggParts}: very flat, short neck`, halves(80, 30, { eggParts, eggWidest: 0.6, eggNeck: 4 })],
      [`${eggParts}: very flat, long neck`, halves(80, 30, { eggParts, eggNeck: 40 })],
      [`${eggParts}: four times as wide as high`, halves(160, 40, { eggParts, eggWidest: 0.5 })],
      [`${eggParts}: small, wide gap, short neck`, halves(20, 30, { eggParts, eggWidest: 0.6, eggGap: 0.6, eggNeck: 4 })],
      [`${eggParts}: thick wall`, halves(90, 120, { eggParts, eggWall: 6 })],
      [`${eggParts}: tall and slim`, halves(30, 120, { eggParts, eggNeck: 40 })],
    );
  }
  // The bead at its least and at its start; the cases above have none given, so the 0.25 mm of an egg made before it could be set.
  cases.push(
    ["click: the least bead", halves(45, 60, { eggParts: "click", eggBead: 0.05 })],
    ["click: the bead of a new egg", halves(45, 60, { eggParts: "click", eggBead: 0.15 })],
    ["click: the least bead, small, wide gap", halves(20, 30, { eggParts: "click", eggBead: 0.05, eggGap: 0.6, eggNeck: 4 })],
    ["slip: the gap of a new egg", halves(45, 60, { eggParts: "slip", eggGap: 0.1 })],
    ["slip: round hollow (pointed ceiling off) with base and hole", halves(45, 60, { eggParts: "slip", eggBase: 0.4, eggHole: 4, eggPointedCeiling: false })],
  );
  it.each(cases)("%s", { timeout: 600000 }, (_label, fields) => {
    const plan = eggPlan(fields);
    const joint = plan.joint!;
    const pair = eggHalvesSolid(cad, fields);
    const solids = cad.getSubShapes(pair, "solid");
    expect(solids).toHaveLength(2);
    const volume = solids.reduce((sum, solid) => sum + cad.getVolume(solid), 0);
    const mesh = meshFacts(fields);
    expect(mesh.open).toBe(0);
    expect(Math.abs(mesh.volume / volume - 1)).toBeLessThan(0.02);
    expect(mesh.box.min.y).toBeCloseTo(0, 4);
    expect(mesh.box.max.y).toBeCloseTo(plan.frame.height, 3);
    expect(mesh.box.max.x - mesh.box.min.x).toBeCloseTo(plan.frame.width, 3);
    expect(mesh.box.max.z - mesh.box.min.z).toBeCloseTo(plan.frame.depth, 3);
    expect(joint.bore).toBeGreaterThan(1);
    const [first, second] = solids.map((solid) => ({ solid, box: cad.getBoundingBox(solid) })).sort((a, b) => a.box.xmin - b.box.xmin).map((entry) => entry.solid);
    const lower = cad.transform(first, [1, 0, 0, -plan.lowerX, 0, -1, 0, plan.seam + joint.neck, 0, 0, -1, 0]);
    const put = (angle: number, lift: number): ShapeHandle => {
      const [c, s] = [Math.cos(angle), Math.sin(angle)];
      return cad.transform(cad.translate(second, -plan.upperX, 0, 0), [c, 0, s, 0, 0, 1, 0, plan.seam + lift, -s, 0, c, 0]);
    };
    const shared = (angle: number, lift: number) => cad.getVolume(cad.common(lower, put(angle, lift)));
    expect(shared(0, 0.01)).toBeLessThan(1e-3);
    if (joint.kind === "click") {
      expect(shared(0, joint.bead!.half * 2)).toBeGreaterThan(0.05);
    }
  });
});
