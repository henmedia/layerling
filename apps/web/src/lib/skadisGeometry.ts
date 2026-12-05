import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
import type { ManifoldToplevel } from "manifold-3d";
import { loadedManifoldRuntime, requestManifoldRuntime } from "@/lib/manifoldHandle";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The Skådis hook (Discussion #1427): a plate with hooks on its back that hang in the slots of an IKEA Skådis
 * pegboard. The board has slots 5 mm wide and 15 mm tall on a 40 mm grid, with a second, staggered grid 20 mm across
 * and 20 mm down in between, and it is about 5 mm thick.
 *
 * The shape stands as it hangs on the wall: width (x) and height (y) are the plate's, the back (-z) faces the board.
 * Its depth is the whole depth, plate and hooks together, so the box the editor shows is the body's. Along the top of
 * the plate sits a row of hooks 40 mm apart, as many as the width holds, centred: each a tab that goes through a slot
 * and a lip that drops behind the board. Every 40 mm further down that the plate reaches, a row of straight pegs in
 * the slots below keeps the plate from tilting. Hook and lip together are shorter than the slot, so the hook goes in
 * straight and drops down; lifting it takes it off again.
 *
 * Something to hold - a cup, a shelf, a box - is drawn on the plate's front and combined with it.
 *
 * The inner corner above each tab and peg, where it leaves the plate, can be rounded (skadisFillet) so a load on the
 * plate does not pull on a sharp notch there. Only the top side is rounded: the bottom of a tab rests on the slot's
 * lower edge and the lip's front face lies against the back of the board, so material in those corners would hold the
 * plate off the board. The radius stays within the room the slot has above hook and lip while the hook goes in, before
 * it drops down (skadisMaxFillet), and within the plate above the top row.
 *
 * The outer edges can be rounded too (skadisRound, Discussion #1427): the convex edges and corners of tabs, lips and
 * pegs, and the visible edges of the plate, bin or cup. The concave corners where a tab meets the plate stay as they
 * are; they are the inner rounding's. Rounding only takes material off the hooks, so they still pass the slot, and the
 * radius is held to half the thinnest piece that hangs in it (skadisMaxRound), so every tab and lip keeps a flat face to
 * rest on. A rounded body is built by Manifold, like the bin and the cup.
 */

/** The IKEA Skådis board: its slots, their grid and its thickness, in mm. */
export const SKADIS_SLOT_WIDTH = 5;
export const SKADIS_SLOT_HEIGHT = 15;
export const SKADIS_PITCH = 40;
export const SKADIS_BOARD_THICKNESS = 5;

export const DEFAULT_SKADIS_WIDTH = 30;
export const DEFAULT_SKADIS_HEIGHT = 30;
export const DEFAULT_SKADIS_PLATE = 4;
export const DEFAULT_SKADIS_CLEARANCE = 0.2;
export const MAX_SKADIS_CLEARANCE = 1;
export const MIN_SKADIS_PLATE = 1;

/** How tall the tab through the slot is, and how far the lip reaches below it and how thick it is. */
const TAB_HEIGHT = 5;
const LIP_DROP = 6;
const LIP_THICKNESS = 3;
/** Room left between the top of the plate and the top of the hooks. */
const TOP_MARGIN = 2;
/** Room left between an outer hook and the side of the plate. */
const SIDE_MARGIN = 1;

/** A new hook rounds its inner corners by 1 mm; a hook saved without the setting keeps its sharp corners. */
export const DEFAULT_SKADIS_FILLET = 1;
/** The rounded corners stay inside the room left on the plate above the top row of hooks. */
export const MAX_SKADIS_FILLET = TOP_MARGIN;
/** Grid stops closer than this are one stop (sortedStops), so a radius below it is no rounding. */
const STOP_TOLERANCE = 1e-6;
/** How many straight pieces draw a quarter circle of a rounded corner. */
const FILLET_SEGMENTS = 8;
/**
 * The outer rounding is at most half the lip's thickness, the thinnest piece behind the plate: tab (5 mm tall, 4.6 mm
 * wide at 0.2 mm room), lip (3 mm thick) and peg keep a flat face, and the lip still reaches 4.5 mm below the slot.
 */
export const MAX_SKADIS_ROUND = Math.min(LIP_THICKNESS, TAB_HEIGHT, SKADIS_SLOT_WIDTH - 2 * 1) / 2;
/** How many pieces draw a quarter circle of an outer rounding. */
const ROUND_SEGMENTS = 6;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeSkadisClearance(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_CLEARANCE, 0, MAX_SKADIS_CLEARANCE);
}

/**
 * How much taller than hook and lip the slot is where the tab's corners pass it: the slot's ends are half circles, so
 * it is shorter at the sides of the tab than in its middle. Below 0 the hook itself is too tall for the slot.
 */
function slotRoomAboveHook(clearance?: number) {
  const gap = normalizeSkadisClearance(clearance);
  const end = SKADIS_SLOT_WIDTH / 2;
  const half = Math.min(end, SKADIS_SLOT_WIDTH / 2 - gap);
  const usable = SKADIS_SLOT_HEIGHT - 2 * (end - Math.sqrt(end ** 2 - half ** 2));
  return usable - TAB_HEIGHT - LIP_DROP;
}

/**
 * How far a rounded corner of this radius reaches above the tab where the board's front face is. The hook goes in
 * until the lip is behind the board - the plate is then twice the room in the slot away from the board - and only then
 * drops; up to that moment hook and lip are in the slot together, so only this part of the rounding passes with them.
 */
export function skadisFilletRiseAtBoard(radius: number, clearance?: number) {
  const behindPlate = 2 * normalizeSkadisClearance(clearance);
  if (radius <= behindPlate) return 0;
  return radius - Math.sqrt(radius ** 2 - (radius - behindPlate) ** 2);
}

/** The largest rounding that still lets hook and lip pass the slot together with this much room in it. */
export function skadisMaxFillet(clearance?: number) {
  const room = slotRoomAboveHook(clearance);
  if (room <= 0) return 0;
  if (skadisFilletRiseAtBoard(MAX_SKADIS_FILLET, clearance) <= room) return MAX_SKADIS_FILLET;
  // The rise grows with the radius, so the largest radius that fits is found by halving the range.
  let low = 0;
  let high = MAX_SKADIS_FILLET;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (skadisFilletRiseAtBoard(middle, clearance) <= room) low = middle;
    else high = middle;
  }
  return Math.floor(low * 100) / 100;
}

