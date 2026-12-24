import type { CrossSection, ManifoldToplevel, Mat4 } from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";
import { MIN_SHELL_RAIL_SIZE, SHELL_RAIL_LAND, clampShellRailSize, shellRailSeat, shellSideRail, type ShellRailKind } from "@/lib/shellRailLimits";
import type { ShellSide } from "@/types/layerling";

/**
 * The dividers of a hollowed box as a loose insert: a thin plate
 * that lies on the box's floor, the play smaller than the box's inside all round, with the dividers standing on it as
 * they would stand in the box, and a wall of its own round them all, so every compartment is closed on every side and
 * what lies in it stays in it when the insert is lifted out. That wall ends a little below the box's rim, where a
 * lid's lip goes down along the box's wall; the dividers stand as high as they are set, beside the lid's lips. The box itself is hollowed without the dividers and stays smooth inside, so
 * the insert can be taken out and the box used as one compartment, or another insert put in.
 *
 * It is worked out from two bodies, both as Hollow makes them: the box with its dividers and the box without. Cut level
 * at a height, the second leaves the opening and the difference of the two the dividers, so any box Hollow can divide
 * gets its insert: turned on the plate, with walls set by hand or at a slant, round. The insert must go in from above:
 * at every height it is no wider than the opening is there and anywhere above it, the play less, so rounded edges at the
 * floor and walls that lean are cleared in steps.
 *
 * Without dividers the insert is a plain tray (Discussion #2193): the plate and the wall of its own round it, nothing
 * else, as high as it is set or up to where a lid's lip begins. In a box with a shelf ledge the tray rests on the ledge
 * instead of the floor, so there is room under it; it is then no wider than the box is open at any height above the
 * ledge, and so goes in past ledges further up as well.
 *
 * A box open at one side as well as the top (Discussion #2221) gets its tray as a drawer: the tray's own wall stands in
 * the open side, the play behind the box's face, and the tray is pulled out there. Such a tray can carry a knob or a
 * grip bar in the middle of that wall to pull it out by. Either widens at 45 degrees from a narrow neck at the wall to
 * its full size, so it prints without supports on the tray as it stands, and fingers get behind it.
 *
 * A box closed at the top and open at one side only (Discussion #2256) gets its tray as a drawer in the same way, which
 * slides in at that side under the top. The underside of the top is found as the floor is, and the tray's wall ends a
 * little below it instead of where a lid's lip would begin, since no lid goes on.
 *
 * A drawer must also pass the mouth of the open side, which rounded edges of the box make smaller than its inside: it
 * keeps only what has a free way out, stays below a rounded edge across the top of the mouth, and is refused where one
 * across the foot of the mouth would stop it.
 *
 * On rails (Discussion #2953, cadShellRails.ts) the drawer keeps one outline from its foot to its rim, which clears the
 * rails and their guides, so its walls stand straight. Rails at its sides take a runner on each side of the drawer, with
 * an underside at 45 degrees that lies on the rail's slope. The rails are where Hollow put them; where the box shows them
 * elsewhere than the drawer's height says (a deeper lid made since, edges rounded since, walls that lean), the runner
 * goes by the box.
 *
 * A front of its own (Discussion #2953) stands before the box's face and covers it from side to side and up to its top,
 * so the gaps round the drawer are not seen. It begins at the drawer's foot, so the drawer still prints as it stands. The
 * handle then sits in the middle of that front.
 */

export const SHELL_INSERT_PLATE = 0.8;
export const SHELL_INSERT_PLAY = 0.25;
export const MIN_SHELL_INSERT_PLAY = 0.05;
export const MAX_SHELL_INSERT_PLAY = 1;
/** How thick the insert's own wall round its compartments is unless told, in mm: as a divider. */
export const SHELL_INSERT_WALL = 1.2;
/**
 * How far below the box's rim the insert's own wall ends, in mm: the room a lid's lip takes along the box's wall, an
 * ordinary lip's 4 mm and half a millimetre, so the lid closes the box with the insert in it as it is. The dividers
 * are not lowered: the lid's lips stand beside them.
 */
export const SHELL_INSERT_LID_ROOM = 4.5;
/**
 * How far below the underside of a box's closed top a drawer's wall ends, in mm: room for the tray to slide in under a
 * top that is printed as a bridge and may sag a little.
 */
export const SHELL_INSERT_ROOF_ROOM = 1;
/**
 * How an insert is worked out, kept with it (`insertFor.rule`): made again for its box, it is made as it was the first
 * time, so a saved design keeps its inserts as they are. From 2 on its plate is whole at every height of the box (up to
 * 1.212.0, with no rule kept, about every other one was 0.4 mm thick instead of 0.8), and a drawer's front ends below a
 * hinge in the edge over it in very shallow boxes and in boxes turned to an exact diagonal as well.
 */
export const SHELL_INSERT_RULE = 2;
/** The insert's own wall stands at least this high over its plate, in mm; lower, it is left out. */
const MIN_INSERT_WALL_HEIGHT = 2;
/** A tray without dividers is at least this high in all, in mm: its plate and the least of a wall. */
export const MIN_SHELL_TRAY_HEIGHT = 3;
/** How far apart a plain tray's way down into the box is looked at, in mm, so that no ledge above it is missed. */
const TRAY_WAY_STEP = 1;

/**
 * What a tray is pulled out by: a round knob, a grip bar across its front, a bow to put the fingers through, a cup open
 * at the top to hook them into, or a notch in the front's upper edge.
 */
export type ShellInsertKnobKind = "knob" | "bar" | "bow" | "cup" | "notch";
export const SHELL_INSERT_KNOB_KINDS: readonly ShellInsertKnobKind[] = ["knob", "bar", "bow", "cup", "notch"];
/** The front a drawer has before the box's face: a flat plate, one with its edge broken, or one with a raised frame. */
export type ShellInsertFrontKind = "flat" | "bevel" | "frame";
export const SHELL_INSERT_FRONT_KINDS: readonly ShellInsertFrontKind[] = ["flat", "bevel", "frame"];
/** How thick a drawer's front is, in mm. */
export const SHELL_INSERT_FRONT = 3;
/** How far a drawer's front stands off the box's face when the drawer is in the middle of its play, in mm. */
export const SHELL_INSERT_FRONT_GAP = 0.1;
/** How far the edge of a front is broken, and how deep the field inside a raised frame lies, in mm. */
const FRONT_BEVEL = 1.5;
const FRONT_FIELD = 1.2;
/** The frame round that field is this wide, in mm, and no wider than a fifth of the front. */
const FRONT_FRAME = 8;
/** How large a knob is across, and how high a grip bar is, in mm. */
export const SHELL_INSERT_KNOB_SIZE = 16;
export const MIN_SHELL_INSERT_KNOB_SIZE = 8;
export const MAX_SHELL_INSERT_KNOB_SIZE = 40;
/** A grip bar is this many times as wide as it is high, where the tray's front is wide enough. */
const KNOB_BAR_WIDTH = 2.5;
/** The front of a knob stands straight for this far, in mm, after it has widened to its full size. */
const KNOB_LAND = 1.5;
/** The edge round a knob's front is broken by this much, in mm. */
const KNOB_CHAMFER = 0.5;
/** A knob keeps this far from the tray's foot and from the top of its wall, in mm. */
const KNOB_MARGIN = 0.5;

/**
 * How large a knob of the size asked stands on a tray's wall `tall` high: no larger than the wall leaves room for, and
 * 0 where that is less than the smallest knob.
 */
export function shellInsertKnobSize(size: number | undefined, tall: number): number {
  const asked = Math.min(MAX_SHELL_INSERT_KNOB_SIZE, Math.max(MIN_SHELL_INSERT_KNOB_SIZE, size ?? SHELL_INSERT_KNOB_SIZE));
  const fits = Math.min(asked, Math.floor((tall - 2 * KNOB_MARGIN) * 10) / 10);
  return fits >= MIN_SHELL_INSERT_KNOB_SIZE ? fits : 0;
}

