import * as THREE from "three";
import type { ManifoldToplevel } from "manifold-3d";
import type { MessageKey } from "@/lib/messages.en";
import type { SketchProfile } from "@/types/layerling";
import { EdgeTable } from "@/lib/edgeTable";
import { quaternionForShape } from "@/lib/geometryRotation";
import { weldOnGrid } from "@/lib/gridWeld";
import { cadSketchRegions, orderedCadSketchPaths, silhouetteSketchProfile, type OrderedCadSketchPath } from "@/lib/sketchCadProfile";
import { sampledPath } from "@/lib/sketchStroke";

/**
 * The cookie cutter (#982): the outline of a sketch as the wall of a cutter and a flat rim round its foot. Both are the sketch
 * body's own fill modes (#197), so the parts stay editable one by one: the wall is a line outside the outline, the rim a wider
 * line outside its silhouette (the outline without its holes), low, so the cutter stands on it and the thumb has something to
 * press. The wall's top runs in to a cutting edge, and the outline is mirrored: the cutter is printed on its rim and turned
 * over to cut, so a text or a logo would come out the wrong way round otherwise. Holes in the outline - the inside of an e or
 * an a - get walls of their own, a body of their own as well, held to the outer wall and to each other by bridges at the rim, on the side the hand
 * presses. Lower than the outer wall, they only press the inside into the dough instead of cutting it out, and have a flat top
 * then: an edge there would only leave thin tips that break off and grooves that hold dough (avxmw, #982). Instead of the
 * bridges a plate can fill the whole outline on that side, and small fillets join the walls to the rim and to the bridges or
 * the plate, so thin parts such as the dot of an i do not break off (avxmw, #982).
 */

/**
 * The wall's thickness, how high the cutter stands, how far the rim reaches beyond the wall and how high it is, and how wide
 * the cutting edge on top of the wall is (0 for a flat top), in mm; whether the outline is mirrored left to right; whether
 * holes get walls of their own, how much lower than the outer wall they are (0: they cut through), whether lower inner walls
 * keep the cutting edge as well (inner walls that cut through always do), how many bridges hold each
 * of them and how wide and how high those are, in mm; how thick a plate over the whole outline is instead of the bridges (0: the
 * bridges), and how big the fillets are where the walls meet the rim, the bridges or the plate (0: none), in mm.
 */
export type StampPattern = "lines" | "filled";

export type CookieCutterOptions = {
  wall: number;
  height: number;
  rim: number;
  rimHeight: number;
  edge: number;
  mirror: boolean;
  inner: boolean;
  imprint: number;
  innerEdge: boolean;
  bridgeCount: number;
  bridge: number;
  bridgeHeight: number;
  plate: number;
  fillet: number;
  stamp: boolean;
  stampClearance: number;
  stampThickness: number;
  stampRelief: number;
  stampPattern: StampPattern;
  stampHandle: boolean;
  stampPocketFit: number;
};

type CookieCutterSize = Exclude<keyof CookieCutterOptions, "mirror" | "inner" | "innerEdge" | "stamp" | "stampPattern" | "stampHandle">;

export const COOKIE_CUTTER_DEFAULTS: CookieCutterOptions = {
  wall: 1.2,
  height: 15,
  rim: 4,
  rimHeight: 2,
  edge: 0.4,
  mirror: true,
  inner: true,
  imprint: 0,
  innerEdge: false,
  bridgeCount: 2,
  bridge: 4,
  bridgeHeight: 3,
  plate: 0,
  fillet: 1,
  stamp: false,
  stampClearance: 0.4,
  stampThickness: 4,
  stampRelief: 2,
  stampPattern: "lines",
  stampHandle: true,
  stampPocketFit: 0.15,
};

const LIMITS: Record<CookieCutterSize, readonly [number, number]> = {
  wall: [0.4, 10],
  height: [2, 100],
  rim: [0.5, 30],
  rimHeight: [0.4, 20],
  edge: [0, 10],
  imprint: [0, 100],
  bridgeCount: [1, 8],
  bridge: [0.8, 20],
  bridgeHeight: [0.4, 20],
  plate: [0, 20],
  fillet: [0, 5],
  stampClearance: [0, 2],
  stampThickness: [1, 20],
  stampRelief: [0, 20],
  stampPocketFit: [0, 0.5],
};

/** The options with a missing, mistyped or out-of-range value replaced by the nearest allowed one. */
export function normalizeCookieCutterOptions(value?: Partial<Record<keyof CookieCutterOptions, unknown>> | null): CookieCutterOptions {
  const result = { ...COOKIE_CUTTER_DEFAULTS };
  for (const key of Object.keys(LIMITS) as CookieCutterSize[]) {
    const number = Number(value?.[key]);
    if (value?.[key] === undefined || value?.[key] === null || value?.[key] === "" || !Number.isFinite(number)) continue;
    const [min, max] = LIMITS[key];
    result[key] = Math.min(max, Math.max(min, number));
  }
  if (typeof value?.mirror === "boolean") result.mirror = value.mirror;
  if (typeof value?.inner === "boolean") result.inner = value.inner;
  if (typeof value?.innerEdge === "boolean") result.innerEdge = value.innerEdge;
  if (typeof value?.stamp === "boolean") result.stamp = value.stamp;
  if (value?.stampPattern === "lines" || value?.stampPattern === "filled") result.stampPattern = value.stampPattern;
  if (typeof value?.stampHandle === "boolean") result.stampHandle = value.stampHandle;
  result.bridgeCount = Math.round(result.bridgeCount);
  // The rim and the bridges cannot be higher than the cutter itself: they would then be the cutter.
  result.rimHeight = Math.min(result.rimHeight, result.height);
  result.bridgeHeight = Math.min(result.bridgeHeight, result.height);
  // A plate thinner than this would not hold; it is no plate then, and the bridges hold the inner walls.
  if (result.plate < 0.4) result.plate = 0;
  result.plate = Math.min(result.plate, result.height);
  // The stamp plate and its raised pattern stay within the cutter's height too.
  result.stampThickness = Math.min(result.stampThickness, result.height);
  result.stampRelief = Math.min(result.stampRelief, result.height);
  // The inner walls stay at least as high as the bridges or the plate that hold them.
  result.imprint = Math.min(result.imprint, result.height - (result.plate || result.bridgeHeight));
  // An edge as wide as the wall, or wider, is the flat top.
  if (result.edge >= result.wall) result.edge = 0;
  return result;
}

/**
 * The outline a cutter is made of: the sketch's points and segments, without a fill mode, key ring or face tool of its own;
 * mirrored left to right when asked, the curves' handles with their points.
 */
function outlineOf(profile: SketchProfile, mirror: boolean): SketchProfile {
  const flip = (place: { x: number; z: number }) => (mirror ? { x: -place.x || 0, z: place.z } : { ...place });
  return {
    points: profile.points.map((point) => ({
      ...point,
      ...flip(point),
      ...(point.handleIn ? { handleIn: flip(point.handleIn) } : {}),
      ...(point.handleOut ? { handleOut: flip(point.handleOut) } : {}),
    })),
    segments: profile.segments.map((segment) => ({ ...segment })),
  };
}

type Vec = { x: number; z: number };

/**
 * A squared distance above this is farther than `distance` for certain, whatever the last digits of either come to: such a
 * side is passed over without measuring it. Infinity (pass nothing over) where the square would be too small to tell.
 */
const beyond = (distance: number) => (distance > 1e-100 ? distance * distance * (1 + 1e-9) : Number.POSITIVE_INFINITY);

/** How far `point` is from a closed polyline, or `within` when the polyline is no nearer than that. */
function distanceToLoop(loop: readonly Vec[], point: Vec, within: number) {
  let best = within;
  let limit = beyond(best);
  for (let index = 0; index < loop.length; index += 1) {
    const start = loop[index];
    const end = loop[index + 1 === loop.length ? 0 : index + 1];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = dx * dx + dz * dz;
    const along = length > 0 ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / length)) : 0;
    const x = start.x + dx * along - point.x;
    const z = start.z + dz * along - point.z;
    if (x * x + z * z > limit) continue;
    const distance = Math.hypot(x, z);
    if (distance < best) {
      best = distance;
      limit = beyond(best);
    }
  }
  return best;
}

/** The nearest point of each side of a closed polyline to `point`, nearest first. */
function nearestOnSides(loop: readonly Vec[], point: Vec): Array<{ point: Vec; distance: number }> {
  return loop.map((start, index) => {
    const end = loop[(index + 1) % loop.length];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = dx * dx + dz * dz;
    const along = length > 0 ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / length)) : 0;
    const candidate = { x: start.x + dx * along, z: start.z + dz * along };
    return { point: candidate, distance: Math.hypot(candidate.x - point.x, candidate.z - point.z) };
  }).sort((one, other) => one.distance - other.distance);
}

/**
 * The first `tries` of `nearestOnSides` that are farther than `beyondDistance` from `point`, without sorting every side of
 * the loop for them: the nearest so far are kept in order, a side as far as one already kept behind it, as the sort leaves
 * them.
 */
function nearestSides(loop: readonly Vec[], point: Vec, tries: number, beyondDistance: number): Array<{ point: Vec; distance: number }> {
  const kept: Array<{ point: Vec; distance: number }> = [];
  let limit = Number.POSITIVE_INFINITY;
  for (let index = 0; index < loop.length; index += 1) {
    const start = loop[index];
    const end = loop[index + 1 === loop.length ? 0 : index + 1];
    const dx = end.x - start.x;
    const dz = end.z - start.z;
    const length = dx * dx + dz * dz;
    const along = length > 0 ? Math.max(0, Math.min(1, ((point.x - start.x) * dx + (point.z - start.z) * dz) / length)) : 0;
    const x = start.x + dx * along;
    const z = start.z + dz * along;
    const offX = x - point.x;
    const offZ = z - point.z;
    const square = offX * offX + offZ * offZ;
    if (square > limit && square < Number.POSITIVE_INFINITY) continue;
    const distance = Math.hypot(offX, offZ);
    // A distance that is no number has no place in an order: the sort decides then, as it always did.
    if (!(distance < Number.POSITIVE_INFINITY)) return nearestOnSides(loop, point).filter((target) => target.distance > beyondDistance).slice(0, tries);
    if (!(distance > beyondDistance)) continue;
    if (kept.length === tries) {
      if (!(distance < kept[tries - 1].distance)) continue;
      kept.pop();
    }
    let place = kept.length;
    while (place > 0 && kept[place - 1].distance > distance) place -= 1;
    kept.splice(place, 0, { point: { x, z }, distance });
    if (kept.length === tries) limit = beyond(kept[tries - 1].distance);
  }
  return kept;
}

