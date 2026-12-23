/**
 * Patterns: the selection repeated n times in a row, in a grid of columns and
 * rows or around a circle - hole rows, hole grids, bolt circles, the teeth of a
 * ring, and with a rise or a growing radius stairs, screws and spirals. Pure
 * numbers; the editor turns them into copies.
 *
 * Coordinates as the user sees them, like a slicer: X to the right, Y to the
 * back, Z up. In the scene that is x, -z and y.
 */
export type ArrayMode = "row" | "grid" | "circle";
export type ArrayDirection = "x" | "y" | "z";
/** The spacings that `gap` turns into the room between the pieces. */
export type ArraySpacing = "spacingX" | "spacingY" | "spacingZ" | "rowSpacing" | "layerSpacing";

export type ArraySettings = {
  mode: ArrayMode;
  /** Pieces in the pattern, the original included; in a grid the columns along X. */
  count: number;
  /** Grid (#1227): rows along Y, the original's included; the columns step by spacingX. */
  rows?: number;
  /**
   * Grid: centre to centre from row to row along Y; negative runs to the front. Its own number, not spacingY: that one
   * would turn the row diagonal after a look at the grid.
   */
  rowSpacing?: number;
  /**
   * Grid and circle (#2740): the whole pattern repeated in layers one above the other, the original's layer included;
   * `layerSpacing` is the height from layer to layer, negative runs downwards. A row has Z spacing of its own.
   */
  layers?: number;
  layerSpacing?: number;
  /**
   * The spacings are the free room between neighbouring pieces, not the step from one to the next (#2974):
   * `arrayWithGap` adds the pieces' size. The spacings of a row and a grid, and a grid's or circle's layers.
   */
  gap?: boolean;
  /**
   * With `gap`: the way a spacing runs whose number does not say it. A gap has the sign of its way, so pieces that touched
   * or overlapped when the box was ticked have none of their own (`arrayPatched`); a number typed anew says its way again.
   * 0: a row did not move along it, and a grid keeps it so.
   */
  gapRuns?: Partial<Record<ArraySpacing, 1 | 0 | -1>>;
  /** Row: centre to centre along X, Y and Z (up) at once; negative runs the other way. */
  spacingX: number;
  spacingY: number;
  spacingZ: number;
  /** Circle: the angle the pattern spans; 360 closes the ring. */
  angle: number;
  /** Circle centre in user coordinates (X, Y). */
  centerX: number;
  centerY: number;
  /** Circle: turn each copy with the circle, like teeth, or keep it as it is. */
  rotateCopies: boolean;
  /** Circle: height gained per copy; a climbing circle is a screw. */
  rise: number;
  /** Circle: distance from the centre gained per copy; positive widens, negative tightens (a spiral). */
  radiusChange: number;
  /**
   * Circle: concentric rings (#2774), the original's included; `ringSpacing` is the step outwards from ring to ring,
   * negative runs towards the centre. Every ring starts over: its own angle step, rise and radius change.
   */
  rings?: number;
  ringSpacing?: number;
  /** Circle with rings: every ring holds `count` pieces; off, a ring holds more the longer it is. */
  ringsSameCount?: boolean;
  /** Circle with rings: how far the pieces' middle stands from the centre; worked out, not set (arrayWithRingRadius). */
  ringRadius?: number;
  /**
   * Group the pieces into one object when the pattern is created. Left out, it follows the count: off for a few pieces,
   * on above ARRAY_AUTO_GROUP_ABOVE. Once the person ticks or unticks the box, their choice stays.
   */
  groupCopies?: boolean;
  /**
   * Row: spread over a body (#1037) - the plate the holes go into. The row runs along X or Y to the body's far end and
   * leaves the same gap there as the original has at its own end; the spacing follows the count. Null: the spacings count.
   */
  fit?: ArrayFit | null;
};

export type ArrayFit = { axis: "x" | "y"; bodyId: string };

/** Where a piece or a body reaches along one axis. */
export type ArraySpan = { min: number; max: number };

