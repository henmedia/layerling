import type { ManifoldToplevel } from "manifold-3d";
import { freeManifold, noteManifoldFault } from "@/lib/manifoldHandle";
import { EdgeTable } from "@/lib/edgeTable";
import { cadShapeFromSketchProfile } from "@/lib/editorSketchCad";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { placementWorkplaneFromSurface } from "@/lib/placementWorkplane";
import { MAX_SECTION_SKETCH_SEGMENTS, sectionSketchProfile } from "@/lib/sectionSketch";
import { projectSectionPoint, type SectionLoop } from "@/lib/sectionSvg";
import type { SectionPlaneAxis } from "@/lib/sectionView";
import { placeSketchShape } from "@/lib/sketchPlacement";
import { canonicalizeShape, withHoleMode } from "@/lib/workplaneShapes";
import type { SketchProfile, WorkplaneShape } from "@/types/layerling";

/*
 * Punch (#703): the outline of one body, seen along an axis, cut through another — straight through or to a depth — as
 * a cookie cutter goes through dough. The punch may stand anywhere in front of the target; only its outline and where
 * it sits across the axis count. The opening is a sketch body set to hole and grouped with the target, so it stays an
 * exact body, can be edited as a sketch and taken out again by ungrouping. The punch itself stays, to be moved, turned
 * and used again.
 */

/** The axes a punch goes along, in the scene's terms (y is up). */
export const PUNCH_AXES: readonly SectionPlaneAxis[] = ["x", "z", "y"];

/** How far the opening reaches past the target on the open side(s), so no skin is left on a face. */
export const PUNCH_MARGIN = 1;

/** The largest clearance the tool takes, in mm. */
export const MAX_PUNCH_CLEARANCE = 10;

/** The smallest pocket depth the panel offers, in mm. */
export const MIN_PUNCH_DEPTH = 0.05;

/** The largest default depth the panel starts with, in mm (half the target's span along the axis, up to this). */
export const DEFAULT_PUNCH_DEPTH_MAX = 2;

/** Within this distance (mm) of the far side, a pocket becomes a straight-through cut so no skin or coplanar face remains. */
const DEPTH_THROUGH_TOLERANCE = 1e-3;

/** Clipped triangle area (mm²) below which a touch at the outline's edge is ignored as a sliver. */
const SURFACE_SLIVER_AREA = 1e-7;

/** Inward margin (mm) used when measuring the surface under the outline so flush rounding noise beside a taller step is ignored. */
const SURFACE_INSET = 1e-3;

/** Maximum number of triangles clipped in one WASM batch while skipping misses. */
const MAX_CLIP_BATCH = 256;

/** Minimum |cos(angle)| between a triangle's normal and the punch axis; smaller counts as edge-on. */
const EDGE_ON_COSINE = 1e-4;

/** How much the outline may be straightened, in mm: first hardly at all, more only when it has too many pieces for a sketch. */
const SIMPLIFY_STEPS = [0.002, 0.01, 0.03, 0.08];

export type PunchSide = "min" | "max";
export type PunchFaceSide = "left" | "right" | "front" | "back" | "top" | "bottom";

/** Default depth for the panel: half of the target's size along the axis, at most 2 mm, at least MIN_PUNCH_DEPTH. */
export function defaultPunchDepth(spanSize: number): number {
  const maxDepth = Math.max(MIN_PUNCH_DEPTH, Number.isFinite(spanSize) ? spanSize : MIN_PUNCH_DEPTH);
  const half = Number((maxDepth / 2).toFixed(2));
  return Math.min(maxDepth, Math.max(MIN_PUNCH_DEPTH, Math.min(DEFAULT_PUNCH_DEPTH_MAX, half)));
}

/** Which side of the target the punch enters from along `axis`: max when punch middle >= target middle, else min. */
export function punchEntrySide(punch: MeshData, target: MeshData, axis: SectionPlaneAxis): PunchSide {
  const punchSpan = meshSpanAlong(punch, axis);
  const targetSpan = meshSpanAlong(target, axis);
  return (punchSpan.min + punchSpan.max) / 2 >= (targetSpan.min + targetSpan.max) / 2 ? "max" : "min";
}

