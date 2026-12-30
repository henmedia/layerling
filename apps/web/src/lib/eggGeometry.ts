import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { eggCrackCorners, eggCrackOn, eggCrackSlope, eggInset, eggRoundRadius, eggRoundTop, type EggRound } from "@/lib/eggCrack";
import { EGG_HINGE_INSET, eggCatchShare, eggHingeInner, eggLowerKnuckle, eggTab, eggUpperKnuckle, type EggHingeSection } from "@/lib/eggHinge";
import { eggHalfTransform, eggOpenWallCutterMesh, eggOpenWallPlan, type EggOpenWallCell } from "@/lib/eggOpenWall";
import {
  EGG_CONE_SLOPE, EGG_RUNOUT, EGG_TIP_INSET, eggArcPoint, eggBrokenCeilings, eggHasHalves, eggLowerOutline, eggNeckFoot, eggPlan, eggRound, eggScrewSections, eggSides, eggThreadProfile, eggUpperOutline, eggWholeOutline, EGG_SUPPORT_FREE_SLOPE,
  type EggFields, type EggOutline, type EggPlan,
} from "@/lib/eggPlan";
import { freeManifold, loadedManifoldRuntime, noteManifoldFault, requestManifoldRuntime } from "@/lib/manifoldHandle";
import { registerSessionCacheCleanup, trimByteLru } from "@/lib/sessionCacheRelease";
import { capRing, ring, threadWall, wall, type Builder } from "@/lib/threadGeometry";

/*
 * The egg's display mesh (Discussion #3018), whole or in two halves, from the measures of eggPlan.ts: rings round the
 * axis, and for the screwed halves threadWall between two of them on the same columns, so every half is closed. A cracked
 * egg's rings rise and fall with its crack instead of lying flat, and its columns take in every tooth's corner.
 */

type Point = { x: number; z: number };

/** The outline's corners, its arcs drawn as finely as the egg is round. */
function outlinePoints(outline: EggOutline, segments: number): Point[] {
  const points: Point[] = [outline.start];
  const push = (point: Point) => {
    const last = points[points.length - 1];
    if (Math.hypot(point.x - last.x, point.z - last.z) > 1e-7) points.push(point.x < 1e-7 ? { x: 0, z: point.z } : point);
  };
  for (const piece of outline.pieces) {
    if (piece.kind === "line") { push(piece); continue; }
    const steps = Math.max(2, Math.ceil((Math.abs(piece.end - piece.start) / (2 * Math.PI)) * segments));
    for (let index = 1; index <= steps; index += 1) push(eggArcPoint(piece, piece.start + ((piece.end - piece.start) * index) / steps));
  }
  return points;
}

/** Turns an open or closed run of points round the axis; the body lies left of it going along, with `inward` right of it. Rings already there are taken over. */
function turnRun(builder: Builder, angles: readonly number[], points: readonly Point[], first?: number[], last?: number[], inward = false, radiusAt = (point: Point, _angle: number) => point.x) {
  const ringOf = (point: Point) => {
    if (point.x > 0) return ring(builder, angles, (angle) => radiusAt(point, angle), point.z);
    const pole = ring(builder, [0], () => 0, point.z)[0];
    return angles.map(() => pole);
  };
  let below = first ?? ringOf(points[0]);
  for (let index = 1; index < points.length; index += 1) {
    const next = index === points.length - 1 && last ? last : ringOf(points[index]);
    if (points[index - 1].x > 0 || points[index].x > 0) wall(builder, below, next, inward);
    below = next;
  }
}

function turnClosed(builder: Builder, angles: readonly number[], points: readonly Point[], inward = false, radiusAt?: (point: Point, angle: number) => number) {
  // The last corner is the first again.
  const start = points[0];
  const shared = start.x > 0 ? ring(builder, angles, () => start.x, start.z) : undefined;
  turnRun(builder, angles, points, shared, shared, inward, radiusAt);
}

