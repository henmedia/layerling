/*
 * Analytic surfaces fitted to the corners of a triangle mesh: plane, cylinder, cone, sphere and torus, the surfaces a
 * CAD program's STL is made of. A mesh exported from a CAD program has its corners on the real surface (a cylinder's
 * corners on the cylinder, to float precision); the triangles between them are chords. So the corners are what the
 * fits measure, and the triangles' normals only give the first guess and the side the surface faces.
 *
 * Every fit starts in closed form (an eigenvector, a linear least-squares solve) and is then refined by
 * Levenberg-Marquardt on the true distances of the points to the surface.
 */

export type V3 = [number, number, number];

export type PlaneSurface = { kind: "plane"; normal: V3; offset: number };
export type CylinderSurface = { kind: "cylinder"; origin: V3; axis: V3; radius: number };
/** One nappe: opening towards +axis from the apex, half the opening angle in radians. */
export type ConeSurface = { kind: "cone"; apex: V3; axis: V3; halfAngle: number };
export type SphereSurface = { kind: "sphere"; center: V3; radius: number };
/** The tube of radius `minor` round the circle of radius `major` about `axis` through `center`. */
export type TorusSurface = { kind: "torus"; center: V3; axis: V3; major: number; minor: number };
export type AnalyticSurface = PlaneSurface | CylinderSurface | ConeSurface | SphereSurface | TorusSurface;
export type SurfaceKind = AnalyticSurface["kind"];

export const add = (a: V3, b: V3): V3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const scale = (a: V3, s: number): V3 => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V3, b: V3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/**
 * Math.hypot of three numbers and of two, to the last digit as Chrome's engine works it out: scaled by the largest,
 * the squares added up with Kahan's correction. The built-in one makes a list of its arguments at every call and was
 * more than half the time of Make exact, which measures the distance of some hundred points a thousand times over.
 */
export function hypot3(x: number, y: number, z: number): number {
  const a = Math.abs(x), b = Math.abs(y), c = Math.abs(z);
  let max = a > 0 ? a : 0;
  if (b > max) max = b;
  if (c > max) max = c;
  if (max === 0) return a + b + c;
  if (max === Infinity) return max;
  let n = a / max;
  const first = n * n;
  n = b / max;
  let term = n * n;
  const second = first + term;
  const correction = second - first - term;
  n = c / max;
  term = n * n - correction;
  return Math.sqrt(second + term) * max;
}

export function hypot2(x: number, y: number): number {
  const a = Math.abs(x), b = Math.abs(y);
  let max = a > 0 ? a : 0;
  if (b > max) max = b;
  if (max === 0) return a + b;
  if (max === Infinity) return max;
  const m = a / max, n = b / max;
  return Math.sqrt(m * m + n * n) * max;
}

export const norm = (a: V3) => hypot3(a[0], a[1], a[2]);
export const unit = (a: V3): V3 => {
  const l = norm(a);
  return l > 0 ? [a[0] / l, a[1] / l, a[2] / l] : [0, 0, 1];
};

/**
 * The largest and the smallest of many numbers. Math.max(...values) passes each one as an argument and overflows the
 * stack from about a hundred thousand on: a fine sphere has a quarter of a million triangles.
 */
export function maxOf(values: ArrayLike<number>): number {
  let out = -Infinity;
  for (let i = 0; i < values.length; i += 1) if (values[i] > out) out = values[i];
  return out;
}

export function minOf(values: ArrayLike<number>): number {
  let out = Infinity;
  for (let i = 0; i < values.length; i += 1) if (values[i] < out) out = values[i];
  return out;
}

/** Two unit vectors at right angles to `axis` and to each other, the same every time for the same axis. */
export function perpendicularFrame(axis: V3): [V3, V3] {
  const a = unit(axis);
  const helper: V3 = Math.abs(a[0]) < 0.6 ? [1, 0, 0] : Math.abs(a[1]) < 0.6 ? [0, 1, 0] : [0, 0, 1];
  const x = unit(cross(helper, a));
  return [x, cross(a, x)];
}

const eigenMinVec = new Float64Array(3);

/**
 * Unrolled 3x3 Jacobi eigensolver returning only the smallest-eigenvalue unit eigenvector in `eigenMinVec`.
 * Exact same sweep order, pivot thresholds and IEEE-754 operations as `symmetricEigen`, with zero allocations.
 */
function smallestEigenvector3x3(
  m00: number, m01: number, m02: number,
  m10: number, m11: number, m12: number,
  m20: number, m21: number, m22: number,
): void {
  let a00 = m00, a01 = m01, a02 = m02;
  let a10 = m10, a11 = m11, a12 = m12;
  let a20 = m20, a21 = m21, a22 = m22;
  let v00 = 1, v01 = 0, v02 = 0;
  let v10 = 0, v11 = 1, v12 = 0;
  let v20 = 0, v21 = 0, v22 = 1;
  for (let sweep = 0; sweep < 50; sweep += 1) {
    if (Math.abs(a01) + Math.abs(a02) + Math.abs(a12) < 1e-30) break;
    if (Math.abs(a01) >= 1e-300) {
      const theta = (a11 - a00) / (2 * a01);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a00, p1 = a01; a00 = c * p0 - s * p1; a01 = s * p0 + c * p1;
      p0 = a10; p1 = a11; a10 = c * p0 - s * p1; a11 = s * p0 + c * p1;
      p0 = a20; p1 = a21; a20 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a00; p1 = a10; a00 = c * p0 - s * p1; a10 = s * p0 + c * p1;
      p0 = a01; p1 = a11; a01 = c * p0 - s * p1; a11 = s * p0 + c * p1;
      p0 = a02; p1 = a12; a02 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = v00; p1 = v01; v00 = c * p0 - s * p1; v01 = s * p0 + c * p1;
      p0 = v10; p1 = v11; v10 = c * p0 - s * p1; v11 = s * p0 + c * p1;
      p0 = v20; p1 = v21; v20 = c * p0 - s * p1; v21 = s * p0 + c * p1;
    }
    if (Math.abs(a02) >= 1e-300) {
      const theta = (a22 - a00) / (2 * a02);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a00, p1 = a02; a00 = c * p0 - s * p1; a02 = s * p0 + c * p1;
      p0 = a10; p1 = a12; a10 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = a20; p1 = a22; a20 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = a00; p1 = a20; a00 = c * p0 - s * p1; a20 = s * p0 + c * p1;
      p0 = a01; p1 = a21; a01 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a02; p1 = a22; a02 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = v00; p1 = v02; v00 = c * p0 - s * p1; v02 = s * p0 + c * p1;
      p0 = v10; p1 = v12; v10 = c * p0 - s * p1; v12 = s * p0 + c * p1;
      p0 = v20; p1 = v22; v20 = c * p0 - s * p1; v22 = s * p0 + c * p1;
    }
    if (Math.abs(a12) >= 1e-300) {
      const theta = (a22 - a11) / (2 * a12);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a01, p1 = a02; a01 = c * p0 - s * p1; a02 = s * p0 + c * p1;
      p0 = a11; p1 = a12; a11 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = a21; p1 = a22; a21 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = a10; p1 = a20; a10 = c * p0 - s * p1; a20 = s * p0 + c * p1;
      p0 = a11; p1 = a21; a11 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a12; p1 = a22; a12 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = v01; p1 = v02; v01 = c * p0 - s * p1; v02 = s * p0 + c * p1;
      p0 = v11; p1 = v12; v11 = c * p0 - s * p1; v12 = s * p0 + c * p1;
      p0 = v21; p1 = v22; v21 = c * p0 - s * p1; v22 = s * p0 + c * p1;
    }
  }
  let i0 = 0, d0 = a00;
  let i1 = 1, d1 = a11;
  let i2 = 2, d2 = a22;
  if (d0 > d1) { const ti = i0; i0 = i1; i1 = ti; const td = d0; d0 = d1; d1 = td; }
  if (d1 > d2) { const ti = i1; i1 = i2; i2 = ti; const td = d1; d1 = d2; d2 = td; }
  if (d0 > d1) { const ti = i0; i0 = i1; i1 = ti; }
  const ex = i0 === 0 ? v00 : i0 === 1 ? v01 : v02;
  const ey = i0 === 0 ? v10 : i0 === 1 ? v11 : v12;
  const ez = i0 === 0 ? v20 : i0 === 1 ? v21 : v22;
  const l = hypot3(ex, ey, ez);
  if (l > 0) {
    eigenMinVec[0] = ex / l; eigenMinVec[1] = ey / l; eigenMinVec[2] = ez / l;
  } else {
    eigenMinVec[0] = 0; eigenMinVec[1] = 0; eigenMinVec[2] = 1;
  }
}

