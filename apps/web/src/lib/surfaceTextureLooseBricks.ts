import type { CrossSection, ManifoldToplevel } from "manifold-3d";
import {
  BRICK_COURSES,
  BRICK_PERIOD,
  BRICK_SHORTEST,
  BRICK_VARY_DEPTH,
  bodyAcross,
  hash3,
  insideToScreenPositions,
  maskTest,
  surfaceTextureChosenTriangles,
  surfaceTextureFaceIds,
  surfaceTextureRegionFrame,
  type SurfaceTextureRegion,
  type SurfaceTextureSettings,
} from "@/lib/surfaceTexture";
import { prepareSurfaceBase } from "@/lib/surfaceTextureMesh";

/**
 * Loose bricks (Discussion #3023): the brick pattern as one straight block per brick, on the flat faces of a body that
 * stays as it was and shows between them as the mortar. The bond, the brick's length, the course height, the joint and
 * how unevenly the bricks lie are the relief's own settings, fitted to the faces the same way: a joint lies just beyond
 * every edge, whole courses go from the bottom of the walls to their top, and all upright walls share their courses.
 *
 * A brick is cut where a face ends or an opening begins. At an upright right-angled corner between two walls with bricks
 * the courses of the two run on to the corner by turns, as a bricklayer lays them; along every other edge between two
 * faces with bricks both keep clear of the other's, so no two bricks lie in each other.
 *
 * Everything is worked out in the inside frame (x right, y up, z to the viewer), in which the triangles come in.
 */

type Vec3 = [number, number, number];
type Vec2 = [number, number];

/** A brick: the middle of its block, the wall's directions along the course (u), up the wall (v) and out of it (n), and its size along them. */
export type LooseBrick = {
  center: Vec3;
  u: Vec3;
  v: Vec3;
  n: Vec3;
  size: Vec3;
  /** A brick cut to another shape than a rectangle (along a gable): its outlines round the middle, [u, v] in mm. */
  outline?: Vec2[][];
};

export type LooseBricks = {
  bricks: LooseBrick[];
  /** Whether faces that would get the pattern stayed plain because they are not flat. */
  curved: boolean;
  /** More bricks than LOOSE_BRICKS_MAX: none are given. */
  tooMany: boolean;
};

/** The name a loose brick is stored under; shown in the person's language (shapeCatalog.ts, displayShapeName). */
export const LOOSE_BRICK_NAME = "Loose brick";
/** More bodies than this in one bundle make the editor slow to work with. */
export const LOOSE_BRICKS_MAX = 1500;
/** How far a brick reaches into the wall, mm, so that a slicer joins the two; at most half a joint, or it would reach into the brick round the corner. */
const EMBED = 0.2;
/** A piece of a brick narrower than this, mm (one nozzle line), is left out. */
const SLIVER = 0.4;
/** How far a point of a flat face may lie off its plane, mm. */
const FLAT = 5e-3;

const dot = (a: readonly number[], b: readonly number[]) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Vec3): Vec3 => {
  const l = Math.hypot(...a) || 1;
  return [a[0] / l, a[1] / l, a[2] / l];
};

/** An upright edge a wall shares with another one that gets bricks. */
type Corner = {
  other: number;
  /** Where along the wall it lies, and from and to which height. */
  at: number;
  from: number;
  to: number;
  /** 1: the wall ends there going along u, -1: going against it. */
  side: 1 | -1;
  /** The walls look away from each other (a house's corner), not towards each other (a room's). */
  outward: boolean;
  /** The tangent of half the angle between their normals: 1 at a right angle. */
  bend: number;
};

/** Any other edge between two faces that get bricks (round a top, along a slope): from a to b in the face's own u and v. */
type Edge = Pick<Corner, "other" | "outward" | "bend"> & { a: Vec2; b: Vec2; /** Along the face, square to the edge, away from it. */ out: Vec2 };

type Wall = { n: Vec3; u: Vec3; v: Vec3; d: number; upright: boolean; triangles: number[]; corners: Corner[]; edges: Edge[] };

