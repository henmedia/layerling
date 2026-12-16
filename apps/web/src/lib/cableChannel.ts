/*
 * Cable channel: a round tunnel through a body, from an entry to an exit picked on its surface, for a cable or an LED
 * lead (Facebook question about a deer with LEDs). The tool finds the way itself:
 *
 * 1. The body is cut into a grid of little cubes; a cube is inside when a ray up through its column crosses the
 *    surface an odd number of times below it. A hole that is not yet grouped with the body but reaches into it (a bore
 *    for an axle, Discussion #2454) is taken out of the grid the same way, so the channel goes round it and not
 *    through it.
 * 2. Every inside cube learns how far it is from the hull (an exact Euclidean distance transform on the grid).
 * 3. The cheapest walk from cube to cube, where a cube near the hull costs more: the walk keeps to the middle, and
 *    cubes closer to the hull than the channel's radius and its wall are not walked at all.
 * 4. The walk becomes straight pieces: corners that a straight line can pass with room to spare go away ("pulling
 *    the string"). Both ends run straight in along the surface's normal for a few millimetres.
 * 5. Every remaining corner is rounded with the largest bend from three times the minimum bend down to it that keeps
 *    the wall; where even the minimum does not fit, a tighter one is used and the result says so.
 * 6. The straight pieces and bends are exactly the segments of a bent tube: the channel becomes a bent tube, solid,
 *    as a hole, placed and turned so that it starts just outside the entry and ends just outside the exit. It stays
 *    a bent tube to change later and keeps the body exact.
 *
 * The opening can be round, square or a flat slot for a ribbon, a strap or a cord (Discussion #2525). An angular one is
 * searched for twice: once as wide as its corners reach, which always fits, and once only as wide as its narrow side,
 * which fits where a slot lies the right way in a thin part; the wall of that one is then measured along its real
 * outline. The slot lies flat at the entry, or stands upright. The exit can also be put at the entry's height on its
 * face (levelCableEnd), so a channel straight through a wall comes out level.
 *
 * Plain functions without React, so the search can be tested on its own.
 */
import * as THREE from "three";
import {
  MAX_BENT_TUBE_SEGMENTS,
  bentTubeOuterBounds,
  bentTubeStations,
  bentTubeSettings,
  minBentTubeBendRadius,
} from "@/lib/bentTubeGeometry";
import { rotationPatchFromQuaternion } from "@/lib/geometryRotation";
import type { BentTubeSegment, WorkplaneShape } from "@/types/layerling";

export type Vec3 = [number, number, number];

/** The channel's cross-section: round, square, or a flat slot (a rectangle) for a ribbon or a strap. */
export type CableChannelShape = "round" | "square" | "slot";
export const CABLE_SHAPES: readonly CableChannelShape[] = ["round", "square", "slot"];

export type CableChannelOptions = {
  /** Diameter of a round channel, the side of a square one or the height (thickness) of a slot, in mm. */
  diameter: number;
  /** The cross-section. */
  shape: CableChannelShape;
  /** The slot's width in mm (its long side); the other shapes ignore it. */
  width: number;
  /** The slot stands upright at the entry instead of lying flat. */
  upright: boolean;
  /** The exit is moved to the entry's height on its face, for a channel that comes out level. */
  level: boolean;
  /** Smallest centre-line radius of a bend, in mm, so that a cable can still be pushed through. */
  minBend: number;
  /** Least material left between the channel and the hull, in mm. */
  minWall: number;
};

export const CABLE_DEFAULTS: CableChannelOptions = { diameter: 5, shape: "round", width: 12, upright: false, level: false, minBend: 25, minWall: 1.5 };
export const MIN_CABLE_DIAMETER = 1;
export const MAX_CABLE_DIAMETER = 30;
export const MAX_CABLE_SLOT_WIDTH = 60;
export const MAX_CABLE_BEND = 200;
export const MIN_CABLE_WALL = 0.4;
export const MAX_CABLE_WALL = 10;

/** A point picked on the body, with the surface's outward normal there. */
export type CableEnd = { point: Vec3; normal: Vec3 };

export type CableChannelError = "noBody" | "endsTooClose" | "endTooThin" | "noWay" | "tooWinding";

export type CableChannelPath = {
  ok: true;
  /** The bent tube's chain, from just outside the entry to just outside the exit. */
  segments: BentTubeSegment[];
  /** The centre line in the world, densely sampled, for a preview. */
  centreLine: Vec3[];
  /** The tightest bend's radius (Infinity for a straight channel) and the thinnest wall along the way, in mm. */
  minBend: number;
  minWall: number;
  /** Length of the centre line inside the body, in mm. */
  length: number;
  /** A bend had to be more than 5 % tighter than asked, or the wall is thinner than asked somewhere. */
  tight: boolean;
  thin: boolean;
  /** Where the tube starts (just outside the entry) and its own axes in the world: +X runs in, -Z is the first bend. */
  start: Vec3;
  axes: { x: Vec3; y: Vec3; z: Vec3 };
  /** How many holes of their own (not yet grouped with the body) reach into it: the channel goes round them. */
  holes: number;
  /** The cross-section the channel was made for, as the bent tube's profile. */
  profile: CableProfile;
  /** The ends the channel runs between. */
  entry: CableEnd;
  exit: CableEnd;
};

/** The bent tube's profile for a channel: its kind, its size (height) and its width (a rectangle's, else the size). */
export type CableProfile = { profile: "round" | "square" | "rectangle"; size: number; width: number };

export function cableProfile(options: CableChannelOptions): CableProfile {
  if (options.shape === "slot") return { profile: "rectangle", size: options.diameter, width: options.width };
  return { profile: options.shape === "square" ? "square" : "round", size: options.diameter, width: options.diameter };
}

/**
 * How far the cross-section reaches from the centre line: `outer` to its farthest corner (it fits wherever a round
 * channel that wide fits), `inner` to its nearest side.
 */
export function cableReach(options: CableChannelOptions) {
  const { profile, size, width } = cableProfile(options);
  if (profile === "round") return { inner: size / 2, outer: size / 2 };
  return { inner: Math.min(size, width) / 2, outer: Math.hypot(size, width) / 2 };
}

/** The tightest bend the cross-section allows, as the bent tube counts it. */
function smallestBend(options: CableChannelOptions) {
  const { profile, size, width } = cableProfile(options);
  return minBentTubeBendRadius(profile, size, undefined, width);
}

export type CableChannelResult = CableChannelPath | { ok: false; error: CableChannelError };

