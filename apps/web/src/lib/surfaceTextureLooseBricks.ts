import type { CrossSection, Manifold, ManifoldToplevel, Mat4 } from "manifold-3d";
import { weldFlatOnGrid } from "@/lib/gridWeld";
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
import { prepareSurfaceBase, surfaceMeshReport } from "@/lib/surfaceTextureMesh";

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
 * Plaster over the bricks is one layer over all these faces, higher than the bricks, with ragged patches crumbled away
 * straight down to the wall. Bricks that lie under it whole are left out, the others are taken out of the plaster but for
 * a hair (PLASTER_LAPS), so the parts hold together and hardly lie in each other.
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
  /** The plaster over the bricks, its triangles in the inside frame, the bricks taken out of it; null without, or when nothing of it is left. */
  plaster: Float64Array | null;
};

/** The names a loose brick and the plaster are stored under; shown in the person's language (shapeCatalog.ts, displayShapeName). */
export const LOOSE_BRICK_NAME = "Loose brick";
export const LOOSE_PLASTER_NAME = "Plaster over bricks";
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
  /** What is kept while the bricks are laid (`made` is given back after each). */
  const kept: CrossSection[] = [];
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
      const whole = taken.length ? keep(section.subtract(keep(runtime.CrossSection.union(taken)))) : section;
      // The plaster keeps off what the masks keep plain; a brick goes by its middle (below).
      const free = s.brickPlaster > 0 && s.masks.length ? unmasked(runtime, keep, whole, wall, s.masks) : whole;
      return [{ wall, id, whole, free, min, max }];
    });
    const laid = new Set(flats.map(({ id }) => id));
    const uprights = flats.filter(({ wall }) => wall.upright);
    const shared: Vec2 = [Math.min(...uprights.map(({ min }) => min[1])), Math.max(...uprights.map(({ max }) => max[1]))];
    const masked = maskTest(s.masks);

    const patches = s.brickPlaster > 0 && flats.length ? crumbled(runtime, keep, flats, s) : null;
    // What is bare in a course, kept for the bricks beside each other in it: cut out of a whole wall's ragged edges for
    // every brick anew, it took seconds.
    const rows = new Map<string, CrossSection>();
    /** Whether a rectangle of a wall shows where the plaster is gone. */
    const shows = (id: number, u0: number, v0: number, u1: number, v1: number) => {
      const bare = patches?.bare.get(id);
      if (!bare || bare.isEmpty()) return false;
      const key = `${id}|${v0}|${v1}`;
      let row = rows.get(key);
      if (!row) {
        const { min, max } = bare.bounds();
        const band = boxed(runtime, min[0] - 1, v0, max[0] + 1, v1);
        if (!band) return false;
        kept.push(band, (row = bare.intersect(band)));
        rows.set(key, row);
      }
      const spot = boxed(runtime, u0, v0, u1, v1);
      return Boolean(spot && !keep(row.intersect(keep(spot))).isEmpty());
    };
    const bricks: LooseBrick[] = [];
    for (const { wall, id, whole, min, max } of flats) {
      const [lo, hi] = wall.upright ? shared : [min[1], max[1]];
      const corners = wall.corners.filter((corner) => laid.has(corner.other));
      const strips = wall.edges.filter((edge) => laid.has(edge.other)).flatMap((edge) => edgeStrip(edge, wall, id, walls[edge.other], s.depth, joint0 / 2));
      const open = strips.length ? keep(whole.subtract(keep(new runtime.CrossSection(strips, "NonZero")))) : whole;
      const courses = coursesOf(lo - joint0 / 2, hi + joint0 / 2, s, wall.upright ? 0 : id + 1);
      const from = min[0] - joint0 / 2, width = max[0] - min[0] + joint0;
      const repeat = BRICK_PERIOD[s.brickBond] * L0;
      const L = (width / Math.max(1, Math.round(width / repeat)) / repeat) * L0;
      // Far too many to work out one by one; how many come out exactly depends on the openings.
      if ((width / L) * courses.length > 20 * LOOSE_BRICKS_MAX) return { bricks: [], curved, tooMany: true, plaster: null };
      for (const [j, [bottom, top]] of courses.entries()) {
        if (top <= min[1] || bottom >= max[1]) continue;
        const half = Math.min(s.brickJoint / 2, 0.45 * Math.min(top - bottom, BRICK_SHORTEST[s.brickBond] * L));
        const level = (bottom + top) / 2;
        const ends = corners.filter((corner) => corner.from < top - half && corner.to > bottom + half);
        for (const [k, [left, right]] of bricksOf(from, from + width, L, j, s, id).entries()) {
          const before = made.length;
          const brick = boxed(runtime, left + half, bottom + half, right - half, top - half);
          let piece = brick ? keep(open.intersect(keep(brick))) : null;
          // A sliver at the wall's end is left out before the corner is made, so the brick beside it makes the corner.
          if (piece && !piece.isEmpty() && piece.bounds().max[0] - piece.bounds().min[0] < SLIVER) piece = null;
          for (const corner of ends) piece = piece && !piece.isEmpty() ? atCorner(runtime, keep, piece, corner, id, j, level, s.depth, half) : null;
          for (const part of piece && !piece.isEmpty() ? piece.decompose().map(keep) : []) {
            const b = part.bounds();
            const [w, h] = [b.max[0] - b.min[0], b.max[1] - b.min[1]];
            if (w < SLIVER || h < SLIVER || part.area() < SLIVER * SLIVER) continue;
            const [cu, cv] = [(b.min[0] + b.max[0]) / 2, (b.min[1] + b.max[1]) / 2];
            const onWall = (out: number) => [0, 1, 2].map((a) => cu * wall.u[a] + cv * wall.v[a] + (wall.d + out) * wall.n[a]) as Vec3;
            const seen = onWall(0);
            if (masked?.(seen[0], -seen[2], seen[1])) continue;
            if (patches && !shows(id, b.min[0], b.min[1], b.max[0], b.max[1]) && !ends.some((corner) => {
              // The end of a brick that makes the corner shows on the other wall.
              const reaches = corner.side * ((corner.side > 0 ? b.max[0] : b.min[0]) - corner.at) > 1e-3;
              const across = reaches && walls[corner.other].corners.find((other) => other.other === id && other.from < level && other.to > level);
              return across && shows(corner.other, across.at - s.depth, b.min[1], across.at + s.depth, b.max[1]);
            })) continue;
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
            if (bricks.length > LOOSE_BRICKS_MAX) return { bricks: [], curved, tooMany: true, plaster: null };
          }
          made.splice(before).forEach((section) => section.delete());
        }
      }
    }
    return { bricks, curved, tooMany: false, plaster: patches ? soundPlaster((lap, apart) => plasterOver(runtime, flats, laid, patches, bricks, s, lap, apart)) : null };
  } finally {
    [...made, ...kept].forEach((section) => section.delete());
  }
}

