import type { FrenchCleatPart, FrenchCleatSettings } from "@/types/layerling";

export type { FrenchCleatPart, FrenchCleatSettings };

/*
 * The French cleat (Discussion #1625): two rails with one bevelled edge each. The wall rail is screwed to the wall with
 * its bevel up, so that its edge and the wall make a groove; the hanger sits on the back of what is hung up, its bevel
 * down, and hooks into that groove. The weight pulls the bevels together and the hanger against the wall.
 *
 * Both rails have the same section, one turned over against the other. Seen from the end, in the rail's own frame:
 *
 *      up (y)
 *   T   ________
 *      |        \            the slope, `angle` degrees to the large face
 *      |         \
 *   0  |__________|          the large face, on the plate; its thin end is cut off TIP high
 *      0          H   (z)
 *
 * - The large face lies on the plate, so the slope leans inward and prints without supports, and the screws' heads sit
 *   in it: on the wall rail it faces the room, on the hanger the wall.
 * - The hanger is `play` thicker than the wall rail, so what hangs on it clears the wall rail by that much.
 * - The cut-off end keeps the hanger from standing on the bottom of the groove before the slopes meet.
 *
 * A rail is made of boxes and a wedge, its screw holes are countersinks, so the group is an exact body. Measures in mm.
 */

export const FRENCH_CLEAT_PARTS: readonly FrenchCleatPart[] = ["pair", "wall", "hanger"];

export const FRENCH_CLEAT_DEFAULTS: FrenchCleatSettings = {
  part: "pair",
  length: 100,
  railHeight: 40,
  thickness: 12,
  angle: 45,
  play: 0.2,
  screws: 2,
  screwShaft: 4.5,
  screwHead: 9,
};

type FrenchCleatNumber = Exclude<keyof FrenchCleatSettings, "part">;

export const FRENCH_CLEAT_LIMITS = {
  length: { min: 20, max: 1000 },
  railHeight: { min: 15, max: 200 },
  thickness: { min: 5, max: 40 },
  angle: { min: 30, max: 60 },
  play: { min: 0, max: 2 },
  screws: { min: 0, max: 20 },
  screwShaft: { min: 2, max: 10 },
  screwHead: { min: 4, max: 20 },
} as const satisfies Record<FrenchCleatNumber, { min: number; max: number }>;

/** How high the thin end of the slope is cut off, in mm: no edge as sharp as a knife, and room at the groove's bottom. */
export const FRENCH_CLEAT_TIP = 1;
/** The full thickness left below the slope, at the least, in mm. */
export const FRENCH_CLEAT_MIN_FLAT = 8;
/** The material left round a screw's head and between two heads, at the least, in mm. */
export const FRENCH_CLEAT_SCREW_EDGE = 2;
/** The gap between the two rails of a pair as they lie on the plate, in mm. */
export const FRENCH_CLEAT_PAIR_GAP = 5;

const hundredth = (value: number) => Math.round(value * 100) / 100;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** How far the slope runs along the rail's height, for a rail this thick. */
export function frenchCleatSlopeRun(thickness: number, angle: number) {
  return (thickness - FRENCH_CLEAT_TIP) / Math.tan((angle * Math.PI) / 180);
}

/** The lowest rail that still has its full thickness for FRENCH_CLEAT_MIN_FLAT below the slope. */
export function frenchCleatMinHeight(thickness: number, angle: number, play: number) {
  return Math.max(FRENCH_CLEAT_LIMITS.railHeight.min, Math.ceil((frenchCleatSlopeRun(thickness + play, angle) + FRENCH_CLEAT_MIN_FLAT) * 100) / 100);
}

/** The widest head that fits on the part of the rail with its full thickness and whose cone ends within the rail. */
export function frenchCleatMaxHead(settings: Pick<FrenchCleatSettings, "railHeight" | "thickness" | "angle" | "play" | "screwShaft">) {
  const flat = settings.railHeight - frenchCleatSlopeRun(settings.thickness + settings.play, settings.angle);
  // The cone has 90 degrees, so it is as deep as the head reaches out past the shaft; 1 mm of the shaft is left below it.
  const cone = settings.screwShaft + 2 * (settings.thickness - 1);
  return clamp(Math.floor(Math.min(flat - 2 * FRENCH_CLEAT_SCREW_EDGE, cone) * 100) / 100, FRENCH_CLEAT_LIMITS.screwHead.min, FRENCH_CLEAT_LIMITS.screwHead.max);
}

/** How many screws fit side by side on a rail this long. */
export function frenchCleatMaxScrews(length: number, screwHead: number) {
  return clamp(Math.floor(length / (screwHead + 2 * FRENCH_CLEAT_SCREW_EDGE)), 0, FRENCH_CLEAT_LIMITS.screws.max);
}

/**
 * The settings with every value held within its limits, a value that is no number taking the default's; the rail is held
 * high enough for its slope, and the screws small and few enough to fit. Null for no object.
 */