/**
 * The radius of the rounded inner corners above the tabs and pegs; a missing or broken value is no rounding. It is
 * held to what still passes the slot with this much room in it.
 */
export function normalizeSkadisFillet(value?: number, clearance?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : 0, 0, skadisMaxFillet(clearance));
}

/**
 * The largest outer rounding: half the thinnest piece in the slot - the lip's thickness, the tab's height or its width
 * across the slot, which shrinks with the room - so each keeps a flat face where it rests on the board.
 */
export function skadisMaxRound(clearance?: number) {
  const tabWidth = SKADIS_SLOT_WIDTH - 2 * normalizeSkadisClearance(clearance);
  return Math.floor((Math.min(LIP_THICKNESS, TAB_HEIGHT, tabWidth) / 2) * 100) / 100;
}

/** The radius of the rounded outer edges; a missing or broken value is none, the sharp look of before. */
export function normalizeSkadisRound(value?: number, clearance?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : 0, 0, skadisMaxRound(clearance));
}

/** How deep the hooks reach behind the plate: through the board, with room, and the lip behind it. */
export function skadisHookDepth(clearance?: number) {
  return SKADIS_BOARD_THICKNESS + 2 * normalizeSkadisClearance(clearance) + LIP_THICKNESS;
}

/** The plate's thickness: the shape's depth less the hooks behind it, at least 1 mm. */
export function skadisPlateThickness(depth: number, clearance?: number) {
  return Math.max(MIN_SKADIS_PLATE, depth - skadisHookDepth(clearance));
}

/** The shape's depth for a plate of this thickness. */
export function skadisDepthForPlate(plate: number, clearance?: number) {
  return Math.max(MIN_SKADIS_PLATE, plate) + skadisHookDepth(clearance);
}

/** The smallest plate that still carries one hook: as wide as the tab, as tall as the lip below the top margin. */
export const MIN_SKADIS_WIDTH = SKADIS_SLOT_WIDTH;
export const MIN_SKADIS_HEIGHT = TAB_HEIGHT + LIP_DROP + TOP_MARGIN;

export type SkadisLayout = {
  /** The centres of the hook columns along x. */
  columns: number[];
  /** Where the tab of the top row starts and ends in y. */
  tabBottom: number;
  tabTop: number;
  /** The bottoms of the tabs of the peg rows further down (y), 40 mm apart. */
  pegRows: number[];
  /** The tab's width across the slot. */
  tabWidth: number;
};

/** Where the hooks and pegs sit on a plate of this size. */
export function skadisLayout(width: number, height: number, clearance?: number): SkadisLayout {
  const gap = normalizeSkadisClearance(clearance);
  const tabWidth = SKADIS_SLOT_WIDTH - 2 * gap;
  const safeWidth = Math.max(MIN_SKADIS_WIDTH, width);
  const safeHeight = Math.max(MIN_SKADIS_HEIGHT, height);
  const reach = Math.max(0, safeWidth - tabWidth - 2 * SIDE_MARGIN);
  const count = Math.floor(reach / SKADIS_PITCH + 1e-9) + 1;
  const columns = Array.from({ length: count }, (_, index) => (index - (count - 1) / 2) * SKADIS_PITCH);
  const tabTop = safeHeight - TOP_MARGIN;
  const tabBottom = tabTop - TAB_HEIGHT;
  const pegRows: number[] = [];
  for (let bottom = tabBottom - SKADIS_PITCH; bottom >= 0; bottom -= SKADIS_PITCH) pegRows.push(bottom);
  return { columns, tabBottom, tabTop, pegRows, tabWidth };
}

export type SkadisBox = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };
/**
 * A rounded inner corner along x, from x0 to x1: below it a body whose top is at y, in front of it a body whose back is
 * at z. It fills the corner up to a quarter circle of radius r whose middle is at (y + r, z - r).
 */
export type SkadisFillet = { x0: number; x1: number; y: number; z: number; r: number };

type SkadisBodyOptions = Pick<WorkplaneShape, "width" | "height" | "depth" | "skadisClearance" | "skadisFillet">;

/** The body as boxes: the plate, and per column the hook's tab and lip and the pegs below. */
export function skadisBoxes(shape: SkadisBodyOptions): SkadisBox[] {
  return skadisBody(shape).boxes;
}

/** The rounded inner corners above every tab and peg, where they leave the plate; none for a radius of 0. */
export function skadisFillets(shape: SkadisBodyOptions): SkadisFillet[] {
  return skadisBody(shape).fillets;
}

/** The hook plate's measures: its size held to the least, the room, the plate and where its back lies. */
function skadisHookPlan(shape: SkadisBodyOptions) {
  const width = Math.max(MIN_SKADIS_WIDTH, shape.width);
  const height = Math.max(MIN_SKADIS_HEIGHT, shape.height);
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const plate = skadisPlateThickness(shape.depth ?? DEFAULT_SKADIS_PLATE, gap);
  const depth = plate + skadisHookDepth(gap);
  const front = depth / 2;
  return { width, height, gap, plate, depth, front, plateBack: front - plate };
}

function skadisBody(shape: SkadisBodyOptions): { boxes: SkadisBox[]; fillets: SkadisFillet[] } {
  const { width, height, gap, front, plateBack } = skadisHookPlan(shape);
  const radius = normalizeSkadisFillet(shape.skadisFillet, gap);
  return {
    boxes: [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front }, ...skadisHookBoxes(width, height, plateBack, gap)],
    fillets: skadisHookFillets(width, height, plateBack, gap, radius),
  };
}

/**
 * The hooks and pegs alone, for a back of this width and height whose back face lies at `plateBack`: per column the
 * hook's tab and lip and the pegs below. `overlap` lets each piece reach that far into the one in front of it, so that
 * Manifold joins them as one body rather than as pieces touching face to face.
 */
