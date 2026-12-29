import { EdgeTable } from "@/lib/edgeTable";
import { GridWelder } from "@/lib/gridWeld";
import { touchPlanesToCylinders } from "@/lib/meshSurfaceTouch";
import {
  type AnalyticSurface,
  perpendicularFrame as perpendicularFrameOf,
  dot,
  fitCone,
  fitCylinder,
  fitPlane,
  fitSlightCone,
  fitSphere,
  fitTorus,
  hypot3,
  maxDistance,
  maxOf,
  minOf,
  norm,
  refine,
  sameSurface,
  scale,
  sub,
  surfaceDistance,
  surfaceNormal,
  symmetricEigen,
  unit,
  type V3,
  cross,
  add,
} from "@/lib/meshSurfaceFit";

/*
 * A closed triangle mesh cut into the faces it was made of: each face a plane, cylinder, cone, sphere or torus, or,
 * where nothing fits, a flat piece of one or a few triangles (a facet). The corners of a CAD program's STL lie on its
 * surfaces, so a face is grown triangle by triangle for as long as all corners stay within a small tolerance of one
 * fitted surface.
 *
 * First the flat faces: triangles that lie in one plane to float accuracy, gathered across edges where the triangles
 * are coplanar. A flat piece of one or two triangles with only shallow creases round it may be a strip of a finely
 * divided cylinder: it is let go again for the next step. Then the curved faces: from a seed, a small patch of its
 * neighbours is fitted with each kind in turn (cylinder before cone before sphere before torus: the simplest that
 * fits), and the face grows across shallow creases while the corners fit, refitted as it grows. What is left becomes
 * flat pieces. Neighbouring faces of the same surface are merged, and last the seams are drawn between faces that run
 * into each other without a crease: each triangle there to the surface its corners lie on best.
 */

export type WeldedMesh = { points: V3[]; triangles: [number, number, number][] };

export type MeshRegion = {
  id: number;
  surface: AnalyticSurface;
  triangles: number[];
  /** A flat piece of a curved or freeform area rather than a real flat face (its creases are all shallow). */
  facet: boolean;
};

export type MeshSegmentation = {
  mesh: WeldedMesh;
  regions: MeshRegion[];
  regionOfTriangle: Int32Array;
  /** Across each of a triangle's three edges (a-b, b-c, c-a): the triangle on the other side. */
  neighbors: Int32Array;
  normals: V3[];
  areas: number[];
  tolerance: number;
  /** True when the search hit its time budget and stopped early, leaving remaining triangles as facets. */
  timedOut?: boolean;
  /** Somewhere a cone fits that is almost a cylinder and was not taken (SegmentationOptions.slightCones); looked for with `freeNumbers` or `noteSlightCones` only. */
  slightConeSeen?: boolean;
  /** Straight walls were taken for spheres or tori and are not any more (SegmentationOptions.straightWalls). */
  straightened?: boolean;
};

export type SegmentationOptions = {
  tolerance?: number;
  debug?: (message: string) => void;
  /**
   * Stop looking for curved faces after this long (the rest become facets); default no limit. Counted from the start,
   * and kept to by everything after it too: a face that is still growing stops where it is, and neighbouring faces
   * are only joined where that takes no fitting.
   */
  budgetMs?: number;
  /**
   * The end of everything, the flat faces and the joining too, counted from the start: what is not reached by then is
   * a facet for each triangle. A caller that gives the search a share of its time only says here when all of it is
   * up; default half a second after budgetMs.
   */
  finishMs?: number;
  /**
   * No saved edge or face number refers to the result (Make exact, the STEP export): a ring is then found whole where
   * its strips were a face each. Left out, every mesh comes out with the faces and the numbers it always had, which a
   * fillet saved on a mesh is found again by.
   */
  freeNumbers?: boolean;
  /**
   * Take cones of less than half a degree to the side too (a post that tapers by a hair), down to 0.06. Left out, they
   * are not, as on a mesh a little off its surfaces a cylinder passes for one; `slightConeSeen` then tells.
   */
  slightCones?: boolean;
  /**
   * Straight walls are no spheres and tori (bendsBothWays): the faces come out otherwise where there are such, and
   * `straightened` tells. Left out, every face is found as it always was; straightenWalls then makes them straight.
   */
  straightWalls?: boolean;
  /** Tell in `slightConeSeen` also without `freeNumbers`. The faces found are the same. */
  noteSlightCones?: boolean;
};

/**
 * Corners at the same place (to a tenth of a micrometre) become one point. With `closeSeams` also those of an open seam
 * that lie that close but on two sides of a grid line. Only where the body may get new edge numbers: the edge tool leaves
 * such a mesh to its sewing, as it always did.
 */
export function weldMesh(positions: ArrayLike<number>, indices?: ArrayLike<number>, closeSeams = false): WeldedMesh {
  const count = indices ? indices.length : Math.floor(positions.length / 3);
  // The corners numbered on the grid as they come, as a text of the three rounded numbers in a Map numbered them.
  const welder = new GridWelder(count);
  const points: V3[] = [];
  const idOf = (corner: number) => {
    const x = positions[corner * 3], y = positions[corner * 3 + 1], z = positions[corner * 3 + 2];
    const id = welder.id(Math.round(x * 1e4), Math.round(y * 1e4), Math.round(z * 1e4));
    if (welder.added) points.push([x, y, z]);
    return id;
  };
  const triangles: [number, number, number][] = [];
  for (let k = 0; k + 2 < count; k += 3) {
    const a = idOf(indices ? indices[k] : k), b = idOf(indices ? indices[k + 1] : k + 1), c = idOf(indices ? indices[k + 2] : k + 2);
    if (a !== b && b !== c && a !== c) triangles.push([a, b, c]);
  }
  return closeSeams ? closeStraddlingSeam(points, triangles, 1e-4) : { points, triangles };
}

/**
 * Merges open-edge vertices within `tolerance` when two seam corners landed on opposite sides of a 1e-4 mm grid line.
 * Returns `{ points, triangles }` untouched when every edge is already shared by two triangles or no open corners match.
 */
function closeStraddlingSeam(points: V3[], triangles: [number, number, number][], tolerance: number): WeldedMesh {
  if (triangles.length < 4) return { points, triangles };
  const edges = new EdgeTable(triangles.length * 3);
  const uses = new Uint8Array(edges.capacity);
  let open = 0;
  for (let t = 0; t < triangles.length; t += 1) {
    const tri = triangles[t];
    for (let k = 0; k < 3; k += 1) {
      const slot = edges.slot(tri[k], tri[(k + 1) % 3]);
      const u = uses[slot];
      if (u === 0) { uses[slot] = 1; open += 1; }
      else if (u === 1) { uses[slot] = 2; open -= 1; }
      else if (u === 2) { uses[slot] = 3; }
    }
  }
  if (open === 0) return { points, triangles };

  const onOpen = new Uint8Array(points.length);
  const loose: number[] = [];
  const note = (v: number) => {
    if (onOpen[v]) return;
    const p = points[v];
    if (!Number.isFinite(p[0]) || !Number.isFinite(p[1]) || !Number.isFinite(p[2])) return;
    onOpen[v] = 1;
    loose.push(v);
  };
  for (let t = 0; t < triangles.length; t += 1) {
    const tri = triangles[t];
    for (let k = 0; k < 3; k += 1) {
      const a = tri[k], b = tri[(k + 1) % 3];
      if (uses[edges.slot(a, b)] === 1) { note(a); note(b); }
    }
  }
  if (loose.length < 2) return { points, triangles };

  // Sort along the widest axis of the open vertices to avoid quadratic sweeps on flat seam planes.
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;
  for (const v of loose) {
    const [x, y, z] = points[v];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
    if (z < minZ) minZ = z; if (z > maxZ) maxZ = z;
  }
  const dx = maxX - minX, dy = maxY - minY, dz = maxZ - minZ;
  const axis = dx >= dy && dx >= dz ? 0 : dy >= dz ? 1 : 2;
  loose.sort((a, b) => points[a][axis] - points[b][axis]);

  const parent = new Int32Array(points.length);
  for (let i = 0; i < points.length; i += 1) parent[i] = i;
  const find = (v: number): number => {
    let r = v;
    while (parent[r] !== r) r = parent[r];
    while (parent[v] !== v) { const next = parent[v]; parent[v] = r; v = next; }
    return r;
  };
  let merged = false;
  for (let i = 0; i < loose.length; i += 1) {
    const vi = loose[i];
    const pi = points[vi];
    const limit = pi[axis] + tolerance;
    for (let j = i + 1; j < loose.length; j += 1) {
      const vj = loose[j];
      const pj = points[vj];
      if (pj[axis] > limit) break;
      if (Math.abs(pj[0] - pi[0]) <= tolerance && Math.abs(pj[1] - pi[1]) <= tolerance && Math.abs(pj[2] - pi[2]) <= tolerance) {
        const ra = find(vi), rb = find(vj);
        if (ra !== rb) {
          if (ra < rb) parent[rb] = ra;
          else parent[ra] = rb;
          merged = true;
        }
      }
    }
  }
  if (!merged) return { points, triangles };

  const remap = new Int32Array(points.length).fill(-1);
  const keptPoints: V3[] = [];
  const keptTriangles: [number, number, number][] = [];
  const mapVert = (v: number) => {
    const root = find(v);
    let id = remap[root];
    if (id === -1) {
      id = keptPoints.length;
      remap[root] = id;
      keptPoints.push(points[root]);
    }
    return id;
  };
  for (let t = 0; t < triangles.length; t += 1) {
    const [rawA, rawB, rawC] = triangles[t];
    const ra = find(rawA), rb = find(rawB), rc = find(rawC);
    if (ra === rb || rb === rc || ra === rc) continue;
    keptTriangles.push([mapVert(ra), mapVert(rb), mapVert(rc)]);
  }
  return { points: keptPoints, triangles: keptTriangles };
}

