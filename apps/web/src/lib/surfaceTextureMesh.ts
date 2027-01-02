/**
 * Mesh work for the surface texture (surfaceTexture.ts): welding a triangle
 * soup into a closed indexed mesh, refining it until it is fine enough for a
 * pattern, cutting it along levels of a field, and tidying it up after the
 * points were moved.
 *
 * Every step keeps a closed mesh closed: a point made on an edge is shared by
 * both triangles of that edge, and winding is kept. Each triangle remembers
 * the triangle of the mesh it came from (`parents`), so what was decided per
 * input triangle (a smooth bottom, say) still holds after refining.
 *
 * Coordinates are millimetres, z up (the editor's screen frame, see
 * displayAxes.ts); surfaceTexture.ts turns the editor's inside frame into it.
 */

// This file has an EdgeTable of its own (edges to numbers); the flat one only gives every edge a place.
import { EdgeTable as FlatEdgeTable } from "@/lib/edgeTable";
import { weldFlatScaled } from "@/lib/gridWeld";

/** Triangles with less area (mm²) are dropped: every slicer deletes them, and each deleted one tears a hole. */
export const SURFACE_MIN_AREA = 1e-12;
/** Edges shorter than this (mm) are pulled together before output, far below any print resolution. */
export const SURFACE_MIN_EDGE = 0.02;

export type SurfaceMesh = {
  vertices: Float64Array;
  indices: Uint32Array;
  /** For each triangle, the triangle of the mesh it was made from. */
  parents: Uint32Array;
  /** The triangle budget stopped the refining before it was done. */
  limited?: boolean;
};

export type SurfaceBase = {
  vertices: Float64Array;
  indices: Uint32Array;
  min: [number, number, number];
  max: [number, number, number];
  size: [number, number, number];
  /** Surface area in mm². */
  area: number;
  /** What was dropped while welding: not a number, no area, and gaps at T-joints that were closed. */
  removed: { invalid: number; degenerate: number; tJoints: number };
};

/** A field of numbers per point and how much it changes from point i to point j (unwrapped across a seam). */
export type FieldDiff = (i: number, j: number) => number;

const SHIFT = 2 ** 26;

export function faceCross(v: ArrayLike<number>, a: number, b: number, c: number): [number, number, number] {
  const ax = v[a * 3], ay = v[a * 3 + 1], az = v[a * 3 + 2];
  const ux = v[b * 3] - ax, uy = v[b * 3 + 1] - ay, uz = v[b * 3 + 2] - az;
  const wx = v[c * 3] - ax, wy = v[c * 3 + 1] - ay, wz = v[c * 3 + 2] - az;
  return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
}

/** A triangle thinner than this over its longest edge (mm) can be a sliver whose normal points off its surface (Discussion #3206). */
const SLIVER_HEIGHT = 0.05;
const SLIVER_HEIGHT_SQ = SLIVER_HEIGHT * SLIVER_HEIGHT;
/** A needle triangle (longer than SLIVER_NEEDLE_RATIO times its height) still tilts noticeably on a curved face up to this height (mm). */
const SLIVER_NEEDLE_HEIGHT = 0.15;
const SLIVER_NEEDLE_HEIGHT_SQ = SLIVER_NEEDLE_HEIGHT * SLIVER_NEEDLE_HEIGHT;
const SLIVER_NEEDLE_RATIO = 20;
/** Trusted neighbours round a sliver must agree within this angle, or the thin strip is a real step or bevel and stays as it is. */
const SLIVER_AGREE_COS = Math.cos((20 * Math.PI) / 180);
/** A thin triangle whose own normal leans further than this from its agreeing neighbours takes their normal instead. */
const SLIVER_DEVIATE_COS = Math.cos((6 * Math.PI) / 180);
/** Thin triangles coplanar with a trusted neighbour (under ~1 degree, e.g. long cap strips at a cylinder rim) stay trusted. */
const SLIVER_COPLANAR_COS = 0.9998;
const SLIVER_PASSES = 8;

const faceNormalsCache = new WeakMap<Uint32Array, { vertices: Float64Array; normals: Float64Array }>();

/**
 * Unit normals per input triangle: each triangle's own (identical to `faceCross` normalised), except for hairline
 * slivers (height over their longest edge below SLIVER_HEIGHT) whose normal leans away from agreeing neighbours —
 * those take the edge-weighted mean of their neighbours' normals instead, resolved in passes from the outside in so
 * adjacent slivers clear too. Real narrow steps or bevels stay as they are because their neighbours disagree or do
 * not flank them on two sides. Cached per base mesh.
 */
export function surfaceFaceNormals(base: { vertices: Float64Array; indices: Uint32Array }): Float64Array {
  const cached = faceNormalsCache.get(base.indices);
  if (cached && cached.vertices === base.vertices) return cached.normals;
  const v = base.vertices, I = base.indices;
  const T = I.length / 3;
  const normals = new Float64Array(T * 3);
  const thin = new Uint8Array(T);
  let thinCount = 0;
  for (let f = 0; f < T; f += 1) {
    const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
    const ax = v[a * 3], ay = v[a * 3 + 1], az = v[a * 3 + 2];
    const ux = v[b * 3] - ax, uy = v[b * 3 + 1] - ay, uz = v[b * 3 + 2] - az;
    const wx = v[c * 3] - ax, wy = v[c * 3 + 1] - ay, wz = v[c * 3 + 2] - az;
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    const l = Math.hypot(x, y, z);
    if (l > 0) {
      normals[f * 3] = x / l;
      normals[f * 3 + 1] = y / l;
      normals[f * 3 + 2] = z / l;
      const ab2 = ux * ux + uy * uy + uz * uz;
      const ac2 = wx * wx + wy * wy + wz * wz;
      const bcx = wx - ux, bcy = wy - uy, bcz = wz - uz;
      const bc2 = bcx * bcx + bcy * bcy + bcz * bcz;
      const longest2 = ab2 >= ac2 && ab2 >= bc2 ? ab2 : ac2 >= bc2 ? ac2 : bc2;
      if (l * l < SLIVER_HEIGHT_SQ * longest2 || (l * l < SLIVER_NEEDLE_HEIGHT_SQ * longest2 && longest2 > SLIVER_NEEDLE_RATIO * l)) {
        thin[f] = 1;
        thinCount += 1;
      }
    }
  }
  if (thinCount > 0) {
    // Only edges of thin triangles enter the table: probing the whole mesh against it stays small and L2-resident.
    const thinList = new Int32Array(thinCount);
    const thinEdges = new Int32Array(thinCount * 3);
    const edgeTable = new EdgeTable(thinCount * 3);
    let edgeCount = 0;
    for (let f = 0, ti = 0; f < T; f += 1) {
      if (!thin[f]) continue;
      thinList[ti] = f;
      for (let k = 0; k < 3; k += 1) {
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        let e = edgeTable.get(p, q);
        if (e < 0) {
          e = edgeCount++;
          edgeTable.set(p, q, e);
        }
        thinEdges[ti * 3 + k] = e;
      }
      ti += 1;
    }
    const edgeA = new Int32Array(edgeCount).fill(-1);
    const edgeB = new Int32Array(edgeCount).fill(-1);
    for (let t = 0; t < T; t += 1) {
      for (let k = 0; k < 3; k += 1) {
        const e = edgeTable.get(I[t * 3 + k], I[t * 3 + ((k + 1) % 3)]);
        if (e < 0) continue;
        if (edgeA[e] === -1) edgeA[e] = t;
        else if (edgeB[e] === -1) edgeB[e] = t;
        else edgeA[e] = -2;
      }
    }
    const thinNbs = new Int32Array(thinCount * 3).fill(-1);
    const thinLen = new Float64Array(thinCount * 3);
    for (let ti = 0; ti < thinCount; ti += 1) {
      const f = thinList[ti];
      for (let k = 0; k < 3; k += 1) {
        const e = thinEdges[ti * 3 + k];
        if (edgeA[e] < 0 || edgeB[e] < 0) continue;
        thinNbs[ti * 3 + k] = edgeA[e] === f ? edgeB[e] : edgeA[e];
        const p = I[f * 3 + k], q = I[f * 3 + ((k + 1) % 3)];
        thinLen[ti * 3 + k] = Math.hypot(v[p * 3] - v[q * 3], v[p * 3 + 1] - v[q * 3 + 1], v[p * 3 + 2] - v[q * 3 + 2]);
      }
    }
    const trusted = new Uint8Array(T);
    for (let f = 0; f < T; f += 1) if (!thin[f]) trusted[f] = 1;
    // Phase 1: thin triangles coplanar with a trusted neighbour (e.g. flat cap strips reaching a rim) are not
    // crooked slivers — trust them first, keeping their own normal, so they act as witnesses at real edges.
    for (let changed = true; changed; ) {
      changed = false;
      for (let ti = 0; ti < thinCount; ti += 1) {
        const f = thinList[ti];
        if (trusted[f]) continue;
        const fx = normals[f * 3], fy = normals[f * 3 + 1], fz = normals[f * 3 + 2];
        for (let k = 0; k < 3; k += 1) {
          const u = thinNbs[ti * 3 + k];
          if (u < 0 || !trusted[u]) continue;
          if (fx * normals[u * 3] + fy * normals[u * 3 + 1] + fz * normals[u * 3 + 2] >= SLIVER_COPLANAR_COS) {
            trusted[f] = 1;
            changed = true;
            break;
          }
        }
      }
    }
    // Phase 2: resolve the remaining thin triangles in synchronous passes from the outside in.
    const nextIdx = new Int32Array(thinCount);
    const nextNormals = new Float64Array(thinCount * 3);
    const nextFlat = new Int32Array(thinCount);
    const wNbs = [0, 0, 0];
    const wLen = [0, 0, 0];
    for (let pass = 0; pass < SLIVER_PASSES; pass += 1) {
      let resolved = 0;
      let flatCount = 0;
      for (let ti = 0; ti < thinCount; ti += 1) {
        const f = thinList[ti];
        if (trusted[f]) continue;
        let wc = 0;
        const maxLen = Math.max(thinLen[ti * 3], thinLen[ti * 3 + 1], thinLen[ti * 3 + 2]);
        for (let k = 0; k < 3; k += 1) {
          const u = thinNbs[ti * 3 + k];
          if (u < 0 || !trusted[u]) continue;
          wNbs[wc] = u;
          wLen[wc] = thinLen[ti * 3 + k];
          wc += 1;
        }
        // A needle lying inside a smooth face whose tiny tip (< 25% of longest edge) touches a crease: judge by its two long sides.
        if (wc === 3) {
          let shortIdx = -1;
          for (let i = 0; i < 3; i += 1) if (wLen[i] < 0.25 * maxLen) shortIdx = i;
          if (shortIdx >= 0 && wLen[(shortIdx + 1) % 3] >= 0.5 * maxLen && wLen[(shortIdx + 2) % 3] >= 0.5 * maxLen) {
            const a = wNbs[(shortIdx + 1) % 3] * 3, b = wNbs[(shortIdx + 2) % 3] * 3;
            const c = wNbs[shortIdx] * 3;
            const longAgree = normals[a] * normals[b] + normals[a + 1] * normals[b + 1] + normals[a + 2] * normals[b + 2] >= SLIVER_AGREE_COS;
            const tipDisagrees = normals[a] * normals[c] + normals[a + 1] * normals[c + 1] + normals[a + 2] * normals[c + 2] < SLIVER_AGREE_COS;
            if (longAgree && tipDisagrees) {
              wNbs[shortIdx] = wNbs[2];
              wLen[shortIdx] = wLen[2];
              wc = 2;
            }
          }
        }
        if (wc < 2) continue;
        let agree = true;
        for (let i = 0; i < wc && agree; i += 1) {
          const a = wNbs[i] * 3;
          for (let j = i + 1; j < wc; j += 1) {
            const b = wNbs[j] * 3;
            if (normals[a] * normals[b] + normals[a + 1] * normals[b + 1] + normals[a + 2] * normals[b + 2] < SLIVER_AGREE_COS) {
              agree = false;
              break;
            }
          }
        }
        if (!agree) continue;
        let mx = 0, my = 0, mz = 0;
        for (let i = 0; i < wc; i += 1) {
          const u = wNbs[i] * 3, w = wLen[i] || 1;
          mx += normals[u] * w;
          my += normals[u + 1] * w;
          mz += normals[u + 2] * w;
        }
        const ml = Math.hypot(mx, my, mz);
        if (!(ml > 0)) continue;
        mx /= ml;
        my /= ml;
        mz /= ml;
        const ownDot = normals[f * 3] * mx + normals[f * 3 + 1] * my + normals[f * 3 + 2] * mz;
        if (ownDot < SLIVER_DEVIATE_COS) {
          nextIdx[resolved] = f;
          nextNormals[resolved * 3] = mx;
          nextNormals[resolved * 3 + 1] = my;
          nextNormals[resolved * 3 + 2] = mz;
          resolved += 1;
        } else {
          nextFlat[flatCount++] = f;
        }
      }
      if (resolved === 0 && flatCount === 0) break;
      for (let i = 0; i < resolved; i += 1) {
        const f = nextIdx[i];
        normals[f * 3] = nextNormals[i * 3];
        normals[f * 3 + 1] = nextNormals[i * 3 + 1];
        normals[f * 3 + 2] = nextNormals[i * 3 + 2];
        trusted[f] = 1;
      }
      for (let i = 0; i < flatCount; i += 1) trusted[nextFlat[i]] = 1;
    }
  }
  faceNormalsCache.set(base.indices, { vertices: v, normals });
  return normals;
}

function edgeKey(a: number, b: number) {
  return a < b ? a * SHIFT + b : b * SHIFT + a;
}

/**
 * Edges (two point numbers, in either order) to whole numbers, in typed arrays with open
 * addressing. A Map keyed by `a * 2^26 + b` boxes every key beyond 31 bits; on a mesh of a million
 * triangles that cost seconds and most of the garbage collection.
 */
export class EdgeTable {
  private keysA: Int32Array;
  private keysB: Int32Array;
  private values: Int32Array;
  private mask: number;
  size = 0;

  constructor(expected = 16) {
    let capacity = 16;
    while (capacity < expected * 2) capacity *= 2;
    this.keysA = new Int32Array(capacity).fill(-1);
    this.keysB = new Int32Array(capacity);
    this.values = new Int32Array(capacity);
    this.mask = capacity - 1;
  }

  private slot(a: number, b: number) {
    let h = Math.imul(a, 0x9e3779b1) ^ Math.imul(b + 0x7f4a7c15, 0x85ebca77);
    h = (h ^ (h >>> 15)) & this.mask;
    while (this.keysA[h] !== -1 && (this.keysA[h] !== a || this.keysB[h] !== b)) h = (h + 1) & this.mask;
    return h;
  }

  /** The number for edge p-q, or `missing` when it has none. */
  get(p: number, q: number, missing = -1) {
    const h = p < q ? this.slot(p, q) : this.slot(q, p);
    return this.keysA[h] === -1 ? missing : this.values[h];
  }

  has(p: number, q: number) {
    return this.keysA[p < q ? this.slot(p, q) : this.slot(q, p)] !== -1;
  }

  set(p: number, q: number, value: number) {
    const a = p < q ? p : q;
    const b = p < q ? q : p;
    let h = this.slot(a, b);
    if (this.keysA[h] === -1) {
      if ((this.size + 1) * 2 > this.keysA.length) {
        this.grow();
        h = this.slot(a, b);
      }
      this.keysA[h] = a;
      this.keysB[h] = b;
      this.size += 1;
    }
    this.values[h] = value;
  }

  private grow() {
    const { keysA, keysB, values } = this;
    this.keysA = new Int32Array(keysA.length * 2).fill(-1);
    this.keysB = new Int32Array(keysA.length * 2);
    this.values = new Int32Array(keysA.length * 2);
    this.mask = keysA.length * 2 - 1;
    for (let i = 0; i < keysA.length; i += 1) {
      if (keysA[i] === -1) continue;
      const h = this.slot(keysA[i], keysB[i]);
      this.keysA[h] = keysA[i];
      this.keysB[h] = keysB[i];
      this.values[h] = values[i];
    }
  }
}

/**
 * Drop triangles that cannot be worked on before anything is computed: coordinates that are not
 * finite (they would spoil size, axis and bottom) and triangles without area (these not with `keepFlat`).
 */
function cleanSoup(soup: ArrayLike<number>, keepFlat = false) {
  const count = Math.floor(soup.length / 9);
  const keep = new Uint8Array(count);
  let invalid = 0;
  let degenerate = 0;
  for (let t = 0; t < count; t += 1) {
    const i = t * 9;
    let finite = true;
    for (let k = 0; k < 9; k += 1) if (!Number.isFinite(soup[i + k])) finite = false;
    if (!finite) {
      invalid += 1;
      continue;
    }
    const ux = soup[i + 3] - soup[i], uy = soup[i + 4] - soup[i + 1], uz = soup[i + 5] - soup[i + 2];
    const wx = soup[i + 6] - soup[i], wy = soup[i + 7] - soup[i + 1], wz = soup[i + 8] - soup[i + 2];
    const area = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
    if (!keepFlat && !(area >= SURFACE_MIN_AREA)) {
      degenerate += 1;
      continue;
    }
    keep[t] = 1;
  }
  const out = new Float64Array((count - invalid - degenerate) * 9);
  for (let t = 0, o = 0; t < count; t += 1) {
    if (!keep[t]) continue;
    for (let k = 0; k < 9; k += 1) out[o++] = soup[t * 9 + k];
  }
  return { soup: out, invalid, degenerate };
}

