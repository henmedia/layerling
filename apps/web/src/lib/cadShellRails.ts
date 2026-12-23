import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShellSide } from "@/types/layerling";
import { tracking } from "@/lib/cadLid";
import { SIDE_AXES } from "@/lib/cadShell";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { SHELL_INSERT_LID_ROOM, SHELL_INSERT_ROOF_ROOM } from "@/lib/shellInsert";
import { RAILS_FAILED_MESSAGE, RAILS_NEED_SIDE_MESSAGE, RAILS_NO_ROOM_MESSAGE, SHELL_RAIL_GUIDE, SHELL_RAIL_GUIDE_HEIGHT, SHELL_RAIL_LIFT, shellRailMaxSize, shellRailSeat, shellSideRail, type ShellRailKind } from "@/lib/shellRailLimits";

/*
 * Rails for the drawer of a box hollowed with one side open (Discussion #2953). They run from the open side to the back
 * wall and are part of the box, so they print with it and go into the STEP file as exact faces.
 *
 * - "under": a strip on the floor along each side wall, for the drawer to slide on, and beside it, against the wall, a
 *   guide that stands up past the drawer's foot and keeps it straight. A sill of the strips' height joins them across
 *   the open side, so no gap is left under the drawer's front.
 * - "sides": a wedge along each side wall (shellSideRail), on which a runner on the drawer's side slides.
 *
 * The room they go into is what hollowing took from the body, so they follow its corners. They are measured from the
 * edges of the mouth, not from the walls: rounded upright edges leave the mouth narrower than the inside, and the drawer
 * is only as wide as the mouth. Everything here is in the scene's frame, y up.
 */

/** How deep the slab at the open side is in which the mouth is measured, in mm. */
const MOUTH = 0.05;

export type ShellRailRequest = {
  kind: ShellRailKind;
  size: number;
  /** The height the drawer is set to, in mm; unset as high as there is room. */
  height?: number;
  /** How the body is turned about its height in the editor, in degrees. */
  angle?: number;
};

