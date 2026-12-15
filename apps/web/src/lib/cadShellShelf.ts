import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShellSide } from "@/types/layerling";
import { block, moved, rimFaces, tracking } from "@/lib/cadLid";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { SIDE_AXES } from "@/lib/cadShell";
import { DEFAULT_SHELL_SHELF_HEIGHT, DEFAULT_SHELL_SHELF_WIDTH, SHELL_SHELF_MAX_HEIGHT, SHELL_SHELF_MAX_WIDTH, SHELL_SHELF_MIN_HEIGHT, SHELL_SHELF_MIN_WIDTH, SHELL_SHELF_RIB, SHELL_SHELF_RIM_GAP, SHELL_SHELF_SLOPE_FRONT, clampShellShelfHeight, clampShellShelfWidth, shellShelfDrop } from "@/lib/shellShelfLimits";
import { SHELF_FAILED_MESSAGE, SHELF_HEIGHT_MESSAGE, SHELF_NEEDS_TOP_MESSAGE, SHELF_NOT_STRAIGHT_MESSAGE } from "@/lib/shellShelfMessages";

export { DEFAULT_SHELL_SHELF_HEIGHT, DEFAULT_SHELL_SHELF_WIDTH, SHELL_SHELF_MAX_HEIGHT, SHELL_SHELF_MAX_WIDTH, SHELL_SHELF_MIN_HEIGHT, SHELL_SHELF_MIN_WIDTH, SHELL_SHELF_RIB, SHELL_SHELF_RIM_GAP, SHELL_SHELF_SLOPE_FRONT, clampShellShelfHeight, clampShellShelfWidth, shellShelfDrop };
export { SHELF_FAILED_MESSAGE, SHELF_HEIGHT_MESSAGE, SHELF_NEEDS_TOP_MESSAGE, SHELF_NOT_STRAIGHT_MESSAGE };

/*
 * A shelf ledge for a hollowed box with its top open: a ring all round the inside of the wall, `SHELL_SHELF_RIB` thick
 * and `width` wide, whose top lies `height` above the inside of the floor, for a plate to rest on. It is cut from the
 * outline of the cavity at that height, so it follows rounded corners and round boxes, and it reaches a little into the
 * wall so it is one with it. With `slope` (#1981) its underside falls at 45 degrees from a short straight front edge
 * down to the wall, so it prints without supports; that too is built from the outline, since a chamfer on the finished
 * ledge fails once it is as wide as the ledge. Everything here is in the scene's frame, y up.
 */

/** The area the cavities of the slice at `level` have together, in mm²; null where there is none. */
function cavityArea(cad: OcctKernel, solid: ShapeHandle, level: number) {
  const faces = rimFaces(cad, solid, level);
  if (!faces) return null;
  const area = faces.reduce((sum, { openings }) => sum + openings.reduce((inner, opening) => inner + cad.getSurfaceArea(cad.makeFace(opening)), 0), 0);
  return area > 0 ? area : null;
}

/**
 * The ledge whose top lies at `top` and which reaches down to `low`, as one ring for each cavity `body` has at that
 * height, not yet joined to anything. `body` must be closed all round there, so the cavity has an outline.
 */