/**
 * How close two points of a body may lie before they count as one, mm. A mesh made from a curved sketch can hold rows of
 * points a few thousandths of a millimetre apart (a revolved vase's belly had 37,000 edges under 0.003 mm and half of its
 * triangles under 0.002 mm tall): triangles thinner than a hair whose normals point anywhere, so a pattern took the points
 * for sharp edges and left them where they were (a belly's ridges came out as short dashes, Discussion #1648). Nothing a
 * printer can show moves: the points go less than this to their neighbour.
 */
export const SURFACE_WELD_TOLERANCE = 0.02;
/** The tolerance never exceeds this share of the typical edge, so a finely meshed body is not merged into lumps. */
const SURFACE_WELD_EDGE_SHARE = 0.05;

/** The typical edge of a soup of triangles (nine numbers each): the median of a sample, 0 for no triangles. */
function typicalEdge(soup: Float64Array) {
  const count = soup.length / 9;
  const step = Math.max(1, Math.floor(count / 2000));
  const lengths: number[] = [];
  for (let t = 0; t < count; t += step) {
    const i = t * 9;
    for (let k = 0; k < 3; k += 1) {
      const a = i + k * 3, b = i + ((k + 1) % 3) * 3;
      lengths.push(Math.hypot(soup[a] - soup[b], soup[a + 1] - soup[b + 1], soup[a + 2] - soup[b + 2]));
    }
  }
  if (lengths.length === 0) return 0;
  lengths.sort((x, y) => x - y);
  return lengths[Math.floor(lengths.length / 2)];
}

/** The points at edges with more than two triangles, null when there are none. */
function crowdedPoints(indices: Uint32Array, vertexCount: number) {
  if (surfaceMeshReport(indices, vertexCount, false).nonManifoldEdges === 0) return null;
  const uses = new EdgeTable(indices.length);
  const crowded = new Uint8Array(vertexCount);
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      const count = uses.get(a, b, 0) + 1;
      uses.set(a, b, count);
      if (count > 2) crowded[a] = crowded[b] = 1;
    }
  }
  return crowded;
}

/**
 * Points closer than 1/10000 mm become one, and then points closer than the weld tolerance (SURFACE_WELD_TOLERANCE, or
 * a twentieth of the typical edge on a finely meshed body) are taken to the first of them; triangles that collapse to a
 * line on the way are dropped. A body without such points comes out as it went in, point for point. Where taking points
 * together would lay the mesh onto itself (an edge with more than two triangles), those points stay apart. `scale`: the
 * grid of the first step, per mm.
 */
function weld(soup: Float64Array, scale = 1e4) {
  // Numbered on the grid without a text per corner (373 ms to 51 ms for 300,000 triangles); the numbers are the same.
  const { ids: idx, first } = weldFlatScaled(soup, scale, Math.floor(soup.length / 9) * 3);
  const verts = new Float64Array(first.length * 3);
  for (let p = 0; p < first.length; p += 1) {
    const corner = first[p] * 3;
    verts[p * 3] = soup[corner];
    verts[p * 3 + 1] = soup[corner + 1];
    verts[p * 3 + 2] = soup[corner + 2];
  }
  // Points that lie within the tolerance of an earlier one go to it (the first of a cluster stays, so a cluster is never
  // wider than the tolerance); the others keep their place and number in order.
  const tolerance = Math.min(SURFACE_WELD_TOLERANCE, typicalEdge(soup) * SURFACE_WELD_EDGE_SHARE);
  const count = verts.length / 3;
  const merge = (apart: Uint8Array | null) => {
    const leader = new Uint32Array(count);
    const renumber = new Int32Array(count).fill(-1);
    let vertices = verts;
    let keptCount = 0;
    if (tolerance > 1e-6) {
      // The kept points lie in cells of the tolerance, found by the hash of their cell. The lists per cell are chains
      // through flat tables (`head` and `tail` per bucket, `next` per point) instead of a Map of small lists, which took
      // most of the time on a large body. A chain is walked from its oldest point on, as the list was, and holds the
      // points of every cell that lands in its bucket: `cellHash` tells them apart, as the Map's key did.
      let buckets = 16;
      while (buckets < count * 2) buckets <<= 1;
      const mask = buckets - 1;
      const head = new Int32Array(buckets).fill(-1);
      const tail = new Int32Array(buckets);
      const next = new Int32Array(count);
      const cellHash = new Uint32Array(count);
      const kept = new Float64Array(verts.length);
      const cell = (c: number) => Math.floor(c / tolerance);
      const hash = (a: number, b: number, c: number) => (((a * 73856093) ^ (b * 19349663) ^ (c * 83492791)) >>> 0);
      for (let p = 0; p < count; p += 1) {
        const x = verts[p * 3], y = verts[p * 3 + 1], z = verts[p * 3 + 2];
        const cx = cell(x), cy = cell(y), cz = cell(z);
        let found = -1;
        if (!apart?.[p]) search: for (let dx = -1; dx <= 1; dx += 1) {
          for (let dy = -1; dy <= 1; dy += 1) {
            for (let dz = -1; dz <= 1; dz += 1) {
              const h = hash(cx + dx, cy + dy, cz + dz);
              for (let q = head[h & mask]; q !== -1; q = next[q]) {
                if (cellHash[q] !== h) continue;
                if (Math.hypot(verts[q * 3] - x, verts[q * 3 + 1] - y, verts[q * 3 + 2] - z) < tolerance) {
                  found = q;
                  break search;
                }
              }
            }
          }
        }
        if (found >= 0) {
          leader[p] = found;
          continue;
        }
        leader[p] = p;
        renumber[p] = keptCount;
        kept[keptCount * 3] = x;
        kept[keptCount * 3 + 1] = y;
        kept[keptCount * 3 + 2] = z;
        keptCount += 1;
        if (apart?.[p]) continue;
        const h = hash(cx, cy, cz);
        const bucket = h & mask;
        cellHash[p] = h;
        next[p] = -1;
        if (head[bucket] === -1) head[bucket] = p;
        else next[tail[bucket]] = p;
        tail[bucket] = p;
      }
      // A copy of its own length: nothing of the longer list stays behind it.
      vertices = keptCount === count ? kept : kept.slice(0, keptCount * 3);
    } else {
      for (let p = 0; p < count; p += 1) {
        leader[p] = p;
        renumber[p] = p;
      }
      keptCount = count;
    }
    const out = new Uint32Array(idx.length);
    let used = 0;
    for (let t = 0; t < idx.length; t += 3) {
      const a = renumber[leader[idx[t]]], b = renumber[leader[idx[t + 1]]], c = renumber[leader[idx[t + 2]]];
      if (a !== b && b !== c && a !== c) {
        out[used] = a;
        out[used + 1] = b;
        out[used + 2] = c;
        used += 3;
      }
    }
    return { vertices, indices: used === out.length ? out : out.slice(0, used), dropped: soup.length / 9 - used / 3, leader, renumber, merged: keptCount < count };
  };
  let result = merge(null);
  // Every point of a cluster at such an edge is kept apart, and all is laid anew. Again for edges that only then show.
  let apart: Uint8Array | null = null;
  for (let round = 0; round < 4 && result.merged; round += 1) {
    const crowded = crowdedPoints(result.indices, result.vertices.length / 3);
    if (!crowded) break;
    const size = new Uint32Array(count);
    for (let p = 0; p < count; p += 1) size[result.leader[p]] += 1;
    let more = false;
    apart ??= new Uint8Array(count);
    for (let p = 0; p < count; p += 1) {
      const leader = result.leader[p];
      if (apart[p] || size[leader] < 2 || !crowded[result.renumber[leader]]) continue;
      apart[p] = 1;
      more = true;
    }
    if (!more) break;
    result = merge(apart);
  }
  return { vertices: result.vertices, indices: result.indices, dropped: result.dropped };
}

/**
 * Close T-joints: where an open point lies in the middle of an open edge (the neighbour is split
 * finer there), the triangle at that edge is split at those points, fanned from the opposite
 * corner, winding kept. Up to `passes` rounds for chains. A closed mesh costs one pass over its
 * edges. Returns the new indices and how many points were taken in.
 */
export function closeTJunctions(v: Float64Array, indices: Uint32Array, passes = 8) {
  let I = indices;
  let closed = 0;
  // Quick test: every edge exactly twice - nothing to do. Counted in a flat table; sorting the edges took longer.
  {
    const edges = new FlatEdgeTable(I.length);
    const uses = new Uint8Array(edges.capacity);
    let single = 0;
    let ok = true;
    count: for (let t = 0; t < I.length; t += 3) {
      for (let k = 0; k < 3; k += 1) {
        const slot = edges.slot(I[t + k], I[t + ((k + 1) % 3)]);
        const now = uses[slot] + 1;
        if (now > 2) {
          ok = false;
          break count;
        }
        uses[slot] = now;
        single += now === 1 ? 1 : -1;
      }
    }
    if (ok && single === 0) return { indices: I, closed };
  }
  const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      lo[k] = Math.min(lo[k], v[i + k]);
      hi[k] = Math.max(hi[k], v[i + k]);
    }
  }
  const diag = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
  // Distance from the edge: just above the welding grid (1e-4 mm), growing with the size.
  const tol = Math.max(1e-3, diag * 1e-6);
  for (let pass = 0; pass < passes; pass += 1) {
    const half = new Set<number>();
    for (let t = 0; t < I.length; t += 3) for (let k = 0; k < 3; k += 1) half.add(I[t + k] * SHIFT + I[t + ((k + 1) % 3)]);
    const open: number[] = [];
    const onRim = new Set<number>();
    for (let t = 0; t < I.length; t += 3) {
      for (let k = 0; k < 3; k += 1) {
        const a = I[t + k], b = I[t + ((k + 1) % 3)];
        if (half.has(b * SHIFT + a)) continue;
        open.push(t / 3, k);
        onRim.add(a);
        onRim.add(b);
      }
    }
    if (open.length === 0) break;
    // Open points into a grid (cell about the mean open edge), then for each open edge the cells of its box.
    let sum = 0;
    for (let e = 0; e < open.length; e += 2) {
      const t = open[e] * 3, k = open[e + 1];
      const a = I[t + k], b = I[t + ((k + 1) % 3)];
      sum += Math.hypot(v[b * 3] - v[a * 3], v[b * 3 + 1] - v[a * 3 + 1], v[b * 3 + 2] - v[a * 3 + 2]);
    }
    const cell = Math.max(sum / (open.length / 2), tol * 10);
    const grid = new Map<string, number[]>();
    const cellKey = (x: number, y: number, z: number) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
    onRim.forEach((p) => {
      const key = cellKey(v[p * 3], v[p * 3 + 1], v[p * 3 + 2]);
      const list = grid.get(key);
      if (list) list.push(p);
      else grid.set(key, [p]);
    });
    const splits = new Map<number, { k: number; pts: { t: number; p: number }[] }>();
    for (let e = 0; e < open.length; e += 2) {
      const f = open[e], k = open[e + 1];
      const a = I[f * 3 + k], b = I[f * 3 + ((k + 1) % 3)], c = I[f * 3 + ((k + 2) % 3)];
      const ax = v[a * 3], ay = v[a * 3 + 1], az = v[a * 3 + 2];
      const dx = v[b * 3] - ax, dy = v[b * 3 + 1] - ay, dz = v[b * 3 + 2] - az;
      const L2 = dx * dx + dy * dy + dz * dz;
      if (L2 === 0) continue;
      const c0 = [Math.floor((Math.min(ax, ax + dx) - tol) / cell), Math.floor((Math.min(ay, ay + dy) - tol) / cell), Math.floor((Math.min(az, az + dz) - tol) / cell)];
      const c1 = [Math.floor((Math.max(ax, ax + dx) + tol) / cell), Math.floor((Math.max(ay, ay + dy) + tol) / cell), Math.floor((Math.max(az, az + dz) + tol) / cell)];
      // A very long edge through many cells: then rather test all open points.
      const cells = (c1[0] - c0[0] + 1) * (c1[1] - c0[1] + 1) * (c1[2] - c0[2] + 1);
      const candidates: number[] = [];
      if (cells > onRim.size) onRim.forEach((p) => candidates.push(p));
      else {
        for (let x = c0[0]; x <= c1[0]; x += 1) for (let y = c0[1]; y <= c1[1]; y += 1) for (let z = c0[2]; z <= c1[2]; z += 1) {
          const list = grid.get(`${x},${y},${z}`);
          if (list) for (const p of list) candidates.push(p);
        }
      }
      const pts: { t: number; p: number }[] = [];
      const L = Math.sqrt(L2);
      for (const p of candidates) {
        if (p === a || p === b || p === c) continue;
        const px = v[p * 3] - ax, py = v[p * 3 + 1] - ay, pz = v[p * 3 + 2] - az;
        const t = (px * dx + py * dy + pz * dz) / L2;
        if (t * L <= tol || (1 - t) * L <= tol) continue;
        const qx = px - t * dx, qy = py - t * dy, qz = pz - t * dz;
        if (qx * qx + qy * qy + qz * qz > tol * tol) continue;
        pts.push({ t, p });
      }
      if (pts.length === 0 || splits.has(f)) continue;
      pts.sort((u, w) => u.t - w.t);
      splits.set(f, { k, pts });
    }
    if (splits.size === 0) break;
    const out: number[] = [];
    for (let f = 0; f < I.length / 3; f += 1) {
      const s = splits.get(f);
      if (!s) {
        out.push(I[f * 3], I[f * 3 + 1], I[f * 3 + 2]);
        continue;
      }
      const a = I[f * 3 + s.k], b = I[f * 3 + ((s.k + 1) % 3)], c = I[f * 3 + ((s.k + 2) % 3)];
      const chain = [a, ...s.pts.map((q) => q.p), b];
      for (let q = 0; q + 1 < chain.length; q += 1) out.push(chain[q], chain[q + 1], c);
      closed += s.pts.length;
    }
    I = Uint32Array.from(out);
  }
  return { indices: I, closed };
}

/** A triangle soup (nine numbers per triangle) cleaned, welded and measured. Throws when nothing usable is left. */
export function prepareSurfaceBase(soup: ArrayLike<number>): SurfaceBase {
  const cleaned = cleanSoup(soup);
  if (cleaned.soup.length === 0) throw new Error("The body has no usable triangles");
  const welded = weld(cleaned.soup);
  if (welded.indices.length === 0) throw new Error("The body has no usable triangles");
  const tj = closeTJunctions(welded.vertices, welded.indices);
  let v = welded.vertices;
  let I = tj.indices;
  let lost = cleaned.degenerate + welded.dropped;
  let tJoints = tj.closed;
  // Triangles without area belong to a closed mesh too, and points under 1/10000 mm apart can be two on purpose: after
  // two layers of texture leaving both out tore the body open (Discussion #2232). Then again with all of them, the flat
  // triangles folded into their neighbours - taken when that closes the body. Not for a body that came open: one triangle
  // left out leaves three faulty edges at most, so more of them were there before.
  const before = lost > 0 ? surfaceMeshReport(I, v.length / 3, false) : null;
  const faults = before ? before.openEdges + before.nonManifoldEdges : 0;
  if (before && faults > 0 && faults <= 3 * lost) {
    const all = cleanSoup(soup, true);
    const fine = weld(all.soup, 1e7);
    const closed = closeTJunctions(fine.vertices, dropFins(fixCaps(fine.vertices, fine.indices)));
    const after = surfaceMeshReport(closed.indices, fine.vertices.length / 3, false);
    if (closed.indices.length > 0 && after.openEdges === 0 && after.nonManifoldEdges <= before.nonManifoldEdges) {
      v = fine.vertices;
      I = closed.indices;
      lost = Math.max(0, all.soup.length / 9 - I.length / 3);
      tJoints = closed.closed;
    }
  }
  const min: [number, number, number] = [Infinity, Infinity, Infinity];
  const max: [number, number, number] = [-Infinity, -Infinity, -Infinity];
  for (let i = 0; i < v.length; i += 3) {
    for (let k = 0; k < 3; k += 1) {
      min[k] = Math.min(min[k], v[i + k]);
      max[k] = Math.max(max[k], v[i + k]);
    }
  }
  let area = 0;
  // faceCross written out: a list of three numbers per triangle was made and thrown away here.
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
    const ax = v[a], ay = v[a + 1], az = v[a + 2];
    const ux = v[b] - ax, uy = v[b + 1] - ay, uz = v[b + 2] - az;
    const wx = v[c] - ax, wy = v[c + 1] - ay, wz = v[c + 2] - az;
    area += Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx) / 2;
  }
  return {
    vertices: v,
    indices: I,
    min,
    max,
    size: [max[0] - min[0], max[1] - min[1], max[2] - min[2]],
    area,
    removed: { invalid: cleaned.invalid, degenerate: lost, tJoints },
  };
}