/** The lower half with the thread on its neck, in the closed egg's place. */
function screwedLower(builder: Builder, angles: readonly number[], plan: EggPlan, segments: number) {
  const joint = plan.joint!;
  const { seam } = plan;
  const major = joint.outer - joint.gap;
  const minor = major - joint.depth;
  const { foot, lower } = eggScrewSections(plan, 0);
  const shoulder = joint.mouth - joint.gap;
  const bevel = (y: number) => (plan.supportFree ? joint.mouth - (y - seam) / EGG_SUPPORT_FREE_SLOPE : 0);
  const limit = (y: number, radius: number) => Math.min(
    Math.max(radius, shoulder - (y - seam) * EGG_CONE_SLOPE, bevel(y)),
    minor - EGG_TIP_INSET + (seam + joint.neck - y) * EGG_CONE_SLOPE,
  );
  const band = Math.max(plan.supportFree ? eggNeckFoot(joint, minor).at(-1)!.z : (foot - minor) / EGG_CONE_SLOPE, joint.tip) + joint.pitch / 2;
  const { bottomEdge, topEdge } = threadWall(builder, angles, seam, seam + joint.neck, major, minor, joint.pitch, -1, false, limit, 6, band, eggThreadProfile(joint));
  // From the bottom's middle over the outside to the thread, and from its tip through the hollow to the floor.
  const points = outlinePoints(lower, segments);
  const at = points.findIndex((point) => Math.abs(point.x - foot) < 1e-7 && Math.abs(point.z - seam) < 1e-7);
  turnRun(builder, angles, points.slice(0, at + 1), undefined, bottomEdge);
  turnRun(builder, angles, points.slice(at + 1), topEdge);
}

/** The upper half with the thread in its socket, in the closed egg's place. */
function screwedUpper(builder: Builder, angles: readonly number[], plan: EggPlan, segments: number) {
  const joint = plan.joint!;
  const { seam } = plan;
  const end = seam + joint.socket - EGG_RUNOUT;
  const minor = joint.outer - joint.depth;
  const limit = (y: number, radius: number) => Math.max(radius, joint.mouth - (y - seam) * EGG_CONE_SLOPE);
  const band = (joint.mouth - minor) / EGG_CONE_SLOPE + joint.pitch / 2;
  const { bottomEdge, topEdge } = threadWall(builder, angles, seam, end, joint.outer, minor, joint.pitch, -1, true, limit, 6, band, eggThreadProfile(joint));
  const { relief, upper } = eggScrewSections(plan, 0);
  // The ridges' ends face up into the hollow, and the run-out goes on from there.
  const from = ring(builder, angles, () => relief, end);
  capRing(builder, topEdge, from, true);
  turnRun(builder, angles, [{ x: relief, z: end }, ...outlinePoints(upper, segments).slice(1)], from, bottomEdge, true);
}

/** How finely a knuckle's round side and its bore are drawn. */
const KNUCKLE_STEP = Math.PI / 12;

/**
 * A knuckle or the tab as a closed body of its own that reaches into the shell, as the exact one does before it is joined:
 * a section across the hinge's axis, drawn along it, its inner edge following the round of the shell.
 */
