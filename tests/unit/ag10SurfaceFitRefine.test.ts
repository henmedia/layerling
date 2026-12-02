import { describe, expect, it } from "vitest";
import {
  add,
  type AnalyticSurface,
  cross,
  dot,
  fitCircle3D,
  fitPlane,
  fitTorus,
  norm,
  perpendicularFrame,
  refine,
  scale,
  solveLinear,
  sub,
  surfaceDistance,
  unit,
  type V3,
} from "@/lib/meshSurfaceFit";

/*
 * The refinement and the circle fit were rewritten to work without an array for every point and every step (Make
 * exact refines a thousand times over on a mesh of twenty thousand triangles). They must give the very same numbers
 * as before, to the last digit: a face is grown for as long as its corners stay within 2 µm of the fitted surface,
 * and a fit that differs in its last digits moves that border on meshes that are not exactly analytic. So the old
 * way is written out here, a distance at a time, and the two are compared exactly.
 */

function random(seed: number) {
  let s = seed >>> 0;
  return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; };
}

const angles = (a: V3) => [Math.atan2(Math.hypot(a[0], a[1]), a[2]), Math.atan2(a[1], a[0])];
const axisOf = (theta: number, phi: number): V3 => [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];

function toParams(s: AnalyticSurface): number[] {
  switch (s.kind) {
    case "plane": return [];
    case "cylinder": return [...s.origin, ...angles(s.axis), s.radius];
    case "cone": return [...s.apex, ...angles(s.axis), s.halfAngle];
    case "sphere": return [...s.center, s.radius];
    case "torus": return [...s.center, ...angles(s.axis), s.major, s.minor];
  }
}

function fromParams(kind: AnalyticSurface["kind"], x: number[]): AnalyticSurface {
  switch (kind) {
    case "cylinder": return { kind, origin: [x[0], x[1], x[2]], axis: axisOf(x[3], x[4]), radius: Math.abs(x[5]) };
    case "cone": return { kind, apex: [x[0], x[1], x[2]], axis: axisOf(x[3], x[4]), halfAngle: x[5] };
    case "sphere": return { kind, center: [x[0], x[1], x[2]], radius: Math.abs(x[3]) };
    case "torus": return { kind, center: [x[0], x[1], x[2]], axis: axisOf(x[3], x[4]), major: Math.abs(x[5]), minor: Math.abs(x[6]) };
    default: throw new Error(`no parameters for ${kind}`);
  }
}

/** The axis made unique and a cylinder's origin brought nearest 0, as refine gives its surfaces. */
function normalized(s: AnalyticSurface): AnalyticSurface {
  if (s.kind !== "cylinder" && s.kind !== "torus") return s;
  const a = s.axis;
  const flip = a[2] < -1e-9 || (Math.abs(a[2]) <= 1e-9 && (a[1] < -1e-9 || (Math.abs(a[1]) <= 1e-9 && a[0] < 0)));
  const axis = flip ? scale(a, -1) : a;
  if (s.kind === "torus") return flip ? { ...s, axis } : s;
  return { ...s, axis, origin: sub(s.origin, scale(axis, dot(s.origin, axis))) };
}

/** Levenberg-Marquardt as it was written before. */
function refinedTheOldWay(start: AnalyticSurface, allPoints: V3[], iterations: number): AnalyticSurface {
  const step = Math.max(1, Math.floor(allPoints.length / 240));
  const points = step > 1 ? allPoints.filter((_, i) => i % step === 0) : allPoints;
  let x = toParams(start);
  const residuals = (params: number[]) => {
    const s = fromParams(start.kind, params);
    return points.map((p) => surfaceDistance(s, p));
  };
  const cost = (r: number[]) => r.reduce((sum, v) => sum + v * v, 0);
  let r = residuals(x);
  let current = cost(r);
  let lambda = 1e-3;
  const n = x.length;
  for (let it = 0; it < iterations && current > 1e-24; it += 1) {
    const J: number[][] = points.map(() => new Array(n).fill(0));
    for (let k = 0; k < n; k += 1) {
      const h = Math.max(1e-7, Math.abs(x[k]) * 1e-7);
      const xp = x.slice(); xp[k] += h;
      const xm = x.slice(); xm[k] -= h;
      const rp = residuals(xp), rm = residuals(xm);
      for (let i = 0; i < points.length; i += 1) J[i][k] = (rp[i] - rm[i]) / (2 * h);
    }
    const JtJ = Array.from({ length: n }, () => new Array(n).fill(0));
    const Jtr = new Array(n).fill(0);
    for (let i = 0; i < points.length; i += 1) {
      for (let a = 0; a < n; a += 1) {
        Jtr[a] += J[i][a] * r[i];
        for (let b = 0; b < n; b += 1) JtJ[a][b] += J[i][a] * J[i][b];
      }
    }
    let improved = false;
    for (let tries = 0; tries < 8 && !improved; tries += 1) {
      const A = JtJ.map((row, a) => row.map((v, b) => (a === b ? v * (1 + lambda) + 1e-12 : v)));
      const delta = solveLinear(A, Jtr.map((v) => -v));
      if (!delta) { lambda *= 10; continue; }
      const candidate = x.map((v, k) => v + delta[k]);
      const rc = residuals(candidate);
      const cc = cost(rc);
      if (Number.isFinite(cc) && cc < current) {
        x = candidate; r = rc; current = cc; lambda = Math.max(1e-9, lambda / 4); improved = true;
      } else {
        lambda *= 8;
      }
    }
    if (!improved) break;
  }
  return normalized(fromParams(start.kind, x));
}