export function normalizeCableOptions(options: Partial<CableChannelOptions>): CableChannelOptions {
  const number = (value: unknown, fallback: number) => (typeof value === "number" && Number.isFinite(value) ? value : fallback);
  const diameter = Math.min(MAX_CABLE_DIAMETER, Math.max(MIN_CABLE_DIAMETER, number(options.diameter, CABLE_DEFAULTS.diameter)));
  const shape = CABLE_SHAPES.includes(options.shape as CableChannelShape) ? options.shape as CableChannelShape : CABLE_DEFAULTS.shape;
  const width = Math.min(MAX_CABLE_SLOT_WIDTH, Math.max(MIN_CABLE_DIAMETER, number(options.width, CABLE_DEFAULTS.width)));
  const shaped = { diameter, shape, width, upright: options.upright === true, level: options.level === true };
  return {
    ...shaped,
    // A bend tighter than the tube's own reach cannot be built; the bent tube needs a little more than that.
    minBend: Math.min(MAX_CABLE_BEND, Math.max(smallestBend({ ...CABLE_DEFAULTS, ...shaped }), number(options.minBend, CABLE_DEFAULTS.minBend))),
    minWall: Math.min(MAX_CABLE_WALL, Math.max(MIN_CABLE_WALL, number(options.minWall, CABLE_DEFAULTS.minWall))),
  };
}

// ---- small vector helpers ----------------------------------------------------------------------------------------
const add = (a: Vec3, b: Vec3): Vec3 => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
const sub = (a: Vec3, b: Vec3): Vec3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const mul = (a: Vec3, s: number): Vec3 => [a[0] * s, a[1] * s, a[2] * s];
const dot = (a: Vec3, b: Vec3) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a: Vec3, b: Vec3): Vec3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const len = (a: Vec3) => Math.hypot(a[0], a[1], a[2]);
const unit = (a: Vec3): Vec3 => {
  const l = len(a);
  return l > 1e-12 ? mul(a, 1 / l) : [0, 0, 0];
};
function rotate(v: Vec3, axis: Vec3, angle: number): Vec3 {
  const c = Math.cos(angle), s = Math.sin(angle);
  const k = cross(axis, v), d = dot(axis, v) * (1 - c);
  return [v[0] * c + k[0] * s + axis[0] * d, v[1] * c + k[1] * s + axis[1] * d, v[2] * c + k[2] * s + axis[2] * d];
}

// ---- the grid --------------------------------------------------------------------------------------------------
/** At most this many cubes along the body's longest side: fine enough for a channel, quick enough to search. */
const GRID_CELLS = 120;
/** No finer than this, in mm: smaller cubes would only cost time. */
const GRID_FINEST = 0.4;

export type CableGrid = {
  origin: Vec3;
  step: number;
  n: [number, number, number];
  inside: Uint8Array;
  /** Distance from each cube's middle to the hull in mm (0 outside). */
  distance: Float32Array;
  /** How many of the holes given took cubes out of the body. */
  holes: number;
  /** The cubes those holes took, 1 each. */
  taken?: Uint8Array;
};

/**
 * The body as a grid: inside or not, and how far from the hull. `triangles` are nine numbers each, in the world.
 * `holes` are the triangles of holes that will cut the body once grouped with it: their cubes count as outside.
 */
export function cableGrid(triangles: ArrayLike<number>, finest = GRID_FINEST, holes: readonly ArrayLike<number>[] = []): CableGrid | null {
  if (triangles.length < 9) return null;
  const min: Vec3 = [Infinity, Infinity, Infinity], max: Vec3 = [-Infinity, -Infinity, -Infinity];
  for (let t = 0; t + 8 < triangles.length; t += 9) {
    let finite = true;
    for (let k = 0; k < 9; k += 1) {
      if (!Number.isFinite(triangles[t + k])) { finite = false; break; }
    }
    if (!finite) continue;
    for (let k = 0; k < 9; k += 1) {
      const value = triangles[t + k];
      const axis = k % 3;
      if (value < min[axis]) min[axis] = value;
      if (value > max[axis]) max[axis] = value;
    }
  }
  const longest = Math.max(max[0] - min[0], max[1] - min[1], max[2] - min[2]);
  if (!Number.isFinite(longest) || !(longest > 0)) return null;
  const step = Math.max(finest, longest / GRID_CELLS);
  // One empty cube all round, so every inside cube has an outside one to measure against.
  const origin: Vec3 = [min[0] - step, min[1] - step, min[2] - step];
  const n: [number, number, number] = [0, 1, 2].map((axis) => Math.ceil((max[axis] - min[axis]) / step) + 2) as [number, number, number];
  const inside = new Uint8Array(n[0] * n[1] * n[2]);
  fillColumns(triangles, origin, step, n, inside, 1);
  const taken = holes.length ? new Uint8Array(inside.length) : undefined;
  let reaching = 0;
  for (const hole of holes) if (fillColumns(hole, origin, step, n, inside, 0, taken) > 0) reaching += 1;
  return { origin, step, n, inside, distance: distanceToHull(inside, n, step), holes: reaching, taken };
}

/**
 * Sets every cube inside the surface, column (x, z) by column, to `value`: 1 to fill a body in, 0 to take a hole out of
 * it, marking in `taken` what was taken. A body's cubes lie where the crossings have not led out again (the winding),
 * so parts of an imported mesh that overlap (a figure with its legs stuck in) stay solid where they overlap; in a column
 * whose crossings do not lead in and out in turn (some faces turned the wrong way: the winding crosses nought or does
 * not end at nought), between every other crossing, as before. A hole's lie wherever the
 * crossings have not led out again (the winding), so the parts of a grouped hole that overlap, whose triangles come side
 * by side, stay one hole. The triangles are sorted into the columns their shadow covers first. A hair's breadth off the
 * cube's middle, so a column never runs along an edge. Returns how many cubes changed.
 */
