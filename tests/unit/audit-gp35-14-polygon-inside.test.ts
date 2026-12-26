import { describe, expect, it } from "vitest";
import { pointInPolygon, polygonInside, type PlanePoint } from "@/lib/sketchContainment";

function distanceToEdgeSquared(point: PlanePoint, a: PlanePoint, b: PlanePoint) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const lengthSquared = dx * dx + dz * dz;
  const amount = lengthSquared > 0 ? Math.max(0, Math.min(1, ((point.x - a.x) * dx + (point.z - a.z) * dz) / lengthSquared)) : 0;
  return (point.x - (a.x + dx * amount)) ** 2 + (point.z - (a.z + dz * amount)) ** 2;
}

function polygonInsideOld(inner: readonly PlanePoint[], outer: readonly PlanePoint[]) {
  let inside = 0;
  for (const point of inner) {
    let touching = false;
    for (let index = 0, previous = outer.length - 1; index < outer.length; previous = index, index += 1) {
      const a = outer[previous];
      const b = outer[index];
      if ((a.z > point.z + 2e-5 && b.z > point.z + 2e-5) || (a.z < point.z - 2e-5 && b.z < point.z - 2e-5)
        || (a.x > point.x + 2e-5 && b.x > point.x + 2e-5) || (a.x < point.x - 2e-5 && b.x < point.x - 2e-5)) continue;
      if (distanceToEdgeSquared(point, a, b) < 1e-10) {
        touching = true;
        break;
      }
    }
    if (touching) continue;
    if (!pointInPolygon(point, outer)) return false;
    inside += 1;
  }
  return inside > 0;
}

function makeRng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function starPolygon(count: number, cx: number, cz: number, r1: number, r2: number, phase = 0): PlanePoint[] {
  return Array.from({ length: count }, (_, i) => {
    const a = phase + (i * 2 * Math.PI) / count;
    const r = i % 2 === 0 ? r1 : r2;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  });
}

describe("Audit gp35-14: z-bucketed polygonInside matches plain loop identically", () => {
  it("matches old polygonInside over 300 random large polygons including touching, overlapping, tiny and huge coordinates", () => {
    const rng = makeRng(20261226);
    let differences = 0;
    let trueCount = 0;
    let falseCount = 0;
    for (let seed = 0; seed < 300; seed += 1) {
      const scale = seed % 20 === 0 ? 1e5 : seed % 20 === 1 ? 0.01 : 1;
      const outerN = 40 + Math.floor(rng() * 120);
      const innerN = 40 + Math.floor(rng() * 80);
      const outer = starPolygon(outerN, (rng() - 0.5) * 10 * scale, (rng() - 0.5) * 10 * scale, 50 * scale, (35 + rng() * 15) * scale, rng() * Math.PI);
      let inner: PlanePoint[];
      if (seed % 5 === 0) {
        // Strictly inside
        inner = starPolygon(innerN, outer[0].x * 0.1, outer[0].z * 0.1, 10 * scale, 8 * scale, rng());
      } else if (seed % 5 === 1) {
        // Shares a vertex and sits inside
        const v = outer[0];
        inner = starPolygon(innerN, v.x * 0.5, v.z * 0.5, 10 * scale, 8 * scale, rng());
        inner[0] = { x: v.x, z: v.z };
        inner[1] = { x: v.x + 5e-6, z: v.z + 5e-6 }; // right inside 1e-5 touch distance
      } else if (seed % 5 === 2) {
        // Partially overlapping
        inner = starPolygon(innerN, 40 * scale, 0, 20 * scale, 15 * scale, rng());
      } else if (seed % 5 === 3) {
        // Identical polygon (all corners on outline -> false)
        inner = outer.map((p) => ({ ...p }));
      } else {
        // Disjoint outside
        inner = starPolygon(innerN, 120 * scale, 120 * scale, 20 * scale, 15 * scale, rng());
      }
      const expected = polygonInsideOld(inner, outer);
      const actual = polygonInside(inner, outer);
      if (actual !== expected) differences += 1;
      if (expected) trueCount += 1;
      else falseCount += 1;
    }
    expect(differences).toBe(0);
    expect(trueCount).toBeGreaterThan(50);
    expect(falseCount).toBeGreaterThan(50);
  });

  it("handles flat horizontal and non-finite coordinates safely", () => {
    const flatOuter = Array.from({ length: 80 }, (_, i) => ({ x: i, z: 5 }));
    const inner = Array.from({ length: 40 }, (_, i) => ({ x: i, z: 5 }));
    expect(polygonInside(inner, flatOuter)).toBe(polygonInsideOld(inner, flatOuter));
    const outer = starPolygon(80, 0, 0, 50, 45);
    const withNaN = [...starPolygon(40, 0, 0, 10, 8), { x: Number.NaN, z: 0 }];
    expect(polygonInside(withNaN, outer)).toBe(polygonInsideOld(withNaN, outer));
  });

  it("reads far fewer outer edges than O(N*M) on large outlines and large holes", () => {
    const outer = starPolygon(2000, 0, 0, 100, 99.5);
    const inner = starPolygon(400, 0, 0, 30, 29.5);
    let reads = 0;
    const countedOuter = new Proxy(outer, {
      get(target, prop, receiver) {
        if (typeof prop === "string" && /^\d+$/.test(prop)) reads += 1;
        return Reflect.get(target, prop, receiver);
      },
    });
    expect(polygonInside(inner, countedOuter)).toBe(true);
    // Plain O(N*M) loop performs >= 400 * 2000 * 2 = 1,600,000 element reads; z-bucketing stays well below 200,000.
    expect(reads).toBeLessThan(200_000);
  });
});
