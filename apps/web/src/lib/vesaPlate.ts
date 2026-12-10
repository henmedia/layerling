import * as THREE from "three";
import { toCreasedNormals } from "@/lib/creasedNormals";

/*
 * The VESA plate (Discussion #2590): a flat plate with the four holes of the VESA MIS-D (FDMI) mounting pattern, 75 x 75
 * or 100 x 100 mm centre to centre, for M4 screws. It lies flat as it prints: width (x) and depth (z) are the plate's,
 * the height (y) its thickness, and the holes go straight through. The holes sit on the exact pattern about the plate's
 * middle, whatever size the plate is; only the plate's size, the thickness, the hole diameter and the corner radius are
 * the user's to set.
 */

export const VESA_SPACINGS = [75, 100] as const;
export type VesaSpacing = (typeof VESA_SPACINGS)[number];
export const DEFAULT_VESA_SPACING: VesaSpacing = 75;
/** M4 screws with room for the print: 4.5 mm (an assumption; the inspector offers other diameters). */
export const DEFAULT_VESA_HOLE = 4.5;
export const MIN_VESA_HOLE = 2;
export const MAX_VESA_HOLE = 10;
export const DEFAULT_VESA_THICKNESS = 5;
export const MIN_VESA_THICKNESS = 1;
export const MAX_VESA_THICKNESS = 30;
export const DEFAULT_VESA_CORNER = 5;
/** Solid plate kept between a hole and the plate's edge, in mm. */
export const MIN_VESA_EDGE = 2;
/** A new plate reaches this far past the outer holes' centres: 95 x 95 mm for the 75 pattern, 120 x 120 mm for the 100 one. */
export const VESA_DEFAULT_MARGIN = 10;
/** The screw sizes the inspector names next to the diameter: M4 is what the standard asks for, M5 and M3 are the neighbours. */
export const VESA_HOLE_PRESETS = [
  { screw: "M3", hole: 3.4 },
  { screw: "M4", hole: 4.5 },
  { screw: "M5", hole: 5.5 },
] as const;

/** The sides of the hole's polygon in the display mesh; a multiple of 4 puts a vertex on each axis, so its middle is exact. */
const HOLE_SEGMENTS = 48;
/** The straight pieces that draw a quarter circle of a rounded corner in the display mesh. */
const CORNER_SEGMENTS = 12;

export type VesaFields = { vesaSpacing?: number; vesaHole?: number; vesaCorner?: number };
export type VesaPoint = { x: number; z: number };

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

/** 75 or 100: anything else is the standard 75 pattern. */
export function normalizeVesaSpacing(value: unknown): VesaSpacing {
  return finite(value) && Math.abs(value - 100) < 1e-6 ? 100 : DEFAULT_VESA_SPACING;
}

/** A hole pattern asked for from outside (an MCP request): 75 or 100 mm, anything else is refused; undefined when not asked for. */
export function requestedVesaSpacing(value: unknown): 75 | 100 | undefined {
  if (value === undefined) return undefined;
  if (value === 75 || value === 100) return value;
  throw new Error("vesaSpacing must be 75 or 100 (mm between the four holes, centre to centre)");
}

export function normalizeVesaHole(value: unknown) {
  return clamp(finite(value) ? value : DEFAULT_VESA_HOLE, MIN_VESA_HOLE, MAX_VESA_HOLE);
}

export function normalizeVesaThickness(value: unknown) {
  return clamp(finite(value) ? value : DEFAULT_VESA_THICKNESS, MIN_VESA_THICKNESS, MAX_VESA_THICKNESS);
}

/** The plate's smallest side that still holds the four holes with MIN_VESA_EDGE of plate round each. */
export function vesaMinSize(spacing: number, hole: number) {
  return spacing + hole + 2 * MIN_VESA_EDGE;
}

/** The size a new plate of this pattern starts at. */
export function vesaDefaultSize(spacing: number) {
  const side = normalizeVesaSpacing(spacing) + 2 * VESA_DEFAULT_MARGIN;
  return { width: side, depth: side };
}

/** The four centres, in the order back left, back right, front right, front left (x right, z to the front). */
export function vesaHoleCenters(spacing: number): VesaPoint[] {
  const half = spacing / 2;
  return [
    { x: -half, z: -half },
    { x: half, z: -half },
    { x: half, z: half },
    { x: -half, z: half },
  ];
}

/**
 * How much of a corner's rounding the plate takes: no more than half the shorter side, and so that a hole keeps
 * MIN_VESA_EDGE of plate to the rounded corner next to it.
 */
export function maxVesaCorner(width: number, depth: number, spacing: number, hole: number) {
  const limit = Math.max(0, Math.min(width, depth) / 2);
  // A plate too small for its holes is built closed: nothing to keep clear, only the half side limits the corner.
  if (width < vesaMinSize(spacing, hole) - 1e-9 || depth < vesaMinSize(spacing, hole) - 1e-9) return limit;
  const reachX = (width - spacing) / 2;
  const reachZ = (depth - spacing) / 2;
  const radius = hole / 2;
  // The corner arc only comes near a hole once it reaches past the hole's centre on both axes.
  const wallAt = (corner: number) => (corner > reachX && corner > reachZ ? corner - Math.hypot(corner - reachX, corner - reachZ) : Math.min(reachX, reachZ)) - radius;
  if (wallAt(limit) >= MIN_VESA_EDGE) return limit;
  let low = 0;
  let high = limit;
  for (let step = 0; step < 40; step += 1) {
    const middle = (low + high) / 2;
    if (wallAt(middle) >= MIN_VESA_EDGE) low = middle;
    else high = middle;
  }
  return low;
}