/** Eigenvalues (ascending) and eigenvectors (columns, same order) of a symmetric 3x3 matrix, by Jacobi rotations. */
export function symmetricEigen(m: readonly (readonly number[] | Float64Array)[]): { values: number[]; vectors: V3[] } {
  let a00 = m[0][0], a01 = m[0][1], a02 = m[0][2];
  let a10 = m[1][0], a11 = m[1][1], a12 = m[1][2];
  let a20 = m[2][0], a21 = m[2][1], a22 = m[2][2];
  let v00 = 1, v01 = 0, v02 = 0;
  let v10 = 0, v11 = 1, v12 = 0;
  let v20 = 0, v21 = 0, v22 = 1;
  for (let sweep = 0; sweep < 50; sweep += 1) {
    if (Math.abs(a01) + Math.abs(a02) + Math.abs(a12) < 1e-30) break;
    if (Math.abs(a01) >= 1e-300) {
      const theta = (a11 - a00) / (2 * a01);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a00, p1 = a01; a00 = c * p0 - s * p1; a01 = s * p0 + c * p1;
      p0 = a10; p1 = a11; a10 = c * p0 - s * p1; a11 = s * p0 + c * p1;
      p0 = a20; p1 = a21; a20 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a00; p1 = a10; a00 = c * p0 - s * p1; a10 = s * p0 + c * p1;
      p0 = a01; p1 = a11; a01 = c * p0 - s * p1; a11 = s * p0 + c * p1;
      p0 = a02; p1 = a12; a02 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = v00; p1 = v01; v00 = c * p0 - s * p1; v01 = s * p0 + c * p1;
      p0 = v10; p1 = v11; v10 = c * p0 - s * p1; v11 = s * p0 + c * p1;
      p0 = v20; p1 = v21; v20 = c * p0 - s * p1; v21 = s * p0 + c * p1;
    }
    if (Math.abs(a02) >= 1e-300) {
      const theta = (a22 - a00) / (2 * a02);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a00, p1 = a02; a00 = c * p0 - s * p1; a02 = s * p0 + c * p1;
      p0 = a10; p1 = a12; a10 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = a20; p1 = a22; a20 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = a00; p1 = a20; a00 = c * p0 - s * p1; a20 = s * p0 + c * p1;
      p0 = a01; p1 = a21; a01 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a02; p1 = a22; a02 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = v00; p1 = v02; v00 = c * p0 - s * p1; v02 = s * p0 + c * p1;
      p0 = v10; p1 = v12; v10 = c * p0 - s * p1; v12 = s * p0 + c * p1;
      p0 = v20; p1 = v22; v20 = c * p0 - s * p1; v22 = s * p0 + c * p1;
    }
    if (Math.abs(a12) >= 1e-300) {
      const theta = (a22 - a11) / (2 * a12);
      const t = Math.sign(theta || 1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
      const c = 1 / Math.sqrt(t * t + 1);
      const s = t * c;
      let p0 = a01, p1 = a02; a01 = c * p0 - s * p1; a02 = s * p0 + c * p1;
      p0 = a11; p1 = a12; a11 = c * p0 - s * p1; a12 = s * p0 + c * p1;
      p0 = a21; p1 = a22; a21 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = a10; p1 = a20; a10 = c * p0 - s * p1; a20 = s * p0 + c * p1;
      p0 = a11; p1 = a21; a11 = c * p0 - s * p1; a21 = s * p0 + c * p1;
      p0 = a12; p1 = a22; a12 = c * p0 - s * p1; a22 = s * p0 + c * p1;
      p0 = v01; p1 = v02; v01 = c * p0 - s * p1; v02 = s * p0 + c * p1;
      p0 = v11; p1 = v12; v11 = c * p0 - s * p1; v12 = s * p0 + c * p1;
      p0 = v21; p1 = v22; v21 = c * p0 - s * p1; v22 = s * p0 + c * p1;
    }
  }
  let i0 = 0, d0 = a00;
  let i1 = 1, d1 = a11;
  let i2 = 2, d2 = a22;
  if (d0 > d1) { const ti = i0; i0 = i1; i1 = ti; const td = d0; d0 = d1; d1 = td; }
  if (d1 > d2) { const ti = i1; i1 = i2; i2 = ti; const td = d1; d1 = d2; d2 = td; }
  if (d0 > d1) { const ti = i0; i0 = i1; i1 = ti; const td = d0; d0 = d1; d1 = td; }
  const vec = (i: number): V3 => (i === 0 ? unit([v00, v10, v20]) : i === 1 ? unit([v01, v11, v21]) : unit([v02, v12, v22]));
  return { values: [d0, d1, d2], vectors: [vec(i0), vec(i1), vec(i2)] };
}

/** Solves the small dense system A x = b (Gaussian elimination with pivoting); null when it is singular. */
export function solveLinear(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = A.map((row, i) => [...row, b[i]]);
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < n; row += 1) if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    if (Math.abs(m[pivot][col]) < 1e-14) return null;
    [m[col], m[pivot]] = [m[pivot], m[col]];
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const f = m[row][col] / m[col][col];
      if (f === 0) continue;
      for (let k = col; k <= n; k += 1) m[row][k] -= f * m[col][k];
    }
  }
  return m.map((row, i) => row[n] / row[i]);
}

