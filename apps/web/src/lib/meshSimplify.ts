import { MeshoptSimplifier } from "meshoptimizer/simplifier";
import { EdgeTable } from "@/lib/edgeTable";
import { weldFlatOnGrid } from "@/lib/gridWeld";

export type SimplifiedMesh = {
  /** Triangle soup, nine numbers per triangle, in the frame of the input. */
  positions: number[];
  triangleCount: number;
};

export type SimplifyOptions = {
  /**
   * Keeps sharp edges and the rims of holes where they are. Flat and gently curved areas still
   * lose most of their triangles, but a box edge stays straight and a bore stays as round as it
   * was. Off, the simplifier is free to round them off to reach the target.
   */
  keepEdges?: boolean;
};

/** A result this much above the asked count (plus a few triangles) has stopped short. */
const STOPPED_SHORT_MARGIN = 1.1;

/**
 * Whether the simplifier stopped well above the count asked for: kept edges, or holes and walls it
 * will not close, leave it no more to take, and the result then looks the same whatever is asked (#1335).
 */
export function simplifyStoppedShort(resultTriangles: number, targetTriangles: number) {
  return resultTriangles > targetTriangles * STOPPED_SHORT_MARGIN + 4;
}

/** Two faces meeting at more than this angle (degrees) make an edge to keep. */
export const SIMPLIFY_EDGE_ANGLE = 30;
/** With keepEdges, how far a round face may move, as a share of the mesh's largest extent (0.04 mm on an 80 mm part). */
const KEEP_EDGES_ERROR = 5e-4;
/** An edge point whose two edge lines turn by less than this (degrees) lies on a straight edge. */
const STRAIGHT_ANGLE = 1;

/**
 * Reduces a triangle soup to about `targetTriangles` triangles.
 *
 * An imported mesh lists every triangle with its own three corners. The
 * simplifier collapses edges, so corners at the same place are first welded
 * into one vertex - otherwise every triangle is an island and the surface
 * tears open. The result keeps the corners it was left with exactly where
 * they were; nothing is moved, so the body stays the size it was.
 *
 * The count is a target, not a promise: the simplifier stops early rather
 * than change the topology (close a hole, merge two walls), and with
 * `keepEdges` rather than move a sharp edge or let a round face stray from its shape.
 * Triangles without area are left out first, and the target is held to what is left (#2163).
 */
export async function simplifyTrianglePositions(positions: ArrayLike<number>, targetTriangles: number, options: SimplifyOptions = {}): Promise<SimplifiedMesh> {
  const cornerCount = Math.floor(positions.length / 9) * 3;
  const sourceTriangles = cornerCount / 3;
  if (!Number.isFinite(targetTriangles)) {
    return { positions: Array.from(positions).slice(0, cornerCount * 3), triangleCount: sourceTriangles };
  }
  const target = Math.max(4, Math.min(sourceTriangles, Math.round(targetTriangles)));
  if (sourceTriangles <= 4 || target >= sourceTriangles) {
    return { positions: Array.from(positions).slice(0, cornerCount * 3), triangleCount: sourceTriangles };
  }

  await MeshoptSimplifier.ready;
  return simplifySource(readSource(positions), targetTriangles, options);
}

/**
 * A mesh as the simplifier takes it, read once: its corners welded, and what each way of simplifying makes of them
 * first (splitAtEdges, compacted). None of it depends on the count asked for, and for a large mesh it is most of the
 * work: at every rest of the slider it was all done again.
 */
type SimplifySource = {
  positions: ArrayLike<number>;
  cornerCount: number;
  vertices: Float32Array;
  welded: number[];
  edges?: ReturnType<typeof splitAtEdges>;
  plain?: ReturnType<typeof compacted>;
};

