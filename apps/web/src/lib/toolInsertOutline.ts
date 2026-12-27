import type { TraceNode, TracePoint } from "@/lib/pictureTrace";
import {
  boxOfRings,
  MAX_KEPT_POCKET_NODES,
  MAX_KEPT_POCKETS,
  MAX_TOOL_INSERT_SIZE,
  pocketContains,
  pocketRingPoints,
  type PocketOutline,
  type PocketRing,
  type ToolInsertLabel,
} from "@/lib/toolInsert";
import { pocketSpot } from "@/lib/toolInsertLabels";

/*
 * Pockets corrected by hand (Discussion #2427). One sensitivity does not fit every photo: what leaves the shadow beside a
 * handle out also loses the shiny jaws. So the outlines the picture gave can be changed point by point before the insert
 * is made: a point is dragged, a new one set on the line, one taken out. A corrected pocket is kept beside the one it was
 * found as, so it takes that pocket's place whenever the pockets are found again with other settings, and the found one
 * can be brought back.
 */

/** A pocket corrected by hand: the outline as it was found, and as it is now. */
export type PocketCorrection = { found: PocketRing; ring: PocketRing };

/** The place of an outline a pointer takes hold of: one of its points, or a spot on the line behind the point `index`, `share` of the way to the next. */
export type OutlineSpot = { ring: PocketRing; index: number; share: number | null; x: number; y: number };

/** The most corners the MCP tool takes for one outline. */
export const MAX_GIVEN_OUTLINE_POINTS = 500;
/** A corrected pocket smaller than this, in square millimetres, is a line folded onto itself and no pocket. */
const LEAST_POCKET_AREA = 1;
/** How close a line is walked to find the spot next to the pointer. */
const LINE_STEPS = 24;

const hundredth = (value: number) => Math.round(value * 100) / 100;
const between = (from: TracePoint, to: TracePoint, share: number): TracePoint => ({ x: from.x + (to.x - from.x) * share, y: from.y + (to.y - from.y) * share });
/** The two handles of the curve from a point to the next; null for a straight side. */
const curveOf = (from: TraceNode, to: TraceNode) => (from.handleOut && to.handleIn ? [from.handleOut, to.handleIn] as const : null);

/** A curve cut in two at `share` of its way (de Casteljau): together the halves run exactly as the whole did. */
function splitCurve(from: TracePoint, first: TracePoint, second: TracePoint, to: TracePoint, share: number) {
  const a = between(from, first, share);
  const middle = between(first, second, share);
  const b = between(second, to, share);
  const handleIn = between(a, middle, share);
  const handleOut = between(middle, b, share);
  return { first: a, handleIn, at: between(handleIn, handleOut, share), handleOut, second: b };
}

/** What of the outlines lies within `reach` mm of a spot: a point before the line, the nearest of either; null when nothing does. */
export function outlineSpotAt(rings: readonly PocketRing[], spot: TracePoint, reach: number): OutlineSpot | null {
  let best: OutlineSpot | null = null;
  let nearest = reach;
  rings.forEach((ring) => ring.nodes.forEach((node, index) => {
    const away = Math.hypot(node.x - spot.x, node.y - spot.y);
    if (away > nearest) return;
    nearest = away;
    best = { ring, index, share: null, x: node.x, y: node.y };
  }));
  if (best) return best;
  rings.forEach((ring) => ring.nodes.forEach((node, index) => {
    const next = ring.nodes[(index + 1) % ring.nodes.length];
    const curve = curveOf(node, next);
    const at = (share: number) => (curve ? splitCurve(node, curve[0], curve[1], next, share).at : between(node, next, share));
    const steps = curve ? LINE_STEPS : 1;
    let from = at(0);
    for (let step = 1; step <= steps; step += 1) {
      const to = at(step / steps);
      const length = (to.x - from.x) ** 2 + (to.y - from.y) ** 2;
      const along = length > 0 ? Math.min(1, Math.max(0, ((spot.x - from.x) * (to.x - from.x) + (spot.y - from.y) * (to.y - from.y)) / length)) : 0;
      const on = between(from, to, along);
      const away = Math.hypot(on.x - spot.x, on.y - spot.y);
      if (away <= nearest) {
        nearest = away;
        const share = (step - 1 + along) / steps;
        best = { ring, index, share, ...at(share) };
      }
      from = to;
    }
  }));
  return best;
}

