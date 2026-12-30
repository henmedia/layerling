import { describe, expect, it } from "vitest";
import { applySurfaceTexture, insideToScreenPositions, normalizeSurfaceTexture, surfaceTextureFaceIds } from "@/lib/surfaceTexture";
import { faceCross, normalsAndCreases, prepareSurfaceBase, surfaceFaceNormals, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

type Vec3 = [number, number, number];

function add(a: Vec3, b: Vec3): Vec3 {
  return [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
}
function sub(a: Vec3, b: Vec3): Vec3 {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}
function scale(a: Vec3, s: number): Vec3 {
  return [a[0] * s, a[1] * s, a[2] * s];
}
function cross(a: Vec3, b: Vec3): Vec3 {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}
function norm(a: Vec3): Vec3 {
  const l = Math.hypot(a[0], a[1], a[2]) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
}

/**
 * Closed cylinder (inside frame: y up, radius R, height H) with `rings` bands along its mantle so quads are ~2.5 mm,
 * optionally injecting hairline slivers into selected quads while staying closed and manifold.
 */
function cylinderWithSlivers(
  R: number,
  H: number,
  segs: number,
  rings: number,
  slivers: { seg: number; ring: number; height: number; tiltDeg: number; pair?: boolean; chain3?: boolean }[] = [],
): number[] {
  const out: number[] = [];
  const pushTri = (a: Vec3, b: Vec3, c: Vec3) => out.push(...a, ...b, ...c);
  const pt = (k: number, r: number): Vec3 => {
    const a = (2 * Math.PI * (k % segs)) / segs;
    return [R * Math.cos(a), (H * r) / rings, R * Math.sin(a)];
  };
  const sliverMap = new Map(slivers.map((s) => [`${s.seg},${s.ring}`, s]));

  /** Place apex `m` at height `h` off edge `a-c`, tilted by `tiltDeg` off the surface normal. */
  const splitSliver = (a: Vec3, b: Vec3, c: Vec3, h: number, tiltDeg: number): Vec3 => {
    const e = norm(sub(c, a));
    const n = norm(cross(sub(b, a), sub(c, a)));
    const t = norm(cross(e, n));
    const rad = (tiltDeg * Math.PI) / 180;
    const mid = scale(add(a, c), 0.5);
    return add(mid, add(scale(t, h * Math.cos(rad)), scale(n, h * Math.sin(rad))));
  };

  for (let k = 0; k < segs; k += 1) {
    // Top and bottom caps (wound outward in inside frame, y up).
    pushTri([0, H, 0], pt(k + 1, rings), pt(k, rings));
    pushTri([0, 0, 0], pt(k, 0), pt(k + 1, 0));
    for (let r = 0; r < rings; r += 1) {
      // Outward-wound quad on mantle: a=(k,r), b=(k,r+1), c=(k+1,r+1), d=(k+1,r)
      const a = pt(k, r), b = pt(k, r + 1), c = pt(k + 1, r + 1), d = pt(k + 1, r);
      const spec = sliverMap.get(`${k},${r}`);
      if (!spec) {
        pushTri(a, b, c);
        pushTri(a, c, d);
        continue;
      }
      const m1 = splitSliver(a, b, c, spec.height, spec.tiltDeg);
      if (spec.chain3) {
        // Middle sliver (a, m1, c) flanked by sliver (c, m2, a) on a-c AND sliver (a, m3, m1) on a-m1: needs two passes.
        const m2 = splitSliver(c, d, a, spec.height, spec.tiltDeg);
        const m3 = splitSliver(a, b, m1, spec.height, spec.tiltDeg);
        pushTri(a, m1, c);
        pushTri(m1, b, c);
        pushTri(a, m3, m1);
        pushTri(a, b, m3);
        pushTri(m3, b, m1);
        pushTri(c, m2, a);
        pushTri(c, d, m2);
        pushTri(m2, d, a);
      } else if (spec.pair) {
        const m2 = splitSliver(c, d, a, spec.height, spec.tiltDeg);
        pushTri(a, m1, c);
        pushTri(a, b, m1);
        pushTri(m1, b, c);
        pushTri(c, m2, a);
        pushTri(c, d, m2);
        pushTri(m2, d, a);
      } else {
        pushTri(a, m1, c);
        pushTri(a, b, m1);
        pushTri(m1, b, c);
        pushTri(a, c, d);
      }
    }
  }
  return out;
}

/** Closed box (inside frame, y up) with a real narrow vertical step of `stepH` mm across the middle of its top face. */
function steppedBox(w: number, h: number, d: number, stepH: number): number[] {
  const out: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, dd: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...dd);
  const x0 = -w / 2, xm = 0, x1 = w / 2, z0 = -d / 2, z1 = d / 2;
  const yL = h, yR = h + stepH;
  quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
  quad([x0, yL, z1], [xm, yL, z1], [xm, yL, z0], [x0, yL, z0]);
  quad([xm, yL, z1], [xm, yR, z1], [xm, yR, z0], [xm, yL, z0]);
  quad([xm, yR, z1], [x1, yR, z1], [x1, yR, z0], [xm, yR, z0]);
  quad([x0, 0, z0], [x0, 0, z1], [x0, yL, z1], [x0, yL, z0]);
  quad([x1, 0, z1], [x1, 0, z0], [x1, yR, z0], [x1, yR, z1]);
  quad([x0, 0, z1], [xm, 0, z1], [xm, yL, z1], [x0, yL, z1]);
  quad([xm, 0, z1], [x1, 0, z1], [x1, yR, z1], [xm, yR, z1]);
  quad([xm, 0, z0], [x0, 0, z0], [x0, yL, z0], [xm, yL, z0]);
  quad([x1, 0, z0], [xm, 0, z0], [xm, yR, z0], [x1, yR, z0]);
  return out;
}

/** Closed box (inside frame, y up) with a real narrow 45-degree bevel of width `bevel` mm along its top-front edge. */
function bevelledBox(w: number, h: number, d: number, bevel: number): number[] {
  const out: number[] = [];
  const quad = (a: Vec3, b: Vec3, c: Vec3, dd: Vec3) => out.push(...a, ...b, ...c, ...a, ...c, ...dd);
  const x0 = -w / 2, x1 = w / 2, z0 = -d / 2, z1 = d / 2, zb = z1 - bevel, yb = h - bevel;
  quad([x0, 0, z0], [x1, 0, z0], [x1, 0, z1], [x0, 0, z1]);
  quad([x1, 0, z0], [x0, 0, z0], [x0, h, z0], [x1, h, z0]);
  quad([x0, h, zb], [x1, h, zb], [x1, h, z0], [x0, h, z0]);
  quad([x0, 0, z1], [x1, 0, z1], [x1, yb, z1], [x0, yb, z1]);
  quad([x0, yb, z1], [x1, yb, z1], [x1, h, zb], [x0, h, zb]);
  quad([x0, 0, z0], [x0, 0, z1], [x0, yb, z1], [x0, h, z0]);
  out.push(x0, yb, z1, x0, h, zb, x0, h, z0);
  quad([x1, 0, z1], [x1, 0, z0], [x1, h, z0], [x1, yb, z1]);
  out.push(x1, yb, z1, x1, h, z0, x1, h, zb);
  return out;
}

/** Radial distance from the Y axis to the mesh surface along angle `theta` at height `y` (inside frame, y up). */
function surfaceRadiusAt(vertices: ArrayLike<number>, indices: ArrayLike<number>, y: number, theta: number) {
  const dx = Math.cos(theta), dz = Math.sin(theta);
  let best = Infinity;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t] * 3, b = indices[t + 1] * 3, c = indices[t + 2] * 3;
    const ay = vertices[a + 1], by = vertices[b + 1], cy = vertices[c + 1];
    if ((ay < y && by < y && cy < y) || (ay > y && by > y && cy > y)) continue;
    const ax = vertices[a], az = vertices[a + 2];
    const e1x = vertices[b] - ax, e1y = by - ay, e1z = vertices[b + 2] - az;
    const e2x = vertices[c] - ax, e2y = cy - ay, e2z = vertices[c + 2] - az;
    // Ray from (0, y, 0) along (dx, 0, dz): P = D x E2
    const px = -dz * e2y, py = dz * e2x - dx * e2z, pz = dx * e2y;
    const det = e1x * px + e1y * py + e1z * pz;
    if (Math.abs(det) < 1e-12) continue;
    const tx = -ax, ty = y - ay, tz = -az;
    const u = (tx * px + ty * py + tz * pz) / det;
    if (u < -1e-7 || u > 1 + 1e-7) continue;
    const qx = ty * e1z - tz * e1y, qy = tz * e1x - tx * e1z, qz = tx * e1y - ty * e1x;
    const v = (dx * qx + dz * qz) / det;
    if (v < -1e-7 || u + v > 1 + 1e-7) continue;
    const dist = (e2x * qx + e2y * qy + e2z * qz) / det;
    if (dist > 0 && dist < best) best = dist;
  }
  return best;
}