function centroid(points: V3[]): V3 {
  const c: V3 = [0, 0, 0];
  for (const p of points) { c[0] += p[0]; c[1] += p[1]; c[2] += p[2]; }
  return scale(c, 1 / Math.max(1, points.length));
}

const covScratch = [new Float64Array(3), new Float64Array(3), new Float64Array(3)];

function covarianceInto(points: V3[], center: V3) {
  const [r0, r1, r2] = covScratch;
  r0[0] = 0; r0[1] = 0; r0[2] = 0;
  r1[0] = 0; r1[1] = 0; r1[2] = 0;
  r2[0] = 0; r2[1] = 0; r2[2] = 0;
  // Written out, without an array for each point's offset: the same nine sums in the same order.
  for (const p of points) {
    const x = p[0] - center[0], y = p[1] - center[1], z = p[2] - center[2];
    r0[0] += x * x; r0[1] += x * y; r0[2] += x * z;
    r1[0] += y * x; r1[1] += y * y; r1[2] += y * z;
    r2[0] += z * x; r2[1] += z * y; r2[2] += z * z;
  }
  return covScratch;
}

/** In-place Gaussian elimination with partial pivoting on preallocated augmented rows `m[0..n-1][0..n]`. */
function solveAugmentedInPlace(m: Float64Array[], n: number, out: Float64Array): boolean {
  for (let col = 0; col < n; col += 1) {
    let pivot = col;
    let best = Math.abs(m[col][col]);
    for (let row = col + 1; row < n; row += 1) {
      const av = Math.abs(m[row][col]);
      if (av > best) { pivot = row; best = av; }
    }
    if (best < 1e-14) return false;
    if (pivot !== col) {
      const tmp = m[col]; m[col] = m[pivot]; m[pivot] = tmp;
    }
    const pivRow = m[col];
    const pivVal = pivRow[col];
    for (let row = 0; row < n; row += 1) {
      if (row === col) continue;
      const curRow = m[row];
      const f = curRow[col] / pivVal;
      if (f === 0) continue;
      for (let k = col; k <= n; k += 1) curRow[k] -= f * pivRow[k];
    }
  }
  for (let i = 0; i < n; i += 1) out[i] = m[i][n] / m[i][i];
  return true;
}

/** Signed distance: positive on the side the surface's own normal points to (outside a cylinder, cone, sphere, torus). */
export function surfaceDistance(s: AnalyticSurface, p: V3): number {
  const px = p[0], py = p[1], pz = p[2];
  switch (s.kind) {
    case "plane": {
      const n = s.normal;
      return n[0] * px + n[1] * py + n[2] * pz - s.offset;
    }
    case "cylinder": {
      const o = s.origin, a = s.axis;
      const dx = px - o[0], dy = py - o[1], dz = pz - o[2];
      const h = dx * a[0] + dy * a[1] + dz * a[2];
      return hypot3(dx - a[0] * h, dy - a[1] * h, dz - a[2] * h) - s.radius;
    }
    case "sphere": {
      const c = s.center;
      return hypot3(px - c[0], py - c[1], pz - c[2]) - s.radius;
    }
    case "cone": {
      const o = s.apex, a = s.axis;
      const dx = px - o[0], dy = py - o[1], dz = pz - o[2];
      const h = dx * a[0] + dy * a[1] + dz * a[2];
      const rho = hypot3(dx - a[0] * h, dy - a[1] * h, dz - a[2] * h);
      return rho * Math.cos(s.halfAngle) - h * Math.sin(s.halfAngle);
    }
    case "torus": {
      const c = s.center, a = s.axis;
      const dx = px - c[0], dy = py - c[1], dz = pz - c[2];
      const h = dx * a[0] + dy * a[1] + dz * a[2];
      const rho = hypot3(dx - a[0] * h, dy - a[1] * h, dz - a[2] * h);
      return hypot2(rho - s.major, h) - s.minor;
    }
  }
}

/** The unit normal of the surface nearest `p`, pointing the way the distance grows. */
export function surfaceNormal(s: AnalyticSurface, p: V3): V3 {
  switch (s.kind) {
    case "plane":
      return s.normal;
    case "cylinder": {
      const d = sub(p, s.origin);
      return unit(sub(d, scale(s.axis, dot(d, s.axis))));
    }
    case "sphere":
      return unit(sub(p, s.center));
    case "cone": {
      const d = sub(p, s.apex);
      const h = dot(d, s.axis);
      const radial = unit(sub(d, scale(s.axis, h)));
      return unit(sub(scale(radial, Math.cos(s.halfAngle)), scale(s.axis, Math.sin(s.halfAngle))));
    }
    case "torus": {
      const d = sub(p, s.center);
      const h = dot(d, s.axis);
      const radial = unit(sub(d, scale(s.axis, h)));
      const spine = add(s.center, scale(radial, s.major));
      return unit(sub(p, spine));
    }
  }
}

export function fitPlane(points: V3[]): PlaneSurface {
  const len = points.length;
  let ox = 0, oy = 0, oz = 0;
  for (let i = 0; i < len; i += 1) {
    const p = points[i];
    ox += p[0]; oy += p[1]; oz += p[2];
  }
  const inv = 1 / Math.max(1, len);
  ox *= inv; oy *= inv; oz *= inv;
  let r00 = 0, r01 = 0, r02 = 0, r10 = 0, r11 = 0, r12 = 0, r20 = 0, r21 = 0, r22 = 0;
  for (let i = 0; i < len; i += 1) {
    const p = points[i];
    const x = p[0] - ox, y = p[1] - oy, z = p[2] - oz;
    r00 += x * x; r01 += x * y; r02 += x * z;
    r10 += y * x; r11 += y * y; r12 += y * z;
    r20 += z * x; r21 += z * y; r22 += z * z;
  }
  smallestEigenvector3x3(r00, r01, r02, r10, r11, r12, r20, r21, r22);
  const nx = eigenMinVec[0], ny = eigenMinVec[1], nz = eigenMinVec[2];
  return { kind: "plane", normal: [nx, ny, nz], offset: nx * ox + ny * oy + nz * oz };
}

const circleMat = [new Float64Array(4), new Float64Array(4), new Float64Array(4)];
const sphereMat = [new Float64Array(5), new Float64Array(5), new Float64Array(5), new Float64Array(5)];
const sphereSol = new Float64Array(4);
const coneMat = [new Float64Array(4), new Float64Array(4), new Float64Array(4)];
const coneSol = new Float64Array(3);
let torusMoved = new Float64Array(0);

