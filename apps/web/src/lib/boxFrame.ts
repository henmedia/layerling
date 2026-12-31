import * as THREE from "three";
import { normalizeCornerFillet, normalizeCornerFillets, normalizeEndFillets, normalizeRoundedBoxQuality, DEFAULT_ROUNDED_BOX_CORNER_FILLET, DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET } from "@/lib/roundedBoxGeometry";
import { shapeHasAlongDeform } from "@/lib/slopeAlong";
import { shapeDepth, shapeHasShapeDeform, shapeWidth } from "@/lib/workplaneShapes";
import type { WorkplaneShape } from "@/types/layerling";

/**
 * A box as an open frame, its edges only: an opening cut right through it in all three directions. The opening is
 * given as the inner block the three cuts share - its size across (x, the box's width), along (y, its length) and up
 * (z, its height). From above the cut is x by y, from the front x by z, from the side y by z; what stays is the twelve
 * bars along the edges, each as thick as the box less the opening, halved. An opening of 0 in one direction leaves
 * out the two cuts that need it: with z at 0 only the cut from above stays, a square tube; with all three at 0 the
 * box is solid.
 * A Rounded box can be a frame too: its corners round the four upright outer edges (`radii`, in the order back left,
 * back right, front right, front left, as roundedBoxGeometry's CORNER_SIGNS) and its rounded top and bottom the outer
 * edges round the top and the bottom (`ends`, [top, bottom]); every opening stays at least that far from the sides,
 * the top and the bottom, so a rounding never reaches into an opening.
 * With an even wall (boxFrameEven, Discussion #3240) and the opening up at 0, only the cut from above is left, a tube:
 * its wall may be thinner than the corners' rounding, and the opening's corners follow the outside at the wall's
 * distance (the outside rounding less the wall), so the wall is as thick at the corners as along the sides.
 */
export type BoxFrame = {
  x: number;
  y: number;
  z: number;
  radii?: [number, number, number, number];
  innerRadii?: [number, number, number, number];
  /** The rounding of the corners of the openings from the front (x by z) and from the side (y by z), round each opening. */
  sideRadii?: [number, number];
  ends?: [number, number];
};

/** An explicit opening up (boxFrameZ) follows the box's height, as the two across follow its footprint; nothing else changes. */
export function boxFrameHeightFollowerPatch(shape: WorkplaneShape, height: number): Partial<WorkplaneShape> {
  if ((shape.kind !== "box" && shape.kind !== "roundedBox") || !shape.boxFrame || !shape.boxFrameZ || !(shape.height > 0)) return {};
  return { boxFrameZ: (shape.boxFrameZ * height) / shape.height };
}

/**
 * The openings of a tube with an even wall (Discussion #3240) after its footprint is stretched by `scaleX` and
 * `scaleZ`, or null for any other frame, whose openings stretch with the sides. Both walls grow by one factor, or one
 * side pulled longer would leave them uneven: by the whole of a stretch that keeps the proportions, by none of a pull
 * on one side alone, and in between by what the two have in common. A side too narrow for its two walls keeps the
 * smallest opening and walls as thick as that leaves; the panel's sizes stop before (boxFrameEvenLeastSize).
 */
export function boxFrameEvenFootprintPatch(shape: WorkplaneShape, scaleX: number, scaleZ: number): Partial<WorkplaneShape> | null {
  if (!shape.boxFrameEven) return null;
  const frame = shapeBoxFrame(shape);
  if (!frame?.radii || !boxFrameHasEvenWall(shape)) return null;
  const common = Math.min(Math.max(1, Math.min(scaleX, scaleZ)), Math.max(scaleX, scaleZ));
  const opening = (size: number, open: number, scale: number) => Math.max(MIN_EVEN_OPENING, size * scale - (size - open) * common);
  return {
    ...(shape.boxFrameX ? { boxFrameX: opening(shapeWidth(shape), frame.x, scaleX) } : {}),
    ...(shape.boxFrameY ? { boxFrameY: opening(shapeDepth(shape), frame.y, scaleZ) } : {}),
  };
}

/**
 * The narrowest a side of a tube with an even wall gets in the panel: its two walls and the smallest opening between
 * them, so a slider run down and up again, or a size typed too small, does not lose the wall. 0 for any other frame,
 * and for an opening never set, whose bars are kept anyway.
 */
