import { eggInset, eggRoundRadius, eggRoundTop } from "@/lib/eggCrack";
import { EGG_HINGE_HOLD, EGG_TAB_TOP } from "@/lib/eggHinge";
import {
  EGG_OPEN_WALL_MAX_CELLS, EGG_RELIEF, eggArcPoint, eggBrokenCeilings, eggLowerHollow, eggOuterArcs, eggRound, eggUpperHollow,
  type EggOutline, type EggPlan,
} from "@/lib/eggPlan";
import type { MeshData, Vec3 } from "@/lib/editorMeshCore";
import { clipConvex, openWallCells, openWallSeeds, type OpenWallSeed, type ShellOpenWall } from "@/lib/openWallCells";
import { registerSessionCacheCleanup } from "@/lib/sessionCacheRelease";

/*
 * Open Voronoi wall for hollow two-part eggs (slip, click, screw, hinge, broken).
 *
 * Seeds are scattered over the closed egg's outer surface at a fixed fineness (independent of `sides`), excluding the
 * solid rings that hold the joint, teeth, hinge knuckles and tab, flat base, and string hole. Each half's cells are
 * then built with `openWallCells` and `pointedCellTop` oriented for that half's print stance (the lower half stands
 * upside down on its neck/teeth, so its pointed tops point down in closed-egg coordinates and up on the build plate).
 * Cell depth is measured per cell against the exact inner hollow profile so cells pierce through thick pointed-ceiling
 * tips without ever cutting into the neck, socket, or opposite wall.
 */

/** Fixed radial fineness for the closed outer seeding surface so cell layouts never shift with `sides`. */
const SEED_SURFACE_SIDES = 64;
const HOLLOW_ARC_STEPS = 24;
const CACHE_LIMIT = 64;

type Point2 = { x: number; z: number };

export type EggOpenWallZones = {
  /** Lower-half cells stay strictly below this closed-egg height. */
  lowerKeepY: number;
  /** Upper-half cells stay strictly above this closed-egg height. */
  upperKeepY: number;
  /** Lower-half cells stay strictly above this height when a flat base is present, or -Infinity without one. */
  baseKeepY: number;
  /** Upper-half cells stay strictly outside this radial distance from the axis when a string hole is present, else 0. */
  holeKeepR: number;
};

export type EggOpenWallCell = {
  seed: OpenWallSeed;
  /** Convex polyhedron faces in closed-egg coordinates (y up, 0 at bottom), outward CCW winding. */
  faces: Vec3[][];
};

export type EggOpenWallPlan = {
  status: "ok" | "noRoom" | "tooMany";
  /** Total candidate seeds placed before capping (useful for the "too many cells" message). */
  seedCount: number;
  zones: EggOpenWallZones;
  lower: EggOpenWallCell[];
  upper: EggOpenWallCell[];
};

const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const length = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const scaled = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];

/** Closed-egg outer height at which the lower outer ellipse is Euclidean distance `distance` from the flat base rim. */
function baseRingHeight(plan: EggPlan, distance: number): number {
  const outside = eggRound(plan);
  let low = 0;
  let high = plan.seam;
  if (Math.hypot(plan.radius - plan.baseRadius, plan.seam) <= distance) return plan.seam;
  for (let step = 0; step < 36; step += 1) {
    const mid = (low + high) / 2;
    const d = Math.hypot(eggRoundRadius(outside, mid) - plan.baseRadius, mid);
    if (d < distance) low = mid;
    else high = mid;
  }
  return (low + high) / 2;
}

