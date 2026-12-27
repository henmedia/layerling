import * as THREE from "three";
import { clampShaped as clamp, shapedNumberOr as numberOr, MIN_SHAPED_WALL, normalizeShapedBulge, normalizeShapedFullness, normalizeShapedRim, normalizeShapedSide, normalizeShapedWall, normalizeShapedWidest, shapedBulges, type ShapedCylinderFields } from "@/lib/shapedCylinderSettings";
import type { WorkplaneShape } from "@/types/layerling";

/*
 * The shaped cylinder: a cylinder whose top and bottom bulge out or dish in while the wall stays where it is, whose two
 * rims are rounded, which may have an opening through its middle, and whose outline may have one side pushed flat or in.
 *
 * Everything is read off one plan: the display mesh here and the exact body (shapedCylinderSolid.ts). Seen from above the
 * plan has x to the right and z to the front; the side that can be pushed in is the back one.
 *
 * - The bulge: a point that lies at the share v of the way from the middle to the outline is lifted by a * (1 - v * v).
 *   The outline itself stays level, and on a round or oval outline the face is a true paraboloid.
 * - The box: `height` is the whole body's, as on every shape. The wall's own height follows from it (`edge`).
 * - The rims: a ball rolling along the wall and the face; each point of the outline has its arc from one to the other.
 */

export * from "@/lib/shapedCylinderSettings";

/** The wall between the two faces keeps at least this much, in mm, on a body that is that high. */
const MIN_THICKNESS = 0.8;
/** The straight piece that always stays between the two rims. */
const MIN_STRAIGHT = 0.02;
const MIN_EDGE = 0.1;

type Point = { x: number; z: number };
type ShapedBox = { width: number; depth: number; height: number };

/* ---- the outline ---- */

/** Points on the outline's table; the curve between them is a cubic spline, far closer than a printer can tell. */
const TABLE = 360;

export type ShapedOutline = {
  /** The middle the bulge is measured from. */
  centre: Point;
  /** The outline at t in [0, TABLE), its derivative and its second derivative. */
  at: (t: number) => { x: number; z: number; dx: number; dz: number; ddx: number; ddz: number };
  /** The largest ball that rolls along the inside of the outline without cutting a corner. */
  reach: number;
  /** Where on the outline the direction from the middle points; v is 1 there. */
  towards: (dx: number, dz: number) => number;
  /** Parameters every mesh has a corner at: the outline's outermost points and the middles of its two sides. */
  corners: number[];
};

/** How far the back is pushed in: 0 is round, a third is flat, more than that hollow. */
function pushOf(side: number) {
  return side >= 0 ? (100 - side) / 300 : 1 / 3 - (side / 100) * (1.2 - 1 / 3);
}

/** A periodic cubic spline through values one apart. */
function periodicSpline(values: Float64Array) {
  const n = values.length;
  // M[i-1] + 4 M[i] + M[i+1] = 6 (y[i-1] - 2 y[i] + y[i+1]); solved by sweeping: the system is strongly diagonal.
  const second = new Float64Array(n);
  const right = new Float64Array(n);
  for (let i = 0; i < n; i += 1) right[i] = 6 * (values[(i + n - 1) % n] - 2 * values[i] + values[(i + 1) % n]);
  for (let round = 0; round < 40; round += 1) {
    let change = 0;
    for (let i = 0; i < n; i += 1) {
      const next = (right[i] - second[(i + n - 1) % n] - second[(i + 1) % n]) / 4;
      change = Math.max(change, Math.abs(next - second[i]));
      second[i] = next;
    }
    if (change < 1e-13) break;
  }
  return second;
}

function outlinePoints(width: number, depth: number, side: number, widest: number, fullness: number): Point[] {
  const power = 2 + (3 * fullness) / 100;
  const share = widest / 100;
  const across = (q: number) => Math.pow(Math.max(0, 1 - Math.pow(q, power)), 1 / power);
  const profile = (x: number, q: number, push: number) => q * (1 - push * (1 - x * x));
  // One quarter from the middle of a side to the outermost point, evenly spaced first across and then along.
  const quarter: Array<{ x: number; q: number }> = [];
  const turn = Math.pow(2, -1 / power);
  const steps = 700;
  for (let i = 0; i < steps; i += 1) quarter.push({ x: (turn * i) / steps, q: across((turn * i) / steps) });
  for (let i = steps; i >= 0; i -= 1) quarter.push({ x: across((turn * i) / steps), q: (turn * i) / steps });
  const highest = (push: number) => quarter.reduce((most, { x, q }) => Math.max(most, profile(x, q, push)), 0);
  const half = width / 2;
  // The widest place lies `share` of the depth from the back.
  const line = -depth / 2 + share * depth;
  const front = (1 - share) * depth;
  const rear = (push: number) => {
    const back = (share * depth) / highest(push);
    return quarter.map(({ x, q }) => ({ x: x * half, z: line - profile(x, q, push) * back }));
  };
  const sharpest = Math.min(width, depth) / 20;
  // The middle of the back never comes nearer to the front than a fifth of the depth, and from the body's middle every
  // place of the outline stays in sight: the bulge is measured along those lines.
  const fits = (push: number) => {
    const points = rear(push);
    const middle = (points[0].z + depth / 2) / 2;
    if (points[0].z > depth * 0.3) return false;
    // Nor do the two humps get sharper than a twentieth of the body's shorter side.
    for (let i = 24; i + 24 < points.length; i += 8) {
      const [a, b, c] = [points[i - 24], points[i], points[i + 24]];
      const twice = Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x));
      const sides = Math.hypot(b.x - a.x, b.z - a.z) * Math.hypot(c.x - b.x, c.z - b.z) * Math.hypot(c.x - a.x, c.z - a.z);
      if (sides < 2 * twice * sharpest) return false;
    }
    return points.every((p, i) => {
      if (i === 0) return true;
      const [rx, rz] = [p.x, p.z - middle];
      const [dx, dz] = [p.x - points[i - 1].x, p.z - points[i - 1].z];
      return rx * dz - rz * dx >= 0.2 * Math.hypot(rx, rz) * Math.hypot(dx, dz);
    });
  };
  let push = pushOf(side);
  if (push > 1 / 3 && !fits(push)) {
    let low = 1 / 3;
    let high = push;
    for (let i = 0; i < 30; i += 1) {
      const middle = (low + high) / 2;
      if (fits(middle)) low = middle;
      else high = middle;
    }
    push = low;
  }
  const upper = rear(push);
  const lower = quarter.map(({ x, q }) => ({ x: x * half, z: line + q * front }));
  const flipped = (points: Point[]) => points.map(({ x, z }) => ({ x: -x, z }));
  // From the middle of the back to the right, over the front and back on the left.
  return [
    ...upper, ...lower.slice(0, -1).reverse(),
    ...flipped(lower).slice(1), ...flipped(upper).slice(0, -1).reverse().slice(0, -1),
  ];
}

/** The most the outline may turn from one point of its table to the next, in radians, before the points move closer together there. */
const TABLE_TURN = 0.1;

/**
 * How far along the outline each point of its table lies: evenly spaced, and on an outline with tight ends - a long oval, a
 * narrow bean - closer where it turns. Evenly spaced the points passed a tight end by: 210 mm came out 0.12 mm short.
 */
