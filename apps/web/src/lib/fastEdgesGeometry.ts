import * as THREE from "three";

const PRECISION = 10 ** 4;

/**
 * THREE.EdgesGeometry, line for line, with numbers where it builds a text key for every corner
 * and every edge. The same lines in the same order come out (tests/unit/fastEdgesGeometry.test.ts);
 * drawing the edges of a cut through an imported 100,000-triangle mesh took half a second of the
 * main thread with the text keys.
 *
 * Corners are the same when they round to the same 1/10,000, as three.js has it. An edge seen from
 * both of its triangles is drawn when they meet at `thresholdAngle` degrees or more; an edge of
 * one triangle only is drawn always. Geometry this does not read plainly (interleaved or
 * normalized positions) goes to three.js itself.
 */
export function fastEdgesGeometry(geometry: THREE.BufferGeometry, thresholdAngle = 1): THREE.EdgesGeometry {
  const positionAttr = geometry.getAttribute("position") as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  if (!positionAttr || "isInterleavedBufferAttribute" in positionAttr || positionAttr.normalized || positionAttr.itemSize !== 3) {
    return new THREE.EdgesGeometry(geometry, thresholdAngle);
  }
  const thresholdDot = Math.cos(THREE.MathUtils.DEG2RAD * thresholdAngle);
  const indexAttr = geometry.getIndex();
  const indexCount = indexAttr ? indexAttr.count : positionAttr.count;
  const corner = cornerIds(positionAttr);
  const posArr = positionAttr.array;
  const idxArr = indexAttr ? indexAttr.array : null;

  const triCount = Math.floor(indexCount / 3);
  const table = createEdgeTable(Math.max(16, triCount + (triCount >>> 1) + 16));
  const vertices: number[] = [];
  const indexArr = [0, 0, 0];
  const ids = [0, 0, 0];
  for (let i = 0; i < indexCount; i += 3) {
    const i0 = idxArr ? idxArr[i] : i;
    const i1 = idxArr ? idxArr[i + 1] : i + 1;
    const i2 = idxArr ? idxArr[i + 2] : i + 2;
    const id0 = corner.ids[i0];
    const id1 = corner.ids[i1];
    const id2 = corner.ids[i2];
    // Degenerate triangles are skipped.
    if (id0 === id1 || id1 === id2 || id2 === id0) continue;
    indexArr[0] = i0;
    indexArr[1] = i1;
    indexArr[2] = i2;
    ids[0] = id0;
    ids[1] = id1;
    ids[2] = id2;
    const p0 = i0 * 3, p1 = i1 * 3, p2 = i2 * 3;
    const ax = posArr[p0], ay = posArr[p0 + 1], az = posArr[p0 + 2];
    const bx = posArr[p1], by = posArr[p1 + 1], bz = posArr[p1 + 2];
    const cx = posArr[p2], cy = posArr[p2 + 1], cz = posArr[p2 + 2];
    // Same normal calculation as THREE.Triangle.getNormal: (c - b) x (a - b), normalized.
    const cbX = cx - bx, cbY = cy - by, cbZ = cz - bz;
    const abX = ax - bx, abY = ay - by, abZ = az - bz;
    let nx = cbY * abZ - cbZ * abY;
    let ny = cbZ * abX - cbX * abZ;
    let nz = cbX * abY - cbY * abX;
    const lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq > 0) {
      const invLen = 1 / Math.sqrt(lenSq);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
    } else {
      nx = 0;
      ny = 0;
      nz = 0;
    }
    for (let j = 0; j < 3; j += 1) {
      const jNext = j === 2 ? 0 : j + 1;
      const aId = ids[j];
      const bId = ids[jNext];
      const rev = findEdge(table, bId, aId);
      if (rev !== -1 && table.state[rev] === 1) {
        if (nx * table.nx[rev] + ny * table.ny[rev] + nz * table.nz[rev] <= thresholdDot) {
          const v0 = indexArr[j] * 3;
          const v1 = indexArr[jNext] * 3;
          vertices.push(posArr[v0], posArr[v0 + 1], posArr[v0 + 2], posArr[v1], posArr[v1 + 1], posArr[v1 + 2]);
        }
        table.state[rev] = 2;
      } else if (findEdge(table, aId, bId) === -1) {
        insertEdge(table, aId, bId, indexArr[j], indexArr[jNext], nx, ny, nz);
      }
    }
  }
  for (let e = 0; e < table.count; e += 1) {
    if (table.state[e] !== 1) continue;
    const v0 = table.idx0[e] * 3;
    const v1 = table.idx1[e] * 3;
    vertices.push(posArr[v0], posArr[v0 + 1], posArr[v0 + 2], posArr[v1], posArr[v1 + 1], posArr[v1 + 2]);
  }

  const edges = new THREE.EdgesGeometry(null, thresholdAngle);
  // What three.js would note there; nothing in layerling reads it.
  (edges.parameters as { geometry: THREE.BufferGeometry | null }).geometry = geometry;
  edges.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  return edges;
}

