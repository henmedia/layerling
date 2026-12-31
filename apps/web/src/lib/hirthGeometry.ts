import * as THREE from "three";
import { shaftBore, shaftBoreCornerAngles, shaftBoreRadiusAt, shaftDiameterLimit, type ShaftBore, type ShaftBoreFields } from "@/lib/shaftBore";
import { MIN_HIRTH_TEETH, MAX_HIRTH_TEETH, MIN_HIRTH_TOOTH_HEIGHT, MIN_HIRTH_STEEP_FLANK, MAX_HIRTH_STEEP_FLANK } from "@/lib/shapeSettingLimits";

export { MIN_HIRTH_TEETH, MAX_HIRTH_TEETH, MIN_HIRTH_TOOTH_HEIGHT, MIN_HIRTH_STEEP_FLANK, MAX_HIRTH_STEEP_FLANK } from "@/lib/shapeSettingLimits";

/*
 * A Hirth joint (#1016): a disc whose top is a ring of V-shaped teeth running
 * out from the centre, so that two of them, the second turned over, lock into
 * each other at any multiple of one tooth.
 *
 * Every crest and every root is a straight line through one point on the axis,
 * `apexY` high, and every flank is the plane between a crest and the root next
 * to it - the teeth grow from nothing at the axis to `toothHeight` at the rim,
 * which is what centres the two halves on each other. The crests reach the
 * full height at the rim, the roots lie `toothHeight` lower there.
 *
 * The flanks are laid so that the joint is its own partner turned over front
 * to back (180 degrees about x): a crest at a quarter tooth past +x and a root
 * a quarter tooth before it, so that turn puts every crest of the one over a
 * root of the other. Built in the shape's own frame: y up from y = 0, centred
 * on x and z, angles from +x towards +z; an oval footprint stretches the
 * teeth, while the bore stays round.
 *
 * Saw teeth (Discussion #1320): with `hirthSteepFlank` one flank of every
 * tooth stands at that angle to the face at the rim, up to 90 degrees, and the
 * other takes the rest of the tooth, like a ratchet. The root then lies a
 * share `split` of a tooth past its crest instead of half a tooth, and the
 * crest (1 - split) / 2 of a tooth past +x, which keeps the joint its own
 * partner turned over. `hirthReverse` puts the steep flank on the other side.
 * A flank at 90 degrees is a step: a wall in the plane through the axis.
 */

export const DEFAULT_HIRTH_TEETH = 24;
export const DEFAULT_HIRTH_DIAMETER = 40;
export const DEFAULT_HIRTH_HEIGHT = 10;
export const DEFAULT_HIRTH_BORE = 10;
/** Material left under the roots at the rim, in mm. */
export const MIN_HIRTH_BASE = 0.4;
/** The narrowest ring between the bore and the outside, in mm. */
export const MIN_HIRTH_WALL = 1;
export const DEFAULT_HIRTH_STEEP_FLANK = 90;
/** A flank narrower than this share of a tooth is a step (a wall through the axis). */
const STEP_SPLIT = 1e-6;

export type HirthMeasures = {
  /** Half the width and half the depth: the rim. */
  rx: number;
  rz: number;
  height: number;
  teeth: number;
  /** Crest over root at the rim. */
  toothHeight: number;
  /** 0 for none; the round part of the bore, its clearance included. */
  boreRadius: number;
  /** The bore as it is cut, round or with the flats of a motor shaft (Discussion #2436); null for none. In mm, round on any rim. */
  bore: ShaftBore | null;
  /** Where every crest and root line meets the axis. */
  apexY: number;
  /** How far past its crest a tooth's root lies, as a share of one tooth: 0.5 for symmetric teeth, 0 or 1 for a step. */
  split: number;
};

type HirthSource = { teeth?: number; toothSize?: number; centerHoleSize?: number; hirthSteepFlank?: number; hirthReverse?: boolean; height: number } & ShaftBoreFields;

export function normalizeHirthTeeth(value?: number) {
  const teeth = Math.round(Number.isFinite(value) ? (value as number) : DEFAULT_HIRTH_TEETH);
  return Math.min(MAX_HIRTH_TEETH, Math.max(MIN_HIRTH_TEETH, teeth));
}

