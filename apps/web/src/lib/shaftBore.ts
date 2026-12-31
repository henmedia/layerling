import type { CadModifierBoreFlat, CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";
import { MAX_BORE_CLEARANCE, MAX_BORE_TEETH, MIN_BORE_TEETH, normalizeBoreRotation } from "@/lib/shaftBoreLimits";
export { MAX_BORE_CLEARANCE, MIN_BORE_TEETH, MAX_BORE_TEETH, normalizeBoreRotation } from "@/lib/shaftBoreLimits";

/*
 * The bore of a shape that sits on a shaft (Discussion #2436): the GT2 pulley, the gear and the Hirth joint.
 * Round as before, or shaped like the motor shafts it goes on: a D with one flat side, as on most stepper
 * motors, or a double D with two, as on the 28BYJ-48.
 *
 * Measured as the shaft's own drawing gives it: the diameter (the shape's centre hole), and for a D the
 * width from the flat to the round side opposite, for a double D the width between the two flats. The
 * clearance comes on top on every side, flats included, so the shaft drawn at its size slides in.
 *
 * The flat lies on the +x side, square to the width: in the scene, on the right as the shape was made.
 * A double D has the second flat on -x. One outline serves the display mesh (shaftBoreRing, sampled with
 * its corners exact) and the exact body (shaftBoreLoop, true arcs and straight lines).
 *
 * Splined (Discussion #1681) for a servo's output shaft: the diameter is the shaft's over its splines, the second
 * measure the one between them (the root), with a number of splines. Their flanks are straight, at 45 degrees where
 * there is room, as on a servo; the clearance moves every wall of the bore out by the same distance, flanks too.
 *
 * With a keyway: a round bore with a slot for a parallel key on +x, as wide as the key and as deep into the hub as
 * the drawing's t2. Without measures given they are those of DIN 6885-1 for the diameter. It is the one form that
 * reaches further out than the round part, so what holds a bore inside a body asks shaftBoreReach.
 *
 * Nothing saved means a round bore with no clearance: a design made before stays as it was.
 */

export const SHAFT_BORE_FORMS = ["round", "d", "doubleD", "spline", "keyway"] as const;
export type ShaftBoreForm = (typeof SHAFT_BORE_FORMS)[number];

export type ShaftBoreFields = {
  boreForm?: ShaftBoreForm;
  /** For a D the width from the flat to the round side opposite, for a double D between the flats, for a spline the root diameter, for a keyway its depth in the hub, in mm; missing gives a usual share of the diameter, or the standard's depth. */
  boreFlat?: number;
  /** How many splines a splined bore has; missing is 25. */
  boreTeeth?: number;
  /** How wide a keyway is, in mm; missing is the standard's width for the diameter. */
  boreKeyWidth?: number;
  /** Room on every side, in mm; missing is 0. */
  boreClearance?: number;
  /** How far the bore is turned about the axis, in degrees, counter-clockwise from +x towards +z; missing is 0 (Discussion #2891). */
  boreRotation?: number;
};

export type ShaftBore = {
  /** The round part, clearance included. */
  radius: number;
  /** The flats: their distance from the axis, clearance included, and whether there is one on -x too; or the splines or the keyway. Missing for a round bore. */
  flat?: CadModifierBoreFlat;
};
/** Without a width given, a D keeps this share of the diameter across its flat, a double D this share between its flats. */
const DEFAULT_D_SHARE = 0.9;
const DEFAULT_DOUBLE_D_SHARE = 0.6;
/** The narrowest a flat may make the bore, as a share of the diameter: a D keeps at least its half, a double D a fifth between its flats. */
const MIN_D_SHARE = 0.5;
const MIN_DOUBLE_D_SHARE = 0.2;
/** A flat this close to the round side cuts nothing: the bore stays round. */
const FLAT_EPSILON = 1e-3;
export const DEFAULT_BORE_TEETH = 25;
/** Splines without a root given are this share of their pitch deep (a 25 tooth servo: 0.3 mm), and no deeper than this share of the diameter. */
const DEFAULT_SPLINE_DEPTH_PER_PITCH = 0.4;
const MAX_DEFAULT_SPLINE_DEPTH_SHARE = 0.1;
/** The flanks of neighbouring splines take at most this share of the pitch; what is left is the crest and the gap. */
const SPLINE_FLANK_SHARE = 0.85;
/** The shortest arc the wall between two grooves is drawn with, in mm. */
const MIN_SPLINE_ARC = 1e-5;

/**
 * Parallel keys and their slots in the hub, DIN 6885-1: for shafts up to `upTo` mm (over the row before), the key's
 * width and how deep its slot goes into the hub (t2). Smaller shafts than 6 mm have none in the standard: they get
 * a third and a sixth of the diameter, which is what 6 mm has.
 */
const KEYWAYS: readonly { upTo: number; width: number; depth: number }[] = [
  { upTo: 8, width: 2, depth: 1 },
  { upTo: 10, width: 3, depth: 1.4 },
  { upTo: 12, width: 4, depth: 1.8 },
  { upTo: 17, width: 5, depth: 2.3 },
  { upTo: 22, width: 6, depth: 2.8 },
  { upTo: 30, width: 8, depth: 3.3 },
  { upTo: 38, width: 10, depth: 3.3 },
  { upTo: 44, width: 12, depth: 3.3 },
  { upTo: 50, width: 14, depth: 3.8 },
  { upTo: 58, width: 16, depth: 4.3 },
  { upTo: 65, width: 18, depth: 4.4 },
  { upTo: 75, width: 20, depth: 4.9 },
  { upTo: 85, width: 22, depth: 5.4 },
  { upTo: 95, width: 25, depth: 5.4 },
  { upTo: 110, width: 28, depth: 6.4 },
  { upTo: 130, width: 32, depth: 7.4 },
  { upTo: 150, width: 36, depth: 8.4 },
  { upTo: 170, width: 40, depth: 9.4 },
  { upTo: 200, width: 45, depth: 10.4 },
  { upTo: 230, width: 50, depth: 11.4 },
  { upTo: 260, width: 56, depth: 12.4 },
  { upTo: 290, width: 63, depth: 12.4 },
  { upTo: 330, width: 70, depth: 14.4 },
  { upTo: 380, width: 80, depth: 15.4 },
  { upTo: 440, width: 90, depth: 17.4 },
  { upTo: Infinity, width: 100, depth: 19.5 },
];
const SMALLEST_KEYED_SHAFT = 6;
/** A slot is at most this share of the diameter wide and this share deep. */
const MAX_KEY_WIDTH_SHARE = 0.8;
const MAX_KEY_DEPTH_SHARE = 0.3;

/** A motor shaft as its maker draws it: the presets the inspector offers. */
export type ShaftPreset = { id: string; name: string; diameter: number; form: Exclude<ShaftBoreForm, "round" | "keyway">; flat: number; teeth?: number };

/*
 * Shafts as the motors' data sheets give them: NEMA 17, 14 and 11 steppers 5 mm with a flat 0.5 mm deep
 * (4.5 mm across it); NEMA 23 a quarter inch with 5.85 mm across the flat; the 28BYJ-48 geared stepper
 * 5 mm with two flats 3 mm apart. The servos' makers give no drawing of their splines: these are the measures
 * open servo horn models are printed with, over the splines and between them. The small 21 tooth ones differ
 * from maker to maker, hence the hint to measure one's own.
 */
export const SHAFT_PRESETS: readonly ShaftPreset[] = [
  { id: "nema17", name: "NEMA 17 / 14 / 11", diameter: 5, form: "d", flat: 4.5 },
  { id: "nema23", name: "NEMA 23", diameter: 6.35, form: "d", flat: 5.85 },
  { id: "28byj48", name: "28BYJ-48", diameter: 5, form: "doubleD", flat: 3 },
  { id: "servo25t", name: "Servo 25T (Futaba)", diameter: 5.92, form: "spline", flat: 5.32, teeth: 25 },
  { id: "servo24t", name: "Servo 24T (Hitec)", diameter: 5.6, form: "spline", flat: 4.8, teeth: 24 },
  { id: "servo21t", name: "Servo 21T (SG90)", diameter: 4.7, form: "spline", flat: 4.2, teeth: 21 },
];

export function normalizeShaftBoreForm(value: unknown): ShaftBoreForm {
  return (SHAFT_BORE_FORMS as readonly unknown[]).includes(value) ? (value as ShaftBoreForm) : "round";
}

export function normalizeBoreClearance(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(MAX_BORE_CLEARANCE, Math.round(value * 1000) / 1000);
}

/** Half a tooth pitch in degrees (360 / (2 * teeth) = 180 / teeth), for offsetting a gear's shaft bore. */
export function halfToothBoreRotation(teeth: number): number {
  if (typeof teeth !== "number" || !Number.isFinite(teeth) || teeth <= 0) return 0;
  return normalizeBoreRotation(180 / teeth);
}

export function normalizeBoreTeeth(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return DEFAULT_BORE_TEETH;
  return Math.min(MAX_BORE_TEETH, Math.max(MIN_BORE_TEETH, Math.round(value)));
}

function standardKeyway(diameter: number) {
  if (diameter < SMALLEST_KEYED_SHAFT) {
    const tenth = (value: number) => Math.max(0.1, Math.round(value * 10) / 10);
    return { width: tenth(diameter / 3), depth: tenth(diameter / 6) };
  }
  return KEYWAYS.find((row) => diameter <= row.upTo + 1e-9) ?? KEYWAYS[KEYWAYS.length - 1];
}

/** A keyway's width for this diameter: the one given, held to what the bore can take, or the standard's. */
export function normalizeBoreKeyWidth(value: unknown, diameter: number): number {
  if (!(diameter > 0)) return 0;
  const wanted = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : standardKeyway(diameter).width;
  return Math.min(diameter * MAX_KEY_WIDTH_SHARE, Math.max(Math.min(0.5, diameter * 0.2), wanted));
}

/** The width across the flat (or between the flats, the root diameter of a spline or the depth of a keyway) for this diameter, held where the bore still makes sense. */
export function normalizeBoreFlat(value: unknown, diameter: number, form: ShaftBoreForm, teeth?: number): number {
  if (form === "round" || !(diameter > 0)) return 0;
  if (form === "spline") {
    const pitch = (Math.PI * diameter) / normalizeBoreTeeth(teeth);
    const usual = diameter - 2 * Math.min(DEFAULT_SPLINE_DEPTH_PER_PITCH * pitch, MAX_DEFAULT_SPLINE_DEPTH_SHARE * diameter);
    const root = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : usual;
    // No deeper than the splines are apart, and never less than half the shaft left.
    return Math.min(diameter, Math.max(diameter * MIN_D_SHARE, diameter - 2 * pitch, root));
  }
  if (form === "keyway") {
    const depth = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : standardKeyway(diameter).depth;
    return Math.min(diameter * MAX_KEY_DEPTH_SHARE, Math.max(Math.min(0.1, diameter * 0.1), depth));
  }
  const double = form === "doubleD";
  const wanted = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : diameter * (double ? DEFAULT_DOUBLE_D_SHARE : DEFAULT_D_SHARE);
  return Math.min(diameter, Math.max(diameter * (double ? MIN_DOUBLE_D_SHARE : MIN_D_SHARE), wanted));
}

/** How far from the axis the bore reaches: its radius, or the corners of its keyway. */
export function shaftBoreReach(bore: ShaftBore | null): number {
  if (!bore) return 0;
  return bore.flat?.keyway ? Math.hypot(bore.flat.offset, bore.flat.keyway.half) : bore.radius;
}

/**
 * The widest shaft a body takes whose bore may be `maxDiameter` wide all in all. Only a keyway makes a difference:
 * its slot and the clearance round it have to stay within that too. The other forms lie inside the round bore.
 */
export function shaftDiameterLimit(maxDiameter: number, fields: ShaftBoreFields): number {
  if (normalizeShaftBoreForm(fields.boreForm) !== "keyway" || !(maxDiameter > 0) || !Number.isFinite(maxDiameter)) return maxDiameter;
  // A wider shaft never has a smaller key, so the reach only grows with the diameter.
  const fits = (diameter: number) => 2 * shaftBoreReach(shaftBore(diameter, fields)) <= maxDiameter;
  let low = 0;
  let high = maxDiameter;
  for (let step = 0; step < 48; step += 1) {
    const middle = (low + high) / 2;
    if (fits(middle)) low = middle;
    else high = middle;
  }
  // 8 mm and not 7.999 where the next larger key starts just above 8.
  const round = Math.round(low * 1000) / 1000;
  return fits(round) ? round : Math.floor(low * 1000) / 1000;
}

/**
 * The bore as it is cut: `diameter` is the shaft's (the shape's centre hole, already within the shape's own
 * limits), `maxDiameter` the widest the shape allows; the clearance makes it no wider than that. Null without a bore.
 */
export function shaftBore(diameter: number, fields: ShaftBoreFields, maxDiameter = Infinity): ShaftBore | null {
  if (!(diameter > 0)) return null;
  const clearance = normalizeBoreClearance(fields.boreClearance);
  const radius = Math.min(diameter / 2 + clearance, Math.max(diameter / 2, maxDiameter / 2));
  const form = normalizeShaftBoreForm(fields.boreForm);
  if (form === "round") return { radius };
  const rotationDeg = normalizeBoreRotation(fields.boreRotation);
  const rotation = rotationDeg !== 0 ? (rotationDeg * Math.PI) / 180 : undefined;
  if (form === "spline") {
    const flat = splineWall(diameter / 2, normalizeBoreFlat(fields.boreFlat, diameter, form, fields.boreTeeth) / 2, normalizeBoreTeeth(fields.boreTeeth), radius - diameter / 2);
    return flat ? { radius, flat: rotation ? { ...flat, rotation } : flat } : { radius };
  }
  if (form === "keyway") {
    const room = radius - diameter / 2;
    const offset = diameter / 2 + normalizeBoreFlat(fields.boreFlat, diameter, form) + room;
    const half = normalizeBoreKeyWidth(fields.boreKeyWidth, diameter) / 2 + room;
    return { radius, flat: { offset, double: false, keyway: { half }, ...(rotation ? { rotation } : {}) } };
  }
  const double = form === "doubleD";
  const across = normalizeBoreFlat(fields.boreFlat, diameter, form);
  // A D's flat lies `across` from the far side of the shaft, a double D's flats half of it from the axis. The
  // flats get the room the round part got: all of the clearance, or less where the shape's limit held it.
  const room = radius - diameter / 2;
  const offset = Math.min(radius, (double ? across / 2 : across - diameter / 2) + room);
  if (offset >= radius - FLAT_EPSILON * radius) return { radius };
  return { radius, flat: { offset, double, ...(rotation ? { rotation } : {}) } };
}

/**
 * The wall round a shaft with splines from `root` to `outer` (radii), every bit of it moved out by `room`: what is left
 * between two grooves gets narrower by that, down to a point that also gets lower. Undefined where nothing is left of it.
 */
function splineWall(outer: number, root: number, teeth: number, room: number): CadModifierBoreFlat | undefined {
  const depth = outer - root;
  if (!(depth > FLAT_EPSILON * outer)) return undefined;
  const half = Math.PI / teeth;
  const run = Math.min(depth / ((outer + root) / 2), SPLINE_FLANK_SHARE * half);
  const tip = (half - run) / 2;
  // The flank from the shaft's crest to its root, moved out square to itself.
  const from = { x: outer * Math.cos(tip), z: outer * Math.sin(tip) };
  const to = { x: root * Math.cos(tip + run), z: root * Math.sin(tip + run) };
  const length = Math.hypot(to.x - from.x, to.z - from.z);
  const along = { x: (to.x - from.x) / length, z: (to.z - from.z) / length };
  const start = { x: from.x + along.z * room, z: from.z - along.x * room };
  // Where the moved flank comes in through a circle: the first of the two crossings on its way inwards.
  const towards = start.x * along.x + start.z * along.z;
  const crossing = (radius: number) => {
    const under = towards * towards - (start.x * start.x + start.z * start.z - radius * radius);
    const way = -towards - Math.sqrt(Math.max(0, under));
    return Math.atan2(start.z + along.z * way, start.x + along.x * way);
  };
  // And where it meets its neighbour, on the ray midway between the two grooves.
  const ray = { x: Math.cos(half), z: Math.sin(half) };
  const peak = (start.x * along.z - start.z * along.x) / (ray.x * along.z - ray.z * along.x);
  if (!(peak < (outer + room) * (1 - FLAT_EPSILON))) return undefined;
  const foot = Math.min(half, crossing(root + room));
  // A round bit between them too short to draw is the point already: the kernel makes no arc of 1e-7 mm (Antigravity).
  const pointed = peak >= root + room || 2 * (half - foot) * (root + room) < MIN_SPLINE_ARC;
  return { offset: pointed ? peak : root + room, double: false, spline: { teeth, tip: crossing(outer + room), foot: pointed ? half : foot } };
}

/** The corners round a splined bore from +x (plus any rotation) on: crest end, foot, next foot (none where the two meet in a point), next crest, for every groove. */
function splineCorners(bore: ShaftBore): Array<{ angle: number; radius: number; arc: boolean }> {
  const { offset, spline, rotation } = bore.flat!;
  const rot = rotation ?? 0;
  const { teeth, tip, foot } = spline!;
  const pitch = (2 * Math.PI) / teeth;
  const pointed = pitch / 2 - foot < 1e-9;
  const corners: Array<{ angle: number; radius: number; arc: boolean }> = [];
  for (let index = 0; index < teeth; index += 1) {
    const middle = rot + index * pitch;
    // `arc`: the wall from this corner to the next is round, about the axis.
    corners.push({ angle: middle + tip, radius: bore.radius, arc: false });
    if (pointed) corners.push({ angle: middle + pitch / 2, radius: offset, arc: false });
    else corners.push({ angle: middle + foot, radius: offset, arc: true }, { angle: middle + pitch - foot, radius: offset, arc: false });
    corners.push({ angle: middle + pitch - tip, radius: bore.radius, arc: true });
  }
  return corners;
}

function wrapAngle(angle: number): number {
  const twoPi = 2 * Math.PI;
  const wrapped = ((angle % twoPi) + twoPi) % twoPi;
  return wrapped >= twoPi - 1e-12 ? 0 : wrapped;
}

/** How far from the axis the bore's wall lies in this direction (angle from +x towards +z). */
export function shaftBoreRadiusAt(bore: ShaftBore, angle: number): number {
  if (!bore.flat) return bore.radius;
  const local = angle - (bore.flat.rotation ?? 0);
  if (bore.flat.spline) {
    const { teeth, tip, foot } = bore.flat.spline;
    const pitch = (2 * Math.PI) / teeth;
    const off = Math.abs(local - Math.round(local / pitch) * pitch);
    if (off <= tip) return bore.radius;
    if (off >= foot) return bore.flat.offset;
    // On the straight flank between its two ends.
    const root = bore.flat.offset;
    return (bore.radius * root * Math.sin(foot - tip)) / (bore.radius * Math.sin(off - tip) + root * Math.sin(foot - off));
  }
  const cos = Math.cos(local);
  if (bore.flat.keyway) {
    const { half } = bore.flat.keyway;
    const sin = Math.abs(Math.sin(local));
    if (cos <= 0 || sin * bore.radius >= half) return bore.radius;
    return Math.min(bore.flat.offset / cos, sin > 1e-12 ? half / sin : Infinity);
  }
  const towardsFlat = bore.flat.double ? Math.abs(cos) : cos;
  return towardsFlat > 1e-12 ? Math.min(bore.radius, bore.flat.offset / towardsFlat) : bore.radius;
}

/** The angles (0 to 2 pi) of the wall's corners, in rising order: where a flat or a slot meets the round wall, and a slot's own; empty for a round bore. */
export function shaftBoreCornerAngles(bore: ShaftBore): number[] {
  if (!bore.flat) return [];
  const rot = bore.flat.rotation ?? 0;
  if (bore.flat.spline) {
    const angles = splineCorners(bore).map((corner) => (rot ? wrapAngle(corner.angle) : corner.angle));
    return rot ? angles.sort((p, q) => p - q) : angles;
  }
  const a = roundStart(bore);
  const corner = bore.flat.keyway ? Math.atan2(bore.flat.keyway.half, bore.flat.offset) : 0;
  const raw = bore.flat.keyway ? [corner, a, 2 * Math.PI - a, 2 * Math.PI - corner] : bore.flat.double ? [a, Math.PI - a, Math.PI + a, 2 * Math.PI - a] : [a, 2 * Math.PI - a];
  const angles = rot ? raw.map((angle) => wrapAngle(angle + rot)) : raw;
  return angles.sort((p, q) => p - q);
}

/** Where the round wall starts, as an angle from the middle of the flat or slot. */
function roundStart(bore: ShaftBore): number {
  const { offset, keyway } = bore.flat!;
  return keyway ? Math.asin(Math.min(1, keyway.half / bore.radius)) : Math.acos(Math.max(-1, Math.min(1, offset / bore.radius)));
}

/** A keyway's two corners at its floor, in the order they come after the round wall; none for the other forms. */
function keywayFloor(bore: ShaftBore): Array<{ x: number; z: number }> {
  if (!bore.flat?.keyway) return [];
  const { offset, keyway, rotation = 0 } = bore.flat;
  const cos = Math.cos(rotation);
  const sin = Math.sin(rotation);
  return [-keyway.half, keyway.half].map((z) => ({ x: offset * cos - z * sin, z: offset * sin + z * cos }));
}

/** The round pieces of the wall as [from, to] angles, rising, each within its turn plus any rotation. */
function roundPieces(bore: ShaftBore): Array<[number, number]> {
  if (!bore.flat) return [[0, 2 * Math.PI]];
  const rot = bore.flat.rotation ?? 0;
  const a = roundStart(bore);
  return bore.flat.double
    ? [[a + rot, Math.PI - a + rot], [Math.PI + a + rot, 2 * Math.PI - a + rot]]
    : [[a + rot, 2 * Math.PI - a + rot]];
}

/**
 * The bore's wall as points, counter-clockwise from +x towards +z: the round pieces in steps of at most
 * `step` radians, every corner exact, a flat as its two ends.
 */
export function shaftBoreRing(bore: ShaftBore, step: number): Array<{ x: number; z: number }> {
  const points: Array<{ x: number; z: number }> = [];
  if (bore.flat?.spline) {
    const corners = splineCorners(bore);
    corners.forEach(({ angle, radius, arc }, index) => {
      const next = corners[(index + 1) % corners.length].angle + (index + 1 === corners.length ? 2 * Math.PI : 0);
      const count = arc ? Math.max(1, Math.ceil((next - angle) / step)) : 1;
      for (let part = 0; part < count; part += 1) {
        const at = angle + ((next - angle) * part) / count;
        points.push({ x: radius * Math.cos(at), z: radius * Math.sin(at) });
      }
    });
    return points;
  }
  const pieces = roundPieces(bore);
  for (const [from, to] of pieces) {
    const count = Math.max(1, Math.ceil((to - from) / step));
    // A round bore has no end to its piece; the others end on a corner, which the flat after it starts from.
    const last = bore.flat ? count : count - 1;
    for (let index = 0; index <= last; index += 1) {
      const angle = from + ((to - from) * index) / count;
      points.push({ x: bore.radius * Math.cos(angle), z: bore.radius * Math.sin(angle) });
    }
  }
  points.push(...keywayFloor(bore));
  return points;
}

/**
 * The bore as a loop of true arcs (none more than half a turn) and straight flats, counter-clockwise from
 * +x towards +z, for the exact body.
 */
export function shaftBoreLoop(bore: ShaftBore): CadModifierProfileLoop {
  const r = bore.radius;
  if (bore.flat?.spline) {
    const corners = splineCorners(bore);
    const place = ({ angle, radius }: { angle: number; radius: number }) => ({ x: radius * Math.cos(angle), z: radius * Math.sin(angle) });
    return {
      ...place(corners[0]),
      segments: corners.map((corner, index): CadModifierProfileSegment => {
        const next = corners[(index + 1) % corners.length];
        if (!corner.arc) return { kind: "line", ...place(next) };
        const end = next.angle + (index + 1 === corners.length ? 2 * Math.PI : 0);
        return { kind: "arc", ...place(next), cx: 0, cz: 0, rx: corner.radius, rz: corner.radius, start: corner.angle, end };
      }),
    };
  }
  const point = (angle: number) => ({ x: r * Math.cos(angle), z: r * Math.sin(angle) });
  const segments: CadModifierProfileSegment[] = [];
  const arc = (from: number, to: number) => {
    // Split so no piece is more than half a turn.
    const parts = Math.max(1, Math.ceil((to - from) / Math.PI - 1e-9));
    for (let index = 0; index < parts; index += 1) {
      const start = from + ((to - from) * index) / parts;
      const end = from + ((to - from) * (index + 1)) / parts;
      segments.push({ kind: "arc", ...point(end), cx: 0, cz: 0, rx: r, rz: r, start, end });
    }
  };
  const pieces = roundPieces(bore);
  const start = point(pieces[0][0]);
  if (!bore.flat) {
    arc(0, Math.PI);
    arc(Math.PI, 2 * Math.PI);
    return { ...start, segments };
  }
  pieces.forEach(([from, to], index) => {
    arc(from, to);
    // A keyway's two sides and floor, or the flat after it, straight to where the next round piece starts.
    const next = pieces[(index + 1) % pieces.length][0];
    segments.push(...keywayFloor(bore).map((corner): CadModifierProfileSegment => ({ kind: "line", ...corner })), { kind: "line", ...point(next) });
  });
  return { ...start, segments };
}

/** The bore's area, for checks against the mesh. */
export function shaftBoreArea(bore: ShaftBore): number {
  const r = bore.radius;
  if (!bore.flat) return Math.PI * r * r;
  const o = bore.flat.offset;
  if (bore.flat.spline) {
    const { teeth, tip, foot } = bore.flat.spline;
    return teeth * (r * r * tip + o * o * (Math.PI / teeth - foot) + r * o * Math.sin(foot - tip));
  }
  if (bore.flat.keyway) {
    // The circle and the slot beyond it.
    const { half } = bore.flat.keyway;
    return Math.PI * r * r + 2 * half * o - half * Math.sqrt(r * r - half * half) - r * r * Math.asin(half / r);
  }
  // The circle less the segment beyond each flat.
  const segment = r * r * Math.acos(o / r) - o * Math.sqrt(Math.max(0, r * r - o * o));
  return Math.PI * r * r - (bore.flat.double ? 2 : 1) * segment;
}

/** The preset these measures are, or undefined for a shaft of one's own. */
export function shaftPresetOf(diameter: number | undefined, fields: ShaftBoreFields): ShaftPreset | undefined {
  const form = normalizeShaftBoreForm(fields.boreForm);
  return SHAFT_PRESETS.find((preset) => preset.form === form && Math.abs(preset.diameter - (diameter ?? NaN)) < 1e-6 && Math.abs(preset.flat - normalizeBoreFlat(fields.boreFlat, preset.diameter, form, fields.boreTeeth)) < 1e-6 && (form !== "spline" || preset.teeth === normalizeBoreTeeth(fields.boreTeeth)));
}

/**
 * The bore settings a new pulley, gear or Hirth joint keeps from what it is made with (saved defaults, an AI's
 * request): a round bore and no clearance keep nothing, so nothing changes for a shape without them.
 */
export function shaftBoreCustomization(kind: string, fields: ShaftBoreFields): ShaftBoreFields {
  if (kind !== "pulley" && kind !== "gear" && kind !== "hirth" && kind !== "turningKnob") return {};
  const form = normalizeShaftBoreForm(fields.boreForm);
  const clearance = normalizeBoreClearance(fields.boreClearance);
  const flat = form !== "round" && typeof fields.boreFlat === "number" && Number.isFinite(fields.boreFlat) && fields.boreFlat > 0 ? fields.boreFlat : undefined;
  const teeth = form === "spline" && typeof fields.boreTeeth === "number" ? normalizeBoreTeeth(fields.boreTeeth) : undefined;
  const keyWidth = form === "keyway" && typeof fields.boreKeyWidth === "number" && Number.isFinite(fields.boreKeyWidth) && fields.boreKeyWidth > 0 ? fields.boreKeyWidth : undefined;
  const rotation = form !== "round" ? normalizeBoreRotation(fields.boreRotation) : 0;
  return { boreForm: form === "round" ? undefined : form, boreFlat: flat, ...(teeth === undefined ? {} : { boreTeeth: teeth }), ...(keyWidth === undefined ? {} : { boreKeyWidth: keyWidth }), boreClearance: clearance > 0 ? clearance : undefined, ...(rotation !== 0 ? { boreRotation: rotation } : {}) };
}