export function boxFrameEvenLeastSize(shape: WorkplaneShape, side: "width" | "depth") {
  if (!shape.boxFrameEven || !(side === "width" ? shape.boxFrameX : shape.boxFrameY)) return 0;
  const frame = shapeBoxFrame(shape);
  if (!frame?.radii || !boxFrameHasEvenWall(shape)) return 0;
  return (side === "width" ? shapeWidth(shape) - frame.x : shapeDepth(shape) - frame.y) + MIN_EVEN_OPENING;
}

/** The bars a box gets when it is first made a frame. */
export const DEFAULT_BOX_FRAME_BAR = 2;
/** The thinnest bar the frame leaves; an opening starts at 0 (no cut that way). */
const MIN_BOX_FRAME_BAR = 0.1;
const MIN_BOX_FRAME_OPENING = 0;
/** The smallest opening resizing a tube with an even wall leaves: 0 would make it solid. */
const MIN_EVEN_OPENING = 0.1;

/** The rounding of a Rounded box's four upright corners, or undefined where there is none. */
export function shapeBoxFrameRadii(shape: WorkplaneShape): [number, number, number, number] | undefined {
  if (shape.kind !== "roundedBox") return undefined;
  const largest = Math.min(shapeWidth(shape), shapeDepth(shape)) / 2;
  // Each corner its own only with a flat top and bottom, as the Rounded box itself.
  const radii = (shapeBoxFrameEnds(shape) ? undefined : normalizeCornerFillets(shape.cornerFillets, largest))
    ?? (Array(4).fill(normalizeCornerFillet(shape.cornerFillet ?? DEFAULT_ROUNDED_BOX_CORNER_FILLET, largest)) as [number, number, number, number]);
  return radii.some((radius) => radius > 1e-4) ? [...radii] as [number, number, number, number] : undefined;
}

/** A Rounded box's rounding of the top and of the bottom edges, [top, bottom], or undefined where both are flat. */
export function shapeBoxFrameEnds(shape: WorkplaneShape): [number, number] | undefined {
  if (shape.kind !== "roundedBox") return undefined;
  const ends = normalizeEndFillets(shape.topBottomFillet ?? DEFAULT_ROUNDED_BOX_TOP_BOTTOM_FILLET, shape.bottomFillet, shape.height);
  return ends.some((fillet) => fillet > 1e-4) ? ends : undefined;
}

/** How far the openings across stay from the sides at least: the largest rounding of a corner, the top or the bottom. */
function boxFrameRadius(shape: WorkplaneShape) {
  return Math.max(0, ...(shapeBoxFrameRadii(shape) ?? [0]), ...(shapeBoxFrameEnds(shape) ?? [0]));
}

/** How far the opening up stays from the top and the bottom at least: the larger of their roundings. */
function boxFrameEndRadius(shape: WorkplaneShape) {
  return Math.max(0, ...(shapeBoxFrameEnds(shape) ?? [0]));
}

/**
 * Whether the box can be a frame: a plain box or a Rounded box, not bent, sloped or tapered, whose frame the exact
 * body builds too. A Rounded box drawn with flat chamfers (quality 1), or with a top or bottom rounded further than
 * half its narrower side (drawn as part of an ellipse, the kernel's round is a circle), stays solid.
 */
export function shapeTakesBoxFrame(shape: WorkplaneShape) {
  const ends = shapeBoxFrameEnds(shape);
  const exactRounded = shape.kind === "roundedBox"
    && !(ends && Math.max(...ends) > Math.min(shapeWidth(shape), shapeDepth(shape)) / 2 + 1e-6)
    && !(normalizeRoundedBoxQuality(shape.roundedBoxQuality) === 1 && (ends || shapeBoxFrameRadii(shape)));
  return (shape.kind === "box" || exactRounded)
    && !((shape.radius ?? 0) > 0)
    && !shape.imagePlate
    && !shape.importedMesh
    && !shape.cadBrep
    && !shape.groupedShapes?.length
    && !shapeHasShapeDeform(shape)
    && !shapeHasAlongDeform(shape)
    // Too thin for an opening and two bars: the exact body could not be built.
    && Math.min(shapeWidth(shape), shapeDepth(shape), shape.height) >= 0.1 + 2 * MIN_BOX_FRAME_BAR;
}