function ledgeRings(cad: OcctKernel, made: ShapeHandle[], body: ShapeHandle, ledge: number, top: number, low: number, wall: number, slope: boolean) {
  const drop = top - low;
  const level = (top + low) / 2;
  const faces = rimFaces(cad, body, level);
  if (!faces || faces.length === 0 || faces.every(({ openings }) => openings.length === 0)) throw new Error(SHELF_NEEDS_TOP_MESSAGE);
  // The ledge is straight up and down: the cavity must be as wide at its top as at its bottom.
  const above = cavityArea(cad, body, top - 0.1);
  const below = cavityArea(cad, body, low + 0.1);
  if (above === null || below === null || Math.abs(above - below) > 0.01 * above) throw new Error(SHELF_NOT_STRAIGHT_MESSAGE);
  // Into the wall by a little, so the ledge is one with it; never through a thin wall.
  const reach = Math.min(0.4, wall / 2);
  const rings: ShapeHandle[] = [];
  for (const { openings } of faces) {
    for (const opening of openings) {
      const into = moved(cad, opening, reach);
      const free = moved(cad, opening, -ledge);
      if (!into || !free) throw new Error(SHELF_FAILED_MESSAGE);
      if (!slope) {
        rings.push(cad.cut(block(cad, into, level, low, top), block(cad, free, level, low - 1, top + 1)));
        continue;
      }
      // What stays free: straight down past the front edge, then widening at 45 degrees. The widening runs on past
      // the wall's face, into the wall as far as the ledge reaches, so no hair-thin ring is left where they meet.
      const front = top - (drop - ledge);
      const widening = cad.draftPrism(cad.translate(free, 0, front - level, 0), 0, -(ledge + reach + 0.5), 0, -45);
      made.push(widening);
      const room = cad.fuseAll([block(cad, free, level, front - 0.01, top + 1), widening]);
      rings.push(cad.cut(block(cad, into, level, low - reach, top), room));
    }
  }
  return rings;
}

/** `solid` with the `rings` joined on, as one body that grew; the caller owns it. */
function withLedges(cad: OcctKernel, solid: ShapeHandle, rings: ShapeHandle[]) {
  const body = cad.simplify(cad.fuseAll([solid, ...rings]));
  const solids = cad.isSolid(body) ? [body] : cad.getSubShapes(body, "solid");
  if (solids.length !== 1 || !cad.isValid(solids[0]) || cad.getVolume(solids[0]) <= cad.getVolume(solid)) throw new Error(SHELF_FAILED_MESSAGE);
  return solids[0];
}

