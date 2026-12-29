/**
 * Building bricks: a generator for clamping bricks of the common stud system, so a design can grow a plate, a brick, a
 * baseplate or a sloped roof brick that clicks onto the bricks people already have. One kind (`brick`) builds every type
 * from its measures in studs; the library's section "Building bricks" holds a starting entry for each type
 * (BRICK_LIBRARY_ENTRIES), and the panel then sets the size, the height, the studs and the fit.
 *
 * The measures are the ones the system has used since the patents on it ran out: a grid of 8 mm between studs, a plate
 * 3.2 mm high and a brick three plates (9.6 mm), studs 4.8 mm across and 1.8 mm high, a gap of 0.1 mm on every side so
 * neighbours do not rub, walls 1.2 mm and a top 1 mm thick, and underneath tubes 6.51 mm across between every four studs
 * (or thin pins in a row one stud wide) that grip the studs of the part below. The large scale doubles all of it (bricks
 * for small hands), the mini scale halves it, and the free scale takes any distance between studs (brickPitch), for a
 * giant brick to make something of (Discussion #3095). Only plain geometric parts are made: no lettering on the studs and
 * no names of a maker. The one figure (brickFigurePlan, and brickMovingFigurePlan in parts to click
 * together) is a design of its own, not a copy of a toy figure.
 *
 * The part stands as it prints: the studs up, its length (studs along) on x and its width (studs across) on z, the
 * bottom at y = 0. A sloped side falls towards the front (+z). The box follows the settings (brickNaturalSize); a box
 * dragged, scaled or typed takes the nearest whole studs and plates (brickResize.ts), so the part is not stretched. At
 * the free scale it keeps its studs and plates instead and becomes larger or smaller as a whole.
 *
 * This module only does the arithmetic; the body is built by brickGeometry.ts.
 */

import { normalizeBoreRotation } from "@/lib/shaftBore";

export type BrickType = "block" | "slope" | "invertedSlope" | "ridge" | "round" | "cone" | "corner" | "pinHole" | "arch" | "window" | "door" | "fence" | "axle" | "pin" | "gear" | "wheel" | "hinge" | "axleHole" | "beam" | "crank" | "gutter" | "steps" | "figure" | "movingFigure" | "studHoles" | "undersideHole" | "looseStuds";
export type BrickStuds = "all" | "none" | "center";
export type BrickFixedScale = "normal" | "large" | "mini";
export type BrickScale = BrickFixedScale | "free";

/** Brick types offered for creating and switching shapes in the UI and MCP. */
export const BRICK_TYPES: readonly BrickType[] = ["block", "slope", "invertedSlope", "ridge", "round", "cone", "corner", "pinHole", "arch", "window", "door", "fence", "gear", "wheel", "hinge", "axleHole", "gutter", "steps", "figure", "movingFigure", "studHoles", "undersideHole", "looseStuds"];

/**
 * Legacy types taken out of the library and create lists (Discussion #1865), kept readable and buildable so designs
 * saved before 1.211.0 open, render, export and resize exactly as before.
 */
export const BRICK_LEGACY_TYPES: readonly BrickType[] = ["axle", "pin", "beam", "crank"];

/** All brick types accepted when reading saved designs (offered types plus legacy types). */
export const BRICK_ALL_TYPES: readonly BrickType[] = ["block", "slope", "invertedSlope", "ridge", "round", "cone", "corner", "pinHole", "arch", "window", "door", "fence", "axle", "pin", "gear", "wheel", "hinge", "axleHole", "beam", "crank", "gutter", "steps", "figure", "movingFigure", "studHoles", "undersideHole", "looseStuds"];

/**
 * The parts that turn and join, for the pin-hole bricks: a gear and a wheel (offered), plus the legacy cross axle, pin,
 * beam with pin holes and crank kept for saved designs (Discussion #1865). They have no studs and no hollow; a gear and
 * a wheel are as wide as they are long, an axle, a pin, a beam and a crank one stud.
 */
export type BrickMotionType = "axle" | "pin" | "gear" | "wheel" | "beam" | "crank";
export function brickIsMotionPart(type: BrickType): type is BrickMotionType {
  return type === "axle" || type === "pin" || type === "gear" || type === "wheel" || type === "beam" || type === "crank";
}

/**
 * The adapters that make any shape of one's own fit on bricks (Discussion #1865): "studHoles" is a hole for each stud of
 * the brick below, "undersideHole" the whole hollow under a plate or brick at once (the tubes and pins stay standing),
 * and "looseStuds" are studs without a brick, to set on a flat top. They are no bricks of their own: the first two are
 * holes to group with the shape, the third is joined to it.
 */
export type BrickAdapterType = "studHoles" | "undersideHole" | "looseStuds";
export function brickIsAdapter(type: BrickType): type is BrickAdapterType {
  return type === "studHoles" || type === "undersideHole" || type === "looseStuds";
}

/** The adapters that are taken out of a shape, so they start as holes. */
export function brickIsCutter(type: BrickType): boolean {
  return type === "studHoles" || type === "undersideHole";
}

/** The little figure, in one piece or in parts whose head and arms move once they are clicked in (Discussion #3085). */
export function brickIsFigure(type: BrickType): boolean {
  return type === "figure" || type === "movingFigure";
}

/** The parts that only grip the studs below and have none of their own: their one fit is the underside's (Discussion #1865). */
export function brickFitIsUnder(type: BrickType): boolean {
  return brickIsCutter(type) || type === "figure";
}

/** The parts that can stand on pins, and so can have a fit of their own for them: every one with a hollow, not a figure or holes for studs. */
export function brickTakesPins(type: BrickType): boolean {
  return !brickIsMotionPart(type) && !brickIsFigure(type) && type !== "studHoles" && type !== "looseStuds";
}

/** The parts that never carry studs on top: those that turn and join, a fence (its rail is too thin), a gutter, steps, a figure and the adapters. */
export function brickHasNoStuds(type: BrickType): boolean {
  return brickIsMotionPart(type) || type === "fence" || type === "gutter" || type === "steps" || brickIsFigure(type) || brickIsAdapter(type);
}

/** The parts one stud wide whatever the width says: an axle, a pin, a beam, a crank and a figure. */
export function brickIsOneWide(type: BrickType): boolean {
  return type === "axle" || type === "pin" || type === "beam" || type === "crank" || brickIsFigure(type);
}

/** The parts whose height is not set in plates: an axle (as high as wide), a pin (as long as its studs), a beam, and holes for studs and loose studs. */
export function brickHasFixedHeight(type: BrickType): boolean {
  return type === "axle" || type === "pin" || type === "beam" || type === "studHoles" || type === "looseStuds";
}
export const BRICK_STUDS: readonly BrickStuds[] = ["all", "none", "center"];
/** The scales with a measure of their own, which fit the bricks people have. */
export const BRICK_SCALES: readonly BrickFixedScale[] = ["normal", "large", "mini"];
/** Every scale a brick can have: the fixed ones, and "free" with the distance between studs in brickPitch. */
export const BRICK_SCALE_CHOICES: readonly BrickScale[] = [...BRICK_SCALES, "free"];

/** A brick of two by four studs, three plates high, hollow underneath: the one everybody knows. */
export const BRICK_DEFAULTS = {
  brickType: "block" as BrickType,
  brickLength: 4,
  brickWidth: 2,
  brickPlates: 3,
  brickStuds: "all" as BrickStuds,
  brickHollow: true,
  brickScale: "normal" as BrickScale,
  brickPlay: 0,
  brickArm: 1,
};

/**
 * `boreRotation` is the setting the other gears have as well (shaftBore.ts, Discussion #2891): how far a gear's cross hole
 * is turned about its axis, in degrees from +x towards +z. It is there only on a gear that has it turned, so every other
 * brick, and every one saved before, reads as it did. In the same way `brickPitch`, the distance between studs in mm, is
 * there only on a brick of the free scale.
 *
 * `brickPlayUnder` is a fit of its own for the underside (Discussion #1865): a printer can draw studs well at one fit and
 * the tubes and pins that grip the studs below at another. It is there only once someone sets it. Without it the
 * underside follows `brickPlay`, as in every brick saved before.
 *
 * `brickPlayPins` and `brickWall` came with the first test prints (Discussion #1865) and are there only once set, too:
 * the thin pins under a brick one stud wide can want another fit than the tubes, and follow the underside without one.
 * `brickWall` is how thick the walls round the hollow are. It is given in mm at the normal scale and grows with the
 * brick like every other measure, so one value suits bricks of all scales: 1.5 is 3 mm on a large brick.
 */