/** The piece's gap to the body's nearer end, and whether that end is the start (min) of the axis. */
export function arrayFitGap(piece: ArraySpan, body: ArraySpan) {
  const start = piece.min - body.min;
  const end = body.max - piece.max;
  return start <= end + 1e-9 ? { gap: start, fromStart: true } : { gap: end, fromStart: false };
}

/**
 * The step from piece to piece that ends the row as far from the body's far end as the original stands from its near
 * one: 5 holes of 8 mm, 20 mm in from both ends of a 150 mm plate, are 25.5 mm apart. Negative runs towards the start.
 */
export function arrayFitStep(count: number, piece: ArraySpan, body: ArraySpan) {
  const { gap, fromStart } = arrayFitGap(piece, body);
  const free = body.max - body.min - (piece.max - piece.min) - 2 * gap;
  return (fromStart ? 1 : -1) * free / (clampArrayCount(count) - 1);
}

/** How far the piece moves along the axis for its gap to the nearer end to become `gap`. */
export function arrayFitShift(piece: ArraySpan, body: ArraySpan, gap: number) {
  const current = arrayFitGap(piece, body);
  return current.fromStart ? gap - current.gap : current.gap - gap;
}

/** A pattern of more pieces than this is grouped unless the person says otherwise. */
export const ARRAY_AUTO_GROUP_ABOVE = 5;

/** Whether creating the pattern also groups its pieces: the person's choice, or by count while there is none. */
export function arrayGroupsCopies(settings: ArrayCountSettings & Partial<Pick<ArraySettings, "groupCopies">>) {
  return settings.groupCopies ?? arrayPieceCount(settings) > ARRAY_AUTO_GROUP_ABOVE;
}

/** What the number of pieces depends on. */
export type ArrayCountSettings = Pick<ArraySettings, "count"> & Partial<Pick<ArraySettings, "mode" | "rows" | "layers" | "rings" | "ringSpacing" | "ringsSameCount" | "ringRadius" | "angle">>;

/** A piece nearer to the centre than this stands on it: it has no circle of its own to grow the rings from. */
const ON_CENTRE = 0.01;

const fullCircle = (angle: number) => Math.abs(Math.abs(angle) - 360) < 1e-9 || Math.abs(angle) > 360;

/**
 * The rings of a circle pattern (#2774): how far each is moved out from the original's circle and how many pieces it
 * holds, the original counted in the first. All rings of one layer together hold at most ARRAY_MAX_COUNT pieces, and
 * an inward ring stops short of the centre: past either, the rest is left out (`cappedBy` says which).
 * A piece on the centre has no circle: with rings, it stays alone and the rings around it hold `count` pieces per step.
 */
export function arrayRings(settings: ArrayCountSettings) {
  const count = clampArrayCount(settings.count);
  const spacing = Number.isFinite(settings.ringSpacing) ? (settings.ringSpacing as number) : 0;
  const asked = settings.mode === "circle" && spacing && Number.isFinite(settings.rings)
    ? Math.min(ARRAY_MAX_COUNT, Math.max(1, Math.round(settings.rings as number)))
    : 1;
  if (asked === 1) return { rings: [{ shift: 0, count }], capped: false, cappedBy: null };
  const radius = Math.max(0, settings.ringRadius ?? 0);
  const centred = radius < ON_CENTRE;
  const full = fullCircle(settings.angle ?? 360);
  const rings = [{ shift: 0, count: centred ? 1 : count }];
  let total = rings[0]!.count;
  let cappedBy: "centre" | "limit" | null = null;
  for (let ring = 1; ring < asked; ring += 1) {
    const shift = (centred ? Math.abs(spacing) : spacing) * ring;
    if (!centred && radius + shift < ON_CENTRE) {
      cappedBy = "centre";
      break;
    }
    // Gaps between neighbours: as many as pieces on a closed circle, one fewer on an arc with its two ends.
    const gaps = settings.ringsSameCount ? (full ? count : count - 1) : (full ? count : count - 1) * (centred ? ring : (radius + shift) / radius);
    const pieces = settings.ringsSameCount ? count : Math.max(full ? 1 : 2, Math.round(gaps) + (full ? 0 : 1));
    if (total + pieces > ARRAY_MAX_COUNT) {
      cappedBy = "limit";
      break;
    }
    rings.push({ shift, count: pieces });
    total += pieces;
  }
  return { rings, capped: cappedBy !== null, cappedBy };
}

