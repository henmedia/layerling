import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";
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

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

export function normalizeSkadisClearance(value?: number) {
  return clamp(Number.isFinite(value) ? (value as number) : DEFAULT_SKADIS_CLEARANCE, 0, MAX_SKADIS_CLEARANCE);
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

type Box = { x0: number; x1: number; y0: number; y1: number; z0: number; z1: number };

/** The body as boxes: the plate, and per column the hook's tab and lip and the pegs below. */
export function skadisBoxes(shape: Pick<WorkplaneShape, "width" | "height" | "depth" | "skadisClearance">): Box[] {
  const width = Math.max(MIN_SKADIS_WIDTH, shape.width);
  const height = Math.max(MIN_SKADIS_HEIGHT, shape.height);
  const gap = normalizeSkadisClearance(shape.skadisClearance);
  const plate = skadisPlateThickness(shape.depth ?? DEFAULT_SKADIS_PLATE, gap);
  const depth = plate + skadisHookDepth(gap);
  const front = depth / 2;
  const plateBack = front - plate;
  const tabBack = plateBack - (SKADIS_BOARD_THICKNESS + 2 * gap);
  const lipBack = tabBack - LIP_THICKNESS;
  const layout = skadisLayout(width, height, gap);
  const half = layout.tabWidth / 2;
  const boxes: Box[] = [{ x0: -width / 2, x1: width / 2, y0: 0, y1: height, z0: plateBack, z1: front }];
  for (const x of layout.columns) {
    boxes.push({ x0: x - half, x1: x + half, y0: layout.tabBottom, y1: layout.tabTop, z0: tabBack, z1: plateBack });
    boxes.push({ x0: x - half, x1: x + half, y0: Math.max(0, layout.tabBottom - LIP_DROP), y1: layout.tabTop, z0: lipBack, z1: tabBack });
    for (const bottom of layout.pegRows) {
      boxes.push({ x0: x - half, x1: x + half, y0: bottom, y1: bottom + TAB_HEIGHT, z0: tabBack, z1: plateBack });
    }
  }
  return boxes;
}

function sortedStops(values: number[]) {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted.filter((value, index) => index === 0 || value - sorted[index - 1] > 1e-6);
}

/**
 * A closed, watertight body from boxes that touch only face to face. The boxes are laid on one grid through all their
 * sides; a face of the grid becomes part of the surface where a filled cell meets an empty one, so the corners on the
 * grid are shared and the surface has no cracks or T-junctions.
 */
function boxesToGeometry(boxes: Box[]) {
  const xs = sortedStops(boxes.flatMap((box) => [box.x0, box.x1]));
  const ys = sortedStops(boxes.flatMap((box) => [box.y0, box.y1]));
  const zs = sortedStops(boxes.flatMap((box) => [box.z0, box.z1]));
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
        if (!isFilled(i, j + 1, k)) quad(corner(i, j + 1, k), corner(i, j + 1, k + 1), corner(i + 1, j + 1, k + 1), corner(i + 1, j + 1, k));
        if (!isFilled(i, j, k - 1)) quad(corner(i, j, k), corner(i, j + 1, k), corner(i + 1, j + 1, k), corner(i + 1, j, k));
        if (!isFilled(i, j, k + 1)) quad(corner(i, j, k + 1), corner(i + 1, j, k + 1), corner(i + 1, j + 1, k + 1), corner(i, j + 1, k + 1));
      }
    }
  }
  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  return indexed;
}

export type SkadisGeometryOptions = Pick<WorkplaneShape, "width" | "height" | "depth" | "skadisClearance">;

/** A closed, watertight Skådis hook from y = 0 to y = height, centred in x and z. */
export function createSkadisGeometry(options: SkadisGeometryOptions): THREE.BufferGeometry {
  const indexed = boxesToGeometry(skadisBoxes(options));
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