/**
 * A curve's handle after one end of its side was moved: as far along the side as before, in shares of its length, and no
 * further beside it in mm. So a side pulled out to a tool's tip becomes nearly straight instead of a wide bulge.
 */
function handleOnMovedSide(handle: TracePoint, from: TracePoint, to: TracePoint, newFrom: TracePoint, newTo: TracePoint): TracePoint {
  const x = to.x - from.x;
  const y = to.y - from.y;
  const length = Math.hypot(x, y);
  const newX = newTo.x - newFrom.x;
  const newY = newTo.y - newFrom.y;
  const newLength = Math.hypot(newX, newY);
  if (length < 1e-6 || newLength < 1e-6) return { ...newFrom };
  const along = ((handle.x - from.x) * x + (handle.y - from.y) * y) / (length * length);
  const beside = (((handle.y - from.y) * x - (handle.x - from.x) * y) / length) * Math.min(1, newLength / length);
  return { x: newFrom.x + along * newX - (beside * newY) / newLength, y: newFrom.y + along * newY + (beside * newX) / newLength };
}

/** Whether a line runs through a point without a corner: its handles lie opposite each other, to about a degree. */
function runsSmoothly({ x, y, handleIn, handleOut }: TraceNode) {
  if (!handleIn || !handleOut) return false;
  const inward = { x: x - handleIn.x, y: y - handleIn.y };
  const outward = { x: handleOut.x - x, y: handleOut.y - y };
  const dot = inward.x * outward.x + inward.y * outward.y;
  return dot > 0 && Math.abs(inward.x * outward.y - inward.y * outward.x) < dot * 0.02;
}

/** An outline with one of its points moved to a spot, the curves on both sides going along. */
export function outlineWithPointAt(ring: PocketRing, index: number, spot: TracePoint): PocketRing {
  const count = ring.nodes.length;
  const nodes = ring.nodes.map((node) => ({ ...node }));
  const moved = nodes[index];
  moved.x = hundredth(spot.x);
  moved.y = hundredth(spot.y);
  const before = (index + count - 1) % count;
  const behind = (index + 1) % count;
  [[before, index], [index, behind]].forEach(([from, to]) => {
    const curve = curveOf(ring.nodes[from], ring.nodes[to]);
    if (!curve) return;
    nodes[from].handleOut = handleOnMovedSide(curve[0], ring.nodes[from], ring.nodes[to], nodes[from], nodes[to]);
    nodes[to].handleIn = handleOnMovedSide(curve[1], ring.nodes[from], ring.nodes[to], nodes[from], nodes[to]);
  });
  [before, index, behind].forEach((at) => { nodes[at].corner = ring.nodes[at].corner || !runsSmoothly(nodes[at]); });
  return { nodes };
}

/** An outline with one more point behind the point `index`, `share` of the way to the next; the line runs as before. The new point is number `index` + 1. */
export function outlineWithPointAdded(ring: PocketRing, index: number, share: number): PocketRing {
  const nodes = ring.nodes.map((node) => ({ ...node }));
  const from = nodes[index];
  const to = nodes[(index + 1) % nodes.length];
  const curve = curveOf(from, to);
  let added: TraceNode;
  if (curve) {
    const cut = splitCurve(from, curve[0], curve[1], to, share);
    from.handleOut = cut.first;
    to.handleIn = cut.second;
    added = { ...cut.at, corner: false, handleIn: cut.handleIn, handleOut: cut.handleOut };
  } else {
    added = { ...between(from, to, share), corner: true };
  }
  nodes.splice(index + 1, 0, added);
  return { nodes };
}

/**
 * An outline without one of its points, or null when it has no more than three. The two sides become one: a curve that
 * leaves and arrives as they did, as long as both were curves, and else a straight line.
 */