export function normalizeFrenchCleatSettings(value?: Partial<Record<keyof FrenchCleatSettings, unknown>> | null): FrenchCleatSettings | null {
  if (!value || typeof value !== "object") return null;
  const number = (key: FrenchCleatNumber) => {
    const raw = value[key];
    const parsed = typeof raw === "string" ? Number(raw.replace(",", ".")) : typeof raw === "number" ? raw : NaN;
    const limits = FRENCH_CLEAT_LIMITS[key];
    return clamp(Number.isFinite(parsed) ? parsed : FRENCH_CLEAT_DEFAULTS[key], limits.min, limits.max);
  };
  const part = FRENCH_CLEAT_PARTS.includes(value.part as FrenchCleatPart) ? (value.part as FrenchCleatPart) : FRENCH_CLEAT_DEFAULTS.part;
  const length = number("length");
  const thickness = number("thickness");
  const angle = number("angle");
  const play = number("play");
  const railHeight = Math.max(number("railHeight"), frenchCleatMinHeight(thickness, angle, play));
  // The shaft stays thinner than the head, or there is no cone.
  const largestHead = frenchCleatMaxHead({ railHeight, thickness, angle, play, screwShaft: number("screwShaft") });
  const screwShaft = Math.min(number("screwShaft"), hundredth(largestHead * 0.8));
  const screwHead = clamp(number("screwHead"), Math.min(largestHead, hundredth(screwShaft / 0.8)), largestHead);
  const screws = Math.min(Math.round(number("screws")), frenchCleatMaxScrews(length, screwHead));
  return { part, length, railHeight, thickness, angle, play, screws, screwShaft, screwHead };
}

/** A part of a rail: a box, a wedge (its section stands across z, its upright side towards -z) or a countersunk hole. */
export type FrenchCleatPiece = {
  rail: "wall" | "hanger";
  name: "Rail" | "Bevel" | "Screw hole";
  kind: "box" | "wedge" | "countersink";
  /** The piece's middle along the rail and across it. */
  x: number;
  z: number;
  /** Its bottom. */
  elevation: number;
  /** Along the rail, up, and across it. */
  length: number;
  height: number;
  across: number;
};

export type FrenchCleatPlan = {
  settings: FrenchCleatSettings;
  /** The whole body as it lies on the plate: along the rails, across them and up. */
  length: number;
  depth: number;
  top: number;
  /** The rails as they lie on the plate: where each begins (z) and how thick it is. */
  rails: Array<{ rail: "wall" | "hanger"; z: number; thickness: number }>;
  pieces: FrenchCleatPiece[];
};

/** The corners of a rail's section, [z, y], round the outside from the large face's edge at 0. */
export function frenchCleatSection(settings: Pick<FrenchCleatSettings, "railHeight" | "angle">, thickness: number): Array<[number, number]> {
  const { railHeight, angle } = settings;
  return [[0, 0], [railHeight, 0], [railHeight, FRENCH_CLEAT_TIP], [railHeight - frenchCleatSlopeRun(thickness, angle), thickness], [0, thickness]];
}

/** The French cleat's pieces, the middle of the whole at x = z = 0, its large faces on the plate. */
export function frenchCleatPlan(input: FrenchCleatSettings): FrenchCleatPlan {
  const settings = normalizeFrenchCleatSettings(input) ?? FRENCH_CLEAT_DEFAULTS;
  const { part, length, railHeight, thickness, angle, play, screws } = settings;
  const which: Array<"wall" | "hanger"> = part === "pair" ? ["wall", "hanger"] : [part];
  const depth = which.length * railHeight + (which.length - 1) * FRENCH_CLEAT_PAIR_GAP;
  const pieces: FrenchCleatPiece[] = [];
  const rails = which.map((rail, index) => {
    const start = -depth / 2 + index * (railHeight + FRENCH_CLEAT_PAIR_GAP);
    const thick = rail === "hanger" ? thickness + play : thickness;
    const run = frenchCleatSlopeRun(thick, angle);
    const flat = railHeight - run;
    pieces.push({ rail, name: "Rail", kind: "box", x: 0, z: start + flat / 2, elevation: 0, length, height: thick, across: flat });
    pieces.push({ rail, name: "Rail", kind: "box", x: 0, z: start + railHeight / 2, elevation: 0, length, height: FRENCH_CLEAT_TIP, across: railHeight });
    pieces.push({ rail, name: "Bevel", kind: "wedge", x: 0, z: start + flat + run / 2, elevation: FRENCH_CLEAT_TIP, length, height: thick - FRENCH_CLEAT_TIP, across: run });
    for (let screw = 0; screw < screws; screw += 1) {
      pieces.push({
        rail,
        name: "Screw hole",
        kind: "countersink",
        x: ((screw + 0.5) / screws - 0.5) * length,
        z: start + flat / 2,
        elevation: 0,
        length: settings.screwHead,
        height: thick,
        across: settings.screwHead,
      });
    }
    return { rail, z: start, thickness: thick };
  });
  return { settings, length, depth, top: Math.max(...rails.map((rail) => rail.thickness)), rails, pieces };
}

/** The whole body's size on the plate, along the rails by across them by up, in mm. */
export function frenchCleatSize(settings: FrenchCleatSettings) {
  const plan = frenchCleatPlan(settings);
  return { width: hundredth(plan.length), depth: hundredth(plan.depth), height: hundredth(plan.top) };
}
