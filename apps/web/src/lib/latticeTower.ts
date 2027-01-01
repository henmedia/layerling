import { LATTICE_TOWER_CHOICES, LATTICE_TOWER_DEFAULTS, LATTICE_TOWER_KEYS, LATTICE_TOWER_LIMITS, type LatticeTowerNumberKey, type LatticeTowerSettings, isLatticeTowerChoice } from "@/lib/latticeTowerLimits";
export { LATTICE_TOWER_PARTS, LATTICE_TOWER_PLANS, LATTICE_TOWER_BRACINGS, LATTICE_TOWER_DEFAULTS, LATTICE_TOWER_KEYS, LATTICE_TOWER_CHOICES, isLatticeTowerChoice, LATTICE_TOWER_LIMITS, type LatticeTowerPart, type LatticeTowerPlan, type LatticeTowerBracing, type LatticeTowerSettings, type LatticeTowerNumberKey, type LatticeTowerChoiceKey } from "@/lib/latticeTowerLimits";

/**
 * The lattice tower (Discussion #3211): the parts of an antenna mast built from sections - a straight lattice section,
 * a top section whose legs lean in to a sleeve for the antenna's pipe, a base plate, a top plate with a collar and a
 * bracket that holds the mast to a wall - from their measures in millimetres. It goes with the caged ladder (#2571) and the grating platform (#2637).
 *
 * A part stands as it is used, its height up (y). The tower has three legs on a triangle or four on a square, one face
 * of it to the front (+z). Parts with the same face width, legs and pins fit on each other: a section has pins on its
 * legs and holes under them, the base plate has the pins, the top section and the top plate have the holes. The box of
 * every part has the same middle over its legs, so parts aligned by their middles stand exactly on each other.
 * Only the wall bracket stands beside the tower: its rings go round the two front legs (their middles are its `legs`),
 * where the bare ends of two sections meet, and its strip lies at the front, against the wall.
 *
 * A section or top section may get narrower towards its top (towerFaceTop): its legs then lean in evenly to the tower's axis.
 * They are cut level, so each end is the same circle as an upright leg's, and the pins and their holes stay upright, so
 * the parts still go together straight down. The part above takes the narrower spacing as its own towerFace.
 *
 * The box follows the settings (latticeTowerNaturalSize); a box drawn larger only stretches the part.
 *
 * This module only does the arithmetic; the mesh is built by latticeTowerGeometry.ts and the exact body by latticeTowerSolid.ts.
 */

export type LatticeTowerFields = Partial<LatticeTowerSettings>;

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
/** The narrowest gap left open between the wall bracket's strips and rings; a narrower one is filled. */
const BRACKET_GAP = 0.4;
/** How thick the leaning stretch of a top section's legs is, as a part of the legs' own thickness. */
const LEANING = 0.9;
/** The most a leaning leg's lower end reaches below the bend, as a multiple of its radius: tan(a / 2) * (1 + 2 * cos(a)) is 1.18 at the most. */
const LEANING_DEPTH = 1.2;
/** The thickest brace that is built, as a part of the legs' thickness. */
const THICKEST_BRACE = 0.95;
/** The second brace of a cross is this much of the first: two of the same size crossing touch along edges the kernel leaves open. */
const CROSSING_BRACE = 0.98;
/** The most a narrowing lattice's legs lean, 30 degrees off upright: how far they go in for each millimetre up. */
const STEEPEST = Math.tan(Math.PI / 6);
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
 * What the panel warns about: rods built thicker than set (towerMinRod), rods too thin to print, legs, braces or a pipe made narrower to fit between the legs, pins
 * left out because the legs have no room for them (noPinsLean: only because the legs lean), a top built wider than set
 * because the legs would lean too far, and bolt holes left out because the plate's edge or the bracket has none.
 */
export type LatticeTowerWarning = "thickened" | "thin" | "narrowed" | "steep" | "noPins" | "noPinsLean" | "noBolts";

type Plan = { x: number; z: number };
export type LatticeTowerPoint = { x: number; y: number; z: number };
/** A round rod or hole from one middle to the other. A `level` one leans with its ends cut level: every level cut through it is a circle of this radius. */
export type LatticeTowerRod = { from: LatticeTowerPoint; to: LatticeTowerPoint; radius: number; level?: boolean };