function hingePiece(builder: Builder, plan: EggPlan, section: EggHingeSection, from: number, to: number, side: 1 | -1, bore: number, inner: (z: number, y: number) => number) {
  const hinge = plan.hinge!;
  const around = (angle: number, radius: number) => ({ x: hinge.x + radius * Math.cos(angle), z: hinge.axis + radius * Math.sin(angle) });
  const rim = section.points.flatMap((point, index) => {
    const arc = section.arcs.find(({ after }) => after === index);
    if (!arc) return [point];
    const steps = Math.ceil((arc.end - arc.start) / KNUCKLE_STEP);
    return [point, ...Array.from({ length: steps - 1 }, (_, step) => around(arc.start + ((arc.end - arc.start) * (step + 1)) / steps, hinge.radius))];
  }) as Array<Point & { inside?: boolean }>;
  // The shell curves up and down as well: a few more corners on the way let the inner edge follow it.
  const [last, first] = [rim[rim.length - 1], rim[0]];
  for (let step = 1; step < 4; step += 1) rim.push({ x: 0, z: last.z + ((first.z - last.z) * step) / 4, inside: true });
  // Clockwise, as a hole is.
  const steps = Math.round((2 * Math.PI) / KNUCKLE_STEP);
  const hole = bore > 0 ? Array.from({ length: steps }, (_, step) => around((-2 * Math.PI * step) / steps, bore)) : [];
  const slices = 8;
  const { positions, indices } = builder;
  const rows = Array.from({ length: slices + 1 }, (_, slice) => {
    const y = from + ((to - from) * slice) / slices;
    const start = positions.length / 3;
    for (const point of [...rim, ...hole] as typeof rim) positions.push(side * (point.inside ? inner(point.z, y) : point.x), plan.seam + point.z, -y);
    return { start, y };
  });
  // Seen from the front of the section (from y below) its corners run counter-clockwise; before the egg it is mirrored.
  const face = (a: number, b: number, c: number) => (side > 0 ? indices.push(a, b, c) : indices.push(a, c, b));
  for (let slice = 0; slice < slices; slice += 1) {
    const [near, far] = [rows[slice].start, rows[slice + 1].start];
    for (const [offset, count] of [[0, rim.length], [rim.length, hole.length]]) {
      for (let index = 0; index < count; index += 1) {
        const [a, b] = [offset + index, offset + ((index + 1) % count)];
        face(near + a, far + b, near + b);
        face(near + a, far + a, far + b);
      }
    }
  }
  const flat = (points: typeof rim, y: number) => points.map((point) => new THREE.Vector2(point.inside ? inner(point.z, y) : point.x, point.z));
  for (const { start, y } of [rows[0], rows[slices]]) {
    for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(flat(rim, y), hole.length ? [flat(hole, y)] : [])) {
      if (start === rows[0].start) face(start + a, start + b, start + c);
      else face(start + a, start + c, start + b);
    }
  }
}

/** Knuckles and tab of one half, in the closed egg's place. */
/** Knuckles and tab of one half, each a closed piece of its own. `ends` takes down where each piece's triangles end, the shell's first. */
function hingePieces(builder: Builder, plan: EggPlan, half: "lower" | "upper", ends: number[]) {
  ends.push(builder.indices.length);
  const hinge = plan.hinge!;
  const round = eggInset(eggRound(plan), EGG_HINGE_INSET);
  // Under the bevel of the lower half's ring the shell begins further in.
  const bevel = plan.supportFree && half === "lower" ? plan.joint!.mouth - EGG_HINGE_INSET : Infinity;
  const inner = (z: number, y: number) => eggHingeInner(round, z, y, bevel - z / EGG_SUPPORT_FREE_SLOPE);
  const section = half === "lower" ? eggLowerKnuckle(hinge, plan.seam) : eggUpperKnuckle(hinge);
  for (const knuckle of hinge.knuckles) if (knuckle.half === half) hingePiece(builder, plan, section, knuckle.from, knuckle.to, 1, half === "lower" ? hinge.tight : hinge.loose, inner), ends.push(builder.indices.length);
  if (half === "upper") hingePiece(builder, plan, eggTab(hinge), hinge.tab.from, hinge.tab.to, -1, 0, inner), ends.push(builder.indices.length);
}

/**
 * Builds the Manifold cutter solid for one half's Voronoi cells: packs the pairwise-disjoint convex blocks into one
 * mesh for a single fast `ofMesh` call, falling back to `union(hull(...))` if any cell is numerically degenerate.
 */
function cellCutterSolid(
  runtime: ManifoldToplevel,
  cells: readonly EggOpenWallCell[],
  transform: (p: [number, number, number]) => [number, number, number],
  made: unknown[],
) {
  const { positions, indices } = eggOpenWallCutterMesh(cells, transform);
  if (indices.length > 0) {
    const mesh = new runtime.Mesh({ numProp: 3, vertProperties: positions, triVerts: indices });
    mesh.merge();
    const fast = runtime.Manifold.ofMesh(mesh);
    made.push(fast);
    if (fast.status() === "NoError" && !fast.isEmpty()) return fast;
  }
  const blocks = cells.map((cell) => {
    const block = runtime.Manifold.hull(cell.faces.flat().map(transform));
    made.push(block);
    return block;
  }).filter((block) => block.status() === "NoError" && !block.isEmpty());
  if (blocks.length === 0) return null;
  const united = runtime.Manifold.union(blocks);
  made.push(united);
  return united.status() === "NoError" && !united.isEmpty() ? united : null;
}