export function skadisHookBoxes(width: number, height: number, plateBack: number, clearance?: number, overlap = 0): SkadisBox[] {
  const gap = normalizeSkadisClearance(clearance);
  const tabBack = plateBack - (SKADIS_BOARD_THICKNESS + 2 * gap);
  const lipBack = tabBack - LIP_THICKNESS;
  const layout = skadisLayout(width, height, gap);
  const half = layout.tabWidth / 2;
  const boxes: SkadisBox[] = [];
  for (const x of layout.columns) {
    boxes.push({ x0: x - half, x1: x + half, y0: layout.tabBottom, y1: layout.tabTop, z0: tabBack, z1: plateBack + overlap });
    boxes.push({ x0: x - half, x1: x + half, y0: Math.max(0, layout.tabBottom - LIP_DROP), y1: layout.tabTop, z0: lipBack, z1: tabBack + overlap });
    for (const bottom of layout.pegRows) {
      boxes.push({ x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: tabBack, z1: plateBack + overlap });
    }
  }
  return boxes;
}

/**
 * The rounded inner corners above every tab and peg of a back whose back face lies at `plateBack`, `radius` big; none
 * for 0. `inset` keeps them that far from the sides of the tab, where its outer edges are rounded.
 */
export function skadisHookFillets(width: number, height: number, plateBack: number, clearance: number | undefined, radius: number, inset = 0): SkadisFillet[] {
  if (radius <= STOP_TOLERANCE) return [];
  const layout = skadisLayout(width, height, clearance);
  const half = layout.tabWidth / 2 - inset;
  if (half <= 0.05) return [];
  const fillets: SkadisFillet[] = [];
  for (const x of layout.columns) {
    for (const top of [layout.tabTop, ...layout.pegRows.map((bottom) => bottom + TAB_HEIGHT)]) {
      fillets.push({ x0: x - half, x1: x + half, y: top, z: plateBack, r: radius });
    }
  }
  return fillets;
}

function sortedStops(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.filter((value, index) => index === 0 || value - sorted[index - 1] > 1e-6);
}

/**
 * A closed, watertight body from boxes that touch only face to face. The boxes are laid on one grid through all their
 * sides; a face of the grid becomes part of the surface where a filled cell meets an empty one, so the corners on the
 * grid are shared and the surface has no cracks or T-junctions.
 *
 * A rounded corner adds its far ends to the grid too, so it fills exactly one empty cell in y and z. That cell's two
 * faces against the bodies are left out and the quarter circle is drawn instead, from grid corner to grid corner, with
 * a flat end where the cell beside it in x is not rounded as well.
 */