/** The hollowed `body`, made from `original`, with the rails joined on; the caller owns the new body. */
export function shellRailsSolid(kernel: OcctKernel, original: ShapeHandle, body: ShapeHandle, rails: ShellRailRequest, openSides: readonly ShellSide[]): ShapeHandle {
  const made: ShapeHandle[] = [];
  const cad = tracking(kernel, made);
  let result: ShapeHandle | null = null;
  try {
    const upright = openSides.filter((side) => side !== "top" && side !== "bottom");
    if (upright.length !== 1 || openSides.includes("bottom")) throw new Error(RAILS_NEED_SIDE_MESSAGE);
    const { axis, sign } = SIDE_AXES[upright[0]];
    // The box's own frame. The open side is the one that faces the asked side most, so at most an eighth of a turn away.
    const quarter = 90;
    const degrees = rails.angle ?? 0;
    const turn = (-(degrees - Math.round(degrees / quarter) * quarter) * Math.PI) / 180;
    const [cos, sin] = [Math.cos(turn), Math.sin(turn)];
    const straight = Math.abs(turn) < 1e-9;
    const cavity = cad.cut(original, body);
    const room = straight ? cavity : cad.transform(cavity, [cos, 0, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0]);
    const inside = cad.getBoundingBox(room, false);
    const across = axis === "x" ? "z" : "x";
    // Along the way the drawer goes: from the back wall to the open side's face.
    const face = sign > 0 ? inside[`${axis}max`] : inside[`${axis}min`];
    const back = sign > 0 ? inside[`${axis}min`] : inside[`${axis}max`];
    /** A block from its extents across, up and along. */
    const box = (a: readonly [number, number], y: readonly [number, number], l: readonly [number, number]) => {
      const low = { x: 0, y: Math.min(...y), z: 0 };
      const high = { x: 0, y: Math.max(...y), z: 0 };
      low[across] = Math.min(...a);
      high[across] = Math.max(...a);
      low[axis] = Math.min(...l);
      high[axis] = Math.max(...l);
      return cad.makeBoxFromCorners(low, high);
    };
    const wide = [inside[`${across}min`] - 1, inside[`${across}max`] + 1] as const;
    const mouthRoom = cad.common(room, box(wide, [inside.ymin - 1, inside.ymax + 1], [face - sign * MOUTH, face + sign]));
    if (cad.getSubShapes(mouthRoom, "solid").length === 0) throw new Error(RAILS_NEED_SIDE_MESSAGE);
    const mouth = cad.getBoundingBox(mouthRoom, false);
    const [left, right] = [mouth[`${across}min`], mouth[`${across}max`]];
    const floor = inside.ymin;
    // The drawer's height as shellInsertForSolids finds it: up to where a lid's lip begins, or a little below a closed top.
    const highest = inside.ymax - floor - (openSides.includes("top") ? SHELL_INSERT_LID_ROOM : SHELL_INSERT_ROOF_ROOM);
    const tall = Math.min(highest, rails.height !== undefined && rails.height > 0 ? shellRailSeat(rails.kind) + rails.height : highest);
    if (rails.size > shellRailMaxSize(rails.kind, tall, right - left) + 1e-6) throw new Error(RAILS_NO_ROOM_MESSAGE);
    const length = [back - sign, face] as const;
    const pieces: ShapeHandle[] = [];
    if (rails.kind === "under") {
      const guide = floor + SHELL_RAIL_LIFT + SHELL_RAIL_GUIDE_HEIGHT;
      const reach = SHELL_RAIL_GUIDE + rails.size;
      const strip = [floor - 0.2, floor + SHELL_RAIL_LIFT] as const;
      pieces.push(box([wide[0], left + reach], strip, length), box([right - reach, wide[1]], strip, length));
      pieces.push(box([wide[0], left + SHELL_RAIL_GUIDE], [floor - 0.2, guide], length), box([right - SHELL_RAIL_GUIDE, wide[1]], [floor - 0.2, guide], length));
      pieces.push(box(wide, strip, [face - sign * reach, face]));
    } else {
      const rail = shellSideRail(rails.size, tall);
      if (!rail) throw new Error(RAILS_NO_ROOM_MESSAGE);
      for (const [edge, outward] of [[left, -1], [right, 1]] as const) {
        const tip = edge - outward * rails.size;
        const wall = outward > 0 ? wide[1] : wide[0];
        // Above, the slope ends where the runner does, at the mouth's edge; below it runs on down to the wall.
        const run = Math.abs(wall - tip);
        const outline: [number, number][] = [
          [tip, floor + rail.low], [tip, floor + rail.high], [edge, floor + rail.high + rails.size],
          [wall, floor + rail.high + rails.size], [wall, floor + rail.low - run],
        ];
        const corner = ([a, y]: [number, number]) => {
          const point = { x: 0, y, z: 0 };
          point[across] = a;
          point[axis] = face;
          return point;
        };
        const wire = cad.makeWire(outline.map((point, index) => cad.makeLineEdge(corner(point), corner(outline[(index + 1) % outline.length]))));
        const depth = back - sign - face;
        pieces.push(cad.extrude(cad.makeFace(wire), axis === "x" ? depth : 0, 0, axis === "z" ? depth : 0));
      }
    }
    const standing = cad.fuseAll(pieces);
    // Clipped to the body as it was before hollowing, not to the cavity, so the rails reach into the walls and the floor.
    const placed = straight ? standing : cad.transform(standing, [cos, 0, -sin, 0, 0, 1, 0, 0, sin, 0, cos, 0]);
    const joined = cad.simplify(cad.fuseAll([body, cad.common(original, placed)]));
    const solids = cad.isSolid(joined) ? [joined] : cad.getSubShapes(joined, "solid");
    if (solids.length !== 1 || !cad.isValid(solids[0]) || cad.getVolume(solids[0]) <= cad.getVolume(body)) throw new Error(RAILS_FAILED_MESSAGE);
    result = solids[0];
    return result;
  } finally {
    made.forEach((handle) => {
      if (handle === result) return;
      try {
        kernel.release(handle);
      } catch (error) {
        if (isKernelMemoryFault(error)) throw error;
      }
    });
  }
}