/** The entry side in slicer/user terms (scene y is up; scene z runs towards the front, opposite to slicer Y). */
export function punchSideName(axis: SectionPlaneAxis, side: PunchSide): PunchFaceSide {
  if (axis === "x") return side === "max" ? "right" : "left";
  if (axis === "y") return side === "max" ? "top" : "bottom";
  return side === "max" ? "front" : "back";
}

const coordinate = (point: Vec3, axis: SectionPlaneAxis) => (axis === "x" ? point[0] : axis === "y" ? point[1] : point[2]);

/** Where a mesh begins and ends along an axis. */
export function meshSpanAlong(mesh: MeshData, axis: SectionPlaneAxis) {
  let min = Infinity;
  let max = -Infinity;
  for (const vertex of mesh.vertices) {
    const value = coordinate(vertex, axis);
    if (value < min) min = value;
    if (value > max) max = value;
  }
  return { min, max };
}

function meshCenter(mesh: MeshData): Vec3 {
  const center = (axis: SectionPlaneAxis) => {
    const { min, max } = meshSpanAlong(mesh, axis);
    return (min + max) / 2;
  };
  return [center("x"), center("y"), center("z")];
}

/**
 * The axis a punch most likely goes along: the one along which it stands furthest from the target, as one holds a
 * stamp in front of a plate. Straight down when the two share their middle.
 */
export function punchAxisBetween(punch: MeshData, target: MeshData): SectionPlaneAxis {
  const a = meshCenter(punch);
  const b = meshCenter(target);
  const apart = PUNCH_AXES.map((axis) => ({ axis, distance: Math.abs(coordinate(a, axis) - coordinate(b, axis)) }));
  const furthest = apart.reduce((best, entry) => (entry.distance > best.distance ? entry : best));
  return furthest.distance > 1e-6 ? furthest.axis : "y";
}

type CrossSection = InstanceType<ManifoldToplevel["CrossSection"]>;

/**
 * Whether a mesh is a closed surface: every edge, its corners found by where they are, is run once each way. Meshes
 * of several parts (a group) count too, each part being closed.
 */
export function meshIsClosed(mesh: MeshData) {
  const { vertices, faces } = mesh;
  // The places found so far, each by its three rounded numbers, in flat lists: a text per corner of every triangle
  // took a third of the outline's time on a hundred thousand triangles.
  let capacity = 4;
  while (capacity < vertices.length * 2) capacity <<= 1;
  const mask = capacity - 1;
  const table = new Int32Array(capacity).fill(-1);
  const places = new Float64Array(vertices.length * 3);
  let placeCount = 0;
  // The place of each corner number, found once: -1 while it has not been asked for.
  const placeOf = new Int32Array(vertices.length).fill(-1);
  // Minus zero and zero are one place, and so is every number that is none, as they were as texts.
  const same = (a: number, b: number) => a === b || (a !== a && b !== b);
  const idOf = (index: number) => {
    const known = placeOf[index];
    if (known >= 0) return known;
    const [x, y, z] = vertices[index];
    const rx = Math.round(x * 1e4), ry = Math.round(y * 1e4), rz = Math.round(z * 1e4);
    let slot = (Math.imul(rx | 0, 73856093) ^ Math.imul(ry | 0, 19349663) ^ Math.imul(rz | 0, 83492791)) & mask;
    for (;;) {
      const id = table[slot];
      if (id === -1) break;
      if (same(places[id * 3], rx) && same(places[id * 3 + 1], ry) && same(places[id * 3 + 2], rz)) {
        placeOf[index] = id;
        return id;
      }
      slot = (slot + 1) & mask;
    }
    const id = placeCount++;
    table[slot] = id;
    places[id * 3] = rx;
    places[id * 3 + 1] = ry;
    places[id * 3 + 2] = rz;
    placeOf[index] = id;
    return id;
  };
  // Every edge's runs one way less its runs the other way; the surface is closed when no edge is left with any.
  const edges = new EdgeTable(faces.length * 3);
  const balance = new Int32Array(edges.capacity);
  let open = 0;
  const run = (from: number, to: number) => {
    if (from === to) return;
    const slot = edges.slot(from, to);
    const before = balance[slot];
    const after = before + (from < to ? 1 : -1);
    balance[slot] = after;
    if (before === 0) open += 1;
    else if (after === 0) open -= 1;
  };
  for (const face of faces) {
    const a = idOf(face[0]), b = idOf(face[1]), c = idOf(face[2]);
    run(a, b);
    run(b, c);
    run(c, a);
  }
  return open === 0;
}