function fillColumns(triangles: ArrayLike<number>, origin: Vec3, step: number, [nx, ny, nz]: [number, number, number], inside: Uint8Array, value: 0 | 1, taken?: Uint8Array) {
  const crossings: { y: number; way: number }[][] = Array.from({ length: nx * nz }, () => []);
  const jitter = step * 1.3e-4;
  let changed = 0;
  for (let t = 0; t + 8 < triangles.length; t += 9) {
    const ax = triangles[t], ay = triangles[t + 1], az = triangles[t + 2];
    const bx = triangles[t + 3], by = triangles[t + 4], bz = triangles[t + 5];
    const cx = triangles[t + 6], cy = triangles[t + 7], cz = triangles[t + 8];
    if (
      !Number.isFinite(ax) || !Number.isFinite(ay) || !Number.isFinite(az)
      || !Number.isFinite(bx) || !Number.isFinite(by) || !Number.isFinite(bz)
      || !Number.isFinite(cx) || !Number.isFinite(cy) || !Number.isFinite(cz)
    ) continue;
    const det = (bx - ax) * (cz - az) - (cx - ax) * (bz - az);
    if (Math.abs(det) < 1e-14) continue;
    const i0 = Math.max(0, Math.floor((Math.min(ax, bx, cx) - origin[0]) / step - 0.5));
    const i1 = Math.min(nx - 1, Math.ceil((Math.max(ax, bx, cx) - origin[0]) / step - 0.5));
    const k0 = Math.max(0, Math.floor((Math.min(az, bz, cz) - origin[2]) / step - 0.5));
    const k1 = Math.min(nz - 1, Math.ceil((Math.max(az, bz, cz) - origin[2]) / step - 0.5));
    for (let i = i0; i <= i1; i += 1) {
      const px = origin[0] + (i + 0.5) * step + jitter;
      for (let k = k0; k <= k1; k += 1) {
        const pz = origin[2] + (k + 0.5) * step + jitter * 0.7;
        const u = ((px - ax) * (cz - az) - (cx - ax) * (pz - az)) / det;
        const v = ((bx - ax) * (pz - az) - (px - ax) * (bz - az)) / det;
        if (u < 0 || v < 0 || u + v > 1) continue;
        crossings[i * nz + k].push({ y: ay + u * (by - ay) + v * (cy - ay), way: det > 0 ? 1 : -1 });
      }
    }
  }
  crossings.forEach((ys, column) => {
    if (ys.length < 2) return;
    ys.sort((a, b) => a.y - b.y);
    const i = Math.floor(column / nz), k = column % nz;
    let byWinding = value === 0;
    if (!byWinding) {
      // In and out in turn: the running count stays on one side of nought (either way round, for a mesh turned inside
      // out as a whole) and ends there.
      let total = 0, low = 0, high = 0;
      for (const crossing of ys) {
        total += crossing.way;
        if (total < low) low = total;
        if (total > high) high = total;
      }
      byWinding = total === 0 && (low === 0 || high === 0);
    }
    let winding = 0;
    for (let at = 0; at + 1 < ys.length; at += 1) {
      winding += ys[at].way;
      if (byWinding ? winding === 0 : at % 2 !== 0) continue;
      const j0 = Math.max(0, Math.ceil((ys[at].y - origin[1]) / step - 0.5));
      const j1 = Math.min(ny - 1, Math.floor((ys[at + 1].y - origin[1]) / step - 0.5));
      for (let j = j0; j <= j1; j += 1) {
        const index = (i * ny + j) * nz + k;
        if (inside[index] !== value) {
          changed += 1;
          if (taken) taken[index] = 1;
        }
        inside[index] = value;
      }
    }
  });
  return changed;
}

/**
 * Exact squared distance from every inside cube to the nearest outside one (Felzenszwalb and Huttenlocher, one axis
 * after the other), then in mm, less half a cube: the hull runs between an inside and an outside cube.
 */