function edgeCounts(indices: readonly number[]) {
  const edges = new EdgeTable(indices.length);
  const uses = new Uint8Array(edges.capacity);
  let boundary = 0;
  let nonManifold = 0;
  for (let i = 0; i + 2 < indices.length; i += 3) {
    const a = indices[i];
    const b = indices[i + 1];
    const c = indices[i + 2];
    if (a === b || b === c || a === c) continue;
    for (let side = 0; side < 3; side += 1) {
      const p = side === 0 ? a : side === 1 ? b : c;
      const q = side === 0 ? b : side === 1 ? c : a;
      const slot = edges.slot(p, q);
      const count = uses[slot];
      if (count === 0) {
        uses[slot] = 1;
        boundary += 1;
      } else if (count === 1) {
        uses[slot] = 2;
        boundary -= 1;
      } else if (count === 2) {
        uses[slot] = 3;
        nonManifold += 1;
      }
    }
  }
  return { boundary, nonManifold };
}

function readSource(positions: ArrayLike<number>): SimplifySource {
  const cornerCount = Math.floor(positions.length / 9) * 3;
  const vertices = new Float32Array(cornerCount * 3);
  let allFinite = true;
  for (let index = 0; index < vertices.length; index += 1) {
    const value = positions[index];
    if (!Number.isFinite(value)) {
      allFinite = false;
      break;
    }
    vertices[index] = value;
  }
  if (!allFinite) {
    const clean: number[] = [];
    for (let base = 0; base + 8 < cornerCount * 3; base += 9) {
      let ok = true;
      for (let k = 0; k < 9; k += 1) {
        if (!Number.isFinite(positions[base + k])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;
      for (let k = 0; k < 9; k += 1) clean.push(positions[base + k]);
    }
    return readSource(clean);
  }

  // weld[corner] is the first corner at the same place: the welded index buffer.
  const weld = MeshoptSimplifier.generatePositionRemap(vertices, 3);
  const welded: number[] = [];
  for (let corner = 0; corner < cornerCount; corner += 3) {
    const a = weld[corner];
    const b = weld[corner + 1];
    const c = weld[corner + 2];
    // A triangle folded onto a line or a point has no area to keep.
    if (a !== b && b !== c && a !== c) welded.push(a, b, c);
  }

  // Exact float32 hashing leaves UV/revolution seams unwelded when corners differ by floating-point
  // noise (e.g. -0 vs +0 or sin(2*pi) vs 0), causing simplification to tear open a closed body.
  // Only when exact welding leaves open boundary edges, retry with the spatial grid tolerance used
  // by analyzeTriangleSoup and adopt it only if it closes open edges without adding non-manifold ones.
  const exactEdges = edgeCounts(welded);
  if (exactEdges.boundary > 0 && welded.length > 0) {
    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let i = 0; i < welded.length; i += 1) {
      const o = welded[i] * 3;
      const x = vertices[o], y = vertices[o + 1], z = vertices[o + 2];
      if (x < minX) minX = x; if (x > maxX) maxX = x;
      if (y < minY) minY = y; if (y > maxY) maxY = y;
      if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
    }
    const largest = Math.max(maxX - minX, maxY - minY, maxZ - minZ);
    const quantization = Math.max(largest * 1e-7, 1e-9);
    const { ids, first } = weldFlatOnGrid(vertices, quantization);
    const gridWelded: number[] = [];
    for (let corner = 0; corner < cornerCount; corner += 3) {
      const a = first[ids[corner]];
      const b = first[ids[corner + 1]];
      const c = first[ids[corner + 2]];
      if (a !== b && b !== c && a !== c) gridWelded.push(a, b, c);
    }
    const gridEdges = edgeCounts(gridWelded);
    if (gridEdges.boundary < exactEdges.boundary && gridEdges.nonManifold <= exactEdges.nonManifold) {
      return { positions, cornerCount, vertices, welded: gridWelded };
    }
  }

  return { positions, cornerCount, vertices, welded };
}

const keptSources = new Map<number, SimplifySource>();

/**
 * simplifyTrianglePositions for a mesh that is asked about again and again (the panel's slider): read under `key`
 * the first time, found there afterwards, when `positions` may be left out. One mesh is kept, the last one. Without
 * the positions and with nothing kept under the key, the answer is `missing` and the caller sends them.
 */
export async function simplifyKeptSource(key: number, positions: ArrayLike<number> | undefined, targetTriangles: number, options: SimplifyOptions = {}): Promise<SimplifiedMesh | { missing: true }> {
  let source = keptSources.get(key);
  if (!source) {
    if (!positions) return { missing: true };
    await MeshoptSimplifier.ready;
    source = readSource(positions);
    keptSources.clear();
    keptSources.set(key, source);
  }
  return simplifySource(source, targetTriangles, options);
}

/** The mesh kept for the panel is let go (the panel closed). */
export function forgetSimplifySources() {
  keptSources.clear();
}

function simplifySource(source: SimplifySource, targetTriangles: number, options: SimplifyOptions): SimplifiedMesh {
  const { positions, cornerCount, vertices, welded } = source;
  const sourceTriangles = cornerCount / 3;
  if (!Number.isFinite(targetTriangles)) {
    return { positions: Array.from(positions).slice(0, cornerCount * 3), triangleCount: sourceTriangles };
  }
  const target = Math.max(4, Math.min(sourceTriangles, Math.round(targetTriangles)));
  if (sourceTriangles <= 4 || target >= sourceTriangles) {
    return { positions: Array.from(positions).slice(0, cornerCount * 3), triangleCount: sourceTriangles };
  }
  // The simplifier refuses a target above the triangles it is given: with the ones without area gone, a target
  // just below the soup's count can be more than is left (#2163). Then there is nothing to take but those.
  const weldedTriangles = welded.length / 3;
  if (target >= weldedTriangles) {
    const result = new Array<number>(welded.length * 3);
    for (let index = 0; index < welded.length; index += 1) {
      const source = welded[index] * 3;
      result[index * 3] = positions[source];
      result[index * 3 + 1] = positions[source + 1];
      result[index * 3 + 2] = positions[source + 2];
    }
    return { positions: result, triangleCount: weldedTriangles };
  }

  const prepared = options.keepEdges ? (source.edges ??= splitAtEdges(welded, vertices)) : (source.plain ??= compacted(welded, vertices));
  const [kept] = options.keepEdges
    // Round faces may only move by a small share of the mesh's size: a bore stays a fine cylinder, not a few wide
    // strips across it, and flat faces, which lose nothing by it, still lose most of their triangles.
    ? MeshoptSimplifier.simplifyWithAttributes(prepared.indices, prepared.vertices, 3, new Float32Array(0), 0, [], prepared.lock, target * 3, KEEP_EDGES_ERROR)
    // The error bound is relative to the size of the mesh; 1 lets the triangle
    // count alone decide where to stop.
    : MeshoptSimplifier.simplify(prepared.indices, prepared.vertices, 3, target * 3, 1);

  // Each corner as the welded point it stands for: the split copies of a sharp edge's points are one point again.
  const points = new Uint32Array(kept.length);
  for (let index = 0; index < kept.length; index += 1) points[index] = prepared.sourceOfVertex[kept[index]];
  const triangles = trianglesWithoutFlaps(points);
  const result = new Array<number>(triangles.length * 9);
  triangles.forEach((triangle, at) => {
    for (let corner = 0; corner < 3; corner += 1) {
      const source = points[triangle * 3 + corner] * 3;
      result[at * 9 + corner * 3] = positions[source];
      result[at * 9 + corner * 3 + 1] = positions[source + 1];
      result[at * 9 + corner * 3 + 2] = positions[source + 2];
    }
  });
  return { positions: result, triangleCount: triangles.length };
}

/**
 * The triangles to keep, without the flaps the simplifier can leave (#1562): two triangles on the same three
 * points, facing opposite ways. A collapse in a tight spot folds the surface back onto itself like that, and the
 * edge where the flap hangs then has four triangles - an open or non-manifold mesh that Offset, Hollow and the
 * other tools refuse. The two hold no volume between them, so taking both away closes the surface again.
 */
export function trianglesWithoutFlaps(points: Uint32Array): number[] {
  const triangleCount = points.length / 3;
  // The triangles not yet paired off, by their three points in the order they turn, starting at the lowest: chains
  // through flat tables, the newest first, instead of a Map with a text and a small list per triangle. This runs at
  // every stop of the slider, and the texts took a quarter of a second for 150,000 triangles.
  let buckets = 16;
  while (buckets < triangleCount * 2) buckets <<= 1;
  const mask = buckets - 1;
  const head = new Int32Array(buckets).fill(-1);
  const nextInChain = new Int32Array(triangleCount);
  const keyLowest = new Uint32Array(triangleCount);
  const keyNext = new Uint32Array(triangleCount);
  const keyLast = new Uint32Array(triangleCount);
  const bucketOf = (lowest: number, second: number, third: number) => {
    let hash = Math.imul(lowest, 0x9e3779b1);
    hash = Math.imul(hash ^ second, 0x85ebca6b);
    hash = Math.imul(hash ^ third, 0xc2b2ae35);
    hash ^= hash >>> 16;
    return hash & mask;
  };
  const flap = new Uint8Array(triangleCount);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const a = points[triangle * 3];
    const b = points[triangle * 3 + 1];
    const c = points[triangle * 3 + 2];
    if (a === b || b === c || a === c) {
      flap[triangle] = 1;
      continue;
    }
    const first = a < b ? (a < c ? 0 : 2) : (b < c ? 1 : 2);
    const lowest = first === 0 ? a : first === 1 ? b : c;
    const next = first === 0 ? b : first === 1 ? c : a;
    const last = first === 0 ? c : first === 1 ? a : b;
    // The same three points facing the other way turn the other way round. Of several such triangles the newest
    // still open is taken, as the list's last was; one already paired off is a flap and is passed over.
    let reversed = head[bucketOf(lowest, last, next)];
    while (reversed !== -1 && (flap[reversed] || keyLowest[reversed] !== lowest || keyNext[reversed] !== last || keyLast[reversed] !== next)) reversed = nextInChain[reversed];
    if (reversed !== -1) {
      flap[triangle] = 1;
      flap[reversed] = 1;
      continue;
    }
    const bucket = bucketOf(lowest, next, last);
    keyLowest[triangle] = lowest;
    keyNext[triangle] = next;
    keyLast[triangle] = last;
    nextInChain[triangle] = head[bucket];
    head[bucket] = triangle;
  }
  const kept: number[] = [];
  for (let triangle = 0; triangle < triangleCount; triangle += 1) if (!flap[triangle]) kept.push(triangle);
  return kept;
}