/** How many of the nearest sides of the outline round a piece are tried for a bar that runs clear of the other pieces. */
const BRIDGE_TARGET_TRIES = 6;

/** Whether `point` lies inside a closed polyline (even-odd). */
function insideLoop(loop: readonly Vec[], point: Vec) {
  let inside = false;
  for (let index = 0, previous = loop.length - 1; index < loop.length; previous = index, index += 1) {
    const a = loop[index];
    const b = loop[previous];
    if ((a.z > point.z) !== (b.z > point.z) && point.x < ((b.x - a.x) * (point.z - a.z)) / (b.z - a.z) + a.x) inside = !inside;
  }
  return inside;
}

/** The area a closed polyline encloses (shoelace), whichever way round it runs. */
function loopArea(loop: readonly Vec[]) {
  let twice = 0;
  for (let index = 0, previous = loop.length - 1; index < loop.length; previous = index, index += 1) {
    twice += loop[previous].x * loop[index].z - loop[index].x * loop[previous].z;
  }
  return Math.abs(twice) / 2;
}

/** A closed polyline with a point at least every `step` mm along it, so a long straight side offers places for a bridge too. */
function densified(loop: readonly Vec[], step: number): Vec[] {
  const result: Vec[] = [];
  loop.forEach((start, index) => {
    const end = loop[(index + 1) % loop.length];
    const pieces = Math.max(1, Math.ceil(Math.hypot(end.x - start.x, end.z - start.z) / step));
    for (let piece = 0; piece < pieces; piece += 1) {
      const t = piece / pieces;
      result.push({ x: start.x + (end.x - start.x) * t, z: start.z + (end.z - start.z) * t });
    }
  });
  return result;
}

/** No more places than this are tried round one loop for its bridges. */
const MAX_BRIDGE_PLACES = 400;

/** Whether the segments a-b and c-d cross, touching ends left out. */
function segmentsCross(a: Vec, b: Vec, c: Vec, d: Vec) {
  const side = (p: Vec, q: Vec, r: Vec) => (q.x - p.x) * (r.z - p.z) - (q.z - p.z) * (r.x - p.x);
  const d1 = side(c, d, a);
  const d2 = side(c, d, b);
  const d3 = side(a, b, c);
  const d4 = side(a, b, d);
  return ((d1 > 1e-9 && d2 < -1e-9) || (d1 < -1e-9 && d2 > 1e-9)) && ((d3 > 1e-9 && d4 < -1e-9) || (d3 < -1e-9 && d4 > 1e-9));
}

/**
 * The box round a closed polyline, and for a long one its sides sorted into the cells of a grid over that box: `starts` and
 * `sides` list the sides whose own box reaches into each cell, row by row.
 */
type LoopBox = { minX: number; maxX: number; minZ: number; maxZ: number; cells: number; perX: number; perZ: number; starts: Int32Array | null; sides: Int32Array | null };

/** From this many sides on a loop gets the grid; below, looking at every side is as fast. */
const GRID_MIN_SIDES = 24;

/** The box of each closed polyline asked about, found once: a loop is asked about for every place a bar is tried. */
const loopBoxes = new WeakMap<readonly Vec[], LoopBox>();

/** The cell a coordinate falls into, the ones outside the box into the first or the last; never smaller for a larger one. */
const cellOf = (value: number, min: number, per: number, cells: number) => Math.max(0, Math.min(cells - 1, Math.floor((value - min) * per)));

function loopBox(loop: readonly Vec[]): LoopBox {
  let box = loopBoxes.get(loop);
  if (!box) {
    box = { minX: Number.POSITIVE_INFINITY, maxX: Number.NEGATIVE_INFINITY, minZ: Number.POSITIVE_INFINITY, maxZ: Number.NEGATIVE_INFINITY, cells: 0, perX: 0, perZ: 0, starts: null, sides: null };
    let finite = true;
    for (const point of loop) {
      if (point.x < box.minX) box.minX = point.x;
      if (point.x > box.maxX) box.maxX = point.x;
      if (point.z < box.minZ) box.minZ = point.z;
      if (point.z > box.maxZ) box.maxZ = point.z;
      if (!Number.isFinite(point.x) || !Number.isFinite(point.z)) finite = false;
    }
    if (finite && loop.length >= GRID_MIN_SIDES) {
      const cells = Math.min(64, Math.ceil(Math.sqrt(loop.length)));
      box.cells = cells;
      box.perX = box.maxX > box.minX ? cells / (box.maxX - box.minX) : 0;
      box.perZ = box.maxZ > box.minZ ? cells / (box.maxZ - box.minZ) : 0;
      const starts = new Int32Array(cells * cells + 1);
      // Counted first, then filled in: each side goes into every cell its own box reaches into.
      const eachCell = (visit: (cell: number, side: number) => void) => {
        for (let side = 0; side < loop.length; side += 1) {
          const start = loop[side];
          const end = loop[side + 1 === loop.length ? 0 : side + 1];
          const x0 = cellOf(Math.min(start.x, end.x), box!.minX, box!.perX, cells);
          const x1 = cellOf(Math.max(start.x, end.x), box!.minX, box!.perX, cells);
          const z0 = cellOf(Math.min(start.z, end.z), box!.minZ, box!.perZ, cells);
          const z1 = cellOf(Math.max(start.z, end.z), box!.minZ, box!.perZ, cells);
          for (let z = z0; z <= z1; z += 1) for (let x = x0; x <= x1; x += 1) visit(z * cells + x, side);
        }
      };
      eachCell((cell) => { starts[cell + 1] += 1; });
      for (let cell = 0; cell < cells * cells; cell += 1) starts[cell + 1] += starts[cell];
      const sides = new Int32Array(starts[cells * cells]);
      const next = starts.slice(0, cells * cells);
      eachCell((cell, side) => { sides[next[cell]++] = side; });
      box.starts = starts;
      box.sides = sides;
    }
    loopBoxes.set(loop, box);
  }
  return box;
}

/**
 * Up to this many mm across, a segment and a side whose boxes lie apart are told apart by the boxes alone: `segmentsCross`
 * is then off by less than its own tolerance, so it cannot call them crossing. Anything wider is tested side by side.
 */
const BOX_TEST_SPAN = 500;

/** Whether the segment a-b crosses the side start-end of a polyline farther than `keep` from both that side's ends. */
function crossesSide(a: Vec, b: Vec, start: Vec, end: Vec, keep: number) {
  if (!segmentsCross(a, b, start, end)) return false;
  const near = (p: Vec) => Math.min(Math.hypot(start.x - p.x, start.z - p.z), Math.hypot(end.x - p.x, end.z - p.z)) <= keep;
  return !near(a) && !near(b);
}

/** Whether the segment a-b crosses a closed polyline anywhere farther than `keep` from both its ends. */
function crossesLoop(a: Vec, b: Vec, loop: readonly Vec[], keep: number, box = loopBox(loop)) {
  const minX = Math.min(a.x, b.x);
  const maxX = Math.max(a.x, b.x);
  const minZ = Math.min(a.z, b.z);
  const maxZ = Math.max(a.z, b.z);
  if (!(Math.max(maxX, box.maxX) - Math.min(minX, box.minX) <= BOX_TEST_SPAN && Math.max(maxZ, box.maxZ) - Math.min(minZ, box.minZ) <= BOX_TEST_SPAN)) {
    for (let index = 0; index < loop.length; index += 1) if (crossesSide(a, b, loop[index], loop[index + 1 === loop.length ? 0 : index + 1], keep)) return true;
    return false;
  }
  if (maxX < box.minX || minX > box.maxX || maxZ < box.minZ || minZ > box.maxZ) return false;
  // Only the sides in the cells the segment's box reaches into, where the loop has a grid: every other side's box lies apart.
  const grid = box.starts && box.sides ? box : null;
  const x0 = grid ? cellOf(minX, box.minX, box.perX, box.cells) : 0;
  const x1 = grid ? cellOf(maxX, box.minX, box.perX, box.cells) : 0;
  const z0 = grid ? cellOf(minZ, box.minZ, box.perZ, box.cells) : 0;
  const z1 = grid ? cellOf(maxZ, box.minZ, box.perZ, box.cells) : 0;
  for (let z = z0; z <= z1; z += 1) {
    for (let x = x0; x <= x1; x += 1) {
      const cell = z * box.cells + x;
      const from = grid ? box.starts![cell] : 0;
      const to = grid ? box.starts![cell + 1] : loop.length;
      for (let at = from; at < to; at += 1) {
        const index = grid ? box.sides![at] : at;
        const start = loop[index];
        const end = loop[index + 1 === loop.length ? 0 : index + 1];
        if ((start.x < minX && end.x < minX) || (start.x > maxX && end.x > maxX) || (start.z < minZ && end.z < minZ) || (start.z > maxZ && end.z > maxZ)) continue;
        if (crossesSide(a, b, start, end, keep)) return true;
      }
    }
  }
  return false;
}

type BridgePlace = { a: Vec; b: Vec; distance: number; along: number };

/**
 * Where the bridges between two loops go (#982): up to `count` places along `from`, each a bar from it straight to the nearest
 * point of `to`. A place counts only where the bar stands on the walls with its whole width - not half off a corner, as at the
 * foot of an r - and does not run across another loop of the outline (`others`), as bars from every letter of a word to the
 * same corner of a star did. Of those, the closest come first, each at least a share of the loop from the ones taken, so a
 * symmetrical letter is held symmetrically; a place much farther off than the closest one is left out, a long bar holds less
 * than it costs. `past` is how far the bar reaches into the walls at both ends (0: it ends on the outlines). `between`: `to` is
 * another piece beside `from`, not the outline round it, so the bar ends inside it, and it is left out rather than run across a
 * third piece.
 */
