/**
 * Points spread evenly over a body's own surface, for the patterns made of cells or dots (honeycomb, bumps, cells,
 * hammered, topographic) laid "evenly" (see SURFACE_TEXTURE_PROJECTIONS): no projection, so no seam and nothing squeezed
 * together towards the top of a ball, where the rows round an axis run into its pole.
 *
 * How: many more points than needed are scattered over the triangles by their area. Going through them in a random order,
 * a point is taken when none taken before lies closer than a set distance (a Poisson disc sample), the distance going
 * down until as many are taken as the surface holds cells. For a honeycomb and bumps the points are then moved to the
 * middle of what lies nearest to them, again and again (Lloyd's relaxation), which pulls them into the staggered rows of
 * a honeycomb wherever the surface lets them - on a ball with a few five- and seven-sided cells among the hexagons, as
 * any ball has.
 *
 * Distances are measured straight through space, between points that face the same way: the other side of a thin wall
 * is another surface (see FACING). Millimetres, any frame.
 */

/** The points, their normals, and a grid to find them by. */
export type SurfaceSites = {
  count: number;
  /** Three numbers per point: where it lies, and the surface's normal there. */
  points: Float64Array;
  normals: Float64Array;
  /** The surface's area per point, mm². */
  area: number;
  /** The grid: its cells' size, where it begins, how many cells along x, y and z, and per cell its points (from, to). */
  size: number;
  origin: [number, number, number];
  dims: [number, number, number];
  start: Uint32Array;
  items: Uint32Array;
  /** Per point the points within `reach` of it, nearest first (from, to), for the borders between their cells. */
  nearStart: Uint32Array;
  nearList: Uint32Array;
  /** Per entry of nearList: twice the distance between the two points (1 when they lie on one spot), for siteBorder. */
  nearAcross?: Float64Array;
};

/**
 * Two points lie on the same surface when their normals do not look away from each other by more than about 107
 * degrees: round a box's edge and over a sharp ridge they do, on the two sides of a wall they do not.
 */
export const SITES_FACING = -0.3;
const FACING = SITES_FACING;

/** How many points are scattered per point taken. */
const SCATTER = 24;
/** And when the points are moved to the middle of their cells after: the middle of so few scattered points lay off by a tenth of a cell. */
const SCATTER_RELAXED = 160;
/** At most this many are scattered (more, and the cells are finer than any mesh the texture makes). */
const SCATTER_MAX = 1_200_000;
/** The grid has at most this many cells along an axis. */
const GRID_MAX = 96;

/** More points than these the buffers of `sitesNear` do not hold; the nearest are kept. */
const NEAR_MAX = 96;
export const SITES_NEAR = new Int32Array(NEAR_MAX);
export const SITES_NEAR_D2 = new Float64Array(NEAR_MAX);

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

type Grid = Pick<SurfaceSites, "size" | "origin" | "dims" | "start" | "items">;

type GridBuffers = { start: Uint32Array; cellOf: Uint32Array; fill: Uint32Array; items: Uint32Array };

function gridOver(points: Float64Array, count: number, size: number, min: number[], max: number[], reuse?: GridBuffers): Grid {
  const origin: [number, number, number] = [min[0], min[1], min[2]];
  const dims: [number, number, number] = [
    Math.max(1, Math.floor((max[0] - min[0]) / size) + 1),
    Math.max(1, Math.floor((max[1] - min[1]) / size) + 1),
    Math.max(1, Math.floor((max[2] - min[2]) / size) + 1),
  ];
  const cells = dims[0] * dims[1] * dims[2];
  const start = reuse ? reuse.start : new Uint32Array(cells + 1);
  if (reuse) start.fill(0);
  const cellOf = reuse ? reuse.cellOf : new Uint32Array(count);
  const d0 = dims[0], d1 = dims[1], d2 = dims[2];
  const o0 = origin[0], o1 = origin[1], o2 = origin[2];
  for (let i = 0; i < count; i += 1) {
    const ci = Math.min(d0 - 1, Math.max(0, Math.floor((points[i * 3] - o0) / size)));
    const cj = Math.min(d1 - 1, Math.max(0, Math.floor((points[i * 3 + 1] - o1) / size)));
    const ck = Math.min(d2 - 1, Math.max(0, Math.floor((points[i * 3 + 2] - o2) / size)));
    const c = (ck * d1 + cj) * d0 + ci;
    cellOf[i] = c;
    start[c + 1] += 1;
  }
  for (let c = 0; c < cells; c += 1) start[c + 1] += start[c];
  const fill = reuse ? reuse.fill : new Uint32Array(cells);
  fill.set(start.subarray(0, cells));
  const items = reuse ? reuse.items : new Uint32Array(count);
  for (let i = 0; i < count; i += 1) items[fill[cellOf[i]]++] = i;
  return { size, origin, dims, start, items };
}

