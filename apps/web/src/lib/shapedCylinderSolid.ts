import type { OcctKernel, ShapeHandle } from "occt-wasm";
import { withSolidHandles, type OwnShape } from "@/lib/cadSolidHandles";
import { profileExtrusionSolid, type ProfileSolidOptions } from "@/lib/cadProfileSolid";
import type { CadModifierMeshPart, CadModifierProfileLoop } from "@/lib/cadModifierTypes";
import { applyCadTransform, cadTransformRequiresGeneralTransform } from "@/lib/cadModifierRuntime";
import { isKernelMemoryFault } from "@/lib/kernelFault";
import { faceAt, rimArc, shapedCylinderPlan, shapedFaceBends, shapedFaceHeights, type Foothold, type RimArc, type ShapedCylinderPlan, type ShapedCylinderSolidFields } from "@/lib/shapedCylinder";

/*
 * The shaped cylinder as an exact body, from the same plan as its mesh. Round all over it is one section turned about its
 * axis: true paraboloids, cylinders and rims. With any other outline every face is one smooth surface over each half of the
 * outline: along it a cubic spline through the plan's own points, across it the exact line, arc or parabola. Neighbours
 * share the points of their common edge, so the faces only have to be sewn together: nothing is cut and no rim is left to
 * the kernel, which gives up on many of them where a dome meets a tight bend. Built with z up, turned to y up at the end.
 */

/** z up to y up: (x, y, z) -> (x, z, -y). */
const Z_TO_Y_UP = [1, 0, 0, 0, 0, 0, 1, 0, 0, -1, 0, 0];

/** The section of the round body, x from the axis and z up, as one closed loop. */
function section(plan: ShapedCylinderPlan): CadModifierProfileLoop {
  const segments: CadModifierProfileLoop["segments"] = [];
  const radius = plan.width / 2;
  const [out, into] = [{ x: radius, z: 0 }, { x: -1, z: 0 }];
  const hole = plan.wall === null ? null : { x: radius - plan.wall, z: 0 };
  let at = { x: 0, z: 0 };
  const line = (x: number, z: number) => {
    if (Math.hypot(x - at.x, z - at.z) < 1e-6) return;
    segments.push({ kind: "line", x, z });
    at = { x, z };
  };
  const arc = (cx: number, cz: number, r: number, start: number, end: number) => {
    if (r <= 0) return;
    const [x, z] = [cx + r * Math.cos(end), cz + r * Math.sin(end)];
    segments.push({ kind: "arc", x, z, cx, cz, rx: r, rz: r, start, end });
    at = { x, z };
  };
  /** Along a face to `x`: a parabola with its tip on the axis is one quadratic curve. */
  const along = (level: number, up: number, bulge: number, x: number) => {
    const z = level + up * bulge * (1 - (x / radius) ** 2);
    if (bulge === 0) { line(x, z); return; }
    const slope = (-2 * up * bulge * at.x) / radius ** 2;
    const middle = (at.x + x) / 2;
    const control = { x: middle, z: at.z + slope * (middle - at.x) };
    segments.push({ kind: "bezier", x, z, controls: [control] });
    at = { x, z };
  };
  const top = { bulge: plan.top, outline: plan.outline };
  const bottom = { bulge: plan.bottom, outline: plan.outline };
  const [outerTop, outerBottom] = [rimArc(top, out, into, plan.topRim), rimArc(bottom, out, into, plan.bottomRim)];
  const angle = (arcOf: typeof outerTop) => Math.atan2(arcOf.ny, arcOf.nx);
  const innerTop = hole && rimArc(top, hole, { x: 1, z: 0 }, plan.topRim);
  const innerBottom = hole && rimArc(bottom, hole, { x: 1, z: 0 }, plan.bottomRim);
  const start = innerBottom ? { x: innerBottom.x, z: plan.foot - innerBottom.lift } : { x: 0, z: plan.foot - plan.bottom };
  at = start;
  along(plan.foot, -1, plan.bottom, outerBottom.x);
  arc(outerBottom.cx, plan.foot - outerBottom.middle, plan.bottomRim, -angle(outerBottom), 0);
  line(radius, plan.edge + outerTop.middle);
  arc(outerTop.cx, plan.edge + outerTop.middle, plan.topRim, 0, angle(outerTop));
  along(plan.edge, 1, plan.top, innerTop ? innerTop.x : 0);
  if (hole && innerTop && innerBottom) {
    arc(innerTop.cx, plan.edge + innerTop.middle, plan.topRim, angle(innerTop), Math.PI);
    line(hole.x, plan.foot - innerBottom.middle);
    arc(innerBottom.cx, plan.foot - innerBottom.middle, plan.bottomRim, Math.PI, 2 * Math.PI - angle(innerBottom));
  } else line(0, plan.foot - plan.bottom);
  // The last piece ends where the first began, to the last digit.
  if (Math.hypot(start.x - at.x, start.z - at.z) > 1e-5) line(start.x, start.z);
  else Object.assign(segments[segments.length - 1], start);
  return { ...start, segments };
}

