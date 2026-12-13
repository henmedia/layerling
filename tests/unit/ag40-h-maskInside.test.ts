import { describe, expect, it } from "vitest";
import { sameSurfaceTextureMasks, solidInsideTest } from "@/lib/surfaceTexture";

// Round 40, point 10: the inside test of a mask of any shape skips triangles that are never crossed (walls drawn
// straight up, triangles wholly below the point) and tries the hair steps only near the surface. Every answer must
// be the one the earlier test gave: that test is kept here word for word as the reference.
function oldSolidInsideTest(triangles: number[]) {
  const count = Math.floor(triangles.length / 9);
  const t = new Float64Array(count * 9);
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (let i = 0; i < count * 3; i += 1) {
    const x = triangles[i * 3], y = -triangles[i * 3 + 2], z = triangles[i * 3 + 1];
    t[i * 3] = x; t[i * 3 + 1] = y; t[i * 3 + 2] = z;
    minX = Math.min(minX, x); maxX = Math.max(maxX, x); minY = Math.min(minY, y); maxY = Math.max(maxY, y);
  }
  const side = Math.max(1, Math.min(128, Math.ceil(Math.sqrt(count))));
  const cellX = Math.max((maxX - minX) / side, 1e-9), cellY = Math.max((maxY - minY) / side, 1e-9);
  const cellOf = (value: number, min: number, size: number) => Math.min(side - 1, Math.max(0, Math.floor((value - min) / size)));
  const cells: number[][] = Array.from({ length: side * side }, () => []);
  for (let k = 0; k < count; k += 1) {
    const o = k * 9;
    const x0 = cellOf(Math.min(t[o], t[o + 3], t[o + 6]), minX, cellX), x1 = cellOf(Math.max(t[o], t[o + 3], t[o + 6]), minX, cellX);
    const y0 = cellOf(Math.min(t[o + 1], t[o + 4], t[o + 7]), minY, cellY), y1 = cellOf(Math.max(t[o + 1], t[o + 4], t[o + 7]), minY, cellY);
    for (let gx = x0; gx <= x1; gx += 1) for (let gy = y0; gy <= y1; gy += 1) cells[gy * side + gx].push(k);
  }
  const sideOf = (px: number, py: number, qx: number, qy: number) => {
    const cross = px * qy - py * qx;
    if (cross !== 0) return cross > 0;
    return qy > py || (qy === py && qx < px);
  };
  const winding = (x: number, y: number, pz: number) => {
    if (x < minX || x > maxX || y < minY || y > maxY) return 0;
    let wound = 0;
    for (const k of cells[cellOf(y, minY, cellY) * side + cellOf(x, minX, cellX)]) {
      const o = k * 9;
      const ax = t[o] - x, ay = t[o + 1] - y, bx = t[o + 3] - x, by = t[o + 4] - y, cx = t[o + 6] - x, cy = t[o + 7] - y;
      const u = sideOf(bx, by, cx, cy), v = sideOf(cx, cy, ax, ay), w = sideOf(ax, ay, bx, by);
      if (u !== v || v !== w) continue;
      const eu = bx * cy - by * cx, ev = cx * ay - cy * ax, ew = ax * by - ay * bx;
      const sum = eu + ev + ew;
      if (sum === 0) continue;
      const z = (eu * t[o + 2] + ev * t[o + 5] + ew * t[o + 8]) / sum;
      if (z > pz) wound += u ? 1 : -1;
    }
    return wound;
  };
  const hair = 1e-4;
  const steps: number[][] = [[0, 0, hair], [0, 0, -hair], [hair, 0, 0], [-hair, 0, 0], [0, hair, 0], [0, -hair, 0]];
  for (const sx of [-hair, hair]) for (const sy of [-hair, hair]) for (const sz of [-hair, hair]) steps.push([sx, sy, sz]);
  return (x: number, y: number, z: number) => {
    if (winding(x, y, z) !== 0) return true;
    for (const [dx, dy, dz] of steps) if (winding(x + dx, y + dy, z + dz) !== 0) return true;
    return false;
  };
}

type P = [number, number, number];

/** A seeded random number in [0, 1). */
function random(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state ^ (state >>> 15), 0x2c1b3c6d) + 0x6d2b79f5) >>> 0;
    state ^= state + Math.imul(state ^ (state >>> 7), 61);
    return ((state ^ (state >>> 14)) >>> 0) / 4294967296;
  };
}

/** A closed box, inside frame (y up). */
function box(out: number[], [x0, y0, z0]: P, [x1, y1, z1]: P) {
  const c = (i: number): P => [i & 1 ? x1 : x0, i & 2 ? y1 : y0, i & 4 ? z1 : z0];
  const quads = [[0, 2, 3, 1], [4, 5, 7, 6], [0, 1, 5, 4], [2, 6, 7, 3], [0, 4, 6, 2], [1, 3, 7, 5]];
  for (const [a, b, cc, d] of quads) out.push(...c(a), ...c(b), ...c(cc), ...c(a), ...c(cc), ...c(d));
}