/** The largest opening a side of `size` can have, a thin bar left on either side, at least as thick as `radius`. */
export function maxBoxFrameOpening(size: number, radius = 0) {
  return Math.max(MIN_BOX_FRAME_OPENING, size - 2 * Math.max(MIN_BOX_FRAME_BAR, radius));
}

/** An opening in its range, 0 for none that way; without one of its own it leaves the default bars. */
export function normalizeBoxFrameOpening(value: number | undefined, size: number, radius = 0) {
  const opening = typeof value === "number" && Number.isFinite(value) && value >= 0 ? value : size - 2 * DEFAULT_BOX_FRAME_BAR;
  return Math.min(maxBoxFrameOpening(size, radius), Math.max(MIN_BOX_FRAME_OPENING, opening));
}

/**
 * Whether the frame is a tube with an even wall (Discussion #3240): boxFrameEven is on and the opening up is 0, so
 * only the cut from above is left. A cut from the front or the side would leave next to nothing of a corner bar
 * thinner than its rounding, so with one the openings keep clear of the corners as before. So they do while there is
 * no opening from above at all (x or y at 0).
 */
export function boxFrameHasEvenWall(shape: WorkplaneShape) {
  if (!shape.boxFrameEven) return false;
  const ends = boxFrameEndRadius(shape);
  return normalizeBoxFrameOpening(shape.boxFrameZ, shape.height, ends) === 0
    && normalizeBoxFrameOpening(shape.boxFrameX, shapeWidth(shape), ends) > 0
    && normalizeBoxFrameOpening(shape.boxFrameY, shapeDepth(shape), ends) > 0;
}

/**
 * The rounding an opening set in the panel keeps clear of: across (x and y) the corners, top and bottom, with an even
 * wall only the top and bottom; up (z) the top and bottom. An opening still at 0 has the limit it gets once it is
 * there, or it could not be brought back.
 */
export function boxFrameOpeningRadius(shape: WorkplaneShape, id: "boxFrameX" | "boxFrameY" | "boxFrameZ") {
  const even = Boolean(shape.boxFrameEven) && normalizeBoxFrameOpening(shape.boxFrameZ, shape.height, boxFrameEndRadius(shape)) === 0;
  return id === "boxFrameZ" || even ? boxFrameEndRadius(shape) : boxFrameRadius(shape);
}

/** Whether the even wall does something on this frame, switched on or not: rounded corners and no opening up. */
export function boxFrameTakesEvenWall(shape: WorkplaneShape) {
  return Boolean(shape.boxFrame) && shapeTakesBoxFrame(shape) && Boolean(shapeBoxFrameRadii(shape))
    && normalizeBoxFrameOpening(shape.boxFrameZ, shape.height, boxFrameEndRadius(shape)) === 0;
}

/**
 * The roundings the opening's corners take with an even wall, in the order of `radii`: each outside rounding less the
 * wall, 0 where the wall is thicker; with two walls of different thickness less the thinner one, so no corner gets
 * thinner than that. Undefined without an even wall, a rounded corner or an opening from above.
 */
export function boxFrameEvenInnerRadii(shape: WorkplaneShape, frame: Pick<BoxFrame, "x" | "y" | "radii">): [number, number, number, number] | undefined {
  if (!frame.radii || !(frame.x > 0 && frame.y > 0) || !boxFrameHasEvenWall(shape)) return undefined;
  const wall = Math.min(shapeWidth(shape) - frame.x, shapeDepth(shape) - frame.y) / 2;
  return frame.radii.map((outside) => Math.max(0, outside - wall)) as [number, number, number, number];
}