/** Kasa's algebraic circle fit in the plane of `u`, `v` through `origin`: centre (3D) and radius. */
function fitCircleInPlane(points: V3[], origin: V3, u: V3, v: V3): { center: V3; radius: number } | null {
  // x^2 + y^2 + D x + E y + F = 0
  const [row0, row1, row2] = circleMat;
  row0[0] = 0; row0[1] = 0; row0[2] = 0; row0[3] = 0;
  row1[0] = 0; row1[1] = 0; row1[2] = 0; row1[3] = 0;
  row2[0] = 0; row2[1] = 0; row2[2] = 0; row2[3] = 0;
  // Each point's row (x, y, 1) written out, without arrays for it: the same sums in the same order.
  for (const p of points) {
    const dx = p[0] - origin[0], dy = p[1] - origin[1], dz = p[2] - origin[2];
    const x = dx * u[0] + dy * u[1] + dz * u[2], y = dx * v[0] + dy * v[1] + dz * v[2];
    const rhs = -(x * x + y * y);
    row0[3] += x * rhs; row1[3] += y * rhs; row2[3] += rhs;
    row0[0] += x * x; row0[1] += x * y; row0[2] += x;
    row1[0] += y * x; row1[1] += y * y; row1[2] += y;
    row2[0] += x; row2[1] += y; row2[2] += 1;
  }
  // Exact same Gaussian elimination with partial pivoting as solveLinear for n = 3.
  const m = circleMat;
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < 3; row += 1) if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    if (Math.abs(m[pivot][col]) < 1e-14) return null;
    if (pivot !== col) {
      const tmp = m[col]; m[col] = m[pivot]; m[pivot] = tmp;
    }
    for (let row = 0; row < 3; row += 1) {
      if (row === col) continue;
      const f = m[row][col] / m[col][col];
      if (f === 0) continue;
      for (let k = col; k <= 3; k += 1) m[row][k] -= f * m[col][k];
    }
  }
  const s0 = m[0][3] / m[0][0];
  const s1 = m[1][3] / m[1][1];
  const s2 = m[2][3] / m[2][2];
  const cx = -s0 / 2, cy = -s1 / 2;
  const r2 = cx * cx + cy * cy - s2;
  if (!(r2 > 0)) return null;
  return { center: add(origin, add(scale(u, cx), scale(v, cy))), radius: Math.sqrt(r2) };
}

/**
 * Zero-allocation circle-fit error on flat [x0, y0, z0, ...] coordinates for `fitTorus`'s golden-section search.
 * Uses the exact same IEEE-754 operations and sum order as `fitCircle3D`.
 */
function fitCircle3DErrorFlat(flat: Float64Array, count: number): number {
  const len3 = count * 3;
  let ox = 0, oy = 0, oz = 0;
  for (let at = 0; at < len3; at += 3) {
    ox += flat[at]; oy += flat[at + 1]; oz += flat[at + 2];
  }
  const inv = 1 / Math.max(1, count);
  ox *= inv; oy *= inv; oz *= inv;
  let r00 = 0, r01 = 0, r02 = 0, r10 = 0, r11 = 0, r12 = 0, r20 = 0, r21 = 0, r22 = 0;
  for (let at = 0; at < len3; at += 3) {
    const x = flat[at] - ox, y = flat[at + 1] - oy, z = flat[at + 2] - oz;
    r00 += x * x; r01 += x * y; r02 += x * z;
    r10 += y * x; r11 += y * y; r12 += y * z;
    r20 += z * x; r21 += z * y; r22 += z * z;
  }
  smallestEigenvector3x3(r00, r01, r02, r10, r11, r12, r20, r21, r22);
  const nx = eigenMinVec[0], ny = eigenMinVec[1], nz = eigenMinVec[2];
  // Match perpendicularFrame(normal) to the last bit, including unit(axis).
  const nl = hypot3(nx, ny, nz);
  const ax = nl > 0 ? nx / nl : 0, ay = nl > 0 ? ny / nl : 0, az = nl > 0 ? nz / nl : 1;
  let hx = 0, hy = 0, hz = 0;
  if (Math.abs(ax) < 0.6) hx = 1;
  else if (Math.abs(ay) < 0.6) hy = 1;
  else hz = 1;
  const cxp = hy * az - hz * ay, cyp = hz * ax - hx * az, czp = hx * ay - hy * ax;
  const ul = hypot3(cxp, cyp, czp);
  const ux = ul > 0 ? cxp / ul : 0, uy = ul > 0 ? cyp / ul : 0, uz = ul > 0 ? czp / ul : 1;
  const vx = ay * uz - az * uy, vy = az * ux - ax * uz, vz = ax * uy - ay * ux;
  const [row0, row1, row2] = circleMat;
  row0[0] = 0; row0[1] = 0; row0[2] = 0; row0[3] = 0;
  row1[0] = 0; row1[1] = 0; row1[2] = 0; row1[3] = 0;
  row2[0] = 0; row2[1] = 0; row2[2] = 0; row2[3] = 0;
  for (let at = 0; at < len3; at += 3) {
    const dx = flat[at] - ox, dy = flat[at + 1] - oy, dz = flat[at + 2] - oz;
    const x = dx * ux + dy * uy + dz * uz, y = dx * vx + dy * vy + dz * vz;
    const rhs = -(x * x + y * y);
    row0[3] += x * rhs; row1[3] += y * rhs; row2[3] += rhs;
    row0[0] += x * x; row0[1] += x * y; row0[2] += x;
    row1[0] += y * x; row1[1] += y * y; row1[2] += y;
    row2[0] += x; row2[1] += y; row2[2] += 1;
  }
  const m = circleMat;
  for (let col = 0; col < 3; col += 1) {
    let pivot = col;
    for (let row = col + 1; row < 3; row += 1) if (Math.abs(m[row][col]) > Math.abs(m[pivot][col])) pivot = row;
    if (Math.abs(m[pivot][col]) < 1e-14) return Infinity;
    if (pivot !== col) {
      const tmp = m[col]; m[col] = m[pivot]; m[pivot] = tmp;
    }
    for (let row = 0; row < 3; row += 1) {
      if (row === col) continue;
      const f = m[row][col] / m[col][col];
      if (f === 0) continue;
      for (let k = col; k <= 3; k += 1) m[row][k] -= f * m[col][k];
    }
  }
  const s0 = m[0][3] / m[0][0];
  const s1 = m[1][3] / m[1][1];
  const s2 = m[2][3] / m[2][2];
  const cx = -s0 / 2, cy = -s1 / 2;
  const r2 = cx * cx + cy * cy - s2;
  if (!(r2 > 0)) return Infinity;
  const radius = Math.sqrt(r2);
  const c0 = ox + (ux * cx + vx * cy);
  const c1 = oy + (uy * cx + vy * cy);
  const c2 = oz + (uz * cx + vz * cy);
  let error = 0;
  for (let at = 0; at < len3; at += 3) {
    const px = flat[at], py = flat[at + 1], pz = flat[at + 2];
    const off = (px - ox) * nx + (py - oy) * ny + (pz - oz) * nz;
    const inPlane = hypot3(px - nx * off - c0, py - ny * off - c1, pz - nz * off - c2);
    error = Math.max(error, hypot2(inPlane - radius, off));
  }
  return error;
}