function bridgePlaces(from: readonly Vec[], to: readonly Vec[], count: number, width: number, past: number, others: readonly Vec[][], between = false): BridgePlace[] {
  let perimeter = 0;
  from.forEach((point, index) => {
    const next = from[(index + 1) % from.length];
    perimeter += Math.hypot(next.x - point.x, next.z - point.z);
  });
  const places = densified(from, Math.max(perimeter / MAX_BRIDGE_PLACES, 0.5));
  const half = width / 2;
  const depth = Math.max(past / 2, 0.05);
  const otherBoxes = others.map(loopBox);
  // The bar's middle and both its sides stay clear of the other loops, so it does not run across another piece's wall either.
  const clear = (a: Vec, b: Vec, distance: number) => {
    const side = { x: (-(b.z - a.z) / distance) * half, z: ((b.x - a.x) / distance) * half };
    return [0, 1, -1].every((sign) => {
      const start = { x: a.x + side.x * sign, z: a.z + side.z * sign };
      const end = { x: b.x + side.x * sign, z: b.z + side.z * sign };
      return !others.some((loop, index) => crossesLoop(start, end, loop, 0, otherBoxes[index]));
    }) && !crossesLoop(a, b, from, width) && !crossesLoop(a, b, to, width);
  };
  let along = 0;
  const candidates: Array<BridgePlace & { clear: boolean }> = [];
  places.forEach((point, index) => {
    // The nearest point of `to` the bar can reach without crossing anything; the nearest of all when none can.
    const targets = nearestSides(to, point, BRIDGE_TARGET_TRIES, 1e-6);
    const reachable = targets.find((target) => clear(point, target.point, target.distance));
    const target = reachable ?? targets[0];
    if (target) candidates.push({ a: point, b: target.point, distance: target.distance, along, clear: Boolean(reachable) });
    const next = places[(index + 1) % places.length];
    along += Math.hypot(next.x - point.x, next.z - point.z);
  });
  if (!candidates.length) return [];
  const stands = ({ a, b, distance }: BridgePlace) => {
    if (past <= 0) return true;
    const dx = (b.x - a.x) / distance;
    const dz = (b.z - a.z) / distance;
    const side = { x: -dz * half, z: dx * half };
    // Both corners of each end lie in the wall there: inside the hole at the start, outside the outline round it at the end -
    // or inside the other hole, for a bar between two.
    const start = { x: a.x - dx * depth, z: a.z - dz * depth };
    const end = { x: b.x + dx * depth, z: b.z + dz * depth };
    return [1, -1].every((sign) => insideLoop(from, { x: start.x + side.x * sign, z: start.z + side.z * sign })
      && insideLoop(to, { x: end.x + side.x * sign, z: end.z + side.z * sign }) === between);
  };
  // Along a side that runs parallel to the outline round it, every place is as close as the next; the middle one of such a run
  // is taken, so a bar sits in the middle of a straight side rather than at its start.
  const step = Math.max(perimeter / MAX_BRIDGE_PLACES, 0.5);
  const middles = (list: BridgePlace[]) => {
    const result: BridgePlace[] = [];
    let run: BridgePlace[] = [];
    for (const place of list) {
      const last = run[run.length - 1];
      if (last && Math.abs(place.distance - last.distance) < 0.05 && place.along - last.along <= 2 * step) {
        run.push(place);
      } else {
        if (run.length) result.push(run[Math.floor(run.length / 2)]);
        run = [place];
      }
    }
    if (run.length) result.push(run[Math.floor(run.length / 2)]);
    return result;
  };
  const reachable = candidates.filter((place) => place.clear);
  const good = middles(reachable.filter(stands));
  const pool = good.length ? good : reachable.length ? middles(reachable) : between ? [] : middles(candidates);
  if (!pool.length) return [];
  // Loops rather than Math.min(...list): a spread of very many places would overflow the call stack.
  const least = (list: readonly BridgePlace[]) => {
    let result = Number.POSITIVE_INFINITY;
    for (const place of list) result = Math.min(result, place.distance);
    return result;
  };
  const closest = least(pool);
  const reach = Math.max(closest * 3, closest + 15);
  const gap = Math.max(perimeter / (2 * count), 3 * width);
  const apart = (one: BridgePlace, other: BridgePlace) => {
    const step = Math.abs(one.along - other.along);
    return Math.min(step, perimeter - step) >= gap;
  };
  const spread = (place: BridgePlace, taken: readonly BridgePlace[]) => {
    let result = Number.POSITIVE_INFINITY;
    for (const other of taken) {
      const step = Math.abs(place.along - other.along);
      result = Math.min(result, Math.min(step, perimeter - step));
    }
    return result;
  };
  const chosen: BridgePlace[] = [];
  while (chosen.length < count) {
    const open = pool.filter((place) => place.distance <= reach && !chosen.includes(place) && chosen.every((taken) => apart(taken, place)));
    if (!open.length) break;
    // Of the places about as close as the closest one left, the one farthest round the loop from the bars already placed.
    const nearest = least(open);
    const tied = open.filter((place) => place.distance <= nearest + Math.max(0.5, nearest * 0.1));
    chosen.push(chosen.length ? tied.reduce((best, place) => (spread(place, chosen) > spread(best, chosen) ? place : best)) : tied.reduce((best, place) => (place.distance < best.distance ? place : best)));
  }
  return chosen;
}

/**
 * The bridges that hold the inner walls (#982): `count` straight bars for each hole of the outline, from the hole to the outline
 * round it, spread round the hole, and as many for each piece lying inside another's hole (the dot in a ring), to that hole.
 * Between a hole and the outline round it lies the dough, and the walls stand on its far sides: those bars reach a wall's
 * thickness past both ends, into both walls. Between a piece and the hole round it there is no dough, and both walls stand in
 * the gap: those bars end on the outlines, so they do not reach into the piece. The holes of one outline - the letters of a
 * name in a star - are joined to each other as well, a wall past both ends (avxmw, #982): a letter in the middle of a word
 * finds no clear way out between its neighbours, and its bar to the outline then only grazes it. The closest two come first,
 * as long as they are not joined yet through others, so the bars run as a web through all of them, each piece held from
 * several sides, and none runs across a third piece or another bar. Null when the outline has nothing inside.
 */
export function cookieCutterBridges(outline: SketchProfile, wall: number, width: number, count = 1): SketchProfile | null {
  let regions: ReturnType<typeof cadSketchRegions>;
  try {
    regions = cadSketchRegions(outline);
  } catch {
    return null;
  }
  // Each outline is sampled once: the one round several holes is asked for with every one of them.
  const sampled = new Map<OrderedCadSketchPath, Vec[]>();
  const polyline = (path: OrderedCadSketchPath) => {
    let loop = sampled.get(path);
    if (!loop) {
      loop = sampledPath(path);
      sampled.set(path, loop);
    }
    return loop;
  };
  const holes = regions.flatMap((region, index) => region.holes.map((hole) => ({ hole: polyline(hole), outer: polyline(region.outer), region: index })));
  const pairs: Array<{ from: Vec[]; to: Vec[]; past: number }> = holes.map(({ hole, outer }) => ({ from: hole, to: outer, past: wall }));
  regions.forEach((region) => {
    const outer = polyline(region.outer);
    // The hole right round the piece, the smallest that holds it: with rings in rings, the first found was the outermost,
    // and the bar ran across the rings between.
    let around: (typeof holes)[number] | undefined;
    let aroundArea = Infinity;
    if (outer.length) {
      for (const candidate of holes) {
        if (!insideLoop(candidate.hole, outer[0])) continue;
        const area = loopArea(candidate.hole);
        if (area < aroundArea) {
          around = candidate;
          aroundArea = area;
        }
      }
    }
    if (around) pairs.push({ from: outer, to: around.hole, past: 0 });
  });
  const loops = [...regions.map((region) => polyline(region.outer)), ...holes.map(({ hole }) => hole)];
  const bars: Vec[][] = [];
  const bar = ({ a, b, distance }: BridgePlace, past: number) => {
    const dx = (b.x - a.x) / distance;
    const dz = (b.z - a.z) / distance;
    const start = { x: a.x - dx * past, z: a.z - dz * past };
    const end = { x: b.x + dx * past, z: b.z + dz * past };
    const side = { x: -dz * (width / 2), z: dx * (width / 2) };
    bars.push([
      { x: start.x + side.x, z: start.z + side.z },
      { x: end.x + side.x, z: end.z + side.z },
      { x: end.x - side.x, z: end.z - side.z },
      { x: start.x - side.x, z: start.z - side.z },
    ]);
  };
  const othersThan = (from: readonly Vec[], to: readonly Vec[]) => loops.filter((loop) => loop !== from && loop !== to && !sameLoop(loop, from) && !sameLoop(loop, to));
  for (const { from, to, past } of pairs) {
    if (from.length < 3 || to.length < 3) continue;
    for (const place of bridgePlaces(from, to, count, width, past, othersThan(from, to))) bar(place, past);
  }
  const usable = holes.filter(({ hole }) => hole.length >= 3);
  const links = usable
    .flatMap((one, index) => usable.slice(index + 1).filter((other) => other.region === one.region).map((other) => ({ one, other, gap: loopGap(one.hole, other.hole) })))
    .sort((first, second) => first.gap - second.gap);
  const group = new Map(usable.map((hole) => [hole, hole]));
  const root = (hole: (typeof usable)[number]): (typeof usable)[number] => {
    const parent = group.get(hole)!;
    return parent === hole ? hole : root(parent);
  };
  for (const { one, other } of links) {
    if (root(one) === root(other)) continue;
    const [place] = bridgePlaces(one.hole, other.hole, 1, width, wall, [...othersThan(one.hole, other.hole), ...bars], true);
    if (!place) continue;
    bar(place, wall);
    group.set(root(one), root(other));
  }
  if (!bars.length) return null;
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  const profile: SketchProfile = { points: [], segments: [] };
  bars.forEach((bar, barIndex) => {
    bar.forEach((corner, index) => profile.points.push({ id: `b${barIndex}-${index}`, x: round(corner.x), z: round(corner.z), mode: "corner" }));
    bar.forEach((_, index) => profile.segments.push({ id: `bs${barIndex}-${index}`, startId: `b${barIndex}-${index}`, endId: `b${barIndex}-${(index + 1) % 4}`, kind: "line" }));
  });
  return profile;
}