export type LatticeTowerLayout = {
  /** The settings as they were made, before towerMinRod thickens anything. */
  settings: LatticeTowerSettings;
  /** The legs' middles at the foot, seen from above, in order round the tower; the middle of the box is at x = z = 0. */
  legs: Plan[];
  /** The tower's axis, where the pipe stands: behind the box's middle on a triangle. */
  axis: Plan;
  /** The leg spacing at the lattice's top, as it is built; the foot's on a straight lattice and on a plate. */
  faceTop: number;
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
  /** The wall bracket's straight strips from above, each a convex outline running round like the plate's, as high as the part. */
  strips: Plan[][];
  /** The top plate's ribs, each a triangle standing on the plate from the collar towards a leg. */
  ribs: { from: Plan; to: Plan; thickness: number; bottom: number; top: number }[];
  width: number;
  depth: number;
  height: number;
  warnings: LatticeTowerWarning[];
};

/** A bay is at least this many times the least thickness high, so that a small lattice keeps openings between its rungs. */
const BAY_PER_ROD = 3;

/**
 * The settings as they are built (Discussion #3259): nothing thinner than towerMinRod, a sleeve's wall not under half of
 * it, and no bay too low to stay open. The settings themselves stay as they are, so another scale brings them all back.
 * It looks at no height, so every part of one mast gets the same legs and pins.
 */
function latticeTowerBuiltSettings(s: LatticeTowerSettings): LatticeTowerSettings {
  const least = s.towerMinRod;
  if (!(least > 0)) return s;
  const atLeast = (value: number, floor = least) => Math.max(value, floor);
  return {
    ...s,
    towerLeg: atLeast(s.towerLeg),
    towerBrace: atLeast(s.towerBrace),
    towerPlate: atLeast(s.towerPlate),
    towerBracketHeight: atLeast(s.towerBracketHeight),
    towerPipeWall: atLeast(s.towerPipeWall, least / 2),
    towerBay: atLeast(s.towerBay, least * BAY_PER_ROD),
    ...(s.towerPin > 0 ? { towerPin: atLeast(s.towerPin), towerPinLength: atLeast(s.towerPinLength) } : {}),
  };
}

/** What follows the model scale: every measure of the real tower. The play and the bolts, which are real screws, stay. */
const SCALED_KEYS = ["towerFace", "towerFaceTop", "towerLeg", "towerBrace", "towerHeight", "towerBay", "towerEnd", "towerTaper", "towerPlate", "towerMargin", "towerPipe", "towerPipeWall", "towerPipeLength", "towerPin", "towerPinLength", "towerReach", "towerBracketHeight"] as const satisfies readonly LatticeTowerNumberKey[];

/**
 * The settings of the same tower in another model scale (Discussion #3259), `scale` the number behind "1:". Where that
 * makes legs or braces too thin to print that were not before, the least thickness is switched on; one already set stays.
 */
export function latticeTowerScalePatch(fields: LatticeTowerFields, scale: unknown): LatticeTowerFields {
  const before = latticeTowerSettings(fields);
  const towerScale = normalizeLatticeTowerNumber("towerScale", finite(scale) ? scale : before.towerScale);
  const factor = before.towerScale / towerScale;
  const patch: LatticeTowerFields = { towerScale };
  if (factor === 1) return patch;
  for (const key of SCALED_KEYS) patch[key] = normalizeLatticeTowerNumber(key, before[key] * factor);
  const thinnest = (s: LatticeTowerFields) => Math.min(s.towerLeg!, s.towerBrace!);
  if (before.towerMinRod === 0 && thinnest(before) >= LATTICE_TOWER_THIN && thinnest(patch) < LATTICE_TOWER_THIN) patch.towerMinRod = LATTICE_TOWER_THIN;
  return patch;
}

/** The settings a call names, with the sizes its towerScale brings; a size named in the same call wins, one that is no size does not. */
export function withLatticeTowerScale<T extends object>(fields: LatticeTowerFields, change: T): T & LatticeTowerFields {
  const scale = (change as LatticeTowerFields).towerScale;
  if (scale === undefined) return change;
  const known = (key: string, value: unknown) => {
    if (!(LATTICE_TOWER_KEYS as readonly string[]).includes(key)) return value !== undefined;
    return isLatticeTowerChoice(key) ? (LATTICE_TOWER_CHOICES[key] as readonly unknown[]).includes(value) : finite(value);
  };
  const named = Object.fromEntries(Object.entries(change).filter(([key, value]) => key !== "towerScale" && known(key, value))) as T;
  return { ...latticeTowerScalePatch(fields, scale), ...named };
}