/** The opening the box is built with, or null while it is a solid box. */
export function shapeBoxFrame(shape: WorkplaneShape): BoxFrame | null {
  if (!shape.boxFrame || !shapeTakesBoxFrame(shape)) return null;
  const radius = boxFrameHasEvenWall(shape) ? boxFrameEndRadius(shape) : boxFrameRadius(shape);
  const radii = shapeBoxFrameRadii(shape);
  const frame: BoxFrame = {
    x: normalizeBoxFrameOpening(shape.boxFrameX, shapeWidth(shape), radius),
    y: normalizeBoxFrameOpening(shape.boxFrameY, shapeDepth(shape), radius),
    z: normalizeBoxFrameOpening(shape.boxFrameZ, shape.height, boxFrameEndRadius(shape)),
    ...(radii ? { radii } : {}),
    ...(shapeBoxFrameEnds(shape) ? { ends: shapeBoxFrameEnds(shape) } : {}),
  };
  const innerRadii = boxFrameInnerRadii(shape, frame);
  const sideRadii = boxFrameSideRadii(shape, frame);
  return { ...frame, ...(innerRadii ? { innerRadii } : {}), ...(sideRadii ? { sideRadii } : {}) };
}

/**
 * The rounding of the four upright corners of the opening from above, in the order of `radii`: like the outside
 * corners unless boxFrameInnerOwn gives them one of their own, each at most half the opening's narrower side. With an
 * even wall they follow the outside at the wall's distance, and one of their own is never less than that.
 * Undefined where none is rounded, or there is no opening from above (x or y at 0).
 */
export function boxFrameInnerRadii(shape: WorkplaneShape, frame: Pick<BoxFrame, "x" | "y" | "radii">): [number, number, number, number] | undefined {
  if (!(frame.x > 0 && frame.y > 0)) return undefined;
  const largest = maxBoxFrameInnerRadius(frame);
  const own = shape.boxFrameInnerOwn ? boxFrameOwnOpeningRadius(shape, "top") : undefined;
  const even = boxFrameEvenInnerRadii(shape, frame);
  const radii = (frame.radii ?? [0, 0, 0, 0]).map((outside, index) => Math.min(largest, even ? Math.max(even[index], own ?? 0) : own ?? outside)) as [number, number, number, number];
  return radii.some((radius) => radius > 1e-4) ? radii : undefined;
}

/**
 * The rounding of the corners of the openings from the front and from the side, [front, side]: like the outside
 * corners (the largest of them) unless boxFrameInnerOwn gives one of their own, the same as the opening from above;
 * each at most half its opening's narrower side. Undefined where none is rounded.
 */
export function boxFrameSideRadii(shape: WorkplaneShape, frame: Pick<BoxFrame, "x" | "y" | "z" | "radii">): [number, number] | undefined {
  const outside = Math.max(0, ...(frame.radii ?? [0]));
  const wanted = (which: "front" | "side") => (shape.boxFrameInnerOwn ? boxFrameOwnOpeningRadius(shape, which) : outside);
  const front = frame.x > 0 && frame.z > 0 ? Math.min(wanted("front"), Math.min(frame.x, frame.z) / 2) : 0;
  const side = frame.y > 0 && frame.z > 0 ? Math.min(wanted("side"), Math.min(frame.y, frame.z) / 2) : 0;
  return front > 1e-4 || side > 1e-4 ? [front, side] : undefined;
}

/**
 * An opening's own corner rounding while boxFrameInnerOwn is on: the one for all three (boxFrameInnerRadius), or with
 * boxFrameInnerEach the opening's own - from above (top and bottom faces), the front (front and back), the side (left
 * and right) - starting from the one for all three.
 */
export function boxFrameOwnOpeningRadius(shape: WorkplaneShape, which: "top" | "front" | "side") {
  const all = typeof shape.boxFrameInnerRadius === "number" && Number.isFinite(shape.boxFrameInnerRadius) ? Math.max(0, shape.boxFrameInnerRadius) : 0;
  if (!shape.boxFrameInnerEach) return all;
  const value = which === "top" ? shape.boxFrameInnerTop : which === "front" ? shape.boxFrameInnerFront : shape.boxFrameInnerSide;
  return typeof value === "number" && Number.isFinite(value) ? Math.max(0, value) : all;
}

/** The largest rounding the opening from above can have at its corners: half its narrower side. */
export function maxBoxFrameInnerRadius(frame: Pick<BoxFrame, "x" | "y">) {
  return Math.max(0, Math.min(frame.x, frame.y) / 2);
}

/** The largest rounding any opening's corners can have: half the narrower side of the largest one, 0 without any. */
export function maxBoxFrameOpeningCornerRadius(frame: Pick<BoxFrame, "x" | "y" | "z">) {
  const halves = [[frame.x, frame.y], [frame.x, frame.z], [frame.y, frame.z]].filter(([a, b]) => a > 0 && b > 0).map(([a, b]) => Math.min(a, b) / 2);
  return Math.max(0, ...halves);
}