/** How thick a knob's neck is at the wall, from its middle, in mm. */
const knobNeck = (size: number) => Math.max(2.5, size * 0.2);

/** How far a knob of a size stands out from the tray's wall, in mm. */
export function shellInsertKnobReach(size: number): number {
  return Math.round((size / 2 - knobNeck(size) + KNOB_LAND) * 1000) / 1000;
}

/** How far a bow stands out, how wide it is and how high its grip is, as shares of its size. */
const BOW_REACH = 1.4;
const BOW_HALF_WIDTH = 2;
const BOW_GRIP = 0.6;
/** How thick a cup's wall is, in mm. */
const CUP_WALL = 2;

export type ShellInsertError = "notOpen" | "noDividers" | "tooSmall" | "lipped" | "knobClosed" | "knobNoRoom" | "railNoRoom" | "frontClosed";
/** The side of the box a tray is pulled out at, as the box stands in the scene: the front is towards +z. */
export type ShellInsertSide = "front" | "back" | "left" | "right";
export type ShellInsertResult = { insert: ManifoldSolid; plate: number; height: number; play: number; rim: number; side: ShellInsertSide | null; knob: number; roofed: boolean } | { error: ShellInsertError };

const SCENE_TO_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
const UP_TO_SCENE: Mat4 = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
/** An opening or a wall's section smaller than this, in mm², is none. */
const MIN_AREA = 1;
/** Where less than this share of what is open has a way out of a drawer's mouth, something lies across it. */
const BLOCKED_SHARE = 0.1;
/** Slabs reach this far into the one below, so they are joined and do not merely touch. */
const BITE = 0.02;
/** How far a corner of a drawer's outline may lie off the line between its neighbours and still be a hair, in mm. */
const RAIL_OUTLINE_HAIR = 1e-3;
/** Two outlines that differ by less than this, in mm², are one. */
const SAME_OUTLINE = 0.02;
/** How far apart the heights are at which what stands beside the way out narrows the block behind a front, in mm. */
const HARDWARE_STEP = 1;
/** Hardware is looked for this far inside the way out's edge and before the box's face, so what only touches is none, in mm. */
const HARDWARE_TOUCH = 0.05;
/** A piece of hardware this far or less off one side of the way out stands beside it, in mm. */
const HARDWARE_ASIDE = 1;
/** The heights an insert is cut at are rounded to a thousandth: one this close to the plate's top is the plate's top, in mm. */
const HEIGHT_ROUNDED = 1e-3;
/** How near to equal the two parts of a direction are where a box stands turned by 45 degrees, or that and quarters. */
const DIAGONAL = 1e-4;
/** How finely the floor and the dividers' top are found, in mm. */
const FOUND = 0.02;

type Kept = { delete?: () => void };

/** A notch smaller than this, in mm, takes no finger: half as deep as the lowest front that takes a handle is high. */
const MIN_NOTCH = 4.5;

type Keep = <T extends Kept>(value: T) => T;

/**
 * Where a rail at the side of a box lies, found on the box: from the straight edge it stands out with, `high` up, its
 * upper slope rises at 45 degrees, so there height less reach (`slopeAt`) stays the same, `slope`. Null without one.
 */
function sideRailSlope(slopeAt: (z: number) => number, from: number, to: number): { slope: number; high: number } | null {
  const STEP = 0.2;
  const level = 0.01;
  let best: { slope: number; high: number; long: number } | null = null;
  let start = from;
  let last = slopeAt(from);
  for (let z = from + STEP; z <= to; z += STEP) {
    const now = slopeAt(z);
    if (!(Math.abs(now - last) <= level)) start = z;
    else if (z - start > (best?.long ?? MIN_SHELL_RAIL_SIZE - 3 * STEP)) {
      // Below it the rail's edge stands straight: as far out as where the slope begins, whose height that gives.
      const edge = start - STEP - SHELL_RAIL_LAND / 2;
      const high = now + (edge - slopeAt(edge));
      if (Math.abs(high - start) <= STEP + 0.05) best = { slope: now, high, long: z - start };
    }
    last = now;
  }
  return best;
}

/**
 * A handle of `size`, as it stands on a front: x runs along the front, y up from the handle's middle and z out from the
 * front, a little of it reaching back into the wall. `foot` is where the drawer's foot lies on y. All of them print
 * without supports on the drawer as it stands.
 */
function drawerHandle(runtime: ManifoldToplevel, keep: Keep, kind: Exclude<ShellInsertKnobKind, "notch">, { size, along, wall, foot }: { size: number; along: number; wall: number; foot: number }): ManifoldSolid {
  // Reaching into the wall, so the two are one body; no further than the wall is thick.
  const root = Math.max(BITE, Math.min(wall, 1) * 0.6);
  if (kind === "bow") {
    // Half a ring seen from above, whose underside rises at 45 degrees from the wall outwards: each layer reaches out
    // no further than it is high over the one the wall holds. Low on a drawer it stands on the plate instead.
    const half = Math.min(size * BOW_HALF_WIDTH, along / 2 - 0.5);
    const reach = size * BOW_REACH;
    const thick = Math.max(3, size * 0.3);
    const ring = keep(keep(keep(runtime.CrossSection.circle(1, 96)).scale([half, reach])).subtract(keep(keep(runtime.CrossSection.circle(1, 96)).scale([Math.max(0.5, half - 1.4 * thick), reach - thick]))));
    const upper = (size * BOW_GRIP) / 2;
    const lower = Math.max(foot, -upper - reach - root);
    const standing = keep(keep(keep(ring.extrude(upper - lower)).translate([0, 0, -upper])).rotate([90, 0, 0]));
    const front = keep(standing.trimByPlane([0, 0, 1], -root));
    return keep(front.trimByPlane([0, Math.SQRT1_2, -Math.SQRT1_2], (-upper - reach) * Math.SQRT1_2));
  }
  if (kind === "cup") {
    // Half a cone that opens upwards at 45 degrees, hollow, for the fingertips.
    const wide = Math.min(size, along / 2 - 0.5);
    const narrow = Math.max(0.5, wide - size);
    const cone = (radius: number) => keep(keep(runtime.Manifold.cylinder(size, Math.max(0.01, radius - (wide - narrow)), radius, 64)).rotate([-90, 0, 0]));
    const outer = keep(cone(wide).translate([0, -size / 2, 0]));
    // The same cone set higher, so the wall is as thick all round; it never cuts into the front itself.
    // On a drawer too narrow for it the cone is steeper, and is set so much higher.
    const run = Math.max(0.5, wide - narrow);
    const lift = wide < size ? (CUP_WALL * Math.hypot(size, run)) / run : CUP_WALL * Math.SQRT2;
    const inner = keep(keep(cone(wide).translate([0, -size / 2 + lift, 0])).trimByPlane([0, 0, 1], 0));
    return keep(keep(outer.trimByPlane([0, 0, 1], -root)).subtract(inner));
  }
  const half = size / 2;
  const neck = knobNeck(size);
  const reachOut = shellInsertKnobReach(size);
  // Half the knob's section, from its middle outwards and from the wall forwards: the neck, widening at 45 degrees
  // to the full size, then the straight front with its edge broken.
  const profile: [number, number][] = [[0, -root], [neck, -root], [neck, 0], [half, half - neck], [half, reachOut - KNOB_CHAMFER], [half - KNOB_CHAMFER, reachOut], [0, reachOut]];
  if (kind === "bar") {
    // A bar: the whole section, both halves, drawn out along the wall. It leaves the corners of the tray free.
    // Never wider than the tray itself, or its ends would reach into the box's side walls and the tray would not go in.
    const width = Math.min(along, Math.max(size, Math.min(size * KNOB_BAR_WIDTH, along - 2 * (wall + 2))));
    const whole = keep(new runtime.CrossSection([[...profile.map(([across, out]) => [out, across] as [number, number]), ...profile.slice(1, -1).reverse().map(([across, out]) => [out, -across] as [number, number])].reverse()], "Positive"));
    // Drawn out along z, then turned so that it runs along x, stands up along y and points out along +z.
    return keep(keep(keep(whole.extrude(width)).translate([0, 0, -width / 2])).rotate([0, -90, 0]));
  }
  // Turned round its middle, which is the z axis of the body made: the knob points out along +z.
  return keep(keep(new runtime.CrossSection([profile], "Positive")).revolve(64));
}