/** Each triangle's neighbour across each of its edges, or null when an edge is not shared by exactly two. */
function adjacency(mesh: WeldedMesh): Int32Array | null {
  const triangles = mesh.triangles;
  // Each edge's first side kept in a flat table; the second side meets it there, a third ends the search.
  const edges = new EdgeTable(triangles.length * 3);
  const firstSide = new Int32Array(edges.capacity);
  const sides = new Uint8Array(edges.capacity);
  const neighbors = new Int32Array(triangles.length * 3).fill(-1);
  let open = 0;
  for (let t = 0; t < triangles.length; t += 1) {
    const tri = triangles[t];
    for (let k = 0; k < 3; k += 1) {
      const slot = edges.slot(tri[k], tri[(k + 1) % 3]);
      if (sides[slot] === 0) {
        sides[slot] = 1;
        firstSide[slot] = t * 3 + k;
        open += 1;
      } else if (sides[slot] === 1) {
        sides[slot] = 2;
        const first = firstSide[slot];
        neighbors[first] = t;
        neighbors[t * 3 + k] = Math.floor(first / 3);
        open -= 1;
      } else {
        return null;
      }
    }
  }
  return open === 0 ? neighbors : null;
}

const DEG = Math.PI / 180;
/** What the normals of a sphere's or a torus's triangles lean out of one plane at least (their root mean square). */
const BOTH_WAYS = 0.5 * DEG;
/** Triangles this close in direction are coplanar: float noise on a flat face stays well below it. */
const COPLANAR_ANGLE = 0.1 * DEG;
/** Across a crease this sharp no curved face grows: a cylinder divided into fewer than about 8 is not one. */
const SMOOTH_ANGLE = 50 * DEG;
/** A triangle of a curved face faces this close to the surface's own normal at its middle. */
const NORMAL_SLACK = 35 * DEG;

/** Steps the first guess at a ring gets to come near enough: made from a narrow band, it has the tube right and the ring's own radius up to half too small. */
const RING_APPROACH = 8;

/** How far a corner may lie off its surface, unless told otherwise: float accuracy of an STL of this size, at least 2 µm. */
export function defaultTolerance(diagonal: number) {
  return Math.max(0.002, diagonal * 1e-5);
}

/** The diagonal of a welded mesh's bounding box. */
export function meshDiagonal(mesh: WeldedMesh) {
  if (mesh.points.length === 0) return 0;
  let lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const p of mesh.points) {
    lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[1]), Math.min(lo[2], p[2])];
    hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[1]), Math.max(hi[2], p[2])];
  }
  return norm(sub(hi, lo));
}

