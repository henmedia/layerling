import type { OcctKernel, ShapeHandle } from "occt-wasm";
import type { ShellSide } from "@/types/layerling";
import { tracking } from "@/lib/cadLid";
import { SIDE_AXES, orientedFaceNormal, shellOpeningFacesBySide } from "@/lib/cadShell";
import { isPlanarFace } from "@/lib/cadOutwardEdge";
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
 * is only as wide as the mouth. The open side is the face that hollowing opened, asked for the same way
 * (shellOpeningFacesBySide), not the way the body is said to be turned: a turn that is part of the body by now is not
 * known any more, and at an eighth of a turn two faces look the same way. Everything here is in the scene's frame, y up.
 */

/** How deep the slab at the open side is in which the mouth is measured, in mm. */
const MOUTH = 0.05;
/** What two measures of the same thing may differ by before the more careful one counts, in mm. */
const SAME = 0.05;
/** At least this much of the floor stays free between the rails, the sill and the back wall, in mm²: the drawer finds its height by it. */
const FREE_FLOOR = 10;

export type ShellRailRequest = {
  kind: ShellRailKind;
  size: number;
  /** The height the drawer is set to, in mm; unset as high as there is room. */
  height?: number;
  /** How the body is turned about its height in the editor, in degrees, as far as that is known: the open side itself decides, and where the two agree this is the exacter figure. */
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
    const openedOf = (solid: ShapeHandle) => shellOpeningFacesBySide(cad, solid, cad.getSubShapes(solid, "face"), [upright[0]]).get(upright[0]) ?? [];
    // An open side of several strips in one plane was opened on a copy with those joined (unifyForPlanarOpenings).
    const opened = openedOf(original)[0] ?? openedOf(cad.unifySameDomain(original))[0];
    if (opened === undefined) throw new Error(RAILS_NEED_SIDE_MESSAGE);
    const on = cad.getSurfaceCenterOfMass(opened);
    const out = orientedFaceNormal(cad, opened, on);
    // The box's own frame: turned so that the open side looks along its axis.
    const level = Math.hypot(out.x, out.z);
    let [cos, sin] = axis === "x" ? [(sign * out.x) / level, (sign * out.z) / level] : [(sign * out.z) / level, (-sign * out.x) / level];
    const degrees = rails.angle ?? 0;
    const known = (-(degrees - Math.round(degrees / 90) * 90) * Math.PI) / 180;
    if (Math.abs(Math.cos(known) - cos) < 1e-6 && Math.abs(Math.sin(known) - sin) < 1e-6) [cos, sin] = [Math.cos(known), Math.sin(known)];
    const straight = Math.abs(sin) < 1e-9 && cos > 0;
    const framed = (shape: ShapeHandle) => straight ? shape : cad.transform(shape, [cos, 0, sin, 0, 0, 1, 0, 0, -sin, 0, cos, 0]);
    const cavity = cad.cut(original, body);
    const room = framed(cavity);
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
    // The mouth itself: what of the opened face is open.
    const mouths = cad.getSubShapes(cavity, "face").filter((one) => {
      if (!isPlanarFace(cad, one)) return false;
      const at = cad.getSurfaceCenterOfMass(one);
      if (Math.abs((at.x - on.x) * out.x + (at.y - on.y) * out.y + (at.z - on.z) * out.z) > 1e-3) return false;
      const facing = orientedFaceNormal(cad, one, at);
      return Math.abs(facing.x * out.x + facing.y * out.y + facing.z * out.z) > 0.999;
    }).map(framed);
    if (mouths.length === 0) throw new Error(RAILS_NEED_SIDE_MESSAGE);
    const extent = (shapes: ShapeHandle[]) => {
      const boxes = shapes.map((shape) => cad.getBoundingBox(shape, false));
      return [Math.min(...boxes.map((one) => one[`${across}min`])), Math.max(...boxes.map((one) => one[`${across}max`]))] as const;
    };
    const mouthTop = Math.max(...mouths.map((one) => cad.getBoundingBox(one, false).ymax));
    const leaning = Math.abs(out.y) > 1e-6;
    let [left, right] = extent(leaning ? mouths : [cad.common(room, box(wide, [inside.ymin - 1, inside.ymax + 1], [face - sign * MOUTH, face + sign]))]);
    // The floor inside. Where the open side leans, the opening is cut a little below it there.
    let floor = inside.ymin;
    if (leaning) {
      const floors = cad.getSubShapes(room, "face").filter((one) => isPlanarFace(cad, one) && orientedFaceNormal(cad, one, cad.getSurfaceCenterOfMass(one)).y < -0.999);
      const largest = floors.sort((a, b) => cad.getSurfaceArea(b) - cad.getSurfaceArea(a))[0];
      const lies = largest === undefined ? floor : cad.getSurfaceCenterOfMass(largest).y;
      if (lies > floor + SAME) floor = lies;
    }
    // The drawer's height as shellInsertForSolids finds it: up to where a lid's lip begins, or a little below a closed
    // top, and below what a rounded edge leaves across the top of the mouth.
    const highest = Math.min(
      inside.ymax - floor - (openSides.includes("top") ? SHELL_INSERT_LID_ROOM : SHELL_INSERT_ROOF_ROOM),
      mouthTop < inside.ymax - SAME ? mouthTop - floor - SHELL_INSERT_ROOF_ROOM : Infinity,
    );
    const seat = shellRailSeat(rails.kind);
    const tall = Math.min(highest, rails.height !== undefined && rails.height > 0 ? seat + rails.height : highest);
    // Where the walls lean, the drawer is as wide as the mouth is where it is narrowest, and its rails go by that.
    for (const share of tall > seat ? [0.005, 0.25, 0.5, 0.75, 0.995] : []) {
      const at = floor + seat + share * (tall - seat);
      const cuts = mouths.map((one) => cad.common(one, box(wide, [at - 0.01, at + 0.01], [Math.min(face, back) - 1, Math.max(face, back) + 1]))).filter((cut) => cad.getSubShapes(cut, "face").length > 0);
      if (cuts.length === 0) continue;
      const [low, high] = extent(cuts);
      if (low > left + SAME) left = low;
      if (high < right - SAME) right = high;
    }
    if (rails.size > shellRailMaxSize(rails.kind, tall, right - left) + 1e-6) throw new Error(RAILS_NO_ROOM_MESSAGE);
    const length = [back - sign, face] as const;
    const pieces: ShapeHandle[] = [];
    if (rails.kind === "under") {
      const guide = floor + SHELL_RAIL_LIFT + SHELL_RAIL_GUIDE_HEIGHT;
      const reach = SHELL_RAIL_GUIDE + rails.size;
      const strip = [floor - 0.2, floor + SHELL_RAIL_LIFT] as const;
      // The sill, as deep as the rails with their guides are wide. In a shallow box it would fill the whole floor, and the
      // drawer would take it for the floor and lie as high again above it: there it is less deep.
      const low = cad.getBoundingBox(cad.common(room, box(wide, [floor, floor + SHELL_RAIL_LIFT], [Math.min(face, back) - 1, Math.max(face, back) + 1])), false);
      const lowFace = sign > 0 ? low[`${axis}max`] : low[`${axis}min`];
      const foot = Math.abs(lowFace - face) > SAME ? lowFace : face;
      const deep = Math.abs(foot - (sign > 0 ? low[`${axis}min`] : low[`${axis}max`]));
      const freeFloor = (sill: number) => cad.getVolume(cad.common(room, box([left + reach, right - reach], [floor, floor + SHELL_RAIL_LIFT], [back - sign, foot - sign * sill]))) / SHELL_RAIL_LIFT;
      const sill = deep > reach + 8 ? reach : [reach, deep - 1, deep / 2].find((one) => one >= SHELL_RAIL_GUIDE && one <= reach && one < deep && freeFloor(one) >= FREE_FLOOR);
      if (sill === undefined) throw new Error(RAILS_NO_ROOM_MESSAGE);
      pieces.push(box([wide[0], left + reach], strip, length), box([right - reach, wide[1]], strip, length));
      pieces.push(box([wide[0], left + SHELL_RAIL_GUIDE], [floor - 0.2, guide], length), box([right - SHELL_RAIL_GUIDE, wide[1]], [floor - 0.2, guide], length));
      pieces.push(box(wide, strip, [foot - sign * sill, face]));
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