/**
 * The frame as a closed mesh round the middle, `width` along x, `height` along y (up), `depth` along z. The box is
 * split into three by three by three blocks by the opening's faces; a block stays where it lies in the middle in at
 * most one direction (a corner or a bar), and its faces are drawn where it meets a block taken out or the outside.
 * A block on an outer upright corner of a Rounded box is rounded there, as its footprint seen from above.
 */
/**
 * How many steps a corner arc of a frame has. A Rounded box's Quality sets it as the box's own outline does
 * (roundedBoxGeometry.ts): Quality steps a quarter with flat ends, twice that with rounded ends (and 1 at Quality 1);
 * a plain Box (no Quality) keeps the count from the radius.
 */
export function boxFrameArcSteps(radius: number, frame: Pick<BoxFrame, "ends">, roundedBoxQuality?: number): number {
  if (roundedBoxQuality === undefined) return Math.max(4, Math.ceil(radius * 2));
  const quality = normalizeRoundedBoxQuality(roundedBoxQuality);
  return frame.ends ? (quality === 1 ? 1 : quality * 2) : quality;
}

/** The corners of an outline seen from above, back left, back right, front right, front left, with the angle each arc starts at. */
const OUTLINE_CORNERS = [{ sx: -1, sz: -1, start: Math.PI }, { sx: 1, sz: -1, start: 1.5 * Math.PI }, { sx: 1, sz: 1, start: 0 }, { sx: -1, sz: 1, start: 0.5 * Math.PI }];

/** Whether a corner of the frame is rounded further than its wall is thick, which the blocks cannot draw (an even wall). */
function boxFrameIsThinTube(width: number, depth: number, frame: BoxFrame) {
  if (frame.z > 0 || !(frame.x > 0 && frame.y > 0)) return false;
  return Math.max(0, ...(frame.radii ?? [])) > Math.min(width - frame.x, depth - frame.y) / 2 + 1e-9;
}

/** The tube of a frame with only the cut from above, `boxFrameIsThinTube`: the outside and the opening's outline, a wall on each and a ring at the top and the bottom. */
function createThinTubeGeometry(width: number, height: number, depth: number, frame: BoxFrame, arcSteps: (radius: number) => number) {
  const outlineOf = (sizeX: number, sizeZ: number, radii: readonly number[]) => {
    const points: Array<{ at: THREE.Vector2; normals: [THREE.Vector2, THREE.Vector2] }> = [];
    OUTLINE_CORNERS.forEach(({ sx, sz, start }, index) => {
      const radius = Math.max(0, Math.min(radii[index] ?? 0, Math.min(sizeX, sizeZ) / 2));
      const px = (sx * sizeX) / 2;
      const pz = (sz * sizeZ) / 2;
      const direction = (angle: number) => new THREE.Vector2(Math.cos(angle), Math.sin(angle));
      if (radius <= 1e-6) {
        points.push({ at: new THREE.Vector2(px, pz), normals: [direction(start), direction(start + Math.PI / 2)] });
        return;
      }
      const steps = arcSteps(radius);
      for (let step = 0; step <= steps; step += 1) {
        const normal = direction(start + (step / steps) * (Math.PI / 2));
        points.push({ at: new THREE.Vector2(px - sx * radius + radius * normal.x, pz - sz * radius + radius * normal.y), normals: [normal, normal] });
      }
    });
    // Two roundings that meet share a point: once is enough.
    return points.filter((point, index) => point.at.distanceTo(points[(index + points.length - 1) % points.length].at) > 1e-7);
  };
  const outside = outlineOf(width, depth, frame.radii ?? [0, 0, 0, 0]);
  const opening = outlineOf(frame.x, frame.y, frame.innerRadii ?? [0, 0, 0, 0]);
  const positions: number[] = [];
  const normals: number[] = [];
  const add = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
  };
  const [low, high] = [-height / 2, height / 2];
  // Both outlines run clockwise seen from above (x to z); the outside wall faces out, the opening's into it.
  for (const [outline, out] of [[outside, true], [opening, false]] as const) {
    outline.forEach((from, index) => {
      const to = outline[(index + 1) % outline.length];
      const sign = out ? 1 : -1;
      const quad: Array<[THREE.Vector2, number, THREE.Vector2]> = out
        ? [[from.at, low, from.normals[1]], [from.at, high, from.normals[1]], [to.at, high, to.normals[0]], [from.at, low, from.normals[1]], [to.at, high, to.normals[0]], [to.at, low, to.normals[0]]]
        : [[from.at, low, from.normals[1]], [to.at, high, to.normals[0]], [from.at, high, from.normals[1]], [from.at, low, from.normals[1]], [to.at, low, to.normals[0]], [to.at, high, to.normals[0]]];
      for (const [at, y, normal] of quad) add(at.x, y, at.y, sign * normal.x, 0, sign * normal.y);
    });
  }
  const ring = [...outside, ...opening].map((point) => point.at);
  for (const [a, b, c] of THREE.ShapeUtils.triangulateShape(outside.map((point) => point.at), [opening.map((point) => point.at)])) {
    const [p, q, r] = [ring[a], ring[b], ring[c]];
    // Turned so that the top faces up and the bottom down, whichever way the triangulation wound it.
    const facesDown = (q.x - p.x) * (r.y - p.y) - (q.y - p.y) * (r.x - p.x) > 0;
    const [second, third] = facesDown ? [r, q] : [q, r];
    for (const point of [p, second, third]) add(point.x, high, point.y, 0, 1, 0);
    for (const point of [p, third, second]) add(point.x, low, point.y, 0, -1, 0);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}