/** A point times its weight, and the weight: what splines through points of a circle's arc are made from. */
type Weighted = [number, number, number, number];
const plain = (x: number, y: number, z: number): Weighted => [x, y, z, 1];

/** The cubic B-spline basis at u in the knot span that starts at knots[span]. */
function basis(knots: number[], span: number, u: number) {
  const values = [1, 0, 0, 0];
  const left = [0, 0, 0, 0];
  const right = [0, 0, 0, 0];
  for (let j = 1; j <= 3; j += 1) {
    left[j] = u - knots[span + 1 - j];
    right[j] = knots[span + j] - u;
    let saved = 0;
    for (let r = 0; r < j; r += 1) {
      const share = values[r] / (right[r + 1] + left[j - r]);
      values[r] = saved + right[r + 1] * share;
      saved = left[j - r] * share;
    }
    values[j] = saved;
  }
  return values;
}

/**
 * The poles of cubic splines through rows of points, one spline for each place in the row. Both ends lie on the body's
 * plane of symmetry: across it (x) the spline runs straight through, everything else is level there, so that the two
 * halves meet smoothly.
 */
function splinePoles(rows: Weighted[][], params: number[]) {
  const n = params.length - 1;
  const knots = [params[0], params[0], params[0], ...params, params[n], params[n], params[n]];
  // x(h) = d h + e h^3 from the two points next to the plane.
  const slope = (near: number, far: number, h: number, k: number) => (near * k ** 3 - far * h ** 3) / (h * k ** 3 - k * h ** 3);
  const poles: Weighted[][] = Array.from({ length: n + 3 }, () => rows[0].map(() => [0, 0, 0, 0] as Weighted));
  const inner = Array.from({ length: n - 1 }, (_, i) => basis(knots, i + 4, params[i + 1]));
  for (let place = 0; place < rows[0].length; place += 1) {
    for (let axis = 0; axis < 4; axis += 1) {
      const q = (i: number) => rows[i][place][axis];
      const [first, last] = [params[1] - params[0], params[n] - params[n - 1]];
      const startSlope = axis === 0 ? slope(q(1), q(2), first, params[2] - params[0]) : 0;
      const endSlope = axis === 0 ? -slope(q(n - 1), q(n - 2), last, params[n] - params[n - 2]) : 0;
      const known: Record<number, number> = { 0: q(0), 1: q(0) + (first / 3) * startSlope, [n + 1]: q(n) - (last / 3) * endSlope, [n + 2]: q(n) };
      // Three neighbours each: one sweep down, one back.
      const above: number[] = [];
      const value: number[] = [];
      for (let i = 0; i < n - 1; i += 1) {
        const b = inner[i][1];
        let [a, , c] = inner[i];
        let right = q(i + 1);
        if (i === 0) { right -= a * known[1]; a = 0; }
        if (i === n - 2) { right -= c * known[n + 1]; c = 0; }
        const pivot = b - (i > 0 ? a * above[i - 1] : 0);
        above.push(c / pivot);
        value.push((right - (i > 0 ? a * value[i - 1] : 0)) / pivot);
      }
      for (let i = n - 3; i >= 0; i -= 1) value[i] -= above[i] * value[i + 1];
      poles[0][place][axis] = known[0];
      poles[1][place][axis] = known[1];
      value.forEach((v, i) => { poles[i + 2][place][axis] = v; });
      poles[n + 1][place][axis] = known[n + 1];
      poles[n + 2][place][axis] = known[n + 2];
    }
  }
  return poles;
}