export function segmentMesh(mesh: WeldedMesh, options: SegmentationOptions = {}): MeshSegmentation | null {
  const T = mesh.triangles.length;
  if (T < 4) return null;
  const startedAt = Date.now();
  let timedOut = false;
  let slightConeSeen = false;
  // Patches it is looked for on. A figure has none on ten thousand of them; a tapered face showed after 350 at the latest.
  let slightConeLooks = (options.freeNumbers || options.noteSlightCones) && !options.slightCones ? 500 : 0;
  const overdue = () => {
    if (options.budgetMs !== undefined && Date.now() - startedAt > options.budgetMs) {
      timedOut = true;
      return true;
    }
    return false;
  };
  const finishMs = options.finishMs ?? (options.budgetMs === undefined ? undefined : options.budgetMs + 500);
  const late = () => {
    if (finishMs !== undefined && Date.now() - startedAt > finishMs) {
      timedOut = true;
      return true;
    }
    return false;
  };
  const neighbors = adjacency(mesh);
  if (!neighbors) return null;
  const P = mesh.points;
  const normals: V3[] = [];
  const areas: number[] = [];
  const centroids: V3[] = [];
  let lo: V3 = [Infinity, Infinity, Infinity], hi: V3 = [-Infinity, -Infinity, -Infinity];
  for (const p of P) {
    lo = [Math.min(lo[0], p[0]), Math.min(lo[1], p[1]), Math.min(lo[2], p[2])];
    hi = [Math.max(hi[0], p[0]), Math.max(hi[1], p[1]), Math.max(hi[2], p[2])];
  }
  const diagonal = norm(sub(hi, lo));
  const tolerance = options.tolerance ?? defaultTolerance(diagonal);
  for (const [a, b, c] of mesh.triangles) {
    const n = cross(sub(P[b], P[a]), sub(P[c], P[a]));
    areas.push(norm(n) / 2);
    normals.push(unit(n));
    centroids.push(scale(add(add(P[a], P[b]), P[c]), 1 / 3));
  }
  const totalArea = areas.reduce((sum, a) => sum + a, 0);
  /**
   * The most a mesher lets a triangle stand off a curved surface it divides: 0.4 mm on a part of 50 mm, as two fused
   * spheres of 10 mm meshed in 662 triangles have them 0.3 mm off (PR #2048). Small features on large parts keep the
   * 0.5 mm cap; only surfaces whose own radius makes their chord sag larger may exceed it, up to 0.8% of the diagonal.
   */
  const maxChordLimit = Math.max(tolerance * 5, diagonal * 0.008);
  const baseChordLimit = Math.min(maxChordLimit, Math.max(tolerance * 5, 0.5));
  const chordLimitFor = (s: AnalyticSurface, t: number) => {
    const r = chordRadiusOf(s, mesh.triangles[t], P);
    return r > 0 ? Math.max(baseChordLimit, Math.min(maxChordLimit, r * 0.04)) : baseChordLimit;
  };
  const creases = new Float64Array(T * 3);
  const edgeLengths = new Float64Array(T * 3);
  for (let t = 0; t < T; t += 1) {
    const tri = mesh.triangles[t];
    const nt = normals[t];
    const base = t * 3;
    for (let k = 0; k < 3; k += 1) {
      const o = neighbors[base + k];
      creases[base + k] = Math.acos(Math.max(-1, Math.min(1, dot(nt, normals[o]))));
      edgeLengths[base + k] = norm(sub(P[tri[k]], P[tri[(k + 1) % 3]]));
    }
  }
  const crease = (t: number, k: number) => creases[t * 3 + k];
  const regionOfTriangle = new Int32Array(T).fill(-1);
  const regions: MeshRegion[] = [];
  const vertStamp = new Int32Array(P.length);
  const vertSlot = new Int32Array(P.length);
  let nextVertStamp = 0;
  const cornersOf = (tris: Iterable<number>) => {
    nextVertStamp += 1;
    const stamp = nextVertStamp;
    const out: V3[] = [];
    for (const t of tris) {
      const tri = mesh.triangles[t];
      for (let k = 0; k < 3; k += 1) {
        const v = tri[k];
        if (vertStamp[v] !== stamp) {
          vertStamp[v] = stamp;
          out.push(P[v]);
        }
      }
    }
    return out;
  };
  const triStamp = new Int32Array(T);
  let nextTriStamp = 0;

  // 1. Flat faces: grown across coplanar edges, every corner within the tolerance of the plane fitted so far.
  const growPlane = (seed: number, free: (t: number) => boolean, angle: number) => {
    nextTriStamp += 1;
    const stamp = nextTriStamp;
    const tris = [seed];
    triStamp[seed] = stamp;
    let plane = fitPlane(cornersOf(tris));
    let fittedAt = 1;
    const cosLimit = Math.cos(Math.max(angle, COPLANAR_ANGLE) * 2);
    for (let i = 0; i < tris.length; i += 1) {
      const t = tris[i];
      for (let k = 0; k < 3; k += 1) {
        const o = neighbors[t * 3 + k];
        if (triStamp[o] === stamp || !free(o) || creases[t * 3 + k] > angle) continue;
        if (Math.abs(dot(normals[o], plane.normal)) < cosLimit) continue;
        const ot = mesh.triangles[o];
        if (
          Math.abs(surfaceDistance(plane, P[ot[0]])) > tolerance
          || Math.abs(surfaceDistance(plane, P[ot[1]])) > tolerance
          || Math.abs(surfaceDistance(plane, P[ot[2]])) > tolerance
        ) continue;
        triStamp[o] = stamp;
        tris.push(o);
        if (tris.length > fittedAt * 1.5 + 2) {
          const corners = cornersOf(tris);
          const refit = fitPlane(corners);
          if (maxDistance(refit, corners) <= tolerance) plane = refit;
          fittedAt = tris.length;
        }
      }
    }
    return { tris, plane };
  };
  const addRegion = (surface: AnalyticSurface, tris: number[], facet: boolean) => {
    const id = regions.length;
    regions.push({ id, surface, triangles: tris, facet });
    for (const t of tris) regionOfTriangle[t] = id;
    return id;
  };
  const byArea = [...Array(T).keys()].sort((a, b) => areas[b] - areas[a]);
  const tentative = new Set<number>();
  let asked = 0;
  for (const seed of byArea) {
    if (regionOfTriangle[seed] >= 0) continue;
    if ((asked += 1) % 256 === 0 && late()) break;
    const { tris, plane } = growPlane(seed, (t) => regionOfTriangle[t] < 0, COPLANAR_ANGLE);
    const id = addRegion(plane, tris, false);
    // A strip of a divided curve: most of its outline runs along shallow creases (a cylinder's strip may still end at
    // a sharp edge, the rim of a hole). Let go for the curved faces; what none of them takes comes back flat. A crease
    // too slight to see counts as shallow too: the neighbour across it lies in this plane's direction but off it, as
    // round the pole of a fine sphere, whose fan of slivers turns by hundredths of a degree from one to the next.
    let shallow = 0, perimeter = 0;
    for (const t of tris) for (let k = 0; k < 3; k += 1) {
      const o = neighbors[t * 3 + k];
      if (regionOfTriangle[o] === id) continue;
      const length = edgeLengths[t * 3 + k];
      perimeter += length;
      if (creases[t * 3 + k] < SMOOTH_ANGLE) shallow += length;
    }
    if (shallow >= perimeter * 0.3) tentative.add(id);
  }
  // Which flat piece each triangle lay in: a curved face must not be mostly one of them (a flat face between two
  // fillets fits a huge sphere through its corners).
  const pieceOf = Int32Array.from(regionOfTriangle);
  for (const id of tentative) for (const t of regions[id].triangles) regionOfTriangle[t] = -1;

  // 2. Curved faces from the triangles not taken.
  const isFree = (t: number) => regionOfTriangle[t] < 0;
  /**
   * The seed and its neighbours, taken across the longest shared edges first: a cylinder's strips share their long
   * sides with each other and only their short ends with the next face, so the patch runs round the cylinder before it
   * spills over its ends.
   */
  const frontierT: number[] = [];
  const frontierL: number[] = [];
  const patchAround = (seed: number, size: number, alongLongEdges = true) => {
    if (!alongLongEdges) return breadthPatch(seed, size);
    nextTriStamp += 1;
    const stamp = nextTriStamp;
    const tris = [seed];
    triStamp[seed] = stamp;
    frontierT.length = 0;
    frontierL.length = 0;
    const offer = (t: number) => {
      const base = t * 3;
      for (let k = 0; k < 3; k += 1) {
        const o = neighbors[base + k];
        if (triStamp[o] === stamp || !isFree(o) || creases[base + k] > SMOOTH_ANGLE) continue;
        frontierT.push(o);
        frontierL.push(edgeLengths[base + k]);
      }
    };
    offer(seed);
    while (tris.length < size && frontierT.length > 0) {
      let best = 0;
      let bestLen = frontierL[0];
      for (let i = 1; i < frontierL.length; i += 1) {
        if (frontierL[i] > bestLen) { best = i; bestLen = frontierL[i]; }
      }
      const t = frontierT[best];
      frontierT.splice(best, 1);
      frontierL.splice(best, 1);
      if (triStamp[t] === stamp) continue;
      triStamp[t] = stamp;
      tris.push(t);
      offer(t);
    }
    return tris;
  };
  /** The seed and its neighbours ring by ring: round, but it reaches the next face at a strip's end. */
  const breadthPatch = (seed: number, size: number) => {
    nextTriStamp += 1;
    const stamp = nextTriStamp;
    const tris = [seed];
    triStamp[seed] = stamp;
    for (let i = 0; i < tris.length && tris.length < size; i += 1) {
      const t = tris[i];
      const base = t * 3;
      for (let k = 0; k < 3 && tris.length < size; k += 1) {
        const o = neighbors[base + k];
        if (triStamp[o] === stamp || !isFree(o) || creases[base + k] > SMOOTH_ANGLE) continue;
        triStamp[o] = stamp;
        tris.push(o);
      }
    }
    return tris;
  };
  /** The corners of these triangles and, for each, the area-weighted normal of the triangles among them. */
  const sumX: number[] = [];
  const sumY: number[] = [];
  const sumZ: number[] = [];
  const cornersWithNormals = (tris: number[]) => {
    nextVertStamp += 1;
    const stamp = nextVertStamp;
    const ids: number[] = [];
    const points: V3[] = [];
    sumX.length = 0;
    sumY.length = 0;
    sumZ.length = 0;
    for (let ti = 0; ti < tris.length; ti += 1) {
      const t = tris[ti];
      const nt = normals[t];
      const a = areas[t];
      const wx = nt[0] * a, wy = nt[1] * a, wz = nt[2] * a;
      const tri = mesh.triangles[t];
      for (let k = 0; k < 3; k += 1) {
        const v = tri[k];
        if (vertStamp[v] !== stamp) {
          vertStamp[v] = stamp;
          const slot = ids.length;
          vertSlot[v] = slot;
          ids.push(v);
          points.push(P[v]);
          sumX.push(wx);
          sumY.push(wy);
          sumZ.push(wz);
        } else {
          const slot = vertSlot[v];
          sumX[slot] += wx;
          sumY[slot] += wy;
          sumZ[slot] += wz;
        }
      }
    }
    const vn: V3[] = new Array(ids.length);
    for (let i = 0; i < ids.length; i += 1) {
      const x = sumX[i], y = sumY[i], z = sumZ[i];
      const l = hypot3(x, y, z);
      vn[i] = l > 0 ? [x / l, y / l, z / l] : [0, 0, 1];
    }
    return { ids, points, normals: vn };
  };
  const facesTheSurface = (s: AnalyticSurface, t: number, sign: number) => {
    const n = surfaceNormal(s, centroids[t]);
    return sign * dot(n, normals[t]) >= Math.cos(NORMAL_SLACK);
  };
  const KINDS = ["cylinder", "cone", "sphere", "torus"] as const;
  type Kind = (typeof KINDS)[number] | "slightCone";
  const kindsLookedFor: readonly Kind[] = options.slightCones ? [...KINDS, "slightCone"] : KINDS;
  const fitKind = (kind: Kind, tris: number[], precomputed?: { points: V3[]; normals: V3[] }, approach?: number): AnalyticSurface | null => {
    const { points, normals: vn } = precomputed ?? cornersWithNormals(tris);
    if (points.length < 6) return null;
    // A closed-form fit far off is not refined: on a freeform patch most kinds are, and refining them all is slow.
    const fit = { gate: Math.max(tolerance * 50, diagonal * 2e-3), iterations: 15, approach };
    try {
      if (kind === "cylinder") return fitCylinder(points, vn, fit);
      if (kind === "cone") return fitCone(points, vn, fit);
      if (kind === "slightCone") return fitSlightCone(points, vn, fit);
      if (kind === "sphere") return fitSphere(points, fit);
      return fitTorus(points, vn, fit);
    } catch {
      return null;
    }
  };
  const mostlyOnePiece = (tris: number[]) => {
    const byPiece = new Map<number, number>();
    let total = 0;
    for (const t of tris) {
      total += areas[t];
      byPiece.set(pieceOf[t], (byPiece.get(pieceOf[t]) ?? 0) + areas[t]);
    }
    if (byPiece.size < 2) return true;
    return Math.max(...byPiece.values()) > total * 0.6;
  };
  const worstOff = (s: AnalyticSurface, t: number) => Math.max(...mesh.triangles[t].map((v) => Math.abs(distanceTo(s, P[v]))));
  /**
   * How far a triangle's edge midpoints and middle stand off the surface. A mesher keeps that small (its chord
   * tolerance); a wrong surface through the right corners does not: a cylinder's band of two rings of corners lies on
   * a sphere too, but the middle of its long upright edge is then far inside the sphere.
   */
  const chordOff = (s: AnalyticSurface, t: number) => {
    const [a, b, c] = mesh.triangles[t].map((v) => P[v]);
    let worst = Math.abs(distanceTo(s, centroids[t]));
    for (const [p, q] of [[a, b], [b, c], [c, a]] as const) worst = Math.max(worst, Math.abs(distanceTo(s, scale(add(p, q), 0.5))));
    return worst;
  };
  /**
   * The kind that fits the patch round the seed best. A patch at the end of a strip takes in a triangle or two of the
   * next face; those are trimmed away (the worst quarter at a time) as long as the seed and enough stay. Of the kinds
   * that fit the corners, the one whose chords stand off least wins, the simpler one when they are about even.
   */
  type Candidate = { surface: AnalyticSurface; sign: number; tris: number[]; chord: number };
  const fitCurved = (seed: number, patch: number[], kinds: readonly Kind[]): Candidate[] => {
    const found: Candidate[] = [];
    const patchCorners = cornersWithNormals(patch);
    if (patchCorners.points.length < 6) return found;
    if (maxDistance(fitPlane(patchCorners.points), patchCorners.points) <= tolerance) return found;
    for (const kind of kinds) {
      let tris = patch;
      for (let round = 0; round < 4 && tris.length >= 3; round += 1) {
        const currentCorners = round === 0 ? patchCorners : cornersWithNormals(tris);
        const s = fitKind(kind, tris, currentCorners);
        if (!s || !surfaceIsSane(s, diagonal, kind === "slightCone" || options.slightCones)) break;
        const off = tris.map((t) => worstOff(s, t));
        if (off.every((d) => d <= tolerance)) {
          const sign = Math.sign(tris.reduce((sum, t) => sum + dot(surfaceNormal(s, centroids[t]), normals[t]) * areas[t], 0)) || 1;
          const chord = maxOf(tris.map((t) => chordOff(s, t)));
          if (tris.every((t) => chordOff(s, t) <= chordLimitFor(s, t) && facesTheSurface(s, t, sign)) && currentCorners.points.length >= 6 && !mostlyOnePiece(tris)) {
            found.push({ surface: s, sign, tris, chord });
          }
          break;
        }
        const order = tris.map((t, i) => ({ t, d: off[i] })).sort((a, b) => a.d - b.d);
        const keep = order.slice(0, Math.max(3, Math.ceil(order.length * 0.75))).map((e) => e.t);
        if (!keep.includes(seed)) break;
        tris = keep;
      }
    }
    return found;
  };
  /**
   * A face growing from a patch: it stops at a limit of triangles and goes on from there when given more room. The
   * trials below ask for more and more room, and began again from the patch each time, and once more for the face
   * itself: most of the time went into growing the same triangles over again.
   */
  const growingFrom = (seedTris: number[], start: { surface: AnalyticSurface; sign: number }) => {
    let { surface } = start;
    const { sign } = start;
    const tris = seedTris.slice();
    const inRegion = new Set(tris);
    let fittedAt = tris.length;
    const fits = (t: number) => mesh.triangles[t].every((v) => Math.abs(distanceTo(surface, P[v])) <= tolerance) && facesTheSurface(surface, t, sign) && chordOff(surface, t) <= chordLimitFor(surface, t);
    const refit = () => {
      const corners = cornersOf(tris);
      try {
        const better = refine(surface, corners, 15);
        if (maxDistance(better, corners) <= Math.max(tolerance, maxDistance(surface, corners))) surface = better;
      } catch {
        // keep the surface fitted so far
      }
      fittedAt = tris.length;
    };
    // Where it is: the round, the triangle looked at and its side, and who was turned away in this round.
    let round = 0;
    let i = 0;
    let k = 0;
    let rejected = new Set<number>();
    let done = false;
    const upTo = (limit: number) => {
      for (; !done && round < 200; round += 1) {
        for (; i < tris.length; i += 1) {
          // Out of time: the face ends here, and what it has not reached is left for facets.
          if (k === 0 && i % 256 === 255 && overdue()) return { tris, surface };
          const t = tris[i];
          for (; k < 3; k += 1) {
            const o = neighbors[t * 3 + k];
            if (inRegion.has(o) || !isFree(o) || crease(t, k) > SMOOTH_ANGLE) continue;
            if (tris.length >= limit) return { tris, surface };
            if (!fits(o)) { rejected.add(o); continue; }
            inRegion.add(o);
            tris.push(o);
            if (tris.length > fittedAt * 1.5 + 4) refit();
          }
          k = 0;
        }
        // A surface fitted to a small patch can be a hair off further away: fit to all of it once more and try again.
        if (rejected.size === 0 || fittedAt === tris.length) break;
        refit();
        if (![...rejected].some((t) => fits(t))) break;
        i = 0;
        rejected = new Set();
      }
      done = true;
      return { tris, surface };
    };
    return { upTo };
  };
  const growCurved = (seedTris: number[], start: { surface: AnalyticSurface; sign: number }) => growingFrom(seedTris, start).upTo(Infinity);
  const spanOf = (angles: number[]) => {
    const sorted = angles.slice().sort((x, y) => x - y);
    let gap = sorted[0] + 2 * Math.PI - sorted[sorted.length - 1];
    for (let i = 1; i < sorted.length; i += 1) gap = Math.max(gap, sorted[i] - sorted[i - 1]);
    return 2 * Math.PI - gap;
  };
  const bendsEnough = (given: AnalyticSurface, tris: number[]) => {
    const pts = cornersOf(tris);
    // Judged on the surface fitted to all its corners, not the one it grew from.
    let s = given;
    try {
      const refined = refine(given, pts, 20);
      if (maxDistance(refined, pts) <= maxDistance(given, pts)) s = refined;
    } catch {
      s = given;
    }
    const area = tris.reduce((sum, t) => sum + areas[t], 0);
    if (s.kind === "torus" && s.major < s.minor * 1.05) return null;
    // Cylinders rarely fit where they should not, tori and spheres on any small piece of a freeform surface. A face
    // smaller than a few parts in ten thousand of the whole must bend much further to count: a box's 1 mm rounded
    // corner is an eighth of a sphere, too small for the area alone, and bends by a right angle (PR #2048).
    const small = area < totalArea * 2e-4;
    const MIN = small ? 40 * DEG : s.kind === "cylinder" ? 3 * DEG : s.kind === "cone" ? 8 * DEG : 12 * DEG;
    if (s.kind === "sphere") {
      const dirs = pts.map((p) => unit(sub(p, s.center)));
      const mean = unit(dirs.reduce((m, d) => add(m, d), [0, 0, 0] as V3));
      return maxOf(dirs.map((d) => Math.acos(Math.max(-1, Math.min(1, dot(d, mean)))))) >= MIN / 2 ? s : null;
    }
    if (s.kind === "plane") return s;
    const origin = s.kind === "cone" ? s.apex : s.kind === "cylinder" ? s.origin : s.center;
    const [u, v] = perpendicularFrameOf(s.axis);
    const theta = pts.map((p) => { const d = sub(p, origin); return Math.atan2(dot(d, v), dot(d, u)); });
    if (spanOf(theta) < MIN) return null;
    if (s.kind === "torus") {
      const phi = pts.map((p) => {
        const d = sub(p, s.center);
        const h = dot(d, s.axis);
        return Math.atan2(h, norm(sub(d, scale(s.axis, h))) - s.major);
      });
      if (spanOf(phi) < MIN) return null;
    }
    return s;
  };
  const attempted = new Set<number>();
  // Each triangle's score once, not twice per comparison of the sort (Antigravity, 04.12.2026; the same order).
  const scores = new Float64Array(T);
  const free = late() ? [] : [...Array(T).keys()].filter(isFree);
  for (const t of free) scores[t] = interiorScore(t);
  const remaining = free.sort((a, b) => scores[b] - scores[a]);
  function interiorScore(t: number) {
    let score = 0;
    for (let k = 0; k < 3; k += 1) if (crease(t, k) < SMOOTH_ANGLE) score += 1;
    return score * 1e6 + areas[t];
  }
  const findCurved = (seeds: number[], kinds: readonly Kind[]) => {
    for (const seed of seeds) {
      if (overdue()) break;
      if (!isFree(seed)) continue;
      if (attempted.has(seed)) continue;
      // Every kind that fits a patch round the seed (two patch shapes, two sizes) grows a little on trial; the one that
      // gets furthest is the face. A wrong kind that fits a narrow band (a cone on a ring of a sphere, a cylinder on a
      // ring of a torus) stops at the band's edge, the right one goes on.
      const candidates: Candidate[] = [];
      const triedPatches: number[][] = [];
      for (const size of [24, 10]) {
        for (const alongLongEdges of [true, false]) {
          const patch = patchAround(seed, size, alongLongEdges);
          if (patch.length < 3) continue;
          if (triedPatches.some((prev) => prev.length === patch.length && prev.every((t, i) => t === patch[i]))) continue;
          triedPatches.push(patch);
          candidates.push(...fitCurved(seed, patch, kinds));
          if (slightConeLooks > 0) {
            slightConeLooks -= 1;
            slightConeSeen = fitCurved(seed, patch, ["slightCone"]).length > 0;
            if (slightConeSeen) slightConeLooks = 0;
          }
        }
        // The smaller patches only where the larger ones found nothing (a narrow face between two others).
        if (candidates.length > 0) break;
      }
      // One of each kind (the one standing off least): the same cylinder found from four patches is one trial.
      const byKind = new Map<string, Candidate>();
      for (const c of candidates) {
        const kept = byKind.get(c.surface.kind);
        if (!kept || c.chord < kept.chord || (c.chord === kept.chord && c.tris.length > kept.tris.length)) byKind.set(c.surface.kind, c);
      }
      candidates.length = 0;
      candidates.push(...byKind.values());
      if (candidates.length === 0) {
        // Nothing fits here: do not seed again from the triangles right round it.
        for (const t of breadthPatch(seed, 6)) attempted.add(t);
        continue;
      }
      // Those that reach the trial's limit try again with more room, until one of them stops before the others.
      let contenders = candidates.map((candidate) => ({ candidate, growing: growingFrom(candidate.tris, candidate), area: 0, full: true }));
      for (let limit = 300; contenders.length > 1 && contenders.some((c) => c.full) && !overdue(); limit *= 4) {
        for (const c of contenders) {
          if (!c.full) continue;
          const trial = c.growing.upTo(limit);
          c.area = trial.tris.reduce((sum, t) => sum + areas[t], 0);
          c.full = trial.tris.length >= limit;
        }
        const top = Math.max(...contenders.map((c) => c.area));
        // A contender still at the trial triangle cap has not finished growing (e.g. a cylinder expanding into adjacent
        // smaller triangles has less partial area at 300 tris than a sphere trapped in the tall band): keep it for the next round.
        contenders = contenders.filter((c) => c.full || c.area >= top * 0.95);
        if (limit > T) break;
      }
      contenders.sort((a, b) => a.candidate.chord - b.candidate.chord);
      let grown = contenders[0].growing.upTo(Infinity);
      // A band round the tube of a ring lies on a sphere exactly (two of the tube's circles always do), and nearly on a
      // cylinder or a cone; a torus fitted to the few triangles round a seed is too uncertain to stand against them.
      // So where the face stopped in the middle of a smooth area, a torus is fitted to it and what lies round it, and
      // taken when it goes further: the ring came out as 72 spheres, one for each band (PR #1245).
      if (kinds.includes("torus") && grown.surface.kind !== "torus" && !overdue()) {
        const wide = grown.tris.slice();
        const inWide = new Set(wide);
        // Far enough round it for the ring's own turn to show: a band and two more either side.
        for (let ring = 0, from = 0; ring < 12 && wide.length < grown.tris.length * 5; ring += 1) {
          const until = wide.length;
          for (let i = from; i < until; i += 1) {
            const t = wide[i];
            for (let k = 0; k < 3; k += 1) {
              const o = neighbors[t * 3 + k];
              if (inWide.has(o) || !isFree(o) || crease(t, k) > SMOOTH_ANGLE) continue;
              inWide.add(o);
              wide.push(o);
            }
          }
          if (wide.length === until) break;
          from = until;
        }
        if (wide.length > grown.tris.length) {
          let torus = fitKind("torus", wide, undefined, options.freeNumbers ? RING_APPROACH : undefined);
          if (torus && !wide.every((t) => worstOff(torus!, t) <= tolerance)) {
            // Close, but not yet to the tolerance: a torus has seven numbers to settle, and a start from a narrow band.
            try {
              torus = refine(torus, cornersOf(wide), 40);
            } catch {
              torus = null;
            }
          }
          if (torus && surfaceIsSane(torus, diagonal) && wide.every((t) => worstOff(torus!, t) <= tolerance)) {
            const ring = torus;
            const sign = Math.sign(wide.reduce((sum, t) => sum + dot(surfaceNormal(ring, centroids[t]), normals[t]) * areas[t], 0)) || 1;
            if (wide.every((t) => facesTheSurface(ring, t, sign) && chordOff(ring, t) <= chordLimitFor(ring, t))) {
              const further = growCurved(wide, { surface: ring, sign });
              const areaOf = (tris: number[]) => tris.reduce((sum, t) => sum + areas[t], 0);
              if (areaOf(further.tris) > areaOf(grown.tris) * 1.5) grown = further;
            }
          }
        }
      }
      // A curved face needs a few triangles and must really bend: round its axis (and round a torus's tube) at least a
      // little, a sphere over a small cap. A wrong surface that fits a small patch of a freeform one does not.
      if (grown.tris.length < 4) continue;
      let accepted = bendsEnough(grown.surface, grown.tris);
      if (!accepted) continue;
      if (options.slightCones && isSlightCone(accepted)) accepted = cylinderInstead(accepted, cornersOf(grown.tris), tolerance) ?? accepted;
      addRegion(accepted, grown.tris, false);
    }
  };
  findCurved(remaining, kindsLookedFor);

  // 2b. The spheres and tori whose triangles bend in one direction only (bendsBothWays). The search needs them: they hold
  // a ring's bands until the ring is found. Those that lie on a real sphere or torus next to them go to it, and what is
  // left is the straight wall of an outline: a cylinder over the same triangles, or where none fits looked at once more
  // for the kinds that are straight along it. Only where no saved number refers to the faces; the edge tool keeps the
  // faces it had (straightenWalls).
  const twoWay = (region: MeshRegion) => region.surface.kind === "sphere" || region.surface.kind === "torus";
  let straight = !options.straightWalls ? [] : regions.filter((region) => !region.facet && twoWay(region) && !bendsBothWays(region.triangles, normals, areas));
  const straightened = straight.length > 0;
  if (straightened) {
    const held = new Set(straight.map((region) => region.id));
    const facing = new Map<number, number>();
    const hostOf = (region: MeshRegion) => {
      const asked = new Set<number>([region.id]);
      for (const t of region.triangles) for (let k = 0; k < 3; k += 1) {
        const id = regionOfTriangle[neighbors[t * 3 + k]];
        if (id < 0 || asked.has(id)) continue;
        asked.add(id);
        const host = regions[id];
        if (held.has(id) || !twoWay(host)) continue;
        let sign = facing.get(id);
        if (sign === undefined) {
          sign = Math.sign(host.triangles.reduce((sum, o) => sum + dot(surfaceNormal(host.surface, centroids[o]), normals[o]) * areas[o], 0)) || 1;
          facing.set(id, sign);
        }
        const side = sign;
        if (region.triangles.every((o) => worstOff(host.surface, o) <= tolerance && facesTheSurface(host.surface, o, side) && chordOff(host.surface, o) <= chordLimitFor(host.surface, o))) return host;
      }
      return null;
    };
    for (let before = Infinity; straight.length < before;) {
      before = straight.length;
      straight = straight.filter((region) => {
        const host = hostOf(region);
        if (!host) return true;
        for (const t of region.triangles) {
          regionOfTriangle[t] = host.id;
          host.triangles.push(t);
        }
        return false;
      });
    }
    const uprightWall = (region: MeshRegion) => {
      const wall = wallInstead(region.surface, cornersOf(region.triangles), leanOfNormals(region.triangles, normals, areas).across, tolerance);
      if (wall) region.surface = wall;
      return wall !== null;
    };
    const letGo = (region: MeshRegion) => { for (const t of region.triangles) regionOfTriangle[t] = -1; };
    straight = straight.filter((region) => !uprightWall(region));
    straight.forEach(letGo);
    attempted.clear();
    const known = regions.length;
    findCurved(straight.flatMap((region) => region.triangles).sort((a, b) => scores[b] - scores[a]), kindsLookedFor.filter((kind) => kind !== "sphere" && kind !== "torus"));
    // A cylinder that fits only leaning has no circle for a rim, and the body would not close: flat strips there.
    for (const region of regions.slice(known)) if (region.surface.kind !== "cylinder" || !uprightWall(region)) letGo(region);
  }

  // 3. What is left: flat pieces, a triangle or a few coplanar ones each.
  let outOfTime = late();
  for (const seed of byArea) {
    if (!isFree(seed)) continue;
    if (!outOfTime && (asked += 1) % 256 === 0) outOfTime = late();
    if (outOfTime) {
      addRegion({ kind: "plane", normal: normals[seed], offset: dot(normals[seed], P[mesh.triangles[seed][0]]) }, [seed], true);
      continue;
    }
    const { tris, plane } = growPlane(seed, isFree, COPLANAR_ANGLE);
    // A facet of a freeform area: one or two small triangles with only shallow creases round them. Only such a piece
    // is looked at: asking every triangle of a large flat face whether each neighbour is one of its own took a
    // quarter of a second for 15,000 triangles, for an answer that was not read.
    let facet = false;
    if (tris.length <= 2) {
      let sharp = false;
      for (const t of tris) for (let k = 0; k < 3; k += 1) {
        const o = neighbors[t * 3 + k];
        if (!tris.includes(o) && crease(t, k) > SMOOTH_ANGLE) sharp = true;
      }
      const area = tris.reduce((sum, t) => sum + areas[t], 0);
      facet = !sharp && area < totalArea * 0.005;
    }
    addRegion(plane, tris, facet);
  }
  // The tentative flat pieces that no curved face took are back above; drop the emptied ones.
  const live = regions.filter((r) => r.triangles.some((t) => regionOfTriangle[t] === r.id));
  for (const r of live) r.triangles = r.triangles.filter((t) => regionOfTriangle[t] === r.id);
  const numbered = (faces: MeshRegion[]): MeshSegmentation => {
    const renumber = new Map(faces.map((r, i) => [r.id, i]));
    faces.forEach((r, i) => { r.id = i; });
    for (let t = 0; t < T; t += 1) regionOfTriangle[t] = renumber.get(regionOfTriangle[t])!;
    return { mesh, regions: faces, regionOfTriangle, neighbors, normals, areas, tolerance, ...(timedOut ? { timedOut: true } : {}), ...(slightConeSeen ? { slightConeSeen: true } : {}), ...(straightened ? { straightened: true } : {}) };
  };
  if (outOfTime) return numbered(live);

  // Steps 4 and 5, once on the faces as they were found and once more after the seams are drawn (5b): only then
  // are the surfaces exact enough for the two halves of one rounding to be seen as one.
  const joinFaces = (live: MeshRegion[]): MeshRegion[] => {
    // 4. Neighbouring faces of one surface become one.
    const parent = new Map<number, number>(live.map((r) => [r.id, r.id]));
    const find = (x: number): number => {
      const p = parent.get(x)!;
      if (p === x) return x;
      const root = find(p);
      parent.set(x, root);
      return root;
    };
    const byId = new Map(live.map((r) => [r.id, r]));
    // Only faces are joined; the corners of a quarter of a million facets took a second for nothing.
    const pointsOf = new Map(live.filter((r) => !r.facet).map((r) => [r.id, cornersOf(r.triangles)]));
    // Two faces meet along many edges and are asked at each: one answer for the two as they are now (a face that has
    // taken another in is a new one). A ring found as seventy bands asked the same fit six thousand times over.
    const grownBy = new Map<number, number>();
    const apart = new Set<string>();
    joining: for (const r of live) {
      if (r.facet) continue;
      if (late()) break;
      // Its own triangles as they were when its turn came: what it takes in below is added to the same list.
      const own = r.triangles;
      const ownCount = own.length;
      for (let at = 0; at < ownCount; at += 1) for (let k = 0; k < 3; k += 1) {
        if (k === 0 && at % 256 === 255 && late()) break joining;
        const t = own[at];
        const other = regionOfTriangle[neighbors[t * 3 + k]];
        if (other === r.id) continue;
        const a = find(r.id), b = find(other);
        if (a === b) continue;
        const ra = byId.get(a)!, rb = byId.get(b)!;
        if (ra.facet || rb.facet) continue;
        const pair = a < b ? `${a}.${grownBy.get(a) ?? 0}/${b}.${grownBy.get(b) ?? 0}` : `${b}.${grownBy.get(b) ?? 0}/${a}.${grownBy.get(a) ?? 0}`;
        if (apart.has(pair)) continue;
        let joined: AnalyticSurface | null = null;
        if (sameSurface(ra.surface, rb.surface, pointsOf.get(a)!, pointsOf.get(b)!, tolerance)) joined = ra.surface;
        else if (ra.surface.kind === rb.surface.kind && ra.surface.kind !== "plane" && !overdue()) {
          // Two pieces of one surface, each fitted on its own a hair apart: fit both at once.
          const both = pointsOf.get(a)!.concat(pointsOf.get(b)!);
          try {
            const refit = refine(ra.triangles.length >= rb.triangles.length ? ra.surface : rb.surface, both, 20);
            if (maxDistance(refit, both) <= tolerance) joined = refit;
          } catch {
            joined = null;
          }
        }
        if (joined) {
          ra.surface = joined;
          parent.set(b, a);
          // Added to the lists as they are: a new list for each of a ring's seventy bands copied the ring seventy times.
          for (const t of rb.triangles) ra.triangles.push(t);
          const points = pointsOf.get(a)!;
          for (const point of pointsOf.get(b)!) points.push(point);
          grownBy.set(a, (grownBy.get(a) ?? 0) + 1);
        } else {
          apart.add(pair);
        }
      }
    }
    const merged: MeshRegion[] = [];
    const newId = new Map<number, number>();
    for (const r of live) {
      if (find(r.id) !== r.id) continue;
      newId.set(r.id, merged.length);
      merged.push({ ...r, id: merged.length });
    }
    for (let t = 0; t < T; t += 1) regionOfTriangle[t] = newId.get(find(regionOfTriangle[t]))!;
    for (const r of merged) r.triangles = [];
    for (let t = 0; t < T; t += 1) merged[regionOfTriangle[t]].triangles.push(t);

    // 5. A small piece that lies on its bigger neighbour's surface (a few triangles a wrong seed took first, a facet at
    // the edge of a curved face) goes to the neighbour.
    // Each face's area and the side it faces, worked out once: a face that stopped half-grown has thousands of small
    // pieces along it, and adding up its triangles for each of them took longer than finding the faces.
    const areaOf = merged.map((r) => r.triangles.reduce((sum, t) => sum + areas[t], 0));
    const regionArea = (r: MeshRegion) => areaOf[r.id];
    const signs = new Map<number, number>();
    const bySize = merged.slice().sort((a, b) => regionArea(a) - regionArea(b));
    const absorb = (small: MeshRegion, big: MeshRegion, smallArea: number) => {
      for (const t of small.triangles) regionOfTriangle[t] = big.id;
      for (const t of small.triangles) big.triangles.push(t);
      areaOf[big.id] += smallArea;
      areaOf[small.id] = 0;
      small.triangles = [];
    };
    const cornersCache = new Map<number, V3[]>();
    const regionCorners = (r: MeshRegion) => {
      let pts = cornersCache.get(r.id);
      if (!pts) {
        pts = cornersOf(r.triangles);
        cornersCache.set(r.id, pts);
      }
      return pts;
    };
    const samePair = new Map<string, boolean>();
    let bridged = false;
    for (const small of bySize) {
      if (small.triangles.length === 0) continue;
      if ((asked += 1) % 256 === 0 && late()) break;
      const smallArea = regionArea(small);
      const touching = new Set<number>();
      const allTouching = new Set<number>();
      for (const t of small.triangles) for (let k = 0; k < 3; k += 1) {
        const other = regionOfTriangle[neighbors[t * 3 + k]];
        if (other === small.id) continue;
        allTouching.add(other);
        if (crease(t, k) < SMOOTH_ANGLE) touching.add(other);
      }
      let absorbed = false;
      for (const id of touching) {
        const big = merged[id];
        // A band of a slight cone lies on a sphere as well: those go to the cone at up to its own size.
        if (big.surface.kind === "plane" || regionArea(big) < smallArea * (options.slightCones && isSlightCone(big.surface) ? 1 : 3)) continue;
        let sign = signs.get(id);
        if (sign === undefined) {
          sign = Math.sign(big.triangles.reduce((sum, t) => sum + dot(surfaceNormal(big.surface, centroids[t]), normals[t]) * areas[t], 0)) || 1;
          signs.set(id, sign);
        }
        const facing = sign;
        const fitsBig = small.triangles.every((t) => mesh.triangles[t].every((v) => Math.abs(distanceTo(big.surface, P[v])) <= tolerance) && facesTheSurface(big.surface, t, facing) && chordOff(big.surface, t) <= chordLimitFor(big.surface, t));
        if (!fitsBig) continue;
        absorb(small, big, smallArea);
        absorbed = true;
        break;
      }
      if (absorbed || small.surface.kind !== "plane" || allTouching.size === 0 || allTouching.size > 4) continue;
      // A collinear sliver triangle along a boolean seam has near-zero area and an undefined normal, so growPlane
      // leaves it as its own degenerate 2-edge plane that can break OCCT sewing (especially after mirroring).
      // Absorb it into a touching plane that already contains all of its corners within tolerance.
      if (smallArea <= tolerance * tolerance) {
        let bestPlane: MeshRegion | null = null;
        let bestDist = Infinity;
        for (const id of allTouching) {
          const r = merged[id];
          if (r.surface.kind !== "plane" || regionArea(r) <= tolerance * tolerance) continue;
          let worst = 0;
          let fits = true;
          for (const t of small.triangles) {
            for (const v of mesh.triangles[t]) {
              const d = Math.abs(distanceTo(r.surface, P[v]));
              if (d > tolerance) { fits = false; break; }
              if (d > worst) worst = d;
            }
            if (!fits) break;
          }
          if (!fits) continue;
          if (!bestPlane || worst < bestDist - 1e-9 || (Math.abs(worst - bestDist) <= 1e-9 && regionArea(r) > regionArea(bestPlane))) {
            bestPlane = r;
            bestDist = worst;
          }
        }
        if (bestPlane) {
          absorb(small, bestPlane, smallArea);
          continue;
        }
      }
      // A boolean on a curved surface (two coaxial cylinders whose rings meet at a height with different chords) leaves
      // tiny flat chord-sliver islands whose corners all lie on the surface, with normals perpendicular to it. Left as
      // planes they punch dozens of tiny holes into the curved face (or split it in two along a full ring of slivers)
      // and break its reconstruction (Discussion #2709). A real flat cap across a cylinder or torus fails the chord-sag
      // limit relative to the surface radius.
      let host: MeshRegion | null = null;
      let allCurvedSameKind = true;
      for (const id of allTouching) {
        const r = merged[id];
        if (r.facet || r.surface.kind === "plane" || (host && r.surface.kind !== host.surface.kind)) {
          allCurvedSameKind = false;
          break;
        }
        if (!host || regionArea(r) > regionArea(host)) host = r;
      }
      if (!allCurvedSameKind || !host || smallArea >= regionArea(host) * 0.01) continue;
      const fitsHost = small.triangles.every((t) => {
        if (!mesh.triangles[t].every((v) => Math.abs(distanceTo(host.surface, P[v])) <= tolerance)) return false;
        const radius = curvedRadiusAt(host.surface, centroids[t]);
        return chordOff(host.surface, t) <= Math.min(chordLimitFor(host.surface, t), radius * 0.05);
      });
      if (!fitsHost) continue;
      if (allTouching.size > 1) {
        let sameAll = true;
        for (const id of allTouching) {
          if (id === host.id) continue;
          const key = host.id < id ? `${host.id}/${id}` : `${id}/${host.id}`;
          let ok = samePair.get(key);
          if (ok === undefined) {
            ok = sameSurface(host.surface, merged[id].surface, regionCorners(host), regionCorners(merged[id]), tolerance);
            samePair.set(key, ok);
          }
          if (!ok) { sameAll = false; break; }
        }
        if (!sameAll) continue;
        bridged = true;
      }
      absorb(small, host, smallArea);
    }
    if (bridged) return joinFaces(merged.filter((r) => r.triangles.length > 0));
    return merged;
  };
  let merged = joinFaces(live);

  // 5b. The seams between faces that run into each other without a crease (a rounded edge into a rounded corner, a
  // fillet into the flat beside it). There the two surfaces lie within the tolerance of each other for a little way,
  // 0.14 mm past the seam of a 5 mm rounding at 2 µm, and whichever face grew first took the triangles of that strip:
  // on a fine mesh, whose triangles are smaller than the strip, the seam came out ragged, a spline where a circle is,
  // and the faces did not close. A mesher puts its corners on the surface itself, so a triangle lies far closer to its
  // own surface than to the neighbour's: each goes to the neighbour its corners lie on clearly better, and the
  // surfaces are fitted again without the triangles that were not theirs, until nothing moves.
  const seamMargin = tolerance * 0.02;
  let seamsMoved = false;
  for (let round = 0; round < 8 && !overdue(); round += 1) {
    const signs = new Map<number, number>();
    const signOf = (r: MeshRegion) => {
      let sign = signs.get(r.id);
      if (sign === undefined) {
        sign = Math.sign(r.triangles.reduce((sum, t) => sum + dot(surfaceNormal(r.surface, centroids[t]), normals[t]) * areas[t], 0)) || 1;
        signs.set(r.id, sign);
      }
      return sign;
    };
    const queue: number[] = [];
    const queued = new Uint8Array(T);
    for (let t = 0; t < T; t += 1) {
      const own = regionOfTriangle[t];
      if (neighbors[t * 3] >= 0 && (regionOfTriangle[neighbors[t * 3]] !== own || regionOfTriangle[neighbors[t * 3 + 1]] !== own || regionOfTriangle[neighbors[t * 3 + 2]] !== own)) {
        queue.push(t);
        queued[t] = 1;
      }
    }
    const changed = new Set<number>();
    while (queue.length > 0) {
      if ((asked += 1) % 256 === 0 && late()) break;
      const t = queue.pop()!;
      queued[t] = 0;
      const own = merged[regionOfTriangle[t]];
      if (own.facet) continue;
      let best: MeshRegion | null = null;
      let bestOff = Infinity;
      for (let k = 0; k < 3; k += 1) {
        const other = merged[regionOfTriangle[neighbors[t * 3 + k]]];
        if (other === own || other === best || other.facet || crease(t, k) >= SMOOTH_ANGLE) continue;
        const off = worstOff(other.surface, t);
        if (off < bestOff) { best = other; bestOff = off; }
      }
      if (!best || bestOff > tolerance || worstOff(own.surface, t) <= bestOff * 2 + seamMargin) continue;
      if (!facesTheSurface(best.surface, t, signOf(best)) || chordOff(best.surface, t) > chordLimitFor(best.surface, t)) continue;
      regionOfTriangle[t] = best.id;
      changed.add(own.id).add(best.id);
      for (let k = 0; k < 3; k += 1) {
        const o = neighbors[t * 3 + k];
        if (!queued[o]) { queue.push(o); queued[o] = 1; }
      }
    }
    if (changed.size === 0) break;
    seamsMoved = true;
    for (const id of changed) merged[id].triangles = [];
    for (let t = 0; t < T; t += 1) if (changed.has(regionOfTriangle[t])) merged[regionOfTriangle[t]].triangles.push(t);
    for (const id of changed) {
      const r = merged[id];
      if (r.triangles.length === 0) continue;
      const corners = cornersOf(r.triangles);
      try {
        const refit = r.surface.kind === "plane" ? fitPlane(corners) : refine(r.surface, corners, 20);
        if (maxDistance(refit, corners) <= Math.max(tolerance, maxDistance(r.surface, corners))) r.surface = refit;
      } catch {
        // keep the surface as it was
      }
    }
  }
  if (seamsMoved) merged = joinFaces(merged.filter((r) => r.triangles.length > 0));

  // 5c. A narrow flat face between two roundings that run into it without a crease (the 2 mm of upright side a box of
  // 20 mm keeps between its 9 mm roundings), taken with the last strip of each rounding as one wide cylinder: three
  // rows of corners always lie on some circle, so the fit proves nothing. Each rounding's strip lies on its own
  // rounding as well; given back, what is left is flat and is the plane it was (PR #2048: 28 faces for 26).
  // A neighbour's area and the side it faces, added up once and again only after it was given triangles: adding them up
  // at every edge of the strip, each time over all the neighbour's triangles, took most of a second for a strip of 500
  // triangles beside a face of 20,000.
  const areaOfFace = new Map<number, number>();
  const signOfFace = new Map<number, number>();
  const faceArea = (r: MeshRegion) => {
    let area = areaOfFace.get(r.id);
    if (area === undefined) {
      area = r.triangles.reduce((sum, u) => sum + areas[u], 0);
      areaOfFace.set(r.id, area);
    }
    return area;
  };
  const faceSign = (r: MeshRegion) => {
    let sign = signOfFace.get(r.id);
    if (sign === undefined) {
      sign = Math.sign(r.triangles.reduce((sum, u) => sum + dot(surfaceNormal(r.surface, centroids[u]), normals[u]) * areas[u], 0)) || 1;
      signOfFace.set(r.id, sign);
    }
    return sign;
  };
  for (const small of merged) {
    if (small.facet || small.surface.kind === "plane" || small.triangles.length === 0 || overdue()) continue;
    const smallArea = small.triangles.reduce((sum, t) => sum + areas[t], 0);
    // Given back strip by strip from the rounding's side: a strip's second triangle touches the rounding only once
    // its first was given back.
    const moves = new Map<number, number>();
    // A triangle is asked again only after a neighbour of it was given back: what it would be given to depends on
    // nothing else, so asking it again on every round over the strip, as before, came out the same and took the time
    // (a wide rounding given back strip by strip went round its whole face once per strip).
    const askAgain = new Set(small.triangles);
    let late = false;
    for (let changed = true; changed;) {
      changed = false;
      if (overdue()) {
        late = true;
        break;
      }
      for (const t of small.triangles) {
        if (moves.has(t) || !askAgain.delete(t)) continue;
        for (let k = 0; k < 3; k += 1) {
          const o = neighbors[t * 3 + k];
          const other = merged[moves.get(o) ?? regionOfTriangle[o]];
          if (other === small || other.facet || other.surface.kind === "plane" || crease(t, k) >= SMOOTH_ANGLE) continue;
          if (faceArea(other) < smallArea) continue;
          if (worstOff(other.surface, t) <= tolerance && facesTheSurface(other.surface, t, faceSign(other)) && chordOff(other.surface, t) <= chordLimitFor(other.surface, t)) {
            moves.set(t, other.id);
            changed = true;
            for (let j = 0; j < 3; j += 1) askAgain.add(neighbors[t * 3 + j]);
            break;
          }
        }
      }
    }
    // Out of time halfway: this face stays as it was, as the faces after it do.
    if (late) continue;
    const rest = small.triangles.filter((t) => !moves.has(t));
    if (moves.size === 0 || rest.length === 0) continue;
    const restCorners = cornersOf(rest);
    const plane = fitPlane(restCorners);
    if (maxDistance(plane, restCorners) > tolerance || !rest.every((t) => Math.abs(dot(normals[t], plane.normal)) >= Math.cos(COPLANAR_ANGLE * 2))) continue;
    for (const [t, id] of moves) {
      regionOfTriangle[t] = id;
      merged[id].triangles.push(t);
      areaOfFace.delete(id);
      signOfFace.delete(id);
    }
    small.triangles = rest;
    small.surface = plane;
    areaOfFace.delete(small.id);
    signOfFace.delete(small.id);
  }
  const kept = merged.filter((r) => r.triangles.length > 0);
  const found = numbered(kept);

  // 6. A flat side that runs into a cylinder at almost no angle (a hull's, a slot's) set onto it exactly (#1442).
  touchPlanesToCylinders(kept, regionOfTriangle, neighbors, crease, (t) => mesh.triangles[t].map((v) => P[v]), tolerance);
  return found;
}