function boxesToGeometry(boxes: SkadisBox[], fillets: SkadisFillet[] = []) {
  const xs = sortedStops(boxes.flatMap((box) => [box.x0, box.x1]).concat(fillets.flatMap((fillet) => [fillet.x0, fillet.x1])));
  const ys = sortedStops(boxes.flatMap((box) => [box.y0, box.y1]).concat(fillets.flatMap((fillet) => [fillet.y, fillet.y + fillet.r])));
  const zs = sortedStops(boxes.flatMap((box) => [box.z0, box.z1]).concat(fillets.flatMap((fillet) => [fillet.z - fillet.r, fillet.z])));
  const nx = xs.length - 1;
  const ny = ys.length - 1;
  const nz = zs.length - 1;
  const filled = new Uint8Array(Math.max(0, nx * ny * nz));
  const cell = (i: number, j: number, k: number) => (i * ny + j) * nz + k;
  for (let i = 0; i < nx; i += 1) {
    const cx = (xs[i] + xs[i + 1]) / 2;
    for (let j = 0; j < ny; j += 1) {
      const cy = (ys[j] + ys[j + 1]) / 2;
      for (let k = 0; k < nz; k += 1) {
        const cz = (zs[k] + zs[k + 1]) / 2;
        if (boxes.some((box) => cx > box.x0 && cx < box.x1 && cy > box.y0 && cy < box.y1 && cz > box.z0 && cz < box.z1)) {
          filled[cell(i, j, k)] = 1;
        }
      }
    }
  }
  const isFilled = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && filled[cell(i, j, k)] === 1;
  // The empty cells a rounded corner fills, with its radius. A corner is only drawn where its cell is exactly the
  // corner's square in y and z and empty, with bodies below and in front, so the faces it replaces are really there.
  const rounded = new Map<number, number>();
  const stopIndex = (stops: number[], value: number) => stops.findIndex((stop) => Math.abs(stop - value) <= STOP_TOLERANCE);
  for (const fillet of fillets) {
    const j = stopIndex(ys, fillet.y);
    const k = stopIndex(zs, fillet.z - fillet.r);
    if (j < 0 || k < 0 || j + 1 >= ys.length || k + 1 >= zs.length) continue;
    if (Math.abs(ys[j + 1] - (fillet.y + fillet.r)) > STOP_TOLERANCE || Math.abs(zs[k + 1] - fillet.z) > STOP_TOLERANCE) continue;
    for (let i = 0; i < nx; i += 1) {
      const cx = (xs[i] + xs[i + 1]) / 2;
      if (cx <= fillet.x0 || cx >= fillet.x1) continue;
      if (isFilled(i, j, k) || !isFilled(i, j - 1, k) || !isFilled(i, j, k + 1)) continue;
      rounded.set(cell(i, j, k), fillet.r);
    }
  }
  const isRounded = (i: number, j: number, k: number) => i >= 0 && j >= 0 && k >= 0 && i < nx && j < ny && k < nz && rounded.has(cell(i, j, k));

  const positions: number[] = [];
  const indices: number[] = [];
  const corners = new Map<number, number>();
  const corner = (i: number, j: number, k: number) => {
    const key = (i * (ny + 1) + j) * (nz + 1) + k;
    let index = corners.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      positions.push(xs[i], ys[j], zs[k]);
      corners.set(key, index);
    }
    return index;
  };
  // One quad, its corners counter-clockwise seen from outside.
  const quad = (a: number, b: number, c: number, d: number) => indices.push(a, b, c, a, c, d);
  for (let i = 0; i < nx; i += 1) {
    for (let j = 0; j < ny; j += 1) {
      for (let k = 0; k < nz; k += 1) {
        if (!isFilled(i, j, k)) continue;
        if (!isFilled(i - 1, j, k)) quad(corner(i, j, k), corner(i, j, k + 1), corner(i, j + 1, k + 1), corner(i, j + 1, k));
        if (!isFilled(i + 1, j, k)) quad(corner(i + 1, j, k), corner(i + 1, j + 1, k), corner(i + 1, j + 1, k + 1), corner(i + 1, j, k + 1));
        if (!isFilled(i, j - 1, k)) quad(corner(i, j, k), corner(i + 1, j, k), corner(i + 1, j, k + 1), corner(i, j, k + 1));
        if (!isFilled(i, j + 1, k) && !isRounded(i, j + 1, k)) quad(corner(i, j + 1, k), corner(i, j + 1, k + 1), corner(i + 1, j + 1, k + 1), corner(i + 1, j + 1, k));
        if (!isFilled(i, j, k - 1) && !isRounded(i, j, k - 1)) quad(corner(i, j, k), corner(i, j + 1, k), corner(i + 1, j + 1, k), corner(i + 1, j, k));
        if (!isFilled(i, j, k + 1)) quad(corner(i, j, k + 1), corner(i + 1, j, k + 1), corner(i + 1, j + 1, k + 1), corner(i, j + 1, k + 1));
      }
    }
  }
  // The rounded corners. The arc runs from the body below (grid corner j, k) to the body in front (j + 1, k + 1); its
  // inner points are shared between the curved strip and the flat ends beside it.
  const arcPoints = new Map<string, number>();
  const arcPoint = (i: number, j: number, k: number, step: number, radius: number) => {
    if (step === 0) return corner(i, j, k);
    if (step === FILLET_SEGMENTS) return corner(i, j + 1, k + 1);
    const key = `${i}:${j}:${k}:${step}`;
    let index = arcPoints.get(key);
    if (index === undefined) {
      const angle = (step / FILLET_SEGMENTS) * (Math.PI / 2);
      index = positions.length / 3;
      positions.push(xs[i], ys[j] + radius - radius * Math.cos(angle), zs[k] + radius * Math.sin(angle));
      arcPoints.set(key, index);
    }
    return index;
  };
  for (const [key, radius] of rounded) {
    const k = key % nz;
    const j = ((key - k) / nz) % ny;
    const i = (key - k - j * nz) / (nz * ny);
    for (let step = 0; step < FILLET_SEGMENTS; step += 1) {
      quad(arcPoint(i, j, k, step, radius), arcPoint(i, j, k, step + 1, radius), arcPoint(i + 1, j, k, step + 1, radius), arcPoint(i + 1, j, k, step, radius));
    }
    // The flat ends close the corner against the faces of the bodies, so they fan out from the corner's inside edge.
    const inside = [corner(i, j, k + 1), corner(i + 1, j, k + 1)];
    if (!isRounded(i - 1, j, k)) {
      for (let step = 0; step < FILLET_SEGMENTS; step += 1) indices.push(inside[0], arcPoint(i, j, k, step + 1, radius), arcPoint(i, j, k, step, radius));
    }
    if (!isRounded(i + 1, j, k)) {
      for (let step = 0; step < FILLET_SEGMENTS; step += 1) indices.push(inside[1], arcPoint(i + 1, j, k, step, radius), arcPoint(i + 1, j, k, step + 1, radius));
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  return indexed;
}

export type SkadisGeometryOptions = Pick<
  WorkplaneShape,
  "width" | "height" | "depth" | "skadisClearance" | "skadisFillet" | "skadisRound" | "skadisPart" | "skadisWall" | "skadisFloor" | "skadisCornerRadius" | "skadisBoard" | "skadisScrewHoles"
>;

/*
 * The parts beside the hook: a bin, a round cup and the pegboard itself, as SKÅPA and Skrädda make
 * them, but as shapes of the editor. The bin and the cup are the hook's plate grown into a holder: they stand as they
 * hang, their back against the board, and carry the same hooks and pegs on it, one column per 40 mm of their width and
 * one row of pegs per 40 mm of their height. Drawn bigger, they get more hooks, not stretched ones. Their depth is the
 * holder and the hooks behind it together, as the hook's is its plate and hooks.
 *
 * The board is the other side: a plate with the board's slots, 5 x 15 mm, in columns 20 mm apart with every second
 * column 20 mm higher, each column's slots 40 mm apart. Screw holes sit where a column has no slot, in its four corners,
 * with a boss behind each that keeps the board off the wall so the hooks' lips find room behind it; its depth is the
 * board and the bosses together.
 *
 * All three are cut and joined by Manifold. Until it has loaded they are drawn plain (the bin and the cup square, the
 * board without slots), and the viewport draws them again once it is there (manifoldRevision in the cache key).
 */

export type SkadisPart = "hook" | "bin" | "cup" | "board";
export const SKADIS_PARTS: readonly SkadisPart[] = ["hook", "bin", "cup", "board"];

export function normalizeSkadisPart(value?: string | null): SkadisPart {
  return SKADIS_PARTS.includes(value as SkadisPart) ? (value as SkadisPart) : "hook";
}

export const DEFAULT_SKADIS_WALL = 2;
export const MIN_SKADIS_WALL = 0.8;
export const MAX_SKADIS_WALL = 10;
export const DEFAULT_SKADIS_FLOOR = 2;
export const MAX_SKADIS_FLOOR = 20;
export const DEFAULT_SKADIS_CORNER_RADIUS = 5;
export const MAX_SKADIS_CORNER_RADIUS = 50;
/** The board's thickness: IKEA's is about 5 mm, and the hooks are made for that. */
export const DEFAULT_SKADIS_BOARD = 5;
export const MIN_SKADIS_BOARD = 3;
export const MAX_SKADIS_BOARD = 10;
/** How far the bosses behind the board hold it off the wall: room for a hook's lip, 3 mm thick, with play. */
export const DEFAULT_SKADIS_SPACER = 8;
export const MAX_SKADIS_SPACER = 50;
/** A screw hole for a 4 mm wood screw with a countersunk head, and the boss round it. */
export const SKADIS_SCREW_HOLE = 4.5;
export const SKADIS_SCREW_HEAD = 9;
export const SKADIS_BOSS_DIAMETER = 12;
/** The distance of the board's columns and of its staggered rows. */
export const SKADIS_BOARD_STEP = SKADIS_PITCH / 2;
/** The least room between a slot and the board's edge. */
const BOARD_EDGE = 7.5;

/** The size a part starts with from the library. */
export const SKADIS_PART_START: Record<Exclude<SkadisPart, "hook">, { width: number; height: number; holder: number }> = {
  bin: { width: 80, height: 50, holder: 50 },
  cup: { width: 60, height: 90, holder: 60 },
  board: { width: 200, height: 200, holder: DEFAULT_SKADIS_BOARD + DEFAULT_SKADIS_SPACER },
};

export function normalizeSkadisWall(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_WALL, MIN_SKADIS_WALL, MAX_SKADIS_WALL);
}