/** The settings' bricks on a body's flat faces; `positions` its triangles in the inside frame. */
export function looseBricks(runtime: ManifoldToplevel, positions: ArrayLike<number>, s: SurfaceTextureSettings): LooseBricks {
  const base = prepareSurfaceBase(insideToScreenPositions(positions));
  const V = base.vertices, I = base.indices;
  const point = (i: number): Vec3 => [V[i * 3], V[i * 3 + 2], -V[i * 3 + 1] || 0];
  const box = { lo: [base.min[0], base.min[2], -base.max[1]], size: [base.size[0], base.size[2], base.size[1]] };
  const { ids, normals } = surfaceTextureFaceIds(base, s.edgeAngle);
  const normalOf = (t: number): Vec3 => [normals[t * 3], normals[t * 3 + 2], -normals[t * 3 + 1] || 0];

  // The faces that get bricks, as the relief takes them.
  const picked = s.faces.length ? surfaceTextureChosenTriangles(base, s.faces, s.edgeAngle) : null;
  const { across } = bodyAcross(base);
  const cosTop = Math.cos((s.topFree * Math.PI) / 180), cosBottom = Math.cos((s.bottomFree * Math.PI) / 180);
  const wanted = (t: number, n: Vec3) => {
    if (picked) return picked[t] === 1;
    if (s.region) return dot(n, s.region.normal) >= 0.5;
    if ((s.topFree > 0 && n[1] >= cosTop - 1e-9) || (s.bottomFree > 0 && -n[1] >= cosBottom - 1e-9)) return false;
    if (s.outside && s.inside) return true;
    const c = [0, 1, 2].map((k) => (V[I[t * 3] * 3 + k] + V[I[t * 3 + 1] * 3 + k] + V[I[t * 3 + 2] * 3 + k]) / 3);
    const inner = across(c[0], c[1], c[2], [normals[t * 3], normals[t * 3 + 1], normals[t * 3 + 2]]);
    return inner ? s.inside : s.outside;
  };

  // A face is flat when all its points lie on the plane of its largest triangle. On a round one lies no straight block.
  const faces = new Map<number, { triangles: number[]; largest: number; area: number }>();
  for (let t = 0; t < ids.length; t += 1) {
    if (!wanted(t, normalOf(t))) continue;
    const [a, b, c] = [0, 1, 2].map((k) => point(I[t * 3 + k]));
    const area = Math.hypot(...cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]]));
    const face = faces.get(ids[t]);
    if (!face) faces.set(ids[t], { triangles: [t], largest: t, area });
    else {
      face.triangles.push(t);
      if (area > face.area) [face.largest, face.area] = [t, area];
    }
  }
  const walls: Wall[] = [];
  const wallOf = new Int32Array(ids.length).fill(-1);
  let curved = false;
  faces.forEach(({ triangles, largest }) => {
    const n = normalOf(largest);
    const d = dot(n, point(I[largest * 3]));
    if (triangles.some((t) => [0, 1, 2].some((k) => Math.abs(dot(n, point(I[t * 3 + k])) - d) > FLAT))) {
      curved = true;
      return;
    }
    let at = walls.findIndex((wall) => dot(wall.n, n) > 1 - 1e-7 && Math.abs(wall.d - d) < FLAT);
    if (at < 0) {
      at = walls.length;
      const u: Vec3 = Math.abs(n[1]) > 0.999 ? [1, 0, 0] : unit([n[2], 0, -n[0]]);
      walls.push({ n, u, v: unit(cross(n, u)), d, upright: Math.abs(n[1]) < 1e-4, triangles: [], corners: [], edges: [] });
    }
    for (const t of triangles) {
      walls[at].triangles.push(t);
      wallOf[t] = at;
    }
  });
  findCorners(walls, wallOf, I, point);

  const made: CrossSection[] = [];
  const keep = (section: CrossSection) => {
    made.push(section);
    return section;
  };
  try {
    const middle: Vec3 = [box.lo[0] + box.size[0] / 2, box.lo[1] + box.size[1] / 2, box.lo[2] + box.size[2] / 2];
    const outlined = (wall: Wall, region: SurfaceTextureRegion) => regionOnWall(wall, region, middle);
    const L0 = s.spacing, H0 = s.brickHeight;
    const joint0 = Math.min(s.brickJoint, 0.9 * Math.min(H0, BRICK_SHORTEST[s.brickBond] * L0));
    // Each wall as a flat outline with its openings, within the height band, and in the region drawn when there is one.
    const flats = walls.flatMap((wall, id) => {
      const triangles = wall.triangles.map((t) => [0, 1, 2].map((k): Vec2 => {
        const p = point(I[t * 3 + k]);
        return [dot(p, wall.u), dot(p, wall.v)];
      }));
      let section = keep(new runtime.CrossSection(triangles, "NonZero"));
      if (!picked && !s.region && (s.zoneFrom > 0 || s.zoneTo < 100) && wall.v[1] > 1e-6) {
        // The height y of a point (u, v) of the wall is v · wall.v[1] + d · n[1].
        const heightAt = (percent: number) => (box.lo[1] + (percent / 100) * box.size[1] - wall.d * wall.n[1]) / wall.v[1];
        const { min, max } = section.bounds();
        const band: Vec2[] = [[min[0] - 1, heightAt(s.zoneFrom)], [max[0] + 1, heightAt(s.zoneFrom)], [max[0] + 1, heightAt(s.zoneTo)], [min[0] - 1, heightAt(s.zoneTo)]];
        section = keep(section.intersect(keep(new runtime.CrossSection([band], "NonZero"))));
      }
      if (s.region) section = keep(section.intersect(keep(new runtime.CrossSection([outlined(wall, s.region)], "EvenOdd"))));
      if (section.isEmpty()) return [];
      const { min, max } = section.bounds();
      // A face narrower than half a brick (a window's reveal, a plate's edge) stays plain.
      if (max[0] - min[0] < L0 / 2 || max[1] - min[1] < H0 / 2) return [];
      const taken = s.exceptRegions.filter((region) => dot(region.normal, wall.n) >= 0.5).map((region) => keep(new runtime.CrossSection([outlined(wall, region)], "EvenOdd")));
      const free = taken.length ? keep(section.subtract(keep(runtime.CrossSection.union(taken)))) : section;
      return [{ wall, id, free, min, max }];
    });
    const laid = new Set(flats.map(({ id }) => id));
    const uprights = flats.filter(({ wall }) => wall.upright);
    const shared: Vec2 = [Math.min(...uprights.map(({ min }) => min[1])), Math.max(...uprights.map(({ max }) => max[1]))];
    const masked = maskTest(s.masks);

    const bricks: LooseBrick[] = [];
    for (const { wall, id, free, min, max } of flats) {
      const [lo, hi] = wall.upright ? shared : [min[1], max[1]];
      const corners = wall.corners.filter((corner) => laid.has(corner.other));
      const strips = wall.edges.filter((edge) => laid.has(edge.other)).flatMap((edge) => edgeStrip(edge, wall, id, walls[edge.other], s.depth, joint0 / 2));
      const open = strips.length ? keep(free.subtract(keep(new runtime.CrossSection(strips, "NonZero")))) : free;
      const courses = coursesOf(lo - joint0 / 2, hi + joint0 / 2, s, wall.upright ? 0 : id + 1);
      const from = min[0] - joint0 / 2, width = max[0] - min[0] + joint0;
      const repeat = BRICK_PERIOD[s.brickBond] * L0;
      const L = (width / Math.max(1, Math.round(width / repeat)) / repeat) * L0;
      // Far too many to work out one by one; how many come out exactly depends on the openings.
      if ((width / L) * courses.length > 20 * LOOSE_BRICKS_MAX) return { bricks: [], curved, tooMany: true };
      for (const [j, [bottom, top]] of courses.entries()) {
        if (top <= min[1] || bottom >= max[1]) continue;
        const half = Math.min(s.brickJoint / 2, 0.45 * Math.min(top - bottom, BRICK_SHORTEST[s.brickBond] * L));
        const ends = corners.filter((corner) => corner.from < top - half && corner.to > bottom + half);
        for (const [k, [left, right]] of bricksOf(from, from + width, L, j, s, id).entries()) {
          const before = made.length;
          const brick = boxed(runtime, left + half, bottom + half, right - half, top - half);
          let piece = brick ? keep(open.intersect(keep(brick))) : null;
          // A sliver at the wall's end is left out before the corner is made, so the brick beside it makes the corner.
          if (piece && !piece.isEmpty() && piece.bounds().max[0] - piece.bounds().min[0] < SLIVER) piece = null;
          for (const corner of ends) piece = piece && !piece.isEmpty() ? atCorner(runtime, keep, piece, corner, id, j, (bottom + top) / 2, s.depth, half) : null;
          for (const part of piece && !piece.isEmpty() ? piece.decompose().map(keep) : []) {
            const b = part.bounds();
            const [w, h] = [b.max[0] - b.min[0], b.max[1] - b.min[1]];
            if (w < SLIVER || h < SLIVER || part.area() < SLIVER * SLIVER) continue;
            const [cu, cv] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
            const onWall = (out: number) => [0, 1, 2].map((a) => cu * wall.u[a] + cv * wall.v[a] + (wall.d + out) * wall.n[a]) as Vec3;
            const seen = onWall(0);
            if (masked?.(seen[0], -seen[2], seen[1])) continue;
            // Laid unevenly a brick lies up to half the depth deeper, as the relief's bricks do.
            const stands = s.depth * (1 - s.brickVary * BRICK_VARY_DEPTH * hash3(k + id * 7919, j, s.seed));
            const embed = Math.min(EMBED, half, joint0 / 2);
            const outline = part.area() > w * h * (1 - 1e-6) ? null : part.simplify(1e-4);
            if (outline) keep(outline);
            bricks.push({
              center: onWall((stands - embed) / 2),
              u: wall.u,
              v: wall.v,
              n: wall.n,
              size: [w, h, stands + embed],
              ...(outline ? { outline: outline.toPolygons().map((ring) => ring.map(([x, y]): Vec2 => [x - cu, y - cv])) } : {}),
            });
            if (bricks.length > LOOSE_BRICKS_MAX) return { bricks: [], curved, tooMany: true };
          }
          made.splice(before).forEach((section) => section.delete());
        }
      }
    }
    return { bricks, curved, tooMany: false };
  } finally {
    made.forEach((section) => section.delete());
  }
}

