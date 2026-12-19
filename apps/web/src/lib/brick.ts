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
 * for small hands), the mini scale halves it. Only plain geometric parts are made: no lettering on the studs, no figures
 * and no names of a maker.
 *
 * The part stands as it prints: the studs up, its length (studs along) on x and its width (studs across) on z, the
 * bottom at y = 0. A sloped side falls towards the front (+z). The box follows the settings (brickNaturalSize); a box
 * drawn larger only stretches the part, which then no longer fits other bricks.
 *
 * This module only does the arithmetic; the body is built by brickGeometry.ts.
 */

export type BrickType = "block" | "slope" | "invertedSlope" | "ridge" | "round" | "cone" | "corner" | "pinHole" | "arch";
export type BrickStuds = "all" | "none" | "center";
export type BrickScale = "normal" | "large" | "mini";

export const BRICK_TYPES: readonly BrickType[] = ["block", "slope", "invertedSlope", "ridge", "round", "cone", "corner", "pinHole", "arch"];
export const BRICK_STUDS: readonly BrickStuds[] = ["all", "none", "center"];
export const BRICK_SCALES: readonly BrickScale[] = ["normal", "large", "mini"];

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

export type BrickSettings = typeof BRICK_DEFAULTS;
export type BrickFields = Partial<BrickSettings>;
export type BrickNumberKey = "brickLength" | "brickWidth" | "brickPlates" | "brickPlay" | "brickArm";

/** The setting names, in the order the panel shows them. */
export const BRICK_KEYS = Object.keys(BRICK_DEFAULTS) as (keyof BrickSettings)[];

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
export const BRICK_PLATE_HEIGHT = 3.2;
export const BRICK_GAP = 0.1;
export const BRICK_STUD_DIAMETER = 4.8;
export const BRICK_STUD_HEIGHT = 1.8;
export const BRICK_WALL = 1.2;
export const BRICK_TOP = 1;
export const BRICK_TUBE_OUTER = 6.51;
export const BRICK_TUBE_INNER = 4.8;
export const BRICK_PIN_DIAMETER = 3;
/** A pin hole through a pin-hole brick: 4.8 mm and a little room, 5.8 mm above the bottom, a 6.2 mm seat 0.8 mm deep at each end. */
export const BRICK_HOLE_DIAMETER = 4.9;
export const BRICK_HOLE_HEIGHT = 5.8;
export const BRICK_HOLE_SEAT = 6.2;
export const BRICK_HOLE_SEAT_DEPTH = 0.8;

const SCALE_FACTOR: Record<BrickScale, number> = { normal: 1, large: 2, mini: 0.5 };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** One number brought within its limits (whole where it counts studs or plates); anything that is no number gives the default. */
export function normalizeBrickNumber(key: BrickNumberKey, value: unknown): number {
  const fallback = BRICK_DEFAULTS[key];
  if (!finite(value)) return fallback;
  const { min, max, whole } = BRICK_LIMITS[key];
  const clamped = Math.min(max, Math.max(min, value));
  return whole ? Math.round(clamped) : Math.round(clamped * 100) / 100;
}

export function normalizeBrickType(value: unknown): BrickType {
  return BRICK_TYPES.includes(value as BrickType) ? (value as BrickType) : BRICK_DEFAULTS.brickType;
}

export function normalizeBrickStuds(value: unknown): BrickStuds {
  return BRICK_STUDS.includes(value as BrickStuds) ? (value as BrickStuds) : BRICK_DEFAULTS.brickStuds;
}

export function normalizeBrickScale(value: unknown): BrickScale {
  return BRICK_SCALES.includes(value as BrickScale) ? (value as BrickScale) : BRICK_DEFAULTS.brickScale;
}

/**
 * Every setting of the brick, each within its limits. A round brick and a cone are as wide as they are long; a corner's
 * arm is at most one stud less than the shorter side, so there is a corner left to cut away.
 */