/** A rectangle, or null for one without a size (the bounds of an empty outline are endless). */
function boxed(runtime: ManifoldToplevel, u0: number, v0: number, u1: number, v1: number) {
  return u1 - u0 > 1e-6 && v1 - v0 > 1e-6 && Number.isFinite(v1 - v0) && v1 - v0 < 1e6 ? new runtime.CrossSection([[[u0, v0], [u1, v0], [u1, v1], [u0, v1]]], "NonZero") : null;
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
  return back < 1e-6 ? [] : [alongEdge(a, b, out, back)];
}

/** A strip `back` wide along an edge from a to b, on the face's side of it. */
function alongEdge(a: Vec2, b: Vec2, out: Vec2, back: number): Vec2[] {
  // Longer than the edge at both ends, so that it also reaches round the end of a wall that stands on this face.
  const long = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const along: Vec2 = [((b[0] - a[0]) / long) * back, ((b[1] - a[1]) / long) * back];
  const corner = (end: Vec2, sign: number, off: number): Vec2 => [end[0] + sign * along[0] + off * out[0], end[1] + sign * along[1] + off * out[1]];
  const ring = [corner(a, -1, 1e-3), corner(b, 1, 1e-3), corner(b, 1, -back), corner(a, -1, -back)];
  // All the same way round, or two that lie over each other would cancel out.
  return along[0] * out[1] - along[1] * out[0] < 0 ? ring : ring.reverse();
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

/* Plaster over the bricks. */

type Flat = { wall: Wall; id: number; free: CrossSection };
/** A patch where the plaster is gone: its outline on its wall. */
type Patch = { id: number; outline: Vec2[] };

/** More patches than this take long to cut and look no different. */
const PATCHES_MAX = 600;
/** How far the plaster reaches into the wall, mm, so that a slicer joins the two. */
const PLASTER_EMBED = 0.1;

/**
 * How far a wall's layer stops before the outside of the next wall's, mm: flush, a hair's difference left slivers in the
 * corner. As far a brick reaches into the plaster round it: only touching, the two shared single edges where they met
 * corner to corner, edges of four faces in the STL that a slicer reports as broken. A file with colours takes it out
 * again. The second is for where a patch's edge happens to run through such a corner all the same.
 */
const PLASTER_LAPS = [0.02, 0.026, 0.032];
/**
 * Cutting leaves points closer than a file can tell apart, which would come back as open edges: they are joined up to this
 * far, mm. The finer ones are for where that folds a thin web between two patches onto a line, an edge of four faces.
 */
const PLASTER_JOINS = [0.01, 0.002, 1e-4];

/** Turns a wall's (u, v, out) into the inside frame. */
const wallMatrix = ({ u, v, n, d }: Wall): Mat4 => [...u, 0, ...v, 0, ...n, 0, n[0] * d, n[1] * d, n[2] * d, 1];

/** A wall's outline without what the masks keep plain, seen where they go through the wall's face. */
function unmasked(runtime: ManifoldToplevel, keep: (section: CrossSection) => CrossSection, section: CrossSection, wall: Wall, masks: SurfaceTextureSettings["masks"]) {
  const through = (mode: "exclude" | "only") => masks.filter((mask) => mask.mode === mode).flatMap(({ planes, triangles, box }) => {
    const solids: Manifold[] = [];
    const hold = (solid: Manifold) => {
      solids.push(solid);
      return solid;
    };
    try {
      let solid: Manifold;
      if (triangles?.length) {
        const mesh = new runtime.Mesh({ numProp: 3, vertProperties: Float32Array.from(triangles), triVerts: Uint32Array.from({ length: triangles.length / 3 }, (_, i) => i) });
        mesh.merge();
        solid = hold(new runtime.Manifold(mesh));
      } else {
        const [x0, y0, z0, x1, y1, z1] = box ?? [-1e4, -1e4, -1e4, 1e4, 1e4, 1e4];
        solid = hold(hold(runtime.Manifold.cube([x1 - x0, y1 - y0, z1 - z0])).translate([x0, y0, z0]));
        for (let k = 0; k < planes.length; k += 4) solid = hold(solid.trimByPlane([-planes[k], -planes[k + 1], -planes[k + 2]], -planes[k + 3]));
      }
      // Laid down so that the wall's face is the plane at height 0.
      const { u, v, n, d } = wall;
      const flat = hold(solid.transform([u[0], v[0], n[0], 0, u[1], v[1], n[1], 0, u[2], v[2], n[2], 0, 0, 0, -d, 1]));
      return [keep(flat.slice(0))];
    } finally {
      solids.forEach((solid) => solid.delete());
    }
  });
  const only = through("only"), off = through("exclude");
  let out = masks.some((mask) => mask.mode === "only") ? keep(section.intersect(keep(runtime.CrossSection.union(only)))) : section;
  if (off.length) out = keep(out.subtract(keep(runtime.CrossSection.union(off))));
  return out;
}

/** A ragged patch about `radius` mm round, a point about every half millimetre: a circle with a few waves on it, stretched and turned. */
function patchOutline(cx: number, cy: number, radius: number, key: number, seed: number): Vec2[] {
  const h = (k: number) => hash3(key, k, seed + 503);
  const waves = [2, 3, 5, 7, 11, 17].map((times, i) => ({ times, high: (0.22 / (i + 1)) * (0.4 + h(i)), at: h(i + 20) * 2 * Math.PI }));
  const long = 1 + 0.6 * h(40), turn = h(41) * Math.PI;
  const count = Math.max(24, Math.min(120, Math.round((2 * Math.PI * radius) / 0.5)));
  return Array.from({ length: count }, (_, k): Vec2 => {
    const t = (k / count) * 2 * Math.PI;
    const r = radius * waves.reduce((sum, { times, high, at }) => sum + high * Math.sin(times * t + at), 1);
    const x = r * Math.cos(t) * long, y = r * Math.sin(t);
    return [cx + x * Math.cos(turn) - y * Math.sin(turn), cy + x * Math.sin(turn) + y * Math.cos(turn)];
  });
}

/**
 * A patch on its wall and, where it falls over an upright edge, on the walls beyond: unfolded round the corner, so it goes
 * on there at the same height as if the walls were one.
 */
function roundCorners(patch: Patch, walls: ReadonlyMap<number, Wall>): Patch[] {
  const pieces = [patch];
  const seen = new Set([patch.id]);
  for (const { id, outline } of pieces) {
    const ups = outline.map(([, y]) => y);
    const [low, high] = [Math.min(...ups), Math.max(...ups)];
    for (const { other, at, side, from, to } of walls.get(id)!.corners) {
      if (seen.has(other) || from >= high || to <= low || !outline.some(([x]) => side * (x - at) > 0)) continue;
      const beyond = walls.get(other)?.corners.find((corner) => corner.other === id && corner.from < to && corner.to > from);
      if (!beyond) continue;
      seen.add(other);
      const way = -beyond.side * side;
      const unfolded = outline.map(([x, y]): Vec2 => [beyond.at + way * (x - at), y]);
      // The same way round on every wall, or two patches over each other would cancel out.
      pieces.push({ id: other, outline: way < 0 ? unfolded.reverse() : unfolded });
    }
  }
  return pieces;
}

/**
 * The patches where the plaster is gone, and what of every wall is bare for it: scattered over all the walls by their
 * area, as many as it takes for `1 - brickPlaster` of it to be bare, always at least one.
 */
function crumbled(runtime: ManifoldToplevel, keep: (section: CrossSection) => CrossSection, flats: readonly Flat[], s: SurfaceTextureSettings) {
  const areas = flats.map(({ free }) => free.area());
  const total = areas.reduce((sum, area) => sum + area, 0);
  // On a large wall small patches would run out before enough of it is bare: they are as large as PATCHES_MAX of them need,
  // each about 3.7 radius² after what falls over an edge, laid at random over each other.
  const radius = Math.max(s.brickPlasterHole / 2, Math.sqrt((-Math.log(s.brickPlaster) * total) / (3.7 * PATCHES_MAX)));
  const walls = new Map(flats.map(({ id, wall }) => [id, wall]));
  const all = Array.from({ length: PATCHES_MAX }, (_, k): Patch[] => {
    const h = (salt: number) => hash3(k, salt, s.seed + 601);
    let rest = h(0) * total, at = 0;
    while (at < flats.length - 1 && rest > areas[at]) rest -= areas[at++];
    const { min, max } = flats[at].free.isEmpty() ? { min: [0, 0], max: [0, 0] } : flats[at].free.bounds();
    return roundCorners({ id: flats[at].id, outline: patchOutline(min[0] + h(1) * (max[0] - min[0]), min[1] + h(2) * (max[1] - min[1]), radius * (0.5 + h(3)), k, s.seed) }, walls);
  });
  type Bare = ReadonlyMap<number, CrossSection | null>;
  /** The bare of `count` patches; those of `from` first ones are in `known` already, so no patch is joined twice. */
  const bareWith = (count: number, from: number, known: Bare): Bare => new Map(flats.map(({ id, free }) => {
    const outlines = all.slice(from, count).flat().filter((patch) => patch.id === id).map(({ outline }) => outline);
    const before = known.get(id) ?? null;
    if (!outlines.length) return [id, before];
    const more = keep(keep(new runtime.CrossSection(outlines, "NonZero")).intersect(free));
    return [id, before ? keep(before.add(more)) : more];
  }));
  const share = (bare: Bare) => [...bare.values()].reduce((sum, section) => sum + (section?.area() ?? 0), 0) / Math.max(total, 1e-9);
  // The smallest count that is enough: too few are bare with `lo - 1`, `under`.
  let lo = 1, hi = PATCHES_MAX, under: Bare = new Map(), enough: Bare | null = null;
  // About as many as cover the share, laid at random over each other.
  let middle = Math.max(1, Math.min(PATCHES_MAX - 1, Math.ceil((-Math.log(s.brickPlaster) * total) / (3.7 * radius * radius))));
  while (lo < hi) {
    const bare = bareWith(middle, lo - 1, under);
    if (share(bare) < 1 - s.brickPlaster) [lo, under] = [middle + 1, bare];
    else [hi, enough] = [middle, bare];
    middle = (lo + hi) >> 1;
  }
  return { list: all.slice(0, lo).flat(), bare: enough ?? bareWith(lo, lo - 1, under) };
}

/** The middles of the edges of a layer that have more or fewer than two faces, counted as the print check counts them (printCheckOpenMeshes): none when it is sound. */
function plasterFaults(layer: Float64Array): Vec3[] {
  const { ids, count } = weldFlatOnGrid(layer, 1e-4);
  // A triangle folded onto a line has no edges.
  const whole = Uint32Array.from(ids.keys()).filter((i) => {
    const at = i - (i % 3);
    return ids[at] !== ids[at + 1] && ids[at + 1] !== ids[at + 2] && ids[at + 2] !== ids[at];
  });
  const { openEdges, nonManifoldEdges } = surfaceMeshReport(whole.map((i) => ids[i]), count, false);
  if (!openEdges && !nonManifoldEdges) return [];
  const edges = new Map<string, { faces: number; middle: Vec3 }>();
  whole.forEach((a, i) => {
    const b = whole[i - (i % 3) + ((i + 1) % 3)];
    const key = ids[a] < ids[b] ? `${ids[a]}|${ids[b]}` : `${ids[b]}|${ids[a]}`;
    const known = edges.get(key);
    if (known) known.faces += 1;
    else edges.set(key, { faces: 1, middle: [0, 1, 2].map((k) => (layer[a * 3 + k] + layer[b * 3 + k]) / 2) as Vec3 });
  });
  return [...edges.values()].filter(({ faces }) => faces !== 2).map(({ middle }) => middle);
}

/** Where the layers of two walls stay apart at an edge that is no upright corner, as they are: near these points, or everywhere. */
type Apart = readonly Vec3[] | "all";

/**
 * The first plaster without an edge of more or fewer than two faces: with one of PLASTER_LAPS, else with the walls' layers
 * apart at the edges beside such a fault, else at all of them. A small notch along an edge is better than a broken one.
 * When none is sound, the first.
 */
function soundPlaster(make: (lap: number, apart: Apart) => { layer: Float64Array; faults: Vec3[] } | null) {
  let first: { layer: Float64Array; faults: Vec3[] } | null = null;
  const tries: Array<[number, () => Apart]> = [
    ...PLASTER_LAPS.map((lap): [number, () => Apart] => [lap, () => []]),
    [PLASTER_LAPS[0], () => first!.faults],
    ...PLASTER_LAPS.map((lap): [number, () => Apart] => [lap, () => "all"]),
  ];
  for (const [lap, apart] of tries) {
    const made = make(lap, apart());
    if (!made) break;
    if (!made.faults.length) return made.layer;
    first ??= made;
  }
  return first?.layer ?? null;
}

/** One outward boundary edge of a wall, ready to be extended so its plaster meets its neighbour's. */
type OutwardSide = { other: number; out: Vec2; t: Vec2; lineR: number; s0: number; s1: number; bend: number; reach: number; /** An upright corner between two walls. */ upright: boolean };

/**
 * Every outward corner and non-upright edge of `wall` shared with another laid wall, collinear triangle edges merged into
 * whole spans so their endpoints lie on the wall's true corners.
 */
function outwardSidesOf(wall: Wall, laid: ReadonlySet<number>, high: number, hair: number): OutwardSide[] {
  const groups: Array<{ other: number; out: Vec2; t: Vec2; lineR: number; bend: number; reach: number; upright: boolean; spans: Vec2[] }> = [];
  const add = (other: number, out: Vec2, a: Vec2, b: Vec2, bend: number, upright: boolean) => {
    const reach = high * bend - hair;
    if (!(reach > 1e-3)) return;
    const t: Vec2 = [out[1], -out[0]];
    const lineR = a[0] * out[0] + a[1] * out[1];
    const sa = a[0] * t[0] + a[1] * t[1];
    const sb = b[0] * t[0] + b[1] * t[1];
    const span: Vec2 = [Math.min(sa, sb), Math.max(sa, sb)];
    if (span[1] - span[0] <= 1e-4) return;
    const found = groups.find((g) => g.other === other && g.out[0] * out[0] + g.out[1] * out[1] > 1 - 1e-5 && Math.abs(g.lineR - lineR) < 1e-3);
    if (found) found.spans.push(span);
    else groups.push({ other, out, t, lineR, bend, reach, upright, spans: [span] });
  };
  for (const corner of wall.corners) {
    if (!corner.outward || !laid.has(corner.other)) continue;
    add(corner.other, [corner.side, 0], [corner.at, corner.from], [corner.at, corner.to], corner.bend, true);
  }
  for (const edge of wall.edges) {
    if (!edge.outward || !laid.has(edge.other)) continue;
    add(edge.other, edge.out, edge.a, edge.b, edge.bend, false);
  }
  const sides: OutwardSide[] = [];
  for (const group of groups) {
    group.spans.sort((p, q) => p[0] - q[0]);
    const merged: Vec2[] = [];
    for (const [s0, s1] of group.spans) {
      const prev = merged[merged.length - 1];
      if (prev && s0 <= prev[1] + 1e-3) prev[1] = Math.max(prev[1], s1);
      else merged.push([s0, s1]);
    }
    for (const [s0, s1] of merged) {
      sides.push({ other: group.other, out: group.out, t: group.t, lineR: group.lineR, s0, s1, bend: group.bend, reach: group.reach, upright: group.upright });
    }
  }
  return sides;
}

/** Ensures a 2D polygon is counter-clockwise so Manifold's NonZero union keeps it positive. */
function ccwRing(ring: Vec2[]): Vec2[] {
  let area2 = 0;
  for (let i = 0; i < ring.length; i += 1) {
    const [ax, ay] = ring[i];
    const [bx, by] = ring[(i + 1) % ring.length];
    area2 += ax * by - bx * ay;
  }
  return area2 < 0 ? [...ring].reverse() : ring;
}

/** The layer of plaster, without its patches and without the bricks, as triangles in the inside frame, and its faults (see plasterFaults); null when nothing is left. */
function plasterOver(runtime: ManifoldToplevel, flats: readonly Flat[], laid: ReadonlySet<number>, patches: { list: Patch[] }, bricks: readonly LooseBrick[], s: SurfaceTextureSettings, hair: number, apart: Apart) {
  const high = s.depth + s.brickPlasterDepth;
  const made: (CrossSection | Manifold)[] = [];
  const keep = <T extends CrossSection | Manifold>(item: T) => {
    made.push(item);
    return item;
  };
  /** An outline on a wall pulled out of it, from `from` to `to` mm off its face. */
  const pulled = (section: CrossSection, wall: Wall, from: number, to: number) => keep(keep(keep(section.extrude(to - from)).translate([0, 0, from])).transform(wallMatrix(wall)));
  try {
    const wallOf = new Map(flats.map(({ id, wall }) => [id, wall]));
    const freeOf = new Map(flats.map(({ id, free }) => [id, free]));
    const spaceOf = ([x, y]: Vec2, { u, v, n, d }: Wall, out = 0) => [0, 1, 2].map((k) => x * u[k] + y * v[k] + (d + out) * n[k]) as Vec3;
    /** Where the walls' edges end, in space, and whether the walls look away from each other there. */
    const ends = flats.flatMap(({ id, wall }) => [
      ...wall.corners.flatMap(({ at, from, to, outward }) => [from, to].map((y) => ({ id, outward, at: spaceOf([at, y], wall) }))),
      ...wall.edges.flatMap(({ a, b, outward }) => [a, b].map((point) => ({ id, outward, at: spaceOf(point, wall) }))),
    ]);
    /**
     * The other walls that meet in a tip and that a piece pulled out of `wall` there would stand through: under a pointed
     * roof also the one across, which shares no edge with it. None where the body goes in at that point.
     */
    const standsThrough = (wall: Wall, id: number, tip: Vec2, ring: readonly Vec2[]) => {
      const at = spaceOf(tip, wall);
      const here = ends.filter((end) => Math.hypot(end.at[0] - at[0], end.at[1] - at[1], end.at[2] - at[2]) < 0.06);
      if (here.some(({ outward }) => !outward)) return [];
      const points = ring.flatMap((point) => [spaceOf(point, wall, -PLASTER_EMBED), spaceOf(point, wall, high)]);
      return [...new Set(here.map((end) => end.id))].filter((other) => {
        const { n, d } = wallOf.get(other)!;
        return other !== id && points.some((point) => dot(point, n) - d > high - hair * 0.5);
      });
    };
    /** Whether the two walls' layers stay apart at the edge from `a` to `b` of `wall`. */
    const staysApart = (wall: Wall, a: Vec2, b: Vec2, bend: number) => {
      if (apart === "all") return true;
      const from = spaceOf(a, wall), to = spaceOf(b, wall);
      const along = [0, 1, 2].map((k) => to[k] - from[k]) as Vec3;
      return apart.some((point) => {
        const at = Math.max(0, Math.min(1, dot([0, 1, 2].map((k) => point[k] - from[k]) as Vec3, along) / Math.max(1e-9, dot(along, along))));
        return Math.hypot(...[0, 1, 2].map((k) => from[k] + at * along[k] - point[k])) < high * Math.hypot(1, bend) + 0.1;
      });
    };
    /** From where to where along a side the wall round the edge has plaster too: beside a top the masks keep plain the wall's layer stood over it as a rim. */
    const besideOn = (wall: Wall, side: OutwardSide): Vec2[] => {
      const other = wallOf.get(side.other), free = freeOf.get(side.other);
      if (!other || !free || free.isEmpty()) return [];
      const along = [0, 1, 2].map((k) => side.t[0] * wall.u[k] + side.t[1] * wall.v[k]) as Vec3;
      const turn = dot(wall.n, other.n);
      const away = unit([0, 1, 2].map((k) => wall.n[k] - turn * other.n[k]) as Vec3);
      const spot = (s0: number, inside: number): Vec2 => {
        const at = spaceOf([s0 * side.t[0] + side.lineR * side.out[0], s0 * side.t[1] + side.lineR * side.out[1]], wall).map((value, k) => value - inside * away[k]);
        return [dot(at, other.u), dot(at, other.v)];
      };
      const strip = ccwRing([spot(side.s0, 0.01), spot(side.s1, 0.01), spot(side.s1, -1e-5), spot(side.s0, -1e-5)]);
      return keep(keep(new runtime.CrossSection([strip], "NonZero")).intersect(free)).decompose().map(keep).map((piece): Vec2 => {
        const ends = piece.toPolygons().flat().map((point) => dot(spaceOf(point as Vec2, other), along));
        return [Math.min(...ends), Math.max(...ends)];
      });
    };
    const slabs: Manifold[] = [];
    for (const { wall, id, free: all } of flats) {
      if (all.isEmpty()) continue;
      const sides = outwardSidesOf(wall, laid, high, hair).map((side) => {
        const at = (along: number): Vec2 => [along * side.t[0] + side.lineR * side.out[0], along * side.t[1] + side.lineR * side.out[1]];
        return { ...side, apart: !side.upright && staysApart(wall, at(side.s0), at(side.s1), side.bend) };
      });
      // An outward edge the layer does not run on over retreats instead: a nearly flat one whose extension cannot clear `hair`,
      // and one where the two stay apart. Two layers that end in the very same edge left slivers there.
      const shared = wall.edges
        .filter((edge) => edge.outward && edge.other < id && laid.has(edge.other) && (high * edge.bend - hair <= 1e-3 || sides.some((side) => side.apart && side.other === edge.other && side.out[0] * edge.out[0] + side.out[1] * edge.out[1] > 1 - 1e-5)))
        .map(({ a, b, out }) => alongEdge(a, b, out, hair));
      const free = shared.length ? keep(all.subtract(keep(new runtime.CrossSection(shared, "NonZero")))) : all;
      const flatStrips: CrossSection[] = [];
      const trimmedStrips: Array<{ ring: Vec2[]; trimOthers: number[] }> = [];
      const active: Array<{ a: Vec2; b: Vec2; t: Vec2; out: Vec2; reach: number; bend: number; other: number }> = [];
      // Round every outer corner and outer edge (eaves, gable, roof ridge, box top) each wall's layer runs on until the two meet.
      for (const side of sides) {
        if (side.apart) continue;
        const pt = (along: number, off: number): Vec2 => [
          along * side.t[0] + (side.lineR + off) * side.out[0],
          along * side.t[1] + (side.lineR + off) * side.out[1],
        ];
        const quad = (s0: number, s1: number, r0: number, r1: number): Vec2[] => [pt(s0, r0), pt(s1, r0), pt(s1, r1), pt(s0, r1)];
        // As far along the edge as there is plaster beside it: a door, window or mask leaves it open.
        const beside = keep(new runtime.CrossSection([quad(side.s0, side.s1, -0.01, 1e-5)], "NonZero"));
        const across = side.upright ? null : besideOn(wall, side);
        for (const piece of keep(beside.intersect(free)).decompose().map(keep)) {
          let pMin = Infinity, pMax = -Infinity;
          for (const poly of piece.toPolygons()) {
            for (const [px, py] of poly) {
              const along = px * side.t[0] + py * side.t[1];
              if (along < pMin) pMin = along;
              if (along > pMax) pMax = along;
            }
          }
          for (const [from, to] of across ?? [[pMin, pMax]]) {
            // Within a hair the two end at the same point.
            const start = from < pMin + 0.02 ? pMin : from, end = to > pMax - 0.02 ? pMax : to;
            if (!(end - start > 1e-4)) continue;
            active.push({ a: pt(start, 0), b: pt(end, 0), t: side.t, out: side.out, reach: side.reach, bend: side.bend, other: side.other });
            const ring = quad(start, end, -1e-3, side.reach);
            if (side.bend > 1 + 1e-6 && apart !== "all") trimmedStrips.push({ ring, trimOthers: [side.other] });
            else flatStrips.push(keep(new runtime.CrossSection([ring], "NonZero")));
          }
        }
      }
      // Close convex 3-way corners where two extended edges of this wall meet (box top corner, eave/gable corner, gable apex).
      for (let i = 0; i < active.length; i += 1) {
        const e1 = active[i];
        for (let j = i + 1; j < active.length; j += 1) {
          const e2 = active[j];
          // A hair less than the strips beside it: its tip lay exactly in the notch the two other walls leave at their edge, and
          // the three met there in edges of four faces.
          const [r1, r2] = [e1.reach - hair, e2.reach - hair];
          if (!(r1 > 1e-3 && r2 > 1e-3)) continue;
          const det = e1.out[0] * e2.out[1] - e1.out[1] * e2.out[0];
          if (Math.abs(det) < 1e-3) continue;
          const ends1: Array<[Vec2, Vec2]> = [[e1.a, [-e1.t[0], -e1.t[1]]], [e1.b, e1.t]];
          const ends2: Array<[Vec2, Vec2]> = [[e2.a, [-e2.t[0], -e2.t[1]]], [e2.b, e2.t]];
          for (const [p1, dir1] of ends1) {
            for (const [p2, dir2] of ends2) {
              if (Math.hypot(p1[0] - p2[0], p1[1] - p2[1]) > 0.05) continue;
              const dx = (r1 * e2.out[1] - r2 * e1.out[1]) / det;
              const dy = (e1.out[0] * r2 - e2.out[0] * r1) / det;
              if (dx * dir1[0] + dy * dir1[1] <= 1e-4 || dx * dir2[0] + dy * dir2[1] <= 1e-4) continue;
              if (Math.hypot(dx, dy) > 10 * Math.max(r1, r2)) continue;
              const v: Vec2 = [(p1[0] + p2[0]) / 2, (p1[1] + p2[1]) / 2];
              const vIn: Vec2 = [v[0] - 1e-3 * (e1.out[0] + e2.out[0]), v[1] - 1e-3 * (e1.out[1] + e2.out[1])];
              const ring = ccwRing([
                vIn,
                [v[0] + r1 * e1.out[0], v[1] + r1 * e1.out[1]],
                [v[0] + dx, v[1] + dy],
                [v[0] + r2 * e2.out[0], v[1] + r2 * e2.out[1]],
              ]);
              const trimOthers: number[] = [];
              if (e1.bend > 1 + 1e-6) trimOthers.push(e1.other);
              if (e2.bend > 1 + 1e-6 && e2.other !== e1.other) trimOthers.push(e2.other);
              trimOthers.push(...standsThrough(wall, id, v, ring).filter((other) => !trimOthers.includes(other)));
              if (trimOthers.length) trimmedStrips.push({ ring, trimOthers });
              else flatStrips.push(keep(new runtime.CrossSection([ring], "NonZero")));
            }
          }
        }
      }
      slabs.push(pulled(flatStrips.length ? keep(runtime.CrossSection.union([free, ...flatStrips])) : free, wall, -PLASTER_EMBED, high));
      // An acute outer bend (>90°, e.g. a steep roof ridge) would poke through the neighbour's outer face at its base: trim it.
      for (const { ring, trimOthers } of trimmedStrips) {
        let extra = pulled(keep(new runtime.CrossSection([ring], "NonZero")), wall, -PLASTER_EMBED, high);
        for (const otherId of trimOthers) {
          const nb = wallOf.get(otherId);
          if (nb) extra = keep(extra.trimByPlane([-nb.n[0], -nb.n[1], -nb.n[2]], -(nb.d + high - hair * 0.5)));
        }
        slabs.push(extra);
      }
    }
    if (!slabs.length) return null;
    // A wall's patches as one outline: hundreds of them, each pulled out and joined in space, took most of the time.
    const outlines = new Map<number, Vec2[][]>();
    for (const { id, outline } of patches.list) outlines.set(id, [...(outlines.get(id) ?? []), outline]);
    const patchBack = -2 * PLASTER_EMBED - (hair - PLASTER_LAPS[0]) * 5;
    const off = [...outlines].map(([id, rings]) => pulled(keep(new runtime.CrossSection(rings, "NonZero")), wallOf.get(id)!, patchBack, high + 1));
    for (const { center, u, v, n, size: [w, h, d], outline } of bricks) {
      // Smaller all round but at its back, which lies in the wall.
      const lap = Math.min(hair, d / 4);
      const block = outline
        ? keep(keep(keep(keep(new runtime.CrossSection(outline, "EvenOdd")).offset(-lap, "Miter")).extrude(d - lap)).translate([0, 0, -d / 2]))
        : keep(keep(runtime.Manifold.cube([w - 2 * lap, h - 2 * lap, d - lap], true)).translate([0, 0, -lap / 2]));
      off.push(keep(block.transform([...u, 0, ...v, 0, ...n, 0, ...center, 1])));
    }
    const cut = keep(keep(runtime.Manifold.union(slabs)).subtract(keep(runtime.Manifold.union(off))));
    const crumbFloor = SLIVER * SLIVER * Math.min(SLIVER, Math.max(0.05, s.brickPlasterDepth));
    let first: { layer: Float64Array; faults: Vec3[] } | null = null;
    for (const join of PLASTER_JOINS) {
      const joined = keep(cut.simplify(join));
      // Crumbs left between a brick and a patch, far below what a nozzle lays, would be loose bodies of their own in a file.
      const pieces = joined.decompose().map(keep);
      const large = pieces.filter((piece) => piece.volume() >= crumbFloor);
      const { vertProperties, triVerts, numProp } = (large.length === pieces.length ? joined : keep(runtime.Manifold.compose(large))).getMesh();
      if (!triVerts.length) return first;
      const layer = Float64Array.from({ length: triVerts.length * 3 }, (_, i) => vertProperties[triVerts[Math.floor(i / 3)] * numProp + (i % 3)]);
      const faults = plasterFaults(layer);
      if (!faults.length) return { layer, faults };
      first ??= { layer, faults };
    }
    return first;
  } finally {
    made.forEach((item) => item.delete());
  }
}