/** A circle through points in 3D: its plane, centre and radius, and how far the points are off it at most. */
export function fitCircle3D(points: V3[]): { center: V3; normal: V3; radius: number; error: number } | null {
  if (points.length < 3) return null;
  const origin = centroid(points);
  const normal = symmetricEigen(covarianceInto(points, origin)).vectors[0];
  const [u, v] = perpendicularFrame(normal);
  const circle = fitCircleInPlane(points, origin, u, v);
  if (!circle) return null;
  let error = 0;
  const c = circle.center;
  for (const p of points) {
    const off = (p[0] - origin[0]) * normal[0] + (p[1] - origin[1]) * normal[1] + (p[2] - origin[2]) * normal[2];
    const inPlane = hypot3(p[0] - normal[0] * off - c[0], p[1] - normal[1] * off - c[1], p[2] - normal[2] * off - c[2]);
    error = Math.max(error, hypot2(inPlane - circle.radius, off));
  }
  return { center: circle.center, normal, radius: circle.radius, error };
}

/**
 * How close a closed-form fit must come before it is refined: refinement makes a good start exact, it does not
 * rescue a bad one. Infinity refines always.
 */
export type FitOptions = {
  gate?: number;
  iterations?: number;
  /** A start further off than the gate gets this many steps to come within it, instead of being given up at once. */
  approach?: number;
};

const APPROACH_POINTS = 24;

function gated<S extends AnalyticSurface>(start: S, points: V3[], options: FitOptions): S | null {
  let near = start;
  if (options.gate !== undefined && maxDistance(start, points) > options.gate) {
    if (!options.approach) return null;
    // On few of the points: most starts this far off are no such surface at all, and are given up after it.
    const every = Math.ceil(points.length / APPROACH_POINTS);
    near = refine(start, every > 1 ? points.filter((_, i) => i % every === 0) : points, options.approach);
    if (!(maxDistance(near, points) <= options.gate)) return null;
  }
  return refine(near, points, options.iterations ?? 25);
}

export function fitSphere(points: V3[], options: FitOptions = {}): SphereSurface | null {
  // x^2+y^2+z^2 + D x + E y + F z + G = 0
  const [r0, r1, r2, r3] = sphereMat;
  r0.fill(0); r1.fill(0); r2.fill(0); r3.fill(0);
  const c0 = centroid(points);
  const c0x = c0[0], c0y = c0[1], c0z = c0[2];
  for (let k = 0; k < points.length; k += 1) {
    const p = points[k];
    const dx = p[0] - c0x, dy = p[1] - c0y, dz = p[2] - c0z;
    const rhs = -(dx * dx + dy * dy + dz * dz);
    r0[4] += dx * rhs; r1[4] += dy * rhs; r2[4] += dz * rhs; r3[4] += rhs;
    r0[0] += dx * dx; r0[1] += dx * dy; r0[2] += dx * dz; r0[3] += dx;
    r1[0] += dy * dx; r1[1] += dy * dy; r1[2] += dy * dz; r1[3] += dy;
    r2[0] += dz * dx; r2[1] += dz * dy; r2[2] += dz * dz; r2[3] += dz;
    r3[0] += dx; r3[1] += dy; r3[2] += dz; r3[3] += 1;
  }
  if (!solveAugmentedInPlace(sphereMat, 4, sphereSol)) return null;
  const cx = -sphereSol[0] / 2, cy = -sphereSol[1] / 2, cz = -sphereSol[2] / 2;
  const r2val = cx * cx + cy * cy + cz * cz - sphereSol[3];
  if (!(r2val > 0)) return null;
  return gated({ kind: "sphere", center: [c0x + cx, c0y + cy, c0z + cz], radius: Math.sqrt(r2val) }, points, options);
}

export function fitCylinder(points: V3[], normals: V3[], options: FitOptions = {}): CylinderSurface | null {
  // The normals of a cylinder are all at right angles to its axis.
  let m00 = 0, m01 = 0, m02 = 0, m10 = 0, m11 = 0, m12 = 0, m20 = 0, m21 = 0, m22 = 0;
  for (let k = 0; k < normals.length; k += 1) {
    const n = normals[k];
    const x = n[0], y = n[1], z = n[2];
    m00 += x * x; m01 += x * y; m02 += x * z;
    m10 += y * x; m11 += y * y; m12 += y * z;
    m20 += z * x; m21 += z * y; m22 += z * z;
  }
  smallestEigenvector3x3(m00, m01, m02, m10, m11, m12, m20, m21, m22);
  const axis: V3 = [eigenMinVec[0], eigenMinVec[1], eigenMinVec[2]];
  const [u, v] = perpendicularFrame(axis);
  const c = centroid(points);
  const circle = fitCircleInPlane(points, c, u, v);
  if (!circle) return null;
  return gated({ kind: "cylinder", origin: circle.center, axis, radius: circle.radius }, points, options);
}

export function fitCone(points: V3[], normals: V3[], options: FitOptions = {}): ConeSurface | null {
  // The normals of a cone make one angle with its axis: their tips lie on a circle of the unit sphere, in a plane.
  const nc = centroid(normals);
  const cov = covarianceInto(normals, nc);
  smallestEigenvector3x3(cov[0][0], cov[0][1], cov[0][2], cov[1][0], cov[1][1], cov[1][2], cov[2][0], cov[2][1], cov[2][2]);
  let ax = eigenMinVec[0], ay = eigenMinVec[1], az = eigenMinVec[2];
  const c = nc[0] * ax + nc[1] * ay + nc[2] * az;
  if (Math.abs(c) < 1e-3) return null; // a cylinder
  // The apex lies in every tangent plane: n . (x - p) = 0 for all of them.
  const [r0, r1, r2] = coneMat;
  r0.fill(0); r1.fill(0); r2.fill(0);
  for (let k = 0; k < points.length; k += 1) {
    const n = normals[k], p = points[k];
    const nx = n[0], ny = n[1], nz = n[2];
    const np = nx * p[0] + ny * p[1] + nz * p[2];
    r0[3] += nx * np; r1[3] += ny * np; r2[3] += nz * np;
    r0[0] += nx * nx; r0[1] += nx * ny; r0[2] += nx * nz;
    r1[0] += ny * nx; r1[1] += ny * ny; r1[2] += ny * nz;
    r2[0] += nz * nx; r2[1] += nz * ny; r2[2] += nz * nz;
  }
  if (!solveAugmentedInPlace(coneMat, 3, coneSol)) return null;
  const apx = coneSol[0], apy = coneSol[1], apz = coneSol[2];
  let sumH = 0;
  for (let k = 0; k < points.length; k += 1) {
    const p = points[k];
    sumH += (p[0] - apx) * ax + (p[1] - apy) * ay + (p[2] - apz) * az;
  }
  if (sumH < 0) { ax = -ax; ay = -ay; az = -az; }
  let sumAngle = 0;
  for (let k = 0; k < points.length; k += 1) {
    const p = points[k];
    const dx = p[0] - apx, dy = p[1] - apy, dz = p[2] - apz;
    const h = dx * ax + dy * ay + dz * az;
    sumAngle += Math.atan2(hypot3(dx - ax * h, dy - ay * h, dz - az * h), h);
  }
  const halfAngle = sumAngle / points.length;
  if (!(halfAngle > 1e-3 && halfAngle < Math.PI / 2 - 1e-3)) return null;
  return gated({ kind: "cone", apex: [apx, apy, apz], axis: [ax, ay, az], halfAngle }, points, options);
}

