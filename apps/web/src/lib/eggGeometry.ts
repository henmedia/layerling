import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import {
  EGG_CONE_SLOPE, EGG_RUNOUT, EGG_TIP_INSET, eggArcPoint, eggLowerHollow, eggLowerOutline, eggPlan, eggScrewSections, eggSegments, eggThreadProfile, eggUpperOutline, eggWholeOutline,
  type EggFields, type EggOutline, type EggPlan,
} from "@/lib/eggPlan";
import { capRing, ring, threadWall, wall, type Builder } from "@/lib/threadGeometry";

/*
 * The egg's display mesh (Discussion #3018), whole or in two halves, from the measures of eggPlan.ts: rings round the
 * axis, and for the screwed halves threadWall between two of them on the same columns, so every half is closed.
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

/** The egg in its frame: y up, the bottom at y = 0, the middle of the frame on the axis. */
export function createEggGeometry(fields: EggFields): THREE.BufferGeometry {
  const plan = eggPlan(fields);
  const segments = eggSegments(plan.radius);
  const angles = Array.from({ length: segments + 1 }, (_, index) => (index === segments ? 0 : (index / segments) * Math.PI * 2));
  const builder: Builder = { positions: [], indices: [] };
  if (!plan.joint) {
    turnClosed(builder, angles, outlinePoints(eggWholeOutline(plan), segments));
  } else {
    const screwed = plan.joint.kind === "screw";
    if (screwed) screwedLower(builder, angles, plan, segments);
    else turnClosed(builder, angles, outlinePoints(eggLowerOutline(plan), segments));
    const lowerEnd = builder.positions.length;
    if (screwed) screwedUpper(builder, angles, plan, segments);
    else turnClosed(builder, angles, outlinePoints(eggUpperOutline(plan), segments), true);
    // The lower half is turned over, half a turn about x, and both stand side by side.
    const stand = plan.seam + plan.joint.neck;
    for (let index = 0; index < builder.positions.length; index += 3) {
      if (index < lowerEnd) {
        builder.positions[index] += plan.lowerX;
        builder.positions[index + 1] = stand - builder.positions[index + 1];
        builder.positions[index + 2] = -builder.positions[index + 2];
      } else {
        builder.positions[index] += plan.upperX;
        builder.positions[index + 1] -= plan.seam;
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