/** Corners whose coordinates lie this close together along a drawer turned by `degrees` are one, in mm. */
const STRAIGHT_GAP = 5e-4;

/** `solid` with the hairs between its nearly equal corners closed: seen along the drawer, coordinates that are meant to be one become one. */
function straightened(runtime: ManifoldToplevel, keep: <T extends Kept>(value: T) => T, solid: ManifoldSolid, degrees: number): ManifoldSolid {
  const mesh = keep(solid.rotate([0, 0, -degrees])).getMesh();
  const corners = mesh.vertProperties.length / mesh.numProp;
  const vertProperties = new Float32Array(corners * 3);
  for (let axis = 0; axis < 3; axis += 1) {
    const at = (corner: number) => mesh.vertProperties[corner * mesh.numProp + axis];
    const order = Array.from({ length: corners }, (_, corner) => corner).sort((a, b) => at(a) - at(b));
    let first = 0;
    for (let index = 0; index < corners; index += 1) {
      if (index && at(order[index]) - at(order[first]) > STRAIGHT_GAP) first = index;
      vertProperties[order[index] * 3 + axis] = Math.round(at(order[first]) * 1e4) / 1e4;
    }
  }
  const triVerts = mesh.triVerts;
  const names = new Map<string, number>();
  const one = Array.from({ length: corners }, (_, corner) => {
    const name = vertProperties.subarray(corner * 3, corner * 3 + 3).join(" ");
    if (!names.has(name)) names.set(name, corner);
    return names.get(name)!;
  });
  const kept: number[] = [];
  for (let index = 0; index < triVerts.length; index += 3) {
    const [a, b, c] = [one[triVerts[index]], one[triVerts[index + 1]], one[triVerts[index + 2]]];
    if (a !== b && b !== c && a !== c) kept.push(a, b, c);
  }
  try {
    const closed = keep(runtime.Manifold.ofMesh(new runtime.Mesh({ numProp: 3, vertProperties, triVerts: new Uint32Array(kept) })));
    const straight = keep(keep(closed.simplify(STRAIGHT_GAP / 5)).rotate([0, 0, degrees]));
    if (straight.status() === "NoError" && Math.abs(straight.volume() - solid.volume()) < 1e-3 * solid.volume()) return straight;
  } catch {
    // Not closed any more: the drawer stays as it was joined.
  }
  return solid;
}

/**
 * A drawer's front: a plate before the box's face, as wide as the box and up to its top, with a block behind it that
 * joins it to the tray's own wall through the mouth. In the frame of `drawerHandle`, y counted from the drawer's foot.
 * `box` is the box seen from above halfway up the tray, `at` the middle of the tray's wall and `along` how wide that wall
 * is. Where the box reaches out further at another height of the front, `reach` says how far: outwards, left and right.
 */
function drawerFront(runtime: ManifoldToplevel, keep: Keep, kind: ShellInsertFrontKind, given: { outDir: [number, number]; at: [number, number]; along: number; wall: number; floor: number; top: number; trayTop: number; box: CrossSection; reach: { out: number; left: number; right: number } }) {
  const { outDir, at, along, wall, floor, top, trayTop } = given;
  // Along the front, to the right as seen from outside: where x of the handle's frame ends up.
  const tan: [number, number] = [-outDir[1], outDir[0]];
  const points = given.box.toPolygons().flat();
  const sideways = points.map(([x, y]) => x * tan[0] + y * tan[1]);
  const further = (own: number, whole: number) => (whole > own + 0.01 ? whole : own);
  const face = further(Math.max(...points.map(([x, y]) => x * outDir[0] + y * outDir[1])), given.reach.out);
  const [left, right] = [-further(-Math.min(...sideways), -given.reach.left), further(Math.max(...sideways), given.reach.right)];
  const width = right - left;
  const height = top - floor;
  const middle = (left + right) / 2;
  const shift = at[0] * tan[0] + at[1] * tan[1] - middle;
  // Out from the tray's wall to the back of the plate.
  const gap = face + SHELL_INSERT_FRONT_GAP - (at[0] * outDir[0] + at[1] * outDir[1]);
  const spot: [number, number] = [at[0] - tan[0] * shift, at[1] - tan[1] * shift];
  const plate = (inset: number, low: number, high: number) => keep(keep(runtime.Manifold.cube([width - 2 * inset, height - 2 * inset, high - low])).translate([-width / 2 + inset, inset, low]));
  // On a very low front the broken edge is narrower, so it keeps its full thickness in the middle.
  const bevel = Math.min(FRONT_BEVEL, (height - 1) / 2);
  const slope = (outer: number, inner: number, low: number, high: number) => keep(runtime.Manifold.hull([plate(outer, low, low + 0.001), plate(inner, high - 0.001, high)]));
  const outside = gap + SHELL_INSERT_FRONT;
  const frame = Math.min(FRONT_FRAME, width / 5, height / 5);
  // A front too low for a field in its frame stays flat.
  const field = kind === "frame" && height - 2 * (frame + FRONT_FIELD) > 1;
  const body = kind === "bevel"
    // The edge towards the outside broken all round; the plate behind it stands flat on the printer's plate.
    ? keep(plate(0, gap, outside - FRONT_BEVEL + BITE).add(slope(0, bevel, outside - FRONT_BEVEL, outside)))
    : field
      // The field's edges lean at 45 degrees, so the frame above it prints without supports.
      ? keep(plate(0, gap, outside).subtract(slope(frame + FRONT_FIELD, frame - 0.5, outside - FRONT_FIELD, outside + 0.5)))
      : plate(0, gap, outside);
  const root = Math.max(BITE, Math.min(wall, 1) * 0.6);
  const joint = keep(keep(runtime.Manifold.cube([along, trayTop - floor, gap + root + BITE])).translate([shift - along / 2, 0, -root]));
  const out = field ? outside - FRONT_FIELD : outside;
  return {
    body,
    joint,
    at: spot,
    handleAt: [spot[0] + outDir[0] * out, spot[1] + outDir[1] * out] as [number, number],
    along: field ? width - 2 * (frame + FRONT_FIELD) : kind === "bevel" ? width - 2 * FRONT_BEVEL : width,
    width,
    depth: out,
  };
}

/**
 * The insert for the box `smooth` (hollowed without dividers) whose dividers are those of `divided` (the same box
 * hollowed with them), both in the scene's frame (y up) and in the same place: sitting in the box, on its floor.
 * `play` is the room between the insert and the box per side, `plate` the plate's thickness; the dividers stand as high
 * as in `divided`, so the plate takes its thickness from them, not from the room above. `also` is the box as it stands in
 * the design where more was put into it since, which the insert stays clear of as well. `wall` is how thick the
 * insert's own wall round the compartments is (0 for none), `lidRoom` how far below the box's rim it ends.
 *
 * With `plain` the insert is a tray without dividers and `divided` is not looked at (the box itself will do): its wall
 * stands `height` high over where the tray lies (unset: up to `lidRoom` below the rim), and it lies `seat` above the
 * box's floor, on a shelf ledge whose top is that high, or on the floor itself. A box open at one side as well is
 * closed there by the tray's own wall; `knob` puts a knob or a grip bar of `knobSize` on that wall, and is refused in a
 * box that is closed all round, where it would stand in the box's wall. A box closed at the top and open at one side
 * only takes a plain tray as well, which stands up to `SHELL_INSERT_ROOF_ROOM` below the top's underside (`roofed`).
 * `rails` says which rails of `railSize` the box has for the tray, `front` which front stands before the box's face.
 * `hardware` is what a lid put onto the box (latches, a hinge, posts), without the box; unset it is what `also` has and
 * the box has not. A drawer on rails or with a front goes in below it. `lidPosts`: posts for magnets or screws are among
 * it; `edgeHinges`: the sides, as the box stands, with a lid's hinge in the edge itself; `filledHinge`: how thick such a
 * hinge's knuckles are where the wall under them is filled to their depth. `rule` is `SHELL_INSERT_RULE` for
 * a new insert, and what an insert made before keeps (none up to 1.212.0).
 */