/** Taken off every gap below, in cells: a point's cell is found by rounding, so it may lie a hair outside it. */
const GAP_SLACK = 1e-9;

/**
 * How far a place at `f` (in cells along one axis) lies from cell `c` of `dims` along it, in cells, a hair less (see
 * GAP_SLACK). The first and last cells reach on without end, as they hold the points beyond the grid.
 */
function cellGap(f: number, c: number, dims: number) {
  const gap = c > 0 && f < c ? c - f : c < dims - 1 && f > c + 1 ? f - c - 1 : 0;
  return gap > GAP_SLACK ? gap - GAP_SLACK : 0;
}

/**
 * The point nearest to (x, y, z) among those facing the way (nx, ny, nz) does, -1 when none lies within `within` mm.
 * Searched cell ring by cell ring, so far only as the nearest one found yet could still be beaten.
 */
function nearestIn(grid: Grid, points: Float64Array, normals: Float64Array, x: number, y: number, z: number, nx: number, ny: number, nz: number, within: number, bestDInit?: number) {
  const { size, origin, dims, start, items } = grid;
  const d0 = dims[0], d1 = dims[1], d2 = dims[2];
  const fi = (x - origin[0]) / size, fj = (y - origin[1]) / size, fk = (z - origin[2]) / size;
  const ci = Math.floor(fi), cj = Math.floor(fj), ck = Math.floor(fk);
  const within2 = within * within;
  // When the place lies inside the grid, a point in ring `ring` lies at least (ring - 1) cells plus the way to the
  // nearest wall of this cell away (the cells on the grid's rim hold the points beyond it, but those lie further out).
  // A hair less, as a point's cell is worked out by rounding too.
  const inside = ci >= 0 && ci < d0 && cj >= 0 && cj < d1 && ck >= 0 && ck < d2;
  // The hint only narrows the search where those bounds hold: outside the grid the rim cells could hide a nearer point.
  let best = -1, bestD = inside && bestDInit !== undefined && bestDInit < within2 ? bestDInit : within2;
  const rings = Math.ceil(within / size);
  const minWall = inside ? Math.max(0, Math.min(fi - ci, ci + 1 - fi, fj - cj, cj + 1 - fj, fk - ck, ck + 1 - fk) - GAP_SLACK) : 0;
  // bestD in cells squared, for the gaps.
  const size2 = size * size;
  let limit = bestD / size2;
  let ringStart = 0;
  if (inside) {
    const c = (ck * d1 + cj) * d0 + ci;
    const q1 = start[c + 1];
    for (let q = start[c]; q < q1; q += 1) {
      const idx = items[q];
      const s = idx * 3;
      const dx = points[s] - x, dy = points[s + 1] - y, dz = points[s + 2] - z;
      const d = dx * dx + dy * dy + dz * dz;
      if (d >= bestD) continue;
      if (normals[s] * nx + normals[s + 1] * ny + normals[s + 2] * nz <= FACING) continue;
      bestD = d;
      limit = bestD / size2;
      best = idx;
    }
    ringStart = 1;
  }
  for (let ring = ringStart; ring <= rings; ring += 1) {
    if (ring > 1 && ((ring - 1) * size) ** 2 > bestD) break;
    if (ring > 0 && (ring - 1 + minWall) ** 2 > limit) break;
    const k0 = Math.max(0, ck - ring), k1 = Math.min(d2 - 1, ck + ring);
    const j0 = Math.max(0, cj - ring), j1 = Math.min(d1 - 1, cj + ring);
    const i0 = Math.max(0, ci - ring), i1 = Math.min(d0 - 1, ci + ring);
    for (let k = k0; k <= k1; k += 1) {
      const kEdge = Math.abs(k - ck) === ring;
      // How far the place lies from this cell, in cells: no point in it can be nearer (see cellGap).
      const gk = cellGap(fk, k, d2);
      const dk = gk * gk;
      if (dk > limit) continue;
      const kBase = k * d1;
      for (let j = j0; j <= j1; j += 1) {
        const jEdge = kEdge || Math.abs(j - cj) === ring;
        const gj = cellGap(fj, j, d1);
        const dkj = dk + gj * gj;
        if (dkj > limit) continue;
        const kjBase = (kBase + j) * d0;
        for (let i = i0; i <= i1; i += 1) {
          if (!jEdge && Math.abs(i - ci) !== ring) continue;
          const c = kjBase + i;
          const q1 = start[c + 1];
          let q = start[c];
          if (q === q1) continue;
          const gi = cellGap(fi, i, d0);
          if (dkj + gi * gi > limit) continue;
          for (; q < q1; q += 1) {
            const idx = items[q];
            const s = idx * 3;
            const dx = points[s] - x, dy = points[s + 1] - y, dz = points[s + 2] - z;
            const d = dx * dx + dy * dy + dz * dz;
            if (d >= bestD) continue;
            if (normals[s] * nx + normals[s + 1] * ny + normals[s + 2] * nz <= FACING) continue;
            bestD = d;
            limit = bestD / size2;
            best = idx;
          }
        }
      }
    }
  }
  return best;
}

