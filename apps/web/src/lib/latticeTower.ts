/**
 * The lattice tower (Discussion #3211): the parts of an antenna mast built from sections - a straight lattice section,
 * a top section whose legs lean in to a sleeve for the antenna's pipe, a base plate and a top plate with a collar - from
 * their measures in millimetres. It goes with the caged ladder (#2571) and the grating platform (#2637).
 *
 * A part stands as it is used, its height up (y). The tower has three legs on a triangle or four on a square, one face
 * of it to the front (+z). Parts with the same face width, legs and pins fit on each other: a section has pins on its
 * legs and holes under them, the base plate has the pins, the top section and the top plate have the holes. The box of
 * every part has the same middle over its legs, so parts aligned by their middles stand exactly on each other.
 *
 * The box follows the settings (latticeTowerNaturalSize); a box drawn larger only stretches the part.
 *
 * This module only does the arithmetic; the mesh is built by latticeTowerGeometry.ts and the exact body by latticeTowerSolid.ts.
 */

export type LatticeTowerPart = "section" | "top" | "basePlate" | "topPlate";
export type LatticeTowerPlan = "triangle" | "square";
export type LatticeTowerBracing = "rungs" | "cross" | "zigzag";
export const LATTICE_TOWER_PARTS: readonly LatticeTowerPart[] = ["section", "top", "basePlate", "topPlate"];
export const LATTICE_TOWER_PLANS: readonly LatticeTowerPlan[] = ["triangle", "square"];
export const LATTICE_TOWER_BRACINGS: readonly LatticeTowerBracing[] = ["rungs", "cross", "zigzag"];

/** About a tenth of a common guyed tower: a section of 10 ft with legs a foot apart, thick enough to print standing. */
export const LATTICE_TOWER_DEFAULTS = {
  towerPart: "section" as LatticeTowerPart,
  towerPlan: "triangle" as LatticeTowerPlan,
  towerBracing: "rungs" as LatticeTowerBracing,
  towerFace: 30,
  towerLeg: 4,
  towerBrace: 1.6,
  towerHeight: 120,
  towerBay: 30,
  towerEnd: 6,
  towerTaper: 24,
  towerPlate: 3,
  towerMargin: 8,
  towerBolt: 3.2,
  towerPipe: 6,
  towerPipeWall: 1.6,
  towerPipeLength: 16,
  towerPin: 2,
  towerPinLength: 6,
  towerPlay: 0.3,
};

export type LatticeTowerSettings = typeof LATTICE_TOWER_DEFAULTS;
export type LatticeTowerFields = Partial<LatticeTowerSettings>;
export type LatticeTowerNumberKey = { [K in keyof LatticeTowerSettings]: LatticeTowerSettings[K] extends number ? K : never }[keyof LatticeTowerSettings];

/** The setting names. */
export const LATTICE_TOWER_KEYS = Object.keys(LATTICE_TOWER_DEFAULTS) as (keyof LatticeTowerSettings)[];

/** The settings that are one of a few words, and the words. */
export const LATTICE_TOWER_CHOICES = {
  towerPart: LATTICE_TOWER_PARTS,
  towerPlan: LATTICE_TOWER_PLANS,
  towerBracing: LATTICE_TOWER_BRACINGS,
} as const satisfies Partial<Record<keyof LatticeTowerSettings, readonly string[]>>;
export type LatticeTowerChoiceKey = keyof typeof LATTICE_TOWER_CHOICES;
export const isLatticeTowerChoice = (key: string): key is LatticeTowerChoiceKey => key in LATTICE_TOWER_CHOICES;

