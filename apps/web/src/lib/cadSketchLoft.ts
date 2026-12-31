import { JoinType, type OcctKernel, type ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { fuzzyCut } from "@/lib/cadFuzzyCut";
import { cadSketchRegions, orderedCadSketchPaths, type OrderedCadSketchPath } from "@/lib/sketchCadProfile";
import { pathWire } from "@/lib/sketchCadWire";
import type { SketchProfile, SketchStroke } from "@/types/layerling";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { matchedLoftOutlines, smoothLoftLoops, smoothLoftVolume, smoothLoftWall, straightCubic, type LoftCubic } from "@/lib/sketchLoftThrough";

/**
 * A loft between two sketches: the outline of one sketch body at the bottom, the outline of another at the top,
 * and straight walls between them, as the kernel's loft makes them (ThruSections). A hole in both outlines - a
 * ring, say - is lofted the same way and cut out, so two frames give a hollow wall. With more sketches the walls run
 * straight from each to the next, or smoothly through all of them (sketchLoftThrough.ts).
 *
 * The sketches are drawn in their own coordinates; `SketchLoftPlace` puts each one where its body stands.
 */
export type SketchLoftPlace = {
  /** The middle of the sketch's outlines in its own coordinates: it goes to (x, z). */
  centerX: number;
  centerZ: number;
  x: number;
  z: number;
  /** The height of the section: the bottom of the lowest body, the top of the highest one, the middle of one between. */
  y: number;
  /** The body's turn about the vertical, in degrees, and its mirroring. */
  rotation: number;
  mirrorX?: boolean;
  mirrorZ?: boolean;
};

/** One section of the loft: a sketch, the line it is built as if it has one, and where its body stands. */
export type SketchLoftSection = { profile: SketchProfile; stroke?: SketchStroke; place: SketchLoftPlace };

/** The worker's answer when the sketches do not have one outline each. */
export const SKETCH_LOFT_OUTLINES = "loft-outlines";
/** The worker's answer when the outlines have a different number of holes. */
export const SKETCH_LOFT_HOLES = "loft-holes";
/** The worker's answer when the kernel cannot loft the outlines into one solid. */
export const SKETCH_LOFT_FAILED = "loft-failed";
/** The worker's answer when a sketch's line cannot be moved by the kernel; its outline is then sent as straight pieces. */
export const SKETCH_LOFT_STROKE_UNSUPPORTED = "loft-stroke-unsupported";

/** The 3x4 matrix, row by row, that takes a point of the sketch (x, 0, z) to the world. */
export function sketchLoftMatrix(place: SketchLoftPlace): number[] {
  const turn = (place.rotation * Math.PI) / 180;
  const cos = Math.cos(turn);
  const sin = Math.sin(turn);
  const mx = place.mirrorX ? -1 : 1;
  const mz = place.mirrorZ ? -1 : 1;
  // Mirrored first, then turned about the vertical as three turns a body: x' = x cos + z sin, z' = -x sin + z cos.
  const xx = mx * cos;
  const xz = mz * sin;
  const zx = -mx * sin;
  const zz = mz * cos;
  return [
    xx, 0, xz, place.x - (xx * place.centerX + xz * place.centerZ),
    0, 1, 0, place.y,
    zx, 0, zz, place.z - (zx * place.centerX + zz * place.centerZ),
  ];
}

type Loop = { wire: ShapeHandle; middle: { x: number; z: number }; path?: OrderedCadSketchPath };
type Section = { outer: Loop; holes: Loop[] };

function pathMiddle(path: OrderedCadSketchPath) {
  const sum = path.points.reduce((total, point) => ({ x: total.x + point.x, z: total.z + point.z }), { x: 0, z: 0 });
  const count = Math.max(1, path.points.length);
  return { x: sum.x / count, z: sum.z / count };
}

/** The outline moved out by `delta` (in by a negative one), exactly, or null where the kernel cannot. */
function movedWire(cad: OcctKernel, wire: ShapeHandle, delta: number, join: number, own: OwnShape): ShapeHandle | null {
  if (delta === 0) return wire;
  const area = cad.getSurfaceArea(own(cad.makeFace(wire)));
  // Which way the kernel moves depends on the way the outline runs: the side that grows or shrinks as asked is the one.
  for (const sign of [1, -1]) {
    try {
      const moved = own(cad.offsetWire2D(wire, sign * delta, join));
      const movedArea = cad.getSurfaceArea(own(cad.makeFace(moved)));
      if (movedArea > 1e-9 && (delta > 0 ? movedArea > area : movedArea < area)) return moved;
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
      // The other way, or the straight pieces.
    }
  }
  return null;
}

/** The loops of one end in the sketch's plane: its outline and holes, or the two sides of its line. */
function sectionLoops(cad: OcctKernel, profile: SketchProfile, stroke: SketchStroke | undefined, own: OwnShape): Section {
  if (stroke) {
    const paths = orderedCadSketchPaths(profile);
    // An open line beside the outline is part of the body too: with it there is more than one outline, which the caller says.
    if (paths.length !== 1 || !paths[0].closed || stroke.join === "bevel" || !(stroke.align === "outside" || stroke.align === "inside" || stroke.align === "center")) {
      throw new Error(SKETCH_LOFT_STROKE_UNSUPPORTED);
    }
    const base = own(pathWire(cad, paths[0]));
    const join = stroke.join === "round" ? JoinType.Arc : JoinType.Intersection;
    const out = stroke.align === "outside" ? stroke.width : stroke.align === "center" ? stroke.width / 2 : 0;
    const outer = movedWire(cad, base, out, join, own);
    const inner = movedWire(cad, base, out - stroke.width, join, own);
    if (!outer || !inner) throw new Error(SKETCH_LOFT_STROKE_UNSUPPORTED);
    const middle = pathMiddle(paths[0]);
    return { outer: { wire: outer, middle }, holes: [{ wire: inner, middle }] };
  }
  const regions = cadSketchRegions(profile);
  if (regions.length !== 1) throw new Error(SKETCH_LOFT_OUTLINES);
  const loop = (path: OrderedCadSketchPath): Loop => ({ wire: own(pathWire(cad, path)), middle: pathMiddle(path), path });
  return { outer: loop(regions[0].outer), holes: regions[0].holes.map(loop) };
}

function placed(cad: OcctKernel, loop: Loop, matrix: number[], own: OwnShape): Loop {
  return {
    path: loop.path,
    wire: own(cad.transform(loop.wire, matrix)),
    middle: { x: matrix[0] * loop.middle.x + matrix[2] * loop.middle.z + matrix[3], z: matrix[8] * loop.middle.x + matrix[10] * loop.middle.z + matrix[11] },
  };
}

/**
 * Each hole of the upper end goes with the hole of the lower one whose middle is nearest. Taken one after the other an
 * early hole can take the partner of a later one and send that one across it: two partners are swapped while that makes
 * the ways shorter, and the ways then no longer cross.
 */
function pairedHoles(lower: Loop[], upper: Loop[]) {
  const remaining = [...upper];
  const distance = (a: Loop, b: Loop) => Math.hypot(a.middle.x - b.middle.x, a.middle.z - b.middle.z);
  const partners = lower.map((hole) => {
    let best = 0;
    remaining.forEach((entry, index) => {
      if (distance(entry, hole) < distance(remaining[best], hole)) best = index;
    });
    const [partner] = remaining.splice(best, 1);
    return partner;
  });
  for (let swapped = true; swapped;) {
    swapped = false;
    for (let a = 0; a < lower.length; a += 1) for (let b = a + 1; b < lower.length; b += 1) {
      if (distance(lower[a], partners[b]) + distance(lower[b], partners[a]) < distance(lower[a], partners[a]) + distance(lower[b], partners[b]) - 1e-6) {
        [partners[a], partners[b]] = [partners[b], partners[a]];
        swapped = true;
      }
    }
  }
  return lower.map((hole, index) => [hole, partners[index]] as const);
}

type Corner = { x: number; z: number };

/** The corners of an outline made only of straight pieces, in the order it runs, or null where it has a curve. */
function straightCorners(path: OrderedCadSketchPath | undefined): Corner[] | null {
  if (!path || !path.closed || path.steps.length < 3) return null;
  if (path.steps.some(({ segment, from, to }) => (segment.kind ?? "line") !== "line" || from.handleOut || to.handleIn)) return null;
  return path.steps.map(({ from }) => ({ x: from.x, z: from.z }));
}

/** How far along its length each corner of a closed outline lies, from 0, as shares of the whole. */
function cornerShares(corners: readonly Corner[]) {
  const lengths = corners.map((corner, index) => {
    const next = corners[(index + 1) % corners.length];
    return Math.hypot(next.x - corner.x, next.z - corner.z);
  });
  const total = lengths.reduce((sum, length) => sum + length, 0);
  let run = 0;
  return corners.map((_, index) => {
    const share = total > 0 ? run / total : index / corners.length;
    run += lengths[index];
    return share;
  });
}

/** The point of a closed outline `share` of the way along it. */
function cornerAt(corners: readonly Corner[], shares: readonly number[], share: number): Corner {
  let index = shares.length - 1;
  while (index > 0 && shares[index] > share) index -= 1;
  const next = (index + 1) % corners.length;
  const end = next === 0 ? 1 : shares[next];
  const span = end - shares[index];
  const along = span > 0 ? (share - shares[index]) / span : 0;
  return { x: corners[index].x + (corners[next].x - corners[index].x) * along, z: corners[index].z + (corners[next].z - corners[index].z) * along };
}

/** Two corners closer than this share of the outline's length are one. */
const SAME_SHARE = 1e-3;

/** The corners of a sketch's outline where its body stands, seen from above. */
function placedCorners(corners: readonly Corner[], matrix: readonly number[]): Corner[] {
  return corners.map((corner) => ({
    x: matrix[0] * corner.x + matrix[2] * corner.z + matrix[3],
    z: matrix[8] * corner.x + matrix[10] * corner.z + matrix[11],
  }));
}

function signedArea(corners: readonly Corner[]) {
  let sum = 0;
  for (let index = 0; index < corners.length; index += 1) {
    const next = corners[(index + 1) % corners.length];
    sum += corners[index].x * next.z - next.x * corners[index].z;
  }
  return sum / 2;
}

/** Even steps tried as the upper outline's start besides those that bring a corner over a corner. */
const SHIFT_STEPS = 64;
/** With more pairs of corners than this, only the upper outline's own corners and the even steps are tried. */
const SHIFT_PAIRS = 4096;

/**
 * How far along the upper outline the point lies that belongs over the start of the lower one. Each outline starts
 * where it was drawn, and turned or mirrored that is somewhere else; joined start to start the walls then run askew
 * and the body is the thinner for it. The start is the one whose walls run straightest: the section halfway up is
 * the largest then (its area tells the volume of straight walls exactly, whatever lies between the outlines' middles).
 * Tried are the starts that bring a corner over a corner, and even steps between; of equally good ones the nearest
 * to the upper outline's own start wins, so outlines that already start together stay as they are.
 */
function bestUpperShift(lower: readonly Corner[], lowerShares: readonly number[], upper: readonly Corner[], upperShares: readonly number[]) {
  const candidates = new Set<number>([0]);
  for (let index = 1; index < SHIFT_STEPS; index += 1) candidates.add(index / SHIFT_STEPS);
  for (const share of upperShares) candidates.add(share);
  if (lowerShares.length * upperShares.length <= SHIFT_PAIRS) {
    for (const up of upperShares) for (const low of lowerShares) candidates.add((((up - low) % 1) + 1) % 1);
  }
  const lowerAt = lowerShares.map((share, index) => ({ share, point: lower[index] }));
  // Twice the part of the middle section's area that depends on the start: the lower outline's pieces against the upper one's.
  const between = (shift: number) => {
    const stops = [
      ...lowerAt.map(({ share, point }) => ({ share, low: point, up: cornerAt(upper, upperShares, (share + shift) % 1) })),
      ...upperShares.map((own, index) => {
        const share = (((own - shift) % 1) + 1) % 1;
        return { share, low: cornerAt(lower, lowerShares, share), up: upper[index] };
      }),
    ].sort((a, b) => a.share - b.share);
    let sum = 0;
    for (let index = 0; index < stops.length; index += 1) {
      const here = stops[index];
      const next = stops[(index + 1) % stops.length];
      sum += here.low.x * next.up.z - next.up.x * here.low.z + here.up.x * next.low.z - next.low.x * here.up.z;
    }
    return sum;
  };
  const same = 1e-9 * Math.max(1e-9, Math.sqrt(Math.abs(signedArea(lower) * signedArea(upper))));
  const fromStart = (shift: number) => Math.min(shift, 1 - shift);
  let bestShift = 0;
  let best = Number.NEGATIVE_INFINITY;
  for (const shift of [...candidates].sort((a, b) => fromStart(a) - fromStart(b))) {
    const value = between(shift);
    if (value > best + same) {
      best = value;
      bestShift = shift;
    }
  }
  return bestShift;
}

/**
 * The two outlines as wires with the same number of straight pieces, each piece running to its partner. The kernel
 * joins the pieces of two outlines one to one in the order they come, so outlines with a different number of corners
 * (ten against eight, say) loft crosswise or not at all. Every corner of either outline therefore gets a partner on
 * the other, at the same share of the way along it. The shares are counted where the bodies stand: both outlines run
 * the same way round there, also when one is mirrored or was drawn the other way, and the upper one starts over the
 * start of the lower one, also when it is turned. Null where an outline has a curve or the counts already match:
 * those are lofted as they are.
 */
function matchedWires(
  cad: OcctKernel,
  lower: OrderedCadSketchPath | undefined,
  lowerMatrix: readonly number[],
  upper: OrderedCadSketchPath | undefined,
  upperMatrix: readonly number[],
  own: OwnShape,
): [ShapeHandle, ShapeHandle] | null {
  const lowerDrawn = straightCorners(lower);
  const upperDrawn = straightCorners(upper);
  if (!lowerDrawn || !upperDrawn || lowerDrawn.length === upperDrawn.length) return null;
  const lowerCorners = placedCorners(lowerDrawn, lowerMatrix);
  const upperCorners = placedCorners(upperDrawn, upperMatrix);
  if (signedArea(lowerCorners) < 0) lowerCorners.reverse();
  if (signedArea(upperCorners) < 0) upperCorners.reverse();
  const lowerShares = cornerShares(lowerCorners);
  const upperOwnShares = cornerShares(upperCorners);
  const shift = bestUpperShift(lowerCorners, lowerShares, upperCorners, upperOwnShares);
  const upperShares = upperOwnShares.map((share) => (((share - shift) % 1) + 1) % 1);
  const shares: number[] = [];
  for (const share of [...lowerShares, ...upperShares].sort((a, b) => a - b)) {
    if (shares.length === 0 || share - shares[shares.length - 1] > SAME_SHARE) shares.push(share);
  }
  // The last share and the first are neighbours too, round the start.
  if (shares.length > 1 && 1 - shares[shares.length - 1] + shares[0] <= SAME_SHARE) shares.pop();
  const pointsOf = (corners: Corner[], matching: number[], own: number[], start: number) => {
    // A corner goes to one share only. Two shares that lie closer than SAME_SHARE on either side of it (a tiny bevel
    // on the other outline) both took it, and the piece between them had no length; the second one now gets the
    // point at its own share, a little further along.
    const taken = new Set<number>();
    return shares.map((share) => {
      const index = matching.findIndex((value, at) => {
        if (taken.has(at)) return false;
        const apart = Math.abs(value - share);
        return Math.min(apart, 1 - apart) <= SAME_SHARE;
      });
      if (index < 0) return cornerAt(corners, own, (share + start) % 1);
      taken.add(index);
      return corners[index];
    });
  };
  const lowerPoints = pointsOf(lowerCorners, lowerShares, lowerShares, 0);
  const upperPoints = pointsOf(upperCorners, upperShares, upperOwnShares, shift);
  const first = keptStart(lowerPoints, upperPoints);
  const wireOf = (points: Corner[], y: number) => own(cad.makeWire(points.map((_, index) => {
    const point = points[(first + index) % points.length];
    const next = points[(first + index + 1) % points.length];
    return own(cad.makeLineEdge({ x: point.x, y, z: point.z }, { x: next.x, y, z: next.z }));
  })));
  return [wireOf(lowerPoints, lowerMatrix[7]), wireOf(upperPoints, upperMatrix[7])];
}

/** The middle of a closed outline's line, each piece counting by its length, as the kernel takes a wire's. */
function lineMiddle(points: readonly Corner[]): Corner {
  let x = 0;
  let z = 0;
  let total = 0;
  points.forEach((point, index) => {
    const next = points[(index + 1) % points.length];
    const length = Math.hypot(next.x - point.x, next.z - point.z);
    x += ((point.x + next.x) / 2) * length;
    z += ((point.z + next.z) / 2) * length;
    total += length;
  });
  return total > 0 ? { x: x / total, z: z / total } : { x: 0, z: 0 };
}

/**
 * The partners to begin both wires with. The kernel does not join two closed wires from their first points: it lays
 * the middle of one on the middle of the other and begins the second wire at its corner nearest to the first point
 * of the first, and all the pieces after it shift along. The wires therefore begin with the partners that lie
 * nearest to each other that way, by the widest margin over the next corner, so the kernel finds the same pair.
 */
function keptStart(lower: readonly Corner[], upper: readonly Corner[]) {
  const lowerMiddle = lineMiddle(lower);
  const upperMiddle = lineMiddle(upper);
  const around = upper.map((point) => ({ x: point.x - upperMiddle.x, z: point.z - upperMiddle.z }));
  let first = 0;
  let widest = Number.NEGATIVE_INFINITY;
  lower.forEach((point, index) => {
    const x = point.x - lowerMiddle.x;
    const z = point.z - lowerMiddle.z;
    let other = Number.POSITIVE_INFINITY;
    around.forEach((corner, at) => {
      if (at !== index) other = Math.min(other, Math.hypot(corner.x - x, corner.z - z));
    });
    const margin = other - Math.hypot(around[index].x - x, around[index].z - z);
    if (margin > widest + 1e-9) {
      widest = margin;
      first = index;
    }
  });
  return first;
}

/** The directions, seen from the middle of a wire, in which its corners (the ends of its pieces) lie, in radians. */
function cornerAngles(cad: OcctKernel, wire: ShapeHandle, own: OwnShape) {
  const middle = cad.getLinearCenterOfMass(wire);
  return cad.getSubShapes(wire, "vertex").map(own).map((vertex) => {
    const point = cad.vertexPosition(vertex);
    return Math.atan2(point.z - middle.z, point.x - middle.x);
  });
}

/** Two directions closer than this are the same. */
const SAME_ANGLE = (2 * Math.PI) / 180;

const angleBetween = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));