/** The tooth height at the rim that gives a right angle between the flanks there, to a tenth of a mm. */
export function hirthRightAngleToothHeight(width: number, depth: number, teeth: number) {
  const radius = Math.min(width, depth) / 2;
  return Math.max(MIN_HIRTH_TOOTH_HEIGHT, Math.round(((Math.PI * radius) / normalizeHirthTeeth(teeth)) * 10) / 10);
}

/** The roots may reach down to the bottom at the rim (Discussion #1320): the joint still holds together towards the axis. */
export function hirthToothHeightLimit(width: number, depth: number, height: number) {
  return Math.max(MIN_HIRTH_TOOTH_HEIGHT, Math.min(height, Math.min(width, depth) / 2));
}

/** A tooth height that leaves a base under the roots; missing means the right-angled teeth. */
export function normalizeHirthToothHeight(value: number | undefined, width: number, depth: number, height: number, teeth?: number) {
  const wanted = Number.isFinite(value) && (value as number) > 0 ? (value as number) : hirthRightAngleToothHeight(width, depth, normalizeHirthTeeth(teeth));
  return Math.min(hirthToothHeightLimit(width, depth, height), Math.max(MIN_HIRTH_TOOTH_HEIGHT, wanted));
}

export function hirthBoreLimit(width: number, depth: number) {
  return Math.max(0, Math.min(width, depth) - 2 * MIN_HIRTH_WALL);
}

/** The bore's diameter, 0 for none, within the ring the joint leaves. */
export function normalizeHirthBore(value: number | undefined, width: number, depth: number) {
  const wanted = Number.isFinite(value) ? Math.max(0, value as number) : DEFAULT_HIRTH_BORE;
  return Math.min(hirthBoreLimit(width, depth), wanted);
}

/** Saw teeth's steep flank in degrees, or undefined for symmetric teeth (also for 0 or less). */
export function normalizeHirthSteepFlank(value: number | undefined | null) {
  if (value === undefined || value === null || !Number.isFinite(value) || value <= 0) return undefined;
  return Math.min(MAX_HIRTH_STEEP_FLANK, Math.max(MIN_HIRTH_STEEP_FLANK, value));
}

/**
 * The share of a tooth from a crest to the next root, going from +x towards +z: 0.5 for symmetric teeth;
 * for saw teeth the steep flank's run at the rim over one tooth (0 for a step), or one less that with `reverse`.
 * A steep flank that would need more than half a tooth gives symmetric teeth.
 */
export function hirthSplit(width: number, depth: number, teeth: number, toothHeight: number, steepFlank?: number, reverse?: boolean) {
  const angle = normalizeHirthSteepFlank(steepFlank);
  if (angle === undefined) return 0.5;
  const pitch = (Math.PI * Math.max(0.01, Math.min(width, depth))) / normalizeHirthTeeth(teeth);
  const run = angle >= MAX_HIRTH_STEEP_FLANK ? 0 : toothHeight / Math.tan(THREE.MathUtils.degToRad(angle));
  let steep = Math.min(0.5, Math.max(0, run / pitch));
  if (steep < STEP_SPLIT) steep = 0;
  return reverse ? 1 - steep : steep;
}

/** Saw teeth's gentle flank: its angle to the face at the rim, in degrees (on a round joint). */
export function hirthGentleFlankAngle(width: number, depth: number, teeth: number, toothHeight: number, split: number) {
  const pitch = (Math.PI * Math.max(0.01, Math.min(width, depth))) / normalizeHirthTeeth(teeth);
  const run = Math.max(1e-9, Math.max(split, 1 - split) * pitch);
  return THREE.MathUtils.radToDeg(Math.atan2(toothHeight, run));
}

/** The angle between the two flanks of a tooth at the rim, in degrees (on a round joint). */
export function hirthFlankAngle(width: number, depth: number, teeth: number, toothHeight: number) {
  const radius = Math.min(width, depth) / 2;
  const halfPitch = (Math.PI * radius) / normalizeHirthTeeth(teeth);
  return THREE.MathUtils.radToDeg(2 * Math.atan2(halfPitch, Math.max(1e-9, toothHeight)));
}

