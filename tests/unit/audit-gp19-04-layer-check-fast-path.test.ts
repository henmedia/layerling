import { describe, expect, it } from "vitest";
import Module, { type CrossSection, type Mat4 } from "manifold-3d";
import { checkLayersOfSolid } from "@/lib/layerCheck";

const kernelPromise = (async () => {
  const m = await Module();
  m.setup();
  return m;
})();

const SCENE_TO_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
const FLAT_DEGREES = 80;

type Solid = { delete?: () => void };

/**
 * Unskipped reference overhang measurement (main's per-layer bisection without the active-run fast path).
 * Returns the maximum overhang angle (deg) across all overhang places of `sceneSolid` for a single-run body.
 */
function referenceMaxOverhangAngle(
  kernel: Awaited<typeof kernelPromise>,
  sceneSolid: ReturnType<Awaited<typeof kernelPromise>["Manifold"]["cube"]>,
  layerHeight: number,
  overhangHint = 45,
  minArea = 0.05,
): number {
  const created: Solid[] = [];
  const keep = <T extends Solid>(v: T): T => (created.push(v), v);
  try {
    const up = keep(sceneSolid.transform(SCENE_TO_UP));
    const bounds = up.boundingBox();
    const top = bounds.max[2];
    const count = top > 0 ? Math.ceil(top / layerHeight - 1e-9) : 0;
    const hintReach = layerHeight * Math.tan(((overhangHint + 0.5) * Math.PI) / 180);
    const flatReach = layerHeight * Math.tan((FLAT_DEGREES * Math.PI) / 180);
    const tolerance = layerHeight * 1e-3;
    let previous: CrossSection | null = null;
    let previousArea = 0;
    let maxAngle = 0;

    for (let index = 0; index < count; index += 1) {
      const middle = Math.min(top - 1e-4, (index + 0.5) * layerHeight);
      const section = keep(up.slice(middle));
      const area = section.area();
      if (area >= minArea && index > 0 && previous && previousArea > 0) {
        const reach = keep(previous.offset(hintReach, "Round", 2, 32));
        const loose = keep(section.subtract(reach));
        if (loose.area() >= minArea) {
          const belowBox = previous.bounds();
          for (const place of loose.decompose().map(keep)) {
            if (place.area() < minArea) continue;
            const rim = keep(keep(place.offset(0.05, "Round", 2, 16)).subtract(place));
            const held = keep(rim.intersect(reach));
            if (!(held.area() > 1e-5)) continue;
            const b = place.bounds();
            const maxReach = hintReach + Math.hypot(b.max[0] - b.min[0], b.max[1] - b.min[1]) + 1;
            let lo = hintReach;
            let hi = maxReach;
            const nearFor = (reachDist: number) => {
              const far = reachDist + 0.5;
              const within = b.min[0] - far <= belowBox.min[0] && b.min[1] - far <= belowBox.min[1] && b.max[0] + far >= belowBox.max[0] && b.max[1] + far >= belowBox.max[1];
              return within ? previous! : keep(previous!.intersect(keep(kernel.CrossSection.ofPolygons([[
                [b.min[0] - far, b.min[1] - far], [b.max[0] + far, b.min[1] - far], [b.max[0] + far, b.max[1] + far], [b.min[0] - far, b.max[1] + far],
              ]]))));
            };
            const coveredBy = (nearSection: CrossSection, dist: number) => keep(place.subtract(keep(nearSection.offset(dist, "Round", 2, 32)))).area() <= 1e-4;
            let probe = Math.min(maxReach, Math.max(flatReach, hintReach * 2));
            let near = nearFor(probe);
            if (coveredBy(near, probe)) {
              hi = probe;
            } else {
              lo = probe;
              while (probe < maxReach) {
                probe = Math.min(maxReach, probe * 2);
                near = nearFor(probe);
                if (coveredBy(near, probe)) {
                  hi = probe;
                  break;
                }
                lo = probe;
              }
            }
            for (let step = 0; step < 40 && hi - lo > tolerance; step += 1) {
              const mid = (lo + hi) / 2;
              if (coveredBy(near, mid)) hi = mid;
              else lo = mid;
            }
            if (hi < flatReach) {
              const angle = Math.min(90, (Math.atan2(hi, layerHeight) * 180) / Math.PI);
              if (angle > maxAngle) maxAngle = angle;
            }
          }
        }
      }
      previous = section;
      previousArea = area;
    }
    return maxAngle;
  } finally {
    created.forEach((v) => v.delete?.());
  }
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(1664525, s) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

describe("Audit gp19-04: layerCheck overhang fast path bit-identity on thick layers", () => {
  it("matches unskipped bisection bit-for-bit on thick-layer seeds where maxReach < flatReach", async () => {
    const kernel = await kernelPromise;
    // Seeds covering tilted cylinders and cones at thick layer heights (0.4-1.0 mm) where per-layer
    // maxReach < flatReach shifts the bisection grid between consecutive layers.
    // On a46c50fc3 (without grid alignment), these seeds returned a strictly lower overhang angle than main.
    const scales = [0.3, 0.5, 0.8, 1, 1.5, 2, 3, 5, 10];
    const layerHeights = [0.1, 0.2, 0.28, 0.4, 0.6, 0.8, 1.0];
    // Deterministic thick-layer seeds (lh 0.4-1.0 mm) where per-layer maxReach < flatReach shifts the
    // bisection grid between layers; on a46c50fc3 (without grid alignment) every one of these fails.
    const seeds = [27, 39, 51, 63, 147, 201];

    for (const seed of seeds) {
      const rng = makeRng(seed);
      const scale = scales[Math.floor(rng() * scales.length)];
      const layerHeight = layerHeights[Math.floor(rng() * layerHeights.length)];
      const created: Solid[] = [];
      const keep = <T extends Solid>(v: T) => (created.push(v), v);
      try {
        const h = (4 + rng() * 6) * scale;
        const r = (0.6 + rng() * 2) * scale;
        const tilt = 42 + rng() * 34;
        const cyl = keep(keep(kernel.Manifold.cylinder(h, r, r, 24, false)).rotate([tilt, 0, rng() * 360]));
        const bb = cyl.boundingBox();
        const solid = keep(cyl.translate([0, 0, -bb.min[2]]));
        const sceneSolid = keep(solid.rotate([-90, 0, 0]));
        const refMax = referenceMaxOverhangAngle(kernel, sceneSolid, layerHeight);
        const res = checkLayersOfSolid(kernel, sceneSolid as never, { layerHeight, nozzle: 0.4 }, []);
        const overhangs = res.findings.filter((f) => f.kind === "overhang");
        expect(overhangs.length, `seed=${seed} lh=${layerHeight}`).toBeGreaterThanOrEqual(1);
        const actualMax = Math.max(...overhangs.map((f) => f.value ?? 0));
        expect(actualMax, `seed=${seed} lh=${layerHeight} ref=${refMax} actual=${actualMax}`).toBe(refMax);
      } finally {
        created.forEach((v) => v.delete?.());
      }
    }
  });

  it("keeps exact overhang angle and upgrades severity when a run steepens from hint to problem", async () => {
    const kernel = await kernelPromise;
    const created: Solid[] = [];
    const keep = <T extends Solid>(v: T) => (created.push(v), v);
    try {
      const h = 4;
      const r0 = 6;
      const r1 = r0 + h * Math.tan((50 * Math.PI) / 180);
      const r2 = r1 + h * Math.tan((70 * Math.PI) / 180);
      const lower = keep(kernel.Manifold.cylinder(h, r0, r1, 48, false));
      const upper = keep(keep(kernel.Manifold.cylinder(h, r1, r2, 48, false)).translate([0, 0, h]));
      const combined = keep(keep(kernel.Manifold.union([lower, upper])).rotate([-90, 0, 0]));

      const refMax = referenceMaxOverhangAngle(kernel, combined, 0.2);
      const res = checkLayersOfSolid(kernel, combined as never, { nozzle: 0.4, layerHeight: 0.2 }, []);
      const overhangs = res.findings.filter((f) => f.kind === "overhang");
      expect(overhangs.length).toBeGreaterThanOrEqual(1);
      const steepest = overhangs.reduce((best, f) => ((f.value ?? 0) > (best.value ?? 0) ? f : best));
      expect(steepest.level).toBe("problem");
      expect(steepest.value).toBe(refMax);
    } finally {
      created.forEach((v) => v.delete?.());
    }
  });
});
