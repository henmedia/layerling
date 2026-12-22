import * as THREE from "three";

/*
 * The head (Discussion #2744): a plain, smooth blank to start a helmet or a mannequin from, with no face, no visor
 * and no eyeholes. It is a body of revolution stretched to the length, so one shape covers an egg (a motorcycle
 * helmet), a bell and a nearly straight tube (a Mandalorian-style helmet) by four shares:
 *   - the crown: how far the brow line lies below the top, as a share of the height,
 *   - the jaw: the width at the cheeks as a share of the width at the brow,
 *   - the neck: the opening at the bottom as a share of the width,
 *   - the top: a flat top's diameter as a share of the width (0 is a round dome).
 * The half-section is three quadratic Bezier curves, from the neck opening up to the jaw, on to the full width at the
 * brow and over the crown; the control points make the joins run on without a corner. The display mesh, the boolean
 * mesh and the exact body (cadProfileExtrusion.ts) all take the section from here.
 *
 * With a straight neck (every head made since Discussion #2833) the curve from the opening to the jaw is two: the
 * first rises straight up from the opening, the second widens to the jaw, and neither comes closer to the axis than
 * the opening. So Neck width is the real neck, the narrowest width of the head. A neck as wide as the jaw or wider
 * stands straight up too and runs in no further than the jaw, which then is the narrowest width. Heads saved before keep
 * the one curve, whose control point could lie nearer the axis than the opening: there the waist came from the jaw, not
 * the neck.
 */

export const DEFAULT_HEAD_CROWN = 0.45;
export const DEFAULT_HEAD_JAW = 0.72;
export const DEFAULT_HEAD_NECK = 0.62;
export const DEFAULT_HEAD_TOP = 0;
/** Corners round the display mesh when the side count follows the size. */
export const HEAD_RINGS_PER_CURVE = 18;

const clampShare = (value: number | undefined, fallback: number, min: number, max: number) =>
  Number.isFinite(value) ? Math.min(max, Math.max(min, value as number)) : fallback;

const finiteDimension = (value: number, min: number) =>
  Math.max(min, Number.isFinite(value) ? value : min);

export const normalizeHeadCrown = (value: number | undefined) => clampShare(value, DEFAULT_HEAD_CROWN, 0.2, 0.7);
export const normalizeHeadJaw = (value: number | undefined) => clampShare(value, DEFAULT_HEAD_JAW, 0.3, 1);
export const normalizeHeadNeck = (value: number | undefined) => clampShare(value, DEFAULT_HEAD_NECK, 0.2, 1);
export const normalizeHeadTop = (value: number | undefined) => clampShare(value, DEFAULT_HEAD_TOP, 0, 0.9);

type Point = { x: number; z: number };
/** One curve of the half-section; `loftSteps` is how many sections the oval head's loft takes from it, when not the usual count. */
export type HeadCurve = { from: Point; control: Point; to: Point; loftSteps?: number };

/** The half-section in the plane through the axis (x from the axis, z up from the bottom): the curves from the neck to the crown. */
export function headSection(width: number, height: number, crown: number | undefined, jaw: number | undefined, neck: number | undefined, top: number | undefined, straightNeck?: boolean) {
  const radius = finiteDimension(width / 2, 0.001);
  const total = finiteDimension(height, 0.001);
  const brow = total * (1 - normalizeHeadCrown(crown));
  const cheek = brow * 0.45;
  const neckRadius = radius * normalizeHeadNeck(neck);
  const jawRadius = radius * normalizeHeadJaw(jaw);
  const topRadius = radius * normalizeHeadTop(top);
  // The brow curve leaves the cheek running towards the brow's full width; the jaw curve arrives on the same line.
  const slopeX = radius - jawRadius;
  const slopeZ = (brow - cheek) / 2;
  // The jaw curve's control point lies on that line a distance `run` below the cheek, so it ends half way down; with a
  // narrow jaw that would reach the axis, so it stops short of it and keeps to the line (no corner at the cheek).
  const wanted = slopeZ > 1e-9 ? cheek / (brow - cheek) : 0;
  const run = slopeX > 1e-12 ? Math.min(wanted, (jawRadius * 0.9) / slopeX) : wanted;
  const jawControl: Point = { x: jawRadius - run * slopeX, z: cheek - run * slopeZ };
  const browControl: Point = { x: radius, z: cheek + slopeZ };
  const browCurve: HeadCurve = { from: { x: jawRadius, z: cheek }, control: browControl, to: { x: radius, z: brow } };
  const crownCurve: HeadCurve = { from: { x: radius, z: brow }, control: { x: radius, z: total }, to: { x: topRadius, z: total } };
  const curves: HeadCurve[] = !straightNeck
    ? [{ from: { x: neckRadius, z: 0 }, control: jawControl, to: { x: jawRadius, z: cheek } }, browCurve, crownCurve]
    : jawRadius - neckRadius > 1e-9
      ? [...straightNeckCurves(neckRadius, jawRadius, cheek, slopeX, slopeZ, run), browCurve, crownCurve]
      : [...wideNeckCurves(neckRadius, browCurve), crownCurve];
  return { radius, height: total, neckRadius, topRadius, curves };
}