export type BrickSettings = typeof BRICK_DEFAULTS & { brickV2?: true; boreRotation?: number; brickPlayUnder?: number; brickPlayPins?: number; brickWall?: number; brickPitch?: number };
export type BrickFields = Partial<BrickSettings>;
export type BrickNumberKey = "brickLength" | "brickWidth" | "brickPlates" | "brickPlay" | "brickArm";

/** The setting names, in the order the panel shows them. */
export const BRICK_KEYS = Object.keys(BRICK_DEFAULTS) as (keyof BrickSettings)[];

/** What a change to a brick may set: every brick's settings, and those most do not have: the turn of a gear's cross hole, the own fits of the underside and its pins, a wall thickness and the free scale's distance between studs. */
export const BRICK_CHANGE_KEYS: readonly (keyof BrickSettings)[] = [...BRICK_KEYS, "boreRotation", "brickPlayUnder", "brickPlayPins", "brickWall", "brickPitch"];

/**
 * What each number may be. 48 studs is the largest baseplate there is (384 mm); the height goes to twelve bricks. The play
 * makes studs thinner and the holes wider (positive) or the other way round (negative), to suit a printer.
 */
export const BRICK_LIMITS: Record<BrickNumberKey, { min: number; max: number; whole: boolean }> = {
  brickLength: { min: 1, max: 48, whole: true },
  brickWidth: { min: 1, max: 48, whole: true },
  brickPlates: { min: 1, max: 36, whole: true },
  brickPlay: { min: -0.3, max: 0.5, whole: false },
  brickArm: { min: 1, max: 47, whole: true },
};

/** The system's measures at the normal scale, in mm. */
export const BRICK_PITCH = 8;
/** The distances between studs the free scale takes: from the mini scale's to twenty times the normal one. */
export const BRICK_PITCH_LIMITS = { min: 4, max: 160 } as const;
export const BRICK_PLATE_HEIGHT = 3.2;
export const BRICK_GAP = 0.1;
export const BRICK_STUD_DIAMETER = 4.8;
export const BRICK_STUD_HEIGHT = 1.8;
export const BRICK_WALL_TOUCH = (BRICK_PITCH - BRICK_STUD_DIAMETER) / 2 - BRICK_GAP;
export const BRICK_WALL = 1.2;
/**
 * How thick the walls round the hollow can be set, at the normal scale: from two lines of a 0.4 mm nozzle to 0.3 mm more
 * than BRICK_WALL_TOUCH, where they just touch the studs of the brick below. At the usual 1.2 mm there are 0.3 mm between.
 */
export const BRICK_WALL_LIMITS = { min: 0.8, max: 1.8 } as const;
export const BRICK_TOP = 1;
export const BRICK_TUBE_OUTER = 6.51;
export const BRICK_TUBE_INNER = 4.8;
export const BRICK_PIN_DIAMETER = 3;
/** How deep a hole for a stud is: the stud and a little room over it, so the shape comes to rest on the brick below. */
export const BRICK_STUD_HOLE_DEPTH = 2;
/** A pin hole through a pin-hole brick: 4.8 mm and a little room, 5.8 mm above the bottom, a 6.2 mm seat 0.8 mm deep at each end. */
export const BRICK_HOLE_DIAMETER = 4.9;
export const BRICK_HOLE_HEIGHT = 5.8;
export const BRICK_HOLE_SEAT = 6.2;
export const BRICK_HOLE_SEAT_DEPTH = 0.8;
/** A cross axle: 4.8 mm across, its arms 1.8 mm thick; the cross hole of a gear or wheel a little larger. */
export const BRICK_AXLE_SPAN = 4.8;
export const BRICK_AXLE_ARM = 1.8;
export const BRICK_CROSS_HOLE_SPAN = 4.9;
export const BRICK_CROSS_HOLE_ARM = 2;
/** A pin's collar in its middle, which sits in the seats of two pin-hole bricks side by side. */
export const BRICK_PIN_COLLAR = 6;
/** A fence's pickets and its top rail. */
export const BRICK_PICKET = 1.6;
/** A hinge's knuckles: 4.8 mm across, with a hole for a piece of 1.75 mm filament as the pin, 0.4 mm apart. */
export const BRICK_KNUCKLE = 4.8;
export const BRICK_KNUCKLE_HOLE = 1.9;
export const BRICK_KNUCKLE_GAP = 0.4;

