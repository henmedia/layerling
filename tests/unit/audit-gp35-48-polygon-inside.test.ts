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

function circlePolygon(n: number, cx: number, cz: number, r: number): PlanePoint[] {
  return Array.from({ length: n }, (_, i) => {
    const a = (i * 2 * Math.PI) / n;
    return { x: cx + Math.cos(a) * r, z: cz + Math.sin(a) * r };
  });
}

/**
 * Comb outline with `teeth` tall vertical teeth spanning z in [0, 100] and a solid base strip z in [0, 15].
 * Every vertical tooth side crosses all z-buckets.
 */
function combPolygon(teeth: number): PlanePoint[] {
  const pts: PlanePoint[] = [];
  const totalW = teeth * 2;
  // Base bottom edge (edge 0 is last -> 0, i.e., left wall from (0, 100) down to (0, 0))
  pts.push({ x: 0, z: 0 }, { x: totalW, z: 0 });
  for (let i = teeth - 1; i >= 0; i -= 1) {
    const xRight = i * 2 + 1.8;
    const xLeft = i * 2 + 0.2;
    pts.push({ x: xRight, z: 100 }, { x: xLeft, z: 100 });
    if (i > 0) pts.push({ x: xLeft, z: 15 }, { x: i * 2 - 0.2, z: 15 });
  }
  pts.push({ x: 0, z: 100 });
  return pts;
}

function countedPolygon(points: readonly PlanePoint[]) {
  let reads = 0;
  const proxy = new Proxy(points, {
    get(target, prop, receiver) {
      if (typeof prop === "string" && /^\d+$/.test(prop)) reads += 1;
      return Reflect.get(target, prop, receiver);
    },
  });
  return { proxy, reads: () => reads };
}

describe("Audit gp35-48: polygonInside buckets only where they pay", () => {
  it("uses z-buckets on large outline + large hole (far fewer reads than O(N*M))", () => {
    const outer = circlePolygon(2000, 0, 0, 100);
    const inner = circlePolygon(400, 0, 0, 30);
    const counted = countedPolygon(outer);
    expect(polygonInside(inner, counted.proxy)).toBe(true);
    // Unbucketed loop does >= 400 * 2000 * 2 = 1,600,000 element reads; bucketed stays well below 200,000.
    expect(counted.reads()).toBeLessThan(200_000);
  });

  it("skips building z-buckets for small holes (< 24 remaining corners)", () => {
    const outer = circlePolygon(5000, 0, 0, 100);
    // 4 points strictly inside + 2 points on edge 0 (between outer[4999] and outer[0]):
    // (6 - 4) * 5000 = 10,000 > 4096, so without the < 24 guard it builds buckets (~95,004 reads);
    // with the < 24 guard it stays direct (~80,004 reads).
    const onEdge0: PlanePoint = {
      x: (outer[outer.length - 1].x + outer[0].x) / 2,
      z: (outer[outer.length - 1].z + outer[0].z) / 2,
    };
    const inner: PlanePoint[] = [
      { x: 0, z: 0 },
      { x: 10, z: 0 },
      { x: 10, z: 10 },
      { x: 0, z: 10 },
      onEdge0,
      onEdge0,
    ];
    const counted = countedPolygon(outer);
    expect(polygonInside(inner, counted.proxy)).toBe(true);
    expect(counted.reads()).toBeLessThan(82_000);
  });

  it("aborts bucket fill on comb outlines past 4 * outer.length entries", () => {
    const outer = combPolygon(500); // ~2000 corners, tall vertical teeth spanning z in [0, 100]
    // Edge 0 goes from outer[last]=(0, 100) to outer[0]=(0, 0).
    const onEdge0: PlanePoint = { x: 0, z: 50 };
    const inner: PlanePoint[] = [
      { x: 5, z: 5 },
      { x: 10, z: 5 },
      { x: 10, z: 10 },
      { x: 5, z: 10 },
      ...Array.from({ length: 36 }, () => onEdge0),
    ];
    const counted = countedPolygon(outer);
    expect(polygonInside(inner, counted.proxy)).toBe(true);
    // Without the 4 * outer.length entry cap, bucket fill scans all ~2000 edges (+4000 reads -> ~38,100).
    // With the cap, fill aborts after ~32 edges (~34,200 reads).
    expect(counted.reads()).toBeLessThan(35_500);
  });

  it("matches old polygonInside identically across 1000 seeded pairs including combs, small holes, integers, and near-edge corners", () => {
    const rng = makeRng(354802);
    const comb = combPolygon(120);
    let differences = 0;
    let insideCount = 0;
    let outsideCount = 0;
    for (let i = 0; i < 1000; i += 1) {
      let outer: PlanePoint[];
      let inner: PlanePoint[];
      if (i % 4 === 0) {
        outer = comb;
        const innerN = i % 8 === 0 ? 6 : 40;
        const cx = rng() * 240;
        const cz = rng() < 0.6 ? 2 + rng() * 11 : rng() * 105;
        const r = 1 + rng() * 6;
        inner = circlePolygon(innerN, cx, cz, r);
      } else {
        const outerN = 70 + Math.floor(rng() * 130);
        const innerN = i % 3 === 0 ? 5 + Math.floor(rng() * 15) : 30 + Math.floor(rng() * 50);
        outer = circlePolygon(outerN, 0, 0, 50 + rng() * 20);
        if (i % 5 === 0) {
          // Whole-number corners
          outer = outer.map((p) => ({ x: Math.round(p.x), z: Math.round(p.z) }));
        }
        const mode = i % 5;
        if (mode === 0 || mode === 1) {
          inner = circlePolygon(innerN, (rng() - 0.5) * 20, (rng() - 0.5) * 20, 5 + rng() * 15);
          if (mode === 1) {
            // Corner within 1.5e-5 of outline
            const a = outer[0];
            const b = outer[1];
            const eps = (rng() - 0.5) * 3e-5;
            inner[0] = { x: (a.x + b.x) / 2 + eps, z: (a.z + b.z) / 2 + eps };
          }
        } else if (mode === 2) {
          inner = circlePolygon(innerN, 45, 0, 15);
        } else if (mode === 3) {
          inner = outer.map((p) => ({ ...p }));
        } else {
          inner = circlePolygon(innerN, 120, 0, 10);
        }
      }
      const expected = polygonInsideOld(inner, outer);
      const actual = polygonInside(inner, outer);
      if (actual !== expected) differences += 1;
      if (expected) insideCount += 1;
      else outsideCount += 1;
    }
    expect(differences).toBe(0);
    expect(insideCount).toBeGreaterThan(200);
    expect(outsideCount).toBeGreaterThan(200);
  });
});