/**
 * The bracket that holds the mast to a wall, lying as it prints: a ring round each of two legs, a bar from ring to ring,
 * an arm from each ring to the strip on the wall, a strut from each arm to the strip, and a bolt hole beyond each arm.
 */
function wallBracketLayout(settings: LatticeTowerSettings, s: LatticeTowerSettings): LatticeTowerLayout {
  const warnings: LatticeTowerWarning[] = [];
  if (s.towerLeg > settings.towerLeg || s.towerPlate > settings.towerPlate || s.towerBracketHeight > settings.towerBracketHeight) warnings.push("thickened");
  const half = s.towerFace / 2;
  const legRadius = Math.min(s.towerLeg, half) / 2;
  const height = s.towerBracketHeight;
  // Strips no wider than half a face keep the two arms apart, and the rings' holes never run into each other.
  const thick = Math.min(s.towerPlate, half);
  const hole = Math.min(legRadius + s.towerPlay / 2, half - Math.min(PIN_SKIN, half / 4));
  if (legRadius < s.towerLeg / 2 - EPS || thick < s.towerPlate - EPS || hole < legRadius + s.towerPlay / 2 - EPS) warnings.push("narrowed");
  const ring = hole + thick;
  // The wall is never nearer than the rings reach. All depths are counted from the legs' middles until the box is known.
  const reach = Math.max(s.towerReach, ring);
  const inside = reach - thick;
  const middle = (reach - ring) / 2;
  const at = (x: number, z: number): Plan => ({ x, z: z - middle });
  const strip = (x0: number, x1: number, z0: number, z1: number) => [at(x0, z1), at(x1, z1), at(x1, z0), at(x0, z0)];
  const end = half + Math.max(legRadius + s.towerMargin, ring);

  const strips = [strip(-end, end, inside, reach)];
  // Rings that meet or almost meet are filled up between the legs, so that they never only touch along a line; a bar that almost meets the wall's strip runs into it.
  const near = 2 * ring > s.towerFace - BRACKET_GAP;
  const close = inside - ring < BRACKET_GAP;
  strips.push(strip(-half, half, near ? -hole / 2 : hole, close ? reach - thick / 2 : ring));
  const free = inside - ring;
  const strut = Math.min(0.6 * free, 0.7 * half);
  for (const side of [-1, 1]) {
    const x = side * half;
    strips.push(strip(x - thick / 2, x + thick / 2, 0, reach - thick / 2));
    // A strut shorter than this only fills the corner. Its square ends lie inside the arm and the strip.
    if (strut < 2.5 * thick) continue;
    const across = (thick / 2) * Math.SQRT1_2;
    const wall = reach - thick / 2;
    const outline = [at(x + side * across, wall - strut + across), at(x - side * across, wall - strut - across), at(x - side * (strut + across), wall - across), at(x - side * (strut - across), wall + across)];
    strips.push(side > 0 ? outline : outline.reverse());
  }

  const bolts: LatticeTowerRod[] = [];
  if (s.towerBolt > 0) {
    const radius = s.towerBolt / 2;
    // When the wall strip overlaps or almost touches the rings in z, bolt holes must clear the rings, not only the arms.
    const inner = half + (inside < ring + 0.05 ? ring : thick / 2);
    const need = radius + BOLT_SKIN;
    if ((end - inner) / 2 < need - EPS || height / 2 < need - EPS) warnings.push("noBolts");
    // As far out as the hole's own width allows, so that a screwdriver passes the rings.
    else for (const side of [-1, 1]) {
      const x = side * Math.max((inner + end) / 2, end - Math.max(s.towerBolt, need));
      const back = inside >= ring + 0.05 ? inside - Math.min(1, inside - ring) : inside - 0.1;
      const [from, to] = [at(x, back), at(x, reach + 1)];
      bolts.push({ from: { ...from, y: height / 2 }, to: { ...to, y: height / 2 }, radius });
    }
  }
  const legs = [at(-half, 0), at(half, 0)];
  const upright = (leg: Plan, y0: number, y1: number, radius: number): LatticeTowerRod => ({ from: { ...leg, y: y0 }, to: { ...leg, y: y1 }, radius });
  return {
    settings, legs, axis: { x: 0, z: 0 }, faceTop: s.towerFace, legRadius, braceRadius: 0, bays: 0, bayHeight: 0, pins: null, pipe: null,
    rods: legs.map((leg) => upright(leg, 0, height, ring)),
    holes: [...legs.map((leg) => upright(leg, -1, height + 1, hole)), ...bolts],
    plate: null, strips, ribs: [], width: 2 * end, depth: reach + ring, height, warnings,
  };
}