/** The point nearest to a place on the surface with its normal, -1 when none lies within `within` mm. */
export function nearestSite(sites: SurfaceSites, x: number, y: number, z: number, nx: number, ny: number, nz: number, within: number) {
  return nearestIn(sites, sites.points, sites.normals, x, y, z, nx, ny, nz, within);
}

/**
 * The points within `radius` of a place on the surface that face its way, into SITES_NEAR with their squared distances
 * in SITES_NEAR_D2; returns how many (the nearest NEAR_MAX at most).
 */
export function sitesNear(sites: SurfaceSites, x: number, y: number, z: number, nx: number, ny: number, nz: number, radius: number) {
  const { size, origin, dims, start, items, points, normals } = sites;
  const r2 = radius * radius;
  const lo = (p: number, o: number) => Math.max(0, Math.floor((p - radius - o) / size));
  const hi = (p: number, o: number, d: number) => Math.min(d - 1, Math.floor((p + radius - o) / size));
  const i0 = lo(x, origin[0]), i1 = hi(x, origin[0], dims[0]);
  const j0 = lo(y, origin[1]), j1 = hi(y, origin[1], dims[1]);
  const k0 = lo(z, origin[2]), k1 = hi(z, origin[2], dims[2]);
  let n = 0, far = -1, farD = -1;
  for (let k = k0; k <= k1; k += 1) {
    for (let j = j0; j <= j1; j += 1) {
      for (let i = i0; i <= i1; i += 1) {
        const c = (k * dims[1] + j) * dims[0] + i;
        for (let q = start[c]; q < start[c + 1]; q += 1) {
          const s = items[q] * 3;
          const dx = points[s] - x, dy = points[s + 1] - y, dz = points[s + 2] - z;
          const d = dx * dx + dy * dy + dz * dz;
          if (d >= r2) continue;
          if (normals[s] * nx + normals[s + 1] * ny + normals[s + 2] * nz <= FACING) continue;
          if (n < NEAR_MAX) {
            SITES_NEAR[n] = items[q];
            SITES_NEAR_D2[n] = d;
            n += 1;
            far = -1;
            continue;
          }
          // Full: the farthest one kept makes room for a nearer one.
          if (far < 0) {
            farD = -1;
            for (let m = 0; m < n; m += 1) {
              if (SITES_NEAR_D2[m] > farD) {
                farD = SITES_NEAR_D2[m];
                far = m;
              }
            }
          }
          if (d >= farD) continue;
          SITES_NEAR[far] = items[q];
          SITES_NEAR_D2[far] = d;
          far = -1;
        }
      }
    }
  }
  return n;
}

/** A body counts as a ball's like when no point of it lies more than this many times as far from its middle as another. */
const BALL_STRETCH = 1.5;
/** And when its surface faces away from its middle everywhere, within about 60 degrees. */
const BALL_FACING = 0.5;
/** A ball's division lies almost even already: moved to the middle of its cells only this often. */
const BALL_RELAX = 12;

/**
 * The corners of an icosahedron's faces divided into `f` × `f` small triangles each (10 f² + 2 of them), a corner at the
 * top; `centres`: with the middle of every small triangle too (30 f² + 2). All on the ball of radius 1. The cells round
 * them are hexagons and twelve pentagons, as on a football.
 */
