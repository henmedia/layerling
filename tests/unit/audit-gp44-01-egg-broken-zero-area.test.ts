import { describe, expect, it } from "vitest";
import { createEggGeometry } from "@/lib/eggGeometry";
import { eggFootprint, type EggFields } from "@/lib/eggPlan";

function analyzeGeometry(fields: EggFields) {
  const geom = createEggGeometry(fields);
  const pos = geom.getAttribute("position");
  let zeroArea = 0;
  let signedVol6 = 0;
  const edgeMap = new Map<string, { fwd: number; rev: number }>();
  const keyOf = (i: number) => `${Math.round(pos.getX(i) * 1e5)},${Math.round(pos.getY(i) * 1e5)},${Math.round(pos.getZ(i) * 1e5)}`;

  for (let i = 0; i + 2 < pos.count; i += 3) {
    const ax = pos.getX(i), ay = pos.getY(i), az = pos.getZ(i);
    const bx = pos.getX(i + 1), by = pos.getY(i + 1), bz = pos.getZ(i + 1);
    const cx = pos.getX(i + 2), cy = pos.getY(i + 2), cz = pos.getZ(i + 2);
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const area2 = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
    if (area2 <= 2e-10) zeroArea += 1;
    signedVol6 += ax * (by * cz - bz * cy) + ay * (bz * cx - bx * cz) + az * (bx * cy - by * cx);

    const k = [keyOf(i), keyOf(i + 1), keyOf(i + 2)];
    for (let e = 0; e < 3; e += 1) {
      const p = k[e], q = k[(e + 1) % 3];
      if (p === q) continue;
      const lo = p < q ? p : q;
      const hi = p < q ? q : p;
      const ek = `${lo}|${hi}`;
      let entry = edgeMap.get(ek);
      if (!entry) {
        entry = { fwd: 0, rev: 0 };
        edgeMap.set(ek, entry);
      }
      if (p < q) entry.fwd += 1;
      else entry.rev += 1;
    }
  }
  const badEdges = [...edgeMap.values()].filter((e) => e.fwd !== 1 || e.rev !== 1).length;
  const box = geom.boundingBox!;
  geom.dispose();
  return { zeroArea, volume: signedVol6 / 6, badEdges, box };
}

describe("broken egg mesh emits no zero-area triangles on upper rim close (GP44-01)", () => {
  const cases: Array<[string, EggFields]> = [
    ["default broken egg", { eggParts: "broken" }],
    ["small thin broken egg", { eggParts: "broken", eggWidth: 10, eggHeight: 15, eggWall: 0.8 }],
    ["large broken egg with base and hole", { eggParts: "broken", eggWidth: 90, eggHeight: 120, eggBase: 0.5, eggHole: 10, eggWall: 4, eggTeeth: 14, eggToothHeight: 0.2 }],
    ["high-tooth broken egg", { eggParts: "broken", eggWidth: 30, eggHeight: 80, eggWall: 2.5, eggTeeth: 16, eggToothHeight: 0.25, eggCrackAt: 0.6 }],
  ];

  it.each(cases)("%s is watertight, outward-facing, matches footprint, and has zero degenerate triangles", (_label, fields) => {
    const res = analyzeGeometry(fields);
    expect(res.zeroArea).toBe(0);
    expect(res.badEdges).toBe(0);
    expect(res.volume).toBeGreaterThan(0);
    const fp = eggFootprint(fields);
    expect(res.box.max.x - res.box.min.x).toBeCloseTo(fp.width, 1);
    expect(res.box.max.z - res.box.min.z).toBeCloseTo(fp.depth, 1);
    expect(res.box.max.y - res.box.min.y).toBeCloseTo(fp.height, 1);
  });

  it("leaves non-broken eggs (whole and crack groove) watertight with zero degenerate triangles", () => {
    for (const fields of [{ eggParts: "whole" as const }, { eggParts: "crack" as const }, { eggParts: "crack" as const, eggHole: 4, eggBase: 0.3 }]) {
      const res = analyzeGeometry(fields);
      expect(res.zeroArea).toBe(0);
      expect(res.badEdges).toBe(0);
      expect(res.volume).toBeGreaterThan(0);
    }
  });
});