/**
 * The halves of a hinged or open-wall egg built through Manifold, nine numbers per triangle: knuckles and tab joined
 * onto their halves and Voronoi cells cut right through the walls. Null until the kernel has loaded, or when it refuses
 * them: then the pieces stay closed/unjoined until the runtime arrives and triggers a redraw.
 */
function manifoldHalves(builder: Builder, plan: EggPlan, halves: readonly (readonly number[])[]): Float32Array | null {
  const runtime: ManifoldToplevel | null = loadedManifoldRuntime();
  if (!runtime) {
    try {
      requestManifoldRuntime();
    } catch {
      // Where the kernel cannot be fetched (a unit test), the pieces stay as they are.
    }
    return null;
  }
  const openWall = plan.openWall ? eggOpenWallPlan(plan) : null;
  const cellSets: readonly (readonly EggOpenWallCell[])[] = openWall?.status === "ok" ? [openWall.lower, openWall.upper] : [[], []];
  const halfNames = ["lower", "upper"] as const;
  if (!plan.hinge && cellSets[0].length === 0 && cellSets[1].length === 0) return null;
  const made: unknown[] = [];
  try {
    const vertProperties = Float32Array.from(builder.positions);
    const out: number[] = [];
    let from = 0;
    for (let halfIndex = 0; halfIndex < halves.length; halfIndex += 1) {
      const ends = halves[halfIndex];
      const pieces = ends.map((end) => {
        const mesh = new runtime.Mesh({ numProp: 3, vertProperties, triVerts: Uint32Array.from(builder.indices.slice(from, end)) });
        // The first column and the last lie on each other with corners of their own.
        mesh.merge();
        from = end;
        const solid = runtime.Manifold.ofMesh(mesh);
        made.push(solid);
        return solid;
      });
      if (pieces.some((piece) => piece.status() !== "NoError" || piece.isEmpty())) return null;
      let body = pieces.length === 1 ? pieces[0] : runtime.Manifold.union(pieces);
      if (pieces.length > 1) made.push(body);
      const cells = cellSets[halfIndex];
      if (cells && cells.length > 0) {
        const cutter = cellCutterSolid(runtime, cells, eggHalfTransform(plan, halfNames[halfIndex]), made);
        if (cutter) {
          const cut = body.subtract(cutter);
          made.push(cut);
          if (cut.status() !== "NoError" || cut.isEmpty()) return null;
          // Keep only the single main body if an extreme setting ever splits off a microscopic numerical sliver.
          const parts = cut.decompose();
          parts.forEach((part) => made.push(part));
          if (parts.length === 1) {
            body = cut;
          } else if (parts.length > 1) {
            body = parts.reduce((largest, candidate) => (candidate.volume() > largest.volume() ? candidate : largest), parts[0]);
          }
        }
      }
      const mesh = body.getMesh();
      for (const corner of mesh.triVerts) for (let axis = 0; axis < 3; axis += 1) out.push(mesh.vertProperties[corner * mesh.numProp + axis]);
    }
    return Float32Array.from(out);
  } catch (error) {
    noteManifoldFault(error);
    return null;
  } finally {
    made.forEach((value) => freeManifold(value));
  }
}

/** The most pieces a flank is drawn in. */
const MAX_FLANK_COLUMNS = 6;

/**
 * The columns of a cracked egg: evenly round, with every corner of the zigzag in place of the column nearest to it, and
 * more of them on steep flanks, which would else cut straight through the egg's curve from tip to notch.
 */