/**
 * A cone of less than about a degree to the side. Its apex is a hundred radii away and more, and fitCone, which looks
 * for it first, misses it by far on a small patch. This starts from the circle the points lie on, seen along the axis,
 * and from how much its radius grows from one end to the other.
 */
export function fitSlightCone(points: V3[], normals: V3[], options: FitOptions = {}): ConeSurface | null {
  const cov = covarianceInto(normals, centroid(normals));
  smallestEigenvector3x3(cov[0][0], cov[0][1], cov[0][2], cov[1][0], cov[1][1], cov[1][2], cov[2][0], cov[2][1], cov[2][2]);
  const axis: V3 = [eigenMinVec[0], eigenMinVec[1], eigenMinVec[2]];
  const [u, v] = perpendicularFrame(axis);
  const c = centroid(points);
  // x^2 + y^2 = a x + b y + d + e h, for a radius that grows with the height h along the axis.
  const rows = Array.from({ length: 4 }, () => new Float64Array(5));
  for (const point of points) {
    const from = sub(point, c);
    const x = dot(from, u), y = dot(from, v);
    const row = [x, y, 1, dot(from, axis), x * x + y * y];
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 5; k += 1) rows[i][k] += row[i] * row[k];
  }
  const found = new Float64Array(4);
  if (!solveAugmentedInPlace(rows, 4, found)) return null;
  const [x, y] = [found[0] / 2, found[1] / 2];
  const radius = Math.sqrt(found[2] + x * x + y * y);
  const slope = found[3] / (2 * radius);
  if (!(radius > 0) || !(Math.abs(slope) > 1e-4 && Math.abs(slope) < 0.02)) return null;
  const apex = add(add(c, add(scale(u, x), scale(v, y))), scale(axis, -radius / slope));
  return gated({ kind: "cone", apex, axis: slope > 0 ? axis : scale(axis, -1), halfAngle: Math.atan(Math.abs(slope)) }, points, options);
}

/**
 * The torus: each point less its tube radius along its normal lies on the spine circle. The tube radius is searched
 * for (both sides: a fillet on an outside or an inside edge), the spine fitted as a circle in 3D for each.
 */
export function fitTorus(points: V3[], normals: V3[], options: FitOptions = {}): TorusSurface | null {
  const len = points.length;
  if (len < 7) return null;
  let extent = 0;
  const c0 = centroid(points);
  const c0x = c0[0], c0y = c0[1], c0z = c0[2];
  for (let k = 0; k < len; k += 1) {
    const p = points[k];
    extent = Math.max(extent, hypot3(p[0] - c0x, p[1] - c0y, p[2] - c0z));
  }
  if (!(extent > 0)) return null;
  if (torusMoved.length < len * 3) torusMoved = new Float64Array(Math.max(len * 3, 192));
  const flat = torusMoved;
  const errorFor = (r: number) => {
    for (let k = 0, at = 0; k < len; k += 1, at += 3) {
      const p = points[k], n = normals[k];
      flat[at] = p[0] - n[0] * r;
      flat[at + 1] = p[1] - n[1] * r;
      flat[at + 2] = p[2] - n[2] * r;
    }
    return fitCircle3DErrorFlat(flat, len);
  };
  let best: { r: number; e: number } | null = null;
  for (const sign of [1, -1]) {
    let lo = sign * extent * 1e-3, hi = sign * extent * 4;
    // Golden-section search for the tube radius with the roundest spine.
    const g = (Math.sqrt(5) - 1) / 2;
    let x1 = hi - g * (hi - lo), x2 = lo + g * (hi - lo);
    let f1 = errorFor(x1), f2 = errorFor(x2);
    for (let it = 0; it < 60; it += 1) {
      if (f1 < f2) { hi = x2; x2 = x1; f2 = f1; x1 = hi - g * (hi - lo); f1 = errorFor(x1); }
      else { lo = x1; x1 = x2; f1 = f2; x2 = lo + g * (hi - lo); f2 = errorFor(x2); }
    }
    const r = (lo + hi) / 2;
    const e = errorFor(r);
    if (!best || e < best.e) best = { r, e };
  }
  if (!best) return null;
  const moved: V3[] = new Array(len);
  const br = best.r;
  for (let k = 0; k < len; k += 1) {
    const p = points[k], n = normals[k];
    moved[k] = [p[0] - n[0] * br, p[1] - n[1] * br, p[2] - n[2] * br];
  }
  const spine = fitCircle3D(moved);
  if (!spine) return null;
  const minor = Math.abs(best.r);
  if (!(minor > 0) || !(spine.radius > 0)) return null;
  return gated({ kind: "torus", center: spine.center, axis: spine.normal, major: spine.radius, minor }, points, options);
}

/** The surface's free parameters as a vector, for Levenberg-Marquardt, and back. */
function toParams(s: AnalyticSurface): number[] {
  const angles = (a: V3) => [Math.atan2(hypot2(a[0], a[1]), a[2]), Math.atan2(a[1], a[0])];
  switch (s.kind) {
    case "plane": return [];
    case "cylinder": return [...s.origin, ...angles(s.axis), s.radius];
    case "cone": return [...s.apex, ...angles(s.axis), s.halfAngle];
    case "sphere": return [...s.center, s.radius];
    case "torus": return [...s.center, ...angles(s.axis), s.major, s.minor];
  }
}