function distanceToHull(inside: Uint8Array, [nx, ny, nz]: [number, number, number], step: number) {
  const total = nx * ny * nz;
  const big = 1e20;
  const d2 = new Float64Array(total);
  for (let index = 0; index < total; index += 1) d2[index] = inside[index] ? big : 0;
  const longest = Math.max(nx, ny, nz);
  const f = new Float64Array(longest), out = new Float64Array(longest);
  const v = new Int32Array(longest), z = new Float64Array(longest + 1);
  // One row of cubes along an axis: `count` cubes from `start`, `stride` apart in d2 (no reader and writer made per
  // row, which nearly doubled the time of a large grid).
  const pass = (count: number, start: number, stride: number) => {
    for (let i = 0, p = start; i < count; i += 1, p += stride) f[i] = d2[p];
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < count; q += 1) {
      let s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      while (s <= z[k]) {
        k -= 1;
        s = ((f[q] + q * q) - (f[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
      }
      k += 1; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    k = 0;
    for (let q = 0; q < count; q += 1) {
      while (z[k + 1] < q) k += 1;
      out[q] = (q - v[k]) * (q - v[k]) + f[v[k]];
    }
    for (let i = 0, p = start; i < count; i += 1, p += stride) d2[p] = out[i];
  };
  for (let i = 0; i < nx; i += 1) for (let j = 0; j < ny; j += 1) pass(nz, (i * ny + j) * nz, 1);
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) pass(ny, i * ny * nz + k, nz);
  for (let j = 0; j < ny; j += 1) for (let k = 0; k < nz; k += 1) pass(nx, j * nz + k, ny * nz);
  const distance = new Float32Array(total);
  for (let index = 0; index < total; index += 1) distance[index] = inside[index] ? Math.max(0, Math.sqrt(d2[index]) * step - step / 2) : 0;
  return distance;
}

/** The distance to the hull at a point, between the cubes' middles (0 outside the body). */
export function sampleDistance(grid: CableGrid, point: Vec3) {
  const [nx, ny, nz] = grid.n;
  const fx = (point[0] - grid.origin[0]) / grid.step - 0.5;
  const fy = (point[1] - grid.origin[1]) / grid.step - 0.5;
  const fz = (point[2] - grid.origin[2]) / grid.step - 0.5;
  const i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
  if (i < 0 || j < 0 || k < 0 || i + 1 >= nx || j + 1 >= ny || k + 1 >= nz) return 0;
  const tx = fx - i, ty = fy - j, tz = fz - k;
  let value = 0;
  for (let di = 0; di < 2; di += 1) for (let dj = 0; dj < 2; dj += 1) for (let dk = 0; dk < 2; dk += 1) {
    const index = ((i + di) * ny + (j + dj)) * nz + (k + dk);
    if (!grid.inside[index]) return 0;
    value += grid.distance[index] * (di ? tx : 1 - tx) * (dj ? ty : 1 - ty) * (dk ? tz : 1 - tz);
  }
  return value;
}

/** Whether a point lies in an inside cube. */
function insideAt(grid: CableGrid, point: Vec3) {
  const index = cubeAt(grid, point);
  return index >= 0 && grid.inside[index] === 1;
}

/**
 * Whether the straight lead from `a` to `b` runs through a hole of its own: whether a cube such a hole took lies within
 * the channel's radius of it. The walk starts at the lead's inner end, so nothing else looks at this piece.
 */
function leadHitsHole(grid: CableGrid, a: Vec3, b: Vec3, radius: number) {
  const { taken, n: [nx, ny, nz], origin, step } = grid;
  if (!taken) return false;
  const along = sub(b, a);
  const square = dot(along, along);
  const [from, to] = [0, 1].map((end) => [0, 1, 2].map((axis) => {
    const edge = end === 0 ? Math.min(a[axis], b[axis]) - radius : Math.max(a[axis], b[axis]) + radius;
    return Math.max(0, Math.min([nx, ny, nz][axis] - 1, Math.floor((edge - origin[axis]) / step)));
  }));
  for (let i = from[0]; i <= to[0]; i += 1) for (let j = from[1]; j <= to[1]; j += 1) for (let k = from[2]; k <= to[2]; k += 1) {
    const index = (i * ny + j) * nz + k;
    if (!taken[index]) continue;
    const centre = cubeCentre(grid, index);
    const share = square > 1e-12 ? Math.max(0, Math.min(1, dot(sub(centre, a), along) / square)) : 0;
    if (len(sub(centre, add(a, mul(along, share)))) <= radius) return true;
  }
  return false;
}

/** The material across the channel at `point`: eight rays square to `tangent`, out to where the body ends, less the radius. */
function wallAcross(grid: CableGrid, point: Vec3, tangent: Vec3, radius: number) {
  const helper: Vec3 = Math.abs(tangent[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  const a = unit(cross(tangent, helper)), b = cross(tangent, a);
  const step = grid.step * 0.5, reach = radius + 25;
  let wall = Infinity;
  for (let ray = 0; ray < 8; ray += 1) {
    const angle = (ray * Math.PI) / 4;
    const direction = add(mul(a, Math.cos(angle)), mul(b, Math.sin(angle)));
    let travelled = 0;
    while (travelled < reach && insideAt(grid, add(point, mul(direction, travelled + step)))) travelled += step;
    wall = Math.min(wall, travelled + step / 2 - radius);
  }
  return wall;
}

// ---- the walk --------------------------------------------------------------------------------------------------
/** How much a cube near the hull costs more: 1 + PULL / (clearance)^1.5, clearance in mm beyond the channel's radius. */
const PULL = 40;

/**
 * The tables one search of the channel's walks shares between its leads (Antigravity, 04.12.2026): each lead took about
 * 30 MB of fresh tables for a grid of 1.7 million cubes and worked out the price of every cube, most of which the walk
 * never reaches. The price is the same for every lead (same diameter and wall), so it is worked out once per cube, when
 * the walk first comes to it; the other tables are emptied for each lead.
 */
type WalkTables = { radius: number; need: number; cost: Float32Array; g: Float64Array; came: Int32Array; done: Uint8Array; failedComponent: boolean };
const walkTablesOf = new WeakMap<object, WalkTables>();

function walkTables(owner: object, total: number, radius: number, need: number): WalkTables {
  let tables = walkTablesOf.get(owner);
  if (!tables || tables.cost.length !== total || tables.radius !== radius || tables.need !== need) {
    tables = { radius, need, cost: new Float32Array(total).fill(Number.NaN), g: new Float64Array(total), came: new Int32Array(total), done: new Uint8Array(total), failedComponent: false };
    walkTablesOf.set(owner, tables);
  }
  return tables;
}

/** The cheapest walk from cube `from` to cube `to` (A*), as cube indices, or null when there is none. */
function cheapestWalk(grid: CableGrid, from: number, to: number, radius: number, need: number, owner: object = {}): number[] | null {
  const [nx, ny, nz] = grid.n;
  const total = nx * ny * nz;
  const tables = walkTables(owner, total, radius, need);
  const { cost, g, came, done } = tables;
  // A cube's price, kept as the 32-bit table holds it.
  const costOf = (index: number) => {
    let price = cost[index];
    if (price !== price) {
      const d = grid.distance[index];
      cost[index] = grid.inside[index] && d >= need ? 1 + PULL / Math.pow(Math.max(d - radius, 0.5), 1.5) : Infinity;
      price = cost[index];
    }
    return price;
  };
  if (!Number.isFinite(costOf(from)) || !Number.isFinite(costOf(to))) return null;
  // If an earlier lead with the same (radius, need) exhausted one connected component, any later lead with one end
  // inside that component and the other outside cannot reach across either (the walkable graph is undirected).
  if (tables.failedComponent && done[from] !== done[to]) return null;
  tables.failedComponent = false;
  g.fill(Infinity);
  came.fill(-1);
  done.fill(0);
  const ti = Math.floor(to / (ny * nz)), tj = Math.floor(to / nz) % ny, tk = to % nz;
  const heuristic = (index: number) => {
    const i = Math.floor(index / (ny * nz)), j = Math.floor(index / nz) % ny, k = index % nz;
    return Math.hypot(i - ti, j - tj, k - tk) * grid.step;
  };
  // A binary heap of (priority, cube).
  let heapKeys = new Float64Array(1024), heapIds = new Int32Array(1024), size = 0;
  const push = (key: number, id: number) => {
    if (size === heapKeys.length) {
      const keys = new Float64Array(size * 2); keys.set(heapKeys); heapKeys = keys;
      const ids = new Int32Array(size * 2); ids.set(heapIds); heapIds = ids;
    }
    let at = size++;
    while (at > 0) {
      const parent = (at - 1) >> 1;
      if (heapKeys[parent] <= key) break;
      heapKeys[at] = heapKeys[parent]; heapIds[at] = heapIds[parent]; at = parent;
    }
    heapKeys[at] = key; heapIds[at] = id;
  };
  const pop = () => {
    const id = heapIds[0];
    const key = heapKeys[--size], last = heapIds[size];
    let at = 0;
    for (;;) {
      let child = at * 2 + 1;
      if (child >= size) break;
      if (child + 1 < size && heapKeys[child + 1] < heapKeys[child]) child += 1;
      if (heapKeys[child] >= key) break;
      heapKeys[at] = heapKeys[child]; heapIds[at] = heapIds[child]; at = child;
    }
    heapKeys[at] = key; heapIds[at] = last;
    return id;
  };
  const steps: Array<[number, number]> = [];
  for (let di = -1; di <= 1; di += 1) for (let dj = -1; dj <= 1; dj += 1) for (let dk = -1; dk <= 1; dk += 1) {
    if (di || dj || dk) steps.push([(di * ny + dj) * nz + dk, Math.hypot(di, dj, dk) * grid.step]);
  }
  g[from] = 0;
  push(heuristic(from), from);
  while (size > 0) {
    const current = pop();
    if (done[current]) continue;
    if (current === to) break;
    done[current] = 1;
    const i = Math.floor(current / (ny * nz)), j = Math.floor(current / nz) % ny, k = current % nz;
    if (i === 0 || j === 0 || k === 0 || i === nx - 1 || j === ny - 1 || k === nz - 1) continue;
    for (const [offset, length] of steps) {
      const next = current + offset;
      if (done[next] || !Number.isFinite(costOf(next))) continue;
      const tentative = g[current] + length * (costOf(current) + costOf(next)) / 2;
      if (tentative < g[next]) {
        g[next] = tentative;
        came[next] = current;
        push(tentative + heuristic(next), next);
      }
    }
  }
  if (came[to] < 0 && to !== from) {
    tables.failedComponent = true;
    return null;
  }
  const walk = [to];
  while (walk[walk.length - 1] !== from) walk.push(came[walk[walk.length - 1]]);
  return walk.reverse();
}

const cubeCentre = (grid: CableGrid, index: number): Vec3 => {
  const [, ny, nz] = grid.n;
  const i = Math.floor(index / (ny * nz)), j = Math.floor(index / nz) % ny, k = index % nz;
  return [grid.origin[0] + (i + 0.5) * grid.step, grid.origin[1] + (j + 0.5) * grid.step, grid.origin[2] + (k + 0.5) * grid.step];
};
const cubeAt = (grid: CableGrid, point: Vec3) => {
  const [nx, ny, nz] = grid.n;
  const i = Math.floor((point[0] - grid.origin[0]) / grid.step);
  const j = Math.floor((point[1] - grid.origin[1]) / grid.step);
  const k = Math.floor((point[2] - grid.origin[2]) / grid.step);
  return i < 0 || j < 0 || k < 0 || i >= nx || j >= ny || k >= nz ? -1 : (i * ny + j) * nz + k;
};

// ---- from the walk to straight pieces and bends ------------------------------------------------------------------
function simplify(points: Vec3[], tolerance: number): Vec3[] {
  if (points.length < 3) return points.slice();
  const a = points[0], b = points[points.length - 1];
  const ab = sub(b, a), l = len(ab) || 1;
  let worst = 0, at = 0;
  for (let i = 1; i < points.length - 1; i += 1) {
    const d = len(cross(ab, sub(points[i], a))) / l;
    if (d > worst) { worst = d; at = i; }
  }
  if (worst <= tolerance) return [a, b];
  return [...simplify(points.slice(0, at + 1), tolerance).slice(0, -1), ...simplify(points.slice(at), tolerance)];
}

type Bend = { corner: number; radius: number; enter: Vec3; leave: Vec3; turn: number };

/**
 * Where the line from `a` through `b` and the line from `c` through `d` come closest, both points ahead of `b` and
 * `d` (the legs run on into the corner), or null when they do not meet ahead.
 */
function closestBetweenLines(a: Vec3, b: Vec3, c: Vec3, d: Vec3) {
  const u = unit(sub(b, a)), v = unit(sub(d, c));
  const w = sub(a, c);
  const uv = dot(u, v), denominator = 1 - uv * uv;
  if (denominator < 1e-9) return null;
  const s = (uv * dot(v, w) - dot(u, w)) / denominator;
  const t = (dot(v, w) - uv * dot(u, w)) / denominator;
  if (s < len(sub(b, a)) - 1e-6 || t < len(sub(d, c)) - 1e-6) return null;
  const onFirst = add(a, mul(u, s)), onSecond = add(c, mul(v, t));
  return { onFirst, onSecond, gap: len(sub(onFirst, onSecond)) };
}

/** `radius`: how wide the search keeps the channel, the cross-section's outer or inner reach (cableReach). */
function solveWithLead(grid: CableGrid, entry: CableEnd, exit: CableEnd, options: CableChannelOptions, radius: number, lead: number, tolerance: number, spare: number, walks: Map<number, number[] | null>): CableChannelResult {
  const need = radius + options.minWall;
  const inward = unit(mul(entry.normal, -1)), outward = unit(exit.normal);
  const s0 = add(entry.point, mul(inward, lead));
  const t0 = add(exit.point, mul(outward, -lead));
  const from = cubeAt(grid, s0), to = cubeAt(grid, t0);
  if (from < 0 || to < 0 || sampleDistance(grid, s0) < need || sampleDistance(grid, t0) < need) return { ok: false, error: "endTooThin" };
  if (leadHitsHole(grid, entry.point, s0, radius) || leadHitsHole(grid, exit.point, t0, radius)) return { ok: false, error: "endTooThin" };
  // The walk depends only on the lead; the ways of straightening it are tried on the same walk.
  if (!walks.has(lead)) walks.set(lead, cheapestWalk(grid, from, to, radius, need, walks));
  const walk = walks.get(lead)!;
  if (!walk) return { ok: false, error: "noWay" };
  const room = (a: Vec3, b: Vec3, margin: number) => {
    const n = Math.max(2, Math.ceil(len(sub(b, a)) / (grid.step * 0.5)));
    for (let q = 0; q <= n; q += 1) if (sampleDistance(grid, add(a, mul(sub(b, a), q / n))) - radius < options.minWall + margin) return false;
    return true;
  };
  // Straight pieces along the walk; corners a straight line passes with `spare` millimetres to spare go.
  const middle = simplify([s0, ...walk.slice(1, -1).map((index) => cubeCentre(grid, index)), t0], tolerance);
  const corners: Vec3[] = [entry.point, ...middle, exit.point];
  const turnAt = (i: number) => {
    const u = unit(sub(corners[i - 1], corners[i])), v = unit(sub(corners[i + 1], corners[i]));
    return Math.PI - Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
  };
  for (let changed = true; changed;) {
    changed = false;
    for (let i = 2; i < corners.length - 2 && !changed; i += 1) {
      // A corner goes when a straight line passes it with a millimetre to spare, or when it hardly turns at all.
      if (room(corners[i - 1], corners[i + 1], spare) || (turnAt(i) < (4 * Math.PI) / 180 && room(corners[i - 1], corners[i + 1], 0))) {
        corners.splice(i, 1);
        changed = true;
      }
    }
    // Two corners too close together for their bends become one, where the legs before and after them meet, if the
    // legs to it still keep the wall. A corner at the end of a lead stays on the lead's line.
    for (let i = 1; i + 1 < corners.length - 1 && !changed; i += 1) {
      const gap = len(sub(corners[i + 1], corners[i]));
      const needed = options.minBend * (Math.tan(turnAt(i) / 2) + Math.tan(turnAt(i + 1) / 2));
      if (gap >= needed) continue;
      const meet = closestBetweenLines(corners[i - 1], corners[i], corners[i + 2], corners[i + 1]);
      if (!meet || meet.gap > Math.max(1, grid.step)) continue;
      const point = i === 1 ? meet.onFirst : i + 1 === corners.length - 2 ? meet.onSecond : mul(add(meet.onFirst, meet.onSecond), 0.5);
      if (!room(corners[i - 1], point, 0) || !room(point, corners[i + 2], 0)) continue;
      corners.splice(i, 2, point);
      changed = true;
    }
  }
  const bends: Bend[] = [];
  for (let i = 1; i < corners.length - 1; i += 1) {
    const u = unit(sub(corners[i - 1], corners[i])), v = unit(sub(corners[i + 1], corners[i]));
    const inner = Math.acos(Math.max(-1, Math.min(1, dot(u, v))));
    const turn = Math.PI - inner;
    if (turn < 1e-3) continue;
    // A way that turns straight back has no bend that could round it.
    if (turn > Math.PI - 1e-2) return { ok: false, error: "noWay" };
    // A straight lead at the surface may be used up whole, a piece between two bends half each.
    const before = len(sub(corners[i - 1], corners[i])) * (i === 1 ? 1 : 0.5);
    const after = len(sub(corners[i + 1], corners[i])) * (i === corners.length - 2 ? 1 : 0.5);
    const fits = Math.min(before, after) / Math.tan(turn / 2);
    const arc = (r: number) => {
      const t = r * Math.tan(turn / 2);
      const enter = add(corners[i], mul(u, t)), leave = add(corners[i], mul(v, t));
      return { enter, leave, centre: add(corners[i], mul(unit(add(u, v)), r / Math.sin(inner / 2))) };
    };
    const arcKeepsWall = (r: number) => {
      const { enter, leave, centre } = arc(r);
      const axis = unit(cross(sub(enter, centre), sub(leave, centre)));
      for (let q = 0; q <= 16; q += 1) if (sampleDistance(grid, add(centre, rotate(sub(enter, centre), axis, (turn * q) / 16))) - radius < options.minWall) return false;
      return true;
    };
    let chosen: number | null = null;
    for (let step = 0; step <= 40; step += 1) {
      const r = options.minBend * (3 - (2 * step) / 40);
      if (r <= fits + 1e-9 && arcKeepsWall(r)) { chosen = r; break; }
    }
    // No bend the cross-section allows fits between its neighbours (a wide slot near the surface): the bend would reach
    // back past them and push the rest of the channel off its way, so this way is not taken.
    if (chosen === null && fits < smallestBend(options) - 1e-6) return { ok: false, error: "noWay" };
    if (chosen === null) chosen = Math.max(smallestBend(options), Math.min(options.minBend, fits));
    const { enter, leave } = arc(chosen);
    bends.push({ corner: i, radius: chosen, enter, leave, turn });
  }
  // A bent tube has at most MAX_BENT_TUBE_SEGMENTS links: a straight run, then a bend; the last one ends straight.
  if (bends.length > MAX_BENT_TUBE_SEGMENTS - 1) return { ok: false, error: "tooWinding" };
  return buildChain(grid, entry, exit, options, corners, bends);
}

/**
 * Which way the cross-section's own u axis (its width; the bent tube's -Z at the start) points at the entry. A round
 * channel turns it to where its first bend goes, so that bend needs no roll. An angular one lies flat: u level, across
 * the way in; an upright slot has it standing. Where the way in is upright itself (an entry on a top or a bottom face),
 * u is levelled against X instead.
 */
function startWidthAxis(options: CableChannelOptions, tangent0: Vec3, firstTurn: Vec3 | null): Vec3 {
  const helper: Vec3 = Math.abs(tangent0[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
  if (options.shape === "round") return firstTurn && len(firstTurn) > 0.5 ? firstTurn : unit(cross(tangent0, helper));
  const flat = Math.abs(tangent0[1]) < 0.99 ? unit(cross(tangent0, [0, 1, 0])) : unit(sub([1, 0, 0], mul(tangent0, tangent0[0])));
  return options.shape === "slot" && options.upright ? unit(cross(tangent0, flat)) : flat;
}

/**
 * The thinnest wall round an angular cross-section at one station: rays square to the way, in its plane, out from points
 * along its real outline (each side's own normal, and the diagonal at each corner), as far as the hull. The round one is
 * measured by rays from its centre instead (wallAcross). Never along the way itself: the first stations lie near the
 * opening, and the distance to the face the channel comes out of is no wall.
 */
function wallRoundOutline(grid: CableGrid, centre: Vec3, u: Vec3, v: Vec3, profile: CableProfile) {
  const a = profile.width / 2, b = profile.size / 2;
  const corners: Array<[number, number]> = [[a, b], [-a, b], [-a, -b], [a, -b]];
  const normals: Array<[number, number]> = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  const planar = (coefficients: [number, number]): Vec3 => unit(add(mul(u, coefficients[0]), mul(v, coefficients[1])));
  const step = grid.step * 0.5, reach = 25;
  const rayWall = (from: Vec3, direction: Vec3) => {
    // An outline point already outside the hull has no wall at all. The grid cannot tell a wall below half its step from
    // none (a 240 mm body, step 2 mm: 0 and 0.9 mm walls fill the same cubes), so such a wall counts as thin: the safe side.
    if (!insideAt(grid, from)) return 0;
    let travelled = 0;
    while (travelled < reach && insideAt(grid, add(from, mul(direction, travelled + step)))) travelled += step;
    return travelled + step / 2;
  };
  let wall = Infinity;
  for (let side = 0; side < 4; side += 1) {
    const [a0, b0] = corners[side], [a1, b1] = corners[(side + 1) % 4];
    const outward = planar(normals[side]);
    const pieces = Math.max(2, Math.ceil(Math.hypot(a1 - a0, b1 - b0) / grid.step));
    for (let q = 0; q < pieces; q += 1) {
      const s = q / pieces;
      const point = add(centre, add(mul(u, a0 + (a1 - a0) * s), mul(v, b0 + (b1 - b0) * s)));
      wall = Math.min(wall, rayWall(point, outward));
      if (q === 0) {
        const before = normals[(side + 3) % 4];
        wall = Math.min(wall, rayWall(point, planar([normals[side][0] + before[0], normals[side][1] + before[1]])));
      }
    }
  }
  return wall;
}

/** The bent tube's links from the straight pieces and bends, its frame in the world, and what the channel measures. */
function buildChain(grid: CableGrid, entry: CableEnd, exit: CableEnd, options: CableChannelOptions, corners: Vec3[], bends: Bend[]): CableChannelPath {
  // The tube starts a millimetre outside the entry and ends a millimetre outside the exit, so both openings are clean.
  const outside = 1;
  const start = add(entry.point, mul(unit(entry.normal), outside));
  const end = add(exit.point, mul(unit(exit.normal), outside));
  const directions: Vec3[] = [];
  for (let i = 0; i < corners.length - 1; i += 1) directions.push(unit(sub(corners[i + 1], corners[i])));
  const tangent0 = directions[0];
  // The tube's own -Z is the cross-section's width (u) at the start; each bend's roll is counted from it.
  const firstTurn = bends.length ? unit(sub(directions[bends[0].corner], mul(tangent0, dot(directions[bends[0].corner], tangent0)))) : null;
  const minusZ = startWidthAxis(options, tangent0, firstTurn);
  const profile = cableProfile(options);
  const zAxis = mul(minusZ, -1);
  const yAxis = unit(cross(zAxis, tangent0));
  const segments: BentTubeSegment[] = [];
  let tangent = tangent0, bendDirection = minusZ, from = start;
  bends.forEach((bend) => {
    const next = directions[bend.corner];
    const wanted = unit(sub(next, mul(tangent, dot(next, tangent))));
    const roll = Math.atan2(dot(cross(bendDirection, wanted), tangent), dot(bendDirection, wanted));
    segments.push({
      // Along the way, so a bend that would start behind the last one never counts as a straight piece ahead.
      length: Math.max(0, dot(sub(bend.enter, from), tangent)),
      bendAngle: (bend.turn * 180) / Math.PI,
      bendRadius: bend.radius,
      roll: (roll * 180) / Math.PI,
    });
    const axis = unit(cross(tangent, wanted));
    bendDirection = unit(rotate(wanted, axis, bend.turn));
    tangent = next;
    from = bend.leave;
  });
  segments.push({ length: Math.max(0, len(sub(end, from))), bendAngle: 0, bendRadius: Math.max(options.minBend, smallestBend(options)), roll: 0 });
  // The centre line as the tube will run, for the preview and the measures.
  const stations = bentTubeStations(bentTubeSettings({ bentTubeProfile: profile.profile, bentTubeInnerProfile: "none", bentTubeSize: profile.size, bentTubeProfileWidth: profile.width, bentTubeSegments: segments }), grid.step);
  const turnToWorld = (p: Vec3): Vec3 => add(add(mul(tangent0, p[0]), mul(yAxis, p[1])), mul(zAxis, p[2]));
  const toWorld = (p: Vec3): Vec3 => add(start, turnToWorld(p));
  const centreLine = stations.map((station) => toWorld(station.point as Vec3));
  const radius = options.diameter / 2;
  let minWall = Infinity, length = 0;
  // The wall is what is left across the channel: rays out from its centre line, square to it, to the hull. Near the
  // openings the grid's cubes blur the surface, so the first and last bit are left to the lead's own check.
  const margin = outside + 1.5 * grid.step + 1;
  const total = stations[stations.length - 1].distance;
  const wallAt = (index: number) => {
    const station = stations[index];
    const tangent = unit(add(add(mul(tangent0, station.tangent[0]), mul(yAxis, station.tangent[1])), mul(zAxis, station.tangent[2])));
    return profile.profile === "round"
      ? wallAcross(grid, centreLine[index], tangent, radius)
      : wallRoundOutline(grid, centreLine[index], unit(turnToWorld(station.u as Vec3)), unit(turnToWorld(station.v as Vec3)), profile);
  };
  stations.forEach((station, index) => {
    if (index > 0) length += len(sub(centreLine[index], centreLine[index - 1]));
    if (station.distance < margin || station.distance > total - margin) return;
    minWall = Math.min(minWall, wallAt(index));
  });
  // A channel so short that every station lies in the margin (a thin plate) is measured where it is half way.
  if (!Number.isFinite(minWall) && stations.length > 0) {
    let middle = 0;
    stations.forEach((station, index) => { if (Math.abs(station.distance - total / 2) < Math.abs(stations[middle].distance - total / 2)) middle = index; });
    minWall = wallAt(middle);
  }
  const minBend = bends.length ? Math.min(...bends.map((bend) => bend.radius)) : Infinity;
  return {
    ok: true,
    segments,
    centreLine,
    minBend,
    minWall: Number.isFinite(minWall) ? minWall : 0,
    length: Math.max(0, length - 2 * outside),
    // The smallest bend is a rule of thumb (about five times the diameter): a bend a few per cent tighter still takes the cable.
    tight: minBend < options.minBend * 0.95 - 1e-9,
    thin: minWall <= 0 || minWall < options.minWall - Math.max(0.05, grid.step * 0.25),
    start,
    axes: { x: tangent0, y: yAxis, z: zAxis },
    holes: grid.holes ?? 0,
    profile,
    entry,
    exit,
  };
}

/** Lengths of the straight piece at the surface to try, in mm; the best channel wins. */
const LEADS = [8, 10, 12, 15];
/** How much room, in mm beyond the wall, a straight line must leave to replace a corner of the walk. */
const SPARES = [1, 4, 8];

/**
 * The channel from `entry` to `exit` through the body whose triangles are given (world, nine numbers each). Several
 * lengths for the straight piece at the surface are tried: a small head has room only for a short one, a house for
 * a long one. The best keeps the wall, then has the gentlest tightest bend, then is the shortest.
 */
export function findCableChannel(triangles: ArrayLike<number> | CableGrid, entry: CableEnd, exit: CableEnd, options: Partial<CableChannelOptions>): CableChannelResult {
  const settings = normalizeCableOptions(options);
  const grid = "inside" in triangles ? triangles : cableGrid(triangles);
  if (!grid) return { ok: false, error: "noBody" };
  const reach = cableReach(settings);
  // As close as two narrow sides allow: a flat slot goes through a wall thinner than it is wide.
  const span = len(sub(entry.point, exit.point));
  if (span < reach.inner * 4) return { ok: false, error: "endsTooClose" };
  let best: CableChannelPath | null = null;
  let failure: CableChannelError = "endTooThin";
  // An angular cross-section is searched for as wide as its corners first, then as wide as its narrow side; the walks
  // are kept per width.
  const radii = reach.inner < reach.outer - 1e-6 ? [reach.outer, reach.inner] : [reach.outer];
  // Pulling the string tight cuts corners close; in a narrow part (a chimney, a leg) that can leave no room for the
  // bend that follows. So the string is also pulled less tight, keeping more of the walk's own corners.
  for (const radius of radii) {
    const walks = new Map<number, number[] | null>();
    // The two straight leads never meet: through a thin wall each runs in at most a little under half the way. A lead
    // shorter than the cable is as long as the cable, so a thick cable tries the same lead only once: the same lead
    // gives the same results again, which never beat the first.
    const leads = [...new Set(LEADS.map((lead) => Math.min(Math.max(lead, 2 * radius), span * 0.45)))];
    for (const straightIn of leads) spares: for (const spare of SPARES) for (const tolerance of [1.5, 3]) {
      const result = solveWithLead(grid, { point: entry.point, normal: unit(entry.normal) }, { point: exit.point, normal: unit(exit.normal) }, settings, radius, straightIn, tolerance, spare, walks);
      if (!result.ok) {
        if (failure !== "noWay" && failure !== "tooWinding") failure = result.error;
        // Ends too thin and no walk through depend on the lead alone: the other spares and tolerances fail the same. A way
        // turned away later (a bend that does not fit) may still be found with another spare or tolerance.
        if (result.error === "endTooThin" || (result.error === "noWay" && walks.get(straightIn) === null)) break spares;
        continue;
      }
      const score = (path: CableChannelPath) => [path.thin ? 0 : 1, Math.min(path.minBend, settings.minBend), -path.length];
      if (!best) best = result;
      else {
        const a = score(result), b = score(best);
        if (a[0] > b[0] || (a[0] === b[0] && (a[1] > b[1] + 1e-6 || (Math.abs(a[1] - b[1]) <= 1e-6 && a[2] > b[2])))) best = result;
      }
      break;
    }
    // A channel as wide as its corners that keeps the wall is the one to make; only otherwise the narrow side is tried.
    const found = best as CableChannelPath | null;
    if (found && !found.thin) break;
  }
  return best ?? { ok: false, error: failure };
}

/**
 * The exit moved to the entry's height (the world's Y) on the face it was picked on, so the channel comes out level
 * (Discussion #2525): straight up or down the face from where it was picked, then onto the nearest point of a triangle
 * that faces the same way. An exit on a top or a bottom face has no height to move along and stays where it is.
 */
export function levelCableEnd(triangles: ArrayLike<number>, entry: CableEnd, exit: CableEnd): CableEnd {
  const normal = unit(exit.normal);
  const along = sub([0, 1, 0], mul(normal, normal[1]));
  if (len(along) < 0.25) return exit;
  const up = unit(along);
  const moved = add(exit.point, mul(up, (entry.point[1] - exit.point[1]) / up[1]));
  let best: { distance: number; point: Vec3; normal: Vec3 } | null = null;
  for (let t = 0; t + 8 < triangles.length; t += 9) {
    const a: Vec3 = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const b: Vec3 = [triangles[t + 3], triangles[t + 4], triangles[t + 5]];
    const c: Vec3 = [triangles[t + 6], triangles[t + 7], triangles[t + 8]];
    const facing = unit(cross(sub(b, a), sub(c, a)));
    if (!(dot(facing, normal) >= 0.7)) continue;
    const onTriangle = closestPointOnTriangle(moved, a, b, c);
    const distance = len(sub(moved, onTriangle));
    if (!Number.isFinite(distance)) continue;
    if (!best || distance < best.distance - 1e-9) best = { distance, point: onTriangle, normal: facing };
  }
  return best ? { point: best.point, normal: best.normal } : exit;
}

/**
 * The bent tube that makes the channel: solid, a hole, its chain as found, placed so that its start lies just outside
 * the entry. A shape's mesh is centred on its box and turned about the box's middle (editorMeshCore), so the box's
 * middle goes where the tube's own middle lands once the start is put on the entry.
 */
export function cableChannelShapeFields(path: CableChannelPath): Partial<WorkplaneShape> {
  const { profile, size, width } = path.profile;
  const fields = {
    bentTubeProfile: profile,
    bentTubeInnerProfile: "none" as const,
    bentTubeSize: size,
    ...(profile === "rectangle" ? { bentTubeProfileWidth: width } : {}),
    bentTubeQuality: 48,
    bentTubeSegments: path.segments,
  };
  const { min, max } = bentTubeOuterBounds(bentTubeSettings(fields));
  const natural = {
    width: max[0] - min[0],
    depth: max[2] - min[2],
    height: max[1] - min[1],
    size: Math.max(max[0] - min[0], max[2] - min[2]),
  };
  const middle: Vec3 = [(min[0] + max[0]) / 2, min[1] + natural.height / 2, (min[2] + max[2]) / 2];
  const { x, y, z } = path.axes;
  const turned = add(add(mul(x, middle[0]), mul(y, middle[1])), mul(z, middle[2]));
  const centre = add(path.start, turned);
  const basis = new THREE.Matrix4().makeBasis(new THREE.Vector3(...x), new THREE.Vector3(...y), new THREE.Vector3(...z));
  const rotation = rotationPatchFromQuaternion(new THREE.Quaternion().setFromRotationMatrix(basis));
  return {
    kind: "bentTube",
    ...fields,
    hole: true,
    x: centre[0],
    z: centre[2],
    elevation: centre[1] - natural.height / 2,
    width: natural.width,
    depth: natural.depth,
    height: natural.height,
    size: natural.size,
    ...rotation,
  };
}

/**
 * The point on the body's surface nearest to `point`, with the outward normal of the triangle it lies on: an entry or
 * exit given by coordinates (MCP) instead of a click. The triangles are wound outward, as every mesh of Layerling's.
 */
export function cableEndNear(triangles: ArrayLike<number>, point: Vec3): CableEnd | null {
  let best: { distance: number; point: Vec3; normal: Vec3 } | null = null;
  for (let t = 0; t + 8 < triangles.length; t += 9) {
    const a: Vec3 = [triangles[t], triangles[t + 1], triangles[t + 2]];
    const b: Vec3 = [triangles[t + 3], triangles[t + 4], triangles[t + 5]];
    const c: Vec3 = [triangles[t + 6], triangles[t + 7], triangles[t + 8]];
    const normal = unit(cross(sub(b, a), sub(c, a)));
    if (!(len(normal) >= 0.5)) continue;
    const onTriangle = closestPointOnTriangle(point, a, b, c);
    const distance = len(sub(point, onTriangle));
    if (!Number.isFinite(distance)) continue;
    if (!best || distance < best.distance - 1e-9) best = { distance, point: onTriangle, normal };
  }
  return best ? { point: best.point, normal: best.normal } : null;
}

/** The point of triangle abc nearest to p (Ericson, Real-Time Collision Detection, 5.1.5). */
function closestPointOnTriangle(p: Vec3, a: Vec3, b: Vec3, c: Vec3): Vec3 {
  const ab = sub(b, a), ac = sub(c, a), ap = sub(p, a);
  const d1 = dot(ab, ap), d2 = dot(ac, ap);
  if (d1 <= 0 && d2 <= 0) return a;
  const bp = sub(p, b), d3 = dot(ab, bp), d4 = dot(ac, bp);
  if (d3 >= 0 && d4 <= d3) return b;
  const vc = d1 * d4 - d3 * d2;
  if (vc <= 0 && d1 >= 0 && d3 <= 0) return add(a, mul(ab, d1 / (d1 - d3)));
  const cp = sub(p, c), d5 = dot(ab, cp), d6 = dot(ac, cp);
  if (d6 >= 0 && d5 <= d6) return c;
  const vb = d5 * d2 - d1 * d6;
  if (vb <= 0 && d2 >= 0 && d6 <= 0) return add(a, mul(ac, d2 / (d2 - d6)));
  const va = d3 * d6 - d5 * d4;
  if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) return add(b, mul(sub(c, b), (d4 - d3) / ((d4 - d3) + (d5 - d6))));
  const denominator = 1 / (va + vb + vc);
  return add(a, add(mul(ab, vb * denominator), mul(ac, vc * denominator)));
}