/** The face through rows of poles: a spline along the outline, one Bezier curve across it. */
function skin(cad: OcctKernel, own: OwnShape, rows: Weighted[][], params: number[]) {
  const poles = splinePoles(rows, params);
  const across = rows[0].length - 1;
  const curved = rows.some((row) => row.some(([, , , w]) => Math.abs(w - 1) > 1e-12));
  return own(cad.nurbsSurface({
    degreeU: 3, degreeV: across,
    poles: poles.map((row) => row.map(([x, y, z, w]) => ({ x: x / w, y: y / w, z: z / w }))),
    ...(curved ? { weights: poles.map((row) => row.map(([, , , w]) => w)) } : {}),
    knotsU: params, multiplicitiesU: params.map((_, i) => (i === 0 || i === params.length - 1 ? 4 : 1)),
    knotsV: [0, 1], multiplicitiesV: [across + 1, across + 1],
  }));
}

/** The same spline as an edge: a skin's own border. */
function border(cad: OcctKernel, own: OwnShape, points: Weighted[], params: number[]) {
  const poles = splinePoles(points.map((point) => [point]), params);
  return own(cad.makeBSplineEdge(poles.flatMap(([[x, y, z]]) => [x, y, z]), poles.map(() => 1), params, params.map((_, i) => (i === 0 || i === params.length - 1 ? 4 : 1)), 3, false));
}

/** Across a ring-shaped face its height is followed at this many places. */
const ACROSS = 6;
/** From values at i / ACROSS to the poles of the Bezier curve through them. */
const TO_BEZIER = (() => {
  const n = ACROSS + 1;
  const choose = (k: number) => Array.from({ length: k }, (_, i) => (ACROSS - i) / (i + 1)).reduce((all, part) => all * part, 1);
  const table = Array.from({ length: n }, (_, i) => {
    const t = i / ACROSS;
    return [...Array.from({ length: n }, (_, k) => choose(k) * t ** k * (1 - t) ** (ACROSS - k)), ...Array.from({ length: n }, (_, k) => (k === i ? 1 : 0))];
  });
  for (let i = 0; i < n; i += 1) {
    const best = table.reduce((found, row, r) => (r >= i && Math.abs(row[i]) > Math.abs(table[found][i]) ? r : found), i);
    [table[i], table[best]] = [table[best], table[i]];
    const pivot = table[i][i];
    table[i] = table[i].map((v) => v / pivot);
    table.forEach((row, r) => { if (r !== i) { const f = row[i]; table[r] = row.map((v, k) => v - f * table[i][k]); } });
  }
  return table.map((row) => row.slice(n));
})();

