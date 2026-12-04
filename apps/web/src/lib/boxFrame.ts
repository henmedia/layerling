import * as THREE from "three";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A box as an open frame, its edges only: an opening cut right through it in all three directions. The opening is
 * given as the inner block the three cuts share - its size across (x, the box's width), along (y, its length) and up
 * (z, its height). From above the cut is x by y, from the front x by z, from the side y by z; what stays is the twelve
 * bars along the edges, each as thick as the box less the opening, halved.
 */
export type BoxFrame = { x: number; y: number; z: number };

/** An explicit opening up (boxFrameZ) follows the box's height, as the two across follow its footprint; nothing else changes. */
export function boxFrameHeightFollowerPatch(shape: WorkplaneShape, height: number): Partial<WorkplaneShape> {
  if (shape.kind !== "box" || !shape.boxFrame || !shape.boxFrameZ || !(shape.height > 0)) return {};
  return { boxFrameZ: (shape.boxFrameZ * height) / shape.height };
}

/** The bars a box gets when it is first made a frame. */
export const DEFAULT_BOX_FRAME_BAR = 2;
/** The thinnest bar the frame leaves, and the smallest opening. */
const MIN_BOX_FRAME_BAR = 0.1;
const MIN_BOX_FRAME_OPENING = 0.1;

/** Whether the box can be a frame: a plain box, not bent, sloped or tapered, whose frame the exact body builds too. */
export function shapeTakesBoxFrame(shape: WorkplaneShape) {
  return shape.kind === "box"
    && !((shape.radius ?? 0) > 0)
    && !shape.imagePlate
    && !shape.importedMesh
    && !shape.cadBrep
    && !shape.groupedShapes?.length
    && !shapeHasShapeDeform(shape)
    && !shapeHasAlongDeform(shape)
    // Too thin for an opening and two bars: the exact body could not be built.
    && Math.min(shapeWidth(shape), shapeDepth(shape), shape.height) >= MIN_BOX_FRAME_OPENING + 2 * MIN_BOX_FRAME_BAR;
}

/** The largest opening a side of `size` can have, a thin bar left on either side. */
export function maxBoxFrameOpening(size: number) {
  return Math.max(MIN_BOX_FRAME_OPENING, size - 2 * MIN_BOX_FRAME_BAR);
}

/** An opening in its range; without one of its own it leaves the default bars. */
export function normalizeBoxFrameOpening(value: number | undefined, size: number) {
  const opening = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : size - 2 * DEFAULT_BOX_FRAME_BAR;
  return Math.min(maxBoxFrameOpening(size), Math.max(MIN_BOX_FRAME_OPENING, opening));
}

/** The opening the box is built with, or null while it is a solid box. */
export function shapeBoxFrame(shape: WorkplaneShape): BoxFrame | null {
  if (!shape.boxFrame || !shapeTakesBoxFrame(shape)) return null;
  return {
    x: normalizeBoxFrameOpening(shape.boxFrameX, shapeWidth(shape)),
    y: normalizeBoxFrameOpening(shape.boxFrameY, shapeDepth(shape)),
    z: normalizeBoxFrameOpening(shape.boxFrameZ, shape.height),
  };
}

/**
 * The frame as a closed mesh round the middle, `width` along x, `height` along y (up), `depth` along z. The box is
 * split into three by three by three blocks by the opening's faces; a block stays where it lies in the middle in at
 * most one direction (a corner or a bar), and its faces are drawn where it meets a block taken out or the outside.
 */
export function createBoxFrameGeometry(width: number, height: number, depth: number, frame: BoxFrame): THREE.BufferGeometry {
  const cuts = (size: number, opening: number) => [-size / 2, -opening / 2, opening / 2, size / 2];
  const xs = cuts(width, frame.x);
  const ys = cuts(height, frame.z);
  const zs = cuts(depth, frame.y);
  const solid = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i > 2 || j > 2 || k > 2) return false;
    return (i === 1 ? 1 : 0) + (j === 1 ? 1 : 0) + (k === 1 ? 1 : 0) <= 1;
  };
  const positions: number[] = [];
  const normals: number[] = [];
  const quad = (corners: number[][], normal: number[]) => {
    for (const index of [0, 1, 2, 0, 2, 3]) {
      positions.push(...corners[index]);
      normals.push(...normal);
    }
  };
  for (let i = 0; i < 3; i += 1) {
    for (let j = 0; j < 3; j += 1) {
      for (let k = 0; k < 3; k += 1) {
        if (!solid(i, j, k)) continue;
        const [x0, x1, y0, y1, z0, z1] = [xs[i], xs[i + 1], ys[j], ys[j + 1], zs[k], zs[k + 1]];
        // Each face anticlockwise seen from outside.
        if (!solid(i + 1, j, k)) quad([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], [1, 0, 0]);
        if (!solid(i - 1, j, k)) quad([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], [-1, 0, 0]);
        if (!solid(i, j + 1, k)) quad([[x0, y1, z0], [x0, y1, z1], [x1, y1, z1], [x1, y1, z0]], [0, 1, 0]);
        if (!solid(i, j - 1, k)) quad([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0]);
        if (!solid(i, j, k + 1)) quad([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], [0, 0, 1]);
        if (!solid(i, j, k - 1)) quad([[x0, y0, z0], [x0, y1, z0], [x1, y1, z0], [x1, y0, z0]], [0, 0, -1]);
      }
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