/** How close two closed polylines that do not cross come to each other: the nearest corner of either to the other's sides. */
function loopGap(one: readonly Vec[], other: readonly Vec[]) {
  // The gap so far goes along: a corner farther off than that cannot make it smaller, and is not measured to the end.
  let gap = Number.POSITIVE_INFINITY;
  for (const point of one) gap = distanceToLoop(other, point, gap);
  for (const point of other) gap = distanceToLoop(one, point, gap);
  return gap;
}

/** Whether two polylines are the same loop, sampled twice from one path. */
function sameLoop(one: readonly Vec[], other: readonly Vec[]) {
  return one.length === other.length && one.every((point, index) => Math.abs(point.x - other[index].x) < 1e-9 && Math.abs(point.z - other[index].z) < 1e-9);
}

/** The outline without its silhouette: every hole, and every piece inside one, or null when there is none. */
function innerOutline(outline: SketchProfile): SketchProfile | null {
  const kept = new Set(silhouetteSketchProfile(outline).segments.map((segment) => segment.id));
  const segments = outline.segments.filter((segment) => !kept.has(segment.id));
  if (!segments.length) return null;
  const used = new Set(segments.flatMap((segment) => [segment.startId, segment.endId]));
  return { ...outline, points: outline.points.filter((point) => used.has(point.id)), segments };
}

/**
 * The sketches a cutter is built from: the wall - a line `wall` mm wide outside the silhouette, with its cutting edge - and the
 * rim, a line `wall + rim` mm wide outside the silhouette as well, which holds the wall's foot; with inner walls, those as a
 * sketch of their own and the bridges that hold them. Without the silhouette the holes are the outermost outlines, so the inner
 * walls are a line inside them: into the hole, and outside a piece lying in it, as they were in the whole outline. Round
 * corners, so a thin wall does not run to a point. With a plate, the whole silhouette filled stands in for the bridges.
 */
export function cookieCutterProfiles(source: SketchProfile, options: CookieCutterOptions): { wall: SketchProfile; rim: SketchProfile; inner: SketchProfile | null; bridges: SketchProfile | null; plate: SketchProfile | null } {
  const outline = outlineOf(source, options.mirror);
  const line = (from: SketchProfile, width: number, align: "outside" | "inside", silhouette: boolean, edge?: number): SketchProfile => ({
    ...from,
    points: from.points.map((point) => ({ ...point })),
    segments: from.segments.map((segment) => ({ ...segment })),
    ...(silhouette ? { silhouette: true } : {}),
    stroke: { width, align, join: "round", cap: "flat", ...(edge ? { edge } : {}) },
  });
  // A sketch set to its silhouette (#197) is filled: its holes are not there, so they get no walls either (#3237). The
  // outline above has lost that setting, hence the source is asked. With a separate stamp (#3340), the cutter stays open
  // inside: no inner walls, bridges or plate.
  const holes = !options.stamp && options.inner && !source.silhouette ? innerOutline(outline) : null;
  return {
    wall: line(outline, options.wall, "outside", true, options.edge),
    rim: line(outline, options.wall + options.rim, "outside", true),
    inner: holes ? line(holes, options.wall, "inside", false, options.imprint > 0 && !options.innerEdge ? 0 : options.edge) : null,
    bridges: holes && !options.plate ? cookieCutterBridges(outline, options.wall, options.bridge, options.bridgeCount) : null,
    plate: !options.stamp && options.plate ? { ...outline, points: outline.points.map((point) => ({ ...point })), segments: outline.segments.map((segment) => ({ ...segment })), silhouette: true } : null,
  };
}

/** How high one step of a fillet is, in mm: half a usual print layer, so the printer draws the steps as a slope. */
const FILLET_STEP = 0.1;

/** A sketch's closed outlines as one region, by the even-odd rule; null without one. */
function regionOf(runtime: ManifoldToplevel, profile: SketchProfile | null, keep: <T extends { delete(): void }>(item: T) => T) {
  if (!profile) return null;
  const loops = orderedCadSketchPaths(profile).filter((path) => path.closed).map((path) => sampledPath(path)).filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  return keep(new runtime.CrossSection(loops.map((loop) => loop.map((point) => [point.x, point.z] as [number, number])), "EvenOdd"));
}

/**
 * A sketch's closed outlines each filled and all united; null without one. For the bridges: two bars may lie over each other,
 * and by the even-odd rule their overlap was left empty (Antigravity round 39).
 */
function unitedRegionOf(runtime: ManifoldToplevel, profile: SketchProfile | null, keep: <T extends { delete(): void }>(item: T) => T) {
  if (!profile) return null;
  const loops = orderedCadSketchPaths(profile).filter((path) => path.closed).map((path) => sampledPath(path)).filter((loop) => loop.length >= 3);
  if (!loops.length) return null;
  const sections = loops.map((loop) => keep(new runtime.CrossSection([loop.map((point) => [point.x, point.z] as [number, number])], "NonZero")));
  return sections.length === 1 ? sections[0] : keep(runtime.CrossSection.union(sections));
}

/** Whether a welded fillet mesh has any open, flipped, or non-manifold edge at `1e-5` mm. */
function filletMeshHasEdgeFault(positions: Float32Array, indices: Uint32Array): boolean {
  const vertices: Array<[number, number, number]> = new Array(positions.length / 3);
  for (let i = 0; i < vertices.length; i += 1) {
    vertices[i] = [positions[i * 3], positions[i * 3 + 1], positions[i * 3 + 2]];
  }
  const { ids } = weldOnGrid(vertices, 1e-5);
  const edges = new EdgeTable(indices.length);
  const fwd = new Uint32Array(edges.capacity);
  const bwd = new Uint32Array(edges.capacity);
  const used: number[] = [];
  for (let i = 0; i < indices.length; i += 3) {
    const ia = ids[indices[i]];
    const ib = ids[indices[i + 1]];
    const ic = ids[indices[i + 2]];
    if (ia === ib || ib === ic || ic === ia) continue;
    for (const [u, v] of [[ia, ib], [ib, ic], [ic, ia]]) {
      const s = edges.slot(u, v);
      if (edges.added) used.push(s);
      if (u < v) fwd[s] += 1;
      else bwd[s] += 1;
    }
  }
  for (const s of used) {
    if (fwd[s] !== 1 || bwd[s] !== 1) return true;
  }
  return false;
}

/**
 * The fillets of a cutter (avxmw, #982), as one mesh in the sketch's coordinates (y up): 45° slopes `fillet` mm high and wide,
 * in fine steps, where the outer wall stands on the rim, and where the walls stand on the bridges or the plate - so a thin part
 * such as the dot of an i is held by more than its foot. Null without fillets or with nothing to fillet.
 */