/** The base as a mesh whose triangles are their own parents. */
export function baseMesh(base: SurfaceBase): SurfaceMesh {
  return { vertices: base.vertices, indices: base.indices, parents: Uint32Array.from({ length: base.indices.length / 3 }, (_, i) => i) };
}

/**
 * Split every edge longer than `maxEdge` in its middle, until none is too long or the triangle
 * budget would be passed. Both triangles of an edge share the middle point. Edges at a point in
 * `smooth` (it surely stays smooth) are not split. With `flags`, only edges at flagged points are
 * split (refining where a pattern fades in, or at its flanks); new points are not flagged, so the
 * refining closes in on the place rather than spreading. With `edgeFilter`, only the edges it picks. With `only` (one per
 * triangle), only edges of the triangles it marks and of what they are split into: the others take in the points on the edges they share.
 */
export function subdivide(
  mesh: { vertices: Float64Array; indices: Uint32Array },
  maxEdge: number,
  maxTriangles: number,
  smoothPoints: Uint8Array | null = null,
  flags: Uint8Array | null = null,
  /** Only edges this says yes to are split (cracks: the band round the lines); it gets the points as they grow. */
  edgeFilter: ((vertices: ArrayLike<number>, a: number, b: number) => boolean) | null = null,
  only: Uint8Array | null = null,
) {
  const verts = Array.from(mesh.vertices);
  const flagList = flags ? Array.from(flags) : null;
  const smooth = smoothPoints ? Array.from(smoothPoints) : null;
  let tris = mesh.indices;
  let parents = Uint32Array.from({ length: tris.length / 3 }, (_, i) => i);
  const L2 = maxEdge * maxEdge;
  let limited = false;
  const long = (a: number, b: number) => {
    const dx = verts[a * 3] - verts[b * 3], dy = verts[a * 3 + 1] - verts[b * 3 + 1], dz = verts[a * 3 + 2] - verts[b * 3 + 2];
    const tooLong = dx * dx + dy * dy + dz * dz > L2;
    if (edgeFilter !== null) return tooLong && edgeFilter(verts, a, b);
    if (flagList !== null) return tooLong && (flagList[a] === 1 || flagList[b] === 1);
    // One end surely smooth (inner wall, bottom): the edge only lies in smooth faces and needs no grid there.
    // (Both ends only was not enough: an edge that is never split pulled its neighbour towards it forever.)
    if (smooth !== null && (smooth[a] === 1 || smooth[b] === 1)) return false;
    return tooLong;
  };
  for (let pass = 0; pass < 40; pass += 1) {
    const marks = new Uint8Array(tris.length / 3);
    let next = 0;
    // The edges too long of the triangles marked, for their neighbours that are not.
    const shared = only ? new EdgeTable(tris.length) : null;
    for (let t = 0, f = 0; shared && t < tris.length; t += 3, f += 1) {
      if (!only![parents[f]]) continue;
      for (let k = 0; k < 3; k += 1) {
        const a = tris[t + k], b = tris[t + ((k + 1) % 3)];
        if (long(a, b)) shared.set(a, b, 1);
      }
    }
    for (let t = 0, f = 0; t < tris.length; t += 3, f += 1) {
      const a = tris[t], b = tris[t + 1], c = tris[t + 2];
      const m = shared ? (shared.has(a, b) ? 1 : 0) | (shared.has(b, c) ? 2 : 0) | (shared.has(c, a) ? 4 : 0) : (long(a, b) ? 1 : 0) | (long(b, c) ? 2 : 0) | (long(c, a) ? 4 : 0);
      marks[f] = m;
      next += 1 + ((m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1));
    }
    if (next === tris.length / 3) break;
    if (next > maxTriangles) {
      limited = true;
      break;
    }
    const mids = new EdgeTable(next - tris.length / 3);
    const mid = (a: number, b: number) => {
      let id = mids.get(a, b);
      if (id < 0) {
        id = verts.length / 3;
        verts.push((verts[a * 3] + verts[b * 3]) / 2, (verts[a * 3 + 1] + verts[b * 3 + 1]) / 2, (verts[a * 3 + 2] + verts[b * 3 + 2]) / 2);
        if (flagList !== null) flagList.push(0);
        if (smooth !== null) smooth.push(0);
        mids.set(a, b, id);
      }
      return id;
    };
    const len2 = (a: number, b: number) => {
      const dx = verts[a * 3] - verts[b * 3], dy = verts[a * 3 + 1] - verts[b * 3 + 1], dz = verts[a * 3 + 2] - verts[b * 3 + 2];
      return dx * dx + dy * dy + dz * dz;
    };
    const out = new Uint32Array(next * 3);
    const outParents = new Uint32Array(next);
    let o = 0;
    let parent = 0;
    const put = (a: number, b: number, c: number) => {
      outParents[o / 3] = parent;
      out[o++] = a;
      out[o++] = b;
      out[o++] = c;
    };
    for (let t = 0, f = 0; t < tris.length; t += 3, f += 1) {
      parent = parents[f];
      let a = tris[t], b = tris[t + 1], c = tris[t + 2];
      let m = marks[f];
      const n = (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
      if (n === 0) {
        put(a, b, c);
        continue;
      }
      if (n === 3) {
        const ab = mid(a, b), bc = mid(b, c), ca = mid(c, a);
        put(a, ab, ca);
        put(ab, b, bc);
        put(ca, bc, c);
        put(ab, bc, ca);
        continue;
      }
      // Turn until the marks lie canonically: one edge a-b, two edges a-b and b-c.
      for (let r = 0; r < 3; r += 1) {
        if ((n === 1 && m === 1) || (n === 2 && m === 3)) break;
        [a, b, c] = [b, c, a];
        m = ((m >> 1) | ((m & 1) << 2)) & 7;
      }
      if (n === 1) {
        const ab = mid(a, b);
        put(a, ab, c);
        put(ab, b, c);
      } else {
        const ab = mid(a, b), bc = mid(b, c);
        put(ab, b, bc);
        if (len2(a, bc) < len2(ab, c)) {
          put(a, ab, bc);
          put(a, bc, c);
        } else {
          put(a, ab, c);
          put(ab, bc, c);
        }
      }
    }
    tris = out;
    parents = outParents;
  }
  return { vertices: Float64Array.from(verts), indices: tris, parents, limited };
}

/**
 * Cut the triangles marked in `sliced` along the levels `m * P + offset` of a field (one value
 * per point, `diff` its change from one point to another), so that every level becomes a line of
 * points in the mesh. Triangles not cut take in the points on the edges they share with cut ones
 * (fans), so the mesh stays closed. With `ydiff` (the field along the levels), two cut triangles
 * that meet over their longest edge and make a flat convex quad are cut as that quad: otherwise
 * its diagonal would cut every strip once more - but not over an edge `keepEdge` says must stay (a line cut before:
 * the quad's new triangles would reach across it). Parents point into `mesh.parents`. With `withField`, the field comes
 * back for every point too (a field that does not wrap round): a point on a level has that level. `at` is the field where
 * it bends between two points (p, q and the share from p to q): each cut is laid where it really has the level, not where
 * a straight line between the two values would have it.
 */
export function sliceByField(mesh: SurfaceMesh, field: Float64Array, diff: FieldDiff, P: number, offsets: number[], sliced: Uint8Array, ydiff: FieldDiff | null = null, withField = false, keepEdge: ((p: number, q: number) => boolean) | null = null, at: ((p: number, q: number, share: number) => number) | null = null): SurfaceMesh & { field?: Float64Array } {
  // The points, with room for those added.
  let verts = new Float64Array(mesh.vertices.length + 3072), used = mesh.vertices.length;
  verts.set(mesh.vertices);
  const addPoint = (x: number, y: number, z: number) => {
    if (used + 3 > verts.length) {
      const more = new Float64Array(verts.length * 2);
      more.set(verts);
      verts = more;
    }
    verts[used] = x;
    verts[used + 1] = y;
    verts[used + 2] = z;
    used += 3;
    return used / 3 - 1;
  };
  const fieldAll = withField ? Array.from(field) : null;
  const I = mesh.indices;
  const parents = mesh.parents;
  const T = I.length / 3;
  const len2 = (p: number, q: number) => {
    const dx = verts[p * 3] - verts[q * 3], dy = verts[p * 3 + 1] - verts[q * 3 + 1], dz = verts[p * 3 + 2] - verts[q * 3 + 2];
    return dx * dx + dy * dy + dz * dz;
  };
  const pairOf = new Int32Array(T).fill(-1);
  const quads: { ring: number[]; f: number; g: number }[] = [];
  if (ydiff) {
    const longestOf = (f: number) => {
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      const ab = len2(a, b), bc = len2(b, c), ca = len2(c, a);
      const [p, q, r] = ab >= bc && ab >= ca ? [a, b, c] : bc >= ca ? [b, c, a] : [c, a, b];
      return { key: edgeKey(p, q), p, q, r };
    };
    const byEdge = new Map<number, number[]>();
    for (let f = 0; f < T; f += 1) {
      if (!sliced[f]) continue;
      const { key } = longestOf(f);
      const list = byEdge.get(key);
      if (list) list.push(f);
      else byEdge.set(key, [f]);
    }
    byEdge.forEach((list) => {
      if (list.length !== 2) return;
      const [f, g] = list;
      if (pairOf[f] >= 0 || pairOf[g] >= 0) return;
      const F = longestOf(f), G = longestOf(g);
      if (keepEdge && keepEdge(F.p, F.q)) return;
      // The quad in the order of f: p, s (tip of g), q, r (tip of f); convex in (across, along)?
      const ring = [F.p, G.r, F.q, F.r];
      const xs = ring.map((i) => diff(F.p, i)), ys = ring.map((i) => ydiff(F.p, i));
      let sign = 0;
      let convex = true;
      for (let k = 0; k < 4 && convex; k += 1) {
        const a = k, b = (k + 1) % 4, c = (k + 2) % 4;
        const z = (xs[b] - xs[a]) * (ys[c] - ys[b]) - (ys[b] - ys[a]) * (xs[c] - xs[b]);
        if (Math.abs(z) < 1e-12) convex = false;
        else if (sign === 0) sign = Math.sign(z);
        else if (Math.sign(z) !== sign) convex = false;
      }
      if (!convex) return;
      // Nearly flat only (fold under 15 degrees): across a fold (where a handle starts) the sweep turned single triangles over.
      const n1 = faceCross(verts, I[f * 3], I[f * 3 + 1], I[f * 3 + 2]), n2 = faceCross(verts, I[g * 3], I[g * 3 + 1], I[g * 3 + 2]);
      const l1 = Math.hypot(...n1), l2 = Math.hypot(...n2);
      if (l1 === 0 || l2 === 0 || (n1[0] * n2[0] + n1[1] * n2[1] + n1[2] * n2[2]) / (l1 * l2) < 0.99985) return;
      pairOf[f] = g;
      pairOf[g] = f;
      quads.push({ ring, f, g });
    });
  }
  /** The share of the way from p to q at which the field really has `level`, closed in on from `t`. */
  const levelOnEdge = (p: number, q: number, level: number, t: number, x0: number, x1: number) => {
    let lo = 0, hi = 1, below = x0 - level, above = x1 - level;
    for (let k = 0; k < 8; k += 1) {
      const off = at!(p, q, t) - level;
      if (!Number.isFinite(off)) return NaN;
      if (Math.abs(off) < 1e-4) break;
      if (off > 0 === above > 0) [hi, above] = [t, off];
      else [lo, below] = [t, off];
      // Between the two nearest, kept off both: a sharp bend would otherwise close in from one side only.
      const next = lo + ((hi - lo) * below) / (below - above);
      t = Math.min(hi - 0.1 * (hi - lo), Math.max(lo + 0.1 * (hi - lo), next));
    }
    return t;
  };
  // Points on an edge (canonical p < q): the levels between its ends, as the share t from p to q. Both triangles of the edge get the same points.
  let cuts = 0;
  for (let f = 0; f < T; f += 1) cuts += sliced[f] ? 1 : 0;
  const edgePts = new EdgeTable(Math.max(16, 3 * cuts));
  const lists: { t: number; id: number }[][] = [];
  const eps = Math.min(SURFACE_MIN_EDGE, P / 4);
  const pointsOn = (p: number, q: number) => {
    const known = edgePts.get(p, q);
    if (known >= 0) return lists[known];
    const list: { t: number; id: number }[] = [];
    const d = diff(p, q);
    if (Math.abs(d) > eps) {
      const x0 = field[p], x1 = x0 + d;
      const lo = Math.min(x0, x1), hi = Math.max(x0, x1);
      for (let m = Math.floor(lo / P) - 1; m <= Math.ceil(hi / P) + 1; m += 1) {
        for (const o of offsets) {
          const g = m * P + o;
          // No point closer than eps (in the field) to an end: the end then counts as on the level - the same for every edge
          // at it, so the mesh stays closed, and no triangles without area are made that slicers tear open when they merge.
          if (g <= lo + eps || g >= hi - eps) continue;
          const t = (g - x0) / d;
          const id = addPoint(verts[p * 3] + t * (verts[q * 3] - verts[p * 3]), verts[p * 3 + 1] + t * (verts[q * 3 + 1] - verts[p * 3 + 1]), verts[p * 3 + 2] + t * (verts[q * 3 + 2] - verts[p * 3 + 2]));
          fieldAll?.push(g);
          list.push({ t, id });
        }
      }
      list.sort((u, w) => u.t - w.t);
      if (at && list.length) {
        const places = list.map((e) => levelOnEdge(p, q, x0 + e.t * d, e.t, x0, x1));
        const room = eps / Math.sqrt(len2(p, q));
        // In their order and clear of each other and the ends, or as they were.
        if (places.every((place, k) => place > (k ? places[k - 1] : 0) + room && place < 1 - room)) {
          list.forEach((e, k) => {
            for (let c = 0; c < 3; c += 1) verts[e.id * 3 + c] = verts[p * 3 + c] + places[k] * (verts[q * 3 + c] - verts[p * 3 + c]);
          });
        }
      }
    }
    edgePts.set(p, q, lists.length);
    lists.push(list);
    return list;
  };
  /** Points from p to q with their field value in the triangle (xp, xq: its values at the ends). */
  const pts = (p: number, xp: number, q: number, xq: number) => {
    const canon = p < q;
    const list = (canon ? pointsOn(p, q) : pointsOn(q, p)).map((e) => ({ id: e.id, x: canon ? xp + e.t * (xq - xp) : xq + e.t * (xp - xq) }));
    return canon ? list : list.reverse();
  };
  const active = new EdgeTable(Math.max(16, 3 * cuts));
  // The points of cut triangles: most edges asked for have none.
  const near = new Uint8Array(mesh.vertices.length / 3);
  for (let f = 0; f < T; f += 1) {
    if (!sliced[f]) continue;
    for (let k = 0; k < 3; k += 1) {
      active.set(I[f * 3 + k], I[f * 3 + ((k + 1) % 3)], 1);
      near[I[f * 3 + k]] = 1;
    }
  }
  const isActive = (p: number, q: number) => near[p] === 1 && near[q] === 1 && active.has(p, q);
  const out: number[] = [];
  const outParents: number[] = [];
  const emit = (p: number, q: number, r: number, nx: number, ny: number, nz: number, parent: number) => {
    const [x, y, z] = faceCross(verts, p, q, r);
    if (x * nx + y * ny + z * nz < 0) out.push(p, r, q);
    else out.push(p, q, r);
    outParents.push(parent);
  };
  const collinear = (a: number, b: number, c: number) => {
    const ux = verts[b * 3] - verts[a * 3], uy = verts[b * 3 + 1] - verts[a * 3 + 1], uz = verts[b * 3 + 2] - verts[a * 3 + 2];
    const wx = verts[c * 3] - verts[a * 3], wy = verts[c * 3 + 1] - verts[a * 3 + 1], wz = verts[c * 3 + 2] - verts[a * 3 + 2];
    const cross = Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx);
    return cross <= 1e-6 * Math.hypot(ux, uy, uz) * Math.hypot(wx, wy, wz);
  };
  /**
   * Sweep a convex polygon (corners `ring`, field values `xs` relative) into strips: two chains
   * monotone in the field from the lowest to the highest corner, forwards and backwards along the
   * rim, with the points on the edges; between two values a strip of two triangles is made.
   */
  const sweep = (ring: number[], xs: number[], nx: number, ny: number, nz: number, parent: number) => {
    const m = ring.length;
    let iLo = 0, iHi = 0;
    for (let k = 1; k < m; k += 1) {
      if (xs[k] < xs[iLo]) iLo = k;
      if (xs[k] > xs[iHi]) iHi = k;
    }
    if (iLo === iHi) {
      for (let k = 1; k < m - 1; k += 1) emit(ring[0], ring[k], ring[k + 1], nx, ny, nz, parent);
      return;
    }
    const chain = (dir: number) => {
      const list: { id: number; x: number }[] = [];
      let k = iLo;
      while (k !== iHi) {
        const nk = (k + dir + m) % m;
        list.push(...pts(ring[k], xs[k], ring[nk], xs[nk]));
        if (nk !== iHi) list.push({ id: ring[nk], x: xs[nk] });
        k = nk;
      }
      return list;
    };
    const chain1 = chain(1), chain2 = chain(-1);
    const start = ring[iLo];
    let l1 = start, l2 = start, i = 0, j = 0;
    // A chain that runs over several cuts of its first edge before the other has left the start: start and those
    // points lie on a line. They are gathered (`run`) and joined to the next point off the line as a fan. Only points of
    // that one chain: in a triangle squeezed to a line the other chain's lie on it too, and the fan left holes there.
    let run: number[] | null = null;
    let runOnFirst = false;
    while (i < chain1.length || j < chain2.length) {
      const first = j >= chain2.length || (i < chain1.length && chain1[i].x <= chain2[j].x);
      const pt = first ? chain1[i++] : chain2[j++];
      if (l1 !== l2) {
        if (run) {
          if (first === runOnFirst && collinear(run[0], run[run.length - 1], pt.id)) run.push(pt.id);
          else {
            for (let k = 0; k + 1 < run.length; k += 1) emit(run[k], run[k + 1], pt.id, nx, ny, nz, parent);
            run = null;
          }
        } else if ((first ? l2 : l1) === start && collinear(l1, l2, pt.id)) {
          run = [start, first ? l1 : l2, pt.id];
          runOnFirst = first;
        } else emit(l1, l2, pt.id, nx, ny, nz, parent);
      }
      if (first) l1 = pt.id;
      else l2 = pt.id;
    }
    if (run) for (let k = 0; k + 1 < run.length; k += 1) emit(run[k], run[k + 1], ring[iHi], nx, ny, nz, parent);
    else if (l1 !== l2) emit(l1, l2, ring[iHi], nx, ny, nz, parent);
  };
  for (const { ring, f, g } of quads) {
    const n1 = faceCross(verts, I[f * 3], I[f * 3 + 1], I[f * 3 + 2]), n2 = faceCross(verts, I[g * 3], I[g * 3 + 1], I[g * 3 + 2]);
    sweep(ring, ring.map((i) => diff(ring[0], i)), n1[0] + n2[0], n1[1] + n2[1], n1[2] + n2[2], parents[f]);
  }
  for (let f = 0; f < T; f += 1) {
    if (pairOf[f] >= 0) continue;
    const A = I[f * 3], B = I[f * 3 + 1], C = I[f * 3 + 2];
    const parent = parents[f];
    if (!sliced[f]) {
      // An uncut triangle next to cut ones: take in their points on the shared edges.
      const onAB = isActive(A, B) ? pts(A, 0, B, 0).map((e) => e.id) : [];
      const onBC = isActive(B, C) ? pts(B, 0, C, 0).map((e) => e.id) : [];
      const onCA = isActive(C, A) ? pts(C, 0, A, 0).map((e) => e.id) : [];
      const cuts = (onAB.length ? 1 : 0) + (onBC.length ? 1 : 0) + (onCA.length ? 1 : 0);
      if (cuts === 0) {
        out.push(A, B, C);
        outParents.push(parent);
        continue;
      }
      const ring = [A, ...onAB, B, ...onBC, C, ...onCA];
      if (cuts === 1) {
        // A fan from the corner opposite the edge with points: no triangle lies on a line.
        const apex = onAB.length ? 2 + onAB.length : onBC.length ? 0 : 1 + onAB.length;
        const m = ring.length;
        for (let k = 1; k < m - 1; k += 1) {
          out.push(ring[apex], ring[(apex + k) % m], ring[(apex + k + 1) % m]);
          outParents.push(parent);
        }
      } else {
        // Two or three edges with points: a point in the middle, fanned all round.
        const g = addPoint((verts[A * 3] + verts[B * 3] + verts[C * 3]) / 3, (verts[A * 3 + 1] + verts[B * 3 + 1] + verts[C * 3 + 1]) / 3, (verts[A * 3 + 2] + verts[B * 3 + 2] + verts[C * 3 + 2]) / 3);
        fieldAll?.push((field[A] + field[B] + field[C]) / 3);
        for (let k = 0; k < ring.length; k += 1) {
          out.push(g, ring[k], ring[(k + 1) % ring.length]);
          outParents.push(parent);
        }
      }
      continue;
    }
    const [nx, ny, nz] = faceCross(verts, A, B, C);
    sweep([A, B, C], [0, diff(A, B), diff(A, C)], nx, ny, nz, parent);
  }
  return { vertices: verts.slice(0, used), indices: new Uint32Array(out), parents: new Uint32Array(outParents), limited: false, ...(fieldAll ? { field: Float64Array.from(fieldAll) } : {}) };
}