type EdgeTable = {
  buckets: Int32Array;
  mask: number;
  count: number;
  capacity: number;
  keyA: Int32Array;
  keyB: Int32Array;
  idx0: Int32Array;
  idx1: Int32Array;
  nx: Float64Array;
  ny: Float64Array;
  nz: Float64Array;
  state: Uint8Array;
};

function edgeHash(a: number, b: number): number {
  let h = Math.imul(a ^ 0x9e3779b1, 0x85ebca6b) ^ Math.imul(b ^ 0xc2b2ae35, 0x27d4eb2d);
  h ^= h >>> 16;
  return h;
}

function createEdgeTable(initialEntries: number): EdgeTable {
  let bucketCap = 32;
  while (bucketCap < initialEntries * 2) bucketCap <<= 1;
  return {
    buckets: new Int32Array(bucketCap).fill(-1),
    mask: bucketCap - 1,
    count: 0,
    capacity: initialEntries,
    keyA: new Int32Array(initialEntries),
    keyB: new Int32Array(initialEntries),
    idx0: new Int32Array(initialEntries),
    idx1: new Int32Array(initialEntries),
    nx: new Float64Array(initialEntries),
    ny: new Float64Array(initialEntries),
    nz: new Float64Array(initialEntries),
    state: new Uint8Array(initialEntries),
  };
}

function findEdge(t: EdgeTable, a: number, b: number): number {
  let slot = edgeHash(a, b) & t.mask;
  const buckets = t.buckets;
  const keyA = t.keyA;
  const keyB = t.keyB;
  for (;;) {
    const entry = buckets[slot];
    if (entry === -1) return -1;
    if (keyA[entry] === a && keyB[entry] === b) return entry;
    slot = (slot + 1) & t.mask;
  }
}

function insertEdge(t: EdgeTable, a: number, b: number, i0: number, i1: number, nx: number, ny: number, nz: number): void {
  if (t.count === t.capacity) {
    const nextCap = t.capacity * 2;
    const growI32 = (src: Int32Array) => { const dst = new Int32Array(nextCap); dst.set(src); return dst; };
    const growF64 = (src: Float64Array) => { const dst = new Float64Array(nextCap); dst.set(src); return dst; };
    t.keyA = growI32(t.keyA);
    t.keyB = growI32(t.keyB);
    t.idx0 = growI32(t.idx0);
    t.idx1 = growI32(t.idx1);
    t.nx = growF64(t.nx);
    t.ny = growF64(t.ny);
    t.nz = growF64(t.nz);
    const nextState = new Uint8Array(nextCap);
    nextState.set(t.state);
    t.state = nextState;
    t.capacity = nextCap;
  }
  if ((t.count + 1) * 2 > t.buckets.length) {
    const nextBuckets = new Int32Array(t.buckets.length * 2).fill(-1);
    const nextMask = nextBuckets.length - 1;
    for (let e = 0; e < t.count; e += 1) {
      let slot = edgeHash(t.keyA[e], t.keyB[e]) & nextMask;
      while (nextBuckets[slot] !== -1) slot = (slot + 1) & nextMask;
      nextBuckets[slot] = e;
    }
    t.buckets = nextBuckets;
    t.mask = nextMask;
  }
  const e = t.count++;
  t.keyA[e] = a;
  t.keyB[e] = b;
  t.idx0[e] = i0;
  t.idx1[e] = i1;
  t.nx[e] = nx;
  t.ny[e] = ny;
  t.nz[e] = nz;
  t.state[e] = 1;
  let slot = edgeHash(a, b) & t.mask;
  while (t.buckets[slot] !== -1) slot = (slot + 1) & t.mask;
  t.buckets[slot] = e;
}

