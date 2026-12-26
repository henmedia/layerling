import type { FoldingHandleMount, FoldingHandleSettings } from "@/types/layerling";

export type { FoldingHandleMount, FoldingHandleSettings };

/*
 * The folding handle (Discussion #1897): a carry handle that folds flat, printed in place in one go. A bar with an arm
 * at each end; each arm ends in a round eye, and a pin standing out of a lug beside the eye runs through it, so the
 * handle swings up about the two pins. It is printed folded: lugs and pins stand on the face, and the handle lies
 * `play` above it, the gap a slicer leaves between a part and its supports, so it breaks free with a little push after
 * printing and turns from then on.
 *
 * Two mounts:
 * - "external": the lugs stand on the face the handle is put on, and the folded handle lies on top of it.
 * - "recessed": the handle comes in a tray, a floor and a rim round a pocket that the folded handle lies in, its top
 *   flush with the rim, with room for the fingers in front of the bar. Sunk into a wall of the same thickness or set in
 *   an opening of the tray's size, the folded handle does not stand out.
 *
 * Every part is a box, a lying cylinder or a lying tube, so the group is an exact body, and none of them is a hole: the
 * eye's bore is the tube's own, and handle, lugs and tray do not touch, so they stay apart when the group is joined.
 * Measures are in mm, in the handle's own frame: x across along the pins' axis (the handle's middle at 0), z from the
 * pins' axis (0) towards the bar (+z), elevation up from the face the handle stands on.
 */

export const FOLDING_HANDLE_MOUNTS: readonly FoldingHandleMount[] = ["external", "recessed"];

export const FOLDING_HANDLE_DEFAULTS: FoldingHandleSettings = {
  mount: "external",
  span: 80,
  reach: 40,
  grip: 12,
  armWidth: 8,
  thickness: 8,
  pin: 4,
  play: 0.3,
};

export const FOLDING_HANDLE_LIMITS = {
  span: { min: 15, max: 300 },
  reach: { min: 15, max: 200 },
  grip: { min: 4, max: 40 },
  armWidth: { min: 3, max: 40 },
  thickness: { min: 4, max: 30 },
  pin: { min: 1.5, max: 20 },
  play: { min: 0.1, max: 1 },
} as const satisfies Record<Exclude<keyof FoldingHandleSettings, "mount">, { min: number; max: number }>;

/** The eye's ring round the bore, at the least, in mm: three lines of a 0.4 mm nozzle. */
export const FOLDING_HANDLE_MIN_RING = 1.2;
/** The lug beside each eye, across, in mm: wide enough to hold the pin. */
export const FOLDING_HANDLE_LUG_WIDTH = 6;
/** The tray's floor under the handle and its rim round the pocket, in mm. */
export const FOLDING_HANDLE_TRAY_FLOOR = 1.6;
export const FOLDING_HANDLE_TRAY_RIM = 2.4;
/** The room in front of the bar in the tray's pocket, in mm, for the fingers to lift the folded handle. */
export const FOLDING_HANDLE_FINGER_ROOM = 14;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

const hundredth = (value: number) => Math.round(value * 100) / 100;
const hundredthUp = (value: number) => Math.ceil(value * 100 - 1e-9) / 100;
const hundredthDown = (value: number) => Math.floor(value * 100 + 1e-9) / 100;

/** The smallest thickness that leaves room for the smallest pin, its play and the eye's ring on both sides. */
export function foldingHandleMinThickness(play: number) {
  return Math.max(FOLDING_HANDLE_LIMITS.thickness.min, hundredthUp(FOLDING_HANDLE_LIMITS.pin.min + 2 * play + 2 * FOLDING_HANDLE_MIN_RING));
}

/** The largest pin that leaves the eye its ring: the thickness less the play round the pin and a ring on each side. */
export function foldingHandleMaxPin(thickness: number, play: number) {
  return clamp(hundredthDown(thickness - 2 * play - 2 * FOLDING_HANDLE_MIN_RING), FOLDING_HANDLE_LIMITS.pin.min, FOLDING_HANDLE_LIMITS.pin.max);
}