/** Angle between neighbours of one ring; a ring of one piece has none. */
export function ringStepDegrees(count: number, angle: number) {
  if (count < 2) return 0;
  return fullCircle(angle) ? 360 / count * Math.sign(angle || 1) : angle / (count - 1);
}

const ringsTotal = (settings: ArrayCountSettings) => arrayRings(settings).rings.reduce((sum, ring) => sum + ring.count, 0);

/** The settings with the rings' starting radius: from the centre to the middle of the pieces (scene coordinates). */
export function arrayWithRingRadius<T extends ArraySettings>(settings: T, pieces: { minX: number; maxX: number; minZ: number; maxZ: number }): T {
  if (settings.mode !== "circle") return settings;
  // Y points to the back, -z in the scene.
  return { ...settings, ringRadius: Math.hypot((pieces.minX + pieces.maxX) / 2 - settings.centerX, -(pieces.minZ + pieces.maxZ) / 2 - settings.centerY) };
}

/** How many pieces the pattern makes, the original included: a grid's columns times its rows, a circle's rings. */
export function arrayPieceCount(settings: ArrayCountSettings) {
  if (settings.mode === "row") return clampArrayCount(settings.count);
  if (settings.mode !== "grid") return (settings.mode === "circle" ? ringsTotal(settings) : clampArrayCount(settings.count)) * arrayLayerCount(settings);
  const { columns, rows } = arrayGridSize(settings);
  return columns * rows * arrayLayerCount(settings);
}

/**
 * The layers of a grid or circle pattern (#2740), at least 1 and together with the pieces of one layer at most
 * ARRAY_MAX_COUNT, as many as a row may have: past that the layers are cut back. A row has none.
 */
export function arrayLayerCount(settings: ArrayCountSettings) {
  if (settings.mode === "row") return 1;
  const asked = Number.isFinite(settings.layers) ? Math.max(1, Math.round(settings.layers as number)) : 1;
  const perLayer = settings.mode === "grid" ? (({ columns, rows }) => columns * rows)(arrayGridSize(settings)) : ringsTotal(settings);
  return Math.min(asked, Math.max(1, Math.floor(ARRAY_MAX_COUNT / perLayer)));
}

/** The height each layer stands above the first, the first at 0. */
export function arrayLayerLifts(settings: ArrayCountSettings & Partial<Pick<ArraySettings, "layerSpacing">>) {
  const spacing = Number.isFinite(settings.layerSpacing) ? (settings.layerSpacing as number) : 0;
  return Array.from({ length: arrayLayerCount(settings) }, (_value, layer) => spacing * layer || 0);
}

/**
 * The settings with the circle centre moved to the pivot (scene x and z), or the same object when it already sits
 * there: a pivot dragged to a new place moves the pattern's circle with it (#638).
 */
export function arrayFollowingPivot(settings: ArraySettings, pivot: { x: number; z: number }): ArraySettings {
  const centerX = pivot.x;
  const centerY = -pivot.z;
  return settings.centerX === centerX && settings.centerY === centerY ? settings : { ...settings, centerX, centerY };
}

/**
 * Where a circle pattern turned its pieces, as the pivot they keep (#990): the circle's centre, at the height of a pivot that
 * stood there already, or else halfway up the pieces (`bottom` to `top`, scene y). The middle of the pieces' box is not it:
 * three legs round a ball fill a box wider one way than the other. Null for a row.
 */