/** The solid keep-out boundaries for an egg with an open wall, in closed-egg coordinates (y up from 0 to eggHeight). */
export function eggOpenWallZones(plan: EggPlan): EggOpenWallZones {
  const web = plan.openWall?.web ?? 0;
  let lowerKeepY: number;
  let upperKeepY: number;
  if (plan.crack) {
    lowerKeepY = plan.crack.bottom - web;
    upperKeepY = plan.crack.top + web;
  } else {
    const joint = plan.joint!;
    const lowerHold = plan.hinge ? Math.min(EGG_HINGE_HOLD, plan.seam / 2) : 0;
    lowerKeepY = plan.seam - lowerHold - web;
    const upperFeature = Math.max(
      plan.seam + joint.socket,
      plan.hinge ? plan.seam + Math.max(plan.hinge.axis + plan.hinge.radius, EGG_TAB_TOP) : 0,
    );
    upperKeepY = upperFeature + web;
  }
  const baseKeepY = plan.baseRadius > 1e-9 ? Math.max(baseRingHeight(plan, web), plan.wall) : -Infinity;
  const holeKeepR = plan.holeRadius > 1e-9 ? plan.holeRadius + web : 0;
  return { lowerKeepY, upperKeepY, baseKeepY, holeKeepR };
}

const outerMeshCache = new Map<string, MeshData>();
const OUTER_CACHE_LIMIT = 32;

/** Closed egg's outer surface (curved walls from bottom to top) at fixed fineness, y up from 0 to eggHeight. */
export function closedEggOuterMesh(plan: EggPlan, sides = SEED_SURFACE_SIDES): MeshData {
  const key = `${sides}|${Math.round(plan.eggWidth * 1e4)}|${Math.round(plan.eggHeight * 1e4)}|${Math.round(plan.seam * 1e4)}|${Math.round(plan.baseRadius * 1e4)}|${Math.round(plan.holeRadius * 1e4)}`;
  const cached = outerMeshCache.get(key);
  if (cached) {
    outerMeshCache.delete(key);
    outerMeshCache.set(key, cached);
    return cached;
  }
  const arcs = eggOuterArcs(plan, "bottom", "top");
  const profile: Point2[] = [];
  for (const arc of arcs) {
    const steps = Math.max(4, Math.ceil((Math.abs(arc.end - arc.start) / (2 * Math.PI)) * sides));
    const startIndex = profile.length === 0 ? 0 : 1;
    for (let i = startIndex; i <= steps; i += 1) {
      const p = eggArcPoint(arc, arc.start + ((arc.end - arc.start) * i) / steps);
      profile.push(p.x < 1e-7 ? { x: 0, z: p.z } : p);
    }
  }
  const vertices: Vec3[] = [];
  const rings: number[][] = [];
  for (const p of profile) {
    if (p.x <= 1e-7) {
      const pole = vertices.push([0, p.z, 0]) - 1;
      rings.push(Array.from({ length: sides }, () => pole));
    } else {
      const ringIndices: number[] = [];
      for (let s = 0; s < sides; s += 1) {
        const angle = (s / sides) * Math.PI * 2;
        ringIndices.push(vertices.push([p.x * Math.cos(angle), p.z, p.x * Math.sin(angle)]) - 1);
      }
      rings.push(ringIndices);
    }
  }
  const faces: [number, number, number][] = [];
  for (let r = 0; r + 1 < rings.length; r += 1) {
    const a = rings[r];
    const b = rings[r + 1];
    const poleA = profile[r].x <= 1e-7;
    const poleB = profile[r + 1].x <= 1e-7;
    if (poleA && poleB) continue;
    for (let s = 0; s < sides; s += 1) {
      const s1 = (s + 1) % sides;
      if (poleA) faces.push([a[0], b[s], b[s1]]);
      else if (poleB) faces.push([a[s], b[0], a[s1]]);
      else {
        faces.push([a[s], b[s], b[s1]]);
        faces.push([a[s], b[s1], a[s1]]);
      }
    }
  }
  const mesh: MeshData = { name: "eggOuter", vertices, faces };
  outerMeshCache.set(key, mesh);
  while (outerMeshCache.size > OUTER_CACHE_LIMIT) outerMeshCache.delete(outerMeshCache.keys().next().value!);
  return mesh;
}

