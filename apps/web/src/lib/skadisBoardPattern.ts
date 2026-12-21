import { MAX_SKADIS_PATTERN_RIB, MIN_SKADIS_PATTERN_RIB } from "@/lib/shapeSettingLimits";

/*
 * The Nordic Board's open pattern (skadisBoardPattern): a board that keeps its slots, its screw holes and its stiffness
 * but is printed with far less filament, because the plate between the slots is a net of ribs instead of solid.
 *
 * The openings follow the slot grid. Every slot of the board sits on a lattice 20 mm apart across and up, on every
 * second place; the places between, where a column has no slot, are the free places, and each free place has four slots
 * round it, left and right 20 mm away and above and below 20 mm away. So each free place is the middle of a diamond
 * whose four corners are slots, and the diamonds tile the board. The patterns are drawn into those diamonds:
 *
 * - "mesh": the diamond itself, less half a rib along each side. The ribs run diagonally from slot to slot, as in a
 *   wire mesh, and every slot sits in a knot where four ribs meet.
 * - "octagon": an eight-sided opening in each diamond, its four tips cut off square before the rings round the slots and
 *   its four slanting sides moved in until they are as long as its upright ones, with the slots in the solid squares
 *   between the octagons (the octagon and square tiling, drawn out to the slots' grid).
 * - "voronoi": a cell round every free place, each place moved a little in a direction of its own, so the cells look
 *   grown rather than drawn. The moves depend only on the place's position on the board's grid, so the same board
 *   always gets the same cells.
 *
 * Whatever the pattern, every slot keeps a solid ring round it, every screw hole a solid ring round its boss, the board
 * a solid frame round its edge and a split board a solid band along every cut, where its joints are. These are one and
 * a half ribs wide, because the hooks pull on the slots and the screws carry the board. Openings too narrow to print
 * cleanly are left out, and the rest get rounded corners, so no rib ends in a sharp notch.
 *
 * This file draws the openings before they are cut to the rings and the frame; skadisGeometry.ts cuts them and takes
 * them out of the board.
 */

export type SkadisBoardPattern = "solid" | "mesh" | "octagon" | "voronoi";
export const SKADIS_BOARD_PATTERNS: readonly SkadisBoardPattern[] = ["solid", "mesh", "octagon", "voronoi"];

/** The rib between two openings, in mm: the width a new pattern starts with. */
export const DEFAULT_SKADIS_PATTERN_RIB = 3;
export { MIN_SKADIS_PATTERN_RIB, MAX_SKADIS_PATTERN_RIB };
/** The rings round the slots and screw holes, the frame round the edge and the bands along the cuts: this many ribs wide. */
export const SKADIS_PATTERN_RING_FACTOR = 1.5;
/** How far a Voronoi cell's place moves at most, across and up, in mm. */
export const SKADIS_VORONOI_JITTER = 6;
/** The radius of the openings' corners, in mm; an opening narrower than twice it is left out. */
export const SKADIS_PATTERN_CORNER = 2;
/** An opening smaller than this, in mm², is left out: it saves next to nothing and prints badly. */
export const SKADIS_PATTERN_MIN_OPENING = 30;

/** The grid of the slots: 20 mm across and up, with a slot on every second place. */
const STEP = 20;

type Ring = Array<[number, number]>;

/** The pattern from the shape's setting: anything unknown is the solid board. */
export function normalizeSkadisBoardPattern(value?: string | null): SkadisBoardPattern {
  return SKADIS_BOARD_PATTERNS.includes(value as SkadisBoardPattern) ? (value as SkadisBoardPattern) : "solid";
}

/**
 * The pattern as it is stored on a shape: left out for the solid board and for every part but the board. A value that
 * is no pattern is refused, so a typing error in a request does not quietly leave the board solid.
 */
export function skadisBoardPatternSetting(value: unknown, part?: string | null): Exclude<SkadisBoardPattern, "solid"> | undefined {
  if (typeof value !== "string" || !SKADIS_BOARD_PATTERNS.includes(value as SkadisBoardPattern)) {
    throw new Error(`skadisBoardPattern must be one of ${SKADIS_BOARD_PATTERNS.join(", ")}`);
  }
  if (part !== "board" || value === "solid") return undefined;
  return value as Exclude<SkadisBoardPattern, "solid">;
}

/** The rib's width, in mm: the one a pattern starts with when unset, else held between the least and the largest. */
export function normalizeSkadisPatternRib(value?: number) {
  if (!Number.isFinite(value)) return DEFAULT_SKADIS_PATTERN_RIB;
  return Math.min(MAX_SKADIS_PATTERN_RIB, Math.max(MIN_SKADIS_PATTERN_RIB, value as number));
}