/**
 * How far triangles bend in two directions: the root mean square of the sine by which their normals lean out of the plane
 * they come closest to, and the direction across that plane.
 */
function leanOfNormals(tris: number[], normals: V3[], areas: number[]) {
  let xx = 0, xy = 0, xz = 0, yy = 0, yz = 0, zz = 0, area = 0;
  for (const t of tris) {
    const [x, y, z] = normals[t];
    const w = areas[t];
    xx += w * x * x; xy += w * x * y; xz += w * x * z;
    yy += w * y * y; yz += w * y * z; zz += w * z * z;
    area += w;
  }
  const { values, vectors } = symmetricEigen([[xx, xy, xz], [xy, yy, yz], [xz, yz, zz]]);
  return { lean: Math.sqrt(Math.max(0, values[0]) / area), across: vectors[0] };
}

/**
 * Whether triangles bend in two directions, as a sphere's and a torus's do. A wall pulled straight up from a curved
 * outline has its corners on two parallel rims alone, and a sphere or a torus goes through both: the corners fit, but
 * the wall between them is straight, and the rebuilt face bulged by up to 0.4 mm (the letters of a text 3 mm high, a
 * gear's teeth).
 */
function bendsBothWays(tris: number[], normals: V3[], areas: number[]) {
  return leanOfNormals(tris, normals, areas).lean >= Math.sin(BOTH_WAYS);
}