function fromParams(kind: SurfaceKind, x: number[]): AnalyticSurface {
  const axis = (theta: number, phi: number): V3 => [Math.sin(theta) * Math.cos(phi), Math.sin(theta) * Math.sin(phi), Math.cos(theta)];
  switch (kind) {
    case "cylinder": return { kind, origin: [x[0], x[1], x[2]], axis: axis(x[3], x[4]), radius: Math.abs(x[5]) };
    case "cone": return { kind, apex: [x[0], x[1], x[2]], axis: axis(x[3], x[4]), halfAngle: x[5] };
    case "sphere": return { kind, center: [x[0], x[1], x[2]], radius: Math.abs(x[3]) };
    case "torus": return { kind, center: [x[0], x[1], x[2]], axis: axis(x[3], x[4]), major: Math.abs(x[5]), minor: Math.abs(x[6]) };
    default: throw new Error(`no parameters for ${kind}`);
  }
}

/** At most this many points go into a refinement: an even pick of them, the same every time. */
const REFINE_POINTS = 240;

/**
 * The refinement's working memory, kept from one call to the next and grown when a call needs more: a mesh of twenty
 * thousand triangles is refined a thousand times over, and each call used to make some thousand short-lived arrays.
 * The picked points lie flat in `points` (x, y, z), the distances as they are, a step up and a step down each
 * parameter and at the candidate in four rows, and the derivatives a row for each point.
 */
const scratch = {
  points: new Float64Array(0),
  now: new Float64Array(0),
  next: new Float64Array(0),
  up: new Float64Array(0),
  down: new Float64Array(0),
  jacobian: new Float64Array(0),
  baseRho: new Float64Array(0),
  baseH: new Float64Array(0),
  baseTube: new Float64Array(0),
  candRho: new Float64Array(0),
  candH: new Float64Array(0),
  candTube: new Float64Array(0),
};
const lmX = new Float64Array(7);
const lmShifted = new Float64Array(7);
const lmCand = new Float64Array(7);
const lmDelta = new Float64Array(7);
const lmJtr = new Float64Array(7);
const lmJtJ = Array.from({ length: 7 }, () => new Float64Array(7));
const lmRows = Array.from({ length: 7 }, () => new Float64Array(8));

/**
 * The distances of the picked points to the surface the parameters stand for, written into `out`. The same sums in
 * the same order as fromParams and surfaceDistance make them, so that a fit comes out to the last digit as it did
 * when each distance was asked for on its own. Optionally caches per-point radial/axial scalars for invariant
 * finite-difference columns (radius, halfAngle, major, minor).
 */
function distancesInto(
  kind: SurfaceKind,
  x: ArrayLike<number>,
  points: Float64Array,
  count: number,
  out: Float64Array,
  saveRho?: Float64Array,
  saveH?: Float64Array,
  saveTube?: Float64Array,
) {
  const ox = x[0], oy = x[1], oz = x[2];
  if (kind === "sphere") {
    const radius = Math.abs(x[3]);
    if (saveRho) {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) {
        const d = hypot3(points[at] - ox, points[at + 1] - oy, points[at + 2] - oz);
        saveRho[i] = d;
        out[i] = d - radius;
      }
    } else {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) out[i] = hypot3(points[at] - ox, points[at + 1] - oy, points[at + 2] - oz) - radius;
    }
    return;
  }
  const ax = Math.sin(x[3]) * Math.cos(x[4]), ay = Math.sin(x[3]) * Math.sin(x[4]), az = Math.cos(x[3]);
  if (kind === "cylinder") {
    const radius = Math.abs(x[5]);
    if (saveRho) {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) {
        const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
        const h = dx * ax + dy * ay + dz * az;
        const rho = hypot3(dx - ax * h, dy - ay * h, dz - az * h);
        saveRho[i] = rho;
        out[i] = rho - radius;
      }
    } else {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) {
        const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
        const h = dx * ax + dy * ay + dz * az;
        out[i] = hypot3(dx - ax * h, dy - ay * h, dz - az * h) - radius;
      }
    }
    return;
  }
  if (kind === "cone") {
    const cos = Math.cos(x[5]), sin = Math.sin(x[5]);
    if (saveRho && saveH) {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) {
        const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
        const h = dx * ax + dy * ay + dz * az;
        const rho = hypot3(dx - ax * h, dy - ay * h, dz - az * h);
        saveRho[i] = rho;
        saveH[i] = h;
        out[i] = rho * cos - h * sin;
      }
    } else {
      for (let i = 0, at = 0; i < count; i += 1, at += 3) {
        const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
        const h = dx * ax + dy * ay + dz * az;
        out[i] = hypot3(dx - ax * h, dy - ay * h, dz - az * h) * cos - h * sin;
      }
    }
    return;
  }
  if (kind !== "torus") throw new Error(`no parameters for ${kind}`);
  const major = Math.abs(x[5]), minor = Math.abs(x[6]);
  if (saveRho && saveH && saveTube) {
    for (let i = 0, at = 0; i < count; i += 1, at += 3) {
      const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
      const h = dx * ax + dy * ay + dz * az;
      const rho = hypot3(dx - ax * h, dy - ay * h, dz - az * h);
      const tube = hypot2(rho - major, h);
      saveRho[i] = rho;
      saveH[i] = h;
      saveTube[i] = tube;
      out[i] = tube - minor;
    }
  } else {
    for (let i = 0, at = 0; i < count; i += 1, at += 3) {
      const dx = points[at] - ox, dy = points[at + 1] - oy, dz = points[at + 2] - oz;
      const h = dx * ax + dy * ay + dz * az;
      out[i] = hypot2(hypot3(dx - ax * h, dy - ay * h, dz - az * h) - major, h) - minor;
    }
  }
}

function sumOfSquares(values: Float64Array, count: number) {
  let sum = 0;
  for (let i = 0; i < count; i += 1) sum += values[i] * values[i];
  return sum;
}