type PreparedMesh = {
  indices: Uint32Array;
  vertices: Float32Array;
  /** The corner of the soup each vertex stands for. */
  sourceOfVertex: Uint32Array;
  lock: Uint8Array | null;
};

/**
 * The welded mesh with only the corners triangles point at: the simplifier
 * takes two vertices at one place for a seam and will not collapse across it.
 */
function compacted(welded: number[], vertices: Float32Array): PreparedMesh {
  const indices = new Uint32Array(welded);
  const [compact, vertexCount] = MeshoptSimplifier.compactMesh(indices);
  const sourceOfVertex = new Uint32Array(vertexCount);
  const compactVertices = new Float32Array(vertexCount * 3);
  for (let corner = 0; corner < compact.length; corner += 1) {
    const vertex = compact[corner];
    if (vertex === 0xffffffff) continue;
    sourceOfVertex[vertex] = corner;
    compactVertices.set(vertices.subarray(corner * 3, corner * 3 + 3), vertex * 3);
  }
  return { indices, vertices: compactVertices, sourceOfVertex, lock: null };
}

/**
 * The welded mesh cut open along its sharp edges, with the corners that have to stay put locked.
 *
 * Where two faces meet at more than SIMPLIFY_EDGE_ANGLE, each side gets its own copy of the edge's
 * points. The simplifier takes such a pair for a seam: it only ever collapses a seam point along
 * the seam, onto the next point of the same edge, never across it into a face - so a sharp edge
 * can lose points only where it runs straight and keeps its line. A point where an edge bends (the
 * rim of a bore, every polygon corner of it), where edges meet (a box corner) or where one ends is
 * locked: it stays, and with it the roundness of the hole.
 */