export function cookieCutterFillets(runtime: ManifoldToplevel, profiles: ReturnType<typeof cookieCutterProfiles>, options: CookieCutterOptions): { positions: Float32Array; indices: Uint32Array } | null {
  const size = Math.min(options.fillet, options.rim, options.height - options.rimHeight);
  if (!(size > 0)) return null;
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  try {
    const silhouette = regionOf(runtime, silhouetteSketchProfile(profiles.wall), keep);
    if (!silhouette) return null;
    const outerWall = keep(keep(silhouette.offset(options.wall, "Round", 2, 48)).subtract(silhouette));
    const holes = regionOf(runtime, profiles.inner, keep);
    const innerWalls = holes ? keep(holes.subtract(keep(holes.offset(-options.wall, "Round", 2, 48)))) : null;
    const walls = innerWalls ? keep(outerWall.add(innerWalls)) : outerWall;
    const bars = unitedRegionOf(runtime, profiles.bridges, keep);
    const support = profiles.plate ? silhouette : bars ? keep(bars.intersect(silhouette)) : null;
    const supportHeight = profiles.plate ? options.plate : options.bridgeHeight;
    // On the bridges or the plate a fillet ends where its wall ends: these stand higher than the rim, and the inner walls
    // may be lower by the imprint, so a fillet as high as the one on the rim rose above the cutting edge or the pressing
    // wall. Each is never larger than the one on the rim, so a cutter with room for it is built as before.
    const outerRoom = Math.min(size, options.height - supportHeight);
    const innerRoom = Math.min(size, options.height - options.imprint - supportHeight);
    const terraces: Array<{ ring: typeof walls; bottom: number; rise: number; hasBelow: boolean }> = [];
    // Each step is set in by one step more, so the steps stay under the 45° slope.
    const layers = (base: typeof walls, clip: typeof walls, bottom: number, tall: number) => {
      if (!(tall > 1e-6)) return;
      const steps = Math.max(2, Math.min(20, Math.round(tall / FILLET_STEP)));
      const rise = tall / steps;
      let hasBelow = false;
      for (let step = 0; step < steps; step += 1) {
        const reach = tall * (1 - (step + 1) / steps);
        if (reach <= 1e-6) break;
        const ring = keep(keep(keep(base.offset(reach, "Round", 2, 48)).subtract(base)).intersect(clip));
        if (ring.area() <= 1e-9) continue;
        terraces.push({ ring, bottom: bottom + rise * step, rise, hasBelow });
        hasBelow = true;
      }
    };
    // Outside the outer wall, on the rim.
    const outside = keep(keep(silhouette.offset(options.wall + options.rim, "Round", 2, 48)).subtract(silhouette));
    layers(outerWall, outside, options.rimHeight, size);
    // Inside, on the bridges or the plate, along every wall they hold: all walls at once where one size fits both, else
    // the outer wall's higher fillet beside the inner walls, not over their lower top.
    if (support && (innerWalls || profiles.plate)) {
      if (!innerWalls || Math.abs(outerRoom - innerRoom) <= 1e-9) {
        layers(walls, support, supportHeight, outerRoom);
      } else {
        layers(outerWall, keep(support.subtract(innerWalls)), supportHeight, outerRoom);
        layers(innerWalls, support, supportHeight, innerRoom);
      }
    }
    if (!terraces.length) return null;
    const extract = (solid: ReturnType<ManifoldToplevel["Manifold"]["union"]>) => {
      const mesh = solid.getMesh();
      const count = mesh.vertProperties.length / mesh.numProp;
      const positions = new Float32Array(count * 3);
      // The section lies in x and the sketch's z, the extrusion runs along z: y up is (x, extrusion, sketch z).
      for (let vertex = 0; vertex < count; vertex += 1) {
        positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp];
        positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 2];
        positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 1];
      }
      // Swapping two axes mirrors the mesh, so each triangle turns the other way round to keep facing out.
      const indices = new Uint32Array(mesh.triVerts.length);
      for (let index = 0; index < mesh.triVerts.length; index += 3) {
        indices[index] = mesh.triVerts[index];
        indices[index + 1] = mesh.triVerts[index + 2];
        indices[index + 2] = mesh.triVerts[index + 1];
      }
      return { ok: solid.status() === "NoError", positions, indices };
    };
    const build = (withOverlap: boolean) => {
      const pieces = terraces.map(({ ring, bottom, rise, hasBelow }) => {
        const overlap = withOverlap && hasBelow ? rise * 0.5 : 0;
        return keep(keep(ring.extrude(rise + overlap)).translate([0, 0, bottom - overlap]));
      });
      const solid = keep(runtime.Manifold.union(pieces));
      return { solid, ...extract(solid) };
    };
    const plain = build(false);
    if (!plain.indices.length && plain.ok) return null;
    if (plain.ok && !filletMeshHasEdgeFault(plain.positions, plain.indices)) {
      return { positions: plain.positions, indices: plain.indices };
    }
    // Coplanar step faces left pinched non-manifold seams: re-extrude upper terraces overlapping into the one below.
    const overlapped = build(true);
    if (overlapped.ok && overlapped.indices.length && !filletMeshHasEdgeFault(overlapped.positions, overlapped.indices)) {
      return { positions: overlapped.positions, indices: overlapped.indices };
    }
    // Overlapping coplanar vertical walls can still leave zero-area collinear bridge slivers at a sharp corner: collapse them.
    if (overlapped.ok && overlapped.indices.length) {
      const simplified = extract(keep(overlapped.solid.simplify(1e-5)));
      if (simplified.ok && simplified.indices.length && !filletMeshHasEdgeFault(simplified.positions, simplified.indices)) {
        return { positions: simplified.positions, indices: simplified.indices };
      }
    }
    return overlapped.indices.length ? { positions: overlapped.positions, indices: overlapped.indices } : null;
  } finally {
    new Set(made).forEach((item) => item.delete());
  }
}

/** Closer than this, in mm, two points of a cut outline are one: a smooth surface cut by the plane has no use for more. */
const MIN_POINT_GAP = 0.05;
/** An outline of more points than this is refused: the kernel could not build a wall along it in time. */
export const MAX_COOKIE_CUTTER_POINTS = 6000;

type OutlineLoop = { points: ReadonlyArray<{ u: number; v: number }>; closed: boolean };

/**
 * What several bodies stand on together (#982): each body's closed outlines - holes inside it by the even-odd rule, whichever
 * way they run - united with the others', so two shapes that overlap give one outline round both, not two walls crossing
 * in the middle. Open lines and specks are left out. The outlines come back closed, in the same u/v.
 */
export function unitedFootprint(runtime: ManifoldToplevel, bodies: ReadonlyArray<readonly OutlineLoop[]>): OutlineLoop[] {
  const made: Array<{ delete(): void }> = [];
  try {
    const sections = bodies
      .map((loops) => loops.filter((loop) => loop.closed && loop.points.length >= 3).map((loop) => loop.points.map((point) => [point.u, point.v] as [number, number])))
      .filter((polygons) => polygons.length)
      .map((polygons) => {
        const section = new runtime.CrossSection(polygons, "EvenOdd");
        made.push(section);
        return section;
      });
    if (!sections.length) return [];
    const united = runtime.CrossSection.union(sections);
    made.push(united);
    return united.toPolygons().map((polygon) => ({ points: polygon.map(([u, v]) => ({ u, v })), closed: true }));
  } finally {
    // Whatever was made is freed here, also when a later section or the union fails.
    new Set(made).forEach((item) => item.delete());
  }
}

/**
 * What a body stands on - the closed outlines the workplane cuts through it, seen from above (u across, v towards the front, as
 * in sketch mode) - as a sketch round the middle of its box, and that middle in the world. Null when nothing closed is left.
 * Throws when the outline has too many points.
 */
export function outlineFromLoops(loops: readonly OutlineLoop[]): { profile: SketchProfile; x: number; z: number } | null {
  const rings = loops
    .filter((loop) => loop.closed)
    .map((loop) => {
      const kept: Array<{ u: number; v: number }> = [];
      for (const point of loop.points) {
        const last = kept[kept.length - 1];
        if (!last || Math.hypot(point.u - last.u, point.v - last.v) >= MIN_POINT_GAP) kept.push(point);
      }
      return kept;
    })
    // The closing edge: the last point may lie on the first.
    .map((ring) => (ring.length > 1 && Math.hypot(ring[0].u - ring[ring.length - 1].u, ring[0].v - ring[ring.length - 1].v) < MIN_POINT_GAP ? ring.slice(0, -1) : ring))
    .filter((ring) => ring.length >= 3);
  if (!rings.length) return null;
  const total = rings.reduce((sum, ring) => sum + ring.length, 0);
  if (total > MAX_COOKIE_CUTTER_POINTS) throw new Error("cookie-cutter-outline-too-complex");
  const all = rings.flat();
  const us = all.map((point) => point.u);
  const vs = all.map((point) => point.v);
  const x = (Math.min(...us) + Math.max(...us)) / 2;
  const z = (Math.min(...vs) + Math.max(...vs)) / 2;
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  const profile: SketchProfile = { points: [], segments: [] };
  rings.forEach((ring, ringIndex) => {
    const ids = ring.map((point, index) => {
      const id = `p${ringIndex}-${index}`;
      profile.points.push({ id, x: round(point.u - x), z: round(point.v - z), mode: "corner" });
      return id;
    });
    ids.forEach((id, index) => profile.segments.push({ id: `s${ringIndex}-${index}`, startId: id, endId: ids[(index + 1) % ids.length], kind: "line" }));
  });
  return { profile, x, z };
}

/** A closed outline of lines and Bézier curves seen from above (x across, z towards the front), as a text's glyphs give it. */
export type CurveLoop = {
  x: number;
  z: number;
  segments: ReadonlyArray<{ kind: "line" | "bezier"; x: number; z: number; controls?: ReadonlyArray<{ x: number; z: number }> }>;
};

/** How many straight pieces a curve is cut into to tell whether outlines overlap; the cutter itself keeps the curves. */
const CURVE_SAMPLES = 8;

/** A curve outline as points, its curves cut into short straight pieces, for the overlap test. */
export function sampledCurveLoop(loop: CurveLoop): OutlineLoop {
  const points: Array<{ u: number; v: number }> = [{ u: loop.x, v: loop.z }];
  let from = { x: loop.x, z: loop.z };
  for (const segment of loop.segments) {
    const controls = segment.controls ?? [];
    if (segment.kind === "bezier" && controls.length) {
      const [c1, c2] = cubicControls(from, controls, segment);
      for (let step = 1; step <= CURVE_SAMPLES; step += 1) {
        const t = step / CURVE_SAMPLES;
        const s = 1 - t;
        points.push({
          u: s * s * s * from.x + 3 * s * s * t * c1.x + 3 * s * t * t * c2.x + t * t * t * segment.x,
          v: s * s * s * from.z + 3 * s * s * t * c1.z + 3 * s * t * t * c2.z + t * t * t * segment.z,
        });
      }
    } else {
      points.push({ u: segment.x, v: segment.z });
    }
    from = { x: segment.x, z: segment.z };
  }
  // The last piece ends on the start point; the polygon does not repeat it.
  points.pop();
  return { points, closed: true };
}

/** The two control points of a cubic curve: a quadratic one's single control raised to the cubic that draws the same curve. */
function cubicControls(from: { x: number; z: number }, controls: ReadonlyArray<{ x: number; z: number }>, to: { x: number; z: number }) {
  if (controls.length >= 2) return [controls[0], controls[1]] as const;
  const [control] = controls;
  return [
    { x: from.x + ((control.x - from.x) * 2) / 3, z: from.z + ((control.z - from.z) * 2) / 3 },
    { x: to.x + ((control.x - to.x) * 2) / 3, z: to.z + ((control.z - to.z) * 2) / 3 },
  ] as const;
}

/**
 * Curve outlines as one sketch round the middle of their box, and that middle (#982): the curves stay Bézier curves, as a
 * text's letters are drawn, so the cutter's wall follows them exactly and can take its cutting edge - a text's outline cut
 * from its triangles is hundreds of short pieces the kernel cannot chamfer. Null when nothing closed is left.
 */