function crackAngles(plan: EggPlan, segments: number) {
  const turn = Math.PI * 2;
  const step = turn / segments;
  const crack = plan.crack!;
  const outside = eggRound(plan);
  const corners = eggCrackCorners(crack, [outside, eggInset(outside, plan.wall)]);
  const pieces = Math.min(MAX_FLANK_COLUMNS, Math.max(1, Math.ceil(crack.toothHeight / (3 * step * plan.radius))));
  const flanks = corners.flatMap(({ angle: from, flank }, index) => {
    const to = index + 1 < corners.length ? corners[index + 1].angle : corners[0].angle + turn;
    return !flank ? [from] : Array.from({ length: pieces }, (_, piece) => from + ((to - from) * piece) / pieces);
  });
  const own = flanks.map((angle) => ((angle % turn) + turn) % turn);
  const angles = [...own];
  for (let index = 0; index < segments; index += 1) {
    const angle = index * step;
    const nearest = Math.min(...own.map((corner) => Math.abs(corner - angle)), ...own.map((corner) => turn - Math.abs(corner - angle)));
    // The four sides are always there, so the mesh is as wide as the egg.
    if (nearest > (index % (segments / 4) === 0 ? 1e-9 : step * 0.4)) angles.push(angle);
  }
  angles.sort((a, b) => a - b);
  return [...angles, angles[0]];
}

/** The run of rings of a cracked egg, each of them any height at any column; the body lies left of it going along. */
class CrackRun {
  private first: number[] | null = null;
  private last: number[] | null = null;
  private at: Point[] = [];
  constructor(private builder: Builder, private angles: readonly number[]) {}

  /** The ring through these points, joined to the one before. */
  to(pointAt: (index: number) => Point) {
    const points = this.angles.map((_, index) => pointAt(index));
    const { positions } = this.builder;
    // A column that stays where it is keeps its corner, and the faces beside it narrow to nothing there.
    const same = (point: Point, index: number) => this.last !== null && Math.abs(point.x - this.at[index].x) + Math.abs(point.z - this.at[index].z) < 1e-9;
    const push = ({ x, z }: Point, angle: number) => {
      positions.push(Math.cos(angle) * x, z, Math.sin(angle) * x);
      return positions.length / 3 - 1;
    };
    let next: number[];
    if (points.every(({ x }) => x < 1e-9)) {
      const pole = push({ x: 0, z: points[0].z }, 0);
      next = points.map(() => pole);
    } else next = points.map((point, index) => (same(point, index) ? this.last![index] : push(point, this.angles[index])));
    this.at = points;
    this.join(next);
  }

  /** Back to the ring it began with. */
  close() {
    this.join(this.first!);
  }

  private join(next: number[]) {
    if (this.last) wall(this.builder, this.last, next);
    else this.first = next;
    this.last = next;
  }
}