export function normalizeVesaCorner(value: unknown, width: number, depth: number, spacing: number, hole: number) {
  return clamp(finite(value) ? value : DEFAULT_VESA_CORNER, 0, maxVesaCorner(width, depth, spacing, hole));
}

export type VesaLayout = {
  width: number;
  depth: number;
  spacing: VesaSpacing;
  hole: number;
  corner: number;
  /** The smallest width and depth that hold the holes. */
  minSize: number;
  /** False when the plate is too small for its holes: it is then built closed, without them. */
  fits: boolean;
  holes: VesaPoint[];
};

export function vesaLayout(width: number, depth: number, fields: VesaFields): VesaLayout {
  const safeWidth = Math.max(0.01, finite(width) ? width : 0);
  const safeDepth = Math.max(0.01, finite(depth) ? depth : 0);
  const spacing = normalizeVesaSpacing(fields.vesaSpacing);
  const hole = normalizeVesaHole(fields.vesaHole);
  const minSize = vesaMinSize(spacing, hole);
  const fits = safeWidth >= minSize - 1e-9 && safeDepth >= minSize - 1e-9;
  const corner = normalizeVesaCorner(fields.vesaCorner, safeWidth, safeDepth, spacing, hole);
  return { width: safeWidth, depth: safeDepth, spacing, hole, corner, minSize, fits, holes: fits ? vesaHoleCenters(spacing) : [] };
}

/** The plate's outline, counter-clockwise seen with x to the right and z down the page, as a polygon. */
export function vesaOuterOutline(width: number, depth: number, corner: number): VesaPoint[] {
  const hw = width / 2;
  const hd = depth / 2;
  if (corner <= 1e-4) return [{ x: -hw, z: -hd }, { x: hw, z: -hd }, { x: hw, z: hd }, { x: -hw, z: hd }];
  const points: VesaPoint[] = [];
  // Each corner's arc, from the side that follows the previous corner to the side that leaves it.
  const corners = [
    { cx: hw - corner, cz: -hd + corner, from: -Math.PI / 2 },
    { cx: hw - corner, cz: hd - corner, from: 0 },
    { cx: -hw + corner, cz: hd - corner, from: Math.PI / 2 },
    { cx: -hw + corner, cz: -hd + corner, from: Math.PI },
  ];
  for (const { cx, cz, from } of corners) {
    for (let step = 0; step <= CORNER_SEGMENTS; step += 1) {
      const angle = from + (step / CORNER_SEGMENTS) * (Math.PI / 2);
      const point = { x: cx + corner * Math.cos(angle), z: cz + corner * Math.sin(angle) };
      // A corner as large as half the side ends where the next one starts: one vertex, not two on top of each other.
      const last = points[points.length - 1];
      if (!last || Math.hypot(point.x - last.x, point.z - last.z) > 1e-6) points.push(point);
    }
  }
  const first = points[0];
  const end = points[points.length - 1];
  if (points.length > 1 && Math.hypot(first.x - end.x, first.z - end.z) <= 1e-6) points.pop();
  return points;
}

function holeOutline(center: VesaPoint, diameter: number): VesaPoint[] {
  // Clockwise, against the plate's outline: material stays on the left of every loop.
  return Array.from({ length: HOLE_SEGMENTS }, (_, index) => {
    const angle = -(index / HOLE_SEGMENTS) * Math.PI * 2;
    return { x: center.x + (diameter / 2) * Math.cos(angle), z: center.z + (diameter / 2) * Math.sin(angle) };
  });
}

export type VesaGeometryOptions = VesaFields & { width: number; depth: number; height: number };

/** The plate as a closed body from y = 0 to y = height, centred in x and z, with its four holes through it. */
export function createVesaPlateGeometry(options: VesaGeometryOptions): THREE.BufferGeometry {
  const layout = vesaLayout(options.width, options.depth, options);
  const height = Math.max(0.001, finite(options.height) ? options.height : 0);
  const loops = [vesaOuterOutline(layout.width, layout.depth, layout.corner), ...layout.holes.map((center) => holeOutline(center, layout.hole))];
  const flat = loops.flat();
  const total = flat.length;
  const positions: number[] = [];
  flat.forEach((point) => positions.push(point.x, 0, point.z));
  flat.forEach((point) => positions.push(point.x, height, point.z));
  const indices: number[] = [];

  // Caps: a triangle seen from above runs one way or the other; each is set to face up (top) or down (bottom).
  const vectors = loops.map((loop) => loop.map((point) => new THREE.Vector2(point.x, point.z)));
  const triangles = THREE.ShapeUtils.triangulateShape(vectors[0], vectors.slice(1));
  for (const [a, b, c] of triangles) {
    const pa = flat[a];
    const pb = flat[b];
    const pc = flat[c];
    const crossing = (pb.x - pa.x) * (pc.z - pa.z) - (pb.z - pa.z) * (pc.x - pa.x);
    if (crossing > 0) {
      indices.push(total + a, total + c, total + b);
      indices.push(a, b, c);
    } else {
      indices.push(total + a, total + b, total + c);
      indices.push(a, c, b);
    }
  }

  // Walls: the outline runs counter-clockwise and every hole clockwise, so the wall of each edge faces away from the plate.
  let offset = 0;
  for (const loop of loops) {
    const count = loop.length;
    for (let i = 0; i < count; i += 1) {
      const next = offset + ((i + 1) % count);
      const here = offset + i;
      indices.push(here, total + next, next);
      indices.push(here, total + here, total + next);
    }
    offset += count;
  }

  const indexed = new THREE.BufferGeometry();
  indexed.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  indexed.setIndex(indices);
  const geometry = toCreasedNormals(indexed, THREE.MathUtils.degToRad(30));
  indexed.dispose();
  geometry.computeBoundingBox();
  return geometry;
}