function tablePlaces(dense: Point[], along: Float64Array) {
  const count = dense.length;
  const even = Array.from({ length: TABLE }, (_, i) => (along[count] * i) / TABLE);
  const turned = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const [a, b, c] = [dense[(i + count - 1) % count], dense[i], dense[(i + 1) % count]];
    const [ux, uz, vx, vz] = [b.x - a.x, b.z - a.z, c.x - b.x, c.z - b.z];
    // Half of a corner's turn belongs to the piece before it, half to the one after.
    const half = Math.abs(Math.atan2(ux * vz - uz * vx, ux * vx + uz * vz)) / 2;
    if (i > 0) turned[i] += half;
    turned[i + 1] += half;
    if (i === 0) turned[count] += half;
  }
  for (let i = 0; i < count; i += 1) turned[i + 1] += turned[i];
  let slot = 0;
  let last = 0;
  let sharpest = 0;
  for (let i = 1; i <= TABLE; i += 1) {
    const want = (along[count] * i) / TABLE;
    while (slot + 1 < count && along[slot + 1] < want) slot += 1;
    const now = turned[slot] + ((turned[slot + 1] - turned[slot]) * (want - along[slot])) / Math.max(1e-12, along[slot + 1] - along[slot]);
    sharpest = Math.max(sharpest, now - last);
    last = now;
  }
  if (sharpest <= TABLE_TURN) return even;
  // Half of the points go by the way, half by the turn.
  const share = (i: number) => along[i] / along[count] + turned[i] / turned[count];
  slot = 0;
  let places = even.map((_, i) => {
    const want = (2 * i) / TABLE;
    while (slot + 1 < count && share(slot + 1) < want) slot += 1;
    return along[slot] + ((along[slot + 1] - along[slot]) * (want - share(slot))) / Math.max(1e-12, share(slot + 1) - share(slot));
  });
  // Where the bend changes at once the points close up over a few: the spline between them runs on smoothly.
  for (let round = 0; round < 8; round += 1) {
    const before = places;
    places = before.map((place, i) => (i === 0 ? 0 : (before[i - 1] + 2 * place + (i + 1 < TABLE ? before[i + 1] : along[count])) / 4));
  }
  return places;
}

function buildOutline(width: number, depth: number, side: number, widest: number, fullness: number): ShapedOutline {
  const dense = outlinePoints(width, depth, side, widest, fullness);
  const count = dense.length;
  const along = new Float64Array(count + 1);
  for (let i = 0; i < count; i += 1) {
    const next = dense[(i + 1) % count];
    along[i + 1] = along[i] + Math.hypot(next.x - dense[i].x, next.z - dense[i].z);
  }
  const xs = new Float64Array(TABLE);
  const zs = new Float64Array(TABLE);
  const places = tablePlaces(dense, along);
  let slot = 0;
  for (let i = 0; i < TABLE; i += 1) {
    const want = places[i];
    while (along[slot + 1] < want) slot += 1;
    const part = (want - along[slot]) / Math.max(1e-12, along[slot + 1] - along[slot]);
    const next = dense[(slot + 1) % count];
    xs[i] = dense[slot].x + (next.x - dense[slot].x) * part;
    zs[i] = dense[slot].z + (next.z - dense[slot].z) * part;
  }
  // Left and right are the same to the last digit.
  for (let i = 0; i <= TABLE / 2; i += 1) {
    const other = (TABLE - i) % TABLE;
    const x = other === i ? 0 : (xs[i] - xs[other]) / 2;
    const z = (zs[i] + zs[other]) / 2;
    xs[i] = x; xs[other] = other === i ? 0 : -x; zs[i] = z; zs[other] = z;
  }
  const mx = periodicSpline(xs);
  const mz = periodicSpline(zs);
  const piece = (values: Float64Array, second: Float64Array, i: number, s: number) => {
    const j = (i + 1) % TABLE;
    const r = 1 - s;
    return [
      r * values[i] + s * values[j] + ((r * r * r - r) * second[i] + (s * s * s - s) * second[j]) / 6,
      values[j] - values[i] + ((1 - 3 * r * r) * second[i] + (3 * s * s - 1) * second[j]) / 6,
      r * second[i] + s * second[j],
    ];
  };
  const at = (t: number) => {
    const wrapped = ((t % TABLE) + TABLE) % TABLE;
    const i = Math.min(TABLE - 1, Math.floor(wrapped));
    const [x, dx, ddx] = piece(xs, mx, i, wrapped - i);
    const [z, dz, ddz] = piece(zs, mz, i, wrapped - i);
    return { x, z, dx, dz, ddx, ddz };
  };
  const centre = { x: 0, z: (zs[0] + zs[TABLE / 2]) / 2 };

  // The directions from the middle, rising all the way round.
  const angles = new Float64Array(TABLE + 1);
  for (let i = 0; i < TABLE; i += 1) {
    let angle = Math.atan2(zs[i] - centre.z, xs[i]);
    if (i > 0) while (angle < angles[i - 1] - Math.PI) angle += 2 * Math.PI;
    angles[i] = angle;
  }
  angles[TABLE] = angles[0] + 2 * Math.PI;
  const towards = (dx: number, dz: number) => {
    let angle = Math.atan2(dz, dx);
    while (angle < angles[0]) angle += 2 * Math.PI;
    while (angle >= angles[TABLE]) angle -= 2 * Math.PI;
    let low = 0;
    let high = TABLE;
    while (high - low > 1) {
      const middle = (low + high) >> 1;
      if (angles[middle] <= angle) low = middle;
      else high = middle;
    }
    let t = low + (angle - angles[low]) / Math.max(1e-12, angles[low + 1] - angles[low]);
    const length = Math.hypot(dx, dz);
    const ux = dx / length;
    const uz = dz / length;
    for (let round = 0; round < 4; round += 1) {
      const p = at(t);
      const off = p.x * uz - (p.z - centre.z) * ux;
      const slope = p.dx * uz - p.dz * ux;
      if (Math.abs(slope) < 1e-12) break;
      const step = off / slope;
      t -= step;
      if (Math.abs(step) < 1e-10) break;
    }
    return t;
  };

  const points = Array.from({ length: TABLE }, (_, i) => at(i));
  const corners = new Set([0, TABLE / 2]);
  const refine = (start: number, value: (t: number) => number) => {
    let low = start - 1;
    let high = start + 1;
    for (let round = 0; round < 60; round += 1) {
      const a = low + (high - low) / 3;
      const b = high - (high - low) / 3;
      if (value(a) > value(b)) high = b;
      else low = a;
    }
    return (low + high) / 2;
  };
  const right = refine(points.reduce((best, p, i) => (p.x > points[best].x ? i : best), 0), (t) => at(t).x);
  corners.add(right).add(TABLE - right);
  const rear = points.reduce((best, p, i) => (i <= TABLE / 2 && p.z < points[best].z - 1e-9 ? i : best), 0);
  if (rear > 0) {
    const peak = refine(rear, (t) => -at(t).z);
    if (peak > 0.5) corners.add(peak).add(TABLE - peak);
  }
  return { centre, at, reach: ballRoom(points, 1), towards, corners: [...corners].sort((a, b) => a - b) };
}

/** Into the body from the outline: the outline runs with the body on its right as the plan is seen from above. */
const inward = (p: { dx: number; dz: number }) => {
  const length = Math.hypot(p.dx, p.dz) || 1;
  return { x: -p.dz / length, z: p.dx / length };
};

/** The largest ball that touches the curve at any one point without reaching over it elsewhere; `side` -1 for the far side. */
function ballRoom(points: ReadonlyArray<{ x: number; z: number; dx: number; dz: number }>, side: 1 | -1) {
  const n = points.length;
  const xs = new Float64Array(n);
  const zs = new Float64Array(n);
  for (let i = 0; i < n; i += 1) {
    xs[i] = points[i].x;
    zs[i] = points[i].z;
  }
  let room = Infinity;
  for (let i = 0; i < n; i += 1) {
    const p = points[i];
    const len = Math.hypot(p.dx, p.dz) || 1;
    const nx = (side * -p.dz) / len;
    const nz = (side * p.dx) / len;
    const ix = xs[i];
    const iz = zs[i];
    for (let j = 0; j < n; j += 1) {
      const x = xs[j] - ix;
      const z = zs[j] - iz;
      const into = nx * x + nz * z;
      const square = x * x + z * z;
      if (square > 1e-12 && into > square * 1e-9) {
        const radius = square / (2 * into);
        if (radius < room) room = radius;
      }
    }
  }
  return room;
}

/** A few results kept: the plan is asked for by the mesh, the panel and the handles on every redraw. */
function remember<Value>(limit: number) {
  const kept = new Map<string, Value>();
  return (key: string, make: () => Value) => {
    const found = kept.get(key);
    if (found !== undefined) {
      kept.delete(key);
      kept.set(key, found);
      return found;
    }
    const value = make();
    kept.set(key, value);
    if (kept.size > limit) kept.delete(kept.keys().next().value as string);
    return value;
  };
}


const unitOutlines = remember<ShapedOutline>(64);

