import { lithophaneBaseCorner, lithophaneStandPlan, type LithophaneBarPlan, type LithophaneBasePlan, type LithophaneStandSettings } from "@/lib/lithophane/stand";

/**
 * The stands of lithophanes as closed meshes, from the same measures as their exact bodies (standSolid.ts).
 *
 * A bar is its section drawn out along x. A lamp's base is made of upright walls one inside another - its outside, the
 * groove's two walls, the hollow foot, the light's opening - which all go round with the same number of points. Between
 * two walls and two levels lies a ring; a ring is there or not, and a face is drawn wherever one that is there borders
 * on one that is not. So every edge is shared by two faces, whatever the measures.
 */

export type LithophaneStandMesh = { positions: Float32Array; indices: Uint32Array };

function barMesh(plan: LithophaneBarPlan): LithophaneStandMesh {
  const { section, width } = plan;
  const count = section.length;
  const positions = new Float32Array(count * 6);
  section.forEach(([z, y], i) => {
    positions.set([-width / 2, y, z], i * 3);
    positions.set([width / 2, y, z], (count + i) * 3);
  });
  const indices: number[] = [];
  for (let i = 0; i < count; i += 1) {
    const next = (i + 1) % count;
    indices.push(i, count + i, count + next, i, count + next, next);
  }
  for (const [a, b, c] of earClips(section)) indices.push(a, b, c, count + a, count + c, count + b);
  return { positions, indices: Uint32Array.from(indices) };
}

/** The triangles of a simple outline that runs one way round (positive area), by cutting off one ear after another. */
function earClips(points: readonly (readonly [number, number])[]): [number, number, number][] {
  const left = points.map((_, i) => i);
  const area = (a: number, b: number, c: number) =>
    (points[b][0] - points[a][0]) * (points[c][1] - points[a][1]) - (points[b][1] - points[a][1]) * (points[c][0] - points[a][0]);
  const out: [number, number, number][] = [];
  while (left.length > 3) {
    let best = -1, bestShape = 0;
    for (let k = 0; k < left.length; k += 1) {
      const a = left[(k + left.length - 1) % left.length], b = left[k], c = left[(k + 1) % left.length];
      const size = area(a, b, c);
      if (size <= 1e-9) continue;
      if (left.some((p) => p !== a && p !== b && p !== c && area(a, b, p) >= -1e-9 && area(b, c, p) >= -1e-9 && area(c, a, p) >= -1e-9)) continue;
      const long = Math.max(...[[a, b], [b, c], [c, a]].map(([p, q]) => Math.hypot(points[p][0] - points[q][0], points[p][1] - points[q][1])));
      if (size / (long * long) > bestShape) [best, bestShape] = [k, size / (long * long)];
    }
    if (best < 0) break;
    out.push([left[(best + left.length - 1) % left.length], left[best], left[(best + 1) % left.length]]);
    left.splice(best, 1);
  }
  if (left.length === 3) out.push([left[0], left[1], left[2]]);
  return out;
}

type Ring = Float64Array;

/** How fine the round walls are: a chord never lies further off its arc than this. */
const CHORD = 0.02;

/**
 * An upright wall as points once round, from the right edge of the cable's way out at the back over the right side, the
 * front and the left side to its left edge, and across the way out back to the start.
 */
function wallRing(plan: LithophaneBasePlan, half: number, round: boolean, along: number, notch: number): Ring {
  const points = new Float64Array((along + notch) * 2);
  const corner = round ? half : lithophaneBaseCorner(plan, half);
  const flat = half - corner;
  // Without a way out for the cable its two edges are only points on the back: they stay on its flat, however short that is.
  const edge = plan.cableWidth > 0 ? plan.cableWidth / 2 : round ? 2 : Math.min(2, flat / 2);
  const set = (i: number, x: number, z: number) => {
    points[i * 2] = x;
    points[i * 2 + 1] = z;
  };
  if (round) {
    const start = Math.asin(Math.min(0.9, edge / half));
    for (let i = 0; i <= along; i += 1) {
      const angle = start + ((2 * Math.PI - 2 * start) * i) / along;
      set(i, half * Math.sin(angle), -half * Math.cos(angle));
    }
    for (let k = 1; k < notch; k += 1) {
      const angle = -start + (2 * start * k) / notch;
      set(along + k, half * Math.sin(angle), -half * Math.cos(angle));
    }
    return points;
  }
  // Square: every wall's points belong to the same places of the outline, so rings lie straight between them. `along` is
  // four corners of the same number of steps, and one step for each flat.
  const steps = (along - 5) / 4;
  let at = 0;
  set(at, edge, -half);
  for (let quarter = 0; quarter < 4; quarter += 1) {
    // Corners at the back right, front right, front left, back left.
    const cx = quarter < 2 ? flat : -flat, cz = quarter === 0 || quarter === 3 ? -flat : flat;
    for (let k = 0; k <= steps; k += 1) {
      const angle = (Math.PI / 2) * (quarter + k / steps);
      set((at += 1), cx + corner * Math.sin(angle), cz - corner * Math.cos(angle));
    }
  }
  set((at += 1), -edge, -half);
  for (let k = 1; k < notch; k += 1) set(at + k, -edge + (2 * edge * k) / notch, -half);
  return points;
}