export function outlineWithoutPoint(ring: PocketRing, index: number): PocketRing | null {
  const count = ring.nodes.length;
  if (count <= 3) return null;
  const nodes = ring.nodes.map((node) => ({ ...node }));
  const gone = nodes[index];
  const from = nodes[(index + count - 1) % count];
  const to = nodes[(index + 1) % count];
  const before = Math.hypot(gone.x - from.x, gone.y - from.y);
  const behind = Math.hypot(to.x - gone.x, to.y - gone.y);
  const across = Math.hypot(to.x - from.x, to.y - from.y);
  if (curveOf(from, gone) && curveOf(gone, to) && before > 0 && behind > 0) {
    // Each handle grows with its side, but not so far that the curve bulges out where the point lay.
    const longer = (node: TracePoint, handle: TracePoint, by: number) => {
      const length = Math.hypot(handle.x - node.x, handle.y - node.y);
      return between(node, handle, length > 0 ? Math.min(by, (0.4 * across) / length) : 1);
    };
    from.handleOut = longer(from, from.handleOut!, (before + behind) / before);
    to.handleIn = longer(to, to.handleIn!, (before + behind) / behind);
  } else {
    delete from.handleOut;
    delete to.handleIn;
  }
  nodes.splice(index, 1);
  return { nodes };
}

/** The corrections with a pocket's outline, as it is shown now, changed to another one. */
export function withPocketCorrection(corrections: readonly PocketCorrection[], shown: PocketRing, ring: PocketRing): PocketCorrection[] {
  return corrections.some((entry) => entry.ring === shown)
    ? corrections.map((entry) => (entry.ring === shown ? { found: entry.found, ring } : entry))
    : [...corrections, { found: shown, ring }];
}

/**
 * The pockets with the corrected ones in the places of those they were found as. Found again with other settings, a
 * pocket is the same when either of the two has the other's middle in it; the parts a tool falls into at a lower
 * sensitivity are all replaced by its corrected outline. One that is found no more stays as it was corrected.
 */
/** The pocket as it was found: of a corrected one the outline it stands for. */
export function foundPocket(ring: PocketRing, corrections: readonly PocketCorrection[]) {
  return corrections.find((entry) => entry.ring === ring)?.found ?? ring;
}

/** The corrected pockets without those taken out (pocketsWithout), each judged by where it was found. */
export function correctedWithout(corrected: PocketOutline, corrections: readonly PocketCorrection[], spots: readonly TracePoint[]): PocketOutline {
  if (!spots.length) return corrected;
  const rings = corrected.rings.filter((ring) => !spots.some((spot) => pocketContains(foundPocket(ring, corrections), spot)));
  return rings.length === corrected.rings.length ? corrected : { rings, box: boxOfRings(rings) };
}

export function correctedOutline(outline: PocketOutline, corrections: readonly PocketCorrection[]): PocketOutline {
  if (!corrections.length) return outline;
  const spots = corrections.map(({ found }) => pocketSpot(found));
  const placed = new Set<PocketCorrection>();
  const rings = outline.rings.flatMap((ring) => {
    const own = corrections.filter((entry) => entry.found === ring);
    const spot = own.length ? null : pocketSpot(ring);
    const taken = spot ? corrections.filter((entry, index) => pocketContains(ring, spots[index]) || pocketContains(entry.found, spot)) : own;
    if (!taken.length) return [ring];
    const fresh = taken.filter((entry) => !placed.has(entry));
    fresh.forEach((entry) => placed.add(entry));
    return fresh.map((entry) => entry.ring);
  });
  corrections.forEach((entry) => { if (!placed.has(entry)) rings.push(entry.ring); });
  return { rings, box: boxOfRings(rings) };
}

/** Labels after their pocket's outline changed: one whose spot no longer lies in the pocket gets a new spot there, so it stays with it. */
export function labelsOfChangedPocket(labels: ToolInsertLabel[], before: PocketRing, after: PocketRing): ToolInsertLabel[] {
  const lost = labels.filter((label) => pocketContains(before, label) && !pocketContains(after, label));
  if (!lost.length) return labels;
  const spot = pocketSpot(after);
  return labels.map((label) => (lost.includes(label) ? { ...label, ...spot } : label));
}

