import type { CadModifierProfileLoop, CadModifierProfileSegment } from "@/lib/cadModifierTypes";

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
 * Nothing saved means a round bore with no clearance: a design made before stays as it was.
 */

export type ShaftBoreForm = "round" | "d" | "doubleD";

export type ShaftBoreFields = {
  boreForm?: ShaftBoreForm;
  /** For a D the width from the flat to the round side opposite, for a double D between the flats, in mm; missing gives a usual share of the diameter. */
  boreFlat?: number;
  /** Room on every side, in mm; missing is 0. */
  boreClearance?: number;
};

export type ShaftBore = {
  /** The round part, clearance included. */
  radius: number;
  /** The flats: their distance from the axis, clearance included, and whether there is one on -x too. Missing for a round bore. */
  flat?: { offset: number; double: boolean };
};

export const MAX_BORE_CLEARANCE = 1;
/** Without a width given, a D keeps this share of the diameter across its flat, a double D this share between its flats. */
const DEFAULT_D_SHARE = 0.9;
const DEFAULT_DOUBLE_D_SHARE = 0.6;
/** The narrowest a flat may make the bore, as a share of the diameter: a D keeps at least its half, a double D a fifth between its flats. */
const MIN_D_SHARE = 0.5;
const MIN_DOUBLE_D_SHARE = 0.2;
/** A flat this close to the round side cuts nothing: the bore stays round. */
const FLAT_EPSILON = 1e-3;

/** A motor shaft as its maker draws it: the presets the inspector offers. */
export type ShaftPreset = { id: string; name: string; diameter: number; form: Exclude<ShaftBoreForm, "round">; flat: number };

/*
 * Shafts as the motors' data sheets give them: NEMA 17, 14 and 11 steppers 5 mm with a flat 0.5 mm deep
 * (4.5 mm across it); NEMA 23 a quarter inch with 5.85 mm across the flat; the 28BYJ-48 geared stepper
 * 5 mm with two flats 3 mm apart.
 */
export const SHAFT_PRESETS: readonly ShaftPreset[] = [
  { id: "nema17", name: "NEMA 17 / 14 / 11", diameter: 5, form: "d", flat: 4.5 },
  { id: "nema23", name: "NEMA 23", diameter: 6.35, form: "d", flat: 5.85 },
  { id: "28byj48", name: "28BYJ-48", diameter: 5, form: "doubleD", flat: 3 },
];

export function normalizeShaftBoreForm(value: unknown): ShaftBoreForm {
  return value === "d" || value === "doubleD" ? value : "round";
}

export function normalizeBoreClearance(value: unknown): number {
  if (typeof value !== "number" || !Number.isFinite(value) || value <= 0) return 0;
  return Math.min(MAX_BORE_CLEARANCE, Math.round(value * 1000) / 1000);
}

/** The width across the flat (or between the flats) for this diameter, held where the bore still makes sense. */
export function normalizeBoreFlat(value: unknown, diameter: number, form: ShaftBoreForm): number {
  if (form === "round" || !(diameter > 0)) return 0;
  const double = form === "doubleD";
  const wanted = typeof value === "number" && Number.isFinite(value) && value > 0 ? value : diameter * (double ? DEFAULT_DOUBLE_D_SHARE : DEFAULT_D_SHARE);
  return Math.min(diameter, Math.max(diameter * (double ? MIN_DOUBLE_D_SHARE : MIN_D_SHARE), wanted));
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
  const double = form === "doubleD";
  const across = normalizeBoreFlat(fields.boreFlat, diameter, form);
  // A D's flat lies `across` from the far side of the shaft, a double D's flats half of it from the axis. The
  // flats get the room the round part got: all of the clearance, or less where the shape's limit held it.
  const room = radius - diameter / 2;
  const offset = Math.min(radius, (double ? across / 2 : across - diameter / 2) + room);
  if (offset >= radius - FLAT_EPSILON * radius) return { radius };
  return { radius, flat: { offset, double } };
}

/** How far from the axis the bore's wall lies in this direction (angle from +x towards +z). */
export function shaftBoreRadiusAt(bore: ShaftBore, angle: number): number {
  if (!bore.flat) return bore.radius;
  const cos = Math.cos(angle);
  const towardsFlat = bore.flat.double ? Math.abs(cos) : cos;
  return towardsFlat > 1e-12 ? Math.min(bore.radius, bore.flat.offset / towardsFlat) : bore.radius;
}