/**
 * The straight neck's two curves from the opening to the cheek. The jaw curve's control point stays on the line the brow
 * curve leaves the cheek along (no corner at the cheek), but no nearer the axis than the opening; the neck curve rises
 * straight up from the opening to half way to it, so the two meet without a corner too, and every point of both lies
 * at least as far from the axis as the opening. Only for a neck narrower than the jaw; see wideNeckCurves for the others.
 */
function straightNeckCurves(neckRadius: number, jawRadius: number, cheek: number, slopeX: number, slopeZ: number, run: number): HeadCurve[] {
  // A jaw as wide as the brow leaves the cheek straight down: the control point can go the whole run below it.
  const reach = slopeX > 1e-12 ? Math.min(run, (jawRadius - neckRadius) / slopeX) : run;
  const control: Point = { x: jawRadius - reach * slopeX, z: cheek - reach * slopeZ };
  const rise: Point = { x: neckRadius, z: control.z / 2 };
  const meet: Point = { x: (rise.x + control.x) / 2, z: (rise.z + control.z) / 2 };
  return [
    { from: { x: neckRadius, z: 0 }, control: rise, to: meet },
    { from: meet, control, to: { x: jawRadius, z: cheek } },
  ];
}

/** How far along the brow curve the bend at the cheek of a head with a wide neck reaches, as a share of that curve. */
const WIDE_NECK_BEND = 0.1;

/**
 * The straight neck's curves from the opening to the brow when the neck is as wide as the jaw or wider. The side leaves
 * the opening straight up, runs in to the jaw's width in an even S (a straight line when both are as wide) and stands
 * straight up again there, so nothing comes nearer the axis than the jaw. The brow curve leaves the cheek at an angle,
 * so a short bend rounds that corner: its control point is where the brow curve's tangent at the bend's end meets the
 * jaw's width, which lies just below the cheek. A neck a hair narrower than the jaw gives nearly the same head, so the
 * shape does not jump when the neck is widened past the jaw. The bend is short, so the oval head's loft takes few
 * sections there: crowded ones make its smooth surface ripple, and the kernel then takes minutes to hollow it.
 */
function wideNeckCurves(neckRadius: number, brow: HeadCurve): HeadCurve[] {
  const t = WIDE_NECK_BEND;
  const { x: jawRadius, z: cheek } = brow.from;
  const slopeZ = brow.control.z - cheek;
  const bendEnd = curvePoint(brow, t);
  const bendControl: Point = { x: jawRadius, z: cheek - (slopeZ * t * t) / (1 - t) };
  // As far below the control point as the bend's end is above it; the cheek lies high enough that this stays above 0.
  const bendStart: Point = { x: jawRadius, z: 2 * bendControl.z - bendEnd.y };
  const middle: Point = { x: (neckRadius + jawRadius) / 2, z: bendStart.z / 2 };
  const end: Point = { x: bendEnd.r, z: bendEnd.y };
  return [
    { from: { x: neckRadius, z: 0 }, control: { x: neckRadius, z: bendStart.z / 4 }, to: middle, loftSteps: 6 },
    { from: middle, control: { x: jawRadius, z: (bendStart.z * 3) / 4 }, to: bendStart, loftSteps: 6 },
    { from: bendStart, control: bendControl, to: end, loftSteps: 2 },
    { from: end, control: { x: brow.control.x + (brow.to.x - brow.control.x) * t, z: brow.control.z + (brow.to.z - brow.control.z) * t }, to: brow.to },
  ];
}

export type HeadSection = ReturnType<typeof headSection>;

/** How many sections the exact body of an oval head is lofted through, per curve of the half-section that names no count of its own. */
export const HEAD_LOFT_STEPS_PER_CURVE = 10;

/**
 * The half-section as radii at heights, from the neck opening to the crown, for the oval head's exact body: turned
 * round it would need the general transform to stretch it to the depth, and the kernel can neither hollow nor offset
 * that, so an oval head is a smooth loft through ellipses instead. A round crown ends in a point, which the loft
 * cannot take: its last section is a flat disc a few tenths of a millimetre wide.
 */
export function headLoftStations(width: number, height: number, crown: number | undefined, jaw: number | undefined, neck: number | undefined, top: number | undefined, straightNeck?: boolean) {
  const section = headSection(width, height, crown, jaw, neck, top, straightNeck);
  const least = section.radius * 0.008;
  const stations: Array<{ y: number; r: number }> = [];
  section.curves.forEach((curve, index) => {
    const steps = curve.loftSteps ?? HEAD_LOFT_STEPS_PER_CURVE;
    for (let step = index === 0 ? 0 : 1; step <= steps; step += 1) {
      const point = curvePoint(curve, step / steps);
      stations.push({ y: point.y, r: Math.max(least, point.r) });
    }
  });
  return stations;
}

