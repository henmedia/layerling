import * as THREE from "three";
import { addPrismAlongX, arcPoints, IndexedMesh, type ProfilePoint } from "@/lib/enclosureMesh";
import {
  DEFAULT_LID_LATCH_GRIP,
  DEFAULT_LID_LATCH_WIDTH,
  lidLatchClipProfile,
  lidLatchMeasures,
  MAX_LID_LATCH_GRIP,
  MAX_LID_LATCH_WIDTH,
  MIN_LID_LATCH_GRIP,
  MIN_LID_LATCH_WIDTH,
  type LidLatchMeasures,
} from "@/lib/lidLatch";
import { MAX_LATCH_SPACING } from "@/lib/shapeSettingLimits";
import type { WorkplaneShape } from "@/types/layerling";

export { MAX_LATCH_SPACING } from "@/lib/shapeSettingLimits";

/*
 * The latch as a shape of its own (Discussion #2063): the lid tool's clip latch, like those on a camera battery box, to
 * put on any box, lid or case, so nobody has to build a box with latches only to cut them off. It is made of the same
 * measures as the lid tool's (`lidLatch.ts`), so a clip printed for one fits the other when its width and grip are the
 * same.
 *
 * It stands as it sits on a wall, the lid on top: x runs along the wall, y up and z out of it, the wall at the back
 * (least z). The body's pin sits low between two cheeks, the lid's pin high between two more, the cheeks running into
 * the wall on a 45 degree slope so they print on an upright wall without support; the lid's are the body's turned
 * over, for a lid that prints upside down. With "Both" the clip is shown closed over both pins, with the play it has,
 * so the three are separate bodies: Separate Parts splits them, each pin with its two cheeks one body. "Pins" leaves the clip out, to group with a box and its
 * lid. "Clip" is the clip alone, lying on its side as it prints.
 */

export type LatchPart = "both" | "pins" | "clip";
export const LATCH_PARTS: readonly LatchPart[] = ["both", "pins", "clip"];

export function normalizeLatchPart(value: unknown): LatchPart {
  return value === "pins" || value === "clip" ? value : "both";
}

export type LatchFields = {
  latchPart?: LatchPart;
  /** The clip's width along the wall, mm. */
  latchWidth?: number;
  /** How hard the clip grips its pins, mm (see `lidLatch.ts`). */
  latchGrip?: number;
  /** How far apart the two pins' middles are, mm: the clip's length between its sockets. */
  latchSpacing?: number;
  /**
   * The pins alone fill their box and stand on its bottom. A design saved before this has none of it: its pins keep the
   * box they had, with the room of the clip they leave out, so they stay the size and in the place they were.
   */
  latchPinsFitBox?: boolean;
};