export function shellInsertForSolids(runtime: ManifoldToplevel, divided: ManifoldSolid, smooth: ManifoldSolid, options: { play?: number; plate?: number; also?: ManifoldSolid | null; hardware?: ManifoldSolid | null; lidPosts?: boolean; edgeHinges?: readonly ShellSide[]; filledHinge?: number; wall?: number; lidRoom?: number; plain?: boolean; height?: number; seat?: number; knob?: ShellInsertKnobKind; knobSize?: number; rails?: ShellRailKind; railSize?: number; front?: ShellInsertFrontKind; rule?: number } = {}): ShellInsertResult {
  const today = (options.rule ?? 0) >= 2;
  const play = Math.min(MAX_SHELL_INSERT_PLAY, Math.max(MIN_SHELL_INSERT_PLAY, options.play ?? SHELL_INSERT_PLAY));
  const plate = Math.max(0.4, options.plate ?? SHELL_INSERT_PLATE);
  const wall = Math.max(0, options.wall ?? SHELL_INSERT_WALL);
  const lidRoom = Math.max(0, options.lidRoom ?? SHELL_INSERT_LID_ROOM);
  const plain = options.plain === true;
  const created: Kept[] = [];
  const keep = <T extends Kept>(value: T): T => {
    created.push(value);
    return value;
  };
  try {
    const box = keep(smooth.transform(SCENE_TO_UP));
    const walled = keep(divided.transform(SCENE_TO_UP));
    // What else stands in the box as it is in the design (`also`: posts in its corners for a lid's magnets): no room for the insert.
    const fitted = plain && Boolean(options.rails || options.front);
    const apart = fitted && options.hardware ? keep(options.hardware.transform(SCENE_TO_UP)) : null;
    const standing = options.also ? keep(options.also.transform(SCENE_TO_UP)) : null;
    const more = standing && apart ? keep(standing.add(apart)) : standing ?? apart;
    const bounds = box.boundingBox();
    const bottom = bounds.min[2];
    const top = bounds.max[2];
    const height = top - bottom;
    const rim = top - Math.min(0.3, height * 0.02);
    const filled = (section: CrossSection) => keep(new runtime.CrossSection(section.toPolygons().filter((polygon) => {
      let area = 0;
      polygon.forEach(([x, y], index) => {
        const [nx, ny] = polygon[(index + 1) % polygon.length];
        area += x * ny - nx * y;
      });
      return area > 0;
    }), "Positive"));
    // A box open at a side as well as the top has no closed wall round its inside: what is open is then taken from the
    // hull of its walls, which closes the open side along the box's face.
    let sideOpen = false;
    let cavity: CrossSection | null = null;
    let notch: CrossSection | null = null;
    const cuts = new Map<number, CrossSection>();
    const cutAt = (z: number) => cuts.get(z) ?? cuts.set(z, keep(box.slice(z))).get(z)!;
    /** What is open at a height: inside the body's outline, and no body. */
    const openingAt = (z: number, hardware = true) => {
      const cut = cutAt(z);
      let open = keep((sideOpen ? keep(cut.hull()) : filled(cut)).subtract(cut));
      // The hull takes in hollows of the walls' outside as well, which are no part of the box's inside.
      if (cavity) {
        const inside = cavity;
        const own = open.decompose().map((part) => keep(part)).filter((part) => keep(part.intersect(inside)).area() > 0.01);
        open = keep(runtime.CrossSection.union(own));
      }
      if (notch) open = keep(open.subtract(notch));
      return more && hardware ? keep(open.subtract(keep(more.slice(z)))) : open;
    };
    let atRim = openingAt(rim);
    if (plain && atRim.area() < MIN_AREA) {
      sideOpen = true;
      atRim = openingAt(rim);
    } else if (plain) {
      // A rounded box open at the top and a side keeps a strip across the top of that side, so its walls close round at
      // the rim. Under the strip they stand as a U, with far more open between than they take and most of what is open at
      // the rim still open. A solid floor, where the walls stop closing round as well, fills that.
      for (let height = rim - 1; height > bottom; height -= 2) {
        const across = cutAt(height);
        if (keep(filled(across).subtract(across)).area() >= MIN_AREA) continue;
        if (keep(across.intersect(atRim)).area() < atRim.area() / 2 && keep(keep(across.hull()).subtract(across)).area() > across.area()) {
          sideOpen = true;
          atRim = openingAt(rim);
        }
        break;
      }
    }
    // The inside of a box open at a side: the largest open piece there is at any height.
    if (sideOpen) {
      let largest: CrossSection | null = null;
      // What is open from the bottom to the rim has no floor: a notch in the box's outline, which the box may even open
      // into. A tray, plain or with a knob or bar, takes the largest open piece as it always did.
      let through: CrossSection | null = null;
      if (options.rails || options.front || (options.knob && options.knob !== "knob" && options.knob !== "bar")) {
        for (let height = bottom + FOUND; height < rim && (!through || through.area() >= MIN_AREA); height += 0.2) {
          through = through ? keep(through.intersect(openingAt(height))) : openingAt(height);
        }
        // A hair wider, so nothing thin of it is left along the walls.
        if (through && through.area() >= MIN_AREA) notch = keep(through.offset(FOUND, "Miter", 2, 48));
      }
      for (let height = rim; height > bottom; height -= 2) {
        for (const part of openingAt(height).decompose().map((piece) => keep(piece))) {
          if (!largest || part.area() > largest.area()) largest = part;
        }
      }
      cavity = largest;
      atRim = openingAt(rim);
    }
    // A box closed at the top and open at a side only (Discussion #2256): halfway up its walls do not close round its
    // inside, which the hull of them does, and `ceiling` is the top's underside, the highest height at which it is still
    // open. The tray then goes in at the side below it, not from above. A box closed all round, whose walls close round
    // its inside halfway up as well, has no way in.
    let ceiling = rim;
    let roofed = false;
    if (plain && atRim.area() < MIN_AREA) {
      // Halfway up first; a floor thicker than half the box (#2466) fills that height, so then every 2 mm down from the
      // rim: no inside a tray fits into is lower than that.
      const heights = [(bottom + top) / 2];
      for (let height = rim - 1; height > bottom; height -= 2) heights.push(height);
      const start = heights.find((height) => {
        const across = cutAt(height);
        return keep(filled(across).subtract(across)).area() < MIN_AREA && openingAt(height).area() >= MIN_AREA;
      });
      if (start !== undefined) {
        let below = start;
        let above = rim;
        while (above - below > FOUND) {
          const middle = (above + below) / 2;
          if (openingAt(middle).area() >= MIN_AREA) below = middle;
          else above = middle;
        }
        roofed = true;
        ceiling = below;
        atRim = openingAt(ceiling);
      }
    }
    if (atRim.area() < MIN_AREA) return { error: "notOpen" };
    if (options.knob && !sideOpen) return { error: "knobClosed" };
    if (options.front && !sideOpen) return { error: "frontClosed" };
    const rails = plain && sideOpen ? options.rails : undefined;
    // The floor: the lowest height at which the box is open, found between the bottom and the rim.
    let closed = bottom;
    let open = ceiling;
    while (open - closed > FOUND) {
      const middle = (open + closed) / 2;
      if (openingAt(middle).area() >= MIN_AREA) open = middle;
      else closed = middle;
    }
    // Where the open side leans, its opening is cut a little below the floor, and a strip is open there: a drawer on
    // rails, which lie on the floor itself, goes by the height at which most of the inside is open.
    if (rails) {
      // Rails under the drawer take room on the floor themselves, up to 2 mm: looked at below their tops.
      const clear = Math.min(open + (rails === "under" ? 1 : 3), ceiling);
      const most = openingAt(clear).area() / 2;
      if (openingAt(open + FOUND).area() < most) {
        const lowest = open;
        closed = open;
        open = clear;
        while (open - closed > FOUND) {
          const middle = (open + closed) / 2;
          if (openingAt(middle).area() >= most) open = middle;
          else closed = middle;
        }
        // There the floor opens at once. Over rounded edges the inside widens little by little: that is the floor already.
        const below = openingAt(Math.max(open - 2 * FOUND, lowest + FOUND)).area();
        if (open - lowest <= 2 * FOUND || below > openingAt(open).area() * 0.8) open = lowest;
      }
    }
    // Where the insert lies: on the box's floor, or a plain tray on the shelf ledge that high above it.
    // On rails it lies as high as they carry it.
    const floor = open + (rails ? shellRailSeat(rails) : plain ? Math.max(0, options.seat ?? 0) : 0);
    // The way a drawer comes out: across a side of the walls' hull that has no wall behind it, whichever way the box is
    // turned. A hollow in a closed wall's outside is such a side too; the mouth is the one that lets the most out. Looked
    // for halfway up first, and where a strip or lip closes the walls round there, lower and higher.
    let way: [number, number] | null = null;
    const span = 2 * Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1]);
    /** What of `opening` at a height can move out towards `towards` with no wall in its way. */
    const wayOut = (opening: CrossSection, z: number, towards: [number, number] | null = way, hardware = true) => {
      if (!towards) return opening;
      const [dx, dy] = [towards[0] * span, towards[1] * span];
      const walls = more && hardware ? keep(cutAt(z).add(keep(more.slice(z)))) : cutAt(z);
      // The walls drawn back against the way out, behind which nothing gets past: each run of edges that faces that way
      // sweeps one strip.
      const strips: [number, number][][] = [];
      for (const polygon of walls.toPolygons()) {
        const count = polygon.length;
        const faces = polygon.map(([x, y], index) => {
          const [nx, ny] = polygon[(index + 1) % count];
          return (ny - y) * dx - (nx - x) * dy < -1e-6;
        });
        const first = faces.indexOf(false);
        for (let step = 1; step <= count; step += 1) {
          if (!faces[(first + step) % count]) continue;
          const run: [number, number][] = [[...polygon[(first + step) % count]] as [number, number]];
          while (faces[(first + step) % count]) {
            run.push([...polygon[(first + step + 1) % count]] as [number, number]);
            step += 1;
          }
          strips.push([...run, ...run.map(([x, y]) => [x - dx, y - dy] as [number, number]).reverse()].reverse());
        }
      }
      return strips.length ? keep(opening.subtract(keep(new runtime.CrossSection(strips, "Positive")))) : opening;
    };
    if (sideOpen) {
      const high = ceiling - floor;
      for (const z of [floor + high / 2, floor + 0.1, floor + high / 4, floor + (3 * high) / 4]) {
        const cut = cutAt(z);
        const opening = openingAt(z);
        // A side that lets nothing out is no mouth: where a strip closes the mouth here, look at another height.
        let most = MIN_AREA;
        for (const polygon of keep(cut.hull()).toPolygons()) {
          polygon.forEach(([x, y], index) => {
            const [nx, ny] = polygon[(index + 1) % polygon.length];
            const length = Math.hypot(nx - x, ny - y);
            if (length < 1) return;
            const out: [number, number] = [(ny - y) / length, (x - nx) / length];
            const probe = keep(runtime.CrossSection.square([0.02, 0.02], true));
            const inside = keep(probe.translate([(x + nx) / 2 - out[0] * 0.05, (y + ny) / 2 - out[1] * 0.05]));
            if (keep(inside.intersect(cut)).area() > 0) return;
            const free = wayOut(opening, z, out).area();
            if (free <= most) return;
            most = free;
            way = out;
          });
        }
        if (way) break;
      }
    }
    const freeAt = (z: number) => wayOut(openingAt(z), z);
    const blockedAt = (z: number) => {
      const opening = openingAt(z);
      return wayOut(opening, z).area() < opening.area() * BLOCKED_SHARE;
    };
    // A lip across the foot of the mouth stops the drawer; one across its top it slides in under.
    let overhead: number | null = null;
    if (way) {
      const foot = floor + 0.1;
      // On rails the drawer's foot is looked at itself: a side that leans keeps a low sill where it was opened.
      if (blockedAt(foot) || (rails && blockedAt(floor + 0.05))) return { error: "lipped" };
      const high = (roofed ? ceiling : rim) - FOUND;
      if (blockedAt(high)) {
        let under = foot;
        let above = high;
        while (above - under > FOUND) {
          const middle = (above + under) / 2;
          if (blockedAt(middle)) above = middle;
          else under = middle;
        }
        overhead = under;
      }
    }
    // What a lid put onto the box - latches, a hinge at the front, posts - would leave a cleft in a drawer that comes out
    // past it: a drawer on rails or with a front stays whole and goes in below the lowest point of it that is in its way,
    // and its front ends below the lowest that stands over the box's edge.
    let frontTop = top;
    const lidParts = way && fitted && more ? apart ?? keep(more.subtract(box)) : null;
    if (way && lidParts) {
      const [outX, outY] = way as [number, number];
      const angle = (Math.atan2(outX, -outY) * 180) / Math.PI;
      // With the way out turned towards -y, as the front stands in `turnedTo` below.
      const square = <T extends { rotate: (degrees: never) => T }>(value: T, by: unknown): T => keep(value.rotate(by as never) as T & { delete: () => void }) as T;
      const high = (overhead ?? (roofed ? ceiling : rim)) - FOUND;
      const free = [0.05, 0.25, 0.5, 0.75, 1].map((share) => {
        const z = floor + 0.1 + share * (high - floor - 0.1);
        return wayOut(openingAt(z, false), z, way, false);
      });
      const inside = keep(runtime.CrossSection.union(free));
      const corridor = keep(keep(keep(inside.add(keep(inside.translate([outX * span, outY * span])))).hull()).offset(-HARDWARE_TOUCH, "Miter", 2, 48));
      const reach = square(corridor, -angle).bounds();
      const inWay = keep(lidParts.intersect(keep(keep(corridor.extrude(high - floor)).translate([0, 0, floor]))));
      for (const piece of inWay.decompose().map((part) => keep(part))) {
        if (piece.volume() < 1e-3) continue;
        const bounds = square(piece, [0, 0, -angle]).boundingBox();
        const beside = (bounds.min[0] - reach.min[0] <= HARDWARE_ASIDE) !== (reach.max[0] - bounds.max[0] <= HARDWARE_ASIDE);
        // A post beside the way out that reaches far down: the drawer is narrower there instead.
        if (beside && bounds.min[2] < (floor + high) / 2) continue;
        if (bounds.min[2] <= floor + 0.1) return { error: "lipped" };
        overhead = Math.min(overhead ?? Infinity, bounds.min[2]);
      }
      if (options.front) {
        // The box's upper edge is what the lid swings and latches over: hardware reaching out past it stands in the front's
        // way, also where the box is wider further down (a rounded or leaning face) and the hardware still behind that.
        const outside = square(keep(box.trimByPlane([0, 0, 1], floor)), [0, 0, -angle]).boundingBox();
        const { min: [rimLeft, edge], max: [rimRight] } = square(cutAt(rim), -angle).bounds();
        const side: ShellSide = Math.abs(outX) > Math.abs(outY) ? (outX > 0 ? "right" : "left") : outY > 0 ? "back" : "front";
        // On an exact diagonal the last digit decides which of two sides the lid took this one for (`slideBoxTurn`): either
        // name may be the hinge's, and where the hinge is says whether it is over the drawer.
        const diagonal = today && Math.abs(Math.abs(outX) - Math.abs(outY)) < DIAGONAL;
        const names: ShellSide[] = diagonal ? [outX > 0 ? "right" : "left", outY > 0 ? "back" : "front"] : [side];
        const hinged = names.some((name) => options.edgeHinges?.includes(name));
        // On a diagonal the hinge may as well be beside the drawer, and latches on the wall opposite: those stand outside the
        // edge's own width, the knuckles of a hinge over the drawer within it.
        const alongEdge = (left: number, right: number) => !diagonal || (left >= rimLeft - HARDWARE_TOUCH && right <= rimRight + HARDWARE_TOUCH);
        const inEdge: { min: readonly number[]; max: readonly number[] }[] = [];
        for (const piece of square(keep(lidParts.trimByPlane([0, 0, 1], floor)), [0, 0, -angle]).decompose().map((part) => keep(part))) {
          const { min, max } = piece.boundingBox();
          if (piece.volume() < 1e-3 || max[0] <= outside.min[0] || min[0] >= outside.max[0]) continue;
          // A post in a corner, for a magnet or a screw, stands behind the front without being in its way.
          const post = options.lidPosts && min[2] < (floor + top) / 2 && min[1] >= outside.min[1] - HARDWARE_TOUCH && (min[0] - reach.min[0] <= HARDWARE_ASIDE) !== (reach.max[0] - max[0] <= HARDWARE_ASIDE);
          if (!post && min[1] < edge - HARDWARE_TOUCH) frontTop = Math.min(frontTop, min[2] - SHELL_INSERT_ROOF_ROOM);
          // In a very shallow box the knuckles reach down past the middle: they are known by their upper end.
          else if (hinged && min[1] < edge + HARDWARE_ASIDE && (today ? !post && max[2] > (floor + top) / 2 && alongEdge(min[0], max[0]) : min[2] > (floor + top) / 2)) inEdge.push({ min, max });
        }
        // A hinge in the front's own edge: its knuckles together run along that edge. Of one in the edge beside it only the
        // knuckle in the corner is near. A wall filled under them may join them to one piece, right across the mouth or, where the box is narrower at the top, across its edge.
        const reaching = (axis: 0 | 1) => Math.max(...inEdge.map(({ max }) => max[axis])) - Math.min(...inEdge.map(({ min }) => min[axis]));
        const across = inEdge.some(({ min, max }) => min[0] <= Math.max(reach.min[0], rimLeft) + HARDWARE_ASIDE && max[0] >= Math.min(reach.max[0], rimRight) - HARDWARE_ASIDE);
        if (inEdge.length > (diagonal && !across ? 1 : 0) && reaching(0) >= reaching(1)) {
          // That filling reaches far down, but stands behind the front: the knuckles hang from the lid's top. One down to the
          // floor closes the mouth.
          const lowest = Math.min(...inEdge.map(({ min }) => min[2]));
          const knuckles = today && options.filledHinge && lowest > floor + 0.1 ? Math.max(...inEdge.map(({ max }) => max[2])) - options.filledHinge : lowest;
          frontTop = Math.min(frontTop, Math.max(lowest, knuckles) - SHELL_INSERT_ROOF_ROOM);
        }
        if (frontTop - floor < plate + MIN_INSERT_WALL_HEIGHT) return { error: "tooSmall" };
      }
    }
    // Under a closed top or such a lip the tray slides in level, so only the heights it stands at count.
    let slid = roofed || overhead !== null;
    /** How high the tray's wall may stand: below a lid's lip, a closed top's underside and what lies across the mouth. */
    const headroom = Math.round(Math.min(roofed ? ceiling - SHELL_INSERT_ROOF_ROOM : top - lidRoom, overhead === null ? Infinity : overhead - SHELL_INSERT_ROOF_ROOM) * 1000) / 1000;
    // The dividers at a height: what the box with dividers has there and the box without has not. Where the two bodies'
    // walls differ by a facet, slivers of it lie in the wall, outside the insert's outline, which cuts them away.
    const wallsAt = (z: number) => keep(keep(walled.slice(z)).subtract(keep(box.slice(z))));
    let wallTop: number;
    let section: CrossSection | null = null;
    if (plain) {
      // A tray has no dividers to take its height from: as high as it is set, and no higher than where a lid's lip begins,
      // or under a closed top a little below its underside.
      const room = headroom;
      wallTop = options.height !== undefined && options.height > 0 ? Math.min(room, floor + options.height) : room;
      if (wall <= 0 || wallTop - floor - plate < MIN_INSERT_WALL_HEIGHT) return { error: "tooSmall" };
    } else {
      // Dividers stand 3 mm high at least: looked for a little above the floor, clear of its rounded edges where they are small.
      const probe = Math.min(floor + 1.5, (floor + rim) / 2);
      const walls = wallsAt(probe);
      if (walls.area() < MIN_AREA) return { error: "noDividers" };
      // Their top: the highest height at which there are still dividers.
      let standing = probe;
      let above = top + FOUND;
      while (above - standing > FOUND) {
        const middle = (above + standing) / 2;
        if (middle < top && wallsAt(middle).area() >= walls.area() * 0.5) standing = middle;
        else above = middle;
      }
      wallTop = Math.min(top, above);
      if (wallTop - floor <= plate + 0.5) return { error: "tooSmall" };
      // The dividers seen from above, taken high up: near the floor a rounded edge of the box hides their ends.
      section = wallsAt(floor + plate + 0.75 * (wallTop - floor - plate));
    }
    // On rails it goes in at the mouth: a box narrower at its open top than the drawer is wide does not narrow it, for the
    // rails go by the drawer's own height.
    if (rails && !slid && wallTop < rim) {
      const wide = freeAt(wallTop - FOUND);
      if (keep(wide.subtract(freeAt(rim - FOUND))).area() > wide.area() * 0.003) slid = true;
    }
    // The heights the insert is cut to the opening at: close together near the floor, where its edges may be rounded,
    // then in quarters up to the dividers' top; the plate's top is one of them.
    const steps = new Set<number>([0.05, 0.4, plate, 1.2, 1.6, 2.4, 3.2, 4.5, 6].filter((step) => floor + step < wallTop - 0.05).map((step) => Math.round((floor + step) * 1000) / 1000));
    for (const share of [0.25, 0.5, 0.75]) steps.add(Math.round((floor + plate + share * (wallTop - floor - plate)) * 1000) / 1000);
    // The insert's own wall round the compartments: up to the room a lid's lip needs below the box's rim, no higher than
    // the dividers, and not at all where that leaves too little. The dividers stand on above it as high as they are, so
    // the lid's lips go down beside them and each compartment is closed from its neighbours as with fixed dividers.
    const rimTop = Math.min(wallTop, headroom);
    const rimmed = wall > 0 && rimTop - floor - plate >= MIN_INSERT_WALL_HEIGHT;
    if (rimmed && rimTop < wallTop - 0.05) steps.add(rimTop);
    const heights = [...steps].sort((a, b) => b - a);
    // From the rim down: what is open at a height and at every height above it, so what goes down into the box.
    // Under a closed top the tray slides in at the side, so only the heights it stands at count: rounded edges where the
    // top meets the walls, above its wall, do not narrow it.
    let free = slid ? freeAt(wallTop - FOUND) : wayOut(atRim, rim);
    if (!slid && wallTop < rim) free = keep(free.intersect(freeAt(wallTop - FOUND)));
    // A tray that rests on a ledge passes every ledge above it on its way in: the way down to each height is looked at
    // as well. Only the way above a height narrows what stands there, so a box that is wider at the top than lower down
    // keeps its tray as wide as it is up there, and a ledge below a height does not narrow it.
    const levels: { z: number; free: CrossSection }[] = [];
    let passed = slid ? wallTop : rim;
    for (const z of heights) {
      if (plain) for (let at = passed - TRAY_WAY_STEP; at > Math.max(z, floor + plate); at -= TRAY_WAY_STEP) free = keep(free.intersect(freeAt(at)));
      free = keep(free.intersect(freeAt(z)));
      levels.push({ z, free });
      passed = Math.min(passed, z);
    }
    if (rails) {
      const narrowest = free;
      levels.forEach((level) => {
        level.free = narrowest;
      });
    }
    if (plain && (rails || options.front || (options.knob && options.knob !== "knob" && options.knob !== "bar"))) {
      // The same outline laid slab on slab came out of a turned box with hairs between the slabs, an open mesh to Check
      // print and to the STEP file: heights with one outline make one slab, the plate and the wall above it. The trays
      // there were before keep theirs as they are.
      const kept: typeof levels = [];
      for (const { z: looked, free: own } of levels) {
        // The plate's top itself: the heights are rounded, and a hair above it the plate became part of the wall.
        const z = Math.abs(looked - floor - plate) < 2e-3 ? floor + plate : looked;
        const above = kept[kept.length - 1];
        const same = above !== undefined && keep(above.free.subtract(own)).area() < SAME_OUTLINE;
        const inPlate = z < floor + plate;
        if (same && (above.z < floor + plate) === inPlate) above.z = z;
        else kept.push({ z, free: same ? above.free : keep(own.simplify(RAIL_OUTLINE_HAIR)) });
      }
      levels.splice(0, levels.length, ...kept);
    }
    // Slabs from each height up to the one above it, each with the outline that is free at its own foot.
    const slabs: ManifoldSolid[] = [];
    const outlines: { low: number; outline: CrossSection }[] = [];
    const prism = (area: CrossSection, low: number, high: number) => keep(keep(area.extrude(high - low)).translate([0, 0, low]));
    levels.forEach((level, index) => {
      const upper = index === 0 ? wallTop : levels[index - 1].z;
      const lowest = index === levels.length - 1;
      const outline = keep(level.free.offset(-play, "Round", 2, 48));
      if (outline.area() < MIN_AREA) return;
      // The lowest slab stands on the floor itself; the others reach a little into the one below.
      const low = lowest ? floor : level.z - BITE;
      // Above the plate: the dividers, and round them the insert's own wall, a ring along its outline, as far up as it goes.
      const ring = rimmed && upper <= rimTop + 1e-6 ? keep(outline.subtract(keep(outline.offset(-wall, "Miter", 2, 48)))) : null;
      const standing = section ? keep(outline.intersect(section)) : null;
      const area = upper <= floor + plate + (today ? HEIGHT_ROUNDED : 1e-6) ? outline : ring && standing ? keep(standing.add(ring)) : ring ?? standing;
      if (!area || area.area() < 0.01) return;
      slabs.push(prism(area, low, upper));
      outlines.push({ low, outline });
    });
    if (!slabs.length) return { error: "tooSmall" };
    if (rails === "sides") {
      if (!way) return { error: "railNoRoom" };
      const size = clampShellRailSize(options.railSize);
      // The height Hollow set the rails for: it knows of no lid but an ordinary one.
      const planned = Math.round(Math.min(roofed ? ceiling - SHELL_INSERT_ROOF_ROOM : top - SHELL_INSERT_LID_ROOM, overhead === null ? Infinity : overhead - SHELL_INSERT_ROOF_ROOM) * 1000) / 1000;
      const rail = shellSideRail(size, (options.height !== undefined && options.height > 0 ? Math.min(planned, floor + options.height) : planned) - open);
      const tan: [number, number] = [-way[1], way[0]];
      const reachOf = (area: CrossSection) => area.toPolygons().flat().map(([x, y]) => x * tan[0] + y * tan[1]);
      const body = outlines[outlines.length - 1].outline;
      const reaches = reachOf(body);
      const [low, high] = [Math.min(...reaches), Math.max(...reaches)];
      // Without the hairs a turned box leaves along its walls.
      const hair = 0.1;
      const slopeAt = (outward: number, z: number) => z - hair - Math.max(...reachOf(keep(freeAt(z).offset(-hair, "Miter", 2, 48))).map((reach) => outward * reach));
      // One body for both sides where their rails lie alike.
      const blocks = new Map<string, { strip: CrossSection; body: ManifoldSolid }>();
      for (const [edge, outward] of [[low, -1], [high, 1]] as const) {
        // The rail's upper slope rises at 45 degrees: height less reach is the same all along it, `slope`. `over` is the
        // height it begins at over the drawer's wall, less the play.
        let over = rail ? open + rail.high : null;
        let runnerTop = rail ? open + rail.runnerTop : 0;
        const slope = over === null ? 0 : over - play - outward * edge;
        if (over === null || [0.25, 0.75].some((share) => !(Math.abs(slopeAt(outward, over! + share * size) - slope) <= FOUND * 2))) {
          const found = sideRailSlope((z) => slopeAt(outward, z), open + FOUND, ceiling);
          if (!found) return { error: "railNoRoom" };
          over = found.slope + outward * edge + play;
          runnerTop = found.high + size + SHELL_RAIL_LAND;
        }
        // A deeper lid lowers the drawer's wall, and the runner ends with it.
        const cut = runnerTop > wallTop + 0.05;
        if (cut) runnerTop = wallTop;
        const full = cut ? runnerTop - 0.1 : over + size + 0.1;
        if (runnerTop - over < MIN_SHELL_RAIL_SIZE) return { error: "railNoRoom" };
        // Where the runner begins at the drawer's wall, its slope lies on the rail's, a hair above it.
        const foot = over - play + 0.03;
        const key = `${foot} ${full} ${runnerTop}`;
        let made = blocks.get(key);
        if (!made) {
          const room = keep(keep(freeAt(runnerTop - 0.1)).intersect(freeAt(full)));
          // Past the drawer's own walls, and a little into them.
          const strip = keep(keep(room.offset(-play, "Round", 2, 48)).subtract(keep(body.offset(-Math.min(wall, 1) * 0.6, "Miter", 2, 48))));
          made = { strip, body: prism(strip, Math.max(foot - 1, floor), runnerTop) };
          blocks.set(key, made);
        }
        let block = made.body;
        // Where the back wall or the open side leans, the runner is no longer at its top than the box is at its foot.
        const lengths = (area: CrossSection) => area.toPolygons().flat().map(([x, y]) => x * way![0] + y * way![1]);
        const [own, below] = [lengths(made.strip), lengths(keep(freeAt(foot + 0.1).offset(-play, "Round", 2, 48)))];
        if (own.length && below.length) {
          if (Math.max(...own) > Math.max(...below) + 0.01) block = keep(block.trimByPlane([-way[0], -way[1], 0], -Math.max(...below)));
          if (Math.min(...own) < Math.min(...below) - 0.01) block = keep(block.trimByPlane([way[0], way[1], 0], Math.min(...below)));
        }
        const half = keep(block.trimByPlane([outward * tan[0], outward * tan[1], 0], outward * edge - 0.6 * Math.min(wall, 1)));
        // What lies above the plane that rises at 45 degrees from the wall's foot outwards.
        slabs.push(keep(half.trimByPlane([-outward * tan[0] * Math.SQRT1_2, -outward * tan[1] * Math.SQRT1_2, Math.SQRT1_2], (foot - outward * edge) * Math.SQRT1_2)));
      }
    }
    let cutter: ManifoldSolid | null = null;
    // The side the tray is pulled out at: where its outline reaches the box's own face, the play less.
    let side: ShellInsertSide | null = null;
    let knobSize = 0;
    if (sideOpen) {
      const middle = (floor + wallTop) / 2;
      const outline = (outlines.find((entry) => entry.low <= middle) ?? outlines[outlines.length - 1]).outline;
      const own = outline.bounds();
      const reach = play + 0.1;
      // The frame here has the scene's front (+z) at -y.
      side = own.min[1] <= bounds.min[1] + reach ? "front" : own.max[0] >= bounds.max[0] - reach ? "right" : own.max[1] >= bounds.max[1] - reach ? "back" : own.min[0] <= bounds.min[0] + reach ? "left" : null;
      if (options.knob || options.front) {
        if (!side && !way) return { error: options.knob ? "knobClosed" : "frontClosed" };
        // A rotated box has no axis-aligned outer face matching the AABB, so use the detected outward direction `way`.
        let outDir: [number, number];
        let along: number;
        let at: [number, number];
        // Turned by a degree or two the outline still reaches the bounds' face: a handle of before stands along the axis
        // then, as it always did, while a front, and all that came with it, stands along the box.
        const axisOut: [number, number] | null = side === "front" ? [0, -1] : side === "right" ? [1, 0] : side === "back" ? [0, 1] : side === "left" ? [-1, 0] : null;
        const turned = axisOut !== null && way !== null && axisOut[0] * way[0] + axisOut[1] * way[1] < 1 - 1e-7;
        const square = turned && (options.front || rails || (options.knob !== "knob" && options.knob !== "bar")) ? null : side;
        if (square) {
          outDir = axisOut!;
          along = side === "front" || side === "back" ? own.max[0] - own.min[0] : own.max[1] - own.min[1];
          at = side === "front" ? [(own.min[0] + own.max[0]) / 2, own.min[1]] : side === "back" ? [(own.min[0] + own.max[0]) / 2, own.max[1]] : side === "right" ? [own.max[0], (own.min[1] + own.max[1]) / 2] : [own.min[0], (own.min[1] + own.max[1]) / 2];
        } else {
          outDir = way!;
          const tan: [number, number] = [-outDir[1], outDir[0]];
          let maxOut = -Infinity;
          let minTan = Infinity;
          let maxTan = -Infinity;
          let faceMinTan = Infinity;
          let faceMaxTan = -Infinity;
          const pts = outline.toPolygons().flat();
          for (const [px, py] of pts) {
            const pOut = px * outDir[0] + py * outDir[1];
            const pTan = px * tan[0] + py * tan[1];
            if (pOut > maxOut) maxOut = pOut;
            if (pTan < minTan) minTan = pTan;
            if (pTan > maxTan) maxTan = pTan;
          }
          for (const [px, py] of pts) {
            const pOut = px * outDir[0] + py * outDir[1];
            if (pOut >= maxOut - 0.15) {
              const pTan = px * tan[0] + py * tan[1];
              if (pTan < faceMinTan) faceMinTan = pTan;
              if (pTan > faceMaxTan) faceMaxTan = pTan;
            }
          }
          const midTan = Number.isFinite(faceMinTan) && Number.isFinite(faceMaxTan) ? (faceMinTan + faceMaxTan) / 2 : (minTan + maxTan) / 2;
          along = Number.isFinite(faceMinTan) && Number.isFinite(faceMaxTan) && faceMaxTan - faceMinTan > 1 ? faceMaxTan - faceMinTan : maxTan - minTan;
          at = [outDir[0] * maxOut + tan[0] * midTan, outDir[1] * maxOut + tan[1] * midTan];
        }
        // Out along +z becomes the front (-y), then what is made is turned to the side it stands at and set there.
        const angleDeg = square ? (side === "front" ? 0 : side === "right" ? 90 : side === "back" ? 180 : 270) : (Math.atan2(outDir[0], -outDir[1]) * 180) / Math.PI;
        const placed = (body: ManifoldSolid, spot: [number, number], height: number) => keep(keep(keep(body.rotate([90, 0, 0])).rotate([0, 0, angleDeg])).translate([spot[0], spot[1], height]));
        // Where the handle stands: on the tray's own wall, or on the front before it.
        let [handleLow, handleHigh] = [floor, wallTop];
        let depthIn = wall;
        let edge = along;
        if (options.front) {
          // The box may lean, or carry something in its face: the front stays clear of it from its foot to its top.
          const turnedTo = (solid: ManifoldSolid) => {
            const standing = keep(solid.trimByPlane([0, 0, 1], floor));
            return keep((frontTop < top ? keep(standing.trimByPlane([0, 0, -1], -frontTop)) : standing).rotate([0, 0, -angleDeg])).boundingBox();
          };
          const whole = turnedTo(box);
          const reach = { out: Math.max(-whole.min[1], more ? -turnedTo(more).min[1] : -Infinity), left: whole.min[0], right: whole.max[0] };
          const made = drawerFront(runtime, keep, options.front, { outDir, at, along, wall, floor, top: frontTop, trayTop: Math.min(wallTop, frontTop), box: keep(cutAt(middle).hull()), reach });
          slabs.push(placed(made.body, made.at, floor));
          let joint = placed(made.joint, made.at, floor);
          if (more) {
            // The block between the two stays clear of what stands beside the drawer's way out, as the drawer itself does.
            const foot = keep(joint.project());
            const taken: CrossSection[] = [];
            for (let z = floor + 0.1; z < wallTop; z += HARDWARE_STEP) {
              const without = wayOut(foot, z, way, false);
              const lost = keep(without.subtract(wayOut(foot, z)));
              if (lost.area() > 0.01) taken.push(lost);
            }
            if (taken.length) joint = keep(joint.subtract(prism(keep(keep(runtime.CrossSection.union(taken)).offset(play, "Miter", 2, 48)), floor - 1, wallTop + 1)));
          }
          slabs.push(joint);
          at = made.handleAt;
          along = made.along;
          edge = made.width;
          handleHigh = frontTop;
          depthIn = made.depth + wall;
        }
        if (options.knob) {
          knobSize = shellInsertKnobSize(options.knobSize, handleHigh - handleLow);
          if (knobSize <= 0) return { error: "knobNoRoom" };
          const spot = (handleLow + handleHigh) / 2;
          if (options.knob === "notch") {
            // Half a disc out of the upper edge, through the front and the tray's wall behind it, no deeper than half its height.
            knobSize = Math.min(knobSize, Math.floor((handleHigh - handleLow) * 5) / 10, Math.floor((edge / 2 - 2) * 10) / 10);
            if (knobSize < MIN_NOTCH) return { error: "knobNoRoom" };
            const disc = keep(keep(runtime.Manifold.cylinder(depthIn + 3, knobSize, knobSize, 64)).translate([0, 0, -depthIn - 1]));
            cutter = placed(disc, at, handleHigh);
          } else {
            slabs.push(placed(drawerHandle(runtime, keep, options.knob, { size: knobSize, along, wall, foot: handleLow - spot }), at, spot));
          }
        }
      }
    }
    const whole = keep(runtime.Manifold.union(slabs));
    const joined = cutter ? keep(whole.subtract(cutter)) : whole;
    // In one piece with its plate: a wall the box's rounded floor would leave standing apart is no part of it.
    const pieces = joined.decompose().map((piece) => keep(piece)).sort((a, b) => b.volume() - a.volume());
    if (!pieces.length || pieces[0].volume() < 1) return { error: "tooSmall" };
    // Fitted to a turned box, the parts meet a few ten-thousandths of a millimetre apart, and the STEP file wants whole faces.
    const straight = fitted && way && Math.min(Math.abs(way[0]), Math.abs(way[1])) > 1e-6 ? straightened(runtime, keep, pieces[0], (Math.atan2(way[0], -way[1]) * 180) / Math.PI) : pieces[0];
    const insert = straight.transform(UP_TO_SCENE);
    // `rim`: how high the insert's own wall stands over the box's floor; 0 without one.
    return { insert, plate, height: wallTop - floor, play, rim: rimmed ? rimTop - floor : 0, side, knob: knobSize, roofed };
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}
