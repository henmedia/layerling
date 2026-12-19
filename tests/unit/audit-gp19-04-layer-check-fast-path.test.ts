import { describe, expect, it } from "vitest";
import Module from "manifold-3d";
import { checkLayersOfSolid, enclosingCircleDiameter } from "@/lib/layerCheck";

const kernelPromise = (async () => {
  const m = await Module();
  m.setup();
  return m;
})();

type Solid = { delete?: () => void };

function assertAllFinite(obj: unknown, path = "") {
  if (typeof obj === "number") {
    expect(Number.isFinite(obj), `${path}=${obj}`).toBe(true);
  } else if (Array.isArray(obj)) {
    for (let i = 0; i < obj.length; i += 1) assertAllFinite(obj[i], `${path}[${i}]`);
  } else if (obj && typeof obj === "object") {
    for (const [k, v] of Object.entries(obj)) assertAllFinite(v, path ? `${path}.${k}` : k);
  }
}

describe("Audit gp19-04: layerCheck overhang fast path, scaling law, and extreme sizes", () => {
  it("keeps exact overhang angle and upgrades severity when a run steepens from hint to problem", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep = <T extends Solid>(v: T) => (created.push(v), v);
    try {
      // Lower half: 50 deg overhang (hint: 45 < 50 <= 60). Upper half: 70 deg overhang (problem: > 60).
      const h = 4;
      const r0 = 6;
      const r1 = r0 + h * Math.tan((50 * Math.PI) / 180);
      const r2 = r1 + h * Math.tan((70 * Math.PI) / 180);
      const lower = keep(kernel.Manifold.cylinder(h, r0, r1, 48, false));
      const upper = keep(keep(kernel.Manifold.cylinder(h, r1, r2, 48, false)).translate([0, 0, h]));
      const combined = keep(keep(kernel.Manifold.union([lower, upper])).rotate([-90, 0, 0]));

      const res = checkLayersOfSolid(kernel, combined as never, { nozzle: 0.4, layerHeight: 0.2 }, []);
      assertAllFinite(res);
      const overhangs = res.findings.filter((f) => f.kind === "overhang");
      expect(overhangs.length).toBeGreaterThanOrEqual(1);
      const steepest = overhangs.reduce((best, f) => ((f.value ?? 0) > (best.value ?? 0) ? f : best));
      expect(steepest.level).toBe("problem");
      expect(steepest.value).toBeGreaterThan(68);
      expect(steepest.value).toBeLessThan(72);
    } finally {
      created.forEach((v) => v.delete?.());
    }
  });

  it("scales thin-wall thickness and bridge span proportionally when body, nozzle and layerHeight scale together", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep = <T extends Solid>(v: T) => (created.push(v), v);
    try {
      const buildBridge = (k: number) => {
        const p1 = keep(kernel.Manifold.cube([4 * k, 10 * k, 5 * k], false));
        const p2 = keep(keep(kernel.Manifold.cube([4 * k, 10 * k, 5 * k], false)).translate([16 * k, 0, 0]));
        const top = keep(keep(kernel.Manifold.cube([20 * k, 10 * k, 2 * k], false)).translate([0, 0, 5 * k]));
        return keep(keep(kernel.Manifold.union([p1, p2, top])).rotate([-90, 0, 0]));
      };
      const b1 = checkLayersOfSolid(kernel, buildBridge(1) as never, { nozzle: 0.4, layerHeight: 0.2, bridgeSpan: 10, minArea: 0.05 }, []);
      const b2 = checkLayersOfSolid(kernel, buildBridge(2) as never, { nozzle: 0.8, layerHeight: 0.4, bridgeSpan: 20, minArea: 0.2 }, []);
      const br1 = b1.findings.find((f) => f.kind === "bridge");
      const br2 = b2.findings.find((f) => f.kind === "bridge");
      expect(br1).toBeDefined();
      expect(br2).toBeDefined();
      expect((br2!.value ?? 0) / (br1!.value ?? 1)).toBeCloseTo(2, 2);

      const t1 = checkLayersOfSolid(kernel, keep(keep(kernel.Manifold.cube([0.6, 10, 2], false)).rotate([-90, 0, 0])) as never, { nozzle: 0.4, layerHeight: 0.2, minArea: 0.05 }, []);
      const t2 = checkLayersOfSolid(kernel, keep(keep(kernel.Manifold.cube([1.2, 20, 4], false)).rotate([-90, 0, 0])) as never, { nozzle: 0.8, layerHeight: 0.4, minArea: 0.2 }, []);
      const tw1 = t1.findings.find((f) => f.kind === "thinWall");
      const tw2 = t2.findings.find((f) => f.kind === "thinWall");
      expect(tw1).toBeDefined();
      expect(tw2).toBeDefined();
      expect((tw2!.value ?? 0) / (tw1!.value ?? 1)).toBeCloseTo(2, 2);
    } finally {
      created.forEach((v) => v.delete?.());
    }
  });

  it("handles extreme micro (0.1 mm) and macro (5000 mm) bodies and round build plates without NaN/Infinity", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep = <T extends Solid>(v: T) => (created.push(v), v);
    try {
      for (const s of [0.1, 1, 500, 5000]) {
        expect(enclosingCircleDiameter([0, 0, s, 0, s, s, 0, s])).toBeCloseTo(s * Math.SQRT2, 3);
      }
      const micro = keep(keep(kernel.Manifold.cube([0.1, 0.1, 0.1], false)).rotate([-90, 0, 0]));
      const rMicro = checkLayersOfSolid(kernel, micro as never, { nozzle: 0.2, layerHeight: 0.04, buildVolume: [200, 200, 200], round: true }, []);
      assertAllFinite(rMicro);
      expect(rMicro.findings.some((f) => f.kind === "tooLarge")).toBe(false);

      const macro = keep(keep(kernel.Manifold.cube([5000, 5000, 5000], false)).rotate([-90, 0, 0]));
      const rMacro = checkLayersOfSolid(kernel, macro as never, { nozzle: 0.8, layerHeight: 0.2, buildVolume: [6000, 6000, 6000] }, []);
      assertAllFinite(rMacro);
      expect(rMacro.coarsened).toBe(true);
      expect(rMacro.findings.some((f) => f.kind === "tooLarge")).toBe(false);
    } finally {
      created.forEach((v) => v.delete?.());
    }
  });
});