export function arrayCirclePivot(settings: Pick<ArraySettings, "mode" | "centerX" | "centerY">, bottom: number, top: number, pivot?: { x: number; y: number; z: number } | null) {
  if (settings.mode !== "circle") return null;
  const x = settings.centerX;
  const z = -settings.centerY || 0;
  const onCentre = pivot && Math.abs(pivot.x - x) < 1e-6 && Math.abs(pivot.z - z) < 1e-6;
  return { x, y: onCentre ? pivot.y : (bottom + top) / 2, z };
}

export const ARRAY_MIN_COUNT = 2;
export const ARRAY_MAX_COUNT = 100;

export function clampArrayCount(count: number) {
  if (!Number.isFinite(count)) return ARRAY_MIN_COUNT;
  return Math.min(ARRAY_MAX_COUNT, Math.max(ARRAY_MIN_COUNT, Math.round(count)));
}

/**
 * A grid's columns and rows, each at least 1 - one column of rows is a line along Y - and together at most
 * ARRAY_MAX_COUNT pieces, as many as a row or a circle may have: past that the rows are cut back (`capped`).
 */
export function arrayGridSize(settings: Pick<ArraySettings, "count"> & Partial<Pick<ArraySettings, "rows">>) {
  const whole = (value: number | undefined, fallback: number) => (Number.isFinite(value) ? Math.round(value as number) : fallback);
  const columns = Math.min(ARRAY_MAX_COUNT, Math.max(1, whole(settings.count, 1)));
  const asked = Math.min(ARRAY_MAX_COUNT, Math.max(1, whole(settings.rows, 1)));
  const rows = Math.min(asked, Math.floor(ARRAY_MAX_COUNT / columns));
  return { columns, rows, capped: rows < asked };
}

/** Scene offsets of a grid's copies, row by row from the original's corner: the original itself (0, 0) is left out. */
export function gridOffsets(settings: Pick<ArraySettings, "count" | "spacingX"> & Partial<Pick<ArraySettings, "rows" | "rowSpacing">>) {
  const { columns, rows } = arrayGridSize(settings);
  const offsets: { dx: number; dz: number }[] = [];
  for (let row = 0; row < rows; row += 1) {
    for (let column = 0; column < columns; column += 1) {
      if (row === 0 && column === 0) continue;
      // Y points to the back, which is -z in the scene.
      offsets.push({ dx: settings.spacingX * column, dz: -(settings.rowSpacing ?? 0) * row || 0 });
    }
  }
  return offsets;
}

/** The three spacings of a row that steps `spacing` along one axis only - what a row was before it could use all three. */
export function singleAxisSpacing(direction: ArrayDirection, spacing: number) {
  return {
    spacingX: direction === "x" ? spacing : 0,
    spacingY: direction === "y" ? spacing : 0,
    spacingZ: direction === "z" ? spacing : 0,
  };
}

/** How large the pieces are along X, Y (to the back) and Z (up): what a gap between them adds to. */
export type ArrayPieceSize = { x: number; y: number; z: number };

/** A gap turned into a step along one axis: the pieces' size further, the way the gap runs. */
export function gapStep(gap: number, size: number) {
  return (gap < 0 ? -1 : 1) * (Math.abs(gap) + size);
}

/** The axis each spacing runs along. */
const SPACING_AXIS: Record<ArraySpacing, ArrayDirection> = { spacingX: "x", spacingY: "y", spacingZ: "z", rowSpacing: "y", layerSpacing: "z" };