/** The shortest reach: the eye, a little arm, and the bar. */
export function foldingHandleMinReach(thickness: number, grip: number) {
  return Math.max(FOLDING_HANDLE_LIMITS.reach.min, hundredth(thickness / 2 + grip + 2));
}

/**
 * The settings with every value held within its limits, a value that is no number taking the default's; the pin is
 * held small enough to leave the eye its ring, and the reach long enough for the eye and the bar. Null for no object.
 */
export function normalizeFoldingHandleSettings(value?: Partial<Record<keyof FoldingHandleSettings, unknown>> | null): FoldingHandleSettings | null {
  if (!value || typeof value !== "object") return null;
  const number = (key: Exclude<keyof FoldingHandleSettings, "mount">) => {
    const raw = value[key];
    const parsed = typeof raw === "string" ? Number(raw.replace(",", ".")) : typeof raw === "number" ? raw : NaN;
    const limits = FOLDING_HANDLE_LIMITS[key];
    return clamp(Number.isFinite(parsed) ? parsed : FOLDING_HANDLE_DEFAULTS[key], limits.min, limits.max);
  };
  const mount = FOLDING_HANDLE_MOUNTS.includes(value.mount as FoldingHandleMount) ? (value.mount as FoldingHandleMount) : FOLDING_HANDLE_DEFAULTS.mount;
  const play = number("play");
  const thickness = Math.max(number("thickness"), foldingHandleMinThickness(play));
  const grip = number("grip");
  return {
    mount,
    span: number("span"),
    reach: Math.max(number("reach"), foldingHandleMinReach(thickness, grip)),
    grip,
    armWidth: number("armWidth"),
    thickness,
    pin: Math.min(number("pin"), foldingHandleMaxPin(thickness, play)),
    play,
  };
}

/** A part of the handle: a box, or a cylinder or tube lying along x (its `height` is then its length). */
export type FoldingHandlePart = {
  role: "handle" | "lug" | "pin" | "tray";
  name: string;
  kind: "box" | "cylinder" | "tube";
  /** The part's middle across and along. */
  x: number;
  z: number;
  /** Its bottom, before a lying part is turned: a lying part's axis is at elevation + height / 2. */
  elevation: number;
  width: number;
  depth: number;
  height: number;
  /** 90 for a part lying along x. */
  rotationZ?: number;
  /** A tube's wall, from its outside to its bore (the Tube shape's `bevel`). */
  wall?: number;
};

export type FoldingHandlePlan = {
  settings: FoldingHandleSettings;
  /** Where the pins' axis is above the face the handle stands on. */
  axisHeight: number;
  /** The bottom of the folded handle, `play` above what it lies on. */
  handleBottom: number;
  /** The eye's bore, across. */
  bore: number;
  /** The whole handle's extent: across from minX to maxX, along from minZ to maxZ, up to top. */
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  top: number;
  parts: FoldingHandlePart[];
};

/**
 * The folding handle's parts in its own frame (see the comment at the top). The arms run from the eyes to the bar;
 * each arm starts halfway through its eye's ring, clear of the bore, so it joins the eye and leaves the pin free.
 */