function outlineToPolyline(outline: EggOutline): Point2[] {
  const points: Point2[] = [outline.start];
  for (const piece of outline.pieces) {
    if (piece.kind === "line") {
      points.push({ x: piece.x, z: piece.z });
    } else {
      const steps = Math.max(4, Math.ceil((Math.abs(piece.end - piece.start) / (Math.PI / 2)) * HOLLOW_ARC_STEPS));
      for (let i = 1; i <= steps; i += 1) {
        points.push(eggArcPoint(piece, piece.start + ((piece.end - piece.start) * i) / steps));
      }
    }
  }
  return points;
}

/** 2D inner hollow polylines (r >= 0, z in closed-egg height) for both halves. */
function hollowPolylines(plan: EggPlan): { lower: Point2[]; upper: Point2[] } {
  if (plan.joint) {
    const upperStartR = plan.joint.kind === "screw" ? plan.joint.outer + EGG_RELIEF : plan.joint.outer;
    return {
      lower: outlineToPolyline(eggLowerHollow(plan)),
      upper: outlineToPolyline(eggUpperHollow(plan, upperStartR)),
    };
  }
  // Broken shells: inner inset ellipse plus optional 35-degree pointed ceiling cone (matching eggGeometry.ts).
  const inside = eggInset(eggRound(plan), plan.wall);
  const ceilings = eggBrokenCeilings(plan);
  const sampleEllipse = (fromZ: number, toZ: number): Point2[] => {
    const out: Point2[] = [];
    for (let i = 0; i <= HOLLOW_ARC_STEPS; i += 1) {
      const z = fromZ + ((toZ - fromZ) * i) / HOLLOW_ARC_STEPS;
      out.push({ x: eggRoundRadius(inside, z), z });
    }
    return out;
  };
  const lower: Point2[] = ceilings.lower
    ? [...sampleEllipse(plan.crack!.top, ceilings.lower.z), { x: 0, z: plan.wall }]
    : [...sampleEllipse(plan.crack!.top, plan.wall), { x: 0, z: plan.wall }];
  const innerTop = plan.holeRadius > 1e-9 ? eggRoundTop(inside, plan.holeRadius) : inside.seam + inside.upperAxis;
  const xTop = plan.holeRadius > 1e-9 ? plan.holeRadius : 0;
  const upper: Point2[] = ceilings.upper
    ? [...sampleEllipse(plan.crack!.bottom, ceilings.upper.z), { x: xTop, z: innerTop }]
    : [...sampleEllipse(plan.crack!.bottom, innerTop), { x: xTop, z: innerTop }];
  return { lower, upper };
}

/** Sorted positive hit distances `t` of meridional ray `(r0 + t*dr, y0 + t*dy)` against the revolved inner hollow. */
function rayHollowHits(r0: number, y0: number, dr: number, dy: number, poly: readonly Point2[]): number[] {
  const hits: number[] = [];
  for (let i = 0; i + 1 < poly.length; i += 1) {
    const a = poly[i];
    const b = poly[i + 1];
    // Test both +r and mirrored -r (opposite wall across the revolution axis).
    for (const sign of [1, -1]) {
      const ax = sign * a.x;
      const az = a.z;
      const bx = sign * b.x;
      const bz = b.z;
      const sx = bx - ax;
      const sz = bz - az;
      const denom = dr * sz - dy * sx;
      if (Math.abs(denom) < 1e-12) continue;
      const t = ((ax - r0) * sz - (az - y0) * sx) / denom;
      const u = ((ax - r0) * dy - (az - y0) * dr) / denom;
      if (t > 1e-6 && u >= -1e-6 && u <= 1 + 1e-6) hits.push(t);
    }
  }
  hits.sort((a, b) => a - b);
  return hits;
}

/**
 * Inward depth along `-seed.normal` needed for this cell to pierce completely through the inner hollow (including thick
 * pointed-ceiling tips), while stopping safely inside the cavity before any opposite wall. Returns 0 if no hollow lies
 * behind the seed.
 */