/**
 * Delaunay flips among the triangles that `free` marks (by their parent) and that lie in one plane: the edge between two
 * of them becomes the other diagonal of their quad when the corners opposite it see it under more than 180 degrees
 * together. The mesh stays closed, the triangles keep their winding and each new triangle a parent of the two.
 */
export function flipPlanar(mesh: SurfaceMesh, free: Uint8Array, rounds = 12): SurfaceMesh {
  const v = mesh.vertices;
  const I = Uint32Array.from(mesh.indices);
  const parents = Uint32Array.from(mesh.parents);
  const T = I.length / 3;
  const angle = (o: number, a: number, b: number) => {
    const ux = v[a * 3] - v[o * 3], uy = v[a * 3 + 1] - v[o * 3 + 1], uz = v[a * 3 + 2] - v[o * 3 + 2];
    const wx = v[b * 3] - v[o * 3], wy = v[b * 3 + 1] - v[o * 3 + 1], wz = v[b * 3 + 2] - v[o * 3 + 2];
    return Math.atan2(Math.hypot(uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx), ux * wx + uy * wy + uz * wz);
  };
  for (let round = 0; round < rounds; round += 1) {
    // Edges between exactly two free triangles: the first one's side, then -2 once the second has come.
    const seen = new EdgeTable(T * 2);
    const pairs: number[] = [];
    for (let f = 0; f < T; f += 1) {
      if (!free[parents[f]]) continue;
      for (let k = 0; k < 3; k += 1) {
        const a = I[f * 3 + k], b = I[f * 3 + ((k + 1) % 3)];
        const known = seen.get(a, b, -1);
        if (known === -1) seen.set(a, b, f * 3 + k);
        else if (known >= 0) {
          pairs.push(known, f * 3 + k);
          seen.set(a, b, -2);
        } else seen.set(a, b, -3);
      }
    }
    const flipped = new Uint8Array(T);
    let count = 0;
    for (let k = 0; k < pairs.length; k += 2) {
      const f = Math.floor(pairs[k] / 3), kf = pairs[k] % 3, g = Math.floor(pairs[k + 1] / 3), kg = pairs[k + 1] % 3;
      if (flipped[f] || flipped[g]) continue;
      const p = I[f * 3 + kf], q = I[f * 3 + ((kf + 1) % 3)], r = I[f * 3 + ((kf + 2) % 3)];
      // A third triangle took the edge since (-3), or the two are wound against each other.
      if (seen.get(p, q, -1) !== -2 || I[g * 3 + kg] !== q || I[g * 3 + ((kg + 1) % 3)] !== p) continue;
      const s = I[g * 3 + ((kg + 2) % 3)];
      const nf = faceCross(v, p, q, r), ng = faceCross(v, q, p, s);
      const lf = Math.hypot(...nf), lg = Math.hypot(...ng);
      if (lf === 0 || lg === 0 || (nf[0] * ng[0] + nf[1] * ng[1] + nf[2] * ng[2]) / (lf * lg) < 1 - 1e-10) continue;
      if (angle(r, p, q) + angle(s, q, p) <= Math.PI + 1e-9) continue;
      // The new diagonal r-s must cross p-q: p and q on either side of it.
      const sp = faceCross(v, r, s, p), sq = faceCross(v, r, s, q);
      const dp = sp[0] * nf[0] + sp[1] * nf[1] + sp[2] * nf[2], dq = sq[0] * nf[0] + sq[1] * nf[1] + sq[2] * nf[2];
      if (!(dp * dq < 0) || Math.abs(dp) < 1e-12 * lf * lf || Math.abs(dq) < 1e-12 * lf * lf) continue;
      I.set([p, s, r], f * 3);
      I.set([s, q, r], g * 3);
      flipped[f] = 1;
      flipped[g] = 1;
      count += 1;
    }
    if (!count) break;
  }
  return { vertices: v, indices: I, parents, limited: mesh.limited };
}

/**
 * Whether any triangle `free` marks is a needle: longer than `ratio` times its height over the longest edge (a round top
 * that CAD gives in long strips across). Others need no refining in their plane (see refinePlanar): its rim's points
 * would only turn the side faces next to it into fans.
 */
export function hasNeedles(mesh: SurfaceMesh, free: Uint8Array, ratio = 8) {
  const v = mesh.vertices, I = mesh.indices;
  for (let f = 0; f < I.length / 3; f += 1) {
    if (!free[mesh.parents[f]]) continue;
    const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
    const area2 = Math.hypot(...faceCross(v, a, b, c));
    let longest = 0;
    for (const [p, q] of [[a, b], [b, c], [c, a]]) longest = Math.max(longest, Math.hypot(v[p * 3] - v[q * 3], v[p * 3 + 1] - v[q * 3 + 1], v[p * 3 + 2] - v[q * 3 + 2]));
    if (area2 > 0 && longest * longest > ratio * area2) return true;
  }
  return false;
}

/**
 * Refine the triangles that `free` marks (by their parent), each lying in a plane like a round top, to edges of at most
 * `maxEdge`: halving and flipping (see flipPlanar) by turns. Halving alone keeps a triangle's shape - a round top that
 * CAD gives in long strips across came out in thousands of slivers per strip, and a pattern frayed along them.
 */
export function refinePlanar(mesh: SurfaceMesh, free: Uint8Array, maxEdge: number, maxTriangles: number): SurfaceMesh {
  let cur = flipPlanar(mesh, free);
  // The planes of the free triangles: only edges lying in one of them are split.
  const planes: number[][] = [];
  let longest = 0;
  for (let f = 0; f < cur.indices.length / 3; f += 1) {
    if (!free[cur.parents[f]]) continue;
    const [a, b, c] = [cur.indices[f * 3], cur.indices[f * 3 + 1], cur.indices[f * 3 + 2]];
    const n = faceCross(cur.vertices, a, b, c);
    const l = Math.hypot(...n);
    if (l === 0) continue;
    const plane = [n[0] / l, n[1] / l, n[2] / l, (n[0] * cur.vertices[a * 3] + n[1] * cur.vertices[a * 3 + 1] + n[2] * cur.vertices[a * 3 + 2]) / l];
    if (!planes.some((o) => o[0] * plane[0] + o[1] * plane[1] + o[2] * plane[2] > 1 - 1e-9 && Math.abs(o[3] - plane[3]) < 1e-6)) planes.push(plane);
    for (const [p, q] of [[a, b], [b, c], [c, a]]) {
      longest = Math.max(longest, Math.hypot(cur.vertices[p * 3] - cur.vertices[q * 3], cur.vertices[p * 3 + 1] - cur.vertices[q * 3 + 1], cur.vertices[p * 3 + 2] - cur.vertices[q * 3 + 2]));
    }
  }
  const height = (plane: number[], verts: ArrayLike<number>, i: number) => plane[0] * verts[i * 3] + plane[1] * verts[i * 3 + 1] + plane[2] * verts[i * 3 + 2] - plane[3];
  const inPlane = (verts: ArrayLike<number>, a: number, b: number) => planes.some((plane) => Math.abs(height(plane, verts, a)) < 1e-6 && Math.abs(height(plane, verts, b)) < 1e-6);
  let edge = longest;
  while (edge > maxEdge && !cur.limited) {
    edge = Math.max(maxEdge, edge / 2);
    const split = subdivide(cur, edge, maxTriangles, null, null, inPlane);
    const before = cur;
    cur = flipPlanar({ vertices: split.vertices, indices: split.indices, parents: Uint32Array.from(split.parents, (f) => before.parents[f]), limited: Boolean(before.limited || split.limited) }, free);
  }
  return cur;
}

/**
 * Point normals weighted by area and, per point, whether a face at it bends away by more than
 * half of `edgeAngle` (a sharp edge), how far the steepest face at it points down and up (so a
 * point on the rim of the bottom counts as bottom and stays on the bed).
 *
 * Given the body the mesh was refined from (`base`, and `parents` per triangle), the normals, the
 * sharp edges and which way the faces point are all judged by the body's own faces: a thin refined
 * triangle across a gentle edge of a cylinder's mantle (5.6 degrees with 64 sides) leant up to 22
 * degrees out of it, one even pointed 67 degrees down, and a point a cut left a hair's breadth from
 * another had only slivers round it and its normal turned inwards - the bumps there were left out as
 * if they sat on a sharp edge, at the bottom or on an inner wall (issue #1030).
 */
export function normalsAndCreases(v: Float64Array, I: Uint32Array, edgeAngle: number, base?: { vertices: Float64Array; indices: Uint32Array }, parents?: Uint32Array) {
  const n = v.length / 3;
  // The faces the sharp edges are judged by, and the normal at each point they are measured against.
  const cf = new Float64Array(I.length);
  const cn = new Float64Array(n * 3);
  if (base && parents) {
    const own = surfaceFaceNormals(base);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const vx = v[c] - v[a], vy = v[c + 1] - v[a + 1], vz = v[c + 2] - v[a + 2];
      const area = Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx);
      const p = parents[t / 3] * 3;
      const cx = own[p] * area, cy = own[p + 1] * area, cz = own[p + 2] * area;
      cf[t] = cx;
      cf[t + 1] = cy;
      cf[t + 2] = cz;
      cn[a] += cx; cn[a + 1] += cy; cn[a + 2] += cz;
      cn[b] += cx; cn[b + 1] += cy; cn[b + 2] += cz;
      cn[c] += cx; cn[c + 1] += cy; cn[c + 2] += cz;
    }
  } else {
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = v[b] - v[a], uy = v[b + 1] - v[a + 1], uz = v[b + 2] - v[a + 2];
      const vx = v[c] - v[a], vy = v[c + 1] - v[a + 1], vz = v[c + 2] - v[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
      cf[t] = x;
      cf[t + 1] = y;
      cf[t + 2] = z;
      cn[a] += x; cn[a + 1] += y; cn[a + 2] += z;
      cn[b] += x; cn[b + 1] += y; cn[b + 2] += z;
      cn[c] += x; cn[c + 1] += y; cn[c + 2] += z;
    }
  }
  for (let i = 0; i < n * 3; i += 3) {
    const l = Math.hypot(cn[i], cn[i + 1], cn[i + 2]) || 1;
    cn[i] /= l;
    cn[i + 1] /= l;
    cn[i + 2] /= l;
  }
  const minDot = new Float64Array(n).fill(1);
  const down = new Float64Array(n).fill(-1);
  const up = new Float64Array(n).fill(-1);
  for (let t = 0; t < I.length; t += 3) {
    const lc = Math.hypot(cf[t], cf[t + 1], cf[t + 2]);
    if (lc === 0) continue;
    const fz = cf[t + 2] / lc;
    for (let k = 0; k < 3; k += 1) {
      const id = I[t + k];
      const d = (cf[t] * cn[id * 3] + cf[t + 1] * cn[id * 3 + 1] + cf[t + 2] * cn[id * 3 + 2]) / lc;
      if (d < minDot[id]) minDot[id] = d;
      if (-fz > down[id]) down[id] = -fz;
      if (fz > up[id]) up[id] = fz;
    }
  }
  // An edge that bends by w moves away from the averaged normal by w/2.
  const limit = Math.cos(((edgeAngle / 2) * Math.PI) / 180);
  const crease = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) crease[i] = minDot[i] < limit ? 1 : 0;
  return { normals: cn, crease, down, up };
}

/**
 * Of the points `crease` marks those that lie on an edge over which the body really bends by more than `edgeAngle`. Against
 * the mean normal of a point (see normalsAndCreases) a bend of 20 degrees counted as sharp where nearly all of the area
 * round it lay on one side, and so did the tip of a blunt cone: the pattern had a hole at each.
 */
export function sharpCreases(crease: Uint8Array, I: Uint32Array, parents: Uint32Array, base: { vertices: Float64Array; indices: Uint32Array }, edgeAngle: number) {
  const own = surfaceFaceNormals(base), B = base.indices;
  const limit = Math.cos((edgeAngle * Math.PI) / 180) - 1e-9;
  /** Whether two of the body's faces share an edge and bend sharply over it. */
  const bends = (f: number, g: number) => {
    if (own[f * 3] * own[g * 3] + own[f * 3 + 1] * own[g * 3 + 1] + own[f * 3 + 2] * own[g * 3 + 2] >= limit) return false;
    let shared = 0;
    for (let k = 0; k < 9; k += 1) if (B[f * 3 + (k % 3)] === B[g * 3 + Math.floor(k / 3)]) shared += 1;
    return shared > 1;
  };
  const faces = new Map<number, number[]>();
  const sharp = new Uint8Array(crease.length);
  for (let k = 0; k < I.length; k += 1) {
    const i = I[k];
    if (!crease[i] || sharp[i]) continue;
    const f = parents[Math.floor(k / 3)];
    const known = faces.get(i);
    if (!known) faces.set(i, [f]);
    else if (!known.includes(f)) {
      if (known.some((g) => bends(f, g))) sharp[i] = 1;
      known.push(f);
    }
  }
  return sharp;
}