export function hirthMeasures(shape: HirthSource, width: number, depth: number): HirthMeasures {
  const safeWidth = Math.max(0.01, Number.isFinite(width) ? width : 0.01);
  const safeDepth = Math.max(0.01, Number.isFinite(depth) ? depth : 0.01);
  const teeth = normalizeHirthTeeth(shape.teeth);
  const height = Math.max(MIN_HIRTH_BASE + MIN_HIRTH_TOOTH_HEIGHT, Number.isFinite(shape.height) ? shape.height : MIN_HIRTH_BASE + MIN_HIRTH_TOOTH_HEIGHT);
  const toothHeight = normalizeHirthToothHeight(shape.toothSize, safeWidth, safeDepth, height, teeth);
  // Round, or with the flats of a motor shaft (Discussion #2436), the clearance on top within the ring's limit.
  const boreLimit = hirthBoreLimit(safeWidth, safeDepth);
  const bore = shaftBore(Math.min(normalizeHirthBore(shape.centerHoleSize, safeWidth, safeDepth), shaftDiameterLimit(boreLimit, shape)), shape, boreLimit);
  return {
    rx: safeWidth / 2,
    rz: safeDepth / 2,
    height,
    teeth,
    toothHeight,
    boreRadius: bore?.radius ?? 0,
    bore,
    apexY: height - toothHeight / 2,
    split: hirthSplit(safeWidth, safeDepth, teeth, toothHeight, shape.hirthSteepFlank, shape.hirthReverse),
  };
}

/** Crests (1 - split) / 2 of a tooth past +x and every tooth on (a quarter for symmetric teeth), the roots `split` of a tooth after them. */
export function hirthCrestAngle(teeth: number, index: number, split = 0.5) {
  return ((index + (1 - split) / 2) * 2 * Math.PI) / teeth;
}

export function hirthRootAngle(teeth: number, index: number, split = 0.5) {
  return ((index + (1 - split) / 2 + split) * 2 * Math.PI) / teeth;
}

type Flank = { from: number; to: number; a: number; b: number };

/**
 * The flank planes in the unit frame (x / rx, z / rz): y = apexY + toothHeight / 2 * (a u + b v),
 * flank 2k from crest k to root k, flank 2k + 1 from root k to crest k + 1. A step has no plane
 * and is left out: the flanks beside it meet there, one at the crest's height, one at the root's.
 */
function flankCoefficients(teeth: number, split = 0.5) {
  const flanks: Flank[] = [];
  for (let index = 0; index < teeth; index += 1) {
    const crest = hirthCrestAngle(teeth, index, split);
    const root = hirthRootAngle(teeth, index, split);
    const next = hirthCrestAngle(teeth, index + 1, split);
    if (split > 0) flanks.push({ from: crest, to: root, ...throughTwo(crest, 1, root, -1) });
    if (split < 1) flanks.push({ from: root, to: next, ...throughTwo(root, -1, next, 1) });
  }
  return flanks;
}

/** a cos + b sin taking the values p at angle s and q at angle t. */
function throughTwo(s: number, p: number, t: number, q: number) {
  const det = Math.cos(s) * Math.sin(t) - Math.sin(s) * Math.cos(t);
  return { a: (p * Math.sin(t) - q * Math.sin(s)) / det, b: (q * Math.cos(s) - p * Math.cos(t)) / det };
}