/** The solid ring round every slot and screw boss, the frame round the edge and the band along every cut, in mm. */
export function skadisPatternRing(rib?: number) {
  return SKADIS_PATTERN_RING_FACTOR * normalizeSkadisPatternRib(rib);
}

export type SkadisPatternInput = {
  pattern: SkadisBoardPattern;
  rib: number;
  /** The board: its width centred on x = 0, its height from y = 0. */
  width: number;
  height: number;
  /** The slots' centres, as skadisBoardLayout gives them, and a slot's size with its clearance. */
  slots: ReadonlyArray<{ x: number; y: number }>;
  slotWidth: number;
  slotHeight: number;
};

/** A deterministic number between -1 and 1 for a place of the grid, so the Voronoi cells are the same every time. */
function wobble(i: number, j: number, salt: number) {
  let h = Math.imul(i | 0, 374761393) ^ Math.imul(j | 0, 668265263) ^ Math.imul(salt, 2246822519);
  h = Math.imul(h ^ (h >>> 13), 3266489917);
  h ^= h >>> 16;
  return ((h >>> 0) / 4294967295) * 2 - 1;
}

/** A convex ring cut to the half-plane where (p - point) · normal <= 0, counter-clockwise as it was. */
function clipHalfPlane(ring: Ring, point: [number, number], normal: [number, number]): Ring {
  const n = ring.length;
  if (n === 0) return [];
  const px = point[0];
  const py = point[1];
  const nx = normal[0];
  const ny = normal[1];
  let allInside = true;
  let allOutside = true;
  for (let index = 0; index < n; index += 1) {
    const p = ring[index];
    const s = (p[0] - px) * nx + (p[1] - py) * ny;
    if (s > 0) allInside = false;
    else allOutside = false;
  }
  if (allInside) return ring;
  if (allOutside) return [];
  const out: Ring = [];
  for (let index = 0; index < n; index += 1) {
    const a = ring[index];
    const b = ring[(index + 1) % n];
    const sa = (a[0] - px) * nx + (a[1] - py) * ny;
    const sb = (b[0] - px) * nx + (b[1] - py) * ny;
    if (sa <= 0) out.push(a);
    if ((sa < 0 && sb > 0) || (sa > 0 && sb < 0)) {
      const t = sa / (sa - sb);
      out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]);
    }
  }
  return out;
}

/** The area of a ring, positive when it runs counter-clockwise. */
export function ringArea(ring: Ring) {
  let sum = 0;
  for (let index = 0; index < ring.length; index += 1) {
    const [x0, y0] = ring[index];
    const [x1, y1] = ring[(index + 1) % ring.length];
    sum += x0 * y1 - x1 * y0;
  }
  return sum / 2;
}

/**
 * The free places of the slot grid that can carry an opening on this board: the places between the slots, from a
 * slot of the board on, reaching a place beyond the board's edges so that the cells there are whole. Each comes with
 * its index on the grid, counted from that slot, for the Voronoi cells' moves.
 */
export function skadisFreePlaces(input: Pick<SkadisPatternInput, "width" | "height" | "slots">) {
  const anchor = input.slots[0] ?? { x: 0, y: input.height / 2 };
  const reach = 2 * STEP;
  const iFrom = Math.floor((-input.width / 2 - reach - anchor.x) / STEP);
  const iTo = Math.ceil((input.width / 2 + reach - anchor.x) / STEP);
  const jFrom = Math.floor((-reach - anchor.y) / STEP);
  const jTo = Math.ceil((input.height + reach - anchor.y) / STEP);
  const places: Array<{ x: number; y: number; i: number; j: number }> = [];
  for (let j = jFrom; j <= jTo; j += 1) {
    for (let i = iFrom; i <= iTo; i += 1) {
      // A slot where i + j is even, as on the board; the free places are the others.
      if (Math.abs(i + j) % 2 === 1) places.push({ x: anchor.x + i * STEP, y: anchor.y + j * STEP, i, j });
    }
  }
  return places;
}

/**
 * The openings of a pattern before they are cut to the rings round the slots and screw holes and to the frame, as
 * counter-clockwise rings: each cell already less half a rib along its sides, so that two cells side by side keep a
 * whole rib between them. The solid board has none.
 */