/** A rectangle, or null for one without a size. */
function boxed(runtime: ManifoldToplevel, u0: number, v0: number, u1: number, v1: number) {
  return u1 - u0 > 1e-6 && v1 - v0 > 1e-6 ? new runtime.CrossSection([[[u0, v0], [u1, v0], [u1, v1], [u0, v1]]], "NonZero") : null;
}

/** The edges between two faces, noted on both: the upright ones between upright walls as corners, the others as edges. */
function findCorners(walls: Wall[], wallOf: Int32Array, I: Uint32Array, point: (i: number) => Vec3) {
  const seen = new Map<string, { t: number; k: number }>();
  for (let t = 0; t < wallOf.length; t += 1) {
    if (wallOf[t] < 0) continue;
    for (let k = 0; k < 3; k += 1) {
      const a = I[t * 3 + k], b = I[t * 3 + ((k + 1) % 3)];
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      const known = seen.get(key);
      if (!known) {
        seen.set(key, { t, k });
        continue;
      }
      if (wallOf[known.t] === wallOf[t]) continue;
      const p = point(a), q = point(b);
      for (const [mine, corner, theirs] of [[t, k, known.t], [known.t, known.k, t]]) {
        const wall = walls[wallOf[mine]], other = walls[wallOf[theirs]];
        const inside = point(I[mine * 3 + ((corner + 2) % 3)]);
        const cos = Math.max(-1, Math.min(1, dot(wall.n, other.n)));
        const both = { other: wallOf[theirs], bend: Math.sqrt((1 - cos) / Math.max(1e-9, 1 + cos)) };
        if (!wall.upright || !other.upright) {
          const [a, b, c] = [p, q, inside].map((at): Vec2 => [dot(at, wall.u), dot(at, wall.v)]);
          const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
          if (long < 1e-6) continue;
          const square: Vec2 = [(b[1] - a[1]) / long, (a[0] - b[0]) / long];
          const away = square[0] * (c[0] - a[0]) + square[1] * (c[1] - a[1]) < 0 ? 1 : -1;
          const out: Vec2 = [away * square[0], away * square[1]];
          wall.edges.push({ ...both, a, b, out, outward: dot(other.n, wall.u) * out[0] + dot(other.n, wall.v) * out[1] > 0 });
          continue;
        }
        const at = dot(p, wall.u);
        const side = dot(inside, wall.u) < at ? 1 : -1;
        const [from, to] = [Math.min(p[1], q[1]), Math.max(p[1], q[1])];
        // An edge in more pieces is one corner.
        const same = wall.corners.find((one) => one.other === both.other && one.side === side && Math.abs(one.at - at) < 1e-3 && one.from < to + 1e-3 && one.to > from - 1e-3);
        if (same) [same.from, same.to] = [Math.min(same.from, from), Math.max(same.to, to)];
        else wall.corners.push({ ...both, at, side, from, to, outward: side * dot(other.n, wall.u) > 0 });
      }
    }
  }
}

