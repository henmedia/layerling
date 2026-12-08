import { describe, expect, it } from "vitest";
import { surfaceIndex } from "@/lib/surfaceTextureCracks";
import { normalizeParams } from "@/lib/vase/vase-geometry.mjs";
import { ownPictureTile } from "@/lib/vase/vase-own-picture.mjs";
import { patternHeight } from "@/lib/vase/vase-patterns.mjs";

/*
 * Two places that were made quicker without changing a number:
 * - the vase's softened picture tiles (vase-patterns.mjs, softValues): a Gaussian along the rows, then along the
 *   columns, every sum added up from -reach to reach;
 * - the cracks' surface index (surfaceTextureCracks.ts, surfaceIndex): faces far larger than a cell are kept beside
 *   the grid, and the nearest face is still the one the grid alone gave - of faces equally near, the one met last.
 * Each is held against the plain way of working it out, written here, to the last bit.
 */

function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe("the vase's softened tiles", () => {
  /** The tile softened by `level` steps, point by point with a wrapped index per point. */
  function softenedPlainly(raw: ArrayLike<number>, n: number, level: number) {
    const sigma = 2 ** ((level - 1) / 2);
    const reach = Math.ceil(3 * sigma);
    const kernel = new Float64Array(2 * reach + 1);
    let total = 0;
    for (let k = -reach; k <= reach; k++) total += kernel[k + reach] = Math.exp(-(k * k) / (2 * sigma * sigma));
    for (let k = 0; k < kernel.length; k++) kernel[k] /= total;
    const wrap = (i: number) => ((i % n) + n) % n;
    const across = new Float32Array(n * n), out = new Float32Array(n * n);
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += kernel[k + reach] * raw[y * n + wrap(x + k)];
      across[y * n + x] = sum;
    }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      let sum = 0;
      for (let k = -reach; k <= reach; k++) sum += kernel[k + reach] * across[wrap(y + k) * n + x];
      out[y * n + x] = sum;
    }
    return out;
  }

  /** A tile's height at (u, v): Catmull-Rom over four by four points, as the patterns read it. */
  function read(values: ArrayLike<number>, n: number, u: number, v: number) {
    const x = (u - Math.floor(u)) * n - 0.5, y = (1 - (v - Math.floor(v))) * n - 0.5;
    const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
    const weights = (f: number) => {
      const f2 = f * f, f3 = f2 * f;
      return [(-f3 + 2 * f2 - f) / 2, (3 * f3 - 5 * f2 + 2) / 2, (-3 * f3 + 4 * f2 + f) / 2, (f3 - f2) / 2];
    };
    const wx = weights(fx), wy = weights(fy);
    const wrap = (i: number) => ((i % n) + n) % n;
    let sum = 0;
    for (let j = 0; j < 4; j++) {
      let line = 0;
      for (let i = 0; i < 4; i++) line += wx[i] * values[wrap(y0 - 1 + j) * n + wrap(x0 - 1 + i)];
      sum += wy[j] * line;
    }
    return Math.min(1, Math.max(0, sum / 255));
  }

  // 66: not a multiple of four; 64: a reach beyond the tile's own width at the higher steps; 30: read onto 64.
  for (const [width, height] of [[66, 66], [64, 64], [30, 30], [127, 127]]) {
    it(`reads a ${width} x ${height} picture softened exactly as worked out point by point`, () => {
      const r = rng(width * 31 + height);
      const grey = new Uint8Array(width * height);
      for (let i = 0; i < grey.length; i++) grey[i] = r() < 0.5 ? Math.floor(r() * 256) : i % 7 < 3 ? 255 : 0;
      const p = normalizeParams({ effect: "bild", patternImage: { width, height, data: Buffer.from(grey).toString("base64") } });
      const tile = ownPictureTile(p.patternImage)!;
      const n = tile.size;
      let checked = 0;
      for (let level = 0; level <= 9; level++) {
        const soft = [level, level + 1].map((l) => (l <= 0 ? tile.values : softenedPlainly(tile.values, n, l)));
        const blur = 2 ** ((level + 0.4 - 1) / 2) / n;
        const x = Math.min(12, Math.max(0, 1 + 2 * Math.log2(blur * n)));
        expect(Math.floor(x)).toBe(level);
        const f = x - level;
        for (let k = 0; k < 150; k++) {
          const cu = r() * 2 - 0.5, cv = r() * 2 - 0.5;
          const a = read(soft[0], n, cu, cv);
          const expected = a + (read(soft[1], n, cu, cv) - a) * f;
          const got = patternHeight(p, cu, cv, 3, null, blur);
          if (!Object.is(got, expected)) expect({ level, cu, cv, got }).toEqual({ level, cu, cv, got: expected });
          checked++;
        }
      }
      expect(checked).toBe(1500);
    }, 60000);
  }
});