/** The directions of `angles` that have no corner among `own`. */
function missingAngles(angles: readonly number[], own: readonly number[]) {
  const missing: number[] = [];
  for (const angle of angles) {
    if (!own.some((other) => angleBetween(angle, other) <= SAME_ANGLE) && !missing.some((other) => angleBetween(angle, other) <= SAME_ANGLE)) missing.push(angle);
  }
  return missing;
}

/** The pieces of a split wire put back in the order they run, end to start. */
function chainedWire(cad: OcctKernel, edges: ShapeHandle[], own: OwnShape) {
  if (edges.length === 0) return null;
  const ends = edges.map((edge) => cad.getSubShapes(edge, "vertex").map(own).map((vertex) => cad.vertexPosition(vertex)));
  if (ends[0].length === 0) return null;
  const same = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) < 1e-5;
  const order = [0];
  const used = new Set(order);
  let tip = ends[0][ends[0].length - 1];
  while (order.length < edges.length) {
    const next = ends.findIndex((points, index) => !used.has(index) && points.some((point) => same(point, tip)));
    if (next < 0) return null;
    order.push(next);
    used.add(next);
    tip = same(ends[next][0], tip) ? ends[next][ends[next].length - 1] : ends[next][0];
  }
  return own(cad.makeWire(order.map((index) => edges[index])));
}