/** The one-piece egg with its groove, or the two broken shells, in the closed egg's place. Returns where the upper one begins. */
function crackedEgg(builder: Builder, plan: EggPlan, segments: number) {
  const crack = plan.crack!;
  const angles = crackAngles(plan, segments);
  const outside = eggRound(plan);
  const inside = eggInset(outside, crack.groove ? crack.groove.depth : plan.wall);
  /** Where the crack, moved up by `lift`, meets the round at each column. */
  const line = (round: EggRound, lift: number) => angles.map((angle) => eggCrackOn(round, crack, angle, lift));
  /** Over the round from one height to another, in level rings that end where a column has arrived. */
  const over = (run: CrackRun, round: EggRound, from: readonly number[], to: readonly number[]) => {
    const angleOf = (z: number) => {
      const up = z - round.seam;
      return Math.asin(Math.min(1, Math.max(-1, up / (up > 0 ? round.upperAxis : round.lowerAxis))));
    };
    const [starts, ends] = [from.map(angleOf), to.map(angleOf)];
    const ringAt = (angleAt: (index: number) => number) => run.to((index) => {
      const angle = angleAt(index);
      return { x: Math.max(0, round.radius * Math.cos(angle)), z: round.seam + (angle > 0 ? round.upperAxis : round.lowerAxis) * Math.sin(angle) };
    });
    const up = ends[0] > starts[0];
    const [first, last] = up ? [Math.min(...starts), Math.max(...ends)] : [Math.max(...starts), Math.min(...ends)];
    // The widest circle, at angle 0, is always one of the rings.
    const stops = first * last < 0 ? [first, 0, last] : [first, last];
    const levels = stops.slice(1).flatMap((stop, index) => {
      const rows = Math.max(1, Math.ceil((Math.abs(stop - stops[index]) / (Math.PI * 2)) * segments));
      return Array.from({ length: rows }, (_, row) => stops[index] + ((stop - stops[index]) * (row + 1)) / rows);
    });
    ringAt((index) => starts[index]);
    for (const level of levels.slice(0, -1)) {
      ringAt((index) => (up ? Math.min(ends[index], Math.max(starts[index], level)) : Math.max(ends[index], Math.min(starts[index], level))));
    }
    ringAt((index) => ends[index]);
  };
  const flat = (z: number) => angles.map(() => z);
  const { eggHeight, holeRadius } = plan;
  const run = new CrackRun(builder, angles);
  if (crack.groove) {
    const { lift } = crack.groove;
    // Up the outside, in and out through the groove, and back down the string hole.
    if (holeRadius > 1e-9) run.to(() => ({ x: holeRadius, z: 0 }));
    else run.to(() => ({ x: 0, z: 0 }));
    over(run, outside, flat(0), line(outside, -lift));
    over(run, inside, line(inside, -lift), line(inside, lift));
    over(run, outside, line(outside, lift), flat(eggHeight));
    if (holeRadius > 1e-9) run.close();
    return { lowerEnd: builder.positions.length, lowerIndicesEnd: builder.indices.length };
  }
  const { wall: shell } = plan;
  const [outer, inner] = [line(outside, 0), line(inside, 0)];
  /** The rim's point at each column where a level flat ends and the flank begins, so that every face of the rim is flat. */
  const flatEnd = (index: number): Point => {
    const z = outer[index];
    const level = z === crack.top || z === crack.bottom;
    if (!level) return { x: eggRoundRadius(outside, z), z };
    if (inner[index] === z) return { x: eggRoundRadius(inside, z), z };
    const [near, far] = [eggRoundRadius(inside, inner[index]), eggRoundRadius(outside, z)];
    return { x: Math.min(far, Math.max(near, (z - crack.middle) / eggCrackSlope(crack, angles[index]))), z };
  };
  const ceilings = eggBrokenCeilings(plan);
  run.to(() => ({ x: 0, z: 0 }));
  over(run, outside, flat(0), outer);
  run.to(flatEnd);
  if (ceilings.lower) {
    over(run, inside, inner, flat(ceilings.lower.z));
    run.to(() => ({ x: 0, z: shell }));
  } else {
    over(run, inside, inner, flat(shell));
    if (eggRoundRadius(inside, shell) > 1e-6) run.to(() => ({ x: 0, z: shell }));
  }
  const lowerEnd = builder.positions.length;
  const lowerIndicesEnd = builder.indices.length;
  const above = new CrackRun(builder, angles);
  over(above, outside, outer, flat(eggHeight));
  const innerTop = holeRadius > 1e-9 ? eggRoundTop(inside, holeRadius) : inside.seam + inside.upperAxis;
  if (ceilings.upper) {
    above.to(() => ({ x: holeRadius > 1e-9 ? holeRadius : 0, z: innerTop }));
    over(above, inside, flat(ceilings.upper.z), inner);
  } else {
    over(above, inside, flat(innerTop), inner);
  }
  above.to(flatEnd);
  above.close();
  return { lowerEnd, lowerIndicesEnd };
}

const EGG_MANIFOLD_CACHE_SIZE = 64;
const EGG_MANIFOLD_CACHE_BYTES = 64 * 1024 * 1024;
const eggManifoldCache = new Map<string, Float32Array>();

export function clearEggManifoldCache() {
  eggManifoldCache.clear();
}
registerSessionCacheCleanup(clearEggManifoldCache);

/**
 * Raw unshaded mesh of the egg in its local frame (y up, bottom at y = 0).
 * Shared by `createEggGeometry` (viewport, with creased normals) and `editorMeshCore` (export/bounds, without normals).
 */