/** How far a brick stays back from an outer edge, so that the part of it in the wall ends where the other face's begins. */
const backFromEdge = (half: number, bend: number) => Math.min(EMBED, half) * bend;

/**
 * What a face leaves free along an edge that is no upright corner. At an outer one that is next to nothing (see
 * backFromEdge). In an inner one an upright wall's bricks run into a right angle and the other face's end a joint short
 * of them; at another angle both end before the other's.
 */
function edgeStrip({ a, b, out, outward, bend, other }: Edge, wall: Wall, id: number, neighbour: Wall, depth: number, half: number): Vec2[][] {
  const right = Math.abs(bend - 1) < 0.01;
  if (!outward && right && (wall.upright === neighbour.upright ? id < other : wall.upright)) return [];
  const back = outward ? backFromEdge(half, bend) : depth * bend + (right ? 2 * half : half);
  if (back < 1e-6) return [];
  // Longer than the edge at both ends, so that it also reaches round the end of a wall that stands on this face.
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along: Vec2 = [((b[0] - a[0]) / long) * back, ((b[1] - a[1]) / long) * back];
  const corner = (end: Vec2, sign: number, off: number): Vec2 => [end[0] + sign * along[0] + off * out[0], end[1] + sign * along[1] + off * out[1]];
  const ring = [corner(a, -1, 1e-3), corner(b, 1, 1e-3), corner(b, 1, -back), corner(a, -1, -back)];
  // All the same way round, or two that lie over each other would cancel out.
  return [along[0] * out[1] - along[1] * out[0] < 0 ? ring : ring.reverse()];
}