/** buildOutline is homogeneous of degree 1 in (width, depth); reuse a unit-width outline across uniform resizes. */
function outlineFor(width: number, depth: number, side: number, widest: number, fullness: number): ShapedOutline {
  const aspect = Math.round((depth / width) * 1e9) / 1e9;
  const unit = unitOutlines([aspect, side, widest, fullness].join("|"), () => buildOutline(1, aspect, side, widest, fullness));
  if (width === 1 && depth === aspect) return unit;
  const scaleX = width;
  // Re-evaluate only if aspect rounding changed depth noticeably; exact width scaling matches buildOutline to machine precision.
  if (Math.abs(aspect * width - depth) > 1e-9 * Math.max(1, depth)) {
    return buildOutline(width, depth, side, widest, fullness);
  }
  return {
    centre: { x: unit.centre.x * scaleX, z: unit.centre.z * scaleX },
    at: (t: number) => {
      const p = unit.at(t);
      return {
        x: p.x * scaleX,
        z: p.z * scaleX,
        dx: p.dx * scaleX,
        dz: p.dz * scaleX,
        ddx: p.ddx * scaleX,
        ddz: p.ddz * scaleX,
      };
    },
    reach: unit.reach * scaleX,
    towards: unit.towards,
    corners: unit.corners,
  };
}

/* ---- the plan ---- */

/** A place on a wall, and the way from there into the body. */
export type Foothold = Point & { into: Point };

export type ShapedCylinderPlan = {
  width: number;
  depth: number;
  height: number;
  outline: ShapedOutline;
  /** Where the mesh has its corners on the outside, and on the opening's wall if there is one. */
  outer: Foothold[];
  opening: Foothold[] | null;
  /** The same two, as far apart as the exact body's splines need them: they bend between their points, so a third will do. */
  woven: { outer: Foothold[]; opening: Foothold[] | null };
  /** How far the mesh may stay from the true curve over the rims and across the faces, in mm. */
  chord: number;
  round: boolean;
  /** The bulges as built, up from the top's edge and down from the bottom's; less than asked where the body would get too thin. */
  top: number;
  bottom: number;
  /** The heights of the bottom's and of the top's sharp edge in the box. */
  foot: number;
  edge: number;
  topRim: number;
  bottomRim: number;
  /** The wall round the opening, or null for a solid body. */
  wall: number | null;
  /** The most each setting can be with all the others as they are. */
  limits: { bulge: number; rims: number; wall: number; dish: number };
};

type Face = { bulge: number; outline: ShapedOutline };

/** How far a face stands above its edge at a place, and how it slopes there. */
export function faceAt(face: Face, x: number, z: number) {
  if (face.bulge === 0) return { lift: 0, gx: 0, gz: 0 };
  const { centre } = face.outline;
  const px = x - centre.x;
  const pz = z - centre.z;
  const length = Math.hypot(px, pz);
  if (length < 1e-9) return { lift: face.bulge, gx: 0, gz: 0 };
  const p = face.outline.at(face.outline.towards(px, pz));
  const rx = p.x - centre.x;
  const rz = p.z - centre.z;
  const v = length / Math.hypot(rx, rz);
  const turn = rx * p.dz - rz * p.dx;
  const pull = -2 * face.bulge * v;
  return { lift: face.bulge * (1 - v * v), gx: (pull * p.dz) / turn, gz: (-pull * p.dx) / turn };
}

export type RimArc = {
  /** Where the ball leaves the face, and the face's own direction outwards there. */
  x: number;
  z: number;
  lift: number;
  nx: number;
  ny: number;
  nz: number;
  /** The ball's middle, its height over the face's edge. */
  cx: number;
  cz: number;
  middle: number;
};

/** The ball of radius `r` that touches the wall at `p` (into the body: `into`) and the face. */
export function rimArc(face: Face, p: Point, into: Point, r: number): RimArc {
  const cx = p.x + into.x * r;
  const cz = p.z + into.z * r;
  let x = cx;
  let z = cz;
  let at = faceAt(face, x, z);
  // Each step goes as far as the last two say: on a dished face plain steps swing to and fro, for up to 40 rounds, and on a
  // deep one with a large rim they never came to rest.
  let [stepX, stepZ, share] = [0, 0, 1];
  for (let round = 0; round < (face.bulge === 0 || r === 0 ? 0 : 40); round += 1) {
    const long = Math.hypot(at.gx, 1, at.gz);
    const wayX = cx - (r * at.gx) / long - x;
    const wayZ = cz - (r * at.gz) / long - z;
    if (round > 0) {
      const [turnX, turnZ] = [wayX - stepX, wayZ - stepZ];
      const square = turnX * turnX + turnZ * turnZ;
      if (square > 0) share = clamp((-share * (stepX * turnX + stepZ * turnZ)) / square, 0.2, 2);
    }
    [stepX, stepZ] = [wayX, wayZ];
    x += share * wayX;
    z += share * wayZ;
    at = faceAt(face, x, z);
    if (Math.hypot(wayX, wayZ) < 1e-7) break;
  }
  const long = Math.hypot(at.gx, 1, at.gz);
  const ny = 1 / long;
  return { x, z, lift: at.lift, nx: -at.gx / long, ny, nz: -at.gz / long, cx, cz, middle: at.lift - r * ny };
}

/** The highest point of an arc from the wall to the face, over the face's edge. */
function arcTop(arc: RimArc, into: Point, r: number) {
  // The arc runs in the plane of the two directions; it passes its highest point when it turns by more than a quarter.
  const back = arc.nx * into.x + arc.nz * into.z;
  if (r === 0 || back <= 0) return arc.lift;
  const ex = arc.nx - back * into.x;
  const ez = arc.nz - back * into.z;
  return arc.middle + (r * arc.ny) / Math.hypot(ex, arc.ny, ez);
}

/**
 * The strongest bend of the two faces for each mm of bulge, against the bulge and along with it. A face is its bulge times
 * the square of the share of the way to the outline: from the middle out it bends evenly, but across that more where the
 * outline has a hump, and the other way round where a side is pushed in.
 */
export function shapedFaceBends(outline: ShapedOutline) {
  let [against, along] = [0, 0];
  for (let t = 0; t < TABLE; t += 1) {
    const p = outline.at(t);
    const speed = Math.hypot(p.dx, p.dz);
    const [x, z] = [p.x - outline.centre.x, p.z - outline.centre.z];
    // The middle's distance from the tangent, the way along it, and the outline's own bend, outwards positive.
    const off = (x * p.dz - z * p.dx) / speed;
    const past = (x * p.dx + z * p.dz) / speed;
    const across = (2 * (p.dx * p.ddz - p.dz * p.ddx)) / speed ** 3 / off;
    const straight = 2 / off ** 2 + across * (past / off) ** 2;
    const mixed = -across * (past / off);
    const middle = (straight + across) / 2;
    const reach = Math.hypot((straight - across) / 2, mixed);
    against = Math.max(against, middle + reach);
    along = Math.max(along, reach - middle);
  }
  return { against, along };
}

const plans = remember<ShapedCylinderPlan>(48);

/** How far a chord may stay from the true curve, in mm; less on a very small body. */
const chordOf = (width: number, depth: number) => clamp(Math.min(width, depth) / 3000, 0.0015, 0.01);

/** From about this many triangles on the mesh gets coarser, little by little: some tools take 20,000 at the most. */
const FINE_TRIANGLES = 19_000;

/**
 * The chords of a mesh whose triangle upper bound stays at or under `FINE_TRIANGLES`: `around` the outline and `across` it,
 * over the rims and the faces. One body goes over into the next without a jump. Beside the humps of a pushed in side a face
 * bends most round the outline: there the rows across give way somewhat faster while the outline still shrinks too.
 */
function meshChords(fine: number, side: number, trianglesAt: (around: number, across: number) => number) {
  if (trianglesAt(fine, fine) <= FINE_TRIANGLES) return { around: fine, across: fine };
  const bias = 0.35 * clamp(-side / 20, 0, 1);
  const pair = (t: number) => ({ around: fine * t ** (1 - bias), across: fine * t ** (1 + bias) });
  const over = (t: number) => {
    const { around, across } = pair(t);
    return trianglesAt(around, across) > FINE_TRIANGLES;
  };
  let low = 1;
  let high = 2;
  while (over(high) && high < 1e6) {
    low = high;
    high *= 2;
  }
  for (let i = 0; i < 24; i += 1) {
    const middle = (low + high) / 2;
    if (over(middle)) low = middle;
    else high = middle;
  }
  return pair(high);
}

