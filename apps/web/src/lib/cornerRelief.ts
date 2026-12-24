import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import { shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";
import { MIN_CORNER_RELIEF, MAX_CORNER_RELIEF } from "@/lib/shapeSettingLimits";

export { MIN_CORNER_RELIEF, MAX_CORNER_RELIEF } from "@/lib/shapeSettingLimits";

/*
 * Corner relief (Discussion #2296): a printer cannot draw the sharp inside corner of a rectangular hole. The nozzle
 * is round, so every corner of the hole comes out rounded by about its radius, and a square peg, a plug or an insert
 * with sharp corners does not go in. A small round hole on each corner clears it: the hole is the rectangle with a
 * circle on each of its four corners, centred on the corner, so the corner of the part that goes in has room all
 * round.
 *
 * Only a box set as a hole takes it, like the drill point (drillPoint.ts) only a hole takes. A solid box keeps the
 * setting and its sharp corners, and gets the relief back when it is made a hole again. The diameter belongs to the
 * nozzle, not to the box: resizing never changes it. A box with an old rounded radius, an image plate, a taper, a
 * twist, a slope or a narrowing builds without it, and so does a box that is its mesh already.
 */

/** A 0.4 mm nozzle draws a corner of about 0.2 mm radius; a 0.5 mm circle clears it with a little to spare. */
export const DEFAULT_CORNER_RELIEF = 0.5;
/** The circles stay apart: each may take at most this share of the shorter side across. */
const CORNER_RELIEF_SIDE_SHARE = 0.45;

/** The diameter as it is kept, or undefined for none: missing, 0 or less, or no number. */
export function normalizeCornerRelief(value: number | undefined): number | undefined {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.min(MAX_CORNER_RELIEF, Math.max(MIN_CORNER_RELIEF, value));
}

/** Whether the shape can have corner relief as it stands - and so whether the panel offers it. */
export function shapeTakesCornerRelief(shape: WorkplaneShape) {
  return shape.kind === "box"
    && !shape.boxFrame
    && Boolean(shape.hole)
    && !((shape.radius ?? 0) > 0)
    && !shape.imagePlate
    && !shape.importedMesh
    && !shape.groupedShapes?.length
    && !shape.cadBrep
    && !shapeHasShapeDeform(shape);
}

/** The diameter of the circles the shape is built with, 0 while it has none; never so large that two circles meet. */
export function shapeCornerReliefDiameter(shape: WorkplaneShape) {
  if (!shapeTakesCornerRelief(shape)) return 0;
  const diameter = normalizeCornerRelief(shape.cornerRelief);
  if (diameter === undefined) return 0;
  return Math.min(diameter, Math.min(shapeWidth(shape), shapeDepth(shape)) * CORNER_RELIEF_SIDE_SHARE * 2);
}

/**
 * A Box the corner dot and the edge dot are drawn on (viewportTransformOverlays.ts), and whose panel has their two
 * radii: the first one set turns it into a Rounded box. A hole with corner relief keeps its corners as they are.
 */
export function boxTakesFirstRounding(shape: WorkplaneShape) {
  return shape.kind === "box" && !shape.imagePlate && !((shape.radius ?? 0) > 0) && shapeCornerReliefDiameter(shape) === 0;
}

export type CornerReliefArc = { cx: number; cz: number; r: number; start: number; end: number };

/**
 * The outline in the shape's plan (x across the width, z across the depth, centred on 0), counter-clockwise like
 * the rounded box's (cadProfileExtrusion roundedRectLoop): along each side to where the corner's circle crosses it,
 * then three quarters round the circle outside the rectangle to the next side.
 */
export function cornerReliefArcs(width: number, depth: number, diameter: number): CornerReliefArc[] {
  const hw = width / 2;
  const hd = depth / 2;
  const r = diameter / 2;
  // Back right, front right, front left, back left; each arc starts where the side before it meets the circle.
  return ([[1, -1, Math.PI], [1, 1, Math.PI * 1.5], [-1, 1, 0], [-1, -1, Math.PI / 2]] as const).map(([sx, sz, start]) => ({
    cx: sx * hw,
    cz: sz * hd,
    r,
    start,
    end: start + Math.PI * 1.5,
  }));
}

/** How many straight pieces the display draws each three-quarter circle with: 11.25 degrees each. */
export const CORNER_RELIEF_ARC_STEPS = 24;

/** The outline as points, each circle drawn with `steps` pieces over its three quarters. */
export function cornerReliefOutline(width: number, depth: number, diameter: number, steps = CORNER_RELIEF_ARC_STEPS) {
  const points: Array<{ x: number; z: number }> = [];
  cornerReliefArcs(width, depth, diameter).forEach((arc) => {
    for (let step = 0; step <= steps; step += 1) {
      const angle = arc.start + ((arc.end - arc.start) * step) / steps;
      points.push({ x: arc.cx + arc.r * Math.cos(angle), z: arc.cz + arc.r * Math.sin(angle) });
    }
  });
  return points;
}

/** The display mesh: the outline pushed up, centred on its height like the rounded box geometry. */
export function createCornerReliefBoxGeometry(width: number, height: number, depth: number, diameter: number): THREE.BufferGeometry {
  const contour = cornerReliefOutline(Math.max(0.01, width), Math.max(0.01, depth), diameter);
  const count = contour.length;
  const half = Math.max(0.01, height) / 2;
  const positions: number[] = [];
  const indices: number[] = [];
  contour.forEach((point) => positions.push(point.x, -half, point.z));
  contour.forEach((point) => positions.push(point.x, half, point.z));
  const flat = contour.map((point) => new THREE.Vector2(point.x, point.z));
  const clockwise = THREE.ShapeUtils.isClockWise(flat);
  THREE.ShapeUtils.triangulateShape(flat, []).forEach(([a, b, c]) => {
    if (clockwise) {
      indices.push(count + a, count + b, count + c);
      indices.push(a, c, b);
    } else {
      indices.push(count + a, count + c, count + b);
      indices.push(a, b, c);
    }
  });
  for (let index = 0; index < count; index += 1) {
    const next = (index + 1) % count;
    if (clockwise) {
      indices.push(index, next, count + next);
      indices.push(index, count + next, count + index);
    } else {
      indices.push(index, count + next, next);
      indices.push(index, count + index, count + next);
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