/** Everything the part is made of, standing on y = 0. */
export function latticeTowerLayout(fields: LatticeTowerFields): LatticeTowerLayout {
  const settings = latticeTowerSettings(fields);
  const s = latticeTowerBuiltSettings(settings);
  const warnings: LatticeTowerWarning[] = [];
  const part = s.towerPart;
  const lattice = part === "section" || part === "top";
  if (part === "wallBracket") return wallBracketLayout(settings, s);
  const face = s.towerFace;
  const triangle = s.towerPlan === "triangle";
  const circle = triangle ? face / Math.sqrt(3) : face * Math.SQRT1_2;
  // A lattice only gets narrower, and never so fast that its legs lean more than STEEPEST.
  const wanted = lattice && s.towerFaceTop > 0 ? Math.min(face, Math.max(LATTICE_TOWER_LIMITS.towerFace.min, s.towerFaceTop)) : face;
  const faceTop = Math.max(wanted, face * (1 - (STEEPEST * s.towerHeight) / circle));
  const straight = faceTop === face;
  const circleTop = straight ? circle : circle * (faceTop / face);
  const slope = straight ? 0 : (circle - circleTop) / s.towerHeight;
  if (faceTop > wanted + EPS) warnings.push("steep");
  // Legs no thicker than half a face, the narrower one, keep a gap between them. Braces a little thinner than the legs end inside them, and
  // spare the kernel two cylinders of the same size meeting, whose crossing it sometimes fails to find.
  const legRadius = Math.min(s.towerLeg, faceTop / 2) / 2;
  // A brace's end is a disc square to the brace. Over its height a leaning leg moves aside by up to `slope` times its
  // radius, so the brace is that much thinner to end inside the leg.
  const roomForBrace = legRadius / (1 + slope);
  const fitting = Math.min(s.towerBrace / 2, roomForBrace * THICKEST_BRACE);
  // A lattice lower than a brace is thick makes the brace thinner: it never comes out of the legs' ends.
  const braceRadius = lattice ? Math.min(fitting, s.towerHeight / 2) : fitting;
  let narrowed = legRadius < s.towerLeg / 2 - EPS || (lattice && (s.towerBrace / 2 > roomForBrace + EPS || braceRadius < fitting - EPS));
  const half = face / 2;
  const back = triangle ? -(face * Math.sqrt(3)) / 4 : -half;
  const legs: Plan[] = triangle
    ? [{ x: -half, z: -back }, { x: half, z: -back }, { x: 0, z: back }]
    : [{ x: -half, z: half }, { x: half, z: half }, { x: half, z: -half }, { x: -half, z: -half }];
  const axis = { x: 0, z: triangle ? -back - face / (2 * Math.sqrt(3)) : 0 };
  /** A leg's middle at a height: on a narrowing lattice it goes in evenly towards the axis. */
  const legAt = (leg: Plan, y: number): Plan => {
    if (straight) return leg;
    const share = 1 - (1 - faceTop / face) * (y / s.towerHeight);
    return { x: axis.x + (leg.x - axis.x) * share, z: axis.z + (leg.z - axis.z) * share };
  };

  let pins: LatticeTowerLayout["pins"] = null;
  if (s.towerPin > 0) {
    const holeRadius = (s.towerPin + s.towerPlay) / 2;
    const holeDepth = s.towerPinLength + PIN_ROOM;
    const deepEnough = !lattice || holeDepth <= s.towerHeight - PLATE_FLOOR + EPS;
    const fits = holeRadius <= legRadius - PIN_SKIN + EPS && deepEnough;
    // The hole is upright, so a leaning leg moves aside from it all the way up.
    if (fits && holeRadius + holeDepth * slope <= legRadius - PIN_SKIN + EPS) pins = { radius: s.towerPin / 2, length: s.towerPinLength, holeRadius, holeDepth };
    else warnings.push(fits ? "noPinsLean" : "noPins");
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
    const inscribed = triangle ? faceTop / (2 * Math.sqrt(3)) : faceTop / 2;
    // Slightly under exact tangency (circleTop - legRadius) so a sleeve dropping into the lattice never kisses the legs along a line.
    const outer = Math.min(s.towerPipe / 2 + s.towerPipeWall, (circleTop - legRadius) * 0.98, inscribed + legRadius);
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
      const brace = (a: Plan, y0: number, b: Plan, y1: number, radius = braceRadius) => rods.push({ from: at(legAt(a, y0), y0), to: at(legAt(b, y1), y1), radius });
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
    /** A leg from the foot to a height: upright, or leaning with level ends. */
    const standing = (leg: Plan, to: number): LatticeTowerRod => ({ from: at(leg, 0), to: at(legAt(leg, to), to), radius: legRadius, ...(straight ? {} : { level: true }) });
    if (part === "section") {
      height = top + (pins ? pins.length : 0);
      for (const leg of legs) {
        rods.push(standing(leg, top));
        // A pin starts inside its leg, so the two are joined and not only touching. In a leaning leg it starts no deeper
        // than a pin's hole goes, where it has been found to have room.
        const root = Math.min(legRadius, top / 4, straight || !pins ? Infinity : pins.holeDepth);
        if (pins) rods.push({ from: at(legAt(leg, top), top - root), to: at(legAt(leg, top), height), radius: pins.radius });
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
      const lean = Math.atan2(circleTop - wall, s.towerTaper);
      // The legs of a narrowing lattice lean already: they bend by the rest only, and are thinner square to themselves.
      const leaned = Math.atan(slope);
      const bend = Math.abs(lean - leaned);
      const across = legRadius * Math.cos(leaned);
      // The leaning stretch is a little thinner than the leg and begins inside it, never so far down that its end would
      // come out of the leg's side or only touch it. The upright stretch runs on past the bend until the leaning one is
      // whole, so that its outer side closes to a corner.
      // Under a very low lattice it is thinner still, so that its lower end stays above the foot.
      const leaning = Math.min(across * LEANING, top / LEANING_DEPTH);
      if (leaning < across * LEANING - EPS) narrowed = true;
      const start = Math.min(leaning * Math.tan(bend / 2), 0.7 * Math.sqrt(across ** 2 - leaning ** 2));
      const past = Math.max(legRadius * Math.tan(bend / 2), 1.03 * (leaning * Math.sin(bend) - start * Math.cos(bend)));
      for (const leg of legs) {
        const out = { x: (leg.x - axis.x) / circle, z: (leg.z - axis.z) / circle };
        const turn = legAt(leg, top);
        rods.push(standing(leg, top + past * Math.cos(leaned)));
        rods.push({
          from: { x: turn.x + out.x * start * Math.sin(lean), y: top - start * Math.cos(lean), z: turn.z + out.z * start * Math.sin(lean) },
          to: { x: axis.x + out.x * wall, y: meet, z: axis.z + out.z * wall },
          radius: leaning,
        });
      }
      rods.push({ from: at(axis, from), to: at(axis, height), radius: outer });
      // The bore comes out under the sleeve, but not down into the lattice of a small or steep top.
      const below = Math.min(1, Math.max(0.05, from - top));
      holes.push({ from: at(axis, from - below), to: at(axis, height + 1), radius: inner });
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
  if (s.towerLeg > settings.towerLeg || (lattice ? s.towerBrace > settings.towerBrace : s.towerPlate > settings.towerPlate)) warnings.push("thickened");
  if (narrowed) warnings.push("narrowed");
  if (thinnest.some((value) => value < LATTICE_TOWER_THIN - EPS)) warnings.push("thin");
  return { settings, legs, axis, faceTop, legRadius, braceRadius, bays, bayHeight, pins, pipe, rods, holes, plate, strips: [], ribs, width: face + 2 * rim, depth: -2 * back + 2 * rim, height, warnings };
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