/**
 * fastEdgesGeometry at the first of `thresholds` whose lines are no more than `limit` pieces, or at the last one,
 * with the corners and edges worked out once instead of once per threshold. Which edges meet a partner, and in
 * which order, does not hang on the threshold, only whether a pair is drawn: so every pair is kept with how its
 * two faces meet, and the lines come out as fastEdgesGeometry draws them at the threshold chosen, piece for piece.
 * Geometry fastEdgesGeometry hands to three.js gives null: the caller then asks threshold by threshold.
 */
export function fastCalmEdgesGeometry(geometry: THREE.BufferGeometry, thresholds: readonly number[], limit: number): { edges: THREE.EdgesGeometry; threshold: number } | null {
  const positionAttr = geometry.getAttribute("position") as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
  if (!thresholds.length || !positionAttr || "isInterleavedBufferAttribute" in positionAttr || positionAttr.normalized || positionAttr.itemSize !== 3) return null;
  const indexAttr = geometry.getIndex();
  const indexCount = indexAttr ? indexAttr.count : positionAttr.count;
  const corner = cornerIds(positionAttr);
  const posArr = positionAttr.array;
  const idxArr = indexAttr ? indexAttr.array : null;

  const triCount = Math.floor(indexCount / 3);
  const table = createEdgeTable(Math.max(16, triCount + (triCount >>> 1) + 16));
  // Every edge met from both sides, in the order fastEdgesGeometry would draw it: its two positions and the dot of
  // the two normals, which is what the threshold is held against.
  let pairFrom = new Int32Array(1024);
  let pairTo = new Int32Array(1024);
  let pairDot = new Float64Array(1024);
  let pairs = 0;
  const indexArr = [0, 0, 0];
  const ids = [0, 0, 0];
  for (let i = 0; i < indexCount; i += 3) {
    const i0 = idxArr ? idxArr[i] : i;
    const i1 = idxArr ? idxArr[i + 1] : i + 1;
    const i2 = idxArr ? idxArr[i + 2] : i + 2;
    const id0 = corner.ids[i0];
    const id1 = corner.ids[i1];
    const id2 = corner.ids[i2];
    if (id0 === id1 || id1 === id2 || id2 === id0) continue;
    indexArr[0] = i0;
    indexArr[1] = i1;
    indexArr[2] = i2;
    ids[0] = id0;
    ids[1] = id1;
    ids[2] = id2;
    const p0 = i0 * 3, p1 = i1 * 3, p2 = i2 * 3;
    const ax = posArr[p0], ay = posArr[p0 + 1], az = posArr[p0 + 2];
    const bx = posArr[p1], by = posArr[p1 + 1], bz = posArr[p1 + 2];
    const cx = posArr[p2], cy = posArr[p2 + 1], cz = posArr[p2 + 2];
    const cbX = cx - bx, cbY = cy - by, cbZ = cz - bz;
    const abX = ax - bx, abY = ay - by, abZ = az - bz;
    let nx = cbY * abZ - cbZ * abY;
    let ny = cbZ * abX - cbX * abZ;
    let nz = cbX * abY - cbY * abX;
    const lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq > 0) {
      const invLen = 1 / Math.sqrt(lenSq);
      nx *= invLen;
      ny *= invLen;
      nz *= invLen;
    } else {
      nx = 0;
      ny = 0;
      nz = 0;
    }
    for (let j = 0; j < 3; j += 1) {
      const jNext = j === 2 ? 0 : j + 1;
      const aId = ids[j];
      const bId = ids[jNext];
      const rev = findEdge(table, bId, aId);
      if (rev !== -1 && table.state[rev] === 1) {
        if (pairs === pairFrom.length) {
          const grow = pairs * 2;
          const from = new Int32Array(grow); from.set(pairFrom); pairFrom = from;
          const to = new Int32Array(grow); to.set(pairTo); pairTo = to;
          const dot = new Float64Array(grow); dot.set(pairDot); pairDot = dot;
        }
        pairFrom[pairs] = indexArr[j];
        pairTo[pairs] = indexArr[jNext];
        pairDot[pairs] = nx * table.nx[rev] + ny * table.ny[rev] + nz * table.nz[rev];
        pairs += 1;
        table.state[rev] = 2;
      } else if (findEdge(table, aId, bId) === -1) {
        insertEdge(table, aId, bId, indexArr[j], indexArr[jNext], nx, ny, nz);
      }
    }
  }
  let open = 0;
  for (let e = 0; e < table.count; e += 1) if (table.state[e] === 1) open += 1;

  let chosen = thresholds[thresholds.length - 1];
  let chosenDot = Math.cos(THREE.MathUtils.DEG2RAD * chosen);
  for (const threshold of thresholds) {
    const thresholdDot = Math.cos(THREE.MathUtils.DEG2RAD * threshold);
    let count = open;
    for (let pair = 0; pair < pairs; pair += 1) if (pairDot[pair] <= thresholdDot) count += 1;
    if (count <= limit) {
      chosen = threshold;
      chosenDot = thresholdDot;
      break;
    }
  }

  const vertices: number[] = [];
  for (let pair = 0; pair < pairs; pair += 1) {
    // A pair whose angle could not be read (NaN) is left out, as it was counted above and as fastEdgesGeometry does (round 23).
    if (!(pairDot[pair] <= chosenDot)) continue;
    const v0 = pairFrom[pair] * 3;
    const v1 = pairTo[pair] * 3;
    vertices.push(posArr[v0], posArr[v0 + 1], posArr[v0 + 2], posArr[v1], posArr[v1 + 1], posArr[v1 + 2]);
  }
  for (let e = 0; e < table.count; e += 1) {
    if (table.state[e] !== 1) continue;
    const v0 = table.idx0[e] * 3;
    const v1 = table.idx1[e] * 3;
    vertices.push(posArr[v0], posArr[v0 + 1], posArr[v0 + 2], posArr[v1], posArr[v1 + 1], posArr[v1 + 2]);
  }
  const edges = new THREE.EdgesGeometry(null, chosen);
  (edges.parameters as { geometry: THREE.BufferGeometry | null }).geometry = geometry;
  edges.setAttribute("position", new THREE.Float32BufferAttribute(vertices, 3));
  return { edges, threshold: chosen };
}