/** Labels after some corrections were taken back: every pocket is again as it is in `after`, or as it was found. */
export function labelsOfChangedCorrections(labels: ToolInsertLabel[], before: readonly PocketCorrection[], after: readonly PocketCorrection[]): ToolInsertLabel[] {
  return before.reduce((all, entry) => {
    const ring = after.find((other) => other.found === entry.found)?.ring ?? entry.found;
    return ring === entry.ring ? all : labelsOfChangedPocket(all, entry.ring, ring);
  }, after.reduce((all, entry) => (before.some((other) => other.found === entry.found) ? all : labelsOfChangedPocket(all, entry.found, entry.ring)), labels));
}

/** The corrections at another scale of the picture. */
export function scaledCorrections(corrections: readonly PocketCorrection[], x: number, y: number): PocketCorrection[] {
  const point = (spot: TracePoint) => ({ x: spot.x * x, y: spot.y * y });
  const scaled = ({ nodes }: PocketRing): PocketRing => ({
    nodes: nodes.map((node) => ({ ...node, ...point(node), ...(node.handleIn ? { handleIn: point(node.handleIn) } : {}), ...(node.handleOut ? { handleOut: point(node.handleOut) } : {}) })),
  });
  return corrections.map(({ found, ring }) => ({ found: scaled(found), ring: scaled(ring) }));
}

/** Which side of the line from a to b a point lies on: above zero at one, below at the other. */
const side = (a: TracePoint, b: TracePoint, point: TracePoint) => (b.x - a.x) * (point.y - a.y) - (b.y - a.y) * (point.x - a.x);

/** Pockets that cannot be cut, and the spots where their outlines cross, to show where to put them right. */
export type PocketClash = { rings: PocketRing[]; spots: TracePoint[] };
/** The most crossings that are marked: an outline lying along another one crosses it over and over. */
const MARKED_CROSSINGS = 40;

/** Where two sides meet that are known to; the middle of the first where they lie on one line. */
function crossingOf(a: TracePoint, b: TracePoint, c: TracePoint, d: TracePoint): TracePoint {
  const from = side(c, d, a);
  const to = side(c, d, b);
  return from === to ? between(a, b, 0.5) : between(a, b, from / (from - to));
}

/**
 * The pockets that cannot be cut because of a correction: an outline that crosses or folds onto itself, or one that runs
 * into another pocket or lies in it. The outlines as they were found never do either, so without a correction there are none.
 */
export function clashingPockets(rings: readonly PocketRing[], corrections: readonly PocketCorrection[]): PocketClash {
  const changed = new Set(rings.filter((ring) => corrections.some((entry) => entry.ring === ring)));
  const spots: TracePoint[] = [];
  if (!changed.size) return { rings: [], spots };
  const clashing = new Set<PocketRing>();
  type Side = { ring: PocketRing; index: number; count: number; a: TracePoint; b: TracePoint; left: number; right: number; top: number; bottom: number };
  const sides: Side[] = [];
  rings.forEach((ring) => {
    const points = pocketRingPoints(ring).filter((point, index, all) => {
      const before = all[(index + all.length - 1) % all.length];
      return point.x !== before.x || point.y !== before.y;
    });
    let area = 0;
    points.forEach((a, index) => {
      const b = points[(index + 1) % points.length];
      area += (a.x * b.y - b.x * a.y) / 2;
      sides.push({ ring, index, count: points.length, a, b, left: Math.min(a.x, b.x), right: Math.max(a.x, b.x), top: Math.min(a.y, b.y), bottom: Math.max(a.y, b.y) });
      // A side running straight back over the one before it.
      const after = points[(index + 2) % points.length];
      const back = (b.x - a.x) * (after.x - b.x) + (b.y - a.y) * (after.y - b.y);
      if (changed.has(ring) && back < 0 && Math.abs(side(a, b, after)) < -back * 1e-6) {
        clashing.add(ring);
        spots.push({ x: b.x, y: b.y });
      }
    });
    if (changed.has(ring) && Math.abs(area) < LEAST_POCKET_AREA) clashing.add(ring);
  });
  // From left to right, so each side is compared only with those that begin before it ends.
  sides.sort((one, other) => one.left - other.left);
  sides.forEach((one, place) => {
    for (let next = place + 1; next < sides.length && sides[next].left <= one.right; next += 1) {
      const other = sides[next];
      if (other.top > one.bottom || other.bottom < one.top) continue;
      if (!changed.has(one.ring) && !changed.has(other.ring)) continue;
      if (one.ring === other.ring) {
        const apart = Math.abs(one.index - other.index);
        if (apart === 1 || apart === one.count - 1) continue;
      }
      if (side(one.a, one.b, other.a) * side(one.a, one.b, other.b) > 0 || side(other.a, other.b, one.a) * side(other.a, other.b, one.b) > 0) continue;
      clashing.add(one.ring);
      clashing.add(other.ring);
      if (spots.length < MARKED_CROSSINGS) spots.push(crossingOf(one.a, one.b, other.a, other.b));
    }
  });
  // A pocket lying wholly in another crosses nothing.
  changed.forEach((ring) => rings.forEach((other) => {
    if (other === ring || !(pocketContains(ring, other.nodes[0]) || pocketContains(other, ring.nodes[0]))) return;
    clashing.add(ring);
    clashing.add(other);
  }));
  return { rings: rings.filter((ring) => clashing.has(ring)), spots };
}