/** The wire with a corner added in each of `angles`, seen from its middle: cut there by a half plane standing on it. */
function wireWithCorners(cad: OcctKernel, wire: ShapeHandle, angles: readonly number[], own: OwnShape) {
  if (!angles.length) return wire;
  const middle = cad.getLinearCenterOfMass(wire);
  const box = cad.getBoundingBox(wire, true);
  const reach = 2 * Math.hypot(box.xmax - box.xmin, box.zmax - box.zmin) + 1;
  const tools = angles.map((angle) => {
    const out = { x: middle.x + Math.cos(angle) * reach, z: middle.z + Math.sin(angle) * reach };
    const corners = [
      { x: middle.x, y: middle.y - 1, z: middle.z },
      { x: out.x, y: middle.y - 1, z: out.z },
      { x: out.x, y: middle.y + 1, z: out.z },
      { x: middle.x, y: middle.y + 1, z: middle.z },
    ];
    return own(cad.makeFace(own(cad.makeWire(corners.map((corner, index) => own(cad.makeLineEdge(corner, corners[(index + 1) % corners.length])))))));
  });
  const pieces = cad.getSubShapes(own(cad.split(wire, tools)), "edge").map(own);
  return chainedWire(cad, pieces, own) ?? wire;
}

/**
 * The two outlines with a corner in every direction, seen from their middles, in which either has one. The kernel
 * joins two outlines with the same number of pieces piece to piece, in the order they run, wherever their corners lie:
 * the four sides of a rectangle go to the four quarters of a circle, and the wall turns by 45 degrees on the way up.
 * With a different number of pieces it gives each corner a partner in the same direction instead. A rounded
 * rectangle's line, whose inner side loses its rounds where they are no bigger than the line is wide, so lofted its
 * outer side straight and its inner side turned, and the inner wall came out through the outer one as a hole. With
 * corners in the same directions on both, every pair of outlines is lofted straight up.
 */