/** The floor's thickness; a cup may have none, and is then a ring open at the bottom (a spray can, a roll of tape). */
export function normalizeSkadisFloor(value: number | undefined, part: SkadisPart) {
  const floor = clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_FLOOR, 0, MAX_SKADIS_FLOOR);
  return part === "cup" ? floor : Math.max(MIN_SKADIS_WALL, floor);
}

export function normalizeSkadisCornerRadius(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_CORNER_RADIUS, 0, MAX_SKADIS_CORNER_RADIUS);
}

export function normalizeSkadisBoard(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_BOARD, MIN_SKADIS_BOARD, MAX_SKADIS_BOARD);
}

/** The holder's depth, front to back, of a bin or cup: the shape's depth less the hooks behind it. */
export function skadisHolderDepth(depth: number, clearance?: number) {
  return Math.max(MIN_SKADIS_WIDTH, depth - skadisHookDepth(clearance));
}

/** The shape's depth for a bin or cup this deep. */
export function skadisDepthForHolder(holder: number, clearance?: number) {
  return Math.max(MIN_SKADIS_WIDTH, holder) + skadisHookDepth(clearance);
}

/** How far the bosses hold the board off the wall: the depth less the board, nothing without screw holes. */
export function skadisSpacer(shape: Pick<WorkplaneShape, "depth" | "skadisBoard" | "skadisScrewHoles">) {
  if (shape.skadisScrewHoles === false) return 0;
  return clamp((shape.depth ?? 0) - normalizeSkadisBoard(shape.skadisBoard), 0, MAX_SKADIS_SPACER);
}

/** The smallest bin or cup: room for the walls round a 1 mm inside, and the hook's height. */
export function skadisMinimumSize(part: SkadisPart, wall?: number) {
  if (part === "hook") return { width: MIN_SKADIS_WIDTH, height: MIN_SKADIS_HEIGHT };
  if (part === "board") return { width: 30, height: 30 };
  const across = 2 * normalizeSkadisWall(wall) + 1;
  return { width: Math.max(MIN_SKADIS_WIDTH, across), height: MIN_SKADIS_HEIGHT };
}

export type SkadisBoardLayout = {
  /** The centres of the slots. */
  slots: Array<{ x: number; y: number }>;
  /** The centres of the screw holes, where a corner column has no slot. */
  screws: Array<{ x: number; y: number }>;
};

/**
 * The board's slots: columns 20 mm apart and places 20 mm apart up each column, centred on the board, with a slot on
 * every second place, the next column's shifted by one. That is the Skådis pattern: in each column the slots are 40 mm
 * apart, and the columns beside it have theirs halfway between. The free places in the four corner columns take the
 * screw holes, as far out as they go.
 */
export function skadisBoardLayout(width: number, height: number, clearance?: number, screws = true): SkadisBoardLayout {
  const gap = normalizeSkadisClearance(clearance);
  const slotWidth = SKADIS_SLOT_WIDTH + 2 * gap;
  const slotHeight = SKADIS_SLOT_HEIGHT + 2 * gap;
  const columns = Math.max(1, Math.floor((width - 2 * BOARD_EDGE - slotWidth) / SKADIS_BOARD_STEP + 1e-9) + 1);
  const places = Math.max(1, Math.floor((height - 2 * BOARD_EDGE - slotHeight) / SKADIS_BOARD_STEP + 1e-9) + 1);
  const xAt = (i: number) => (i - (columns - 1) / 2) * SKADIS_BOARD_STEP;
  const yAt = (k: number) => height / 2 + (k - (places - 1) / 2) * SKADIS_BOARD_STEP;
  const slots: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < columns; i += 1) {
    for (let k = 0; k < places; k += 1) if ((i + k) % 2 === 0) slots.push({ x: xAt(i), y: yAt(k) });
  }
  const found = new Map<string, { x: number; y: number }>();
  if (screws && places >= 2) {
    for (const i of [0, columns - 1]) {
      const low = (i + 1) % 2;
      const high = (places - 1) - ((i + places - 1) % 2 === 1 ? 0 : 1);
      for (const k of [low, high]) {
        if (k < 0 || k >= places) continue;
        found.set(`${i}:${k}`, { x: xAt(i), y: yAt(k) });
      }
    }
  }
  return { slots, screws: [...found.values()] };
}

type Ring = Array<[number, number]>;

/** A rectangle with rounded corners, counter-clockwise; `radii` for the corners at (x0,y0), (x1,y0), (x1,y1), (x0,y1). */
function roundedRectangle(x0: number, y0: number, x1: number, y1: number, radii: [number, number, number, number]): Ring {
  const most = Math.max(0, Math.min(x1 - x0, y1 - y0) / 2 - 1e-3);
  const [a, b, c, d] = radii.map((radius) => clamp(radius, 0, most));
  const ring: Ring = [];
  const arc = (cx: number, cy: number, radius: number, from: number) => {
    if (radius <= 1e-6) {
      ring.push([cx, cy]);
      return;
    }
    const steps = Math.max(4, Math.min(24, Math.ceil(radius * 1.5)));
    for (let step = 0; step <= steps; step += 1) {
      const angle = from + (step / steps) * (Math.PI / 2);
      ring.push([cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)]);
    }
  };
  arc(x0 + a, y0 + a, a, Math.PI);
  arc(x1 - b, y0 + b, b, -Math.PI / 2);
  arc(x1 - c, y1 - c, c, 0);
  arc(x0 + d, y1 - d, d, Math.PI / 2);
  return ring;
}