export function eggRawMesh(fields: EggFields): { positions: Float32Array | number[]; indices: number[] | null } {
  const plan = eggPlan(fields);
  const segments = eggSides(fields);
  const needsManifold = Boolean(plan.hinge || plan.openWall);
  const cacheKey = needsManifold && loadedManifoldRuntime() ? JSON.stringify([plan, segments]) : null;
  if (cacheKey) {
    const hit = eggManifoldCache.get(cacheKey);
    if (hit) {
      eggManifoldCache.delete(cacheKey);
      eggManifoldCache.set(cacheKey, hit);
      return { positions: hit, indices: null };
    }
  }
  const angles = Array.from({ length: segments + 1 }, (_, index) => (index === segments ? 0 : (index / segments) * Math.PI * 2));
  const builder: Builder = { positions: [], indices: [] };
  let lowerEnd = 0;
  const lowerPieces: number[] = [], upperPieces: number[] = [];
  if (plan.crack) {
    const split = crackedEgg(builder, plan, segments);
    lowerEnd = split.lowerEnd;
    if (eggHasHalves(fields)) {
      lowerPieces.push(split.lowerIndicesEnd);
      upperPieces.push(builder.indices.length);
    }
  } else if (!plan.joint) {
    turnClosed(builder, angles, outlinePoints(eggWholeOutline(plan), segments));
  } else {
    const screwed = plan.joint.kind === "screw";
    if (screwed) screwedLower(builder, angles, plan, segments);
    else if (plan.hinge) {
      // The bead stands out at the front only: elsewhere its crest lies in the neck's wall.
      const { gap, outer, bead } = plan.joint;
      const crest = outer - gap + bead!.size;
      const [low, high] = [plan.seam + bead!.at - bead!.half, plan.seam + bead!.at + bead!.half];
      turnClosed(builder, angles, outlinePoints(eggLowerOutline(plan), segments), false, (point, angle) => (
        Math.abs(point.x - crest) < 1e-7 && point.z > low && point.z < high ? point.x - bead!.size * (1 - eggCatchShare(angle)) : point.x
      ));
      hingePieces(builder, plan, "lower", lowerPieces);
    } else turnClosed(builder, angles, outlinePoints(eggLowerOutline(plan), segments));
    if (!plan.hinge) lowerPieces.push(builder.indices.length);
    lowerEnd = builder.positions.length;
    if (screwed) screwedUpper(builder, angles, plan, segments);
    else turnClosed(builder, angles, outlinePoints(eggUpperOutline(plan), segments), true);
    if (plan.hinge) hingePieces(builder, plan, "upper", upperPieces);
    else upperPieces.push(builder.indices.length);
  }
  if (eggHasHalves(fields)) {
    // The lower half is turned over, half a turn about x, and both stand side by side.
    for (let index = 0; index < builder.positions.length; index += 3) {
      if (index < lowerEnd) {
        builder.positions[index] += plan.lowerX;
        builder.positions[index + 1] = plan.lowerFoot - builder.positions[index + 1];
        builder.positions[index + 2] = -builder.positions[index + 2];
      } else {
        builder.positions[index] += plan.upperX;
        builder.positions[index + 1] -= plan.upperFoot;
      }
    }
  }
  const joined = needsManifold ? manifoldHalves(builder, plan, [lowerPieces, upperPieces]) : null;
  if (joined && cacheKey) {
    eggManifoldCache.set(cacheKey, joined);
    trimByteLru(eggManifoldCache, EGG_MANIFOLD_CACHE_SIZE, EGG_MANIFOLD_CACHE_BYTES, (entry) => entry.byteLength);
  }
  return joined ? { positions: joined, indices: null } : { positions: builder.positions, indices: builder.indices };
}

/** The egg in its frame: y up, the bottom at y = 0, the middle of the frame on the axis. */
export function createEggGeometry(fields: EggFields): THREE.BufferGeometry {
  const raw = eggRawMesh(fields);
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(raw.positions, 3));
  if (raw.indices) indexed.setIndex(raw.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(20));
  if (geometry !== indexed) indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