/** How many triangles are joined in one go: one union over hundreds of thousands takes many times longer than unions of a few thousand joined afterwards. */
const SILHOUETTE_BATCH = 2000;

/**
 * The outline of a mesh seen along an axis, in the section view's u and v for that axis: the triangles laid flat
 * and joined, in batches. On a closed surface the triangles facing one way already cover the whole outline, so
 * only those are joined (a crossed knurl of 337,000 triangles: about 1 s instead of 15 s for all at once); on an
 * open one, an imported model with gaps, all of them are, so it punches as well.
 */
export function meshSilhouette(runtime: ManifoldToplevel, mesh: MeshData, axis: SectionPlaneAxis): CrossSection {
  const facing: [number, number][][][] = [[], []];
  for (const face of mesh.faces) {
    const flat = face.map((index) => {
      const point = projectSectionPoint(mesh.vertices[index], axis);
      return [point.u, point.v] as [number, number];
    });
    const [a, b, c] = flat;
    const twice = (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
    // Seen edge on, a triangle covers nothing; the others all run counter-clockwise, so Positive joins them.
    if (Math.abs(twice) < 1e-10) continue;
    if (twice > 0) facing[0].push(flat);
    else facing[1].push([a, c, b]);
  }
  const used = meshIsClosed(mesh) && facing[0].length > 0 ? [facing[0]] : facing;
  const parts: CrossSection[] = [];
  try {
    for (const triangles of used) {
      for (let start = 0; start < triangles.length; start += SILHOUETTE_BATCH) {
        parts.push(new runtime.CrossSection(triangles.slice(start, start + SILHOUETTE_BATCH), "Positive"));
      }
    }
    // Seen only edge on, a mesh has no outline: a triangle of no size gives the empty one.
    return parts.length ? runtime.CrossSection.union(parts) : new runtime.CrossSection([[[0, 0], [0, 0], [0, 0]]], "Positive");
  } finally {
    parts.forEach(freeManifold);
  }
}

/** The outline's rings as the section view's loops. */
function sectionLoops(section: CrossSection): SectionLoop[] {
  return section.toPolygons().map((ring) => ({ closed: true, points: ring.map(([u, v]) => ({ u, v })) }));
}

/**
 * Mapping from a 3D point into the section view's (u, v) and depth coordinate w along `axis`, matching
 * `projectSectionPoint` (`u = p[uIdx] * uSign`, `v = p[vIdx] * vSign`, `w = p[wIdx]`).
 */
const AXIS_PROJECTION: Record<SectionPlaneAxis, readonly [0 | 1 | 2, 1 | -1, 0 | 1 | 2, 1 | -1, 0 | 1 | 2]> = {
  x: [2, -1, 1, -1, 0],
  y: [0, 1, 2, 1, 1],
  z: [0, 1, 1, -1, 2],
};

/**
 * The outermost coordinate of `target` along `axis` (maximum when `fromMax`, minimum otherwise) that lies under
 * `outline`. Works on open meshes too: triangles outside the outline's bounding box, seen edge-on, or
 * touching only in a sliver are skipped; the remaining triangles are checked outermost first (batching consecutive
 * misses) and stop as soon as none can beat the best corner already found on a clipped piece.
 */
function surfaceCoordinateUnderOutline(
  runtime: ManifoldToplevel,
  target: MeshData,
  axis: SectionPlaneAxis,
  fromMax: boolean,
  outline: CrossSection,
): number | null {
  const { min: [oMinU, oMinV], max: [oMaxU, oMaxV] } = outline.bounds();
  if (!(oMaxU > oMinU && oMaxV > oMinV)) return null;
  const { vertices, faces } = target;
  const sign = fromMax ? 1 : -1;
  const faceOuter = new Float64Array(faces.length);
  const candidates: number[] = [];
  const triBuf = new Float64Array(9);
  const [uIdx, uSign, vIdx, vSign, wIdx] = AXIS_PROJECTION[axis];
  const projectFace = (faceIndex: number) => {
    const face = faces[faceIndex];
    const p0 = vertices[face[0]];
    const p1 = vertices[face[1]];
    const p2 = vertices[face[2]];
    triBuf[0] = p0[uIdx] * uSign; triBuf[1] = p0[vIdx] * vSign; triBuf[2] = p0[wIdx];
    triBuf[3] = p1[uIdx] * uSign; triBuf[4] = p1[vIdx] * vSign; triBuf[5] = p1[wIdx];
    triBuf[6] = p2[uIdx] * uSign; triBuf[7] = p2[vIdx] * vSign; triBuf[8] = p2[wIdx];
  };

  for (let i = 0; i < faces.length; i += 1) {
    projectFace(i);
    const u0 = triBuf[0], v0 = triBuf[1], w0 = triBuf[2];
    const u1 = triBuf[3], v1 = triBuf[4], w1 = triBuf[5];
    const u2 = triBuf[6], v2 = triBuf[7], w2 = triBuf[8];

    const minU = u0 < u1 ? (u0 < u2 ? u0 : u2) : (u1 < u2 ? u1 : u2);
    const maxU = u0 > u1 ? (u0 > u2 ? u0 : u2) : (u1 > u2 ? u1 : u2);
    if (maxU <= oMinU || minU >= oMaxU) continue;
    const minV = v0 < v1 ? (v0 < v2 ? v0 : v2) : (v1 < v2 ? v1 : v2);
    const maxV = v0 > v1 ? (v0 > v2 ? v0 : v2) : (v1 > v2 ? v1 : v2);
    if (maxV <= oMinV || minV >= oMaxV) continue;

    const du1 = u1 - u0, dv1 = v1 - v0;
    const du2 = u2 - u0, dv2 = v2 - v0;
    const twice = du1 * dv2 - dv1 * du2;
    const absTwice = Math.abs(twice);
    if (absTwice < 1e-10) continue;
    const dw1 = w1 - w0, dw2 = w2 - w0;
    const nx = dv1 * dw2 - dw1 * dv2;
    const ny = dw1 * du2 - du1 * dw2;
    const area3DTwice = Math.hypot(nx, ny, twice);
    if (absTwice < area3DTwice * EDGE_ON_COSINE) continue;

    const s0 = sign * w0, s1 = sign * w1, s2 = sign * w2;
    faceOuter[i] = s0 > s1 ? (s0 > s2 ? s0 : s2) : (s1 > s2 ? s1 : s2);
    candidates.push(i);
  }

  candidates.sort((a, b) => faceOuter[b] - faceOuter[a]);

  let bestSigned = -Infinity;
  const clipSingle = (i: number): boolean => {
    projectFace(i);
    const u0 = triBuf[0], v0 = triBuf[1], w0 = triBuf[2];
    const u1 = triBuf[3], v1 = triBuf[4], w1 = triBuf[5];
    const u2 = triBuf[6], v2 = triBuf[7], w2 = triBuf[8];
    const du1 = u1 - u0, dv1 = v1 - v0;
    const du2 = u2 - u0, dv2 = v2 - v0;
    const twice = du1 * dv2 - dv1 * du2;
    const tri: [number, number][] = twice > 0
      ? [[u0, v0], [u1, v1], [u2, v2]]
      : [[u0, v0], [u2, v2], [u1, v1]];

    const triSection = new runtime.CrossSection([tri], "Positive");
    let clipped: CrossSection | null = null;
    try {
      clipped = triSection.intersect(outline);
      if (clipped.area() < SURFACE_SLIVER_AREA) return false;
      const minW = Math.min(w0, w1, w2);
      const maxW = Math.max(w0, w1, w2);
      const dw1 = w1 - w0;
      const dw2 = w2 - w0;
      for (const ring of clipped.toPolygons()) {
        for (const [u, v] of ring) {
          const du = u - u0;
          const dv = v - v0;
          const s = (du * dv2 - dv * du2) / twice;
          const t = (du1 * dv - dv1 * du) / twice;
          const w = Math.max(minW, Math.min(maxW, w0 + s * dw1 + t * dw2));
          const signed = sign * w;
          if (signed > bestSigned) bestSigned = signed;
        }
      }
      return true;
    } finally {
      freeManifold(clipped);
      freeManifold(triSection);
    }
  };

  let batchSize = 1;
  let c = 0;
  while (c < candidates.length) {
    if (faceOuter[candidates[c]] <= bestSigned) break;
    if (batchSize === 1 || candidates.length - c < 4) {
      const hit = clipSingle(candidates[c]);
      c += 1;
      batchSize = hit ? 1 : Math.min(MAX_CLIP_BATCH, batchSize * 4);
      continue;
    }
    const end = Math.min(candidates.length, c + batchSize);
    const batchTris: [number, number][][] = [];
    let actualEnd = c;
    for (; actualEnd < end; actualEnd += 1) {
      const idx = candidates[actualEnd];
      if (faceOuter[idx] <= bestSigned) break;
      projectFace(idx);
      const u0 = triBuf[0], v0 = triBuf[1];
      const u1 = triBuf[3], v1 = triBuf[4];
      const u2 = triBuf[6], v2 = triBuf[7];
      const twice = (u1 - u0) * (v2 - v0) - (v1 - v0) * (u2 - u0);
      batchTris.push(twice > 0 ? [[u0, v0], [u1, v1], [u2, v2]] : [[u0, v0], [u2, v2], [u1, v1]]);
    }
    if (batchTris.length === 0) break;
    const batchSection = new runtime.CrossSection(batchTris, "Positive");
    let batchHit: CrossSection | null = null;
    let mayHit = false;
    try {
      batchHit = batchSection.intersect(outline);
      mayHit = batchHit.area() >= SURFACE_SLIVER_AREA * 0.5;
    } finally {
      freeManifold(batchHit);
      freeManifold(batchSection);
    }
    if (!mayHit) {
      c = actualEnd;
      batchSize = Math.min(MAX_CLIP_BATCH, batchSize * 4);
      continue;
    }
    let anyHit = false;
    for (let k = c; k < actualEnd; k += 1) {
      const idx = candidates[k];
      if (faceOuter[idx] <= bestSigned) break;
      if (clipSingle(idx)) anyHit = true;
    }
    c = actualEnd;
    batchSize = anyHit ? 1 : Math.min(MAX_CLIP_BATCH, batchSize * 4);
  }

  return Number.isFinite(bestSigned) ? sign * bestSigned : null;
}

export type PunchPlan =
  | {
      ok: true;
      profile: SketchProfile;
      workplane: ReturnType<typeof placementWorkplaneFromSurface>;
      height: number;
      outlines: number;
      side: PunchSide;
      through: boolean;
    }
  | { ok: false; problem: "miss" | "empty" | "tooMany" };

/**
 * The sketch of the opening: the punch's outline along `axis`, grown by `clearance`, reaching straight through the
 * target when `depth` is omitted, or to a flat floor `depth` mm below the target's outermost surface under the
 * outline (seen from the side the punch stands on). A depth reaching the far side within 1e-3 mm goes straight through.
 */
export function punchPlan(
  runtime: ManifoldToplevel,
  punch: MeshData,
  target: MeshData,
  axis: SectionPlaneAxis,
  clearance: number,
  depth?: number | null,
): PunchPlan {
  if (depth !== undefined && depth !== null && (!Number.isFinite(depth) || depth <= 0)) {
    return { ok: false, problem: "empty" };
  }
  const made: CrossSection[] = [];
  const keep = (section: CrossSection) => {
    made.push(section);
    return section;
  };
  try {
    const rawOutline = keep(meshSilhouette(runtime, punch, axis));
    if (rawOutline.isEmpty()) return { ok: false, problem: "empty" };
    const grow = Math.max(0, Math.min(MAX_PUNCH_CLEARANCE, clearance));
    const outline = grow > 1e-4 ? keep(rawOutline.offset(grow, "Round", 2, 64)) : rawOutline;
    const targetOutline = keep(meshSilhouette(runtime, target, axis));
    const hit = keep(outline.intersect(targetOutline));
    if (hit.area() < 1e-4) return { ok: false, problem: "miss" };
    const span = meshSpanAlong(target, axis);
    const side = punchEntrySide(punch, target, axis);
    const fromMax = side === "max";
    let start = span.min - PUNCH_MARGIN;
    let height = span.max - span.min + PUNCH_MARGIN * 2;
    let through = true;
    if (depth !== undefined && depth !== null) {
      const measureSurface = (fromMaxSide: boolean, baseOutline: CrossSection): number | null => {
        const shrunk = keep(baseOutline.offset(-SURFACE_INSET, "Miter", 2));
        if (!shrunk.isEmpty()) {
          const hitSurface = surfaceCoordinateUnderOutline(runtime, target, axis, fromMaxSide, shrunk);
          if (hitSurface !== null) return hitSurface;
        }
        return surfaceCoordinateUnderOutline(runtime, target, axis, fromMaxSide, baseOutline);
      };
      let measureOutline = rawOutline;
      if (grow > 1e-4) {
        const rawHit = keep(rawOutline.intersect(targetOutline));
        if (rawHit.area() < 1e-4) measureOutline = outline;
      }
      let entry = measureSurface(fromMax, measureOutline);
      if (entry === null && measureOutline !== outline) {
        entry = measureSurface(fromMax, outline);
      }
      if (entry === null) entry = fromMax ? span.max : span.min;
      const far = measureSurface(!fromMax, outline) ?? (fromMax ? span.min : span.max);
      const wayToFar = fromMax ? entry - far : far - entry;
      if (depth < wayToFar - DEPTH_THROUGH_TOLERANCE) {
        if (fromMax) {
          const floor = entry - depth;
          start = floor;
          height = span.max + PUNCH_MARGIN - floor;
        } else {
          const floor = entry + depth;
          start = span.min - PUNCH_MARGIN;
          height = floor - start;
        }
        through = false;
      }
    }
    const normal = { x: axis === "x" ? 1 : 0, y: axis === "y" ? 1 : 0, z: axis === "z" ? 1 : 0 };
    const origin = { x: axis === "x" ? start : 0, y: axis === "y" ? start : 0, z: axis === "z" ? start : 0 };
    const workplane = placementWorkplaneFromSurface(origin, normal, axis === "x" ? { x: 0, y: 0, z: -1 } : { x: 1, y: 0, z: 0 }, false, true);
    for (const epsilon of SIMPLIFY_STEPS) {
      const simple = keep(outline.simplify(epsilon));
      const sketch = sectionSketchProfile(sectionLoops(simple), axis, start, null, workplane);
      if (sketch.tooMany) continue;
      if (!sketch.profile) return { ok: false, problem: "empty" };
      return { ok: true, profile: sketch.profile, workplane, height, outlines: sketch.outlines, side, through };
    }
    return { ok: false, problem: "tooMany" };
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    made.forEach(freeManifold);
  }
}

function ringSignedArea(ring: readonly [number, number][]): number {
  let twice = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i];
    const b = ring[(i + 1) % ring.length];
    twice += a[0] * b[1] - b[0] * a[1];
  }
  return twice / 2;
}