/** An ellipse round (cx, cy), counter-clockwise. */
function ellipse(cx: number, cy: number, rx: number, ry: number, steps = 96): Ring {
  return Array.from({ length: steps }, (_, step) => {
    const angle = (step / steps) * Math.PI * 2;
    return [cx + rx * Math.cos(angle), cy + ry * Math.sin(angle)] as [number, number];
  });
}

type Solid = ReturnType<ManifoldToplevel["Manifold"]["cube"]>;

/** The parts' fields, held inside their ranges, and where their back lies. */
function skadisPartPlan(options: SkadisGeometryOptions) {
  const part = normalizeSkadisPart(options.skadisPart);
  const wall = normalizeSkadisWall(options.skadisWall);
  const minimum = skadisMinimumSize(part, wall);
  const width = Math.max(minimum.width, options.width);
  const height = Math.max(minimum.height, options.height);
  const gap = normalizeSkadisClearance(options.skadisClearance);
  const floor = Math.min(normalizeSkadisFloor(options.skadisFloor, part), Math.max(0, height - 1));
  const corner = normalizeSkadisCornerRadius(options.skadisCornerRadius);
  const holder = skadisHolderDepth(options.depth ?? 0, gap);
  const depth = part === "board" ? Math.max(normalizeSkadisBoard(options.skadisBoard), options.depth ?? 0) : holder + skadisHookDepth(gap);
  const front = depth / 2;
  const fillet = part === "board" ? 0 : normalizeSkadisFillet(options.skadisFillet, gap);
  const round = part === "board" ? 0 : normalizeSkadisRound(options.skadisRound, gap);
  return { part, wall, width, height, gap, floor, corner, holder, depth, front, plateBack: front - holder, fillet, round };
}

/** The bin, cup or board drawn plain from boxes, while Manifold is not there yet. */
function skadisPlainBoxes(options: SkadisGeometryOptions): SkadisBox[] {
  const plan = skadisPartPlan(options);
  const { width, height, wall, front, plateBack } = plan;
  if (plan.part === "board") {
    const board = normalizeSkadisBoard(options.skadisBoard);
    return [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: front - board, z1: front }];
  }
  const floor = Math.max(plan.floor, 0);
  const boxes: SkadisBox[] = [
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: plateBack + wall },
    { x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: front - wall, z1: front },
    { x0: -width / 2, x1: -width / 2 + wall, y0: 0, y1: height, z0: plateBack, z1: front },
    { x0: width / 2 - wall, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front },
  ];
  if (floor > 0) boxes.push({ x0: -width / 2, x1: width / 2, y0: 0, y1: floor, z0: plateBack, z1: front });
  return [...boxes, ...skadisHookBoxes(width, height, plateBack, plan.gap)];
}

type Vec3 = [number, number, number];

/**
 * The points a rounded box is the hull of: an eighth of a sphere of radius r in each corner, or, on the face `flat`
 * (the one that joins the plate or lies on the board), a quarter circle in that face, so that face stays flat and only
 * its corners in x and y are round.
 */
function roundedBoxPoints(box: SkadisBox, radius: number, flat: "front" | "back" | null = null): Vec3[] {
  const r = clamp(radius, 0, Math.min(box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0) / 2 - 1e-4);
  const points: Vec3[] = [];
  const n = r > 1e-6 ? ROUND_SEGMENTS : 0;
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const cx = sx < 0 ? box.x0 + r : box.x1 - r;
        const cy = sy < 0 ? box.y0 + r : box.y1 - r;
        const onFlat = (flat === "front" && sz > 0) || (flat === "back" && sz < 0);
        const cz = onFlat ? (sz < 0 ? box.z0 : box.z1) : sz < 0 ? box.z0 + r : box.z1 - r;
        for (let a = 0; a <= n; a += 1) {
          const polar = onFlat ? Math.PI / 2 : (a / Math.max(1, n)) * (Math.PI / 2);
          for (let b = 0; b <= n; b += 1) {
            const around = (b / Math.max(1, n)) * (Math.PI / 2);
            points.push([cx + sx * r * Math.sin(polar) * Math.cos(around), cy + sy * r * Math.sin(polar) * Math.sin(around), cz + sz * r * Math.cos(polar)]);
          }
          if (onFlat) break;
        }
      }
    }
  }
  return points;
}

/**
 * The points of an upright body whose footprint (x, z) is `ringAt(0)`, with its bottom edge rounded by `bottom` and its
 * top edge by `top`: the footprint drawn smaller by `ringAt(d)` in layers along a quarter circle. The hull of them is
 * the body, so the footprint has to be convex.
 */
function layeredPoints(ringAt: (inset: number) => Ring, height: number, bottom: number, top: number): Vec3[] {
  const points: Vec3[] = [];
  const add = (inset: number, y: number) => ringAt(inset).forEach(([x, z]) => points.push([x, y, z]));
  for (let step = 0; step <= ROUND_SEGMENTS; step += 1) {
    const angle = (step / ROUND_SEGMENTS) * (Math.PI / 2);
    add(bottom * (1 - Math.sin(angle)), bottom * (1 - Math.cos(angle)));
    add(top * (1 - Math.sin(angle)), height - top * (1 - Math.cos(angle)));
  }
  return points;
}

type Keep = <T extends { delete: () => void }>(value: T) => T;

/** A rounded inner corner as a solid: the corner's square less a cylinder along x. */
function filletSolid(runtime: ManifoldToplevel, fillet: SkadisFillet, keep: Keep): Solid {
  const { Manifold } = runtime;
  const length = fillet.x1 - fillet.x0;
  const overlap = 0.01;
  const block = keep(keep(Manifold.cube([length, fillet.r + overlap, fillet.r + overlap])).translate([fillet.x0, fillet.y - overlap, fillet.z - fillet.r]));
  const cylinder = keep(keep(keep(Manifold.cylinder(length + 2, fillet.r, fillet.r, 32)).rotate([0, 90, 0])).translate([fillet.x0 - 1, fillet.y + fillet.r, fillet.z - fillet.r]));
  return keep(block.subtract(cylinder));
}