export type Adjacency = { start: Uint32Array; nb: Uint32Array };

/** Neighbours of every point (compressed rows); edges listed twice do no harm to the path search. */
export function adjacency(n: number, I: Uint32Array): Adjacency {
  const start = new Uint32Array(n + 1);
  for (let t = 0; t < I.length; t += 1) start[I[t] + 1] += 2;
  for (let i = 0; i < n; i += 1) start[i + 1] += start[i];
  const fill = start.slice(0, n);
  const nb = new Uint32Array(start[n]);
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    nb[fill[a]++] = b;
    nb[fill[a]++] = c;
    nb[fill[b]++] = a;
    nb[fill[b]++] = c;
    nb[fill[c]++] = a;
    nb[fill[c]++] = b;
  }
  return { start, nb };
}

function smoothstep(edge0: number, edge1: number, x: number) {
  if (edge1 <= edge0) return x < edge0 ? 0 : 1;
  const t = Math.min(1, Math.max(0, (x - edge0) / (edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

/** Distance from point p to the segment a-b (a point when a = b). */
function segmentDistance(v: ArrayLike<number>, p: number, a: number, b: number) {
  return segmentDistanceAt(v, v[p * 3], v[p * 3 + 1], v[p * 3 + 2], a, b);
}

/** The same from a place. */
function segmentDistanceAt(v: ArrayLike<number>, x: number, y: number, z: number, a: number, b: number) {
  const px = x - v[a * 3], py = y - v[a * 3 + 1], pz = z - v[a * 3 + 2];
  const dx = v[b * 3] - v[a * 3], dy = v[b * 3 + 1] - v[a * 3 + 1], dz = v[b * 3 + 2] - v[a * 3 + 2];
  const l2 = dx * dx + dy * dy + dz * dz;
  const t = l2 > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / l2)) : 0;
  return Math.hypot(px - t * dx, py - t * dy, pz - t * dz);
}

/**
 * The border of the part that stays smooth (`w0` = 0) as segments between point numbers: the mesh edges between two
 * smooth corners of a triangle whose third corner is not smooth, and single smooth corners (a = b).
 */
export function freeBorder(indices: Uint32Array, w0: Uint8Array) {
  const segA: number[] = [], segB: number[] = [];
  const known = new Map<number, number>();
  const segment = (a: number, b: number) => {
    const p = Math.min(a, b), q = Math.max(a, b);
    const key = p * 67108864 + q;
    if (!known.has(key)) {
      known.set(key, segA.length);
      segA.push(p);
      segB.push(q);
    }
  };
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    const fa = w0[a] === 0, fb = w0[b] === 0, fc = w0[c] === 0;
    const count = Number(fa) + Number(fb) + Number(fc);
    if (count === 2) {
      if (!fa) segment(b, c);
      else if (!fb) segment(c, a);
      else segment(a, b);
    } else if (count === 1) {
      const p = fa ? a : fb ? b : c;
      segment(p, p);
    }
  }
  return { segA, segB };
}

/** From how many cells of its box per cell of its length a segment is walked along instead (see nearBorder): a piece takes at most 4 x 4 x 4. */
const NEAR_BORDER_WALK = 64;

/**
 * Whether a place lies within `reach` of the border (see freeBorder): segments sorted into a grid of that size, so a
 * question looks at a few of them only.
 */
export function nearBorder(v: ArrayLike<number>, border: { segA: number[]; segB: number[] }, reach: number) {
  const size = Math.max(reach, 1e-3);
  const grid = new Map<string, number[]>();
  const { segA, segB } = border;
  for (let k = 0; k < segA.length; k += 1) {
    const a = segA[k] * 3, b = segB[k] * 3;
    const lo = [0, 1, 2].map((c) => Math.floor((Math.min(v[a + c], v[b + c]) - reach) / size));
    const hi = [0, 1, 2].map((c) => Math.floor((Math.max(v[a + c], v[b + c]) + reach) / size));
    // A slanted segment much longer than the reach: nearly all the cells of its box lie farther from it than the reach,
    // and no place in them can be near it. On a large body (edges of some mm at a reach of 0.075 mm) those boxes summed
    // to more cells than a Map can hold (RangeError), after seconds of filling it. So the segment is walked in pieces
    // one cell long, and only the cells round each piece (within the box) take it. The slack is far above what rounding
    // can move a place by, so every place the answer below can be true for still finds the segment.
    const steps = Math.max(1, hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]);
    if ((hi[0] - lo[0] + 1) * (hi[1] - lo[1] + 1) * (hi[2] - lo[2] + 1) > NEAR_BORDER_WALK * steps) {
      const slack = reach + 1e-6 * size + 1e-9 * Math.max(Math.abs(v[a]), Math.abs(v[a + 1]), Math.abs(v[a + 2]), Math.abs(v[b]), Math.abs(v[b + 1]), Math.abs(v[b + 2]));
      const from = [0, 0, 0], to = [0, 0, 0];
      for (let i = 0; i < steps; i += 1) {
        for (let c = 0; c < 3; c += 1) {
          const p = v[a + c] + ((v[b + c] - v[a + c]) * i) / steps, q = v[a + c] + ((v[b + c] - v[a + c]) * (i + 1)) / steps;
          from[c] = Math.max(lo[c], Math.floor((Math.min(p, q) - slack) / size));
          to[c] = Math.min(hi[c], Math.floor((Math.max(p, q) + slack) / size));
        }
        for (let x = from[0]; x <= to[0]; x += 1) {
          for (let y = from[1]; y <= to[1]; y += 1) {
            for (let z = from[2]; z <= to[2]; z += 1) {
              const key = `${x},${y},${z}`;
              const list = grid.get(key);
              // Pieces next to each other share cells: the segment goes in once.
              if (!list) grid.set(key, [k]);
              else if (list[list.length - 1] !== k) list.push(k);
            }
          }
        }
      }
      continue;
    }
    for (let x = lo[0]; x <= hi[0]; x += 1) {
      for (let y = lo[1]; y <= hi[1]; y += 1) {
        for (let z = lo[2]; z <= hi[2]; z += 1) {
          const key = `${x},${y},${z}`;
          const list = grid.get(key);
          if (list) list.push(k);
          else grid.set(key, [k]);
        }
      }
    }
  }
  return (p: ArrayLike<number>) => {
    const list = grid.get(`${Math.floor(p[0] / size)},${Math.floor(p[1] / size)},${Math.floor(p[2] / size)}`);
    if (!list) return false;
    for (const k of list) {
      const a = segA[k] * 3, b = segB[k] * 3;
      const px = p[0] - v[a], py = p[1] - v[a + 1], pz = p[2] - v[a + 2];
      const dx = v[b] - v[a], dy = v[b + 1] - v[a + 1], dz = v[b + 2] - v[a + 2];
      const l2 = dx * dx + dy * dy + dz * dz;
      const t = l2 > 0 ? Math.min(1, Math.max(0, (px * dx + py * dy + pz * dz) / l2)) : 0;
      if (Math.hypot(px - t * dx, py - t * dy, pz - t * dz) < reach) return true;
    }
    return false;
  };
}

/**
 * Distance per point to the border of the part that stays smooth (`w0` = 0), up to `limit` (Infinity beyond, 0 on the
 * smooth part). The border is made of the mesh edges between two smooth corners of a triangle whose third corner is not
 * smooth (and of single smooth corners). Spread like Dijkstra over the edges, but each point measures straight to the
 * nearest border segment it was reached from, or to one next to it: summed along the edges, the distance zigzagged on
 * long slanted triangles (grooves on a box's face), and the pattern faded out in teeth along the edge.
 */
export function freeDistance(v: ArrayLike<number>, indices: Uint32Array, adj: Adjacency, w0: Uint8Array, limit: number) {
  return nearestFree(v, indices, adj, w0, limit).dist;
}

/**
 * As `freeDistance`, with the border segment each point measures to: `src`, its number (-1: none). `toBorder`: how far a
 * place is from such a segment and the ones next to it along the border. `along`: how far it is from the border when it is
 * followed from such a segment on for as long as it comes nearer. With `follow` the points' distances are found that way
 * too: on long slanted strips the next segment but one could be the nearest, and a line cut at a distance came out wavy.
 */
function nearestFree(v: ArrayLike<number>, indices: Uint32Array, adj: Adjacency, w0: Uint8Array, limit: number, follow = false) {
  const n = w0.length;
  const dist = new Float64Array(n).fill(Infinity);
  const { segA, segB } = freeBorder(indices, w0);
  // The segments at each smooth point (compressed rows).
  const start = new Uint32Array(n + 1);
  for (let k = 0; k < segA.length; k += 1) {
    start[segA[k] + 1] += 1;
    if (segB[k] !== segA[k]) start[segB[k] + 1] += 1;
  }
  for (let i = 0; i < n; i += 1) start[i + 1] += start[i];
  const fill = start.slice(0, n);
  const at = new Uint32Array(start[n]);
  for (let k = 0; k < segA.length; k += 1) {
    at[fill[segA[k]]++] = k;
    if (segB[k] !== segA[k]) at[fill[segB[k]]++] = k;
  }
  const along = (x: number, y: number, z: number, sg: number) => {
    let segment = sg, distance = segmentDistanceAt(v, x, y, z, segA[sg], segB[sg]);
    for (let from = -1; from !== segment;) {
      from = segment;
      for (const end of [segA[from], segB[from]]) {
        for (let k = start[end]; k < start[end + 1]; k += 1) {
          const d = segmentDistanceAt(v, x, y, z, segA[at[k]], segB[at[k]]);
          if (d < distance - 1e-12) {
            distance = d;
            segment = at[k];
          }
        }
      }
    }
    return { distance, segment };
  };
  const src = new Int32Array(n).fill(-1);
  const heapKey: number[] = [];
  const heapVal: number[] = [];
  const push = (k: number, val: number) => {
    let i = heapKey.length;
    heapKey.push(k);
    heapVal.push(val);
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heapKey[p] <= k) break;
      heapKey[i] = heapKey[p];
      heapVal[i] = heapVal[p];
      i = p;
    }
    heapKey[i] = k;
    heapVal[i] = val;
  };
  const pop = () => {
    const topVal = heapVal[0];
    const lastK = heapKey.pop()!;
    const lastV = heapVal.pop()!;
    if (heapKey.length) {
      let i = 0;
      const len = heapKey.length;
      for (;;) {
        const l = 2 * i + 1;
        if (l >= len) break;
        const r = l + 1;
        const c = r < len && heapKey[r] < heapKey[l] ? r : l;
        if (heapKey[c] >= lastK) break;
        heapKey[i] = heapKey[c];
        heapVal[i] = heapVal[c];
        i = c;
      }
      heapKey[i] = lastK;
      heapVal[i] = lastV;
    }
    return topVal;
  };
  for (let i = 0; i < n; i += 1) {
    if (w0[i] !== 0) continue;
    dist[i] = 0;
    if (start[i + 1] > start[i]) {
      src[i] = at[start[i]];
      push(0, i);
    }
  }
  while (heapKey.length) {
    const d0 = heapKey[0];
    const i = pop();
    if (d0 > dist[i]) continue;
    const s0 = src[i];
    for (let e = adj.start[i]; e < adj.start[i + 1]; e += 1) {
      const j = adj.nb[e];
      if (w0[j] === 0) continue;
      let best = dist[j], bestSeg = -1;
      if (follow) {
        const near = along(v[j * 3], v[j * 3 + 1], v[j * 3 + 2], s0);
        if (near.distance < limit && near.distance < best - 1e-12) {
          dist[j] = near.distance;
          src[j] = near.segment;
          push(near.distance, j);
        }
        continue;
      }
      // The segments at both ends of the source segment: past its end the next one along the border is nearer.
      for (const end of [segA[s0], segB[s0]]) {
        for (let k = start[end]; k < start[end + 1]; k += 1) {
          const sg = at[k];
          const d = segmentDistance(v, j, segA[sg], segB[sg]);
          if (d < best) {
            best = d;
            bestSeg = sg;
          }
        }
      }
      if (bestSeg >= 0 && best < limit) {
        dist[j] = best;
        src[j] = bestSeg;
        push(best, j);
      }
    }
  }
  const toBorder = (x: number, y: number, z: number, sg: number) => {
    let best = Infinity;
    for (const end of [segA[sg], segB[sg]]) for (let k = start[end]; k < start[end + 1]; k += 1) best = Math.min(best, segmentDistanceAt(v, x, y, z, segA[at[k]], segB[at[k]]));
    return best;
  };
  return { dist, src, toBorder, along };
}

/**
 * Weight per point from the distance to the part that stays smooth (`w0` = 0, see freeDistance): smooth up to `margin`,
 * then fading in over `fade` mm. The distance comes back too, known `beyond` mm past the fade (for cutting along it);
 * `follow`: as for nearestFree.
 */
export function fadeWeights(v: Float64Array, indices: Uint32Array, adj: Adjacency, w0: Uint8Array, fade: number, margin = 0, beyond = 0, follow = false) {
  const n = w0.length;
  const w = new Float32Array(n);
  const reach = fade + margin;
  if (reach <= 0) {
    for (let i = 0; i < n; i += 1) w[i] = w0[i];
    return { weights: w, distance: null, nearest: null };
  }
  const nearest = nearestFree(v, indices, adj, w0, reach + beyond, follow);
  const { dist } = nearest;
  for (let i = 0; i < n; i += 1) w[i] = w0[i] === 0 || dist[i] <= margin ? 0 : dist[i] >= reach ? 1 : smoothstep(margin, reach, dist[i]);
  return { weights: w, distance: dist, nearest };
}

/** The rank of a point that stays where it is (see collapseShortEdges). */
export const RANK_FIXED = 1e9;

/** A triangle lower than this over its longest edge, mm, has no direction to go by: rounding sets it (see flipSmoother). */
const FACES_NOWHERE = 1e-3;

/**
 * Turn edges over - the one between two triangles to the other way across the four points they have - wherever that makes the
 * surface bend less in all (each edge's length times its angle): cutting leaves triangles lying across a slope instead of
 * along it, and they show as splinters in a smooth swell. `flat` are the same points before they were moved: an edge is turned
 * only where the two triangles lie as good as in one plane there (`bend`: the least cosine between them) and the two new
 * ones do not fold over, and never into a thinner triangle than there was. A sharp line of points stays one.
 */