/** The settings with gaps between the pieces (#2974) turned into steps; without `gap`, as they are. */
export function arrayWithGap<T extends Pick<ArraySettings, "mode" | "spacingX" | "spacingY" | "spacingZ" | "gap" | "gapRuns" | "rowSpacing" | "layerSpacing">>(settings: T, size: ArrayPieceSize): T {
  if (!settings.gap) return settings;
  const step = (key: ArraySpacing) => {
    const gap = settings[key] ?? 0;
    const run = settings.gapRuns?.[key];
    return run !== undefined ? gap + run * size[SPACING_AXIS[key]] : gapStep(gap, size[SPACING_AXIS[key]]);
  };
  const layerSpacing = step("layerSpacing");
  // A circle places its pieces itself; only its layers stand a distance apart.
  if (settings.mode === "circle") return { ...settings, gap: false, layerSpacing };
  if (settings.mode === "grid") {
    return { ...settings, gap: false, spacingX: step("spacingX"), rowSpacing: step("rowSpacing"), layerSpacing };
  }
  // A row's axis at 0 stays at 0, unless the pieces touched there; every axis at 0 is a row along X with the pieces touching.
  const moves = (key: ArraySpacing) => Boolean(settings[key] || settings.gapRuns?.[key]);
  const none = !moves("spacingX") && !moves("spacingY") && !moves("spacingZ");
  return {
    ...settings,
    gap: false,
    spacingX: none ? gapStep(0, size.x) : moves("spacingX") ? step("spacingX") : 0,
    spacingY: moves("spacingY") ? step("spacingY") : 0,
    spacingZ: moves("spacingZ") ? step("spacingZ") : 0,
  };
}

/** Free of the last digits a sum of millimetres leaves behind (49.5 - 44.6), so ticking to and fro adds nothing up. */
const cleanSpacing = (value: number) => Math.round(value * 1e9) / 1e9 || 0;

/**
 * Every spacing, those of the modes not shown too (they share the one box), turned from steps into gaps or back: the
 * pieces stay where they are, whatever the mode.
 */
function arrayGapSwitched(settings: ArraySettings, size: ArrayPieceSize): ArraySettings {
  if (settings.gap) {
    const row = arrayWithGap({ ...settings, mode: settings.mode === "grid" ? "grid" : "row" }, size);
    const { spacingY, spacingZ } = arrayWithGap({ ...settings, mode: "row" }, size);
    const { rowSpacing, layerSpacing } = arrayWithGap({ ...settings, mode: "grid" }, size);
    return {
      ...settings, gap: false, gapRuns: undefined,
      spacingX: cleanSpacing(row.spacingX), spacingY: cleanSpacing(spacingY), spacingZ: cleanSpacing(spacingZ),
      rowSpacing: cleanSpacing(rowSpacing ?? 0), layerSpacing: cleanSpacing(layerSpacing ?? 0),
    };
  }
  const gapRuns: ArraySettings["gapRuns"] = {};
  const gapOf = (key: ArraySpacing) => {
    const step = settings[key] ?? 0;
    const run = step < 0 ? -1 : 1;
    const gap = cleanSpacing(step - run * size[SPACING_AXIS[key]]);
    if (gap * run <= 0) gapRuns[key] = run;
    return gap;
  };
  const staysAtZero = (key: ArraySpacing) => {
    gapRuns[key] = 0;
    return 0;
  };
  // A row's axis the row does not move along stays at 0. X does move at 0 in a grid, where the columns lie on each other.
  const still = settings.mode !== "grid" && Boolean(settings.spacingY || settings.spacingZ);
  return {
    ...settings, gap: true, gapRuns,
    spacingX: settings.spacingX || !still ? gapOf("spacingX") : staysAtZero("spacingX"),
    spacingY: settings.spacingY ? gapOf("spacingY") : 0,
    spacingZ: settings.spacingZ ? gapOf("spacingZ") : 0,
    rowSpacing: gapOf("rowSpacing"), layerSpacing: gapOf("layerSpacing"),
  };
}

/** The settings with what the window changed: ticking or unticking `gap` turns the numbers the change does not set itself. */
export function arrayPatched(current: ArraySettings, patch: Partial<ArraySettings>, pieceSize: () => ArrayPieceSize): ArraySettings {
  const from = "gap" in patch && Boolean(patch.gap) !== Boolean(current.gap) ? arrayGapSwitched(current, pieceSize()) : current;
  const next = { ...from, ...patch };
  if (from.gapRuns) {
    const kept = Object.entries(from.gapRuns).filter(([key]) => next[key as ArraySpacing] === from[key as ArraySpacing]);
    next.gapRuns = kept.length > 0 ? Object.fromEntries(kept) : undefined;
  }
  return next;
}