/**
 * The cylinder a straight wall is that was taken for this sphere or torus, or null where none fits its corners. Its axis is
 * the direction across all the normals: fitted to the corners as well it leaned a little where the wall is several arcs
 * in one, its rim was no circle then, and the body did not close.
 */
function wallInstead(surface: AnalyticSurface, corners: V3[], across: V3, tolerance: number): AnalyticSurface | null {
  if (surface.kind === "plane" || surface.kind === "cone") return null;
  // A sphere through both rims has its middle on the wall's axis; a torus need not, there the circle is fitted.
  const around = (origin: V3): AnalyticSurface => {
    const wall = { kind: "cylinder" as const, origin, axis: across, radius: 0 };
    return { ...wall, radius: corners.reduce((sum, p) => sum + surfaceDistance(wall, p), 0) / corners.length };
  };
  const wall = surface.kind === "sphere" ? around(surface.center) : surface.kind === "cylinder" ? around(surface.origin) : fitCylinder(corners, [...perpendicularFrameOf(across)], { iterations: 0 });
  return wall && maxDistance(wall, corners) <= tolerance ? wall : null;
}

/**
 * The same faces with the spheres and tori taken for straight walls (bendsBothWays) made the cylinders they are, each over
 * the same triangles, or null where there are none. `left` are those no cylinder fits, unchanged in `seg`, and
 * `straightened` tells whether any was made one.
 */