function cellDepthFor(seed: OpenWallSeed, faces: Vec3[][], plan: EggPlan, hollowPoly: readonly Point2[]): number {
  const [px, py, pz] = seed.point;
  const [nx, ny, nz] = seed.normal;
  const r0 = Math.hypot(px, pz);
  const nr = r0 > 1e-7 ? (px * nx + pz * nz) / r0 : 0;
  const seedHits = rayHollowHits(r0, py, -nr, -ny, hollowPoly);
  if (seedHits.length === 0) return 0;
  const tWallSeed = seedHits[0];
  // Distinct far-side hit (ignore duplicate vertex hits within 0.2 mm).
  const tFar = seedHits.find((t) => t > tWallSeed + 0.2);

  // Measure thickness at the cell's unique outer corners so a sloping pointed ceiling never leaves a corner blind.
  let tWallMax = tWallSeed;
  const seedProj = dot(seed.normal, seed.point);
  const outerSlice = clipConvex(faces, scaled(seed.normal, -1), -seedProj + Math.max(plan.wall * 0.5, 1));
  const checkFaces = outerSlice.length > 0 ? outerSlice : faces;
  const seen: Vec3[] = [];
  for (const face of checkFaces) {
    for (const p of face) {
      if (seen.some((q) => Math.abs(q[0] - p[0]) + Math.abs(q[1] - p[1]) + Math.abs(q[2] - p[2]) < 1e-4)) continue;
      seen.push(p);
      const rp = Math.hypot(p[0], p[2]);
      const cornerHits = rayHollowHits(rp, p[1], -nr, -ny, hollowPoly);
      if (cornerHits.length > 0) {
        // Project corner distance along seed.normal relative to seed.point.
        const depthFromSeed = cornerHits[0] - (dot(seed.normal, p) - seedProj);
        if (depthFromSeed > tWallMax && (!tFar || depthFromSeed < tFar - 0.5)) {
          tWallMax = depthFromSeed;
        }
      }
    }
  }

  const overshoot = Math.min(Math.max(plan.wall * 0.5, 1.0), 2.5);
  let depth = tWallMax + overshoot;
  if (tFar !== undefined && tFar > tWallSeed + 0.4) {
    depth = Math.min(depth, Math.max(tWallSeed + 0.25, (tWallMax + tFar) / 2), tFar - 0.4);
  }
  return depth > tWallSeed + 0.05 ? depth : 0;
}

