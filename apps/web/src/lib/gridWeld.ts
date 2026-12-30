import { EdgeTable } from "@/lib/edgeTable";

/**
 * Corners that lie on the same point of a grid, `step` apart, get the same number; the numbers
 * count up in the order the corners first come. The same as a text key of the rounded
 * coordinates, `Math.round(value / step)` joined with commas, gave in a Map - -0 counts as 0 and
 * NaN meets NaN, as in that text - without building a text per corner, which took seconds for
 * meshes of a few hundred thousand triangles.
 *
 * `ids[i]` is corner i's number, `first[n]` the first corner that got number n, `count` how many
 * numbers there are.
 */
export function weldOnGrid(vertices: ReadonlyArray<ArrayLike<number>>, step: number) {
  const total = vertices.length;
  const grid = new Float64Array(total * 3);
  for (let index = 0; index < total; index += 1) {
    const vertex = vertices[index];
    grid[index * 3] = Math.round(vertex[0] / step) + 0;
    grid[index * 3 + 1] = Math.round(vertex[1] / step) + 0;
    grid[index * 3 + 2] = Math.round(vertex[2] / step) + 0;
  }
  return weldGrid(grid, total);
}

/** weldOnGrid for corners that lie one after the other in one list (x, y, z, x, y, z, ...): nothing is made per corner. */
export function weldFlatOnGrid(positions: ArrayLike<number>, step: number) {
  const total = Math.floor(positions.length / 3);
  const grid = new Float64Array(total * 3);
  for (let index = 0; index < total * 3; index += 1) grid[index] = Math.round(positions[index] / step) + 0;
  return weldGrid(grid, total);
}

/**
 * weldFlatOnGrid for a grid given as a factor: the same as a text key of `Math.round(value * scale)` joined with commas.
 * `value * scale` and `value / step` do not always round alike, so a caller that multiplied before keeps multiplying.
 * `total` corners are read, all of them when it is left out.
 */
export function weldFlatScaled(positions: ArrayLike<number>, scale: number, total = Math.floor(positions.length / 3)) {
  const grid = new Float64Array(total * 3);
  for (let index = 0; index < total * 3; index += 1) grid[index] = Math.round(positions[index] * scale) + 0;
  return weldGrid(grid, total);
}

/**
 * weldOnGrid for a grid given as a factor: the same as a text key of `Math.round(value * scale)` joined with commas
 * (see weldFlatScaled for why multiplying and dividing are kept apart).
 */
export function weldScaled(vertices: ReadonlyArray<ArrayLike<number>>, scale: number) {
  const total = vertices.length;
  const grid = new Float64Array(total * 3);
  for (let index = 0; index < total; index += 1) {
    const vertex = vertices[index];
    grid[index * 3] = Math.round(vertex[0] * scale) + 0;
    grid[index * 3 + 1] = Math.round(vertex[1] * scale) + 0;
    grid[index * 3 + 2] = Math.round(vertex[2] * scale) + 0;
  }
  return weldGrid(grid, total);
}

/**
 * The same numbering one point at a time, for a caller that has to look at each point before the next one comes
 * (a drawing checks every corner and stops at the first bad one). `id` takes the three grid numbers, already
 * rounded, and gives the point's number; `added` says whether that number is new.
 */
export class GridWelder {
  private readonly grid: Float64Array;
  private readonly table: Int32Array;
  private readonly mask: number;
  /** How many numbers were given out. */
  count = 0;
  /** Whether the last `id` call met its point for the first time. */
  added = false;

  /** `most`: the most points that can come. */
  constructor(most: number) {
    let capacity = 1;
    while (capacity < most * 2) capacity <<= 1;
    this.mask = capacity - 1;
    this.table = new Int32Array(capacity).fill(-1);
    this.grid = new Float64Array(most * 3);
  }

  id(rawX: number, rawY: number, rawZ: number) {
    // -0 counts as 0, as in the text key.
    const x = rawX + 0;
    const y = rawY + 0;
    const z = rawZ + 0;
    const { grid, table, mask } = this;
    let hash = Math.imul(hashPart(x), 0x9e3779b1);
    hash = Math.imul(hash ^ hashPart(y), 0x85ebca6b);
    hash = Math.imul(hash ^ hashPart(z), 0xc2b2ae35);
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x85ebca6b);
    hash ^= hash >>> 13;
    hash &= mask;
    for (;;) {
      const entry = table[hash];
      if (entry === -1) {
        const id = this.count;
        table[hash] = id;
        grid[id * 3] = x;
        grid[id * 3 + 1] = y;
        grid[id * 3 + 2] = z;
        this.count = id + 1;
        this.added = true;
        return id;
      }
      if (sameNumber(grid[entry * 3], x) && sameNumber(grid[entry * 3 + 1], y) && sameNumber(grid[entry * 3 + 2], z)) {
        this.added = false;
        return entry;
      }
      hash = (hash + 1) & mask;
    }
  }
}