/**
 * A brick's piece where its wall meets another with bricks. Round a right-angled outer corner the courses of the two
 * walls run on over the other's bricks by turns, the other's ending a joint short of the edge; in an inner corner they
 * run into it by turns. At another angle, and where a course goes on for the most part above or below the corner, no
 * straight block fits round it: both walls end at an outer edge, and before each other's bricks in an inner one.
 */
function atCorner(runtime: ManifoldToplevel, keep: (section: CrossSection) => CrossSection, piece: CrossSection, corner: Corner, id: number, course: number, level: number, depth: number, half: number) {
  const { min, max } = piece.bounds();
  const { at, side } = corner;
  const right = Math.abs(corner.bend - 1) < 0.01 && corner.from < level && corner.to > level;
  const runsOn = right && (course % 2 === 0) === id < corner.other;
  if (runsOn && !corner.outward) return piece;
  if (runsOn) {
    const end = side > 0 ? max[0] : min[0];
    const gap = side * (at - end);
    if (gap < -1e-3 || gap > 2 * half + SLIVER) return piece;
    const tip = at + side * depth;
    // As high as the brick is at its end: under a roof with bricks it is cut along the slope, and lower there; an opening
    // at the corner cuts it in two there.
    const on = piece.toPolygons().flatMap((ring) => ring.flatMap(([u, v], k): Vec2[][] => {
      const [u2, v2] = ring[(k + 1) % ring.length];
      if (Math.abs(u - end) > 1e-5 || Math.abs(u2 - end) > 1e-5) return [];
      const [low, high] = [Math.max(Math.min(v, v2), corner.from), Math.min(Math.max(v, v2), corner.to)];
      if (!(high - low > 1e-3)) return [];
      // A little of it lies in the brick, so the two become one outline.
      const part: Vec2[] = [[end, low], [tip, low], [tip, high], [end, high], [end - side * 1e-3, (low + high) / 2]];
      return [side > 0 ? part : part.reverse()];
    }));
    return on.length ? keep(piece.add(keep(new runtime.CrossSection(on, "NonZero")))) : piece;
  }
  const back = corner.outward ? (right ? 2 * half : backFromEdge(half, corner.bend)) : depth * corner.bend + (right ? 2 * half : half);
  const off = boxed(runtime, Math.min(at - side * back, at + side * 1e-3), min[1] - 1, Math.max(at - side * back, at + side * 1e-3), max[1] + 1);
  return off ? keep(piece.subtract(keep(off))) : piece;
}

