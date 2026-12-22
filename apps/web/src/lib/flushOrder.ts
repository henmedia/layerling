import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { shapeDepth, shapeWidth } from "@/lib/workplaneShapes";

/*
 * Which body is in front where two faces lie flush (Discussion #2406): the smaller one, for the drawing
 * (depth bias) and for the press alike, so what one sees there is what one gets. Equal sizes keep the
 * order of the list.
 */

/** Boxes this far apart (mm) still count as touching. */
const TOUCH_TOLERANCE = 0.01;

/** How much room a body takes, from its own measures; turning it changes nothing. */
export function shapeBulk(shape: WorkplaneShape) {
  return shapeWidth(shape) * shape.height * shapeDepth(shape);
}

type Bounds = { min: [number, number, number]; max: [number, number, number] };

const boundsCache = new WeakMap<WorkplaneShape, Bounds>();

/** The box round a turned body along the world's axes. A body is never changed in place, so it is kept. */
function shapeBounds(shape: WorkplaneShape): Bounds {
  const known = boundsCache.get(shape);
  if (known) return known;
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
  )).elements;
  const half = [shapeWidth(shape) / 2, shape.height / 2, shapeDepth(shape) / 2];
  const centre = [shape.x, (shape.elevation ?? 0) + shape.height / 2, shape.z];
  const bounds: Bounds = { min: [0, 0, 0], max: [0, 0, 0] };
  for (let axis = 0; axis < 3; axis += 1) {
    const reach = Math.abs(turn[axis]) * half[0] + Math.abs(turn[axis + 4]) * half[1] + Math.abs(turn[axis + 8]) * half[2];
    bounds.min[axis] = centre[axis] - reach;
    bounds.max[axis] = centre[axis] + reach;
  }
  boundsCache.set(shape, bounds);
  return bounds;
}

/**
 * The depth step of every body, 0 (front) to `levels - 1`: a body lies behind every smaller one it touches,
 * so two flush faces never get the same step. Bodies that touch nothing smaller stay at 0. A selected body
 * that touches a smaller selected one gets `levels` added: it keeps its own step instead of the selected
 * bodies' common one, or the two would flicker into each other.
 */
export function flushDepthRanks(shapes: readonly WorkplaneShape[], selected: ReadonlySet<string>, levels: number) {
  const entries = shapes
    // Holes have a step of their own whatever their size.
    .filter((shape) => !shape.hidden && !shape.hole)
    .map((shape, index) => ({ shape, index, bulk: shapeBulk(shape), bounds: shapeBounds(shape), touching: [] as number[] }));

  // Sweep along x, so bodies far apart are never compared.
  const byStart = [...entries].sort((a, b) => a.bounds.min[0] - b.bounds.min[0]);
  for (let i = 0; i < byStart.length; i += 1) {
    const a = byStart[i];
    for (let j = i + 1; j < byStart.length; j += 1) {
      const b = byStart[j];
      if (b.bounds.min[0] > a.bounds.max[0] + TOUCH_TOLERANCE) break;
      if (
        b.bounds.min[1] > a.bounds.max[1] + TOUCH_TOLERANCE || a.bounds.min[1] > b.bounds.max[1] + TOUCH_TOLERANCE
        || b.bounds.min[2] > a.bounds.max[2] + TOUCH_TOLERANCE || a.bounds.min[2] > b.bounds.max[2] + TOUCH_TOLERANCE
      ) continue;
      a.touching.push(b.index);
      b.touching.push(a.index);
    }
  }

  const steps = new Array<number | undefined>(entries.length);
  const behindSelected = new Array<boolean>(entries.length);
  const ranks = new Map<string, number>();
  for (const entry of [...entries].sort((a, b) => a.bulk - b.bulk || a.index - b.index)) {
    const taken = new Set<number>();
    let next = 0;
    let yields = false;
    for (const other of entry.touching) {
      const step = steps[other];
      if (step === undefined) continue;
      taken.add(step);
      next = Math.max(next, step + 1);
      if (behindSelected[other]) yields = true;
    }
    // A long chain of touching bodies starts over with a step none of its smaller neighbours holds.
    if (next >= levels) {
      next = 0;
      while (next < levels - 1 && taken.has(next)) next += 1;
    }
    steps[entry.index] = next;
    const isSelected = selected.has(entry.shape.id);
    behindSelected[entry.index] = isSelected;
    ranks.set(entry.shape.id, isSelected && yields ? next + levels : next);
  }
  return ranks;
}
