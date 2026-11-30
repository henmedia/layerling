import type { CrossSection, ManifoldToplevel, Mat4 } from "manifold-3d";
import type { ManifoldSolid } from "@/lib/editorMeshCore";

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
/** The insert's own wall stands at least this high over its plate, in mm; lower, it is left out. */
const MIN_INSERT_WALL_HEIGHT = 2;
/** A tray without dividers is at least this high in all, in mm: its plate and the least of a wall. */
export const MIN_SHELL_TRAY_HEIGHT = 3;
/** How far apart a plain tray's way down into the box is looked at, in mm, so that no ledge above it is missed. */
const TRAY_WAY_STEP = 1;

export type ShellInsertError = "notOpen" | "noDividers" | "tooSmall";
export type ShellInsertResult = { insert: ManifoldSolid; plate: number; height: number; play: number; rim: number } | { error: ShellInsertError };

const SCENE_TO_UP: Mat4 = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0, 0, 0, 0, 1];
const UP_TO_SCENE: Mat4 = [1, 0, 0, 0, 0, 0, -1, 0, 0, 1, 0, 0, 0, 0, 0, 1];
/** An opening or a wall's section smaller than this, in mm², is none. */
const MIN_AREA = 1;
/** Slabs reach this far into the one below, so they are joined and do not merely touch. */
const BITE = 0.02;
/** How finely the floor and the dividers' top are found, in mm. */
const FOUND = 0.02;

type Kept = { delete?: () => void };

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
 * box's floor, on a shelf ledge whose top is that high, or on the floor itself.
 */
export function shellInsertForSolids(runtime: ManifoldToplevel, divided: ManifoldSolid, smooth: ManifoldSolid, options: { play?: number; plate?: number; also?: ManifoldSolid | null; wall?: number; lidRoom?: number; plain?: boolean; height?: number; seat?: number } = {}): ShellInsertResult {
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
    const more = options.also ? keep(options.also.transform(SCENE_TO_UP)) : null;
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
    /** What is open at a height: inside the body's outline, and no body. */
    const openingAt = (z: number) => {
      const cut = keep(box.slice(z));
      const open = keep(filled(cut).subtract(cut));
      return more ? keep(open.subtract(keep(more.slice(z)))) : open;
    };
    const atRim = openingAt(rim);
    if (atRim.area() < MIN_AREA) return { error: "notOpen" };
    // The floor: the lowest height at which the box is open, found between the bottom and the rim.
    let closed = bottom;
    let open = rim;
    while (open - closed > FOUND) {
      const middle = (open + closed) / 2;
      if (openingAt(middle).area() >= MIN_AREA) open = middle;
      else closed = middle;
    }
    // Where the insert lies: on the box's floor, or a plain tray on the shelf ledge that high above it.
    const floor = open + (plain ? Math.max(0, options.seat ?? 0) : 0);
    // The dividers at a height: what the box with dividers has there and the box without has not. Where the two bodies'
    // walls differ by a facet, slivers of it lie in the wall, outside the insert's outline, which cuts them away.
    const wallsAt = (z: number) => keep(keep(walled.slice(z)).subtract(keep(box.slice(z))));
    let wallTop: number;
    let section: CrossSection | null = null;
    if (plain) {
      // A tray has no dividers to take its height from: as high as it is set, and no higher than where a lid's lip begins.
      const room = Math.round((top - lidRoom) * 1000) / 1000;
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
    // The heights the insert is cut to the opening at: close together near the floor, where its edges may be rounded,
    // then in quarters up to the dividers' top; the plate's top is one of them.
    const steps = new Set<number>([0.05, 0.4, plate, 1.2, 1.6, 2.4, 3.2, 4.5, 6].filter((step) => floor + step < wallTop - 0.05).map((step) => Math.round((floor + step) * 1000) / 1000));
    for (const share of [0.25, 0.5, 0.75]) steps.add(Math.round((floor + plate + share * (wallTop - floor - plate)) * 1000) / 1000);
    // The insert's own wall round the compartments: up to the room a lid's lip needs below the box's rim, no higher than
    // the dividers, and not at all where that leaves too little. The dividers stand on above it as high as they are, so
    // the lid's lips go down beside them and each compartment is closed from its neighbours as with fixed dividers.
    const rimTop = Math.min(wallTop, Math.round((top - lidRoom) * 1000) / 1000);
    const rimmed = wall > 0 && rimTop - floor - plate >= MIN_INSERT_WALL_HEIGHT;
    if (rimmed && rimTop < wallTop - 0.05) steps.add(rimTop);
    const heights = [...steps].sort((a, b) => b - a);
    // From the rim down: what is open at a height and at every height above it, so what goes down into the box.
    let free = atRim;
    if (wallTop < rim) free = keep(free.intersect(openingAt(wallTop - FOUND)));
    // A tray that rests on a ledge passes every ledge above it on its way in: the whole way down is looked at.
    if (plain) for (let z = rim - TRAY_WAY_STEP; z > floor + plate; z -= TRAY_WAY_STEP) free = keep(free.intersect(openingAt(z)));
    const levels: { z: number; free: CrossSection }[] = [];
    for (const z of heights) {
      free = keep(free.intersect(openingAt(z)));
      levels.push({ z, free });
    }
    // Slabs from each height up to the one above it, each with the outline that is free at its own foot.
    const slabs: ManifoldSolid[] = [];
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
      const area = upper <= floor + plate + 1e-6 ? outline : ring && standing ? keep(standing.add(ring)) : ring ?? standing;
      if (!area || area.area() < 0.01) return;
      slabs.push(prism(area, low, upper));
    });
    if (!slabs.length) return { error: "tooSmall" };
    const joined = keep(runtime.Manifold.union(slabs));
    // In one piece with its plate: a wall the box's rounded floor would leave standing apart is no part of it.
    const pieces = joined.decompose().map((piece) => keep(piece)).sort((a, b) => b.volume() - a.volume());
    if (!pieces.length || pieces[0].volume() < 1) return { error: "tooSmall" };
    const insert = pieces[0].transform(UP_TO_SCENE);
    // `rim`: how high the insert's own wall stands over the box's floor; 0 without one.
    return { insert, plate, height: wallTop - floor, play, rim: rimmed ? rimTop - floor : 0 };
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}