export function outlineFromCurves(loops: readonly CurveLoop[]): { profile: SketchProfile; x: number; z: number } | null {
  const usable = loops.filter((loop) => loop.segments.length >= 2);
  if (!usable.length) return null;
  // Box by loops, not Math.min(...)/Math.max(...) spreads, which throw from some 125,000 points in V8 (long, detailed texts).
  let minU = Infinity;
  let maxU = -Infinity;
  let minV = Infinity;
  let maxV = -Infinity;
  for (const loop of usable) {
    for (const point of sampledCurveLoop(loop).points) {
      if (point.u < minU) minU = point.u;
      if (point.u > maxU) maxU = point.u;
      if (point.v < minV) minV = point.v;
      if (point.v > maxV) maxV = point.v;
    }
  }
  const x = (minU + maxU) / 2;
  const z = (minV + maxV) / 2;
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  const at =(place: { x: number; z: number }) => ({ x: round(place.x - x), z: round(place.z - z) });
  const profile: SketchProfile = { points: [], segments: [] };
  usable.forEach((loop, loopIndex) => {
    const ids: string[] = [];
    const points: SketchProfile["points"] = [{ id: `g${loopIndex}-0`, ...at(loop), mode: "corner" }];
    ids.push(points[0].id);
    let from = { x: loop.x, z: loop.z };
    loop.segments.forEach((segment, index) => {
      const last = index === loop.segments.length - 1;
      const startPoint = points[points.length - 1];
      const endPoint = last ? points[0] : { id: `g${loopIndex}-${index + 1}`, ...at(segment), mode: "corner" as const };
      if (!last) {
        points.push(endPoint);
        ids.push(endPoint.id);
      }
      const controls = segment.controls ?? [];
      const curved = segment.kind === "bezier" && controls.length > 0;
      if (curved) {
        const [c1, c2] = cubicControls(from, controls, segment);
        startPoint.handleOut = at(c1);
        endPoint.handleIn = at(c2);
      }
      profile.segments.push({ id: `gs${loopIndex}-${index}`, startId: startPoint.id, endId: endPoint.id, kind: curved ? "bezier" : "line" });
      from = { x: segment.x, z: segment.z };
    });
    for (const point of points) profile.points.push(point);
  });
  return { profile, x, z };
}

/** Peg widths tried for the separate stamp's handle (#3340), from full child-friendly size down to the smallest printable peg, in mm. */
export const STAMP_PEG_SIZES = [8, 6, 5, 4] as const;
/** Minimum plate material around the blind pocket on every side, in mm. */
export const STAMP_POCKET_MARGIN = 1.5;
/** Minimum solid plate thickness left above the blind pocket so it never shows through in the dough, in mm. */
export const STAMP_MIN_PLATE_ABOVE_POCKET = 1.0;
/** Minimum pocket depth that holds a peg, in mm. */
export const STAMP_MIN_POCKET_DEPTH = 1.0;
/** Maximum blind pocket depth even on very thick plates, in mm. */
export const STAMP_MAX_POCKET_DEPTH = 5.0;
/** Pieces smaller in area than this (mm²) or narrower than twice STAMP_MIN_PLATE_HALF_WIDTH are crumbs too small to print. */
export const STAMP_MIN_PLATE_AREA = 9;
export const STAMP_MIN_PLATE_HALF_WIDTH = 0.6;
/** Remaining silhouette piece area (mm²) after growing kept plates back by clearance + tolerance that counts as a dropped part. */
export const STAMP_DROPPED_PIECE_AREA = 2;
const STAMP_RECOVER_TOLERANCE = 0.15;
/** Gap between cutter, stamp plate and handle laid out side by side on the print bed, in mm. */
export const STAMP_LAYOUT_GAP = 8;

/**
 * When laying a single sketch body flat for separate-stamp mode (#3340): returns the remaining yaw about the vertical
 * axis (degrees), whether the body was tilted, and the floor elevation to place the parts on (0 when tilted, else the
 * source body's base height).
 */
export function stampFlatTransform(shape: { rotation: number; rotationX?: number; rotationZ?: number; elevation?: number }): { yaw: number; tilted: boolean; floor: number } {
  const q = quaternionForShape(shape);
  const up = new THREE.Vector3(0, 1, 0).applyQuaternion(q);
  const tilted = up.y < 1 - 1e-5;
  const qFlat = up.y < -1 + 1e-6
    ? new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), Math.PI)
    : new THREE.Quaternion().setFromUnitVectors(up, new THREE.Vector3(0, 1, 0));
  const laidFlat = qFlat.multiply(q);
  const xAxis = new THREE.Vector3(1, 0, 0).applyQuaternion(laidFlat);
  const rawYaw = THREE.MathUtils.radToDeg(Math.atan2(-xAxis.z, xAxis.x));
  const yaw = Math.round(rawYaw * 100) / 100;
  return {
    yaw: Object.is(yaw, -0) ? 0 : yaw,
    tilted,
    floor: tilted ? 0 : (shape.elevation ?? 0),
  };
}

/** Target minX positions for laying out cutter, stamp and handle side by side, centred on `centerX`. */
export function stampRowOffsets(widths: readonly number[], centerX: number, gap = STAMP_LAYOUT_GAP): number[] {
  if (!widths.length) return [];
  const totalWidth = widths.reduce((sum, w) => sum + w, 0) + gap * (widths.length - 1);
  let cursor = centerX - totalWidth / 2;
  return widths.map((w) => {
    const minX = cursor;
    cursor += w + gap;
    return minX;
  });
}

/** Minimum neck height so the knob's flared slope stays above the cutter when the plate is pushed down to the table. */
export function stampHandleNeckHeight(cutterHeight: number, stampThickness: number): number {
  return Math.min(40, Math.max(4, Math.round((cutterHeight - stampThickness) * 10) / 10));
}

/**
 * How much of the keyed corner is cut off. A peg with play shifts sideways in its pocket, and turned round it goes in once
 * the play reaches the cut / (2 + √2), so a loose fit takes a larger cut.
 */
function stampPegChamfer(pegSize: number, fit: number): number {
  return Math.max(Math.round(pegSize * 0.3 * 100) / 100, 3.42 * fit + 0.2);
}

/**
 * The keyed peg's cross-section: a square of `pegSize` mm centred on (0, 0) with one corner cut off at 45°, so the handle
 * fits into the plate's pocket, `fit` mm wider on every side, only one way round (#3340).
 */
export function stampPegPolygon(pegSize: number, fit: number): Array<[number, number]> {
  const h = pegSize / 2;
  const chamfer = stampPegChamfer(pegSize, fit);
  return [
    [-h, -h],
    [h, -h],
    [h, h - chamfer],
    [h - chamfer, h],
    [-h, h],
  ];
}

/**
 * The blind pocket's cross-section: the exact parallel outward offset of `stampPegPolygon` by `fit` mm on every side,
 * including the 45° chamfered corner.
 */
export function stampPocketPolygon(pegSize: number, fit: number): Array<[number, number]> {
  const h = pegSize / 2;
  const chamfer = stampPegChamfer(pegSize, fit);
  const H = h + fit;
  const K = h - chamfer + fit * (Math.SQRT2 - 1);
  return [
    [-H, -H],
    [H, -H],
    [H, K],
    [K, H],
    [-H, H],
  ];
}

/**
 * Dimensions of the separate stamp's handle (#3340): printed standing on its wide base with no supports (every slope
 * steeper than 45°) and the peg on top of its narrow neck. The neck is tall enough (`minNeckHeight`, 4..40 mm) that
 * the knob's flared slope stays above the cutter when the plate is pushed down to the table.
 */
export function stampHandleMetrics(pegSize: number, pegHeight: number, minNeckHeight = 4) {
  const baseRadius = Math.round((7 + pegSize * 0.75) * 10) / 10;
  const neckRadius = Math.round((pegSize * 0.72 + 1.0) * 10) / 10;
  const baseHeight = 10;
  // Rise strictly greater than radial run keeps every slope steeper than 45° from horizontal.
  const taperRise = Math.max(4, Math.ceil((baseRadius - neckRadius) * 1.15 * 10) / 10);
  const neckHeight = Math.min(40, Math.max(4, Math.round(minNeckHeight * 10) / 10));
  const knobHeight = Math.round((baseHeight + taperRise + neckHeight) * 10) / 10;
  const totalHeight = Math.round((knobHeight + pegHeight) * 10) / 10;
  return { baseRadius, neckRadius, baseHeight, taperRise, neckHeight, knobHeight, pegSize, pegHeight, totalHeight };
}

function polygonsToSketchProfile(polygons: ReadonlyArray<ReadonlyArray<[number, number]>>, prefix: string): SketchProfile | null {
  const round = (value: number) => Math.round(value * 1e5) / 1e5;
  const profile: SketchProfile = { points: [], segments: [] };
  let ringIndex = 0;
  for (const poly of polygons) {
    const cleaned: Array<[number, number]> = [];
    for (const pt of poly) {
      const last = cleaned[cleaned.length - 1];
      if (!last || Math.hypot(pt[0] - last[0], pt[1] - last[1]) >= 0.02) cleaned.push(pt);
    }
    if (cleaned.length > 1 && Math.hypot(cleaned[0][0] - cleaned[cleaned.length - 1][0], cleaned[0][1] - cleaned[cleaned.length - 1][1]) < 0.02) {
      cleaned.pop();
    }
    if (cleaned.length < 3) continue;
    const ids = cleaned.map(([x, z], index) => {
      const id = `${prefix}${ringIndex}-${index}`;
      profile.points.push({ id, x: round(x), z: round(z), mode: "corner" });
      return id;
    });
    ids.forEach((id, index) => {
      profile.segments.push({ id: `${prefix}s${ringIndex}-${index}`, startId: id, endId: ids[(index + 1) % ids.length], kind: "line" });
    });
    ringIndex += 1;
  }
  return profile.segments.length ? profile : null;
}

/** Exact sketch profiles for the handle: a revolved knob (left of the revolve axis, z <= 0) and an extruded peg. */
export function stampHandleProfiles(pegSize: number, pegHeight: number, minNeckHeight: number, fit: number): {
  knob: SketchProfile;
  peg: SketchProfile;
  metrics: ReturnType<typeof stampHandleMetrics>;
} {
  const metrics = stampHandleMetrics(pegSize, pegHeight, minNeckHeight);
  const { baseRadius, neckRadius, baseHeight, taperRise, knobHeight } = metrics;
  const knobCoords: Array<[number, number]> = [
    [0, 0],
    [-baseRadius, 0],
    [-baseRadius, -baseHeight],
    [-neckRadius, -(baseHeight + taperRise)],
    [-neckRadius, -knobHeight],
    [0, -knobHeight],
  ];
  const knob = polygonsToSketchProfile([knobCoords], "hk")!;
  const peg = polygonsToSketchProfile([stampPegPolygon(pegSize, fit)], "hp")!;
  return { knob, peg, metrics };
}