/**
 * A number per position that is the same exactly when three.js's text key would be: the three
 * coordinates rounded to 1/10,000. Text keys treat -0 as 0 and NaN as NaN, and so does this.
 */
function cornerIds(positionAttr: THREE.BufferAttribute) {
  const count = positionAttr.count;
  const grid = new Float64Array(count * 3);
  for (let index = 0; index < count; index += 1) {
    grid[index * 3] = Math.round(positionAttr.getX(index) * PRECISION) + 0;
    grid[index * 3 + 1] = Math.round(positionAttr.getY(index) * PRECISION) + 0;
    grid[index * 3 + 2] = Math.round(positionAttr.getZ(index) * PRECISION) + 0;
  }
  let capacity = 1;
  while (capacity < count * 2) capacity <<= 1;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1);
  const tableIds = new Int32Array(capacity);
  const ids = new Int32Array(count);
  let next = 0;
  for (let index = 0; index < count; index += 1) {
    const x = grid[index * 3];
    const y = grid[index * 3 + 1];
    const z = grid[index * 3 + 2];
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
        tableIds[hash] = next;
        ids[index] = next;
        next += 1;
        break;
      }
      if (sameNumber(grid[entry * 3], x) && sameNumber(grid[entry * 3 + 1], y) && sameNumber(grid[entry * 3 + 2], z)) {
        ids[index] = tableIds[hash];
        break;
      }
      hash = (hash + 1) & mask;
    }
  }
  return { ids, count: Math.max(1, next) };
}

function hashPart(value: number) {
  return value !== value ? 0x7fc00000 : (value | 0) ^ ((value / 4294967296) | 0);
}

/** NaN meets NaN, as the text "NaN" meets itself. */
function sameNumber(a: number, b: number) {
  return a === b || (a !== a && b !== b);
}