/** Levenberg-Marquardt on the points' distances to the surface; the start when it does not get better. */
export function refine<S extends AnalyticSurface>(start: S, allPoints: V3[], iterations = 25): S {
  if (start.kind === "plane") return start;
  const kind = start.kind;
  const step = Math.max(1, Math.floor(allPoints.length / REFINE_POINTS));
  const count = Math.ceil(allPoints.length / step);
  const init = toParams(start);
  const n = init.length;
  for (let k = 0; k < n; k += 1) { lmX[k] = init[k]; lmShifted[k] = init[k]; }
  if (scratch.now.length < count) {
    const room = Math.max(count, 2 * REFINE_POINTS);
    scratch.points = new Float64Array(room * 3);
    scratch.now = new Float64Array(room);
    scratch.next = new Float64Array(room);
    scratch.up = new Float64Array(room);
    scratch.down = new Float64Array(room);
    // A torus has the most parameters, seven.
    scratch.jacobian = new Float64Array(room * 7);
    scratch.baseRho = new Float64Array(room);
    scratch.baseH = new Float64Array(room);
    scratch.baseTube = new Float64Array(room);
    scratch.candRho = new Float64Array(room);
    scratch.candH = new Float64Array(room);
    scratch.candTube = new Float64Array(room);
  }
  const { points, up, down, jacobian: J } = scratch;
  for (let i = 0; i < count; i += 1) {
    const p = allPoints[i * step];
    points[i * 3] = p[0];
    points[i * 3 + 1] = p[1];
    points[i * 3 + 2] = p[2];
  }
  let r = scratch.now, rc = scratch.next;
  let bRho = scratch.baseRho, cRho = scratch.candRho;
  let bH = scratch.baseH, cH = scratch.candH;
  let bTube = scratch.baseTube, cTube = scratch.candTube;
  distancesInto(kind, lmX, points, count, r, bRho, bH, bTube);
  let current = sumOfSquares(r, count);
  let lambda = 1e-3;
  for (let it = 0; it < iterations && current > 1e-24; it += 1) {
    for (let k = 0; k < n; k += 1) {
      const h = Math.max(1e-7, Math.abs(lmX[k]) * 1e-7);
      const xUp = lmX[k] + h;
      const xDn = lmX[k] - h;
      if ((kind === "sphere" && k === 3) || (kind === "cylinder" && k === 5)) {
        const rUp = Math.abs(xUp), rDn = Math.abs(xDn);
        const inv2h = 2 * h;
        for (let i = 0; i < count; i += 1) J[i * n + k] = ((bRho[i] - rUp) - (bRho[i] - rDn)) / inv2h;
      } else if (kind === "cone" && k === 5) {
        const cosUp = Math.cos(xUp), sinUp = Math.sin(xUp);
        const cosDn = Math.cos(xDn), sinDn = Math.sin(xDn);
        const inv2h = 2 * h;
        for (let i = 0; i < count; i += 1) {
          J[i * n + k] = ((bRho[i] * cosUp - bH[i] * sinUp) - (bRho[i] * cosDn - bH[i] * sinDn)) / inv2h;
        }
      } else if (kind === "torus" && k === 5) {
        const mUp = Math.abs(xUp), mDn = Math.abs(xDn), minor = Math.abs(lmX[6]);
        const inv2h = 2 * h;
        for (let i = 0; i < count; i += 1) {
          const u = hypot2(bRho[i] - mUp, bH[i]) - minor;
          const d = hypot2(bRho[i] - mDn, bH[i]) - minor;
          J[i * n + k] = (u - d) / inv2h;
        }
      } else if (kind === "torus" && k === 6) {
        const mUp = Math.abs(xUp), mDn = Math.abs(xDn);
        const inv2h = 2 * h;
        for (let i = 0; i < count; i += 1) J[i * n + k] = ((bTube[i] - mUp) - (bTube[i] - mDn)) / inv2h;
      } else {
        lmShifted[k] = xUp;
        distancesInto(kind, lmShifted, points, count, up);
        lmShifted[k] = xDn;
        distancesInto(kind, lmShifted, points, count, down);
        lmShifted[k] = lmX[k];
        for (let i = 0; i < count; i += 1) J[i * n + k] = (up[i] - down[i]) / (2 * h);
      }
    }
    for (let a = 0; a < n; a += 1) {
      lmJtr[a] = 0;
      const row = lmJtJ[a];
      for (let b = 0; b < n; b += 1) row[b] = 0;
    }
    for (let i = 0; i < count; i += 1) {
      const base = i * n;
      const ri = r[i];
      for (let a = 0; a < n; a += 1) {
        const ja = J[base + a];
        lmJtr[a] += ja * ri;
        const row = lmJtJ[a];
        for (let b = a; b < n; b += 1) row[b] += ja * J[base + b];
      }
    }
    for (let a = 0; a < n; a += 1) {
      for (let b = 0; b < a; b += 1) lmJtJ[a][b] = lmJtJ[b][a];
    }
    let improved = false;
    for (let tries = 0; tries < 8 && !improved; tries += 1) {
      for (let a = 0; a < n; a += 1) {
        const src = lmJtJ[a];
        const dst = lmRows[a];
        for (let b = 0; b < n; b += 1) dst[b] = a === b ? src[b] * (1 + lambda) + 1e-12 : src[b];
        dst[n] = -lmJtr[a];
      }
      if (!solveAugmentedInPlace(lmRows, n, lmDelta)) { lambda *= 10; continue; }
      for (let k = 0; k < n; k += 1) lmCand[k] = lmX[k] + lmDelta[k];
      distancesInto(kind, lmCand, points, count, rc, cRho, cH, cTube);
      const cc = sumOfSquares(rc, count);
      if (Number.isFinite(cc) && cc < current) {
        for (let k = 0; k < n; k += 1) { lmX[k] = lmCand[k]; lmShifted[k] = lmCand[k]; }
        const was = r; r = rc; rc = was;
        const wr = bRho; bRho = cRho; cRho = wr;
        const wh = bH; bH = cH; cH = wh;
        const wt = bTube; bTube = cTube; cTube = wt;
        current = cc; lambda = Math.max(1e-9, lambda / 4); improved = true;
      } else {
        lambda *= 8;
      }
    }
    if (!improved) break;
  }
  const finalParams = new Array<number>(n);
  for (let k = 0; k < n; k += 1) finalParams[k] = lmX[k];
  const result = fromParams(start.kind, finalParams) as S;
  return normalizeSurface(result);
}

/** Axis directions made unique (a cylinder's axis could point either way), the origin of a cylinder nearest 0. */
function normalizeSurface<S extends AnalyticSurface>(s: S): S {
  if (s.kind === "cylinder") {
    const axis = s.axis;
    const flip = axis[2] < -1e-9 || (Math.abs(axis[2]) <= 1e-9 && (axis[1] < -1e-9 || (Math.abs(axis[1]) <= 1e-9 && axis[0] < 0)));
    const a = flip ? scale(axis, -1) : axis;
    const origin = sub(s.origin, scale(a, dot(s.origin, a)));
    return { ...s, axis: a, origin };
  }
  if (s.kind === "torus") {
    const flip = s.axis[2] < -1e-9 || (Math.abs(s.axis[2]) <= 1e-9 && (s.axis[1] < -1e-9 || (Math.abs(s.axis[1]) <= 1e-9 && s.axis[0] < 0)));
    return flip ? { ...s, axis: scale(s.axis, -1) } : s;
  }
  return s;
}

/** The largest distance of the points from the surface. */
export function maxDistance(s: AnalyticSurface, points: V3[]): number {
  let worst = 0;
  for (const p of points) worst = Math.max(worst, Math.abs(surfaceDistance(s, p)));
  return worst;
}

/** Whether two fitted surfaces are the same one, to within `tolerance` on the points of either. */
export function sameSurface(a: AnalyticSurface, b: AnalyticSurface, pointsA: V3[], pointsB: V3[], tolerance: number) {
  if (a.kind !== b.kind) return false;
  return maxDistance(a, pointsB) <= tolerance && maxDistance(b, pointsA) <= tolerance;
}