/** The circle through points in 3D as it was written before. */
function circleTheOldWay(points: V3[]) {
  const plane = fitPlane(points);
  const [u, v] = perpendicularFrame(plane.normal);
  const c: V3 = [0, 0, 0];
  for (const p of points) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
  const origin = scale(c, 1 / Math.max(1, points.length));
  const AtA = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  const Atb = [0, 0, 0];
  for (const p of points) {
    const d = sub(p, origin);
    const x = dot(d, u), y = dot(d, v);
    const row = [x, y, 1];
    const rhs = -(x * x + y * y);
    for (let i = 0; i < 3; i += 1) {
      Atb[i] += row[i] * rhs;
      for (let j = 0; j < 3; j += 1) AtA[i][j] += row[i] * row[j];
    }
  }
  const sol = solveLinear(AtA, Atb);
  if (!sol) return null;
  const cx = -sol[0] / 2, cy = -sol[1] / 2;
  const r2 = cx * cx + cy * cy - sol[2];
  if (!(r2 > 0)) return null;
  const center = add(origin, add(scale(u, cx), scale(v, cy)));
  const radius = Math.sqrt(r2);
  let error = 0;
  for (const p of points) {
    const off = dot(sub(p, origin), plane.normal);
    const inPlane = sub(sub(p, scale(plane.normal, off)), center);
    error = Math.max(error, Math.hypot(norm(inPlane) - radius, off));
  }
  return { center, normal: plane.normal, radius, error };
}

/** Points near a torus round `axis` through `origin`, a part of it, with their normals: off it by up to `noise`. */
function cloud(next: () => number, count: number, noise: number) {
  const axis = unit([next() - 0.5, next() - 0.5, next() - 0.5]);
  const [u, v] = perpendicularFrame(axis);
  const origin: V3 = [(next() - 0.5) * 80, (next() - 0.5) * 80, (next() - 0.5) * 80];
  const major = 5 + next() * 20, minor = 1 + next() * 3;
  const spanRound = 0.5 + next() * 5, spanTube = 0.5 + next() * 5;
  const points: V3[] = [], normals: V3[] = [];
  for (let i = 0; i < count; i += 1) {
    const s = next() * spanRound, t = next() * spanTube;
    const radial = add(scale(u, Math.cos(s)), scale(v, Math.sin(s)));
    const normal = add(scale(radial, Math.cos(t)), scale(axis, Math.sin(t)));
    const p = add(origin, add(scale(radial, major), scale(normal, minor)));
    points.push([p[0] + (next() - 0.5) * noise, p[1] + (next() - 0.5) * noise, p[2] + (next() - 0.5) * noise]);
    normals.push(normal);
  }
  return { axis, origin, major, minor, points, normals };
}

describe("refining a fitted surface without an array for every point", () => {
  it("ends on the very same parameters as a distance at a time did, for every kind", () => {
    const next = random(2026);
    const kinds = ["cylinder", "cone", "sphere", "torus"] as const;
    for (let c = 0; c < 120; c += 1) {
      // Mostly the few dozen corners a patch of a mesh has, now and then more than the 240 a refinement takes.
      const count = c % 12 === 0 ? 300 + Math.floor(next() * 500) : 8 + Math.floor(next() * 60);
      const { axis, origin, major, minor, points } = cloud(next, count, [0, 1e-5, 2e-3, 0.2][c % 4]);
      const off = (x: number) => x * (1 + (next() - 0.5) * 0.04) + (next() - 0.5) * 0.04;
      const tilted = unit([off(axis[0]), off(axis[1]), off(axis[2])]);
      const kind = kinds[c % 4];
      const start: AnalyticSurface = kind === "cylinder" ? { kind, origin: origin.map(off) as V3, axis: tilted, radius: off(major) }
        : kind === "cone" ? { kind, apex: origin.map(off) as V3, axis: tilted, halfAngle: 0.2 + next() }
        : kind === "sphere" ? { kind, center: origin.map(off) as V3, radius: off(major + minor) }
        : { kind, center: origin.map(off) as V3, axis: tilted, major: off(major), minor: off(minor) };
      const iterations = c % 3 === 0 ? 40 : 15;
      expect(refine(start, points, iterations), `case ${c} ${kind}`).toEqual(refinedTheOldWay(start, points, iterations));
    }
  });

  it("fits the same circle through points in 3D", () => {
    const next = random(77);
    for (let c = 0; c < 200; c += 1) {
      const { points } = cloud(next, 3 + Math.floor(next() * 60), [0, 1e-4, 0.5][c % 3]);
      expect(fitCircle3D(points), `case ${c}`).toEqual(circleTheOldWay(points));
    }
  });

  it("still finds a ring's two radii from a noisy part of it", () => {
    const next = random(5);
    const { axis, major, minor, points, normals } = cloud(next, 60, 1e-4);
    const torus = fitTorus(points, normals)!;
    expect(torus.major).toBeCloseTo(major, 2);
    expect(torus.minor).toBeCloseTo(minor, 2);
    expect(Math.abs(dot(torus.axis, axis))).toBeGreaterThan(0.9999);
    expect(norm(cross(torus.axis, axis))).toBeLessThan(0.02);
  });
});