function sectionCentroid(polygons: ReadonlyArray<ReadonlyArray<[number, number]>>): { x: number; z: number; area: number } {
  let signedArea2 = 0;
  let cx6 = 0;
  let cz6 = 0;
  for (const poly of polygons) {
    if (poly.length < 3) continue;
    for (let i = 0, prev = poly.length - 1; i < poly.length; prev = i, i += 1) {
      const [x0, z0] = poly[prev];
      const [x1, z1] = poly[i];
      const cross = x0 * z1 - x1 * z0;
      signedArea2 += cross;
      cx6 += (x0 + x1) * cross;
      cz6 += (z0 + z1) * cross;
    }
  }
  const area = Math.abs(signedArea2) / 2;
  if (Math.abs(signedArea2) < 1e-9) {
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (const poly of polygons) {
      for (const [x, z] of poly) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }
    }
    return Number.isFinite(minX) ? { x: (minX + maxX) / 2, z: (minZ + maxZ) / 2, area: 0 } : { x: 0, z: 0, area: 0 };
  }
  return { x: cx6 / (3 * signedArea2), z: cz6 / (3 * signedArea2), area };
}

function pointInsidePolygons(polygons: ReadonlyArray<ReadonlyArray<[number, number]>>, px: number, pz: number): boolean {
  let inside = false;
  for (const poly of polygons) {
    for (let i = 0, prev = poly.length - 1; i < poly.length; prev = i, i += 1) {
      const [ax, az] = poly[i];
      const [bx, bz] = poly[prev];
      if ((az > pz) !== (bz > pz) && px < ((bx - ax) * (pz - az)) / (bz - az) + ax) inside = !inside;
    }
  }
  return inside;
}

export type StampPocketPlan = {
  profile: SketchProfile;
  pegSize: number;
  pocketDepth: number;
  pegHeight: number;
  neckHeight: number;
  x: number;
  z: number;
};

export type StampPlatePlan = {
  plateProfile: SketchProfile;
  patternProfile: SketchProfile | null;
  pocket: StampPocketPlan | null;
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  area: number;
};

export type CookieCutterStampPlan = {
  plates: StampPlatePlan[];
  crumbsDropped: boolean;
  hasPattern: boolean;
  /** No plate has a pocket for the handle, though one was asked for. */
  handleOmitted: boolean;
  /** Some plates have one, others were too small. */
  handlePartlyOmitted: boolean;
  handleShrunk: boolean;
};

function findStampPocket(
  runtime: ManifoldToplevel,
  plate: InstanceType<ManifoldToplevel["CrossSection"]>,
  fit: number,
  pocketDepth: number,
  neckHeight: number,
  keep: <T extends { delete(): void }>(item: T) => T,
): StampPocketPlan | null {
  const safeZone = keep(plate.offset(-STAMP_POCKET_MARGIN, "Round", 2, 32));
  if (safeZone.isEmpty()) return null;
  const centroid = sectionCentroid(plate.toPolygons());
  const safePolys = safeZone.toPolygons();
  const safeBounds = safeZone.bounds();
  const pegHeight = Math.round(Math.max(0.6, pocketDepth - 0.2) * 1000) / 1000;

  for (const pegSize of STAMP_PEG_SIZES) {
    const { neckRadius } = stampHandleMetrics(pegSize, pegHeight, neckHeight);
    // The round handle neck goes down into the cutter with the plate, so it must stay wholly inside the plate too.
    const neckSafe = keep(plate.offset(-neckRadius, "Round", 2, 32));
    if (neckSafe.isEmpty()) continue;

    const poly = stampPocketPolygon(pegSize, fit);
    const pocketBase = keep(new runtime.CrossSection([poly], "NonZero"));
    const neckCircle: Array<[number, number]> = Array.from({ length: 48 }, (_, i) => {
      const a = (i / 48) * Math.PI * 2;
      return [Math.cos(a) * neckRadius, Math.sin(a) * neckRadius];
    });
    const neckBase = keep(new runtime.CrossSection([neckCircle], "NonZero"));
    const fitsAt = (px: number, pz: number) => {
      const shiftedPocket = pocketBase.translate([px, pz]);
      const pocketOutside = shiftedPocket.subtract(safeZone);
      const pocketOk = pocketOutside.area() <= 1e-5;
      pocketOutside.delete();
      shiftedPocket.delete();
      if (!pocketOk) return false;
      const shiftedNeck = neckBase.translate([px, pz]);
      const neckOutside = shiftedNeck.subtract(plate);
      const neckOk = neckOutside.area() <= 1e-5;
      neckOutside.delete();
      shiftedNeck.delete();
      return neckOk;
    };

    const makePlan = (px: number, pz: number): StampPocketPlan => {
      const shiftedPoly: Array<[number, number]> = poly.map(([x, z]) => [x + px, z + pz]);
      return {
        profile: polygonsToSketchProfile([shiftedPoly], "pk")!,
        pegSize,
        pocketDepth,
        pegHeight,
        neckHeight,
        x: Math.round(px * 1e5) / 1e5,
        z: Math.round(pz * 1e5) / 1e5,
      };
    };

    if (fitsAt(centroid.x, centroid.z)) return makePlan(centroid.x, centroid.z);

    const half = pegSize / 2 + fit;
    const core = keep(safeZone.offset(-half, "Round", 2, 16));
    const combinedCore = keep(core.isEmpty() ? safeZone.intersect(neckSafe) : core.intersect(neckSafe));
    const searchRegion = combinedCore.isEmpty() ? neckSafe : combinedCore;
    const searchPolys = searchRegion.isEmpty() ? safePolys : searchRegion.toPolygons();
    const searchBounds = searchRegion.isEmpty() ? safeBounds : searchRegion.bounds();
    const candidates: Array<{ x: number; z: number; d2: number }> = [];
    const addCandidate = (x: number, z: number) => {
      const dx = x - centroid.x;
      const dz = z - centroid.z;
      candidates.push({ x, z, d2: dx * dx + dz * dz });
    };
    for (const ring of searchPolys) {
      for (let i = 0; i < ring.length; i += 1) {
        const [x0, z0] = ring[i];
        const [x1, z1] = ring[(i + 1) % ring.length];
        addCandidate(x0, z0);
        addCandidate((x0 + x1) / 2, (z0 + z1) / 2);
      }
    }
    const steps = 20;
    const spanX = searchBounds.max[0] - searchBounds.min[0];
    const spanZ = searchBounds.max[1] - searchBounds.min[1];
    for (let ix = 0; ix <= steps; ix += 1) {
      const x = searchBounds.min[0] + (spanX * ix) / steps;
      for (let iz = 0; iz <= steps; iz += 1) {
        const z = searchBounds.min[1] + (spanZ * iz) / steps;
        if (pointInsidePolygons(searchPolys, x, z)) addCandidate(x, z);
      }
    }
    candidates.sort((a, b) => a.d2 - b.d2);
    let best: { x: number; z: number } | null = null;
    for (const cand of candidates) {
      if (fitsAt(cand.x, cand.z)) {
        best = { x: cand.x, z: cand.z };
        break;
      }
    }
    if (!best) continue;

    // Pull closer to the area centroid along the direct line, then refine locally.
    let lo = 0;
    let hi = 1;
    for (let iter = 0; iter < 6; iter += 1) {
      const mid = (lo + hi) / 2;
      const tx = centroid.x + (best.x - centroid.x) * mid;
      const tz = centroid.z + (best.z - centroid.z) * mid;
      if (fitsAt(tx, tz)) hi = mid;
      else lo = mid;
    }
    let bestX = centroid.x + (best.x - centroid.x) * hi;
    let bestZ = centroid.z + (best.z - centroid.z) * hi;
    for (const step of [1.0, 0.4, 0.15]) {
      let bestD2 = (bestX - centroid.x) ** 2 + (bestZ - centroid.z) ** 2;
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) {
        const tx = bestX + dx * step;
        const tz = bestZ + dz * step;
        const d2 = (tx - centroid.x) ** 2 + (tz - centroid.z) ** 2;
        if (d2 < bestD2 && fitsAt(tx, tz)) {
          bestX = tx;
          bestZ = tz;
          bestD2 = d2;
        }
      }
    }
    return makePlan(bestX, bestZ);
  }
  return null;
}

/**
 * Plans the separate stamp plate(s), raised pattern and blind peg pocket from the cutter's source outline (#3340).
 * Every plate is shrunk by `stampClearance`, crumbs too small to print are dropped without failing, and the pattern is
 * clipped strictly inside its plate.
 */
