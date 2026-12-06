import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShellEdges, ShellOpenings } from "@/types/layerling";
import { tracking } from "@/lib/cadLid";
import { shellSolid } from "@/lib/cadShell";
import { FLOOR_FAILED_MESSAGE, FLOOR_NEEDS_BOTTOM_MESSAGE, FLOOR_TOO_THICK_MESSAGE, SHELL_FLOOR_ROOM, shellFloorApplies } from "@/lib/shellFloor";

/**
 * The hollowed `body` (made from `original`, the body before, with walls `wall` thick) with a floor `floor` thick
 * (Discussion #2466), measured from the underside of the body to the inside of the floor.
 *
 * The inside is what the hollowing took away: the body before less the hollowed one. A thicker floor fills that
 * inside from the bottom up to the floor's height, so it follows any outline, round or square. A thinner one moves the
 * whole inside down until its lowest point lies at the floor's height and cuts that away too, so a rounded corner
 * between floor and wall goes down with it; where that would take the walls thinner than the floor (walls that slope
 * in towards the bottom), the inside of the body hollowed with the floor's thickness stops it.
 *
 * Hands back `body` itself when there is nothing to change; otherwise a new body the caller owns.
 */
export function shellFloorSolid(kernel: OcctKernel, original: ShapeHandle, body: ShapeHandle, wall: number, floor: number, openings: ShellOpenings, edges: ShellEdges = "round"): ShapeHandle {
  if (!shellFloorApplies(openings)) throw new Error(FLOOR_NEEDS_BOTTOM_MESSAGE);
  const made: ShapeHandle[] = [];
  const cad = tracking(kernel, made);
  let result: ShapeHandle | null = null;
  try {
    const outer = cad.getBoundingBox(original);
    const bottom = outer.ymin;
    const inside = cad.cut(original, body);
    const room = cad.getBoundingBox(inside);
    if (!(cad.getVolume(inside) > 0)) throw new Error(FLOOR_FAILED_MESSAGE);
    // Where the inside now begins: as thick as the wall under a flat floor.
    const now = room.ymin - bottom;
    const target = bottom + floor;
    if (Math.abs(now - floor) < 1e-3) return body;
    let changed: ShapeHandle;
    if (floor > now) {
      if (target > room.ymax - SHELL_FLOOR_ROOM) throw new Error(FLOOR_TOO_THICK_MESSAGE);
      const slab = cad.makeBoxFromCorners({ x: outer.xmin - 1, y: bottom - 1, z: outer.zmin - 1 }, { x: outer.xmax + 1, y: target, z: outer.zmax + 1 });
      changed = cad.fuseAll([body, cad.common(inside, slab)]);
    } else {
      const lowered = cad.translate(inside, 0, target - room.ymin, 0);
      let thin: ShapeHandle;
      try {
        thin = shellSolid(cad, original, floor, openings, edges);
      } catch {
        throw new Error(FLOOR_FAILED_MESSAGE);
      }
      changed = cad.cut(body, cad.common(lowered, cad.cut(original, thin)));
    }
    const simple = cad.simplify(changed);
    const solids = cad.isSolid(simple) ? [simple] : cad.getSubShapes(simple, "solid");
    if (solids.length !== 1 || !cad.isValid(solids[0])) throw new Error(FLOOR_FAILED_MESSAGE);
    const grew = cad.getVolume(solids[0]) - cad.getVolume(body);
    if (floor > now ? grew <= 0 : grew >= 0) throw new Error(FLOOR_FAILED_MESSAGE);
    result = solids[0];
    return result;
  } finally {
    made.forEach((handle) => {
      if (handle === result || handle === body) return;
      try {
        kernel.release(handle);
      } catch {
        // already gone
      }
    });
  }
}