function ballDivision(f: number, centres: boolean) {
  const z = 1 / Math.sqrt(5), r = 2 / Math.sqrt(5);
  const top = [0, 0, 1], bottom = [0, 0, -1];
  const upper = [0, 1, 2, 3, 4].map((k) => [r * Math.cos((k * 2 * Math.PI) / 5), r * Math.sin((k * 2 * Math.PI) / 5), z]);
  const lower = [0, 1, 2, 3, 4].map((k) => [r * Math.cos(((k + 0.5) * 2 * Math.PI) / 5), r * Math.sin(((k + 0.5) * 2 * Math.PI) / 5), -z]);
  const faces: number[][][] = [];
  for (let k = 0; k < 5; k += 1) {
    const k1 = (k + 1) % 5;
    faces.push([top, upper[k], upper[k1]], [upper[k], lower[k], upper[k1]], [lower[k], lower[k1], upper[k1]], [bottom, lower[k1], lower[k]]);
  }
  const out: number[] = [];
  const seen = new Set<string>();
  const add = (x: number, y: number, zz: number, once: boolean) => {
    const l = Math.hypot(x, y, zz) || 1;
    if (once) {
      const key = `${Math.round((x / l) * 1e6)},${Math.round((y / l) * 1e6)},${Math.round((zz / l) * 1e6)}`;
      if (seen.has(key)) return;
      seen.add(key);
    }
    out.push(x / l, y / l, zz / l);
  };
  for (const [A, B, C] of faces) {
    const at = (i: number, j: number) => [0, 1, 2].map((k) => (A[k] * (f - i - j) + B[k] * i + C[k] * j) / f);
    for (let i = 0; i <= f; i += 1) {
      for (let j = 0; i + j <= f; j += 1) {
        const p = at(i, j);
        add(p[0], p[1], p[2], true);
        if (!centres || i + j >= f) continue;
        const q = at(i + 1, j), w = at(i, j + 1);
        add(p[0] + q[0] + w[0], p[1] + q[1] + w[1], p[2] + q[2] + w[2], false);
        if (i + j >= f - 1) continue;
        const u = at(i + 1, j + 1);
        add(q[0] + u[0] + w[0], q[1] + u[1] + w[1], q[2] + u[2] + w[2], false);
      }
    }
  }
  return out;
}

/**
 * Where the points begin on a body like a ball (see BALL_STRETCH, BALL_FACING): a ball's division with about `wanted`
 * points (see ballDivision), each moved from the body's middle out onto its surface - the plane of the triangle of the
 * scattered point that lies most nearly that way. Null for any other body: a cup, a box, a ring.
 */
function ballStart(cand: Float64Array, candFace: Uint32Array, faceNormal: Float64Array, wanted: number) {
  const M = candFace.length;
  let ox = 0, oy = 0, oz = 0;
  for (let c = 0; c < M; c += 1) {
    ox += cand[c * 3];
    oy += cand[c * 3 + 1];
    oz += cand[c * 3 + 2];
  }
  ox /= M;
  oy /= M;
  oz /= M;
  const ways = new Float64Array(M * 3);
  let near = Infinity, far = 0;
  for (let c = 0; c < M; c += 1) {
    const dx = cand[c * 3] - ox, dy = cand[c * 3 + 1] - oy, dz = cand[c * 3 + 2] - oz;
    const l = Math.hypot(dx, dy, dz);
    if (!(l > 0)) return null;
    const f = candFace[c] * 3;
    if ((dx * faceNormal[f] + dy * faceNormal[f + 1] + dz * faceNormal[f + 2]) / l < BALL_FACING) return null;
    near = Math.min(near, l);
    far = Math.max(far, l);
    ways[c * 3] = dx / l;
    ways[c * 3 + 1] = dy / l;
    ways[c * 3 + 2] = dz / l;
  }
  if (far > BALL_STRETCH * near) return null;
  // The division whose number of points comes nearest: 10 f² + 2, or 30 f² + 2 with the small triangles' middles.
  let best = { f: 1, centres: false, off: Infinity };
  for (let f = 1; f <= 80; f += 1) {
    for (const centres of [false, true]) {
      const off = Math.abs(Math.log(((centres ? 30 : 10) * f * f + 2) / wanted));
      if (off < best.off) best = { f, centres, off };
    }
  }
  const division = ballDivision(best.f, best.centres);
  const n = division.length / 3;
  const grid = gridOver(ways, M, Math.max(0.02, Math.min(0.5, 2 / Math.sqrt(n))), [-1, -1, -1], [1, 1, 1]);
  const none = new Float64Array(M * 3);
  const points = new Float64Array(n * 3), normals = new Float64Array(n * 3);
  for (let s = 0; s < n; s += 1) {
    const dx = division[s * 3], dy = division[s * 3 + 1], dz = division[s * 3 + 2];
    const c = nearestIn(grid, ways, none, dx, dy, dz, 0, 0, 0, 2);
    if (c < 0) return null;
    const f = candFace[c] * 3;
    const along = dx * faceNormal[f] + dy * faceNormal[f + 1] + dz * faceNormal[f + 2];
    if (!(along > 0.1)) return null;
    const t = ((cand[c * 3] - ox) * faceNormal[f] + (cand[c * 3 + 1] - oy) * faceNormal[f + 1] + (cand[c * 3 + 2] - oz) * faceNormal[f + 2]) / along;
    points.set([ox + t * dx, oy + t * dy, oz + t * dz], s * 3);
    normals.set([faceNormal[f], faceNormal[f + 1], faceNormal[f + 2]], s * 3);
  }
  return { points, normals };
}