export function flipSmoother(flat: ArrayLike<number>, vertices: ArrayLike<number>, indices: Uint32Array, bend = 0.97) {
  const I = Uint32Array.from(indices);
  const T = I.length / 3;
  // Per corner k of a triangle the corner across its edge (k, k + 1), -1 where that is not one triangle's.
  const twin = new Int32Array(I.length).fill(-1);
  const open = new EdgeTable(Math.max(16, I.length >> 1));
  for (let h = 0; h < I.length; h += 1) {
    const a = I[h], b = I[h - (h % 3) + ((h + 1) % 3)];
    const other = open.get(a, b);
    if (other === -1) open.set(a, b, h);
    else if (other >= 0) {
      if (twin[other] >= 0 || I[other] !== b) {
        if (twin[other] >= 0) twin[twin[other]] = -1;
        twin[other] = -1;
        open.set(a, b, -2);
      } else {
        twin[h] = other;
        twin[other] = h;
      }
    }
  }
  const next = (h: number) => (h % 3 === 2 ? h - 2 : h + 1);
  // Unit normals and, fourth, twice the area: per triangle, and six places for those asked about.
  const N = new Float64Array(4 * T);
  const M = new Float64Array(24);
  const normal = (at: ArrayLike<number>, a: number, b: number, c: number, to: Float64Array, slot: number) => {
    const ax = at[a * 3], ay = at[a * 3 + 1], az = at[a * 3 + 2];
    const ux = at[b * 3] - ax, uy = at[b * 3 + 1] - ay, uz = at[b * 3 + 2] - az, wx = at[c * 3] - ax, wy = at[c * 3 + 1] - ay, wz = at[c * 3 + 2] - az;
    const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
    const l = Math.sqrt(x * x + y * y + z * z);
    to[slot * 4] = l ? x / l : 0;
    to[slot * 4 + 1] = l ? y / l : 0;
    to[slot * 4 + 2] = l ? z / l : 0;
    to[slot * 4 + 3] = l;
  };
  for (let f = 0; f < T; f += 1) normal(vertices, I[f * 3], I[f * 3 + 1], I[f * 3 + 2], N, f);
  const far = (a: number, b: number) => {
    const x = vertices[a * 3] - vertices[b * 3], y = vertices[a * 3 + 1] - vertices[b * 3 + 1], z = vertices[a * 3 + 2] - vertices[b * 3 + 2];
    return Math.sqrt(x * x + y * y + z * z);
  };
  const dot = (A: Float64Array, a: number, B: Float64Array, b: number) => A[a * 4] * B[b * 4] + A[a * 4 + 1] * B[b * 4 + 1] + A[a * 4 + 2] * B[b * 4 + 2];
  const bends = (long: number, A: Float64Array, a: number, B: Float64Array, b: number) => long * Math.acos(Math.max(-1, Math.min(1, dot(A, a, B, b))));
  /** Whether p and q already share an edge: round p from the corner `h` at it. */
  const joined = (h: number, p: number, q: number) => {
    let at = h;
    for (let k = 0; k < 64; k += 1) {
      const n = next(at);
      if (I[n] === q || I[next(n)] === q) return true;
      at = twin[next(n)];
      if (at < 0 || I[at] !== p) return true;
      if (at === h) return false;
    }
    return true;
  };
  const queue: number[] = [];
  const waiting = new Uint8Array(I.length);
  const ask = (h: number) => {
    if (twin[h] < 0 || waiting[h] || waiting[twin[h]]) return;
    waiting[h] = 1;
    queue.push(h);
  };
  for (let h = 0; h < I.length; h += 1) if (twin[h] > h && dot(N, (h - (h % 3)) / 3, N, (twin[h] - (twin[h] % 3)) / 3) < 0.9995) ask(h);
  let flipped = 0;
  for (let at = 0; at < queue.length && at < 24 * T; at += 1) {
    const h = queue[at], g = twin[h];
    waiting[h] = 0;
    if (g < 0) continue;
    const f1 = (h - (h % 3)) / 3, f2 = (g - (g % 3)) / 3;
    // a-b between the tips c and d: triangles a b c and b a d.
    const bc = next(h), ca = next(bc), ad = next(g), db = next(ad);
    const a = I[h], b = I[bc], c = I[ca], d = I[db];
    if (c === d) continue;
    const beside = (e: number) => (twin[e] < 0 ? -1 : (twin[e] - (twin[e] % 3)) / 3);
    const nbc = beside(bc), nca = beside(ca), nad = beside(ad), ndb = beside(db);
    if (nbc < 0 || nca < 0 || nad < 0 || ndb < 0) continue;
    // 0, 1: the two before they were moved; 2, 3: turned over, there; 4, 5: turned over, moved.
    normal(flat, a, b, c, M, 0);
    normal(flat, b, a, d, M, 1);
    const ab = far(a, b);
    // A triangle with its three points all but in a line faces nowhere: it goes by the one beside it.
    const line1 = M[3] < FACES_NOWHERE * ab, line2 = M[7] < FACES_NOWHERE * ab;
    if ((line1 && line2) || (!line1 && !line2 && dot(M, 0, M, 1) < bend)) continue;
    normal(flat, a, d, c, M, 2);
    normal(flat, d, b, c, M, 3);
    if (!line1 && (dot(M, 2, M, 0) < bend || dot(M, 3, M, 0) < bend)) continue;
    if (!line2 && (dot(M, 2, M, 1) < bend || dot(M, 3, M, 1) < bend)) continue;
    const cd = far(c, d), lbc = far(b, c), lca = far(c, a), lad = far(a, d), ldb = far(d, b);
    normal(vertices, a, d, c, M, 4);
    normal(vertices, d, b, c, M, 5);
    const thin = Math.min(N[f1 * 4 + 3] / Math.max(ab, lbc, lca), N[f2 * 4 + 3] / Math.max(ab, lad, ldb));
    const thinner = Math.min(M[19] / Math.max(lad, cd, lca), M[23] / Math.max(ldb, lbc, cd));
    if (thinner < Math.min(thin, SURFACE_MIN_EDGE)) continue;
    const before = bends(ab, N, f1, N, f2) + bends(lbc, N, f1, N, nbc) + bends(lca, N, f1, N, nca) + bends(lad, N, f2, N, nad) + bends(ldb, N, f2, N, ndb);
    const after = bends(cd, M, 4, M, 5) + bends(lbc, M, 5, N, nbc) + bends(lca, M, 4, N, nca) + bends(lad, M, 4, N, nad) + bends(ldb, M, 5, N, ndb);
    if (!(after < before - 1e-6 - 1e-3 * before) || joined(ca, c, d)) continue;
    // The corners: f1 becomes a d c, f2 becomes d b c.
    const tbc = twin[bc], tca = twin[ca], tad = twin[ad], tdb = twin[db];
    const o1 = f1 * 3, o2 = f2 * 3;
    I[o1] = a; I[o1 + 1] = d; I[o1 + 2] = c;
    I[o2] = d; I[o2 + 1] = b; I[o2 + 2] = c;
    const join = (e: number, o: number) => {
      twin[e] = o;
      twin[o] = e;
    };
    join(o1, tad);
    join(o1 + 1, o2 + 2);
    join(o1 + 2, tca);
    join(o2, tdb);
    join(o2 + 1, tbc);
    for (let k = 0; k < 4; k += 1) {
      N[f1 * 4 + k] = M[16 + k];
      N[f2 * 4 + k] = M[20 + k];
    }
    flipped += 1;
    // What waited under a corner's old number is asked anew with the rest.
    for (const e of [o1, o1 + 1, o1 + 2, o2, o2 + 1]) ask(e);
  }
  return flipped ? I : indices;
}

/**
 * Pull edges shorter than `minLen` together: the second point goes into the first, the two
 * triangles at the edge fall away, and twins of opposite winding (two triangles on the same three
 * points) cancel out. A closed mesh stays closed. The point list stays as it is; unused points do
 * no harm. `faces`: for each new triangle its old one (null when there was nothing to do). With `rank` (one per point) the
 * point of the higher rank stays, and two of `RANK_FIXED` are left apart.
 */
export function collapseShortEdges(vertices: ArrayLike<number>, indices: Uint32Array, minLen = SURFACE_MIN_EDGE, rank: ArrayLike<number> | null = null) {
  const n = vertices.length / 3;
  const parent = new Int32Array(n);
  for (let i = 0; i < n; i += 1) parent[i] = i;
  const find = (i: number) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  const min2 = minLen * minLen;
  const short: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    for (let k = 0; k < 3; k += 1) {
      const a = indices[t + k], b = indices[t + ((k + 1) % 3)];
      if (a >= b) continue;
      const dx = vertices[a * 3] - vertices[b * 3], dy = vertices[a * 3 + 1] - vertices[b * 3 + 1], dz = vertices[a * 3 + 2] - vertices[b * 3 + 2];
      if (dx * dx + dy * dy + dz * dz >= min2) continue;
      if (rank && rank[a] === RANK_FIXED && rank[b] === RANK_FIXED) continue;
      if (rank && rank[b] > rank[a]) short.push(b, a);
      else short.push(a, b);
    }
  }
  if (short.length === 0) return { indices, merged: 0, faces: null };
  const count = new Int32Array(n + 1);
  for (let t = 0; t < indices.length; t += 1) count[indices[t] + 1] += 1;
  for (let i = 0; i < n; i += 1) count[i + 1] += count[i];
  const fill = count.slice(0, n);
  const incident = new Int32Array(indices.length);
  for (let t = 0; t < indices.length; t += 1) incident[fill[indices[t]]++] = (t - (t % 3)) / 3;
  // Which points the triangles round one have: marked with a number of its own for each time asked, no Set each.
  const mark = new Int32Array(n);
  let stamp = 0;
  let merged = 0;
  // Per pass only points away from every merge so far: then the neighbourhood from the input triangles holds. The next pass takes the rest.
  const used = new Uint8Array(n);
  for (let e = 0; e < short.length; e += 2) {
    const a = short[e], b = short[e + 1];
    if (used[a] || used[b]) continue;
    const ra = find(a), rb = find(b);
    if (ra === rb) continue;
    // Link condition: the shared neighbours are exactly the tips of the triangles at the edge - otherwise an edge would get more than two faces.
    stamp += 2;
    for (let q = count[a] * 3; q < count[a + 1] * 3; q += 1) mark[find(indices[incident[(q - (q % 3)) / 3] * 3 + (q % 3)])] = stamp - 1;
    mark[ra] = 0;
    let common = 0;
    for (let q = count[b] * 3; q < count[b + 1] * 3; q += 1) {
      const x = find(indices[incident[(q - (q % 3)) / 3] * 3 + (q % 3)]);
      if (mark[x] !== stamp - 1 || x === rb) continue;
      mark[x] = stamp;
      common += 1;
    }
    let apex = 0;
    for (let q = count[a]; q < count[a + 1]; q += 1) {
      const f = incident[q] * 3;
      const r0 = find(indices[f]), r1 = find(indices[f + 1]), r2 = find(indices[f + 2]);
      if ((r0 === ra || r1 === ra || r2 === ra) && (r0 === rb || r1 === rb || r2 === rb)) apex += 1;
    }
    if (common !== apex) continue;
    // No triangle may lose its area or tilt by more than 60 degrees on the way (a tiny one next to a steep flank would
    // fold over the flank): then the short edge rather stays. Two points on the same place always go together: nothing
    // moves, and read back from its triangles (an export, the next texture) the mesh would lie on itself there.
    const samePlace = Math.hypot(vertices[a * 3] - vertices[b * 3], vertices[a * 3 + 1] - vertices[b * 3 + 1], vertices[a * 3 + 2] - vertices[b * 3 + 2]) < 1e-7;
    let flat = false;
    for (let q = count[b]; q < count[b + 1] && !flat && !samePlace; q += 1) {
      const f = incident[q] * 3;
      const r0 = find(indices[f]), r1 = find(indices[f + 1]), r2 = find(indices[f + 2]);
      if (r0 === ra || r1 === ra || r2 === ra) continue;
      const [x0, y0, z0] = faceCross(vertices, r0, r1, r2);
      const [x, y, z] = faceCross(vertices, r0 === rb ? ra : r0, r1 === rb ? ra : r1, r2 === rb ? ra : r2);
      const l = Math.hypot(x, y, z);
      if (l / 2 < 1e-6 || x0 * x + y0 * y + z0 * z <= 0.5 * Math.hypot(x0, y0, z0) * l) flat = true;
    }
    if (flat) continue;
    parent[rb] = ra;
    // Every point of the triangles that change sits this pass out: two merges in one triangle were each checked as if
    // the other did not happen, and together they could fold it.
    for (const p of [a, b]) {
      for (let q = count[p]; q < count[p + 1]; q += 1) {
        const f = incident[q] * 3;
        used[indices[f]] = 1;
        used[indices[f + 1]] = 1;
        used[indices[f + 2]] = 1;
      }
    }
    merged += 1;
  }
  if (merged === 0) return { indices, merged: 0, faces: null };
  const touched = new Uint8Array(n);
  for (let i = 0; i < n; i += 1) {
    if (parent[i] !== i) {
      touched[i] = 1;
      touched[find(i)] = 1;
    }
  }
  const out = new Int32Array(indices.length);
  const from = new Int32Array(indices.length / 3);
  let m = 0;
  // Triangles at merged points by their two lowest points: the last such one, then the one before it (`earlier`).
  const seen = new EdgeTable(1024);
  const highest: number[] = [], place: number[] = [], earlier: number[] = [];
  for (let t = 0; t < indices.length; t += 3) {
    const a = find(indices[t]), b = find(indices[t + 1]), c = find(indices[t + 2]);
    if (a === b || b === c || a === c) continue;
    out[m] = a;
    out[m + 1] = b;
    out[m + 2] = c;
    from[m / 3] = t / 3;
    m += 3;
    if (touched[a] || touched[b] || touched[c]) {
      const lo = Math.min(a, b, c), hi = Math.max(a, b, c), mid = a + b + c - lo - hi;
      const last = seen.get(lo, mid);
      let known = last;
      while (known >= 0 && highest[known] !== hi) known = earlier[known];
      const prev = known >= 0 ? place[known] : -1;
      if (known < 0) {
        seen.set(lo, mid, highest.length);
        highest.push(hi);
        place.push(m - 3);
        earlier.push(last);
      } else if (prev >= 0) {
        // A second triangle on the same points: of opposite winding both cancel, of the same winding one stays.
        const p = out[prev], q = out[prev + 1];
        const same = (p === a && q === b) || (p === b && q === c) || (p === c && q === a);
        out[m - 3] = -1;
        if (!same) {
          out[prev] = -1;
          place[known] = -1;
        }
      } else out[m - 3] = -1;
    }
  }
  let k = 0;
  for (let t = 0; t < m; t += 3) if (out[t] >= 0) k += 1;
  const kept = new Uint32Array(k * 3);
  const faces = new Uint32Array(k);
  k = 0;
  for (let t = 0; t < m; t += 3) {
    if (out[t] < 0) continue;
    kept[k * 3] = out[t];
    kept[k * 3 + 1] = out[t + 1];
    kept[k * 3 + 2] = out[t + 2];
    faces[k++] = from[t / 3];
  }
  return { indices: kept, merged, faces };
}

/**
 * Triangles without area whose tip lies on the long opposite edge (left over from cutting): the
 * triangle falls away and the neighbour across the long edge is split at the tip, so the mesh
 * stays closed and without a T-joint. Several passes for chains. Returns the same indices when
 * there was nothing to do.
 */
export function fixCaps(vertices: ArrayLike<number>, indices: Uint32Array, maxArea = 1e-7) {
  let I = indices;
  for (let pass = 0; pass < 4; pass += 1) {
    const caps: number[] = [];
    for (let t = 0; t < I.length; t += 3) if (Math.hypot(...faceCross(vertices, I[t], I[t + 1], I[t + 2])) / 2 < maxArea) caps.push(t / 3);
    if (caps.length === 0) return I;
    const byEdge = new Map<number, number[]>();
    for (let t = 0; t < I.length; t += 3) {
      for (let k = 0; k < 3; k += 1) {
        const key = edgeKey(I[t + k], I[t + ((k + 1) % 3)]);
        const list = byEdge.get(key);
        if (list) list.push(t / 3);
        else byEdge.set(key, [t / 3]);
      }
    }
    const drop = new Uint8Array(I.length / 3);
    const isCap = new Uint8Array(I.length / 3);
    for (const f of caps) isCap[f] = 1;
    const add: number[] = [];
    const d = (i: number, j: number) => Math.hypot(vertices[i * 3] - vertices[j * 3], vertices[i * 3 + 1] - vertices[j * 3 + 1], vertices[i * 3 + 2] - vertices[j * 3 + 2]);
    for (const f of caps) {
      if (drop[f]) continue;
      const a = I[f * 3], b = I[f * 3 + 1], c = I[f * 3 + 2];
      // Longest edge p-q, tip m between them.
      const ab = d(a, b), bc = d(b, c), ca = d(c, a);
      const [p, q, m] = ab >= bc && ab >= ca ? [a, b, c] : bc >= ca ? [b, c, a] : [c, a, b];
      const list = (byEdge.get(edgeKey(p, q)) ?? []).filter((g) => g !== f && !drop[g] && !isCap[g]);
      if (list.length !== 1) continue;
      const g = list[0];
      const ga = I[g * 3], gb = I[g * 3 + 1], gc = I[g * 3 + 2];
      // The neighbour (q, p, s) in its own order: split at m.
      const rot = ga === q ? [ga, gb, gc] : gb === q ? [gb, gc, ga] : [gc, ga, gb];
      if (rot[1] !== p) continue;
      const s = rot[2];
      drop[f] = 1;
      drop[g] = 1;
      add.push(q, m, s, m, p, s);
    }
    if (add.length === 0) return I;
    const out: number[] = [];
    for (let t = 0; t < I.length; t += 3) if (!drop[t / 3]) out.push(I[t], I[t + 1], I[t + 2]);
    // One by one, not out.push(...add): a large body has more than a call can take (a worker's stack is small).
    for (const k of add) out.push(k);
    I = Uint32Array.from(out);
  }
  return I;
}

/**
 * Drop fins: two triangles on the same three points with opposite winding (left over when caps
 * are folded at very narrow triangles). They enclose nothing; with them their edges would have
 * four faces.
 */
export function dropFins(indices: Uint32Array) {
  const seen = new Map<number, { f: number; sign: number; hi: number }[]>();
  const drop = new Uint8Array(indices.length / 3);
  let any = false;
  for (let t = 0; t < indices.length; t += 3) {
    const a = indices[t], b = indices[t + 1], c = indices[t + 2];
    // Turned so that the smallest point comes first; the order of the others then tells the winding.
    const r0 = a < b && a < c ? a : b < c ? b : c;
    const r1 = r0 === a ? b : r0 === b ? c : a;
    const r2 = r0 === a ? c : r0 === b ? a : b;
    const sign = r1 < r2 ? 1 : -1;
    const hi = Math.max(r1, r2);
    const key = r0 * SHIFT + Math.min(r1, r2);
    const list = seen.get(key);
    const twin = list?.find((e) => e.hi === hi && e.sign === -sign && !drop[e.f]);
    if (twin) {
      drop[twin.f] = 1;
      drop[t / 3] = 1;
      any = true;
    } else if (list) list.push({ f: t / 3, sign, hi });
    else seen.set(key, [{ f: t / 3, sign, hi }]);
  }
  if (!any) return indices;
  const out: number[] = [];
  for (let t = 0; t < indices.length; t += 3) if (!drop[t / 3]) out.push(indices[t], indices[t + 1], indices[t + 2]);
  return Uint32Array.from(out);
}

/** Triangles round a point lie in one plane when their normals differ by less than this (about 0.001 degrees). */
const FLAT_COS = 1 - 1e-10;
/** A triangle made by merging flat points stays at least this high over its longest edge, mm. */
const FLAT_MIN_HEIGHT = 0.01;