/** The rim's arc from the wall to the face as poles of circular arcs, three each: one piece, or two halves of a long one. */
function arcPoles(arc: RimArc, from: Foothold, r: number, level: number, up: number, halved: boolean): Weighted[][] {
  type Way = [number, number, number];
  const at = (x: number, h: number, z: number, weight: number): Weighted => [x * weight, -z * weight, (level + up * h) * weight, weight];
  /** On the ball in a direction, or `far` times as far from its middle. */
  const spot = (way: Way, far = 1, weight = 1) => at(arc.cx + r * far * way[0], arc.middle + r * far * way[1], arc.cz + r * far * way[2], weight);
  const between = (a: Way, b: Way): Way => {
    const sum: Way = [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
    const long = Math.hypot(...sum);
    return [sum[0] / long, sum[1] / long, sum[2] / long];
  };
  // From the wall's direction, straight out, to the face's: the middle pole lies where the two tangents meet.
  const piece = (a: Way, b: Way, start: Weighted, end: Weighted) => {
    const half = between(a, b);
    const cos = half[0] * a[0] + half[1] * a[1] + half[2] * a[2];
    return [start, spot(half, 1 / cos, cos), end];
  };
  const out: Way = [-from.into.x, 0, -from.into.z];
  const face: Way = [arc.nx, arc.ny, arc.nz];
  const [start, end] = [at(from.x, arc.middle, from.z, 1), at(arc.x, arc.lift, arc.z, 1)];
  if (!halved) return [piece(out, face, start, end)];
  const top = between(out, face);
  return [piece(out, top, start, spot(top)), piece(top, face, spot(top), end)];
}

/** The body's surface moved out along its own normals by `grow`, or in where that is below 0: a wall's inside, or the room round a part. */
type Moved = { from: Foothold; arc: RimArc; face: { x: number; z: number } };

function moved(from: Foothold, arc: RimArc, grow: number): Moved {
  return {
    from: { x: from.x - from.into.x * grow, z: from.z - from.into.z * grow, into: from.into },
    arc: { ...arc, x: arc.x + arc.nx * grow, z: arc.z + arc.nz * grow, lift: arc.lift + arc.ny * grow },
    face: { x: arc.x, z: arc.z },
  };
}

/** A fold of a moved face that comes no nearer to the body than this, in mm, is none: a printer cannot tell. */
const FOLD_TOLERANCE = 0.03;

/** Whether a face moved by `grow` runs into itself: somewhere it then lies nearer to the body's own face than it should. */
function faceFolds(plan: ShapedCylinderPlan, bulge: number, grow: number) {
  const face = { bulge, outline: plan.outline };
  const { centre } = plan.outline;
  const from: Array<[number, number, number]> = [];
  const to: Array<[number, number, number]> = [];
  plan.woven.outer.forEach((outer, i) => {
    const inner = plan.woven.opening?.[i] ?? centre;
    for (let k = 0; k < 12; k += 1) {
      const [x, z] = [outer.x + ((inner.x - outer.x) * k) / 12, outer.z + ((inner.z - outer.z) * k) / 12];
      const { lift, gx, gz } = faceAt(face, x, z);
      const long = Math.hypot(gx, 1, gz) / grow;
      from.push([x, lift, z]);
      to.push([x - gx / long, lift + 1 / long, z - gz / long]);
    }
  });
  const least = (Math.abs(grow) - FOLD_TOLERANCE) ** 2;
  return Math.abs(grow) > FOLD_TOLERANCE && to.some(([x, y, z]) => from.some(([a, b, c]) => (x - a) ** 2 + (y - b) ** 2 + (z - c) ** 2 < least));
}

/**
 * Whether the wall runs into itself when the body grows: the two humps meet over a pushed in side, or the opening closes.
 * The moved surfaces then cross, or stand in the opening turned over, as a hole that is none.
 */
function wallFolds(plan: ShapedCylinderPlan, grow: number) {
  if (grow <= FOLD_TOLERANCE) return false;
  const least = (grow - FOLD_TOLERANCE) ** 2;
  return [plan.outer, plan.opening ?? []].some((loop) => {
    // The mesh's corners, and three places between each two.
    const places = loop.flatMap((p, i) => {
      const q = loop[(i + 1) % loop.length];
      return [0, 0.25, 0.5, 0.75].map((s) => ({ x: p.x + (q.x - p.x) * s, z: p.z + (q.z - p.z) * s }));
    });
    return loop.some(({ x, z, into }) => places.some((p) => (x - into.x * grow - p.x) ** 2 + (z - into.z * grow - p.z) ** 2 < least));
  });
}

/** Whether its top or its bottom runs into itself; only where the face bends enough for it is every point compared. */
function facesFold(plan: ShapedCylinderPlan, grow: number) {
  const bends = shapedFaceBends(plan.outline);
  return [plan.top, plan.bottom].some((bulge) => Math.abs(grow * bulge) * (bulge * grow < 0 ? bends.against : bends.along) > 0.95 && faceFolds(plan, bulge, grow));
}

/** How far the body can be moved in or out with its own surfaces: up to where a bend of it would fold over. */
function growFits(plan: ShapedCylinderPlan, grow: number) {
  if (grow === 0) return true;
  const far = Math.abs(grow);
  const shortest = plan.limits.bulge / 1.5;
  const under = (bulge: number) => (bulge * grow < 0 ? (0.7 * shortest * shortest) / (2 * Math.abs(bulge)) : Infinity);
  return far <= Math.min(under(plan.top), under(plan.bottom)) && !facesFold(plan, grow) && !wallFolds(plan, grow) && (far <= plan.limits.rims || (grow > 0 && plan.opening === null));
}

function wovenSolid(cad: OcctKernel, own: OwnShape, plan: ShapedCylinderPlan, grow = 0) {
  const count = plan.woven.outer.length;
  const middle = { x: plan.outline.centre.x, y: -plan.outline.centre.z };
  const sides = [
    { bulge: plan.top, rim: plan.topRim, level: plan.edge, up: 1 },
    { bulge: plan.bottom, rim: plan.bottomRim, level: plan.foot, up: -1 },
  ].map((side) => {
    const face = { bulge: side.bulge, outline: plan.outline };
    // Moved in by more than its rounding a rim ends sharp, there where a ball as large as the way touches both sides.
    const ball = Math.max(side.rim, -grow);
    const reach = (holds: Foothold[]) => holds.map((from) => moved(from, rimArc(face, from, from.into, ball), grow));
    return { ...side, rim: ball + grow, outer: reach(plan.woven.outer), opening: plan.woven.opening ? reach(plan.woven.opening) : null };
  });
  if (grow !== 0) {
    // Nothing is left between the two faces, or between the wall and the opening.
    const [upper, lower] = sides;
    const apart = (a: Moved[], b: Moved[]) => a.every(({ arc }, i) => upper.level + arc.middle - (lower.level - b[i].arc.middle) > 1e-3);
    if (!apart(upper.outer, lower.outer) || (upper.opening && lower.opening && !apart(upper.opening, lower.opening))) return null;
    const { top, bottom } = shapedFaceHeights(plan, plan.outline.centre.x, plan.outline.centre.z);
    if (!plan.opening && top - bottom + 2 * grow < 1e-3) return null;
    if (sides.some(({ outer, opening }) => opening?.some(({ arc }, i) => (outer[i].arc.x - arc.x) * -outer[i].from.into.x + (outer[i].arc.z - arc.z) * -outer[i].from.into.z < 1e-3))) return null;
  }
  const faces: ShapeHandle[] = [];
  const flat = sides.map(() => ({ outer: [] as ShapeHandle[], opening: [] as ShapeHandle[] }));
  // The points run once round from the middle of the back; the front's middle is half way.
  for (const half of [Array.from({ length: count / 2 + 1 }, (_, i) => i), Array.from({ length: count / 2 + 1 }, (_, i) => (count / 2 + i) % count)]) {
    const params = [0];
    for (let i = 1; i < half.length; i += 1) {
      const [a, b] = [plan.woven.outer[half[i - 1]], plan.woven.outer[half[i]]];
      params.push(params[i - 1] + Math.hypot(b.x - a.x, b.z - a.z));
    }
    const weave = (row: (i: number) => Weighted[]) => { faces.push(skin(cad, own, half.map(row), params)); };
    const heights = sides.map(({ level, up }) => (arc: RimArc) => level + up * arc.middle);
    for (const wall of ["outer", "opening"] as const) {
      const [upper, lower] = [sides[0][wall], sides[1][wall]];
      if (!upper || !lower) continue;
      weave((i) => [plain(upper[i].from.x, -upper[i].from.z, heights[1](lower[i].arc)), plain(upper[i].from.x, -upper[i].from.z, heights[0](upper[i].arc))]);
      sides.forEach((side) => {
        if (side.rim <= 1e-6) return;
        const halved = side[wall]!.some(({ from, arc }) => arc.nx * from.into.x + arc.nz * from.into.z > 0.2);
        const pieces = side[wall]!.map(({ arc, from }) => arcPoles(arc, from, side.rim, side.level, side.up, halved));
        for (let part = 0; part < (halved ? 2 : 1); part += 1) weave((i) => pieces[i][part]);
      });
    }
    sides.forEach((side, index) => {
      const start = (i: number) => side.outer[i].arc;
      const end = side.opening;
      if (side.bulge === 0) {
        flat[index].outer.push(border(cad, own, half.map((i) => plain(start(i).x, -start(i).z, side.level + side.up * grow)), params));
        if (end) flat[index].opening.push(border(cad, own, half.map((i) => plain(end[i].arc.x, -end[i].arc.z, side.level + side.up * grow)), params));
        return;
      }
      if (!end && grow === 0) {
        // Along a line from the middle the face is a parabola.
        const tip = side.level + side.up * side.bulge;
        weave((i) => {
          const arc = start(i);
          return [plain(middle.x, middle.y, tip), plain((middle.x + arc.x) / 2, (middle.y - arc.z) / 2, tip), plain(arc.x, -arc.z, side.level + side.up * arc.lift)];
        });
        return;
      }
      const face = { bulge: side.bulge, outline: plan.outline };
      const spot = (arc: RimArc) => [arc.x, -arc.z, side.level + side.up * arc.lift];
      weave((i) => {
        // From rim to rim, or from the middle to the rim, along the body's own face, each point moved along its normal.
        const [a, b] = end ? [side.outer[i].face, end[i].face] : [plan.outline.centre, side.outer[i].face];
        const [first, last] = end ? [spot(start(i)), spot(end[i].arc)] : [[middle.x, middle.y, side.level + side.up * (side.bulge + grow)], spot(start(i))];
        const values = Array.from({ length: ACROSS + 1 }, (_, k) => {
          if (k === 0) return first;
          if (k === ACROSS) return last;
          const part = k / ACROSS;
          const p = { x: a.x + (b.x - a.x) * part, z: a.z + (b.z - a.z) * part };
          const { lift, gx, gz } = faceAt(face, p.x, p.z);
          const long = Math.hypot(gx, 1, gz) / grow;
          return grow === 0 ? [p.x, -p.z, side.level + side.up * lift] : [p.x - gx / long, -(p.z - gz / long), side.level + side.up * (lift + 1 / long)];
        });
        return TO_BEZIER.map((row) => {
          const [x, y, z] = [0, 1, 2].map((axis) => row.reduce((sum, share, j) => sum + share * values[j][axis], 0));
          return plain(x, y, z);
        });
      });
    });
  }
  flat.forEach(({ outer, opening }) => {
    if (outer.length === 0) return;
    const face = own(cad.makeFace(own(cad.makeWire(outer))));
    faces.push(opening.length > 0 ? own(cad.addHolesInFace(face, [own(cad.makeWire(opening))])) : face);
  });
  const solid = own(cad.sewAndSolidify(faces, 1e-4));
  return cad.getVolume(solid) > 0 ? solid : own(cad.reverseShape(solid));
}

/**
 * The body grown by `grow` all round, or shrunk where that is below 0, woven from its own surfaces moved along their
 * normals: the inside of a hollow body, or the room round one. The kernel's own offset takes long on splines and gives
 * up on a rim rounded by less than the wall. Null where the body has no such inside or a bend of it would fold over.
 */
export function movedShapedCylinderSolid(cad: OcctKernel, fields: ShapedCylinderSolidFields, grow: number): ShapeHandle | null {
  const plan = shapedCylinderPlan(fields, fields);
  if (!growFits(plan, grow)) return null;
  let made: ShapeHandle | null = null;
  try {
    made = withSolidHandles(cad, (own) => {
      const solid = wovenSolid(cad, own, plan, grow);
      if (!solid || !cad.isValid(solid) || !cad.isSolid(solid)) throw new Error("The moved surfaces do not close");
      return cad.transform(solid, Z_TO_Y_UP);
    });
  } catch (error) {
    if (isKernelMemoryFault(error)) throw error;
  }
  return made;
}

export function shapedCylinderSolid(cad: OcctKernel, fields: ShapedCylinderSolidFields, options?: ProfileSolidOptions): ShapeHandle {
  const plan = shapedCylinderPlan(fields, fields);
  return withSolidHandles(cad, (own) => {
    const solid = plan.round && Math.abs(plan.width - plan.depth) < 1e-9
      ? own(profileExtrusionSolid(cad, { kind: "revolution", loops: [section(plan)], height: 1 }, options))
      : wovenSolid(cad, own, plan)!;
    return cad.transform(solid, Z_TO_Y_UP);
  });
}

/** The lone shaped cylinder of a session, placed without stretching: hollowed and offset with its own surfaces. */
export function loneShapedCylinderOf(parts: readonly CadModifierMeshPart[]) {
  const enclosure = parts.length === 1 ? parts[0].enclosure : undefined;
  if (enclosure?.kind !== "shapedCylinder") return null;
  const transform = enclosure.transform;
  return transform && (transform.length !== 12 || cadTransformRequiresGeneralTransform(transform)) ? null : enclosure;
}

/** The message of an offset that failed, word for word as in cadShell.ts, which the STEP export would have to load for it. */
const CANNOT_OFFSET_MESSAGE = "This body cannot be grown or shrunk by this distance. Choose a smaller distance.";

/** The lone shaped cylinder moved in or out, where it stands. */
export function movedShapedCylinderPart(cad: OcctKernel, part: NonNullable<ReturnType<typeof loneShapedCylinderOf>>, grow: number) {
  const { transform } = part;
  const scale = transform ? Math.hypot(transform[0], transform[4], transform[8]) : 1;
  // The kernel's own offset leaves the hole and the folds there as well, or works on such a dent for minutes. Moved in, for
  // a hollow, it still may try.
  if (scale > 1e-9 && grow > 0) {
    const plan = shapedCylinderPlan(part.fields, part.fields);
    if (wallFolds(plan, grow / scale) || facesFold(plan, grow / scale)) throw new Error(CANNOT_OFFSET_MESSAGE);
  }
  const local = scale > 1e-9 ? movedShapedCylinderSolid(cad, part.fields, grow / scale) : null;
  if (local === null) return null;
  try {
    const placed = applyCadTransform(cad, local, transform);
    if (placed !== local) cad.release(local);
    return placed;
  } catch (error) {
    cad.release(local);
    throw error;
  }
}

/** Hollowed all round; null where its own inside does not go, for the kernel to try. */
export function hollowShapedCylinderPart(cad: OcctKernel, solid: ShapeHandle, part: NonNullable<ReturnType<typeof loneShapedCylinderOf>>, wall: number) {
  const cavity = movedShapedCylinderPart(cad, part, -wall);
  if (cavity === null) return null;
  try {
    const whole = cad.getVolume(solid);
    const inside = cad.getVolume(cavity);
    const result = cad.cut(solid, cavity);
    let good = false;
    try {
      good = cad.isValid(result) && cad.subShapeCount(result, "solid") === 1 && inside > 0 && Math.abs(whole - inside - cad.getVolume(result)) < whole * 1e-5;
    } finally {
      if (!good) cad.release(result);
    }
    return good ? result : null;
  } finally {
    cad.release(cavity);
  }
}