export type SurfaceSitesOptions = {
  /** The surface's area one point stands for, mm² (a cell's area). */
  area: number;
  /** Another number, another arrangement. */
  seed: number;
  /** How often the points are moved to the middle of their cells: 0 leaves them as scattered, 40 gives staggered rows. */
  relax: number;
  /** How far the pattern looks from a point of the surface for the points round it, mm (the grid's cells are this large). */
  reach: number;
  /** How far apart two points lie at most to count as neighbours (see SurfaceSites.nearStart), mm; 0: none are listed. */
  neighbours: number;
  /** At most this many points: over it, each stands for more area (see SurfaceSites.area). */
  maxSites: number;
};

/**
 * Points spread evenly over the triangles of `mesh`: as many as its area holds cells of `area` mm², each at least about
 * 0.8 cells from the next. The same mesh and numbers give the same points.
 */
export function surfaceSites(mesh: { vertices: ArrayLike<number>; indices: ArrayLike<number> }, options: SurfaceSitesOptions): SurfaceSites {
  const v = mesh.vertices, I = mesh.indices;
  const T = Math.floor(I.length / 3);
  const faceArea = new Float64Array(T);
  const faceNormal = new Float64Array(T * 3);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  let total = 0;
  for (let t = 0; t < T; t += 1) {
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
    const wx = v[c] - v[a], wy = v[c + 1] - v[a + 1], wz = v[c + 2] - v[a + 2];
    const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
    const l = Math.hypot(nx, ny, nz);
    if (!(l > 0) || !Number.isFinite(l)) continue;
    faceArea[t] = l / 2;
    faceNormal[t * 3] = nx / l;
    faceNormal[t * 3 + 1] = ny / l;
    faceNormal[t * 3 + 2] = nz / l;
    total += l / 2;
    for (const p of [a, b, c]) {
      for (let k = 0; k < 3; k += 1) {
        if (v[p + k] < min[k]) min[k] = v[p + k];
        if (v[p + k] > max[k]) max[k] = v[p + k];
      }
    }
  }
  const empty = (): SurfaceSites => ({ count: 0, points: new Float64Array(0), normals: new Float64Array(0), area: options.area, size: 1, origin: [0, 0, 0], dims: [1, 1, 1], start: new Uint32Array(2), items: new Uint32Array(0), nearStart: new Uint32Array(1), nearList: new Uint32Array(0) });
  if (!(total > 0) || !(options.area > 0)) return empty();
  const wanted = Math.max(1, Math.min(Math.round(total / options.area), Math.max(1, Math.floor(options.maxSites))));
  const area = total / wanted;
  const spacing = Math.sqrt(area);
  const random = mulberry32(Math.imul((options.seed | 0) + 1, 2654435761) ^ 0x51ed270b);

  // Scattered over the triangles by their area.
  const scatter = Math.min(SCATTER_MAX, Math.max(64, wanted * (options.relax > 0 ? SCATTER_RELAXED : SCATTER)));
  const perArea = scatter / total;
  let cap = Math.max(256, Math.ceil(scatter * 1.05) + 64);
  let candBuf = new Float64Array(cap * 3);
  let candFaceBuf = new Uint32Array(cap);
  let M = 0;
  for (let t = 0; t < T; t += 1) {
    if (!(faceArea[t] > 0)) continue;
    const share = faceArea[t] * perArea;
    const count = Math.floor(share) + (random() < share - Math.floor(share) ? 1 : 0);
    if (count === 0) continue;
    if (M + count > cap) {
      while (M + count > cap) cap *= 2;
      const nextCand = new Float64Array(cap * 3);
      nextCand.set(candBuf.subarray(0, M * 3));
      candBuf = nextCand;
      const nextFace = new Uint32Array(cap);
      nextFace.set(candFaceBuf.subarray(0, M));
      candFaceBuf = nextFace;
    }
    const a = I[t * 3] * 3, b = I[t * 3 + 1] * 3, c = I[t * 3 + 2] * 3;
    const ax = v[a], ay = v[a + 1], az = v[a + 2];
    const bx = v[b], by = v[b + 1], bz = v[b + 2];
    const cx = v[c], cy = v[c + 1], cz = v[c + 2];
    for (let m = 0; m < count; m += 1) {
      let r1 = random(), r2 = random();
      if (r1 + r2 > 1) {
        r1 = 1 - r1;
        r2 = 1 - r2;
      }
      const r0 = 1 - r1 - r2;
      const o = M * 3;
      candBuf[o] = r0 * ax + r1 * bx + r2 * cx;
      candBuf[o + 1] = r0 * ay + r1 * by + r2 * cy;
      candBuf[o + 2] = r0 * az + r1 * bz + r2 * cz;
      candFaceBuf[M] = t;
      M += 1;
    }
  }
  if (M === 0) return empty();
  const cand = candBuf.subarray(0, M * 3);
  const candFace = candFaceBuf.subarray(0, M);
  const order = new Uint32Array(M);
  for (let i = 0; i < M; i += 1) order[i] = i;
  for (let i = M - 1; i > 0; i -= 1) {
    const j = Math.floor(random() * (i + 1));
    const swap = order[i];
    order[i] = order[j];
    order[j] = swap;
  }

  const count = Math.min(wanted, M);
  let points = new Float64Array(count * 3);
  let normals = new Float64Array(count * 3);
  let n = 0;
  // A ball, an egg, a dome's like: the points of a ball divided as a football is, each moved out or in onto the body.
  const ball = options.relax > 0 ? ballStart(cand, candFace, faceNormal, wanted) : null;
  if (ball) {
    points = ball.points;
    normals = ball.normals;
    n = points.length / 3;
  } else {
    // Taken when none taken before lies closer; the distance goes down until there are enough.
    const taken = new Uint8Array(M);
    const dartSize = spacing;
    const d0 = Math.max(1, Math.min(GRID_MAX * 4, Math.floor((max[0] - min[0]) / dartSize) + 1));
    const d1 = Math.max(1, Math.min(GRID_MAX * 4, Math.floor((max[1] - min[1]) / dartSize) + 1));
    const d2 = Math.max(1, Math.min(GRID_MAX * 4, Math.floor((max[2] - min[2]) / dartSize) + 1));
    const c0 = (max[0] - min[0]) / d0 || 1;
    const c1 = (max[1] - min[1]) / d1 || 1;
    const c2 = (max[2] - min[2]) / d2 || 1;
    const m0 = min[0], m1 = min[1], m2 = min[2];
    const totalCells = d0 * d1 * d2;
    const useFlat = totalCells <= 262_144;
    const head = useFlat ? new Int32Array(totalCells).fill(-1) : null;
    const next = useFlat ? new Int32Array(count).fill(-1) : null;
    const buckets = useFlat ? null : new Map<number, number[]>();
    // A honeycomb's points lie 1.07 times the root of a cell's area apart; scattered at random, about 0.9 of it at first.
    for (let r = 0.92 * spacing; n < count && r > 0.05 * spacing; r *= 0.94) {
      const ri = Math.ceil(r / c0), rj = Math.ceil(r / c1), rk = Math.ceil(r / c2);
      const r2 = r * r;
      for (let o = 0; o < M && n < count; o += 1) {
        const c = order[o];
        if (taken[c]) continue;
        const f = candFace[c] * 3;
        const x = cand[c * 3], y = cand[c * 3 + 1], z = cand[c * 3 + 2];
        const nx = faceNormal[f], ny = faceNormal[f + 1], nz = faceNormal[f + 2];
        const ci = Math.min(d0 - 1, Math.max(0, Math.floor((x - m0) / c0)));
        const cj = Math.min(d1 - 1, Math.max(0, Math.floor((y - m1) / c1)));
        const ck = Math.min(d2 - 1, Math.max(0, Math.floor((z - m2) / c2)));
        const k0 = Math.max(0, ck - rk), k1 = Math.min(d2 - 1, ck + rk);
        const j0 = Math.max(0, cj - rj), j1 = Math.min(d1 - 1, cj + rj);
        const i0 = Math.max(0, ci - ri), i1 = Math.min(d0 - 1, ci + ri);
        let ok = true;
        if (head && next) {
          outerFlat: for (let k = k0; k <= k1; k += 1) {
            const kBase = k * d1;
            for (let j = j0; j <= j1; j += 1) {
              const kjBase = (kBase + j) * d0;
              for (let i = i0; i <= i1; i += 1) {
                for (let s = head[kjBase + i]; s >= 0; s = next[s]) {
                  const p = s * 3;
                  const dx = points[p] - x, dy = points[p + 1] - y, dz = points[p + 2] - z;
                  if (dx * dx + dy * dy + dz * dz >= r2) continue;
                  if (normals[p] * nx + normals[p + 1] * ny + normals[p + 2] * nz > FACING) {
                    ok = false;
                    break outerFlat;
                  }
                }
              }
            }
          }
        } else if (buckets) {
          outerMap: for (let k = k0; k <= k1; k += 1) {
            const kBase = k * d1;
            for (let j = j0; j <= j1; j += 1) {
              const kjBase = (kBase + j) * d0;
              for (let i = i0; i <= i1; i += 1) {
                const list = buckets.get(kjBase + i);
                if (!list) continue;
                for (let li = 0; li < list.length; li += 1) {
                  const p = list[li] * 3;
                  const dx = points[p] - x, dy = points[p + 1] - y, dz = points[p + 2] - z;
                  if (dx * dx + dy * dy + dz * dz >= r2) continue;
                  if (normals[p] * nx + normals[p + 1] * ny + normals[p + 2] * nz > FACING) {
                    ok = false;
                    break outerMap;
                  }
                }
              }
            }
          }
        }
        if (!ok) continue;
        taken[c] = 1;
        const p = n * 3;
        points[p] = x;
        points[p + 1] = y;
        points[p + 2] = z;
        normals[p] = nx;
        normals[p + 1] = ny;
        normals[p + 2] = nz;
        const key = (ck * d1 + cj) * d0 + ci;
        if (head && next) {
          next[n] = head[key];
          head[key] = n;
        } else if (buckets) {
          const list = buckets.get(key);
          if (list) list.push(n);
          else buckets.set(key, [n]);
        }
        n += 1;
      }
    }
  }
  const sitePoints = n < points.length / 3 ? points.slice(0, n * 3) : points;
  const siteNormals = n < normals.length / 3 ? normals.slice(0, n * 3) : normals;
  // What the surface holds per point as made (a ball's division comes in steps).
  const areaMade = n > 0 ? total / n : area;

  // The grid's cells: as large as the pattern looks far, but not more of them than GRID_MAX along an axis.
  const size = Math.max(options.reach, spacing, ...[0, 1, 2].map((k) => (max[k] - min[k]) / GRID_MAX));
  let grid = gridOver(sitePoints, n, size, min, max);

  // Moved to the middle of the scattered points nearest to each, and from there back onto the surface: the plane of the
  // triangle of the scattered point nearest to that middle.
  const rounds = Math.max(0, Math.round(ball ? Math.min(options.relax, BALL_RELAX) : options.relax));
  if (rounds > 0 && n > 1) {
    const sum = new Float64Array(n * 4);
    const owner = new Int32Array(M);
    const near = new Int32Array(n);
    const nearD = new Float64Array(n);
    const cells = grid.dims[0] * grid.dims[1] * grid.dims[2];
    const gridBuf: GridBuffers = {
      start: grid.start,
      cellOf: new Uint32Array(n),
      fill: new Uint32Array(cells),
      items: grid.items,
    };
    const within = 4 * size;
    const within2 = within * within;
    for (let round = 0; round < rounds; round += 1) {
      sum.fill(0);
      for (let c = 0; c < M; c += 1) {
        const f = candFace[c] * 3;
        const x = cand[c * 3], y = cand[c * 3 + 1], z = cand[c * 3 + 2];
        const nx = faceNormal[f], ny = faceNormal[f + 1], nz = faceNormal[f + 2];
        let hintD: number | undefined;
        if (round > 0) {
          const prev = owner[c];
          if (prev >= 0) {
            const p = prev * 3;
            if (siteNormals[p] * nx + siteNormals[p + 1] * ny + siteNormals[p + 2] * nz > FACING) {
              const dx = sitePoints[p] - x, dy = sitePoints[p + 1] - y, dz = sitePoints[p + 2] - z;
              const d = dx * dx + dy * dy + dz * dz;
              // Slightly above prev's distance so any site at d <= prevD is still visited in original cell order.
              if (d < within2) hintD = d + Math.max(1e-12, d * 1e-14);
            }
          }
        }
        const s = nearestIn(grid, sitePoints, siteNormals, x, y, z, nx, ny, nz, within, hintD);
        owner[c] = s;
        if (s < 0) continue;
        sum[s * 4] += x;
        sum[s * 4 + 1] += y;
        sum[s * 4 + 2] += z;
        sum[s * 4 + 3] += 1;
      }
      near.fill(-1);
      nearD.fill(Infinity);
      for (let c = 0; c < M; c += 1) {
        const s = owner[c];
        if (s < 0) continue;
        const w = sum[s * 4 + 3];
        const dx = cand[c * 3] - sum[s * 4] / w, dy = cand[c * 3 + 1] - sum[s * 4 + 1] / w, dz = cand[c * 3 + 2] - sum[s * 4 + 2] / w;
        const d = dx * dx + dy * dy + dz * dz;
        if (d < nearD[s]) {
          nearD[s] = d;
          near[s] = c;
        }
      }
      for (let s = 0; s < n; s += 1) {
        const c = near[s];
        if (c < 0) continue;
        const w = sum[s * 4 + 3];
        const f = candFace[c] * 3;
        const qx = sum[s * 4] / w, qy = sum[s * 4 + 1] / w, qz = sum[s * 4 + 2] / w;
        const off = (qx - cand[c * 3]) * faceNormal[f] + (qy - cand[c * 3 + 1]) * faceNormal[f + 1] + (qz - cand[c * 3 + 2]) * faceNormal[f + 2];
        sitePoints[s * 3] = qx - off * faceNormal[f];
        sitePoints[s * 3 + 1] = qy - off * faceNormal[f + 1];
        sitePoints[s * 3 + 2] = qz - off * faceNormal[f + 2];
        siteNormals[s * 3] = faceNormal[f];
        siteNormals[s * 3 + 1] = faceNormal[f + 1];
        siteNormals[s * 3 + 2] = faceNormal[f + 2];
      }
      grid = gridOver(sitePoints, n, size, min, max, gridBuf);
    }
  }

  // Each point's neighbours, nearest first.
  const sites: SurfaceSites = { count: n, points: sitePoints, normals: siteNormals, area: areaMade, ...grid, nearStart: new Uint32Array(n + 1), nearList: new Uint32Array(0) };
  if (options.neighbours > 0 && n > 1) {
    // Over maxSites (or in a ball's steps) the points lie further apart than asked: looked for as much further.
    const radius = options.neighbours * Math.max(1, Math.sqrt(areaMade / options.area));
    const lists: number[] = [];
    const found: [number, number][] = [];
    for (let s = 0; s < n; s += 1) {
      const m = sitesNear(sites, sitePoints[s * 3], sitePoints[s * 3 + 1], sitePoints[s * 3 + 2], siteNormals[s * 3], siteNormals[s * 3 + 1], siteNormals[s * 3 + 2], radius);
      found.length = 0;
      for (let q = 0; q < m; q += 1) if (SITES_NEAR[q] !== s) found.push([SITES_NEAR_D2[q], SITES_NEAR[q]]);
      found.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      for (const [, other] of found) lists.push(other);
      sites.nearStart[s + 1] = lists.length;
    }
    sites.nearList = Uint32Array.from(lists);
    const across = new Float64Array(lists.length);
    for (let s = 0; s < n; s += 1) {
      for (let q = sites.nearStart[s]; q < sites.nearStart[s + 1]; q += 1) {
        const o = lists[q] * 3;
        across[q] = 2 * (Math.hypot(sitePoints[o] - sitePoints[s * 3], sitePoints[o + 1] - sitePoints[s * 3 + 1], sitePoints[o + 2] - sitePoints[s * 3 + 2]) || 1);
      }
    }
    sites.nearAcross = across;
  }
  return sites;
}