/** The exact body's splines go by points this much further off the straight line between two; the humps of a pushed in side need more of them. */
const wovenChord = (side: number) => (side < 0 ? 4 : 10);

/** How much longer one step of the exact body's splines may be than the one before it, as a share of the way between. */
const STEP_GROWTH = 0.4;

const ROUND_SLOTS = 48;

const outlineSpansCache = new WeakMap<ShapedOutline, { marks: number[]; spans: Array<Array<{ speed: number; bend: number; step: number }>> }>();

/** Speed and bend sampled along each span of the half-outline, shared by `roundAbout` and the triangle budget. */
function outlineSpans(outline: ShapedOutline) {
  const cached = outlineSpansCache.get(outline);
  if (cached) return cached;
  const marks = outline.corners.filter((t) => t <= TABLE / 2 + 1e-9);
  const spans = marks.slice(1).map((to, i) => {
    const from = marks[i];
    const step = (to - from) / ROUND_SLOTS;
    return Array.from({ length: ROUND_SLOTS }, (_, s) => {
      const p = outline.at(from + step * (s + 0.5));
      const speed = Math.hypot(p.dx, p.dz);
      const bend = Math.abs(p.dx * p.ddz - p.dz * p.ddx) / Math.max(1e-12, speed ** 3);
      return { speed, bend, step };
    });
  });
  const result = { marks, spans };
  outlineSpansCache.set(outline, result);
  return result;
}

/** Uncapped upper bound on `roundAbout`'s vertex count for `chord`, smooth even past the 64-step cap on 400-500 mm bodies. */
function outlineCountBound(spans: ReturnType<typeof outlineSpans>["spans"], girth: number, chord: number) {
  const base = 64 / girth ** 2;
  let half = 0;
  for (const span of spans) {
    let sum = 0;
    for (const { speed, bend, step } of span) sum += speed * Math.sqrt(bend / (8 * chord) + base) * step;
    half += Math.max(6, sum + 1);
  }
  return 2 * (half + 2);
}

/**
 * Parameters round the outline, closer where it bends more, the same left and right. `graded`: for splines, which swing out
 * where a long step follows a short one, the steps grow little by little; at the widest place of a body that is widest near
 * its front they swung 0.2 mm past it.
 */
function roundAbout(outline: ShapedOutline, girth: number, chord: number, graded = false) {
  const { marks, spans } = outlineSpans(outline);
  const result: number[] = [];
  const slots = ROUND_SLOTS;
  const base = 64 / girth ** 2;
  const pulls = spans.map((span) => span.map(({ speed, bend }) => ({ speed, by: speed * Math.sqrt(bend / (8 * chord) + base) })));
  if (graded) {
    // Where the bend changes at once - at the widest place, off the middle - the spline can only cut across: over a short way.
    for (let i = 1; i < pulls.length; i += 1) {
      const [before, after] = [pulls[i - 1][slots - 1], pulls[i][0]];
      if (Math.abs(Math.log((before.by * after.speed) / (after.by * before.speed))) < 0.1) continue;
      before.by *= 2;
      after.by *= 2;
    }
    const all = pulls.flatMap((part, i) => part.map((slot) => ({ slot, way: (slot.speed * (marks[i + 1] - marks[i])) / slots })));
    for (const run of [all, [...all].reverse()]) {
      let step = Infinity;
      for (const { slot, way } of run) {
        step = Math.min(slot.speed / slot.by, step + STEP_GROWTH * way);
        slot.by = slot.speed / step;
      }
    }
  }
  for (let i = 0; i + 1 < marks.length; i += 1) {
    const [from, to] = [marks[i], marks[i + 1]];
    const sums = [0];
    for (let s = 0; s < slots; s += 1) sums.push(sums[s] + (pulls[i][s].by * (to - from)) / slots);
    const steps = clamp(Math.ceil(sums[slots]), 6, 64);
    for (let step = 0; step < steps; step += 1) {
      const want = (sums[slots] * step) / steps;
      let slot = 0;
      while (slot < slots - 1 && sums[slot + 1] < want) slot += 1;
      result.push(from + ((to - from) * (slot + (want - sums[slot]) / Math.max(1e-12, sums[slot + 1] - sums[slot]))) / slots);
    }
  }
  result.push(marks[marks.length - 1]);
  const other = result.slice(1, -1).reverse().map((t) => TABLE - t);
  return [...result, ...other];
}

type Asked = { width: number; depth: number; top: number; bottom: number; topRim: number; bottomRim: number; wall: number; side: number; widest: number; fullness: number };