/**
 * Points in the middle of a flat piece (every triangle round them in one plane: a face kept smooth, the flat between
 * bumps) pulled into a neighbour, nearest first, and points on a straight crease between two flat pieces (the facets of
 * a cylinder's mantle) along the crease - as long as every triangle stays in its plane, does not turn over and does not
 * get lower than FLAT_MIN_HEIGHT. No point moves, so the shape stays exactly as it was, with far fewer triangles where
 * nothing happens. A closed mesh stays closed (link condition as in collapseShortEdges). The point list stays as it
 * is; unused points do no harm.
 */
export function mergeFlatPoints(vertices: ArrayLike<number>, indices: Uint32Array) {
  const n = vertices.length / 3;
  const T = indices.length / 3;
  const tris = Uint32Array.from(indices);
  const alive = new Uint8Array(T).fill(1);
  // The triangles round each point: its own in one flat list, those a merge brings it in a chain behind them (no list each).
  const starAt = new Uint32Array(n + 1);
  for (let t = 0; t < T * 3; t += 1) starAt[tris[t] + 1] += 1;
  for (let i = 0; i < n; i += 1) starAt[i + 1] += starAt[i];
  const starEnd = starAt.slice(0, n);
  const own = new Uint32Array(T * 3);
  for (let t = 0; t < T; t += 1) for (let k = 0; k < 3; k += 1) own[starEnd[tris[t * 3 + k]]++] = t;
  const chainHead = new Int32Array(n).fill(-1), chainTail = new Int32Array(n).fill(-1);
  const chained: number[] = [], chainNext: number[] = [];
  /** The triangles still there round a point, into `into`; how many. */
  const starOf = (p: number, into: number[]) => {
    let count = 0;
    for (let i = starAt[p]; i < starEnd[p]; i += 1) if (alive[own[i]]) into[count++] = own[i];
    for (let i = chainHead[p]; i >= 0; i = chainNext[i]) if (alive[chained[i]]) into[count++] = chained[i];
    return count;
  };
  const star: number[] = [], beyond: number[] = [];
  const has = (t: number, p: number) => tris[t * 3] === p || tris[t * 3 + 1] === p || tris[t * 3 + 2] === p;
  const dist2 = (a: number, b: number) =>
    (vertices[a * 3] - vertices[b * 3]) ** 2 + (vertices[a * 3 + 1] - vertices[b * 3 + 1]) ** 2 + (vertices[a * 3 + 2] - vertices[b * 3 + 2]) ** 2;
  // Used again for every point, where each point made lists, a Map and two Sets of its own before: which of the (at
  // most two) planes a triangle lies in, the points round the point in the order they are met, and what a neighbour sees.
  const planeIdx = new Uint8Array(T);
  const ringMark = new Int32Array(n);
  let ringStamp = 0;
  const ringList: number[] = [];
  const seenMark = new Int32Array(n);
  let seenStamp = 0;
  const candidates: number[] = [];
  let merged = 0;
  for (let pass = 0; pass < 4; pass += 1) {
    let changed = 0;
    for (let v = 0; v < n; v += 1) {
      const kept = starOf(v, star);
      if (kept < 3) continue;
      // The planes round the point: one (inside a flat piece) or two meeting along a straight line through it (a crease
      // between two flat pieces, as between a cylinder's facets). Triangles within FLAT_COS of a plane's normal lie in it.
      // A third plane ends it: the point is on a curved face or at a corner.
      let planeCount = 0;
      let p0x = 0, p0y = 0, p0z = 0, p1x = 0, p1y = 0, p1z = 0;
      let flat = true;
      for (let i = 0; i < kept; i += 1) {
        const t = star[i];
        const ia = tris[t * 3], ib = tris[t * 3 + 1], ic = tris[t * 3 + 2];
        const ax = vertices[ia * 3], ay = vertices[ia * 3 + 1], az = vertices[ia * 3 + 2];
        const ux = vertices[ib * 3] - ax, uy = vertices[ib * 3 + 1] - ay, uz = vertices[ib * 3 + 2] - az;
        const wx = vertices[ic * 3] - ax, wy = vertices[ic * 3 + 1] - ay, wz = vertices[ic * 3 + 2] - az;
        const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
        const l = Math.hypot(x, y, z);
        if (l === 0) {
          flat = false;
          break;
        }
        let k = 0;
        if (planeCount > 0 && (p0x * x + p0y * y + p0z * z) / l < FLAT_COS) {
          k = 1;
          if (planeCount > 1 && (p1x * x + p1y * y + p1z * z) / l < FLAT_COS) k = 2;
        }
        if (k === planeCount) {
          if (k === 2) {
            flat = false;
            break;
          }
          if (k === 0) {
            p0x = x / l; p0y = y / l; p0z = z / l;
          } else {
            p1x = x / l; p1y = y / l; p1z = z / l;
          }
          planeCount += 1;
        }
        planeIdx[t] = k;
      }
      if (!flat) continue;
      ringStamp += 1;
      ringList.length = 0;
      for (let i = 0; i < kept; i += 1) {
        const t = star[i];
        for (let k = 0; k < 3; k += 1) {
          const x = tris[t * 3 + k];
          if (x === v || ringMark[x] === ringStamp) continue;
          ringMark[x] = ringStamp;
          ringList.push(x);
        }
      }
      // An open-mesh boundary vertex has more ring neighbours than incident triangles: never collapse it inward.
      if (ringList.length !== kept) continue;
      // On a crease the point may only go along it, to one of its two neighbours on the line.
      candidates.length = 0;
      if (planeCount === 2) {
        for (const x of ringList) {
          let sides = 0;
          let first = 0;
          let apart = false;
          for (let i = 0; i < kept; i += 1) {
            const t = star[i];
            if (!has(t, x)) continue;
            if (sides === 0) first = planeIdx[t];
            else if (sides === 1) apart = planeIdx[t] !== first;
            sides += 1;
          }
          if (sides === 2 && apart) candidates.push(x);
        }
        if (candidates.length !== 2) continue;
      } else {
        for (const x of ringList) candidates.push(x);
      }
      const order = candidates.sort((a, b) => dist2(v, a) - dist2(v, b));
      for (const u of order) {
        // Inside the piece the edge has two triangles, and the points both ends see are just their tips.
        let atEdge = 0;
        for (let i = 0; i < kept; i += 1) if (has(star[i], u)) atEdge += 1;
        if (atEdge !== 2) continue;
        let common = 0;
        seenStamp += 1;
        const around = starOf(u, beyond);
        for (let i = 0; i < around; i += 1) {
          const t = beyond[i];
          for (let k = 0; k < 3; k += 1) {
            const x = tris[t * 3 + k];
            if (x === u || x === v || seenMark[x] === seenStamp) continue;
            seenMark[x] = seenStamp;
            if (ringMark[x] === ringStamp) common += 1;
          }
        }
        if (common !== 2) continue;
        // Every triangle keeps to its plane and its side, and does not get too low.
        let ok = true;
        for (let i = 0; i < kept; i += 1) {
          const t = star[i];
          if (has(t, u)) continue;
          const i0 = tris[t * 3] === v ? u : tris[t * 3];
          const i1 = tris[t * 3 + 1] === v ? u : tris[t * 3 + 1];
          const i2 = tris[t * 3 + 2] === v ? u : tris[t * 3 + 2];
          const ax = vertices[i0 * 3], ay = vertices[i0 * 3 + 1], az = vertices[i0 * 3 + 2];
          const ux = vertices[i1 * 3] - ax, uy = vertices[i1 * 3 + 1] - ay, uz = vertices[i1 * 3 + 2] - az;
          const wx = vertices[i2 * 3] - ax, wy = vertices[i2 * 3 + 1] - ay, wz = vertices[i2 * 3 + 2] - az;
          const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx;
          const longest = Math.max(dist2(i0, i1), dist2(i1, i2), dist2(i2, i0));
          const l = Math.hypot(x, y, z);
          const along = planeIdx[t] === 0 ? p0x * x + p0y * y + p0z * z : p1x * x + p1y * y + p1z * z;
          if (l < FLAT_MIN_HEIGHT * Math.sqrt(longest) || along / l < FLAT_COS) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
        for (let i = 0; i < kept; i += 1) {
          const t = star[i];
          if (has(t, u)) {
            alive[t] = 0;
            continue;
          }
          for (let k = 0; k < 3; k += 1) if (tris[t * 3 + k] === v) tris[t * 3 + k] = u;
          if (chainTail[u] < 0) chainHead[u] = chained.length;
          else chainNext[chainTail[u]] = chained.length;
          chainTail[u] = chained.length;
          chained.push(t);
          chainNext.push(-1);
        }
        starEnd[v] = starAt[v];
        chainHead[v] = -1;
        chainTail[v] = -1;
        changed += 1;
        break;
      }
    }
    merged += changed;
    if (changed === 0) break;
  }
  if (merged === 0) return { indices, merged };
  let k = 0;
  for (let t = 0; t < T; t += 1) k += alive[t];
  const out = new Uint32Array(k * 3);
  k = 0;
  for (let t = 0; t < T; t += 1) {
    if (!alive[t]) continue;
    out[k++] = tris[t * 3];
    out[k++] = tris[t * 3 + 1];
    out[k++] = tris[t * 3 + 2];
  }
  return { indices: out, merged };
}

/** In how many rounds those points go, the flattest first: each round allows this many times the move of the one before. */
const NEARLY_FLAT_STEP = 3;
const NEARLY_FLAT_ROUNDS = 4;
/** A triangle there leans at most this much from where it lay (about 11 degrees). */
const NEARLY_FLAT_COS = 0.98;

/**
 * Points on a piece that is flat but for a hair, or along a crease between two such pieces, pulled into a neighbour: the
 * flanks of a groove cut across a cylinder's facets, where every line of the cut leaves a row of points. No point moves,
 * and the surface stays within `most` mm of where it was: each point carries the planes of the triangles it has stood for
 * (summed as a quadric, as when a mesh is simplified), and it goes only where all of them pass that close together. Points
 * for which `stays` is true stay, so the body's own do. A closed mesh stays closed (link condition as in collapseShortEdges).
 */
export function mergeNearlyFlat(vertices: ArrayLike<number>, indices: Uint32Array, stays: (point: number) => boolean, most: number) {
  const n = vertices.length / 3, corners = indices.length;
  const tris = Uint32Array.from(indices);
  const alive = new Uint8Array(corners / 3).fill(1);
  // The triangles round each point, as a chain of their corners: a merge hangs one chain onto the other.
  const head = new Int32Array(n).fill(-1), tail = new Int32Array(n).fill(-1), next = new Int32Array(corners).fill(-1);
  // Per point the ten numbers of its quadric: the sum of the squared distances to its planes, for any place.
  const Q = new Float64Array(n * 10);
  const cross = (a: number, b: number, c: number): [number, number, number] => faceCross(vertices, a, b, c);
  for (let c = 0; c < corners; c += 1) {
    const p = tris[c];
    if (head[p] < 0) head[p] = c;
    else next[tail[p]] = c;
    tail[p] = c;
  }
  for (let t = 0; t < corners; t += 3) {
    const [x, y, z] = cross(tris[t], tris[t + 1], tris[t + 2]);
    const l = Math.hypot(x, y, z);
    if (l === 0) continue;
    const a = x / l, b = y / l, c = z / l, p = tris[t] * 3;
    const d = -(a * vertices[p] + b * vertices[p + 1] + c * vertices[p + 2]);
    const plane = [a * a, a * b, a * c, a * d, b * b, b * c, b * d, c * c, c * d, d * d];
    for (let k = 0; k < 3; k += 1) for (let q = 0; q < 10; q += 1) Q[tris[t + k] * 10 + q] += plane[q];
  }
  /** The squared distances of point `u` to the planes point `v` stands for, together. */
  const off = (v: number, u: number) => {
    const x = vertices[u * 3], y = vertices[u * 3 + 1], z = vertices[u * 3 + 2], q = v * 10;
    return Q[q] * x * x + 2 * Q[q + 1] * x * y + 2 * Q[q + 2] * x * z + 2 * Q[q + 3] * x + Q[q + 4] * y * y + 2 * Q[q + 5] * y * z + 2 * Q[q + 6] * y + Q[q + 7] * z * z + 2 * Q[q + 8] * z + Q[q + 9];
  };
  const dist2 = (a: number, b: number) =>
    (vertices[a * 3] - vertices[b * 3]) ** 2 + (vertices[a * 3 + 1] - vertices[b * 3 + 1]) ** 2 + (vertices[a * 3 + 2] - vertices[b * 3 + 2]) ** 2;
  const mark = new Int32Array(n);
  let stamp = 0, merged = 0;
  const star: number[] = [], ring: number[] = [], cost: number[] = [];
  /** Whether point `v` can go into its neighbour `u`: the mesh stays closed, and no triangle folds or gets too low. */
  const fits = (v: number, u: number) => {
    let atEdge = 0;
    for (const t of star) if (tris[t] === u || tris[t + 1] === u || tris[t + 2] === u) atEdge += 1;
    if (atEdge !== 2) return false;
    // The points both see are just the tips of the two triangles at the edge.
    stamp += 1;
    for (const p of ring) mark[p] = stamp;
    let common = 0;
    for (let c = head[u]; c >= 0; c = next[c]) {
      const t = c - (c % 3);
      if (!alive[t / 3]) continue;
      for (let k = 0; k < 3; k += 1) {
        const p = tris[t + k];
        if (p === u || p === v || mark[p] !== stamp) continue;
        mark[p] = 0;
        common += 1;
      }
    }
    if (common !== 2) return false;
    for (const t of star) {
      const i0 = tris[t], i1 = tris[t + 1], i2 = tris[t + 2];
      if (i0 === u || i1 === u || i2 === u) continue;
      const j0 = i0 === v ? u : i0, j1 = i1 === v ? u : i1, j2 = i2 === v ? u : i2;
      const [x0, y0, z0] = cross(i0, i1, i2), [x, y, z] = cross(j0, j1, j2);
      const l = Math.hypot(x, y, z);
      if (l < FLAT_MIN_HEIGHT * Math.sqrt(Math.max(dist2(j0, j1), dist2(j1, j2), dist2(j2, j0)))) return false;
      if (x0 * x + y0 * y + z0 * z < NEARLY_FLAT_COS * l * Math.hypot(x0, y0, z0)) return false;
    }
    return true;
  };
  for (let round = NEARLY_FLAT_ROUNDS - 1; round >= 0; round -= 1) {
    const limit = (most / NEARLY_FLAT_STEP ** round) ** 2;
    for (let v = 0; v < n; v += 1) {
      if (head[v] < 0 || stays(v)) continue;
      star.length = 0;
      ring.length = 0;
      stamp += 1;
      for (let c = head[v]; c >= 0; c = next[c]) {
        const t = c - (c % 3);
        if (!alive[t / 3]) continue;
        star.push(t);
        for (let k = 0; k < 3; k += 1) {
          const p = tris[t + k];
          if (p === v || mark[p] === stamp) continue;
          mark[p] = stamp;
          ring.push(p);
        }
      }
      // Only inside a closed fan: at an open rim, or where two fans touch, the point stays.
      if (star.length < 3 || ring.length !== star.length) continue;
      cost.length = 0;
      const near: number[] = [];
      for (const u of ring) {
        const d = off(v, u);
        if (d <= limit) near.push(u), cost.push(d);
      }
      const order = near.map((_, k) => k).sort((a, b) => cost[a] - cost[b] || dist2(v, near[a]) - dist2(v, near[b]));
      const into = order.find((k) => fits(v, near[k]));
      if (into === undefined) continue;
      const u = near[into];
      for (const t of star) {
        if (tris[t] === u || tris[t + 1] === u || tris[t + 2] === u) alive[t / 3] = 0;
        else for (let k = 0; k < 3; k += 1) if (tris[t + k] === v) tris[t + k] = u;
      }
      next[tail[u]] = head[v];
      tail[u] = tail[v];
      head[v] = -1;
      for (let q = 0; q < 10; q += 1) Q[u * 10 + q] += Q[v * 10 + q];
      merged += 1;
    }
  }
  return { indices: merged ? tris.filter((_, c) => alive[(c - (c % 3)) / 3] === 1) : indices, merged };
}

const FOLD_COS = Math.cos((75 * Math.PI) / 180);

/**
 * Points that moved below the bed `zBed` are only moved along their way until they reach it (the
 * point they came from always lies above). When a triangle at such a point would lose its area or
 * tilt by more than 75 degrees, the point stays where it was. Returns how many points were moved back.
 */
export function clampToBed(out: Float64Array, orig: Float64Array, I: Uint32Array, zBed: number) {
  const prev = new Map<number, [number, number, number]>();
  for (let i = 0; i < out.length / 3; i += 1) {
    const z = out[i * 3 + 2];
    if (z >= zBed) continue;
    const oz = orig[i * 3 + 2];
    prev.set(i, [out[i * 3], out[i * 3 + 1], z]);
    const t = oz > z ? Math.max(0, Math.min(1, (oz - zBed) / (oz - z))) : 0;
    for (let k = 0; k < 2; k += 1) out[i * 3 + k] = orig[i * 3 + k] + t * (out[i * 3 + k] - orig[i * 3 + k]);
    out[i * 3 + 2] = zBed;
  }
  if (prev.size === 0) return 0;
  const pos = (i: number, before: boolean): [number, number, number] => (before && prev.has(i) ? prev.get(i)! : [out[i * 3], out[i * 3 + 1], out[i * 3 + 2]]);
  const cross = (a: number[], b: number[], c: number[]) => {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2];
    const wx = c[0] - a[0], wy = c[1] - a[1], wz = c[2] - a[2];
    return [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx];
  };
  const revert = new Set<number>();
  for (let t = 0; t < I.length; t += 3) {
    const a = I[t], b = I[t + 1], c = I[t + 2];
    if (!prev.has(a) && !prev.has(b) && !prev.has(c)) continue;
    const n0 = cross(pos(a, true), pos(b, true), pos(c, true));
    const n1 = cross(pos(a, false), pos(b, false), pos(c, false));
    const l0 = Math.hypot(n0[0], n0[1], n0[2]), l1 = Math.hypot(n1[0], n1[1], n1[2]);
    const folded = l1 / 2 < SURFACE_MIN_AREA || (l0 > 0 && (n0[0] * n1[0] + n0[1] * n1[1] + n0[2] * n1[2]) / (l0 * l1) < FOLD_COS);
    if (folded) [a, b, c].forEach((i) => prev.has(i) && revert.add(i));
  }
  revert.forEach((i) => {
    for (let k = 0; k < 3; k += 1) out[i * 3 + k] = orig[i * 3 + k];
  });
  return prev.size;
}