export function cookieCutterStampPlan(runtime: ManifoldToplevel, source: SketchProfile, options: CookieCutterOptions): CookieCutterStampPlan {
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  try {
    const outline = outlineOf(source, options.mirror);
    const silhouette = regionOf(runtime, silhouetteSketchProfile(outline), keep);
    if (!silhouette || silhouette.isEmpty()) {
      return { plates: [], crumbsDropped: false, hasPattern: false, handleOmitted: false, handlePartlyOmitted: false, handleShrunk: false };
    }
    const shrunk = options.stampClearance > 0 ? keep(silhouette.offset(-options.stampClearance, "Round", 2, 48)) : silhouette;
    const rawComponents = shrunk.isEmpty() ? [] : shrunk.decompose();
    rawComponents.forEach(keep);

    const keptComponents: Array<InstanceType<ManifoldToplevel["CrossSection"]>> = [];
    for (const comp of rawComponents) {
      if (comp.area() < STAMP_MIN_PLATE_AREA) continue;
      const core = keep(comp.offset(-STAMP_MIN_PLATE_HALF_WIDTH, "Round", 2, 16));
      if (core.isEmpty()) continue;
      keptComponents.push(comp);
    }

    const keptUnion = keptComponents.length === 0
      ? null
      : keptComponents.length === 1
        ? keptComponents[0]
        : keep(runtime.CrossSection.union(keptComponents));

    // Compare areas rather than island counts: grow kept plates back by clearance + tolerance and check if any
    // remaining silhouette piece exceeds STAMP_DROPPED_PIECE_AREA (2 mm²), so thin tails and vanished islands are
    // caught while sharp star or heart tips do not false-trigger.
    let crumbsDropped = false;
    if (!keptUnion) {
      crumbsDropped = silhouette.area() > STAMP_DROPPED_PIECE_AREA;
    } else {
      const growBy = options.stampClearance + STAMP_RECOVER_TOLERANCE;
      const grown = growBy > 0 ? keep(keptUnion.offset(growBy, "Round", 2, 48)) : keptUnion;
      const leftover = keep(silhouette.subtract(grown));
      if (!leftover.isEmpty()) {
        const pieces = leftover.decompose();
        pieces.forEach(keep);
        if (pieces.some((piece) => piece.area() > STAMP_DROPPED_PIECE_AREA)) {
          crumbsDropped = true;
        }
      }
    }

    let rawPattern: InstanceType<ManifoldToplevel["CrossSection"]> | null = null;
    if (!source.silhouette && options.stampRelief > 0) {
      const holesOutline = innerOutline(outline);
      const holesRegion = regionOf(runtime, holesOutline, keep);
      if (holesRegion && !holesRegion.isEmpty()) {
        rawPattern = options.stampPattern === "filled"
          ? holesRegion
          : keep(holesRegion.subtract(keep(holesRegion.offset(-options.wall, "Round", 2, 48))));
      }
    }

    // Also report if any pattern part fell away completely after clipping to the kept plates.
    if (!crumbsDropped && rawPattern && !rawPattern.isEmpty()) {
      const patternParts = rawPattern.decompose();
      patternParts.forEach(keep);
      for (const part of patternParts) {
        if (part.area() <= 1e-4) continue;
        const surviving = keptUnion ? keep(part.intersect(keptUnion)) : null;
        if (!surviving || surviving.isEmpty() || surviving.area() <= 1e-4) {
          crumbsDropped = true;
          break;
        }
      }
    }

    const pocketDepth = Math.min(options.stampThickness - STAMP_MIN_PLATE_ABOVE_POCKET, STAMP_MAX_POCKET_DEPTH);
    const neckHeight = stampHandleNeckHeight(options.height, options.stampThickness);
    const canPocket = options.stampHandle && pocketDepth >= STAMP_MIN_POCKET_DEPTH;

    const plates: StampPlatePlan[] = [];
    let hasPattern = false;
    let handleShrunk = false;

    for (const comp of keptComponents) {
      const simplified = keep(comp.simplify(0.005));
      const platePolys = simplified.isEmpty() ? comp.toPolygons() : simplified.toPolygons();
      const plateProfile = polygonsToSketchProfile(platePolys, "sp");
      if (!plateProfile) continue;
      let patternProfile: SketchProfile | null = null;
      if (rawPattern) {
        const clipped = keep(rawPattern.intersect(comp));
        if (!clipped.isEmpty() && clipped.area() > 1e-4) {
          const simplifiedPat = keep(clipped.simplify(0.005));
          const patPolys = simplifiedPat.isEmpty() ? clipped.toPolygons() : simplifiedPat.toPolygons();
          patternProfile = polygonsToSketchProfile(patPolys, "pt");
          if (patternProfile) hasPattern = true;
        }
      }
      let pocket: StampPocketPlan | null = null;
      if (canPocket) {
        pocket = findStampPocket(runtime, comp, options.stampPocketFit, pocketDepth, neckHeight, keep);
        if (pocket && pocket.pegSize < STAMP_PEG_SIZES[0]) handleShrunk = true;
      }
      const b = comp.bounds();
      plates.push({
        plateProfile,
        patternProfile,
        pocket,
        bounds: { minX: b.min[0], maxX: b.max[0], minZ: b.min[1], maxZ: b.max[1] },
        area: comp.area(),
      });
    }

    const without = options.stampHandle ? plates.filter((plate) => !plate.pocket).length : 0;
    const handleOmitted = without > 0 && without === plates.length;
    return { plates, crumbsDropped, hasPattern, handleOmitted, handlePartlyOmitted: without > 0 && !handleOmitted, handleShrunk };
  } finally {
    new Set(made).forEach((item) => item.delete());
  }
}

/** What to say about the handles of a planned stamp: the editor's status text, and the same for an assistant. */
export function stampHandleNotes(plan: CookieCutterStampPlan): Array<{ status: MessageKey; mcp: string }> {
  const notes: Array<{ status: MessageKey; mcp: string }> = [];
  if (plan.handleOmitted) {
    notes.push({ status: "status.cookieCutterStampNoHandle", mcp: "The plate was too small or thin for the pocket in the back; built without pocket and handle." });
  } else if (plan.handlePartlyOmitted) {
    notes.push({ status: "status.cookieCutterStampSomeNoHandle", mcp: "Some parts of the stamp were too small for a handle; they have no pocket in the back." });
  }
  if (plan.handleShrunk) notes.push({ status: "status.cookieCutterStampSmallerPeg", mcp: "Used a smaller handle peg to fit inside the stamp plate." });
  return notes;
}

export type StampMeshResult = {
  positions: Float32Array;
  indices: Uint32Array;
  ok: boolean;
  volume: number;
};

/**
 * Builds the 3D Manifold meshes for the separate stamp plate(s) (plate + pattern - pocket) and handle(s), in Y-up
 * coordinates, together with exact volumes for each component.
 */
export function cookieCutterStampMeshes(runtime: ManifoldToplevel, source: SketchProfile, options: CookieCutterOptions): {
  plan: CookieCutterStampPlan;
  plates: Array<StampMeshResult & { plateVolume: number; patternVolume: number; pocketVolume: number }>;
  handles: Array<StampMeshResult & { pegSize: number; pegHeight: number }>;
} {
  const plan = cookieCutterStampPlan(runtime, source, options);
  const made: Array<{ delete(): void }> = [];
  const keep = <T extends { delete(): void }>(item: T) => {
    made.push(item);
    return item;
  };
  const extract = (solid: InstanceType<ManifoldToplevel["Manifold"]>): StampMeshResult => {
    const mesh = solid.getMesh();
    const count = mesh.vertProperties.length / mesh.numProp;
    const positions = new Float32Array(count * 3);
    for (let vertex = 0; vertex < count; vertex += 1) {
      positions[vertex * 3] = mesh.vertProperties[vertex * mesh.numProp];
      positions[vertex * 3 + 1] = mesh.vertProperties[vertex * mesh.numProp + 2];
      positions[vertex * 3 + 2] = mesh.vertProperties[vertex * mesh.numProp + 1];
    }
    const indices = new Uint32Array(mesh.triVerts.length);
    for (let index = 0; index < mesh.triVerts.length; index += 3) {
      indices[index] = mesh.triVerts[index];
      indices[index + 1] = mesh.triVerts[index + 2];
      indices[index + 2] = mesh.triVerts[index + 1];
    }
    return { positions, indices, ok: solid.status() === "NoError", volume: solid.volume() };
  };

  try {
    const plates: Array<StampMeshResult & { plateVolume: number; patternVolume: number; pocketVolume: number }> = [];
    const handles: Array<StampMeshResult & { pegSize: number; pegHeight: number }> = [];

    for (const platePlan of plan.plates) {
      const plateSec = regionOf(runtime, platePlan.plateProfile, keep)!;
      const plateSolid = keep(plateSec.extrude(options.stampThickness));
      const plateVolume = plateSolid.volume();
      let combined = plateSolid;
      let patternVolume = 0;
      if (platePlan.patternProfile && options.stampRelief > 0) {
        const patSec = regionOf(runtime, platePlan.patternProfile, keep)!;
        patternVolume = patSec.area() * options.stampRelief;
        const overlap = Math.min(0.05, options.stampThickness * 0.25);
        const patSolid = keep(keep(patSec.extrude(options.stampRelief + overlap)).translate([0, 0, options.stampThickness - overlap]));
        combined = keep(combined.add(patSolid));
      }
      let pocketVolume = 0;
      if (platePlan.pocket) {
        const pokSec = regionOf(runtime, platePlan.pocket.profile, keep)!;
        pocketVolume = pokSec.area() * platePlan.pocket.pocketDepth;
        const pokSolid = keep(keep(pokSec.extrude(platePlan.pocket.pocketDepth + 0.1)).translate([0, 0, -0.1]));
        combined = keep(combined.subtract(pokSolid));
      }
      plates.push({ ...extract(combined), plateVolume, patternVolume, pocketVolume });

      if (platePlan.pocket) {
        const { metrics } = stampHandleProfiles(platePlan.pocket.pegSize, platePlan.pocket.pegHeight, platePlan.pocket.neckHeight, options.stampPocketFit);
        const revolveSection = keep(new runtime.CrossSection([[
          [0, 0],
          [metrics.baseRadius, 0],
          [metrics.baseRadius, metrics.baseHeight],
          [metrics.neckRadius, metrics.baseHeight + metrics.taperRise],
          [metrics.neckRadius, metrics.knobHeight],
          [0, metrics.knobHeight],
        ]], "NonZero"));
        const knobSolid = keep(revolveSection.revolve(64, 360));
        const pegSec = keep(new runtime.CrossSection([stampPegPolygon(platePlan.pocket.pegSize, options.stampPocketFit)], "NonZero"));
        const pegSolid = keep(keep(pegSec.extrude(platePlan.pocket.pegHeight + 0.1)).translate([0, 0, metrics.knobHeight - 0.1]));
        const handleSolid = keep(knobSolid.add(pegSolid));
        handles.push({ ...extract(handleSolid), pegSize: platePlan.pocket.pegSize, pegHeight: platePlan.pocket.pegHeight });
      }
    }
    return { plan, plates, handles };
  } finally {
    new Set(made).forEach((item) => item.delete());
  }
}