/** The body for a wall of any height: `at(edge)` says how far the faces reach over and under it. */
function bodyOf({ width, depth, topRim, bottomRim, side, widest, fullness, ...asked }: Asked) {
  const outline = outlineFor(width, depth, side, widest, fullness);
  const fine = chordOf(width, depth);
  // The mesh's own corners: the box is exactly as large as what is drawn.
  const spotTs = roundAbout(outline, width + depth, fine);
  const spots = spotTs.map((t) => outline.at(t));

  // The opening: the outline moved in by the wall, the same all round. It stops where a corner of it would get sharp.
  // Moved in by more than the middle lies from any of its tangents, it would no longer run round the middle either.
  const dense = [...spots, ...Array.from({ length: TABLE }, (_, i) => outline.at(i))];
  const about = dense.reduce((least, p) => Math.min(least, ((p.x - outline.centre.x) * p.dz - (p.z - outline.centre.z) * p.dx) / Math.hypot(p.dx, p.dz)), Infinity);
  // On a very narrow body the middle can even lie beyond a tangent: no room for rims or an opening then.
  const room = Math.max(0, Math.min(outline.reach, about));
  const disc = side === 100 && widest === 50 && fullness === 0 && Math.abs(width - depth) < 1e-9;
  const wallLimit = disc ? room - Math.min(0.5, room * 0.1) : room * 0.8;
  const wall = asked.wall > 0 && wallLimit > 0.01 ? clamp(asked.wall, Math.min(MIN_SHAPED_WALL, wallLimit), wallLimit) : null;
  const inset = wall ?? 0;

  // The rims: no larger than the ball that fits into the outline, half of the wall, and the dent seen from the opening.
  let ball = room * 0.85;
  let inner = 0;
  if (wall !== null) {
    const closer = Array.from({ length: TABLE / 3 }, (_, i) => outline.at(i * 3));
    const hole = closer.map((p) => ({ x: p.x + inward(p).x * inset, z: p.z + inward(p).z * inset, dx: p.dx, dz: p.dz }));
    ball = Math.min(ball, wall * 0.46, ballRoom(hole, -1) * 0.85);
    inner = hole.reduce((least, h) => Math.min(least, shareAt(outline, h)), 1);
  }
  /** What a dished face goes down by at the most, for each mm of its bulge. */
  const deep = Math.max(1e-3, 1 - inner * inner);
  // Over the whole outline: the mesh's corners lie far apart on a flat side and miss its nearest place.
  const shortest = dense.reduce((least, p) => Math.min(least, Math.hypot(p.x - outline.centre.x, p.z - outline.centre.z)), Infinity);
  // A ball in a dome fits under it only while it is rounder than the dome.
  // On a dished face it touches further in, by the face's slope: that place, too, stays short of the middle. Round an
  // opening the ball on the other side touches as much nearer to its own wall.
  const under = (bulge: number) => {
    if (bulge > 0) return (0.7 * shortest * shortest) / (2 * bulge);
    if (bulge === 0 || wall !== null) return Infinity;
    const slope = (-2 * bulge) / shortest;
    return ball / (1 + slope / Math.hypot(1, slope));
  };
  const holds = (points: Array<{ x: number; z: number; dx: number; dz: number }>) => {
    const outer: Foothold[] = points.map((p) => ({ x: p.x, z: p.z, into: inward(p) }));
    const opening: Foothold[] | null = wall === null ? null : outer.map((p) => ({ x: p.x + p.into.x * inset, z: p.z + p.into.z * inset, into: { x: -p.into.x, z: -p.into.z } }));
    return { outer, opening };
  };
  /** Steeper than this the faces would stand on end where the outline comes near to the middle. */
  const steepest = shortest * 1.5;
  // Upper bound on the mesh's rows (with per-rim/face step floors, Math.ceil margins, and smooth turn-on at rim/bulge = 0).
  const loops = wall === null ? 1 : 2;
  const spans = outlineSpans(outline).spans;
  const slopeBase = Math.max(about, 1e-6);
  const rimRows = (turn: number, rim: number, across: number) => {
    const v = (turn * turn * rim) / (8 * across);
    return Math.min(96, 2 + (81 + v * v) ** 0.25);
  };
  const rowsAt = (across: number) =>
    [[asked.top, topRim], [asked.bottom, bottomRim]].reduce((sum, [wanted, askedRim]) => {
      const bulge = clamp(wanted, -steepest, steepest);
      const rim = Math.max(0, Math.min(askedRim, ball));
      const face = Math.min(40, 1 + Math.sqrt(10 + Math.abs(bulge) / (4 * across))) - (wall === null ? 0.5 : 0);
      const steepTurn = Math.PI / 2 + Math.atan((2 * (wall === null ? Math.max(0, -bulge) : Math.abs(bulge))) / slopeBase);
      const rims = rimRows(steepTurn, rim, across) + (wall === null ? 0 : rimRows(Math.PI / 2, rim, across));
      return sum + rims + face;
    }, loops);
  const chords = meshChords(fine, side, (around, across) => 2 * outlineCountBound(spans, width + depth, around) * rowsAt(across));
  const base = holds(spots);
  const meshTs = chords.around > fine ? roundAbout(outline, width + depth, chords.around) : spotTs;
  const halfMeshTs = meshTs.slice(0, meshTs.length / 2 + 1);
  const defaultMesh = chords.around > fine ? holds(meshTs.map((t) => outline.at(t))) : base;
  let cachedWoven: { outer: Foothold[]; opening: Foothold[] | null } | null = null;
  const getWoven = () => (cachedWoven ??= holds(roundAbout(outline, width + depth, fine * wovenChord(side), true).map((t) => outline.at(t))));
  // Sample the symmetric half-outline every 2 deg + corners (95 pts) lazily: only needed when bulges or rims are non-zero.
  let cachedSampled: { places: Foothold[]; placeTs: number[]; placeOpening: boolean[] } | null = null;
  const getSampled = () => {
    if (cachedSampled) return cachedSampled;
    const sampledTs = [
      ...Array.from({ length: TABLE / 4 + 1 }, (_, i) => i * 2),
      ...outline.corners.filter((t) => t <= TABLE / 2 + 1e-9),
    ];
    const sampled = holds(sampledTs.map((t) => outline.at(t)));
    cachedSampled = {
      places: sampled.opening ? [...sampled.outer, ...sampled.opening] : sampled.outer,
      placeTs: sampled.opening ? [...sampledTs, ...sampledTs] : sampledTs,
      placeOpening: sampled.opening ? [...sampledTs.map(() => false), ...sampledTs.map(() => true)] : sampledTs.map(() => false),
    };
    return cachedSampled;
  };
  /** Whether a dished face keeps its order with a rim of `r`: seen from above none of the strips the mesh lays over it, from the touching balls to the middle or to the opening, folds over. */
  const ordered = (face: Face, r: number) => {
    const from = base.outer.map((p) => rimArc(face, p, p.into, r));
    const to = base.opening?.map((p) => rimArc(face, p, p.into, r));
    const turn = (a: Point, b: Point, c: Point) => (b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x);
    const { centre } = outline;
    return base.outer.every((_, i) => {
      const j = (i + 1) % base.outer.length;
      // The same strip without a rim says which way it goes, and how wide it is.
      if (!to || !base.opening) return turn(centre, from[i], from[j]) > 0.02 * turn(centre, base.outer[i], base.outer[j]);
      return turn(from[i], from[j], to[j]) > 0.02 * turn(base.outer[i], base.outer[j], base.opening[j]) && turn(from[i], to[j], to[i]) > 0.02 * turn(base.outer[i], base.opening[j], base.opening[i]);
    });
  };
  /** The largest rim a face takes, up to `r`; kept, as the search for a height asks for the same one again and again. */
  const rimFor = (face: Face, r: number) => (face.bulge >= 0 || r <= 0 ? r : rimsFound(`${face.bulge}|${r}`, () => findRim(face, r)));
  const rimsFound = remember<number>(16);
  const findRim = (face: Face, r: number) => {
    if (ordered(face, r)) return r;
    let low = 0;
    let high = r;
    for (let i = 0; i < 8; i += 1) {
      const middle = (low + high) / 2;
      if (ordered(face, middle)) low = middle;
      else high = middle;
    }
    return low;
  };
  const at = (edge: number, flatter = 1) => {
    if (asked.top === 0 && asked.bottom === 0 && topRim === 0 && bottomRim === 0) {
      return { top: 0, bottom: 0, topRim: 0, bottomRim: 0, up: 0, down: 0, topAt: null as number | null, bottomAt: null as number | null, edge };
    }
    // A face that dishes in keeps a floor over the other one.
    const [wantTop, wantBottom] = [asked.top, asked.bottom].map((bulge) => clamp(bulge, -steepest, steepest) * flatter);
    const floor = Math.min(MIN_THICKNESS, edge * 0.5);
    const dish = -Math.min(0, wantTop) - Math.min(0, wantBottom);
    const space = (edge - floor) / deep + Math.max(0, wantTop) + Math.max(0, wantBottom);
    const share = dish > space ? space / dish : 1;
    const top = wantTop < 0 ? wantTop * share : wantTop;
    const bottom = wantBottom < 0 ? wantBottom * share : wantBottom;
    const { places, placeTs, placeOpening } = getSampled();
    const faces = [{ bulge: top, outline }, { bulge: bottom, outline }];
    const full = [rimFor(faces[0], Math.min(topRim, ball, under(top))), rimFor(faces[1], Math.min(bottomRim, ball, under(bottom)))];
    const arcs = (rims: number[]) => places.map((p) => faces.map((face, i) => rimArc(face, p, p.into, rims[i])));
    const straight = (all: RimArc[][]) => all.reduce((least, [upper, lower]) => Math.min(least, edge + upper.middle + lower.middle), Infinity);
    let rims = full;
    let made = arcs(rims);
    const least = Math.min(MIN_STRAIGHT, edge * 0.5);
    if (straight(made) < least && (rims[0] > 0 || rims[1] > 0)) {
      // The straight piece shrinks almost evenly with the rims: a few steps of the secant find where it is just left.
      let low = 0;
      let lowValue = edge - least;
      let high = 1;
      let highValue = straight(made) - least;
      for (let i = 0; i < 12 && high - low > 1e-6; i += 1) {
        const guess = low + ((high - low) * lowValue) / (lowValue - highValue);
        const middle = clamp(guess, low + (high - low) * 0.02, high - (high - low) * 0.02);
        const value = straight(arcs(full.map((r) => r * middle))) - least;
        if (value < 0) { high = middle; highValue = value; } else { low = middle; lowValue = value; }
        if (value >= 0 && value < 1e-4) break;
      }
      rims = full.map((r) => r * low);
      made = arcs(rims);
    }
    const reach = [0, 1].map((i) => {
      let bestVal = wall === null ? faces[i].bulge : -Infinity;
      let bestK = -1;
      for (let k = 0; k < made.length; k += 1) {
        const value = arcTop(made[k][i], places[k].into, rims[i]);
        if (value > bestVal) { bestVal = value; bestK = k; }
      }
      if (bestK < 0) return { val: bestVal, t: null as number | null };
      const t0 = placeTs[bestK];
      const isOpening = placeOpening[bestK];
      const atT = (t: number) => {
        const p = outline.at(t);
        const into = inward(p);
        const q = isOpening ? { x: p.x + into.x * inset, z: p.z + into.z * inset } : p;
        const dir = isOpening ? { x: -into.x, z: -into.z } : into;
        return arcTop(rimArc(faces[i], q, dir, rims[i]), dir, rims[i]);
      };
      // Golden-section refinement over +-2 deg (14 evaluations -> 0.012 deg bracket).
      const phi = (Math.sqrt(5) - 1) / 2;
      let low = Math.max(0, t0 - 2);
      let high = Math.min(TABLE / 2, t0 + 2);
      let a = high - phi * (high - low);
      let b = low + phi * (high - low);
      let fa = atT(a);
      let fb = atT(b);
      for (let round = 0; round < 12; round += 1) {
        if (fa > fb) { high = b; b = a; fb = fa; a = high - phi * (high - low); fa = atT(a); }
        else { low = a; a = b; fa = fb; b = low + phi * (high - low); fb = atT(b); }
      }
      const peakT = fa > fb ? a : b;
      const peakVal = Math.max(fa, fb);
      return peakVal > bestVal ? { val: peakVal, t: peakT } : { val: bestVal, t: t0 };
    });
    return { top, bottom, topRim: rims[0], bottomRim: rims[1], up: reach[0].val, down: reach[1].val, topAt: reach[0].t, bottomAt: reach[1].t, edge };
  };
  /** Place a mesh vertex at any off-corner top/bottom peak so the display mesh hits the exact box height too. */
  const meshAt = (peaks: Array<number | null>) => {
    const ts = [...halfMeshTs];
    const locked = outline.corners.filter((t) => t <= TABLE / 2 + 1e-9);
    let changed = false;
    for (const peak of peaks) {
      if (peak === null || peak <= 0.02 || peak >= TABLE / 2 - 0.02) continue;
      let idx = -1;
      for (let i = 0; i + 1 < ts.length; i += 1) {
        if (ts[i] <= peak && peak <= ts[i + 1]) { idx = i; break; }
      }
      if (idx < 0) continue;
      const [left, right, gap] = [peak - ts[idx], ts[idx + 1] - peak, ts[idx + 1] - ts[idx]];
      if (Math.min(left, right) < 0.02) continue;
      const isLocked = (v: number) => locked.some((c) => Math.abs(c - v) < 1e-4);
      if (left < 0.35 * gap && !isLocked(ts[idx])) ts[idx] = peak;
      else if (right < 0.35 * gap && !isLocked(ts[idx + 1])) ts[idx + 1] = peak;
      else ts.splice(idx + 1, 0, peak);
      locked.push(peak);
      changed = true;
    }
    if (!changed) return defaultMesh;
    const full = [...ts, ...ts.slice(1, -1).reverse().map((t) => TABLE - t)];
    return holds(full.map((t) => outline.at(t)));
  };
  return { at, meshAt, outline, get woven() { return getWoven(); }, chord: chords.across, wall, limits: { ball, bulge: steepest, wall: wallLimit, dish: (edge: number) => Math.max(0, (edge - Math.min(MIN_THICKNESS, edge * 0.5)) / deep) } };
}