export function straightenWalls(seg: MeshSegmentation): { seg: MeshSegmentation; straightened: boolean; left: Set<number> } | null {
  const left = new Set<number>();
  let straightened = false;
  const regions = seg.regions.map((region) => {
    if (region.facet || (region.surface.kind !== "sphere" && region.surface.kind !== "torus")) return region;
    const { lean, across } = leanOfNormals(region.triangles, seg.normals, seg.areas);
    if (lean >= Math.sin(BOTH_WAYS)) return region;
    const corners = [...new Set(region.triangles.flatMap((t) => seg.mesh.triangles[t]))].map((v) => seg.mesh.points[v]);
    const surface = wallInstead(region.surface, corners, across, seg.tolerance);
    if (surface) straightened = true;
    else left.add(region.id);
    return surface ? { ...region, surface } : region;
  });
  return straightened || left.size > 0 ? { seg: { ...seg, regions }, straightened, left } : null;
}

function distanceTo(s: AnalyticSurface, p: V3) {
  return Math.abs(surfaceDistance(s, p));
}

function chordRadiusOf(s: AnalyticSurface, tri: readonly [number, number, number], points: V3[]): number {
  switch (s.kind) {
    case "cylinder":
    case "sphere":
      return s.radius;
    case "torus":
      return s.major + s.minor;
    case "cone": {
      let best = 0;
      for (const v of tri) {
        const d = sub(points[v], s.apex);
        const r = norm(sub(d, scale(s.axis, dot(d, s.axis))));
        if (r > best) best = r;
      }
      return best;
    }
    case "plane":
      return 0;
  }
}

