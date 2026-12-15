import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";
import { tracking } from "@/lib/cadLid";
import { shellSolid } from "@/lib/cadShell";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { FLOOR_FAILED_MESSAGE, FLOOR_NEEDS_BOTTOM_MESSAGE, FLOOR_TOO_THICK_MESSAGE, SHELL_FLOOR_ROOM, shellFloorApplies } from "@/lib/shellFloor";
import { shellOpenSides } from "@/lib/shellLimits";

/**
 * The hollowed `body` (made from `original`, the body before, with walls `wall` thick) with a floor `floor` thick
 * (Discussion #2466), measured from the underside of the body to the inside of the floor.
 *
 * Hollowing moves every face in by the wall, so the inside begins a wall above the underside. A thicker floor is the
 * body before, cut off at the floor's height, joined to the hollowed one: it fills the inside from the bottom up and
 * follows any outline, round or square. A thinner one moves the inside down until it begins at the floor's height and
 * cuts that away too, so a rounded corner between floor and wall goes down with it; where that would take the walls
 * thinner than the floor (walls that slope in towards the bottom), the inside of the body hollowed with the floor's
 * thickness stops it.
 *
 * The inside is never made as a body of its own (the body before less the hollowed one): on a box rounded outside by
 * exactly the wall its inner corners are sharp edges of no length, and booleans with it hung in the kernel (before
 * occt-wasm 5.27.1, which takes the floor, dividers and a shelf ledge of such a box). A body the kernel still hands back
 * broken is refused here.
 *
 * `hollow` hollows the body before with another thickness the way `body` was hollowed, where that was not the kernel's
 * plain shell: a threaded rod or screw through its core (#1687), a loft through its own cavity. A thinner floor takes
 * it instead of the plain shell over the whole body, which ran past the worker's time limit on a thread (Antigravity
 * round 34). Null from it falls back to the plain shell.
 *
 * Hands back `body` itself when there is nothing to change; otherwise a new body the caller owns.
 */
export function shellFloorSolid(kernel: OcctKernel, original: ShapeHandle, body: ShapeHandle, wall: number, floor: number, openings: ShellOpenings, edges: ShellEdges = "round", hollow?: (thickness: number) => ShapeHandle | null): ShapeHandle {
  if (!shellFloorApplies(openings)) throw new Error(FLOOR_NEEDS_BOTTOM_MESSAGE);
  if (Math.abs(floor - wall) < 1e-3) return body;
  const made: ShapeHandle[] = [];
  const cad = tracking(kernel, made);
  let result: ShapeHandle | null = null;
  try {
    const outer = cad.getBoundingBox(original);
    const bottom = outer.ymin;
    const target = bottom + floor;
    const ceiling = outer.ymax - (shellOpenSides(openings).includes("top") ? 0 : wall);
    let changed: ShapeHandle;
    if (floor > wall) {
      if (target > ceiling - SHELL_FLOOR_ROOM + 1e-6) throw new Error(FLOOR_TOO_THICK_MESSAGE);
      const slab = cad.makeBoxFromCorners({ x: outer.xmin - 1, y: bottom - 1, z: outer.zmin - 1 }, { x: outer.xmax + 1, y: target, z: outer.zmax + 1 });
      changed = cad.fuse(body, cad.common(original, slab));
    } else {
      const drop = wall - floor;
      let thin: ShapeHandle;
      try {
        // The plain kernel: shellSolid lets go of its own in-between shapes, and its last call (shell, offset) is not
        // one `tracking` notes, so through the proxy those were let go of twice and the hollowed body never.
        thin = hollow?.(floor) ?? shellSolid(kernel, original, floor, openings, edges);
        if (thin !== original && thin !== body) made.push(thin);
      } catch (error) {
        // A fault in the kernel's memory must reach the worker, which starts a fresh kernel; anything else is the floor failing.
        if (isKernelMemoryFault(error)) throw error;
        throw new Error(FLOOR_FAILED_MESSAGE);
      }
      // The inside moved down, as the body before less the hollowed one, both moved down; within the inside of the
      // body hollowed with the floor's thickness.
      const room = cad.cut(original, thin);
      changed = cad.cut(body, cad.cut(cad.common(room, cad.translate(original, 0, -drop, 0)), cad.translate(body, 0, -drop, 0)));
    }
    const simple = cad.simplify(changed);
    const solids = cad.isSolid(simple) ? [simple] : cad.getSubShapes(simple, "solid");
    const grew = solids.length === 1 && cad.isValid(solids[0]) ? cad.getVolume(solids[0]) - cad.getVolume(body) : 0;
    const found = (floor > wall ? grew > 0 : grew < 0) ? solids[0] : null;
    if (!found) throw new Error(FLOOR_FAILED_MESSAGE);
    // A floor up to past the highest point of the inside (a closed cone, a pointed top) fills it all: no hollow left.
    if (floor > wall && cad.getVolume(found) >= cad.getVolume(original) - 1e-3) throw new Error(FLOOR_TOO_THICK_MESSAGE);
    result = found;
    return result;
  } finally {
    made.forEach((handle) => {
      if (handle === result || handle === body) return;
      try {
        kernel.release(handle);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
      }
    });
  }
}