/** The angles (0 to 2 pi) where a flat meets the round wall, in rising order; empty for a round bore. */
export function shaftBoreCornerAngles(bore: ShaftBore): number[] {
  if (!bore.flat) return [];
  const a = Math.acos(Math.max(-1, Math.min(1, bore.flat.offset / bore.radius)));
  const angles = bore.flat.double ? [a, Math.PI - a, Math.PI + a, 2 * Math.PI - a] : [a, 2 * Math.PI - a];
  return angles.sort((p, q) => p - q);
}

/** The round pieces of the wall as [from, to] angles, rising, each within 0 to 2 pi plus its length. */
function roundPieces(bore: ShaftBore): Array<[number, number]> {
  if (!bore.flat) return [[0, 2 * Math.PI]];
  const a = Math.acos(Math.max(-1, Math.min(1, bore.flat.offset / bore.radius)));
  return bore.flat.double ? [[a, Math.PI - a], [Math.PI + a, 2 * Math.PI - a]] : [[a, 2 * Math.PI - a]];
}

/**
 * The bore's wall as points, counter-clockwise from +x towards +z: the round pieces in steps of at most
 * `step` radians, every corner exact, a flat as its two ends.
 */
export function shaftBoreRing(bore: ShaftBore, step: number): Array<{ x: number; z: number }> {
  const points: Array<{ x: number; z: number }> = [];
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
  return points;
}

/**
 * The bore as a loop of true arcs (none more than half a turn) and straight flats, counter-clockwise from
 * +x towards +z, for the exact body.
 */
export function shaftBoreLoop(bore: ShaftBore): CadModifierProfileLoop {
  const r = bore.radius;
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
    // The flat after it, straight to where the next round piece starts.
    const next = pieces[(index + 1) % pieces.length][0];
    segments.push({ kind: "line", ...point(next) });
  });
  return { ...start, segments };
}

/** The bore's area, for checks against the mesh. */
export function shaftBoreArea(bore: ShaftBore): number {
  const r = bore.radius;
  if (!bore.flat) return Math.PI * r * r;
  const o = bore.flat.offset;
  // The circle less the segment beyond each flat.
  const segment = r * r * Math.acos(o / r) - o * Math.sqrt(Math.max(0, r * r - o * o));
  return Math.PI * r * r - (bore.flat.double ? 2 : 1) * segment;
}

/** The preset these measures are, or undefined for a shaft of one's own. */
export function shaftPresetOf(diameter: number | undefined, fields: ShaftBoreFields): ShaftPreset | undefined {
  const form = normalizeShaftBoreForm(fields.boreForm);
  return SHAFT_PRESETS.find((preset) => preset.form === form && Math.abs(preset.diameter - (diameter ?? NaN)) < 1e-6 && Math.abs(preset.flat - normalizeBoreFlat(fields.boreFlat, preset.diameter, form)) < 1e-6);
}

/**
 * The bore settings a new pulley, gear or Hirth joint keeps from what it is made with (saved defaults, an AI's
 * request): a round bore and no clearance keep nothing, so nothing changes for a shape without them.
 */
export function shaftBoreCustomization(kind: string, fields: ShaftBoreFields): ShaftBoreFields {
  if (kind !== "pulley" && kind !== "gear" && kind !== "hirth") return {};
  const form = normalizeShaftBoreForm(fields.boreForm);
  const clearance = normalizeBoreClearance(fields.boreClearance);
  const flat = form !== "round" && typeof fields.boreFlat === "number" && Number.isFinite(fields.boreFlat) && fields.boreFlat > 0 ? fields.boreFlat : undefined;
  return { boreForm: form === "round" ? undefined : form, boreFlat: flat, boreClearance: clearance > 0 ? clearance : undefined };
}

/** Whether two shapes' bores are drawn alike (for the caches and the "changed" checks). */
export function sameShaftBoreFields(a: ShaftBoreFields, b: ShaftBoreFields): boolean {
  return a.boreForm === b.boreForm && a.boreFlat === b.boreFlat && a.boreClearance === b.boreClearance;
}
