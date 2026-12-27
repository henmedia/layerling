import type { OcctKernel, ShapeHandle } from "occt-wasm";
import {
  type AnalyticSurface,
  add,
  cross,
  dot,
  fitCircle3D,
  maxDistance,
  maxOf,
  minOf,
  norm,
  perpendicularFrame,
  scale,
  sub,
  unit,
  type V3,
} from "@/lib/meshSurfaceFit";
import { cylinderInstead, defaultTolerance, freeformShare, isSlightCone, meshDiagonal, type MeshSegmentation, segmentMesh, straightenWalls, summarizeSegmentation, type SegmentationSummary, weldMesh } from "@/lib/meshSurfaceSegments";
import { angleRound, buildTopology, type ForcedCuts, type MeshTopology, type Piece, exactlyOnto, solveOnto, withExactEdges } from "@/lib/meshSurfaceTopology";
import { EXACT_MESH_FREEFORM_MESSAGE, EXACT_MESH_TIME_MESSAGE } from "@/lib/cadMeshExactMessages";
import { isKernelMemoryFault } from "@/lib/kernelFault";

export { EXACT_MESH_FAILED_MESSAGE, EXACT_MESH_FREEFORM_MESSAGE, EXACT_MESH_TIME_MESSAGE, exactMeshFreeformShare } from "@/lib/cadMeshExactMessages";

/*
 * A triangle mesh rebuilt as an exact solid: its planes, cylinders, cones, spheres and tori as real faces, the edges
 * between them as lines, circular arcs or, where two surfaces meet in a curve of their own, a spline through the
 * meeting points. What fits no surface stays flat facets, one per triangle or per few coplanar ones. Then a fillet or
 * a chamfer has one round edge to follow instead of a hundred short ones, and a STEP file carries the real cylinder.
 *
 * Each face is built on its surface (a primitive turned so its seam lies behind the piece), bounded by the edges of
 * its outline; the faces are sewn into a shell, the shell made a solid, and the pieces of one surface joined. The
 * result is only taken when it is a valid closed solid of the mesh's volume; a face that cannot be built has its
 * surface given up for facets and the whole is tried again.
 */

export type ExactMeshReport = SegmentationSummary & {
  /** Faces of the finished solid, after the pieces of one surface were joined. */
  faces: number;
  triangles: number;
};

export type ExactMeshResult = { solid: ShapeHandle; report: ExactMeshReport };

type Vec = { x: number; y: number; z: number };
const vec = (p: V3): Vec => ({ x: p[0], y: p[1], z: p[2] });

export type ExactMeshOptions = {
  tolerance?: number;
  /** Give up when the mesh has more triangles than this (default 200 000). */
  maxTriangles?: number;
  /** Told why a step failed, for tests. */
  debug?: (message: string) => void;
  /**
   * The time for all of it. Looking for curved faces has three quarters of it at most (what is left becomes facets),
   * and no solid is begun or sewn once it is up: then there is no result.
   */
  budgetMs?: number;
  /**
   * Throw EXACT_MESH_FREEFORM_MESSAGE instead of building a mesh that is mostly free-form (more than half its surface
   * fits no plane, cylinder, cone, sphere or torus): its solid would be the mesh's triangles over again, one face each.
   * Throw EXACT_MESH_TIME_MESSAGE instead of giving no result when budgetMs runs out, so that the two are told apart.
   */
  refuseFreeform?: boolean;
  /**
   * Return null right after segmentation when no curved analytic face (cylinder, cone, sphere, torus) was found,
   * without sewing facets into a solid that the caller would discard anyway.
   */
  requireCurved?: boolean;
  /**
   * Return null once every round face found had to be given up, without building the mesh from its triangles: the
   * caller has a quicker way to a body of flat faces (flatMeshSolid). requireCurved ends there as well.
   */
  flatElsewhere?: boolean;
  /**
   * No saved edge or face number refers to the solid: set by Make exact and the STEP export, whose body is a new one.
   * Rings, and cones that come to a point, are then rebuilt that otherwise come out as strips, as facets or not at
   * all. The edge tool leaves it out: it rebuilds a mesh again to change a fillet saved on it, and finds the edges by
   * the numbers the same rebuild gave them.
   */
  freeNumbers?: boolean;
  /**
   * The edges on their surfaces to a billionth of a millimetre, so that the kernel can round them and a rim comes out as
   * one circle instead of two arcs (withExactEdges). That gives the body other edge numbers: always with `freeNumbers`,
   * and the edge tool asks for it only where the body it numbered refuses a treatment.
   */
  exactEdges?: boolean;
  /** Set by the rebuild itself where it looks for slightly tapered faces (withSlightCones). */
  slightCones?: boolean;
  /** Set by the rebuild itself where straight walls came out as spheres or tori (SegmentationOptions.straightWalls). */
  straightWalls?: boolean;
  /** Called when the time ran out on the way, whether there is a result or not. */
  onTimeUp?: () => void;
};


export function exactSolidFromMesh(cad: OcctKernel, positions: ArrayLike<number>, indices?: ArrayLike<number>, options: ExactMeshOptions = {}): ExactMeshResult | null {
  // Every primitive, edge and face made on the way is let go at the end; only the solid is kept, as a fresh copy.
  const mark = cad.checkpoint();
  let brep: string | null = null;
  let report: ExactMeshReport | null = null;
  let failed = false;
  try {
    const result = rebuild(cad, positions, indices, options);
    if (result) {
      // A bare copy: the check meshed the solid, and its triangles are not carried on in the BREP (storedBrep).
      brep = cad.toBREP(cad.copy(result.solid));
      report = result.report;
    }
  } catch (error) {
    failed = true;
    throw error;
  } finally {
    // A kernel that faulted can fail to let go as well: the first error is the one that says what happened
    // (Antigravity round 39), so the release's own does not take its place.
    try {
      cad.releaseSince(mark);
    } catch (releaseError) {
      if (!failed) throw releaseError;
    }
  }
  return brep && report ? { solid: cad.fromBREP(brep), report } : null;
}

/**
 * Whether weldMesh would keep more than `limit` triangles, counted without building it (Antigravity round 40): a
 * million triangles made the welded copy, about a hundred megabytes, only to be refused. A triangle is dropped there
 * when two of its corners round to the same point of the grid, which is the same test as here.
 */
export function weldedTriangleCountAbove(positions: ArrayLike<number>, indices: ArrayLike<number> | undefined, limit: number): boolean {
  const count = indices ? indices.length : Math.floor(positions.length / 3);
  if (Math.floor(count / 3) <= limit) return false;
  // As GridWelder compares: NaN meets NaN.
  const on = (p: number, q: number) => {
    const a = Math.round(positions[p] * 1e4);
    const b = Math.round(positions[q] * 1e4);
    return a === b || (a !== a && b !== b);
  };
  const same = (p: number, q: number) => on(p * 3, q * 3) && on(p * 3 + 1, q * 3 + 1) && on(p * 3 + 2, q * 3 + 2);
  let kept = 0;
  for (let k = 0; k + 2 < count; k += 3) {
    const a = indices ? indices[k] : k, b = indices ? indices[k + 1] : k + 1, c = indices ? indices[k + 2] : k + 2;
    if (!same(a, b) && !same(b, c) && !same(a, c)) {
      kept += 1;
      if (kept > limit) return true;
    }
  }
  return false;
}