function curvePoint(curve: HeadCurve, s: number) {
  const a = (1 - s) * (1 - s);
  const b = 2 * (1 - s) * s;
  const c = s * s;
  return { r: a * curve.from.x + b * curve.control.x + c * curve.to.x, y: a * curve.from.z + b * curve.control.z + c * curve.to.z };
}

function curveTangent(curve: HeadCurve, s: number) {
  return {
    r: 2 * (1 - s) * (curve.control.x - curve.from.x) + 2 * s * (curve.to.x - curve.control.x),
    y: 2 * (1 - s) * (curve.control.z - curve.from.z) + 2 * s * (curve.to.z - curve.control.z),
  };
}

/** The head's display mesh, standing from y = 0 to its height, oval when the depth differs from the width. */
export function createHeadGeometry(
  width: number, height: number, depth: number,
  crown: number | undefined, jaw: number | undefined, neck: number | undefined, top: number | undefined,
  sides: number,
  straightNeck?: boolean,
) {
  const section = headSection(width, height, crown, jaw, neck, top, straightNeck);
  const around = Math.max(3, Math.round(Number.isFinite(sides) ? sides : 48));
  const stretch = finiteDimension(depth, 0.001) / finiteDimension(width, 0.001);
  // The profile as rings: (radius, height, tangent) from the bottom edge of the neck to the top.
  const rings: Array<{ r: number; y: number; tr: number; ty: number }> = [];
  section.curves.forEach((curve, index) => {
    for (let step = index === 0 ? 0 : 1; step <= HEAD_RINGS_PER_CURVE; step += 1) {
      const s = step / HEAD_RINGS_PER_CURVE;
      const point = curvePoint(curve, s);
      const tangent = curveTangent(curve, Math.min(1 - 1e-6, Math.max(1e-6, s)));
      rings.push({ r: point.r, y: point.y, tr: tangent.r, ty: tangent.y });
    }
  });
  const cosStep = new Float64Array(around + 1);
  const sinStep = new Float64Array(around + 1);
  for (let step = 0; step <= around; step += 1) {
    const angle = (step * Math.PI * 2) / around;
    cosStep[step] = Math.cos(angle);
    sinStep[step] = Math.sin(angle);
  }
  const positions: number[] = [];
  const normals: number[] = [];
  const push = (x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
    positions.push(x, y, z);
    normals.push(nx, ny, nz);
  };
  const sideNormal = (cos: number, sin: number, tr: number, ty: number): [number, number, number] => {
    const nx = cos * ty;
    const ny = -tr;
    const nz = (sin * ty) / stretch;
    const len = Math.hypot(nx, ny, nz);
    return len > 0 ? [nx / len, ny / len, nz / len] : [0, 1, 0];
  };
  for (let ring = 0; ring + 1 < rings.length; ring += 1) {
    const lower = rings[ring];
    const upper = rings[ring + 1];
    for (let step = 0; step < around; step += 1) {
      const c0 = cosStep[step];
      const s0 = sinStep[step];
      const c1 = cosStep[step + 1];
      const s1 = sinStep[step + 1];
      const a = [c0 * lower.r, lower.y, s0 * lower.r * stretch] as const;
      const b = [c1 * lower.r, lower.y, s1 * lower.r * stretch] as const;
      const c = [c1 * upper.r, upper.y, s1 * upper.r * stretch] as const;
      const d = [c0 * upper.r, upper.y, s0 * upper.r * stretch] as const;
      const na = sideNormal(c0, s0, lower.tr, lower.ty);
      const nb = sideNormal(c1, s1, lower.tr, lower.ty);
      const nc = sideNormal(c1, s1, upper.tr, upper.ty);
      const nd = sideNormal(c0, s0, upper.tr, upper.ty);
      // At the crown's point the upper ring has no width: only the triangle that reaches it is drawn.
      if (lower.r > 1e-9) {
        push(...a, ...na);
        push(...c, ...nc);
        push(...b, ...nb);
      }
      if (upper.r > 1e-9) {
        push(...a, ...na);
        push(...d, ...nd);
        push(...c, ...nc);
      }
    }
  }
  // The neck opening is a flat disc, and a flat top a second one.
  for (let step = 0; step < around; step += 1) {
    const c0 = cosStep[step];
    const s0 = sinStep[step];
    const c1 = cosStep[step + 1];
    const s1 = sinStep[step + 1];
    push(0, 0, 0, 0, -1, 0);
    push(c0 * section.neckRadius, 0, s0 * section.neckRadius * stretch, 0, -1, 0);
    push(c1 * section.neckRadius, 0, s1 * section.neckRadius * stretch, 0, -1, 0);
    if (section.topRadius > 1e-9) {
      push(0, section.height, 0, 0, 1, 0);
      push(c1 * section.topRadius, section.height, s1 * section.topRadius * stretch, 0, 1, 0);
      push(c0 * section.topRadius, section.height, s0 * section.topRadius * stretch, 0, 1, 0);
    }
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