function splitAtEdges(welded: number[], vertices: Float32Array): PreparedMesh {
  const triangleCount = welded.length / 3;
  const vertexCount = vertices.length / 3;
  const normals = new Float64Array(triangleCount * 3);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    const a = welded[triangle * 3] * 3;
    const b = welded[triangle * 3 + 1] * 3;
    const c = welded[triangle * 3 + 2] * 3;
    const ux = vertices[b] - vertices[a];
    const uy = vertices[b + 1] - vertices[a + 1];
    const uz = vertices[b + 2] - vertices[a + 2];
    const vx = vertices[c] - vertices[a];
    const vy = vertices[c + 1] - vertices[a + 1];
    const vz = vertices[c + 2] - vertices[a + 2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const length = Math.hypot(nx, ny, nz) || 1;
    normals[triangle * 3] = nx / length;
    normals[triangle * 3 + 1] = ny / length;
    normals[triangle * 3 + 2] = nz / length;
  }

  // The triangles on each edge, by its two welded ends, in the flat edge table: how many, and the first two.
  const edges = new EdgeTable(welded.length);
  const edgeUses = new Uint8Array(edges.capacity);
  const edgeFirst = new Int32Array(edges.capacity);
  const edgeSecond = new Int32Array(edges.capacity);
  for (let triangle = 0; triangle < triangleCount; triangle += 1) {
    for (let side = 0; side < 3; side += 1) {
      const slot = edges.slot(welded[triangle * 3 + side], welded[triangle * 3 + (side + 1) % 3]);
      if (edgeUses[slot] === 0) edgeFirst[slot] = triangle;
      else if (edgeUses[slot] === 1) edgeSecond[slot] = triangle;
      if (edgeUses[slot] < 3) edgeUses[slot] += 1;
    }
  }
  const creaseCos = Math.cos(SIMPLIFY_EDGE_ANGLE * Math.PI / 180);
  // 1 for a sharp edge. An open rim or an edge shared by more than two faces counts as sharp, too.
  const sharp = new Uint8Array(edges.capacity);
  for (let slot = 0; slot < edges.capacity; slot += 1) {
    if (edgeUses[slot] === 0) continue;
    if (edgeUses[slot] !== 2) {
      sharp[slot] = 1;
      continue;
    }
    const first = edgeFirst[slot];
    const second = edgeSecond[slot];
    const dot = normals[first * 3] * normals[second * 3]
      + normals[first * 3 + 1] * normals[second * 3 + 1]
      + normals[first * 3 + 2] * normals[second * 3 + 2];
    if (dot < creaseCos) sharp[slot] = 1;
  }

  // The triangles around each welded vertex, as offsets into one list.
  const start = new Uint32Array(vertexCount + 1);
  for (const vertex of welded) start[vertex + 1] += 1;
  for (let vertex = 0; vertex < vertexCount; vertex += 1) start[vertex + 1] += start[vertex];
  const fill = start.slice(0, vertexCount);
  const around = new Uint32Array(welded.length);
  for (let corner = 0; corner < welded.length; corner += 1) around[fill[welded[corner]]++] = Math.floor(corner / 3);

  // Each corner's vertex in the split mesh.
  const splitOfCorner = new Uint32Array(welded.length);
  const sourceOfVertex: number[] = [];
  const locked: number[] = [];
  let parent = new Int32Array(64);
  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };
  const straightCos = Math.cos(STRAIGHT_ANGLE * Math.PI / 180);
  // What is noted per neighbour and per group round one vertex, in lists used again for every vertex: a Map and two
  // Sets made anew for each of 150,000 vertices were a good part of the time. `seenFor` and `sharpFor` say for which
  // vertex a neighbour's note was written, so nothing has to be cleared.
  const seenFor = new Int32Array(vertexCount).fill(-1);
  const seenLocal = new Int32Array(vertexCount);
  const sharpFor = new Int32Array(vertexCount).fill(-1);
  const sharpNeighbours: number[] = [];
  let splitOfRoot = new Int32Array(64);
  const splits: number[] = [];
  for (let vertex = 0; vertex < vertexCount; vertex += 1) {
    const from = start[vertex];
    const to = start[vertex + 1];
    if (from === to) continue;
    if (parent.length < to - from) parent = new Int32Array((to - from) * 2);
    for (let local = 0; local < to - from; local += 1) parent[local] = local;
    // Triangles that share an edge that is not sharp lie on the same side of every sharp edge here.
    sharpNeighbours.length = 0;
    for (let local = 0; local < to - from; local += 1) {
      const triangle = around[from + local];
      for (let slot = 0; slot < 3; slot += 1) {
        const neighbour = welded[triangle * 3 + slot];
        if (neighbour === vertex) continue;
        if (sharp[edges.slot(vertex, neighbour)]) {
          if (sharpFor[neighbour] !== vertex) {
            sharpFor[neighbour] = vertex;
            sharpNeighbours.push(neighbour);
          }
          continue;
        }
        if (seenFor[neighbour] !== vertex) {
          seenFor[neighbour] = vertex;
          seenLocal[neighbour] = local;
        } else parent[find(local)] = find(seenLocal[neighbour]);
      }
    }
    if (splitOfRoot.length < to - from) splitOfRoot = new Int32Array((to - from) * 2);
    splitOfRoot.fill(-1, 0, to - from);
    splits.length = 0;
    for (let local = 0; local < to - from; local += 1) {
      const root = find(local);
      let split = splitOfRoot[root];
      if (split === -1) {
        split = sourceOfVertex.length;
        splitOfRoot[root] = split;
        splits.push(split);
        sourceOfVertex.push(vertex);
      }
      const triangle = around[from + local];
      for (let slot = 0; slot < 3; slot += 1) {
        if (welded[triangle * 3 + slot] === vertex) splitOfCorner[triangle * 3 + slot] = split;
      }
    }
    if (sharpNeighbours.length === 0 || straightThrough(vertex, sharpNeighbours, vertices, straightCos)) continue;
    for (const split of splits) locked.push(split);
  }

  const splitVertices = new Float32Array(sourceOfVertex.length * 3);
  sourceOfVertex.forEach((vertex, split) => splitVertices.set(vertices.subarray(vertex * 3, vertex * 3 + 3), split * 3));
  const lock = new Uint8Array(sourceOfVertex.length);
  for (const split of locked) lock[split] = 1;
  return { indices: splitOfCorner, vertices: splitVertices, sourceOfVertex: Uint32Array.from(sourceOfVertex), lock };
}

/** Whether a point lies in the middle of one straight sharp edge: two edge lines, in opposite directions. */
function straightThrough(vertex: number, neighbours: readonly number[], vertices: Float32Array, straightCos: number) {
  if (neighbours.length !== 2) return false;
  const [first, second] = neighbours;
  const direction = (other: number) => {
    const x = vertices[other * 3] - vertices[vertex * 3];
    const y = vertices[other * 3 + 1] - vertices[vertex * 3 + 1];
    const z = vertices[other * 3 + 2] - vertices[vertex * 3 + 2];
    const length = Math.hypot(x, y, z) || 1;
    return [x / length, y / length, z / length];
  };
  const a = direction(first);
  const b = direction(second);
  return a[0] * b[0] + a[1] * b[1] + a[2] * b[2] < -straightCos;
}