function rebuild(cad: OcctKernel, positions: ArrayLike<number>, indices: ArrayLike<number> | undefined, options: ExactMeshOptions): ExactMeshResult | null {
  const startedAt = Date.now();
  const overdue = () => options.budgetMs !== undefined && Date.now() - startedAt > options.budgetMs;
  const maxTriangles = options.maxTriangles ?? 200_000;
  if (weldedTriangleCountAbove(positions, indices, maxTriangles)) return null;
  const welded = weldMesh(positions, indices);
  if (welded.triangles.length > maxTriangles) return null;
  let slightCone = false;
  const found = bestSegmentation(welded, options, startedAt, () => { slightCone = true; });
  if (!found) return null;
  const seg = found.seg;
  const meshVolume = signedVolume(seg);
  const meshArea = seg.areas.reduce((s, a) => s + a, 0);
  // Mostly freeform (a figure, a sculpted shape): no surfaces to find, and thousands of facets are what the mesh is
  // already. One try for what there is; no second.
  const doubtful = found.doubtful;
  const freeform = doubtful > FREEFORM_SHARE;
  // The search had all its time (three quarters of the whole): what it had not reached yet is facets, and so is in
  // doubt. That says nothing about the mesh, only that the time was short.
  const searchCut = found.seg.timedOut === true || found.cut === true || (options.budgetMs !== undefined && Date.now() - startedAt >= options.budgetMs * 0.75);
  if (found.seg.timedOut || found.cut) options.onTimeUp?.();
  const tapered = options.freeNumbers && slightCone && !freeform ? withSlightCones(welded, found, options, startedAt) : null;
  if (tapered) {
    try {
      const result = solidFrom(cad, tapered.found, tapered.options, 1, tapered.overdue);
      // Out of time, a solid comes back unchecked (meshesWhole): not good enough here, where there is another way.
      if (result && !tapered.overdue() && standsInItsMesh(cad, result.solid, tapered.found.seg, meshVolume, meshArea)) return result;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
    options.debug?.("not built with its slight cones: as without them");
  }
  if (freeform && options.refuseFreeform && !isSmallPolyhedron(seg, welded.triangles.length)) {
    if (searchCut) throw new Error(EXACT_MESH_TIME_MESSAGE);
    throw new Error(`${EXACT_MESH_FREEFORM_MESSAGE} (${Math.floor(100 * (1 - doubtful))} %)`);
  }
  if (options.requireCurved && (freeform || !hasCurvedRegion(seg))) {
    return null;
  }
  const gap = chordGap(seg);
  const ball = wholeSphere(cad, seg, meshVolume, meshArea, gap, options.debug);
  if (ball && meshesWhole(cad, ball, overdue, options.debug)) return { solid: ball, report: { ...summarizeSegmentation(seg), faces: cad.subShapeCount(ball, "face"), triangles: welded.triangles.length } };
  if ((freeform || found.seg.timedOut) && welded.triangles.length > FACETED_MESH_TRIANGLES && seg.regions.length > welded.triangles.length / 2) {
    options.debug?.(`${seg.regions.length} faces for ${welded.triangles.length} triangles: not built`);
    if (options.refuseFreeform) throw new Error(EXACT_MESH_TIME_MESSAGE);
    return null;
  }
  const walls = !freeform && !overdue() ? straightenWalls(seg) : null;
  if (options.freeNumbers) {
    const straight = walls && withStraightWalls(cad, welded, walls, options, startedAt, meshVolume, meshArea);
    return straight ?? solidFrom(cad, found, options, freeform ? 1 : 4, overdue);
  }
  const result = solidFrom(cad, found, options, freeform ? 1 : 4, overdue);
  if (!result || !walls?.straightened || overdue()) return result;
  // The edge tool finds a saved fillet's edges by their numbers: straight walls only in a body that has every edge where
  // the one without them has it.
  const straight = orNull(() => solidFrom(cad, { seg: walls.seg }, { ...options, refuseFreeform: false, onTimeUp: undefined }, 1, overdue), options);
  return straight && !overdue() && sameEdgeEnds(cad, result.solid, straight.solid, Math.max(0.01, seg.tolerance * 4)) ? straight : result;
}

/** What `build` gives, or null where the kernel fails at it: there is another way then. Not where it is out of memory. */
function orNull<T>(build: () => T, options: ExactMeshOptions): T | null {
  try {
    return build();
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    options.debug?.(`failed: ${String(error)}`);
    return null;
  }
}

/** The most of the time left that goes into straight walls: the way without them needs the rest, should they not close. */
const STRAIGHT_WALLS_SHARE = 1 / 3;

/**
 * The solid of a mesh whose straight walls were taken for spheres and tori (straightenWalls), or null where none closes
 * and the mesh is built as it was found. First with its faces found anew, then with each wall over the triangles the
 * false surface had, one no cylinder fits as flat strips.
 */
function withStraightWalls(cad: OcctKernel, welded: ReturnType<typeof weldMesh>, walls: NonNullable<ReturnType<typeof straightenWalls>>, options: ExactMeshOptions, startedAt: number, meshVolume: number, meshArea: number): ExactMeshResult | null {
  const now = Date.now();
  // Whatever happens here, the mesh is still built as it would have been: nobody is told of a time that ran out.
  // Reuse the winning tolerance already chosen by bestSegmentation rather than repeating the 3-tolerance sweep.
  const own: ExactMeshOptions = { ...options, tolerance: walls.seg.tolerance, straightWalls: true, refuseFreeform: false, onTimeUp: undefined, budgetMs: options.budgetMs === undefined ? undefined : (options.budgetMs - (now - startedAt)) * STRAIGHT_WALLS_SHARE };
  const late = () => own.budgetMs !== undefined && Date.now() - now > own.budgetMs;
  const resegment = () => {
    const again = bestSegmentation(welded, own, now);
    return again && !again.cut && !again.seg.timedOut && again.seg.straightened ? again.seg : null;
  };
  const inPlace = () => (walls.left.size > 0 ? demote(walls.seg, walls.left) : walls.seg);
  // If every false sphere/torus already fit an upright cylinder in place, try that directly before re-segmenting.
  const ways: (() => MeshSegmentation | null)[] = walls.left.size === 0 ? [inPlace, resegment] : [resegment, inPlace];
  for (const way of ways) {
    if (late()) break;
    const mark = cad.checkpoint();
    const seg = way();
    const result = seg && !late() ? orNull(() => solidFrom(cad, { seg }, own, 1, late), options) : null;
    // Out of time, a solid comes back unchecked (meshesWhole): not good enough here, where there is another way.
    if (seg && result && !late() && standsInItsMesh(cad, result.solid, seg, meshVolume, meshArea)) return result;
    // What this way made is let go before the next one builds as much again.
    orNull(() => cad.releaseSince(mark), options);
  }
  options.debug?.("not built with straight walls: as without them");
  return null;
}

/** Whether two solids have the same edges under the same numbers, by where each begins and ends. */
function sameEdgeEnds(cad: OcctKernel, one: ShapeHandle, other: ShapeHandle, within: number) {
  const ends = (solid: ShapeHandle) => cad.getSubShapes(solid, "edge").map((edge) => {
    const { first, last } = cad.curveParameters(edge);
    return [first, last].map((at) => { const p = cad.curvePointAtParam(edge, at); return [p.x, p.y, p.z] as V3; });
  });
  const a = ends(one);
  const b = ends(other);
  const near = (p: V3, q: V3) => norm(sub(p, q)) <= within;
  return a.length === b.length && a.every(([from, to], at) => (near(from, b[at][0]) && near(to, b[at][1])) || (near(from, b[at][1]) && near(to, b[at][0])));
}

/** The solid of a mesh cut into its faces; a face that cannot be built is given up for facets and the whole tried again, `attempts` times in all. */
function solidFrom(cad: OcctKernel, found: { seg: MeshSegmentation }, options: ExactMeshOptions, attempts: number, overdue: () => boolean): ExactMeshResult | null {
  let seg = found.seg;
  const welded = seg.mesh;
  const meshVolume = signedVolume(seg);
  const meshArea = seg.areas.reduce((s, a) => s + a, 0);
  let gap = chordGap(seg);
  let ownSide = false;
  for (let attempt = 0; attempt < attempts; attempt += 1) {
    // A curved face with a hole in it (a bore crossing another) cannot be built in one: cut it through each hole.
    const forced: ForcedCuts = new Map();
    let topology = buildTopology(seg, forced, { ownSide, overdue });
    for (let round = 0; topology && round < 3; round += 1) {
      let added = false;
      const loopsOf = new Map<number, number>();
      for (const loop of topology.loops) loopsOf.set(loop.piece, (loopsOf.get(loop.piece) ?? 0) + 1);
      for (const piece of topology.pieces) {
        if ((loopsOf.get(piece.id) ?? 0) < 2 || piece.facet) continue;
        const s = piece.surface;
        if (s.kind !== "cylinder" && s.kind !== "cone" && s.kind !== "torus") continue;
        const origin = s.kind === "cone" ? s.apex : s.kind === "cylinder" ? s.origin : s.center;
        const loops = topology.loops.filter((l) => l.piece === piece.id).map((l) => ({ l, area: loopArea(topology!, piece, l.parts) }));
        loops.sort((x, y) => y.area - x.area);
        for (const { l } of loops.slice(1)) {
          const pts = l.parts.flatMap((part) => topology!.chainPoints.get(part.chain)!);
          const mean = scale(pts.reduce((m, p) => add(m, p), [0, 0, 0] as V3), 1 / pts.length);
          const list = forced.get(piece.region) ?? [];
          list.push(angleRound(origin, s.axis, mean));
          forced.set(piece.region, list);
          added = true;
        }
      }
      if (!added) break;
      options.debug?.(`forced cuts ${[...forced].map(([r, a]) => `${r}: ${a.map((x) => x.toFixed(2)).join(",")}`).join("; ")}`);
      topology = buildTopology(seg, forced, { ownSide, overdue });
    }
    if (!topology) return overdue() ? outOfTime(options) : null;
    if (overdue()) {
      options.debug?.("out of time before the solid");
      return outOfTime(options);
    }
    const attemptMark = cad.checkpoint();
    const build = (edges: MeshTopology) => buildSolid(cad, seg, edges, meshVolume, meshArea, gap, overdue, options.freeNumbers === true, options.debug);
    const exactEdges = options.exactEdges === true || options.freeNumbers === true;
    let built = build(exactEdges ? withExactEdges(topology, seg.tolerance) : topology);
    // What does not close with them is built as it always was, before a surface is given up.
    if (exactEdges && !(built.solid && built.meshable) && !overdue()) {
      options.debug?.("not built with exact edges: as without them");
      const plain = build(topology);
      if (plain.solid || !built.solid) built = plain;
    }
    // A valid solid can still have a face the kernel cannot mesh: a small cone rebuilt at a hole's mouth came out with
    // no triangles, and the gap was then capped flat, closing the hole (Discussion #2618). Such a solid is not used;
    // its cones are given up for facets first, then every curved face.
    if (built.solid && built.meshable) {
      const summary = summarizeSegmentation(seg);
      return { solid: built.solid, report: { ...summary, faces: cad.subShapeCount(built.solid, "face"), triangles: welded.triangles.length } };
    }
    // Release handles from this failed attempt before demoting and retrying, bounding peak WASM heap.
    try {
      cad.releaseSince(attemptMark);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
    if (overdue()) return outOfTime(options);
    // A ring whose corners came onto the cut on the far side of its axis: once more with each on its own side, before
    // its surface is given up. Not from the start: what closes as it is keeps its faces and their numbers.
    if (options.freeNumbers && topology.farSide && !ownSide) {
      options.debug?.("ring corners on the far side's cut: again with their own");
      ownSide = true;
      attempt -= 1;
      continue;
    }
    if (attempts === 1) return null;
    const curved = seg.regions.filter((r) => !r.facet && r.surface.kind !== "plane");
    const cones = curved.filter((r) => r.surface.kind === "cone");
    if (built.solid) options.debug?.("a face of the solid does not mesh");
    // Nothing in particular failed, but the whole did not close: last, every curved face given up for facets.
    const failed = built.solid
      ? new Set((cones.length > 0 ? cones : curved).map((r) => r.id))
      : built.failedRegions.size > 0 ? built.failedRegions : new Set(curved.map((r) => r.id));
    if (failed.size === 0) return null;
    options.debug?.(`demoting regions ${[...failed].join(",")}`);
    seg = demote(seg, failed);
    // Nothing round is left, and the caller does without such a result or has a quicker way to it: none is built. The facets
    // of raised letters took longer to sew than all that went before, for a body the edge tool then made another way.
    if ((options.requireCurved || options.flatElsewhere) && !hasCurvedRegion(seg)) return null;
    gap = chordGap(seg);
    // With its surfaces given up the solid would be the mesh over again, a face for every triangle or two: many
    // times the mesh's size and minutes to sew, and nothing in it for a fillet to follow. The mesh is the better one.
    // A small mesh is built all the same: its facets are sewn in seconds, and a coarse sphere or capsule (too few
    // triangles for its curved faces to hold) is a solid to cut and to export again.
    if (welded.triangles.length > FACETED_MESH_TRIANGLES && seg.regions.length > welded.triangles.length / 2) {
      options.debug?.(`${seg.regions.length} faces for ${welded.triangles.length} triangles: not built`);
      return null;
    }
  }
  return null;
}

/**
 * The deflection the editor meshes exact bodies with at its usual quality, for the check below; coarser on a large
 * body (from a 100 mm diagonal on), or a sphere of a metre took six seconds and 200,000 triangles to check
 * (Antigravity round 1).
 */
function checkDeflection(cad: OcctKernel, solid: ShapeHandle) {
  const box = cad.getBoundingBox(solid);
  const diagonal = Math.hypot(box.xmax - box.xmin, box.ymax - box.ymin, box.zmax - box.zmin);
  return { linearDeflection: Math.max(0.05, (Number.isFinite(diagonal) ? diagonal : 0) * 5e-4), angularDeflection: 0.16 };
}

/**
 * Whether every face of the rebuilt solid meshes as itself: triangles on each face, together about as large as the
 * face. A face the kernel leaves empty, or fills across the wrong side, is a hole closed or opened in the body that
 * goes to the editor and the slicer (Discussion #2618).
 */
function meshesWhole(cad: OcctKernel, solid: ShapeHandle, overdue: () => boolean, debug?: (message: string) => void) {
  // Out of time, never accept an unchecked solid: a timed-out partial rebuild can leave folded or empty faces
  // that split into a zero-volume solid on STEP round-trip; callers either fall back or report timeout.
  if (overdue()) return false;
  const mesh = cad.meshShape(solid, checkDeflection(cad, solid));
  const faces = cad.getSubShapes(solid, "face");
  const groups = mesh.faceGroups;
  const indexed = mesh.faceGroupsIndexed;
  // A body of one face (a ring) comes without groups: then it only has to have triangles.
  if (!groups || !indexed) return mesh.triangleCount > 0;
  const meshed = new Float64Array(faces.length);
  const p = mesh.positions;
  for (let g = 0; g < indexed.length; g += 1) {
    const face = indexed[g];
    // Start and length in indices, three to a triangle.
    const start = groups[g * 3];
    const count = groups[g * 3 + 1];
    for (let i = start; i + 2 < start + count; i += 3) {
      const a = mesh.indices[i] * 3, b = mesh.indices[i + 1] * 3, c = mesh.indices[i + 2] * 3;
      const ux = p[b] - p[a], uy = p[b + 1] - p[a + 1], uz = p[b + 2] - p[a + 2];
      const vx = p[c] - p[a], vy = p[c + 1] - p[a + 1], vz = p[c + 2] - p[a + 2];
      if (face >= 0 && face < meshed.length) meshed[face] += Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2;
    }
  }
  // The face handles are let go with everything else made in the rebuild (exactSolidFromMesh's checkpoint).
  for (let i = 0; i < faces.length; i += 1) {
    const exact = cad.getSurfaceArea(faces[i]);
    // A sliver too small to see is left to the kernel. An empty face is never right, nor one meshed well beyond
    // itself (across a hole). Too little is wrong only on a curved face: a small flat facet met by curved edges (two
    // fused spheres, half a square millimetre) loses a good part of itself to their chords.
    if (!(exact > 0.05)) continue;
    const ratio = meshed[i] / exact;
    const over = ratio > 1.25 && meshed[i] - exact > 0.25;
    const under = ratio < 0.8 && exact - meshed[i] > 0.25 && cad.surfaceType(faces[i]) !== "plane";
    if (meshed[i] === 0 || over || under) {
      debug?.(`face ${i} (${cad.surfaceType(faces[i])}) meshes ${meshed[i].toFixed(3)} of ${exact.toFixed(3)} mm²`);
      return false;
    }
  }
  return true;
}

/** No result because the time ran out: said so when asked to tell it from a free-form mesh, else just none. */
function outOfTime(options: ExactMeshOptions): null {
  options.onTimeUp?.();
  if (options.refuseFreeform) throw new Error(EXACT_MESH_TIME_MESSAGE);
  return null;
}

/** Up to this many triangles a mesh of flat faces alone is a polyhedron, even if most of its faces are single triangles. */
const POLYHEDRON_TRIANGLES = 100;

/**
 * A pyramid or a tetrahedron: every side is one triangle, which on a figure is a sign of a free-form surface. With so
 * few triangles they are taken for the body's own sides, on a coarse ball too: 80 flat faces are quick and valid (o2gp-91).
 */
function isSmallPolyhedron(seg: MeshSegmentation, triangles: number) {
  return triangles <= POLYHEDRON_TRIANGLES && seg.regions.every((region) => region.surface.kind === "plane" && !region.facet);
}

/**
 * Up to this many triangles a mesh is still built when its exact body is a facet for every triangle or two. Stefan's
 * coarse bodies on PR #2048 (386 to 2,830 triangles) take one to six seconds that way; the time grows with the square
 * of the facets (a thousand in five seconds, two thousand in seventeen), and budgetMs ends what takes longer.
 */
const FACETED_MESH_TRIANGLES = 4000;

/** With more of its surface in doubt than this, a mesh is free-form. */
const FREEFORM_SHARE = 0.5;

/** The looser tolerances tried when the first leaves faces in doubt, as multiples of it. */
const LOOSER_TOLERANCES = [4, 16];

/**
 * The mesh cut into its faces at the tightest tolerance that finds them. A CAD program's STL has its corners on the
 * surfaces to float accuracy, and the first try finds every face. A mesh divided again after it was exported (a
 * remesher, a repair, a boolean that split its long triangles) has corners on the straight chords between the old
 * ones, a few µm off a cylinder: the tight tolerance breaks its cylinders into hundreds of strips, a looser one finds
 * them whole. Looser is only taken when it is stable: the real faces of a part come out alike at four and at sixteen
 * times the tolerance, while on a free-form surface every tolerance fits other patches. A given tolerance is
 * taken as it is. The tries have three quarters of the time between them, so that a quarter at least is left for the
 * solid: the first half of that (it is the one that finds a CAD part's faces, and a large face takes its time to
 * grow), the looser ones what is left.
 */
function bestSegmentation(welded: ReturnType<typeof weldMesh>, options: ExactMeshOptions, startedAt: number, onSlightCone?: () => void): { seg: MeshSegmentation; doubtful: number; cut?: boolean } | null {
  const base = options.tolerance ?? defaultTolerance(meshDiagonal(welded));
  const search = options.budgetMs === undefined ? undefined : options.budgetMs * 0.75;
  // What a try takes beyond its share (its faces are still joined and its seams drawn) comes off the next one's.
  const left = () => options.budgetMs === undefined ? Infinity : options.budgetMs * 0.75 - (Date.now() - startedAt);
  const tryAt = (tolerance: number, share = 1) => {
    const rest = left();
    const seg = segmentMesh(welded, {
      tolerance,
      debug: options.debug,
      budgetMs: search === undefined ? undefined : Math.max(0, Math.min(search * share, rest)),
      // The quarter kept for the solid is the end of the joining and the seams as well.
      finishMs: options.budgetMs === undefined ? undefined : Math.max(0, rest + options.budgetMs * 0.25),
      freeNumbers: options.freeNumbers,
      slightCones: options.slightCones,
      straightWalls: options.straightWalls,
    });
    if (!seg) return null;
    if (seg.slightConeSeen) onSlightCone?.();
    const doubtful = freeformShare(seg);
    options.debug?.(`tolerance ${tolerance.toFixed(4)}: ${(doubtful * 100).toFixed(1)} % in doubt, ${seg.regions.length} regions`);
    return { seg, doubtful };
  };
  // Not closed, or not manifold: no tolerance mends that.
  const first = tryAt(base, options.tolerance === undefined ? 0.5 : 1);
  if (!first || first.doubtful <= 0.01 || options.tolerance !== undefined) return first;
  // `cut`: the looser tolerances might have found more, had there been the time for them.
  if (first.seg.timedOut || left() <= 0) return { ...first, cut: true };
  const near = tryAt(base * LOOSER_TOLERANCES[0], 0.5 / LOOSER_TOLERANCES.length);
  if (!near) return first;
  if (near.seg.timedOut || left() <= 0) return { ...first, cut: true };
  // The answer is one of these two, and both are mostly free-form: refused below whatever the third would find.
  if (options.requireCurved && first.doubtful > FREEFORM_SHARE && near.doubtful > FREEFORM_SHARE) return first;
  const far = tryAt(base * LOOSER_TOLERANCES[1], 0.5);
  if (!far) return first;
  // Stable: as many faces, give or take a tenth (a cylinder may come out as a cone of a fraction of a degree), and as
  // much left in doubt.
  const faces = (seg: MeshSegmentation) => seg.regions.filter((r) => !r.facet).length;
  const stable = Math.abs(faces(near.seg) - faces(far.seg)) <= Math.max(1, faces(near.seg) * 0.1) && Math.abs(near.doubtful - far.doubtful) <= 0.01;
  if (stable && near.doubtful < first.doubtful - 0.005) return near;
  return near.seg.timedOut || far.seg.timedOut ? { ...first, cut: true } : first;
}

/** Whether a solid has its mesh's volume and size: a mesh stands off its round faces by its chords, and no solid that is the same body by more. */
function standsInItsMesh(cad: OcctKernel, solid: ShapeHandle, seg: MeshSegmentation, meshVolume: number, meshArea: number) {
  if (Math.abs(cad.getVolume(solid) - Math.abs(meshVolume)) > 1.5 * chordGap(seg) + meshArea * seg.tolerance) return false;
  const chord = maxOf(seg.regions.flatMap(({ facet, surface, triangles }) => (facet || surface.kind === "plane" ? [0] : triangles.map((t) => chordOffOf(seg, t, surface).high))));
  const { xmin, ymin, zmin, xmax, ymax, zmax } = cad.getBoundingBox(solid);
  return [[xmin, xmax], [ymin, ymax], [zmin, zmax]].every(([low, high], axis) => {
    const along = seg.mesh.points.map((p) => p[axis]);
    return Math.max(Math.abs(minOf(along) - low), Math.abs(maxOf(along) - high)) <= 1.5 * chord + 2 * seg.tolerance;
  });
}

/** A mesh is looked at again for slight cones only where the first search took no more than this share of the time given. */
const SLIGHT_CONE_SHARE = 0.1;

/**
 * The faces of a mesh with cones of less than half a degree to the side among them (a post or a hole with a draft), or
 * null where they are no better than those `found` without. Such cones are left at first, as on a mesh a little off its
 * surfaces a cylinder passes for one; a tapered post then came out as a row of spheres, too wide by half a millimetre,
 * as strips of cylinders or as facets. So the mesh is only looked at again where one was seen, and the answer only
 * taken where it has fewer faces (or as many that fit twice as well), where no cylinder would do for a cone in it, and
 * where what had a round face before lies no further off the new one (betterWithSlightCones). Every other mesh is built
 * as if nobody had looked.
 */
function withSlightCones(welded: ReturnType<typeof weldMesh>, found: { seg: MeshSegmentation; doubtful: number; cut?: boolean }, options: ExactMeshOptions, startedAt: number) {
  // A tapered side has a face at either end: a ball or a ring is spared the second look.
  if (found.seg.timedOut || found.cut || found.seg.regions.length < 3) return null;
  const now = Date.now();
  const spent = now - startedAt;
  const budget = options.budgetMs;
  if (budget !== undefined && spent > budget * SLIGHT_CONE_SHARE) return null;
  // Whatever happens here, the mesh is still built as it would have been: nobody is told of a time that ran out.
  const own: ExactMeshOptions = { ...options, slightCones: true, refuseFreeform: false, onTimeUp: undefined, budgetMs: budget === undefined ? undefined : Math.min((budget - spent) / 2, 2 * spent + 500) };
  const again = bestSegmentation(welded, own, now);
  if (!again || again.cut || again.seg.timedOut || again.doubtful > found.doubtful) return null;
  // Clean, or at least far simpler: half a tapered body found among facets is no better than none of it.
  if (again.doubtful > 0.01 && again.seg.regions.length * 2 > found.seg.regions.length) return null;
  if (!betterWithSlightCones(found.seg, again.seg)) return null;
  options.debug?.(`with slight cones: ${again.seg.regions.length} regions for ${found.seg.regions.length}`);
  return { found: again, options: own, overdue: () => budget !== undefined && Date.now() - startedAt > spent + (budget - spent) / 2 };
}

/** Whether the faces found with slight cones are the better ones for the same mesh; the rules are withSlightCones'. */
function betterWithSlightCones(before: MeshSegmentation, after: MeshSegmentation) {
  const P = after.mesh.points;
  const curved = (region: MeshSegmentation["regions"][number]) => !region.facet && region.surface.kind !== "plane";
  let slight = false;
  for (const { surface, triangles } of after.regions) {
    if (!isSlightCone(surface)) continue;
    const corners = [...new Set(triangles.flatMap((t) => after.mesh.triangles[t]))].map((v) => P[v]);
    if (cylinderInstead(surface, corners, after.tolerance * 2)) return false;
    slight = true;
  }
  if (!slight) return false;
  // The room between the triangles and the faces, over the triangles that had a round face before.
  let areaBefore = 0;
  let gapBefore = 0;
  let gapAfter = 0;
  after.mesh.triangles.forEach((_, t) => {
    const [old, now] = [before.regions[before.regionOfTriangle[t]], after.regions[after.regionOfTriangle[t]]];
    if (!curved(old)) return;
    areaBefore += after.areas[t];
    gapBefore += after.areas[t] * chordOffOf(after, t, old.surface).mean;
    gapAfter += after.areas[t] * chordOffOf(after, t, now.surface).mean;
  });
  const slack = areaBefore * after.tolerance;
  if (after.regions.length < before.regions.length) return gapAfter <= gapBefore * 1.1 + slack;
  return after.regions.length === before.regions.length && gapAfter + slack < gapBefore * 0.5;
}

/**
 * How far a solid's volume may be from its mesh's: a curved face's mesh is its chords, about the area times the chord
 * height off. `chordVolume` is that gap as measured on the mesh (see chordGap), so a coarse mesh of round faces, whose
 * chords stand far off them, is not refused for the room between its triangles and the surfaces it was found to have.
 */
function volumeSlack(meshVolume: number, meshArea: number, chordVolume = 0) {
  const scaleOf = Math.max(1, Math.sqrt(meshArea));
  return Math.max(Math.abs(meshVolume) * 0.02, meshArea * Math.min(0.05, scaleOf * 1e-3)) + 1.5 * chordVolume;
}

/**
 * The volume between the curved faces' triangles and their surfaces: each triangle's area times how far its edges'
 * midpoints stand off the surface on average (the mean of a sag that is nought at the corners and grows as a square
 * between them). A sphere of 10 mm meshed to 0.3 mm has about 3 % of its volume there.
 */
function chordGap(seg: MeshSegmentation) {
  let gap = 0;
  for (const region of seg.regions) {
    if (region.facet || region.surface.kind === "plane") continue;
    for (const t of region.triangles) gap += seg.areas[t] * chordOffOf(seg, t, region.surface).mean;
  }
  return gap;
}

/** How far the middles of a triangle's edges stand off a surface: on average, and the furthest. */
function chordOffOf(seg: MeshSegmentation, t: number, surface: AnalyticSurface) {
  const [a, b, c] = seg.mesh.triangles[t].map((v) => seg.mesh.points[v]);
  const off = [scale(add(a, b), 0.5), scale(add(b, c), 0.5), scale(add(c, a), 0.5)].map((m) => maxDistance(surface, [m]));
  return { mean: off.reduce((sum, d) => sum + d, 0) / 3, high: Math.max(...off) };
}

/**
 * A mesh that is one sphere all round (a ball from the library, exported and read back) as the kernel's own sphere:
 * one face with its seam and poles where the kernel puts them. Built from faces, it would first be cut in pieces
 * along great circles and sewn and joined again, slower and with more that can go wrong for nothing.
 */
function wholeSphere(cad: OcctKernel, seg: MeshSegmentation, meshVolume: number, meshArea: number, chordVolume: number, debug?: (message: string) => void): ShapeHandle | null {
  if (seg.regions.length !== 1) return null;
  const [region] = seg.regions;
  const s = region.surface;
  if (region.facet || s.kind !== "sphere" || region.triangles.length !== seg.mesh.triangles.length) return null;
  const volume = (4 / 3) * Math.PI * s.radius ** 3;
  if (Math.abs(volume - Math.abs(meshVolume)) > volumeSlack(meshVolume, meshArea, chordVolume)) {
    debug?.(`whole sphere: volume ${volume} vs mesh ${meshVolume}`);
    return null;
  }
  const solid = cad.translate(cad.makeSphere(s.radius), s.center[0], s.center[1], s.center[2]);
  return cad.isSolid(solid) && cad.isValid(solid) ? solid : null;
}

/** The mesh's volume by the divergence theorem (positive for an outward-facing mesh). */
function signedVolume(seg: MeshSegmentation) {
  const P = seg.mesh.points;
  let v = 0;
  for (const [a, b, c] of seg.mesh.triangles) v += dot(P[a], cross(P[b], P[c])) / 6;
  return v;
}

/** Whether any region is a cylinder, cone, sphere or torus. */
function hasCurvedRegion(seg: MeshSegmentation) {
  return seg.regions.some((region) => !region.facet && region.surface.kind !== "plane");
}

/** These regions' triangles become facets, one flat piece each. */
function demote(seg: MeshSegmentation, regions: Set<number>): MeshSegmentation {
  const P = seg.mesh.points;
  const out = seg.regions.filter((r) => !regions.has(r.id)).map((r) => ({ ...r, triangles: r.triangles.slice() }));
  for (const id of regions) {
    for (const t of seg.regions[id].triangles) {
      const n = seg.normals[t];
      out.push({ id: -1, surface: { kind: "plane", normal: n, offset: dot(n, P[seg.mesh.triangles[t][0]]) }, triangles: [t], facet: true });
    }
  }
  out.forEach((r, i) => { r.id = i; });
  const regionOfTriangle = new Int32Array(seg.mesh.triangles.length);
  for (const r of out) for (const t of r.triangles) regionOfTriangle[t] = r.id;
  return { ...seg, regions: out, regionOfTriangle };
}

type Built = { solid: ShapeHandle | null; meshable?: boolean; failedRegions: Set<number> };

function buildSolid(cad: OcctKernel, seg: MeshSegmentation, topo: MeshTopology, meshVolume: number, meshArea: number, chordVolume: number, overdue: () => boolean, freeNumbers: boolean, debug?: (message: string) => void): Built {
  const failedRegions = new Set<number>();
  const tolerance = seg.tolerance;
  debugChains = debug;
  snapEmptyChains(topo, tolerance);
  const edgesOf = new Map<number, ShapeHandle[]>();
  const edgeFailed = new Set<number>();
  // Rings with a face that cannot be right: never handed to the kernel's sewing, which may not come back from them. Rings
  // only: nothing else was found to do this (letters and digits in two fonts, raised and cut in).
  const unsound = new Set<number>();
  const markUnsound = (...pieces: number[]) => {
    for (const id of pieces) if (!topo.pieces[id].facet && topo.pieces[id].surface.kind === "torus") unsound.add(topo.pieces[id].region);
  };
  for (const chain of topo.chains) {
    if (overdue()) return { solid: null, failedRegions: new Set() };
    try {
      if (chainWithoutLength(topo, chain.id, tolerance)) markUnsound(chain.left, chain.right);
      const made = chainEdges(cad, topo, chain.id, tolerance);
      edgesOf.set(chain.id, made);
      debug?.(`chain ${chain.id} ${topo.pieces[chain.left].surface.kind}${chain.left}/${topo.pieces[chain.right].surface.kind}${chain.right}${chain.closed ? " closed" : ""}${chain.cut ? " cut" : ""}: ${made.map((e) => curveTypeOf(cad, e)).join(",")} pts ${topo.chainPoints.get(chain.id)!.length}`);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      debug?.(`chain ${chain.id} (${topo.pieces[chain.left].surface.kind}/${topo.pieces[chain.right].surface.kind}): ${String(error)}`);
      edgeFailed.add(chain.id);
      const a = topo.pieces[chain.left], b = topo.pieces[chain.right];
      if (!a.facet && a.surface.kind !== "plane") failedRegions.add(a.region);
      else if (!b.facet && b.surface.kind !== "plane") failedRegions.add(b.region);
    }
  }
  if (failedRegions.size > 0) return { solid: null, failedRegions };
  const faces: ShapeHandle[] = [];
  const loopsOf = new Map<number, typeof topo.loops>();
  for (const loop of topo.loops) (loopsOf.get(loop.piece) ?? loopsOf.set(loop.piece, []).get(loop.piece)!).push(loop);
  for (const piece of topo.pieces) {
    const loops = loopsOf.get(piece.id) ?? [];
    if (loops.length === 0) continue;
    if (overdue()) return { solid: null, failedRegions: new Set() };
    try {
      const wires = loops.map((loop) => {
        const edges: ShapeHandle[] = [];
        for (const part of loop.parts) {
          const list = edgesOf.get(part.chain)!;
          edges.push(...(part.reversed ? list.slice().reverse() : list));
        }
        return { wire: cad.makeWire(edges), area: loopArea(topo, piece, loop.parts) };
      });
      wires.sort((a, b) => b.area - a.area);
      const [outer, ...holes] = wires;
      let face: ShapeHandle;
      if (piece.surface.kind === "plane") {
        try {
          face = cad.makeFace(outer.wire);
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
          // Spline or ellipse edges a hair off the plane: build on the plane itself.
          face = cad.makeFaceOnSurface(planeFace(cad, piece.surface, piece, seg), outer.wire);
        }
      } else {
        // On a bounded surface a wire can bound the piece or everything round it: the one near the mesh's area wins.
        const base = surfaceFace(cad, piece, topo, seg, freeNumbers);
        const meshAreaOfPiece = piece.triangles.reduce((sum, t) => sum + seg.areas[t], 0);
        const sized = (f: ShapeHandle) => {
          try {
            return cad.getSurfaceArea(cad.fixShape(f));
          } catch (error) {
            if (isKernelMemoryFault(error)) throw error;
            return NaN;
          }
        };
        face = cad.makeFaceOnSurface(base, outer.wire);
        const area = sized(face);
        if (!(area > meshAreaOfPiece * 0.7 && area < meshAreaOfPiece * 1.4)) {
          const flipped = cad.makeFaceOnSurface(base, cad.reverseShape(outer.wire));
          const other = sized(flipped);
          debug?.(`piece ${piece.id} ${piece.surface.kind}: area ${area.toFixed(2)}, flipped ${other.toFixed(2)}, mesh ${meshAreaOfPiece.toFixed(2)}`);
          // A face the kernel could not measure is no better than the other way round: the flipped one is taken then.
          if (Number.isFinite(other) && (!Number.isFinite(area) || Math.abs(other - meshAreaOfPiece) < Math.abs(area - meshAreaOfPiece))) face = flipped;
          if (holes.length === 0 && partsTheRingWrongly(piece.surface, area, other, meshAreaOfPiece)) markUnsound(piece.id);
        }
      }
      if (holes.length > 0) {
        // A face built on a curved surface has no extent until it is fixed; holes go in after.
        if (piece.surface.kind !== "plane") face = cad.fixShape(face);
        face = cad.addHolesInFace(face, holes.map((h) => h.wire));
      }
      face = facingOut(cad, face, piece, seg);
      if (debug) {
        const meshAreaOfPiece = piece.triangles.reduce((sum, t) => sum + seg.areas[t], 0);
        debug(`face ${piece.id} ${piece.surface.kind}${piece.facet ? " facet" : ""}: area ${cad.getSurfaceArea(face).toFixed(3)} mesh ${meshAreaOfPiece.toFixed(3)} loops ${loops.length} valid ${cad.isValid(face)} edges ${cad.subShapeCount(face, "edge")} chains ${loops.map((l) => l.parts.map((q) => `${q.chain}${q.reversed ? "r" : ""}`).join(" ")).join(" / ")}`);
      }
      faces.push(face);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      debug?.(`piece ${piece.id} ${piece.surface.kind} (${loops.length} loops): ${String(error)}`);
      if (piece.surface.kind !== "plane" && !piece.facet) failedRegions.add(piece.region);
      else return { solid: null, failedRegions };
    }
  }
  if (failedRegions.size > 0) return { solid: null, failedRegions };
  // With such a face no body was seen to close, so nothing is lost by not trying. A body whose edges have saved numbers
  // ends as it did after the sewing had failed: with every round face given up. One without only gives up these.
  if (unsound.size > 0) {
    debug?.(`regions ${[...unsound].join(",")} have faces that cannot be right: not sewn`);
    return { solid: null, failedRegions: freeNumbers ? unsound : new Set() };
  }
  if (debug) {
    try {
      const shell = cad.sew(faces, 1e-4);
      const map = cad.edgeToFaceMap(shell, 2147483647);
      const counts = new Map<number, number>();
      for (let i = 0; i + 1 < map.length; i += 2) counts.set(map[i], (counts.get(map[i]) ?? 0) + 1);
      const edges = cad.getSubShapes(shell, "edge");
      const hashes = cad.subShapeHashes(shell, "edge", 2147483647);
      const free = edges.filter((_, i) => (counts.get(hashes[i]) ?? 0) < 2);
      debug(`sewn shell: ${cad.subShapeCount(shell, "face")} faces, ${edges.length} edges, map ${map.length}, free ${free.length}: ${free.slice(0, 6).map((e) => { const q = cad.curveParameters(e); const a = cad.curvePointAtParam(e, q.first), b = cad.curvePointAtParam(e, q.last); return `${cad.curveType(e)} ${a.x.toFixed(2)},${a.y.toFixed(2)},${a.z.toFixed(2)}->${b.x.toFixed(2)},${b.y.toFixed(2)},${b.z.toFixed(2)}`; }).join(" ; ")}`);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      debug(`sew check failed: ${String(error)}`);
    }
  }
  for (const sewTolerance of [1e-6, 1e-5, 1e-4, tolerance, tolerance * 5]) {
    if (overdue()) return { solid: null, failedRegions: new Set() };
    const sewMark = cad.checkpoint();
    let keepSew = false;
    try {
      let solid = cad.sewAndSolidify(faces, sewTolerance);
      solid = cad.fixShape(solid);
      if (!cad.isSolid(solid)) { debug?.(`sew ${sewTolerance}: not a solid`); continue; }
      const steps: string[] = [];
      const note = (label: string) => { if (debug) steps.push(`${label}:${cad.isValid(solid) ? "ok" : "bad"}`); };
      note("sewn");
      solid = cad.healSolid(solid, sewTolerance);
      note("healed");
      solid = cad.fixFaceOrientations(solid);
      note("oriented");
      solid = cad.removeDegenerateEdges(solid);
      note("degenerate");
      const apart = solid;
      /** The solid, valid and of the mesh's volume, turned outward; null when it is not. */
      const checked = (candidate: ShapeHandle, label: string): ShapeHandle | null => {
        let shape = candidate;
        if (!cad.isValid(shape)) shape = cad.fixShape(shape);
        if (!cad.isSolid(shape) || !cad.isValid(shape)) { debug?.(`sew ${sewTolerance} ${label}: invalid (${steps.join(" ")})`); return null; }
        let volume = cad.getVolume(shape);
        if (volume < 0) {
          shape = cad.reverseShape(shape);
          volume = cad.getVolume(shape);
        }
        if (Math.abs(volume - Math.abs(meshVolume)) > volumeSlack(meshVolume, meshArea, chordVolume)) {
          debug?.(`sew ${sewTolerance} ${label}: volume ${volume} vs mesh ${meshVolume}; faces ${cad.getSubShapes(shape, "face").map((f) => `${cad.surfaceType(f)} ${cad.getSurfaceArea(f).toFixed(1)}`).join(", ")}`);
          return null;
        }
        return shape;
      };
      // The pieces of one surface joined into one face again. Joining them can be what breaks it (the eight pieces of
      // a whole sphere became faces of no area, a solid of no volume): then the pieces stay apart.
      let unified: ShapeHandle | null = null;
      try {
        unified = cad.unifySameDomain(apart);
        solid = unified;
        note("unified");
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
        debug?.(`sew ${sewTolerance}: unify failed: ${String(error)}`);
      }
      // Joined, a face can also come out that the kernel does not mesh (a whole ring, no triangles at all): then the
      // pieces apart, if they mesh. A solid that meshes neither way goes back all the same, for its caller to judge.
      if (overdue()) return { solid: null, failedRegions };
      const joined = unified && checked(unified, "unified");
      if (joined && meshesWhole(cad, joined, overdue, debug)) { keepSew = true; return { solid: joined, meshable: true, failedRegions }; }
      if (overdue()) return { solid: null, failedRegions };
      const separate = checked(apart, "apart");
      if (separate && meshesWhole(cad, separate, overdue, debug)) { keepSew = true; return { solid: separate, meshable: true, failedRegions }; }
      if (overdue()) return { solid: null, failedRegions };
      const done = joined ?? separate;
      if (done) { keepSew = true; return { solid: done, meshable: false, failedRegions }; }
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      debug?.(`sew ${sewTolerance}: ${String(error)}`);
    } finally {
      if (!keepSew) {
        try {
          cad.releaseSince(sewMark);
        } catch (error) {
          if (isKernelMemoryFault(error)) throw error;
        }
      }
    }
  }
  return { solid: null, failedRegions };
}

/**
 * Where two cuts of one face cross (two great circles of a sphere), the mesh's jagged outline leaves a chain between
 * two of its pieces whose ends were both moved onto the crossing. It gets no edge: the edges either side meet there.
 */
function emptyChain(topo: MeshTopology, id: number, tolerance: number) {
  const chain = topo.chains[id];
  if (chain.closed || topo.pieces[chain.left].region !== topo.pieces[chain.right].region) return false;
  const pts = topo.chainPoints.get(id)!;
  return norm(sub(pts[pts.length - 1], pts[0])) <= tolerance * 0.01;
}

/** For the debug lines: an edge the kernel has no curve for makes curveType throw, and must not change what is built. */
function curveTypeOf(cad: OcctKernel, edge: ShapeHandle) {
  try {
    return cad.curveType(edge);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    return "none";
  }
}

/** A face this many times larger than its triangles is not theirs. No body that came out had one over twice. */
const FAR_TOO_LARGE = 10;

/**
 * Whether an outline parts a ring in two faces that are both far larger than its triangles: a quarter of a narrow ring
 * and the rest, for a strip of it. With two such faces, on an engraved "j", the kernel did not come back from joining the
 * sewn ones (unifySameDomain). Together they are the whole ring; where it says "the whole ring" both ways round it has only
 * not measured a sliver, and such a ring closes.
 */
function partsTheRingWrongly(surface: AnalyticSurface, area: number, flipped: number, meshed: number) {
  if (surface.kind !== "torus") return false;
  const whole = 4 * Math.PI ** 2 * surface.major * surface.minor;
  return Math.abs(area + flipped - whole) < whole * 0.02 && Math.min(area, flipped) > meshed * FAR_TOO_LARGE;
}

/** The kernel's own measure (Precision::Confusion): points closer than this are one to it. */
const KERNEL_SAME_POINT = 1e-7;

/**
 * Between two surfaces an edge whose points all came onto one: a ring too narrow for its bend, fitted to the small
 * rounding of a letter, runs together in a point on its rim. No face can be laid along such an edge. The kernel makes
 * something of it all the same, a third of a millimetre wide, and its sewing takes about five times as long with each such
 * face: a second for seven of them, and for the seventeen of an "8" it had not come back after four minutes.
 */
function chainWithoutLength(topo: MeshTopology, id: number, tolerance: number) {
  const chain = topo.chains[id];
  if (chain.closed || topo.pieces[chain.left].facet || topo.pieces[chain.right].facet || emptyChain(topo, id, tolerance)) return false;
  const pts = topo.chainPoints.get(id)!;
  return pts.every((p) => norm(sub(p, pts[0])) <= KERNEL_SAME_POINT);
}

/**
 * The two ends of each chain of no length made the very same point, in every chain that ends there: a hair apart
 * (each was solved on its own), the edges either side would not join into a wire, and the face would lose one.
 */
function snapEmptyChains(topo: MeshTopology, tolerance: number) {
  const moved = new Map<number, V3>();
  const at = (vertex: number, p: V3) => moved.get(vertex) ?? p;
  for (const chain of topo.chains) {
    if (!emptyChain(topo, chain.id, tolerance)) continue;
    const pts = topo.chainPoints.get(chain.id)!;
    const first = chain.vertices[0], last = chain.vertices[chain.vertices.length - 1];
    if (first !== last) moved.set(last, at(first, pts[0]));
  }
  if (moved.size === 0) return;
  for (const chain of topo.chains) {
    if (chain.closed) continue;
    const pts = topo.chainPoints.get(chain.id)!.slice();
    pts[0] = at(chain.vertices[0], pts[0]);
    pts[pts.length - 1] = at(chain.vertices[chain.vertices.length - 1], pts[pts.length - 1]);
    topo.chainPoints.set(chain.id, pts);
  }
}

/** The edges of a chain, first to last: a line, one or two arcs, a spline, or for a facet's side the mesh's own segments. */
let debugChains: ((message: string) => void) | undefined;

function chainEdges(cad: OcctKernel, topo: MeshTopology, id: number, tolerance: number): ShapeHandle[] {
  const chain = topo.chains[id];
  const pts = topo.chainPoints.get(id)!;
  const a = topo.pieces[chain.left], b = topo.pieces[chain.right];
  const closed = chain.closed;
  if (emptyChain(topo, id, tolerance)) {
    debugChains?.(`chain ${id} has no length: ${pts.length} points`);
    return [];
  }
  const ring = closed ? [...pts, pts[0]] : pts;
  if (a.facet || b.facet) {
    const out: ShapeHandle[] = [];
    for (let i = 0; i + 1 < ring.length; i += 1) out.push(cad.makeLineEdge(vec(ring[i]), vec(ring[i + 1])));
    return out;
  }
  const surfaces: AnalyticSurface[] = a.region === b.region ? (chain.cut ? [a.surface, chain.cut] : [a.surface]) : [a.surface, b.surface];
  if (chain.cut && !closed) {
    const exact = cutEdge(cad, a.surface, chain.cut, pts);
    if (exact) return [exact];
  }
  // Midpoints between the chain's points, moved onto both surfaces too: a coarse mesh has few points on an edge. Not
  // where the two surfaces touch: there the mesh's own points are the edge.
  const dense: V3[] = [];
  const tangent = topo.tangentChains.has(id);
  for (let i = 0; i + 1 < ring.length; i += 1) {
    dense.push(ring[i]);
    if (tangent) continue;
    const mid = scale(add(ring[i], ring[i + 1]), 0.5);
    // The middle of a chord stands off a coarse rim by more than a point is moved otherwise (0.4 mm on 16 sides of a
    // 40 mm cylinder): left there, the edge became a wave through corners and middles. At most half the chord it can be.
    const solved = topo.exactEdges
      ? solveOnto(mid, surfaces, tolerance * 4, Math.max(tolerance * 80, norm(sub(ring[i + 1], ring[i])) / 2))
      : solveOnto(mid, surfaces, tolerance * 4);
    dense.push(solved ? (topo.exactEdges ? exactlyOnto(solved, surfaces, tolerance * 4) : solved) : mid);
  }
  dense.push(ring[ring.length - 1]);
  const ellipse = a.region !== b.region ? planeCylinderEllipse(a.surface, b.surface) : null;
  if (ellipse && !tangent) {
    const edges = ellipseEdges(cad, ellipse, dense, closed);
    if (edges) return edges;
  }
  if (!closed) {
    const start = dense[0], end = dense[dense.length - 1];
    if (offLine(dense, start, end) <= tolerance) return [cad.makeLineEdge(vec(start), vec(end))];
    const circle = fitCircle3D(dense);
    if (circle && circle.error <= tolerance) {
      const mid = arcMidpoint(circle, dense, onCircle(circle, dense[Math.floor(dense.length / 2)]));
      return [cad.makeArcEdge(vec(start), vec(mid), vec(end))];
    }
    if (debugChains) debugChains(`chain ${id} spline: line off ${offLine(dense, start, end).toExponential(2)}, circle error ${circle?.error.toExponential(2)}, points ${dense.map((p) => p.map((v) => v.toFixed(4)).join(" ")).join(" | ")}`);
    return [splineEdge(cad, dense)];
  }
  // A closed chain in two halves, so each edge has two ends of its own.
  const half = Math.floor((dense.length - 1) / 2);
  const firstHalf = dense.slice(0, half + 1), secondHalf = dense.slice(half);
  const circle = fitCircle3D(dense);
  if (circle && circle.error <= tolerance) {
    const p0 = onCircle(circle, dense[0]), p1 = onCircle(circle, dense[half]);
    return [
      cad.makeArcEdge(vec(p0), vec(onCircle(circle, firstHalf[Math.floor(firstHalf.length / 2)])), vec(p1)),
      cad.makeArcEdge(vec(p1), vec(onCircle(circle, secondHalf[Math.floor(secondHalf.length / 2)])), vec(p0)),
    ];
  }
  return [splineEdge(cad, firstHalf), splineEdge(cad, secondHalf)];
}

type Ellipse = { center: V3; normal: V3; xDir: V3; yDir: V3; major: number; minor: number };

/** Where a plane cuts a cylinder at a slant: an ellipse, its minor radius the cylinder's. Null when square or along it. */
function planeCylinderEllipse(a: AnalyticSurface, b: AnalyticSurface): Ellipse | null {
  const plane = a.kind === "plane" ? a : b.kind === "plane" ? b : null;
  const cyl = a.kind === "cylinder" ? a : b.kind === "cylinder" ? b : null;
  if (!plane || !cyl) return null;
  const c = Math.abs(dot(plane.normal, cyl.axis));
  if (c > 1 - 1e-6 || c < 1e-3) return null;
  const t = (plane.offset - dot(plane.normal, cyl.origin)) / dot(plane.normal, cyl.axis);
  const center = add(cyl.origin, scale(cyl.axis, t));
  const xDir = unit(sub(cyl.axis, scale(plane.normal, dot(cyl.axis, plane.normal))));
  return { center, normal: plane.normal, xDir, yDir: cross(plane.normal, xDir), major: cyl.radius / c, minor: cyl.radius };
}

function ellipseEdges(cad: OcctKernel, e: Ellipse, pts: V3[], closed: boolean): ShapeHandle[] | null {
  const param = (p: V3) => {
    const d = sub(p, e.center);
    return Math.atan2(dot(d, e.yDir) / e.minor, dot(d, e.xDir) / e.major);
  };
  const at = (t: number): V3 => add(e.center, add(scale(e.xDir, e.major * Math.cos(t)), scale(e.yDir, e.minor * Math.sin(t))));
  // An open ellipse edge must meet its neighbours at the chain's exact corners (well inside OCCT's 1e-7 vertex
  // tolerance), otherwise makeWire drops the disconnected edges and breaks the face.
  if (!closed) {
    const start = pts[0], end = pts[pts.length - 1];
    if (norm(sub(start, at(param(start)))) > 1e-8 || norm(sub(end, at(param(end)))) > 1e-8) return null;
  }
  const TWO_PI = 2 * Math.PI;
  const arc = (from: V3, through: V3, to: V3) => {
    const t0 = param(from), tm = param(through), t1 = param(to);
    const span = (((t1 - t0) % TWO_PI) + TWO_PI) % TWO_PI;
    const mid = (((tm - t0) % TWO_PI) + TWO_PI) % TWO_PI;
    if (mid < span) return cad.makeEllipseArc(vec(e.center), vec(e.normal), e.major, e.minor, t0, t0 + span, vec(e.xDir));
    return cad.makeEllipseArc(vec(e.center), vec(e.normal), e.major, e.minor, t1, t1 + (TWO_PI - span), vec(e.xDir));
  };
  try {
    if (!closed) {
      let total = 0;
      let prev = param(pts[0]);
      for (let i = 1; i < pts.length; i += 1) {
        const cur = param(pts[i]);
        let step = cur - prev;
        if (step > Math.PI) step -= TWO_PI;
        else if (step < -Math.PI) step += TWO_PI;
        total += step;
        prev = cur;
      }
      if (Math.abs(total) > 1e-9 && Math.abs(total) < TWO_PI - 1e-6) {
        const t0 = param(pts[0]), t1 = param(pts[pts.length - 1]);
        const span = (((t1 - t0) % TWO_PI) + TWO_PI) % TWO_PI;
        return [
          total > 0
            ? cad.makeEllipseArc(vec(e.center), vec(e.normal), e.major, e.minor, t0, t0 + span, vec(e.xDir))
            : cad.makeEllipseArc(vec(e.center), vec(e.normal), e.major, e.minor, t1, t1 + (TWO_PI - span), vec(e.xDir)),
        ];
      }
      return [arc(pts[0], pts[Math.floor(pts.length / 2)], pts[pts.length - 1])];
    }
    const half = Math.floor((pts.length - 1) / 2);
    return [arc(pts[0], pts[Math.floor(half / 2)], pts[half]), arc(pts[half], pts[Math.floor((half + pts.length - 1) / 2)], pts[0])];
  } catch (error) {
    // An arc the kernel cannot make leaves the edge to be made of straight pieces; a kernel out of memory is no such case.
    if (isKernelMemoryFault(error)) throw error;
    return null;
  }
}

/**
 * The edge where a face was cut in pieces, from the surface and the cutting plane alone: a cylinder's or a cone's is a
 * straight line, a sphere's a great circle, a torus's a circle of its tube or, cut along the plane the ring lies in,
 * its inner or outer circle. Null when its ends are not on it.
 */
function cutEdge(cad: OcctKernel, s: AnalyticSurface, cut: AnalyticSurface, pts: V3[]): ShapeHandle | null {
  const start = pts[0], end = pts[pts.length - 1];
  if (s.kind === "cylinder" || s.kind === "cone") return cad.makeLineEdge(vec(start), vec(end));
  if (cut.kind !== "plane") return null;
  let center: V3, radius: number;
  if (s.kind === "sphere") {
    center = s.center;
    radius = s.radius;
  } else if (s.kind === "torus" && Math.abs(dot(cut.normal, s.axis)) > 1 - 1e-9) {
    center = s.center;
    radius = norm(sub(start, center)) > s.major ? s.major + s.minor : s.major - s.minor;
  } else if (s.kind === "torus") {
    const d = sub(scale(add(start, end), 0.5), s.center);
    const h = dot(d, s.axis);
    const radial = unit(sub(d, scale(s.axis, h)));
    center = add(s.center, scale(radial, s.major));
    radius = s.minor;
  } else return null;
  // Through the middle of the chain's own points, on the circle in the cutting plane.
  const middle = pts[Math.floor(pts.length / 2)];
  const toCircle = (p: V3): V3 | null => {
    const d = sub(p, center);
    const inPlane = sub(d, scale(cut.normal, dot(d, cut.normal)));
    if (norm(inPlane) < 1e-9) return null;
    return add(center, scale(unit(inPlane), radius));
  };
  if (Math.abs(norm(sub(start, center)) - radius) > 1e-3 || Math.abs(norm(sub(end, center)) - radius) > 1e-3) return null;
  const mid = pts.length <= 2 ? toCircle(scale(add(start, end), 0.5)) : toCircle(middle);
  if (!mid) return null;
  const safeMid = pts.length > 2 ? arcMidpoint({ center, normal: cut.normal, radius }, pts, mid) : mid;
  return cad.makeArcEdge(vec(start), vec(safeMid), vec(end));
}

/**
 * A point on `circle` lying on the arc that `pts` actually walks from `pts[0]` to `pts[pts.length - 1]`.
 * Keeps `fallbackMid` when it already lies on that side (no change to existing arcs), and replaces it with the arc's
 * angular midpoint when a solved corner overshot the chain's middle point (which otherwise wraps the complementary arc).
 */
function arcMidpoint(circle: { center: V3; normal: V3; radius: number }, pts: V3[], fallbackMid: V3): V3 {
  const TWO_PI = 2 * Math.PI;
  const [u, v] = perpendicularFrame(circle.normal);
  const angle = (p: V3) => {
    const d = sub(p, circle.center);
    return Math.atan2(dot(d, v), dot(d, u));
  };
  let total = 0;
  let prev = angle(pts[0]);
  for (let i = 1; i < pts.length; i += 1) {
    const cur = angle(pts[i]);
    let step = cur - prev;
    if (step > Math.PI) step -= TWO_PI;
    else if (step < -Math.PI) step += TWO_PI;
    total += step;
    prev = cur;
  }
  if (!(Math.abs(total) > 1e-9 && Math.abs(total) < TWO_PI - 1e-6)) return fallbackMid;
  const a0 = angle(pts[0]);
  const a1 = angle(pts[pts.length - 1]);
  const am = angle(fallbackMid);
  const span = (((a1 - a0) % TWO_PI) + TWO_PI) % TWO_PI;
  const mid = (((am - a0) % TWO_PI) + TWO_PI) % TWO_PI;
  const wantCcw = total > 0;
  const midIsCcw = mid > 1e-9 && mid < span - 1e-9;
  const midIsCw = mid > span + 1e-9 && mid < TWO_PI - 1e-9;
  if ((wantCcw && midIsCcw) || (!wantCcw && midIsCw)) return fallbackMid;
  const target = wantCcw ? a0 + span / 2 : a0 - (TWO_PI - span) / 2;
  return add(circle.center, add(scale(u, circle.radius * Math.cos(target)), scale(v, circle.radius * Math.sin(target))));
}

function offLine(points: V3[], a: V3, b: V3) {
  const d = sub(b, a);
  const len = norm(d);
  if (len < 1e-12) return Infinity;
  const u = scale(d, 1 / len);
  let worst = 0;
  for (const p of points) {
    const w = sub(p, a);
    worst = Math.max(worst, norm(sub(w, scale(u, dot(w, u)))));
  }
  return worst;
}

function onCircle(circle: { center: V3; normal: V3; radius: number }, p: V3): V3 {
  const d = sub(p, circle.center);
  const inPlane = sub(d, scale(circle.normal, dot(d, circle.normal)));
  return add(circle.center, scale(unit(inPlane), circle.radius));
}

/**
 * A cubic spline through the points (chord-length parameters, clamped ends), as a B-spline edge: at most 60 points
 * go in, picked evenly with both ends kept.
 */
function splineEdge(cad: OcctKernel, allPoints: V3[]): ShapeHandle {
  const step = Math.max(1, Math.ceil((allPoints.length - 1) / 59));
  const points: V3[] = [];
  for (let i = 0; i < allPoints.length - 1; i += step) points.push(allPoints[i]);
  points.push(allPoints[allPoints.length - 1]);
  const n = points.length;
  if (n === 2) return cad.makeLineEdge(vec(points[0]), vec(points[1]));
  const degree = n === 3 ? 2 : 3;
  // Chord-length parameters.
  const u = [0];
  for (let i = 1; i < n; i += 1) u.push(u[i - 1] + Math.max(1e-12, norm(sub(points[i], points[i - 1]))));
  const total = u[n - 1];
  for (let i = 0; i < n; i += 1) u[i] /= total;
  // Knots by averaging (The NURBS Book, 9.8).
  const knots: number[] = [];
  for (let i = 0; i <= degree; i += 1) knots.push(0);
  for (let j = 1; j <= n - 1 - degree; j += 1) {
    let sum = 0;
    for (let i = j; i < j + degree; i += 1) sum += u[i];
    knots.push(sum / degree);
  }
  for (let i = 0; i <= degree; i += 1) knots.push(1);
  // Solve N P = Q for the poles.
  const N = u.map((t) => basisRow(t, degree, knots, n));
  const poles: V3[] = [];
  const solved = [0, 1, 2].map((k) => gauss(N.map((row) => row.slice()), points.map((p) => p[k])));
  if (solved.some((s) => !s)) throw new Error("no spline through these points");
  for (let i = 0; i < n; i += 1) poles.push([solved[0]![i], solved[1]![i], solved[2]![i]]);
  // Distinct knots and their multiplicities, as OCCT takes them.
  const distinct: number[] = [], mults: number[] = [];
  for (const k of knots) {
    if (distinct.length > 0 && Math.abs(k - distinct[distinct.length - 1]) < 1e-12) mults[mults.length - 1] += 1;
    else { distinct.push(k); mults.push(1); }
  }
  return cad.makeBSplineEdge(poles.flatMap((p) => p), poles.map(() => 1), distinct, mults, degree);
}

function basisRow(t: number, p: number, U: number[], n: number): number[] {
  const row = new Array(n).fill(0);
  if (t >= 1 - 1e-12) { row[n - 1] = 1; return row; }
  if (t <= 1e-12) { row[0] = 1; return row; }
  let span = p;
  while (span < n - 1 && U[span + 1] <= t) span += 1;
  const N = new Array(p + 1).fill(0);
  N[0] = 1;
  const left = new Array(p + 1).fill(0), right = new Array(p + 1).fill(0);
  for (let j = 1; j <= p; j += 1) {
    left[j] = t - U[span + 1 - j];
    right[j] = U[span + j] - t;
    let saved = 0;
    for (let r = 0; r < j; r += 1) {
      const temp = N[r] / (right[r + 1] + left[j - r]);
      N[r] = saved + right[r + 1] * temp;
      saved = left[j - r] * temp;
    }
    N[j] = saved;
  }
  for (let j = 0; j <= p; j += 1) row[span - p + j] = N[j];
  return row;
}

function gauss(A: number[][], b: number[]): number[] | null {
  const n = b.length;
  const m = A.map((row, i) => [...row, b[i]]);
  for (let c = 0; c < n; c += 1) {
    let piv = c;
    for (let r = c + 1; r < n; r += 1) if (Math.abs(m[r][c]) > Math.abs(m[piv][c])) piv = r;
    if (Math.abs(m[piv][c]) < 1e-14) return null;
    [m[c], m[piv]] = [m[piv], m[c]];
    for (let r = c + 1; r < n; r += 1) {
      const f = m[r][c] / m[c][c];
      if (f === 0) continue;
      for (let k = c; k <= n; k += 1) m[r][k] -= f * m[c][k];
    }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r -= 1) {
    let s = m[r][n];
    for (let k = r + 1; k < n; k += 1) s -= m[r][k] * x[k];
    x[r] = s / m[r][r];
  }
  return x;
}

/** How big a loop is, to tell a piece's outline from its holes: its area projected across the piece's surface. */
function loopArea(topo: MeshTopology, piece: Piece, parts: { chain: number; reversed: boolean }[]) {
  const pts: V3[] = [];
  for (const part of parts) {
    const list = topo.chainPoints.get(part.chain)!;
    for (const p of part.reversed ? list.slice().reverse() : list) pts.push(p);
  }
  const s = piece.surface;
  const project = (p: V3): [number, number] => {
    if (s.kind === "plane") {
      const [u, v] = perpendicularFrame(s.normal);
      return [dot(p, u), dot(p, v)];
    }
    if (s.kind === "sphere") {
      const middle = piece.middle ?? [1, 0, 0];
      const [u, v] = perpendicularFrame(middle);
      const d = unit(sub(p, s.center));
      return [dot(d, u), dot(d, v)];
    }
    const origin = s.kind === "cone" ? s.apex : s.kind === "cylinder" ? s.origin : s.center;
    const axis = s.axis;
    const [u, v] = perpendicularFrame(axis);
    const middle = piece.middle ?? u;
    const d = sub(p, origin);
    const mu = dot(middle, u), mv = dot(middle, v);
    const angle = Math.atan2(dot(d, v), dot(d, u)) - Math.atan2(mv, mu);
    const wrapped = Math.atan2(Math.sin(angle), Math.cos(angle));
    if (s.kind === "torus") {
      const h = dot(d, axis);
      const rho = norm(sub(d, scale(axis, h)));
      return [wrapped, Math.atan2(h, rho - s.major)];
    }
    return [wrapped, dot(d, axis)];
  };
  const uv = pts.map(project);
  let area = 0;
  for (let i = 0; i < uv.length; i += 1) {
    const [x1, y1] = uv[i], [x2, y2] = uv[(i + 1) % uv.length];
    area += x1 * y2 - x2 * y1;
  }
  return Math.abs(area / 2);
}

/**
 * The face turned to face out of the solid, the way the mesh's triangles face: a swept face's normal follows the
 * direction of its sweep, not the side the material is on.
 */
function facingOut(cad: OcctKernel, face: ShapeHandle, piece: Piece, seg: MeshSegmentation): ShapeHandle {
  let best = piece.triangles[0];
  for (const t of piece.triangles) if (seg.areas[t] > seg.areas[best]) best = t;
  const [a, b, c] = seg.mesh.triangles[best].map((v) => seg.mesh.points[v]);
  const middle = scale(add(add(a, b), c), 1 / 3);
  try {
    const uv = cad.uvFromPoint(face, vec(middle));
    const n = cad.surfaceNormal(face, uv.u, uv.v);
    if (n.x * seg.normals[best][0] + n.y * seg.normals[best][1] + n.z * seg.normals[best][2] < 0) return cad.reverseShape(face);
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
    // keep it as built
  }
  return face;
}

/** A square of the plane larger than the piece. */
function planeFace(cad: OcctKernel, plane: { normal: V3; offset: number }, piece: Piece, seg: MeshSegmentation): ShapeHandle {
  const [u, v] = perpendicularFrame(plane.normal);
  let lo = [Infinity, Infinity], hi = [-Infinity, -Infinity];
  for (const t of piece.triangles) for (const w of seg.mesh.triangles[t]) {
    const p = seg.mesh.points[w];
    lo = [Math.min(lo[0], dot(p, u)), Math.min(lo[1], dot(p, v))];
    hi = [Math.max(hi[0], dot(p, u)), Math.max(hi[1], dot(p, v))];
  }
  const m = Math.max(1, (hi[0] - lo[0] + hi[1] - lo[1]) * 0.2);
  const at = (x: number, y: number) => vec(add(scale(plane.normal, plane.offset), add(scale(u, x), scale(v, y))));
  const corners = [at(lo[0] - m, lo[1] - m), at(hi[0] + m, lo[1] - m), at(hi[0] + m, hi[1] + m), at(lo[0] - m, hi[1] + m)];
  return cad.makeFace(cad.makeWire(corners.map((c, i) => cad.makeLineEdge(c, corners[(i + 1) % 4]))));
}

/** The 3x4 matrix that carries the primitive's frame (x seam, z axis) to the given one. */
function frameMatrix(x: V3, z: V3, origin: V3): number[] {
  const y = cross(z, x);
  return [x[0], y[0], z[0], origin[0], x[1], y[1], z[1], origin[1], x[2], y[2], z[2], origin[2]];
}

/** A face of the piece's surface, larger than the piece, its seam turned to the far side of it. */
function surfaceFace(cad: OcctKernel, piece: Piece, topo: MeshTopology, seg: MeshSegmentation, freeNumbers: boolean): ShapeHandle {
  const s = piece.surface;
  const P = seg.mesh.points;
  const points: V3[] = [];
  const seen = new Set<number>();
  for (const t of piece.triangles) for (const v of seg.mesh.triangles[t]) if (!seen.has(v)) { seen.add(v); points.push(P[v]); }
  void topo;
  const pick = (shape: ShapeHandle, kind: string) => {
    const face = cad.getSubShapes(shape, "face").find((f) => cad.surfaceType(f) === kind);
    if (!face) throw new Error(`no ${kind} face`);
    return face;
  };
  if (s.kind === "cylinder" || s.kind === "cone" || s.kind === "torus") {
    const z = s.axis;
    const middle = piece.middle ?? perpendicularFrame(z)[0];
    const x = unit(scale(sub(middle, scale(z, dot(middle, z))), -1));
    if (s.kind === "cylinder") {
      const hs = points.map((p) => dot(sub(p, s.origin), z));
      const lo = minOf(hs), hi = maxOf(hs);
      const margin = Math.max(1, (hi - lo) * 0.2);
      const prim = cad.makeCylinder(s.radius, hi - lo + 2 * margin);
      return pick(cad.transform(prim, frameMatrix(x, z, add(s.origin, scale(z, lo - margin)))), "cylinder");
    }
    if (s.kind === "cone") {
      const hs = points.map((p) => dot(sub(p, s.apex), z));
      const lo = minOf(hs), hi = maxOf(hs);
      const margin = Math.max(0.5, (hi - lo) * 0.2);
      const tan = Math.tan(s.halfAngle);
      const start = Math.max(lo - margin, lo * 0.5, 0);
      // The mesh's tip can lie a few nanometres above the fitted one: a cone cut off there is one the kernel refuses
      // (a radius under 1e-7), and the side was given up for a facet for every triangle. It comes to its point, unless
      // saved edge numbers count those facets (ExactMeshOptions.freeNumbers).
      const h0 = freeNumbers && start * tan < 1e-7 ? 0 : start;
      const h1 = hi + margin;
      const prim = cad.makeCone(h0 * tan, h1 * tan, h1 - h0);
      return pick(cad.transform(prim, frameMatrix(x, z, add(s.apex, scale(z, h0)))), "cone");
    }
    // The torus primitive has a seam all round its outer equator, where a fillet meets the wall it rounds into. So
    // the face is swept instead: an arc of the tube, turned round the axis, both only as far as the piece needs.
    const [u, v] = [x, cross(z, x)];
    const local = points.map((p) => {
      const d = sub(p, s.center);
      const h = dot(d, z);
      const rho = norm(sub(d, scale(z, h)));
      const theta = Math.atan2(dot(d, v), dot(d, u));
      return { theta, phi: Math.atan2(h, rho - s.major) };
    });
    // Angles round the axis measured from the seam direction x (behind the piece): the piece lies round pi.
    const thetas = local.map((l) => (l.theta < 0 ? l.theta + 2 * Math.PI : l.theta));
    const t0 = Math.max(0.01, minOf(thetas) - 0.15), t1 = Math.min(2 * Math.PI - 0.01, maxOf(thetas) + 0.15);
    // Round the tube: centred on the piece's own middle angle, so the arc does not cross itself.
    const phis = local.map((l) => l.phi);
    const phiMid = Math.atan2(phis.reduce((a, f) => a + Math.sin(f), 0), phis.reduce((a, f) => a + Math.cos(f), 0));
    const rel = phis.map((f) => Math.atan2(Math.sin(f - phiMid), Math.cos(f - phiMid)));
    const f0 = Math.max(-Math.PI + 0.02, minOf(rel) - 0.15) + phiMid, f1 = Math.min(Math.PI - 0.02, maxOf(rel) + 0.15) + phiMid;
    const radial = add(scale(u, Math.cos(t0)), scale(v, Math.sin(t0)));
    const tubePoint = (f: number): V3 => add(add(s.center, scale(radial, s.major + s.minor * Math.cos(f))), scale(z, s.minor * Math.sin(f)));
    const arc = cad.makeArcEdge(vec(tubePoint(f0)), vec(tubePoint((f0 + f1) / 2)), vec(tubePoint(f1)));
    const swept = cad.revolve(arc, { point: vec(s.center), direction: vec(z) }, t1 - t0);
    const face = cad.getSubShapes(swept, "face")[0];
    if (!face) throw new Error("no swept torus face");
    return face;
  }
  if (s.kind === "sphere") {
    const middle = piece.middle ?? [1, 0, 0];
    const x = scale(unit(middle), -1);
    const z = perpendicularFrame(x)[0];
    const prim = cad.makeSphere(s.radius);
    return pick(cad.transform(prim, frameMatrix(x, z, s.center)), "sphere");
  }
  throw new Error("not a curved surface");
}
