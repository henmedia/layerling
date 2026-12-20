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
/** The insert's own wall stands at least this high over its plate, in mm; lower, it is left out. */
const MIN_INSERT_WALL_HEIGHT = 2;
/** A tray without dividers is at least this high in all, in mm: its plate and the least of a wall. */
export const MIN_SHELL_TRAY_HEIGHT = 3;
/** How far apart a plain tray's way down into the box is looked at, in mm, so that no ledge above it is missed. */
const TRAY_WAY_STEP = 1;

/** What a tray is pulled out by: a round knob, or a grip bar across its front. */
export type ShellInsertKnobKind = "knob" | "bar";
export const SHELL_INSERT_KNOB_KINDS: readonly ShellInsertKnobKind[] = ["knob", "bar"];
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

export type ShellInsertError = "notOpen" | "noDividers" | "tooSmall" | "lipped" | "knobClosed" | "knobNoRoom";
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
 * box's floor, on a shelf ledge whose top is that high, or on the floor itself. A box open at one side as well is
 * closed there by the tray's own wall; `knob` puts a knob or a grip bar of `knobSize` on that wall, and is refused in a
 * box that is closed all round, where it would stand in the box's wall. A box closed at the top and open at one side
 * only takes a plain tray as well, which stands up to `SHELL_INSERT_ROOF_ROOM` below the top's underside (`roofed`).
 */