/** What each number may be, in millimetres. */
export const LATTICE_TOWER_LIMITS: Record<LatticeTowerNumberKey, { min: number; max: number }> = {
  towerFace: { min: 2, max: 500 },
  towerLeg: { min: 0.3, max: 100 },
  towerBrace: { min: 0.2, max: 50 },
  towerHeight: { min: 2, max: 1000 },
  towerBay: { min: 1, max: 1000 },
  towerEnd: { min: 0, max: 500 },
  towerTaper: { min: 1, max: 500 },
  towerPlate: { min: 0.4, max: 50 },
  towerMargin: { min: 0, max: 200 },
  towerBolt: { min: 0, max: 50 },
  towerPipe: { min: 0.5, max: 300 },
  towerPipeWall: { min: 0.4, max: 50 },
  towerPipeLength: { min: 1, max: 300 },
  towerPin: { min: 0, max: 80 },
  towerPinLength: { min: 0.5, max: 100 },
  towerPlay: { min: 0, max: 2 },
};

/** At most this many bays are built, so a mistyped height cannot stall the editor. */
export const LATTICE_TOWER_MAX_BAYS = 40;
/** A rod thinner than two lines of a 0.4 mm nozzle hardly prints standing: the panel warns. */
export const LATTICE_TOWER_THIN = 0.8;
/** The least material left round a pin's hole and a bolt's hole, and how much deeper a pin's hole is than the pin is long. */
const PIN_SKIN = 0.3;
const BOLT_SKIN = 0.6;
const PIN_ROOM = 0.5;
/** The least floor left under a hole that does not go through the top plate. */
const PLATE_FLOOR = 0.6;
/** How thick the leaning stretch of a top section's legs is, as a part of the legs' own thickness. */
const LEANING = 0.9;
/** The most a leaning leg's lower end reaches below the bend, as a multiple of its radius: tan(a / 2) * (1 + 2 * cos(a)) is 1.18 at the most. */
const LEANING_DEPTH = 1.2;
/** The thickest brace that is built, as a part of the legs' thickness. */
const THICKEST_BRACE = 0.95;
/** The second brace of a cross is this much of the first: two of the same size crossing touch along edges the kernel leaves open. */
const CROSSING_BRACE = 0.98;
const EPS = 1e-9;

const finite = (value: unknown): value is number => typeof value === "number" && Number.isFinite(value);

/** One number brought within its limits; anything that is no number gives the default. */
export function normalizeLatticeTowerNumber(key: LatticeTowerNumberKey, value: unknown): number {
  if (!finite(value)) return LATTICE_TOWER_DEFAULTS[key];
  const { min, max } = LATTICE_TOWER_LIMITS[key];
  return Math.min(max, Math.max(min, value));
}

/** Every setting of the part, each within its limits. */
export function latticeTowerSettings(fields: LatticeTowerFields): LatticeTowerSettings {
  return Object.fromEntries(LATTICE_TOWER_KEYS.map((key) => {
    if (!isLatticeTowerChoice(key)) return [key, normalizeLatticeTowerNumber(key, fields[key])];
    const known = (LATTICE_TOWER_CHOICES[key] as readonly unknown[]).includes(fields[key]);
    return [key, known ? fields[key] : LATTICE_TOWER_DEFAULTS[key]];
  })) as LatticeTowerSettings;
}

/**
 * What the panel warns about: rods too thin to print, legs, braces or a pipe made narrower to fit between the legs, pins
 * left out because the legs have no room for them, and bolt holes left out because the plate's edge has none.
 */
export type LatticeTowerWarning = "thin" | "narrowed" | "noPins" | "noBolts";

type Plan = { x: number; z: number };
export type LatticeTowerPoint = { x: number; y: number; z: number };
/** A round rod or hole from one middle to the other. */
export type LatticeTowerRod = { from: LatticeTowerPoint; to: LatticeTowerPoint; radius: number };