/**
 * The hooks and pegs behind a back of this width and height, with their inner corners rounded by `fillet` and their
 * outer edges by `round`. A rounded tab reaches back through its lip, so the two meet without a groove on top.
 */
function hookSolids(runtime: ManifoldToplevel, width: number, height: number, plateBack: number, gap: number, fillet: number, round: number, keep: Keep): Solid[] {
  const { Manifold } = runtime;
  const overlap = 0.01;
  const fillets = skadisHookFillets(width, height, plateBack, gap, fillet, round).map((entry) => filletSolid(runtime, entry, keep));
  if (round <= STOP_TOLERANCE) {
    const cubes = skadisHookBoxes(width, height, plateBack, gap, overlap).map((box) => keep(keep(Manifold.cube([box.x1 - box.x0, box.y1 - box.y0, box.z1 - box.z0])).translate([box.x0, box.y0, box.z0])));
    return [...cubes, ...fillets];
  }
  const tabBack = plateBack - (SKADIS_BOARD_THICKNESS + 2 * gap);
  const lipBack = tabBack - LIP_THICKNESS;
  const layout = skadisLayout(width, height, gap);
  const half = layout.tabWidth / 2;
  const solids: Solid[] = [];
  const hull = (points: Vec3[]) => keep(Manifold.hull(points));
  for (const x of layout.columns) {
    solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: layout.tabBottom, y1: layout.tabTop, z0: lipBack, z1: plateBack + overlap }, round, "front")));
    solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: Math.max(0, layout.tabBottom - LIP_DROP), y1: layout.tabTop, z0: lipBack, z1: tabBack + overlap }, round)));
    for (const bottom of layout.pegRows) {
      solids.push(hull(roundedBoxPoints({ x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: tabBack, z1: plateBack + overlap }, round, "front")));
    }
  }
  return [...solids, ...fillets];
}

/** The hook plate with rounded outer edges: the plate's front edges and its corners, and every hook and peg. */
function skadisRoundHookSolid(runtime: ManifoldToplevel, options: SkadisGeometryOptions, keep: Keep): Solid {
  const { Manifold } = runtime;
  const { width, height, gap, plate, front, plateBack } = skadisHookPlan(options);
  const round = normalizeSkadisRound(options.skadisRound, gap);
  const fillet = normalizeSkadisFillet(options.skadisFillet, gap);
  // The plate's back lies on the board and stays flat; a thin plate is rounded no more than half its thickness.
  const plateSolid = keep(Manifold.hull(roundedBoxPoints({ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front }, Math.min(round, plate / 2), "back")));
  return keep(Manifold.union([plateSolid, ...hookSolids(runtime, width, height, plateBack, gap, fillet, round, keep)]));
}

/**
 * The bin, cup or board as one Manifold body. Footprints in the floor plane (x, z) are extruded upwards; the board's
 * outline in its own plane (x, y) is extruded through its thickness.
 */