export function shellInsertForSolids(runtime: ManifoldToplevel, divided: ManifoldSolid, smooth: ManifoldSolid, options: { play?: number; plate?: number; also?: ManifoldSolid | null; wall?: number; lidRoom?: number; plain?: boolean; height?: number; seat?: number; knob?: ShellInsertKnobKind; knobSize?: number } = {}): ShellInsertResult {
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
    // A box open at a side as well as the top has no closed wall round its inside: what is open is then taken from the
    // hull of its walls, which closes the open side along the box's face.
    let sideOpen = false;
    let cavity: CrossSection | null = null;
    const cuts = new Map<number, CrossSection>();
    const cutAt = (z: number) => cuts.get(z) ?? cuts.set(z, keep(box.slice(z))).get(z)!;
    /** What is open at a height: inside the body's outline, and no body. */
    const openingAt = (z: number) => {
      const cut = cutAt(z);
      let open = keep((sideOpen ? keep(cut.hull()) : filled(cut)).subtract(cut));
      // The hull takes in hollows of the walls' outside as well, which are no part of the box's inside.
      if (cavity) {
        const inside = cavity;
        const own = open.decompose().map((part) => keep(part)).filter((part) => keep(part.intersect(inside)).area() > 0.01);
        open = keep(runtime.CrossSection.union(own));
      }
      return more ? keep(open.subtract(keep(more.slice(z)))) : open;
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
    // The floor: the lowest height at which the box is open, found between the bottom and the rim.
    let closed = bottom;
    let open = ceiling;
    while (open - closed > FOUND) {
      const middle = (open + closed) / 2;
      if (openingAt(middle).area() >= MIN_AREA) open = middle;
      else closed = middle;
    }
    // Where the insert lies: on the box's floor, or a plain tray on the shelf ledge that high above it.
    const floor = open + (plain ? Math.max(0, options.seat ?? 0) : 0);
    // The way a drawer comes out: across a side of the walls' hull that has no wall behind it, whichever way the box is
    // turned. A hollow in a closed wall's outside is such a side too; the mouth is the one that lets the most out. Looked
    // for halfway up first, and where a strip or lip closes the walls round there, lower and higher.
    let way: [number, number] | null = null;
    const span = 2 * Math.hypot(bounds.max[0] - bounds.min[0], bounds.max[1] - bounds.min[1]);
    /** What of `opening` at a height can move out towards `towards` with no wall in its way. */
    const wayOut = (opening: CrossSection, z: number, towards: [number, number] | null = way) => {
      if (!towards) return opening;
      const [dx, dy] = [towards[0] * span, towards[1] * span];
      const walls = more ? keep(cutAt(z).add(keep(more.slice(z)))) : cutAt(z);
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
      if (blockedAt(foot)) return { error: "lipped" };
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
    // Under a closed top or such a lip the tray slides in level, so only the heights it stands at count.
    const slid = roofed || overhead !== null;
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
      const area = upper <= floor + plate + 1e-6 ? outline : ring && standing ? keep(standing.add(ring)) : ring ?? standing;
      if (!area || area.area() < 0.01) return;
      slabs.push(prism(area, low, upper));
      outlines.push({ low, outline });
    });
    if (!slabs.length) return { error: "tooSmall" };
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
      if (options.knob) {
        if (!side && !way) return { error: "knobClosed" };
        knobSize = shellInsertKnobSize(options.knobSize, wallTop - floor);
        if (knobSize <= 0) return { error: "knobNoRoom" };
        // A rotated box has no axis-aligned outer face matching the AABB, so use the detected outward direction `way`.
        let outDir: [number, number];
        let along: number;
        let at: [number, number];
        if (side) {
          outDir = side === "front" ? [0, -1] : side === "right" ? [1, 0] : side === "back" ? [0, 1] : [-1, 0];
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
        const half = knobSize / 2;
        const neck = knobNeck(knobSize);
        const reachOut = shellInsertKnobReach(knobSize);
        // Reaching into the tray's wall, so the two are one body; no further than the wall is thick.
        const root = Math.max(BITE, Math.min(wall, 1) * 0.6);
        // Half the knob's section, from its middle outwards and from the wall forwards: the neck, widening at 45 degrees
        // to the full size, then the straight front with its edge broken.
        const profile: [number, number][] = [[0, -root], [neck, -root], [neck, 0], [half, half - neck], [half, reachOut - KNOB_CHAMFER], [half - KNOB_CHAMFER, reachOut], [0, reachOut]];
        let body: ManifoldSolid;
        if (options.knob === "bar") {
          // A bar: the whole section, both halves, drawn out along the wall. It leaves the corners of the tray free.
          // Never wider than the tray itself, or its ends would reach into the box's side walls and the tray would not go in.
          const width = Math.min(along, Math.max(knobSize, Math.min(knobSize * KNOB_BAR_WIDTH, along - 2 * (wall + 2))));
          const whole = keep(new runtime.CrossSection([[...profile.map(([across, out]) => [out, across] as [number, number]), ...profile.slice(1, -1).reverse().map(([across, out]) => [out, -across] as [number, number])].reverse()], "Positive"));
          // Drawn out along z, then turned so that it runs along x, stands up along y and points out along +z.
          body = keep(keep(keep(whole.extrude(width)).translate([0, 0, -width / 2])).rotate([0, -90, 0]));
        } else {
          // Turned round its middle, which is the z axis of the body made: the knob points out along +z.
          body = keep(keep(new runtime.CrossSection([profile], "Positive")).revolve(64));
        }
        // Out along +z becomes the front (-y), then the knob is turned to the side it stands at and set on the wall's middle.
        const angleDeg = side ? (side === "front" ? 0 : side === "right" ? 90 : side === "back" ? 180 : 270) : (Math.atan2(outDir[0], -outDir[1]) * 180) / Math.PI;
        const turned = keep(keep(body.rotate([90, 0, 0])).rotate([0, 0, angleDeg]));
        slabs.push(keep(turned.translate([at[0], at[1], middle])));
      }
    }
    const joined = keep(runtime.Manifold.union(slabs));
    // In one piece with its plate: a wall the box's rounded floor would leave standing apart is no part of it.
    const pieces = joined.decompose().map((piece) => keep(piece)).sort((a, b) => b.volume() - a.volume());
    if (!pieces.length || pieces[0].volume() < 1) return { error: "tooSmall" };
    const insert = pieces[0].transform(UP_TO_SCENE);
    // `rim`: how high the insert's own wall stands over the box's floor; 0 without one.
    return { insert, plate, height: wallTop - floor, play, rim: rimmed ? rimTop - floor : 0, side, knob: knobSize, roofed };
  } finally {
    Array.from(new Set(created)).forEach((value) => value.delete?.());
  }
}