function matchedByDirection(cad: OcctKernel, lower: ShapeHandle, upper: ShapeHandle, own: OwnShape): [ShapeHandle, ShapeHandle] {
  const lowerAngles = cornerAngles(cad, lower, own);
  const upperAngles = cornerAngles(cad, upper, own);
  // With a different number of pieces the kernel matches by direction itself, and where each corner's nearest
  // corner on the other outline has it as its own nearest too (two rounded rectangles, say), piece goes to piece.
  if (lowerAngles.length !== upperAngles.length || pairedOneToOne(lowerAngles, upperAngles)) return [lower, upper];
  return [wireWithCorners(cad, lower, missingAngles(upperAngles, lowerAngles), own), wireWithCorners(cad, upper, missingAngles(lowerAngles, upperAngles), own)];
}

/** Whether the corners of two outlines pair up one to one, each with the corner nearest to it in direction. */
function pairedOneToOne(a: readonly number[], b: readonly number[]) {
  const nearest = (angle: number, others: readonly number[]) =>
    others.reduce((best, other, index) => (angleBetween(angle, other) < angleBetween(angle, others[best]) ? index : best), 0);
  return a.every((angle, index) => nearest(b[nearest(angle, b)], a) === index);
}

function loftedSolid(cad: OcctKernel, wires: ShapeHandle[], ruled: boolean, own: OwnShape) {
  const lofted = own(cad.loft(wires, true, ruled));
  const solids = cad.isSolid(lofted) ? [lofted] : cad.getSubShapes(lofted, "solid").map(own);
  if (solids.length !== 1) throw new Error(SKETCH_LOFT_FAILED);
  // An outline running clockwise lofts inside out; turned the right way it is the same body.
  return cad.getVolume(solids[0]) < 0 ? own(cad.reverseShape(solids[0])) : solids[0];
}