/** Where a rising `value` passes 0 between `low`, below it, and `high`: secant steps kept inside the two, a stale end counted for half. */
function crossing(value: (at: number) => number, low: number, lowValue: number, high: number, highValue: number) {
  let last = 0;
  for (let i = 0; i < 40 && high - low > 1e-7; i += 1) {
    const guess = low + ((high - low) * lowValue) / (lowValue - highValue);
    const middle = clamp(guess, low + (high - low) * 0.01, high - (high - low) * 0.01);
    const found = value(middle);
    if (Math.abs(found) < 1e-6) return middle;
    if (found < 0) {
      if (last < 0) highValue /= 2;
      low = middle; lowValue = found; last = -1;
    } else {
      if (last > 0) lowValue /= 2;
      high = middle; highValue = found; last = 1;
    }
  }
  return low;
}

const bodies = remember<ReturnType<typeof bodyOf>>(24);
const bodyFor = (asked: Asked) => bodies(JSON.stringify(asked), () => bodyOf(asked));

function askedOf(size: { width: number; depth: number }, fields: ShapedCylinderFields): Asked {
  const bulges = shapedBulges(fields);
  return {
    width: Math.max(0.01, numberOr(size.width, 0)), depth: Math.max(0.01, numberOr(size.depth, 0)),
    top: bulges.top, bottom: bulges.bottom, topRim: normalizeShapedRim(fields.shapedTopRim), bottomRim: normalizeShapedRim(fields.shapedBottomRim),
    wall: normalizeShapedWall(fields.shapedWall) ?? 0, side: normalizeShapedSide(fields.shapedSide), widest: normalizeShapedWidest(fields.shapedWidest), fullness: normalizeShapedFullness(fields.shapedFullness),
  };
}

/** Every measure the body is built from; the mesh, the exact body, the panel's limits and the handles all read it here. */
export function shapedCylinderPlan(size: ShapedBox, fields: ShapedCylinderFields): ShapedCylinderPlan {
  const asked = askedOf(size, fields);
  const height = Math.max(0.01, numberOr(size.height, 0));
  return plans(`${JSON.stringify(asked)}|${height}`, () => buildPlan(asked, height));
}

function buildPlan(asked: Asked, height: number): ShapedCylinderPlan {
  const body = bodyFor(asked);
  // The box is the body's: the wall gets what the two faces leave of the height.
  const lowest = Math.min(MIN_EDGE, height * 0.5);
  const total = (edge: number, flatter = 1) => { const made = body.at(edge, flatter); return edge + made.up + made.down; };
  let flatter = 1;
  // How far the faces reach hardly depends on the wall's height: the difference put right a few times settles it.
  let edge = Math.max(lowest, height - Math.max(0, asked.top) - Math.max(0, asked.bottom));
  let off = height - total(edge);
  for (let i = 0; i < 6 && Math.abs(off) > 1e-7; i += 1) {
    edge = Math.max(lowest, edge + off);
    off = height - total(edge);
  }
  if (Math.abs(off) > 1e-7) {
    // Large rims change it: the highest wall that fits, looked for from above.
    let high = height + asked.topRim + asked.bottomRim;
    // Dished on both sides the wall can stand higher still: the box ends at the rims.
    for (let i = 0; i < 24 && total(high) < height; i += 1) high *= 1.5;
    let low = high;
    const step = (high - lowest) / 16;
    while (low > lowest && total(low) > height) { high = low; low = Math.max(lowest, low - step); }
    if (total(low) > height) {
      // Too low a box for the bulges: they flatten until the least wall is left.
      edge = lowest;
      let least = 0;
      let most = 1;
      for (let i = 0; i < 24; i += 1) {
        const middle = (least + most) / 2;
        if (total(lowest, middle) > height) most = middle;
        else least = middle;
      }
      flatter = least;
    } else {
      const over = (at: number) => total(at) - height;
      const [lowOver, highOver] = [over(low), high > low ? over(high) : 0];
      edge = highOver > 0 ? crossing(over, low, lowOver, high, highOver) : low;
    }
  }
  const made = body.at(edge, flatter);
  const { outer, opening } = body.meshAt([made.topAt, made.bottomAt]);
  const wallHeight = edge + Math.min(0, made.up) + Math.min(0, made.down);
  return {
    width: asked.width, depth: asked.depth, height, outline: body.outline, outer, opening,
    get woven() { return body.woven; },
    chord: body.chord,
    round: asked.side === 100 && asked.widest === 50 && asked.fullness === 0,
    top: made.top, bottom: made.bottom, topRim: made.topRim, bottomRim: made.bottomRim,
    foot: made.down, edge: made.down + edge,
    wall: body.wall,
    limits: { bulge: body.limits.bulge, rims: body.limits.ball, wall: body.limits.wall, dish: body.limits.dish(wallHeight) },
  };
}

/** The share of the way from the middle to the outline a place lies at. */
function shareAt(outline: ShapedOutline, p: Point) {
  const x = p.x - outline.centre.x;
  const z = p.z - outline.centre.z;
  const length = Math.hypot(x, z);
  if (length < 1e-9) return 0;
  const rim = outline.at(outline.towards(x, z));
  return length / Math.hypot(rim.x - outline.centre.x, rim.z - outline.centre.z);
}