/** Lets go of everything in `made` but `keep`. */
function releaseMade(kernel: OcctKernel, made: ShapeHandle[], keep: ShapeHandle | null) {
  made.forEach((handle) => {
    if (handle === keep) return;
    try {
      kernel.release(handle);
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  });
}

/**
 * The hollowed `solid` with the ledge round the inside of its wall. `wall` is the wall thickness it was hollowed with,
 * `floor` the floor's (#2466), the height measured from the inside of it.
 * With `slope` the underside falls at 45 degrees to the wall instead of lying flat.
 * Throws an error with one of the messages above where it cannot be done; the caller shows it.
 */
export function shellShelfSolid(kernel: OcctKernel, solid: ShapeHandle, width: number, height: number, wall: number, slope = false, floor = wall): ShapeHandle {
  const made: ShapeHandle[] = [];
  const cad = tracking(kernel, made);
  let result: ShapeHandle | null = null;
  try {
    const ledge = clampShellShelfWidth(width);
    const box = cad.getBoundingBox(solid);
    const top = clampShellShelfHeight(height) + box.ymin + floor;
    const low = top - shellShelfDrop(ledge, slope);
    if (top > box.ymax - SHELL_SHELF_RIM_GAP || low < box.ymin + floor) throw new Error(SHELF_HEIGHT_MESSAGE);
    const rim = rimFaces(cad, solid, box.ymax - 0.3);
    if (!rim || rim.length === 0 || rim.every(({ openings }) => openings.length === 0)) throw new Error(SHELF_NEEDS_TOP_MESSAGE);
    result = withLedges(cad, solid, ledgeRings(cad, made, solid, ledge, top, low, wall, slope));
    return result;
  } finally {
    releaseMade(kernel, made, result);
  }
}

/**
 * The hollowed `solid` with a ledge at each of `levels` (Discussion #2065), from the lowest up, each built as above.
 * Throws as `shellShelfSolid` does, for the first ledge that cannot be made.
 */
export function shellShelvesSolid(kernel: OcctKernel, solid: ShapeHandle, levels: { width: number; height: number }[], wall: number, slope = false, floor = wall): ShapeHandle {
  let body = solid;
  for (const level of levels) {
    let next: ShapeHandle;
    try {
      next = shellShelfSolid(kernel, body, level.width, level.height, wall, slope, floor);
    } finally {
      // The bodies made on the way are this function's own; the one it was given stays the caller's.
      if (body !== solid) kernel.release(body);
    }
    body = next;
  }
  return body;
}

/** A face counts as lying in the plane of an open side when it is this close to it, in mm. */
const SIDE_FLAT = 1e-4;

/**
 * The hollowed `solid` with a ledge at each of `levels` where it is open at the `sides` instead of the top
 * (Discussion #2188): a bookcase, whose plates slide in level from the front. The ledges run along the walls that are
 * left and end flush with each open side, and all keep their width.
 *
 * An open side leaves the cavity no outline to cut the ledge from. So the walls are run on past each open side and
 * closed there, on a copy that is only measured: its cavity has an outline again, the ledge is cut from it as for a box
 * open at the top, and what lies beyond the open sides is cut off. The part of the ring along the closed end lies out
 * there in full, so nothing of it is left across the opening.
 */
export function shellSideShelvesSolid(kernel: OcctKernel, solid: ShapeHandle, levels: { width: number; height: number }[], wall: number, slope: boolean, sides: readonly ShellSide[], floorThickness = wall): ShapeHandle {
  const made: ShapeHandle[] = [];
  const cad = tracking(kernel, made);
  let result: ShapeHandle | null = null;
  try {
    const box = cad.getBoundingBox(solid);
    const floor = box.ymin + floorThickness;
    const ceiling = box.ymax - wall;
    // Far enough out that the ring's part along the closed end clears the opening.
    const out = Math.max(...levels.map((level) => clampShellShelfWidth(level.width))) + 1;
    const keep = { min: { x: box.xmin - 1, y: box.ymin - 1, z: box.zmin - 1 }, max: { x: box.xmax + 1, y: box.ymax + 1, z: box.zmax + 1 } };
    const added: ShapeHandle[] = [];
    const solidFaces = cad.getSubShapes(solid, "face").map((face) => ({ face, box: cad.getBoundingBox(face) }));
    for (const side of sides) {
      const { axis, sign } = SIDE_AXES[side];
      if (axis === "y") throw new Error(SHELF_NEEDS_TOP_MESSAGE);
      const edge = sign > 0 ? box[`${axis}max`] : box[`${axis}min`];
      // The ends of the walls round the opening: the flat faces in the plane of the open side.
      const ends = solidFaces
        .filter(({ box: faceBox }) => Math.abs(faceBox[`${axis}min`] - edge) <= SIDE_FLAT && Math.abs(faceBox[`${axis}max`] - edge) <= SIDE_FLAT)
        .map(({ face }) => face);
      if (ends.length === 0) throw new Error(SHELF_FAILED_MESSAGE);
      ends.forEach((face) => added.push(cad.extrude(face, axis === "x" ? sign * out : 0, 0, axis === "z" ? sign * out : 0)));
      const near = { x: box.xmin, y: box.ymin, z: box.zmin, [axis]: edge + sign * out };
      const far = { x: box.xmax, y: box.ymax, z: box.zmax, [axis]: edge + sign * (out + 1) };
      added.push(cad.makeBoxFromCorners(near, far));
      if (sign > 0) keep.max[axis] = edge;
      else keep.min[axis] = edge;
    }
    const closed = cad.simplify(cad.fuseAll([solid, ...added]));
    const room = cad.makeBoxFromCorners(keep.min, keep.max);
    const rings: ShapeHandle[] = [];
    for (const level of levels) {
      const ledge = clampShellShelfWidth(level.width);
      const top = clampShellShelfHeight(level.height) + floor;
      const low = top - shellShelfDrop(ledge, slope);
      if (top > ceiling - SHELL_SHELF_RIM_GAP || low < floor) throw new Error(SHELF_HEIGHT_MESSAGE);
      ledgeRings(cad, made, closed, ledge, top, low, wall, slope).forEach((ring) => rings.push(cad.common(ring, room)));
    }
    result = withLedges(cad, solid, rings);
    return result;
  } finally {
    releaseMade(kernel, made, result);
  }
}