function weldGrid(grid: Float64Array, total: number) {
  let capacity = 1;
  while (capacity < total * 2) capacity <<= 1;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1);
  const ids = new Int32Array(total);
  const first: number[] = [];
  for (let index = 0; index < total; index += 1) {
    const x = grid[index * 3];
    const y = grid[index * 3 + 1];
    const z = grid[index * 3 + 2];
    // MurmurHash3's finisher mixes the three, or the points of a regular mesh would pile up.
    let hash = Math.imul(hashPart(x), 0x9e3779b1);
    hash = Math.imul(hash ^ hashPart(y), 0x85ebca6b);
    hash = Math.imul(hash ^ hashPart(z), 0xc2b2ae35);
    hash ^= hash >>> 16;
    hash = Math.imul(hash, 0x85ebca6b);
    hash ^= hash >>> 13;
    hash &= mask;
    for (;;) {
      const entry = table[hash];
      if (entry === -1) {
        table[hash] = index;
        ids[index] = first.length;
        first.push(index);
        break;
      }
      if (sameNumber(grid[entry * 3], x) && sameNumber(grid[entry * 3 + 1], y) && sameNumber(grid[entry * 3 + 2], z)) {
        ids[index] = ids[entry];
        break;
      }
      hash = (hash + 1) & mask;
    }
  }
  return { ids, first, count: first.length };
}

function hashPart(value: number) {
  return value !== value ? 0x7fc00000 : (value | 0) ^ ((value / 4294967296) | 0);
}

/** NaN meets NaN, as the text "NaN" meets itself. */
function sameNumber(a: number, b: number) {
  return a === b || (a !== a && b !== b);
}

function hashGridCell(ix: number, iy: number, iz: number) {
  let hash = Math.imul(hashPart(ix), 0x9e3779b1);
  hash = Math.imul(hash ^ hashPart(iy), 0x85ebca6b);
  hash = Math.imul(hash ^ hashPart(iz), 0xc2b2ae35);
  hash ^= hash >>> 16;
  hash = Math.imul(hash, 0x85ebca6b);
  return hash ^ (hash >>> 13);
}

/**
 * Finds corners that lie on open edges (used by exactly one triangle) and joins pairs within `tolerance` on every
 * axis: two copies of a seam corner that fell on opposite sides of a grid rounding line.
 *
 * Returns a path-compressed parent map (`parent[v]` is the canonical vertex id, `parent[v] <= v`) when at least one
 * pair was joined, or `null` when no edges are open or no two open-edge corners lie within `tolerance`.
 */