describe("the cracks' surface index", () => {
  type Mesh = { vertices: number[]; indices: number[] };

  /** The nearest face the plain way: every face in every cell of its box, the cells searched in order. */
  function plainIndex(mesh: Mesh) {
    const v = mesh.vertices, I = mesh.indices, T = I.length / 3;
    const normals: number[] = [];
    let edgeSum = 0;
    for (let t = 0; t < T; t++) {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const l = Math.hypot(nx, ny, nz) || 1;
      normals.push(nx / l, ny / l, nz / l);
      edgeSum += Math.hypot(ux, uy, uz);
    }
    const cell = Math.min(8, Math.max(1.5, T ? edgeSum / T : 2));
    const grid = new Map<string, number[]>();
    for (let t = 0; t < T; t++) {
      const lo = [0, 1, 2].map((c) => Math.floor(Math.min(...[0, 1, 2].map((k) => v[I[t * 3 + k] * 3 + c])) / cell));
      const hi = [0, 1, 2].map((c) => Math.floor(Math.max(...[0, 1, 2].map((k) => v[I[t * 3 + k] * 3 + c])) / cell));
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
        const key = `${i},${j},${k}`;
        const list = grid.get(key);
        if (list) list.push(t);
        else grid.set(key, [t]);
      }
    }
    /** The point of face t nearest to p (Ericson, Real-Time Collision Detection, 5.1.5). */
    const closest = (p: number[], t: number): number[] => {
      const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
      const abx = v[b] - v[a], aby = v[b + 1] - v[a + 1], abz = v[b + 2] - v[a + 2];
      const acx = v[c] - v[a], acy = v[c + 1] - v[a + 1], acz = v[c + 2] - v[a + 2];
      const apx = p[0] - v[a], apy = p[1] - v[a + 1], apz = p[2] - v[a + 2];
      const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
      if (d1 <= 0 && d2 <= 0) return [v[a], v[a + 1], v[a + 2]];
      const bpx = p[0] - v[b], bpy = p[1] - v[b + 1], bpz = p[2] - v[b + 2];
      const d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
      if (d3 >= 0 && d4 <= d3) return [v[b], v[b + 1], v[b + 2]];
      const vc = d1 * d4 - d3 * d2;
      if (vc <= 0 && d1 >= 0 && d3 <= 0) {
        const s = d1 / (d1 - d3);
        return [v[a] + s * abx, v[a + 1] + s * aby, v[a + 2] + s * abz];
      }
      const cpx = p[0] - v[c], cpy = p[1] - v[c + 1], cpz = p[2] - v[c + 2];
      const d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
      if (d6 >= 0 && d5 <= d6) return [v[c], v[c + 1], v[c + 2]];
      const vb = d5 * d2 - d1 * d6;
      if (vb <= 0 && d2 >= 0 && d6 <= 0) {
        const s = d2 / (d2 - d6);
        return [v[a] + s * acx, v[a + 1] + s * acy, v[a + 2] + s * acz];
      }
      const va = d3 * d6 - d5 * d4;
      if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) {
        const s = (d4 - d3) / (d4 - d3 + (d5 - d6));
        return [v[b] + s * (v[c] - v[b]), v[b + 1] + s * (v[c + 1] - v[b + 1]), v[b + 2] + s * (v[c + 2] - v[b + 2])];
      }
      const den = 1 / (va + vb + vc), s = vb * den, w = vc * den;
      return [v[a] + abx * s + acx * w, v[a + 1] + aby * s + acy * w, v[a + 2] + abz * s + acz * w];
    };
    const project = (p: number[], hint: number[] | null = null, reach = cell) => {
      const r = Math.max(reach, 1e-6);
      const lo = p.map((x) => Math.floor((x - r) / cell)), hi = p.map((x) => Math.floor((x + r) / cell));
      const seen = new Set<number>();
      let best = -1, bestD = r * r, point = [0, 0, 0];
      for (let i = lo[0]; i <= hi[0]; i++) for (let j = lo[1]; j <= hi[1]; j++) for (let k = lo[2]; k <= hi[2]; k++) {
        for (const t of grid.get(`${i},${j},${k}`) ?? []) {
          if (seen.has(t)) continue;
          seen.add(t);
          if (hint && normals[t * 3] * hint[0] + normals[t * 3 + 1] * hint[1] + normals[t * 3 + 2] * hint[2] < -0.2) continue;
          const q = closest(p, t);
          const d = (q[0] - p[0]) ** 2 + (q[1] - p[1]) ** 2 + (q[2] - p[2]) ** 2;
          if (d <= bestD) {
            bestD = d;
            best = t;
            point = q;
          }
        }
      }
      return best < 0 ? null : { face: best, point, normal: [normals[best * 3], normals[best * 3 + 1], normals[best * 3 + 2]], distance: Math.sqrt(bestD) };
    };
    return { cell, project };
  }

  function turned(mesh: Mesh, ax: number, ay: number, az: number): Mesh {
    const out: number[] = [];
    for (let i = 0; i < mesh.vertices.length; i += 3) {
      let [x, y, z] = [mesh.vertices[i], mesh.vertices[i + 1], mesh.vertices[i + 2]];
      [y, z] = [y * Math.cos(ax) - z * Math.sin(ax), y * Math.sin(ax) + z * Math.cos(ax)];
      [x, z] = [x * Math.cos(ay) + z * Math.sin(ay), -x * Math.sin(ay) + z * Math.cos(ay)];
      [x, y] = [x * Math.cos(az) - y * Math.sin(az), x * Math.sin(az) + y * Math.cos(az)];
      out.push(x, y, z);
    }
    return { vertices: out, indices: mesh.indices };
  }

  /** A box from 0 to (a, b, c), its top divided into fine x fine squares that share the box's corners. */
  function box(a: number, b: number, c: number, fine = 1): Mesh {
    const vertices = [0, 0, 0, a, 0, 0, a, b, 0, 0, b, 0, 0, 0, c, a, 0, c, a, b, c, 0, b, c];
    const indices = [0, 2, 1, 0, 3, 2, 0, 1, 5, 0, 5, 4, 1, 2, 6, 1, 6, 5, 2, 3, 7, 2, 7, 6, 3, 0, 4, 3, 4, 7];
    const ids: number[][] = [];
    for (let j = 0; j <= fine; j++) {
      ids.push([]);
      for (let i = 0; i <= fine; i++) {
        const cornerId = j === 0 ? (i === 0 ? 4 : i === fine ? 5 : -1) : j === fine ? (i === 0 ? 7 : i === fine ? 6 : -1) : -1;
        if (cornerId < 0) vertices.push((a * i) / fine, (b * j) / fine, c);
        ids[j].push(cornerId < 0 ? vertices.length / 3 - 1 : cornerId);
      }
    }
    for (let j = 0; j < fine; j++) for (let i = 0; i < fine; i++) indices.push(ids[j][i], ids[j][i + 1], ids[j + 1][i + 1], ids[j][i], ids[j + 1][i + 1], ids[j + 1][i]);
    return { vertices, indices };
  }

  const bodies: Array<[string, Mesh]> = [
    ["a cube of 120 mm", box(120, 120, 120)],
    ["a cube of 120 mm, turned", turned(box(120, 120, 120), 0.6, 0.4, 0.3)],
    ["a box of 150 mm with a finely divided top, turned", turned(box(150, 150, 20, 30), 0.3, 0.2, 0.9)],
    ["a box of 160 mm with a finely divided top", box(160, 160, 12, 40)],
  ];

  for (const [name, mesh] of bodies) {
    it(`finds the same nearest face as the plain grid on ${name}`, () => {
      const plain = plainIndex(mesh), index = surfaceIndex(mesh);
      expect(index.cell).toBe(plain.cell);
      const r = rng(name.length);
      const v = mesh.vertices, I = mesh.indices, T = I.length / 3;
      let hits = 0;
      for (let k = 0; k < 1500; k++) {
        const t = Math.floor(r() * T);
        const [a, b, c] = [0, 1, 2].map((j) => [0, 1, 2].map((x) => v[I[t * 3 + j] * 3 + x]));
        let u = r(), w = r();
        if (u + w > 1) [u, w] = [1 - u, 1 - w];
        // A corner, the middle of an edge, a point of the face - where faces are equally near - and points off them.
        const kind = k % 6;
        const on = kind === 0 ? a : kind === 1 ? [0, 1, 2].map((x) => (a[x] + b[x]) / 2) : [0, 1, 2].map((x) => a[x] + (b[x] - a[x]) * u + (c[x] - a[x]) * w);
        const off = kind === 4 ? 1 : kind === 5 ? 6 : 0;
        const p = on.map((x) => x + (r() - 0.5) * 2 * off);
        const normal = [0, 1, 2].map((x) => index.normals[t * 3 + x]);
        const hint = k % 3 === 0 ? null : k % 3 === 1 ? normal : [r() - 0.5, r() - 0.5, r() - 0.5];
        const reach = [undefined, 1.75, 0.4, 30][k % 4];
        const expected = plain.project(p, hint, reach), got = index.project(p, hint, reach);
        if (expected) hits++;
        expect(got, JSON.stringify({ p, hint, reach })).toEqual(expected);
        if (expected && got) for (let x = 0; x < 3; x++) expect(Object.is(got.point[x], expected.point[x])).toBe(true);
      }
      expect(hits).toBeGreaterThan(1000);
    }, 60000);
  }

  it("does not put a huge turned face into every cell of its box", () => {
    // Twelve faces of two metres: their boxes hold millions of cells each.
    const index = surfaceIndex(turned(box(2000, 2000, 2000), 0.6, 0.4, 0.3));
    expect(index.cell).toBe(8);
    const hit = index.project([0.2, 0.1, -0.3], null, 2);
    expect(hit).not.toBeNull();
    expect(hit!.distance).toBeLessThan(0.5);
    expect(index.project([500, 500, 5000], null, 2)).toBeNull();
  });
});