function curvedRadiusAt(s: AnalyticSurface, p: V3): number {
  switch (s.kind) {
    case "cylinder":
    case "sphere":
      return s.radius;
    case "torus":
      return s.minor;
    case "cone": {
      const d = sub(p, s.apex);
      return norm(sub(d, scale(s.axis, dot(d, s.axis))));
    }
    case "plane":
      return 0;
  }
}

/** A cone of less than this to the side is a cylinder unless told otherwise (SegmentationOptions.slightCones), and of less than SLIGHT_CONE_ANGLE always. */
const MIN_CONE_ANGLE = 0.5 * DEG;
const SLIGHT_CONE_ANGLE = 0.06 * DEG;

/** A cone that is only taken where slightly tapered faces are looked for (SegmentationOptions.slightCones). */
export const isSlightCone = (s: AnalyticSurface): s is Extract<AnalyticSurface, { kind: "cone" }> => s.kind === "cone" && s.halfAngle <= MIN_CONE_ANGLE;

/** The cylinder these corners lie on as well as on the cone, or null where only the cone will do. */
export function cylinderInstead(cone: Extract<AnalyticSurface, { kind: "cone" }>, corners: V3[], tolerance: number): AnalyticSurface | null {
  const along = corners.map((p) => dot(sub(p, cone.apex), cone.axis));
  const middle = (minOf(along) + maxOf(along)) / 2;
  try {
    const cylinder = refine({ kind: "cylinder", origin: add(cone.apex, scale(cone.axis, middle)), axis: cone.axis, radius: middle * Math.tan(cone.halfAngle) }, corners, 20);
    return maxDistance(cylinder, corners) <= tolerance ? cylinder : null;
  } catch {
    return null;
  }
}