export function skadisPatternCells(input: SkadisPatternInput): Ring[] {
  const pattern = normalizeSkadisBoardPattern(input.pattern);
  if (pattern === "solid") return [];
  const rib = normalizeSkadisPatternRib(input.rib);
  const half = rib / 2;
  const places = skadisFreePlaces(input);
  if (pattern === "voronoi") return voronoiCells(places, half);
  // The diamond round a free place, its corners on the four slots round it: |dx| + |dy| <= STEP, less half a rib.
  const reach = STEP - half * Math.SQRT2;
  if (reach <= 0) return [];
  if (pattern === "mesh") {
    return places.map(({ x, y }) => [[x + reach, y], [x, y + reach], [x - reach, y], [x, y - reach]] as Ring);
  }
  // The octagon: the diamond with its tips cut off square where the rings round the four slots begin.
  const ring = SKADIS_PATTERN_RING_FACTOR * rib;
  const across = STEP - input.slotWidth / 2 - ring;
  const up = STEP - input.slotHeight / 2 - ring;
  // An opening less than twice its corners' radius across is left out on the board anyway.
  if (across < SKADIS_PATTERN_CORNER || up < SKADIS_PATTERN_CORNER) return [];
  // The slanting sides (|dx| + |dy| <= slant) as long as the upright ones, never past the diamond's own sides.
  const slant = Math.min(reach, (Math.SQRT2 * (across + up) + 2 * Math.max(across, up)) / (2 + Math.SQRT2));
  const cells: Ring[] = [];
  for (const { x, y } of places) {
    let cell: Ring = [[x + slant, y], [x, y + slant], [x - slant, y], [x, y - slant]];
    cell = clipHalfPlane(cell, [x + across, y], [1, 0]);
    cell = clipHalfPlane(cell, [x - across, y], [-1, 0]);
    cell = clipHalfPlane(cell, [x, y + up], [0, 1]);
    cell = clipHalfPlane(cell, [x, y - up], [0, -1]);
    if (cell.length >= 3 && ringArea(cell) > 0) cells.push(cell);
  }
  return cells;
}

/**
 * A Voronoi cell round every free place, each place moved by up to SKADIS_VORONOI_JITTER across and up: the part of
 * the plane nearer to it than to any other place, less half a rib towards each neighbour.
 */
function voronoiCells(places: ReadonlyArray<{ x: number; y: number; i: number; j: number }>, half: number): Ring[] {
  if (places.length === 0) return [];
  let iMin = Number.POSITIVE_INFINITY;
  let iMax = Number.NEGATIVE_INFINITY;
  let jMin = Number.POSITIVE_INFINITY;
  let jMax = Number.NEGATIVE_INFINITY;
  const seeds = places.map(({ x, y, i, j }) => {
    if (i < iMin) iMin = i;
    if (i > iMax) iMax = i;
    if (j < jMin) jMin = j;
    if (j > jMax) jMax = j;
    return { x: x + SKADIS_VORONOI_JITTER * wobble(i, j, 1), y: y + SKADIS_VORONOI_JITTER * wobble(i, j, 2), i, j };
  });
  // Flat grid indexed by (i, j) so neighbour lookup avoids string-key allocations across thousands of checks.
  const iSpan = iMax - iMin + 1;
  const jSpan = jMax - jMin + 1;
  const grid = new Array<{ x: number; y: number } | undefined>(iSpan * jSpan);
  for (let k = 0; k < seeds.length; k += 1) {
    const seed = seeds[k];
    grid[(seed.j - jMin) * iSpan + (seed.i - iMin)] = seed;
  }
  const box = STEP * 2;
  const cells: Ring[] = [];
  const planePoint: [number, number] = [0, 0];
  const planeNormal: [number, number] = [0, 0];
  for (let k = 0; k < seeds.length; k += 1) {
    const seed = seeds[k];
    let cell: Ring = [[seed.x - box, seed.y - box], [seed.x + box, seed.y - box], [seed.x + box, seed.y + box], [seed.x - box, seed.y + box]];
    const baseI = seed.i - iMin;
    const baseJ = seed.j - jMin;
    const djFrom = Math.max(-3, -baseJ);
    const djTo = Math.min(3, jSpan - 1 - baseJ);
    const diFrom = Math.max(-3, -baseI);
    const diTo = Math.min(3, iSpan - 1 - baseI);
    for (let dj = djFrom; dj <= djTo && cell.length >= 3; dj += 1) {
      const rowOffset = (baseJ + dj) * iSpan;
      for (let di = diFrom; di <= diTo && cell.length >= 3; di += 1) {
        if (di === 0 && dj === 0) continue;
        const other = grid[rowOffset + baseI + di];
        if (!other) continue;
        const nx = other.x - seed.x;
        const ny = other.y - seed.y;
        const length = Math.hypot(nx, ny);
        if (length < 1e-9) continue;
        const ux = nx / length;
        const uy = ny / length;
        // The side halfway between the two places, moved half a rib back towards this one.
        const at = length / 2 - half;
        planePoint[0] = seed.x + ux * at;
        planePoint[1] = seed.y + uy * at;
        planeNormal[0] = ux;
        planeNormal[1] = uy;
        cell = clipHalfPlane(cell, planePoint, planeNormal);
      }
    }
    if (cell.length >= 3 && ringArea(cell) > 1e-6) cells.push(cell);
  }
  return cells;
}