/** Reject tiny stub cells whose opening across the outer wall is narrower than a sensible minimum. */
function cellHasOpening(faces: Vec3[][], seed: OpenWallSeed, minSpan: number, wall: number): boolean {
  const n = seed.normal;
  const seedProj = dot(n, seed.point);
  // Check the cross-section near the outer surface (between outer surface and half a wall inward).
  const slice = clipConvex(
    clipConvex(faces, n, seedProj + 0.5),
    scaled(n, -1),
    -(seedProj - Math.max(wall * 0.5, 0.5)),
  );
  if (slice.length === 0) return false;
  const helper: Vec3 = Math.abs(n[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const rawU = cross(helper, n);
  const lenU = length(rawU);
  if (lenU < 1e-6) return false;
  const u = scaled(rawU, 1 / lenU);
  const v = cross(n, u);
  let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
  for (const face of slice) {
    for (const p of face) {
      const pu = dot(p, u);
      const pv = dot(p, v);
      if (pu < minU) minU = pu;
      if (pu > maxU) maxU = pu;
      if (pv < minV) minV = pv;
      if (pv > maxV) maxV = pv;
    }
  }
  return maxU - minU >= minSpan && maxV - minV >= minSpan;
}

function cacheKey(plan: EggPlan): string {
  const ow = plan.openWall!;
  const r = (n: number) => Math.round(n * 1e4);
  return [
    plan.parts, r(plan.eggWidth), r(plan.eggHeight), r(plan.seam), r(plan.baseRadius), r(plan.holeRadius),
    r(plan.wall), plan.pointedCeiling ? 1 : 0,
    plan.joint ? `${r(plan.joint.socket)},${r(plan.joint.outer)},${r(plan.joint.bore)}` : "",
    plan.crack ? `${r(plan.crack.bottom)},${r(plan.crack.top)}` : "",
    r(ow.cell), r(ow.web), ow.seed, ow.supportFree ? 1 : 0,
  ].join("|");
}

const planCache = new Map<string, EggOpenWallPlan>();

registerSessionCacheCleanup(() => {
  planCache.clear();
  outerMeshCache.clear();
});

/**
 * The Voronoi cells for a hollow egg's two halves, cached by the geometry parameters that affect them.
 * Unrelated changes (position, colour, rotation, `sides`, `eggGap`, `eggBead`, `eggPitch`) reuse the cached cells.
 */
export function eggOpenWallPlan(plan: EggPlan): EggOpenWallPlan {
  const ow = plan.openWall;
  const zones = eggOpenWallZones(plan);
  if (!ow) return { status: "noRoom", seedCount: 0, zones, lower: [], upper: [] };

  const key = cacheKey(plan);
  const cached = planCache.get(key);
  if (cached) {
    planCache.delete(key);
    planCache.set(key, cached);
    return cached;
  }

  const shellSettings: ShellOpenWall = {
    cell: ow.cell,
    web: ow.web,
    seed: ow.seed,
    ...(ow.supportFree ? { supportFree: true } : {}),
  };
  const spacing = ow.cell * 0.85;
  const lowMinY = Number.isFinite(zones.baseKeepY) ? zones.baseKeepY : 0;
  const lowSpan = zones.lowerKeepY - lowMinY;
  const upSpan = plan.eggHeight - zones.upperKeepY;
  const minBand = Math.max(1.2, Math.min(ow.cell * 0.3, 2.5));
  const lowMargin = Math.min(spacing / 2, Math.max(0.8, lowSpan * 0.35));
  const upMargin = Math.min(spacing / 2, Math.max(0.8, upSpan * 0.35));
  const holeMargin = zones.holeKeepR > 0 ? Math.min(spacing / 2, Math.max(0.8, (plan.radius - zones.holeKeepR) * 0.35)) : 0;

  const canLower = lowSpan >= minBand;
  const canUpper = upSpan >= minBand && (zones.holeKeepR === 0 || plan.radius > zones.holeKeepR + 1.0);

  const accept = (point: Vec3): boolean => {
    const y = point[1];
    if (canLower && y <= zones.lowerKeepY - lowMargin) {
      if (!Number.isFinite(zones.baseKeepY) || y >= zones.baseKeepY + lowMargin) return true;
    }
    if (canUpper && y >= zones.upperKeepY + upMargin) {
      if (zones.holeKeepR === 0 || Math.hypot(point[0], point[2]) >= zones.holeKeepR + holeMargin) return true;
    }
    return false;
  };

  const outerMesh = closedEggOuterMesh(plan);
  const seeds = canLower || canUpper ? openWallSeeds(outerMesh, shellSettings, [], accept) : [];
  let result: EggOpenWallPlan;
  if (seeds.length > EGG_OPEN_WALL_MAX_CELLS) {
    result = { status: "tooMany", seedCount: seeds.length, zones, lower: [], upper: [] };
  } else if (seeds.length === 0) {
    result = { status: "noRoom", seedCount: 0, zones, lower: [], upper: [] };
  } else {
    const lowerSeeds = seeds.filter((s) => s.point[1] < zones.lowerKeepY);
    const upperSeeds = seeds.filter((s) => s.point[1] > zones.upperKeepY);
    const outerBox = {
      min: [-plan.radius, 0, -plan.radius] as Vec3,
      max: [plan.radius, plan.eggHeight, plan.radius] as Vec3,
    };
    const hollows = hollowPolylines(plan);
    const outerReach = Math.max(plan.wall, 2);
    const minOpening = Math.min(1.2, Math.max(0.6, (ow.cell - ow.web) * 0.2));

    const lower: EggOpenWallCell[] = [];
    if (lowerSeeds.length > 0) {
      const lowerClips: [Vec3, number][] = [[([0, 1, 0] as Vec3), zones.lowerKeepY]];
      if (Number.isFinite(zones.baseKeepY)) lowerClips.push([[0, -1, 0], -zones.baseKeepY]);
      openWallCells(lowerSeeds, shellSettings, outerBox, plan.wall, [], {
        clipsFor: () => lowerClips,
        outerReach,
        depthAt: (seed, faces) => cellDepthFor(seed, faces, plan, hollows.lower),
        // The lower half stands upside down in print orientation, so its pointed tops point down in the closed egg.
        upFor: () => [0, -1, 0],
        onCell: (faces, seed) => {
          if (!cellHasOpening(faces, seed, minOpening, plan.wall)) return false;
          lower.push({ seed, faces });
          return true;
        },
      });
    }

    const upper: EggOpenWallCell[] = [];
    if (upperSeeds.length > 0) {
      openWallCells(upperSeeds, shellSettings, outerBox, plan.wall, [], {
        clipsFor: (seed) => {
          const clips: [Vec3, number][] = [[[0, -1, 0], -zones.upperKeepY]];
          if (zones.holeKeepR > 0) {
            const r = Math.hypot(seed.point[0], seed.point[2]);
            if (r > 1e-6) clips.push([[-seed.point[0] / r, 0, -seed.point[2] / r], -zones.holeKeepR]);
          }
          return clips;
        },
        outerReach,
        depthAt: (seed, faces) => cellDepthFor(seed, faces, plan, hollows.upper),
        upFor: () => [0, 1, 0],
        onCell: (faces, seed) => {
          if (!cellHasOpening(faces, seed, minOpening, plan.wall)) return false;
          upper.push({ seed, faces });
          return true;
        },
      });
    }

    result = {
      status: lower.length + upper.length > 0 ? "ok" : "noRoom",
      seedCount: seeds.length,
      zones,
      lower,
      upper,
    };
  }

  planCache.set(key, result);
  while (planCache.size > CACHE_LIMIT) {
    planCache.delete(planCache.keys().next().value!);
  }
  return result;
}

/** Triangulate one cell's convex faces after applying `transform` (preserving outward winding for proper rotations). */
export function cellFacesToTriangles(faces: readonly (readonly Vec3[])[], transform: (p: Vec3) => Vec3): { positions: number[]; indices: number[] } {
  const positions: number[] = [];
  const indices: number[] = [];
  const verts: Vec3[] = [];
  const vertexId = (p: Vec3) => {
    for (let i = 0; i < verts.length; i += 1) {
      if (Math.abs(verts[i][0] - p[0]) + Math.abs(verts[i][1] - p[1]) + Math.abs(verts[i][2] - p[2]) < 1e-6) return i;
    }
    verts.push(p);
    positions.push(p[0], p[1], p[2]);
    return verts.length - 1;
  };
  for (const face of faces) {
    const ids = face.map((p) => vertexId(transform(p)));
    for (let i = 1; i + 1 < ids.length; i += 1) {
      if (ids[0] !== ids[i] && ids[i] !== ids[i + 1] && ids[0] !== ids[i + 1]) {
        indices.push(ids[0], ids[i], ids[i + 1]);
      }
    }
  }
  return { positions, indices };
}

/** Pack pairwise-disjoint cell polyhedra for one half into a single triangle mesh in print orientation. */
export function eggOpenWallCutterMesh(
  cells: readonly EggOpenWallCell[],
  transform: (p: Vec3) => Vec3,
): { positions: Float32Array; indices: Uint32Array } {
  const positions: number[] = [];
  const indices: number[] = [];
  for (const cell of cells) {
    const base = positions.length / 3;
    const tri = cellFacesToTriangles(cell.faces, transform);
    for (let i = 0; i < tri.positions.length; i += 1) positions.push(tri.positions[i]);
    for (let i = 0; i < tri.indices.length; i += 1) indices.push(tri.indices[i] + base);
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

/** Transform from closed-egg coordinates (y up) to print orientation for each half. */
export function eggHalfTransform(plan: EggPlan, half: "lower" | "upper"): (p: Vec3) => Vec3 {
  return half === "lower"
    ? (p) => [p[0] + plan.lowerX, plan.lowerFoot - p[1], -p[2]]
    : (p) => [p[0] + plan.upperX, p[1] - plan.upperFoot, p[2]];
}