export function foldingHandlePlan(input: FoldingHandleSettings): FoldingHandlePlan {
  const settings = normalizeFoldingHandleSettings(input) ?? FOLDING_HANDLE_DEFAULTS;
  const { mount, span, reach, grip, armWidth, thickness, pin, play } = settings;
  const recessed = mount === "recessed";
  const floor = recessed ? FOLDING_HANDLE_TRAY_FLOOR : 0;
  const radius = thickness / 2;
  const handleBottom = floor + play;
  const axisHeight = handleBottom + radius;
  const bore = pin + 2 * play;
  const armStart = (bore / 2 + radius) / 2;
  const armInner = span / 2;
  const armOuter = armInner + armWidth;
  const lugInner = armOuter + play;
  const lugOuter = lugInner + FOLDING_HANDLE_LUG_WIDTH;
  const parts: FoldingHandlePart[] = [];
  const lying = (part: Omit<FoldingHandlePart, "elevation" | "rotationZ" | "x" | "height"> & { from: number; to: number }) => {
    const { from, to, ...rest } = part;
    const length = to - from;
    return { ...rest, x: (from + to) / 2, elevation: axisHeight - length / 2, height: length, rotationZ: 90 } satisfies FoldingHandlePart;
  };
  for (const side of [-1, 1]) {
    const at = (a: number, b: number) => (side < 0 ? { from: -b, to: -a } : { from: a, to: b });
    // The eye: a tube round the pin, as wide as the arm.
    parts.push(lying({ role: "handle", name: "Eye", kind: "tube", z: 0, width: thickness, depth: thickness, wall: radius - bore / 2, ...at(armInner, armOuter) }));
    // The arm, from inside the eye's ring to the bar's far side.
    parts.push({ role: "handle", name: "Arm", kind: "box", x: side * (armInner + armWidth / 2), z: (armStart + reach) / 2, elevation: handleBottom, width: armWidth, depth: reach - armStart, height: thickness });
    // The lug the pin stands out of: up to the axis square, a round top above it.
    parts.push({ role: "lug", name: "Lug", kind: "box", x: side * (lugInner + lugOuter) / 2, z: 0, elevation: floor, width: FOLDING_HANDLE_LUG_WIDTH, depth: thickness, height: axisHeight - floor });
    parts.push(lying({ role: "lug", name: "Lug", kind: "cylinder", z: 0, width: thickness, depth: thickness, ...at(lugInner, lugOuter) }));
    // The pin, out of the lug through the eye to its inner side.
    parts.push(lying({ role: "pin", name: "Pin", kind: "cylinder", z: 0, width: pin, depth: pin, ...at(armInner, lugInner + FOLDING_HANDLE_LUG_WIDTH / 2) }));
  }
  // The bar between the arms' far ends, reaching halfway into each, so it joins them.
  parts.push({ role: "handle", name: "Bar", kind: "box", x: 0, z: reach - grip / 2, elevation: handleBottom, width: span + armWidth, depth: grip, height: thickness });
  let minX = -lugOuter;
  let maxX = lugOuter;
  let minZ = -radius;
  let maxZ = reach;
  let top = floor + play + thickness;
  if (recessed) {
    // The pocket: the lugs at its ends, the eyes' round backs and the bar with the finger room in front, a play away.
    const pocketMinZ = -radius - play;
    const pocketMaxZ = reach + play + FOLDING_HANDLE_FINGER_ROOM;
    const rim = FOLDING_HANDLE_TRAY_RIM;
    const wallHeight = top;
    minX = -lugOuter - rim;
    maxX = lugOuter + rim;
    minZ = pocketMinZ - rim;
    maxZ = pocketMaxZ + rim;
    const middleZ = (minZ + maxZ) / 2;
    const long = maxZ - minZ;
    parts.push({ role: "tray", name: "Tray", kind: "box", x: 0, z: middleZ, elevation: 0, width: maxX - minX, depth: long, height: floor });
    parts.push({ role: "tray", name: "Tray", kind: "box", x: 0, z: minZ + rim / 2, elevation: 0, width: maxX - minX, depth: rim, height: wallHeight });
    parts.push({ role: "tray", name: "Tray", kind: "box", x: 0, z: maxZ - rim / 2, elevation: 0, width: maxX - minX, depth: rim, height: wallHeight });
    for (const side of [-1, 1]) {
      parts.push({ role: "tray", name: "Tray", kind: "box", x: side * (maxX - rim / 2), z: middleZ, elevation: 0, width: rim, depth: long, height: wallHeight });
    }
    top = wallHeight;
  }
  return { settings, axisHeight, handleBottom, bore, minX, maxX, minZ, maxZ, top, parts };
}

/** The handle's outer size, across by along by high, in mm: the tray's for a recessed handle. */
export function foldingHandleSize(settings: FoldingHandleSettings) {
  const plan = foldingHandlePlan(settings);
  return { width: hundredth(plan.maxX - plan.minX), depth: hundredth(plan.maxZ - plan.minZ), height: hundredth(plan.top) };
}
