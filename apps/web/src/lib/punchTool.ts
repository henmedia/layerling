import type { ManifoldToplevel } from "manifold-3d";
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
    parts.forEach((part) => part.delete());
  }
}

/** The outline's rings as the section view's loops. */
function sectionLoops(section: CrossSection): SectionLoop[] {
  return section.toPolygons().map((ring) => ({ closed: true, points: ring.map(([u, v]) => ({ u, v })) }));
}

/**
 * The outermost coordinate of `target` along `axis` (maximum when `fromMax`, minimum otherwise) that lies under
 * `outline`. Works on open meshes too: triangles outside the outline's bounding box, seen edge-on, or touching only in
 * a sliver are skipped; the remaining triangles are checked outermost first and stop as soon as none can beat the best
 * corner already found on a clipped piece.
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

  for (let i = 0; i < faces.length; i += 1) {
    const face = faces[i];
    const p0 = vertices[face[0]];
    const p1 = vertices[face[1]];
    const p2 = vertices[face[2]];
    let u0: number, v0: number, w0: number;
    let u1: number, v1: number, w1: number;
    let u2: number, v2: number, w2: number;
    if (axis === "x") {
      u0 = -p0[2]; v0 = -p0[1]; w0 = p0[0];
      u1 = -p1[2]; v1 = -p1[1]; w1 = p1[0];
      u2 = -p2[2]; v2 = -p2[1]; w2 = p2[0];
    } else if (axis === "y") {
      u0 = p0[0]; v0 = p0[2]; w0 = p0[1];
      u1 = p1[0]; v1 = p1[2]; w1 = p1[1];
      u2 = p2[0]; v2 = p2[2]; w2 = p2[1];
    } else {
      u0 = p0[0]; v0 = -p0[1]; w0 = p0[2];
      u1 = p1[0]; v1 = -p1[1]; w1 = p1[2];
      u2 = p2[0]; v2 = -p2[1]; w2 = p2[2];
    }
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
  for (let c = 0; c < candidates.length; c += 1) {
    const i = candidates[c];
    if (faceOuter[i] <= bestSigned) break;

    const face = faces[i];
    const p0 = vertices[face[0]];
    const p1 = vertices[face[1]];
    const p2 = vertices[face[2]];
    let u0: number, v0: number, w0: number;
    let u1: number, v1: number, w1: number;
    let u2: number, v2: number, w2: number;
    if (axis === "x") {
      u0 = -p0[2]; v0 = -p0[1]; w0 = p0[0];
      u1 = -p1[2]; v1 = -p1[1]; w1 = p1[0];
      u2 = -p2[2]; v2 = -p2[1]; w2 = p2[0];
    } else if (axis === "y") {
      u0 = p0[0]; v0 = p0[2]; w0 = p0[1];
      u1 = p1[0]; v1 = p1[2]; w1 = p1[1];
      u2 = p2[0]; v2 = p2[2]; w2 = p2[1];
    } else {
      u0 = p0[0]; v0 = -p0[1]; w0 = p0[2];
      u1 = p1[0]; v1 = -p1[1]; w1 = p1[2];
      u2 = p2[0]; v2 = -p2[1]; w2 = p2[2];
    }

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
      if (clipped.area() < SURFACE_SLIVER_AREA) continue;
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
    } finally {
      clipped?.delete();
      triSection.delete();
    }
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
      let measureOutline = rawOutline;
      if (grow > 1e-4) {
        const rawHit = keep(rawOutline.intersect(targetOutline));
        if (rawHit.area() < 1e-4) measureOutline = outline;
      }
      let entry = surfaceCoordinateUnderOutline(runtime, target, axis, fromMax, measureOutline);
      if (entry === null && measureOutline !== outline) {
        entry = surfaceCoordinateUnderOutline(runtime, target, axis, fromMax, outline);
      }
      if (entry === null) entry = fromMax ? span.max : span.min;
      const far = surfaceCoordinateUnderOutline(runtime, target, axis, !fromMax, outline) ?? (fromMax ? span.min : span.max);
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
  } finally {
    made.forEach((section) => section.delete());
  }
}

export { MAX_SECTION_SKETCH_SEGMENTS as MAX_PUNCH_SEGMENTS };

/** The opening as a body: the plan's sketch extruded by the CAD worker, set where the plan says and made a hole. */
export async function punchHoleShape(plan: Extract<PunchPlan, { ok: true }>, look: { name: string; color: string }): Promise<WorkplaneShape> {
  const built = await cadShapeFromSketchProfile(plan.profile, plan.height);
  const placed = placeSketchShape({ ...built, name: look.name, color: look.color }, plan.workplane);
  return canonicalizeShape(withHoleMode(placed, true));
}