/**
 * The row's spacings with a fit to a body worked out (pieces and body in scene coordinates): along the chosen axis only,
 * the step from arrayFitStep. Without a fit, or for a circle, the settings as they are.
 */
export function arrayWithFit<T extends Pick<ArraySettings, "mode" | "count" | "spacingX" | "spacingY" | "spacingZ" | "fit" | "gap">>(
  settings: T,
  pieces: { minX: number; maxX: number; minZ: number; maxZ: number },
  body: { minX: number; maxX: number; minZ: number; maxZ: number } | null,
): T {
  if (settings.mode !== "row" || !settings.fit || !body) return settings;
  if (settings.fit.axis === "x") {
    return { ...settings, gap: false, ...singleAxisSpacing("x", arrayFitStep(settings.count, { min: pieces.minX, max: pieces.maxX }, { min: body.minX, max: body.maxX })) };
  }
  // Y points to the back, -z in the scene: a step towards +z is a negative Y spacing.
  const step = arrayFitStep(settings.count, { min: pieces.minZ, max: pieces.maxZ }, { min: body.minZ, max: body.maxZ });
  return { ...settings, gap: false, ...singleAxisSpacing("y", -step || 0) };
}

/** Scene offset of the copy at `index` (1 = first copy) in a row. */
export function rowOffset(settings: Pick<ArraySettings, "spacingX" | "spacingY" | "spacingZ">, index: number) {
  // Y points to the back, which is -z in the scene; Z (up) is y.
  return { dx: settings.spacingX * index, dy: settings.spacingZ * index, dz: -settings.spacingY * index || 0 };
}

/**
 * A scene point, already turned to its place on the circle, moved away from or
 * towards the centre by `amount` along the line from the centre. A point that
 * sits on the centre has no direction of its own, so it goes the way the
 * circle has turned (`degrees` from X). This is what makes a spiral.
 */
export function moveAlongRadius(point: { x: number; z: number }, center: { x: number; y: number }, degrees: number, amount: number) {
  if (!amount) return { x: point.x, z: point.z };
  const relX = point.x - center.x;
  const relY = -point.z - center.y;
  const distance = Math.hypot(relX, relY);
  const radians = (degrees * Math.PI) / 180;
  const dirX = distance > 1e-9 ? relX / distance : Math.cos(radians);
  const dirY = distance > 1e-9 ? relY / distance : Math.sin(radians);
  return { x: center.x + dirX * (distance + amount), z: -(center.y + dirY * (distance + amount)) };
}

/**
 * Angle between neighbours on a circle. A full circle shares 360° among all
 * pieces - the last copy must not land on the original; an arc puts the first
 * and last piece on its two ends.
 */
export function circleStepDegrees(count: number, angle: number) {
  const pieces = clampArrayCount(count);
  const full = Math.abs(Math.abs(angle) - 360) < 1e-9 || Math.abs(angle) > 360;
  return full ? 360 / pieces * Math.sign(angle || 1) : angle / (pieces - 1);
}

/**
 * A scene point turned about the vertical axis through the centre (given in
 * user coordinates). Positive angles run counter-clockwise seen from above.
 */
export function rotateAroundVertical(point: { x: number; z: number }, center: { x: number; y: number }, degrees: number) {
  const radians = (degrees * Math.PI) / 180;
  const cos = Math.cos(radians);
  const sin = Math.sin(radians);
  // In user coordinates X = x and Y = -z; turn there, then go back.
  const relX = point.x - center.x;
  const relY = -point.z - center.y;
  const nextX = relX * cos - relY * sin;
  const nextY = relX * sin + relY * cos;
  return { x: center.x + nextX, z: -(center.y + nextY) };
}