/**
 * Rebuilds a straight-through punch plan with the inner rings (or open bays) filled wherever a loose piece is to be
 * removed and no kept piece lies underneath. Handles several rings and nested rings inside rings by computing each
 * negative ring's direct void (excluding nested outer islands) before unioning back into the punch outline.
 * Returns null when no ring or bay can be filled cleanly without touching kept pieces.
 */
export function punchPlanWithFilledLoose(
  runtime: ManifoldToplevel,
  punch: MeshData,
  target: MeshData,
  axis: SectionPlaneAxis,
  clearance: number,
  looseMeshes: readonly MeshData[],
  keptMeshes: readonly MeshData[],
): PunchPlan | null {
  if (looseMeshes.length === 0) return null;
  const made: CrossSection[] = [];
  const keep = (section: CrossSection) => {
    made.push(section);
    return section;
  };
  try {
    const rawOutline = keep(meshSilhouette(runtime, punch, axis));
    if (rawOutline.isEmpty()) return null;
    const grow = Math.max(0, Math.min(MAX_PUNCH_CLEARANCE, clearance));
    const outline = grow > 1e-4 ? keep(rawOutline.offset(grow, "Round", 2, 64)) : rawOutline;

    const looseProjs = looseMeshes.map((mesh) => keep(meshSilhouette(runtime, mesh, axis))).filter((s) => !s.isEmpty());
    if (looseProjs.length === 0) return null;
    const looseUnion = looseProjs.length === 1 ? looseProjs[0] : keep(runtime.CrossSection.union(looseProjs));
    const keptProjs = keptMeshes.map((mesh) => keep(meshSilhouette(runtime, mesh, axis))).filter((s) => !s.isEmpty());
    const keptUnion = keptProjs.length === 0 ? null : keptProjs.length === 1 ? keptProjs[0] : keep(runtime.CrossSection.union(keptProjs));

    const polygons = outline.toPolygons();
    const positiveRings: { section: CrossSection; area: number }[] = [];
    const negativeRings: [number, number][][] = [];
    for (const ring of polygons) {
      const area = ringSignedArea(ring);
      if (area > 1e-6) {
        positiveRings.push({ section: keep(new runtime.CrossSection([ring], "Positive")), area });
      } else if (area < -1e-6) {
        negativeRings.push(ring);
      }
    }

    const fills: CrossSection[] = [];
    for (const ring of negativeRings) {
      const disk = keep(new runtime.CrossSection([[...ring].reverse()], "Positive"));
      const innerIslands: CrossSection[] = [];
      for (const pos of positiveRings) {
        const overlap = keep(pos.section.intersect(disk));
        if (overlap.area() > pos.area * 0.99) innerIslands.push(pos.section);
      }
      const directVoid = innerIslands.length === 0
        ? disk
        : keep(disk.subtract(innerIslands.length === 1 ? innerIslands[0] : keep(runtime.CrossSection.union(innerIslands))));
      const looseHit = keep(directVoid.intersect(looseUnion)).area();
      if (looseHit <= 1e-4) continue;
      const keptHit = keptUnion ? keep(directVoid.intersect(keptUnion)).area() : 0;
      if (keptHit > 1e-4) continue;
      fills.push(directVoid);
    }

    let filledOutline = fills.length > 0 ? keep(runtime.CrossSection.union([outline, ...fills])) : outline;
    let changed = fills.length > 0;

    // Open-sided hollow punches (e.g. a C-shaped punch across a plate's side face) have no negative inner ring:
    // union each uncovered loose piece's slightly grown 2D footprint when it stays clear of kept pieces.
    for (const looseProj of looseProjs) {
      const uncovered = keep(looseProj.subtract(filledOutline));
      if (uncovered.area() <= 1e-4) continue;
      for (const delta of [0.15, 0.06, 0.02]) {
        const grown = keep(looseProj.offset(delta, "Round", 2, 16));
        const keptHit = keptUnion ? keep(grown.intersect(keptUnion)).area() : 0;
        if (keptHit <= 1e-5) {
          filledOutline = keep(runtime.CrossSection.union([filledOutline, grown]));
          changed = true;
          break;
        }
      }
    }

    if (!changed) return null;

    const span = meshSpanAlong(target, axis);
    const side = punchEntrySide(punch, target, axis);
    const start = span.min - PUNCH_MARGIN;
    const height = span.max - span.min + PUNCH_MARGIN * 2;
    const normal = { x: axis === "x" ? 1 : 0, y: axis === "y" ? 1 : 0, z: axis === "z" ? 1 : 0 };
    const origin = { x: axis === "x" ? start : 0, y: axis === "y" ? start : 0, z: axis === "z" ? start : 0 };
    const workplane = placementWorkplaneFromSurface(origin, normal, axis === "x" ? { x: 0, y: 0, z: -1 } : { x: 1, y: 0, z: 0 }, false, true);
    for (const epsilon of SIMPLIFY_STEPS) {
      const simple = keep(filledOutline.simplify(epsilon));
      const sketch = sectionSketchProfile(sectionLoops(simple), axis, start, null, workplane);
      if (sketch.tooMany) continue;
      if (!sketch.profile) return null;
      return { ok: true, profile: sketch.profile, workplane, height, outlines: sketch.outlines, side, through: true };
    }
    return null;
  } catch (error) {
    noteManifoldFault(error);
    throw error;
  } finally {
    made.forEach(freeManifold);
  }
}

export { MAX_SECTION_SKETCH_SEGMENTS as MAX_PUNCH_SEGMENTS };

/** The opening as a body: the plan's sketch extruded by the CAD worker, set where the plan says and made a hole. */
export async function punchHoleShape(plan: Extract<PunchPlan, { ok: true }>, look: { name: string; color: string }): Promise<WorkplaneShape> {
  const built = await cadShapeFromSketchProfile(plan.profile, plan.height);
  const placed = placeSketchShape({ ...built, name: look.name, color: look.color }, plan.workplane);
  return canonicalizeShape(withHoleMode(placed, true));
}
