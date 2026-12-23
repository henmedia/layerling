import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { isNonSolidShape, shapeOverallFootprintDimensions } from "@/lib/workplaneShapes";

/*
 * Which body is in front where two faces lie flush (Discussion #2406): the smaller one, for the drawing
 * (depth bias) and for the press alike, so what one sees there is what one gets. Equal sizes keep the
 * order of the list.
 */

/**
 * Boxes must reach into each other by more than this (mm) on every axis. Two faces seen flush belong to bodies that
 * overlap; bodies that merely stand side by side or on one another need no steps of their own.
 */
const OVERLAP_TOLERANCE = 0.01;

/**
 * What decides which of two flush bodies is in front: the room a body takes, from its own measures (turning it
 * changes nothing). A ruler or reference image is drawn without a step of its own, so it counts as the front one.
 */
export function shapeBulk(shape: WorkplaneShape) {
  if (isNonSolidShape(shape)) return 0;
  const footprint = shapeOverallFootprintDimensions(shape);
  return footprint.width * shape.height * footprint.depth;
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
  const footprint = shapeOverallFootprintDimensions(shape);
  // A leaning top and a flared end reach past the footprint; a box somewhat too large only orders one body more.
  const flare = Math.max(shape.flareBottom ?? 0, shape.flareTop ?? 0, 0);
  const half = [
    footprint.width / 2 + Math.abs(shape.extrudeTopOffsetX ?? 0) + flare,
    shape.height / 2,
    footprint.depth / 2 + Math.abs(shape.extrudeTopOffsetZ ?? 0) + flare,
  ];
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

const partRankCache = new WeakMap<WorkplaneShape, { levels: number; ranks: Map<string, number> }>();

/** The steps of a bundle's parts among themselves. */
export function partDepthRanks(shape: WorkplaneShape, levels: number) {
  let known = partRankCache.get(shape);
  if (known?.levels !== levels) {
    known = { levels, ranks: flushDepthRanks(shape.groupedShapes ?? [], new Set(), levels) };
    partRankCache.set(shape, known);
  }
  return known.ranks;
}

/**
 * How many steps the parts of a group take behind the group's own, nested ones included. A plain group is counted
 * too: it is drawn by its parts until its one solid is there, or for good with a part hidden.
 */
function stepSpan(shape: WorkplaneShape, levels: number): number {
  if (!shape.groupedShapes?.length || shape.importedMesh) return 0;
  const ranks = partDepthRanks(shape, levels);
  // Hidden parts are not drawn and holes have a step of their own: neither takes one here.
  const reach = shape.groupedShapes
    .filter((part) => !part.hidden && !part.hole)
    .map((part) => (ranks.get(part.id) ?? 0) + stepSpan(part, levels));
  return Math.min(levels - 1, Math.max(0, ...reach));
}

/**
 * The depth step of every body, 0 (front) to `levels - 1`: a body lies behind every smaller one it overlaps,
 * so two flush faces get different steps (nesting deeper than the steps starts over). Bodies that overlap nothing
 * smaller stay at 0. A selected body that overlaps a smaller selected one gets `levels` added: it keeps its own step instead of the selected
 * bodies' common one, or the two would flicker into each other.
 */
export function flushDepthRanks(shapes: readonly WorkplaneShape[], selected: ReadonlySet<string>, levels: number) {
  const entries = shapes
    // Holes have a step of their own whatever their size.
    .filter((shape) => !shape.hidden && !shape.hole)
    .map((shape, index) => ({ shape, index, bulk: shapeBulk(shape), bounds: shapeBounds(shape), span: stepSpan(shape, levels), touching: [] as number[] }));

  // Sweep along the axis the bodies are spread widest over, so bodies far apart are never compared: a stack or a
  // row along one axis would otherwise pair every body with every other.
  const bySize = [...entries].sort((a, b) => a.bulk - b.bulk || a.index - b.index);
  const place = new Array<number>(entries.length);
  bySize.forEach((entry, at) => {
    place[entry.index] = at;
  });
  const crowding = [0, 1, 2].map((axis) => {
    let from = Infinity;
    let to = -Infinity;
    let filled = 0;
    for (const { bounds } of entries) {
      from = Math.min(from, bounds.min[axis]);
      to = Math.max(to, bounds.max[axis]);
      filled += bounds.max[axis] - bounds.min[axis];
    }
    return filled / Math.max(OVERLAP_TOLERANCE, to - from);
  });
  const sweep = crowding.indexOf(Math.min(...crowding));
  const [across, over] = [0, 1, 2].filter((axis) => axis !== sweep);
  const byStart = [...entries].sort((a, b) => a.bounds.min[sweep] - b.bounds.min[sweep]);
  for (let i = 0; i < byStart.length; i += 1) {
    const a = byStart[i];
    for (let j = i + 1; j < byStart.length; j += 1) {
      const b = byStart[j];
      if (b.bounds.min[sweep] >= a.bounds.max[sweep] - OVERLAP_TOLERANCE) break;
      if (
        b.bounds.min[across] >= a.bounds.max[across] - OVERLAP_TOLERANCE || a.bounds.min[across] >= b.bounds.max[across] - OVERLAP_TOLERANCE
        || b.bounds.min[over] >= a.bounds.max[over] - OVERLAP_TOLERANCE || a.bounds.min[over] >= b.bounds.max[over] - OVERLAP_TOLERANCE
      ) continue;
      // Only the larger one asks for the other's step.
      if (place[a.index] < place[b.index]) b.touching.push(a.index);
      else a.touching.push(b.index);
    }
  }

  const steps = new Array<number>(entries.length);
  const behindSelected = new Array<boolean>(entries.length);
  const ranks = new Map<string, number>();
  const taken = new Uint8Array(levels);
  for (const entry of bySize) {
    // The steps its smaller neighbours hold. A bundle's parts start over past the last step, as they are drawn.
    taken.fill(0);
    let next = 0;
    let yields = false;
    for (const other of entry.touching) {
      const step = steps[other];
      const span = entries[other].span;
      for (let held = step; held <= step + span; held += 1) taken[held % levels] = 1;
      next = Math.max(next, step + span + 1);
      if (behindSelected[other]) yields = true;
    }
    // A long chain of touching bodies starts over with a step none of its smaller neighbours holds.
    if (next >= levels) {
      next = 0;
      while (next < levels - 1 && taken[next]) next += 1;
    }
    steps[entry.index] = next;
    const isSelected = selected.has(entry.shape.id);
    behindSelected[entry.index] = isSelected;
    ranks.set(entry.shape.id, isSelected && yields ? next + levels : next);
  }
  return ranks;
}