/** The heights of the two faces over a place of the plan, as they are without their rims. */
export function shapedFaceHeights(plan: ShapedCylinderPlan, x: number, z: number) {
  return {
    top: plan.edge + faceAt({ bulge: plan.top, outline: plan.outline }, x, z).lift,
    bottom: plan.foot - faceAt({ bulge: plan.bottom, outline: plan.outline }, x, z).lift,
  };
}

/** The box the body has when its wall is `edge` high: what the panel and the handles set. */
export function shapedHeightForEdge(size: { width: number; depth: number }, fields: ShapedCylinderFields, edge: number) {
  const wanted = Math.max(MIN_EDGE, edge);
  const body = bodyFor(askedOf(size, fields));
  let sharp = wanted;
  let made = body.at(sharp);
  for (let i = 0; i < 8; i += 1) {
    const off = wanted - (sharp + Math.min(0, made.up) + Math.min(0, made.down));
    if (Math.abs(off) < 1e-7) break;
    sharp = Math.max(MIN_EDGE, sharp + off);
    made = body.at(sharp);
  }
  // Beside a deep dish the rim gives way as the wall rises, and the steps above come nearer too slowly: halve instead.
  const reached = () => sharp + Math.min(0, made.up) + Math.min(0, made.down) - wanted;
  if (Math.abs(reached()) > 1e-6) {
    const above = (edge: number) => { sharp = edge; made = body.at(edge); return reached(); };
    let low = sharp;
    let lowValue = reached();
    if (lowValue > 0) { low = MIN_EDGE; lowValue = above(low); }
    let high = Math.max(low, wanted);
    let highValue = above(high);
    for (let i = 0; i < 24 && highValue < 0; i += 1) { low = high; lowValue = highValue; high *= 1.3; highValue = above(high); }
    if (highValue > 0 && lowValue < 0) {
      const found = crossing(above, low, lowValue, high, highValue);
      if (found !== sharp) above(found);
    }
  }
  return Math.round((sharp + made.up + made.down) * 1e6) / 1e6;
}

/**
 * The height of the wall without the two bulges. Beside a dished face the rounding takes the sharp edge away, so the
 * wall ends at the highest point of the rim: dishing a face in leaves the body as high as it was.
 */
export function shapedEdgeHeight(shape: Pick<WorkplaneShape, "width" | "depth" | "size" | "height"> & ShapedCylinderFields) {
  const plan = shapedCylinderPlan({ width: shape.width ?? shape.size, depth: shape.depth ?? shape.size, height: shape.height }, shape);
  return plan.height - Math.max(0, plan.height - plan.edge) - Math.max(0, plan.foot);
}

/** A change of the body's own settings that leaves the wall as high as it is: the box follows. */
export function shapedCylinderPatch(shape: WorkplaneShape, patch: Partial<ShapedCylinderFields>, edge = shapedEdgeHeight(shape)): Partial<WorkplaneShape> {
  const size = { width: shape.width ?? shape.size, depth: shape.depth ?? shape.size };
  return { ...patch, height: shapedHeightForEdge(size, { ...shape, ...patch }, edge) };
}

/**
 * A new width or length leaves the wall as high as it is, too: with an opening the box follows, as its highest point then
 * lies on the opening's rim. A patch that sets a height as well passes.
 */
export function shapedSizedPatch(shape: WorkplaneShape, patch: Partial<WorkplaneShape>): Partial<WorkplaneShape> {
  if (!normalizeShapedWall(shape.shapedWall) || !isParametricShapedCylinder(shape)) return patch;
  if ((patch.width === undefined && patch.depth === undefined) || (patch.height !== undefined && patch.height !== shape.height)) return patch;
  const next = { ...shape, ...patch };
  return { ...patch, height: shapedHeightForEdge({ width: next.width ?? next.size, depth: next.depth ?? next.size }, next, shapedEdgeHeight(shape)) };
}

/**
 * The measures kept in millimetres beside the box, stretched with it: the bulges up the height, the wall round the opening
 * across, the rims by the least of the three, as they stay round. Left as they were, a body at half its size had twice the dome.
 */
export function shapedScaledPatch(shape: ShapedCylinderFields, scaleX: number, scaleZ = scaleX, scaleHeight = scaleX): Partial<ShapedCylinderFields> {
  const wall = normalizeShapedWall(shape.shapedWall);
  const rim = Math.min(scaleX, scaleZ, scaleHeight);
  return {
    shapedTop: normalizeShapedBulge(normalizeShapedBulge(shape.shapedTop) * scaleHeight),
    shapedBottom: normalizeShapedBulge(normalizeShapedBulge(shape.shapedBottom) * scaleHeight),
    shapedTopRim: normalizeShapedRim(normalizeShapedRim(shape.shapedTopRim) * rim),
    shapedBottomRim: normalizeShapedRim(normalizeShapedRim(shape.shapedBottomRim) * rim),
    shapedWall: wall === undefined ? 0 : normalizeShapedWall(wall * Math.min(scaleX, scaleZ)),
  };
}

/**
 * Whether `next` in its box is the body of `fields` in its own box stretched to that one: its outline, its two faces and the
 * wall round its opening, which has one thickness all round. A rim that stays round does not count, as on the other shapes.
 */
export function shapedIsStretched(fields: ShapedCylinderFields, box: ShapedBox, next: ShapedCylinderFields, nextBox: ShapedBox): boolean {
  const [drawn, built] = [shapedCylinderPlan(box, fields), shapedCylinderPlan(nextBox, next)];
  const [scaleX, scaleZ, scaleHeight] = [nextBox.width / box.width, nextBox.depth / box.depth, nextBox.height / box.height];
  const near = 1e-3 * Math.max(1, nextBox.width, nextBox.depth, nextBox.height);
  const same = (a: number, b: number) => Math.abs(a - b) <= near;
  if (!same(drawn.top * scaleHeight, built.top) || !same(drawn.bottom * scaleHeight, built.bottom)) return false;
  if ((drawn.wall === null) !== (built.wall === null)) return false;
  if (drawn.wall !== null && built.wall !== null && !(same(drawn.wall * scaleX, built.wall) && same(drawn.wall * scaleZ, built.wall))) return false;
  for (let i = 0; i < 32; i += 1) {
    const [x, z] = [Math.cos((i * Math.PI) / 16), Math.sin((i * Math.PI) / 16)];
    const p = drawn.outline.at(drawn.outline.towards(x / scaleX, z / scaleZ));
    const q = built.outline.at(built.outline.towards(x, z));
    if (!same(p.x * scaleX, q.x) || !same(p.z * scaleZ, q.z)) return false;
  }
  return true;
}

const planOf = (shape: WorkplaneShape) => shapedCylinderPlan({ width: shape.width ?? shape.size, depth: shape.depth ?? shape.size, height: shape.height }, shape);

/** How far a face can be set from dished to bulging with the wall and the other face as they are. */
export function shapedBulgeRange(shape: WorkplaneShape, side: "top" | "bottom") {
  const plan = planOf(shape);
  const { bulge, dish } = plan.limits;
  const { mode } = shapedBulges(shape);
  const other = side === "top" ? plan.bottom : plan.top;
  const room = mode === "follow" ? bulge : mode === "mirror" ? dish / 2 : dish + other;
  const down = (value: number) => Math.floor(value * 10 + 1e-6) / 10;
  return { min: -down(clamp(room, 0, bulge)), max: down(bulge) };
}

/** One face pulled by `moved` mm along the body's height: the other follows where the two go together, the wall stays. */
export function shapedBulgeDragPatch(shape: WorkplaneShape, side: "top" | "bottom", moved: number): Partial<WorkplaneShape> {
  const { min, max } = shapedBulgeRange(shape, side);
  const { top, bottom, mode } = shapedBulges(shape);
  // Turned over, the top is below and bulges out downwards.
  const out = (side === "top") === !shape.mirrorY ? moved : -moved;
  const next = Math.round(clamp((side === "top" ? top : bottom) + out, min, max) * 1e4) / 1e4;
  if (side === "top") return shapedCylinderPatch(shape, { shapedTop: next });
  if (mode === "own") return shapedCylinderPatch(shape, { shapedBottom: next });
  return shapedCylinderPatch(shape, { shapedTop: mode === "follow" ? -next : next });
}