/** A fitted surface that is no use as a face: a radius many times the part, a cone almost flat or almost a cylinder. */
function surfaceIsSane(s: AnalyticSurface, diagonal: number, slightCones = false) {
  switch (s.kind) {
    case "plane": return true;
    case "cylinder": return s.radius > 1e-3 && s.radius < diagonal * 50;
    case "sphere": return s.radius > 1e-3 && s.radius < diagonal * 50;
    case "cone": return s.halfAngle > (slightCones ? SLIGHT_CONE_ANGLE : MIN_CONE_ANGLE) && s.halfAngle < 89.5 * DEG;
    case "torus": return s.minor > 1e-3 && s.major > 1e-4 && s.minor < diagonal * 50 && s.major < diagonal * 50;
  }
}

export type SegmentationSummary = { plane: number; cylinder: number; cone: number; sphere: number; torus: number; facets: number; facetArea: number; area: number };

export function summarizeSegmentation(seg: MeshSegmentation): SegmentationSummary {
  const out: SegmentationSummary = { plane: 0, cylinder: 0, cone: 0, sphere: 0, torus: 0, facets: 0, facetArea: 0, area: 0 };
  for (const r of seg.regions) {
    const area = r.triangles.reduce((s, t) => s + seg.areas[t], 0);
    out.area += area;
    if (r.facet) { out.facets += 1; out.facetArea += area; continue; }
    out[r.surface.kind] += 1;
  }
  return out;
}

/**
 * How much of the surface is in doubt, 0 to 1: the facets, flat pieces of one triangle, and small curved pieces that
 * turn by clearly less than a quarter round their axis. A CAD part has its area in a few large faces and in bores and fillets
 * that run all the way round or along an edge; on a free-form surface (a figure, a sculpted or lofted shape) the
 * fitting finds only small patches here and there, each of some surface or other, and that is what this measures.
 * A perforated plate's hundred small bores each go all the way round and are not in doubt.
 */
export function freeformShare(seg: MeshSegmentation): number {
  let total = 0;
  let doubtful = 0;
  const regionAreas = seg.regions.map((r) => r.triangles.reduce((s, t) => s + seg.areas[t], 0));
  for (const area of regionAreas) total += area;
  if (total <= 0) return 1;
  seg.regions.forEach((r, index) => {
    const area = regionAreas[index];
    if (r.facet) {
      doubtful += area;
      return;
    }
    const s = r.surface;
    if (s.kind === "plane") {
      if (r.triangles.length === 1) doubtful += area;
      return;
    }
    if (area >= total * 0.01) return;
    if (s.kind === "sphere") {
      doubtful += area;
      return;
    }
    const origin = s.kind === "cone" ? s.apex : s.kind === "cylinder" ? s.origin : s.center;
    const [u, v] = perpendicularFrameOf(s.axis);
    const angles: number[] = [];
    for (const t of r.triangles) {
      for (const corner of seg.mesh.triangles[t]) {
        const d = sub(seg.mesh.points[corner], origin);
        angles.push(Math.atan2(dot(d, v), dot(d, u)));
      }
    }
    angles.sort((x, y) => x - y);
    let gap = angles[0] + 2 * Math.PI - angles[angles.length - 1];
    for (let i = 1; i < angles.length; i += 1) gap = Math.max(gap, angles[i] - angles[i - 1]);
    // A rounded edge turns by a quarter exactly, and its corners, read back in single precision, a hair less: a box's
    // short upright roundings counted as in doubt, and a looser tolerance was taken that broke a face (PR #2048).
    if (2 * Math.PI - gap < Math.PI / 2 - 5 * DEG) doubtful += area;
  });
  return doubtful / total;
}
