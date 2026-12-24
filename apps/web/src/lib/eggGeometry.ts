import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { eggCrackCorners, eggCrackOn, eggCrackSlope, eggInset, eggRoundRadius, eggRoundTop, type EggRound } from "@/lib/eggCrack";
import {
  EGG_CONE_SLOPE, EGG_RUNOUT, EGG_TIP_INSET, eggArcPoint, eggHasHalves, eggLowerHollow, eggLowerOutline, eggPlan, eggRound, eggScrewSections, eggSegments, eggThreadProfile, eggUpperOutline, eggWholeOutline,
  type EggFields, type EggOutline, type EggPlan,
} from "@/lib/eggPlan";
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
function turnRun(builder: Builder, angles: readonly number[], points: readonly Point[], first?: number[], last?: number[], inward = false) {
  const ringOf = (point: Point) => {
    if (point.x > 0) return ring(builder, angles, () => point.x, point.z);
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

function turnClosed(builder: Builder, angles: readonly number[], points: readonly Point[], inward = false) {
  // The last corner is the first again.
  const start = points[0];
  const shared = start.x > 0 ? ring(builder, angles, () => start.x, start.z) : undefined;
  turnRun(builder, angles, points, shared, shared, inward);
}

/** The lower half with the thread on its neck, in the closed egg's place. */
function screwedLower(builder: Builder, angles: readonly number[], plan: EggPlan, segments: number) {
  const joint = plan.joint!;
  const { seam } = plan;
  const major = joint.outer - joint.gap;
  const minor = major - joint.depth;
  const foot = joint.mouth - joint.gap;
  const limit = (y: number, radius: number) => Math.min(
    Math.max(radius, foot - (y - seam) * EGG_CONE_SLOPE),
    minor - EGG_TIP_INSET + (seam + joint.neck - y) * EGG_CONE_SLOPE,
  );
  const band = Math.max((foot - minor) / EGG_CONE_SLOPE, joint.tip) + joint.pitch / 2;
  const { bottomEdge, topEdge } = threadWall(builder, angles, seam, seam + joint.neck, major, minor, joint.pitch, -1, false, limit, 6, band, eggThreadProfile(joint));
  // From the bottom's middle over the outside to the thread, and from its tip through the hollow to the floor.
  const points = outlinePoints(eggScrewSections(plan, 0).lower, segments);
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
    return builder.positions.length;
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
  run.to(() => ({ x: 0, z: 0 }));
  over(run, outside, flat(0), outer);
  run.to(flatEnd);
  over(run, inside, inner, flat(shell));
  if (eggRoundRadius(inside, shell) > 1e-6) run.to(() => ({ x: 0, z: shell }));
  const lowerEnd = builder.positions.length;
  const above = new CrackRun(builder, angles);
  over(above, outside, outer, flat(eggHeight));
  over(above, inside, flat(holeRadius > 1e-9 ? eggRoundTop(inside, holeRadius) : inside.seam + inside.upperAxis), inner);
  above.to(flatEnd);
  above.close();
  return lowerEnd;
}

/** The egg in its frame: y up, the bottom at y = 0, the middle of the frame on the axis. */
export function createEggGeometry(fields: EggFields): THREE.BufferGeometry {
  const plan = eggPlan(fields);
  const segments = eggSegments(plan.radius);
  const angles = Array.from({ length: segments + 1 }, (_, index) => (index === segments ? 0 : (index / segments) * Math.PI * 2));
  const builder: Builder = { positions: [], indices: [] };
  let lowerEnd = 0;
  if (plan.crack) {
    lowerEnd = crackedEgg(builder, plan, segments);
  } else if (!plan.joint) {
    turnClosed(builder, angles, outlinePoints(eggWholeOutline(plan), segments));
  } else {
    const screwed = plan.joint.kind === "screw";
    if (screwed) screwedLower(builder, angles, plan, segments);
    else turnClosed(builder, angles, outlinePoints(eggLowerOutline(plan), segments));
    lowerEnd = builder.positions.length;
    if (screwed) screwedUpper(builder, angles, plan, segments);
    else turnClosed(builder, angles, outlinePoints(eggUpperOutline(plan), segments), true);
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
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(builder.positions, 3));
  indexed.setIndex(builder.indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(20));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