/**
 * Check of an indexed mesh: separate bodies (joined over shared points), open edges (one face
 * only) and edges with more than two faces. A clean closed body has 1, 0, 0; several bodies are no fault.
 * With `shells` false the bodies are not counted (0): the print check asks for the edges alone.
 */
export function surfaceMeshReport(indices: Uint32Array, vertexCount: number, shells = true) {
  const T = indices.length / 3;
  // The faces at each edge counted in a flat table, up to three; a Map with a number per edge took most of the time.
  const edges = new FlatEdgeTable(indices.length);
  const uses = new Uint8Array(edges.capacity);
  let openEdges = 0, nonManifoldEdges = 0;
  for (let t = 0; t < T; t += 1) {
    for (let k = 0; k < 3; k += 1) {
      const slot = edges.slot(indices[t * 3 + k], indices[t * 3 + ((k + 1) % 3)]);
      const used = uses[slot];
      if (used === 0) openEdges += 1;
      else if (used === 1) openEdges -= 1;
      else if (used === 2) nonManifoldEdges += 1;
      if (used < 3) uses[slot] = used + 1;
    }
  }
  if (!shells) return { shells: 0, openEdges, nonManifoldEdges };
  const parent = new Int32Array(vertexCount);
  for (let i = 0; i < vertexCount; i += 1) parent[i] = i;
  const find = (i: number) => {
    while (parent[i] !== i) {
      parent[i] = parent[parent[i]];
      i = parent[i];
    }
    return i;
  };
  for (let t = 0; t < T; t += 1) {
    const a = find(indices[t * 3]);
    parent[find(indices[t * 3 + 1])] = a;
    parent[find(indices[t * 3 + 2])] = find(a);
  }
  const isRoot = new Uint8Array(vertexCount);
  let roots = 0;
  for (let t = 0; t < T; t += 1) {
    const root = find(indices[t * 3]);
    if (!isRoot[root]) {
      isRoot[root] = 1;
      roots += 1;
    }
  }
  return { shells: roots, openEdges, nonManifoldEdges };
}

/**
 * A direction per point to move it along that changes smoothly over the surface: the corner
 * normals of the input triangles (averaged over the faces at that corner that bend by less than
 * `creaseAngle` degrees, so a box keeps its flat faces), interpolated over each input triangle.
 * The normals of the refined mesh itself jump between neighbours by the facet angle of the input
 * (3.75 degrees on a 96-sided cylinder); moved by the depth, tiny triangles where two cuts nearly
 * meet folded over. Points on an edge between input triangles get the mean of both sides.
 */
export function interpolatedNormals(base: { vertices: Float64Array; indices: Uint32Array }, mesh: SurfaceMesh, creaseAngle: number) {
  const bv = base.vertices, BI = base.indices;
  const T0 = BI.length / 3;
  const fn = surfaceFaceNormals(base);
  const fa = new Float64Array(T0);
  for (let f = 0; f < T0; f += 1) {
    const [x, y, z] = faceCross(bv, BI[f * 3], BI[f * 3 + 1], BI[f * 3 + 2]);
    fa[f] = Math.hypot(x, y, z) / 2;
  }
  const n0 = bv.length / 3;
  const start = new Uint32Array(n0 + 1);
  for (let t = 0; t < BI.length; t += 1) start[BI[t] + 1] += 1;
  for (let i = 0; i < n0; i += 1) start[i + 1] += start[i];
  const fill = start.slice(0, n0);
  const faces = new Uint32Array(BI.length);
  for (let t = 0; t < BI.length; t += 1) faces[fill[BI[t]]++] = (t - (t % 3)) / 3;
  const limit = Math.cos((creaseAngle * Math.PI) / 180);
  const corner = new Float64Array(T0 * 9);
  for (let f = 0; f < T0; f += 1) {
    for (let k = 0; k < 3; k += 1) {
      const a = BI[f * 3 + k];
      let x = 0, y = 0, z = 0;
      for (let e = start[a]; e < start[a + 1]; e += 1) {
        const g = faces[e];
        if (fn[f * 3] * fn[g * 3] + fn[f * 3 + 1] * fn[g * 3 + 1] + fn[f * 3 + 2] * fn[g * 3 + 2] < limit) continue;
        x += fn[g * 3] * fa[g];
        y += fn[g * 3 + 1] * fa[g];
        z += fn[g * 3 + 2] * fa[g];
      }
      const l = Math.hypot(x, y, z) || 1;
      corner[f * 9 + k * 3] = x / l;
      corner[f * 9 + k * 3 + 1] = y / l;
      corner[f * 9 + k * 3 + 2] = z / l;
    }
  }
  const v = mesh.vertices, I = mesh.indices;
  const out = new Float64Array(v.length);
  for (let t = 0; t < I.length / 3; t += 1) {
    const P = mesh.parents[t];
    const A = BI[P * 3] * 3, B = BI[P * 3 + 1] * 3, C = BI[P * 3 + 2] * 3;
    const e0x = bv[B] - bv[A], e0y = bv[B + 1] - bv[A + 1], e0z = bv[B + 2] - bv[A + 2];
    const e1x = bv[C] - bv[A], e1y = bv[C + 1] - bv[A + 1], e1z = bv[C + 2] - bv[A + 2];
    const d00 = e0x * e0x + e0y * e0y + e0z * e0z, d01 = e0x * e1x + e0y * e1y + e0z * e1z, d11 = e1x * e1x + e1y * e1y + e1z * e1z;
    const denom = d00 * d11 - d01 * d01;
    for (let k = 0; k < 3; k += 1) {
      const i = I[t * 3 + k];
      let wb = 0, wc = 0;
      if (denom > 0) {
        const px = v[i * 3] - bv[A], py = v[i * 3 + 1] - bv[A + 1], pz = v[i * 3 + 2] - bv[A + 2];
        const d20 = px * e0x + py * e0y + pz * e0z, d21 = px * e1x + py * e1y + pz * e1z;
        wb = Math.min(1, Math.max(0, (d11 * d20 - d01 * d21) / denom));
        wc = Math.min(1 - wb, Math.max(0, (d00 * d21 - d01 * d20) / denom));
      }
      const wa = 1 - wb - wc;
      for (let c = 0; c < 3; c += 1) out[i * 3 + c] += wa * corner[P * 9 + c] + wb * corner[P * 9 + 3 + c] + wc * corner[P * 9 + 6 + c];
    }
  }
  for (let i = 0; i < out.length; i += 3) {
    const l = Math.hypot(out[i], out[i + 1], out[i + 2]);
    if (l > 0) {
      out[i] /= l;
      out[i + 1] /= l;
      out[i + 2] /= l;
    }
  }
  return out;
}

/** How far a point on a sharp edge may move, in depths (as SVG's miter limit): a thin fin would send it far out. */
const MITER_LIMIT = 3;

/**
 * The sides meeting at each point on a sharp edge (see creaseMoves): their unit normals, grouped within the crease angle,
 * three numbers per side. Only points with two sides or more.
 */
export function creaseSides(base: { vertices: Float64Array; indices: Uint32Array }, mesh: SurfaceMesh, creaseAngle: number) {
  const fn = surfaceFaceNormals(base);
  const limit = Math.cos((creaseAngle * Math.PI) / 180);
  const I = mesh.indices;
  const n = mesh.vertices.length / 3;
  // Pre-filter sharp vertices (matching creaseMoves) so smooth interior vertices never allocate Map entries.
  const first = new Int32Array(n).fill(-1);
  const sharp = new Uint8Array(n);
  for (let t = 0; t < I.length; t += 1) {
    const i = I[t], P = mesh.parents[(t - (t % 3)) / 3];
    const F = first[i];
    if (F < 0) first[i] = P;
    else if (!sharp[i] && fn[P * 3] * fn[F * 3] + fn[P * 3 + 1] * fn[F * 3 + 1] + fn[P * 3 + 2] * fn[F * 3 + 2] < limit) sharp[i] = 1;
  }
  const sums = new Map<number, number[]>();
  for (let t = 0; t < I.length; t += 1) {
    const i = I[t];
    if (!sharp[i]) continue;
    const P = mesh.parents[(t - (t % 3)) / 3];
    let list = sums.get(i);
    if (!list) sums.set(i, (list = []));
    let k = 0;
    for (; k < list.length; k += 4) {
      const R = list[k];
      if (fn[P * 3] * fn[R * 3] + fn[P * 3 + 1] * fn[R * 3 + 1] + fn[P * 3 + 2] * fn[R * 3 + 2] >= limit) break;
    }
    if (k >= list.length) list.push(P, 0, 0, 0);
    list[k + 1] += fn[P * 3];
    list[k + 2] += fn[P * 3 + 1];
    list[k + 3] += fn[P * 3 + 2];
  }
  const out = new Map<number, Float64Array>();
  for (const [i, list] of sums) {
    if (list.length < 8) continue;
    const normals = new Float64Array((list.length / 4) * 3);
    for (let k = 0; k < list.length; k += 4) {
      const l = Math.hypot(list[k + 1], list[k + 2], list[k + 3]) || 1;
      normals[(k / 4) * 3] = list[k + 1] / l;
      normals[(k / 4) * 3 + 1] = list[k + 2] / l;
      normals[(k / 4) * 3 + 2] = list[k + 3] / l;
    }
    out.set(i, normals);
  }
  return out;
}

/**
 * Where a point on a sharp edge goes when each side moves by its own amount along its normal (`moves`, one per side of
 * `normals`): where the moved sides meet (least squares, as creaseMoves for equal moves), at most MITER_LIMIT times the
 * largest move away. null when the sides do not pin it down.
 */
export function creaseMeet(normals: Float64Array, moves: number[]) {
  let a00 = 1e-9, a01 = 0, a02 = 0, a11 = 1e-9, a12 = 0, a22 = 1e-9, b0 = 0, b1 = 0, b2 = 0;
  let most = 0;
  for (let k = 0; k < moves.length; k += 1) {
    const x = normals[k * 3], y = normals[k * 3 + 1], z = normals[k * 3 + 2], d = moves[k];
    a00 += x * x;
    a01 += x * y;
    a02 += x * z;
    a11 += y * y;
    a12 += y * z;
    a22 += z * z;
    b0 += x * d;
    b1 += y * d;
    b2 += z * d;
    most = Math.max(most, Math.abs(d));
  }
  const c00 = a11 * a22 - a12 * a12, c01 = a02 * a12 - a01 * a22, c02 = a01 * a12 - a02 * a11;
  const det = a00 * c00 + a01 * c01 + a02 * c02;
  if (!(Math.abs(det) > 1e-18)) return null;
  const c11 = a00 * a22 - a02 * a02, c12 = a01 * a02 - a00 * a12, c22 = a00 * a11 - a01 * a01;
  let mx = (c00 * b0 + c01 * b1 + c02 * b2) / det;
  let my = (c01 * b0 + c11 * b1 + c12 * b2) / det;
  let mz = (c02 * b0 + c12 * b1 + c22 * b2) / det;
  const ml = Math.hypot(mx, my, mz);
  if (ml > MITER_LIMIT * most) {
    mx *= (MITER_LIMIT * most) / ml;
    my *= (MITER_LIMIT * most) / ml;
    mz *= (MITER_LIMIT * most) / ml;
  }
  return [mx, my, mz];
}

/**
 * How far and where each point moves for a depth of 1: its direction (see interpolatedNormals), but on a sharp edge or
 * corner of the input (faces bending by more than `creaseAngle` degrees) the point where the faces, each moved by 1
 * along its own normal, meet. Moved along the mean of both sides by only 1, a point on a box's edge inside a letter
 * went in by 0.7 on each face and sideways past its neighbours on either face, which lie closer to the edge than
 * that: the floor folded over the edge. The meeting point solves m·n = 1 for each side's normal n (least squares
 * for more than three sides).
 */
export function creaseMoves(base: { vertices: Float64Array; indices: Uint32Array }, mesh: SurfaceMesh, directions: Float64Array, creaseAngle: number) {
  const fn = surfaceFaceNormals(base);
  const limit = Math.cos((creaseAngle * Math.PI) / 180);
  const v = mesh.vertices, I = mesh.indices;
  const n = v.length / 3;
  const out = Float64Array.from(directions);
  // Only points with input faces on both sides of a sharp edge: a first pass finds them cheaply.
  const first = new Int32Array(n).fill(-1);
  const sharp = new Uint8Array(n);
  for (let t = 0; t < I.length; t += 1) {
    const i = I[t], P = mesh.parents[(t - (t % 3)) / 3];
    if (first[i] < 0) first[i] = P;
    else if (first[i] !== P && !sharp[i]) {
      const Q = first[i];
      if (fn[P * 3] * fn[Q * 3] + fn[P * 3 + 1] * fn[Q * 3 + 1] + fn[P * 3 + 2] * fn[Q * 3 + 2] < limit) sharp[i] = 1;
    }
  }
  // Their input faces, each once.
  const faces = new Map<number, Set<number>>();
  for (let t = 0; t < I.length; t += 1) {
    const i = I[t];
    if (!sharp[i]) continue;
    let set = faces.get(i);
    if (!set) faces.set(i, (set = new Set()));
    set.add(mesh.parents[(t - (t % 3)) / 3]);
  }
  for (const [i, set] of faces) {
    // Sides: the faces grouped by normal (within the crease angle of a group's first face), their normals summed.
    const list: number[] = [];
    for (const P of set) {
      let k = 0;
      for (; k < list.length; k += 4) {
        const R = list[k];
        if (fn[P * 3] * fn[R * 3] + fn[P * 3 + 1] * fn[R * 3 + 1] + fn[P * 3 + 2] * fn[R * 3 + 2] >= limit) break;
      }
      if (k >= list.length) list.push(P, 0, 0, 0);
      list[k + 1] += fn[P * 3];
      list[k + 2] += fn[P * 3 + 1];
      list[k + 3] += fn[P * 3 + 2];
    }
    if (list.length < 8) continue;
    // Least squares: (sum n nᵀ + eps) m = sum n, over each side's unit mean normal.
    let a00 = 1e-9, a01 = 0, a02 = 0, a11 = 1e-9, a12 = 0, a22 = 1e-9, b0 = 0, b1 = 0, b2 = 0;
    for (let k = 0; k < list.length; k += 4) {
      const l = Math.hypot(list[k + 1], list[k + 2], list[k + 3]);
      if (l === 0) continue;
      const x = list[k + 1] / l, y = list[k + 2] / l, z = list[k + 3] / l;
      a00 += x * x;
      a01 += x * y;
      a02 += x * z;
      a11 += y * y;
      a12 += y * z;
      a22 += z * z;
      b0 += x;
      b1 += y;
      b2 += z;
    }
    const c00 = a11 * a22 - a12 * a12, c01 = a02 * a12 - a01 * a22, c02 = a01 * a12 - a02 * a11;
    const det = a00 * c00 + a01 * c01 + a02 * c02;
    if (!(Math.abs(det) > 1e-18)) continue;
    const c11 = a00 * a22 - a02 * a02, c12 = a01 * a02 - a00 * a12, c22 = a00 * a11 - a01 * a01;
    let mx = (c00 * b0 + c01 * b1 + c02 * b2) / det;
    let my = (c01 * b0 + c11 * b1 + c12 * b2) / det;
    let mz = (c02 * b0 + c12 * b1 + c22 * b2) / det;
    const ml = Math.hypot(mx, my, mz);
    // Against the point's own direction: something odd (a sheet folded back on itself); keep the direction.
    if (!(ml > 0) || mx * directions[i * 3] + my * directions[i * 3 + 1] + mz * directions[i * 3 + 2] <= 0) continue;
    if (ml > MITER_LIMIT) {
      mx *= MITER_LIMIT / ml;
      my *= MITER_LIMIT / ml;
      mz *= MITER_LIMIT / ml;
    }
    out[i * 3] = mx;
    out[i * 3 + 1] = my;
    out[i * 3 + 2] = mz;
  }
  return out;
}
