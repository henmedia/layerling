import * as THREE from "three";
import type { WorkplaneShape } from "@/types/layerling";
import { shapeDepth, shapeOverallFootprintDimensions, shapeWidth } from "@/lib/workplaneShapes";

type Bounds = { min: [number, number, number]; max: [number, number, number] };

const OVERLAP_REACH = 1e-4;

function rotatedBounds(shape: WorkplaneShape): Bounds {
  const turn = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(
    THREE.MathUtils.degToRad(shape.rotationX ?? 0),
    THREE.MathUtils.degToRad(shape.rotation),
    THREE.MathUtils.degToRad(shape.rotationZ ?? 0),
  )).elements;
  const footprint = shapeOverallFootprintDimensions(shape);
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
  return bounds;
}

function boundsOverlap(a: Bounds, b: Bounds) {
  return (
    Math.min(a.max[0], b.max[0]) - Math.max(a.min[0], b.min[0]) > OVERLAP_REACH &&
    Math.min(a.max[1], b.max[1]) - Math.max(a.min[1], b.min[1]) > OVERLAP_REACH &&
    Math.min(a.max[2], b.max[2]) - Math.max(a.min[2], b.min[2]) > OVERLAP_REACH
  );
}

function boundsVolume(bounds: Bounds) {
  return (bounds.max[0] - bounds.min[0]) * (bounds.max[1] - bounds.min[1]) * (bounds.max[2] - bounds.min[2]);
}

/**
 * Picks which body of a Cut out selection gets the cavities by default (#3098).
 * With two bodies the smaller one stays as the part and the larger gets the cavity, as before.
 * With three or more, the body whose bounding box overlaps the most of the others wins (a log lying
 * across two others, a plate with bolts through it); on a tie, the one with the larger bounding volume.
 */
export function defaultCutOutHost(shapes: readonly WorkplaneShape[]): WorkplaneShape | undefined {
  if (shapes.length === 0) return undefined;
  if (shapes.length === 1) return shapes[0];
  if (shapes.length === 2) {
    const volume = (shape: WorkplaneShape) => shapeWidth(shape) * shapeDepth(shape) * shape.height;
    return volume(shapes[0]) <= volume(shapes[1]) ? shapes[1] : shapes[0];
  }
  const boxes = shapes.map(rotatedBounds);
  const volumes = boxes.map(boundsVolume);
  let bestIndex = 0;
  let bestOverlaps = -1;
  let bestVolume = -1;
  for (let i = 0; i < shapes.length; i += 1) {
    let overlaps = 0;
    for (let j = 0; j < shapes.length; j += 1) {
      if (i !== j && boundsOverlap(boxes[i], boxes[j])) overlaps += 1;
    }
    if (overlaps > bestOverlaps || (overlaps === bestOverlaps && volumes[i] > bestVolume)) {
      bestIndex = i;
      bestOverlaps = overlaps;
      bestVolume = volumes[i];
    }
  }
  return shapes[bestIndex];
}