export function mergeStraddlingOpenCorners(
  corners: ArrayLike<number>,
  vertexCount: number,
  coord: (vertex: number, axis: 0 | 1 | 2) => number,
  tolerance: number,
): Int32Array | null {
  const triCount = Math.floor(corners.length / 3);
  if (triCount < 4 || vertexCount < 2 || !(tolerance > 0) || !Number.isFinite(tolerance)) return null;
  const edges = new EdgeTable(triCount * 3);
  const uses = new Uint8Array(edges.capacity);
  let open = 0;
  for (let at = 0; at + 2 < corners.length; at += 3) {
    const a = corners[at], b = corners[at + 1], c = corners[at + 2];
    for (let k = 0; k < 3; k += 1) {
      const u = k === 0 ? a : k === 1 ? b : c;
      const v = k === 0 ? b : k === 1 ? c : a;
      const slot = edges.slot(u, v);
      const used = uses[slot];
      if (used === 0) { uses[slot] = 1; open += 1; }
      else if (used === 1) { uses[slot] = 2; open -= 1; }
      else if (used === 2) { uses[slot] = 3; }
    }
  }
  if (open === 0) return null;

  const onOpen = new Uint8Array(vertexCount);
  const loose: number[] = [];
  const note = (v: number) => {
    if (onOpen[v]) return;
    const x = coord(v, 0), y = coord(v, 1), z = coord(v, 2);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) return;
    onOpen[v] = 1;
    loose.push(v);
  };
  for (let at = 0; at + 2 < corners.length; at += 3) {
    const a = corners[at], b = corners[at + 1], c = corners[at + 2];
    if (uses[edges.slot(a, b)] === 1) { note(a); note(b); }
    if (uses[edges.slot(b, c)] === 1) { note(b); note(c); }
    if (uses[edges.slot(c, a)] === 1) { note(c); note(a); }
  }
  const n = loose.length;
  if (n < 2) return null;

  const xs = new Float64Array(n);
  const ys = new Float64Array(n);
  const zs = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    const v = loose[i];
    xs[i] = coord(v, 0);
    ys[i] = coord(v, 1);
    zs[i] = coord(v, 2);
  }

  const parent = new Int32Array(vertexCount);
  for (let i = 0; i < vertexCount; i += 1) parent[i] = i;
  const find = (v: number): number => {
    let r = v;
    while (parent[r] !== r) r = parent[r];
    while (parent[v] !== v) { const next = parent[v]; parent[v] = r; v = next; }
    return r;
  };
  let merged = false;
  const join = (vi: number, vj: number) => {
    const ra = find(vi), rb = find(vj);
    if (ra !== rb) {
      if (ra < rb) parent[rb] = ra;
      else parent[ra] = rb;
      merged = true;
    }
  };

  // Spatial hash grid of cell width 2 * tolerance: every pair within `tolerance` on all three axes
  // lies in at most a 2x2x2 block of cells (O(n) even on large flat open rims). Small sets or huge
  // coordinates fall back to a widest-axis sweep.
  let usedGrid = false;
  if (n > 64) {
    const cell = Math.max(tolerance * 2, 1e-12);
    const inv = 1 / cell;
    let maxAbs = 0;
    for (let i = 0; i < n; i += 1) {
      const ax = Math.abs(xs[i]), ay = Math.abs(ys[i]), az = Math.abs(zs[i]);
      if (ax > maxAbs) maxAbs = ax;
      if (ay > maxAbs) maxAbs = ay;
      if (az > maxAbs) maxAbs = az;
    }
    if (Number.isFinite(inv) && maxAbs * inv < 1e12) {
      usedGrid = true;
      let cap = 16;
      while (cap < n * 2) cap <<= 1;
      const mask = cap - 1;
      const head = new Int32Array(cap).fill(-1);
      const next = new Int32Array(n);
      const gx = new Float64Array(n);
      const gy = new Float64Array(n);
      const gz = new Float64Array(n);
      for (let i = 0; i < n; i += 1) {
        const ix = Math.floor(xs[i] * inv) + 0;
        const iy = Math.floor(ys[i] * inv) + 0;
        const iz = Math.floor(zs[i] * inv) + 0;
        gx[i] = ix; gy[i] = iy; gz[i] = iz;
        const slot = hashGridCell(ix, iy, iz) & mask;
        next[i] = head[slot];
        head[slot] = i;
      }
      for (let i = 0; i < n; i += 1) {
        const px = xs[i], py = ys[i], pz = zs[i];
        const slackX = tolerance * 1e-6 + Math.abs(px) * 1e-12;
        const slackY = tolerance * 1e-6 + Math.abs(py) * 1e-12;
        const slackZ = tolerance * 1e-6 + Math.abs(pz) * 1e-12;
        const loX = Math.floor((px - tolerance - slackX) * inv), hiX = Math.floor((px + tolerance + slackX) * inv);
        const loY = Math.floor((py - tolerance - slackY) * inv), hiY = Math.floor((py + tolerance + slackY) * inv);
        const loZ = Math.floor((pz - tolerance - slackZ) * inv), hiZ = Math.floor((pz + tolerance + slackZ) * inv);
        if (hiX - loX > 3 || hiY - loY > 3 || hiZ - loZ > 3) continue;
        const vi = loose[i];
        for (let ix = loX; ix <= hiX; ix += 1) {
          for (let iy = loY; iy <= hiY; iy += 1) {
            for (let iz = loZ; iz <= hiZ; iz += 1) {
              for (let j = head[hashGridCell(ix, iy, iz) & mask]; j !== -1; j = next[j]) {
                if (j <= i || gx[j] !== ix || gy[j] !== iy || gz[j] !== iz) continue;
                if (Math.abs(xs[j] - px) <= tolerance && Math.abs(ys[j] - py) <= tolerance && Math.abs(zs[j] - pz) <= tolerance) {
                  join(vi, loose[j]);
                }
              }
            }
          }
        }
      }
    }
  }

  if (!usedGrid) {
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < n; i += 1) {
      if (xs[i] < minX) minX = xs[i]; if (xs[i] > maxX) maxX = xs[i];
      if (ys[i] < minY) minY = ys[i]; if (ys[i] > maxY) maxY = ys[i];
      if (zs[i] < minZ) minZ = zs[i]; if (zs[i] > maxZ) maxZ = zs[i];
    }
    const dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
    const primary = dx >= dy && dx >= dz ? xs : dy >= dz ? ys : zs;
    const order = Array.from({ length: n }, (_, i) => i).sort((a, b) => primary[a] - primary[b]);
    for (let a = 0; a < n; a += 1) {
      const i = order[a];
      const px = xs[i], py = ys[i], pz = zs[i];
      const limit = primary[i] + tolerance;
      const vi = loose[i];
      for (let b = a + 1; b < n; b += 1) {
        const j = order[b];
        if (primary[j] > limit) break;
        if (Math.abs(xs[j] - px) <= tolerance && Math.abs(ys[j] - py) <= tolerance && Math.abs(zs[j] - pz) <= tolerance) {
          join(vi, loose[j]);
        }
      }
    }
  }

  if (!merged) return null;
  for (let i = 0; i < vertexCount; i += 1) find(i);
  return parent;
}