export function createBoxFrameGeometry(width: number, height: number, depth: number, frame: BoxFrame, roundedBoxQuality?: number): THREE.BufferGeometry {
  const arcSteps = (radius: number) => boxFrameArcSteps(radius, frame, roundedBoxQuality);
  if (boxFrameIsThinTube(width, depth, frame)) return createThinTubeGeometry(width, height, depth, frame, arcSteps);
  // The slabs along one direction: three with the opening's in the middle, or one whole slab where the opening is 0,
  // so no face is drawn inside the body where a cut of no width would be.
  type Slab = { from: number; to: number; middle: boolean };
  const slabs = (size: number, opening: number): Slab[] => opening > 0
    ? [{ from: -size / 2, to: -opening / 2, middle: false }, { from: -opening / 2, to: opening / 2, middle: true }, { from: opening / 2, to: size / 2, middle: false }]
    : [{ from: -size / 2, to: size / 2, middle: false }];
  const xs = slabs(width, frame.x);
  const ys = slabs(height, frame.z);
  const zs = slabs(depth, frame.y);
  const solid = (i: number, j: number, k: number) => {
    if (i < 0 || j < 0 || k < 0 || i >= xs.length || j >= ys.length || k >= zs.length) return false;
    return (xs[i].middle ? 1 : 0) + (ys[j].middle ? 1 : 0) + (zs[k].middle ? 1 : 0) <= 1;
  };
  const positions: number[] = [];
  const normals: number[] = [];
  type V = [number, number, number];
  // A triangle facing `outward`: turned round if it was wound the other way.
  const triangle = (a: V, b: V, c: V, na: V, nb: V, nc: V, outward: V) => {
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const facing = (u[1] * v[2] - u[2] * v[1]) * outward[0] + (u[2] * v[0] - u[0] * v[2]) * outward[1] + (u[0] * v[1] - u[1] * v[0]) * outward[2];
    const order: Array<[V, V]> = facing >= 0 ? [[a, na], [b, nb], [c, nc]] : [[a, na], [c, nc], [b, nb]];
    for (const [point, normal] of order) {
      positions.push(...point);
      normals.push(...normal);
    }
  };
  const radii = frame.radii ?? [0, 0, 0, 0];
  const corners = [{ sx: -1, sz: -1, start: Math.PI }, { sx: 1, sz: -1, start: 1.5 * Math.PI }, { sx: 1, sz: 1, start: 0 }, { sx: -1, sz: 1, start: 0.5 * Math.PI }];
  type Edge = { a: [number, number]; b: [number, number]; side?: [number, number]; na: [number, number]; nb: [number, number]; covered?: boolean };
  // The opening from above, and the rounding of its corners: in each of its corners, at a height the cuts from the
  // front and the side leave alone, a sliver stays between the two sides and the arc.
  const inner = frame.innerRadii;
  const centreI = xs.findIndex((slab) => slab.middle);
  const centreK = zs.findIndex((slab) => slab.middle);
  const roundedCentre = (i: number, j: number, k: number) => Boolean(inner) && i === centreI && k === centreK && j >= 0 && j < ys.length && !ys[j].middle;
  const cornerIndex = (sx: number, sz: number) => (sz < 0 ? (sx < 0 ? 0 : 1) : (sx > 0 ? 2 : 3));
  // A side facing the opening from above is split where the slivers in its two corners end; those ends have no wall.
  const splitAtSlivers = (edge: Edge, i: number, j: number, k: number): Edge[] => {
    if (!edge.side || !inner) return [edge];
    const [dx, dz] = edge.side;
    if (!roundedCentre(i + dx, j, k + dz)) return [edge];
    const alongZ = dx !== 0;
    const half = alongZ ? frame.y / 2 : frame.x / 2;
    const low = -half + (alongZ ? inner[cornerIndex(-dx, -1)] : inner[cornerIndex(-1, -dz)]);
    const high = half - (alongZ ? inner[cornerIndex(-dx, 1)] : inner[cornerIndex(1, -dz)]);
    const at = (point: [number, number]) => (alongZ ? point[1] : point[0]);
    const from = at(edge.a);
    const to = at(edge.b);
    const cuts = [low, high].filter((value) => value > Math.min(from, to) + 1e-9 && value < Math.max(from, to) - 1e-9).sort((p, q) => (to > from ? p - q : q - p));
    const values = [from, ...cuts, to];
    const point = (value: number): [number, number] => (alongZ ? [edge.a[0], value] : [value, edge.a[1]]);
    const pieces: Edge[] = [];
    for (let n = 0; n + 1 < values.length; n += 1) {
      if (Math.abs(values[n + 1] - values[n]) < 1e-9) continue;
      const middle = (values[n] + values[n + 1]) / 2;
      pieces.push({ ...edge, a: point(values[n]), b: point(values[n + 1]), covered: middle < low || middle > high });
    }
    return pieces;
  };
  for (let i = 0; i < xs.length; i += 1) {
    for (let j = 0; j < ys.length; j += 1) {
      for (let k = 0; k < zs.length; k += 1) {
        if (!solid(i, j, k)) continue;
        const [x0, x1, y0, y1, z0, z1] = [xs[i].from, xs[i].to, ys[j].from, ys[j].to, zs[k].from, zs[k].to];
        // The footprint seen from above, corner by corner; an outer corner of the box with a rounding becomes an arc.
        const outline: Array<{ point: [number, number]; normal?: [number, number] }> = [];
        corners.forEach((corner, index) => {
          const px = corner.sx < 0 ? x0 : x1;
          const pz = corner.sz < 0 ? z0 : z1;
          const onBoxCorner = Math.abs(px - corner.sx * width / 2) < 1e-9 && Math.abs(pz - corner.sz * depth / 2) < 1e-9;
          const radius = onBoxCorner ? Math.min(radii[index], x1 - x0, z1 - z0) : 0;
          if (radius <= 1e-6) {
            outline.push({ point: [px, pz] });
            return;
          }
          const cx = px - corner.sx * radius;
          const cz = pz - corner.sz * radius;
          const steps = arcSteps(radius);
          for (let step = 0; step <= steps; step += 1) {
            const angle = corner.start + (step / steps) * (Math.PI / 2);
            outline.push({ point: [cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)], normal: [Math.cos(angle), Math.sin(angle)] });
          }
        });
        const edges: Edge[] = [];
        for (let at = 0; at < outline.length; at += 1) {
          const from = outline[at];
          const to = outline[(at + 1) % outline.length];
          if (Math.hypot(to.point[0] - from.point[0], to.point[1] - from.point[1]) < 1e-9) continue;
          if (from.normal && to.normal && Math.abs(from.normal[0] * to.normal[1] - from.normal[1] * to.normal[0]) > 1e-9) {
            edges.push({ a: from.point, b: to.point, na: from.normal, nb: to.normal });
            continue;
          }
          // A straight side: which of the four it lies on.
          const mx = (from.point[0] + to.point[0]) / 2;
          const mz = (from.point[1] + to.point[1]) / 2;
          const side: [number, number] = Math.abs(from.point[0] - to.point[0]) < 1e-9
            ? [mx > (x0 + x1) / 2 ? 1 : -1, 0]
            : [0, mz > (z0 + z1) / 2 ? 1 : -1];
          edges.push(...splitAtSlivers({ a: from.point, b: to.point, side, na: side, nb: side }, i, j, k));
        }
        for (const edge of edges) {
          if (edge.covered) continue;
          if (edge.side) {
            const [dx, dz] = edge.side;
            if (solid(i + dx, j, k + dz)) continue;
          }
          const a0: V = [edge.a[0], y0, edge.a[1]];
          const a1: V = [edge.a[0], y1, edge.a[1]];
          const b0: V = [edge.b[0], y0, edge.b[1]];
          const b1: V = [edge.b[0], y1, edge.b[1]];
          const na: V = [edge.na[0], 0, edge.na[1]];
          const nb: V = [edge.nb[0], 0, edge.nb[1]];
          const outward: V = [(edge.na[0] + edge.nb[0]) / 2, 0, (edge.na[1] + edge.nb[1]) / 2];
          triangle(a0, b0, b1, na, nb, nb, outward);
          triangle(a0, b1, a1, na, nb, na, outward);
        }
        // Top and bottom: a fan from the middle of the footprint, which is convex.
        const mid: [number, number] = [(x0 + x1) / 2, (z0 + z1) / 2];
        for (const [y, up, neighbour] of [[y1, 1, j + 1], [y0, -1, j - 1]] as const) {
          if (solid(i, neighbour, k)) continue;
          const n: V = [0, up, 0];
          for (const edge of edges) {
            triangle([mid[0], y, mid[1]], [edge.a[0], y, edge.a[1]], [edge.b[0], y, edge.b[1]], n, n, n, n);
          }
        }
      }
    }
  }
  // The slivers in the corners of the opening from above: the arc faces into the opening, the top and bottom are
  // drawn where the opening's corner ends (the box's top or bottom, or a cut from the front and the side).
  if (inner && centreI >= 0 && centreK >= 0) {
    for (let j = 0; j < ys.length; j += 1) {
      if (!roundedCentre(centreI, j, centreK)) continue;
      const [y0, y1] = [ys[j].from, ys[j].to];
      corners.forEach((corner, index) => {
        const radius = inner[index];
        if (!(radius > 1e-6)) return;
        const { sx, sz } = corner;
        const px = sx * frame.x / 2;
        const pz = sz * frame.y / 2;
        const cx = px - sx * radius;
        const cz = pz - sz * radius;
        const start = sx > 0 ? 0 : Math.PI;
        const sweep = (sz > 0 ? Math.PI / 2 : -Math.PI / 2) * (sx > 0 ? 1 : -1);
        const steps = arcSteps(radius);
        const arc: Array<[number, number]> = [];
        for (let step = 0; step <= steps; step += 1) {
          const angle = start + (step / steps) * sweep;
          arc.push([cx + radius * Math.cos(angle), cz + radius * Math.sin(angle)]);
        }
        for (let n = 0; n + 1 < arc.length; n += 1) {
          const [a, b] = [arc[n], arc[n + 1]];
          const na: V = [(cx - a[0]) / radius, 0, (cz - a[1]) / radius];
          const nb: V = [(cx - b[0]) / radius, 0, (cz - b[1]) / radius];
          const outward: V = [(na[0] + nb[0]) / 2, 0, (na[2] + nb[2]) / 2];
          triangle([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], na, nb, nb, outward);
          triangle([a[0], y0, a[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], na, nb, na, outward);
        }
        for (const [y, up, neighbour] of [[y1, 1, j + 1], [y0, -1, j - 1]] as const) {
          if (roundedCentre(centreI, neighbour, centreK)) continue;
          const n: V = [0, up, 0];
          for (let m = 0; m + 1 < arc.length; m += 1) {
            triangle([px, y, pz], [arc[m][0], y, arc[m][1]], [arc[m + 1][0], y, arc[m + 1][1]], n, n, n, n);
          }
        }
      });
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