describe("surface texture sliver normal handling (Discussion #3206)", () => {
  const R = 15, H = 30, SEGS = 48, RINGS = 12;
  const slivers = [
    // Single hairline slivers (0.004 mm and 0.02 mm tall, tilted 60 deg)
    { seg: 4, ring: 5, height: 0.004, tiltDeg: 60 },
    { seg: 12, ring: 6, height: 0.02, tiltDeg: 55 },
    // Two adjacent slivers sharing their long edge
    { seg: 20, ring: 5, height: 0.004, tiltDeg: 65, pair: true },
    // Chain of three adjacent slivers (middle one resolves only on pass 2)
    { seg: 28, ring: 6, height: 0.004, tiltDeg: 60, chain3: true },
    // Needle sliver (0.06 mm tall over ~3 mm diagonal, L/h > 20, tilted 18 deg: triggers crease at edgeAngle=30 without fix)
    { seg: 36, ring: 5, height: 0.06, tiltDeg: 18 },
    // Near-vertical tilt (~89 deg) so its raw normal points nearly along +Z (must not trigger flatCaps on mantle)
    { seg: 42, ring: 6, height: 0.004, tiltDeg: 89 },
  ];
  const cleanSoup = cylinderWithSlivers(R, H, SEGS, RINGS);
  const sliverSoup = cylinderWithSlivers(R, H, SEGS, RINGS, slivers);

  it("keeps the same face count and crease-free mantle on a body with hairline and chained slivers", () => {
    const cleanBase = prepareSurfaceBase(insideToScreenPositions(cleanSoup));
    const sliverBase = prepareSurfaceBase(insideToScreenPositions(sliverSoup));
    expect(surfaceMeshReport(sliverBase.indices, sliverBase.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    // Slivers were not welded away — the test mesh actually has more triangles than the clean one.
    expect(sliverBase.indices.length).toBeGreaterThan(cleanBase.indices.length);

    const cleanFaces = surfaceTextureFaceIds(cleanBase, 30);
    const sliverFaces = surfaceTextureFaceIds(sliverBase, 30);
    expect(sliverFaces.count).toBe(cleanFaces.count);

    // No false creases in the middle of the mantle.
    const parents = Uint32Array.from({ length: sliverBase.indices.length / 3 }, (_, i) => i);
    const { crease } = normalsAndCreases(sliverBase.vertices, sliverBase.indices, 30, sliverBase, parents);
    let mantleCreases = 0;
    for (let i = 0; i < crease.length; i += 1) {
      const z = sliverBase.vertices[i * 3 + 2];
      if (crease[i] && z > 2 && z < 28) mantleCreases += 1;
    }
    expect(mantleCreases).toBe(0);
  });

  it("cuts grooves with picked face and all-over nearly identically to the clean body, at fade 1 and 0, staying closed", () => {
    const mantle = normalizeSurfaceTexture({ faces: [{ at: [1, 0.5, 0.5], normal: [1, 0, 0] }] }).faces;
    for (const faces of [mantle, []] as const) {
      for (const fade of [1, 0] as const) {
        const settings = { pattern: "grooves", spacing: 2, depth: 0.5, direction: "inward", projection: "cylinder", axis: "z", faces, fade } as const;
        const clean = applySurfaceTexture(cleanSoup, settings);
        const slivered = applySurfaceTexture(sliverSoup, settings);
        expect(surfaceMeshReport(slivered.indices, slivered.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
        expect(slivered.stats.around).toBe(clean.stats.around);

        // Sample the exact groove surface right across every injected sliver's quad (in y and theta).
        let checked = 0;
        let maxDiff = 0;
        for (const s of slivers) {
          const yCenter = ((s.ring + 0.5) * H) / RINGS;
          const aCenter = ((s.seg + 0.5) * 2 * Math.PI) / SEGS;
          for (const dy of [-0.6, 0, 0.6]) {
            for (let k = -3; k <= 3; k += 1) {
              const theta = aCenter + (k * 0.35) / R;
              const rClean = surfaceRadiusAt(clean.vertices, clean.indices, yCenter + dy, theta);
              const rSliver = surfaceRadiusAt(slivered.vertices, slivered.indices, yCenter + dy, theta);
              expect(Number.isFinite(rClean) && Number.isFinite(rSliver)).toBe(true);
              maxDiff = Math.max(maxDiff, Math.abs(rClean - rSliver));
              checked += 1;
            }
          }
        }
        expect(checked).toBe(slivers.length * 3 * 7);
        // Without the fix, fade 1 leaves 0.5 mm uncut islands and fade 0 leaves scratches on the slivers.
        expect(maxDiff).toBeLessThan(0.05);
      }
    }
  }, 60_000);

  it("keeps a real narrow step (0.04 mm) and bevel (0.04 mm) as sharp edges", () => {
    // 1. 0.04 mm vertical step between two parallel top faces
    const stepBase = prepareSurfaceBase(insideToScreenPositions(steppedBox(20, 10, 20, 0.04)));
    expect(surfaceMeshReport(stepBase.indices, stepBase.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    const stepNormals = surfaceFaceNormals(stepBase);
    let riserTris = 0;
    for (let f = 0; f < stepBase.indices.length / 3; f += 1) {
      const a = stepBase.indices[f * 3], b = stepBase.indices[f * 3 + 1], c = stepBase.indices[f * 3 + 2];
      // Riser triangles lie in x = 0 with z between 10 and 10.04 (screen frame: z up).
      const onStep = [a, b, c].every((i) => Math.abs(stepBase.vertices[i * 3]) < 1e-6 && stepBase.vertices[i * 3 + 2] >= 10 - 1e-6);
      if (!onStep) continue;
      riserTris += 1;
      // Riser normal must still point along -X, NOT flattened to +Z.
      expect(stepNormals[f * 3]).toBeLessThan(-0.99);
    }
    expect(riserTris).toBe(2);
    // The step splits the top into two distinct faces (bottom, 4 sides, low top, riser, high top = 8).
    const stepFaces = surfaceTextureFaceIds(stepBase, 30);
    expect(stepFaces.count).toBeGreaterThanOrEqual(8);

    // 2. 0.04 mm 45-degree bevel between two 90-degree faces
    const bevelBase = prepareSurfaceBase(insideToScreenPositions(bevelledBox(20, 10, 20, 0.04)));
    expect(surfaceMeshReport(bevelBase.indices, bevelBase.vertices.length / 3)).toMatchObject({ openEdges: 0, nonManifoldEdges: 0, shells: 1 });
    const bevelNormals = surfaceFaceNormals(bevelBase);
    let bevelTris = 0;
    for (let f = 0; f < bevelBase.indices.length / 3; f += 1) {
      const [x, y, z] = faceCross(bevelBase.vertices, bevelBase.indices[f * 3], bevelBase.indices[f * 3 + 1], bevelBase.indices[f * 3 + 2]);
      const l = Math.hypot(x, y, z);
      // Screen frame: front is -Y, top is +Z, so the 45-degree bevel normal is (0, -0.707, 0.707).
      if (l > 0 && y / l < -0.5 && z / l > 0.5) {
        bevelTris += 1;
        expect(bevelNormals[f * 3 + 1]).toBeCloseTo(-Math.SQRT1_2, 6);
        expect(bevelNormals[f * 3 + 2]).toBeCloseTo(Math.SQRT1_2, 6);
      }
    }
    expect(bevelTris).toBe(2);
    const parents = Uint32Array.from({ length: bevelBase.indices.length / 3 }, (_, i) => i);
    const { crease } = normalsAndCreases(bevelBase.vertices, bevelBase.indices, 30, bevelBase, parents);
    const bevelCreases = [];
    for (let i = 0; i < crease.length; i += 1) {
      if (crease[i] && bevelBase.vertices[i * 3 + 2] > 9.9 && bevelBase.vertices[i * 3 + 1] < -9.9) bevelCreases.push(i);
    }
    expect(bevelCreases.length).toBeGreaterThanOrEqual(4);

    // 3. Flat thin cap strips meeting a perpendicular mantle (128-segment zigzag cap: corner triangle h ≈ 0.024 mm)
    const segs = 128, R = 20, H = 30;
    const at = (k: number, y: number): Vec3 => {
      const a = (2 * Math.PI * (k % segs)) / segs;
      return [R * Math.cos(a), y, R * Math.sin(a)];
    };
    const stripCyl: number[] = [];
    for (let k = 0; k < segs; k += 1) {
      stripCyl.push(...at(k, 0), ...at(k, H), ...at(k + 1, H), ...at(k, 0), ...at(k + 1, H), ...at(k + 1, 0));
    }
    let lo = 0, hi = segs - 1;
    for (let turn = true; hi - lo > 1; turn = !turn) {
      const [a, b, c] = turn ? [lo, lo + 1, hi] : [lo, hi - 1, hi];
      stripCyl.push(...at(a, H), ...at(c, H), ...at(b, H), ...at(a, 0), ...at(b, 0), ...at(c, 0));
      if (turn) lo += 1;
      else hi -= 1;
    }
    const stripBase = prepareSurfaceBase(insideToScreenPositions(stripCyl));
    const stripNormals = surfaceFaceNormals(stripBase);
    let topCapTris = 0;
    for (let f = 0; f < stripBase.indices.length / 3; f += 1) {
      const onTop = [0, 1, 2].every((k) => Math.abs(stripBase.vertices[stripBase.indices[f * 3 + k] * 3 + 2] - H) < 1e-6);
      if (!onTop) continue;
      topCapTris += 1;
      // Every flat top cap triangle — including the 0.024 mm rim corner — must keep its +Z normal.
      expect(stripNormals[f * 3 + 2]).toBeGreaterThan(0.999999);
    }
    expect(topCapTris).toBe(segs - 2);
  });

  it("returns bit-identical normals to faceCross on a body without slivers and caches per base", () => {
    const cleanBase = prepareSurfaceBase(insideToScreenPositions(cleanSoup));
    const fn = surfaceFaceNormals(cleanBase);
    // Cached per base: same TypedArray instance returned on repeat call.
    expect(surfaceFaceNormals(cleanBase)).toBe(fn);
    const v = cleanBase.vertices, I = cleanBase.indices;
    for (let f = 0; f < I.length / 3; f += 1) {
      const [x, y, z] = faceCross(v, I[f * 3], I[f * 3 + 1], I[f * 3 + 2]);
      const l = Math.hypot(x, y, z);
      const ex = l > 0 ? x / l : 0;
      const ey = l > 0 ? y / l : 0;
      const ez = l > 0 ? z / l : 0;
      expect(Object.is(fn[f * 3], ex)).toBe(true);
      expect(Object.is(fn[f * 3 + 1], ey)).toBe(true);
      expect(Object.is(fn[f * 3 + 2], ez)).toBe(true);
    }
  });
});