export type LatchPlan = {
  part: LatchPart;
  measures: LidLatchMeasures;
  /** The least spacing: the two sockets' outsides and a little room between them. */
  minSpacing: number;
  /** The body's pin's middle and the lid's, up from the bottom of the shape (for the clip alone, along it from its tab's end). */
  bodyPin: number;
  lidPin: number;
  /** How far the cheeks reach along the wall above or below their pin before they meet it. */
  cheekRun: number;
  /** The clip's profile's reach out of the wall: the least (it may tuck a hair behind the pins' cheeks) and the most. */
  clipNear: number;
  clipFar: number;
  /** The shape's own box at its true size. */
  width: number;
  depth: number;
  height: number;
};

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function finite(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

export function latchPlan(shape: LatchFields): LatchPlan {
  const part = normalizeLatchPart(shape.latchPart);
  const measures0 = lidLatchMeasures(
    finite(shape.latchWidth) ? shape.latchWidth : DEFAULT_LID_LATCH_WIDTH,
    finite(shape.latchGrip) ? shape.latchGrip : DEFAULT_LID_LATCH_GRIP,
  );
  const minSpacing = measures0.spacing;
  const spacing = clamp(finite(shape.latchSpacing) ? shape.latchSpacing : minSpacing, minSpacing, MAX_LATCH_SPACING);
  const measures = { ...measures0, spacing };
  const { rim, tab, reach, cheekRadius } = measures;
  // The cheeks meet the wall on a 45 degree slope from their round end, as in the lid tool.
  const cheekRun = reach + cheekRadius * Math.SQRT2;
  const profile = lidLatchClipProfile(measures);
  const clipNear = Math.min(0, ...profile.map(([, n]) => n));
  if (part === "clip") {
    // Lying on its side: x along the clip, from the tab's end to the lid's socket, z out of the wall as it would be.
    const clipLow = Math.min(...profile.map(([v]) => v));
    const clipHigh = Math.max(...profile.map(([v]) => v));
    const clipIn = Math.min(...profile.map(([, n]) => n));
    const clipOut = Math.max(...profile.map(([, n]) => n));
    return { part, measures, minSpacing, bodyPin: -clipLow, lidPin: spacing - clipLow, cheekRun, clipNear: clipIn, clipFar: clipOut, width: clipHigh - clipLow, depth: clipOut - clipIn, height: measures.width };
  }
  if (part === "pins" && shape.latchPinsFitBox === true) {
    // No clip, so no room for its tab below the body's pin, nor for what it takes before and behind the cheeks.
    const lidPin = cheekRun + spacing;
    const depth = reach + cheekRadius;
    return { part, measures, minSpacing, bodyPin: cheekRun, lidPin, cheekRun, clipNear: 0, clipFar: depth, width: measures.span, depth, height: lidPin + cheekRun };
  }
  const clipFar = Math.max(...profile.map(([, n]) => n), reach + cheekRadius);
  const bodyPin = Math.max(rim + tab, cheekRun);
  const lidPin = bodyPin + spacing;
  return { part, measures, minSpacing, bodyPin, lidPin, cheekRun, clipNear, clipFar, width: measures.span, depth: clipFar - clipNear, height: lidPin + cheekRun };
}

/** The box a latch with these settings takes, to keep the shape's size with its settings. */
export function latchBox(shape: LatchFields) {
  const plan = latchPlan(shape);
  return { width: plan.width, depth: plan.depth, height: plan.height };
}

/** A latch built from its settings, not one an operation turned into a mesh or an exact body of its own. */
export function isParametricLatch(shape: Pick<WorkplaneShape, "kind" | "importedMesh" | "cadBrep" | "groupedShapes">) {
  return shape.kind === "latch" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/** Inverse of `lidLatchMeasures(width).span`: clip width whose cheeks span `span` along the wall. */
function latchWidthForSpan(span: number) {
  // w in [6, 10] -> cheek = 2, span = w + 4.8; w in [10, 20] -> cheek = 0.2*w, span = 1.4*w + 0.8; w in [20, 30] -> cheek = 4, span = w + 8.8.
  const raw = span <= 14.8 ? span - 4.8 : span <= 28.8 ? (span - 0.8) / 1.4 : span - 8.8;
  return clamp(raw, MIN_LID_LATCH_WIDTH, MAX_LID_LATCH_WIDTH);
}

/**
 * Converts a box resize into latch settings (`latchWidth` and `latchSpacing`) and the exact `latchBox` they produce,
 * leaving depth fixed so pins, cheeks and clip sockets stay round and preserve their play.
 */
export function latchFromSize(
  shape: LatchFields & { width?: number; depth?: number; height?: number },
  next: { width?: number; depth?: number; height?: number },
): LatchFields & { width: number; depth: number; height: number; size: number } {
  const current = latchPlan(shape);
  const prevW = finite(shape.width) ? shape.width : current.width;
  const prevH = finite(shape.height) ? shape.height : current.height;
  const widthChanged = finite(next.width) && Math.abs(next.width - prevW) > 1e-6;
  const heightChanged = finite(next.height) && Math.abs(next.height - prevH) > 1e-6;

  let latchWidth = current.measures.width;
  if (current.part === "clip") {
    if (heightChanged) latchWidth = clamp(next.height as number, MIN_LID_LATCH_WIDTH, MAX_LID_LATCH_WIDTH);
  } else if (widthChanged) {
    latchWidth = latchWidthForSpan(next.width as number);
  }
  const basePlan = latchPlan({ ...shape, latchWidth });
  let latchSpacing = basePlan.measures.spacing;
  if (current.part === "clip") {
    if (widthChanged) {
      const extraWidth = basePlan.width - basePlan.measures.spacing;
      latchSpacing = clamp((next.width as number) - extraWidth, basePlan.minSpacing, MAX_LATCH_SPACING);
    }
  } else if (heightChanged) {
    const extraHeight = basePlan.height - basePlan.measures.spacing;
    latchSpacing = clamp((next.height as number) - extraHeight, basePlan.minSpacing, MAX_LATCH_SPACING);
  }
  const resolved = latchPlan({ ...shape, latchWidth, latchSpacing });
  return {
    latchWidth: resolved.measures.width,
    latchSpacing: resolved.measures.spacing,
    width: resolved.width,
    depth: resolved.depth,
    height: resolved.height,
    size: Math.max(resolved.width, resolved.depth),
  };
}

/** Resize hook shared with `pulleySizedPatch`: maps a box pull onto `latchWidth` / `latchSpacing` and `latchBox`. */
export function latchSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (!isParametricLatch(shape) || (patch.width === undefined && patch.depth === undefined && patch.height === undefined)) return patch;
  return { ...patch, ...latchFromSize(shape, patch) };
}

export type LatchPlacement = LatchFields & {
  x: number;
  z: number;
  elevation?: number;
  width: number;
  depth?: number;
  height: number;
  rotation?: number;
  rotationX?: number;
  rotationZ?: number;
  mirrorX?: boolean;
  mirrorY?: boolean;
  mirrorZ?: boolean;
};

/**
 * What a change of the latch's part to `part` sets, the box not among it: the part, the pins filling their box, and the
 * place that leaves the pins where they are when the clip is left out or comes back, as the box is another one then. An
 * upright latch standing on the plate goes on standing on it.
 */
export function latchPartSwitch(shape: LatchPlacement, changes: LatchFields & { latchPart: LatchPart }): LatchFields & Partial<Pick<LatchPlacement, "x" | "z" | "elevation">> {
  const before = latchPlan(shape);
  const patch = { ...changes, latchPinsFitBox: true };
  const after = latchPlan({ ...shape, ...patch });
  if (after.part === before.part) return changes;
  if (after.part === "clip" || before.part === "clip") return patch;
  // The body's pin at the wall, from the middle of the box, which the editor turns and mirrors a shape about.
  const depth = shape.depth ?? before.depth;
  const along = new THREE.Vector3(
    0,
    before.bodyPin * (shape.height / before.height) - shape.height / 2 - (after.bodyPin - after.height / 2),
    -before.clipNear * (depth / before.depth) - depth / 2 - (-after.clipNear - after.depth / 2),
  );
  along.multiply(new THREE.Vector3(1, shape.mirrorY ? -1 : 1, shape.mirrorZ ? -1 : 1));
  along.applyEuler(new THREE.Euler(THREE.MathUtils.degToRad(shape.rotationX ?? 0), THREE.MathUtils.degToRad(shape.rotation ?? 0), THREE.MathUtils.degToRad(shape.rotationZ ?? 0), "XYZ"));
  const near = (value: number) => (Math.abs(value) < 0.0005 ? 0 : value);
  const elevation = shape.elevation ?? 0;
  const standing = Math.abs(elevation) < 0.0005 && !shape.mirrorY && Math.abs(shape.rotationX ?? 0) < 1e-6 && Math.abs(shape.rotationZ ?? 0) < 1e-6;
  return {
    ...patch,
    x: near(shape.x + along.x),
    z: near(shape.z + along.z),
    elevation: standing ? elevation : near(elevation + shape.height / 2 + along.y - after.height / 2),
  };
}

/** A circle's outline, `u` out of the wall and `v` up, anticlockwise. */
function circle(u: number, v: number, radius: number, steps = 32): ProfilePoint[] {
  return arcPoints({ u, v }, radius, 0, Math.PI * 2, steps).slice(0, steps);
}

/**
 * A cheek's side outline: round about its pin on the outside, flat along the wall's face towards the other pin, and
 * running into the wall at 45 degrees on the side away from it (`way` -1 below the body's pin, 1 above the lid's), as
 * the lid tool's cheeks do.
 */
export function latchCheekOutline(measures: LidLatchMeasures, pin: number, way: -1 | 1, back: number): ProfilePoint[] {
  const { reach, cheekRadius } = measures;
  const run = reach + cheekRadius * Math.SQRT2;
  const points: ProfilePoint[] = [
    { u: back, v: pin - way * cheekRadius },
    // From the point nearest the other pin round the outside to where the 45 degree slope leaves the circle.
    ...arcPoints({ u: reach, v: pin }, cheekRadius, (-way * Math.PI) / 2, (way * Math.PI) / 4, 16),
    { u: back, v: pin + way * run },
  ];
  return points.filter((p, i, all) => i === 0 || Math.hypot(p.u - all[i - 1].u, p.v - all[i - 1].v) > 1e-6);
}

/** Moves every point of the mesh from `start` on. */
function shift(mesh: IndexedMesh, start: number, dx: number, dy: number, dz: number) {
  for (let i = start * 3; i < mesh.positions.length; i += 3) {
    mesh.positions[i] += dx;
    mesh.positions[i + 1] += dy;
    mesh.positions[i + 2] += dz;
  }
}

/**
 * One pin with its two cheeks, centred on x = 0, the wall at u = `back`, as one closed body: the pin runs from one
 * cheek's inner face to the other's, and those faces have the pin's circle as a hole, so every edge is shared and
 * Separate Parts keeps the pin and its cheeks together (#2112). Pieces that only overlapped would stay three bodies.
 */
function addPinMount(mesh: IndexedMesh, measures: LidLatchMeasures, pin: number, way: -1 | 1, back: number) {
  const inside = measures.width / 2 + measures.sidePlay;
  const outside = inside + measures.cheek;
  const cheek = latchCheekOutline(measures, pin, way, back);
  const hole = circle(measures.reach, pin, measures.pin);
  const flatCheek = cheek.map((p) => new THREE.Vector2(p.u, p.v));
  const flatHole = hole.map((p) => new THREE.Vector2(p.u, p.v));
  const ends: number[][] = [];
  for (const sign of [-1, 1]) {
    const outer = cheek.map((p) => mesh.point(sign * outside, p.v, p.u));
    const inner = cheek.map((p) => mesh.point(sign * inside, p.v, p.u));
    const innerHole = hole.map((p) => mesh.point(sign * inside, p.v, p.u));
    // The cheek's outer face is whole; its inner face has the pin's end as a hole, where the pin's wall starts.
    THREE.ShapeUtils.triangulateShape(flatCheek, []).forEach(([a, b, c]) => mesh.tri(outer[a], outer[b], outer[c]));
    const withHole = [...inner, ...innerHole];
    THREE.ShapeUtils.triangulateShape(flatCheek, [flatHole]).forEach(([a, b, c]) => mesh.tri(withHole[a], withHole[b], withHole[c]));
    for (let i = 0; i < cheek.length; i += 1) {
      const j = (i + 1) % cheek.length;
      mesh.quad(outer[i], outer[j], inner[j], inner[i]);
    }
    ends.push(innerHole);
  }
  // The pin's wall from one cheek's inner face to the other's. The faces are turned outward afterwards by `orient`.
  for (let i = 0; i < hole.length; i += 1) {
    const j = (i + 1) % hole.length;
    mesh.quad(ends[0][i], ends[0][j], ends[1][j], ends[1][i]);
  }
}

export function latchMesh(shape: LatchFields) {
  const plan = latchPlan(shape);
  const { measures, part } = plan;
  const mesh = new IndexedMesh();
  // The clip's profile: v from the body's pin up, n out of the wall.
  const clip: ProfilePoint[] = lidLatchClipProfile(measures).map(([v, n]) => ({ u: n, v }));
  if (part === "clip") {
    // Drawn along x as it stands, then laid on its side: along becomes up, up becomes along.
    addPrismAlongX(mesh, clip, measures.width);
    const p = mesh.positions;
    for (let i = 0; i < p.length; i += 3) {
      const along = p[i];
      p[i] = p[i + 1] + plan.bodyPin - plan.width / 2;
      p[i + 1] = along + measures.width / 2;
      p[i + 2] -= plan.clipNear + plan.depth / 2;
    }
    mesh.orient();
    return { mesh, plan };
  }
  // The wall at the back: the clip may come a hair nearer the wall than the cheeks' backs.
  const back = 0;
  addPinMount(mesh, measures, plan.bodyPin, -1, back);
  addPinMount(mesh, measures, plan.lidPin, 1, back);
  if (part === "both") {
    const start = mesh.positions.length / 3;
    addPrismAlongX(mesh, clip, measures.width);
    shift(mesh, start, 0, plan.bodyPin, 0);
  }
  // Centred in depth like every shape: the back of the box at -depth/2.
  for (let i = 2; i < mesh.positions.length; i += 3) mesh.positions[i] -= plan.clipNear + plan.depth / 2;
  mesh.orient();
  return { mesh, plan };
}

/** The latch's mesh, stretched to the shape's box should that differ from the latch's own size. */
export function createLatchGeometry(shape: LatchFields & { width: number; depth?: number; height: number }): THREE.BufferGeometry {
  const { mesh, plan } = latchMesh(shape);
  const geometry = mesh.geometry(30);
  const sx = shape.width > 0 ? shape.width / plan.width : 1;
  const sy = shape.height > 0 ? shape.height / plan.height : 1;
  const sz = (shape.depth ?? 0) > 0 ? (shape.depth as number) / plan.depth : 1;
  if (Math.abs(sx - 1) > 1e-6 || Math.abs(sy - 1) > 1e-6 || Math.abs(sz - 1) > 1e-6) {
    geometry.scale(sx, sy, sz);
    geometry.computeBoundingBox();
  }
  return geometry;
}

export { DEFAULT_LID_LATCH_GRIP as DEFAULT_LATCH_GRIP, DEFAULT_LID_LATCH_WIDTH as DEFAULT_LATCH_WIDTH };
export { MIN_LID_LATCH_WIDTH as MIN_LATCH_WIDTH, MAX_LID_LATCH_WIDTH as MAX_LATCH_WIDTH, MIN_LID_LATCH_GRIP as MIN_LATCH_GRIP, MAX_LID_LATCH_GRIP as MAX_LATCH_GRIP };