export function brickSettings(fields: BrickFields): BrickSettings {
  const type = normalizeBrickType(fields.brickType);
  const length = normalizeBrickNumber("brickLength", fields.brickLength);
  const width = type === "round" || type === "cone" ? length : normalizeBrickNumber("brickWidth", fields.brickWidth);
  const arm = Math.min(normalizeBrickNumber("brickArm", fields.brickArm), Math.max(1, Math.min(length, width) - 1));
  return {
    brickType: type,
    brickLength: length,
    brickWidth: width,
    brickPlates: normalizeBrickNumber("brickPlates", fields.brickPlates),
    brickStuds: normalizeBrickStuds(fields.brickStuds),
    brickHollow: typeof fields.brickHollow === "boolean" ? fields.brickHollow : BRICK_DEFAULTS.brickHollow,
    brickScale: normalizeBrickScale(fields.brickScale),
    brickPlay: normalizeBrickNumber("brickPlay", fields.brickPlay),
    brickArm: arm,
  };
}

/** The measures in mm for this scale and play: the play is taken off studs, tubes and pins and added to the pin holes. */
export function brickMeasures(settings: Pick<BrickSettings, "brickScale" | "brickPlay">) {
  const s = SCALE_FACTOR[settings.brickScale];
  const play = settings.brickPlay;
  return {
    scale: s,
    pitch: BRICK_PITCH * s,
    plate: BRICK_PLATE_HEIGHT * s,
    gap: BRICK_GAP * s,
    stud: Math.max(0.2, BRICK_STUD_DIAMETER * s - play),
    studHeight: BRICK_STUD_HEIGHT * s,
    wall: BRICK_WALL * s,
    top: BRICK_TOP * s,
    tubeOuter: Math.max(BRICK_TUBE_INNER * s + 0.4 * s, BRICK_TUBE_OUTER * s - play),
    tubeInner: BRICK_TUBE_INNER * s,
    pin: Math.max(0.4, BRICK_PIN_DIAMETER * s - play),
    hole: BRICK_HOLE_DIAMETER * s + play,
    holeHeight: BRICK_HOLE_HEIGHT * s,
    holeSeat: BRICK_HOLE_SEAT * s + play,
    holeSeatDepth: BRICK_HOLE_SEAT_DEPTH * s,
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
  return settings.brickPlates * brickMeasures(settings).plate;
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

/** The box's width (length, x), depth (width, z) and height (studs included) for these settings. */
export function brickNaturalSize(fields: BrickFields) {
  const s = brickSettings(fields);
  const m = brickMeasures(s);
  return {
    width: s.brickLength * m.pitch - 2 * m.gap,
    depth: s.brickWidth * m.pitch - 2 * m.gap,
    height: brickBodyHeight(s) + (brickStudCentres(s).length ? m.studHeight : 0),
  };
}

/**
 * What the panel says about a part: an arch needs three studs along, a pin-hole brick shows its holes only from three
 * plates up, the mini scale has walls thinner than most nozzles print well, and a part larger than a common printer.
 */
export type BrickWarning = "archTooShort" | "pinHoleTooLow" | "miniThin" | "large";

export function brickWarnings(fields: BrickFields): BrickWarning[] {
  const s = brickSettings(fields);
  const warnings: BrickWarning[] = [];
  if (s.brickType === "arch" && s.brickLength < 3) warnings.push("archTooShort");
  if (s.brickType === "pinHole" && s.brickPlates < 3) warnings.push("pinHoleTooLow");
  if (s.brickScale === "mini") warnings.push("miniThin");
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
];

/** The settings a part from this library entry starts with; what the caller asks for (MCP) goes over the entry's own. */
export function brickEntrySettings(assetId: string, fields: BrickFields = {}): BrickSettings {
  const preset = BRICK_LIBRARY_ENTRIES.find((entry) => entry.id === assetId)?.preset ?? {};
  const own = Object.fromEntries(Object.entries(fields).filter(([key, value]) => (BRICK_KEYS as string[]).includes(key) && value !== undefined));
  return brickSettings({ ...preset, ...own });
}

/** The common sizes the panel offers to pick at once, in studs (length × width). */
export const BRICK_COMMON_SIZES: readonly [number, number][] = [
  [1, 1], [2, 1], [3, 1], [4, 1], [6, 1], [8, 1], [10, 1], [12, 1], [16, 1],
  [2, 2], [3, 2], [4, 2], [6, 2], [8, 2], [10, 2], [12, 2], [16, 2],
  [3, 3], [4, 3], [6, 3], [4, 4], [6, 4], [8, 4], [10, 4], [12, 4], [6, 6], [8, 6], [10, 6], [12, 6], [8, 8], [10, 10],
  [16, 16], [32, 16], [32, 32], [48, 48],
];
