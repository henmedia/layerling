import type { ManifoldToplevel } from "manifold-3d";
import type { SketchProfile } from "@/types/layerling";
import { EdgeTable } from "@/lib/edgeTable";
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
};

type CookieCutterSize = Exclude<keyof CookieCutterOptions, "mirror" | "inner" | "innerEdge">;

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
  result.bridgeCount = Math.round(result.bridgeCount);
  // The rim and the bridges cannot be higher than the cutter itself: they would then be the cutter.
  result.rimHeight = Math.min(result.rimHeight, result.height);
  result.bridgeHeight = Math.min(result.bridgeHeight, result.height);
  // A plate thinner than this would not hold; it is no plate then, and the bridges hold the inner walls.
  if (result.plate < 0.4) result.plate = 0;
  result.plate = Math.min(result.plate, result.height);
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
  // outline above has lost that setting, hence the source is asked.
  const holes = options.inner && !source.silhouette ? innerOutline(outline) : null;
  return {
    wall: line(outline, options.wall, "outside", true, options.edge),
    rim: line(outline, options.wall + options.rim, "outside", true),
    inner: holes ? line(holes, options.wall, "inside", false, options.imprint > 0 && !options.innerEdge ? 0 : options.edge) : null,
    bridges: holes && !options.plate ? cookieCutterBridges(outline, options.wall, options.bridge, options.bridgeCount) : null,
    plate: options.plate ? { ...outline, points: outline.points.map((point) => ({ ...point })), segments: outline.segments.map((segment) => ({ ...segment })), silhouette: true } : null,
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