const SCALE_FACTOR: Record<BrickFixedScale, number> = { normal: 1, large: 2, mini: 0.5 };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** One number brought within its limits (whole where it counts studs or plates); anything that is no number gives the default. */
export function normalizeBrickNumber(key: BrickNumberKey, value: unknown): number {
  const fallback = BRICK_DEFAULTS[key];
  if (!finite(value)) return fallback;
  const { min, max, whole } = BRICK_LIMITS[key];
  const clamped = Math.min(max, Math.max(min, value));
  return whole ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

/** The underside's own fit, within the limits of the fit; undefined where none is set and the underside follows it. */
export function normalizeBrickPlayUnder(value: unknown): number | undefined {
  return finite(value) ? normalizeBrickNumber("brickPlay", value) : undefined;
}

/** The wall thickness at the normal scale within its limits, fine enough for a large brick's 0.05 mm; undefined where none is set. */
export function normalizeBrickWall(value: unknown): number | undefined {
  return finite(value) ? Math.round(Math.min(BRICK_WALL_LIMITS.max, Math.max(BRICK_WALL_LIMITS.min, value)) * 1e4) / 1e4 : undefined;
}

export function normalizeBrickType(value: unknown): BrickType {
  return BRICK_ALL_TYPES.includes(value as BrickType) ? (value as BrickType) : BRICK_DEFAULTS.brickType;
}

export function normalizeBrickStuds(value: unknown): BrickStuds {
  return BRICK_STUDS.includes(value as BrickStuds) ? (value as BrickStuds) : BRICK_DEFAULTS.brickStuds;
}

export function normalizeBrickScale(value: unknown): BrickScale {
  return BRICK_SCALE_CHOICES.includes(value as BrickScale) ? (value as BrickScale) : BRICK_DEFAULTS.brickScale;
}

/** The scale the fit test is made at for a brick: a free one is tried at the normal scale, as the fit belongs to the printer. */
export function brickFitTestScale(scale: BrickScale): BrickFixedScale {
  return scale === "free" ? "normal" : scale;
}

/** The free scale's distance between studs within its limits; fine enough that a side typed as 100 mm comes out as 100 mm. */
export function normalizeBrickPitch(value: unknown): number {
  if (!finite(value)) return BRICK_PITCH;
  return Math.round(Math.min(BRICK_PITCH_LIMITS.max, Math.max(BRICK_PITCH_LIMITS.min, value)) * 1e4) / 1e4;
}

/**
 * Every setting of the brick, each within its limits. A round brick and a cone are as wide as they are long; a corner's
 * arm is at most one stud less than the shorter side, so there is a corner left to cut away.
 */
/**
 * A gear has 8 teeth per stud of size, 16 to 48: with 8 its root circle is hardly wider than the cross hole, whose
 * corners would cut through it. A pin is at most 4 studs long.
 */
export const BRICK_GEAR_MIN_SIZE = 2;
export const BRICK_GEAR_MAX_SIZE = 6;
export const BRICK_PIN_MAX_LENGTH = 4;
/**
 * A figure stands on two studs side by side and is 7 plates (a child) to 15 plates high: lower, its arms have no room
 * between shoulder and hip, and higher it would not go through the library's door.
 */
export const BRICK_FIGURE_LENGTH = 2;
export const BRICK_FIGURE_MIN_PLATES = 7;
export const BRICK_FIGURE_MAX_PLATES = 15;

/** What the height in plates may be for this type: the limits of every part, a figure's own narrower ones. */
export function brickPlatesLimits(type: BrickType): { min: number; max: number } {
  if (brickIsFigure(type)) return { min: BRICK_FIGURE_MIN_PLATES, max: BRICK_FIGURE_MAX_PLATES };
  return { min: BRICK_LIMITS.brickPlates.min, max: BRICK_LIMITS.brickPlates.max };
}

export function brickSettings(fields: BrickFields): BrickSettings {
  const type = normalizeBrickType(fields.brickType);
  const length = normalizeBrickNumber("brickLength", fields.brickLength);
  // A crank needs a stud for its axle and one for its handle.
  const lengthOfType = type === "gear"
    ? Math.min(Math.max(length, BRICK_GEAR_MIN_SIZE), BRICK_GEAR_MAX_SIZE)
    : type === "pin"
      ? Math.min(length, BRICK_PIN_MAX_LENGTH)
      : type === "crank"
        ? Math.max(2, length)
        : brickIsFigure(type)
          ? BRICK_FIGURE_LENGTH
          : length;
  const ownWidth = normalizeBrickNumber("brickWidth", fields.brickWidth);
  // Steps need two rows at least, one to step from and one to step onto.
  const width = type === "round" || type === "cone" || type === "gear" || type === "wheel"
    ? lengthOfType
    : brickIsOneWide(type)
      ? 1
      : type === "steps"
        ? Math.max(2, ownWidth)
        : ownWidth;
  const plates = brickPlatesLimits(type);
  const boreRotation = type === "gear" ? normalizeBoreRotation(fields.boreRotation) : 0;
  const under = brickIsMotionPart(type) || type === "looseStuds" ? undefined : normalizeBrickPlayUnder(fields.brickPlayUnder);
  // Pins and walls belong to the hollow: the same parts have both.
  const pins = brickTakesPins(type) ? normalizeBrickPlayUnder(fields.brickPlayPins) : undefined;
  // The usual wall is the same as none set, however it was asked for.
  const givenWall = brickTakesPins(type) ? normalizeBrickWall(fields.brickWall) : undefined;
  const wall = givenWall === BRICK_WALL ? undefined : givenWall;
  const scale = normalizeBrickScale(fields.brickScale);
  const arm = Math.min(normalizeBrickNumber("brickArm", fields.brickArm), Math.max(1, Math.min(length, width) - 1));
  return {
    brickType: type,
    brickLength: lengthOfType,
    brickWidth: width,
    brickPlates: Math.min(plates.max, Math.max(plates.min, normalizeBrickNumber("brickPlates", fields.brickPlates))),
    brickStuds: normalizeBrickStuds(fields.brickStuds),
    brickHollow: typeof fields.brickHollow === "boolean" ? fields.brickHollow : BRICK_DEFAULTS.brickHollow,
    brickScale: scale,
    brickPlay: normalizeBrickNumber("brickPlay", fields.brickPlay),
    brickArm: arm,
    ...(fields.brickV2 === true ? { brickV2: true as const } : {}),
    ...(boreRotation !== 0 ? { boreRotation } : {}),
    ...(under !== undefined ? { brickPlayUnder: under } : {}),
    ...(pins !== undefined ? { brickPlayPins: pins } : {}),
    ...(wall !== undefined ? { brickWall: wall } : {}),
    ...(scale === "free" ? { brickPitch: normalizeBrickPitch(fields.brickPitch) } : {}),
  };
}

/**
 * The measures in mm for this scale and play: the play is taken off studs, tubes and pins and added to the pin holes and
 * the holes for studs. Tubes, pins and holes for studs grip the brick below; they take the underside's own play where
 * one is set, and the pins their own before that. `hollowWall` is the wall round the hollow, which can be set; `wall` is
 * the usual one, for what else is a wall thick (a pin hole's sleeve, the sides of a gutter's channel).
 */
export function brickMeasures(settings: Pick<BrickSettings, "brickScale" | "brickPlay" | "brickPlayUnder" | "brickPlayPins" | "brickWall" | "brickPitch">) {
  const s = settings.brickScale === "free" ? normalizeBrickPitch(settings.brickPitch) / BRICK_PITCH : SCALE_FACTOR[settings.brickScale];
  const play = settings.brickPlay;
  const under = settings.brickPlayUnder ?? play;
  return {
    scale: s,
    pitch: BRICK_PITCH * s,
    plate: BRICK_PLATE_HEIGHT * s,
    gap: BRICK_GAP * s,
    stud: Math.max(0.2, BRICK_STUD_DIAMETER * s - play),
    studHeight: BRICK_STUD_HEIGHT * s,
    studHoleDepth: BRICK_STUD_HOLE_DEPTH * s,
    wall: BRICK_WALL * s,
    hollowWall: (settings.brickWall ?? BRICK_WALL) * s,
    top: BRICK_TOP * s,
    tubeOuter: Math.max(BRICK_TUBE_INNER * s + 0.4 * s, BRICK_TUBE_OUTER * s - under),
    tubeInner: BRICK_TUBE_INNER * s,
    pin: Math.max(0.4, BRICK_PIN_DIAMETER * s - (settings.brickPlayPins ?? under)),
    hole: BRICK_HOLE_DIAMETER * s + play,
    studHole: BRICK_HOLE_DIAMETER * s + under,
    holeHeight: BRICK_HOLE_HEIGHT * s,
    holeSeat: BRICK_HOLE_SEAT * s + play,
    holeSeatDepth: BRICK_HOLE_SEAT_DEPTH * s,
    axleSpan: BRICK_AXLE_SPAN * s - play,
    axleArm: Math.max(0.8 * s, BRICK_AXLE_ARM * s - play / 2),
    crossSpan: BRICK_CROSS_HOLE_SPAN * s + play,
    crossArm: BRICK_CROSS_HOLE_ARM * s + play,
    pinShaft: Math.max(0.4, BRICK_STUD_DIAMETER * s - play),
    collar: BRICK_PIN_COLLAR * s - play,
    collarHeight: 2 * BRICK_HOLE_SEAT_DEPTH * s - 2 * BRICK_GAP * s,
    picket: BRICK_PICKET * s,
    groove: 0.8 * s,
    knuckle: BRICK_KNUCKLE * s,
    knuckleHole: BRICK_KNUCKLE_HOLE * s + play,
    knuckleGap: BRICK_KNUCKLE_GAP * s,
    handle: BRICK_PITCH * s,
  };
}

export type BrickMeasures = ReturnType<typeof brickMeasures>;

/** The cells a part covers, i along its length (x) and j across it (z, 0 at the back): a corner leaves the front right out. */
export function brickCells(settings: BrickSettings): [number, number][] {
  const cells: [number, number][] = [];
  for (let j = 0; j < settings.brickWidth; j += 1) {
    for (let i = 0; i < settings.brickLength; i += 1) {
      if (settings.brickType === "corner" && i >= settings.brickArm && j >= settings.brickArm) continue;
      cells.push([i, j]);
    }
  }
  return cells;
}

/*
 * The plan both bodies are built from: the display mesh (brickGeometry.ts, Manifold) and the exact body for the STEP
 * export, holes and the edge tools (brickSolid.ts). Grid points, tubes and pins lie in the part's plan (x along the
 * length, z across it, the middle at 0).
 */

/** Grid line gx along the length: the line between cells gx - 1 and gx, in mm from the part's middle. */
export function brickGridX(settings: BrickSettings, m: BrickMeasures, gx: number) {
  return -(settings.brickLength * m.pitch) / 2 + gx * m.pitch;
}

/** Grid line gz across the part, as brickGridX. */
export function brickGridZ(settings: BrickSettings, m: BrickMeasures, gz: number) {
  return -(settings.brickWidth * m.pitch) / 2 + gz * m.pitch;
}

/** The grid points where four cells meet inside the part: there a tube stands. */
export function brickTubeSpots(settings: BrickSettings, cells: [number, number][]): [number, number][] {
  const has = new Set(cells.map(([i, j]) => `${i},${j}`));
  const at = (i: number, j: number) => has.has(`${i},${j}`);
  const tubes: [number, number][] = [];
  for (let gz = 1; gz < settings.brickWidth; gz += 1) {
    for (let gx = 1; gx < settings.brickLength; gx += 1) {
      if (at(gx - 1, gz - 1) && at(gx, gz - 1) && at(gx - 1, gz) && at(gx, gz)) tubes.push([gx, gz]);
    }
  }
  return tubes;
}

/** The grid points (half-way along a cell's side) where a thin pin stands: between two cells of a row one stud wide. */
export function brickPinSpots(cells: [number, number][]): [number, number][] {
  const has = new Set(cells.map(([i, j]) => `${i},${j}`));
  const at = (i: number, j: number) => has.has(`${i},${j}`);
  const pins: [number, number][] = [];
  for (const [i, j] of cells) {
    // A pin between this cell and the one to its right, in a row one stud wide.
    if (at(i + 1, j) && !(at(i, j - 1) && at(i + 1, j - 1)) && !(at(i, j + 1) && at(i + 1, j + 1))) pins.push([i + 1, j + 0.5]);
    // And between this cell and the one in front of it, in a column one stud wide.
    if (at(i, j + 1) && !(at(i - 1, j) && at(i - 1, j + 1)) && !(at(i + 1, j) && at(i + 1, j + 1))) pins.push([i + 0.5, j + 1]);
  }
  return pins;
}

/**
 * The pin holes of a pin-hole brick: their middle's height and where they lie along the length (between the studs, one
 * in the middle of a single stud). A part too low for a hole with a little wall above and below it gets none.
 */
export function brickPinHoles(settings: BrickSettings, m: BrickMeasures): { centre: number; xs: number[] } {
  const height = brickBodyHeight(settings);
  // The usual height where the collar seat still leaves a little skin above it, else the middle.
  const centre = m.holeHeight + m.holeSeat / 2 + 0.2 * m.scale <= height ? m.holeHeight : height / 2;
  // The wider collar seat, not the bore, decides whether the wall is thick enough (the seat must not break through).
  if (settings.brickType !== "pinHole" || height / 2 - m.holeSeat / 2 < 0.4 * m.scale) return { centre, xs: [] };
  const xs = settings.brickLength === 1 ? [0] : Array.from({ length: settings.brickLength - 1 }, (_, k) => brickGridX(settings, m, k + 1));
  return { centre, xs };
}

/**
 * The opening of an arch between its two legs (one stud each), up to one plate under the top: half an ellipse with
 * half-axes a (along) and b (up) on straight sides `rise` high. Null where there is no opening.
 */
export function brickArchOpening(settings: BrickSettings, m: BrickMeasures): { a: number; b: number; rise: number; h: number } | null {
  if (settings.brickType !== "arch" || settings.brickLength < 3) return null;
  const a = (settings.brickLength * m.pitch) / 2 - m.pitch;
  const h = brickBodyHeight(settings) - m.plate;
  if (a <= 1e-6 || h <= 1e-6) return null;
  const b = Math.min(a, h);
  return { a, b, rise: Math.max(0, h - b), h };
}

/** A round brick's or cone's radius, and a cone's plate-high foot and the radius it tapers to (room for a stud and a rim). */
export function brickRoundPlan(settings: BrickSettings, m: BrickMeasures) {
  const height = brickBodyHeight(settings);
  const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
  if (settings.brickType !== "cone") return { radius, foot: height, topRadius: radius };
  return { radius, foot: Math.min(m.plate, height), topRadius: Math.min(radius, Math.max(m.stud / 2 + 0.8 * m.scale, radius * 0.5)) };
}

/**
 * The profile of a slope, an inverted slope or a ridge across the part, as (back-to-front, up) points with the front at
 * -depth / 2 (the kernel's y = -z of the part): convex, two corners in the same place made one.
 */
export function brickSlopeProfile(settings: BrickSettings, m: BrickMeasures): [number, number][] {
  const depth = settings.brickWidth * m.pitch - 2 * m.gap;
  const half = depth / 2;
  const height = brickBodyHeight(settings);
  const lip = Math.min(brickLip(settings), height);
  const rows = brickFlatRows(settings);
  const flat = rows ? rows * m.pitch - m.gap : 0;
  const points: [number, number][] =
    settings.brickType === "slope"
      ? [[-half, 0], [half, 0], [half, height], [half - flat, height], [-half, lip]]
      : settings.brickType === "invertedSlope"
        ? [[half, 0], [half, height], [-half, height], [-half, height - lip], [half - flat, 0]]
        : [[-half, 0], [half, 0], [half, lip], [flat / 2, height], [-flat / 2, height], [-half, lip]];
  return points.filter((point, index) => {
    const next = points[(index + 1) % points.length];
    return Math.hypot(point[0] - next[0], point[1] - next[1]) > 1e-6;
  });
}

/**
 * The opening of a window or door frame between its two posts (one stud each): from one plate up (a window) or from the
 * floor (a door) to one plate under the top, through the part's width. Null where the frame is too small for one: less
 * than 3 studs long, or a window under 3 plates, a door under 2.
 */
export function brickFrameOpening(settings: BrickSettings, m: BrickMeasures): { x0: number; x1: number; y0: number; y1: number } | null {
  if (settings.brickType !== "window" && settings.brickType !== "door") return null;
  if (settings.brickLength < 3) return null;
  const height = brickBodyHeight(settings);
  const y0 = settings.brickType === "window" ? m.plate : -1;
  const y1 = height - m.plate;
  if (y1 - Math.max(0, y0) < m.plate - 1e-6) return null;
  return { x0: brickGridX(settings, m, 1), x1: brickGridX(settings, m, settings.brickLength - 1), y0, y1 };
}

/**
 * A fence: a plate as its foot and on it a panel of pickets under a rail, as thick as a picket, in the middle of the
 * width. The gaps between the pickets, two to a stud; the posts at the ends are a whole picket thick. Null for a fence
 * under 2 plates.
 */
export function brickFencePlan(settings: BrickSettings, m: BrickMeasures): { thickness: number; bottom: number; top: number; gaps: [number, number][]; length: number } | null {
  if (settings.brickType !== "fence") return null;
  const height = brickBodyHeight(settings);
  const top = height - m.picket;
  if (settings.brickPlates < 2 || top - m.plate < m.picket) return null;
  const half = m.pitch / 2;
  const count = settings.brickLength * 2;
  const edge = (k: number) => -(settings.brickLength * m.pitch) / 2 + k * half;
  const gaps: [number, number][] = [];
  for (let k = 0; k < count; k += 1) {
    const a = edge(k) + (k === 0 ? m.picket : m.picket / 2);
    const b = edge(k + 1) - (k === count - 1 ? m.picket : m.picket / 2);
    if (b - a > 1e-6) gaps.push([a, b]);
  }
  return { thickness: m.picket, bottom: m.plate, top, gaps, length: settings.brickLength * m.pitch - 2 * m.gap };
}

/** The outline of a cross (an axle's, or a cross hole's) of this span and arm thickness, centred on the origin. */
export function brickCrossOutline(span: number, arm: number): [number, number][] {
  const s = span / 2;
  const a = arm / 2;
  return [[a, s], [-a, s], [-a, a], [-s, a], [-s, -a], [-a, -a], [-a, -s], [a, -s], [a, -a], [s, -a], [s, a], [a, a]];
}

/**
 * The cross hole of a gear or wheel in the part's plan, turned as the setting says. The plan's second axis points to -z,
 * so a turn from +x towards +z is a negative one here.
 */
export function brickCrossHoleOutline(settings: BrickSettings, m: BrickMeasures): [number, number][] {
  const outline = brickCrossOutline(m.crossSpan, m.crossArm);
  if (!settings.boreRotation) return outline;
  const angle = (-settings.boreRotation * Math.PI) / 180;
  const cos = Math.cos(angle);
  const sin = Math.sin(angle);
  return outline.map(([u, v]) => [u * cos - v * sin, u * sin + v * cos]);
}

/**
 * A gear for the grid: module 1 (scaled), 8 teeth per stud of size, so its pitch circle is that many studs across and
 * two gears on pin holes a whole number of studs apart mesh. Involute teeth at 20°, a larger play giving more backlash.
 */
export function brickGearPlan(settings: BrickSettings, m: BrickMeasures) {
  const module = m.scale;
  const teeth = 8 * settings.brickLength;
  const pitchRadius = (module * teeth) / 2;
  return { module, teeth, pitchRadius, tip: pitchRadius + module, root: pitchRadius - 1.25 * module, base: pitchRadius * Math.cos((20 * Math.PI) / 180) };
}

/** The gear's outline as points around it, anticlockwise: each tooth's two involute flanks, its tip and the root between. */
export function brickGearOutline(settings: BrickSettings, m: BrickMeasures): [number, number][] {
  const { module, teeth, pitchRadius, tip, root, base } = brickGearPlan(settings, m);
  const inv = (a: number) => Math.tan(a) - a;
  const pressure = (20 * Math.PI) / 180;
  // Half a tooth's thickness at the pitch circle, as an angle: a little backlash, more with a larger play, in step with
  // the module so a mini gear keeps its teeth.
  const backlash = (0.05 + 0.2 * Math.max(0, settings.brickPlay)) * module;
  const halfAtPitch = (Math.PI * module / 2 - backlash) / 2 / pitchRadius;
  const halfAt = (r: number) => Math.max(0, halfAtPitch + inv(pressure) - inv(Math.acos(Math.min(1, base / Math.max(r, base)))));
  const start = Math.max(root, base);
  const steps = 6;
  const flank: number[] = Array.from({ length: steps + 1 }, (_, k) => start + ((tip - start) * k) / steps);
  const points: [number, number][] = [];
  const at = (r: number, angle: number): [number, number] => [r * Math.cos(angle), r * Math.sin(angle)];
  for (let n = 0; n < teeth; n += 1) {
    const centre = (2 * Math.PI * n) / teeth;
    // Up the leading flank (from the root, along a radius where the root lies under the base circle).
    if (root < start - 1e-9) points.push(at(root, centre - halfAt(start)));
    for (const r of flank) points.push(at(r, centre - halfAt(r)));
    for (const r of [...flank].reverse()) points.push(at(r, centre + halfAt(r)));
    if (root < start - 1e-9) points.push(at(root, centre + halfAt(start)));
    // The root between this tooth and the next.
    const next = (2 * Math.PI * (n + 1)) / teeth;
    const from = centre + halfAt(start);
    const to = next - halfAt(start);
    for (let k = 1; k < 3; k += 1) points.push(at(root, from + ((to - from) * k) / 3));
  }
  return points.filter((point, index) => {
    const before = points[(index + points.length - 1) % points.length];
    return Math.hypot(point[0] - before[0], point[1] - before[1]) > 1e-6;
  });
}

/**
 * Which cells are hollowed together, and up to where. An arch and a door are hollow only in their two posts (the deck
 * over the opening is too thin for a hollow and tubes); a window's sill between its posts is hollow as a plate is.
 */
export function brickHollowGroups(settings: BrickSettings, m: BrickMeasures, cells: [number, number][], height: number): { cells: [number, number][]; top: number }[] {
  const top = height - m.top;
  const legs = [cells.filter(([i]) => i === 0), cells.filter(([i]) => i === settings.brickLength - 1)].map((group) => ({ cells: group, top }));
  const frame = brickFrameOpening(settings, m);
  if ((settings.brickType === "arch" && settings.brickLength >= 3) || (frame && settings.brickType === "door")) return legs;
  if (frame) return [...legs, { cells: cells.filter(([i]) => i > 0 && i < settings.brickLength - 1), top: m.plate - m.top }];
  // A gutter is hollow as a plate under its channel; steps under their lowest step.
  if (settings.brickType === "gutter" && brickGutterGroove(settings, m)) return [{ cells, top: m.plate - m.top }];
  const steps = brickStepHeights(settings, m);
  if (steps) return [{ cells, top: Math.min(...steps) - m.top }];
  return [{ cells, top }];
}

/**
 * Whether the part has something underneath that grips the studs below, and so a use for a fit of its own there: tubes
 * or pins in its hollow, the holes in a figure's sole, or an adapter that cuts the holes or the hollow for them. A
 * single stud is held by the walls alone.
 */
export function brickHasGrip(settings: BrickSettings): boolean {
  const type = settings.brickType;
  if (type === "studHoles" || brickIsFigure(type)) return true;
  if (brickIsMotionPart(type) || type === "looseStuds") return false;
  if (type !== "undersideHole" && !settings.brickHollow) return false;
  // An inverted slope one stud wide stands on an edge and stays solid.
  if (type === "invertedSlope" && settings.brickWidth === 1) return false;
  const groups = brickHollowGroups(settings, brickMeasures(settings), brickCells(settings), brickBodyHeight(settings));
  return groups.some(({ cells, top }) => top > 1e-6 && (brickTubeSpots(settings, cells).length > 0 || brickPinSpots(cells).length > 0));
}

/**
 * Whether the part has walls round a hollow, and so a use for a wall thickness of its own. A round part of a single stud
 * has a socket as wide as the stud instead.
 */
export function brickHasHollowWalls(settings: BrickSettings): boolean {
  const type = settings.brickType;
  if (!brickTakesPins(type)) return false;
  if (type === "undersideHole") return true;
  if (!settings.brickHollow) return false;
  if ((type === "round" || type === "cone") && settings.brickLength === 1) return false;
  // An inverted slope one stud wide stands on an edge and stays solid.
  if (type === "invertedSlope" && settings.brickWidth === 1) return false;
  return brickHollowGroups(settings, brickMeasures(settings), brickCells(settings), brickBodyHeight(settings)).some(({ top }) => top > 1e-6);
}

/**
 * A gutter's channel: half a round along its length, open at the top and at both ends, as wide as the part leaves with a
 * wall on each side and at most as deep as the part is over its first plate. Null for a gutter under 2 plates.
 */
export function brickGutterGroove(settings: BrickSettings, m: BrickMeasures): { radius: number; top: number } | null {
  if (settings.brickType !== "gutter" || settings.brickPlates < 2) return null;
  const height = brickBodyHeight(settings);
  const radius = Math.min((settings.brickWidth * m.pitch) / 2 - m.gap - m.wall, height - m.plate);
  return radius > 0.4 * m.scale ? { radius, top: height } : null;
}

/**
 * The heights of steps, row by row from the back (j = 0) to the front: the back row the whole height, each row in front
 * of it lower, in whole plates, the front row at least one plate. Null for any other part.
 */
export function brickStepHeights(settings: BrickSettings, m: BrickMeasures): number[] | null {
  if (settings.brickType !== "steps") return null;
  const rows = settings.brickWidth;
  return Array.from({ length: rows }, (_, j) => Math.max(1, Math.round((settings.brickPlates * (rows - j)) / rows)) * m.plate);
}

/**
 * A beam's or a crank's outline, seen from above: one stud wide, round at both ends, and the middles of its studs (where
 * a beam has its pin holes, a crank its axle at the first and its handle at the last).
 */
export function brickBarPlan(settings: BrickSettings, m: BrickMeasures): { length: number; radius: number; centres: number[] } | null {
  if (settings.brickType !== "beam" && settings.brickType !== "crank") return null;
  const length = settings.brickLength * m.pitch - 2 * m.gap;
  const centres = Array.from({ length: settings.brickLength }, (_, i) => -(settings.brickLength * m.pitch) / 2 + (i + 0.5) * m.pitch);
  return { length, radius: m.pitch / 2 - m.gap, centres };
}

/**
 * The axle holes of a brick with axle holes: a cross hole straight down where four studs meet (where a tube stands),
 * through the top and through the tube, which is solid around it. None on a part one stud wide or long.
 */
export function brickAxleHoleSpots(settings: BrickSettings): [number, number][] {
  if (settings.brickType !== "axleHole") return [];
  return brickTubeSpots(settings, brickCells(settings));
}

/** A wheel's groove round its middle, a third of its thickness, where it is at least 4 mm thick (scaled). */
export function brickWheelGroove(settings: BrickSettings, m: BrickMeasures, height: number): { z0: number; width: number } | null {
  if (settings.brickType !== "wheel" || height < 4 * m.scale) return null;
  return { z0: height / 3, width: height / 3 };
}

/**
 * A hinge: a plate with knuckles along its front edge, half of the length's places (two to a stud) taken, every other
 * one. Two such plates, one turned round, take each other's free places; a piece of filament through the knuckles is the
 * pin. The knuckles stand on the table in front of the plate, joined to it by a web; the part is moved back by the
 * knuckles' radius (`shift`, in the plan's z) so its box stays centred.
 */
export function brickHingePlan(settings: BrickSettings, m: BrickMeasures): { radius: number; hole: number; axisZ: number; shift: number; knuckles: [number, number][]; front: number } | null {
  if (settings.brickType !== "hinge") return null;
  const radius = m.knuckle / 2;
  const front = (settings.brickWidth * m.pitch) / 2 - m.gap;
  const half = m.pitch / 2;
  const start = -(settings.brickLength * m.pitch) / 2;
  const knuckles: [number, number][] = [];
  for (let k = 0; k < settings.brickLength * 2; k += 2) {
    // The same places, mirrored by turning the other plate round, are the odd ones: the two never meet.
    knuckles.push([Math.max(start + m.gap, start + k * half + m.knuckleGap / 2), start + (k + 1) * half - m.knuckleGap / 2]);
  }
  return { radius, hole: m.knuckleHole, axisZ: front + radius, shift: radius, knuckles, front };
}

/**
 * One turned piece of a figure: an outline of radius and height, turned about an upright axis at x. It runs from the
 * axis at the bottom to the axis at the top. A point with `arc` is reached on a circle about the axis at that height,
 * any other in a straight line.
 */
export type BrickFigureTurn = { x: number; points: { r: number; z: number; arc?: number }[] };

/**
 * A little figure of a design of its own (Discussion #3085), in one piece: a round-ended sole with a hole for each of the
 * two studs below, two legs, a soft-shouldered body, two arms that end at the hips and a ball for a head, whose nose
 * shows the front (+z). It keeps within the two studs it stands on, so figures stand side by side. The height goes into
 * the legs and the body; the head, the sole and every thickness stay. It prints standing without supports: the arms
 * taper into the legs and the neck meets the head where they lean out by 45°.
 */
export function brickFigurePlan(settings: BrickSettings, m: BrickMeasures) {
  if (settings.brickType !== "figure") return null;
  const s = m.scale;
  const height = brickBodyHeight(settings);
  const footX = m.pitch / 2;
  const sole = { reach: footX, radius: m.pitch / 2 - m.gap, height: m.plate, hole: m.studHole / 2, holeDepth: m.studHoleDepth };
  const head = 3.6 * s;
  const headZ = height - head;
  // The neck is as wide as the ball where the ball leans out by 45°.
  const neck = head * Math.SQRT1_2;
  const shoulder = height - 2 * head + 0.3 * s;
  const hip = sole.height + 0.42 * (shoulder - sole.height);
  const leg = 2.7 * s;
  const boot = 3.5 * s;
  const trunk = 3.2 * s;
  const arm = 1.7 * s;
  const armX = 6.1 * s;
  const armTop = shoulder - 2.2 * s;
  const armEnd = hip + 2 * s;
  const tip = 0.3 * s;
  const legTurn = (x: number): BrickFigureTurn => ({
    x,
    points: [
      { r: 0, z: sole.height - 0.5 * s }, { r: boot, z: sole.height - 0.5 * s }, { r: boot, z: sole.height },
      { r: leg, z: sole.height + boot - leg }, { r: leg, z: hip }, { r: 0, z: hip + leg, arc: hip },
    ],
  });
  const armTurn = (x: number): BrickFigureTurn => ({
    x,
    points: [{ r: 0, z: armEnd - arm + tip }, { r: tip, z: armEnd - arm + tip }, { r: arm, z: armEnd }, { r: arm, z: armTop }, { r: 0, z: armTop + arm, arc: armTop }],
  });
  return {
    height,
    sole,
    turns: [
      legTurn(-footX), legTurn(footX), armTurn(-armX), armTurn(armX),
      // The neck and the head.
      { x: 0, points: [{ r: 0, z: shoulder - s }, { r: neck, z: shoulder - s }, { r: neck, z: headZ - neck }, { r: 0, z: height, arc: headZ }] },
    ] as BrickFigureTurn[],
    /** The body: this wide from its middle to each side's axis, `radius` thick around it, its shoulders rounded. */
    trunk: { reach: 2 * s, radius: trunk, z0: hip, z1: shoulder },
    /** The nose, a ball `y` in front of the head's middle. */
    nose: { y: 3.05 * s, z: headZ - 0.2 * s, radius: 0.8 * s },
  };
}

/**
 * The figure with a head that turns and arms that swing (Discussion #3085): the body, the head and two arms, laid side by
 * side along x as they print, none of them with supports. The head and each arm click onto a split peg once: the peg's
 * two halves give way, and its bead, wider than the hole's throat, holds them. In the wider end of the hole the bead just
 * touches, so a head or an arm turns and stays where it is put; the play loosens or tightens that as it does the stud
 * holes. The body carries the head's peg; each arm lies on its outer side with its own peg up, and the body has the hole.
 *
 * Every measure is in the kernel's frame (z up). Turned pieces of a hole start at z = 0 where the peg goes in.
 */
export function brickMovingFigurePlan(settings: BrickSettings, m: BrickMeasures) {
  if (settings.brickType !== "movingFigure") return null;
  const s = m.scale;
  // The same sole, legs, shoulders and nose as the figure in one piece, as high as it once it is put together.
  const figure = brickFigurePlan({ ...settings, brickType: "figure" }, m)!;
  const { sole, height } = figure;
  const { z0: hip, z1: shoulder, radius: trunkRadius } = figure.trunk;
  // Room between two parts that move against each other.
  const room = 0.15 * s;

  // The peg: a shaft, the bead at its end with slopes of 45° to it, and a tip that finds the hole.
  const shaft = 1.6 * s;
  const bead = 1.8 * s;
  const pegLength = 4.2 * s;
  const peg: BrickFigureTurn = {
    x: 0,
    points: [{ r: 0, z: -0.3 * s }, { r: shaft, z: -0.3 * s }, { r: shaft, z: 2.8 * s }, { r: bead, z: 3 * s }, { r: bead, z: 3.3 * s }, { r: 1.1 * s, z: pegLength }, { r: 0, z: pegLength }],
  };
  const slot = s;
  // The hole: a throat the bead has to pass, and behind it as wide as the bead.
  const throat = 1.7 * s + settings.brickPlay / 2;
  const seat = bead + settings.brickPlay / 2;
  const holeDepth = pegLength + room;
  const hole: BrickFigureTurn = {
    x: 0,
    points: [{ r: 0, z: -s }, { r: throat + 0.25 * s, z: -s }, { r: throat + 0.25 * s, z: 0 }, { r: throat, z: 0.25 * s }, { r: throat, z: 2.5 * s }, { r: seat, z: 2.5 * s + seat - throat }, { r: seat, z: holeDepth }, { r: 0, z: holeDepth }],
  };

  // The head: the same ball, cut flat a little lower, so it stands on a ring wide enough to print on.
  const ball = 3.6 * s;
  const cut = 2 * s;
  const collar = height - ball - cut - room;
  const head = {
    turn: { x: 0, points: [{ r: 0, z: 0 }, { r: Math.sqrt(ball * ball - cut * cut), z: 0 }, { r: 0, z: cut + ball, arc: cut }] } as BrickFigureTurn,
    nose: { ...figure.nose, z: figure.nose.z - (height - ball) + cut },
  };

  // The body is flat at its sides from the boots up, so the arms swing past the legs.
  const side = 4.9 * s;
  const pivot = shoulder - 3.1 * s;
  const bootTop = sole.height + 0.8 * s;
  const body = {
    // The first two turned pieces are the legs.
    turns: [...figure.turns.slice(0, 2), { x: 0, points: [{ r: 0, z: shoulder - 1.4 * s }, { r: 2.6 * s, z: shoulder - 1.4 * s }, { r: 2.6 * s, z: collar }, { r: 0, z: collar }] }] as BrickFigureTurn[],
    trunk: { reach: 3.4 * s, radius: trunkRadius, z0: hip, z1: shoulder },
    side,
    sideFrom: bootTop,
    collar,
    pivot,
  };

  // An arm: round at the shoulder (at +y) and at the hand, its outer edge bevelled, thin enough to stay over the two studs.
  const arm = { shoulder: 2.2 * s, hand: 1.7 * s, thickness: 2.6 * s, bevel: 0.5 * s, length: pivot - hip - s };
  const armDepth = arm.length + arm.shoulder + arm.hand;

  const gap = 3 * s;
  const bodyWidth = 2 * (sole.reach + sole.radius);
  const width = bodyWidth + 2 * ball + 4 * arm.shoulder + 3 * gap;
  const bodyX = (bodyWidth - width) / 2;
  const headX = bodyX + bodyWidth / 2 + gap + ball;
  const firstArm = headX + ball + gap + arm.shoulder;
  return {
    sole, peg, slot, pegLength, hole, holeDepth, room, body, head, arm,
    /** Where each part stands: the middle of the body, the head and the two arms along x, and the arms' pegs along y. */
    at: { body: bodyX, head: headX, arms: [firstArm, firstArm + 2 * arm.shoulder + gap], armY: armDepth / 2 - arm.shoulder },
    box: { width, depth: Math.max(2 * sole.radius, armDepth), height: collar + pegLength },
  };
}

/** The outline of an arm in its plan, moved in by `inset`: the ends of its two straight sides, and the outermost point of each round end. */
export function brickFigureArmOutline(arm: { shoulder: number; hand: number; length: number }, inset: number) {
  // The straight sides touch both rounds: they lean towards the hand by the angle whose sine is the difference of the radii by the length.
  const sin = (arm.shoulder - arm.hand) / arm.length;
  const cos = Math.sqrt(1 - sin * sin);
  const shoulder = arm.shoulder - inset;
  const hand = arm.hand - inset;
  return {
    shoulder: { x: shoulder * cos, y: -shoulder * sin, top: shoulder },
    hand: { x: hand * cos, y: -hand * sin - arm.length, bottom: -arm.length - hand },
  };
}

/** How deep the flat top row of a slope or ridge is (one stud, or none when the part is too narrow for one), in studs. */
export function brickFlatRows(settings: BrickSettings): number {
  if (settings.brickType === "slope" || settings.brickType === "invertedSlope") return settings.brickWidth >= 2 ? 1 : 0;
  // A ridge one stud wide has no room for a flat middle row: it is a roof edge falling to both sides.
  if (settings.brickType === "ridge") return settings.brickWidth >= 3 && settings.brickWidth % 2 === 1 ? 1 : 0;
  return settings.brickWidth;
}

/** The height of the thin edge a slope ends in at the front (and a ridge on both sides): half a plate. */
export function brickLip(settings: BrickSettings) {
  return brickMeasures(settings).plate / 2;
}

/** The body's height without the studs. */
export function brickBodyHeight(settings: BrickSettings) {
  const m = brickMeasures(settings);
  // An axle lies on its side, as high as it is wide; a pin stands, as long as its studs.
  if (settings.brickType === "axle") return m.axleSpan;
  if (settings.brickType === "pin") return settings.brickLength * m.pitch - 2 * m.gap;
  // A beam is as high as it is wide, so a pin two studs long holds two beams.
  if (settings.brickType === "beam") return m.pitch - 2 * m.gap;
  if (settings.brickType === "studHoles") return m.studHoleDepth;
  if (settings.brickType === "looseStuds") return m.studHeight;
  // The hollow under a part this many plates high ends under its top.
  if (settings.brickType === "undersideHole") return settings.brickPlates * m.plate - m.top;
  return settings.brickPlates * m.plate;
}

/** Where the holes or the studs of an adapter stand, in the part's plan, and how wide each is. Null for any other part. */
export function brickAdapterSpots(settings: BrickSettings, m: BrickMeasures): { diameter: number; centres: { x: number; z: number }[] } | null {
  if (settings.brickType !== "studHoles" && settings.brickType !== "looseStuds") return null;
  return {
    // A hole for a stud is as wide as a pin hole: the stud and a little room, more with a larger play.
    diameter: settings.brickType === "studHoles" ? m.studHole : m.stud,
    centres: brickCells(settings).map(([i, j]) => ({ x: brickGridX(settings, m, i + 0.5), z: brickGridZ(settings, m, j + 0.5) })),
  };
}

/**
 * Where the studs stand, in the part's plan: x along its length and z across it, the part's middle at 0. A slope keeps
 * its studs on the flat back row, a ridge on its middle row, a cone one in the middle; "center" puts one stud in the
 * middle of the top (a jumper plate), "none" leaves the top smooth (a tile).
 */
export function brickStudCentres(settings: BrickSettings): { x: number; z: number }[] {
  const m = brickMeasures(settings);
  if (settings.brickStuds === "none") return [];
  const type = settings.brickType;
  // The parts that turn and join have no studs, nor a fence, a gutter or steps.
  if (brickHasNoStuds(type)) return [];
  if (type === "cone") return [{ x: 0, z: 0 }];
  const halfL = (settings.brickLength * m.pitch) / 2;
  const halfW = (settings.brickWidth * m.pitch) / 2;
  const centre = (i: number, j: number) => ({ x: -halfL + (i + 0.5) * m.pitch, z: -halfW + (j + 0.5) * m.pitch });
  if (settings.brickStuds === "center") {
    // The one stud stands in the middle of the flat top: a slope's back row, a ridge's middle row (none without one),
    // and on a corner the middle of the square where its arms meet, so it never hangs over the sloped or cut-away part.
    if (type === "slope" || type === "ridge") {
      if (brickFlatRows(settings) === 0) return [];
      return [{ x: 0, z: type === "slope" ? centre(0, 0).z : 0 }];
    }
    if (type === "corner") return [{ x: -halfL + (settings.brickArm * m.pitch) / 2, z: -halfW + (settings.brickArm * m.pitch) / 2 }];
    // On an even-by-even axle-hole brick, (0, 0) is a cross hole: if the stud fits inside the opening it would float disconnected.
    if (type === "axleHole" && settings.brickLength % 2 === 0 && settings.brickWidth % 2 === 0 && m.stud <= Math.min(Math.SQRT2 * m.crossArm, m.crossSpan) + 1e-6) return [];
    return [{ x: 0, z: 0 }];
  }
  if (type === "round") {
    const radius = halfL - m.gap;
    const out: { x: number; z: number }[] = [];
    for (let j = 0; j < settings.brickWidth; j += 1) {
      for (let i = 0; i < settings.brickLength; i += 1) {
        const c = centre(i, j);
        // A stud stands where its middle lies inside the round top, as on the round bricks one knows.
        if (Math.hypot(c.x, c.z) <= radius - m.stud / 4 + 1e-6) out.push(c);
      }
    }
    return out;
  }
  const flat = brickFlatRows(settings);
  if ((type === "slope" || type === "ridge") && flat === 0) return [];
  const rows = type === "slope" ? [0] : type === "ridge" ? [Math.floor(settings.brickWidth / 2)] : null;
  return brickCells(settings)
    .filter(([, j]) => !rows || rows.includes(j))
    .map(([i, j]) => centre(i, j));
}

/** The slope's angle against the table, in degrees (0 for parts without a slope). */
export function brickSlopeAngle(settings: BrickSettings) {
  const type = settings.brickType;
  if (type !== "slope" && type !== "invertedSlope" && type !== "ridge") return 0;
  const m = brickMeasures(settings);
  const depth = settings.brickWidth * m.pitch - 2 * m.gap;
  const flat = brickFlatRows(settings) * m.pitch - (brickFlatRows(settings) ? m.gap : 0);
  const run = type === "ridge" ? (depth - flat) / 2 : depth - flat;
  const rise = brickBodyHeight(settings) - brickLip(settings);
  if (run <= 1e-6) return 90;
  return (Math.atan2(Math.max(0, rise), run) * 180) / Math.PI;
}

/** Whether these settings place at least one stud on top (equivalent to brickStudCentres(settings).length > 0 without allocating the stud list). */
function brickHasStuds(settings: BrickSettings): boolean {
  if (settings.brickStuds === "none") return false;
  const type = settings.brickType;
  if (brickHasNoStuds(type)) return false;
  if (type === "cone") return true;
  if (settings.brickStuds === "center") {
    if (type === "slope" || type === "ridge") return brickFlatRows(settings) > 0;
    if (type === "corner") return true;
    if (type === "axleHole" && settings.brickLength % 2 === 0 && settings.brickWidth % 2 === 0) {
      const m = brickMeasures(settings);
      if (m.stud <= Math.min(Math.SQRT2 * m.crossArm, m.crossSpan) + 1e-6) return false;
    }
    return true;
  }
  if (type === "round") {
    const m = brickMeasures(settings);
    const radius = (settings.brickLength * m.pitch) / 2 - m.gap;
    // The cell closest to (0, 0) has minimum distance to the centre: 0 when odd, pitch / 2 when even.
    const minX = settings.brickLength % 2 === 1 ? 0 : m.pitch / 2;
    const minZ = settings.brickWidth % 2 === 1 ? 0 : m.pitch / 2;
    return Math.hypot(minX, minZ) <= radius - m.stud / 4 + 1e-6;
  }
  if ((type === "slope" || type === "ridge") && brickFlatRows(settings) === 0) return false;
  return true;
}

/** The box's width (length, x), depth (width, z) and height (studs included) for these settings. */
export function brickNaturalSize(fields: BrickFields) {
  const s = brickSettings(fields);
  const m = brickMeasures(s);
  if (s.brickType === "axle") return { width: s.brickLength * m.pitch - 2 * m.gap, depth: m.axleSpan, height: m.axleSpan };
  if (s.brickType === "pin") return { width: m.collar, depth: m.collar, height: brickBodyHeight(s) };
  if (s.brickType === "hinge") {
    const plan = brickHingePlan(s, m)!;
    const studs = brickHasStuds(s) ? m.studHeight : 0;
    return { width: s.brickLength * m.pitch - 2 * m.gap, depth: s.brickWidth * m.pitch - 2 * m.gap + 2 * plan.radius, height: Math.max(brickBodyHeight(s) + studs, 2 * plan.radius) };
  }
  const moving = brickMovingFigurePlan(s, m);
  if (moving) return moving.box;
  // A crank's handle stands a stud high on its arm.
  if (s.brickType === "crank") return { width: s.brickLength * m.pitch - 2 * m.gap, depth: m.pitch - 2 * m.gap, height: brickBodyHeight(s) + m.handle };
  if (s.brickType === "gear") {
    // The teeth's tips, not the tip circle: they reach it only in their middle.
    const outline = brickGearOutline(s, m);
    return { width: 2 * Math.max(...outline.map(([x]) => Math.abs(x))), depth: 2 * Math.max(...outline.map(([, y]) => Math.abs(y))), height: brickBodyHeight(s) };
  }
  const spots = brickAdapterSpots(s, m);
  if (spots) return { width: (s.brickLength - 1) * m.pitch + spots.diameter, depth: (s.brickWidth - 1) * m.pitch + spots.diameter, height: brickBodyHeight(s) };
  if (s.brickType === "undersideHole") {
    const rim = 2 * (m.gap + m.hollowWall);
    return { width: s.brickLength * m.pitch - rim, depth: s.brickWidth * m.pitch - rim, height: brickBodyHeight(s) };
  }
  return {
    width: s.brickLength * m.pitch - 2 * m.gap,
    depth: s.brickWidth * m.pitch - 2 * m.gap,
    height: brickBodyHeight(s) + (brickHasStuds(s) ? m.studHeight : 0),
  };
}

/**
 * What the panel says about a part: an arch needs three studs along, a pin-hole brick shows its holes only from three
 * plates up, the mini scale has walls thinner than most nozzles print well (at the free scale: below two lines of a 0.4 mm nozzle),
 * and a part larger than a common printer.
 */
export type BrickWarning = "archTooShort" | "pinHoleTooLow" | "openingTooSmall" | "axleHoleTooSmall" | "miniThin" | "freeThin" | "large";

export function brickWarnings(fields: BrickFields): BrickWarning[] {
  const s = brickSettings(fields);
  const warnings: BrickWarning[] = [];
  if (s.brickType === "arch" && s.brickLength < 3) warnings.push("archTooShort");
  if (s.brickType === "pinHole" && s.brickPlates < 3) warnings.push("pinHoleTooLow");
  if ((s.brickType === "window" || s.brickType === "door") && !brickFrameOpening(s, brickMeasures(s))) warnings.push("openingTooSmall");
  if (s.brickType === "fence" && !brickFencePlan(s, brickMeasures(s))) warnings.push("openingTooSmall");
  if (s.brickType === "gutter" && !brickGutterGroove(s, brickMeasures(s))) warnings.push("openingTooSmall");
  if (s.brickType === "axleHole" && !brickAxleHoleSpots(s).length) warnings.push("axleHoleTooSmall");
  // Holes for studs and loose studs have no walls of their own.
  if (s.brickType !== "studHoles" && s.brickType !== "looseStuds") {
    // The mini scale's text names its usual 0.6 mm; a wall set by hand is named as it is.
    if (s.brickScale === "mini" && s.brickWall === undefined) warnings.push("miniThin");
    else if ((s.brickScale === "mini" || s.brickScale === "free") && brickMeasures(s).hollowWall < 0.8 - 1e-6) warnings.push("freeThin");
  }
  const size = brickNaturalSize(s);
  if (Math.max(size.width, size.depth) > 250) warnings.push("large");
  return warnings;
}

/**
 * The library's entries for building bricks: each puts in a part of one type in a common size, and the panel then makes
 * any size of it. "brick" is the kind's own entry, the 2 × 4 brick.
 */
export const BRICK_LIBRARY_ENTRIES: readonly { id: string; preset: BrickFields; color: string }[] = [
  { id: "brick", preset: {}, color: "#c9302c" },
  { id: "brick-plate", preset: { brickPlates: 1 }, color: "#1f6fb5" },
  { id: "brick-tile", preset: { brickLength: 2, brickWidth: 2, brickPlates: 1, brickStuds: "none" }, color: "#e6b422" },
  { id: "brick-jumper", preset: { brickLength: 2, brickWidth: 1, brickPlates: 1, brickStuds: "center" }, color: "#7a7f85" },
  { id: "brick-baseplate", preset: { brickLength: 16, brickWidth: 16, brickPlates: 1, brickHollow: false }, color: "#3c8d3f" },
  { id: "brick-corner", preset: { brickType: "corner", brickLength: 2, brickWidth: 2, brickPlates: 1 }, color: "#1f6fb5" },
  { id: "brick-slope", preset: { brickType: "slope", brickLength: 2, brickWidth: 2 }, color: "#c9302c" },
  { id: "brick-slopeFlat", preset: { brickType: "slope", brickLength: 2, brickWidth: 4 }, color: "#c9302c" },
  { id: "brick-slopeSteep", preset: { brickType: "slope", brickLength: 2, brickWidth: 2, brickPlates: 6 }, color: "#c9302c" },
  { id: "brick-slopeInverted", preset: { brickType: "invertedSlope", brickLength: 2, brickWidth: 2 }, color: "#c9302c" },
  { id: "brick-ridge", preset: { brickType: "ridge", brickLength: 2, brickWidth: 3 }, color: "#8f4f3f" },
  { id: "brick-round", preset: { brickType: "round", brickLength: 2, brickWidth: 2 }, color: "#e6b422" },
  { id: "brick-roundPlate", preset: { brickType: "round", brickLength: 1, brickWidth: 1, brickPlates: 1 }, color: "#3c8d3f" },
  { id: "brick-cone", preset: { brickType: "cone", brickLength: 1, brickWidth: 1 }, color: "#e07b1a" },
  { id: "brick-pinHole", preset: { brickType: "pinHole", brickLength: 6, brickWidth: 1 }, color: "#3a3d42" },
  { id: "brick-arch", preset: { brickType: "arch", brickLength: 4, brickWidth: 1 }, color: "#c9b48a" },
  { id: "brick-large", preset: { brickScale: "large" }, color: "#c9302c" },
  { id: "brick-mini", preset: { brickScale: "mini" }, color: "#1f6fb5" },
  // Windows, doors and fences.
  { id: "brick-window", preset: { brickType: "window", brickLength: 4, brickWidth: 1, brickPlates: 9 }, color: "#e8e4da" },
  { id: "brick-windowWide", preset: { brickType: "window", brickLength: 6, brickWidth: 1, brickPlates: 6 }, color: "#e8e4da" },
  { id: "brick-door", preset: { brickType: "door", brickLength: 4, brickWidth: 1, brickPlates: 18 }, color: "#8f4f3f" },
  { id: "brick-fence", preset: { brickType: "fence", brickLength: 4, brickWidth: 1, brickPlates: 3 }, color: "#7a5a3a" },
  // A little figure to stand on the bricks.
  { id: "brick-figure", preset: { brickType: "figure", brickLength: 2, brickWidth: 1, brickPlates: 10 }, color: "#e6b422" },
  { id: "brick-movingFigure", preset: { brickType: "movingFigure", brickLength: 2, brickWidth: 1, brickPlates: 10 }, color: "#e6b422" },
  { id: "brick-gutter", preset: { brickType: "gutter", brickLength: 4, brickWidth: 1, brickPlates: 2 }, color: "#7a7f85" },
  { id: "brick-steps", preset: { brickType: "steps", brickLength: 2, brickWidth: 3, brickPlates: 9 }, color: "#c9b48a" },
  // Gears and wheels, for an axle of one's own, and a plate with axle holes.
  { id: "brick-gear", preset: { brickType: "gear", brickLength: 2, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-gearMedium", preset: { brickType: "gear", brickLength: 3, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-gearLarge", preset: { brickType: "gear", brickLength: 5, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-wheel", preset: { brickType: "wheel", brickLength: 3, brickPlates: 3 }, color: "#3a3d42" },
  { id: "brick-axleHole", preset: { brickType: "axleHole", brickLength: 2, brickWidth: 2, brickPlates: 1 }, color: "#7a7f85" },
  // Hinges: two of the same plate, one turned round, on a piece of filament.
  { id: "brick-hinge", preset: { brickType: "hinge", brickLength: 2, brickWidth: 1, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-hingeWide", preset: { brickType: "hinge", brickLength: 4, brickWidth: 2, brickPlates: 1 }, color: "#7a7f85" },
  // For shapes of one's own on bricks: holes for the studs below, the whole hollow under a plate, studs for a flat top.
  { id: "brick-studHoles", preset: { brickType: "studHoles", brickLength: 4, brickWidth: 2, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-undersideHole", preset: { brickType: "undersideHole", brickLength: 4, brickWidth: 2, brickPlates: 1 }, color: "#7a7f85" },
  { id: "brick-looseStuds", preset: { brickType: "looseStuds", brickLength: 4, brickWidth: 2, brickPlates: 1 }, color: "#c9302c" },
];

/** The settings a part from this library entry starts with; what the caller asks for (MCP) goes over the entry's own. */
export function brickEntrySettings(assetId: string, fields: BrickFields = {}): BrickSettings {
  const preset = BRICK_LIBRARY_ENTRIES.find((entry) => entry.id === assetId)?.preset ?? {};
  const own = Object.fromEntries(Object.entries(fields).filter(([key, value]) => (BRICK_CHANGE_KEYS as readonly string[]).includes(key) && value !== undefined));
  // A distance between studs asked for on its own means the free scale.
  if (own.brickPitch !== undefined && own.brickScale === undefined) own.brickScale = "free";
  return brickSettings({ ...preset, ...own });
}

/** The common sizes the panel offers to pick at once, in studs (length × width). */
export const BRICK_COMMON_SIZES: readonly [number, number][] = [
  [1, 1], [2, 1], [3, 1], [4, 1], [6, 1], [8, 1], [10, 1], [12, 1], [16, 1],
  [2, 2], [3, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [16, 2],
  [3, 3], [4, 3], [6, 3], [4, 4], [6, 4], [8, 4], [10, 4], [12, 4], [6, 6], [8, 6], [10, 6], [12, 6], [8, 8], [10, 10],
  [16, 16], [32, 16], [32, 32], [48, 48],
];