/** Where the dots stand, in the body's own frame with its foot at 0: over the middle on the faces, and on the wall's edge at the front right, clear of the size handles. */
export function shapedBulgeDots(shape: WorkplaneShape) {
  const plan = planOf(shape);
  const { x, z } = plan.outline.centre;
  const rim = plan.outline.at(plan.outline.towards(plan.width, plan.depth));
  // Turned over, the bottom is above.
  const up = (y: number) => (shape.mirrorY ? plan.height - y : y);
  const out = (across: number) => (shape.mirrorZ ? -across : across);
  return {
    x: shape.mirrorX ? -x : x,
    z: out(z),
    rim: { x: rim.x, z: out(rim.z) },
    // Over an opening the tip is only thought of: the dot then stands level with the body, clear of the lift arrow.
    top: { y: up(Math.min(plan.edge + plan.top, plan.height)), edge: up(Math.min(plan.edge, plan.height)) },
    bottom: { y: up(Math.max(plan.foot - plan.bottom, 0)), edge: up(Math.max(0, plan.foot)) },
  };
}

/** A shaped cylinder built from its settings, not one an operation turned into a mesh or an exact body of its own. */
export function isParametricShapedCylinder(shape: WorkplaneShape) {
  return shape.kind === "shapedCylinder" && !shape.importedMesh && !shape.cadBrep && !shape.groupedShapes?.length;
}

/* ---- the mesh ---- */

type Ring = { x: number[]; y: number[]; z: number[]; nx: number[]; ny: number[]; nz: number[] };
const newRing = (): Ring => ({ x: [], y: [], z: [], nx: [], ny: [], nz: [] });
const put = (ring: Ring, x: number, y: number, z: number, nx: number, ny: number, nz: number) => {
  ring.x.push(x); ring.y.push(y); ring.z.push(z); ring.nx.push(nx); ring.ny.push(ny); ring.nz.push(nz);
};

/** The display mesh, standing from y = 0 to its height; every operation that works on meshes takes the same one. */
export function createShapedCylinderGeometry(width: number, height: number, depth: number, fields: ShapedCylinderFields) {
  const plan = shapedCylinderPlan({ width, depth, height }, fields);
  const positions: number[] = [];
  const normals: number[] = [];
  const corner = (ring: Ring, i: number) => {
    positions.push(ring.x[i], ring.y[i], ring.z[i]);
    normals.push(ring.nx[i], ring.ny[i], ring.nz[i]);
  };
  const count = plan.outer.length;
  const { chord } = plan;
  /** The strip between two rings; `flip` where the second one lies on the other side of the first as seen from outside. */
  const strip = (a: Ring, b: Ring, flip: boolean) => {
    const apart = (i: number, j: number) => Math.hypot(a.x[i] - b.x[j], a.y[i] - b.y[j], a.z[i] - b.z[j]) > 1e-7;
    for (let i = 0; i < count; i += 1) {
      const j = (i + 1) % count;
      const [p, q] = flip ? [j, i] : [i, j];
      if (apart(p, p)) { corner(a, p); corner(b, p); corner(b, q); }
      if (apart(q, q)) { corner(a, p); corner(b, q); corner(a, q); }
    }
  };
  const middles = { x: plan.outline.centre.x, z: plan.outline.centre.z };
  const faces = [
    { face: { bulge: plan.top, outline: plan.outline }, rim: plan.topRim, level: plan.edge, up: 1 },
    { face: { bulge: plan.bottom, outline: plan.outline }, rim: plan.bottomRim, level: plan.foot, up: -1 },
  ];
  const outerWall: Ring[] = [];
  const innerWall: Ring[] = [];
  for (const { face, rim, level, up } of faces) {
    const flip = up < 0;
    // From the wall over the rim to where the face begins, for the outside and for the opening.
    const edges = (plan.opening ? [plan.outer, plan.opening] : [plan.outer]).map((holds, side) => {
      const opening = side === 1;
      const arcs = holds.map((from) => ({ from, into: from.into, arc: rimArc(face, from, from.into, rim) }));
      const wall = newRing();
      for (const { from, into, arc } of arcs) put(wall, from.x, level + up * arc.middle, from.z, -into.x, 0, -into.z);
      (opening ? innerWall : outerWall).push(wall);
      let last = wall;
      if (rim > 0) {
        const turns = arcs.map(({ into, arc }) => {
          const back = arc.nx * into.x + arc.nz * into.z;
          return Math.atan2(Math.hypot(arc.nx - back * into.x, arc.ny, arc.nz - back * into.z), -back);
        });
        const widest = Math.max(...turns);
        const single = 2 * Math.acos(1 - Math.min(0.3, chord / rim));
        // On a dished face the arc goes over its highest point: one ring lies on it.
        const over = widest > Math.PI / 2 + 1e-9;
        const rising = clamp(Math.ceil((over ? Math.PI / 2 : widest) / single), 3, 48);
        const steps = rising + (over ? clamp(Math.ceil((widest - Math.PI / 2) / single), 1, 48) : 0);
        for (let step = 1; step <= steps; step += 1) {
          const ring = newRing();
          for (const { into, arc } of arcs) {
            if (step === steps) { put(ring, arc.x, level + up * arc.lift, arc.z, arc.nx, up * arc.ny, arc.nz); continue; }
            const back = arc.nx * into.x + arc.nz * into.z;
            // The second direction of the arc's plane; the arc starts straight out of the wall.
            const ex = arc.nx - back * into.x;
            const ez = arc.nz - back * into.z;
            const long = Math.hypot(ex, arc.ny, ez);
            const whole = Math.atan2(long, -back);
            const top = over ? Math.min(whole, Math.PI / 2) : whole;
            const turn = step <= rising ? (top * step) / rising : top + ((whole - top) * (step - rising)) / (steps - rising);
            const [c, s] = [Math.cos(turn), Math.sin(turn) / long];
            const [dx, dy, dz] = [-c * into.x + s * ex, s * arc.ny, -c * into.z + s * ez];
            put(ring, arc.cx + rim * dx, level + up * (arc.middle + rim * dy), arc.cz + rim * dz, dx, up * dy, dz);
          }
          strip(last, ring, flip !== opening);
          last = ring;
        }
      }
      // The face has its own direction at the edge, sharp against the wall without a rim.
      const start = newRing();
      for (const { arc } of arcs) put(start, arc.x, level + up * arc.lift, arc.z, arc.nx, up * arc.ny, arc.nz);
      return { start };
    });
    const steps = face.bulge === 0 ? 1 : clamp(Math.ceil(Math.sqrt(Math.abs(face.bulge) / (4 * chord))), 4, 40);
    let last = edges[0].start;
    const end = edges[1]?.start;
    for (let step = 1; step <= steps; step += 1) {
      const part = step / steps;
      if (!end && step === steps) {
        const top = level + up * face.bulge;
        for (let i = 0; i < count; i += 1) {
          const j = (i + 1) % count;
          const [p, q] = flip ? [j, i] : [i, j];
          corner(last, p);
          positions.push(middles.x, top, middles.z);
          normals.push(0, up, 0);
          corner(last, q);
        }
        break;
      }
      let ring = end;
      if (step < steps || !ring) {
        ring = newRing();
        for (let i = 0; i < count; i += 1) {
          const [sx, sz] = [edges[0].start.x[i], edges[0].start.z[i]];
          const [ex, ez] = end ? [end.x[i], end.z[i]] : [middles.x, middles.z];
          const x = sx + (ex - sx) * part;
          const z = sz + (ez - sz) * part;
          const at = faceAt(face, x, z);
          const long = Math.hypot(at.gx, 1, at.gz);
          put(ring, x, level + up * at.lift, z, -at.gx / long, up / long, -at.gz / long);
        }
      }
      strip(last, ring, flip);
      last = ring;
    }
  }
  strip(outerWall[1], outerWall[0], false);
  if (innerWall.length > 0) strip(innerWall[1], innerWall[0], true);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute("normal", new THREE.Float32BufferAttribute(normals, 3));
  return geometry;
}