/** Height of the toothed top over the point (x, z) of the shape's frame. */
export function hirthSurfaceY(measures: HirthMeasures, x: number, z: number) {
  const u = x / measures.rx;
  const v = z / measures.rz;
  const flanks = flankCoefficients(measures.teeth, measures.split);
  const start = flanks[0].from;
  let angle = Math.atan2(v, u) - start;
  angle = ((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI);
  const flank = flanks.find((candidate) => angle + start < candidate.to) ?? flanks[flanks.length - 1];
  return measures.apexY + (measures.toothHeight / 2) * (flank.a * u + flank.b * v);
}

/**
 * The display mesh: the flanks as planar strips between the bore and the rim,
 * each flank split into a few rays so the walls come round; the outer wall,
 * the bore's wall and the flat bottom. Normals are the flanks' own, and the
 * walls' radial ones, so the teeth shade flat and the walls round. Where saw
 * teeth step, a wall through the axis joins the two flanks, and the outer and
 * the bore's wall take the step's corner too, so the mesh stays closed.
 */
export function createHirthGeometry(width: number, height: number, depth: number, shape: Omit<HirthSource, "height">) {
  const measures = hirthMeasures({ ...shape, height }, width, depth);
  const { rx, rz, teeth, boreRadius, bore, apexY, toothHeight, split } = measures;
  const flanks = flankCoefficients(teeth, split);
  const shapedBore = bore?.flat ? bore : null;
  // At least 128 corners round the rim, two on every flank, and every crest and root among them.
  const raysFor = (flank: Flank) => Math.max(2, Math.ceil(((flank.to - flank.from) * 128) / (2 * Math.PI)));
  const positions: number[] = [];
  const normals: number[] = [];
  const rays: Array<{ flank: number; angle: number }> = [];
  flanks.forEach((flank, index) => {
    const count = raysFor(flank);
    for (let step = 0; step < count; step += 1) rays.push({ flank: index, angle: flank.from + ((flank.to - flank.from) * step) / count });
  });
  // A bore with flats (Discussion #2436) gets a ray through every corner, so its flats stay straight and its corners sharp.
  if (shapedBore) {
    const start = flanks[0].from;
    for (const corner of shaftBoreCornerAngles(shapedBore)) {
      // The corner's direction in the unit frame the rays are counted in.
      let angle = Math.atan2(Math.sin(corner) / rz, Math.cos(corner) / rx) - start;
      angle = (((angle % (2 * Math.PI)) + 2 * Math.PI) % (2 * Math.PI)) + start;
      // A ray already there, also across the seam where the turn starts again.
      if (rays.some((ray) => Math.abs(ray.angle - angle) < 1e-9 || Math.abs(ray.angle + 2 * Math.PI - angle) < 1e-9)) continue;
      const flank = flanks.findIndex((candidate) => angle >= candidate.from && angle < candidate.to);
      rays.push({ flank: flank >= 0 ? flank : flanks.length - 1, angle });
    }
    rays.sort((a, b) => a.angle - b.angle);
  }
  const surfaceY = (flank: number, u: number, v: number) => apexY + (toothHeight / 2) * (flanks[flank].a * u + flanks[flank].b * v);
  // A ray's points in the unit frame: on the rim, and where it crosses the round bore.
  const outer = (angle: number) => ({ u: Math.cos(angle), v: Math.sin(angle) });
  const inner = (angle: number) => {
    if (boreRadius <= 0) return { u: 0, v: 0 };
    // In mm the bore is round, or flat towards x where a flat lies.
    const reach = shapedBore ? shaftBoreRadiusAt(shapedBore, Math.atan2(rz * Math.sin(angle), rx * Math.cos(angle))) : boreRadius;
    const along = reach / Math.hypot(rx * Math.cos(angle), rz * Math.sin(angle));
    return { u: Math.cos(angle) * along, v: Math.sin(angle) * along };
  };
  const at = (point: { u: number; v: number }, y: number): [number, number, number] => [point.u * rx, y, point.v * rz];
  const rx2 = rx * rx;
  const rz2 = rz * rz;
  const flat = (a: [number, number, number], b: [number, number, number], c: [number, number, number], outward: [number, number, number]) => {
    const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
    const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
    let nx = aby * acz - abz * acy;
    let ny = abz * acx - abx * acz;
    let nz = abx * acy - aby * acx;
    const lenSq = nx * nx + ny * ny + nz * nz;
    if (lenSq < 1e-24) return;
    const flip = nx * outward[0] + ny * outward[1] + nz * outward[2] < 0;
    const invLen = (flip ? -1 : 1) / Math.sqrt(lenSq);
    nx *= invLen;
    ny *= invLen;
    nz *= invLen;
    if (flip) {
      positions.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
    } else {
      positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
    }
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
  };
  // Which flat of a bore with flats a piece of its wall between two bottom points lies on: 1 on the flat's
  // rotated +x direction, -1 on the opposite side, 0 on the round part. Both ends decide, so the round part's ends at a corner stay round.
  const flatRot = shapedBore?.flat?.rotation ?? 0;
  const flatCos = Math.cos(flatRot);
  const flatSin = Math.sin(flatRot);
  const flatSide = (b1: [number, number, number], b2: [number, number, number]) => {
    const flat = shapedBore?.flat;
    if (!flat) return 0;
    const p1 = b1[0] * flatCos + b1[2] * flatSin;
    const p2 = b2[0] * flatCos + b2[2] * flatSin;
    if (p1 >= flat.offset - 1e-6 && p2 >= flat.offset - 1e-6) return 1;
    if (flat.double && p1 <= -flat.offset + 1e-6 && p2 <= -flat.offset + 1e-6) return -1;
    return 0;
  };
  const pushRadial = (px: number, pz: number, sign: number, side: number) => {
    // The wall of a bore with flats faces in from the flat, or from the round part as a true circle.
    if (shapedBore && sign < 0) {
      if (side !== 0) {
        normals.push(-side * flatCos, 0, -side * flatSin);
        return;
      }
      const length = Math.hypot(px, pz);
      if (length > 1e-12) normals.push(-px / length, 0, -pz / length);
      else normals.push(0, 0, 0);
      return;
    }
    const nx = (px / rx2) * sign;
    const nz = (pz / rz2) * sign;
    const lenSq = nx * nx + nz * nz;
    if (lenSq < 1e-24) {
      normals.push(0, 0, 0);
      return;
    }
    const invLen = 1 / Math.sqrt(lenSq);
    normals.push(nx * invLen, 0, nz * invLen);
  };
  type P = [number, number, number];
  // A piece of the outer wall (sign 1) or the bore's (-1) between two rays, from the bottom b1, b2 up to
  // the flank at t1, t2; `low1` / `low2` is the lower corner of a step on that side, which the wall's edge
  // has to pass through. Fanned from the bottom corner across from that side.
  const wall = (b1: P, b2: P, t1: P, t2: P, sign: number, low1?: P, low2?: P) => {
    const polygon: P[] = low1 ? [b2, t2, t1, low1, b1] : low2 ? [b1, b2, low2, t2, t1] : [b1, b2, t2, t1];
    if (sign < 0 && shapedBore?.flat?.spline) {
      // A splined bore (Discussion #1681): every piece of its wall faces as it lies, towards the axis.
      const inward: P = [-(b1[0] + b2[0]), 0, -(b1[2] + b2[2])];
      for (let corner = 1; corner + 1 < polygon.length; corner += 1) flat(polygon[0], polygon[corner], polygon[corner + 1], inward);
      return;
    }
    const side = sign < 0 ? flatSide(b1, b2) : 0;
    const a = polygon[0];
    for (let corner = 1; corner + 1 < polygon.length; corner += 1) {
      const b = polygon[corner];
      const c = polygon[corner + 1];
      const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2];
      const acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2];
      const nx = aby * acz - abz * acy;
      const ny = abz * acx - abx * acz;
      const nz = abx * acy - aby * acx;
      if (nx * nx + ny * ny + nz * nz < 1e-24) continue;
      const mx = (a[0] + b[0] + c[0]) / 3;
      const mz = (a[2] + b[2] + c[2]) / 3;
      let fx = 0, fz = 0;
      if (shapedBore && sign < 0) {
        if (side !== 0) {
          fx = -side * flatCos;
          fz = -side * flatSin;
        } else {
          const length = Math.hypot(mx, mz);
          if (length > 1e-12) {
            fx = -mx / length;
            fz = -mz / length;
          }
        }
      } else {
        const rnx = (mx / rx2) * sign;
        const rnz = (mz / rz2) * sign;
        const rLenSq = rnx * rnx + rnz * rnz;
        if (rLenSq >= 1e-24) {
          const inv = 1 / Math.sqrt(rLenSq);
          fx = rnx * inv;
          fz = rnz * inv;
        }
      }
      if (nx * fx + nz * fz >= 0) {
        positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
        pushRadial(a[0], a[2], sign, side);
        pushRadial(b[0], b[2], sign, side);
        pushRadial(c[0], c[2], sign, side);
      } else {
        positions.push(a[0], a[1], a[2], c[0], c[1], c[2], b[0], b[1], b[2]);
        pushRadial(a[0], a[2], sign, side);
        pushRadial(c[0], c[2], sign, side);
        pushRadial(b[0], b[2], sign, side);
      }
    }
  };
  const tops = (flank: number, i: { u: number; v: number }, o: { u: number; v: number }): [P, P] => [at(i, surfaceY(flank, i.u, i.v)), at(o, surfaceY(flank, o.u, o.v))];
  const differ = (a: P, b: P) => Math.abs(a[1] - b[1]) > 1e-9 * Math.max(1, toothHeight);

  rays.forEach((ray, index) => {
    const previous = rays[(index - 1 + rays.length) % rays.length];
    const next = rays[(index + 1) % rays.length];
    const nextAngle = index + 1 === rays.length ? next.angle + 2 * Math.PI : next.angle;
    // Both rays of a strip lie in the same flank: the one this ray starts.
    const flank = ray.flank;
    const o1 = outer(ray.angle);
    const o2 = outer(nextAngle);
    const i1 = inner(ray.angle);
    const i2 = inner(nextAngle);
    const [inner1, outer1] = tops(flank, i1, o1);
    const [inner2, outer2] = tops(flank, i2, o2);
    const top: P[] = [inner1, outer1, outer2, inner2];
    const up: P = [0, 1, 0];
    // A flat through the axis (a D at its deepest) puts a bore point on it: then the strip is split along its
    // other diagonal, or one of its triangles would lie flat on a line and leave an edge open.
    const atAxis = (point: { u: number; v: number }) => point.u === 0 && point.v === 0;
    const across = boreRadius > 0 && atAxis(i1) && !atAxis(i2);
    if (across) {
      flat(top[0], top[1], top[3], up);
      flat(top[1], top[2], top[3], up);
    } else {
      flat(top[0], top[1], top[2], up);
      if (boreRadius > 0) flat(top[0], top[2], top[3], up);
    }
    // A step at either end: the flank beside it is lower or higher there. A lower one is a corner on this
    // strip's walls; the step's own wall is drawn once, by the strip before it.
    const [prevInner, prevOuter] = tops(previous.flank, i1, o1);
    const [nextInner, nextOuter] = tops(next.flank, i2, o2);
    const stepBefore = previous.flank !== flank && differ(prevOuter, outer1);
    const stepAfter = next.flank !== flank && differ(nextOuter, outer2);
    const lowOuter1 = stepBefore && prevOuter[1] < outer1[1] ? prevOuter : undefined;
    const lowOuter2 = stepAfter && nextOuter[1] < outer2[1] ? nextOuter : undefined;
    const lowInner1 = stepBefore && prevInner[1] < inner1[1] ? prevInner : undefined;
    const lowInner2 = stepAfter && nextInner[1] < inner2[1] ? nextInner : undefined;
    if (stepAfter) {
      // The step's wall, in the plane through the axis, facing the lower side.
      const tangent: P = [-rx * Math.sin(nextAngle), 0, rz * Math.cos(nextAngle)];
      const towards: P = nextOuter[1] < outer2[1] ? tangent : [-tangent[0], 0, -tangent[2]];
      flat(inner2, outer2, nextOuter, towards);
      flat(inner2, nextOuter, nextInner, towards);
    }
    // Outer wall, from the bottom up to the flank.
    wall(at(o1, 0), at(o2, 0), outer1, outer2, 1, lowOuter1, lowOuter2);
    // The flat bottom, a ring (or a fan without a bore).
    const down: P = [0, -1, 0];
    if (across) {
      flat(at(i1, 0), at(o1, 0), at(i2, 0), down);
      flat(at(o1, 0), at(o2, 0), at(i2, 0), down);
    } else {
      flat(at(i1, 0), at(o1, 0), at(o2, 0), down);
      if (boreRadius > 0) flat(at(i1, 0), at(o2, 0), at(i2, 0), down);
    }
    if (boreRadius > 0) {
      wall(at(i1, 0), at(i2, 0), inner1, inner2, -1, lowInner1, lowInner2);
    }
  });

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