/** The outlines' points as an SVG path's data, a round of `radius` mm at each, for the preview. */
export function outlinePointsPathData(rings: readonly PocketRing[], radius: number) {
  const number = (value: number) => String(Math.round(value * 100) / 100);
  const size = number(radius);
  return rings.flatMap(({ nodes }) => nodes.map((node) => `M${number(node.x - radius)} ${number(node.y)}a${size} ${size} 0 1 0 ${number(2 * radius)} 0a${size} ${size} 0 1 0 ${number(-2 * radius)} 0Z`)).join("");
}

/**
 * The MCP tool's `outlines`: each names its pocket by its number (numberedPockets) and gives the corners of the outline it
 * gets instead, in mm from the middle of the pocket as it was found. Throws with a sentence for the assistant when one is
 * not as it must be.
 */
export function mcpToolInsertOutlines(input: unknown, rings: readonly PocketRing[], order: readonly number[]): PocketCorrection[] {
  const wrong = `outlines must be up to ${MAX_KEPT_POCKETS} objects with pocket (its number) and points, 3 to ${MAX_GIVEN_OUTLINE_POINTS} objects with x and z in mm from the middle of the pocket, each -${MAX_TOOL_INSERT_SIZE} to ${MAX_TOOL_INSERT_SIZE}`;
  if (!Array.isArray(input) || input.length > MAX_KEPT_POCKETS) throw new Error(wrong);
  if (input.length > 0 && rings.length === 0) throw new Error("No tool was found in the picture or drawing");
  const taken = new Set<number>();
  // The points the insert keeps: with more it could not be opened again.
  let kept = rings.reduce((count, ring) => count + ring.nodes.length, 0);
  const reach = (value: unknown): value is number => typeof value === "number" && Math.abs(value) <= MAX_TOOL_INSERT_SIZE;
  const corrections = input.map((entry: unknown) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) throw new Error(wrong);
    const { pocket, points } = entry as Record<string, unknown>;
    if (typeof pocket !== "number" || !Number.isInteger(pocket) || pocket < 1 || pocket > rings.length) throw new Error(`an outline's pocket must be 1 to ${rings.length}, the number of pockets found, counted from left to right`);
    if (taken.has(pocket)) throw new Error(`pocket ${pocket} has two outlines: give one for each pocket`);
    taken.add(pocket);
    if (!Array.isArray(points) || points.length < 3 || points.length > MAX_GIVEN_OUTLINE_POINTS) throw new Error(wrong);
    const found = rings[order[pocket - 1]];
    kept += points.length - found.nodes.length;
    const box = boxOfRings([found])!;
    const middle = { x: (box.minX + box.maxX) / 2, y: (box.minY + box.maxY) / 2 };
    const nodes = points.map((point: unknown) => {
      const { x, z } = (point ?? {}) as Record<string, unknown>;
      if (!reach(x) || !reach(z)) throw new Error(wrong);
      return { x: middle.x + x, y: middle.y + z, corner: true };
    });
    return { found, ring: { nodes } };
  });
  if (kept > MAX_KEPT_POCKET_NODES) throw new Error(`the outlines together must have at most ${MAX_KEPT_POCKET_NODES} points`);
  return corrections;
}