/** The courses from `lo` to `hi` (the joints' middles), from the bottom up: whole ones, all alike or - rough blocks - each its own height. */
function coursesOf(lo: number, hi: number, s: SurfaceTextureSettings, key: number): Vec2[] {
  const count = Math.max(1, Math.round((hi - lo) / s.brickHeight));
  if (!Number.isFinite(count) || count > 20 * LOOSE_BRICKS_MAX) return [];
  const shares = Array.from({ length: count }, (_, j) => 1 + (hash3(j, key, s.seed + 101) - 0.5) * s.brickSizes);
  const total = shares.reduce((sum, share) => sum + share, 0);
  let at = lo;
  return shares.map((share) => {
    const bottom = at;
    at += (share / total) * (hi - lo);
    return [bottom, at];
  });
}

/** The bricks of a course from `from` to `to` (the joints' middles), in the bond, or - rough blocks - each its own length. */
function bricksOf(from: number, to: number, L: number, course: number, s: SurfaceTextureSettings, wall: number): Vec2[] {
  const { lengths, offset } = BRICK_COURSES[s.brickBond][course % BRICK_COURSES[s.brickBond].length];
  const out: Vec2[] = [];
  // The course begins before the wall's edge by what the bond's offset leaves over.
  let at = from + (offset > 0 ? offset - lengths.reduce((sum, length) => sum + length, 0) : 0) * L;
  if (s.brickSizes > 0) at -= hash3(course, wall, s.seed + 211) * s.brickSizes * L;
  for (let k = 0; at < to - 1e-6; k += 1) {
    const length = lengths[k % lengths.length] * L * (1 + (hash3(k, course + wall * 7919, s.seed + 307) - 0.5) * 1.2 * s.brickSizes);
    if (at + length > from + 1e-6) out.push([at, at + length]);
    at += length;
  }
  return out;
}

/** A region's outline (see SurfaceTextureRegion) as it goes through a wall's plane, in the wall's own u and v. */
function regionOnWall(wall: Wall, region: SurfaceTextureRegion, middle: Vec3): Vec2[] {
  const { right, up } = surfaceTextureRegionFrame(region.normal);
  return region.points.map(([a, b]) => {
    const p = [0, 1, 2].map((k) => middle[k] + a * right[k] + b * up[k]);
    const along = (wall.d - dot(p, wall.n)) / dot(region.normal, wall.n);
    const q = [0, 1, 2].map((k) => p[k] + along * region.normal[k]);
    return [dot(q, wall.u), dot(q, wall.v)];
  });
}