/** A tube standing on the plate (along y), outer and inner radius, `n` sides. */
function tube(outer: number, inner: number, height: number, n: number) {
  const out: number[] = [];
  const ring = (r: number, k: number, y: number): P => [r * Math.cos((2 * Math.PI * k) / n), y, r * Math.sin((2 * Math.PI * k) / n)];
  for (let k = 0; k < n; k += 1) {
    const o0b = ring(outer, k, 0), o1b = ring(outer, k + 1, 0), o0t = ring(outer, k, height), o1t = ring(outer, k + 1, height);
    const i0b = ring(inner, k, 0), i1b = ring(inner, k + 1, 0), i0t = ring(inner, k, height), i1t = ring(inner, k + 1, height);
    out.push(...o0b, ...o1b, ...o1t, ...o0b, ...o1t, ...o0t);
    out.push(...i0b, ...i1t, ...i1b, ...i0b, ...i0t, ...i1t);
    out.push(...o0t, ...o1t, ...i1t, ...o0t, ...i1t, ...i0t);
    out.push(...o0b, ...i1b, ...o1b, ...o0b, ...i0b, ...i1b);
  }
  return out;
}

/** A box frame: four boxes round a square opening through its height. */
function frame() {
  const out: number[] = [];
  box(out, [-20, 0, -20], [20, 10, -14]);
  box(out, [-20, 0, 14], [20, 10, 20]);
  box(out, [-20, 0, -14], [-14, 10, 14]);
  box(out, [14, 0, -14], [20, 10, 14]);
  return out;
}

/** An L of two boxes that overlap, turned about two axes so no face stands straight. */
function tiltedL() {
  const out: number[] = [];
  box(out, [0, 0, 0], [30, 8, 8]);
  box(out, [0, 0, 0], [8, 25, 8]);
  const a = 0.37, b = 0.81;
  for (let i = 0; i < out.length; i += 3) {
    const x = out[i], y = out[i + 1], z = out[i + 2];
    const y1 = y * Math.cos(a) - z * Math.sin(a), z1 = y * Math.sin(a) + z * Math.cos(a);
    const x2 = x * Math.cos(b) + z1 * Math.sin(b), z2 = -x * Math.sin(b) + z1 * Math.cos(b);
    out[i] = x2 + 3.3; out[i + 1] = y1 + 1.7; out[i + 2] = z2 - 2.1;
  }
  return out;
}

/** Points to ask, screen frame: spread over the box, and on and a hair beside faces, edges and corners. */
function probes(triangles: number[], seed: number, count: number) {
  const rand = random(seed);
  const screen = (x: number, y: number, z: number): P => [x, -z, y];
  let min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < triangles.length; i += 3) {
    const p = screen(triangles[i], triangles[i + 1], triangles[i + 2]);
    min = min.map((m, k) => Math.min(m, p[k]));
    max = max.map((m, k) => Math.max(m, p[k]));
  }
  const out: P[] = [];
  const tri = triangles.length / 9;
  for (let n = 0; n < count; n += 1) {
    const kind = n % 4;
    if (kind === 0) {
      out.push([0, 1, 2].map((k) => min[k] - 1 + rand() * (max[k] - min[k] + 2)) as P);
      continue;
    }
    const o = Math.floor(rand() * tri) * 9;
    let u = rand(), v = rand();
    if (kind === 2) v = 0; // on an edge
    if (kind === 3) { u = rand() < 0.5 ? 0 : 1; v = 0; } // at a corner
    if (u + v > 1) { u = 1 - u; v = 1 - v; }
    const w = 1 - u - v;
    const p = screen(
      w * triangles[o] + u * triangles[o + 3] + v * triangles[o + 6],
      w * triangles[o + 1] + u * triangles[o + 4] + v * triangles[o + 7],
      w * triangles[o + 2] + u * triangles[o + 5] + v * triangles[o + 8],
    );
    // On it, or up to three hairs off it in any direction.
    const off = rand() < 0.3 ? 0 : rand() * 3e-4;
    const dx = rand() - 0.5, dy = rand() - 0.5, dz = rand() - 0.5, l = Math.hypot(dx, dy, dz) || 1;
    out.push([p[0] + (off * dx) / l, p[1] + (off * dy) / l, p[2] + (off * dz) / l]);
  }
  return out;
}

describe("round 40: mask inside test", () => {
  const bodies: [string, number[]][] = [["tube", tube(10, 6, 20, 48)], ["frame", frame()], ["tilted L", tiltedL()], ["fine tube", tube(25, 24.2, 60, 400)]];
  for (const [name, triangles] of bodies) {
    it(`answers as before for a ${name}`, () => {
      const before = oldSolidInsideTest(triangles), after = solidInsideTest(triangles);
      const points = probes(triangles, name.length * 7919, 40000);
      let differ = 0, inside = 0;
      for (const [x, y, z] of points) {
        const a = before(x, y, z), b = after(x, y, z);
        if (a !== b) differ += 1;
        if (b) inside += 1;
      }
      expect(differ).toBe(0);
      // Both answers occur, so the test asks something.
      expect(inside).toBeGreaterThan(1000);
      expect(inside).toBeLessThan(points.length - 1000);
    });
  }

  it("tells masks apart number by number", () => {
    const a = [{ mode: "exclude" as const, planes: [], triangles: [0, 1, 2, 3, 4, 5, 6, 7, 8], box: [0, 0, 0, 1, 1, 1] }];
    expect(sameSurfaceTextureMasks(a, [{ ...a[0], triangles: [...a[0].triangles], box: [...a[0].box] }])).toBe(true);
    expect(sameSurfaceTextureMasks(a, [{ ...a[0], triangles: [0, 1, 2, 3, 4, 5, 6, 7, 8.000001] }])).toBe(false);
    expect(sameSurfaceTextureMasks(a, [{ ...a[0], mode: "only" as const }])).toBe(false);
    expect(sameSurfaceTextureMasks(a, [{ mode: "exclude" as const, planes: [], triangles: a[0].triangles }])).toBe(false);
    expect(sameSurfaceTextureMasks(a, [])).toBe(false);
  });
});