function skadisPartSolid(runtime: ManifoldToplevel, options: SkadisGeometryOptions, keep: Keep): Solid {
  const { Manifold, CrossSection } = runtime;
  const plan = skadisPartPlan(options);
  if (plan.part === "hook") return skadisRoundHookSolid(runtime, options, keep);
  const { width, height, wall, front, plateBack, holder, corner, gap, round } = plan;
  // A ring in the floor plane, as (x, -z) so that it stands upright after the turn below, counter-clockwise.
  const standing = (ring: Ring, from: number, to: number) => {
    const flat: Ring = ring.map(([x, z]) => [x, -z]);
    const area = flat.reduce((sum, [x, y], index) => {
      const [nx, ny] = flat[(index + 1) % flat.length];
      return sum + x * ny - nx * y;
    }, 0);
    if (area < 0) flat.reverse();
    return keep(keep(keep(Manifold.extrude([flat], to - from)).rotate([-90, 0, 0])).translate([0, from, 0]));
  };
  const hooks = () => hookSolids(runtime, width, height, plateBack, gap, plan.fillet, round, keep);
  // With rounded edges the top rim keeps at least half the wall flat, and the bottom edge stays inside wall and floor.
  const roundTop = Math.min(round, wall / 2);
  const roundBottom = plan.floor > 0 ? Math.min(round, wall, plan.floor) : roundTop;

  if (plan.part === "board") {
    const board = normalizeSkadisBoard(options.skadisBoard);
    const spacer = skadisSpacer({ depth: plan.depth, skadisBoard: board, skadisScrewHoles: options.skadisScrewHoles });
    const layout = skadisBoardLayout(width, height, gap, options.skadisScrewHoles !== false);
    const outline = roundedRectangle(-width / 2, 0, width / 2, height, [corner, corner, corner, corner]);
    let body = keep(keep(Manifold.extrude([outline], board)).translate([0, 0, front - board]));
    const slotWidth = SKADIS_SLOT_WIDTH + 2 * gap;
    const slotHeight = SKADIS_SLOT_HEIGHT + 2 * gap;
    if (layout.slots.length > 0) {
      const rings = layout.slots.map(({ x, y }) => roundedRectangle(x - slotWidth / 2, y - slotHeight / 2, x + slotWidth / 2, y + slotHeight / 2, [slotWidth / 2, slotWidth / 2, slotWidth / 2, slotWidth / 2]));
      const section = keep(new CrossSection(rings, "Positive"));
      body = keep(body.subtract(keep(keep(Manifold.extrude(section, board + 2)).translate([0, 0, front - board - 1]))));
    }
    if (layout.screws.length > 0) {
      const back = front - board - spacer;
      const bosses = spacer > 0 ? layout.screws.map(({ x, y }) => keep(keep(Manifold.cylinder(spacer + 0.01, SKADIS_BOSS_DIAMETER / 2, SKADIS_BOSS_DIAMETER / 2, 48)).translate([x, y, back]))) : [];
      if (bosses.length > 0) body = keep(Manifold.union([body, ...bosses]));
      const sink = (SKADIS_SCREW_HEAD - SKADIS_SCREW_HOLE) / 2;
      const holes = layout.screws.flatMap(({ x, y }) => [
        keep(keep(Manifold.cylinder(plan.depth + 2, SKADIS_SCREW_HOLE / 2, SKADIS_SCREW_HOLE / 2, 32)).translate([x, y, back - 1])),
        // The countersink at the front, 90°, for the screw's head to sit flush.
        keep(keep(Manifold.cylinder(sink + 0.01, SKADIS_SCREW_HOLE / 2, SKADIS_SCREW_HEAD / 2 + 0.01, 32)).translate([x, y, front - sink])),
      ]);
      body = keep(body.subtract(keep(Manifold.union(holes))));
    }
    return body;
  }

  if (plan.part === "bin") {
    // A box open at the top, its back flat against the board and its front corners rounded. Rounded edges round its
    // front corners at least that much, and its bottom edge and rim on the sides and in front.
    const frontCorner = round > STOP_TOLERANCE ? Math.max(corner, Math.min(round, wall)) : corner;
    const outline = (inset: number) => roundedRectangle(-width / 2 + inset, plateBack, width / 2 - inset, front - inset, [0, 0, Math.max(0, frontCorner - inset), Math.max(0, frontCorner - inset)]);
    let body = round > STOP_TOLERANCE ? keep(Manifold.hull(layeredPoints(outline, height, roundBottom, roundTop))) : standing(outline(0), 0, height);
    if (width - 2 * wall >= 0.5 && holder - 2 * wall >= 0.5) {
      const innerCorner = Math.max(0, frontCorner - wall);
      const inner = roundedRectangle(-width / 2 + wall, plateBack + wall, width / 2 - wall, front - wall, [0, 0, innerCorner, innerCorner]);
      body = keep(body.subtract(standing(inner, plan.floor, height + 1)));
    }
    return keep(Manifold.union([body, ...hooks()]));
  }

  // A round cup in front of a back as wide as it is, the hooks on the back. Wider than deep, or deeper, it is an oval.
  const middle = plateBack + holder / 2;
  const back = Math.max(wall, 3);
  const plate = standing(roundedRectangle(-width / 2, plateBack, width / 2, plateBack + back, [0, 0, 0, 0]), 0, height);
  let outside: Solid;
  if (round > STOP_TOLERANCE) {
    // The back's front corners and the edges of cup and back at the bottom and the rim are rounded; the back stays flat.
    const backCorner = Math.min(round, back / 2);
    const backRing = (inset: number) => roundedRectangle(-width / 2 + inset, plateBack, width / 2 - inset, plateBack + back - inset, [0, 0, Math.max(0, backCorner - inset), Math.max(0, backCorner - inset)]);
    const cupRing = (inset: number) => ellipse(0, middle, width / 2 - inset, holder / 2 - inset);
    outside = keep(Manifold.union([keep(Manifold.hull(layeredPoints(backRing, height, roundBottom, roundTop))), keep(Manifold.hull(layeredPoints(cupRing, height, roundBottom, roundTop)))]));
  } else {
    outside = keep(Manifold.union([plate, standing(ellipse(0, middle, width / 2, holder / 2), 0, height)]));
  }
  let body = outside;
  if (width / 2 - wall >= 0.25 && holder / 2 - wall >= 0.25) {
    const hollow = keep(standing(ellipse(0, middle, width / 2 - wall, holder / 2 - wall), plan.floor > 0 ? plan.floor : -1, height + 1).subtract(plate));
    body = keep(body.subtract(hollow));
  }
  return keep(Manifold.union([body, ...hooks()]));
}

function geometryFromSolid(solid: Solid) {
  const mesh = solid.getMesh();
  const positions: number[] = [];
  for (let t = 0; t < mesh.triVerts.length; t += 1) {
    const i = mesh.triVerts[t] * mesh.numProp;
    positions.push(mesh.vertProperties[i], mesh.vertProperties[i + 1], mesh.vertProperties[i + 2]);
  }
  const raw = new THREE.BufferGeometry();
  raw.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  return raw;
}

/** The body drawn plain from boxes: the hook with sharp outer edges, the bin and cup square, the board without slots. */
function skadisPlainGeometry(options: SkadisGeometryOptions) {
  const plan = skadisPartPlan(options);
  if (plan.part === "hook") {
    const body = skadisBody(options);
    return boxesToGeometry(body.boxes, body.fillets);
  }
  return boxesToGeometry(skadisPlainBoxes(options), skadisHookFillets(plan.width, plan.height, plan.plateBack, plan.gap, plan.fillet));
}

/** The body built by Manifold; plain from boxes until Manifold has loaded, and when it cannot build the body. */
function createSkadisPartGeometry(options: SkadisGeometryOptions): THREE.BufferGeometry {
  const runtime = loadedManifoldRuntime();
  if (!runtime) requestManifoldRuntime();
  if (runtime) {
    const made: Array<{ delete: () => void }> = [];
    const keep = <T extends { delete: () => void }>(value: T) => {
      made.push(value);
      return value;
    };
    try {
      const solid = skadisPartSolid(runtime, options, keep);
      if (solid.status() === "NoError" && !solid.isEmpty()) {
        const raw = geometryFromSolid(solid);
        const geometry = toCreasedNormals(raw, THREE.MathUtils.degToRad(30));
        raw.dispose();
        geometry.computeBoundingBox();
        return geometry;
      }
    } catch {
      // Drawn plain below rather than not at all.
    } finally {
      new Set(made).forEach((value) => value.delete());
    }
  }
  const indexed = skadisPlainGeometry(options);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}

/**
 * Whether the part is built by Manifold, so that it is drawn again once Manifold has loaded: the bin, cup and board,
 * and a hook with rounded outer edges.
 */
export function skadisNeedsKernel(part?: string | null, round?: number, clearance?: number) {
  return normalizeSkadisPart(part) !== "hook" || normalizeSkadisRound(round, clearance) > STOP_TOLERANCE;
}

/** A closed, watertight Nordic hook, bin, cup or board from y = 0 to y = height, centred in x and z. */
export function createSkadisGeometry(options: SkadisGeometryOptions): THREE.BufferGeometry {
  if (skadisNeedsKernel(options.skadisPart, options.skadisRound, options.skadisClearance)) return createSkadisPartGeometry(options);
  const body = skadisBody(options);
  const indexed = boxesToGeometry(body.boxes, body.fillets);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