function singleValidSolid(cad: OcctKernel, shape: ShapeHandle, own: OwnShape): ShapeHandle | null {
  const solids = cad.isSolid(shape) ? [shape] : cad.getSubShapes(shape, "solid").map(own);
  if (solids.length !== 1) return null;
  const solid = solids[0];
  return cad.isValid(solid) && cad.getVolume(solid) > 1e-9 ? solid : null;
}

/** The parts of a straight loft standing on each other as one body: each two share the outline between them, whole. */
function fusedParts(cad: OcctKernel, parts: ShapeHandle[], own: OwnShape): ShapeHandle {
  if (parts.length === 1) return parts[0];
  const solid = singleValidSolid(cad, own(cad.fuseAll(parts)), own);
  const expected = parts.reduce((sum, part) => sum + cad.getVolume(part), 0);
  if (!solid || Math.abs(cad.getVolume(solid) - expected) > 1e-3 * expected) throw new Error(SKETCH_LOFT_FAILED);
  return solid;
}

function cutHoleLoft(cad: OcctKernel, body: ShapeHandle, hole: ShapeHandle, own: OwnShape): ShapeHandle {
  let plain: ShapeHandle | null = null;
  try {
    plain = own(cad.cut(body, hole));
    const valid = singleValidSolid(cad, plain, own);
    if (valid) return valid;
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
  return own(fuzzyCut(cad, body, hole));
}

/** An edge as cubics running from its first parameter to its last: exact for a line, else close to it to a millionth. */
function edgeCubics(cad: OcctKernel, edge: ShapeHandle): LoftCubic[] {
  const { first, last } = cad.curveParameters(edge);
  const at = (parameter: number) => {
    const { x, z } = cad.curvePointAtParam(edge, parameter);
    return { x, z };
  };
  if (cad.curveType(edge) === "line") return [straightCubic(at(first), at(last))];
  const step = (last - first) / EDGE_CUBICS;
  const small = step * 1e-3;
  /** How fast the curve runs, taken over a small step to both sides, or to the one inside the edge at its ends. */
  const speed = (parameter: number) => {
    const point = at(parameter);
    if (parameter - small < first || parameter + small > last) {
      const side = parameter - small < first ? small : -small;
      const [near, far] = [at(parameter + side), at(parameter + 2 * side)];
      return { x: (4 * near.x - 3 * point.x - far.x) / (2 * side), z: (4 * near.z - 3 * point.z - far.z) / (2 * side) };
    }
    const [before, after] = [at(parameter - small), at(parameter + small)];
    return { x: (after.x - before.x) / (2 * small), z: (after.z - before.z) / (2 * small) };
  };
  const stops = Array.from({ length: EDGE_CUBICS + 1 }, (_, index) => {
    const parameter = index === EDGE_CUBICS ? last : first + step * index;
    return { point: at(parameter), speed: speed(parameter) };
  });
  return stops.slice(1).map((to, index): LoftCubic => {
    const from = stops[index];
    return [
      from.point,
      { x: from.point.x + (from.speed.x * step) / 3, z: from.point.z + (from.speed.z * step) / 3 },
      { x: to.point.x - (to.speed.x * step) / 3, z: to.point.z - (to.speed.z * step) / 3 },
      to.point,
    ];
  });
}

/** Pieces an edge that is neither a line nor drawn as a cubic is taken in: a quarter circle in four is right to a ten-millionth of its radius. */
const EDGE_CUBICS = 4;

/** A closed wire standing in the world as cubics, end to start. */
function wireCubics(cad: OcctKernel, wire: ShapeHandle, own: OwnShape): LoftCubic[] {
  const left = cad.getSubShapes(wire, "edge").map(own).map((edge) => edgeCubics(cad, edge));
  const gap = (a: Corner, b: Corner) => Math.hypot(a.x - b.x, a.z - b.z);
  const chain = left.shift() ?? [];
  while (left.length) {
    const tip = chain[chain.length - 1][3];
    let best = 0;
    let turned = false;
    let nearest = Number.POSITIVE_INFINITY;
    left.forEach((cubics, index) => {
      const [start, end] = [gap(cubics[0][0], tip), gap(cubics[cubics.length - 1][3], tip)];
      if (Math.min(start, end) >= nearest) return;
      nearest = Math.min(start, end);
      best = index;
      turned = end < start;
    });
    if (nearest > 1e-3) throw new Error(SKETCH_LOFT_FAILED);
    const [next] = left.splice(best, 1);
    chain.push(...(turned ? next.map(([a, b, c, d]): LoftCubic => [d, c, b, a]).reverse() : next));
  }
  return chain;
}

/** A loop of a section as cubics where its body stands: the curves it was drawn with, or the sides of its line read from the kernel. */
function loopCubics(cad: OcctKernel, loop: Loop, matrix: readonly number[], own: OwnShape): LoftCubic[] {
  if (!loop.path) return wireCubics(cad, loop.wire, own);
  const put = (point: Corner) => ({ x: matrix[0] * point.x + matrix[2] * point.z + matrix[3], z: matrix[8] * point.x + matrix[10] * point.z + matrix[11] });
  return loop.path.steps.map(({ segment, from, to }): LoftCubic => {
    const forward = segment.startId === from.id;
    const first = forward ? from.handleOut : from.handleIn;
    const second = forward ? to.handleIn : to.handleOut;
    // As pathWire builds it.
    return (segment.kind ?? "line") !== "line" && first && second ? [put(from), put(first), put(second), put(to)] : straightCubic(put(from), put(to));
  });
}

const withHeight = (point: Corner, y: number) => ({ x: point.x, y, z: point.z });

/** How far a smooth body's volume may lie from what its outlines hold on their way up. */
const SMOOTH_VOLUME_SHARE = 1e-3;

/**
 * One smooth body through closed outlines standing at `heights`. Its walls are given to the kernel by their poles and
 * sewn with the two flat ends: the kernel's own loft through many sections swings out between uneven heights, and lets
 * the start of a round section slide along it.
 */
function smoothSolid(cad: OcctKernel, outlines: LoftCubic[][], heights: number[], own: OwnShape): ShapeHandle {
  if (heights.some((y, index) => index > 0 && !(y > heights[index - 1]))) throw new Error(SKETCH_LOFT_FAILED);
  const matched = matchedLoftOutlines(outlines);
  const last = heights.length - 1;
  const flatEnd = (section: number) => own(cad.makeFace(own(cad.makeWire(matched[section].map((cubic) => own(cad.makeBezierEdge(cubic.map((point) => withHeight(point, heights[section])))))))));
  const wall = (poles: Array<Array<{ x: number; y: number; z: number }>>, knotsV: number[]) => own(cad.nurbsSurface({
    poles,
    knotsU: [0, 1],
    multiplicitiesU: [4, 4],
    knotsV,
    multiplicitiesV: knotsV.map((_knot, index) => (index === 0 || index === knotsV.length - 1 ? 4 : 2)),
    degreeU: 3,
    degreeV: 3,
  }));
  const wallPoles = matched[0].map((_, piece) => smoothLoftWall(matched, piece, heights));
  const expected = smoothLoftVolume(smoothLoftLoops(matched, heights), heights);
  if (!Number.isFinite(expected) || expected <= 1e-9) throw new Error(SKETCH_LOFT_FAILED);
  // One wall from the lowest sketch to the highest first. With one gap a thousand times narrower than the next the kernel
  // measures such a wall wrongly, though it is the right one: then a wall from each sketch to the next, the same surface in pieces.
  for (const walls of [
    () => wallPoles.map((poles) => wall(poles, heights)),
    // The points on a sketch between are no poles of the one wall (it has two about each), a piece begins and ends on them.
    () => wallPoles.flatMap((poles, piece) => heights.slice(1).map((_height, index) => wall(poles.map((row, point) => [
      withHeight(matched[index][piece][point], heights[index]),
      row[2 * index + 1],
      row[2 * index + 2],
      withHeight(matched[index + 1][piece][point], heights[index + 1]),
    ]), [0, 1]))),
  ]) {
    try {
      const sewn = own(cad.sew([flatEnd(0), flatEnd(last), ...walls()], 1e-4));
      const shells = cad.isShell(sewn) ? [sewn] : cad.getSubShapes(sewn, "shell").map(own);
      if (shells.length !== 1) continue;
      // Sewn, the shell may face inwards; made a solid the other way, it faces out.
      for (const shell of [shells[0], own(cad.reverseShape(shells[0]))]) {
        const solid = singleValidSolid(cad, own(cad.makeSolid(shell)), own);
        if (solid && Math.abs(cad.getVolume(solid) - expected) <= SMOOTH_VOLUME_SHARE * expected) return solid;
      }
    } catch (error) {
      if (isKernelMemoryFault(error)) throw error;
    }
  }
  throw new Error(SKETCH_LOFT_FAILED);
}

/**
 * The loft through the sketches, lowest first, each placed where its body stands: straight from each to the next, or
 * with `smooth` in one curve through all of them. Two are always joined by straight walls.
 */
export function buildSketchLoftSolid(cad: OcctKernel, sections: readonly SketchLoftSection[], smooth = false): ShapeHandle {
  return withSolidHandles(cad, (own) => {
    const matrices = sections.map(({ place }) => sketchLoftMatrix(place));
    const loops = sections.map(({ profile, stroke }, index) => {
      const { outer, holes } = sectionLoops(cad, profile, stroke, own);
      return { outer: placed(cad, outer, matrices[index], own), holes: holes.map((hole) => placed(cad, hole, matrices[index], own)) };
    });
    if (loops.some(({ holes }) => holes.length !== loops[0].holes.length)) throw new Error(SKETCH_LOFT_HOLES);
    // The outline all the way up, and each hole of the lowest sketch with its partners above it.
    const tracks: Loop[][] = [loops.map(({ outer }) => outer), ...loops[0].holes.map((hole) => [hole])];
    for (let index = 1; index < loops.length; index += 1) {
      pairedHoles(tracks.slice(1).map((track) => track[index - 1]), loops[index].holes).forEach(([, partner], hole) => tracks[hole + 1].push(partner));
    }
    const straight = (track: Loop[]) => fusedParts(cad, track.slice(1).map((upper, index) => {
      const lower = track[index];
      // Outlines with a different number of corners get partners for each other's corners first; built where the
      // bodies stand, those need no placing.
      const matched = matchedWires(cad, lower.path, matrices[index], upper.path, matrices[index + 1], own);
      return loftedSolid(cad, matched ?? matchedByDirection(cad, lower.wire, upper.wire, own), true, own);
    }), own);
    const solidOf = (track: Loop[]) => (smooth && track.length > 2 ? smoothSolid(cad, track.map((loop, index) => loopCubics(cad, loop, matrices[index], own)), sections.map(({ place }) => place.y), own) : straight(track));
    const [outer, ...holes] = tracks;
    let result = solidOf(outer);
    for (const hole of holes) result = cutHoleLoft(cad, result, solidOf(hole), own);
    const solid = singleValidSolid(cad, result, own);
    if (!solid) throw new Error(SKETCH_LOFT_FAILED);
    return solid;
  });
}