function baseMesh(plan: LithophaneBasePlan): LithophaneStandMesh {
  const steps = (radius: number, turn: number) => Math.max(6, Math.ceil(turn / (2 * Math.acos(1 - CHORD / Math.max(1, radius)))));
  const notch = 4;
  const along = plan.square ? 4 * steps(plan.corner, Math.PI / 2) + 5 : steps(plan.outer, 2 * Math.PI);
  const around = along + notch;
  // From the inside out; the first is the middle itself. The opening is always round.
  const walls = [
    ...(plan.opening > 0 ? [{ half: plan.opening / 2, round: true }] : []),
    { half: plan.grooveInner, round: !plan.square },
    ...(plan.hollow > 0 ? [{ half: plan.hollowHalf, round: !plan.square }] : []),
    { half: plan.grooveOuter, round: !plan.square },
    { half: plan.outer, round: !plan.square },
  ].sort((a, b) => a.half - b.half).filter((wall, k, all) => k === 0 || wall.half - all[k - 1].half > 1e-6);
  const levels = [...new Set([0, ...(plan.cableHeight > 0 ? [plan.cableHeight] : []), ...(plan.hollow > 0 ? [plan.hollow] : [plan.openingFloor]), plan.grooveFloor, plan.height])].sort((a, b) => a - b);
  /** Whether the ring just inside wall `k` is filled between levels `m` and `m` + 1, in the cable's way out or elsewhere. */
  const filled = (k: number, m: number, inNotch: boolean) => {
    if (k < 0 || k >= walls.length || m < 0 || m >= levels.length - 1) return false;
    const reach = (k === 0 ? 0 : walls[k - 1].half) + 1e-6, low = levels[m] + 1e-6;
    if (plan.opening > 0 && reach < plan.opening / 2 && (plan.hollow > 0 || low > plan.openingFloor)) return false;
    if (reach > plan.grooveInner && reach < plan.grooveOuter && low > plan.grooveFloor) return false;
    if (plan.hollow > 0 && low < plan.hollow && reach < plan.hollowHalf) return false;
    return !(inNotch && low < plan.cableHeight);
  };
  const rings = walls.map(({ half, round }) => wallRing(plan, half, round, along, notch));
  const positions: number[] = [];
  const known = new Map<number, number>();
  // Wall -1 is the middle: one point for each level.
  const point = (k: number, m: number, i: number) => {
    const at = k < 0 ? 0 : i % around;
    const key = ((k + 1) * levels.length + m) * around + at;
    let index = known.get(key);
    if (index === undefined) {
      index = positions.length / 3;
      known.set(key, index);
      positions.push(k < 0 ? 0 : rings[k][at * 2], levels[m], k < 0 ? 0 : rings[k][at * 2 + 1]);
    }
    return index;
  };
  const indices: number[] = [];
  const quad = (a: number, b: number, c: number, d: number) => {
    if (a !== b && b !== c && a !== c) indices.push(a, b, c);
    if (a !== c && c !== d && a !== d) indices.push(a, c, d);
  };
  for (let i = 0; i < around; i += 1) {
    const inNotch = i >= along;
    for (let k = 0; k < walls.length; k += 1) {
      for (let m = 0; m < levels.length - 1; m += 1) {
        if (!filled(k, m, inNotch)) continue;
        // Seen from above the rings run from the back over the right to the front: against the clock with x right, z down.
        if (!filled(k + 1, m, inNotch)) quad(point(k, m, i), point(k, m + 1, i), point(k, m + 1, i + 1), point(k, m, i + 1));
        if (k > 0 && !filled(k - 1, m, inNotch)) quad(point(k - 1, m, i + 1), point(k - 1, m + 1, i + 1), point(k - 1, m + 1, i), point(k - 1, m, i));
        if (!filled(k, m + 1, inNotch)) quad(point(k - 1, m + 1, i), point(k - 1, m + 1, i + 1), point(k, m + 1, i + 1), point(k, m + 1, i));
        if (!filled(k, m - 1, inNotch)) quad(point(k, m, i), point(k, m, i + 1), point(k - 1, m, i + 1), point(k - 1, m, i));
        // The two upright faces beside the cable's way out.
        if (i === 0 && !filled(k, m, true)) quad(point(k - 1, m, i), point(k - 1, m + 1, i), point(k, m + 1, i), point(k, m, i));
        if (i === along - 1 && !filled(k, m, true)) quad(point(k, m, i + 1), point(k, m + 1, i + 1), point(k - 1, m + 1, i + 1), point(k - 1, m, i + 1));
      }
    }
  }
  return { positions: Float32Array.from(positions), indices: Uint32Array.from(indices) };
}

/** The stand's closed mesh in its box. */
export function lithophaneStandMesh(shape: { width?: number; depth?: number; height?: number; size?: number; lithophaneStand?: LithophaneStandSettings | null }): LithophaneStandMesh {
  const plan = lithophaneStandPlan(shape);
  return plan.kind === "bar" ? barMesh(plan) : baseMesh(plan);
}