export type LatticeTowerLayout = {
  settings: LatticeTowerSettings;
  /** The legs' middles, seen from above, in order round the tower; the middle of the box is at x = z = 0. */
  legs: Plan[];
  /** The tower's axis, where the pipe stands: behind the box's middle on a triangle. */
  axis: Plan;
  legRadius: number;
  braceRadius: number;
  /** How many bays the lattice has and how high each is; none for a plate or a lattice with no room for one. */
  bays: number;
  bayHeight: number;
  /** The pins and their holes; null when they are switched off or have no room. */
  pins: { radius: number; length: number; holeRadius: number; holeDepth: number } | null;
  /** The pipe's sleeve or collar. */
  pipe: { inner: number; outer: number; from: number; to: number } | null;
  /** Everything round that is joined, and the round holes cut from it at the end. */
  rods: LatticeTowerRod[];
  holes: LatticeTowerRod[];
  /** The plate: its corners' middles and the radius round them (0: a sharp corner), from y = 0 up. */
  plate: { corners: Plan[]; radius: number; height: number } | null;
  /** The top plate's ribs, each a triangle standing on the plate from the collar towards a leg. */
  ribs: { from: Plan; to: Plan; thickness: number; bottom: number; top: number }[];
  width: number;
  depth: number;
  height: number;
  warnings: LatticeTowerWarning[];
};

/** Everything the part is made of, standing on y = 0. */
export function latticeTowerLayout(fields: LatticeTowerFields): LatticeTowerLayout {
  const s = latticeTowerSettings(fields);
  const warnings: LatticeTowerWarning[] = [];
  const part = s.towerPart;
  const lattice = part === "section" || part === "top";
  const face = s.towerFace;
  const triangle = s.towerPlan === "triangle";
  // Legs no thicker than half a face keep a gap between them. Braces a little thinner than the legs end inside them, and
  // spare the kernel two cylinders of the same size meeting, whose crossing it sometimes fails to find.
  const legRadius = Math.min(s.towerLeg, face / 2) / 2;
  const fitting = Math.min(s.towerBrace / 2, legRadius * THICKEST_BRACE);
  // A lattice lower than a brace is thick makes the brace thinner: it never comes out of the legs' ends.
  const braceRadius = lattice ? Math.min(fitting, s.towerHeight / 2) : fitting;
  let narrowed = legRadius < s.towerLeg / 2 - EPS || (lattice && (s.towerBrace / 2 > legRadius + EPS || braceRadius < fitting - EPS));
  const half = face / 2;
  const back = triangle ? -(face * Math.sqrt(3)) / 4 : -half;
  const legs: Plan[] = triangle
    ? [{ x: -half, z: -back }, { x: half, z: -back }, { x: 0, z: back }]
    : [{ x: -half, z: half }, { x: half, z: half }, { x: half, z: -half }, { x: -half, z: -half }];
  const axis = { x: 0, z: triangle ? -back - face / (2 * Math.sqrt(3)) : 0 };
  const circle = triangle ? face / Math.sqrt(3) : face * Math.SQRT1_2;
  const inscribed = triangle ? face / (2 * Math.sqrt(3)) : half;

  let pins: LatticeTowerLayout["pins"] = null;
  if (s.towerPin > 0) {
    const holeRadius = (s.towerPin + s.towerPlay) / 2;
    const holeDepth = s.towerPinLength + PIN_ROOM;
    const deepEnough = !lattice || holeDepth <= s.towerHeight - PLATE_FLOOR + EPS;
    if (holeRadius <= legRadius - PIN_SKIN + EPS && deepEnough) pins = { radius: s.towerPin / 2, length: s.towerPinLength, holeRadius, holeDepth };
    else warnings.push("noPins");
  }

  const rods: LatticeTowerRod[] = [];
  const holes: LatticeTowerRod[] = [];
  const at = ({ x, z }: Plan, y: number): LatticeTowerPoint => ({ x, y, z });
  let bays = 0;
  let bayHeight = 0;
  let pipe: LatticeTowerLayout["pipe"] = null;
  let plate: LatticeTowerLayout["plate"] = null;
  const ribs: LatticeTowerLayout["ribs"] = [];
  let height: number;

  // The pipe stays clear of the legs and within the tower's outline: a wider one is made narrower.
  const pipeSize = () => {
    const outer = Math.min(s.towerPipe / 2 + s.towerPipeWall, circle - legRadius, inscribed + legRadius);
    if (outer < s.towerPipe / 2 + s.towerPipeWall - EPS) narrowed = true;
    return { outer, inner: outer - Math.min(s.towerPipeWall, outer / 2) };
  };

  if (lattice) {
    // The first and last ring of braces keep the bare leg asked for beyond them, and never stick out past its ends.
    const top = s.towerHeight;
    const end = Math.min(top / 2, Math.max(s.towerEnd, braceRadius));
    const room = top - 2 * end;
    if (room > 2 * braceRadius + EPS) {
      bays = Math.min(LATTICE_TOWER_MAX_BAYS, Math.max(1, Math.ceil(room / s.towerBay - 1e-6)));
      bayHeight = room / bays;
    }
    const levels = Array.from({ length: bays + 1 }, (_, i) => end + bayHeight * i);
    legs.forEach((leg, side) => {
      const next = legs[(side + 1) % legs.length];
      const brace = (a: Plan, y0: number, b: Plan, y1: number, radius = braceRadius) => rods.push({ from: at(a, y0), to: at(b, y1), radius });
      levels.forEach((y, level) => {
        if (s.towerBracing !== "zigzag" || level === 0 || level === bays) brace(leg, y, next, y);
        if (level === bays) return;
        const above = levels[level + 1];
        const falls = s.towerBracing === "zigzag" && level % 2 === 1;
        if (falls) brace(next, y, leg, above);
        else brace(leg, y, next, above);
        if (s.towerBracing === "cross") brace(next, y, leg, above, braceRadius * CROSSING_BRACE);
      });
    });
    if (part === "section") {
      height = top + (pins ? pins.length : 0);
      for (const leg of legs) {
        rods.push({ from: at(leg, 0), to: at(leg, top), radius: legRadius });
        // A pin starts inside its leg, so the two are joined and not only touching.
        if (pins) rods.push({ from: at(leg, top - Math.min(legRadius, top / 4)), to: at(leg, height), radius: pins.radius });
      }
    } else {
      const { outer, inner } = pipeSize();
      const meet = top + s.towerTaper;
      // The sleeve reaches as far above the legs' ends as below them, and at least over the legs themselves.
      const reach = Math.max(s.towerPipeLength / 2, legRadius);
      height = meet + reach;
      const from = Math.max(0, meet - reach);
      pipe = { inner, outer, from, to: height };
      const wall = (inner + outer) / 2;
      const lean = Math.atan2(circle - wall, s.towerTaper);
      // The leaning stretch is a little thinner than the leg and begins inside it, never so far down that its end would
      // come out of the leg's side or only touch it. The upright stretch runs on past the bend until the leaning one is
      // whole, so that its outer side closes to a corner.
      // Under a very low lattice it is thinner still, so that its lower end stays above the foot.
      const leaning = Math.min(legRadius * LEANING, top / LEANING_DEPTH);
      if (leaning < legRadius * LEANING - EPS) narrowed = true;
      const start = Math.min(leaning * Math.tan(lean / 2), 0.7 * Math.sqrt(legRadius ** 2 - leaning ** 2));
      const past = Math.max(legRadius * Math.tan(lean / 2), 1.03 * (leaning * Math.sin(lean) - start * Math.cos(lean)));
      for (const leg of legs) {
        const out = { x: (leg.x - axis.x) / circle, z: (leg.z - axis.z) / circle };
        rods.push({ from: at(leg, 0), to: at(leg, top + past), radius: legRadius });
        rods.push({
          from: { x: leg.x + out.x * start * Math.sin(lean), y: top - start * Math.cos(lean), z: leg.z + out.z * start * Math.sin(lean) },
          to: { x: axis.x + out.x * wall, y: meet, z: axis.z + out.z * wall },
          radius: leaning,
        });
      }
      rods.push({ from: at(axis, from), to: at(axis, height), radius: outer });
      holes.push({ from: at(axis, from - 1), to: at(axis, height + 1), radius: inner });
    }
    if (pins) for (const leg of legs) holes.push({ from: at(leg, -1), to: at(leg, pins.holeDepth), radius: pins.holeRadius });
  } else {
    const thick = s.towerPlate;
    const rim = legRadius + s.towerMargin;
    if (part === "basePlate") {
      const x = half + rim;
      const z = -back + rim;
      plate = { corners: [{ x: -x, z }, { x, z }, { x, z: -z }, { x: -x, z: -z }], radius: 0, height: thick };
      height = thick + (pins ? pins.length : 0);
      if (pins) for (const leg of legs) rods.push({ from: at(leg, thick / 2), to: at(leg, height), radius: pins.radius });
      if (s.towerBolt > 0) {
        const inset = s.towerMargin / 2;
        if (s.towerBolt / 2 + BOLT_SKIN > inset + EPS) warnings.push("noBolts");
        else for (const corner of plate.corners) {
          const middle = { x: corner.x - Math.sign(corner.x) * inset, z: corner.z - Math.sign(corner.z) * inset };
          holes.push({ from: at(middle, -1), to: at(middle, thick + 1), radius: s.towerBolt / 2 });
        }
      }
    } else {
      plate = { corners: legs, radius: rim, height: thick };
      const { outer, inner } = pipeSize();
      height = thick + s.towerPipeLength;
      pipe = { inner, outer, from: 0, to: height };
      rods.push({ from: at(axis, 0), to: at(axis, height), radius: outer });
      holes.push({ from: at(axis, -1), to: at(axis, height + 1), radius: inner });
      // The pins of the section below go into the plate, or through it where it is thinner than they are long.
      if (pins) {
        const depth = pins.holeDepth <= thick - PLATE_FLOOR ? pins.holeDepth : thick + 1;
        for (const leg of legs) holes.push({ from: at(leg, -1), to: at(leg, depth), radius: pins.holeRadius });
      }
      // The ribs stop short of the pins, which may come up through the plate.
      const tip = circle - legRadius;
      const wall = (inner + outer) / 2;
      // At its tip a rib is no wider than the plate, whose edges run apart from each leg at half the corner's angle.
      const spread = triangle ? Math.PI / 6 : Math.PI / 4;
      const widest = 2 * (legRadius * Math.tan(spread) + rim / Math.cos(spread));
      const thickness = Math.min(s.towerPipeWall, outer, widest);
      if (widest < Math.min(s.towerPipeWall, outer) - EPS) narrowed = true;
      if (tip > outer + 0.5) {
        for (const leg of legs) {
          const along = (distance: number) => ({ x: axis.x + ((leg.x - axis.x) / circle) * distance, z: axis.z + ((leg.z - axis.z) / circle) * distance });
          ribs.push({ from: along(wall), to: along(tip), thickness, bottom: thick / 2, top: thick + s.towerPipeLength * 0.75 });
        }
      }
    }
  }

  const rim = lattice ? legRadius : legRadius + s.towerMargin;
  const thinnest = [s.towerLeg, ...(lattice ? [s.towerBrace] : []), ...(pins && part !== "top" && part !== "topPlate" ? [s.towerPin] : [])];
  if (narrowed) warnings.push("narrowed");
  if (thinnest.some((value) => value < LATTICE_TOWER_THIN - EPS)) warnings.push("thin");
  return { settings: s, legs, axis, legRadius, braceRadius, bays, bayHeight, pins, pipe, rods, holes, plate, ribs, width: face + 2 * rim, depth: -2 * back + 2 * rim, height, warnings };
}

/** The box's width, depth and height for these settings. */
export function latticeTowerNaturalSize(fields: LatticeTowerFields) {
  const { width, depth, height } = latticeTowerLayout(fields);
  return { width, depth, height };
}

/**
 * The most rods a part's exact body is joined from: every crossing of two cylinders is worked out by the kernel, and a
 * tall tower with narrow bays would take it far past the worker's 30 s. A denser one keeps its mesh in STEP files and
 * for the edge tools.
 */
export const LATTICE_TOWER_EXACT_MAX_RODS = 80;

export function latticeTowerRodCount(fields: LatticeTowerFields): number {
  return latticeTowerLayout(fields).rods.length;
}
